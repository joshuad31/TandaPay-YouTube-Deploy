// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";
struct Log { bytes32[] topics; bytes data; address emitter; }

interface LogVm { function getRecordedLogs() external returns (Log[] memory); }


contract TandaPayTest is BaseTest {
    function testInitializationAndRoleSharing() public {
        _initAndPay();
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.INITIALIZED), "initialized");
        _eq(tp.secretary(), people[0], "secretary"); _eq(tp.advocate(), people[0], "shared advocate");
        _eq(tp.originalPremium(), 100, "premium"); _eq(tp.savingsTarget(), 120, "target");
        _eq(tp.firstInitPayment(), 110, "first init"); _eq(tp.successorCount(), 2, "successors");
        _eq(tp.memberInfo(1).savings, 110, "savings only");
        _check(!tp.isCovered(MARCH + 1, 1), "no founding coverage"); _assertAccounting();
        TandaPay.InitializeConfig memory cfg;
        vm.prank(deployer); vm.expectRevert(abi.encodeWithSelector(TandaPay.UseBoundedBootstrap.selector)); tp.initialize(cfg);
    }
    function testJoiningPledgeEventAndImmutability() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days); _init();
        vm.recordLogs(); vm.prank(people[1]); tp.recordJoiningPledge(2, keccak256(abi.encode("pledge", uint256(1))), 1);
        Log[] memory logs = LogVm(address(vm)).getRecordedLogs(); bool found;
        for (uint256 i; i < logs.length; ++i) if (logs[i].topics.length == 2 && logs[i].topics[1] == bytes32(uint256(2))) found = true;
        _check(found, "JoiningPledgeRecorded");
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BadAmount.selector)); tp.recordJoiningPledge(2, keccak256("changed"), 2);
    }
    function testSecondInitAndCeilPremium() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.MemberConfig[] memory r, TandaPay.SubgroupConfig[] memory s) = _roster();
        uint256[] memory succ = new uint256[](2); succ[0] = 2; succ[1] = 3;
        _initialize(1001, "UTC", succ, r, s, _calendar(), MARCH);
        _eq(tp.firstInitPayment(), 93, "ceil 1.1*84");
        for (uint256 i; i < 12; ++i) _payInit(i);
        vm.warp(APR_START - 2 days);
        (,, uint256 required,) = tp.premiumQuote(1, PID_APRIL); _eq(required, 92, "base84 + topup8");
        for (uint256 i; i < 12; ++i) _pay(i, PID_APRIL, 2);
        vm.warp(APR_START); tp.syncTime();
        _eq(tp.periodInfo(PID_APRIL).validN, 12, "valid N"); _eq(tp.periodInfo(PID_APRIL).balance, 1008, "ceil excess");
        _check(tp.isCovered(PID_APRIL, 1), "coverage"); _assertAccounting();
    }
    function testUnderpayRefundCreditAndOverpayRefund() public {
        _initAndPay(); vm.warp(APR_START - 2 days); uint256 required = _quote(0, PID_APRIL);
        _approve(people[0], required - 1); vm.prank(people[0]); tp.payPremium(PID_APRIL, required - 1, 2, new uint256[](0), false);
        _eq(tp.refundInfo(1).amount, required - 1, "underpay refund");
        _eq(uint256(tp.refundInfo(1).status), uint256(TandaPay.RefundStatus.AVAILABLE), "available");
        _check(!tp.contribution(PID_APRIL, 1).paid, "not paid");
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        _approve(people[0], required + 50); vm.prank(people[0]); tp.payPremium(PID_APRIL, required + 50, 3, ids, false);
        _eq(tp.refundInfo(2).amount, 50, "overpay refund"); _check(tp.contribution(PID_APRIL, 1).paid, "paid");
        ids[0] = 2; vm.prank(people[0]); tp.withdrawRefund(ids, 50); _assertAccounting();
    }
    function testFalseReturnAndFeeOnTransferRevertWithoutCredit() public {
        _initAndPay(); vm.warp(APR_START - 2 days); uint256 amount = _quote(0, PID_APRIL);
        _approve(people[0], amount); token.setMode(1, address(0));
        vm.prank(people[0]); vm.expectRevert(); tp.payPremium(PID_APRIL, amount, 2, new uint256[](0), false);
        _check(!tp.contribution(PID_APRIL, 1).paid, "no paid mark"); token.setMode(2, address(0));
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.TransferFailed.selector)); tp.payPremium(PID_APRIL, amount, 2, new uint256[](0), false);
        _assertAccounting();
    }
    function testClaimPayoutAndSilentFinalization() public {
        _initAndPay(); _ordinaryPremiums(); _claim(0); vm.warp(MAY_START - 1 days);
        for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 3 days); tp.syncTime();
        _eq(token.balanceOf(people[0]), 1_000_000 - 110 - 110 - 100 + 1200, "claim paid");
        _check(tp.contribution(PID_APRIL, 11).finalized, "offline finalized");
        _check(tp.periodInfo(PID_APRIL).claimSettled, "settled"); _assertAccounting();
    }
    function testReentrantPayoutCallbackRejected() public {
        _initAndPay(); _ordinaryPremiums(); _claim(0); vm.warp(MAY_START - 1 days);
        for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        token.setReentryTarget(address(tp)); token.setMode(4, address(0));
        vm.warp(MAY_START + 3 days); tp.syncTime();
        _check(!token.reentrySucceeded(), "reentrancy guard");
        _check(tp.periodInfo(PID_APRIL).claimSettled, "outer payout succeeds"); _assertAccounting();
    }
    function testMultipleClaimantsSplitCRWithLowestIDResidue() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 2 days);
        address[] memory co = new address[](1); co[0] = people[1];
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), co, keccak256("e"), 1, keccak256("f"), 3));
        vm.prank(people[0]); tp.whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 4);
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START + 3 days); tp.syncTime();
        TandaPay.Claim memory c = tp.claimInfo(1);
        _eq(c.awards[0] + c.awards[1], 1200, "one shared CR"); _eq(c.awards[0], 600, "equal split");
        _assertAccounting();
    }
    function testExplicitFinalizeBlocksLaterDefect() public {
        _initAndPay(); _ordinaryPremiums(); _claim(0); vm.warp(MAY_START - 1 days);
        for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START); tp.syncTime();
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        vm.prank(people[1]); tp.finalizeClaim(PID_APRIL, ids, 4);
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.AlreadyFinalized.selector)); tp.defect(PID_APRIL, ids, 6);
        vm.warp(MAY_START + 3 days); tp.syncTime();
        _check(tp.periodInfo(PID_APRIL).claimSettled, "settled after explicit"); _assertAccounting();
    }
    function testNativeAndUnknownCallsRejected() public {
        _initAndPay();
        (bool ok,) = address(tp).call{value: 1}("");
        _check(!ok, "native rejected");
        (ok,) = address(tp).call(abi.encodeWithSignature("rescueTokens()"));
        _check(!ok, "unknown rejected");
        _assertAccounting();
    }
}
