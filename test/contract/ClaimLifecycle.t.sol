// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract ClaimLifecycleTest is BaseTest {
    function _init20AndPay() internal {
        _deploy(); address[20] memory roster;
        for (uint256 i; i < 20; ++i) { roster[i] = address(uint160(0x1000 + i)); token.mint(roster[i], 1_000_000); }
        TandaPay.MemberConfig[] memory r = new TandaPay.MemberConfig[](20); TandaPay.SubgroupConfig[] memory g = new TandaPay.SubgroupConfig[](4);
        for (uint256 i; i < 20; ++i) { r[i] = TandaPay.MemberConfig(roster[i], i / 5 + 1, keccak256(abi.encode("pledge", i))); if (i % 5 == 0) g[i / 5] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("sg", i))); }
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days); _initialize(2000, "UTC", successors, r, g, _calendar(), MARCH);
        for (uint256 i; i < 20; ++i) { uint256 amount = tp.firstInitPayment(); _approve(roster[i], amount); vm.prank(roster[i]); tp.payPremium(PID_MARCH, amount, 1, new uint256[](0), false); }
        vm.warp(APR_START - 2 days);
        for (uint256 i; i < 20; ++i) { uint256 amount = _quote(i, PID_APRIL); _approve(roster[i], amount); vm.prank(roster[i]); tp.payPremium(PID_APRIL, amount, 2, new uint256[](0), false); }
        vm.warp(APR_START); tp.syncTime();
    }

    function testAmendmentVersionsFreezeAndReplayProtection() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("e1"), 1, keccak256("f1"), 3));
        bytes32 originalEvidence = tp.claimInfo(1).evidenceHash; bytes32 originalFiling = tp.claimInfo(1).filingHash;
        vm.prank(people[1]); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimAmendmentNotAllowed.selector)); tp.amendClaim(1, 1, keccak256("e2"), 2, keccak256("f2"), 1);
        vm.prank(people[0]); tp.amendClaim(1, 1, keccak256("e2"), 2, keccak256("f2"), 4);
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.StaleClaimVersion.selector)); tp.amendClaim(1, 1, keccak256("e3"), 3, keccak256("f3"), 5);
        vm.prank(people[0]); tp.amendClaim(1, 2, keccak256("e3"), 3, keccak256("f3"), 5);
        _eq(tp.claimRevisionCount(1), 3, "v1 v2 v3 retained"); _eq(tp.claimInfo(1).evidenceHash, originalEvidence, "original evidence unchanged"); _eq(tp.claimInfo(1).filingHash, originalFiling, "original filing unchanged");
        _eq(tp.claimMetadata(1).currentVersion, 3, "current version"); _eq(tp.claimMetadata(1).currentEvidenceHash, keccak256("e3"), "current hash");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.StaleClaimVersion.selector)); tp.whitelistClaim(1, 2, keccak256("e2"), keccak256("f2"), keccak256("r"), keccak256("w"), keccak256("l"), 6);
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 6);
        _eq(tp.claimMetadata(1).frozenVersion, 3, "v3 frozen"); _eq(tp.claimMetadata(1).frozenEvidenceHash, keccak256("e3"), "frozen hash"); _eq(tp.claimMetadata(1).frozenFilingHash, keccak256("f3"), "frozen filing");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimAmendmentNotAllowed.selector)); tp.amendClaim(1, 3, keccak256("e4"), 4, keccak256("f4"), 7);
        _assertAccounting();
    }

    function testPriorPeriodIncidentUsesCurrentFundingPeriod() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_MARCH, uint64(APR_START - 12 days), new address[](0), keccak256("prior-e"), 1, keccak256("prior-f"), 3));
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(1);
        _eq(metadata.fundingPeriodId, PID_APRIL, "current period funds claim"); _eq(metadata.filedAt, uint64(block.timestamp), "filing time separate");
        _eq(tp.claimInfo(1).incidentPeriodId, PID_MARCH, "incident period retained");
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 4);
        _eq(tp.claimMetadata(1).frozenVersion, 1, "v1 frozen"); _eq(tp.claimMetadata(1).whitelistedAt, uint64(block.timestamp), "whitelist time recorded");
        _assertAccounting();
    }

    function testContractDoesNotEnforceCharter36DayLimit() public {
        _initAndPay(); _ordinaryPremiums();
        vm.warp(MAY_START - 2 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 7 days);
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_MARCH, uint64(APR_START - 12 days), new address[](0), keccak256("old-e"), 1, keccak256("old-f"), 4));
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 5);
        _eq(uint256(tp.claimInfo(1).status), uint256(TandaPay.ClaimStatus.WHITELISTED), "48-day declared age remains charter/app enforcement");
    }

    function testIncidentBeforeCompletedAdmissionRejected() public {
        _initAndPay(); address candidate = address(0xCAFE);
        vm.prank(people[0]); tp.inviteMember(candidate, 1, keccak256("consent"), 2, APR_START);
        vm.prank(people[0]); tp.approveAssignment(1, 13, 1, true, PID_APRIL, 3, APR_START, "");
        vm.prank(candidate); tp.respondToAssignment(1, true, 1);
        vm.prank(candidate); vm.expectRevert(abi.encodeWithSelector(TandaPay.NotAdmittedAtIncident.selector));
        tp.fileClaimCommitment(_claimInput(PID_MARCH, uint64(block.timestamp - 1 days), new address[](0), keccak256("e"), 1, keccak256("f"), 2));
    }

    function testCoClaimantBeforeCompletedAdmissionRejected() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days); address candidate = address(0xCAFE);
        vm.prank(people[0]); tp.inviteMember(candidate, 1, keccak256("consent"), 3, APR_START + 2 days);
        vm.prank(people[0]); tp.approveAssignment(1, 13, 1, true, PID_MAY, 4, APR_START + 2 days, "");
        vm.prank(candidate); tp.respondToAssignment(1, true, 1);
        address[] memory co = new address[](1); co[0] = candidate;
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.NotAdmittedAtIncident.selector));
        tp.fileClaimCommitment(_claimInput(PID_MARCH, uint64(APR_START - 22 days), co, keccak256("e"), 1, keccak256("f"), 5));
    }

    function testDuplicateClaimantRejected() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        address[] memory signerDuplicate = new address[](1); signerDuplicate[0] = people[0];
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BadAmount.selector));
        tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), signerDuplicate, keccak256("e"), 1, keccak256("f"), 3));
        address[] memory coDuplicate = new address[](2); coDuplicate[0] = people[1]; coDuplicate[1] = people[1];
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BadAmount.selector));
        tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), coDuplicate, keccak256("e"), 1, keccak256("f"), 3));
    }

    function testFiledAfterDay15WhitelistsNextPeriodWithCompleteHistory() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 16 days);
        address[] memory co = new address[](1); co[0] = people[1];
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), co, keccak256("e1"), 1, keccak256("f1"), 3));
        _eq(tp.claimMetadata(1).fundingPeriodId, PID_MAY, "post-day-15 filing targets next whitelist period");
        bytes32 originalEvidence = tp.claimInfo(1).evidenceHash; bytes32 originalFiling = tp.claimInfo(1).filingHash; uint64 filedAt = tp.claimMetadata(1).filedAt;
        vm.prank(people[0]); tp.amendClaim(1, 1, keccak256("e2"), 2, keccak256("f2"), 4);
        vm.warp(MAY_START - 2 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 5 : 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 1 days);
        vm.prank(people[0]); tp.amendClaim(1, 2, keccak256("e3"), 3, keccak256("f3"), 6);
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 7);
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(1);
        _eq(metadata.fundingPeriodId, PID_MAY, "whitelist period funds claim"); _eq(metadata.frozenVersion, 3, "reviewed v3 frozen");
        _eq(metadata.filedAt, filedAt, "filing time preserved"); _eq(tp.claimRevisionCount(1), 3, "complete history retained");
        _eq(tp.claimInfo(1).evidenceHash, originalEvidence, "v1 evidence preserved"); _eq(tp.claimInfo(1).filingHash, originalFiling, "v1 filing preserved");
        _eq(tp.claimInfo(1).incidentPeriodId, PID_APRIL, "incident period preserved"); _assertAccounting();
    }

    function testMissedDay15WindowRollsFiledClaimAndReservesNextPeriod() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 10 days);
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), new address[](0), keccak256("e1"), 1, keccak256("f1"), 3));
        _eq(tp.claimMetadata(1).fundingPeriodId, PID_APRIL, "initially filed in April");
        vm.warp(APR_START + 15 days); tp.syncTime();
        _eq(tp.claimMetadata(1).fundingPeriodId, PID_MAY, "unwhitelisted filing rolls once at day 15");
        vm.warp(MAY_START - 2 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 4 : 3);
        vm.warp(MAY_START); tp.syncTime();
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimNotEligible.selector));
        tp.fileClaimCommitment(_claimInput(PID_MAY, uint64(MAY_START), new address[](0), keccak256("other-e"), 1, keccak256("other-f"), 5));
        _whitelistClaim(1, keccak256("r"), keccak256("w"), keccak256("l"), 5);
        _eq(tp.claimMetadata(1).fundingPeriodId, PID_MAY, "rolled claim whitelists in May"); _assertAccounting();
    }

    function testNextPeriodWhitelistRequiresWhitelistPeriodCoverage() public {
        _init20AndPay(); vm.warp(APR_START + 16 days);
        address[] memory co = new address[](1); co[0] = address(uint160(0x1001));
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), co, keccak256("e1"), 1, keccak256("f1"), 3));
        vm.prank(people[0]); tp.removeMember(2, keccak256("removed"), 4);
        vm.warp(MAY_START - 2 days); for (uint256 i; i < 20; ++i) if (i != 1) { uint256 amount = _quote(i, PID_MAY); _approve(address(uint160(0x1000 + i)), amount); vm.prank(address(uint160(0x1000 + i))); tp.payPremium(PID_MAY, amount, i == 0 ? 5 : 3, new uint256[](0), false); }
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 1 days);
        _eq(address(tp.secretary()), people[0], "secretary unchanged after co-claimant removal");
        for (uint256 id = 1; id <= tp.shortfallCount(); ++id) {
            TandaPay.Shortfall memory sf = tp.shortfallInfo(id);
            if (sf.open && sf.escrowId == PID_MAY) { _check(uint256(tp.overlay()) != 0, "open shortfall must have overlay"); _approve(people[0], sf.residual); vm.prank(people[0]); tp.injectShortfall(id, sf.residual, 6); break; }
        }
        _eq(uint256(tp.overlay()), 0, "shortfall cured; three valid subgroups remain");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimNotEligible.selector));
        tp.whitelistClaim(1, 1, keccak256("e1"), keccak256("f1"), keccak256("r"), keccak256("w"), keccak256("l"), 7);
    }

    function testRolledClaimCannotWhitelistAfterNextPeriodDay15() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 10 days);
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), new address[](0), keccak256("e1"), 1, keccak256("f1"), 3));
        vm.warp(APR_START + 15 days); tp.syncTime();
        vm.warp(MAY_START - 2 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 4 : 3);
        vm.warp(MAY_START); tp.syncTime(); vm.warp(MAY_START + 15 days); tp.syncTime();
        _eq(tp.claimMetadata(1).fundingPeriodId, PID_MAY, "claim does not roll a second time");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.WindowClosed.selector));
        tp.whitelistClaim(1, 1, keccak256("e1"), keccak256("f1"), keccak256("r"), keccak256("w"), keccak256("l"), 5);
    }
}

