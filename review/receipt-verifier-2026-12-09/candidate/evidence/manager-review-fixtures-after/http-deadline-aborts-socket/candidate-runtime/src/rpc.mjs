import http from 'node:http';
import https from 'node:https';
import { EvidenceError, canonical, requireString, sha256 } from './util.mjs';

export const ALLOWED_METHODS = Object.freeze([
  'eth_chainId',
  'eth_getBlockByNumber',
  'eth_getBlockByHash',
  'eth_getTransactionByHash',
  'eth_getTransactionReceipt',
  'eth_getCode',
  'eth_getBalance',
  'eth_call',
  'debug_traceTransaction'
]);

export function validateEndpoint(urlString) {
  requireString(urlString, 'RPC URL', 'transport.endpoint');
  let url;
  try { url = new URL(urlString); } catch {
    throw new EvidenceError('FAIL', 'RPC endpoint must use a literal loopback host', 'transport.endpoint', 'ENDPOINT');
  }
  if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', '::1', 'localhost'].includes(url.hostname.replace(/^\[|\]$/g, '')) ||
      url.username || url.password || url.hash || url.search) {
    throw new EvidenceError('FAIL', 'RPC endpoint must use a literal loopback host', 'transport.endpoint', 'ENDPOINT');
  }
  return url;
}

export class RpcClient {
  constructor({ url, transport, timeoutMs = 5000, maxResponseBytes = 4 * 1024 * 1024 }) {
    this.url = validateEndpoint(url).toString();
    this.transport = transport ?? defaultTransport;
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new EvidenceError('FAIL', 'invalid RPC timeout', 'transport.timeout', 'CONFIG');
    if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1 || maxResponseBytes > 8 * 1024 * 1024) throw new EvidenceError('FAIL', 'invalid RPC response bound', 'transport.size', 'CONFIG');
    this.timeoutMs = timeoutMs;
    this.maxResponseBytes = maxResponseBytes;
    this.calls = [];
    this.nextId = 1;
  }

  async request(method, params = []) {
    if (!ALLOWED_METHODS.includes(method)) {
      throw new EvidenceError('FAIL', `RPC method is not allowlisted: ${method}`, 'transport.method', 'METHOD_NOT_ALLOWED');
    }
    const call = { id: this.nextId++, method, params };
    this.calls.push(call);
    const body = JSON.stringify({ jsonrpc: '2.0', id: call.id, method, params });
    const started = process.hrtime.bigint();
    let response;
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })), this.timeoutMs);
    });
    try {
      response = await Promise.race([this.transport({ url: this.url, method, params, body, timeoutMs: this.timeoutMs, maxResponseBytes: this.maxResponseBytes }), deadline]);
    } catch (error) {
      if (error instanceof EvidenceError) Object.assign(call, { error: { code: error.code, reason: error.reason } });
      else {
        const reason = error?.code === 'ETIMEDOUT' ? 'RPC timeout' : `RPC transport error: ${error?.message ?? 'unknown'}`;
        Object.assign(call, { error: { code: error?.code ?? 'RPC_TRANSPORT', reason } });
      }
      if (error instanceof EvidenceError) throw error;
      const reason = error?.code === 'ETIMEDOUT' ? 'RPC timeout' : `RPC transport error: ${error?.message ?? 'unknown'}`;
      throw new EvidenceError('INCOMPLETE', reason, `rpc.${method}`, 'RPC_TRANSPORT');
    } finally {
      clearTimeout(timer);
    }
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    call.durationMs = durationMs;
    if (response?.status !== 200) {
      const reason = response?.status === 302 ? 'redirects are not permitted' : `RPC HTTP status ${response?.status ?? 'missing'}`;
      Object.assign(call, { httpStatus: response?.status ?? null, error: { code: 'RPC_HTTP', reason } });
      throw new EvidenceError('FAIL', reason, 'transport.endpoint', 'RPC_HTTP');
    }
    const text = requireString(response.text, 'RPC response', `rpc.${method}`);
    call.rawResponseSha256 = sha256(text);
    if (Buffer.byteLength(text) > this.maxResponseBytes) {
      Object.assign(call, { error: { code: 'RPC_SIZE', reason: 'RPC response exceeds size bound' } });
      throw new EvidenceError('INCOMPLETE', 'RPC response exceeds size bound', `rpc.${method}`, 'RPC_SIZE');
    }
    let parsed;
    try { parsed = JSON.parse(text); } catch {
      Object.assign(call, { error: { code: 'RPC_JSON', reason: 'malformed RPC response' } });
      throw new EvidenceError('INCOMPLETE', 'malformed RPC response', `rpc.${method}`, 'RPC_JSON');
    }
    const hasResult = Object.hasOwn(parsed ?? {}, 'result');
    const hasError = Object.hasOwn(parsed ?? {}, 'error');
    if (!parsed || parsed.jsonrpc !== '2.0' || parsed.id !== call.id || hasResult === hasError || (hasError && (!parsed.error || typeof parsed.error !== 'object'))) {
      Object.assign(call, { error: { code: 'RPC_ENVELOPE', reason: 'malformed RPC response' } });
      throw new EvidenceError('INCOMPLETE', 'malformed RPC response', `rpc.${method}`, 'RPC_ENVELOPE');
    }
    const normalized = parsed.error ? { error: parsed.error } : { result: parsed.result };
    Object.assign(call, { durationMs, responseSha256: sha256(canonical(normalized)), normalizedResponse: normalized });
    if (parsed.error) throw new EvidenceError('INCOMPLETE', `RPC error: ${parsed.error.message ?? 'unknown'}`, `rpc.${method}`, 'RPC_ERROR');
    return parsed.result;
  }
}

function defaultTransport({ url, body, timeoutMs, maxResponseBytes }) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const requester = target.protocol === 'https:' ? https : http;
    const controller = new AbortController();
    let req;
    let res;
    let settled = false;
    let timer;
    const cleanup = () => {
      clearTimeout(timer);
      controller.abort();
      req?.destroy();
      res?.destroy();
      queueMicrotask(() => {
        req?.removeListener('error', onError);
        res?.removeListener('error', onError);
        res?.removeListener('data', onData);
        res?.removeListener('end', onEnd);
      });
    };
    const fail = error => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const succeed = value => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onError = error => fail(error);
    const onData = chunk => {
      bytes += chunk.length;
      if (bytes > maxResponseBytes) {
        fail(new EvidenceError('INCOMPLETE', 'RPC response exceeds size bound', 'transport.size', 'RPC_SIZE'));
        return;
      }
      chunks.push(chunk);
    };
    const onEnd = () => succeed({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') });
    const chunks = [];
    let bytes = 0;
    timer = setTimeout(() => fail(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })), timeoutMs);
    try {
      req = requester.request(target, { method: 'POST', signal: controller.signal, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, response => {
        res = response;
        res.on('data', onData);
        res.on('end', onEnd);
        res.on('error', onError);
      });
      req.on('error', onError);
      req.end(body);
    } catch (error) {
      fail(error);
    }
  });
}
