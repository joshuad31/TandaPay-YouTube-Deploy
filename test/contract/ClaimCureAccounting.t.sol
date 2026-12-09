// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {DaiTestToken} from "../../contracts/test/DaiTestToken.sol";
import {TandaPay, TandaPayClaimLib, TandaPaySettlementLib, TandaPayLifecycleLib} from "../../contracts/TandaPay.sol";

/// Real linked-library edge fixture with actual token backing and an open shortfall.
contract IncompleteClaimHarness {
    function _ds() private pure returns (TandaPay.Data storage ds) { assembly { ds.slot := 0 } }
    function seed(address token_, uint256 now_, address claimant_, address secretary_) external {
        TandaPay.Data storage ds = _ds(); ds.token = token_; ds.baseState = TandaPay.BaseState.DEFAULT;
        ds.overlay = TandaPay.Overlay.CLAIM_HALT; ds.memberCount = 2; ds.subgroupCount = 1; ds.secretary = secretary_;
        ds.currentPeriodId = 2; ds.nextPeriodId = 3; ds.lastMonthPeriodId = 1; ds.lastSyncedAt = now_;
        ds.claimHaltDeadline = uint64(now_ + 3 days); ds.nextShortfallId = 2;
        ds._periodIds.push(1); ds._activePeriodIds.push(1); ds._activePeriodIndex[1] = 1;
        ds._periods[1] = TandaPay.Period({id:1,monthIndex:1,cr:100,balance:0,validN:0,validSubgroups:1,savingsOnly:false,s1Closed:true,s3Closed:true,settled:false,whitelistFrozen:true,claimSettled:false,coveredN:1,defectorCount:0,recoveryReset:false,claimReserved:0,paidCount:1,baseSum:60,finalizedWeight:60,eligibleAtOpen:1,basePremium:60,baseSnapshotSet:true,claimantCount:1,totalClaimantAwards:100,terminalProtected:0});
        ds._periods[2].id = 2; ds._periods[2].monthIndex = 2; ds._periods[2].s1Closed = true;
        ds._monthById[1].start = 1; ds._monthById[1].stage3End = 1;
        ds._monthById[2].start = uint64(now_ - 1); ds._monthById[3].start = uint64(now_ + 30 days);
        ds._members[1].key = claimant_; ds.memberIdByKey[claimant_] = 1; ds._members[1].status = TandaPay.MemberStatus.ACTIVE;
        ds._members[2].key = secretary_; ds.memberIdByKey[secretary_] = 2; ds._members[2].status = TandaPay.MemberStatus.ACTIVE;
        ds._contributions[1][1].paid = true; ds._contributions[1][1].finalized = true; ds._contributions[1][1].finalizedReserve = 60;
        ds._claims[1].status = TandaPay.ClaimStatus.WHITELISTED; ds._claims[1].fundingPeriodId = 1; ds._claims[1].claimants.push(1); ds._claims[1].awards.push(100);
        ds._whitelistedClaimIdsByPeriod[1].push(1); ds._periodClaimantIds[1].push(1); ds._periodClaimantCaps[1][1] = 100;
        ds._liveClaimantEntitlement[1][1] = 100; ds._memberLiveClaimTotal[1] = 100; ds._periodClaimLiabilities[1] = 60; ds.totalClaimLiabilities = 60;
        ds._shortfalls.push(TandaPay.Shortfall(1,40,40,uint64(now_ + 3 days),TandaPay.Cause.DEFECTOR,true));
        ds._escrowShortfallHead[1] = 1; ds._escrowShortfallTail[1] = 1; ds._escrowOpenShortfallResidual[1] = 40;
        ds.totalUnallocated = 0; ds.totalInflows = 60;
        DaiTestToken(token_).mint(address(this), 60);
    }
    function payout() external { TandaPaySettlementLib.claimPayout(_ds(), 1); }
    function inject() external { TandaPayClaimLib.injectShortfall(_ds(), 1, 40, 1); }
    function audit() external view returns (bool) { (bool ok,,,,,,,,) = TandaPayLifecycleLib.auditLedger(_ds()); return ok; }
    function state() external view returns (uint256 balance, uint256 liability, uint256 reserved, uint256 paid) {
        TandaPay.Data storage ds = _ds(); return (ds._periods[1].balance, ds._periodClaimLiabilities[1], ds._periods[1].claimReserved, ds._claimAwardPaid[1][1]);
    }
}

/// Public-protocol acceptance fixture: 44 members, 40 DAI base, 1,760 DAI CR.
contract ClaimCureAccountingTest is BaseTest {
    event log_named_uint(string name, uint256 value);
    uint256 internal constant DAI = 10 ** 18;
    uint256 internal constant MEMBERS = 44;
    uint256 internal constant BASE = 40 * DAI;
    uint256 internal constant CR = 1_760 * DAI;
    address internal constant OUTSIDER = address(0xBAD);

    function _key(uint256 id) internal pure returns (address) { return address(uint160(0x1000 + id - 1)); }
    function _sizes() internal pure returns (uint256[9] memory s) { s = [uint256(4),4,4,4,5,5,5,6,7]; }

    function _init44() internal { _init44WithCR(CR); }

    function _init44WithCR(uint256 cr) internal { _init44WithCRAndPaid(cr, MEMBERS); }

    function _init44WithCRAndPaid(uint256 cr, uint256 paidApril) internal {
        _deploy();
        uint256[9] memory sizes = _sizes();
        TandaPay.MemberConfig[] memory roster = new TandaPay.MemberConfig[](MEMBERS);
        TandaPay.SubgroupConfig[] memory groups = new TandaPay.SubgroupConfig[](9);
        uint256 id = 1;
        for (uint256 g; g < 9; ++g) {
            groups[g] = TandaPay.SubgroupConfig(id, keccak256(abi.encode("claim-cure-group", g)));
            for (uint256 j; j < sizes[g]; ++j) {
                roster[id - 1] = TandaPay.MemberConfig(_key(id), g + 1, keccak256(abi.encode("claim-cure-pledge", id)));
                token.mint(_key(id), 1_000_000 * DAI);
                ++id;
            }
        }
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(cr, "UTC", successors, roster, groups, _calendarN(12), MARCH);
        uint256 expectedBase = (cr + MEMBERS - 1) / MEMBERS;
        uint256 expectedSavings = (expectedBase * 6 + 4) / 5;
        uint256 expectedInit = (expectedBase * 11 + 9) / 10;
        _eq(tp.originalPremium(), expectedBase, "formula base premium");
        _eq(tp.savingsTarget(), expectedSavings, "formula savings target");
        _eq(tp.firstInitPayment(), expectedInit, "formula initialization gross");
        _eq(tp.memberCount(), 44, "44 members");
        _eq(tp.subgroupCount(), 9, "nine subgroups");
        for (uint256 memberId = 1; memberId <= MEMBERS; ++memberId) {
            (,,uint256 required,) = tp.premiumQuote(memberId, PID_MARCH);
            _eq(required, expectedInit, "actual initialization gross");
            _payId(memberId, PID_MARCH);
        }
        vm.warp(APR_START - 2 days);
        (uint256 base, uint256 topUp, uint256 required,) = tp.premiumQuote(1, PID_APRIL);
        _eq(base, expectedBase, "formula ordinary base");
        _eq(topUp, expectedSavings - expectedInit, "formula savings top-up");
        _eq(required, expectedBase + expectedSavings - expectedInit, "actual first ordinary gross");
        for (uint256 memberId = 1; memberId <= paidApril; ++memberId) _payId(memberId, PID_APRIL);
        _eq(tp.periodInfo(PID_APRIL).balance, paidApril * expectedBase, "ceiling-premium April escrow");
        vm.warp(APR_START); _drain();
    }

    function _payId(uint256 memberId, uint256 periodId) internal {
        (,,uint256 amount,) = tp.premiumQuote(memberId, periodId);
        _approve(_key(memberId), amount);
        uint256 nonce = tp.memberInfo(memberId).nonce + 1;
        vm.prank(_key(memberId)); tp.payPremium(periodId, amount, nonce, false);
    }

    function _fileAndWhitelist(uint256[] memory claimants, bytes32 tag) internal returns (uint256 claimId) {
        vm.warp(APR_START + 1 days);
        return _fileAndWhitelistAt(claimants, tag, uint64(block.timestamp));
    }

    function _fileAndWhitelistAt(uint256[] memory claimants, bytes32 tag, uint64 at) internal returns (uint256 claimId) {
        claimId = tp.nextClaimId();
        address[] memory co = new address[](claimants.length - 1);
        for (uint256 i = 1; i < claimants.length; ++i) co[i - 1] = _key(claimants[i]);
        uint256 filingNonce = tp.memberInfo(claimants[0]).nonce + 1;
        vm.prank(_key(claimants[0]));
        tp.fileClaimCommitment(_claimInput(PID_APRIL, at, co, keccak256(abi.encode(tag, "evidence")), 1, keccak256(abi.encode(tag, "filing")), filingNonce));
        for (uint256 i; i < claimants.length; ++i) _check(tp.isCovered(PID_APRIL, claimants[i]), "claimant covered");
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(claimId);
        uint256 whitelistNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(_key(1));
        tp.whitelistClaim(claimId, metadata.currentVersion, metadata.currentEvidenceHash, keccak256(abi.encode(tag, "review")), keccak256(abi.encode(tag, "writeup")), keccak256(abi.encode(tag, "leader")), whitelistNonce, uint64(2_000_000_000));
    }
    function _defect(uint256 memberId, uint256 claimId) internal returns (uint256 paid) {
        uint256 expected = tp.memberInfo(memberId).savings + tp.contribution(PID_APRIL, memberId).base + tp.contribution(PID_MAY, memberId).base + tp.availableRefund(memberId);
        uint256 beforeBalance = token.balanceOf(_key(memberId));
        uint256[] memory ids = new uint256[](1); ids[0] = claimId;
        uint256 nonce = tp.memberInfo(memberId).nonce + 1;
        vm.prank(_key(memberId)); tp.defect(PID_APRIL, ids, nonce);
        paid = token.balanceOf(_key(memberId)) - beforeBalance;
        _eq(paid, expected, "defector receives all and only own eligible funds");
        _eq(tp.availableRefund(memberId), 0, "defector credit cleared");
    }

    function _claimRefundTotal(uint256 periodId) internal view returns (uint256 total) {
        for (uint256 id = 1; id <= tp.refundCount(); ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            if (r.sourcePeriodId == periodId && uint256(r.status) <= uint256(TandaPay.RefundStatus.AVAILABLE)) total += r.amount;
        }
    }

    function _finalizedBases() internal view returns (uint256 total) {
        for (uint256 id = 1; id <= MEMBERS; ++id) total += tp.contribution(PID_APRIL, id).finalizedReserve;
    }

    function test44MemberCombinedDefectionSavingsCureThenLiveClaimantCollection() public {
        _init44();
        uint256[] memory claimants = new uint256[](1); claimants[0] = 1;
        uint256 claimId = _fileAndWhitelist(claimants, "primary");
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 id = 1; id <= MEMBERS; ++id) _payId(id, PID_MAY);
        _eq(tp.periodInfo(PID_MAY).balance, CR, "next period separately funded");
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256 defectorPaid = _defect(18, claimId);
        _eq(defectorPaid, 128 * DAI, "40 claim base + 40 next base + 48 savings");
        _eq(uint256(tp.memberInfo(18).status), uint256(TandaPay.MemberStatus.DEFECTOR), "member 18 defected");
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "community remains live");
        vm.warp(MAY_START + 3 days); _drain();
        _eq(_finalizedBases(), 1_720 * DAI, "43 nondefector finalized bases");
        _eq(tp.shortfallInfo(1).amount, BASE, "40 DAI claim defector shortfall");
        _eq(tp.shortfallInfo(1).residual, 0, "claim shortfall cured");
        _check(tp.periodInfo(PID_APRIL).claimSettled, "claim settled while live");
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "still live after cure");
        _eq(tp.periodInfo(PID_APRIL).claimReserved, BASE, "exact cure reserved once");
        _eq(tp.periodInfo(PID_APRIL).balance, 0, "no claim-period balance left to refund");
        _eq(tp.periodInfo(PID_MAY).balance, CR, "next-period escrow remains separately funded");
        (,,, uint256 refundLiabilities, uint256 claimLiabilities,,,) = tp.accounting();
        _eq(refundLiabilities, 0, "no claim-cure refund classification");
        _eq(claimLiabilities, CR, "1,720 finalized bases + 40 cure are claimant liabilities");
        _eq(_claimRefundTotal(PID_APRIL), 0, "no April refund record from cure");
        tp.closeStage3(PID_APRIL); tp.advance(0);
        _eq(tp.periodInfo(PID_APRIL).claimReserved, BASE, "repeated close/advance cannot reserve twice");
        (,,, refundLiabilities, claimLiabilities,,,) = tp.accounting();
        _eq(claimLiabilities, CR, "repeated maintenance preserves liability"); _eq(refundLiabilities, 0, "repeated maintenance preserves refund classification");

        (uint256 award, uint256 paidBefore) = tp.claimantAward(PID_APRIL, 1);
        _eq(award, CR, "frozen full award"); _eq(paidBefore, 0, "award unpaid");
        uint256 claimantBefore = token.balanceOf(_key(1));
        vm.prank(_key(1)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(_key(1)) - claimantBefore, CR, "full live claimant wallet payout");
        (award, paidBefore) = tp.claimantAward(PID_APRIL, 1);
        _eq(paidBefore, award, "award fully paid");
        (,,, refundLiabilities, claimLiabilities,,,) = tp.accounting();
        _eq(claimLiabilities, 0, "fully paid period liability reaches zero");
        _eq(refundLiabilities, 0, "claim cure never becomes refund credit");
        _eq(_claimRefundTotal(PID_APRIL), 0, "no April refund record from cure");
        _assertAccounting();

        vm.prank(_key(2)); vm.expectRevert(abi.encodeWithSelector(TandaPay.WrongClaimant.selector)); tp.claimPayout(PID_APRIL);
        vm.prank(_key(1)); vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector)); tp.claimPayout(PID_APRIL);
        vm.prank(OUTSIDER); tp.sweepRefunds();
        _assertAccounting();

        // Onward premium progress uses the next period's own funds/accounting.
        vm.warp(JUNE_START - 2 days); _drain();
        _payId(1, PID_JUNE);
        _check(tp.contribution(PID_JUNE, 1).paid, "onward premium payment succeeds");
        _assertAccounting();
    }
    function _payMay() internal {
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 id = 1; id <= MEMBERS; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain();
    }

    function _closeApril() internal { vm.warp(MAY_START + 3 days); _drain(); }

    function _assertLiveFundedClaim(uint256 expectedReserve) internal view {
        _check(tp.periodInfo(PID_APRIL).claimSettled, "claim settled");
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "community live");
        _eq(tp.periodInfo(PID_APRIL).claimReserved, expectedReserve, "funded gap reserved once");
        _eq(tp.periodInfo(PID_APRIL).balance, 0, "claim balance fully classified");
        _eq(tp.periodInfo(PID_MAY).balance, CR, "next period separately funded");
        (,,, uint256 refunds, uint256 liabilities,,,) = tp.accounting();
        _eq(refunds, 0, "no claim-cure refunds"); _eq(liabilities, CR, "full unpaid claimant liability");
        _eq(_claimRefundTotal(PID_APRIL), 0, "no April cure refund records");
        _assertAccounting();
    }

    function test44MemberTwoDefectorsCure80DaiAndCollect() public {
        _init44(); uint256[] memory claimants = new uint256[](1); claimants[0] = 1;
        uint256 claimId = _fileAndWhitelist(claimants, "two-defectors"); _payMay(); vm.warp(MAY_START + 1 days);
        _eq(_defect(18, claimId), 128 * DAI, "first defector own funds");
        _eq(_defect(23, claimId), 128 * DAI, "second defector own funds");
        _closeApril();
        _eq(_finalizedBases(), 1_680 * DAI, "42 nondefector finalized bases");
        _eq(tp.shortfallInfo(1).amount, BASE, "first 40 DAI claim gap");
        _eq(tp.shortfallInfo(2).amount, BASE, "second 40 DAI claim gap");
        _eq(tp.shortfallInfo(1).residual + tp.shortfallInfo(2).residual, 0, "80 DAI claim gap cured");
        _assertLiveFundedClaim(80 * DAI);
        uint256 beforeBalance = token.balanceOf(_key(1)); vm.prank(_key(1)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(_key(1)) - beforeBalance, CR, "full award after two defections");
        (,,, uint256 refunds, uint256 liabilities,,,) = tp.accounting();
        _eq(liabilities, 0, "liability zero after payout"); _eq(refunds, 0, "still no claim refunds"); _assertAccounting();
    }

    function test44MemberFourMemberSubgroupLossKeepsLiveClaimAndPaidInvalidReturns() public {
        _init44(); uint256[] memory claimants = new uint256[](1); claimants[0] = 1;
        uint256 claimId = _fileAndWhitelist(claimants, "invalid-subgroup"); _payMay(); vm.warp(MAY_START + 1 days);
        _eq(_defect(6, claimId), 128 * DAI, "nonleader defector own funds");
        uint256[3] memory mates = [uint256(5),7,8]; uint256[3] memory beforeBalances; uint256[3] memory savingsBefore;
        for (uint256 i; i < 3; ++i) { beforeBalances[i] = token.balanceOf(_key(mates[i])); savingsBefore[i] = tp.memberInfo(mates[i]).savings; }
        _closeApril();
        for (uint256 i; i < 3; ++i) {
            _eq(token.balanceOf(_key(mates[i])) - beforeBalances[i], BASE, "paid-invalid base returned to wallet");
            _check(tp.memberInfo(mates[i]).savings > 0, "paid-invalid savings retained");
            _le(tp.memberInfo(mates[i]).savings, savingsBefore[i], "paid-invalid savings only face legitimate cure debits");
            _eq(uint256(tp.memberInfo(mates[i]).status), uint256(TandaPay.MemberStatus.PAID_INVALID), "paid-invalid status");
        }
        _eq(tp.periodInfo(PID_APRIL).validSubgroups, 9, "April retained all nine groups");
        _eq(_finalizedBases(), 1_720 * DAI, "43 finalized April bases");
        _assertLiveFundedClaim(BASE);
        uint256 beforeBalance = token.balanceOf(_key(1)); vm.prank(_key(1)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(_key(1)) - beforeBalance, CR, "full award after subgroup loss"); _assertAccounting();
    }

    function test44MemberNoDefectionClaimControl() public {
        _init44(); uint256[] memory claimants = new uint256[](1); claimants[0] = 1;
        _fileAndWhitelist(claimants, "no-defection"); _payMay(); _closeApril();
        _eq(_finalizedBases(), CR, "all 44 bases finalized"); _assertLiveFundedClaim(0);
        uint256 beforeBalance = token.balanceOf(_key(1)); vm.prank(_key(1)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(_key(1)) - beforeBalance, CR, "no-defection full collection"); _assertAccounting();
    }

    function test44MemberNoClaimGenuineRefundControl() public {
        _init44(); _payMay(); _closeApril();
        _eq(tp.refundCount(), MEMBERS, "44 genuine no-claim refunds");
        _eq(tp.periodInfo(PID_APRIL).balance, 0, "no-claim escrow returned");
        (,,, uint256 refunds, uint256 liabilities,,,) = tp.accounting();
        _eq(refunds, CR, "1,760 DAI genuine refund liabilities"); _eq(liabilities, 0, "no claimant liability");
        uint256 walletBefore; for (uint256 id = 1; id <= MEMBERS; ++id) walletBefore += token.balanceOf(_key(id));
        for (uint256 page; page < 4; ++page) { (,uint256 count,,bool done) = tp.sweepRefunds(); if (done && count == 0) break; }
        uint256 walletAfter; for (uint256 id = 1; id <= MEMBERS; ++id) walletAfter += token.balanceOf(_key(id));
        _eq(walletAfter - walletBefore, CR, "real wallets receive genuine refunds");
        for (uint256 id = 1; id <= tp.refundCount(); ++id) _eq(uint256(tp.refundInfo(id).status), uint256(TandaPay.RefundStatus.PAID), "refund paid once");
        _assertAccounting();
    }

    function _multiClaimantOrder(bool reverse) internal {
        _init44(); uint256[] memory claimants = new uint256[](3); claimants[0] = 1; claimants[1] = 2; claimants[2] = 3;
        uint256 claimId = _fileAndWhitelist(claimants, "multi"); _payMay(); vm.warp(MAY_START + 1 days);
        _defect(18, claimId); _closeApril(); _assertLiveFundedClaim(BASE);
        uint256[3] memory order = [uint256(1),2,3]; if (reverse) { order[0] = 3; order[1] = 2; order[2] = 1; }
        uint256[3] memory expected = [uint256(586_666_666_666_666_666_667),586_666_666_666_666_666_667,586_666_666_666_666_666_666];
        uint256 remaining = CR;
        for (uint256 i; i < 3; ++i) {
            uint256 id = order[i]; (uint256 award, uint256 paid) = tp.claimantAward(PID_APRIL, id);
            _eq(award, expected[id - 1], "independent award split"); _eq(paid, 0, "unpaid before collection");
            uint256 beforeBalance = token.balanceOf(_key(id)); vm.prank(_key(id)); tp.claimPayout(PID_APRIL);
            _eq(token.balanceOf(_key(id)) - beforeBalance, award, "claimant wallet exact award");
            (,paid) = tp.claimantAward(PID_APRIL, id); _eq(paid, award, "claimant paid once");
            remaining -= award; (,,, uint256 refunds, uint256 liabilities,,,) = tp.accounting();
            _eq(liabilities, remaining, "remaining liability follows collection order"); _eq(refunds, 0, "no claimant refunds");
            vm.prank(_key(id)); vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector)); tp.claimPayout(PID_APRIL);
            _assertAccounting();
        }
        _eq(remaining, 0, "all claimant reserves paid exactly once");
    }

    function test44MemberThreeClaimantsForwardCollectionOrder() public { _multiClaimantOrder(false); }
    function test44MemberThreeClaimantsReverseCollectionOrder() public { _multiClaimantOrder(true); }

    function test44MemberNonDivisibleRawUnitResidueIsTrueExcessNotCureRefund() public {
        uint256 cr = CR + 43; uint256 base = BASE + 1;
        _init44WithCR(cr); uint256[] memory claimants = new uint256[](1); claimants[0] = 1;
        uint256 claimId = _fileAndWhitelist(claimants, "raw-residue");
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 id = 1; id <= MEMBERS; ++id) _payId(id, PID_MAY);
        _eq(tp.periodInfo(PID_APRIL).balance, cr + 1, "exact one raw-unit ceiling excess");
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256 savings = tp.memberInfo(18).savings;
        _eq(_defect(18, claimId), base * 2 + savings, "raw-unit defector own funds");
        _closeApril();
        _eq(tp.shortfallInfo(1).amount, base, "raw-unit funded gap");
        _eq(tp.periodInfo(PID_APRIL).claimReserved, BASE, "only exact 40 DAI unpaid gap reserved; one raw unit is excess");
        _eq(_claimRefundTotal(PID_APRIL), 0, "one raw-unit residue is forwarded, not a cure refund");
        (,,, uint256 refunds, uint256 liabilities,,,) = tp.accounting();
        _eq(liabilities, cr, "full raw-unit award reserved"); _eq(refunds, 0, "no misclassified cure refund");
        _check(tp.periodInfo(PID_MAY).balance >= cr && tp.periodInfo(PID_MAY).balance <= cr + 1, "true one-unit excess remains bounded in next period");
        uint256 beforeBalance = token.balanceOf(_key(1)); vm.prank(_key(1)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(_key(1)) - beforeBalance, cr, "full non-divisible award collected");
        (,,, refunds, liabilities,,,) = tp.accounting(); _eq(liabilities, 0, "raw-unit liability zero"); _eq(refunds, 0, "no cure refund remains");
        vm.prank(OUTSIDER); tp.sweepRefunds();
        (,,, refunds, liabilities,,,) = tp.accounting(); _eq(refunds, 0, "sweep cannot invent or touch claimant reserve"); _eq(liabilities, 0, "raw-unit liability stays zero");
        _assertAccounting();
    }

    function _injectOpen(uint256 escrowId) internal returns (uint256 injected) {
        uint256 shortfallId; uint256 residual;
        for (uint256 id = 1; id <= tp.shortfallCount(); ++id) {
            TandaPay.Shortfall memory sf = tp.shortfallInfo(id);
            if (sf.open && sf.escrowId == escrowId) { shortfallId = id; residual = sf.residual; }
        }
        _check(shortfallId != 0 && residual != 0, "open residual exists");
        address secretaryKey = tp.secretary(); uint256 secretaryId = tp.memberIdByKey(secretaryKey);
        _approve(secretaryKey, residual); uint256 nonce = tp.memberInfo(secretaryId).nonce + 1;
        vm.prank(secretaryKey); tp.injectShortfall(shortfallId, residual, nonce);
        _drain(); return residual;
    }

    function test44MemberPublicShortfallInjectionControl() public {
        _init44WithCRAndPaid(CR, 12); // Deliberately varied three-group funding fixture.
        _eq(tp.periodInfo(PID_APRIL).balance, 480 * DAI, "only three groups funded April");
        _eq(_injectOpen(PID_APRIL), 1_280 * DAI, "actual initial residual injected before filing");
        _eq(uint256(tp.overlay()), uint256(TandaPay.Overlay.NONE), "initial cure permits claim filing");
        uint256[] memory claimants = new uint256[](1); claimants[0] = 1;
        _fileAndWhitelist(claimants, "injection-control");
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 id = 1; id <= MEMBERS; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain(); _closeApril();
        _check(tp.periodInfo(PID_APRIL).claimSettled, "public injection settles claim");
        (,,, uint256 refunds, uint256 liabilities,,,) = tp.accounting();
        _eq(liabilities, CR, "full funded public liability"); _eq(refunds, 0, "injection is not a refund");
        uint256 beforeBalance = token.balanceOf(_key(1)); vm.prank(_key(1)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(_key(1)) - beforeBalance, CR, "public claimant collects injected funding");
        _assertAccounting();
    }

    function testGenuineIncompleteLiabilityRejectsPayoutThenExactInjectionCures() public {
        token = new DaiTestToken(); IncompleteClaimHarness h = new IncompleteClaimHarness(); address claimant = address(0xCAFE); address secretary = address(0xBEEF);
        vm.warp(JUNE_START); h.seed(address(token), block.timestamp, claimant, secretary);
        token.mint(secretary, 40); vm.prank(secretary); token.approve(address(h), 40);
        (uint256 balance, uint256 liability, uint256 reserved, uint256 paid) = h.state();
        _eq(balance, 0, "finalized balance fully reserved"); _eq(liability, 60, "actual finalized reserve"); _eq(reserved, 0, "unsettled"); _eq(paid, 0, "unpaid");
        _check(h.audit(), "incomplete ledger audits");
        vm.prank(claimant); vm.expectRevert(abi.encodeWithSelector(TandaPay.ShortfallOpen.selector)); h.payout();
        vm.prank(secretary); h.inject();
        (balance, liability, reserved, paid) = h.state();
        _eq(balance, 0, "injected balance fully reserved"); _eq(liability, 100, "full funded liability"); _eq(reserved, 40, "exact residual reserved once"); _eq(paid, 0, "still unpaid");
        uint256 beforeBalance = token.balanceOf(claimant); vm.prank(claimant); h.payout();
        _eq(token.balanceOf(claimant) - beforeBalance, 100, "claimant receives full award");
        (,liability,reserved,paid) = h.state(); _eq(liability, 0, "liability zero"); _eq(reserved, 40, "reservation not duplicated"); _eq(paid, 100, "paid once");
        vm.prank(claimant); vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector)); h.payout();
        _check(h.audit(), "paid ledger audits");
    }
}

