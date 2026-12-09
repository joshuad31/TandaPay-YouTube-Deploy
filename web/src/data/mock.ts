import type { CommunitySnapshot, Member, PublicEvent } from '../types';
import { ADVOCATE_ADDRESS, MOCK_ADDRESS, SECRETARY_ADDRESS } from '../lib/format';

const now = Date.now();
// Existing demo values were human-denominated six-decimal strings. Convert them
// explicitly to the approved 18-decimal raw-unit profile without using Number.
const DAI_SCALE = 10n ** 12n;
const dai = (oldSixDecimalRaw: string) => (BigInt(oldSixDecimalRaw) * DAI_SCALE).toString();
const iso = (days: number, hours = 0) => new Date(now + days * 86400000 + hours * 3600000).toISOString();
const hash = (n: number) => `0x${n.toString(16).padStart(64, '0')}`;
const period = new Date();
const month = period.toLocaleString('en-US', { month: 'long', year: 'numeric' });
const periodId = period.getUTCFullYear() * 100 + period.getUTCMonth() + 1;

const rows: [number, `0x${string}`, string, number, Member['status'], boolean, boolean, string, string, string][] = [
  [1, MOCK_ADDRESS, 'You', 1, 'ACTIVE', true, true, '240000000', '0', 'Member'],
  [2, SECRETARY_ADDRESS, 'Maya Chen', 1, 'ACTIVE', true, true, '98000000', '0', 'Secretary'],
  [3, ADVOCATE_ADDRESS, 'Andre Brooks', 1, 'ACTIVE', true, true, '120000000', '0', 'Advocate · Leader'],
  [4, '0x1111111111111111111111111111111111111111', 'Priya Shah', 1, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [5, '0x2222222222222222222222222222222222222222', 'Noah Williams', 2, 'ACTIVE', true, true, '115000000', '0', 'Leader'],
  [6, '0x3333333333333333333333333333333333333333', 'Sofia Garcia', 2, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [7, '0x4444444444444444444444444444444444444444', 'Elias Johnson', 2, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [8, '0x5555555555555555555555555555555555555555', 'Hana Kim', 2, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [9, '0x6666666666666666666666666666666666666666', 'Theo Martin', 3, 'ACTIVE', true, true, '120000000', '0', 'Leader'],
  [10, '0x7777777777777777777777777777777777777777', 'Amara Okafor', 3, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [11, '0x8888888888888888888888888888888888888888', 'Lucas Silva', 3, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [12, '0x9999999999999999999999999999999999999999', 'Mei Tanaka', 3, 'ACTIVE', true, true, '120000000', '0', 'Member'],
  [13, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'Jordan Lee', 1, 'INVITED', false, false, '0', '0', 'Invited'],
  [14, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'Sam Rivera', 0, 'PAID_INVALID', false, true, '85000000', '25000000', 'Regrouping'],
];
const people: Member[] = rows.map(([id, address, name, subgroupId, status, covered, pledge, savings, refunds, role]) =>
  ({ id, address, name, subgroupId, status, covered, pledge, savings: dai(savings), refunds: dai(refunds), role }));

const events: PublicEvent[] = [
  { id: 'ev-19', name: 'ClaimFiled', block: 29418220, timestamp: iso(-2, -3), txHash: hash(9101), details: 'Claim #104 · Evidence version 2 committed', category: 'CLAIM' },
  { id: 'ev-18', name: 'PremiumPaid', block: 29418104, timestamp: iso(-3, -5), txHash: hash(9102), details: 'Maya Chen paid 100.000000000000000000 tDAI', category: 'PREMIUM' },
  { id: 'ev-17', name: 'SecretaryInjected', block: 29417881, timestamp: iso(-8), txHash: hash(9103), details: '12.500000000000000000 tDAI gift to claim escrow', category: 'PREMIUM' },
  { id: 'ev-16', name: 'Stage2BOpened', block: 29416000, timestamp: iso(-12), txHash: hash(9104), details: 'Whitelist frozen; community evaluation opened', category: 'TIME' },
  { id: 'ev-15', name: 'ClaimWhitelisted', block: 29415942, timestamp: iso(-12, -1), txHash: hash(9105), details: 'Claim #103 whitelisted · two claimants', category: 'CLAIM' },
  { id: 'ev-14', name: 'TimeSynchronized', block: 29415940, timestamp: iso(-12, -1), txHash: hash(9106), details: 'T-S2B and T-S2A materialized', category: 'TIME' },
];


export function createMockSnapshot(): CommunitySnapshot {
  const next = iso(9);
  return {
    version: `${Date.now()}-${Math.random()}`,
    mode: 'mock', chainId: 8453, chainName: 'Base',
    communityAddress: '0x1234567890123456789012345678901234567890',
    tokenAddress: '0x0000000000000000000000000000000000000001',
    tokenSymbol: 'tDAI', decimals: 18, communityName: 'Common Ground',
    explorerUrl: 'https://basescan.org', corpusUrl: 'https://notebooklm.google.com/', evidenceBaseUrl: '',
    timeZone: 'America/Chicago', baseState: 'DEFAULT', overlay: 'NONE', stage: 'STAGE_2B',
    stageLabel: 'Stage 2B · Community evaluation', periodId, periodName: month,
    nextDeadline: { label: 'Stage 3 opens', at: next, kind: 'FINALIZE', description: 'One member/period decision across all frozen claims. Silence finalizes.' },
    deadlines: [
      { label: 'Whitelist closes', at: iso(-10), kind: 'PREMIUM', description: 'Stage 2A has closed; whitelisted sets are frozen.' },
      { label: 'Stage 3 opens', at: next, kind: 'FINALIZE', description: 'Finalize every frozen claim or defect once for this period.' },
      { label: 'Regroup request-by', at: iso(5), kind: 'REORG', description: 'Provisional RD-2 request-by date. Reorg deadline shown before exits.' },
      { label: 'Premium window opens', at: iso(23), kind: 'PREMIUM', description: 'Next month premium window begins in the community time zone.' },
    ],
    lastMaterializedAt: iso(-1, -2), effectiveTime: new Date().toISOString(), pendingMaterialization: false,
    dueTransitions: [], reorgDeadline: iso(5), charterHash: hash(42),
    cr: dai('2400000000'), basePremium: dai('200000000'), originalPremium: dai('200000000'), savingsTarget: dai('240000000'),
    memberCount: 12, maxMembers: 70, maxSubgroups: 17, validSubgroupCount: 3, subgroupCount: 4, calendarMonthsRemaining: 18, currentMemberId: 1, memberAddress: MOCK_ADDRESS,
    currentPeriodId: periodId, lastMonthPeriodId: periodId, nextPeriodId: periodId + 1,
    membershipAtCRSet: 12, stablePeriodCount: 0, memberNonce: 0, coveredDenominator: 12,
    pendingCRChangeId: 0, pendingHandoverId: 0, pendingEmergencyId: 0,
    memberStatus: 'ACTIVE', covered: true, pledge: true, subgroupId: 1,
    savings: dai('240000000'), premiumRequired: dai('200000000'), premiumBase: dai('200000000'), premiumSavings: '0',
    premiumObligationPeriodId: periodId + 1, premiumObligationKind: 'ORDINARY', premiumObligationDeadline: iso(32), premiumWindowOpen: false,
    premiumPaid: false, allowance: dai('500000000'), refundCredit: '0', refundSweep: { cursor: 1, due: false, active: false },
    secretary: people[1], advocate: people[2], successors: [people[4], people[8], people[5]],
    members: people,
    subgroups: [
      { id: 1, name: 'North Circle', leaderMemberId: 3, memberIds: [1,2,3,4], paidCount: 4, valid: true, effectivePeriodId: periodId },
      { id: 2, name: 'River Circle', leaderMemberId: 5, memberIds: [5,6,7,8], paidCount: 4, valid: true, effectivePeriodId: periodId },
      { id: 3, name: 'Harbor Circle', leaderMemberId: 9, memberIds: [9,10,11,12], paidCount: 4, valid: true, effectivePeriodId: periodId },
      { id: 4, name: 'New Circle', leaderMemberId: 5, memberIds: [], paidCount: 0, valid: false, effectivePeriodId: periodId + 1 },
    ],
    claims: [], refunds: [], shortfalls: [], events,
    injectionAllTime: dai('42500000'), injectionThisPeriod: dai('12500000'), communityFunds: dai('2860000000'),
    chainVerified: true, codeVerified: true, tokenVerified: true, warnings: [], canInitialize: false,
    bootstrap: { digest: `0x${'0'.repeat(64)}`, phase: 'ACTIVATED', nextPage: 0, totalPages: 0, foundersLoaded: 0, subgroupsLoaded: 0, successorsLoaded: 0, calendarMonthsLoaded: 0 },
  };
}


export const mockClaims: CommunitySnapshot['claims'] = [
  {
    id: 104, incidentPeriodId: periodId, fundingPeriodId: periodId, incidentAt: iso(-2, -3), filedAt: iso(-1), filerMemberId: 6, title: 'Wrongful strike after policy change',
    summary: 'A creator received a strike after applying YouTube’s published reusable-content policy. The claimant supplied the notice, appeal correspondence, and a comparison case. The community is asked whether the platform acted against its own rules.',
    claimantIds: [6], status: 'FILED', evidenceHash: hash(1041), evidenceVersion: 1, currentEvidenceHash: hash(1042), currentEvidenceVersion: 2, currentFilingHash: hash(1043),
    revisions: [{ version: 1, evidenceHash: hash(1041), filingHash: hash(1043), amendedBy: '0x0000000000000000000000000000000000001006', amendedAt: iso(-1) }, { version: 2, evidenceHash: hash(1042), filingHash: hash(1044), amendedBy: '0x0000000000000000000000000000000000001006', amendedAt: iso(-1, 1) }],
    evidenceUrls: [
      { label: 'Strike notice · redacted', url: 'https://example.org/evidence/strike-notice' },
      { label: 'Appeal correspondence · encrypted', url: '', encrypted: true },
      { label: 'Comparable enforcement case', url: 'https://example.org/evidence/comparison' },
    ],
    award: dai('1200000000'), funded: dai('1080000000'), finalizedBy: [], defectedBy: [], corpusQuery: 'reusable content strike appeal',
  },
  {
    id: 103, incidentPeriodId: periodId, fundingPeriodId: periodId, incidentAt: iso(-14), filedAt: iso(-13), whitelistedAt: iso(-12), filerMemberId: 7, title: 'Demonetization without rule citation',
    summary: 'Two creators allege inconsistent demonetization with no cited rule. The frozen set shares one period CR equally between the unique claimants.',
    claimantIds: [7, 8], status: 'WHITELISTED', evidenceHash: hash(1031), evidenceVersion: 1, currentEvidenceHash: hash(1031), currentEvidenceVersion: 1, currentFilingHash: hash(1032), frozenEvidenceHash: hash(1031), frozenEvidenceVersion: 1, frozenFilingHash: hash(1032),
    revisions: [{ version: 1, evidenceHash: hash(1031), filingHash: hash(1032), amendedBy: '0x0000000000000000000000000000000000001007', amendedAt: iso(-13) }],
    evidenceUrls: [{ label: 'Revenue analytics · encrypted', url: '', encrypted: true }, { label: 'Platform notice', url: 'https://example.org/evidence/notice' }],
    award: dai('1200000000'), funded: dai('1200000000'), finalizedBy: [1, 2, 3], defectedBy: [], corpusQuery: 'demonetization inconsistent enforcement',
  },
  {
    id: 102, incidentPeriodId: periodId - 1, fundingPeriodId: periodId, incidentAt: iso(-40), filedAt: iso(-39), whitelistedAt: iso(-38), filerMemberId: 10, title: 'Video removal after successful appeal',
    summary: 'The community found the grievance real and financially backed its conclusion. The record remains available for appeals, amplification, and documentation.',
    claimantIds: [10], status: 'PAID', evidenceHash: hash(1024), evidenceVersion: 3, currentEvidenceHash: hash(1024), currentEvidenceVersion: 3, currentFilingHash: hash(1025), frozenEvidenceHash: hash(1024), frozenEvidenceVersion: 3, frozenFilingHash: hash(1025),
    revisions: [{ version: 1, evidenceHash: hash(1022), filingHash: hash(1023), amendedBy: '0x000000000000000000000000000000000000100A', amendedAt: iso(-41) }, { version: 2, evidenceHash: hash(1024), filingHash: hash(1025), amendedBy: '0x000000000000000000000000000000000000100A', amendedAt: iso(-40) }, { version: 3, evidenceHash: hash(1024), filingHash: hash(1026), amendedBy: '0x000000000000000000000000000000000000100A', amendedAt: iso(-39) }],
    evidenceUrls: [{ label: 'Paid claim record', url: 'https://example.org/evidence/paid-record' }],
    award: dai('1200000000'), funded: dai('1200000000'), finalizedBy: [1,2,3,4,5,6,7,8,9,10,11,12], defectedBy: [],
  },
];

export const mockRefunds: CommunitySnapshot['refunds'] = [
  { id: 51, memberId: 1, sourcePeriod: 'Previous month', kind: 'No-claim refund', amount: dai('18500000'), availableAt: iso(-4), status: 'AVAILABLE' },
  { id: 50, memberId: 1, sourcePeriod: 'Two months ago', kind: 'Fracture queue', amount: dai('12000000'), availableAt: iso(29), status: 'QUEUED' },
  { id: 49, memberId: 1, sourcePeriod: 'Previous month', kind: 'Rounding surplus', amount: dai('1000000'), availableAt: iso(-4), status: 'AVAILABLE' },
];

export const mockShortfalls: CommunitySnapshot['shortfalls'] = [
  { id: 7, cause: 'PAID_INVALID', escrow: 'NEXT', amount: dai('50000000'), residual: dai('12500000'), deadline: iso(1, 8), status: 'OPEN', allocations: [{ memberId: 2, amount: dai('25000000') }, { memberId: 3, amount: dai('12500000') }] },
];
