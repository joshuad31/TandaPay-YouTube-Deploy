import { FACTORY_ABI, assertAddress, assertHash, assertReceiptRow, factoryCreateData, toBigInt, toSafeInteger, verifyDeployedCode, verifyPlanReceipts } from './deployment-plan.mjs';

function normalizedHash(value, label) {
  try { return assertHash(value, label); } catch (error) { throw new Error(`${label}: ${error.message}`); }
}

export async function recordTransaction(publicClient, hash, label, options = {}) {
  const expectedHash = normalizedHash(hash, `${label} hash`);
  if (typeof publicClient.waitForTransactionReceipt === 'function') await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
  const transaction = await publicClient.getTransaction({ hash });
  const receipt = await publicClient.getTransactionReceipt({ hash });
  if (!transaction) throw new Error(`${label} transaction missing`);
  if (!receipt) throw new Error(`${label} receipt missing`);
  if (transaction.hash !== undefined && normalizedHash(transaction.hash, `${label} transaction hash`) !== expectedHash) throw new Error(`${label} returned transaction hash mismatch`);
  if (receipt.transactionHash !== undefined && normalizedHash(receipt.transactionHash, `${label} receipt hash`) !== expectedHash) throw new Error(`${label} receipt/transaction hash mismatch`);
  const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
  if (!block) throw new Error(`${label} block missing`);
  return assertReceiptRow({
    label, hash: expectedHash, transactionHash: receipt.transactionHash || transaction.hash || expectedHash,
    status: receipt.status, gasLimit: toSafeInteger(transaction.gas, `${label} gas limit`),
    gasUsed: toSafeInteger(receipt.gasUsed, `${label} gas used`),
    blockGasLimit: toSafeInteger(block.gasLimit, `${label} block gas limit`),
    blockNumber: toSafeInteger(receipt.blockNumber, `${label} block number`),
    transactionIndex: receipt.transactionIndex === undefined ? undefined : toSafeInteger(receipt.transactionIndex, `${label} transaction index`),
    contractAddress: receipt.contractAddress || null, to: transaction.to ?? null, from: transaction.from,
    input: transaction.input, transactionType: transaction.type ?? null,
    ...(options.kind ? { kind: options.kind } : {}),
  }, label, options.expectedStatus || 'success');
}

export async function verifyRecordedTransaction(publicClient, row, label = row?.label || 'recorded transaction') {
  const hash = assertHash(row?.hash, `${label} hash`);
  const [transaction, receipt] = await Promise.all([
    publicClient.getTransaction({ hash }),
    publicClient.getTransactionReceipt({ hash }),
  ]);
  if (!transaction || !receipt) throw new Error(`${label} transaction or receipt is missing from RPC`);
  if (transaction.hash !== undefined && assertHash(transaction.hash, `${label} RPC transaction hash`) !== hash) throw new Error(`${label} RPC transaction hash mismatch`);
  if (receipt.transactionHash !== undefined && assertHash(receipt.transactionHash, `${label} RPC receipt hash`) !== hash) throw new Error(`${label} RPC receipt hash mismatch`);
  if (String(transaction.from).toLowerCase() !== String(row.from).toLowerCase()) throw new Error(`${label} RPC sender mismatch`);
  if (String(transaction.to ?? '').toLowerCase() !== String(row.to ?? '').toLowerCase()) throw new Error(`${label} RPC destination mismatch`);
  if (String(transaction.input).toLowerCase() !== String(row.input).toLowerCase()) throw new Error(`${label} RPC calldata mismatch`);
  if (toBigInt(transaction.gas, `${label} RPC gas limit`) !== toBigInt(row.gasLimit, `${label} gas limit`)) throw new Error(`${label} RPC gas limit mismatch`);
  if (toBigInt(receipt.gasUsed, `${label} RPC gas used`) !== toBigInt(row.gasUsed, `${label} gas used`)) throw new Error(`${label} RPC gas used mismatch`);
  if (toBigInt(receipt.blockNumber, `${label} RPC block number`) !== toBigInt(row.blockNumber, `${label} block number`)) throw new Error(`${label} RPC block number mismatch`);
  if (row.transactionIndex !== undefined && receipt.transactionIndex !== undefined && toBigInt(receipt.transactionIndex, `${label} RPC transaction index`) !== toBigInt(row.transactionIndex, `${label} transaction index`)) throw new Error(`${label} RPC transaction index mismatch`);
  if (String(receipt.status) !== String(row.status)) throw new Error(`${label} RPC status mismatch`);
  if (String(receipt.contractAddress ?? '').toLowerCase() !== String(row.contractAddress ?? '').toLowerCase()) throw new Error(`${label} RPC contract address mismatch`);
  const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
  if (!block || toBigInt(block.gasLimit, `${label} RPC block gas limit`) !== toBigInt(row.blockGasLimit, `${label} block gas limit`)) throw new Error(`${label} RPC block gas limit mismatch`);
  return true;
}

export async function deployDirect({ wallet, publicClient, label, abi, initcode, gasCap, expectedAddress, kind = 'create', submit }) {
  assertGasCap(gasCap);
  const hash = submit ? await submit({ deploy: true, abi, bytecode: initcode }) : await wallet.deployContract({ abi, bytecode: initcode, gas: gasCap });
  const row = await recordTransaction(publicClient, hash, label, { kind });
  if (row.to !== null) throw new Error(`${label} direct CREATE has a destination`);
  if (row.input.toLowerCase() !== initcode.toLowerCase()) throw new Error(`${label} direct CREATE input mismatch`);
  if (expectedAddress && assertAddress(row.contractAddress, `${label} contract address`) !== assertAddress(expectedAddress, `${label} expected address`)) throw new Error(`${label} address mismatch`);
  return row;
}

export async function callFactory({ wallet, publicClient, label, factory, initcode, gasCap, expectedAddress, expectedRuntime, kind = 'factoryCreate', submit }) {
  assertGasCap(gasCap);
  const hash = submit ? await submit({ address: factory, abi: FACTORY_ABI, functionName: 'create', args: [initcode] }) : await wallet.writeContract({ address: factory, abi: FACTORY_ABI, functionName: 'create', args: [initcode], gas: gasCap });
  const row = await recordTransaction(publicClient, hash, label, { kind });
  if (assertAddress(row.to, `${label} destination`) !== assertAddress(factory, 'factory')) throw new Error(`${label} factory destination mismatch`);
  if (row.input.toLowerCase() !== factoryCreateData(initcode).toLowerCase()) throw new Error(`${label} factory calldata mismatch`);
  if (row.contractAddress !== null) throw new Error(`${label} factory call must not be a direct contract creation`);
  const code = await publicClient.getCode({ address: expectedAddress });
  if (!code || code === '0x') throw new Error(`${label} code missing at ${expectedAddress}`);
  if (expectedRuntime && code.toLowerCase() !== expectedRuntime.toLowerCase()) throw new Error(`${label} runtime mismatch at ${expectedAddress}`);
  return row;
}

function assertGasCap(value) {
  const gas = toSafeInteger(value, 'gasCap');
  if (gas <= 0 || gas > 4_000_000) throw new Error(`gasCap ${gas} exceeds 4,000,000`);
}

export async function deployProductionPlan({ plan, publicClient, wallet, tokenArtifact, factoryArtifact, gasCap, submit, tokenReceipt: existingTokenReceipt = null, records = [] }) {
  assertGasCap(gasCap);
  let tokenReceipt = existingTokenReceipt;
  if (plan.tokenWillDeploy && !tokenReceipt) {
    tokenReceipt = await deployDirect({
      wallet, publicClient, label: 'DaiTestToken CREATE', abi: tokenArtifact.abi,
      initcode: tokenArtifact.bytecode.object, gasCap, expectedAddress: plan.token, kind: 'create',
      submit: submit ? request => submit(request, { label: 'DaiTestToken CREATE', production: 'token', receiptKind: 'create' }) : undefined,
    });
  }
  for (let index = 0; index < plan.rows.length; ++index) {
    if (records[index]) continue;
    const row = plan.rows[index];
    const receipt = row.route === 'create'
      ? await deployDirect({
        wallet, publicClient, label: row.name, abi: factoryArtifact.abi,
        initcode: row.initcode, gasCap, expectedAddress: row.address,
        submit: submit ? request => submit(request, { label: row.name, production: 'plan', rowIndex: index, receiptKind: row.route }) : undefined,
      })
      : await callFactory({
        wallet, publicClient, label: row.name, factory: plan.factory,
        initcode: row.name === 'TandaPay' ? row.completeInitcode : row.initcode,
        gasCap, expectedAddress: row.address, expectedRuntime: row.runtime,
        submit: submit ? request => submit(request, { label: row.name, production: 'plan', rowIndex: index, receiptKind: row.route }) : undefined,
      });
    if (!submit) records[index] = receipt;
  }
  verifyPlanReceipts(plan, records);
  await verifyDeployedCode(plan, publicClient);
  return { tokenReceipt, records };
}
