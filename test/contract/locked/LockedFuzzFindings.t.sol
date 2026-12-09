// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written by an independent author (Claude, Dec 9 2026). The builder may not edit it.
// Each test replays a short sequence the fuzzer found, so the finding stays fixed once fixed.
import {LockedBase} from "./LockedBase.sol";
import {CommunityHandler} from "./CommunityHandler.sol";
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

contract LockedFuzzFindingsTest is LockedBase {
    CommunityHandler internal h;

    function setUp() public {
        token = new DaiTestToken();
        _buildWithToken(_sizes44(), 1_760 * DAI, 24, 10_000_000 * DAI);
        _payInitAll();
        _to(APR_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_APRIL);
        _to(APR_START);
        h = new CommunityHandler(tp, token, keys);
    }

    /// Found Dec 9 (44 members). A claim is whitelisted in April. In the May premium window a few members miss,
    /// so May opens short and the secretary cures it inside the 24-hour window. The community is honest and
    /// nobody defects. At the April Stage 3 close, maintenance must finish (no member may be frozen out by
    /// CatchUpRequired), and the April claimant must be able to collect the full award (INV-1, INV-2).
    function testFound_CuredMayShortfallAfterAprilClaimMustNotFreezeCommunity() public {
        h.fileClaim(15563);   // day 1 of April: one covered member files, the secretary whitelists
        h.jumpTo(3, 964627);  // through the May premium window (a few members skip) to just after the April Stage 3 close
        _eq(bytes(h.violation()).length, 0, string.concat("community frozen: ", h.violation()));
        uint256 claimId = h.claimIdsFor(PID_APRIL)[0];
        uint32[] memory cl = tp.claimInfo(claimId).claimants;
        uint256 claimant = cl[0];
        (uint256 award, uint256 paid) = tp.claimantAward(PID_APRIL, claimant);
        _eq(award, 1_760 * DAI, "INV-1 broken: the April award is not the full CR");
        uint256 w = token.balanceOf(key(claimant));
        vm.prank(key(claimant)); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(key(claimant)) - w, award - paid, "INV-2 broken: the claimant could not collect the whole award");
    }
}
