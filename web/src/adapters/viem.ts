import { createPublicClient, createWalletClient, custom, defineChain, encodeFunctionData, getAddress, http, type Address as ViemAddress } from 'viem';
import { anvil, base, polygon, baseSepolia, polygonAmoy } from 'viem/chains';
import { erc20Abi, tandaPayAbi, tandaPayEvents } from '../abi';
import { CHAINS, getRuntimeConfig, isAddress } from '../config';
import { injectedFallback, subscribeWallets, walletError, type Eip1193Provider, type WalletInfo } from '../lib/wallets';
import { loadHistoryCache, saveHistoryCache } from '../lib/history-cache';
import { loadEvidenceVersions } from '../lib/evidence';
import { TOKEN_DECIMALS } from '../lib/format';
import type { Address, Adapter, CommunitySnapshot, Member, TransactionPlan, TxRecord } from '../types';

const viemChains = [anvil, base, polygon, baseSepolia, polygonAmoy];
export const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000';
const MEMBER_STATUSES = ['NONE', 'INVITED', 'ACTIVE', 'UNPAID_INVALID', 'PAID_INVALID', 'DEFECTOR', 'QUIT', 'REMOVED', 'GRACEFUL_EXITED', 'EXITING'] as const;
const BASE_STATES = ['UNINITIALIZED', 'INITIALIZED', 'DEFAULT', 'FRACTURED', 'TERMINATED'] as const;
const OVERLAYS = ['NONE', 'PREMIUM_FREEZE', 'CLAIM_HALT'] as const;
const REFUND_STATUSES = ['NONE', 'HELD', 'QUEUED', 'AVAILABLE', 'PAID'] as const;
const CAUSES = ['DEFECTOR', 'UNPAID_INVALID', 'PAID_INVALID'] as const;
const iso = (seconds: number | bigint) => Number(seconds) ? new Date(Number(seconds) * 1000).toISOString() : new Date(0).toISOString();
const ids = (count: number) => Array.from({ length: count }, (_, i) => BigInt(i + 1));
const display = (value: unknown): string => {
  if (typeof value === 'string' && /^0x[0-9a-fA-F]{64}$/.test(value)) return `${value.slice(0, 10)}…${value.slice(-8)}`;
  if (Array.isArray(value)) return `[${value.map(display).join(', ')}]`;
  if (value && typeof value === 'object') return Object.entries(value).map(([key, item]) => `${key}=${display(item)}`).join(' · ');
  return String(value);
};
const categoryFor = (name: string): CommunitySnapshot['events'][number]['category'] =>
  /Claim/i.test(name) ? 'CLAIM' : /Refund/i.test(name) ? 'REFUND' : /Premium|Payment|Shortfall|SecretaryInjected|Savings/i.test(name) ? 'PREMIUM' :
    /Secretary|Advocate|Subgroup|Assignment|Emergency/i.test(name) ? 'ROLE' : /Member|Pledge|CRChange|Graceful|Fracture/i.test(name) ? 'MEMBER' : 'TIME';

export class ViemAdapter implements Adapter {
  mode = 'viem' as const;
  private provider?: Eip1193Provider;
  private selectedRdns?: string;
  private detachProvider?: () => void;
  private sessionListeners = new Set<(event: 'accountsChanged' | 'chainChanged' | 'disconnect', account?: Address) => void>();
  private snapshotListeners = new Set<(snapshot: CommunitySnapshot) => void>();
  private account?: ViemAddress;
  private publicClient?: any;
  private walletClient?: any;
  private abi: any = tandaPayAbi;
  private lastSymbol = 'DAI';
  private lastDecimals = TOKEN_DECIMALS;

  private config() {
    const c = getRuntimeConfig();
    if (!c.communityAddress || !isAddress(c.communityAddress)) throw new Error('E_NOT_CONFIGURED: communityAddress is required');
    // tokenAddress is validated by loadRuntimeConfig and cross-checked against token().
    if (c.tokenAddress && !isAddress(c.tokenAddress)) throw new Error('E_NOT_CONFIGURED: tokenAddress is invalid');
    return { ...c, communityAddress: c.communityAddress, chainId: c.chainId || 8453 };
  }
  private chain() {
    const id = this.config().chainId;
    if (id === 31337) return { ...anvil, contracts: {} };
    return viemChains.find(c => c.id === id) || defineChain({
      id, name: CHAINS[id as keyof typeof CHAINS]?.name || `Chain ${id}`,
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: { default: { http: [this.config().rpcUrl || ''] } },
    });
  }
  async loadAbi() {
    const url = getRuntimeConfig().abiUrl;
    if (!url) return;
    const parsed = new URL(url, window.location.href);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('E_BAD_ABI_URL');
    const response = await fetch(parsed, { cache: 'no-store' });
    if (!response.ok) throw new Error('E_ABI_LOAD_FAILED');
    const json = await response.json(); const abi = Array.isArray(json) ? json : json.abi;
    if (!Array.isArray(abi) || !abi.some((item: any) => item.type === 'function' && item.name === 'syncTime')) throw new Error('E_ABI_INVALID: Not a TandaPay ABI');
    this.abi = abi;
  }
  private async selectWallet(rdns?: string): Promise<WalletInfo> {
    const announced = await new Promise<WalletInfo[]>(resolve => {
      let current: WalletInfo[] = [];
      const unsubscribe = subscribeWallets(list => { current = list; });
      setTimeout(() => { unsubscribe(); resolve(current); }, 250);
    });
    const remembered = rdns || localStorage.getItem('tandapay.wallet.rdns') || undefined;
    const selected = announced.find(wallet => wallet.rdns === remembered) || announced[0];
    if (selected) {
      this.selectedRdns = selected.rdns; localStorage.setItem('tandapay.wallet.rdns', selected.rdns);
      return selected;
    }
    const fallback = injectedFallback();
    if (!fallback) throw new Error('E_NO_INJECTED_WALLET: Install a browser wallet');
    this.selectedRdns = undefined; localStorage.removeItem('tandapay.wallet.rdns');
    return fallback;
  }
  private emitSession(event: 'accountsChanged' | 'chainChanged' | 'disconnect', account?: Address) {
    this.sessionListeners.forEach(listener => listener(event, account));
  }
  private attachProvider() {
    this.detachProvider?.();
    if (!this.provider?.on) return;
    const provider = this.provider;
    const onAccounts = async (accounts: string[]) => {
      if (!accounts?.[0]) { await this.disconnect(); return; }
      this.account = getAddress(accounts[0]) as ViemAddress;
      await this.initializeClients();
      try { await this.verifyIdentity(); const snapshot = await this.getSnapshot(); this.snapshotListeners.forEach(listener => listener(snapshot)); this.emitSession('accountsChanged', this.account); }
      catch (error) { this.emitSession('chainChanged'); }
    };
    const onChain = async (chainId: string) => {
      if (Number(BigInt(chainId)) !== this.config().chainId) {
        this.account = undefined; this.walletClient = undefined; this.emitSession('chainChanged'); return;
      }
      await this.initializeClients();
      try { await this.verifyIdentity(); const snapshot = await this.getSnapshot(); this.snapshotListeners.forEach(listener => listener(snapshot)); this.emitSession('accountsChanged', this.account); }
      catch (error) { this.emitSession('chainChanged'); }
    };
    const onDisconnect = () => { void this.disconnect(); };
    provider.on?.('accountsChanged', onAccounts); provider.on?.('chainChanged', onChain); provider.on?.('disconnect', onDisconnect);
    this.detachProvider = () => {
      provider.removeListener?.('accountsChanged', onAccounts); provider.removeListener?.('chainChanged', onChain); provider.removeListener?.('disconnect', onDisconnect);
    };
  }
  async connect(rdns?: string): Promise<Address> {
    const wallet = await this.selectWallet(rdns);
    this.provider = wallet.provider;
    await this.loadAbi(); this.attachProvider();
    const chainHex = await this.provider.request({ method: 'eth_chainId' }) as string;
    const walletChain = Number(BigInt(chainHex));
    if (walletChain !== this.config().chainId) {
      const err = new Error('E_WRONG_CHAIN') as Error & { chainId: number }; err.chainId = walletChain; throw err;
    }
    const accounts = await this.provider.request({ method: 'eth_requestAccounts' }) as string[];
    if (!accounts?.[0]) throw new Error('E_WALLET_DISCONNECTED');
    this.account = getAddress(accounts[0]) as ViemAddress;
    await this.initializeClients(); await this.verifyIdentity();
    return this.account;
  }
  private async initializeClients() {
    const chain = this.chain();
    this.publicClient = createPublicClient({ chain, transport: this.config().rpcUrl ? http(this.config().rpcUrl) : this.provider ? custom(this.provider) : http(), ...(chain.id === 31337 ? { batch: { multicall: false } } : {}) });
    if (this.account && this.provider) this.walletClient = createWalletClient({ account: this.account, chain, transport: custom(this.provider) });
  }
  async disconnect() {
    this.detachProvider?.(); this.detachProvider = undefined;
    this.account = undefined; this.walletClient = undefined; this.provider = undefined;
    this.emitSession('disconnect');
  }
  subscribe(listener: (snapshot: CommunitySnapshot) => void) {
    this.snapshotListeners.add(listener); return () => this.snapshotListeners.delete(listener);
  }
  subscribeSession(listener: (event: 'accountsChanged' | 'chainChanged' | 'disconnect', account?: Address) => void) {
    this.sessionListeners.add(listener); return () => this.sessionListeners.delete(listener);
  }
  async switchChain(chainId: number) {
    if (!this.provider) throw new Error('E_WALLET_DISCONNECTED');
    const chain = this.chain();
    const hexId = `0x${chainId.toString(16)}` as `0x${string}`;
    try {
      try { await this.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexId }] }); }
      catch (error) {
        if ((error as { code?: number })?.code !== 4902) throw error;
        await this.provider.request({ method: 'wallet_addEthereumChain', params: [{
          chainId: hexId, chainName: chain.name,
          rpcUrls: [this.config().rpcUrl || chain.rpcUrls.default.http[0]],
          nativeCurrency: chain.nativeCurrency,
          blockExplorerUrls: chain.blockExplorers?.default ? [chain.blockExplorers.default.url] : [],
        }] });
        await this.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexId }] });
      }
      await this.initializeClients();
    } catch (error) { throw new Error(walletError(error)); }
  }
  async watchAsset() {
    if (!this.provider) throw new Error('E_WALLET_DISCONNECTED');
    const token = getAddress(await this.read(this.config().communityAddress, 'token')) as Address;
    const symbol = await this.tokenRead(token, 'symbol');
    return Boolean(await this.provider.request({ method: 'wallet_watchAsset', params: { type: 'ERC20', options: { address: token, symbol: String(symbol), decimals: TOKEN_DECIMALS } } }));
  }
  private read(address: Address, functionName: string, args: unknown[] = [], blockNumber?: bigint): Promise<any> {
    if (!this.publicClient) throw new Error('E_RPC_NOT_READY');
    return this.publicClient.readContract({ address, abi: this.abi, functionName, args, ...(blockNumber === undefined ? {} : { blockNumber }) });
  }
  private tokenRead(tokenAddress: Address, functionName: string, args: unknown[] = [], blockNumber?: bigint): Promise<any> {
    if (!this.publicClient) throw new Error('E_RPC_NOT_READY');
    return this.publicClient.readContract({ address: tokenAddress, abi: erc20Abi, functionName, args, ...(blockNumber === undefined ? {} : { blockNumber }) });
  }
  private async multicallRead(communityAddress: Address, functionName: string, argsList: unknown[][], blockNumber: bigint): Promise<any[]> {
    if (!this.publicClient) throw new Error('E_RPC_NOT_READY');
    if (argsList.length === 0) return [];
    if (this.chain().id === 31337) return Promise.all(argsList.map(args => this.read(communityAddress, functionName, args, blockNumber)));
    const results = await this.publicClient.multicall({
      contracts: argsList.map(args => ({ address: communityAddress, abi: this.abi, functionName, args })),
      blockNumber, allowFailure: false,
    });
    return results.map((result: any) => result.result);
  }
  async verifyIdentity() {
    if (!this.publicClient) await this.initializeClients();
    const { communityAddress, tokenAddress, chainId } = this.config();
    const [network, code, token] = await Promise.all([
      this.publicClient.getChainId(), this.publicClient.getCode({ address: communityAddress }), this.read(communityAddress, 'token'),
    ]);
    if (network !== chainId) throw new Error('E_WRONG_CHAIN');
    if (!code || code === '0x') throw new Error('E_COMMUNITY_ADDRESS_INVALID: No contract code');
    if (getAddress(token) === ZERO_ADDRESS) throw new Error('E_TOKEN_ADDRESS_INVALID: Community has no token');
    if (tokenAddress && getAddress(tokenAddress) !== getAddress(token)) throw new Error('E_TOKEN_ADDRESS_MISMATCH: Configured token differs from token()');
    const [decimals, symbol] = await Promise.all([this.tokenRead(token, 'decimals'), this.tokenRead(token, 'symbol')]);
    if (Number(decimals) !== TOKEN_DECIMALS) throw new Error('E_TOKEN_DECIMALS: Community token must use the approved 18-decimal DAI profile');
    const configuredSymbol = this.config().tokenSymbol;
    if (configuredSymbol && String(symbol) !== configuredSymbol) throw new Error('E_TOKEN_SYMBOL: Configured token symbol differs from token()');
    this.lastSymbol = String(symbol); this.lastDecimals = Number(decimals);
    return getAddress(token) as Address;
  }

  private async history(communityAddress: Address, blockNumber: bigint): Promise<any[]> {
    if (!this.publicClient) throw new Error('E_RPC_NOT_READY');
    const config = getRuntimeConfig();
    const deploymentBlock = BigInt(config.deploymentBlock || 1);
    const chunk = BigInt(config.logChunkSize || 10_000);
    const key = `${config.chainId}:${communityAddress.toLowerCase()}`;
    let cached: { throughBlock: bigint; logs: any[] } | undefined;
    try { cached = await loadHistoryCache(key); } catch { /* cache is optional */ }
    const logs: any[] = [...(cached?.logs || [])];
    const from = cached && cached.throughBlock >= deploymentBlock ? cached.throughBlock + 1n : deploymentBlock;
    if (from <= blockNumber) {
      const ranges: { from: bigint; to: bigint }[] = [];
      for (let start = from; start <= blockNumber; start += chunk) ranges.push({ from: start, to: start + chunk - 1n > blockNumber ? blockNumber : start + chunk - 1n });
      for (let i = 0; i < ranges.length; i += 4) {
        const batch = await Promise.all(ranges.slice(i, i + 4).map(range => this.publicClient.getContractEvents({ address: communityAddress, abi: tandaPayEvents, ...range, strict: true })));
        batch.forEach(items => logs.push(...items));
      }
    }
    try { await saveHistoryCache(key, { throughBlock: blockNumber, logs }); } catch { /* cache is optional */ }
    return logs;
  }
  private async mapHistory(communityAddress: Address, blockNumber: bigint) {
    const logs = await this.history(communityAddress, blockNumber);
    // Fetch unique block timestamps once, rather than one RPC per event.
    const blockNumbers = [...new Set(logs.map(log => log.blockNumber))];
    const timestamps = new Map<number, number>();
    for (let i = 0; i < blockNumbers.length; i += 8) {
      const batch = await Promise.all(blockNumbers.slice(i, i + 8).map(number => this.publicClient.getBlock({ blockNumber: BigInt(number) })));
      batch.forEach((block: any, index: number) => timestamps.set(blockNumbers[i + index], Number(block.timestamp)));
    }
    const events: CommunitySnapshot['events'] = logs.map(log => ({
      id: `${log.transactionHash}:${log.logIndex}`, name: log.eventName,
      block: Number(log.blockNumber), timestamp: iso(timestamps.get(log.blockNumber) || 0), txHash: log.transactionHash,
      details: display(log.args), category: categoryFor(log.eventName || ''),
    })).sort((a, b) => b.block - a.block || b.id.localeCompare(a.id));
    const latest = (name: string) => logs.filter(log => log.eventName === name).sort((a, b) => Number(b.blockNumber - a.blockNumber) || Number(b.logIndex - a.logIndex));
    const requested = latest('SecretaryHandoverRequested')[0];
    const accepted = new Set(latest('SecretaryRoleAccepted').concat(latest('HandoverExpired')).map(log => String(log.args.requestId)));
    const nominated = latest('EmergencySecretaryHandoffNominated')[0];
    const completed = new Set(latest('EmergencySecretaryHandoffCompleted').map(log => String(log.args.requestId)));
    const crScheduled = latest('CRChangeScheduled')[0];
    const crFinished = new Set(latest('CRChangeEffective').concat(latest('CRChangeCancelled')).map(log => String(log.args.changeId)));
    return {
      events, logs,
      pendingHandover: requested && !accepted.has(String(requested.args.requestId)) ? { requestId: Number(requested.args.requestId), nomineeMemberId: Number(requested.args.nomineeMemberId), deadline: iso(requested.args.deadline) } : undefined,
      pendingEmergencyNomination: nominated && !completed.has(String(nominated.args.requestId)) ? { requestId: Number(nominated.args.requestId), nomineeMemberId: Number(nominated.args.nomineeMemberId), nominatorMemberId: Number(nominated.args.nominatorMemberId), deadline: iso(nominated.args.deadline) } : undefined,
      pendingCRChange: crScheduled && !crFinished.has(String(crScheduled.args.changeId)) ? { newCR: String(crScheduled.args.newCR), effectiveAt: iso(crScheduled.args.effectiveAt) } : undefined,
    };
  }

  private bootstrapSnapshot(input: { chainId: number; communityAddress: Address; tokenAddress: Address; baseState: number; timeZone: string; charterHash: string; timestamp: number; bootstrap: any; maxMembers: number; maxSubgroups: number }): CommunitySnapshot {
    const empty = (address: string): Member => ({ id: 0, address: address as Address, name: 'Unassigned', subgroupId: 0, status: 'NONE', covered: false, pledge: false, savings: '0', refunds: '0' });
    const phase = ['NONE', 'LOADING', 'READY', 'ACTIVATED'][Number(input.bootstrap.phase)] as CommunitySnapshot['bootstrap']['phase'];
    const epoch = new Date(0).toISOString();
    return {
      version: `${input.chainId}-bootstrap-${String(input.bootstrap.digest)}-${Number(input.bootstrap.nextPage)}`, mode: 'viem', chainId: input.chainId,
      chainName: CHAINS[input.chainId as keyof typeof CHAINS]?.name || `Chain ${input.chainId}`,
      communityAddress: input.communityAddress, tokenAddress: input.tokenAddress, tokenSymbol: this.config().tokenSymbol || 'DAI', decimals: TOKEN_DECIMALS,
      communityName: getRuntimeConfig().communityName || 'Community bootstrap', explorerUrl: getRuntimeConfig().explorerUrl || '', corpusUrl: '', evidenceBaseUrl: '',
      timeZone: input.timeZone, baseState: BASE_STATES[input.baseState] || 'UNINITIALIZED', overlay: 'NONE', stage: 'STAGE_1', stageLabel: 'Bootstrap', periodName: 'Setup',
      nextDeadline: { label: 'Bootstrap activation', at: epoch, kind: 'REORG', description: 'Complete the committed founding configuration before live actions.' },
      deadlines: [], lastMaterializedAt: epoch, effectiveTime: new Date(input.timestamp * 1000).toISOString(), pendingMaterialization: false, dueTransitions: [], reorgDeadline: epoch,
      charterHash: input.charterHash, cr: '0', basePremium: '0', originalPremium: '0', savingsTarget: '0', memberCount: 0, maxMembers: input.maxMembers, maxSubgroups: input.maxSubgroups, validSubgroupCount: 0, subgroupCount: 0,
      periodId: 0,
      calendarMonthsRemaining: 0, currentPeriodId: 0, lastMonthPeriodId: 0, nextPeriodId: 0, membershipAtCRSet: 0, stablePeriodCount: 0, memberNonce: 0,
      pendingCRChangeId: 0, pendingHandoverId: 0, pendingEmergencyId: 0, coveredDenominator: 0, currentMemberId: 0, memberAddress: this.account || ZERO_ADDRESS,
      memberStatus: 'NONE', covered: false, pledge: false, subgroupId: 0, savings: '0', premiumRequired: '0', premiumBase: '0', premiumSavings: '0',
      premiumObligationPeriodId: 0, premiumObligationKind: 'INITIALIZATION', premiumObligationDeadline: epoch, premiumWindowOpen: false, premiumPaid: false,
      allowance: '0', refundCredit: '0', refundSweep: { cursor: 1, due: false, active: false }, secretary: empty(ZERO_ADDRESS), advocate: empty(ZERO_ADDRESS), successors: [], members: [], subgroups: [], claims: [], refunds: [], shortfalls: [], events: [],
      injectionAllTime: '0', injectionThisPeriod: '0', communityFunds: '0', chainVerified: true, codeVerified: true, tokenVerified: true,
      warnings: ['Bootstrap is incomplete. Live financial and membership actions remain blocked until activation.'], canInitialize: phase === 'NONE',
      bootstrap: { digest: String(input.bootstrap.digest), phase, nextPage: Number(input.bootstrap.nextPage), totalPages: Number(input.bootstrap.totalPages), foundersLoaded: Number(input.bootstrap.foundersLoaded), subgroupsLoaded: Number(input.bootstrap.subgroupsLoaded), successorsLoaded: Number(input.bootstrap.successorsLoaded), calendarMonthsLoaded: Number(input.bootstrap.calendarMonthsLoaded) },
    };
  }
  async getSnapshot(): Promise<CommunitySnapshot> {
    if (!this.publicClient) await this.initializeClients();
    const { communityAddress, chainId } = this.config();
    const block = await this.publicClient.getBlock();
    const at = block.number;
    const [network, code, rawToken, rawBaseState, rawTimeZone, rawCharterHash, rawBootstrap, rawMaxMembers, rawMaxSubgroups] = await Promise.all([
      this.publicClient.getChainId(), this.publicClient.getCode({ address: communityAddress }), this.read(communityAddress, 'token', [], at),
      this.read(communityAddress, 'baseState', [], at), this.read(communityAddress, 'timeZone', [], at),
      this.read(communityAddress, 'charterHash', [], at), this.read(communityAddress, 'bootstrapStatus', [], at),
      this.read(communityAddress, 'MAX_MEMBERS', [], at), this.read(communityAddress, 'MAX_SUBGROUPS', [], at),
    ]);
    if (network !== chainId) throw new Error('E_WRONG_CHAIN');
    if (!code || code === '0x') throw new Error('E_COMMUNITY_ADDRESS_INVALID: No contract code');
    const token = getAddress(rawToken) as Address;
    if (token === ZERO_ADDRESS) throw new Error('E_TOKEN_ADDRESS_INVALID: Community has no token');
    const configuredToken = this.config().tokenAddress;
    if (configuredToken && getAddress(configuredToken) !== token) throw new Error('E_TOKEN_ADDRESS_MISMATCH: Configured token differs from token()');
    const [profileSymbol, profileDecimals] = await Promise.all([
      this.tokenRead(token, 'symbol', [], at), this.tokenRead(token, 'decimals', [], at),
    ]);
    if (Number(profileDecimals) !== TOKEN_DECIMALS) throw new Error('E_TOKEN_DECIMALS: Community token must use the approved 18-decimal DAI profile');
    const configuredSymbol = this.config().tokenSymbol;
    if (configuredSymbol && String(profileSymbol) !== configuredSymbol) throw new Error('E_TOKEN_SYMBOL: Configured token symbol differs from token()');
    if (Number(rawBootstrap.phase) !== 3) return this.bootstrapSnapshot({ chainId, communityAddress, tokenAddress: token, baseState: Number(rawBaseState), timeZone: String(rawTimeZone), charterHash: String(rawCharterHash), timestamp: Number(block.timestamp), bootstrap: rawBootstrap, maxMembers: Number(rawMaxMembers), maxSubgroups: Number(rawMaxSubgroups) });
    const read = (name: string, args: unknown[] = []) => this.read(communityAddress, name, args, at);
    const scalarNames = ['baseState', 'overlay', 'timeZone', 'charterHash', 'coverageRequirement', 'originalPremium', 'savingsTarget',
      'membershipAtCRSet', 'currentPeriodId', 'lastMonthPeriodId', 'memberCount', 'subgroupCount', 'nextPeriodId', 'nextClaimId',
      'refundCount', 'shortfallCount', 'nextAssignmentId', 'accounting', 'premiumFreezeDeadline', 'claimHaltDeadline', 'lastSyncedAt',
      'pendingTime', 'pendingSteps', 'maintenanceProgress', 'stablePeriodCount', 'refundSweepProgress', 'secretary', 'advocate', 'successorCount', 'pendingCRChangeId', 'pendingHandoverId',
      'pendingEmergencyId', 'terminationReason', 'monthCount', 'calendarMonthsRemaining', 'firstInitPayment', 'totalInflows', 'totalOutflows', 'strandedX', 'communityId', 'deployerAgent'];
    const raw = await Promise.all(scalarNames.map(name => read(name)));
    const v = Object.fromEntries(scalarNames.map((name, index) => [name, raw[index]])) as Record<string, any>;
    const memberId = this.account ? BigInt(await read('memberIdByKey', [this.account])) : 0n;
    const memberInfo = await read('memberInfo', [memberId]);
    const periodId = Number(v.currentPeriodId);
    const lastMonthPeriodId = Number(v.lastMonthPeriodId);
    const nextPeriodId = Number(v.nextPeriodId);
    const periodInfo = await read('periodInfo', [periodId]);
    const lastPeriodInfo = lastMonthPeriodId ? await read('periodInfo', [lastMonthPeriodId]) : undefined;
    const [members, subgroups, claims, refunds, shortfalls, successorIds, quote, admissions, position] = await Promise.all([
      this.multicallRead(communityAddress, 'memberInfo', ids(Number(v.memberCount)).map(id => [id]), at),
      this.multicallRead(communityAddress, 'subgroupInfo', ids(Number(v.subgroupCount)).map(id => [id]), at),
      this.multicallRead(communityAddress, 'claimInfo', ids(Number(v.nextClaimId) - 1).map(id => [id]), at),
      this.multicallRead(communityAddress, 'refundInfo', ids(Number(v.refundCount)).map(id => [id]), at),
      this.multicallRead(communityAddress, 'shortfallInfo', ids(Number(v.shortfallCount)).map(id => [id]), at),
      this.multicallRead(communityAddress, 'successorAt', ids(Number(v.successorCount)).map(id => [id - 1n]), at),
      memberId ? read('premiumQuote', [memberId, periodId]).catch(() => [0n, 0n, 0n, false]) : Promise.resolve([0n, 0n, 0n, false]),
      this.multicallRead(communityAddress, 'admittedAt', ids(Number(v.memberCount)).map(id => [id]), at),
      memberId ? read('memberPosition', [memberId]) : Promise.resolve(null),
    ]);
    const readMonth = async (monthIndex: number | bigint) => {
      const value = await read('monthConfig', [monthIndex]);
      return { stage1Start: Number(value[0]), start: Number(value[1]), end: Number(value[2]), stage3End: Number(value[3]) };
    };
    const currentMonth = periodInfo.id ? await readMonth(periodInfo.monthIndex) : undefined;
    const lastMonth = lastPeriodInfo?.id ? await readMonth(lastPeriodInfo.monthIndex) : undefined;
    const now = Number(block.timestamp);
    const nextPeriodInfo = await read('periodInfo', [nextPeriodId]);
    const nextMonth = nextPeriodInfo.id ? await readMonth(nextPeriodInfo.monthIndex) : undefined;
    const initializationObligation = memberId !== 0n && Number(v.baseState) === 1 && BigInt(memberInfo.firstPaid || 0) === 0n;
    const obligationPeriodId = initializationObligation ? periodId : nextPeriodId;
    const obligationQuote = obligationPeriodId === periodId ? quote : await read('premiumQuote', [memberId, obligationPeriodId]).catch(() => [0n, 0n, 0n, false]);
    const obligationMonth = initializationObligation ? currentMonth : nextMonth;
    const premiumWindowOpen = Boolean(obligationMonth && (initializationObligation
      ? now < Number(nextMonth?.stage1Start || 0)
      : now >= Number(obligationMonth.stage1Start) && now < Number(obligationMonth.start)));
    const [allowance, contributions] = await Promise.all([
      memberId ? this.tokenRead(token, 'allowance', [this.account, communityAddress], at) : Promise.resolve(0n),
      this.multicallRead(communityAddress, 'contribution', ids(Number(v.memberCount)).map(id => [periodId, id]), at),
    ]);
    const tokenSymbol = profileSymbol; const decimals = profileDecimals;
    const obligationContribution = initializationObligation ? { paid: false } : obligationPeriodId === periodId
      ? contributions[Number(memberId) - 1]
      : memberId ? await read('contribution', [obligationPeriodId, memberId]) : { paid: false };
    const premiumPaid = initializationObligation ? BigInt(memberInfo.firstPaid || 0) !== 0n : Boolean(obligationContribution?.paid);
    const history = await this.mapHistory(communityAddress, at);
    this.lastSymbol = String(tokenSymbol); this.lastDecimals = Number(decimals);

    const secretaryAddress = String(v.secretary).toLowerCase();
    const advocateAddress = String(v.advocate).toLowerCase();
    const mapMember = (m: any, id: number): Member => ({
      id, address: getAddress(m.key) as Address, name: `Member #${id}`, subgroupId: Number(m.subgroupId),
      status: MEMBER_STATUSES[Number(m.status)] as Member['status'] || 'ACTIVE', covered: false,
      pledge: Boolean(m.pledgeRecorded), savings: String(m.savings), refunds: '0',
      admittedAt: Number(admissions[id - 1]) ? iso(admissions[id - 1]) : undefined,
      role: String(m.key).toLowerCase() === secretaryAddress ? 'Secretary' : String(m.key).toLowerCase() === advocateAddress ? 'Advocate' : undefined,
      inactiveDays: Number(m.inactiveSince) ? Math.max(0, Math.floor((Number(block.timestamp) - Number(m.inactiveSince)) / 86400)) : undefined,
    });
    const mappedMembers: Member[] = members.map((m: any, i: number) => mapMember(m, i + 1));
    const coveredFlags = await this.multicallRead(communityAddress, 'isCovered', ids(mappedMembers.length).map(id => [periodId, id]), at);
    mappedMembers.forEach((m, i) => { m.covered = Boolean(coveredFlags[i]); });
    const successorMembers = successorIds.map((id: bigint) => mappedMembers[Number(id) - 1]).filter(Boolean);
    const emptyMember = (address: unknown): Member => ({ id: 0, address: String(address) as Address, name: 'Unassigned', subgroupId: 0, status: 'NONE' as Member['status'], covered: false, pledge: false, savings: '0', refunds: '0' });
    const claimMetadata = await Promise.all(claims.map((_: any, index: number) => read('claimMetadata', [index + 1])));
    const finalizedBy = new Map<number, Set<number>>();
    const defectedBy = new Map<number, Set<number>>();
    // Reconstruct member/period decisions from the same public logs used by History.
    for (const log of history.logs) {
      if (log.eventName === 'ClaimFinalized' || log.eventName === 'MemberDefected') {
        const period = Number(log.args.fundingPeriodId);
        for (const [index] of claims.entries()) if (Number(claimMetadata[index].fundingPeriodId) === period && (log.args.claimIds.length === 0 || log.args.claimIds.some((id: bigint) => id === BigInt(index + 1)))) {
          const target = log.eventName === 'ClaimFinalized' ? finalizedBy : defectedBy;
          if (!target.has(index + 1)) target.set(index + 1, new Set());
          target.get(index + 1)!.add(Number(log.args.memberId));
        }
      }
    }
    const allocations = new Map<number, Map<number, bigint>>();
    for (const log of history.logs.filter(log => log.eventName === 'SavingsDebited')) {
      if (!allocations.has(Number(log.args.shortfallId))) allocations.set(Number(log.args.shortfallId), new Map());
      const entries = allocations.get(Number(log.args.shortfallId))!;
      entries.set(Number(log.args.memberId), (entries.get(Number(log.args.memberId)) || 0n) + BigInt(log.args.amount));
    }
    const mappedClaims = claims.map((c: any, i: number) => {
      const award = (c.awards as bigint[]).reduce((sum, value) => sum + value, 0n);
      const metadata = claimMetadata[i];
      const archive = loadEvidenceVersions(chainId, communityAddress, i + 1);
      const localLatest = archive.filter(item => Number(c.status) === 1).at(-1);
      const revisions = archive.length ? archive.map(item => ({ version: item.version, evidenceHash: item.evidenceHash, filingHash: item.filingHash, amendedBy: item.amendedBy as Address, amendedAt: item.amendedAt })) : [{ version: Number(c.evidenceVersion), evidenceHash: c.evidenceHash, filingHash: c.filingHash, amendedBy: metadata.filer as Address, amendedAt: iso(metadata.filedAt) }];
      const currentVersion = localLatest?.version || Number(metadata.currentVersion);
      const currentEvidenceHash = localLatest?.evidenceHash || metadata.currentEvidenceHash;
      const currentFilingHash = localLatest?.filingHash || metadata.currentFilingHash;
      const status = Number(c.status) === 2 ? periodInfo.whitelistFrozen || periodInfo.s3Closed ? 'FINALIZING' : 'WHITELISTED' : 'FILED';
      return {
        id: i + 1, incidentPeriodId: Number(c.incidentPeriodId), fundingPeriodId: Number(metadata.fundingPeriodId), incidentAt: iso(c.incidentAt), filedAt: iso(metadata.filedAt), whitelistedAt: Number(metadata.whitelistedAt) ? iso(metadata.whitelistedAt) : undefined,
        filerMemberId: mappedMembers.find(member => member.address.toLowerCase() === String(metadata.filer).toLowerCase())?.id || 0, title: `Claim #${i + 1}`,
        summary: 'Narrative and evidence links are off-chain. Verify the filing commitment and evidence hash before relying on this record.',
        claimantIds: (c.claimants as bigint[]).map(Number), status,
        evidenceHash: c.evidenceHash, evidenceVersion: Number(c.evidenceVersion), currentEvidenceHash, currentEvidenceVersion: currentVersion, currentFilingHash,
        frozenEvidenceHash: Number(metadata.frozenVersion) ? metadata.frozenEvidenceHash : undefined, frozenEvidenceVersion: Number(metadata.frozenVersion) ? Number(metadata.frozenVersion) : undefined, frozenFilingHash: Number(metadata.frozenVersion) ? metadata.frozenFilingHash : undefined, frozenBundleHash: Number(metadata.frozenVersion) ? metadata.frozenBundleHash : undefined,
        revisions, evidenceUrls: [],
        award: String(award), funded: '0', finalizedBy: [...(finalizedBy.get(i + 1) || [])], defectedBy: [...(defectedBy.get(i + 1) || [])],
      } as CommunitySnapshot['claims'][number];
    });
    const mappedRefunds = refunds.map((r: any, i: number) => ({
      id: i + 1, memberId: Number(r.memberId), sourcePeriod: `Period ${r.sourcePeriodId}`, kind: CAUSES[Number(r.refundClass)] || 'REFUND',
      amount: String(r.amount), availableAt: iso(r.eligibleAt), status: REFUND_STATUSES[Number(r.status)] as CommunitySnapshot['refunds'][number]['status'] || 'HELD',
    }));
    const mappedShortfalls = shortfalls.map((item: any, i: number) => ({
      id: i + 1, cause: CAUSES[Number(item.cause)] as CommunitySnapshot['shortfalls'][number]['cause'],
      escrow: Number(item.escrowId) === lastMonthPeriodId ? 'CLAIM' as const : 'NEXT' as const,
      amount: String(item.amount), residual: String(item.residual), deadline: iso(item.deadline),
      status: item.open ? 'OPEN' as const : Number(block.timestamp) >= Number(item.deadline) ? 'EXPIRED' as const : 'CURED' as const,
      allocations: [...(allocations.get(i + 1) || new Map()).entries()].map(([memberId, amount]) => ({ memberId, amount: String(amount) })),
    }));

    const mappedSubgroups = subgroups.map((g: any, i: number) => {
      const roster = mappedMembers.filter(m => m.subgroupId === i + 1);
      const paidCount = roster.filter(m => contributions[m.id - 1]?.paid && !contributions[m.id - 1]?.defected).length;
      return { id: i + 1, name: `Subgroup #${i + 1}`, leaderMemberId: Number(g.leaderId), memberIds: roster.map(m => m.id), paidCount, valid: paidCount >= 4 && paidCount <= 7, effectivePeriodId: periodId };
    }).filter(g => g.memberIds.length || g.leaderMemberId || subgroups[g.id - 1].exists);
    let stage: CommunitySnapshot['stage'] = 'STAGE_1';
    if (currentMonth && lastMonth) {
      if (now >= Number(lastMonth.end) && now < Number(lastMonth.stage3End)) stage = 'STAGE_3';
      else if (now >= Number(currentMonth.start) + 15 * 86400) stage = 'STAGE_2B';
      else if (now >= Number(currentMonth.start)) stage = 'STAGE_2A';
    }
    const deadline = (label: string, seconds: number | bigint, kind: CommunitySnapshot['deadlines'][number]['kind'], description: string): CommunitySnapshot['deadlines'][number] => ({ label, at: iso(seconds), kind, description });
    const deadlines: CommunitySnapshot['deadlines'][number][] = [];
    if (currentMonth) {
      deadlines.push(deadline('Premium window closes', currentMonth.start, 'PREMIUM', 'Stage 1 close checks Next escrow and validates paid subgroups.'));
      deadlines.push(deadline('Whitelisting freezes', Number(currentMonth.start) + 15 * 86400, 'FINALIZE', 'Claim evidence and the unique claimant set freeze.'));
    }
    if (lastMonth) deadlines.push(deadline('Stage 3 closes', lastMonth.stage3End, 'FINALIZE', 'Silence finalizes covered non-defectors and claim/Next obligations are checked.'));
    if (Number(v.premiumFreezeDeadline)) deadlines.push(deadline('Premium cure expires', v.premiumFreezeDeadline, 'EMERGENCY', 'Uncured Next escrow shortfall can trigger termination.'));
    if (Number(v.claimHaltDeadline)) deadlines.push(deadline('Claim cure expires', v.claimHaltDeadline, 'EMERGENCY', 'Uncured claim escrow shortfall halts the community and can trigger termination.'));
    const dueTransitions: string[] = [];
    if (currentMonth && now >= Number(currentMonth.start) && !periodInfo.s1Closed && !periodInfo.savingsOnly) dueTransitions.push('Stage 1 close');
    if (lastMonth && now >= Number(lastMonth.stage3End) && !lastPeriodInfo.s3Closed) dueTransitions.push('Stage 3 close');
    if (Number(v.pendingHandoverId)) dueTransitions.push('Handover');
    if (Number(v.pendingCRChangeId)) dueTransitions.push('CR change');
    if (Number(v.premiumFreezeDeadline) && now >= Number(v.premiumFreezeDeadline)) dueTransitions.push('Premium cure expiry');
    if (Number(v.claimHaltDeadline) && now >= Number(v.claimHaltDeadline)) dueTransitions.push('Claim cure expiry');
    const currentMember = mappedMembers[Number(memberId) - 1] || emptyMember(this.account || ZERO_ADDRESS);
    const availableRefunds = BigInt(position?.available || 0);
    const memberRefunds = mappedRefunds.filter(r => r.memberId === currentMember.id && r.status !== 'PAID').reduce((sum, r) => sum + BigInt(r.amount), 0n);
    const obligationCredit = availableRefunds < BigInt(obligationQuote[2]) ? availableRefunds : BigInt(obligationQuote[2]);
    const obligationExternal = BigInt(obligationQuote[2]) - obligationCredit;
    const injections = history.logs.filter(log => log.eventName === 'SecretaryInjected');
    const warnings = ['Claim titles, narratives, evidence links and subgroup names are not stored on chain. Verify public commitments and event history.'];
    if (Number(v.calendarMonthsRemaining) < 6) warnings.push(`Calendar provisioning is low: ${Number(v.calendarMonthsRemaining)} month(s) remain. The secretary/deployer should append contiguous future months before the community stops advancing.`);
    const terminationReason = Number(v.terminationReason);
    // Block-only versions would make every transaction stale between two RPC reads.
    // Include the protocol state and member authorization nonce instead.
    const stateVersion = JSON.stringify([v.baseState, v.overlay, periodId, lastMonthPeriodId, periodInfo, lastPeriodInfo, memberId, memberInfo.nonce,
      v.coverageRequirement, v.pendingCRChangeId, v.pendingHandoverId, v.pendingEmergencyId, v.premiumFreezeDeadline, v.claimHaltDeadline,
      v.pendingTime, currentMonth, lastMonth, nextMonth, stage, obligationPeriodId, obligationQuote, obligationContribution, contributions,
      members.map((m: any) => [m.key, m.status, m.subgroupId, m.nonce]), claims.map((c: any) => [c.status, c.awards, c.paid]),
      refunds.map((r: any) => [r.status, r.amount]), shortfalls.map((item: any) => [item.open, item.residual])], (_, value) => typeof value === 'bigint' ? String(value) : value);
    let fingerprint = 2166136261;
    for (let i = 0; i < stateVersion.length; i++) fingerprint = Math.imul(fingerprint ^ stateVersion.charCodeAt(i), 16777619) >>> 0;
    const snapshot: CommunitySnapshot = {
      version: `${chainId}-${fingerprint.toString(16)}`, mode: 'viem', chainId, chainName: CHAINS[chainId as keyof typeof CHAINS]?.name || `Chain ${chainId}`,
      communityAddress, tokenAddress: token, tokenSymbol: String(tokenSymbol), decimals: Number(decimals),
      communityName: getRuntimeConfig().communityName || `Community ${String(v.communityId).slice(0, 10)}`,
      explorerUrl: getRuntimeConfig().explorerUrl || CHAINS[chainId as keyof typeof CHAINS]?.explorer || '',
      corpusUrl: getRuntimeConfig().corpusUrl || '', evidenceBaseUrl: getRuntimeConfig().evidenceBaseUrl || '', timeZone: String(v.timeZone || 'UTC'),
      baseState: BASE_STATES[Number(v.baseState)] || 'UNINITIALIZED', overlay: OVERLAYS[Number(v.overlay)] || 'NONE', stage,
      stageLabel: stage.replace('STAGE_', 'Stage '), periodId, periodName: `Period ${periodId}`,
      nextDeadline: deadlines[0] || deadline('No calendar transition', 0, 'REORG', 'Initialize the community or append a calendar.'),
      deadlines, lastMaterializedAt: iso(v.lastSyncedAt), effectiveTime: new Date(now * 1000).toISOString(),
      pendingMaterialization: Boolean(v.pendingTime), dueTransitions,
      reorgDeadline: currentMonth ? iso(Number(currentMonth.start) - 3 * 86400) : new Date(0).toISOString(),
      charterHash: String(v.charterHash), cr: String(periodInfo.cr || v.coverageRequirement), basePremium: String(quote[0]), originalPremium: String(v.originalPremium), savingsTarget: String(v.savingsTarget),
      memberCount: Number(v.memberCount), maxMembers: Number(rawMaxMembers), maxSubgroups: Number(rawMaxSubgroups), validSubgroupCount: Number(periodInfo.validSubgroups), subgroupCount: Number(v.subgroupCount), calendarMonthsRemaining: Number(v.calendarMonthsRemaining),
      currentPeriodId: periodId, lastMonthPeriodId, nextPeriodId, membershipAtCRSet: Number(v.membershipAtCRSet), stablePeriodCount: Number(v.stablePeriodCount), memberNonce: Number(memberInfo.nonce), coveredDenominator: Number(lastPeriodInfo?.coveredN || periodInfo.coveredN),
      pendingCRChangeId: Number(v.pendingCRChangeId), pendingHandoverId: Number(v.pendingHandoverId), pendingEmergencyId: Number(v.pendingEmergencyId),
      pendingCRChange: history.pendingCRChange, pendingHandover: history.pendingHandover, pendingEmergencyNomination: history.pendingEmergencyNomination,
      period: { id: periodId, cr: String(periodInfo.cr), balance: String(periodInfo.balance), validN: Number(periodInfo.validN), validSubgroups: Number(periodInfo.validSubgroups), savingsOnly: Boolean(periodInfo.savingsOnly), s1Closed: Boolean(periodInfo.s1Closed), s3Closed: Boolean(periodInfo.s3Closed), whitelistFrozen: Boolean(periodInfo.whitelistFrozen), coveredN: Number(periodInfo.coveredN), defectorCount: Number(periodInfo.defectorCount), claimReserved: String(periodInfo.claimReserved) },
      currentMemberId: Number(memberId), memberAddress: (this.account || ZERO_ADDRESS) as Address,
      memberStatus: currentMember.status, covered: currentMember.covered, pledge: currentMember.pledge, subgroupId: currentMember.subgroupId,
      savings: String(memberInfo.savings || 0), premiumRequired: String(obligationQuote[2]), premiumBase: String(obligationQuote[0]), premiumSavings: String(obligationQuote[1]),
      premiumCredit: obligationCredit.toString(), premiumExternal: obligationExternal.toString(), pendingSteps: Number(v.pendingSteps),
      maintenance: { jobId: Number(v.maintenanceProgress[0]), kind: Number(v.maintenanceProgress[1]), phase: Number(v.maintenanceProgress[2]), cursor: Number(v.maintenanceProgress[3]), pending: Number(v.maintenanceProgress[4]), active: Boolean(v.maintenanceProgress[5]) },
      premiumObligationPeriodId: obligationPeriodId, premiumObligationKind: initializationObligation ? 'INITIALIZATION' : 'ORDINARY',
      premiumObligationDeadline: iso(initializationObligation ? (nextMonth?.stage1Start || 0) : (obligationMonth?.start || 0)), premiumWindowOpen, premiumPaid, allowance: String(allowance), refundCredit: String(availableRefunds), refundSweep: { cursor: Number(v.refundSweepProgress[0]), due: Boolean(v.refundSweepProgress[1]), active: Boolean(v.refundSweepProgress[2]) }, terminalCredit: String(position?.terminalCredit || 0),
      secretary: mappedMembers.find(m => m.address.toLowerCase() === secretaryAddress) || emptyMember(v.secretary),
      advocate: mappedMembers.find(m => m.address.toLowerCase() === advocateAddress) || emptyMember(v.advocate),
      successors: successorMembers, members: mappedMembers, subgroups: mappedSubgroups, claims: mappedClaims, refunds: mappedRefunds, shortfalls: mappedShortfalls, events: history.events,
      injectionAllTime: String(injections.reduce((sum, log) => sum + BigInt(log.args.amount), 0n)),
      injectionThisPeriod: String(injections.filter(log => Number(log.args.escrowId) === periodId).reduce((sum, log) => sum + BigInt(log.args.amount), 0n)),
      communityFunds: String(v.accounting[0]), terminationReason: terminationReason === 1 ? 'Claim escrow remained uncured at the emergency deadline.' : terminationReason === 2 ? 'Next escrow remained uncured at the emergency deadline.' : terminationReason === 3 ? 'Fewer than three valid subgroups at premium-window close.' : undefined,
      chainVerified: true, codeVerified: true, tokenVerified: true, warnings, canInitialize: false,
      bootstrap: { digest: String(rawBootstrap.digest), phase: 'ACTIVATED', nextPage: Number(rawBootstrap.nextPage), totalPages: Number(rawBootstrap.totalPages), foundersLoaded: Number(rawBootstrap.foundersLoaded), subgroupsLoaded: Number(rawBootstrap.subgroupsLoaded), successorsLoaded: Number(rawBootstrap.successorsLoaded), calendarMonthsLoaded: Number(rawBootstrap.calendarMonthsLoaded) },
    };
    currentMember.refunds = String(memberRefunds);
    return snapshot;
  }
  async refresh() { return this.getSnapshot(); }

  private encodeArg(input: any, value: any): any {
    if (value === undefined || value === null) throw new Error(`E_BAD_CALLDATA: Missing ${input.name || input.type}`);
    if (input.type === 'tuple') {
      if (Array.isArray(value) || typeof value !== 'object') throw new Error(`E_BAD_CALLDATA: ${input.name} must be a tuple object`);
      const extra = Object.keys(value).filter(key => !input.components.some((c: any) => c.name === key));
      if (extra.length) throw new Error(`E_BAD_CALLDATA: Unknown tuple fields: ${extra.join(', ')}`);
      return Object.fromEntries(input.components.map((component: any) => [component.name, this.encodeArg(component, value[component.name])]));
    }
    if (input.type.endsWith('[]')) return (Array.isArray(value) ? value : [value]).map(item => this.encodeArg({ ...input, type: input.type.slice(0, -2) }, item));
    if (/^uint\d*$/.test(input.type)) {
      if (typeof value === 'string' && !/^\d+$/.test(value)) throw new Error(`E_BAD_CALLDATA: ${input.name} must be an unsigned integer`);
      return BigInt(value);
    }
    if (input.type === 'address') {
      if (!isAddress(value)) throw new Error(`E_BAD_CALLDATA: ${input.name} must be an address`);
      return getAddress(value);
    }
    if (input.type === 'bool' && typeof value !== 'boolean') throw new Error(`E_BAD_CALLDATA: ${input.name} must be boolean`);
    return value;
  }
  async approve(plan: TransactionPlan) {
    if (!this.walletClient || !this.publicClient || !this.account) throw new Error('E_WALLET_DISCONNECTED');
    const amount = BigInt(plan.amount || '0');
    if (amount <= 0n) throw new Error('E_BAD_AMOUNT: Approval amount must be positive');
    const { tokenAddress, communityAddress } = this.config();
    const token = tokenAddress || getAddress(await this.read(communityAddress, 'token')) as Address;
    const hash = await this.walletClient.writeContract({ address: token, abi: erc20Abi, functionName: 'approve', args: [communityAddress, amount], account: this.account, chain: this.chain() });
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash, confirmations: this.config().confirmations || 1 });
    if (receipt.status !== 'success') throw new Error('E_TX_REVERTED: Token approval reverted');
    return hash;
  }
  private abiSignature(fn: any): string {
    const type = (input: any): string => input.type === 'tuple' ? `(${(input.components || []).map(type).join(',')})${input.type.slice(5)}` : input.type;
    return `${fn.name}(${fn.inputs.map(type).join(',')})`;
  }
  async execute(plan: TransactionPlan): Promise<string> {
    if (!this.walletClient || !this.publicClient || !this.account) throw new Error('E_WALLET_DISCONNECTED');
    const { communityAddress } = this.config();
    const candidates = this.abi.filter((item: any) => item.type === 'function' && item.name === plan.functionName);
    if (!candidates.length) throw new Error(`E_BAD_CALLDATA: ${plan.functionName} is not in the TandaPay ABI`);
    let matching = plan.functionSignature ? candidates.filter((item: any) => this.abiSignature(item) === plan.functionSignature) : candidates.filter((item: any) => item.inputs.length === plan.args.length);
    if (matching.length !== 1) throw new Error(`E_BAD_CALLDATA: ${plan.functionSignature || plan.functionName} is ambiguous or absent (${matching.length} matches)`);
    const fn = matching[0];
    const args = fn.inputs.map((input: any, index: number) => this.encodeArg(input, plan.args[index]));
    const nonceIndex = fn.inputs.findIndex((input: any) => input.name === 'nonce');
    if (nonceIndex >= 0) {
      const memberId = BigInt(await this.read(communityAddress, 'memberIdByKey', [this.account]));
      if (!memberId) throw new Error('E_NOT_MEMBER: The connected key is not a community member');
      const member = await this.read(communityAddress, 'memberInfo', [memberId]);
      args[nonceIndex] = BigInt(member.nonce) + 1n;
    }
    // Encode with a one-function ABI so Viem cannot resolve a different overload.
    const singleAbi = [fn];
    const data = encodeFunctionData({ abi: singleAbi as any, functionName: plan.functionName, args } as any);
    return this.walletClient.sendTransaction({ to: communityAddress, data, account: this.account, chain: this.chain() });
  }
  async reconcile(tx: TxRecord): Promise<TxRecord> {
    if (!this.publicClient || !tx.hash) return tx;
    let enriched = tx;
    try {
      if (!tx.from || tx.nonce === undefined) {
        const original = await this.publicClient.getTransaction({ hash: tx.hash as `0x${string}` });
        enriched = { ...tx, from: original.from, nonce: original.nonce };
      }
      const receipt = await this.publicClient.getTransactionReceipt({ hash: tx.hash as `0x${string}` });
      if (receipt.status === 'reverted') return { ...enriched, state: 'REVERTED', error: 'Transaction reverted on chain', updatedAt: new Date().toISOString() };
      const latest = await this.publicClient.getBlockNumber();
      if (BigInt(latest) - BigInt(receipt.blockNumber) + 1n < BigInt(this.config().confirmations || 1)) return { ...enriched, state: 'PENDING_CONFIRMATION', updatedAt: new Date().toISOString() };
      return { ...enriched, state: 'SUCCESS', updatedAt: new Date().toISOString() };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/not found/i.test(message)) {
        if (enriched.from && enriched.nonce !== undefined) {
          const latest = await this.publicClient.getBlockNumber();
          for (let i = latest; i > latest - 40n && i >= 0n; i--) {
            const block = await this.publicClient.getBlock({ blockNumber: i, includeTransactions: true });
            const replacement = block.transactions.find((item: any) => item.from?.toLowerCase() === enriched.from?.toLowerCase() && item.nonce === enriched.nonce && item.hash !== tx.hash);
            if (replacement) return { ...enriched, state: 'REPLACED', replacementHash: replacement.hash, error: 'Wallet replacement observed; follow the final hash.', updatedAt: new Date().toISOString() };
          }
        }
        if (Date.now() - new Date(tx.createdAt).getTime() > 10 * 60_000) return { ...enriched, state: 'DROPPED', error: 'No receipt after the replacement window. Re-read chain state before resubmitting.', updatedAt: new Date().toISOString() };
        return enriched;
      }
      return { ...enriched, state: 'DROPPED', error: message, updatedAt: new Date().toISOString() };
    }
  }
}

