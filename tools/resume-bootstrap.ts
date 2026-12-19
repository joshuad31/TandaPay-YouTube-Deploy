import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { readApprovedBaseSepoliaKey } from './signing';
import { resumeBootstrap } from './bootstrap-resume.mjs';
import { resumeDeploymentFromState } from './deployment-state.mjs';
import { buildDeploymentReport, validateDeploymentReport, writeDeploymentReport } from './deployment-report.mjs';

function arg(name: string) { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; }
function required(name: string) { const value = arg(name); if (!value) throw new Error(`--${name} is required`); return value; }
const ANVIL_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const;

async function main() {
  const recordPath = path.resolve(required('record'));
  const record = JSON.parse(readFileSync(recordPath, 'utf8'));
  const config = arg('config') ? JSON.parse(readFileSync(path.resolve(arg('config')!), 'utf8')) : record.config;
  if (!config) throw new Error('--config is required for records without embedded configuration');
  const key = record.chainId === 31337 ? ANVIL_KEY : readApprovedBaseSepoliaKey(required('private-key-file'));
  const account = privateKeyToAccount(key);
  const chain = defineChain({ id: record.chainId, name: record.chainId === 31337 ? 'Anvil' : 'Base Sepolia', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [config.rpcUrl] } } });
  const transport = http(config.rpcUrl, { timeout: 20_000, retryCount: 4, retryDelay: 750 });
  const publicClient = createPublicClient({ chain, transport });
  const wallet = createWalletClient({ account, chain, transport });
  if (await publicClient.getChainId() !== record.chainId) throw new Error('RPC chain ID mismatch');
  if (record.kind === 'tandapay-deployment-in-progress') {
    const { result } = await resumeDeploymentFromState({
      stateFile: recordPath, config, account, publicClient, wallet, gasCap: 4_000_000n,
      genesisHash: arg('genesis-hash'),
      tokenArtifact: JSON.parse(readFileSync('out/DaiTestToken.sol/DaiTestToken.json', 'utf8')),
      factoryArtifact: JSON.parse(readFileSync('out/Deploy.s.sol/DeployerFactory.json', 'utf8')),
      tandaPayAbi: JSON.parse(readFileSync('out/TandaPay.sol/TandaPay.json', 'utf8')).abi,
    });
    const latest = await publicClient.getBlock({ blockTag: 'latest' });
    const report = buildDeploymentReport({
      config: result.config, bootstrapConfig: result.bootstrapConfig, plan: result.plan,
      tokenDecision: result.tokenDecision, tokenReceipt: result.tokenReceipt,
      productionRecords: result.productionRecords, bootstrapRecords: result.bootstrapRecords,
      tokenDistribution: result.tokenDistribution, signingMode: 'RESUME', digest: result.digest,
      networkGasLimit: latest.gasLimit, explorer: record.chainId === 31337 ? 'NOT_APPLICABLE' : 'STOP: explorer verification required',
      status: record.chainId === 31337 ? 'PASS' : 'STOP',
    });
    validateDeploymentReport(report);
    const dir = path.resolve(`deployments/${record.chainId}`);
    const finalPath = path.join(dir, `${report.communityName.replace(/[^a-z0-9_-]+/gi, '-')}.json`);
    writeDeploymentReport(finalPath, report);
    const runtimeFile = record.chainId === 31337 ? path.resolve('web/public/runtime-config.local.json') : path.resolve('web/public/runtime-config.json');
    mkdirSync(path.dirname(runtimeFile), { recursive: true });
    writeFileSync(runtimeFile, JSON.stringify({
      mode: 'viem', chainId: report.chainId, rpcUrl: config.rpcUrl, communityAddress: report.communityAddress,
      tokenAddress: report.tokenAddress, deployerAgent: report.deployer, communityId: report.config.communityId,
      tokenSymbol: report.config.tokenSymbol, tokenDecimals: 18, tokenProfile: 'DAI_18', communityName: report.communityName,
      explorerUrl: report.config.explorerUrl, evidenceBaseUrl: report.config.evidenceUrl || '', corpusUrl: report.config.corpusUrl || '',
      deploymentBlock: report.deploymentBlock, logChunkSize: report.config.logChunkSize || 10_000, confirmations: report.config.confirmations,
    }, null, 2));
    console.log(JSON.stringify({ status: report.status, record: finalPath, state: recordPath, transactions: report.transactions.length, mints: report.tokenDistribution.length }, null, 2));
    return;
  }
  const result = await resumeBootstrap({ record, config, account, publicClient, wallet, gasCap: 4_000_000n });
  const output = path.resolve(`review/bootstrap-resume-${record.chainId}-${Date.now()}.json`);
  writeFileSync(output, JSON.stringify(result, null, 2));
  console.log(`Resume evidence: ${output}`);
}

main().catch(error => { console.error(error instanceof Error ? error.stack : error); process.exitCode = 1; });
