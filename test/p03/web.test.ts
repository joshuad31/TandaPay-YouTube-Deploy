import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tandaPayAbi } from '../../web/src/abi';
import { approvalPlan, defaultPlan, defectPlan, filingCommitment, finalizePlan, formatAmountInput, premiumAmountReview, premiumPlan, refundSweepPlan } from '../../web/src/lib/plans';
import { createMockSnapshot } from '../../web/src/data/mock';
import { ONE_DAI } from '../../web/src/lib/format';

type AbiFunction = Extract<typeof tandaPayAbi[number], { type: 'function' }>;
const signature = (item: AbiFunction) => `${item.name}(${item.inputs.map(input => input.type).join(',')})`;

describe('web/contract ABI parity', () => {
  it('uses the exact compiled TandaPay function signatures', () => {
    const artifact = JSON.parse(readFileSync(new URL('../../out/TandaPay.sol/TandaPay.json', import.meta.url), 'utf8'));
    const compiled = new Set((artifact.abi as Array<{ type: string; name?: string; inputs?: Array<{ type: string }> }>)
      .filter(item => item.type === 'function')
      .map(item => `${item.name}(${(item.inputs ?? []).map(input => input.type).join(',')})`));
    const web = new Set((tandaPayAbi.filter(item => item.type === 'function') as AbiFunction[]).map(signature));
    expect([...web].sort()).toEqual([...compiled].sort());
  });

  it('does not expose retired actions', () => {
    const names = new Set<string>(tandaPayAbi.filter(item => item.type === 'function').map(item => item.name));
    for (const retired of ['authorizeAutopay', 'revokeAutoFinalize', 'cancelCRChange', 'closePremiumWindow', 'emergencySecretaryHandoff', 'amendClaim']) {
      expect(names.has(retired)).toBe(false);
    }
  });
});

describe('web transaction plans', () => {
  it('builds the canonical exact-or-revert four-argument premium call', () => {
    const snapshot = createMockSnapshot();
    const plan = premiumPlan(snapshot);
    expect(plan.functionName).toBe('payPremium');
    expect(plan.functionSignature).toBe('payPremium(uint256,uint256,uint256,bool)');
    expect(plan.args).toEqual([snapshot.premiumObligationPeriodId, snapshot.premiumRequired, snapshot.memberNonce + 1, false]);
  });

  it('keeps approval separate from payment', () => {
    const snapshot = createMockSnapshot();
    const plan = approvalPlan(snapshot);
    expect(plan.actionId).toBe('A06-APPROVAL');
    expect(plan.functionName).toBe('approve');
    expect(plan.amount).toBe(snapshot.premiumRequired);
    expect(plan.args).toEqual([]);
  });

  it('binds one Stage 3 outcome to the incident period', () => {
    const snapshot = createMockSnapshot();
    snapshot.lastMonthPeriodId = 202603;
    const finalize = finalizePlan(snapshot, [1, 2]);
    const defect = defectPlan(snapshot, [1, 2]);
    expect(finalize.args.slice(0, 2)).toEqual([202603, [1, 2]]);
    expect(defect.args.slice(0, 2)).toEqual([202603, [1, 2]]);
  });

  it('uses actual sync, recovery and termination arguments', () => {
    const snapshot = createMockSnapshot();
    snapshot.lastMonthPeriodId = 202603;
    expect(defaultPlan(snapshot, 'sync').args).toEqual([4]);
    expect(defaultPlan(snapshot, 'close-premium').functionName).toBe('advance');
    expect(defaultPlan(snapshot, 'recover').args).toEqual([202602]);
    expect(refundSweepPlan().functionName).toBe('sweepRefunds');
    expect(refundSweepPlan().args).toEqual([]);
    expect(defaultPlan(snapshot, 'terminate').args).toHaveLength(1);
  });

  it('uses exact-or-revert gross guard and external-pull approval', () => {
    const snapshot = createMockSnapshot();
    expect(formatAmountInput(snapshot.premiumRequired)).toBe('200');
    expect(premiumAmountReview(snapshot.premiumRequired, '200')).toEqual({ minorUnits: (200n * ONE_DAI).toString(), classification: 'exact-or-revert', refund: '0' });
    expect(() => premiumAmountReview(snapshot.premiumRequired, '199')).toThrow(/maxAmount/);
    expect(approvalPlan(snapshot).amount).toBe(snapshot.premiumRequired);
    snapshot.refundCredit = (50n * ONE_DAI).toString();
    expect(approvalPlan(snapshot).amount).toBe((150n * ONE_DAI).toString());
    expect(premiumPlan(snapshot).args[1]).toBe(snapshot.premiumRequired);
  });

  it('binds the full filing payload with a real digest', () => {
    const base = { title: 'A grievance title longer than thirty-two bytes before its actual details', narrative: 'Original narrative', url: 'https://evidence.example/original', evidenceHash: `0x${'11'.repeat(32)}` };
    const original = filingCommitment(base);
    expect(filingCommitment({ ...base, narrative: 'Changed narrative' })).not.toBe(original);
    expect(filingCommitment({ ...base, url: 'https://evidence.example/changed' })).not.toBe(original);
    expect(filingCommitment({ ...base, evidenceHash: `0x${'22'.repeat(32)}` })).not.toBe(original);
    expect(filingCommitment({ evidenceHash: base.evidenceHash, url: base.url, narrative: base.narrative, title: base.title })).toBe(original);
  });

});
