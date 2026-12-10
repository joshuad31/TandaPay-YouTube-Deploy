import crypto from 'node:crypto';

export class EvidenceError extends Error {
  constructor(status, reason, assertion = 'input', code = 'EVIDENCE_ERROR') {
    super(reason);
    this.name = 'EvidenceError';
    this.status = status;
    this.reason = reason;
    this.assertion = assertion;
    this.code = code;
  }
}

export const HASH256 = /^0x[0-9a-fA-F]{64}$/;
export const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
export const DECIMAL = /^(0|[1-9][0-9]*)$/;

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}

export function requireObject(value, name, assertion = 'input') {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new EvidenceError('FAIL', `${name} must be an object`, assertion, 'SCHEMA');
  }
  return value;
}

export function requireArray(value, name, assertion = 'input') {
  if (!Array.isArray(value)) throw new EvidenceError('FAIL', `${name} must be an array`, assertion, 'SCHEMA');
  return value;
}

export function requireString(value, name, assertion = 'input') {
  if (typeof value !== 'string') throw new EvidenceError('FAIL', `${name} must be a string`, assertion, 'SCHEMA');
  return value;
}

export function requireHash(value, name, assertion = 'input') {
  requireString(value, name, assertion);
  if (!HASH256.test(value)) throw new EvidenceError('FAIL', `${name} must be a 32-byte hash`, assertion, 'SCHEMA');
  return value.toLowerCase();
}

export function requireAddress(value, name, assertion = 'input') {
  requireString(value, name, assertion);
  if (!ADDRESS.test(value)) throw new EvidenceError('FAIL', `${name} must be a 20-byte address`, assertion, 'SCHEMA');
  return value.toLowerCase();
}

export function requireHex(value, name, assertion = 'input') {
  requireString(value, name, assertion);
  if (!/^0x(?:[0-9a-fA-F]{2})*$/.test(value)) throw new EvidenceError('FAIL', `${name} must be hex data`, assertion, 'SCHEMA');
  return value.toLowerCase();
}

function normalizeQuantity(value, name, assertion, allowNegative = false) {
  if (!allowNegative && typeof value === 'string' && /^-?[0-9]+$/.test(value) && value.startsWith('-')) throw new EvidenceError('FAIL', 'quantity must be positive', assertion, 'QUANTITY');
  if (typeof value !== 'string' || !(allowNegative ? /^(0|-?[1-9][0-9]*)$/ : DECIMAL).test(value)) {
    throw new EvidenceError('FAIL', 'exact quantity must be a decimal string or canonical quantity', assertion, 'QUANTITY');
  }
  if (!allowNegative && BigInt(value) <= 0n) throw new EvidenceError('FAIL', 'quantity must be positive', assertion, 'QUANTITY');
  return BigInt(value);
}

export function quantity(value, name = 'quantity', assertion = 'input') {
  return normalizeQuantity(value, name, assertion);
}

export function nonNegativeQuantity(value, name = 'quantity', assertion = 'input') {
  if (value === '0') return 0n;
  return normalizeQuantity(value, name, assertion);
}

export function signedQuantity(value, name = 'quantity', assertion = 'input') {
  return normalizeQuantity(value, name, assertion, true);
}

export function indexQuantity(value, name = 'index') {
  if (typeof value !== 'string' || !DECIMAL.test(value) || BigInt(value) > BigInt(Number.MAX_SAFE_INTEGER)) throw new EvidenceError('FAIL', `${name} must be a safe decimal string`, 'input', 'SCHEMA');
  return BigInt(value);
}

export function rpcQuantity(value, name = 'RPC quantity', assertion = 'rpc') {
  if (typeof value !== 'string' || !/^0x(0|[1-9a-fA-F][0-9a-fA-F]*)$/.test(value)) {
    throw new EvidenceError('INCOMPLETE', `${name} is not a canonical RPC quantity`, assertion, 'RPC_MALFORMED');
  }
  return BigInt(value);
}

export function safeInteger(value, name, assertion = 'input') {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new EvidenceError('FAIL', `${name} must be a nonnegative safe integer`, assertion, 'SCHEMA');
  }
  return value;
}

export function expectEqual(actual, expected, reason, assertion, status = 'FAIL') {
  if (actual !== expected) {
    throw new EvidenceError(status, reason, assertion, 'MISMATCH');
  }
}

export function compareBuild(actual, expected, assertion = 'build.identity') {
  requireObject(actual, 'report.build', assertion);
  for (const key of ['sourceTreeHash', 'contractSha256', 'compilerVersion', 'linkerVersion', 'provenance']) {
    const normalizedExpected = typeof expected[key] === 'string' && /^(0x[0-9a-fA-F]{64}|[0-9a-fA-F]{64})$/.test(expected[key]) ? expected[key].toLowerCase() : expected[key];
    const normalizedActual = typeof actual[key] === 'string' && /^(0x[0-9a-fA-F]{64}|[0-9a-fA-F]{64})$/.test(actual[key]) ? actual[key].toLowerCase() : actual[key];
    expectEqual(normalizedActual, normalizedExpected, `build input hash mismatch: ${key}`, assertion);
  }
}

export function normalizeReportValue(type, value) {
  if (type === 'uint256') {
    const n = nonNegativeQuantity(value, 'state value', 'state.assertion');
    return `0x${n.toString(16).padStart(64, '0')}`;
  }
  if (type === 'uint8') {
    const n = nonNegativeQuantity(value, 'state value', 'state.assertion');
    if (n > 255n) throw new EvidenceError('FAIL', 'uint8 state value is out of range', 'state.assertion', 'ABI');
    return `0x${n.toString(16).padStart(64, '0')}`;
  }
  if (type === 'bool') {
    if (value !== true && value !== false) throw new EvidenceError('FAIL', 'bool state value must be boolean', 'state.assertion', 'ABI');
    return `0x${(value ? '1' : '0').padStart(64, '0')}`;
  }
  if (type === 'address') return `0x${requireAddress(value, 'state address', 'state.assertion').slice(2).padStart(64, '0')}`;
  if (type === 'bytes32') return requireHash(value, 'state bytes32', 'state.assertion');
  throw new EvidenceError('INCOMPLETE', `state ABI type unsupported: ${type}`, 'state.assertion', 'UNSUPPORTED');
}
