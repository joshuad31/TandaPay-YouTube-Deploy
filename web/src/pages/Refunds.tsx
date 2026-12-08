import { useApp } from '../store/AppContext';
import { Badge, Button, Card, DataTable, InlineNote, PageHeader, Stat } from '../components/common';
import { dateTime, money } from '../lib/format';
import { refundPlan, refundSweepPlan } from '../lib/plans';

export function Refunds() {
  const app = useApp(); const s = app.snapshot!;
  const own = s.refunds.filter(r => r.memberId === s.currentMemberId);
  const total = BigInt(s.refundCredit || '0');
  const now = Date.now();
  const due = s.refunds.filter(r => r.status === 'AVAILABLE' || (r.status === 'QUEUED' && (s.baseState !== 'FRACTURED' || new Date(r.availableAt).getTime() <= now)));
  const dueAmount = due.reduce((sum, r) => sum + BigInt(r.amount), 0n);
  return <>
    <PageHeader eyebrow="Wallet payments" title="Refunds" description="Due refunds are token payments to each recorded owner's wallet. Anyone may trigger a bounded sweep; the caller cannot choose or redirect recipients." />
    <div className="stats-grid three"><Stat label="Your available balance" value={money(total.toString(), s.tokenSymbol)} tone="green" /><Stat label="Due to all owners" value={money(dueAmount.toString(), s.tokenSymbol)} /><Stat label="Sweep cursor" value={`#${s.refundSweep.cursor}${s.refundSweep.active ? ' · active' : ''}`} /></div>
    <Card title="Permissionless refund sweep" subtitle="One call pays at most 24 due records. Repeat until the cursor completes; earlier successful pages are never paid again." actions={<Button disabled={!s.refundSweep.due && due.length === 0} onClick={() => app.openTransaction(refundSweepPlan())}>Sweep due refunds</Button>}>
      <InlineNote tone="info" title="Queue rule">Covered fracture refunds keep their source age and pay at C(k+3) at the latest. Recovery makes all remaining queued refunds due. Paid-invalid uncovered base premiums are paid immediately during classification; savings remain until a legitimate exit.</InlineNote>
    </Card>
    <Card title="Your refund ledger" subtitle="AVAILABLE is a due liability, not a completed refund. PAID means the token transfer succeeded." actions={<Button variant="secondary" disabled={total === 0n} onClick={() => app.openTransaction(refundPlan([], total.toString()))}>Optional self-withdrawal</Button>}>
      <DataTable rows={own} getRowId={r => r.id} exportName="my-refunds" initialSort="id" emptyTitle="No refund records" columns={[
        { key: 'id', label: 'Refund', render: r => `#${r.id}`, sortValue: r => r.id },
        { key: 'kind', label: 'Type', render: r => <div><strong>{r.kind}</strong><small>{r.sourcePeriod}</small></div>, sortValue: r => r.kind },
        { key: 'amount', label: 'Amount', render: r => money(r.amount, s.tokenSymbol), sortValue: r => Number(BigInt(r.amount)) },
        { key: 'available', label: 'C(k+3) / due', render: r => dateTime(r.availableAt), sortValue: r => r.availableAt },
        { key: 'status', label: 'Status', render: r => <Badge tone={r.status === 'AVAILABLE' ? 'green' : r.status === 'PAID' ? 'neutral' : 'amber'}>{r.status}</Badge>, sortValue: r => r.status },
      ]} />
    </Card>
    <InlineNote tone="warning" title="Atomic token failure">A rejected or short transfer reverts the current sweep page without marking refunds paid or advancing its cursor. Claimant-only awards and savings are never swept.</InlineNote>
  </>;
}
