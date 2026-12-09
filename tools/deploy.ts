import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, encodeAbiParameters, getCreateAddress, http, keccak256, formatEther, stringToHex, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { buildInitializeConfig } from './bootstrap-config';
import { resolveSigning } from './signing';
import { assertCommunityLimits, communitySchema, validateSchema } from './schema';

const erc20Abi = [
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
] as const;
const testTokenMintAbi = [{ type: 'function', name: 'mint', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [] }] as const;
const tandaAbi = [
  { type: 'function', name: 'MAX_MEMBERS', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'MAX_SUBGROUPS', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'token', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'communityId', stateMutability: 'view', inputs: [], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'charterHash', stateMutability: 'view', inputs: [], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'baseState', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'monthCount', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'calendarMonthsRemaining', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'bootstrapStatus', stateMutability: 'view', inputs: [], outputs: [{ type: 'tuple', name: '', components: [
    { name: 'digest', type: 'bytes32' }, { name: 'phase', type: 'uint8' },
    { name: 'nextPage', type: 'uint32' }, { name: 'totalPages', type: 'uint32' },
    { name: 'foundersLoaded', type: 'uint32' }, { name: 'subgroupsLoaded', type: 'uint32' },
    { name: 'successorsLoaded', type: 'uint32' }, { name: 'calendarMonthsLoaded', type: 'uint32' },
  ] }] },
] as const;
const factoryAbi = [{ type: 'function', name: 'owner', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] }] as const;
const PRESETS: Record<string, { chainId: number; name: string; explorerUrl: string }> = {
  local: { chainId: 31337, name: 'Anvil', explorerUrl: '' },
  testnet: { chainId: 84532, name: 'Base Sepolia', explorerUrl: 'https://sepolia.basescan.org' },
  base: { chainId: 8453, name: 'Base', explorerUrl: 'https://basescan.org' },
  polygon: { chainId: 137, name: 'Polygon', explorerUrl: 'https://polygonscan.com' },
};
const LIBRARIES = ['TandaPayLifecycleLib', 'TandaPayMemberLib', 'TandaPayClaimLib', 'TandaPaySettlementLib', 'TandaPayRoleLib', 'TandaPayViewLib', 'TandaPayBootstrapLib'] as const;

type Args = Record<string, string>;
function parseArgs(argv: string[]): Args {
  const args: Args = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) {
    const key = argv[i].slice(2); const next = argv[i + 1];
    if (next && !next.startsWith('--')) { args[key] = next; i++; } else args[key] = 'true';
  }
  return args;
}
const CREATE_TX_GAS_CAP = 8_000_000n;
const BASE_TX_GAS_CAP = 4_000_000n;
const TEST_TOKEN_FUNDING = 1_000_000n * 10n ** 18n;
function isCreationTransaction(tx: any) {
  return tx?.transactionType === 'CREATE' || (tx?.contractName === 'DeployerFactory' && tx?.function === 'create') || /CREATE/i.test(`${tx?.contractName || ''} ${tx?.function || ''}`);
}
function assertTransactionGasLimit(gas: bigint | string | number | undefined, label: string, cap = BASE_TX_GAS_CAP) {
  const limit = gas === undefined ? 0n : BigInt(gas);
  if (limit === 0n || limit > cap) throw new Error(`${label} gas limit ${limit} exceeds cap ${cap}`);
}
function assertBroadcastGasLimits(broadcast: any) {
  for (const tx of broadcast.transactions || []) assertTransactionGasLimit(tx.transaction?.gas, `${tx.contractName || 'transaction'} ${tx.function || ''}`.trim(), isCreationTransaction(tx) ? CREATE_TX_GAS_CAP : BASE_TX_GAS_CAP);
}
function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env) {
  const result = spawnSync(command, args, { cwd: process.cwd(), env, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
}
function sanitize(config: any) {
  const clone = JSON.parse(JSON.stringify(config));
  for (const key of Object.keys(clone)) if (key !== 'secretary' && /private|secret|api.?key|mnemonic|password/i.test(key)) delete clone[key];
  return clone;
}
function validateRoster(config: any) {
  const keys = new Set(config.initialMembers.map((member: any) => member.key.toLowerCase()));
  if (keys.size !== config.initialMembers.length) throw new Error('Founder keys must be unique');
  const counts = new Map<number, number>();
  config.initialMembers.forEach((member: any) => counts.set(member.subgroupId, (counts.get(member.subgroupId) || 0) + 1));
  for (const group of config.initialSubgroups) {
    const leader = config.initialMembers[group.leaderMemberId - 1];
    if (!leader) throw new Error(`Leader member ${group.leaderMemberId} does not exist`);
    const count = counts.get(leader.subgroupId) || 0;
    if (count < 4 || count > 7) throw new Error(`Leader ${group.leaderMemberId}'s subgroup must contain 4–7 founders`);
  }
  if (config.successorMemberIds.some((id: number) => id > config.initialMembers.length)) throw new Error('Successor member ID out of range');
}

function linkInitcode(object: string, name: string, libraries: Record<string, Address>): string {
  let linked = object;
  for (const [library, address] of Object.entries(libraries)) {
    const marker = `__$${keccak256(stringToHex(`contracts/TandaPay.sol:${library}`)).slice(2, 36)}$__`;
    linked = linked.split(marker).join(address.slice(2).toLowerCase());
  }
  if (linked.includes('__$')) throw new Error(`Unlinked placeholder remains in ${name}`);
  return linked;
}
async function prelinkDeployment(config: any, client: ReturnType<typeof createPublicClient>, deployer: Address) {
  const nonce = BigInt(await client.getTransactionCount({ address: deployer }));
  const tokenWillDeploy = (config.chainId === 31337 && config.tokenAddress.toLowerCase() === `0x${'0'.repeat(40)}`) || config.deployTestToken;
  const factory = getCreateAddress({ from: deployer, nonce: nonce + (tokenWillDeploy ? 1n : 0n) });
  const libraries = Object.fromEntries(LIBRARIES.map((name, index) => [name, getCreateAddress({ from: factory, nonce: BigInt(index + 1) })])) as Record<string, Address>;
  const dir = mkdtempSync(path.join(tmpdir(), 'tandapay-linked-'));
  LIBRARIES.forEach((name, index) => {
    const artifact = JSON.parse(readFileSync(path.resolve(`out/TandaPay.sol/${name}.json`), 'utf8'));
    const object = linkInitcode(artifact.bytecode.object, name, libraries);
    writeFileSync(path.join(dir, `${index}.json`), JSON.stringify({ bytecode: { object } }));
  });
  const tokenAddress = tokenWillDeploy ? getCreateAddress({ from: deployer, nonce }) : config.tokenAddress as Address;
  const artifact = JSON.parse(readFileSync(path.resolve('out/TandaPay.sol/TandaPay.json'), 'utf8'));
  const linked = linkInitcode(artifact.bytecode.object, 'TandaPay', libraries);
  const args = encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'string' }, { type: 'bytes32' }, { type: 'bytes32' }], [tokenAddress, deployer, config.timeZone, config.communityId, config.charterHash]);
  const communityFile = path.join(dir, 'community.json');
  writeFileSync(communityFile, JSON.stringify({ bytecode: { object: linked + args.slice(2) } }));
  return { LINKED_LIB_DIR: dir, LINKED_COMMUNITY_FILE: communityFile, EXPECTED_FACTORY: factory, EXPECTED_TOKEN: tokenAddress };
}

async function deploy() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.config) throw new Error('--config <community-config.json> is required');
  const config = JSON.parse(readFileSync(path.resolve(args.config), 'utf8'));
  validateSchema(config, communitySchema()); validateRoster(config);
  const preset = PRESETS[config.chain];
  if (!preset || preset.chainId !== config.chainId) throw new Error(`Chain-ID mismatch for ${config.chain}`);
  if (args.chain && args.chain !== config.chain) throw new Error(`--chain ${args.chain} does not match config chain ${config.chain}`);
  try { new Intl.DateTimeFormat('en-US', { timeZone: config.timeZone }); } catch { throw new Error('Invalid IANA timeZone'); }
  if (config.chainId === 84532 && config.deployTestToken && config.testOnly !== true) throw new Error('Base Sepolia TestToken deployment requires "testOnly": true');
  const chain = defineChain({ id: config.chainId, name: preset.name, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [config.rpcUrl] } } });
  const client = createPublicClient({ chain, transport: http(config.rpcUrl, { timeout: 20_000, retryCount: 3, retryDelay: 500 }) });
  if (await client.getChainId() !== config.chainId) throw new Error('RPC eth_chainId differs from config chainId');
  const latestBlock = await client.getBlock({ blockTag: 'latest' });
  console.log(`RPC chain ${config.chainId} gas limit ${latestBlock.gasLimit}`);
  const signing = resolveSigning({ chainId: config.chainId, args });
  let deployerAccount: `0x${string}` | undefined;
  const rawKey = signing.args[0] === '--private-key' ? signing.args[1] : undefined;
  if (rawKey) deployerAccount = privateKeyToAccount(rawKey as `0x${string}`).address;
  if (signing.mode === 'BASE_SEPOLIA_TEST_PRIVATE_KEY_FILE') {
    if (!deployerAccount) throw new Error('Test signer resolution failed');
    const balance = await client.getBalance({ address: deployerAccount });
    console.log(`Base Sepolia test account ${deployerAccount}: ${formatEther(balance)} ETH`);
    if (balance === 0n) throw new Error('Dedicated test account has zero ETH on Base Sepolia (84532); fund this exact address on Base Sepolia');
  }
  if (!config.deployTestToken && config.chainId !== 31337) {
    const tokenCode = await client.getCode({ address: config.tokenAddress as Address });
    if (!tokenCode || tokenCode === '0x') throw new Error('Token address has no code');
    const [decimals, symbol] = await Promise.all([
      client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'decimals' }),
      client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'symbol' }),
    ]);
    if (Number(decimals) !== 18 || String(symbol) !== config.tokenSymbol) throw new Error(`Token identity mismatch: expected DAI_18/${config.tokenSymbol}, got decimals=${decimals}, symbol=${symbol}`);
  } else if (config.deployTestToken && config.chainId !== 84532 && config.chainId !== 31337) throw new Error('Repository TestToken deployment is approved only for Base Sepolia testing');
  const init = buildInitializeConfig(config);
  const temp = mkdtempSync(path.join(tmpdir(), 'tandapay-deploy-'));
  const initFile = path.join(temp, 'initialize.json'); writeFileSync(initFile, JSON.stringify(init, null, 2));
  const testRecipients: string[] = config.initialMembers.map((member: any) => member.key);
  if (deployerAccount && !testRecipients.some((item: string) => item.toLowerCase() === deployerAccount.toLowerCase())) testRecipients.push(deployerAccount);
  const prelink = deployerAccount ? await prelinkDeployment(config, client, deployerAccount) : {};
  run('forge', ['script', 'contracts/script/Deploy.s.sol:Deploy', '--broadcast', '--non-interactive', '--rpc-url', config.rpcUrl, '--chain-id', String(config.chainId), ...signing.args], {
    ...signing.env, ...prelink, TOKEN_ADDRESS: config.tokenAddress, TIME_ZONE: config.timeZone, COMMUNITY_ID: config.communityId,
    CHARTER_HASH: config.charterHash, INITIALIZE: 'true', INIT_FILE: initFile,
    DEPLOY_TEST_TOKEN: config.deployTestToken ? 'true' : 'false',
  });
  const setupBroadcast = JSON.parse(readFileSync(path.resolve(`broadcast/Deploy.s.sol/${config.chainId}/run-latest.json`), 'utf8'));
  assertBroadcastGasLimits(setupBroadcast);
  const tokenDistribution: Array<{ recipient: string; hash: string; block: number; gasUsed: number; gasLimit: number }> = [];
  if (config.deployTestToken) {
    const key = signing.args[0] === '--private-key' ? signing.args[1] : undefined;
    if (!key) throw new Error('TestToken deployment requires the approved local/Base Sepolia test signer');
    const account = privateKeyToAccount(key as `0x${string}`);
    const wallet = createWalletClient({ account, chain, transport: http(config.rpcUrl, { timeout: 20_000, retryCount: 3, retryDelay: 500 }) });
    const broadcastPath = path.resolve(`broadcast/Deploy.s.sol/${config.chainId}/run-latest.json`);
    const broadcast = JSON.parse(readFileSync(broadcastPath, 'utf8'));
    const tokenTx = broadcast.transactions?.find((tx: any) => tx.contractName === 'DaiTestToken' && tx.contractAddress);
    if (!tokenTx) throw new Error('Could not locate deployed DaiTestToken');
    for (const recipient of [...new Set(testRecipients.map(item => item.toLowerCase()))]) {
      const hash = await wallet.writeContract({ address: tokenTx.contractAddress as Address, abi: testTokenMintAbi, functionName: 'mint', args: [recipient as Address, TEST_TOKEN_FUNDING] });
      const sent = await client.getTransaction({ hash });
      assertTransactionGasLimit(sent.gas, `TestToken mint ${recipient}`);
      const receipt = await client.waitForTransactionReceipt({ hash, confirmations: config.confirmations });
      if (receipt.status !== 'success') throw new Error(`TestToken mint failed for ${recipient}: ${hash}`);
      tokenDistribution.push({ recipient, hash, block: Number(receipt.blockNumber), gasUsed: Number(receipt.gasUsed), gasLimit: Number(sent.gas) });
    }
  }
  await verifyAndRecord(config, client, signing.mode, tokenDistribution, init);
}

async function verifyAndRecord(config: any, client: ReturnType<typeof createPublicClient>, signingMode: string, tokenDistribution: Array<{ recipient: string; hash: string; block: number; gasUsed: number; gasLimit: number }>, bootstrapConfig: any) {
  const broadcastPath = path.resolve(`broadcast/Deploy.s.sol/${config.chainId}/run-latest.json`);
  const broadcast = JSON.parse(readFileSync(broadcastPath, 'utf8'));
  assertBroadcastGasLimits(broadcast);
  for (const tx of tokenDistribution) assertTransactionGasLimit(tx.gasLimit, `TestToken mint ${tx.recipient}`);
  if (config.deployTestToken) {
    const tokenTx = broadcast.transactions?.find((tx: any) => tx.contractName === 'DaiTestToken' && tx.contractAddress);
    if (!tokenTx) throw new Error('Could not locate deployed DaiTestToken in broadcast record');
    config = { ...config, tokenAddress: tokenTx.contractAddress };
  }
  const [decimals, symbol] = await Promise.all([
    client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'decimals' }),
    client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'symbol' }),
  ]);
  if (Number(decimals) !== 18 || String(symbol) !== config.tokenSymbol) throw new Error(`Deployed token identity mismatch: expected DAI_18/${config.tokenSymbol}, got decimals=${decimals}, symbol=${symbol}`);
  if (config.deployTestToken) for (const member of config.initialMembers) {
    const balance = await client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'balanceOf', args: [member.key] });
    if (balance === 0n) throw new Error(`Test token distribution missing for ${member.key}`);
  }
  const factoryTx = broadcast.transactions?.find((tx: any) => tx.contractName === 'DeployerFactory' && tx.contractAddress);
  if (!factoryTx) throw new Error('Could not locate DeployerFactory in broadcast record');
  const factory = factoryTx.contractAddress as Address;
  const libraries = Object.fromEntries(LIBRARIES.map((name, index) => [name, getCreateAddress({ from: factory, nonce: BigInt(index + 1) })]));
  const communityAddress = getCreateAddress({ from: factory, nonce: 8n });
  const communityCode = await client.getCode({ address: communityAddress });
  const factoryOwner = await client.readContract({ address: factory, abi: factoryAbi, functionName: 'owner' });
  if (!communityCode || communityCode === '0x') throw new Error('Community contract code missing after deployment');
  for (const [name, address] of Object.entries(libraries)) {
    const code = await client.getCode({ address: address as Address });
    if (!code || code === '0x') throw new Error(`Linked library ${name} has no code at ${address}`);
  }
  const [token, communityId, charterHash, baseState, monthCount, monthsRemaining, bootstrap, maxMembers, maxSubgroups] = await Promise.all([
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'token' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'communityId' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'charterHash' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'baseState' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'monthCount' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'calendarMonthsRemaining' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'bootstrapStatus' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'MAX_MEMBERS' }),
    client.readContract({ address: communityAddress, abi: tandaAbi, functionName: 'MAX_SUBGROUPS' }),
  ]);
  assertCommunityLimits(config, Number(maxMembers), Number(maxSubgroups));
  if (String(token).toLowerCase() !== config.tokenAddress.toLowerCase() || String(communityId).toLowerCase() !== config.communityId.toLowerCase() || String(charterHash).toLowerCase() !== config.charterHash.toLowerCase()) throw new Error('Deployed immutable identity mismatch');
  if (Number(baseState) === 0 || Number(monthCount) < 24 || Number(monthsRemaining) < 24 || Number(bootstrap.phase) !== 3) throw new Error('Bootstrap activation/calendar verification failed');
  if (Number(bootstrap.foundersLoaded) !== config.initialMembers.length || Number(bootstrap.subgroupsLoaded) !== config.initialSubgroups.length || Number(bootstrap.successorsLoaded) !== config.successorMemberIds.length || Number(bootstrap.calendarMonthsLoaded) !== bootstrapConfig.calendar.length) throw new Error('Bootstrap progress does not match the committed configuration');
  const txs: Array<{ hash?: string; contractName: string | null; contractAddress: string | null; transactionType?: string | null; function?: string | null; block: number | null; gasUsed?: number; gasLimit?: number; status?: string }> = (broadcast.transactions || []).map((tx: any) => ({ hash: tx.hash, contractName: tx.contractName || null, contractAddress: tx.contractAddress || null, transactionType: tx.transactionType || null, function: tx.function || null, block: null, gasLimit: tx.transaction?.gas ? Number(BigInt(tx.transaction.gas)) : undefined }));
  for (const tx of txs) if (tx.hash) {
    try { const transaction = await client.getTransaction({ hash: tx.hash as `0x${string}` }); const receipt = await client.getTransactionReceipt({ hash: tx.hash as `0x${string}` }); tx.block = Number(receipt.blockNumber); tx.gasUsed = Number(receipt.gasUsed); tx.gasLimit = Number(transaction.gas); tx.status = receipt.status; } catch { /* retained as unverified */ }
  }
  const blocks = txs.map(tx => tx.block).filter((block: number | null) => block !== null) as number[];
  const deploymentBlock = blocks.length ? Math.min(...blocks) : 0;
  const constructorArgs = encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'string' }, { type: 'bytes32' }, { type: 'bytes32' }], [config.tokenAddress, factoryOwner, config.timeZone, config.communityId, config.charterHash]);
  const linkArgs = LIBRARIES.flatMap(lib => ['--libraries', `contracts/TandaPay.sol:${lib}:${libraries[lib]}`]);
  let explorer = config.chainId === 31337 ? 'NOT_APPLICABLE' : 'STOP: ETHERSCAN_API_KEY missing';
  if (config.chainId !== 31337 && process.env.ETHERSCAN_API_KEY) {
    for (const [name, address] of Object.entries(libraries)) run('forge', ['verify-contract', address, `contracts/TandaPay.sol:${name}`, '--chain-id', String(config.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, ...linkArgs]);
    run('forge', ['verify-contract', communityAddress, 'contracts/TandaPay.sol:TandaPay', '--chain-id', String(config.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, '--constructor-args', constructorArgs, ...linkArgs]);
    explorer = 'PASS';
  }
  const status = config.chainId === 31337 || explorer === 'PASS' ? 'PASS' : 'STOP';
  const record = {
    status, chainId: config.chainId, communityName: config.communityName, communityAddress, factory, deployer: factoryOwner,
    tokenAddress: config.tokenAddress, libraries,
    bytecodeHashes: { community: keccak256(communityCode), ...Object.fromEntries(await Promise.all(Object.entries(libraries).map(async ([name, address]) => [name, keccak256((await client.getCode({ address: address as Address }))!)]))) },
    transactions: txs, deploymentBlock, explorer, calendarMonths: Number(monthCount), confirmations: config.confirmations,
    networkGasLimit: Number((await client.getBlock({ blockTag: 'latest' })).gasLimit), tokenDistribution,
    creationGasCap: 8_000_000, transactionGasCap: 4_000_000, creationCapEnforced: true, transactionCapEnforced: true,
    maxMembers: Number(maxMembers), maxSubgroups: Number(maxSubgroups),
    bootstrap: { digest: bootstrap.digest, phase: Number(bootstrap.phase), nextPage: Number(bootstrap.nextPage), totalPages: Number(bootstrap.totalPages), foundersLoaded: Number(bootstrap.foundersLoaded), subgroupsLoaded: Number(bootstrap.subgroupsLoaded), successorsLoaded: Number(bootstrap.successorsLoaded), calendarMonthsLoaded: Number(bootstrap.calendarMonthsLoaded) },
    signingMode, calendarAuthority: 'Permissionless deterministic append using the immutable A01 timezone rule; caller-chosen or inexact timestamps revert.',
    config: sanitize(config), bootstrapConfig,
  };
  const dir = path.resolve(`deployments/${config.chainId}`); mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${config.communityName.replace(/[^a-z0-9_-]+/gi, '-')}.json`), JSON.stringify(record, null, 2));
  const runtimeFile = config.chainId === 31337 ? path.resolve('web/public/runtime-config.local.json') : path.resolve('web/public/runtime-config.json');
  writeFileSync(runtimeFile, JSON.stringify({
    mode: 'viem', chainId: config.chainId, rpcUrl: config.rpcUrl, communityAddress, tokenAddress: config.tokenAddress,
    deployerAgent: factoryOwner, communityId: config.communityId,
    tokenSymbol: config.tokenSymbol, tokenDecimals: 18, tokenProfile: 'DAI_18', communityName: config.communityName, explorerUrl: config.explorerUrl,
    evidenceBaseUrl: config.evidenceUrl || '', corpusUrl: config.corpusUrl || '', deploymentBlock, logChunkSize: config.logChunkSize || 10_000, confirmations: config.confirmations,
  }, null, 2));
  console.log(JSON.stringify(record, null, 2));
  if (status !== 'PASS') process.exitCode = 2;
}

deploy().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });

