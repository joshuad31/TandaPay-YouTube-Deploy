import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, encodeAbiParameters, http, keccak256, stringToHex } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { buildDeploymentPlan, assertBlockGasLimit, assertGasValue, resolveTokenDeployment, toSafeInteger, jsonSafe, DEFAULT_COMMUNITY_FIXTURE, MANIFEST_CAP_FIXTURE } from './deployment-plan.mjs';
import { deployProductionPlan } from './deployment-receipts.mjs';
import { calendarRuleForTimeZone, generateCalendar } from './calendar.ts';
import { loadWorkflowSpecs, buildWorkflowConfig, workflowPages, buildBootstrapEvidence, writeBootstrapEvidence, runBootstrapWorkflow, prepareBootstrapWorkflowSelection } from './bootstrap-workflow.mjs';

const rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:8545';
const output = process.env.OUTPUT || 'gas-workload-receipts.json';
const bootstrapOnly = process.env.BOOTSTRAP_ONLY === '1';
const manifestPath = process.env.GATE_MANIFEST || path.resolve('review/gates/GATE-MANIFEST.json');
const workflowSpecs = existsSync(manifestPath) ? loadWorkflowSpecs(manifestPath) : null;
if (bootstrapOnly && !workflowSpecs) throw new Error(`BOOTSTRAP_ONLY requires a reviewed manifest at ${manifestPath}`);
const CREATE_GAS = BigInt(process.env.CREATE_GAS_CAP || '4000000');
const POST_GAS = BigInt(process.env.POST_GAS_CAP || '4000000');
assertGasValue(CREATE_GAS, 'CREATE_GAS_CAP');
assertGasValue(POST_GAS, 'POST_GAS_CAP');
const MNEMONIC = 'test test test test test test test test test test test junk';
const chain = defineChain({ id: 31337, name: 'Anvil', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
const publicClient = createPublicClient({ chain, transport: http(rpcUrl, { timeout: 120_000, retryCount: 2 }) });
const deployer = mnemonicToAccount(MNEMONIC, { accountIndex: 0, addressIndex: 0 });
const accounts = Array.from({ length: 70 }, (_, index) => mnemonicToAccount(MNEMONIC, { accountIndex: 0, addressIndex: index }));
const outsider = mnemonicToAccount(MNEMONIC, { accountIndex: 0, addressIndex: 70 });
const wallets = new Map();
const artifact = (file) => JSON.parse(readFileSync(file, 'utf8'));
const tandaPayAbi = artifact('out/TandaPay.sol/TandaPay.json').abi;
const tokenAbi = artifact('out/DaiTestToken.sol/DaiTestToken.json').abi;
const DAI = 10n ** 18n;
const dai = raw => { const value = BigInt(raw); const whole = value / DAI; const fraction = (value % DAI).toString().padStart(18, '0').replace(/0+$/, ''); return fraction ? `${whole}.${fraction}` : whole.toString(); };
const report = { rpcUrl, chainId: 31337, tokenProfile: 'DAI_18', oneDaiRaw: DAI.toString(), createGasCap: toSafeInteger(CREATE_GAS), postCreationGasCap: toSafeInteger(POST_GAS), blockGasCap: 4_000_000, configurations: [], proofRequirements: { liveDefectionAndSavings: 'pending independent live proof: subgroup effects, survival, full claimant collection', minimumSizeTermination: 'separate test required' } };
let current = null;

function walletFor(account) {
  if (!wallets.has(account.address)) wallets.set(account.address, createWalletClient({ account, chain, transport: http(rpcUrl, { timeout: 120_000, retryCount: 2 }) }));
  return wallets.get(account.address);
}
async function setTime(timestamp) {
  const value = toSafeInteger(timestamp, 'timestamp');
  await publicClient.request({ method: 'evm_setTime', params: [value] });
  await publicClient.request({ method: 'evm_setNextBlockTimestamp', params: [value] });
}
async function snapshot() { return publicClient.request({ method: 'evm_snapshot' }); }
async function revertSnapshot(id) { const ok = await publicClient.request({ method: 'evm_revert', params: [id] }); if (!ok) throw new Error(`Failed to revert snapshot ${id}`); }
async function read(functionName, args = []) { return publicClient.readContract({ address: current.community, abi: tandaPayAbi, functionName, args }); }
async function send(label, account, address, abi, functionName, args = [], options = {}) {
  const phase = options.phase || current.phase;
  const scenario = options.scenario || current.scenario;
  const gas = options.gas || POST_GAS;
  const expected = options.expected || 'success';
  let hash;
  try { hash = await walletFor(account).writeContract({ address, abi, functionName, args, gas }); }
  catch (error) {
    current.receipts.push({ phase, scenario, label, status: 'SUBMISSION_FAILED', expected, payer: account.address, to: address, functionName, gasLimit: toSafeInteger(gas, `${label} gas limit`), error: String(error).slice(0, 1000) });
    throw error;
  }
  const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
  if (!receipt) throw new Error(`${label} receipt missing`);
  const tx = await publicClient.getTransaction({ hash });
  const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
  assertBlockGasLimit(block, `${label} block`);
  assertGasValue(tx.gas, `${label} transaction`);
  assertGasValue(receipt.gasUsed, `${label} used`);
  const calldata = tx.input.slice(2); let nonzeroCalldataBytes = 0; for (let i = 0; i < calldata.length; i += 2) if (calldata.slice(i, i + 2) !== '00') ++nonzeroCalldataBytes;
  const row = { phase, scenario, label, hash, blockNumber: toSafeInteger(receipt.blockNumber, `${label} block number`), status: receipt.status, expected, payer: tx.from, to: tx.to, functionName, gasLimit: toSafeInteger(tx.gas, `${label} gas limit`), gasUsed: toSafeInteger(receipt.gasUsed, `${label} gas used`), blockGasLimit: toSafeInteger(block.gasLimit, `${label} block gas limit`), calldataBytes: (tx.input.length - 2) / 2, calldataZeroBytes: (tx.input.length - 2) / 2 - nonzeroCalldataBytes, calldataNonzeroBytes: nonzeroCalldataBytes };
  current.receipts.push(row);
  if (receipt.status !== expected) throw new Error(`${label}: expected ${expected}, got ${receipt.status} (${hash})`);
  return row;
}
async function protocol(label, account, functionName, args = [], options = {}) { return send(label, account, current.community, tandaPayAbi, functionName, args, options); }
function sumGas(rows, label = 'gas total') { return toSafeInteger(rows.reduce((sum, row) => sum + BigInt(row.gasUsed || 0), 0n), label); }
async function approve(account, amount, label = 'approve') { return send(label, account, current.token, tokenAbi, 'approve', [current.community, amount]); }
async function nextNonce(memberId) { return toSafeInteger((await read('memberInfo', [memberId])).nonce) + 1; }
async function secretary() { const key = await read('secretary'); const id = toSafeInteger(await read('memberIdByKey', [key])); return { key, id, account: accounts[id - 1] }; }
async function drain(label, caller = accounts[0], maxSteps = toSafeInteger(process.env.ADVANCE_STEPS || 4)) {
  for (let calls = 0; calls < 512; ++calls) {
    const before = await read('maintenanceProgress');
    const row = await protocol(`${label}:advance-${calls + 1}`, caller, 'advance', [maxSteps]);
    const after = await read('maintenanceProgress');
    row.jobBefore = { kind: toSafeInteger(before[1]), phase: toSafeInteger(before[2]), cursor: String(before[3]), pending: toSafeInteger(before[4]), active: before[5] };
    row.jobAfter = { kind: toSafeInteger(after[1]), phase: toSafeInteger(after[2]), cursor: String(after[3]), pending: toSafeInteger(after[4]), active: after[5] };
    const pending = toSafeInteger(await read('pendingSteps'));
    const timePending = await read('pendingTime');
    if (pending === 0 && !timePending) return calls + 1;
  }
  throw new Error(`${label}: maintenance did not drain`);
}
async function pay(memberId, periodId, label = 'premium') {
  const account = accounts[memberId - 1];
  const quote = await read('premiumQuote', [memberId, periodId]);
  await approve(account, quote[2], `${label}:${memberId}:approve`);
  await protocol(`${label}:${memberId}`, account, 'payPremium', [periodId, quote[2], await nextNonce(memberId), false]);
  return quote;
}
async function payActive(periodId, label = 'premium') {
  for (let id = 1; id <= current.members; ++id) {
    const status = (await read('memberInfo', [id])).status;
    if ([2, 3, 4].includes(toSafeInteger(status))) await pay(id, periodId, label);
  }
}
async function deployComponents(label, constructorConfig) {
  const nonce = await publicClient.getTransactionCount({ address: deployer.address, blockTag: 'pending' });
  const tokenDecision = resolveTokenDeployment({ chainId: 31337, tokenAddress: process.env.TOKEN_ADDRESS || '0x0000000000000000000000000000000000000000', deployTestToken: process.env.DEPLOY_TEST_TOKEN === 'true' });
  const plan = buildDeploymentPlan({
    root: process.cwd(), deployer: deployer.address, deployerNonce: nonce,
    tokenAddress: tokenDecision.tokenAddress, chainId: 31337, deployTestToken: tokenDecision.deployTestToken,
    timeZone: constructorConfig.timeZone, communityId: constructorConfig.communityId, charterHash: constructorConfig.charterHash,
  });
  const tokenArtifact = artifact('out/DaiTestToken.sol/DaiTestToken.json');
  const factoryArtifact = artifact('out/Deploy.s.sol/DeployerFactory.json');
  const { tokenReceipt, records } = await deployProductionPlan({ plan, publicClient, wallet: walletFor(deployer), tokenArtifact, factoryArtifact, gasCap: CREATE_GAS });
  current.deploymentPlan = plan;
  current.tokenReceipt = tokenReceipt;
  current.productionRecords = records;
  const rows = tokenReceipt ? [tokenReceipt, ...records] : records;
  for (const row of rows) current.receipts.push({ ...row, phase: 'creation', scenario: label, expected: 'success' });
  current.deploymentSummary = { graphSha256: plan.graphSha256, tandaPayFactoryNonce: plan.tandaPayFactoryNonce, factoryNonceAfterDeployment: plan.factoryNonceAfterDeployment, testOnlyAdaptersExcluded: true };
  return { token: plan.token, factory: plan.factory, libraries: plan.libraries, community: plan.community };
}
function calendarConfig(count = 18, startYear = 2027, startMonth = 1, timeZone = process.env.TIME_ZONE || DEFAULT_COMMUNITY_FIXTURE.timeZone) {
  return generateCalendar(timeZone, startYear, startMonth, count);
}
function rosterConfig(members, groups, sizes = null) {
  const keys = accounts.slice(0, members).map((account) => account.address);
  const base = Math.floor(members / groups); const extra = members % groups;
  const memberGroups = []; const subgroupConfigs = [];
  let id = 1;
  for (let g = 1; g <= groups; ++g) {
    const size = sizes ? sizes[g - 1] : base + (g <= extra ? 1 : 0);
    subgroupConfigs.push({ leaderMemberId: id, metadataHash: keccak256(stringToHex(`group-${g}`)) });
    for (let j = 0; j < size; ++j) memberGroups.push(g);
    id += size;
  }
  const memberConfigs = keys.map((key, index) => ({ key, subgroupId: memberGroups[index], joiningPledgeHash: keccak256(stringToHex(`pledge-${index}`)) }));
  return { memberConfigs, subgroupConfigs, memberGroups };
}

function bootstrapPages(cfg) {
  const pages = [];
  const push = (section, records) => pages.push({ section, globalPageIndex: pages.length, records });
  const calComponents = [{ name: 'year', type: 'uint16' }, { name: 'month', type: 'uint8' }, { name: 'stage1Start', type: 'uint64' }, { name: 'start', type: 'uint64' }, { name: 'end', type: 'uint64' }, { name: 'stage3End', type: 'uint64' }];
  const groupComponents = [{ name: 'leaderMemberId', type: 'uint256' }, { name: 'metadataHash', type: 'bytes32' }];
  const memberComponents = [{ name: 'key', type: 'address' }, { name: 'subgroupId', type: 'uint256' }, { name: 'joiningPledgeHash', type: 'bytes32' }];
  for (let i = 0; i < cfg.calendar.length; i += 4) push(0, encodeAbiParameters([{ type: 'tuple[]', components: calComponents }], [cfg.calendar.slice(i, i + 4)]));
  for (let i = 0; i < cfg.subgroups.length; i += 4) push(1, encodeAbiParameters([{ type: 'tuple[]', components: groupComponents }], [cfg.subgroups.slice(i, i + 4)]));
  for (let i = 0; i < cfg.members.length; i += 4) push(2, encodeAbiParameters([{ type: 'tuple[]', components: memberComponents }], [cfg.members.slice(i, i + 4)]));
  for (let i = 0; i < cfg.successors.length; i += 8) push(3, encodeAbiParameters([{ type: 'uint256[]' }], [cfg.successors.slice(i, i + 8)]));
  return pages;
}
async function setupConfiguration(label, members, groups) {
  current = { label, members, groups, receipts: [], scenarios: {}, phase: 'setup', scenario: 'setup' };
  const exact44 = members === 44 && groups === 9;
  const exact70x17 = members === 70 && groups === 17;
  const workflow = exact44 ? 'bootstrap-44' : exact70x17 ? 'bootstrap-70x17' : null;
  let workflowConfig = null;
  let constructorConfig;
  if (workflow) {
    if (!workflowSpecs) throw new Error(`${workflow} requires GATE_MANIFEST with receiptWorkflowSpecs`);
    const spec = workflowSpecs[workflow];
    workflowConfig = buildWorkflowConfig({
      workflow, spec, accounts: accounts.slice(0, members), startYear: 2027, startMonth: 1, months: 24,
      capBaseDai: process.env.CAP_BASE_DAI, capCoverageDai: process.env.CAP_COVERAGE_DAI,
    });
    constructorConfig = workflowConfig.constructorConfig;
    current.workflow = workflow;
    current.workflowSpec = spec;
  } else {
    constructorConfig = {
      timeZone: process.env.TIME_ZONE || DEFAULT_COMMUNITY_FIXTURE.timeZone,
      communityId: process.env.COMMUNITY_ID || '0x' + '11'.repeat(32),
      charterHash: process.env.CHARTER_HASH || '0x' + '22'.repeat(32),
    };
  }
  const deployed = await deployComponents(label, constructorConfig);
  Object.assign(current, deployed);
  report.configurations.push(current);
  const refundCalendar = selectedScenarios.includes('refunddefection');
  const claimCure = selectedScenarios.includes('claimcure');
  const calendar = workflowConfig?.cfg.calendar || calendarConfig(refundCalendar ? 18 : 24, 2027, refundCalendar ? 3 : 1, constructorConfig.timeZone);
  let cfg;
  if (workflowConfig) {
    cfg = workflowConfig.cfg;
    current.memberGroups = cfg.members.map(member => member.subgroupId);
    current.expectedAmounts = workflowConfig.expected;
  } else {
    const sizes = exact44 ? [4,4,4,4,5,5,5,6,7] : exact70x17 ? [...Array(15).fill(4),5,5] : null;
    const { memberConfigs, subgroupConfigs, memberGroups } = rosterConfig(members, groups, sizes);
    current.memberGroups = memberGroups;
    const initialCR = exact44 ? 1_760n * 10n ** 18n : exact70x17 ? BigInt(process.env.CAP_COVERAGE_DAI) * 10n ** 18n : claimCure ? 7_000n * 10n ** 18n : 1_200n * 10n ** 18n;
    cfg = {
      charterHash: constructorConfig.charterHash, timeZone: constructorConfig.timeZone, initialCR,
      secretary: accounts[0].address, advocate: accounts[0].address, successors: [2, 3],
      members: memberConfigs, subgroups: subgroupConfigs, calendar,
      initialMonthIndex: calendar[0].year * 12 + calendar[0].month - 1,
      timeZoneRule: calendarRuleForTimeZone(constructorConfig.timeZone),
    };
  }
  current.calendar = calendar;
  current.initialId = cfg.initialMonthIndex + 1;
  await setTime(calendar[0].start + 10 * 86400);
  const digest = await read('computeBootstrapDigest', [cfg]);
  await protocol('beginBootstrap', deployer, 'beginBootstrap', [cfg, digest]);
  const pages = workflow ? workflowPages(cfg, digest) : bootstrapPages(cfg);
  const pageV1 = keccak256(stringToHex('TANDAPAY_BOOTSTRAP_PAGE_V1'));
  const sectionStarts = [0, Math.ceil(cfg.calendar.length / 4), Math.ceil(cfg.calendar.length / 4) + Math.ceil(cfg.subgroups.length / 4), Math.ceil(cfg.calendar.length / 4) + Math.ceil(cfg.subgroups.length / 4) + Math.ceil(cfg.members.length / 4)];
  const sectionSizes = [4, 4, 4, 8];
  const sectionCounts = [cfg.calendar.length, cfg.subgroups.length, cfg.members.length, cfg.successors.length];
  for (const page of pages) {
    const section = page.section; const localIndex = page.globalPageIndex - sectionStarts[section]; const first = localIndex * sectionSizes[section]; const count = Math.min(sectionSizes[section], sectionCounts[section] - first);
    const localHash = keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }, { type: 'uint8' }, { type: 'uint32' }, { type: 'uint32' }, { type: 'uint32' }, { type: 'bytes32' }], [pageV1, digest, section, page.globalPageIndex, first, count, keccak256(page.records)]));
    const chainHash = await read('bootstrapPageHash', [page.globalPageIndex]);
    if (localHash !== chainHash) throw new Error(`Bootstrap page ${page.globalPageIndex} hash mismatch`);
  }
  for (let i = 0; i < pages.length; i += 3) await protocol(`applyBootstrapPages:${i}`, accounts[0], 'applyBootstrapPages', [digest, pages.slice(i, i + 3)]);
  await protocol('activateBootstrap', accounts[0], 'activateBootstrap', [digest]);
  if (workflow) {
    const [original, savings, first, base, period, coverage] = await Promise.all([
      read('originalPremium'), read('savingsTarget'), read('firstInitPayment'),
      read('basePremiumFor', [current.initialId + 1]), read('periodInfo', [current.initialId]), read('coverageRequirement'),
    ]);
    const expected = current.expectedAmounts;
    if (BigInt(original) !== expected.base || BigInt(base) !== expected.base || BigInt(savings) !== expected.savings || BigInt(first) !== expected.first || BigInt(coverage) !== expected.initialCR || !period.savingsOnly) throw new Error(`${label}: fixture amounts/savings separation mismatch`);
  }
  if (bootstrapOnly) {
    if (!workflow) throw new Error('BOOTSTRAP_ONLY supports only bootstrap-44 and bootstrap-70x17');
    const [genesis, checkpointBlock] = await Promise.all([
      publicClient.getBlock({ blockNumber: 0n }),
      publicClient.getBlock({ blockTag: 'latest' }),
    ]);
    const bootstrapRecords = current.receipts.filter(row => row.phase === 'setup' && ['beginBootstrap', 'applyBootstrapPages', 'activateBootstrap'].includes(row.functionName));
    const evidence = buildBootstrapEvidence({
      root: process.cwd(), workflow, spec: current.workflowSpec, plan: current.deploymentPlan,
      tokenReceipt: current.tokenReceipt, productionRecords: current.productionRecords, bootstrapRecords,
      chainId: 31337, genesisHash: genesis.hash, blockGasLimit: checkpointBlock.gasLimit,
      checkpoint: { blockNumber: checkpointBlock.number, blockHash: checkpointBlock.hash },
      runId: process.env.INSTANCE_RUN_ID || `run-${Date.now()}-${workflow}`,
      evidenceMode: process.env.EVIDENCE_MODE || 'ACTUAL_RPC_RECEIPTS',
    });
    const evidenceFile = process.env.BOOTSTRAP_OUTPUT || path.resolve(`evidence/bootstrap-${workflow}.json`);
    writeBootstrapEvidence(evidenceFile, evidence);
    current.bootstrapEvidence = evidence;
    current.bootstrapEvidenceFile = evidenceFile;
    current.creationTotalGas = sumGas(current.receipts.filter(row => row.phase === 'creation'), `${label} creation gas`);
    current.setupTotalGas = sumGas(current.receipts.filter(row => row.phase === 'setup'), `${label} setup gas`);
    return current;
  }
  for (let id = 1; id <= members; ++id) await send(`mint:${id}`, deployer, current.token, tokenAbi, 'mint', [accounts[id - 1].address, 1_000_000n * 10n ** 18n]);
  const initAmount = await read('firstInitPayment');
  for (let id = 1; id <= members; ++id) {
    await approve(accounts[id - 1], initAmount, `init:${id}:approve`);
    await protocol(`init:${id}`, accounts[id - 1], 'payPremium', [current.initialId, initAmount, 1, false]);
  }
  const audit = await read('auditLedger');
  if (!audit[0]) throw new Error(`${label}: setup audit failed`);
  current.baselineSnapshot = await snapshot();
  current.creationTotalGas = sumGas(current.receipts.filter((row) => row.phase === 'creation'), `${label} creation gas`);
  current.setupTotalGas = sumGas(current.receipts.filter((row) => row.phase === 'setup'), `${label} setup gas`);
  return current;
}

async function beginScenario(name) {
  await revertSnapshot(current.baselineSnapshot);
  current.baselineSnapshot = await snapshot();
  current.phase = 'workload'; current.scenario = name; current.scenarioStart = current.receipts.length;
  current.scenarios[name] = { advances: 0, maxGasUsed: 0, failures: [] };
}
async function noteAdvance(count) { current.scenarios[current.scenario].advances += count; }
async function endScenario(name, extra = {}) {
  const rows = current.receipts.slice(current.scenarioStart);
  const summary = current.scenarios[name];
  summary.transactions = rows.length;
  summary.totalGasUsed = rows.reduce((sum, row) => sum + toSafeInteger(row.gasUsed || 0), 0);
  summary.maxGasUsed = rows.reduce((max, row) => Math.max(max, toSafeInteger(row.gasUsed || 0)), 0);
  summary.maintenanceCalls = rows.filter((row) => row.functionName === 'advance').length;
  summary.maintenanceGasUsed = rows.filter((row) => row.functionName === 'advance').reduce((sum, row) => sum + toSafeInteger(row.gasUsed || 0), 0);
  let consecutive = 0; summary.maxConsecutiveMaintenanceCalls = 0;
  for (const row of rows) { if (row.functionName === 'advance') { ++consecutive; summary.maxConsecutiveMaintenanceCalls = Math.max(summary.maxConsecutiveMaintenanceCalls, consecutive); } else consecutive = 0; }
  summary.payers = [...new Set(rows.map((row) => row.payer).filter(Boolean))];
  summary.failures = rows.filter((row) => row.status !== 'success').map((row) => ({ label: row.label, status: row.status, expected: row.expected, gasUsed: row.gasUsed }));
  summary.audit = (await read('auditLedger'))[0];
  summary.baseState = toSafeInteger(await read('baseState'));
  summary.currentPeriodId = toSafeInteger(await read('currentPeriodId'));
  summary.lastMonthPeriodId = toSafeInteger(await read('lastMonthPeriodId'));
  summary.overlay = toSafeInteger(await read('overlay'));
  summary.shortfallCount = toSafeInteger(await read('shortfallCount'));
  Object.assign(summary, extra);
  if (!summary.audit) throw new Error(`${current.label}/${name}: audit failed`);
  return summary;
}
async function fileClaims(periodId, demand) {
  const ids = [];
  const period = await read('periodInfo', [periodId]);
  const month = await read('monthConfig', [period.monthIndex]);
  await setTime(toSafeInteger(month[1]) + 86400);
  for (let i = 0; i < demand; ++i) {
    const memberId = i + 1;
    const claimId = toSafeInteger(await read('nextClaimId'));
    const input = { incidentPeriodId: periodId, incidentAt: month[1], coClaimants: [], evidenceHash: keccak256(stringToHex(`evidence-${current.label}-${current.scenario}-${claimId}`)), evidenceVersion: 1, filingHash: keccak256(stringToHex(`filing-${current.label}-${current.scenario}-${claimId}`)), nonce: await nextNonce(memberId) };
    await protocol(`fileClaim:${claimId}`, accounts[memberId - 1], 'fileClaimCommitment', [input]);
    ids.push(claimId);
  }
  return ids;
}
async function whitelistClaims(claimIds) {
  const sec = await secretary();
  for (let i = 0; i < claimIds.length; ++i) {
    const claimId = claimIds[i];
    const metadata = await read('claimMetadata', [claimId]);
    const expected = i < 3 ? 'success' : 'reverted';
    await protocol(`whitelist:${claimId}`, sec.account, 'whitelistClaim', [claimId, metadata.currentVersion, metadata.currentEvidenceHash, keccak256(stringToHex(`review-${claimId}`)), keccak256(stringToHex(`writeup-${claimId}`)), keccak256(stringToHex(`leader-${claimId}`)), await nextNonce(sec.id), 2_000_000_000], { expected });
  }
}
async function injectOpenShortfalls(label = 'inject') {
  const sec = await secretary();
  const count = toSafeInteger(await read('shortfallCount'));
  for (let id = 1; id <= count; ++id) {
    const shortfall = await read('shortfallInfo', [id]);
    if (shortfall.open && shortfall.residual > 0n) {
      await approve(sec.account, shortfall.residual, `${label}:${id}:approve`);
      await protocol(`${label}:${id}`, sec.account, 'injectShortfall', [id, shortfall.residual, await nextNonce(sec.id)]);
    }
  }
}
async function prepareClaimPeriod(monthIndex, filingDemand, closeStage3 = true) {
  const periodId = current.initialId + monthIndex;
  const nextPeriodId = periodId + 1;
  await setTime(current.calendar[monthIndex].start - 2 * 86400);
  noteAdvance(await drain(`${current.scenario}:pre-pay-${monthIndex}`));
  for (let id = 1; id <= current.members; ++id) await pay(id, periodId, `pay-${monthIndex}`);
  await setTime(current.calendar[monthIndex].start); noteAdvance(await drain(`${current.scenario}:open-${monthIndex}`));
  const claimIds = await fileClaims(periodId, filingDemand);
  await whitelistClaims(claimIds);
  await setTime(current.calendar[monthIndex + 1].start - 2 * 86400); noteAdvance(await drain(`${current.scenario}:next-pre-pay-${monthIndex}`));
  for (let id = 1; id <= current.members; ++id) await pay(id, nextPeriodId, `pay-${monthIndex + 1}`);
  await setTime(current.calendar[monthIndex + 1].start); noteAdvance(await drain(`${current.scenario}:next-open-${monthIndex}`));
  if (closeStage3) { await setTime(current.calendar[monthIndex].stage3End); noteAdvance(await drain(`${current.scenario}:stage3-${monthIndex}`)); }
  return { periodId, nextPeriodId, claimIds };
}
function spreadDefectIndices(count) {
  const byGroup = Array.from({ length: current.groups + 1 }, () => []);
  current.memberGroups.forEach((group, index) => byGroup[group].push(index + 1));
  const selected = [];
  for (let i = 0; selected.length < count; ++i) {
    const group = (i % current.groups) + 1;
    const members = byGroup[group];
    const candidate = members[members.length - 1 - Math.floor(i / current.groups)];
    if (candidate && candidate !== 1 && !selected.includes(candidate)) selected.push(candidate);
  }
  return selected.slice(0, count);
}

async function scenarioSteady() {
  const name = 'steady'; await beginScenario(name);
  for (let month = 1; month <= 2; ++month) {
    await setTime(current.calendar[month].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-${month}`));
    for (let id = 1; id <= current.members; ++id) await pay(id, current.initialId + month, `steady-${month}`);
    await setTime(current.calendar[month].start); noteAdvance(await drain(`${name}:open-${month}`));
  }
  await setTime(current.calendar[1].stage3End); noteAdvance(await drain(`${name}:stage3-1`));
  return endScenario(name);
}
async function scenarioClaimCure() {
  const name = 'claim-cure-combined'; await beginScenario(name);
  const { periodId, nextPeriodId, claimIds } = await prepareClaimPeriod(1, 1, false);
  await setTime(current.calendar[2].start + 86400);
  const memberId = 18; const account = accounts[memberId - 1];
  const member = await read('memberInfo', [memberId]);
  const oldContribution = await read('contribution', [periodId, memberId]);
  const nextContribution = await read('contribution', [nextPeriodId, memberId]);
  const expectedPush = member.savings + oldContribution.base + nextContribution.base;
  const defectorWalletBefore = await tokenBalance(account.address);
  const defectReceipt = await protocol('defect-with-own-funds', account, 'defect', [periodId, claimIds, await nextNonce(memberId)]);
  const defectorWalletAfter = await tokenBalance(account.address);
  const defectorPaid = defectorWalletAfter - defectorWalletBefore;
  if (defectorPaid !== expectedPush) throw new Error(`${name}: defector wallet ${defectorPaid} != ${expectedPush}`);
  await setTime(current.calendar[1].stage3End); noteAdvance(await drain(`${name}:stage3`));
  const claimPeriod = await read('periodInfo', [periodId]);
  const nextPeriod = await read('periodInfo', [nextPeriodId]);
  const accountingBefore = await read('accounting');
  const awardBefore = await read('claimantAward', [periodId, 1]);
  const cr = await read('coverageRequirement');
  const expectedBase = cr / BigInt(current.members);
  if (!claimPeriod.claimSettled || claimPeriod.claimReserved !== expectedBase || claimPeriod.balance !== 0n || nextPeriod.balance !== cr || accountingBefore[3] !== 0n || accountingBefore[4] !== cr || awardBefore[0] !== cr || awardBefore[1] !== 0n) {
    throw new Error(`${name}: pre-payout ledger mismatch ${JSON.stringify({claimPeriod,nextPeriod,accountingBefore,awardBefore,cr})}`);
  }
  const shortfall = await read('shortfallInfo', [1]);
  if (shortfall.amount !== expectedBase || shortfall.residual !== 0n) throw new Error(`${name}: claim cure mismatch`);
  const claimantWalletBefore = await tokenBalance(accounts[0].address);
  const payoutReceipt = await protocol('claimant-wallet-payout', accounts[0], 'claimPayout', [periodId]);
  const claimantWalletAfter = await tokenBalance(accounts[0].address);
  const claimantPaid = claimantWalletAfter - claimantWalletBefore;
  const accountingAfter = await read('accounting');
  const awardAfter = await read('claimantAward', [periodId, 1]);
  if (claimantPaid !== cr || accountingAfter[3] !== 0n || accountingAfter[4] !== 0n || awardAfter[1] !== cr) throw new Error(`${name}: payout ledger mismatch`);
  await setTime(current.calendar[3].start - 2 * 86400); noteAdvance(await drain(`${name}:onward-pre`));
  await pay(1, nextPeriodId + 1, `${name}:onward`);
  return endScenario(name, {
    memberId, expectedPush: String(expectedPush), expectedPushDai: dai(expectedPush), actualPush: String(defectorPaid), actualPushDai: dai(defectorPaid),
    claimCure: String(expectedBase), claimCureDai: dai(expectedBase), unpaidLiabilityBefore: String(accountingBefore[4]), refundLiabilitiesBefore: String(accountingBefore[3]),
    claimantPaid: String(claimantPaid), claimantPaidDai: dai(claimantPaid), unpaidLiabilityAfter: String(accountingAfter[4]), refundLiabilitiesAfter: String(accountingAfter[3]),
    defectGasLimit: defectReceipt.gasLimit, defectGasUsed: defectReceipt.gasUsed, payoutGasLimit: payoutReceipt.gasLimit, payoutGasUsed: payoutReceipt.gasUsed,
    onwardPremiumPaid: true, oneMaintenanceStepPerAdvance: toSafeInteger(process.env.ADVANCE_STEPS || 4) === 1,
  });
}

async function scenarioClaimants() {
  const name = 'claimants-1-3'; await beginScenario(name);
  const demand = Math.max(4, Math.ceil(current.members / 3));
  const { periodId, claimIds } = await prepareClaimPeriod(1, demand);
  for (const claimId of claimIds.slice(0, 3)) await protocol(`claimPayout:${claimId}`, accounts[claimId - 1], 'claimPayout', [periodId]);
  return endScenario(name, { filingDemand: demand, whitelisted: 3, fourthUniqueExpectedRevert: demand > 3 });
}
async function scenarioDefections() {
  const name = 'defections-1-4'; await beginScenario(name);
  const { periodId, nextPeriodId, claimIds } = await prepareClaimPeriod(1, 1, false);
  await setTime(current.calendar[2].start + 86400);
  const count = Math.floor(current.members / 4);
  const indices = spreadDefectIndices(count);
  for (const memberId of indices) await protocol(`defect:${memberId}`, accounts[memberId - 1], 'defect', [periodId, claimIds, await nextNonce(memberId)]);
  const duplicate = indices[0];
  await protocol(`defect-duplicate:${duplicate}`, accounts[duplicate - 1], 'defect', [periodId, claimIds, await nextNonce(duplicate)], { expected: 'reverted' });
  await setTime(current.calendar[1].stage3End); noteAdvance(await drain(`${name}:stage3`));
  return endScenario(name, { intendedDefections: count, actualDefections: indices.length, nextPeriodId });
}
async function scenarioUnpaidCure() {
  const name = 'unpaid-cure'; await beginScenario(name);
  const periodId = current.initialId + 1;
  const unpaid = spreadDefectIndices(Math.floor(current.members / 4));
  await setTime(current.calendar[1].start - 2 * 86400); noteAdvance(await drain(`${name}:pre`));
  for (let id = 1; id <= current.members; ++id) if (!unpaid.includes(id)) await pay(id, periodId, name);
  await setTime(current.calendar[1].start); noteAdvance(await drain(`${name}:close`));
  if (toSafeInteger(await read('baseState')) !== 4) await injectOpenShortfalls(`${name}:inject`);
  await setTime(current.calendar[1].start + 2 * 86400); noteAdvance(await drain(`${name}:post-cure`));
  return endScenario(name, { unpaid });
}
async function scenarioFractureRecovery() {
  const name = 'fracture-recovery'; await beginScenario(name);
  const { periodId, claimIds } = await prepareClaimPeriod(1, 1, false);
  await setTime(current.calendar[2].start + 86400);
  const count = Math.ceil(current.members * 0.12);
  const indices = spreadDefectIndices(count);
  for (const memberId of indices) await protocol(`fracture-defect:${memberId}`, accounts[memberId - 1], 'defect', [periodId, claimIds, await nextNonce(memberId)]);
  await setTime(current.calendar[1].stage3End); noteAdvance(await drain(`${name}:stage3`));
  let processed = 0;
  for (let month = 3; month <= 6 && toSafeInteger(await read('baseState')) === 3; ++month) {
    await setTime(current.calendar[month].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-${month}`));
    await payActive(current.initialId + month, `${name}-${month}`);
    await setTime(current.calendar[month].start); noteAdvance(await drain(`${name}:open-${month}`));
    await setTime(current.calendar[month].stage3End); noteAdvance(await drain(`${name}:close-${month}`));
    ++processed;
  }
  if (toSafeInteger(await read('baseState')) === 3 && toSafeInteger(await read('stablePeriodCount')) >= 3) {
    const stablePeriodId = toSafeInteger(await read('lastMonthPeriodId'));
    await protocol('recoverFracture', accounts[0], 'recoverFracture', [stablePeriodId]);
  }
  return endScenario(name, { intendedDefections: count, actualDefections: indices.length, recoveryMonthsProcessed: processed });
}

async function scenarioCrDecrease() {
  const name = 'cr-decrease'; await beginScenario(name);
  const periodId = current.initialId + 1;
  await setTime(current.calendar[1].start - 2 * 86400); noteAdvance(await drain(`${name}:pre`));
  for (let id = 1; id <= current.members; ++id) await pay(id, periodId, `${name}-1`);
  await setTime(current.calendar[1].start); noteAdvance(await drain(`${name}:open`));
  const oldCR = await read('coverageRequirement');
  const newCR = (oldCR * 3n) / 4n;
  const sec = await secretary();
  await setTime(current.calendar[1].start + 16 * 86400);
  noteAdvance(await drain(`${name}:pre-schedule`));
  await protocol('scheduleCRChange', sec.account, 'scheduleCRChange', [newCR, await nextNonce(sec.id)]);
  await setTime(current.calendar[2].start - 2 * 86400); noteAdvance(await drain(`${name}:effective`));
  const effectiveCR = (await read('periodInfo', [current.initialId + 2])).cr;
  for (let id = 1; id <= current.members; ++id) await pay(id, current.initialId + 2, `${name}-2`);
  await setTime(current.calendar[2].start); noteAdvance(await drain(`${name}:open-2`));
  return endScenario(name, { oldCR: String(oldCR), newCR: String(newCR), effectiveCR: String(effectiveCR) });
}
async function scenarioIdentityClaims() {
    const name = 'identity-claims'; await beginScenario(name);
    const periodId = current.initialId + 1;
    await setTime(current.calendar[1].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-pay`));
    for (let id = 1; id <= current.members; ++id) await pay(id, periodId, `${name}-pay`);
    await setTime(current.calendar[1].start); noteAdvance(await drain(`${name}:open`));
    const claimIds = await fileClaims(periodId, 1);
    const duplicateInput = { incidentPeriodId: periodId, incidentAt: current.calendar[1].start, coClaimants: [], evidenceHash: keccak256(stringToHex(`duplicate-${current.label}`)), evidenceVersion: 1, filingHash: keccak256(stringToHex(`duplicate-f-${current.label}`)), nonce: await nextNonce(1) };
    await protocol('duplicate-filing', accounts[0], 'fileClaimCommitment', [duplicateInput], { expected: 'reverted' });
    const before = await read('claimMetadata', [claimIds[0]]);
    await setTime(current.calendar[1].start + 15 * 86400); noteAdvance(await drain(`${name}:day15`));
    const after = await read('claimMetadata', [claimIds[0]]);
    if (toSafeInteger(before.fundingPeriodId) !== periodId || toSafeInteger(after.fundingPeriodId) !== periodId + 1) throw new Error(`${name}: rollover metadata mismatch`);
    return endScenario(name, { claimId: claimIds[0], fundingBefore: toSafeInteger(before.fundingPeriodId), fundingAfter: toSafeInteger(after.fundingPeriodId), duplicateRejected: true });
}

async function tokenBalance(address) {
  const tokenArtifact = artifact('out/DaiTestToken.sol/DaiTestToken.json');
  return publicClient.readContract({ address: current.token, abi: tokenArtifact.abi, functionName: 'balanceOf', args: [address] });
}
async function scenarioRefundSweep70() {
  const name = 'refund-sweep-70'; await beginScenario(name);
  const february = current.initialId + 1; const march = current.initialId + 2;
  await setTime(current.calendar[1].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-feb`));
  for (let id = 1; id <= current.members; ++id) await pay(id, february, `${name}-feb`);
  await setTime(current.calendar[1].start); noteAdvance(await drain(`${name}:open-feb`));
  await setTime(current.calendar[2].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-mar`));
  for (let id = 1; id <= current.members; ++id) await pay(id, march, `${name}-mar`);
  await setTime(current.calendar[2].start); noteAdvance(await drain(`${name}:open-mar`));
  await setTime(current.calendar[2].start + 3 * 86400); noteAdvance(await drain(`${name}:close-feb`));
  const count = toSafeInteger(await read('refundCount')); if (count !== current.members) throw new Error(`${name}: expected ${current.members} refund records, got ${count}`);
  const walletsBefore = await Promise.all(accounts.slice(0, current.members).map(account => tokenBalance(account.address)));
  const pages = [];
  for (let page = 0; page < 10; ++page) {
    const progress = await read('refundSweepProgress');
    if (!progress[1] && !progress[2]) break;
    pages.push(await protocol(`${name}:sweep-${page + 1}`, outsider, 'sweepRefunds', [], { gas: POST_GAS }));
  }
  const walletsAfter = await Promise.all(accounts.slice(0, current.members).map(account => tokenBalance(account.address)));
  const walletDelta = walletsAfter.reduce((sum, value, i) => sum + value - walletsBefore[i], 0n);
  const remaining = await read('availableRefund', [1]); const audit = await read('auditLedger');
  if (walletDelta <= 0n || remaining !== 0n || !audit[0]) throw new Error(`${name}: wallet/remaining/audit mismatch`);
  return endScenario(name, { refundRecords: count, sweepPages: pages.length, walletPaid: String(walletDelta), walletPaidDai: dai(walletDelta), remainingRefund: String(remaining), pageGas: pages.map(row => ({ gasLimit: row.gasLimit, gasUsed: row.gasUsed })) });
}
async function scenarioPaidInvalid70() {
  const name = 'paid-invalid-70'; await beginScenario(name);
  const periodId = current.initialId + 1;
  await setTime(current.calendar[1].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-pay`));
  for (let id = 1; id <= current.members; ++id) if (id !== 4 && id !== 5) await pay(id, periodId, `${name}-pay`);
  const member = await read('memberInfo', [1]); const contributionBefore = await read('contribution', [periodId, 1]); const walletBefore = await tokenBalance(accounts[0].address);
  await setTime(current.calendar[1].start); noteAdvance(await drain(`${name}:classify`));
  const walletAfter = await tokenBalance(accounts[0].address); const savingsAfter = await read('memberInfo', [1]);
  const paid = walletAfter - walletBefore;
  if (paid !== contributionBefore.base || paid <= 0n) throw new Error(`${name}: paid-invalid wallet return missing`);
  if (toSafeInteger(savingsAfter.status) !== 4 || savingsAfter.savings !== member.savings) throw new Error(`${name}: paid-invalid status/savings mismatch`);
  const audit = await read('auditLedger'); if (!audit[0]) throw new Error(`${name}: audit failed`);
  return endScenario(name, { memberId: 1, walletPaid: String(paid), walletPaidDai: dai(paid), savingsBefore: String(member.savings), savingsAfter: String(savingsAfter.savings), status: toSafeInteger(savingsAfter.status) });
}

async function scenarioFractureQueue70() {
  const name = 'fracture-queue-70'; await beginScenario(name);
  const { periodId, nextPeriodId, claimIds } = await prepareClaimPeriod(1, 1, false);
  await setTime(current.calendar[2].start + 86400);
  const defectors = spreadDefectIndices(9); const skipped = new Set(defectors);
  for (const memberId of defectors) await protocol(`${name}:defect-${memberId}`, accounts[memberId - 1], 'defect', [periodId, claimIds, await nextNonce(memberId)]);
  await setTime(current.calendar[2].start + 3 * 86400); noteAdvance(await drain(`${name}:close-f1`));
  if (toSafeInteger(await read('baseState')) !== 3) throw new Error(`${name}: F1 did not fracture`);
  let cohortId = 0; let cohortAmount = 0n; let maturity = 0n; let walletBefore = 0n;
  for (let month = 3; month <= 5; ++month) {
    await setTime(current.calendar[month].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-${month}`));
    for (let id = 1; id <= current.members; ++id) if (!skipped.has(id)) await pay(id, current.initialId + month, `${name}-${month}`);
    await setTime(current.calendar[month].start); noteAdvance(await drain(`${name}:open-${month}`));
    await setTime(current.calendar[month].start + 3 * 86400); noteAdvance(await drain(`${name}:close-${month}`));
    if (month === 3) {
      noteAdvance(await drain(`${name}:materialize-f2`));
      const count = toSafeInteger(await read('refundCount'));
      for (let id = 1; id <= count; ++id) {
        const refund = await read('refundInfo', [id]);
        if (toSafeInteger(refund.memberId) === 2 && toSafeInteger(refund.sourcePeriodId) === nextPeriodId) { cohortId = id; cohortAmount = refund.amount; maturity = refund.eligibleAt; break; }
      }
      if (!cohortId || toSafeInteger((await read('refundInfo', [cohortId])).status) !== 2) throw new Error(`${name}: F2 cohort not queued (count=${count}, source=${nextPeriodId}, id=${cohortId}, status=${cohortId ? (await read('refundInfo', [cohortId])).status : 'missing'})`);
      walletBefore = await tokenBalance(accounts[1].address);
    }
  }
  await setTime(current.calendar[6].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-f5-current`));
  for (let id = 1; id <= current.members; ++id) if (!skipped.has(id)) await pay(id, current.initialId + 6, `${name}-f5-current`);
  await setTime(current.calendar[6].start); noteAdvance(await drain(`${name}:open-f5-current`));
  await setTime(maturity - 2n);
  await protocol(`${name}:premature-sweep`, outsider, 'sweepRefunds', [], { gas: POST_GAS });
  if (toSafeInteger((await read('refundInfo', [cohortId])).status) !== 2) throw new Error(`${name}: cohort paid before C(k+3)`);
  const awardBefore = await read('claimantAward', [periodId, 1]);
  await setTime(maturity); noteAdvance(await drain(`${name}:maturity-recovery`));
  const walletAfter = await tokenBalance(accounts[1].address); const awardAfter = await read('claimantAward', [periodId, 1]);
  const state = toSafeInteger(await read('baseState')); const audit = await read('auditLedger');
  if (state !== 2 || walletAfter <= walletBefore || awardAfter[1] !== awardBefore[1] || !audit[0]) throw new Error(`${name}: recovery/payout/award/audit mismatch`);
  return endScenario(name, { defectors, cohortId, cohortAmount: String(cohortAmount), cohortAmountDai: dai(cohortAmount), maturity: String(maturity), walletPaid: String(walletAfter - walletBefore), walletPaidDai: dai(walletAfter - walletBefore), claimantAwardPaidBefore: String(awardBefore[1]), claimantAwardPaidAfter: String(awardAfter[1]), baseState: state });
}

async function scenarioRefundDefection() {
    const name = 'refund-defection'; await beginScenario(name);
    const periodId = current.initialId + 1;
    await setTime(current.calendar[1].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-april`));
    for (let id = 1; id <= current.members; ++id) await pay(id, periodId, `${name}-april`);
    await setTime(current.calendar[1].start); noteAdvance(await drain(`${name}:open-april`));
    await setTime(current.calendar[1].start + 16 * 86400);
    noteAdvance(await drain(`${name}:pre-schedule`));
    const oldCR = await read('coverageRequirement');
    const newCR = oldCR / 2n;
    const sec = await secretary();
    await protocol('scheduleCRChange', sec.account, 'scheduleCRChange', [newCR, await nextNonce(sec.id)]);
    await setTime(current.calendar[2].start - 2 * 86400); noteAdvance(await drain(`${name}:effective`));
    for (let id = 1; id <= current.members; ++id) await pay(id, periodId + 1, `${name}-may`);
    await setTime(current.calendar[2].start); noteAdvance(await drain(`${name}:open-may`));
    const claimPeriodId = periodId + 1;
    const claimIds = await fileClaims(claimPeriodId, 1); await whitelistClaims(claimIds);
    await setTime(current.calendar[3].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-june`));
    for (let id = 1; id <= current.members; ++id) await pay(id, periodId + 2, `${name}-june`);
    await setTime(current.calendar[3].start); noteAdvance(await drain(`${name}:open-june`));
    await setTime(current.calendar[3].start + 86400);
    const memberId = 2; const account = accounts[memberId - 1];
    const creditBefore = await read('availableRefund', [memberId]);
    if (current.members === 12 && creditBefore !== 50_000_000_000_000_000_000n) throw new Error(`${name}: expected 50-unit refund credit, got ${creditBefore}`);
    const member = await read('memberInfo', [memberId]);
    const oldContribution = await read('contribution', [claimPeriodId, memberId]);
    const nextContribution = await read('contribution', [claimPeriodId + 1, memberId]);
    const expected = member.savings + oldContribution.base + nextContribution.base + creditBefore;
    if (current.members === 12 && expected !== 270_000_000_000_000_000_000n) throw new Error(`${name}: expected 270-unit payout, got ${expected}`);
    const walletBefore = await publicClient.getBalance({ address: account.address });
    const tokenArtifact = artifact('out/DaiTestToken.sol/DaiTestToken.json');
    const tokenBalanceBefore = await publicClient.readContract({ address: current.token, abi: tokenArtifact.abi, functionName: 'balanceOf', args: [account.address] });
    const receipt = await protocol('defect-with-aggregate-refund', account, 'defect', [claimPeriodId, claimIds, await nextNonce(memberId)], { gas: POST_GAS });
    const tokenBalanceAfter = await publicClient.readContract({ address: current.token, abi: tokenArtifact.abi, functionName: 'balanceOf', args: [account.address] });
    const paid = tokenBalanceAfter - tokenBalanceBefore;
    const creditAfter = await read('availableRefund', [memberId]);
    const auditAfter = await read('auditLedger');
    if (paid !== expected || creditAfter !== 0n || !auditAfter[0]) throw new Error(`${name}: payout/credit/audit mismatch`);
    return endScenario(name, { memberId, expectedPush: String(expected), expectedPushDai: dai(expected), actualPush: String(paid), actualPushDai: dai(paid), refundCreditBefore: String(creditBefore), refundCreditBeforeDai: dai(creditBefore), refundCreditAfter: String(creditAfter), submittedGasLimit: receipt.gasLimit, actualGasUsed: receipt.gasUsed, transactionHash: receipt.hash, nativeWalletBefore: String(walletBefore), nativeWalletAfter: String(await publicClient.getBalance({ address: account.address })) });
}

async function scenarioDepletedSavings() {
  const name = 'depleted-savings'; await beginScenario(name);
  const unpaid = spreadDefectIndices(Math.max(1, Math.floor(current.members / 4)));
  for (let month = 1; month <= 3; ++month) {
    await setTime(current.calendar[month].start - 2 * 86400); noteAdvance(await drain(`${name}:pre-${month}`));
    for (let id = 1; id <= current.members; ++id) if (!unpaid.includes(id)) await pay(id, current.initialId + month, `${name}-${month}`);
    await setTime(current.calendar[month].start); noteAdvance(await drain(`${name}:close-${month}`));
    if (toSafeInteger(await read('baseState')) === 4) break;
    await injectOpenShortfalls(`${name}:inject-${month}`);
  }
  const savings = [];
  for (let id = 1; id <= current.members; ++id) savings.push(String((await read('memberInfo', [id])).savings));
  const topUps = [];
  if (toSafeInteger(await read('baseState')) !== 4) {
    const month = 4; const periodId = current.initialId + month;
    await setTime(current.calendar[month].start - 2 * 86400); noteAdvance(await drain(`${name}:topup-pre`));
    for (let id = 1; id <= current.members; ++id) {
      const status = (await read('memberInfo', [id])).status;
      if ([2, 3, 4].includes(toSafeInteger(status))) topUps.push(String((await pay(id, periodId, `${name}-topup`))[1]));
    }
  }
  return endScenario(name, { unpaid, savings, topUps });
}
async function scenarioLongIdle() {
  const name = 'long-idle'; await beginScenario(name);
  let timelyMonths = 0;
  for (let month = 1; month <= 13; ++month) {
    await setTime(current.calendar[month].start); noteAdvance(await drain(`${name}:timely-${month}`));
    await setTime(current.calendar[month].stage3End); noteAdvance(await drain(`${name}:timely-close-${month}`));
    ++timelyMonths;
    if (toSafeInteger(await read('baseState')) === 4 && toSafeInteger(await read('pendingSteps')) === 0) break;
  }
  const timelyState = toSafeInteger(await read('baseState'));
  const timely = await endScenario(name, { timelyState });
  await beginScenario('long-idle-delayed');
  await setTime(current.calendar[13].start + 10 * 86400); noteAdvance(await drain('long-idle-delayed:drain'));
  const periodId = current.initialId + 1;
  const amount = (await read('premiumQuote', [1, periodId]))[2];
  await protocol('long-idle-delayed:stale-premium', accounts[0], 'payPremium', [periodId, amount, 2, false], { expected: 'reverted' });
  const delayedState = toSafeInteger(await read('baseState'));
  await endScenario('long-idle-delayed', { delayedState });
  timely.delayedState = delayedState;
  return timely;
}
async function runConfiguration(label, members, groups, scenarios) {
  const workflow = members === 44 && groups === 9 ? 'bootstrap-44' : members === 70 && groups === 17 ? 'bootstrap-70x17' : null;
  let runAccounts = accounts;
  let runDeployer = deployer;
  let runOutsider = outsider;
  let prepared = null;
  let activationTime = null;
  let runId = null;
  if (bootstrapOnly) {
    const selection = prepareBootstrapWorkflowSelection({
      workflow, spec: workflowSpecs[workflow], mnemonicToAccount,
      env: { ...process.env, INSTANCE_RUN_ID: process.env.INSTANCE_RUN_ID || `run-${Date.now()}-${workflow}` }, selectedSizes,
    });
    runDeployer = selection.deployer;
    runAccounts = selection.accounts;
    runOutsider = selection.outsider;
    runId = selection.runId;
    prepared = selection.prepared;
    activationTime = selection.activationTime;
  } else if (workflow) {
    if (!workflowSpecs) throw new Error(`${workflow} requires GATE_MANIFEST with receiptWorkflowSpecs`);
    prepared = buildWorkflowConfig({
      workflow, spec: workflowSpecs[workflow], accounts: accounts.slice(0, members),
      capBaseDai: process.env.CAP_BASE_DAI, capCoverageDai: process.env.CAP_COVERAGE_DAI,
    });
  }
  if (!Number.isInteger(members) || members < 12 || members > 70 || !Number.isInteger(groups) || groups < 3 || groups > 17) throw new Error('Invalid roster dimensions');
  for (const scenario of scenarios) if (!scenarioMap[scenario]) throw new Error(`Unknown scenario ${scenario}`);
  if (await publicClient.getChainId() !== 31337) throw new Error('Workload chain ID must be 31337');
  const latest = await publicClient.getBlock({ blockTag: 'latest' });
  assertBlockGasLimit(latest, 'latest block', CREATE_GAS > POST_GAS ? CREATE_GAS : POST_GAS);
  for (let id = 0; id < members; ++id) await publicClient.request({ method: 'anvil_setBalance', params: [runAccounts[id].address, '0x3635c9adc5dea00000'] });
  await publicClient.request({ method: 'anvil_setBalance', params: [runDeployer.address, '0x3635c9adc5dea00000'] });
  await publicClient.request({ method: 'anvil_setBalance', params: [runOutsider.address, '0x3635c9adc5dea00000'] });
  if (bootstrapOnly) {
    await setTime(activationTime);
    const genesis = await publicClient.getBlock({ blockNumber: 0n });
    const result = await runBootstrapWorkflow({
      root: process.cwd(), workflow, spec: workflowSpecs[workflow], accounts: runAccounts,
      deployer: runDeployer.address, publicClient, wallet: walletFor(runDeployer),
      tokenArtifact: artifact('out/DaiTestToken.sol/DaiTestToken.json'),
      factoryArtifact: artifact('out/Deploy.s.sol/DeployerFactory.json'), tandaPayAbi,
      gasCap: CREATE_GAS, postGasCap: POST_GAS, chainId: 31337, genesisHash: genesis.hash,
      runId,
      capBaseDai: process.env.CAP_BASE_DAI, capCoverageDai: process.env.CAP_COVERAGE_DAI,
      evidenceMode: process.env.EVIDENCE_MODE || 'ACTUAL_RPC_RECEIPTS',
    });
    const initialId = prepared.cfg.initialMonthIndex + 1;
    const [baseState, coverage, original, savings, first, period, nextBase] = await Promise.all([
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'baseState' }),
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'coverageRequirement' }),
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'originalPremium' }),
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'savingsTarget' }),
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'firstInitPayment' }),
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'periodInfo', args: [initialId] }),
      publicClient.readContract({ address: result.plan.community, abi: tandaPayAbi, functionName: 'basePremiumFor', args: [initialId + 1] }),
    ]);
    if (toSafeInteger(baseState, 'baseState') !== 1 || BigInt(coverage) !== prepared.expected.initialCR || BigInt(original) !== prepared.expected.base || BigInt(savings) !== prepared.expected.savings || BigInt(first) !== prepared.expected.first || BigInt(nextBase) !== prepared.expected.base || !period.savingsOnly) throw new Error(`${label}: activated state or fixture amounts mismatch`);
    const creationRows = [...(result.tokenReceipt ? [result.tokenReceipt] : []), ...result.productionRecords];
    current = {
      label, members, groups, receipts: [
        ...creationRows.map(row => ({ ...row, phase: 'creation', scenario: label, expected: 'success' })),
        ...result.bootstrapRecords.map(row => ({ ...row, phase: 'setup', scenario: label, expected: 'success' })),
      ],
      scenarios: {}, phase: 'bootstrap', scenario: 'bootstrap', workflow,
      deploymentPlan: result.plan, deploymentSummary: { graphSha256: result.plan.graphSha256, tandaPayFactoryNonce: 17, factoryNonceAfterDeployment: 18, testOnlyAdaptersExcluded: true },
      bootstrapEvidence: result.evidence,
      bootstrapEvidenceFile: process.env.BOOTSTRAP_OUTPUT || path.resolve(`evidence/bootstrap-${workflow}.json`),
      creationTotalGas: sumGas(creationRows, `${label} creation gas`),
      setupTotalGas: sumGas(result.bootstrapRecords, `${label} setup gas`),
      totalDeploymentGas: 0, totalWorkloadGas: 0, maxPostCreationGas: 0,
    };
    writeBootstrapEvidence(current.bootstrapEvidenceFile, current.bootstrapEvidence);
    report.configurations.push(current);
    return;
  }
  await setupConfiguration(label, members, groups);
  for (const scenario of scenarios) {
    console.error(`RUN ${label} ${scenario}`);
    await scenarioMap[scenario]();
  }
  current.totalDeploymentGas = report.configurations.reduce((sum, cfg) => sum + cfg.creationTotalGas, 0);
  current.totalWorkloadGas = sumGas(current.receipts.filter((row) => row.phase === 'workload'), `${label} workload gas`);
  current.maxPostCreationGas = current.receipts.filter((row) => row.phase !== 'creation').reduce((max, row) => Math.max(max, row.gasUsed || 0), 0);
}
const selectedSizes = (process.env.SIZES || '44,70x17').split(',').map((value) => value.trim());
if (bootstrapOnly && selectedSizes.length !== 1) throw new Error('BOOTSTRAP_ONLY requires exactly one size in SIZES');
const selectedScenarios = (process.env.SCENARIOS || 'steady,claimants,defections,unpaid,fracture,cr,depleted,longidle').split(',').map((value) => value.trim());
const scenarioMap = { steady: scenarioSteady, claimcure: scenarioClaimCure, claimants: scenarioClaimants, identityclaims: scenarioIdentityClaims, defections: scenarioDefections, unpaid: scenarioUnpaidCure, fracture: scenarioFractureRecovery, cr: scenarioCrDecrease, refundsweep70: scenarioRefundSweep70, paidinvalid70: scenarioPaidInvalid70, fracturequeue70: scenarioFractureQueue70, refunddefection: scenarioRefundDefection, depleted: scenarioDepletedSavings, longidle: scenarioLongIdle };
try {
  for (const size of selectedSizes) {
    if (size === '12') await runConfiguration('12x3', 12, 3, selectedScenarios);
    else if (size === '44') await runConfiguration('44x9-exact', 44, 9, selectedScenarios);
    else if (size === '35') await runConfiguration('35x7', 35, 7, selectedScenarios);
    else if (size === '70') await runConfiguration('70x14', 70, 14, selectedScenarios);
    else if (size === '70x17') {
      if (!process.env.CAP_BASE_DAI || !process.env.CAP_COVERAGE_DAI) throw new Error('70x17 manifest-cap fixture requires explicit CAP_BASE_DAI and CAP_COVERAGE_DAI');
      await runConfiguration('70x17', 70, 17, selectedScenarios);
    }
    else throw new Error(`Unknown size ${size}`);
  }
} finally {
  report.totalDeploymentGas = report.configurations.reduce((sum, cfg) => sum + cfg.creationTotalGas, 0);
  report.totalWorkloadGas = report.configurations.reduce((sum, cfg) => sum + sumGas(cfg.receipts.filter((row) => row.phase === 'workload'), `${cfg.label} workload gas`), 0);
  writeFileSync(output, JSON.stringify(jsonSafe(report), null, 2) + '\n');
}
console.log(JSON.stringify(jsonSafe({ output, configurations: report.configurations.map((cfg) => ({ label: cfg.label, creationTotalGas: cfg.creationTotalGas, setupTotalGas: cfg.setupTotalGas, scenarios: cfg.scenarios })), totalDeploymentGas: report.totalDeploymentGas, totalWorkloadGas: report.totalWorkloadGas }), null, 2));
