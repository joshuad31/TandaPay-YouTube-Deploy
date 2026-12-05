// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract RolesTest is BaseTest {
    function testInviteLeaderApprovalAcceptanceAndPledge() public {
        _initAndPay(); address candidate = address(0xCAFE);
        vm.prank(people[0]); tp.inviteMember(candidate, 1, keccak256("consent"), 2, APR_START);
        _check(tp.memberInfo(13).status == TandaPay.MemberStatus.INVITED, "invited only");
        vm.prank(people[0]); tp.approveAssignment(1, 13, 1, true, PID_APRIL, 3, APR_START, "");
        vm.prank(candidate); tp.respondToAssignment(1, true, 1);
        _check(tp.memberInfo(13).status == TandaPay.MemberStatus.ACTIVE, "accepted");
        vm.prank(candidate); tp.recordJoiningPledge(13, keccak256("candidate pledge"), 2);
        _eq(tp.memberInfo(13).pledgeHash, keccak256("candidate pledge"), "pledge stored");
        _check(!tp.isCovered(PID_APRIL, 13), "no coverage before pay");
    }
    function testEmergencyHandoffMismatchFallsBackToTopSuccessor() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 16 days);
        vm.prank(people[1]); tp.nominateEmergencySecretary(PID_APRIL, 3, 3);
        vm.prank(people[2]); tp.confirmEmergencySecretary(1, 2, 3);
        _eq(tp.secretary(), people[1], "mismatch installs top-ranked");
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.Unauthorized.selector));
        tp.nominateEmergencySecretary(PID_APRIL, 3, 3);
    }
    function testEmergencyHandoffWindowRejectsDay27() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 27 days);
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.WindowClosed.selector));
        tp.nominateEmergencySecretary(PID_APRIL, 3, 3);
    }
    function testCreateSubgroupDuringDefaultAndFracture() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 16 days);
        vm.prank(people[0]); tp.createSubgroup(2, keccak256("shell"), PID_MAY, 3);
        _check(tp.subgroupInfo(4).exists, "shell exists");
        _eq(tp.subgroupCount(), 4, "four shells");
    }
    function testCRChangeCancelledOnlyByFractureAtEffect() public {
        _initAndPay(); _ordinaryPremiums(); _claim(0); vm.warp(APR_START + 16 days);
        vm.prank(people[0]); tp.scheduleCRChange(2400, 5);
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 6 : 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 1 days);
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        vm.prank(people[0]); tp.defect(PID_APRIL, ids, 7);
        vm.prank(people[1]); tp.defect(PID_APRIL, ids, 4);
        vm.warp(MAY_START + 3 days); tp.syncTime();
        vm.warp(JUNE_START - 2 days); tp.syncTime();
        _eq(tp.coverageRequirement(), 1200, "fracture cancels pending change");
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.StateForbidden.selector)); tp.scheduleCRChange(3000, 2);
    }
}
