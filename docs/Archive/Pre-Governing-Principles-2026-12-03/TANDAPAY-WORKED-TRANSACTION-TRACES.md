# TandaPay Worked Transaction Traces

**Status:** fully calculated reference traces under the supplied shared policy; three owner-open branches are explicitly stopped. No contract implementation or production test execution is claimed.  
**Companions:** [Complete specification](TANDAPAY-COMPLETE-SPECIFICATION.md) · [Transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md) · [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md) · [Decisions and coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md) · [TP-P0.3 architecture](TP-P0.3-ARCHITECTURE.md).  
**Authority:** `TandaPay-Architecture-Answers-StepFun.md` [OD] §1–§12, the subsequent pay-then-defect correction in `../HANDOFF.md` §7, and the shared integer policy supplied for this deliverable. Where the older complete specification says OPEN, this document uses the supplied policy as a deterministic **implementation baseline**, not as a claim of owner approval. The older R1 architecture and TP-P0.2 are not governing.

## 1. How to read and replay these traces

All money is an integer number of **ERC-20 minor units**, with 6 decimals. `100` means `0.000100` tokens; `2_200` means `0.002200` tokens. A `$2,200` illustration is represented as `2_200` minor units so every calculation remains integral. Dates and times are exact `America/Chicago` local times; every window is half-open `[start,end)`. A call exactly at `end` is late.

Each numbered step gives **pre-state; caller/time; action; ledger and transfers; post-state; events; UI**. `F-Axx` and `Rxx` refer to the companion UI/matrix IDs. Events are canonical logical events; a contract emits them when a transaction materializes the transition. No contract originates an EVM transaction by itself. `A30 syncTime` or the next valid state-changing call materializes due effects; reads show due-but-unmaterialized effects separately.

### 1.1 Accounting notation and conservation

- `B` = actual configured-token balance held by the TandaPay contract.
- `U` = sum of **unallocated** escrow balances. A reported escrow excludes amounts already moved to refund credit or claim reserve.
- `S` = sum of member savings.
- `Q` = sum of refund credits, whether `HELD`, `QUEUED`, `AVAILABLE`, or paid-but-not-yet-withdrawn. Status does not duplicate the asset.
- `L` = reserved claim liabilities. Reserving is internal: `U -= amount; L += amount`. Payout is external: `L -= amount; B -= amount`.
- `F` = cumulative external token inflows; `O` = cumulative external token outflows.

Every checkpoint satisfies both:

```text
B = U + S + Q + L
F = O + B
```

Secretary injection increases `F` and `B`; it is an asset inflow, **not** an extra RHS asset or a member debt. Savings debits and escrow-to-refund/reserve moves are internal and leave `B` and `F` unchanged. A refund is never counted in both `U` and `Q`. Defector push refunds increase `O` and reduce `B` in the same transaction. A19 withdrawal reduces `Q` and `B`, and increases `O`.

### 1.2 Shared formulas

```text
originalPremium = floor(CR / membersAtCRSet)
savingsTarget   = floor(6 * originalPremium / 5)
basePremium     = floor(CR / currentValidN)
required        = basePremium + max(0, savingsTarget - memberSavings)
firstInitPay    = floor(11 * basePremium / 10)       # all savings; no coverage
secondPay       = basePremium + (savingsTarget - firstInitPay)
claimAward(i)   = floor(CR / claimants) + 1 if claimant i is in the lowest-ID residue set
```

The savings target is fixed when CR is set; departures do not raise it. Floor residue in aggregate premium funding is a real shortfall, not waived coverage. Underpayment is refunded in full and leaves the member unpaid. Overpayment applies the exact requirement and credits the excess.

**Equal savings allocation (supplied implementation baseline).** For a shortfall, consider eligible positive-balance members in ascending member ID. In each round debit `min(balance, floor(remaining/n) + 1)` to the lowest `remaining mod n` IDs and the floor share to the others. Remove drained members and repeat until the shortfall is funded or no savings remain. Any final residual, including indivisible-unit residue after balances cap a round, belongs to the secretary and must be injected before the applicable deadline. This resolves the old insufficient-equal-share gap as an implementation choice; it is not represented as an owner quotation.

**Cause order.** Defector: remaining old-subgroup savings first (including paid-invalid members' held savings for the old subgroup's Stage 3 defector debit), then all eligible valid-community savings, then secretary. Unpaid-invalid and paid-invalid next-escrow burdens: eligible valid-community savings only, then secretary; paid-invalid members are excluded from that next-escrow allocation. When simultaneous shortfalls exist, these traces state the exact order used. The companion matrix's current-premium-before-claim priority is an implementation choice, not owner ranking.

**Refunds.** Normal credits become available on day 4. Fracture credits mature by source period `N-3`; maturity changes status, not `B`. Exit/recovery flushes all of that member's queued credits to `AVAILABLE`. A19 performs the transfer. Defectors are the same-transaction push exception. Paid-invalid credits are held until the contentious period ends and savings debits are finalized.

### 1.3 Explicit owner-open stops

| ID | Unresolved point | Trace treatment |
|---|---|---|
| **D-01** | Denominator for `>=12%` fracture | No guessed denominator. T12 uses `2/16 = 12.5%`, above the threshold under start-of-Stage-3, CR-set, or valid-snapshot denominators. Boundary cases are shown only as conditional outcomes. |
| **D-02** | More than one whitelisted **claim** in a period: one total CR split across all claimants versus a full-CR entitlement per claim | T11 reaches the funding fork and **STOPs**. It does not silently adopt the companion matrix's one-CR-per-period implementation choice. |
| **D-03** | Founder-only initialization minimum community size | T01 uses 16 founders, above every candidate minimum in the record. An 8-founder attempt stops at D-03 rather than asserting acceptance or rejection. |

### 1.4 Baseline gap disposition

The one-register disposition of original `O-01`–`O-40` is maintained in [Decisions and coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md) §5. For these traces, the non-owner-open items are treated as **delegated implementation choices** (integer rounding, water-fill, automatic debits, authorization encoding, automatic-time materialization, refund/termination ordering, role/key succession, and similar observable details) or **excluded features** (manual collapse, Emergency Defense Fund, zero-valid automatic termination, 50% loss termination, federation, arbitrary rescue/migration, and partial active-cycle claim payout). No such choice is described as owner approval. Pay-then-defect is settled, not an open item. D-01, D-02, and D-03 remain the only owner-open stops used here.

## 2. Fixtures and trace index

**F16:** 16 founders; subgroups `G1={A,B,C,D,E}` (5), `G2={F,G,H,I,J}` (5), `G3={K,L,M,N,O,P}` (6); CR `1_600`; original premium `100`; savings target `120`. Unless a trace says otherwise, all start with full savings `120` and no refund credits. **F22:** 22 members; `G1={D1,D2,D3,P1,P2,P3}` (6), `G2={V01..V04}` (4), `G3={V05..V08}` (4), `G4={V09..V12}` (4), `G5={V13..V16}` (4); CR `2_200`; original premium `100`; target `120`. IDs sort lexicographically for residue assignment.

| Trace | Required scenario | Principal interactions | Outcome |
|---|---|---|---|
| T01 | Initialization, first two payments, invalid payment, minimum-size stop | A01–A08, A14, A30 | Exact `1_600` escrow and `1_920` savings |
| T02 | Ordinary no-claim cycle and refund | A06, A15, A19 | Day-4 credits and withdrawal |
| T03 | Explicit and automatic claim finalization | A08, A10–A12, A15; A20 replay | A15 atomically pays full `1_600` once |
| T04 | Defection before next premium | A13–A16 | Immediate `220` push; `100` subgroup cure |
| T05 | Pay-then-defect, two shortfalls, 24-hour cure | A13, A16, A20 | Two `100` cures; deadline boundary |
| T06 | Subgroup below four; reorganization success/failure | A02, A04, A05, A14, A18, A29 | Existing-member regroup requests; paid-invalid credits; leader approval required |
| T07 | Unpaid-invalid grace, return, second miss, fracture variant | A06, A14, A18, A19 | Return at `106`; quit credit `120` withdrawn |
| T08 | 22-member `$2,200` example, every ledger and settlement | A06, A13–A15, A19, A20 | Subgroup-first April cure; full reconciliation |
| T09 | Unequal/zero savings, exhaustion, injection, indivisible units | A06, A13–A16, A20 | `92` secretary cure; no negative savings |
| T10 | Missed claim cure; termination entitlements | A15, A31, A19, A20 | `1_508` claimant entitlement; non-claim refunds |
| T11 | Multiple claims/responses and D-02 stop | A10–A15 | Funding alternatives; undetermined settlement |
| T12 | Long fracture, N−3 maturity, reset, recovery flush | A13–A15, A18, A30, A32 | Exact rolling and flushed credits |
| T13 | Graceful exit, subgroup and queue consequences | A17, A19 | Final coverage; `420` exit credit |
| T14 | CR scheduling, effectiveness, cancellation, fracture | A21, A22, A30 | `2_400` effective or old CR preserved |
| T15 | Missing roles, inactivity boundaries, role/key actions | A14, A23–A31 | Residual `10`; exact terminal refunds `1_595` |
| T16 | Termination settlement after a paid claim | A14, A31, A19 | Residual `10`; exact terminal refunds `3_195` |
| T17 | Calendar/DST/leap-day and catch-up boundaries | A14, A15, A30 | Exact local and elapsed-time boundaries |

## 3. Worked traces

### T01 — Initialization and the first two payments

**Setup.** F16, `UNINITIALIZED / NONE`, `B=0`. CR is set to `1_600` with 16 founders: `originalPremium=floor(1_600/16)=100`, `savingsTarget=floor(6*100/5)=120`, `firstInitPay=floor(11*100/10)=110`, second payment `100+(120-110)=110`.

1. **Initialize.** Pre: no charter, roles, periods, or balances. Caller: founder/deployer agent; `2027-02-01 10:00:00`; A01 with F16 roster, CR `1_600`, token, `America/Chicago`, secretary, Advocate, leaders. Ledger: no transfer; `B=0`, all buckets `0`; state `INITIALIZED / NONE`. Post: CR-set membership `16`; initialization period has no coverage. Events: `E-A01 CommunityInitialized`. UI F-A01: wizard shows “Savings-only first payment: 110”; roster is not yet covered.
2. **Reject an underpaid initialization attempt.** Pre: A has savings `0`, required first payment `110`. Caller: A; `2027-02-05 10:00:00`; A06 amount `109`. Ledger: pull `109`, credit A refund `109`; no savings, no paid mark. `B=109=Q109`. Post: A still unpaid for initialization; retry remains possible. Events: `E-A06 PaymentRejected(109)`. UI: red “109 refunded as credit; 110 required”; no coverage badge. A19 may withdraw `109` (`B=0,Q=0,O=109`), or wallet credit may fund the retry.
3. **First savings-only payments.** Pre: each member savings `0`. Callers: each founder, separately, `2027-02-10 09:00:00` through `16:00:00`; each A06 pays `110`. Ledger per member `S+=110`; aggregate `F=1_760,B=1_760,S=1_760,U=Q=L=0`. Post: all 16 paid the initialization period, but that period has no coverage. Events: 16 `E-A06 PremiumPaid(firstInit=true)`. UI: “110 savings; coverage begins after second payment.”
4. **Authorize automation.** Pre: no mandates. Callers: all members; `2027-02-20 12:00:00`; A07 authorizes period-specific autopay cap `110`; A08 authorizes auto-finalize for March's frozen whitelist commitment. Ledger: none; `B=1_760`. Post: authorizations stored; no payment or claim outcome yet. Events: `E-A07`, `E-A08`. UI F-A07/F-A08: cap, period, revocation, and offline behavior shown.
5. **Second payments.** Pre: all savings `110`, quote `110`. Callers: all members/autopay executor; `2027-02-26 09:00:00`; A06 pays `110` each. Per member: `100` to March Next escrow, `10` savings top-up. Aggregate `F=3_520,B=3_520,U_Mar=1_600,S=1_920,Q=L=0`. Post: 16 paid; subgroup paid counts `5,5,6`, all valid; March coverage active. Events: 16 `E-A06 PremiumPaid(base=100,topUp=10)`. UI: “Paid 110; savings 120; March covered.”
6. **Close Stage 1.** Pre: March escrow exactly `1_600`; `2027-03-01 00:00:00`; permissionless A14 (or lazy A30). Ledger: no movement; `B=3_520=U1_600+S1_920`. Post: `DEFAULT / NONE`; no shortfall. Events: `E-A14 PremiumWindowClosed(validN=16)`. UI: freeze banner absent; next deadline is whitelist close March 16.
7. **Authorization and D-03 boundary stop.** A nonfounder A01 reverts `WRONG_ROLE` with no state change; founder-only authorization is not open. Separate fork: a founder calls A01 with only 8 members in two groups of four. Preconditions other than size pass. **STOP — D-03:** the record does not confirm the founder-only minimum. Neither acceptance nor rejection is asserted; no balances or events are specified beyond the point of decision.

**Arithmetic:** `16*110=1_760`; second payments add `16*110=1_760`; `16*100=1_600`; `16*120=1_920`; `1_600+1_920=3_520`.


### T02 — Ordinary no-claim cycle and day-4 refund

**Pre.** Continuation of T01 at `2027-04-01 00:00:00`: March LastMonth escrow `U=1_600`, member savings `S=1_920`, `B=3_520`, `Q=L=0`; no whitelisted March claim.

1. **Stage 3 close.** Caller: permissionless A15 at `2027-04-04 00:00:00`. Ledger: create 16 normal refund credits of `100`; `U=0,Q=1_600,S=1_920,B=3_520`. No external transfer. Post: credits `AVAILABLE`; no claim liability. Events: `E-A15 Stage3Closed(noClaim)`, 16 `RefundQueued/Released(day4)`. UI F-A15/F-A19: each member sees `100.000000` available, not “paid.”
2. **Withdraw A's refund.** Pre: A credit `100`; caller A, `2027-04-04 09:00:00`; A19 `[refundA],expectedTotal=100`. Ledger: `Q-=100,B-=100,O+=100`; post `B=3_420,Q=1_500,S=1_920`. Events: `E-A19 RefundWithdrawn(100)`. UI: receipt and remaining credits.
3. **Withdraw all remaining credits.** Callers B–P, `2027-04-04 09:05:00`–`09:20:00`; 15 A19 calls. Ledger: `Q=0,B=1_920,O=1_600,F=3_520`. Post: all premiums refunded; savings remain individually owned. Events: 15 `E-A19`. UI: refund screen empty; savings still `120` each.
4. **Replay/failure checks.** A second A19 for A's paid refund reverts `ZERO_REFUND`; no balance changes. An A19 at `2027-04-03 23:59:59` would have reverted unavailable because credits were not yet available. Signer rejection before submission changes nothing.

**Conservation:** `F3_520=O1_600+B1_920`; no refund exists in both escrow and credit.

### T03 — Explicit finalization, inaction auto-finalization, full payout

**Pre.** F16 after a funded April cycle: at `2027-05-01 00:00:00`, April LastMonth escrow `U=1_600`, `S=1_920`, `B=3_520`, `Q=L=0`; CR `1_600`; all 16 covered. A's incident occurred `2027-04-10`.

1. **File and whitelist.** Pre: covered claimant A, no claim. Caller A `2027-04-12 10:00:00`; A10 commits `claimC1`, evidence hash/version, incident period April, claimant set `{A}`. No ledger movement. Caller secretary `2027-04-15 11:00:00`; A11 verifies commitment and whitelists C1 in the half-open April 1–16 window. Post: one whitelisted claimant; single-claim award `floor(1_600/1)=1_600`. Events: `E-A10 ClaimFiled`, `E-A11 ClaimWhitelisted`. UI F-A10/F-A11: evidence immutable; no “claim approved by vote” language.
2. **Explicit finalize.** Pre: Stage 3 `[2027-05-01,2027-05-04)`, A has not acted. Caller A `2027-05-01 12:00:00`; A12 finalizes C1. Ledger: mark A finalized; move A's `100` escrow contribution from `U` to `L`; `U=1_500,L=100,B=3_520`. No transfer. Events: `E-A12 ClaimFinalized(explicit=true)`. UI: A's decision is final; defect button disabled for A.
3. **Other explicit/inaction outcomes and atomic payout.** B–H explicitly finalize May 1; I–P do nothing but hold valid A08 authorizations. Each explicit finalize moves `100` from `U` to `L`. After eight explicit calls: `U=800,L=800`. At `2027-05-04 00:00:00`, A15 applies eight automatic finalizations under A08, reserves the full `1_600`, and pays the funded award in the same atomic transaction. Ledger: `U=0,L=1_600` after reservation, then `L-=1_600,B-=1_600,O+=1_600`; post `B=1_920,U=Q=L=0,S=1_920`. Events: eight explicit and eight `E-A12 explicit=false`; `E-A15`; `E-A20 ClaimPaid(C1,A,1_600)` emitted by the atomic A15 settlement. UI: offline members show “auto-finalized under prior authorization,” not a forged signature; claimant receipt is `1_600`; member savings are unchanged.
4. **Replay checks.** A20 at `2027-05-04 00:00:01` reverts `ALREADY_PAID_CLAIM`; there is no separate successful payout call. A13 for any already finalized member reverts `ALREADY_FINALIZED`. A09 before Stage 3 close would revoke only future auto-finalize; it cannot reverse an explicit A12.

**Conservation:** `F3_520=O1_600+B1_920`; the reserve was a reclassification, never new money.

### T04 — Defection before paying the next premium

**Pre.** F16 at `2027-04-01 00:00:00`: March LastMonth escrow `1_600`, April Next escrow `1_600`, savings `1_920`, `B=5_120`, `Q=L=0`. Fifteen members paid April `106=floor(1_600/15)`; D did not. At A14 the `10` base-division shortfall is allocated from positive eligible savings, not injected: A,B,C,E,F,G,H,I,J,K debit `1` each and L–P debit `0`. Thus `U_Apr=1_600,S=1_910,B=5_110,F=5_110`. D remains unpaid-invalid for April, has savings `120`, and is covered for March.

1. **Defect.** Pre: Stage 3 open; D covered for March, has not paid April, not finalized. Caller D `2027-04-01 12:00:00`; A13 for March claim C1. Ledger: remove D's March premium `100` from LastMonth and all savings `120`; same-tx push `220` to D. `U_Mar=1_500,S=1_790,B=4_890,O=220,F=5_110`. No April premium exists to refund. Post: D permanently defector; G1 still has A,B,C,E (4 paid/covered members), so no paid-invalid cascade. Defector count `1/16=6.25%`, below 12% under every D-01 candidate denominator; no fracture. Events: `E-A13 MemberDefected(refund=220)`, `E-A13 ShortfallCreated(100)`. UI F-A13: irreversible warning, exact `220` pushed, April quote rises for remaining members.
2. **Subgroup cure.** In the same A13 automatic settlement, allocate March shortfall `100` to remaining G1 savings A,B,C,E: `100/4=25` each. Ledger: `S-=100,U_Mar+=100`; savings A,B,C,E `94` each; F–K `119`; L–P `120`; aggregate `S=1_690,U_Mar=1_600,B=4_890`. Post: full CR available, no secretary residual. Events: four `SavingsDebited(25)`. UI F-A11: four subgroup members see `119→94`; wider community unchanged.
3. **Reserve and pay.** At `2027-04-04 00:00:00`, A15 applies the remaining members' explicit/auto-finalizations and A20 pays C1. Ledger: `U_Mar1_600→L1_600`, then `L-=1_600,B-=1_600,O+=1_600`; post `U_Apr=1_600,S=1_690,B=3_290,Q=L=0`. Events: `E-A15`, `E-A20 ClaimPaid(1_600)`. UI: claimant paid; no partial award.
4. **Next quote and residue cure.** At April close/May Stage 1, validN `15`, CR `1_600`: base `floor(1_600/15)=106`. A,B,C,E require `106+(120-94)=132`; F–K require `107`; L–P require `106`. Fifteen payments total `4*132+6*107+5*106=1_700`; May escrow receives base `1_590`, savings receive `110`, and all fifteen savings balances become `120` (`S=1_800`). A14 allocates the `10` base-division residue from those positive balances: A–J debit `1` each, K–P debit `0`. Post `U_May=1_600,S=1_790,B=4_990`; no injection. No savings target increase occurs merely because D left.
5. **Replay.** A second A13 by D reverts `ALREADY_DEFECTED`; A12 by D reverts the same. The already-pushed `220` is not an A19 credit.

**Conservation after payout:** `F5_110=O1_820+B3_290`; `B3_290=U_Apr1_600+S1_690`. After May funding and its residue cure, `B4_990=U_Apr1_600+U_May1_600+S1_790`.

### T05 — Pay-then-defect creates two shortfalls with a 24-hour deadline

**Pre.** F16 at `2027-04-01 00:00:00`: March LastMonth `1_600`, April Current/Next `1_600`, savings `1_920`, `B=5_120`, `Q=L=0`. All 16 paid both periods. D belongs to G1 of five; D has savings `120`. March claim C1 is whitelisted.

1. **Defect after paying.** Caller D `2027-04-01 12:00:00`; A13. Ledger: push all D funds `100` March premium + `100` April premium + `120` savings = `320`. `U_Mar=1_500,U_Apr=1_500,S=1_800,B=4_800,O=320`. Post: D removed; G1 has four, so A,B,C,E remain valid; two defector shortfalls of `100` each; `DEFAULT / NONE` while curing, not ordinary 72-hour halt. Events: `E-A13`, two `ShortfallCreated`, `PTD_CURE_STARTED(deadline=2027-04-02 12:00:00)`. UI: both escrows display `100` missing and the exact 24-hour deadline.
2. **Cure both from subgroup savings.** Caller: automatic allocation in A13, materialized `2027-04-01 12:00:01`. For each shortfall, A,B,C,E each debit `25`. Across both, each debits `50`: savings `120→70`; aggregate `S=1_600,U_Mar=1_600,U_Apr=1_600,B=4_800`. Post: both residuals `0`; no injection needed. Events: eight `SavingsDebited(25)` linked to the two shortfall IDs. UI: each of A,B,C,E sees two separate `25` debits, not one ambiguous `50` fee.
3. **Pay claim.** At `2027-04-04 00:00:00`, A15 applies nondefectors' explicit/auto-finalizations; permissionless A20 then pays. Ledger: reserve March `1_600`, then payout; `B=3_200,U_Apr=1_600,S=1_600,L=0,O=1_920`. Post: April fully funded; March paid. Events: `E-A15`, `E-A20`. UI: April remains covered; May quote for A,B,C,E is `106+50=156`, others `106`.
4. **Missed-deadline fork.** If neither `100` shortfall were cured, A31 at `2027-04-02 12:00:00` must terminate; the ordinary April 4 + 72-hour claim halt cannot extend this deadline. If one were cured and one remained, termination still occurs because **both** must be cured. No grace is added for the already-closed April premium freeze.
5. **Boundary.** A16 completing the second cure at `2027-04-02 11:59:59` is timely; at `2027-04-02 12:00:00` it is late and A31 wins under canonical expiry-first ordering.

**Arithmetic:** D receives `320`; subgroup cure `2*100=200`; remaining savings `1_600`; `B4_800=U_Mar1_600+U_Apr1_600+S1_600` before payout.

### T06 — Subgroup falls below four; regrouping success and failure

**Pre.** F16 at `2027-02-26 00:00:00`, all savings `120`, March Stage 1 open. G2 is `{F,G,H,I,J}`.

1. **One-nonpayer control.** F does not pay; other 15 pay `100`. At `2027-03-01 00:00:00` A14: `U_Mar=1_500,S=1_920,B=3_420`; allocate the `100` shortfall across the 15 paid members A,B,C,D,E,G,H,I,J,K,L,M,N,O,P: floor `6`, residue `10`; A,B,C,D,E,G,H,I,J,K receive `7`, L–P receive `6`. Post: `U=1_600,S=1_820`; F unpaid-invalid with one-period grace; G2 still has four paid members G–J and remains valid. Events: `E-A14`, 15 `SavingsDebited`. UI: F loses March coverage; G–J remain covered.
2. **Below-four fork.** F and G both do not pay. Only fourteen members pay, so at close `U_Mar=1_400,S=1_920,B=3_320`; H,I,J become paid-invalid. Move their `300` premiums to held credits: `U=1_100,Q=300,S=1_920,B=3_320`. The two unpaid premiums create `200`; the paid-invalid refund creates `300`. Eleven valid members A,B,C,D,E,K,L,M,N,O,P allocate `200` as A,B `19`, the other nine `18`; then `300` as A,B,C `28`, the other eight `27`. Combined: A,B `47`; C `46`; D,E,K–P `45`. Total debit `500`; post `U=1_600,S=1_420,Q=300,B=3_320`. H,I,J savings remain `120` because paid-invalid members are excluded from this next-escrow allocation. Events: `E-A14`, three held `100` refunds, 22 allocation events. UI: H–J have no March coverage and see held credits; valid members see exact debits.
3. **Successful reorganization.** Advocate `2027-03-05 10:00:00` A02 creates G4 with H as leader. **Existing-member regroup-request baseline:** H, I, and J already exist; the member or Advocate creates each A04 assignment request naming G4, without an A03 new-member invitation. H then signs the receiving-leader A04 approval and each member signs A05: H at `10:01:00`–`10:03:00`, I at `10:04:00`–`10:06:00`, J at `10:07:00`–`10:09:00`. No ledger movement. G4 has three and is not yet valid. Events: `E-A02`, three each `E-A04/E-A05`; no `E-A03`. UI: “Regroup request approved; becomes valid when four pay.” K likewise creates an existing-member A04 assignment request at `11:00:00`, H approves at `11:01:00`, and K accepts at `11:02:00`; G4 has four. All four pay April and A14 confirms validity. Their held March credits become available `2027-04-04 00:00:00`; each A19 withdraws `100` at `09:00:00`–`09:03:00`.
4. **Failed reorganization fork.** No receiving-leader approval arrives before April Stage 1. H,I,J remain paid-invalid, receive no April coverage, and are excluded from next-escrow savings allocation. After April 4 their `100` held credits are available. Each may A18 quit and receive savings `120` plus premium credit `100` = `220`. Paid-invalid status itself does not reset recovery. No valid subgroup remaining is not treated here as an independent automatic termination trigger.
5. **Missing leader.** If H's key is lost, A29's implementation fallback permits the outgoing leader or secretary after seven leader-inactive days to appoint an active G4 member. It changes only the leader key; it does not supply an A04 approval the new leader has not signed.

**Check:** `94+46+8*45=500`; `11` valid savings `1_320−500=820`; three paid-invalid savings `360`; two unpaid-invalid savings `240`; total `820+360+240=1_420`. `B3_320=U1_600+Q300+S1_420`.

### T07 — Unpaid-invalid grace, return, second miss, and fracture behavior

**Pre.** F16 at `2027-02-26 00:00:00`, savings `120` each, CR `1_600`. D is in G1 of five. G1 therefore remains valid when D alone misses.

1. **First miss.** D does not pay March; other 15 pay `100`. At `2027-03-01 00:00:00` A14: `U=1_500,S=1_920,B=3_420`. Allocate `100` across the 15 paid members A,B,C,E,F,G,H,I,J,K,L,M,N,O,P: floor `6`, residue `10`; A,B,C,E,F,G,H,I,J,K debit `7`, L–P debit `6`. Post: `U=1_600,S=1_820`; D is unpaid-invalid, loses March coverage, has one-period grace, savings `120`. Events: `E-A14`, 15 `SavingsDebited`. UI: D sees “Pay April to return; a second consecutive miss removes you.”
2. **Return.** During April Stage 1 `[2027-03-26,2027-04-01)`, the current-valid snapshot has 15 members, so base `floor(1_600/15)=106`; returning D is quoted on that same snapshot. D pays `106`. Ten members whose savings fell to `113` pay `113`; five whose savings fell to `114` pay `112`. Total paid `106+10*113+5*112=1_796`; April escrow initially receives `16*106=1_696`, savings top-up `100`. A14 moves aggregate excess `96` from April escrow to refund credits of `6` each. Post: `B=5_216=U_Mar1_600+U_Apr1_600+S1_920+Q96`; D valid again. Events: 16 `E-A06`, `E-A14`, 16 excess credits. UI: D's grace is cleared; all savings `120`; each member has a `6` excess credit. Sixteen A19 calls withdraw `96`, leaving `B=5_120`.
3. **Second-miss fork.** Instead of returning, D again does not pay. The ten members with savings `113` pay `113` each and the five with savings `114` pay `112` each, total `1_690`; after payments `U_Apr=1_590,S=1_920,B=5_110`. At `2027-04-01 00:00:00` A14 creates `10` shortfall; residue rule debits `1` each to A,B,C,E,F,G,H,I,J,K and `0` to L–P. `U=1_600,S=1_910`. D's second consecutive miss removes D as a quit and creates a `120` refund credit: `S=1_790,Q=120,B=5_110,O=0`. G1 still has A,B,C,E (four paid/covered members); no paid-invalid cascade. Events: `E-A14`, `E-A18 MemberQuit(D,SECOND_MISS)`. UI: D permanently removed; `120` is available for A19, not yet paid.
4. **Quit-credit withdrawal.** Caller D `2027-04-01 00:00:01`; A19 withdraws the `120` quit credit. Ledger: `Q-=120,B-=120,O+=120`; post `Q=0,B=4_990,O=120,S=1_790`, with `B=U_Mar1_600+U_Apr1_600+S1_790`. Events: `E-A19 RefundWithdrawn(120)`. UI: the quit return is now an external receipt.
5. **Fracture-specific fork.** If already `FRACTURED`, D's **first** nonpayment in a period is a quit, not a one-period grace. It immediately resets stable-period count to `0`, creates refund credits for non-claim funds, and causes community-wide savings allocation for the missing premium. Existing N−3 refund ages do not change; A19 is still required for an external transfer.
6. **D-01 note.** The primary path needs no fracture threshold. A one-defector `1/16=6.25%` case is below 12% under all candidate denominators; an exact 12% boundary remains conditional on D-01 and is not assigned a state here.

**Return arithmetic:** `16*106=1_696` initial base; excess `96` refunded; final April escrow `1_600`; top-ups `10*7+5*6=100`; total paid `1_796`; savings `1_820+100=1_920`. **Second-miss conservation:** A18 leaves `B5_110=U_Mar1_600+U_Apr1_600+S1_790+Q120` and `O=0`; A19 then leaves `B4_990=U_Mar1_600+U_Apr1_600+S1_790`, `Q=0`, `O=120`, and `F5_110=O120+B4_990`.

### T08 — Complete 22-member, CR 2,200 pay-then-defect example

This is the supplied `$2,200` chart recalculated in minor units under the shared policy. It is **not** the R1 chart's fractional-dollar shortcut. The topology is five valid subgroups: one of six and four of four, totaling 22. Three members of the six-member subgroup pay April and then defect in March Stage 3; the other three become paid-invalid. The 16 members in the four-member subgroups remain valid.

**Starting state after initialization and March second payments.** Each member paid first-init `110` and second payment `110` (`100` March premium + `10` savings top-up). Therefore each has savings `120`; March escrow `2_200`; aggregate savings `2_640`; `F=B=4_840`; `Q=L=0`.

1. **April premiums.** Pre: March Stage 3 has not opened; all 22 covered for March. Callers: all 22, `2027-03-26 09:00:00`–`15:00:00`; A06 pays `100` each. Ledger: `F=7_040,B=7_040,U_Mar=2_200,U_Apr=2_200,S=2_640`. Post: all 22 paid April; all subgroups valid. Events: 22 `E-A06`. UI: April covered; no savings top-up due.
2. **Three sequential pay-then-defect exits.** Pre: March C1 whitelisted; Stage 3 `[2027-04-01,2027-04-04)`. **Implementation baseline:** each A13 immediately allocates its own shortfalls before the next A13; a later defector therefore receives the savings then remaining, not an assumed original `120`. D1 at `12:00:00` pushes `320`; its two `100` shortfalls debit P1,P2,P3,D2,D3 by `20` each per shortfall, leaving each `80`. D2 at `12:00:01` pushes `200+80=280`; its two `100` shortfalls debit P1,P2,P3,D3 by `25` each per shortfall, leaving each `30`. D3 at `12:00:02` pushes `200+30=230`. Aggregate after pushes: `O=830,U_Mar=2_100,U_Apr=2_100,S=2_010,B=6_210`. Post: P1,P2,P3 are paid-invalid; D3's two `100` shortfalls remain to allocate. Three defections among 22 are `13.64%`, so the community enters `FRACTURED / NONE` under every D-01 candidate denominator; recovery count resets to `0`. D3's PTD deadline is exactly `2027-04-02 12:00:02`; all of its shortfalls are cured immediately below, without waiting for the April 4 payout. Events: three `E-A13`, six shortfall records, paid-invalid statuses, `FractureEntered`. UI: refund previews are `320`, `280`, `230`, not three identical `320` receipts.
3. **April defector-premium shortfall first, subgroup before community.** D3's `100` April defector shortfall is cured before the paid-invalid refund and March claim burdens. The old subgroup still has P1,P2,P3 savings `30` each after D3's push, so debit `30` each = `90`; the residual `10` is community-wide, `1` each to V01–V10. Ledger: `S=1_910,U_Apr=2_200,B=6_210,Q=0`. Events: three subgroup `SavingsDebited(30,defector)` and ten community `SavingsDebited(1,defector)`. UI: P1–P3 savings `30→0`; V01–V10 `120→119`; V11–V16 remain `120`.
4. **Paid-invalid April refunds second.** After the April defector cure, move P1,P2,P3 April premiums `100` each from `U_Apr` to held credits: `U_Apr=1_900,Q=300,S=1_910,B=6_210`. They cannot withdraw until the March contentious period ends and all defector debits are finalized. Events: three `PaidInvalidPremiumRefund(100,HELD)`. UI: held, not available.
5. **April paid-invalid refund shortfall third.** Across V01–V16, floor `18`, residue `12`; V01–V12 debit `19`, V13–V16 debit `18`. `S=1_610,U_Apr=2_200,B=6_210,Q=300,L=0`. Post: April is cured; no injection. Events: sixteen `SavingsDebited(18/19,paidInvalid)`. UI at this intermediate point: V01–V10 savings `100`; V11–V12 `101`; V13–V16 `102`.
6. **March claim shortfall fourth; payout remains April 4.** P1–P3 have no savings left after the April defector cure, so D3's entire `100` March claim shortfall is community-wide: floor `6`, residue `4`; V01–V04 debit `7`, V05–V16 debit `6`. Ledger: `S=1_510,U_Mar=2_200,B=6_210`. At `2027-04-04 00:00:00`, A15 applies explicit/auto-finalizations for March-covered nondefectors; reserve `2_200`, then A20 pays: `B=4_010,O=3_030,L=0`. Post: March paid; P1–P3 savings zero. Events: four community debits `7`, twelve community debits `6`, `E-A15`, `E-A20 ClaimPaid(2_200)`.
7. **April no-claim settlement.** At `2027-05-04 00:00:00` A15 finds no April claim. **No-claim implementation baseline:** refund the entire unallocated pool equally among the 16 covered members, including savings-funded cure lots; residue to lowest IDs. `floor(2_200/16)=137`, residue `8`: V01–V08 are credited `138`, V09–V16 `137`. Because the community is fractured, these `2_200` credits are queued to July 1 (`N+3`). P1–P3's `300` held premiums also leave hold after the March contentious period ends, but enter the fracture queue with source period April and the same July 1 maturity; they get no second refund. Ledger: `U_Apr=0,Q=300+2_200=2_500,S=1_510,B=4_010`. Events: `E-A15`, three hold-to-queue transitions, sixteen new queued refunds. UI distinguishes paid-invalid `100` queued from normal `137/138` queued.
8. **Final withdrawals.** All 22 members withdraw their queued credits on `2027-07-01`: P1–P3 `100` each and V01–V16 `2_200` total. Ledger after all: `Q=0,B=1_510,O=5_530,F=7_040`. Post: claimant received `2_200`; defectors received `830`; refunds paid `2_500`; valid-member savings `1_510` remain. Events: 22 `E-A19` on July 1. UI reconciles every receipt and maturity date.

**Escrow/liability checkpoints:**

| Step | `U_Mar` | `U_Apr` | `S` | `Q` | `L` | `B` |
|---|---:|---:|---:|---:|---:|---:|
| Start | 2_200 | 0 | 2_640 | 0 | 0 | 4_840 |
| April payments | 2_200 | 2_200 | 2_640 | 0 | 0 | 7_040 |
| D1 push + two cures | 2_200 | 2_200 | 2_320 | 0 | 0 | 6_720 |
| D2 push + two cures | 2_200 | 2_200 | 2_040 | 0 | 0 | 6_440 |
| D3 push, before cures | 2_100 | 2_100 | 2_010 | 0 | 0 | 6_210 |
| April defector cure | 2_100 | 2_200 | 1_910 | 0 | 0 | 6_210 |
| Paid-invalid credits | 2_100 | 1_900 | 1_910 | 300 | 0 | 6_210 |
| Refund-burden cure | 2_100 | 2_200 | 1_610 | 300 | 0 | 6_210 |
| Claim cure | 2_200 | 2_200 | 1_510 | 300 | 0 | 6_210 |
| Claim payout | 0 | 2_200 | 1_510 | 300 | 0 | 4_010 |
| No-claim credits | 0 | 0 | 1_510 | 2_500 | 0 | 4_010 |
| Withdrawals | 0 | 0 | 1_510 | 0 | 0 | 1_510 |

**Every individual ledger.** `Init`, `Second base`, `Second top-up`, and `Apr prem` are the three external payments split into their components; the second base is the March premium and is not paid twice. `Claim debit` and `Next debit` include the sequential old-subgroup/community allocations described above. `Refund` is the final A19 amount; defector refunds were pushed in A13.

| Member | Init | Second base | Second top-up | Apr prem | Claim debit | Next debit | Final savings | Refund/push | Outcome |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| D1 | 110 | 100 | 10 | 100 | 0 | 0 | 0 | 320 push | Defector |
| D2 | 110 | 100 | 10 | 100 | 0 | 0 | 0 | 280 push | Defector after prior debits |
| D3 | 110 | 100 | 10 | 100 | 0 | 0 | 0 | 230 push | Defector after prior debits |
| P1 | 110 | 100 | 10 | 100 | 0 | 30 | 0 | 100 | Paid-invalid |
| P2 | 110 | 100 | 10 | 100 | 0 | 30 | 0 | 100 | Paid-invalid |
| P3 | 110 | 100 | 10 | 100 | 0 | 30 | 0 | 100 | Paid-invalid |
| V01 | 110 | 100 | 10 | 100 | 7 | 20 | 93 | 138 | Valid |
| V02 | 110 | 100 | 10 | 100 | 7 | 20 | 93 | 138 | Valid |
| V03 | 110 | 100 | 10 | 100 | 7 | 20 | 93 | 138 | Valid |
| V04 | 110 | 100 | 10 | 100 | 7 | 20 | 93 | 138 | Valid |
| V05 | 110 | 100 | 10 | 100 | 6 | 20 | 94 | 138 | Valid |
| V06 | 110 | 100 | 10 | 100 | 6 | 20 | 94 | 138 | Valid |
| V07 | 110 | 100 | 10 | 100 | 6 | 20 | 94 | 138 | Valid |
| V08 | 110 | 100 | 10 | 100 | 6 | 20 | 94 | 138 | Valid |
| V09 | 110 | 100 | 10 | 100 | 6 | 20 | 94 | 137 | Valid |
| V10 | 110 | 100 | 10 | 100 | 6 | 20 | 94 | 137 | Valid |
| V11 | 110 | 100 | 10 | 100 | 6 | 19 | 95 | 137 | Valid |
| V12 | 110 | 100 | 10 | 100 | 6 | 19 | 95 | 137 | Valid |
| V13 | 110 | 100 | 10 | 100 | 6 | 18 | 96 | 137 | Valid |
| V14 | 110 | 100 | 10 | 100 | 6 | 18 | 96 | 137 | Valid |
| V15 | 110 | 100 | 10 | 100 | 6 | 18 | 96 | 137 | Valid |
| V16 | 110 | 100 | 10 | 100 | 6 | 18 | 96 | 137 | Valid |

Each row's external payments sum to `110+100+10+100=320`; 22 rows total `7_040`, matching aggregate inflows. `Next debit` combines D3's April defector cure (`30` each for P1–P3; `1` each for V01–V10) and the paid-invalid refund cure (`19` for V01–V12, `18` for V13–V16). `Claim debit` is entirely community-wide (`7` for V01–V04, `6` for V05–V16). Thus V01–V04 total debits `27`, V05–V10 `26`, V11–V12 `25`, V13–V16 `24`; P1–P3 total `30` in this table plus `40+50=90` in the sequential exits. The reorder changes the intermediate V balances and the claim/next debit attribution; the final per-V savings and aggregate are unchanged. Final savings sum `4*93+6*94+2*95+4*96=1_510`. Refund sum `830+300+2_200=3_330`; plus claim `2_200`, total outflows `5_530`; `F7_040=O5_530+B1_510`.

**Why this differs from the old chart's three equal refunds.** The chart's `$33.33`/`$18.75` picture suppresses execution order and fractional units. Under individual A13 calls, D2 and D3 have already been debited when they defect, so their immediate all-funds refunds are `280` and `230`. An atomic three-signature batch would be a different implementation and is not silently assumed here. Supplemental pre-exit ledger: D2 was debited `40` before its `80` savings refund; D3 was debited `40+50=90` before its `30` savings refund; P1–P3 were each debited `40+50=90` before D3's final `30` April defector debit, which drains them before the March claim allocation.

### T09 — Unequal savings, zero balances, exhaustion, injection, and indivisible units

**Seeded Stage 3 pre-state.** Sixteen-member topology with G1 `{A,B,C,D,E,F}`, G2 `{G,H,I,J,K}`, G3 `{L,M,N,O,P}`; after April funding there are 15 valid members and one defector candidate F. March LastMonth escrow `1_600`; April Current escrow `1_600`; savings: A `5`, B `0`, C `2`, D `0`, E `0`, F `120`, G `1`, H–P `0`; aggregate `S=128`; `B=3_328`, `Q=L=0`. F is in G1 `{A,B,C,D,E,F}` and covered for March. March claim C1 is whitelisted. This is an explicit valid starting fixture; no unstated reserve is assumed.

1. **Defect.** Caller F `2027-04-01 12:00:00`; A13 before paying any further premium. Push March premium `100` + savings `120` = `220`. Ledger: `U_Mar=1_500,S=8,B=3_108,O=220`. G1 still has A–E, so no paid-invalid refund. Shortfall `100`. Events: `E-A13`, `ShortfallCreated(100)`. UI: F receives `220`; A–E are first-liability subgroup.
2. **Subgroup exhaustion.** Allocate `100` to A–E positive balances. Round 1 floor `20`, but caps apply: A debits `5`, C `2`, B/D/E `0`; residual `93`. No positive subgroup balances remain. `S=1,U_Mar=1_507,B=3_108`. Events: `SavingsDebited(A,5)`, `SavingsDebited(C,2)`, exhaustion marker. UI: A `5→0`, C `2→0`; no negative value.
3. **Community exhaustion.** Allocate residual `93` to all eligible valid-community savings. Only G has `1`; debit `1`, residual `92`. `S=0,U_Mar=1_508,B=3_108`. Events: `SavingsDebited(G,1)`. UI: community exhausted; secretary residual exactly `92`.
4. **Secretary injection.** Pre: `DEFAULT / CLAIM_HALT`, residual `92`; A15 closes Stage 3 at `2027-04-04 00:00:00`, so the ordinary halt deadline is `2027-04-07 00:00:00`. A15 first materializes the Stage 3 close and creates the halt at `2027-04-04 00:00:00`. Caller secretary `2027-04-04 00:00:01`; AP01 approves `92`, A16 injects `92`. Ledger: `F=3_420,B=3_200,U_Mar=1_600,S=0`. Post: halt cleared; full CR reserved; A20 pays `1_600`: `B=1_600,U_Apr=1_600,O=1_820,L=0`. Events: `E-A16 SecretaryInjected(92)`, `E-A20`. UI: injection is a non-refundable gift to the obligation, not a member debt; claimant paid in full.
5. **Indivisible-premium fork.** Separate F16 fixture with CR `1_001`: original `floor(1_001/16)=62`; target `floor(6*62/5)=74`; first payment `floor(11*62/10)=68`; second `62+(74−68)=68`. After 16 second payments, escrow `16*62=992`, savings `16*74=1_184`, `B=2_176`. A14 creates shortfall `9`; community allocation debits `1` from A–I and `0` from J–P. Escrow `1_001`, savings `1_175`, `B=2_176`; secretary injection is `0`. This demonstrates floor division plus lowest-ID residue without fractional units.
6. **Over/underpayment boundary.** In that fixture, a member quoting `68` who pays `67` receives a `67` refund credit and remains unpaid; paying `69` applies `68` and credits `1`. Neither attempt changes the savings target. Failed token transfer reverts the entire A06, including paid marks and events; the prior token approval remains a separate token transaction.

**Conservation after injection/payout:** `F3_420=O1_820+B1_600`; `B1_600=U_Apr1_600+S0`.

### T10 — Missed claim cure and exact termination entitlements

**Pre.** Same seeded balances as T09 at `2027-04-01 12:00:00`. April Current escrow `1_600` is fully funded and unallocated; March LastMonth `1_600`; savings total `128`; `B=3_328`.

1. **Defect and savings exhaustion before Stage 3 close.** F A13 at `2027-04-01 12:00:00` pushes `220`; subgroup debits `7`, community debits `1`; March escrow `1_508`, savings `0`, April escrow `1_600`, `B=3_108`. The remaining `92` is unresolved, but no ordinary claim halt starts at A13: Stage 3 is still open and F did not pay an April premium, so this is not a PTD cure. State remains `DEFAULT / NONE` pending A15. Events: `E-A13`, allocation events. UI: “March claim escrow is 92 short; finalization/settlement occurs at Stage 3 close.”
2. **A15 starts the claim halt; no injection.** At `2027-04-04 00:00:00`, A15 applies the 15 nondefectors' explicit/auto-finalizations, reserves their March contributions plus the `8` savings cure as `L=1_508`, and starts the ordinary `CLAIM_HALT`; deadline `2027-04-07 00:00:00`. Post: `U=1_600,L=1_508,S=0,B=3_108`, state `DEFAULT / CLAIM_HALT`. Secretary does not call A16. At the deadline, permissionless A31 terminates. Ledger: preserve claimant liability `L=1_508`; convert April's `1_600` non-claim pool to refund credits. **Termination allocation implementation baseline:** paid-premium ownership first, with non-refundable injection residue assigned to lowest IDs. Here the seeded April pool is treated as 15 equal covered shares plus a `10` rounding lot: ten members receive `107`, five receive `106`, total `1_600`. No savings remain. Post: `TERMINATED / NONE`, `B=3_108,Q=1_600,L=1_508,U=S=0`. Events: `E-A15`, `ClaimFinalized` records, `E-A31 CommunityTerminated(unmet=92)`, refund credits. UI: permanent state; new premiums and membership actions disabled; A19/A20 remain available.
3. **Claim entitlement payout.** Permissionless A20 `2027-04-07 00:00:01` pays the already-finalized `1_508`, not the unmet `1_600`. Ledger: `L=0,B=1_600,O=1_828`. Events: `E-A20 ClaimPaid(finalizedEntitlement=1_508)`. UI: claimant sees exact finalized amount and termination reason; no claim is labeled factually true or false.
4. **Member refunds.** Fifteen A19 calls withdraw `10*107+5*106=1_600`. Ledger: `Q=0,B=0,O=3_328`. Events: 15 `E-A19`. UI: all non-claim assets returned; no secretary debt remains.
5. **Replay/terminal checks.** A06 after termination reverts `TERMINATED`; A01 cannot restart; A31 replay is idempotent. A19 replay reverts `ZERO_REFUND`; A20 replay finds no unpaid entitlement.

**Conservation:** `F3_328=O3_328+B0`; `3_328=220 defector+1_508 claimant+1_600 refunds`.

### T11 — Multiple claimants, multiple claims, different responses, and the D-02 stop

#### T11.1 One claim, three claimants: deterministic award rounding

**Pre.** Separate 16-member fixture, CR `1_001`, one whitelisted claim C1 with unique claimants `{A,B,C}`; full CR reserved; no defectors. Awards: `floor(1_001/3)=333`, residue `2`; A and B receive `334`, C receives `333`. Total `334+334+333=1_001`. At `2027-05-04 00:00:01`, permissionless caller A20 makes three transfers atomically; `L` falls by `1_001`, `B` by `1_001`. Events: one `E-A20` with three award records. UI: each claimant sees exact minor-unit award; no claimant receives `1_001`. This is **one claim with multiple claimants**, not the D-02 multi-claim case.

#### T11.2 Two whitelisted claims: stop at the funding fork

**Pre.** F16 at `2027-05-01 00:00:00`: April LastMonth escrow `1_600`, savings `1_920`, `B=3_520`, `Q=L=0`. Claims C1 (claimant O) and C2 (claimant P) were separately filed and whitelisted April 12 and April 14. All 16 covered. No defections yet.

1. **Different responses.** Pre: Stage 3 open; A08 valid for all. Caller A `2027-05-01 10:00:00` A12 finalizes both C1 and C2. Caller B `2027-05-01 11:00:00` A13 defects from the community and therefore from **all** claims; there is no per-claim selective defection. Caller C `2027-05-01 12:00:00` A09 revokes auto-finalize, then takes no A12 action. D–P do nothing and retain A08. Ledger after A: `U=1_500,L=100` (A has only one `100` premium even though both claims are finalized). B's A13 pushes premium `100` + savings `120` = `220`: `U=1_400,L=100,S=1_800,B=3_300,O=220`. B's defector shortfall `100` is cured by remaining G1 members A,C,D,E: `25` each; A,C,D,E savings `95`; reserve the cure to claims: `U=1_400,L=200,S=1_700,B=3_300`. Events: two `E-A12` for A, `E-A13`, four `SavingsDebited(25)`, `E-A09` for C. UI: A finalized both; B exited all; C shows “authorization revoked; no automatic finalization.”
2. **Stage 3 close without guessing awards.** At `2027-05-04 00:00:00`, A15 auto-finalizes D–P under A08. Their 13 contributions total `1_300`; with A's `100` and the `100` defector cure, `L=1_500`. **A09/underfunded-escrow baseline:** C's revoked authorization does not auto-finalize, but C's unfinalized `100` is not refunded while the claim escrow is underfunded; it remains in `U` for termination reservation because that escrow owes a claim. Post: `U=100,L=1_500,Q=0,S=1_700,B=3_300`. **STOP — D-02:** the aggregate award/reservation rule is undetermined. No A20 payout, claim-halt duration, or per-claim termination entitlement is asserted.
3. **Competing arithmetic, both shown.** Under “one period CR split among all unique claimants,” O and P would share CR `1_600` as `800` each, but only `1_500` is finalized: shortfall `100`. Under “each whitelisted claim is entitled to a full period CR,” C1 requires `1_600` and C2 requires `1_600`; aggregate requirement `3_200`, available `1_500`, shortfall `1_700`. The owner record contains both formulations. Member responses do not choose between them.
4. **Termination-entitlement boundary.** Under either branch the aggregate already-finalized claimant pool is `1_500`; C's unfinalized `100` remains in the underfunded claim escrow and may be included in the termination reservation under IC-04. But the amount owed **to O versus P**, and therefore each claimant's termination entitlement, is undetermined without D-02. The trace stops rather than inventing claim priority, pro-rata priority, or first-claim priority.
5. **Known replay outcomes.** B cannot rejoin or reverse defection. C cannot auto-finalize after revocation unless a new valid authorization is signed while the window remains open. A cannot defect after explicit finalization. None of these outcomes depends on D-02.

**Checkpoint before D-02:** `B3_300=U100+L1_500+Q0+S1_700`; `F3_520=O220+B3_300`. The aggregate finalized claimant pool is `1_500`; C's `100` remains in the underfunded escrow, and allocation between C1 and C2 is the stopped decision.

### T12 — Long fracture: rolling N−3 maturity, reset, recovery, and queue flush

**Setup.** Sixteen members: G1 `{A,B,C,D,E,F}` (6), G2 `{G,H,I,J,K}` (5), G3 `{L,M,N,O,P}` (5); CR `1_600`, target `120`. At March Stage 3, E then F defect before paying April. E pushes `220`; its `100` claim shortfall debits A–D and F by `20` each. F then pushes premium `100` plus remaining savings `100` = `200`; its `100` shortfall debits A–D by `25` each. A–D finish with savings `75`; total savings `1_500`; March claim pays `1_600`; post-payout `B=S=1_500`, `F=3_520`, `O=2_020`. Two defections among 16 are `12.5%`, so fracture occurs under every D-01 candidate denominator; no boundary decision is needed. Stable count resets to `0`. The subsequent funding fixture uses the stated `114`/`123` base payments; no secretary injection is needed or permitted while eligible positive savings remain.

1. **Fund April.** Fourteen valid members pay `floor(1_600/14)=114` each = `1_596`. Post-payment `B=3_096,U_Apr=1_596,S=1_500,Q=0`. A14 allocates the `4` residue to A–D, `1` each: `S=1_496,U_Apr=1_600,B=3_096`; A–D savings become `74`. State `FRACTURED / NONE`. Events: 14 `E-A06`, `E-A14`, four `SavingsDebited(1)`; no `E-A16`. UI: CR locked; no new members; refunds will queue.
2. **April no-claim close.** At `2027-05-04 00:00:00` A15 queues April refunds, eligible July 1 (`N+3`). Entire pool `1_600` is refunded to the 14 covered members under the no-claim implementation baseline: floor `114`, residue `4`; A–D receive `115`, G–P receive `114`. `U=0,Q=1_600,S=1_496,B=3_096`. Events: `E-A15`, 14 queued refunds. UI: not withdrawable.
3. **Fund May.** During `[2027-04-26,2027-05-01)`, 14 pay `114` each = `1_596`; post-payment `B=4_692,U_May=1_596,Q_Apr=1_600,S=1_496`. A14 allocates the `4` residue to A–D, `1` each: `U_May=1_600,S=1_492,B=4_692`; A–D savings become `73`. May Stage 3 has not yet closed, so no May refund queue exists on May 10.
4. **Quit resets recovery, not queue age.** Pre: member P has April queued refund `114`, May paid premium `114` in Current escrow, savings `120`. Caller P `2027-05-10 10:00:00` A18 quits, before the June 4 May close. A18 creates only the new May-premium and savings credits, `114+120=234`; P's April `114` is already in `Q`. Ledger after A18: `Q=1_834,U_May=1_486,S=1_372,B=4_692`, `O` unchanged. P then calls A19 for all three components, `114+114+120=348`: `Q=1_486,B=4_344,O=2_368`. April completed as the first stable period on May 4; P's quit resets the count `1→0`. The quit is not a new queue timestamp. April and May queue ages are unchanged. G3 loses P and retains four members L–O, so no paid-invalid cascade. Events: `E-A18`, two new refund components plus selection of the existing April credit, `E-A19`. UI: P exits; remaining members see recovery count reset and existing maturity dates unchanged.
5. **May close after quit.** At `2027-06-04 00:00:00`, remaining May pool `1_486` is refunded to 13 covered members: floor `114`, residue `4`; A–D receive `115`, G–O receive `114`, total `4*115+9*114=1_486`. `Q=2_972,U=0,S=1_372,B=4_344`. May refunds mature August 1.
6. **June, July, August funding.** Each period has 13 valid members; base `floor(1_600/13)=123`, residue `1`. Each Stage 1 collects `13*123=1_599`; A14 allocates the residue `1` from A's positive savings, so A debits `1` per period and no injection occurs. Each no-claim refund pool `1_600` is split with A receiving `124` and the other twelve receiving `123`. The remaining members are A,B,C,D,G,H,I,J,K,L,M,N,O. June payments occur `2027-05-26 09:00:00`, July payments `2027-06-26 09:00:00`, August payments `2027-07-26 09:00:00`. After the three residue cures, aggregate savings are `1_372−3=1_369`: A `70`, B–D `73` each, G–O `120` each. June refunds queue at `2027-07-04 00:00:00` (`Q=4_572,B=5_943,S=1_371`), July refunds at `2027-08-04 00:00:00` (`Q=6_172,B=7_542,S=1_370`), August refunds at `2027-09-04 00:00:00`. June's N−3 maturity is September 1; recovery waits for the full August period to complete.
7. **Rolling maturity during continued fracture.** At `2027-07-01 00:00:00`, April's remaining `1_486` becomes `AVAILABLE`; at `2027-08-01 00:00:00`, May's `1_486` becomes `AVAILABLE`; at `2027-09-01 00:00:00`, June's `1_600` becomes `AVAILABLE`. No transfer occurs and `B` is unchanged. The May 10 quit did not postpone any date. UI shows queued amounts maturing while recovery count is 0 on July 1, 1 on August 1, and 2 on September 1.
8. **Recovery and flush.** Stable periods are June, July, August. At `2027-09-04 00:00:00`, canonical order first closes August Stage 3 and queues its `1_600`, then A32 records the third stable period and recovers. Only the still-`QUEUED` July and August tranches flush: `1_600+1_600=3_200`. April, May, and June are already `AVAILABLE`, totaling `1_486+1_486+1_600=4_572`; they are not flushed again. Total refund liabilities remain `Q=4_572+3_200=7_772`, `U=0,S=1_369,B=9_141`. Base becomes `DEFAULT / NONE`; CR/membership unlock prospectively. Events: `E-A15`, `E-A32 FractureRecovered` releasing only the two queued tranches, refund releases. UI: all `7_772` available; A19 still required.
9. **Withdraw all.** At `2027-09-04 09:00:00`–`09:12:00`, thirteen A19 calls withdraw `7_772`. Per remaining member: A `115+115+124+124+124=602`; B–D `115+115+123+123+123=599`; G–O `114+114+123+123+123=597`. Sum `602+3*599+9*597=7_772`. Post `Q=0,B=1_369,S=1_369`; P already received `348` by A19, including `120` savings. Events: 13 `E-A19`.
10. **D-01 boundary.** If only one of 16 defected, `6.25%` is below threshold under all candidate denominators. If the chosen denominator and defector count produce exactly `12%`, whether fracture begins remains D-01; no default is used.

**Full conservation from the post-March state:** additional premium inflows `1_596+1_596+1_599+1_599+1_599=7_989`; injections `0`; total inflows `F=3_520+7_989=11_509`. Refund withdrawals are P `348` plus the remaining members' `7_772`, total `8_120`; cumulative outflows `O=2_020+8_120=10_140`. Final `B=1_500+7_989−8_120=1_369=S`, and `F11_509=O10_140+B1_369`. Savings reconcile independently as `1_500−4−4−120−1−1−1=1_369`. The no-injection checkpoints after A18/A19 are therefore `S=1_372,B=4_692` and `B=4_344`; reporting `S=1_380,B=4_700` or `B=4_352` would omit the two earlier `4`-unit savings cures and violate `B=U+S+Q+L`.

### T13 — Graceful exit with final coverage, subgroup validity, and queue flush

**Pre.** F16 at `2027-02-10 10:00:00`, `FRACTURED / NONE`, stable-period count `1`. P is in G3 `{K,L,M,N,O,P}` (6). The ongoing fracture left P with two queued credits, January `100` and February `100`, total `200`; recovery has not flushed them. March has not yet been paid. Savings `1_920`; seeded `Q=200`; `B=2_120`. March Stage 1 starts `2027-02-26 00:00:00`, 15 days 14 hours after the notice.

1. **Declare notice.** Caller P `2027-02-10 10:00:00`; A17 schedules graceful exit effective after March settlement, `2027-04-04 00:00:00`. **Implementation baseline:** A17 records notice now and requires the final premium to be paid at the effective boundary; it does not pretend the unpaid March premium already exists. Ledger: none. Post: G3 will have five after P leaves, within 4–7. Events: `E-A17 GracefulExitDeclared`. UI F-A17: final period March, final premium due, claim rights retained, no recovery reset.
2. **Pay final premium.** P A06 pays `100` on `2027-02-26 09:00:00`; other 15 also pay `100`. Ledger: `U_Mar=1_600,S=1_920,Q=200,B=3_720`. Post: all 16 covered for March, including P. Events: 16 `E-A06`. UI: P sees “final covered period”; no shortfall.
3. **March no-claim close and exit.** At `2027-04-04 00:00:00`, A15 creates 16 normal credits of `100`; because the community remains fractured, the 15 continuing members' credits are queued to July 1. A17 becomes effective and flushes all of P's credits: old queue `200` + final premium `100` + savings return `120` = `420`. Ledger: `U=0,Q=420+1_500=1_920,S=1_800,B=3_720`. Events: `E-A15`, `E-A17 GracefulExitEffective`, P refund releases. UI: P exited; G3 has five valid members; P's queue flushed; March completes as stable period 2 at the same April 4 boundary, and the graceful exit leaves the count at `2`.
4. **Withdraw.** P A19 withdraws `420`; continuing members' A19 calls before July 1 revert unavailable. Ledger after P: `Q=1_500,B=3_300,S=1_800,O=420` relative to the seeded state. On July 1 the 15 continuing credits mature; their later A19 calls withdraw `1_500`, leaving `B=1_800`. Events: one immediate `E-A19`, 15 later `E-A19`. UI: P's exit receipts final; others see exact maturity dates.
5. **Invalidating-exit rejection.** Separate fork: P belongs to a four-member subgroup. A17 reverts `INVALID_SUBGROUP_SIZE`; no notice, savings movement, or queue flush occurs. The member must use ordinary unpaid-invalid/quit rules; the protocol does not let a leader or secretary relabel the invalidating exit as graceful.
6. **Next-period effect.** Fifteen remaining members have base `floor(1_600/15)=106` and pay `1_590` in total. April A14 allocates the `10` integer residue from positive eligible savings: A–J debit `1` each and K–O debit `0`. Thus `U_Apr=1_600,S=1_790`; no secretary injection occurs. This rounding residual is not a membership-loss shortfall and does not reset recovery.

**Check:** P receives `420`; others receive `1_500`; total refunds `1_920`; `B3_720−1_920=1_800=S`.

### T14 — CR scheduling, effectiveness, cancellation, and fracture

**Pre.** F16 at `2027-03-10 09:00:00`, `DEFAULT / NONE`, CR `1_600`, original premium `100`, target `120`; March escrow `1_600`, savings `1_920`, `B=3_520`. No March claim has yet been whitelisted.

1. **Schedule delayed change.** Caller secretary A21 `2027-03-10 09:00:00`, new CR `2_400`. Earliest 15-day instant is `2027-03-25 09:00:00`; the first premium window at or after it is April Stage 1 starting `2027-03-26 00:00:00`. Prospective original premium `floor(2_400/16)=150`; target `floor(6*150/5)=180`. Ledger: no transfer; current CR remains `1_600`. Post: one pending change. Events: `E-A21 CRChangeScheduled`. UI F-A21: current versus prospective CR, effective window, and savings top-up `60` shown separately.
2. **Effective branch.** At `2027-03-26 00:00:00`, A30/lazy sync applies the change before April quotes. Each member's savings is `120`, so required payment `150+(180−120)=210`. Sixteen payments total `3_360`; April escrow `2_400`, savings `2_880`; `B=6_880=U_Mar1_600+U_Apr2_400+S2_880`. Post: CR `2_400`, CR-set membership `16`, target `180`; March obligations unchanged. Events: `E-A30`, `CoverageRequirementChangeEffective`. UI: April covered at new CR; no retroactive March change.
3. **Cancellation branch.** Instead of step 2, secretary A22 `2027-03-20 09:00:00` cancels the pending change. Ledger: none. April quote remains `100`; 16 payments add `1_600`, so `B=5_120=U_Mar1_600+U_Apr1_600+S1_920`. Events: `E-A22 CRChangeCancelled`. UI: pending badge cleared; old target `120`. Cancellation is the supplied A22 implementation behavior, not an assertion that the older owner phrase “only fracture” expressly approved it.
4. **Fracture branch.** Separate schedule `2027-03-20 09:00:00` with a March claim whitelisted. Fifteen days later is `2027-04-04 09:00:00`, so the first eligible premium window is **May Stage 1**, starting `2027-04-26 00:00:00`. Two of 16 members defect in March Stage 3 on `2027-04-01`; `2/16=12.5%` fractures under all D-01 denominators. Fracture does not itself cancel the pending change on April 1. At the stored effective instant, A30 checks the then-current base state: if still `FRACTURED`, it cancels the change and CR remains `1_600`, target `120`; if recovery had already restored `DEFAULT`, the change could take effect. Defector money/shortfalls follow T12. Events: `E-A13` and fracture event on April 1; at April 26, `E-A30` plus `CRChangeCancelled(reason=FRACTURE)` in the still-fractured branch. UI: governance locked while fractured; pending change remains visible until its effective-instant check.
5. **No-claim exception branch.** Separate schedule at `2027-03-20 09:00:00`, still no March whitelisted claim. Under the owner's operational reading, the coming April Stage 1 window may apply the change even though it is fewer than 15 days away. Effective `2027-03-26 00:00:00`; same `2_400/180` arithmetic as step 2. If a claim is whitelisted before effectiveness, the exception is unavailable and the 15-day rule controls.
6. **Wrong-role/wrong-state checks.** A nonsecretary A21 reverts `WRONG_ROLE`; A21 while `FRACTURED` reverts `STATE_FORBIDDEN`; a second simultaneous pending change reverts. None moves funds.

**Arithmetic:** delayed branch `16*210=3_360=2_400 base+960 top-up`; savings `1_920+960=2_880`.

### T15 — Missing roles, inactivity boundaries, succession, and key changes

**Pre.** F16 at the seeded March Stage 1 close `2027-03-01 00:00:00`, `DEFAULT / NONE`. Fifteen members A–O are accepted payers and the collected March pool is `U_Mar=1_590` (`15*106`); P is unpaid-invalid. Total savings are only `S=5`, all held by P and therefore ineligible for the valid-community cure; A–O have zero savings. Thus `B=F=1_595`. This is an explicit seeded close-state fixture, not a claim that zero-savings members were quoted `106`.

1. **Close with an uncured shortfall.** At `2027-03-01 00:00:00` A14 compares `U_Mar=1_590` with CR `1_600`, creating shortfall `10`. Eligible valid-community savings are `0`; P's `5` is excluded while P is unpaid-invalid. No savings debit occurs. Post: `U=1_590,S=5,Q=0,B=1_595`, `DEFAULT / PREMIUM_FREEZE`, secretary residual `10`, deadline `2027-03-02 00:00:00`. P retains one-period grace. Events: `E-A14`, `ShortfallCreated(10)`. UI: only secretary injection is enabled; all member business actions are frozen.
2. **Missing secretary.** Secretary key is unavailable and makes no A16. At `2027-03-02 00:00:00`, permissionless A31 terminates. Ledger: no injection; convert `U=1_590` and P's savings `5` to refund credits, total `Q=1_595,B=1_595`. The 15 covered premium shares are `106` each to A–O; P receives no premium but receives the `5` savings return. Aggregate refunds `15*106+5=1_595`. Post: `TERMINATED / NONE`, `U=S=0,Q=B=1_595`. Events: `E-A31`, refund credits. UI: “Secretary did not cure the residual 10 by deadline”; no indefinite freeze.
3. **Withdraw terminal refunds.** Sixteen A19 calls withdraw `1_595`; `B=Q=0`, `O=1_595`, and `F1_595=O1_595+B0`. Events: 16 `E-A19`. UI: permanent termination; A06/A01 remain rejected.
4. **Missing Advocate/leader.** Separate active fixture: no Advocate key means A03 cannot admit and A02 cannot create a subgroup; no fallback silently grants membership. No receiving leader means A04 cannot approve regrouping, and neither secretary nor Advocate can override. The UI shows the exact missing role and disables signing; the contract reverts `WRONG_ROLE`/`LEADER_APPROVAL_REQUIRED` if called directly.
5. **Secretary succession without balance changes.** Pre: active community, `B=3_520`, secretary S1. `2027-03-05 10:00:00` S1 A23 sets ordered successors `[S2,S3]`; no ledger movement. `11:00:00` S1 A24 requests handover to S2; S1 retains authority while pending. `12:00:00` S2 A25 accepts; secretary becomes S2 atomically; request cleared. Events: `E-A23/E-A24/E-A25`. UI F-A23–F-A25: role history and current signer; no token transfer.
6. **Emergency handoff fork.** From the original S1 state, two distinct valid members nominate the same listed successor S3 within 24 hours and the same named period. First A26 emits nomination; second distinct A26 completes authority transfer to S3. No cure or recovery deadline is extended. Events: two `E-A26`. UI: both signatures and period shown; a single nomination cannot transfer authority.
7. **Key and role maintenance.** Pre: active community, `B=3_520`, all buckets unchanged. At `2027-03-06 09:00:00`, M's old key signs A27 binding new key N; old authorizations are invalidated, savings/obligations unchanged. At `09:05:00`, secretary A28 appoints a new Advocate; at `09:10:00`, A29 appoints an active subgroup member after the outgoing leader's signature or seven leader-inactive days. Ledger/transfers: none in all three; post `B=3_520` with the same `U,S,Q,L`. Events: `E-A27`, `E-A28`, `E-A29`. UI F-A27–F-A29: new signer displayed, old authorizations invalidated where applicable, no roster/funds change. These are implementation succession choices, not newly claimed owner decisions.
8. **Inactivity is not a signature.** A30 at `2027-03-05 09:00:00` applies any due calendar effects in canonical order even if no secretary or keeper acted earlier. It cannot whitelist a claim, approve an assignment, inject money, or choose a CR change. UI F-A30 distinguishes effective time from last materialized receipt.

**Conservation:** role/key steps leave `B,U,S,Q,L` unchanged; the missing-secretary branch starts with `B1_595=U1_590+S5`, leaves the full `10` residual uncured, and returns exactly `1_595`.

### T16 — Termination after a claim was already paid: non-claim settlement

**Pre.** F16 at the seeded June Stage 1 close `2027-06-01 00:00:00`, after April's claim was fully paid `1_600`. May Current escrow `1_600` remains; the 15 accepted June payers A–O have collected `U_June=1_590` (`15*106`); P is unpaid-invalid. Total savings are only `S=5`, all held by P and therefore ineligible for the valid-community cure; A–O have zero savings. Thus `B=3_195`; no claim liability remains. The paid claimant's `1_600` is already outside the contract and is not part of `B`. This is an explicit seeded close-state fixture, not a claim that zero-savings members were quoted `106`.

1. **June premium close.** At `2027-06-01 00:00:00` A14 compares `U_June=1_590` with CR `1_600`, creating shortfall `10`. Eligible valid-community savings are `0`; P's `5` is excluded while P is unpaid-invalid. No savings debit occurs. Post: `U_May=1_600,U_June=1_590,S=5,B=3_195`, `DEFAULT / PREMIUM_FREEZE`, secretary residual `10`, deadline `2027-06-02 00:00:00`. Events: `E-A14`, `ShortfallCreated(10)`. UI: May pool is not yet day-4 available, June is frozen.
2. **Missed freeze.** No secretary injection. A31 at `2027-06-02 00:00:00` terminates. Both unclaimed pools are non-claim assets: May `1_600` and June `1_590`; P's savings `5`. Ledger: `U=0,Q=3_195,S=0,L=0,B=3_195`. Events: `E-A31`. UI: prior claimant payment remains final; no clawback.
3. **Exact member credits.** May had 16 covered members: `100` each. June had 15: `106` each to A–O. P receives no June premium but receives the `5` savings return. Therefore A–O each receive `100+106=206`; P receives `100+0+5=105`. Total `15*206+105=3_195`. Events: refund credit records. UI: every component itemized.
4. **Withdraw.** Sixteen A19 calls withdraw `3_195`; `B=Q=0`. Events: 16 `E-A19`. The already-paid claimant does not participate in this non-claim pool. No new premium, restart, manual collapse, or Emergency Defense Fund action is available.

**Conservation:** `B3_195=May1_600+June1_590+S5` before termination; the uncured residual is `10`; refunds `3_195` reduce `B` to zero. Prior claim payout is historical outflow, not a reserved liability.

### T17 — Exact calendar, DST, leap-day, and catch-up boundaries

These are balance-independent calendar checks. For every materialization below, `B,U,S,Q,L` are unchanged unless a stated refund/termination rule applies.

| Case | Half-open local window | Elapsed time | Expected result |
|---|---|---:|---|
| March 2027 Stage 1 | `[2027-02-26 00:00:00 CST, 2027-03-01 00:00:00 CST)` | 72 h | A06 at Feb 28 23:59:59 accepted; at Mar 1 00:00:00 `WINDOW_CLOSED` |
| Leap February 2028 Stage 1 | `[2028-02-27 00:00:00 CST, 2028-03-01 00:00:00 CST)` | 72 h | Last three days are Feb 27,28,29; no Feb 26 start |
| October/November 2026 Stage 1 | `[2026-10-29 00:00:00 CDT, 2026-11-01 00:00:00 CDT)` | 72 h | DST change at Nov 1 02:00 is outside this window |
| November 2026 Stage 3 | `[2026-11-01 00:00:00 CDT, 2026-11-04 00:00:00 CST)` | **73 h** | Three local calendar days are not misreported as 72 elapsed hours |
| Ordinary claim halt | Starts `2026-11-04 00:00:00 CST` | 72 h | Deadline `2026-11-07 00:00:00 CST` |
| Premium freeze | Starts `2027-03-01 00:00:00 CST` | 24 h | Deadline `2027-03-02 00:00:00 CST` |
| Pay-then-defect cure | Starts defect timestamp `t` | 24 h | Deadline exactly `t+24 elapsed hours`, independent of later local midnight |

1. **UTC cross-check.** `2026-11-01 00:00:00 CDT` is `2026-11-01 05:00:00 UTC`; `2026-11-04 00:00:00 CST` is `2026-11-04 06:00:00 UTC`. Difference is 73 hours. A13 at the latter instant is late; A13 at `2026-11-03 23:59:59 CST` is inside Stage 3.
2. **No privileged time caller.** Pre: last materialized boundary `2027-02-28 12:00:00 CST`; nobody calls until `2027-03-05 09:00:00 CST`. Any caller A30 materializes March 1 Stage 1 close and Stage 2 opening with their original effective timestamps. It does not rewrite history to March 5. Events: `E-A30 TimeSynchronized(dueIds=[T-S1-close,T-S2A])` plus underlying events. UI: “Effective March 1; materialized March 5”; no fictitious secretary signature.
3. **Same-instant ordering.** At a midnight where month handoff and Stage 1 close are due, canonical order is expiry/termination first, then month handoff, Stage 1 close, Stage 2 boundaries, Stage 3 close, freeze/halt/PTD expiry, day 4, N−3 maturity, CR effect, recovery, and handover. Thus an unmet freeze terminates before a same-instant CR change or recovery can unlock business actions.
4. **Normal refund boundary.** Outside fracture, March no-claim credits become available exactly `2027-04-04 00:00:00 CDT`; A19 one second earlier reverts unavailable. In fracture, availability instead follows source period `N-3` as T12 shows; day 4 does not override the queue.
5. **DST cure boundary.** A pay-then-defect at `2026-11-01 00:30:00 CDT` is `2026-11-01 05:30:00 UTC`; adding 24 elapsed hours gives `2026-11-02 05:30:00 UTC`, which is `2026-11-01 23:30:00 CST` after the fall-back. A16 at that deadline is late; expiry-first A31 wins.

## 4. Canonical interaction coverage

Every A01–A32 interaction appears in at least one calculated or explicitly stopped trace. “Choice” markings are implementation baselines, not owner approvals.

| Action | Trace(s) | Calculated result or explicit boundary |
|---|---|---|
| A01 initialize | T01 | 16 founders; CR/target/first payment exact; 8-founder D-03 stop |
| A02 createSubgroup | T06 | G4 created with leader; three members still invalid |
| A03 invite/admit | T06 (negative path) | Not called for existing H,I,J,K; their A04 regroup requests avoid the new-member invitation path |
| A04 leader approve assignment | T06 | Member/Advocate-created existing-member regroup request; receiving-leader approval mandatory; no override |
| A05 member accept/reject | T06 | Accept moves roster; rejection would cancel assignment |
| A06 payPremium | T01,T02,T07,T08,T09 | First/second, exact, under/over, grace return |
| A07 authorizeAutopay | T01 | Period cap `110`; no funds moved |
| A08 authorizeAutoFinalize | T01,T03,T11 | Offline inaction finalizes; revocation prevents it |
| A09 revokeAutoFinalize | T11 | C does not auto-finalize; C's `100` stays in underfunded claim escrow for possible termination reservation |
| A10 fileClaimCommitment | T03,T11 | Evidence commitment; no award/transfer |
| A11 whitelistClaim | T03,T11 | Secretary-only; one versus multiple claims separated |
| A12 finalizeClaim | T03,T11 | Explicit reserve; one premium not duplicated across claims |
| A13 defect | T04,T05,T08,T09,T11,T12 | Immediate all-funds push; cause-specific shortfalls |
| A14 closePremiumWindow | T01,T06,T07,T09,T15,T16 | Status classification, allocation, freeze |
| A15 closeStage3 | T02,T03,T08,T11,T12 | Auto-finalize; T03 atomically pays a funded award; no-claim queue; D-02 stop |
| A16 injectShortfall | T05,T09,T15 | Exact residual only; missed deadlines terminate; T12 needs no injection because savings fund every residue |
| A17 declareGracefulExit | T13 | Notice, final coverage, queue flush; invalidating exit rejected |
| A18 quit | T06,T07,T12 | Creates refund credits; A19 performs the transfer; recovery reset where applicable |
| A19 withdrawRefund | T02,T07,T08,T10,T12,T13,T15,T16 | Credits to external transfer; replay rejected |
| A20 claimPayout | T03 (replay),T08,T09,T10,T11 | T03 replay is `ALREADY_PAID_CLAIM`; other traces pay or stop at D-02 |
| A21 scheduleCRChange | T14 | 15-day/no-claim effect; prospective target |
| A22 cancelCRChange | T14 | Pending change cancelled; no funds |
| A23 setSecretarySuccessors | T15 | Ordered list; no funds |
| A24 requestSecretaryHandover | T15 | Pending nominee; old secretary retains authority |
| A25 acceptSecretaryRole | T15 | Atomic role transfer; no funds |
| A26 emergencySecretaryHandoff | T15 | Two distinct nominations; no deadline extension |
| A27 replaceMemberKey | T15 | Authorization rebind; balances unchanged |
| A28 setAdvocate | T15 | Role change only; implementation choice |
| A29 setSubgroupLeader | T06,T15 | Leader fallback; cannot bypass A04 |
| A30 syncTime | T01,T14,T15,T17 | Permissionless catch-up; no business decision |
| A31 terminate | T10,T15,T16 | Overdue cure only; permanent settlement |
| A32 recoverFracture | T12 | Third stable period; queue flush; no signer |

## 5. Arithmetic validation and audit checkpoints

The following checks were calculated independently from the trace tables. They validate integer arithmetic and conservation, not deployed contract behavior.

| Check | Independent calculation | Result |
|---|---|---|
| F16 initialization | `16*110=1_760`; second payments add `1_760`; `1_600+1_920=3_520` | Pass |
| No-claim refund | `16*100=1_600`; `F3_520=O1_600+B1_920` | Pass |
| Explicit/auto claim | `16*100=1_600` reserved once; A15 atomically pays, reducing `B` by `1_600`; A20 replay is `ALREADY_PAID_CLAIM` | Pass |
| T04 residue/cure | April residue `10` from savings; subgroup cure `4*25=100`; four savings `119→94`; aggregate `1_690`; no injection | Pass |
| T05 dual cure | `2*(4*25)=200`; four savings `120→70`; defector push `320` | Pass |
| T06 below-four | fourteen payments give `B3_320`; `200+300=500`; A/B `47`, C `46`, eight others `45`; savings `820+360+240=1_420` | Pass |
| T07 return/second miss | return top-ups `10*7+5*6=100`; payments `1_796`; second-miss payments `1_690`; A18 gives `Q120,B5_110,O0`, then A19 gives `B4_990,O120` | Pass |
| T08 sequential exits | pushes `320+280+230=830`; D3 deadline `2027-04-02 12:00:02`; April defector cure `3*30+10=100` subgroup-first, then paid-invalid refund, then community-only March claim `4*7+12*6=100`; final savings `1_510` | Pass |
| T08 refunds | `830+300+2_200=3_330`; claim `2_200`; `O=5_530`; `F7_040=O5_530+B1_510` | Pass |
| T09 exhaustion | subgroup `5+2=7`; community `1`; secretary `100−7−1=92` | Pass |
| T09 indivisible CR | original `62`, target `74`, first `68`, second `68`; escrow `992`; residue `9` | Pass |
| T10 halt/termination | halt starts A15 April 4, deadline April 7; `220+1_508+1_600=3_328`; final `B=0` | Pass |
| T11 awards/abstainer | `334+334+333=1_001`; `B3_300=U100+L1_500+Q0+S1_700`; O/P allocation stops at D-02 | Pass/stop D-02 |
| T12 queue | already available April–June `4_572`; only July–August `3_200` flushed; total `7_772` | Pass |
| T12 conservation | inflows `7_989`; refunds `348+7_772=8_120`; savings `1_500−8−120−3=1_369`; final `B=1_369` | Pass |
| T12 individual refunds | `602+3*599+9*597=7_772`; P refunds `348`, including savings `120` | Pass |
| T13 graceful exit | P `200+100+120=420`; others `1_500`; next-period residue `10` from savings, no injection | Pass |
| T14 CR change | `16*210=3_360=2_400+960`; savings `2_880` | Pass |
| T15/T16 termination | eligible savings `0` with P's `5` excluded, so residual `10` remains; refunds `15*106+5=1_595` and `15*206+105=3_195`; both end at `B=Q=0` | Pass |
| DST | Nov 1 05:00 UTC to Nov 4 06:00 UTC = 73 h; Nov 1 00:30 CDT +24 h = Nov 1 23:30 CST | Pass |

### 5.1 Reproducible integer checks

```python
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

assert 6 * 100 // 5 == 120 and 11 * 100 // 10 == 110
assert 16 * 110 * 2 == 3520
assert 320 + 280 + 230 == 830
assert 3*30 + 10*1 == 100
assert 4*7 + 12*6 == 100
assert 4*(7+20) + 6*(6+20) + 2*(6+19) + 4*(6+18) == 410
assert 4*93 + 6*94 + 2*95 + 4*96 == 1510
assert 7040 == 5530 + 1510
assert 5110 == 1600 + 1600 + 1790 + 120
assert 4990 == 1600 + 1600 + 1790
assert 5110 == 120 + 4990
assert 602 + 3*599 + 9*597 == 7772
assert 100 - 7 - 1 == 92
assert 334 + 334 + 333 == 1001
assert 16*106 - 1600 == 96
assert 106 + 10*113 + 5*112 == 1796
assert 4*115 + 9*114 == 1486
assert 15*106 + 5 == 1595
assert 15*206 + 105 == 3195
assert 1590 + 5 == 1595
assert 1600 + 1590 + 5 == 3195
assert 1596 + 1596 + 3*1599 == 7989
assert 348 + 7772 == 8120
assert 1500 - 4 - 4 - 120 - 3 == 1369
assert 11509 == 10140 + 1369
assert 4692 == 1486 + 1372 + 1834
assert 4344 == 1486 + 1372 + 1486
assert 2972 == 1486 + 1486
assert 4572 + 3200 == 7772
assert 4*132 + 6*107 + 5*106 == 1700
assert 10*113 + 5*112 == 1690
```

### 5.2 Documentation versus execution status

- **Performed:** source inspection, exact hand reconciliation, Python integer assertions for the principal allocations, conservation equations, and UTC/DST duration checks.
- **Not performed:** Solidity deployment, EVM integration tests, signature-verification tests, token failure/reentrancy tests, or a production verifier run. The existing TP-P0.2 test history is not evidence for these TP-P0.3 traces.
- **Not claimed:** owner approval for implementation choices; resolution of D-01, D-02, or D-03.

## 6. Final expected-outcome summary

1. Initialization produces savings-only `110` per F16 founder, then a `110` second payment split `100` escrow / `10` savings.
2. No-claim premiums become day-4 credits and are withdrawn exactly once; savings remain.
3. A fully funded single-claim cycle reserves CR and pays once atomically in A15 after explicit/auto-finalization; a later A20 is `ALREADY_PAID_CLAIM`.
4. Defectors receive all then-held funds immediately. Pay-then-defect creates two independently cured shortfalls and a hard 24-hour deadline. A quit instead creates a refund credit: T07's second miss leaves `Q=120,B=5_110,O=0` until A19 produces `B=4_990,O=120`.
5. The 22-member trace reconciles all 22 ledgers, both escrows, held refunds, sequential defector refunds, full claim payout, and final savings `1_510`; D3's April defector cure is subgroup-first (`30` each to P1–P3, then `10` community-wide) before the paid-invalid refund and March claim.
6. Subgroups below four lose coverage; existing members regroup through A04 assignment requests plus A05 acceptance, never the A03 new-member invite path. Paid-invalid refunds are held and community-wide burdens exclude those members from the next-escrow allocation.
7. Unequal and zero savings drain without negativity; the secretary covers only the exact residual and must meet the deadline.
8. Multiple claimants within one claim round deterministically. Multiple claims stop at D-02; per-claim termination entitlements are not invented.
9. Long fractures continue N−3 maturity through resets; recovery flushes only still-queued July/August credits (`3_200`), not the already-available April–June `4_572`. T12 pays P `348`, withdraws `8_120` in total refunds, and ends with savings and balance `1_369`.
10. Graceful exit preserves final coverage, rejects subgroup-invalidating exits, flushes that member's queue, and does not reset recovery.
11. CR changes recalculate base and target only at the permitted effective boundary; April 26 is May Stage 1, and fracture cancels a pending change at the effective instant only if the community is still fractured.
12. Missing roles do not acquire silent authority. Calendar effects materialize permissionlessly; the DST cure from Nov 1 00:30 CDT expires Nov 1 23:30 CST. T15/T16 seed only P's ineligible `5` savings, so the full `10` freeze residual remains; missed secretary deadlines terminate and return exactly `1_595` and `3_195`, while any prior paid claim remains final.













