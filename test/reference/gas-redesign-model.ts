/** Independent economic reference model for the December 7 owner amendments.
 * This is deliberately separate from src/kernel.ts and from contract storage/cursors.
 */
export const ceilDiv = (a: bigint, b: bigint): bigint => {
  if (b <= 0n) throw new Error('division by zero');
  return a / b + (a % b === 0n ? 0n : 1n);
};

export function premium(requiredBase: bigint, savingsTarget: bigint, savings: bigint, availableRefund: bigint, maxAmount: bigint) {
  if ([requiredBase, savingsTarget, savings, availableRefund, maxAmount].some(value => value < 0n)) throw new Error('negative input');
  const topUp = savings > savingsTarget ? 0n : savingsTarget - savings;
  const requiredGross = requiredBase + topUp;
  if (requiredGross > maxAmount) throw new Error('MaxAmountExceeded');
  const credit = availableRefund < requiredGross ? availableRefund : requiredGross;
  return { requiredGross, topUp, credit, externalPull: requiredGross - credit };
}

export function claimantCaps(cr: bigint, sortedClaimantIds: number[]): bigint[] {
  if (cr < 0n) throw new Error('negative input');
  if (sortedClaimantIds.length === 0 || sortedClaimantIds.length > 3) throw new Error('ClaimantLimit');
  if (sortedClaimantIds.some((id, i) => !Number.isInteger(id) || id <= 0 || (i > 0 && id <= sortedClaimantIds[i - 1]))) throw new Error('claimants must be sorted unique IDs');
  const share = cr / BigInt(sortedClaimantIds.length);
  const residue = cr % BigInt(sortedClaimantIds.length);
  return sortedClaimantIds.map((_, i) => share + (BigInt(i) < residue ? 1n : 0n));
}

export function terminalClaimReserve(protectedTotal: bigint, caps: bigint[]): bigint[] {
  if (protectedTotal < 0n || caps.some(value => value < 0n)) throw new Error('negative input');
  const total = caps.reduce((sum, value) => sum + value, 0n);
  if (protectedTotal > total || total === 0n) throw new Error('invalid terminal reserve');
  const awards = caps.map(cap => protectedTotal * cap / total);
  let residue = protectedTotal - awards.reduce((sum, value) => sum + value, 0n);
  for (let i = 0; i < awards.length && residue > 0n; ++i) {
    const room = caps[i] - awards[i];
    const amount = room < residue ? room : residue;
    awards[i] += amount; residue -= amount;
  }
  if (residue !== 0n) throw new Error('reserve residue invariant');
  return awards;
}

export function liveReturn(total: bigint, eligibleN: number): { refunds: bigint; liveEscrowResidue: bigint } {
  if (total < 0n) throw new Error('negative input');
  if (eligibleN <= 0) throw new Error('no entitled owner');
  return { refunds: total - (total % BigInt(eligibleN)), liveEscrowResidue: total % BigInt(eligibleN) };
}

export function terminalReturn(total: bigint, sortedEligibleIds: number[]): bigint[] {
  if (total < 0n) throw new Error('negative input');
  if (sortedEligibleIds.length === 0) throw new Error('no entitled owner');
  const share = total / BigInt(sortedEligibleIds.length);
  let residue = total % BigInt(sortedEligibleIds.length);
  return sortedEligibleIds.map(() => {
    const amount = share + (residue > 0n ? 1n : 0n);
    if (residue > 0n) --residue;
    return amount;
  });
}

/** Upward deterministic allocation with the owner's both-escrow safety exception. */
export function savingsAllocation(amount: bigint, balances: bigint[], otherPrimaryNeed: bigint, otherCohort: number[] = balances.map((_, i) => i)) {
  if (amount < 0n || otherPrimaryNeed < 0n || balances.some(value => value < 0n)) throw new Error('negative input');
  const totalSavings = balances.reduce((sum, value) => sum + value, 0n);
  const exactCanFundBoth = totalSavings >= amount + otherPrimaryNeed;
  const upward = upwardCapped(amount, balances);
  const remaining = balances.map((value, i) => value - upward[i]);
  const cohort = new Set(otherCohort);
  const otherRemaining = remaining.reduce((sum, value, i) => sum + (cohort.has(i) ? value : 0n), 0n);
  if (exactCanFundBoth && otherRemaining < otherPrimaryNeed) {
    // Exact deterministic fallback: restore the other primary's cohort first,
    // then reduce rounding excess from the highest affected IDs.
    const exact = [...upward];
    let excess = otherPrimaryNeed - otherRemaining;
    for (let i = exact.length - 1; i >= 0 && excess > 0n; --i) {
      if (!cohort.has(i)) continue;
      const reduce = exact[i] < excess ? exact[i] : excess;
      exact[i] -= reduce; excess -= reduce;
    }
    if (excess !== 0n) throw new Error('safety fallback invariant');
    let reassign = otherPrimaryNeed - otherRemaining;
    for (let i = 0; i < exact.length && reassign > 0n; ++i) {
      if (cohort.has(i)) continue;
      const room = balances[i] - exact[i];
      const take = room < reassign ? room : reassign;
      exact[i] += take; reassign -= take;
    }
    if (reassign !== 0n) throw new Error('safety reassignment invariant');
    return { debits: exact, mode: 'exact-safety-fallback' as const };
  }
  return { debits: upward, mode: 'upward' as const };
}

/** Defector-cause order: exhaust the old subgroup tier, then pool the rest.
 * The returned residual is the amount that actual savings cannot cover. */
export function cureAllocation(amount: bigint, balances: bigint[], preferredSubgroup?: number, subgroups?: number[]) {
  if (amount < 0n || balances.some(value => value < 0n)) throw new Error('negative input');
  const debits = balances.map(() => 0n);
  let residual = amount;
  if (preferredSubgroup !== undefined) {
    const ids = balances.map((_, i) => i).filter(i => subgroups?.[i] === preferredSubgroup);
    const tier = cappedAllocation(residual, ids.map(i => balances[i]));
    ids.forEach((id, rank) => { debits[id] = tier.debits[rank]; });
    residual = tier.remaining;
  }
  const ids = balances.map((_, i) => i).filter(i => preferredSubgroup === undefined || subgroups?.[i] !== preferredSubgroup);
  const pooled = cappedAllocation(residual, ids.map(i => balances[i] - debits[i]));
  ids.forEach((id, rank) => { debits[id] += pooled.debits[rank]; });
  residual = pooled.remaining;
  if (debits.some((value, i) => value > balances[i])) throw new Error('savings cap invariant');
  return { debits, residual };
}

export function upwardCapped(amount: bigint, balances: bigint[]): bigint[] {
  const result = cappedAllocation(amount, balances);
  if (result.remaining !== 0n) throw new Error('insufficient aggregate savings');
  return result.debits;
}

function cappedAllocation(amount: bigint, balances: bigint[]): { debits: bigint[]; remaining: bigint } {
  const debits = balances.map(() => 0n);
  let remaining = amount;
  let active = balances.map((_, i) => i).filter(i => balances[i] > 0n);
  while (remaining > 0n && active.length > 0) {
    const share = remaining / BigInt(active.length);
    const extra = remaining % BigInt(active.length);
    let used = 0n;
    const next: number[] = [];
    active.forEach((id, rank) => {
      const proposal = share + (BigInt(rank) < extra ? 1n : 0n);
      const take = proposal < balances[id] - debits[id] ? proposal : balances[id] - debits[id];
      debits[id] += take; used += take;
      if (debits[id] < balances[id]) next.push(id);
    });
    if (used === 0n) break;
    remaining -= used; active = next;
  }
  return { debits, remaining };
}
