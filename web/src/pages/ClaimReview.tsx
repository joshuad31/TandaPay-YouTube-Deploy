import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, Field, InlineNote, PageHeader } from '../components/common';
import { dateTime, money, safeUrl } from '../lib/format';
import { filingCommitment, finalizePlan, nextNonce, normalizeDigest, simplePlan } from '../lib/plans';

export function ClaimReview() {
  const app = useApp(); const s = app.snapshot!;
  const claim = s.claims.find(c => c.id === app.selectedClaimId) || s.claims[0];
  const [review, setReview] = useState(''); const [writeup, setWriteup] = useState('');
  if (!claim) return <><PageHeader title="Claim review" description="Select a claim from the register." /><Card><Button onClick={() => app.setPage('claims')}>Back to claims</Button></Card></>;
  const isSecretary = s.memberAddress.toLowerCase() === s.secretary.address.toLowerCase();
  const isClaimant = claim.claimantIds.includes(s.currentMemberId); const unredacted = isSecretary || isClaimant;
  const frozen = s.claims.filter(c => c.incidentPeriodId === claim.incidentPeriodId && ['WHITELISTED','FINALIZING','PAID'].includes(c.status));
  const ids = frozen.map(c => c.id); const corpus = new URL(safeUrl(s.corpusUrl) || 'https://notebooklm.google.com/'); corpus.searchParams.set('q', claim.corpusQuery || claim.title);
  return <>
    <div className="no-print"><PageHeader eyebrow={`Claim #${claim.id} · Incident period ${claim.incidentPeriodId}`} title={claim.title} description={`Filed ${dateTime(claim.filedAt)} · Evidence version ${claim.evidenceVersion}`} actions={<><Button variant="secondary" onClick={() => window.print()}>Print claim record</Button><Button variant="ghost" onClick={() => app.setPage('claims')}>← All claims</Button></>} />
    <InlineNote tone="info" title="Community meaning">A paid claim is the community’s financially backed agreement that the grievance is real. Payout size reflects collective commitment, not the claimant’s loss.</InlineNote></div>
    <div className="review-grid">
      <div className="stack">
        <Card title="Evidence packet" subtitle={unredacted ? 'Unredacted view · claimant/secretary role' : 'Redacted member view'} actions={<Badge tone={unredacted ? 'amber' : 'blue'}>{unredacted ? 'Unredacted' : 'Redacted'}</Badge>}>
          <p className="claim-summary">{claim.summary}</p><div className="hash-box"><span>Committed evidence hash</span><code>{claim.evidenceHash}</code></div>
          <div className="evidence-list">{claim.evidenceUrls.map((item, i) => { const url = safeUrl(item.url); return <div className="evidence-item" key={i}><span className="file-icon">▧</span><div><strong>{item.label}</strong><small>{item.encrypted ? 'AES-GCM encrypted · access controlled by community adapter' : url ? 'Public or redacted evidence link' : 'Local encrypted evidence'}</small></div>{url && !item.encrypted ? <a href={url} target="_blank" rel="noreferrer">Open ↗</a> : <Badge tone="neutral">Protected</Badge>}</div>; })}</div>
          <p className="muted">Deletion removes access but never rewrites the committed history. Evidence storage is chosen by each deploying community.</p>
        </Card>
        <Card title="Corpus & comparable rules" subtitle="Test the grievance against the community’s law, Terms of Service, guidelines and jurisprudence corpus."><a className="corpus-link" href={corpus.toString()} target="_blank" rel="noreferrer"><span>◇</span><div><strong>Open NotebookLM corpus</strong><small>Query: {claim.corpusQuery || claim.title}</small></div><span>↗</span></a></Card>
        <Card title="Claimants & responses"><div className="claimants">{claim.claimantIds.map(id => { const member = s.members.find(m => m.id === id); return <div key={id}><span className="avatar small">{member?.name.split(' ').map(n => n[0]).join('') || id}</span><div><strong>{member?.name || `Member ${id}`}</strong><small>Member #{id} · {member?.subgroupId ? `Subgroup ${member.subgroupId}` : 'Regrouping'}</small></div></div>; })}</div><div className="response-summary"><div><strong>{claim.finalizedBy.length}</strong><span>Finalized</span></div><div><strong>{claim.defectedBy.length}</strong><span>Defected</span></div><div><strong>{claim.status}</strong><span>Status</span></div></div></Card>
      </div>

      <div className="stack">
        <Card title="Decision & consequences" subtitle={s.stage === 'STAGE_3' ? 'One outcome covers every claim in the frozen set.' : 'Decisions open in Stage 3. Silence finalizes at close.'}>
          <div className="award-box"><span>Frozen award</span><strong>{money(claim.award, s.tokenSymbol)}</strong><small>Funded {money(claim.funded, s.tokenSymbol)} · no partial payout</small></div>
          <div className="ledger-lines"><div><span>Frozen claims in this period</span><strong>{ids.length ? ids.map(id => `#${id}`).join(', ') : 'Not frozen'}</strong></div><div><span>Period CR</span><strong>{money(s.cr, s.tokenSymbol)}</strong></div><div><span>Your savings</span><strong>{money(s.savings, s.tokenSymbol)}</strong></div></div>
          {s.stage === 'STAGE_3' && ids.length > 0 ? <div className="stack"><Button onClick={() => app.openTransaction(finalizePlan(s, ids))}>Finalize all {ids.length} claims</Button><Button variant="danger" onClick={() => app.openTransaction(simplePlan('A13', 'Defect from all period claims and exit', 'defect', [claim.incidentPeriodId, ids, nextNonce(s)], ['You will permanently exit and be counted once for this period.', 'All your own funds return immediately; shortfall allocation waits until Stage 3 close.'], ['Defection cannot be reversed.'], { buckets: [{ label: 'All own funds → your wallet', amount: (BigInt(s.savings) + BigInt(s.premiumBase) + BigInt(s.refundCredit)).toString() }] }))}>Defect & exit</Button><Button variant="ghost" onClick={() => app.setPage('stage3')}>Do nothing (finalizes)</Button></div> : <InlineNote tone="warning" title="No decision yet">At Stage 3 close, every covered non-defector finalizes by silence. The only exit during the finalize window is defection.</InlineNote>}
        </Card>
        {isSecretary && claim.status === 'FILED' && s.stage === 'STAGE_2A' && <Card title="Secretary whitelist review" subtitle="Stage 2A only. Whitelisting freezes evidence and claimants."><Field label="Review hash or note"><input value={review} onChange={e => setReview(e.target.value)} /></Field><Field label="Write-up hash or note"><input value={writeup} onChange={e => setWriteup(e.target.value)} /></Field><Button onClick={() => { try { const reviewHash = normalizeDigest(review, 'review'); const writeupHash = normalizeDigest(writeup, 'writeup'); const leaderReviewHash = filingCommitment({ reviewHash, writeupHash }); app.openTransaction(simplePlan('A11', `Whitelist claim #${claim.id}`, 'whitelistClaim', [claim.id, reviewHash, writeupHash, leaderReviewHash, nextNonce(s)], ['The claimant set and evidence become immutable. Awards are computed only when the full set freezes at day 16.', 'The secretary may whitelist their own claim; the charter calls for consultation with other subgroup leaders.'], ['Whitelisting cannot be cancelled.'], { buckets: [{ label: 'No funds move', amount: '0' }] })); } catch (err) { app.setToast(err instanceof Error ? err.message : String(err)); } }}>Review & whitelist</Button></Card>}
        <Card title="Settled protocol rules"><ul className="check-list"><li>One period CR is split across all unique whitelisted claimants.</li><li>Floor equal awards; residual minor units go to lowest claimant IDs.</li><li>Fracture threshold is 12% of the fixed covered denominator.</li><li>A member has one outcome per incident period, not one per claim.</li></ul></Card>
      </div>
    </div>
  </>;
}
