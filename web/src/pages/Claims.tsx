import { useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, DataTable, Field, InlineNote, PageHeader } from '../components/common';
import { dateTime, downloadFile, money } from '../lib/format';
import { filingCommitment, nextNonce, normalizeDigest, simplePlan } from '../lib/plans';
import { encryptBytes, encryptEvidence, evidenceUrl, type EncryptedEvidence, type StoredEvidenceVersion } from '../lib/evidence';
import { admittedForIncident, claimFundingPeriodForFiling, claimWhitelistAgeWarning, periodIdForTimestamp } from '../lib/claims';
import type { Claim } from '../types';

export function Claims() {
  const app = useApp(); const s = app.snapshot!;
  const [showFile, setShowFile] = useState(false);
  const payout = (claim: Claim) => {
    if (!claim.claimantIds.includes(s.currentMemberId)) { app.setToast('Only the connected entitled claimant may trigger this award.'); return; }
    app.openTransaction(simplePlan('A20', `Collect claim #${claim.id} award`, 'claimPayout', [claim.fundingPeriodId], ['Only your connected claimant key can collect this award, once. The full period award must be funded or protected at termination.'], ['A successful payout is final; unclaimed entitlement does not expire.'], { functionSignature: 'claimPayout(uint256)', buckets: [{ label: 'Claim liability → your wallet', amount: claim.award }] }));
  };
  return <>
    <PageHeader eyebrow="Evidence-backed community decisions" title="Claims" description="A paid claim is the community’s financially backed agreement that a grievance is real. Its size reflects collective commitment, not lost revenue." actions={<Button onClick={() => setShowFile(value => !value)}>{showFile ? 'Close filing form' : '+ File a claim'}</Button>} />
    <InlineNote tone="info" title="What validity means">After reviewing the evidence, the community concludes that the platform’s action was wrong under its own rules or the law. Filing is open throughout Stage 2; whitelisting closes at the end of day 15.</InlineNote>
    {showFile && <ClaimComposer onDone={() => setShowFile(false)} />}
    <Card title="Claim register" subtitle="One period CR is split among all frozen whitelisted claimants. Awards use floor shares with residue to the lowest claimant IDs.">
      <DataTable rows={s.claims} getRowId={c => c.id} exportName="public-claims" initialSort="id" emptyTitle="No claims filed" columns={[
        { key: 'id', label: 'Claim', render: c => <button className="link-button" onClick={() => app.openClaim(c.id)}>#{c.id}</button>, sortValue: c => c.id, csv: c => c.id },
        { key: 'title', label: 'Grievance', render: c => <div><strong>{c.title}</strong><small>{c.claimantIds.length} claimant{c.claimantIds.length === 1 ? '' : 's'} · v{c.currentEvidenceVersion}</small></div>, sortValue: c => c.title, csv: c => c.title },
        { key: 'status', label: 'Status', render: c => <Badge tone={c.status === 'PAID' ? 'green' : c.status === 'BLOCKED' ? 'red' : c.status === 'FILED' ? 'amber' : 'blue'}>{c.status}</Badge>, sortValue: c => c.status, csv: c => c.status },
        { key: 'award', label: 'Period award', render: c => money(c.award, s.tokenSymbol), sortValue: c => Number(BigInt(c.award)), csv: c => c.award },
        { key: 'funded', label: 'Funded', render: c => <span className={BigInt(c.funded) < BigInt(c.award) ? 'text-amber' : ''}>{money(c.funded, s.tokenSymbol)}</span>, sortValue: c => Number(BigInt(c.funded)), csv: c => c.funded },
        { key: 'incident', label: 'Incident', render: c => dateTime(c.incidentAt), sortValue: c => c.incidentAt, csv: c => c.incidentAt },
        { key: 'filed', label: 'Filed', render: c => dateTime(c.filedAt), sortValue: c => c.filedAt, csv: c => c.filedAt },
        { key: 'actions', label: '', render: c => <div className="row-actions"><Button variant="ghost" onClick={() => app.openClaim(c.id)}>Review</Button>{c.status !== 'PAID' && c.claimantIds.includes(s.currentMemberId) && ['FINALIZING','WHITELISTED'].includes(c.status) && <Button variant="secondary" onClick={() => payout(c)}>Collect my award</Button>}</div> },
      ]} />
    </Card>
  </>;
}


function ClaimComposer({ onDone }: { onDone: () => void }) {
  const app = useApp(); const s = app.snapshot!;
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(''); const [summary, setSummary] = useState('');
  const [incidentLocal, setIncidentLocal] = useState(''); const [coClaimants, setCoClaimants] = useState('');
  const [url, setUrl] = useState(''); const [passphrase, setPassphrase] = useState('');
  const [evidenceHash, setEvidenceHash] = useState(''); const [encryptedEvidence, setEncryptedEvidence] = useState<EncryptedEvidence>(); const [originalFileName, setOriginalFileName] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const processFile = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMessage('');
    try {
      if (passphrase.length < 10) throw new Error('Use a passphrase of at least 10 characters for private evidence.');
      const result = await encryptEvidence(file, passphrase);
      setEvidenceHash(result.hash); setEncryptedEvidence(result.encrypted); setOriginalFileName(file.name); setMessage(`Encrypted locally. SHA-256 ${result.hash}`);
      downloadFile(`${file.name}.tanda.enc`, JSON.stringify(result.encrypted, null, 2), 'application/json');
      const destination = evidenceUrl(s.evidenceBaseUrl, result.hash); if (destination) setUrl(destination);
    } catch (err) { setMessage(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };
  const commit = async () => {
    try {
      if (!title.trim() || !summary.trim() || !evidenceHash || !incidentLocal) throw new Error('Title, narrative, incident date/time and an evidence commitment are required.');
      const incidentAt = Math.floor(new Date(incidentLocal).getTime() / 1000);
      if (!Number.isFinite(incidentAt) || incidentAt > Math.floor(Date.now() / 1000)) throw new Error('Incident date/time must be valid and not in the future.');
      if (!admittedForIncident(s.members.find(m => m.id === s.currentMemberId)?.admittedAt, incidentAt)) throw new Error('The incident predates your completed admission.');
      const addresses = coClaimants.split(/[,\n]+/).map(v => v.trim()).filter(Boolean);
      for (const address of addresses) {
        const member = s.members.find(m => m.address.toLowerCase() === address.toLowerCase());
        if (!member || !admittedForIncident(member.admittedAt, incidentAt)) throw new Error(`Co-claimant ${address} was not admitted on the incident date.`);
      }
      const finalHash = normalizeDigest(evidenceHash, 'evidenceHash');
      const incidentPeriodId = periodIdForTimestamp(incidentAt, s.timeZone);
      const fundingPeriodId = claimFundingPeriodForFiling(s.stage, s.currentPeriodId);
      const filingPayload = { incidentPeriodId, incidentAt, coClaimants: addresses, evidenceHash: finalHash, evidenceVersion: 1, title: title.trim(), narrative: summary.trim(), url: url.trim() };
      if (passphrase.length < 10) throw new Error('Use a passphrase of at least 10 characters to preserve the canonical filing manifest.');
      const filingManifest = await encryptBytes(new TextEncoder().encode(JSON.stringify(filingPayload)), passphrase);
      const filingHash = filingCommitment(filingPayload);
      const filing = { incidentPeriodId, incidentAt, coClaimants: addresses, evidenceHash: finalHash, evidenceVersion: 1, filingHash, nonce: nextNonce(s) };
      const warning = claimWhitelistAgeWarning(incidentAt, Math.floor(Date.now() / 1000));
      const storedVersion: StoredEvidenceVersion = { claimId: 0, version: 1, evidenceHash: finalHash, filingHash, amendedBy: s.memberAddress, amendedAt: new Date().toISOString(), encrypted: encryptedEvidence, filingManifestEncrypted: filingManifest.encrypted, originalFileName: originalFileName || 'evidence.bin', url: url.trim() || undefined, label: title.trim() };
      app.openTransaction(simplePlan('A10', `File claim · ${title}`, 'fileClaimCommitment', [filing], [
        `Funding/whitelisting period: ${fundingPeriodId}. Incident period: ${incidentPeriodId}.`,
        'Filing commits evidence but does not whitelist or fund the claim. Whitelisting closes at the end of Stage 2A.',
        warning || 'The 36-day incident-to-whitelist limit is a charter norm, not a contract rule. The app flags but does not block.',
        'Private evidence stays encrypted on your device. Version 1 is retained; pre-whitelist amendments create separate versions.',
      ], ['A commitment cannot be silently substituted. Whitelisting freezes the exact reviewed version.'], { buckets: [{ label: 'Evidence commitment on chain · no funds move', amount: '0' }], metadata: { evidenceVersion: storedVersion } }));
      onDone();
    } catch (err) { setMessage(err instanceof Error ? err.message : String(err)); }
  };
  return <Card title="Commit a claim filing" subtitle="Off-chain evidence adapter · no TandaPay evidence service is operated.">
    <div className="form-grid"><Field label="Grievance title"><input value={title} onChange={e => setTitle(e.target.value)} /></Field><Field label="Incident date and time" hint="Required actual incident time in your browser's local timezone. Filing time is recorded separately."><input type="datetime-local" value={incidentLocal} onChange={e => setIncidentLocal(e.target.value)} /></Field><Field label="Narrative"><textarea rows={4} value={summary} onChange={e => setSummary(e.target.value)} /></Field><Field label="Co-claimant addresses" hint="Comma-separated eligible covered members admitted on the incident date; signer is included automatically."><input value={coClaimants} onChange={e => setCoClaimants(e.target.value)} /></Field><Field label="Evidence URL" hint="Community-selected storage. Leave blank for a local encrypted file."><input value={url} onChange={e => setUrl(e.target.value)} /></Field><Field label="Evidence passphrase" hint="Used only in this browser for AES-256-GCM encryption. Never sent to a server."><input type="password" value={passphrase} onChange={e => setPassphrase(e.target.value)} autoComplete="new-password" /></Field></div>
    <div className="file-row"><input ref={fileRef} type="file" onChange={e => void processFile(e.target.files?.[0])} /><Button variant="secondary" disabled={busy || !passphrase} onClick={() => void processFile(fileRef.current?.files?.[0])}>{busy ? 'Encrypting…' : 'Encrypt & hash evidence'}</Button></div>
    <Field label="Evidence hash"><input value={evidenceHash} onChange={e => setEvidenceHash(e.target.value)} placeholder="0x… SHA-256" /></Field>
    {message && <p role="status">{message}</p>}
    <div className="button-row"><Button variant="ghost" onClick={onDone}>Cancel</Button><Button onClick={() => void commit()}>Review commitment</Button></div>
  </Card>;
}
