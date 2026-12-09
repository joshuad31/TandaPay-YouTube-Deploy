// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// LOCKED TEST FILE. Written from the spec by an independent author (Claude, Dec 9 2026).
// The fuzzer's "players": random members pay, skip, claim, defect, collect, withdraw and quit,
// and time passes. The handler keeps its own books (ghost tally) and records any rule it sees
// broken inside an action, because a revert inside a handler would be hidden by the fuzzer.
import {TandaPay} from "../../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../../contracts/test/DaiTestToken.sol";

interface HVm {
    function warp(uint256) external;
    function prank(address) external;
    function toString(bytes calldata) external pure returns (string memory);
}

contract CommunityHandler {
    HVm internal constant vm = HVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    TandaPay public tp;
    DaiTestToken public token;
    address[] internal keys;
    uint256 public N;

    // ---- ghost books ----
    uint256 public ghostIn;   // tokens actors sent into the contract (net per call)
    uint256 public ghostOut;  // tokens actors received from the contract (net per call)
    uint256 public tpStart;   // contract balance when the fuzzer took over
    string public violation;  // first rule broken inside an action ("" = none)

    // claim tracking: periods with claims, claim ids per period, recorded funded awards
    uint256[] public claimPeriods;
    mapping(uint256 => bool) internal isClaimPeriod;
    mapping(uint256 => uint256[]) internal claimIdsOf;
    mapping(uint256 => mapping(uint256 => uint256)) public fundedAward; // period => member => award when first seen funded

    // action counters (successful calls)
    uint256 public nPremiums; uint256 public nSkips; uint256 public nClaims; uint256 public nDefects;
    uint256 public nFinalizes; uint256 public nPayouts; uint256 public nWithdrawals; uint256 public nQuits;
    uint256 public nInjections; uint256 public nTimeMoves; uint256 public nFailedCalls;

    constructor(TandaPay tp_, DaiTestToken token_, address[] memory keys_) {
        tp = tp_; token = token_; keys = keys_; N = keys_.length;
        tpStart = token.balanceOf(address(tp));
    }

    function key(uint256 m) public view returns (address) { return keys[m - 1]; }
    function claimPeriodCount() external view returns (uint256) { return claimPeriods.length; }
    function claimIdsFor(uint256 p) external view returns (uint256[] memory) { return claimIdsOf[p]; }

    // ---------------------------------------------------------------- helpers
    function _flag(string memory why) internal { if (bytes(violation).length == 0) violation = why; }
    function _wallets() internal view returns (uint256[] memory w) {
        w = new uint256[](N + 1);
        for (uint256 m = 1; m <= N; ++m) w[m] = token.balanceOf(keys[m - 1]);
    }
    /// Net token movement between actors and the contract across one action.
    function _book(uint256[] memory before) internal {
        for (uint256 m = 1; m <= N; ++m) {
            uint256 nowBal = token.balanceOf(keys[m - 1]);
            if (nowBal > before[m]) ghostOut += nowBal - before[m]; else ghostIn += before[m] - nowBal;
        }
    }
    function _savings() internal view returns (uint256[] memory s) {
        s = new uint256[](N + 1);
        for (uint256 m = 1; m <= N; ++m) s[m] = tp.memberInfo(m).savings;
    }
    function _cfg(uint256 periodId) internal view returns (TandaPay.MonthConfig memory) {
        return tp.calendarMonthConfig(uint16((periodId - 1) / 12), uint8((periodId - 1) % 12 + 1));
    }
    function _live() internal view returns (bool) { return tp.baseState() != TandaPay.BaseState.TERMINATED; }
    function _keeper() internal {
        for (uint256 i; i < 600; ++i) {
            try tp.advance(4) returns (bool done, uint256) { if (done) return; }
            catch (bytes memory err) { _flag(string.concat("maintenance: advance() reverted with ", vm.toString(err))); return; }
        }
        _flag("maintenance: advance() did not finish in 600 calls");
    }
    function _observeFunded() internal {
        for (uint256 i; i < claimPeriods.length; ++i) {
            uint256 p = claimPeriods[i];
            uint256[] storage ids = claimIdsOf[p];
            for (uint256 j; j < ids.length; ++j) {
                uint32[] memory cl = tp.claimInfo(ids[j]).claimants;
                for (uint256 k; k < cl.length; ++k) {
                    if (fundedAward[p][cl[k]] != 0) continue;
                    try tp.claimantAward(p, cl[k]) returns (uint256 award, uint256) {
                        if (award != 0 && tp.periodInfo(p).claimSettled) fundedAward[p][cl[k]] = award;
                    } catch {}
                }
            }
        }
    }

    // ---------------------------------------------------------------- time
    // Time moves through every premium window on the way. Members pay by autopay inside each window
    // they cross, except random skippers chosen by the fuzzer's seed (about 3% of members per window).
    function passTime(uint256 secs, uint256 skipSeed) external {
        secs = 1 hours + secs % 5 days;
        _move(block.timestamp + secs, skipSeed);
    }
    /// Jump to a meaningful point: 0 next premium window, 1 claim days, 2 finalize window, 3 just after Stage 3 close.
    function jumpTo(uint8 which, uint256 skipSeed) external {
        if (!_live()) { _move(block.timestamp + 10 days, skipSeed); return; }
        uint256 cur = tp.currentPeriodId(); uint256 t;
        TandaPay.MonthConfig memory c = _cfg(cur);
        TandaPay.MonthConfig memory nx = _cfg(cur + 1);
        which = which % 4;
        if (which == 0) t = nx.stage1Start + 1 hours;
        else if (which == 1) t = block.timestamp < c.start + 2 days ? c.start + 2 days : nx.start + 2 days;
        else if (which == 2) t = block.timestamp < c.end ? c.end + 1 hours : nx.end + 1 hours;
        else t = block.timestamp < c.stage3End ? c.stage3End + 1 hours : nx.stage3End + 1 hours;
        if (t <= block.timestamp) t = block.timestamp + 1 hours;
        _move(t, skipSeed);
    }
    function _move(uint256 t, uint256 skipSeed) internal {
        for (uint256 guard; guard < 40 && block.timestamp < t; ++guard) {
            if (tp.calendarMonthsRemaining() < 4) { try tp.appendNextCalendarMonths(4) {} catch {} }
            if (!_live()) { _warpTo(t); return; }
            uint256 next = tp.nextPeriodId();
            TandaPay.MonthConfig memory c = _cfg(next);
            if (t < c.start || block.timestamp >= c.start) { _warpTo(t); return; }
            // t crosses the close of the next premium window: autopay inside it first.
            uint256 inWindow = c.stage1Start + 1 hours;
            if (inWindow < block.timestamp) inWindow = block.timestamp;
            if (inWindow >= c.start) inWindow = c.start - 1;
            _warpTo(inWindow);
            _payRound(skipSeed);
            skipSeed = uint256(keccak256(abi.encode(skipSeed)));
            _warpTo(c.start);
        }
        if (block.timestamp < t) _warpTo(t);
    }
    function _warpTo(uint256 t) internal {
        if (t <= block.timestamp) return;
        uint256[] memory w = _wallets();
        vm.warp(t); ++nTimeMoves;
        _keeper();
        // A working secretary usually cures an open shortfall inside its emergency window (GP-09).
        // About 1 in 10 is left uncured, so terminations still happen.
        _book(w); _observeFunded();
        if (uint256(keccak256(abi.encode(t, nTimeMoves))) % 10 != 0) _inject();
    }

    // ---------------------------------------------------------------- members
    /// Everyone pays the next premium during its window, except a few random skippers (about 3%).
    function payRound(uint256 skipSeed) external { _payRound(skipSeed); }
    function _payRound(uint256 skipSeed) internal {
        if (!_live()) return;
        uint256 next = tp.nextPeriodId();
        TandaPay.MonthConfig memory c = _cfg(next);
        if (block.timestamp < c.stage1Start || block.timestamp >= c.start) return;
        _keeper();
        for (uint256 m = 1; m <= N; ++m) {
            TandaPay.MemberStatus st = tp.memberInfo(m).status;
            if (st != TandaPay.MemberStatus.ACTIVE && st != TandaPay.MemberStatus.UNPAID_INVALID) continue;
            if (tp.contribution(next, m).paid) continue;
            if (uint256(keccak256(abi.encode(skipSeed, m))) % 100 < 3) { ++nSkips; continue; }
            _pay(m, next);
        }
    }
    function payOne(uint256 seed) external {
        if (!_live()) return;
        uint256 m = seed % N + 1;
        _pay(m, tp.nextPeriodId());
    }
    function _pay(uint256 m, uint256 periodId) internal {
        uint256 required;
        try tp.premiumQuote(m, periodId) returns (uint256, uint256, uint256 r, bool) { required = r; } catch { ++nFailedCalls; return; }
        if (required == 0) return;
        uint256[] memory w = _wallets();
        uint256[] memory s = _savings();
        // Refunds already available to the member are netted against the premium, so the wallet owes only the rest.
        uint256 avail = tp.memberPosition(m).available;
        uint256 owed = required > avail ? required - avail : 0;
        if (owed != 0) { vm.prank(key(m)); token.approve(address(tp), owed); }
        uint256 nonce = tp.memberInfo(m).nonce + 1;
        vm.prank(key(m));
        try tp.payPremium(periodId, required, nonce, false) {
            ++nPremiums;
            uint256 paidOut = w[m] - token.balanceOf(key(m));
            if (paidOut != owed) _flag("P-4: a premium payment took a different amount than its quote less available refunds");
            if (token.allowance(key(m), address(tp)) != 0) _flag("P-4: a premium payment left an unspent allowance");
            for (uint256 o = 1; o <= N; ++o) if (o != m && tp.memberInfo(o).savings != s[o]) _flag("GP-08: another member's savings changed during a premium payment");
            _book(w);
        } catch { ++nFailedCalls; vm.prank(key(m)); token.approve(address(tp), 0); _book(w); }
    }

    /// A covered member files a claim on days 1-15 of the current period; the secretary whitelists it.
    function fileClaim(uint256 seed) external {
        if (!_live()) return;
        uint256 cur = tp.currentPeriodId();
        TandaPay.MonthConfig memory c = _cfg(cur);
        // Claims are the point of the community, so this action first moves to claim days if needed.
        if (block.timestamp < c.start + 1 hours) _move(c.start + 1 days, seed);
        else if (block.timestamp >= c.start + 15 days) _move(_cfg(cur + 1).start + 1 days, seed);
        if (!_live()) return;
        cur = tp.currentPeriodId(); c = _cfg(cur);
        if (block.timestamp < c.start + 1 hours || block.timestamp >= c.start + 15 days) return;
        _keeper();
        uint256 m = seed % N + 1;
        if (!tp.isCovered(cur, m)) return;
        uint256 claimId = tp.nextClaimId();
        TandaPay.FileClaimInput memory q;
        q.incidentPeriodId = cur; q.incidentAt = uint64(block.timestamp - 30 minutes); q.coClaimants = new address[](0);
        q.evidenceHash = keccak256(abi.encode("ev", seed)); q.evidenceVersion = 1; q.filingHash = keccak256(abi.encode("fi", seed));
        q.nonce = tp.memberInfo(m).nonce + 1;
        vm.prank(key(m));
        try tp.fileClaimCommitment(q) {} catch { ++nFailedCalls; return; }
        TandaPay.ClaimMetadata memory md = tp.claimMetadata(claimId);
        address sec = tp.secretary(); uint256 secId = tp.memberIdByKey(sec);
        uint256 wn = tp.memberInfo(secId).nonce + 1;
        vm.prank(sec);
        try tp.whitelistClaim(claimId, md.currentVersion, md.currentEvidenceHash, keccak256(abi.encode("rv", seed)), keccak256(abi.encode("wu", seed)), keccak256(abi.encode("lr", seed)), wn, uint64(block.timestamp + 20 days)) {
            ++nClaims;
            if (!isClaimPeriod[cur]) { isClaimPeriod[cur] = true; claimPeriods.push(cur); }
            claimIdsOf[cur].push(claimId);
        } catch { ++nFailedCalls; }
    }

    function _openClaimIds(uint256 p) internal view returns (uint256[] memory ids) { ids = claimIdsOf[p]; }
    function _isClaimant(uint256 p, uint256 m) internal view returns (bool) {
        uint256[] storage ids = claimIdsOf[p];
        for (uint256 j; j < ids.length; ++j) { uint32[] memory cl = tp.claimInfo(ids[j]).claimants; for (uint256 k; k < cl.length; ++k) if (cl[k] == m) return true; }
        return false;
    }

    /// Up to 6 members defect during the finalize window of the last month (hostile play).
    function defect(uint256 seed, uint8 count) external {
        if (!_live()) return;
        // Target the claim month whose finalize window is open now, or else the current claim month,
        // moving time into its finalize window first.
        uint256 last = tp.lastMonthPeriodId(); uint256 cur = tp.currentPeriodId();
        if (last != 0 && claimIdsOf[last].length != 0 && block.timestamp < _cfg(last).stage3End) {}
        else if (claimIdsOf[cur].length != 0) last = cur;
        else return;
        TandaPay.MonthConfig memory c = _cfg(last);
        if (block.timestamp < c.end) _move(c.end + 1 hours, seed);
        if (!_live() || tp.lastMonthPeriodId() != last || block.timestamp < c.end || block.timestamp >= c.stage3End) return;
        _keeper();
        uint256 k = 1 + uint256(count) % 6;
        for (uint256 i; i < k; ++i) {
            uint256 m = uint256(keccak256(abi.encode(seed, i))) % N + 1;
            if (_isClaimant(last, m)) continue;
            _defectOne(m, last);
        }
    }
    function _defectOne(uint256 m, uint256 last) internal {
        TandaPay.MemberPosition memory pos = tp.memberPosition(m);
        uint256 cur = tp.currentPeriodId();
        uint256 expected = pos.savings + pos.held + pos.queued + pos.available + tp.contribution(last, m).base + (cur != last ? tp.contribution(cur, m).base : 0);
        uint256[] memory w = _wallets();
        uint256[] memory s = _savings();
        uint256 nonce = tp.memberInfo(m).nonce + 1;
        uint256[] memory ids = claimIdsOf[last];
        vm.prank(key(m));
        try tp.defect(last, ids, nonce) {
            ++nDefects;
            uint256 got = token.balanceOf(key(m)) - w[m];
            if (got != expected) _flag("P-3: a defector did not receive exactly all of their own funds at once");
            for (uint256 o = 1; o <= N; ++o) if (o != m && tp.memberInfo(o).savings != s[o]) _flag("GP-08: another member's savings were debited during a defection (nothing is debited between checks)");
            _book(w);
        } catch { ++nFailedCalls; _book(w); }
    }

    function finalize(uint256 seed) external {
        if (!_live()) return;
        uint256 last = tp.lastMonthPeriodId();
        if (last == 0 || claimIdsOf[last].length == 0) return;
        uint256 m = seed % N + 1;
        uint256 nonce = tp.memberInfo(m).nonce + 1;
        uint256[] memory ids = claimIdsOf[last];
        vm.prank(key(m));
        try tp.finalizeClaim(last, ids, nonce) { ++nFinalizes; } catch { ++nFailedCalls; }
    }

    /// A claimant collects. INV-1: the payout is the whole remaining award, never part of it.
    function collect(uint256 seed) external {
        if (claimPeriods.length == 0) return;
        uint256 p = claimPeriods[seed % claimPeriods.length];
        uint256[] storage ids = claimIdsOf[p];
        for (uint256 j; j < ids.length; ++j) {
            uint32[] memory cl = tp.claimInfo(ids[j]).claimants;
            for (uint256 k; k < cl.length; ++k) {
                uint256 m = cl[k];
                (uint256 award, uint256 paid) = tp.claimantAward(p, m);
                if (award <= paid) continue;
                uint256[] memory w = _wallets();
                vm.prank(key(m));
                try tp.claimPayout(p) {
                    ++nPayouts;
                    uint256 got = token.balanceOf(key(m)) - w[m];
                    (uint256 a2, uint256 p2) = tp.claimantAward(p, m);
                    if (got != award - paid || p2 != a2 || a2 != award) _flag("INV-1: a claimant was paid less than the whole award");
                    _book(w);
                } catch { ++nFailedCalls; }
            }
        }
        _observeFunded();
    }

    function withdraw(uint256 seed) external {
        uint256 m = seed % N + 1;
        uint256 count = tp.refundCount(); uint256 n; uint256 total;
        for (uint256 id = 1; id <= count; ++id) { TandaPay.Refund memory r = tp.refundInfo(id); if (r.memberId == m && r.status == TandaPay.RefundStatus.AVAILABLE) ++n; }
        if (n == 0) return;
        uint256[] memory ids = new uint256[](n); n = 0;
        for (uint256 id = 1; id <= count; ++id) { TandaPay.Refund memory r = tp.refundInfo(id); if (r.memberId == m && r.status == TandaPay.RefundStatus.AVAILABLE) { ids[n++] = id; total += r.amount; } }
        uint256[] memory w = _wallets();
        vm.prank(key(m));
        try tp.withdrawRefund(ids, total) {
            ++nWithdrawals;
            if (token.balanceOf(key(m)) - w[m] != total) _flag("refund withdrawal paid a different amount than the refunds");
            _book(w);
        } catch { ++nFailedCalls; }
    }

    /// Rare: a member quits. P-5: nothing of their savings or queued refunds leaves before final debits.
    function quit(uint256 seed) external {
        if (!_live() || seed % 5 != 0) return;
        uint256 m = (seed / 5) % N + 1;
        if (m <= 3) return; // keep the secretary and successors
        uint256 cur = tp.currentPeriodId();
        TandaPay.MemberPosition memory pos = tp.memberPosition(m);
        uint256[] memory w = _wallets();
        uint256 nonce = tp.memberInfo(m).nonce + 1;
        vm.prank(key(m));
        try tp.quit(cur, nonce) {
            ++nQuits;
            uint256 got = token.balanceOf(key(m)) - w[m];
            if (got > pos.available) _flag("P-5: a leaver received savings or queued refunds before the final debits of their last covered period");
            _book(w);
        } catch { ++nFailedCalls; }
    }

    /// The secretary cures an open shortfall inside its emergency window.
    function inject(uint256) external { _inject(); }
    function _inject() internal {
        if (!_live()) return;
        uint256 count = tp.shortfallCount();
        for (uint256 id = 1; id <= count; ++id) {
            TandaPay.Shortfall memory sf = tp.shortfallInfo(id);
            if (!sf.open || sf.residual == 0) continue;
            address sec = tp.secretary(); uint256 secId = tp.memberIdByKey(sec);
            uint256[] memory w = _wallets();
            vm.prank(sec); token.approve(address(tp), sf.residual);
            uint256 nonce = tp.memberInfo(secId).nonce + 1;
            vm.prank(sec);
            try tp.injectShortfall(id, sf.residual, nonce) { ++nInjections; _book(w); } catch { ++nFailedCalls; vm.prank(sec); token.approve(address(tp), 0); }
            return;
        }
    }
}
