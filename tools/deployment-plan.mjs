import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { encodeAbiParameters, encodeFunctionData, getCreateAddress, keccak256, stringToHex } from 'viem';

export const LIMITS = Object.freeze({ runtimeBytes: 17_000, initcodeBytes: 49_152, transactionGas: 4_000_000, blockGasLimit: 4_000_000 });
export const GRAPH_SHA256 = 'b163fec944c2985e87ab3b5cfefdd444662179fab4e9d4ce26b302cafc57d5a0';
export const TANDAPAY_SOURCE_SHA256 = 'e96165284b09e12e8ef1f74990dd1e245f7b742e71c297e29f5a26da900a3a1a';
export const PRODUCTION_LIBRARIES = Object.freeze([
  'TandaPayCalendarLib', 'TandaPayLedgerLib', 'TandaPayMaintenanceLib', 'TandaPayPremiumLib',
  'TandaPayRosterLib', 'TandaPayRefundLib', 'TandaPayClaimLib', 'TandaPayCoverageLib',
  'TandaPayShortfallLib', 'TandaPayCureLib', 'TandaPayStage3Lib', 'TandaPayTerminalLib',
  'TandaPayReadCodecLib', 'TandaPayRoleLib', 'TandaPayViewLib', 'TandaPayBootstrapLib',
]);
export const TEST_ONLY_ADAPTERS = Object.freeze(['TandaPayLifecycleLib', 'TandaPayMemberLib', 'TandaPaySettlementLib']);
export const DEFAULT_COMMUNITY_FIXTURE = Object.freeze({
  name: '44x9-default', members: 44, subgroupSizes: Object.freeze([4, 4, 4, 4, 5, 5, 5, 6, 7]),
  baseDai: 40, coverageDai: 1_760, timeZone: 'America/Chicago',
});
export const MANIFEST_CAP_FIXTURE = Object.freeze({
  name: '70x17-manifest-cap', members: 70,
  subgroupSizes: Object.freeze([...Array(15).fill(4), 5, 5]),
  baseDai: null, coverageDai: null, timeZone: 'America/Chicago',
});
export const FACTORY_ABI = Object.freeze([{ type: 'function', name: 'create', stateMutability: 'nonpayable', inputs: [{ type: 'bytes' }], outputs: [{ type: 'address' }] }]);
export const FACTORY_NONCE_AFTER_DEPLOYMENT = 18n;
export const TANDAPAY_FACTORY_NONCE = 17n;
const ZERO_ADDRESS = `0x${'0'.repeat(40)}`;
const ZERO_HASH = `0x${'0'.repeat(64)}`;
const HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

export function toBigInt(value, label = 'value') {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new Error(`${label} is not a safe integer`);
    return BigInt(value);
  }
  if (typeof value === 'string' && /^0x[0-9a-fA-F]+$/.test(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?(?:0|[1-9][0-9]*)$/.test(value)) return BigInt(value);
  throw new Error(`${label} is not an integer`);
}

export function toSafeInteger(value, label = 'value') {
  const integer = toBigInt(value, label);
  if (integer < 0n || integer > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`${label} is outside the safe nonnegative integer range`);
  return Number(integer);
}

export function toDecimalString(value, label = 'value') { return toBigInt(value, label).toString(); }

export function jsonSafe(value) {
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, jsonSafe(item)]));
  return value;
}

export function assertHash(value, label = 'hash') {
  if (typeof value !== 'string' || !HASH_PATTERN.test(value)) throw new Error(`${label} is not a well-formed 32-byte hash`);
  return value.toLowerCase();
}

export function assertAddress(value, label = 'address') {
  if (typeof value !== 'string' || !ADDRESS_PATTERN.test(value)) throw new Error(`${label} is not a well-formed address`);
  return value.toLowerCase();
}

export function resolveTokenDeployment({ chainId, tokenAddress, deployTestToken = false } = {}) {
  const id = toSafeInteger(chainId, 'chainId');
  if (id <= 0) throw new Error('chainId must be positive');
  const flag = deployTestToken === undefined ? false : deployTestToken;
  if (typeof flag !== 'boolean') throw new Error('deployTestToken must be boolean');
  const supplied = tokenAddress === undefined || tokenAddress === null || tokenAddress === '' ? ZERO_ADDRESS : assertAddress(tokenAddress, 'tokenAddress');
  if (flag) {
    if (supplied !== ZERO_ADDRESS) throw new Error('deployTestToken cannot be combined with an explicit token address');
    if (id !== 31337 && id !== 84532) throw new Error('TestToken deployment is restricted to Anvil/Base Sepolia');
    return { chainId: id, tokenWillDeploy: true, tokenAddress: ZERO_ADDRESS, deployTestToken: true };
  }
  if (supplied !== ZERO_ADDRESS) return { chainId: id, tokenWillDeploy: false, tokenAddress: supplied, deployTestToken: false };
  if (id === 31337) return { chainId: id, tokenWillDeploy: true, tokenAddress: ZERO_ADDRESS, deployTestToken: false };
  throw new Error('A nonzero TOKEN_ADDRESS is required when test-token deployment is not enabled');
}

function walkSolFiles(dir) {
  const rows = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) rows.push(...walkSolFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.sol')) rows.push(full);
  }
  return rows;
}

export function sourceTreeSha256(root) {
  const files = walkSolFiles(path.join(root, 'contracts')).map(file => path.relative(root, file).replace(/\\/g, '/')).sort();
  const entries = [...files, 'foundry.toml'].map(file => {
    const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
    return `${sha256Hex(text)}  ${file}`;
  });
  return sha256Hex(entries.join('\n') + '\n');
}

export function sha256Hex(value) { return createHash('sha256').update(value).digest('hex'); }
export function readGraph(root, graphPath = path.join(root, 'tools/deployment-graph-v2.json')) {
  const raw = fs.readFileSync(graphPath);
  if (sha256Hex(raw) !== GRAPH_SHA256) throw new Error(`Deployment graph hash mismatch: ${graphPath}`);
  return JSON.parse(raw.toString('utf8'));
}
export function fullId(sourceName, libraryName) { return `${sourceName}:${libraryName}`; }
export function placeholderFor(id) { return `__$${keccak256(stringToHex(id)).slice(2, 36)}$__`; }
export function artifactPath(root, id) {
  const [source, name] = id.split(':');
  if (!source || !name) throw new Error(`Invalid artifact id ${id}`);
  return path.join(root, 'out', path.basename(source), `${name}.json`);
}
export function readArtifact(root, id) { return JSON.parse(fs.readFileSync(artifactPath(root, id), 'utf8')); }
function sorted(values) { return [...values].sort(); }
function sameSet(actual, expected, label) {
  const a = sorted(actual); const e = sorted(expected);
  if (JSON.stringify(a) !== JSON.stringify(e)) throw new Error(`${label} mismatch: actual=${a.join(',')} expected=${e.join(',')}`);
}
function byteLength(raw, label) {
  if (typeof raw !== 'string' || !/^0x[0-9a-fA-F]*$/.test(raw) || (raw.length - 2) % 2) throw new Error(`${label} is not complete hex bytecode`);
  return (raw.length - 2) / 2;
}
function flattenRefs(refs) {
  const rows = [];
  for (const [sourceName, libraries] of Object.entries(refs || {})) {
    for (const [libraryName, offsets] of Object.entries(libraries || {})) {
      for (const offset of offsets || []) rows.push({ sourceName, libraryName, id: fullId(sourceName, libraryName), start: offset.start, length: offset.length });
    }
  }
  return rows.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}
function unlinkedByteLength(raw, label) {
  if (typeof raw !== 'string' || !raw.startsWith('0x') || (raw.length - 2) % 2) throw new Error(`${label} is not complete bytecode`);
  const normalized = raw.replace(/__\$[0-9a-fA-F]{34}\$__/g, '0'.repeat(40));
  return byteLength(normalized, label);
}
function validateRefs(raw, refs, expectedTargets, label) {
  const rows = flattenRefs(refs);
  if (expectedTargets) sameSet([...new Set(rows.map(row => row.libraryName))], expectedTargets, `${label} targets`);
  const length = unlinkedByteLength(raw, label);
  const markers = raw.match(/__\$/g) || [];
  if (markers.length !== rows.length) throw new Error(`${label} placeholder count ${markers.length} != reference count ${rows.length}`);
  for (const row of rows) {
    if (!['contracts/TandaPay.sol', 'src/contracts/TandaPay.sol'].includes(row.sourceName)) throw new Error(`${label} unexpected source ${row.sourceName}`);
    if (!Number.isInteger(row.start) || row.start < 0 || row.length !== 20 || row.start + row.length > length) throw new Error(`${label} invalid reference offset ${row.start}/${row.length}`);
    const at = 2 + row.start * 2;
    if (raw.slice(at, at + 40) !== placeholderFor(row.id)) throw new Error(`${label} wrong placeholder for ${row.id} at byte ${row.start}`);
  }
  return rows;
}
export function linkRawBytecode(raw, refs, addresses, label, expectedTargets = null) {
  const rows = validateRefs(raw, refs, expectedTargets, label);
  let linked = raw;
  for (const row of rows) {
    const address = addresses[row.libraryName];
    if (typeof address !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error(`${label} missing/invalid address for ${row.libraryName}`);
    const at = 2 + row.start * 2;
    linked = linked.slice(0, at) + address.slice(2).toLowerCase() + linked.slice(at + 40);
  }
  byteLength(linked, `${label} linked`);
  if (linked.includes('__$')) throw new Error(`${label} unlinked placeholder remains`);
  return linked.toLowerCase();
}
function targetNames(refs) { return [...new Set(flattenRefs(refs).map(row => row.libraryName))]; }
function patchImmutableWords(runtimeHex, immutableRefs, address, label) {
  const bytes = Buffer.from(runtimeHex.slice(2), 'hex');
  const rows = Object.entries(immutableRefs || {}).flatMap(([id, offsets]) => offsets.map(offset => ({ id, start: offset.start, length: offset.length })));
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error(`${label} invalid immutable address`);
  const word = Buffer.from(address.slice(2).padStart(64, '0'), 'hex');
  for (const row of rows) {
    if (row.length !== 32 || !Number.isInteger(row.start) || row.start < 0 || row.start + 32 > bytes.length) throw new Error(`${label} invalid immutable reference`);
    word.copy(bytes, row.start);
  }
  return `0x${bytes.toString('hex')}`;
}
export function expectedRuntime(artifact, addresses, selfAddress, ownerAddress, label) {
  let runtime = linkRawBytecode(artifact.deployedBytecode.object, artifact.deployedBytecode.linkReferences || {}, addresses, `${label} runtime`);
  const immutableEntries = Object.entries(artifact.deployedBytecode?.immutableReferences || {});
  if (immutableEntries.length) {
    if (label !== 'DeployerFactory') sameSet(immutableEntries.map(([id]) => id), ['library_deploy_address'], `${label} immutable ids`);
    runtime = patchImmutableWords(runtime, artifact.deployedBytecode.immutableReferences, label === 'DeployerFactory' ? ownerAddress : selfAddress, `${label} runtime`);
  }
  return runtime;
}
export function encodeConstructorArgs({ tokenAddress, deployerAgent, timeZone, communityId, charterHash }) {
  let args;
  try { new Intl.DateTimeFormat('en-US', { timeZone }); } catch { throw new Error(`Invalid IANA timeZone ${timeZone}`); }
  const token = assertAddress(tokenAddress, 'tokenAddress');
  const deployer = assertAddress(deployerAgent, 'deployerAgent');
  const community = assertHash(communityId, 'communityId');
  const charter = assertHash(charterHash, 'charterHash');
  if (token === ZERO_ADDRESS) throw new Error('Token address must be nonzero');
  if (deployer === ZERO_ADDRESS) throw new Error('Deployer agent must be nonzero');
  if (community === ZERO_HASH) throw new Error('Community ID must be nonzero bytes32');
  if (charter === ZERO_HASH) throw new Error('Charter hash must be nonzero bytes32');
  try {
    args = encodeAbiParameters(
      [{ type: 'address' }, { type: 'address' }, { type: 'string' }, { type: 'bytes32' }, { type: 'bytes32' }],
      [token, deployer, timeZone, community, charter],
    );
  } catch (error) { throw new Error(`Constructor encoding failed: ${error.message}`); }
  const bytes = (args.length - 2) / 2;
  if (timeZone === 'America/Chicago' && bytes !== 224) throw new Error(`America/Chicago constructor encoding is ${bytes}, expected 224`);
  return args;
}
function refsSummary(refs) {
  return flattenRefs(refs).map(({ id, start, length }) => ({ id, start, length }));
}
function assertGraphShape(graph) {
  const expectedNames = ['DeployerFactory', ...PRODUCTION_LIBRARIES, 'TandaPay'];
  const deployments = graph.deployments || [];
  if (JSON.stringify(deployments.map(row => row.name)) !== JSON.stringify(expectedNames)) throw new Error('Deployment graph order/names differ from the reviewed v2 graph');
  if (deployments[0].route !== 'create' || deployments[0].factoryNonce !== null) throw new Error('DeployerFactory must be direct CREATE');
  PRODUCTION_LIBRARIES.forEach((name, index) => {
    const row = deployments[index + 1];
    if (row.route !== 'factoryCreate' || row.factoryNonce !== index + 1) throw new Error(`Bad factory route/nonce for ${name}`);
  });
  if (deployments.at(-1).factoryNonce !== 17 || deployments.at(-1).route !== 'factoryCreate') throw new Error('TandaPay must be factory nonce 17');
  sameSet((graph.testOnlyAdapters || []).map(row => row.name), TEST_ONLY_ADAPTERS, 'Test-only adapters');
  if (JSON.stringify(graph.limits) !== JSON.stringify(LIMITS)) throw new Error('Deployment graph limits differ from 17k/49,152/4M');
  sameSet(deployments.at(-1).creationLinks || [], [
    'TandaPayBootstrapLib', 'TandaPayCalendarLib', 'TandaPayClaimLib', 'TandaPayLedgerLib',
    'TandaPayMaintenanceLib', 'TandaPayPremiumLib', 'TandaPayReadCodecLib', 'TandaPayRefundLib',
    'TandaPayRoleLib', 'TandaPayRosterLib', 'TandaPayShortfallLib', 'TandaPayStage3Lib', 'TandaPayTerminalLib',
  ], 'TandaPay direct links');
  const byName = new Map(deployments.map(row => [row.name, row]));
  const reached = new Set();
  const visit = name => {
    for (const target of byName.get(name)?.creationLinks || []) {
      if (TEST_ONLY_ADAPTERS.includes(target) || !byName.has(target)) throw new Error(`Invalid production link ${name} -> ${target}`);
      if (!reached.has(target)) { reached.add(target); visit(target); }
    }
  };
  visit('TandaPay');
  sameSet([...reached], PRODUCTION_LIBRARIES, 'Production link closure');
  for (const indirect of ['TandaPayCoverageLib', 'TandaPayCureLib', 'TandaPayViewLib']) {
    if (byName.get('TandaPay').creationLinks.includes(indirect)) throw new Error(`${indirect} must be indirect`);
    if (!reached.has(indirect)) throw new Error(`${indirect} is not reached indirectly`);
  }
}

export function buildDeploymentPlan({ root, deployer, deployerNonce, tokenWillDeploy, tokenAddress, timeZone, communityId, charterHash, graphPath, chainId = 31337, deployTestToken = false }) {
  const graph = readGraph(root, graphPath);
  assertGraphShape(graph);
  const source = fs.readFileSync(path.join(root, 'contracts/TandaPay.sol'));
  if (sha256Hex(source) !== TANDAPAY_SOURCE_SHA256) throw new Error('TandaPay.sol differs from the measured v2 source');
  assertAddress(deployer, 'deployer');
  if (deployer === ZERO_ADDRESS) throw new Error('Deployer address must be nonzero');
  const nonce = toBigInt(deployerNonce, 'deployerNonce');
  if (nonce < 0n) throw new Error('Deployer nonce must be nonnegative');
  const tokenDecision = resolveTokenDeployment({ chainId, tokenAddress, deployTestToken });
  if (tokenWillDeploy !== undefined && tokenWillDeploy !== tokenDecision.tokenWillDeploy) throw new Error('tokenWillDeploy disagrees with the shared token-deployment decision');
  const factory = getCreateAddress({ from: deployer, nonce: nonce + (tokenDecision.tokenWillDeploy ? 1n : 0n) });
  const token = tokenDecision.tokenWillDeploy ? getCreateAddress({ from: deployer, nonce }) : tokenDecision.tokenAddress;
  const libraries = Object.fromEntries(PRODUCTION_LIBRARIES.map((name, index) => [name, getCreateAddress({ from: factory, nonce: BigInt(index + 1) })]));
  const community = getCreateAddress({ from: factory, nonce: 17n });
  const args = encodeConstructorArgs({ tokenAddress: token, deployerAgent: deployer, timeZone, communityId, charterHash });
  const rows = [];
  for (const expected of graph.deployments) {
    const artifact = readArtifact(root, expected.id);
    const self = expected.name === 'DeployerFactory' ? factory : expected.name === 'TandaPay' ? community : libraries[expected.name];
    sameSet(targetNames(artifact.bytecode.linkReferences || {}), expected.creationLinks, `${expected.name} creation links`);
    sameSet(targetNames(artifact.deployedBytecode.linkReferences || {}), expected.runtimeLinks, `${expected.name} runtime links`);
    const initcode = expected.name === 'DeployerFactory'
      ? artifact.bytecode.object.toLowerCase()
      : linkRawBytecode(artifact.bytecode.object, artifact.bytecode.linkReferences || {}, libraries, `${expected.name} initcode`, expected.creationLinks);
    const completeInitcode = expected.name === 'TandaPay' ? initcode + args.slice(2) : initcode;
    const runtime = expectedRuntime(artifact, libraries, self, deployer, expected.name);
    const runtimeBytes = (runtime.length - 2) / 2;
    const initcodeBytes = (completeInitcode.length - 2) / 2;
    if (runtimeBytes > LIMITS.runtimeBytes) throw new Error(`${expected.name} runtime ${runtimeBytes} exceeds 17,000`);
    if (initcodeBytes > LIMITS.initcodeBytes) throw new Error(`${expected.name} complete initcode ${initcodeBytes} exceeds 49,152`);
    if (runtimeBytes !== expected.runtimeBytes || initcodeBytes !== expected.initcodeIncludingArgs) throw new Error(`${expected.name} measured size differs from graph`);
    rows.push({
      id: expected.id, name: expected.name, route: expected.route, factoryNonce: expected.factoryNonce,
      address: self, initcode, completeInitcode, runtime, runtimeBytes, initcodeBytes,
      creationLinks: refsSummary(artifact.bytecode.linkReferences || {}),
      runtimeLinks: refsSummary(artifact.deployedBytecode.linkReferences || {}),
      immutableReferences: artifact.deployedBytecode.immutableReferences || {},
    });
  }
  return {
    label: 'OFFLINE PLAN / NOT A RECEIPT / NOT APPROVED', graphSha256: GRAPH_SHA256,
    chainId: tokenDecision.chainId, deployer, deployerNonce: String(nonce),
    tokenWillDeploy: tokenDecision.tokenWillDeploy, deployTestToken: tokenDecision.deployTestToken,
    token, factory, community, libraries, constructorArgs: args, constructorArgBytes: (args.length - 2) / 2,
    tandaPayFactoryNonce: Number(TANDAPAY_FACTORY_NONCE), factoryNonceAfterDeployment: Number(FACTORY_NONCE_AFTER_DEPLOYMENT), rows,
  };
}
export function assertGasValue(value, label, cap = LIMITS.transactionGas) {
  if (value === undefined || value === null || value === '') throw new Error(`${label} gas value is missing`);
  const gas = toBigInt(value, `${label} gas value`);
  const maximum = toBigInt(cap, `${label} gas cap`);
  if (gas <= 0n || gas > maximum) throw new Error(`${label} gas value ${gas} exceeds cap ${maximum}`);
  return gas;
}
export function assertBlockGasLimit(block, label = 'block', minimumGas = 0n) {
  if (!block || block.gasLimit === undefined) throw new Error(`${label} gas limit is missing`);
  const gas = toBigInt(block.gasLimit, `${label} gas limit`);
  if (gas <= 0n) throw new Error(`${label} gas limit must be positive`);
  if (gas < toBigInt(minimumGas, `${label} minimum gas limit`)) throw new Error(`${label} gas limit ${gas} is below required transaction gas ${minimumGas}`);
  if (gas > LIMITS.blockGasLimit) throw new Error(`${label} gas limit ${gas} exceeds cap ${LIMITS.blockGasLimit}`);
  return gas;
}
export function factoryCreateData(initcode) { return encodeFunctionData({ abi: FACTORY_ABI, functionName: 'create', args: [initcode] }); }
export function assertReceiptRow(row, label, expectedStatus = 'success') {
  if (!row || !row.hash) throw new Error(`${label} receipt/hash is missing`);
  assertHash(row.hash, `${label} hash`);
  if (row.transactionHash !== undefined) assertHash(row.transactionHash, `${label} transactionHash`);
  if (row.transactionHash !== undefined && row.transactionHash.toLowerCase() !== row.hash.toLowerCase()) throw new Error(`${label} transaction/receipt hash mismatch`);
  if (row.status !== expectedStatus) throw new Error(`${label} receipt status is ${row.status || 'missing'}, expected ${expectedStatus}`);
  assertGasValue(row.gasLimit, `${label} transaction`, LIMITS.transactionGas);
  assertGasValue(row.gasUsed, `${label} used`, LIMITS.transactionGas);
  if (toBigInt(row.gasUsed, `${label} used`) > toBigInt(row.gasLimit, `${label} transaction`)) throw new Error(`${label} gasUsed exceeds gasLimit`);
  assertBlockGasLimit({ gasLimit: row.blockGasLimit }, `${label} block`);
  if (toBigInt(row.blockGasLimit, `${label} block`) < toBigInt(row.gasLimit, `${label} transaction`)) throw new Error(`${label} block gas limit is below the transaction gas limit`);
  if (row.blockNumber !== undefined) toSafeInteger(row.blockNumber, `${label} blockNumber`);
  if (row.transactionIndex !== undefined) toSafeInteger(row.transactionIndex, `${label} transactionIndex`);
  return row;
}
function normalizedDestination(value) {
  if (value === null || value === undefined || value === '') return null;
  return assertAddress(value, 'transaction destination');
}
export function verifyPlanReceipts(plan, receipts) {
  if (!Array.isArray(receipts)) throw new Error('Creation receipts must be an array');
  const expected = plan.rows.map(row => row.name);
  const actual = receipts.map(row => row?.label);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Creation receipt order/coverage mismatch: ${actual.join(',')}`);
  const hashes = new Set();
  let previousBlock = -1;
  let previousIndex = -1;
  for (let index = 0; index < plan.rows.length; ++index) {
    const row = plan.rows[index];
    const receipt = assertReceiptRow(receipts[index], row.name);
    const hash = receipt.hash.toLowerCase();
    if (hashes.has(hash)) throw new Error(`${row.name} transaction hash is repeated`);
    hashes.add(hash);
    if (String(receipt.from).toLowerCase() !== String(plan.deployer).toLowerCase()) throw new Error(`${row.name} sender mismatch`);
    const block = toSafeInteger(receipt.blockNumber, `${row.name} blockNumber`);
    if (block <= 0 || block < previousBlock) throw new Error(`${row.name} block order is invalid`);
    const txIndex = receipt.transactionIndex === undefined ? 0 : toSafeInteger(receipt.transactionIndex, `${row.name} transactionIndex`);
    if (block === previousBlock && txIndex <= previousIndex) throw new Error(`${row.name} transaction order is invalid`);
    previousBlock = block;
    previousIndex = txIndex;
    const expectedTo = row.route === 'create' ? null : assertAddress(plan.factory, 'factory');
    if (normalizedDestination(receipt.to) !== expectedTo) throw new Error(`${row.name} destination mismatch`);
    const initcode = row.name === 'TandaPay' ? row.completeInitcode : row.initcode;
    const expectedInput = (row.route === 'create' ? row.initcode : factoryCreateData(initcode)).toLowerCase();
    if (typeof receipt.input !== 'string' || receipt.input.toLowerCase() !== expectedInput) throw new Error(`${row.name} creation calldata mismatch`);
    if (row.route === 'create') {
      if (assertAddress(receipt.contractAddress, `${row.name} contractAddress`) !== assertAddress(row.address, `${row.name} expected address`)) throw new Error(`${row.name} receipt address mismatch`);
    } else if (receipt.contractAddress !== null && receipt.contractAddress !== undefined) {
      throw new Error(`${row.name} factory call must not itself be a direct contract creation`);
    }
  }
  return true;
}
export function writePrelinkedFiles(plan, dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const row of plan.rows.filter(item => item.route === 'factoryCreate' && item.name !== 'TandaPay')) {
    fs.writeFileSync(path.join(dir, `${row.factoryNonce}.json`), JSON.stringify({ bytecode: { object: row.initcode } }));
  }
  // Solidity independently ABI-encodes and appends the constructor arguments.
  fs.writeFileSync(path.join(dir, 'community.json'), JSON.stringify({ bytecode: { object: plan.rows.at(-1).initcode } }));
  const libraries = plan.rows.filter(row => row.route === 'factoryCreate' && row.name !== 'TandaPay');
  const solidityPlan = {
    addresses: [plan.deployer, plan.factory, plan.token, plan.community, ...libraries.map(row => row.address)],
    runtimeHashes: [plan.rows[0], ...libraries, plan.rows.at(-1)].map(row => keccak256(row.runtime)),
    constructorArgsHashes: [keccak256(plan.constructorArgs)],
  };
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(plan, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'solidity-plan.json'), JSON.stringify(solidityPlan, null, 2) + '\n');
  return { linkedLibDir: dir, linkedCommunityFile: path.join(dir, 'community.json'), planFile: path.join(dir, 'plan.json'), solidityPlanFile: path.join(dir, 'solidity-plan.json') };
}
export async function verifyDeployedCode(plan, client) {
  for (const row of plan.rows) {
    const code = await client.getCode({ address: row.address });
    if (!code || code === '0x') throw new Error(`${row.name} code missing at ${row.address}`);
    if (code.toLowerCase() !== row.runtime.toLowerCase()) throw new Error(`${row.name} runtime bytecode mismatch at ${row.address}`);
    if ((code.length - 2) / 2 > LIMITS.runtimeBytes) throw new Error(`${row.name} runtime exceeds 17,000`);
  }
  const owner = await client.readContract({ address: plan.factory, abi: [{ type: 'function', name: 'owner', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] }], functionName: 'owner' });
  if (String(owner).toLowerCase() !== plan.deployer.toLowerCase()) throw new Error('DeployerFactory owner immutable mismatch');
  const nonce = await client.getTransactionCount({ address: plan.factory, blockTag: 'latest' });
  if (toBigInt(nonce, 'DeployerFactory nonce') !== FACTORY_NONCE_AFTER_DEPLOYMENT) throw new Error(`DeployerFactory nonce is ${nonce}, expected ${FACTORY_NONCE_AFTER_DEPLOYMENT} after TandaPay at nonce ${TANDAPAY_FACTORY_NONCE}`);
  return true;
}

