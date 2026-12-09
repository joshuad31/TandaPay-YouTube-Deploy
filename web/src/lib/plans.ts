import { keccak256, stringToHex } from 'viem';
import type { CommunitySnapshot, TransactionPlan } from '../types';
import { ONE_DAI, TOKEN_DECIMALS, ZERO } from './format';

const UINT256_MAX = (1n << 256n) - 1n;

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
export const formatAmountInput = (rawUnits: string) => {
  const value = BigInt(rawUnits);
  if (value < 0n || value > UINT256_MAX) throw new Error('Raw token amount must be an unsigned uint256.');
  const whole = value / ONE_DAI;
  const fraction = (value % ONE_DAI).toString().padStart(TOKEN_DECIMALS, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
};
export function parseAmount(value: string) {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{0,18})?$/.test(trimmed)) throw new Error('Enter a non-negative amount with at most 18 decimals.');
  const [whole, fraction = ''] = trimmed.split('.');
  const raw = BigInt(whole) * ONE_DAI + BigInt(fraction.padEnd(TOKEN_DECIMALS, '0'));
  if (raw > UINT256_MAX) throw new Error('Amount exceeds the uint256 token limit.');
  return raw.toString();
}
export function premiumBreakdown(s: CommunitySnapshot) {
  const required = BigInt(s.premiumRequired);
  const credit = BigInt(s.refundCredit || '0') < required ? BigInt(s.refundCredit || '0') : required;
  const external = required - credit;
  return { required, credit, external };
}
export function premiumAmountReview(required: string, value: string) {
  const minorUnits = parseAmount(value); const requiredUnits = BigInt(required);
  if (BigInt(minorUnits) < requiredUnits) throw new Error('maxAmount cannot be below the exact required gross amount.');
  return { minorUnits, classification: 'exact-or-revert' as const, refund: '0' };
}
export function simplePlan(actionId: string, label: string, functionName: string, args: unknown[], consequences: string[], irreversible: string[], extra: Partial<TransactionPlan> = {}): TransactionPlan {
  return { actionId, label, functionName, args, consequences, irreversible, buckets: [], ...extra };
}
export const nextNonce = (s: CommunitySnapshot) => s.memberNonce + 1;
export function approvalPlan(s: CommunitySnapshot, amount = premiumBreakdown(s).external.toString()): TransactionPlan {
  if (BigInt(amount) === 0n) throw new Error('Available refund credit covers the full gross requirement; no token approval is needed.');
  return simplePlan('A06-APPROVAL', 'Approve exact external token pull', 'approve', [], [
    `Authorize TandaPay to pull at most ${amount} raw DAI units (10^-18 DAI) for the separately reviewed protocol transaction.`,
    'Approval moves no premium and creates no coverage. It can remain if the later payment fails.',
  ], ['Token approval is a separate wallet signature and is not a claim decision.'], { amount, funding: 'TOKEN', functionSignature: 'approve(address,uint256)', buckets: [{ label: 'Wallet allowance → TandaPay spender', amount }] });
}
export function premiumPlan(s: CommunitySnapshot, maxAmount = s.premiumRequired): TransactionPlan {
  const { required, credit, external } = premiumBreakdown(s);
  if (BigInt(maxAmount) < required) throw new Error('maxAmount cannot be below the exact required gross amount.');
  return simplePlan('A06', 'Pay exact premium', 'payPremium', [s.premiumObligationPeriodId, maxAmount, nextNonce(s), false], [
    `Base share ${s.premiumBase} and savings replenishment ${s.premiumSavings} form required gross ${required}.`,
    `Available refund credit ${credit} is applied automatically; external token pull is ${external}.`,
    'Coverage is provisional until the premium window closes with at least three valid paid subgroups and full funding.',
    'A browser reminder is not a mandate: if you do not sign, the payment is missed.',
  ], ['A confirmed payment cannot be undone. A low maxAmount, failed transfer or insufficient external balance/allowance reverts atomically.'], {
    amount: external.toString(), funding: external === 0n ? 'NONE' : 'TOKEN', functionSignature: 'payPremium(uint256,uint256,uint256,bool)',
    buckets: [
      { label: 'Available refund credit → required gross', amount: credit.toString() },
      ...(external === 0n ? [] : [{ label: 'Wallet → required gross remainder', amount: external.toString() }]),
      { label: 'Required gross → Next escrow (base)', amount: s.premiumBase },
      ...(BigInt(s.premiumSavings) === 0n ? [] : [{ label: 'Required gross → individual savings', amount: s.premiumSavings }]),
    ],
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
export function refundPlan(_ids: number[], total: string): TransactionPlan {
  return simplePlan('A19', 'Withdraw all available member credits', 'withdraw', [], ['All AVAILABLE refunds and materialized terminal credits are settled together; held/queued credits are excluded until eligible.'], ['A successful withdrawal marks the settled credits PAID and cannot be repeated.'], { functionSignature: 'withdraw()', buckets: [{ label: 'Available member liabilities → your wallet', amount: total }] });
}
export function refundSweepPlan(): TransactionPlan {
  return simplePlan('A19-SWEEP', 'Sweep due refunds to recorded wallets', 'sweepRefunds', [], ['Any caller may pay one bounded page of due refunds. Recipients are the immutable recorded owners, never the caller-selected address.', 'Queued refunds pay only at C(k+3) while fracture continues, or all pay after recovery. Savings and claimant-only awards are excluded.'], ['A failed token transfer reverts the current page; retry pays completed earlier pages only once.'], { functionSignature: 'sweepRefunds()', buckets: [{ label: 'Due refund liabilities → recorded owner wallets', amount: '0' }] });
}
export function injectionPlan(s: CommunitySnapshot, shortfallId: number, amount: string): TransactionPlan {
  return simplePlan('A16', 'Inject exact shortfall residual', 'injectShortfall', [shortfallId, amount, nextNonce(s)], [
    'Claim escrow is cured first when multiple emergencies are open. The deadline does not move.',
    'Injection is a non-refundable gift to the obligation, not member debt. Coverage activates only if subgroup structure is valid.',
  ], ['Injected funds cannot be withdrawn by the secretary.'], { amount, funding: 'TOKEN', buckets: [{ label: 'Secretary wallet → emergency escrow', amount: amount }] });
}
export function defaultPlan(s: CommunitySnapshot, action: 'sync' | 'close-premium' | 'close-stage3' | 'terminate' | 'recover' | 'append-calendar'): TransactionPlan {
  const config = {
    sync: ['A30', 'Advance bounded maintenance', 'advance', [4], ['Apply up to four canonical bounded steps; heavy units remain isolated. Repeat until advance reports done; maintenance is permissionless and caller-paid.']],
    'close-premium': ['A14', 'Advance bounded maintenance', 'advance', [4], ['Apply up to four canonical bounded steps; heavy units remain isolated. Repeat until the premium close/terminal checkpoint is complete; fewer than three valid subgroups terminates with no emergency window.']],
    'close-stage3': ['A15', 'Process Stage 3 close', 'closeStage3', [s.lastMonthPeriodId || s.periodId], ['Finalize every covered non-defector by silence. Check claim escrow first, then Next.']],
    terminate: ['A31', 'Materialize termination', 'terminate', [s.deadlines.find(d => d.label === 'Claim cure expires' && new Date(d.at) <= new Date()) ? 1 : 2], ['Termination is permanent and available only after a governing trigger. Reserved claim entitlement is protected before refunds.']],
    recover: ['A32', 'Materialize fracture recovery', 'recoverFracture', [Math.max(1, (s.lastMonthPeriodId || s.periodId) - 1)], ['Requires the owner\'s rolling three-clean-period window; defections and unpaid-invalid losses reset it, graceful exits and paid-invalid classification do not.', 'Recovery makes every remaining queued refund due and bounded maintenance pays the recorded wallets.']],
    'append-calendar': ['A30-CALENDAR', 'Append 24 deterministic calendar months', 'appendNextCalendarMonths', [24], ['Any caller may append future months. The contract derives every timestamp from the immutable timezone rule.', 'Existing months are immutable and no caller can choose dates or deadlines.']],
  } as const;
  const [actionId, label, functionName, args, consequences] = config[action];
  return simplePlan(actionId, label, functionName, [...args], [...consequences], [action === 'terminate' ? 'No new premiums, claims or membership actions will ever be accepted.' : 'Materialization is idempotent and does not duplicate debits or payouts.'], { spender: ZERO, functionSignature: functionName === 'advance' ? 'advance(uint256)' : undefined });
}
