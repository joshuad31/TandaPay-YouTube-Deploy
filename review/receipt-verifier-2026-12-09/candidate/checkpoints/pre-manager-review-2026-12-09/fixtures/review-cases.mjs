import { baseFixture, asFactory, A, H } from './fixture-base.mjs';
import { EvidenceError } from '../src/util.mjs';

export function setupReviewCase(id) {
  const fixture = baseFixture();
  const { policy, report, chain } = fixture;
  switch (id) {
    case 'canonical-reorg-old-hash-queryable':
      chain.mutate = (method, params, state) => {
        if (method === 'eth_getCode' && !state.reorged) { state.reorged = true; state.blocks['0xa'].hash = H.reorg; }
      };
      break;
    case 'api-object-byte-binding': fixture.mutateAfterBytes = f => { f.policy.stateAssertions[0].expected = '4'; }; break;
    case 'factory-wrong-caller':
      asFactory(fixture);
      chain.traceOverride = { type: 'CALL', from: A.deployer, to: A.factory, calls: [{ type: 'CREATE', from: A.wallet, to: A.community }] };
      break;
    case 'factory-reverted-ancestor':
      asFactory(fixture);
      chain.traceOverride = { type: 'CALL', from: A.deployer, to: A.factory, calls: [{ type: 'CALL', from: A.factory, to: A.wallet, failed: true, calls: [{ type: 'CREATE', from: A.factory, to: A.community }] }] };
      break;
    case 'absolute-rpc-timeout': fixture.transport = async () => new Promise(() => {}); fixture.timeoutMs = 20; break;
    case 'extra-state-record': report.stateAssertions.push({ id: 'extra', value: true }); break;
    case 'duplicate-code-record': report.code.push(structuredClone(report.code[0])); break;
    case 'transcript-transport-error': fixture.transport = async () => { throw new EvidenceError('INCOMPLETE', 'RPC transport error: fixture', 'rpc.eth_chainId', 'FIXTURE'); }; break;
    case 'gas-used-over-submitted': chain.receipts[H.tokenTx].gasUsed = '0x2dc6c1'; break;
    case 'malformed-quantity': report.transactions[0].gasLimit = '1e6'; break;
    case 'missing-receipt': delete chain.receipts[H.tokenTx]; break;
    case 'duplicate-inclusion': chain.blocks['0xa'].transactions = [H.tokenTx, H.tokenTx, H.communityTx]; break;
    case 'wrong-community-code': chain.codes[A.community] = '0x6004'; break;
    case 'failed-state-value': chain.stateValue = 4n; break;
    case 'policy-pin-mismatch': fixture.wrongPin = true; break;
    case 'response-size-bound': fixture.transport = async () => ({ status: 200, text: 'x'.repeat(100) }); fixture.maxResponseBytes = 16; break;
    case 'confinement-symlink-escape': break;
    case 'hex-identity-case':
      report.build.sourceTreeHash = report.build.sourceTreeHash.toUpperCase().replace('0X', '0x');
      report.build.contractSha256 = report.build.contractSha256.toUpperCase().replace('0X', '0x');
      report.code[0].runtimeHash = report.code[0].runtimeHash.toUpperCase().replace('0X', '0x');
      break;
    default: throw new Error(`No review fixture setup for ${id}`);
  }
  return fixture;
}
