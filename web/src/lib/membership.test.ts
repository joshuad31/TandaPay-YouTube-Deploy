import { describe, expect, it } from 'vitest';
import { membershipControlsDisabled } from './membership';

describe('membershipControlsDisabled', () => {
  it('enables admission below the contract limit', () => {
    expect(membershipControlsDisabled(69, 70)).toBe(false);
  });
  it('disables invite, approval and acceptance at 70', () => {
    expect(membershipControlsDisabled(70, 70)).toBe(true);
  });
});
