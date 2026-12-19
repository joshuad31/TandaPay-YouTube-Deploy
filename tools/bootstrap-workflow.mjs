import fs from 'node:fs';
import path from 'node:path';
import { keccak256, stringToHex } from 'viem';
import { calendarRuleForTimeZone, generateCalendar } from './calendar.ts';
import { buildBootstrapPages, computeBootstrapDigest, toAbiInitializeConfig } from '../web/src/lib/bootstrap.ts';
import {
  DEFAULT_COMMUNITY_FIXTURE, MANIFEST_CAP_FIXTURE, assertBlockGasLimit, assertGasValue, assertHash, buildDeploymentPlan,
  encodeConstructorArgs, jsonSafe, resolveTokenDeployment, sourceTreeSha256,
  toBigInt, toSafeInteger, verifyPlanReceipts,
} from './deployment-plan.mjs';
import { deployProductionPlan, recordTransaction } from './deployment-receipts.mjs';

const DAI = 10n ** 18n;
const WORKFLOWS = Object.freeze(['bootstrap-44', 'bootstrap-70x17']);

export function loadWorkflowSpecs(manifestPath) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const specs = manifest.receiptWorkflowSpecs;
  if (!specs) throw new Error('Manifest has no receiptWorkflowSpecs');
  for (const name of WORKFLOWS) {
    const spec = specs[name];
    if (!spec) throw new Error(`Manifest lacks ${name}`);
    if (!spec.constructorConfig?.timeZone || !/^0x[0-9a-fA-F]{64}$/.test(spec.constructorConfig.communityId || '') || !/^0x[0-9a-fA-F]{64}$/.test(spec.constructorConfig.charterHash || '')) throw new Error(`${name} has incomplete constructorConfig`);
    if (JSON.stringify(spec.subgroupSizes) !== JSON.stringify(name === 'bootstrap-44' ? DEFAULT_COMMUNITY_FIXTURE.subgroupSizes : MANIFEST_CAP_FIXTURE.subgroupSizes)) throw new Error(`${name} subgroup sizes differ from the reviewed fixture`);
  }
  return specs;
}

function positiveDai(value, label) {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value)) throw new Error(`${label} must be a positive integer DAI amount`);
  return BigInt(value) * DAI;
}

export function buildWorkflowConfig({ workflow, spec, accounts, startYear = 2027, startMonth = 1, months = 24, capBaseDai, capCoverageDai }) {
  if (!WORKFLOWS.includes(workflow) || !spec) throw new Error(`Unknown bootstrap workflow ${workflow}`);
  const expectedSizes = workflow === 'bootstrap-44' ? DEFAULT_COMMUNITY_FIXTURE.subgroupSizes : MANIFEST_CAP_FIXTURE.subgroupSizes;
  if (JSON.stringify(spec.subgroupSizes) !== JSON.stringify(expectedSizes)) throw new Error(`${workflow} subgroup sizes differ from the reviewed fixture`);
  if (!Array.isArray(accounts) || accounts.length !== spec.memberCount) throw new Error(`${workflow} needs exactly ${spec.memberCount} accounts`);
  const timeZone = spec.constructorConfig.timeZone;
  const calendar = generateCalendar(timeZone, startYear, startMonth, months);
  const timeZoneRule = calendarRuleForTimeZone(timeZone);
  const members = [];
  const subgroups = [];
  let memberId = 1;
  for (const [groupIndex, size] of expectedSizes.entries()) {
    subgroups.push({ leaderMemberId: memberId, metadataHash: keccak256(stringToHex(`group-${groupIndex + 1}`)) });
    for (let index = 0; index < size; ++index) {
      members.push({ key: accounts[memberId - 1].address, subgroupId: groupIndex + 1, joiningPledgeHash: keccak256(stringToHex(`member-${memberId}`)) });
      ++memberId;
    }
  }
  let initialCR;
  let expectedBase;
  let expectedSavings;
  let expectedFirst;
  if (workflow === 'bootstrap-44') {
    initialCR = 1_760n * DAI;
    expectedBase = 40n * DAI;
    expectedSavings = 48n * DAI;
    expectedFirst = 44n * DAI;
    if (capBaseDai !== undefined || capCoverageDai !== undefined) throw new Error('CAP_* overrides are not allowed for bootstrap-44');
  } else {
    expectedBase = positiveDai(capBaseDai, 'CAP_BASE_DAI');
    initialCR = positiveDai(capCoverageDai, 'CAP_COVERAGE_DAI');
    if (initialCR !== expectedBase * BigInt(spec.memberCount)) throw new Error('CAP_COVERAGE_DAI must equal CAP_BASE_DAI × 70');
    expectedSavings = (expectedBase * 6n + 4n) / 5n;
    expectedFirst = (expectedBase * 11n + 9n) / 10n;
  }
  const cfg = {
    charterHash: spec.constructorConfig.charterHash, timeZone, initialCR: initialCR.toString(),
    secretary: accounts[0].address, advocate: accounts[0].address, successors: [2, 3],
    members, subgroups, calendar, initialMonthIndex: calendar[0].year * 12 + calendar[0].month - 1, timeZoneRule,
  };
  const initFile = {
    ...cfg,
    memberKeys: members.map(member => member.key),
    memberSubgroups: members.map(member => member.subgroupId),
    memberPledges: members.map(member => member.joiningPledgeHash),
    subgroupLeaders: subgroups.map(group => group.leaderMemberId),
    subgroupMetadata: subgroups.map(group => group.metadataHash),
    calendarYears: calendar.map(month => month.year),
    calendarMonths: calendar.map(month => month.month),
    calendarStage1Starts: calendar.map(month => month.stage1Start),
    calendarStarts: calendar.map(month => month.start),
    calendarEnds: calendar.map(month => month.end),
    calendarStage3Ends: calendar.map(month => month.stage3End),
  };
  return { cfg, initFile, constructorConfig: spec.constructorConfig, expected: { initialCR, base: expectedBase, savings: expectedSavings, first: expectedFirst } };
}

export function workflowPages(cfg, digest) { return buildBootstrapPages(cfg, digest); }

export function workflowAccountIndices(workflow) {
  if (workflow === 'bootstrap-44') return { deployer: 100, members: 0, outsider: 70 };
  if (workflow === 'bootstrap-70x17') return { deployer: 200, members: 1000, outsider: 1070 };
  throw new Error(`Unknown bootstrap workflow ${workflow}`);
}

export function assertBootstrapOnlySelection(selectedSizes, workflow) {
  if (!Array.isArray(selectedSizes) || selectedSizes.length !== 1 || !WORKFLOWS.includes(workflow)) throw new Error('BOOTSTRAP_ONLY requires exactly one of bootstrap-44 or bootstrap-70x17 per fresh instance');
  const expectedSize = workflow === 'bootstrap-44' ? '44' : '70x17';
  if (selectedSizes[0] !== expectedSize) throw new Error(`BOOTSTRAP_ONLY size ${selectedSizes[0]} does not match ${workflow}`);
  return true;
}

export function prepareBootstrapWorkflowSelection({ workflow, spec, mnemonicToAccount, env = {}, selectedSizes }) {
  const expectedSize = workflow === 'bootstrap-44' ? '44' : '70x17';
  assertBootstrapOnlySelection(selectedSizes ?? [expectedSize], workflow);
  const indices = workflowAccountIndices(workflow);
  const deployer = mnemonicToAccount('test test test test test test test test test test test junk', { accountIndex: 0, addressIndex: indices.deployer });
  const accounts = Array.from({ length: spec.memberCount }, (_, index) => mnemonicToAccount('test test test test test test test test test test test junk', { accountIndex: 0, addressIndex: indices.members + index }));
  const outsider = mnemonicToAccount('test test test test test test test test test test test junk', { accountIndex: 0, addressIndex: indices.outsider });
  const runId = env.INSTANCE_RUN_ID || `run-${workflow}`;
  if (typeof runId !== 'string' || runId.length < 8) throw new Error('INSTANCE_RUN_ID must contain at least 8 characters');
  const prepared = buildWorkflowConfig({
    workflow, spec, accounts,
    capBaseDai: env.CAP_BASE_DAI, capCoverageDai: env.CAP_COVERAGE_DAI,
  });
  const activationTime = toSafeInteger(env.ACTIVATION_TIME || '1799647200', 'ACTIVATION_TIME');
  const month = prepared.cfg.calendar[0];
  if (activationTime < month.stage1Start || activationTime >= month.end) throw new Error('ACTIVATION_TIME is outside the generated Chicago bootstrap window');
  return { deployer, accounts, outsider, runId, activationTime, prepared };
}

export function expectedBootstrapShape(workflow, spec, config = null) {
  if (!WORKFLOWS.includes(workflow) || !spec) throw new Error(`Unknown bootstrap workflow ${workflow}`);
  const calendarCount = config?.calendar?.length ?? 24;
  const memberCount = config?.members?.length ?? spec.memberCount;
  const subgroupCount = config?.subgroups?.length ?? spec.subgroupSizes.length;
  const successorCount = config?.successors?.length ?? 2;
  for (const [label, value] of [['calendar', calendarCount], ['members', memberCount], ['subgroups', subgroupCount], ['successors', successorCount]]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${workflow} ${label} count is invalid`);
  }
  if (calendarCount === 0 || memberCount === 0 || subgroupCount === 0 || successorCount === 0) throw new Error(`${workflow} bootstrap counts must be positive`);
  const pages = Math.ceil(calendarCount / 4) + Math.ceil(subgroupCount / 4) + Math.ceil(memberCount / 4) + Math.ceil(successorCount / 8);
  const batches = Math.ceil(pages / 3);
  return { pages, batches, bootstrapRecords: batches + 2, totalRecords: batches + 21 };
}

function validateBootstrapRecords(workflow, spec, config, plan, tokenReceipt, bootstrapRecords) {
  const shape = expectedBootstrapShape(workflow, spec, config);
  if (plan.tokenWillDeploy && !tokenReceipt) throw new Error(`${workflow} token creation record is required`);
  if (!plan.tokenWillDeploy && tokenReceipt) throw new Error(`${workflow} unexpected token creation record`);
  if (tokenReceipt && tokenReceipt.kind !== 'create') throw new Error(`${workflow} token deployment must be classified as create`);
  if (!Array.isArray(bootstrapRecords) || bootstrapRecords.length !== shape.bootstrapRecords) throw new Error(`${workflow} bootstrap record count ${bootstrapRecords?.length ?? 0} != ${shape.bootstrapRecords}`);
  if (bootstrapRecords[0]?.functionName !== 'beginBootstrap') throw new Error(`${workflow} must begin with beginBootstrap`);
  if (bootstrapRecords.at(-1)?.functionName !== 'activateBootstrap') throw new Error(`${workflow} must end with activateBootstrap`);
  for (const row of bootstrapRecords.slice(1, -1)) if (row.functionName !== 'applyBootstrapPages') throw new Error(`${workflow} page batch order is invalid`);
  let previousBlock = -1;
  let previousIndex = -1;
  for (const row of bootstrapRecords) {
    const block = toSafeInteger(row.blockNumber, `${workflow} bootstrap block`);
    const index = row.transactionIndex === undefined ? 0 : toSafeInteger(row.transactionIndex, `${workflow} bootstrap transaction index`);
    if (block < previousBlock || (block === previousBlock && index <= previousIndex)) throw new Error(`${workflow} bootstrap records are not in chain order`);
    previousBlock = block;
    previousIndex = index;
  }
  return shape;
}

export function buildBootstrapEvidence({
  root, workflow, spec, plan, tokenReceipt, productionRecords, bootstrapRecords,
  chainId, genesisHash, blockGasLimit, checkpoint, runId, previousCheckpoint = null,
  evidenceMode = 'ACTUAL_RPC_RECEIPTS', config = null,
}) {
  if (!WORKFLOWS.includes(workflow)) throw new Error(`Unknown bootstrap workflow ${workflow}`);
  if (!spec) throw new Error(`${workflow} spec is required`);
  const expectedArgs = encodeConstructorArgs({
    tokenAddress: plan.token, deployerAgent: plan.deployer,
    timeZone: spec.constructorConfig.timeZone, communityId: spec.constructorConfig.communityId,
    charterHash: spec.constructorConfig.charterHash,
  });
  if (expectedArgs.toLowerCase() !== plan.constructorArgs.toLowerCase()) throw new Error(`${workflow} constructor arguments differ from its reviewed constructorConfig`);
  verifyPlanReceipts(plan, productionRecords);
  const shape = validateBootstrapRecords(workflow, spec, config, plan, tokenReceipt, bootstrapRecords);
  if (tokenReceipt && tokenReceipt.to !== null) throw new Error(`${workflow} token creation must have no destination`);
  const id = toSafeInteger(chainId, 'chainId');
  if (id <= 0) throw new Error('chainId must be positive');
  if (typeof runId !== 'string' || runId.length < 8) throw new Error('instance.runId must contain at least 8 characters');
  const blockNumber = toSafeInteger(checkpoint?.blockNumber, 'checkpoint.blockNumber');
  assertBlockGasLimit({ gasLimit: blockGasLimit }, 'blockGasLimit');
  if (blockNumber <= 0) throw new Error('checkpoint.blockNumber must be positive');
  const blockHash = assertHash(checkpoint?.blockHash, 'checkpoint.blockHash');
  const records = [
    ...(tokenReceipt ? [{ ...tokenReceipt, label: 'DaiTestToken CREATE', kind: 'create' }] : []),
    ...productionRecords.map((row, index) => ({ ...row, kind: plan.rows[index].route })),
    ...bootstrapRecords.map(row => ({ ...row, kind: 'bootstrap' })),
  ];
  if (records.length !== shape.totalRecords) throw new Error(`${workflow} total record count ${records.length} != ${shape.totalRecords}`);
  const hashes = new Set();
  for (const row of records) {
    const hash = assertHash(row.hash, `${row.label} hash`);
    if (hashes.has(hash)) throw new Error(`${row.label} duplicates a transaction hash`);
    hashes.add(hash);
  }
  const creates = plan.rows.map((row, index) => ({
    artifact: row.name, address: row.address, txHash: productionRecords[index].hash,
    ...(row.name === 'TandaPay' ? { constructorArgs: plan.constructorArgs } : {}),
  }));
  const evidence = {
    workflow, chainId: id, genesisHash: assertHash(genesisHash, 'genesisHash'),
    blockGasLimit: toSafeInteger(blockGasLimit, 'blockGasLimit'),
    sourceTreeSha256: sourceTreeSha256(root), complete: true,
    tandaPay: plan.community, token: plan.token, instance: { runId }, checkpoint: { blockNumber, blockHash },
    ...(previousCheckpoint ? { previousCheckpoint: { blockNumber: toSafeInteger(previousCheckpoint.blockNumber, 'previousCheckpoint.blockNumber'), blockHash: assertHash(previousCheckpoint.blockHash, 'previousCheckpoint.blockHash') } } : {}),
    evidenceMode, actualReceipts: evidenceMode === 'ACTUAL_RPC_RECEIPTS', records, creates,
    deploymentGraph: { sha256: plan.graphSha256, tandaPayFactoryNonce: plan.tandaPayFactoryNonce, factoryNonceAfterDeployment: plan.factoryNonceAfterDeployment, productionDeployments: plan.rows.length, testOnlyAdaptersExcluded: true },
  };
  return jsonSafe(evidence);
}

export async function runBootstrapWorkflow({
  root, workflow, spec, accounts, deployer, publicClient, wallet,
  tokenArtifact, factoryArtifact, tandaPayAbi, gasCap = 4_000_000n, postGasCap = gasCap,
  chainId = 31337, genesisHash, blockGasLimit, checkpoint, runId,
  capBaseDai, capCoverageDai, evidenceMode = 'ACTUAL_RPC_RECEIPTS',
}) {
  if (!WORKFLOWS.includes(workflow) || !spec) throw new Error(`Unknown bootstrap workflow ${workflow}`);
  assertGasValue(gasCap, 'bootstrap creation gas cap');
  assertGasValue(postGasCap, 'bootstrap post-creation gas cap');
  const latest = await publicClient.getBlock({ blockTag: 'latest' });
  assertBlockGasLimit(latest, 'latest block', gasCap > postGasCap ? gasCap : postGasCap);
  const built = buildWorkflowConfig({ workflow, spec, accounts, capBaseDai, capCoverageDai });
  const nonce = await publicClient.getTransactionCount({ address: deployer, blockTag: 'pending' });
  const tokenDecision = resolveTokenDeployment({ chainId, tokenAddress: `0x${'0'.repeat(40)}`, deployTestToken: true });
  const plan = buildDeploymentPlan({
    root, deployer, deployerNonce: nonce, chainId, deployTestToken: true,
    tokenAddress: tokenDecision.tokenAddress, timeZone: built.constructorConfig.timeZone,
    communityId: built.constructorConfig.communityId, charterHash: built.constructorConfig.charterHash,
  });
  const { tokenReceipt, records: productionRecords } = await deployProductionPlan({
    plan, publicClient, wallet, tokenArtifact, factoryArtifact, gasCap,
  });
  const digest = await publicClient.readContract({
    address: plan.community, abi: tandaPayAbi, functionName: 'computeBootstrapDigest',
    args: [toAbiInitializeConfig(built.cfg)],
  });
  const pages = workflowPages(built.cfg, digest);
  const bootstrapRecords = [];
  const invoke = async (functionName, args, label) => {
    const hash = await wallet.writeContract({ address: plan.community, abi: tandaPayAbi, functionName, args, gas: postGasCap });
    const row = await recordTransaction(publicClient, hash, label, { kind: 'bootstrap' });
    bootstrapRecords.push({ ...row, functionName });
  };
  await invoke('beginBootstrap', [toAbiInitializeConfig(built.cfg), digest], 'beginBootstrap');
  for (let index = 0; index < pages.length; index += 3) await invoke('applyBootstrapPages', [digest, pages.slice(index, index + 3)], `applyBootstrapPages:${index}`);
  await invoke('activateBootstrap', [digest], 'activateBootstrap');
  const finalBlock = await publicClient.getBlock({ blockTag: 'latest' });
  const evidence = buildBootstrapEvidence({
    root, workflow, spec, plan, tokenReceipt, productionRecords, bootstrapRecords,
    chainId, genesisHash, blockGasLimit: blockGasLimit ?? finalBlock.gasLimit,
    checkpoint: checkpoint ?? { blockNumber: finalBlock.number, blockHash: finalBlock.hash },
    runId, evidenceMode, config: built.cfg,
  });
  return { plan, config: built.cfg, tokenReceipt, productionRecords, bootstrapRecords, evidence };
}

export function writeBootstrapEvidence(file, evidence) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(evidence, null, 2) + '\n');
  return file;
}
