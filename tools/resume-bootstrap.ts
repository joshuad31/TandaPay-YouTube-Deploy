import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, http, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { readApprovedBaseSepoliaKey } from './signing';
import { buildBootstrapPages, computeBootstrapDigest, initializeConfigComponents, toAbiInitializeConfig, type InitializeConfig } from '../web/src/lib/bootstrap';

const bootstrapAbi = [
  { type: 'function', name: 'bootstrapStatus', stateMutability: 'view', inputs: [], outputs: [{ type: 'tuple', name: '', components: [
    { name: 'digest', type: 'bytes32' }, { name: 'phase', type: 'uint8' }, { name: 'nextPage', type: 'uint32' }, { name: 'totalPages', type: 'uint32' },
    { name: 'foundersLoaded', type: 'uint32' }, { name: 'subgroupsLoaded', type: 'uint32' }, { name: 'successorsLoaded', type: 'uint32' }, { name: 'calendarMonthsLoaded', type: 'uint32' },
  ] }] },
  { type: 'function', name: 'computeBootstrapDigest', stateMutability: 'view', inputs: [{ type: 'tuple', components: initializeConfigComponents }], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'beginBootstrap', stateMutability: 'nonpayable', inputs: [{ type: 'tuple', components: initializeConfigComponents }, { type: 'bytes32' }], outputs: [] },
  { type: 'function', name: 'applyBootstrapPages', stateMutability: 'nonpayable', inputs: [{ type: 'bytes32' }, { type: 'tuple[]', components: [{ name: 'section', type: 'uint8' }, { name: 'globalPageIndex', type: 'uint32' }, { name: 'records', type: 'bytes' }] }], outputs: [] },
  { type: 'function', name: 'activateBootstrap', stateMutability: 'nonpayable', inputs: [{ type: 'bytes32' }], outputs: [] },
] as const;
function arg(name: string) { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; }
function required(name: string) { const value = arg(name); if (!value) throw new Error(`--${name} is required`); return value; }
const ANVIL_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const;

async function main() {
  const record = JSON.parse(readFileSync(path.resolve(required('record')), 'utf8'));
  const config = JSON.parse(readFileSync(path.resolve(required('config')), 'utf8'));
  if (record.chainId !== config.chainId) throw new Error('Record/config chain mismatch');
  const key = record.chainId === 31337 ? ANVIL_KEY : readApprovedBaseSepoliaKey(required('private-key-file'));
  const account = privateKeyToAccount(key);
  const chain = defineChain({ id: record.chainId, name: record.chainId === 31337 ? 'Anvil' : 'Base Sepolia', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [config.rpcUrl] } } });
  const transport = http(config.rpcUrl, { timeout: 20_000, retryCount: 4, retryDelay: 750 });
  const publicClient = createPublicClient({ chain, transport });
  const wallet = createWalletClient({ account, chain, transport });
  if (await publicClient.getChainId() !== record.chainId) throw new Error('RPC chain ID mismatch');
  const community = record.communityAddress as Address;
  if (!record.bootstrapConfig) throw new Error('Deployment record lacks bootstrapConfig; refusing to regenerate a calendar or configuration during resume');
  const cfg: InitializeConfig = record.bootstrapConfig;
  if (cfg.calendar?.[0]?.year * 12 + cfg.calendar[0].month - 1 !== cfg.initialMonthIndex) throw new Error('Persisted initialMonthIndex does not match the committed calendar');
  const abiCfg = toAbiInitializeConfig(cfg);
  const digest = computeBootstrapDigest({ chainId: record.chainId, communityAddress: community, tokenAddress: record.tokenAddress, deployerAgent: record.deployer, communityId: config.communityId, charterHash: config.charterHash, timeZone: config.timeZone, config: cfg });
  const onChainDigest = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'computeBootstrapDigest', args: [abiCfg] });
  if (String(onChainDigest).toLowerCase() !== digest.toLowerCase()) throw new Error('Off-chain/on-chain bootstrap digest mismatch');
  const pages = buildBootstrapPages(cfg, digest);
  const receipts: Array<{ action: string; hash: string; block: number; gasUsed: number; gasLimit: string }> = [];
  const send = async (action: string, functionName: 'beginBootstrap' | 'applyBootstrapPages' | 'activateBootstrap', args: readonly unknown[]) => {
    const { request } = await publicClient.simulateContract({ address: community, abi: bootstrapAbi, functionName, args: args as any, account });
    const hash = await wallet.writeContract({ ...request, gas: 16_777_216n });
    const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: config.confirmations || 1 });
    if (receipt.status !== 'success') throw new Error(`${action} reverted: ${hash}`);
    receipts.push({ action, hash, block: Number(receipt.blockNumber), gasUsed: Number(receipt.gasUsed), gasLimit: '16777216' });
    console.log(JSON.stringify(receipts.at(-1)));
  };
  let status = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (Number(status.phase) === 0) await send('beginBootstrap', 'beginBootstrap', [abiCfg, digest]);
  status = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (String(status.digest).toLowerCase() !== digest.toLowerCase()) throw new Error('On-chain commitment differs from config');
  for (let next = Number(status.nextPage); next < Number(status.totalPages); next += 4) await send(`applyBootstrapPages:${next}`, 'applyBootstrapPages', [digest, pages.slice(next, next + 4)]);
  status = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (Number(status.phase) === 2) await send('activateBootstrap', 'activateBootstrap', [digest]);
  const output = path.resolve(`review/bootstrap-resume-${record.chainId}-${Date.now()}.json`);
  writeFileSync(output, JSON.stringify({ status: 'PASS', chainId: record.chainId, communityAddress: community, digest, receipts }, null, 2));
  console.log(`Resume evidence: ${output}`);
}
main().catch(error => { console.error(error instanceof Error ? error.stack : error); process.exitCode = 1; });

