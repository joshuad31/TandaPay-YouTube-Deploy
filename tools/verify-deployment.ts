import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, defineChain, encodeAbiParameters, http, keccak256, type Address } from 'viem';
import { assertCommunityLimits } from './schema';

const abi = [
  { type: 'function', name: 'MAX_MEMBERS', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'MAX_SUBGROUPS', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'token', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'communityId', stateMutability: 'view', inputs: [], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'charterHash', stateMutability: 'view', inputs: [], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'monthCount', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'calendarMonthsRemaining', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'bootstrapStatus', stateMutability: 'view', inputs: [], outputs: [{ type: 'tuple', name: '', components: [
    { name: 'digest', type: 'bytes32' }, { name: 'phase', type: 'uint8' },
    { name: 'nextPage', type: 'uint32' }, { name: 'totalPages', type: 'uint32' },
    { name: 'foundersLoaded', type: 'uint32' }, { name: 'subgroupsLoaded', type: 'uint32' },
    { name: 'successorsLoaded', type: 'uint32' }, { name: 'calendarMonthsLoaded', type: 'uint32' },
  ] }] },
  { type: 'function', name: 'baseState', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
] as const;
function arg(name: string) { const index = process.argv.indexOf(`--${name}`); return index >= 0 ? process.argv[index + 1] : undefined; }
async function main() {
  const recordPath = arg('record');
  if (!recordPath) throw new Error('--record deployments/<chainId>/<community>.json is required');
  const record = JSON.parse(readFileSync(path.resolve(recordPath), 'utf8'));
  const config = record.config;
  const chain = defineChain({ id: record.chainId, name: `Chain ${record.chainId}`, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [config.rpcUrl] } } });
  const client = createPublicClient({ chain, transport: http(config.rpcUrl, { timeout: 20_000, retryCount: 3, retryDelay: 500 }) });
  if (await client.getChainId() !== record.chainId) throw new Error('RPC chain ID mismatch');
  const entries = [{ name: 'community', address: record.communityAddress, hash: record.bytecodeHashes.community }, ...Object.entries(record.libraries).map(([name, address]) => ({ name, address, hash: record.bytecodeHashes[name] }))];
  for (const entry of entries) {
    const code = await client.getCode({ address: entry.address as Address });
    if (!code || code === '0x' || keccak256(code) !== entry.hash) throw new Error(`Bytecode mismatch for ${entry.name}`);
  }
  const [token, communityId, charterHash, monthCount, monthsRemaining, baseState, decimals, symbol, bootstrap, maxMembers, maxSubgroups] = await Promise.all([
    client.readContract({ address: record.communityAddress, abi, functionName: 'token' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'communityId' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'charterHash' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'monthCount' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'calendarMonthsRemaining' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'baseState' }),
    client.readContract({ address: record.tokenAddress, abi, functionName: 'decimals' }),
    client.readContract({ address: record.tokenAddress, abi, functionName: 'symbol' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'bootstrapStatus' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'MAX_MEMBERS' }),
    client.readContract({ address: record.communityAddress, abi, functionName: 'MAX_SUBGROUPS' }),
  ]);
  assertCommunityLimits(config, Number(maxMembers), Number(maxSubgroups));
  const postCreationCap = 4_000_000;
  const creationCap = 8_000_000;
  const isCreate = (tx: any) => tx?.transactionType === 'CREATE' || (tx?.contractName === 'DeployerFactory' && tx?.function === 'create') || /CREATE/i.test(`${tx?.contractName || ''} ${tx?.function || ''}`);
  for (const tx of record.transactions || []) if (Number(tx.gasLimit) > (isCreate(tx) ? creationCap : postCreationCap)) throw new Error(`Transaction ${tx.hash} exceeds ${isCreate(tx) ? 'creation' : 'post-creation'} gas cap`);
  for (const tx of record.tokenDistribution || []) if (Number(tx.gasLimit) > postCreationCap) throw new Error(`Token distribution ${tx.hash} exceeds post-creation gas cap`);
  if (Number(bootstrap.foundersLoaded) !== config.initialMembers.length || Number(bootstrap.subgroupsLoaded) !== config.initialSubgroups.length || Number(bootstrap.successorsLoaded) !== config.successorMemberIds.length || Number(bootstrap.calendarMonthsLoaded) < 24) throw new Error('Bootstrap progress does not match the committed configuration');
  if (String(token).toLowerCase() !== record.tokenAddress.toLowerCase() || String(communityId).toLowerCase() !== config.communityId.toLowerCase() || String(charterHash).toLowerCase() !== config.charterHash.toLowerCase()) throw new Error('Immutable identity mismatch');
  if (Number(monthCount) < 24 || Number(monthsRemaining) < 2 || Number(baseState) === 0 || Number(bootstrap.phase) !== 3) throw new Error('Bootstrap activation/calendar verification failed');
  if (Number(decimals) !== 18 || String(symbol) !== config.tokenSymbol || config.tokenProfile !== 'DAI_18') throw new Error('Token identity/profile mismatch');
  record.rpcVerification = 'PASS';
  if (process.argv.includes('--rpc-only')) {
    writeFileSync(path.resolve(recordPath), JSON.stringify(record, null, 2));
    console.log(JSON.stringify({ status: 'PASS', scope: 'RPC_ONLY', record: recordPath, chainId: record.chainId, communityAddress: record.communityAddress, bytecode: 'PASS', identity: 'PASS', token: 'PASS', calendarMonths: Number(monthCount), bootstrap: { digest: bootstrap.digest, phase: Number(bootstrap.phase), nextPage: Number(bootstrap.nextPage), totalPages: Number(bootstrap.totalPages) }, explorer: record.explorer }, null, 2));
    return;
  }
  if (record.chainId !== 31337 && record.explorer !== 'PASS') {
    if (!process.env.ETHERSCAN_API_KEY) throw new Error('STOP: explorer verification incomplete and ETHERSCAN_API_KEY is missing');
    const names = ['TandaPayLifecycleLib', 'TandaPayMemberLib', 'TandaPayClaimLib', 'TandaPaySettlementLib', 'TandaPayRoleLib', 'TandaPayViewLib', 'TandaPayBootstrapLib'];
    const links = names.flatMap(name => ['--libraries', `contracts/TandaPay.sol:${name}:${record.libraries[name]}`]);
    for (const name of names) {
      const result = spawnSync('forge', ['verify-contract', record.libraries[name], `contracts/TandaPay.sol:${name}`, '--chain-id', String(record.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, ...links], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(`Explorer verification failed for ${name}\n${result.stdout}\n${result.stderr}`);
    }
    const constructorArgs = encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'string' }, { type: 'bytes32' }, { type: 'bytes32' }], [record.tokenAddress, record.deployer, config.timeZone, config.communityId, config.charterHash]);
    const community = spawnSync('forge', ['verify-contract', record.communityAddress, 'contracts/TandaPay.sol:TandaPay', '--chain-id', String(record.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, '--constructor-args', constructorArgs, ...links], { encoding: 'utf8' });
    if (community.status !== 0) throw new Error(`Explorer verification failed for TandaPay\n${community.stdout}\n${community.stderr}`);
  }
  record.status = 'PASS'; record.explorer = record.chainId === 31337 ? 'NOT_APPLICABLE' : 'PASS';
  writeFileSync(path.resolve(recordPath), JSON.stringify(record, null, 2));
  console.log(JSON.stringify({ status: 'PASS', record: recordPath, chainId: record.chainId, communityAddress: record.communityAddress, bytecode: 'PASS', identity: 'PASS', calendarMonths: Number(monthCount), bootstrap: { digest: bootstrap.digest, phase: Number(bootstrap.phase), nextPage: Number(bootstrap.nextPage), totalPages: Number(bootstrap.totalPages) }, explorer: record.explorer }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
