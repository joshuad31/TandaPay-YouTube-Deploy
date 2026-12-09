// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written from the spec by an independent author (Claude, Dec 9 2026).
// The builder may not edit this file. Its SHA-256 is pinned in test/contract/locked/LOCK.sha256.
import {BaseTest} from "../BaseTest.sol";
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

/// Shared helpers for the locked suite: community builders, forward-only time, member actions.
abstract contract LockedBase is BaseTest {
    event log_named_uint(string name, uint256 value);
    event log_string(string value);

    uint256 internal constant DAI = 10 ** 18;
    uint256 internal N; // members in the fixture
    address[] internal keys; // keys[memberId - 1]

    function key(uint256 memberId) internal view returns (address) { return keys[memberId - 1]; }

    /// Forward-only clock: the locked suite never moves time backward.
    function _to(uint256 t) internal {
        _check(t >= block.timestamp, "locked suite: clock may not move backward");
        vm.warp(t);
        if (address(tp) != address(0) && tp.baseState() != TandaPay.BaseState.UNINITIALIZED) _drain(); // the keeper bot runs after every clock move
    }

    /// Build and activate a community. sizes[g] = members in subgroup g+1.
    /// Founders pay their initialization (savings-only) payment for the March period,
    /// then their first ordinary premium for April; coverage starts April 1 (APR_START).
    function _buildCommunity(uint256[] memory sizes, uint256 cr, uint256 months, uint256 mintEach) internal {
        token = new DaiTestToken();
        _buildWithToken(sizes, cr, months, mintEach);
    }

    function _buildWithToken(uint256[] memory sizes, uint256 cr, uint256 months, uint256 mintEach) internal {
        tp = new TandaPay(address(token), deployer, "UTC", keccak256("community"), keccak256("charter"));
        uint256 n; for (uint256 g; g < sizes.length; ++g) n += sizes[g];
        N = n; delete keys;
        TandaPay.MemberConfig[] memory roster = new TandaPay.MemberConfig[](n);
        TandaPay.SubgroupConfig[] memory groups = new TandaPay.SubgroupConfig[](sizes.length);
        uint256 id = 1;
        for (uint256 g; g < sizes.length; ++g) {
            groups[g] = TandaPay.SubgroupConfig(id, keccak256(abi.encode("locked-group", g)));
            for (uint256 j; j < sizes[g]; ++j) {
                address k = address(uint160(0x1000 + id - 1));
                keys.push(k);
                roster[id - 1] = TandaPay.MemberConfig(k, g + 1, keccak256(abi.encode("locked-pledge", id)));
                token.mint(k, mintEach);
                ++id;
            }
        }
        for (uint256 i; i < 16 && i < n; ++i) people[i] = keys[i];
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(cr, "UTC", successors, roster, groups, _calendarN(months), MARCH);
    }

    function _payInitAll() internal { for (uint256 m = 1; m <= N; ++m) _payId(m, PID_MARCH); }

    function _payId(uint256 memberId, uint256 periodId) internal returns (uint256 amount) {
        (,, amount,) = tp.premiumQuote(memberId, periodId);
        vm.prank(key(memberId)); token.approve(address(tp), amount);
        uint256 nonce = tp.memberInfo(memberId).nonce + 1;
        vm.prank(key(memberId)); tp.payPremium(periodId, amount, nonce, false);
    }

    function _fileAndWhitelist(uint256 periodId, uint256[] memory claimants, bytes32 tag, uint64 incidentAt) internal returns (uint256 claimId) {
        claimId = tp.nextClaimId();
        address[] memory co = new address[](claimants.length - 1);
        for (uint256 i = 1; i < claimants.length; ++i) co[i - 1] = key(claimants[i]);
        uint256 nonce = tp.memberInfo(claimants[0]).nonce + 1;
        vm.prank(key(claimants[0]));
        tp.fileClaimCommitment(_claimInput(periodId, incidentAt, co, keccak256(abi.encode(tag, "evidence")), 1, keccak256(abi.encode(tag, "filing")), nonce));
        TandaPay.ClaimMetadata memory md = tp.claimMetadata(claimId);
        address sec = tp.secretary();
        uint256 secId = tp.memberIdByKey(sec);
        uint256 wn = tp.memberInfo(secId).nonce + 1;
        vm.prank(sec);
        tp.whitelistClaim(claimId, md.currentVersion, md.currentEvidenceHash, keccak256(abi.encode(tag, "review")), keccak256(abi.encode(tag, "writeup")), keccak256(abi.encode(tag, "leader")), wn, uint64(block.timestamp + 30 days));
    }

    function _finalize(uint256 memberId, uint256 periodId, uint256 claimId) internal {
        uint256[] memory ids = new uint256[](1); ids[0] = claimId;
        uint256 nonce = tp.memberInfo(memberId).nonce + 1;
        vm.prank(key(memberId)); tp.finalizeClaim(periodId, ids, nonce);
    }

    function _collect(uint256 memberId, uint256 periodId) internal returns (uint256 got) {
        uint256 before = token.balanceOf(key(memberId));
        vm.prank(key(memberId)); tp.claimPayout(periodId);
        got = token.balanceOf(key(memberId)) - before;
    }

    function _sizes44() internal pure returns (uint256[] memory s) {
        s = new uint256[](9);
        s[0] = 4; s[1] = 4; s[2] = 4; s[3] = 4; s[4] = 5; s[5] = 5; s[6] = 5; s[7] = 6; s[8] = 7;
    }
    function _sizes70() internal pure returns (uint256[] memory s) {
        s = new uint256[](14);
        for (uint256 i; i < 14; ++i) s[i] = 5;
    }
    function _sizesF16() internal pure returns (uint256[] memory s) {
        s = new uint256[](3); s[0] = 5; s[1] = 5; s[2] = 6;
    }

    /// Period id -> (year, month): ids are year*12 + month with month in 1..12.
    function _stage3End(uint256 periodId) internal view returns (uint256) {
        uint16 y = uint16((periodId - 1) / 12); uint8 m = uint8((periodId - 1) % 12 + 1);
        return tp.calendarMonthConfig(y, m).stage3End;
    }
    function _monthStart(uint256 periodId) internal view returns (uint256) {
        uint16 y = uint16((periodId - 1) / 12); uint8 m = uint8((periodId - 1) % 12 + 1);
        return tp.calendarMonthConfig(y, m).start;
    }
}
