import { useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, DataTable, Field, InlineNote, PageHeader } from '../components/common';
import { dateTime, downloadFile, money } from '../lib/format';
import { filingCommitment, nextNonce, normalizeDigest, simplePlan } from '../lib/plans';
import { encryptEvidence, evidenceUrl } from '../lib/evidence';
import type { Claim } from '../types';

export function Claims() {
  const app = useApp(); const s = app.snapshot!;
  const [showFile, setShowFile] = useState(false);
  const payout = (claim: Claim) => {
    if (BigInt(claim.funded) < BigInt(claim.award)) { app.setToast('This award is not fully funded. No partial payout is allowed.'); return; }
    app.openTransaction(simplePlan('A20', `Pay funded claim #${claim.id}`, 'claimPayout', [claim.incidentPeriodId], ['Anyone may trigger the atomic payout to the valid claimant. The full award must already be funded.'], ['A successful payout is final and cannot be selected again.'], { buckets: [{ label: 'Claim escrow → claimant', amount: claim.award }] }));
  };
  return <>
    <PageHeader eyebrow="Evidence-backed community decisions" title="Claims" description="A paid claim is the community’s financially backed agreement that a grievance is real. Its size reflects collective commitment, not lost revenue." actions={<Button onClick={() => setShowFile(value => !value)}>{showFile ? 'Close filing form' : '+ File a claim'}</Button>} />
    <InlineNote tone="info" title="What validity means">After reviewing the evidence, the community concludes that the platform’s action was wrong under its own rules or the law. Filing is open throughout Stage 2; whitelisting closes at the end of day 15.</InlineNote>
    {showFile && <ClaimComposer onDone={() => setShowFile(false)} />}
    <Card title="Claim register" subtitle="One period CR is split among all frozen whitelisted claimants. Awards use floor shares with residue to the lowest claimant IDs.">
      <DataTable rows={s.claims} getRowId={c => c.id} exportName="public-claims" initialSort="id" emptyTitle="No claims filed" columns={[
        { key: 'id', label: 'Claim', render: c => <button className="link-button" onClick={() => app.openClaim(c.id)}>#{c.id}</button>, sortValue: c => c.id, csv: c => c.id },
        { key: 'title', label: 'Grievance', render: c => <div><strong>{c.title}</strong><small>{c.claimantIds.length} claimant{c.claimantIds.length === 1 ? '' : 's'} · v{c.evidenceVersion}</small></div>, sortValue: c => c.title, csv: c => c.title },
        { key: 'status', label: 'Status', render: c => <Badge tone={c.status === 'PAID' ? 'green' : c.status === 'BLOCKED' ? 'red' : c.status === 'FILED' ? 'amber' : 'blue'}>{c.status}</Badge>, sortValue: c => c.status, csv: c => c.status },
        { key: 'award', label: 'Period award', render: c => money(c.award, s.tokenSymbol), sortValue: c => Number(BigInt(c.award)), csv: c => c.award },
        { key: 'funded', label: 'Funded', render: c => <span className={BigInt(c.funded) < BigInt(c.award) ? 'text-amber' : ''}>{money(c.funded, s.tokenSymbol)}</span>, sortValue: c => Number(BigInt(c.funded)), csv: c => c.funded },
        { key: 'filed', label: 'Filed', render: c => dateTime(c.filedAt), sortValue: c => c.filedAt, csv: c => c.filedAt },
        { key: 'actions', label: '', render: c => <div className="row-actions"><Button variant="ghost" onClick={() => app.openClaim(c.id)}>Review</Button>{c.status !== 'PAID' && BigInt(c.funded) >= BigInt(c.award) && <Button variant="secondary" onClick={() => payout(c)}>Pay funded award</Button>}</div> },
      ]} />
    </Card>
  </>;
}


function ClaimComposer({ onDone }: { onDone: () => void }) {
  const app = useApp(); const s = app.snapshot!;
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(''); const [summary, setSummary] = useState('');
  const [period, setPeriod] = useState(String(s.periodId)); const [coClaimants, setCoClaimants] = useState('');
  const [url, setUrl] = useState(''); const [passphrase, setPassphrase] = useState('');
  const [evidenceHash, setEvidenceHash] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const processFile = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMessage('');
    try {
      if (passphrase.length < 10) throw new Error('Use a passphrase of at least 10 characters for private evidence.');
      const result = await encryptEvidence(file, passphrase);
      setEvidenceHash(result.hash); setMessage(`Encrypted locally. SHA-256 ${result.hash}`);
      downloadFile(`${file.name}.tanda.enc`, JSON.stringify(result.encrypted, null, 2), 'application/json');
      const destination = evidenceUrl(s.evidenceBaseUrl, result.hash); if (destination) setUrl(destination);
    } catch (err) { setMessage(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };
  const commit = () => {
    try {
      if (!title.trim() || !summary.trim() || !evidenceHash) throw new Error('Title, summary and an evidence commitment are required.');
      const finalHash = normalizeDigest(evidenceHash, 'evidenceHash');
      const addresses = coClaimants.split(/[,\n]/).map(v => v.trim()).filter(Boolean);
      const filingPayload = { incidentPeriodId: Number(period), incidentAt: Math.floor(Date.now() / 1000), coClaimants: addresses, evidenceHash: finalHash, evidenceVersion: 1, title: title.trim(), narrative: summary.trim(), url: url.trim() };
      const filingHash = filingCommitment(filingPayload);
      const filing = { incidentPeriodId: filingPayload.incidentPeriodId, incidentAt: filingPayload.incidentAt, coClaimants: filingPayload.coClaimants, evidenceHash: filingPayload.evidenceHash, evidenceVersion: filingPayload.evidenceVersion, filingHash, nonce: nextNonce(s) };
      app.openTransaction(simplePlan('A10', `File claim · ${title}`, 'fileClaimCommitment', [filing], [
        'Filing commits evidence but does not whitelist or fund the claim. Whitelisting closes at the end of Stage 2A.',
        'The 36-day incident-to-whitelist limit is a charter norm, not a contract rule. The app warns but does not block.',
        'Private evidence stays encrypted on your device. The published version is hash-committed and cannot be silently rewritten.',
      ], ['A commitment cannot be silently substituted. Pre-whitelist revisions require a new hash and version.'], { buckets: [{ label: 'Evidence commitment on chain · no funds move', amount: '0' }] }));
      onDone();
    } catch (err) { setMessage(err instanceof Error ? err.message : String(err)); }
  };
  return <Card title="Commit a claim filing" subtitle="Off-chain evidence adapter · no TandaPay evidence service is operated.">
    <div className="form-grid"><Field label="Grievance title"><input value={title} onChange={e => setTitle(e.target.value)} /></Field><Field label="Incident period ID"><input inputMode="numeric" value={period} onChange={e => setPeriod(e.target.value)} /></Field><Field label="Narrative"><textarea rows={4} value={summary} onChange={e => setSummary(e.target.value)} /></Field><Field label="Co-claimant addresses" hint="Comma-separated eligible covered members; signer is included automatically."><input value={coClaimants} onChange={e => setCoClaimants(e.target.value)} /></Field><Field label="Evidence URL" hint="Community-selected storage. Leave blank for a local encrypted file."><input value={url} onChange={e => setUrl(e.target.value)} /></Field><Field label="Evidence passphrase" hint="Used only in this browser for AES-256-GCM encryption. Never sent to a server."><input type="password" value={passphrase} onChange={e => setPassphrase(e.target.value)} autoComplete="new-password" /></Field></div>
    <div className="file-row"><input ref={fileRef} type="file" onChange={e => void processFile(e.target.files?.[0])} /><Button variant="secondary" disabled={busy || !passphrase} onClick={() => void processFile(fileRef.current?.files?.[0])}>{busy ? 'Encrypting…' : 'Encrypt & hash evidence'}</Button></div>
    <Field label="Evidence hash"><input value={evidenceHash} onChange={e => setEvidenceHash(e.target.value)} placeholder="0x… SHA-256" /></Field>
    {message && <p role="status">{message}</p>}
    <div className="button-row"><Button variant="ghost" onClick={onDone}>Cancel</Button><Button onClick={commit}>Review commitment</Button></div>
  </Card>;
}
