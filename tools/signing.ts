import { readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

export type Signing = { args: string[]; env: NodeJS.ProcessEnv; account?: `0x${string}`; mode: string };

export function readApprovedBaseSepoliaKey(file: string, cwd = process.cwd()): `0x${string}` {
  const repo = realpathSync(cwd);
  const requested = path.resolve(cwd, file);
  if (requested === repo || requested.startsWith(repo + path.sep)) throw new Error('PRIVATE_KEY_FILE must be outside the repository');
  const resolved = realpathSync(requested);
  if (resolved === repo || resolved.startsWith(repo + path.sep)) throw new Error('PRIVATE_KEY_FILE must be outside the repository');
  if (statSync(resolved).mode & 0o077) throw new Error('PRIVATE_KEY_FILE must not be group/world accessible (chmod 600)');
  const key = readFileSync(resolved, 'utf8').trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error('PRIVATE_KEY_FILE must contain one 0x-prefixed 32-byte key');
  return key as `0x${string}`;
}

/** Resolve signing without ever returning or logging secret material. */
export function resolveSigning(options: { chainId: number; args: Record<string, string>; cwd?: string }): Signing {
  const cwd = options.cwd ?? process.cwd();
  const repo = realpathSync(cwd);
  if (options.chainId === 31337) {
    const key = process.env.PRIVATE_KEY;
    return { args: ['--private-key', key || '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'], env: key ? { ...process.env, PRIVATE_KEY: key } : process.env, mode: key ? 'ANVIL_PRIVATE_KEY' : 'ANVIL_DEFAULT' };
  }
  if (options.chainId === 84532 && process.env.PRIVATE_KEY_FILE) {
    const requested = path.resolve(options.cwd ?? '', process.env.PRIVATE_KEY_FILE);
    if (requested === repo || requested.startsWith(repo + path.sep)) throw new Error('PRIVATE_KEY_FILE must be outside the repository');
    const file = realpathSync(requested);
    if (file === repo || file.startsWith(repo + path.sep)) throw new Error('PRIVATE_KEY_FILE must be outside the repository');
    const mode = statSync(file).mode & 0o777;
    if (mode & 0o077) throw new Error('PRIVATE_KEY_FILE must not be group/world accessible (chmod 600)');
    const key = readFileSync(file, 'utf8').trim();
    if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error('PRIVATE_KEY_FILE must contain one 0x-prefixed 32-byte key');
    return { args: ['--private-key', key], env: { ...process.env, PRIVATE_KEY: key }, mode: 'BASE_SEPOLIA_TEST_PRIVATE_KEY_FILE' };
  }
  if (options.chainId !== 84532 && process.env.PRIVATE_KEY_FILE) throw new Error('Raw PRIVATE_KEY_FILE is forbidden outside the approved Base Sepolia test flow');
  if (process.env.PRIVATE_KEY) throw new Error('Raw PRIVATE_KEY is forbidden outside Anvil and the approved Base Sepolia PRIVATE_KEY_FILE flow');
  const modes = [options.args.account ? ['--account', options.args.account] : [], options.args.ledger ? ['--ledger'] : [], options.args.trezor ? ['--trezor'] : []].filter(items => items.length);
  if (modes.length !== 1) throw new Error('Use exactly one of --account, --ledger or --trezor outside Anvil');
  return { args: modes[0], env: process.env, mode: options.args.account ? 'FOUNDRY_ACCOUNT' : options.args.ledger ? 'LEDGER' : 'TREZOR' };
}
