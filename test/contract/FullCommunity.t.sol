// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract FullCommunityTest is BaseTest {
    uint256 internal constant MEMBERS = 70;
    uint256 internal constant GROUPS = 14;

    function _init70() internal returns (TandaPay.MemberConfig[] memory r) {
        _deploy(); r = new TandaPay.MemberConfig[](MEMBERS);
        TandaPay.SubgroupConfig[] memory g = new TandaPay.SubgroupConfig[](GROUPS);
        for (uint256 i; i < MEMBERS; ++i) {
            address a = address(uint160(0x1000 + i)); token.mint(a, 1_000_000_000_000);
            r[i] = TandaPay.MemberConfig(a, i / 5 + 1, keccak256(abi.encode("full-pledge", i)));
        }
        for (uint256 i; i < GROUPS; ++i) g[i] = TandaPay.SubgroupConfig(i * 5 + 1, keccak256(abi.encode("full-group", i)));
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(7000, "UTC", successors, r, g, _calendarN(24), MARCH);
        for (uint256 i; i < MEMBERS; ++i) { uint256 amount = tp.firstInitPayment(); _approve(r[i].key, amount); vm.prank(r[i].key); tp.payPremium(PID_MARCH, amount, 1, false); }
    }
    function _payAll70(TandaPay.MemberConfig[] memory r, uint256 periodId, uint256 nonce) internal {
        vm.warp(APR_START - 2 days); _drain();
        for (uint256 i; i < MEMBERS; ++i) { uint256 amount = _quote(i, periodId); _approve(r[i].key, amount); vm.prank(r[i].key); tp.payPremium(periodId, amount, nonce, false); }
    }
    function _openClaim70(TandaPay.MemberConfig[] memory r, uint256 nonce) internal {
        vm.warp(APR_START); _drain(); vm.warp(APR_START + 1 days);
        vm.prank(r[0].key); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(block.timestamp), new address[](0), keccak256("full-e"), 1, keccak256("full-f"), nonce));
        _whitelistClaim(1, keccak256("full-r"), keccak256("full-w"), keccak256("full-l"), nonce + 1);
        vm.warp(APR_START + 4 days); _drain();
    }

    function test70MemberSmoothAndAutomaticSecretarySuccession() public {
        TandaPay.MemberConfig[] memory r = _init70();
        vm.prank(r[0].key); tp.requestSecretaryHandover(3, 2);
        vm.warp(block.timestamp + 12 hours); _drain();
        vm.prank(r[2].key); tp.acceptSecretaryRole(1, 2);
        _eq(tp.secretary(), r[2].key, "smooth handover");
        vm.prank(r[2].key); tp.requestSecretaryHandover(2, 3);
        vm.warp(block.timestamp + 1 days); _drain();
        _eq(tp.secretary(), r[1].key, "automatic top successor after timeout");
        _eq(tp.memberCount(), MEMBERS, "succession preserves 70 members"); _assertAccounting();
    }

    function test70MemberEmergencySecretarySuccession() public {
        TandaPay.MemberConfig[] memory r = _init70(); _payAll70(r, PID_APRIL, 2);
        vm.warp(APR_START); _drain(); vm.warp(APR_START + 16 days); _drain();
        vm.prank(r[1].key); tp.nominateEmergencySecretary(PID_APRIL, 3, 3);
        vm.prank(r[2].key); tp.confirmEmergencySecretary(1, 2, 3);
        _eq(tp.secretary(), r[1].key, "mismatch installs top-ranked successor");
        _eq(tp.memberCount(), MEMBERS, "emergency succession preserves 70 members"); _assertAccounting();
    }

    function _cureOverlay70(uint256 secretaryNonce) internal returns (uint256) {
        for (uint256 step; step < 16 && uint256(tp.overlay()) != 0; ++step) {
            bool cured;
            for (uint256 id = 1; id <= tp.shortfallCount(); ++id) {
                TandaPay.Shortfall memory sf = tp.shortfallInfo(id);
                if (sf.open && sf.residual != 0 && sf.deadline >= block.timestamp) {
                    _approve(people[0], sf.residual); vm.prank(people[0]); tp.injectShortfall(id, sf.residual, ++secretaryNonce); cured = true;
                }
            }
            if (!cured) break;
        }
        return secretaryNonce;
    }

    function test70MemberFractureAndRecovery() public {
        TandaPay.MemberConfig[] memory r = _init70(); _payAll70(r, PID_APRIL, 2); _openClaim70(r, 3);
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 i; i < MEMBERS; ++i) { uint256 amount = _quote(i, PID_MAY); _approve(r[i].key, amount); vm.prank(r[i].key); tp.payPremium(PID_MAY, amount, i == 0 ? 5 : 3, false); }
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256[] memory claimIds = new uint256[](1); claimIds[0] = 1;
        for (uint256 g; g < 9; ++g) { uint256 i = g * 5 + 4; vm.prank(r[i].key); tp.defect(PID_APRIL, claimIds, 4); }
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "9 of 70 defects fracture");
        uint256 secretaryNonce = 5;
        uint256[4] memory starts = [uint256(JUNE_START), JULY_START, AUG_START, AUG_START + 31 days];
        for (uint256 month; month < 4; ++month) {
            vm.warp(starts[month] - 2 days); _drain(); secretaryNonce = _cureOverlay70(secretaryNonce);
            for (uint256 i; i < MEMBERS; ++i) {
                if (i >= 4 && i <= 44 && (i - 4) % 5 == 0) continue;
                uint256 nonce = i == 0 ? secretaryNonce + 1 : 4 + month;
                uint256 amount = _quote(i, PID_MARCH + 3 + month); _approve(r[i].key, amount); vm.prank(r[i].key); tp.payPremium(PID_MARCH + 3 + month, amount, nonce, false);
                if (i == 0) secretaryNonce = nonce;
            }
            vm.warp(starts[month]); _drain(); secretaryNonce = _cureOverlay70(secretaryNonce);
            vm.warp(starts[month] + 3 days); _drain(); secretaryNonce = _cureOverlay70(secretaryNonce);
            uint256 unpaid; uint256 invalid;
            for (uint256 i; i < MEMBERS; ++i) {
                uint256 status = uint256(tp.memberInfo(i + 1).status);
                if (tp.contribution(PID_MARCH + 3 + month, i + 1).paid == false && status != 5) ++unpaid;
                if (status == 3 || status == 4) ++invalid;
            }
            _eq(unpaid, 0, "all covered members paid during recovery");
            _eq(invalid, 0, "no invalid members during recovery");
        }
        vm.warp(AUG_START + 34 days);
        for (uint256 step; step < 8 && tp.stablePeriodCount() < 3; ++step) tp.syncTime(1);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "three stable periods recover");
        _eq(tp.memberCount(), MEMBERS, "fracture and recovery preserve population records"); _assertAccounting();
    }

    function test70MemberTerminationWithWhitelistedClaimOpen() public {
        TandaPay.MemberConfig[] memory r = _init70(); _payAll70(r, PID_APRIL, 2); _openClaim70(r, 3);
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 i; i < 10; ++i) { uint256 amount = _quote(i, PID_MAY); _approve(r[i].key, amount); vm.prank(r[i].key); tp.payPremium(PID_MAY, amount, i == 0 ? 5 : 3, false); }
        vm.warp(MAY_START); _drain();
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.TERMINATED), "two valid subgroups terminate");
        _check(tp.claimInfo(1).status == TandaPay.ClaimStatus.WHITELISTED, "claim remains open at termination");
        _eq(tp.memberCount(), MEMBERS, "termination preserves member records"); _assertAccounting();
    }
}
