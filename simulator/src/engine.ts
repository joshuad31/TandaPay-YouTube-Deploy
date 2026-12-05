/** TP-P0.3 deterministic integer-only simulator. See simulator/README.md for scope. */
export type Amount = bigint;
export type SerializedAmount = string;
export type MemberStatus = 'ACTIVE' | 'UNPAID_INVALID' | 'PAID_INVALID' | 'DEFECTOR' | 'QUIT' | 'GRACEFUL_EXIT' | 'REMOVED';
export type RefundStatus = 'HELD' | 'QUEUED' | 'AVAILABLE';
export type BaseState = 'INITIALIZED' | 'DEFAULT' | 'FRACTURED' | 'TERMINATED';
export type Overlay = 'NONE' | 'PREMIUM_FREEZE' | 'CLAIM_HALT';
export type ShortfallCause = 'DEFECTOR' | 'UNPAID_INVALID' | 'PAID_INVALID';
export interface CommunityConfig {
  memberCount: number;
  cr: Amount | SerializedAmount;
  subgroupSizes?: number[];
  timeZone?: string;
  secretaryMemberId?: number;
  successors?: number[];
}
export interface ClaimSpec { claimId: string; claimantIds: number[] }
export interface ExitSpec { memberId: number; kind: 'GRACEFUL' | 'QUIT' | 'REMOVED' }
export interface PaymentSpec { memberId: number; amount?: Amount | SerializedAmount }
export interface PeriodSpec {
  sourceMonth: string;
  nonpayments?: number[];
  payments?: PaymentSpec[];
  claims?: ClaimSpec[];
  explicitFinalizations?: number[];
  defects?: number[];
  exits?: ExitSpec[];
  reassignments?: Record<number, number>;
  injections?: { after: 'A14' | 'A15'; claim?: Amount | SerializedAmount; next?: Amount | SerializedAmount };
  skipNextPayments?: boolean;
  /** Historical fixture quote roster, when it differs from the projected payer roster. */
  quoteMemberCount?: number;
  firstCoveredPeriod?: boolean;
}
export interface Scenario {
  name: string;
  description?: string;
  config: CommunityConfig;
  initialMonth: string;
  initialFunded?: boolean;
  initialNextFunded?: boolean;
  initialSavings?: Record<number, Amount | SerializedAmount>;
  periods: PeriodSpec[];
  resolveEmergencies?: boolean;
}
export interface Member {
  id: number; subgroupId: number; status: MemberStatus; savings: Amount;
  consecutiveMisses: number; paidPeriods: string[]; coverageByPeriod: string[];
  pendingExit?: { kind: ExitSpec['kind']; finalPeriodId: string };
}
export interface Subgroup { id: number; memberIds: number[]; valid: boolean; paidCount: number }
export interface Refund {
  id: string; memberId: number; sourcePeriodId: string;
  kind: 'UNDERPAYMENT' | 'EXCESS' | 'NO_CLAIM' | 'PAID_INVALID' | 'SAVINGS_EXIT' | 'TERMINATION';
  amount: Amount; status: RefundStatus; eligibleAt?: number; holdReason?: string;
}
export interface SavingsAllocation { shortfallId: string; memberId: number; amount: Amount; balanceAfter: Amount; tier: 'OLD_SUBGROUP' | 'COMMUNITY' }
export interface Shortfall {
  id: string; cause: ShortfallCause; escrowId: string; memberId?: number;
  amount: Amount; residual: Amount; deadline?: number; status: 'OPEN' | 'CURED'; allocations: SavingsAllocation[];
}
export interface PeriodClaim {
  claimId: string; incidentPeriodId: string; claimantIds: number[]; awards: Record<number, Amount>;
  reserved: Amount; terminalEntitlements?: Record<number, Amount>; paid: boolean;
}
export interface Period {
  id: string; sourceMonth: string; kind: 'CLAIM' | 'PREMIUM' | 'SAVINGS_ONLY'; cr: Amount; balance: Amount;
  contributions: Record<number, Amount>; originalContributions: Record<number, Amount>;
  paid: number[]; covered: number[]; coveredSnapshotFixed: boolean; validSubgroups: number[];
  paidInvalid: number[]; unpaidInvalid: number[]; defects: number[]; claims: PeriodClaim[];
  finalized: number[]; settled: boolean; closedAt?: number; a14Checked: boolean; a15Checked: boolean;
}
export interface SimulatorEvent {
  seq: number; effectiveAt: number; action: string; type: string; periodId?: string; memberId?: number;
  amount?: SerializedAmount; data: Record<string, unknown>;
}
export interface LedgerEntry {
  seq: number; eventSeq: number; effectiveAt: number; action: string; kind: string; debit: string; credit: string;
  amount: SerializedAmount; memberId?: number; periodId?: string;
}
export interface ConservationCheckpoint {
  label: string; B: string; U: string; S: string; Q: string; L: string; X: string; F: string; O: string; valid: boolean;
}
export interface Termination { reason: 'PREMIUM_FREEZE_EXPIRED' | 'CLAIM_HALT_EXPIRED' | 'FEWER_THAN_THREE_SUBGROUPS'; at: number; periodId: string; unmetAmount: Amount }
export interface SimulationResult {
  scenario: string; baseState: BaseState; overlay: Overlay; fractured: boolean; stableCount: number;
  termination?: Omit<Termination, 'unmetAmount'> & { unmetAmount: string };
  members: Array<{ id: number; subgroupId: number; status: MemberStatus; savings: string; paidPeriods: string[]; coverageByPeriod: string[] }>;
  subgroups: Subgroup[];
  periods: Array<Omit<Period, 'balance' | 'cr' | 'contributions' | 'originalContributions' | 'claims'> & {
    balance: string; cr: string; contributions: Record<number, string>; originalContributions: Record<number, string>;
    claims: Array<Omit<PeriodClaim, 'awards' | 'reserved' | 'terminalEntitlements'> & { awards: Record<number, string>; reserved: string; terminalEntitlements?: Record<number, string> }>;
  }>;
  refunds: Array<Omit<Refund, 'amount'> & { amount: string }>;
  shortfalls: Array<Omit<Shortfall, 'amount' | 'residual' | 'allocations'> & { amount: string; residual: string; allocations: Array<Omit<SavingsAllocation, 'amount' | 'balanceAfter'> & { amount: string; balanceAfter: string }> }>;
  events: SimulatorEvent[]; ledger: LedgerEntry[]; conservation: ConservationCheckpoint[];
  totals: { B: string; U: string; S: string; Q: string; L: string; X: string; F: string; O: string };
}
export interface CommunityPreview {
  memberCount: number; cr: string; originalPremium: string; savingsTarget: string;
  founderFirstInitPayment: string; newcomerSavingsOnly: string; firstCoveredBasePremium: string;
  firstCoveredRequiredPayment: string; founderSecondPayment: string; subgroupSizes: number[];
}
const ZERO = 0n, ONE = 1n, HOUR = 3600;
export const FRACTURE_PERCENT = 12n;
export function toAmount(value: Amount | SerializedAmount): Amount {
  const n = typeof value === 'bigint' ? value : BigInt(value);
  if (n < ZERO) throw new Error('Amounts must be nonnegative');
  return n;
}
export function ceilDiv(a: Amount, b: Amount): Amount {
  if (b <= ZERO) throw new Error('Division by zero');
  return (a + b - ONE) / b;
}
export function normalizeTopology(memberCount: number, subgroupSizes?: number[]): number[] {
  if (!Number.isInteger(memberCount) || memberCount < 12) throw new Error('memberCount must be an integer >= 12');
  const sizes = subgroupSizes ? [...subgroupSizes] : [];
  if (!subgroupSizes) {
    const groupCount = Math.max(3, Math.ceil(memberCount / 7));
    const base = Math.floor(memberCount / groupCount), remainder = memberCount % groupCount;
    for (let i = 0; i < groupCount; i++) sizes.push(base + (i < remainder ? 1 : 0));
  }
  if (sizes.length < 3 || sizes.some((n) => !Number.isInteger(n) || n < 4 || n > 7) || sizes.reduce((a, b) => a + b, 0) !== memberCount) throw new Error('Topology must have at least three subgroups of 4..7 and sum to memberCount');
  return sizes;
}
export function previewCommunity(config: CommunityConfig): CommunityPreview {
  const sizes = normalizeTopology(config.memberCount, config.subgroupSizes), cr = toAmount(config.cr);
  if (cr === ZERO) throw new Error('CR must be positive');
  const original = ceilDiv(cr, BigInt(config.memberCount)), target = ceilDiv(6n * original, 5n);
  const founderInit = ceilDiv(11n * original, 10n);
  return { memberCount: config.memberCount, cr: cr.toString(), originalPremium: original.toString(), savingsTarget: target.toString(), founderFirstInitPayment: founderInit.toString(), newcomerSavingsOnly: founderInit.toString(), firstCoveredBasePremium: original.toString(), firstCoveredRequiredPayment: (original + target).toString(), founderSecondPayment: (original + target - founderInit).toString(), subgroupSizes: sizes };
}
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function offsetSeconds(date: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return name === 'GMT' || !match ? 0 : (match[1] === '+' ? 1 : -1) * (Number(match[2]) * HOUR + Number(match[3]) * 60);
}
export function localMidnight(month: string, day: number, timeZone = 'America/Chicago'): number {
  const [y, m] = month.split('-').map(Number), desired = Date.UTC(y, m - 1, day);
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  let instant = Math.floor(desired / 1000);
  for (let i = 0; i < 6; i++) {
    const parts = formatter.formatToParts(new Date(instant * 1000));
    const value = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const localAsUTC = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
    if (localAsUTC === desired) return instant;
    instant += (desired - localAsUTC) / 1000;
  }
  throw new Error(`Unable to resolve local midnight in ${timeZone}`);
}
export interface PeriodCalendar { sourceMonth: string; nextMonth: string; stage1Start: number; stage1Close: number; stage3Start: number; stage3Close: number }
export function periodCalendar(sourceMonth: string, timeZone = 'America/Chicago'): PeriodCalendar {
  if (!/^\d{4}-\d{2}$/.test(sourceMonth)) throw new Error('sourceMonth must be YYYY-MM');
  const [y, m] = sourceMonth.split('-').map(Number), prior = new Date(Date.UTC(y, m - 2, 1));
  const priorMonth = `${prior.getUTCFullYear()}-${String(prior.getUTCMonth() + 1).padStart(2, '0')}`;
  const daysInPrior = new Date(Date.UTC(y, m - 1, 0)).getUTCDate(), nextMonth = addMonths(sourceMonth, 1);
  return { sourceMonth, nextMonth, stage1Start: localMidnight(priorMonth, daysInPrior - 2, timeZone), stage1Close: localMidnight(sourceMonth, 1, timeZone), stage3Start: localMidnight(nextMonth, 1, timeZone), stage3Close: localMidnight(nextMonth, 4, timeZone) };
}
function ids(obj: Record<number, Amount>): number[] { return Object.keys(obj).map(Number).sort((a, b) => a - b); }
function sum(values: Amount[]): Amount { return values.reduce((a, b) => a + b, ZERO); }
function recordAmounts(record: Record<number, Amount>): Record<number, string> { return Object.fromEntries(ids(record).map((id) => [id, record[id].toString()])); }
function awardsFor(cr: Amount, claimants: number[]): Record<number, Amount> {
  const unique = [...new Set(claimants)].sort((a, b) => a - b), base = cr / BigInt(unique.length), residue = Number(cr % BigInt(unique.length));
  return Object.fromEntries(unique.map((id, index) => [id, base + (index < residue ? ONE : ZERO)]));
}
function capAwards(total: Amount, awards: Record<number, Amount>): Record<number, Amount> {
  const keys = ids(awards), awardSum = sum(Object.values(awards));
  if (!keys.length || awardSum === ZERO) return {};
  const shares: Amount[] = keys.map((id) => total * awards[id] / awardSum);
  let residue = total - sum(shares);
  const order = keys.map((id, i) => ({ id, i, remainder: total * awards[id] % awardSum })).sort((a, b) => a.remainder === b.remainder ? a.id - b.id : a.remainder > b.remainder ? -1 : 1);
  for (const item of order) { if (residue === ZERO) break; shares[item.i] += ONE; residue -= ONE; }
  return Object.fromEntries(keys.map((id, i) => [id, shares[i]]));
}
function totalReserved(period: Period): Amount { return sum(period.claims.map((c) => c.reserved)); }

export class Simulator {
  readonly config: CommunityConfig;
  readonly timeZone: string;
  readonly members = new Map<number, Member>();
  readonly subgroups = new Map<number, Subgroup>();
  readonly periods = new Map<string, Period>();
  readonly refunds: Refund[] = [];
  readonly shortfalls: Shortfall[] = [];
  readonly events: SimulatorEvent[] = [];
  readonly ledger: LedgerEntry[] = [];
  readonly conservation: ConservationCheckpoint[] = [];
  readonly initialSavingsTarget: Amount;
  readonly originalPremium: Amount;
  currentId: string;
  nextId: string;
  baseState: BaseState = 'INITIALIZED';
  overlay: Overlay = 'NONE';
  fractured = false;
  stableCount = 0;
  termination?: Termination;
  claimDeadline?: number;
  premiumDeadline?: number;
  pendingStructuralTermination = false;
  private eventSeq = 0;
  private ledgerSeq = 0;
  private refundSeq = 0;
  private shortfallSeq = 0;
  private lastEventSeq = 0;
  private secretaryId: number;
  private successors: number[];
  private emergencyOrder: Array<{ kind: 'CLAIM' | 'PREMIUM'; periodId: string; deadline: number }> = [];
  private strandedX = ZERO;

  constructor(config: CommunityConfig, initialMonth: string, options: { initialFunded?: boolean; initialNextFunded?: boolean; initialSavings?: Record<number, Amount | SerializedAmount> } = {}) {
    const preview = previewCommunity(config);
    this.config = { ...config, cr: toAmount(config.cr) };
    this.timeZone = config.timeZone ?? 'America/Chicago';
    this.originalPremium = toAmount(preview.originalPremium);
    this.initialSavingsTarget = toAmount(preview.savingsTarget);
    this.secretaryId = config.secretaryMemberId ?? 1;
    this.successors = config.successors?.length ? [...config.successors] : [2, 3];
    let memberId = 1;
    preview.subgroupSizes.forEach((size, index) => {
      const subgroupId = index + 1, memberIds: number[] = [];
      for (let i = 0; i < size; i++, memberId++) {
        memberIds.push(memberId);
        const savings = options.initialSavings?.[memberId] === undefined ? this.initialSavingsTarget : toAmount(options.initialSavings[memberId]);
        this.members.set(memberId, { id: memberId, subgroupId, status: 'ACTIVE', savings, consecutiveMisses: 0, paidPeriods: [], coverageByPeriod: [] });
      }
      this.subgroups.set(subgroupId, { id: subgroupId, memberIds, valid: true, paidCount: size });
    });
    const initialFunded = options.initialFunded !== false;
    this.currentId = initialMonth;
    this.nextId = addMonths(initialMonth, 1);
    const current = this.newPeriod(initialMonth, initialFunded ? 'CLAIM' : 'SAVINGS_ONLY', initialFunded);
    this.periods.set(current.id, current);
    this.baseState = initialFunded ? 'DEFAULT' : 'INITIALIZED';
    if (initialFunded) this.coverAll(current);
    if (options.initialNextFunded && initialFunded) {
      const next = this.newPeriod(this.nextId, 'PREMIUM', true);
      this.periods.set(next.id, next);
      this.coverAll(next);
    }
    this.emit('A01', 'CommunityInitialized', 0, { memberCount: this.members.size, initialCR: this.config.cr.toString(), successors: this.successors, subgroupSizes: preview.subgroupSizes });
    for (const member of this.members.values()) {
      let amount = member.savings;
      for (const p of this.periods.values()) amount += p.contributions[member.id] ?? ZERO;
      if (amount > ZERO) this.externalIn(amount, 'A01', 0, member.id, undefined, 'INITIAL');
    }
    this.checkpoint('initialized');
  }
  private newPeriod(id: string, kind: Period['kind'], funded: boolean): Period {
    const cr = toAmount(this.config.cr), contributions: Record<number, Amount> = {};
    if (funded && kind !== 'SAVINGS_ONLY') {
      const base = ceilDiv(cr, BigInt(this.members.size));
      for (const member of this.members.values()) contributions[member.id] = base;
    }
    return { id, sourceMonth: id, kind, cr, balance: sum(Object.values(contributions)), contributions, originalContributions: { ...contributions }, paid: ids(contributions), covered: [], coveredSnapshotFixed: false, validSubgroups: [], paidInvalid: [], unpaidInvalid: [], defects: [], claims: [], finalized: [], settled: false, a14Checked: false, a15Checked: false };
  }
  private coverAll(period: Period): void {
    period.covered = [...this.members.keys()].sort((a, b) => a - b);
    period.coveredSnapshotFixed = true;
    period.validSubgroups = [...this.subgroups.keys()];
    for (const id of period.covered) if (!this.members.get(id)!.coverageByPeriod.includes(period.id)) this.members.get(id)!.coverageByPeriod.push(period.id);
  }
  private emit(action: string, type: string, at: number, data: Record<string, unknown> = {}, periodId?: string, memberId?: number, amount?: Amount): number {
    const seq = ++this.eventSeq;
    this.events.push({ seq, effectiveAt: at, action, type, periodId, memberId, amount: amount?.toString(), data });
    this.lastEventSeq = seq;
    return seq;
  }
  private move(action: string, kind: string, debit: string, credit: string, amount: Amount, at: number, memberId?: number, periodId?: string): void {
    this.ledger.push({ seq: ++this.ledgerSeq, eventSeq: this.lastEventSeq, effectiveAt: at, action, kind, debit, credit, amount: amount.toString(), memberId, periodId });
  }
  private externalIn(amount: Amount, action: string, at: number, memberId: number, periodId?: string, credit = 'U'): void { this.move(action, 'EXTERNAL_IN', `WALLET:${memberId}`, credit, amount, at, memberId, periodId); }
  private externalOut(amount: Amount, action: string, at: number, memberId: number, credit: string): void { this.move(action, 'EXTERNAL_OUT', credit, `WALLET:${memberId}`, amount, at, memberId); }
  totals(): { B: Amount; U: Amount; S: Amount; Q: Amount; L: Amount; X: Amount; F: Amount; O: Amount } {
    let U = ZERO, S = ZERO, Q = ZERO, L = ZERO, F = ZERO, O = ZERO;
    for (const p of this.periods.values()) U += p.balance;
    for (const m of this.members.values()) S += m.savings;
    for (const r of this.refunds) Q += r.amount;
    for (const p of this.periods.values()) L += totalReserved(p);
    for (const e of this.ledger) { if (e.kind === 'EXTERNAL_IN') F += toAmount(e.amount); if (e.kind === 'EXTERNAL_OUT') O += toAmount(e.amount); }
    return { B: U + S + Q + L + this.strandedX, U, S, Q, L, X: this.strandedX, F, O };
  }
  private checkpoint(label: string): void {
    const t = this.totals();
    this.conservation.push({ label, ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.toString()])), valid: t.F === t.O + t.B } as ConservationCheckpoint);
  }
  assertInvariant(): void {
    const t = this.totals();
    if (t.F !== t.O + t.B) throw new Error(`Conservation failure at ${this.events.at(-1)?.type ?? 'unknown'}: ${JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.toString()])))}`);
  }
  private creditRefund(memberId: number, sourcePeriodId: string, kind: Refund['kind'], amount: Amount, action: string, at: number, status: RefundStatus, eligibleAt?: number, holdReason?: string): Refund {
    if (amount === ZERO) throw new Error('Zero refund');
    const refund: Refund = { id: `R${++this.refundSeq}`, memberId, sourcePeriodId, kind, amount, status, eligibleAt, holdReason };
    this.refunds.push(refund);
    this.emit(action, 'RefundCredited', at, { refundId: refund.id, class: kind, amount: amount.toString(), status, eligibleAt, holdReason }, sourcePeriodId, memberId, amount);
    const debit = kind === 'SAVINGS_EXIT' ? `S:${memberId}` : kind === 'UNDERPAYMENT' ? `WALLET:${memberId}` : `U:${sourcePeriodId}`;
    this.move(action, 'INTERNAL', debit, `Q:${refund.id}`, amount, at, memberId, sourcePeriodId);
    return refund;
  }
  private proRataRefund(period: Period, action: string, at: number): void {
    const eligible = ids(period.originalContributions).filter((id) => (period.originalContributions[id] ?? ZERO) > ZERO && this.members.get(id)?.status !== 'DEFECTOR');
    const total = period.balance;
    if (total === ZERO || eligible.length === 0) return;
    const base = total / BigInt(eligible.length), residue = Number(total % BigInt(eligible.length));
    eligible.forEach((id, index) => {
      const amount = base + (index < residue ? ONE : ZERO);
      if (amount === ZERO) return;
      period.contributions[id] = ZERO;
      period.balance -= amount;
      const queued = this.fractured, eligibleAt = queued ? localMidnight(addMonths(period.sourceMonth, 3), 1, this.timeZone) : at;
      this.creditRefund(id, period.id, 'NO_CLAIM', amount, action, at, queued ? 'QUEUED' : 'AVAILABLE', eligibleAt);
      this.emit(action, 'RefundStatusChanged', at, { refundId: this.refunds.at(-1)!.id, from: 'HELD', to: queued ? 'QUEUED' : 'AVAILABLE', reason: queued ? 'N_MINUS_3' : 'DAY4' }, period.id, id);
    });
  }
  /** ACC-05 water-fill: floor(R/n)+1 to lowest IDs, capped, then repeat. */
  waterFill(amount: Amount, eligibleIds: number[], shortfallId: string, tier: 'OLD_SUBGROUP' | 'COMMUNITY', at: number, action: string): Amount {
    let remaining = amount;
    const balances = new Map(eligibleIds.filter((id) => (this.members.get(id)?.savings ?? ZERO) > ZERO).sort((a, b) => a - b).map((id) => [id, this.members.get(id)!.savings]));
    while (remaining > ZERO && balances.size > 0) {
      const n = BigInt(balances.size), floor = remaining / n, residue = Number(remaining % n);
      const entries = [...balances.entries()], drained: number[] = [];
      entries.forEach(([id, balance], index) => {
        if (remaining === ZERO) return;
        const proposal = floor + (index < residue ? ONE : ZERO), debit = proposal > balance ? balance : proposal;
        if (debit === ZERO) return;
        const member = this.members.get(id)!;
        member.savings -= debit; remaining -= debit;
        const allocation = { shortfallId, memberId: id, amount: debit, balanceAfter: member.savings, tier };
        this.shortfalls.find((s) => s.id === shortfallId)?.allocations.push(allocation);
        this.emit(action, 'SavingsDebited', at, { ...allocation, amount: debit.toString(), balanceAfter: member.savings.toString() }, this.shortfalls.find((s) => s.id === shortfallId)?.escrowId, id, debit);
        this.move(action, 'INTERNAL', `S:${id}`, 'U:SHORTFALL', debit, at, id);
        if (member.savings === ZERO) drained.push(id);
      });
      for (const id of drained) balances.delete(id);
    }
    return remaining;
  }
  private allocateShortfall(cause: ShortfallCause, escrow: Period, amount: Amount, at: number, action: string, memberId?: number, creditEscrow = true): Shortfall {
    const shortfall: Shortfall = { id: `SF${++this.shortfallSeq}`, cause, escrowId: escrow.id, memberId, amount, residual: amount, status: 'OPEN', allocations: [] };
    this.shortfalls.push(shortfall);
    this.emit(action, 'ShortfallCreated', at, { shortfallId: shortfall.id, cause, escrowId: escrow.id, amount: amount.toString() }, escrow.id, memberId, amount);
    if (amount === ZERO) { shortfall.status = 'CURED'; return shortfall; }
    const eligible = escrow.covered.filter((id) => this.members.get(id)?.status !== 'DEFECTOR');
    const tiers: Array<{ ids: number[]; tier: 'OLD_SUBGROUP' | 'COMMUNITY' }> = [];
    if (cause === 'DEFECTOR' && memberId !== undefined) {
      const oldSubgroup = this.members.get(memberId)!.subgroupId;
      tiers.push({ ids: eligible.filter((id) => this.members.get(id)!.subgroupId === oldSubgroup), tier: 'OLD_SUBGROUP' });
    }
    tiers.push({ ids: eligible, tier: 'COMMUNITY' });
    let residual = amount;
    for (const t of tiers) { residual = this.waterFill(residual, t.ids, shortfall.id, t.tier, at, action); if (residual === ZERO) break; }
    // Only savings actually debited enter U; the residual remains a real gap.
    if (creditEscrow) escrow.balance += amount - residual;
    shortfall.residual = residual;
    if (residual === ZERO) { shortfall.status = 'CURED'; this.emit(action, 'ShortfallCured', at, { shortfallId: shortfall.id, amount: amount.toString() }, escrow.id, memberId, amount); }
    return shortfall;
  }
  private claimResidual(): Amount {
    const p = this.periods.get(this.currentId);
    if (!p || !p.claims.length || p.claims.every((c) => c.paid)) return ZERO;
    const reserved = totalReserved(p);
    return reserved >= p.cr ? ZERO : p.cr - reserved;
  }
  private nextResidual(): Amount {
    const p = this.periods.get(this.nextId);
    return p ? (p.balance >= p.cr ? ZERO : p.cr - p.balance) : ZERO;
  }
  private periodClaimResidual(id: string): Amount {
    const p = this.periods.get(id);
    if (!p || !p.claims.length || p.claims.every((c) => c.paid)) return ZERO;
    const reserved = totalReserved(p);
    return reserved >= p.cr ? ZERO : p.cr - reserved;
  }
  private periodBalanceResidual(id: string): Amount {
    const p = this.periods.get(id);
    return p ? (p.balance >= p.cr ? ZERO : p.cr - p.balance) : ZERO;
  }
  private terminalPeriods(periodId: string, reason: Termination['reason']): { current?: Period; next?: Period } {
    if (reason === 'CLAIM_HALT_EXPIRED') return { current: this.periods.get(periodId), next: this.periods.get(addMonths(periodId, 1)) };
    if (reason === 'PREMIUM_FREEZE_EXPIRED') return { current: this.periods.get(addMonths(periodId, -1)), next: this.periods.get(periodId) };
    return { current: this.periods.get(this.currentId), next: this.periods.get(periodId) };
  }
  private setOverlay(at: number): void {
    this.overlay = this.termination ? 'NONE' : this.claimDeadline !== undefined && this.claimResidual() > ZERO ? 'CLAIM_HALT' : this.premiumDeadline !== undefined && this.nextResidual() > ZERO ? 'PREMIUM_FREEZE' : 'NONE';
    this.emit('SYNC', 'OverlayChanged', at, { overlay: this.overlay });
  }
  private releaseExitFunds(memberId: number, at: number, action: string): void {
    const member = this.members.get(memberId)!;
    if (member.savings > ZERO) {
      const amount = member.savings; member.savings = ZERO;
      this.creditRefund(memberId, this.currentId, 'SAVINGS_EXIT', amount, action, at, 'AVAILABLE');
    }
    for (const refund of this.refunds.filter((r) => r.memberId === memberId && r.status !== 'AVAILABLE')) {
      const from = refund.status; refund.status = 'AVAILABLE'; refund.holdReason = undefined;
      this.emit(action, 'RefundStatusChanged', at, { refundId: refund.id, from, to: 'AVAILABLE', reason: 'EXIT_AFTER_FINAL_DEBITS' }, refund.sourcePeriodId, memberId);
    }
  }
  private succeedIfSecretary(memberId: number, at: number, action: string): void {
    if (memberId !== this.secretaryId) return;
    const next = this.successors.find((id) => this.members.has(id) && this.members.get(id)!.status !== 'DEFECTOR' && this.members.get(id)!.status !== 'QUIT');
    if (next === undefined) throw new Error('At least two successors are required');
    const old = this.secretaryId; this.secretaryId = next;
    this.successors = this.successors.filter((id) => id !== next);
    if (!this.successors.includes(old)) this.successors.push(old);
    this.emit(action, 'SecretarySucceeded', at, { oldSecretary: old, newSecretary: next, triggerActionId: action }, undefined, memberId);
  }
  /** A13: immediate full own-funds push; deliberately no savings allocation. */
  defect(memberId: number, at: number): Amount {
    if (this.termination) throw new Error('TERMINATED');
    const member = this.members.get(memberId), current = this.periods.get(this.currentId)!, next = this.periods.get(this.nextId);
    if (!member || ['DEFECTOR', 'QUIT', 'GRACEFUL_EXIT', 'REMOVED'].includes(member.status)) throw new Error('Member cannot defect');
    if (!current.covered.includes(memberId) || current.claims.length === 0) throw new Error('CLAIM_NOT_ELIGIBLE');
    if (current.finalized.includes(memberId)) throw new Error('ALREADY_FINALIZED');
    let total = member.savings;
    member.savings = ZERO;
    for (const p of [current, next]) {
      if (!p) continue;
      const contribution = p.contributions[memberId];
      if (contribution !== undefined) {
        total += contribution; delete p.contributions[memberId]; p.balance -= contribution;
        if (!p.defects.includes(memberId)) p.defects.push(memberId);
      }
    }
    for (const refund of [...this.refunds.filter((r) => r.memberId === memberId)]) {
      total += refund.amount; this.refunds.splice(this.refunds.indexOf(refund), 1);
    }
    member.status = 'DEFECTOR';
    this.externalOut(total, 'A13', at, memberId, 'OWN_FUNDS');
    this.emit('A13', 'MemberDefected', at, { incidentPeriodId: current.id, claimIds: current.claims.map((c) => c.claimId), totalPushed: total.toString(), oldSubgroupId: member.subgroupId }, current.id, memberId, total);
    this.succeedIfSecretary(memberId, at, 'A13');
    const count = new Set(current.defects).size;
    if (current.covered.length > 0 && BigInt(count) * 100n >= BigInt(current.covered.length) * FRACTURE_PERCENT && !this.fractured) {
      this.fractured = true; this.stableCount = 0;
      this.emit('A13', 'FractureEntered', at, { periodId: current.id, defectorCount: count, denominator: current.covered.length, comparator: '>=12%' }, current.id);
    }
    this.assertInvariant();
    return total;
  }
  /** Execute one overlapping period: A14 (next only), then A15 (claim first, both). */
  runPeriod(spec: PeriodSpec): void {
    if (this.termination) throw new Error('TERMINATED');
    if (spec.firstCoveredPeriod) {
      if (this.currentId !== addMonths(spec.sourceMonth, -1)) throw new Error(`Expected savings-only predecessor before ${spec.sourceMonth}`);
    } else if (spec.sourceMonth !== this.currentId) throw new Error(`Expected current period ${this.currentId}, got ${spec.sourceMonth}`);
    const cal = periodCalendar(spec.sourceMonth, this.timeZone);
    this.advanceTo(cal.stage1Start);
    if (this.termination) return;
    const current = this.periods.get(this.currentId)!;
    const next = this.periods.get(this.nextId) ?? this.newPeriod(this.nextId, 'PREMIUM', false);
    this.periods.set(next.id, next);
    for (const exit of spec.exits ?? []) {
      const member = this.members.get(exit.memberId);
      if (!member || member.status === 'DEFECTOR') throw new Error('Exit member not found');
      member.pendingExit = { kind: exit.kind, finalPeriodId: current.id };
      if (exit.kind !== 'GRACEFUL') this.stableCount = 0;
      this.emit(exit.kind === 'GRACEFUL' ? 'A17' : 'A18', exit.kind === 'GRACEFUL' ? 'GracefulExitDeclared' : exit.kind === 'QUIT' ? 'MemberQuit' : 'MemberRemoved', cal.stage1Start, { memberId: exit.memberId, finalPeriodId: current.id, effectiveAt: cal.stage3Close }, current.id, exit.memberId);
    }
    for (const [idText, target] of Object.entries(spec.reassignments ?? {})) {
      const id = Number(idText), member = this.members.get(id), subgroup = this.subgroups.get(target);
      if (!member || !subgroup || subgroup.memberIds.length >= 7) throw new Error('Invalid reassignment');
      const old = this.subgroups.get(member.subgroupId)!;
      old.memberIds = old.memberIds.filter((m) => m !== id); subgroup.memberIds.push(id); subgroup.memberIds.sort((a, b) => a - b);
      member.subgroupId = target;
      if (member.status === 'PAID_INVALID') member.status = 'ACTIVE';
      this.emit('A05', 'AssignmentAccepted', cal.stage1Start, { memberId: id, fromSubgroupId: old.id, toSubgroupId: target, effectivePeriodId: next.id }, next.id, id);
    }
    const projected = [...this.members.values()].filter((m) => !['DEFECTOR', 'QUIT', 'REMOVED', 'GRACEFUL_EXIT'].includes(m.status) && !m.pendingExit).map((m) => m.id).sort((a, b) => a - b);
    const quoteN = spec.quoteMemberCount ?? projected.length;
    const base = quoteN > 0 ? ceilDiv(next.cr, BigInt(quoteN)) : ZERO;
    const paymentMap = new Map<number, Amount | undefined>((spec.payments ?? []).map((p) => [p.memberId, p.amount === undefined ? undefined : toAmount(p.amount)]));
    const nonpayments = new Set(spec.nonpayments ?? []);
    if (!spec.skipNextPayments) {
      for (const id of projected) {
        if (nonpayments.has(id)) {
          const member = this.members.get(id)!;
          member.consecutiveMisses += 1; next.unpaidInvalid.push(id);
          continue;
        }
        const member = this.members.get(id)!, required = base + (this.initialSavingsTarget > member.savings ? this.initialSavingsTarget - member.savings : ZERO);
        const quoted = paymentMap.get(id), paid = quoted === undefined ? required : quoted, at = cal.stage1Start + HOUR;
        this.externalIn(paid, 'A06', at, id, next.id);
        if (paid < required) {
          this.creditRefund(id, next.id, 'UNDERPAYMENT', paid, 'A06', at, 'AVAILABLE', at);
          member.consecutiveMisses += 1; next.unpaidInvalid.push(id);
          this.emit('A06', 'PaymentRejected', at, { memberId: id, periodId: next.id, amount: paid.toString(), refundId: this.refunds.at(-1)?.id, reason: 'UNDERPAYMENT' }, next.id, id, paid);
          continue;
        }
        const topup = required - base;
        next.balance += base; next.contributions[id] = base; next.originalContributions[id] = base; next.paid.push(id);
        member.savings += topup;
        if (topup > ZERO) this.move('A06', 'INTERNAL', `WALLET:${id}`, `S:${id}`, topup, at, id, next.id);
        this.move('A06', 'INTERNAL', `WALLET:${id}`, `U:${next.id}`, base, at, id, next.id);
        if (!member.paidPeriods.includes(next.id)) member.paidPeriods.push(next.id);
        const excess = paid - required;
        if (excess > ZERO) this.creditRefund(id, next.id, 'EXCESS', excess, 'A06', at, 'AVAILABLE', at);
        this.emit('A06', 'PremiumPaid', at, { memberId: id, periodId: next.id, base: base.toString(), replenishment: topup.toString(), externalAmount: paid.toString(), excessRefundId: excess > ZERO ? this.refunds.at(-1)?.id : undefined }, next.id, id, paid);
      }
    }
    for (const claim of spec.claims ?? []) {
      if (claim.claimantIds.length === 0 || claim.claimantIds.some((id) => !current.covered.includes(id))) throw new Error('CLAIM_NOT_ELIGIBLE');
      current.claims.push({ claimId: claim.claimId, incidentPeriodId: current.id, claimantIds: [...new Set(claim.claimantIds)].sort((a, b) => a - b), awards: {}, reserved: ZERO, paid: false });
      this.emit('A11', 'ClaimWhitelisted', cal.stage1Close, { claimId: claim.claimId, incidentPeriodId: current.id, claimantIds: claim.claimantIds }, current.id);
    }
    this.classifyNext(next, cal.stage1Close);
    this.emit('A14', 'PremiumWindowClosed', cal.stage1Close, { periodId: next.id, validSubgroupCount: next.validSubgroups.length, validN: next.covered.length, paidCount: next.paid.length, unpaidInvalidIds: next.unpaidInvalid, paidInvalidIds: next.paidInvalid, escrowBalance: next.balance.toString(), CR: next.cr.toString(), freezeDeadline: this.premiumDeadline, terminationTriggered: next.validSubgroups.length < 3 }, next.id);
    if (next.validSubgroups.length < 3) { this.terminate('FEWER_THAN_THREE_SUBGROUPS', cal.stage1Close, next.id, ZERO); return; }
    this.checkpoint(`A14:${next.id}`);
    this.applyInjections(spec.injections?.after === 'A14' ? spec.injections : undefined, cal.stage1Close + 1);
    this.advanceTo(cal.stage3Start);
    if (this.termination) return;
    for (const id of [...new Set(spec.explicitFinalizations ?? [])].sort((a, b) => a - b)) this.explicitFinalize(id, current, cal.stage3Start + HOUR);
    [...new Set(spec.defects ?? [])].sort((a, b) => a - b).forEach((id, index) => this.defect(id, cal.stage3Start + 12 * HOUR + index));
    this.applyDefectorInvalidity(next);
    this.closeStage3(current, next, cal.stage3Close);
    this.applyInjections(spec.injections?.after === 'A15' ? spec.injections : undefined, cal.stage3Close + 1);
    this.checkpoint(`A15:${current.id}`);
    if (this.termination) return;
    this.advanceTo(cal.stage3Close + 1);
    if (this.termination) return;
    this.currentId = next.id; this.nextId = addMonths(next.id, 1);
    this.baseState = this.fractured ? 'FRACTURED' : 'DEFAULT';
    this.assertInvariant();
  }
  private reserveFinalization(period: Period, memberId: number, amount: Amount, at: number, action: string): Amount {
    const gap = period.cr - totalReserved(period), reserve = amount < gap ? amount : gap;
    if (reserve <= ZERO) return ZERO;
    period.balance -= reserve;
    period.contributions[memberId] = (period.contributions[memberId] ?? ZERO) - reserve;
    period.claims[0].reserved += reserve;
    this.move(action, 'INTERNAL', `U:${period.id}`, 'L:CLAIM', reserve, at, memberId, period.id);
    return reserve;
  }
  private explicitFinalize(memberId: number, period: Period, at: number): void {
    if (!period.covered.includes(memberId) || period.finalized.includes(memberId) || period.defects.includes(memberId)) return;
    const amount = this.reserveFinalization(period, memberId, period.contributions[memberId] ?? ZERO, at, 'A12');
    period.finalized.push(memberId);
    this.emit('A12', 'ClaimFinalized', at, { claimIds: period.claims.map((c) => c.claimId), memberId, incidentPeriodId: period.id, explicit: true, reservedAmount: amount.toString() }, period.id, memberId, amount);
  }
  private payClaims(period: Period, at: number): void {
    if (!period.claims.length || period.claims.every((c) => c.paid) || this.claimResidual() > ZERO) return;
    const awards = awardsFor(period.cr, period.claims.flatMap((c) => c.claimantIds));
    for (const claim of period.claims) {
      claim.awards = Object.fromEntries(claim.claimantIds.map((id) => [id, awards[id]]));
      claim.reserved = ZERO; claim.paid = true;
    }
    // D-02: unique claimants split one period CR once, even across multiple claims.
    for (const id of ids(awards)) {
      this.externalOut(awards[id], 'A20', at, id, 'L:CLAIM');
      this.emit('A20', 'ClaimPaid', at, { claimIds: period.claims.filter((c) => c.claimantIds.includes(id)).map((c) => c.claimId), incidentPeriodId: period.id, claimantId: id, award: awards[id].toString(), escrowId: period.id, terminationEntitlement: false }, period.id, id, awards[id]);
    }
    this.proRataRefund(period, 'A15', at);
    period.settled = true;
    this.assertInvariant();
  }
  private releasePaidInvalid(period: Period, at: number): void {
    for (const id of [...new Set(period.paidInvalid)].sort((a, b) => a - b)) {
      const amount = period.contributions[id] ?? ZERO;
      if (amount === ZERO) continue;
      period.balance -= amount; delete period.contributions[id];
      this.creditRefund(id, period.id, 'PAID_INVALID', amount, 'A15', at, 'AVAILABLE', at);
      this.emit('A15', 'MemberStatusChanged', at, { memberId: id, periodId: period.id, from: 'HELD', to: 'AVAILABLE', reason: 'NO_N_MINUS_3_E2' }, period.id, id);
    }
  }
  private processEmergencies(through: number): void {
    if (this.termination) return;
    const due = this.emergencyOrder.filter((e) => e.deadline <= through).sort((a, b) => a.deadline - b.deadline || (a.kind === 'CLAIM' ? -1 : 1));
    for (const emergency of due) {
      if (this.termination) break;
      const residual = emergency.kind === 'CLAIM' ? this.periodClaimResidual(emergency.periodId) : this.periodBalanceResidual(emergency.periodId);
      if (residual === ZERO) continue;
      const openClaim = this.emergencyOrder.find((e) => e.kind === 'CLAIM' && e.deadline === this.claimDeadline);
      const claimOpen = openClaim !== undefined && this.periodClaimResidual(openClaim.periodId) > ZERO;
      if (emergency.kind === 'PREMIUM' && claimOpen && this.claimDeadline! > emergency.deadline && through < this.claimDeadline!) continue;
      const at = emergency.kind === 'PREMIUM' && claimOpen ? Math.max(emergency.deadline, this.claimDeadline!) : emergency.deadline;
      if (at > through) continue;
      this.terminate(emergency.kind === 'CLAIM' ? 'CLAIM_HALT_EXPIRED' : 'PREMIUM_FREEZE_EXPIRED', at, emergency.periodId, residual);
    }
  }
  advanceTo(timestamp: number): void {
    this.processEmergencies(timestamp);
    if (this.pendingStructuralTermination && !this.termination) {
      const wait = this.claimDeadline !== undefined && this.claimResidual() > ZERO ? this.claimDeadline : timestamp;
      if (wait <= timestamp) {
        const period = this.periods.get(this.nextId);
        this.terminate('FEWER_THAN_THREE_SUBGROUPS', wait, period?.id ?? this.currentId, ZERO);
      }
    }
    this.setOverlay(timestamp);
    this.assertInvariant();
  }
  private inject(kind: 'CLAIM' | 'PREMIUM', amount: Amount, at: number): void {
    if (amount === ZERO || this.termination) return;
    const period = this.periods.get(kind === 'CLAIM' ? this.currentId : this.nextId);
    if (!period) return;
    period.balance += amount;
    this.externalIn(amount, 'A16', at, this.secretaryId, period.id);
    const matching = this.shortfalls.filter((s) => s.escrowId === period.id && s.status === 'OPEN').sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    let remaining = amount, cureBudget = amount;
    for (const sf of matching) {
      if (cureBudget === ZERO) break;
      const applied = cureBudget < sf.residual ? cureBudget : sf.residual;
      // The full injection is already in U; curing metadata does not consume those funds.
      sf.residual -= applied; cureBudget -= applied;
      if (sf.residual === ZERO) { sf.status = 'CURED'; this.emit('A16', 'ShortfallCured', at, { shortfallId: sf.id, amount: sf.amount.toString() }, period.id, this.secretaryId); }
    }
    if (kind === 'CLAIM' && period.claims.length) {
      const gap = period.cr - totalReserved(period), target = gap > ZERO ? gap : ZERO, reserve = remaining < target ? remaining : target;
      if (reserve > ZERO) {
        period.balance -= reserve; period.claims[0].reserved += reserve; remaining -= reserve;
        this.move('A16', 'INTERNAL', `U:${period.id}`, 'L:CLAIM', reserve, at, this.secretaryId, period.id);
      }
      if (this.claimResidual() === ZERO) this.payClaims(period, at);
    }
    if (kind === 'PREMIUM' && this.nextResidual() === ZERO && !period.coveredSnapshotFixed) {
      period.coveredSnapshotFixed = true;
      for (const id of period.covered) if (!this.members.get(id)!.coverageByPeriod.includes(period.id)) this.members.get(id)!.coverageByPeriod.push(period.id);
      this.emit('A16', 'CoverageActivated', at, { periodId: period.id, memberIds: period.covered, escrowId: period.id }, period.id);
    }
    this.emit('A16', 'SecretaryInjected', at, { escrowId: period.id, secretary: this.secretaryId, amount: amount.toString(), residualAfter: (kind === 'CLAIM' ? this.claimResidual() : this.nextResidual()).toString(), allCured: (kind === 'CLAIM' ? this.claimResidual() : this.nextResidual()) === ZERO }, period.id, this.secretaryId, amount);
    if (this.claimResidual() === ZERO) this.claimDeadline = undefined;
    if (this.nextResidual() === ZERO) this.premiumDeadline = undefined;
    this.setOverlay(at);
    this.assertInvariant();
  }
  private applyInjections(spec: PeriodSpec['injections'], at: number): void {
    if (!spec || this.termination) return;
    if (spec.claim) this.inject('CLAIM', toAmount(spec.claim), at);
    if (spec.next) this.inject('PREMIUM', toAmount(spec.next), at);
  }
  private terminate(reason: Termination['reason'], at: number, periodId: string, unmetAmount: Amount): void {
    if (this.termination) return;
    const { current, next } = this.terminalPeriods(periodId, reason);
    if (current?.claims.length) {
      const reserved = totalReserved(current);
      const terminal = capAwards(reserved, awardsFor(current.cr, current.claims.flatMap((c) => c.claimantIds)));
      const assigned = new Set<number>();
      for (const claim of current.claims) {
        claim.terminalEntitlements = Object.fromEntries(claim.claimantIds.filter((id) => !assigned.has(id)).map((id) => { assigned.add(id); return [id, terminal[id] ?? ZERO]; }));
        claim.reserved = sum(Object.values(claim.terminalEntitlements));
      }
    }
    if (current && current.balance > ZERO) this.proRataRefund(current, 'A31', at);
    if (next && next.balance > ZERO) this.proRataRefund(next, 'A31', at);
    for (const member of this.members.values()) if (member.status !== 'DEFECTOR') this.releaseExitFunds(member.id, at, 'A31');
    for (const refund of this.refunds) if (refund.status !== 'AVAILABLE') refund.status = 'AVAILABLE';
    this.termination = { reason, at, periodId, unmetAmount };
    this.baseState = 'TERMINATED'; this.overlay = 'NONE'; this.claimDeadline = undefined; this.premiumDeadline = undefined; this.pendingStructuralTermination = false;
    this.emit('A31', 'CommunityTerminated', at, { reason, unmetEscrowId: periodId, unmetAmount: unmetAmount.toString(), claimEntitlements: current?.claims.map((c) => ({ claimId: c.claimId, entitlements: recordAmounts(c.terminalEntitlements ?? {}) })) ?? [], strandedX: this.strandedX.toString() }, periodId);
    this.checkpoint('terminated');
    this.assertInvariant();
  }
  payTerminatedClaims(at: number): void {
    if (!this.termination) return;
    const current = this.terminalPeriods(this.termination.periodId, this.termination.reason).current; if (!current) return;
    for (const claim of current.claims) {
      if (claim.paid || !claim.terminalEntitlements) continue;
      claim.reserved = ZERO; claim.paid = true;
      for (const id of ids(claim.terminalEntitlements)) {
        const award = claim.terminalEntitlements[id];
        this.externalOut(award, 'A20', at, id, 'L:CLAIM');
        this.emit('A20', 'ClaimPaid', at, { claimIds: [claim.claimId], claimantId: id, award: award.toString(), terminationEntitlement: true }, current.id, id, award);
      }
    }
    this.assertInvariant();
  }
  /** Model an unrecognized direct token transfer: stranded forever, never usable. */
  strandTokens(amount: Amount, at: number): void {
    const value = toAmount(amount);
    if (value === ZERO) return;
    this.strandedX += value;
    this.externalIn(value, 'DIRECT_TRANSFER', at, 0, undefined, 'X');
    this.emit('DIRECT_TRANSFER', 'TokensStranded', at, { amount: value.toString(), usable: false }, undefined, undefined, value);
    this.assertInvariant();
  }
  withdraw(memberId: number, at: number): Amount {
    const available = this.refunds.filter((r) => r.memberId === memberId && r.status === 'AVAILABLE'), total = sum(available.map((r) => r.amount));
    if (total === ZERO) throw new Error('ZERO_REFUND');
    const refundIds = available.map((r) => r.id);
    for (const refund of available) this.refunds.splice(this.refunds.indexOf(refund), 1);
    this.externalOut(total, 'A19', at, memberId, 'Q');
    this.emit('A19', 'RefundWithdrawn', at, { refundIds, memberId, amount: total.toString(), recipient: memberId }, undefined, memberId, total);
    this.assertInvariant();
    return total;
  }
  private classifyNext(next: Period, at: number): void {
    next.a14Checked = true;
    const paidSet = new Set(next.paid);
    next.paidInvalid = []; next.validSubgroups = [];
    for (const subgroup of this.subgroups.values()) {
      subgroup.paidCount = subgroup.memberIds.filter((id) => paidSet.has(id)).length;
      subgroup.valid = subgroup.paidCount >= 4 && subgroup.paidCount <= 7;
      if (subgroup.valid) next.validSubgroups.push(subgroup.id);
      else for (const id of subgroup.memberIds) if (paidSet.has(id) && !next.paidInvalid.includes(id)) next.paidInvalid.push(id);
    }
    next.paidInvalid.sort((a, b) => a - b);
    for (const id of next.paidInvalid) {
      const amount = next.contributions[id] ?? ZERO;
      if (amount > ZERO) {
        next.balance -= amount; delete next.contributions[id];
        this.creditRefund(id, next.id, 'PAID_INVALID', amount, 'A14', at, 'HELD', at, 'WAIT_FOR_CONTENTIOUS_STAGE3');
        this.members.get(id)!.status = 'PAID_INVALID';
      }
      this.emit('A14', 'SubgroupInvalidated', at, { subgroupId: this.members.get(id)!.subgroupId, periodId: next.id, paidCount: this.subgroups.get(this.members.get(id)!.subgroupId)!.paidCount, paidInvalidMemberIds: next.paidInvalid }, next.id, id);
    }
    next.covered = next.paid.filter((id) => next.validSubgroups.includes(this.members.get(id)!.subgroupId)).sort((a, b) => a - b);
    for (const id of next.covered) {
      const member = this.members.get(id)!;
      if (member.status === 'UNPAID_INVALID' || member.status === 'PAID_INVALID') member.status = 'ACTIVE';
      member.consecutiveMisses = 0;
    }
    const gap = next.cr > next.balance ? next.cr - next.balance : ZERO;
    if (gap > ZERO) {
      const sf = this.allocateShortfall('UNPAID_INVALID', next, gap, at, 'A14');
      if (sf.residual > ZERO) { this.premiumDeadline = at + 24 * HOUR; this.emergencyOrder.push({ kind: 'PREMIUM', periodId: next.id, deadline: this.premiumDeadline }); }
    } else {
      next.coveredSnapshotFixed = true;
      for (const id of next.covered) if (!this.members.get(id)!.coverageByPeriod.includes(next.id)) this.members.get(id)!.coverageByPeriod.push(next.id);
    }
    for (const id of next.unpaidInvalid) {
      const member = this.members.get(id)!;
      if (this.fractured || member.consecutiveMisses >= 2) {
        member.status = 'QUIT'; this.stableCount = 0; this.releaseExitFunds(id, at, 'A14');
      } else member.status = 'UNPAID_INVALID';
      this.emit('A14', 'MemberStatusChanged', at, { memberId: id, periodId: next.id, from: 'ACTIVE', to: member.status, reason: this.fractured ? 'FIRST_MISS_FRACTURE_QUIT' : member.consecutiveMisses >= 2 ? 'SECOND_CONSECUTIVE_MISS' : 'FIRST_MISS_GRACE' }, next.id, id);
    }
    this.setOverlay(at);
  }
  private applyDefectorInvalidity(next: Period): void {
    const defected = new Set(next.defects);
    next.paidInvalid = [];
    for (const subgroup of this.subgroups.values()) {
      subgroup.paidCount = subgroup.memberIds.filter((id) => next.paid.includes(id) && !defected.has(id)).length;
      subgroup.valid = subgroup.paidCount >= 4 && subgroup.paidCount <= 7;
      if (!subgroup.valid) for (const id of subgroup.memberIds) if (next.paid.includes(id) && !defected.has(id) && !next.paidInvalid.includes(id)) next.paidInvalid.push(id);
    }
    next.validSubgroups = [...this.subgroups.values()].filter((s) => s.valid).map((s) => s.id);
    next.covered = next.covered.filter((id) => next.validSubgroups.includes(this.members.get(id)!.subgroupId));
    for (const id of next.paidInvalid) this.members.get(id)!.status = 'PAID_INVALID';
    if (next.validSubgroups.length < 3) this.pendingStructuralTermination = true;
  }
  private allocateDefectorTiers(period: Period, at: number, deferPooled = false): Amount {
    const groups = new Map<number, number[]>();
    for (const id of [...period.defects].sort((a, b) => a - b)) {
      const subgroup = this.members.get(id)!.subgroupId;
      groups.set(subgroup, [...(groups.get(subgroup) ?? []), id]);
    }
    let pooled = ZERO;
    const tierShortfalls: Shortfall[] = [];
    for (const subgroup of [...groups.keys()].sort((a, b) => a - b)) {
      const defectors = groups.get(subgroup)!, amount = sum(defectors.map((id) => period.originalContributions[id] ?? ZERO));
      if (amount === ZERO) continue;
      const sf: Shortfall = { id: `SF${++this.shortfallSeq}`, cause: 'DEFECTOR', escrowId: period.id, memberId: defectors[0], amount, residual: amount, status: 'OPEN', allocations: [] };
      this.shortfalls.push(sf); tierShortfalls.push(sf);
      this.emit('A15', 'ShortfallCreated', at, { shortfallId: sf.id, cause: sf.cause, escrowId: period.id, amount: amount.toString(), defectorIds: defectors }, period.id, defectors[0], amount);
      const eligible = period.covered.filter((id) => !period.defects.includes(id) && this.members.get(id)!.subgroupId === subgroup);
      sf.residual = this.waterFill(amount, eligible, sf.id, 'OLD_SUBGROUP', at, 'A15');
      period.balance += amount - sf.residual;
      pooled += sf.residual;
      if (sf.residual === ZERO) { sf.status = 'CURED'; this.emit('A15', 'ShortfallCured', at, { shortfallId: sf.id, amount: amount.toString() }, period.id); }
    }
    // Claude correction: every old-subgroup tier completes before one pooled remainder.
    if (pooled > ZERO && !deferPooled) this.allocateShortfall('DEFECTOR', period, pooled, at, 'A15');
    // Tier records own allocation history; a deferred pooled gap is allocated once after invalid releases.
    for (const sf of tierShortfalls) if (sf.residual > ZERO) { sf.residual = ZERO; sf.status = 'CURED'; }
    return pooled;
  }
  private closeStage3(current: Period, next: Period, at: number): void {
    current.a15Checked = true; current.closedAt = at; next.closedAt = at;
    // Claim escrow always first. All subgroup tiers precede the community-wide remainder.
    this.allocateDefectorTiers(current, at);
    this.allocateDefectorTiers(next, at, true);
    this.releasePaidInvalid(next, at);
    const nextGap = next.cr > next.balance ? next.cr - next.balance : ZERO;
    if (nextGap > ZERO) {
      // One community water-fill covers pooled defector remainder plus newly released invalid premiums.
      this.allocateShortfall('UNPAID_INVALID', next, nextGap, at, 'A15');
      this.premiumDeadline = at + 24 * HOUR;
      this.emergencyOrder.push({ kind: 'PREMIUM', periodId: next.id, deadline: this.premiumDeadline });
    } else if (!next.coveredSnapshotFixed) {
      next.coveredSnapshotFixed = true;
      for (const id of next.covered) if (!this.members.get(id)!.coverageByPeriod.includes(next.id)) this.members.get(id)!.coverageByPeriod.push(next.id);
      this.premiumDeadline = undefined;
    }
    // Silence finalizes every covered nondefector; explicit A12 reservations are not duplicated.
    for (const id of current.covered) {
      if (current.defects.includes(id) || current.finalized.includes(id)) continue;
      const amount = current.claims.length ? this.reserveFinalization(current, id, current.contributions[id] ?? ZERO, at, 'A15') : ZERO;
      current.finalized.push(id);
      this.emit('A15', 'ClaimFinalized', at, { claimIds: current.claims.map((c) => c.claimId), memberId: id, incidentPeriodId: current.id, explicit: false, reservedAmount: amount.toString() }, current.id, id, amount);
    }
    if (current.claims.length) {
      // Savings cures have no per-member contribution; reserve the remaining finalized pool too.
      const remainingGap = this.claimResidual();
      const reserve = remainingGap < current.balance ? remainingGap : current.balance;
      if (reserve > ZERO) {
        current.balance -= reserve; current.claims[0].reserved += reserve;
        this.move('A15', 'INTERNAL', `U:${current.id}`, 'L:CLAIM', reserve, at, this.secretaryId, current.id);
      }
      if (this.claimResidual() > ZERO) {
        this.claimDeadline = at + 72 * HOUR;
        this.emergencyOrder.push({ kind: 'CLAIM', periodId: current.id, deadline: this.claimDeadline });
      } else this.payClaims(current, at);
    } else { this.proRataRefund(current, 'A15', at); current.settled = true; }
    let unstable = current.defects.length > 0 || next.unpaidInvalid.length > 0;
    for (const member of this.members.values()) {
      if (!member.pendingExit || member.status === 'DEFECTOR') continue;
      const kind = member.pendingExit.kind, subgroup = this.subgroups.get(member.subgroupId)!;
      const remaining = subgroup.memberIds.filter((id) => id !== member.id && !['QUIT', 'REMOVED'].includes(this.members.get(id)!.status)).length;
      const graceful = kind === 'GRACEFUL' && remaining >= 4;
      member.status = graceful ? 'GRACEFUL_EXIT' : kind === 'REMOVED' ? 'REMOVED' : 'QUIT';
      if (!graceful) { unstable = true; this.stableCount = 0; }
      this.releaseExitFunds(member.id, at, graceful ? 'A17' : 'A18');
      this.emit(graceful ? 'A17' : 'A18', graceful ? 'GracefulExitEffective' : kind === 'REMOVED' ? 'MemberRemoved' : 'MemberQuit', at, { memberId: member.id, finalPeriodId: current.id, refundIds: this.refunds.filter((r) => r.memberId === member.id).map((r) => r.id), outcome: graceful ? 'GRACEFUL' : 'QUIT' }, current.id, member.id);
      member.pendingExit = undefined;
    }
    if (this.fractured) {
      this.stableCount = unstable ? 0 : this.stableCount + 1;
      if (this.stableCount >= 3) {
        this.fractured = false;
        for (const refund of this.refunds) if (refund.status === 'QUEUED') {
          refund.status = 'AVAILABLE';
          this.emit('A32', 'RefundStatusChanged', at, { refundId: refund.id, from: 'QUEUED', to: 'AVAILABLE', reason: 'RECOVERY_FLUSH' }, refund.sourcePeriodId, refund.memberId);
        }
        this.emit('A32', 'FractureRecovered', at, { stableCount: 3 }, current.id);
      }
    } else this.stableCount = 0;
    this.emit('A15', 'Stage3Closed', at, { incidentPeriodId: current.id, outcome: current.claims.length ? 'CLAIM' : 'NO_CLAIM', shortfallIds: this.shortfalls.filter((s) => s.escrowId === current.id || s.escrowId === next.id).map((s) => s.id), claimHaltDeadline: this.claimDeadline, premiumFreezeDeadline: this.premiumDeadline, recoveryStableCount: this.stableCount, validSubgroupCount: next.validSubgroups.length, terminationTriggered: this.pendingStructuralTermination }, current.id);
    this.setOverlay(at);
    this.assertInvariant();
  }
  toResult(scenarioName: string): SimulationResult {
    const totals = this.totals();
    return {
      scenario: scenarioName, baseState: this.baseState, overlay: this.overlay, fractured: this.fractured, stableCount: this.stableCount,
      termination: this.termination ? { ...this.termination, unmetAmount: this.termination.unmetAmount.toString() } : undefined,
      members: [...this.members.values()].map((m) => ({ id: m.id, subgroupId: m.subgroupId, status: m.status, savings: m.savings.toString(), paidPeriods: [...m.paidPeriods], coverageByPeriod: [...m.coverageByPeriod] })),
      subgroups: [...this.subgroups.values()].map((s) => ({ ...s, memberIds: [...s.memberIds] })),
      periods: [...this.periods.values()].map((p) => ({ ...p, balance: p.balance.toString(), cr: p.cr.toString(), contributions: recordAmounts(p.contributions), originalContributions: recordAmounts(p.originalContributions), claims: p.claims.map((c) => ({ ...c, awards: recordAmounts(c.awards), reserved: c.reserved.toString(), terminalEntitlements: c.terminalEntitlements ? recordAmounts(c.terminalEntitlements) : undefined })) })),
      refunds: this.refunds.map((r) => ({ ...r, amount: r.amount.toString() })),
      shortfalls: this.shortfalls.map((s) => ({ ...s, amount: s.amount.toString(), residual: s.residual.toString(), allocations: s.allocations.map((a) => ({ ...a, amount: a.amount.toString(), balanceAfter: a.balanceAfter.toString() })) })),
      events: this.events.map((e) => ({ ...e, data: structuredClone(e.data) })),
      ledger: this.ledger.map((e) => ({ ...e })), conservation: this.conservation.map((c) => ({ ...c })),
      totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v.toString()])) as SimulationResult['totals'],
    };
  }
}

export function runScenario(scenario: Scenario): SimulationResult {
  const sim = new Simulator(scenario.config, scenario.initialMonth, { initialFunded: scenario.initialFunded !== false, initialNextFunded: scenario.initialNextFunded, initialSavings: scenario.initialSavings });
  for (const spec of scenario.periods) sim.runPeriod(spec);
  if (scenario.resolveEmergencies) {
    const deadlines = sim.events.flatMap((e) => [e.data.claimHaltDeadline, e.data.premiumFreezeDeadline, e.data.freezeDeadline]).filter((v): v is number => typeof v === 'number');
    const through = Math.max(...deadlines, 0) + 1;
    sim.advanceTo(through); sim.payTerminatedClaims(through);
  }
  sim.assertInvariant();
  return sim.toResult(scenario.name);
}
