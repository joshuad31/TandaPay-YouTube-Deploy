import { EvidenceError, quantity, nonNegativeQuantity, indexQuantity, safeInteger, requireObject, requireArray, requireString, requireHash, requireAddress, requireHex } from './util.mjs';

function exactKeys(value, keys, label) {
  requireObject(value, label);
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new EvidenceError('FAIL', `unknown ${label} field: ${key}`, 'input', 'SCHEMA');
  }
  for (const key of keys) {
    if (!Object.hasOwn(value, key) && key !== 'createdAddress') throw new EvidenceError('FAIL', `missing ${label} field: ${key}`, 'input', 'SCHEMA');
  }
}

function requireLists(report) {
  for (const key of ['blocks','transactions','code','wallets','stateAssertions']) requireArray(report[key], `report ${key}`);
}

export function validateReport(report) {
  exactKeys(report, ['schema','label','complete','build','chain','blocks','transactions','code','token','wallets','stateAssertions'], 'report');
  if (report.schema !== 'tandapay-receipt-report/v1') throw new EvidenceError('FAIL', 'unsupported report schema', 'input', 'SCHEMA');
  requireString(report.label, 'report.label');
  if (typeof report.complete !== 'boolean') throw new EvidenceError('FAIL', 'complete must be boolean', 'input', 'SCHEMA');
  exactKeys(report.chain, ['chainId','genesisHash'], 'report chain');
  safeInteger(report.chain.chainId, 'report chainId'); requireHash(report.chain.genesisHash, 'report genesisHash');
  requireLists(report);
  for (const block of report.blocks) {
    exactKeys(block, ['id','number','hash'], 'report block'); requireString(block.id, 'block id'); indexQuantity(block.number, 'block number'); requireHash(block.hash, 'block hash');
  }
  for (const tx of report.transactions) {
    exactKeys(tx, ['id','hash','from','to','input','blockHash','blockNumber','transactionIndex','status','gasLimit','gasUsed','createdAddress'], 'report transaction');
    requireString(tx.id, 'transaction id'); requireHash(tx.hash, 'transaction hash'); requireAddress(tx.from, 'transaction from');
    if (tx.to !== null) requireAddress(tx.to, 'transaction to');
    requireHex(tx.input, 'transaction input'); requireHash(tx.blockHash, 'transaction blockHash'); indexQuantity(tx.blockNumber, 'blockNumber'); indexQuantity(tx.transactionIndex, 'transactionIndex');
    requireString(tx.status, 'transaction status'); quantity(tx.gasLimit, 'gasLimit', 'transaction'); quantity(tx.gasUsed, 'gasUsed', 'transaction');
    if (tx.createdAddress !== undefined && tx.createdAddress !== null) requireAddress(tx.createdAddress, 'createdAddress');
  }
  for (const code of report.code) {
    exactKeys(code, ['id','address','blockHash','runtimeHash'], 'report code'); requireString(code.id, 'code id'); requireAddress(code.address, 'code address'); requireHash(code.blockHash, 'code blockHash'); requireHash(code.runtimeHash, 'runtimeHash');
  }
  exactKeys(report.token, ['address','blockHash','decimals'], 'report token'); requireAddress(report.token.address, 'token address'); requireHash(report.token.blockHash, 'token blockHash'); safeInteger(report.token.decimals, 'token decimals');
  for (const wallet of report.wallets) {
    exactKeys(wallet, ['id','startBalance','endBalance'], 'report wallet'); requireString(wallet.id, 'wallet id'); nonNegativeQuantity(wallet.startBalance, 'startBalance'); nonNegativeQuantity(wallet.endBalance, 'endBalance');
  }
  for (const state of report.stateAssertions) {
    exactKeys(state, ['id','value'], 'report state assertion'); requireString(state.id, 'state id');
  }
  return report;
}
