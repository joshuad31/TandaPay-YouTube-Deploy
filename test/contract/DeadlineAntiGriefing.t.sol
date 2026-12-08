// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract DeadlineAntiGriefingTest is BaseTest {
    uint256 internal constant CALL_CAP = 3_000_000;
    uint256 internal constant SEPT_START = AUG_START + 31 days;
    uint256 internal constant OCT_START = SEPT_START + 30 days;
    uint256 internal constant NOV_START = OCT_START + 31 days;
    uint256 internal constant DEC_START = NOV_START + 30 days;
    uint256 internal constant JAN_START = DEC_START + 31 days;
    uint256 internal constant FEB_START = JAN_START + 31 days;
    uint256 internal constant PID_SEPT = PID_MARCH + 6;
    uint256 internal constant PID_OCT = PID_MARCH + 7;
    uint256 internal constant PID_NOV = PID_MARCH + 8;
    uint256 internal constant PID_DEC = PID_MARCH + 9;
    uint256 internal constant PID_JAN = PID_MARCH + 10;
    uint256 internal constant PID_FEB = PID_MARCH + 11;

    struct Progress {
        uint256 jobId;
        uint8 kind;
        uint8 phase;
        uint256 cursor;
        uint256 pending;
        bool active;
    }

    event LogMaxGas(string name, uint256 value);
    event LogCalls(string name, uint256 value);
    error CappedCallFailed(bytes result);
    error UnexpectedCount(uint256 actual, uint256 expected);
    error UnexpectedShortfall(uint256 id, uint256 escrowId, uint256 amount, uint8 cause, uint256 residual);
    error UnexpectedRecovery(uint8 state, uint256 stableCount, uint256 currentPeriodId, uint256 shortfallCount);

    function _progress() internal view returns (Progress memory p) {
        (p.jobId, p.kind, p.phase, p.cursor, p.pending, p.active) = tp.maintenanceProgress();
    }

    function _sameProgress(Progress memory a, Progress memory b) internal pure {
        _eq(a.jobId, b.jobId, "job identity changed");
        _eq(uint256(a.kind), uint256(b.kind), "job kind changed");
        _eq(uint256(a.phase), uint256(b.phase), "job phase changed");
        _eq(a.cursor, b.cursor, "job cursor changed");
        _eq(a.pending, b.pending, "pending count changed");
        _check(a.active == b.active, "job active flag changed");
    }

    function _callCapped(address caller, bytes memory data) internal returns (bytes memory result, uint256 used) {
        uint256 beforeGas = gasleft();
        vm.prank(caller);
        bool ok;
        (ok, result) = address(tp).call{gas: CALL_CAP}(data);
        used = beforeGas - gasleft();
        if (!ok) revert CappedCallFailed(result);
        _le(used, CALL_CAP, "whole protocol call exceeded 3M");
    }

    function _advanceCapped(address caller, uint256 maxSteps)
        internal returns (bool done, uint256 pending, uint256 used)
    {
        bytes memory result;
        (result, used) = _callCapped(caller, abi.encodeCall(TandaPay.advance, (maxSteps)));
        (done, pending) = abi.decode(result, (bool, uint256));
    }

    function _drainCapped(address caller) internal returns (uint256 calls) {
        for (; calls < 2048; ++calls) {
            (bool done,,) = _advanceCapped(caller, 4);
            if (done) return calls + 1;
        }
        revert("bounded maintenance did not drain in 2048 capped calls");
    }

    function _payMemberCapped(uint256 index, uint256 periodId) internal returns (uint256 used) {
        return _payKeyCapped(people[index], index + 1, periodId);
    }

    function _payKeyCapped(address who, uint256 memberId, uint256 periodId) internal returns (uint256 used) {
        (,, uint256 amount,) = tp.premiumQuote(memberId, periodId);
        _approve(who, amount);
        bytes memory result;
        (result, used) = _callCapped(
            who,
            abi.encodeCall(TandaPay.payPremium, (periodId, amount, tp.memberInfo(memberId).nonce + 1, false))
        );
        _check(result.length == 0, "payPremium unexpectedly returned data");
        _check(tp.contribution(periodId, memberId).paid, "capped premium did not commit");
    }

    uint256 private _nextClaimId = 1;

    function _init16Long() internal {
        _deploy();
        for (uint256 i = 12; i < 16; ++i) {
            people[i] = address(uint160(0x1000 + i));
            token.mint(people[i], 1_000_000);
        }
        TandaPay.MemberConfig[] memory r = new TandaPay.MemberConfig[](16);
        TandaPay.SubgroupConfig[] memory s = new TandaPay.SubgroupConfig[](4);
        for (uint256 i; i < 16; ++i) {
            r[i] = TandaPay.MemberConfig(people[i], i / 4 + 1, keccak256(abi.encode("deadline-pledge", i)));
            if (i % 4 == 0) s[i / 4] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("deadline-group", i)));
        }
        uint256[] memory successors = new uint256[](2);
        successors[0] = 2;
        successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(1600, "UTC", successors, r, s, _calendarN(24), MARCH);
        for (uint256 i; i < 16; ++i) _payInitAt(i, PID_MARCH);
    }

    function _ordinary16Long() internal {
        vm.warp(APR_START - 2 days);
        for (uint256 i; i < 16; ++i) _payMemberCapped(i, PID_APRIL);
        vm.warp(APR_START);
        _drainCapped(address(0xBEEF));
    }

    function _secretaryMemberId() internal view returns (uint256) {
        address secretary = tp.secretary();
        for (uint256 id = 1; id <= tp.memberCount(); ++id) {
            if (tp.memberInfo(id).key == secretary) return id;
        }
        revert("secretary is not a member");
    }

    function _fileAndWhitelist(uint256 periodId, uint256 filerIndex) internal returns (uint256 claimId) {
        claimId = _nextClaimId++;
        (, uint64 start,,) = tp.monthConfig(tp.periodInfo(periodId).monthIndex);
        TandaPay.FileClaimInput memory q = _claimInput(
            periodId,
            start,
            new address[](0),
            keccak256(abi.encode("deadline-evidence", claimId)),
            1,
            keccak256(abi.encode("deadline-filing", claimId)),
            tp.memberInfo(filerIndex + 1).nonce + 1
        );
        vm.prank(address(uint160(0x1000 + filerIndex)));
        tp.fileClaimCommitment(q);
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(claimId);
        address secretary = tp.secretary();
        uint256 secretaryNonce = tp.memberInfo(_secretaryMemberId()).nonce + 1;
        vm.prank(secretary);
        tp.whitelistClaim(
            claimId,
            metadata.currentVersion,
            metadata.currentEvidenceHash,
            keccak256(abi.encode("deadline-review", claimId)),
            keccak256(abi.encode("deadline-writeup", claimId)),
            keccak256(abi.encode("deadline-leader", claimId)),
            secretaryNonce,
            uint64(2_000_000_000)
        );
    }

    function _defectMember(uint256 index, uint256 periodId, uint256 claimId) internal {
        uint256[] memory ids = new uint256[](1);
        ids[0] = claimId;
        uint256 nonce = tp.memberInfo(index + 1).nonce + 1;
        vm.prank(address(uint160(0x1000 + index)));
        tp.defect(periodId, ids, nonce);
    }
    function _expectDeadlineReject(address caller, bytes memory data) internal {
        vm.prank(caller);
        (bool ok, bytes memory reason) = address(tp).call(data);
        _check(!ok, "deadline call unexpectedly succeeded");
        _check(reason.length == 4 && (bytes4(reason) == TandaPay.WindowClosed.selector || bytes4(reason) == TandaPay.CatchUpRequired.selector), "unexpected deadline rejection");
    }

    function _defectionFixture() internal {
        _init16Long();
        _ordinary16Long();
        uint256 claimId = _fileAndWhitelist(PID_APRIL, 0);
        _eq(claimId, 1, "unexpected first claim id");
        vm.warp(MAY_START - 2 days);
        for (uint256 i; i < 16; ++i) _payMemberCapped(i, PID_MAY);
        vm.warp(MAY_START);
        _drainCapped(address(0xBEEF));
        vm.warp(MAY_START + 1 days);
    }

    function _payActiveMembers(uint256 periodId) internal {
        for (uint256 i; i < tp.memberCount(); ++i) {
            TandaPay.MemberStatus status = tp.memberInfo(i + 1).status;
            if (status == TandaPay.MemberStatus.ACTIVE || status == TandaPay.MemberStatus.UNPAID_INVALID ||
                status == TandaPay.MemberStatus.PAID_INVALID) _payKeyCapped(address(uint160(0x1000 + i)), i + 1, periodId);
        }
    }

    function _payInitKeyCapped(address who) internal returns (uint256 used) {
        uint256 amount = tp.firstInitPayment();
        _approve(who, amount);
        (, used) = _callCapped(who, abi.encodeCall(TandaPay.payPremium, (PID_MARCH, amount, 1, false)));
    }

    function _init20Long() internal {
        _deploy();
        TandaPay.MemberConfig[] memory members = new TandaPay.MemberConfig[](20);
        TandaPay.SubgroupConfig[] memory groups = new TandaPay.SubgroupConfig[](5);
        for (uint256 i; i < 20; ++i) {
            address who = address(uint160(0x1000 + i));
            token.mint(who, 1_000_000);
            members[i] = TandaPay.MemberConfig(who, i / 4 + 1, keccak256(abi.encode("repeat-pledge", i)));
            if (i % 4 == 0) groups[i / 4] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("repeat-group", i)));
        }
        uint256[] memory successors = new uint256[](2);
        successors[0] = 2;
        successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(2000, "UTC", successors, members, groups, _calendarN(24), MARCH);
        for (uint256 i; i < 20; ++i) _payInitKeyCapped(members[i].key);
        vm.warp(APR_START - 2 days);
        _payActiveMembers(PID_APRIL);
        vm.warp(APR_START);
        _drainCapped(address(0xBEEF));
    }

    function _init70AtAprilClose() internal returns (TandaPay.MemberConfig[] memory) {
        _deploy();
        TandaPay.MemberConfig[] memory members = new TandaPay.MemberConfig[](70);
        TandaPay.SubgroupConfig[] memory groups = new TandaPay.SubgroupConfig[](14);
        for (uint256 i; i < 70; ++i) {
            address who = address(uint160(0x1000 + i));
            token.mint(who, 1_000_000_000);
            members[i] = TandaPay.MemberConfig(who, i / 5 + 1, keccak256(abi.encode("grief-pledge", i)));
        }
        for (uint256 i; i < 14; ++i) groups[i] = TandaPay.SubgroupConfig(i * 5 + 1, keccak256(abi.encode("grief-group", i)));
        uint256[] memory successors = new uint256[](2);
        successors[0] = 2;
        successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(7000, "UTC", successors, members, groups, _calendarN(14), MARCH);
        for (uint256 i; i < 70; ++i) {
            uint256 amount = tp.firstInitPayment();
            _approve(members[i].key, amount);
            (, uint256 used) = _callCapped(
                members[i].key,
                abi.encodeCall(TandaPay.payPremium, (PID_MARCH, amount, 1, false))
            );
            _le(used, CALL_CAP, "initialization premium exceeded 3M");
        }
        vm.warp(APR_START - 2 days);
        for (uint256 i; i < 70; ++i) _payKeyCapped(members[i].key, i + 1, PID_APRIL);
        vm.warp(APR_START);
        return members;
    }

    function _drainSetupUncapped() internal {
        for (uint256 calls; calls < 2048; ++calls) {
            (bool done,) = tp.advance(4);
            if (done) return;
        }
        revert("uncapped 70-member setup did not drain");
    }

    function _init70NoClaim() internal {
        TandaPay.MemberConfig[] memory members = _init70AtAprilClose();
        // Setup only: the dedicated cap test below separately proves this close
        // currently exceeds 3M. Bypass it here so the paged-job assertions run.
        _drainSetupUncapped();
        vm.warp(MAY_START - 2 days);
        _drainSetupUncapped();
        for (uint256 i; i < 70; ++i) _payKeyCapped(members[i].key, i + 1, PID_MAY);
        vm.warp(MAY_START);
        _drainSetupUncapped();
        vm.warp(MAY_START + 3 days);
    }

    function test70MemberPremiumCloseFitsThreeMillionWholeCallCap() public {
        _init70AtAprilClose();
        for (uint256 call; call < 4 && !tp.periodInfo(PID_APRIL).s1Closed; ++call) {
            uint256 beforeGas = gasleft();
            bool ok;
            bytes memory result;
            (ok, result) = address(tp).call{gas: CALL_CAP}(abi.encodeCall(TandaPay.advance, (4)));
            _le(beforeGas - gasleft(), CALL_CAP, "70-member close exceeded submitted 3M gas");
            if (!ok) revert CappedCallFailed(result);
        }
        _check(tp.periodInfo(PID_APRIL).s1Closed, "capped close did not commit");
    }

    function testZeroAndTinyStepsCannotResetOrMultiplySeventyMemberReturnPasses() public {
        _init70NoClaim();
        uint256 maxGas;
        uint256 cappedCalls;
        address abandonedInitiator = address(0xBAD);
        address outsiderA = address(0xA11CE);
        address outsiderB = address(0xB0B);

        for (uint256 i; i < 128 && uint256(_progress().kind) != uint256(TandaPay.JobKind.NO_CLAIM_RETURN); ++i) {
            uint256 used;
            (,, used) = _advanceCapped(abandonedInitiator, 1);
            if (used > maxGas) maxGas = used;
            ++cappedCalls;
        }
        Progress memory started = _progress();
        _check(started.active, "return job was not initiated");
        _eq(uint256(started.kind), uint256(TandaPay.JobKind.NO_CLAIM_RETURN), "expected no-claim return job");
        _eq(started.cursor, 1, "first page has not started");
        _eq(started.pending, 6, "70 members require six 12-record pages");
        _check(started.jobId != 0, "maintenance job has no identity");
        uint256 initialCalls = cappedCalls;

        for (uint256 i; i < 4; ++i) {
            (bool done, uint256 pending, uint256 used) = _advanceCapped(outsiderA, 0);
            if (used > maxGas) maxGas = used;
            ++cappedCalls;
            _check(!done && pending == 6, "zero-step call changed pending work");
            _sameProgress(started, _progress());
        }

        uint256[6] memory expectedCursors = [uint256(13), 25, 37, 49, 61, 71];
        for (uint256 page; page < 6; ++page) {
            uint256 used;
            bool done;
            uint256 pending;
            (done, pending, used) = _advanceCapped(page == 1 ? abandonedInitiator : outsiderB, 1);
            if (used > maxGas) maxGas = used;
            ++cappedCalls;
            Progress memory next = _progress();
            _eq(next.jobId, started.jobId, "adversarial call replaced the job");
            _eq(next.cursor, expectedCursors[page], "cursor did not advance by one canonical page");
            _eq(next.pending, 5 - page, "pending page count is not monotonic");
            if (page == 5) {
                _check(done && pending == 0 && !next.active, "sixth page did not finish the job");
            } else {
                _check(!done && next.active, "return job finished before its final page");
            }
            (,, used) = _advanceCapped(outsiderA, 0);
            if (used > maxGas) maxGas = used;
            ++cappedCalls;
            _sameProgress(next, _progress());
        }

        Progress memory completed = _progress();
        (bool doneAfter, uint256 pendingAfter, uint256 used) = _advanceCapped(outsiderB, 0);
        if (used > maxGas) maxGas = used;
        ++cappedCalls;
        _check(doneAfter && pendingAfter == 0, "completed job reported due work");
        _eq(_progress().jobId, completed.jobId, "completed job was reopened");
        _check(!_progress().active, "completed job became active again");
        _eq(cappedCalls, initialCalls + 17, "unexpected maintenance transaction count");
        _eq(tp.availableRefund(1), 100, "70-member return was not materialized exactly once");

        vm.warp(JUNE_START - 2 days);
        _drainCapped(outsiderA);
        _approve(people[0], 0);
        uint256 beforeBalance = token.balanceOf(people[0]);
        (, used) = _callCapped(
            people[0], abi.encodeCall(TandaPay.payPremium, (PID_JUNE, 100, tp.memberInfo(1).nonce + 1, false))
        );
        if (used > maxGas) maxGas = used;
        _eq(token.balanceOf(people[0]), beforeBalance, "post-maintenance premium was not fully credit-funded");
        _check(tp.contribution(PID_JUNE, 1).paid, "remaining member could not pay after continuation");
        _assertAccounting();
        emit LogMaxGas("70-member capped call max gas", maxGas);
        emit LogCalls("70-member maintenance calls", cappedCalls);
    }

    function testDuplicateAndRevertedDefectionsDoNotResetTheOnlyStage3Job() public {
        _defectionFixture();
        uint256[] memory claimIds = new uint256[](1);
        claimIds[0] = 1;
        uint256 initialJob = _progress().jobId;
        uint256 initialPending = tp.pendingSteps();

        uint256 firstNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(people[0]);
        tp.defect(PID_APRIL, claimIds, firstNonce);
        _eq(tp.shortfallCount(), 2, "one valid defection must create only claim and next-escrow tallies");
        _eq(tp.periodInfo(PID_APRIL).defectorCount, 1, "defector count incremented more than once");
        _eq(_progress().jobId, initialJob, "defection launched a community-wide job");

        uint256 countAfterFirst = tp.shortfallCount();
        uint256 nonceAfterFirst = tp.memberInfo(1).nonce;
        vm.prank(people[0]);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.AlreadyDefected.selector));
        tp.defect(PID_APRIL, claimIds, nonceAfterFirst + 1);
        _eq(tp.shortfallCount(), countAfterFirst, "duplicate defection multiplied shortfalls");
        _eq(tp.memberInfo(1).nonce, nonceAfterFirst, "duplicate defection consumed nonce");
        _eq(tp.periodInfo(PID_APRIL).defectorCount, 1, "duplicate defection multiplied defector count");

        uint256[] memory badClaims = new uint256[](1);
        badClaims[0] = 999;
        uint256 nonceBeforeRevert = tp.memberInfo(2).nonce;
        vm.prank(people[1]);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.ClaimNotWhitelisted.selector));
        tp.defect(PID_APRIL, badClaims, nonceBeforeRevert + 1);
        _eq(tp.memberInfo(2).nonce, nonceBeforeRevert, "reverted defection consumed nonce");
        _eq(uint256(tp.memberInfo(2).status), uint256(TandaPay.MemberStatus.ACTIVE), "reverted defection changed status");
        _eq(tp.shortfallCount(), countAfterFirst, "reverted defection created work");
        _eq(tp.pendingSteps(), initialPending, "failed defection created pending maintenance");

        vm.prank(people[1]);
        tp.defect(PID_APRIL, claimIds, nonceBeforeRevert + 1);
        _eq(tp.shortfallCount(), 4, "two valid defections must create exactly four tallies");
        _eq(tp.periodInfo(PID_APRIL).defectorCount, 2, "second valid defection not counted once");
        uint256 secondDuplicateNonce = tp.memberInfo(2).nonce + 1;
        vm.prank(people[1]);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.AlreadyDefected.selector));
        tp.defect(PID_APRIL, claimIds, secondDuplicateNonce);
        _eq(tp.shortfallCount(), 4, "second duplicate defection multiplied work");

        vm.warp(MAY_START + 3 days);
        (,, uint256 ignored) = _advanceCapped(people[0], 1);
        Progress memory started = _progress();
        _check(started.active, "Stage 3 job did not start");
        _eq(uint256(started.kind), uint256(TandaPay.JobKind.STAGE3_CLOSE), "unexpected initiated job");
        uint256 pendingAtStart = started.pending;

        uint256 abandonedDuplicateNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(people[0]);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.CatchUpRequired.selector));
        tp.defect(PID_APRIL, claimIds, abandonedDuplicateNonce);
        _sameProgress(started, _progress());
        (,, uint256 ignoredZero) = _advanceCapped(address(0xBAD), 0);
        _sameProgress(started, _progress());

        uint256 calls;
        uint256 maxGas;
        uint256 callBound = pendingAtStart;
        uint256 jobTransitions;
        bool sawReturnJob;
        uint256 allocationTransitions;
        uint256 resumedParents;
        Progress memory current = started;
        while (current.active) {
            Progress memory before = current;
            uint256 used;
            (,, used) = _advanceCapped(calls % 2 == 0 ? address(0xA11CE) : address(0xB0B), 1);
            if (used > maxGas) maxGas = used;
            ++calls;
            current = _progress();
            if (current.active) {
                if (current.jobId == before.jobId) {
                    if (current.phase == before.phase && current.cursor < before.cursor) _check(current.pending < before.pending, "continuation reset an active job cursor without progress");
                    _check(current.pending <= before.pending, "continuation increased active pending work");
                } else {
                    _check(current.jobId > before.jobId, "continuation reused or reset a job identity");
                    if (uint256(current.kind) == uint256(TandaPay.JobKind.ALLOCATION)) { ++allocationTransitions; if (calls + current.pending + 8 > callBound) callBound = calls + current.pending + 8; }
                    else if (uint256(current.kind) == uint256(TandaPay.JobKind.STAGE3_CLOSE) || uint256(current.kind) == uint256(TandaPay.JobKind.PREMIUM_CLOSE)) { ++resumedParents; if (calls + current.pending + 8 > callBound) callBound = calls + current.pending + 8; }
                    else {
                        _eq(uint256(current.kind), uint256(TandaPay.JobKind.NO_CLAIM_RETURN), "unexpected chained job");
                        ++jobTransitions;
                        sawReturnJob = true;
                        if (calls + current.pending + 8 > callBound) callBound = calls + current.pending + 8;
                    }
                }
            }
            if (calls > callBound) revert UnexpectedCount(calls, callBound);
        }
        _check(sawReturnJob, "expected exactly one chained excess-return job");
        _check(allocationTransitions >= 1, "expected bounded allocation sub-job before return");
        _check(resumedParents >= 1, "allocation did not resume its parent close");
        _eq(jobTransitions, 1, "continuation multiplied chained full-community jobs");
        _eq(tp.periodInfo(PID_APRIL).defectorCount, 2, "continuation changed the frozen defector count");
        _eq(tp.shortfallCount(), 5, "continuation did not create exactly one cascade tally");
        TandaPay.Shortfall memory cascade = tp.shortfallInfo(5);
        _eq(cascade.escrowId, PID_MAY, "cascade tally targeted the wrong escrow");
        _eq(uint256(cascade.cause), uint256(TandaPay.Cause.DEFECTOR), "cascade tally has the wrong cause");
        _eq(cascade.residual, 0, "cascade tally was not cured");
        _check(!cascade.open, "cascade tally remained open");
        _check(tp.periodInfo(PID_APRIL).s3Closed, "permissionless continuation did not close Stage 3");
        _assertAccounting();
        emit LogMaxGas("16-member Stage 3 continuation max gas", maxGas);
        emit LogCalls("16-member continuation calls", calls);
    }

    function testDefectionBeforeAtAndAfterStage3Deadline() public {
        _defectionFixture();
        uint256 snapshot = vm.snapshot();
        uint256[] memory claimIds = new uint256[](1);
        claimIds[0] = 1;

        vm.warp(MAY_START - 1);
        uint256 beforeOpenNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(people[0]);
        // Stage 3 has not opened yet; the call fails before any maintenance work.
        vm.expectRevert(abi.encodeWithSelector(TandaPay.WindowClosed.selector));
        tp.defect(PID_APRIL, claimIds, beforeOpenNonce);
        _eq(tp.shortfallCount(), 0, "pre-window defection created a shortfall");

        _check(vm.revertTo(snapshot), "could not restore opening-boundary fixture");
        vm.warp(MAY_START);
        uint256 beforeBalance = token.balanceOf(people[0]);
        _defectMember(0, PID_APRIL, 1);
        _check(token.balanceOf(people[0]) > beforeBalance, "at-open defection did not pay own funds");
        _eq(tp.periodInfo(PID_APRIL).defectorCount, 1, "at-open defection was not accepted once");

        _check(vm.revertTo(snapshot), "could not restore closing-boundary fixture");
        vm.warp(MAY_START + 3 days - 1);
        _defectMember(0, PID_APRIL, 1);
        _check(tp.contribution(PID_APRIL, 1).defected, "last-second defection was not accepted");

        _check(vm.revertTo(snapshot), "could not restore at-close fixture");
        vm.warp(MAY_START + 3 days);
        uint256 atCloseNonce = tp.memberInfo(1).nonce + 1;
        _expectDeadlineReject(people[0], abi.encodeCall(TandaPay.defect, (PID_APRIL, claimIds, atCloseNonce)));
        _check(!tp.periodInfo(PID_APRIL).s3Closed, "reverted at-deadline call partially committed");
        _drainCapped(address(0xA11CE));
        _check(tp.periodInfo(PID_APRIL).s3Closed, "at-deadline transition did not finalize silently");
        _check(tp.contribution(PID_APRIL, 1).finalized, "at-deadline contribution was not protected");

        _check(vm.revertTo(snapshot), "could not restore after-close fixture");
        vm.warp(MAY_START + 3 days + 1);
        uint256 afterCloseNonce = tp.memberInfo(1).nonce + 1;
        _expectDeadlineReject(people[0], abi.encodeCall(TandaPay.defect, (PID_APRIL, claimIds, afterCloseNonce)));
        _check(!tp.periodInfo(PID_APRIL).s3Closed, "reverted late call partially committed");
        _drainCapped(address(0xB0B));
        _check(tp.periodInfo(PID_APRIL).s3Closed, "late processing moved the Stage 3 deadline");
        _assertAccounting();
    }

    function testInjectionBeforeAtAndAfterAbsolutePremiumDeadline() public {
        _init16Long();
        _ordinary16Long();
        vm.warp(MAY_START - 2 days);
        for (uint256 i; i < 13; ++i) _payMemberCapped(i, PID_MAY);
        vm.warp(MAY_START);
        _drainCapped(address(0xBEEF));
        _eq(tp.shortfallCount(), 1, "fixture must have one unpaid-invalid shortfall");
        TandaPay.Shortfall memory sf = tp.shortfallInfo(1);
        _check(sf.open && sf.residual != 0, "fixture shortfall is not open");
        _eq(sf.deadline, MAY_START + 1 days, "premium cure deadline is not absolute");
        uint256 snapshot = vm.snapshot();
        address secretary = tp.secretary();
        uint256 secretaryNonce = tp.memberInfo(_secretaryMemberId()).nonce + 1;

        vm.warp(uint256(sf.deadline) - 1);
        (,, uint256 ignoredZero) = _advanceCapped(address(0xBAD), 0);
        (,, uint256 ignoredOne) = _advanceCapped(address(0xBAD), 1);
        _eq(tp.premiumFreezeDeadline(), sf.deadline, "maintenance reset the cure deadline");
        _approve(secretary, sf.residual);
        vm.prank(secretary);
        tp.injectShortfall(1, sf.residual, secretaryNonce);
        _eq(tp.shortfallInfo(1).residual, 0, "last-second injection did not cure");
        _eq(uint256(tp.overlay()), uint256(TandaPay.Overlay.NONE), "cure did not clear overlay");

        _check(vm.revertTo(snapshot), "could not restore at-deadline fixture");
        vm.warp(uint256(sf.deadline));
        _approve(secretary, sf.residual);
        vm.prank(secretary);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.CatchUpRequired.selector));
        tp.injectShortfall(1, sf.residual, secretaryNonce);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "reverted injection partially terminated");
        _eq(tp.shortfallInfo(1).residual, sf.residual, "reverted injection changed residual");
        _eq(tp.premiumFreezeDeadline(), sf.deadline, "reverted injection reset deadline");
        (bool done,,) = _advanceCapped(address(0xA11CE), 1);
        _check(!done, "termination checkpoint unexpectedly completed in one step");
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.TERMINATED), "deadline did not terminate when advanced");
        _drainCapped(address(0xA11CE));

        _check(vm.revertTo(snapshot), "could not restore after-deadline fixture");
        vm.warp(uint256(sf.deadline) + 1);
        _approve(secretary, sf.residual);
        vm.prank(secretary);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.CatchUpRequired.selector));
        tp.injectShortfall(1, sf.residual, secretaryNonce);
        _eq(tp.shortfallInfo(1).residual, sf.residual, "late injection changed residual");
        _eq(tp.premiumFreezeDeadline(), sf.deadline, "late processing reset deadline");
        _drainCapped(address(0xB0B));
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.TERMINATED), "late advance did not terminate");
        _assertAccounting();
    }

    function testRepeatedFractureAndRecoveryRemainBoundedAndMonotonic() public {
        _init20Long();
        uint256 firstClaim = _fileAndWhitelist(PID_APRIL, 4);
        vm.warp(MAY_START - 2 days);
        _payActiveMembers(PID_MAY);
        vm.warp(MAY_START);
        uint256 totalCalls = _drainCapped(address(0xBEEF));
        vm.warp(MAY_START + 1 days);
        _defectMember(4, PID_APRIL, firstClaim);
        _defectMember(5, PID_APRIL, firstClaim);
        _defectMember(6, PID_APRIL, firstClaim);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "first fracture missing");
        _eq(tp.shortfallCount(), 6, "first fracture multiplied tallies");
        vm.warp(MAY_START + 3 days);
        totalCalls += _drainCapped(address(0xBAD));
        uint256 firstRecoveryJob = _progress().jobId;

        totalCalls += _recoverFourPeriods(JUNE_START, PID_JUNE);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "first recovery missing");
        _eq(tp.memberCount(), 20, "first recovery lost lifetime member records");
        _eq(tp.shortfallCount(), 7, "first recovery did not add exactly one cascade tally");
        _assertClosedCascade(7, PID_MAY);
        uint256 secondFractureBaseline = tp.shortfallCount();

        vm.warp(SEPT_START + 1 days);
        uint256 secondClaim = _fileAndWhitelist(PID_SEPT, 0);
        _eq(secondClaim, 2, "unexpected second claim id");
        vm.warp(OCT_START - 2 days);
        _payActiveMembers(PID_OCT);
        vm.warp(OCT_START);
        totalCalls += _drainCapped(address(0xBEEF));
        vm.warp(OCT_START + 1 days);
        _defectMember(8, PID_SEPT, secondClaim);
        _defectMember(9, PID_SEPT, secondClaim);
        _defectMember(10, PID_SEPT, secondClaim);
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "second fracture missing");
        _eq(tp.periodInfo(PID_SEPT).defectorCount, 3, "second fracture denominator/count wrong");
        _eq(tp.shortfallCount(), secondFractureBaseline + 6, "second fracture multiplied tallies");
        vm.warp(OCT_START + 3 days);
        totalCalls += _drainCapped(address(0xA11CE));
        _check(_progress().jobId > firstRecoveryJob, "maintenance job identity reset between fractures");

        totalCalls += _recoverFourPeriods(NOV_START, PID_NOV);
        if (tp.baseState() != TandaPay.BaseState.DEFAULT) {
            revert UnexpectedRecovery(uint8(tp.baseState()), tp.stablePeriodCount(), tp.currentPeriodId(), tp.shortfallCount());
        }
        _eq(tp.memberCount(), 20, "second recovery lost lifetime member records");
        _eq(tp.shortfallCount(), secondFractureBaseline + 7, "second recovery did not add exactly one cascade tally");
        _assertClosedCascade(secondFractureBaseline + 7, PID_OCT);
        _le(totalCalls, 2048, "repeated fracture/recovery needed unbounded maintenance");
        _assertAccounting();
        emit LogCalls("two fracture/recovery cycles capped calls", totalCalls);
    }

    function _assertClosedCascade(uint256 id, uint256 escrowId) internal {
        TandaPay.Shortfall memory sf = tp.shortfallInfo(id);
        _eq(sf.escrowId, escrowId, "cascade tally targeted the wrong escrow");
        _eq(uint256(sf.cause), uint256(TandaPay.Cause.DEFECTOR), "cascade tally has the wrong cause");
        _eq(sf.residual, 0, "cascade tally was not cured");
        _check(!sf.open, "cascade tally remained open");
    }

    function _recoverFourPeriods(uint256 firstStart, uint256 firstPeriodId) internal returns (uint256 calls) {
        uint256[4] memory starts = [firstStart, firstStart + 31 days, firstStart + 61 days, firstStart + 92 days];
        for (uint256 month; month < 4; ++month) {
            vm.warp(starts[month] - 2 days);
            calls += _drainCapped(address(0xB0B));
            _payActiveMembers(firstPeriodId + month);
            vm.warp(starts[month]);
            calls += _drainCapped(address(0xB0B));
            vm.warp(starts[month] + 3 days);
            calls += _drainCapped(address(0xB0B));
        }
    }
}
