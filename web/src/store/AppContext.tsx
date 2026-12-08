import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getAdapter } from '../adapters';
import { getRuntimeConfig, loadRuntimeConfig } from '../config';
import { subscribeWallets, walletError, type WalletInfo } from '../lib/wallets';
import { saveEvidenceVersion, type StoredEvidenceVersion } from '../lib/evidence';
import { validateWhitelistPlanAgainstSnapshot } from '../lib/claim-review';
import { isRetiredMemberKeyAction, retiredMemberKeyMessage } from '../lib/retired-actions';
import type { Adapter, CommunitySnapshot, TransactionPlan, TxPreview, TxRecord } from '../types';

interface AppContextValue {
  adapter: Adapter; snapshot: CommunitySnapshot | null; walletAddress: string | null;
  connecting: boolean; error: string | null; wrongNetwork: boolean; wallets: WalletInfo[];
  page: string; selectedClaimId: number | null;
  setPage: (page: string) => void; openClaim: (id: number) => void;
  connect: (rdns?: string) => Promise<void>; disconnect: () => Promise<void>; refresh: () => Promise<CommunitySnapshot>; switchChain: () => Promise<void>; watchAsset: () => Promise<void>;
  transactions: TxRecord[]; preview: TransactionPlan | null;
  openTransaction: (plan: TransactionPlan) => boolean; closeTransaction: () => void;
  submitTransaction: () => Promise<boolean>; approveTransaction: () => Promise<boolean>;
  retryTransaction: (tx: TxRecord) => void; reconcileTransaction: (tx: TxRecord) => Promise<void>;
  toPreview: (plan: TransactionPlan) => TxPreview;
  notifications: boolean; toggleNotifications: () => Promise<void>;
  notify: (title: string, body: string) => void; toast: string | null; setToast: (message: string | null) => void;
}
const AppContext = createContext<AppContextValue | null>(null);
const STORAGE_TX = 'tandapay.transactions.v1';
const STORAGE_LOCK = 'tandapay.pending-lock.v1';
const tabId = crypto.randomUUID();
function readTransactions(): TxRecord[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_TX) || '[]') as TxRecord[];
    return stored.map(tx => isRetiredMemberKeyAction(tx.action, tx.plan?.functionName)
      ? { ...tx, plan: undefined, state: 'REVERTED', error: retiredMemberKeyMessage }
      : tx);
  } catch { return []; }
}
function saveTransactions(txs: TxRecord[]) { localStorage.setItem(STORAGE_TX, JSON.stringify(txs.slice(0, 100))); }

export function AppProvider({ children }: { children: ReactNode }) {
  const adapter = useMemo(() => getAdapter(), []);
  const [snapshot, setSnapshot] = useState<CommunitySnapshot | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wrongNetwork, setWrongNetwork] = useState(false);
  const [wallets, setWallets] = useState<WalletInfo[]>([]);
  const [page, setPageState] = useState('dashboard');
  const [selectedClaimId, setSelectedClaimId] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<TxRecord[]>(readTransactions);
  const [preview, setPreview] = useState<TransactionPlan | null>(null);
  const [notifications, setNotifications] = useState(() => 'Notification' in window && Notification.permission === 'granted');
  const [toast, setToast] = useState<string | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const locks = useRef(new Map<string, { at: number; hash?: string }>());
  const snapshotRef = useRef<CommunitySnapshot | null>(null);
  const transactionsRef = useRef(transactions);
  snapshotRef.current = snapshot; transactionsRef.current = transactions;

  const updateTx = useCallback((tx: TxRecord) => {
    setTransactions(current => {
      const next = [tx, ...current.filter(item => item.id !== tx.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      saveTransactions(next); return next;
    });
  }, []);
  const refresh = useCallback(async () => {
    try {
      const next = await adapter.refresh(); setSnapshot(next); snapshotRef.current = next; setError(null); return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/E_WRONG_CHAIN|E_TOKEN_ADDRESS_MISMATCH|E_CHAIN_MISMATCH|E_COMMUNITY_ADDRESS_MISMATCH/.test(message)) setWrongNetwork(true);
      setError(message); throw err;
    }
  }, [adapter]);
  const connect = useCallback(async (rdns?: string) => {
    setConnecting(true); setError(null); setWrongNetwork(false);
    try { const address = await adapter.connect(rdns); setWalletAddress(address); await refresh(); }
    catch (err) {
      const message = walletError(err);
      setWrongNetwork(message.includes('E_WRONG_CHAIN')); setError(message);
    } finally { setConnecting(false); }
  }, [adapter, refresh]);

  const releaseLock = useCallback((actionId: string) => {
    locks.current.delete(actionId); channel.current?.postMessage({ type: 'release', actionId, tabId });
    try {
      const local = JSON.parse(localStorage.getItem(STORAGE_LOCK) || '{}') as Record<string, { at: number }>;
      if (local[actionId]?.at && Date.now() - local[actionId].at < 120000) delete local[actionId];
      localStorage.setItem(STORAGE_LOCK, JSON.stringify(local));
    } catch { /* storage may be disabled */ }
  }, []);
  const acquireLock = useCallback((actionId: string) => {
    const own = locks.current.get(actionId);
    if (own && Date.now() - own.at < 120000) return false;
    let local: Record<string, { at: number; tabId?: string }> = {};
    try { local = JSON.parse(localStorage.getItem(STORAGE_LOCK) || '{}'); } catch { /* disabled */ }
    const existing = local[actionId];
    if (existing && Date.now() - existing.at < 120000 && existing.tabId !== tabId) return false;
    const lock = { at: Date.now(), tabId }; locks.current.set(actionId, lock); local[actionId] = lock;
    localStorage.setItem(STORAGE_LOCK, JSON.stringify(local));
    channel.current?.postMessage({ type: 'lock', actionId, tabId, at: lock.at }); return true;
  }, []);


  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void (async () => {
      await loadRuntimeConfig();
      unsubscribe = subscribeWallets(setWallets);
      const currentAdapter = getAdapter();
      if (currentAdapter.mode === 'mock') await connect();
      else {
        const remembered = localStorage.getItem('tandapay.wallet.rdns');
        if (remembered) await connect(remembered);
      }
    })();
    return () => unsubscribe?.();
  }, [connect]);
  useEffect(() => {
    if (!('BroadcastChannel' in window)) return;
    channel.current = new BroadcastChannel('tandapay-pending-transactions');
    channel.current.onmessage = event => {
      const data = event.data as { type: string; actionId: string; at: number; tabId: string };
      if (data.tabId === tabId) return;
      if (data.type === 'lock') locks.current.set(data.actionId, { at: data.at });
      if (data.type === 'release') locks.current.delete(data.actionId);
      if (data.type === 'complete') void refresh();
    };
    return () => channel.current?.close();
  }, [refresh]);
  useEffect(() => {
    const pending = transactionsRef.current.filter(tx => ['SUBMITTED', 'PENDING_CONFIRMATION'].includes(tx.state));
    if (!pending.length || !snapshot) return;
    void (async () => {
      for (const tx of pending) {
        const result = await adapter.reconcile(tx); updateTx(result);
        if (result.state !== 'PENDING_CONFIRMATION') releaseLock(tx.action);
        if (result.state === 'SUCCESS') await refresh();
      }
    })();
  }, [snapshot, adapter, refresh, releaseLock, updateTx]);
  useEffect(() => adapter.subscribe?.(next => { setSnapshot(next); snapshotRef.current = next; }), [adapter]);
  useEffect(() => adapter.subscribeSession?.((event, account) => {
    if (event === 'disconnect') {
      setWalletAddress(null); setSnapshot(null); snapshotRef.current = null; setError('Wallet disconnected.'); return;
    }
    if (event === 'chainChanged') {
      setWrongNetwork(true); setWalletAddress(null); setError('Wallet network changed. Switch to the configured chain and reconnect.'); return;
    }
    if (event === 'accountsChanged' && account) {
      setWalletAddress(account); setWrongNetwork(false); setError(null); void refresh().catch(() => undefined);
    }
  }), [adapter, refresh]);
  useEffect(() => {
    if (!toast) return; const timer = setTimeout(() => setToast(null), 4500); return () => clearTimeout(timer);
  }, [toast]);

  const setPage = useCallback((next: string) => { setPageState(next); window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);
  const openClaim = useCallback((id: number) => { setSelectedClaimId(id); setPageState('claim-review'); window.scrollTo({ top: 0 }); }, []);
  const disconnect = useCallback(async () => { await adapter.disconnect(); setWalletAddress(null); setSnapshot(null); snapshotRef.current = null; }, [adapter]);
  const switchChain = useCallback(async () => {
    try { await adapter.switchChain(snapshotRef.current?.chainId || getRuntimeConfig().chainId || 8453); await connect(); }
    catch (err) { setError(walletError(err)); }
  }, [adapter, connect]);
  const watchAsset = useCallback(async () => {
    try { if (!adapter.watchAsset) throw new Error('This wallet adapter does not support wallet_watchAsset.'); const added = await adapter.watchAsset(); setToast(added ? 'Token added to your wallet.' : 'Wallet declined the token request.'); }
    catch (err) { setToast(walletError(err)); }
  }, [adapter]);
  const notify = useCallback((title: string, body: string) => {
    if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, tag: title });
  }, []);

  useEffect(() => {
    if (!notifications || !snapshot) return;
    const now = Date.now();
    for (const deadline of snapshot.deadlines) {
      const remaining = new Date(deadline.at).getTime() - now;
      const key = `tandapay.notified.${deadline.label}.${deadline.at}`;
      if (remaining > 0 && remaining < 24 * 3600000 && !localStorage.getItem(key)) {
        notify(`TandaPay · ${deadline.label}`, `${deadline.description} ${new Date(deadline.at).toLocaleString('en-US', { timeZone: snapshot.timeZone })} (${snapshot.timeZone})`);
        localStorage.setItem(key, '1');
      }
    }
  }, [snapshot, notifications, notify]);


  const approveTransaction = useCallback(async () => {
    if (!preview) return false;
    try {
      await adapter.approve(preview); await refresh();
      setToast('Exact allowance approved. The protocol action is still pending.');
      return true;
    } catch (err) {
      const message = walletError(err);
      setToast(/reject|denied|4001/i.test(message) ? 'Approval rejected. No protocol action was submitted.' : message);
      return false;
    }
  }, [preview, adapter, refresh]);

  const submitTransaction = useCallback(async () => {
    if (!preview) return false;
    const plan = preview; const s = snapshotRef.current;
    if (!s?.chainVerified || !s.codeVerified || !s.tokenVerified) { setToast('Chain, contract and token identity must verify before signing.'); return false; }
    const tx: TxRecord = { id: crypto.randomUUID(), action: plan.actionId, label: plan.label, state: 'AWAITING_SIGNATURE', plan, quoteVersion: s.version, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    updateTx(tx);
    try {
      const fresh = await refresh();
      if (fresh.version !== s.version) { updateTx({ ...tx, state: 'STALE_QUOTE', error: 'The confirmed block changed. Refresh the preview before signing.' }); releaseLock(plan.actionId); setToast('Quote is stale. Review the refreshed state and try again.'); return false; }
      const reviewedError = validateWhitelistPlanAgainstSnapshot(plan, fresh);
      if (reviewedError) { updateTx({ ...tx, state: 'STALE_QUOTE', error: reviewedError }); releaseLock(plan.actionId); setToast(reviewedError); return false; }
      if (plan.funding === 'TOKEN' && BigInt(fresh.allowance) < BigInt(plan.amount || '0')) { updateTx({ ...tx, state: 'DRAFT', error: 'E_INSUFFICIENT_ALLOWANCE' }); setToast('Approve the exact token amount first.'); return false; }
      updateTx({ ...tx, state: 'QUOTE_VALID', quoteVersion: fresh.version, updatedAt: new Date().toISOString() });
      const hash = await adapter.execute(plan);
      let next: TxRecord = { ...tx, hash, state: 'SUBMITTED', updatedAt: new Date().toISOString() };
      updateTx(next); channel.current?.postMessage({ type: 'lock', actionId: plan.actionId, tabId, at: Date.now(), hash });
      for (let attempt = 0; attempt < 12; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        next = await adapter.reconcile({ ...next, state: 'PENDING_CONFIRMATION' });
        if (next.state === 'SUCCESS' || next.state === 'REVERTED' || next.state === 'DROPPED') break;
        updateTx(next);
      }
      if (next.state === 'SUCCESS') {
        next = { ...next, state: 'CONFIRMED', updatedAt: new Date().toISOString() }; updateTx(next);
        await refresh(); next = { ...next, state: 'SUCCESS', updatedAt: new Date().toISOString() };
        const stored = plan.metadata?.evidenceVersion as StoredEvidenceVersion | undefined;
        if (stored) {
          const confirmedSnapshot = snapshotRef.current;
          const claimId = stored.claimId || confirmedSnapshot?.claims.find(claim => claim.currentFilingHash.toLowerCase() === stored.filingHash.toLowerCase() || claim.revisions.some(revision => revision.filingHash.toLowerCase() === stored.filingHash.toLowerCase()))?.id;
          if (claimId && confirmedSnapshot) saveEvidenceVersion(confirmedSnapshot.chainId, confirmedSnapshot.communityAddress, { ...stored, claimId });
        }
        channel.current?.postMessage({ type: 'complete', actionId: plan.actionId, tabId });
        notify('Transaction confirmed', plan.label); setToast('Confirmed on chain and reconciled with direct reads.');
      } else if (next.state === 'PENDING_CONFIRMATION') {
        setToast('Submitted and pending confirmation. It is locked across tabs until reconciled.');
      } else if (next.state === 'REVERTED') setToast('Transaction reverted. No TandaPay state change survived.');
      else setToast('Transaction was dropped. Re-read chain state before retrying.');
      updateTx(next);
      if (next.state !== 'PENDING_CONFIRMATION') releaseLock(plan.actionId);
      return next.state === 'SUCCESS';
    } catch (err) {
      const message = walletError(err);
      const rejected = /reject|denied|4001/i.test(message);
      const disconnected = /disconnect|E_WALLET_DISCONNECTED/i.test(message);
      updateTx({ ...tx, state: rejected ? 'SIGNATURE_REJECTED' : disconnected ? 'DISCONNECTED' : 'REVERTED', error: message, updatedAt: new Date().toISOString() });
      releaseLock(plan.actionId); setToast(rejected ? 'Signature rejected. Your draft is preserved.' : message);
      return false;
    }
  }, [preview, adapter, refresh, releaseLock, updateTx, notify]);

  const toggleNotifications = useCallback(async () => {
    if (!('Notification' in window)) { setToast('This browser does not support notifications.'); return; }
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    setNotifications(permission === 'granted'); setToast(permission === 'granted' ? 'Browser notifications enabled.' : 'Notifications were not enabled.');
  }, []);
  const toPreview = useCallback((plan: TransactionPlan): TxPreview => {
    const s = snapshotRef.current; const amount = plan.amount || '0';
    return {
      title: plan.label, amount, tokenSymbol: s?.tokenSymbol || 'USDC', functionName: plan.functionName,
      buckets: plan.buckets, consequences: plan.consequences,
      deadlines: s ? [`${s.nextDeadline.label}: ${new Date(s.nextDeadline.at).toLocaleString('en-US', { timeZone: s.timeZone })} (${s.timeZone})`, `UTC: ${new Date(s.nextDeadline.at).toISOString()}`] : [],
      irreversible: plan.irreversible,
      approval: plan.funding === 'TOKEN' && plan.functionName !== 'approve' && s ? { spender: s.communityAddress, amount, currentAllowance: s.allowance } : undefined,
    };
  }, []);
  const openTransaction = useCallback((plan: TransactionPlan) => {
    if (isRetiredMemberKeyAction(plan.actionId, plan.functionName)) { setToast(retiredMemberKeyMessage); return false; }
    if (!acquireLock(plan.actionId)) { setToast('This action is pending in another tab. Reconcile before retrying.'); return false; }
    setPreview(plan); return true;
  }, [acquireLock]);
  const closeTransaction = useCallback(() => { if (preview) releaseLock(preview.actionId); setPreview(null); }, [preview, releaseLock]);
  const retryTransaction = useCallback((tx: TxRecord) => {
    if (isRetiredMemberKeyAction(tx.action, tx.plan?.functionName)) { setToast(retiredMemberKeyMessage); return; }
    releaseLock(tx.action);
    if (!tx.plan) { setToast('No local calldata draft is available. Re-open the action from its protocol page.'); return; }
    if (tx.quoteVersion && snapshotRef.current?.version !== tx.quoteVersion) setToast('The quote changed. The reopened draft must be refreshed and reviewed again.');
    openTransaction(tx.plan);
  }, [releaseLock, openTransaction]);
  const reconcileTransaction = useCallback(async (tx: TxRecord) => {
    const result = await adapter.reconcile(tx); updateTx(result);
    if (result.state !== 'PENDING_CONFIRMATION') releaseLock(tx.action);
    if (result.state === 'SUCCESS') await refresh();
    setToast(`Reconciled: ${result.state.replaceAll('_', ' ')}`);
  }, [adapter, updateTx, releaseLock, refresh]);
  const value: AppContextValue = {
    adapter, snapshot, walletAddress, connecting, error, wrongNetwork, wallets, page, selectedClaimId,
    setPage, openClaim, connect, disconnect, refresh, switchChain, watchAsset, transactions, preview,
    openTransaction, closeTransaction, submitTransaction, approveTransaction, retryTransaction, reconcileTransaction, toPreview,
    notifications, toggleNotifications, notify, toast, setToast,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
