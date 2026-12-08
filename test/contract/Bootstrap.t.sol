// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract BootstrapTest is BaseTest {
    event log_named_uint(string key, uint256 value);
    uint256 internal constant BASE_TX_GAS_CAP = 3_000_000;

    function _config(uint256 founders) internal returns (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) {
        uint256 groupSize = founders >= 20 ? 5 : 4;
        uint256 groups = (founders + groupSize - 1) / groupSize;
        if (groups > 1 && founders - (groups - 1) * groupSize < 4) --groups;
        uint256 base = founders / groups; uint256 extra = founders % groups;
        cfg.charterHash = keccak256("charter"); cfg.timeZone = "UTC"; cfg.initialCR = 1200;
        cfg.secretary = people[0]; cfg.advocate = people[0];
        cfg.members = new TandaPay.MemberConfig[](founders);
        cfg.subgroups = new TandaPay.SubgroupConfig[](groups);
        cfg.successors = new uint256[](founders);
        cfg.calendar = _calendarN(24); cfg.initialMonthIndex = MARCH; cfg.timeZoneRule = _ruleFor("UTC");
        uint256 offset;
        for (uint256 i; i < groups; ++i) {
            uint256 count = base + (i < extra ? 1 : 0);
            cfg.subgroups[i] = TandaPay.SubgroupConfig(offset + 1, keccak256(abi.encode("bootstrap-group", i)));
            for (uint256 j; j < count; ++j) {
                uint256 memberIndex = offset + j;
                cfg.members[memberIndex] = TandaPay.MemberConfig(address(uint160(0x1000 + memberIndex)), i + 1, keccak256(abi.encode("bootstrap-pledge", memberIndex)));
                cfg.successors[memberIndex] = memberIndex + 1;
            }
            offset += count;
        }
        pages = _bootstrapPages(cfg);
    }

    function _activate70() internal returns (TandaPay.InitializeConfig memory cfg, bytes32 digest) {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        TandaPay.BootstrapPage[] memory pages;
        (cfg, pages) = _config(70);
        digest = tp.computeBootstrapDigest(cfg); vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        for (uint256 i; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3); TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            vm.prank(people[0]); tp.applyBootstrapPages(digest, batch);
        }
        vm.prank(people[0]); tp.activateBootstrap(digest);
    }

    function testStagedStateReplayAndPermissionlessCompletion() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(12);
        bytes32 digest = tp.computeBootstrapDigest(cfg);
        vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        TandaPay.BootstrapStatus memory status = tp.bootstrapStatus();
        _eq(uint256(status.phase), uint256(TandaPay.BootstrapPhase.LOADING), "loading phase");
        _eq(status.nextPage, 0, "no pages yet"); _eq(status.totalPages, pages.length, "page total");
        vm.expectRevert(abi.encodeWithSelector(TandaPay.NotInitialized.selector)); tp.advance(4);
        vm.expectRevert(abi.encodeWithSelector(TandaPay.NotInitialized.selector)); tp.memberInfo(1);

        TandaPay.BootstrapPage[] memory first = new TandaPay.BootstrapPage[](1); first[0] = pages[0];
        vm.prank(people[0]); tp.applyBootstrapPages(digest, first);
        _eq(tp.bootstrapStatus().nextPage, 1, "first page applied by member");
        vm.prank(people[1]); tp.applyBootstrapPages(digest, first);
        _eq(tp.bootstrapStatus().nextPage, 1, "verified replay is a no-op");
        vm.prank(people[2]); vm.expectRevert(abi.encodeWithSelector(TandaPay.WrongBootstrapDigest.selector)); tp.applyBootstrapPages(keccak256("wrong"), first);
        for (uint256 i = 1; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3);
            TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            vm.prank(people[i % 3]); tp.applyBootstrapPages(digest, batch);
        }
        _eq(uint256(tp.bootstrapStatus().phase), uint256(TandaPay.BootstrapPhase.READY), "ready phase");
        vm.expectRevert(abi.encodeWithSelector(TandaPay.NotInitialized.selector)); tp.payPremium(PID_MARCH, 110, 1, false);
        vm.prank(people[2]); tp.activateBootstrap(digest);
        _eq(uint256(tp.bootstrapStatus().phase), uint256(TandaPay.BootstrapPhase.ACTIVATED), "activated phase");
        _eq(uint256(tp.baseState()), uint256(TandaPay.BaseState.INITIALIZED), "live state");
        _eq(tp.memberCount(), 12, "founders live"); _eq(tp.subgroupCount(), 3, "groups live");
        _eq(tp.successorCount(), 12, "successors live"); _eq(tp.monthCount(), 24, "calendar live");
        _eq(tp.bootstrapStatus().digest, digest, "digest retained"); _assertAccounting();
    }

    function testWrongBytesFuturePagesAndDuplicateFoundersReject() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(12);
        bytes32 digest = tp.computeBootstrapDigest(cfg);
        vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        TandaPay.BootstrapPage[] memory bad = new TandaPay.BootstrapPage[](1); bad[0] = pages[0]; bad[0].records = abi.encode(uint256(999));
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BootstrapPageHash.selector)); tp.applyBootstrapPages(digest, bad);
        TandaPay.BootstrapPage[] memory future = new TandaPay.BootstrapPage[](1); future[0] = pages[1];
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BootstrapPageOrder.selector)); tp.applyBootstrapPages(digest, future);
    }

    function testDuplicateFounderCannotBeLoaded() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(12);
        cfg.members[1].key = cfg.members[0].key;
        pages = _bootstrapPages(cfg);
        bytes32 digest = tp.computeBootstrapDigest(cfg);
        vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        for (uint256 i; i <= 6; ++i) {
            TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](1); batch[0] = pages[i];
            vm.prank(people[0]); tp.applyBootstrapPages(digest, batch);
        }
        TandaPay.BootstrapPage[] memory founderPage = new TandaPay.BootstrapPage[](1); founderPage[0] = pages[7];
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BadAddress.selector)); tp.applyBootstrapPages(digest, founderPage);
    }

    function testFull70FounderBootstrapFitsBaseTransactionCap() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(70);
        bytes32 digest = tp.computeBootstrapDigest(cfg);
        uint256 before = gasleft(); vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        uint256 beginGas = before - gasleft(); emit log_named_uint("beginBootstrap gas", beginGas);
        _le(beginGas, BASE_TX_GAS_CAP, "begin exceeds Base transaction cap");
        uint256 maxPageGas;
        for (uint256 i; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3);
            TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            before = gasleft(); vm.prank(people[i % 3]); tp.applyBootstrapPages(digest, batch);
            uint256 used = before - gasleft(); if (used > maxPageGas) maxPageGas = used;
            _le(used, BASE_TX_GAS_CAP, "page batch exceeds Base transaction cap");
        }
        emit log_named_uint("max applyBootstrapPages batch gas", maxPageGas);
        before = gasleft(); vm.prank(people[1]); tp.activateBootstrap(digest);
        uint256 activateGas = before - gasleft(); emit log_named_uint("activateBootstrap gas", activateGas);
        _le(activateGas, BASE_TX_GAS_CAP, "activation exceeds Base transaction cap");
        _eq(tp.memberCount(), 70, "all founders active"); _eq(tp.subgroupCount(), 14, "all groups active");
        _eq(tp.successorCount(), 70, "all successors active"); _eq(tp.monthCount(), 24, "24 months active");
        _eq(tp.secretary(), cfg.secretary, "secretary preserved"); _eq(tp.advocate(), cfg.advocate, "advocate preserved");
        _eq(tp.memberInfo(1).key, cfg.members[0].key, "founder key preserved"); _eq(tp.memberInfo(1).subgroupId, uint32(cfg.members[0].subgroupId), "founder subgroup preserved");
        _eq(tp.memberInfo(1).pledgeHash, cfg.members[0].joiningPledgeHash, "founder pledge preserved"); _eq(tp.memberInfo(1).nonce, 0, "founder nonce initialized");
        _eq(tp.subgroupInfo(1).leaderId, uint32(cfg.subgroups[0].leaderMemberId), "subgroup leader preserved"); _eq(tp.successorAt(0), cfg.successors[0], "successor order preserved");
        _eq(tp.currentPeriodId(), PID_MARCH, "initial current period"); _eq(tp.nextPeriodId(), PID_MARCH + 1, "initial next period");
        _eq(tp.coverageRequirement(), cfg.initialCR, "CR preserved"); _eq(tp.membershipAtCRSet(), 70, "membership at CR set");
        _eq(tp.originalPremium(), 18, "original premium formula"); _eq(tp.savingsTarget(), 22, "savings target formula"); _eq(tp.firstInitPayment(), 20, "first initialization payment formula");
        _eq(tp.nextClaimId(), 1, "claim counter"); _eq(tp.nextRefundId(), 1, "refund counter"); _eq(tp.nextShortfallId(), 1, "shortfall counter");
        (uint64 s1, uint64 start, uint64 end, uint64 s3) = tp.monthConfig(MARCH); _eq(uint256(s1), cfg.calendar[0].stage1Start, "first calendar Stage 1"); _eq(uint256(start), cfg.calendar[0].start, "first calendar start"); _eq(uint256(end), cfg.calendar[0].end, "first calendar end"); _eq(uint256(s3), cfg.calendar[0].stage3End, "first calendar Stage 3");
        _assertAccounting();
    }

    function test71FoundersRejectedAtCommitment() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg,) = _config(71);
        bytes32 digest = tp.computeBootstrapDigest(cfg);
        vm.prank(deployer); vm.expectRevert(abi.encodeWithSelector(TandaPay.CommunityFull.selector)); tp.beginBootstrap(cfg, digest);
        _eq(uint256(tp.bootstrapStatus().phase), uint256(TandaPay.BootstrapPhase.NONE), "failed commitment leaves no progress");
    }

    function testInviteAt70RevertsCommunityFull() public {
        _activate70();
        address candidate = address(0xbeef);
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.CommunityFull.selector));
        tp.inviteMember(candidate, 1, keccak256("consent"), 1, block.timestamp + 1 days);
        _eq(tp.memberCount(), 70, "no member 71");
    }

    function testRemovedKeyRotationCannotExecuteOnInitializedContract() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg,) = _config(70);
        address oldKey = address(0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf);
        address newKey = address(0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF);
        cfg.members[0].key = oldKey; cfg.secretary = oldKey; cfg.advocate = oldKey;
        TandaPay.BootstrapPage[] memory pages = _bootstrapPages(cfg);
        bytes32 bootstrapDigest = tp.computeBootstrapDigest(cfg); vm.prank(deployer); tp.beginBootstrap(cfg, bootstrapDigest);
        for (uint256 i; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3); TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            vm.prank(people[0]); tp.applyBootstrapPages(bootstrapDigest, batch);
        }
        vm.prank(people[0]); tp.activateBootstrap(bootstrapDigest);
        uint256 nonce = 1; uint256 deadline = block.timestamp + 1 hours;
        bytes32 domain = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("TandaPay"), keccak256("1"), block.chainid, address(tp)));
        bytes32 inner = keccak256(abi.encode(keccak256("KeyRotation(uint256 memberId,address oldKey,address newKey,uint256 nonce,uint256 deadline)"), uint256(1), oldKey, newKey, nonce, deadline));
        bytes32 digestToSign = keccak256(abi.encodePacked(bytes2(0x1901), domain, inner));
        (uint8 v1, bytes32 r1, bytes32 s1) = vm.sign(uint256(1), digestToSign);
        (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(uint256(2), digestToSign);
        _eq(uint256(uint160(ecrecover(digestToSign, v1, r1, s1))), uint256(uint160(oldKey)), "old key signature");
        _eq(uint256(uint160(ecrecover(digestToSign, v2, r2, s2))), uint256(uint160(newKey)), "new key signature");
        uint256 savingsBefore = tp.memberInfo(1).savings;
        bytes memory rotationCall = abi.encodeWithSelector(bytes4(keccak256("replaceMemberKey(uint256,address,uint256,uint256,bytes,bytes)")), uint256(1), newKey, nonce, deadline, abi.encodePacked(r1, s1, uint8(v1 - 27)), abi.encodePacked(r2, s2, uint8(v2 - 27)));
        vm.prank(newKey); (bool rotated, bytes memory rotationResult) = address(tp).call(rotationCall);
        _check(!rotated && rotationResult.length >= 4, "removed rotation selector executed");
        bytes4 rotationReason; assembly { rotationReason := mload(add(rotationResult, 32)) }
        _check(rotationReason == TandaPay.BadToken.selector, "removed rotation selector did not hit reverting fallback");
        (bool digested, bytes memory digestResult) = address(tp).staticcall(abi.encodeWithSelector(bytes4(keccak256("keyRotationDigest(uint256,address,uint256,uint256)")), uint256(1), newKey, nonce, deadline));
        _check(!digested && digestResult.length >= 4, "removed digest selector executed");
        bytes4 digestReason; assembly { digestReason := mload(add(digestResult, 32)) }
        _check(digestReason == TandaPay.BadToken.selector, "removed digest selector did not hit reverting fallback");
        _eq(tp.memberCount(), 70, "population unchanged"); _eq(tp.memberInfo(1).key, oldKey, "approved key unchanged");
        _eq(tp.memberIdByKey(oldKey), 1, "old key remains approved"); _eq(tp.memberIdByKey(newKey), 0, "new key not admitted");
        _eq(tp.memberInfo(1).savings, savingsBefore, "savings unchanged"); _eq(tp.memberInfo(1).nonce, 0, "nonce unchanged");
    }

    function testFounderBatchSizeGasMeasurements() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(70);
        bytes32 digest = tp.computeBootstrapDigest(cfg); vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        uint256 snap = vm.snapshot();
        uint256[3] memory sizes = [uint256(4), 8, 12];
        for (uint256 s; s < sizes.length; ++s) {
            uint256 pagesPerTx = sizes[s] / 4; uint256 maxGas;
            for (uint256 i; i < pages.length; i += pagesPerTx) {
                uint256 count = _minBootstrap(pages.length - i, pagesPerTx); TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
                for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
                uint256 before = gasleft(); vm.prank(people[0]); tp.applyBootstrapPages(digest, batch);
                uint256 used = before - gasleft(); if (used > maxGas) maxGas = used;
            }
            emit log_named_uint("founders per transaction", sizes[s]); emit log_named_uint("max batch gas", maxGas);
            _le(maxGas, BASE_TX_GAS_CAP, "batch exceeds Base cap"); _le(maxGas, 3_000_000, "batch exceeds 3M owner ceiling");
            _check(vm.revertTo(snap), "snapshot restore");
        }
    }

    function _expectNotInitialized(bytes memory callData) internal {
        (bool ok, bytes memory result) = address(tp).call(callData);
        _check(!ok && result.length >= 4, "mutator did not revert before activation");
        bytes4 reason; assembly { reason := mload(add(result, 32)) }
        _check(reason == TandaPay.NotInitialized.selector, "wrong preactivation revert");
    }
    function testEveryOrdinaryMutatorRejectsBeforeActivation() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(12);
        bytes32 digest = tp.computeBootstrapDigest(cfg); vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        TandaPay.BootstrapPage[] memory first = new TandaPay.BootstrapPage[](1); first[0] = pages[0];
        vm.prank(people[0]); tp.applyBootstrapPages(digest, first);
        uint256[] memory emptyIds = new uint256[](0); address[] memory emptyAddresses = new address[](0);
        TandaPay.FileClaimInput memory claim = TandaPay.FileClaimInput(1, 0, emptyAddresses, bytes32(0), 0, bytes32(0), 1);
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.appendCalendarMonths.selector, new TandaPay.MonthConfig[](0)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.appendNextCalendarMonths.selector, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.advance.selector, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(bytes4(keccak256("syncTime(uint256)")), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.syncThrough.selector, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.payPremium.selector, uint256(1), uint256(1), uint256(1), false));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.createSubgroup.selector, uint256(1), bytes32(0), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.inviteMember.selector, address(1), uint256(1), bytes32(0), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.approveAssignment.selector, uint256(1), uint256(1), uint256(1), true, uint256(1), uint256(1), uint256(1), bytes("")));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.respondToAssignment.selector, uint256(1), true, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.recordJoiningPledge.selector, uint256(1), bytes32(0), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.withdrawRefund.selector, emptyIds, uint256(0)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.fileClaimCommitment.selector, claim));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.whitelistClaim.selector, uint256(1), uint32(1), bytes32(0), bytes32(0), bytes32(0), bytes32(0), uint256(1), uint64(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.finalizeClaim.selector, uint256(1), emptyIds, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.defect.selector, uint256(1), emptyIds, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.injectShortfall.selector, uint256(1), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.closeStage3.selector, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.claimPayout.selector, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.declareGracefulExit.selector, uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.quit.selector, uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.removeMember.selector, uint256(1), bytes32(0), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.recoverFracture.selector, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.setSecretarySuccessors.selector, emptyIds, uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.requestSecretaryHandover.selector, uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.acceptSecretaryRole.selector, uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.nominateEmergencySecretary.selector, uint256(1), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.confirmEmergencySecretary.selector, uint256(1), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.setAdvocate.selector, address(1), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.setSubgroupLeader.selector, uint256(1), uint256(1), uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.scheduleCRChange.selector, uint256(1), uint256(1)));
        _expectNotInitialized(abi.encodeWithSelector(TandaPay.terminate.selector, uint256(1)));
    }

    function testMixedFourAndSixMemberSubgroupsAt70() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg,) = _config(70);
        for (uint256 i; i < 70; ++i) cfg.members[i].subgroupId = i < 28 ? i / 4 + 1 : 8 + (i - 28) / 6;
        for (uint256 i; i < 14; ++i) cfg.subgroups[i].leaderMemberId = i < 7 ? i * 4 + 1 : 29 + (i - 7) * 6;
        TandaPay.BootstrapPage[] memory pages = _bootstrapPages(cfg);
        bytes32 digest = tp.computeBootstrapDigest(cfg); vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        for (uint256 i; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3); TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            vm.prank(people[0]); tp.applyBootstrapPages(digest, batch);
        }
        vm.prank(people[0]); tp.activateBootstrap(digest);
        _eq(tp.memberCount(), 70, "mixed layout population"); _eq(tp.subgroupCount(), 14, "mixed layout groups"); _assertAccounting();
    }

    function testLifetimeCapDoesNotReuseDepartureSlot() public {
        (TandaPay.InitializeConfig memory cfg,) = _activate70();
        vm.prank(cfg.members[69].key); tp.quit(PID_MARCH, 1);
        _eq(tp.memberCount(), 70, "departure preserves lifetime counter");
        vm.prank(cfg.members[0].key); vm.expectRevert(abi.encodeWithSelector(TandaPay.CommunityFull.selector)); tp.inviteMember(address(0xbeef), 1, keccak256("consent"), 1, block.timestamp + 1 days);
        _eq(tp.memberCount(), 70, "no member 71 after departure");
    }

    function testActivationCannotMoveOutsideCommittedWindow() public {
        _deploy(); vm.warp(1_806_537_600 - 31 days + 10 days);
        (TandaPay.InitializeConfig memory cfg, TandaPay.BootstrapPage[] memory pages) = _config(12);
        bytes32 digest = tp.computeBootstrapDigest(cfg); vm.prank(deployer); tp.beginBootstrap(cfg, digest);
        for (uint256 i; i < pages.length; i += 3) {
            uint256 count = _minBootstrap(pages.length - i, 3); TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
            for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
            vm.prank(people[0]); tp.applyBootstrapPages(digest, batch);
        }
        vm.warp(1_806_537_600 + 31 days);
        vm.prank(people[0]); vm.expectRevert(abi.encodeWithSelector(TandaPay.BootstrapWindow.selector)); tp.activateBootstrap(digest);
    }
}
