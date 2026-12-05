import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, DataTable, PageHeader } from '../components/common';
import { dateTime, downloadCsv, money, shortAddress } from '../lib/format';
import type { TxState } from '../types';

export function History() {
  const app = useApp(); const s = app.snapshot!;
  const [tab, setTab] = useState<'events' | 'transactions' | 'ledger'>('events');
  const ownLedger = [
    ...s.refunds.filter(r => r.memberId === s.currentMemberId).map(r => ({ id: `refund-${r.id}`, at: r.availableAt, type: r.kind, amount: r.amount, direction: r.status === 'PAID' ? 'Received' : 'Credit', hash: '' })),
    ...s.events.filter(e => e.name === 'PremiumPaid' && e.details.toLowerCase().includes('you')).map(e => ({ id: e.id, at: e.timestamp, type: 'Premium', amount: s.premiumRequired, direction: 'Paid', hash: e.txHash })),
  ];
  return <>
    <PageHeader eyebrow="Reconstructable public record" title="History & receipts" description="Direct RPC reads are the source of truth. Local transaction bookmarks help recovery but never replace chain reconciliation." actions={<Button variant="secondary" onClick={() => window.print()}>Print current view</Button>} />
    <div className="tabs" role="tablist" aria-label="History views">{(['events','transactions','ledger'] as const).map(id => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{id === 'events' ? 'Public events' : id === 'transactions' ? 'My transactions' : 'My ledger'}</button>)}</div>
    {tab === 'events' && <Card title="Community public events" subtitle="Canonical event names only. Retired autopay, auto-finalize and PTD events are never emitted."><DataTable rows={s.events} getRowId={e => e.id} exportName="public-events" initialSort="timestamp" columns={[
      { key: 'timestamp', label: 'Time', render: e => dateTime(e.timestamp), sortValue: e => e.timestamp, csv: e => e.timestamp },
      { key: 'name', label: 'Event', render: e => <Badge tone={e.category === 'CLAIM' ? 'blue' : e.category === 'TIME' ? 'neutral' : 'green'}>{e.name}</Badge>, sortValue: e => e.name, csv: e => e.name },
      { key: 'details', label: 'Details', render: e => e.details, sortValue: e => e.details, csv: e => e.details },
      { key: 'block', label: 'Block', render: e => e.block.toLocaleString('en-US'), sortValue: e => e.block, csv: e => e.block },
      { key: 'hash', label: 'Transaction', render: e => <a href={`${s.explorerUrl}/tx/${e.txHash}`} target="_blank" rel="noreferrer">{shortAddress(e.txHash)} ↗</a>, sortValue: e => e.txHash, csv: e => e.txHash },
    ]} /></Card>}
    {tab === 'transactions' && <Card title="Transaction state machine" subtitle="Draft → quote → signature → submitted → pending → confirmed → postcondition success. Rejections, drops, replacements and reverts remain recoverable."><DataTable rows={app.transactions} getRowId={tx => tx.id} exportName="my-transactions" initialSort="createdAt" emptyTitle="No local transactions" columns={[
      { key: 'createdAt', label: 'Started', render: tx => dateTime(tx.createdAt), sortValue: tx => tx.createdAt, csv: tx => tx.createdAt },
      { key: 'label', label: 'Action', render: tx => <div><strong>{tx.label}</strong><small>{tx.action}</small></div>, sortValue: tx => tx.label, csv: tx => tx.label },
      { key: 'state', label: 'State', render: tx => <Badge tone={tx.state === 'SUCCESS' ? 'green' : ['REVERTED','SIGNATURE_REJECTED','DISCONNECTED'].includes(tx.state) ? 'red' : ['PENDING_CONFIRMATION','SUBMITTED','AWAITING_SIGNATURE'].includes(tx.state) ? 'amber' : 'neutral'}>{tx.state.replaceAll('_', ' ')}</Badge>, sortValue: tx => tx.state, csv: tx => tx.state },
      { key: 'hash', label: 'Hash', render: tx => tx.hash ? <a href={`${s.explorerUrl}/tx/${tx.hash}`} target="_blank" rel="noreferrer">{shortAddress(tx.hash)} ↗</a> : '—', sortValue: tx => tx.hash || '', csv: tx => tx.hash || '' },
      { key: 'error', label: 'Recovery note', render: tx => tx.error || '—', sortValue: tx => tx.error || '', csv: tx => tx.error || '' },
      { key: 'recovery', label: 'Recovery', render: tx => <div className="row-actions"><Button variant="ghost" onClick={() => void app.reconcileTransaction(tx)}>Reconcile</Button>{['DROPPED','REVERTED','SIGNATURE_REJECTED','STALE_QUOTE','DISCONNECTED'].includes(tx.state) && <Button variant="secondary" onClick={() => app.retryTransaction(tx)}>Retry draft</Button>}{tx.state === 'REPLACED' && tx.replacementHash && <a href={`${s.explorerUrl}/tx/${tx.replacementHash}`} target="_blank" rel="noreferrer">Follow replacement ↗</a>}</div> },
    ]} /></Card>}
    {tab === 'ledger' && <Card title="Your ledger" subtitle="Your own history only. Public events are exported separately."><DataTable rows={ownLedger} getRowId={r => r.id} exportName="my-ledger" initialSort="at" emptyTitle="No ledger entries" columns={[
      { key: 'at', label: 'Date', render: r => dateTime(r.at), sortValue: r => r.at, csv: r => r.at },
      { key: 'type', label: 'Type', render: r => r.type, sortValue: r => r.type, csv: r => r.type },
      { key: 'direction', label: 'Direction', render: r => r.direction, sortValue: r => r.direction, csv: r => r.direction },
      { key: 'amount', label: 'Amount', render: r => money(r.amount, s.tokenSymbol), sortValue: r => Number(BigInt(r.amount)), csv: r => r.amount },
      { key: 'hash', label: 'Receipt', render: r => r.hash ? shortAddress(r.hash) : 'Ledger credit', csv: r => r.hash },
    ]} /></Card>}
    <Card title="Export all public events" subtitle="CSV contains canonical event name, block, timestamp, transaction hash and details."><Button variant="ghost" onClick={() => downloadCsv('public-events.csv', ['timestamp','event','details','block','transaction'], s.events.map(e => [e.timestamp,e.name,e.details,e.block,e.txHash]))}>↓ public-events.csv</Button></Card>
  </>;
}
