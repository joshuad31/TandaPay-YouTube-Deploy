# TandaPay Worked Transaction Traces

**Status:** recalculated reference traces under the Governing Principles and C-24. E-1 to E-4 treatments are settled by the owner Reply. No contract implementation or production test execution is claimed.  
**Companions:** [Complete specification](TANDAPAY-COMPLETE-SPECIFICATION.md) · [Transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md) · [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md) · [Decisions and coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md).  
**Authority:** `Updates/TandaPay-Governing-Principles.md` first, with the later owner `../../Reply-to-StepFun-Build-Inputs.md` `[REPLY]` settling E-1–E-4/RD-1–RD-4 and supplying final corrections, then the owner record, then `Updates/TandaPay-Spec-Corrections-for-StepFun.md`. `../HANDOFF.md` applies only where it agrees; its 24-hour pay-then-defect (PTD) rule is rejected. D-01, D-02 and D-03 are settled, not open stops.

## 1. Replay and accounting rules

All money is integer ERC-20 minor units with 6 decimals. Dates are exact `America/Chicago` local times; windows are half-open `[start,end)`, and a call at `end` is late. A30 or the next valid state-changing call materializes due effects at their original effective timestamps.

- `B` = configured-token balance; `U` = unallocated escrow; `S` = member savings; `Q` = refund credits in any status; `L` = reserved claim liability; `X` = stranded, unrecognized tokens.
- `F` = cumulative external inflows; `O` = cumulative external outflows. Every checkpoint satisfies `B = U + S + Q + L + X` and `F = O + B`. All fixtures here have `X=0`; stray tokens never enter these equations' asset buckets except `X` itself.
- Savings/escrow moves and escrow-to-credit/reserve moves are internal. Injection increases `F` and `B`; payout or withdrawal increases `O` and reduces `B`.

```text
originalPremium = ceil(CR / membersAtCRSet)
savingsTarget   = ceil(6 * originalPremium / 5)
basePremium     = ceil(CR / coveredN)
required        = basePremium + max(0, savingsTarget - memberSavings)
newcomerSave   = ceil(11 * originalPremium / 10)   # settled E-4; savings only
secondPay      = basePremium + (savingsTarget - newcomerSave)
claimAward(i)   = floor(CR / uniqueClaimants) + 1 for the lowest-ID residue set
```

Settled E-4 is always based on `originalPremium`, not the current `basePremium`; departures or a changed covered-member count do not rebase the newcomer savings-only amount.

Premiums and all funding divisions round **up**. Excess is not a shortfall: it stays in the source escrow until that escrow's normal refund or post-award surplus refund, then enters `Q`. At a premium close, releasing premiums of members who are not covered is internal (`U -= released; Q += released`); the remaining gap to CR is the shortfall. It already includes unpaid members' missing premiums, so no second burden is added for them. Underpayment is refunded in full and counts as unpaid; overpayment is credited as excess.

**Exactly two shortfall checks.** A14 checks next month's escrow only. A15, at Stage 3 close, checks both escrows, claim first (GP-06). A13 pays a defector all their own funds immediately but allocates no savings. A18 also allocates nothing. Each A15 allocation considers members remaining then, covered for the relevant escrow period. A defector's claim shortfall goes to remaining old-subgroup members (paid-invalid included), then covered community members, then the secretary. A defector's next-escrow shortfall goes only to old-subgroup members still covered next period, then all members covered next period, then the secretary. Unpaid/paid-invalid gaps use covered next-period members community-wide, then the secretary. Newly paid-invalid members are excluded from next escrow but remain liable in their old subgroup for the claim escrow.

**Allocation convention.** Eligible positive savings are considered in ascending ID. In each round debit `min(balance, floor(remaining/n)+1)` to the lowest `remaining mod n` IDs and the floor share to the others; remove drained balances and repeat. Any residual requires secretary injection in the applicable emergency window. This is the retained deterministic implementation convention, not an owner quotation.

**Refunds and exits.** Normal credits are available from day 4. Fracture credits mature by source period `N-3`; exit/recovery releases that member's queue after final debits. Defectors are the immediate-push exception. Paid-invalid held premiums are released after the contentious period ends and are **not** put in the N−3 queue (settled E-2). A graceful exiter's current period is final: they pay no next premium, keep current-period claim rights, and receive savings/queued refunds after final debits.

**Emergency clocks.** Both clocks start at Stage 3 close when a shortfall remains after savings: claim halt 72 hours, premium emergency 24 hours. Injections cure claim first. Under settled E-1, if the premium emergency expires while the claim halt remains open, settlement waits for the full original 72-hour claim deadline. A14's next-escrow emergency is independently 24 hours from Stage 1 close. No PTD clock exists. At Stage 3 close, repeat the three-valid-subgroup check (settled E-3); fewer than three terminates immediately. A14 already terminates immediately on that condition (GP-12/C-22).

## 2. Fixtures and trace index

**F16:** G1 `{A,B,C,D,E}`, G2 `{F,G,H,I,J}`, G3 `{K,L,M,N,O,P}`; CR `1_600`, original premium `100`, target `120`. **F20:** four groups of five: G1 `{A..E}`, G2 `{F..J}`, G3 `{K..O}`, G4 `{P..T}`; CR `2_000`, original premium `100`, target `120`. Unless stated otherwise, savings start full and `Q=L=0`. **F22:** G1 `{D1,D2,D3,P1,P2,P3}`, G2 `{V01..V04}`, G3 `{V05..V08}`, G4 `{V09..V12}`, G5 `{V13..V16}`; CR `2_200`, original premium `100`, target `120`. IDs sort lexicographically.

| Trace | Scenario | Principal interactions | Outcome |
|---|---|---|---|
| T01 | Initialization, invalid payment, first two payments | A01, A06, A08, A14, A30 | `1_600` escrow, `1_920` savings; 8 founders rejected |
| T02 | Ordinary no-claim cycle | A06, A15, A19 | Day-4 refunds |
| T03 | Explicit and silent finalization | A10–A12, A15, A20 | Full `1_600` paid once; no A08 precondition |
| T04 | Defection before next premium | A13–A15, A20 | `220` push; close-time `100` cure; ceiling premium |
| T05 | Pay-then-defect | A13, A15, A16, A20 | Two close-time cures; no PTD deadline |
| T06 | Below-four subgroup, regroup forks | A02, A04, A05, A14, A18 | Three subgroups remain; paid-invalid treatment |
| T07 | Unpaid-invalid grace/return/quit | A06, A14, A18, A19 | Ceiling premiums; second-miss quit refund |
| T08 | 22-member collision | A06, A13–A15, A19, A20 | Three `320` pushes; claim-first close settlement |
| T09 | Savings exhaustion/injection | A13–A16, A20 | Exact `92` injection; ceiling indivisible fixture |
| T10 | Missed claim cure | A15, A16, A19, A20, A31 | `1_508` finalized entitlement; termination |
| T11 | Multiple claims | A10–A15, A20 | One CR split; silence finalizes; exact awards |
| T12 | Long fracture | A13–A15, A18, A30, A32 | N−3 queue, reset, recovery flush |
| T13 | Graceful exit | A17, A19 | Current final period; no next premium |
| T14 | CR timing | A21, A30 | Day-16 signing; no cancellation action |
| T15 | Missing secretary / roles | A13–A16, A23–A31 | Three defections; `40` claim residual; E-1 termination |
| T16 | Termination after paid claim | A13–A16, A31, A19 | Three defections; exact terminal receipts; no clawback |
| T17 | Calendar/DST/leap boundaries | A13–A15, A30 | No PTD rows; exact elapsed clocks |
| T18 | Secretary defects | A13–A15, A20 | Top successor takes over in same transaction |

## 3. Worked traces

### T01 — Initialization and the first two payments

**Setup.** F16, `UNINITIALIZED / NONE`, `B=0`. CR `1_600`; original premium `ceil(1_600/16)=100`; target `ceil(6*100/5)=120`; settled E-4 newcomer savings payment `ceil(11*100/10)=110`; second payment `100+(120-110)=110`.

1. **Initialize.** Deployer agent calls A01 on `2027-02-01 10:00:00` with 16 founders in three valid subgroups, CR, token/time zone, secretary, Advocate, leaders and at least two successors. No transfer; all buckets zero. Post `INITIALIZED / NONE`; initialization has no coverage.
2. **Reject underpayment.** A pays `109` on February 5. Pull `109` into `Q`, no savings or paid mark: `B=Q=109`. A19 can withdraw it (`B=Q=0,O=109`) or the wallet credit can fund a retry.
3. **Savings-only first payments.** All 16 pay `110` on February 10. `F=B=S=1_760`, `U=Q=L=0`; no coverage yet.
4. **Pledge, not revocable authorization.** A08 is always the standalone `recordJoiningPledge` and emits `JoiningPledgeRecorded(memberId,pledgeHash,admissionId)`. There is no A07 stored mandate and no A09. The browser may remind and prefill A06; only the member's injected-wallet signature sends it. No funds move here.
5. **Second payments.** All pay `110` on February 26: per member `100` to March escrow and `10` savings. `F=B=3_520,U_Mar=1_600,S=1_920,Q=L=0`; subgroup paid counts `5,5,6`.
6. **Close Stage 1.** A14 at March 1 00:00 finds `U=1_600`, no shortfall. State `DEFAULT / NONE`.
7. **Minimum-size rejection.** A01 with eight founders in two groups of four reverts for fewer than three valid subgroups; this is settled D-03/C-21, not an open stop. No balances change.

**Arithmetic:** `16*110=1_760`; two rounds add `3_520`; `1_600+1_920=3_520`.

### T02 — Ordinary no-claim cycle and day-4 refund

**Pre.** Continuation of T01 at April 1: `U_Mar=1_600,S=1_920,B=3_520,F=3_520,Q=L=O=0`; no March claim.

1. A15 at `2027-04-04 00:00:00` creates 16 available `100` credits: `U=0,Q=1_600,S=1_920,B=3_520`.
2. A withdraws `100`: `Q=1_500,B=3_420,O=100`. B–P withdraw the other `1_500`: `Q=0,B=1_920,O=1_600`.
3. Replay reverts `ZERO_REFUND`; a withdrawal before day 4 is unavailable.

**Conservation:** `F3_520=O1_600+B1_920`; no refund is duplicated in `U` and `Q`.

### T03 — Explicit finalization, inaction auto-finalization, full payout

**Pre.** F16 after a funded April cycle at May 1: `U_Apr=1_600,S=1_920,B=F=3_520,Q=L=O=0`; all 16 covered; A's April incident was filed and whitelisted April 12/15.

1. **Explicit finalize.** A calls A12 May 1 at 12:00. Mark A finalized; move A's `100` from `U` to `L`: `U=1_500,L=100,B=3_520`.
2. **More explicit decisions.** B–H explicitly finalize; eight explicit contributions total `800`: `U=800,L=800`.
3. **Silence finalizes.** I–P do nothing. At May 4 00:00 A15 finalizes every covered nondefector with **no A08 check**, reserves `1_600`, and atomically pays A. `U=0,L=1_600` after reservation, then `L=0,B=1_920,O=1_600`. Offline members are finalized by the advance pledge, not forged signatures.
4. A20 replay is `ALREADY_PAID_CLAIM`; A13 by a finalized member is `ALREADY_FINALIZED`; A09 does not exist.

**Conservation:** `F3_520=O1_600+B1_920`; reservation was internal.

### T04 — Defection before paying the next premium

**Pre.** F16 at April 1: March escrow `1_600`, savings `1_920`, `B=3_520`. D alone misses April. The other 15 pay `ceil(1_600/15)=107`, totaling `1_605`. The `5` excess stays in April escrow. Thus `F=B=5_125,U_Mar=1_600,U_Apr=1_605,S=1_920`; D is unpaid-invalid for April but covered for March.

1. **Defect.** D calls A13 for March claim C1 on April 1 at 12:00. Push March premium `100` + savings `120` = `220`. `U_Mar=1_500,S=1_800,B=4_905,O=220`. No savings allocation yet. G1 retains A,B,C,E, so no paid-invalid cascade. `1/16=6.25%`, no fracture.
2. **Close-time cure.** A15 on April 4 tallies the `100` March shortfall and debits remaining G1 members A,B,C,E `25` each: `S=1_700,U_Mar=1_600,B=4_905`. Their savings are `95`; the other 11 remain `120`.
3. **Pay.** A15 reserves and pays `1_600`: `B=3_305,U_Apr=1_605,S=1_700,O=1_820,L=0`.
4. **May funding.** Fifteen covered members use base `107`. A,B,C,E require `107+(120-95)=132`; the other 11 require `107`. Payments total `4*132+11*107=1_705`; May escrow receives `1_605`, savings top-up `100`. `S=1_800,B=5_010,U_Apr=U_May=1_605`. No rounding shortfall or injection exists. April's `5` excess joins April's day-4 refund.

**Conservation:** after payout `F5_125=O1_820+B3_305`; after May funding `B5_010=1_605+1_605+1_800`.

### T05 — Pay-then-defect creates two shortfalls settled at Stage 3 close

**Pre.** F16 at April 1: `U_Mar=U_Apr=1_600,S=1_920,B=5_120,Q=L=O=0`. All 16 paid both periods; D is in G1 of five; March C1 is whitelisted.

1. **Defect after paying.** D calls A13 April 1 at 12:00 and receives `100+100+120=320` immediately. `U_Mar=U_Apr=1_500,S=1_800,B=4_800,O=320`. Two `100` shortfalls are recorded; **nobody's savings are debited in A13**. G1 retains four members; `1/16=6.25%`, no fracture. There is no PTD trigger or deadline.
2. **Claim-first close settlement.** A15 on April 4 cures March's `100` from A,B,C,E (`25` each), then April's `100` from the same four (`25` each). Each finishes with `70`; `S=1_600,U_Mar=U_Apr=1_600,B=4_800`. A15 reserves and pays March `1_600`: `B=3_200,U_Apr=1_600,S=1_600,O=1_920`.
3. **Emergency fork.** If savings had not cured both, A15 would start a 72-hour claim halt and a 24-hour premium emergency at April 4 00:00, with deadlines April 7 and April 5 respectively. Injections cure claim first; E-1 waits for the full claim window if premium expiry comes first.
4. **Boundary.** There is no cure clock beginning at D's A13 timestamp. A13 remains valid throughout `[2027-04-01,2027-04-04)`.

**Arithmetic:** push `320`; cures `2*100=200`; `B4_800=1_600+1_600+1_600` before payout.

### T06 — Subgroup below four; three-subgroup check and regrouping forks

**Pre.** F20 at January 26, all savings `120`, `S=2_400`; February Stage 1 open. This four-subgroup fixture is required: with F16, losing G2 would leave only two valid subgroups and C-22 would terminate immediately.

1. **Control: one nonpayer.** F misses; 19 members pay `ceil(2_000/19)=106`, totaling `2_014`. G2 retains G–J (four paid), so all four subgroups remain valid. Excess `14` stays in February escrow. `B=4_414,U_Feb=2_014,S=2_400`; F is unpaid-invalid with one-period grace and savings `120`.
2. **Below-four fork.** F and G both miss. The other 18 members initially pay `106` each = `1_908`; `B=4_308`. At A14 on February 1, G2 has only H,I,J paid, so it is invalid. Their `318` premiums are released to held credits: `U=1_590,Q=318,S=2_400,B=4_308`. Only 15 members are covered, in G1 (A–E), G3 (K–O) and G4 (P–T). Those three valid subgroups prevent termination. The remaining gap to CR is `2_000−1_590=410`; it already includes both unpaid premiums and the released premiums. Allocate `410` across the 15 covered members: floor `27`, residue `5`; A,B,C,D,E debit `28`, and K,L,M,N,O,P,Q,R,S,T debit `27`. Total `5*28+10*27=140+270=410`. Post `U=2_000,Q=318,S=1_990,B=4_308`. H,I,J remain paid-invalid with savings `120` each and are excluded from this next-escrow allocation.
3. **Successful reorg.** On February 5 the Advocate creates empty G5 with H as leader. H,I,J,K submit existing-member A04 requests; H signs receiving-leader approval and each signs A05. No A03 invitation and no ledger movement. K's move leaves G3 with L–O (four), and G5 has H,I,J,K (four). In March Stage 1 all four pay; G5 becomes valid at the March 1 close. H,I,J's held `318` becomes available after the February contentious settlement on **March 4**; it is not a new premium and, outside fracture, is not put in an N−3 queue.
4. **Failed reorg fork.** Without approvals before March Stage 1, H,I,J stay paid-invalid and uncovered. F,G's second consecutive miss removes them as quits; funds are released only after final debits. The three valid subgroups continue. H,I,J may later quit and receive savings `120` plus held premium `106` = `226` each. No injection can make an invalid subgroup valid.
5. **Missing leader.** A29 may replace a lost leader key under the seven-inactive-day fallback, but the new leader must still sign A04; neither secretary nor Advocate can substitute that approval.

**Individual February cure:** A–E debit `28` each; K–T debit `27` each; F,G,H,I,J debit `0`. Total `5*28+10*27=410`. Final savings: A–E `92` each, K–T `93` each, and F,G,H,I,J `120` each. Sum `5*92+10*93+5*120=460+930+600=1_990`.

**Checkpoints:** before release `B4_308=U1_908+S2_400`; after release/cure `B4_308=U2_000+Q318+S1_990`. The successful reorg's next period has 18 covered members at `ceil(2_000/18)=112` each (`2_016`, excess `16`); the failed reorg has 15 covered members at `ceil(2_000/15)=134` each (`2_010`, excess `10`). Neither case has a protocol-created shortfall.

### T07 — Unpaid-invalid grace, return, second miss, and fracture behavior

**Pre.** F16 at February 26, savings `120` each, March escrow not yet funded: `F=B=S=1_920,Q=L=O=0`. D is in G1 of five.

1. **First miss.** D misses March; the 15 covered members pay `ceil(1_600/15)=107`, totaling `1_605`. At A14 March 1: `U_Mar=1_605,S=1_920,B=F=3_525`. The `5` rounding excess stays in March escrow for its normal refund; no gap exists. D is unpaid-invalid for March, loses coverage, has one-period grace outside fracture, and keeps savings `120`.
2. **Return.** During April Stage 1, 16 members are covered and base is `100`. D and all others pay `100`; no savings top-up is due. `U_Apr=1_600,S=1_920,B=F=5_125`, with March's `1_605` still present. D's grace clears. At April 4, March refunds `107` to each of its 15 covered members; D receives no March premium credit.
3. **Second-miss fork.** Instead of returning, D again misses. The 15 covered members pay `107` each: `U_Apr=1_605,S=1_920,B=F=5_130`, with March's `1_605` still present. At A14 April 1 there is no gap; April's `5` excess remains in escrow. D's second consecutive miss records D as a quit. A18 allocates nothing. D's last covered period was February, whose final debits closed March 4, so A18 now releases D's savings `120`: `S=1_800,Q=120,B=5_130,O=0`. G1 retains A,B,C,E.
4. **Quit refund, then March close.** D withdraws the `120` savings credit on April 1: `Q=0,B=5_010,S=1_800,O=120`, with `B=U_Mar1_605+U_Apr1_605+S1_800`. At April 4 00:00 A15 creates 15 March credits of `107`: `U_Mar=0,Q=1_605,B=5_010`. The 15 covered members may withdraw all `1_605`, leaving `Q=0,B=3_405,S=1_800,O=1_725`; April's `1_605` remains escrowed with its `5` excess.
5. **Fracture fork.** If already fractured, D's first miss is a quit, not a grace period. It resets recovery to zero. D's savings wait for February's final debits at March 4; there is no March premium to refund, and existing queue ages do not change. The other 15 members still fund March `1_605`, whose `5` excess follows the normal escrow refund.

**Conservation:** pending first-miss funding `B3_525=U_Mar1_605+S1_920`; the return path has `B5_125=U_Mar1_605+U_Apr1_600+S1_920`; the second-miss quit leaves `B5_130=U_Mar1_605+U_Apr1_605+S1_800+Q120`. D's A19 leaves `B5_010=U_Mar1_605+U_Apr1_605+S1_800` and `F5_130=O120+B5_010`. March close only moves escrow to `Q`; after all March withdrawals `B3_405=U_Apr1_605+S1_800` and `F5_130=O1_725+B3_405`.

### T08 — Complete 22-member, CR 2,200 pay-then-defect example

**Starting state.** Each member paid first-init `110`, then `110` (`100` March premium + `10` savings top-up). Each has savings `120`; March escrow `2_200`; `F=B=4_840,S=2_640,Q=L=O=0`.

1. **April premiums.** All 22 pay `100`: `F=B=7_040,U_Mar=U_Apr=2_200,S=2_640`. All five subgroups are valid at April 1 close. March C1 is whitelisted.
2. **Three defects, no racing allocations.** During March Stage 3, D1 at 12:00, D2 at 12:00:01 and D3 at 12:00:02 each call A13. Each receives all own funds: March premium `100` + April premium `100` + savings `120` = **`320`**. No savings are debited during A13. Aggregate `O=960,U_Mar=U_Apr=1_900,S=2_280,B=6_080`. No paid-invalid status is assigned during A13. `3/22=13.64%`, so the community enters `FRACTURED / NONE`; recovery resets to zero. There is no PTD deadline.
3. **A15 assigns paid-invalid status at Stage 3 close.** At April 4 00:00, P1,P2,P3's subgroup has only three remaining April payers. Mark P1,P2,P3 PAID_INVALID for April now, then move their `300` April premiums to held credits: `U_Apr=1_600,Q=300,S=2_280,B=6_080`. They are excluded from April's cure population.
4. **A15 cures claim first: all subgroup tiers, then pooled remainder.** At April 4 00:00, March is `300` short. The old-subgroup tiers for D1, D2 and D3 all use P1,P2,P3, who are covered for March. Complete those subgroup tiers first: each debits `100`, total `300`: `S=1_980,U_Mar=2_200`. Each retains savings `20`. There is no pooled remainder.
5. **A15 next cure: all subgroup tiers, then one pooled remainder.** April is `600` short: `300` from defectors plus `300` from paid-invalid premium releases. P1–P3 are not covered for April, so every defector old-subgroup tier is empty. Complete all those empty tiers first, then pool the `300` defector remainder with the `300` paid-invalid gap into one `600` community-wide allocation over V01–V16. Floor `37`, residue `8`: V01–V08 debit `38`, V09–V16 debit `37`. `S=1_380,U_Apr=2_200,B=6_080`. V01–V08 finish with `82`; V09–V16 with `83`.
6. **Claim payout.** A15 finalizes all 19 March-covered nondefectors, reserves `2_200`, and pays C1. `B=3_880,U_Apr=2_200,S=1_380,Q=300,L=0,O=2_160`.
7. **Held-premium release (settled E-2).** When the March contentious period ends, P1–P3's `300` becomes available. It does not enter the N−3 queue. If withdrawn immediately, `Q=0,B=3_580,O=2_460`; the checkpoint table instead leaves it unwithdrawn.
8. **April no-claim settlement.** At May 4 00:00, the entire April pool `2_200` is refunded to its 16 covered members: floor `137`, residue `8`; V01–V08 receive `138`, V09–V16 `137`. Because fractured, these mature July 1. `U_Apr=0,Q=2_500,B=3_880,S=1_380`.
9. **Withdraw.** P1–P3 withdraw `100` each when available; V01–V16 withdraw `2_200` on July 1. Final `Q=0,B=1_380,O=5_660,F=7_040`.

**Escrow/liability checkpoints:**

| Step | `U_Mar` | `U_Apr` | `S` | `Q` | `L` | `B` |
|---|---:|---:|---:|---:|---:|---:|
| Start | 2_200 | 0 | 2_640 | 0 | 0 | 4_840 |
| April payments | 2_200 | 2_200 | 2_640 | 0 | 0 | 7_040 |
| Three pushes | 1_900 | 1_900 | 2_280 | 0 | 0 | 6_080 |
| Paid-invalid release | 1_900 | 1_600 | 2_280 | 300 | 0 | 6_080 |
| Claim cure | 2_200 | 1_600 | 1_980 | 300 | 0 | 6_080 |
| Next cure | 2_200 | 2_200 | 1_380 | 300 | 0 | 6_080 |
| Claim payout | 0 | 2_200 | 1_380 | 300 | 0 | 3_880 |
| No-claim credits | 0 | 0 | 1_380 | 2_500 | 0 | 3_880 |
| Withdrawals | 0 | 0 | 1_380 | 0 | 0 | 1_380 |

**Every individual ledger.** Init, March base, March top-up and April premium are external payments. Claim debit is the old-subgroup March liability; next debit is the April community liability. Refund/push is the exact external receipt.

| Member | Init | Mar base | Mar top-up | Apr prem | Claim debit | Next debit | Final savings | Refund/push | Outcome |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| D1 | 110 | 100 | 10 | 100 | 0 | 0 | 0 | 320 push | Defector |
| D2 | 110 | 100 | 10 | 100 | 0 | 0 | 0 | 320 push | Defector |
| D3 | 110 | 100 | 10 | 100 | 0 | 0 | 0 | 320 push | Defector |
| P1 | 110 | 100 | 10 | 100 | 100 | 0 | 20 | 100 | Paid-invalid |
| P2 | 110 | 100 | 10 | 100 | 100 | 0 | 20 | 100 | Paid-invalid |
| P3 | 110 | 100 | 10 | 100 | 100 | 0 | 20 | 100 | Paid-invalid |
| V01 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V02 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V03 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V04 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V05 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V06 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V07 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V08 | 110 | 100 | 10 | 100 | 0 | 38 | 82 | 138 | Valid |
| V09 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V10 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V11 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V12 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V13 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V14 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V15 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |
| V16 | 110 | 100 | 10 | 100 | 0 | 37 | 83 | 137 | Valid |

Each row's payments total `320`; 22 rows total `7_040`. Savings sum `3*20+8*82+8*83=1_380`. Receipts sum defectors `960` + paid-invalid `300` + valid refunds `2_200` = `3_460`; plus claim `2_200` gives `O=5_660`. `F7_040=O5_660+B1_380`.

### T09 — Unequal savings, exhaustion, injection, and indivisible units

**Seeded Stage 3 pre-state.** Sixteen-member topology G1 `{A,B,C,D,E,F}`, G2 `{G,H,I,J,K}`, G3 `{L,M,N,O,P}`; 15 valid members and defector candidate F. March escrow `1_600`, April escrow `1_600`; savings A `5`, B `0`, C `2`, D `0`, E `0`, F `120`, G `1`, H–P `0`; `S=128,B=3_328,Q=L=O=0`. This is an explicit prior-contention fixture, not a claim that zero-savings members were quoted only the premium.

1. F calls A13 April 1 at 12:00 before any further premium. Push `100+120=220`: `U_Mar=1_500,S=8,B=3_108,O=220`. Shortfall `100`; no allocation yet.
2. A15 on April 4 cures `7` from A (`5`) and C (`2`), then `1` from G. `U_Mar=1_508,S=0,B=3_108`. The residual `92` opens `CLAIM_HALT` until April 7 00:00.
3. Secretary injects `92` at April 4 00:00:01. `F=3_420,B=3_200,U_Mar=1_600,S=0`. A15/A20 pays `1_600`: `B=1_600,U_Apr=1_600,O=1_820,L=0`.
4. **Indivisible ceiling fixture.** CR `1_001`, 16 founders: original premium `ceil(1_001/16)=63`; target `ceil(6*63/5)=76`; newcomer savings `ceil(11*63/10)=70`; second payment `63+(76-70)=69`. Sixteen second payments fund `16*63=1_008`, leaving excess `7` in escrow, and savings `16*76=1_216`; `B=2_224`. There is no shortfall and no injection.
5. A member quoting `69` who pays `68` receives a full `68` refund credit and remains unpaid; paying `70` applies `69` and credits `1` excess. Token failure reverts the whole A06.

**Conservation:** `F3_420=O1_820+B1_600`; `B1_600=U_Apr1_600+S0`.

### T10 — Missed claim cure and exact termination entitlements

**Pre.** Same seeded balances as T09 at April 1 12:00: March `1_600`, April `1_600`, savings `128`, `B=3_328`.

1. F's A13 pushes `220`: `U_Mar=1_500,S=8,B=3_108,O=220`. No allocation occurs until A15.
2. A15 on April 4 cures `7` from the old subgroup and `1` community-wide, then finalizes all 15 nondefectors. `U_Mar=1_508,L=1_508,S=0,U_Apr=1_600,B=3_108`. Claim halt deadline is April 7 00:00.
3. No injection arrives. A31 at the deadline terminates, preserving `L=1_508` and converting April's `1_600` to refund credits. The 15 covered members share the pool: floor `106`, residue `10`; A–J receive `107`, K–O `106`. Post `TERMINATED / NONE`, `B=3_108,Q=1_600,L=1_508,U=S=0`.
4. A20 pays the already-finalized `1_508`, not the unmet `1_600`: `L=0,B=1_600,O=1_828`. Fifteen A19 calls withdraw `1_600`: `B=Q=0,O=3_328`.
5. A06/A01 remain rejected after termination; A19/A20 replays find nothing payable.

**Conservation:** `F3_328=O3_328+B0`; `3_328=220+1_508+1_600`.

### T11 — Multiple claims, unique claimants, and silent finalization

#### T11.1 One claim, three claimants: deterministic award rounding

**Pre.** Separate F16 fixture, CR `1_001`, one whitelisted claim C1 with unique claimants `{A,B,C}`; full CR reserved; no defectors. Awards are `floor(1_001/3)=333` plus residue `2`: A `334`, B `334`, C `333`; total `1_001`. A20 transfers atomically and reduces both `L` and `B` by `1_001`.

#### T11.2 Two whitelisted claims: one period CR split

**Pre.** F16 at May 1: April escrow `1_600`, savings `1_920`, `B=F=3_520,Q=L=O=0`. C1 claimant O and C2 claimant P were separately whitelisted. All 16 are covered.

1. **Different actions.** A explicitly finalizes both claims at 10:00: A's single `100` moves from `U` to `L`, so `U=1_500,L=100`. B defects from the community and therefore all claims at 11:00, pushing `100+120=220`: `U=1_400,L=100,S=1_800,B=3_300,O=220`. C does nothing. D–P also do nothing. Nobody allocates savings during A13.
2. **Close and cure.** A15 on May 4 tallies B's `100` shortfall and debits remaining G1 members A,C,D,E `25` each: `S=1_700,U=1_500,B=3_300`. Every covered nondefector, including silent C, finalizes. A's reserved `100` plus the remaining `1_400` plus the `100` cure produce `L=1_600,U=0`. There is no A09 and no abstainer bucket.
3. **Settled D-02 split.** The unique claimant set is `{O,P}`; the one period CR is split equally: entitlement `800` each. A20 pays `800` to O and `800` to P atomically: `L=0,B=1_700,O=2_020,S=1_700`.
4. **Underfunded variant.** If the finalized pool had been only `1_500`, each unique claimant's finalized entitlement would be `750`, with an aggregate `100` shortfall and a 72-hour claim halt from Stage 3 close. Injection or termination would follow the ordinary rules; there is no funding-rule stop.

**Conservation:** funded path `F3_520=O1_820+B1_700`; underfunded pre-halt checkpoint `B3_300=L1_500+S1_700`.

### T12 — Long fracture: rolling N−3 maturity, reset, recovery, and queue flush

**Setup.** G1 `{A,B,C,D,E,F}`, G2 `{G,H,I,J,K}`, G3 `{L,M,N,O,P}`; CR `1_600`, target `120`. At March Stage 3, E then F defect before paying April. Each pushes `220`; aggregate `O=440,U_Mar=1_400,S=1_680,B=3_080`. No allocation happens in A13. `2/16=12.5%`, so fracture begins and recovery resets to zero.

1. **March close.** A15 cures the `200` claim shortfall from remaining old-subgroup members A–D, `50` each: `S=1_480,U_Mar=1_600`. It reserves and pays `1_600`: `B=1_480,S=1_480,O=2_040`.
2. **April funding.** Fourteen covered members pay `ceil(1_600/14)=115` each = `1_610`. Excess `10` stays in escrow. `B=3_090,U_Apr=1_610,S=1_480`; no savings debit or injection.
3. **April close.** On May 4 the entire `1_610` pool is refunded to 14 covered members: `115` each. Fracture queues it to July 1. `U=0,Q=1_610,S=1_480,B=3_090`.
4. **May funding and pending quit.** Fourteen pay `115` each: `B=4_700,U_May=1_610,Q=1_610,S=1_480`. P quits May 10. A18 allocates and releases nothing; P remains covered for May and funds wait for June 4 final debits. G3 retains L–O (four). The quit resets recovery `1→0`; queue ages do not change.
5. **May close, then quit refund.** On June 4 A15 refunds the full May pool `1_610` to its 14 covered members, `115` each, queued to August 1: `Q=3_220,U=0,S=1_480,B=4_700`. A18 then releases P's savings `120`: `Q=3_340,S=1_360`. P withdraws old April `115` + May `115` + savings `120` = `350`: `Q=2_990,B=4_350,O=2_390`. The continuing queue is April `1,495` + May `1,495` = `2_990`.
6. **June–August funding.** Each period has 13 covered members; base `ceil(1_600/13)=124`. Each collects `13*124=1_612`; excess `12` remains in that period's escrow. No savings are debited. June closes July 4 with `Q=4,602,B=5,962,S=1,360`; July closes August 4 with `Q=6,214,B=7,574`; August closes September 4 with `Q=7,826,B=9,186`. Each `1,612` pool refunds `124` to each of 13 members.
7. **Rolling maturity.** April's remaining `1,495` matures July 1; May's `1,495` matures August 1; June's `1,612` matures September 1. Status changes do not change `B`. Recovery count is 0, 1, 2 at those dates.
8. **Recovery and flush.** June, July and August are the three stable periods. At September 4, A15 first queues August's `1,612`; A32 then recovers. Only still-queued July and August flush: `1,612+1,612=3,224`. April–June are already available, totaling `1,495+1,495+1,612=4,602`. Total `Q=7,826,U=0,S=1,360,B=9,186`.
9. **Withdraw all.** Each of the 13 remaining members receives `115+115+124+124+124=602`; total `13*602=7,826`. Post `Q=0,B=1,360,S=1,360`. P already received `350`.
10. **Threshold boundary.** One defector among 16 is `6.25%`, below 12%; two are `12.5%`, above it. The denominator is the claim-period covered snapshot, including later defectors.

**Conservation:** additional premium inflows `1,610+1,610+3*1,612=8,056`; `F=3,520+8,056=11,576`. Refund withdrawals `350+7,826=8,176`; cumulative `O=2,040+8,176=10,216`. Final `B=1,480+8,056−8,176=1,360`. Thus `F11,576=O10,216+B1,360`, and independently `S=1,480−120=1,360`. The intermediate checkpoint after P's A19 is `B4,350=Q2,990+S1,360` (`U=0`).

### T13 — Graceful exit: current final period, no next premium

**Pre.** F16 at March 20, `FRACTURED / NONE`, stable count `1`. March is the current period and its premiums are already funded: `U_Mar=1_600,S=1_920,Q=200,B=F=3_720,O=L=0`. P is in G3 `{K,L,M,N,O,P}`. The old queue is January `100` + February `100`, both P's. There is no March claim. April Stage 1 opens March 26.

1. **Declare before the premium window.** P calls A17 on March 20. The current period, March, is final; P pays **no April premium**. The exit takes effect after March's final debits on April 4. G3 will retain K–O (five), so it is graceful. No ledger movement.
2. **Others fund April.** The 15 remaining covered members pay `ceil(1_600/15)=107` each on March 26: `U_Apr=1_605,B=F=5_325`. P is not covered for April and does not pay. At A14 April 1 there is no shortfall: the `5` rounding excess stays in April escrow for its normal refund. No savings are debited, and P's savings remain `120`.
3. **March close and exit.** A15 on April 4 creates 16 March credits of `100`. Continuing members' `1,500` is queued to June 1 (`N−3`). A17 then makes P's old queue `200` + March premium `100` + savings `120` = `420` available. `U_Apr=1_605,Q=1,920,S=1_800,B=5_325`; here `Q` is continuing members' `1,500` plus P's `420`, with no duplication of P's old `200`. The graceful exit does not reset recovery; March is stable period `2`.
4. **April close, recovery, and withdrawals.** P withdraws `420` on April 4: `Q=1,500,B=4,905,O=420`. At May 4, A15 refunds April's `1,605` to its 15 covered members: `1_605/15=107` exactly, so each receives `107`. April is stable period `3`, so A32 recovers and flushes all still-queued credits. Continuing members receive March `100` plus April `107`: `207` each, total `15*207=3,105`. All withdraw on May 4: `Q=0,B=S=1_800,O=3_525,F=5_325`.
5. **Next-period funding.** Fifteen covered members use base `ceil(1_600/15)=107`. Everyone still has savings `120`, so each required payment is exactly `107`, with no top-up. Total `15*107=1_605`; escrow receives `1,605`, savings stay `1,800`, and the `5` excess remains for the normal refund. No shortfall, savings allocation, or injection exists.
6. **Size judged at effect, not declaration.** If completed reorgs would leave P's subgroup below four at the next premium close, the exit is a quit, not an A17 declaration-time rejection. P still leaves and still pays no next premium; funds wait for final debits.

**Check:** P `420`; continuing members `3,105`; total receipts `3,525`. At May 4, after A15 moves April escrow to `Q` and before the continuing withdrawals, `B4,905=Q3,105+S1,800`. Afterward `B=S=1,800`, and `F5,325=O3,525+B1,800`. New May payments add `1,605` to both `F` and `B`, so `F6,930=O3,525+B3,405` and `B3,405=U_May1,605+S1,800`.

### T14 — CR scheduling and effectiveness, with no cancellation branch

**Pre.** F16 at March 10 09:00, `DEFAULT / NONE`, CR `1_600`, original premium `100`, target `120`; March escrow `1,600`, savings `1,920`, `B=3,520`. No March claim is whitelisted.

1. **Sign on day 16 or later.** A21 on March 10 reverts as too early. The valid signature is `2027-03-16 09:00:00`, new CR `2,400`. No transfer; one pending change. Prospective original premium `ceil(2,400/16)=150`; target `180`.
2. **No-claim effect.** With no March claim, the change applies at the upcoming Stage 1, March 26 00:00. Each member requires `150+(180−120)=210`. Sixteen payments total `3,360`; April escrow `2,400`, savings `2,880`; `B=6,880=U_Mar1,600+U_Apr2,400+S2,880`.
3. **Claim-delayed effect.** Separate signature March 20 09:00 with a March claim whitelisted. Effect is the Stage 1 at the end of the next month, `2027-04-26 00:00:00`, at least 18 days after signing. The `2,400/180` arithmetic then applies to May premiums, not April.
4. **Fracture at effect.** If two of 16 defect in March Stage 3, `2/16=12.5%` fractures the community. A pending change is not canceled on April 1. At April 26, if still fractured, it does not take effect and CR/target remain `1,600/120`; if already recovered, it takes effect. Only fracture at the effect boundary stops it. There is no A22 cancellation action.
5. **Boundaries.** A21 before day 16, after Stage 1 opens, by a nonsecretary, or while fractured reverts without moving funds. A second simultaneous pending change reverts.

**Arithmetic:** `16*210=3,360=2,400+960`; savings `1,920+960=2,880`.

### T15 — Missing secretary, role boundaries, and contention termination

**Pre.** A community was deployed with 100 founders, so CR `1,600` set original premium `ceil(1_600/100)=16` and savings target `ceil(6*16/5)=20`; departures do not raise that target. The current covered fixture has 16 members in three valid subgroups: G1 `{A,B,C,D,E,D1}` (6), G2 `{F,G,H,I,D2}` (5), G3 `{J,K,L,M,D3}` (5). Each has savings `20`. March and April escrows are each `1,600`; all 16 paid both premiums `100`, so `S=320,B=F=3,520,Q=L=O=0`. March C1 is whitelisted.

1. **Three human defections.** D1, D2 and D3 call A13 during March Stage 3, one from each subgroup. Each receives own funds `100+100+20=220`; aggregate push `660`. `U_Mar=U_Apr=1,300,S=260,B=2,860,O=660`. Each subgroup retains at least four members, so all three remain valid. `3/16=18.75%`, so the community is fractured. No savings are allocated in A13.
2. **Claim-first A15 cure; subgroup tiers before pooling.** At April 4 00:00, the March shortfall is `300`. Complete every defector subgroup tier first: D1's tier debits A–E `20` each = `100`; D2's tier debits F–I `20` each = `80`; D3's tier debits J–M `20` each = `80`. All subgroup tiers now total `260`. Only then pool the `40` defector remainder community-wide. Every remaining savings balance is zero, so the secretary residual is `40`. Thus `U_Mar=1,560,L=1,560,S=0,U_Apr=1,300,B=2,860`. The claim residual is `40`; the next-escrow residual is `300`. No shortfall-ID ordering interleaves a pooled remainder before an unfinished subgroup tier.
3. **Asymmetric emergencies and E-1.** A15 starts claim halt to April 7 00:00 (72 hours) and premium emergency to April 5 00:00 (24 hours). The secretary key is unavailable and no injection arrives. Under settled E-1, premium expiry does not terminate settlement while the claim halt is open; A31 terminates at the full claim deadline, April 7 00:00.
4. **Termination entitlements.** The claimant keeps the finalized `1,560`; the secretary residual is `40`; A20 pays it at April 7 00:00:01. April's `1,300` becomes 13 refunds of `100` to the covered nondefectors, then 13 A19 calls withdraw them. Defectors already received `660`. Post-withdrawal `B=0,O=3,520,F=3,520`. This is a real contention shortfall, not rounding.
5. **Role/key boundaries.** In a separate active fixture, missing Advocate/leader keys block A03/A02/A04 as applicable; neither secretary nor Advocate silently acquires receiving-leader authority. A27 rebinds M's key, A28 changes the Advocate, and A29 changes a subgroup leader under its signature/inactivity conditions. None moves funds or supplies A04 approval. A30 materializes time permissionlessly but cannot inject or choose governance actions.
6. **Succession.** S1 sets `[S2,S3]` with A23 on March 16 at 10:00 and requests handover to S2 at 11:00. If S2 accepts at 12:00, transfer is atomic; if S2 does not accept within 24 hours, top-ranked S2 nevertheless takes over. On March 20, listed successors S2 and S3 may sign A26 within 24 hours, once in the period. Matching nomination of S3 installs S3; mismatched nominations install top-ranked S2. An unlisted or lone signer cannot transfer authority. All role-only steps leave balances unchanged.

**Allocation check:** subgroup tiers `100+80+80=260`; pooled remainder `40` has no savings left; secretary residual `40`; `1,300+260=1,560`. Receipts: `660+1,560+1,300=3,520`.

### T16 — Termination after a paid claim: human contention shortfall

**Pre.** Same 100-founder/16-covered fixture as T15, so savings target remains `20` while current base premium is `100`. April's claim was already paid in full, `1,600` (historical outflow, no clawback). At July 1, June and July escrows are each `1,600`; all 16 current members have savings `20`; June C2 is whitelisted. `B=3,520,F=5,120,O=1,600,Q=L=0`.

1. **Three defections.** D1,D2,D3 each push `220` during June Stage 3. `U_Jun=U_Jul=1,300,S=260,B=2,860,O=2,260`. All three subgroups retain at least four members; `3/16=18.75%` fractures the community.
2. **A15 cure.** July 4 00:00 allocates June's `300` shortfall exactly as corrected T15: subgroup tiers G1 `100`, G2 `80`, G3 `80`; then the pooled `40` remainder has no savings left, leaving secretary residual `40`. `U_Jun=1,560,L=1,560,S=0,U_Jul=1,300,B=2,860`. Next escrow is `300` short. Claim halt ends July 7; premium emergency ends July 5.
3. **No injection; E-1 wait.** Nobody injects. Settled E-1 waits for the full claim halt; A31 terminates July 7 00:00. The prior paid claim is untouched.
4. **Exact terminal receipts.** A20 pays the current claimant's finalized `1,560` at July 7 00:00:01; 13 covered nondefectors then withdraw July-pool refunds of `100` each = `1,300`; defectors already received `660`. Including the historical claim, final `O=1,600+660+1,560+1,300=5,120`, `B=0,F=5,120`.
5. **No forbidden trigger.** Neither the `20` claim residual nor the `300` next-escrow residual is a rounding residue: both follow three actual defections. There is no manual collapse, restart, or clawback.

**Conservation:** before termination `B2,860=L1,560+U_Jul1,300`. External receipts after that checkpoint are claimant `1,560` + refunds `1,300` = `2,860`; defector `660` was already paid before the checkpoint. Including the historical claim gives `F5,120=O5,120+B0`.

### T17 — Exact calendar, DST, leap-day, and catch-up boundaries

These checks are balance-independent unless a stated refund/termination rule applies. Stage 3 is three local calendar days; emergency durations are elapsed hours from the actual close.

| Case | Half-open local window | Elapsed time | Expected result |
|---|---|---:|---|
| March 2027 Stage 1 | `[2027-02-26 00:00:00 CST, 2027-03-01 00:00:00 CST)` | 72 h | A06 at Feb 28 23:59:59 accepted; at Mar 1 00:00 late |
| Leap February 2028 Stage 1 | `[2028-02-27 00:00:00 CST, 2028-03-01 00:00:00 CST)` | 72 h | Last three days Feb 27,28,29 |
| October/November 2026 Stage 1 | `[2026-10-29 00:00:00 CDT, 2026-11-01 00:00:00 CDT)` | 72 h | DST change is outside this window |
| November 2026 Stage 3 | `[2026-11-01 00:00:00 CDT, 2026-11-04 00:00:00 CST)` | **73 h** | Three local days, not 72 elapsed hours |
| Claim halt | Starts `2026-11-04 00:00:00 CST` | 72 h | Deadline `2026-11-07 00:00:00 CST` |
| Premium emergency from Stage 1 | Starts `2027-03-01 00:00:00 CST` | 24 h | Deadline `2027-03-02 00:00:00 CST` |
| Premium emergency from Stage 3 | Starts `2027-04-04 00:00:00 CDT` | 24 h | Deadline `2027-04-05 00:00:00 CDT` |

1. **UTC cross-check.** November 1 00:00 CDT is 05:00 UTC; November 4 00:00 CST is 06:00 UTC, 73 hours later. A13 at the latter instant is late; November 3 23:59:59 CST is inside Stage 3.
2. **No privileged time caller.** If nobody materializes March 1 close until March 5, any caller's A30 preserves the original March 1 effective timestamps; it does not rewrite history.
3. **Same-instant ordering.** Expiry/termination precedes month handoff, Stage 1 close, Stage 2 boundaries, Stage 3 close, emergency expiry, day 4, N−3 maturity, CR effect, recovery, and handover. An unmet emergency terminates before a same-instant CR effect or recovery can unlock actions.
4. **Normal refund boundary.** Outside fracture, March no-claim credits become available April 4 00:00 CDT; one second earlier is unavailable. In fracture, N−3 maturity controls instead.
5. **DST premium boundary.** A 24-hour premium emergency beginning November 1 00:30 CDT expires November 1 23:30 CST. An injection at that instant is late; there is no separate PTD cure boundary.
6. **E-1 settled interaction.** A Stage 3 close at April 4 00:00 opens claim halt to April 7 and premium emergency to April 5. If premium expiry occurs first, termination settlement waits for the full claim halt; a timely claim injection can still preserve the promise before April 7.

### T18 — Secretary defects during Stage 3; top successor takes over

**Pre.** F16 at April 1 12:00. Secretary S is member A in G1 `{A,B,C,D,E}`. March and April escrows are each `1,600`; all savings `120`, `S=1,920`; `B=F=5,120,Q=L=O=0`. March C1 is whitelisted. Ranked successors are `[S2,S3]`.

1. **Defect and automatic succession in one transaction.** A calls A13 for C1. A receives March premium `100` + April premium `100` + savings `120` = `320` immediately. In the same transaction, A's secretary exit takes effect and top-ranked S2 becomes secretary, regardless of overlay. `U_Mar=U_Apr=1,500,S=1,800,B=4,800,O=320`. No savings allocation occurs in A13. `1/16=6.25%`, so no fracture.
2. **Role checks.** S2 alone may now whitelist claims, sign CR changes, or inject in an emergency. A cannot perform secretary actions. The succession is structural and is not blocked by a freeze/halt. There is no secretary vacancy requiring a later vote. The same automatic top-successor rule applies when a secretary's quit, graceful exit, removal, or fracture exit takes effect; defection in this trace is one instance, not a special case.
3. **Claim-first close cure.** A15 on April 4 debits remaining G1 members B,C,D,E `25` each for March: `S=1,700,U_Mar=1,600`. It then debits the same four `25` each for April, because they remain covered next period: `S=1,600,U_Apr=1,600,B=4,800`.
4. **Payout.** A15 reserves and pays March `1,600`: `B=3,200,U_Apr=1,600,S=1,600,O=1,920,L=0`. B–E each have savings `70`; the other 11 members have `120`; sum `4*70+11*120=1,600`.
5. **No-claim close.** At May 4, April's `1,600` becomes 16 credits of `100`: `U=0,Q=1,600,B=3,200`. Withdrawals leave `B=S=1,600,O=3,520,F=5,120`.
6. **Settled E-3 check.** If A's departure instead left G1 with only three members and only two other valid subgroups, A13 would still install S2 immediately, but A15's finalize-close three-subgroup check would record structural termination; following E-1, the claim keeps its full 72-hour halt and settlement waits for that window to resolve. The claimant keeps finalized funds and all other funds are handled as quits. In the main fixture G1 retains four and all three subgroups remain valid, so this branch does not fire.

**Conservation:** `F5,120=O3,520+B1,600`; immediately before payout `B4,800=U_Mar1,600+U_Apr1,600+S1,600`. Automatic succession changes no bucket by itself.

### T19 — Prior-period incident, current-period funding, versioned amendment freeze

**Pre.** A 70-member community has completed April coverage. A claimant admitted March 1 reports a March 20 incident. No claimant has an active April claim.

1. April 2, claimant calls A10 with `incidentPeriodId=March`, `incidentAt=March20`, current funding period April, evidence v1 and filing hash f1. `ClaimFiled` and `ClaimFundingPeriodAssigned(April)` are emitted. Coverage/uniqueness use April.
2. Claimant calls `amendClaim(expected=1,v2,e2,f2)`, then `amendClaim(expected=2,v3,e3,f3)`. `ClaimAmended` records v2 and v3; v1/e1/f1 remain unchanged and retrievable.
3. Secretary attempts to whitelist v2. The call reverts `StaleClaimVersion`; no state changes.
4. Secretary calls A11 with v3/e3/f3 and review hashes. `ClaimVersionFrozen` and `ClaimWhitelisted` bind v3. A later amendment reverts `ClaimAmendmentNotAllowed`.
5. If whitelisting is more than 36 days after the declared incident, S09 displays the charter warning. The contract does not reject on that age.
6. Stage 3 finalization, defection, fracture and payout use April, not March. No double funding or duplicate claimant allocation is created.

**Assertions.** Original v1 fields unchanged; revision count 3; funding period April; frozen v3/e3/f3; post-whitelist amendment rejected; accounting unchanged by filing/amendment/whitelist.

## 4. Canonical interaction coverage

| Action | Trace(s) | Result |
|---|---|---|
| A01 initialize | T01 | Three valid subgroups/CR/two successors required; 8 founders rejected |
| A02 createSubgroup | T06 | Empty G5; existing members regroup during fracture or default |
| A03 invite/admit | T06 negative | Not used for existing H,I,J,K |
| A04 leader approve assignment | T06 | Receiving-leader signature mandatory |
| A05 member accept/reject | T06 | Acceptance completes future-period reorg |
| A06 payPremium | T01,T02,T04,T07,T08,T09,T13 | Ceiling premiums, exact top-ups, under/overpayment |
| A07 authorizeAutopay | — | Removed; browser reminder/prefill only; member-signed A06 |
| A08 recordJoiningPledge | T01,T03 | Irrevocable admission pledge; never an A15 precondition |
| A09 revokeAutoFinalize | — | Removed; silence always finalizes |
| A10 fileClaimCommitment | T03,T11 | Evidence commitment; no transfer |
| A11 whitelistClaim | T03,T11,T18 | Secretary only; successor may act after succession |
| A12 finalizeClaim | T03,T11 | Explicit reserve; one contribution not duplicated |
| A13 defect | T04,T05,T08,T09,T11,T12,T15,T16,T18 | Immediate all-funds push; no savings allocation |
| A14 closePremiumWindow | T01,T06,T07,T13 | Next escrow only; subgroup check; 24-hour emergency |
| A15 closeStage3 | T02,T03,T05,T08,T10,T11,T12,T18 | Silence finalizes; claim-first cure; second subgroup check |
| A16 injectShortfall | T05 fork,T09,T15,T16 | Exact residual in emergency; claim first |
| A17 declareGracefulExit | T13 | Current final period; size judged at effect |
| A18 quit | T06,T07,T12 | No mid-period allocation; funds after final debits |
| A19 withdrawRefund | T02,T07,T08,T10,T12,T13,T15,T16,T18 | External transfer; replay rejected |
| A20 claimPayout | T03,T08,T09,T10,T11,T18 | Exact finalized entitlement; funded A15 may pay atomically |
| A21 scheduleCRChange | T14 | Day 16 until Stage 1; no-claim or claim-delayed effect |
| A22 cancelCRChange | — | Removed; only fracture at effect stops a change |
| A23 setSecretarySuccessors | T15,T18 | At least two ranked successors |
| A24 requestSecretaryHandover | T15 | One-sided after 24 hours |
| A25 acceptSecretaryRole | T15 | Smooth atomic handover |
| A26 emergencySecretaryHandoff | T15 | Listed successors, days 16–26, within 24 hours, once |
| A27 replaceMemberKey | T15 | Balances unchanged |
| A28 setAdvocate | T15 | Role change only |
| A29 setSubgroupLeader | T06,T15 | Cannot bypass A04 |
| A30 syncTime | T01,T14,T15,T17 | Permissionless materialization, no business decision |
| A31 terminate | T10,T15,T16 | Exactly unmet emergency or fewer than three subgroups |
| A32 recoverFracture | T12 | Third stable period; flush only still-queued credits |

## 5. Arithmetic validation and audit checkpoints

These are documentary integer checks, not deployed-contract results.

| Check | Independent calculation | Result |
|---|---|---|
| F16 initialization | `16*110=1,760`; `1,600+1,920=3,520` | Pass |
| T04 ceiling/cure | `15*107=1,605`; `4*25=100`; `F5,125=O1,820+B3,305` | Pass |
| T05 dual cure | `2*(4*25)=200`; push `320`; `B4,800=1,600+1,600+1,600` | Pass |
| T06 below-four | 18 initial payers fund `18*106=1,908`; release `318`; cure `5*28+10*27=410`; `B4,308=2,000+318+1,990` | Pass |
| T07 quit | `15*107=1,605`; quit savings `120`; `B5,130=1,605+1,605+1,800+120`; after D's A19 `F5,130=O120+B5,010` | Pass |
| T08 pushes/cures | `3*320=960`; claim `3*100=300`; next `8*38+8*37=600`; savings `1,380` | Pass |
| T08 receipts | `960+300+2,200+2,200=5,660`; `F7,040=O5,660+B1,380` | Pass |
| T09 exhaustion | `5+2+1=8`; residual `92`; `F3,420=O1,820+B1,600` | Pass |
| T09 ceiling | original `63`, target `76`, first `70`, second `69`; escrow `1,008`, excess `7` | Pass |
| E-4 original-premium basis | `ceil(11*100/10)=110`; even with current base `100` and original `16`, newcomer savings is `ceil(11*16/10)=18`, not `110` | Pass |
| T10 termination | `220+1,508+1,600=3,328`; final `B=0` | Pass |
| T11 split/silence | `800+800=1,600`; underfunded `750+750=1,500`; all silent members finalize | Pass |
| T12 queue/conservation | available `4,602` + flushed `3,224=7,826`; `F11,576=O10,216+B1,360` | Pass |
| T13 exit/recovery | `15*107=1,605`; P `420`; continuing receipts `15*(100+107)=3,105`; `F5,325=O3,525+B1,800`; May payments `1,605`, no top-up | Pass |
| T14 CR | `16*210=3,360=2,400+960`; savings `2,880` | Pass |
| T15/T16 contention | savings cure `100+100+60=260`; claim `1,560`; residual `40`; next residual `300`; both end `B=0` | Pass |
| T18 succession | push `320`; cures `2*(4*25)=200`; `F5,120=O3,520+B1,600` | Pass |
| DST | Nov 1 05:00 UTC to Nov 4 06:00 UTC = 73 h; 24 h from Nov 1 00:30 CDT ends 23:30 CST | Pass |

### 5.1 Reproducible integer checks

```python
def ceil_div(a, b):
    return -(-a // b)

def allocate(shortfall, ids, balances):
    debits = {i: 0 for i in ids}
    while shortfall and any(balances[i] > debits[i] for i in ids):
        active = [i for i in ids if balances[i] > debits[i]]
        q, r = divmod(shortfall, len(active))
        before = shortfall
        for n, i in enumerate(active):
            d = min(q + (n < r), balances[i] - debits[i])
            debits[i] += d
            shortfall -= d
        if shortfall == before:
            break
    return debits, shortfall

assert ceil_div(1600, 16) == 100 and ceil_div(6 * 100, 5) == 120
assert ceil_div(11 * 100, 10) == 110 and 100 + (120 - 110) == 110
assert ceil_div(11 * 16, 10) == 18  # E-4 uses originalPremium, not current basePremium=100
assert 16 * 110 * 2 == 3520
assert 15 * 107 == 1605 and 4 * 132 + 11 * 107 == 1705
assert 5125 == 1820 + 3305 and 3305 == 1605 + 1700
assert 2 * (4 * 25) == 200 and 4800 == 1600 + 1600 + 1600
# T06 authoritative F20 fixture
assert 18 * 106 == 1908 and 3 * 106 == 318
assert 5 * 28 + 10 * 27 == 410
assert 5 * 92 + 10 * 93 + 5 * 120 == 1990
assert 4308 == 2000 + 318 + 1990
ids06 = list("ABCDE") + list("KLMNOPQRST")
d06, r06 = allocate(410, ids06, {i: 120 for i in ids06})
assert r06 == 0 and [d06[i] for i in ids06] == [28] * 5 + [27] * 10
# T07: one departed member leaves 15 covered payers at the ceiling
assert ceil_div(1600, 15) == 107 and 15 * 107 == 1605
assert 3525 == 1605 + 1920
assert 5125 == 1605 + 1600 + 1920
assert 5130 == 1605 + 1605 + 1920
assert 5130 == 1605 + 1605 + 1800 + 120
assert 5010 == 1605 + 1605 + 1800 and 5130 == 120 + 5010
assert 5010 == 1605 + 1605 + 1800 and 5130 == 1725 + 3405
# T08
assert 3 * 320 == 960 and 3 * 100 == 300
assert 8 * 38 + 8 * 37 == 600
assert 3 * 20 + 8 * 82 + 8 * 83 == 1380
assert 7040 == 5660 + 1380
assert 6080 == 2200 + 1600 + 1980 + 300
assert 6080 == 2200 + 2200 + 1380 + 300
assert 960 + 300 + 2200 + 2200 == 5660
pids = ["P1", "P2", "P3"]
dp, rp = allocate(300, pids, {i: 120 for i in pids})
assert rp == 0 and list(dp.values()) == [100, 100, 100]
vids = [f"V{i:02d}" for i in range(1, 17)]
dv, rv = allocate(600, vids, {i: 120 for i in vids})
assert rv == 0 and list(dv.values()) == [38] * 8 + [37] * 8
# T09/T10
assert 5 + 2 + 1 == 8 and 100 - 8 == 92
subids = list("ABCDE")
dsub, rsub = allocate(100, subids, dict(zip(subids, [5, 0, 2, 0, 0])))
assert (dsub["A"], dsub["C"], rsub) == (5, 2, 93)
dcom, rcom = allocate(93, ["G"], {"G": 1})
assert dcom["G"] == 1 and rcom == 92
assert 3420 == 1820 + 1600
assert ceil_div(1001, 16) == 63 and ceil_div(6 * 63, 5) == 76
assert ceil_div(11 * 63, 10) == 70 and 63 + (76 - 70) == 69
assert 16 * 63 == 1008 and 16 * 76 == 1216 and 1008 + 1216 == 2224
assert 3328 == 220 + 1508 + 1600
# T11/T12
assert 334 + 334 + 333 == 1001 and 800 + 800 == 1600
assert 14 * 115 == 1610 and 13 * 124 == 1612
assert 1495 + 1495 + 1612 + 3224 == 7826 and 13 * 602 == 7826
assert 3520 + 1610 + 1610 + 3 * 1612 == 11576
assert 2040 + 350 + 7826 == 10216 and 11576 == 10216 + 1360
assert 1480 - 120 == 1360 and 4350 == 1495 + 1495 + 1360
# T13/T14/T15/T16/T18
assert 200 + 100 + 120 == 420 and 15 * 107 == 1605
assert 3720 == 1600 + 1920 + 200 and 5325 == 3720 + 1605
assert 5325 == 1605 + 1920 + 1800
assert 4905 == 1605 + 1500 + 1800 and 5325 == 420 + 4905
assert 15 * 107 == 1605 and 3105 == 1500 + 1605
assert 4905 == 3105 + 1800
assert 420 + 3105 == 3525 and 5325 == 3525 + 1800
assert 16 * 210 == 3360 and 1920 + 960 == 2880
# T15/T16: low fixed target plus real defections
assert 3 * 220 == 660
assert 3520 - 660 == 2860 and 1300 + 1300 + 260 == 2860
assert 5 * 20 == 100 and 4 * 20 + 4 * 5 == 100 and 4 * 15 == 60
assert 100 + 100 + 60 == 260 and 300 - 260 == 40
bal = {i: 20 for i in list("ABCDEFGHIJKLM") + ["D1", "D2", "D3"]}
d1, r1 = allocate(100, list("ABCDE"), bal)
d2, r2 = allocate(100, list("FGHI"), bal)
dcom, rcom = allocate(r2, list("JKLM"), bal)
for i in list("JKLM"):
    bal[i] -= dcom[i]
d3, r3 = allocate(100, list("JKLM"), bal)
assert r1 == 0 and r2 == 20 and rcom == 0 and r3 == 40
assert sum(d1.values()) + sum(d2.values()) + sum(dcom.values()) + sum(d3.values()) == 260
assert 1300 + 260 == 1560 and 1560 + 1300 == 2860
assert 660 + 1560 + 1300 == 3520
assert 1600 + 660 + 1560 + 1300 == 5120
assert 320 + 1600 + 1600 == 3520 and 5120 == 3520 + 1600
assert 1800 + 1605 == 3405 and 3405 == 1605 + 1800
assert 5325 + 1605 == 6930 and 6930 == 3525 + 3405
assert 15 * 207 == 3105 and 420 + 3105 == 3525
```

### 5.2 Documentation versus execution status

- **Performed:** source inspection, exact reconciliation, and documentary Python integer assertions for principal allocations and conservation.
- **Not performed:** Solidity deployment, EVM integration/signature/token-failure tests, or a production verifier run.
- **Settled by owner Reply:** E-1 full claim-wait interaction, E-2 paid-invalid release without N−3 queue, E-3 finalize-close three-subgroup check following E-1, E-4 newcomer `1.1×` savings-only amount.
- **Settled:** D-01 covered-member denominator, D-02 one CR split among unique claimants, D-03 continuous three-subgroup minimum.

## 6. Final expected-outcome summary

1. Premiums round up; excess remains in escrow and is refunded with it. No trace terminates over rounding.
2. Silence finalizes every covered nondefector at Stage 3 close. A08 is not a precondition; A07/A09/A22 and the PTD cure do not exist.
3. A13 pays every defector all own funds immediately but allocates no savings. A15 performs the claim-first, no-race allocation once at close.
4. T08's D1,D2,D3 each receive `320`. Newly paid-invalid P1–P3 are excluded from April's cure but each pays `100` toward March's old-subgroup claim liability. Their `300` held premium becomes available after the contentious period, under settled E-2, without an N−3 queue entry. Final savings are `1,380`.
5. T06 uses four subgroups so the below-four fork leaves three valid subgroups. The exact fixture is F20/CR `2,000`: 18 initial payers fund `1,908`, released paid-invalid premiums are `318`, and the 15-member covered-community cure is `5*28+10*27=410`.
6. T07's 15 covered payers each pay `107` (`1_605` total, `5` excess); D receives only savings on a second-miss quit because D had no March premium. T13's graceful exiter pays no next premium; the remaining 15 each pay `107`, with no savings debit or shortfall. March is P's final covered period, and subgroup size is judged when the exit takes effect.
7. T15/T16 terminate on real three-defection shortfalls: savings cure `260`, finalized claim `1,560`, claim residual `40`, next-escrow residual `300`; E-1 waits for the full claim window, and prior paid claims remain final.
8. T17 retains the 73-hour November Stage 3 and elapsed 72/24-hour emergency clocks, with no PTD fixture rows.
9. T18's secretary defect automatically installs the top-ranked successor in the same transaction; role succession changes no balance.
10. Every listed checkpoint satisfies `B=U+S+Q+L` (`X=0`) and `F=O+B`; E/RD treatments are settled by the owner Reply; E-3 follows E-1.
