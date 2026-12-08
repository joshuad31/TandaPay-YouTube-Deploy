const encoder = new TextEncoder();
import { filingCommitment } from './plans';
import { reviewedBundleCommitment } from './claim-review';
import type { Claim } from '../types';
const toBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function key(passphrase: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 210_000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function sha256(data: BufferSource) {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return `0x${Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')}`;
}
export interface EncryptedEvidence { version: 1; algorithm: 'AES-256-GCM'; kdf: 'PBKDF2-SHA256'; iterations: number; salt: string; iv: string; ciphertext: string; }
export async function encryptBytes(bytes: Uint8Array, passphrase: string): Promise<{ encrypted: EncryptedEvidence; hash: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(passphrase, salt), Uint8Array.from(bytes).buffer);
  return { hash: await sha256(Uint8Array.from(bytes).buffer), encrypted: { version: 1, algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: 210_000, salt: toBase64(salt), iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(cipher)) } };
}
export async function encryptEvidence(file: File, passphrase: string): Promise<{ encrypted: EncryptedEvidence; hash: string }> {
  return encryptBytes(new Uint8Array(await file.arrayBuffer()), passphrase);
}
export async function decryptEvidence(encrypted: EncryptedEvidence, passphrase: string): Promise<Uint8Array> {
  if (encrypted.version !== 1 || encrypted.algorithm !== 'AES-256-GCM') throw new Error('Unsupported evidence envelope');
  const salt = fromBase64(encrypted.salt); const iv = fromBase64(encrypted.iv);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(passphrase, salt), fromBase64(encrypted.ciphertext));
  return new Uint8Array(plain);
}
export function evidenceUrl(baseUrl: string, hash: string) {
  if (!baseUrl) return '';
  try { const url = new URL(baseUrl); url.pathname = `${url.pathname.replace(/\/$/, '')}/${hash}`; return url.toString(); }
  catch { return ''; }
}

export interface StoredEvidenceVersion {
  claimId: number;
  version: number;
  evidenceHash: string;
  filingHash: string;
  amendedBy: string;
  amendedAt: string;
  encrypted?: EncryptedEvidence;
  filingManifestEncrypted?: EncryptedEvidence;
  originalFileName?: string;
  url?: string;
  label?: string;
  reviewSalt?: string;
}

function archiveKey(chainId: number, communityAddress: string, claimId: number) {
  return `tandapay-evidence:${chainId}:${communityAddress.toLowerCase()}:${claimId}`;
}

export function saveEvidenceVersion(chainId: number, communityAddress: string, version: StoredEvidenceVersion): void {
  const key = archiveKey(chainId, communityAddress, version.claimId);
  const existing = loadEvidenceVersions(chainId, communityAddress, version.claimId).filter(item => item.version !== version.version);
  existing.push(version); existing.sort((a, b) => a.version - b.version);
  localStorage.setItem(key, JSON.stringify(existing));
}

export function parseEvidencePacket(text: string, expectedClaimId: number): StoredEvidenceVersion {
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error('Imported packet is not valid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Imported packet must be an object.');
  const packet = value as Record<string, unknown>;
  if (Number(packet.claimId) !== expectedClaimId || !Number.isInteger(Number(packet.version)) || Number(packet.version) < 1 || typeof packet.evidenceHash !== 'string' || typeof packet.filingHash !== 'string') throw new Error('Imported packet identity/version/hash fields are invalid.');
  return packet as unknown as StoredEvidenceVersion;
}

export function loadEvidenceVersions(chainId: number, communityAddress: string, claimId: number): StoredEvidenceVersion[] {
  try {
    const raw = localStorage.getItem(archiveKey(chainId, communityAddress, claimId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(item => item && Number.isInteger(item.version) && typeof item.evidenceHash === 'string') : [];
  } catch { return []; }
}

export interface OpenedEvidenceVersion {
  evidence: Uint8Array;
  filingManifest: Uint8Array;
  filingPayload: Record<string, unknown>;
}

export async function openStoredFilingManifest(version: StoredEvidenceVersion, passphrase: string, expectedFilingHash: string): Promise<{ filingManifest: Uint8Array; filingPayload: Record<string, unknown> }> {
  if (version.filingHash.toLowerCase() !== expectedFilingHash.toLowerCase()) throw new Error('Local archive metadata disagrees with the selected on-chain filing hash.');
  let manifestBytes: Uint8Array;
  if (version.filingManifestEncrypted) manifestBytes = await decryptEvidence(version.filingManifestEncrypted, passphrase);
  else throw new Error('Legacy local record has no canonical filing manifest; historical content cannot be verified or reconstructed.');
  let payload: unknown;
  try { payload = JSON.parse(new TextDecoder().decode(manifestBytes)); } catch { throw new Error('Canonical filing manifest is not valid JSON.'); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Canonical filing manifest must be an object.');
  if (filingCommitment(payload).toLowerCase() !== expectedFilingHash.toLowerCase()) throw new Error('Canonical filing manifest does not match the on-chain filing hash.');
  return { filingManifest: manifestBytes, filingPayload: payload as Record<string, unknown> };
}

export async function openStoredEvidenceVersion(version: StoredEvidenceVersion, passphrase: string, expectedEvidenceHash: string, expectedFilingHash: string): Promise<OpenedEvidenceVersion> {
  if (version.evidenceHash.toLowerCase() !== expectedEvidenceHash.toLowerCase()) throw new Error('Local archive metadata disagrees with the selected on-chain evidence hash.');
  if (!version.encrypted) throw new Error('No local ciphertext is available for this version.');
  const evidence = await decryptEvidence(version.encrypted, passphrase);
  if ((await sha256(evidence as unknown as BufferSource)).toLowerCase() !== expectedEvidenceHash.toLowerCase()) throw new Error('Decrypted evidence does not match the on-chain evidence hash.');
  const filing = await openStoredFilingManifest(version, passphrase, expectedFilingHash);
  return { evidence, ...filing };
}

export async function openStoredReviewedBundle(version: StoredEvidenceVersion, passphrase: string, claim: Claim, trustedBundleHash: string): Promise<OpenedEvidenceVersion> {
  if (!version.reviewSalt) throw new Error('The private review salt is unavailable; the frozen bundle cannot be verified.');
  if (!version.encrypted) throw new Error('No local ciphertext is available for the reviewed version.');
  const evidence = await decryptEvidence(version.encrypted, passphrase);
  const evidenceHash = await sha256(evidence as unknown as BufferSource);
  let manifestBytes: Uint8Array;
  if (version.filingManifestEncrypted) manifestBytes = await decryptEvidence(version.filingManifestEncrypted, passphrase);
  else throw new Error('No canonical filing manifest is available for the reviewed version.');
  let payload: unknown;
  try { payload = JSON.parse(new TextDecoder().decode(manifestBytes)); } catch { throw new Error('Canonical filing manifest is not valid JSON.'); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Canonical filing manifest must be an object.');
  const filingHash = filingCommitment(payload);
  const bundleHash = reviewedBundleCommitment(claim, claim.frozenEvidenceVersion || version.version, evidenceHash, filingHash, version.reviewSalt);
  if (bundleHash.toLowerCase() !== trustedBundleHash.toLowerCase()) throw new Error('Decrypted bytes/manifest do not match the trusted frozen bundle commitment.');
  return { evidence, filingManifest: manifestBytes, filingPayload: payload as Record<string, unknown> };
}

export async function verifyStoredEvidenceVersion(version: StoredEvidenceVersion, passphrase: string): Promise<boolean> {
  try { await openStoredEvidenceVersion(version, passphrase, version.evidenceHash, version.filingHash); return true; } catch { return false; }
}

export async function fetchVerifiedEvidenceBytes(url: string, expectedHash: string, passphrase = ''): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Evidence fetch failed: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (passphrase) {
    try {
      const parsed = JSON.parse(new TextDecoder().decode(bytes)) as EncryptedEvidence;
      if (parsed.algorithm === 'AES-256-GCM') {
        const plain = await decryptEvidence(parsed, passphrase);
        if ((await sha256(plain as unknown as BufferSource)).toLowerCase() === expectedHash.toLowerCase()) return plain;
        throw new Error('Hash mismatch: downloaded evidence does not match the on-chain commitment.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Hash mismatch')) throw err;
    }
  }
  if ((await sha256(bytes as unknown as BufferSource)).toLowerCase() !== expectedHash.toLowerCase()) throw new Error('Hash mismatch: downloaded evidence does not match the on-chain commitment.');
  return bytes;
}

export async function verifyEvidenceUrl(url: string, expectedHash: string, passphrase = ''): Promise<boolean> {
  try { await fetchVerifiedEvidenceBytes(url, expectedHash, passphrase); return true; } catch { return false; }
}
