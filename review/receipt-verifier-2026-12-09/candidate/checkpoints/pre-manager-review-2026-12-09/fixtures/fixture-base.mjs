import crypto from 'node:crypto';

export const A = {
  deployer: `0x${'11'.repeat(20)}`, token: `0x${'22'.repeat(20)}`, community: `0x${'33'.repeat(20)}`,
  library: `0x${'44'.repeat(20)}`, factory: `0x${'55'.repeat(20)}`, wallet: `0x${'66'.repeat(20)}`
};
export const H = {
  genesis: `0x${'cc'.repeat(32)}`, start: `0x${'aa'.repeat(32)}`, end: `0x${'bb'.repeat(32)}`, reorg: `0x${'dd'.repeat(32)}`,
  tokenTx: `0x${'01'.repeat(32)}`, communityTx: `0x${'02'.repeat(32)}`, bootstrapTx: `0x${'03'.repeat(32)}`, unknownTx: `0x${'04'.repeat(32)}`
};
const CODE = { token: '0x6001', community: '0x6002', library: '0x6003' };
const hash = value => `0x${crypto.createHash('sha256').update(value).digest('hex')}`;
const word = value => `0x${BigInt(value).toString(16).padStart(64, '0')}`;
const clone = value => structuredClone(value);

export function baseFixture() {
  const policy = {
    schema: 'tandapay-receipt-policy/v1', label: 'SYNTHETIC/NOT APPROVED — NON-PROTOCOL-RESULT',
    chain: { chainId: 31337, genesisHash: H.genesis, gasLimitCap: '4000000', blockGasLimitCap: '30000000' },
    build: { sourceTreeHash: hash('synthetic source tree'), contractSha256: hash('synthetic TandaPay.sol'), compilerVersion: 'synthetic-solc', linkerVersion: 'synthetic-linker', provenance: 'supplied trusted input; NOT source-to-bytecode proof' },
    blocks: [{ id: 'start', number: '10', hash: H.start }, { id: 'end', number: '12', hash: H.end }],
    operations: [
      { id: 'deploy-token', hash: H.tokenTx, from: A.deployer, to: null, input: '0x6001', blockId: 'start', transactionIndex: '0', gasLimit: '3000000', gasUsed: '1200000', provenance: 'direct', createdAddress: A.token },
      { id: 'deploy-community', hash: H.communityTx, from: A.deployer, to: null, input: '0x6002', blockId: 'start', transactionIndex: '1', gasLimit: '3000000', gasUsed: '1200000', provenance: 'direct', createdAddress: A.community },
      { id: 'complete-bootstrap', hash: H.bootstrapTx, from: A.deployer, to: A.community, input: '0xdeadbeef', blockId: 'end', transactionIndex: '0', gasLimit: '3000000', gasUsed: '1200000', provenance: 'call' }
    ],
    code: [
      { id: 'token', role: 'token', address: A.token, blockId: 'start', runtimeHash: hash(Buffer.from(CODE.token.slice(2), 'hex')) },
      { id: 'community', role: 'community', address: A.community, blockId: 'start', runtimeHash: hash(Buffer.from(CODE.community.slice(2), 'hex')) },
      { id: 'safe-erc20', role: 'library', address: A.library, blockId: 'start', runtimeHash: hash(Buffer.from(CODE.library.slice(2), 'hex')) }
    ],
    token: { address: A.token, blockId: 'start', decimals: 18 },
    wallets: [{ id: 'recipient', address: A.wallet, startBlockId: 'start', endBlockId: 'end', expectedDelta: '10', attributePerTransaction: false }],
    stateAssertions: [{ id: 'bootstrap-complete', to: A.community, blockId: 'end', data: '0x12345678', type: 'uint8', expected: '3' }, { id: 'credit-available', to: A.community, blockId: 'end', data: '0x87654321', type: 'bool', expected: true }],
    unknownOperations: 'reject'
  };
  const report = {
    schema: 'tandapay-receipt-report/v1', label: 'SYNTHETIC/NOT APPROVED — NON-PROTOCOL-RESULT', complete: true, build: clone(policy.build),
    chain: { chainId: 31337, genesisHash: H.genesis }, blocks: clone(policy.blocks),
    transactions: policy.operations.map(op => ({ id: op.id, hash: op.hash, from: op.from, to: op.to, input: op.input, blockHash: policy.blocks.find(b => b.id === op.blockId).hash, blockNumber: policy.blocks.find(b => b.id === op.blockId).number, transactionIndex: op.transactionIndex, status: 'success', gasLimit: op.gasLimit, gasUsed: op.gasUsed, ...(op.createdAddress ? { createdAddress: op.createdAddress } : {}) })),
    code: policy.code.map(c => ({ id: c.id, address: c.address, blockHash: policy.blocks.find(b => b.id === c.blockId).hash, runtimeHash: c.runtimeHash })),
    token: { address: A.token, blockHash: H.start, decimals: 18 },
    wallets: [{ id: 'recipient', startBalance: '1000', endBalance: '1010' }],
    stateAssertions: [{ id: 'bootstrap-complete', value: '3' }, { id: 'credit-available', value: true }]
  };
  return { policy, report, chain: createChain() };
}


export function createChain() {
  const blocks = {
    '0x0': { hash: H.genesis, number: '0x0', gasLimit: '0x1c9c380', transactions: [] },
    '0xa': { hash: H.start, number: '0xa', gasLimit: '0x1c9c380', transactions: [H.tokenTx, H.communityTx] },
    '0xc': { hash: H.end, number: '0xc', gasLimit: '0x1c9c380', transactions: [H.bootstrapTx] }
  };
  const txs = {};
  const receipts = {};
  const specs = [
    [H.tokenTx, A.token, '0x6001', H.start, '0xa', '0x0', true],
    [H.communityTx, A.community, '0x6002', H.start, '0xa', '0x1', true],
    [H.bootstrapTx, A.community, '0xdeadbeef', H.end, '0xc', '0x0', false]
  ];
  for (const [txHash, createdOrTarget, input, blockHash, blockNumber, transactionIndex, creation] of specs) {
    txs[txHash] = { hash: txHash, from: A.deployer, to: creation ? null : createdOrTarget, input, gas: '0x2dc6c0', blockHash, blockNumber, transactionIndex };
    receipts[txHash] = { transactionHash: txHash, transactionIndex, blockHash, blockNumber, status: '0x1', gasUsed: '0x124f80', contractAddress: creation ? createdOrTarget : null };
  }
  const codes = { [A.token]: CODE.token, [A.community]: CODE.community, [A.library]: CODE.library };
  return { blocks, txs, receipts, codes, balanceStart: 1000n, balanceEnd: 1010n, stateValue: 3n, creditAvailable: true, decimals: 18n, traceSupported: true, mutate: null };
}

export function transportFor(chain) {
  return async request => {
    const { method, params } = request;
    if (chain.mutate) chain.mutate(method, params, chain);
    if (method === 'eth_chainId') return response(request, '0x7a69');
    if (method === 'eth_getBlockByNumber') return response(request, params[0] === '0x0' ? chain.blocks['0x0'] : params[0] === '0xa' ? chain.blocks['0xa'] : params[0] === '0xc' ? chain.blocks['0xc'] : null);
    if (method === 'eth_getBlockByHash') {
      if (chain.reorged && params[0] === H.start) return response(request, { ...chain.blocks['0xa'], hash: H.start });
      return response(request, chain.blocks[params[0] === H.start ? '0xa' : params[0] === H.end ? '0xc' : '0x0']);
    }
    if (method === 'eth_getTransactionByHash') return response(request, chain.txs[params[0]] ?? null);
    if (method === 'eth_getTransactionReceipt') return response(request, chain.receipts[params[0]] ?? null);
    if (method === 'eth_getCode') return response(request, chain.codes[params[0].toLowerCase()] ?? '0x');
    if (method === 'debug_traceTransaction') {
      if (!chain.traceSupported) return rpcError(request, 'trace not supported');
      if (chain.traceOverride) return response(request, chain.traceOverride);
      return response(request, { type: 'CALL', from: A.deployer, to: A.factory, calls: [{ type: 'CREATE', from: A.factory, to: A.community, value: '0x0', gas: '0x2dc6c0', gasUsed: '0x124f80', input: '0x6002', output: CODE.community }] });
    }
    if (method === 'eth_call') {
      if (params[0].data === '0x313ce567') return response(request, word(chain.decimals));
      if (params[0].data === '0x87654321') return response(request, word(chain.creditAvailable ? 1 : 0));
      if (params[0].data.startsWith('0x70a08231')) {
        if (chain.historicalUnavailable) return response(request, '0x');
        return response(request, word(params[1] === H.start ? chain.balanceStart : chain.balanceEnd));
      }
      return response(request, word(chain.stateValue));
    }
    return rpcError(request, 'unexpected method');
  };
}

function response(request, result) {
  return { status: 200, text: JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(request.body).id, result }) };
}
function rpcError(request, message) {
  return { status: 200, text: JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(request.body).id, error: { code: -32601, message } }) };
}

export function asFactory(fixture) {
  const op = fixture.policy.operations.find(o => o.id === 'deploy-community');
  op.provenance = 'factory'; op.to = A.factory;
  const claim = fixture.report.transactions.find(t => t.id === op.id);
  claim.to = A.factory;
  fixture.chain.txs[op.hash].to = A.factory;
  delete fixture.chain.receipts[op.hash].contractAddress;
  return fixture;
}
