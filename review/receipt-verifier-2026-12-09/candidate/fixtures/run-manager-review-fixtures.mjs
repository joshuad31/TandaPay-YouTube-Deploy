import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setupManagerReviewCase } from './manager-review-cases.mjs';
import { transportFor } from './fixture-base.mjs';

const work = fileURLToPath(new URL('../', import.meta.url));
const candidateRoot = path.resolve(process.env.CANDIDATE_ROOT ?? work);
const label = process.env.RUN_LABEL ?? 'after';
const evidence = path.join(work, 'evidence');
const artifactRoot = path.join(evidence, `manager-review-fixtures-${label}`);
fs.mkdirSync(artifactRoot, { recursive: true });
const { verify } = await import(pathToFileURL(path.join(candidateRoot, 'src/verifier.mjs')).href);
const { validateEndpoint } = await import(pathToFileURL(path.join(candidateRoot, 'src/rpc.mjs')).href);
const { sha256 } = await import(pathToFileURL(path.join(candidateRoot, 'src/util.mjs')).href);
const inventoryBytes = fs.readFileSync(path.join(work, 'fixtures/MANAGER-REVIEW-EXPECTATIONS.json'));
const inventory = JSON.parse(inventoryBytes);
const frozen = fs.readFileSync(path.join(work, 'fixtures/MANAGER-REVIEW-EXPECTATIONS.json.sha256'), 'utf8').trim().split(/\s+/)[0];
if (sha256(inventoryBytes) !== frozen) throw new Error('Manager-review inventory hash changed after freeze');
const candidateHashes = snapshotCandidate();
const verdicts = [];

function snapshotCandidate() {
  const map = new Map();
  for (const rel of ['verify-receipt.mjs', 'src', 'fixtures']) {
    const root = path.join(candidateRoot, rel);
    if (!fs.existsSync(root)) continue;
    if (fs.statSync(root).isFile()) { map.set(root, sha256(fs.readFileSync(root))); continue; }
    for (const file of fs.readdirSync(root).sort()) {
      const full = path.join(root, file);
      if (fs.statSync(full).isFile()) map.set(full, sha256(fs.readFileSync(full)));
    }
  }
  return map;
}

for (const expected of inventory.cases) {
  const fixture = setupManagerReviewCase(expected.id);
  const policyBytes = Buffer.from(JSON.stringify(fixture.policy, null, 2) + '\n');
  const reportBytes = Buffer.from(JSON.stringify(fixture.report, null, 2) + '\n');
  let result;
  let metrics = { transportCalls: 0 };
  if (expected.id === 'http-deadline-aborts-socket') {
    const caseDir = path.join(artifactRoot, expected.id);
    fs.rmSync(caseDir, { recursive: true, force: true });
    const runtimeRoot = path.join(caseDir, 'candidate-runtime');
    fs.mkdirSync(runtimeRoot, { recursive: true });
    fs.cpSync(path.join(candidateRoot, 'src'), path.join(runtimeRoot, 'src'), { recursive: true });
    fs.copyFileSync(path.join(candidateRoot, 'verify-receipt.mjs'), path.join(runtimeRoot, 'verify-receipt.mjs'));
    const output = path.join(runtimeRoot, 'evidence/result.json');
    const probe = await runHttpProbe(output, runtimeRoot);
    const cliFile = path.join(path.dirname(output), 'result.json');
    result = fs.existsSync(cliFile) ? JSON.parse(fs.readFileSync(cliFile, 'utf8')) : { status: 'INCOMPLETE', reason: 'CLI probe did not write result', assertions: [] };
    metrics = { ...probe.metrics, ...probe };
  } else if (fixture.endpoint) {
    try { validateEndpoint(fixture.endpoint); result = { status: 'PASS', reason: 'literal loopback endpoint accepted', assertions: [{ id: 'endpoint', assertion: 'transport.endpoint', status: 'VERIFIED', reason: 'literal loopback endpoint accepted' }], transcript: { calls: [] } }; }
    catch (error) { result = { status: error.status, reason: error.reason, assertions: [{ id: 'endpoint', assertion: error.assertion, status: error.status, reason: error.reason }], transcript: { calls: [] } }; }
  } else {
    let transportCalls = 0;
    const transport = transportFor(fixture.chain);
    result = await verify({ policy: fixture.policy, policyBytes, policySha256: sha256(policyBytes), report: fixture.report, reportBytes, rpcUrl: 'http://127.0.0.1:8545', transport: request => { transportCalls++; return transport(request); }, timeoutMs: 100, maxResponseBytes: 1024 * 1024 });
    metrics.transportCalls = transportCalls;
  }
  const reasonFound = result.reason?.includes(expected.reason) || result.assertions?.some(a => a.reason?.includes(expected.reason));
  const categoriesFound = (expected.assertions ?? []).every(category => result.assertions?.some(a => a.assertion === category)) && (expected.required ?? []).every(category => result.assertions?.some(a => a.assertion === category && a.status === 'VERIFIED'));
  const checks = {};
  for (const [key, value] of Object.entries(expected.checks ?? {})) checks[key] = metrics[key] === value;
  const methods = result.transcript?.calls?.map(c => c.method) ?? [];
  const noMutating = !methods.some(m => !['eth_chainId','eth_getBlockByNumber','eth_getBlockByHash','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getCode','eth_getBalance','eth_call','debug_traceTransaction'].includes(m));
  const passed = result.status === expected.outcome && reasonFound && categoriesFound && noMutating && Object.values(checks).every(Boolean);
  const artifact = { label: 'SYNTHETIC / NOT APPROVED / NON-PROTOCOL-RESULT', caseId: expected.id, policy: fixture.policy, report: fixture.report, result, metrics, checks: { reasonFound, categoriesFound, noMutating, ...checks } };
  const file = path.join(artifactRoot, `${expected.id}.json`);
  fs.writeFileSync(file, JSON.stringify(artifact, null, 2) + '\n');
  verdicts.push({ id: expected.id, expectedOutcome: expected.outcome, actualOutcome: result.status, expectedReason: expected.reason, actualReason: result.reason, expectedChecks: expected.checks ?? {}, actualChecks: metrics, passed, artifact: path.relative(work, file), artifactSha256: sha256(fs.readFileSync(file)) });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${expected.id}: expected=${expected.outcome}/${expected.reason} actual=${result.status}/${result.reason} checks=${JSON.stringify(metrics)}`);
}


for (const [file, hash] of candidateHashes) if (sha256(fs.readFileSync(file)) !== hash) throw new Error(`Candidate input changed: ${file}`);
const passed = verdicts.filter(v => v.passed).length;
const summary = { label: 'SYNTHETIC / NOT APPROVED / NON-PROTOCOL-RESULT', runLabel: label, candidateRoot, expectationSha256: frozen, total: verdicts.length, passed, failed: verdicts.length - passed, verdicts };
fs.writeFileSync(path.join(evidence, `manager-review-fixture-verdicts-${label}.json`), JSON.stringify(summary, null, 2) + '\n');
console.log(`MANAGER_REVIEW_FIXTURES label=${label} total=${summary.total} passed=${passed} failed=${summary.failed}`);
process.exitCode = summary.failed === 0 ? 0 : 1;

async function runHttpProbe(output, runtimeRoot) {
  return new Promise(resolve => {
    const started = performance.now();
    const child = spawn(process.execPath, [path.join(work, 'fixtures/http-deadline-cli-probe.mjs'), runtimeRoot, path.join(work, 'examples/SYNTHETIC-POLICY.json'), path.join(work, 'examples/SYNTHETIC-REPORT.json'), output], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    let timedOut = false;
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, 1500);
    child.on('close', () => {
      clearTimeout(timer);
      const metricsFile = path.join(path.dirname(output), 'cleanup-metrics.json');
      const measured = fs.existsSync(metricsFile) ? JSON.parse(fs.readFileSync(metricsFile, 'utf8')) : {};
      resolve({ cliExited: !timedOut && measured.mainReturned === true, boundedExit: !timedOut && performance.now() - started < 1500, socketClosed: measured.socketClosed === true, responseClosed: measured.responseClosed === true, requestCount: measured.requestCount ?? 0, returnedAfterMs: measured.returnedAfterMs ?? null, timedOut, stderr });
    });
  });
}
