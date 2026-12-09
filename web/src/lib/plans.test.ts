import { describe, expect, it } from 'vitest';
import { createMockSnapshot } from '../data/mock';
import { ONE_DAI } from './format';
import { approvalPlan, defaultPlan, formatAmountInput, parseAmount, premiumPlan } from './plans';

describe('bounded time materialization plan', () => {
  it('uses canonical advance(uint256) instead of an unbounded catch-up workflow', () => {
    const plan = defaultPlan(createMockSnapshot(), 'sync');
    expect(plan.functionName).toBe('advance');
    expect(plan.functionSignature).toBe('advance(uint256)');
    expect(plan.args).toEqual([4]);
    expect(plan.consequences.join(' ')).toMatch(/up to four canonical bounded steps/);
  });
});

describe('exact 18-decimal DAI amount boundary', () => {
  it('maps whole, fractional and smallest-unit inputs exactly', () => {
    expect(parseAmount('1')).toBe(ONE_DAI.toString());
    expect(parseAmount('0.1')).toBe('100000000000000000');
    expect(parseAmount('0.000000000000000001')).toBe('1');
    expect(parseAmount('0001.2300')).toBe('1230000000000000000');
    expect(parseAmount('1.')).toBe(ONE_DAI.toString());
  });
  it('rejects excess precision, negative and invalid input', () => {
    for (const value of ['0.0000000000000000001', '-1', '+1', '1.2.3', 'abc', '']) expect(() => parseAmount(value)).toThrow();
  });
  it('round-trips amounts above Number.MAX_SAFE_INTEGER without precision loss', () => {
    const raw = '9007199254740993000000000000000001';
    expect(formatAmountInput(raw)).toBe('9007199254740993.000000000000000001');
    expect(parseAmount(formatAmountInput(raw))).toBe(raw);
    const max = ((1n << 256n) - 1n).toString();
    expect(parseAmount(formatAmountInput(max))).toBe(max);
    expect(() => parseAmount(formatAmountInput((1n << 256n).toString()))).toThrow();
  });
  it('keeps displayed DAI, approval, maxAmount and calldata on the same exact raw amount', () => {
    const snapshot = createMockSnapshot();
    const raw = '2001234567890123456789';
    const approval = approvalPlan(snapshot, raw);
    const payment = premiumPlan(snapshot, raw);
    expect(approval.amount).toBe(raw);
    expect(approval.args).toEqual([]);
    expect(payment.args[1]).toBe(raw);
    expect(payment.amount).toBe(snapshot.premiumRequired);
    expect(formatAmountInput(raw)).toBe('2001.234567890123456789');
  });
});

