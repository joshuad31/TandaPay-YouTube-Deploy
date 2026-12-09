import { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, InlineNote, PageHeader, Stat } from '../components/common';
import { countdown, downloadCalendar, localInZone, money, utcDateTime } from '../lib/format';
import { approvalPlan, premiumBreakdown, premiumPlan } from '../lib/plans';

export function Premiums() {
  const app = useApp(); const s = app.snapshot!;
  const [reminder, setReminder] = useState(() => localStorage.getItem('tandapay.premium-reminder') === 'true');
  const [error, setError] = useState('');
  const premiumDeadline = { label: 'Premium window closes', at: s.premiumObligationDeadline, kind: 'PREMIUM' as const, description: 'The obligation target period is fixed for this quote.' };
  const { required, credit, external } = premiumBreakdown(s);
  useEffect(() => { localStorage.setItem('tandapay.premium-reminder', String(reminder)); }, [reminder]);
  useEffect(() => { setError(''); }, [s.premiumRequired, s.premiumObligationPeriodId, s.refundCredit]);
  const buildPlan = () => { try { app.openTransaction(premiumPlan(s)); setError(''); } catch (err) { setError(err instanceof Error ? err.message : String(err)); } };
  const approve = () => { try { app.openTransaction(approvalPlan(s)); setError(''); } catch (err) { setError(err instanceof Error ? err.message : String(err)); } };
  return <>
    <PageHeader eyebrow="Stage 1 obligation" title="Premiums" description="One exact payment funds the base share and replenishes your individual savings target. Approval and payment are separate signatures." actions={<Button variant="secondary" onClick={() => downloadCalendar([premiumDeadline], s.timeZone)}>↓ Calendar reminder</Button>} />
    <div className="stats-grid three"><Stat label="Exact required payment" value={money(s.premiumRequired, s.tokenSymbol)} detail="Exact 18-decimal DAI quote" tone="green" /><Stat label="Base premium share" value={money(s.premiumBase, s.tokenSymbol)} detail={`${s.memberCount} of ${s.maxMembers} members`} /><Stat label="Savings replenishment" value={money(s.premiumSavings, s.tokenSymbol)} detail={`Target ${money(s.savingsTarget, s.tokenSymbol)}`} /></div>
    <div className="two-column">
      <Card title="Payment quote" subtitle={`Obligation period ${s.premiumObligationPeriodId} · ${s.premiumObligationKind === 'INITIALIZATION' ? 'savings-only initialization' : 'ordinary next-period premium'}`} actions={<Badge tone={s.premiumPaid ? 'green' : 'amber'}>{s.premiumPaid ? 'Paid' : 'Unpaid'}</Badge>}>
        <div className="quote-total"><span>Required now</span><strong>{money(s.premiumRequired, s.tokenSymbol)}</strong><small>Raw amount: {BigInt(s.premiumRequired).toLocaleString('en-US')} raw DAI units</small></div>
        <div className="ledger-lines"><div><span>Base premium → Next escrow</span><strong>{money(s.premiumBase, s.tokenSymbol)}</strong></div><div><span>Savings top-up → your savings</span><strong>{money(s.premiumSavings, s.tokenSymbol)}</strong></div><div><span>Automatic available-refund credit</span><strong>{money(credit.toString(), s.tokenSymbol)}</strong></div><div><span>External token pull</span><strong>{money(external.toString(), s.tokenSymbol)}</strong></div><div className="total"><span>Required gross / maxAmount guard</span><strong>{money(required.toString(), s.tokenSymbol)}</strong></div></div>
        <InlineNote tone="info" title="Native gas is separate">You sign the protocol transaction and pay native gas even when available refund credit covers the full token requirement.</InlineNote>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="button-row">{external > 0n && <Button variant="secondary" onClick={approve}>1 · Approve external pull</Button>}<Button onClick={buildPlan} disabled={s.premiumPaid || !s.premiumWindowOpen}>{external > 0n ? '2 · Review & pay' : 'Review zero-pull payment'}</Button></div>
        {!s.premiumWindowOpen && <InlineNote tone="info" title="Premium window closed">The quote remains visible for the obligation period, but payment is accepted only during its Stage 1 window.</InlineNote>}
        <p className="muted">Token: {s.tokenSymbol} at <code>{s.tokenAddress}</code>. Current allowance: {money(s.allowance, s.tokenSymbol)}.</p>
      </Card>

      <div className="stack">
        <Card title="Window & consequences"><div className="deadline-highlight"><span>{premiumDeadline.label}</span><strong>{countdown(premiumDeadline.at)}</strong><p>{localInZone(premiumDeadline.at, s.timeZone)}</p><small>{utcDateTime(premiumDeadline.at)}</small></div><ul className="check-list"><li>A missed payment counts as nonpayment. Outside fracture, the first miss loses coverage for one period; a second consecutive miss removes the member.</li><li>Savings target is fixed at 1.2× the original premium. It does not rise as members leave.</li><li>First initialization payments are savings-only and do not create coverage.</li></ul></Card>
        <Card title="Browser reminder" subtitle="Reminder only—never automatic execution."><label className="switch-row"><span><strong>Remind me before the window closes</strong><small>Prefills this exact quote on your device. You must review and sign.</small></span><input type="checkbox" checked={reminder} onChange={e => setReminder(e.target.checked)} /></label>{reminder && <InlineNote tone="info" title="Reminder saved locally">This setting does not authorize a contract transaction. Notifications require browser permission and are never a protocol prerequisite.</InlineNote>}</Card>
      </div>
    </div>
  </>;
}
