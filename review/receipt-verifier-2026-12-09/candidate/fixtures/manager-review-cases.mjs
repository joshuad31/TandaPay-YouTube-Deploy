import { baseFixture, H } from './fixture-base.mjs';

const ENDPOINTS = {
  'ipv6-loopback-accepted': 'http://[::1]:8545',
  'ipv4-loopback-accepted': 'http://127.0.0.1:8545',
  'localhost-accepted': 'http://localhost:8545',
  'ipv6-nonloopback-rejected': 'http://[::2]:8545',
  'ipv4-nonloopback-rejected': 'http://192.0.2.1:8545',
  'endpoint-credentials-rejected': 'http://user:pass@127.0.0.1:8545',
  'endpoint-query-rejected': 'http://127.0.0.1:8545?token=secret',
  'endpoint-fragment-rejected': 'http://127.0.0.1:8545#fragment'
};

export function setupManagerReviewCase(id) {
  const fixture = baseFixture();
  const { policy, report, chain } = fixture;
  switch (id) {
    case 'positive-control': case 'rpc-tx-index-valid': break;
    case 'wallet-delta-negative-pass':
      policy.wallets[0].expectedDelta = '-10'; report.wallets[0].endBalance = '990'; chain.balanceEnd = 990n; break;
    case 'wallet-delta-zero-pass':
      policy.wallets[0].expectedDelta = '0'; report.wallets[0].endBalance = '1000'; chain.balanceEnd = 1000n; break;
    case 'wallet-delta-positive-pass': break;
    case 'wallet-delta-negative-large-pass':
      policy.wallets[0].expectedDelta = '-10'; report.wallets[0].startBalance = '9007199254740993000'; report.wallets[0].endBalance = '9007199254740992990'; chain.balanceStart = 9007199254740993000n; chain.balanceEnd = 9007199254740992990n; break;
    case 'wallet-delta-negative-mismatch':
      policy.wallets[0].expectedDelta = '-10'; report.wallets[0].endBalance = '991'; chain.balanceEnd = 991n; break;
    case 'wallet-delta-unsafe-json-number': policy.wallets[0].expectedDelta = -10; break;
    case 'wallet-negative-balance': report.wallets[0].startBalance = '-1'; break;
    case 'rpc-tx-index-mismatch': chain.txs[H.bootstrapTx].transactionIndex = '0x7'; break;
    case 'rpc-tx-index-missing': delete chain.txs[H.bootstrapTx].transactionIndex; break;
    case 'rpc-tx-index-malformed': chain.txs[H.bootstrapTx].transactionIndex = 'seven'; break;
    case 'http-deadline-aborts-socket': break;
    default:
      if (ENDPOINTS[id]) fixture.endpoint = ENDPOINTS[id];
      else throw new Error(`No manager-review fixture setup for ${id}`);
  }
  return fixture;
}
