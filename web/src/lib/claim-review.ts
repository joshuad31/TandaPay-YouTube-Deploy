import { filingCommitment } from './plans';
import type { Claim, CommunitySnapshot, TransactionPlan } from '../types';

export interface ReviewedClaimTuple {
  claimId: number;
  version: number;
  evidenceHash: string;
  filingHash: string;
  bundleHash: string;
  salt: string;
}

export function reviewedBundleCommitment(claim: Claim, version: number, evidenceHash: string, filingHash: string, salt: string): string {
  if (!/^0x[0-9a-fA-F]{64}$/.test(salt)) throw new Error('Use a private random 32-byte review salt.');
  return filingCommitment({ domain: 'TandaPay.ReviewedBundle.v1', claimId: claim.id, version, evidenceHash, filingHash, salt, incidentPeriodId: claim.incidentPeriodId, incidentAt: claim.incidentAt, claimantIds: claim.claimantIds });
}

export function reviewedTupleForVersion(claim: Claim, version: number, salt: string): ReviewedClaimTuple {
  const revision = claim.revisions.find(item => item.version === version);
  if (!revision) throw new Error(`Version ${version} is not present in the retained private/on-chain history.`);
  const bundleHash = reviewedBundleCommitment(claim, version, revision.evidenceHash, revision.filingHash, salt);
  return { claimId: claim.id, version: revision.version, evidenceHash: revision.evidenceHash, filingHash: revision.filingHash, bundleHash, salt };
}

export function reviewedTupleIsCurrent(tuple: ReviewedClaimTuple, claim: Claim): boolean {
  return claim.status === 'FILED'
    && claim.currentEvidenceVersion === tuple.version
    && claim.currentEvidenceHash.toLowerCase() === tuple.evidenceHash.toLowerCase()
    && claim.currentFilingHash.toLowerCase() === tuple.filingHash.toLowerCase()
    && tuple.bundleHash.toLowerCase() === reviewedBundleCommitment(claim, tuple.version, tuple.evidenceHash, tuple.filingHash, tuple.salt).toLowerCase();
}

export function whitelistArgs(tuple: ReviewedClaimTuple, reviewHash: string, writeupHash: string, leaderReviewHash: string, nonce: number, deadline: number): unknown[] {
  return [tuple.claimId, tuple.version, tuple.bundleHash, reviewHash, writeupHash, leaderReviewHash, nonce, deadline];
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
