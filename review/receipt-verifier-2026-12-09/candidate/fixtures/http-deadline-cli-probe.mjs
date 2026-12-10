import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [candidateRoot, policyFile, reportFile, output] = process.argv.slice(2);
const { main } = await import(pathToFileURL(path.join(candidateRoot, 'src/cli.mjs')).href);
let socket;
let response;
let interval;
let requestCount = 0;
const server = http.createServer((req, res) => {
  requestCount++;
  socket = req.socket;
  response = res;
  res.writeHead(200, { 'content-type': 'application/json' });
  res.write(' ');
  interval = setInterval(() => { if (!res.destroyed) res.write(' '); }, 5);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const rpcUrl = `http://127.0.0.1:${server.address().port}`;
const policySha256 = crypto.createHash('sha256').update(fs.readFileSync(policyFile)).digest('hex');
const started = performance.now();
let mainReturned = false;
let keepAlive = false;
try {
  const code = await main(['--policy', policyFile, '--policy-sha256', policySha256, '--report', reportFile, '--rpc-url', rpcUrl, '--out', output, '--timeout-ms', '60']);
  mainReturned = true;
  await new Promise(resolve => setTimeout(resolve, 120));
  const metrics = {
    label: 'SYNTHETIC / NON-PROTOCOL-RESULT',
    mainReturned,
    mainExitCode: code,
    returnedAfterMs: performance.now() - started,
    requestCount,
    socketClosed: socket?.destroyed === true,
    responseClosed: response?.destroyed === true
  };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(path.join(path.dirname(output), 'cleanup-metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
  if (!metrics.socketClosed) keepAlive = true;
} finally {
  if (!keepAlive) {
    clearInterval(interval);
    socket?.destroy();
    await new Promise(resolve => server.close(resolve));
  }
}
process.exitCode = 1;
