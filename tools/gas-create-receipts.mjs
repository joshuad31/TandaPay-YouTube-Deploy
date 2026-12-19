import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createPublicClient, createWalletClient, defineChain, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { buildDeploymentPlan, assertBlockGasLimit, assertGasValue, verifyPlanReceipts, resolveTokenDeployment, toSafeInteger, jsonSafe, DEFAULT_COMMUNITY_FIXTURE } from './deployment-plan.mjs';
import { deployProductionPlan } from './deployment-receipts.mjs';

const rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:8545';
const gasCap = BigInt(process.env.GAS_CAP || '4000000');
assertGasValue(gasCap, 'GAS_CAP');
const output = process.env.OUTPUT || 'gas-create-receipts.json';
const chainId = toSafeInteger(process.env.CHAIN_ID || '31337', 'CHAIN_ID');
const chain = defineChain({ id: chainId, name: chainId === 31337 ? 'Anvil' : `Chain ${chainId}`, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
const account = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
const artifact = file => JSON.parse(readFileSync(file, 'utf8'));
const tokenArtifact = artifact('out/DaiTestToken.sol/DaiTestToken.json');
const factoryArtifact = artifact('out/Deploy.s.sol/DeployerFactory.json');
const timeZone = process.env.TIME_ZONE || DEFAULT_COMMUNITY_FIXTURE.timeZone;
const communityId = process.env.COMMUNITY_ID || '0x' + '11'.repeat(32);
const charterHash = process.env.CHARTER_HASH || '0x' + '22'.repeat(32);

export async function runCreationReceipts({ planOnly = false } = {}) {
  const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
  const wallet = createWalletClient({ account, chain, transport: http(rpcUrl) });
  const nonce = planOnly ? BigInt(process.env.DEPLOYER_NONCE || '0') : await publicClient.getTransactionCount({ address: account.address, blockTag: 'pending' });
  const tokenDecision = resolveTokenDeployment({
    chainId, tokenAddress: process.env.TOKEN_ADDRESS || '0x0000000000000000000000000000000000000000',
    deployTestToken: process.env.DEPLOY_TEST_TOKEN === 'true',
  });
  const plan = buildDeploymentPlan({
    root: process.cwd(), deployer: account.address, deployerNonce: nonce,
    tokenAddress: tokenDecision.tokenAddress, chainId, deployTestToken: tokenDecision.deployTestToken,
    timeZone, communityId, charterHash,
  });
  if (planOnly) {
    const result = { mode: 'OFFLINE_PLAN_ONLY', actualReceipts: false, rpcUrl: null, tokenProfile: 'DAI_18', oneDaiRaw: (10n ** 18n).toString(), gasCap: Number(gasCap), plan, records: [] };
    writeFileSync(output, JSON.stringify(jsonSafe(result), null, 2) + '\n');
    return result;
  }
  if (await publicClient.getChainId() !== chain.id) throw new Error('RPC chain ID mismatch');
  const latest = await publicClient.getBlock({ blockTag: 'latest' });
  assertBlockGasLimit(latest, 'latest block', gasCap);
  const { tokenReceipt, records } = await deployProductionPlan({ plan, publicClient, wallet, tokenArtifact, factoryArtifact, gasCap });
  verifyPlanReceipts(plan, records);
  const all = tokenReceipt ? [tokenReceipt, ...records] : records;
  const result = {
    mode: 'ACTUAL_RPC_RECEIPTS', actualReceipts: true, rpcUrl, chainId,
    tokenProfile: 'DAI_18', oneDaiRaw: (10n ** 18n).toString(), gasCap: toSafeInteger(gasCap, 'GAS_CAP'),
    blockGasLimit: toSafeInteger(latest.gasLimit, 'block gas limit'),
    tandaPayFactoryNonce: plan.tandaPayFactoryNonce, factoryNonceAfterDeployment: plan.factoryNonceAfterDeployment,
    testOnlyAdaptersExcluded: true,
    totalDeploymentGas: toSafeInteger(all.reduce((sum, row) => sum + BigInt(row.gasUsed), 0n), 'total deployment gas'),
    plan: { graphSha256: plan.graphSha256, factory: plan.factory, community: plan.community, libraries: plan.libraries, constructorArgBytes: plan.constructorArgBytes, rows: plan.rows.map(({ name, address, route, factoryNonce, runtimeBytes, initcodeBytes, creationLinks, runtimeLinks }) => ({ name, address, route, factoryNonce, runtimeBytes, initcodeBytes, creationLinks, runtimeLinks })) },
    records: all,
  };
  writeFileSync(output, JSON.stringify(jsonSafe(result), null, 2) + '\n');
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCreationReceipts({ planOnly: process.env.PLAN_ONLY === '1' }).then(result => console.log(JSON.stringify({ mode: result.mode, output, records: result.records.length, totalDeploymentGas: result.totalDeploymentGas }, null, 2))).catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
