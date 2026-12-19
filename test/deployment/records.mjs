import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { encodeFunctionData } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { buildDeploymentPlan } from '../../tools/deployment-plan.mjs';
import { runDeploymentWorkflow, validateDeploymentConfig, validateDefault44Diagnostic } from '../../tools/deployment-workflow.mjs';
import { assertBootstrapOnlySelection, buildWorkflowConfig, loadWorkflowSpecs, prepareBootstrapWorkflowSelection, runBootstrapWorkflow, workflowAccountIndices } from '../../tools/bootstrap-workflow.mjs';
import { buildDeploymentReport, validateDeploymentReport, writeDeploymentReport } from '../../tools/deployment-report.mjs';
import { loadDeploymentState, resumeDeploymentFromState, saveDeploymentState, validateDeploymentState } from '../../tools/deployment-state.mjs';
import { verifyRecordedTransaction } from '../../tools/deployment-receipts.mjs';
import { computeBootstrapDigest } from '../../web/src/lib/bootstrap.ts';
import { validateSchema as validateCommunitySchema } from '../../tools/schema.ts';

const candidate = path.resolve(import.meta.dirname, '../..');
const specs = loadWorkflowSpecs(path.join(import.meta.dirname, 'workflows.json'));
const tp = JSON.parse(fs.readFileSync(path.join(candidate, 'out/TandaPay.sol/TandaPay.json'), 'utf8'));
const token = JSON.parse(fs.readFileSync(path.join(candidate, 'out/DaiTestToken.sol/DaiTestToken.json'), 'utf8'));
const factory = JSON.parse(fs.readFileSync(path.join(candidate, 'out/Deploy.s.sol/DeployerFactory.json'), 'utf8'));
const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tandapay-records-'));
after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
const word = value => BigInt(value).toString(16).padStart(64, '0');
const addr = value => '0x' + word(value).slice(-40);
const hash = value => '0x' + createHash('sha256').update(value).digest('hex');

function makeMock(workflow, { newToken = true, interruptAfterPages = null, blockGasLimit = 4_000_000n, chainId = 31337, crashAfterBroadcastOn = null, crashAfterBroadcastOccurrence = 1, prunedGenesis = false, requireReceiptWait = false } = {}) {
  const spec = specs[workflow];
  const indices = workflowAccountIndices(workflow);
  const deployer = addr(900000 + indices.deployer);
  const accounts = Array.from({ length: spec.memberCount }, (_, index) => ({ address: addr(900000 + indices.members + index) }));
  const extra = workflow === 'bootstrap-70x17' ? { capBaseDai: '40', capCoverageDai: '2800' } : {};
  const built = buildWorkflowConfig({ workflow, spec, accounts, ...extra });
  const config = {
    communityName: `Synthetic ${workflow}`, chain: chainId === 31337 ? 'local' : 'testnet', chainId,
    rpcUrl: 'http://127.0.0.1:1', explorerUrl: 'http://127.0.0.1:8545', tokenAddress: newToken ? addr(0) : addr(9988),
    tokenProfile: 'DAI_18', tokenDecimals: 18, tokenSymbol: 'tDAI', testOnly: true,
    deployTestToken: newToken, confirmations: 1, ...spec.constructorConfig,
    initialCR: built.cfg.initialCR, secretary: built.cfg.secretary, advocate: built.cfg.advocate,
    initialMembers: built.cfg.members, initialSubgroups: built.cfg.subgroups, successorMemberIds: built.cfg.successors,
  };
  validateCommunitySchema(config, JSON.parse(fs.readFileSync(path.join(candidate, 'docs/community-config.schema.json'), 'utf8')));
  const plan = buildDeploymentPlan({
    root: candidate, deployer, deployerNonce: 0n, chainId,
    tokenAddress: config.tokenAddress, deployTestToken: newToken, ...spec.constructorConfig,
  });
  const digest = computeBootstrapDigest({
    chainId, communityAddress: plan.community, tokenAddress: plan.token,
    deployerAgent: deployer, ...spec.constructorConfig, config: built.cfg,
  });
  const totalPages = 6 + Math.ceil(built.cfg.subgroups.length / 4) + Math.ceil(built.cfg.members.length / 4) + 1;
  const status = { phase: 0, digest: `0x${'0'.repeat(64)}`, totalPages: 0, nextPage: 0, foundersLoaded: 0, subgroupsLoaded: 0, successorsLoaded: 0, calendarMonthsLoaded: 0 };
  const calls = [];
  const byHash = new Map();
  const blockTransactions = new Map();
  const waitedReceipts = new Set();
  const broadcastSubmissions = new Map();
  const genesisHash = hash('block-0');
  let pageSubmissions = 0;
  const save = (to, input, gas, meta = {}) => {
    const nonce = calls.length;
    const index = nonce + 1;
    const txHash = hash([chainId, deployer, nonce, to, input, gas].join('/'));
    const transaction = { hash: txHash, from: deployer, to, input, gas, nonce, blockHash: hash(`block-${index}`) };
    const receipt = {
      transactionHash: txHash, status: 'success', blockNumber: BigInt(index), transactionIndex: 0,
      blockHash: transaction.blockHash, gasUsed: 123456n,
      contractAddress: to === null ? (index === 1 && newToken ? plan.token : plan.factory) : null,
    };
    calls.push({ hash: txHash, to, input, gas, ...meta });
    byHash.set(txHash, { transaction, receipt });
    blockTransactions.set(index, [transaction]);
    if (meta.functionName === 'beginBootstrap') {
      status.phase = 1; status.digest = digest; status.totalPages = totalPages; status.nextPage = 0;
      status.foundersLoaded = spec.memberCount; status.subgroupsLoaded = built.cfg.subgroups.length; status.successorsLoaded = built.cfg.successors.length; status.calendarMonthsLoaded = built.cfg.calendar.length;
    }
    if (meta.functionName === 'applyBootstrapPages') { status.nextPage = Math.min(status.nextPage + 3, totalPages); status.phase = status.nextPage === totalPages ? 2 : 1; }
    if (meta.functionName === 'activateBootstrap') { status.phase = 3; status.nextPage = totalPages; }
    return txHash;
  };
  const wallet = {
    deployContract: ({ bytecode, gas }) => {
      const occurrence = (broadcastSubmissions.get('deployContract') || 0) + 1;
      broadcastSubmissions.set('deployContract', occurrence);
      const txHash = save(null, bytecode, gas);
      if (crashAfterBroadcastOn === 'deployContract' && occurrence === crashAfterBroadcastOccurrence) throw new Error('simulated lost broadcast response');
      return txHash;
    },
    writeContract: ({ address, abi, functionName, args, gas }) => {
      if (functionName === 'applyBootstrapPages' && interruptAfterPages !== null) {
        ++pageSubmissions;
        if (pageSubmissions > interruptAfterPages) throw new Error('simulated interruption after confirmed page batch');
      }
      const input = encodeFunctionData({ abi, functionName, args });
      const occurrence = (broadcastSubmissions.get(functionName) || 0) + 1;
      broadcastSubmissions.set(functionName, occurrence);
      const txHash = save(address, input, gas, { functionName, args });
      if (crashAfterBroadcastOn === functionName && occurrence === crashAfterBroadcastOccurrence) throw new Error('simulated lost broadcast response');
      return txHash;
    },
  };
  const publicClient = {
    getChainId: async () => chainId,
    getTransactionCount: async ({ address }) => address.toLowerCase() === plan.factory.toLowerCase() ? 18n : BigInt(calls.length),
    getTransaction: async ({ hash }) => byHash.get(hash)?.transaction,
    getTransactionReceipt: async ({ hash }) => {
      if (requireReceiptWait && !waitedReceipts.has(hash)) throw new Error('receipt polled before wait');
      return byHash.get(hash)?.receipt;
    },
    waitForTransactionReceipt: async ({ hash }) => { waitedReceipts.add(hash); return byHash.get(hash)?.receipt; },
    getBlock: async ({ blockNumber, blockTag }) => {
      const number = blockTag === 'latest' ? BigInt(calls.length) : BigInt(blockNumber);
      if (blockNumber !== undefined && BigInt(blockNumber) === 0n && prunedGenesis) throw new Error('block 0 pruned');
      return { number, hash: number === 0n ? genesisHash : hash(`block-${number}`), gasLimit: blockGasLimit, timestamp: 1799647200n, transactions: blockTransactions.get(Number(number)) || [] };
    },
    getCode: async ({ address }) => plan.rows.find(row => row.address.toLowerCase() === address.toLowerCase())?.runtime || '0x',
    readContract: async ({ functionName }) => {
      if (functionName === 'owner') return deployer;
      if (functionName === 'computeBootstrapDigest') return digest;
      if (functionName === 'bootstrapStatus') return status;
      throw new Error(`Unexpected read ${functionName}`);
    },
  };
  return {
    workflow, spec, accounts, deployer, config, bootstrapConfig: built.cfg, plan, digest, genesisHash, status,
    calls, publicClient, wallet, extra,
    resume: () => { interruptAfterPages = null; },
    deploymentOptions: {
      root: candidate, config, bootstrapConfig: built.cfg, deployer, publicClient, wallet,
      tokenArtifact: token, factoryArtifact: factory, tandaPayAbi: tp.abi, gasCap: 4_000_000n,
    },
    bootstrapOptions: {
      root: candidate, workflow, spec, accounts, deployer, publicClient, wallet,
      tokenArtifact: token, factoryArtifact: factory, tandaPayAbi: tp.abi,
      gasCap: 4_000_000n, postGasCap: 4_000_000n, chainId,
      genesisHash, runId: `synthetic-${workflow}`, evidenceMode: 'SYNTHETIC_FIXTURE', ...extra,
    },
  };
}

function reportFor(mock, result) {
  return buildDeploymentReport({
    config: { ...mock.config, tokenAddress: result.plan.token }, bootstrapConfig: mock.bootstrapConfig,
    plan: result.plan, tokenDecision: result.tokenDecision, tokenReceipt: result.tokenReceipt,
    productionRecords: result.productionRecords, bootstrapRecords: result.bootstrapRecords,
    tokenDistribution: result.tokenDistribution, signingMode: 'OFFLINE_TEST', digest: result.digest,
    networkGasLimit: 4_000_000n, explorer: 'NOT_APPLICABLE', status: 'PASS', root: candidate,
  });
}

test('44-member report writes, reloads and verifies with disjoint setup and mint lists', async () => {
  for (const newToken of [true, false]) {
    const mock = makeMock('bootstrap-44', { newToken });
    const result = await runDeploymentWorkflow(mock.deploymentOptions);
    const report = reportFor(mock, result);
    assert.equal(validateDeploymentReport(report), true);
    const file = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-record-')), 'report.json');
    writeDeploymentReport(file, report);
    const reloaded = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(validateDeploymentReport(reloaded), true);
    assert.equal(validateDefault44Diagnostic(mock.config, {
      coverageRequirement: 1_760n * 10n ** 18n,
      originalPremium: 40n * 10n ** 18n,
      savingsTarget: 48n * 10n ** 18n,
      firstInitPayment: 44n * 10n ** 18n,
    }), true);
    assert.equal(await verifyRecordedTransaction(mock.publicClient, reloaded.transactions[0]), true);
    await assert.rejects(() => verifyRecordedTransaction(mock.publicClient, { ...reloaded.transactions[0], hash: reloaded.transactions[1].hash }), /mismatch|missing/i);
    writeDeploymentReport(path.join(fixtureDir, newToken ? 'report-new-token.json' : 'report-existing-token.json'), reloaded);
    assert.equal(reloaded.transactions.length, newToken ? 28 : 27);
    assert.equal(reloaded.tokenDistribution.length, newToken ? 45 : 0);
    assert.equal(new Set(reloaded.transactions.map(row => row.hash)).size, reloaded.transactions.length);
    assert.equal(new Set(reloaded.tokenDistribution.map(row => row.hash)).size, reloaded.tokenDistribution.length);
    assert.equal(reloaded.tokenDistribution.some(row => reloaded.transactions.some(tx => tx.hash === row.hash)), false);
    assert.throws(() => validateDeploymentReport({ ...reloaded, transactions: reloaded.transactions.filter(row => row.functionName !== 'activateBootstrap') }), /incomplete|activation/i);
    assert.throws(() => validateDeploymentReport({ ...reloaded, transactions: [], creationRecords: [] }), /incomplete|history|order|coverage/i);
    assert.throws(() => validateDeploymentReport({ ...reloaded, transactions: [...reloaded.transactions, reloaded.transactions.at(-1)] }), /incomplete|extra|reordered/i);
    if (newToken) {
      assert.throws(() => validateDeploymentReport({ ...reloaded, tokenDistribution: [reloaded.tokenDistribution[0], reloaded.tokenDistribution[0], ...reloaded.tokenDistribution.slice(2)] }), /repeats|count|duplicate|reordered/i);
      assert.throws(() => validateDeploymentReport({ ...reloaded, tokenDistribution: reloaded.tokenDistribution.map((row, index) => index === 0 ? { ...row, recipient: mock.accounts[1].address } : row) }), /repeats|identity|calldata|reordered/i);
      const reversedMints = structuredClone(reloaded);
      reversedMints.tokenDistribution.reverse();
      assert.throws(() => validateDeploymentReport(reversedMints), /reordered/i);
      const badActivation = structuredClone(reloaded);
      badActivation.transactions.find(row => row.functionName === 'activateBootstrap').input = '0xdeadbeef';
      assert.throws(() => validateDeploymentReport(badActivation), /calldata/i);
      const badProduction = structuredClone(reloaded);
      badProduction.transactions.find(row => row.label === 'DeployerFactory').input = '0xdeadbeef';
      assert.throws(() => validateDeploymentReport(badProduction), /calldata/i);
      const badKinds = structuredClone(reloaded);
      badKinds.transactions.find(row => row.functionName === 'beginBootstrap').kind = 'token';
      assert.throws(() => validateDeploymentReport(badKinds), /classification/i);
      const badBytecode = structuredClone(reloaded);
      badBytecode.bytecodeHashes.community = `0x${'00'.repeat(32)}`;
      assert.throws(() => validateDeploymentReport(badBytecode), /bytecode hashes/i);
      const badBootstrap = structuredClone(reloaded);
      badBootstrap.bootstrap.phase = 0;
      assert.throws(() => validateDeploymentReport(badBootstrap), /bootstrap.phase/i);
    }
  }
});

test('approved 44-person deviation is not forced into the default diagnostic', () => {
  const mock = makeMock('bootstrap-44');
  const config = structuredClone(mock.config);
  const sizes = [4, 4, 4, 5, 5, 5, 5, 6, 6];
  const members = [];
  const subgroups = [];
  let memberId = 1;
  for (const [index, size] of sizes.entries()) {
    subgroups.push({ leaderMemberId: memberId, metadataHash: hash(`approved-deviation-group-${index + 1}`) });
    for (let count = 0; count < size; ++count) {
      members.push({ key: mock.accounts[memberId - 1].address, subgroupId: index + 1, joiningPledgeHash: hash(`approved-deviation-member-${memberId}`) });
      ++memberId;
    }
  }
  config.initialMembers = members;
  config.initialSubgroups = subgroups;
  validateCommunitySchema(config, JSON.parse(fs.readFileSync(path.join(candidate, 'docs/community-config.schema.json'), 'utf8')));
  assert.equal(validateDeploymentConfig(config), true);
  assert.throws(() => validateDefault44Diagnostic(config), /Default 44-member fixture/);
});

test('legacy records are declined without an unshipped compatibility verifier', () => {
  assert.equal(fs.existsSync(path.join(candidate, 'tools/verify-deployment.original.ts')), false);
  const dir = fs.mkdtempSync(path.join(fixtureDir, 'tandapay-legacy-'));
  const record = path.join(dir, 'legacy.json');
  fs.writeFileSync(record, JSON.stringify({ chainId: 31337 }) + '\n');
  const result = spawnSync(process.execPath, [path.join(candidate, 'node_modules/vite-node/vite-node.mjs'), 'tools/verify-deployment.ts', '--record', record, '--legacy'], { cwd: candidate, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unsupported legacy deployment record/);
  assert.match(result.stderr, /migrate it to canonical v1/);
  assert.doesNotMatch(result.stderr, /verify-deployment\.original/);
});

test('Base Sepolia TestToken reports rebuild the explicit test-token deployment plan', async () => {
  const mock = makeMock('bootstrap-44', { chainId: 84532, blockGasLimit: 4_000_000n, prunedGenesis: true });
  const stateFile = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-base-sepolia-')), 'deployment.in-progress.json');
  const result = await runDeploymentWorkflow({ ...mock.deploymentOptions, stateFile });
  assert.equal(loadDeploymentState(stateFile).genesisHash, null);
  const report = reportFor(mock, result);
  assert.equal(report.chainId, 84532);
  assert.equal(report.tokenWillDeploy, true);
  assert.equal(validateDeploymentReport(report), true);
});

test('larger public-block simulation stays outside the capped local workflow', async () => {
  const mock = makeMock('bootstrap-44', { chainId: 84532, blockGasLimit: 120_000_000n, prunedGenesis: true });
  await assert.rejects(() => runDeploymentWorkflow(mock.deploymentOptions), /exceeds cap/i);
  assert.equal(mock.calls.length, 0);
});

test('disk resume recovers after the first confirmed page and is idempotent', async () => {
  const mock = makeMock('bootstrap-44', { interruptAfterPages: 1 });
  const stateFile = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-state-')), 'deployment.in-progress.json');
  await assert.rejects(() => runDeploymentWorkflow({ ...mock.deploymentOptions, stateFile }), /simulated interruption/);
  const interrupted = loadDeploymentState(stateFile);
  assert.equal(interrupted.status, 'LOADING');
  assert.equal(interrupted.bootstrap.nextPage, 3);
  assert.equal(interrupted.bootstrap.totalPages, 21);
  assert.equal(interrupted.bootstrapReceipts.length, 2);
  assert.equal(interrupted.submitted.length, 1);
  assert.equal(interrupted.submitted[0].hash, undefined);
  assert.equal(interrupted.tokenDistribution.completed.length, 0);
  assert.equal(validateDeploymentState(interrupted), true);
  saveDeploymentState(path.join(fixtureDir, 'interrupted-loading-3-of-21.json'), interrupted);
  assert.throws(() => validateDeploymentState({ ...interrupted, status: 'READY' }), /READY|phase|status/i);
  mock.resume();
  const resumed = await resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  });
  assert.equal(resumed.state.status, 'ACTIVATED');
  assert.equal(resumed.state.bootstrap.nextPage, 21);
  assert.equal(resumed.state.tokenDistribution.complete, true);
  assert.equal(resumed.state.bootstrapReceipts.length, 9);
  assert.equal(resumed.state.tokenDistribution.completed.length, 45);
  assert.equal(validateDeploymentState({ ...resumed.state, status: 'READY', bootstrap: { ...resumed.state.bootstrap, phase: 2 } }), true);
  const report = reportFor(mock, resumed.result);
  assert.equal(validateDeploymentReport(report), true);
  const callsBefore = mock.calls.length;
  const again = await resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  });
  assert.equal(again.state.status, 'ACTIVATED');
  assert.equal(mock.calls.length, callsBefore);
  await assert.rejects(() => resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.accounts[0].address },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  }), /signer|deployer/i);
  assert.equal(mock.calls.length, callsBefore);
  const originalGenesis = resumed.state.genesisHash;
  saveDeploymentState(stateFile, { ...resumed.state, genesisHash: hash('wrong-genesis') });
  await assert.rejects(() => resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  }), /genesis/i);
  assert.equal(mock.calls.length, callsBefore);
  saveDeploymentState(stateFile, { ...resumed.state, genesisHash: originalGenesis });
  const originalDigest = resumed.state.digest;
  const badDigest = { ...resumed.state, digest: hash('wrong-digest') };
  saveDeploymentState(stateFile, badDigest);
  await assert.rejects(() => resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  }), /digest mismatch/);
  assert.equal(mock.calls.length, callsBefore);
  saveDeploymentState(stateFile, { ...resumed.state, digest: originalDigest });
  const capped = makeMock('bootstrap-44', { blockGasLimit: 3_999_999n });
  const cappedState = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-state-cap-')), 'deployment.in-progress.json');
  saveDeploymentState(cappedState, resumed.state);
  await assert.rejects(() => resumeDeploymentFromState({
    stateFile: cappedState, config: mock.config, account: { address: mock.deployer },
    publicClient: capped.publicClient, wallet: capped.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  }), /exceeds cap|below required/i);
  assert.equal(capped.calls.length, 0);
});

test('disk resume reconciles a broadcast transaction whose hash was never persisted', async () => {
  const mock = makeMock('bootstrap-44', { crashAfterBroadcastOn: 'applyBootstrapPages' });
  const stateFile = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-state-broadcast-')), 'deployment.in-progress.json');
  await assert.rejects(() => runDeploymentWorkflow({ ...mock.deploymentOptions, stateFile }), /lost broadcast response/);
  const interrupted = loadDeploymentState(stateFile);
  assert.equal(interrupted.status, 'LOADING');
  assert.equal(interrupted.bootstrap.nextPage, 0);
  assert.equal(interrupted.submitted.length, 1);
  assert.equal(interrupted.submitted[0].hash, undefined);
  const resumed = await resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  });
  assert.equal(resumed.state.status, 'ACTIVATED');
  assert.equal(resumed.state.bootstrap.nextPage, 21);
  assert.equal(resumed.state.bootstrapReceipts.length, 9);
  assert.equal(resumed.state.submitted.length, 0);
  assert.equal(validateDeploymentReport(reportFor(mock, resumed.result)), true);
});

test('disk resume reconciles an interrupted production deployment before bootstrap', async () => {
  const mock = makeMock('bootstrap-44', { crashAfterBroadcastOn: 'deployContract', crashAfterBroadcastOccurrence: 2, requireReceiptWait: true });
  const stateFile = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-state-production-')), 'deployment.in-progress.json');
  await assert.rejects(() => runDeploymentWorkflow({ ...mock.deploymentOptions, stateFile }), /lost broadcast response/);
  const interrupted = loadDeploymentState(stateFile);
  assert.equal(interrupted.production.complete, false);
  assert.equal(interrupted.production.nextIndex, 1);
  assert.ok(interrupted.tokenReceipt);
  assert.equal(interrupted.creationReceipts.filter(Boolean).length, 0);
  assert.equal(interrupted.submitted.length, 1);
  assert.equal(interrupted.submitted[0].kind, 'production');
  assert.equal(interrupted.submitted[0].hash, undefined);
  const resumed = await resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, factoryArtifact: factory, tandaPayAbi: tp.abi, root: candidate,
  });
  assert.equal(resumed.state.production.complete, true);
  assert.equal(resumed.state.creationReceipts.length, 18);
  assert.equal(resumed.state.creationReceipts.filter(Boolean).length, 18);
  assert.equal(mock.calls.filter(row => row.to === null).length, 2);
  assert.equal(resumed.state.status, 'ACTIVATED');
  assert.equal(validateDeploymentReport(reportFor(mock, resumed.result)), true);
});

test('disk resume recovers a lost mint response without double minting', async () => {
  const mock = makeMock('bootstrap-44', { crashAfterBroadcastOn: 'mint' });
  const stateFile = path.join(fs.mkdtempSync(path.join(fixtureDir, 'tandapay-state-mint-')), 'deployment.in-progress.json');
  await assert.rejects(() => runDeploymentWorkflow({ ...mock.deploymentOptions, stateFile }), /lost broadcast response/);
  const interrupted = loadDeploymentState(stateFile);
  assert.equal(interrupted.status, 'ACTIVATED');
  assert.equal(interrupted.tokenDistribution.completed.length, 0);
  assert.equal(interrupted.submitted.length, 1);
  assert.equal(interrupted.submitted[0].hash, undefined);
  const resumed = await resumeDeploymentFromState({
    stateFile, config: mock.config, account: { address: mock.deployer },
    publicClient: mock.publicClient, wallet: mock.wallet, gasCap: 4_000_000n,
    tokenArtifact: token, tandaPayAbi: tp.abi, root: candidate,
  });
  assert.equal(resumed.state.tokenDistribution.completed.length, 45);
  assert.equal(mock.calls.filter(row => row.functionName === 'mint').length, 45);
  assert.equal(new Set(resumed.state.tokenDistribution.completed.map(row => row.hash)).size, 45);
  assert.equal(validateDeploymentReport(reportFor(mock, resumed.result)), true);
});

test('actual 44 and 70 workflow selections use disjoint accounts and reject bad preflight before writes', async () => {
  const selection44 = prepareBootstrapWorkflowSelection({ workflow: 'bootstrap-44', spec: specs['bootstrap-44'], mnemonicToAccount, env: { INSTANCE_RUN_ID: 'run-44-test' } });
  const selection70 = prepareBootstrapWorkflowSelection({ workflow: 'bootstrap-70x17', spec: specs['bootstrap-70x17'], mnemonicToAccount, env: { INSTANCE_RUN_ID: 'run-70-test', CAP_BASE_DAI: '40', CAP_COVERAGE_DAI: '2800' } });
  assert.notEqual(selection44.deployer.address, selection70.deployer.address);
  assert.equal(selection44.accounts.some(account => selection70.accounts.some(other => other.address === account.address)), false);
  assert.equal(selection44.activationTime, 1799647200);
  assert.equal(selection70.activationTime, 1799647200);
  assert.equal(selection44.prepared.expected.base, 40n * 10n ** 18n);
  assert.equal(selection70.prepared.expected.initialCR, 2800n * 10n ** 18n);
  assert.throws(() => prepareBootstrapWorkflowSelection({ workflow: 'bootstrap-44', spec: specs['bootstrap-44'], mnemonicToAccount, env: { INSTANCE_RUN_ID: 'short' } }), /at least 8/);
  assert.throws(() => prepareBootstrapWorkflowSelection({ workflow: 'bootstrap-44', spec: specs['bootstrap-44'], mnemonicToAccount, env: { INSTANCE_RUN_ID: 'run-44-test', ACTIVATION_TIME: '1' } }), /outside/);
  assert.throws(() => prepareBootstrapWorkflowSelection({ workflow: 'bootstrap-44', spec: specs['bootstrap-44'], mnemonicToAccount, env: { INSTANCE_RUN_ID: 'run-44-test' }, selectedSizes: ['44', '70x17'] }), /exactly one/);
  const left = makeMock('bootstrap-44');
  const right = makeMock('bootstrap-70x17');
  const a = await runBootstrapWorkflow(left.bootstrapOptions);
  const b = await runBootstrapWorkflow(right.bootstrapOptions);
  assert.deepEqual([a.evidence.records.length, b.evidence.records.length], [28, 31]);
  assert.equal([...left.calls.map(row => row.hash)].filter(hash => right.calls.some(row => row.hash === hash)).length, 0);
  assert.notEqual(left.deployer, right.deployer);
  assert.equal(left.accounts.some(account => right.accounts.some(other => other.address === account.address)), false);
  assert.equal(assertBootstrapOnlySelection(['44'], 'bootstrap-44'), true);
  assert.equal(assertBootstrapOnlySelection(['70x17'], 'bootstrap-70x17'), true);
  assert.throws(() => assertBootstrapOnlySelection(['44', '70x17'], 'bootstrap-44'), /exactly one/);
  const invalid = makeMock('bootstrap-44');
  const before = invalid.calls.length;
  await assert.rejects(() => runDeploymentWorkflow({
    ...invalid.deploymentOptions,
    config: { ...invalid.config, initialMembers: [invalid.config.initialMembers[0], invalid.config.initialMembers[0], ...invalid.config.initialMembers.slice(2)] },
  }), /unique/);
  await assert.rejects(() => runDeploymentWorkflow({
    ...invalid.deploymentOptions,
    config: { ...invalid.config, tokenSymbol: 'DAI' },
  }), /tDAI/);
  await assert.rejects(() => runDeploymentWorkflow({
    ...invalid.deploymentOptions,
    config: { ...invalid.config, initialSubgroups: invalid.config.initialSubgroups.map((group, index) => index === 0 ? { ...group, leaderMemberId: 5 } : group) },
  }), /does not lead/);
  const malformedCalendar = makeMock('bootstrap-44');
  const badBootstrap = structuredClone(malformedCalendar.bootstrapConfig);
  badBootstrap.calendar[1].start = 'not-a-timestamp';
  await assert.rejects(() => runDeploymentWorkflow({ ...malformedCalendar.deploymentOptions, bootstrapConfig: badBootstrap }), /BigInt|timestamp|calendar|invalid/i);
  assert.equal(malformedCalendar.calls.length, 0);
  const mismatchedRoster = makeMock('bootstrap-44');
  const mismatchedBootstrap = structuredClone(mismatchedRoster.bootstrapConfig);
  mismatchedBootstrap.members[0].key = mismatchedRoster.accounts[1].address;
  await assert.rejects(() => runDeploymentWorkflow({ ...mismatchedRoster.deploymentOptions, bootstrapConfig: mismatchedBootstrap }), /does not match/i);
  assert.equal(mismatchedRoster.calls.length, 0);
  assert.equal(invalid.calls.length, before);
  assert.equal(validateDeploymentConfig(invalid.config), true);
});
