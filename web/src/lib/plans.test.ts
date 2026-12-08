import { describe, expect, it } from 'vitest';
import { createMockSnapshot } from '../data/mock';
import { defaultPlan } from './plans';

describe('bounded time materialization plan', () => {
  it('uses canonical advance(uint256) instead of an unbounded catch-up workflow', () => {
    const plan = defaultPlan(createMockSnapshot(), 'sync');
    expect(plan.functionName).toBe('advance');
    expect(plan.functionSignature).toBe('advance(uint256)');
    expect(plan.args).toEqual([4]);
    expect(plan.consequences.join(' ')).toMatch(/up to four canonical bounded steps/);
  });
});
