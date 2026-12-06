import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMockSnapshot, mockClaims } from '../data/mock';

const { app } = vi.hoisted(() => ({ app: { snapshot: null as unknown, selectedClaimId: 104 as number | null, openTransaction: vi.fn(), setToast: vi.fn(), setPage: vi.fn() } }));
vi.mock('../store/AppContext', () => ({ useApp: () => app }));

import { ClaimReview } from './ClaimReview';

function fixture(status: 'FILED' | 'WHITELISTED' = 'FILED', currentMemberId = 2) {
  const snapshot = createMockSnapshot();
  const claim = structuredClone(mockClaims[0]);
  claim.filerMemberId = currentMemberId;
  claim.claimantIds = status === 'FILED' ? [currentMemberId] : [2];
  claim.status = status;
  if (status === 'WHITELISTED') { claim.frozenEvidenceVersion = 2; claim.frozenEvidenceHash = claim.currentEvidenceHash; claim.frozenFilingHash = claim.currentFilingHash; }
  snapshot.claims = [claim]; snapshot.currentMemberId = currentMemberId; snapshot.memberAddress = snapshot.members.find(member => member.id === currentMemberId)!.address; snapshot.stage = 'STAGE_2A';
  app.snapshot = snapshot; app.selectedClaimId = claim.id;
  return snapshot;
}

describe('ClaimReview component rendering', () => {
  it('renders an existing filed claim with amendment, history and whitelist-review controls', () => {
    const snapshot = fixture();
    const html = renderToStaticMarkup(<ClaimReview />);
    expect(html).toContain(snapshot.claims[0].title);
    expect(html).toContain('Amend before whitelisting');
    expect(html).toContain('Version history');
    expect(html).toContain('Secretary whitelist review');
    expect(html).toContain('Mark v1 reviewed');
    expect(html).toContain('Whitelist reviewed v1');
    expect(html).toContain('Open / verify selected version');
  });

  it('keeps original and intermediate history viewable after whitelisting', () => {
    fixture('WHITELISTED');
    const html = renderToStaticMarkup(<ClaimReview />);
    expect(html).toContain('Version 1');
    expect(html).toContain('Version 2');
    expect(html).toContain('Open / verify selected version');
    expect(html).not.toContain('Amend before whitelisting');
  });

  it('does not expose plaintext retrieval or secretary/filer controls to a redacted member', () => {
    const snapshot = fixture('FILED', 4);
    snapshot.claims[0].filerMemberId = 6; snapshot.claims[0].claimantIds = [6];
    const html = renderToStaticMarkup(<ClaimReview />);
    expect(html).toContain('Redacted member view');
    expect(html).not.toContain('Evidence passphrase');
    expect(html).not.toContain('Open / verify selected version');
    expect(html).not.toContain('Amend before whitelisting');
    expect(html).not.toContain('Secretary whitelist review');
  });
});
