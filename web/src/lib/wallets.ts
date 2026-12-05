export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
  on?(event: string, listener: (...args: any[]) => void): void;
  removeListener?(event: string, listener: (...args: any[]) => void): void;
};

export type WalletInfo = {
  rdns: string;
  name: string;
  icon: string;
  provider: Eip1193Provider;
};

const listeners = new Set<(wallets: WalletInfo[]) => void>();
const wallets = new Map<string, WalletInfo>();

export function announceWallet(event: Event) {
  const detail = (event as CustomEvent<WalletInfo>).detail;
  if (!detail?.rdns || !detail?.name || !detail?.provider) return;
  wallets.set(detail.rdns, detail);
  listeners.forEach(listener => listener([...wallets.values()]));
}

export function subscribeWallets(listener: (wallets: WalletInfo[]) => void) {
  listeners.add(listener);
  window.addEventListener('eip6963:announceProvider', announceWallet);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  listener([...wallets.values()]);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('eip6963:announceProvider', announceWallet);
  };
}

export function injectedFallback(): WalletInfo | undefined {
  const provider = (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
  return provider ? { rdns: 'injected.fallback', name: 'Injected wallet', icon: '', provider } : undefined;
}

export function walletError(error: unknown) {
  const code = (error as { code?: number | string })?.code;
  if (code === 4001 || code === '4001' || /reject|denied/i.test(String(error))) return 'Wallet request rejected. No transaction was submitted.';
  if (code === -32002 || code === '-32002' || /already pending/i.test(String(error))) return 'A wallet request is already pending. Open the wallet and finish or reject it before retrying.';
  return error instanceof Error ? error.message : String(error);
}
