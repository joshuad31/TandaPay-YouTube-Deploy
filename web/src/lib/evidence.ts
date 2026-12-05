const encoder = new TextEncoder();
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
export async function encryptEvidence(file: File, passphrase: string): Promise<{ encrypted: EncryptedEvidence; hash: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(passphrase, salt), bytes);
  return { hash: await sha256(bytes), encrypted: { version: 1, algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: 210_000, salt: toBase64(salt), iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(cipher)) } };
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
