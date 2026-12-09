// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written from the spec by an independent author (Claude, Dec 9 2026).
// INV-2 (confirmed by Joshua): a funded whitelisted claim can always be collected, termination included.
// Spec: GP-21 ("the claimant keeps everything already finalized toward the claim"), I-15, section 5 step 5.
// Expected RED on the Dec 8 build (reproduces the independent review's termination finding); Layer 4 turns it green.
import {LockedBase} from "./LockedBase.sol";
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

contract LockedINV2TerminationTest is LockedBase {
    uint256 internal constant CR = 1_760 * DAI;

    function _fundedUncollectedClaim() internal returns (uint256 claimant) {
        token = new DaiTestToken();
        _buildWithToken(_sizes44(), CR, 12, 1_000_000 * DAI);
        _payInitAll();
        _to(APR_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_APRIL);
        _to(APR_START); _drain();
        claimant = 5;
        _to(APR_START + 2 days);
        uint256[] memory c = new uint256[](1); c[0] = claimant;
        _fileAndWhitelist(PID_APRIL, c, "INV2", uint64(APR_START + 1 days));
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_MAY);
        _to(MAY_START + 3 days); _drain();
        (uint256 award, uint256 paid) = tp.claimantAward(PID_APRIL, claimant);
        _eq(award, CR, "precondition: claim funded at the full CR");
        _eq(paid, 0, "precondition: claimant has not collected");
    }

    /// Control: a live community pays the funded award.
    function testINV2_LiveCommunityPaysFundedAward() public {
        uint256 c = _fundedUncollectedClaim();
        _eq(_collect(c, PID_APRIL), CR, "live community pays the whole award");
    }

    /// Nobody pays June; the community terminates structurally at the June Stage 1 close.
    /// The claimant, who never collected, must still receive the whole funded award.
    function testINV2_FundedAwardSurvivesStructuralTermination() public {
        uint256 c = _fundedUncollectedClaim();
        _to(JUNE_START); _drain();
        _to(JUNE_START + 1 hours); _drain();
        _check(tp.baseState() == TandaPay.BaseState.TERMINATED, "precondition: community terminated (no June premiums)");
        (uint256 award, uint256 paid) = tp.claimantAward(PID_APRIL, c);
        _eq(award, CR, "INV-2: the funded award is still visible after termination");
        _eq(paid, 0, "INV-2: nothing paid yet");
        uint256 got;
        vm.prank(key(c));
        try tp.claimPayout(PID_APRIL) { got = CR; } catch (bytes memory err) {
            if (bytes4(err) == TandaPay.NoEntitlement.selector) revert("INV-2 broken: claimPayout reverts NoEntitlement after termination");
            revert("INV-2 broken: claimPayout reverts after termination");
        }
        (, paid) = tp.claimantAward(PID_APRIL, c);
        _eq(paid, CR, "INV-2: the whole award is paid after termination");
        (,,,, uint256 l,,,) = tp.accounting();
        _eq(l, 0, "INV-2: no claim liability left behind");
    }
}
