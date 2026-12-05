import { afterEach, describe, expect, it } from 'vitest';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { generatePrivateKey } from 'viem/accounts';
import { resolveSigning } from '../../tools/signing';

const originalKey = process.env.PRIVATE_KEY;
const originalFile = process.env.PRIVATE_KEY_FILE;
const dirs: string[] = [];
afterEach(() => {
  if (originalKey === undefined) delete process.env.PRIVATE_KEY; else process.env.PRIVATE_KEY = originalKey;
  if (originalFile === undefined) delete process.env.PRIVATE_KEY_FILE; else process.env.PRIVATE_KEY_FILE = originalFile;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function keyFile() {
  const dir = mkdtempSync(path.join(tmpdir(), 'tandapay-signing-')); dirs.push(dir);
  const file = path.join(dir, 'test-only.key'); writeFileSync(file, generatePrivateKey()); chmodSync(file, 0o600); return file;
}

describe('approved Base Sepolia test-key flow', () => {
  it('accepts a mode-600 plaintext key outside the repository only on 84532', () => {
    process.env.PRIVATE_KEY_FILE = keyFile();
    expect(resolveSigning({ chainId: 84532, args: {} }).mode).toBe('BASE_SEPOLIA_TEST_PRIVATE_KEY_FILE');
    expect(() => resolveSigning({ chainId: 8453, args: {} })).toThrow(/forbidden/);
    expect(() => resolveSigning({ chainId: 137, args: {} })).toThrow(/forbidden/);
  });
  it('rejects repository-local and group/world-readable key files', () => {
    process.env.PRIVATE_KEY_FILE = 'test-only.key';
    expect(() => resolveSigning({ chainId: 84532, args: {}, cwd: process.cwd() })).toThrow(/outside the repository/);
    const file = keyFile(); chmodSync(file, 0o644); process.env.PRIVATE_KEY_FILE = file;
    expect(() => resolveSigning({ chainId: 84532, args: {} })).toThrow(/chmod 600/);
  });
  it('keeps non-Anvil hardware/keystore modes available without raw keys', () => {
    delete process.env.PRIVATE_KEY; delete process.env.PRIVATE_KEY_FILE;
    expect(resolveSigning({ chainId: 84532, args: { account: 'owner' } }).mode).toBe('FOUNDRY_ACCOUNT');
    expect(resolveSigning({ chainId: 8453, args: { ledger: 'true' } }).mode).toBe('LEDGER');
  });
});
