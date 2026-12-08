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
    uint256 internal constant BASE_TX_GAS_CAP = 3_000_000;
    uint256 internal lastDrainCalls;
    uint256 internal maxDrainCalls;
    uint256 internal totalDrainGas;

    function calendar40() internal pure returns (TandaPay.MonthConfig[] memory c) { c = _calendarN(40); }
    function underCap(uint256 gasUsed, string memory what) internal { emit log_named_uint(what, gasUsed); _le(gasUsed, BASE_TX_GAS_CAP, "write exceeds Base transaction cap"); }
    function underLimit(uint256 gasUsed, string memory what, uint256 exceptionCap) internal { emit log_named_uint(what, gasUsed); _le(gasUsed, exceptionCap, "write exceeds owner operation ceiling"); }
    function softTarget(uint256 gasUsed, string memory what, uint256 target) internal { emit log_named_uint(what, gasUsed); emit log_named_uint(string.concat(what, " soft target"), target); }
    function payMeasured(address who, uint256 periodId, uint256 amount, uint256 nonce) internal returns (uint256 used) {
        _approve(who, amount); uint256 before = gasleft();
        vm.prank(who); tp.payPremium(periodId, amount, nonce, false);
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

    function drainMeasured() internal returns (uint256 maxGas) {
        for (uint256 step; step < 512; ++step) {
            uint256 before = gasleft(); (bool ok, bytes memory result) = address(tp).call{gas:3_000_000}(abi.encodeWithSelector(TandaPay.advance.selector, uint256(4))); uint256 used = before - gasleft();
            totalDrainGas += used;
            if (!ok) revert("advance failed");
            (bool done,) = abi.decode(result,(bool,uint256));
            if (used > maxGas) maxGas = used;
            if (done) { lastDrainCalls = step + 1; if (lastDrainCalls > maxDrainCalls) maxDrainCalls = lastDrainCalls; return maxGas; }
        }
revert("bounded maintenance did not drain");
    }
    function testNoArgSyncMeasurementAndBoundedRecoveryConverge() public {
        _deploy();
        for (uint256 i; i < 12; ++i) token.mint(people[i], 1_000_000_000_000);
        TandaPay.MonthConfig[] memory calendar = _calendarN(14);
        (TandaPay.MemberConfig[] memory r, TandaPay.SubgroupConfig[] memory g) = _roster();
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(1200, "UTC", successors, r, g, calendar, MARCH);
        for (uint256 i; i < 12; ++i) _payInit(i);
        for (uint256 month = 1; month < 10; ++month) {
            vm.warp(calendar[month].start - 2 days);
            for (uint256 i; i < 12; ++i) _pay(i, PID_MARCH + month, month + 1);
            vm.warp(calendar[month].start); _drain();
            vm.warp(calendar[month].start + 4 days); _drain();
        }
        vm.warp(calendar[10].start + 9 days);
        uint256 snapshot = vm.snapshot();
        uint256 groupedMax = drainMeasured();
        emit log_named_uint("advance(4) recovery max transaction gas", groupedMax);
        _check(!tp.pendingTime(), "grouped branch must drain remaining transitions");
        bool complete;
        SyncFingerprint memory expected = _syncFingerprint();
        _assertAccounting();

        _check(vm.revertTo(snapshot), "restore pre-sync snapshot");
        uint256 maxBounded; uint256 steps;
        do {
            uint256 before = gasleft(); (complete,) = tp.advance(1); uint256 used = before - gasleft();
            _le(used, 3_000_000, "bounded sync recovery step exceeds 3M");
            if (used > maxBounded) maxBounded = used;
            ++steps;
        } while (!complete && steps < 64);
        _check(complete && !tp.pendingTime(), "bounded calls must drain catch-up");
        SyncFingerprint memory actual = _syncFingerprint();
        _eq(actual.currentPeriodId, expected.currentPeriodId, "bounded recovery current period");
        _eq(actual.lastMonthPeriodId, expected.lastMonthPeriodId, "bounded recovery last period");
        _eq(actual.lastSyncedAt, expected.lastSyncedAt, "bounded recovery sync timestamp");
        _eq(uint256(actual.baseState), uint256(expected.baseState), "bounded recovery base state");
        _eq(uint256(actual.overlay), uint256(expected.overlay), "bounded recovery overlay");
        _eq(actual.pending ? 1 : 0, expected.pending ? 1 : 0, "bounded recovery pending flag");
        _eq(actual.b, expected.b, "bounded recovery token balance"); _eq(actual.u, expected.u, "bounded recovery unallocated");
        _eq(actual.s, expected.s, "bounded recovery savings"); _eq(actual.q, expected.q, "bounded recovery refunds");
        _eq(actual.l, expected.l, "bounded recovery claims"); _eq(actual.x, expected.x, "bounded recovery stranded");
        emit log_named_uint("bounded sync recovery max step gas", maxBounded);
        emit log_named_uint("bounded sync recovery steps", steps);
        _assertAccounting();
    }

    struct SyncFingerprint {
        uint256 currentPeriodId; uint256 lastMonthPeriodId; uint256 lastSyncedAt;
        TandaPay.BaseState baseState; TandaPay.Overlay overlay; bool pending;
        uint256 b; uint256 u; uint256 s; uint256 q; uint256 l; uint256 x;
    }
    function _syncFingerprint() internal view returns (SyncFingerprint memory f) {
        f.currentPeriodId = tp.currentPeriodId(); f.lastMonthPeriodId = tp.lastMonthPeriodId(); f.lastSyncedAt = tp.lastSyncedAt();
        f.baseState = tp.baseState(); f.overlay = tp.overlay(); f.pending = tp.pendingTime();
        (f.b, f.u, f.s, f.q, f.l, f.x,,) = tp.accounting();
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
        underCap(maxInitPay, "max initialization premium gas"); softTarget(maxInitPay, "max initialization premium gas", 250_000);
        uint256[MEMBERS] memory nonces; for (uint256 i; i < MEMBERS; ++i) nonces[i] = 1;

        for (uint256 month = 1; month < MONTHS; ++month) {
            uint256 periodId = PID_MARCH + month;
            vm.warp(calendar[month].start - 2 days);
            uint256 prePaySync = drainMeasured(); if (prePaySync > maxSync) maxSync = prePaySync;
            for (uint256 i; i < MEMBERS; ++i) {
                if (i == month % MEMBERS) continue;
                ++nonces[i]; uint256 amount = _quote(i, periodId);
                uint256 used = payMeasured(r[i].key, periodId, amount, nonces[i]); if (used > maxPay) maxPay = used;
            }
            vm.warp(calendar[month].start);
            uint256 syncGas = drainMeasured(); if (syncGas > maxSync) maxSync = syncGas;
            if (uint256(tp.overlay()) != 0) { ++nonces[0]; injectOpenCurrent(nonces[0]); }
            vm.warp(calendar[month].start + 4 days); uint256 stage3Gas = drainMeasured(); if (stage3Gas > maxSync) maxSync = stage3Gas;
            if (uint256(tp.overlay()) != 0) { ++nonces[0]; injectOpenCurrent(nonces[0]); }
        }
        underCap(maxPay, "max member action plus safe inline catch-up gas"); softTarget(maxPay, "max member action plus safe inline catch-up gas", 1_500_000);
        underLimit(maxSync, "max monthly advance transaction gas", 3_000_000);
        emit log_named_uint("max consecutive maintenance calls", maxDrainCalls);
        _eq(tp.memberCount(), MEMBERS, "all 70 remain in population"); _check(tp.shortfallCount() >= MONTHS - 1, "shortfall history");

        uint256 claimPeriod = PID_MARCH + MONTHS - 1;
        vm.warp(calendar[MONTHS - 1].start + 1 days); _drain();
        address[] memory co = new address[](1); co[0] = r[2].key;
        uint256 beforeClaim = gasleft(); ++nonces[1]; vm.prank(r[1].key);
        tp.fileClaimCommitment(_claimInput(claimPeriod, uint64(block.timestamp), co, keccak256("e1"), 1, keccak256("f1"), nonces[1]));
        underCap(beforeClaim - gasleft(), "co-claim filing gas"); softTarget(beforeClaim - gasleft(), "co-claim filing gas", 400_000);
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(1);
        beforeClaim = gasleft(); ++nonces[0]; vm.prank(people[0]);
        tp.whitelistClaim(1, metadata.currentVersion, metadata.currentEvidenceHash, keccak256("r1"), keccak256("w1"), keccak256("l1"), nonces[0], uint64(2_000_000_000));
        underCap(beforeClaim - gasleft(), "whitelist gas"); softTarget(beforeClaim - gasleft(), "whitelist gas", 300_000);

        uint256 nextPeriod = claimPeriod + 1;
        vm.warp(calendar[MONTHS].start - 2 days);
        uint256 nextPrePaySync = drainMeasured(); if (nextPrePaySync > maxSync) maxSync = nextPrePaySync;
        for (uint256 i; i < MEMBERS; ++i) { ++nonces[i]; payMeasured(r[i].key, nextPeriod, _quote(i, nextPeriod), nonces[i]); }
        vm.warp(calendar[MONTHS].start); _drain();
        vm.warp(calendar[MONTHS - 1].stage3End);
        uint256 stage3Gas = drainMeasured();
        underLimit(stage3Gas, "Stage3 catch-up max transaction gas", 3_000_000); emit log_named_uint("final max consecutive maintenance calls", maxDrainCalls); emit log_named_uint("total measured maintenance gas", totalDrainGas); _assertAccounting();
    }
}
