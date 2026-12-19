// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

struct Log { bytes32[] topics; bytes data; address emitter; }
interface LogVm { function getRecordedLogs() external returns (Log[] memory); }

contract RecoveryGas44Test is BaseTest {
    uint256 internal constant DAI = 10 ** 18;
    uint256 internal constant CR = 1_760 * DAI;
    uint256 internal constant BASE = 40 * DAI;
    uint256 internal constant MEMBERS = 44;
    uint256 internal constant PID_SEPT = MARCH + 7;
    uint256 internal constant SEPT_START = AUG_START + 31 days;
    address internal constant CALLER_A = address(0xBEEF);
    address internal constant CALLER_B = address(0xCAFE);

    event LogRecoveryGas(uint256 cap, uint256 calls, uint256 maxGas, uint256 dueBefore, uint256 sweptCount, bytes32 eventDigest, bytes32 stateDigest);

    bytes32 internal constant EXPECTED_EVENT_DIGEST = 0xd62c1edf2ff6b5ff6adde88d7f9dacad16aaef649c54882472a6855ccde53dd4;
    bytes32 internal constant EXPECTED_STATE_DIGEST = 0x4a0129cd2be061c7f36379c3a9e0d3d1737e0cc4604f7402662b09e5ce12eb6b;

    uint256 internal _calls;
    uint256 internal _maxGas;
    uint256[] internal _walletDelta;

    function _key(uint256 id) internal pure returns (address) {
        return address(uint160(0x1000 + id - 1));
    }

    function _sizes44() internal pure returns (uint256[9] memory sizes) {
        sizes = [uint256(4), 4, 4, 4, 5, 5, 5, 6, 7];
    }

    function _payId(uint256 memberId, uint256 periodId) internal {
        (,, uint256 amount,) = tp.premiumQuote(memberId, periodId);
        _approve(_key(memberId), amount);
        uint256 nonce = tp.memberInfo(memberId).nonce + 1;
        vm.prank(_key(memberId));
        tp.payPremium(periodId, amount, nonce, false);
    }

    function _advanceCapped(address caller, uint256 cap) internal returns (bool done, uint256 pending, uint256 used) {
        bytes memory result;
        uint256 beforeGas = gasleft();
        vm.prank(caller);
        bool ok;
        (ok, result) = address(tp).call{gas: cap}(abi.encodeCall(TandaPay.advance, (4)));
        used = beforeGas - gasleft();
        _check(ok, "capped advance failed");
        _le(used, cap, "capped advance exceeded budget");
        (done, pending) = abi.decode(result, (bool, uint256));
        ++_calls;
        if (used > _maxGas) _maxGas = used;
    }

    function _drainCapped(address caller, uint256 cap) internal returns (uint256 calls) {
        for (; calls < 2048; ++calls) {
            (bool done,,) = _advanceCapped(caller, cap);
            if (done) return calls + 1;
        }
        revert("capped maintenance did not drain");
    }

    function _init44(uint256 cap) internal {
        _deploy();
        uint256[9] memory sizes = _sizes44();
        TandaPay.MemberConfig[] memory roster = new TandaPay.MemberConfig[](MEMBERS);
        TandaPay.SubgroupConfig[] memory groups = new TandaPay.SubgroupConfig[](9);
        uint256 id = 1;
        for (uint256 group; group < 9; ++group) {
            groups[group] = TandaPay.SubgroupConfig(id, keccak256(abi.encode("recovery-gas-group", group)));
            for (uint256 index; index < sizes[group]; ++index) {
                roster[id - 1] = TandaPay.MemberConfig(_key(id), group + 1, keccak256(abi.encode("recovery-gas-pledge", id)));
                token.mint(_key(id), 10_000_000 * DAI);
                ++id;
            }
        }
        uint256[] memory successors = new uint256[](2);
        successors[0] = 2;
        successors[1] = 3;
        vm.warp(APR_START - 31 days + 10 days);
        _initialize(CR, "UTC", successors, roster, groups, _calendarN(12), MARCH);
        _eq(tp.originalPremium(), BASE, "44-member base premium");
        _eq(tp.savingsTarget(), 48 * DAI, "44-member separate savings target");
        _eq(tp.firstInitPayment(), 44 * DAI, "44-member first payment");
        for (uint256 memberId = 1; memberId <= MEMBERS; ++memberId) _payId(memberId, PID_MARCH);
        vm.warp(APR_START - 2 days);
        for (uint256 memberId = 1; memberId <= MEMBERS; ++memberId) _payId(memberId, PID_APRIL);
        vm.warp(APR_START);
        _drainCapped(CALLER_A, cap);
        tp.appendNextCalendarMonths(3);
    }

    function _fileAprilClaim() internal returns (uint256 claimId) {
        vm.warp(APR_START + 1 days);
        claimId = tp.nextClaimId();
        uint256 nonce = tp.memberInfo(16).nonce + 1;
        vm.prank(_key(16));
        tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("recovery-gas-evidence"), 1, keccak256("recovery-gas-filing"), nonce));
        TandaPay.ClaimMetadata memory metadata = tp.claimMetadata(claimId);
        uint256 whitelistNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(_key(1));
        tp.whitelistClaim(claimId, metadata.currentVersion, metadata.currentEvidenceHash, keccak256("recovery-gas-review"), keccak256("recovery-gas-writeup"), keccak256("recovery-gas-leader"), whitelistNonce, uint64(2_000_000_000));
    }

    function _defectSix(uint256 claimId) internal {
        uint256[6] memory defectors = [uint256(17), 22, 27, 32, 38, 39];
        uint256[] memory claimIds = new uint256[](1);
        claimIds[0] = claimId;
        for (uint256 index; index < defectors.length; ++index) {
            uint256 memberId = defectors[index];
            uint256 nonce = tp.memberInfo(memberId).nonce + 1;
            vm.prank(_key(memberId));
            tp.defect(PID_APRIL, claimIds, nonce);
        }
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.FRACTURED), "six spread defections did not fracture 44 members");
    }

    function _payActive(uint256 periodId) internal {
        for (uint256 memberId = 1; memberId <= MEMBERS; ++memberId) {
            if (tp.memberInfo(memberId).status != TandaPay.MemberStatus.DEFECTOR) _payId(memberId, periodId);
        }
    }

    function _closeFundedMonth(uint256 periodId, uint256 start, uint256 cap) internal {
        vm.warp(start - 2 days);
        _drainCapped(CALLER_A, cap);
        _payActive(periodId);
        vm.warp(start);
        _drainCapped(CALLER_A, cap);
        vm.warp(start + 3 days);
        _drainCapped(CALLER_A, cap);
    }

    function _dueRefundCount() internal view returns (uint256 count) {
        for (uint256 id = 1; id <= tp.refundCount(); ++id) {
            TandaPay.Refund memory refund = tp.refundInfo(id);
            if (refund.status == TandaPay.RefundStatus.AVAILABLE || (refund.status == TandaPay.RefundStatus.QUEUED && refund.eligibleAt <= block.timestamp)) ++count;
        }
    }

    function _refundSweeps() internal returns (bytes32 digest, uint256 count, uint256 paidTotal, uint256 firstId, uint256 lastId) {
        Log[] memory logs = LogVm(address(vm)).getRecordedLogs();
        bytes32 topic = keccak256("RefundSwept(uint256,uint256,address,uint256,uint256)");
        delete _walletDelta;
        _walletDelta = new uint256[](MEMBERS);
        for (uint256 index; index < logs.length; ++index) {
            if (logs[index].emitter != address(tp) || logs[index].topics.length != 4 || logs[index].topics[0] != topic) continue;
            uint256 id = uint256(logs[index].topics[1]);
            uint256 memberId = uint256(logs[index].topics[2]);
            address recipient = address(uint160(uint256(logs[index].topics[3])));
            (uint256 amount, uint256 sourcePeriodId) = abi.decode(logs[index].data, (uint256, uint256));
            if (count == 0) firstId = id;
            else _check(id > lastId, "RefundSwept records are not strictly ordered by id");
            lastId = id;
            TandaPay.Refund memory refund = tp.refundInfo(id);
            _eq(refund.memberId, memberId, "RefundSwept member mismatch");
            _eq(refund.sourcePeriodId, sourcePeriodId, "RefundSwept source period mismatch");
            _eq(refund.amount, amount, "RefundSwept amount mismatch");
            _eq(_key(memberId), recipient, "RefundSwept recipient mismatch");
            _eq(uint256(refund.status), uint256(TandaPay.RefundStatus.PAID), "swept refund was not marked paid");
            digest = keccak256(abi.encodePacked(digest, id, memberId, recipient, amount, sourcePeriodId));
            paidTotal += amount;
            _walletDelta[memberId - 1] += amount;
            ++count;
        }
    }

    function _stateDigest(bytes32 eventDigest) internal view returns (bytes32) {
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = tp.accounting();
        return keccak256(abi.encode(
            uint256(tp.baseState()), tp.stablePeriodCount(), tp.currentPeriodId(), tp.shortfallCount(), tp.refundCount(),
            b, u, s, q, l, x, f, o, eventDigest
        ));
    }

    function run(uint256 cap, bool requirePause) external {
        uint256 setupCap = 4_000_000;
        _calls = 0;
        _maxGas = 0;
        _init44(setupCap);
        uint256 claimId = _fileAprilClaim();
        vm.warp(MAY_START - 2 days);
        _drainCapped(CALLER_A, setupCap);
        _payActive(PID_MAY);
        vm.warp(MAY_START);
        _drainCapped(CALLER_A, setupCap);
        vm.warp(MAY_START + 1 days);
        _drainCapped(CALLER_A, setupCap);
        _defectSix(claimId);
        vm.warp(MAY_START + 3 days);
        _drainCapped(CALLER_A, setupCap);

        _closeFundedMonth(PID_JUNE, JUNE_START, setupCap);
        _closeFundedMonth(MARCH + 5, JULY_START, setupCap);
        _closeFundedMonth(MARCH + 6, AUG_START, setupCap);
        vm.warp(SEPT_START - 2 days);
        _drainCapped(CALLER_A, setupCap);
        _payActive(PID_SEPT);
        vm.warp(SEPT_START);
        _drainCapped(CALLER_A, setupCap);
        (,,, uint256 recoveryClose) = tp.monthConfig(AUGUST);
        vm.warp(recoveryClose);

        uint256 dueBefore = _dueRefundCount();
        _check(dueBefore > 24, "recovery fixture must contain a genuine multi-page refund queue");
        _calls = 0;
        _maxGas = 0;
        uint256[] memory walletBefore = new uint256[](MEMBERS);
        for (uint256 memberId = 1; memberId <= MEMBERS; ++memberId) walletBefore[memberId - 1] = token.balanceOf(_key(memberId));
        uint256 contractBefore = token.balanceOf(address(tp));

        vm.recordLogs();
        address caller = CALLER_A;
        uint256 pausedJobId;
        bool resumeChecked;
        uint256 previousDue = dueBefore;
        bool paused;
        bool done;
        uint256 pending;
        for (uint256 step; step < 2048; ++step) {
            (uint256 jobBefore,, uint8 phaseBefore, uint256 cursorBefore, uint256 pendingBefore, bool activeBefore) = tp.maintenanceProgress();
            (done, pending,) = _advanceCapped(caller, cap);
            uint256 dueAfter = _dueRefundCount();
            (uint256 jobAfter, uint8 kindAfter, uint8 phaseAfter, uint256 cursorAfter, uint256 pendingAfter, bool activeAfter) = tp.maintenanceProgress();
            if (!done) _check(pending > 0 && pendingBefore > 0, "pending status was not truthful while work remained");
            _check(dueAfter < previousDue || cursorAfter > cursorBefore || phaseAfter != phaseBefore || pendingAfter < pendingBefore || jobAfter != jobBefore || (!activeBefore && activeAfter), "recovery call made no forward progress");
            if (paused && !resumeChecked) {
                if (activeAfter && kindAfter == uint8(TandaPay.JobKind.MEMBER_RELEASE) && phaseAfter == 4) _eq(jobAfter, pausedJobId, "refund sweep job identity changed across pause/resume");
                resumeChecked = true;
            }
            if (!paused && dueAfter < previousDue && dueAfter > 0 && activeAfter) {
                paused = true;
                pausedJobId = jobAfter;
                caller = CALLER_B;
            }
            previousDue = dueAfter;
            if (done) break;
        }
        _check(done, "recovery did not drain");
        _check(paused || !requirePause, "recovery did not pause with refund work remaining");
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.DEFAULT), "recovery did not return to DEFAULT");
        _eq(_dueRefundCount(), 0, "recovery left due refunds unpaid");

        (bytes32 eventDigest, uint256 sweptCount, uint256 paidTotal, uint256 firstId, uint256 lastId) = _refundSweeps();
        _check(sweptCount >= dueBefore, "recovery did not sweep every initially due refund");
        for (uint256 memberId = 1; memberId <= MEMBERS; ++memberId) {
            _eq(token.balanceOf(_key(memberId)) - walletBefore[memberId - 1], _walletDelta[memberId - 1], "wallet delta does not match ordered refund events");
            _eq(tp.availableRefund(memberId), 0, "paid refund remained withdrawable");
        }
        _eq(contractBefore - token.balanceOf(address(tp)), paidTotal, "contract balance did not decrease by exact refund total");
        _assertAccounting();

        (bool extraDone,,) = _advanceCapped(CALLER_B, cap);
        _check(extraDone, "further advance did not report quiescence");
        (bytes32 afterDigest, uint256 afterCount,, uint256 afterFirstId,) = _refundSweeps();
        if (afterCount > 0) _check(afterFirstId > lastId, "further advance paid a refund twice");
        _assertAccounting();

        bytes32 stateDigest = _stateDigest(eventDigest);
        _eq(eventDigest, EXPECTED_EVENT_DIGEST, "ordered refund events differ from unmodified 4M baseline");
        _eq(stateDigest, EXPECTED_STATE_DIGEST, "final financial state differs from unmodified 4M baseline");
        emit LogRecoveryGas(cap, _calls, _maxGas, dueBefore, sweptCount, eventDigest, stateDigest);
    }

    function testRecoveryGas3M() public {
        this.run(3_000_000, true);
    }

    function testRecoveryGas4M() public {
        this.run(4_000_000, true);
    }

    function testRecoveryGas4MComparison() public {
        this.run(4_000_000, false);
    }
}
