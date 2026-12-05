# TP-P0.3 — Architecture Baseline: Owner-Decision Revision

**Status:** governing design baseline; implementation pending  
**Governing answer record:** `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`  
**Supersedes:** `docs/TP-P0.3-ARCHITECTURE-R1.md` and TP-P0.2 for architecture work  
**Preserves:** TP-P0.2 as an experimental pilot profile only

## 1. Authority and scope

The December 2–3, 2026 owner decisions recorded in `TandaPay-Architecture-Answers-StepFun.md` are the highest authority. The answer record's authority order is:

1. Owner Decision record `[OD]`.
2. 2025 operational and charter documents `[A1]–[A5]`.
3. Official Smart Contract Specification, May 31, 2024 `[S1]`.
4. Diagrams `[D1]–[D3]` and earlier notes.
5. Archived Solidity code `[S9]`, which is implementation evidence, not specification.

This document consolidates the settled rules. Section 17 lists the 11 items that remain unresolved. No unresolved item is silently converted into a protocol rule.

## 2. Core principle: no claim-popularity vote

Claim validity is not decided by a majority vote. The smart contract contains no voting logic.

Members act through irreversible economic choices:

- pay the required premium and finalize a claim;
- defect and permanently exit;
- remain unpaid-invalid and potentially return after one missed period;
- quit;
- gracefully exit with notice.

App-level discussion or polling may exist, but it does not decide claim validity on-chain. The 12% threshold is a consensus-fracture trigger measured from defections per period, not a vote that declares a claim false.

Sources: Answers §8, §9, §12; `[OD]`; `[D2]`.

## 3. Calendar-based periods and time

A period is named for its Stage 2 calendar month.

| Stage | Calendar window | Action |
|---|---|---|
| Stage 1 | Last 3 days of the previous month | 72-hour premium payment window |
| Stage 2A | Days 1–15 of the current month | Claim whitelisting |
| Stage 2B | Day 16 through month-end | Community evaluation |
| Stage 3 | First 3 days of the following month | 72-hour finalize-or-defect window |

A period spans `3 days + one calendar month + 3 days`. Consecutive periods overlap by six days.

Period changes are automatic. The community's deployer agent sets the community time zone; the protocol is not fixed to UTC. The operational boundary is midnight at the end of the last calendar day in the configured time zone.

Sources: Answers §1; `[OD]`; `[A1]`.

## 4. Escrow model

There are two active premium escrows:

- **Current Period Escrow:** funds the current period's claim or refund obligation.
- **Next Period Escrow:** receives premiums for the following period.

At month-end:

- `Next` becomes `Current`;
- the old `Current` becomes the **last-month escrow**;
- the last-month escrow is settled during Stage 3.

Normal refunds become available at the start of day 4 of the month.

Sources: Answers §1, §11; `[A1]`.

## 5. Individual savings

Each member has one individual savings account. There is no community savings pool and no subgroup savings pool.

A full savings account equals:

```text
1.2 × (coverage requirement ÷ membership when the coverage requirement was last set)
```

This target does not rise merely because members leave. It changes when the coverage requirement changes.

Required payment is one amount:

```text
required payment = current base premium share + savings replenishment
```

- Overpayment is refunded.
- Underpayment is refunded in full and treated as not paid.
- Savings cannot go negative.

Community initialization uses a first payment of `1.1 × premium` into savings with no coverage; the second payment adds the premium and the remaining top-up to `1.2×`.

A newcomer who pays the premium plus full savings within the 72-hour window is covered immediately. A newcomer without enough funds may fund savings during the first month without coverage. Whether that savings-only month requires `1.1×` or the full `1.2×` remains open.

Sources: Answers §2; `[D1]`; `[S1]`; `[OD]`.

## 6. Membership statuses

| Status | Rule |
|---|---|
| **Valid** | Paid within the 72-hour window, belongs to a subgroup with 4–7 paid members, and is covered for the period |
| **Paid-invalid** | Paid, but the subgroup had fewer than four paid members when the window closed; no coverage for one month |
| **Unpaid-invalid** | Did not pay, including autopay failure or offline device; no coverage for that period |
| **Quit** | Non-graceful departure; resets the fracture recovery clock |
| **Defector** | Signed a Stage 3 defect transaction; permanently leaves and receives all funds immediately |
| **Graceful exit** | Gave notice, paid the final premium, and leaves the subgroup with 4–7 members; no shortfall and no clock reset |
| **Terminated** | Community outcome after a coverage-requirement deadline is missed |

Outside fracture, an unpaid-invalid member has a one-period grace period and may return by paying the next period unless the subgroup or Community Advocate refuses. A second consecutive miss removes the member.

Paid-invalid members must be placed in a new subgroup before the next premium window with the receiving subgroup leader's approval. Their savings remain held until defector debits from the contentious period are finalized.

Sources: Answers §11; `[OD]`.

## 7. Payment and claim authorization

### Stage 1 — premiums

A member may:

- pay manually;
- use autopay if funds are available;
- fail to pay, including autopay failure, offline phone, or uninstalled app.

Failure produces unpaid-invalid status.

### Stage 3 — claims

A member has three outcomes:

1. sign **finalize**;
2. sign **defect**, immediately receive all funds, and permanently leave;
3. do nothing, which auto-finalizes at the end of 72 hours under an authorization signed in advance.

Defection requires no warning, notice, or subgroup-leader acknowledgment on-chain.

The claim award splits the period's coverage requirement equally among all whitelisted claimants.

Sources: Answers §8; `[OD]`; `[D2]`; `[A2]`.

## 8. Shortfall allocation by cause

Shortfall allocation is not uniform. It depends on the cause.

| Cause | Escrow | Allocation order |
|---|---|---|
| **Defector withholds claim payment** | Current/claim escrow in Stage 3 | Remaining members of the defector's subgroup from savings until drained; then all valid community members equally; then secretary |
| **Defector paid the next premium, then defects in Stage 3** | Last-month claim escrow and current-month premium escrow | Both defector-caused shortfalls: remaining subgroup savings first; then all valid community members equally; then secretary |
| **Unpaid-invalid missed premium** | Next escrow in Stage 1 | All valid community members equally; then secretary |
| **Paid-invalid premium refund** | Next/current escrow | All valid community members equally; then secretary; paid-invalid members are excluded |

Additional rules:

- Defecting after paying the next premium is allowed.
- The defector immediately loses all funds in the system, including the next-period premium just paid.
- A Stage 3 defection that leaves fewer than four subgroup members makes the remaining members paid-invalid at that moment.
- Coverage is never individual. A member can receive coverage only as part of a valid subgroup; no subgroup means no coverage.
- Paid-invalid refunds triggered by the defection remain community-wide burdens.
- Paid-invalid members are not debited for the next-period shortfall because they are not covered next period.
- Paid-invalid members are debited during Stage 3 for defectors in their old subgroup unless they defect themselves.
- Savings are drained to zero but never below zero.
- The secretary covers every remaining shortfall, including rounding leftovers.
- The coverage requirement must be met exactly: `NO EXCEPTIONS`.

Sources: Answers §3; `[OD]`; `[D3]`; `[S1]`.

## 9. Hard deadlines, freezes, and halts

The two coverage-requirement windows have different cure periods.

### Premium window — Next escrow

1. Stage 1 remains open for 72 hours.
2. If the coverage requirement is unmet, a 24-hour freeze begins.
3. During the freeze, only the secretary may inject the residual.
4. If still unmet after 24 hours, the community terminates.

### Claim window — Current/claim escrow

1. Stage 3 remains open for 72 hours.
2. If defectors leave the claim escrow short, savings are debited.
3. The contract halts for up to 72 additional hours while the secretary obtains and injects funds.
4. While halted, members cannot interact with the system until the claimant is paid in full.
5. If still unmet after the additional 72 hours, the community terminates.

Only the secretary may inject. The secretary may use personal funds or raise funds outside the protocol, but may not levy a new in-protocol charge.

### Stage 3 pay-then-defect shortfalls

When a member pays the Stage 1 premium and then defects in Stage 3:

1. all of the defector's funds are immediately removed;
2. the last-month claim escrow and the current-month premium escrow both become short;
3. both defector-caused shortfalls use the defector allocation rule from Section 8;
4. any paid-invalid refunds caused by the defection remain community-wide burdens;
5. if the subgroup falls below four, the remaining members become paid-invalid immediately and cannot receive individual coverage.

**Deadline:** when a Stage 3 pay-then-defect causes these shortfalls, both the claim escrow and the current-month premium escrow must be cured within **24 hours or less**. If either remains short, the community terminates.

Savings accounts are expected to be sufficient when total defectors remain below 25%. This is a design expectation, not an exception: the coverage requirement must still be met exactly, the secretary covers any residual, and `NO EXCEPTIONS` applies.

Sources: Answers §4, §7; owner decision on Stage 3 pay-then-defect; `[OD]`; `[D1]`.

## 10. Refunds and queueing

### Outside fracture

Refunds are available from the start of day 4 of the next calendar month. Members are expected to leave refunds in their wallet for the next autopay.

### During fracture

- Refunds are queued for three periods, not 90 days.
- In month `N`, the member receives the queued refund from month `N−3`.
- The rolling `N−3` release continues even if the recovery clock resets.
- All queued refunds are released at once when the member exits by any route or when the community recovers.

### Exit-specific refunds

- **Defector:** all funds immediately.
- **Paid-invalid:** premium is refunded, but nothing is withdrawable until the contentious period ends; savings are held until defector debits are finalized.
- **Quit:** all funds not owed to a claimant are returned.
- **Graceful exit:** queued refunds are released on exit; no recovery-clock reset.

Sources: Answers §5; `[OD]`; `[A1]`; `[D2]`.

## 11. Fracture and recovery

A fracture begins when **12% or more** of members defect, measured per period across all claims in that period.

While fractured:

- the coverage requirement cannot change;
- no new members may be added;
- refunds are queued under the three-period rolling rule.

Recovery requires three consecutive periods with no quits and no defections.

- Quits and defections reset the recovery clock.
- Graceful exits do not reset it.
- Paid-invalid status does not reset it.
- No signed transaction is required to exit fracture; recovery is automatic when the third stable period completes.

The denominator for the 12% calculation remains unresolved.

Sources: Answers §6; `[OD]`; `[S1]`; `[D2]`.

## 12. Termination

Termination is permanent and accepts no new premiums. Restart is impossible.

Termination occurs only when a coverage requirement remains unmet after the applicable deadline:

- premium window: `72 h + 24 h freeze`;
- claim window: `72 h + up to 72 h halt`.

The 50% membership-loss figure is a rule of thumb, not a contract rule.

Funds are handled as if every member quit:

- funds not owed to a claimant are returned;
- the claimant keeps everything already finalized toward the claim;
- only defectors receive premiums back from an escrow that owes a claim.

Manual secretary collapse, the Emergency Defense Fund, and termination when zero valid members remain are not confirmed and remain open.

Sources: Answers §7; `[OD]`; `[D1]`.

## 13. Coverage-requirement changes

Only the secretary may sign a coverage-requirement change.

- There is no voting logic in the smart contract.
- An app vote may be used to unlock the signing screen, but the contract does not verify it.
- The change may be signed only while the community is not fractured.
- It takes effect no sooner than 15 days after signing.
- If no claim was whitelisted that month, it may take effect at the coming month-end even when fewer than 15 days remain.
- Once signed, only a fracture can stop it.
- A change recalculates both the base premium and the `1.2×` savings target from the new coverage requirement.

Sources: Answers §9; `[OD]`; `[S1]`.

## 14. Graceful exit

A graceful exit is allowed only if the member's subgroup remains within 4–7 members after departure.

Requirements and effects:

- give notice 15 days before the next premium window;
- pay the final premium and receive coverage for that period;
- create no shortfall;
- do not reset the fracture recovery clock;
- release all queued refunds on exit;
- retain the ability to report an incident from the final covered period, subject to secretary whitelisting;
- remain bound by the charter pledge for claims finalized while a member.

An exit that would drop the subgroup below four cannot be graceful. The exact acknowledgment mechanics and savings-return timing remain open.

Sources: Answers §10; `[OD]`; `[D1]`; `[S4]`.

## 15. Membership administration and regrouping

- The **Community Advocate** adds and removes members.
- One person may hold both Community Advocate and secretary roles in communities of 12–24 members.
- Only the secretary whitelists claims.
- Regrouping requires the receiving subgroup leader's approval and a signed on-chain transaction.
- Neither the secretary nor the Community Advocate may override the receiving subgroup leader's approval.
- The exact key or co-signature pattern for the assignment transaction remains open.

Sources: Answers §12, fully settled rules 28–29; `[OD]`; `[A3]`.

## 16. Worked example and corrected interpretation

The large Lucid chart's 22-member example remains a valid illustration of the money flow:

- coverage requirement `$2,200`;
- original premium `$100`;
- full savings `$120`;
- three defectors cause a `$300` Next-escrow shortfall;
- three paid-invalid refunds cause another `$300` Next-escrow shortfall;
- 16 valid members cover those two amounts at `$18.75` each;
- defectors' refunded current premiums create a separate `$300` claim-escrow shortfall;
- remaining members of the defectors' subgroup cover it at `$33.33` each;
- the claimant receives the full `$2,200`.

The owner-decision revision clarifies that:

- unpaid-invalid and paid-invalid shortfalls are community-wide, not subgroup-first;
- paid-invalid withdrawals are delayed until the contentious period ends;
- recovery and queueing use three periods, not 90 days;
- defectors receive all funds immediately;
- a member who does nothing in Stage 3 auto-finalizes.

Sources: Answers §3, §5, §8; `[D3]`.

## 17. Open items

These 11 items are not settled and must not be silently implemented.

| # | Open item |
|---|---|
| 1 | Whether "leave" remains distinct or is merged into "quit" |
| 2 | Minimum community size; 12 members in three subgroups of four is believed but not confirmed |
| 3 | Denominator for the 12% fracture threshold |
| 4 | Whether savings debits are automatic or secretary-triggered |
| 5 | Whether an equal share larger than a member's balance is spread to others or falls to the secretary |
| 6 | Secretary manual collapse, Emergency Defense Fund, and zero-valid-member termination |
| 7 | Graceful-exit signatures, acknowledgment, and savings-return timing |
| 8 | Whether a newcomer's savings-only month requires `1.1×` or full `1.2×` |
| 9 | Subgroup-leader vibe-check: majority vs supermajority, binding vs advisory |
| 10 | Which key signs a subgroup assignment |
| 11 | How automatic calendar transitions, freezes, and halts are implemented without a privileged caller |

The former open item 1 is resolved: Stage 3 pay-then-defect is allowed, both resulting shortfalls use defector allocation, and both must be cured within 24 hours or less.

Sources: Answers "Rules that remain unresolved" and "Minimum questions Joshua still needs to answer."

## 18. Corrected contradiction matrix

| Topic | Superseded position | Governing rule |
|---|---|---|
| Period clock | Fixed 30/36-day counter | Calendar month plus 3 days on each side; six-day overlap |
| Period transition | Secretary transaction | Automatic |
| Time zone | UTC | Community-configured by deployer agent |
| Fracture threshold | `>12%`, `>10%`, or `≥10%` | `≥12%` per period across all claims |
| Recovery | 90 days | Three consecutive periods without quits or defections |
| Clock reset | Any departure | Quits and defections only; graceful exits and paid-invalid status do not reset |
| Refund queue | 90 days whenever fractured | Only during fracture; three-period rolling `N−3` release |
| Queue flush | Rolling only | All queued funds released on member exit or community recovery |
| Defector refund | Day 4 | Immediate, all funds |
| Paid-invalid refund | Immediate | Premium refunded; withdrawal delayed until contentious period ends |
| Unpaid-invalid | Immediate quit | One-period grace outside fracture; removed on second consecutive miss |
| Shortfall order | Subgroup first for every cause | Defector: subgroup first. Unpaid-invalid and paid-invalid: community-wide |
| Savings target | Recalculated from current premium after exits | Fixed at `1.2×` premium when CR was last set |
| Termination | 50% membership loss | Only an unmet coverage requirement after the applicable deadline |
| Premium cure period | None | 24-hour freeze after the 72-hour premium window |
| Claim cure period | None or unlimited halt | Up to 72-hour halt after the 72-hour claim window |
| Termination funds | All transactions revert | Return funds not owed to a claimant; claimant keeps finalized funds |
| Claim authorization | Explicit finalize required | Finalize, defect, or pre-authorized auto-finalize on inaction |
| CR change | Immediate or app-vote dependent | Secretary signature; 15-day delay or same month if no claim; no contract vote |
| Graceful exit | Secretary-marked or allowed to invalidate subgroup | Self-marked, 15-day notice, subgroup must remain 4–7 |
| Claim on collapse | Deemed invalid | Claimant keeps funds already finalized |

Sources: Answers §12 and consolidated contradiction matrix.

## 19. Required adversarial regression scenarios

The TP-P0.3 implementation must include at least:

1. Calendar-month transition with a community-configured time zone.
2. February, leap year, and 31-day month boundaries.
3. Automatic period transition without a secretary transaction.
4. Stage 3 inaction auto-finalizes under a prior authorization.
5. Stage 1 autopay failure creates unpaid-invalid status.
6. Unpaid-invalid returns after one missed period and is removed after a second consecutive miss.
7. Subgroup falls from six paid members to three; three members become paid-invalid.
8. Paid-invalid premium refund is excluded from the member's withdrawable balance until the contentious period ends.
9. Defector shortfall drains the remaining subgroup's savings before touching the wider community.
10. Unpaid-invalid and paid-invalid shortfalls are allocated community-wide.
11. Savings drain to zero but never negative.
12. Rounding residual falls to the secretary.
13. Premium window ends short; 24-hour freeze; secretary cures or community terminates.
14. Claim window ends short; 72-hour halt; secretary cures or community terminates.
15. Member pays the Stage 1 premium and then defects in Stage 3, creating both claim-escrow and current-month-escrow shortfalls; both use defector allocation and must be cured within 24 hours or less.
16. Three-period fracture recovery with reset on quit or defection.
17. Graceful exit and paid-invalid status do not reset recovery.
18. Rolling `N−3` refund release during a long fracture.
19. All queued refunds release on member exit.
20. All queued refunds release on community recovery.
21. Coverage-requirement change signed while unfractured, delayed 15 days, and cancelled by fracture.
22. Coverage-requirement change with no whitelisted claim takes effect at the coming month-end.
23. Newcomer pays premium plus full savings and receives immediate coverage.
24. Termination returns non-claim funds while the claimant keeps finalized funds.
25. Exact integer accounting for uneven equal division and secretary residual.

## 20. Implementation boundary

TP-P0.3 is not implemented in `tandapay-core`. TP-P0.2 remains unchanged as an experimental model.

Before implementation:

- decide whether open items 4 and 5 require owner clarification or explicit implementation policy;
- produce the TP-P0.3 event/state schema;
- specify integer accounting and residual allocation;
- specify signature and role ingestion;
- then build historical simulations, the verifier CLI, and finally escrow contracts.


