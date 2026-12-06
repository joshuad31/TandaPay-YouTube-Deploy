import { describe, expect, it } from 'vitest';
import { createMockSnapshot } from '../data/mock';
import { defaultPlan } from './plans';

describe('bounded time materialization plan', () => {
  it('uses syncTime(1) instead of the over-cap no-arg catch-up workflow', () => {
    const plan = defaultPlan(createMockSnapshot(), 'sync');
    expect(plan.functionName).toBe('syncTime');
    expect(plan.args).toEqual([1]);
    expect(plan.consequences.join(' ')).toMatch(/bounded steps avoid the over-cap/);
  });
});
