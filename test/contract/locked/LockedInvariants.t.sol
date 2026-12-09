// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written from the spec by an independent author (Claude, Dec 9 2026).
// The nine invariants Joshua confirmed on Dec 9 2026, checked by the fuzzer after every step:
//   INV-1 full coverage requirement   INV-2 funded claim always collectable   INV-3 fracture end releases all
//   INV-4 queued <= 3 periods (C(k+3) = Stage 3 close of period k+3)
//   P-1 every token accounted for   P-2 protocol never creates a shortfall (see LockedP2OrderIndependence)
//   P-3 defector leaves whole at once   P-4 no member pays more than owed   P-5 leaving never escapes a debt
//   INV-5 (Dec 9) everyone whose premium is held in escrow is eligible to have their claim whitelisted;
//         a paid-invalid premium is returned immediately for that period, never held
// The test keeps its own books in CommunityHandler; it never relies on the contract's auditLedger().
import {LockedBase} from "./LockedBase.sol";
import {CommunityHandler} from "./CommunityHandler.sol";
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

struct FuzzSelector { address addr; bytes4[] selectors; }

interface IVmSnap { function snapshot() external returns (uint256); function revertTo(uint256) external returns (bool); function prank(address) external; }

abstract contract LockedInvariantSuite is LockedBase {
    CommunityHandler internal h;
    IVmSnap internal constant vs = IVmSnap(address(uint160(uint256(keccak256("hevm cheat code")))));

    function _sizes() internal pure virtual returns (uint256[] memory);
    function _cr() internal pure virtual returns (uint256);

    function setUp() public {
        token = new DaiTestToken();
        _buildWithToken(_sizes(), _cr(), 24, 10_000_000 * DAI);
        _payInitAll();
        _to(APR_START - 2 days);
        for (uint256 m = 1; m <= N; ++m) _payId(m, PID_APRIL);
        _to(APR_START);
        h = new CommunityHandler(tp, token, keys);
    }

    function targetContracts() public view returns (address[] memory t) { t = new address[](1); t[0] = address(h); }
    function targetSelectors() public view returns (FuzzSelector[] memory s) {
        bytes4[] memory sel = new bytes4[](13);
        sel[0] = CommunityHandler.passTime.selector; sel[1] = CommunityHandler.jumpTo.selector; sel[2] = CommunityHandler.jumpTo.selector;
        sel[3] = CommunityHandler.payRound.selector; sel[4] = CommunityHandler.payRound.selector; sel[5] = CommunityHandler.payOne.selector;
        sel[6] = CommunityHandler.fileClaim.selector; sel[7] = CommunityHandler.defect.selector; sel[8] = CommunityHandler.finalize.selector;
        sel[9] = CommunityHandler.collect.selector; sel[10] = CommunityHandler.withdraw.selector; sel[11] = CommunityHandler.quit.selector;
        sel[12] = CommunityHandler.inject.selector;
        s = new FuzzSelector[](1); s[0] = FuzzSelector(address(h), sel);
    }

    function _settled() internal view returns (bool) {
        (,,,,, bool active) = tp.maintenanceProgress();
        return tp.pendingSteps() == 0 && !active && !tp.pendingTime();
    }

    /// Rules checked inside actions: P-3, P-4, P-5, GP-08, INV-1 (whole-award payouts), keeper health.
    function invariant_actionsBrokeNoRule() public view {
        string memory v = h.violation();
        if (bytes(v).length != 0) revert(v);
    }

    /// INV-1: outside a finalize window and with no open emergency, the current escrow holds the full CR,
    /// and every settled claim period's awards add up to exactly its CR.
    function invariant_INV1_fullCoverageRequirement() public view {
        if (tp.baseState() == TandaPay.BaseState.TERMINATED || !_settled()) return;
        if (tp.overlay() == TandaPay.Overlay.NONE) {
            uint256 last = tp.lastMonthPeriodId();
            bool inFinalizeWindow = last != 0 && block.timestamp < _stage3End(last);
            TandaPay.Period memory p = tp.periodInfo(tp.currentPeriodId());
            if (!inFinalizeWindow && p.s1Closed && !p.s3Closed && !p.savingsOnly && p.cr != 0)
                _check(p.balance + p.claimReserved >= p.cr, "INV-1 broken: active coverage without the full CR in escrow and no emergency open");
        }
        for (uint256 i; i < h.claimPeriodCount(); ++i) {
            uint256 pid = h.claimPeriods(i);
            TandaPay.Period memory p = tp.periodInfo(pid);
            if (!p.claimSettled) continue;
            uint256[] memory ids = h.claimIdsFor(pid); uint256 sum;
            uint256[] memory seen = new uint256[](N + 1);
            for (uint256 j; j < ids.length; ++j) {
                uint32[] memory cl = tp.claimInfo(ids[j]).claimants;
                for (uint256 k; k < cl.length; ++k) { if (seen[cl[k]] != 0) continue; seen[cl[k]] = 1; (uint256 a,) = tp.claimantAward(pid, cl[k]); sum += a; }
            }
            _eq(sum, p.cr, "INV-1 broken: a settled claim period's awards do not add up to its full CR");
        }
    }

    /// INV-2: a funded award never shrinks and can always be collected in full, termination included.
    function invariant_INV2_fundedClaimAlwaysCollectable() public {
        for (uint256 i; i < h.claimPeriodCount(); ++i) {
            uint256 pid = h.claimPeriods(i);
            for (uint256 m = 1; m <= N; ++m) {
                uint256 rec = h.fundedAward(pid, m);
                if (rec == 0) continue;
                (uint256 award, uint256 paid) = tp.claimantAward(pid, m);
                _check(award >= rec, tp.baseState() == TandaPay.BaseState.TERMINATED ? "INV-2 broken: a funded award shrank when the community terminated" : "INV-2 broken: a funded award shrank in a live community");
                if (paid >= award) continue;
                uint256 snap = vs.snapshot();
                uint256 before = token.balanceOf(key(m));
                vs.prank(key(m));
                bool ok; try tp.claimPayout(pid) { ok = true; } catch { ok = false; }
                uint256 got = token.balanceOf(key(m)) - before;
                vs.revertTo(snap);
                _check(ok, "INV-2 broken: a funded award cannot be collected");
                _eq(got, award - paid, "INV-2 broken: collecting a funded award paid less than the whole award");
            }
        }
    }

    /// INV-3: once a fracture has ended (or the community is not fractured), no refund is left queued.
    function invariant_INV3_fractureEndReleasesAllQueued() public view {
        if (tp.baseState() == TandaPay.BaseState.FRACTURED || !_settled()) return;
        uint256 count = tp.refundCount();
        for (uint256 id = 1; id <= count; ++id)
            _check(tp.refundInfo(id).status != TandaPay.RefundStatus.QUEUED, "INV-3 broken: a refund is still queued after the fracture ended");
    }

    /// INV-4: a refund queued from period k is payable by C(k+3), the Stage 3 close of period k+3.
    function invariant_INV4_queuedAtMostThreePeriods() public view {
        if (!_settled()) return;
        uint256 count = tp.refundCount();
        for (uint256 id = 1; id <= count; ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            if (r.status != TandaPay.RefundStatus.QUEUED) continue;
            _check(block.timestamp < _stage3End(r.sourcePeriodId + 3), "INV-4 broken: a refund is still queued after C(k+3)");
        }
    }

    /// INV-5: once a period's coverage is active, every premium held in its escrow belongs to a covered, claim-eligible member,
    /// and no paid-invalid premium is held back.
    function invariant_INV5_escrowHoldsOnlyEligiblePremiums() public view {
        if (tp.baseState() == TandaPay.BaseState.TERMINATED || !_settled()) return;
        uint256 cur = tp.currentPeriodId();
        for (uint256 k; k < 2; ++k) {
            uint256 pid = cur - k;
            if (pid == 0 || !tp.periodInfo(pid).s1Closed || tp.periodInfo(pid).coveredN == 0) continue; // coverage not yet active (e.g. a premium emergency window is open)
            for (uint256 m = 1; m <= N; ++m)
                if (tp.contribution(pid, m).base > 0 && !tp.isCovered(pid, m)) {
                    uint8 st = uint8(tp.memberInfo(m).status);
                    revert(string.concat("INV-5 broken: a premium held in escrow belongs to a member who is not eligible for coverage (",
                        k == 0 ? "current" : "previous", " period, member status ", _u(st), ")"));
                }
        }
        uint256 count = tp.refundCount();
        for (uint256 id = 1; id <= count; ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            _check(!(r.status == TandaPay.RefundStatus.HELD && r.refundClass == TandaPay.Cause.PAID_INVALID), "INV-5 broken: a paid-invalid premium is held instead of returned immediately");
        }
    }

    function _u(uint256 v) internal pure returns (string memory r) { if (v == 0) return "0"; while (v != 0) { r = string.concat(string(abi.encodePacked(bytes1(uint8(48 + v % 10)))), r); v /= 10; } }

    /// P-1: every token is accounted for, by the test's own books and by record-level sums.
    function invariant_P1_everyTokenAccountedFor() public view {
        uint256 bal = token.balanceOf(address(tp));
        _eq(bal, h.tpStart() + h.ghostIn() - h.ghostOut(), "P-1 broken: contract balance differs from money in minus money out");
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = tp.accounting();
        _eq(b, bal, "P-1 broken: B differs from the real token balance");
        _eq(b, u + s + q + l + x, "P-1 broken: B != U + S + Q + L + X");
        _eq(f, o + b, "P-1 broken: F != O + B");
        _eq(x, 0, "P-1 broken: stranded tokens appeared without a stray transfer");
        uint256 sumS; for (uint256 m = 1; m <= N; ++m) sumS += tp.memberInfo(m).savings;
        _eq(s, sumS, "P-1 broken: S differs from the sum of members' savings");
        if (!_settled()) return; // a paged return job holds money in transit between escrow and members
        uint256 sumQ;
        for (uint256 m = 1; m <= N; ++m) { TandaPay.MemberPosition memory pos = tp.memberPosition(m); sumQ += pos.held + pos.queued + pos.available + pos.terminalCredit; }
        _eq(q, sumQ, "P-1 broken: Q differs from the sum of members' held, queued, available refunds and terminal credits");
    }

    /// P-4: no member is left owing an allowance or charged outside a premium.
    function invariant_P4_noStrayAllowance() public view {
        for (uint256 m = 1; m <= N; ++m) _eq(token.allowance(key(m), address(tp)), 0, "P-4 broken: a member's allowance was left open");
    }

    /// Proves the fuzzer actually played: logs how many of each action succeeded.
    function afterInvariant() public {
        emit log_named_uint("premiums paid", h.nPremiums()); emit log_named_uint("premiums skipped", h.nSkips());
        emit log_named_uint("claims whitelisted", h.nClaims()); emit log_named_uint("defections", h.nDefects());
        emit log_named_uint("explicit finalizations", h.nFinalizes()); emit log_named_uint("claim payouts", h.nPayouts());
        emit log_named_uint("refund withdrawals", h.nWithdrawals()); emit log_named_uint("quits", h.nQuits());
        emit log_named_uint("injections", h.nInjections()); emit log_named_uint("time moves", h.nTimeMoves());
        emit log_named_uint("failed calls", h.nFailedCalls());
        // Counts are logged per run; a short run of no-op calls is legitimate, so it is not a failure.
    }
}

/// The default community: 44 members in subgroups [4,4,4,4,5,5,5,6,7], 40 DAI base, 1,760 DAI CR.
/// forge-config: default.invariant.runs = 24
/// forge-config: default.invariant.depth = 60
/// forge-config: default.invariant.fail-on-revert = false
/// forge-config: default.invariant.shrink-run-limit = 200
contract LockedInvariants44Test is LockedInvariantSuite {
    function _sizes() internal pure override returns (uint256[] memory) { return _sizes44(); }
    function _cr() internal pure override returns (uint256) { return 1_760 * DAI; }
}

/// The member cap: 70 members in 14 subgroups of 5, 100 DAI base, 7,000 DAI CR.
/// forge-config: default.invariant.runs = 24
/// forge-config: default.invariant.depth = 60
/// forge-config: default.invariant.fail-on-revert = false
/// forge-config: default.invariant.shrink-run-limit = 200
contract LockedInvariants70Test is LockedInvariantSuite {
    function _sizes() internal pure override returns (uint256[] memory) { return _sizes70(); }
    function _cr() internal pure override returns (uint256) { return 7_000 * DAI; }
}
