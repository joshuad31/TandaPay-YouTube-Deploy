// Independent audit tests; ported unchanged from review/IndependentAudit.t.sol.
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";
contract IndependentAudit is BaseTest { event log_named_uint(string key,uint256 value);
 function test_Control_next_period_payment_succeeds() public {
  _initAndPay(); vm.warp(APR_START-2 days); _pay(0,PID_APRIL,2);
  _check(tp.contribution(PID_APRIL,1).paid,"correct next period paid");
 }
 function test_UI_obligation_targets_next_period_payment() public {
  _initAndPay(); vm.warp(APR_START-2 days); uint256 amount=_quote(0,PID_APRIL);
  uint256 obligationPeriod=tp.nextPeriodId();_approve(people[0],amount);vm.prank(people[0]);tp.payPremium(obligationPeriod,amount,2,new uint256[](0),false);
  _check(tp.contribution(PID_APRIL,1).paid,"UI obligation target paid the upcoming period");
 }
 function test_Catchup_should_close_all_elapsed_stage3_windows() public {
  _initAndPay();_ordinaryPremiums();vm.warp(MAY_START-1 days);
  for(uint256 i;i<12;++i)_pay(i,PID_MAY,3);
  vm.warp(MAY_START+9 days);tp.syncTime();
  _check(tp.periodInfo(PID_MARCH).s3Closed,"March Stage3 was skipped during month catchup");
 }
 function test_Late_processing_must_not_extend_premium_cure() public {
  _deploy();vm.warp(APR_START-31 days+10 days);
  TandaPay.MemberConfig[] memory r=new TandaPay.MemberConfig[](32);
  TandaPay.SubgroupConfig[] memory g=new TandaPay.SubgroupConfig[](8);
  for(uint256 i;i<32;++i){address a=address(uint160(0x1000+i));token.mint(a,1000000);r[i]=TandaPay.MemberConfig(a,i/4+1,keccak256(abi.encode(i)));}
  for(uint256 i;i<8;++i)g[i]=TandaPay.SubgroupConfig(i*4+1,keccak256(abi.encode(i)));
  uint256[] memory succ=new uint256[](2);succ[0]=2;succ[1]=3;
  _initialize(3200,"UTC",succ,r,g,_calendar(),MARCH);
  for(uint256 i;i<32;++i){_approve(r[i].key,110);vm.prank(r[i].key);tp.payPremium(PID_MARCH,110,1,new uint256[](0),false);}
  vm.warp(APR_START-2 days);
  for(uint256 i;i<32;++i){_approve(r[i].key,110);vm.prank(r[i].key);tp.payPremium(PID_APRIL,110,2,new uint256[](0),false);}
  vm.warp(APR_START);tp.syncTime();_claim(0);vm.warp(MAY_START-1 days);
  for(uint256 i;i<32;++i){_approve(r[i].key,100);vm.prank(r[i].key);tp.payPremium(PID_MAY,100,i==0?5:3,new uint256[](0),false);}
  vm.warp(MAY_START);tp.syncTime();uint256[] memory ids=new uint256[](1);ids[0]=1;
  for(uint256 i=12;i<32;i+=4){vm.prank(r[i].key);tp.defect(PID_APRIL,ids,4);}
  vm.warp(MAY_START+9 days);tp.syncTime();
  emit log_named_uint("actual premium cure deadline",tp.premiumFreezeDeadline()); emit log_named_uint("expected premium cure deadline",MAY_START+4 days); emit log_named_uint("processing time",block.timestamp); emit log_named_uint("claim halt deadline",tp.claimHaltDeadline()); emit log_named_uint("base state",uint256(tp.baseState())); _eq(uint256(tp.baseState()),uint256(TandaPay.BaseState.TERMINATED),"May 4 shortfall must not get a new May 10 cure window");
 }
 function test_Late_and_timely_processing_converge() public {
  _deploy(); vm.warp(APR_START-31 days+10 days);
  TandaPay.MemberConfig[] memory r=new TandaPay.MemberConfig[](32);
  TandaPay.SubgroupConfig[] memory g=new TandaPay.SubgroupConfig[](8);
  for(uint256 i;i<32;++i){address a=address(uint160(0x1000+i));token.mint(a,1000000);r[i]=TandaPay.MemberConfig(a,i/4+1,keccak256(abi.encode(i)));}
  for(uint256 i;i<8;++i)g[i]=TandaPay.SubgroupConfig(i*4+1,keccak256(abi.encode(i)));
  uint256[] memory succ=new uint256[](2);succ[0]=2;succ[1]=3;
  _initialize(3200,"UTC",succ,r,g,_calendar(),MARCH);
  for(uint256 i;i<32;++i){_approve(r[i].key,110);vm.prank(r[i].key);tp.payPremium(PID_MARCH,110,1,new uint256[](0),false);}
  vm.warp(APR_START-2 days);
  for(uint256 i;i<32;++i){_approve(r[i].key,110);vm.prank(r[i].key);tp.payPremium(PID_APRIL,110,2,new uint256[](0),false);}
  vm.warp(APR_START);tp.syncTime();_claim(0);vm.warp(MAY_START-1 days);
  for(uint256 i;i<32;++i){_approve(r[i].key,100);vm.prank(r[i].key);tp.payPremium(PID_MAY,100,i==0?5:3,new uint256[](0),false);}
  vm.warp(MAY_START);tp.syncTime();uint256[] memory ids=new uint256[](1);ids[0]=1;
  for(uint256 i=12;i<32;i+=4){vm.prank(r[i].key);tp.defect(PID_APRIL,ids,4);}

  uint256 snap=vm.snapshot();
  vm.warp(MAY_START+3 days);tp.syncTime();
  _eq(uint256(tp.premiumFreezeDeadline()),MAY_START+4 days,"timely close starts cure at scheduled Stage 3 end");
  vm.warp(MAY_START+9 days);tp.syncTime();
  TandaPay.BaseState timelyState=tp.baseState(); uint64 timelyPremium=tp.premiumFreezeDeadline(); uint64 timelyClaim=tp.claimHaltDeadline();
  TandaPay.Period memory timelyPeriod=tp.periodInfo(PID_APRIL);
  (uint256 tb,uint256 tu,uint256 tSavings,uint256 tq,uint256 tl,uint256 tx,uint256 tf,uint256 tOut)=tp.accounting();

  _check(vm.revertTo(snap),"snapshot restore");
  vm.warp(MAY_START+9 days);tp.syncTime();
  _eq(uint256(tp.baseState()),uint256(timelyState),"late sync must converge to timely state");
  _eq(uint256(tp.premiumFreezeDeadline()),uint256(timelyPremium),"premium deadline converges");
  _eq(uint256(tp.claimHaltDeadline()),uint256(timelyClaim),"claim deadline converges");
  TandaPay.Period memory latePeriod=tp.periodInfo(PID_APRIL);
  _check(latePeriod.s3Closed == timelyPeriod.s3Closed,"Stage 3 close converges");
  _eq(latePeriod.defectorCount,timelyPeriod.defectorCount,"defection count converges");
  (uint256 lb,uint256 lu,uint256 ls,uint256 lq,uint256 ll,uint256 lx,uint256 lf,uint256 lo)=tp.accounting();
  _eq(lb,tb,"balance converges");_eq(lu,tu,"unallocated converges");_eq(ls,tSavings,"savings converge");_eq(lq,tq,"refunds converge");_eq(ll,tl,"claim liabilities converge");_eq(lx,tx,"stranded converges");_eq(lf,tf,"inflows converge");_eq(lo,tOut,"outflows converge");
  _assertAccounting();
 }

}
