// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {BaseTest} from "./BaseTest.sol";
import {TandaPay} from "../../contracts/TandaPay.sol";

contract IndependentSync is BaseTest {
    event log_named_uint(string name,uint256 value);
    function test70MemberTerminationFitsOneBoundedTransaction() public {
        _deploy();
        TandaPay.MemberConfig[] memory members=new TandaPay.MemberConfig[](70);
        TandaPay.SubgroupConfig[] memory groups=new TandaPay.SubgroupConfig[](14);
        for(uint256 i;i<70;++i){address who=address(uint160(0x1000+i));token.mint(who,1000000000);members[i]=TandaPay.MemberConfig(who,i/5+1,keccak256(abi.encode("pledge",i)));}
        for(uint256 i;i<14;++i)groups[i]=TandaPay.SubgroupConfig(i*5+1,keccak256(abi.encode("group",i)));
        uint256[] memory successors=new uint256[](2);successors[0]=2;successors[1]=3;
        vm.warp(APR_START-31 days+10 days);
        _initialize(7000,"UTC",successors,members,groups,_calendarN(14),MARCH);
        for(uint256 i;i<70;++i){uint256 amount=tp.firstInitPayment();_approve(members[i].key,amount);vm.prank(members[i].key);tp.payPremium(PID_MARCH,amount,1,false);}
        vm.warp(APR_START-2 days);
        for(uint256 i;i<70;++i){uint256 amount=_quote(i,PID_APRIL);_approve(members[i].key,amount);vm.prank(members[i].key);tp.payPremium(PID_APRIL,amount,2,false);}
        vm.warp(APR_START);_drain();
        // Nobody pays for May. Structural termination must be executable.
        vm.warp(MAY_START+1 days);
        bool blocked; uint256 maxStepGas; uint256 steps;
        for(uint256 step;step<512;++step){
            uint256 beforeGas=gasleft();
            (bool ok,)=address(tp).call{gas:3_000_000}(abi.encodeWithSignature("syncTime(uint256)",1));
            uint256 used=beforeGas-gasleft(); if(used>maxStepGas)maxStepGas=used; ++steps;
            if(!ok){blocked=true;break;}
            if(!tp.pendingTime())break;
        }
        emit log_named_uint("candidate termination max caller-measured step gas",maxStepGas);
        emit log_named_uint("candidate termination steps",steps);
        _check(!blocked,"syncTime(1) cannot execute 70-member termination under 3M cap");
        _check(!tp.pendingTime(),"terminal checkpoint completed");
        _eq(uint256(tp.baseState()),uint256(TandaPay.BaseState.TERMINATED),"terminates");
        _le(maxStepGas,3_000_000,"whole caller step exceeds 3M");
        _eq(tp.memberPosition(1).terminalCredit,220,"terminal base plus savings credit");
        uint256 beforeBalance=token.balanceOf(members[0].key);
        vm.prank(members[0].key);tp.withdraw();
        _eq(token.balanceOf(members[0].key)-beforeBalance,220,"terminal withdrawal exact");
        _assertAccounting();
    }
}
