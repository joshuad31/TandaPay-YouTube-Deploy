import { describe, expect, it } from 'vitest';
import { Simulator, historicalPresets, normalizeTopology, periodCalendar, previewCommunity, runPreset, runScenario, sweepConscientiousDefection } from '../../simulator/src';
import type { Scenario } from '../../simulator/src';

const conserved = (r: ReturnType<typeof runPreset>) => {
  expect(r.conservation.every((c) => c.valid)).toBe(true);
  expect(BigInt(r.totals.F)).toBe(BigInt(r.totals.O) + BigInt(r.totals.B));
  expect(BigInt(r.totals.B)).toBe(BigInt(r.totals.U) + BigInt(r.totals.S) + BigInt(r.totals.Q) + BigInt(r.totals.L) + BigInt(r.totals.X));
};

describe('configuration, integer quotes, and calendar', () => {
  it('requires at least 12 members and valid 4..7 topology', () => {
    expect(() => normalizeTopology(11)).toThrow(/>= 12/);
    expect(() => normalizeTopology(12, [4, 4, 3])).toThrow();
    expect(normalizeTopology(12)).toEqual([4, 4, 4]);
    expect(normalizeTopology(22, [7, 7, 4, 4])).toEqual([7, 7, 4, 4]);
  });
  it('rounds required premiums and savings up without floating point', () => {
    const p = previewCommunity({ memberCount: 16, cr: '1001' });
    expect(p.originalPremium).toBe('63');
    expect(p.savingsTarget).toBe('76');
    expect(p.founderFirstInitPayment).toBe('70');
    expect(p.founderSecondPayment).toBe('69');
  });
  it('uses local calendar boundaries including the 73-hour November Stage 3', () => {
    const november = periodCalendar('2026-10');
    expect(november.stage3Close - november.stage3Start).toBe(73 * 3600); // CDT -> CST
    const may = periodCalendar('2027-05');
    expect(may.stage3Close - may.stage3Start).toBe(72 * 3600);
  });
});

describe('T08 collision and deterministic allocation', () => {
  it('pushes D1, D2, D3 exactly 320 each and allocates nothing during A13', () => {
    const r = runPreset('T08');
    const pushes = r.events.filter((e) => e.type === 'MemberDefected');
    expect(pushes.map((e) => e.amount)).toEqual(['320', '320', '320']);
    const firstDebit = r.events.findIndex((e) => e.type === 'SavingsDebited');
    expect(firstDebit).toBeGreaterThan(r.events.findIndex((e) => e.type === 'MemberDefected' && e.memberId === 3));
    expect(r.events.filter((e) => e.type === 'SavingsDebited').every((e) => e.action === 'A15')).toBe(true);
    expect(r.fractured).toBe(true);
    expect(r.events.find((e) => e.type === 'FractureEntered')?.data).toMatchObject({ defectorCount: 3, denominator: 22, comparator: '>=12%' });
    conserved(r);
  });
  it('cures claim first, then next, with subgroup tiers before pooled remainder', () => {
    const r = runPreset('T08');
    const claimDebits = r.events.filter((e) => e.type === 'SavingsDebited' && e.periodId === '2027-03');
    const nextDebits = r.events.filter((e) => e.type === 'SavingsDebited' && e.periodId === '2027-04');
    expect(claimDebits.map((e) => e.memberId)).toEqual([4, 5, 6]);
    expect(nextDebits[0].memberId).toBe(7);
    expect(r.events.indexOf(claimDebits.at(-1)!)).toBeLessThan(r.events.indexOf(nextDebits[0]));
    expect(r.members.slice(3, 6).map((m) => m.savings)).toEqual(['20', '20', '20']);
    expect(r.members.slice(6, 14).map((m) => m.savings)).toEqual(Array(8).fill('82'));
    expect(r.members.slice(14, 22).map((m) => m.savings)).toEqual(Array(8).fill('83'));
    expect(r.totals).toMatchObject({ U: '2200', S: '1380', Q: '300', L: '0', O: '3160' });
  });
  it('is independent of defect input order', () => {
    const base = structuredClone(runPreset('T08'));
    const scenario: Scenario = {
      name: 'T08 — 22-member collision', config: { memberCount: 22, cr: '2200', subgroupSizes: [6, 4, 4, 4, 4], secretaryMemberId: 7 }, initialMonth: '2027-03',
      periods: [{ sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [7] }], defects: [3, 1, 2] }],
    };
    expect(runScenario(scenario)).toEqual(base);
  });
  it('uses the covered snapshot, not remaining members, as fracture denominator', () => {
    const r = runPreset('T08');
    expect(r.periods.find((p) => p.id === '2027-03')?.covered).toHaveLength(22);
    expect(r.periods.find((p) => p.id === '2027-03')?.defects).toHaveLength(3);
    const two = runScenario({ name: 'two', config: { memberCount: 22, cr: '2200', subgroupSizes: [6, 4, 4, 4, 4], secretaryMemberId: 7 }, initialMonth: '2027-03', periods: [{ sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [7] }], defects: [1, 2] }] });
    expect(two.fractured).toBe(false); // 2/22 = 9.09%
  });
});

describe('T06, two checks, and no protocol-created shortfall', () => {
  it('keeps three valid subgroups in the four-subgroup T06 fixture', () => {
    const r = runPreset('T06');
    expect(r.baseState).toBe('DEFAULT');
    expect(r.periods.find((p) => p.id === '2027-03')?.validSubgroups).toHaveLength(3);
    expect(r.periods.find((p) => p.id === '2027-03')?.paidInvalid).toEqual([8, 9, 10]);
    expect(r.members.slice(0, 5).map((m) => m.savings)).toEqual(Array(5).fill('92'));
    expect(r.members.slice(10, 20).map((m) => m.savings)).toEqual(Array(10).fill('93'));
    expect(r.refunds.filter((x) => x.kind === 'PAID_INVALID').reduce((n, x) => n + BigInt(x.amount), 0n)).toBe(318n);
    conserved(r);
  });
  it('A14 checks next only; A15 checks claim first and both escrows', () => {
    const r = runPreset('T08');
    expect(r.events.filter((e) => e.type === 'PremiumWindowClosed')).toHaveLength(1);
    expect(r.events.filter((e) => e.type === 'Stage3Closed')).toHaveLength(1);
    expect(r.events.filter((e) => e.type === 'SavingsDebited').every((e) => e.action === 'A15')).toBe(true);
    const t06 = runPreset('T06');
    expect(t06.shortfalls.every((s) => s.escrowId === '2027-03')).toBe(true);
    expect(t06.events.filter((e) => e.type === 'SavingsDebited').every((e) => e.action === 'A14')).toBe(true);
  });
  it('ceil premiums leave excess, never a rounding shortfall or termination', () => {
    const scenario: Scenario = { name: 'ceil', config: { memberCount: 16, cr: '1001', subgroupSizes: [5, 5, 6] }, initialMonth: '2027-03', periods: [{ sourceMonth: '2027-03' }, { sourceMonth: '2027-04' }] };
    const r = runScenario(scenario);
    expect(r.baseState).toBe('DEFAULT');
    expect(r.shortfalls).toHaveLength(0);
    expect(r.periods.find((p) => p.id === '2027-04')?.originalContributions).toEqual(Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, '63'])));
    expect(r.refunds.reduce((n, x) => n + BigInt(x.amount), 0n)).toBe(2016n);
    conserved(r);
  });
  it('runs every old-subgroup tier before any community-wide remainder', () => {
    const savings: Record<number, string> = {};
    for (let id = 1; id <= 16; id++) savings[id] = '20';
    const r = runScenario({ name: 'tiers', config: { memberCount: 16, cr: '1600', subgroupSizes: [5, 5, 6], secretaryMemberId: 16 }, initialMonth: '2027-03', initialNextFunded: true, initialSavings: savings, periods: [{ sourceMonth: '2027-03', skipNextPayments: true, claims: [{ claimId: 'C1', claimantIds: [16] }], defects: [1, 6] }] });
    const debits = r.events.filter((e) => e.type === 'SavingsDebited' && e.periodId === '2027-03');
    const firstCommunity = debits.findIndex((e) => e.data.tier === 'COMMUNITY');
    expect(firstCommunity).toBeGreaterThan(-1);
    expect(debits.slice(0, firstCommunity).every((e) => e.data.tier === 'OLD_SUBGROUP')).toBe(true);
    expect(debits.slice(firstCommunity).every((e) => e.data.tier === 'COMMUNITY')).toBe(true);
    conserved(r);
  });
});

describe('claims, silence, refunds, and exits', () => {
  it('silence finalizes all covered nondefectors with no abstention', () => {
    const r = runPreset('T03');
    const march = r.periods.find((p) => p.id === '2027-03')!;
    expect(march.finalized).toHaveLength(16);
    expect(r.events.filter((e) => e.type === 'ClaimFinalized' && e.data.explicit)).toHaveLength(8);
    expect(r.events.filter((e) => e.type === 'ClaimFinalized' && !e.data.explicit)).toHaveLength(8);
    expect(r.totals.O).toBe('1600');
    conserved(r);
  });
  it('splits one CR across unique claimants, including overlap between claims', () => {
    const r = runPreset('T11');
    const paid = r.events.filter((e) => e.type === 'ClaimPaid');
    expect(paid.map((e) => [e.memberId, e.amount])).toEqual([[1, '334'], [2, '334'], [3, '333']]);
    expect(r.totals.O).toBe('1001');
    expect(r.refunds.reduce((n, x) => n + BigInt(x.amount), 0n)).toBe(7n);
    conserved(r);
  });
  it('holds graceful-exit money until final debits, then releases savings and queue', () => {
    const r = runPreset('T13');
    const declared = r.events.findIndex((e) => e.type === 'GracefulExitDeclared');
    const effective = r.events.findIndex((e) => e.type === 'GracefulExitEffective');
    expect(effective).toBeGreaterThan(declared);
    const savingsRefund = r.events.find((e) => e.type === 'RefundCredited' && e.memberId === 16 && e.data.class === 'SAVINGS_EXIT')!;
    const lastDebit = r.events.map((e) => e.type === 'SavingsDebited').lastIndexOf(true);
    expect(savingsRefund.effectiveAt).toBe(r.events[effective].effectiveAt);
    expect(r.events.indexOf(savingsRefund)).toBeGreaterThan(lastDebit);
    expect(r.members.find((m) => m.id === 16)?.status).toBe('GRACEFUL_EXIT');
    expect(r.refunds.filter((x) => x.memberId === 16).map((x) => x.amount)).toEqual(['100', '120']);
    expect(r.refunds.filter((x) => x.memberId === 16).every((x) => x.status === 'AVAILABLE')).toBe(true);
    conserved(r);
  });
  it('queues fracture refunds to N-3 and flushes after three stable periods', () => {
    const r = runPreset('T12');
    expect(r.fractured).toBe(false);
    expect(r.stableCount).toBe(3);
    expect(r.refunds.every((x) => x.status === 'AVAILABLE')).toBe(true);
    expect(r.events.some((e) => e.type === 'FractureRecovered')).toBe(true);
    const april = r.refunds.find((x) => x.sourcePeriodId === '2027-04');
    expect(april?.eligibleAt).toBe(periodCalendar('2027-07').stage1Close);
    conserved(r);
  });
});

describe('emergencies, termination, stranded tokens, and sweep', () => {
  it('leaves a secretary residual and preserves only finalized terminal entitlement', () => {
    const r = runPreset('T10');
    expect(r.baseState).toBe('TERMINATED');
    expect(r.shortfalls.some((s) => s.escrowId === '2027-03' && s.residual === '92')).toBe(true);
    expect(r.termination?.reason).toBe('PREMIUM_FREEZE_EXPIRED');
    const terminal = r.events.filter((e) => e.type === 'ClaimPaid' && e.data.terminationEntitlement);
    expect(terminal.reduce((n, e) => n + BigInt(e.amount!), 0n)).toBe(1508n);
    expect(r.totals).toMatchObject({ U: '0', S: '0', L: '0', Q: '1500', O: '1828' });
    conserved(r);
  });
  it('terminates immediately when fewer than three subgroups remain at A14', () => {
    const r = runScenario({ name: 'structure', config: { memberCount: 12, cr: '1200', subgroupSizes: [4, 4, 4] }, initialMonth: '2027-02', initialFunded: false, periods: [{ sourceMonth: '2027-03', firstCoveredPeriod: true, nonpayments: [1] }] });
    expect(r.baseState).toBe('TERMINATED');
    expect(r.termination?.reason).toBe('FEWER_THAN_THREE_SUBGROUPS');
    expect(r.events.some((e) => e.type === 'Stage3Closed')).toBe(false);
    conserved(r);
  });
  it('never uses stranded X for a cure, refund, claim, or termination', () => {
    const sim = new Simulator({ memberCount: 12, cr: '1200', subgroupSizes: [4, 4, 4] }, '2027-03');
    sim.strandTokens(999n, 1);
    sim.runPeriod({ sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [12] }], defects: [1] });
    const r = sim.toResult('stranded');
    expect(r.totals.X).toBe('999');
    expect(r.totals.U).toBe('0');
    expect(r.events.some((e) => e.action === 'A16')).toBe(false);
    sim.advanceTo(periodCalendar('2027-04').stage3Close + 72 * 3600 + 1);
    expect(sim.toResult('stranded-terminal').totals.X).toBe('999');
    conserved(r);
  });
  it('sweeps 0..40%, reports actual covered-denominator percentages and a threshold', () => {
    const report = sweepConscientiousDefection({ memberCount: 22, cr: '2200', subgroupSizes: [6, 5, 5, 6] });
    expect(report.rows).toHaveLength(41);
    expect(report.firstFracturePercent).toBe(12);
    expect(report.collapseThresholdPercent).toBe(39);
    expect(report.rows.find((r) => r.requestedPercent === 18)?.actualPercent).toBeCloseTo(18.1818);
    expect(report.rows.filter((r) => r.terminated).every((r) => r.terminationReason === 'PREMIUM_FREEZE_EXPIRED')).toBe(true);
    for (const row of report.rows) conserved(row.result);
  });
  it('previews per-member founder and first-covered costs from user size and CR', () => {
    const p = previewCommunity({ memberCount: 22, cr: '2200' });
    expect(p.originalPremium).toBe('100');
    expect(p.savingsTarget).toBe('120');
    expect(p.founderFirstInitPayment).toBe('110');
    expect(p.firstCoveredRequiredPayment).toBe('220');
    expect(p.founderSecondPayment).toBe('110');
  });
  it('keeps arithmetic exact beyond Number.MAX_SAFE_INTEGER', () => {
    const p = previewCommunity({ memberCount: 16, cr: '900719925474099312345' });
    expect(BigInt(p.originalPremium) * 16n >= BigInt(p.cr)).toBe(true);
    expect(BigInt(p.originalPremium) * 16n - BigInt(p.cr) < 16n).toBe(true);
  });
  it('refunds underpayment in full and gives no coverage', () => {
    const payments = Array.from({ length: 16 }, (_, i) => ({ memberId: i + 1, amount: i === 0 ? '99' : undefined }));
    const r = runScenario({ name: 'underpay', config: { memberCount: 16, cr: '1600', subgroupSizes: [5, 5, 6] }, initialMonth: '2027-02', initialFunded: false, periods: [{ sourceMonth: '2027-03', firstCoveredPeriod: true, payments }] });
    expect(r.refunds.find((x) => x.kind === 'UNDERPAYMENT')?.amount).toBe('99');
    expect(r.periods.find((p) => p.id === '2027-03')?.covered).not.toContain(1);
    expect(r.members[0].status).toBe('UNPAID_INVALID');
    conserved(r);
  });
  it('injects claim first, then next, and avoids termination when both residuals are cured', () => {
    const scenario = structuredClone(historicalPresets.T10);
    scenario.name = 'T10-injected';
    scenario.periods[0].injections = { after: 'A15', claim: '92', next: '100' };
    scenario.resolveEmergencies = false;
    const r = runScenario(scenario);
    expect(r.baseState).toBe('DEFAULT');
    expect(r.shortfalls.every((s) => s.status === 'CURED')).toBe(true);
    expect(r.events.filter((e) => e.type === 'SecretaryInjected').map((e) => e.amount)).toEqual(['92', '100']);
    expect(r.totals.O).toBe('1920'); // 320 immediate defector push + 1600 claim
    conserved(r);
  });
});
