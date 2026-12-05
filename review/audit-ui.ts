import { hash32,parseAmount,approvalPlan } from './web/src/lib/plans';
const s:any={premiumRequired:'110000000',premiumBase:'100000000',premiumSavings:'10000000',currentPeriodId:24328,nextPeriodId:24329,memberNonce:1};
const label='A grievance title longer than thirty-two bytes before its actual details';
const a=hash32(label+'\nOriginal narrative\noriginal evidence');
const b=hash32(label+'\nChanged narrative\nchanged evidence');
console.log(JSON.stringify({filingCommitmentCollision:a===b,first:a,second:b,approvalMinorUnits:approvalPlan(s,s.premiumRequired).amount,paymentMinorUnits:parseAmount(s.premiumRequired),paymentToApprovalRatio:(BigInt(parseAmount(s.premiumRequired))/BigInt(approvalPlan(s,s.premiumRequired).amount!)).toString()}));