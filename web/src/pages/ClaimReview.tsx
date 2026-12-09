import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, Field, InlineNote, PageHeader } from '../components/common';
import { dateTime, downloadFile, money, safeUrl } from '../lib/format';
import { filingCommitment, finalizePlan, nextNonce, normalizeDigest, simplePlan } from '../lib/plans';
import { claimWhitelistAgeWarning } from '../lib/claims';
import { reviewedTupleForVersion, reviewedTupleIsCurrent, whitelistArgs, type ReviewedClaimTuple } from '../lib/claim-review';
import { encryptBytes, encryptEvidence, fetchVerifiedEvidenceBytes, loadEvidenceVersions, openStoredEvidenceVersion, openStoredFilingManifest, openStoredReviewedBundle, parseEvidencePacket, saveEvidenceVersion, type EncryptedEvidence, type StoredEvidenceVersion } from '../lib/evidence';

export function ClaimReview() {
  const app = useApp(); const s = app.snapshot!;
  const claim = s.claims.find(c => c.id === app.selectedClaimId) || s.claims[0];
  const [review, setReview] = useState(''); const [writeup, setWriteup] = useState('');
  const [selectedVersion, setSelectedVersion] = useState(1);
  const [reviewedTuple, setReviewedTuple] = useState<ReviewedClaimTuple | null>(null);
  const [archive, setArchive] = useState<StoredEvidenceVersion[]>([]);
  const [passphrase, setPassphrase] = useState(''); const [reviewSalt, setReviewSalt] = useState(''); const [amendmentHash, setAmendmentHash] = useState(''); const [amendmentEncrypted, setAmendmentEncrypted] = useState<EncryptedEvidence>();
  const [amendmentUrl, setAmendmentUrl] = useState(''); const [amendmentFileName, setAmendmentFileName] = useState(''); const [message, setMessage] = useState(''); const fileRef = useRef<HTMLInputElement>(null); const packetRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!claim) return;
    setSelectedVersion(claim.frozenEvidenceVersion || claim.currentEvidenceVersion);
    setReviewedTuple(null);
    setArchive(loadEvidenceVersions(s.chainId, s.communityAddress, claim.id));
  }, [claim?.id, s.chainId, s.communityAddress]);
  useEffect(() => {
    if (!claim) return;
    setReviewedTuple(current => current && reviewedTupleIsCurrent(current, claim) ? current : null);
  }, [claim?.id, claim?.status, claim?.currentEvidenceVersion, claim?.currentEvidenceHash, claim?.currentFilingHash]);
  if (!claim) return <><PageHeader title="Claim review" description="Select a claim from the register." /><Card><Button onClick={() => app.setPage('claims')}>Back to claims</Button></Card></>;
  const isSecretary = s.memberAddress.toLowerCase() === s.secretary.address.toLowerCase();
  const isClaimant = claim.claimantIds.includes(s.currentMemberId); const isFiler = claim.filerMemberId === s.currentMemberId; const unredacted = isSecretary || isClaimant;
  const frozen = s.claims.filter(c => c.fundingPeriodId === claim.fundingPeriodId && ['WHITELISTED','FINALIZING','PAID'].includes(c.status));
  const ids = frozen.map(c => c.id); const corpus = new URL(safeUrl(s.corpusUrl) || 'https://notebooklm.google.com/'); corpus.searchParams.set('q', claim.corpusQuery || claim.title);
  const onChainVersion = claim.revisions.find(revision => revision.version === selectedVersion) || claim.revisions.at(-1)!;
  const reviewStale = Boolean(reviewedTuple && !reviewedTupleIsCurrent(reviewedTuple, claim));
  const whitelistPeriodReady = claim.fundingPeriodId === s.currentPeriodId;
  const storedVersion = archive.find(version => version.version === selectedVersion);
  const whitelistWarning = claimWhitelistAgeWarning(claim.incidentAt, Math.floor(Date.now() / 1000));
  const processAmendment = async (file?: File) => {
    if (!file) return; setMessage('');
    try {
      if (passphrase.length < 10) throw new Error('Use a passphrase of at least 10 characters.');
      const result = await encryptEvidence(file, passphrase); setAmendmentHash(result.hash); setAmendmentEncrypted(result.encrypted); setAmendmentFileName(file.name);
      downloadFile(`${file.name}.tanda.enc`, JSON.stringify(result.encrypted, null, 2), 'application/json'); setMessage(`Encrypted amendment SHA-256 ${result.hash}`);
    } catch (err) { setMessage(err instanceof Error ? err.message : String(err)); }
  };
  const amend = async () => {
    try {
      if (!amendmentHash || !amendmentEncrypted) throw new Error('Encrypt and hash the amendment first.');
      const previousVersion = Math.max(claim.currentEvidenceVersion, ...archive.map(item => item.version), 0);
      const newVersion = previousVersion + 1; const finalHash = normalizeDigest(amendmentHash, 'evidenceHash');
      const filingPayload = { domain: 'TandaPay.ClaimFiling.v1', claimId: claim.id, previousVersion, evidenceVersion: newVersion, evidenceHash: finalHash, incidentPeriodId: claim.incidentPeriodId, fundingPeriodId: claim.fundingPeriodId, incidentAt: claim.incidentAt, coClaimants: claim.claimantIds, title: claim.title, narrative: claim.summary, url: amendmentUrl };
      const canonicalBytes = new TextEncoder().encode(JSON.stringify(filingPayload));
      const filingManifest = await encryptBytes(canonicalBytes, passphrase);
      const filingHash = filingCommitment(filingPayload);
      const stored: StoredEvidenceVersion = { claimId: claim.id, version: newVersion, evidenceHash: finalHash, filingHash, amendedBy: s.memberAddress, amendedAt: new Date().toISOString(), encrypted: amendmentEncrypted, filingManifestEncrypted: filingManifest.encrypted, originalFileName: amendmentFileName || 'amendment.bin', url: amendmentUrl || undefined, label: `${claim.title} · v${newVersion}` };
      saveEvidenceVersion(s.chainId, s.communityAddress, stored);
      setArchive(loadEvidenceVersions(s.chainId, s.communityAddress, claim.id));
      setSelectedVersion(newVersion); setReviewedTuple(null);
      downloadFile(`claim-${claim.id}-v${newVersion}-private-packet.json`, JSON.stringify(stored, null, 2), 'application/json');
      app.setToast(`Private v${newVersion} saved locally. Export the encrypted packet for authorized handoff; no chain transaction or amendment event was created.`);
    } catch (err) { app.setToast(err instanceof Error ? err.message : String(err)); }
  };
  const importPacket = async (file?: File) => {
    if (!file) return;
    try {
      const packet = parseEvidencePacket(await file.text(), claim.id);
      saveEvidenceVersion(s.chainId, s.communityAddress, packet);
      setArchive(loadEvidenceVersions(s.chainId, s.communityAddress, claim.id));
      setSelectedVersion(packet.version); setReviewedTuple(null);
      app.setToast(`Imported encrypted packet v${packet.version}. Bytes remain unverified until opened against the original or frozen commitment.`);
    } catch (err) { app.setToast(err instanceof Error ? err.message : String(err)); }
  };
  const openStored = async () => {
    try {
      if (!storedVersion) throw new Error('No local archive record is available for this version; historical content cannot be retrieved.');
      const evidenceName = storedVersion.originalFileName || `claim-${claim.id}-v${selectedVersion}.bin`;
      if (storedVersion.encrypted && claim.frozenBundleHash && selectedVersion === claim.frozenEvidenceVersion) {
        const opened = await openStoredReviewedBundle(storedVersion, passphrase, claim, claim.frozenBundleHash);
        downloadFile(evidenceName, Uint8Array.from(opened.evidence).buffer, 'application/octet-stream');
        downloadFile(`claim-${claim.id}-v${selectedVersion}-filing.json`, Uint8Array.from(opened.filingManifest).buffer, 'application/json');
        app.setToast(`Verified and downloaded frozen v${selectedVersion} against the trusted on-chain bundle commitment.`);
        return;
      }
      if (storedVersion.encrypted) {
        const opened = await openStoredEvidenceVersion(storedVersion, passphrase, onChainVersion.evidenceHash, onChainVersion.filingHash);
        downloadFile(evidenceName, Uint8Array.from(opened.evidence).buffer, 'application/octet-stream');
        downloadFile(`claim-${claim.id}-v${selectedVersion}-filing.json`, Uint8Array.from(opened.filingManifest).buffer, 'application/json');
        app.setToast(`Verified and downloaded v${selectedVersion} evidence and canonical filing against the on-chain commitments.`);
        return;
      }
      if (!storedVersion.url) throw new Error('No local encrypted copy or URL is available for this version.');
      const filing = await openStoredFilingManifest(storedVersion, passphrase, onChainVersion.filingHash);
      const evidence = await fetchVerifiedEvidenceBytes(safeUrl(storedVersion.url), onChainVersion.evidenceHash, passphrase);
      downloadFile(evidenceName, Uint8Array.from(evidence).buffer, 'application/octet-stream');
      downloadFile(`claim-${claim.id}-v${selectedVersion}-filing.json`, Uint8Array.from(filing.filingManifest).buffer, 'application/json');
      app.setToast(`Verified and downloaded v${selectedVersion} URL evidence and canonical filing against the on-chain commitments.`);
    } catch (err) { app.setToast(err instanceof Error ? err.message : String(err)); }
  };
  const markReviewed = () => {
    try {
      const tuple = reviewedTupleForVersion(claim, selectedVersion, reviewSalt);
      if (storedVersion) { saveEvidenceVersion(s.chainId, s.communityAddress, { ...storedVersion, reviewSalt }); setArchive(loadEvidenceVersions(s.chainId, s.communityAddress, claim.id)); }
      setReviewedTuple(tuple);
    } catch (err) { app.setToast(err instanceof Error ? err.message : String(err)); }
  };
  const whitelist = () => {
    try {
      if (!reviewedTuple) throw new Error('Select a retained version and explicitly mark it reviewed first.');
      if (reviewStale || !reviewedTupleIsCurrent(reviewedTuple, claim)) throw new Error('A newer amendment exists. Select and review the new version explicitly.');
      if (!whitelistPeriodReady) throw new Error('The claim targets a different funding period. Wait for that period’s Stage 2A and refresh the review.');
      const reviewHash = normalizeDigest(review, 'review'); const writeupHash = normalizeDigest(writeup, 'writeup'); const leaderReviewHash = filingCommitment({ reviewHash, writeupHash });
      const deadline = Math.floor(Date.now() / 1000) + 900;
      const args = whitelistArgs(reviewedTuple, reviewHash, writeupHash, leaderReviewHash, nextNonce(s), deadline);
      app.openTransaction(simplePlan('A11', `Whitelist claim #${claim.id} v${reviewedTuple.version}`, 'whitelistClaim', args, [whitelistWarning || 'The exact reviewed private bundle commitment becomes immutable.', 'The claimant set and funding period become immutable. Awards are computed only when the full set freezes at day 16.'], ['Whitelisting cannot be cancelled or amended afterward.'], { functionSignature: 'whitelistClaim(uint256,uint32,bytes32,bytes32,bytes32,bytes32,uint256,uint64)', buckets: [{ label: 'No funds move', amount: '0' }], metadata: { reviewedClaim: reviewedTuple } }));
    } catch (err) { app.setToast(err instanceof Error ? err.message : String(err)); }
  };
  return <>
    <div className="no-print"><PageHeader eyebrow={`Claim #${claim.id} · Incident period ${claim.incidentPeriodId} · Funding period ${claim.fundingPeriodId}`} title={claim.title} description={`Incident ${dateTime(claim.incidentAt)} · Filed ${dateTime(claim.filedAt)} · Current v${claim.currentEvidenceVersion}`} actions={<><Button variant="secondary" onClick={() => window.print()}>Print claim record</Button><Button variant="ghost" onClick={() => app.setPage('claims')}>← All claims</Button></>} />
    <InlineNote tone="info" title="Community meaning">A paid claim is the community’s financially backed agreement that a grievance is real. Payout size reflects collective commitment, not the claimant’s loss.</InlineNote></div>
    <div className="review-grid">
      <div className="stack">
        <Card title="Evidence packet" subtitle={unredacted ? 'Unredacted view · claimant/secretary role' : 'Redacted member view'} actions={<Badge tone={unredacted ? 'amber' : 'blue'}>{unredacted ? 'Unredacted' : 'Redacted'}</Badge>}>
          <p className="claim-summary">{claim.summary}</p>
          <Field label="Version history"><select value={selectedVersion} onChange={e => { setSelectedVersion(Number(e.target.value)); setReviewedTuple(null); }}>{claim.revisions.map(revision => <option key={revision.version} value={revision.version}>Version {revision.version}{revision.version === claim.currentEvidenceVersion ? ' · current' : ''}{revision.version === claim.frozenEvidenceVersion ? ' · frozen' : ''}</option>)}</select></Field>
          <div className="hash-box"><span>Committed evidence hash · v{selectedVersion}</span><code>{onChainVersion.evidenceHash}</code></div>
          <div className="hash-box"><span>Filing commitment</span><code>{onChainVersion.filingHash}</code></div>
          <p className="muted">Retained private version by {onChainVersion.amendedBy} at {dateTime(onChainVersion.amendedAt)}. Original and intermediate encrypted records remain downloadable when present; a hash alone does not host the document.</p>
          {unredacted && <div className="button-row"><Field label="Evidence passphrase"><input type="password" value={passphrase} onChange={e => setPassphrase(e.target.value)} /></Field><Button variant="secondary" onClick={() => void openStored()}>Open / verify selected version</Button></div>}
          {storedVersion?.url && <a href={safeUrl(storedVersion.url)} target="_blank" rel="noreferrer">Open stored version URL ↗</a>}
          {unredacted && <div className="file-row"><input ref={packetRef} type="file" accept="application/json,.json" onChange={e => void importPacket(e.target.files?.[0])} /><Button variant="secondary" onClick={() => void importPacket(packetRef.current?.files?.[0])}>Import encrypted packet</Button></div>}
        </Card>
        {isFiler && claim.status === 'FILED' && <Card title="Amend before whitelisting" subtitle="Only the original filer may amend evidence. Claimants, incident time and funding period are fixed.">
          <div className="form-grid"><Field label="Amendment URL"><input value={amendmentUrl} onChange={e => setAmendmentUrl(e.target.value)} /></Field><Field label="Encryption passphrase"><input type="password" value={passphrase} onChange={e => setPassphrase(e.target.value)} /></Field></div>
          <div className="file-row"><input ref={fileRef} type="file" onChange={e => void processAmendment(e.target.files?.[0])} /><Button variant="secondary" onClick={() => void processAmendment(fileRef.current?.files?.[0])}>Encrypt & hash amendment</Button></div>
          <Field label="Amendment evidence hash"><input value={amendmentHash} onChange={e => setAmendmentHash(e.target.value)} /></Field>
          {message && <p role="status">{message}</p>}<Button onClick={() => void amend()}>Review amendment to v{claim.currentEvidenceVersion + 1}</Button>
        </Card>}
        <Card title="Corpus & comparable rules" subtitle="Test the grievance against the community’s law, Terms of Service, guidelines and jurisprudence corpus."><a className="corpus-link" href={corpus.toString()} target="_blank" rel="noreferrer"><span>◇</span><div><strong>Open NotebookLM corpus</strong><small>Query: {claim.corpusQuery || claim.title}</small></div><span>↗</span></a></Card>
        <Card title="Claimants & responses"><div className="claimants">{claim.claimantIds.map(id => { const member = s.members.find(m => m.id === id); return <div key={id}><span className="avatar small">{member?.name.split(' ').map(n => n[0]).join('') || id}</span><div><strong>{member?.name || `Member ${id}`}</strong><small>Member #{id} · {member?.subgroupId ? `Subgroup ${member.subgroupId}` : 'Regrouping'}</small></div></div>; })}</div><div className="response-summary"><div><strong>{claim.finalizedBy.length}</strong><span>Finalized</span></div><div><strong>{claim.defectedBy.length}</strong><span>Defected</span></div><div><strong>{claim.status}</strong><span>Status</span></div></div></Card>
      </div>
      <div className="stack">
        <Card title="Decision & consequences" subtitle={s.stage === 'STAGE_3' ? 'One outcome covers every claim in the frozen funding period.' : 'Decisions open in Stage 3. Silence finalizes at close.'}>
          <div className="award-box"><span>Frozen award</span><strong>{money(claim.award, s.tokenSymbol)}</strong><small>Funded {money(claim.funded, s.tokenSymbol)} · claimant-only pull when settled</small></div>
          <div className="ledger-lines"><div><span>Frozen claims in this funding period</span><strong>{ids.length ? ids.map(id => `#${id}`).join(', ') : 'Not frozen'}</strong></div><div><span>Period CR</span><strong>{money(s.cr, s.tokenSymbol)}</strong></div><div><span>Your savings</span><strong>{money(s.savings, s.tokenSymbol)}</strong></div></div>
          {s.stage === 'STAGE_3' && ids.length > 0 ? <div className="stack"><Button onClick={() => app.openTransaction(finalizePlan(s, ids))}>Finalize all {ids.length} claims</Button><Button variant="danger" onClick={() => app.openTransaction(simplePlan('A13', 'Defect from all period claims and exit', 'defect', [claim.fundingPeriodId, ids, nextNonce(s)], ['You will permanently exit and be counted once for this funding period.', 'All your own funds return immediately; shortfall allocation waits until Stage 3 close.'], ['Defection cannot be reversed.'], { buckets: [{ label: 'All own funds → your wallet', amount: (BigInt(s.savings) + BigInt(s.premiumBase) + BigInt(s.refundCredit)).toString() }] }))}>Defect & exit</Button><Button variant="ghost" onClick={() => app.setPage('stage3')}>Do nothing (finalizes)</Button></div> : <InlineNote tone="warning" title="No decision yet">At Stage 3 close, every covered non-defector finalizes by silence. The only exit during the finalize window is defection.</InlineNote>}
        </Card>
        {isSecretary && claim.status === 'FILED' && s.stage === 'STAGE_2A' && <Card title="Secretary whitelist review" subtitle={`Stage 2A only. Explicitly review retained version ${selectedVersion}; whitelisting freezes that exact private bundle commitment.`}>
          {whitelistWarning && <InlineNote tone="warning" title="36-day charter warning">{whitelistWarning} The contract does not enforce this charter norm.</InlineNote>}
          {reviewStale && <InlineNote tone="warning" title="Review invalidated">A newer amendment arrived after your review. Select the new version and mark it reviewed again.</InlineNote>}
          <Field label="Private random review salt (32-byte hex)"><input value={reviewSalt} onChange={e => { setReviewSalt(e.target.value); setReviewedTuple(null); }} /></Field>
          <Button variant="ghost" onClick={() => setReviewSalt(`0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')}`)}>Generate new salt</Button>
          <Field label="Review hash or note"><input value={review} onChange={e => { setReview(e.target.value); setReviewedTuple(null); }} /></Field><Field label="Write-up hash or note"><input value={writeup} onChange={e => { setWriteup(e.target.value); setReviewedTuple(null); }} /></Field>
          <div className="button-row"><Button variant="secondary" onClick={markReviewed}>Mark v{selectedVersion} reviewed</Button><Button disabled={!reviewedTuple || reviewStale || !whitelistPeriodReady} onClick={whitelist}>Whitelist reviewed v{reviewedTuple?.version || selectedVersion}</Button></div>
          <p className="muted">Local-only boundary: another device needs the encrypted packet and review salt through an authorized handoff. The chain cannot identify the latest private draft or reconstruct missing bytes.</p>
        </Card>}
        <Card title="Settled protocol rules"><ul className="check-list"><li>At most three unique claimants per funding period; one CR is split across that set.</li><li>Floor equal awards; residual raw DAI units go to lowest claimant IDs.</li><li>Only the entitled connected claimant may pull their award, once, with no expiry.</li><li>Fracture threshold is 12% of the fixed covered denominator.</li><li>A member has one outcome per funding period, not one per claim.</li><li>Amendments are private encrypted records; whitelisting freezes the final reviewed bundle.</li></ul></Card>
      </div>
    </div>
  </>;
}
