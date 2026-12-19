import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFunctionData, encodeFunctionData, keccak256 } from 'viem';
import { buildBootstrapPages, computeBootstrapDigest, toAbiInitializeConfig } from '../web/src/lib/bootstrap.ts';
import {
  GRAPH_SHA256, LIMITS, PRODUCTION_LIBRARIES, assertHash, assertReceiptRow, buildDeploymentPlan,
  jsonSafe, readArtifact, sourceTreeSha256, toBigInt, toSafeInteger, verifyPlanReceipts,
} from './deployment-plan.mjs';

const TEST_TOKEN_FUNDING = 1_000_000n * 10n ** 18n;
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mintAbi = [{ type: 'function', name: 'mint', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [] }];

function sanitizeConfig(config) {
  const clone = jsonSafe(config);
  for (const key of Object.keys(clone)) if (key !== 'secretary' && /private|secret|api.?key|mnemonic|password/i.test(key)) delete clone[key];
  return clone;
}

function assertSameJson(actual, expected, label) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${label} differs from the canonical value`);
}

function assertChainOrder(rows, label) {
  let previousBlock = -1;
  let previousIndex = -1;
  for (const row of rows) {
    const block = toSafeInteger(row.blockNumber, `${label} blockNumber`);
    const index = row.transactionIndex === undefined ? 0 : toSafeInteger(row.transactionIndex, `${label} transactionIndex`);
    if (block <= 0 || block < previousBlock || (block === previousBlock && index <= previousIndex)) throw new Error(`${label} is not in strict chain order`);
    previousBlock = block;
    previousIndex = index;
  }
}

function canonicalBytecodeHashes(plan) {
  return {
    community: keccak256(plan.rows.at(-1).runtime),
    ...Object.fromEntries(PRODUCTION_LIBRARIES.map(name => [name, keccak256(plan.rows.find(row => row.name === name).runtime)])),
  };
}

export function buildDeploymentReport({
  config, bootstrapConfig, plan, tokenDecision, tokenReceipt, productionRecords,
  bootstrapRecords, tokenDistribution, signingMode, digest, networkGasLimit,
  explorer = 'NOT_APPLICABLE', status = 'PENDING_RPC_VERIFICATION', root = DEFAULT_ROOT,
}) {
  const setupReceipts = [...(tokenReceipt ? [tokenReceipt] : []), ...productionRecords, ...bootstrapRecords];
  const blocks = setupReceipts.map(row => row.blockNumber).filter(Number.isSafeInteger);
  const totalPages = Math.ceil(bootstrapConfig.calendar.length / 4) + Math.ceil(bootstrapConfig.subgroups.length / 4) + Math.ceil(bootstrapConfig.members.length / 4) + Math.ceil(bootstrapConfig.successors.length / 8);
  const record = {
    kind: 'tandapay-deployment-record', version: 1, status,
    chainId: config.chainId, communityName: config.communityName,
    communityAddress: plan.community, factory: plan.factory, deployer: plan.deployer,
    tokenAddress: plan.token, requestedTokenAddress: tokenDecision.tokenAddress,
    tokenWillDeploy: plan.tokenWillDeploy, deployerNonce: plan.deployerNonce,
    libraries: plan.libraries,
    bytecodeHashes: canonicalBytecodeHashes(plan),
    transactions: setupReceipts, creationRecords: productionRecords, tokenDistribution,
    deploymentBlock: blocks.length ? Math.min(...blocks) : 0, explorer,
    networkGasLimit: networkGasLimit === undefined ? null : toSafeInteger(networkGasLimit, 'network gas limit'),
    creationGasCap: 4_000_000, transactionGasCap: 4_000_000, blockGasCap: 4_000_000,
    creationCapEnforced: true, transactionCapEnforced: true, blockCapEnforced: true,
    sourceTreeSha256: sourceTreeSha256(root),
    deploymentGraph: {
      sha256: GRAPH_SHA256, tandaPayFactoryNonce: plan.tandaPayFactoryNonce,
      factoryNonceAfterDeployment: plan.factoryNonceAfterDeployment,
      productionDeployments: plan.rows.length, testOnlyAdaptersExcluded: true,
    },
    bootstrapDigest: digest,
    bootstrap: {
      digest, phase: 3, nextPage: totalPages,
      totalPages,
      foundersLoaded: bootstrapConfig.members.length, subgroupsLoaded: bootstrapConfig.subgroups.length,
      successorsLoaded: bootstrapConfig.successors.length, calendarMonthsLoaded: bootstrapConfig.calendar.length,
    },
    signingMode,
    calendarAuthority: 'Permissionless deterministic append using the immutable A01 timezone rule; caller-chosen or inexact timestamps revert.',
    config: sanitizeConfig({ ...config, tokenAddress: plan.token }), bootstrapConfig,
  };
  return jsonSafe(record);
}

export function validateDeploymentReport(record, { root = DEFAULT_ROOT } = {}) {
  if (!record || record.kind !== 'tandapay-deployment-record' || record.version !== 1) throw new Error('Invalid deployment record kind/version');
  if (!record.config || !record.bootstrapConfig) throw new Error('Deployment record lacks committed configuration');
  if (typeof record.tokenWillDeploy !== 'boolean') throw new Error('Deployment record tokenWillDeploy must be boolean');
  if (record.config.chainId !== record.chainId || String(record.config.tokenAddress).toLowerCase() !== String(record.tokenAddress).toLowerCase()) throw new Error('Deployment record config identity mismatch');
  const plan = buildDeploymentPlan({
    root, deployer: record.deployer, deployerNonce: record.deployerNonce, chainId: record.chainId,
    tokenWillDeploy: record.tokenWillDeploy, tokenAddress: record.requestedTokenAddress,
    deployTestToken: record.tokenWillDeploy,
    timeZone: record.config.timeZone, communityId: record.config.communityId, charterHash: record.config.charterHash,
  });
  if (plan.community.toLowerCase() !== record.communityAddress.toLowerCase() || plan.factory.toLowerCase() !== record.factory.toLowerCase() || plan.token.toLowerCase() !== record.tokenAddress.toLowerCase()) throw new Error('Deployment record addresses differ from the rebuilt plan');
  assertSameJson(record.libraries, plan.libraries, 'Deployment record library set');
  assertSameJson(record.bytecodeHashes, canonicalBytecodeHashes(plan), 'Deployment record bytecode hashes');
  if (record.creationGasCap !== 4_000_000 || record.transactionGasCap !== 4_000_000 || record.blockGasCap !== 4_000_000 || record.creationCapEnforced !== true || record.transactionCapEnforced !== true || record.blockCapEnforced !== true) throw new Error('Deployment record gas-cap metadata mismatch');
  if (record.networkGasLimit !== null && (toSafeInteger(record.networkGasLimit, 'network gas limit') <= 0 || toSafeInteger(record.networkGasLimit, 'network gas limit') > LIMITS.blockGasLimit)) throw new Error('Deployment record network gas limit exceeds the approved block cap');
  if (record.deploymentGraph?.sha256 !== GRAPH_SHA256 || record.deploymentGraph?.tandaPayFactoryNonce !== plan.tandaPayFactoryNonce || record.deploymentGraph?.factoryNonceAfterDeployment !== plan.factoryNonceAfterDeployment || record.deploymentGraph?.productionDeployments !== plan.rows.length || record.deploymentGraph?.testOnlyAdaptersExcluded !== true) throw new Error('Deployment graph metadata mismatch');
  verifyPlanReceipts(plan, record.creationRecords);
  if (record.sourceTreeSha256 !== sourceTreeSha256(root)) throw new Error('Deployment record source tree mismatch');
  const digest = computeBootstrapDigest({
    chainId: record.chainId, communityAddress: plan.community, tokenAddress: plan.token,
    deployerAgent: plan.deployer, communityId: record.config.communityId, charterHash: record.config.charterHash,
    timeZone: record.config.timeZone, config: record.bootstrapConfig,
  });
  if (String(record.bootstrapDigest).toLowerCase() !== digest.toLowerCase()) throw new Error('Deployment record bootstrap digest mismatch');
  const totalPages = Math.ceil(record.bootstrapConfig.calendar.length / 4) + Math.ceil(record.bootstrapConfig.subgroups.length / 4) + Math.ceil(record.bootstrapConfig.members.length / 4) + Math.ceil(record.bootstrapConfig.successors.length / 8);
  const batches = Math.ceil(totalPages / 3);
  const expectedLabels = [
    ...(plan.tokenWillDeploy ? ['DaiTestToken CREATE'] : []),
    ...plan.rows.map(row => row.name),
    'beginBootstrap',
    ...Array.from({ length: batches }, (_, index) => `applyBootstrapPages:${index * 3}`),
    'activateBootstrap',
  ];
  if (!Array.isArray(record.transactions) || JSON.stringify(record.transactions.map(row => row.label)) !== JSON.stringify(expectedLabels)) throw new Error('Deployment transaction history is incomplete, extra, or reordered');
  const production = record.transactions.slice(plan.tokenWillDeploy ? 1 : 0, plan.tokenWillDeploy ? 1 + plan.rows.length : plan.rows.length);
  verifyPlanReceipts(plan, production);
  assertSameJson(record.creationRecords, production, 'creationRecords');
  for (let index = 0; index < production.length; ++index) if (production[index].kind !== plan.rows[index].route) throw new Error(`Production transaction ${production[index].label} has the wrong receipt classification`);
  if (plan.tokenWillDeploy) {
    const token = record.transactions[0];
    assertReceiptRow(token, 'DaiTestToken CREATE');
    if (token.kind !== 'create' || token.to !== null || token.contractAddress?.toLowerCase() !== plan.token.toLowerCase() || token.from.toLowerCase() !== plan.deployer.toLowerCase()) throw new Error('Token creation identity mismatch');
    const artifact = readArtifact(root, 'contracts/test/DaiTestToken.sol:DaiTestToken');
    if (token.input.toLowerCase() !== artifact.bytecode.object.toLowerCase()) throw new Error('Token creation input mismatch');
  }
  const bootstrap = record.transactions.slice((plan.tokenWillDeploy ? 1 : 0) + plan.rows.length);
  if (bootstrap[0]?.functionName !== 'beginBootstrap' || bootstrap.at(-1)?.functionName !== 'activateBootstrap') throw new Error('Bootstrap activation history is incomplete');
  const expectedFunctions = ['beginBootstrap', ...Array.from({ length: batches }, () => 'applyBootstrapPages'), 'activateBootstrap'];
  if (JSON.stringify(bootstrap.map(row => row.functionName)) !== JSON.stringify(expectedFunctions)) throw new Error('Bootstrap page history is reordered');
  const tandaPayArtifact = readArtifact(root, 'contracts/TandaPay.sol:TandaPay');
  const abiConfig = toAbiInitializeConfig(record.bootstrapConfig);
  const pages = buildBootstrapPages(record.bootstrapConfig, digest);
  const expectedInputs = [
    encodeFunctionData({ abi: tandaPayArtifact.abi, functionName: 'beginBootstrap', args: [abiConfig, digest] }),
    ...Array.from({ length: batches }, (_, index) => encodeFunctionData({ abi: tandaPayArtifact.abi, functionName: 'applyBootstrapPages', args: [digest, pages.slice(index * 3, index * 3 + 3)] })),
    encodeFunctionData({ abi: tandaPayArtifact.abi, functionName: 'activateBootstrap', args: [digest] }),
  ];
  for (let index = 0; index < bootstrap.length; ++index) {
    const row = bootstrap[index];
    assertReceiptRow(row, `Bootstrap ${row.label}`);
    if (row.kind !== 'bootstrap' || row.to?.toLowerCase() !== plan.community.toLowerCase() || row.from.toLowerCase() !== plan.deployer.toLowerCase()) throw new Error(`Bootstrap transaction identity/classification mismatch for ${row.label}`);
    if (typeof row.input !== 'string' || row.input.toLowerCase() !== expectedInputs[index].toLowerCase()) throw new Error(`Bootstrap calldata mismatch for ${row.label}`);
  }
  const expectedBootstrap = {
    digest, phase: 3, nextPage: totalPages, totalPages,
    foundersLoaded: record.bootstrapConfig.members.length,
    subgroupsLoaded: record.bootstrapConfig.subgroups.length,
    successorsLoaded: record.bootstrapConfig.successors.length,
    calendarMonthsLoaded: record.bootstrapConfig.calendar.length,
  };
  for (const [key, value] of Object.entries(expectedBootstrap)) {
    if (String(record.bootstrap?.[key]).toLowerCase() !== String(value).toLowerCase()) throw new Error(`Deployment record bootstrap.${key} mismatch`);
  }
  const mints = record.tokenDistribution;
  if (!Array.isArray(mints)) throw new Error('Deployment record tokenDistribution must be an array');
  const expectedRecipients = [...new Set([...record.config.initialMembers.map(member => member.key.toLowerCase()), plan.deployer.toLowerCase()])];
  if (mints.length !== (plan.tokenWillDeploy ? expectedRecipients.length : 0)) throw new Error(`Token distribution count ${mints.length} != ${plan.tokenWillDeploy ? expectedRecipients.length : 0}`);
  if (JSON.stringify(mints.map(row => row.recipient.toLowerCase())) !== JSON.stringify(plan.tokenWillDeploy ? expectedRecipients : [])) throw new Error('Token distribution recipients are incomplete, repeated, or reordered');
  for (const row of mints) {
    assertReceiptRow(row, `TestToken mint ${row.recipient}`);
    if (row.kind !== 'token' || !expectedRecipients.includes(row.recipient.toLowerCase()) || row.to?.toLowerCase() !== plan.token.toLowerCase() || row.from.toLowerCase() !== plan.deployer.toLowerCase() || row.functionName !== 'mint') throw new Error(`Token distribution identity/classification mismatch for ${row.recipient}`);
    const decoded = decodeFunctionData({ abi: mintAbi, data: row.input });
    if (decoded.args[0].toLowerCase() !== row.recipient.toLowerCase() || toBigInt(decoded.args[1], 'mint amount') !== TEST_TOKEN_FUNDING) throw new Error(`Token mint calldata mismatch for ${row.recipient}`);
  }
  assertChainOrder([...record.transactions, ...mints], 'Deployment transaction history');
  const hashes = new Set();
  for (const row of [...record.transactions, ...mints]) {
    const hash = assertHash(row.hash, 'record hash');
    if (hashes.has(hash)) throw new Error(`Duplicate transaction hash ${hash}`);
    hashes.add(hash);
  }
  const deploymentBlock = Math.min(...record.transactions.map(row => toSafeInteger(row.blockNumber, 'deployment block')));
  if (record.deploymentBlock !== deploymentBlock) throw new Error('Deployment block does not match the earliest setup receipt');
  return true;
}

export function writeDeploymentReport(file, record) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  return file;
}
