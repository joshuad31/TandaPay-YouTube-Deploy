#!/usr/bin/env node
// Isolated gate-runner candidate. NON-PROTOCOL-RESULT until independently reviewed.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, isAbsolute, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseForgeLog, requiredChecks, classifyFailure, validateSizes, validateReceipts } from './gate-lib.mjs';
export { parseForgeLog, validateSizes, validateReceipts } from './gate-lib.mjs';

const RUNTIME_LIMIT = 24576, INITCODE_LIMIT = 49152, GAS_LIMIT = 4_000_000;
const sha = (data) => createHash('sha256').update(data).digest('hex');
const normalized = (data) => sha(data.toString('utf8').replace(/\r\n/g, '\n'));
const inside = (child, parent) => { const r = relative(parent, child); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };
const fail = (reason) => { throw new Error(reason); };

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; ++i) {
    const a = argv[i]; if (!a.startsWith('--')) { out._.push(a); continue; }
    const key = a.slice(2), value = argv[++i];
    if (!value || value.startsWith('--')) fail(`missing value for --${key}`);
    out[key] = value;
  }
  return out;
}
async function pinnedJson(path, hash, label) {
  if (!path || !hash) fail(`missing ${label} input or external SHA256`);
  const data = await readFile(path), got = sha(data);
  if (got !== hash.toLowerCase()) fail(`${label} fingerprint mismatch`);
  let value; try { value = JSON.parse(data.toString('utf8')); } catch { fail(`${label} is not valid JSON`); }
  return { value, hash: got, path: resolve(path), raw: data };
}
async function defaultTreeIdentity(repo) {
  const run = (args) => new Promise((res, rej) => {
    const p = spawn('git', args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { err += b; });
    p.on('error', rej); p.on('close', (code) => code === 0 ? res(out) : rej(new Error(`git failed: ${err}`)));
  });
  const names = (await run(['ls-files', '-co', '--exclude-standard'])).trim().split(/\r?\n/).filter(Boolean).sort();
  const records = [];
  for (const name of names) { const data = await readFile(join(repo, name)); records.push([name, data.length, sha(data)]); }
  return { treeSha256: sha(JSON.stringify(records)), files: records.length, contractSha256: sha(await readFile(join(repo, 'contracts/TandaPay.sol'))) };
}
export async function execute(command, args, options, executor) {
  if (executor) return executor({ command, args, ...options });
  await mkdir(dirname(options.stdoutPath), { recursive: true });
  const { createWriteStream } = await import('node:fs');
  const stdout = createWriteStream(options.stdoutPath), stderr = createWriteStream(options.stderrPath);
  const child = spawn(command, args, { cwd: options.cwd, env: { ...process.env, ...(options.env || {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(stdout); child.stderr.pipe(stderr);
  return new Promise((res) => {
    child.on('error', (error) => { stdout.end(); stderr.end(); res({ code: null, signal: null, spawnError: String(error) }); });
    child.on('close', (code, signal) => { stdout.end(); stderr.end(); res({ code, signal, spawnError: null }); });
  });
}

async function boundedTranscript(path) {
  const { createReadStream } = await import('node:fs'); const readline = (await import('node:readline')).default;
  const rl = readline.createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let text = '', truncated = false;
  for await (const line of rl) { if (text.length + line.length > 4 * 1024 * 1024) { truncated = true; break; } text += line + '\n'; }
  rl.close(); return { text, truncated };
}
async function detectVersions(executor, repo, out) {
  const versions = {};
  for (const [name, command, args] of [['node', process.execPath, ['--version']], ['forge', 'forge', ['--version']], ['solc', 'solc', ['--version']]]) {
    const stdoutPath = join(out, `version-${name}.log`), stderrPath = join(out, `version-${name}.stderr.log`);
    const r = await execute(command, args, { cwd: repo, env: {}, stdoutPath, stderrPath }, executor);
    versions[name] = { execution: r, log: stdoutPath };
  }
  return versions;
}
export async function runCandidate(options) {
  const args = options.args || {}, repo = resolve(args.repo || '.');
  if (!args.repo) fail('--repo is required'); if (!args.gate) fail('--gate is required');
  const mode = args.mode || 'campaign'; if (!['campaign', 'audit', 'fixture'].includes(mode)) fail(`unknown mode ${mode}`);
  const out = resolve(args.out || ''); if (!out) fail('--out is required'); if (inside(out, repo)) fail('--out must be outside the inspected repository');
  await mkdir(out, { recursive: true });
  const report = { label: mode === 'fixture' ? 'NON-PROTOCOL-RESULT: synthetic fixture' : 'CANDIDATE EVIDENCE — NOT RELEASE APPROVAL', mode, gate: args.gate, repo, out, commands: [], results: {}, errors: [] };
  const manifest = await pinnedJson(args.manifest, args['manifest-sha256'], 'manifest'); report.manifestSha256 = manifest.hash;
  const campaignLike = mode === 'campaign' || mode === 'fixture';
  const baseline = campaignLike ? await pinnedJson(args.baseline, args['baseline-sha256'], 'manager baseline') : null;
  const accepted = campaignLike && args.gate !== 'gate-0' ? await pinnedJson(args.accepted, args['accepted-sha256'], 'accepted result') : null;
  if (campaignLike && !baseline) fail('missing manager baseline');
  if (campaignLike && args.gate !== 'gate-0' && !accepted) fail('missing prior accepted result');
  const inventoryInput = await pinnedJson(args.inventory, args['inventory-sha256'], 'trusted test inventory');
  const inventory = inventoryInput.value.tests;
  if (!Array.isArray(inventory) || !inventory.length || new Set(inventory).size !== inventory.length) fail('invalid trusted test inventory');
  report.inventorySha256 = inventoryInput.hash;
  const identity = options.treeIdentity ? await options.treeIdentity(repo) : await defaultTreeIdentity(repo); report.sourceIdentity = identity;
  const required = requiredChecks(manifest.value, args.gate, accepted?.value);
  for (const id of required) if (!inventory.includes(id)) fail(`required check absent from trusted inventory: ${id}`);
  const protectedResults = [];
  for (const [file, want] of Object.entries(manifest.value.protectedFiles || {})) {
    let data; try { data = await readFile(join(repo, file)); } catch { fail(`protected file missing: ${file}`); }
    const raw = sha(data), lf = normalized(data); protectedResults.push({ file, rawSha256: raw, normalizedLfSha256: lf, expectedNormalizedLfSha256: want });
    if (lf !== want) fail(`protected input fingerprint mismatch: ${file}`);
  }
  report.protectedInputs = protectedResults;
  if (campaignLike) {
    const lockExecution = await execute(process.execPath, [join(repo, 'tools/check-lock.mjs')], { cwd: repo, env: {}, stdoutPath: join(out, 'check-lock.stdout.log'), stderrPath: join(out, 'check-lock.stderr.log') }, options.executor);
    report.checkLockExecution = lockExecution;
    if (lockExecution.code !== 0 || lockExecution.signal || lockExecution.spawnError) fail('protected check-lock execution failed');
  }
  report.results.integrity = { status: 'PASS', errors: [] };
  report.toolchain = options.toolVersions || await detectVersions(options.executor, repo, out);
  report.effectiveConfiguration = { fuzzSeed: manifest.value.fuzzSeed, foundrySha256: sha(await readFile(join(repo, 'foundry.toml'))), gasCapPerTransaction: 4_000_000 };
  report.campaignId = sha(JSON.stringify({ source: identity, manifest: manifest.hash, inventory: inventoryInput.hash, protected: protectedResults, toolVersions: report.toolchain, effective: report.effectiveConfiguration, gate: args.gate, executionModes: ['plain', 'isolated'] }));
  if (baseline) {
    if (!baseline.value.managerBaseline || !baseline.value.sourceIdentity) fail('invalid manager baseline provenance');
    if (baseline.value.campaignId === report.campaignId) fail('candidate cannot be its own original baseline'); report.baselineIdentity = baseline.value.sourceIdentity;
  }
  if (accepted) report.acceptedIdentity = { campaignId: accepted.value.campaignId, greens: accepted.value.greens };
  return finishCampaign({ options, args, repo, out, mode, report, manifest, identity, inventory, required });
}
async function finishCampaign({ options, args, repo, out, mode, report, manifest, identity, inventory, required }) {
  if (mode === 'audit') {
    const imported = await pinnedJson(args.results, args['results-sha256'], 'imported results');
    const match = imported.value.campaignId === report.campaignId && imported.value.sourceIdentity?.treeSha256 === identity.treeSha256;
    report.results.audit = { status: match ? 'AUDIT_ONLY_PASS' : 'AUDIT_ONLY_FAIL', errors: match ? [] : ['imported campaign identity mismatch'], releaseApproval: false };
    report.overall = report.results.audit.status; await writeFile(join(out, 'candidate-result.json'), JSON.stringify(report, null, 2) + '\n'); return report;
  }
  const runs = {};
  for (const kind of ['plain', 'isolated']) {
    if (kind === 'isolated' && args['skip-isolated'] === 'true') { report.results.isolated = { status: 'INCOMPLETE', errors: ['isolated execution evidence missing'] }; continue; }
    const forgeArgs = ['test', '--fuzz-seed', manifest.value.fuzzSeed]; if (kind === 'isolated') forgeArgs.push('--isolate');
    const stdoutPath = join(out, `forge-${kind}.stdout.log`), stderrPath = join(out, `forge-${kind}.stderr.log`);
    const env = { FOUNDRY_CACHE_PATH: join(out, 'cache'), FOUNDRY_OUT: join(out, 'out') };
    const execution = await execute('forge', forgeArgs, { cwd: repo, env, stdoutPath, stderrPath }, options.executor);
    const a = await boundedTranscript(stdoutPath), b = await boundedTranscript(stderrPath);
    const parsed = parseForgeLog(a.text + '\n' + b.text, inventory), errors = [...parsed.errors];
    if (a.truncated || b.truncated) errors.push('bounded parser transcript limit exceeded');
    if (execution.spawnError) errors.push('command spawn error'); if (execution.signal) errors.push(`command terminated by signal ${execution.signal}`);
    if (![0, 1].includes(execution.code)) errors.push(`abnormal exit ${execution.code}`);
    const failing = [...parsed.statuses].filter(([, s]) => s !== 'Success');
    for (const [id] of failing) { const why = classifyFailure(manifest.value, args.gate, id, required); if (!why.startsWith('permitted')) errors.push(`${why}: ${id}`); }
    if (execution.code === 0 && failing.length) errors.push('exit 0 conflicts with failures');
    if (execution.code === 1 && !failing.length && !parsed.errors.length) errors.push('exit 1 without reported test failure');
    runs[kind] = { status: errors.length ? 'FAIL' : 'PASS', errors, execution, statuses: Object.fromEntries(parsed.statuses), finalCounts: parsed.finalCounts, command: ['forge', ...forgeArgs].join(' '), cwd: repo, envOverrides: env, stdoutPath, stderrPath };
    report.commands.push({ kind, command: runs[kind].command, ...execution });
  }
  report.results.functionalPlain = runs.plain;
  report.results.functionalIsolated = runs.isolated || { status: 'INCOMPLETE', errors: ['isolated execution evidence missing'] };
  const physical = await pinnedJson(args['physical-policy'], args['physical-policy-sha256'], 'physical policy');
  const sizes = args.sizes ? await pinnedJson(args.sizes, args['sizes-sha256'], 'sizes') : null;
  const receipts = args.receipts ? await pinnedJson(args.receipts, args['receipts-sha256'], 'receipts') : null;
  report.results.sizes = validateSizes(sizes?.value, physical.value, identity);
  report.results.receipts = validateReceipts(receipts?.value, physical.value, identity);
  const all = Object.values(report.results);
  report.overall = all.some((r) => r.status === 'FAIL') ? 'FAIL' : all.every((r) => r.status === 'PASS') ? 'PASS' : 'INCOMPLETE';
  report.releaseApproval = false;
  const greens = Object.entries(runs.plain.statuses || {}).filter(([, s]) => s === 'Success').map(([id]) => id).sort();
  await writeFile(join(out, 'greens.json'), JSON.stringify({ campaignId: report.campaignId, gate: args.gate, greens }, null, 2) + '\n');
  await writeFile(join(out, 'VERDICT.txt'), `${report.label}\n${report.overall} ${args.gate}\n`);
  await writeFile(join(out, 'candidate-result.json'), JSON.stringify(report, null, 2) + '\n'); return report;
}
async function main() {
  try { const report = await runCandidate({ args: parseArgs(process.argv.slice(2)) }); console.log(JSON.stringify({ overall: report.overall, out: report.out, label: report.label })); process.exitCode = report.overall === 'PASS' ? 0 : 1; }
  catch (error) { console.error(`FAIL ${error.message}`); process.exitCode = 1; }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

