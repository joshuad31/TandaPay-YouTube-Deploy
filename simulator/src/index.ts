import { normalizeTopology, previewCommunity, runScenario, toAmount } from './engine';
import type { CommunityConfig, PeriodSpec, Scenario, SimulationResult } from './engine';
export * from './engine';

const F16 = [5, 5, 6], F20 = [5, 5, 5, 5], F22 = [6, 4, 4, 4, 4];

export const historicalPresets: Record<string, Scenario> = {
  T03: {
    name: 'T03 — explicit and silent finalization', config: { memberCount: 16, cr: '1600', subgroupSizes: F16 }, initialMonth: '2027-03',
    periods: [{ sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [1] }], explicitFinalizations: [1, 2, 3, 4, 5, 6, 7, 8] }],
  },
  T05: {
    name: 'T05 — pay then defect', config: { memberCount: 16, cr: '1600', subgroupSizes: F16 }, initialMonth: '2027-03', initialNextFunded: true,
    periods: [{ sourceMonth: '2027-03', skipNextPayments: true, claims: [{ claimId: 'C1', claimantIds: [1] }], defects: [4] }],
  },
  T06: {
    name: 'T06 — four-subgroup below-four fork', config: { memberCount: 20, cr: '2000', subgroupSizes: F20 }, initialMonth: '2027-02', initialFunded: false,
    periods: [{ sourceMonth: '2027-03', firstCoveredPeriod: true, quoteMemberCount: 19, nonpayments: [6, 7] }],
  },
  T08: {
    name: 'T08 — 22-member collision', config: { memberCount: 22, cr: '2200', subgroupSizes: F22, secretaryMemberId: 7 }, initialMonth: '2027-03',
    periods: [{ sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [7] }], defects: [1, 2, 3] }],
  },
  T10: {
    name: 'T10 — savings exhaustion and termination', config: { memberCount: 16, cr: '1600', subgroupSizes: [6, 5, 5] }, initialMonth: '2027-03', initialNextFunded: true,
    initialSavings: { 1: '5', 2: '0', 3: '2', 4: '0', 5: '0', 6: '120', 7: '1', 8: '0', 9: '0', 10: '0', 11: '0', 12: '0', 13: '0', 14: '0', 15: '0', 16: '0' },
    periods: [{ sourceMonth: '2027-03', skipNextPayments: true, claims: [{ claimId: 'C1', claimantIds: [1] }], defects: [6] }], resolveEmergencies: true,
  },
  T11: {
    name: 'T11 — multiple claims, one CR', config: { memberCount: 16, cr: '1001', subgroupSizes: F16 }, initialMonth: '2027-03',
    periods: [{ sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [1, 2] }, { claimId: 'C2', claimantIds: [2, 3] }] }],
  },
  T12: {
    name: 'T12 — long fracture and recovery', config: { memberCount: 16, cr: '1600', subgroupSizes: F16 }, initialMonth: '2027-03',
    periods: [
      { sourceMonth: '2027-03', claims: [{ claimId: 'C1', claimantIds: [1] }], defects: [5, 6] },
      { sourceMonth: '2027-04' },
      { sourceMonth: '2027-05', exits: [{ memberId: 16, kind: 'QUIT' }] },
      { sourceMonth: '2027-06' },
      { sourceMonth: '2027-07' },
      { sourceMonth: '2027-08' },
    ],
  },
  T13: {
    name: 'T13 — graceful exit after final debits', config: { memberCount: 16, cr: '1600', subgroupSizes: F16 }, initialMonth: '2027-03',
    periods: [{ sourceMonth: '2027-03', exits: [{ memberId: 16, kind: 'GRACEFUL' }] }, { sourceMonth: '2027-04' }],
  },
};

export function runPreset(id: string): SimulationResult {
  const preset = historicalPresets[id];
  if (!preset) throw new Error(`Unknown preset ${id}`);
  return runScenario(preset);
}

export interface SweepOptions { memberCount: number; cr: string; subgroupSizes?: number[]; startPercent?: number; endPercent?: number; stepPercent?: number; timeZone?: string }
export interface SweepRow {
  requestedPercent: number; actualPercent: number; defectorCount: number; coveredDenominator: number;
  fractured: boolean; terminated: boolean; terminationReason?: string; claimResidual: string; nextResidual: string;
  totalSavingsDebit: string; secretaryInjection: string; result: SimulationResult;
}
export interface SweepReport {
  config: CommunityConfig; preview: ReturnType<typeof previewCommunity>; rows: SweepRow[];
  collapseThresholdPercent?: number; firstFracturePercent?: number; methodology: string;
}

/** Spread conscientious defectors across larger subgroups first, in canonical ID order. */
function defectorIds(sizes: number[], count: number): number[] {
  const capacities = sizes.map((size) => Math.max(0, size - 4));
  const offsets = sizes.map((_, i) => sizes.slice(0, i).reduce((a, b) => a + b, 0));
  const chosen: number[] = [], groups = sizes.map((_, i) => i).sort((a, b) => capacities[b] - capacities[a] || a - b);
  while (chosen.length < count) {
    let progressed = false;
    for (const group of groups) {
      const used = chosen.filter((id) => id > offsets[group] && id <= offsets[group] + sizes[group]).length;
      if (used < capacities[group]) { chosen.push(offsets[group] + used + 1); progressed = true; if (chosen.length === count) break; }
    }
    if (!progressed) {
      for (let id = 1; id <= sizes.reduce((a, b) => a + b, 0) && chosen.length < count; id++) if (!chosen.includes(id)) chosen.push(id);
      break;
    }
  }
  return chosen.sort((a, b) => a - b);
}

export function sweepConscientiousDefection(options: SweepOptions): SweepReport {
  const sizes = normalizeTopology(options.memberCount, options.subgroupSizes);
  const start = options.startPercent ?? 0, end = options.endPercent ?? 40, step = options.stepPercent ?? 1;
  if (start < 0 || end > 100 || step <= 0 || start > end) throw new Error('Invalid sweep range');
  const rows: SweepRow[] = [];
  for (let percent = start; percent <= end; percent += step) {
    const count = Math.min(options.memberCount, Math.round(options.memberCount * percent / 100));
    const defects = defectorIds(sizes, count);
    const claimant = [...Array(options.memberCount)].map((_, i) => i + 1).find((id) => !defects.includes(id)) ?? 1;
    const config: CommunityConfig = { memberCount: options.memberCount, cr: options.cr, subgroupSizes: sizes, timeZone: options.timeZone, secretaryMemberId: [...Array(options.memberCount)].map((_, i) => options.memberCount - i).find((id) => !defects.includes(id)) ?? 1 };
    const spec: PeriodSpec = { sourceMonth: '2027-03', skipNextPayments: true, claims: [{ claimId: 'C1', claimantIds: [claimant] }], defects };
    const result = runScenario({ name: `sweep:${percent}%`, config, initialMonth: '2027-03', initialNextFunded: true, periods: [spec], resolveEmergencies: true });
    const claimResidual = result.shortfalls.filter((s) => s.escrowId === '2027-03').reduce((n, s) => n + BigInt(s.residual), 0n);
    const nextResidual = result.shortfalls.filter((s) => s.escrowId === '2027-04').reduce((n, s) => n + BigInt(s.residual), 0n);
    rows.push({ requestedPercent: percent, actualPercent: count * 100 / options.memberCount, defectorCount: defects.length, coveredDenominator: options.memberCount, fractured: result.fractured, terminated: result.baseState === 'TERMINATED', terminationReason: result.termination?.reason, claimResidual: claimResidual.toString(), nextResidual: nextResidual.toString(), totalSavingsDebit: result.shortfalls.flatMap((s) => s.allocations).reduce((n, a) => n + BigInt(a.amount), 0n).toString(), secretaryInjection: result.ledger.filter((e) => e.action === 'A16').reduce((n, e) => n + BigInt(e.amount), 0n).toString(), result });
  }
  return {
    config: { memberCount: options.memberCount, cr: options.cr, subgroupSizes: sizes },
    preview: previewCommunity({ memberCount: options.memberCount, cr: options.cr, subgroupSizes: sizes }), rows,
    collapseThresholdPercent: rows.find((r) => r.terminated)?.requestedPercent,
    firstFracturePercent: rows.find((r) => r.fractured)?.requestedPercent,
    methodology: 'One funded claim period plus one funded next escrow; full savings; no secretary injection; canonical round-robin defections; emergency deadlines resolved.',
  };
}

export function multiPeriodScenario(config: CommunityConfig, months: string[]): Scenario {
  return { name: 'custom', config, initialMonth: months[0], periods: months.map((month) => ({ sourceMonth: month })) };
}
