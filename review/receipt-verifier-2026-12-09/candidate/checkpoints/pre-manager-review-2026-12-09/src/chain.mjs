import { EvidenceError, expectEqual, rpcQuantity } from './util.mjs';

export async function verifyChain({ policy, report, rpc, pinned, assertions }) {
  try {
    expectEqual(report.chain.chainId, policy.chain.chainId, 'reported chainId mismatch', 'chain.identity');
    expectEqual(report.chain.genesisHash, policy.chain.genesisHash, 'reported genesis hash mismatch', 'chain.genesis');
    const chainHex = await rpc.request('eth_chainId', []);
    expectEqual(rpcQuantity(chainHex), BigInt(policy.chain.chainId), 'chainId mismatch', 'chain.identity');
    const genesis = await rpc.request('eth_getBlockByNumber', ['0x0', false]);
    if (!genesis || !genesis.hash) throw new EvidenceError('INCOMPLETE', 'genesis block unavailable', 'chain.genesis', 'NOT_FOUND');
    expectEqual(genesis.hash.toLowerCase(), policy.chain.genesisHash, 'genesis hash mismatch', 'chain.genesis');
    assertions.push({ id: 'chain:genesis', assertion: 'chain.genesis', status: 'VERIFIED', reason: 'chain and genesis identity verified' });
  } catch (error) {
    const category = error.assertion ?? 'chain.genesis';
    assertions.push({ id: 'chain:genesis', assertion: category, status: error.status ?? 'FAIL', reason: error.reason, code: error.code });
    if (category !== 'chain.genesis') assertions.push({ id: 'chain:genesis:rpc', assertion: 'chain.genesis', status: error.status ?? 'FAIL', reason: error.reason, code: error.code });
    return;
  }
  const reportBlocks = new Map(report.blocks.map(b => [b.id, b]));
  for (const expected of policy.blocks) {
    try {
      const block = await rpc.request('eth_getBlockByNumber', [`0x${BigInt(expected.number).toString(16)}`, false]);
      if (!block || !block.hash) throw new EvidenceError('INCOMPLETE', 'pinned block unavailable', 'chain.block', 'NOT_FOUND');
      expectEqual(block.hash.toLowerCase(), expected.hash, 'pinned block hash mismatch', 'chain.block');
      expectEqual(rpcQuantity(block.number), BigInt(expected.number), 'pinned block number mismatch', 'chain.block');
      const gasLimit = rpcQuantity(block.gasLimit);
      if (gasLimit <= 0n || gasLimit > BigInt(policy.chain.blockGasLimitCap)) throw new EvidenceError('FAIL', 'block gas cap exceeded', 'chain.block');
      const claim = reportBlocks.get(expected.id);
      if (!claim) throw new EvidenceError('INCOMPLETE', 'pinned block report missing', 'chain.block');
      expectEqual(claim.hash, expected.hash, 'reported block hash mismatch', 'chain.block');
      expectEqual(BigInt(claim.number), BigInt(expected.number), 'reported block number mismatch', 'chain.block');
      pinned.set(expected.id, { id: expected.id, number: expected.number, hash: expected.hash, gasLimit });
      assertions.push({ id: `block:${expected.id}`, assertion: 'chain.block', status: 'VERIFIED', reason: 'canonical pinned block verified' });
    } catch (error) { assertions.push({ id: `block:${expected.id}`, assertion: error.assertion ?? 'chain.block', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
  }
  if (report.blocks.length !== policy.blocks.length) assertions.push({ id: 'block:inventory', assertion: 'chain.block', status: 'FAIL', reason: 'unexpected block record' });
}

export async function recheckChain({ policy, rpc, pinned, assertions }) {
  try {
    const chainHex = await rpc.request('eth_chainId', []);
    expectEqual(rpcQuantity(chainHex), BigInt(policy.chain.chainId), 'chainId changed during verification', 'chain.recheck');
    const genesis = await rpc.request('eth_getBlockByNumber', ['0x0', false]);
    expectEqual(genesis?.hash?.toLowerCase(), policy.chain.genesisHash, 'genesis hash changed during verification', 'chain.recheck');
    for (const expected of policy.blocks) {
      const canonicalBlock = await rpc.request('eth_getBlockByNumber', [`0x${BigInt(expected.number).toString(16)}`, false]);
      expectEqual(canonicalBlock?.hash?.toLowerCase(), expected.hash, 'pinned block changed during verification', 'chain.recheck');
      const block = await rpc.request('eth_getBlockByHash', [expected.hash, false]);
      expectEqual(block?.hash?.toLowerCase(), expected.hash, 'pinned block changed during verification', 'chain.recheck');
    }
    assertions.push({ id: 'chain:recheck', assertion: 'chain.recheck', status: 'VERIFIED', reason: 'chain and pinned hashes unchanged after evidence collection' });
  } catch (error) { assertions.push({ id: 'chain:recheck', assertion: 'chain.recheck', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
}
