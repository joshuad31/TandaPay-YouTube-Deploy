import { buildBootstrapPages, computeBootstrapDigest, initializeConfigComponents, toAbiInitializeConfig } from '../web/src/lib/bootstrap.ts';
import { assertGasValue, toSafeInteger } from './deployment-plan.mjs';
import { recordTransaction } from './deployment-receipts.mjs';

const bootstrapAbi = [
  { type: 'function', name: 'bootstrapStatus', stateMutability: 'view', inputs: [], outputs: [{ type: 'tuple', name: '', components: [
    { name: 'digest', type: 'bytes32' }, { name: 'phase', type: 'uint8' },
    { name: 'nextPage', type: 'uint32' }, { name: 'totalPages', type: 'uint32' },
    { name: 'foundersLoaded', type: 'uint32' }, { name: 'subgroupsLoaded', type: 'uint32' },
    { name: 'successorsLoaded', type: 'uint32' }, { name: 'calendarMonthsLoaded', type: 'uint32' },
  ] }] },
  { type: 'function', name: 'computeBootstrapDigest', stateMutability: 'view', inputs: [{ type: 'tuple', components: initializeConfigComponents }], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'beginBootstrap', stateMutability: 'nonpayable', inputs: [{ type: 'tuple', components: initializeConfigComponents }, { type: 'bytes32' }], outputs: [] },
  { type: 'function', name: 'applyBootstrapPages', stateMutability: 'nonpayable', inputs: [{ type: 'bytes32' }, { type: 'tuple[]', components: [{ name: 'section', type: 'uint8' }, { name: 'globalPageIndex', type: 'uint32' }, { name: 'records', type: 'bytes' }] }], outputs: [] },
  { type: 'function', name: 'activateBootstrap', stateMutability: 'nonpayable', inputs: [{ type: 'bytes32' }], outputs: [] },
];

export async function resumeBootstrap({ record, config, account, publicClient, wallet, gasCap = 4_000_000n }) {
  assertGasValue(gasCap, 'resume gas cap');
  if (!account?.address || String(account.address).toLowerCase() !== String(record.deployer).toLowerCase()) throw new Error('Resume signer does not match the recorded deployer');
  if (record.chainId !== config.chainId) throw new Error('Record/config chain mismatch');
  if (!record.bootstrapConfig) throw new Error('Deployment record lacks bootstrapConfig; refusing to regenerate a calendar or configuration during resume');
  const cfg = record.bootstrapConfig;
  if (cfg.calendar?.[0]?.year * 12 + cfg.calendar[0].month - 1 !== cfg.initialMonthIndex) throw new Error('Persisted initialMonthIndex does not match the committed calendar');
  const community = record.communityAddress;
  const abiCfg = toAbiInitializeConfig(cfg);
  const digest = computeBootstrapDigest({
    chainId: record.chainId, communityAddress: community, tokenAddress: record.tokenAddress,
    deployerAgent: record.deployer, communityId: config.communityId, charterHash: config.charterHash,
    timeZone: config.timeZone, config: cfg,
  });
  const onChainDigest = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'computeBootstrapDigest', args: [abiCfg] });
  if (String(onChainDigest).toLowerCase() !== digest.toLowerCase()) throw new Error('Off-chain/on-chain bootstrap digest mismatch');
  const pages = buildBootstrapPages(cfg, digest);
  const receipts = [];
  const send = async (action, functionName, args) => {
    const { request } = await publicClient.simulateContract({ address: community, abi: bootstrapAbi, functionName, args, account, gas: gasCap });
    assertGasValue(request.gas, `${action} transaction`);
    const hash = await wallet.writeContract({ ...request, gas: gasCap });
    const row = await recordTransaction(publicClient, hash, action, { kind: 'bootstrap' });
    receipts.push({ ...row, action, functionName });
  };
  let status = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (toSafeInteger(status.phase, 'bootstrap.phase') === 0) await send('beginBootstrap', 'beginBootstrap', [abiCfg, digest]);
  status = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (String(status.digest).toLowerCase() !== digest.toLowerCase()) throw new Error('On-chain commitment differs from config');
  const totalPages = toSafeInteger(status.totalPages, 'bootstrap.totalPages');
  if (totalPages !== pages.length) throw new Error(`On-chain page count ${totalPages} != committed ${pages.length}`);
  for (let next = toSafeInteger(status.nextPage, 'bootstrap.nextPage'); next < totalPages; next += 3) await send(`applyBootstrapPages:${next}`, 'applyBootstrapPages', [digest, pages.slice(next, next + 3)]);
  status = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (toSafeInteger(status.phase, 'bootstrap.phase') === 2) await send('activateBootstrap', 'activateBootstrap', [digest]);
  const finalStatus = await publicClient.readContract({ address: community, abi: bootstrapAbi, functionName: 'bootstrapStatus' });
  if (toSafeInteger(finalStatus.phase, 'bootstrap.phase') !== 3) throw new Error(`Bootstrap did not activate: phase ${finalStatus.phase}`);
  return { status: 'PASS', chainId: record.chainId, communityAddress: community, digest, receipts, finalStatus };
}
