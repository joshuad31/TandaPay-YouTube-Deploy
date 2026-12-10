// Manager-authored synthetic probes. Does not contact a chain or change candidate code.
import http from 'node:http';
import fs from 'node:fs';
import { baseFixture, transportFor, H } from './snapshot/fixtures/fixture-base.mjs';
import { verify } from './snapshot/src/verifier.mjs';
import { RpcClient, validateEndpoint } from './snapshot/src/rpc.mjs';
import { sha256 } from './snapshot/src/util.mjs';

async function run(fixture) {
  const policyBytes = Buffer.from(JSON.stringify(fixture.policy));
  const reportBytes = Buffer.from(JSON.stringify(fixture.report));
  return verify({ ...fixture, policyBytes, reportBytes, policySha256: sha256(policyBytes), rpcUrl: 'http://127.0.0.1:8545', transport: transportFor(fixture.chain), timeoutMs: 100 });
}
const findings = [];
const valid = await run(baseFixture());
findings.push({ id: 'positive-control', expected: 'PASS', actual: valid.status, passed: valid.status === 'PASS' });
const payment = baseFixture();
payment.policy.wallets[0].expectedDelta = '-10';
payment.report.wallets[0].endBalance = '990';
payment.chain.balanceEnd = 990n;
const paid = await run(payment);
findings.push({ id: 'valid-wallet-debit', expected: 'PASS', actual: paid.status, passed: paid.status === 'PASS', result: paid });
const index = baseFixture();
index.chain.txs[H.bootstrapTx].transactionIndex = '0x7';
const indexed = await run(index);
findings.push({ id: 'rpc-transaction-index-disagrees', expected: 'FAIL_OR_INCOMPLETE', actual: indexed.status, passed: indexed.status !== 'PASS', result: indexed });
try { validateEndpoint('http://[::1]:8545'); findings.push({ id: 'literal-ipv6-loopback', expected: 'ACCEPT', actual: 'ACCEPT', passed: true }); }
catch (error) { findings.push({ id: 'literal-ipv6-loopback', expected: 'ACCEPT', actual: error.reason, passed: false }); }

// A local synthetic HTTP responder, never an Ethereum node: test deadline cleanup.
let socket, interval;
const server = http.createServer((req, res) => {
  socket = req.socket;
  res.writeHead(200, { 'content-type': 'application/json' });
  res.write(' ');
  interval = setInterval(() => { if (!res.destroyed) res.write(' '); }, 5);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  const rpc = new RpcClient({ url: `http://127.0.0.1:${server.address().port}`, timeoutMs: 40 });
  const started = performance.now();
  let result;
  try { await rpc.request('eth_chainId'); result = 'UNEXPECTED_SUCCESS'; }
  catch (error) { result = { status: error.status, reason: error.reason }; }
  const returnedAfterMs = performance.now() - started;
  await new Promise(resolve => setTimeout(resolve, 120));
  findings.push({ id: 'deadline-aborts-underlying-http', expected: 'SOCKET_CLOSED', actual: socket?.destroyed ? 'SOCKET_CLOSED' : 'SOCKET_STILL_OPEN', passed: socket?.destroyed === true, returnedAfterMs, result });
} finally {
  clearInterval(interval);
  socket?.destroy();
  await new Promise(resolve => server.close(resolve));
}
const output = { label: 'SYNTHETIC / NON-PROTOCOL-RESULT', findings };
fs.writeFileSync(new URL('./INDEPENDENT-PROBES.json', import.meta.url), JSON.stringify(output, null, 2)+'\n', { flag: 'wx' });
console.log(JSON.stringify(findings.map(({ result, ...rest }) => rest), null, 2));
