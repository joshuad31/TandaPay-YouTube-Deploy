import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, DataTable, InlineNote, PageHeader, Stat } from '../components/common';
import { dateTime, money } from '../lib/format';
import { refundPlan } from '../lib/plans';

export function Refunds() {
  const app = useApp(); const s = app.snapshot!;
  const [selected, setSelected] = useState<number[]>([]);
  const own = s.refunds.filter(r => r.memberId === s.currentMemberId);
  const available = own.filter(r => r.status === 'AVAILABLE');
  const total = available.filter(r => selected.includes(r.id)).reduce((sum, r) => sum + BigInt(r.amount), 0n);
  const toggle = (id: number) => setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  return <>
    <PageHeader eyebrow="Pull-based credits" title="Refunds" description="Refunds are ledger credits. Withdrawal is a separate signed transaction; queued and held amounts cannot be selected." />
    <div className="stats-grid three"><Stat label="Available now" value={money(available.reduce((sum, r) => sum + BigInt(r.amount), 0n), s.tokenSymbol)} tone="green" /><Stat label="Queued" value={money(own.filter(r => r.status === 'QUEUED').reduce((sum, r) => sum + BigInt(r.amount), 0n), s.tokenSymbol)} /><Stat label="Paid" value={money(own.filter(r => r.status === 'PAID').reduce((sum, r) => sum + BigInt(r.amount), 0n), s.tokenSymbol)} /></div>
    <Card title="Your refund ledger" subtitle="Fracture queue age is period N−3 and never resets. Normal refunds become available at the start of day 4." actions={<Button disabled={!selected.length || total === 0n} onClick={() => app.openTransaction(refundPlan(selected, total.toString()))}>Withdraw {money(total.toString(), s.tokenSymbol)}</Button>}>
      <DataTable rows={own} getRowId={r => r.id} exportName="my-refunds" initialSort="id" emptyTitle="No refund credits" columns={[
        { key: 'select', label: '', render: r => <input type="checkbox" aria-label={`Select refund ${r.id}`} checked={selected.includes(r.id)} disabled={r.status !== 'AVAILABLE'} onChange={() => toggle(r.id)} /> },
        { key: 'id', label: 'Credit', render: r => `#${r.id}`, sortValue: r => r.id },
        { key: 'kind', label: 'Type', render: r => <div><strong>{r.kind}</strong><small>{r.sourcePeriod}</small></div>, sortValue: r => r.kind },
        { key: 'amount', label: 'Amount', render: r => money(r.amount, s.tokenSymbol), sortValue: r => Number(BigInt(r.amount)) },
        { key: 'available', label: 'Eligible', render: r => dateTime(r.availableAt), sortValue: r => r.availableAt },
        { key: 'status', label: 'Status', render: r => <Badge tone={r.status === 'AVAILABLE' ? 'green' : r.status === 'PAID' ? 'neutral' : 'amber'}>{r.status}</Badge>, sortValue: r => r.status },
      ]} />
    </Card>
    <InlineNote tone="warning" title="Defector exception">Defection pushes all own funds in the same transaction. Those amounts cannot be withdrawn again. Paid-invalid refunds may be held until the contentious claim period ends.</InlineNote>
  </>;
}
