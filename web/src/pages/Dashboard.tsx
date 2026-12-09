import { useApp } from '../store/AppContext';
import { Badge, Button, Card, InlineNote, PageHeader, Stat } from '../components/common';
import { countdown, dateTime, downloadCalendar, localInZone, money, utcDateTime } from '../lib/format';
import { defaultPlan } from '../lib/plans';

export function Dashboard() {
  const app = useApp(); const s = app.snapshot!;
  const activeClaims = s.claims.filter(c => ['FILED', 'WHITELISTED', 'FINALIZING'].includes(c.status));
  const required = s.pendingMaterialization ? 'Process due transitions' : s.stage === 'STAGE_3' && activeClaims.length ? 'Make your Stage 3 decision' : activeClaims.length ? 'Review the active claim evidence' : 'Your membership is up to date';
  const cta = () => {
    if (s.pendingMaterialization) app.openTransaction(defaultPlan(s, 'sync'));
    else if (s.stage === 'STAGE_3') app.setPage('stage3');
    else if (activeClaims.length) app.openClaim(activeClaims[0].id);
    else app.setPage('premiums');
  };
  const savingsBps = BigInt(s.savingsTarget || '1') === 0n ? 0n : BigInt(s.savings) * 10000n / BigInt(s.savingsTarget || '1');
  const savingsPct = Math.min(100, Number(savingsBps) / 100);
  return <>
    <PageHeader eyebrow={`${s.periodName} · Period ${s.periodId}`} title="Good to see you." description="Your community’s shared commitments, current obligations, and the one action that needs you now." actions={<Button variant="secondary" onClick={() => downloadCalendar(s.deadlines, s.timeZone)}>↓ Export deadlines (.ics)</Button>} />
    <section className="action-hero">
      <div><div className="eyebrow light">Required now</div><h2>{required}</h2><p>{s.pendingMaterialization ? 'Stored contract state is behind the calendar. Anyone can process due transitions; each community pays its own gas.' : activeClaims.length ? 'A paid claim is the community’s financially backed agreement that a grievance is real.' : 'No protocol action is required. Keep your browser wallet funded and your records backed up.'}</p></div>
      <Button onClick={cta}>{s.pendingMaterialization ? 'Process transitions' : activeClaims.length ? 'Review now' : 'View premium'}</Button>
    </section>
    <div className="stats-grid">
      <Stat label="Your savings" value={money(s.savings, s.tokenSymbol)} detail={<><div className="progress-track"><span style={{ width: `${savingsPct}%` }} /></div>{savingsPct.toFixed(1)}% of {money(s.savingsTarget, s.tokenSymbol)} target</>} tone="green" />
      <Stat label="Premium status" value={s.premiumPaid ? 'Paid' : 'Due'} detail={s.premiumPaid ? `${money(s.premiumRequired, s.tokenSymbol)} recorded` : `Exact quote ${money(s.premiumRequired, s.tokenSymbol)}`} tone={s.premiumPaid ? 'default' : 'amber'} />
      <Stat label="Available refund" value={money(s.refundCredit, s.tokenSymbol)} detail="Withdraw from the Refunds page" />
      <Stat label="Community requirement" value={money(s.cr, s.tokenSymbol)} detail={`${s.memberCount} of ${s.maxMembers} members · ${s.validSubgroupCount} valid subgroups`} />
    </div>
    {s.calendarMonthsRemaining < 6 && <InlineNote tone="warning" title="Calendar provisioning is low">{s.calendarMonthsRemaining} month(s) remain. The secretary/deployer must append contiguous future months before automatic advancement stops.</InlineNote>}
    <div className="dashboard-grid">
      <Card title="Period & deadlines" subtitle={`Calendar boundaries use ${s.timeZone}; emergency timers use exact elapsed hours.`} actions={<Badge tone="blue">{s.stage.replace('_', ' ')}</Badge>}>
        <div className="stage-rail">{['STAGE_1','STAGE_2A','STAGE_2B','STAGE_3'].map((stage, i) => <div key={stage} className={`stage-step ${s.stage === stage ? 'current' : ''}`}><span>{i + 1}</span><strong>{stage.replace('STAGE_', 'Stage ')}</strong><small>{['Premium','Whitelist','Evaluate','Finalize'][i]}</small></div>)}</div>
        <div className="deadline-list">{s.deadlines.filter(d => new Date(d.at).getTime() > Date.now() - 86400000).slice(0, 4).map((d, i) => <div className="deadline-row" key={i}><span className={`deadline-dot ${d.kind.toLowerCase()}`} /><div><strong>{d.label}</strong><p>{d.description}</p><small>{localInZone(d.at, s.timeZone)} · {utcDateTime(d.at)}</small></div><Badge tone={d.kind === 'REORG' ? 'amber' : 'neutral'}>{countdown(d.at)}</Badge></div>)}</div>
      </Card>
      <Card title="Secretary funding visibility" subtitle="RD-1 · The secretary carrying the community should be visible.">
        <div className="secretary-card"><div className="avatar">{s.secretary.name.split(' ').map(n => n[0]).join('')}</div><div><strong>{s.secretary.name}</strong><span>Current secretary</span></div><Badge tone="green">Verified role</Badge></div>
        <div className="funding-split"><div><span>All-time injections</span><strong>{money(s.injectionAllTime, s.tokenSymbol)}</strong><small>100% of protocol injections</small></div><div><span>This period</span><strong>{money(s.injectionThisPeriod, s.tokenSymbol)}</strong><small>Non-refundable gifts</small></div></div>
        <p className="muted">Only the secretary can inject. Funding may be raised outside the protocol; no new in-protocol premium charge is permitted.</p>
      </Card>
    </div>
    {(s.overlay !== 'NONE' || s.baseState === 'FRACTURED') && <InlineNote tone="warning" title={`${s.baseState} / ${s.overlay}`}>Emergency deadlines remain independent. Review Savings & shortfalls and Time sync before any other action.</InlineNote>}
    <Card title="Latest public events" subtitle="Direct contract events are the public record. History can be reconstructed without an indexer." actions={<Button variant="ghost" onClick={() => app.setPage('history')}>View all →</Button>}>
      <div className="event-list">{s.events.slice(0, 5).map(event => <div className="event-row" key={event.id}><span className="event-icon">{event.category === 'CLAIM' ? '§' : event.category === 'TIME' ? '◷' : '◈'}</span><div><strong>{event.name}</strong><p>{event.details}</p></div><span>{dateTime(event.timestamp)}</span><code>{event.txHash.slice(0, 10)}…</code></div>)}</div>
    </Card>
  </>;
}
