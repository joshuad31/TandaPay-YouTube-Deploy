// Synthetic local HTTP only. Exercise changed built-in transport success/error cleanup.
import http from 'node:http';
import fs from 'node:fs';
import { RpcClient } from './snapshot/src/rpc.mjs';
let mode = 'success';
const sockets = new Set();
const server = http.createServer((req,res) => {
  let body = '';
  req.on('data', chunk => {body += chunk;});
  req.on('end', () => {
    if (mode === 'close') {req.socket.destroy(); return;}
    if (mode === 'redirect') {res.writeHead(302, {location:'https://example.invalid/'}); res.end(); return;}
    res.writeHead(200, {'content-type':'application/json'});
    if (mode === 'malformed') res.end('{');
    else if (mode === 'oversize') res.end(' '.repeat(1024));
    else res.end(JSON.stringify({jsonrpc:'2.0',id:JSON.parse(body).id,result:'0x7a69'}));
  });
});
server.on('connection', socket => {sockets.add(socket); socket.on('close',()=>sockets.delete(socket));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const outcomes=[];
try {
  for (mode of ['success','malformed','oversize','redirect','close']) {
    const rpc=new RpcClient({url:`http://127.0.0.1:${server.address().port}`, timeoutMs:250, maxResponseBytes:128});
    let actual;
    try { actual={status:'SUCCESS',value:await rpc.request('eth_chainId')}; }
    catch(error) {actual={status:error.status,reason:error.reason};}
    await new Promise(resolve=>setTimeout(resolve,30));
    const expected=mode==='success'?'SUCCESS':mode==='redirect'?'FAIL':'INCOMPLETE';
    const socketClosureRequired = ['oversize','close'].includes(mode);
    outcomes.push({mode,expected,actual,socketsRemaining:sockets.size,socketClosureRequired,passed:actual.status===expected && (!socketClosureRequired || sockets.size===0)});
  }
} finally {
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(resolve));
}
const result={label:'SYNTHETIC / NON-PROTOCOL-RESULT',note:'Completed HTTP responses may leave an idle pooled keep-alive socket. Only interrupted/over-bound requests require socket closure here. The first draft incorrectly required all successful connections to close; its historical output is preserved separately.',outcomes};
fs.writeFileSync(new URL('./HTTP-ROUNDTRIP-RESULTS.json',import.meta.url),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(result,null,2));
process.exitCode=outcomes.every(o=>o.passed)?0:1;
