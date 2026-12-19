import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, encodeFunctionData, http, keccak256, formatEther, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { buildInitializeConfig } from './bootstrap-config';
import { resolveSigning } from './signing';
import { assertCommunityLimits, communitySchema, validateSchema } from './schema';
import { verifyDeployedCode, assertBlockGasLimit, resolveTokenDeployment, toSafeInteger, PRODUCTION_LIBRARIES } from './deployment-plan.mjs';
import { runDeploymentWorkflow, validateDeploymentConfig } from './deployment-workflow.mjs';
import { buildDeploymentReport, validateDeploymentReport, writeDeploymentReport } from './deployment-report.mjs';

const erc20Abi = [
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
] as const;
const factoryAbi = [{ type: 'function', name: 'owner', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] }] as const;
const PRESETS: Record<string, { chainId: number; name: string; explorerUrl: string }> = {
  local: { chainId: 31337, name: 'Anvil', explorerUrl: '' },
  testnet: { chainId: 84532, name: 'Base Sepolia', explorerUrl: 'https://sepolia.basescan.org' },
  base: { chainId: 8453, name: 'Base', explorerUrl: 'https://basescan.org' },
  polygon: { chainId: 137, name: 'Polygon', explorerUrl: 'https://polygonscan.org' },
};
const TX_GAS_CAP = 4_000_000n;
const artifact = (file: string) => JSON.parse(readFileSync(path.resolve(file), 'utf8'));
const tandaAbi = artifact('out/TandaPay.sol/TandaPay.json').abi;

type Args = Record<string, string>;
function parseArgs(argv: string[]): Args {
  const args: Args = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) {
    const key = argv[i].slice(2); const next = argv[i + 1];
    if (next && !next.startsWith('--')) { args[key] = next; i++; } else args[key] = 'true';
  }
  return args;
}
function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env) {
  const result = spawnSync(command, args, { cwd: process.cwd(), env, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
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
    if (count < 4 || count > 7) throw new Error(`Leader member ${group.leaderMemberId} subgroup must contain 4–7 founders`);
  }
  if (config.successorMemberIds.some((id: number) => id > config.initialMembers.length)) throw new Error('Successor member ID out of range');
}
function resolveDeployer(signing: ReturnType<typeof resolveSigning>): Address {
  if (signing.args[0] === '--private-key') return privateKeyToAccount(signing.args[1] as `0x${string}`).address;
  const address = run('cast', ['wallet', 'address', ...signing.args]).trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error(`Could not resolve deployer address from ${signing.mode}`);
  return address as Address;
}
function castWallet(rpcUrl: string, chainId: number, signingArgs: string[]) {
  const send = (args: string[]) => {
    const output = run('cast', ['send', '--rpc-url', rpcUrl, '--chain', String(chainId), '--gas-limit', '4000000', '--async', ...signingArgs, ...args]).trim();
    const candidate = output.split(/\s+/).at(-1) || '';
    if (!/^0x[0-9a-fA-F]{64}$/.test(candidate)) throw new Error(`cast send did not return a transaction hash: ${output}`);
    return candidate as `0x${string}`;
  };
  return {
    deployContract: ({ bytecode }: { bytecode: string }) => send(['--create', bytecode]),
    writeContract: ({ address, abi, functionName, args, nonce }: { address: string; abi: any; functionName: string; args: readonly unknown[]; nonce?: bigint }) => send([...(nonce === undefined ? [] : ['--nonce', String(nonce)]), address, '--data', encodeFunctionData({ abi, functionName, args: args as any })]),
  };
}
function ceilDiv(value: bigint, divisor: bigint) { return value / divisor + (value % divisor === 0n ? 0n : 1n); }

async function verifyDeployedState(config: any, client: ReturnType<typeof createPublicClient>, plan: any) {
  await verifyDeployedCode(plan, client);
  const [decimals, symbol] = await Promise.all([
    client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'decimals' }),
    client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'symbol' }),
  ]);
  if (toSafeInteger(decimals, 'token decimals') !== 18 || String(symbol) !== config.tokenSymbol) throw new Error(`Deployed token identity mismatch: expected DAI_18/${config.tokenSymbol}`);
  if (plan.tokenWillDeploy) for (const member of config.initialMembers) {
    const balance = await client.readContract({ address: config.tokenAddress as Address, abi: erc20Abi, functionName: 'balanceOf', args: [member.key] });
    if (balance === 0n) throw new Error(`Test token distribution missing for ${member.key}`);
  }
  const factoryOwner = await client.readContract({ address: plan.factory, abi: factoryAbi, functionName: 'owner' });
  if (String(factoryOwner).toLowerCase() !== plan.deployer.toLowerCase()) throw new Error('DeployerFactory owner mismatch');
  const functionNames = ['token', 'deployerAgent', 'timeZone', 'communityId', 'charterHash', 'baseState', 'monthCount', 'calendarMonthsRemaining', 'bootstrapStatus', 'MAX_MEMBERS', 'MAX_SUBGROUPS', 'coverageRequirement', 'originalPremium', 'savingsTarget', 'firstInitPayment', 'membershipAtCRSet', 'currentPeriodId', 'nextPeriodId'];
  const values: any[] = await Promise.all(functionNames.map(functionName => client.readContract({ address: plan.community, abi: tandaAbi, functionName } as any)));
  const [token, deployerAgent, timeZone, communityId, charterHash, baseState, monthCount, monthsRemaining, bootstrap, maxMembers, maxSubgroups, coverageRequirement, originalPremium, savingsTarget, firstInitPayment, membershipAtCRSet, currentPeriodId, nextPeriodId] = values;
  assertCommunityLimits(config, toSafeInteger(maxMembers, 'MAX_MEMBERS'), toSafeInteger(maxSubgroups, 'MAX_SUBGROUPS'));
  if (String(token).toLowerCase() !== config.tokenAddress.toLowerCase() || String(deployerAgent).toLowerCase() !== plan.deployer.toLowerCase() || String(timeZone) !== config.timeZone || String(communityId).toLowerCase() !== config.communityId.toLowerCase() || String(charterHash).toLowerCase() !== config.charterHash.toLowerCase()) throw new Error('Deployed immutable identity mismatch');
  if (toSafeInteger(baseState, 'baseState') === 0 || toSafeInteger(monthCount, 'monthCount') < 24 || toSafeInteger(monthsRemaining, 'calendarMonthsRemaining') < 24 || toSafeInteger(bootstrap.phase, 'bootstrap.phase') !== 3) throw new Error('Bootstrap activation/calendar verification failed');
  const cr = BigInt(config.initialCR); const members = BigInt(config.initialMembers.length);
  const expectedOriginal = ceilDiv(cr, members); const expectedSavings = ceilDiv(expectedOriginal * 6n, 5n); const expectedFirst = ceilDiv(expectedOriginal * 11n, 10n);
  if (BigInt(coverageRequirement) !== cr || BigInt(membershipAtCRSet) !== members || BigInt(originalPremium) !== expectedOriginal || BigInt(savingsTarget) !== expectedSavings || BigInt(firstInitPayment) !== expectedFirst) throw new Error('CR/premium/savings formula mismatch');
  const [initialPeriod, nextBase]: any[] = await Promise.all([
    client.readContract({ address: plan.community, abi: tandaAbi, functionName: 'periodInfo', args: [currentPeriodId] } as any),
    client.readContract({ address: plan.community, abi: tandaAbi, functionName: 'basePremiumFor', args: [nextPeriodId] } as any),
  ]);
  if (!initialPeriod.savingsOnly || BigInt(nextBase) !== expectedOriginal) throw new Error('Savings-only first period or base premium mismatch');
  return { monthCount, bootstrap, maxMembers, maxSubgroups };
}

async function deploy() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.config) throw new Error('--config <community-config.json> is required');
  const config = JSON.parse(readFileSync(path.resolve(args.config), 'utf8'));
  validateSchema(config, communitySchema()); validateRoster(config); validateDeploymentConfig(config);
  const preset = PRESETS[config.chain];
  if (!preset || preset.chainId !== config.chainId) throw new Error(`Chain-ID mismatch for ${config.chain}`);
  if (args.chain && args.chain !== config.chain) throw new Error(`--chain ${args.chain} does not match config chain ${config.chain}`);
  try { new Intl.DateTimeFormat('en-US', { timeZone: config.timeZone }); } catch { throw new Error('Invalid IANA timeZone'); }
  const tokenDecision = resolveTokenDeployment({ chainId: config.chainId, tokenAddress: config.tokenAddress, deployTestToken: config.deployTestToken === true });
  if (tokenDecision.deployTestToken && config.chainId === 84532 && config.testOnly !== true) throw new Error('Base Sepolia TestToken deployment requires "testOnly": true');
  const chain = defineChain({ id: config.chainId, name: preset.name, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [config.rpcUrl] } } });
  const client = createPublicClient({ chain, transport: http(config.rpcUrl, { timeout: 20_000, retryCount: 3, retryDelay: 500 }) });
  if (await client.getChainId() !== config.chainId) throw new Error('RPC eth_chainId differs from config chainId');
  const latestBlock = await client.getBlock({ blockTag: 'latest' });
  assertBlockGasLimit(latestBlock, 'latest block', TX_GAS_CAP);
  const signing = resolveSigning({ chainId: config.chainId, args });
  const deployer = resolveDeployer(signing);
  if (signing.mode === 'BASE_SEPOLIA_TEST_PRIVATE_KEY_FILE') {
    const balance = await client.getBalance({ address: deployer });
    console.log(`Base Sepolia test account ${deployer}: ${formatEther(balance)} ETH`);
    if (balance === 0n) throw new Error('Dedicated test account has zero ETH on Base Sepolia (84532); fund this exact address on Base Sepolia');
  }
  if (!tokenDecision.tokenWillDeploy) {
    const tokenCode = await client.getCode({ address: tokenDecision.tokenAddress as Address });
    if (!tokenCode || tokenCode === '0x') throw new Error('Token address has no code');
    const [decimals, symbol] = await Promise.all([
      client.readContract({ address: tokenDecision.tokenAddress as Address, abi: erc20Abi, functionName: 'decimals' }),
      client.readContract({ address: tokenDecision.tokenAddress as Address, abi: erc20Abi, functionName: 'symbol' }),
    ]);
    if (toSafeInteger(decimals, 'token decimals') !== 18 || String(symbol) !== config.tokenSymbol) throw new Error(`Token identity mismatch: expected DAI_18/${config.tokenSymbol}`);
  }
  const init = buildInitializeConfig(config);
  const wallet = signing.args[0] === '--private-key'
    ? createWalletClient({ account: privateKeyToAccount(signing.args[1] as `0x${string}`), chain, transport: http(config.rpcUrl, { timeout: 20_000, retryCount: 3, retryDelay: 500 }) })
    : castWallet(config.rpcUrl, config.chainId, signing.args);
  const stateFile = path.resolve(`deployments/${config.chainId}/${config.communityName.replace(/[^a-z0-9_-]+/gi, '-')}.in-progress.json`);
  const result = await runDeploymentWorkflow({
    root: process.cwd(), config, bootstrapConfig: init, deployer, publicClient: client, wallet,
    tokenArtifact: artifact('out/DaiTestToken.sol/DaiTestToken.json'),
    factoryArtifact: artifact('out/Deploy.s.sol/DeployerFactory.json'), tandaPayAbi: tandaAbi, gasCap: TX_GAS_CAP,
    stateFile, genesisHash: args['genesis-hash'],
  });
  await verifyDeployedState({ ...config, tokenAddress: result.plan.token }, client, result.plan);
  let explorer = config.chainId === 31337 ? 'NOT_APPLICABLE' : 'STOP: ETHERSCAN_API_KEY missing';
  if (config.chainId !== 31337 && process.env.ETHERSCAN_API_KEY) {
    const links = PRODUCTION_LIBRARIES.flatMap(name => ['--libraries', `contracts/TandaPay.sol:${name}:${result.plan.libraries[name]}`]);
    for (const name of PRODUCTION_LIBRARIES) run('forge', ['verify-contract', result.plan.libraries[name], `contracts/TandaPay.sol:${name}`, '--chain-id', String(config.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, ...links]);
    run('forge', ['verify-contract', result.plan.community, 'contracts/TandaPay.sol:TandaPay', '--chain-id', String(config.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, '--constructor-args', result.plan.constructorArgs, ...links]);
    explorer = 'PASS';
  }
  const status = config.chainId === 31337 || explorer === 'PASS' ? 'PASS' : 'STOP';
  const report = buildDeploymentReport({
    config: { ...config, tokenAddress: result.plan.token }, bootstrapConfig: init, plan: result.plan,
    tokenDecision: result.tokenDecision, tokenReceipt: result.tokenReceipt,
    productionRecords: result.productionRecords, bootstrapRecords: result.bootstrapRecords,
    tokenDistribution: result.tokenDistribution, signingMode: signing.mode, digest: result.digest,
    networkGasLimit: latestBlock.gasLimit, explorer, status,
  });
  validateDeploymentReport(report);
  const dir = path.resolve(`deployments/${config.chainId}`);
  const recordPath = path.join(dir, `${config.communityName.replace(/[^a-z0-9_-]+/gi, '-')}.json`);
  writeDeploymentReport(recordPath, report);
  const runtimeFile = config.chainId === 31337 ? path.resolve('web/public/runtime-config.local.json') : path.resolve('web/public/runtime-config.json');
  mkdirSync(path.dirname(runtimeFile), { recursive: true });
  writeFileSync(runtimeFile, JSON.stringify({
    mode: 'viem', chainId: config.chainId, rpcUrl: config.rpcUrl, communityAddress: result.plan.community, tokenAddress: result.plan.token,
    deployerAgent: result.plan.deployer, communityId: config.communityId, tokenSymbol: config.tokenSymbol,
    tokenDecimals: 18, tokenProfile: 'DAI_18', communityName: config.communityName, explorerUrl: config.explorerUrl,
    evidenceBaseUrl: config.evidenceUrl || '', corpusUrl: config.corpusUrl || '', deploymentBlock: report.deploymentBlock,
    logChunkSize: config.logChunkSize || 10_000, confirmations: config.confirmations,
  }, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (status !== 'PASS') process.exitCode = 2;
}

deploy().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
