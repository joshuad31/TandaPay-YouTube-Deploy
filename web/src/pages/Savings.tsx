import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, DataTable, Field, InlineNote, PageHeader, Stat } from '../components/common';
import { countdown, localInZone, money, utcDateTime } from '../lib/format';
import { injectionPlan, parseAmount } from '../lib/plans';

export function Savings() {
  const app = useApp(); const s = app.snapshot!;
  const [selected, setSelected] = useState<number | null>(s.shortfalls.find(item => item.status === 'OPEN')?.id || null);
  const [amount, setAmount] = useState(s.shortfalls.find(item => item.status === 'OPEN')?.residual || '0');
  const [error, setError] = useState('');
  const isSecretary = s.memberAddress.toLowerCase() === s.secretary.address.toLowerCase();
  const shortfall = s.shortfalls.find(item => item.id === selected);
  const open = s.shortfalls.filter(item => item.status === 'OPEN');
  const inject = () => {
    if (!shortfall) return;
    try {
      const exact = parseAmount(amount);
      if (exact !== shortfall.residual) throw new Error(`Exact residual is ${money(shortfall.residual, s.tokenSymbol)}. Over- and under-injection revert.`);
      app.openTransaction(injectionPlan(s, shortfall.id, exact)); setError('');
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); }
  };
  return <>
    <PageHeader eyebrow="Individual savings & emergency obligations" title="Savings & shortfalls" description="Savings are individual liabilities, not a community pool. Shortfalls are allocated only at the two close checks." />
    <div className="stats-grid three"><Stat label="Your savings" value={money(s.savings, s.tokenSymbol)} detail={`Target ${money(s.savingsTarget, s.tokenSymbol)}`} tone="green" /><Stat label="Original premium" value={money(s.originalPremium, s.tokenSymbol)} detail="Fixed when CR was last set" /><Stat label="Open residual" value={money(open.reduce((sum, item) => sum + BigInt(item.residual), 0n), s.tokenSymbol)} detail={`${open.length} open shortfall(s)`} tone={open.length ? 'amber' : 'default'} /></div>
    {s.overlay !== 'NONE' && <InlineNote tone="danger" title={`${s.overlay} active`}>While halted, members can do nothing else until the claimant is paid in full. Declaration of a graceful exit or quit remains available. Review the exact emergency deadline below.</InlineNote>}
    <Card title="Shortfall ledger" subtitle="Defector: subgroup savings → community equally → secretary. Unpaid/paid-invalid: community equally → secretary.">
      <DataTable rows={s.shortfalls} getRowId={item => item.id} exportName="public-shortfalls" initialSort="id" emptyTitle="No shortfalls" columns={[
        { key: 'id', label: 'ID', render: item => `#${item.id}`, sortValue: item => item.id },
        { key: 'cause', label: 'Cause', render: item => <Badge tone={item.cause === 'DEFECTOR' ? 'red' : 'amber'}>{item.cause.replaceAll('_', ' ')}</Badge>, sortValue: item => item.cause },
        { key: 'escrow', label: 'Escrow', render: item => item.escrow, sortValue: item => item.escrow },
        { key: 'amount', label: 'Original', render: item => money(item.amount, s.tokenSymbol), sortValue: item => Number(BigInt(item.amount)) },
        { key: 'residual', label: 'Residual', render: item => <strong>{money(item.residual, s.tokenSymbol)}</strong>, sortValue: item => Number(BigInt(item.residual)) },
        { key: 'deadline', label: 'Deadline', render: item => <div>{localInZone(item.deadline, s.timeZone)}<small>{utcDateTime(item.deadline)} · {countdown(item.deadline)}</small></div>, sortValue: item => item.deadline },
        { key: 'status', label: 'Status', render: item => <Badge tone={item.status === 'OPEN' ? 'amber' : 'green'}>{item.status}</Badge>, sortValue: item => item.status },
      ]} />
    </Card>
    <div className="two-column">
      <Card title="Allocation detail" subtitle="Savings are capped at zero; rounding residue falls to the secretary.">{shortfall ? <><div className="hash-box"><span>Shortfall #{shortfall.id} · {shortfall.escrow} escrow</span><strong>{money(shortfall.residual, s.tokenSymbol)} residual</strong></div><DataTable rows={shortfall.allocations} getRowId={a => a.memberId} columns={[
        { key: 'member', label: 'Member', render: a => s.members.find(m => m.id === a.memberId)?.name || `Member ${a.memberId}`, sortValue: a => a.memberId },
        { key: 'amount', label: 'Savings debit', render: a => money(a.amount, s.tokenSymbol), sortValue: a => Number(BigInt(a.amount)) },
      ]} /><p className="muted">Residual: {money(shortfall.residual, s.tokenSymbol)}. Secretary: {s.secretary.name}. Deadline does not move after injection.</p></> : <p className="muted">Select an open shortfall to inspect its allocation.</p>}</Card>
      <Card title="Secretary injection" subtitle="Exact residual only · claim escrow first · non-refundable gift">{isSecretary ? <><Field label="Open shortfall"><select value={selected || ''} onChange={e => { const id = Number(e.target.value); setSelected(id); setAmount(s.shortfalls.find(item => item.id === id)?.residual || '0'); }}>{open.map(item => <option key={item.id} value={item.id}>#{item.id} · {item.escrow} · {money(item.residual, s.tokenSymbol)}</option>)}</select></Field><Field label="Exact injection amount"><input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>{error && <p className="form-error" role="alert">{error}</p>}<Button onClick={inject} disabled={!shortfall || shortfall.status !== 'OPEN'}>Review exact injection</Button><p className="muted">Only the secretary can inject. Funds may be raised outside the protocol. Injection cannot repair an invalid subgroup structure.</p></> : <InlineNote tone="info" title="Secretary-only action">Current secretary: {s.secretary.name}. The app will enable exact-residual injection when the connected key holds that role.</InlineNote>}</Card>
    </div>
  </>;
}
