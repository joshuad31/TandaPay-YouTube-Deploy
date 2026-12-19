import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createPublicClient, createWalletClient, defineChain, http, keccak256, type Address } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { readApprovedBaseSepoliaKey } from './signing';
import { assertCommunityLimits } from './schema';

function arg(name: string) { const index = process.argv.indexOf(`--${name}`); return index >= 0 ? process.argv[index + 1] : undefined; }
function run(args: string[]) {
  const result = spawnSync('cast', args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`cast ${args[0]} failed\n${result.stdout}\n${result.stderr}`);
  return result.stdout.trim();
}
const rpc = arg('rpc-url') || 'https://sepolia.base.org';
const token = arg('token') || '0x0000000000000000000000000000000000000000';
const expectedSymbol = arg('token-symbol') || 'DAI';
const TEST_TOKEN_FUNDING = 1_000_000n * 10n ** 18n;
const DEFAULT_SIZES = [4, 4, 4, 4, 5, 5, 5, 6, 7];
const keyFile = arg('private-key-file');
const generateOnly = process.argv.includes('--generate-only');
const fundExisting = process.argv.includes('--fund-existing');
if (!generateOnly && !fundExisting && !keyFile) throw new Error('--private-key-file is required unless --generate-only is used');
if (fundExisting && !keyFile) throw new Error('--fund-existing requires --private-key-file');
const chain = defineChain({ id: 84532, name: 'Base Sepolia', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
const transport = http(rpc, { timeout: 20_000, retryCount: 3, retryDelay: 500 });
const publicClient = createPublicClient({ chain, transport });
if (await publicClient.getChainId() !== 84532) throw new Error('Roster RPC must be Base Sepolia chain ID 84532');
const deployer = keyFile ? privateKeyToAccount(readApprovedBaseSepoliaKey(keyFile)) : undefined;
const wallet = deployer ? createWalletClient({ account: deployer, chain, transport }) : undefined;
const dir = path.resolve(arg('keystore-dir') || path.join(process.env.HOME || '/tmp', '.local/share/tandapay/testnet-rosters'));
mkdirSync(dir, { recursive: true });
let password = process.env.ROSTER_PASSWORD || `tandapay-test-${Date.now()}`;
const digest = () => keccak256(randomBytes(32));
const rosterPath = path.join(dir, 'roster.json');
let roster: any[];
let memberCount = Number(arg('members') || '44');
let subgroupSizes = arg('subgroup-sizes') ? arg('subgroup-sizes')!.split(',').map(value => Number(value.trim())) : [...DEFAULT_SIZES];
let baseDai = arg('base-dai') || '40';
let coverageDai = arg('coverage-dai') || '1760';
if (fundExisting) {
  const saved = JSON.parse(readFileSync(rosterPath, 'utf8'));
  if (saved.chainId !== 84532 || saved.testOnly !== true || !Array.isArray(saved.founders)) throw new Error('Invalid saved test roster');
  roster = saved.founders;
  memberCount = roster.length;
  if (!arg('subgroup-sizes')) {
    subgroupSizes = [];
    for (let id = 1; id <= 17; ++id) {
      const count = roster.filter((member: any) => member.subgroupId === id).length;
      if (count) subgroupSizes.push(count);
    }
  }
  password = saved.password;
} else {
  if (!Number.isInteger(memberCount) || memberCount < 12 || memberCount > 70) throw new Error('--members must be an integer from 12 to 70');
  if (subgroupSizes.length < 3 || subgroupSizes.length > 17 || subgroupSizes.some(size => !Number.isInteger(size) || size < 4 || size > 7) || subgroupSizes.reduce((sum, size) => sum + size, 0) !== memberCount) throw new Error('--subgroup-sizes must contain 3-17 groups of 4-7 and sum to --members');
  if (!/^[1-9][0-9]*$/.test(baseDai) || !/^[1-9][0-9]*$/.test(coverageDai)) throw new Error('--base-dai and --coverage-dai must be positive integer DAI amounts');
  roster = [];
  for (let i = 0; i < memberCount; i++) {
    const privateKey = generatePrivateKey(); const account = privateKeyToAccount(privateKey);
    const name = `tandapay-founder-${i + 1}`;
    run(['wallet', 'import', name, '--private-key', privateKey, '--keystore-dir', dir, '--unsafe-password', password]);
    const subgroupId = subgroupSizes.findIndex((_, group) => i < subgroupSizes.slice(0, group + 1).reduce((sum, size) => sum + size, 0)) + 1;
    roster.push({ memberId: i + 1, name, address: account.address, subgroupId, keystore: path.join(dir, `${name}.json`), password, testOnly: true });
  }
  writeFileSync(rosterPath, JSON.stringify({ chainId: 84532, testOnly: true, password, founders: roster }, null, 2)); chmodSync(rosterPath, 0o600);
}
if (!Number.isInteger(memberCount) || memberCount < 12 || memberCount > 70) throw new Error('--members must be an integer from 12 to 70');
if (subgroupSizes.length < 3 || subgroupSizes.length > 17 || subgroupSizes.some(size => !Number.isInteger(size) || size < 4 || size > 7) || subgroupSizes.reduce((sum, size) => sum + size, 0) !== memberCount) throw new Error('--subgroup-sizes must contain 3-17 groups of 4-7 and sum to --members');
if (!/^[1-9][0-9]*$/.test(baseDai) || !/^[1-9][0-9]*$/.test(coverageDai)) throw new Error('--base-dai and --coverage-dai must be positive integer DAI amounts');
const community = arg('community');
if (community) {
  const limitAbi = [
    { type: 'function', name: 'MAX_MEMBERS', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
    { type: 'function', name: 'MAX_SUBGROUPS', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  ] as const;
  const [maxMembers, maxSubgroups] = await Promise.all([
    publicClient.readContract({ address: community as Address, abi: limitAbi, functionName: 'MAX_MEMBERS' }),
    publicClient.readContract({ address: community as Address, abi: limitAbi, functionName: 'MAX_SUBGROUPS' }),
  ]);
  assertCommunityLimits({ initialMembers: roster, initialSubgroups: subgroupSizes.map((_, index) => index + 1) }, Number(maxMembers), Number(maxSubgroups));
}
if (token !== '0x0000000000000000000000000000000000000000') {
  const profileAbi = [
    { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
    { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  ] as const;
  const [decimals, symbol] = await Promise.all([
    publicClient.readContract({ address: token as Address, abi: profileAbi, functionName: 'decimals' }),
    publicClient.readContract({ address: token as Address, abi: profileAbi, functionName: 'symbol' }),
  ]);
  if (Number(decimals) !== 18 || String(symbol) !== expectedSymbol) throw new Error(`Token profile mismatch: expected DAI_18/${expectedSymbol}, got ${decimals}/${symbol}`);
}
if (!generateOnly) {
  if (!wallet || !deployer) throw new Error('Test signer unavailable');
  console.log(`TEST-ONLY deployer ${deployer.address}`);
  const erc20 = [{ type: 'function', name: 'transfer', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] }] as const;
  for (const founder of roster) {
    const ethHash = await wallet.sendTransaction({ to: founder.address as Address, value: 10_000_000_000_000_000n });
    const ethReceipt = await publicClient.waitForTransactionReceipt({ hash: ethHash, confirmations: 2 });
    if (ethReceipt.status !== 'success') throw new Error(`Founder ETH funding failed: ${ethHash}`);
    const tokenHash = await wallet.writeContract({ address: token as Address, abi: erc20, functionName: 'transfer', args: [founder.address as Address, TEST_TOKEN_FUNDING] });
    const tokenReceipt = await publicClient.waitForTransactionReceipt({ hash: tokenHash, confirmations: 2 });
    if (tokenReceipt.status !== 'success') throw new Error(`Founder token funding failed: ${tokenHash}`);
    founder.ethFundingTx = ethHash; founder.tokenFundingTx = tokenHash;
  }
  writeFileSync(rosterPath, JSON.stringify({ chainId: 84532, testOnly: true, password, founders: roster }, null, 2)); chmodSync(rosterPath, 0o600);
}
const configOut = arg('config-out');
if (configOut) {
  const config = {
    communityName: arg('community-name') || 'TandaPay-Base-Sepolia-Test', chain: 'testnet', chainId: 84532,
    rpcUrl: rpc, explorerUrl: 'https://sepolia.basescan.org', tokenAddress: token, tokenDecimals: 18, tokenProfile: 'DAI_18', tokenSymbol: token === '0x0000000000000000000000000000000000000000' ? 'tDAI' : expectedSymbol,
    timeZone: arg('time-zone') || 'America/Chicago', communityId: digest(), charterHash: digest(), initialCR: (BigInt(coverageDai) * 10n ** 18n).toString(),
    secretary: roster[0].address, advocate: roster[0].address, successorMemberIds: [2, 3],
    initialMembers: roster.map(founder => ({ key: founder.address, subgroupId: founder.subgroupId, joiningPledgeHash: digest() })),
    initialSubgroups: subgroupSizes.map((_, index) => ({ leaderMemberId: subgroupSizes.slice(0, index).reduce((sum, size) => sum + size, 0) + 1, metadataHash: digest() })),
    evidenceAdapter: 'local-export-community-url', evidenceUrl: '', corpusUrl: '', confirmations: 2, logChunkSize: 10000,
    deployTestToken: token === '0x0000000000000000000000000000000000000000', testOnly: true,
  };
  const resolved = path.resolve(configOut); writeFileSync(resolved, JSON.stringify(config, null, 2));
  console.log(`TEST-ONLY config written to ${resolved}; members=${memberCount}; subgroupSizes=${subgroupSizes.join(',')}; baseDai=${baseDai}; coverageDai=${coverageDai}`);
}
console.log('TEST-ONLY Base Sepolia roster generated. Never reuse these keys or fund them on mainnet.');
console.log(JSON.stringify({ chainId: 84532, keystoreDir: dir, rosterFile: rosterPath, password, founders: roster.map(({ memberId, name, address, subgroupId }) => ({ memberId, name, address, subgroupId })) }, null, 2));
