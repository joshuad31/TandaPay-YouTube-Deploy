// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract CalendarTest is BaseTest {
    function testChicagoDSTMonthBoundaryAndHalfOpenStage3() public {
        _deployWithZone("America/Chicago");
        uint256 oct = 2026 * 12 + 9; uint256 nov = oct + 1;
        uint256 octStart = 1_790_830_800; // 2026-10-01T05:00:00Z, America/Chicago
        uint256 novStart = octStart + 31 days; uint256 decStart = novStart + 30 days + 1 hours;
        _eq(decStart - novStart, 30 days + 1 hours, "DST offset encoded in boundary");
        TandaPay.MonthConfig[] memory cal = new TandaPay.MonthConfig[](3);
        cal[0] = _month(2026, 10, octStart, octStart - 3 days, novStart, novStart + 3 days + 1 hours);
        cal[1] = _month(2026, 11, novStart, novStart - 3 days, decStart, decStart + 3 days);
        cal[2] = _month(2026, 12, decStart, decStart - 3 days, decStart + 31 days, decStart + 34 days);
        (TandaPay.MemberConfig[] memory r, TandaPay.SubgroupConfig[] memory s) = _roster();
        uint256[] memory succ = new uint256[](2); succ[0] = 2; succ[1] = 3;
        vm.warp(octStart + 10 days);
        _initialize(1200, "America/Chicago", succ, r, s, cal, oct);
        _eq(tp.calendarMonthsRemaining(), 3, "calendar months remaining at initialization");
        for (uint256 i; i < 12; ++i) _payInitAt(i, nov + 1);
        uint256 s1 = cal[1].stage1Start; uint256 start = cal[1].start;
        vm.warp(s1 + 3 days - 1);
        for (uint256 i; i < 12; ++i) _pay(i, nov + 1, 2);
        vm.warp(start); tp.syncTime();
        _eq(tp.currentPeriodId(), nov + 1, "permissionless advance");
        _eq(tp.calendarMonthsRemaining(), 2, "calendar months remaining after advance");
        _eq(tp.periodInfo(nov + 1).coveredN, 12, "covered");
        // Stage 3 incident is October (savings-only), and has a 73-hour window.
        vm.warp(cal[0].stage3End); tp.syncTime();
        _check(tp.periodInfo(oct + 1).s3Closed, "savings-only settled");
        vm.prank(people[5]); tp.appendNextCalendarMonths(2);
        uint256 janStart = decStart + 31 days; uint256 febStart = janStart + 31 days;
        uint64 s1b; uint64 stb; uint64 enb; uint64 s3b;
        (s1b, stb, enb, s3b) = tp.monthConfig(2026 * 12 + 11);
        _eq(stb, decStart, "December immutable"); _eq(enb, janStart, "year rollover"); _eq(s3b, janStart + 3 days, "January stage3");
        (s1b, stb, enb, s3b) = tp.monthConfig(2027 * 12);
        _eq(s1b, decStart + 28 days, "January stage1 exact local date"); _eq(stb, janStart, "January start"); _eq(enb, febStart, "February start");
        _assertAccounting();
    }
    function testLeapFebruaryAndCalendarAppend() public {
        _deploy();
        uint256 feb = 2028 * 12 + 1;
        uint256 febStart = 1_832_976_000; // 2028-02-01T00:00:00Z
        TandaPay.MonthConfig[] memory cal = new TandaPay.MonthConfig[](2);
        cal[0] = _month(2028, 2, febStart, febStart - 3 days, febStart + 29 days, febStart + 32 days);
        cal[1] = _month(2028, 3, febStart + 29 days, febStart + 29 days - 3 days, febStart + 60 days, febStart + 63 days);
        (TandaPay.MemberConfig[] memory r, TandaPay.SubgroupConfig[] memory s) = _roster();
        uint256[] memory succ = new uint256[](2); succ[0] = 2; succ[1] = 3;
        vm.warp(febStart + 2 days);
        _initialize(1200, "UTC", succ, r, s, cal, feb);
        for (uint256 i; i < 12; ++i) _payInitAt(i, feb + 1);
        TandaPay.MonthConfig[] memory wrong = new TandaPay.MonthConfig[](1);
        wrong[0] = _month(2028, 4, febStart + 60 days, febStart + 60 days - 3 days, febStart + 90 days + 1, febStart + 93 days + 1);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.BadCalendar.selector)); vm.prank(people[0]); tp.appendCalendarMonths(wrong);
        vm.prank(people[0]); tp.appendNextCalendarMonths(1);
        _eq(tp.calendarMonthsRemaining(), 3, "ordinary member can append deterministic months");
        TandaPay.MonthConfig[] memory extra = new TandaPay.MonthConfig[](1);
        extra[0] = _month(2028, 5, febStart + 90 days, febStart + 90 days - 3 days, febStart + 121 days, febStart + 124 days);
        vm.prank(people[1]); tp.appendCalendarMonths(extra);
        _eq(tp.calendarMonthsRemaining(), 4, "ordinary member can supply only exact precomputed dates");
        (uint64 s1, uint64 st, uint64 en, uint64 s3) = tp.monthConfig(feb);
        _eq(en - st, 29 days, "leap February"); _eq(s3 - en, 3 days, "half open");
        _eq(st - s1, 3 days, "three local dates"); _assertAccounting();
    }
    function testWhitelistWindowClosesAtDay16() public {
        _initAndPay(); _ordinaryPremiums(); _claim(0);
        vm.warp(APR_START + 14 days);
        vm.prank(people[1]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), new address[](0), keccak256("e2"), 1, keccak256("f2"), 3));
        _whitelistClaim(2, keccak256("r2"), keccak256("w2"), keccak256("l2"), 5);
        _eq(uint256(tp.claimInfo(2).status), uint256(TandaPay.ClaimStatus.WHITELISTED), "day15 accepted");
        vm.warp(APR_START + 15 days);
        vm.prank(people[2]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), new address[](0), keccak256("e3"), 1, keccak256("f3"), 3));
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(3);
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.WindowClosed.selector)); tp.whitelistClaim(3, metadata.currentVersion, metadata.currentEvidenceHash, metadata.currentFilingHash, keccak256("r3"), keccak256("w3"), keccak256("l3"), 6);
    }
}
