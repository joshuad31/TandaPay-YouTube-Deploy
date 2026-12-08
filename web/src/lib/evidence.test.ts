import { afterEach, describe, expect, it, vi } from 'vitest';
import { filingCommitment } from './plans';
import { encryptBytes, loadEvidenceVersions, openStoredEvidenceVersion, openStoredReviewedBundle, saveEvidenceVersion, sha256, verifyEvidenceUrl, type StoredEvidenceVersion } from './evidence';
import { reviewedBundleCommitment } from './claim-review';
import { mockClaims } from '../data/mock';

afterEach(() => vi.unstubAllGlobals());

function installStorage() {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) || null, setItem: (key: string, value: string) => values.set(key, value) });
}

async function record(version: number, text: string, payload: Record<string, unknown>): Promise<StoredEvidenceVersion> {
  const evidence = await encryptBytes(new TextEncoder().encode(text), 'correct horse battery staple');
  const manifest = await encryptBytes(new TextEncoder().encode(JSON.stringify(payload)), 'correct horse battery staple');
  return { claimId: 77, version, evidenceHash: evidence.hash, filingHash: filingCommitment(payload), amendedBy: '0x0000000000000000000000000000000000000077', amendedAt: new Date(0).toISOString(), encrypted: evidence.encrypted, filingManifestEncrypted: manifest.encrypted, originalFileName: `v${version}.txt` };
}

describe('verifyEvidenceUrl', () => {
  it('accepts bytes matching the committed hash', async () => {
    const bytes = new TextEncoder().encode('version one');
    const hash = await sha256(bytes);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(bytes)));
    await expect(verifyEvidenceUrl('https://example.test/v1', hash)).resolves.toBe(true);
  });
  it('rejects changed bytes at the same URL', async () => {
    const hash = await sha256(new TextEncoder().encode('version one'));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new TextEncoder().encode('version two'))));
    await expect(verifyEvidenceUrl('https://example.test/v1', hash)).resolves.toBe(false);
  });
});

describe('trusted local evidence archive', () => {
  it('rejects replacement when both local bytes and the local expected hash are replaced', async () => {
    const payload = { claimId: 77, evidenceVersion: 1, title: 'Original', narrative: 'Original narrative' };
    const trusted = await record(1, 'original bytes', payload);
    const replacement = await encryptBytes(new TextEncoder().encode('replacement bytes'), 'correct horse battery staple');
    const forged: StoredEvidenceVersion = { ...trusted, encrypted: replacement.encrypted, evidenceHash: replacement.hash };
    await expect(openStoredEvidenceVersion(forged, 'correct horse battery staple', trusted.evidenceHash, trusted.filingHash)).rejects.toThrow(/on-chain evidence hash/);
  });

  it('retains and opens a local-only original and intermediate amendments after whitelisting', async () => {
    installStorage();
    const payloads = [
      { claimId: 77, evidenceVersion: 1, title: 'Original', narrative: 'Original narrative' },
      { claimId: 77, previousVersion: 1, evidenceVersion: 2, title: 'Original', narrative: 'First amendment' },
      { claimId: 77, previousVersion: 2, evidenceVersion: 3, title: 'Original', narrative: 'Final amendment' },
    ];
    const versions = [
      await record(1, 'original document', payloads[0]),
      await record(2, 'first amendment', payloads[1]),
      await record(3, 'final amendment', payloads[2]),
    ];
    for (const version of versions) saveEvidenceVersion(8453, '0xCommunity', version);
    expect(loadEvidenceVersions(8453, '0xCommunity', 77).map(item => item.version)).toEqual([1, 2, 3]);
    for (const version of versions) {
      const opened = await openStoredEvidenceVersion(version, 'correct horse battery staple', version.evidenceHash, version.filingHash);
      expect(new TextDecoder().decode(opened.evidence)).toBe(version.version === 1 ? 'original document' : version.version === 2 ? 'first amendment' : 'final amendment');
      expect(JSON.parse(new TextDecoder().decode(opened.filingManifest))).toEqual(payloads[version.version - 1]);
    }
  });

  it('rejects a canonical filing manifest that no longer matches the on-chain filing hash', async () => {
    const payload = { claimId: 77, evidenceVersion: 1, title: 'Original', narrative: 'Original narrative' };
    const trusted = await record(1, 'original bytes', payload);
    const tampered = await record(1, 'original bytes', { ...payload, narrative: 'Tampered narrative' });
    const forged: StoredEvidenceVersion = { ...trusted, filingManifestEncrypted: tampered.filingManifestEncrypted };
    await expect(openStoredEvidenceVersion(forged, 'correct horse battery staple', trusted.evidenceHash, trusted.filingHash)).rejects.toThrow(/filing hash/);
  });

  it('verifies frozen private bytes against the trusted bundle despite substituted local hashes', async () => {
    const payload = { claimId: 77, previousVersion: 2, evidenceVersion: 3, title: 'Original', narrative: 'Final amendment' };
    const stored = await record(3, 'final document', payload);
    const salt = `0x${'b'.repeat(64)}`;
    const claim = { ...structuredClone(mockClaims[0]), id: 77, frozenEvidenceVersion: 3 };
    const trustedBundle = reviewedBundleCommitment(claim, 3, stored.evidenceHash, stored.filingHash, salt);
    const reviewed = { ...stored, reviewSalt: salt };
    const opened = await openStoredReviewedBundle(reviewed, 'correct horse battery staple', claim, trustedBundle);
    expect(new TextDecoder().decode(opened.evidence)).toBe('final document');
    const replacement = await encryptBytes(new TextEncoder().encode('substituted document'), 'correct horse battery staple');
    const forged = { ...reviewed, evidenceHash: replacement.hash, encrypted: replacement.encrypted };
    await expect(openStoredReviewedBundle(forged, 'correct horse battery staple', claim, trustedBundle)).rejects.toThrow(/trusted frozen bundle/);
  });

  it('reports legacy records without a canonical manifest as unavailable', async () => {
    const payload = { claimId: 77, evidenceVersion: 1 };
    const trusted = await record(1, 'original bytes', payload);
    const legacy = { ...trusted, filingManifestEncrypted: undefined };
    await expect(openStoredEvidenceVersion(legacy, 'correct horse battery staple', trusted.evidenceHash, trusted.filingHash)).rejects.toThrow(/Legacy local record/);
  });
});

