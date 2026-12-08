import { describe, expect, it } from 'vitest';
import { claimantCaps, liveReturn, premium, savingsAllocation, terminalClaimReserve, terminalReturn } from './gas-redesign-model';

describe('independent gas-redesign economic reference model', () => {
  it('applies exact gross, automatic credit and zero external pull', () => {
    expect(premium(100n, 120n, 110n, 30n, 110n)).toEqual({ requiredGross: 110n, topUp: 10n, credit: 30n, externalPull: 80n });
    expect(premium(100n, 120n, 110n, 110n, 110n)).toEqual({ requiredGross: 110n, topUp: 10n, credit: 110n, externalPull: 0n });
    expect(() => premium(100n, 120n, 110n, 0n, 109n)).toThrow('MaxAmountExceeded');
  });

  it('caps three sorted unique claimants and gives residue to lowest IDs', () => {
    expect(claimantCaps(100n, [2, 7, 70])).toEqual([34n, 33n, 33n]);
    expect(() => claimantCaps(100n, [1, 2, 3, 4])).toThrow('ClaimantLimit');
  });

  it('protects only capped terminal reserves and preserves integer residue', () => {
    expect(terminalClaimReserve(50n, [34n, 33n, 33n])).toEqual([18n, 16n, 16n]);
    expect(() => terminalClaimReserve(101n, [34n, 33n, 33n])).toThrow();
  });

  it('sends live residue to the next primary and terminal residue to lowest IDs', () => {
    expect(liveReturn(100n, 3)).toEqual({ refunds: 99n, liveEscrowResidue: 1n });
    expect(terminalReturn(100n, [4, 9, 70])).toEqual([34n, 33n, 33n]);
  });

  it('uses exact safety fallback when upward rounding would starve the other primary', () => {
    const result = savingsAllocation(2n, [1n, 4n], 1n, [0]);
    expect(result.mode).toBe('exact-safety-fallback');
    expect(result.debits).toEqual([0n, 2n]);
    expect(result.debits.reduce((sum, value) => sum + value, 0n)).toBe(2n);
    expect(result.debits.every((value, i) => value <= [1n, 4n][i])).toBe(true);
  });

  it('uses upward rounding when both primaries remain safe', () => {
    expect(savingsAllocation(2n, [10n, 10n, 10n], 1n)).toEqual({ debits: [1n, 1n, 0n], mode: 'upward' });
  });
});
