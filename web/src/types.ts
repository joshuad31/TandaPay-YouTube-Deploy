export type Address = `0x${string}`;
export type BaseState = 'UNINITIALIZED' | 'INITIALIZED' | 'DEFAULT' | 'FRACTURED' | 'TERMINATED';
export type BootstrapPhase = 'NONE' | 'LOADING' | 'READY' | 'ACTIVATED';
export type BootstrapStatus = { digest: string; phase: BootstrapPhase; nextPage: number; totalPages: number; foundersLoaded: number; subgroupsLoaded: number; successorsLoaded: number; calendarMonthsLoaded: number };
export type Overlay = 'NONE' | 'PREMIUM_FREEZE' | 'CLAIM_HALT';
export type Stage = 'STAGE_1' | 'STAGE_2A' | 'STAGE_2B' | 'STAGE_3';
export type TxState =
  | 'DRAFT' | 'QUOTE_VALID' | 'AWAITING_SIGNATURE' | 'SIGNATURE_REJECTED'
  | 'SUBMITTED' | 'PENDING_CONFIRMATION' | 'DROPPED' | 'REPLACED'
  | 'REVERTED' | 'CONFIRMED' | 'SUCCESS' | 'STALE_QUOTE' | 'DISCONNECTED';

export interface TxRecord {
  id: string;
  action: string;
  label: string;
  state: TxState;
  hash?: string;
  from?: Address;
  nonce?: number;
  replacementHash?: string;
  plan?: TransactionPlan;
  quoteVersion?: string;
  createdAt: string;
  updatedAt: string;
  error?: string;
}

export interface Member {
  id: number;
  address: Address;
  name: string;
  subgroupId: number;
  status: 'NONE' | 'ACTIVE' | 'INVITED' | 'PAID_INVALID' | 'UNPAID_INVALID' | 'EXITING' | 'DEFECTOR' | 'QUIT' | 'REMOVED' | 'GRACEFUL_EXITED';
  covered: boolean;
  pledge: boolean;
  savings: string;
  refunds: string;
  role?: string;
  inactiveDays?: number;
  admittedAt?: string;
}

export interface Subgroup {
  id: number;
  name: string;
  leaderMemberId: number;
  memberIds: number[];
  paidCount: number;
  valid: boolean;
  effectivePeriodId: number;
}

export interface ClaimRevision {
  version: number;
  evidenceHash: string;
  filingHash: string;
  amendedBy: Address;
  amendedAt: string;
}

export interface Claim {
  id: number;
  incidentPeriodId: number;
  fundingPeriodId: number;
  incidentAt: string;
  filedAt: string;
  whitelistedAt?: string;
  filerMemberId: number;
  title: string;
  summary: string;
  claimantIds: number[];
  status: 'FILED' | 'WHITELISTED' | 'FINALIZING' | 'PAID' | 'BLOCKED';
  evidenceHash: string;
  evidenceVersion: number;
  currentEvidenceHash: string;
  currentEvidenceVersion: number;
  currentFilingHash: string;
  frozenEvidenceHash?: string;
  frozenEvidenceVersion?: number;
  frozenFilingHash?: string;
  frozenBundleHash?: string;
  revisions: ClaimRevision[];
  evidenceUrls: { label: string; url: string; encrypted?: boolean }[];
  award: string;
  funded: string;
  finalizedBy: number[];
  defectedBy: number[];
  selfClaim?: boolean;
  corpusQuery?: string;
}

export interface Refund {
  id: number;
  memberId: number;
  sourcePeriod: string;
  kind: string;
  amount: string;
  availableAt: string;
  status: 'QUEUED' | 'AVAILABLE' | 'PAID' | 'HELD';
  queuePosition?: number;
  holdReason?: string;
}

export interface Shortfall {
  id: number;
  cause: 'DEFECTOR' | 'UNPAID_INVALID' | 'PAID_INVALID';
  escrow: 'CLAIM' | 'NEXT';
  amount: string;
  residual: string;
  deadline: string;
  status: 'OPEN' | 'CURED' | 'EXPIRED';
  allocations: { memberId: number; amount: string }[];
}

export interface PublicEvent {
  id: string;
  name: string;
  block: number;
  timestamp: string;
  txHash: string;
  details: string;
  category: 'PREMIUM' | 'CLAIM' | 'MEMBER' | 'ROLE' | 'TIME' | 'REFUND';
}

export interface Deadline {
  label: string;
  at: string;
  kind: 'PREMIUM' | 'FINALIZE' | 'EMERGENCY' | 'REORG';
  description: string;
}

export interface CommunitySnapshot {
  version: string;
  mode: 'mock' | 'viem';
  chainId: number;
  chainName: string;
  communityAddress: Address;
  tokenAddress: Address;
  tokenSymbol: string;
  decimals: number;
  communityName: string;
  explorerUrl: string;
  corpusUrl: string;
  evidenceBaseUrl: string;
  timeZone: string;
  baseState: BaseState;
  overlay: Overlay;
  stage: Stage;
  stageLabel: string;
  periodId: number;
  periodName: string;
  nextDeadline: Deadline;
  deadlines: Deadline[];
  lastMaterializedAt: string;
  effectiveTime: string;
  pendingMaterialization: boolean;
  dueTransitions: string[];
  reorgDeadline: string;
  charterHash: string;
  cr: string;
  basePremium: string;
  originalPremium: string;
  savingsTarget: string;
  memberCount: number;
  maxMembers: number;
  maxSubgroups: number;
  validSubgroupCount: number;
  subgroupCount: number;
  calendarMonthsRemaining: number;
  currentPeriodId: number;
  lastMonthPeriodId: number;
  nextPeriodId: number;
  membershipAtCRSet: number;
  stablePeriodCount: number;
  memberNonce: number;
  pendingCRChangeId: number;
  pendingHandoverId: number;
  pendingEmergencyId: number;
  pendingHandover?: { requestId: number; nomineeMemberId: number; deadline: string };
  pendingEmergencyNomination?: { requestId: number; nomineeMemberId: number; nominatorMemberId: number; deadline: string };
  coveredDenominator?: number;
  period?: { id: number; cr: string; balance: string; validN: number; validSubgroups: number; savingsOnly: boolean; s1Closed: boolean; s3Closed: boolean; whitelistFrozen: boolean; coveredN: number; defectorCount: number; claimReserved: string };
  currentMemberId: number;
  memberAddress: Address;
  memberStatus: Member['status'];
  covered: boolean;
  pledge: boolean;
  subgroupId: number;
  savings: string;
  premiumRequired: string;
  premiumBase: string;
  premiumSavings: string;
  premiumCredit?: string;
  premiumExternal?: string;
  pendingSteps?: number;
  maintenance?: { jobId: number; kind: number; phase: number; cursor: number; pending: number; active: boolean };
  premiumObligationPeriodId: number;
  premiumObligationKind: 'INITIALIZATION' | 'ORDINARY';
  premiumObligationDeadline: string;
  premiumWindowOpen: boolean;
  premiumPaid: boolean;
  allowance: string;
  refundCredit: string;
  refundSweep: { cursor: number; due: boolean; active: boolean };
  terminalCredit?: string;
  secretary: Member;
  advocate: Member;
  successors: Member[];
  members: Member[];
  subgroups: Subgroup[];
  claims: Claim[];
  refunds: Refund[];
  shortfalls: Shortfall[];
  events: PublicEvent[];
  injectionAllTime: string;
  injectionThisPeriod: string;
  communityFunds: string;
  terminationReason?: string;
  chainVerified: boolean;
  codeVerified: boolean;
  tokenVerified: boolean;
  warnings: string[];
  canInitialize: boolean;
  bootstrap: BootstrapStatus;
  pendingCRChange?: { newCR: string; effectiveAt: string };
}

export interface TransactionPlan {
  actionId: string;
  label: string;
  functionName: string;
  functionSignature?: string;
  args: unknown[];
  amount?: string;
  funding?: 'TOKEN' | 'NONE';
  spender?: Address;
  irreversible: string[];
  consequences: string[];
  buckets: { label: string; amount: string }[];
  metadata?: Record<string, unknown>;
}

export interface TxPreview {
  title: string;
  amount: string;
  tokenSymbol: string;
  functionName: string;
  buckets: { label: string; amount: string }[];
  consequences: string[];
  deadlines: string[];
  irreversible: string[];
  approval?: { spender: Address; amount: string; currentAllowance: string };
}

export interface Adapter {
  mode: 'mock' | 'viem';
  connect(rdns?: string): Promise<Address>;
  disconnect(): Promise<void>;
  getSnapshot(): Promise<CommunitySnapshot>;
  refresh(): Promise<CommunitySnapshot>;
  switchChain(chainId: number): Promise<void>;
  watchAsset?(): Promise<boolean>;
  approve(plan: TransactionPlan): Promise<string>;
  execute(plan: TransactionPlan): Promise<string>;
  reconcile(tx: TxRecord): Promise<TxRecord>;
  subscribe?(listener: (snapshot: CommunitySnapshot) => void): () => void;
  subscribeSession?(listener: (event: 'accountsChanged' | 'chainChanged' | 'disconnect', account?: Address) => void): () => void;
}

export type PageId = 'dashboard' | 'premiums' | 'claims' | 'claim-review' | 'stage3' | 'savings' | 'refunds' | 'exits' | 'roles' | 'time' | 'termination' | 'history';
