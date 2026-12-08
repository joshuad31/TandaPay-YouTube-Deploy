import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, defineChain, http, isAddress, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:8545';
const community = process.env.COMMUNITY_ADDRESS as Address | undefined;
const privateKey = process.env.SWEEPER_PRIVATE_KEY as `0x${string}` | undefined;
if (!community || !isAddress(community)) throw new Error('COMMUNITY_ADDRESS must be the deployed TandaPay address.');
if (!privateKey) throw new Error('SWEEPER_PRIVATE_KEY must fund loopback/local gas; no member role is required.');
const chain = defineChain({ id: Number(process.env.CHAIN_ID || 31337), name: 'TandaPay local', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
const account = privateKeyToAccount(privateKey);
const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });
const abi = JSON.parse(readFileSync('out/TandaPay.sol/TandaPay.json', 'utf8')).abi;
const read = (functionName: string, args: unknown[] = []) => publicClient.readContract({ address: community, abi, functionName, args } as any);

for (let page = 0; page < 100; ++page) {
  const progress = await read('refundSweepProgress') as readonly [bigint, boolean, boolean];
  if (!progress[1] && !progress[2]) {
    const audit = await read('auditLedger') as readonly [boolean, ...unknown[]];
    console.log(JSON.stringify({ done: true, pages: page, cursor: String(progress[0]), due: progress[1], active: progress[2], audit: audit[0] }));
    if (!audit[0]) throw new Error('Ledger audit failed.');
    process.exit(0);
  }
  const hash = await walletClient.writeContract({ address: community, abi, functionName: 'sweepRefunds', gas: 4_000_000n } as any);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`Sweep page ${page + 1} reverted: ${hash}`);
  const transaction = await publicClient.getTransaction({ hash });
  console.log(JSON.stringify({ page: page + 1, hash, gasLimit: String(transaction.gas), gasUsed: String(receipt.gasUsed), blockNumber: receipt.blockNumber }));
}
throw new Error('Sweep did not complete within 100 pages; rerun to continue from the durable cursor.');
