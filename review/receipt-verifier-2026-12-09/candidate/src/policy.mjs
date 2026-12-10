import { EvidenceError, quantity, signedQuantity, indexQuantity, safeInteger, requireObject, requireArray, requireString, requireHash, requireAddress, requireHex } from './util.mjs';

function unique(items, key, label) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item[key])) throw new EvidenceError('FAIL', `duplicate ${label}: ${item[key]}`, 'input', 'SCHEMA');
    seen.add(item[key]);
  }
}

function exactKeys(value, keys, label) {
  requireObject(value, label);
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new EvidenceError('FAIL', `unknown ${label} field: ${key}`, 'input', 'SCHEMA');
  }
  for (const key of keys) {
    if (!Object.hasOwn(value, key) && key !== 'createdAddress') throw new EvidenceError('FAIL', `missing ${label} field: ${key}`, 'input', 'SCHEMA');
  }
}

export function validatePolicy(policy) {
  exactKeys(policy, ['schema','label','chain','build','blocks','operations','code','token','wallets','stateAssertions','unknownOperations'], 'policy');
  if (policy.schema !== 'tandapay-receipt-policy/v1') throw new EvidenceError('FAIL', 'unsupported policy schema', 'input', 'SCHEMA');
  requireString(policy.label, 'policy.label');
  exactKeys(policy.chain, ['chainId','genesisHash','gasLimitCap','blockGasLimitCap'], 'chain');
  safeInteger(policy.chain.chainId, 'chainId');
  if (policy.chain.chainId <= 0) throw new EvidenceError('FAIL', 'chainId must be positive', 'input', 'SCHEMA');
  requireHash(policy.chain.genesisHash, 'genesisHash', 'chain.genesis');
  quantity(policy.chain.gasLimitCap, 'gasLimitCap');
  if (BigInt(policy.chain.gasLimitCap) > 4_000_000n) throw new EvidenceError('FAIL', 'gas cap exceeded: transaction cap cannot exceed 4000000', 'transaction', 'SCHEMA');
  quantity(policy.chain.blockGasLimitCap, 'blockGasLimitCap');
  exactKeys(policy.build, ['sourceTreeHash','contractSha256','compilerVersion','linkerVersion','provenance'], 'build');
  requireHash(policy.build.sourceTreeHash, 'sourceTreeHash');
  requireHash(policy.build.contractSha256, 'contractSha256');
  requireString(policy.build.compilerVersion, 'compilerVersion');
  requireString(policy.build.linkerVersion, 'linkerVersion');
  requireString(policy.build.provenance, 'provenance');
  requireArray(policy.blocks, 'blocks');
  if (policy.blocks.length < 2) throw new EvidenceError('FAIL', 'at least two pinned blocks are required', 'input', 'SCHEMA');
  for (const block of policy.blocks) {
    exactKeys(block, ['id','number','hash'], 'block');
    requireString(block.id, 'block.id'); indexQuantity(block.number, 'block.number'); requireHash(block.hash, 'block.hash');
  }
  unique(policy.blocks, 'id', 'block id'); unique(policy.blocks, 'number', 'block number');
  const blockIds = new Set(policy.blocks.map(b => b.id));
  requireArray(policy.operations, 'operations');
  if (policy.operations.length === 0) throw new EvidenceError('FAIL', 'required operations must not be empty', 'operation', 'SCHEMA');
  for (const op of policy.operations) {
    exactKeys(op, ['id','hash','from','to','input','blockId','transactionIndex','gasLimit','gasUsed','provenance','createdAddress'], 'operation');
    requireString(op.id, 'operation.id'); requireHash(op.hash, 'transaction hash'); requireAddress(op.from, 'transaction from');
    if (op.to !== null) requireAddress(op.to, 'transaction to');
    requireHex(op.input, 'transaction input');
    if (!blockIds.has(op.blockId)) throw new EvidenceError('FAIL', 'operation references unpinned block', 'input', 'SCHEMA');
    indexQuantity(op.transactionIndex, 'transactionIndex'); quantity(op.gasLimit, 'gasLimit'); quantity(op.gasUsed, 'gasUsed');
    if (BigInt(op.gasUsed) > BigInt(op.gasLimit)) throw new EvidenceError('FAIL', 'quantity must satisfy gasUsed <= gasLimit', 'transaction', 'SCHEMA');
    if (BigInt(op.gasLimit) > BigInt(policy.chain.gasLimitCap)) throw new EvidenceError('FAIL', 'gas cap exceeded', 'transaction', 'SCHEMA');
    if (!['direct','factory','call'].includes(op.provenance)) throw new EvidenceError('FAIL', 'invalid creation provenance mode', 'creation.address', 'SCHEMA');
    if (op.provenance === 'direct') {
      if (op.to !== null || op.createdAddress === undefined) throw new EvidenceError('FAIL', 'direct creation requires null target and createdAddress', 'creation.address', 'SCHEMA');
      requireAddress(op.createdAddress, 'createdAddress');
    }
    if (op.provenance === 'factory') {
      if (op.to === null || op.createdAddress === undefined) throw new EvidenceError('FAIL', 'factory provenance requires target and createdAddress', 'creation.address', 'SCHEMA');
      requireAddress(op.createdAddress, 'createdAddress');
    }
    if (op.provenance === 'call' && op.to === null) throw new EvidenceError('FAIL', 'call operation requires target', 'transaction', 'SCHEMA');
  }
  unique(policy.operations, 'id', 'operation'); unique(policy.operations, 'hash', 'transaction hash');
  validateCodePolicy(policy, blockIds);
  validateWalletAndStatePolicy(policy, blockIds);
  if (policy.unknownOperations !== 'reject') throw new EvidenceError('FAIL', 'unknown operation policy must be reject', 'input', 'SCHEMA');
  return policy;
}


function validateCodePolicy(policy, blockIds) {
  requireArray(policy.code, 'code');
  if (!policy.code.some(c => c.role === 'community') || !policy.code.some(c => c.role === 'token')) throw new EvidenceError('FAIL', 'community and token runtime pins are required', 'code.runtime', 'SCHEMA');
  for (const code of policy.code) {
    exactKeys(code, ['id','role','address','blockId','runtimeHash'], 'code');
    requireString(code.id, 'code.id');
    if (!['community','token','library'].includes(code.role)) throw new EvidenceError('FAIL', 'invalid code role', 'input', 'SCHEMA');
    requireAddress(code.address, 'code address');
    if (!blockIds.has(code.blockId)) throw new EvidenceError('FAIL', 'code references unpinned block', 'input', 'SCHEMA');
    requireHash(code.runtimeHash, 'runtimeHash');
  }
  unique(policy.code, 'id', 'code id');
  exactKeys(policy.token, ['address','blockId','decimals'], 'token');
  requireAddress(policy.token.address, 'token address');
  if (!blockIds.has(policy.token.blockId)) throw new EvidenceError('FAIL', 'token references unpinned block', 'input', 'SCHEMA');
  safeInteger(policy.token.decimals, 'token decimals');
  if (!policy.code.some(c => c.role === 'token' && c.address === policy.token.address.toLowerCase())) throw new EvidenceError('FAIL', 'token identity does not match token runtime pin', 'input', 'SCHEMA');
}

function validateWalletAndStatePolicy(policy, blockIds) {
  requireArray(policy.wallets, 'wallets');
  for (const wallet of policy.wallets) {
    exactKeys(wallet, ['id','address','startBlockId','endBlockId','expectedDelta','attributePerTransaction'], 'wallet');
    requireString(wallet.id, 'wallet.id'); requireAddress(wallet.address, 'wallet address');
    if (!blockIds.has(wallet.startBlockId) || !blockIds.has(wallet.endBlockId)) throw new EvidenceError('FAIL', 'wallet references unpinned block', 'input', 'SCHEMA');
    signedQuantity(wallet.expectedDelta, 'expectedDelta');
    if (typeof wallet.attributePerTransaction !== 'boolean') throw new EvidenceError('FAIL', 'attributePerTransaction must be boolean', 'input', 'SCHEMA');
  }
  unique(policy.wallets, 'id', 'wallet id');
  requireArray(policy.stateAssertions, 'stateAssertions');
  for (const state of policy.stateAssertions) {
    exactKeys(state, ['id','to','blockId','data','type','expected'], 'state assertion');
    requireString(state.id, 'state id'); requireAddress(state.to, 'state target'); requireHex(state.data, 'state calldata');
    if (!blockIds.has(state.blockId)) throw new EvidenceError('FAIL', 'state assertion references unpinned block', 'input', 'SCHEMA');
    if (!['uint256','uint8','bool','address','bytes32'].includes(state.type)) throw new EvidenceError('FAIL', 'state ABI type unsupported', 'state.assertion', 'SCHEMA');
    requireObject({ value: state.expected }, 'state expected');
  }
  unique(policy.stateAssertions, 'id', 'state id');
}
