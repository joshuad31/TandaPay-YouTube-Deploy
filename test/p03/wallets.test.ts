import { beforeEach, describe, expect, it, vi } from 'vitest';
import { injectedFallback, subscribeWallets, walletError, type WalletInfo } from '../../web/src/lib/wallets';

const provider = () => ({ request: vi.fn(async () => undefined), on: vi.fn(), removeListener: vi.fn() });

describe('EIP-6963 wallet discovery', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('localStorage', { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() });
  });

  it('lists every announced wallet with its rdns, name and icon', () => {
    const wallets: WalletInfo[] = [
      { rdns: 'io.rabby', name: 'Rabby', icon: 'data:image/png;base64,rabby', provider: provider() },
      { rdns: 'io.metamask', name: 'MetaMask', icon: 'data:image/png;base64,metamask', provider: provider() },
    ];
    let seen: WalletInfo[] = [];
    const unsubscribe = subscribeWallets(list => { seen = list; });
    wallets.forEach(wallet => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: wallet })));
    expect(seen.map(wallet => wallet.rdns)).toEqual(['io.rabby', 'io.metamask']);
    expect(seen[0].name).toBe('Rabby');
    unsubscribe();
  });

  it('uses window.ethereum only when no wallet announces', () => {
    expect(injectedFallback()).toBeUndefined();
    (window as unknown as { ethereum: unknown }).ethereum = provider();
    expect(injectedFallback()?.rdns).toBe('injected.fallback');
  });

  it('normalizes rejection and pending-request states', () => {
    expect(walletError({ code: 4001 })).toMatch(/rejected/i);
    expect(walletError({ code: -32002 })).toMatch(/already pending/i);
  });
});

describe('real runtime configuration', () => {
  it('rejects zero contract addresses instead of falling back to mock', async () => {
    vi.resetModules();
    vi.stubGlobal('window', { location: { search: '', pathname: '/' } });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({
      mode: 'viem', chainId: 84532, rpcUrl: 'https://rpc.example', communityAddress: `0x${'0'.repeat(40)}`, tokenAddress: `0x${'1'.repeat(40)}`,
    }) })));
    const { loadRuntimeConfig } = await import('../../web/src/config');
    await expect(loadRuntimeConfig()).rejects.toThrow(/nonzero communityAddress/i);
  });
});
