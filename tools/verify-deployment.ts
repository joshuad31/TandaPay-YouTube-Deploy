import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, defineChain, encodeAbiParameters, http, keccak256, type Address } from 'viem';
import { PRODUCTION_LIBRARIES, GRAPH_SHA256, assertHash, assertReceiptRow, sourceTreeSha256, toBigInt, toSafeInteger } from './deployment-plan.mjs';
import { assertCommunityLimits } from './schema';
import { validateDeploymentReport } from './deployment-report.mjs';
import { verifyRecordedTransaction } from './deployment-receipts.mjs';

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
  if (!record.kind) throw new Error('Unsupported legacy deployment record; migrate it to canonical v1 before verification');
  validateDeploymentReport(record);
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
  assertCommunityLimits(config, toSafeInteger(maxMembers, 'MAX_MEMBERS'), toSafeInteger(maxSubgroups, 'MAX_SUBGROUPS'));
  const seenHashes = new Set<string>();
  for (const tx of record.transactions || []) {
    const hash = assertHash(tx.hash, `Transaction ${tx.hash} hash`);
    if (seenHashes.has(hash)) throw new Error(`Transaction ${tx.hash} is listed twice`);
    seenHashes.add(hash);
    assertReceiptRow({
      ...tx, hash, blockNumber: tx.block ?? tx.blockNumber,
      transactionHash: tx.transactionHash,
    }, `Transaction ${tx.hash}`);
    await verifyRecordedTransaction(client, { ...tx, hash, blockNumber: tx.block ?? tx.blockNumber }, `Transaction ${tx.hash}`);
    if (toBigInt(tx.gasUsed, `Transaction ${tx.hash} used`) > toBigInt(tx.gasLimit, `Transaction ${tx.hash} limit`)) throw new Error(`Transaction ${tx.hash} gasUsed exceeds gasLimit`);
  }
  for (const tx of record.tokenDistribution || []) {
    const hash = assertHash(tx.hash, `Token distribution ${tx.hash} hash`);
    if (seenHashes.has(hash)) throw new Error(`Token distribution ${tx.hash} duplicates a production transaction`);
    seenHashes.add(hash);
    assertReceiptRow({
      ...tx, hash, blockNumber: tx.block ?? tx.blockNumber,
      transactionHash: tx.transactionHash,
    }, `Token distribution ${tx.hash}`);
    await verifyRecordedTransaction(client, { ...tx, hash, blockNumber: tx.block ?? tx.blockNumber }, `Token distribution ${tx.hash}`);
    if (toBigInt(tx.gasUsed, `Token distribution ${tx.hash} used`) > toBigInt(tx.gasLimit, `Token distribution ${tx.hash} limit`)) throw new Error(`Token distribution ${tx.hash} gasUsed exceeds gasLimit`);
  }
  if (record.deploymentGraph?.sha256 !== GRAPH_SHA256 || record.deploymentGraph?.tandaPayFactoryNonce !== 17 || record.deploymentGraph?.factoryNonceAfterDeployment !== 18 || record.deploymentGraph?.productionDeployments !== 18 || record.deploymentGraph?.testOnlyAdaptersExcluded !== true) throw new Error('Deployment graph metadata mismatch');
  if (record.sourceTreeSha256 !== sourceTreeSha256(process.cwd())) throw new Error('Deployment record source tree mismatch');
  if (JSON.stringify(Object.keys(record.libraries || {}).sort()) !== JSON.stringify([...PRODUCTION_LIBRARIES].sort())) throw new Error('Deployment library set mismatch');
  const factoryNonce = await client.getTransactionCount({ address: record.factory as Address, blockTag: 'latest' });
  if (toBigInt(factoryNonce, 'Factory nonce') !== 18n) throw new Error(`Factory nonce ${factoryNonce} != 18 after TandaPay at nonce 17`);
  if (String(bootstrap.digest).toLowerCase() !== String(record.bootstrapDigest).toLowerCase() || toSafeInteger(bootstrap.phase, 'bootstrap.phase') !== record.bootstrap.phase || toSafeInteger(bootstrap.nextPage, 'bootstrap.nextPage') !== record.bootstrap.nextPage || toSafeInteger(bootstrap.totalPages, 'bootstrap.totalPages') !== record.bootstrap.totalPages) throw new Error('On-chain bootstrap status differs from the canonical record');
  if (toSafeInteger(bootstrap.foundersLoaded, 'bootstrap.foundersLoaded') !== config.initialMembers.length || toSafeInteger(bootstrap.subgroupsLoaded, 'bootstrap.subgroupsLoaded') !== config.initialSubgroups.length || toSafeInteger(bootstrap.successorsLoaded, 'bootstrap.successorsLoaded') !== config.successorMemberIds.length || toSafeInteger(bootstrap.calendarMonthsLoaded, 'bootstrap.calendarMonthsLoaded') < 24) throw new Error('Bootstrap progress does not match the committed configuration');
  if (String(token).toLowerCase() !== record.tokenAddress.toLowerCase() || String(communityId).toLowerCase() !== config.communityId.toLowerCase() || String(charterHash).toLowerCase() !== config.charterHash.toLowerCase()) throw new Error('Immutable identity mismatch');
  if (toSafeInteger(monthCount, 'monthCount') < 24 || toSafeInteger(monthsRemaining, 'calendarMonthsRemaining') < 2 || toSafeInteger(baseState, 'baseState') === 0 || toSafeInteger(bootstrap.phase, 'bootstrap.phase') !== 3) throw new Error('Bootstrap activation/calendar verification failed');
  if (toSafeInteger(decimals, 'token decimals') !== 18 || String(symbol) !== config.tokenSymbol || config.tokenProfile !== 'DAI_18') throw new Error('Token identity/profile mismatch');
  record.rpcVerification = 'PASS';
  if (process.argv.includes('--rpc-only')) {
    writeFileSync(path.resolve(recordPath), JSON.stringify(record, null, 2));
    console.log(JSON.stringify({ status: 'PASS', scope: 'RPC_ONLY', record: recordPath, chainId: record.chainId, communityAddress: record.communityAddress, bytecode: 'PASS', identity: 'PASS', token: 'PASS', calendarMonths: toSafeInteger(monthCount, 'monthCount'), bootstrap: { digest: bootstrap.digest, phase: toSafeInteger(bootstrap.phase, 'bootstrap.phase'), nextPage: toSafeInteger(bootstrap.nextPage, 'bootstrap.nextPage'), totalPages: toSafeInteger(bootstrap.totalPages, 'bootstrap.totalPages') }, explorer: record.explorer }, null, 2));
    return;
  }
  const reuseExplorerPass = process.argv.includes('--reuse-explorer-pass');
  if (record.chainId !== 31337 && reuseExplorerPass && record.explorer !== 'PASS') throw new Error('--reuse-explorer-pass requires a record already marked explorer PASS');
  if (record.chainId !== 31337 && !reuseExplorerPass) {
    if (!process.env.ETHERSCAN_API_KEY) throw new Error('STOP: explorer verification incomplete and ETHERSCAN_API_KEY is missing');
    const links = PRODUCTION_LIBRARIES.flatMap(name => ['--libraries', `contracts/TandaPay.sol:${name}:${record.libraries[name]}`]);
    for (const name of PRODUCTION_LIBRARIES) {
      const result = spawnSync('forge', ['verify-contract', record.libraries[name], `contracts/TandaPay.sol:${name}`, '--chain-id', String(record.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, ...links], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(`Explorer verification failed for ${name}\n${result.stdout}\n${result.stderr}`);
    }
    const constructorArgs = encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'string' }, { type: 'bytes32' }, { type: 'bytes32' }], [record.tokenAddress, record.deployer, config.timeZone, config.communityId, config.charterHash]);
    const community = spawnSync('forge', ['verify-contract', record.communityAddress, 'contracts/TandaPay.sol:TandaPay', '--chain-id', String(record.chainId), '--etherscan-api-key', process.env.ETHERSCAN_API_KEY, '--constructor-args', constructorArgs, ...links], { encoding: 'utf8' });
    if (community.status !== 0) throw new Error(`Explorer verification failed for TandaPay\n${community.stdout}\n${community.stderr}`);
  }
  record.status = 'PASS'; record.explorer = record.chainId === 31337 ? 'NOT_APPLICABLE' : 'PASS';
  writeFileSync(path.resolve(recordPath), JSON.stringify(record, null, 2));
  console.log(JSON.stringify({ status: 'PASS', record: recordPath, chainId: record.chainId, communityAddress: record.communityAddress, bytecode: 'PASS', identity: 'PASS', calendarMonths: toSafeInteger(monthCount, 'monthCount'), bootstrap: { digest: bootstrap.digest, phase: toSafeInteger(bootstrap.phase, 'bootstrap.phase'), nextPage: toSafeInteger(bootstrap.nextPage, 'bootstrap.nextPage'), totalPages: toSafeInteger(bootstrap.totalPages, 'bootstrap.totalPages') }, explorer: record.explorer }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
