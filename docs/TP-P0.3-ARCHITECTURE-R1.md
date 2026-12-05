# TP-P0.3 — Architecture Reconciliation and Frozen Design Baseline

**Status:** reconciled design baseline; implementation pending  
**Supersedes for architecture work:** TP-P0.2's fixed 36-day, single-escrow, overpayment model  
**Preserves:** TP-P0.2 as an experimental pilot profile only  
**Purpose:** reconcile the controlling charter documents, all nine Lucid tabs, the large Lucid edge-case chart, and the owner's clarifications before historical simulation, signature ingestion, verifier work, or escrow contracts.

## 1. Source authority

The following sources were reviewed:

1. `TandaPay Charter YouTube Communities v 1.0 (2).docx`
2. `TandaPay Technical Description.docx`
3. The complete `CHARTERS NEW!` corpus, including duplicate/versioned drafts and whiteboard images.
4. All nine tabs in `/tmp/lucid-text-extract.txt`.
5. The large Lucid chart at `https://lucid.app/publicSegments/view/38289525-78bb-49df-8140-6dc1b46dd9fd/image.png`.
6. The owner's clarifications in the architecture reconciliation conversation.

Where sources conflict, the owner's latest clarification controls. The Lucid Q&A annotations are treated as design rationale, not as finished prose, when they explicitly label a point unresolved.

## 2. Core principle: no claim-popularity vote

Claim validity is not a popularity contest. The protocol must not contain a generic majority-vote primitive.

Member participation is expressed through irreversible economic actions:

- pay the required next-period amount and finalize the claim;
- defect and exit;
- quit as an unpaid-invalid member;
- gracefully exit with notice.

The 12% threshold is a **consensus-fracture trigger based on member exits**, not a vote that declares a claim false. Whitelisting is a secretary/subgroup-leader quality gate, not a final validity verdict.

Lucid explicitly notes that claims should pay automatically while a member may sign a transaction to defect, rather than requiring a separate claim-authorization vote (`/tmp/lucid-text-extract.txt:227`). The owner's latest formulation is that the member simply "finalizes" payment; either implementation must preserve the same nonvoting economic semantics.

## 3. Calendar-based period model

A period is named for its Stage 2 calendar month.

| Stage | Calendar window | Required action |
|---|---|---|
| Stage 1 | Last 3 days of the previous month | Pay the required amount for the next period into the Next Period Escrow |
| Stage 2A | Days 1–15 of the current month | Secretary whitelists eligible claims |
| Stage 2B | Day 16 through month end | Community evaluates evidence and coordinates finalization/defection |
| Stage 3 | First 3 days of the following month | Finalize claim payment, refund non-covered exits, or defect |

A period is approximately 36 days because it crosses month boundaries. It is not a fixed 36-second/day increment.

At the calendar handoff:

- `Next` becomes `Current`;
- the old `Current` is the settling claim/refund escrow for Stage 3;
- there are always two active community escrows: `Current` and `Next`.

Sources: charter §2.12 and §4 (`TandaPay Charter YouTube Communities v 1.0 (2).docx.md:184–218`); owner clarification.

## 4. Escrows and savings ownership

### Community escrows

There are exactly two community escrows:

- **Current Period Escrow:** funds the current period's claim or queued refund obligation.
- **Next Period Escrow:** receives premiums for the following period.

Both escrows have the same coverage requirement.

### Individual savings

Each member has one individual savings account. There is no community savings pool and no subgroup savings pool.

"Subgroup savings" in older wording means only that the **individual savings accounts of remaining subgroup members** are the first accounts liable for a subgroup-caused shortfall. It does not create pooled subgroup ownership.

A savings account is full at **1.2× the original premium**. The Lucid payment diagram also records an initialization path where the first payment provisions 1.1× and later tops the account up to 1.2× (`/tmp/lucid-text-extract.txt:178–185`).

Sources: owner clarification; `/tmp/lucid-text-extract.txt:156,179–185`; large Lucid chart.

## 5. Membership and subgroup validity

- A valid subgroup contains 4–7 members.
- If defections or unpaid-invalid exits reduce a subgroup below four, the subgroup becomes invalid for the affected period.
- Members who paid into the invalid subgroup become **paid-invalid**.
- Paid-invalid members did not receive coverage and are refunded immediately.
- Paid-invalid members are not technically members for that period and may rejoin no earlier than the next premium period.
- A member who does not pay the required next-period amount becomes **unpaid-invalid** and is treated as having quit.
- A graceful exit must not make the exiting member's subgroup invalid. If it would, the exit requires secretary acknowledgment/reorganization handling.

Sources: charter §7.3; owner clarification; `/tmp/lucid-text-extract.txt:94–110`.

## 6. Required premium payment

The member sees one required amount, not two conceptually separate charges:

```text
required payment = current base premium share + individual savings replenishment
```

The base premium share is the amount needed for active valid members to meet the locked coverage requirement. Savings replenishment restores that member's individual savings account to its full 1.2× level.

The coverage requirement cannot change while the community is fractured. As members leave, the remaining members' base share rises. Savings depletion creates an additional replenishment charge, so the effective premium can rise sharply and can approach doubling after coordinated defection.

Sources: owner clarification; `/tmp/lucid-text-extract.txt:155–159,184–185`.

## 7. Claim finalization and defection

During Stage 1, paying the next-period required amount signals continued participation and authorizes the member's current-period funds to be finalized to the claim.

During Stage 3:

- a participating member finalizes payment;
- a defector refuses payment, exits permanently, and receives the refundable amounts associated with their exit;
- defection is irrevocable.

There is no separate majority vote on claim validity.

If fewer than 12% defect, consensus is preserved and the claim is deemed valid. If at least 12% defect, the community becomes fractured beginning the next period. The claim may still be paid if the coverage requirement is met; survival and recovery attest consensus, while collapse makes the claim invalid.

Sources: charter §4.5 and §8.1; Technical Description "TandaPay vs. Tribunal"; `/tmp/lucid-text-extract.txt:190–227`; owner clarification.

## 8. The two-shortfall waterfall

Coordinated defection can create two shortfalls within approximately six days.

### Shortfall 1 — Next Period Escrow

During Stage 1:

1. Intended defectors do not pay and become unpaid-invalid.
2. Their missing premiums create a Next Period Escrow shortfall.
3. If their subgroup falls below four, paid members in that subgroup become paid-invalid.
4. Paid-invalid premiums are refunded immediately, creating an additional Next Period Escrow shortfall.
5. Remaining valid members' individual savings cover the shortfall.

### Shortfall 2 — Current Period Claim Escrow

During Stage 3:

1. Defectors' current-period premiums are refunded rather than paid to the claimant.
2. The Current Period Escrow falls below the coverage requirement.
3. Remaining members' individual savings cover the claim shortfall.

The coverage requirement is a hard requirement in both cases. The next period cannot start, and the current period cannot end, until the relevant escrow meets the requirement or the community collapses.

Sources: owner clarification; large Lucid chart; `/tmp/lucid-text-extract.txt:149–161`.

## 9. Shortfall allocation order

For any shortfall:

1. Debit the individual savings accounts of the remaining members of the subgroup responsible for the shortfall, evenly and limited by available balances.
2. If those accounts are insufficient, divide the remainder across the other remaining community members' individual savings accounts.
3. If all available savings are insufficient, the secretary must inject external funds to cover the residual.
4. The secretary may not create a new in-protocol premium charge. Members' only protocol-level shortfall contribution is their savings account.
5. If the coverage requirement is still unmet at the end of the three-day window, the community enters terminal collapse.

Sources: `/tmp/lucid-text-extract.txt:65–67,91–93,140–163`; owner clarification.

The earlier Lucid Q&A option allowing the secretary to split a residual among members is superseded by the later annotation prohibiting in-protocol additional charges and by the owner's explicit instruction that the secretary must pay the difference directly.

## 10. Secretary duty and terminal collapse

The secretary's required duty is to cover personally any residual between:

```text
coverage requirement
```

and:

```text
available premiums + available individual savings
```

If the secretary fails to inject the residual before the Stage 3 deadline, the coverage requirement is violated.

The collapsed state is terminal:

- the community is insolvent;
- the smart contract rejects all transactions;
- amounts paid into the collapsed instance are refunded where possible;
- the instance becomes unresponsive;
- there is no recovery path.

The 50% membership-loss figure is not the smart contract's hard terminal rule. The only actual terminal condition is an unmet coverage requirement whose shortfall is not made up.

Sources: `/tmp/lucid-text-extract.txt:85–93,140–170`; owner clarification.

## 11. Refund queue and reset rule

Refund treatment depends on whether the member received coverage.

| Member outcome | Refund treatment |
|---|---|
| Paid-invalid | Immediate; not queued |
| Defector | Immediate; not queued |
| Unpaid-invalid/quit | No next-period premium was paid; current-period refund follows exit settlement |
| Covered member, no claim | Refund is queued |
| Graceful exit | Does not reset the queue |

The queue delay is 90 days. The clock resets whenever additional members are lost through defection or unpaid-invalid quit. A graceful exit does not reset it.

The large Lucid chart shows paid-invalid and defector refunds immediately while covered members' refunds are delayed, consistent with this rule.

Sources: owner clarification; `/tmp/lucid-text-extract.txt:191–227`; large Lucid chart.

## 12. Fracture recovery

A community enters fracture when cumulative defections reach at least 12% of membership.

While fractured:

- the coverage requirement is locked;
- no new members are added;
- refunds remain subject to the queue;
- additional member loss resets the stability clock.

TP-P0.3 uses **90 consecutive days without member loss** as the stability interval, following the Technical Description and the owner's 90-day queue/reset model. The charter's "three consecutive periods" wording is treated as an approximate description because three calendar-crossing periods are not exactly 90 days.

After 90 stable days, the community may return to the default state. The exact signed transaction that performs the state transition is an ingestion/contract integration detail, not a voting requirement.

Sources: Technical Description "Consensus Evaluation"; charter §8.4; `/tmp/lucid-text-extract.txt:221–222`; owner clarification.

## 13. Worked chart example

The large Lucid chart's 22-member example reconciles as follows:

- Coverage requirement: `$2,200`.
- Original premium: `$100`.
- Full individual savings: `$120`.
- Three members defect and do not pay the next premium.
- Their subgroup falls below four, so three paid members become paid-invalid.
- The first `$300` Next Escrow shortfall is covered by 16 valid members at `$18.75` each.
- The `$300` paid-invalid refund creates a second Next Escrow shortfall, covered by another `$18.75` from each valid member.
- The defectors' refunded current premiums create a `$300` Current Escrow shortfall, covered by the remaining members of the defectors' subgroup at `$33.33` each.
- The claimant receives the full `$2,200`.
- Valid members' savings fall from `$120` to `$82.50`; affected subgroup members' savings fall to `$86.67`.
- The next required payment includes both the higher base premium share and savings replenishment.

This is the concrete mechanism by which relatively small coordinated defection can cause a large premium increase.

## 14. Contradiction matrix

| Topic | Conflicting or simplified material | TP-P0.3 resolution |
|---|---|---|
| Timing | TP-P0.2 uses a fixed 36-day cycle; some Lucid notes ask when to increment a 30-day counter | Calendar Stage 1/2/3 windows; approximately 36 days, never a fixed increment |
| Authorization | TP-P0.2 uses signed finalize/refuse actions; one Lucid note proposes automatic payout plus signed defection | No voting. Economic finalize/defect semantics; exact UX may default to auto-finalize unless defect is signed |
| Escrows | TP-P0.2 has one premium escrow and subgroup overpayment | Two community escrows, Current and Next; no overpayment architecture |
| Savings ownership | Older wording says "subgroup savings" or "savings escrows" | One individual savings account per member; subgroup is only the first liability allocation unit |
| Shortfall allocation | Lucid explores secretary splitting residual among members | Subgroup savings, then other community savings, then secretary external injection; no new in-protocol charge |
| Savings target | Charter material does not specify the multiplier | Full savings = 1.2× original premium; initialization may provision 1.1× then top up |
| Paid-invalid refunds | TP-P0.2 does not model paid-invalid members | Immediate refund; not queued; no coverage received |
| Defector refunds | Early summary incorrectly generalized the 90-day queue | Immediate refund; not queued |
| Covered-member refunds | Charter says delayed to N+3; Technical Description says 90 days | 90-day queue; reset on defection or unpaid-invalid quit |
| Graceful exit | Lucid asks whether secretary or member marks it | Member marks intent; secretary acknowledgment required if subgroup validity is affected; no queue reset |
| Recovery | Charter says three periods; Technical Description says 90 days | 90 consecutive days without member loss |
| Collapse | Older material mentions 50% exit | Terminal only when coverage requirement remains unmet after all savings and secretary injection |
| Restart | Unclear in charter material | No restart; collapsed instance is terminal and unresponsive |
| Coverage requirement | Lucid asks whether it can change after exits | Locked while fractured; changes only after recovery |
| Claim validity | Voting language appears in draft material | No popularity vote; validity is attested through finalization, defection, survival, and recovery |

## 15. Required adversarial regression scenarios

The TP-P0.3 implementation must include at least:

1. Coordinated subgroup defection that drops a subgroup from six to three members.
2. Unpaid-invalid missing premiums plus immediate paid-invalid refunds in the Next Escrow.
3. Two shortfalls within six days: Next Escrow funding and Current Escrow claim payment.
4. Subgroup savings insufficient, requiring allocation to other community members' savings.
5. All savings insufficient, requiring secretary injection.
6. Secretary injection missing at the Stage 3 deadline, causing terminal collapse.
7. Premium increase caused by both higher base share and savings replenishment.
8. A small coordinated defection causing an effective premium increase approaching 2×.
9. Queue reset on defection.
10. Queue reset on unpaid-invalid quit.
11. Graceful exit without queue reset.
12. Paid-invalid and defector refunds immediate while covered-member refunds remain queued.
13. Coverage requirement remaining locked throughout fracture.
14. Recovery only after 90 consecutive days without member loss.
15. Calendar-month boundary, February, leap year, and 31-day month handling.
16. Post-defection period funding with exact integer rounding and explicit residual handling.

## 16. Implementation boundary

TP-P0.3 is not yet implemented in `tandapay-core`. The existing TP-P0.2 kernel remains unchanged and must not be represented as the TandaPay architecture.

Before implementation, the next artifacts are:

- a TP-P0.3 event and state schema;
- integer accounting rules for uneven division and residual allocation;
- signature/secretary ingestion contracts;
- historical grievance simulation inputs;
- a standalone verifier CLI;
- escrow contracts only after the reference kernel and adversarial scenarios pass.



