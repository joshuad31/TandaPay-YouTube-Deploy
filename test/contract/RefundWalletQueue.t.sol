// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract RefundWalletQueueTest is BaseTest {
    address internal constant OUTSIDER = address(0xBAD);
    function _key(uint256 id) internal pure returns(address) { return address(uint160(0x1000 + id - 1)); }
    function _init20() internal { _init20Calendar(6); }
    function _init20Calendar(uint256 calendarCount) internal {
        _deploy();
        for (uint256 i; i < 20; ++i) token.mint(_key(i + 1), 1_000_000);
        TandaPay.MemberConfig[] memory r = new TandaPay.MemberConfig[](20);
        TandaPay.SubgroupConfig[] memory g = new TandaPay.SubgroupConfig[](4);
        for (uint256 i; i < 20; ++i) {
            r[i] = TandaPay.MemberConfig(_key(i + 1), i / 5 + 1, keccak256(abi.encode("pledge", i)));
            if (i % 5 == 0) g[i / 5] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("sg", i)));
        }
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        TandaPay.MonthConfig[] memory fullCalendar = _calendar(); TandaPay.MonthConfig[] memory cal = new TandaPay.MonthConfig[](calendarCount);
        for (uint256 i; i < calendarCount; ++i) cal[i] = fullCalendar[i];
        vm.warp(APR_START - 31 days + 10 days); _initialize(2000, "UTC", successors, r, g, cal, MARCH);
        for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_MARCH);
        vm.warp(APR_START - 2 days); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_APRIL);
        vm.warp(APR_START); _drain();
    }
    function _payId(uint256 id, uint256 periodId) internal {
        (,,uint256 amount,) = tp.premiumQuote(id, periodId); _approve(_key(id), amount);
        uint256 nonce = tp.memberInfo(id).nonce + 1;
        vm.prank(_key(id)); tp.payPremium(periodId, amount, nonce, false);
    }
    function _refundId(uint256 memberId, uint256 sourcePeriodId) internal view returns(uint256) {
        for (uint256 id = 1; id <= tp.refundCount(); ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            if (r.memberId == memberId && r.sourcePeriodId == sourcePeriodId) return id;
        }
        return 0;
    }
    function _sweepAll() internal {
        for (uint256 i; i < 20; ++i) {
            (uint256 cursor,,,bool done) = tp.sweepRefunds();
            if (done && cursor == 1) break;
        }
    }
    function _materializeNoClaim(uint256 sourcePeriodId, uint256 expectedRecords) internal {
        (,,,uint256 stage3End) = tp.monthConfig(tp.periodInfo(sourcePeriodId).monthIndex); vm.warp(stage3End);
        for (uint256 step; step < 128; ++step) {
            tp.advance(1);
            if (tp.refundCount() < expectedRecords) continue;
            bool allAvailable = true;
            for (uint256 id = 1; id <= tp.refundCount(); ++id) if (tp.refundInfo(id).sourcePeriodId == sourcePeriodId && tp.refundInfo(id).status != TandaPay.RefundStatus.AVAILABLE) allAvailable = false;
            if (allAvailable) return;
        }
        revert("no-claim refunds not materialized");
    }
    function testNoClaimRefundReachesWalletBefore25thByOutsiderSweep() public {
        _init20(); tp.appendNextCalendarMonths(3);
        vm.warp(MAY_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain();
        _materializeNoClaim(PID_APRIL, 20);
        _eq(tp.periodInfo(PID_APRIL).balance, 0, "returned escrow cannot remain reusable");
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = tp.accounting();
        _eq(q, 2000, "due refunds are separately backed liabilities"); _eq(b, u + s + q + l + x, "refund compartment conserves balance"); _eq(f, o + b, "flows conserve");
        uint256 walletBefore = token.balanceOf(_key(3)); uint256 contractBefore = token.balanceOf(address(tp));
        vm.prank(OUTSIDER); (,,,bool done) = tp.sweepRefunds();
        _check(done, "20 records should fit one bounded page");
        _eq(token.balanceOf(_key(3)) - walletBefore, 100, "recorded owner wallet receives actual tokens");
        _eq(contractBefore - token.balanceOf(address(tp)), 2000, "contract loses exactly all due refunds");
        _eq(tp.availableRefund(3), 0, "paid refund is not collectible again");
        _sweepAll(); _assertAccounting();
    }
    function testPaidInvalidNonpaymentPaysBaseImmediatelyAndKeepsSavings() public {
        _init20(); vm.warp(MAY_START - 2 days); _drain();
        for (uint256 id = 1; id <= 20; ++id) if (id != 3 && id != 4 && id != 5) _payId(id, PID_MAY);
        uint256 savingsBefore = tp.memberInfo(1).savings; uint256 walletBefore = token.balanceOf(_key(1));
        vm.warp(MAY_START); _drain();
        _eq(uint256(tp.memberInfo(1).status), uint256(TandaPay.MemberStatus.PAID_INVALID), "paid member classified invalid");
        _eq(token.balanceOf(_key(1)) - walletBefore, 100, "uncovered base reaches wallet in classification maintenance");
        _eq(tp.memberInfo(1).savings, savingsBefore, "paid-invalid classification does not exit savings");
        uint256 rid = _refundId(1, PID_MAY); _check(rid != 0, "paid-invalid refund record missing");
        TandaPay.Refund memory r = tp.refundInfo(rid);
        _eq(r.amount, 100, "only coverage base is returned"); _eq(uint256(r.status), uint256(TandaPay.RefundStatus.PAID), "wallet payment completed");
        _eq(uint256(r.refundClass), uint256(TandaPay.Cause.PAID_INVALID), "cause retained");
        uint256 afterBalance = token.balanceOf(_key(1)); _sweepAll(); _eq(token.balanceOf(_key(1)), afterBalance, "later sweep cannot repay paid-invalid base"); _assertAccounting();
    }
    function testPaidInvalidAfterLaterDefectionPaysFollowingPeriodBase() public {
        _init20(); vm.warp(MAY_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256 filerNonce = tp.memberInfo(6).nonce + 1;
        vm.prank(_key(6)); tp.fileClaimCommitment(_claimInput(PID_MAY, uint64(MAY_START), new address[](0), keccak256("may-e"), 1, keccak256("may-f"), filerNonce));
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), tp.memberInfo(1).nonce + 1);
        vm.warp(JUNE_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_JUNE);
        vm.warp(JUNE_START); _drain(); vm.warp(JUNE_START + 1 days);
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        uint256 nonce1 = tp.memberInfo(1).nonce + 1; uint256 nonce2 = tp.memberInfo(2).nonce + 1;
        vm.prank(_key(1)); tp.defect(PID_MAY, ids, nonce1);
        vm.prank(_key(2)); tp.defect(PID_MAY, ids, nonce2);
        uint256 walletBefore = token.balanceOf(_key(3)); uint256 savingsBefore = tp.memberInfo(3).savings;
        vm.warp(JUNE_START + 3 days); _drain();
        _eq(uint256(tp.memberInfo(3).status), uint256(TandaPay.MemberStatus.PAID_INVALID), "later defection invalidates paid subgroup mate");
        _eq(token.balanceOf(_key(3)) - walletBefore, 100, "following-period uncovered base reaches wallet");
        _le(tp.memberInfo(3).savings, savingsBefore, "savings only face legitimate prior debits");
        uint256 rid = _refundId(3, PID_JUNE); _check(rid != 0, "following-period refund record missing");
        _eq(tp.refundInfo(rid).amount, 100, "refund is base only"); _eq(uint256(tp.refundInfo(rid).status), uint256(TandaPay.RefundStatus.PAID), "paid once");
        _assertAccounting();
    }
    function testSweepTransferFailureRollsBackPageAndRetryPaysOnce() public {
        _init20(); tp.appendNextCalendarMonths(3);
        vm.warp(MAY_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain(); _materializeNoClaim(PID_APRIL, 20);
        uint256 walletBefore = token.balanceOf(_key(3)); uint256 contractBefore = token.balanceOf(address(tp));
        (uint256 cursorBefore,bool dueBefore,) = tp.refundSweepProgress();
        token.setMode(2, address(0));
        vm.prank(OUTSIDER); vm.expectRevert(abi.encodeWithSelector(TandaPay.TransferFailed.selector)); tp.sweepRefunds();
        (uint256 cursorAfter,bool dueAfter,) = tp.refundSweepProgress();
        _eq(cursorAfter, cursorBefore, "failed page cannot advance cursor"); _check(dueAfter == dueBefore, "failed page cannot clear due liabilities");
        _eq(token.balanceOf(_key(3)), walletBefore, "failed page cannot change owner wallet"); _eq(token.balanceOf(address(tp)), contractBefore, "failed page cannot change contract balance");
        _eq(uint256(tp.refundInfo(1).status), uint256(TandaPay.RefundStatus.AVAILABLE), "failed page cannot mark refund paid"); _assertAccounting();
        token.setMode(0, address(0)); vm.prank(OUTSIDER); tp.sweepRefunds();
        _eq(token.balanceOf(_key(3)) - walletBefore, 100, "retry pays once"); _sweepAll(); _assertAccounting();
    }
    function _closeFundedMonth(uint256 periodId, uint256 start) internal {
        vm.warp(start - 2 days); _drain();
        for (uint256 id = 1; id <= 20; ++id) if (id != 1 && id != 6 && id != 11) _payId(id, periodId);
        vm.warp(start); _drain(); vm.warp(start + 3 days); _drain();
    }
    function testFractureCohortPaysAtCkPlus3AndRecoveryFlushesAll() public {
        _init20(); tp.appendNextCalendarMonths(3);
        vm.warp(APR_START + 1 days);
        vm.prank(_key(16)); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("f1-e"), 1, keccak256("f1-f"), 3));
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), tp.memberInfo(1).nonce + 1);
        vm.warp(MAY_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256[] memory claimIds = new uint256[](1); claimIds[0] = 1;
        uint256 nonce1 = tp.memberInfo(1).nonce + 1; uint256 nonce6 = tp.memberInfo(6).nonce + 1; uint256 nonce11 = tp.memberInfo(11).nonce + 1;
        vm.prank(_key(1)); tp.defect(PID_APRIL, claimIds, nonce1);
        vm.prank(_key(6)); tp.defect(PID_APRIL, claimIds, nonce6);
        vm.prank(_key(11)); tp.defect(PID_APRIL, claimIds, nonce11);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "three spread defects fracture 20 members");
        vm.warp(MAY_START + 3 days); _drain();
        (uint256[3] memory window, uint256 count, uint256 stable, uint256 epoch, uint256 epochStart) = tp.recoveryWindow();
        _eq(epoch, 1, "first fracture epoch"); _eq(epochStart, PID_APRIL, "F1 starts epoch"); _eq(count, 0, "trigger period is not clean history"); _eq(stable, 0, "no early recovery");
        _closeFundedMonth(PID_JUNE, JUNE_START);
        uint256 rid = _refundId(3, PID_MAY); _check(rid != 0, "F2 cohort missing");
        TandaPay.Refund memory f2 = tp.refundInfo(rid);
        _eq(f2.amount, 118, "F2 source amount includes the backed period balance/residue"); _eq(uint256(f2.status), uint256(TandaPay.RefundStatus.QUEUED), "F2 queued while fracture continues");
        (,,,uint256 f5Close) = tp.monthConfig(AUGUST); _eq(f2.eligibleAt, f5Close, "F2 matures at C(F5)");
        _eq(tp.refundQueuePosition(rid), 3, "new cohort enters the three-slot waiting queue");
        uint256 walletBefore = token.balanceOf(_key(3));
        vm.warp(f5Close - 2); vm.prank(OUTSIDER); tp.sweepRefunds();
        _eq(tp.refundQueuePosition(rid), 1, "cohort advances to the final waiting slot before maturity");
        _eq(uint256(tp.refundInfo(rid).status), uint256(TandaPay.RefundStatus.QUEUED), "F2 cannot pay before C(F5)");
        _closeFundedMonth(PID_MAY + 2, JULY_START);
        _closeFundedMonth(PID_MAY + 3, AUG_START);
        vm.warp(AUG_START + 31 days - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) if (id != 1 && id != 6 && id != 11) _payId(id, PID_MAY + 4);
        vm.warp(AUG_START + 31 days); _drain();
        (uint256 awardBefore,uint256 awardPaidBefore) = tp.claimantAward(PID_APRIL, 16);
        _check(awardBefore > awardPaidBefore, "fixture must have an unpaid claimant-only award");
        vm.warp(f5Close); _drain();
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "clean F2/F3/F4 window recovers at F5");
        _eq(uint256(tp.refundInfo(rid).status), uint256(TandaPay.RefundStatus.PAID), "F2 pays on C(F5)");
        _check(token.balanceOf(_key(3)) > walletBefore, "recovery sends real wallet tokens");
        (uint256 awardAfter,uint256 awardPaidAfter) = tp.claimantAward(PID_APRIL, 16);
        _eq(awardAfter, awardBefore, "sweep cannot change claimant award"); _eq(awardPaidAfter, awardPaidBefore, "claimant-only award is not auto-swept");
        for (uint256 id = 1; id <= tp.refundCount(); ++id) _check(tp.refundInfo(id).status == TandaPay.RefundStatus.PAID, "recovery leaves no due/queued refund");
        _assertAccounting();
    }
    function testMissingMaturityMonthRevertsThenPermissionlessAppendContinues() public {
        _init20Calendar(5);
        vm.warp(MAY_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_MAY);
        vm.warp(MAY_START); _drain();
        vm.warp(JUNE_START - 2 days); _drain(); for (uint256 id = 1; id <= 20; ++id) _payId(id, PID_JUNE);
        vm.warp(JUNE_START); _drain(); vm.warp(JUNE_START + 3 days);
        for (uint256 step; step < 512; ++step) {
            (, uint8 kind,,,,) = tp.maintenanceProgress();
            if (kind == uint8(TandaPay.JobKind.NO_CLAIM_RETURN)) break;
            tp.advance(1);
        }
        (, uint8 kind,,,,) = tp.maintenanceProgress(); _eq(uint256(kind), uint256(TandaPay.JobKind.NO_CLAIM_RETURN), "return job not active");
        uint256 recordsBefore = tp.refundCount();
        vm.expectRevert(abi.encodeWithSelector(TandaPay.BadCalendar.selector)); tp.advance(1);
        _eq(tp.refundCount(), recordsBefore, "failed maturity lookup cannot leave partial refund records");
        tp.appendNextCalendarMonths(1); _drain();
        _eq(tp.refundCount(), recordsBefore + 20, "append/retry materializes the full cohort");
        (,,,uint256 augustClose) = tp.monthConfig(AUGUST);
        _eq(tp.refundInfo(recordsBefore + 1).eligibleAt, augustClose, "appended month supplies C(k+3)");
        _assertAccounting();
    }
}
