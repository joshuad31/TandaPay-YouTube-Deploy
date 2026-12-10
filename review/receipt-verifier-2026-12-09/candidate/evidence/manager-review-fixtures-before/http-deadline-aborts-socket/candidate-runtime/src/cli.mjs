import fs from 'node:fs';
import path from 'node:path';
import { EvidenceError, canonical, sha256 } from './util.mjs';
import { resolveEvidenceOutput } from './confinement.mjs';
import { verify } from './verifier.mjs';

function parseArgs(argv) {
  const options = {};
  const allowed = new Set(['--policy','--policy-sha256','--report','--rpc-url','--out','--timeout-ms','--max-response-bytes']);
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    if (!allowed.has(flag) || i + 1 >= argv.length || Object.hasOwn(options, flag)) throw new EvidenceError('FAIL', `invalid arguments: ${flag}`, 'input', 'ARGUMENTS');
    options[flag] = argv[i + 1];
  }
  for (const flag of ['--policy','--policy-sha256','--report','--rpc-url','--out']) if (!options[flag]) throw new EvidenceError('FAIL', `missing required argument ${flag}`, 'input', 'ARGUMENTS');
  return options;
}

function readBounded(file) {
  const bytes = fs.readFileSync(file);
  if (bytes.length > 8 * 1024 * 1024) throw new EvidenceError('FAIL', 'input exceeds 8 MiB bound', 'input', 'INPUT_SIZE');
  return bytes;
}

export async function main(argv = process.argv.slice(2)) {
  let result;
  let output;
  try {
    const args = parseArgs(argv);
    output = resolveEvidenceOutput(args['--out']);
    const transcriptOutput = path.join(path.dirname(output), 'transcript.json');
    if (fs.existsSync(output) || fs.existsSync(transcriptOutput)) {
      output = null;
      throw new EvidenceError('FAIL', 'output already exists; refusing to overwrite', 'confinement', 'OUTPUT_EXISTS');
    }
    const policyBytes = readBounded(args['--policy']);
    const reportBytes = readBounded(args['--report']);
    let policy, report;
    try { policy = JSON.parse(policyBytes.toString('utf8')); report = JSON.parse(reportBytes.toString('utf8')); }
    catch { throw new EvidenceError('FAIL', 'malformed policy or report JSON', 'input', 'JSON'); }
    const timeoutMs = args['--timeout-ms'] === undefined ? 5000 : Number(args['--timeout-ms']);
    const maxResponseBytes = args['--max-response-bytes'] === undefined ? 4 * 1024 * 1024 : Number(args['--max-response-bytes']);
    result = await verify({ policy, policyBytes, policySha256: args['--policy-sha256'].toLowerCase(), report, reportBytes, rpcUrl: args['--rpc-url'], timeoutMs, maxResponseBytes });
  } catch (error) {
    result = { schema: 'tandapay-receipt-verification/v1', label: 'NON-PROTOCOL-RESULT', status: error.status ?? 'FAIL', reason: error.reason ?? String(error), assertions: [{ id: 'fatal:cli', assertion: error.assertion ?? 'input', status: error.status ?? 'FAIL', reason: error.reason ?? String(error), code: error.code }], counts: { rpcCalls: 0 }, transcript: { requestedMethods: [], calls: [] } };
  }
  if (output) {
    fs.mkdirSync(path.dirname(output), { recursive: true });
    const text = JSON.stringify(result, null, 2) + '\n';
    fs.writeFileSync(output, text, { flag: 'wx' });
    const transcriptPath = path.join(path.dirname(output), 'transcript.json');
    fs.writeFileSync(transcriptPath, JSON.stringify({ inputHashes: result.inputHashes, requestedMethods: result.transcript.requestedMethods, calls: result.transcript.calls, transcriptSha256: sha256(canonical(result.transcript)) }, null, 2) + '\n', { flag: 'wx' });
  }
  process.stdout.write(JSON.stringify({ status: result.status, reason: result.reason, output, outputSha256: output ? sha256(fs.readFileSync(output)) : null }, null, 2) + '\n');
  return result.status === 'PASS' ? 0 : 1;
}
