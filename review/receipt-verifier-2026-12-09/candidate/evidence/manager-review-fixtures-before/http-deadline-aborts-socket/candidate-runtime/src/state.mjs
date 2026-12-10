import { EvidenceError, expectEqual, sha256, normalizeReportValue } from './util.mjs';

export async function verifyCodeAndState({ policy, report, rpc, pinned }) {
  const assertions = [];
  const claims = new Map(report.code.map(c => [c.id, c]));
  for (const expected of policy.code) {
    const claim = claims.get(expected.id);
    if (!claim) { assertions.push({ id: `code:${expected.id}`, assertion: 'code.runtime', status: 'INCOMPLETE', reason: 'required runtime code report missing' }); continue; }
    try {
      const pin = pinned.get(expected.blockId);
      expectEqual(claim.address.toLowerCase(), expected.address, 'reported code address mismatch', 'code.runtime');
      expectEqual(claim.blockHash.toLowerCase(), pin.hash, 'reported code block mismatch', 'code.runtime');
      expectEqual(claim.runtimeHash.toLowerCase(), expected.runtimeHash, 'reported runtime hash mismatch', 'code.runtime');
      const code = await rpc.request('eth_getCode', [expected.address, pin.hash]);
      if (typeof code !== 'string' || !/^0x(?:[0-9a-fA-F]{2})*$/.test(code)) throw new EvidenceError('INCOMPLETE', 'malformed RPC response: code', 'code.runtime', 'RPC_MALFORMED');
      const actualHash = `0x${sha256(Buffer.from(code.slice(2), 'hex'))}`;
      expectEqual(actualHash, expected.runtimeHash, 'runtime code hash mismatch', 'code.runtime');
      assertions.push({ id: `code:${expected.id}`, assertion: 'code.runtime', status: 'VERIFIED', reason: 'runtime code hash verified', details: { address: expected.address, blockHash: pin.hash, expectedHash: expected.runtimeHash, actualHash } });
    } catch (error) { assertions.push({ id: `code:${expected.id}`, assertion: error.assertion ?? 'code.runtime', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
  }
  try {
    const pin = pinned.get(policy.token.blockId);
    expectEqual(report.token.address.toLowerCase(), policy.token.address, 'token identity mismatch', 'token.decimals');
    expectEqual(report.token.blockHash.toLowerCase(), pin.hash, 'token block mismatch', 'token.decimals');
    const data = await rpc.request('eth_call', [{ to: policy.token.address, data: '0x313ce567' }, pin.hash]);
    if (typeof data !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(data)) throw new EvidenceError('INCOMPLETE', 'malformed RPC response: decimals', 'token.decimals', 'RPC_MALFORMED');
    const actual = Number(BigInt(data));
    if (actual > 255) throw new EvidenceError('FAIL', 'token decimals mismatch', 'token.decimals');
    expectEqual(actual, policy.token.decimals, 'token decimals mismatch', 'token.decimals');
    expectEqual(report.token.decimals, policy.token.decimals, 'token decimals mismatch', 'token.decimals');
    assertions.push({ id: 'token:decimals', assertion: 'token.decimals', status: 'VERIFIED', reason: 'token decimals verified', details: { expected: policy.token.decimals, actual } });
  } catch (error) { assertions.push({ id: 'token:decimals', assertion: error.assertion ?? 'token.decimals', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
  assertions.push(...await verifyWallets({ policy, report, rpc, pinned }));
  assertions.push(...await verifyStates({ policy, report, rpc, pinned }));
  return assertions;
}

async function balance(rpc, token, owner, blockHash) {
  const data = `0x70a08231${owner.slice(2).padStart(64, '0')}`;
  const result = await rpc.request('eth_call', [{ to: token, data }, blockHash]);
  if (result === '0x' || result === '0x0') throw new EvidenceError('INCOMPLETE', 'historical state unavailable', 'wallet.delta', 'HISTORICAL_STATE');
  if (typeof result !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(result)) throw new EvidenceError('INCOMPLETE', 'malformed RPC response: balance', 'wallet.delta', 'RPC_MALFORMED');
  return BigInt(result);
}


async function verifyWallets({ policy, report, rpc, pinned }) {
  const assertions = [];
  const claims = new Map(report.wallets.map(w => [w.id, w]));
  for (const expected of policy.wallets) {
    const claim = claims.get(expected.id);
    if (!claim) { assertions.push({ id: `wallet:${expected.id}`, assertion: 'wallet.delta', status: 'INCOMPLETE', reason: 'wallet assertion missing' }); continue; }
    if (expected.attributePerTransaction) {
      assertions.push({ id: `wallet:${expected.id}:attribution`, assertion: 'wallet.attribution', status: 'INCOMPLETE', reason: 'per-transaction attribution unsupported' });
      continue;
    }
    try {
      const startPin = pinned.get(expected.startBlockId);
      const endPin = pinned.get(expected.endBlockId);
      const actualStart = await balance(rpc, policy.token.address, expected.address, startPin.hash);
      const actualEnd = await balance(rpc, policy.token.address, expected.address, endPin.hash);
      const actualDelta = actualEnd - actualStart;
      expectEqual(BigInt(claim.startBalance), actualStart, 'wallet start balance mismatch', 'wallet.delta');
      expectEqual(BigInt(claim.endBalance), actualEnd, 'wallet end balance mismatch', 'wallet.delta');
      expectEqual(actualDelta, BigInt(expected.expectedDelta), 'wallet delta mismatch', 'wallet.delta');
      assertions.push({ id: `wallet:${expected.id}`, assertion: 'wallet.delta', status: 'VERIFIED', reason: 'wallet delta verified', details: { start: actualStart.toString(), end: actualEnd.toString(), actualDelta: actualDelta.toString(), expectedDelta: expected.expectedDelta } });
    } catch (error) { assertions.push({ id: `wallet:${expected.id}`, assertion: error.assertion ?? 'wallet.delta', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
  }
  return assertions;
}

async function verifyStates({ policy, report, rpc, pinned }) {
  const assertions = [];
  const claims = new Map(report.stateAssertions.map(s => [s.id, s]));
  for (const expected of policy.stateAssertions) {
    const claim = claims.get(expected.id);
    if (!claim) { assertions.push({ id: `state:${expected.id}`, assertion: 'state.assertion', status: 'INCOMPLETE', reason: 'state assertion missing' }); continue; }
    try {
      const pin = pinned.get(expected.blockId);
      const actual = await rpc.request('eth_call', [{ to: expected.to, data: expected.data }, pin.hash]);
      if (actual === '0x') throw new EvidenceError('INCOMPLETE', 'historical state unavailable', 'state.assertion', 'HISTORICAL_STATE');
      if (typeof actual !== 'string' || actual.length !== 66 || !/^0x[0-9a-fA-F]{64}$/.test(actual)) throw new EvidenceError('INCOMPLETE', 'malformed RPC response: ABI word', 'state.assertion', 'RPC_MALFORMED');
      const expectedWord = normalizeReportValue(expected.type, expected.expected);
      const claimedWord = normalizeReportValue(expected.type, claim.value);
      expectEqual(claimedWord, expectedWord, 'reported state assertion mismatch', 'state.assertion');
      expectEqual(actual.toLowerCase(), expectedWord.toLowerCase(), 'state assertion mismatch', 'state.assertion');
      assertions.push({ id: `state:${expected.id}`, assertion: 'state.assertion', status: 'VERIFIED', reason: 'state assertion verified', details: { expected: expected.expected, actual } });
    } catch (error) { assertions.push({ id: `state:${expected.id}`, assertion: error.assertion ?? 'state.assertion', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
  }
  return assertions;
}
