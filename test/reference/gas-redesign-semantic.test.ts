import { describe, expect, it } from 'vitest';
import {
  ceilDiv, claimantCaps, cureAllocation, liveReturn, premium,
  savingsAllocation, terminalClaimReserve, terminalReturn, upwardCapped,
} from './gas-redesign-model';

// These fixtures are repeated in test/contract/SemanticChecks.t.sol so the
// independent TS model and the Solidity candidate are compared on identical
// economic inputs, rather than merely checking local conservation.
const CURE_VECTORS = [
  { amount: 5n, balances: [10n, 10n, 10n], preferred: undefined, groups: [], debits: [2n, 2n, 1n], residual: 0n },
  { amount: 10n, balances: [3n, 4n], preferred: undefined, groups: [], debits: [3n, 4n], residual: 3n },
  { amount: 1n, balances: [2n, 2n, 2n], preferred: undefined, groups: [], debits: [1n, 0n, 0n], residual: 0n },
  { amount: 5n, balances: [10n, 10n, 10n], preferred: 1, groups: [1, 2, 2], debits: [5n, 0n, 0n], residual: 0n },
  { amount: 15n, balances: [10n, 10n, 10n], preferred: 1, groups: [1, 2, 2], debits: [10n, 3n, 2n], residual: 0n },
  { amount: 5n, balances: [2n, 10n, 10n], preferred: 1, groups: [1, 2, 2], debits: [2n, 2n, 1n], residual: 0n },
  { amount: 40n, balances: [1n, 2n, 3n], preferred: 1, groups: [1, 2, 2], debits: [1n, 2n, 3n], residual: 34n },
] as const;

describe('gas-redesign semantic reference vectors', () => {
  it.each(CURE_VECTORS)('cure vector amount=$amount balances=$balances', (v) => {
    const actual = cureAllocation(v.amount, [...v.balances], v.preferred, v.groups.length ? [...v.groups] : undefined);
    expect(actual).toEqual({ debits: [...v.debits], residual: v.residual });
    expect(actual.debits.reduce((sum, x) => sum + x, 0n) + actual.residual).toBe(v.amount);
    actual.debits.forEach((x, i) => expect(x).toBeLessThanOrEqual(v.balances[i]));
  });

  it('covers every small capped upward allocation without losing or creating units', () => {
    for (let a = 0n; a <= 9n; ++a) {
      for (let x = 0n; x <= 4n; ++x) for (let y = 0n; y <= 4n; ++y) for (let z = 0n; z <= 4n; ++z) {
        const balances = [x, y, z];
        if (a > x + y + z) continue;
        const result = cureAllocation(a, balances);
        expect(result.residual).toBe(0n);
        expect(result.debits.reduce((sum, n) => sum + n, 0n)).toBe(a);
        result.debits.forEach((n, i) => expect(n).toBeLessThanOrEqual(balances[i]));
      }
    }
  });

  it('uses one-unit low-ID thresholds and preserves pooled remainder order', () => {
    expect(upwardCapped(1n, [2n, 2n, 2n])).toEqual([1n, 0n, 0n]);
    expect(upwardCapped(2n, [2n, 2n, 2n])).toEqual([1n, 1n, 0n]);
    expect(upwardCapped(4n, [2n, 2n, 2n])).toEqual([2n, 1n, 1n]);
    expect(cureAllocation(2n, [0n, 1n, 9n])).toEqual({ debits: [0n, 1n, 1n], residual: 0n });
  });

  it('keeps both primaries whole at exact aggregate-savings boundaries', () => {
    const balances = [1n, 4n, 1n];
    const first = cureAllocation(2n, balances);
    expect(first).toEqual({ debits: [1n, 1n, 0n], residual: 0n });
    const remaining = balances.map((b, i) => b - first.debits[i]);
    const second = cureAllocation(4n, remaining);
    expect(first.residual).toBe(0n);
    expect(second.residual).toBe(0n);
    expect(second.debits.reduce((sum, n) => sum + n, 0n)).toBe(4n);
    expect(remaining.map((b, i) => b - second.debits[i])).toEqual([0n, 0n, 0n]);
  });

  it('keeps low individual savings legal and adds only the shortfall next period', () => {
    expect(premium(100n, 120n, 0n, 0n, 220n)).toEqual({ requiredGross: 220n, topUp: 120n, credit: 0n, externalPull: 220n });
    expect(premium(100n, 120n, 119n, 500n, 101n)).toEqual({ requiredGross: 101n, topUp: 1n, credit: 101n, externalPull: 0n });
    expect(() => premium(100n, 120n, -1n, 0n, 220n)).toThrow('negative input');
  });

  it('compares claimant caps, terminal reserve, and return residue against exact identities', () => {
    for (let cr = 0n; cr <= 101n; ++cr) for (let k = 1; k <= 3; ++k) {
      const caps = claimantCaps(cr, Array.from({ length: k }, (_, i) => i + 2));
      expect(caps.reduce((sum, n) => sum + n, 0n)).toBe(cr);
      expect(Math.max(...caps.map(Number)) - Math.min(...caps.map(Number))).toBeLessThanOrEqual(1);
      if (cr > 0n) {
        const reserve = terminalClaimReserve(cr, caps);
        expect(reserve.reduce((sum, n) => sum + n, 0n)).toBe(cr);
        reserve.forEach((n, i) => expect(n).toBeLessThanOrEqual(caps[i]));
      }
    }
    expect(liveReturn(100n, 3)).toEqual({ refunds: 99n, liveEscrowResidue: 1n });
    expect(terminalReturn(2n, [4, 9, 70])).toEqual([1n, 1n, 0n]);
    expect(ceilDiv(1n, 70n)).toBe(1n);
    expect(ceilDiv(70n, 70n)).toBe(1n);
  });

  it('documents the generic both-escrow fallback fixture used by the audit', () => {
    expect(savingsAllocation(2n, [1n, 4n], 1n, [0])).toEqual({ debits: [0n, 2n], mode: 'exact-safety-fallback' });
  });
});
