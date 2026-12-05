export type MemberStatus = "PLEDGED" | "ACTIVE" | "EXITED" | "REFUSED";
export type CommunityStatus = "FORMING" | "ACTIVE" | "FRACTURED" | "RECOVERING" | "TERMINATED_SHORTFALL";
export type ClaimState =
  | "SUBMITTED"
  | "WHITELISTED"
  | "ACTION_OPEN"
  | "ACTION_CLOSED"
  | "FUNDED"
  | "UNPAID"
  | "TIMEOUT_REVIEW"
  | "SUPERSEDED";

export interface Charter {
  id: string;
  version: string;
  coverageCriteria: string;
  burdenOfProof: string;
  evidenceRules: string[];
  rolePermissions: string[];
  subgroupRules: { min: number; max: number };
  fractureThresholdBps: number;
  recoveryDays: number;
  refundRules: string;
  amendmentRules: string;
  privacyRules: string;
  appealCorrectionRules: string;
}

export interface ProtocolProfile {
  id: "TP-P0.2";
  periodSeconds: bigint;
  minMembers: number;
  maxMembers: number;
  minSubgroupSize: number;
  maxSubgroupSize: number;
  minSubgroups: number;
  savingsNumerator: bigint;
  savingsDenominator: bigint;
}

export interface Member {
  id: string;
  subgroupId: string;
  status: MemberStatus;
  pledgedAt: bigint;
  overpayment: bigint;
  exitedAt?: bigint;
}

export interface Subgroup {
  id: string;
  memberIds: string[];
}

export interface Claim {
  id: string;
  period: bigint;
  packetId: string;
  packetVersion: string;
  charterId: string;
  charterVersion: string;
  recipientId: string;
  award: bigint;
  state: ClaimState;
  eligibleMemberIds: string[];
  actions: Record<string, "FINALIZE" | "REFUSE">;
  outcome?: "FUNDED" | "UNPAID" | "TIMEOUT";
  shortfall?: bigint;
  supersededBy?: string;
}

export interface RefundObligation {
  id: string;
  memberId: string;
  amount: bigint;
  availableAt: bigint;
  paid: boolean;
}

export interface LedgerState {
  balances: Record<string, bigint>;
  totalSupply: bigint;
}

export interface Transfer {
  from: string;
  to: string;
  amount: bigint;
  memo: string;
}

export interface CommunityState {
  profile: ProtocolProfile;
  charter: Charter;
  coverage: bigint;
  status: CommunityStatus;
  createdAt: bigint;
  period: bigint;
  periodEndsAt: bigint;
  periodOpened: boolean;
  lastExitAt?: bigint;
  recoverAt?: bigint;
  members: Record<string, Member>;
  subgroups: Record<string, Subgroup>;
  claims: Record<string, Claim>;
  refunds: Record<string, RefundObligation>;
  ledger: LedgerState;
}

export type KernelEvent =
  | { type: "community.activated"; at: bigint; openings: Record<string, { premium: bigint; overpayment: bigint; savings: bigint }> }
  | { type: "period.opened"; at: bigint; period: bigint; openings: Record<string, { premium: bigint; overpayment: bigint }> }
  | { type: "claim.submitted"; at: bigint; claimId: string; packetId: string; packetVersion: string; recipientId: string; award: bigint }
  | { type: "claim.whitelisted"; at: bigint; claimId: string }
  | { type: "action.opened"; at: bigint; claimId: string; eligibleMemberIds: string[] }
  | { type: "member.acted"; at: bigint; claimId: string; memberId: string; action: "FINALIZE" | "REFUSE" }
  | { type: "action.closed"; at: bigint; claimId: string }
  | { type: "claim.funded"; at: bigint; claimId: string; transfers: Transfer[]; refunds: RefundObligation[]; fractured: boolean }
  | { type: "claim.unpaid"; at: bigint; claimId: string; shortfall: bigint; transfers: Transfer[]; refunds: RefundObligation[]; fractured: boolean }
  | { type: "claim.timeout"; at: bigint; claimId: string }
  | { type: "period.closed"; at: bigint; period: bigint; transfers: Transfer[]; refundIds: string[]; refunds: RefundObligation[] }
  | { type: "refunds.paid"; at: bigint; transfers: Transfer[]; refundIds: string[] }
  | { type: "claim.forked"; at: bigint; claimId: string; newClaimId: string; packetId: string; packetVersion: string; reason: string };

export interface Attestation {
  profile: ProtocolProfile["id"];
  charter: { id: string; version: string };
  communityStatus: CommunityStatus;
  period: bigint;
  claim?: {
    id: string;
    packetId: string;
    packetVersion: string;
    state: ClaimState;
    outcome?: Claim["outcome"];
    award: bigint;
    shortfall?: bigint;
    signedFinalizations: number;
    signedRefusals: number;
  };
  ledger: LedgerState;
  refunds: RefundObligation[];
  eventRoot: string;
}
