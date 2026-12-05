import http from 'node:http';

const upstream = process.env.RPC_UPSTREAM;
if (!upstream) throw new Error('RPC_UPSTREAM is required');
const limit = Number(process.env.RPC_RATE_LIMIT || 60);
const reads = new Set(['eth_chainId', 'eth_blockNumber', 'eth_call', 'eth_getCode', 'eth_getBalance', 'eth_getTransactionCount', 'eth_getBlockByNumber', 'eth_getBlockByHash', 'eth_getLogs', 'eth_getStorageAt', 'eth_getTransactionReceipt', 'eth_getTransactionByHash', 'eth_maxPriorityFeePerGas', 'eth_gasPrice', 'eth_feeHistory', 'eth_estimateGas']);
const buckets = new Map();
setInterval(() => { const now = Date.now(); for (const [ip, value] of buckets) if (now >= value.reset) buckets.delete(ip); }, 60_000).unref();

http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = buckets.get(ip) || { count: 0, reset: now + 60_000 };
  bucket.count++; buckets.set(ip, bucket);
  if (bucket.count > limit) { res.writeHead(429, { 'content-type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32005, message: 'Rate limit exceeded' }, id: null })); return; }
  if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
  try {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 65_536) throw new Error('Request too large'); }
    const payload = JSON.parse(body);
    const requests = Array.isArray(payload) ? payload : [payload];
    if (requests.some(item => !reads.has(item?.method))) { res.writeHead(403, { 'content-type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32601, message: 'Read-only RPC method required' }, id: null })); return; }
    const response = await fetch(upstream, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    const text = await response.text();
    res.writeHead(response.status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(text);
  } catch (error) {
    res.writeHead(400, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32600, message: error instanceof Error ? error.message : 'Bad request' }, id: null }));
  }
}).listen(3000, '0.0.0.0');
