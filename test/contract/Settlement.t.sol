// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";
struct Log { bytes32[] topics; bytes data; address emitter; }

interface LogVm { function getRecordedLogs() external returns (Log[] memory); }


contract SettlementTest is BaseTest {
    function testDefectionOrderIndependence() public { _runDefection(false); }
    function testDefectionReverseOrder() public { _runDefection(true); }
    function _runDefection(bool reverse) private {
        _init16(); _ordinary16(); _claim(0); vm.warp(MAY_START - 1 days);
        for (uint256 i; i < 16; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 1 days);
        uint256[] memory claimIds = new uint256[](1); claimIds[0] = 1;
        for (uint256 n; n < 2; ++n) {
            uint256 i = reverse ? 1 - n : n; uint256 beforeBal = token.balanceOf(people[i]);
            vm.prank(people[i]); tp.defect(PID_APRIL, claimIds, i == 0 ? 6 : 4);
            _eq(token.balanceOf(people[i]) - beforeBal, 320, "full immediate own funds");
            _eq(tp.memberInfo(i + 1).savings, 0, "no savings remains");
        }
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "2/16 fractures");
        _eq(tp.shortfallCount(), 4, "four defection tallies");
        vm.warp(MAY_START + 3 days); tp.syncTime();
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "still fractured");
        uint256 finalized; for (uint256 i = 1; i <= 16; ++i) finalized += tp.contribution(PID_APRIL, i).finalizedReserve;
        _eq(finalized, 1400, "finalized weights");
        _check(tp.isCovered(PID_APRIL, 3), "remaining subgroup member covered");
        TandaPay.Shortfall memory sf = tp.shortfallInfo(1);
        _eq(sf.escrowId, PID_APRIL, "claim escrow tally");
        _eq(uint256(sf.cause), 0, "defector cause");
        _eq(sf.amount, 100, "defector cause tallied");
        _eq(sf.residual, 0, "defector shortfall cured");
        _eq(tp.memberInfo(3).savings, 20, "preferred subgroup savings debit");
        _eq(tp.claimHaltDeadline(), 0, "claim halt cleared");
        _check(tp.periodInfo(PID_APRIL).claimSettled, "claim cured");
        _check(tp.periodInfo(PID_MAY).balance >= tp.periodInfo(PID_MAY).cr, "next funded"); _assertAccounting();
    }
    function testFractureAtTwelvePercentAndSecretarySuccession() public {
        _init16(); _ordinary16(); _claim(0); vm.warp(MAY_START - 1 days);
        for (uint256 i; i < 16; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 1 days);
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        vm.prank(people[0]); tp.defect(PID_APRIL, ids, 6);
        _eq(tp.secretary(), people[1], "automatic top successor");
        vm.prank(people[1]); tp.defect(PID_APRIL, ids, 4);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "2/16 fractures");
        vm.warp(MAY_START + 3 days); tp.syncTime(); _assertAccounting();
    }
    function testHandoverTimeoutAndSmoothAcceptance() public {
        _initAndPay();
        vm.prank(people[0]); tp.requestSecretaryHandover(3, 2);
        vm.warp(block.timestamp + 12 hours); tp.syncTime();
        vm.prank(people[2]); tp.acceptSecretaryRole(1, 2);
        _eq(tp.secretary(), people[2], "nominee accepted");
        vm.prank(people[2]); tp.requestSecretaryHandover(2, 3);
        vm.warp(block.timestamp + 1 days); tp.syncTime();
        _eq(tp.secretary(), people[1], "timeout top successor");
    }
    function testCRChangeNoClaimAndClaimDelay() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 16 days);
        vm.prank(people[0]); tp.scheduleCRChange(2400, 3);
        _eq(tp.coverageRequirement(), 1200, "not immediate");
        vm.warp(MAY_START - 3 days); tp.syncTime();
        _eq(tp.coverageRequirement(), 2400, "effective at next Stage1");
        _eq(tp.originalPremium(), 200, "recomputed premium");
        vm.warp(MAY_START - 2 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 4 : 3);
        vm.warp(MAY_START + 16 days); tp.syncTime();
        vm.prank(people[0]); tp.scheduleCRChange(1200, 5);
        vm.warp(JUNE_START - 2 days); tp.syncTime(); _eq(tp.coverageRequirement(), 1200, "second effect");
    }
    function testStrandedTokensNeverCountAndSurviveTermination() public {
        _initAndPay(); vm.prank(deployer); token.transfer(address(tp), 999);
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = tp.accounting();
        _eq(x, 999, "stranded X"); _eq(f, o + b, "flows"); _eq(u + s + q + l + x, b, "ledger");
        // Create structural termination: only two subgroups pay April.
        vm.warp(APR_START - 2 days);
        for (uint256 i; i < 8; ++i) _pay(i, PID_APRIL, 2);
        vm.warp(APR_START); tp.syncTime();
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.TERMINATED), "structural termination");
        (b, u, s, q, l, x, f, o) = tp.accounting(); _eq(x, 999, "X survives");
        vm.prank(people[0]); vm.expectRevert(); tp.withdrawRefund(new uint256[](0), 0);
        _check(tp.pendingTime() == false, "terminal idempotent");
    }
    function testQuitAndRemovalEventsAreDistinct() public {
        _initAndPay();
        vm.recordLogs(); vm.prank(people[1]); tp.quit(MARCH + 1, 2);
        Log[] memory logs = LogVm(address(vm)).getRecordedLogs(); bool quitEvent;
        for (uint256 i; i < logs.length; ++i) if (logs[i].topics.length == 2 && logs[i].topics[0] == keccak256("MemberQuit(uint256,uint256,bytes32,uint256)")) quitEvent = true;
        _check(quitEvent, "MemberQuit emitted");
        vm.recordLogs(); vm.prank(people[0]); tp.removeMember(12, keccak256("evidence"), 2);
        logs = LogVm(address(vm)).getRecordedLogs(); bool removedEvent;
        for (uint256 i; i < logs.length; ++i) if (logs[i].topics[0] == keccak256("MemberRemoved(uint256,address,bytes32,uint256)")) removedEvent = true;
        _check(removedEvent, "MemberRemoved distinct");
        _check(tp.memberInfo(12).status == TandaPay.MemberStatus.EXITING, "future removal");
    }
}
