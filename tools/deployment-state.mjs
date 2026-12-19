import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeFunctionData } from 'viem';
import { buildBootstrapPages, computeBootstrapDigest, toAbiInitializeConfig } from '../web/src/lib/bootstrap.ts';
import {
  assertAddress, assertBlockGasLimit, assertGasValue, assertHash, buildDeploymentPlan,
  FACTORY_ABI, jsonSafe, readArtifact, toBigInt, toSafeInteger, verifyDeployedCode, verifyPlanReceipts,
} from './deployment-plan.mjs';
import { deployProductionPlan, recordTransaction } from './deployment-receipts.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sanitizeConfig(config) {
  const clone = jsonSafe(config);
  for (const key of Object.keys(clone)) if (key !== 'secretary' && /private|secret|api.?key|mnemonic|password/i.test(key)) delete clone[key];
  return clone;
}

export async function prepareDeploymentTransaction({
  publicClient, from, address = null, abi, functionName, args, gasCap, label, kind,
  recordedFunction = functionName, pageIndex, recipient, deploy = false, bytecode,
  production, rowIndex, receiptKind,
}) {
  assertGasValue(gasCap, 'transaction gas cap');
  assertAddress(from, 'transaction sender');
  if (!deploy) assertAddress(address, 'transaction destination');
  if (deploy && (typeof bytecode !== 'string' || !/^0x[0-9a-fA-F]*$/.test(bytecode) || (bytecode.length - 2) % 2)) throw new Error('Deployment transaction bytecode is invalid');
  const nonce = await publicClient.getTransactionCount({ address: from, blockTag: 'pending' });
  const latestNonce = await publicClient.getTransactionCount({ address: from, blockTag: 'latest' });
  if (toBigInt(nonce, 'pending transaction nonce') > toBigInt(latestNonce, 'latest transaction nonce')) throw new Error('A transaction is pending without its hash; refusing to issue another transaction');
  const latest = await publicClient.getBlock({ blockTag: 'latest' });
  return jsonSafe({
    id: randomUUID(), from, to: deploy ? null : address,
    data: deploy ? bytecode : encodeFunctionData({ abi, functionName, args }),
    deploy, nonce: toBigInt(nonce, 'transaction nonce').toString(),
    gas: toBigInt(gasCap, 'transaction gas cap').toString(),
    createdBlock: toSafeInteger(latest.number, 'transaction creation block'),
    label, kind, functionName: recordedFunction, pageIndex, recipient, production, rowIndex, receiptKind,
  });
}

export function applyDeploymentReceipt(state, entry, row) {
  if (entry.kind === 'production') {
    const receipt = { ...row, kind: entry.receiptKind };
    if (entry.production === 'token') state.tokenReceipt = receipt;
    else if (Number.isInteger(entry.rowIndex) && entry.rowIndex >= 0) state.creationReceipts[entry.rowIndex] = receipt;
    else throw new Error('Production receipt is missing its plan position');
    state.production.nextIndex = Number(Boolean(state.tokenReceipt)) + state.creationReceipts.filter(Boolean).length;
    state.production.complete = state.production.nextIndex === state.production.total;
  } else if (entry.kind === 'bootstrap') {
    if (!state.bootstrapReceipts.some(item => item.hash === row.hash)) {
      state.bootstrapReceipts.push({ ...row, functionName: entry.functionName });
    }
    if (entry.functionName === 'beginBootstrap') {
      if (state.bootstrap.phase === 0) state.bootstrap.phase = 1;
      if (state.status !== 'ACTIVATED') state.status = 'LOADING';
    } else if (entry.functionName === 'applyBootstrapPages') {
      state.bootstrap.nextPage = Math.max(state.bootstrap.nextPage, Math.min(entry.pageIndex + 3, state.bootstrap.totalPages));
      state.bootstrap.confirmedPages = state.bootstrap.nextPage;
      state.bootstrap.phase = state.bootstrap.nextPage === state.bootstrap.totalPages ? 2 : 1;
      state.status = state.bootstrap.phase === 2 ? 'READY' : 'LOADING';
    } else if (entry.functionName === 'activateBootstrap') {
      state.bootstrap.phase = 3;
      state.status = 'ACTIVATED';
    }
  } else if (entry.kind === 'token') {
    if (!state.tokenDistribution.completed.some(item => item.hash === row.hash)) {
      state.tokenDistribution.completed.push({ ...row, recipient: entry.recipient, functionName: 'mint' });
    }
  } else {
    throw new Error(`Unknown submitted transaction kind ${entry.kind}`);
  }
}

async function findTransactionByNonce({ publicClient, entry, latestBlock }) {
  const first = toSafeInteger(entry.createdBlock ?? 0, 'submitted transaction creation block');
  const last = toSafeInteger(latestBlock.number, 'latest block number');
  if (last < first || last - first > 10_000) throw new Error('Cannot safely reconcile submitted transaction: block scan is out of range');
  for (let number = first; number <= last; ++number) {
    const block = await publicClient.getBlock({ blockNumber: BigInt(number), includeTransactions: true });
    for (const transaction of block?.transactions || []) {
      if (!transaction || typeof transaction === 'string' || transaction.nonce === undefined) continue;
      if (String(transaction.from).toLowerCase() !== String(entry.from).toLowerCase()) continue;
      if (toBigInt(transaction.nonce, 'chain transaction nonce') !== toBigInt(entry.nonce, 'submitted transaction nonce')) continue;
      if (String(transaction.to ?? '').toLowerCase() !== String(entry.to ?? '').toLowerCase() || String(transaction.input).toLowerCase() !== String(entry.data).toLowerCase()) {
        throw new Error('Submitted transaction nonce was reused with different calldata; refusing to reconcile');
      }
      return transaction;
    }
  }
  return null;
}

export async function executeDeploymentSubmission({
  state, stateFile, publicClient, wallet, entry, request, persist = () => {},
}) {
  const save = () => { persist(); if (stateFile) saveDeploymentState(stateFile, state); };
  let submitted = entry;
  if (!submitted.hash) {
    const expectedNonce = toBigInt(submitted.nonce, 'submitted transaction nonce');
    const latestNonce = toBigInt(await publicClient.getTransactionCount({ address: submitted.from, blockTag: 'latest' }), 'latest transaction nonce');
    const pendingNonce = toBigInt(await publicClient.getTransactionCount({ address: submitted.from, blockTag: 'pending' }), 'pending transaction nonce');
    if (pendingNonce > latestNonce) throw new Error('A transaction is pending without its hash; refusing to issue another transaction');
    if (latestNonce < expectedNonce) throw new Error('RPC nonce is behind the submitted transaction nonce');
    if (latestNonce > expectedNonce) {
      const latestBlock = await publicClient.getBlock({ blockTag: 'latest' });
      const transaction = await findTransactionByNonce({ publicClient, entry: submitted, latestBlock });
      if (!transaction) throw new Error(`Unable to reconcile submitted transaction ${submitted.label}; refusing to resubmit`);
      submitted.hash = assertHash(transaction.hash, 'recovered transaction hash');
      save();
    }
  }
  if (!submitted.hash) {
    if (submitted.kind === 'token' && state.tokenDistribution.completed.some(item => item.recipient.toLowerCase() === submitted.recipient.toLowerCase())) {
      state.submitted = state.submitted.filter(item => item !== submitted && (submitted.id ? item.id !== submitted.id : item.hash !== submitted.hash));
      save();
      return;
    }
    if (!request) throw new Error(`Missing request data for submitted transaction ${submitted.label}`);
    const transactionRequest = submitted.deploy
      ? { abi: request.abi, bytecode: request.bytecode, gas: toBigInt(submitted.gas, 'submitted transaction gas'), nonce: toBigInt(submitted.nonce, 'submitted transaction nonce') }
      : { ...request, gas: toBigInt(submitted.gas, 'submitted transaction gas'), nonce: toBigInt(submitted.nonce, 'submitted transaction nonce') };
    submitted.hash = assertHash(submitted.deploy ? await wallet.deployContract(transactionRequest) : await wallet.writeContract(transactionRequest), 'submitted transaction hash');
    save();
  }
  if (typeof publicClient.waitForTransactionReceipt === 'function') await publicClient.waitForTransactionReceipt({ hash: submitted.hash, confirmations: 1 });
  const transaction = await publicClient.getTransaction({ hash: submitted.hash });
  const receipt = await publicClient.getTransactionReceipt({ hash: submitted.hash });
  if (!transaction || !receipt) throw new Error(`Submitted transaction ${submitted.hash} is not yet reconciled`);
  if (submitted.from && String(transaction.from).toLowerCase() !== String(submitted.from).toLowerCase()) throw new Error('Submitted transaction sender mismatch');
  if (submitted.to && String(transaction.to ?? '').toLowerCase() !== String(submitted.to).toLowerCase()) throw new Error('Submitted transaction destination mismatch');
  if (submitted.data && String(transaction.input).toLowerCase() !== String(submitted.data).toLowerCase()) throw new Error('Submitted transaction calldata mismatch');
  if (submitted.nonce !== undefined && transaction.nonce !== undefined && toBigInt(transaction.nonce, 'transaction nonce') !== toBigInt(submitted.nonce, 'submitted transaction nonce')) throw new Error('Submitted transaction nonce mismatch');
  const row = await recordTransaction(publicClient, submitted.hash, submitted.label, { kind: submitted.kind });
  applyDeploymentReceipt(state, submitted, row);
  state.submitted = state.submitted.filter(item => item !== submitted && (submitted.id ? item.id !== submitted.id : item.hash !== submitted.hash));
  save();
  return row;
}

export function createDeploymentState({ config, bootstrapConfig, plan, digest, chainId, genesisHash, tokenReceipt, productionRecords }) {
  if (genesisHash !== null) assertHash(genesisHash, 'genesisHash');
  else if (chainId === 31337) throw new Error('Local deployment state requires a genesis hash');
  const totalPages = Math.ceil(bootstrapConfig.calendar.length / 4) + Math.ceil(bootstrapConfig.subgroups.length / 4) + Math.ceil(bootstrapConfig.members.length / 4) + Math.ceil(bootstrapConfig.successors.length / 8);
  const expectedRecipients = plan.tokenWillDeploy ? [...new Set([...config.initialMembers.map(member => member.key.toLowerCase()), plan.deployer.toLowerCase()])] : [];
  return jsonSafe({
    kind: 'tandapay-deployment-in-progress', version: 1, status: 'LOADING', updatedAt: new Date().toISOString(),
    chainId, genesisHash, config: sanitizeConfig(config), bootstrapConfig,
    deployer: plan.deployer, deployerNonce: plan.deployerNonce,
    requestedTokenAddress: config.tokenAddress, tokenWillDeploy: plan.tokenWillDeploy,
    plan: {
      factory: plan.factory, community: plan.community, token: plan.token, libraries: plan.libraries,
      constructorArgs: plan.constructorArgs, graphSha256: plan.graphSha256,
      tandaPayFactoryNonce: plan.tandaPayFactoryNonce, factoryNonceAfterDeployment: plan.factoryNonceAfterDeployment,
    },
    digest, tokenReceipt, creationReceipts: productionRecords,
    production: { total: plan.rows.length + (plan.tokenWillDeploy ? 1 : 0), nextIndex: 0, complete: false },
    bootstrap: { totalPages, nextPage: 0, confirmedPages: 0, phase: 0 },
    bootstrapReceipts: [], submitted: [],
    tokenDistribution: { expectedRecipients, completed: [], complete: false },
  });
}

export function saveDeploymentState(file, state) {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n');
  fs.renameSync(temporary, file);
  return file;
}

export function loadDeploymentState(file) {
  const state = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!state.production && state.kind === 'tandapay-deployment-in-progress') {
    const total = 18 + (state.tokenWillDeploy ? 1 : 0);
    state.production = { total, nextIndex: Number(Boolean(state.tokenReceipt)) + (state.creationReceipts || []).filter(Boolean).length, complete: false };
    state.production.complete = state.production.nextIndex === total;
  }
  validateDeploymentState(state);
  return state;
}

export function validateDeploymentState(state) {
  if (!state || state.kind !== 'tandapay-deployment-in-progress' || state.version !== 1) throw new Error('Invalid in-progress deployment state');
  if (!state.config || !state.bootstrapConfig || !state.plan || !state.bootstrap || !state.tokenDistribution || !state.production || !Array.isArray(state.creationReceipts)) throw new Error('In-progress deployment state is incomplete');
  assertAddress(state.deployer, 'state.deployer');
  assertAddress(state.requestedTokenAddress, 'state.requestedTokenAddress');
  assertAddress(state.plan.factory, 'state.plan.factory');
  assertAddress(state.plan.community, 'state.plan.community');
  assertAddress(state.plan.token, 'state.plan.token');
  if (state.genesisHash !== null) assertHash(state.genesisHash, 'state.genesisHash');
  else if (state.chainId === 31337) throw new Error('Local deployment state requires a genesis hash');
  assertHash(state.digest, 'state.digest');
  if (typeof state.tokenWillDeploy !== 'boolean') throw new Error('state.tokenWillDeploy must be boolean');
  const productionTotal = toSafeInteger(state.production.total, 'production.total');
  const productionNext = toSafeInteger(state.production.nextIndex, 'production.nextIndex');
  const recordedProduction = Number(Boolean(state.tokenReceipt)) + state.creationReceipts.filter(Boolean).length;
  if (productionTotal !== 18 + (state.tokenWillDeploy ? 1 : 0) || productionNext !== recordedProduction || productionNext > productionTotal || typeof state.production.complete !== 'boolean' || state.production.complete !== (productionNext === productionTotal)) throw new Error('In-progress production counters are invalid');
  if (!['LOADING', 'READY', 'ACTIVATED'].includes(state.status)) throw new Error('In-progress deployment status is invalid');
  const totalPages = toSafeInteger(state.bootstrap.totalPages, 'bootstrap.totalPages');
  const nextPage = toSafeInteger(state.bootstrap.nextPage, 'bootstrap.nextPage');
  const confirmedPages = toSafeInteger(state.bootstrap.confirmedPages, 'bootstrap.confirmedPages');
  const phase = toSafeInteger(state.bootstrap.phase, 'bootstrap.phase');
  if (totalPages <= 0 || nextPage < 0 || nextPage > totalPages || confirmedPages !== nextPage) throw new Error('In-progress bootstrap counters are invalid');
  if (nextPage < totalPages && (phase !== 0 && phase !== 1 || state.status !== 'LOADING')) throw new Error('In-progress bootstrap phase/status is inconsistent');
  if (nextPage === totalPages && phase === 2 && state.status !== 'READY') throw new Error('READY state must have phase 2');
  if (nextPage === totalPages && phase === 3 && state.status !== 'ACTIVATED') throw new Error('ACTIVATED state must have phase 3');
  if (nextPage === totalPages && phase !== 2 && phase !== 3) throw new Error('Final-page state must be READY or ACTIVATED');
  if (!Array.isArray(state.submitted) || !Array.isArray(state.bootstrapReceipts) || !Array.isArray(state.tokenDistribution.completed) || !Array.isArray(state.tokenDistribution.expectedRecipients)) throw new Error('In-progress receipt lists are invalid');
  for (const entry of state.submitted) {
    if (!entry || typeof entry !== 'object' || !['production', 'bootstrap', 'token'].includes(entry.kind)) throw new Error('In-progress submitted transaction is invalid');
    if (entry.hash) assertHash(entry.hash, 'submitted transaction hash');
    else {
      if (!entry.id) throw new Error('Hashless submitted transaction requires an id');
      assertAddress(entry.from, 'submitted transaction sender');
      if (!entry.deploy) assertAddress(entry.to, 'submitted transaction destination');
      else if (entry.to !== null) throw new Error('Submitted contract creation must have no destination');
      if (typeof entry.data !== 'string' || !/^0x[0-9a-fA-F]*$/.test(entry.data) || (entry.data.length - 2) % 2) throw new Error('Submitted transaction calldata is invalid');
      toBigInt(entry.nonce, 'submitted transaction nonce');
      toBigInt(entry.gas, 'submitted transaction gas');
    }
  }
  const recipients = state.tokenDistribution.completed.map(row => String(row.recipient).toLowerCase());
  if (new Set(recipients).size !== recipients.length) throw new Error('In-progress token distribution repeats a recipient');
  if (typeof state.tokenDistribution.complete !== 'boolean') throw new Error('In-progress token distribution completion flag is invalid');
  return true;
}

export async function resumeDeploymentFromState({ stateFile, config, account, publicClient, wallet, gasCap = 4_000_000n, tokenArtifact, factoryArtifact, tandaPayAbi, root = DEFAULT_ROOT, genesisHash }) {
  assertGasValue(gasCap, 'resume gas cap');
  const state = loadDeploymentState(stateFile);
  if (!account?.address || String(account.address).toLowerCase() !== String(state.deployer).toLowerCase()) throw new Error('Resume signer does not match the recorded deployer');
  if (config && config.chainId !== state.chainId) throw new Error('Record/config chain mismatch');
  if (config) for (const key of ['timeZone', 'communityId', 'charterHash']) if (String(config[key]).toLowerCase() !== String(state.config[key]).toLowerCase()) throw new Error(`Record/config ${key} mismatch`);
  if (await publicClient.getChainId() !== state.chainId) throw new Error('RPC chain ID mismatch');
  const latest = await publicClient.getBlock({ blockTag: 'latest' });
  assertBlockGasLimit(latest, 'latest block', gasCap);
  const latestNonce = toBigInt(await publicClient.getTransactionCount({ address: state.deployer, blockTag: 'latest' }), 'latest transaction nonce');
  const pendingNonce = toBigInt(await publicClient.getTransactionCount({ address: state.deployer, blockTag: 'pending' }), 'pending transaction nonce');
  if (pendingNonce > latestNonce) throw new Error('A transaction is pending without its hash; refusing to resume');
  if (genesisHash !== undefined) {
    assertHash(genesisHash, 'expected genesis hash');
    if (state.genesisHash && String(state.genesisHash).toLowerCase() !== String(genesisHash).toLowerCase()) throw new Error('Expected genesis hash differs from the recorded deployment');
    if (!state.genesisHash) { state.genesisHash = genesisHash; saveDeploymentState(stateFile, state); }
  } else if (state.genesisHash) {
    const genesis = await publicClient.getBlock({ blockNumber: 0n });
    if (String(genesis.hash).toLowerCase() !== String(state.genesisHash).toLowerCase()) throw new Error('RPC genesis hash differs from the recorded deployment');
  }
  const plan = buildDeploymentPlan({
    root, deployer: state.deployer, deployerNonce: state.deployerNonce,
    chainId: state.chainId, tokenWillDeploy: state.tokenWillDeploy, tokenAddress: state.requestedTokenAddress,
    deployTestToken: state.tokenWillDeploy,
    timeZone: state.config.timeZone, communityId: state.config.communityId, charterHash: state.config.charterHash,
  });
  if (plan.factory.toLowerCase() !== state.plan.factory.toLowerCase() || plan.community.toLowerCase() !== state.plan.community.toLowerCase() || plan.token.toLowerCase() !== state.plan.token.toLowerCase() || JSON.stringify(plan.libraries) !== JSON.stringify(state.plan.libraries)) throw new Error('In-progress plan identity mismatch');
  const digest = computeBootstrapDigest({
    chainId: state.chainId, communityAddress: plan.community, tokenAddress: plan.token,
    deployerAgent: plan.deployer, communityId: state.config.communityId, charterHash: state.config.charterHash,
    timeZone: state.config.timeZone, config: state.bootstrapConfig,
  });
  if (digest.toLowerCase() !== String(state.digest).toLowerCase()) throw new Error('In-progress digest mismatch');
  if (!factoryArtifact) factoryArtifact = readArtifact(root, 'contracts/Deploy.s.sol:DeployerFactory');
  const productionRequestForEntry = entry => {
    if (entry.production === 'token') return { deploy: true, abi: tokenArtifact.abi, bytecode: tokenArtifact.bytecode.object };
    const row = plan.rows[entry.rowIndex];
    if (!row) throw new Error('Submitted production receipt has an invalid plan position');
    return row.route === 'create'
      ? { deploy: true, abi: factoryArtifact.abi, bytecode: row.initcode }
      : { address: plan.factory, abi: FACTORY_ABI, functionName: 'create', args: [row.name === 'TandaPay' ? row.completeInitcode : row.initcode] };
  };
  for (const entry of [...state.submitted.filter(item => item.kind === 'production')]) await executeDeploymentSubmission({
    state, stateFile, publicClient, wallet, entry, request: entry.hash ? undefined : productionRequestForEntry(entry),
  });
  if (!state.production.complete) {
    const submitProduction = async (request, meta) => {
      const entry = await prepareDeploymentTransaction({
        ...request, publicClient, from: plan.deployer, gasCap, label: meta.label, kind: 'production',
        production: meta.production, rowIndex: meta.rowIndex, receiptKind: meta.receiptKind,
      });
      state.submitted.push(entry);
      saveDeploymentState(stateFile, state);
      await executeDeploymentSubmission({ state, stateFile, publicClient, wallet, entry, request });
      return entry.hash;
    };
    const production = await deployProductionPlan({
      plan, publicClient, wallet, tokenArtifact, factoryArtifact, gasCap,
      records: state.creationReceipts, tokenReceipt: state.tokenReceipt, submit: submitProduction,
    });
    state.tokenReceipt = production.tokenReceipt;
    state.creationReceipts = production.records;
    state.production.nextIndex = Number(Boolean(state.tokenReceipt)) + state.creationReceipts.filter(Boolean).length;
    state.production.complete = true;
    saveDeploymentState(stateFile, state);
  }
  verifyPlanReceipts(plan, state.creationReceipts);
  await verifyDeployedCode(plan, publicClient);
  const abiConfig = toAbiInitializeConfig(state.bootstrapConfig);
  const pages = buildBootstrapPages(state.bootstrapConfig, digest);
  const requestForEntry = entry => {
    if (entry.kind === 'token') return { address: plan.token, abi: tokenArtifact.abi, functionName: 'mint', args: [entry.recipient, 1_000_000n * 10n ** 18n] };
    if (entry.functionName === 'beginBootstrap') return { address: plan.community, abi: tandaPayAbi, functionName: 'beginBootstrap', args: [abiConfig, digest] };
    if (entry.functionName === 'applyBootstrapPages') return { address: plan.community, abi: tandaPayAbi, functionName: 'applyBootstrapPages', args: [digest, pages.slice(entry.pageIndex, entry.pageIndex + 3)] };
    if (entry.functionName === 'activateBootstrap') return { address: plan.community, abi: tandaPayAbi, functionName: 'activateBootstrap', args: [digest] };
    throw new Error(`Unknown submitted bootstrap function ${entry.functionName}`);
  };
  const submit = async request => {
    const entry = await prepareDeploymentTransaction({
      ...request, publicClient, from: plan.deployer, gasCap,
      label: request.label, kind: request.kind, recordedFunction: request.functionName,
      pageIndex: request.pageIndex, recipient: request.recipient,
    });
    state.submitted.push(entry);
    saveDeploymentState(stateFile, state);
    await executeDeploymentSubmission({ state, stateFile, publicClient, wallet, entry, request: {
      address: request.address, abi: request.abi, functionName: request.functionName, args: request.args,
    } });
  };
  const totalPages = pages.length;
  const zeroDigest = `0x${'0'.repeat(64)}`;
  const expectedCounts = {
    foundersLoaded: state.bootstrapConfig.members.length,
    subgroupsLoaded: state.bootstrapConfig.subgroups.length,
    successorsLoaded: state.bootstrapConfig.successors.length,
    calendarMonthsLoaded: state.bootstrapConfig.calendar.length,
  };
  const readStatus = () => publicClient.readContract({ address: plan.community, abi: tandaPayAbi, functionName: 'bootstrapStatus' });
  const validateStatus = (value, { allowNone = false } = {}) => {
    const phase = toSafeInteger(value.phase, 'bootstrap.phase');
    const nextPage = toSafeInteger(value.nextPage, 'bootstrap.nextPage');
    const remoteTotalPages = toSafeInteger(value.totalPages, 'bootstrap.totalPages');
    if (phase === 0) {
      if (!allowNone) throw new Error('Bootstrap is still uninitialized after beginBootstrap');
      if (String(value.digest).toLowerCase() !== zeroDigest || nextPage !== 0 || remoteTotalPages !== 0) throw new Error('Uninitialized bootstrap status must have zero digest and progress');
      for (const [key, expected] of Object.entries(expectedCounts)) if (toSafeInteger(value[key], `bootstrap.${key}`) !== 0) throw new Error(`Uninitialized bootstrap.${key} must be zero`);
      return;
    }
    if (![1, 2, 3].includes(phase)) throw new Error(`Unexpected on-chain bootstrap phase ${phase}`);
    if (String(value.digest).toLowerCase() !== digest.toLowerCase()) throw new Error('On-chain bootstrap digest differs from the committed config');
    if (remoteTotalPages !== totalPages) throw new Error('On-chain page count differs from committed state');
    for (const [key, expected] of Object.entries(expectedCounts)) if (toSafeInteger(value[key], `bootstrap.${key}`) !== expected) throw new Error(`On-chain bootstrap.${key} differs from committed config`);
    if (phase === 1 && nextPage >= totalPages) throw new Error('Loading bootstrap phase cannot be at the final page');
    if ((phase === 2 || phase === 3) && nextPage !== totalPages) throw new Error('Ready/activated bootstrap phase must be at the final page');
  };
  let status = await readStatus();
  validateStatus(status, { allowNone: true });
  if (toSafeInteger(status.phase, 'bootstrap.phase') === 0) {
    if (state.bootstrap.nextPage !== 0 || state.bootstrapReceipts.length !== 0) throw new Error('Local bootstrap progress disagrees with uninitialized remote state');
    for (const entry of [...state.submitted.filter(item => item.kind !== 'production')]) {
      if (entry.functionName !== 'beginBootstrap') throw new Error('Uninitialized remote state cannot have page, activation, or mint intent');
      await executeDeploymentSubmission({ state, stateFile, publicClient, wallet, entry, request: entry.hash ? undefined : requestForEntry(entry) });
    }
    status = await readStatus();
    validateStatus(status, { allowNone: true });
    if (toSafeInteger(status.phase, 'bootstrap.phase') === 0) await submit({
      address: plan.community, abi: tandaPayAbi, functionName: 'beginBootstrap', args: [abiConfig, digest],
      label: 'beginBootstrap', kind: 'bootstrap',
    });
    status = await readStatus();
    validateStatus(status);
  } else {
    const hasBegin = state.bootstrapReceipts.some(row => row.functionName === 'beginBootstrap') || state.submitted.some(entry => entry.functionName === 'beginBootstrap');
    if (!hasBegin) throw new Error('Local bootstrap history is missing beginBootstrap');
    if (toSafeInteger(status.nextPage, 'bootstrap.nextPage') < state.bootstrap.nextPage) throw new Error('On-chain bootstrap progress is behind recorded receipts');
    for (const entry of [...state.submitted.filter(item => item.kind !== 'production')]) {
      if (entry.kind === 'token' && toSafeInteger(status.phase, 'bootstrap.phase') !== 3) throw new Error('Token distribution intent exists before bootstrap activation');
      await executeDeploymentSubmission({ state, stateFile, publicClient, wallet, entry, request: entry.hash ? undefined : requestForEntry(entry) });
    }
    status = await readStatus();
    validateStatus(status);
    if (toSafeInteger(status.nextPage, 'bootstrap.nextPage') !== state.bootstrap.nextPage) throw new Error('On-chain bootstrap progress differs from recorded receipts');
  }
  state.bootstrap.confirmedPages = state.bootstrap.nextPage;
  if (toSafeInteger(status.phase, 'bootstrap.phase') === 3) {
    state.bootstrap.phase = 3;
    state.status = 'ACTIVATED';
  } else if (state.bootstrap.nextPage === totalPages) {
    state.bootstrap.phase = 2;
    state.status = 'READY';
  } else {
    state.bootstrap.phase = 1;
    state.status = 'LOADING';
  }
  saveDeploymentState(stateFile, state);
  for (let nextPage = state.bootstrap.nextPage; nextPage < totalPages; nextPage += 3) {
    await submit({
      address: plan.community, abi: tandaPayAbi, functionName: 'applyBootstrapPages',
      args: [digest, pages.slice(nextPage, nextPage + 3)], label: `applyBootstrapPages:${nextPage}`,
      kind: 'bootstrap', pageIndex: nextPage,
    });
  }
  if (state.status !== 'ACTIVATED') {
    state.bootstrap.nextPage = totalPages; state.bootstrap.confirmedPages = totalPages; state.bootstrap.phase = 2; state.status = 'READY';
    saveDeploymentState(stateFile, state);
  }
  status = await publicClient.readContract({ address: plan.community, abi: tandaPayAbi, functionName: 'bootstrapStatus' });
  if (toSafeInteger(status.phase, 'bootstrap.phase') === 2) await submit({
    address: plan.community, abi: tandaPayAbi, functionName: 'activateBootstrap', args: [digest],
    label: 'activateBootstrap', kind: 'bootstrap',
  });
  const finalStatus = await publicClient.readContract({ address: plan.community, abi: tandaPayAbi, functionName: 'bootstrapStatus' });
  if (toSafeInteger(finalStatus.phase, 'bootstrap.phase') !== 3) throw new Error(`Bootstrap did not activate: phase ${finalStatus.phase}`);
  state.bootstrap.phase = 3; state.status = 'ACTIVATED'; saveDeploymentState(stateFile, state);
  const completed = new Set(state.tokenDistribution.completed.map(row => row.recipient.toLowerCase()));
  for (const recipient of state.tokenDistribution.expectedRecipients) if (!completed.has(recipient)) {
    await submit({
      address: plan.token, abi: tokenArtifact.abi, functionName: 'mint', args: [recipient, 1_000_000n * 10n ** 18n],
      label: `TestToken mint ${recipient}`, kind: 'token', recipient,
    });
    completed.add(recipient);
  }
  state.tokenDistribution.complete = true;
  saveDeploymentState(stateFile, state);
  const tokenDecision = { chainId: state.chainId, tokenWillDeploy: state.tokenWillDeploy, tokenAddress: state.requestedTokenAddress, deployTestToken: state.config.deployTestToken === true };
  const result = {
    plan, config: { ...state.config, tokenAddress: plan.token }, bootstrapConfig: state.bootstrapConfig,
    tokenDecision, tokenReceipt: state.tokenReceipt, productionRecords: state.creationReceipts,
    bootstrapRecords: state.bootstrapReceipts, tokenDistribution: state.tokenDistribution.completed,
    setupReceipts: [...(state.tokenReceipt ? [state.tokenReceipt] : []), ...state.creationReceipts, ...state.bootstrapReceipts],
    receipts: [...(state.tokenReceipt ? [state.tokenReceipt] : []), ...state.creationReceipts, ...state.bootstrapReceipts, ...state.tokenDistribution.completed],
    digest,
  };
  return { state, result };
}
