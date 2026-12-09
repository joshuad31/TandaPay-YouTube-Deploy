// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written from the spec by an independent author (Claude, Dec 9 2026).
// Deterministic and fuzz checks for invariants that need a controlled setup:
//   P-2 the protocol never creates a shortfall (GP-07, GP-08): order inside a window never changes outcomes,
//       and an honest community (everyone pays, nobody defects) never sees a shortfall at any CR.
//   P-5 leaving never escapes a debt (GP-10): a leaver is debited like everyone else and is paid only after final debits.
//   INV-5 (Joshua, Dec 9 2026): "A paid-invalid member always has their premiums returned immediately for that period
//       because they failed to meet the eligibility requirements to receive coverage. Everyone whose premium is held
//       in escrow must be eligible to have their claim whitelisted." This supersedes trace T06 step 3's later release.
import {LockedBase} from "./LockedBase.sol";
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

interface IVmP { function snapshot() external returns (uint256); function revertTo(uint256) external returns (bool); }

contract LockedMoneyRulesTest is LockedBase {
    IVmP internal constant vp = IVmP(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant CR = 1_760 * DAI;

    function _start44(uint256 cr) internal {
        token = new DaiTestToken();
        _buildWithToken(_sizes44(), cr, 12, 1_000_000 * DAI);
        _payInitAll();
        _to(APR_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_APRIL);
        _to(APR_START);
    }

    function _stateHash() internal view returns (bytes32) {
        bytes memory acc;
        for (uint256 m = 1; m <= N; ++m) {
            TandaPay.MemberPosition memory p = tp.memberPosition(m);
            acc = abi.encode(acc, m, p.savings, p.held, p.queued, p.available, p.liveClaim, token.balanceOf(key(m)), uint8(p.status));
        }
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x,,) = tp.accounting();
        acc = abi.encode(acc, b, u, s, q, l, x, tp.periodInfo(PID_APRIL).balance, tp.periodInfo(PID_MAY).balance, tp.shortfallCount(), uint8(tp.baseState()), uint8(tp.overlay()));
        return keccak256(acc);
    }

    function _defectM(uint256 m, uint256 claimId) internal {
        uint256[] memory ids = new uint256[](1); ids[0] = claimId;
        uint256 nonce = tp.memberInfo(m).nonce + 1;
        vm.prank(key(m)); tp.defect(PID_APRIL, ids, nonce);
    }

    /// P-2: two defectors and three explicit finalizers act inside the same finalize window.
    /// Every member's outcome after the Stage 3 close is identical whichever order they act in.
    function testFuzz_P2_OrderInsideAWindowNeverChangesOutcomes(uint256 seed) public {
        _start44(CR);
        _to(APR_START + 2 days);
        uint256[] memory c = new uint256[](1); c[0] = 1;
        uint256 claimId = _fileAndWhitelist(PID_APRIL, c, "P2", uint64(APR_START + 1 days));
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_MAY);
        _to(MAY_START + 1 hours);
        // Pick 2 defectors and 3 finalizers among members 17..44 (subgroups of 5 or more), all distinct.
        uint256[5] memory who; uint256 n;
        for (uint256 i; n < 5 && i < 64; ++i) {
            uint256 m = 17 + uint256(keccak256(abi.encode(seed, i))) % 28; bool dup;
            for (uint256 j; j < n; ++j) if (who[j] == m) dup = true;
            if (!dup) who[n++] = m;
        }
        uint256 snap = vp.snapshot();
        _defectM(who[0], claimId); _defectM(who[1], claimId);
        _finalize(who[2], PID_APRIL, claimId); _finalize(who[3], PID_APRIL, claimId); _finalize(who[4], PID_APRIL, claimId);
        _to(MAY_START + 3 days);
        bytes32 a = _stateHash();
        vp.revertTo(snap);
        _finalize(who[4], PID_APRIL, claimId); _defectM(who[1], claimId); _finalize(who[3], PID_APRIL, claimId);
        _defectM(who[0], claimId); _finalize(who[2], PID_APRIL, claimId);
        _to(MAY_START + 3 days);
        _eq(_stateHash(), a, "P-2 broken: the order members act in within a window changed someone's outcome");
    }

    /// P-2: with everyone paying and nobody defecting, no shortfall ever appears and the claimant gets
    /// exactly the CR, whatever the CR (rounding must never make the CR look unmet).
    function testFuzz_P2_HonestCommunityNeverHasAShortfall(uint96 rawCR) public {
        uint256 cr = 44 + uint256(rawCR) % (100_000 * DAI);
        _start44(cr);
        _to(APR_START + 2 days);
        uint256[] memory c = new uint256[](1); c[0] = 9;
        _fileAndWhitelist(PID_APRIL, c, "P2h", uint64(APR_START + 1 days));
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_MAY);
        _to(MAY_START + 3 days);
        _eq(tp.shortfallCount(), 0, "P-2 broken: a shortfall appeared with no defection and no missed payment");
        _check(tp.overlay() == TandaPay.Overlay.NONE, "P-2 broken: an emergency opened in an honest community");
        _eq(_collect(9, PID_APRIL), cr, "INV-1: the claimant receives exactly the CR");
    }

    /// P-5: a member quits mid-period while a claim is open. A subgroup-mate defects in the finalize window.
    /// The quitter was covered for April, so they share April's defector shortfall like everyone else,
    /// receive nothing of their savings before the April Stage 3 close, and then only what remains.
    function testP5_LeaverSharesFinalDebitsBeforeRelease() public {
        _start44(CR);
        uint256 quitter = 43; uint256 defector = 44; uint256 peer = 42; // subgroup 9 (members 38..44)
        _to(APR_START + 2 days);
        uint256[] memory c = new uint256[](1); c[0] = 1;
        uint256 claimId = _fileAndWhitelist(PID_APRIL, c, "P5", uint64(APR_START + 1 days));
        uint256 saved = tp.memberInfo(quitter).savings;
        _eq(saved, tp.savingsTarget(), "precondition: quitter's savings are full");
        uint256 w0 = token.balanceOf(key(quitter));
        _to(APR_START + 5 days);
        uint256 qn = tp.memberInfo(quitter).nonce + 1;
        vm.prank(key(quitter)); tp.quit(PID_APRIL, qn);
        _eq(token.balanceOf(key(quitter)), w0, "P-5 broken: the leaver was paid at the moment of quitting");
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) if (m != quitter) _payId(m, PID_MAY);
        _to(MAY_START + 1 hours);
        _defectM(defector, claimId);
        _to(MAY_START + 3 days - 1);
        _eq(token.balanceOf(key(quitter)), w0, "P-5 broken: the leaver was paid before the final debits of their last covered period");
        uint256 peerBefore = tp.memberInfo(peer).savings;
        _to(MAY_START + 3 days);
        _to(MAY_START + 4 days);
        uint256 received = token.balanceOf(key(quitter)) - w0;
        uint256 peerDebit = peerBefore - tp.memberInfo(peer).savings;
        _check(peerDebit > 0, "precondition: the defector's April shortfall was cured from subgroup savings");
        _check(received < saved, "P-5 broken: the leaver escaped the April shortfall that staying members paid");
        _check(saved - received <= peerDebit, "P-5 broken: the leaver paid more than a staying peer");
    }

    /// INV-5: subgroup 1 has exactly 4 members. Member 4 skips May, so subgroup 1 is invalid at the May
    /// Stage 1 close and members 1-3 are paid-invalid. Their May premiums must come back at that close,
    /// not at the end of the contentious period, and no premium of an uncovered member may stay in escrow.
    function testINV5_PaidInvalidPremiumReturnedImmediately() public {
        _start44(CR);
        _to(MAY_START - 2 days);
        uint256[] memory paidBase = new uint256[](4);
        for (uint256 m = 1; m <= N; ++m) if (m != 4) { (uint256 base,,,) = tp.premiumQuote(m, PID_MAY); if (m < 4) paidBase[m] = base; _payId(m, PID_MAY); }
        uint256[] memory w = new uint256[](4);
        for (uint256 m = 1; m <= 3; ++m) w[m] = token.balanceOf(key(m));
        _to(MAY_START);
        _to(MAY_START + 1 hours);
        for (uint256 m = 1; m <= 3; ++m) {
            _check(!tp.isCovered(PID_MAY, m), "precondition: members 1-3 are not covered for May (subgroup 1 invalid)");
            _eq(tp.contribution(PID_MAY, m).base, 0, "INV-5 broken: an uncovered member's premium is still held in the May escrow");
            uint256 back = token.balanceOf(key(m)) - w[m] + tp.memberPosition(m).available;
            _check(back >= paidBase[m], "INV-5 broken: a paid-invalid member's premium was not returned at the Stage 1 close");
            _eq(tp.memberPosition(m).held, 0, "INV-5 broken: a paid-invalid premium is being held instead of returned");
        }
        if (tp.periodInfo(PID_MAY).coveredN != 0) for (uint256 m = 5; m <= N; ++m) if (tp.contribution(PID_MAY, m).base > 0) _check(tp.isCovered(PID_MAY, m), "INV-5 broken: a premium in escrow belongs to a member who is not eligible");
    }

    /// INV-5: a member pays the May premium early in the window, then leaves before May starts. They are not
    /// covered in May, so their May premium may not stay in the May escrow: it must come back to them.
    function testINV5_LeaverWhoPrepaidNextPeriodGetsThePremiumBack() public {
        _start44(CR);
        uint256 leaver = 29; // subgroup 7 has 6 members, so the exit is graceful
        _to(MAY_START - 3 days + 1 hours);
        uint256 w0 = token.balanceOf(key(leaver));
        uint256 paid = _payId(leaver, PID_MAY);
        uint256 base = tp.contribution(PID_MAY, leaver).base;
        _check(base > 0, "precondition: the leaver's May base premium is in the May escrow");
        uint256 qn = tp.memberInfo(leaver).nonce + 1;
        vm.prank(key(leaver)); tp.quit(PID_APRIL, qn);
        for (uint256 m = 1; m <= N; ++m) if (m != leaver) _payId(m, PID_MAY);
        _to(MAY_START + 1 hours);
        _check(!tp.isCovered(PID_MAY, leaver), "precondition: the leaver is not covered in May");
        _eq(tp.contribution(PID_MAY, leaver).base, 0, "INV-5 broken: a leaver's prepaid May premium stays in the May escrow although they are not covered in May");
        uint256 back = token.balanceOf(key(leaver)) + tp.memberPosition(leaver).available + tp.memberPosition(leaver).held + tp.memberPosition(leaver).queued;
        _check(back + paid >= w0 + base, "INV-5 broken: the leaver's prepaid May premium was not returned or credited to them");
    }
}
