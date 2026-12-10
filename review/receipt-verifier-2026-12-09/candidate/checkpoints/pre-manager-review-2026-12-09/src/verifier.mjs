import { EvidenceError, compareBuild, expectEqual, canonical, rpcQuantity, sha256 } from './util.mjs';
import { RpcClient } from './rpc.mjs';
import { validatePolicy } from './policy.mjs';
import { validateReport } from './report.mjs';
import { verifyOperations } from './transactions.mjs';
import { verifyCodeAndState } from './state.mjs';
import { verifyChain, recheckChain } from './chain.mjs';

export async function verify({ policy, policyBytes, policySha256, report, reportBytes, rpcUrl, transport, timeoutMs, maxResponseBytes }) {
  const started = new Date().toISOString();
  const assertions = [];
  let rpc;
  let pinned = new Map();
  const transcript = { started, requestedMethods: [], calls: [] };
  const inputHashes = { policyActualSha256: sha256(policyBytes), policyExpectedSha256: policySha256, reportSha256: sha256(reportBytes) };
  try {
    let parsedPolicy, parsedReport;
    try { parsedPolicy = JSON.parse(Buffer.from(policyBytes).toString('utf8')); parsedReport = JSON.parse(Buffer.from(reportBytes).toString('utf8')); }
    catch { throw new EvidenceError('FAIL', 'malformed policy or report JSON bytes', 'input', 'JSON'); }
    expectEqual(canonical(policy), canonical(parsedPolicy), 'policy bytes do not match supplied object', 'build.identity');
    expectEqual(canonical(report), canonical(parsedReport), 'report bytes do not match supplied object', 'build.identity');
    policy = parsedPolicy;
    report = parsedReport;
    validatePolicy(policy);
    validateReport(report);
    if (typeof policySha256 !== 'string' || !/^[0-9a-f]{64}$/.test(policySha256)) throw new EvidenceError('FAIL', 'policySha256 must be a lowercase SHA-256', 'build.identity', 'SCHEMA');
    expectEqual(inputHashes.policyActualSha256, policySha256, 'build input hash mismatch: policy', 'build.identity');
    try { compareBuild(report.build, policy.build); assertions.push({ id: 'build:identity', assertion: 'build.identity', status: 'VERIFIED', reason: 'supplied build provenance matches pinned inputs' }); }
    catch (error) { assertions.push({ id: 'build:identity', assertion: error.assertion, status: error.status, reason: error.reason }); }
    assertions.push(...verifyInventories(policy, report));
    rpc = new RpcClient({ url: rpcUrl, transport, timeoutMs, maxResponseBytes });
    await verifyChain({ policy, report, rpc, pinned, assertions });
    if (pinned.size > 0) {
      assertions.push(...await verifyOperations({ policy, report, rpc, pinned }));
      assertions.push(...await verifyCodeAndState({ policy, report, rpc, pinned }));
      await recheckChain({ policy, rpc, pinned, assertions });
    }
  } catch (error) {
    assertions.push({ id: `fatal:${assertions.length}`, assertion: error.assertion ?? 'input', status: error.status ?? 'FAIL', reason: error.reason ?? String(error), code: error.code });
  }
  if (rpc) {
    transcript.requestedMethods = rpc.calls.map(c => c.method);
    transcript.calls = rpc.calls;
  }
  const status = assertions.some(a => a.status === 'FAIL') ? 'FAIL' : assertions.some(a => ['INCOMPLETE','UNSUPPORTED'].includes(a.status)) ? 'INCOMPLETE' : assertions.length > 0 && assertions.every(a => a.status === 'VERIFIED') ? 'PASS' : 'INCOMPLETE';
  return {
    schema: 'tandapay-receipt-verification/v1',
    label: 'SYNTHETIC/NOT APPROVED/NON-PROTOCOL-RESULT unless independently supplied policy and chain evidence say otherwise',
    status,
    reason: status === 'PASS' ? 'all required assertions verified' : assertions.find(a => a.status === status)?.reason ?? 'required assertion not verified',
    started,
    finished: new Date().toISOString(),
    inputHashes,
    chain: pinned.size ? { chainId: policy.chain.chainId, genesisHash: policy.chain.genesisHash, pinnedBlocks: [...pinned.values()].map(({ id, number, hash }) => ({ id, number, hash })) } : null,
    assertions,
    counts: { verified: assertions.filter(a => a.status === 'VERIFIED').length, failed: assertions.filter(a => a.status === 'FAIL').length, incomplete: assertions.filter(a => ['INCOMPLETE','UNSUPPORTED'].includes(a.status)).length, rpcCalls: transcript.calls.length },
    transcript,
    limitations: [
      'This verifies manager-pinned evidence, not all protocol semantics or owner approval.',
      'Build/source/compiler/linker provenance is supplied trusted input; chain runtime-code equality is verified separately.',
      'Factory provenance requires debug_traceTransaction callTracer CREATE/CREATE2 evidence naming the created address.',
      'Wallet attribution within a block is unsupported and is INCOMPLETE when requested.',
      'State decoding is limited to the documented ABI types in the policy schema.'
    ]
  };
}

function verifyInventories(policy, report) {
  const assertions = [];
  const groups = [
    ['code', policy.code, report.code, 'code.inventory', 'code record'],
    ['wallets', policy.wallets, report.wallets, 'wallet.inventory', 'wallet record'],
    ['stateAssertions', policy.stateAssertions, report.stateAssertions, 'state.inventory', 'state assertion record'],
    ['blocks', policy.blocks, report.blocks, 'chain.block', 'block record']
  ];
  for (const [, expected, actual, category, label] of groups) {
    const expectedIds = new Set(expected.map(item => item.id));
    const seen = new Set();
    for (const item of actual) {
      if (seen.has(item.id)) assertions.push({ id: `${category}:${item.id}`, assertion: category, status: 'FAIL', reason: `duplicate ${label}` });
      seen.add(item.id);
      if (!expectedIds.has(item.id)) assertions.push({ id: `${category}:${item.id}`, assertion: category, status: 'FAIL', reason: `unexpected ${label}` });
    }
  }
  return assertions;
}

