import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, defineChain, encodeAbiParameters, getCreateAddress, http, keccak256, stringToHex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:8545';
const gasCap = BigInt(process.env.GAS_CAP || '8000000');
const output = process.env.OUTPUT || 'gas-create-receipts.json';
const chain = defineChain({ id: 31337, name: 'Anvil', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
const account = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const wallet = createWalletClient({ account, chain, transport: http(rpcUrl) });
const records = [];
const artifact = (file) => JSON.parse(readFileSync(file, 'utf8'));

async function record(label, hash, sent) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const tx = await publicClient.getTransaction({ hash });
  records.push({ label, hash, blockNumber: Number(receipt.blockNumber), status: receipt.status, payer: tx.from, to: tx.to, gasLimit: Number(tx.gas), gasUsed: Number(receipt.gasUsed), calldataBytes: (tx.input.length - 2) / 2, contractAddress: receipt.contractAddress || null });
}

async function deploy(label, abi, bytecode, args = []) {
  try {
    const hash = await wallet.deployContract({ abi, bytecode, args, gas: gasCap });
    await record(label, hash);
    return records[records.length - 1].contractAddress;
  } catch (error) {
    records.push({ label, status: 'SUBMISSION_FAILED', error: String(error).slice(0, 500), gasLimit: Number(gasCap), payer: account.address });
    return null;
  }
}

async function callFactory(label, factory, abi, initcode) {
  try {
    const hash = await wallet.writeContract({ address: factory, abi, functionName: 'create', args: [initcode], gas: gasCap });
    await record(label, hash);
  } catch (error) {
    records.push({ label, status: 'SUBMISSION_FAILED', error: String(error).slice(0, 500), gasLimit: Number(gasCap), payer: account.address });
  }
}

function linkInitcode(object, name, libraries) {
  let linked = object;
  for (const [library, address] of Object.entries(libraries)) {
    const marker = `__$${keccak256(stringToHex(`contracts/TandaPay.sol:${library}`)).slice(2, 36)}$__`;
    linked = linked.split(marker).join(address.slice(2).toLowerCase());
  }
  if (linked.includes('__$')) throw new Error(`Unlinked placeholder remains in ${name}`);
  return linked;
}

const tokenArtifact = artifact('out/DaiTestToken.sol/DaiTestToken.json');
await deploy('DaiTestToken CREATE', tokenArtifact.abi, tokenArtifact.bytecode.object);
const nonce = await publicClient.getTransactionCount({ address: account.address, blockTag: 'pending' });
const factoryAddress = getCreateAddress({ from: account.address, nonce });
const names = ['TandaPayLifecycleLib', 'TandaPayMemberLib', 'TandaPayClaimLib', 'TandaPaySettlementLib', 'TandaPayRoleLib', 'TandaPayViewLib', 'TandaPayBootstrapLib'];
const libraries = Object.fromEntries(names.map((name, index) => [name, getCreateAddress({ from: factoryAddress, nonce: BigInt(index + 1) })]));
const factoryArtifact = artifact('out/Deploy.s.sol/DeployerFactory.json');
const factory = await deploy('DeployerFactory CREATE', factoryArtifact.abi, factoryArtifact.bytecode.object);
const factoryAbi = [{ type: 'function', name: 'create', stateMutability: 'nonpayable', inputs: [{ type: 'bytes' }], outputs: [{ type: 'address' }] }];
if (factory) {
  for (const [index, name] of names.entries()) {
    const lib = artifact(`out/TandaPay.sol/${name}.json`);
    await callFactory(`${name} CREATE via factory`, factory, factoryAbi, linkInitcode(lib.bytecode.object, name, libraries));
  }
  const community = artifact('out/TandaPay.sol/TandaPay.json');
  const tokenAddress = records.find((row) => row.label === 'DaiTestToken CREATE')?.contractAddress;
  if (!tokenAddress) throw new Error('DaiTestToken deployment failed');
  const args = encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'string' }, { type: 'bytes32' }, { type: 'bytes32' }], [tokenAddress, account.address, 'UTC', '0x' + '11'.repeat(32), '0x' + '22'.repeat(32)]);
  await callFactory('TandaPay CREATE via factory', factory, factoryAbi, linkInitcode(community.bytecode.object, 'TandaPay', libraries) + args.slice(2));
}
const totalDeploymentGas = records.reduce((sum, row) => sum + Number(row.gasUsed || 0), 0);
writeFileSync(output, JSON.stringify({ rpcUrl, tokenProfile: 'DAI_18', oneDaiRaw: (10n ** 18n).toString(), gasCap: Number(gasCap), totalDeploymentGas, records }, null, 2) + '\n');
console.log(JSON.stringify(records, null, 2));
