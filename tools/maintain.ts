import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, formatEther, http, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { readApprovedBaseSepoliaKey } from './signing';

const chain = defineChain({ id: 84532, name: 'Base Sepolia', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: ['https://sepolia.base.org'] } } });
const abi = [
  { type: 'function', name: 'pendingTime', stateMutability: 'view', inputs: [], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'calendarMonthsRemaining', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'syncTime', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'appendNextCalendarMonths', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [] },
] as const;
function arg(name: string, fallback?: string) { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : fallback; }
function required(name: string) { const value = arg(name); if (!value) throw new Error(`--${name} is required`); return value; }
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  const record = JSON.parse(readFileSync(path.resolve(required('record')), 'utf8'));
  if (record.chainId !== 84532 || record.communityAddress === undefined) throw new Error('Keeper requires a Base Sepolia deployment record');
  const key = readApprovedBaseSepoliaKey(required('private-key-file'));
  const account = privateKeyToAccount(key);
  const rpcUrl = arg('rpc-url', 'https://sepolia.base.org')!;
  const localChain = { ...chain, rpcUrls: { default: { http: [rpcUrl] } } };
  const transport = http(rpcUrl, { timeout: 20_000, retryCount: 4, retryDelay: 750 });
  const publicClient = createPublicClient({ chain: localChain, transport });
  if (await publicClient.getChainId() !== 84532) throw new Error('RPC chain ID is not Base Sepolia 84532; refusing to sign');
  const wallet = createWalletClient({ account, chain: localChain, transport });
  const community = record.communityAddress as Address;
  const minMonths = Number(arg('min-months', '12'));
  const appendMonths = Number(arg('append-months', '24'));
  const intervalSeconds = Number(arg('interval', '300'));
  if (!Number.isInteger(minMonths) || minMonths < 2 || !Number.isInteger(appendMonths) || appendMonths < 1 || appendMonths > 24 || !Number.isInteger(intervalSeconds) || intervalSeconds < 30) throw new Error('Invalid keeper bounds');
  console.log(`TEST-ONLY Base Sepolia keeper account ${account.address}; balance ${formatEther(await publicClient.getBalance({ address: account.address }))} ETH`);
  for (;;) {
    const remaining = Number(await publicClient.readContract({ address: community, abi, functionName: 'calendarMonthsRemaining' }));
    if (remaining < minMonths) {
      const count = BigInt(Math.max(appendMonths, minMonths - remaining));
      console.log(`Appending ${count} deterministic calendar months (${remaining} remaining)`);
      const hash = await wallet.writeContract({ address: community, abi, functionName: 'appendNextCalendarMonths', args: [BigInt(count)] });
      const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 2 });
      if (receipt.status !== 'success') throw new Error(`Calendar append reverted: ${hash}`);
      console.log(`Calendar append confirmed ${hash}`);
    }
    for (let step = 0; step < 64; step++) {
      if (!await publicClient.readContract({ address: community, abi, functionName: 'pendingTime' })) break;
      const { request } = await publicClient.simulateContract({ address: community, abi, functionName: 'syncTime', args: [32n], account });
      const hash = await wallet.writeContract(request);
      const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 2 });
      if (receipt.status !== 'success') throw new Error(`Time sync reverted: ${hash}`);
      console.log(`Time sync confirmed ${hash}`);
    }
    if (await publicClient.readContract({ address: community, abi, functionName: 'pendingTime' })) throw new Error('Catch-up remains pending after 64 bounded calls');
    if (process.argv.includes('--once')) return;
    await sleep(intervalSeconds * 1000);
  }
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
