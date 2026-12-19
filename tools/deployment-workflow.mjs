import { buildBootstrapPages, computeBootstrapDigest, toAbiInitializeConfig } from '../web/src/lib/bootstrap.ts';
import { assertBlockGasLimit, buildDeploymentPlan, resolveTokenDeployment } from './deployment-plan.mjs';
import { deployProductionPlan } from './deployment-receipts.mjs';
import { createDeploymentState, executeDeploymentSubmission, prepareDeploymentTransaction, saveDeploymentState } from './deployment-state.mjs';

const TEST_TOKEN_FUNDING = 1_000_000n * 10n ** 18n;
const ZERO_ADDRESS = `0x${'0'.repeat(40)}`;
const ZERO_HASH = `0x${'0'.repeat(64)}`;
const testTokenMintAbi = [{ type: 'function', name: 'mint', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [] }];

export function validateDeploymentConfig(config) {
  if (!Array.isArray(config.initialMembers) || !Array.isArray(config.initialSubgroups) || !Array.isArray(config.successorMemberIds)) throw new Error('Deployment roster arrays are required');
  if (config.initialMembers.length < 12 || config.initialMembers.length > 70 || config.initialSubgroups.length < 3 || config.initialSubgroups.length > 17) throw new Error('Deployment roster dimensions are invalid');
  const keys = config.initialMembers.map(member => String(member.key).toLowerCase());
  if (keys.some(key => !/^0x[0-9a-f]{40}$/.test(key) || key === ZERO_ADDRESS) || new Set(keys).size !== keys.length) throw new Error('Founder keys must be unique nonzero well-formed addresses');
  if (config.initialMembers.some(member => !Number.isInteger(member.subgroupId) || member.subgroupId < 1 || member.subgroupId > config.initialSubgroups.length)) throw new Error('Founder subgroup ID is out of range');
  if (config.initialMembers.some(member => !/^0x[0-9a-fA-F]{64}$/.test(member.joiningPledgeHash || '') || member.joiningPledgeHash.toLowerCase() === ZERO_HASH)) throw new Error('Founder pledge must be nonzero bytes32');
  const counts = new Map();
  for (const member of config.initialMembers) counts.set(member.subgroupId, (counts.get(member.subgroupId) || 0) + 1);
  for (const [index, group] of config.initialSubgroups.entries()) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(group.metadataHash || '') || group.metadataHash.toLowerCase() === ZERO_HASH) throw new Error(`Subgroup ${index + 1} metadata must be nonzero bytes32`);
    const leader = config.initialMembers[group.leaderMemberId - 1];
    if (!leader || leader.subgroupId !== index + 1) throw new Error(`Leader member ${group.leaderMemberId} does not lead subgroup ${index + 1}`);
    const count = counts.get(leader.subgroupId) || 0;
    if (count < 4 || count > 7) throw new Error(`Leader member ${group.leaderMemberId} subgroup must contain 4–7 founders`);
  }
  if (!keys.includes(String(config.secretary).toLowerCase()) || !keys.includes(String(config.advocate).toLowerCase())) throw new Error('Secretary and advocate must be founders');
  if (config.successorMemberIds.length < 2 || new Set(config.successorMemberIds).size !== config.successorMemberIds.length || config.successorMemberIds.some(id => !Number.isInteger(id) || id < 1 || id > config.initialMembers.length)) throw new Error('Successor member IDs are invalid');
  const token = resolveTokenDeployment({ chainId: config.chainId, tokenAddress: config.tokenAddress, deployTestToken: config.deployTestToken === true });
  if (token.tokenWillDeploy && config.tokenSymbol !== 'tDAI') throw new Error('New test-token configuration must use symbol tDAI');
  return true;
}

export function validateDefault44Diagnostic(config, deployed = {}) {
  if (config.testOnly !== true || config.initialMembers?.length !== 44) throw new Error('Default 44-member diagnostic requires a labelled 44-member test fixture');
  const sizes = config.initialMembers.reduce((acc, member) => { acc[member.subgroupId - 1] = (acc[member.subgroupId - 1] || 0) + 1; return acc; }, []);
  const coverage = BigInt(config.initialCR);
  const base = coverage / 44n;
  const savings = (base * 6n + 4n) / 5n;
  const first = (base * 11n + 9n) / 10n;
  if (coverage !== 1_760n * 10n ** 18n || base !== 40n * 10n ** 18n || savings !== 48n * 10n ** 18n || first !== 44n * 10n ** 18n || JSON.stringify(sizes) !== JSON.stringify([4, 4, 4, 4, 5, 5, 5, 6, 7])) throw new Error('Default 44-member fixture must use exact subgroup sizes, 1,760 coverage, 40 base DAI, and separate savings');
  if (deployed.coverageRequirement !== undefined && BigInt(deployed.coverageRequirement) !== coverage) throw new Error('Default 44-member diagnostic coverage mismatch');
  if (deployed.originalPremium !== undefined && BigInt(deployed.originalPremium) !== base) throw new Error('Default 44-member diagnostic base mismatch');
  if (deployed.savingsTarget !== undefined && BigInt(deployed.savingsTarget) !== savings) throw new Error('Default 44-member diagnostic savings mismatch');
  if (deployed.firstInitPayment !== undefined && BigInt(deployed.firstInitPayment) !== first) throw new Error('Default 44-member diagnostic first payment mismatch');
  return true;
}

function validateBootstrapPreflight(config, bootstrapConfig) {
  if (!bootstrapConfig || !Array.isArray(bootstrapConfig.calendar) || bootstrapConfig.calendar.length === 0 || !Array.isArray(bootstrapConfig.members) || !Array.isArray(bootstrapConfig.subgroups) || !Array.isArray(bootstrapConfig.successors)) throw new Error('Bootstrap configuration is incomplete');
  if (bootstrapConfig.members.length !== config.initialMembers.length || bootstrapConfig.subgroups.length !== config.initialSubgroups.length || bootstrapConfig.successors.length !== config.successorMemberIds.length) throw new Error('Bootstrap configuration does not match the deployment roster');
  for (let index = 0; index < config.initialMembers.length; ++index) {
    const member = bootstrapConfig.members[index];
    const expected = config.initialMembers[index];
    if (String(member?.key).toLowerCase() !== String(expected.key).toLowerCase() || member?.subgroupId !== expected.subgroupId || String(member?.joiningPledgeHash).toLowerCase() !== String(expected.joiningPledgeHash).toLowerCase()) throw new Error(`Bootstrap member ${index + 1} does not match the deployment roster`);
  }
  for (let index = 0; index < config.initialSubgroups.length; ++index) {
    const group = bootstrapConfig.subgroups[index];
    const expected = config.initialSubgroups[index];
    if (group?.leaderMemberId !== expected.leaderMemberId || String(group?.metadataHash).toLowerCase() !== String(expected.metadataHash).toLowerCase()) throw new Error(`Bootstrap subgroup ${index + 1} does not match the deployment roster`);
  }
  if (JSON.stringify(bootstrapConfig.successors.map(Number)) !== JSON.stringify(config.successorMemberIds.map(Number))) throw new Error('Bootstrap successors do not match the deployment roster');
  if (String(bootstrapConfig.secretary).toLowerCase() !== String(config.secretary).toLowerCase() || String(bootstrapConfig.advocate).toLowerCase() !== String(config.advocate).toLowerCase()) throw new Error('Bootstrap secretary/advocate does not match the deployment roster');
  if (String(bootstrapConfig.charterHash).toLowerCase() !== String(config.charterHash).toLowerCase() || bootstrapConfig.timeZone !== config.timeZone) throw new Error('Bootstrap constructor identity does not match the deployment config');
  if (BigInt(bootstrapConfig.initialCR) !== BigInt(config.initialCR)) throw new Error('Bootstrap initialCR does not match the deployment config');
  if (bootstrapConfig.calendar[0].year * 12 + bootstrapConfig.calendar[0].month - 1 !== bootstrapConfig.initialMonthIndex) throw new Error('Bootstrap initialMonthIndex does not match the committed calendar');
  toAbiInitializeConfig(bootstrapConfig);
  buildBootstrapPages(bootstrapConfig, `0x${'11'.repeat(32)}`);
  return true;
}

export async function runDeploymentWorkflow({
  root, config, bootstrapConfig, deployer, publicClient, wallet,
  tokenArtifact, factoryArtifact, tandaPayAbi, gasCap = 4_000_000n,
  stateFile, genesisHash,
}) {
  validateDeploymentConfig(config);
  validateBootstrapPreflight(config, bootstrapConfig);
  const abiBootstrapConfig = toAbiInitializeConfig(bootstrapConfig);
  if (await publicClient.getChainId() !== config.chainId) throw new Error('RPC chain ID differs from config chainId');
  const latest = await publicClient.getBlock({ blockTag: 'latest' });
  assertBlockGasLimit(latest, 'latest block', gasCap);
  const nonce = await publicClient.getTransactionCount({ address: deployer, blockTag: 'pending' });
  const tokenDecision = resolveTokenDeployment({ chainId: config.chainId, tokenAddress: config.tokenAddress, deployTestToken: config.deployTestToken === true });
  const plan = buildDeploymentPlan({
    root, deployer, deployerNonce: nonce, chainId: config.chainId,
    tokenAddress: config.tokenAddress, deployTestToken: tokenDecision.deployTestToken,
    timeZone: config.timeZone, communityId: config.communityId, charterHash: config.charterHash,
  });
  const expectedDigest = computeBootstrapDigest({
    chainId: config.chainId, communityAddress: plan.community, tokenAddress: plan.token,
    deployerAgent: plan.deployer, communityId: config.communityId, charterHash: config.charterHash,
    timeZone: config.timeZone, config: bootstrapConfig,
  });
  const pages = buildBootstrapPages(bootstrapConfig, expectedDigest);
  let resolvedGenesis = genesisHash || null;
  if (!resolvedGenesis) {
    try { resolvedGenesis = (await publicClient.getBlock({ blockNumber: 0n })).hash; }
    catch (error) {
      if (config.chainId === 31337) throw error;
      resolvedGenesis = null;
    }
  }
  const state = createDeploymentState({ config, bootstrapConfig, plan, digest: expectedDigest, chainId: config.chainId, genesisHash: resolvedGenesis, tokenReceipt: null, productionRecords: [] });
  if (stateFile) saveDeploymentState(stateFile, state);
  const persist = () => { if (stateFile) saveDeploymentState(stateFile, state); };
  const submitProduction = async (request, meta) => {
    const entry = await prepareDeploymentTransaction({
      ...request, publicClient, from: plan.deployer, gasCap, label: meta.label, kind: 'production',
      production: meta.production, rowIndex: meta.rowIndex, receiptKind: meta.receiptKind,
    });
    state.submitted.push(entry);
    persist();
    await executeDeploymentSubmission({ state, publicClient, wallet, entry, request, persist });
    return entry.hash;
  };
  const { tokenReceipt, records: productionRecords } = await deployProductionPlan({
    plan, publicClient, wallet, tokenArtifact, factoryArtifact, gasCap,
    records: state.creationReceipts, tokenReceipt: state.tokenReceipt, submit: submitProduction,
  });
  state.tokenReceipt = tokenReceipt;
  state.creationReceipts = productionRecords;
  state.production.nextIndex = Number(Boolean(tokenReceipt)) + productionRecords.filter(Boolean).length;
  state.production.complete = true;
  persist();
  const digest = await publicClient.readContract({
    address: plan.community, abi: tandaPayAbi, functionName: 'computeBootstrapDigest', args: [abiBootstrapConfig],
  });
  if (String(digest).toLowerCase() !== expectedDigest.toLowerCase()) throw new Error('On-chain bootstrap digest differs from the preflight digest');
  const bootstrapRecords = state.bootstrapReceipts;
  const tokenDistribution = state.tokenDistribution.completed;
  const submit = async request => {
    const entry = await prepareDeploymentTransaction({
      ...request, publicClient, from: plan.deployer, gasCap,
      label: request.label, kind: request.kind, recordedFunction: request.functionName,
      pageIndex: request.pageIndex, recipient: request.recipient,
    });
    state.submitted.push(entry);
    persist();
    await executeDeploymentSubmission({ state, publicClient, wallet, entry, request: {
      address: request.address, abi: request.abi, functionName: request.functionName, args: request.args,
    }, persist });
  };
  await submit({
    address: plan.community, abi: tandaPayAbi, functionName: 'beginBootstrap', args: [abiBootstrapConfig, digest],
    label: 'beginBootstrap', kind: 'bootstrap',
  });
  for (let index = 0; index < pages.length; index += 3) await submit({
    address: plan.community, abi: tandaPayAbi, functionName: 'applyBootstrapPages', args: [digest, pages.slice(index, index + 3)],
    label: `applyBootstrapPages:${index}`, kind: 'bootstrap', pageIndex: index,
  });
  await submit({
    address: plan.community, abi: tandaPayAbi, functionName: 'activateBootstrap', args: [digest],
    label: 'activateBootstrap', kind: 'bootstrap',
  });
  if (plan.tokenWillDeploy) {
    for (const recipient of state.tokenDistribution.expectedRecipients) await submit({
      address: plan.token, abi: testTokenMintAbi, functionName: 'mint', args: [recipient, TEST_TOKEN_FUNDING],
      label: `TestToken mint ${recipient}`, kind: 'token', recipient,
    });
  }
  state.tokenDistribution.complete = true;
  persist();
  const setupReceipts = [...(tokenReceipt ? [tokenReceipt] : []), ...productionRecords, ...bootstrapRecords];
  const receipts = [...setupReceipts, ...tokenDistribution];
  return { plan, tokenDecision, tokenReceipt, productionRecords, bootstrapRecords, tokenDistribution, setupReceipts, receipts, digest, state };
}
