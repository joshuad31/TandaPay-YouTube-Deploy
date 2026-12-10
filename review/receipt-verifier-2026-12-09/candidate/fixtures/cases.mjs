import { baseFixture, asFactory, A, H } from './fixture-base.mjs';

export function setupCase(id) {
  const fixture = baseFixture();
  const { policy, report, chain } = fixture;
  const tx = hash => report.transactions.find(t => t.hash === hash);
  switch (id) {
    case 'complete-valid': case 'direct-creation-valid': break;
    case 'factory-provenance-valid': asFactory(fixture); break;
    case 'wrong-genesis': chain.blocks['0x0'].hash = `0x${'ee'.repeat(32)}`; break;
    case 'wrong-build-hash': report.build.sourceTreeHash = `0x${'ef'.repeat(32)}`; break;
    case 'missing-transaction': delete chain.txs[H.tokenTx]; break;
    case 'pending-transaction': chain.txs[H.tokenTx].blockNumber = null; chain.txs[H.tokenTx].blockHash = null; break;
    case 'reverted-transaction': chain.receipts[H.tokenTx].status = '0x0'; break;
    case 'duplicate-hash': report.transactions.push({ ...structuredClone(tx(H.tokenTx)), id: 'duplicate-token' }); break;
    case 'duplicate-operation': report.transactions.push(structuredClone(tx(H.tokenTx))); break;
    case 'wrong-sender': tx(H.tokenTx).from = A.wallet; break;
    case 'wrong-target': tx(H.bootstrapTx).to = A.wallet; break;
    case 'wrong-input': tx(H.bootstrapTx).input = '0xabcdef'; break;
    case 'transaction-not-claimed-block': chain.blocks['0xa'].transactions = [H.communityTx]; break;
    case 'wrong-receipt-block-hash': chain.receipts[H.tokenTx].blockHash = H.end; break;
    case 'reorg-between-reads': chain.mutate = (method, params, state) => { if (method === 'eth_getBlockByHash' && params[0] === H.start) state.blocks['0xa'].hash = H.reorg; }; break;
    case 'claimed-versus-rpc-gas': tx(H.tokenTx).gasLimit = '3000001'; break;
    case 'actual-gas-over-cap': chain.txs[H.tokenTx].gas = '0x4c4b40'; break;
    case 'negative-quantity': tx(H.tokenTx).gasUsed = '-1'; break;
    case 'unsafe-number': tx(H.tokenTx).gasLimit = 3000000; break;
    case 'missing-bootstrap-complete-flag': report.transactions = report.transactions.filter(t => t.id !== 'complete-bootstrap'); break;
    case 'unknown-operation': report.transactions.push({ id: 'unknown', hash: H.unknownTx, from: A.deployer, to: A.community, input: '0x', blockHash: H.end, blockNumber: '12', transactionIndex: '1', status: 'success', gasLimit: '3000000', gasUsed: '1200000' }); break;
    case 'wrong-library-code': chain.codes[A.library] = '0x6004'; break;
    case 'missing-library-code': chain.codes[A.library] = '0x'; break;
    case 'wrong-token-decimals': chain.decimals = 19n; break;
    case 'factory-provenance-unavailable': asFactory(fixture); chain.traceSupported = false; break;
    case 'wrong-wallet-delta': chain.balanceEnd = 1009n; report.wallets[0].endBalance = '1009'; break;
    case 'credit-without-wallet-transfer': chain.balanceEnd = 1000n; report.wallets[0].endBalance = '1000'; break;
    case 'historical-state-unavailable': chain.historicalUnavailable = true; break;
    case 'ambiguous-same-block-attribution': policy.wallets[0].attributePerTransaction = true; chain.blocks['0xc'].transactions.push(H.unknownTx); break;
    case 'incomplete-state-assertion': report.stateAssertions = []; break;
    case 'wrong-direct-creation-address': chain.receipts[H.communityTx].contractAddress = A.wallet; break;
    case 'nonloopback-endpoint': case 'nonloopback-redirect': case 'rpc-timeout': case 'malformed-response': case 'attempted-mutating-rpc': case 'read-only-input-output-confinement': break;
    default: throw new Error(`No fixture setup for ${id}`);
  }
  if (id === 'nonloopback-redirect') fixture.transport = async () => ({ status: 302, text: '' });
  if (id === 'rpc-timeout') fixture.transport = async () => { throw Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }); };
  if (id === 'malformed-response') fixture.transport = async () => ({ status: 200, text: '{bad json' });
  if (id === 'nonloopback-endpoint') fixture.rpcUrl = 'https://rpc.example.invalid';
  return fixture;
}
