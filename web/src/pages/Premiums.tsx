import { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, Field, InlineNote, PageHeader, Stat } from '../components/common';
import { countdown, downloadCalendar, localInZone, money, utcDateTime } from '../lib/format';
import { approvalPlan, formatAmountInput, nextNonce, premiumAmountReview, simplePlan } from '../lib/plans';

export function Premiums() {
  const app = useApp(); const s = app.snapshot!;
  const [amount, setAmount] = useState(() => formatAmountInput(s.premiumRequired));
  const [reminder, setReminder] = useState(() => localStorage.getItem('tandapay.premium-reminder') === 'true');
  const [error, setError] = useState('');
  const premiumDeadline = { label: 'Premium window closes', at: s.premiumObligationDeadline, kind: 'PREMIUM' as const, description: 'The obligation target period is fixed for this quote.' };
  useEffect(() => { localStorage.setItem('tandapay.premium-reminder', String(reminder)); }, [reminder]);
  useEffect(() => { setAmount(formatAmountInput(s.premiumRequired)); setError(''); }, [s.premiumRequired, s.premiumObligationPeriodId]);
  const buildPlan = () => {
    try {
      const { minorUnits: value, classification, refund } = premiumAmountReview(s.premiumRequired, amount);
      const base = classification === 'underpayment' ? '0' : s.premiumBase; const savings = classification === 'underpayment' ? '0' : s.premiumSavings;
      app.openTransaction(simplePlan('A06', `Pay premium · ${classification}`, 'payPremium', [s.premiumObligationPeriodId, value, nextNonce(s), [], false], [
        classification === 'underpayment' ? 'The entire transfer becomes refund credit. You remain unpaid and receive no coverage.' : classification === 'overpayment' ? 'The exact requirement is applied; the excess becomes refundable credit.' : 'The exact base share and savings replenishment are applied.',
        'Coverage remains provisional until Stage 1 close validates subgroup structure and full CR funding.',
        'Autopay is only a reminder with a prefilled amount. If you do not sign, it counts as nonpayment.',
      ], ['Payment cannot be automatically reversed. Underpayment must be corrected with another signed transaction while the window remains open.'], { amount: value, funding: 'TOKEN', buckets: [
        { label: classification === 'underpayment' ? 'Wallet → refundable credit (no coverage)' : 'Wallet → Next escrow', amount: classification === 'underpayment' ? value : base },
        ...(savings !== '0' ? [{ label: 'Wallet → individual savings', amount: savings }] : []),
        ...(refund !== '0' ? [{ label: 'Excess → refund credit', amount: refund }] : []),
      ] })); setError('');
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); }
  };
  const approve = () => {
    try { const value = premiumAmountReview(s.premiumRequired, amount).minorUnits; app.openTransaction(approvalPlan(s, value)); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
  };
  return <>
    <PageHeader eyebrow="Stage 1 obligation" title="Premiums" description="One exact payment funds the base share and replenishes your individual savings target. Approval and payment are separate signatures." actions={<Button variant="secondary" onClick={() => downloadCalendar([premiumDeadline], s.timeZone)}>↓ Calendar reminder</Button>} />
    <div className="stats-grid three"><Stat label="Exact required payment" value={money(s.premiumRequired, s.tokenSymbol)} detail="Six-decimal quote" tone="green" /><Stat label="Base premium share" value={money(s.premiumBase, s.tokenSymbol)} detail={`${s.memberCount} of ${s.maxMembers} members`} /><Stat label="Savings replenishment" value={money(s.premiumSavings, s.tokenSymbol)} detail={`Target ${money(s.savingsTarget, s.tokenSymbol)}`} /></div>
    <div className="two-column">
      <Card title="Payment quote" subtitle={`Obligation period ${s.premiumObligationPeriodId} · ${s.premiumObligationKind === 'INITIALIZATION' ? 'savings-only initialization' : 'ordinary next-period premium'}`} actions={<Badge tone={s.premiumPaid ? 'green' : 'amber'}>{s.premiumPaid ? 'Paid' : 'Unpaid'}</Badge>}>
        <div className="quote-total"><span>Required now</span><strong>{money(s.premiumRequired, s.tokenSymbol)}</strong><small>Raw amount: {BigInt(s.premiumRequired).toLocaleString('en-US')} minor units</small></div>
        <div className="ledger-lines"><div><span>Base premium → Next escrow</span><strong>{money(s.premiumBase, s.tokenSymbol)}</strong></div><div><span>Savings top-up → your savings</span><strong>{money(s.premiumSavings, s.tokenSymbol)}</strong></div><div className="total"><span>Total</span><strong>{money(s.premiumRequired, s.tokenSymbol)}</strong></div></div>
        <Field label="Payment amount" hint="Exact payment is recommended. Underpayment refunds in full and gives no coverage; overpayment credits the excess."><input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="button-row"><Button variant="secondary" onClick={approve}>1 · Approve exact amount</Button><Button onClick={buildPlan} disabled={s.premiumPaid || !s.premiumWindowOpen}>2 · Review & pay</Button></div>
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
