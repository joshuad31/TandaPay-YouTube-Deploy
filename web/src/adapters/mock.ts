import type { Adapter, CommunitySnapshot, TransactionPlan, TxRecord } from '../types';
import { createMockSnapshot, mockClaims, mockRefunds, mockShortfalls } from '../data/mock';
import { MOCK_ADDRESS } from '../lib/format';
import { claimFundingPeriodForFiling } from '../lib/claims';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const txHash = () => `0x${crypto.getRandomValues(new Uint8Array(32)).reduce((s, b) => s + b.toString(16).padStart(2, '0'), '')}`;

export class MockAdapter implements Adapter {
  mode = 'mock' as const;
  private snapshot: CommunitySnapshot;
  private listeners = new Set<(s: CommunitySnapshot) => void>();

  constructor() {
    this.snapshot = createMockSnapshot();
    this.snapshot.claims = clone(mockClaims);
    this.snapshot.refunds = clone(mockRefunds);
    this.snapshot.shortfalls = clone(mockShortfalls);
    this.snapshot.refundCredit = '19500000';
    if (new URLSearchParams(window.location.search).get('mockStage') === 'stage3') {
      const opens = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const closes = new Date(Date.now() + 2 * 86400000).toISOString();
      this.snapshot.stage = 'STAGE_3';
      this.snapshot.stageLabel = 'Stage 3 · Finalize or defect';
      this.snapshot.nextDeadline = { label: 'Stage 3 closes', at: closes, kind: 'FINALIZE', description: 'One member/period decision across all frozen claims. Silence finalizes.' };
      this.snapshot.deadlines = [{ label: 'Stage 3 closes', at: closes, kind: 'FINALIZE', description: 'Finalize every frozen claim or defect once for this period.' }];
      this.snapshot.effectiveTime = opens;
      this.snapshot.claims.forEach(claim => { claim.status = 'WHITELISTED'; });
      this.snapshot.premiumPaid = false;
      this.snapshot.warnings = ['Interactive Stage 3 demo: no real transaction will be submitted.'];
    }
  }

  async connect() { return MOCK_ADDRESS; }
  async disconnect() { /* Mock sessions have no external authority. */ }
  async switchChain() { /* Mock chain identity is fixed to Base. */ }

  async getSnapshot() { return clone(this.snapshot); }
  async refresh() { return clone(this.snapshot); }

  subscribe(listener: (s: CommunitySnapshot) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private emit() { const snap = clone(this.snapshot); this.listeners.forEach(listener => listener(snap)); }

  async approve(plan: TransactionPlan) {
    this.snapshot.allowance = (BigInt(this.snapshot.allowance) + BigInt(plan.amount || '0')).toString();
    this.touch('ApprovalObserved', `${plan.label} · exact token allowance approved`);
    return txHash();
  }

  async execute(plan: TransactionPlan) {
    const s = this.snapshot;
    const id = plan.actionId;
    s.memberNonce += 1;
    if (id === 'A06') { s.premiumPaid = true; s.allowance = '0'; }
    if (id === 'A08') s.pledge = true;
    if (id === 'A10') {
      const args = plan.args;
      const claim = clone(mockClaims[0]);
      claim.id = Math.max(...s.claims.map(c => c.id), 100) + 1;
      const filing = args[0] as { incidentPeriodId: number; incidentAt: number; evidenceHash: string; evidenceVersion: number; filingHash: string };
      claim.incidentPeriodId = Number(filing.incidentPeriodId); claim.fundingPeriodId = claimFundingPeriodForFiling(s.stage, s.currentPeriodId); claim.incidentAt = new Date(Number(filing.incidentAt) * 1000).toISOString(); claim.filedAt = new Date().toISOString(); claim.filerMemberId = s.currentMemberId;
      claim.evidenceHash = String(filing.evidenceHash);
      claim.evidenceVersion = Number(filing.evidenceVersion); claim.currentEvidenceHash = String(filing.evidenceHash); claim.currentEvidenceVersion = Number(filing.evidenceVersion); claim.currentFilingHash = String(filing.filingHash);
      claim.revisions = [{ version: Number(filing.evidenceVersion), evidenceHash: String(filing.evidenceHash), filingHash: String(filing.filingHash), amendedBy: s.memberAddress, amendedAt: claim.filedAt }];
      claim.status = 'FILED'; claim.finalizedBy = []; claim.defectedBy = [];
      s.claims.unshift(claim);
    }
    if (id === 'A10-AMEND') {
      const claim = s.claims.find(c => c.id === Number(plan.args[0]));
      if (claim && claim.status === 'FILED') {
        const version = Number(plan.args[3]); const previous = claim.currentEvidenceVersion;
        claim.currentEvidenceVersion = version; claim.currentEvidenceHash = String(plan.args[2]); claim.currentFilingHash = String(plan.args[4]);
        claim.revisions.push({ version, evidenceHash: String(plan.args[2]), filingHash: String(plan.args[4]), amendedBy: s.memberAddress, amendedAt: new Date().toISOString() });
        claim.evidenceVersion = previous;
      }
    }
    if (id === 'A11') {
      const claim = s.claims.find(c => c.id === Number(plan.args[0]));
      if (claim) { claim.status = 'WHITELISTED'; claim.whitelistedAt = new Date().toISOString(); claim.frozenEvidenceVersion = Number(plan.args[1]); claim.frozenEvidenceHash = String(plan.args[2]); claim.frozenFilingHash = String(plan.args[3]); }
    }
    if (id === 'A12') {
      for (const claimId of plan.args[1] as number[]) {
        const claim = s.claims.find(c => c.id === Number(claimId));
        if (claim && !claim.finalizedBy.includes(s.currentMemberId)) claim.finalizedBy.push(s.currentMemberId);
      }
    }
    if (id === 'A13') {
      s.memberStatus = 'DEFECTOR'; s.covered = false;
      for (const claimId of plan.args[1] as number[]) {
        const claim = s.claims.find(c => c.id === Number(claimId));
        if (claim) claim.defectedBy.push(s.currentMemberId);
      }
    }
    if (id === 'A16') {
      const shortfall = s.shortfalls.find(item => item.id === Number(plan.args[0]));
      if (shortfall) { shortfall.residual = '0'; shortfall.status = 'CURED'; }
      s.injectionAllTime = (BigInt(s.injectionAllTime) + BigInt(plan.amount || '0')).toString();
      s.injectionThisPeriod = (BigInt(s.injectionThisPeriod) + BigInt(plan.amount || '0')).toString();
      s.overlay = 'NONE';
    }
    if (id === 'A19') {
      const ids = new Set((plan.args[0] as number[]).map(Number));
      s.refunds.filter(r => ids.has(r.id)).forEach(r => { r.status = 'PAID'; });
    }
    if (id === 'A20') {
      const incidentPeriodId = Number(plan.args[0]);
      s.claims.filter(c => c.fundingPeriodId === incidentPeriodId).forEach(c => { c.status = 'PAID'; });
    }
    if (id === 'A17' || id === 'A18') s.memberStatus = id === 'A17' ? 'EXITING' : 'QUIT';
    if (id === 'A21') s.pendingCRChange = { newCR: String(plan.args[0]), effectiveAt: new Date(Date.now() + 18 * 86400000).toISOString() };
    if (id === 'A01-BEGIN') { s.bootstrap.phase = 'LOADING'; s.bootstrap.digest = String(plan.args[1]); s.canInitialize = false; }
    if (id === 'A01-PAGES') { s.bootstrap.nextPage += (plan.args[1] as unknown[]).length; }
    if (id === 'A01-ACTIVATE') { s.bootstrap.phase = 'ACTIVATED'; s.baseState = 'INITIALIZED'; s.canInitialize = false; }
    if (id === 'A02') s.subgroups.push({ id: s.subgroups.length + 1, name: `Circle ${s.subgroups.length + 1}`, leaderMemberId: Number(plan.args[0]), memberIds: [], paidCount: 0, valid: false, effectivePeriodId: Number(plan.args[2]) });
    if (id === 'A27') {
      const member = s.members.find(m => m.id === s.currentMemberId);
      if (member) member.address = String(plan.args[1]) as typeof member.address;
    }
    if (id === 'A28') s.advocate = s.members.find(m => m.address.toLowerCase() === String(plan.args[0]).toLowerCase()) || s.advocate;
    if (id === 'A30' || id === 'A14' || id === 'A15') { s.pendingMaterialization = false; s.dueTransitions = []; s.lastMaterializedAt = new Date().toISOString(); }
    if (id === 'A31') { s.baseState = 'TERMINATED'; s.terminationReason = 'Uncured shortfall at the emergency deadline'; }
    if (id === 'A32') { s.baseState = 'DEFAULT'; }
    this.touch(plan.label.replace(/^A\d+\s*/, ''), `${s.communityName} state refreshed`);
    return txHash();
  }

  async reconcile(tx: TxRecord): Promise<TxRecord> {
    if (['SUBMITTED', 'PENDING_CONFIRMATION'].includes(tx.state)) return { ...tx, state: 'SUCCESS', updatedAt: new Date().toISOString() };
    return tx;
  }

  private touch(name: string, details: string) {
    this.snapshot.version = `${Date.now()}-${Math.random()}`;
    this.snapshot.effectiveTime = new Date().toISOString();
    this.snapshot.events.unshift({
      id: crypto.randomUUID(), name, details, timestamp: new Date().toISOString(),
      block: 29419000 + this.snapshot.events.length, txHash: txHash(),
      category: name.toLowerCase().includes('claim') ? 'CLAIM' : name.toLowerCase().includes('premium') || name.toLowerCase().includes('inject') ? 'PREMIUM' : 'TIME',
    });
    this.snapshot.events = this.snapshot.events.slice(0, 100);
    this.emit();
  }
}
