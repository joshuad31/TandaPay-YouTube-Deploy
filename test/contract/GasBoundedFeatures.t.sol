// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract GasBoundedFeaturesTest is BaseTest {
    function testThreeClaimantCapFourthRejectedBeforeNonceAndCallerOnlyPull() public {
        _initAndPay(); _ordinaryPremiums(); vm.warp(APR_START + 1 days);
        for (uint256 i; i < 3; ++i) {
            vm.prank(people[i]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256(abi.encode("e", i)), 1, keccak256(abi.encode("f", i)), 3));
            _whitelistClaim(i + 1, keccak256(abi.encode("r", i)), keccak256(abi.encode("w", i)), keccak256(abi.encode("l", i)), 4 + i);
        }
        vm.prank(people[3]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("e4"), 1, keccak256("f4"), 3));
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimantLimit.selector));
        tp.whitelistClaim(4, 1, keccak256("b4"), keccak256("r4"), keccak256("w4"), keccak256("l4"), 7, uint64(2_000_000_000));
        _eq(tp.memberInfo(1).nonce, 6, "failed fourth claimant does not consume secretary nonce");
        _eq(uint256(tp.claimInfo(4).status), uint256(TandaPay.ClaimStatus.FILED), "fourth claim remains filed, not whitelisted");
        vm.warp(APR_START + 15 days); _drain();
        _eq(tp.claimInfo(1).awards[0], 400, "three unique claimants split one CR");
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, i == 0 ? 7 : i <= 3 ? 4 : 3);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 3 days); _drain();
        vm.prank(people[3]); vm.expectRevert(abi.encodeWithSelector(TandaPay.WrongClaimant.selector)); tp.claimPayout(PID_APRIL);
        uint256 before = token.balanceOf(people[0]); vm.prank(people[0]); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(people[0]) - before, 400, "only connected entitled claimant collects");
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector)); tp.claimPayout(PID_APRIL);
        _assertAccounting();
    }

    function testAvailableRefundCreatesZeroExternalPullPremium() public {
        _initAndPay(); _ordinaryPremiums();
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, 3);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 3 days); _drain();
        _eq(tp.availableRefund(1), 100, "ordinary no-claim return available");
        vm.warp(JUNE_START - 2 days);
        _approve(people[0], 0);
        uint256 beforeBalance = token.balanceOf(people[0]);
        vm.prank(people[0]); tp.payPremium(PID_JUNE, 100, 4, false);
        _eq(token.balanceOf(people[0]), beforeBalance, "zero external token pull");
        _eq(tp.availableRefund(1), 0, "available credit consumed automatically");
        _check(tp.contribution(PID_JUNE, 1).paid, "credit funds exact premium");
        _assertAccounting();
    }

    function testWindowOpenSnapshotExcludesEffectiveExitAndRemainsEqual() public {
        _initAndPay(); _ordinaryPremiums();
        vm.warp(MAY_START - 1 days); for (uint256 i; i < 12; ++i) _pay(i, PID_MAY, 3);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        vm.prank(people[11]); tp.quit(PID_MAY, 4);
        vm.warp(JUNE_START - 2 days); _drain();
        uint256 first = _quote(0, PID_JUNE); _eq(first, 110, "ceil CR over 11 effective members");
        for (uint256 i = 1; i < 11; ++i) _eq(_quote(i, PID_JUNE), first, "all ordinary payers share window-open base");
        _eq(tp.periodInfo(PID_JUNE).eligibleAtOpen, 11, "effective exit excluded from snapshot");
    }
}
