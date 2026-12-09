// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay, TandaPayLifecycleLib, TandaPaySettlementLib} from "../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../contracts/test/DaiTestToken.sol";
import {TestToken} from "../../contracts/test/TestToken.sol";

contract DaiArithmeticHarness {
    function _ds() private pure returns (TandaPay.Data storage ds) { assembly { ds.slot := 0 } }
    function recompute(uint256 cr, uint256 members) external returns (uint256 original, uint256 savings, uint256 firstInit) {
        TandaPay.Data storage ds = _ds(); ds.coverageRequirement = cr; ds.membershipAtCRSet = members;
        TandaPayLifecycleLib._recomputePremiumImpl(ds);
        return (ds.originalPremium, ds.savingsTarget, ds.firstInitPayment);
    }
}

contract DaiCureHarness {
    function _ds() private pure returns (TandaPay.Data storage ds) { assembly { ds.slot := 0 } }
    function seed(address token_, uint256[] calldata balances, uint256 amount) external {
        TandaPay.Data storage ds = _ds(); ds.token = token_; ds.baseState = TandaPay.BaseState.INITIALIZED; ds.memberCount = uint32(balances.length);
        for (uint256 i; i < balances.length; ++i) { uint256 id = i + 1; ds._members[id].savings = balances[i]; ds._members[id].subgroupId = 1; ds._covered[1][id] = true; ds.totalSavings += balances[i]; }
        ds._periods[1].id = 1; ds._periods[1].cr = amount; ds._periodIds.push(1); ds._activePeriodIds.push(1); ds._activePeriodIndex[1] = 1;
        ds._shortfalls.push(TandaPay.Shortfall(1, amount, amount, 0, TandaPay.Cause.DEFECTOR, true));
        ds._escrowOpenShortfallResidual[1] = amount; ds._escrowShortfallHead[1] = 1; ds._escrowShortfallTail[1] = 1; ds.nextShortfallId = 2;
        uint256 total; for (uint256 i; i < balances.length; ++i) total += balances[i];
        DaiTestToken(token_).mint(address(this), total); ds.totalInflows = total;
    }
    function cure() external { TandaPaySettlementLib._cureEscrow(_ds(), 1, 1); }
    function savings(uint256 id) external view returns (uint256) { return _ds()._members[id].savings; }
    function residual() external view returns (uint256) { return _ds()._shortfalls[0].residual; }
    function periodBalance() external view returns (uint256) { return _ds()._periods[1].balance; }
    function accounting() external view returns (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) { return TandaPayLifecycleLib.accounting(_ds()); }
    function audit() external view returns (bool) { (bool ok,,,,,,,,) = TandaPayLifecycleLib.auditLedger(_ds()); return ok; }
}

contract DaiCompatibilityTest is BaseTest {
    uint256 internal constant DAI = 10 ** 18;
    address internal constant OUTSIDER = address(0xBAD);

    function _initDai(uint256 cr) internal {
        _deploy();
        for (uint256 i; i < 12; ++i) token.mint(people[i], 1_000_000 * DAI);
        vm.warp(APR_START - 31 days + 10 days);
        (TandaPay.MemberConfig[] memory roster, TandaPay.SubgroupConfig[] memory groups) = _roster();
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        _initialize(cr, "UTC", successors, roster, groups, _calendar(), MARCH);
        for (uint256 i; i < 12; ++i) _payInit(i);
    }
    function _payAllDai(uint256 periodId) internal {
        for (uint256 i; i < 12; ++i) _pay(i, periodId, tp.memberInfo(i + 1).nonce + 1);
    }
    function _ordinaryDai() internal {
        vm.warp(APR_START - 2 days); _payAllDai(PID_APRIL);
        vm.warp(APR_START); _drain();
    }
    function _init16Dai() internal {
        _deploy();
        for (uint256 i; i < 16; ++i) { if (i >= 12) people[i] = address(uint160(0x1000 + i)); token.mint(people[i], 1_000_000 * DAI); }
        vm.warp(APR_START - 31 days + 10 days);
        TandaPay.MemberConfig[] memory roster = new TandaPay.MemberConfig[](16);
        TandaPay.SubgroupConfig[] memory groups = new TandaPay.SubgroupConfig[](4);
        for (uint256 i; i < 16; ++i) { roster[i] = TandaPay.MemberConfig(people[i], i / 4 + 1, keccak256(abi.encode("dai-pledge", i))); if (i % 4 == 0) groups[i / 4] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("dai-sg", i))); }
        uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
        _initialize(1_600 * DAI, "UTC", successors, roster, groups, _calendar(), MARCH);
        for (uint256 i; i < 16; ++i) _payInit(i);
    }
    function _ordinary16Dai() internal {
        vm.warp(APR_START - 2 days); for (uint256 i; i < 16; ++i) _pay(i, PID_APRIL, tp.memberInfo(i + 1).nonce + 1);
        vm.warp(APR_START); _drain();
    }
    function _refundId(uint256 memberId, uint256 sourcePeriodId) internal view returns (uint256) {
        for (uint256 id = 1; id <= tp.refundCount(); ++id) {
            TandaPay.Refund memory r = tp.refundInfo(id);
            if (r.memberId == memberId && r.sourcePeriodId == sourcePeriodId) return id;
        }
        return 0;
    }

    function testDaiProfileAcceptsEighteenAndRejectsSixDecimals() public {
        DaiTestToken dai = new DaiTestToken();
        _eq(uint256(dai.decimals()), 18, "tDAI decimals");
        TandaPay accepted = new TandaPay(address(dai), deployer, "UTC", keccak256("community"), keccak256("charter"));
        _eq(address(accepted.token()), address(dai), "immutable token address");
        TestToken legacy = new TestToken();
        _eq(uint256(legacy.decimals()), 6, "historical fixture remains six decimals");
        vm.expectRevert(abi.encodeWithSelector(TandaPay.BadToken.selector));
        new TandaPay(address(legacy), deployer, "UTC", keccak256("community"), keccak256("charter"));
    }

    function testDaiScaledBootstrapQuoteApprovalAndExactPull() public {
        _initDai(1_200 * DAI);
        _eq(tp.originalPremium(), 100 * DAI, "original premium");
        _eq(tp.savingsTarget(), 120 * DAI, "savings target");
        _eq(tp.firstInitPayment(), 110 * DAI, "first init");
        _eq(tp.memberInfo(1).savings, 110 * DAI, "initial savings");
        vm.warp(APR_START - 2 days);
        (uint256 base, uint256 topUp, uint256 required, bool savingsOnly) = tp.premiumQuote(1, PID_APRIL);
        _eq(base, 100 * DAI, "base quote"); _eq(topUp, 10 * DAI, "savings top-up");
        _eq(required, 110 * DAI, "gross quote"); _check(!savingsOnly, "ordinary period");
        uint256 walletBefore = token.balanceOf(people[0]); _approve(people[0], required);
        vm.prank(people[0]); tp.payPremium(PID_APRIL, required, 2, false);
        _eq(walletBefore - token.balanceOf(people[0]), required, "exact raw token pull");
        _eq(token.allowance(people[0], address(tp)), 0, "exact allowance consumed");
        _eq(tp.memberInfo(1).savings, 120 * DAI, "savings replenished exactly");
        _assertAccounting();
    }

    function testDaiScaledPaidInvalidReturnsBaseAndKeepsSavings() public {
        _init16Dai(); _ordinary16Dai();
        vm.warp(MAY_START - 2 days); _drain();
        for (uint256 i; i < 16; ++i) if (i != 2 && i != 3) _pay(i, PID_MAY, tp.memberInfo(i + 1).nonce + 1);
        (uint256 base,,,) = tp.premiumQuote(1, PID_MAY);
        uint256 savingsBefore = tp.memberInfo(1).savings; uint256 walletBefore = token.balanceOf(people[0]);
        vm.warp(MAY_START); _drain();
        _eq(uint256(tp.memberInfo(1).status), uint256(TandaPay.MemberStatus.PAID_INVALID), "paid-invalid classification");
        _eq(token.balanceOf(people[0]) - walletBefore, base, "uncovered base reaches wallet");
        _eq(tp.memberInfo(1).savings, savingsBefore, "savings retained");
        _eq(tp.memberInfo(1).savings, 120 * DAI, "paid member savings topped up");
        uint256 rid = _refundId(1, PID_MAY); _check(rid != 0, "paid-invalid refund record");
        TandaPay.Refund memory r = tp.refundInfo(rid);
        _eq(r.amount, base, "base only"); _eq(uint256(r.status), uint256(TandaPay.RefundStatus.PAID), "paid once");
        _eq(uint256(r.refundClass), uint256(TandaPay.Cause.PAID_INVALID), "cause retained");
        _assertAccounting();
    }

    function testDaiScaledNoClaimSweepPaysRecordedWallets() public {
        _initDai(1_200 * DAI); _ordinaryDai();
        vm.warp(MAY_START - 2 days); _drain(); _payAllDai(PID_MAY);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 3 days); _drain();
        _eq(tp.refundCount(), 12, "one refund per covered member");
        _eq(tp.periodInfo(PID_APRIL).balance, 0, "returned escrow is not reusable");
        uint256 walletBefore; uint256 contractBefore = token.balanceOf(address(tp));
        for (uint256 i; i < 12; ++i) walletBefore += token.balanceOf(people[i]);
        vm.prank(OUTSIDER); tp.sweepRefunds();
        uint256 walletAfter; for (uint256 i; i < 12; ++i) walletAfter += token.balanceOf(people[i]);
        _check(walletAfter > walletBefore, "recorded wallets receive tokens");
        _eq(contractBefore - token.balanceOf(address(tp)), walletAfter - walletBefore, "contract loses exactly paid refunds");
        for (uint256 id = 1; id <= tp.refundCount(); ++id) _eq(uint256(tp.refundInfo(id).status), uint256(TandaPay.RefundStatus.PAID), "swept refund paid once");
        _assertAccounting();
    }

    function testDaiScaledDefectionReturns270Dai() public {
        _initDai(1_200 * DAI); _ordinaryDai();
        vm.warp(APR_START + 16 days);
        uint256 scheduleNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(people[0]); tp.scheduleCRChange(600 * DAI, scheduleNonce);
        vm.warp(MAY_START - 2 days); _drain(); _payAllDai(PID_MAY);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 1 days);
        uint256 fileNonce = tp.memberInfo(1).nonce + 1;
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_MAY, uint64(MAY_START), new address[](0), keccak256("dai-may-e"), 1, keccak256("dai-may-f"), fileNonce));
        uint256 whitelistNonce = tp.memberInfo(1).nonce + 1;
        _whitelistClaim(1, keccak256("dai-r"), keccak256("dai-w"), keccak256("dai-l"), whitelistNonce);
        vm.warp(MAY_START + 3 days); _drain();
        _eq(tp.availableRefund(2), 100 * DAI, "April refund survives CR decrease");
        vm.warp(JUNE_START - 2 days); _drain(); _payAllDai(PID_JUNE);
        vm.warp(JUNE_START); _drain(); vm.warp(JUNE_START + 1 days);
        uint256 credit = tp.availableRefund(2); _eq(credit, 50 * DAI, "unused refund credit");
        uint256 expected = tp.memberInfo(2).savings + tp.contribution(PID_MAY, 2).base + tp.contribution(PID_JUNE, 2).base + credit;
        _eq(expected, 270 * DAI, "public-protocol 270 DAI fixture");
        uint256 walletBefore = token.balanceOf(people[1]);
        uint256[] memory ids = new uint256[](1); ids[0] = 1;
        uint256 defectNonce = tp.memberInfo(2).nonce + 1;
        vm.prank(people[1]); tp.defect(PID_MAY, ids, defectNonce);
        _eq(token.balanceOf(people[1]) - walletBefore, 270 * DAI, "same-transaction defection wallet payout");
        _eq(tp.availableRefund(2), 0, "defector credit cleared");
        _assertAccounting();
    }

    function testDaiScaledClaimantCollectionPaysRecordedClaimant() public {
        _initDai(1_200 * DAI); _ordinaryDai();
        vm.warp(APR_START + 1 days);
        uint256 nonce = tp.memberInfo(1).nonce + 1;
        vm.prank(people[0]); tp.fileClaimCommitment(_claimInput(PID_APRIL, uint64(APR_START), new address[](0), keccak256("dai-claim-e"), 1, keccak256("dai-claim-f"), nonce));
        _whitelistClaim(1, keccak256("dai-claim-r"), keccak256("dai-claim-w"), keccak256("dai-claim-l"), tp.memberInfo(1).nonce + 1);
        vm.warp(MAY_START - 2 days); _drain(); _payAllDai(PID_MAY);
        vm.warp(MAY_START); _drain(); vm.warp(MAY_START + 3 days); _drain();
        (uint256 award, uint256 paid) = tp.claimantAward(PID_APRIL, 1);
        _eq(award, 1_200 * DAI, "scaled claimant award"); _eq(paid, 0, "award initially unpaid");
        uint256 walletBefore = token.balanceOf(people[0]);
        vm.prank(people[0]); tp.claimPayout(PID_APRIL);
        _eq(token.balanceOf(people[0]) - walletBefore, award, "claimant-only wallet collection");
        _assertAccounting();
    }

    function testDaiScaledOneRawUnitResidueKeepsFormula() public {
        uint256 cr = 1_001 * DAI + 3; // 11 mod 12, so twelve ceil premiums leave one raw unit.
        _initDai(cr); _ordinaryDai();
        uint256 base = tp.periodInfo(PID_APRIL).balance / 12;
        _eq(12 * base - cr, 1, "fixture has exactly one raw-unit residue");
        vm.warp(MAY_START - 2 days); _drain(); _payAllDai(PID_MAY);
        vm.warp(MAY_START); _drain();
        uint256 currentBalanceBefore = tp.periodInfo(PID_MAY).balance;
        vm.warp(MAY_START + 3 days); _drain();
        uint256 first = _refundId(1, PID_APRIL); uint256 second = _refundId(2, PID_APRIL);
        _check(first != 0 && second != 0, "refund records materialized");
        _eq(tp.refundInfo(first).amount, base, "equal floor share");
        _eq(tp.refundInfo(second).amount, base, "equal floor share");
        _eq(tp.periodInfo(PID_MAY).balance, currentBalanceBefore, "ceiling-premium excess is returned in equal shares, not duplicated");
        _assertAccounting();
    }

    function testDaiScaledUnequalSavingsCureUsesExactRawFormula() public {
        _deploy();
        uint256[] memory balances = new uint256[](3);
        balances[0] = 10 * DAI; balances[1] = 10 * DAI + 1; balances[2] = 10 * DAI + 7;
        uint256 amount = 5 * DAI + 3;
        DaiCureHarness h = new DaiCureHarness(); h.seed(address(token), balances, amount); h.cure();
        uint256 share = amount / 3; uint256 residue = amount % 3;
        _eq(h.savings(1), balances[0] - share - (residue > 0 ? 1 : 0), "first unequal savings debit");
        _eq(h.savings(2), balances[1] - share - (residue > 1 ? 1 : 0), "second unequal savings debit");
        _eq(h.savings(3), balances[2] - share, "third unequal savings debit");
        _eq(h.residual(), 0, "exact cure"); _eq(h.periodBalance(), amount, "escrow receives exact raw amount");
        (uint256 b, uint256 u, uint256 s, uint256 q, uint256 l, uint256 x, uint256 f, uint256 o) = h.accounting();
        uint256 total = balances[0] + balances[1] + balances[2];
        _eq(b, total, "cure token balance"); _eq(u, amount, "cure unallocated"); _eq(s, total - amount, "cure savings");
        _eq(q, 0, "cure refunds"); _eq(l, 0, "cure claims"); _eq(x, 0, "cure stranded"); _eq(f, total, "cure inflows"); _eq(o, 0, "cure outflows");
        _check(h.audit(), "DAI cure ledger audit");
    }

    function testPremiumMultiplicationBoundaryIsChecked() public {
        DaiArithmeticHarness h = new DaiArithmeticHarness();
        uint256 boundary = type(uint256).max / 11;
        (uint256 original, uint256 savings, uint256 firstInit) = h.recompute(boundary, 1);
        _eq(original, boundary, "boundary original"); _eq(savings, (boundary * 6 + 4) / 5, "boundary savings");
        uint256 firstProduct = boundary * 11;
        _eq(firstInit, firstProduct / 10 + (firstProduct % 10 == 0 ? 0 : 1), "boundary first init");
        vm.expectRevert(abi.encodeWithSignature("Panic(uint256)", uint256(0x11)));
        h.recompute(boundary + 1, 1);
    }

}
