import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { money, shortAddress } from '../lib/format';
import { Badge, Button, InlineNote } from './common';

export function TransactionDialog() {
  const app = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const preview = app.preview;
  const view = preview ? app.toPreview(preview) : null;
  const latest = app.transactions.find(tx => tx.action === preview?.actionId);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (preview && !dialog.open) dialog.showModal();
    if (!preview && dialog.open) dialog.close();
    setApproved(false);
  }, [preview]);

  const submit = async () => {
    setBusy(true);
    const ok = preview?.functionName === 'approve' ? await app.approveTransaction() : await app.submitTransaction();
    setBusy(false);
    if (ok) app.closeTransaction();
  };
  const approve = async () => { setBusy(true); const ok = await app.approveTransaction(); setApproved(ok); setBusy(false); };
  const trapFocus = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const nodes = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter(node => node.getClientRects().length > 0);
    if (!nodes.length) return;
    const first = nodes[0]; const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  return <dialog ref={ref} className="tx-dialog" aria-labelledby="tx-title" onKeyDown={trapFocus} onCancel={event => { event.preventDefault(); if (!busy) app.closeTransaction(); }}>
    {preview && view && <div className="tx-dialog-inner">
      <header className="dialog-header"><div><div className="eyebrow">Review before signature</div><h2 id="tx-title">{view.title}</h2></div><button className="icon-button" onClick={app.closeTransaction} aria-label="Close transaction preview" disabled={busy}>×</button></header>
      <div className="tx-amount"><span>Exact amount</span><strong>{money(view.amount, view.tokenSymbol)}</strong><small>{BigInt(view.amount).toLocaleString('en-US')} raw DAI units · {view.functionName}</small></div>
      {view.approval && <section className="approval-step"><div><Badge tone={approved || BigInt(view.approval.currentAllowance) >= BigInt(view.approval.amount) ? 'green' : 'amber'}>{approved || BigInt(view.approval.currentAllowance) >= BigInt(view.approval.amount) ? 'Allowance sufficient' : 'Step 1 · Approval required'}</Badge><h3>Separate token approval</h3><p>Spender {shortAddress(view.approval.spender)}. Exact allowance {money(view.approval.amount, view.tokenSymbol)}. Current allowance {money(view.approval.currentAllowance, view.tokenSymbol)}.</p><small>Approval does not pay a premium or cure a shortfall. It can remain if the protocol transaction later fails.</small></div>{BigInt(view.approval.currentAllowance) < BigInt(view.approval.amount) && <Button variant="secondary" onClick={() => void approve()} disabled={busy}>{approved ? '✓ Approved' : 'Approve exact amount'}</Button>}</section>}
      <div className="preview-grid">
        <section><h3>Bucket movements</h3><ul className="preview-list">{view.buckets.map((bucket, i) => <li key={i}><span>{bucket.label}</span><strong>{money(bucket.amount, view.tokenSymbol)}</strong></li>)}</ul></section>
        <section><h3>Coverage & deadlines</h3><ul className="preview-list">{view.deadlines.map((item, i) => <li key={i}>{item}</li>)}</ul></section>
      </div>
      <section><h3>Consequences</h3><ul className="check-list">{view.consequences.map((item, i) => <li key={i}>{item}</li>)}</ul></section>
      <InlineNote tone="warning" title="Irreversible effects">{view.irreversible.join(' ')}</InlineNote>
      {latest?.error && <InlineNote tone="danger" title={latest.state.replaceAll('_', ' ')}>{latest.error}</InlineNote>}
      <footer className="dialog-footer"><span>Signature binds chain, community, action and nonce. Never share your recovery phrase.</span><div><Button variant="ghost" onClick={app.closeTransaction} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy || !!(view.approval && BigInt(view.approval.currentAllowance) < BigInt(view.approval.amount) && !approved)}>{busy ? 'Waiting for wallet…' : 'Sign & submit'}</Button></div></footer>
    </div>}
  </dialog>;
}
