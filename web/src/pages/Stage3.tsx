import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, InlineNote, PageHeader } from '../components/common';
import { countdown, downloadCalendar, localInZone, money, utcDateTime } from '../lib/format';
import { defectPlan, finalizePlan } from '../lib/plans';

export function Stage3() {
  const app = useApp(); const s = app.snapshot!;
  const [acknowledged, setAcknowledged] = useState(false);
  const incidentPeriodId = s.lastMonthPeriodId || s.periodId;
  const claims = s.claims.filter(c => c.incidentPeriodId === incidentPeriodId && ['WHITELISTED','FINALIZING'].includes(c.status));
  const ids = claims.map(c => c.id);
  const numerator = new Set(claims.flatMap(c => c.defectedBy)).size;
  const denominator = s.coveredDenominator || s.memberCount;
  const threshold = Math.ceil(denominator * 12 / 100);
  const deadline = s.deadlines.find(d => d.kind === 'FINALIZE') || s.nextDeadline;
  return <>
    <PageHeader eyebrow={`${s.periodName} · Frozen period set`} title="One decision. Every claim." description="Finalize, defect, or do nothing. A single member/period outcome covers the complete frozen set atomically." actions={<Button variant="secondary" onClick={() => downloadCalendar([deadline], s.timeZone)}>↓ Finalize reminder (.ics)</Button>} />
    <div className="decision-banner"><div><Badge tone={s.stage === 'STAGE_3' ? 'green' : 'amber'}>{s.stage === 'STAGE_3' ? 'Decision window open' : 'Decision window not open'}</Badge><h2>{claims.length} frozen claim{claims.length === 1 ? '' : 's'} · {money(s.cr, s.tokenSymbol)} period CR</h2><p>{localInZone(deadline.at, s.timeZone)} · {utcDateTime(deadline.at)}</p></div><div className="countdown-large"><strong>{countdown(deadline.at)}</strong><span>{deadline.label}</span></div></div>
    <div className="two-column wide-left">
      <Card title="Frozen claim set" subtitle="You cannot finalize one claim and defect against another in the same period.">{claims.length ? <div className="frozen-list">{claims.map(claim => <button key={claim.id} onClick={() => app.openClaim(claim.id)}><span className="claim-number">#{claim.id}</span><div><strong>{claim.title}</strong><small>{claim.claimantIds.length} claimant(s) · award {money(claim.award, s.tokenSymbol)} · funded {money(claim.funded, s.tokenSymbol)}</small></div><Badge tone={claim.status === 'WHITELISTED' ? 'blue' : 'green'}>{claim.status}</Badge><span>→</span></button>)}</div> : <InlineNote tone="info" title="No frozen claims">There is no claim decision for this period. Normal refunds become available at the start of day 4.</InlineNote>}</Card>
      <Card title="Fracture calculation" subtitle="D-01 settled rule"><div className="fracture-equation"><div><strong>{numerator}</strong><span>Unique defectors</span></div><span>÷</span><div><strong>{denominator}</strong><span>Fixed covered denominator</span></div><span>=</span><div><strong>{(numerator * 100 / Math.max(1, denominator)).toFixed(1)}%</strong><span>12% threshold</span></div></div><p>{threshold} defector{threshold === 1 ? '' : 's'} reach the 12% threshold. The denominator includes later defectors and is fixed at the incident period’s premium close.</p></Card>
    </div>
    <Card title="Your outcome" subtitle="No signature is needed if you choose to do nothing.">
      <div className="decision-options">
        <div className="decision-option"><span className="decision-icon">✓</span><h3>Finalize</h3><p>Release your eligible contribution once across every frozen claim. Keep membership and savings obligations. This cannot be changed to defection.</p><Button disabled={!claims.length || s.stage !== 'STAGE_3'} onClick={() => app.openTransaction(finalizePlan(s, ids))}>Finalize all claims</Button></div>
        <div className="decision-option danger-option"><span className="decision-icon">↗</span><h3>Defect</h3><p>Permanently exit and receive all your own funds immediately. You are counted once for this period; shortfall allocation waits until Stage 3 close.</p><Button variant="danger" disabled={!claims.length || s.stage !== 'STAGE_3'} onClick={() => app.openTransaction(defectPlan(s, ids))}>Defect & exit</Button></div>
        <div className="decision-option"><span className="decision-icon">◷</span><h3>Do nothing</h3><p>Silence keeps your joining pledge. At Stage 3 close every covered non-defector finalizes automatically, even if the app is offline or uninstalled.</p><Button variant="secondary" disabled={!claims.length || acknowledged} onClick={() => { setAcknowledged(true); app.setToast('No transaction sent. Silence finalizes at Stage 3 close.'); }}>{acknowledged ? '✓ Silence acknowledged' : 'I understand silence finalizes'}</Button></div>
      </div>
    </Card>
  </>;
}
