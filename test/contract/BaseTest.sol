// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {TandaPay} from "../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../contracts/test/DaiTestToken.sol";

interface Vm {
    function warp(uint256) external;
    function deal(address, uint256) external;
    function prank(address) external;
    function startPrank(address) external;
    function stopPrank() external;
    function expectRevert(bytes calldata) external;
    function expectRevertBytes4(bytes4) external;
    function expectRevert() external;
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
    function sign(uint256, bytes32) external view returns (uint8, bytes32, bytes32);
    function snapshot() external returns (uint256);
    function revertTo(uint256) external returns (bool);
    function targetContract(address) external;
}
struct Log { bytes32[] topics; bytes data; address emitter; }

abstract contract BaseTest {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    DaiTestToken internal token;
    TandaPay internal tp;
    address internal deployer = address(0xD01);
    address[16] internal people;
    uint256 internal constant MARCH = 2027 * 12 + 2;
    uint256 internal constant APRIL = MARCH + 1;
    uint256 internal constant MAY = MARCH + 2;
    uint256 internal constant JUNE = MARCH + 3;
    uint256 internal constant JULY = MARCH + 4;
    uint256 internal constant AUGUST = MARCH + 5;
    uint256 internal constant PID_MARCH = MARCH + 1;
    uint256 internal constant PID_APRIL = MARCH + 2;
    uint256 internal constant PID_MAY = MARCH + 3;
    uint256 internal constant PID_JUNE = MARCH + 4;
    uint256 internal constant APR_START = 1_806_537_600; // 2027-04-01T00:00:00Z
    uint256 internal constant MAY_START = 1_809_129_600; // 2027-05-01T00:00:00Z
    uint256 internal constant JUNE_START = 1_811_808_000; // 2027-06-01T00:00:00Z
    uint256 internal constant JULY_START = 1_814_400_000; // 2027-07-01T00:00:00Z
    uint256 internal constant AUG_START = 1_817_078_400; // 2027-08-01T00:00:00Z

    function _check(bool ok, string memory why) internal pure { if (!ok) revert(why); }
    function _eq(uint256 a, uint256 b, string memory why) internal pure { if (a != b) revert(why); }
    function _eq(address a, address b, string memory why) internal pure { if (a != b) revert(why); }
    function _eq(bytes32 a, bytes32 b, string memory why) internal pure { if (a != b) revert(why); }
    function _le(uint256 a, uint256 b, string memory why) internal pure { if (a > b) revert(why); }
    function _month(uint256 y, uint8 m, uint256 start, uint256 s1, uint256 end, uint256 s3) internal pure returns (TandaPay.MonthConfig memory) {
        return TandaPay.MonthConfig(uint16(y), m, uint64(s1), uint64(start), uint64(end), uint64(s3));
    }
    function _calendar() internal pure returns (TandaPay.MonthConfig[] memory c) {
        c = new TandaPay.MonthConfig[](6);
        c[0] = _month(2027, 3, 1_806_537_600 - 31 days, 1_806_537_600 - 31 days - 3 days, 1_806_537_600, 1_806_537_600 + 3 days);
        c[1] = _month(2027, 4, APR_START, APR_START - 3 days, MAY_START, MAY_START + 3 days);
        c[2] = _month(2027, 5, MAY_START, MAY_START - 3 days, JUNE_START, JUNE_START + 3 days);
        c[3] = _month(2027, 6, JUNE_START, JUNE_START - 3 days, JULY_START, JULY_START + 3 days);
        c[4] = _month(2027, 7, JULY_START, JULY_START - 3 days, AUG_START, AUG_START + 3 days);
        c[5] = _month(2027, 8, AUG_START, AUG_START - 3 days, AUG_START + 31 days, AUG_START + 34 days);
    }
    function _roster() internal view returns (TandaPay.MemberConfig[] memory r, TandaPay.SubgroupConfig[] memory s) {
        r = new TandaPay.MemberConfig[](12); s = new TandaPay.SubgroupConfig[](3);
        for (uint256 i; i < 12; ++i) r[i] = TandaPay.MemberConfig(people[i], i / 4 + 1, keccak256(abi.encode("pledge", i)));
        for (uint256 i; i < 3; ++i) s[i] = TandaPay.SubgroupConfig(i * 4 + 1, keccak256(abi.encode("sg", i)));
    }
    function _deploy() internal { _deployWithZone("UTC"); }
    function _deployWithZone(string memory zone) internal {
        token = new DaiTestToken();
        tp = new TandaPay(address(token), deployer, zone, keccak256("community"), keccak256("charter"));
        for (uint256 i; i < 12; ++i) { people[i] = address(uint160(0x1000 + i)); token.mint(people[i], 1_000_000); }
        token.mint(deployer, 1_000_000);
    }
    function _ruleFor(string memory zone) internal pure returns (TandaPay.TimeZoneRule memory r) {
        if (keccak256(bytes(zone)) == keccak256("America/Chicago")) {
            return TandaPay.TimeZoneRule(-6 hours, -5 hours, true, 3, 2, 0, 2 hours, 11, 1, 0, 2 hours);
        }
        return TandaPay.TimeZoneRule(0, 0, false, 0, 0, 0, 0, 0, 0, 0, 0);
    }
    function _calendarN(uint256 count) internal pure returns (TandaPay.MonthConfig[] memory c) {
        c = new TandaPay.MonthConfig[](count);
        uint256 start = 1_806_537_600 - 31 days; uint256 year = 2027; uint256 month = 3;
        for (uint256 i; i < count; ++i) {
            uint256 ny = year; uint256 nm = month + 1;
            if (nm == 13) { nm = 1; ++ny; }
            uint256 end = start + _daysInMonth(year, month) * 1 days;
            c[i] = _month(uint16(year), uint8(month), start, start - 3 days, end, end + 3 days);
            start = end; year = ny; month = nm;
        }
    }
    function _daysInMonth(uint256 year, uint256 month) internal pure returns (uint256) {
        if (month == 2) return 28 + (year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) ? 1 : 0);
        if (month == 4 || month == 6 || month == 9 || month == 11) return 30;
        return 31;
    }
    function _bootstrapPages(TandaPay.InitializeConfig memory cfg) internal pure returns (TandaPay.BootstrapPage[] memory pages) {
        uint256 calPages = (cfg.calendar.length + 3) / 4;
        uint256 groupPages = (cfg.subgroups.length + 3) / 4;
        uint256 founderPages = (cfg.members.length + 3) / 4;
        uint256 successorPages = (cfg.successors.length + 7) / 8;
        pages = new TandaPay.BootstrapPage[](calPages + groupPages + founderPages + successorPages);
        uint256 pageIndex;
        for (uint256 first; first < cfg.calendar.length; first += 4) {
            uint256 count = _minBootstrap(cfg.calendar.length - first, 4);
            TandaPay.MonthConfig[] memory records = new TandaPay.MonthConfig[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.calendar[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(0, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
        for (uint256 first; first < cfg.subgroups.length; first += 4) {
            uint256 count = _minBootstrap(cfg.subgroups.length - first, 4);
            TandaPay.SubgroupConfig[] memory records = new TandaPay.SubgroupConfig[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.subgroups[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(1, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
        for (uint256 first; first < cfg.members.length; first += 4) {
            uint256 count = _minBootstrap(cfg.members.length - first, 4);
            TandaPay.MemberConfig[] memory records = new TandaPay.MemberConfig[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.members[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(2, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
        for (uint256 first; first < cfg.successors.length; first += 8) {
            uint256 count = _minBootstrap(cfg.successors.length - first, 8);
            uint256[] memory records = new uint256[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.successors[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(3, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
    }
    function _minBootstrap(uint256 a, uint256 b) internal pure returns (uint256) { return a < b ? a : b; }
    function _initialize(uint256 cr, string memory zone, uint256[] memory successors, TandaPay.MemberConfig[] memory members, TandaPay.SubgroupConfig[] memory groups, TandaPay.MonthConfig[] memory calendar, uint256 monthIndex) internal {
        TandaPay.InitializeConfig memory cfg;
        cfg.charterHash = keccak256("charter"); cfg.timeZone = zone; cfg.initialCR = cr;
        cfg.secretary = people[0]; cfg.advocate = people[0]; cfg.successors = successors;
        cfg.members = members; cfg.subgroups = groups; cfg.calendar = calendar; cfg.initialMonthIndex = monthIndex;
        cfg.timeZoneRule = _ruleFor(zone);
        bytes32 digest = tp.computeBootstrapDigest(cfg);
        vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        TandaPay.BootstrapPage[] memory pages = _bootstrapPages(cfg);
        for (uint256 i; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3);
            TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            vm.prank(people[0]); tp.applyBootstrapPages(digest, batch);
        }
        vm.prank(people[1]); tp.activateBootstrap(digest);
    }
    function _init() internal {
        (TandaPay.MemberConfig[] memory r, TandaPay.SubgroupConfig[] memory s) = _roster();
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        _initialize(1200, "UTC", successors, r, s, _calendar(), MARCH);
    }
    function _initAndPay() internal {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days); _init();
        for (uint256 i; i < 12; ++i) _payInit(i);
    }
    function _init16() internal {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        for (uint256 i = 12; i < 16; ++i) { people[i] = address(uint160(0x1000 + i)); token.mint(people[i], 1_000_000); }
        TandaPay.MemberConfig[] memory r = new TandaPay.MemberConfig[](16); TandaPay.SubgroupConfig[] memory s = new TandaPay.SubgroupConfig[](4);
        for (uint256 i; i < 16; ++i) { r[i] = TandaPay.MemberConfig(people[i], i / 4 + 1, keccak256(abi.encode("pledge", i))); if (i % 4 == 0) s[i / 4] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("sg", i))); }
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        _initialize(1600, "UTC", successors, r, s, _calendar(), MARCH);
        for (uint256 i; i < 16; ++i) _payInitAt(i, PID_MARCH);
    }
    function _ordinary16() internal {
        vm.warp(APR_START - 2 days); for (uint256 i; i < 16; ++i) _pay(i, PID_APRIL, 2);
        vm.warp(APR_START); _drain();
    }
    function _approve(address who, uint256 amount) internal { vm.prank(who); token.approve(address(tp), amount); }
    function _payInit(uint256 i) internal { _payInitAt(i, PID_MARCH); }
    function _payInitAt(uint256 i, uint256 periodId) internal {
        uint256 amount = tp.firstInitPayment();
        _approve(people[i], amount);
        vm.prank(people[i]); tp.payPremium(periodId, amount, 1, false);
    }
    function _quote(uint256 i, uint256 periodId) internal view returns (uint256) {
        (,, uint256 required,) = tp.premiumQuote(i + 1, periodId); return required;
    }
    function _pay(uint256 i, uint256 periodId, uint256 nonce) internal returns (uint256 amount) {
        amount = _quote(i, periodId); _approve(people[i], amount);
        vm.prank(people[i]); tp.payPremium(periodId, amount, nonce, true);
    }
    function _ordinaryPremiums() internal {
        vm.warp(APR_START - 2 days);
        for (uint256 i; i < 12; ++i) _pay(i, PID_APRIL, 2);
        vm.warp(APR_START); _drain();
    }
    function _claimInput(uint256 periodId, uint64 incidentAt, address[] memory co, bytes32 evidence, uint32 version, bytes32 filing, uint256 nonce) internal pure returns (TandaPay.FileClaimInput memory q) {
        q.incidentPeriodId = periodId; q.incidentAt = incidentAt; q.coClaimants = co; q.evidenceHash = evidence;
        q.evidenceVersion = version; q.filingHash = filing; q.nonce = nonce;
    }
    function _whitelistClaim(uint256 claimId, bytes32 reviewHash, bytes32 writeupHash, bytes32 leaderReviewHash, uint256 nonce) internal {
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(claimId);
        vm.prank(people[0]); tp.whitelistClaim(claimId, metadata.currentVersion, metadata.currentEvidenceHash, reviewHash, writeupHash, leaderReviewHash, nonce, uint64(2_000_000_000));
    }
    function _claim(uint256 claimant) internal {
        vm.warp(APR_START + 2 days);
        vm.prank(people[claimant]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START + 1 days), new address[](0), keccak256("evidence"), 1, keccak256("filing"), 3));
        _whitelistClaim(1, keccak256("review"), keccak256("writeup"), keccak256("leader"), 4);
    }
    function _drain() internal {
        for (uint256 step; step < 512; ++step) {
            (bool done,) = tp.advance(4);
            if (done) return;
        }
        revert("bounded maintenance did not drain");
    }
    function _assertAccounting() internal view {
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = tp.accounting();
        _eq(b, u + s + q + l + x, "B conservation"); _eq(f, o + b, "flow conservation");
        (bool ok,,,,,,,,) = tp.auditLedger();
        _check(ok, "running totals equal full ledger recomputation");
    }
}
