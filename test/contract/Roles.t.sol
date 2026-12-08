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
    function testNewAddressAdmissionIsDistinctAndInheritsNothing() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("old-e"), 1, keccak256("old-f"), 3));
        uint256 oldSavings = tp.memberInfo(1).savings;
        address candidate = address(0xCAFE);
        vm.prank(people[0]); tp.inviteMember(candidate, 1, keccak256("consent"), 4, APR_START + 2 days);
        vm.prank(people[0]); tp.approveAssignment(1, 13, 1, true, PID_MAY, 5, APR_START + 2 days, "");
        vm.prank(candidate); tp.respondToAssignment(1, true, 1);
        _eq(tp.memberIdByKey(candidate), 13, "new address receives a distinct member ID");
        _eq(tp.memberIdByKey(people[0]), 1, "old membership keeps its approved address");
        _eq(tp.memberInfo(13).savings, 0, "new membership inherits no savings");
        _eq(tp.memberInfo(1).savings, oldSavings, "old savings remain with old member ID");
        _eq(tp.claimInfo(1).claimants.length, 1, "new admission does not join old claim");
        _eq(tp.claimInfo(1).claimants[0], 1, "old claim remains with old member ID");
        vm.prank(candidate); vm.expectRevert(abi.encodeWithSelector(TandaPay.NotAdmittedAtIncident.selector));
        tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("pre-admission-e"), 1, keccak256("pre-admission-f"), 2));
        vm.prank(candidate); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimNotEligible.selector));
        tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), new address[](0), keccak256("uncovered-e"), 1, keccak256("uncovered-f"), 3));
    }
    function testCRChangeCancelledOnlyByFractureAtEffect() public {
        _initAndPay(); _ordinaryPremiums(); _claim(0); vm.warp(APR_START + 16 days);
        vm.prank(people[0]); tp.scheduleCRChange(2400, 5);
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 6 : 3);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        vm.prank(people[0]); tp.defect(PID_APRIL, ids, 7);
        vm.prank(people[1]); tp.defect(PID_APRIL, ids, 4);
        vm.warp(MAY_START + 3 days); _drain();
        vm.warp(JUNE_START - 2 days); _drain();
        _eq(tp.coverageRequirement(), 1200, "fracture cancels pending change");
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.StateForbidden.selector)); tp.scheduleCRChange(3000, 2);
    }
}
