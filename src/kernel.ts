// HISTORICAL TP-P0.2 EXPERIMENTAL KERNEL — not current protocol evidence.
import { createHash } from "node:crypto";
import { applyTransfers, assertConservation, balance, credit, transfer } from "./ledger";
import type {
  Attestation,
  Charter,
  Claim,
  CommunityState,
  KernelEvent,
  Member,
  ProtocolProfile,
  RefundObligation,
  Subgroup,
  Transfer,
} from "./types";

export const DEFAULT_PROFILE: ProtocolProfile = {
  id: "TP-P0.2",
  periodSeconds: 36n * 86_400n,
  minMembers: 12,
  maxMembers: 28,
  minSubgroupSize: 4,
  maxSubgroupSize: 7,
  minSubgroups: 3,
  savingsNumerator: 6n,
  savingsDenominator: 5n,
};

export interface KernelConfig {
  profile?: ProtocolProfile;
  charter: Charter;
  coverage: bigint;
  members: Array<{ id: string; subgroupId: string }>;
  subgroups: Array<{ id: string; memberIds: string[] }>;
  createdAt: bigint;
}

export interface OutcomePlan {
  funded: boolean;
  shortfall: bigint;
  transfers: Transfer[];
  refunds: RefundObligation[];
  fractured: boolean;
}

const premium = (memberId: string) => `member:${memberId}:premium`;
const overpayment = (memberId: string) => `member:${memberId}:overpayment`;
const savings = (memberId: string) => `member:${memberId}:savings`;
const refund = (refundId: string) => `refund:${refundId}`;
const wallet = (memberId: string) => `wallet:${memberId}`;
const settlement = (claimId: string) => `settlement:${claimId}`;
const claimant = (claimId: string) => `external:claimant:${claimId}`;

export function accountNames(memberId: string) {
  return { premium: premium(memberId), overpayment: overpayment(memberId), savings: savings(memberId), wallet: wallet(memberId) };
}

function expectedActivationOpenings(state: CommunityState): Record<string, { premium: bigint; overpayment: bigint; savings: bigint }> {
  const base = state.coverage / BigInt(Object.keys(state.members).length);
  const openingSavings = (base * state.profile.savingsNumerator) / state.profile.savingsDenominator;
  return Object.fromEntries(Object.keys(state.members).sort().map((memberId) => [memberId, { premium: base, overpayment: state.members[memberId]!.overpayment, savings: openingSavings }]));
}

function expectedPeriodOpenings(state: CommunityState): Record<string, { premium: bigint; overpayment: bigint }> {
  const active = Object.values(state.members).filter((member) => member.status === "ACTIVE").sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (active.length === 0) throw new Error("No active members remain.");
  const base = state.coverage / BigInt(active.length);
  if (base * BigInt(active.length) !== state.coverage) throw new Error("Coverage must divide equally across active members.");
  return Object.fromEntries(active.map((member) => {
    const subgroupSize = state.subgroups[member.subgroupId]!.memberIds.length;
    if (base % BigInt(subgroupSize - 1) !== 0n) throw new Error("Base premium must divide across subgroup co-payers.");
    return [member.id, { premium: base, overpayment: base / BigInt(subgroupSize - 1) }];
  }));
}

function dueRefunds(state: CommunityState, at: bigint): RefundObligation[] {
  return Object.values(state.refunds).filter((obligation) => !obligation.paid && obligation.availableAt <= at).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function expectedRefundTransfers(obligations: RefundObligation[]): Transfer[] {
  return obligations.map((obligation) => ({ from: refund(obligation.id), to: wallet(obligation.memberId), amount: obligation.amount, memo: "refund payout" }));
}

function expectedPeriodClose(state: CommunityState, at: bigint): { transfers: Transfer[]; refundIds: string[]; refunds: RefundObligation[] } {
  const currentClaims = Object.values(state.claims).filter((claim) => claim.period === state.period && claim.state !== "SUPERSEDED");
  if (currentClaims.some((claim) => claim.state !== "FUNDED" && claim.state !== "UNPAID")) throw new Error("Cannot close a period with an unresolved claim.");
  const emptyRefunds: RefundObligation[] = [];
  const emptyTransfers: Transfer[] = [];
  if (currentClaims.length === 0) {
    const active = Object.values(state.members).filter((item) => item.status === "ACTIVE").sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    if (active.length === 0) throw new Error("No active members remain.");
    const base = state.coverage / BigInt(active.length);
    if (base * BigInt(active.length) !== state.coverage) throw new Error("Coverage must divide equally across active members.");
    for (const member of active) {
      const id = `period:${state.period}:empty:${member.id}`;
      emptyRefunds.push({ id, memberId: member.id, amount: base + member.overpayment, availableAt: at, paid: true });
      emptyTransfers.push({ from: premium(member.id), to: wallet(member.id), amount: base, memo: "empty-period premium refund" });
      emptyTransfers.push({ from: overpayment(member.id), to: wallet(member.id), amount: member.overpayment, memo: "empty-period overpayment refund" });
    }
  }
  const due = dueRefunds(state, at);
  return {
    transfers: [...emptyTransfers, ...expectedRefundTransfers(due)],
    refundIds: [...emptyRefunds.map((obligation) => obligation.id), ...due.map((obligation) => obligation.id)],
    refunds: emptyRefunds,
  };
}

export function createInitialState(config: KernelConfig): CommunityState {
  const profile = config.profile ?? DEFAULT_PROFILE;
  if (config.coverage <= 0n) throw new Error("Coverage must be positive.");
  if (config.members.length < profile.minMembers || config.members.length > profile.maxMembers) throw new Error("Member count outside profile.");
  if (config.subgroups.length < profile.minSubgroups) throw new Error("Not enough subgroups.");
  const ids = config.members.map((member) => member.id).sort();
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate member ID.");
  if (new Set(config.subgroups.map((subgroup) => subgroup.id)).size !== config.subgroups.length) throw new Error("Duplicate subgroup ID.");
  const base = config.coverage / BigInt(ids.length);
  if (base * BigInt(ids.length) !== config.coverage) throw new Error("Coverage must divide equally across members.");
  if ((base * profile.savingsNumerator) % profile.savingsDenominator !== 0n) throw new Error("Savings must be an integer minor-unit amount.");
  const partitioned: string[] = [];
  const overpaymentByMember: Record<string, bigint> = {};
  for (const subgroup of config.subgroups) {
    if (subgroup.memberIds.length < profile.minSubgroupSize || subgroup.memberIds.length > profile.maxSubgroupSize) throw new Error("Subgroup size outside profile.");
    if (base % BigInt(subgroup.memberIds.length - 1) !== 0n) throw new Error("Base premium must divide across subgroup co-payers.");
    partitioned.push(...subgroup.memberIds);
    for (const memberId of subgroup.memberIds) overpaymentByMember[memberId] = base / BigInt(subgroup.memberIds.length - 1);
  }
  if ([...partitioned].sort().join("\n") !== ids.join("\n")) throw new Error("Subgroups must exactly partition members.");
  const members: Record<string, Member> = {};
  for (const member of config.members) {
    if (member.subgroupId !== config.subgroups.find((subgroup) => subgroup.memberIds.includes(member.id))?.id) throw new Error("Member subgroup assignment does not match subgroup topology.");
    members[member.id] = { ...member, status: "PLEDGED", pledgedAt: config.createdAt, overpayment: overpaymentByMember[member.id]! };
  }
  const subgroups: Record<string, Subgroup> = {};
  for (const subgroup of config.subgroups) subgroups[subgroup.id] = { ...subgroup, memberIds: [...subgroup.memberIds].sort() };
  return {
    profile,
    charter: config.charter,
    coverage: config.coverage,
    status: "FORMING",
    createdAt: config.createdAt,
    period: 0n,
    periodEndsAt: config.createdAt + profile.periodSeconds,
    periodOpened: false,
    members,
    subgroups,
    claims: {},
    refunds: {},
    ledger: { balances: {}, totalSupply: 0n },
  };
}

export function applyEvent(state: CommunityState, event: KernelEvent): CommunityState {
  const next = structuredClone(state);
  switch (event.type) {
    case "community.activated": {
      if (next.status !== "FORMING") throw new Error("Community is not forming.");
      if (stableStringify(event.openings) !== stableStringify(expectedActivationOpenings(state))) throw new Error("Non-canonical activation openings.");
      for (const [memberId, opening] of Object.entries(event.openings)) {
        next.ledger = credit(next.ledger, premium(memberId), opening.premium);
        next.ledger = credit(next.ledger, overpayment(memberId), opening.overpayment);
        next.ledger = credit(next.ledger, savings(memberId), opening.savings);
      }
      next.status = "ACTIVE";
      next.periodOpened = true;
      for (const member of Object.values(next.members)) member.status = "ACTIVE";
      break;
    }
    case "period.opened": {
      if (next.status !== "ACTIVE") throw new Error("Community is not active.");
      if (next.periodOpened) throw new Error("Period is already open.");
      if (event.period !== next.period) throw new Error("Opened period does not match current period.");
      if (stableStringify(event.openings) !== stableStringify(expectedPeriodOpenings(state))) throw new Error("Non-canonical period openings.");
      for (const [memberId, opening] of Object.entries(event.openings)) {
        next.ledger = credit(next.ledger, premium(memberId), opening.premium);
        next.ledger = credit(next.ledger, overpayment(memberId), opening.overpayment);
        next.members[memberId]!.overpayment = opening.overpayment;
      }
      next.periodOpened = true;
      break;
    }
    case "claim.submitted": {
      if (next.status !== "ACTIVE") throw new Error("Community is not active.");
      if (!next.periodOpened) throw new Error("Period is not open and funded.");
      if (next.claims[event.claimId]) throw new Error("Claim ID already exists.");
      if (next.members[event.recipientId]?.status !== "ACTIVE") throw new Error("Recipient is not active.");
      if (event.award !== next.coverage) throw new Error("Award must equal the fixed period coverage requirement.");
      if (Object.values(next.claims).some((claim) => claim.period === next.period && claim.state !== "SUPERSEDED")) throw new Error("A claim already exists in this period.");
      next.claims[event.claimId] = {
        id: event.claimId,
        period: next.period,
        packetId: event.packetId,
        packetVersion: event.packetVersion,
        charterId: next.charter.id,
        charterVersion: next.charter.version,
        recipientId: event.recipientId,
        award: event.award,
        state: "SUBMITTED",
        eligibleMemberIds: [],
        actions: {},
      };
      break;
    }
    case "claim.whitelisted": {
      const claim = next.claims[event.claimId];
      if (!claim || claim.state !== "SUBMITTED") throw new Error("Claim is not submitted.");
      claim.state = "WHITELISTED";
      break;
    }
    case "action.opened": {
      const claim = next.claims[event.claimId];
      if (!claim || claim.state !== "WHITELISTED") throw new Error("Claim is not whitelisted.");
      const expectedEligible = Object.values(state.members).filter((member) => member.status === "ACTIVE").map((member) => member.id).sort();
      if (stableStringify([...event.eligibleMemberIds].sort()) !== stableStringify(expectedEligible)) throw new Error("Non-canonical eligible member set.");
      claim.eligibleMemberIds = expectedEligible;
      claim.state = "ACTION_OPEN";
      break;
    }
    case "member.acted": {
      const claim = next.claims[event.claimId];
      if (!claim || claim.state !== "ACTION_OPEN") throw new Error("Claim action is not open.");
      if (!claim.eligibleMemberIds.includes(event.memberId)) throw new Error("Member is not eligible for this claim.");
      if (claim.actions[event.memberId]) throw new Error("Member already acted.");
      claim.actions[event.memberId] = event.action;
      break;
    }
    case "action.closed": {
      const claim = next.claims[event.claimId];
      if (!claim || claim.state !== "ACTION_OPEN") throw new Error("Claim action is not open.");
      claim.state = "ACTION_CLOSED";
      break;
    }
    case "claim.funded":
    case "claim.unpaid": {
      const claim = next.claims[event.claimId];
      if (!claim || claim.state !== "ACTION_CLOSED") throw new Error("Claim action is not closed.");
      const expected = computeOutcome(state, event.claimId, event.at);
      if (event.type === "claim.funded") {
        if (!expected.funded || stableStringify(event.transfers) !== stableStringify(expected.transfers) || stableStringify(event.refunds) !== stableStringify(expected.refunds) || event.fractured !== expected.fractured) throw new Error("Non-canonical funded claim event.");
      } else if (expected.funded || event.shortfall !== expected.shortfall || stableStringify(event.transfers) !== stableStringify(expected.transfers) || stableStringify(event.refunds) !== stableStringify(expected.refunds) || event.fractured !== expected.fractured) {
        throw new Error("Non-canonical unpaid claim event.");
      }
      next.ledger = applyTransfers(next.ledger, event.transfers);
      for (const obligation of event.refunds) next.refunds[obligation.id] = structuredClone(obligation);
      claim.state = event.type === "claim.funded" ? "FUNDED" : "UNPAID";
      claim.outcome = event.type === "claim.funded" ? "FUNDED" : "UNPAID";
      claim.shortfall = event.type === "claim.unpaid" ? event.shortfall : 0n;
      for (const [memberId, action] of Object.entries(claim.actions)) {
        if (action === "REFUSE") {
          next.members[memberId]!.status = "REFUSED";
          next.members[memberId]!.exitedAt = event.at;
          next.lastExitAt = event.at;
        }
      }
      if (event.type === "claim.unpaid") next.status = "TERMINATED_SHORTFALL";
      else if (event.fractured) {
        next.status = "FRACTURED";
        next.recoverAt = event.at + BigInt(next.charter.recoveryDays) * 86_400n;
      }
      break;
    }
    case "claim.timeout": {
      const claim = next.claims[event.claimId];
      if (!claim || claim.state !== "ACTION_CLOSED") throw new Error("Claim action is not closed.");
      if (Object.keys(claim.actions).length === claim.eligibleMemberIds.length) throw new Error("A complete action set cannot time out.");
      claim.state = "TIMEOUT_REVIEW";
      claim.outcome = "TIMEOUT";
      break;
    }
    case "period.closed": {
      if (!next.periodOpened) throw new Error("Period is not open.");
      if (event.at < next.periodEndsAt) throw new Error("Period has not ended.");
      if (event.period !== state.period + 1n) throw new Error("Non-canonical period number.");
      const expected = expectedPeriodClose(state, event.at);
      if (stableStringify(event.transfers) !== stableStringify(expected.transfers) || stableStringify(event.refundIds) !== stableStringify(expected.refundIds) || stableStringify(event.refunds) !== stableStringify(expected.refunds)) throw new Error("Non-canonical period close.");
      next.ledger = applyTransfers(next.ledger, event.transfers);
      for (const obligation of event.refunds) next.refunds[obligation.id] = structuredClone(obligation);
      for (const refundId of event.refundIds) next.refunds[refundId]!.paid = true;
      next.period = event.period;
      next.periodEndsAt += next.profile.periodSeconds;
      next.periodOpened = false;
      if (next.status === "FRACTURED" && next.recoverAt !== undefined && event.at >= next.recoverAt) next.status = "ACTIVE";
      break;
    }
    case "refunds.paid": {
      const due = dueRefunds(state, event.at);
      if (stableStringify(event.transfers) !== stableStringify(expectedRefundTransfers(due)) || stableStringify(event.refundIds) !== stableStringify(due.map((obligation) => obligation.id))) throw new Error("Non-canonical refund payment.");
      next.ledger = applyTransfers(next.ledger, event.transfers);
      for (const refundId of event.refundIds) next.refunds[refundId]!.paid = true;
      if (next.status === "FRACTURED" && next.recoverAt !== undefined && event.at >= next.recoverAt) next.status = "ACTIVE";
      break;
    }
    case "claim.forked": {
      const oldClaim = next.claims[event.claimId];
      if (!oldClaim || oldClaim.state === "FUNDED" || oldClaim.state === "UNPAID" || oldClaim.state === "SUPERSEDED") throw new Error("Claim cannot be forked.");
      if (next.claims[event.newClaimId]) throw new Error("Fork claim ID already exists.");
      oldClaim.state = "SUPERSEDED";
      oldClaim.supersededBy = event.newClaimId;
      next.claims[event.newClaimId] = {
        id: event.newClaimId,
        period: oldClaim.period,
        packetId: event.packetId,
        packetVersion: event.packetVersion,
        charterId: next.charter.id,
        charterVersion: next.charter.version,
        recipientId: oldClaim.recipientId,
        award: oldClaim.award,
        state: "SUBMITTED",
        eligibleMemberIds: [],
        actions: {},
      };
      break;
    }
  }
  assertConservation(next.ledger);
  return next;
}

export function replay(initial: CommunityState, events: KernelEvent[]): CommunityState {
  let lastAt = initial.createdAt;
  return events.reduce((state, event) => {
    if (event.at < lastAt) throw new Error("Replay event time cannot move backwards.");
    lastAt = event.at;
    return applyEvent(state, event);
  }, initial);
}

export function computeOutcome(state: CommunityState, claimId: string, at: bigint): OutcomePlan {
  const claim = state.claims[claimId];
  if (!claim || claim.state !== "ACTION_CLOSED") throw new Error("Claim is not closed.");
  const eligible = [...claim.eligibleMemberIds].sort();
  const refusers = eligible.filter((memberId) => claim.actions[memberId] === "REFUSE");
  const finalizers = eligible.filter((memberId) => claim.actions[memberId] === "FINALIZE");
  if (refusers.length + finalizers.length !== eligible.length) throw new Error("Cannot compute an outcome with missing actions.");
  const base = claim.award / BigInt(eligible.length);
  const fractured = BigInt(refusers.length) * 10_000n >= BigInt(eligible.length) * BigInt(state.charter.fractureThresholdBps);
  const refundAt = fractured ? at + BigInt(state.charter.recoveryDays) * 86_400n : state.periodEndsAt;
  const transfers: Transfer[] = [];
  const refunds: RefundObligation[] = [];

  const addRefund = (memberId: string) => {
    const id = `${claimId}:refund:${memberId}`;
    const over = state.members[memberId]!.overpayment;
    refunds.push({ id, memberId, amount: base + over, availableAt: refundAt, paid: false });
    transfers.push({ from: premium(memberId), to: refund(id), amount: base, memo: "premium refund" });
    transfers.push({ from: overpayment(memberId), to: refund(id), amount: over, memo: "overpayment refund" });
  };

  if (refusers.length === 0) {
    for (const memberId of finalizers) {
      const over = state.members[memberId]!.overpayment;
      transfers.push({ from: premium(memberId), to: settlement(claimId), amount: base, memo: "finalizer premium" });
      const id = `${claimId}:refund:${memberId}`;
      refunds.push({ id, memberId, amount: over, availableAt: refundAt, paid: false });
      transfers.push({ from: overpayment(memberId), to: refund(id), amount: over, memo: "unused overpayment refund" });
    }
    transfers.push({ from: settlement(claimId), to: claimant(claimId), amount: claim.award, memo: "fixed award" });
    return { funded: true, shortfall: 0n, transfers, refunds, fractured };
  }

  const usedOverpayment = new Map<string, bigint>();
  for (const subgroup of Object.values(state.subgroups).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    const subgroupRefusers = subgroup.memberIds.filter((memberId) => refusers.includes(memberId));
    const stayers = subgroup.memberIds.filter((memberId) => finalizers.includes(memberId)).sort();
    let missing = BigInt(subgroupRefusers.length) * base;
    for (const memberId of stayers) {
      if (missing === 0n) break;
      const available = balance(state.ledger, overpayment(memberId));
      const applied = available < missing ? available : missing;
      if (applied > 0n) transfers.push({ from: overpayment(memberId), to: settlement(claimId), amount: applied, memo: "subgroup shortfall absorption" });
      usedOverpayment.set(memberId, (usedOverpayment.get(memberId) ?? 0n) + applied);
      missing -= applied;
    }
  }

  for (const memberId of finalizers) transfers.push({ from: premium(memberId), to: settlement(claimId), amount: base, memo: "finalizer premium" });
  let available = BigInt(finalizers.length) * base;
  for (const applied of usedOverpayment.values()) available += applied;
  let shortfall = claim.award - available;
  if (shortfall > 0n && finalizers.length > 0) {
    const smallestSavings = finalizers.reduce((smallest, memberId) => {
      const value = balance(state.ledger, savings(memberId));
      return value < smallest ? value : smallest;
    }, balance(state.ledger, savings(finalizers[0]!)));
    const debit = shortfall / BigInt(finalizers.length);
    const appliedDebit = debit < smallestSavings ? debit : smallestSavings;
    if (appliedDebit > 0n) {
      for (const memberId of finalizers) transfers.push({ from: savings(memberId), to: settlement(claimId), amount: appliedDebit, memo: "equal savings debit" });
      shortfall -= appliedDebit * BigInt(finalizers.length);
    }
  }

  if (shortfall > 0n) {
    transfers.length = 0;
    for (const memberId of eligible) addRefund(memberId);
    return { funded: false, shortfall, transfers, refunds, fractured };
  }

  transfers.push({ from: settlement(claimId), to: claimant(claimId), amount: claim.award, memo: "fixed award" });
  for (const memberId of refusers) addRefund(memberId);
  for (const memberId of finalizers) {
    const over = state.members[memberId]!.overpayment;
    const unused = over - (usedOverpayment.get(memberId) ?? 0n);
    if (unused > 0n) {
      const id = `${claimId}:refund:${memberId}`;
      refunds.push({ id, memberId, amount: unused, availableAt: refundAt, paid: false });
      transfers.push({ from: overpayment(memberId), to: refund(id), amount: unused, memo: "unused overpayment refund" });
    }
  }
  return { funded: true, shortfall: 0n, transfers, refunds, fractured };
}

function canonicalize(value: unknown): unknown {
  if (typeof value === "bigint") return { __bigint: value.toString() };
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, item]) => [key, canonicalize(item)]));
  }
  return value;
}

function stableStringify(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function eventRoot(events: KernelEvent[]): string {
  return createHash("sha256").update(stableStringify(events)).digest("hex");
}

export class TandaPayKernel {
  readonly initial: CommunityState;
  private current: CommunityState;
  private log: KernelEvent[] = [];
  private lastAt: bigint;
  private readonly coverage: bigint;

  constructor(config: KernelConfig) {
    this.initial = createInitialState(config);
    this.current = structuredClone(this.initial);
    this.lastAt = config.createdAt;
    this.coverage = config.coverage;
  }

  get state(): CommunityState {
    return structuredClone(this.current);
  }

  get events(): KernelEvent[] {
    return structuredClone(this.log);
  }

  private dispatch(event: KernelEvent): void {
    if (event.at < this.lastAt) throw new Error("Event time cannot move backwards.");
    this.current = applyEvent(this.current, event);
    this.log.push(event);
    this.lastAt = event.at;
  }

  activate(at: bigint): void {
    const base = this.coverage / BigInt(Object.keys(this.current.members).length);
    const openingSavings = (base * this.current.profile.savingsNumerator) / this.current.profile.savingsDenominator;
    const openings: Record<string, { premium: bigint; overpayment: bigint; savings: bigint }> = {};
    for (const memberId of Object.keys(this.current.members).sort()) openings[memberId] = { premium: base, overpayment: this.current.members[memberId]!.overpayment, savings: openingSavings };
    this.dispatch({ type: "community.activated", at, openings });
  }

  submitClaim(at: bigint, claimId: string, packetId: string, packetVersion: string, recipientId: string, award: bigint): void {
    this.dispatch({ type: "claim.submitted", at, claimId, packetId, packetVersion, recipientId, award });
  }

  whitelist(at: bigint, claimId: string): void {
    this.dispatch({ type: "claim.whitelisted", at, claimId });
  }

  openAction(at: bigint, claimId: string): void {
    const eligible = Object.values(this.current.members).filter((member) => member.status === "ACTIVE").map((member) => member.id).sort();
    this.dispatch({ type: "action.opened", at, claimId, eligibleMemberIds: eligible });
  }

  act(at: bigint, claimId: string, memberId: string, action: "FINALIZE" | "REFUSE"): void {
    this.dispatch({ type: "member.acted", at, claimId, memberId, action });
  }

  closeAction(at: bigint, claimId: string): void {
    this.dispatch({ type: "action.closed", at, claimId });
    const claim = this.current.claims[claimId]!;
    if (Object.keys(claim.actions).length !== claim.eligibleMemberIds.length) {
      this.dispatch({ type: "claim.timeout", at, claimId });
      return;
    }
    const plan = computeOutcome(this.current, claimId, at);
    if (plan.funded) this.dispatch({ type: "claim.funded", at, claimId, transfers: plan.transfers, refunds: plan.refunds, fractured: plan.fractured });
    else this.dispatch({ type: "claim.unpaid", at, claimId, shortfall: plan.shortfall, transfers: plan.transfers, refunds: plan.refunds, fractured: plan.fractured });
  }

  closePeriod(at: bigint): void {
    const expected = expectedPeriodClose(this.current, at);
    this.dispatch({ type: "period.closed", at, period: this.current.period + 1n, transfers: expected.transfers, refundIds: expected.refundIds, refunds: expected.refunds });
  }

  openPeriod(at: bigint): void {
    this.dispatch({ type: "period.opened", at, period: this.current.period, openings: expectedPeriodOpenings(this.current) });
  }

  processRefunds(at: bigint): void {
    const due = dueRefunds(this.current, at);
    this.dispatch({ type: "refunds.paid", at, transfers: expectedRefundTransfers(due), refundIds: due.map((obligation) => obligation.id) });
  }

  forkClaim(at: bigint, claimId: string, newClaimId: string, packetId: string, packetVersion: string, reason: string): void {
    this.dispatch({ type: "claim.forked", at, claimId, newClaimId, packetId, packetVersion, reason });
  }

  attestation(): Attestation {
    const claim = Object.values(this.current.claims).filter((item) => item.state !== "SUPERSEDED").at(-1);
    return {
      profile: this.current.profile.id,
      charter: { id: this.current.charter.id, version: this.current.charter.version },
      communityStatus: this.current.status,
      period: this.current.period,
      claim: claim ? {
        id: claim.id,
        packetId: claim.packetId,
        packetVersion: claim.packetVersion,
        state: claim.state,
        outcome: claim.outcome,
        award: claim.award,
        shortfall: claim.shortfall,
        signedFinalizations: Object.values(claim.actions).filter((action) => action === "FINALIZE").length,
        signedRefusals: Object.values(claim.actions).filter((action) => action === "REFUSE").length,
      } : undefined,
      ledger: structuredClone(this.current.ledger),
      refunds: structuredClone(Object.values(this.current.refunds)),
      eventRoot: eventRoot(this.log),
    };
  }
}
