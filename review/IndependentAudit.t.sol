// Independent audit tests; not modifications to StepFun's working repository.
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";
contract IndependentAudit is BaseTest { event log_named_uint(string key,uint256 value);
 function test_Control_next_period_payment_succeeds() public {
  _initAndPay(); vm.warp(APR_START-2 days); _pay(0,PID_APRIL,2);
  _check(tp.contribution(PID_APRIL,1).paid,"correct next period paid");
 }
 function test_UI_current_period_payment_should_work() public {
  _initAndPay(); vm.warp(APR_START-2 days); uint256 amount=_quote(0,PID_APRIL);
  uint256 uiPeriod=tp.currentPeriodId();_approve(people[0],amount);vm.prank(people[0]);tp.payPremium(uiPeriod,amount,2,new uint256[](0),false);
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
}