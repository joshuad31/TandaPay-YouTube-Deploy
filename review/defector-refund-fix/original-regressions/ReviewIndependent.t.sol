// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay,TandaPayLifecycleLib,TandaPayClaimLib} from "../../contracts/TandaPay.sol";
import {TestToken} from "../../contracts/test/TestToken.sol";

interface ReviewVm { function addr(uint256 key) external returns(address); }

/// Storage fixture calls the candidate's real linked libraries, not a model.
contract ReviewMoneyHarness {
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
        TestToken(token_).mint(address(this),ds.totalInflows);
    }
    function startReturn(uint256 period) external { TandaPayLifecycleLib._startNoClaimReturnJob(_ds(),period); }
    function advance() external returns(bool done,uint256 pending){return TandaPayLifecycleLib.advance(_ds(),4);}
    function defect(uint256 period) external {uint256[] memory ids=new uint256[](1);ids[0]=1;TandaPayClaimLib.defect(_ds(),period,ids,1);}
    function available(uint256 id) external view returns(uint256){return _ds()._memberRefundTotals[id][TandaPay.RefundStatus.AVAILABLE];}
    function queued(uint256 id) external view returns(uint256){return _ds()._memberRefundTotals[id][TandaPay.RefundStatus.QUEUED];}
}

contract ReviewIndependentTest is BaseTest {
    event log_named_uint(string name,uint256 value);
    function testFracturedNoClaimReturnRemainsQueued() public {
        token=new TestToken(); ReviewMoneyHarness h=new ReviewMoneyHarness();
        vm.warp(JUNE_START+3 days);
        h.seed(address(token),PID_MAY,PID_JUNE,MAY,block.timestamp,JUNE_START,JUNE_START+3 days,AUG_START,true);
        h.startReturn(PID_MAY);
        for(uint256 step;step<32;++step){(bool done,)=h.advance();if(done)break;}
        emit log_named_uint("fractured member available immediately",h.available(1));
        emit log_named_uint("fractured member queued",h.queued(1));
        _eq(h.available(1),0,"fracture escrow return must wait until source month plus three or valid recovery/exit");
        _eq(h.queued(1),100,"fracture return must retain queued entitlement");
    }
    function testDefectionPushIncludesExistingAggregateRefund() public {
        token=new TestToken(); ReviewMoneyHarness h=new ReviewMoneyHarness();
        vm.warp(JUNE_START+1 days);
        h.seed(address(token),PID_MAY,PID_JUNE,MAY,block.timestamp,JUNE_START,JUNE_START+3 days,AUG_START,false);
        address member=address(0x1000); uint256 before=token.balanceOf(member);
        vm.prank(member); h.defect(PID_MAY);
        emit log_named_uint("defection token push",token.balanceOf(member)-before);
        emit log_named_uint("aggregate refund left behind",h.available(1));
        _eq(token.balanceOf(member)-before,350,"same-transaction defection must include 100 base + 200 savings + 50 aggregate refund");
        _eq(h.available(1),0,"defection must consume aggregate refund liability");
    }
    // Not executed: approveAssignment consumes an existing assignment; this
    // attempted fixture did not create one. No finding is based on its panic.
    function _unexecutedOldSubgroupMoveFixture() internal {
        _init16();_ordinary16();_claim(0);
        vm.warp(APR_START+10 days);
        uint256 leaderNonce=tp.memberInfo(5).nonce+1;uint256 memberNonce=tp.memberInfo(4).nonce+1;
        vm.prank(people[4]);tp.approveAssignment(1,4,2,true,PID_MAY,leaderNonce,uint64(APR_START+14 days),"");
        vm.prank(people[3]);tp.respondToAssignment(1,true,memberNonce);
        vm.warp(MAY_START-2 days);_drain();
        for(uint256 i;i<16;++i)_pay(i,PID_MAY,tp.memberInfo(i+1).nonce+1);
        vm.warp(MAY_START);_drain();
        _eq(tp.memberInfo(4).subgroupId,2,"member moved to next-period group");
        vm.warp(MAY_START+1 days);uint256[] memory ids=new uint256[](1);ids[0]=1;
        uint256 nonce=tp.memberInfo(2).nonce+1;vm.prank(people[1]);tp.defect(PID_APRIL,ids,nonce);
        uint256 before=tp.memberInfo(4).savings;
        vm.warp(MAY_START+3 days);_drain();
        uint256 debit=before-tp.memberInfo(4).savings;
        emit log_named_uint("moved old-subgroup member debit",debit);
        _eq(debit,33,"moved member still owes old subgroup tier for old claim period");
    }
    function _duplicateAfterRotation() internal {
        _deploy(); people[1]=ReviewVm(address(vm)).addr(1234);token.mint(people[1],1_000_000);
        vm.warp(APR_START-31 days+10 days);_init();for(uint256 i;i<12;++i)_payInit(i);_ordinaryPremiums();
        vm.warp(APR_START+2 days);
        vm.prank(people[1]);tp.fileClaimCommitment(_claimInput(PID_APRIL,uint64(APR_START+1 days),new address[](0),keccak256("e1"),1,keccak256("f1"),3));
        address next=ReviewVm(address(vm)).addr(5678);uint256 deadline=2_000_000_000;
        bytes32 digest=tp.keyRotationDigest(2,next,4,deadline);
        (uint8 v1,bytes32 r1,bytes32 s1)=vm.sign(1234,digest);(uint8 v2,bytes32 r2,bytes32 s2)=vm.sign(5678,digest);
        tp.replaceMemberKey(2,next,4,deadline,abi.encodePacked(r1,s1,v1-27),abi.encodePacked(r2,s2,v2-27));
        vm.prank(next);tp.fileClaimCommitment(_claimInput(PID_APRIL,uint64(APR_START+1 days),new address[](0),keccak256("e2"),1,keccak256("f2"),5));
        _eq(tp.nextClaimId(),3,"two active claims created for same member after key rotation");
    }
    function testKeyRotationDuplicateMustNotBrickDay16Maintenance() public {
        _duplicateAfterRotation();vm.warp(APR_START+15 days);
        uint256 failures;
        for(uint256 attempt;attempt<3;++attempt){
            (bool ok,)=address(tp).call{gas:3_000_000}(abi.encodeWithSelector(TandaPay.advance.selector,4));
            if(!ok)++failures;
        }
        emit log_named_uint("consecutive capped maintenance reverts after key rotation",failures);
        _eq(failures,0,"member key rotation plus duplicate filing must not permanently revert day-16 maintenance");
    }
    function testProtocolFracturedNoClaimReturnWaitsUntilNPlusThree() public {
        _init16();_ordinary16();_claim(0);
        vm.warp(MAY_START-1 days);for(uint256 i;i<16;++i)_pay(i,PID_MAY,tp.memberInfo(i+1).nonce+1);
        vm.warp(MAY_START);_drain();vm.warp(MAY_START+1 days);
        uint256[] memory ids=new uint256[](1);ids[0]=1;
        for(uint256 i;i<2;++i){uint256 nonce=tp.memberInfo(i+1).nonce+1;vm.prank(people[i]);tp.defect(PID_APRIL,ids,nonce);}
        vm.warp(MAY_START+3 days);_drain();
        _eq(uint256(tp.baseState()),uint256(TandaPay.BaseState.FRACTURED),"fixture remains fractured");
        vm.warp(JUNE_START-2 days);_drain();
        for(uint256 i=4;i<16;++i)_pay(i,PID_JUNE,tp.memberInfo(i+1).nonce+1);
        vm.warp(JUNE_START);_drain();vm.warp(JUNE_START+3 days);_drain();
        _eq(uint256(tp.baseState()),uint256(TandaPay.BaseState.FRACTURED),"not recovered or terminated");
        TandaPay.MemberPosition memory p=tp.memberPosition(5);
        emit log_named_uint("full protocol fractured available before August",p.available);
        emit log_named_uint("full protocol fractured queued before August",p.queued);
        _assertAccounting();
        _eq(p.available,0,"full protocol: May no-claim refund must not be AVAILABLE in June while fractured");
        _check(p.queued>0,"full protocol: May no-claim return must queue until August or valid recovery/exit");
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
    }
}
