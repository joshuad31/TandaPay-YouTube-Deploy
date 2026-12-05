// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract GasTest is BaseTest {
    event log_named_uint(string key, uint256 value);
    uint256 internal constant MEMBERS = 70;
    uint256 internal constant GROUPS = 14;
    uint256 internal constant MONTHS = 36;
    uint256 internal constant FIRST = APR_START - 31 days;
    uint256 internal constant BASE_TX_GAS_CAP = 16_777_216;

    function calendar40() internal pure returns (TandaPay.MonthConfig[] memory c) { c = _calendarN(40); }
    function underCap(uint256 gasUsed, string memory what) internal { emit log_named_uint(what, gasUsed); _le(gasUsed, BASE_TX_GAS_CAP, "write exceeds Base transaction cap"); }
    function under5m(uint256 gasUsed, string memory what) internal { emit log_named_uint(what, gasUsed); _le(gasUsed, 5_000_000, "write exceeds 5M target"); }
    // Measured exception: 70 active members after 36 months; see review/GAS-REPORT-70.md.
    function underMeasuredException(uint256 gasUsed, string memory what, uint256 exceptionCap) internal { emit log_named_uint(what, gasUsed); _le(gasUsed, exceptionCap, "write exceeds documented measured exception"); }
    function payMeasured(address who, uint256 periodId, uint256 amount, uint256 nonce) internal returns (uint256 used) {
        _approve(who, amount); uint256 before = gasleft();
        vm.prank(who); tp.payPremium(periodId, amount, nonce, new uint256[](0), false);
        used = before - gasleft();
    }
    function injectOpenCurrent(uint256 nonce) internal {
        if (uint256(tp.overlay()) == 0) return;
        uint256 current = tp.currentPeriodId();
        for (uint256 id = 1; id <= tp.shortfallCount(); ++id) {
            TandaPay.Shortfall memory sf = tp.shortfallInfo(id);
            if (sf.open && sf.escrowId == current) { _approve(address(uint160(0x1000)), sf.residual); vm.prank(address(uint160(0x1000))); tp.injectShortfall(id, sf.residual, nonce); return; }
        }
    }

    function testFullyActive70CommunityLongHistoryWritesStayBounded() public {
        _deploy();
        TandaPay.MonthConfig[] memory calendar = calendar40();
        TandaPay.MemberConfig[] memory r = new TandaPay.MemberConfig[](MEMBERS);
        TandaPay.SubgroupConfig[] memory g = new TandaPay.SubgroupConfig[](GROUPS);
        for (uint256 i; i < MEMBERS; ++i) {
            address a = address(uint160(0x1000 + i)); token.mint(a, 1_000_000_000_000);
            r[i] = TandaPay.MemberConfig(a, i / 5 + 1, keccak256(abi.encode("pledge", i)));
        }
        for (uint256 i; i < GROUPS; ++i) g[i] = TandaPay.SubgroupConfig(i * 5 + 1, keccak256(abi.encode("sg", i)));
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        vm.warp(FIRST + 10 days);
        TandaPay.MonthConfig[] memory initialCalendar = new TandaPay.MonthConfig[](24);
        for (uint256 i; i < 24; ++i) initialCalendar[i] = calendar[i];
        uint256 beforeInit = gasleft(); _initialize(7000, "UTC", successors, r, g, initialCalendar, MARCH);
        emit log_named_uint("bootstrap total gas across setup calls", beforeInit - gasleft());
        tp.appendNextCalendarMonths(14); tp.appendNextCalendarMonths(2);

        uint256 maxInitPay; uint256 maxPay; uint256 maxSync;
        for (uint256 i; i < MEMBERS; ++i) { uint256 used = payMeasured(r[i].key, PID_MARCH, tp.firstInitPayment(), 1); if (used > maxInitPay) maxInitPay = used; }
        underCap(maxInitPay, "max initialization premium gas"); under5m(maxInitPay, "max initialization premium gas target");
        uint256[MEMBERS] memory nonces; for (uint256 i; i < MEMBERS; ++i) nonces[i] = 1;

        for (uint256 month = 1; month < MONTHS; ++month) {
            uint256 periodId = PID_MARCH + month;
            vm.warp(calendar[month].start - 2 days);
            for (uint256 i; i < MEMBERS; ++i) {
                if (i == month % MEMBERS) continue;
                ++nonces[i]; uint256 amount = _quote(i, periodId) + (i == 0 ? 7 : 0);
                uint256 used = payMeasured(r[i].key, periodId, amount, nonces[i]); if (used > maxPay) maxPay = used;
            }
            vm.warp(calendar[month].start);
            uint256 beforeSync = gasleft(); bool complete = tp.syncTime(64); uint256 syncGas = beforeSync - gasleft(); if (syncGas > maxSync) maxSync = syncGas;
            if (!complete) revert("monthly catch-up incomplete");
            if (uint256(tp.overlay()) != 0) { ++nonces[0]; injectOpenCurrent(nonces[0]); }
        }
        underCap(maxPay, "max ordinary premium gas"); underMeasuredException(maxPay, "max ordinary premium gas target", 14_000_000);
        underCap(maxSync, "max monthly sync gas"); under5m(maxSync, "max monthly sync gas target");
        _eq(tp.memberCount(), MEMBERS, "all 70 remain in population"); _check(tp.refundCount() >= MONTHS, "overpayment refund history"); _check(tp.shortfallCount() >= MONTHS - 1, "shortfall history");

        uint256 claimPeriod = PID_MARCH + MONTHS - 1;
        vm.warp(calendar[MONTHS - 1].start + 1 days);
        address[] memory co = new address[](1); co[0] = r[2].key;
        uint256 beforeClaim = gasleft(); ++nonces[1]; vm.prank(r[1].key);
        tp.fileClaimCommitment(_claimInput(claimPeriod, uint64(block.timestamp), co, keccak256("e1"), 1, keccak256("f1"), nonces[1]));
        underCap(beforeClaim - gasleft(), "co-claim filing gas"); under5m(beforeClaim - gasleft(), "co-claim filing gas target");
        beforeClaim = gasleft(); ++nonces[0]; vm.prank(r[0].key);
        tp.whitelistClaim(1, keccak256("r1"), keccak256("w1"), keccak256("l1"), nonces[0]);
        underCap(beforeClaim - gasleft(), "whitelist gas"); under5m(beforeClaim - gasleft(), "whitelist gas target");

        uint256 nextPeriod = claimPeriod + 1;
        vm.warp(calendar[MONTHS].start - 2 days);
        for (uint256 i; i < MEMBERS; ++i) { ++nonces[i]; payMeasured(r[i].key, nextPeriod, _quote(i, nextPeriod), nonces[i]); }
        vm.warp(calendar[MONTHS].start); tp.syncTime(64);
        vm.warp(calendar[MONTHS - 1].stage3End);
        uint256 beforeStage3 = gasleft(); bool complete = tp.syncTime(64);
        underCap(beforeStage3 - gasleft(), "Stage3 catch-up gas"); underMeasuredException(beforeStage3 - gasleft(), "Stage3 catch-up gas target", 6_000_000);
        _check(complete, "final catch-up complete"); _assertAccounting();
    }
}
