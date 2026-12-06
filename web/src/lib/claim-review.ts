import type { Claim, CommunitySnapshot, TransactionPlan } from '../types';

export interface ReviewedClaimTuple {
  claimId: number;
  version: number;
  evidenceHash: string;
  filingHash: string;
}

export function reviewedTupleForVersion(claim: Claim, version: number): ReviewedClaimTuple {
  const revision = claim.revisions.find(item => item.version === version);
  if (!revision) throw new Error(`Version ${version} is not present in the on-chain claim history.`);
  return { claimId: claim.id, version: revision.version, evidenceHash: revision.evidenceHash, filingHash: revision.filingHash };
}

export function reviewedTupleIsCurrent(tuple: ReviewedClaimTuple, claim: Claim): boolean {
  return claim.status === 'FILED'
    && claim.currentEvidenceVersion === tuple.version
    && claim.currentEvidenceHash.toLowerCase() === tuple.evidenceHash.toLowerCase()
    && claim.currentFilingHash.toLowerCase() === tuple.filingHash.toLowerCase();
}

export function whitelistArgs(tuple: ReviewedClaimTuple, reviewHash: string, writeupHash: string, leaderReviewHash: string, nonce: number): unknown[] {
  return [tuple.claimId, tuple.version, tuple.evidenceHash, tuple.filingHash, reviewHash, writeupHash, leaderReviewHash, nonce];
}

export function validateWhitelistPlanAgainstSnapshot(plan: TransactionPlan, snapshot: CommunitySnapshot): string | null {
  if (plan.actionId !== 'A11') return null;
  const tuple = plan.metadata?.reviewedClaim as ReviewedClaimTuple | undefined;
  if (!tuple) return 'Whitelist preview is missing its explicit reviewed-version binding.';
  const claim = snapshot.claims.find(item => item.id === tuple.claimId);
  if (!claim) return 'The reviewed claim is no longer present.';
  if (claim.status !== 'FILED') return 'The claim is no longer filed; it cannot be whitelisted from this preview.';
  if (claim.fundingPeriodId !== snapshot.currentPeriodId) return 'The claim targets a different funding period. Wait for that period’s Stage 2A and refresh the review.';
  if (!reviewedTupleIsCurrent(tuple, claim)) return 'A newer amendment exists. Review the new version explicitly before whitelisting.';
  return null;
}
