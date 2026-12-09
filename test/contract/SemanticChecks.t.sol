// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay, TandaPayLifecycleLib, TandaPayClaimLib, TandaPaySettlementLib} from "../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../contracts/test/DaiTestToken.sol";

/// @dev Storage-seeded harness for the candidate's real delegatecall library
/// functions. It does not reimplement allocation, return, or cap arithmetic.
contract SemanticHarness {
    constructor(address token_, address deployer_) { TandaPay.Data storage ds = _ds(); ds.token = token_; ds.deployerAgent = deployer_; }
    function _ds() private pure returns (TandaPay.Data storage ds) { assembly { ds.slot := 0 } }
    function advance(uint256 maxSteps) external returns (bool, uint256) { return TandaPayLifecycleLib.advance(_ds(), maxSteps); }
    function accounting() external view returns (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) { return TandaPayLifecycleLib.accounting(_ds()); }
    function auditLedger() external view returns (bool ok, uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) { return TandaPayLifecycleLib.auditLedger(_ds()); }
    function _u5(uint256 a, uint256 b, uint256 c, uint256 d, uint256 e) private pure returns (uint256[] memory r) { r = new uint256[](5); r[0] = a; r[1] = b; r[2] = c; r[3] = d; r[4] = e; }
    function _g5(uint8 a, uint8 b, uint8 c, uint8 d, uint8 e) private pure returns (uint8[] memory r) { r = new uint8[](5); r[0] = a; r[1] = b; r[2] = c; r[3] = d; r[4] = e; }

    function seedCure(uint256[] calldata balances, uint8[] calldata groups, uint256 amount, uint256 preferred) external {
        TandaPay.Data storage ds = _ds();
        ds.baseState = TandaPay.BaseState.INITIALIZED;
        ds.memberCount = uint32(balances.length);
        for (uint256 i; i < balances.length; ++i) {
            uint256 id = i + 1;
            ds._members[id].savings = balances[i]; ds._members[id].subgroupId = groups[i]; ds._covered[1][id] = true;
            ds.totalSavings += balances[i];
        }
        ds._periods[1].id = 1; ds._periods[1].cr = amount;
        uint256 id = ds._shortfalls.length + 1;
        ds._shortfalls.push(TandaPay.Shortfall(1, amount, amount, 0, TandaPay.Cause.DEFECTOR, true));
        ds._escrowOpenShortfallResidual[1] = amount; ds._escrowShortfallHead[1] = id; ds._escrowShortfallTail[1] = id;
        ds._shortfallSubgroups[id] = preferred; ds.nextShortfallId = id + 1;
    }
    function seedCureTwoDefectors() external {
        TandaPay.Data storage ds = _ds();
        uint256[] memory balances = _u5(0, 0, 1, 2, 1);
        uint8[] memory groups = _g5(1, 1, 2, 2, 2);
        ds.baseState = TandaPay.BaseState.INITIALIZED; ds.memberCount = 5;
        for (uint256 i; i < balances.length; ++i) {
            uint256 id = i + 1; ds._members[id].savings = balances[i]; ds._members[id].subgroupId = groups[i]; ds._covered[1][id] = true; ds.totalSavings += balances[i];
        }
        ds._periods[1].id = 1; ds._periods[1].cr = 3; ds._periodIds.push(1); ds._activePeriodIds.push(1);
        ds._shortfalls.push(TandaPay.Shortfall(1, 1, 1, 0, TandaPay.Cause.DEFECTOR, true));
        ds._shortfalls.push(TandaPay.Shortfall(1, 2, 2, 0, TandaPay.Cause.DEFECTOR, true));
        ds._shortfallNext[1] = 2; ds._shortfallPrev[2] = 1; ds._escrowShortfallHead[1] = 1; ds._escrowShortfallTail[1] = 2;
        ds._shortfallSubgroups[1] = 1; ds._shortfallSubgroups[2] = 2;
        ds._escrowOpenShortfallResidual[1] = 3; ds.nextShortfallId = 3;
        DaiTestToken(ds.token).mint(address(this), 4); ds.totalInflows = 4;
    }
    function cure(uint256 shortfallId) external { TandaPaySettlementLib._cureEscrow(_ds(), 1, uint64(shortfallId)); }
    function startCureJob() external { TandaPaySettlementLib._startCureJob(_ds(), uint8(TandaPay.JobKind.NONE), 0, 0, 1, 0); }
    function processCureStep() external { TandaPaySettlementLib._processCureJob(_ds()); }
    function cureJobActive() external view returns (bool) { return _ds()._maintenanceJob.active; }
    function cureNext(uint256 amount) external {
        TandaPay.Data storage ds = _ds(); ds._periods[2].id = 2; ds._periods[2].cr = amount;
        uint256 id = ds._shortfalls.length + 1;
        ds._shortfalls.push(TandaPay.Shortfall(2, amount, amount, 0, TandaPay.Cause.DEFECTOR, true));
        ds._escrowOpenShortfallResidual[2] = amount; ds._escrowShortfallHead[2] = id; ds._escrowShortfallTail[2] = id;
        for (uint256 memberId = 1; memberId <= ds.memberCount; ++memberId) ds._covered[2][memberId] = true;
        TandaPaySettlementLib._cureEscrow(ds, 2, uint64(id));
    }
    function savings(uint256 id) external view returns (uint256) { return _ds()._members[id].savings; }
    function residual(uint256 id) external view returns (uint256) { return _ds()._shortfalls[id - 1].residual; }
    function periodBalance(uint256 id) external view returns (uint256) { return _ds()._periods[id].balance; }

    function seedReturn(uint256 total, uint256 count, bool terminal) external {
        TandaPay.Data storage ds = _ds();
        ds.baseState = terminal ? TandaPay.BaseState.TERMINATED : TandaPay.BaseState.INITIALIZED;
        ds.memberCount = uint32(count); ds.currentPeriodId = 2; ds.nextPeriodId = 3; ds.lastMonthPeriodId = 1;
        ds._periodIds.push(1); ds._periodIds.push(2); ds._periods[1].id = 1; ds._periods[2].id = 2;
        ds._periods[1].monthIndex = 1; ds._monthById[4].stage3End = 1; // C(k+3) fixture month is provisioned.
        for (uint256 id = 1; id <= count; ++id) { ds._members[id].status = TandaPay.MemberStatus.ACTIVE; ds._contributions[1][id].base = 1; }
        TandaPay.MaintenanceJob storage j = ds._maintenanceJob;
        j.kind = TandaPay.JobKind.NO_CLAIM_RETURN; j.phase = 1; j.periodId = 1; j.cursor = 1; j.secondaryCursor = 1;
        j.total = count; j.share = total / count; j.residue = total % count; j.mask = (1 << count) - 1; j.remaining = 1; j.active = true;
        ds.totalPendingReturns = total; DaiTestToken(ds.token).mint(address(this), total); ds.totalInflows = total;
    }
    function terminalCredit(uint256 id) external view returns (uint256) { return _ds()._terminalMemberCredit[id]; }
    function aggregateRefund(uint256 id) external view returns (uint256) { return _ds()._memberAggregateRefundTotal[id]; }
    function refundAmount(uint256 id) external view returns (uint256) { return _ds()._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE]; }
    function pendingReturns() external view returns (uint256) { return _ds().totalPendingReturns; }

    function seedTerminalReserve() external {
        TandaPay.Data storage ds = _ds(); ds.baseState = TandaPay.BaseState.TERMINATED; ds.memberCount = 70;
        ds._periodIds.push(1); ds._activePeriodIds.push(1); ds._periods[1].id = 1; ds._periods[1].cr = 100; ds._periods[1].balance = 50;
        ds._periods[1].totalClaimantAwards = 100; ds._periods[1].finalizedWeight = 100; ds._whitelistedClaimIdsByPeriod[1].push(1);
        ds._periodClaimantIds[1].push(2); ds._periodClaimantIds[1].push(7); ds._periodClaimantIds[1].push(70);
        ds._periodClaimantCaps[1][2] = 34; ds._periodClaimantCaps[1][7] = 33; ds._periodClaimantCaps[1][70] = 33;
        ds.totalUnallocated = 50; DaiTestToken(ds.token).mint(address(this), 50); ds.totalInflows = 50;
        ds._maintenanceJob.kind = TandaPay.JobKind.TERMINATION; ds._maintenanceJob.periodId = 1; ds._maintenanceJob.cursor = 0; ds._maintenanceJob.active = true;
    }
    function processTerminationPage() external { TandaPayLifecycleLib._processTerminationJob(_ds()); }
    function terminalAward(uint256 id) external view returns (uint256) { return _ds()._terminalClaimantAward[1][id]; }
    function terminalProtected() external view returns (uint256) { return _ds()._periods[1].terminalProtected; }
}

contract SemanticChecksTest is BaseTest {
    function _newHarness() private returns (SemanticHarness) { _deploy(); return new SemanticHarness(address(token), deployer); }
    function _cureHarness(uint256[] memory balances, uint8[] memory groups, uint256 amount, uint256 preferred) private returns (SemanticHarness h) {
        h = _newHarness(); h.seedCure(balances, groups, amount, preferred);
    }
    function testAllDefectorSubgroupTiersPrecedeOnePooledRemainder() public {
        SemanticHarness h = _newHarness(); h.seedCureTwoDefectors(); h.startCureJob();
        for (uint256 step; step < 16 && h.cureJobActive(); ++step) h.processCureStep();
        _check(!h.cureJobActive(), "ACC-07 cure job must finish");
        _eq(h.savings(1), 0, "empty first subgroup unchanged"); _eq(h.savings(2), 0, "empty first subgroup unchanged");
        _eq(h.savings(3), 0, "second subgroup tier debits first"); _eq(h.savings(4), 0, "pooled remainder debits remaining second-subgroup member");
        _eq(h.savings(5), 1, "pooled rounding leaves this member's unit untouched");
        _eq(h.residual(1), 0, "first defector residual cured"); _eq(h.residual(2), 0, "second defector residual cured");
        _eq(h.periodBalance(1), 3, "exact three-unit cure");
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = h.accounting();
        _eq(b, u + s + q + l + x, "ACC-07 balance conservation"); _eq(f, o + b, "ACC-07 flow conservation");
        (bool ok,,,,,,,,) = h.auditLedger(); _check(ok, "ACC-07 ledger invariant");
    }
    function testReferenceVectorUpwardRounding() public {
        SemanticHarness h = _cureHarness(_u(10, 10, 10), _g(1, 1, 1), 5, 0); h.cure(1);
        _eq(h.savings(1), 8, "lowest ID gets ceil share"); _eq(h.savings(2), 8, "second ID gets ceil share"); _eq(h.savings(3), 9, "residual ID gets floor share"); _eq(h.residual(1), 0, "fully funded");
    }
    function testReferenceVectorLowSavingsCapExhaustion() public {
        SemanticHarness h = _cureHarness(_u(3, 4), _g(1, 1), 10, 0); h.cure(1);
        _eq(h.savings(1), 0, "first actual savings cap"); _eq(h.savings(2), 0, "second actual savings cap"); _eq(h.residual(1), 3, "unfundable residual remains exact"); _eq(h.periodBalance(1), 7, "residual becomes escrow need");
    }
    function testReferenceVectorOneUnitThreshold() public {
        SemanticHarness h = _cureHarness(_u(2, 2, 2), _g(1, 1, 1), 1, 0); h.cure(1);
        _eq(h.savings(1), 1, "one unit to lowest ID only"); _eq(h.savings(2), 2, "no second debit"); _eq(h.savings(3), 2, "no third debit");
    }
    function testReferenceVectorDefectorOldSubgroupTier() public {
        SemanticHarness h = _cureHarness(_u(10, 10, 10), _g(1, 2, 2), 5, 1); h.cure(1);
        _eq(h.savings(1), 5, "old subgroup tier funds first"); _eq(h.savings(2), 10, "pool untouched"); _eq(h.savings(3), 10, "pool untouched");
    }
    function testReferenceVectorDefectorPooledRemainder() public {
        SemanticHarness h = _cureHarness(_u(10, 10, 10), _g(1, 2, 2), 15, 1); h.cure(1);
        _eq(h.savings(1), 0, "old subgroup exhausted"); _eq(h.savings(2), 7, "pooled ceil share"); _eq(h.savings(3), 8, "pooled floor share");
    }
    function testReferenceVectorTierCapThenPooledRemainder() public {
        SemanticHarness h = _cureHarness(_u(2, 10, 10), _g(1, 2, 2), 5, 1); h.cure(1);
        _eq(h.savings(1), 0, "tier capped by actual savings"); _eq(h.savings(2), 8, "only residual pooled"); _eq(h.savings(3), 9, "rounding excess not double counted"); _eq(h.residual(1), 0, "all five units funded once");
    }
    function testReferenceVectorAllSavingsExhausted() public {
        SemanticHarness h = _cureHarness(_u(1, 2, 3), _g(1, 2, 2), 40, 1); h.cure(1);
        _eq(h.savings(1), 0, "tier exhausted"); _eq(h.savings(2), 0, "pool member two exhausted"); _eq(h.savings(3), 0, "pool member three exhausted"); _eq(h.residual(1), 34, "all uncovered units remain residual"); _eq(h.periodBalance(1), 6, "escrow receives only funded units");
    }
    function testBothPrimaryEscrowsAtExactSavingsBoundary() public {
        SemanticHarness h = _cureHarness(_u(1, 4, 1), _g(1, 1, 1), 2, 0); h.cure(1);
        _eq(h.savings(1), 0, "first primary debits one"); _eq(h.savings(2), 3, "first primary debits one"); _eq(h.savings(3), 1, "first primary does not round up third");
        h.cureNext(4); _eq(h.residual(2), 0, "second primary is not starved by rounding"); _eq(h.savings(1) + h.savings(2) + h.savings(3), 0, "both exact needs consume six units");
    }
    function testLiveReturnResidueMovesOnceToNextPrimary() public {
        SemanticHarness h = _newHarness(); h.seedReturn(100, 3, false); h.advance(1);
        _eq(h.refundAmount(1), 33, "first live share"); _eq(h.refundAmount(2), 33, "second live share"); _eq(h.refundAmount(3), 33, "third live share");
        _eq(h.aggregateRefund(1), 0, "new returns are source records, not aggregate credit");
        _eq(h.periodBalance(2), 1, "live residue belongs to next primary"); _eq(h.pendingReturns(), 0, "in-transit liability cleared");
        (bool ok,,,,,,,,) = h.auditLedger(); _check(ok, "live return ledger invariant");
    }
    function testTerminalReturnResidueGoesToLowestEligibleIDs() public {
        SemanticHarness h = _newHarness(); h.seedReturn(2, 3, true); h.advance(1);
        _eq(h.terminalCredit(1), 1, "lowest eligible ID gets one"); _eq(h.terminalCredit(2), 1, "second eligible ID gets one"); _eq(h.terminalCredit(3), 0, "no third unit");
        _eq(h.pendingReturns(), 0, "terminal residue liability cleared"); (bool ok,,,,,,,,) = h.auditLedger(); _check(ok, "terminal return ledger invariant");
    }

    function _u(uint256 a) private pure returns (uint256[] memory r) { r = new uint256[](1); r[0] = a; }
    function _u(uint256 a, uint256 b) private pure returns (uint256[] memory r) { r = new uint256[](2); r[0] = a; r[1] = b; }
    function _u(uint256 a, uint256 b, uint256 c) private pure returns (uint256[] memory r) { r = new uint256[](3); r[0] = a; r[1] = b; r[2] = c; }
    function _g(uint8 a) private pure returns (uint8[] memory r) { r = new uint8[](1); r[0] = a; }
    function _g(uint8 a, uint8 b) private pure returns (uint8[] memory r) { r = new uint8[](2); r[0] = a; r[1] = b; }
    function _g(uint8 a, uint8 b, uint8 c) private pure returns (uint8[] memory r) { r = new uint8[](3); r[0] = a; r[1] = b; r[2] = c; }

    function testReferenceVectorTerminalCappedReserve() public {
        SemanticHarness h = _newHarness(); h.seedTerminalReserve(); h.processTerminationPage();
        _eq(h.terminalProtected(), 50, "only prescribed capped reserve protected"); _eq(h.terminalAward(2), 18, "lowest cap receives proportional residue");
        _eq(h.terminalAward(7), 16, "second terminal reserve"); _eq(h.terminalAward(70), 16, "third terminal reserve"); _eq(h.periodBalance(1), 0, "all available capped reserve is protected");
        (bool ok,,,,,,,,) = h.auditLedger(); _check(ok, "terminal reserve ledger invariant");
    }

    function testClaimantIDsAreStoredSorted() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        address[] memory co = new address[](2); co[0] = people[2]; co[1] = people[1];
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), co, keccak256("e-order"), 1, keccak256("f-order"), 3));
        TandaPay.Claim memory claim = tp.claimInfo(1);
        _eq(claim.claimants[0], 1, "filer is lowest ID"); _eq(claim.claimants[1], 2, "co-claimants must be sorted"); _eq(claim.claimants[2], 3, "highest co-claimant last");
    }

    function testClaimantCapDedupAndPullCounters() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        address[] memory co = new address[](2); co[0] = people[2]; co[1] = people[1];
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), co, keccak256("e"), 1, keccak256("f"), 3));
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 4);
        uint256 nonce = tp.memberInfo(1).nonce;
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimNotEligible.selector));
        tp.whitelistClaim(1, 1, keccak256("again"), keccak256("r2"), keccak256("w2"), keccak256("l2"), nonce + 1, uint64(2_000_000_000));
        _eq(tp.memberInfo(1).nonce, nonce, "repeat freeze does not consume nonce");
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 3 days); _drain();
        TandaPay.Claim memory claim = tp.claimInfo(1);
        _eq(claim.claimants.length, 3, "three unique claimants retained");
        _eq(claim.awards[0], 400, "claimant share"); _eq(claim.awards[1], 400, "claimant share"); _eq(claim.awards[2], 400, "claimant share");
        _eq(tp.periodInfo(PID_APRIL).totalClaimantAwards, 1200, "caps conserve CR once");
        (uint256 beforeAward, uint256 beforePaid) = tp.claimantAward(PID_APRIL, 1);
        uint256 beforeBalance = token.balanceOf(people[0]); vm.prank(people[0]); tp.claimPayout(PID_APRIL);
        (uint256 afterAward, uint256 afterPaid) = tp.claimantAward(PID_APRIL, 1);
        _eq(beforeAward, afterAward, "award cap immutable"); _eq(beforePaid, 0, "initially unpaid"); _eq(afterPaid, 400, "paid counter increments once");
        _eq(token.balanceOf(people[0]) - beforeBalance, 400, "claimant-only pull amount");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector)); tp.claimPayout(PID_APRIL);
        _assertAccounting();
        _eq(tp.periodInfo(PID_APRIL).claimantCount, 3, "claimant cap counted once");
    }

    function testPremiumCountersAndWindowSnapshotRemainStable() public {
        _initAndPay(); vm.warp(APR_START - 2 days); _pay(0, PID_APRIL, 2);
        TandaPay.Period memory afterFirst = tp.periodInfo(PID_APRIL);
        _eq(afterFirst.paidCount, 1, "first payment increments once"); _eq(afterFirst.baseSum, afterFirst.basePremium, "base sum exact");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.AlreadyPaid.selector)); tp.payPremium(PID_APRIL, afterFirst.basePremium, 3, false);
        TandaPay.Period memory afterRepeat = tp.periodInfo(PID_APRIL);
        _eq(afterRepeat.paidCount, 1, "repeat leaves paid counter unchanged"); _eq(afterRepeat.baseSum, afterFirst.baseSum, "repeat leaves base sum unchanged");
        for (uint256 i = 1; i < 12; ++i) _pay(i, PID_APRIL, 2);
        vm.warp(APR_START); _drain();
        _eq(tp.periodInfo(PID_APRIL).paidCount, 12, "twelve unique payers"); _eq(tp.periodInfo(PID_APRIL).baseSum, 1200, "base sum conserved");
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, 3);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        vm.prank(people[11]); tp.quit(PID_MAY, 4);
        vm.warp(JUNE_START - 2 days); _drain();
        uint256 openedBase = tp.periodInfo(PID_JUNE).basePremium;
        _eq(openedBase, 110, "eleven-member snapshot rounds up"); _eq(tp.periodInfo(PID_JUNE).eligibleAtOpen, 11, "effective exit excluded");
        for (uint256 i = 1; i < 11; ++i) _eq(_quote(i, PID_JUNE), openedBase, "all opened-period quotes use the snapshot");
        _assertAccounting();
    }
}

