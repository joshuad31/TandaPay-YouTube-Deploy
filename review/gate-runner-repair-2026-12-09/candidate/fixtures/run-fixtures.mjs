#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const candidateModule = await import(process.env.CANDIDATE || '../check-gate-candidate.mjs');
const { runCandidate, execute } = candidateModule;
const work = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(work, 'evidence', process.env.REVIEW === '1' ? 'review-fixture-runs' : 'fixture-runs');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const json = async (p, v) => { await mkdir(dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(v, null, 2) + '\n'); return sha(await readFile(p)); };
const review = process.env.REVIEW === '1';
const expected = JSON.parse(await readFile(join(work, review ? 'fixtures/REVIEW-EXPECTATIONS.json' : 'fixtures/EXPECTATIONS.json'), 'utf8'));
const tests = Array.from({ length: 25 }, (_, i) => `Fixture::test${String(i + 1).padStart(2, '0')}`);
const required = tests.slice(0, 23);
const identity = { treeSha256: 'a'.repeat(64), contractSha256: 'b'.repeat(64), files: 25 };
const foundryConfig = { optimizer: true, optimizer_runs: 1, via_ir: true, evm_version: 'paris', bytecode_hash: 'none' };
const toolVersions = { node: 'v22.14.0', forge: '1.10.1', solc: '0.8.24', foundryConfig };
function logFor(statuses, opts = {}) {
  const entries = Object.entries(statuses); let out = `Ran ${entries.length} tests for test/contract/Fixture.t.sol:Fixture\n`;
  for (const [id, status] of entries) { const name = id.split('::')[1]; out += `[${status === 'Success' ? 'PASS' : 'FAIL'}] ${name}() ()\n`; }
  if (opts.duplicate) out += '[PASS] test01() ()\n[FAIL] test01() ()\n';
  const passed = Object.values(statuses).filter((s) => s === 'Success').length, failed = Object.values(statuses).filter((s) => s === 'Failure').length;
  out += `Suite result: ${failed ? 'FAILED' : 'ok'}. ${passed} passed, ${failed} failed, 0 skipped\n`;
  if (opts.compiler) out += 'Compiler run failed\nError: Solc failed\n';
  if (!opts.partial) out += `Ran 1 test suite: ${passed} tests passed, ${failed} failed, 0 skipped\n`;
  return out;
}
function completeStatuses(overrides = {}) { return Object.fromEntries(tests.map((id) => [id, overrides[id] || 'Success'])); }
function sizes() { return { buildId: 'build-fixture', sourceTreeSha256: identity.treeSha256, contractSha256: identity.contractSha256, artifacts: [{ name: 'TandaPay', runtimeBytes: 23000, initcodeBytes: 24000 }] }; }
function receipts() { return { chainId: 31337, buildId: 'build-fixture', sourceTreeSha256: identity.treeSha256, contractSha256: identity.contractSha256, tokenDecimals: 18, configurations: [{ label: '44x9', members: 44, groups: 9, receipts: [{ label: 'claim-payout', hash: '0x' + '1'.repeat(64), blockNumber: 1, status: 'success', gasLimit: 4000000, gasUsed: 100 }], workflows: [{ name: 'combined', walletCompletion: { claimant: { actual: 1760 } }, stateAssertions: { paid: true } }] }] }; }
function physicalPolicy() { return { buildId: 'build-fixture', chainId: 31337, requiredArtifacts: ['TandaPay'], configurations: [{ label: '44x9', members: 44, groups: 9, workflows: [{ name: 'combined', operations: ['claim-payout'], walletCompletion: [{ key: 'claimant', expected: 1760 }], stateAssertions: [{ key: 'paid', expected: true }] }] }] }; }
async function setup(id) {
  const dir = join(root, id); await rm(dir, { recursive: true, force: true }); await mkdir(join(dir, 'repo/tools'), { recursive: true }); await mkdir(join(dir, 'inputs'), { recursive: true });
  await writeFile(join(dir, 'repo/foundry.toml'), '[profile.default]\n');
  await writeFile(join(dir, 'repo/tools/check-lock.mjs'), '// protected checker\n');
  const checker = sha(await readFile(join(dir, 'repo/tools/check-lock.mjs')));
  const manifest = { gates: { 'gate-0': { mustPass: required }, 'gate-1': { mustPass: [] }, 'gate-2': { mustPass: [] }, 'gate-3': { mustPass: [] }, 'gate-4': { mustPass: [] } }, assignedLayer: { 'Fixture::test24': 'gate-4' }, protectedFiles: { 'tools/check-lock.mjs': checker }, fuzzSeed: '0x1' };
  const manifestHash = await json(join(dir, 'inputs/manifest.json'), manifest);
  const inventoryHash = await json(join(dir, 'inputs/inventory.json'), { tests });
  const compatibility = { forge: '1.10.1', solc: '0.8.24', fuzzSeed: '0x1', lockSha256: checker, inventorySha256: inventoryHash, protectedInputs: { 'tools/check-lock.mjs': checker }, foundryConfig };
  const modes = (greens) => ({ plain: { greens }, isolated: { greens } });
  const baselineHash = await json(join(dir, 'inputs/baseline.json'), { managerBaseline: true, status: 'ACCEPTED', gate: 'gate-0', stage: 'gate-0', sourceIdentity: { treeSha256: 'c'.repeat(64), contractSha256: 'd'.repeat(64) }, campaignId: 'original-baseline', modes: modes(required), compatibility });
  const acceptedHash = await json(join(dir, 'inputs/accepted.json'), { accepted: true, status: 'ACCEPTED', gate: 'gate-2', stage: 'gate-2', sourceIdentity: { treeSha256: 'e'.repeat(64), contractSha256: 'f'.repeat(64) }, campaignId: 'prior', modes: modes(['Fixture::test24']), compatibility });
  const policyHash = await json(join(dir, 'inputs/physical-policy.json'), physicalPolicy());
  const args = { repo: join(dir, 'repo'), gate: 'gate-0', mode: 'fixture', out: join(dir, 'output'), manifest: join(dir, 'inputs/manifest.json'), 'manifest-sha256': manifestHash, inventory: join(dir, 'inputs/inventory.json'), 'inventory-sha256': inventoryHash, baseline: join(dir, 'inputs/baseline.json'), 'baseline-sha256': baselineHash, accepted: join(dir, 'inputs/accepted.json'), 'accepted-sha256': acceptedHash, 'physical-policy': join(dir, 'inputs/physical-policy.json'), 'physical-policy-sha256': policyHash };
  const sizesHash = await json(join(dir, 'inputs/sizes.json'), sizes()); args.sizes = join(dir, 'inputs/sizes.json'); args['sizes-sha256'] = sizesHash;
  const receiptHash = await json(join(dir, 'inputs/receipts.json'), receipts()); args.receipts = join(dir, 'inputs/receipts.json'); args['receipts-sha256'] = receiptHash;
  return { dir, args, manifest };
}


async function corpusHash(dir) {
  const records = []; const fs = await import('node:fs/promises');
  async function walk(p) { for (const e of await fs.readdir(p, { withFileTypes: true })) { const f = join(p, e.name); if (e.isDirectory()) await walk(f); else records.push([f, sha(await readFile(f))]); } }
  await walk(dir); return sha(JSON.stringify(records.sort()));
}
const originalReasons = {
  'valid-complete-campaign':'all mandatory evidence complete', 'valid-4m-physical':'all mandatory evidence complete',
  'missing-baseline':'manager baseline', 'accepted-hash-mismatch':'accepted result fingerprint mismatch', 'manifest-hash-mismatch':'manifest fingerprint mismatch', 'protected-helper-modified':'protected input fingerprint mismatch',
  'accepted-inv4-regression':'required failure: Fixture::test24', 'only-23-pass-lines':'final summary missing', 'approved-deferred-failure':'all mandatory evidence complete', 'new-unassigned-failure':'unassigned failure: Fixture::test25',
  'partial-output':'final summary missing', 'process-killed':'SIGKILL', 'spawn-error':'spawn error', 'compiler-error':'compiler or build error', 'duplicate-conflicting-result':'duplicate conflicting result', 'missing-invariant-result':'missing invariant/test result Fixture::test25',
  'missing-isolated':'isolated execution evidence missing', 'missing-sizes':'size evidence missing', 'missing-receipts':'receipt evidence missing', 'creation-limit-8m':'submitted gas limit exceeds 4000000', 'used-above-limit':'gas used exceeds submitted limit',
  'reverted-transaction':'transaction not successful', 'unmined-transaction':'unmined transaction', 'missing-required-operation':'required operation missing', 'wrong-chain-identity':'chain identity mismatch', 'wrong-build-identity':'build or source identity mismatch',
  'missing-wallet-completion':'wallet completion assertion missing/mismatched', 'stale-import':'imported campaign identity mismatch', 'matching-import':'all mandatory evidence complete', 'read-only-inputs-and-output-confinement':'all mandatory evidence complete'
};
const verdicts = [];
for (const item of expected.cases) {
  const ctx = await setup(item.id); let commands = 0, statuses = completeStatuses(), execution = { code: 0, signal: null, spawnError: null }, raw = logFor(statuses);
  const args = { ...ctx.args }; let physical = receipts(), mutateManifest = false, baselineMutate = false, acceptedMutate = false, candidateToolVersions = toolVersions, realStreaming = false;
  const mutateBaseline = async (fn) => { const b = JSON.parse(await readFile(args.baseline, 'utf8')); fn(b); args['baseline-sha256'] = await json(args.baseline, b); baselineMutate = true; };
  const mutateAccepted = async (fn) => { const a = JSON.parse(await readFile(args.accepted, 'utf8')); fn(a); args['accepted-sha256'] = await json(args.accepted, a); acceptedMutate = true; };
  switch (item.id) {
    case 'missing-baseline': delete args.baseline; delete args['baseline-sha256']; break;
    case 'accepted-hash-mismatch': args.gate = 'gate-3'; args['accepted-sha256'] = '0'.repeat(64); break;
    case 'manifest-hash-mismatch': args['manifest-sha256'] = '0'.repeat(64); break;
    case 'protected-helper-modified': await writeFile(join(ctx.dir, 'repo/tools/check-lock.mjs'), '// modified\n'); break;
    case 'accepted-inv4-regression': args.gate = 'gate-3'; statuses['Fixture::test24'] = 'Failure'; raw = logFor(statuses); break;
    case 'only-23-pass-lines': statuses = Object.fromEntries(required.map((id) => [id, 'Success'])); raw = logFor(statuses, { partial: true }); break;
    case 'approved-deferred-failure': ctx.manifest.deferredFailures = [{ test: 'Fixture::test24', reason: 'approved fixture deferral', throughGate: 'gate-4' }]; mutateManifest = true; statuses['Fixture::test24'] = 'Failure'; raw = logFor(statuses); break;
    case 'new-unassigned-failure': statuses['Fixture::test25'] = 'Failure'; raw = logFor(statuses); break;
    case 'partial-output': raw = logFor(statuses, { partial: true }); break;
    case 'process-killed': execution = { code: null, signal: 'SIGKILL', spawnError: null }; break;
    case 'spawn-error': execution = { code: null, signal: null, spawnError: 'ENOENT' }; break;
    case 'compiler-error': raw += '\nCompiler run failed\n'; break;
    case 'duplicate-conflicting-result': raw = logFor(statuses, { duplicate: true }); break;
    case 'missing-invariant-result': delete statuses['Fixture::test25']; raw = logFor(statuses); break;
    case 'missing-isolated': args['skip-isolated'] = 'true'; break;
    case 'missing-sizes': delete args.sizes; delete args['sizes-sha256']; break;
    case 'missing-receipts': delete args.receipts; delete args['receipts-sha256']; break;
    case 'creation-limit-8m': physical.configurations[0].receipts[0].gasLimit = 8000000; break;
    case 'used-above-limit': physical.configurations[0].receipts[0].gasUsed = 4000001; break;
    case 'reverted-transaction': physical.configurations[0].receipts[0].status = 'reverted'; break;
    case 'unmined-transaction': delete physical.configurations[0].receipts[0].blockNumber; break;
    case 'missing-required-operation': physical.configurations[0].receipts[0].label = 'other'; break;
    case 'wrong-chain-identity': physical.chainId = 1; break;
    case 'wrong-build-identity': physical.buildId = 'other'; break;
    case 'missing-wallet-completion': delete physical.configurations[0].workflows[0].walletCompletion; break;
    case 'gate0-baseline-only-green-red': case 'gate0-baseline-only-green-red-campaign-mode':
      if (item.id.endsWith('campaign-mode')) args.mode = 'campaign';
      ctx.manifest.assignedLayer['Fixture::test25'] = 'gate-4'; mutateManifest = true;
      await mutateBaseline((b) => { for (const m of ['plain','isolated']) b.modes[m].greens = [...required, 'Fixture::test25']; });
      statuses['Fixture::test25'] = 'Failure'; raw = logFor(statuses); break;
    case 'baseline-green-protected-at-later-gate':
      args.gate = 'gate-3'; await mutateBaseline((b) => { for (const m of ['plain','isolated']) b.modes[m].greens = [...required, 'Fixture::test25']; });
      statuses['Fixture::test25'] = 'Failure'; raw = logFor(statuses); break;
    case 'baseline-missing-plain-mode': await mutateBaseline((b) => { delete b.modes.plain; }); break;
    case 'baseline-missing-isolated-mode': await mutateBaseline((b) => { delete b.modes.isolated; }); break;
    case 'prior-result-not-accepted': args.gate = 'gate-3'; await mutateAccepted((a) => { a.accepted = false; }); break;
    case 'prior-result-failed': args.gate = 'gate-3'; await mutateAccepted((a) => { a.status = 'FAILED'; }); break;
    case 'prior-result-wrong-stage': args.gate = 'gate-3'; await mutateAccepted((a) => { a.stage = 'gate-1'; a.gate = 'gate-1'; }); break;
    case 'baseline-wrong-forge': await mutateBaseline((b) => { b.compatibility.forge = '1.7.1'; }); break;
    case 'baseline-wrong-compiler': await mutateBaseline((b) => { b.compatibility.solc = '0.8.28'; }); break;
    case 'baseline-wrong-seed': await mutateBaseline((b) => { b.compatibility.fuzzSeed = '0x2'; }); break;
    case 'baseline-wrong-lock': await mutateBaseline((b) => { b.compatibility.lockSha256 = '0'.repeat(64); }); break;
    case 'baseline-wrong-inventory': await mutateBaseline((b) => { b.compatibility.inventorySha256 = '0'.repeat(64); }); break;
    case 'baseline-wrong-protected-config': await mutateBaseline((b) => { b.compatibility.protectedInputs['tools/check-lock.mjs'] = '0'.repeat(64); }); break;
    case 'baseline-wrong-foundry-config': await mutateBaseline((b) => { b.compatibility.foundryConfig.optimizer_runs = 200; }); break;
    case 'compatible-different-source': break;
    case 'failed-version-probe': candidateToolVersions = { ...toolVersions, forge: '' }; break;
    case 'actual-version-values': break;
    case 'real-child-stream-complete': realStreaming = true; break;
    case 'stale-import': args.mode = 'audit'; args.results = join(ctx.dir, 'inputs/import.json'); args['results-sha256'] = await json(args.results, { campaignId: 'stale', sourceIdentity: identity }); break;
    case 'matching-import': {
      const fake0 = async ({ stdoutPath, stderrPath, args: ca }) => { if (ca[0] === 'test') await writeFile(stdoutPath, raw); await writeFile(stderrPath, ''); return execution; };
      const first = await runCandidate({ args, treeIdentity: async () => identity, toolVersions, executor: fake0 });
      args.mode = 'audit'; args.results = join(ctx.dir, 'inputs/import.json'); args['results-sha256'] = await json(args.results, first); break;
    }
  }
  if (mutateManifest) args['manifest-sha256'] = await json(args.manifest, ctx.manifest);
  if (args.sizes && item.id !== 'missing-sizes' && item.id !== 'matching-import') args['sizes-sha256'] = await json(args.sizes, sizes());
  if (args.receipts && !['missing-receipts', 'matching-import'].includes(item.id)) args['receipts-sha256'] = await json(args.receipts, physical);
  if (execution.code === 0 && Object.values(statuses).some((s) => s === 'Failure')) execution.code = 1;
  const before = await corpusHash(join(ctx.dir, 'repo'));
  const fake = async ({ stdoutPath, stderrPath, args: ca }) => { if (ca[0] === 'test') { ++commands; await writeFile(stdoutPath, raw); await writeFile(stderrPath, ''); return execution; } await writeFile(stdoutPath, 'lock ok'); await writeFile(stderrPath, ''); return { code: 0, signal: null, spawnError: null }; };
  let actual, error;
  const selectedExecutor = realStreaming ? async (o) => o.args[0] === 'test'
    ? (++commands, execute(process.execPath, ['-e', `process.stdout.write(${JSON.stringify(raw)}); process.stderr.write('');`], o))
    : fake(o) : fake;
  try { actual = await runCandidate({ args, treeIdentity: async () => identity, toolVersions: candidateToolVersions, executor: selectedExecutor }); } catch (e) { error = e.message; }
  const after = await corpusHash(join(ctx.dir, 'repo'));
  if (item.id === 'actual-version-values') {
    assert.equal(actual.toolchain.forge, '1.10.1'); assert.equal(actual.toolchain.solc, '0.8.24');
    assert.equal(typeof actual.toolchain.node, 'string'); assert.equal(actual.toolchain.log, undefined);
  }
  if (item.id === 'read-only-inputs-and-output-confinement') assert.equal(before, after);
  const observed = actual?.overall || 'FAIL';
  const reason = error || actual?.results?.audit?.errors?.join(';') || Object.values(actual?.results || {}).flatMap((r) => r.errors || []).join(';') || 'all mandatory evidence complete';
  const commandsMatch = commands === item.commands;
  const reasonFragment = review ? item.reason : (originalReasons[item.id] || item.reason);
  const reasonMatch = !reasonFragment || reason.includes(reasonFragment);
  const pass = observed === item.expected && commandsMatch && reasonMatch && (item.id !== 'read-only-inputs-and-output-confinement' || before === after);
  verdicts.push({ id: item.id, expected: item.expected, observed, pass, reason, expectedReason: item.reason, reasonMatch, error, commands, expectedCommands: item.commands, commandsMatch, inputCorpusUnchanged: before === after });
}
const result = { label: expected.label, expectationSha256: sha(await readFile(join(work, review ? 'fixtures/REVIEW-EXPECTATIONS.json' : 'fixtures/EXPECTATIONS.json'))), passed: verdicts.filter((v) => v.pass).length, failed: verdicts.filter((v) => !v.pass).length, verdicts };
await json(join(work, review ? 'evidence/review-fixture-verdicts.json' : 'evidence/fixture-verdicts.json'), result);
console.log(JSON.stringify(result, null, 2));
if (result.failed) process.exitCode = 1;
