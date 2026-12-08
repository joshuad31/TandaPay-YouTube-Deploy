import { describe, expect, it } from 'vitest';
import { mockClaims } from '../data/mock';
import { createMockSnapshot } from '../data/mock';
import { reviewedBundleCommitment, reviewedTupleForVersion, reviewedTupleIsCurrent, validateWhitelistPlanAgainstSnapshot, whitelistArgs } from './claim-review';
import type { TransactionPlan } from '../types';

const salt = `0x${'a'.repeat(64)}`;
const claim = () => { const c = structuredClone(mockClaims[0]); c.currentFilingHash = c.revisions.at(-1)!.filingHash; return c; };
const plan = (tuple = reviewedTupleForVersion(claim(), 1, salt)): TransactionPlan => ({
  actionId: 'A11', label: 'Whitelist', functionName: 'whitelistClaim', args: whitelistArgs(tuple, '0xreview', '0xwriteup', '0xleader', 4, 1234),
  irreversible: [], consequences: [], buckets: [], metadata: { reviewedClaim: tuple },
});

describe('explicit reviewed-version binding', () => {
  it('uses the selected on-chain tuple, not the latest tuple', () => {
    const c = claim();
    expect(whitelistArgs(reviewedTupleForVersion(c, 1, salt), 'r', 'w', 'l', 4, 1234).slice(0, 4)).toEqual([c.id, 1, reviewedBundleCommitment(c, 1, c.revisions[0].evidenceHash, c.revisions[0].filingHash, salt), 'r']);
  });
  it('rejects an amendment that arrives before signing or mining', () => {
    const c = claim(); const snapshot = createMockSnapshot(); snapshot.claims = [c];
    const tuple = reviewedTupleForVersion(c, 2, salt);
    expect(reviewedTupleIsCurrent(tuple, c)).toBe(true);
    c.currentEvidenceVersion = 3; c.currentEvidenceHash = `0x${'3'.repeat(64)}`; c.currentFilingHash = `0x${'4'.repeat(64)}`;
    expect(validateWhitelistPlanAgainstSnapshot(plan(tuple), snapshot)).toMatch(/newer amendment/);
  });
  it('rejects whitelist-first ordering from a stale filed preview', () => {
    const c = claim(); const snapshot = createMockSnapshot(); snapshot.claims = [c];
    const tuple = reviewedTupleForVersion(c, 1, salt); c.status = 'WHITELISTED';
    expect(validateWhitelistPlanAgainstSnapshot(plan(tuple), snapshot)).toMatch(/no longer filed/);
  });
  it('rejects a preview outside the claim target funding period', () => {
    const c = claim(); const snapshot = createMockSnapshot(); snapshot.claims = [c]; snapshot.currentPeriodId = c.fundingPeriodId + 1;
    expect(validateWhitelistPlanAgainstSnapshot(plan(reviewedTupleForVersion(c, 2, salt)), snapshot)).toMatch(/different funding period/);
  });
  it('accepts an explicitly current reviewed tuple', () => {
    const c = claim(); const snapshot = createMockSnapshot(); snapshot.claims = [c];
    expect(validateWhitelistPlanAgainstSnapshot(plan(reviewedTupleForVersion(c, 2, salt)), snapshot)).toBeNull();
  });
});
