// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written from the spec by an independent author (Claude, Dec 9 2026).
// Source: docs/TANDAPAY-WORKED-TRANSACTION-TRACES.md, traces T01, T02, T03, T11.1 (Layer 1).
// Expected numbers come from the trace, not from running the code.
// Calendar mapping: the trace's February initialization period is March 2027 here, and the
// trace's first covered month is April 2027. All amounts are raw token units, as in the trace.
// Superseded trace steps are noted inline and left out (e.g. T01 step 2: partial payment now reverts, ruling R-3).
import {LockedBase} from "./LockedBase.sol";
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

contract LockedTracesLayer1Test is LockedBase {
    function _f16(uint256 cr) internal {
        token = new DaiTestToken();
        _buildWithToken(_sizesF16(), cr, 12, 1_000_000);
    }

    function _bucketsEq(uint256 eb, uint256 eu, uint256 es, uint256 eq, uint256 el, uint256 ef, uint256 eo, string memory where) internal view {
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = tp.accounting();
        _eq(b, eb, string.concat(where, ": B")); _eq(u, eu, string.concat(where, ": U")); _eq(s, es, string.concat(where, ": S"));
        _eq(q, eq, string.concat(where, ": Q")); _eq(l, el, string.concat(where, ": L")); _eq(x, 0, string.concat(where, ": X"));
        _eq(f, ef, string.concat(where, ": F")); _eq(o, eo, string.concat(where, ": O"));
        _eq(token.balanceOf(address(tp)), eb, string.concat(where, ": token balance equals B"));
    }

    /// T01 steps 1, 3, 5, 6.
    function _t01() internal {
        _f16(1_600);
        _eq(tp.originalPremium(), 100, "T01 original premium ceil(1600/16)=100");
        _eq(tp.savingsTarget(), 120, "T01 savings target ceil(6*100/5)=120");
        _eq(tp.firstInitPayment(), 110, "T01 newcomer savings payment ceil(11*100/10)=110 (E-4)");
        _bucketsEq(0, 0, 0, 0, 0, 0, 0, "T01.1 after initialize");
        for (uint256 m = 1; m <= 16; ++m) _eq(_payId(m, PID_MARCH), 110, "T01.3 savings-only first payment 110");
        _bucketsEq(1_760, 0, 1_760, 0, 0, 1_760, 0, "T01.3");
        _to(APR_START - 2 days);
        for (uint256 m = 1; m <= 16; ++m) _eq(_payId(m, PID_APRIL), 110, "T01.5 second payment 100 base + 10 savings");
        _to(APR_START); _drain();
        _eq(tp.periodInfo(PID_APRIL).balance, 1_600, "T01.6 first covered escrow holds the CR");
        _bucketsEq(3_520, 1_600, 1_920, 0, 0, 3_520, 0, "T01.6");
        _check(tp.baseState() == TandaPay.BaseState.DEFAULT, "T01.6 DEFAULT after Stage 1 close");
        _check(tp.overlay() == TandaPay.Overlay.NONE, "T01.6 no overlay");
    }

    function testT01_InitializationAndFirstTwoPayments() public { _t01(); }

    /// T01 step 7: eight founders in two groups of four cannot start a community (GP-12).
    function testT01_TwoSubgroupsCannotStart() public {
        token = new DaiTestToken();
        bool ok;
        try this.initTwoGroupsOfFour() { ok = true; } catch { ok = false; }
        _check(!ok, "T01.7 a community with only two valid subgroups must not activate");
    }
    function initTwoGroupsOfFour() external {
        uint256[] memory sizes = new uint256[](2); sizes[0] = 4; sizes[1] = 4;
        _buildWithToken(sizes, 800, 12, 1_000_000);
        _check(tp.baseState() == TandaPay.BaseState.INITIALIZED || tp.baseState() == TandaPay.BaseState.DEFAULT, "activated");
    }

    /// T02: ordinary no-claim cycle. Each member's April premium (100) is refunded at
    /// the April Stage 3 close, and not before. (The trace shows A19 withdrawal; Joshua's
    /// Dec 8 ruling accepts wallet-push refunds, so either AVAILABLE or PAID is accepted.)
    function testT02_NoClaimCycleRefundsAtStage3Close() public {
        _t01();
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= 16; ++m) _eq(_payId(m, PID_MAY), 100, "May premium is base 100, savings already full");
        _to(MAY_START); _drain();
        _to(MAY_START + 3 days - 1); _drain();
        for (uint256 id = 1; id <= tp.refundCount(); ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            if (r.sourcePeriodId == PID_APRIL) _check(r.status != TandaPay.RefundStatus.AVAILABLE && r.status != TandaPay.RefundStatus.PAID, "T02 no April refund before Stage 3 close");
        }
        uint256[] memory before = new uint256[](17);
        for (uint256 m = 1; m <= 16; ++m) before[m] = token.balanceOf(key(m));
        _to(MAY_START + 3 days); _drain();
        uint256[] memory credited = new uint256[](17);
        for (uint256 id = 1; id <= tp.refundCount(); ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            if (r.sourcePeriodId != PID_APRIL) continue;
            _check(r.status == TandaPay.RefundStatus.AVAILABLE || r.status == TandaPay.RefundStatus.PAID, "T02 April refund payable at Stage 3 close");
            credited[r.memberId] += r.amount;
            if (r.status == TandaPay.RefundStatus.AVAILABLE) {
                uint256[] memory ids = new uint256[](1); ids[0] = id;
                vm.prank(key(r.memberId)); tp.withdrawRefund(ids, r.amount);
            }
        }
        for (uint256 m = 1; m <= 16; ++m) {
            _eq(credited[m], 100, "T02 each member's April refund is exactly 100");
            _eq(token.balanceOf(key(m)) - before[m], 100, "T02 each wallet receives exactly 100");
        }
        _eq(tp.periodInfo(PID_APRIL).balance, 0, "T02 April escrow emptied; refund not duplicated in U and Q");
        (uint256 b,,,,,, uint256 f, uint256 o) = tp.accounting();
        _eq(f, o + b, "T02 F = O + B");
        _eq(o, 1_600, "T02 outflows are exactly the 16 refunds");
    }

    /// T03: explicit and silent finalization, full payout once.
    function testT03_SilenceFinalizesAndClaimantPaidFullCR() public {
        _t01();
        _to(APR_START + 11 days);
        uint256[] memory a = new uint256[](1); a[0] = 1;
        uint256 claimId = _fileAndWhitelist(PID_APRIL, a, "T03", uint64(APR_START + 10 days));
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= 16; ++m) _payId(m, PID_MAY);
        _to(MAY_START); _drain();
        _to(MAY_START + 12 hours);
        for (uint256 m = 1; m <= 8; ++m) _finalize(m, PID_APRIL, claimId);
        _check(tp.contribution(PID_APRIL, 1).finalized, "T03.1 explicit finalize recorded");
        // T03.4: a finalized member cannot then defect.
        uint256[] memory ids = new uint256[](1); ids[0] = claimId;
        uint256 n2 = tp.memberInfo(2).nonce + 1;
        vm.prank(key(2));
        try tp.defect(PID_APRIL, ids, n2) { revert("T03.4 finalized member must not be able to defect"); }
        catch (bytes memory err) { _eq(bytes4(err), TandaPay.AlreadyFinalized.selector, "T03.4 ALREADY_FINALIZED"); }
        _to(MAY_START + 3 days); _drain();
        for (uint256 m = 9; m <= 16; ++m) _check(tp.contribution(PID_APRIL, m).finalized || tp.contribution(PID_APRIL, m).finalizedReserve > 0 || tp.periodInfo(PID_APRIL).claimSettled, "T03.3 silent members finalize at Stage 3 close");
        (uint256 award,) = tp.claimantAward(PID_APRIL, 1);
        _eq(award, 1_600, "T03.3 claimant award is the full CR");
        uint256 got = _collect(1, PID_APRIL);
        (, uint256 paid) = tp.claimantAward(PID_APRIL, 1);
        _eq(got + 0, 1_600, "T03.3 claimant receives the full 1,600 once");
        _eq(paid, 1_600, "T03.3 award recorded as paid");
        vm.prank(key(1));
        try tp.claimPayout(PID_APRIL) { revert("T03.4 a second payout must revert"); } catch {}
        (uint256 b,,,, uint256 l,, uint256 f, uint256 o) = tp.accounting();
        _eq(l, 0, "T03 no claim liability left");
        _eq(f, o + b, "T03 F = O + B");
    }

    /// T11.1: one claim, three claimants, CR 1,001: awards 334, 334, 333 (residue to lowest IDs).
    function testT11_1_ThreeClaimantsDeterministicRounding() public {
        _f16(1_001);
        _payInitAll();
        _to(APR_START - 2 days);
        for (uint256 m = 1; m <= 16; ++m) _payId(m, PID_APRIL);
        _to(APR_START); _drain();
        _to(APR_START + 11 days);
        uint256[] memory c = new uint256[](3); c[0] = 1; c[1] = 2; c[2] = 3;
        _fileAndWhitelist(PID_APRIL, c, "T11.1", uint64(APR_START + 10 days));
        _to(MAY_START - 2 days);
        for (uint256 m = 1; m <= 16; ++m) _payId(m, PID_MAY);
        _to(MAY_START + 3 days); _drain();
        (,,,, uint256 lReserved,,,) = tp.accounting();
        _eq(lReserved, 1_001, "T11.1 full CR 1,001 reserved as claim liability (A20 reduces L by exactly 1,001)");
        (uint256 a1,) = tp.claimantAward(PID_APRIL, 1);
        (uint256 a2,) = tp.claimantAward(PID_APRIL, 2);
        (uint256 a3,) = tp.claimantAward(PID_APRIL, 3);
        _eq(a1, 334, "T11.1 A award 334"); _eq(a2, 334, "T11.1 B award 334"); _eq(a3, 333, "T11.1 C award 333");
        _eq(_collect(3, PID_APRIL), 333, "T11.1 C paid 333");
        _eq(_collect(1, PID_APRIL), 334, "T11.1 A paid 334");
        _eq(_collect(2, PID_APRIL), 334, "T11.1 B paid 334");
        (,,,, uint256 l,,,) = tp.accounting();
        emit log_named_uint("T11.1 L after all three paid", l);
        _eq(l, 0, "T11.1 liability fully paid; the 7-unit premium excess (16 x 63 = 1,008) must not stay in L");
        // The excess stays in the source escrow and is refunded (GP-07; section 1: post-award surplus refund).
        _to(JUNE_START - 2 days);
        for (uint256 m = 1; m <= 16; ++m) _payId(m, PID_JUNE);
        _to(JUNE_START + 3 days);
        uint256 surplus;
        for (uint256 id = 1; id <= tp.refundCount(); ++id) { TandaPay.Refund memory r = tp.refundInfo(id); if (r.sourcePeriodId == PID_APRIL) surplus += r.amount; }
        _eq(surplus, 7, "T11.1 the 7-unit April excess is refunded to members");
    }
}
