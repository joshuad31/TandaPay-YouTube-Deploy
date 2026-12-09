// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay,TandaPayClaimLib,TandaPayMemberLib,TandaPayLifecycleLib} from "../../contracts/TandaPay.sol";
import {DaiTestToken} from "../../contracts/test/DaiTestToken.sol";

/// Storage fixture calls the candidate's real linked library, not a model.
contract ReviewDefectionMoneyHarness {
    function _ds() private pure returns(TandaPay.Data storage ds) { assembly {ds.slot:=0} }
    function seed(address token_,uint256 oldPeriod,uint256 currentPeriod,uint256 oldMonth,uint256 now_,uint256 end_,uint256 s3_,uint256 maturity_,bool fracture) external {
        TandaPay.Data storage ds=_ds(); ds.token=token_; ds.memberCount=12; ds.subgroupCount=3;
        ds.baseState=fracture?TandaPay.BaseState.FRACTURED:TandaPay.BaseState.DEFAULT;
        ds.currentPeriodId=currentPeriod; ds.nextPeriodId=currentPeriod+1; ds.lastMonthPeriodId=oldPeriod;
        ds.lastSyncedAt=now_; ds.nextShortfallId=1; ds.nextRefundId=1;
        ds._periods[oldPeriod].id=oldPeriod; ds._periods[oldPeriod].monthIndex=oldMonth;
        ds._periods[oldPeriod].cr=1200; ds._periods[oldPeriod].balance=1200; ds._periods[oldPeriod].coveredN=12;
        ds._periods[oldPeriod].whitelistFrozen=true; ds._periods[oldPeriod].s3Closed=fracture;
        ds._monthById[oldMonth].end=uint64(end_); ds._monthById[oldMonth].stage3End=uint64(s3_);
        ds._monthById[oldMonth+3].start=uint64(maturity_);
        for(uint256 id=1;id<=12;++id){
            address key=address(uint160(0x1000+id-1));
            ds._members[id].key=key; ds.memberIdByKey[key]=id; ds._members[id].status=TandaPay.MemberStatus.ACTIVE;
            ds._members[id].subgroupId=uint32((id-1)/4+1); ds._covered[oldPeriod][id]=true;
            ds._contributions[oldPeriod][id].paid=true; ds._contributions[oldPeriod][id].base=100;
            if(!fracture) ds._members[id].savings=200;
        }
        ds.totalUnallocated=1200; ds.totalSavings=fracture?0:2400;
        if(!fracture){
            ds._claims[1].status=TandaPay.ClaimStatus.WHITELISTED; ds._claims[1].fundingPeriodId=uint64(oldPeriod);
            ds._refundTotals[TandaPay.RefundStatus.AVAILABLE]=50;
            ds._memberRefundTotals[1][TandaPay.RefundStatus.AVAILABLE]=50; ds._memberAggregateRefundTotal[1]=50;
        }
        ds.totalInflows=1200+ds.totalSavings+(fracture?0:50);
        DaiTestToken(token_).mint(address(this),ds.totalInflows);
    }
    function defect(uint256 period) external {uint256[] memory ids=new uint256[](1);ids[0]=1;TandaPayClaimLib.defect(_ds(),period,ids,1);}
    function available(uint256 id) external view returns(uint256){return _ds()._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE];}
    function queued(uint256 id) external view returns(uint256){return _ds()._memberRefundTotals[id][TandaPay.RefundStatus.QUEUED];}
}

/// Additional economic-path coverage against the same real linked library.
contract ReviewDefectionCoverageHarness {
    function _ds() private pure returns(TandaPay.Data storage ds) { assembly {ds.slot:=0} }
    function seed(address token_, uint256 aggregate, uint256 held, uint256 queued, uint256 available) external {
        TandaPay.Data storage ds=_ds(); ds.token=token_; ds.memberCount=12; ds.subgroupCount=3;
        ds.baseState=TandaPay.BaseState.DEFAULT; ds.currentPeriodId=PID_JUNE; ds.nextPeriodId=PID_JUNE+1;
        ds.lastMonthPeriodId=PID_MAY; ds.lastSyncedAt=JUNE_START+1 days; ds.nextShortfallId=1; ds.nextRefundId=1;
        ds._periods[PID_MAY].id=PID_MAY; ds._periods[PID_MAY].monthIndex=MAY;
        ds._periods[PID_MAY].cr=1200; ds._periods[PID_MAY].balance=1200; ds._periods[PID_MAY].coveredN=12;
        ds._periods[PID_MAY].whitelistFrozen=true;
        ds._monthById[MAY].end=uint64(JUNE_START); ds._monthById[MAY].stage3End=uint64(JUNE_START+3 days);
        for(uint256 id=1;id<=12;++id){
            address key=address(uint160(0x1000+id-1));
            ds._members[id].key=key; ds.memberIdByKey[key]=id; ds._members[id].status=TandaPay.MemberStatus.ACTIVE;
            ds._members[id].subgroupId=uint32((id-1)/4+1); ds._covered[PID_MAY][id]=true;
            ds._contributions[PID_MAY][id].paid=true; ds._contributions[PID_MAY][id].base=100; ds._members[id].savings=200;
        }
        ds.totalUnallocated=1200; ds.totalSavings=2400;
        ds._claims[1].status=TandaPay.ClaimStatus.WHITELISTED; ds._claims[1].fundingPeriodId=uint64(PID_MAY);
        this.finishSeed(aggregate,held,queued,available);
    }
    function finishSeed(uint256 aggregate, uint256 held, uint256 queued, uint256 available) external {
        TandaPay.Data storage ds=_ds();
        ds._refundTotals[TandaPay.RefundStatus.AVAILABLE]=aggregate;
        ds._memberRefundTotals[1][TandaPay.RefundStatus.AVAILABLE]=aggregate;
        ds._memberAggregateRefundTotal[1]=aggregate;
        if(held!=0) TandaPayMemberLib._creditRefund(ds,1,PID_MAY,held,TandaPay.Cause.DEFECTOR,TandaPay.RefundStatus.HELD,keccak256("held"),0);
        if(queued!=0) TandaPayMemberLib._creditRefund(ds,1,PID_MAY,queued,TandaPay.Cause.DEFECTOR,TandaPay.RefundStatus.QUEUED,keccak256("queued"),uint64(JUNE_START+3 days));
        if(available!=0) TandaPayMemberLib._creditRefund(ds,1,PID_MAY,available,TandaPay.Cause.DEFECTOR,TandaPay.RefundStatus.AVAILABLE,keccak256("available"),0);
        ds.totalInflows=1200+ds.totalSavings+aggregate+held+queued+available;
        DaiTestToken(ds.token).mint(address(this),ds.totalInflows);
    }
    uint256 private constant PID_JUNE=24330;
    uint256 private constant PID_MAY=24329;
    uint256 private constant MAY=24328;
    uint256 private constant JUNE_START=1_811_808_000;
    function defect() external {uint256[] memory ids=new uint256[](1);ids[0]=1;TandaPayClaimLib.defect(_ds(),PID_MAY,ids,1);}
    function withdraw() external {TandaPayMemberLib.withdraw(_ds());}
    function assertLedger() external {TandaPayLifecycleLib._assertLedger(_ds());}
    function refundStatus(uint256 id) external view returns(TandaPay.RefundStatus){return _ds()._refunds[id-1].status;}
    function aggregateCredit() external view returns(uint256){return _ds()._memberAggregateRefundTotal[1];}
    function stateHash() external view returns(bytes32){
        TandaPay.Data storage ds=_ds();
        return keccak256(abi.encode(ds.totalInflows,ds.totalOutflows,ds.totalUnallocated,ds.totalSavings,
            ds._memberRefundTotals[1][TandaPay.RefundStatus.HELD],ds._memberRefundTotals[1][TandaPay.RefundStatus.QUEUED],ds._memberRefundTotals[1][TandaPay.RefundStatus.AVAILABLE],
            ds._refundTotals[TandaPay.RefundStatus.HELD],ds._refundTotals[TandaPay.RefundStatus.QUEUED],ds._refundTotals[TandaPay.RefundStatus.AVAILABLE],
            ds._memberAggregateRefundTotal[1],ds._members[1].status,ds._members[1].nonce,ds._members[1].savings,
            ds._contributions[PID_MAY][1].base,ds._contributions[PID_MAY][1].defected,ds._periods[PID_MAY].defectorCount,ds.nextShortfallId));
    }
}


contract ReviewDefectionRefundTest is BaseTest {
    event log_named_uint(string name,uint256 value);
    function testDefectionPushIncludesExistingAggregateRefund() public {
        token=new DaiTestToken(); ReviewDefectionMoneyHarness h=new ReviewDefectionMoneyHarness();
        vm.warp(JUNE_START+1 days);
        h.seed(address(token),PID_MAY,PID_JUNE,MAY,block.timestamp,JUNE_START,JUNE_START+3 days,AUG_START,false);
        address member=address(0x1000); uint256 before=token.balanceOf(member);
        vm.prank(member); h.defect(PID_MAY);
        emit log_named_uint("defection token push",token.balanceOf(member)-before);
        emit log_named_uint("aggregate refund left behind",h.available(1));
        _eq(token.balanceOf(member)-before,350,"same-transaction defection must include 100 base + 200 savings + 50 aggregate refund");
        _eq(h.available(1),0,"defection must consume aggregate refund liability");
    }
    function testProtocolDefectionPushIncludesUnusedRefundAfterCRDecrease() public {
        _initAndPay();_ordinaryPremiums();vm.warp(APR_START+16 days);
        vm.prank(people[0]);tp.scheduleCRChange(600,3);
        vm.warp(MAY_START-2 days);_drain();for(uint256 i;i<12;++i)_pay(i,PID_MAY,tp.memberInfo(i+1).nonce+1);
        vm.warp(MAY_START);_drain();vm.warp(MAY_START+1 days);
        uint256 nonce=tp.memberInfo(1).nonce+1;
        vm.prank(people[0]);tp.fileClaimCommitment(_claimInput(PID_MAY,uint64(MAY_START),new address[](0),keccak256("may-e"),1,keccak256("may-f"),nonce));
        _whitelistClaim(1,keccak256("r"),keccak256("w"),keccak256("l"),tp.memberInfo(1).nonce+1);
        vm.warp(MAY_START+3 days);_drain();
        _eq(tp.availableRefund(2),100,"April refund survives until next payment");
        vm.warp(JUNE_START-2 days);_drain();for(uint256 i;i<12;++i)_pay(i,PID_JUNE,tp.memberInfo(i+1).nonce+1);
        vm.warp(JUNE_START);_drain();vm.warp(JUNE_START+1 days);
        uint256 credit=tp.availableRefund(2);_eq(credit,50,"50 refund remains after smaller premium");
        uint256 expected=tp.memberInfo(2).savings+tp.contribution(PID_MAY,2).base+tp.contribution(PID_JUNE,2).base+credit;
        uint256 before=token.balanceOf(people[1]);nonce=tp.memberInfo(2).nonce+1;
        uint256[] memory ids=new uint256[](1);ids[0]=1;
        vm.prank(people[1]);tp.defect(PID_MAY,ids,nonce);
        emit log_named_uint("full protocol expected defection push",expected);
        emit log_named_uint("full protocol actual defection push",token.balanceOf(people[1])-before);
        emit log_named_uint("full protocol refund left after defection",tp.availableRefund(2));
        _assertAccounting();
        _eq(token.balanceOf(people[1])-before,expected,"full protocol: unused aggregate refund must be pushed with all own funds");
        _eq(expected,270,"reproduced public workflow must return all 270 units");
        _eq(tp.availableRefund(2),0,"no refund credit may remain collectible after defection");
        uint256 afterBalance=token.balanceOf(people[1]);
        vm.prank(people[1]);vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector));tp.withdraw();
        _eq(token.balanceOf(people[1]),afterBalance,"defector must not collect the same credit again");
        _assertAccounting();
    }
    function _coverage(uint256 aggregate,uint256 held,uint256 queued,uint256 available,uint256 expected,uint256 records) private {
        token=new DaiTestToken();ReviewDefectionCoverageHarness h=new ReviewDefectionCoverageHarness();
        vm.warp(JUNE_START+1 days);h.seed(address(token),aggregate,held,queued,available);h.assertLedger();
        address member=address(0x1000);uint256 before=token.balanceOf(member);uint256 contractBefore=token.balanceOf(address(h));uint256 supply=token.totalSupply();
        bytes32 beforeState=h.stateHash();
        vm.prank(member);h.defect();
        _eq(token.balanceOf(member)-before,expected,"defection must push each own-funds bucket exactly once");
        _eq(contractBefore-token.balanceOf(address(h)),expected,"contract balance must decrease by exactly the payout");
        _eq(token.totalSupply(),supply,"defection must not mint or burn tokens");
        _eq(h.aggregateCredit(),0,"aggregate liability must be cleared");
        _check(h.stateHash()!=beforeState,"defection must update member and refund state");
        for(uint256 id=1;id<=records;++id)_eq(uint256(h.refundStatus(id)),uint256(TandaPay.RefundStatus.PAID),"record-backed refund must be paid exactly once");
        h.assertLedger();
        uint256 afterBalance=token.balanceOf(member);
        vm.prank(member);vm.expectRevert(abi.encodeWithSelector(TandaPay.NoEntitlement.selector));h.withdraw();
        _eq(token.balanceOf(member),afterBalance,"post-defection withdrawal must not duplicate collection");
    }
    function testAggregateOnlyRefundIsIncludedOnce() public {_coverage(50,0,0,0,350,0);}
    function testRecordBackedOnlyRefundsAreIncludedOnce() public {_coverage(0,20,10,20,350,3);}
    function testMixedAggregateAndRecordBackedRefundsAreIncludedOnce() public {_coverage(50,20,10,20,400,3);}
    function testZeroAggregateAndZeroRecordsStillPaysOwnFunds() public {_coverage(0,0,0,0,300,0);}
    function testTransferFailureRollsBackAggregateAndRecordCredits() public {
        token=new DaiTestToken();ReviewDefectionCoverageHarness h=new ReviewDefectionCoverageHarness();
        vm.warp(JUNE_START+1 days);h.seed(address(token),50,20,10,20);h.assertLedger();
        address member=address(0x1000);uint256 memberBefore=token.balanceOf(member);uint256 contractBefore=token.balanceOf(address(h));
        bytes32 stateBefore=h.stateHash();token.setMode(2,member);
        vm.prank(member);vm.expectRevert(abi.encodeWithSelector(TandaPay.TransferFailed.selector));h.defect();
        _eq(h.stateHash(),stateBefore,"failed token push must roll back all refund and defection state");
        _eq(token.balanceOf(member),memberBefore,"failed push must not change recipient balance");
        _eq(token.balanceOf(address(h)),contractBefore,"failed push must not change contract balance");
        _eq(h.aggregateCredit(),50,"failed push must retain aggregate credit");h.assertLedger();
        token.setMode(0,member);vm.prank(member);h.defect();
        _eq(token.balanceOf(member)-memberBefore,400,"retry after transfer recovery must pay all credits once");
        _eq(h.aggregateCredit(),0,"successful retry must clear aggregate credit");h.assertLedger();
    }
}
