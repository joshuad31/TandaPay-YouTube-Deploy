import { keccak256, stringToHex } from 'viem';
import type { CommunitySnapshot, TransactionPlan } from '../types';
import { ZERO } from './format';

const canonicalize = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => [key, canonicalize(item)]));
  return value;
};

/** Keccak-256 over canonical JSON (recursively sorted object keys). */
export const filingCommitment = (payload: unknown) => keccak256(stringToHex(JSON.stringify(canonicalize(payload))));
/** Backward-compatible name; now a real digest rather than padded/truncated text. */
export const hash32 = (text: string) => filingCommitment({ text });
export const normalizeDigest = (value: string, label: string) => {
  const trimmed = value.trim();
  if (/^0x[0-9a-fA-F]{64}$/.test(trimmed)) return trimmed.toLowerCase() as `0x${string}`;
  if (trimmed.startsWith('0x')) throw new Error(`${label} must be a 32-byte 0x-prefixed hex digest.`);
  return filingCommitment({ [label]: trimmed });
};
export const formatAmountInput = (minorUnits: string) => {
  const value = BigInt(minorUnits);
  const whole = value / 1_000_000n; const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
};
export function parseAmount(value: string) {
  if (!/^\d+(\.\d{0,6})?$/.test(value.trim())) throw new Error('Enter a positive amount with at most six decimals.');
  const [whole, fraction = ''] = value.trim().split('.');
  return (BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, '0'))).toString();
}
export function premiumAmountReview(required: string, value: string) {
  const minorUnits = parseAmount(value); const requiredUnits = BigInt(required); const paid = BigInt(minorUnits);
  const classification = paid < requiredUnits ? 'underpayment' : paid > requiredUnits ? 'overpayment' : 'exact payment';
  return { minorUnits, classification, refund: paid < requiredUnits ? minorUnits : paid > requiredUnits ? (paid - requiredUnits).toString() : '0' } as const;
}
export function simplePlan(actionId: string, label: string, functionName: string, args: unknown[], consequences: string[], irreversible: string[], extra: Partial<TransactionPlan> = {}): TransactionPlan {
  return { actionId, label, functionName, args, consequences, irreversible, buckets: [], ...extra };
}
export const nextNonce = (s: CommunitySnapshot) => s.memberNonce + 1;
export function approvalPlan(s: CommunitySnapshot, amount = s.premiumRequired): TransactionPlan {
  return simplePlan('A06-APPROVAL', 'Approve exact token allowance', 'approve', [], [
    `Authorize TandaPay to pull at most ${amount} minor units for the separately reviewed protocol transaction.`,
    'Approval moves no premium and creates no coverage. It can remain if the later payment fails.',
  ], ['Token approval is a separate wallet signature and is not a claim decision.'], { amount, funding: 'TOKEN', buckets: [{ label: 'Wallet allowance → TandaPay spender', amount }] });
}
export function premiumPlan(s: CommunitySnapshot, amount = s.premiumRequired): TransactionPlan {
  return simplePlan('A06', 'Pay exact premium', 'payPremium', [s.premiumObligationPeriodId, amount, nextNonce(s), [], false], [
    `Base share ${s.premiumBase} and savings replenishment ${s.premiumSavings} are applied exactly.`,
    'Coverage is provisional until the premium window closes with at least three valid paid subgroups and full funding.',
    'A browser reminder is not a mandate: if you do not sign, the payment is missed.',
  ], ['A confirmed payment cannot be undone by this app. Underpayment is refunded and gives no coverage.'], {
    amount, funding: 'TOKEN',
    buckets: [{ label: 'Current → Next escrow (base premium)', amount: s.premiumBase }, { label: 'Wallet → individual savings', amount: s.premiumSavings }],
  });
}
export function finalizePlan(s: CommunitySnapshot, claimIds: number[]): TransactionPlan {
  return simplePlan('A12', 'Finalize all period claims', 'finalizeClaim', [s.lastMonthPeriodId || s.periodId, claimIds, nextNonce(s)], [
    `One outcome covers all ${claimIds.length} frozen claims. Your eligible contribution is released once, not once per claim.`,
    'Doing nothing has the same finalization result at Stage 3 close. You cannot defect after finalizing.',
  ], ['Finalization is irreversible and keeps your membership and savings obligations.'], { buckets: [{ label: 'U → L · eligible contribution reserved once', amount: s.premiumBase }] });
}
export function defectPlan(s: CommunitySnapshot, claimIds: number[]): TransactionPlan {
  const total = (BigInt(s.savings) + BigInt(s.premiumBase) + BigInt(s.refundCredit)).toString();
  return simplePlan('A13', 'Defect from period claims and exit', 'defect', [s.lastMonthPeriodId || s.periodId, claimIds, nextNonce(s)], [
    `You will be counted once against all ${claimIds.length} claims. Fracture is 12% of the fixed covered denominator.`,
    'All your own funds are returned immediately. Other members’ savings are not debited until Stage 3 close.',
    'If you are secretary, the top-ranked successor takes over in this same transaction.',
  ], ['Defection permanently removes your membership and cannot be reversed.'], { buckets: [{ label: 'All own funds → your wallet', amount: total }] });
}
export function refundPlan(ids: number[], total: string): TransactionPlan {
  return simplePlan('A19', 'Withdraw selected refunds', 'withdrawRefund', [ids, total], ['Only AVAILABLE credits can be withdrawn. Queued and held credits are excluded.'], ['A successful withdrawal marks each credit PAID and cannot be selected again.'], { buckets: [{ label: 'Refund liability → your wallet', amount: total }] });
}
export function injectionPlan(s: CommunitySnapshot, shortfallId: number, amount: string): TransactionPlan {
  return simplePlan('A16', 'Inject exact shortfall residual', 'injectShortfall', [shortfallId, amount, nextNonce(s)], [
    'Claim escrow is cured first when multiple emergencies are open. The deadline does not move.',
    'Injection is a non-refundable gift to the obligation, not member debt. Coverage activates only if subgroup structure is valid.',
  ], ['Injected funds cannot be withdrawn by the secretary.'], { amount, funding: 'TOKEN', buckets: [{ label: 'Secretary wallet → emergency escrow', amount: amount }] });
}
export function defaultPlan(s: CommunitySnapshot, action: 'sync' | 'close-premium' | 'close-stage3' | 'terminate' | 'recover' | 'append-calendar'): TransactionPlan {
  const config = {
    sync: ['A30', 'Process next due transition (bounded)', 'syncTime', [1], ['Apply up to one due calendar transition in canonical chronological order. Repeat until no transition remains pending; bounded steps avoid the over-cap no-arg catch-up case.']],
    'close-premium': ['A14', 'Process next due transition (bounded)', 'syncTime', [1], ['Apply one due transition. Repeat bounded steps until the premium close is materialized; fewer than three valid subgroups terminates immediately with no emergency window.']],
    'close-stage3': ['A15', 'Process Stage 3 close', 'closeStage3', [s.lastMonthPeriodId || s.periodId], ['Finalize every covered non-defector by silence. Check claim escrow first, then Next.']],
    terminate: ['A31', 'Materialize termination', 'terminate', [s.deadlines.find(d => d.label === 'Claim cure expires' && new Date(d.at) <= new Date()) ? 1 : 2], ['Termination is permanent and available only after a governing trigger. Reserved claim entitlement is protected before refunds.']],
    recover: ['A32', 'Materialize fracture recovery', 'recoverFracture', [s.lastMonthPeriodId || s.periodId], ['Requires three consecutive stable periods with no defections or quits. Only QUEUED refunds become AVAILABLE.']],
    'append-calendar': ['A30-CALENDAR', 'Append 24 deterministic calendar months', 'appendNextCalendarMonths', [24], ['Any caller may append future months. The contract derives every timestamp from the immutable timezone rule.', 'Existing months are immutable and no caller can choose dates or deadlines.']],
  } as const;
  const [actionId, label, functionName, args, consequences] = config[action];
  return simplePlan(actionId, label, functionName, [...args], [...consequences], [action === 'terminate' ? 'No new premiums, claims or membership actions will ever be accepted.' : 'Materialization is idempotent and does not duplicate debits or payouts.'], { spender: ZERO });
}
