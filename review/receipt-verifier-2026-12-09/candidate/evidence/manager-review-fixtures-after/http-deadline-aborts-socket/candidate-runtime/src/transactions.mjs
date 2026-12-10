import { EvidenceError, expectEqual, requireArray, rpcQuantity } from './util.mjs';

function object(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new EvidenceError('INCOMPLETE', `malformed RPC response: ${label}`, 'transaction', 'RPC_MALFORMED');
  return value;
}

function inclusionHash(tx) {
  if (typeof tx === 'string') return tx.toLowerCase();
  if (tx && typeof tx.hash === 'string') return tx.hash.toLowerCase();
  throw new EvidenceError('INCOMPLETE', 'malformed RPC response: block transaction', 'transaction', 'RPC_MALFORMED');
}

export async function verifyOperations({ policy, report, rpc, pinned }) {
  const assertions = [];
  const byId = new Map();
  for (const tx of report.transactions) {
    if (byId.has(tx.id)) assertions.push({ id: `operation:${tx.id}`, assertion: 'operation', status: 'FAIL', reason: 'duplicate operation' });
    byId.set(tx.id, tx);
  }
  const reportHashes = new Set();
  for (const tx of report.transactions) {
    if (reportHashes.has(tx.hash)) assertions.push({ id: `transaction:${tx.hash}`, assertion: 'transaction', status: 'FAIL', reason: 'duplicate transaction hash' });
    reportHashes.add(tx.hash);
  }
  const expectedIds = new Set(policy.operations.map(o => o.id));
  for (const tx of report.transactions) {
    if (!expectedIds.has(tx.id)) assertions.push({ id: `operation:${tx.id}`, assertion: 'operation', status: 'FAIL', reason: 'unknown operation' });
  }
  for (const expected of policy.operations) {
    const claim = byId.get(expected.id);
    if (!claim) {
      assertions.push({ id: `operation:${expected.id}`, assertion: 'operation', status: 'INCOMPLETE', reason: 'required operation missing' });
      continue;
    }
    try {
      const details = await verifyOne({ expected, claim, rpc, pinned, policy });
      assertions.push({ id: `operation:${expected.id}`, assertion: 'operation', status: 'VERIFIED', reason: expected.provenance === 'factory' ? 'factory provenance verified' : expected.provenance === 'direct' ? 'direct creation receipt verified' : 'transaction and operation verified', details });
      if (expected.provenance !== 'call') assertions.push({ id: `creation:${expected.id}`, assertion: 'creation.address', status: 'VERIFIED', reason: expected.provenance === 'factory' ? 'factory provenance verified' : 'direct creation receipt verified' });
    }
    catch (error) { assertions.push({ id: `operation:${expected.id}`, assertion: error.assertion ?? 'transaction', status: error.status ?? 'FAIL', reason: error.reason, code: error.code }); }
  }
  return assertions;
}

async function verifyOne({ expected, claim, rpc, pinned, policy }) {
  expectEqual(claim.hash.toLowerCase(), expected.hash.toLowerCase(), 'transaction hash mismatch', 'transaction');
  expectEqual(claim.status, 'success', 'reported transaction status is not success', 'transaction');
  const rawTx = await rpc.request('eth_getTransactionByHash', [expected.hash]);
  if (!rawTx) throw new EvidenceError('INCOMPLETE', 'transaction not found', 'transaction', 'NOT_FOUND');
  const tx = object(rawTx, 'transaction');
  if (typeof tx.hash !== 'string') throw new EvidenceError('INCOMPLETE', 'malformed RPC response: transaction hash', 'transaction', 'RPC_MALFORMED');
  if (tx.hash.toLowerCase() !== expected.hash.toLowerCase()) throw new EvidenceError('FAIL', 'real transaction hash mismatch', 'transaction');
  if (!tx.blockNumber || !tx.blockHash) throw new EvidenceError('INCOMPLETE', 'receipt not mined', 'transaction', 'PENDING');
  const rawReceipt = await rpc.request('eth_getTransactionReceipt', [expected.hash]);
  if (!rawReceipt) throw new EvidenceError('INCOMPLETE', 'receipt not mined', 'transaction', 'PENDING');
  const receipt = object(rawReceipt, 'receipt');
  if (typeof receipt.transactionHash !== 'string') throw new EvidenceError('INCOMPLETE', 'malformed RPC response: receipt hash', 'transaction', 'RPC_MALFORMED');
  expectEqual(receipt.transactionHash.toLowerCase(), expected.hash.toLowerCase(), 'receipt transaction hash mismatch', 'transaction');
  const rawBlock = await rpc.request('eth_getBlockByNumber', [receipt.blockNumber, true]);
  if (!rawBlock) throw new EvidenceError('INCOMPLETE', 'claimed block unavailable', 'transaction', 'NOT_FOUND');
  const block = object(rawBlock, 'block');
  if (typeof block.hash !== 'string') throw new EvidenceError('INCOMPLETE', 'malformed RPC response: block hash', 'transaction', 'RPC_MALFORMED');
  const canonical = pinned.get(expected.blockId);
  expectEqual(block.hash.toLowerCase(), canonical.hash, 'transaction not included in claimed block', 'transaction');
  expectEqual(receipt.blockHash.toLowerCase(), canonical.hash, 'receipt block hash mismatch', 'transaction');
  expectEqual(tx.blockHash.toLowerCase(), canonical.hash, 'transaction block hash mismatch', 'transaction');
  expectEqual(rpcQuantity(receipt.blockNumber), BigInt(canonical.number), 'receipt block number mismatch', 'transaction');
  expectEqual(rpcQuantity(tx.blockNumber), BigInt(canonical.number), 'transaction block number mismatch', 'transaction');
  expectEqual(claim.blockHash.toLowerCase(), canonical.hash, 'transaction not included in claimed block', 'transaction');
  expectEqual(BigInt(claim.blockNumber), BigInt(canonical.number), 'reported transaction block number mismatch', 'transaction');
  const transactions = requireArray(block.transactions, 'block transactions');
  const indices = transactions.map(inclusionHash).flatMap((hash, index) => hash === expected.hash.toLowerCase() ? [index] : []);
  if (indices.length !== 1) throw new EvidenceError('FAIL', 'transaction not included in claimed block', 'transaction');
  expectEqual(indices[0], Number(BigInt(claim.transactionIndex)), 'transaction index mismatch', 'transaction');
  expectEqual(indices[0], Number(BigInt(expected.transactionIndex)), 'transaction index mismatch', 'transaction');
  if (!Object.hasOwn(tx, 'transactionIndex') || tx.transactionIndex === null || tx.transactionIndex === undefined) throw new EvidenceError('INCOMPLETE', 'transaction index missing', 'transaction', 'RPC_MISSING');
  const rpcTransactionIndex = rpcQuantity(tx.transactionIndex, 'transaction index', 'transaction');
  expectEqual(rpcTransactionIndex, BigInt(expected.transactionIndex), 'transaction index mismatch', 'transaction');
  expectEqual(rpcQuantity(receipt.transactionIndex), BigInt(expected.transactionIndex), 'receipt transaction index mismatch', 'transaction');
  expectEqual(tx.from.toLowerCase(), expected.from, 'transaction sender mismatch', 'transaction');
  expectEqual(tx.to === null ? null : tx.to.toLowerCase(), expected.to, 'transaction target mismatch', 'transaction');
  expectEqual((tx.input ?? '').toLowerCase(), expected.input, 'transaction input mismatch', 'transaction');
  expectEqual(claim.from.toLowerCase(), expected.from, 'transaction sender mismatch', 'transaction');
  expectEqual(claim.to === null ? null : claim.to.toLowerCase(), expected.to, 'transaction target mismatch', 'transaction');
  expectEqual(claim.input.toLowerCase(), expected.input, 'transaction input mismatch', 'transaction');
  expectEqual(rpcQuantity(receipt.status), 1n, 'transaction reverted', 'transaction');
  const gasDetails = verifyGas({ tx, receipt, block, claim, expected, policy });
  await verifyCreation({ expected, claim, receipt, rpc });
  return gasDetails;
}


function verifyGas({ tx, receipt, block, claim, expected, policy }) {
  const actualGasLimit = rpcQuantity(tx.gas);
  const actualGasUsed = rpcQuantity(receipt.gasUsed);
  if (actualGasLimit <= 0n || actualGasUsed <= 0n) throw new EvidenceError('FAIL', 'quantity must be positive', 'transaction');
  expectEqual(actualGasUsed <= actualGasLimit, true, 'gasUsed exceeds submitted gas limit', 'transaction');
  if (actualGasLimit > BigInt(policy.chain.gasLimitCap)) throw new EvidenceError('FAIL', 'gas cap exceeded', 'transaction');
  expectEqual(BigInt(claim.gasLimit), actualGasLimit, 'submitted gas limit mismatch', 'transaction');
  expectEqual(BigInt(claim.gasUsed), actualGasUsed, 'gas used mismatch', 'transaction');
  expectEqual(BigInt(expected.gasLimit), actualGasLimit, 'submitted gas limit mismatch', 'transaction');
  expectEqual(BigInt(expected.gasUsed), actualGasUsed, 'gas used mismatch', 'transaction');
  const blockGasLimit = rpcQuantity(block.gasLimit);
  if (blockGasLimit <= 0n || blockGasLimit > BigInt(policy.chain.blockGasLimitCap)) throw new EvidenceError('FAIL', 'block gas cap exceeded', 'chain.block');
  return { actualGasLimit: actualGasLimit.toString(), actualGasUsed: actualGasUsed.toString(), claimedGasLimit: claim.gasLimit, claimedGasUsed: claim.gasUsed, blockGasLimit: blockGasLimit.toString() };
}

async function verifyCreation({ expected, claim, receipt, rpc }) {
  if (expected.provenance === 'direct') {
    expectEqual(receipt.contractAddress?.toLowerCase() ?? null, expected.createdAddress, 'creation address mismatch', 'creation.address');
    expectEqual(claim.createdAddress?.toLowerCase() ?? null, expected.createdAddress, 'creation address mismatch', 'creation.address');
  } else if (expected.provenance === 'factory') {
    await verifyFactoryTrace({ expected, claim, rpc });
  }
}

async function verifyFactoryTrace({ expected, claim, rpc }) {
  expectEqual(claim.createdAddress?.toLowerCase() ?? null, expected.createdAddress, 'creation address mismatch', 'creation.address');
  let trace;
  try { trace = await rpc.request('debug_traceTransaction', [expected.hash, { tracer: 'callTracer' }]); }
  catch (error) {
    if (error.code === 'RPC_ERROR' || error.code === 'RPC_TRANSPORT') throw new EvidenceError('INCOMPLETE', 'factory provenance unsupported', 'creation.address', 'UNSUPPORTED');
    throw error;
  }
  if (!trace || typeof trace !== 'object') throw new EvidenceError('INCOMPLETE', 'factory provenance unsupported', 'creation.address', 'UNSUPPORTED');
  if (trace.failed === true || trace.error) throw new EvidenceError('FAIL', 'factory provenance has reverted ancestor', 'creation.address');
  expectEqual(trace.from?.toLowerCase(), expected.from, 'factory trace root sender mismatch', 'creation.address');
  expectEqual(trace.to?.toLowerCase(), expected.to, 'factory trace root target mismatch', 'creation.address');
  const provenance = findCreation(trace, expected.createdAddress, true, expected.to);
  if (provenance.reverted) throw new EvidenceError('FAIL', 'factory provenance has reverted ancestor', 'creation.address');
  if (provenance.wrongCaller) throw new EvidenceError('FAIL', 'factory creation caller mismatch', 'creation.address');
  if (!provenance.found) throw new EvidenceError('FAIL', 'factory provenance does not create expected address', 'creation.address');
}

function findCreation(node, address, ancestorsOk, factoryAddress) {
  if (!node || typeof node !== 'object') return { found: false, wrongCaller: false, reverted: false };
  const pathOk = ancestorsOk && !node.error && node.failed !== true;
  if (['CREATE', 'CREATE2'].includes(node.type) && typeof node.to === 'string' && node.to.toLowerCase() === address) {
    return { found: true, wrongCaller: typeof node.from !== 'string' || node.from.toLowerCase() !== factoryAddress, reverted: !pathOk };
  }
  if (Array.isArray(node.calls)) {
    for (const call of node.calls) {
      const result = findCreation(call, address, pathOk, factoryAddress);
      if (result.found || result.wrongCaller || result.reverted) return result;
    }
  }
  return { found: false, wrongCaller: false, reverted: false };
}
