// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {SafeERC20} from "./lib/SafeERC20.sol";

uint256 constant MAX_MEMBERS_LIMIT = 70;
uint256 constant MAX_SUBGROUPS_LIMIT = 17;

/// @title TandaPay — one immutable community per instance
/// @notice TP-P0.3 GP profile, approved DAI-compatible 18-decimal ERC-20 only.
/// @dev Calendar oracle: deployer supplies immutable contiguous local-month
/// records with exact Unix midnights (Stage 1 start, month start/end, Stage 3
/// end), encoding the configured IANA zone including DST. Only future months
/// may be appended. A30/any call materializes due transitions permissionlessly
/// at their original times; no privileged keeper is required.
contract TandaPay {
    using SafeERC20 for address;
    uint256 public constant BPS = 10_000;
    uint256 public constant FRACTURE_BPS = 1_200;
    uint256 public constant PREMIUM_CURE = 1 days;
    uint256 public constant CLAIM_CURE = 3 days;
    uint256 public constant HANDOVER_DELAY = 1 days;
    uint256 public constant LEADER_INACTIVE_DELAY = 7 days;
    uint256 public constant MAX_MEMBERS = MAX_MEMBERS_LIMIT;
    uint256 public constant MAX_SUBGROUPS = MAX_SUBGROUPS_LIMIT;
    bytes32 private constant INIT_EVENT_TOPIC = keccak256("CommunityInitialized(bytes32,bytes32,string,address,uint256,uint256,uint256,uint256,uint256,address,address,address,uint256[],uint256[])");

    enum BaseState { UNINITIALIZED, INITIALIZED, DEFAULT, FRACTURED, TERMINATED }
    enum BootstrapPhase { NONE, LOADING, READY, ACTIVATED }
    enum Overlay { NONE, PREMIUM_FREEZE, CLAIM_HALT }
    enum MemberStatus { NONE, INVITED, ACTIVE, UNPAID_INVALID, PAID_INVALID, DEFECTOR, QUIT, REMOVED, GRACEFUL_EXITED, EXITING }
    enum ClaimStatus { NONE, FILED, WHITELISTED }
    enum RefundStatus { NONE, HELD, QUEUED, AVAILABLE, PAID }
    enum Cause { DEFECTOR, UNPAID_INVALID, PAID_INVALID }
    enum AssignmentStatus { NONE, PENDING, LEADER_APPROVED, LEADER_REJECTED, ACCEPTED, MEMBER_REJECTED, EXPIRED }
    enum JobKind { NONE, PREMIUM_CLOSE, STAGE3_CLOSE, TERMINATION, ALLOCATION, NO_CLAIM_RETURN, COVERAGE_ACTIVATION, MEMBER_RELEASE }

    struct MonthConfig { uint16 year; uint8 month; uint64 stage1Start; uint64 start; uint64 end; uint64 stage3End; }
    /// @notice Immutable future timezone rule captured from the configured IANA zone.
    /// Transition weeks are 1–5, weekdays use Sunday=0, and times are local seconds.
    struct TimeZoneRule {
        int32 standardOffset; int32 daylightOffset; bool hasDST;
        uint8 startMonth; uint8 startWeek; uint8 startWeekday; uint32 startTime;
        uint8 endMonth; uint8 endWeek; uint8 endWeekday; uint32 endTime;
    }
    struct Month { uint64 stage1Start; uint64 start; uint64 end; uint64 stage3End; }
    struct Member {
        address key; uint32 subgroupId; MemberStatus status; uint32 pendingSubgroupId;
        uint256 pendingPeriodId; uint256 lastCoveredPeriodId; uint256 savings;
        uint256 firstPaid; uint32 missedPeriods; uint32 admissionId; bytes32 pledgeHash;
        bool pledgeRecorded; uint256 nonce; uint256 keyEpoch; // Reserved legacy slot; key replacement is retired.
    }
    struct Subgroup { uint32 leaderId; uint64 inactiveSince; bytes32 metadataHash; bool exists; }
    struct Period {
        uint256 id; uint256 monthIndex; uint256 cr; uint256 balance; uint256 validN;
        uint32 validSubgroups; bool savingsOnly; bool s1Closed; bool s3Closed;
        bool settled; bool whitelistFrozen; bool claimSettled; uint32 coveredN;
        uint32 defectorCount; bool recoveryReset; uint256 claimReserved;
        // Gas-redesign counters and immutable window-open snapshot.
        uint32 paidCount; uint256 baseSum; uint256 finalizedWeight;
        uint256 eligibleAtOpen; uint256 basePremium; bool baseSnapshotSet;
        uint32 claimantCount; uint256 totalClaimantAwards; uint256 terminalProtected;
    }
    struct Contribution { uint256 base; bool paid; bool defected; bool finalized; uint256 finalizedReserve; }
    struct Claim {
        uint256 incidentPeriodId; uint64 incidentAt; uint32 evidenceVersion;
        bytes32 evidenceHash; bytes32 filingHash; bytes32 reviewHash; bytes32 writeupHash;
        bytes32 leaderReviewHash; bytes32 reviewedBundleHash; ClaimStatus status; uint32 filerId; uint64 filedAt; uint64 fundingPeriodId; uint32 frozenVersion; uint64 whitelistedAt; uint32[] claimants;
        uint256[] awards; uint256 paid;
    }
    struct ClaimRevision {
        uint32 version; bytes32 evidenceHash; bytes32 filingHash;
        address amendedBy; uint64 amendedAt;
    }
    struct ClaimMetadata {
        uint256 fundingPeriodId; uint64 filedAt; uint64 whitelistedAt;
        address filer; uint32 currentVersion; bytes32 currentEvidenceHash; bytes32 currentFilingHash;
        uint32 frozenVersion; bytes32 frozenEvidenceHash; bytes32 frozenFilingHash; bytes32 frozenBundleHash;
    }
    struct Refund {
        uint256 memberId; uint256 sourcePeriodId; uint256 amount; uint64 eligibleAt;
        RefundStatus status; Cause refundClass;
    }
    struct Shortfall {
        uint256 escrowId; uint256 amount; uint256 residual; uint64 deadline;
        Cause cause; bool open;
    }
    struct Assignment {
        uint256 memberId; uint256 fromSubgroupId; uint256 toSubgroupId;
        uint256 effectivePeriodId; uint64 expiry; AssignmentStatus status; bytes32 approvalHash;
    }
    struct CRChange { uint256 id; uint256 newCR; uint64 signedAt; uint64 effectiveAt; bool exists; }
    struct Handover { uint256 id; uint256 nomineeId; uint64 deadline; bool exists; bool ordinary; }
    struct EmergencyNomination { uint256 id; uint256 nomineeId; uint256 firstSignerId; uint64 deadline; bool exists; }
    struct DefectVars { uint256 subgroupId; uint256 escrowRefund; uint256 savingsRefund; uint256 other; uint256 nextRefund; uint256 total; bool fractured; }
    struct FileClaimInput { uint256 incidentPeriodId; uint64 incidentAt; address[] coClaimants; bytes32 evidenceHash; uint32 evidenceVersion; bytes32 filingHash; uint256 nonce; }
    struct TerminalVars { uint256 count; uint256 totalAwards; uint256[] ids; uint256[] weights; uint256[] caps; uint256 remaining; uint256 weightSum; uint256 reserved; }
    struct WaterfillVars { uint256 n; uint256 remaining; uint256 share; uint256 extra; uint256 used; uint256 kept; uint256 id; uint256 allowance; uint256 take; }
    struct MaintenanceJob {
        JobKind kind; uint8 phase; uint64 scheduledAt; uint256 periodId;
        uint256 cursor; uint256 secondaryCursor; uint256 remaining; uint256 total; uint256 share; uint256 residue; uint256 mask;
        bool active;
        // Allocation sub-job continuation and parent close identity.
        uint256 parentPeriodId; uint8 parentKind; uint8 parentPhase; uint8 cureCause; uint8 cureTier; uint8 cureMode;
    }
    struct MemberPosition {
        MemberStatus status; uint32 subgroupId; uint256 savings; uint256 requiredTopUp;
        uint256 held; uint256 queued; uint256 available; uint256 liveClaim;
        uint256 terminalClaim; uint256 terminalCredit; uint256 checkpointPeriodId;
    }



    event CommunityInitialized(bytes32 indexed communityId, bytes32 charterHash, string timeZone, address token, uint256 initialCR, uint256 membershipAtCRSet, uint256 originalPremium, uint256 savingsTarget, uint256 firstInitPayment, address secretary, address advocate, address deployerAgent, uint256[] successorMemberIds, uint256[] initialPeriodIds);
    event SubgroupCreated(uint256 indexed subgroupId, uint256 leaderMemberId, bytes32 metadataHash, uint256 effectivePeriodId);
    event MemberInvited(uint256 indexed memberId, address invitee, uint256 proposedSubgroupId, uint256 inviteNonce, uint64 expiry, bytes32 charterConsentHash);
    event AssignmentApprovedByLeader(uint256 indexed assignmentId, uint256 memberId, uint256 fromSubgroupId, uint256 toSubgroupId, uint256 leaderMemberId, bytes32 approvalHash, uint64 deadline, uint256 effectivePeriodId);
    event AssignmentAccepted(uint256 indexed assignmentId, uint256 memberId, uint256 fromSubgroupId, uint256 toSubgroupId, uint256 effectivePeriodId);
    event AssignmentRejected(uint256 indexed assignmentId, uint256 memberId, bytes32 reason);
    event JoiningPledgeRecorded(uint256 indexed memberId, bytes32 pledgeHash, uint256 admissionId);
    event PremiumPaid(uint256 indexed memberId, uint256 indexed periodId, uint256 base, uint256 replenishment, uint256 externalAmount, uint256 walletCredit, uint256 excessRefundId, bool firstInit, bool appSentAutopay);
    event ClaimFiled(uint256 indexed claimId, uint256 incidentPeriodId, uint64 incidentAt, uint256[] claimantIds, bytes32 evidenceHash, uint32 evidenceVersion, bytes32 filingHash);
    event ClaimFundingPeriodAssigned(uint256 indexed claimId, uint256 indexed fundingPeriodId, uint64 filedAt);
    event ClaimVersionFrozen(uint256 indexed claimId, uint32 indexed evidenceVersion, bytes32 evidenceHash, bytes32 filingHash);
    event ClaimWhitelisted(uint256 indexed claimId, uint256 incidentPeriodId, uint256 whitelistPeriodId, uint256[] claimantIds, bytes32 evidenceHash, uint32 evidenceVersion, bytes32 reviewHash, bytes32 writeupHash, bytes32 leaderReviewHash, bytes32 whitelistSetCommitment);
    event ClaimFinalized(uint256 indexed fundingPeriodId, uint256[] claimIds, uint256 memberId, bool explicit, uint256 reservedAmount);
    event MemberDefected(uint256 indexed memberId, uint256 indexed fundingPeriodId, uint256[] claimIds, uint256 escrowRefund, uint256 savingsRefund, uint256 otherRefunds, uint256 totalPushed, uint256 oldSubgroupId, bool fractureEvaluation);
    event PremiumWindowClosed(uint256 indexed periodId, uint32 validSubgroupCount, uint256 validN, uint256 paidCount, uint256 freezeDeadline, bool terminationTriggered);
    event Stage3Closed(uint256 indexed fundingPeriodId, uint256 awards, uint256 claimHaltDeadline, uint256 premiumFreezeDeadline, uint32 recoveryStableCount, uint32 validSubgroupCount, bool terminationTriggered);
    event SecretaryInjected(uint256 indexed shortfallId, uint256 escrowId, address secretary, uint256 amount, uint256 residualAfter, bool allCured);
    event GracefulExitDeclared(uint256 indexed memberId, uint256 finalPeriodId, uint64 noticeTimestamp, uint64 effectiveAt);
    event GracefulExitEffective(uint256 indexed memberId, uint256 finalPeriodId, bytes32 outcome);
    event MemberQuit(uint256 indexed memberId, uint256 periodId, bytes32 reason, uint256 effectivePeriodId);
    event MemberRemoved(uint256 indexed memberId, address advocate, bytes32 evidenceHash, uint256 effectivePeriodId);
    event RefundWithdrawn(uint256 indexed memberId, uint256[] refundIds, uint256 amount, address recipient);
    event ClaimPaid(uint256 indexed fundingPeriodId, uint256 claimantId, uint256 award, uint256 escrowId, bool terminationEntitlement);
    event ClaimSettlementCompleted(uint256 indexed fundingPeriodId, uint256 totalAwards);
    event CRChangeScheduled(uint256 indexed changeId, uint256 oldCR, uint256 newCR, uint64 signedAt, uint64 effectiveAt, bool hasWhitelistedClaim);
    event CRChangeEffective(uint256 indexed changeId, uint256 oldCR, uint256 newCR, uint256 membershipAtCRSet, uint256 originalPremium, uint256 savingsTarget, uint64 effectiveAt);
    event CRChangeCancelled(uint256 indexed changeId, uint64 effectiveAt);

    event SecretarySuccessorsSet(uint256[] successorMemberIds, uint256 listVersion);
    event SecretaryHandoverRequested(uint256 indexed requestId, uint256 nomineeMemberId, uint64 deadline);
    event SecretaryRoleAccepted(uint256 indexed requestId, address oldSecretary, address newSecretary);
    event HandoverExpired(uint256 indexed requestId, uint256 nomineeMemberId, address newSecretary);
    event EmergencySecretaryHandoffNominated(uint256 indexed requestId, uint256 nomineeMemberId, uint256 nominatorMemberId, uint64 deadline);
    event EmergencySecretaryHandoffCompleted(uint256 indexed requestId, uint256 nomineeMemberId, uint256[] nominatorMemberIds, address newSecretary);
    event AdvocateChanged(address oldAdvocate, address newAdvocate);
    event SubgroupLeaderChanged(uint256 indexed subgroupId, uint256 oldLeaderMemberId, uint256 newLeaderMemberId, bytes32 authority);
    event TimeSynchronized(uint64 throughTimestamp, bytes32 baseState, bytes32 overlay, uint256[] dueIds);
    event CommunityTerminated(uint256 indexed reason, uint256 shortfallId, uint256 unmetEscrowId, uint256 unmetAmount, uint64 terminatedAt);
    event FractureRecovered(uint256[] stablePeriodIds, uint256 stableCount);
    event FractureEntered(uint256 indexed periodId, uint32 defectorCount, uint32 denominator);
    event SecretarySucceeded(address oldSecretary, address newSecretary, bytes32 triggerActionId, uint64 effectiveAt);
    event MemberStatusChanged(uint256 indexed memberId, uint256 periodId, MemberStatus fromStatus, MemberStatus toStatus, bytes32 reason);
    event CoverageActivated(uint256 indexed periodId, uint256[] memberIds, uint256 escrowId);
    event SubgroupInvalidated(uint256 indexed subgroupId, uint256 periodId, uint256 paidCount, uint256[] paidInvalidMemberIds);
    event SavingsDebited(uint256 indexed shortfallId, uint256 memberId, uint256 amount, uint256 balanceAfter, uint8 tier);
    event SavingsCredited(uint256 indexed memberId, uint256 indexed periodId, uint256 amount);
    event RefundCredited(uint256 indexed refundId, uint256 memberId, uint256 sourcePeriodId, uint8 refundClass, uint256 amount, RefundStatus status, bytes32 holdReason, uint64 eligibleAt);
    event RefundStatusChanged(uint256 indexed refundId, RefundStatus fromStatus, RefundStatus toStatus, bytes32 reason);
    event ShortfallCreated(uint256 indexed shortfallId, Cause cause, uint256 escrowId, uint256 amount, uint64 deadline);
    event ShortfallCured(uint256 indexed shortfallId, uint256 amount);
    event PeriodAdvanced(uint256 completedPeriodId, uint256 newPeriodId, uint256 oldCurrentAsLastMonthId, uint256 nextAsCurrentId, uint256 newNextId);
    event CalendarMonthAppended(uint256 monthIndex, uint64 stage1Start, uint64 start, uint64 end, uint64 stage3End);
    event BootstrapCommitted(bytes32 indexed digest, uint32 founders, uint32 subgroups, uint32 successors, uint32 calendarMonths, uint32 totalPages);
    event BootstrapPageApplied(bytes32 indexed digest, uint32 indexed globalPageIndex, uint8 section, uint32 firstRecordIndex, uint32 recordCount);
    event BootstrapActivated(bytes32 indexed digest);
    event Advanced(uint256 indexed jobId, uint8 indexed phase, bool done, uint256 pending, uint256 workUnits);
    event Stage1WindowOpened(uint256 indexed periodId, uint256 eligibleAtOpen, uint256 basePremium, bytes32 rosterCommitment);
    event MaintenanceRequired(uint256 indexed jobId, uint8 kind, uint256 pending);
    event TerminalCreditMaterialized(uint256 indexed memberId, uint256 amount, uint256 checkpointPeriodId);
    event TerminalWithdrawn(uint256 indexed memberId, uint256 refunds, uint256 terminalCredit, uint256 total, address recipient);
    event MemberRefundCredited(uint256 indexed memberId, uint256 indexed sourcePeriodId, uint8 refundClass, uint256 amount, RefundStatus status, uint64 eligibleAt);
    event RefundSwept(uint256 indexed refundId, uint256 indexed memberId, address indexed recipient, uint256 amount, uint256 sourcePeriodId);
    event RefundSweepProgress(uint256 cursor, uint256 paidCount, uint256 paidAmount, bool done);

    error Unauthorized(); error BadAddress(); error BadAmount(); error BadToken();
    error AlreadyInitialized(); error NotInitialized(); error StateForbidden();
    error WindowClosed(); error WindowNotOpen(); error NotMember();
    error InvalidSubgroupSize(); error LeaderApprovalRequired(); error AlreadyPaid();
    error AlreadyFinalized(); error AlreadyDefected(); error AlreadyWithdrawn();
    error ZeroRefund(); error AlreadyPaidClaim(); error ClaimNotEligible();
    error ClaimNotWhitelisted(); error ShortfallOpen(); error NothingDue();
    error TransferFailed(); error ReentrantCall(); error StaleNonce();
    error ExpiredAuthorization(); error InvalidSignature(); error BadCalendar();
    error LedgerInvariant(); error TimeBehind(); error CommunityFull();
    error UseBoundedBootstrap(); error BadBootstrap(); error BootstrapAlreadyStarted();
    error WrongBootstrapDigest(); error BootstrapPageOrder(); error BootstrapPageHash();
    error BootstrapNotReady(); error BootstrapIncomplete(); error BootstrapWindow();
    error InvalidIncidentTime(); error NotAdmittedAtIncident(); error ClaimAmendmentNotAllowed(); error StaleClaimVersion();
    error CatchUpRequired(); error ClaimantLimit(); error WrongClaimant(); error MaxAmountExceeded();
    error NoEntitlement(); error InvalidJobState();
    // Retained in the public ABI for compatibility with the monolithic deployment.
    error TokenReturnedFalse();
    struct MemberConfig { address key; uint256 subgroupId; bytes32 joiningPledgeHash; }
    struct SubgroupConfig { uint256 leaderMemberId; bytes32 metadataHash; }
    struct InitializeConfig {
        bytes32 charterHash; string timeZone; uint256 initialCR; address secretary; address advocate;
        uint256[] successors; MemberConfig[] members; SubgroupConfig[] subgroups;
        MonthConfig[] calendar; uint256 initialMonthIndex; TimeZoneRule timeZoneRule;
    }
    struct InitEventData {
        bytes32 charterHash; string timeZone; address token; uint256 initialCR; uint256 membershipAtCRSet;
        uint256 originalPremium; uint256 savingsTarget; uint256 firstInitPayment; address secretary;
        address advocate; address deployerAgent; uint256[] successors; uint256[] initialPeriodIds;
    }
    struct BootstrapPage {
        uint8 section; uint32 globalPageIndex; bytes records;
    }
    struct BootstrapStatus {
        bytes32 digest; BootstrapPhase phase;
        uint32 nextPage; uint32 totalPages;
        uint32 foundersLoaded; uint32 subgroupsLoaded;
        uint32 successorsLoaded; uint32 calendarMonthsLoaded;
    }

    /// @notice Storage shared with linked delegatecall libraries.
    struct Data {
        bytes32 communityId; bytes32 charterHash; string timeZone;
        address token; address deployerAgent;
        BaseState baseState; Overlay overlay;
        uint256 coverageRequirement; uint256 originalPremium; uint256 savingsTarget;
        uint256 firstInitPayment; uint256 membershipAtCRSet; uint256 currentPeriodId;
        uint256 nextPeriodId; uint256 lastMonthPeriodId; uint256 stablePeriodCount;
        uint256 terminationReason; uint64 claimHaltDeadline; uint64 premiumFreezeDeadline;
        uint256 totalInflows; uint256 totalOutflows; uint256 strandedX; uint256 lastSyncedAt;
        address secretary; address advocate; uint32 memberCount; uint32 subgroupCount;
        uint256 successorsVersion; uint256[] successors;
        uint256 pendingCRChangeId; uint256 pendingHandoverId; uint256 pendingEmergencyId;
        uint256 emergencyUsedPeriodId;
        Month[] _months; mapping(uint256 => Month) _monthById;
        mapping(uint256 => Period) _periods;
        mapping(uint256 => mapping(uint256 => Contribution)) _contributions;
        mapping(uint256 => Member) _members; mapping(address => uint256) memberIdByKey;
        mapping(uint256 => Subgroup) _subgroups; mapping(uint256 => Claim) _claims;
        mapping(uint256 => uint256) _claimPeriod;
        mapping(uint256 => mapping(address => uint256)) _activeClaim; // Reserved legacy slot; no new reads/writes.
        mapping(uint256 => mapping(uint256 => bool)) _covered;
        mapping(uint256 => mapping(uint256 => bool)) _paidInvalid;
        mapping(uint256 => mapping(uint256 => uint256)) _claimAward;
        mapping(uint256 => mapping(uint256 => uint256)) _terminalReserves;
        mapping(RefundStatus => uint256) _refundTotals;
        Refund[] _refunds; Shortfall[] _shortfalls; Assignment[] _assignments;
        mapping(uint256 => uint256) assignmentIdByMember;
        uint256 nextAssignmentId; uint256 nextClaimId; uint256 nextRefundId;
        uint256 nextShortfallId; uint256 nextCRChangeId; uint256 nextHandoverId;
        uint256 nextEmergencyId; uint256 _locked; bool _syncing;
        uint256[] _periodIds; mapping(uint256 => Handover) _handovers;
        mapping(uint256 => CRChange) _crChanges;
        mapping(uint256 => EmergencyNomination) _emergencyNominations;
        mapping(uint256 => uint256) _shortfallSubgroups;

        // C1 running ledger totals and bounded indexes. Fresh deployments only;
        // these fields are appended so the pre-existing layout is preserved.
        uint256 totalUnallocated;
        uint256 totalSavings;
        uint256 totalClaimLiabilities;
        mapping(uint256 => uint256) _periodClaimLiabilities;
        mapping(uint256 => uint256) _periodTerminalClaimLiabilities;
        mapping(uint256 => uint256[]) _refundIdsBySourcePeriod;
        mapping(uint64 => uint256[]) _refundIdsByMaturity;
        uint64[] _refundMaturities;
        mapping(uint64 => bool) _refundMaturityKnown;
        uint256 _refundMaturityCursor;
        mapping(uint256 => mapping(RefundStatus => uint256)) _memberRefundHead;
        mapping(uint256 => mapping(RefundStatus => uint256)) _memberRefundTail;
        mapping(uint256 => uint256) _refundNext;
        mapping(uint256 => uint256) _refundPrev;
        mapping(uint256 => uint256[]) _whitelistedClaimIdsByPeriod;
        mapping(uint256 => bool) _periodHasWhitelistedClaim;
        mapping(uint256 => uint256[]) _coveredMemberIdsByPeriod;
        mapping(uint256 => uint256) _escrowOpenShortfallResidual;
        mapping(uint256 => uint256) _escrowShortfallHead;
        mapping(uint256 => uint256) _escrowShortfallTail;
        mapping(uint256 => uint256) _shortfallNext;
        mapping(uint256 => uint256) _shortfallPrev;
        mapping(uint256 => uint256[]) _subgroupMemberIds;
        mapping(uint256 => mapping(uint256 => bool)) _memberSubgroupIndexed;
        uint256[] _activePeriodIds;
        mapping(uint256 => uint256) _activePeriodIndex;
        bool hasPendingAssignments;
        bool hasExitingMembers;
        bool hasReleasableLeavers;
        bool leadersDirty;
        // Immutable future timezone rule established at A01. Appended so the
        // pre-C1 storage layout remains intact for fresh deployments.
        int32 tzStandardOffset; int32 tzDaylightOffset; bool tzHasDST;
        uint8 tzStartMonth; uint8 tzStartWeek; uint8 tzStartWeekday; uint32 tzStartTime;
        uint8 tzEndMonth; uint8 tzEndWeek; uint8 tzEndWeekday; uint32 tzEndTime;

        // Bounded bootstrap metadata. Live BaseState remains UNINITIALIZED until
        // the committed configuration has been completely loaded and activated.
        BootstrapPhase bootstrapPhase; bytes32 bootstrapDigest;
        uint32 bootstrapNextPage; uint32 bootstrapTotalPages;
        uint32 bootstrapCalendarPages; uint32 bootstrapSubgroupPages;
        uint32 bootstrapFounderPages; uint32 bootstrapSuccessorPages;
        uint32 bootstrapFoundersLoaded; uint32 bootstrapSubgroupsLoaded;
        uint32 bootstrapSuccessorsLoaded; uint32 bootstrapCalendarMonthsLoaded;
        uint32 bootstrapCalendarCount; uint32 bootstrapSubgroupCount;
        uint32 bootstrapFounderCount; uint32 bootstrapSuccessorCount;
        uint256 bootstrapInitialMonthIndex; uint256 bootstrapInitialCR;
        address bootstrapSecretary; address bootstrapAdvocate;
        mapping(uint256 => bytes32) _bootstrapPageHashes;

        // Claim lifecycle v2. Appended so the pre-existing layout remains intact.
        uint64 bootstrapActivatedAt;
        mapping(uint256 => uint64) _admittedAt;
        mapping(uint256 => uint256) _claimFiler;
        mapping(uint256 => uint64) _claimFiledAt;
        mapping(uint256 => uint64) _claimWhitelistedAt;
        mapping(uint256 => uint32) _claimCurrentVersion;
        mapping(uint256 => bytes32) _claimCurrentEvidenceHash;
        mapping(uint256 => bytes32) _claimCurrentFilingHash;
        mapping(uint256 => uint32) _claimFrozenVersion;
        mapping(uint256 => bytes32) _claimFrozenEvidenceHash;
        mapping(uint256 => bytes32) _claimFrozenFilingHash;
        mapping(uint256 => TandaPay.ClaimRevision[]) _claimRevisions;
        mapping(uint256 => uint256) _claimFiledPeriod;

        // Gas-bounded redesign v3. Appended; no existing slot is moved.
        MaintenanceJob _maintenanceJob;
        uint256 _maintenanceJobId;
        bool _terminating;
        mapping(uint256 => uint32[]) _periodClaimantIds;
        mapping(uint256 => mapping(uint256 => uint256)) _periodClaimantCaps;
        mapping(uint256 => mapping(uint256 => uint256)) _liveClaimAward;
        mapping(uint256 => mapping(uint256 => uint256)) _liveClaimantEntitlement;
        mapping(uint256 => mapping(uint256 => uint256)) _terminalClaimantAward;
        mapping(uint256 => mapping(uint256 => uint256)) _claimAwardPaid;
        mapping(uint256 => uint256) _terminalMemberCredit;
        mapping(uint256 => uint256) _memberLiveClaimTotal;
        mapping(uint256 => uint256) _memberTerminalClaimTotal;
        mapping(uint256 => uint256) _memberAggregateRefundTotal;
        mapping(uint256 => mapping(TandaPay.RefundStatus => uint256)) _memberRefundTotals;
        uint256 totalTerminalMemberCredits;
        uint256 totalPendingReturns;
        mapping(uint256 => bool) _terminalPeriodReserved;
        mapping(uint256 => uint256[]) _filedClaimIdsByPeriod;
        uint64 lastMemberReleaseAttempt;

        // Immutable membership identity for open-claim reservations. Appended;
        // the legacy address-keyed _activeClaim slot above remains reserved.
        mapping(uint256 => mapping(uint256 => uint256)) _activeClaimById;

        // Refund/recovery v4. Appended; no existing slot is moved.
        uint256 _fractureEpoch;
        uint256 _fractureEpochStartPeriodId;
        uint256[3] _recoveryWindow;
        uint8 _recoveryWindowCount;
        bool _refundSweepDue;
        uint256 _nextRefundSweepId;
    }

    Data private _data;

    function _storage() private pure returns (Data storage s) {
        assembly { s.slot := 0 }
    }

    modifier nonReentrant() {
        Data storage s = _storage();
        if (s._locked != 1) revert ReentrantCall();
        s._locked = 2; _; s._locked = 1;
    }
    modifier onlyDeployer() { if (msg.sender != _storage().deployerAgent) revert Unauthorized(); _; }
    modifier whenActivated() { if (_storage().baseState == BaseState.UNINITIALIZED) revert NotInitialized(); _; }
    modifier activeNoOverlay() {
        Data storage s = _storage();
        if (s.baseState == BaseState.TERMINATED || s.overlay != Overlay.NONE) revert StateForbidden();
        _;
    }

    uint8 private constant TOKEN_DECIMALS = 18;

    constructor(address token_, address deployerAgent_, string memory timeZone_, bytes32 communityId_, bytes32 charterHash_) {
        Data storage s = _storage();
        if (token_ == address(0) || deployerAgent_ == address(0)) revert BadAddress();
        if (!SafeERC20.code(token_) || SafeERC20.decimals(token_) != TOKEN_DECIMALS) revert BadToken();
        if (bytes(timeZone_).length == 0 || communityId_ == bytes32(0) || charterHash_ == bytes32(0)) revert BadAmount();
        s.token = token_; s.deployerAgent = deployerAgent_; s.timeZone = timeZone_;
        s.communityId = communityId_; s.charterHash = charterHash_;
        s._locked = 1;
        s.nextAssignmentId = 1; s.nextClaimId = 1; s.nextRefundId = 1;
        s.nextShortfallId = 1; s.nextCRChangeId = 1; s.nextHandoverId = 1;
        s.nextEmergencyId = 1;
    }

// ---------- ABI-preserving public state getters ----------
    function communityId() external view returns (bytes32) { return _storage().communityId; }
    function charterHash() external view returns (bytes32) { return _storage().charterHash; }
    function timeZone() external view returns (string memory) { return _storage().timeZone; }
    function token() external view returns (address) { return _storage().token; }
    function deployerAgent() external view returns (address) { return _storage().deployerAgent; }
    function baseState() external view returns (BaseState) { return _storage().baseState; }
    function overlay() external view returns (Overlay) { return _storage().overlay; }
    function coverageRequirement() external view returns (uint256) { return _storage().coverageRequirement; }
    function originalPremium() external view returns (uint256) { return _storage().originalPremium; }
    function savingsTarget() external view returns (uint256) { return _storage().savingsTarget; }
    function firstInitPayment() external view returns (uint256) { return _storage().firstInitPayment; }
    function membershipAtCRSet() external view returns (uint256) { return _storage().membershipAtCRSet; }
    function currentPeriodId() external view returns (uint256) { return _storage().currentPeriodId; }
    function nextPeriodId() external view returns (uint256) { return _storage().nextPeriodId; }
    function lastMonthPeriodId() external view returns (uint256) { return _storage().lastMonthPeriodId; }
    function stablePeriodCount() external view returns (uint256) { return _storage().stablePeriodCount; }
    function terminationReason() external view returns (uint256) { return _storage().terminationReason; }
    function claimHaltDeadline() external view returns (uint64) { return _storage().claimHaltDeadline; }
    function premiumFreezeDeadline() external view returns (uint64) { return _storage().premiumFreezeDeadline; }
    function totalInflows() external view returns (uint256) { return _storage().totalInflows; }
    function totalOutflows() external view returns (uint256) { return _storage().totalOutflows; }
    function strandedX() external view returns (uint256) { return _storage().strandedX; }
    function lastSyncedAt() external view returns (uint256) { return _storage().lastSyncedAt; }
    function secretary() external view whenActivated returns (address) { return _storage().secretary; }
    function advocate() external view whenActivated returns (address) { return _storage().advocate; }
    function memberCount() external view returns (uint32) { return _storage().memberCount; }
    function subgroupCount() external view returns (uint32) { return _storage().subgroupCount; }
    function successorsVersion() external view returns (uint256) { return _storage().successorsVersion; }
    function pendingCRChangeId() external view returns (uint256) { return _storage().pendingCRChangeId; }
    function pendingHandoverId() external view returns (uint256) { return _storage().pendingHandoverId; }
    function pendingEmergencyId() external view returns (uint256) { return _storage().pendingEmergencyId; }
    function emergencyUsedPeriodId() external view returns (uint256) { return _storage().emergencyUsedPeriodId; }
    function memberIdByKey(address) external view whenActivated returns (uint256) {
        address key; assembly { key := calldataload(4) }
        return _storage().memberIdByKey[key];
    }
    function assignmentIdByMember(uint256) external view returns (uint256) {
        uint256 memberId_; assembly { memberId_ := calldataload(4) }
        return _storage().assignmentIdByMember[memberId_];
    }
    function nextAssignmentId() external view returns (uint256) { return _storage().nextAssignmentId; }
    function nextClaimId() external view returns (uint256) { return _storage().nextClaimId; }
    function nextRefundId() external view returns (uint256) { return _storage().nextRefundId; }
    function nextShortfallId() external view returns (uint256) { return _storage().nextShortfallId; }
    function nextCRChangeId() external view returns (uint256) { return _storage().nextCRChangeId; }
    function nextHandoverId() external view returns (uint256) { return _storage().nextHandoverId; }
    function nextEmergencyId() external view returns (uint256) { return _storage().nextEmergencyId; }
    function successors(uint256) external view whenActivated returns (uint256) {
        uint256 index; assembly { index := calldataload(4) }
        return _storage().successors[index];
    }

// ---------- ABI-preserving external API ----------
    function appendCalendarMonths(MonthConfig[] calldata additions) external whenActivated nonReentrant {
        TandaPayCalendarLib.appendCalendarMonths(_storage(), additions);
    }
    /// @notice Permissionless deterministic maintenance: append the next `count`
    /// months using the immutable timezone rule. Callers cannot choose timestamps.
    function appendNextCalendarMonths(uint256 count) external whenActivated nonReentrant {
        TandaPayCalendarLib.appendNextCalendarMonths(_storage(), count);
    }
    function calendarMonthConfig(uint16 year, uint8 month) external view whenActivated returns (MonthConfig memory) {
        _readResult(year, month);
    }
    function initialize(InitializeConfig calldata cfg) external onlyDeployer nonReentrant {
        TandaPayLedgerLib.initialize(_storage(), cfg);
    }
    function computeBootstrapDigest(InitializeConfig calldata cfg) external view returns (bytes32) {
        bytes memory encoded = TandaPayReadCodecLib.computeBootstrapDigestEncoded(_storage(), cfg);
        assembly { return(add(encoded, 32), mload(encoded)) }
    }
    function beginBootstrap(InitializeConfig calldata cfg, bytes32 expectedDigest) external onlyDeployer nonReentrant {
        TandaPayBootstrapLib.beginBootstrap(_storage(), cfg, expectedDigest);
    }
    function applyBootstrapPages(bytes32 digest, BootstrapPage[] calldata pages) external nonReentrant {
        TandaPayBootstrapLib.applyBootstrapPages(_storage(), digest, pages);
    }
    function activateBootstrap(bytes32 digest) external nonReentrant {
        TandaPayBootstrapLib.activateBootstrap(_storage(), digest);
    }
    function bootstrapStatus() external view returns (BootstrapStatus memory) {
        _readResult(0, 0);
    }
    function bootstrapPageHash(uint256 pageIndex) external view returns (bytes32) {
        _readResult(pageIndex, 0);
    }
    function accounting() external view whenActivated returns (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) {
        _readResult(0, 0);
    }
    function auditLedger() external view whenActivated returns (bool ok, uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) {
        _readResult(0, 0);
    }
    function advance(uint256 maxSteps) external whenActivated nonReentrant returns (bool done, uint256 pending) {
        return TandaPayMaintenanceLib.advance(_storage(), maxSteps);
    }
    function syncTime(uint256 maxSteps) external whenActivated nonReentrant returns (bool complete) {
        (complete,) = TandaPayMaintenanceLib.advance(_storage(), maxSteps);
    }
    function pendingSteps() external view whenActivated returns (uint256) {
        _readResult(0, 0);
    }
    function maintenanceProgress() external view whenActivated returns (uint256 jobId, uint8 kind, uint8 phase, uint256 cursor, uint256 pending, bool active) {
        _readResult(0, 0);
    }
    function claimantAward(uint256 periodId_, uint256 memberId_) external view whenActivated returns (uint256 award, uint256 paid) {
        _readResult(periodId_, memberId_);
    }
    function syncThrough(uint256 throughTimestamp) external whenActivated nonReentrant {
        if (throughTimestamp > block.timestamp) revert BadCalendar();
        TandaPayMaintenanceLib._syncThrough(_storage(), throughTimestamp);
    }
    function premiumQuote(uint256 memberId_, uint256 periodId_) external view whenActivated returns (uint256 base, uint256 replenishment, uint256 required, bool savingsOnly) {
        _readResult(memberId_, periodId_);
    }
    function basePremiumFor(uint256 periodId_) external view whenActivated returns (uint256) {
        _readResult(periodId_, 0);
    }
    function payPremium(uint256 periodId_, uint256 maxAmount, uint256 nonce, bool appSentAutopay) external whenActivated nonReentrant {
        TandaPayPremiumLib.payPremium(_storage(), periodId_, maxAmount, nonce, appSentAutopay);
    }
    function createSubgroup(uint256 leaderMemberId, bytes32 metadataHash, uint256 effectivePeriodId, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRosterLib.createSubgroup(_storage(), leaderMemberId, metadataHash, effectivePeriodId, nonce);
    }
    function inviteMember(address candidate, uint256 proposedSubgroupId, bytes32 charterConsentHash, uint256 nonce, uint256 expiry) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRosterLib.inviteMember(_storage(), candidate, proposedSubgroupId, charterConsentHash, nonce, expiry);
    }
    function approveAssignment(uint256 assignmentId, uint256 memberId_, uint256 toSubgroupId, bool accepted, uint256 effectivePeriodId, uint256 nonce, uint256 deadline, bytes calldata leaderSignature) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRosterLib.approveAssignment(_storage(), assignmentId, memberId_, toSubgroupId, accepted, effectivePeriodId, nonce, deadline, leaderSignature);
    }
    function respondToAssignment(uint256 assignmentId, bool accepted, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRosterLib.respondToAssignment(_storage(), assignmentId, accepted, nonce);
    }
    function recordJoiningPledge(uint256 admissionId, bytes32 pledgeHash, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRosterLib.recordJoiningPledge(_storage(), admissionId, pledgeHash, nonce);
    }
    function withdraw() external whenActivated nonReentrant {
        TandaPayRefundLib.withdraw(_storage());
    }
    function sweepRefunds() external whenActivated nonReentrant returns (uint256 cursor, uint256 paidCount, uint256 paidAmount, bool done) {
        return TandaPayRoleLib.sweepRefunds(_storage());
    }
    function withdrawRefund(uint256[] calldata refundIds, uint256 expectedTotal) external whenActivated nonReentrant {
        TandaPayRefundLib.withdrawRefund(_storage(), refundIds, expectedTotal);
    }
    function availableRefund(uint256 memberId_) external view whenActivated returns (uint256) {
        return _storage()._memberRefundTotals[memberId_][RefundStatus.AVAILABLE];
    }
    function memberPosition(uint256 memberId_) external view whenActivated returns (MemberPosition memory) {
        _readResult(memberId_, 0);
    }
    function fileClaimCommitment(FileClaimInput calldata q) external whenActivated activeNoOverlay nonReentrant {
        TandaPayClaimLib.fileClaimCommitment(_storage(), q);
    }
    function whitelistClaim(uint256 claimId, uint32 evidenceVersion, bytes32 reviewedBundleHash, bytes32 reviewHash, bytes32 writeupHash, bytes32 leaderReviewHash, uint256 nonce, uint64 deadline) external whenActivated activeNoOverlay nonReentrant {
        TandaPayClaimLib.whitelistClaim(_storage(), claimId, evidenceVersion, reviewedBundleHash, reviewHash, writeupHash, leaderReviewHash, nonce, deadline);
    }
    function finalizeClaim(uint256 periodId, uint256[] calldata claimIds, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayClaimLib.finalizeClaim(_storage(), periodId, claimIds, nonce);
    }
    function defect(uint256 periodId, uint256[] calldata claimIds, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayClaimLib.defect(_storage(), periodId, claimIds, nonce);
    }
    function injectShortfall(uint256 shortfallId, uint256 amount, uint256 nonce) external whenActivated nonReentrant {
        TandaPayShortfallLib.injectShortfall(_storage(), shortfallId, amount, nonce);
    }
    function closeStage3(uint256 periodId) external whenActivated nonReentrant {
        TandaPayStage3Lib.closeStage3(_storage(), periodId);
    }
    function claimPayout(uint256 periodId) external whenActivated nonReentrant {
        TandaPayTerminalLib.claimPayout(_storage(), periodId);
    }
    function declareGracefulExit(uint256 finalPeriodId, uint256 nonce) external whenActivated nonReentrant {
        TandaPayRosterLib.declareGracefulExit(_storage(), finalPeriodId, nonce);
    }
    function quit(uint256 periodId, uint256 nonce) external whenActivated nonReentrant {
        TandaPayRosterLib.quit(_storage(), periodId, nonce);
    }
    function removeMember(uint256 memberId_, bytes32 evidenceHash, uint256 nonce) external whenActivated nonReentrant {
        TandaPayRosterLib.removeMember(_storage(), memberId_, evidenceHash, nonce);
    }
    function recoverFracture(uint256 stablePeriodId) external whenActivated nonReentrant {
        TandaPayRoleLib.recoverFracture(_storage(), stablePeriodId);
    }
    function setSecretarySuccessors(uint256[] calldata ids, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.setSecretarySuccessors(_storage(), ids, nonce);
    }
    function requestSecretaryHandover(uint256 nomineeMemberId, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.requestSecretaryHandover(_storage(), nomineeMemberId, nonce);
    }
    function acceptSecretaryRole(uint256 requestId, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.acceptSecretaryRole(_storage(), requestId, nonce);
    }
    function nominateEmergencySecretary(uint256 periodId, uint256 nomineeMemberId, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.nominateEmergencySecretary(_storage(), periodId, nomineeMemberId, nonce);
    }
    function confirmEmergencySecretary(uint256 requestId, uint256 nomineeMemberId, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.confirmEmergencySecretary(_storage(), requestId, nomineeMemberId, nonce);
    }
    function setAdvocate(address newAdvocate, uint256 nonce, uint256 deadline) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.setAdvocate(_storage(), newAdvocate, nonce, deadline);
    }
    function setSubgroupLeader(uint256 subgroupId, uint256 newLeaderMemberId, uint256 nonce, uint256 deadline) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.setSubgroupLeader(_storage(), subgroupId, newLeaderMemberId, nonce, deadline);
    }
    function scheduleCRChange(uint256 newCR, uint256 nonce) external whenActivated activeNoOverlay nonReentrant {
        TandaPayRoleLib.scheduleCRChange(_storage(), newCR, nonce);
    }
    function terminate(uint256 triggerId) external whenActivated nonReentrant {
        TandaPayTerminalLib.terminate(_storage(), triggerId);
    }
    function monthConfig(uint256 monthIndex) external view whenActivated returns (uint64 stage1Start, uint64 start, uint64 end, uint64 stage3End) {
        _readResult(monthIndex, 0);
    }
    function monthCount() external view whenActivated returns (uint256) {
        _readResult(0, 0);
    }
    function calendarMonthsRemaining() external view whenActivated returns (uint256) {
        _readResult(0, 0);
    }
    function periodInfo(uint256 periodId) external view whenActivated returns (Period memory) {
        _readResult(periodId, 0);
    }
    function memberInfo(uint256 memberId_) external view whenActivated returns (Member memory) {
        _readResult(memberId_, 0);
    }
    function subgroupInfo(uint256 subgroupId) external view whenActivated returns (Subgroup memory) {
        _readResult(subgroupId, 0);
    }
    function contribution(uint256 periodId, uint256 memberId_) external view whenActivated returns (Contribution memory) {
        _readResult(periodId, memberId_);
    }
    function isCovered(uint256 periodId, uint256 memberId_) external view whenActivated returns (bool) {
        _readResult(periodId, memberId_);
    }
    function claimInfo(uint256 claimId) external view whenActivated returns (Claim memory) {
        _readResult(claimId, 0);
    }
    function claimMetadata(uint256 claimId) external view whenActivated returns (ClaimMetadata memory) {
        _readResult(claimId, 0);
    }
    function admittedAt(uint256 memberId_) external view whenActivated returns (uint64) {
        _readResult(memberId_, 0);
    }
    function refundInfo(uint256 refundId) external view whenActivated returns (Refund memory) {
        _readResult(refundId, 0);
    }
    function refundSweepProgress() external view whenActivated returns (uint256 cursor, bool due, bool active) {
        _readResult(0, 0);
    }
    function refundQueuePosition(uint256 refundId) external view whenActivated returns (uint8) {
        _readResult(refundId, 0);
    }
    function recoveryWindow() external view whenActivated returns (uint256[3] memory periods, uint8 count, uint256 stable, uint256 epoch, uint256 epochStartPeriodId) {
        _readResult(0, 0);
    }
    function refundCount() external view returns (uint256) {
        _readResult(0, 0);
    }
    function shortfallInfo(uint256 shortfallId) external view whenActivated returns (Shortfall memory) {
        _readResult(shortfallId, 0);
    }
    function shortfallCount() external view returns (uint256) {
        _readResult(0, 0);
    }
    function successorCount() external view whenActivated returns (uint256) {
        _readResult(0, 0);
    }
    function successorAt(uint256 index) external view whenActivated returns (uint256) {
        _readResult(index, 0);
    }
    function assignmentInfo(uint256 assignmentId) external view returns (Assignment memory) {
        _readResult(assignmentId, 0);
    }
    function pendingTime() external view whenActivated returns (bool) {
        _readResult(0, 0);
    }

    // View only. Every caller has already passed its original Solidity guards and argument checks.
    function _readResult(uint256 first, uint256 second) private view {
        bytes memory encoded = TandaPayReadCodecLib.read(_storage(), msg.sig, first, second);
        assembly ("memory-safe") { return(add(encoded, 32), mload(encoded)) }
    }

    receive() external payable { revert BadToken(); }
    fallback() external payable { revert BadToken(); }
}

/// @notice Linked delegatecall logic; storage layout is TandaPay.Data.
library TandaPayLifecycleLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    bytes32 private constant INIT_EVENT_TOPIC = keccak256("CommunityInitialized(bytes32,bytes32,string,address,uint256,uint256,uint256,uint256,uint256,address,address,address,uint256[],uint256[])");
    function _assertLedger(TandaPay.Data storage ds) public {
         TandaPayLedgerLib._assertLedger(ds);
    }
    function _processTerminationJob(TandaPay.Data storage ds) public {
         TandaPayMaintenanceLib._processTerminationJob(ds);
    }
    function _recomputePremiumImpl(TandaPay.Data storage ds) public {
         TandaPayLedgerLib._recomputePremiumImpl(ds);
    }
    function accounting(TandaPay.Data storage ds) external view returns (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) {
        return TandaPayLedgerLib.accounting(ds);
    }
    function advance(TandaPay.Data storage ds, uint256 maxSteps) external returns (bool done, uint256 pending) {
        return TandaPayMaintenanceLib.advance(ds, maxSteps);
    }
    function auditLedger(TandaPay.Data storage ds) external view returns (bool ok, uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) {
        return TandaPayLedgerLib.auditLedger(ds);
    }
}

library TandaPayCalendarLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    bytes32 private constant INIT_EVENT_TOPIC = keccak256("CommunityInitialized(bytes32,bytes32,string,address,uint256,uint256,uint256,uint256,uint256,address,address,address,uint256[],uint256[])");
    function appendCalendarMonths(TandaPay.Data storage ds, TandaPay.MonthConfig[] calldata additions) external {
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED) revert TandaPay.NotInitialized();
        if (additions.length == 0 || additions.length > 24) revert TandaPay.BadCalendar();
        for (uint256 i; i < additions.length; ++i) {
            TandaPay.MonthConfig calldata c = additions[i];
            if (c.month == 0 || c.month > 12 || c.year == 0) revert TandaPay.BadCalendar();
            if (_monthIndexImpl(c.year, c.month) != _monthIndexOfImpl(ds._months[ds._months.length - 1].start) + 1) revert TandaPay.BadCalendar();
            TandaPay.MonthConfig memory expected = _calendarMonthImpl(ds, c.year, c.month);
            if (!_sameMonthImpl(c, expected)) revert TandaPay.BadCalendar();
            _appendMonthImpl(ds, expected);
        }
        _syncThroughImpl(ds, block.timestamp);
    }
    function appendNextCalendarMonths(TandaPay.Data storage ds, uint256 count) external {
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED) revert TandaPay.NotInitialized();
        if (count == 0 || count > 24) revert TandaPay.BadCalendar();
        uint256 index = _monthIndexOfImpl(ds._months[ds._months.length - 1].start);
        for (uint256 i; i < count; ++i) {
            ++index;
            _appendMonthImpl(ds, _calendarMonthImpl(ds, uint16(index / 12), uint8(index % 12 + 1)));
        }
        _syncThroughImpl(ds, block.timestamp);
    }
    function calendarMonthConfig(TandaPay.Data storage ds, uint16 year, uint8 month) external view returns (TandaPay.MonthConfig memory) {
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED) revert TandaPay.NotInitialized();
        return _calendarMonthImpl(ds, year, month);
    }
    function _sameMonthImpl(TandaPay.MonthConfig calldata a, TandaPay.MonthConfig memory b) public pure returns (bool) {
        return a.year == b.year && a.month == b.month && a.stage1Start == b.stage1Start &&
            a.start == b.start && a.end == b.end && a.stage3End == b.stage3End;
    }
    function _appendMonthImpl(TandaPay.Data storage ds, TandaPay.MonthConfig memory c) public {
        uint256 n = ds._months.length;
        ds._months.push(TandaPay.Month(c.stage1Start, c.start, c.end, c.stage3End));
        ds._monthById[_monthIndexImpl(c.year, c.month)] = ds._months[n];
        emit TandaPay.CalendarMonthAppended(_monthIndexImpl(c.year, c.month), c.stage1Start, c.start, c.end, c.stage3End);
    }
    function _validateTimeZoneRuleImpl(TandaPay.TimeZoneRule calldata r) public pure {
        if (r.standardOffset < -14 hours || r.standardOffset > 14 hours || r.daylightOffset < -14 hours || r.daylightOffset > 14 hours) revert TandaPay.BadCalendar();
        if (!r.hasDST) return;
        if (r.daylightOffset <= r.standardOffset) revert TandaPay.BadCalendar();
        if (r.startMonth == 0 || r.startMonth > 12 || r.endMonth == 0 || r.endMonth > 12 ||
            r.startWeek == 0 || r.startWeek > 5 || r.endWeek == 0 || r.endWeek > 5 ||
            r.startWeekday > 6 || r.endWeekday > 6 || r.startTime > 167 hours || r.endTime > 167 hours) revert TandaPay.BadCalendar();
    }
    function _storeTimeZoneRuleImpl(TandaPay.Data storage ds, TandaPay.TimeZoneRule calldata r) public {
        ds.tzStandardOffset = r.standardOffset; ds.tzDaylightOffset = r.daylightOffset; ds.tzHasDST = r.hasDST;
        ds.tzStartMonth = r.startMonth; ds.tzStartWeek = r.startWeek; ds.tzStartWeekday = r.startWeekday; ds.tzStartTime = r.startTime;
        ds.tzEndMonth = r.endMonth; ds.tzEndWeek = r.endWeek; ds.tzEndWeekday = r.endWeekday; ds.tzEndTime = r.endTime;
    }
    function _monthIndexImpl(uint16 year, uint8 month) internal pure returns (uint256) { return uint256(year) * 12 + month - 1; }
    function _monthIndexOfImpl(uint64 ts) public pure returns (uint256) {
        (uint16 y, uint8 m) = _civilFromTimestampImpl(ts);
        return _monthIndexImpl(y, m);
    }
    function _calendarMonthImpl(TandaPay.Data storage ds, uint16 year, uint8 month) public view returns (TandaPay.MonthConfig memory c) {
        if (year == 0 || month == 0 || month > 12) revert TandaPay.BadCalendar();
        c.year = year; c.month = month;
        c.start = uint64(_localMidnightImpl(ds, year, month, 1));
        (uint16 ny, uint8 nm) = _nextMonthImpl(year, month);
        c.end = uint64(_localMidnightImpl(ds, ny, nm, 1));
        (uint16 py, uint8 pm) = _previousMonthImpl(year, month);
        c.stage1Start = uint64(_localMidnightImpl(ds, py, pm, _daysInMonthImpl(py, pm) - 2));
        c.stage3End = uint64(_localMidnightImpl(ds, ny, nm, 4));
    }
    function _localMidnightImpl(TandaPay.Data storage ds, uint16 year, uint8 month, uint8 day) internal view returns (uint256) {
        uint256 civil = _fromCivilImpl(year, month, day);
        uint256 guess = _applyOffsetImpl(civil, ds.tzStandardOffset);
        for (uint256 i; i < 5; ++i) {
            uint256 next = _applyOffsetImpl(civil, _offsetAtImpl(ds, guess));
            if (next == guess) return guess;
            guess = next;
        }
        revert TandaPay.BadCalendar();
    }
    function _offsetAtImpl(TandaPay.Data storage ds, uint256 timestamp) internal view returns (int32) {
        if (!ds.tzHasDST) return ds.tzStandardOffset;
        (uint16 year,) = _civilFromTimestampImpl(timestamp);
        uint256 start = _transitionImpl(year, ds.tzStartMonth, ds.tzStartWeek, ds.tzStartWeekday, ds.tzStartTime, ds.tzStandardOffset);
        uint256 end = _transitionImpl(year, ds.tzEndMonth, ds.tzEndWeek, ds.tzEndWeekday, ds.tzEndTime, ds.tzDaylightOffset);
        bool daylight = start < end ? timestamp >= start && timestamp < end : timestamp >= start || timestamp < end;
        return daylight ? ds.tzDaylightOffset : ds.tzStandardOffset;
    }
    function _transitionImpl(uint16 year, uint8 month, uint8 week, uint8 weekday, uint32 time, int32 offsetBefore) internal pure returns (uint256) {
        uint8 firstWeekday = uint8((_daysFromCivilImpl(year, month, 1) + 4) % 7);
        uint8 day = uint8(1 + (uint256(weekday) + 7 - firstWeekday) % 7 + (uint256(week) - 1) * 7);
        uint8 monthDays = _daysInMonthImpl(year, month);
        if (day > monthDays) day -= 7;
        return _applyOffsetImpl(_fromCivilImpl(year, month, day) + time, offsetBefore);
    }
    function _applyOffsetImpl(uint256 civil, int32 offset) internal pure returns (uint256) {
        return offset >= 0 ? civil - uint256(int256(offset)) : civil + uint256(-int256(offset));
    }
    function _nextMonthImpl(uint16 year, uint8 month) internal pure returns (uint16 ny, uint8 nm) {
        if (month == 12) return (year + 1, 1);
        return (year, month + 1);
    }
    function _previousMonthImpl(uint16 year, uint8 month) internal pure returns (uint16 py, uint8 pm) {
        if (month == 1) return (year - 1, 12);
        return (year, month - 1);
    }
    function _daysInMonthImpl(uint16 year, uint8 month) internal pure returns (uint8) {
        if (month == 2) return uint8(28 + (year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) ? 1 : 0));
        if (month == 4 || month == 6 || month == 9 || month == 11) return 30;
        return 31;
    }
    function _daysFromCivilImpl(uint16 year, uint8 month, uint8 day) internal pure returns (uint256) {
        uint256 y = year - (month <= 2 ? 1 : 0);
        uint256 era = y / 400;
        uint256 yoe = y - era * 400;
        uint256 mp = month > 2 ? month - 3 : month + 9;
        uint256 doy = (153 * mp + 2) / 5 + day - 1;
        uint256 doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return era * 146097 + doe - 719468;
    }
    function _fromCivilImpl(uint16 year, uint8 month, uint8 day) internal pure returns (uint256) {
        return _daysFromCivilImpl(year, month, day) * 1 days;
    }
    function _civilFromTimestampImpl(uint256 timestamp) internal pure returns (uint16 year, uint8 month) {
        uint256 z = timestamp / 1 days + 719468;
        uint256 era = z / 146097;
        uint256 doe = z - era * 146097;
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        uint256 y = yoe + era * 400;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        uint256 m = mp < 10 ? mp + 3 : mp - 9;
        year = uint16(y + (m <= 2 ? 1 : 0)); month = uint8(m);
    }
    function _syncThroughImpl(TandaPay.Data storage ds, uint256 ts) internal returns (bool complete) {
        // Calendar append may provision a missing maturity month while a bounded
        // job is active; the caller continues that job through advance().
        if (ds._maintenanceJob.active) return false;
        TandaPayMaintenanceLib._syncThrough(ds, ts);
        (bool pending,,) = _nextTransitionImpl(ds, ts);
        return !pending;
    }
    function _nextTransitionImpl(TandaPay.Data storage ds, uint256 ts) internal view returns (bool has, uint64 at, uint8 kind) {
        if (ds._maintenanceJob.active) return (true, ds._maintenanceJob.scheduledAt, uint8(100) + uint8(ds._maintenanceJob.kind));
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED || ds.baseState == TandaPay.BaseState.TERMINATED) return (false, 0, 0);
        if (ds.claimHaltDeadline != 0 && ds.claimHaltDeadline <= ts) return (true, ds.claimHaltDeadline, 1);
        if (ds.premiumFreezeDeadline != 0 && ds.premiumFreezeDeadline <= ts &&
            (ds.claimHaltDeadline == 0 || ds.claimHaltDeadline <= ds.premiumFreezeDeadline)) return (true, ds.premiumFreezeDeadline, 2);
        if (ds.pendingHandoverId != 0) {
            TandaPay.Handover storage h = ds._handovers[ds.pendingHandoverId];
            if (h.exists && h.deadline <= ts) return (true, h.deadline, 3);
        }
        if (ds.pendingCRChangeId != 0) {
            TandaPay.CRChange storage c = ds._crChanges[ds.pendingCRChangeId];
            if (c.exists && c.effectiveAt <= ts) return (true, c.effectiveAt, 4);
        }
        TandaPay.Period storage cur = ds._periods[ds.currentPeriodId];
        TandaPay.Month storage curMonth = ds._monthById[cur.monthIndex];
        TandaPay.Month storage nextMonth = ds._monthById[cur.monthIndex + 1];
        TandaPay.Period storage nextPeriod = ds._periods[ds.nextPeriodId];
        if (nextMonth.stage1Start != 0 && !nextPeriod.savingsOnly && !nextPeriod.baseSnapshotSet && nextMonth.stage1Start <= ts) return (true, nextMonth.stage1Start, 9);
        if (nextMonth.start != 0 && nextMonth.start <= ts) return (true, nextMonth.start, 5);
        if (curMonth.start != 0 && !cur.s1Closed && !cur.savingsOnly && curMonth.start <= ts) return (true, curMonth.start, 6);
        if (curMonth.start != 0 && !cur.savingsOnly && !cur.whitelistFrozen && uint256(curMonth.start) + 15 days <= ts) return (true, uint64(uint256(curMonth.start) + 15 days), 7);
        if (ds.lastMonthPeriodId != 0) {
            TandaPay.Period storage last = ds._periods[ds.lastMonthPeriodId];
            TandaPay.Month storage lastMonth = ds._monthById[last.monthIndex];
            if (!last.s3Closed && lastMonth.stage3End != 0 && lastMonth.stage3End <= ts) return (true, lastMonth.stage3End, 8);
        }
        return (false, 0, 0);
    }
}

library TandaPayLedgerLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    bytes32 private constant INIT_EVENT_TOPIC = keccak256("CommunityInitialized(bytes32,bytes32,string,address,uint256,uint256,uint256,uint256,uint256,address,address,address,uint256[],uint256[])");
    function initialize(TandaPay.Data storage ds, TandaPay.InitializeConfig calldata cfg) external {
        revert TandaPay.UseBoundedBootstrap();
    }
    function _emitInitializedImpl(TandaPay.Data storage ds, uint256[] memory successorMemberIds, uint256 initialId, uint256 initialCR) public {
        TandaPay.InitEventData memory d;
        d.charterHash = ds.charterHash; d.timeZone = ds.timeZone; d.token = ds.token; d.initialCR = initialCR;
        d.membershipAtCRSet = ds.memberCount; d.originalPremium = ds.originalPremium; d.savingsTarget = ds.savingsTarget;
        d.firstInitPayment = ds.firstInitPayment; d.secretary = ds.secretary; d.advocate = ds.advocate;
        d.deployerAgent = ds.deployerAgent; d.successors = successorMemberIds; d.initialPeriodIds = _twoImpl(initialId);
        bytes memory data = abi.encode(d); bytes32 topic = INIT_EVENT_TOPIC; bytes32 cid = ds.communityId;
        assembly { let size := mload(data) let ptr := add(data, 32) log2(ptr, size, topic, cid) }
    }
    function _ceilDivImpl(uint256 a, uint256 b) internal pure returns (uint256) { return a / b + (a % b == 0 ? 0 : 1); }
    function _ceilDiv(uint256 a, uint256 b) public pure returns (uint256)  { return _ceilDivImpl(a, b); }
    function _recomputePremiumImpl(TandaPay.Data storage ds) public {
        ds.originalPremium = _ceilDivImpl(ds.coverageRequirement, ds.membershipAtCRSet);
        ds.savingsTarget = _ceilDivImpl(ds.originalPremium * 6, 5);
        ds.firstInitPayment = _ceilDivImpl(ds.originalPremium * 11, 10);
    }
    function _createPeriodImpl(TandaPay.Data storage ds, uint256 id, uint256 monthIndex, bool savingsOnly) public {
        TandaPay.Period storage p = ds._periods[id];
        p.id = id; p.monthIndex = monthIndex; p.cr = ds.coverageRequirement; p.savingsOnly = savingsOnly;
    }
    function _twoImpl(uint256 a) internal pure returns (uint256[] memory r) { r = new uint256[](2); r[0] = a; r[1] = a + 1; }
    function _isActiveImpl(TandaPay.Data storage ds, uint256 id) internal view returns (bool) {
        if (id == 0 || id > ds.memberCount) return false;
        TandaPay.MemberStatus s = ds._members[id].status;
        return s == TandaPay.MemberStatus.ACTIVE || s == TandaPay.MemberStatus.UNPAID_INVALID || s == TandaPay.MemberStatus.PAID_INVALID || s == TandaPay.MemberStatus.EXITING;
    }
    function _isActive(TandaPay.Data storage ds, uint256 id) public view returns (bool)  { return _isActiveImpl(ds, id); }
    function validateClaimant(TandaPay.Data storage ds, uint256 claimantId, address /* legacy key argument; identity is the member ID */, uint64 incidentAt, uint256 fundingPeriodId, uint256 filingPeriodId) public view {
        uint64 admittedAt = claimantId <= ds.bootstrapFounderCount ? ds.bootstrapActivatedAt : ds._admittedAt[claimantId];
        if (claimantId == 0 || admittedAt == 0 || incidentAt < admittedAt) revert TandaPay.NotAdmittedAtIncident();
        if ((fundingPeriodId == filingPeriodId && !ds._covered[fundingPeriodId][claimantId]) || ds._activeClaimById[fundingPeriodId][claimantId] != 0) revert TandaPay.ClaimNotEligible();
    }
    function coClaimantId(TandaPay.Data storage ds, address key, uint64 incidentAt, uint256 fundingPeriodId, uint256 filingPeriodId, uint256 filerId) external view returns (uint256 cid) {
        cid = ds.memberIdByKey[key];
        validateClaimant(ds, cid, key, incidentAt, fundingPeriodId, filingPeriodId);
        if (cid == filerId) revert TandaPay.BadAmount();
    }
    function _requireMember(TandaPay.Data storage ds, address who) public view returns (uint256 id) {
        id = ds.memberIdByKey[who];
        if (id == 0) revert TandaPay.NotMember();
    }
    function _useNonce(TandaPay.Data storage ds, uint256 id, uint256 nonce) public {
        TandaPay.Member storage m = ds._members[id];
        if (nonce != m.nonce + 1) revert TandaPay.StaleNonce();
        m.nonce = nonce;
    }
    function _setStatus(TandaPay.Data storage ds, uint256 id, TandaPay.MemberStatus next, bytes32 reason) public {
        TandaPay.Member storage m = ds._members[id];
        TandaPay.MemberStatus prev = m.status;
        if (prev == next) return;
        m.status = next;
        ds.leadersDirty = true;
        if (next == TandaPay.MemberStatus.QUIT || next == TandaPay.MemberStatus.REMOVED || next == TandaPay.MemberStatus.GRACEFUL_EXITED) ds.hasReleasableLeavers = true;
        emit TandaPay.MemberStatusChanged(id, ds.currentPeriodId, prev, next, reason);
    }
    function _indexMemberSubgroupImpl(TandaPay.Data storage ds, uint256 memberId_, uint256 subgroupId_) public {
        if (subgroupId_ == 0 || ds._memberSubgroupIndexed[subgroupId_][memberId_]) return;
        ds._memberSubgroupIndexed[subgroupId_][memberId_] = true;
        ds._subgroupMemberIds[subgroupId_].push(memberId_);
    }
    function _balanceImpl(TandaPay.Data storage ds) internal view returns (uint256) { return ds.token.balanceOf(address(this)); }
    function _addPeriodBalanceImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 amount) public {
        if (amount == 0) return;
        ds._periods[periodId_].balance += amount; ds.totalUnallocated += amount; _touchActivePeriodImpl(ds, periodId_);
    }
    function _subPeriodBalanceImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 amount) public {
        if (amount == 0) return;
        ds._periods[periodId_].balance -= amount; ds.totalUnallocated -= amount; _deactivatePeriodIfEmptyImpl(ds, periodId_);
    }
    function _subSavingsImpl(TandaPay.Data storage ds, uint256 memberId_, uint256 amount) public {
        if (amount == 0) return;
        ds._members[memberId_].savings -= amount; ds.totalSavings -= amount;
    }
    function _addClaimAwardImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 memberId_, uint256 amount) public {
        if (amount == 0) return;
        ds._claimAward[periodId_][memberId_] += amount;
        ds._periodClaimLiabilities[periodId_] += amount; ds.totalClaimLiabilities += amount;
        _touchActivePeriodImpl(ds, periodId_);
    }
    function _clearPeriodClaimAwardsImpl(TandaPay.Data storage ds, uint256 periodId_) public {
        uint256 amount = ds._periodClaimLiabilities[periodId_];
        if (amount == 0) return;
        ds.totalClaimLiabilities -= amount; ds._periodClaimLiabilities[periodId_] = 0;
        uint256[] storage coveredIds = ds._coveredMemberIdsByPeriod[periodId_];
        for (uint256 i; i < coveredIds.length; ++i) ds._claimAward[periodId_][coveredIds[i]] = 0;
        delete ds._coveredMemberIdsByPeriod[periodId_];
        _deactivatePeriodIfEmptyImpl(ds, periodId_);
    }
    function _addTerminalReserveImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 claimId_, uint256 amount) public {
        if (amount == 0) return;
        ds._terminalReserves[periodId_][claimId_] += amount;
        ds._periodTerminalClaimLiabilities[periodId_] += amount; ds.totalClaimLiabilities += amount;
        _touchActivePeriodImpl(ds, periodId_);
    }
    function _subTerminalReserveImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 claimId_, uint256 amount) public {
        if (amount == 0) return;
        ds._terminalReserves[periodId_][claimId_] -= amount;
        ds._periodTerminalClaimLiabilities[periodId_] -= amount; ds.totalClaimLiabilities -= amount;
        _deactivatePeriodIfEmptyImpl(ds, periodId_);
    }
    function _touchActivePeriodImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        if (ds._activePeriodIndex[periodId_] != 0) return;
        if (ds._periods[periodId_].balance == 0 && ds._periodClaimLiabilities[periodId_] == 0 && ds._periodTerminalClaimLiabilities[periodId_] == 0) return;
        ds._activePeriodIds.push(periodId_); ds._activePeriodIndex[periodId_] = ds._activePeriodIds.length;
    }
    function _deactivatePeriodIfEmptyImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        if (ds._terminating) return;
        uint256 pos = ds._activePeriodIndex[periodId_];
        if (pos == 0 || ds._periods[periodId_].balance != 0 || ds._periodClaimLiabilities[periodId_] != 0 || ds._periodTerminalClaimLiabilities[periodId_] != 0) return;
        uint256 lastId = ds._activePeriodIds[ds._activePeriodIds.length - 1];
        ds._activePeriodIds[pos - 1] = lastId; ds._activePeriodIndex[lastId] = pos;
        ds._activePeriodIds.pop(); delete ds._activePeriodIndex[periodId_];
    }
    function _captureStrandedAtBalanceImpl(TandaPay.Data storage ds, uint256 b) internal {
        uint256 liabilities = ds.totalUnallocated + ds.totalSavings + ds._refundTotals[TandaPay.RefundStatus.HELD] + ds._refundTotals[TandaPay.RefundStatus.QUEUED] + ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] + ds.totalClaimLiabilities + ds.totalTerminalMemberCredits + ds.totalPendingReturns;
        if (b < liabilities) revert TandaPay.LedgerInvariant();
        uint256 observedX = b - liabilities;
        if (observedX > ds.strandedX) ds.totalInflows += observedX - ds.strandedX;
        ds.strandedX = observedX;
    }
    function _unallocatedImpl(TandaPay.Data storage ds) internal view returns (uint256 sum) {
        for (uint256 i; i < ds._periodIds.length; ++i) sum += ds._periods[ds._periodIds[i]].balance;
    }
    function _savingsTotalImpl(TandaPay.Data storage ds) internal view returns (uint256 sum) { for (uint256 i = 1; i <= ds.memberCount; ++i) sum += ds._members[i].savings; }
    function _claimLiabilitiesImpl(TandaPay.Data storage ds) internal view returns (uint256 sum) {
        for (uint256 p; p < ds._periodIds.length; ++p) {
            uint256 periodId_ = ds._periodIds[p];
            sum += ds._periodClaimLiabilities[periodId_] + ds._periodTerminalClaimLiabilities[periodId_];
        }
    }
    function _assertLedgerAtBalanceImpl(TandaPay.Data storage ds, uint256 b) internal {
        _captureStrandedAtBalanceImpl(ds, b);
        if (b != ds.totalUnallocated + ds.totalSavings + ds._refundTotals[TandaPay.RefundStatus.HELD] + ds._refundTotals[TandaPay.RefundStatus.QUEUED] + ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] + ds.totalClaimLiabilities + ds.totalTerminalMemberCredits + ds.totalPendingReturns + ds.strandedX) revert TandaPay.LedgerInvariant();
        if (ds.totalInflows != ds.totalOutflows + b) revert TandaPay.LedgerInvariant();
    }
    function _assertLedgerImpl(TandaPay.Data storage ds) internal { _assertLedgerAtBalanceImpl(ds, _balanceImpl(ds)); }
    function _assertLedger(TandaPay.Data storage ds) public  { _assertLedgerImpl(ds); }
    function auditLedger(TandaPay.Data storage ds) external view returns (bool ok, uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) {
        b = _balanceImpl(ds); u = _unallocatedImpl(ds); s = _savingsTotalImpl(ds);
        q = ds._refundTotals[TandaPay.RefundStatus.HELD] + ds._refundTotals[TandaPay.RefundStatus.QUEUED] + ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] + ds.totalTerminalMemberCredits + ds.totalPendingReturns;
        l = _claimLiabilitiesImpl(ds); x = b >= u + s + q + l ? b - u - s - q - l : 0;
        f = ds.totalInflows + (x > ds.strandedX ? x - ds.strandedX : 0); o = ds.totalOutflows;
        ok = u == ds.totalUnallocated && s == ds.totalSavings && l == ds.totalClaimLiabilities && b == u + s + q + l + x && f == o + b;
    }
    function accounting(TandaPay.Data storage ds) external view returns (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) {
        b = _balanceImpl(ds); u = ds.totalUnallocated; s = ds.totalSavings;
        q = ds._refundTotals[TandaPay.RefundStatus.HELD] + ds._refundTotals[TandaPay.RefundStatus.QUEUED] + ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] + ds.totalTerminalMemberCredits + ds.totalPendingReturns;
        l = ds.totalClaimLiabilities;
        x = b >= u + s + q + l ? b - u - s - q - l : 0;
        f = ds.totalInflows + (x > ds.strandedX ? x - ds.strandedX : 0); o = ds.totalOutflows;
    }
    function _pull(TandaPay.Data storage ds, address from, uint256 amount) external returns (uint256 afterBal) {
        uint256 beforeBal = _balanceImpl(ds);
        uint256 beforeFrom = ds.token.balanceOf(from);
        ds.token.transferFrom(from, address(this), amount);
        afterBal = _balanceImpl(ds);
        if (afterBal - beforeBal != amount || beforeFrom - ds.token.balanceOf(from) != amount) revert TandaPay.TransferFailed();
        ds.totalInflows += amount;
    }
    function _push(TandaPay.Data storage ds, address to, uint256 amount) external {
        uint256 beforeBal = _balanceImpl(ds);
        uint256 beforeTo = ds.token.balanceOf(to);
        ds.token.transfer(to, amount);
        if (beforeBal - _balanceImpl(ds) != amount || ds.token.balanceOf(to) - beforeTo != amount) revert TandaPay.TransferFailed();
        ds.totalOutflows += amount;
    }
}

library TandaPayMaintenanceLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    bytes32 private constant INIT_EVENT_TOPIC = keccak256("CommunityInitialized(bytes32,bytes32,string,address,uint256,uint256,uint256,uint256,uint256,address,address,address,uint256[],uint256[])");
    function advance(TandaPay.Data storage ds, uint256 maxSteps) external returns (bool done, uint256 pending) {
        if (ds._syncing || ds.baseState == TandaPay.BaseState.UNINITIALIZED) return (true, 0);
        if (maxSteps == 0) { (bool has,,) = _nextTransitionImpl(ds, block.timestamp); return (!has, _pendingStepsImpl(ds, block.timestamp)); }
        if (maxSteps > 4) maxSteps = 4;
        ds._syncing = true;
        uint256[] memory due = new uint256[](4); uint256 n; uint256 steps;
        uint256 through = ds.lastSyncedAt;
        while (steps < maxSteps) {
            if (steps != 0 && gasleft() < 400_000) break;
            (bool has, uint64 at, uint8 kind) = _nextTransitionImpl(ds, block.timestamp);
            if (!has) break;
            bool jobBefore = ds._maintenanceJob.active;
            bool heavyJob = TandaPayCureLib._isHeavyMaintenanceStep(ds);
            _processTransitionImpl(ds, kind, at);
            through = at; due[n++] = kind; ++steps;
            bool refundSweep = ds._maintenanceJob.active && ds._maintenanceJob.kind == TandaPay.JobKind.MEMBER_RELEASE && ds._maintenanceJob.phase == 4;
            if (heavyJob || (!jobBefore && ds._maintenanceJob.active) || refundSweep) break;
        }
        // Maturity/role views are cheap only when no materialization job remains.
        if (!ds._maintenanceJob.active && ds.baseState != TandaPay.BaseState.TERMINATED) {
            TandaPayRosterLib._startMemberReleaseJob(ds, uint64(block.timestamp));
            if (!ds._maintenanceJob.active) {
                TandaPayRoleLib._recoverIfDue(ds);
                TandaPayTerminalLib._refreshOverlay(ds);
                TandaPayViewLib._observeLeaders(ds);
            }
        }
        (bool more,,) = _nextTransitionImpl(ds, block.timestamp);
        done = !more;
        pending = _pendingStepsImpl(ds, block.timestamp);
        ds.lastSyncedAt = uint64(done ? block.timestamp : through);
        _assertLedgerImpl(ds);
        ds._syncing = false;
        emit TandaPay.TimeSynchronized(uint64(ds.lastSyncedAt), _stateNameImpl(ds), _overlayNameImpl(ds), _trimImpl(due, n));
        emit TandaPay.Advanced(ds._maintenanceJobId, ds._maintenanceJob.active ? uint8(ds._maintenanceJob.kind) : 0, done, pending, steps);
        if (!done) emit TandaPay.MaintenanceRequired(ds._maintenanceJobId, ds._maintenanceJob.active ? uint8(ds._maintenanceJob.kind) : 0, pending);
    }
    function _syncThrough(TandaPay.Data storage ds, uint256 ts) public {
        // Member/role actions never continue an existing materialization job inline.
        if (ds._maintenanceJob.active) revert TandaPay.CatchUpRequired();
        // A completed sync at this exact timestamp leaves no due clock work.
        // Maintenance jobs are excluded because they can be created by an
        // action after the preceding sync and must never be skipped.
        if (ts == ds.lastSyncedAt && !ds._maintenanceJob.active) return;
        // Safe inline catch-up is limited to a small number of cheap clock
        // transitions. Large-roster close/advance work is an explicit job.
        (bool has, uint64 at, uint8 kind) = _nextTransitionImpl(ds, ts);
        if (!has) return;
        ds._syncing = true;
        uint256 steps;
        uint256 inlineLimit = ds.memberCount <= 24 ? 16 : 4;
        while (has && steps < inlineLimit) {
            bool smallJob = ds.memberCount <= 24 && (kind == 101 || kind == 102 || kind == 104 || kind == 105 || kind == 106 || kind == 107);
            bool expensive = (kind >= 100 && !smallJob) || (ds.memberCount > 24 && (kind == 5 || kind == 6 || kind == 7 || kind == 8));
            if (expensive) revert TandaPay.CatchUpRequired();
            _processTransitionImpl(ds, kind, at);
            ++steps;
            (has, at, kind) = _nextTransitionImpl(ds, ts);
        }
        if (has) revert TandaPay.CatchUpRequired();
        ds.lastSyncedAt = uint64(ts);
        ds._syncing = false;
        _assertLedgerImpl(ds);
    }
    function _syncThroughImpl(TandaPay.Data storage ds, uint256 ts) internal returns (bool complete) {
        // Calendar append may provision a missing maturity month while a bounded
        // job is active; the caller continues that job through advance().
        if (ds._maintenanceJob.active) return false;
        _syncThrough(ds, ts);
        (bool pending,,) = _nextTransitionImpl(ds, ts);
        return !pending;
    }
    function _pendingStepsImpl(TandaPay.Data storage ds, uint256 ts) public view returns (uint256) {
        if (ds._maintenanceJob.active) return ds._maintenanceJob.remaining == 0 ? 1 : ds._maintenanceJob.remaining;
        (bool has,,) = _nextTransitionImpl(ds, ts);
        if (!has || ds.baseState == TandaPay.BaseState.TERMINATED) return 0;
        return 1;
    }
    function _startTerminationJob(TandaPay.Data storage ds, uint64 at) internal {
        if (ds._maintenanceJob.active) return;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.TERMINATION; j.phase = 0; j.scheduledAt = at;
        j.periodId = 0; j.cursor = 0; j.secondaryCursor = 1; j.active = true;
        uint256 pages = (ds.memberCount + 23) / 24;
        j.remaining = ds._activePeriodIds.length * (1 + pages) + pages + 1;
        j.total = ds._activePeriodIds.length;
        ds._terminating = true;
    }
    function _processTerminationJob(TandaPay.Data storage ds) internal {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.TERMINATION) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        if (j.phase == 0) {
            if (j.cursor >= ds._activePeriodIds.length) { j.phase = 2; j.cursor = 0; j.secondaryCursor = 1; return; }
            j.periodId = ds._activePeriodIds[j.cursor];
            TandaPay.Period storage p = ds._periods[j.periodId];
            if (p.balance != 0 && TandaPayShortfallLib._hasClaims(ds, j.periodId) && !p.claimSettled && p.finalizedWeight != 0) {
                uint256 awards = p.totalClaimantAwards;
                uint256 live = ds._periodClaimLiabilities[j.periodId];
                uint256 available = p.balance + live;
                uint256 protected = available < awards ? available : awards;
                if (live != 0) {
                    ds.totalClaimLiabilities -= live; ds._periodClaimLiabilities[j.periodId] = 0;
                    p.balance += live; ds.totalUnallocated += live;
                    uint32[] storage liveIds = ds._periodClaimantIds[j.periodId];
                    for (uint256 i; i < liveIds.length; ++i) {
                        uint256 memberId = liveIds[i];
                        uint256 remaining = ds._liveClaimantEntitlement[j.periodId][memberId] - ds._claimAwardPaid[j.periodId][memberId];
                        ds._memberLiveClaimTotal[memberId] -= remaining;
                        ds._liveClaimantEntitlement[j.periodId][memberId] = 0;
                    }
                }
                uint256 assigned;
                uint32[] storage ids = ds._periodClaimantIds[j.periodId];
                for (uint256 i; i < ids.length; ++i) {
                    uint256 id = ids[i]; uint256 cap = ds._periodClaimantCaps[j.periodId][id];
                    uint256 amount = awards == 0 ? 0 : protected * cap / awards;
                    ds._terminalClaimantAward[j.periodId][id] += amount;
                    ds._memberTerminalClaimTotal[id] += amount;
                    ds._periodTerminalClaimLiabilities[j.periodId] += amount;
                    ds.totalClaimLiabilities += amount; assigned += amount;
                }
                uint256 residue = protected - assigned;
                for (uint256 i; i < ids.length && residue != 0; ++i) {
                    uint256 id = ids[i]; uint256 room = ds._periodClaimantCaps[j.periodId][id] - ds._terminalClaimantAward[j.periodId][id];
                    uint256 amount = room < residue ? room : residue;
                    ds._terminalClaimantAward[j.periodId][id] += amount;
                    ds._memberTerminalClaimTotal[id] += amount;
                    ds._periodTerminalClaimLiabilities[j.periodId] += amount;
                    ds.totalClaimLiabilities += amount; residue -= amount;
                }
                if (residue != 0) revert TandaPay.LedgerInvariant();
                if (protected != 0) { p.balance -= protected; ds.totalUnallocated -= protected; }
                p.terminalProtected = protected;
            }
            uint256 n; for (uint256 id = 1; id <= ds.memberCount; ++id) if (ds._contributions[j.periodId][id].base != 0) ++n;
            if (n == 0) {
                if (p.balance != 0) revert TandaPay.LedgerInvariant();
                ++j.cursor; return;
            }
            j.total = n; j.share = p.balance / n; j.residue = p.balance % n;
            j.phase = 1; j.secondaryCursor = 1;
            return;
        }
        if (j.phase == 1) {
            TandaPay.Period storage p = ds._periods[j.periodId];
            uint256 end = j.secondaryCursor + 24; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
            for (uint256 id = j.secondaryCursor; id < end; ++id) {
                if (ds._contributions[j.periodId][id].base == 0) continue;
                uint256 amount = j.share;
                if (j.residue != 0) { ++amount; --j.residue; }
                if (amount != 0) {
                    p.balance -= amount; ds.totalUnallocated -= amount;
                    ds._terminalMemberCredit[id] += amount; ds.totalTerminalMemberCredits += amount;
                    emit TandaPay.TerminalCreditMaterialized(id, amount, j.periodId);
                }
            }
            j.secondaryCursor = end;
            if (end > ds.memberCount) {
                if (p.balance != 0 || j.residue != 0) revert TandaPay.LedgerInvariant();
                ++j.cursor; j.phase = 0;
            }
            return;
        }
        uint256 end = j.secondaryCursor + 24; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
        for (uint256 id = j.secondaryCursor; id < end; ++id) {
            TandaPay.Member storage m = ds._members[id];
            if (m.savings != 0) {
                uint256 amount = m.savings; ds.totalSavings -= amount; m.savings = 0;
                ds._terminalMemberCredit[id] += amount; ds.totalTerminalMemberCredits += amount;
                emit TandaPay.TerminalCreditMaterialized(id, amount, 0);
            }
            if (m.status != TandaPay.MemberStatus.DEFECTOR) TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.QUIT, "TERMINATED");
        }
        j.secondaryCursor = end;
        if (end > ds.memberCount) { j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; }
    }
    function _startNoClaimReturnJob(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.settled || p.balance == 0 || (TandaPayShortfallLib._hasClaims(ds, periodId_) && !p.claimSettled)) return;
        if (ds._maintenanceJob.active) revert TandaPay.InvalidJobState();
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.mask = 0;
        uint256 n; for (uint256 id = 1; id <= ds.memberCount; ++id) if (ds._contributions[periodId_][id].base != 0) { ++n; j.mask |= uint256(1) << (id - 1); }
        if (n == 0) revert TandaPay.LedgerInvariant();
        ++ds._maintenanceJobId;
        j.kind = TandaPay.JobKind.NO_CLAIM_RETURN; j.phase = 1; j.periodId = periodId_;
        j.scheduledAt = ds._monthById[p.monthIndex].stage3End; j.cursor = 1; j.secondaryCursor = 1;
        j.total = n; j.share = p.balance / n; j.residue = p.balance % n;
        j.remaining = (n + 11) / 12; j.active = true;
        ds.totalPendingReturns += p.balance;
        TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, p.balance);
    }
    function _processNoClaimReturnJob(TandaPay.Data storage ds) internal {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.NO_CLAIM_RETURN) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        TandaPay.Period storage p = ds._periods[j.periodId];
        uint256 end = j.cursor + 12; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
        for (uint256 id = j.cursor; id < end; ++id) {
            if (((j.mask >> (id - 1)) & 1) == 0) continue;
            uint256 amount = j.share;
            if (amount != 0) ds.totalPendingReturns -= amount;
            if (ds.baseState == TandaPay.BaseState.TERMINATED) {
                if (amount != 0) { ds._terminalMemberCredit[id] += amount; ds.totalTerminalMemberCredits += amount; emit TandaPay.TerminalCreditMaterialized(id, amount, j.periodId); }
            } else if (amount != 0) TandaPayRoleLib._creditNoClaimRefundImpl(ds, id, j.periodId, amount);
            ds._contributions[j.periodId][id].base = 0;
        }
        j.cursor = end;
        if (end > ds.memberCount) {
            if (ds.baseState == TandaPay.BaseState.TERMINATED) {
                for (uint256 id = 1; id <= ds.memberCount && j.residue != 0; ++id) {
                    if (((j.mask >> (id - 1)) & 1) == 0) continue;
                    ds._terminalMemberCredit[id] += 1; ds.totalTerminalMemberCredits += 1; ds.totalPendingReturns -= 1; --j.residue;
                    emit TandaPay.TerminalCreditMaterialized(id, 1, j.periodId);
                }
                if (j.residue != 0) revert TandaPay.LedgerInvariant();
                p.settled = true; j.active = false; j.kind = TandaPay.JobKind.NONE;
                _startTerminationJob(ds, j.scheduledAt);
            } else {
                if (j.residue != 0) {
                    uint256 destination = ds.currentPeriodId;
                    if (destination == 0 || destination == j.periodId) revert TandaPay.LedgerInvariant();
                    ds.totalPendingReturns -= j.residue;
                    TandaPayLedgerLib._addPeriodBalanceImpl(ds, destination, j.residue);
                }
                p.settled = true; j.active = false; j.kind = TandaPay.JobKind.NONE;
            }
        }
    }
    function _nextTransitionImpl(TandaPay.Data storage ds, uint256 ts) internal view returns (bool has, uint64 at, uint8 kind) {
        if (ds._maintenanceJob.active) return (true, ds._maintenanceJob.scheduledAt, uint8(100) + uint8(ds._maintenanceJob.kind));
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED || ds.baseState == TandaPay.BaseState.TERMINATED) return (false, 0, 0);
        if (ds.claimHaltDeadline != 0 && ds.claimHaltDeadline <= ts) return (true, ds.claimHaltDeadline, 1);
        if (ds.premiumFreezeDeadline != 0 && ds.premiumFreezeDeadline <= ts &&
            (ds.claimHaltDeadline == 0 || ds.claimHaltDeadline <= ds.premiumFreezeDeadline)) return (true, ds.premiumFreezeDeadline, 2);
        if (ds.pendingHandoverId != 0) {
            TandaPay.Handover storage h = ds._handovers[ds.pendingHandoverId];
            if (h.exists && h.deadline <= ts) return (true, h.deadline, 3);
        }
        if (ds.pendingCRChangeId != 0) {
            TandaPay.CRChange storage c = ds._crChanges[ds.pendingCRChangeId];
            if (c.exists && c.effectiveAt <= ts) return (true, c.effectiveAt, 4);
        }
        TandaPay.Period storage cur = ds._periods[ds.currentPeriodId];
        TandaPay.Month storage curMonth = ds._monthById[cur.monthIndex];
        TandaPay.Month storage nextMonth = ds._monthById[cur.monthIndex + 1];
        TandaPay.Period storage nextPeriod = ds._periods[ds.nextPeriodId];
        if (nextMonth.stage1Start != 0 && !nextPeriod.savingsOnly && !nextPeriod.baseSnapshotSet && nextMonth.stage1Start <= ts) return (true, nextMonth.stage1Start, 9);
        if (nextMonth.start != 0 && nextMonth.start <= ts) return (true, nextMonth.start, 5);
        if (curMonth.start != 0 && !cur.s1Closed && !cur.savingsOnly && curMonth.start <= ts) return (true, curMonth.start, 6);
        if (curMonth.start != 0 && !cur.savingsOnly && !cur.whitelistFrozen && uint256(curMonth.start) + 15 days <= ts) return (true, uint64(uint256(curMonth.start) + 15 days), 7);
        if (ds.lastMonthPeriodId != 0) {
            TandaPay.Period storage last = ds._periods[ds.lastMonthPeriodId];
            TandaPay.Month storage lastMonth = ds._monthById[last.monthIndex];
            if (!last.s3Closed && lastMonth.stage3End != 0 && lastMonth.stage3End <= ts) return (true, lastMonth.stage3End, 8);
        }
        return (false, 0, 0);
    }
    function _processTransitionImpl(TandaPay.Data storage ds, uint8 kind, uint64 at) internal {
        if (kind >= 100) {
            if (kind == 101) TandaPayCoverageLib._processPremiumCloseJob(ds);
            else if (kind == 102) TandaPayStage3Lib._processStage3Job(ds);
            else if (kind == 103) _processTerminationJob(ds);
            else if (kind == 104) TandaPayCureLib._processCureJob(ds);
            else if (kind == 105) _processNoClaimReturnJob(ds);
            else if (kind == 106) TandaPayCureLib._processCoverageJob(ds);
            else if (kind == 107) TandaPayRoleLib._processMemberReleaseJob(ds);
            else revert TandaPay.InvalidJobState();
            return;
        }
        if (kind == 1 || kind == 2) { _processEmergencyExpiryImpl(ds, at); return; }
        if (kind == 3) { TandaPayRoleLib.expireHandover(ds, at); return; }
        if (kind == 4) { TandaPayRoleLib.applyCRChange(ds); return; }
        if (kind == 9) { TandaPayViewLib.openStage1Window(ds); return; }
        if (kind >= 5 && kind <= 8) { TandaPayStage3Lib.processPeriodTransition(ds, kind, at); return; }
    }
    function _stateNameImpl(TandaPay.Data storage ds) internal view returns (bytes32) {
        if (ds.baseState == TandaPay.BaseState.FRACTURED) return "FRACTURED";
        if (ds.baseState == TandaPay.BaseState.TERMINATED) return "TERMINATED";
        if (ds.baseState == TandaPay.BaseState.INITIALIZED) return "INITIALIZED";
        return "DEFAULT";
    }
    function _overlayNameImpl(TandaPay.Data storage ds) internal view returns (bytes32) {
        if (ds.overlay == TandaPay.Overlay.CLAIM_HALT) return "CLAIM_HALT";
        if (ds.overlay == TandaPay.Overlay.PREMIUM_FREEZE) return "PREMIUM_FREEZE";
        return "NONE";
    }
    function _applyAssignmentsImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        for (uint256 i = 1; i <= ds.memberCount; ++i) {
            TandaPay.Member storage m = ds._members[i];
            if (m.pendingPeriodId == periodId_ && m.pendingSubgroupId != 0) {
                m.subgroupId = m.pendingSubgroupId; m.pendingSubgroupId = 0; m.pendingPeriodId = 0;
                TandaPayLedgerLib._indexMemberSubgroupImpl(ds, i, m.subgroupId);
            }
        }
    }
    function _trimImpl(uint256[] memory a, uint256 n) internal pure returns (uint256[] memory r) {
        r = new uint256[](n); for (uint256 i; i < n; ++i) r[i] = a[i];
    }
    function _trim(uint256[] memory a, uint256 n) public pure returns (uint256[] memory r)  { return _trimImpl(a, n); }
    function _advancePeriodImpl(TandaPay.Data storage ds) public {
        uint256 completed = ds.currentPeriodId;
        uint256 oldNext = ds.nextPeriodId;
        uint256 newId = oldNext + 1;
        if (ds._monthById[ds._periods[oldNext].monthIndex + 1].start == 0) revert TandaPay.BadCalendar();
        ds.lastMonthPeriodId = completed; ds.currentPeriodId = oldNext; ds.nextPeriodId = newId;
        TandaPayLedgerLib._createPeriodImpl(ds, newId, ds._periods[oldNext].monthIndex + 1, false);
        ds._periodIds.push(newId);
        if (ds.hasPendingAssignments) { _applyAssignmentsImpl(ds, oldNext); ds.hasPendingAssignments = false; }
        if (ds.hasExitingMembers) { TandaPayRosterLib._processExitEffectiveness(ds, oldNext); ds.hasExitingMembers = false; }
        emit TandaPay.PeriodAdvanced(completed, newId, completed, oldNext, newId);
    }
    function _processEmergencyExpiryImpl(TandaPay.Data storage ds, uint256 ts) internal {
        if (ds.overlay == TandaPay.Overlay.NONE) return;
        bool claimOpen = ds.claimHaltDeadline != 0 && ts < ds.claimHaltDeadline;
        if (ds.claimHaltDeadline != 0 && ts >= ds.claimHaltDeadline) {
            TandaPayTerminalLib._terminate(ds, 1, _firstOpenShortfallImpl(ds, ds.lastMonthPeriodId), ds.lastMonthPeriodId, _shortImpl(ds._periods[ds.lastMonthPeriodId].cr, ds._periods[ds.lastMonthPeriodId].balance), uint64(ts));
            return;
        }
        // E-1: premium expiry cannot cut short an open claim halt.
        if (ds.premiumFreezeDeadline != 0 && ts >= ds.premiumFreezeDeadline && !claimOpen) {
            TandaPayTerminalLib._terminate(ds, 2, _firstOpenShortfallImpl(ds, ds.currentPeriodId), ds.currentPeriodId, _shortImpl(ds._periods[ds.currentPeriodId].cr, ds._periods[ds.currentPeriodId].balance), uint64(ts));
        }
    }
    function _shortImpl(uint256 a, uint256 b) internal pure returns (uint256) { return a > b ? a - b : 0; }
    function _short(uint256 a, uint256 b) public pure returns (uint256)  { return _shortImpl(a, b); }
    function _firstOpenShortfallImpl(TandaPay.Data storage ds, uint256 escrowId) internal view returns (uint256) {
        return ds._escrowShortfallHead[escrowId];
    }
    function _firstOpenShortfall(TandaPay.Data storage ds, uint256 escrowId) public view returns (uint256)  { return _firstOpenShortfallImpl(ds, escrowId); }
    function _assertLedgerImpl(TandaPay.Data storage ds) internal { _assertLedgerAtBalanceImpl(ds, _balanceImpl(ds)); }
    function _balanceImpl(TandaPay.Data storage ds) internal view returns (uint256) { return ds.token.balanceOf(address(this)); }
    function _assertLedgerAtBalanceImpl(TandaPay.Data storage ds, uint256 b) internal {
        _captureStrandedAtBalanceImpl(ds, b);
        if (b != ds.totalUnallocated + ds.totalSavings + ds._refundTotals[TandaPay.RefundStatus.HELD] + ds._refundTotals[TandaPay.RefundStatus.QUEUED] + ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] + ds.totalClaimLiabilities + ds.totalTerminalMemberCredits + ds.totalPendingReturns + ds.strandedX) revert TandaPay.LedgerInvariant();
        if (ds.totalInflows != ds.totalOutflows + b) revert TandaPay.LedgerInvariant();
    }
    function _captureStrandedAtBalanceImpl(TandaPay.Data storage ds, uint256 b) internal {
        uint256 liabilities = ds.totalUnallocated + ds.totalSavings + ds._refundTotals[TandaPay.RefundStatus.HELD] + ds._refundTotals[TandaPay.RefundStatus.QUEUED] + ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] + ds.totalClaimLiabilities + ds.totalTerminalMemberCredits + ds.totalPendingReturns;
        if (b < liabilities) revert TandaPay.LedgerInvariant();
        uint256 observedX = b - liabilities;
        if (observedX > ds.strandedX) ds.totalInflows += observedX - ds.strandedX;
        ds.strandedX = observedX;
    }
}

library TandaPayMemberLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _creditRefund(TandaPay.Data storage ds, uint256 memberId_, uint256 periodId_, uint256 amount, TandaPay.Cause class_, TandaPay.RefundStatus status, bytes32 reason, uint64 eligibleAt) public returns (uint256 id) {
        return TandaPayRefundLib._creditRefund(ds, memberId_, periodId_, amount, class_, status, reason, eligibleAt);
    }
    function withdraw(TandaPay.Data storage ds) external {
         TandaPayRefundLib.withdraw(ds);
    }
}

library TandaPayPremiumLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function premiumQuote(TandaPay.Data storage ds, uint256 memberId_, uint256 periodId_) external view returns (uint256 base, uint256 replenishment, uint256 required, bool savingsOnly) {
        TandaPay.Member storage m = ds._members[memberId_];
        TandaPay.Period storage p = ds._periods[periodId_]; savingsOnly = p.savingsOnly;
        if (savingsOnly) required = m.firstPaid == 0 ? ds.firstInitPayment : basePremiumForImpl(ds, periodId_) + TandaPayMaintenanceLib._short(ds.savingsTarget, m.savings);
        else { base = basePremiumForImpl(ds, periodId_); replenishment = TandaPayMaintenanceLib._short(ds.savingsTarget, m.savings); required = base + replenishment; }
    }
    function basePremiumForImpl(TandaPay.Data storage ds, uint256 periodId_) public view returns (uint256) {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.baseSnapshotSet) return p.basePremium;
        uint256 n = p.validN == 0 ? _projectedValidNImpl(ds, periodId_) : p.validN;
        return n == 0 ? 0 : TandaPayLedgerLib._ceilDiv(p.cr, n);
    }
    function basePremiumFor(TandaPay.Data storage ds, uint256 periodId_) public view returns (uint256)  { return basePremiumForImpl(ds, periodId_); }
    function _projectedValidNImpl(TandaPay.Data storage ds, uint256 periodId_) internal view returns (uint256 n) {
        for (uint256 id = 1; id <= ds.memberCount; ++id) if (_eligibleForPeriodImpl(ds, id, periodId_)) ++n;
    }
    function payPremium(TandaPay.Data storage ds, uint256 periodId_, uint256 maxAmount, uint256 nonce, bool appSentAutopay) external {
        if (block.timestamp != ds.lastSyncedAt || ds._maintenanceJob.active) TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (ds.baseState == TandaPay.BaseState.TERMINATED || ds.overlay != TandaPay.Overlay.NONE) revert TandaPay.StateForbidden();
        uint256 id = ds.memberIdByKey[msg.sender];
        if (id == 0) revert TandaPay.NotMember();
        TandaPay.Member storage m = ds._members[id];
        TandaPay.MemberStatus status = m.status;
        if ((status != TandaPay.MemberStatus.ACTIVE && status != TandaPay.MemberStatus.UNPAID_INVALID && status != TandaPay.MemberStatus.PAID_INVALID && status != TandaPay.MemberStatus.EXITING) || status == TandaPay.MemberStatus.EXITING) revert TandaPay.StateForbidden();
        TandaPay.Period storage p = ds._periods[periodId_];
        if (periodId_ != ds.currentPeriodId && periodId_ != ds.nextPeriodId) revert TandaPay.WindowClosed();
        bool firstInit = ds.baseState == TandaPay.BaseState.INITIALIZED && m.firstPaid == 0;
        if (!firstInit && ds._contributions[periodId_][id].paid) revert TandaPay.AlreadyPaid();
        if (firstInit) {
            if (block.timestamp >= ds._monthById[ds._periods[ds.nextPeriodId].monthIndex].stage1Start) revert TandaPay.WindowClosed();
        } else {
            TandaPay.Month storage month = ds._monthById[p.monthIndex];
            if (month.stage1Start == 0 || block.timestamp < month.stage1Start || block.timestamp >= month.start) revert TandaPay.WindowClosed();
        }
        uint256 base = firstInit ? 0 : basePremiumForImpl(ds, periodId_);
        uint256 replenishment = firstInit ? ds.firstInitPayment : (ds.savingsTarget > m.savings ? ds.savingsTarget - m.savings : 0);
        uint256 required = base + replenishment;
        if (required > maxAmount) revert TandaPay.MaxAmountExceeded();
        if (nonce != m.nonce + 1) revert TandaPay.StaleNonce();
        m.nonce = nonce;
        // Initialization precedes any settleable refund liability.
        uint256 credit = firstInit ? 0 : _consumeAvailableRefundCreditImpl(ds, id, required);
        uint256 externalAmount = required - credit;
        uint256 balanceAfterPull;
        if (externalAmount != 0) {
            uint256 beforeBal = TandaPayLedgerLib._balanceImpl(ds);
            uint256 beforeFrom = ds.token.balanceOf(msg.sender);
            ds.token.transferFrom(msg.sender, address(this), externalAmount);
            balanceAfterPull = TandaPayLedgerLib._balanceImpl(ds);
            if (balanceAfterPull - beforeBal != externalAmount || beforeFrom - ds.token.balanceOf(msg.sender) != externalAmount) revert TandaPay.TransferFailed();
            ds.totalInflows += externalAmount;
        } else balanceAfterPull = TandaPayLedgerLib._balanceImpl(ds);
        if (firstInit) {
            if (ds.firstInitPayment != 0) { m.savings += ds.firstInitPayment; ds.totalSavings += ds.firstInitPayment; }
            m.firstPaid = block.timestamp;
        } else {
            TandaPay.Contribution storage c = ds._contributions[periodId_][id];
            c.base = base; c.paid = true; ++p.paidCount; p.baseSum += base;
            TandaPayLedgerLib._addPeriodBalanceImpl(ds, periodId_, base);
            if (replenishment != 0) { m.savings += replenishment; ds.totalSavings += replenishment; }
            m.missedPeriods = 0;
            if (m.status == TandaPay.MemberStatus.UNPAID_INVALID) TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.ACTIVE, "RETURNED");
            if (replenishment != 0) emit TandaPay.SavingsCredited(id, periodId_, replenishment);
        }
        emit TandaPay.PremiumPaid(id, periodId_, base, replenishment, externalAmount, credit, 0, firstInit, appSentAutopay);
        // The pull/credit paths update disjoint liability buckets exactly once.
        // Check flow conservation here; full bucket recomputation runs on advance.
        if (ds.totalInflows != ds.totalOutflows + balanceAfterPull) revert TandaPay.LedgerInvariant();
    }
    function _consumeAvailableRefundCreditImpl(TandaPay.Data storage ds, uint256 id, uint256 amount) internal returns (uint256 credit) {
        uint256 rid = ds._memberRefundHead[id][TandaPay.RefundStatus.AVAILABLE];
        while (rid != 0 && credit < amount) {
            uint256 next = ds._refundNext[rid];
            TandaPay.Refund storage r = ds._refunds[rid - 1];
            uint256 take = amount - credit;
            if (take > r.amount) take = r.amount;
            credit += take; r.amount -= take;
            ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] -= take;
            ds._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE] -= take;
            if (r.amount == 0) _refundStatusImpl(ds, rid, TandaPay.RefundStatus.PAID, "APPLIED_TO_PREMIUM");
            else emit TandaPay.RefundStatusChanged(rid, TandaPay.RefundStatus.AVAILABLE, TandaPay.RefundStatus.AVAILABLE, "PARTIAL_PREMIUM_CREDIT");
            rid = next;
        }
        if (credit < amount && ds._memberAggregateRefundTotal[id] != 0) {
            uint256 take = amount - credit;
            if (take > ds._memberAggregateRefundTotal[id]) take = ds._memberAggregateRefundTotal[id];
            ds._memberAggregateRefundTotal[id] -= take;
            ds._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE] -= take;
            ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] -= take;
            credit += take;
            emit TandaPay.MemberRefundCredited(id, 0, uint8(TandaPay.Cause.UNPAID_INVALID), take, TandaPay.RefundStatus.PAID, 0);
        }
    }
    function _eligibleForPeriodImpl(TandaPay.Data storage ds, uint256 memberId_, uint256) internal view returns (bool) {
        TandaPay.Member storage m = ds._members[memberId_];
        return TandaPayLedgerLib._isActive(ds, memberId_) && m.status != TandaPay.MemberStatus.EXITING && m.status != TandaPay.MemberStatus.PAID_INVALID && m.subgroupId != 0;
    }
    function _refundStatusImpl(TandaPay.Data storage ds, uint256 id, TandaPay.RefundStatus next, bytes32 reason) internal {
        TandaPay.Refund storage r = ds._refunds[id - 1];
        TandaPay.RefundStatus prev = r.status; if (prev == next) return;
        _unlinkRefundImpl(ds, id, r.memberId, prev);
        ds._refundTotals[prev] -= r.amount; ds._refundTotals[next] += r.amount;
        ds._memberRefundTotals[r.memberId][prev] -= r.amount; ds._memberRefundTotals[r.memberId][next] += r.amount;
        r.status = next;
        if (next == TandaPay.RefundStatus.AVAILABLE) ds._refundSweepDue = true;
        _linkRefundImpl(ds, id, r.memberId, next);
        if (next == TandaPay.RefundStatus.QUEUED) _indexRefundMaturityImpl(ds, r.eligibleAt);
        emit TandaPay.RefundStatusChanged(id, prev, next, reason);
    }
    function _linkRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 memberId_, TandaPay.RefundStatus status) internal {
        uint256 tail = ds._memberRefundTail[memberId_][status];
        ds._refundPrev[id] = tail; ds._refundNext[id] = 0;
        if (tail == 0) ds._memberRefundHead[memberId_][status] = id;
        else ds._refundNext[tail] = id;
        ds._memberRefundTail[memberId_][status] = id;
    }
    function _unlinkRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 memberId_, TandaPay.RefundStatus status) internal {
        uint256 prev = ds._refundPrev[id]; uint256 next = ds._refundNext[id];
        if (prev == 0) ds._memberRefundHead[memberId_][status] = next;
        else ds._refundNext[prev] = next;
        if (next == 0) ds._memberRefundTail[memberId_][status] = prev;
        else ds._refundPrev[next] = prev;
        delete ds._refundPrev[id]; delete ds._refundNext[id];
    }
    function _indexRefundMaturityImpl(TandaPay.Data storage ds, uint64 eligibleAt) internal {
        if (ds._refundMaturityKnown[eligibleAt]) return;
        ds._refundMaturityKnown[eligibleAt] = true;
        ds._refundMaturities.push(eligibleAt);
        uint256 i = ds._refundMaturities.length - 1;
        while (i != 0 && ds._refundMaturities[i - 1] > eligibleAt) {
            ds._refundMaturities[i] = ds._refundMaturities[i - 1]; --i;
        }
        ds._refundMaturities[i] = eligibleAt;
    }
}

library TandaPayRosterLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function createSubgroup(TandaPay.Data storage ds, uint256 leaderMemberId, bytes32 metadataHash, uint256 effectivePeriodId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp); TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        if (msg.sender != ds.secretary && msg.sender != ds.advocate) revert TandaPay.Unauthorized();
        if (!TandaPayLedgerLib._isActive(ds, leaderMemberId) || metadataHash == 0 || effectivePeriodId <= ds.currentPeriodId) revert TandaPay.BadAmount();
        if (++ds.subgroupCount > MAX_SUBGROUPS_LIMIT) revert TandaPay.InvalidSubgroupSize();
        ds._subgroups[ds.subgroupCount] = TandaPay.Subgroup(uint32(leaderMemberId), 0, metadataHash, true);
        emit TandaPay.SubgroupCreated(ds.subgroupCount, leaderMemberId, metadataHash, effectivePeriodId);
    }
    function inviteMember(TandaPay.Data storage ds, address candidate, uint256 proposedSubgroupId, bytes32 charterConsentHash, uint256 nonce, uint256 expiry) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.advocate) revert TandaPay.Unauthorized();
        if (ds.baseState == TandaPay.BaseState.FRACTURED || candidate == address(0) || ds.memberIdByKey[candidate] != 0 || charterConsentHash == 0) revert TandaPay.StateForbidden();
        if (!ds._subgroups[proposedSubgroupId].exists || _rosterSizeImpl(ds, proposedSubgroupId) >= 7) revert TandaPay.InvalidSubgroupSize();
        if (ds.memberCount >= MAX_MEMBERS_LIMIT) revert TandaPay.CommunityFull();
        if (expiry < block.timestamp) revert TandaPay.ExpiredAuthorization();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        uint256 id = ++ds.memberCount;
        ds.memberIdByKey[candidate] = id;
        ds._members[id] = TandaPay.Member(candidate, 0, TandaPay.MemberStatus.INVITED, uint32(proposedSubgroupId), ds.nextPeriodId, 0, 0, 0, 0, uint32(id), bytes32(0), false, 0, 1);
        uint256 assignmentId = ds.nextAssignmentId++;
        ds._assignments.push(TandaPay.Assignment(id, 0, proposedSubgroupId, ds.nextPeriodId, uint64(expiry), TandaPay.AssignmentStatus.PENDING, bytes32(0)));
        ds.assignmentIdByMember[id] = assignmentId;
        emit TandaPay.MemberInvited(id, candidate, proposedSubgroupId, nonce, uint64(expiry), charterConsentHash);
    }
    function approveAssignment(TandaPay.Data storage ds, uint256 assignmentId, uint256 memberId_, uint256 toSubgroupId, bool accepted, uint256 effectivePeriodId, uint256 nonce, uint256 deadline, bytes calldata leaderSignature) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 signerId = leaderSignature.length == 0 ? TandaPayLedgerLib._requireMember(ds, msg.sender) : ds._subgroups[toSubgroupId].leaderId;
        if (deadline < block.timestamp) revert TandaPay.ExpiredAuthorization();
        if (leaderSignature.length != 0) {
            bytes32 digest = TandaPayRoleLib._assignmentDigest(ds, assignmentId, memberId_, toSubgroupId, accepted, effectivePeriodId, nonce, deadline);
            TandaPayRoleLib._recoverCheck(ds, digest, leaderSignature, ds._subgroups[toSubgroupId].leaderId);
        } else if (msg.sender != ds._members[ds._subgroups[toSubgroupId].leaderId].key) revert TandaPay.Unauthorized();
        TandaPayLedgerLib._useNonce(ds, leaderSignature.length == 0 ? signerId : ds._subgroups[toSubgroupId].leaderId, nonce);
        TandaPay.Assignment storage a = ds._assignments[assignmentId - 1];
        if (a.memberId != memberId_ || a.toSubgroupId != toSubgroupId || a.effectivePeriodId != effectivePeriodId || a.status != TandaPay.AssignmentStatus.PENDING) revert TandaPay.BadAmount();
        if (block.timestamp > a.expiry) revert TandaPay.ExpiredAuthorization();
        TandaPay.Member storage m = ds._members[memberId_];
        if (ds.baseState == TandaPay.BaseState.FRACTURED && m.status == TandaPay.MemberStatus.INVITED) revert TandaPay.StateForbidden();
        if (!ds._subgroups[toSubgroupId].exists || _rosterSizeImpl(ds, toSubgroupId) + (a.fromSubgroupId == toSubgroupId ? 0 : 1) > 7) revert TandaPay.InvalidSubgroupSize();
        a.status = accepted ? TandaPay.AssignmentStatus.LEADER_APPROVED : TandaPay.AssignmentStatus.LEADER_REJECTED;
        if (accepted) {
            a.approvalHash = keccak256(abi.encode(assignmentId, memberId_, toSubgroupId, effectivePeriodId, nonce, deadline));
            _emitAssignmentApprovedImpl(ds, assignmentId, a, ds._subgroups[toSubgroupId].leaderId, uint64(deadline));
        } else {
            if (m.status == TandaPay.MemberStatus.INVITED) TandaPayLedgerLib._setStatus(ds, memberId_, TandaPay.MemberStatus.QUIT, "ASSIGNMENT_REJECTED");
            emit TandaPay.AssignmentRejected(assignmentId, memberId_, "LEADER_REJECTED");
        }
    }
    function _emitAssignmentApprovedImpl(TandaPay.Data storage ds, uint256 assignmentId, TandaPay.Assignment storage a, uint256 leaderId, uint64 deadline) internal {
        emit TandaPay.AssignmentApprovedByLeader(assignmentId, a.memberId, a.fromSubgroupId, a.toSubgroupId, leaderId, a.approvalHash, deadline, a.effectivePeriodId);
    }
    function respondToAssignment(TandaPay.Data storage ds, uint256 assignmentId, bool accepted, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender); TandaPayLedgerLib._useNonce(ds, id, nonce);
        TandaPay.Assignment storage a = ds._assignments[assignmentId - 1];
        if (a.memberId != id || a.status != TandaPay.AssignmentStatus.LEADER_APPROVED) revert TandaPay.LeaderApprovalRequired();
        if (block.timestamp > a.expiry) revert TandaPay.ExpiredAuthorization();
        if (ds.baseState == TandaPay.BaseState.FRACTURED && ds._members[id].status == TandaPay.MemberStatus.INVITED) revert TandaPay.StateForbidden();
        if (accepted) {
            a.status = TandaPay.AssignmentStatus.ACCEPTED;
            TandaPay.Member storage m = ds._members[id]; m.pendingSubgroupId = uint32(a.toSubgroupId); m.pendingPeriodId = a.effectivePeriodId; ds.hasPendingAssignments = true;
            if (m.status == TandaPay.MemberStatus.INVITED) { m.subgroupId = uint32(a.toSubgroupId); m.status = TandaPay.MemberStatus.ACTIVE; ds._admittedAt[id] = uint64(block.timestamp); TandaPayLedgerLib._indexMemberSubgroupImpl(ds, id, m.subgroupId); } else if (m.status == TandaPay.MemberStatus.UNPAID_INVALID || m.status == TandaPay.MemberStatus.PAID_INVALID) TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.ACTIVE, "REGROUPED");
            emit TandaPay.AssignmentAccepted(assignmentId, id, a.fromSubgroupId, a.toSubgroupId, a.effectivePeriodId);
        } else {
            a.status = TandaPay.AssignmentStatus.MEMBER_REJECTED;
            emit TandaPay.AssignmentRejected(assignmentId, id, "MEMBER_REJECTED");
        }
    }
    function recordJoiningPledge(TandaPay.Data storage ds, uint256 admissionId, bytes32 pledgeHash, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        if (id != admissionId || pledgeHash == 0 || !TandaPayLedgerLib._isActive(ds, id)) revert TandaPay.BadAmount();
        TandaPay.Member storage m = ds._members[id];
        if (m.pledgeRecorded && m.pledgeHash != pledgeHash) revert TandaPay.BadAmount();
        TandaPayLedgerLib._useNonce(ds, id, nonce); m.pledgeHash = pledgeHash; m.pledgeRecorded = true;
        emit TandaPay.JoiningPledgeRecorded(id, pledgeHash, admissionId);
    }
    function _rosterSizeImpl(TandaPay.Data storage ds, uint256 subgroupId) internal view returns (uint256 n) {
        uint256[] storage ids = ds._subgroupMemberIds[subgroupId];
        for (uint256 i; i < ids.length; ++i) {
            uint256 id = ids[i]; TandaPay.MemberStatus s = ds._members[id].status;
            if (ds._members[id].subgroupId == subgroupId && (s == TandaPay.MemberStatus.ACTIVE || s == TandaPay.MemberStatus.UNPAID_INVALID || s == TandaPay.MemberStatus.PAID_INVALID || s == TandaPay.MemberStatus.EXITING)) ++n;
        }
    }
    function _eligibleForPeriodImpl(TandaPay.Data storage ds, uint256 memberId_, uint256) internal view returns (bool) {
        TandaPay.Member storage m = ds._members[memberId_];
        return TandaPayLedgerLib._isActive(ds, memberId_) && m.status != TandaPay.MemberStatus.EXITING && m.status != TandaPay.MemberStatus.PAID_INVALID && m.subgroupId != 0;
    }
    function _eligibleForPeriod(TandaPay.Data storage ds, uint256 memberId_, uint256) external view returns (bool)  { return _eligibleForPeriodImpl(ds, memberId_, 0); }
    function declareGracefulExit(TandaPay.Data storage ds, uint256 finalPeriodId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        TandaPay.Member storage m = ds._members[id];
        if (!TandaPayLedgerLib._isActive(ds, id) || m.status == TandaPay.MemberStatus.EXITING || finalPeriodId != ds.currentPeriodId) revert TandaPay.StateForbidden();
        TandaPay.Month storage month = ds._monthById[ds._periods[ds.currentPeriodId].monthIndex];
        if (!TandaPayShortfallLib._hasClaims(ds, ds.currentPeriodId) && block.timestamp >= month.stage1Start) revert TandaPay.WindowClosed();
        TandaPayLedgerLib._useNonce(ds, id, nonce); m.pendingPeriodId = ds.nextPeriodId; ds.hasExitingMembers = true; TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.EXITING, "GRACEFUL_NOTICE");
        emit TandaPay.GracefulExitDeclared(id, finalPeriodId, uint64(block.timestamp), uint64(ds._monthById[ds._periods[ds.nextPeriodId].monthIndex].start));
    }
    function quit(TandaPay.Data storage ds, uint256 periodId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (periodId != ds.currentPeriodId) revert TandaPay.BadAmount();
        _declareExitImpl(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), false, bytes32(0), nonce, "MEMBER_QUIT");
    }
    function removeMember(TandaPay.Data storage ds, uint256 memberId_, bytes32 evidenceHash, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.advocate || evidenceHash == 0 || !TandaPayLedgerLib._isActive(ds, memberId_)) revert TandaPay.Unauthorized();
        _declareExitImpl(ds, memberId_, true, evidenceHash, nonce, "ADVOCATE_REMOVED");
    }
    function _declareExitImpl(TandaPay.Data storage ds, uint256 id, bool removed, bytes32 evidence, uint256 nonce, bytes32 reason) internal {
        TandaPay.Member storage m = ds._members[id];
        if (!TandaPayLedgerLib._isActive(ds, id) || m.status == TandaPay.MemberStatus.EXITING) revert TandaPay.StateForbidden();
        if (_inStage3ChoiceImpl(ds)) revert TandaPay.StateForbidden();
        TandaPayLedgerLib._useNonce(ds, removed ? TandaPayLedgerLib._requireMember(ds, msg.sender) : id, nonce);
        if (!removed) _resetRecoveryImpl(ds, ds.currentPeriodId);
        m.pendingPeriodId = ds.nextPeriodId; ds.hasExitingMembers = true; TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.EXITING, reason);
        if (removed) emit TandaPay.MemberRemoved(id, ds.advocate, evidence, ds.nextPeriodId);
        else emit TandaPay.MemberQuit(id, ds.currentPeriodId, reason, ds.nextPeriodId);
    }
    function _inStage3ChoiceImpl(TandaPay.Data storage ds) internal view returns (bool) {
        if (ds.lastMonthPeriodId == 0 || !TandaPayShortfallLib._hasClaims(ds, ds.lastMonthPeriodId)) return false;
        TandaPay.Period storage p = ds._periods[ds.lastMonthPeriodId]; TandaPay.Month storage m = ds._monthById[p.monthIndex];
        return block.timestamp >= m.end && block.timestamp < m.stage3End && !p.s3Closed;
    }
    function _processExitEffectiveness(TandaPay.Data storage ds, uint256 periodId_) public {
        for (uint256 id = 1; id <= ds.memberCount; ++id) {
            TandaPay.Member storage m = ds._members[id];
            if (m.status != TandaPay.MemberStatus.EXITING || m.pendingPeriodId != periodId_) continue;
            uint256 remaining = _rosterSizeImpl(ds, m.subgroupId) - 1;
            if (remaining >= 4) { TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.GRACEFUL_EXITED, "GRACEFUL_EXIT"); emit TandaPay.GracefulExitEffective(id, periodId_ - 1, "GRACEFUL"); }
            else { TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.QUIT, "SUBGROUP_TOO_SMALL"); _resetRecoveryImpl(ds, periodId_); }
            if (ds.secretary == m.key) TandaPayRoleLib._succeed(ds, ds._members[ds.successors[0]].key, "A17/A18");
        }
    }
    function _flushMemberStatusRefundsImpl(TandaPay.Data storage ds, uint256 id, TandaPay.RefundStatus status, bytes32 reason) internal {
        uint256 rid = ds._memberRefundHead[id][status];
        while (rid != 0) {
            uint256 next = ds._refundNext[rid];
            _refundStatusImpl(ds, rid, TandaPay.RefundStatus.AVAILABLE, reason);
            rid = next;
        }
    }
    function _flushMemberQueuedRefundsImpl(TandaPay.Data storage ds, uint256 id, bytes32 reason) public {
        _flushMemberStatusRefundsImpl(ds, id, TandaPay.RefundStatus.QUEUED, reason);
    }
    function _flushMemberStatusRefunds(TandaPay.Data storage ds, uint256 id, TandaPay.RefundStatus status, bytes32 reason) public {
        _flushMemberStatusRefundsImpl(ds, id, status, reason);
    }
    function _maybeReleaseLeavers(TandaPay.Data storage ds) public {
        if (!ds.hasReleasableLeavers) return;
        ds.hasReleasableLeavers = false;
        for (uint256 id = 1; id <= ds.memberCount; ++id) {
            TandaPay.Member storage m = ds._members[id]; TandaPay.MemberStatus s = m.status;
            if (s != TandaPay.MemberStatus.QUIT && s != TandaPay.MemberStatus.REMOVED && s != TandaPay.MemberStatus.GRACEFUL_EXITED) continue;
            if (m.savings != 0) {
                if (m.lastCoveredPeriodId != 0 && !ds._periods[m.lastCoveredPeriodId].s3Closed) { ds.hasReleasableLeavers = true; continue; }
                uint256 amount = m.savings; TandaPayLedgerLib._subSavingsImpl(ds, id, amount);
                _creditRefundImpl(ds, id, m.lastCoveredPeriodId, amount, TandaPay.Cause.UNPAID_INVALID, TandaPay.RefundStatus.AVAILABLE, "EXIT_SAVINGS", 0);
            }
            _flushMemberQueuedRefundsImpl(ds, id, "EXIT_QUEUE_FLUSH");
        }
    }
    function _releaseLeaversPage(TandaPay.Data storage ds, uint256 startId) public returns (bool done) {
        uint256 end = startId + 6; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
        for (uint256 id = startId; id < end; ++id) {
            TandaPay.Member storage m = ds._members[id]; TandaPay.MemberStatus s = m.status;
            if (s != TandaPay.MemberStatus.QUIT && s != TandaPay.MemberStatus.REMOVED && s != TandaPay.MemberStatus.GRACEFUL_EXITED) continue;
            if (m.savings != 0) {
                if (m.lastCoveredPeriodId != 0 && !ds._periods[m.lastCoveredPeriodId].s3Closed) { ds.hasReleasableLeavers = true; continue; }
                uint256 amount = m.savings; TandaPayLedgerLib._subSavingsImpl(ds, id, amount);
                _creditRefundImpl(ds, id, m.lastCoveredPeriodId, amount, TandaPay.Cause.UNPAID_INVALID, TandaPay.RefundStatus.AVAILABLE, "EXIT_SAVINGS", 0);
            }
            _flushMemberQueuedRefundsImpl(ds, id, "EXIT_QUEUE_FLUSH");
        }
        return end > ds.memberCount;
    }
    function _startMemberReleaseJob(TandaPay.Data storage ds, uint64 at) public {
        if (ds._maintenanceJob.active) return;
        bool dueMaturity = ds._refundMaturityCursor < ds._refundMaturities.length && ds._refundMaturities[ds._refundMaturityCursor] <= at;
        if (dueMaturity) ds._refundSweepDue = true;
        if (!ds.hasReleasableLeavers && !dueMaturity) return;
        if (!dueMaturity && ds.lastMemberReleaseAttempt == at) return;
        ds.lastMemberReleaseAttempt = at;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.MEMBER_RELEASE; j.phase = 0; j.scheduledAt = at; j.cursor = ds.hasReleasableLeavers ? 1 : 0;
        j.secondaryCursor = 0; j.share = 0; j.remaining = 1; j.active = true;
    }
    function _resetRecoveryImpl(TandaPay.Data storage ds, uint256 periodId_) internal { ds.stablePeriodCount = 0; ds._recoveryWindowCount = 0; delete ds._recoveryWindow; if (periodId_ != 0) ds._periods[periodId_].recoveryReset = true; }
    function _resetRecovery(TandaPay.Data storage ds, uint256 periodId_) public  { _resetRecoveryImpl(ds, periodId_); }
    function _refundStatusImpl(TandaPay.Data storage ds, uint256 id, TandaPay.RefundStatus next, bytes32 reason) internal {
        TandaPay.Refund storage r = ds._refunds[id - 1];
        TandaPay.RefundStatus prev = r.status; if (prev == next) return;
        _unlinkRefundImpl(ds, id, r.memberId, prev);
        ds._refundTotals[prev] -= r.amount; ds._refundTotals[next] += r.amount;
        ds._memberRefundTotals[r.memberId][prev] -= r.amount; ds._memberRefundTotals[r.memberId][next] += r.amount;
        r.status = next;
        if (next == TandaPay.RefundStatus.AVAILABLE) ds._refundSweepDue = true;
        _linkRefundImpl(ds, id, r.memberId, next);
        if (next == TandaPay.RefundStatus.QUEUED) _indexRefundMaturityImpl(ds, r.eligibleAt);
        emit TandaPay.RefundStatusChanged(id, prev, next, reason);
    }
    function _creditRefundImpl(TandaPay.Data storage ds, uint256 memberId_, uint256 periodId_, uint256 amount, TandaPay.Cause class_, TandaPay.RefundStatus status, bytes32 reason, uint64 eligibleAt) internal returns (uint256 id) {
        if (amount == 0) return 0;
        id = ds.nextRefundId++;
        ds._refunds.push(TandaPay.Refund(memberId_, periodId_, amount, eligibleAt, status, class_));
        ds._refundTotals[status] += amount;
        ds._memberRefundTotals[memberId_][status] += amount;
        if (status == TandaPay.RefundStatus.AVAILABLE) ds._refundSweepDue = true;
        ds._refundIdsBySourcePeriod[periodId_].push(id);
        _linkRefundImpl(ds, id, memberId_, status);
        if (status == TandaPay.RefundStatus.QUEUED) _indexRefundMaturityImpl(ds, eligibleAt);
        emit TandaPay.RefundCredited(id, memberId_, periodId_, uint8(class_), amount, status, reason, eligibleAt);
    }
    function _linkRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 memberId_, TandaPay.RefundStatus status) internal {
        uint256 tail = ds._memberRefundTail[memberId_][status];
        ds._refundPrev[id] = tail; ds._refundNext[id] = 0;
        if (tail == 0) ds._memberRefundHead[memberId_][status] = id;
        else ds._refundNext[tail] = id;
        ds._memberRefundTail[memberId_][status] = id;
    }
    function _unlinkRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 memberId_, TandaPay.RefundStatus status) internal {
        uint256 prev = ds._refundPrev[id]; uint256 next = ds._refundNext[id];
        if (prev == 0) ds._memberRefundHead[memberId_][status] = next;
        else ds._refundNext[prev] = next;
        if (next == 0) ds._memberRefundTail[memberId_][status] = prev;
        else ds._refundPrev[next] = prev;
        delete ds._refundPrev[id]; delete ds._refundNext[id];
    }
    function _indexRefundMaturityImpl(TandaPay.Data storage ds, uint64 eligibleAt) internal {
        if (ds._refundMaturityKnown[eligibleAt]) return;
        ds._refundMaturityKnown[eligibleAt] = true;
        ds._refundMaturities.push(eligibleAt);
        uint256 i = ds._refundMaturities.length - 1;
        while (i != 0 && ds._refundMaturities[i - 1] > eligibleAt) {
            ds._refundMaturities[i] = ds._refundMaturities[i - 1]; --i;
        }
        ds._refundMaturities[i] = eligibleAt;
    }
}

library TandaPayRefundLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _linkRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 memberId_, TandaPay.RefundStatus status) internal {
        uint256 tail = ds._memberRefundTail[memberId_][status];
        ds._refundPrev[id] = tail; ds._refundNext[id] = 0;
        if (tail == 0) ds._memberRefundHead[memberId_][status] = id;
        else ds._refundNext[tail] = id;
        ds._memberRefundTail[memberId_][status] = id;
    }
    function _unlinkRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 memberId_, TandaPay.RefundStatus status) internal {
        uint256 prev = ds._refundPrev[id]; uint256 next = ds._refundNext[id];
        if (prev == 0) ds._memberRefundHead[memberId_][status] = next;
        else ds._refundNext[prev] = next;
        if (next == 0) ds._memberRefundTail[memberId_][status] = prev;
        else ds._refundPrev[next] = prev;
        delete ds._refundPrev[id]; delete ds._refundNext[id];
    }
    function _indexRefundMaturityImpl(TandaPay.Data storage ds, uint64 eligibleAt) internal {
        if (ds._refundMaturityKnown[eligibleAt]) return;
        ds._refundMaturityKnown[eligibleAt] = true;
        ds._refundMaturities.push(eligibleAt);
        uint256 i = ds._refundMaturities.length - 1;
        while (i != 0 && ds._refundMaturities[i - 1] > eligibleAt) {
            ds._refundMaturities[i] = ds._refundMaturities[i - 1]; --i;
        }
        ds._refundMaturities[i] = eligibleAt;
    }
    function _creditAggregateRefundImpl(TandaPay.Data storage ds, uint256 memberId_, uint256 periodId_, uint256 amount) internal {
        if (amount == 0) return;
        ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] += amount;
        ds._memberRefundTotals[memberId_][TandaPay.RefundStatus.AVAILABLE] += amount;
        ds._memberAggregateRefundTotal[memberId_] += amount;
        ds._refundSweepDue = true;
        emit TandaPay.MemberRefundCredited(memberId_, periodId_, uint8(TandaPay.Cause.UNPAID_INVALID), amount, TandaPay.RefundStatus.AVAILABLE, 0);
    }
    function _creditRefundImpl(TandaPay.Data storage ds, uint256 memberId_, uint256 periodId_, uint256 amount, TandaPay.Cause class_, TandaPay.RefundStatus status, bytes32 reason, uint64 eligibleAt) internal returns (uint256 id) {
        if (amount == 0) return 0;
        id = ds.nextRefundId++;
        ds._refunds.push(TandaPay.Refund(memberId_, periodId_, amount, eligibleAt, status, class_));
        ds._refundTotals[status] += amount;
        ds._memberRefundTotals[memberId_][status] += amount;
        if (status == TandaPay.RefundStatus.AVAILABLE) ds._refundSweepDue = true;
        ds._refundIdsBySourcePeriod[periodId_].push(id);
        _linkRefundImpl(ds, id, memberId_, status);
        if (status == TandaPay.RefundStatus.QUEUED) _indexRefundMaturityImpl(ds, eligibleAt);
        emit TandaPay.RefundCredited(id, memberId_, periodId_, uint8(class_), amount, status, reason, eligibleAt);
    }
    function _creditRefund(TandaPay.Data storage ds, uint256 memberId_, uint256 periodId_, uint256 amount, TandaPay.Cause class_, TandaPay.RefundStatus status, bytes32 reason, uint64 eligibleAt) public returns (uint256 id)  { return _creditRefundImpl(ds, memberId_, periodId_, amount, class_, status, reason, eligibleAt); }
    function _refundStatusImpl(TandaPay.Data storage ds, uint256 id, TandaPay.RefundStatus next, bytes32 reason) internal {
        TandaPay.Refund storage r = ds._refunds[id - 1];
        TandaPay.RefundStatus prev = r.status; if (prev == next) return;
        _unlinkRefundImpl(ds, id, r.memberId, prev);
        ds._refundTotals[prev] -= r.amount; ds._refundTotals[next] += r.amount;
        ds._memberRefundTotals[r.memberId][prev] -= r.amount; ds._memberRefundTotals[r.memberId][next] += r.amount;
        r.status = next;
        if (next == TandaPay.RefundStatus.AVAILABLE) ds._refundSweepDue = true;
        _linkRefundImpl(ds, id, r.memberId, next);
        if (next == TandaPay.RefundStatus.QUEUED) _indexRefundMaturityImpl(ds, r.eligibleAt);
        emit TandaPay.RefundStatusChanged(id, prev, next, reason);
    }
    function _drainMemberRefundsImpl(TandaPay.Data storage ds, uint256 id) internal returns (uint256 total) {
        for (uint8 status = uint8(TandaPay.RefundStatus.HELD); status <= uint8(TandaPay.RefundStatus.AVAILABLE); ++status) {
            uint256 rid = ds._memberRefundHead[id][TandaPay.RefundStatus(status)];
            while (rid != 0) {
                uint256 next = ds._refundNext[rid];
                total += ds._refunds[rid - 1].amount;
                _refundStatusImpl(ds, rid, TandaPay.RefundStatus.PAID, "DEFECTOR_PUSH");
                rid = next;
            }
        }
        uint256 aggregate = ds._memberAggregateRefundTotal[id];
        if (aggregate != 0) {
            total += aggregate;
            ds._memberAggregateRefundTotal[id] = 0;
            ds._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE] -= aggregate;
            ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] -= aggregate;
        }
    }
    function _refundStatus(TandaPay.Data storage ds, uint256 id, TandaPay.RefundStatus next, bytes32 reason) public  { _refundStatusImpl(ds, id, next, reason); }
    function _releaseHeld(TandaPay.Data storage ds, uint256 periodId_) public {
        uint256[] storage ids = ds._refundIdsBySourcePeriod[periodId_];
        for (uint256 i; i < ids.length; ++i) {
            TandaPay.Refund storage r = ds._refunds[ids[i] - 1];
            if (r.status == TandaPay.RefundStatus.HELD) _refundStatusImpl(ds, ids[i], TandaPay.RefundStatus.AVAILABLE, "CONTENTIOUS_PERIOD_ENDED");
        }
    }
    function _releaseHeldPage(TandaPay.Data storage ds, uint256 periodId_, uint256 startIndex) public returns (bool done) {
        uint256[] storage ids = ds._refundIdsBySourcePeriod[periodId_];
        uint256 end = startIndex + 24; if (end > ids.length) end = ids.length;
        for (uint256 i = startIndex; i < end; ++i) {
            TandaPay.Refund storage r = ds._refunds[ids[i] - 1];
            if (r.status == TandaPay.RefundStatus.HELD) _refundStatusImpl(ds, ids[i], TandaPay.RefundStatus.AVAILABLE, "CONTENTIOUS_PERIOD_ENDED");
        }
        return end >= ids.length;
    }
    function _releaseMatureRefunds(TandaPay.Data storage ds, uint256 ts) public {
        while (ds._refundMaturityCursor < ds._refundMaturities.length && ds._refundMaturities[ds._refundMaturityCursor] <= ts) {
            uint64 maturity = ds._refundMaturities[ds._refundMaturityCursor++];
            uint256[] storage ids = ds._refundIdsByMaturity[maturity];
            for (uint256 i; i < ids.length; ++i) {
                TandaPay.Refund storage r = ds._refunds[ids[i] - 1];
                if (r.status == TandaPay.RefundStatus.QUEUED) _refundStatusImpl(ds, ids[i], TandaPay.RefundStatus.AVAILABLE, "N_MINUS_3");
            }
        }
    }
    function _releaseMaturityBucketPage(TandaPay.Data storage ds, uint64 maturity, uint256 startIndex) public returns (bool done) {
        uint256[] storage ids = ds._refundIdsByMaturity[maturity];
        uint256 end = startIndex + 6; if (end > ids.length) end = ids.length;
        for (uint256 i = startIndex; i < end; ++i) {
            TandaPay.Refund storage r = ds._refunds[ids[i] - 1];
            if (r.status == TandaPay.RefundStatus.QUEUED) _refundStatusImpl(ds, ids[i], TandaPay.RefundStatus.AVAILABLE, "N_MINUS_3");
        }
        return end >= ids.length;
    }
    function withdraw(TandaPay.Data storage ds) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (ds.overlay == TandaPay.Overlay.CLAIM_HALT) revert TandaPay.StateForbidden();
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        uint256 refunds = ds._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE];
        uint256 terminal = ds._terminalMemberCredit[id];
        uint256 total = refunds + terminal;
        if (total == 0) revert TandaPay.NoEntitlement();
        uint256 rid = ds._memberRefundHead[id][TandaPay.RefundStatus.AVAILABLE];
        while (rid != 0) {
            uint256 next = ds._refundNext[rid];
            _refundStatusImpl(ds, rid, TandaPay.RefundStatus.PAID, "WITHDRAWN");
            rid = next;
        }
        uint256 aggregate = ds._memberAggregateRefundTotal[id];
        if (aggregate != 0) {
            ds._memberAggregateRefundTotal[id] = 0;
            ds._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE] -= aggregate;
            ds._refundTotals[TandaPay.RefundStatus.AVAILABLE] -= aggregate;
        }
        if (terminal != 0) { ds._terminalMemberCredit[id] = 0; ds.totalTerminalMemberCredits -= terminal; }
        TandaPayLedgerLib._push(ds, msg.sender, total);
        emit TandaPay.TerminalWithdrawn(id, refunds, terminal, total, msg.sender);
        TandaPayLedgerLib._assertLedger(ds);
    }
    function withdrawRefund(TandaPay.Data storage ds, uint256[] calldata refundIds, uint256 expectedTotal) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (ds.overlay == TandaPay.Overlay.CLAIM_HALT) revert TandaPay.StateForbidden();
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        if (refundIds.length == 0) revert TandaPay.ZeroRefund();
        uint256 total;
        for (uint256 i; i < refundIds.length; ++i) {
            if (refundIds[i] == 0 || refundIds[i] > ds._refunds.length) revert TandaPay.BadAmount();
            TandaPay.Refund storage r = ds._refunds[refundIds[i] - 1];
            if (r.memberId != id) revert TandaPay.Unauthorized();
            if (r.status == TandaPay.RefundStatus.PAID) revert TandaPay.AlreadyWithdrawn();
            if (r.status != TandaPay.RefundStatus.AVAILABLE) revert TandaPay.StateForbidden();
            total += r.amount;
        }
        if (total == 0 || total != expectedTotal) revert TandaPay.BadAmount();
        for (uint256 i; i < refundIds.length; ++i) _refundStatusImpl(ds, refundIds[i], TandaPay.RefundStatus.PAID, "WITHDRAWN");
        TandaPayLedgerLib._push(ds, msg.sender, total);
        emit TandaPay.RefundWithdrawn(id, refundIds, total, msg.sender);
        TandaPayLedgerLib._assertLedger(ds);
    }
}

library TandaPayClaimLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _sortClaimantIds(uint256[] memory ids) internal pure {
        for (uint256 i = 1; i < ids.length; ++i) {
            uint256 value = ids[i]; uint256 j = i;
            while (j != 0 && ids[j - 1] > value) { ids[j] = ids[j - 1]; --j; }
            ids[j] = value;
        }
    }
    function _sortClaimantIds32(uint32[] memory ids) internal pure {
        for (uint256 i = 1; i < ids.length; ++i) {
            uint32 value = ids[i]; uint256 j = i;
            while (j != 0 && ids[j - 1] > value) { ids[j] = ids[j - 1]; --j; }
            ids[j] = value;
        }
    }
    function _claimWindow(TandaPay.Data storage ds, TandaPay.FileClaimInput calldata q) internal view returns (uint256 filingPeriodId, uint256 fundingPeriodId) {
        TandaPay.Period storage incidentPeriod = ds._periods[q.incidentPeriodId];
        TandaPay.Month storage incidentMonth = ds._monthById[incidentPeriod.monthIndex];
        if (incidentPeriod.id != q.incidentPeriodId || incidentMonth.start == 0 || q.incidentAt < incidentMonth.start || q.incidentAt >= incidentMonth.end) revert TandaPay.InvalidIncidentTime();
        filingPeriodId = ds.currentPeriodId;
        TandaPay.Month storage filingMonth = ds._monthById[ds._periods[filingPeriodId].monthIndex];
        if (block.timestamp < filingMonth.start || block.timestamp >= filingMonth.end) revert TandaPay.WindowClosed();
        fundingPeriodId = block.timestamp >= uint256(filingMonth.start) + 15 days ? ds.nextPeriodId : filingPeriodId;
    }
    function _claimantIds(TandaPay.Data storage ds, TandaPay.FileClaimInput calldata q, uint256 filerId, uint256 filingPeriodId, uint256 fundingPeriodId) internal view returns (uint256[] memory) {
        return TandaPayViewLib.claimantIds(ds, q, filerId, filingPeriodId, fundingPeriodId);
    }
    function fileClaimCommitment(TandaPay.Data storage ds, TandaPay.FileClaimInput calldata q) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        if (q.evidenceHash == 0 || q.filingHash == 0 || q.evidenceVersion != 1 || q.incidentAt > block.timestamp) revert TandaPay.ClaimNotEligible();
        (uint256 filingPeriodId, uint256 fundingPeriodId) = _claimWindow(ds, q);
        uint256[] memory ids = _claimantIds(ds, q, id, filingPeriodId, fundingPeriodId);
        _sortClaimantIds(ids); TandaPayLedgerLib._useNonce(ds, id, q.nonce);
        _storeFiledClaim(ds, q, ids, fundingPeriodId, id);
    }
    function _storeFiledClaim(TandaPay.Data storage ds, TandaPay.FileClaimInput calldata q, uint256[] memory ids, uint256 fundingPeriodId, uint256 filerId) internal {
        uint256 claimId = ds.nextClaimId++;
        TandaPay.Claim storage c = ds._claims[claimId];
        c.incidentPeriodId = q.incidentPeriodId; c.incidentAt = q.incidentAt; c.evidenceHash = q.evidenceHash;
        c.evidenceVersion = q.evidenceVersion; c.filingHash = q.filingHash; c.status = TandaPay.ClaimStatus.FILED; c.filerId = uint32(filerId); c.filedAt = uint64(block.timestamp); c.fundingPeriodId = uint64(fundingPeriodId); c.claimants = TandaPayViewLib._to32(ids);
        ds._filedClaimIdsByPeriod[fundingPeriodId].push(claimId);
        for (uint256 i; i < ids.length; ++i) ds._activeClaimById[fundingPeriodId][ids[i]] = claimId;
        emit TandaPay.ClaimFiled(claimId, q.incidentPeriodId, q.incidentAt, ids, q.evidenceHash, q.evidenceVersion, q.filingHash);
        emit TandaPay.ClaimFundingPeriodAssigned(claimId, fundingPeriodId, uint64(block.timestamp));
    }
    function _rollFiledClaimsToNextPeriod(TandaPay.Data storage ds) internal {
        uint256 fromPeriod = ds.currentPeriodId;
        uint256 toPeriod = ds.nextPeriodId;
        uint256[] storage ids = ds._filedClaimIdsByPeriod[fromPeriod];
        uint256 count = ids.length;
        for (uint256 k; k < count; ++k) {
            uint256 claimId = ids[k];
            TandaPay.Claim storage c = ds._claims[claimId];
            if (c.status != TandaPay.ClaimStatus.FILED || c.fundingPeriodId != fromPeriod) continue;
            for (uint256 i; i < c.claimants.length; ++i) {
                uint256 memberId = c.claimants[i];
                if (ds._activeClaimById[fromPeriod][memberId] == claimId) delete ds._activeClaimById[fromPeriod][memberId];
                uint256 existing = ds._activeClaimById[toPeriod][memberId];
                if (existing != 0 && existing != claimId) revert TandaPay.ClaimNotEligible();
                ds._activeClaimById[toPeriod][memberId] = claimId;
            }
            c.fundingPeriodId = uint64(toPeriod);
            ds._filedClaimIdsByPeriod[toPeriod].push(claimId);
            emit TandaPay.ClaimFundingPeriodAssigned(claimId, toPeriod, uint64(block.timestamp));
        }
    }
    function whitelistClaim(TandaPay.Data storage ds, uint256 claimId, uint32 evidenceVersion, bytes32 reviewedBundleHash, bytes32 reviewHash, bytes32 writeupHash, bytes32 leaderReviewHash, uint256 nonce, uint64 deadline) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.secretary) revert TandaPay.Unauthorized();
        TandaPay.Claim storage c = ds._claims[claimId];
        if (c.status != TandaPay.ClaimStatus.FILED || evidenceVersion == 0 || reviewedBundleHash == 0 || reviewHash == 0 || writeupHash == 0 || leaderReviewHash == 0) revert TandaPay.ClaimNotEligible();
        if (deadline < block.timestamp) revert TandaPay.ExpiredAuthorization();
        uint256 fundingPeriodId = ds.currentPeriodId;
        TandaPay.Period storage p = ds._periods[fundingPeriodId]; TandaPay.Month storage month = ds._monthById[p.monthIndex];
        if (c.fundingPeriodId != fundingPeriodId || block.timestamp < month.start || block.timestamp >= uint256(month.start) + 15 days) revert TandaPay.WindowClosed();
        for (uint256 i; i < c.claimants.length; ++i) if (!ds._covered[fundingPeriodId][c.claimants[i]]) revert TandaPay.ClaimNotEligible();
        // Cap is checked atomically before secretary nonce consumption or writes.
        // The sorted period index is materialized once at award freeze, avoiding
        // duplicate claimant-array writes on every whitelist transaction.
        uint256[] storage priorClaims = ds._whitelistedClaimIdsByPeriod[fundingPeriodId];
        uint256 priorCount;
        for (uint256 i; i < priorClaims.length; ++i) priorCount += ds._claims[priorClaims[i]].claimants.length;
        uint32[] memory merged = new uint32[](priorCount + c.claimants.length);
        uint256 pos;
        for (uint256 i; i < priorClaims.length; ++i) {
            uint32[] storage ids = ds._claims[priorClaims[i]].claimants;
            for (uint256 j; j < ids.length; ++j) merged[pos++] = ids[j];
        }
        for (uint256 i; i < c.claimants.length; ++i) merged[pos++] = c.claimants[i];
        _sortClaimantIds32(merged);
        uint256 n;
        for (uint256 k; k < merged.length; ++k) if (n == 0 || merged[k] != merged[n - 1]) merged[n++] = merged[k];
        if (n > 3) revert TandaPay.ClaimantLimit();
        p.claimantCount = uint32(n);
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        c.status = TandaPay.ClaimStatus.WHITELISTED; c.frozenVersion = evidenceVersion; c.whitelistedAt = uint64(block.timestamp);
        c.reviewHash = reviewHash; c.writeupHash = writeupHash; c.leaderReviewHash = leaderReviewHash; c.reviewedBundleHash = reviewedBundleHash;
        ds._whitelistedClaimIdsByPeriod[fundingPeriodId].push(claimId);
        emit TandaPay.ClaimVersionFrozen(claimId, evidenceVersion, reviewedBundleHash, c.filingHash);
        _emitWhitelistImpl(ds, claimId, c, reviewedBundleHash, evidenceVersion, reviewHash, writeupHash, leaderReviewHash);
    }
    function _emitWhitelistImpl(TandaPay.Data storage ds, uint256 claimId, TandaPay.Claim storage c, bytes32 frozenEvidenceHash, uint32 frozenEvidenceVersion, bytes32 reviewHash, bytes32 writeupHash, bytes32 leaderReviewHash) internal {
        uint256[] memory claimants = new uint256[](c.claimants.length);
        for (uint256 i; i < c.claimants.length; ++i) claimants[i] = c.claimants[i];
        emit TandaPay.ClaimWhitelisted(claimId, c.incidentPeriodId, c.fundingPeriodId, claimants, frozenEvidenceHash, frozenEvidenceVersion, reviewHash, writeupHash, leaderReviewHash, keccak256(abi.encode(claimId, c.fundingPeriodId, claimants)));
    }
    function finalizeClaim(TandaPay.Data storage ds, uint256 periodId, uint256[] calldata claimIds, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        TandaPay.Period storage p = ds._periods[periodId]; TandaPay.Month storage month = ds._monthById[p.monthIndex];
        if (periodId != ds.lastMonthPeriodId || block.timestamp < month.end || block.timestamp >= month.stage3End) revert TandaPay.WindowClosed();
        TandaPay.Contribution storage c = ds._contributions[periodId][id];
        if (c.defected) revert TandaPay.AlreadyDefected();
        if (c.finalized) revert TandaPay.AlreadyFinalized();
        if (!ds._covered[periodId][id] || c.base == 0 || !p.whitelistFrozen || claimIds.length == 0) revert TandaPay.ClaimNotWhitelisted();
        for (uint256 i; i < claimIds.length; ++i) {
            TandaPay.Claim storage claim = ds._claims[claimIds[i]];
            if (claim.status != TandaPay.ClaimStatus.WHITELISTED || claim.fundingPeriodId != periodId) revert TandaPay.ClaimNotWhitelisted();
        }
        TandaPayLedgerLib._useNonce(ds, id, nonce); _finalizeMember(ds, periodId, id, true, claimIds);
    }
    function _finalizeMember(TandaPay.Data storage ds, uint256 periodId_, uint256 memberId_, bool explicit, uint256[] memory claimIds) public {
        TandaPay.Contribution storage c = ds._contributions[periodId_][memberId_];
        if (c.finalized || c.defected) return;
        c.finalized = true; TandaPay.Period storage p = ds._periods[periodId_];
        TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, c.base);
        c.finalizedReserve = c.base;
        p.finalizedWeight += c.base;
        ds._liveClaimAward[periodId_][memberId_] += c.base;
        TandaPayLedgerLib._addClaimAwardImpl(ds, periodId_, memberId_, c.base);
        emit TandaPay.ClaimFinalized(periodId_, claimIds, memberId_, explicit, c.base);
    }
    function defect(TandaPay.Data storage ds, uint256 periodId, uint256[] calldata claimIds, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        TandaPay.Period storage p = ds._periods[periodId]; TandaPay.Month storage month = ds._monthById[p.monthIndex];
        if (periodId != ds.lastMonthPeriodId || block.timestamp < month.end || block.timestamp >= month.stage3End) revert TandaPay.WindowClosed();
        TandaPay.Contribution storage c = ds._contributions[periodId][id];
        if (c.defected) revert TandaPay.AlreadyDefected();
        if (c.finalized) revert TandaPay.AlreadyFinalized();
        if (!p.whitelistFrozen || claimIds.length == 0) revert TandaPay.ClaimNotWhitelisted();
        for (uint256 i; i < claimIds.length; ++i) {
            TandaPay.Claim storage claim = ds._claims[claimIds[i]];
            if (claim.status != TandaPay.ClaimStatus.WHITELISTED || claim.fundingPeriodId != periodId) revert TandaPay.ClaimNotWhitelisted();
        }
        if (!ds._covered[periodId][id] && !ds._paidInvalid[periodId][id] && c.base == 0) revert TandaPay.ClaimNotEligible();
        TandaPayLedgerLib._useNonce(ds, id, nonce);
        TandaPay.Member storage m = ds._members[id]; TandaPay.DefectVars memory v;
        v.subgroupId = m.subgroupId; v.escrowRefund = c.base; v.savingsRefund = m.savings;
        if (c.base != 0) { TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId, c.base); c.base = 0; }
        TandaPayLedgerLib._subSavingsImpl(ds, id, m.savings);
        v.other = TandaPayRefundLib._drainMemberRefundsImpl(ds, id);
        c.defected = true; m.lastCoveredPeriodId = periodId;
        TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.DEFECTOR, "DEFECTED");
        if (ds.secretary == m.key) TandaPayRoleLib._succeed(ds, ds._members[ds.successors[0]].key, "A13");
        TandaPayRosterLib._resetRecovery(ds, periodId); ++p.defectorCount;
        if (v.escrowRefund != 0) _createShortfallImpl(ds, periodId, TandaPay.Cause.DEFECTOR, v.escrowRefund, 0, v.subgroupId);
        TandaPay.Contribution storage nc = ds._contributions[ds.currentPeriodId][id];
        if (nc.base != 0) { v.nextRefund = nc.base; TandaPayLedgerLib._subPeriodBalanceImpl(ds, ds.currentPeriodId, nc.base); _createShortfallImpl(ds, ds.currentPeriodId, TandaPay.Cause.DEFECTOR, nc.base, 0, v.subgroupId); nc.base = 0; }
        v.total = v.escrowRefund + v.nextRefund + v.savingsRefund + v.other;
        if (v.total != 0) TandaPayLedgerLib._push(ds, m.key, v.total);
        v.fractured = ds.baseState == TandaPay.BaseState.FRACTURED;
        if (!v.fractured && p.coveredN != 0 && p.defectorCount * BPS >= uint256(p.coveredN) * FRACTURE_BPS) {
            ds.baseState = TandaPay.BaseState.FRACTURED; v.fractured = true; ++ds._fractureEpoch; ds._fractureEpochStartPeriodId = periodId; emit TandaPay.FractureEntered(periodId, p.defectorCount, p.coveredN);
        }
        emit TandaPay.MemberDefected(id, periodId, claimIds, v.escrowRefund + v.nextRefund, v.savingsRefund, v.other, v.total, v.subgroupId, v.fractured);
        TandaPayLedgerLib._assertLedger(ds);
    }
    function _createShortfallImpl(TandaPay.Data storage ds, uint256 escrowId, TandaPay.Cause cause, uint256 amount, uint64 deadline, uint256 subgroupId) internal {
        if (amount == 0) return;
        uint256 id = ds._shortfalls.length + 1;
        ds._shortfalls.push(TandaPay.Shortfall(escrowId, amount, amount, deadline, cause, true));
        ds._shortfallSubgroups[id] = subgroupId;
        ds._escrowOpenShortfallResidual[escrowId] += amount;
        uint256 tail = ds._escrowShortfallTail[escrowId];
        ds._shortfallPrev[id] = tail;
        if (tail == 0) ds._escrowShortfallHead[escrowId] = id;
        else ds._shortfallNext[tail] = id;
        ds._escrowShortfallTail[escrowId] = id;
        emit TandaPay.ShortfallCreated(id, cause, escrowId, amount, deadline);
    }
    function injectShortfall(TandaPay.Data storage ds, uint256 shortfallId, uint256 amount, uint256 nonce) external {
         TandaPayShortfallLib.injectShortfall(ds, shortfallId, amount, nonce);
    }
}

library TandaPayCoverageLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _closePremiumWindow(TandaPay.Data storage ds, uint256 periodId_, uint64 effectiveAt) external {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.s1Closed || p.savingsOnly || ds._maintenanceJob.active) return;
        p.s1Closed = true;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.PREMIUM_CLOSE; j.phase = 1; j.scheduledAt = effectiveAt; j.periodId = periodId_;
        j.cursor = 1; j.secondaryCursor = 0; j.total = 0; j.share = 0; j.residue = 0; j.mask = 0; j.active = true;
        j.remaining = 6 + (ds.subgroupCount + 3) / 4 + (ds.memberCount + 5) / 6;
    }
    function _clearPremiumJob(TandaPay.Data storage ds) internal {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; j.remaining = 0;
    }
    function _processPremiumCloseJob(TandaPay.Data storage ds) public {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.PREMIUM_CLOSE) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        TandaPay.Period storage p = ds._periods[j.periodId];
        if (j.phase == 1) {
            if (j.cursor > ds.subgroupCount) { j.phase = 2; return; }
            uint256[] storage members = ds._subgroupMemberIds[j.cursor];
            if (j.residue == 0) {
                uint256 count;
                for (uint256 i; i < members.length; ++i) {
                    uint256 id = members[i]; TandaPay.Member storage m = ds._members[id];
                    TandaPay.MemberStatus status = m.status;
                    if (m.subgroupId == j.cursor && (status == TandaPay.MemberStatus.ACTIVE || status == TandaPay.MemberStatus.UNPAID_INVALID || status == TandaPay.MemberStatus.PAID_INVALID) && ds._contributions[j.periodId][id].paid) ++count;
                }
                j.mask = count; j.share += count; if (count >= 4 && count <= 7) ++j.total;
                j.residue = 1; j.secondaryCursor = 0; return;
            }
            if (j.residue == 1) {
                uint256 end = j.secondaryCursor + 2; if (end > members.length) end = members.length;
                for (uint256 i = j.secondaryCursor; i < end; ++i) {
                    uint256 id = members[i]; TandaPay.Member storage m = ds._members[id];
                    TandaPay.MemberStatus status = m.status;
                    if (m.subgroupId != j.cursor || (status != TandaPay.MemberStatus.ACTIVE && status != TandaPay.MemberStatus.UNPAID_INVALID && status != TandaPay.MemberStatus.PAID_INVALID) || ds._contributions[j.periodId][id].paid) continue;
                    if (m.status != TandaPay.MemberStatus.UNPAID_INVALID || m.missedPeriods > 0) {
                        if (ds.baseState == TandaPay.BaseState.FRACTURED || m.missedPeriods > 0) {
                            m.missedPeriods = 0; TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.QUIT, "UNPAID_Q"); TandaPayRosterLib._resetRecovery(ds, j.periodId);
                            if (ds.secretary == m.key) TandaPayRoleLib._succeed(ds, ds._members[ds.successors[0]].key, "A14");
                        } else { m.missedPeriods = 1; TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.UNPAID_INVALID, "UNPAID_INVALID"); TandaPayRosterLib._resetRecovery(ds, j.periodId); }
                    }
                }
                j.secondaryCursor = end;
                if (end == members.length) {
                    if (j.mask != 0 && (j.mask < 4 || j.mask > 7)) { j.residue = 2; j.secondaryCursor = 0; }
                    else { ++j.cursor; j.mask = 0; j.residue = 0; j.secondaryCursor = 0; }
                }
                return;
            }
            if (j.residue == 2) {
                uint256 end = j.secondaryCursor + 2; if (end > members.length) end = members.length;
                for (uint256 i = j.secondaryCursor; i < end; ++i) {
                    uint256 id = members[i];
                    if (ds._members[id].subgroupId == j.cursor && ds._contributions[j.periodId][id].paid) _markPaidInvalidImpl(ds, j.periodId, id);
                }
                j.secondaryCursor = end;
                if (end == members.length) j.residue = 3;
                return;
            }
            uint256[] memory invalid = new uint256[](members.length); uint256 invalidN;
            for (uint256 i; i < members.length; ++i) {
                uint256 id = members[i];
                if (ds._members[id].subgroupId == j.cursor && ds._contributions[j.periodId][id].paid) invalid[invalidN++] = id;
            }
            emit TandaPay.SubgroupInvalidated(j.cursor, j.periodId, j.mask, TandaPayMaintenanceLib._trim(invalid, invalidN));
            ++j.cursor; j.mask = 0; j.residue = 0; j.secondaryCursor = 0;
            return;
        }
        if (j.phase == 2) {
            p.validSubgroups = uint32(j.total);
            if (j.total < 3) {
                uint256 periodId_ = j.periodId; uint64 at = j.scheduledAt;
                _clearPremiumJob(ds); TandaPayTerminalLib._terminate(ds, 3, 0, periodId_, TandaPayMaintenanceLib._short(p.cr, p.balance), at); return;
            }
            uint256 n = _countCoveredImpl(ds, j.periodId); p.validN = n; p.coveredN = uint32(n); j.residue = n;
            if (n == 0) {
                uint256 periodId_ = j.periodId; uint64 at = j.scheduledAt;
                _clearPremiumJob(ds); TandaPayTerminalLib._terminate(ds, 3, 0, periodId_, p.cr, at); return;
            }
            if (ds.baseState == TandaPay.BaseState.INITIALIZED) ds.baseState = TandaPay.BaseState.DEFAULT;
            j.phase = 3;
            return;
        }
        if (j.phase == 3) {
            TandaPayShortfallLib._createMissingShortfall(ds, j.periodId, TandaPay.Cause.UNPAID_INVALID, j.scheduledAt);
            TandaPayCureLib._startCureJob(ds, uint8(TandaPay.JobKind.PREMIUM_CLOSE), 4, j.periodId, j.periodId, j.scheduledAt);
            return;
        }
        uint256 periodId_ = j.periodId; uint64 at = j.scheduledAt; uint256 paidCount = j.share; uint32 validSubgroups = uint32(j.total); uint256 n = j.residue;
        if (j.phase == 4) {
            if (p.balance >= p.cr) { j.phase = 5; j.cursor = 1; return; }
            j.cursor = ds._escrowShortfallHead[periodId_]; j.phase = 10; return;
        }
        if (j.phase == 10) {
            j.cursor = TandaPayShortfallLib._setPremiumDeadlinePage(ds, periodId_, at, j.cursor);
            if (j.cursor != 0) return;
        }
        if (j.phase == 5) {
            uint256 end = j.cursor + 6; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
            for (uint256 id = j.cursor; id < end; ++id) {
                TandaPay.Member storage m = ds._members[id];
                if (m.subgroupId >= 1 && m.subgroupId <= ds.subgroupCount && TandaPayLedgerLib._isActive(ds, id) && m.status != TandaPay.MemberStatus.PAID_INVALID && ds._contributions[periodId_][id].paid && !ds._covered[periodId_][id]) {
                    ds._covered[periodId_][id] = true; ds._coveredMemberIdsByPeriod[periodId_].push(id); m.lastCoveredPeriodId = periodId_;
                }
            }
            j.cursor = end;
            if (end > ds.memberCount) j.phase = 6;
            return;
        }
        uint256[] storage coveredIds = ds._coveredMemberIdsByPeriod[periodId_];
        uint256[] memory activated = new uint256[](coveredIds.length);
        for (uint256 i; i < coveredIds.length; ++i) activated[i] = coveredIds[i];
        p.coveredN = uint32(activated.length);
        if (activated.length != 0) emit TandaPay.CoverageActivated(periodId_, activated, periodId_);
        _clearPremiumJob(ds);
        emit TandaPay.PremiumWindowClosed(periodId_, validSubgroups, n, paidCount, ds.premiumFreezeDeadline, ds.baseState == TandaPay.BaseState.TERMINATED);
    }
    function _markPaidInvalidImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 id) internal {
        TandaPay.Period storage p = ds._periods[periodId_]; TandaPay.Contribution storage c = ds._contributions[periodId_][id];
        ds._covered[periodId_][id] = false; ds._paidInvalid[periodId_][id] = true;
        TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.PAID_INVALID, "SUBGROUP_INVALID");
        if (c.base != 0) {
            uint256 amount = c.base; TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, amount); c.base = 0;
            TandaPayRefundLib._creditRefund(ds, id, periodId_, amount, TandaPay.Cause.PAID_INVALID, TandaPay.RefundStatus.PAID, "SUBGROUP_INVALID", 0);
            TandaPayLedgerLib._push(ds, ds._members[id].key, amount);
        }
    }
    function _countCoveredImpl(TandaPay.Data storage ds, uint256 periodId_) internal view returns (uint256 n) {
        for (uint256 id = 1; id <= ds.memberCount; ++id) {
            TandaPay.Member storage m = ds._members[id];
            TandaPay.MemberStatus status = m.status;
            if (m.subgroupId >= 1 && m.subgroupId <= ds.subgroupCount && (status == TandaPay.MemberStatus.ACTIVE || status == TandaPay.MemberStatus.UNPAID_INVALID || status == TandaPay.MemberStatus.PAID_INVALID || status == TandaPay.MemberStatus.EXITING) && status != TandaPay.MemberStatus.PAID_INVALID && ds._contributions[periodId_][id].paid) ++n;
        }
    }
    function _activateCoverageImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.balance < p.cr || p.validN == 0) return;
        uint256[] memory ids = new uint256[](p.validN); uint256 n;
        for (uint256 id = 1; id <= ds.memberCount; ++id) {
            TandaPay.Member storage m = ds._members[id];
            if (m.subgroupId >= 1 && m.subgroupId <= ds.subgroupCount && TandaPayLedgerLib._isActive(ds, id) && m.status != TandaPay.MemberStatus.PAID_INVALID && ds._contributions[periodId_][id].paid && !ds._covered[periodId_][id]) {
                ds._covered[periodId_][id] = true; ds._coveredMemberIdsByPeriod[periodId_].push(id); m.lastCoveredPeriodId = periodId_; ids[n++] = id;
            }
        }
        p.coveredN = uint32(n);
        if (n != 0) emit TandaPay.CoverageActivated(periodId_, ids, periodId_);
    }
}

library TandaPayShortfallLib {
    using SafeERC20 for address;
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _closeShortfallImpl(TandaPay.Data storage ds, uint256 id) public {
        TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
        if (!s.open) return;
        ds._escrowOpenShortfallResidual[s.escrowId] -= s.residual;
        uint256 prev = ds._shortfallPrev[id]; uint256 next = ds._shortfallNext[id];
        if (prev == 0) ds._escrowShortfallHead[s.escrowId] = next;
        else ds._shortfallNext[prev] = next;
        if (next == 0) ds._escrowShortfallTail[s.escrowId] = prev;
        else ds._shortfallPrev[next] = prev;
        delete ds._shortfallPrev[id]; delete ds._shortfallNext[id];
        s.residual = 0; s.open = false;
    }
    function _createShortfallImpl(TandaPay.Data storage ds, uint256 escrowId, TandaPay.Cause cause, uint256 amount, uint64 deadline, uint256 subgroupId) internal {
        if (amount == 0) return;
        uint256 id = ds._shortfalls.length + 1;
        ds._shortfalls.push(TandaPay.Shortfall(escrowId, amount, amount, deadline, cause, true));
        ds._shortfallSubgroups[id] = subgroupId;
        ds._escrowOpenShortfallResidual[escrowId] += amount;
        uint256 tail = ds._escrowShortfallTail[escrowId];
        ds._shortfallPrev[id] = tail;
        if (tail == 0) ds._escrowShortfallHead[escrowId] = id;
        else ds._shortfallNext[tail] = id;
        ds._escrowShortfallTail[escrowId] = id;
        emit TandaPay.ShortfallCreated(id, cause, escrowId, amount, deadline);
    }
    function _escrowAssetsImpl(TandaPay.Data storage ds, uint256 escrowId) public view returns (uint256) {
        return ds._periods[escrowId].balance + (_hasClaims(ds, escrowId) ? TandaPayTerminalLib._claimLiabilitiesForPeriod(ds, escrowId) : 0);
    }
    function _createMissingShortfall(TandaPay.Data storage ds, uint256 escrowId, TandaPay.Cause cause, uint64 at) public {
        uint256 tracked = ds._escrowOpenShortfallResidual[escrowId];
        uint256 missing = TandaPayMaintenanceLib._short(ds._periods[escrowId].cr, _escrowAssetsImpl(ds, escrowId));
        if (missing > tracked) _createShortfallImpl(ds, escrowId, cause, missing - tracked, at, 0);
    }
    function _closeAllShortfallsImpl(TandaPay.Data storage ds, uint256 escrowId) public {
        uint256 id = ds._escrowShortfallHead[escrowId];
        while (id != 0) {
            uint256 next = ds._shortfallNext[id]; uint256 amount = ds._shortfalls[id - 1].amount;
            _closeShortfallImpl(ds, id); emit TandaPay.ShortfallCured(id, amount);
            id = next;
        }
    }
    function _setPremiumDeadline(TandaPay.Data storage ds, uint256 escrowId, uint64 at) public {
        if (ds._escrowOpenShortfallResidual[escrowId] != 0) {
            ds.premiumFreezeDeadline = uint64(uint256(at) + PREMIUM_CURE);
            uint256 id = ds._escrowShortfallHead[escrowId];
            while (id != 0) {
                ds._shortfalls[id - 1].deadline = ds.premiumFreezeDeadline;
                id = ds._shortfallNext[id];
            }
            ds.overlay = ds.claimHaltDeadline == 0 ? TandaPay.Overlay.PREMIUM_FREEZE : TandaPay.Overlay.CLAIM_HALT;
        }
    }
    function _setPremiumDeadlinePage(TandaPay.Data storage ds, uint256 escrowId, uint64 at, uint256 startId) public returns (uint256 next) {
        if (ds._escrowOpenShortfallResidual[escrowId] != 0) {
            ds.premiumFreezeDeadline = uint64(uint256(at) + PREMIUM_CURE);
            ds.overlay = ds.claimHaltDeadline == 0 ? TandaPay.Overlay.PREMIUM_FREEZE : TandaPay.Overlay.CLAIM_HALT;
        }
        next = startId;
        for (uint256 i; i < 24 && next != 0; ++i) {
            if (next > ds._shortfalls.length) revert TandaPay.InvalidJobState();
            ds._shortfalls[next - 1].deadline = ds.premiumFreezeDeadline;
            next = ds._shortfallNext[next];
        }
    }
    function injectShortfall(TandaPay.Data storage ds, uint256 shortfallId, uint256 amount, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.secretary || ds.overlay == TandaPay.Overlay.NONE) revert TandaPay.Unauthorized();
        if (shortfallId == 0 || shortfallId > ds._shortfalls.length) revert TandaPay.BadAmount();
        TandaPay.Shortfall storage s = ds._shortfalls[shortfallId - 1];
        if (!s.open || s.residual != amount || amount == 0) revert TandaPay.BadAmount();
        uint256 claimResidual = _escrowResidual(ds, ds.lastMonthPeriodId);
        if (claimResidual != 0 && s.escrowId != ds.lastMonthPeriodId) revert TandaPay.StateForbidden();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        TandaPayLedgerLib._pull(ds, msg.sender, amount); TandaPayLedgerLib._addPeriodBalanceImpl(ds, s.escrowId, amount); _closeShortfallImpl(ds, shortfallId);
        emit TandaPay.ShortfallCured(shortfallId, s.amount);
        emit TandaPay.SecretaryInjected(shortfallId, s.escrowId, msg.sender, amount, 0, true);
        if (ds._periods[s.escrowId].validN != 0) TandaPayCureLib._startCoverageJob(ds, s.escrowId);
        else TandaPayTerminalLib._settleIfFunded(ds, ds.lastMonthPeriodId);
        TandaPayTerminalLib._refreshOverlay(ds); TandaPayLedgerLib._assertLedger(ds);
    }
    function _escrowResidual(TandaPay.Data storage ds, uint256 escrowId) public view returns (uint256) {
        return ds._escrowOpenShortfallResidual[escrowId];
    }
    function _hasClaims(TandaPay.Data storage ds, uint256 periodId_) public view returns (bool) {
        return ds._whitelistedClaimIdsByPeriod[periodId_].length != 0;
    }
    function _periodAwards(TandaPay.Data storage ds, uint256 periodId_) public view returns (uint256 sum) {
        uint256[] storage ids = ds._whitelistedClaimIdsByPeriod[periodId_];
        for (uint256 i; i < ids.length; ++i) {
            TandaPay.Claim storage c = ds._claims[ids[i]];
            for (uint256 j; j < c.awards.length; ++j) sum += c.awards[j];
        }
        return sum;
    }
    function _cascadePaidInvalid(TandaPay.Data storage ds, uint256 periodId_) public {
        if (ds._periods[periodId_].savingsOnly || ds._periods[periodId_].defectorCount == 0) return;
        _cascadePaidInvalidPage(ds, periodId_, 1, ds.subgroupCount + 1);
    }
    function _cascadePaidInvalidPage(TandaPay.Data storage ds, uint256 periodId_, uint256 firstSg, uint256 endSg) public {
        if (ds._periods[periodId_].savingsOnly || ds._periods[periodId_].defectorCount == 0) return;
        uint256 nextId = ds.currentPeriodId;
        for (uint256 sg = firstSg; sg < endSg; ++sg) {
            uint256[] storage members = ds._subgroupMemberIds[sg]; uint256 count;
            for (uint256 i; i < members.length; ++i) {
                uint256 id = members[i];
                if (ds._members[id].subgroupId == sg && ds._contributions[nextId][id].paid && !ds._contributions[periodId_][id].defected) ++count;
            }
            if (count > 0 && count < 4) for (uint256 i; i < members.length; ++i) {
                uint256 id = members[i];
                if (ds._members[id].subgroupId == sg && ds._contributions[nextId][id].paid && !ds._contributions[periodId_][id].defected) _markPaidInvalidImpl(ds, nextId, id);
            }
        }
    }
    function _validSubgroupsAfter(TandaPay.Data storage ds, uint256 periodId_) public view returns (uint256 n) {
        if (ds._periods[periodId_].defectorCount == 0) return ds._periods[periodId_].validSubgroups;
        for (uint256 sg = 1; sg <= ds.subgroupCount; ++sg) {
            uint256[] storage members = ds._subgroupMemberIds[sg]; uint256 count;
            for (uint256 i; i < members.length; ++i) {
                uint256 id = members[i];
                if (ds._members[id].subgroupId == sg && ds._contributions[periodId_][id].paid && !ds._contributions[periodId_][id].defected) ++count;
            }
            if (count >= 4 && count <= 7) ++n;
        }
        return n;
    }
    function _markPaidInvalidImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 id) internal {
        TandaPay.Period storage p = ds._periods[periodId_]; TandaPay.Contribution storage c = ds._contributions[periodId_][id];
        ds._covered[periodId_][id] = false; ds._paidInvalid[periodId_][id] = true;
        TandaPayLedgerLib._setStatus(ds, id, TandaPay.MemberStatus.PAID_INVALID, "SUBGROUP_INVALID");
        if (c.base != 0) {
            uint256 amount = c.base; TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, amount); c.base = 0;
            TandaPayRefundLib._creditRefund(ds, id, periodId_, amount, TandaPay.Cause.PAID_INVALID, TandaPay.RefundStatus.PAID, "SUBGROUP_INVALID", 0);
            TandaPayLedgerLib._push(ds, ds._members[id].key, amount);
        }
    }
}

library TandaPaySettlementLib {
    using SafeERC20 for address;
    function _cureEscrow(TandaPay.Data storage ds, uint256 escrowId, uint64 at) public {
         TandaPayCureLib._cureEscrow(ds, escrowId, at);
    }
    function _processCureJob(TandaPay.Data storage ds) public {
         TandaPayCureLib._processCureJob(ds);
    }
    function _startCureJob(TandaPay.Data storage ds, uint8 parentKind, uint8 parentPhase, uint256 parentPeriodId, uint256 escrowId, uint64 at) public {
         TandaPayCureLib._startCureJob(ds, parentKind, parentPhase, parentPeriodId, escrowId, at);
    }
    function claimPayout(TandaPay.Data storage ds, uint256 periodId_) external {
         TandaPayTerminalLib.claimPayout(ds, periodId_);
    }
}

library TandaPayCureLib {
    using SafeERC20 for address;
    function _cureEscrow(TandaPay.Data storage ds, uint256 escrowId, uint64 at) public {
        if (TandaPayShortfallLib._escrowAssetsImpl(ds, escrowId) >= ds._periods[escrowId].cr) {
            TandaPayShortfallLib._closeAllShortfallsImpl(ds, escrowId); return;
        }
        uint256 id = ds._escrowShortfallHead[escrowId];
        while (id != 0) {
            uint256 next = ds._shortfallNext[id]; TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
            if (s.open && s.escrowId == escrowId && s.cause == TandaPay.Cause.DEFECTOR) {
                uint256 need = TandaPayMaintenanceLib._short(ds._periods[escrowId].cr, TandaPayShortfallLib._escrowAssetsImpl(ds, escrowId));
                if (need == 0) { TandaPayShortfallLib._closeAllShortfallsImpl(ds, escrowId); return; }
                uint256 allocation = s.residual < need ? s.residual : need;
                _debitWaterfillImpl(ds, id, escrowId, allocation, ds._shortfallSubgroups[id], 0);
                if (s.residual == 0) { TandaPayShortfallLib._closeShortfallImpl(ds, id); emit TandaPay.ShortfallCured(id, s.amount); }
            }
            id = next;
        }
        uint256 defectorResidual;
        for (id = ds._escrowShortfallHead[escrowId]; id != 0; id = ds._shortfallNext[id]) {
            TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
            if (s.open && s.escrowId == escrowId && s.cause == TandaPay.Cause.DEFECTOR) defectorResidual += s.residual;
        }
        uint256 pooledNeed = TandaPayMaintenanceLib._short(ds._periods[escrowId].cr, TandaPayShortfallLib._escrowAssetsImpl(ds, escrowId));
        uint256 pooled = defectorResidual < pooledNeed ? defectorResidual : pooledNeed;
        if (pooled != 0) _debitDefectorPoolImpl(ds, escrowId, pooled);
        TandaPayShortfallLib._createMissingShortfall(ds, escrowId, TandaPay.Cause.UNPAID_INVALID, at);
        for (uint8 cause = uint8(TandaPay.Cause.UNPAID_INVALID); cause <= uint8(TandaPay.Cause.PAID_INVALID); ++cause) {
            id = ds._escrowShortfallHead[escrowId];
            while (id != 0) {
                uint256 next = ds._shortfallNext[id]; TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
                if (s.open && s.escrowId == escrowId && uint8(s.cause) == cause) {
                    uint256 need = TandaPayMaintenanceLib._short(ds._periods[escrowId].cr, TandaPayShortfallLib._escrowAssetsImpl(ds, escrowId));
                    if (need == 0) { TandaPayShortfallLib._closeAllShortfallsImpl(ds, escrowId); return; }
                    uint256 allocation = s.residual < need ? s.residual : need;
                    _debitWaterfillImpl(ds, id, escrowId, allocation, 0, 1);
                    if (s.residual == 0) { TandaPayShortfallLib._closeShortfallImpl(ds, id); emit TandaPay.ShortfallCured(id, s.amount); }
                }
                id = next;
            }
        }
    }
    function _debitWaterfillImpl(TandaPay.Data storage ds, uint256 shortfallId, uint256 periodId_, uint256 amount, uint256 preferredSubgroup, uint8 tier) internal {
        TandaPay.Shortfall storage s = ds._shortfalls[shortfallId - 1]; TandaPay.WaterfillVars memory v;
        uint256[] memory ids = new uint256[](ds.memberCount);
        for (v.id = 1; v.id <= ds.memberCount; ++v.id) {
            TandaPay.Member storage m = ds._members[v.id];
            if (!ds._covered[periodId_][v.id] || m.savings == 0) continue;
            if (tier == 0 && m.subgroupId != preferredSubgroup) continue;
            if (tier == 2 && preferredSubgroup != 0 && m.subgroupId == preferredSubgroup) continue;
            ids[v.n++] = v.id;
        }
        v.remaining = amount;
        while (v.remaining != 0 && v.n != 0) {
            v.share = v.remaining / v.n; v.extra = v.remaining % v.n; v.used = 0; v.kept = 0;
            for (uint256 i; i < v.n; ++i) {
                v.id = ids[i]; v.allowance = v.share + (i < v.extra ? 1 : 0);
                v.take = v.allowance < ds._members[v.id].savings ? v.allowance : ds._members[v.id].savings;
                if (v.take != 0) {
                    TandaPayLedgerLib._subSavingsImpl(ds, v.id, v.take);
                    TandaPayLedgerLib._addPeriodBalanceImpl(ds, periodId_, v.take);
                    s.residual -= v.take; ds._escrowOpenShortfallResidual[periodId_] -= v.take;
                    v.used += v.take; v.remaining -= v.take;
                    emit TandaPay.SavingsDebited(shortfallId, v.id, v.take, ds._members[v.id].savings, tier);
                }
                if (ds._members[v.id].savings != 0) ids[v.kept++] = v.id;
            }
            v.n = v.kept; if (v.used == 0) break;
        }
    }
    function _debitDefectorPoolImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 amount) internal {
        uint256 openResidual;
        for (uint256 id = ds._escrowShortfallHead[periodId_]; id != 0; id = ds._shortfallNext[id]) {
            TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
            if (s.open && s.escrowId == periodId_ && s.cause == TandaPay.Cause.DEFECTOR) openResidual += s.residual;
        }
        if (amount > openResidual) amount = openResidual;
        uint256[] memory ids = new uint256[](ds.memberCount); TandaPay.WaterfillVars memory v; uint256 usedTotal;
        for (v.id = 1; v.id <= ds.memberCount; ++v.id) {
            if (!ds._covered[periodId_][v.id] || ds._members[v.id].savings == 0) continue;
            ids[v.n++] = v.id;
        }
        v.remaining = amount;
        while (v.remaining != 0 && v.n != 0) {
            v.share = v.remaining / v.n; v.extra = v.remaining % v.n;
            for (uint256 i; i < v.n; ++i) {
                v.id = ids[i]; v.allowance = v.share + (i < v.extra ? 1 : 0);
                v.take = v.allowance < ds._members[v.id].savings ? v.allowance : ds._members[v.id].savings;
                if (v.take != 0) {
                    TandaPayLedgerLib._subSavingsImpl(ds, v.id, v.take);
                    TandaPayLedgerLib._addPeriodBalanceImpl(ds, periodId_, v.take);
                    v.remaining -= v.take; usedTotal += v.take;
                    emit TandaPay.SavingsDebited(0, v.id, v.take, ds._members[v.id].savings, 3);
                }
            }
            v.kept = 0;
            for (uint256 i; i < v.n; ++i) if (ds._members[ids[i]].savings != 0) ids[v.kept++] = ids[i];
            v.n = v.kept;
        }
        uint256 left = usedTotal;
        uint256 id = ds._escrowShortfallHead[periodId_];
        while (id != 0 && left != 0) {
            uint256 next = ds._shortfallNext[id]; TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
            if (s.open && s.escrowId == periodId_ && s.cause == TandaPay.Cause.DEFECTOR) {
                uint256 take = left < s.residual ? left : s.residual;
                s.residual -= take; ds._escrowOpenShortfallResidual[periodId_] -= take; left -= take;
                if (s.residual == 0) { TandaPayShortfallLib._closeShortfallImpl(ds, id); emit TandaPay.ShortfallCured(id, s.amount); }
            }
            id = next;
        }
        if (left != 0) revert TandaPay.LedgerInvariant();
    }
    function _isHeavyMaintenanceStep(TandaPay.Data storage ds) public view returns (bool) {
        TandaPay.JobKind kind = ds._maintenanceJob.kind; uint8 phase = ds._maintenanceJob.phase;
        return ds._maintenanceJob.active && (
            kind == TandaPay.JobKind.TERMINATION || kind == TandaPay.JobKind.NO_CLAIM_RETURN ||
            (kind == TandaPay.JobKind.MEMBER_RELEASE && phase == 4) ||
            (kind == TandaPay.JobKind.ALLOCATION && phase != 0) ||
            (kind == TandaPay.JobKind.STAGE3_CLOSE && (phase == 1 || (phase == 2 && ds._maintenanceJob.residue != 0)))
        );
    }
    function _startCureJob(TandaPay.Data storage ds, uint8 parentKind, uint8 parentPhase, uint256 parentPeriodId, uint256 escrowId, uint64 at) public {
        uint256 count; for (uint256 id = ds._escrowShortfallHead[escrowId]; id != 0; id = ds._shortfallNext[id]) ++count;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.ALLOCATION; j.phase = 0; j.scheduledAt = at; j.periodId = escrowId;
        j.parentKind = parentKind; j.parentPhase = parentPhase; j.parentPeriodId = parentPeriodId;
        j.cureCause = 0; j.cureTier = 0; j.cureMode = 0; j.cursor = ds._escrowShortfallHead[escrowId];
        j.remaining = count + 4; j.active = true;
    }
    function _resumeParentAfterCure(TandaPay.Data storage ds) internal {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        uint8 parentKind = j.parentKind; uint8 parentPhase = j.parentPhase; uint256 parentPeriodId = j.parentPeriodId; uint64 at = j.scheduledAt;
        ++ds._maintenanceJobId;
        if (parentKind == uint8(TandaPay.JobKind.NONE)) { j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; j.remaining = 0; return; }
        j.kind = TandaPay.JobKind(parentKind); j.phase = parentPhase; j.periodId = parentPeriodId; j.scheduledAt = at;
        j.remaining = 1; j.cursor = 0; j.secondaryCursor = 0; j.cureCause = 0; j.cureTier = 0; j.cureMode = 0; j.active = true;
    }
    function _processCureJob(TandaPay.Data storage ds) public {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.ALLOCATION) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        if (j.phase == 0) {
            if (TandaPayShortfallLib._escrowAssetsImpl(ds, j.periodId) >= ds._periods[j.periodId].cr) {
                TandaPayShortfallLib._closeAllShortfallsImpl(ds, j.periodId); _resumeParentAfterCure(ds); return;
            }
            j.phase = 1; j.cursor = ds._escrowShortfallHead[j.periodId]; j.cureCause = 0; j.cureTier = 0; j.cureMode = 0; return;
        }
        if (j.phase == 1) {
            uint256 processed;
            while (processed < 4 && j.cursor != 0) {
                uint256 id = j.cursor; uint256 next = ds._shortfallNext[id]; TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
                if (s.open && s.escrowId == j.periodId && s.cause == TandaPay.Cause.DEFECTOR) {
                    uint256 need = TandaPayMaintenanceLib._short(ds._periods[j.periodId].cr, TandaPayShortfallLib._escrowAssetsImpl(ds, j.periodId));
                    if (need == 0) { TandaPayShortfallLib._closeAllShortfallsImpl(ds, j.periodId); _resumeParentAfterCure(ds); return; }
                    uint256 allocation = s.residual < need ? s.residual : need;
                    _debitWaterfillImpl(ds, id, j.periodId, allocation, ds._shortfallSubgroups[id], 0);
                    if (s.residual == 0) { TandaPayShortfallLib._closeShortfallImpl(ds, id); emit TandaPay.ShortfallCured(id, s.amount); }
                }
                j.cursor = next; ++processed;
            }
            if (j.cursor == 0) { j.phase = 2; j.cursor = ds._escrowShortfallHead[j.periodId]; }
            return;
        }
        if (j.phase == 2) {
            uint256 defectorResidual;
            for (uint256 id = ds._escrowShortfallHead[j.periodId]; id != 0; id = ds._shortfallNext[id]) {
                TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
                if (s.open && s.escrowId == j.periodId && s.cause == TandaPay.Cause.DEFECTOR) defectorResidual += s.residual;
            }
            uint256 need = TandaPayMaintenanceLib._short(ds._periods[j.periodId].cr, TandaPayShortfallLib._escrowAssetsImpl(ds, j.periodId));
            uint256 pooled = defectorResidual < need ? defectorResidual : need;
            if (pooled != 0) _debitDefectorPoolImpl(ds, j.periodId, pooled);
            if (TandaPayShortfallLib._escrowAssetsImpl(ds, j.periodId) >= ds._periods[j.periodId].cr) {
                TandaPayShortfallLib._closeAllShortfallsImpl(ds, j.periodId); _resumeParentAfterCure(ds); return;
            }
            j.phase = 3; j.cursor = ds._escrowShortfallHead[j.periodId]; j.cureCause = uint8(TandaPay.Cause.UNPAID_INVALID); j.cureMode = 0; return;
        }
        if (j.cureMode == 0) {
            TandaPayShortfallLib._createMissingShortfall(ds, j.periodId, TandaPay.Cause.UNPAID_INVALID, j.scheduledAt);
            j.cureMode = 1;
        }
        uint256 processed;
        while (processed < 4 && j.cursor != 0) {
            uint256 id = j.cursor; uint256 next = ds._shortfallNext[id]; TandaPay.Shortfall storage s = ds._shortfalls[id - 1];
            if (s.open && s.escrowId == j.periodId && uint8(s.cause) == j.cureCause) {
                uint256 need = TandaPayMaintenanceLib._short(ds._periods[j.periodId].cr, TandaPayShortfallLib._escrowAssetsImpl(ds, j.periodId));
                if (need == 0) { TandaPayShortfallLib._closeAllShortfallsImpl(ds, j.periodId); _resumeParentAfterCure(ds); return; }
                uint256 allocation = s.residual < need ? s.residual : need;
                _debitWaterfillImpl(ds, id, j.periodId, allocation, 0, 1);
                if (s.residual == 0) { TandaPayShortfallLib._closeShortfallImpl(ds, id); emit TandaPay.ShortfallCured(id, s.amount); }
            }
            j.cursor = next; ++processed;
        }
        if (j.cursor == 0) {
            if (j.cureCause == uint8(TandaPay.Cause.UNPAID_INVALID)) { j.cureCause = uint8(TandaPay.Cause.PAID_INVALID); j.cursor = ds._escrowShortfallHead[j.periodId]; }
            else _resumeParentAfterCure(ds);
        }
    }
    function _startCoverageJob(TandaPay.Data storage ds, uint256 periodId_) public {
        if (ds._maintenanceJob.active) revert TandaPay.InvalidJobState();
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.COVERAGE_ACTIVATION; j.phase = 0; j.periodId = periodId_; j.parentPeriodId = ds.lastMonthPeriodId;
        j.cursor = 1; j.secondaryCursor = 0; j.remaining = (ds.memberCount + 5) / 6 + 2; j.active = true;
    }
    function _processCoverageJob(TandaPay.Data storage ds) public {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.COVERAGE_ACTIVATION) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        TandaPay.Period storage p = ds._periods[j.periodId];
        if (j.phase == 0) { j.phase = 1; return; }
        if (j.phase == 1) {
            uint256 end = j.cursor + 6; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
            for (uint256 id = j.cursor; id < end; ++id) {
                TandaPay.Member storage m = ds._members[id];
                if (m.subgroupId >= 1 && m.subgroupId <= ds.subgroupCount && TandaPayLedgerLib._isActive(ds, id) && m.status != TandaPay.MemberStatus.PAID_INVALID && ds._contributions[j.periodId][id].paid && !ds._covered[j.periodId][id]) {
                    ds._covered[j.periodId][id] = true; ds._coveredMemberIdsByPeriod[j.periodId].push(id); m.lastCoveredPeriodId = j.periodId;
                }
            }
            j.cursor = end;
            if (end > ds.memberCount) j.phase = 2;
            return;
        }
        uint256[] storage coveredIds = ds._coveredMemberIdsByPeriod[j.periodId];
        uint256[] memory activated = new uint256[](coveredIds.length);
        for (uint256 i; i < coveredIds.length; ++i) activated[i] = coveredIds[i];
        p.coveredN = uint32(activated.length);
        if (activated.length != 0) emit TandaPay.CoverageActivated(j.periodId, activated, j.periodId);
        uint256 settlePeriodId = j.parentPeriodId;
        j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; j.remaining = 0;
        if (settlePeriodId != 0) _settleIfFundedImpl(ds, settlePeriodId);
    }
    function _settleIfFundedImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.claimSettled || !TandaPayShortfallLib._hasClaims(ds, periodId_)) return;
        uint256 reserved = ds._periodClaimLiabilities[periodId_];
        if (p.balance + reserved < p.cr) return;
        TandaPayViewLib._reserveFundedClaimImpl(ds, periodId_, reserved);
        // Awards become pull liabilities. No external token transfer is allowed
        // to block a scheduled deadline or another claimant's collection.
        p.claimSettled = true;
        emit TandaPay.ClaimSettlementCompleted(periodId_, TandaPayShortfallLib._periodAwards(ds, periodId_));
        TandaPayShortfallLib._closeAllShortfallsImpl(ds, periodId_);
        _settleNoClaimImpl(ds, periodId_);
    }
    function _settleNoClaimImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPayMaintenanceLib._startNoClaimReturnJob(ds, periodId_);
    }
}

library TandaPayStage3Lib {
    using SafeERC20 for address;
    function processPeriodTransition(TandaPay.Data storage ds, uint8 kind, uint64 at) external {
        if (kind == 5) { TandaPayMaintenanceLib._advancePeriodImpl(ds); return; }
        if (kind == 6) {
            TandaPay.Period storage cur = ds._periods[ds.currentPeriodId];
            TandaPay.Month storage month = ds._monthById[cur.monthIndex];
            TandaPayCoverageLib._closePremiumWindow(ds, ds.currentPeriodId, month.start);
            return;
        }
        if (kind == 7) {
            TandaPayViewLib._freezeAwards(ds, ds.currentPeriodId);
            TandaPayClaimLib._rollFiledClaimsToNextPeriod(ds);
            return;
        }
        if (kind == 8) {
            TandaPay.Period storage last = ds._periods[ds.lastMonthPeriodId];
            TandaPay.Month storage month = ds._monthById[last.monthIndex];
            TandaPayTerminalLib._closeStage3(ds, ds.lastMonthPeriodId, month.stage3End);
        }
    }
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function closeStage3(TandaPay.Data storage ds, uint256 incidentPeriodId) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        TandaPay.Period storage p = ds._periods[incidentPeriodId];
        if (p.s3Closed) return;
        TandaPay.Month storage m = ds._monthById[p.monthIndex];
        if (block.timestamp < m.stage3End) revert TandaPay.WindowNotOpen();
        _closeStage3Impl(ds, incidentPeriodId, m.stage3End); TandaPayLedgerLib._assertLedger(ds);
    }
    function _closeStage3Impl(TandaPay.Data storage ds, uint256 periodId_, uint64 effectiveAt) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.s3Closed || ds._maintenanceJob.active) return;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.STAGE3_CLOSE; j.phase = 0; j.scheduledAt = effectiveAt;
        j.periodId = periodId_; j.cursor = 0; j.secondaryCursor = 0; j.residue = 0; j.share = 0; j.mask = 0; j.active = true;
        j.remaining = 10 + (ds._coveredMemberIdsByPeriod[periodId_].length + 23) / 24 + (ds.memberCount + 5) / 6;
        j.total = ds._coveredMemberIdsByPeriod[periodId_].length;
    }
    function _clearStage3Job(TandaPay.Data storage ds) internal {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; j.remaining = 0;
    }
    function _processStage3Job(TandaPay.Data storage ds) public {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.STAGE3_CLOSE) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        TandaPay.Period storage p = ds._periods[j.periodId];
        if (j.phase == 0) {
            if (p.savingsOnly) {
                p.s3Closed = true;
                _clearStage3Job(ds); _settleNoClaimImpl(ds, j.periodId);
                emit TandaPay.Stage3Closed(j.periodId, 0, 0, 0, uint32(ds.stablePeriodCount), 0, false);
                return;
            }
            TandaPayViewLib._freezeAwards(ds, j.periodId);
            j.mask = TandaPayShortfallLib._hasClaims(ds, j.periodId) ? 1 : 0;
            j.phase = j.mask == 0 ? 2 : 1;
            return;
        }
        if (j.phase == 1) {
            uint256[] storage coveredIds = ds._coveredMemberIdsByPeriod[j.periodId];
            uint256 end = j.cursor + 24; if (end > coveredIds.length) end = coveredIds.length;
            for (uint256 i = j.cursor; i < end; ++i) {
                uint256 id = coveredIds[i];
                if (ds._covered[j.periodId][id] && !ds._contributions[j.periodId][id].defected) TandaPayClaimLib._finalizeMember(ds, j.periodId, id, false, TandaPayViewLib._noClaims());
            }
            j.cursor = end;
            if (end == coveredIds.length) { j.phase = 2; j.cursor = 0; }
            return;
        }
        if (j.phase == 2) {
            if (j.residue == 0) {
                uint256[18] memory counts;
                for (uint256 id = 1; id <= ds.memberCount; ++id) {
                    uint256 group = ds._members[id].subgroupId;
                    if (group >= 1 && group <= ds.subgroupCount && ds._contributions[ds.currentPeriodId][id].paid && !ds._contributions[j.periodId][id].defected) ++counts[group - 1];
                }
                uint256 invalidMask;
                for (uint256 group = 1; group <= ds.subgroupCount; ++group) if (counts[group - 1] < 4 || counts[group - 1] > 7) invalidMask |= uint256(1) << (group - 1);
                j.total = invalidMask; j.residue = 1; j.cursor = 1;
                if (invalidMask == 0) j.phase = 7;
                return;
            }
            uint256 end = j.cursor + 6; if (end > ds.memberCount + 1) end = ds.memberCount + 1;
            for (uint256 id = j.cursor; id < end; ++id) {
                uint256 group = ds._members[id].subgroupId;
                if (group >= 1 && group <= ds.subgroupCount && ((j.total >> (group - 1)) & 1) != 0 && ds._contributions[ds.currentPeriodId][id].paid && !ds._contributions[j.periodId][id].defected) TandaPayCoverageLib._markPaidInvalidImpl(ds, ds.currentPeriodId, id);
            }
            j.cursor = end;
            if (end > ds.memberCount) j.phase = 7;
            return;
        }
        if (j.phase == 7) {
            if (TandaPayShortfallLib._validSubgroupsAfter(ds, ds.currentPeriodId) < 3) {
                uint256 at = j.scheduledAt; uint256 periodId_ = j.periodId;
                _clearStage3Job(ds); _terminateImpl(ds, 3, 0, periodId_, TandaPayMaintenanceLib._short(p.cr, p.balance), uint64(at)); return;
            }
            j.phase = 3;
            return;
        }
        if (j.phase == 3) {
            TandaPayCureLib._startCureJob(ds, uint8(TandaPay.JobKind.STAGE3_CLOSE), 4, j.periodId, j.periodId, j.scheduledAt);
            return;
        }
        bool hasClaims = j.mask != 0;
        if (j.phase == 4) {
            if (hasClaims && p.balance + ds._periodClaimLiabilities[j.periodId] < p.cr && j.secondaryCursor == 0) {
                ds.claimHaltDeadline = uint64(uint256(j.scheduledAt) + CLAIM_CURE);
                j.cursor = ds._escrowShortfallHead[j.periodId]; j.secondaryCursor = 1; j.phase = 11; return;
            }
            if (ds._periods[ds.currentPeriodId].balance < ds._periods[ds.currentPeriodId].cr) {
                TandaPayShortfallLib._createMissingShortfall(ds, ds.currentPeriodId, TandaPay.Cause.DEFECTOR, j.scheduledAt);
                TandaPayCureLib._startCureJob(ds, uint8(TandaPay.JobKind.STAGE3_CLOSE), 5, j.periodId, ds.currentPeriodId, j.scheduledAt);
                return;
            }
            j.phase = 5;
            return;
        }
        if (j.phase == 11) {
            for (uint256 i; i < 24 && j.cursor != 0; ++i) {
                ds._shortfalls[j.cursor - 1].deadline = ds.claimHaltDeadline;
                j.cursor = ds._shortfallNext[j.cursor];
            }
            if (j.cursor != 0) return;
            j.phase = 4;
            return;
        }
        if (j.phase == 5) {
            j.cursor = ds._escrowShortfallHead[ds.currentPeriodId]; j.secondaryCursor = 0; j.phase = 10; return;
        }
        if (j.phase == 10) {
            j.cursor = TandaPayShortfallLib._setPremiumDeadlinePage(ds, ds.currentPeriodId, j.scheduledAt, j.cursor);
            if (j.cursor != 0) return;
            j.cursor = 0; j.secondaryCursor = 0; j.phase = 6; return;
        }
        if (j.phase == 6) {
            bool done = TandaPayRefundLib._releaseHeldPage(ds, j.periodId, j.cursor);
            j.cursor += 24;
            if (!done) return;
            if (j.secondaryCursor == 0) { j.secondaryCursor = 1; j.cursor = 0; j.phase = 8; return; }
            j.phase = 9; return;
        }
        if (j.phase == 8) {
            bool done = TandaPayRefundLib._releaseHeldPage(ds, ds.currentPeriodId, j.cursor);
            j.cursor += 24;
            if (done) j.phase = 9;
            return;
        }
        p.s3Closed = true;
        if (ds.baseState == TandaPay.BaseState.FRACTURED) TandaPayRoleLib.recordRecoveryPeriod(ds, j.periodId);
        uint256 periodId_ = j.periodId; uint64 at = j.scheduledAt;
        _clearStage3Job(ds);
        _settleIfFundedImpl(ds, periodId_); if (!hasClaims) _settleNoClaimImpl(ds, periodId_);
        _refreshOverlayImpl(ds);
        emit TandaPay.Stage3Closed(periodId_, TandaPayShortfallLib._periodAwards(ds, periodId_), ds.claimHaltDeadline, ds.premiumFreezeDeadline, uint32(ds.stablePeriodCount), p.validSubgroups, ds.baseState == TandaPay.BaseState.TERMINATED);
    }
    function _settleIfFundedImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.claimSettled || !TandaPayShortfallLib._hasClaims(ds, periodId_)) return;
        uint256 reserved = ds._periodClaimLiabilities[periodId_];
        if (p.balance + reserved < p.cr) return;
        TandaPayViewLib._reserveFundedClaimImpl(ds, periodId_, reserved);
        // Awards become pull liabilities. No external token transfer is allowed
        // to block a scheduled deadline or another claimant's collection.
        p.claimSettled = true;
        emit TandaPay.ClaimSettlementCompleted(periodId_, TandaPayShortfallLib._periodAwards(ds, periodId_));
        TandaPayShortfallLib._closeAllShortfallsImpl(ds, periodId_);
        _settleNoClaimImpl(ds, periodId_);
    }
    function _settleNoClaimImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPayMaintenanceLib._startNoClaimReturnJob(ds, periodId_);
    }
    function _terminateImpl(TandaPay.Data storage ds, uint256 reason, uint256 shortfallId, uint256 unmetEscrowId, uint256 unmetAmount, uint64 at) internal {
        if (ds.baseState == TandaPay.BaseState.TERMINATED) return;
        ds.baseState = TandaPay.BaseState.TERMINATED; ds.overlay = TandaPay.Overlay.NONE; ds.terminationReason = reason;
        ds.claimHaltDeadline = 0; ds.premiumFreezeDeadline = 0; ds.pendingCRChangeId = 0; ds.pendingHandoverId = 0; ds.pendingEmergencyId = 0;
        TandaPayMaintenanceLib._startTerminationJob(ds, at);
        emit TandaPay.CommunityTerminated(reason, shortfallId, unmetEscrowId, unmetAmount, at);
        TandaPayLedgerLib._assertLedger(ds);
    }
    function _refreshOverlayImpl(TandaPay.Data storage ds) internal {
        if (ds.baseState == TandaPay.BaseState.TERMINATED) { ds.overlay = TandaPay.Overlay.NONE; ds.claimHaltDeadline = 0; ds.premiumFreezeDeadline = 0; return; }
        if (ds.claimHaltDeadline != 0 && TandaPayShortfallLib._escrowResidual(ds, ds.lastMonthPeriodId) == 0) { ds.claimHaltDeadline = 0; _settleIfFundedImpl(ds, ds.lastMonthPeriodId); }
        if (ds.premiumFreezeDeadline != 0 && TandaPayShortfallLib._escrowResidual(ds, ds.currentPeriodId) == 0) ds.premiumFreezeDeadline = 0;
        ds.overlay = ds.claimHaltDeadline != 0 ? TandaPay.Overlay.CLAIM_HALT : (ds.premiumFreezeDeadline != 0 ? TandaPay.Overlay.PREMIUM_FREEZE : TandaPay.Overlay.NONE);
    }
}

library TandaPayTerminalLib {
    using SafeERC20 for address;
    function _closeStage3(TandaPay.Data storage ds, uint256 periodId_, uint64 effectiveAt) public  { _closeStage3Impl(ds, periodId_, effectiveAt); }
    function _settleIfFundedImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.claimSettled || !TandaPayShortfallLib._hasClaims(ds, periodId_)) return;
        uint256 reserved = ds._periodClaimLiabilities[periodId_];
        if (p.balance + reserved < p.cr) return;
        TandaPayViewLib._reserveFundedClaimImpl(ds, periodId_, reserved);
        // Awards become pull liabilities. No external token transfer is allowed
        // to block a scheduled deadline or another claimant's collection.
        p.claimSettled = true;
        emit TandaPay.ClaimSettlementCompleted(periodId_, TandaPayShortfallLib._periodAwards(ds, periodId_));
        TandaPayShortfallLib._closeAllShortfallsImpl(ds, periodId_);
        _settleNoClaimImpl(ds, periodId_);
    }
    function _settleIfFunded(TandaPay.Data storage ds, uint256 periodId_) public  { _settleIfFundedImpl(ds, periodId_); }
    function _claimLiabilitiesForPeriod(TandaPay.Data storage ds, uint256 periodId_) public view returns (uint256 sum)  { return ds._periodClaimLiabilities[periodId_]; }
    function claimPayout(TandaPay.Data storage ds, uint256 periodId_) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 id = TandaPayLedgerLib._requireMember(ds, msg.sender);
        uint32[] storage claimants = ds._periodClaimantIds[periodId_];
        bool entitled; for (uint256 i; i < claimants.length; ++i) if (claimants[i] == id) entitled = true;
        if (!entitled) revert TandaPay.WrongClaimant();
        TandaPay.Period storage p = ds._periods[periodId_];
        bool terminal = ds.baseState == TandaPay.BaseState.TERMINATED;
        uint256 award = terminal ? ds._terminalClaimantAward[periodId_][id] : ds._liveClaimantEntitlement[periodId_][id];
        if (!terminal) {
            if (!p.s3Closed) revert TandaPay.ShortfallOpen();
            if (!TandaPayShortfallLib._hasClaims(ds, periodId_)) revert TandaPay.ClaimNotWhitelisted();
            _settleIfFundedImpl(ds, periodId_);
            if (!p.claimSettled) revert TandaPay.ShortfallOpen();
            award = ds._liveClaimantEntitlement[periodId_][id];
        }
        uint256 paid = ds._claimAwardPaid[periodId_][id];
        if (award <= paid) revert TandaPay.NoEntitlement();
        uint256 amount = award - paid;
        // Effects precede the external call; a failed token transfer reverts only
        // this claimant's pull and leaves every other award intact.
        ds._claimAwardPaid[periodId_][id] = award;
        ds.totalClaimLiabilities -= amount;
        if (terminal) { ds._periodTerminalClaimLiabilities[periodId_] -= amount; ds._memberTerminalClaimTotal[id] -= amount; }
        else { ds._memberLiveClaimTotal[id] -= amount; ds._periodClaimLiabilities[periodId_] -= amount; }
        TandaPayLedgerLib._push(ds, msg.sender, amount);
        emit TandaPay.ClaimPaid(periodId_, id, amount, periodId_, terminal);
        TandaPayLedgerLib._assertLedger(ds);
    }
    function _settleNoClaimImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPayMaintenanceLib._startNoClaimReturnJob(ds, periodId_);
    }
    function terminate(TandaPay.Data storage ds, uint256 triggerId) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (ds.baseState == TandaPay.BaseState.TERMINATED) return;
        if (triggerId == 1 && ds.claimHaltDeadline != 0 && block.timestamp >= ds.claimHaltDeadline) _terminateImpl(ds, 1, TandaPayMaintenanceLib._firstOpenShortfall(ds, ds.lastMonthPeriodId), ds.lastMonthPeriodId, TandaPayMaintenanceLib._short(ds._periods[ds.lastMonthPeriodId].cr, ds._periods[ds.lastMonthPeriodId].balance), uint64(block.timestamp));
        else if (triggerId == 2 && ds.premiumFreezeDeadline != 0 && ds.claimHaltDeadline == 0 && block.timestamp >= ds.premiumFreezeDeadline) _terminateImpl(ds, 2, TandaPayMaintenanceLib._firstOpenShortfall(ds, ds.currentPeriodId), ds.currentPeriodId, TandaPayMaintenanceLib._short(ds._periods[ds.currentPeriodId].cr, ds._periods[ds.currentPeriodId].balance), uint64(block.timestamp));
        else revert TandaPay.NothingDue();
    }
    function _terminateImpl(TandaPay.Data storage ds, uint256 reason, uint256 shortfallId, uint256 unmetEscrowId, uint256 unmetAmount, uint64 at) internal {
        if (ds.baseState == TandaPay.BaseState.TERMINATED) return;
        ds.baseState = TandaPay.BaseState.TERMINATED; ds.overlay = TandaPay.Overlay.NONE; ds.terminationReason = reason;
        ds.claimHaltDeadline = 0; ds.premiumFreezeDeadline = 0; ds.pendingCRChangeId = 0; ds.pendingHandoverId = 0; ds.pendingEmergencyId = 0;
        TandaPayMaintenanceLib._startTerminationJob(ds, at);
        emit TandaPay.CommunityTerminated(reason, shortfallId, unmetEscrowId, unmetAmount, at);
        TandaPayLedgerLib._assertLedger(ds);
    }
    function _terminate(TandaPay.Data storage ds, uint256 reason, uint256 shortfallId, uint256 unmetEscrowId, uint256 unmetAmount, uint64 at) external  { _terminateImpl(ds, reason, shortfallId, unmetEscrowId, unmetAmount, at); }
    function _reserveTerminatedClaimsImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.claimSettled) return;
        uint256 finalizedWeight;
        for (uint256 id = 1; id <= ds.memberCount; ++id) if (ds._contributions[periodId_][id].finalized) finalizedWeight += ds._contributions[periodId_][id].finalizedReserve;
        TandaPayLedgerLib._addPeriodBalanceImpl(ds, periodId_, ds._periodClaimLiabilities[periodId_]);
        TandaPayLedgerLib._clearPeriodClaimAwardsImpl(ds, periodId_);
        if (finalizedWeight == 0) return;
        TandaPay.TerminalVars memory v; v.totalAwards = TandaPayShortfallLib._periodAwards(ds, periodId_);
        uint256[] storage claimIds = ds._whitelistedClaimIdsByPeriod[periodId_];
        v.ids = new uint256[](claimIds.length); v.weights = new uint256[](claimIds.length); v.caps = new uint256[](claimIds.length);
        for (uint256 i; i < claimIds.length; ++i) {
            TandaPay.Claim storage c = ds._claims[claimIds[i]];
            uint256 cap; for (uint256 j; j < c.awards.length; ++j) cap += c.awards[j];
            v.ids[v.count] = claimIds[i]; v.caps[v.count] = cap;
            v.weights[v.count] = v.totalAwards == 0 ? 0 : finalizedWeight * cap / v.totalAwards; ++v.count;
        }
        v.remaining = p.balance < v.totalAwards ? p.balance : v.totalAwards;
        for (uint256 i; i < v.count; ++i) v.weightSum += v.weights[i];
        for (uint256 round; round <= v.count; ++round) {
            bool capped;
            for (uint256 i; i < v.count; ++i) if (v.weights[i] != 0 && ds._terminalReserves[periodId_][v.ids[i]] < v.caps[i]) {
                uint256 proposal = v.weightSum == 0 ? 0 : v.remaining * v.weights[i] / v.weightSum;
                uint256 room = v.caps[i] - ds._terminalReserves[periodId_][v.ids[i]];
                if (proposal > room) proposal = room;
                if (proposal != 0) TandaPayLedgerLib._addTerminalReserveImpl(ds, periodId_, v.ids[i], proposal);
                v.remaining -= proposal;
                if (ds._terminalReserves[periodId_][v.ids[i]] == v.caps[i]) { v.weightSum -= v.weights[i]; v.weights[i] = 0; capped = true; }
            }
            if (!capped) break;
        }
        for (uint256 i; i < v.count && v.remaining != 0; ++i) if (v.weights[i] != 0 && ds._terminalReserves[periodId_][v.ids[i]] < v.caps[i]) {
            TandaPayLedgerLib._addTerminalReserveImpl(ds, periodId_, v.ids[i], 1); --v.remaining;
        }
        for (uint256 i; i < v.count; ++i) v.reserved += ds._terminalReserves[periodId_][v.ids[i]];
        TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, v.reserved);
    }
    function _payTerminatedClaimImpl(TandaPay.Data storage ds, uint256 periodId_) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.claimSettled) revert TandaPay.AlreadyPaidClaim();
        if (!TandaPayShortfallLib._hasClaims(ds, periodId_)) revert TandaPay.ClaimNotWhitelisted();
        uint256 total = ds._periodTerminalClaimLiabilities[periodId_];
        if (total == 0) revert TandaPay.NothingDue();
        uint256[] storage claimIds = ds._whitelistedClaimIdsByPeriod[periodId_];
        for (uint256 i; i < claimIds.length; ++i) {
            TandaPay.Claim storage c = ds._claims[claimIds[i]];
            uint256 entitlement = ds._terminalReserves[periodId_][claimIds[i]];
            if (entitlement == 0) continue;
            uint256 cap; for (uint256 j; j < c.awards.length; ++j) cap += c.awards[j];
            uint256 assigned;
            for (uint256 j; j < c.claimants.length; ++j) {
                uint256 award = cap == 0 ? 0 : entitlement * c.awards[j] / cap;
                if (award == 0) continue;
                assigned += award; TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, award); c.paid += award;
                TandaPayLedgerLib._push(ds, ds._members[c.claimants[j]].key, award);
                emit TandaPay.ClaimPaid(periodId_, c.claimants[j], award, periodId_, true);
            }
            uint256 residue = entitlement - assigned;
            for (uint256 j; j < c.claimants.length && residue != 0; ++j) {
                uint256 award = TandaPayMaintenanceLib._short(c.awards[j], c.paid); if (award == 0) continue;
                if (award > residue) award = residue;
                TandaPayLedgerLib._subPeriodBalanceImpl(ds, periodId_, award); c.paid += award; residue -= award;
                TandaPayLedgerLib._push(ds, ds._members[c.claimants[j]].key, award);
                emit TandaPay.ClaimPaid(periodId_, c.claimants[j], award, periodId_, true);
            }
            TandaPayLedgerLib._subTerminalReserveImpl(ds, periodId_, claimIds[i], entitlement);
        }
        p.claimSettled = true; emit TandaPay.ClaimSettlementCompleted(periodId_, total);
        TandaPayLedgerLib._assertLedger(ds);
    }
    function _refreshOverlayImpl(TandaPay.Data storage ds) internal {
        if (ds.baseState == TandaPay.BaseState.TERMINATED) { ds.overlay = TandaPay.Overlay.NONE; ds.claimHaltDeadline = 0; ds.premiumFreezeDeadline = 0; return; }
        if (ds.claimHaltDeadline != 0 && TandaPayShortfallLib._escrowResidual(ds, ds.lastMonthPeriodId) == 0) { ds.claimHaltDeadline = 0; _settleIfFundedImpl(ds, ds.lastMonthPeriodId); }
        if (ds.premiumFreezeDeadline != 0 && TandaPayShortfallLib._escrowResidual(ds, ds.currentPeriodId) == 0) ds.premiumFreezeDeadline = 0;
        ds.overlay = ds.claimHaltDeadline != 0 ? TandaPay.Overlay.CLAIM_HALT : (ds.premiumFreezeDeadline != 0 ? TandaPay.Overlay.PREMIUM_FREEZE : TandaPay.Overlay.NONE);
    }
    function _refreshOverlay(TandaPay.Data storage ds) public  { _refreshOverlayImpl(ds); }
    function _closeStage3Impl(TandaPay.Data storage ds, uint256 periodId_, uint64 effectiveAt) internal {
        TandaPay.Period storage p = ds._periods[periodId_];
        if (p.s3Closed || ds._maintenanceJob.active) return;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.STAGE3_CLOSE; j.phase = 0; j.scheduledAt = effectiveAt;
        j.periodId = periodId_; j.cursor = 0; j.secondaryCursor = 0; j.residue = 0; j.share = 0; j.mask = 0; j.active = true;
        j.remaining = 10 + (ds._coveredMemberIdsByPeriod[periodId_].length + 23) / 24 + (ds.memberCount + 5) / 6;
        j.total = ds._coveredMemberIdsByPeriod[periodId_].length;
    }
}

library TandaPayReadCodecLib {
    // This selector comes from the original, typed view entry point. Only explicit reads can be selected.
    function read(TandaPay.Data storage ds, bytes4 id, uint256 first, uint256 second) external view returns (bytes memory) {
        if (id == TandaPay.bootstrapStatus.selector) { return abi.encode(TandaPayBootstrapLib.bootstrapStatus(ds)); }
        if (id == TandaPay.bootstrapPageHash.selector) { return abi.encode(TandaPayBootstrapLib.bootstrapPageHash(ds, first)); }
        if (id == TandaPay.accounting.selector) { (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = TandaPayLedgerLib.accounting(ds); return abi.encode(b, u, s, q, l, x, f, o); }
        if (id == TandaPay.auditLedger.selector) { (bool ok, uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = TandaPayLedgerLib.auditLedger(ds); return abi.encode(ok, b, u, s, q, l, x, f, o); }
        if (id == TandaPay.calendarMonthConfig.selector) { return abi.encode(TandaPayCalendarLib.calendarMonthConfig(ds, uint16(first), uint8(second))); }
        if (id == TandaPay.maintenanceProgress.selector) { (uint256 jobId, uint8 kind, uint8 phase, uint256 cursor, uint256 pending, bool active) = TandaPayViewLib.maintenanceProgress(ds); return abi.encode(jobId, kind, phase, cursor, pending, active); }
        if (id == TandaPay.memberPosition.selector) { return abi.encode(TandaPayViewLib.memberPosition(ds, first)); }
        if (id == TandaPay.periodInfo.selector) { return abi.encode(TandaPayViewLib.periodInfo(ds, first)); }
        if (id == TandaPay.memberInfo.selector) { return abi.encode(TandaPayViewLib.memberInfo(ds, first)); }
        if (id == TandaPay.subgroupInfo.selector) { return abi.encode(TandaPayViewLib.subgroupInfo(ds, first)); }
        if (id == TandaPay.contribution.selector) { return abi.encode(TandaPayViewLib.contribution(ds, first, second)); }
        if (id == TandaPay.claimInfo.selector) { return abi.encode(TandaPayViewLib.claimInfo(ds, first)); }
        if (id == TandaPay.claimMetadata.selector) { return abi.encode(TandaPayViewLib.claimMetadata(ds, first)); }
        if (id == TandaPay.refundInfo.selector) { return abi.encode(TandaPayViewLib.refundInfo(ds, first)); }
        if (id == TandaPay.recoveryWindow.selector) { (uint256[3] memory periods, uint8 count, uint256 stable, uint256 epoch, uint256 epochStartPeriodId) = TandaPayViewLib.recoveryWindow(ds); return abi.encode(periods, count, stable, epoch, epochStartPeriodId); }
        if (id == TandaPay.shortfallInfo.selector) { return abi.encode(TandaPayViewLib.shortfallInfo(ds, first)); }
        if (id == TandaPay.assignmentInfo.selector) { return abi.encode(TandaPayViewLib.assignmentInfo(ds, first)); }
        if (id == TandaPay.pendingSteps.selector) { return abi.encode(TandaPayViewLib.pendingSteps(ds)); }
        if (id == TandaPay.claimantAward.selector) { (uint256 award, uint256 paid) = TandaPayViewLib.claimantAward(ds, first, second); return abi.encode(award, paid); }
        if (id == TandaPay.monthConfig.selector) { (uint64 stage1Start, uint64 start, uint64 end, uint64 stage3End) = TandaPayViewLib.monthConfig(ds, first); return abi.encode(stage1Start, start, end, stage3End); }
        if (id == TandaPay.monthCount.selector) { return abi.encode(TandaPayViewLib.monthCount(ds)); }
        if (id == TandaPay.calendarMonthsRemaining.selector) { return abi.encode(TandaPayViewLib.calendarMonthsRemaining(ds)); }
        if (id == TandaPay.isCovered.selector) { return abi.encode(TandaPayViewLib.isCovered(ds, first, second)); }
        if (id == TandaPay.admittedAt.selector) { return abi.encode(TandaPayViewLib.admittedAt(ds, first)); }
        if (id == TandaPay.refundCount.selector) { return abi.encode(TandaPayViewLib.refundCount(ds)); }
        if (id == TandaPay.shortfallCount.selector) { return abi.encode(TandaPayViewLib.shortfallCount(ds)); }
        if (id == TandaPay.successorCount.selector) { return abi.encode(TandaPayViewLib.successorCount(ds)); }
        if (id == TandaPay.successorAt.selector) { return abi.encode(TandaPayViewLib.successorAt(ds, first)); }
        if (id == TandaPay.pendingTime.selector) { return abi.encode(TandaPayViewLib.pendingTime(ds)); }
        if (id == TandaPay.premiumQuote.selector) { (uint256 base, uint256 replenishment, uint256 required, bool savingsOnly) = TandaPayPremiumLib.premiumQuote(ds, first, second); return abi.encode(base, replenishment, required, savingsOnly); }
        if (id == TandaPay.basePremiumFor.selector) { return abi.encode(TandaPayPremiumLib.basePremiumFor(ds, first)); }
        if (id == TandaPay.refundSweepProgress.selector) { (uint256 cursor, bool due, bool active) = TandaPayRoleLib.refundSweepProgress(ds); return abi.encode(cursor, due, active); }
        if (id == TandaPay.refundQueuePosition.selector) { return abi.encode(TandaPayRoleLib.refundQueuePosition(ds, first)); }
        revert TandaPay.BadToken();
    }

    function computeBootstrapDigestEncoded(TandaPay.Data storage ds, TandaPay.InitializeConfig calldata cfg) external view returns (bytes memory) { return abi.encode(TandaPayBootstrapLib.computeBootstrapDigest(ds, cfg)); }
}

library TandaPayRoleLib {
    using SafeERC20 for address;
    function expireHandover(TandaPay.Data storage ds, uint64 at) external {
        TandaPay.Handover storage h = ds._handovers[ds.pendingHandoverId];
        address next = ds._members[ds.successors[0]].key;
        uint256 nominee = h.nomineeId; h.exists = false; ds.pendingHandoverId = 0;
        _succeedAt(ds, next, "A30", at);
        emit TandaPay.HandoverExpired(h.id, nominee, next);
    }
    function applyCRChange(TandaPay.Data storage ds) external {
        uint256 id = ds.pendingCRChangeId; TandaPay.CRChange storage c = ds._crChanges[id];
        if (ds.baseState == TandaPay.BaseState.FRACTURED || ds.baseState == TandaPay.BaseState.TERMINATED) emit TandaPay.CRChangeCancelled(id, c.effectiveAt);
        else {
            uint256 old = ds.coverageRequirement; ds.coverageRequirement = c.newCR; ds.membershipAtCRSet = TandaPayViewLib._eligibleCount(ds);
            if (ds.membershipAtCRSet == 0) revert TandaPay.BadAmount();
            if (!ds._periods[ds.nextPeriodId].s1Closed) ds._periods[ds.nextPeriodId].cr = c.newCR;
            TandaPayLedgerLib._recomputePremiumImpl(ds);
            emit TandaPay.CRChangeEffective(id, old, c.newCR, ds.membershipAtCRSet, ds.originalPremium, ds.savingsTarget, c.effectiveAt);
        }
        c.exists = false; ds.pendingCRChangeId = 0;
    }
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _creditNoClaimRefundImpl(TandaPay.Data storage ds, uint256 id, uint256 periodId_, uint256 amount) public {
        TandaPayRefundLib._creditRefund(ds, id, periodId_, amount, TandaPay.Cause.UNPAID_INVALID, ds.baseState == TandaPay.BaseState.FRACTURED ? TandaPay.RefundStatus.QUEUED : TandaPay.RefundStatus.AVAILABLE, "ESCROW_RETURN", _maturesAtImpl(ds, periodId_));
    }
    function _maturesAtImpl(TandaPay.Data storage ds, uint256 periodId_) internal view returns (uint64) {
        uint256 boundary = ds._monthById[ds._periods[periodId_].monthIndex + 3].stage3End;
        if (boundary == 0) revert TandaPay.BadCalendar();
        return uint64(boundary);
    }
    function refundSweepProgress(TandaPay.Data storage ds) external view returns (uint256 cursor, bool due, bool active) {
        return (ds._nextRefundSweepId == 0 ? 1 : ds._nextRefundSweepId, ds._refundSweepDue, ds._maintenanceJob.active && ds._maintenanceJob.kind == TandaPay.JobKind.MEMBER_RELEASE && ds._maintenanceJob.phase == 4);
    }
    function refundQueuePosition(TandaPay.Data storage ds, uint256 refundId) external view returns (uint8 position) {
        if (refundId == 0 || refundId > ds._refunds.length) revert TandaPay.BadAmount();
        TandaPay.Refund storage r = ds._refunds[refundId - 1];
        if (r.status != TandaPay.RefundStatus.QUEUED || r.eligibleAt <= block.timestamp) return 0;
        uint256 monthIndex = ds._periods[ds.currentPeriodId].monthIndex;
        for (uint256 i; i < 4; ++i) {
            uint64 boundary = ds._monthById[monthIndex + i].stage3End;
            if (boundary == 0) break;
            if (boundary > block.timestamp && boundary <= r.eligibleAt) ++position;
        }
    }
    function _payDueRefund(TandaPay.Data storage ds, uint256 id) internal returns (uint256 amount) {
        TandaPay.Refund storage r = ds._refunds[id - 1];
        bool due = r.status == TandaPay.RefundStatus.AVAILABLE || (r.status == TandaPay.RefundStatus.QUEUED && (ds.baseState != TandaPay.BaseState.FRACTURED || r.eligibleAt <= block.timestamp));
        if (!due || r.amount == 0) return 0;
        amount = r.amount; uint256 memberId = r.memberId; uint256 sourcePeriodId = r.sourcePeriodId;
        address recipient = ds._members[memberId].key;
        TandaPayRefundLib._refundStatus(ds, id, TandaPay.RefundStatus.PAID, "PERMISSIONLESS_SWEEP");
        TandaPayLedgerLib._push(ds, recipient, amount);
        emit TandaPay.RefundSwept(id, memberId, recipient, amount, sourcePeriodId);
    }
    function sweepRefunds(TandaPay.Data storage ds) external returns (uint256 cursor, uint256 paidCount, uint256 paidAmount, bool done) {
        return _sweepRefundPage(ds);
    }
    function _sweepRefundPage(TandaPay.Data storage ds) public returns (uint256 cursor, uint256 paidCount, uint256 paidAmount, bool done) {
        cursor = ds._nextRefundSweepId == 0 ? 1 : ds._nextRefundSweepId;
        if (cursor > ds._refunds.length) { ds._nextRefundSweepId = 1; ds._refundSweepDue = false; return (1, 0, 0, true); }
        uint256 end = cursor + 24; if (end > ds._refunds.length + 1) end = ds._refunds.length + 1;
        for (uint256 id = cursor; id < end; ++id) {
            uint256 amount = _payDueRefund(ds, id);
            if (amount != 0) { ++paidCount; paidAmount += amount; }
        }
        cursor = end; ds._nextRefundSweepId = cursor;
        done = end > ds._refunds.length;
        if (done) { ds._nextRefundSweepId = 1; ds._refundSweepDue = false; }
        emit TandaPay.RefundSweepProgress(cursor, paidCount, paidAmount, done);
        return (cursor, paidCount, paidAmount, done);
    }
    function _processMemberReleaseJob(TandaPay.Data storage ds) public {
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        if (!j.active || j.kind != TandaPay.JobKind.MEMBER_RELEASE) revert TandaPay.InvalidJobState();
        if (j.remaining != 0) --j.remaining;
        if (j.phase == 0) {
            if (ds.hasReleasableLeavers) { ds.hasReleasableLeavers = false; j.phase = 1; j.cursor = 1; j.remaining = (ds.memberCount + 5) / 6 + 1; }
            else if (ds._refundMaturityCursor < ds._refundMaturities.length && ds._refundMaturities[ds._refundMaturityCursor] <= j.scheduledAt) { j.phase = 2; j.cursor = ds._refundMaturityCursor; }
            else { j.phase = 4; j.cursor = 1; j.remaining = (ds._refunds.length + 23) / 24 + 1; }
            return;
        }
        if (j.phase == 1) {
            bool done = TandaPayRosterLib._releaseLeaversPage(ds, j.cursor);
            j.cursor += 6;
            if (!done) return;
            j.phase = 2; j.cursor = ds._refundMaturityCursor; j.secondaryCursor = 0; j.remaining = 1; return;
        }
        if (j.phase == 2) {
            if (j.cursor < ds._refundMaturities.length && ds._refundMaturities[j.cursor] <= j.scheduledAt) {
                j.share = ds._refundMaturities[j.cursor]; j.secondaryCursor = 0; j.phase = 3; j.remaining = 1; return;
            }
            if (ds._refundSweepDue) { j.phase = 4; j.cursor = 1; j.remaining = (ds._refunds.length + 23) / 24 + 1; return; }
            j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; j.remaining = 0; return;
        }
        if (j.phase == 3) {
            bool done = TandaPayRefundLib._releaseMaturityBucketPage(ds, uint64(j.share), j.secondaryCursor);
            j.secondaryCursor += 6;
            if (!done) return;
            ++j.cursor; ds._refundMaturityCursor = j.cursor; j.phase = 2;
            return;
        }
        if (j.phase == 4) {
            (uint256 cursor,,,bool done) = _sweepRefundPage(ds);
            j.cursor = cursor;
            if (done) { j.active = false; j.kind = TandaPay.JobKind.NONE; j.phase = 0; j.remaining = 0; }
            return;
        }
        revert TandaPay.InvalidJobState();
    }
    function _startRefundSweepJob(TandaPay.Data storage ds, uint64 at) internal {
        if (ds._maintenanceJob.active || !ds._refundSweepDue) return;
        ++ds._maintenanceJobId;
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.MEMBER_RELEASE; j.phase = 4; j.scheduledAt = at; j.cursor = 1; j.secondaryCursor = 0; j.share = 0;
        j.remaining = (ds._refunds.length + 23) / 24 + 1; j.active = true;
    }
    function recordRecoveryPeriod(TandaPay.Data storage ds, uint256 periodId_) public {
        if (ds.baseState != TandaPay.BaseState.FRACTURED) return;
        if (ds._periods[periodId_].recoveryReset) { ds.stablePeriodCount = 0; ds._recoveryWindowCount = 0; delete ds._recoveryWindow; return; }
        ds.stablePeriodCount = ds._recoveryWindowCount == 3 ? 3 : 0;
        if (ds._recoveryWindowCount < 3) {
            ds._recoveryWindow[ds._recoveryWindowCount++] = periodId_;
        } else {
            ds._recoveryWindow[0] = ds._recoveryWindow[1]; ds._recoveryWindow[1] = ds._recoveryWindow[2]; ds._recoveryWindow[2] = periodId_;
        }
    }
    function recoverFracture(TandaPay.Data storage ds, uint256 stablePeriodId) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (ds.baseState != TandaPay.BaseState.FRACTURED || ds.stablePeriodCount < 3 || stablePeriodId >= ds.lastMonthPeriodId || stablePeriodId < ds.lastMonthPeriodId - 3 || !ds._periods[stablePeriodId].s3Closed) revert TandaPay.StateForbidden();
        _recoverIfDueImpl(ds);
    }
    function _recoverIfDueImpl(TandaPay.Data storage ds) internal {
        if (ds.baseState != TandaPay.BaseState.FRACTURED || ds.stablePeriodCount < 3) return;
        ds.baseState = TandaPay.BaseState.DEFAULT;
        ds._refundSweepDue = true;
        _startRefundSweepJob(ds, uint64(block.timestamp));
        emit TandaPay.FractureRecovered(_threePrecedingImpl(ds.lastMonthPeriodId), 3); ds.stablePeriodCount = 0;
    }
    function _recoverIfDue(TandaPay.Data storage ds) public  { _recoverIfDueImpl(ds); }
    function _threePrecedingImpl(uint256 id) internal pure returns (uint256[] memory r) { r = new uint256[](3); r[0] = id - 3; r[1] = id - 2; r[2] = id - 1; }
    function setSecretarySuccessors(TandaPay.Data storage ds, uint256[] calldata ids, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.secretary || ids.length < 2) revert TandaPay.Unauthorized();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        for (uint256 i; i < ids.length; ++i) {
            if (!TandaPayLedgerLib._isActive(ds, ids[i])) revert TandaPay.NotMember();
            for (uint256 j; j < i; ++j) if (ids[j] == ids[i]) revert TandaPay.BadAmount();
        }
        delete ds.successors; ds.successors = ids; ++ds.successorsVersion;
        emit TandaPay.SecretarySuccessorsSet(ids, ds.successorsVersion);
    }
    function _succeedImpl(TandaPay.Data storage ds, address next, bytes32 trigger) internal {
        _succeedAtImpl(ds, next, trigger, uint64(block.timestamp));
    }
    function _succeedAtImpl(TandaPay.Data storage ds, address next, bytes32 trigger, uint64 effectiveAt) internal {
        if (!TandaPayLedgerLib._isActive(ds, ds.memberIdByKey[next])) {
            for (uint256 i; i < ds.successors.length; ++i) if (TandaPayLedgerLib._isActive(ds, ds.successors[i])) { next = ds._members[ds.successors[i]].key; break; }
        }
        if (next == address(0) || next == ds.secretary || !TandaPayLedgerLib._isActive(ds, ds.memberIdByKey[next])) return;
        address old = ds.secretary; ds.secretary = next;
        emit TandaPay.SecretarySucceeded(old, next, trigger, effectiveAt);
    }
    function _succeed(TandaPay.Data storage ds, address next, bytes32 trigger) public  { _succeedImpl(ds, next, trigger); }
    function _succeedAt(TandaPay.Data storage ds, address next, bytes32 trigger, uint64 effectiveAt) public { _succeedAtImpl(ds, next, trigger, effectiveAt); }
    function requestSecretaryHandover(TandaPay.Data storage ds, uint256 nomineeMemberId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.secretary || ds.pendingHandoverId != 0 || !TandaPayLedgerLib._isActive(ds, nomineeMemberId) || !_isSuccessorImpl(ds, nomineeMemberId)) revert TandaPay.Unauthorized();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        uint256 id = ds.nextHandoverId++;
        ds._handovers[id] = TandaPay.Handover(id, nomineeMemberId, uint64(block.timestamp + HANDOVER_DELAY), true, true);
        ds.pendingHandoverId = id; emit TandaPay.SecretaryHandoverRequested(id, nomineeMemberId, uint64(block.timestamp + HANDOVER_DELAY));
    }
    function acceptSecretaryRole(TandaPay.Data storage ds, uint256 requestId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        TandaPay.Handover storage h = ds._handovers[requestId];
        if (!h.exists || ds.pendingHandoverId != requestId || TandaPayLedgerLib._requireMember(ds, msg.sender) != h.nomineeId) revert TandaPay.Unauthorized();
        TandaPayLedgerLib._useNonce(ds, h.nomineeId, nonce); address old = ds.secretary; _succeedImpl(ds, ds._members[h.nomineeId].key, "A25");
        h.exists = false; ds.pendingHandoverId = 0; emit TandaPay.SecretaryRoleAccepted(requestId, old, ds.secretary);
    }
    function _isSuccessorImpl(TandaPay.Data storage ds, uint256 id) internal view returns (bool) { for (uint256 i; i < ds.successors.length; ++i) if (ds.successors[i] == id) return true; return false; }
    function nominateEmergencySecretary(TandaPay.Data storage ds, uint256 periodId, uint256 nomineeMemberId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 signer = TandaPayLedgerLib._requireMember(ds, msg.sender); _requireEmergencyWindowImpl(ds, periodId);
        if (!_isSuccessorImpl(ds, signer) || !_isSuccessorImpl(ds, nomineeMemberId) || ds.pendingEmergencyId != 0 || ds.emergencyUsedPeriodId == periodId) revert TandaPay.Unauthorized();
        TandaPayLedgerLib._useNonce(ds, signer, nonce);
        uint256 id = ds.nextEmergencyId++;
        ds._emergencyNominations[id] = TandaPay.EmergencyNomination(id, nomineeMemberId, signer, uint64(block.timestamp + HANDOVER_DELAY), true);
        ds.pendingEmergencyId = id;
        emit TandaPay.EmergencySecretaryHandoffNominated(id, nomineeMemberId, signer, uint64(block.timestamp + HANDOVER_DELAY));
    }
    function confirmEmergencySecretary(TandaPay.Data storage ds, uint256 requestId, uint256 nomineeMemberId, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        uint256 signer = TandaPayLedgerLib._requireMember(ds, msg.sender); TandaPay.EmergencyNomination storage e = ds._emergencyNominations[requestId];
        _requireEmergencyWindowImpl(ds, ds.currentPeriodId);
        if (!e.exists || !_isSuccessorImpl(ds, signer) || signer == e.firstSignerId || ds.pendingEmergencyId != requestId || !_isSuccessorImpl(ds, nomineeMemberId) || ds.emergencyUsedPeriodId == ds.currentPeriodId) revert TandaPay.Unauthorized();
        if (block.timestamp > e.deadline) revert TandaPay.ExpiredAuthorization();
        TandaPayLedgerLib._useNonce(ds, signer, nonce);
        address next = nomineeMemberId == e.nomineeId ? ds._members[nomineeMemberId].key : ds._members[ds.successors[0]].key;
        uint256[] memory signers = new uint256[](2); signers[0] = e.firstSignerId; signers[1] = signer;
        e.exists = false; ds.pendingEmergencyId = 0; ds.emergencyUsedPeriodId = ds.currentPeriodId;
        _succeedImpl(ds, next, "A26"); emit TandaPay.EmergencySecretaryHandoffCompleted(requestId, nomineeMemberId, signers, ds.secretary);
    }
    function _requireEmergencyWindowImpl(TandaPay.Data storage ds, uint256 periodId) internal view {
        if (periodId != ds.currentPeriodId) revert TandaPay.WindowClosed();
        TandaPay.Month storage m = ds._monthById[ds._periods[periodId].monthIndex];
        uint256 day = (block.timestamp - m.start) / 1 days;
        if (block.timestamp < m.start || block.timestamp >= m.end || day < 15 || day > 25) revert TandaPay.WindowClosed();
    }
    function setAdvocate(TandaPay.Data storage ds, address newAdvocate, uint256 nonce, uint256 deadline) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.secretary || deadline < block.timestamp) revert TandaPay.Unauthorized();
        uint256 id = ds.memberIdByKey[newAdvocate]; if (!TandaPayLedgerLib._isActive(ds, id)) revert TandaPay.NotMember();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce); address old = ds.advocate; ds.advocate = newAdvocate;
        emit TandaPay.AdvocateChanged(old, newAdvocate);
    }
    function setSubgroupLeader(TandaPay.Data storage ds, uint256 subgroupId, uint256 newLeaderMemberId, uint256 nonce, uint256 deadline) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (deadline < block.timestamp || !ds._subgroups[subgroupId].exists || !TandaPayLedgerLib._isActive(ds, newLeaderMemberId)) revert TandaPay.BadAmount();
        TandaPay.Subgroup storage sg = ds._subgroups[subgroupId];
        bool outgoing = ds.memberIdByKey[msg.sender] == sg.leaderId;
        bool secretaryFallback = msg.sender == ds.secretary && sg.inactiveSince != 0 && block.timestamp >= uint256(sg.inactiveSince) + LEADER_INACTIVE_DELAY;
        if (!outgoing && !secretaryFallback) revert TandaPay.Unauthorized();
        if (ds._members[newLeaderMemberId].subgroupId != subgroupId) revert TandaPay.NotMember();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        emit TandaPay.SubgroupLeaderChanged(subgroupId, sg.leaderId, newLeaderMemberId, outgoing ? bytes32("OUTGOING_LEADER") : bytes32("SECRETARY_INACTIVE_FALLBACK"));
        sg.leaderId = uint32(newLeaderMemberId); sg.inactiveSince = 0; ds.leadersDirty = true;
    }
    function scheduleCRChange(TandaPay.Data storage ds, uint256 newCR, uint256 nonce) external {
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        if (msg.sender != ds.secretary || ds.baseState != TandaPay.BaseState.DEFAULT || newCR == 0 || ds.pendingCRChangeId != 0) revert TandaPay.StateForbidden();
        TandaPay.Period storage p = ds._periods[ds.currentPeriodId]; TandaPay.Month storage m = ds._monthById[p.monthIndex];
        if (block.timestamp < uint256(m.start) + 15 days || block.timestamp >= ds._monthById[p.monthIndex + 1].stage1Start) revert TandaPay.WindowClosed();
        TandaPayLedgerLib._useNonce(ds, TandaPayLedgerLib._requireMember(ds, msg.sender), nonce);
        bool hasClaim = TandaPayShortfallLib._hasClaims(ds, ds.currentPeriodId);
        uint256 effectiveMonth = hasClaim ? p.monthIndex + 2 : p.monthIndex + 1;
        uint256 id = ds.nextCRChangeId++;
        ds._crChanges[id] = TandaPay.CRChange(id, newCR, uint64(block.timestamp), uint64(ds._monthById[effectiveMonth].stage1Start), true);
        ds.pendingCRChangeId = id;
        emit TandaPay.CRChangeScheduled(id, ds.coverageRequirement, newCR, uint64(block.timestamp), uint64(ds._monthById[effectiveMonth].stage1Start), hasClaim);
    }
    function _domainSeparatorImpl(TandaPay.Data storage ds) internal view returns (bytes32) {
        return keccak256(abi.encode(keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"), keccak256("TandaPay"), keccak256("1"), block.chainid, address(this)));
    }
    function _recoverCheck(TandaPay.Data storage ds, bytes32 digest, bytes calldata signature, uint256 memberId_) external view {
        if (memberId_ == 0 || !_validSignatureImpl(digest, signature, ds._members[memberId_].key)) revert TandaPay.InvalidSignature();
    }
    function _assignmentDigest(TandaPay.Data storage ds, uint256 assignmentId, uint256 memberId_, uint256 toSubgroupId, bool accepted, uint256 effectivePeriodId, uint256 nonce, uint256 deadline) external view returns (bytes32) {
        bytes32 structHash = keccak256(abi.encode(keccak256("TandaPay.Assignment(uint256 assignmentId,uint256 memberId,uint256 toSubgroupId,bool accepted,uint256 effectivePeriodId,uint256 nonce,uint256 deadline)"), assignmentId, memberId_, toSubgroupId, accepted, effectivePeriodId, nonce, deadline));
        return keccak256(abi.encodePacked(bytes2(0x1901), _domainSeparatorImpl(ds), structHash));
    }
    function _validSignatureImpl(bytes32 digest, bytes calldata signature, address expected) internal pure returns (bool) {
        if (signature.length != 65 || uint8(signature[64]) > 1) return false;
        bytes32 r; bytes32 s; uint8 v;
        assembly { r := calldataload(signature.offset) s := calldataload(add(signature.offset, 32)) v := byte(0, calldataload(add(signature.offset, 64))) }
        if (v <= 1) v += 27;
        return ecrecover(digest, v, r, s) == expected;
    }
}

/// @notice Linked delegatecall logic; storage layout is TandaPay.Data.
library TandaPayViewLib {
    using SafeERC20 for address;
    function openStage1Window(TandaPay.Data storage ds) external {
        uint256 periodId = ds.nextPeriodId;
        TandaPay.Period storage p = ds._periods[periodId];
        uint256 n; bytes32 roster;
        for (uint256 id = 1; id <= ds.memberCount; ++id) {
            TandaPay.Member storage m = ds._members[id];
            if (!TandaPayLedgerLib._isActive(ds, id) || m.status == TandaPay.MemberStatus.EXITING || m.status == TandaPay.MemberStatus.PAID_INVALID) continue;
            uint256 subgroup = m.pendingPeriodId == periodId && m.pendingSubgroupId != 0 ? m.pendingSubgroupId : m.subgroupId;
            if (subgroup == 0 || !ds._subgroups[subgroup].exists) continue;
            ++n; roster = keccak256(abi.encode(roster, id, subgroup));
        }
        p.eligibleAtOpen = n; p.basePremium = n == 0 ? 0 : TandaPayLedgerLib._ceilDiv(p.cr, n); p.baseSnapshotSet = true;
        emit TandaPay.Stage1WindowOpened(periodId, n, p.basePremium, roster);
    }
    function claimantIds(TandaPay.Data storage ds, TandaPay.FileClaimInput calldata q, uint256 filerId, uint256 filingPeriodId, uint256 fundingPeriodId) external view returns (uint256[] memory ids) {
        if (q.coClaimants.length > 2) revert TandaPay.ClaimantLimit();
        TandaPayLedgerLib.validateClaimant(ds, filerId, msg.sender, q.incidentAt, fundingPeriodId, filingPeriodId);
        ids = new uint256[](q.coClaimants.length + 1); ids[0] = filerId;
        if (q.coClaimants.length != 0) ids[1] = TandaPayLedgerLib.coClaimantId(ds, q.coClaimants[0], q.incidentAt, fundingPeriodId, filingPeriodId, filerId);
        if (q.coClaimants.length == 2) {
            ids[2] = TandaPayLedgerLib.coClaimantId(ds, q.coClaimants[1], q.incidentAt, fundingPeriodId, filingPeriodId, filerId);
            if (ids[2] == ids[1]) revert TandaPay.BadAmount();
        }
    }
    uint256 private constant BPS = 10_000;
    uint256 private constant FRACTURE_BPS = 1_200;
    uint256 private constant PREMIUM_CURE = 1 days;
    uint256 private constant CLAIM_CURE = 3 days;
    uint256 private constant HANDOVER_DELAY = 1 days;
    uint256 private constant LEADER_INACTIVE_DELAY = 7 days;
    function _sort(uint256[] memory a) public pure {
        for (uint256 i = 1; i < a.length; ++i) {
            uint256 v = a[i]; uint256 j = i;
            while (j != 0 && a[j - 1] > v) { a[j] = a[j - 1]; --j; }
            a[j] = v;
        }
    }
    function _sort32(uint32[] memory a) public pure {
        for (uint256 i = 1; i < a.length; ++i) { uint32 v = a[i]; uint256 j = i; while (j != 0 && a[j - 1] > v) { a[j] = a[j - 1]; --j; } a[j] = v; }
    }
    function _to32(uint256[] memory a) public pure returns (uint32[] memory r) { r = new uint32[](a.length); for (uint256 i; i < a.length; ++i) r[i] = uint32(a[i]); }
    function _to256(TandaPay.Data storage ds, uint32[] storage a) public view returns (uint256[] memory r) { r = new uint256[](a.length); for (uint256 i; i < a.length; ++i) r[i] = a[i]; }
    function _noClaims() public pure returns (uint256[] memory r) { r = new uint256[](0); }
    function _eligibleCount(TandaPay.Data storage ds) public view returns (uint256 n) { for (uint256 i = 1; i <= ds.memberCount; ++i) if (TandaPayRosterLib._eligibleForPeriod(ds, i, ds.nextPeriodId)) ++n; }
    function _observeLeaders(TandaPay.Data storage ds) public {
        if (!ds.leadersDirty) return;
        ds.leadersDirty = false;
        for (uint256 sg = 1; sg <= ds.subgroupCount; ++sg) {
            TandaPay.Subgroup storage s = ds._subgroups[sg];
            if (s.inactiveSince == 0 && !TandaPayLedgerLib._isActive(ds, s.leaderId)) s.inactiveSince = uint64(block.timestamp);
            if (s.inactiveSince != 0 && TandaPayLedgerLib._isActive(ds, s.leaderId)) s.inactiveSince = 0;
        }
    }
    function _reserveFundedClaimImpl(TandaPay.Data storage ds, uint256 periodId_, uint256 reserved) public {
        TandaPay.Period storage p = ds._periods[periodId_];
        // Finalization reserves nondefector bases. A savings cure restores the
        // funded gap to this period's balance, so reserve that unpaid award
        // before any surplus can be classified as a member refund. Entitlements
        // were already frozen; only the funded liability category moves here.
        uint256 awards = TandaPayShortfallLib._periodAwards(ds, periodId_);
        uint256 paid; uint32[] storage claimants = ds._periodClaimantIds[periodId_];
        for (uint256 i; i < claimants.length; ++i) paid += ds._claimAwardPaid[periodId_][claimants[i]];
        uint256 unpaid = awards - paid;
        uint256 missing = unpaid > reserved ? unpaid - reserved : 0;
        uint256 amount = missing < p.balance ? missing : p.balance;
        if (amount != 0) {
            p.balance -= amount; ds.totalUnallocated -= amount;
            ds._periodClaimLiabilities[periodId_] += amount; ds.totalClaimLiabilities += amount;
            p.claimReserved += amount;
        }
    }
    function _freezeAwards(TandaPay.Data storage ds, uint256 periodId_) public {
        TandaPay.Period storage p = ds._periods[periodId_]; if (p.whitelistFrozen) return;
        p.whitelistFrozen = true;
        uint256 n; uint256[] memory unique = new uint256[](ds.memberCount);
        uint256[] storage claimIds = ds._whitelistedClaimIdsByPeriod[periodId_];
        for (uint256 i; i < claimIds.length; ++i) {
            TandaPay.Claim storage c = ds._claims[claimIds[i]];
            for (uint256 j; j < c.claimants.length; ++j) {
                uint256 id = c.claimants[j]; bool found;
                for (uint256 k; k < n; ++k) if (unique[k] == id) found = true;
                if (!found) unique[n++] = id;
            }
        }
        for (uint256 i = 1; i < n; ++i) { uint256 v = unique[i]; uint256 j = i; while (j != 0 && unique[j - 1] > v) { unique[j] = unique[j - 1]; --j; } unique[j] = v; }
        uint256[] memory claimants = new uint256[](n);
        uint32[] storage periodClaimants = ds._periodClaimantIds[periodId_];
        for (uint256 i; i < n; ++i) { claimants[i] = unique[i]; periodClaimants.push(uint32(unique[i])); }
        if (n == 0) return;
        for (uint256 i; i < claimIds.length; ++i) {
            TandaPay.Claim storage c = ds._claims[claimIds[i]];
            for (uint256 j; j < c.claimants.length; ++j) {
                uint256 id = c.claimants[j]; uint256 rank;
                for (uint256 k; k < n; ++k) if (claimants[k] == id) rank = k;
                uint256 award = p.cr / n + (rank < p.cr % n ? 1 : 0);
                c.awards.push(award);
                ds._periodClaimantCaps[periodId_][id] += award;
            }
        }
        for (uint256 i; i < n; ++i) {
            uint256 id = claimants[i]; uint256 cap = ds._periodClaimantCaps[periodId_][id];
            ds._liveClaimantEntitlement[periodId_][id] = cap;
            ds._memberLiveClaimTotal[id] += cap;
            p.totalClaimantAwards += cap;
        }
        p.claimantCount = uint32(n);
    }
    function monthConfig(TandaPay.Data storage ds, uint256 monthIndex) external view returns (uint64 stage1Start, uint64 start, uint64 end, uint64 stage3End) {
        TandaPay.Month storage m = ds._monthById[monthIndex]; return (m.stage1Start, m.start, m.end, m.stage3End);
    }
    function monthCount(TandaPay.Data storage ds) external view returns (uint256) { return ds._months.length; }
    function calendarMonthsRemaining(TandaPay.Data storage ds) external view returns (uint256) {
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED || ds._months.length == 0) return 0;
        uint256 first = TandaPayCalendarLib._monthIndexOfImpl(ds._months[0].start);
        uint256 current = ds._periods[ds.currentPeriodId].monthIndex;
        return current <= first ? ds._months.length : ds._months.length - (current - first);
    }
    function periodInfo(TandaPay.Data storage ds, uint256 periodId) external view returns (TandaPay.Period memory) { return ds._periods[periodId]; }
    function memberInfo(TandaPay.Data storage ds, uint256 memberId_) external view returns (TandaPay.Member memory) { return ds._members[memberId_]; }
    function subgroupInfo(TandaPay.Data storage ds, uint256 subgroupId) external view returns (TandaPay.Subgroup memory) { return ds._subgroups[subgroupId]; }
    function contribution(TandaPay.Data storage ds, uint256 periodId, uint256 memberId_) external view returns (TandaPay.Contribution memory) { return ds._contributions[periodId][memberId_]; }
    function isCovered(TandaPay.Data storage ds, uint256 periodId, uint256 memberId_) external view returns (bool) { return ds._covered[periodId][memberId_]; }
    function claimInfo(TandaPay.Data storage ds, uint256 claimId) external view returns (TandaPay.Claim memory) { return ds._claims[claimId]; }
    function claimMetadata(TandaPay.Data storage ds, uint256 claimId) external view returns (TandaPay.ClaimMetadata memory m) {
        TandaPay.Claim storage c = ds._claims[claimId];
        m.fundingPeriodId = c.fundingPeriodId; m.filedAt = c.filedAt; m.whitelistedAt = c.whitelistedAt;
        m.filer = ds._members[c.filerId].key; m.currentVersion = c.evidenceVersion;
        m.currentEvidenceHash = c.evidenceHash; m.currentFilingHash = c.filingHash;
        m.frozenVersion = c.frozenVersion; m.frozenEvidenceHash = c.reviewedBundleHash; m.frozenFilingHash = c.filingHash; m.frozenBundleHash = c.reviewedBundleHash;
    }
    function admittedAt(TandaPay.Data storage ds, uint256 memberId_) external view returns (uint64) {
        if (memberId_ == 0 || memberId_ > ds.memberCount) return 0;
        return memberId_ <= ds.bootstrapFounderCount ? ds.bootstrapActivatedAt : ds._admittedAt[memberId_];
    }
    function refundInfo(TandaPay.Data storage ds, uint256 refundId) external view returns (TandaPay.Refund memory) { return ds._refunds[refundId - 1]; }
    function recoveryWindow(TandaPay.Data storage ds) external view returns (uint256[3] memory periods, uint8 count, uint256 stable, uint256 epoch, uint256 epochStartPeriodId) {
        return (ds._recoveryWindow, ds._recoveryWindowCount, ds.stablePeriodCount, ds._fractureEpoch, ds._fractureEpochStartPeriodId);
    }
    function refundCount(TandaPay.Data storage ds) external view returns (uint256) { return ds._refunds.length; }
    function shortfallInfo(TandaPay.Data storage ds, uint256 shortfallId) external view returns (TandaPay.Shortfall memory) { return ds._shortfalls[shortfallId - 1]; }
    function shortfallCount(TandaPay.Data storage ds) external view returns (uint256) { return ds._shortfalls.length; }
    function successorCount(TandaPay.Data storage ds) external view returns (uint256) { return ds.successors.length; }
    function successorAt(TandaPay.Data storage ds, uint256 index) external view returns (uint256) { return ds.successors[index]; }
    function assignmentInfo(TandaPay.Data storage ds, uint256 assignmentId) external view returns (TandaPay.Assignment memory) { return ds._assignments[assignmentId - 1]; }
    function pendingSteps(TandaPay.Data storage ds) external view returns (uint256) {
        return TandaPayMaintenanceLib._pendingStepsImpl(ds, block.timestamp);
    }
    function memberPosition(TandaPay.Data storage ds, uint256 memberId_) external view returns (TandaPay.MemberPosition memory p) {
        TandaPay.Member storage m = ds._members[memberId_];
        p.status = m.status; p.subgroupId = m.subgroupId; p.savings = m.savings;
        p.requiredTopUp = TandaPayMaintenanceLib._short(ds.savingsTarget, m.savings);
        p.held = ds._memberRefundTotals[memberId_][TandaPay.RefundStatus.HELD];
        p.queued = ds._memberRefundTotals[memberId_][TandaPay.RefundStatus.QUEUED];
        p.available = ds._memberRefundTotals[memberId_][TandaPay.RefundStatus.AVAILABLE];
        p.liveClaim = ds._memberLiveClaimTotal[memberId_];
        p.terminalClaim = ds._memberTerminalClaimTotal[memberId_];
        p.terminalCredit = ds._terminalMemberCredit[memberId_];
        p.checkpointPeriodId = m.lastCoveredPeriodId;
    }
    function claimantAward(TandaPay.Data storage ds, uint256 periodId_, uint256 memberId_) external view returns (uint256 award, uint256 paid) {
        award = ds.baseState == TandaPay.BaseState.TERMINATED ? ds._terminalClaimantAward[periodId_][memberId_] : ds._liveClaimantEntitlement[periodId_][memberId_];
        paid = ds._claimAwardPaid[periodId_][memberId_];
    }
    function maintenanceProgress(TandaPay.Data storage ds) external view returns (uint256 jobId, uint8 kind, uint8 phase, uint256 cursor, uint256 pending, bool active) {
        return (ds._maintenanceJobId, uint8(ds._maintenanceJob.kind), ds._maintenanceJob.phase, ds._maintenanceJob.cursor, TandaPayMaintenanceLib._pendingStepsImpl(ds, block.timestamp), ds._maintenanceJob.active);
    }
    function pendingTime(TandaPay.Data storage ds) external view returns (bool) {
        if (ds._maintenanceJob.active) return true;
        if (ds.baseState == TandaPay.BaseState.UNINITIALIZED || ds.baseState == TandaPay.BaseState.TERMINATED) return false;
        if (ds.pendingHandoverId != 0 && uint256(ds._handovers[ds.pendingHandoverId].deadline) <= block.timestamp) return true;
        if (ds.pendingCRChangeId != 0 && uint256(ds._crChanges[ds.pendingCRChangeId].effectiveAt) <= block.timestamp) return true;
        TandaPay.Month storage next = ds._monthById[ds._periods[ds.currentPeriodId].monthIndex + 1];
        if (next.start != 0 && next.start <= block.timestamp) return true;
        TandaPay.Month storage cur = ds._monthById[ds._periods[ds.currentPeriodId].monthIndex];
        if (!ds._periods[ds.currentPeriodId].s1Closed && !ds._periods[ds.currentPeriodId].savingsOnly && cur.start <= block.timestamp) return true;
        if (ds.lastMonthPeriodId != 0) {
            TandaPay.Month storage last = ds._monthById[ds._periods[ds.lastMonthPeriodId].monthIndex];
            if (!ds._periods[ds.lastMonthPeriodId].s3Closed && last.stage3End <= block.timestamp) return true;
        }
        return (ds.claimHaltDeadline != 0 && ds.claimHaltDeadline <= block.timestamp) || (ds.premiumFreezeDeadline != 0 && ds.premiumFreezeDeadline <= block.timestamp);
    }
}

/// @notice Authenticated, resumable bounded construction of one community.
library TandaPayBootstrapLib {
    using SafeERC20 for address;
    bytes32 private constant BOOTSTRAP_V1 = keccak256("TANDAPAY_BOOTSTRAP_V1");
    bytes32 private constant PAGE_V1 = keccak256("TANDAPAY_BOOTSTRAP_PAGE_V1");
    uint256 private constant BOOTSTRAP_CALENDAR_PAGE = 4;
    uint256 private constant BOOTSTRAP_SUBGROUP_PAGE = 4;
    uint256 private constant BOOTSTRAP_FOUNDER_PAGE = 4;
    uint256 private constant BOOTSTRAP_SUCCESSOR_PAGE = 8;

    function _monthIndexImpl(uint16 year, uint8 month) internal pure returns (uint256) { return uint256(year) * 12 + month - 1; }
    function _bootstrapDomainImpl(TandaPay.Data storage ds) internal view returns (bytes32) {
        return keccak256(abi.encode(BOOTSTRAP_V1, block.chainid, address(this), ds.communityId, ds.token, ds.deployerAgent, ds.charterHash, keccak256(bytes(ds.timeZone))));
    }
    function _computeBootstrapDigestImpl(TandaPay.Data storage ds, TandaPay.InitializeConfig calldata cfg) internal view returns (bytes32) {
        return keccak256(abi.encode(_bootstrapDomainImpl(ds), keccak256(abi.encode(cfg))));
    }
    function computeBootstrapDigest(TandaPay.Data storage ds, TandaPay.InitializeConfig calldata cfg) external view returns (bytes32) {
        return _computeBootstrapDigestImpl(ds, cfg);
    }
    function _bootstrapPageCounts(TandaPay.InitializeConfig calldata cfg) internal pure returns (uint256 calendarPages, uint256 subgroupPages, uint256 founderPages, uint256 successorPages) {
        calendarPages = (cfg.calendar.length + BOOTSTRAP_CALENDAR_PAGE - 1) / BOOTSTRAP_CALENDAR_PAGE;
        subgroupPages = (cfg.subgroups.length + BOOTSTRAP_SUBGROUP_PAGE - 1) / BOOTSTRAP_SUBGROUP_PAGE;
        founderPages = (cfg.members.length + BOOTSTRAP_FOUNDER_PAGE - 1) / BOOTSTRAP_FOUNDER_PAGE;
        successorPages = (cfg.successors.length + BOOTSTRAP_SUCCESSOR_PAGE - 1) / BOOTSTRAP_SUCCESSOR_PAGE;
    }
    function _bootstrapPageInfo(TandaPay.Data storage ds, uint256 pageIndex) internal view returns (uint8 section, uint32 first, uint32 count) {
        if (pageIndex >= ds.bootstrapTotalPages) revert TandaPay.BootstrapPageOrder();
        if (pageIndex < ds.bootstrapCalendarPages) {
            section = 0; first = uint32(pageIndex * BOOTSTRAP_CALENDAR_PAGE);
            count = uint32(_minU256(BOOTSTRAP_CALENDAR_PAGE, ds.bootstrapCalendarCount - first));
            return (section, first, count);
        }
        pageIndex -= ds.bootstrapCalendarPages;
        if (pageIndex < ds.bootstrapSubgroupPages) {
            section = 1; first = uint32(pageIndex * BOOTSTRAP_SUBGROUP_PAGE);
            count = uint32(_minU256(BOOTSTRAP_SUBGROUP_PAGE, ds.bootstrapSubgroupCount - first));
            return (section, first, count);
        }
        pageIndex -= ds.bootstrapSubgroupPages;
        if (pageIndex < ds.bootstrapFounderPages) {
            section = 2; first = uint32(pageIndex * BOOTSTRAP_FOUNDER_PAGE);
            count = uint32(_minU256(BOOTSTRAP_FOUNDER_PAGE, ds.bootstrapFounderCount - first));
            return (section, first, count);
        }
        pageIndex -= ds.bootstrapFounderPages;
        section = 3; first = uint32(pageIndex * BOOTSTRAP_SUCCESSOR_PAGE);
        count = uint32(_minU256(BOOTSTRAP_SUCCESSOR_PAGE, ds.bootstrapSuccessorCount - first));
    }
    function _minU256(uint256 a, uint256 b) internal pure returns (uint256) { return a < b ? a : b; }
    function _bootstrapRecordsHash(TandaPay.InitializeConfig calldata cfg, uint8 section, uint256 first, uint256 count) internal pure returns (bytes32) {
        if (section == 0) {
            TandaPay.MonthConfig[] memory records = new TandaPay.MonthConfig[](count);
            for (uint256 i; i < count; ++i) records[i] = cfg.calendar[first + i];
            return keccak256(abi.encode(records));
        }
        if (section == 1) {
            TandaPay.SubgroupConfig[] memory records = new TandaPay.SubgroupConfig[](count);
            for (uint256 i; i < count; ++i) records[i] = cfg.subgroups[first + i];
            return keccak256(abi.encode(records));
        }
        if (section == 2) {
            TandaPay.MemberConfig[] memory records = new TandaPay.MemberConfig[](count);
            for (uint256 i; i < count; ++i) records[i] = cfg.members[first + i];
            return keccak256(abi.encode(records));
        }
        uint256[] memory records = new uint256[](count);
        for (uint256 i; i < count; ++i) records[i] = cfg.successors[first + i];
        return keccak256(abi.encode(records));
    }
    function _bootstrapPageHash(bytes32 digest, uint8 section, uint256 pageIndex, uint256 first, uint256 count, bytes32 recordsHash) internal pure returns (bytes32) {
        return keccak256(abi.encode(PAGE_V1, digest, section, pageIndex, first, count, recordsHash));
    }
    function bootstrapPageHash(TandaPay.Data storage ds, uint256 pageIndex) external view returns (bytes32) {
        if (ds.bootstrapPhase == TandaPay.BootstrapPhase.NONE || pageIndex >= ds.bootstrapTotalPages) revert TandaPay.BadBootstrap();
        return ds._bootstrapPageHashes[pageIndex];
    }
    function bootstrapStatus(TandaPay.Data storage ds) external view returns (TandaPay.BootstrapStatus memory status) {
        status.digest = ds.bootstrapDigest; status.phase = ds.bootstrapPhase;
        status.nextPage = ds.bootstrapNextPage; status.totalPages = ds.bootstrapTotalPages;
        status.foundersLoaded = ds.bootstrapFoundersLoaded; status.subgroupsLoaded = ds.bootstrapSubgroupsLoaded;
        status.successorsLoaded = ds.bootstrapSuccessorsLoaded; status.calendarMonthsLoaded = ds.bootstrapCalendarMonthsLoaded;
    }
    function _validateBootstrapConfigImpl(TandaPay.Data storage ds, TandaPay.InitializeConfig calldata cfg) internal {
        if (ds.bootstrapPhase != TandaPay.BootstrapPhase.NONE || ds.baseState != TandaPay.BaseState.UNINITIALIZED) revert TandaPay.BootstrapAlreadyStarted();
        if (cfg.charterHash != ds.charterHash || keccak256(bytes(cfg.timeZone)) != keccak256(bytes(ds.timeZone))) revert TandaPay.BadAmount();
        if (cfg.initialCR == 0 || cfg.secretary == address(0) || cfg.advocate == address(0)) revert TandaPay.BadAmount();
        if (cfg.members.length < 12) revert TandaPay.InvalidSubgroupSize();
        if (cfg.members.length > MAX_MEMBERS_LIMIT) revert TandaPay.CommunityFull();
        if (cfg.subgroups.length < 3 || cfg.subgroups.length > MAX_SUBGROUPS_LIMIT) revert TandaPay.InvalidSubgroupSize();
        if (cfg.successors.length < 2 || cfg.successors.length > cfg.members.length || cfg.calendar.length < 2 || cfg.calendar.length > 24) revert TandaPay.BadBootstrap();
        TandaPayCalendarLib._validateTimeZoneRuleImpl(cfg.timeZoneRule);
        TandaPayCalendarLib._storeTimeZoneRuleImpl(ds, cfg.timeZoneRule);
        for (uint256 i; i < cfg.calendar.length; ++i) {
            TandaPay.MonthConfig calldata c = cfg.calendar[i];
            if (c.month == 0 || c.month > 12 || _monthIndexImpl(c.year, c.month) != cfg.initialMonthIndex + i) revert TandaPay.BadCalendar();
            TandaPay.MonthConfig memory expected = TandaPayCalendarLib._calendarMonthImpl(ds, c.year, c.month);
            if (!TandaPayCalendarLib._sameMonthImpl(c, expected)) revert TandaPay.BadCalendar();
        }
        for (uint256 i; i < cfg.subgroups.length; ++i) {
            TandaPay.SubgroupConfig calldata group = cfg.subgroups[i];
            if (group.leaderMemberId == 0 || group.leaderMemberId > cfg.members.length || group.metadataHash == 0) revert TandaPay.BadAmount();
        }
        uint256[] memory counts = new uint256[](cfg.subgroups.length + 1);
        bool secretaryFound; bool advocateFound;
        for (uint256 i; i < cfg.members.length; ++i) {
            TandaPay.MemberConfig calldata member = cfg.members[i];
            if (member.key == address(0) || member.joiningPledgeHash == 0) revert TandaPay.BadAddress();
            if (member.subgroupId == 0 || member.subgroupId > cfg.subgroups.length) revert TandaPay.NotMember();
            ++counts[member.subgroupId];
            if (member.key == cfg.secretary) secretaryFound = true;
            if (member.key == cfg.advocate) advocateFound = true;
        }
        if (!secretaryFound || !advocateFound) revert TandaPay.NotMember();
        for (uint256 i = 1; i <= cfg.subgroups.length; ++i) if (counts[i] < 4 || counts[i] > 7) revert TandaPay.InvalidSubgroupSize();
        uint256 seenSuccessors;
        for (uint256 i; i < cfg.successors.length; ++i) {
            uint256 id = cfg.successors[i];
            if (id == 0 || id > cfg.members.length) revert TandaPay.NotMember();
            uint256 bit = uint256(1) << (id - 1);
            if ((seenSuccessors & bit) != 0) revert TandaPay.BadAmount();
            seenSuccessors |= bit;
        }
    }
    function beginBootstrap(TandaPay.Data storage ds, TandaPay.InitializeConfig calldata cfg, bytes32 expectedDigest) external {
        _validateBootstrapConfigImpl(ds, cfg);
        bytes32 digest = _computeBootstrapDigestImpl(ds, cfg);
        if (digest == bytes32(0) || digest != expectedDigest) revert TandaPay.WrongBootstrapDigest();
        (uint256 calendarPages, uint256 subgroupPages, uint256 founderPages, uint256 successorPages) = _bootstrapPageCounts(cfg);
        uint256 totalPages = calendarPages + subgroupPages + founderPages + successorPages;
        ds.bootstrapDigest = digest; ds.bootstrapPhase = TandaPay.BootstrapPhase.LOADING;
        ds.bootstrapCalendarPages = uint32(calendarPages); ds.bootstrapSubgroupPages = uint32(subgroupPages);
        ds.bootstrapFounderPages = uint32(founderPages); ds.bootstrapSuccessorPages = uint32(successorPages);
        ds.bootstrapTotalPages = uint32(totalPages);
        ds.bootstrapCalendarCount = uint32(cfg.calendar.length); ds.bootstrapSubgroupCount = uint32(cfg.subgroups.length);
        ds.bootstrapFounderCount = uint32(cfg.members.length); ds.bootstrapSuccessorCount = uint32(cfg.successors.length);
        ds.bootstrapInitialMonthIndex = cfg.initialMonthIndex; ds.bootstrapInitialCR = cfg.initialCR;
        ds.bootstrapSecretary = cfg.secretary; ds.bootstrapAdvocate = cfg.advocate;
        for (uint256 pageIndex; pageIndex < totalPages; ++pageIndex) {
            (uint8 section, uint32 first, uint32 count) = _bootstrapPageInfo(ds, pageIndex);
            ds._bootstrapPageHashes[pageIndex] = _bootstrapPageHash(digest, section, pageIndex, first, count, _bootstrapRecordsHash(cfg, section, first, count));
        }
        emit TandaPay.BootstrapCommitted(digest, uint32(cfg.members.length), uint32(cfg.subgroups.length), uint32(cfg.successors.length), uint32(cfg.calendar.length), uint32(totalPages));
    }
    function _applyBootstrapPageImpl(TandaPay.Data storage ds, TandaPay.BootstrapPage calldata page, uint8 section, uint32 first, uint32 count) internal {
        if (section == 0) {
            TandaPay.MonthConfig[] memory records = abi.decode(page.records, (TandaPay.MonthConfig[]));
            if (records.length != count) revert TandaPay.BadBootstrap();
            for (uint256 i; i < count; ++i) TandaPayCalendarLib._appendMonthImpl(ds, records[i]);
        } else if (section == 1) {
            TandaPay.SubgroupConfig[] memory records = abi.decode(page.records, (TandaPay.SubgroupConfig[]));
            if (records.length != count) revert TandaPay.BadBootstrap();
            for (uint256 i; i < count; ++i) {
                TandaPay.SubgroupConfig memory group = records[i];
                ds._subgroups[first + i + 1] = TandaPay.Subgroup(uint32(group.leaderMemberId), 0, group.metadataHash, true);
            }
        } else if (section == 2) {
            TandaPay.MemberConfig[] memory records = abi.decode(page.records, (TandaPay.MemberConfig[]));
            if (records.length != count) revert TandaPay.BadBootstrap();
            for (uint256 i; i < count; ++i) {
                TandaPay.MemberConfig memory member = records[i];
                uint256 memberId = first + i + 1;
                if (memberIdByKeyExists(ds, member.key)) revert TandaPay.BadAddress();
                ds.memberIdByKey[member.key] = memberId;
                ds._members[memberId] = TandaPay.Member(member.key, uint32(member.subgroupId), TandaPay.MemberStatus.ACTIVE, 0, 0, 0, 0, 0, 0, uint32(memberId), member.joiningPledgeHash, true, 0, 1);
                TandaPayLedgerLib._indexMemberSubgroupImpl(ds, memberId, member.subgroupId);
                emit TandaPay.JoiningPledgeRecorded(memberId, member.joiningPledgeHash, memberId);
            }
        } else {
            uint256[] memory records = abi.decode(page.records, (uint256[]));
            if (records.length != count) revert TandaPay.BadBootstrap();
            for (uint256 i; i < count; ++i) ds.successors.push(records[i]);
        }
    }
    function memberIdByKeyExists(TandaPay.Data storage ds, address key) internal view returns (bool) { return ds.memberIdByKey[key] != 0; }
    function applyBootstrapPages(TandaPay.Data storage ds, bytes32 digest, TandaPay.BootstrapPage[] calldata pages) external {
        if (ds.bootstrapPhase == TandaPay.BootstrapPhase.NONE || ds.bootstrapPhase == TandaPay.BootstrapPhase.ACTIVATED) revert TandaPay.BadBootstrap();
        if (digest != ds.bootstrapDigest) revert TandaPay.WrongBootstrapDigest();
        if (pages.length == 0 || pages.length > 4) revert TandaPay.BadBootstrap();
        for (uint256 i; i < pages.length; ++i) {
            TandaPay.BootstrapPage calldata page = pages[i];
            (uint8 section, uint32 first, uint32 count) = _bootstrapPageInfo(ds, page.globalPageIndex);
            if (page.section != section) revert TandaPay.BootstrapPageOrder();
            bytes32 pageHash = _bootstrapPageHash(digest, section, page.globalPageIndex, first, count, keccak256(page.records));
            if (pageHash != ds._bootstrapPageHashes[page.globalPageIndex]) revert TandaPay.BootstrapPageHash();
            if (page.globalPageIndex < ds.bootstrapNextPage) continue;
            if (page.globalPageIndex != ds.bootstrapNextPage) revert TandaPay.BootstrapPageOrder();
            _applyBootstrapPageImpl(ds, page, section, first, count);
            ds.bootstrapNextPage = page.globalPageIndex + 1;
            if (section == 0) ds.bootstrapCalendarMonthsLoaded += count;
            else if (section == 1) ds.bootstrapSubgroupsLoaded += count;
            else if (section == 2) ds.bootstrapFoundersLoaded += count;
            else ds.bootstrapSuccessorsLoaded += count;
            emit TandaPay.BootstrapPageApplied(digest, page.globalPageIndex, section, first, count);
        }
        if (ds.bootstrapNextPage == ds.bootstrapTotalPages) ds.bootstrapPhase = TandaPay.BootstrapPhase.READY;
    }
    function activateBootstrap(TandaPay.Data storage ds, bytes32 digest) external {
        if (ds.bootstrapPhase != TandaPay.BootstrapPhase.READY) revert TandaPay.BootstrapNotReady();
        if (digest != ds.bootstrapDigest) revert TandaPay.WrongBootstrapDigest();
        if (ds.bootstrapNextPage != ds.bootstrapTotalPages ||
            ds.bootstrapFoundersLoaded != ds.bootstrapFounderCount ||
            ds.bootstrapSubgroupsLoaded != ds.bootstrapSubgroupCount ||
            ds.bootstrapSuccessorsLoaded != ds.bootstrapSuccessorCount ||
            ds.bootstrapCalendarMonthsLoaded != ds.bootstrapCalendarCount ||
            ds._months.length != ds.bootstrapCalendarCount || ds.successors.length != ds.bootstrapSuccessorCount) revert TandaPay.BootstrapIncomplete();
        if (block.timestamp < ds._months[0].stage1Start || block.timestamp >= ds._months[0].end) revert TandaPay.BootstrapWindow();
        ds.memberCount = ds.bootstrapFounderCount; ds.subgroupCount = ds.bootstrapSubgroupCount;
        ds.secretary = ds.bootstrapSecretary; ds.advocate = ds.bootstrapAdvocate;
        ds.coverageRequirement = ds.bootstrapInitialCR; ds.membershipAtCRSet = ds.memberCount;
        TandaPayLedgerLib._recomputePremiumImpl(ds);
        uint256 initialId = ds.bootstrapInitialMonthIndex + 1;
        TandaPayLedgerLib._createPeriodImpl(ds, initialId, ds.bootstrapInitialMonthIndex, true);
        TandaPayLedgerLib._createPeriodImpl(ds, initialId + 1, ds.bootstrapInitialMonthIndex + 1, false);
        ds._periodIds.push(initialId); ds._periodIds.push(initialId + 1);
        ds.currentPeriodId = initialId; ds.nextPeriodId = initialId + 1;
        ds._periods[initialId].s1Closed = true;
        ds.baseState = TandaPay.BaseState.INITIALIZED; ds.bootstrapPhase = TandaPay.BootstrapPhase.ACTIVATED;
        ds.bootstrapActivatedAt = uint64(block.timestamp);
        TandaPayMaintenanceLib._syncThrough(ds, block.timestamp);
        emit TandaPay.BootstrapActivated(digest);
        TandaPayLedgerLib._emitInitializedImpl(ds, ds.successors, initialId, ds.bootstrapInitialCR);
    }
}
