import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verify } from '../src/verifier.mjs';
import { RpcClient } from '../src/rpc.mjs';
import { resolveEvidenceOutput } from '../src/confinement.mjs';
import { sha256 } from '../src/util.mjs';
import { setupCase } from './cases.mjs';
import { setupReviewCase } from './review-cases.mjs';
import { transportFor } from './fixture-base.mjs';

const work = fileURLToPath(new URL('../', import.meta.url));
const evidence = path.join(work, 'evidence');
const review = process.env.REVIEW === '1';
const inventoryName = review ? 'REVIEW-EXPECTATIONS.json' : 'EXPECTATIONS.json';
const fixtureEvidence = path.join(evidence, review ? 'review-fixtures' : 'fixtures');
fs.mkdirSync(fixtureEvidence, { recursive: true });
const expectationBytes = fs.readFileSync(path.join(work, 'fixtures', inventoryName));
const expectations = JSON.parse(expectationBytes);
const frozen = fs.readFileSync(path.join(work, 'fixtures', `${inventoryName}.sha256`), 'utf8').trim().split(/\s+/)[0];
if (sha256(expectationBytes) !== frozen) throw new Error('Expectation inventory hash changed after freeze');
const originalInputs = snapshotInputs();
const verdicts = [];

function snapshotInputs() {
  const map = new Map();
  function visit(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!['evidence', 'logs'].includes(ent.name)) visit(file);
      } else if (ent.isFile()) map.set(file, sha256(fs.readFileSync(file)));
    }
  }
  visit(work);
  return map;
}

for (const expected of expectations.cases) {
  const fixture = review ? setupReviewCase(expected.id) : setupCase(expected.id);
  const policyBytes = Buffer.from(JSON.stringify(fixture.policy, null, 2) + '\n');
  const reportBytes = Buffer.from(JSON.stringify(fixture.report, null, 2) + '\n');
  if (fixture.mutateAfterBytes) fixture.mutateAfterBytes(fixture);
  const beforePolicy = sha256(policyBytes), beforeReport = sha256(reportBytes);
  let result;
  let transportCalls = 0;
  const transport = fixture.transport ?? transportFor(fixture.chain);
  const guardedTransport = request => { transportCalls++; return transport(request); };
  if (expected.id === 'attempted-mutating-rpc') {
    const client = new RpcClient({ url: 'http://127.0.0.1:8545', transport: guardedTransport });
    try { await client.request('eth_sendRawTransaction', ['0xdeadbeef']); }
    catch (error) { result = { status: error.status, reason: error.reason, assertions: [{ id: 'transport:mutating', assertion: error.assertion, status: error.status, reason: error.reason }], transcript: { requestedMethods: [], calls: client.calls } }; }
  } else if (expected.id === 'read-only-input-output-confinement' || expected.id === 'confinement-symlink-escape') {
    const link = path.join(evidence, 'confinement-link');
    try {
      if (expected.id === 'confinement-symlink-escape') {
        try { fs.unlinkSync(link); } catch (error) { if (error.code !== 'ENOENT') throw error; }
        fs.symlinkSync('/home/sandbox/workspaces/TandaPay YouTube Deploy', link, 'dir');
        resolveEvidenceOutput(path.join(link, 'forbidden.json'));
      } else {
        resolveEvidenceOutput('/home/sandbox/workspaces/TandaPay YouTube Deploy/forbidden.json');
      }
    } catch (error) { result = { status: error.status, reason: error.reason, assertions: [{ id: 'confinement', assertion: error.assertion, status: error.status, reason: error.reason }], transcript: { requestedMethods: [], calls: [] } }; }
    finally { if (expected.id === 'confinement-symlink-escape') fs.unlinkSync(link); }
  } else {
    result = await verify({ policy: fixture.policy, policyBytes, policySha256: fixture.wrongPin ? '0'.repeat(64) : sha256(policyBytes), report: fixture.report, reportBytes, rpcUrl: fixture.rpcUrl ?? 'http://127.0.0.1:8545', transport: guardedTransport, timeoutMs: fixture.timeoutMs ?? 100, maxResponseBytes: fixture.maxResponseBytes ?? 1024 * 1024 });
  }
  const methods = result.transcript?.calls?.map(c => c.method) ?? [];
  const reasonFound = result.reason?.includes(expected.reason) || result.assertions?.some(a => a.reason?.includes(expected.reason));
  const categoriesFound = (expected.assertions ?? []).every(category => result.assertions?.some(a => a.assertion === category)) &&
    (expected.required ?? []).every(category => result.assertions?.some(a => a.assertion === category && a.status === 'VERIFIED'));
  const noMutating = !methods.some(m => !['eth_chainId','eth_getBlockByNumber','eth_getBlockByHash','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getCode','eth_getBalance','eth_call','debug_traceTransaction'].includes(m));
  const noFullVerifiedOnFailure = result.status === 'PASS' ? result.assertions?.every(a => a.status === 'VERIFIED') : result.assertions?.some(a => a.status !== 'VERIFIED');
  const inputsUnchanged = sha256(policyBytes) === beforePolicy && sha256(reportBytes) === beforeReport;
  const transportGuarded = expected.id === 'attempted-mutating-rpc' ? transportCalls === 0 : true;
  const transcriptErrorRecorded = expected.id === 'transcript-transport-error' ? result.transcript?.calls?.[0]?.error?.code === 'FIXTURE' : true;
  const passed = result.status === expected.outcome && reasonFound && categoriesFound && noMutating && noFullVerifiedOnFailure && inputsUnchanged && transportGuarded && transcriptErrorRecorded;
  const artifact = { label: 'SYNTHETIC/NOT APPROVED/NON-PROTOCOL-RESULT', caseId: expected.id, policy: fixture.policy, report: fixture.report, result, checks: { reasonFound, categoriesFound, noMutating, noFullVerifiedOnFailure, inputsUnchanged, transportGuarded, transcriptErrorRecorded, transportCalls } };
  const caseFile = path.join(fixtureEvidence, `${expected.id}.json`);
  fs.writeFileSync(caseFile, JSON.stringify(artifact, null, 2) + '\n');
  verdicts.push({ id: expected.id, expectedOutcome: expected.outcome, actualOutcome: result.status, expectedReason: expected.reason, actualReason: result.reason, passed, artifact: path.relative(work, caseFile), artifactSha256: sha256(fs.readFileSync(caseFile)) });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${expected.id}: expected=${expected.outcome}/${expected.reason} actual=${result.status}/${result.reason}`);
}
for (const [file, hash] of originalInputs) if (sha256(fs.readFileSync(file)) !== hash) throw new Error(`Read-only input changed: ${file}`);
const passed = verdicts.filter(v => v.passed).length;
const summary = { label: 'SYNTHETIC/NOT APPROVED/NON-PROTOCOL-RESULT', expectationSha256: frozen, total: verdicts.length, passed, failed: verdicts.length - passed, verdicts };
fs.writeFileSync(path.join(evidence, review ? 'review-fixture-verdicts.json' : 'fixture-verdicts.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`FIXTURES total=${summary.total} passed=${passed} failed=${summary.failed}`);
process.exitCode = summary.failed === 0 ? 0 : 1;
