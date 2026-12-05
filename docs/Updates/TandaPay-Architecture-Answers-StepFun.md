# TandaPay Architecture: Authoritative Answers

Response to *Drive-Wide Architecture Research Query* · Prepared December 3, 2026

---

## How to read this document

**Governing source.** The owner, Joshua Davis, answered every contested rule directly on December 2–3, 2026. Those answers are cited as **[OD]** (Owner Decision record) and quoted verbatim, including his typos. Where an older document conflicts with [OD], the older document is superseded, and each conflict is listed under "Conflicting evidence." This document does not invent rules: every rule here is either an owner quotation or a document quotation. Where the owner's wording needs an operational reading, the reading is labelled **Reading** and is not presented as a quotation.

**Authority order** for anything that conflicts:
1. [OD] Owner decisions, Dec 2–3, 2026
2. 2025 operational and charter documents ([A1]–[A5])
3. Official Smart Contract Specification, May 31, 2024 ([S1])
4. Diagrams ([D1]–[D3]) and earlier notes
5. Archived Solidity code ([S9]), which records an implementation and is not the specification

**Source register.**
| ID | Source | Date | How it was read |
|---|---|---|---|
| [OD] | Owner decision record: Joshua Davis's written answers in a Claude working session | Dec 2–3, 2026 (America/Chicago) | Primary; quoted verbatim |
| [A1] | `Claim_validation_section_only.docx` (Claim Processing Timeline / TPTR "Rosetta Stone") | Created and modified Mar 9, 2025 | Read directly |
| [A2] | `simplified_claim_filing_process.docx` | Created Apr 24, 2025; modified Apr 25, 2025 | Read directly |
| [A3] | `Module_1_Roles_and_Responsiblities.docx` | No date in file metadata | Read directly |
| [A4] | `New_definitions_short.docx` (short form of *New – TandaPay Official Definitions*) | No date in file metadata; the Drive original has revisions from Mar–Apr 2025 | Read directly |
| [A5] | `TandaPay_Technical_Description.docx` | No date in file metadata | Read directly |
| [D1] | `first_five_diagrams.png` (NEW Smart Contract workspace, "First 5 Diagrams" page) | Authoring date unknown | Transcribed from image |
| [D2] | `payments_interpretation.png` ("Payments Interpretation" page) | Authoring date unknown | Transcribed from image |
| [D3] | `community_dynamics.png` (worked escrow and savings example) | Authoring date unknown | Transcribed from image |
| [S1] | *Official TandaPay Smart Contract Specification* | May 31, 2024 | Quoted via prior ChatGPT/Gemini research reports; not re-read here |
| [S4] | *TandaPay Smart Contract Spec Notes* | Jan 5, 2024 | Via prior reports |
| [S6] | *TandaPay SCHEDULE architecture integration* | Mar 2024; modified Jul 30, 2025 | Via prior reports |
| [S8] | *Smart Contract Planned Changes / Claimant Payout Relinquishment* | Aug 2024 | Via prior reports |
| [S9] | Archived `TandaPay.sol` (GITHUB.zip) | ZIP entry dated Jul 30, 2025 | Via prior ChatGPT report |
| [SA] | *Copy of Tandapay Security Audit and Change Review* | Oct 7, 2024 | Via prior Gemini report |

AI-generated syntheses (*Evidence Assessment*, *Incentive Audit*, *COMPLETE.pdf.md*) are not used as evidence.

---

## Corrected baseline

These lines replace the "Known baseline to verify" in the query.

| # | Original baseline | Status | Corrected rule |
|---|---|---|---|
| 1 | Periods are calendar-based (Stage 1 = last 3 days of prior month; Stage 2 = calendar month; Stage 3 = first 3 days of next month) | **Confirmed** | One period = one calendar month plus 3 days on each side. Consecutive periods overlap by 6 days. The period change is automatic. |
| 2 | Two community escrows, `Current` and `Next` | **Confirmed** | At month-end, Next becomes Current and the old Current becomes "last month," which is settled in Stage 3. |
| 3 | One individual savings account per member; no community or subgroup pool | **Confirmed** | |
| 4 | Valid subgroup = 4–7; below four is invalid | **Confirmed, made precise** | A subgroup is invalid if it does not have 4 paid members when the 72-hour premium window closes. |
| 5 | Paid-invalid members are refunded immediately | **Corrected** | Their premium is refunded, but they cannot withdraw anything until the period with the contentious claim has ended. Their savings are held until defector debits are finalized. |
| 6 | Non-payers become unpaid-invalid and quit | **Corrected** | Outside fracture, an unpaid-invalid member loses coverage for one period, may pay the next period to return, and is removed only after a second missed payment. Their subgroup or the Community Advocate may refuse their return. |
| 7 | Required payment = base premium share + savings replenishment, as one amount | **Confirmed** | |
| 8 | Coordinated defection can create two shortfalls within six days (Next escrow and Current claim escrow) | **Confirmed**, each with its own deadline | Premium window: 72 h, then a 24 h freeze, then termination. Claim window: 72 h, then a halt of up to 72 h, then termination. |
| 9 | Shortfall order: subgroup savings → community savings → secretary | **Corrected: depends on cause** | Defector shortfall: the defector's subgroup's savings first, then the community equally, then the secretary. Unpaid-invalid and paid-invalid shortfalls: the community equally, then the secretary. |
| 10 | Secretary may not impose a new in-protocol premium charge | **Confirmed** | The secretary may raise money outside the protocol and inject it. |
| 11 | CR is hard; unmet after the 3-day window → collapse | **Corrected: two deadlines** | Premium window: 72 h + 24 h freeze, then termination. Claim window: 72 h + up to 72 h halt, then termination. "NO EXCEPTIONS." |
| 12 | Collapse is terminal; the contract rejects transactions and becomes unresponsive | **Partly corrected** | Termination is permanent and no more premiums are accepted, but funds are not trapped. Members recover everything not owed to a claimant, and the claimant keeps whatever was finalized. |
| 13 | Paid-invalid and defector refunds are immediate; covered members' no-claim refunds are queued 90 days | **Corrected** | Defectors are paid all their funds immediately. Paid-invalid members wait (row 5). Refunds are queued only during fracture, for three periods, not 90 days. Normal refunds are available from the start of day 4 of each month. |
| 14 | Queue resets on defection or unpaid-invalid quit, not on graceful exit | **Corrected** | Quits and defections reset the three-period **recovery clock**; graceful exits and paid-invalid status do not. Queued refunds keep paying out on a rolling N−3 schedule regardless. |
| 15 | Claim validity is not decided by majority vote; members finalize or defect | **Confirmed, made precise** | Doing nothing auto-finalizes under a payment authorization signed in advance. |
| 16 | CR cannot change while the community is fractured | **Confirmed** | A fracture also stops a change that has been signed but has not yet taken effect. |

---

## 1. Period timing

**1. Answer**
- **Calendar months, not a fixed day counter.** A period is named for its calendar month. It consists of:
  - Stage 1: pay premiums, during the last 3 days of the previous month.
  - Stage 2: the calendar month itself. Days 1–15 are for whitelisting claims; day 16 to month-end is for community evaluation.
  - Stage 3: finalize or defect, during the first 3 days of the following month.

  A period therefore spans roughly 36 days, and consecutive periods overlap by 6 days.
- **Period change.** The change is automatic, by the calendar, and needs no signature from the secretary or anyone else.
  - At the end of the calendar month, Next becomes Current and the old Current becomes "last month."
  - The last-month escrow is settled during Stage 3 (days 1–3): it is paid to claimants, or kept by members until refund.
  - Refunds become available at the start of day 4.
  - If Stage 3 ends with the coverage requirement unmet, settlement is extended by a halt of up to 72 hours (see Q7).
- **Time zone.** Not fixed to UTC. The deployer agent that initializes a community's contract sets the time zone to that community's preference.
- **Reading:** the boundary is midnight at the end of the last calendar day, in the community's configured time zone.

**2. Exact evidence**
- [OD] "Period timing is: 1 period = 1 month"
- [OD] "periods are 3 days + one month + 3 days. Escrows overlap by 6 days."
- [OD] "A period change should be automatic. … Each period overlaps by 3 days with last month's period and 3 days with next months period."
- [OD] "Escrows are like feet, communities have two of them. Left, right, left, right… Escrows allow communities to 'take a step' from this month into next month. When escrows halt the communities run out of steps and the game ends"
- [OD] "Refunds are available at the start of day 4 on each calendar month."
- [OD] "TandaPay is decentralized time zones depend upon the communities use of a deployer agent (LLM) that initializes the smart contract for the community. That agent should respect the preferences of that community." / "Just because etherscan is UTC doesn't mean a deployer is UTC."
- [A1] "Period Handoff: Occurs at the end of a calendar month" / "At the end of the month handoff, the 'next month' escrow becomes the 'current month' escrow and the 'current month' escrow becomes 'last month' escrow."
- [A1] "Concurrent Escrows: Two premium escrows exist simultaneously, the current period escrow and the next period escrow."
- [A1] TPTR table: "March | Feb 26–28 | Mar 1–15 | Mar 16–31 | Apr 1–3"
- [A1] "NOTE TO LLM: A period is approximately 36 days because not all months are 30 days."

**3. Source and location**
- [OD]: answers dated Dec 2, 22:04 and 22:59, and Dec 3, 00:20.
- [A1]: *Critical Process Windows* and *Protocol Behavior During Period Transitions*.
- [A2]: *Stages of Claim Processing* table.

**4. Date:** [OD] Dec 2–3, 2026; [A1] Mar 9, 2025; [A2] Apr 25, 2025.

**5. Confidence:** **Confirmed.** The exact midnight boundary is a **Reading**.

**6. Conflicting evidence (superseded)**
- [S1]: "a TandaPay payment period lasts 30 days," with the secretary able to add a 31st day.
- [S9]: `advancePeriod() external onlySecretary`, with `willEndAt = block.timestamp + 30 days`.
- [S8]: time-based logic "does NOT occur automatically" and relies on maintenance transactions. This describes the implementation of the time, not the intended rule. How the contract achieves automatic transitions is an implementation question for developers.
- [S1] retired the old escrow only after day-4 refunds; [A1] renames at month-end. Both hold together: the rename happens at month-end, and settlement in Stage 3.

---

## 2. Savings account

**1. Answer**
- **Full savings = 1.2 × the original premium.**
  - "Original premium" means coverage requirement ÷ number of members at the time the coverage requirement was last set.
  - The target does not rise as members leave. It changes only when the coverage requirement changes.
  - When premiums rise after departures, the base premium (CR ÷ current members) rises, but the savings target stays at 1.2 × the original premium.
- **Required payment** is one amount: base premium plus whatever tops savings back up to the target.
  - An overpayment refunds the excess.
  - An underpayment is refunded in full and treated as not paid.
- **First payment.**
  - *Community initialization:* the first period has no coverage, and the payment (1.1 × premium) goes entirely to savings. The second payment is the premium plus the remaining top-up to 1.2×.
  - *A member joining an existing community:* if they pay the premium plus full savings within the 72-hour window, they are covered from their first period. If they lack the funds, they may pay into savings during their first month, without coverage, and become covered afterwards.

**2. Exact evidence**
- [D1] "The Savings Account needs to have 1.2x the original premium to be considered 'Full'"
- [D1] "Each individual community member has their own savings account"
- [D1] flowchart: "Is First Period? → Yes → Payment should fill savings escrow with 1.1x the Premium"
- [D1] flowchart: "Too Little? → Refund entire amount to user, act as if they didn't pay"; "Too Much? → Refund Excess Amount"
- [S1] "The savings account requirement is defined as 120% of the coverage requirement, divided by the number of members at the time the coverage requirement is set. It does not change dynamically as individuals exit the community"
- [OD] "A new member is expected to understand that to become a fully covered member of the community who is eligible to receive coverage they must not only pay a premium but also fund their savings account. If they don't have those funds then they may pay into their savings account during the first month prior to receiving coverage."
- [OD] On whether a new member paying the premium plus full savings is covered in their first period: "So long as they pay it within the 72 hour premium payment window? Yes."
- [OD] "if 18% of members defected and 4% of members became paid-invalid … then premiums will double as a result of savings accounts needing to be replenished in the next premium cycle."

**3. Source and location**
- [D1]: payment flowchart and the sticky notes beside it.
- [S1]: *Premiums Payment Window → Calculating Savings Account Requirements*.
- [OD]: Dec 2, 23:44 and Dec 3, 00:02.

**4. Date:** [OD] Dec 2–3, 2026; [S1] May 31, 2024.

**5. Confidence:** **Confirmed.** The amount required during a newcomer's savings-only first month (1.1× or the full 1.2×) is **unresolved** (Open item 9).

**6. Conflicting evidence (superseded)**
- [S9]: `saAmount = basePremium + (basePremium*20/100)`, recalculated from the current `basePremium`. This contradicts the fixed target and is an implementation defect.
- [S1]: a new member *must* pay 11/12 of the savings target with no coverage. [OD] makes immediate coverage available when the full amount is paid.
- [S6] / Feb 2025 note: a newcomer holds funds in their own wallet until able to pay. Superseded by [OD].
- [S4] / Jan 2024 notes: a separate overpayment escrow. Superseded by the single individual savings account.

---

## 3. Shortfall allocation

**1. Answer.** The order depends on what caused the shortfall.

| Cause | Escrow affected | Who pays, in order |
|---|---|---|
| **Defector** (withheld payment to a claimant) | Claim escrow (Stage 3) | (1) The remaining members of the defector's subgroup, from savings, until drained. (2) All valid community members equally. (3) The secretary. |
| **Unpaid-invalid** (missed premium) | Next escrow (Stage 1) | (1) All valid community members equally. (2) The secretary. |
| **Paid-invalid refund** (premium returned because the subgroup fell below 4) | Next escrow | (1) All valid community members equally. (2) The secretary. Paid-invalid members themselves are excluded. |

- **Paid-invalid members:**
  - They are **not** debited for the next escrow's shortfall, because they are not covered next period.
  - They **are** debited, during Stage 3, for defectors in their old subgroup, unless they defect themselves.
  - If they defect, they take their savings and premium and are removed.
- **Rounding:** the secretary covers every remaining shortfall, so rounding leftovers fall to the secretary. The coverage requirement must be met exactly.
- **Below zero:** savings cannot go negative. A member's savings can be drained to zero, and anything uncovered then falls to the secretary.

**2. Exact evidence**
- [OD] "Defector shortfalls produce subgroup penalties that first drain the remaining subgroup members savings and THEN go on to be equally divided amongst all members of the community once the subgroup members have no funds remaining in their savings accounts."
- [OD] "Unpaid invalid shortfalls produce community wide penalties that deduct from everyone's savings equally (I think, I can't remember)." [D3] below confirms the community-wide split for paid-invalid refunds. For unpaid-invalid shortfalls, [S1] gives the same community-wide rule (per the prior research reports).
- [OD] "When they became paid invalid their premium was returned to them, their savings account CANNOT be debited for shortfalls in the pay next month's premium coverage requirement because they are not a member of the community."
- [OD] "their savings account WAS deducted to compensate for their subgroups members failure to uphold their pledge"
- [OD] "Secretary covers remaining shortfalls."
- [OD] "But the coverage requirement is absolute. A community CANNOT obtain coverage unless it meets the coverage requirement NO EXCEPTIONS."
- [D3] Subgroup 1: "$18.75 deducted from savings to make up for shortfall generated by paid-invalid users"
- [D3] Subgroup 2: "$(50 + 18.75) = $68.75 deducted from savings. $50 to cover defector shortfall, $18.75 to cover paid-invalid refund"
- [D3] Subgroup 4: "1 member defects, remaining 3 have $33.33 deducted from savings to make up the shortfall"
- [D3] note: "Since these guys defected, the shortfall generated will be covered by the savings accounts of their remaining subgroup members."
- [S1] "If this shortfall is too great such that the subgroup's savings accounts cannot be deducted evenly to cover it, or in the case that all of the subgroup members defected, this excess shortfall is spread among the entire community."
- [S12] diagram node 71: "savings will go negative which is not permitted."

**3. Source and location**
- [OD]: Dec 2, 22:59.
- [D3]: Day 33 panel and its "Here is how the math works out" note.
- [S1]: *Dynamics of the Payment Process*.
- [S12]: *New TandaPay Account Rework.drawio*, node 71.

**4. Date:** [OD] Dec 2, 2026; [S1] May 31, 2024; [D3] unknown.

**5. Confidence:**
- Allocation by cause: **Confirmed** ([OD] plus the [D3] worked example).
- Rounding to the secretary: **Probable**. It follows from "Secretary covers remaining shortfalls."
- Whether savings are debited automatically or only when the secretary triggers it: **Probable automatic** (Open item 5).
- What happens when a member's equal share exceeds their balance: **Unresolved** (Open item 6).

**6. Conflicting evidence (superseded)**
- [S1] *Secretary Divides Shortfall*: an optional secretary transaction that caps each member's deduction at the lowest balance. The [OD] wording ("drain," "equally divided") describes automatic penalties instead.
- [S9]: `withdrawClaimFund` accepts a deficit below 10,000 token units. This contradicts "NO EXCEPTIONS."
- [S9]: `divideShortfall` charges the residual to the secretary. This is consistent with [OD].

---

## 4. Secretary injection

**1. Answer**
- **Only the secretary can inject.** Nobody is legally obliged to fund a residual. If it isn't funded by the deadline, the community terminates.
- **The funds may come from outside the protocol**, such as personal funds or crowdfunding from members off-protocol. The secretary may not levy an in-protocol charge.
- **The secretary does not have to fund the whole shortfall personally.** Savings are drained first, by the rules in Q3, and the secretary covers only the residual.
- **Escrows and deadlines:**

| Window | Escrow | Deadline to inject |
|---|---|---|
| Premium window (Stage 1, 72 h) | **Next** escrow | Within the 24-hour freeze after Stage 1 closes. If still unmet, the community terminates. |
| Claim finalization (Stage 3, 72 h) | **Current** (claim) escrow | During a halt of up to 72 hours after Stage 3 closes. If still unmet, the community terminates. While halted, members can do nothing else until the claimant is paid in full. |

**2. Exact evidence**
- [OD] "If the coverage requirement is not met in that time and the value in the savings escrows are insufficient there is a temporary freeze for 24 hours. Only the secretary can compensate for this shortfall during this time."
- [OD] "If the coverage requirement is not met at the end of those 24 hours the smart contract TERMINATES the community and no more premiums can be received."
- [OD] "Until the system pays the claimant the full value of their claim … the smart contract halts until funds are injected by the secretary. They have more than 24 hours time to find these funds."
- [OD] "the community cannot remain in a halt state forever, give them another 72 hours I guess." On whether an unresolved halt then terminates: "Yes."
- [OD] "They will however be required to finalize payment to the claimant before they can interact further with any smart contracts in the system."
- [D1] node 161: "The secretary may not request additional money from the members. The members ONLY have the ability to make up a shortfall from their savings accounts. If the savings accounts can't cover it, then the secretary must find a way to raise the funds to inject into the system outside of the protocol."
- [D1] node 162: "Keep it simple: they can either divide it or pay it, but if they do the division and there is still some debt leftover, they would have to pay it (otherwise community collapse)"

**3. Source and location**
- [OD]: Dec 2, 22:29 and 22:59.
- [D1]: Q&A panel beside "Overview of the claim processing window."

**4. Date:** [OD] Dec 2, 2026; [D1] unknown.

**5. Confidence:** **Confirmed.**

**6. Conflicting evidence (superseded)**
- [S1] *Secretary Injects Funds*: injection only into the claim payout, only during days 1–3, and reverted if there is no claimant. There was no route to inject into the Next escrow; [OD] adds the 24-hour freeze for it.
- REWORK notes (Jan 2024) and [D1] earlier panels: a "HALT"/"freeze" with no time limit. [OD] imposes hard time limits.

---

## 5. Refund queue

**1. Answer**
- **Queuing applies only during fracture.** Outside fracture, a refund is available from the start of day 4 of the next calendar month, about 6 days after the next premium was due. Members are expected to leave it in their wallet for the next autopay.
- **During fracture, the delay is three periods, not 90 days.** In month N, a member receives the queued refund from month N−3. This rolling release continues for as long as the fracture lasts.
- **All of a member's queued refunds are released at once** when either:
  1. that member leaves the community by any route, or
  2. the community leaves fracture by surviving three periods with no quits or defections (Q6).
- **What resets:** quits and defections reset the three-period **recovery clock**. Graceful exits and paid-invalid status do not. A reset does not change the age of refunds already queued; the N−3 release continues.
- **Refunds on exit:**
  - **Defectors:** paid all their funds in the system immediately.
  - **Paid-invalid members:** their premium is refunded, but they cannot withdraw anything until the period holding the contentious claim has ended. Their savings are held until defector debits are finalized; if they then choose not to continue, they receive whatever savings remain.

**2. Exact evidence**
- [OD] "ok recovery period is three periods"
- [OD] "Refunds are ONLY queued during a fracture"
- [OD] "Refunds are ALWAYS queued for three periods but as soon as: 1. A member exists the community through any mechanism 2. The community exists the fractured state by surviving for 3 periods without any quits or defections. All queued funds are returned back to members." In context, "ALWAYS" refers to fracture.
- [OD] "Can fractures last longer than 3 periods? Yes, if members quit (do not gracefully exit) or defect then yes the clock is reset. No matter what members always receive their queued refund from month N-3 on month N."
- [OD] "So the quickest one can receive a refund from escrow 1 is 6 days after escrow 2 required payment. It is assumed that the member will leave that refund in their wallet so that it can be deducted via autopay for next period."
- [OD] "Defectors should be paid IMMEDIATELY all of the funds they have in the system, they are out."
- [OD] "Paid-invalid members are unable to withdraw funds until after the current period (where the contentious claim exists) terminates."
- [OD] "their savings account is held until defections from the contentious period are finalized. Once their savings accts have been correctly debited … if they do not wish to continue they are eligible to receive the remaining funds they have in savings."
- [A1] "Refund Issuance: refunds are issued for premiums paid for the previous period if there are no claims during stage 3 of the period"
- [D2] the question "Do we just refund them everything that was queued all at once?" is answered by [OD]: all at once on exit or recovery, otherwise N−3 rolling.

**3. Source and location**
- [OD]: Dec 2, 22:29 and 22:59; Dec 3, 00:02 and 00:20.
- [A1]: *Protocol Behavior During Period Transitions*.
- [D2]: queuing sticky notes.

**4. Date:** [OD] Dec 2–3, 2026; [A1] Mar 9, 2025.

**5. Confidence:** **Confirmed.**

**6. Conflicting evidence (superseded)**
- 90 days: *Queuing: TandaPay protocol information* (Mar 2025), [A2] ("90-day penalty period"), [A4], [A5].
- [S1]: defector refunds paid "on day 4." [OD] says immediately.
- [S9]: rolling `periodId − 3` release, with no flush of everything on recovery. [OD] adds the all-at-once release.
- [S4]: refunds withheld until the stability timer succeeds. [OD] has N−3 maturing continuously.
- Baseline: "paid-invalid refunds are immediate." [OD] holds withdrawal until the contentious period ends.

---

## 6. Fracture recovery

**1. Answer**
- **Trigger:** a fracture begins when **12% or more** of members defect. This is measured **per period**, across all claims in that period, not per claim.
- **Recovery:** three consecutive periods with no quits and no defections. It is not 90 days.
- **During fracture:**
  - The coverage requirement cannot change.
  - No new members can be added.
  - Refunds are queued (Q5).
- **Signed transaction to exit fracture:** none. Period changes are automatic, and recovery happens when the third stable period completes. No signer is designated.

**2. Exact evidence**
- [OD] "ok recovery period is three periods"
- [OD] "The community exists the fractured state by surviving for 3 periods without any quits or defections."
- [OD] "Greater than or equal to 12% of members defect produces a fracture. This is reasonable."
- [OD] "TandaPay actually DOES NOT provide any discernment as to which claim was invalid in the event that two claims are approved for payment in the same period."
- [OD] "A period change should be automatic."
- [OD] "In the event of a fracture however the coverage requirement cannot be changes until the community exists the fractured state."
- [S1] "To exit the fractured state and return to the default state, the community must exhibit three consecutive periods of stability."
- [D2] "Upon having 3 periods of stability, the users are removed from fractured mode and placed back into default mode"

**3. Source and location**
- [OD]: Dec 2, 22:04 and 22:29; Dec 2, 23:31 and 23:44; Dec 3, 00:20.
- [S1]: *The State Machine → Fractured State*.
- [D2]: queuing notes.

**4. Date:** [OD] Dec 2–3, 2026; [S1] May 31, 2024.

**5. Confidence:**
- Three periods, ≥12%, and per period: **Confirmed**.
- No exit signature: **Probable** (a period change is automatic).
- The 12% denominator: **Unresolved** (Open item 4).

**6. Conflicting evidence (superseded)**
- 90 days: [A2], [A4], [A5], Queuing doc, Sept 2024 chat.
- Threshold:
  - ">12%": [S1], [A5] "more than 12%"
  - "greater than 10%": Queuing doc
  - "≥10%": COMPLETE.pdf.md
- [D2] "Note: There should be some additional transaction signed to take them off of fractured mode" was a proposal that was never adopted.
- [S9] `advancePeriod` limited to the secretary. Superseded by automatic transitions.

---

## 7. Collapse (termination)

**1. Answer**
- **Terminal conditions confirmed by the owner:**
  1. **Premium window:** the coverage requirement is unmet after the 72-hour Stage 1 and savings are insufficient. A 24-hour freeze follows, during which only the secretary can cure it. If still unmet, the community terminates.
  2. **Claim window:** defectors leave the claim escrow short after the 72-hour Stage 3. Savings are debited, and the contract halts until the secretary injects. If still unmet after a further 72 hours, the community terminates.
- **The two windows are treated differently on purpose.** Next month's premiums are paid before last month's contentious claim is finalized. A community that meets its coverage requirement has chosen to continue, but must pay the claimant before doing anything else.
- **The 50% figure is a rule of thumb, not a contract rule.** The only trigger is an unmet coverage requirement. The owner's estimates of when communities fail are illustrative and are not enforced:
  - payment fails above roughly 25% defection;
  - about 99% of communities die within 30 days of a first wave of defections.
- **Restart is impossible.** Termination is permanent, and no more premiums can be accepted.
- **Funds on termination:**
  - The money is handled as if every member quit: everything committed to escrows that isn't owed to a claimant is returned.
  - The claimant keeps everything already finalized toward the claim.
  - Only defectors get premiums back from an escrow that owes a claim.
- **Not settled:** a secretary-triggered manual collapse ([S1]), activating the Emergency Defense Fund (Aug 2024), and zero valid members ([S9]). See Open item 7.

**2. Exact evidence**
- [OD] "The 50% rule is a 'rule of thumb' but the correct rule is 'coverage requirement unmet' = HALT"
- [OD] "Halting is permanent when it comes to the coverage requirement being unmet at the end of the 72 + 24 hour final window"
- [OD] "Halting is not immediately permanent when it comes to the 72 hour finalizing claim window but the community cannot remain in a halt state forever, give them another 72 hours I guess."
- [OD] on termination after the extra 72 hours: "Yes. The point of TandaPay is to terminate communities that cannot reach consensus, there does not exist any leniency for the only proxy that TandaPay has for the existence of collusion to pay an invalid claim."
- [OD] "Why two different standards? Because the community pays premiums for next months coverage PRIOR TO finalizing the contentious claim associated with last months coverage. … If the coverage requirement was met and a sufficient number of members remain that want to continue then the system should not force them to disband."
- [OD] "When a community terminates all members are marked as 'quit' … whatever funds they have committed to escrows that do not belong to a claimant are returned to them."
- [OD] "If a community terminates it is EQUIVALENT TO every member quitting in terms of what happens with the funds, it doesn't mean that they are the exact same thing."
- [OD] "the claimant is still entitled to any funds that were finalized toward their claim. The only people who get their premiums back from an escrow required to pay a claim are defectors."
- [OD] "payment to the claimants is virtually guaranteed unless the number of defectors exceeds 25% of the total number of community members."
- [D1] node 71: "The 50% thing is not a hard rule for the smart contract, the only actual terminal condition is that the coverage requirement is violated and the shortfall is not made up"

**3. Source and location**
- [OD]: Dec 2, 22:04, 22:29, 22:59 and 23:31; Dec 2, 23:44.
- [D1]: Q&A panel beside "Overview of the TandaPay Smart Contract States."

**4. Date:** [OD] Dec 2–3, 2026; [D1] unknown.

**5. Confidence:**
- Both deadlines, no 50% rule, no restart, and the funds rules: **Confirmed**.
- Manual collapse, Emergency Defense Fund and zero valid members: **Unresolved** (Open item 7).

**6. Conflicting evidence (superseded)**
- ">50% loss terminates": [A4] *Potential for Community Collapse*, [A5] *Resolution*, the Mar 2024 diagram notes, a Mar 2025 chat, and the [D1] early flowchart ("If more than 50% exit the community, that is always a terminal condition").
- [S1] "Any transactions are reverted." [OD] has funds returned after termination, consistent with [SA]'s `emergencyRefund` and `withdrawRefund` staying callable.
- [A4]: "If the Community collapses in a fractured state the claim is deemed to be invalid." The claimant still keeps finalized funds under [OD].
- [S1]: one deadline, at the end of the claims window. [OD] has two deadlines.

---

## 8. Member authorization

**1. Answer**
- **Stage 3 (claims): payment is the default.** Each member has three outcomes:
  1. sign **finalize**;
  2. sign **defect**, leaving the community with all their funds immediately;
  3. **do nothing**, which auto-finalizes at the end of 72 hours.

  The authorization for auto-finalizing is signed in advance, so it still works if the member is offline or has uninstalled the app.
- **Stage 1 (premiums): not paying is the default.** Each member has these outcomes:
  - pay manually;
  - autopay succeeds, if funds are in the wallet;
  - autopay fails, or the phone is offline or the app uninstalled, and the member becomes unpaid-invalid.
- **Defection needs no warning, notice or subgroup-leader acknowledgment** on-chain.
- **Off-chain charter steps come before whitelisting**: the secretary's review, a writeup, and a subgroup-leader vibe-check. These govern whitelisting, not individual payment.
- **No vote ever decides claim validity.** It is decided by each member's payment or defection. The claim award splits the period's coverage requirement equally among all whitelisted claimants.

**2. Exact evidence**
- [OD] "By default the system will auto-finalize for that person if they do nothing at the end of 72 hours. This means that there is some transaction they previously signed that authorized the payment of a claimant in the event that they failed to sign a transaction that says 'finalize'"
- [OD] "3. Member does nothing but failure to defect releases funds the same as if they finalized payment to a claimant. This should NOT require the phone to sign a new authorization because what if they uninstalled the app?"
- [OD] "4. Member's phone is offline or the app is uninstalled is equivalent to 'autopay fails'"
- [OD] "There is something called 'autopay' which I think should be permitted so long as funds exist in the policyholders wallet."
- [OD] "Defectors should be paid IMMEDIATELY all of the funds they have in the system, they are out."
- [OD] "A claimant is only able to receive the sum total of all premiums divided by the number of claimants."
- [D2] "Note: actually, claims should be paid automatically with the user being able to sign a transaction to defect, rather than authorizing a claim. [+1, +3] is when they may defect"
- [A2] "Individual Finalization (First 3 Days of the Next Month) … Finalize Payment … Defect: Withdraw their premium and permanently exit the Community."
- [A3] "Final claim validation (payment vs. defection) is determined by individual Policyholder decisions."

**3. Source and location**
- [OD]: Dec 2, 22:29; Dec 2, 23:31 and 23:44; Dec 3, 00:20.
- [D2]: teal note.
- [A2]: *Claim Validation Process* §4.
- [A3]: *Updated Must-Verify Checklist*.

**4. Date:** [OD] Dec 2–3, 2026; [A2] Apr 25, 2025.

**5. Confidence:** **Confirmed.**

**6. Conflicting evidence**
- [A4] "Finalizing a claim transfers the policyholder's premium … immediately." This is compatible, as one of the three outcomes, but it doesn't mention auto-finalization.
- [D2] early proposal "A user either pays next period's premium or they defect" was superseded by the teal note and [OD]. Whether paying next period's premium and then defecting is possible is Open item 1.
- The vibe-check rule differs between documents: majority in [A2] steps, supermajority in [A2] validation and [A5], and "do not override" the secretary in [A4]. This is a charter rule, not a contract rule, and is Open item 10.

---

## 9. Coverage requirement changes

**1. Answer**
- **Who:** only the **secretary**, by signing a transaction.
- **Voting:** a vote may happen in the app to unlock the signing screen, but there is **no voting in the smart contract**. The contract does not check whether a vote took place.
- **When:**
  - It can be signed only when the community is not fractured.
  - It takes effect no sooner than 15 days after signing, and only if the community is still unfractured at that time.
  - If no claim has been whitelisted that month, it may take effect at the coming month-end even if that is less than 15 days away.
  - Once signed, only a fracture can stop it.
- **What changes:** the base premium and the 1.2× savings target are both recalculated from the new coverage requirement (Q2).
- **Reading, as an operational rule:** a change takes effect at the first premium window that is at least 15 days after signing. It takes effect at the very next window if no claim has been whitelisted in the current month. It is cancelled if the community is fractured at the effective time.

**2. Exact evidence**
- [OD] "When there is no fracture of consensus the secretary can sign a transaction BUT so as to prevent gaming of the system this change does not go into effect for a period of time no shorter than 15 days and it is contingent on the community to be in an unfractured state when the change takes effect. This effectively means that unless the coverage requirement is changed PRIOR to whitelisting a claim it will not affect the coverage requirement at the end of that calendar month."
- [OD] "Now if there is no claim whitelisted in that period could it still be changed less than 15 calendar days prior to the payment of premiums? Yes I believe this should be permitted since there is no risk that this change is an attempt to game the system"
- [OD] "Once a coverage-requirement change transaction is signed the only thing that can prevent it would be a fracture, it takes place within 15 days provided there is no fracture or within that same month provided there is no claim whitelisted in that month."
- [OD] "Ultimately only the secretary's signature effects this change but could there still be a vote in the app to enable the GUI to permit the signing of such a transaction? Sure. But this is NOT smart contract logic."
- [OD] "Point is KEEP VOTING OUT OF THE SMART CONTRACT. Voting in GUI ok."
- [S1] "Within the TandaPay app … a vote will be conducted and the secretary will be presented with an option to sign … no voting logic is actually included in the smart contract itself."

**3. Source and location**
- [OD]: Dec 3, 00:02 and 00:20.
- [S1]: *Transactions → The coverage requirement is changed*.

**4. Date:** [OD] Dec 3, 2026; [S1] May 31, 2024.

**5. Confidence:** **Confirmed.** The operational rule is a **Reading** of the three [OD] statements.

**6. Conflicting evidence (superseded)**
- [S1]: "No claim has been whitelisted yet during this period"; the change takes effect the following period. [OD] replaces this with the 15-day rule.
- [S6] Item 9: "Between the 1st and 15th day of the period." Superseded.
- [A4] *Zero-Reserve §4*: "cannot be easily changed until a new member is added." Superseded.
- [S9] `updateCoverageAmount` writes to the current period immediately, with no guards. This is an implementation defect.
- "Cannot be changed without a community vote" (Dec 2022 Q&A; COMPLETE.pdf.md §16). The vote is in the app only.

---

## 10. Graceful exit

**1. Answer**
- **Allowed only if the member's subgroup still has 4–7 members after they leave.** An exit that would drop a subgroup below four cannot be graceful.
- **Notice:** 15 days before the next premium window. This lets the next period's premium be recalculated. During fracture the coverage requirement cannot change, so the remaining members' premiums rise.
- **Final period:**
  - The member pays their last premium and is covered for that period.
  - They may report an incident from that period, which is normally whitelisted in the next month and paid from the next escrow, which they didn't fund. Whitelisting is at the secretary's discretion.
  - They remain bound by their pledge to the charter for any claim finalized while they are a member: pay valid claims, defect on invalid ones.
- **Consequences:**
  - A graceful exit does not reset the fracture clock.
  - It creates no shortfall.
  - The member's queued refunds are released on exit.
- **Who signs:** the member marks the exit themselves ([D1] node 112). [D1] also has the secretary co-mark exits that invalidate a subgroup, but under [OD] such an exit cannot be graceful at all. Whether the Advocate or secretary must acknowledge an ordinary graceful exit is Open item 8.
- **Reading:** an exit that would invalidate a subgroup is handled under the ordinary rules. The departing member is unpaid-invalid outside fracture, or a quit during fracture. The remaining members become paid-invalid if fewer than 4 have paid when the window closes.

**2. Exact evidence**
- [OD] "A graceful exit requires that after that member leaves a community still has no fewer than 4 and no more than 7 members." Later corrected: "I misspoke, a subgroup yes not a community."
- [OD] "They must give notice. I think 15 days before the next premium is correct. Normally this permits the smart contracts to recalculate the coverage requirement for the next period. In the event of a fracture however the coverage requirement cannot be changes until the community exists the fractured state."
- [OD] "If a member pays for coverage in a given period they have the full right to report a claim to the secretary if it occurs within that period."
- [OD] "Yes rather ironically it was never possible to have premiums paid in a given month to provide coverage for incidents that occured within that same month. … The existing architecture is the best compromise I've found."
- [OD] On a departed member being paid as claimant: "If they can get their claim whitelisted YES. Is there an absolute requirement that the secretary whitelist their claim? No there is not."
- [OD] "They must uphold their pledge to the charter itself, not to any community member. ALL VALID CLAIMS which have been whitelisted MUST be paid."
- [OD] "if members quit (do not gracefully exit) or defect then yes the clock is reset."
- [D1] node 112: "If they want to gracefully exit and it wont cause their subgroup to become invalid, they can just gracefully exit by marking themselves"
- [D1] "User Gracefully Exits: An individual who pays their last premium, communicates with the secretary, and exits the community with no ill-will."
- [S4] "There is no shortfall if a policyholder does a graceful exit"
- [A1] "Standard claims: Any incident which occurs outside the first three days of the month … must whitelist the claim in the month after the claim occurs." / "Maximum Incident-to-Whitelist Time: 36 days … (no exceptions are ever permitted)."

**3. Source and location**
- [OD]: Dec 2, 22:59; Dec 2, 23:31.
- [D1]: exit classification Q&A.
- [S4]: *Fracture Mode*.
- [A1]: *Notes on claim processing*.

**4. Date:** [OD] Dec 2, 2026; [A1] Mar 9, 2025; [S4] Jan 5, 2024.

**5. Confidence:**
- The size condition, notice period, coverage in the final period, and no clock reset: **Confirmed**.
- Signing mechanics and when savings are returned: **Unresolved** (Open item 8).

**6. Conflicting evidence (superseded)**
- [S4]: "being marked as leaving by the secretary." The member self-marks under [D1].
- [D1] node 112: a secretary co-mark lets an exit that invalidates a subgroup count as graceful. [OD] forbids such exits as graceful.
- [S1] lists no graceful-exit transaction; [S6] Item 11 is empty. The function is missing and needs to be specified.
- [S1]/[A2]/[A4] wording "no member leaves" made no exception for graceful exits. [OD] keeps the exception.

---

## 11. Terminology

**1. Answer.** The terms were not used consistently before. This is the frozen glossary:

| Term | Definition | Status |
|---|---|---|
| **Valid** | Paid the premium within the 72-hour window, in a subgroup with 4–7 paid members, and covered for the period. | Current |
| **Paid-invalid** | Paid, but the subgroup had fewer than 4 paid members when the window closed. Exists only because a defector or an unpaid-invalid member was in the subgroup. The premium is refunded; there is no coverage for one month; savings are held until the contentious period's defector debits are finalized. Must be placed in a new subgroup before the next premium window, with the receiving subgroup leader's approval. If the member doesn't continue, they receive their remaining savings. Does **not** reset the fracture clock. | Current |
| **Unpaid-invalid** | Didn't pay, including when autopay fails or the phone is offline. No coverage for that period. Outside fracture, may pay the next period to return, unless the subgroup or the Community Advocate refuses; removed after a second consecutive miss. | Current |
| **Quit** | Left the community without a graceful exit, including not paying during fracture (formerly "leave"). Resets the fracture clock. All of the member's funds not owed to a claimant are returned. | Current. Merging in "leave" is **provisional**. |
| **Leave** | Formerly: didn't pay during fracture. | **Obsolete**, merged into "quit" (provisional) |
| **Defector** | Signed a defect transaction in Stage 3. Receives all their funds immediately and is permanently out. Defectors are classified by one factor: how many others defected with them and whether the community collapsed. | Current |
| **Honest defectors** | Defect together; ideally their defection fractures consensus and terminates communities that approve invalid claims. | Current |
| **Selfish defector** | Defects alone, or with too few others to matter. | Current |
| **Graceful exit** | Gave notice, paid the final premium, subgroup stays at 4–7 members. No shortfall and no clock reset. | Current |
| **Terminated** | A community whose coverage requirement went unmet past a deadline. Funds are handled as if every member quit; this is not the same status as "quit." | Current. Replaces "collapsed" as the outcome term. |
| **Current / Next / Last-month escrow** | The two overlapping premium escrows. Current becomes "last month" at month-end and is settled in Stage 3. | Current |
| **Loyalist, Skipped, Deadbeat, Overpayment escrow, Human ATM, Loan repayment** | Older terms. | **Obsolete** |

**2. Exact evidence**
- [OD] "Paid invalid members ONLY exist if: 1. a defector was in that members subgroup 2. An unpaid invalid member was in that members subgroup. Therefore paid invalid members are a downstream correlated symptom of the disease rather than the cause."
- [OD] "The reason an additional penalty is imposed on the group i.e. extension of the fracture period by resetting the clock needed to survive without any losses is caused by those who quit."
- [OD] "A subgroup becomes invalid as soon as it does not have 4 members by the time the 72 hour window when premiums are to be paid ends."
- [OD] "Paid invalid members are without coverage for one month. They must be placed into a new subgroup by the time the next months premiums are to be paid"
- [OD] "Unpaid invalid doesn't have to be final, but it may be final if a subgroup doesn't want that member or if a community leader doesn't want that member."
- [OD] On quit and leave: "They are equivalent I think but it's been more than 15 months since I've worked on this so I can't quite remember."
- [OD] "Selfish defectors are classified by one factor only, how many others defected with them and did the group collapse as a result. Honest defectors always defect together, ideally their defections guarantee the fracture of consensus and the termination of communities that approve invalid claims."
- [OD] "If a community terminates it is EQUIVALENT TO every member quitting in terms of what happens with the funds, it doesn't mean that they are the exact same thing."
- [S1] "During the default state, if an individual fails to pay their premium, they are marked as unpaid-invalid … a grace period is granted"

**3. Source and location**
- [OD]: Dec 2, 22:29 and 23:31; Dec 2, 23:44; Dec 3, 00:02 and 00:20.
- [S1]: *Community Member Status Definitions*.

**4. Date:** [OD] Dec 2–3, 2026.

**5. Confidence:** **Confirmed**, apart from the quit/leave merge, which is **probable** (Open item 2).

**6. Conflicting evidence (superseded)**
- [S1] and Mar 2024 notes: "Quit" means a paid-invalid member who fails to regroup. [OD] says paid-invalid members do not cause the clock reset.
- Baseline: "unpaid-invalid and quit." [OD] gives unpaid-invalid a grace period.
- Design Document (Oct 2023): quitting means paying the premium and leaving gracefully. Superseded by "graceful exit."
- [A4] defector subtypes Dishonest, Contingent and Honest are replaced by honest and selfish, classified by group size and outcome.

---

## 12. Contradictions and authority

**1. Answer.** Material contradictions exist across the 2023–2025 documents and the archived code. No document resolved them before December 2026. The governing authority is now the **Owner Decision record [OD], Dec 2–3, 2026**. Below it:
- the 2025 operational and charter documents ([A1]–[A5]) for charter-level process;
- the May 31, 2024 specification [S1] for mechanics [OD] did not address.

Archived code [S9] is evidence of what was implemented, not of what the specification is. The full list is in the matrix below.

**2–6.** See the matrix.

---

## Consolidated contradiction matrix

| # | Topic | Older positions (source) | Governing rule [OD] | Documents to update |
|---|---|---|---|---|
| 1 | Period clock | 30 days + optional 31st day ([S1]); 30-day counter ([S9]) | Calendar month, 3 + month + 3 days, 6-day overlap | [S1], [S9] |
| 2 | Period change trigger | Secretary-only `advancePeriod` ([S9]); maintenance transactions ([S8]) | Automatic | [S9]; developer item |
| 3 | Time zone | UTC implied by block timestamps | Set per community by the deployer agent | [S9] |
| 4 | Fracture threshold | >12% ([S1], [A5]); ≥12% ([A2], [A4]); >10% (Queuing doc); ≥10% (COMPLETE.pdf.md) | ≥12%, per period | [S1], [A5], Queuing doc |
| 5 | Recovery duration | 90 days ([A2], [A4], [A5], Queuing doc) | 3 consecutive periods with no quits or defections | [A2], [A4], [A5] |
| 6 | Clock reset | Any departure ([S1], [A4]); graceful exempt ([S4]) | Quits and defections reset it; graceful exits and paid-invalid status do not | [S1], [A4] |
| 7 | Refund queue scope | No-claim refunds queued 90 days (baseline) | Queued only during fracture, 3 periods, N−3 rolling | Baseline |
| 8 | Queue release | Rolling only ([S9]); open question ([D2]) | Rolling, plus everything at once on member exit or community recovery | [S9] |
| 9 | Defector refund timing | Day 4 ([S1]); issue then withdraw ([SA]) | Immediate, all funds | [S1] |
| 10 | Paid-invalid refund | Immediate (baseline, [S4]); day 4 ([S1]) | Premium refunded; nothing withdrawable until the contentious period ends | [S1], [S4] |
| 11 | Unpaid-invalid | Quits immediately (baseline) | One-period grace; removed on a second miss; subgroup or Advocate may refuse return | Baseline |
| 12 | Shortfall order | Subgroup first for all causes (baseline) | Defector: subgroup first. Unpaid- and paid-invalid: community-wide | Baseline |
| 13 | Shortfall split mechanism | Optional secretary `divideShortfall`, capped at lowest balance ([S1]) | Automatic penalties; secretary covers what remains | [S1] (see Open items 5–6) |
| 14 | Coverage exactness | Deficit under 10,000 units accepted ([S9]) | "NO EXCEPTIONS" | [S9] |
| 15 | Savings target | Recalculated from the current base premium ([S9]) | 1.2 × the premium when the CR was last set | [S9] |
| 16 | 50% loss | Terminal ([A4], [A5], Mar 2024 notes, [D1] early flowchart) | Rule of thumb only; an unmet CR is the only trigger | [A4], [A5] |
| 17 | Uncovered shortfall | Temporary halt with no limit (Jan–Mar 2024); terminal at end of day 3 ([S1]) | Premium: 72 h + 24 h, then terminate. Claim: 72 h + 72 h, then terminate | [S1] |
| 18 | Termination behaviour | All transactions revert ([S1]) | Funds handled as if all quit; claimant keeps finalized funds; no new premiums | [S1] |
| 19 | Injection scope | Claim escrow only, days 1–3, needs a claimant ([S1]) | Next escrow during the 24 h freeze, and claim escrow during the 72 h halt | [S1] |
| 20 | Claim authorization | Active "finalize" ([A4]); pay next premium = approve ([D2] early) | Finalize, defect, or do nothing (pre-authorized auto-finalize) | [A4] |
| 21 | Claim payout window | Days 16–26 ([SA], [S9] `withdrawClaimFund`) | Stage 3 = first 3 days of the following month | [S9] |
| 22 | Whitelisting window | Days 1–15 ([S1], [A1], [A2]); days 4–15 ([S6] rules) | Days 1–15 ([A1]); not changed by [OD] | [S6] |
| 23 | CR change timing | No claim whitelisted, next period ([S1]); days 1–15 ([S6]); "until a new member is added" ([A4]); immediate ([S9]) | 15-day delay, or same month if no claim whitelisted; stopped only by fracture | [S1], [S6], [A4], [S9] |
| 24 | CR vote | "Community vote" required (Dec 2022 Q&A; COMPLETE.pdf.md) | Vote in the app only; never in the contract | Q&A |
| 25 | Adding and removing members | Secretary signs ([S1]) | Community Advocate; one person may hold both roles in communities of 12–24 | [S1] |
| 26 | Regroup approval | Any one member ([S1] Fractured State); every member ([S1] assignment); cannot veto (Mar 2024 notes) | Receiving subgroup leader's approval is enough; neither secretary nor Advocate can override; assignment must be a signed transaction | [S1]; [A3] ("no smart-contract privileges") |
| 27 | New member onboarding | Must pay 11/12 with no coverage ([S1]); hold funds in wallet ([S6]) | Full payment → covered immediately; otherwise one savings-only month | [S1], [S6] |
| 28 | Graceful exit | Secretary marks ([S4]); self-mark plus secretary if invalidating ([D1]); absent ([S1]) | Only if the subgroup stays at 4–7; 15-day notice; no clock reset | [S1] (missing function) |
| 29 | Quit / leave | Quit = failed regroup; leave = fracture non-payer ([S1]); quit = graceful low-morale exit (Design Doc) | Quit = any non-graceful departure; "leave" merged in (provisional) | [S1], Design Doc |
| 30 | Claim deemed invalid on collapse | "deemed to be invalid" ([A4], [A5]) | Claimant keeps finalized funds | [A4], [A5] |

---

## Fully settled rules

1. A period is the calendar month plus 3 days on either side, and periods overlap by 6 days.
2. Stage 1 is a 72-hour premium window. Stage 3 is a 72-hour finalize-or-defect window. Days 1–15 are for whitelisting; day 16 to month-end is for evaluation.
3. Period changes are automatic. The time zone is set by each community's deployer agent.
4. There are two premium escrows, Current and Next. The old Current is settled in Stage 3. Refunds are available from the start of day 4.
5. Each member has one individual savings account. There are no pooled savings.
6. A full savings account is 1.2 × the premium at the time the coverage requirement was last set. It does not rise as members leave.
7. The required payment is one amount: premium plus savings top-up. Underpayment is refunded in full and treated as not paid. Overpayment is refunded.
8. A subgroup has 4–7 members. It is invalid if fewer than 4 have paid when Stage 1 closes.
9. The coverage requirement is absolute: no coverage without it, no exceptions.
10. Defector shortfalls hit the defector's subgroup's savings first, then the community equally, then the secretary.
11. Unpaid-invalid and paid-invalid shortfalls are split equally across valid members, then fall to the secretary. Paid-invalid members are excluded from the next-escrow share.
12. Savings can never go negative. The secretary covers any remainder.
13. The secretary may not levy a new in-protocol charge, but may raise funds outside the protocol and inject them. Only the secretary can inject.
14. If the premium window ends short: a 24-hour freeze in which only the secretary can cure it, then termination.
15. If the claim window ends short: a halt of up to 72 more hours until the secretary injects, then termination. While halted, members can do nothing else until the claimant is paid.
16. Termination is permanent and accepts no new premiums. Funds are handled as if every member quit. The claimant keeps finalized funds.
17. The 50% figure is a rule of thumb. The only trigger is an unmet coverage requirement.
18. A fracture begins when 12% or more of members defect, counted per period across all claims.
19. Recovery takes three consecutive periods with no quits or defections. No signature is needed.
20. During fracture: no coverage-requirement changes, no new members, and refunds queued three periods on a rolling N−3 basis.
21. All of a member's queued refunds are released at once when that member exits or the community recovers.
22. Defectors receive all their funds immediately and are out.
23. Paid-invalid members:
    - their premium is refunded and nothing is withdrawable until the contentious period ends;
    - their savings are debited for defectors in their old subgroup;
    - they must regroup before the next premium window.
24. Unpaid-invalid members get a one-period grace and are removed on a second miss. Their subgroup or the Advocate may refuse their return.
25. Stage 3 outcomes are finalize, defect, or do nothing; doing nothing auto-finalizes under an authorization signed in advance. Stage 1 can be paid manually or by autopay; any failure means unpaid-invalid.
26. No vote decides a claim. Claimants split the period's coverage requirement equally.
27. Only the secretary signs coverage-requirement changes. There is no voting in the contract, though app votes are allowed. A 15-day delay applies, or the change takes effect the same month if no claim was whitelisted. Only a fracture stops it.
28. The Community Advocate adds and removes members. Only the secretary whitelists claims.
29. Regrouping needs the receiving subgroup leader's approval and is a signed on-chain transaction.
30. Graceful exit is allowed only if the subgroup stays at 4–7, with 15 days' notice. It does not reset the clock.
31. A member who paid for a period may claim for incidents in that period, and the claim may be paid from the next escrow. Whitelisting is at the secretary's discretion. Failing to whitelist a valid claim is not a charter violation; whitelisting an invalid one is.
32. New members who pay the premium plus full savings within the window are covered immediately.

---

## Rules that remain unresolved

| # | Item | Why it is open |
|---|---|---|
| 1 | ~~A member who paid next period's premium in Stage 1, then defects in Stage 3~~ | **Resolved, Dec 3, 2026. See Addendum B.** |
| 2 | Quit/leave merge | The owner was unsure. |
| 3 | Minimum community size | 12 members in three subgroups of four; the owner said "I believe." |
| 4 | Denominator for the 12% | Is it measured against members at the start of Stage 3? Not stated. |
| 5 | Automatic savings debits vs secretary-triggered `divideShortfall` | [OD] wording implies automatic; not stated explicitly. |
| 6 | An equal share larger than a member's balance | Is the unfunded portion spread across the others, or does it fall straight to the secretary? |
| 7 | Secretary manual collapse, Emergency Defense Fund, zero valid members | Present in older documents and code; not confirmed or rejected. |
| 8 | Graceful-exit mechanics | Does the Advocate or secretary acknowledge? Exactly when is savings returned? Is the 15 days counted to the start of Stage 1? |
| 9 | Newcomer's savings-only month | Is 1.1× or the full 1.2× required? |
| 10 | Subgroup-leader vibe-check (charter level) | Majority vs supermajority, and binding vs advisory. |
| 11 | Which key signs a subgroup assignment | The leader approves, but is the transaction signed by the leader, by the Advocate with the leader's co-signature, or another way? Also, [A3] says leaders have "no smart-contract privileges." |
| 12 | Implementing automatic time | Developer item, not a rule: how the contract carries out calendar transitions, freezes and halts without a privileged caller. |

---

## Minimum questions Joshua still needs to answer

1. ~~**Pay then defect.**~~ Resolved; see Addendum B.
2. **Quit vs leave:** Keep "leave" as its own term, or merge it into "quit"?
3. **The 12% count:** Is it measured against the members at the start of Stage 3?
4. **Savings debits:** Automatic, with no secretary transaction? And when a member's equal share is larger than their balance, is the gap spread across the others or charged to the secretary?
5. **Other termination routes:** Keep or drop secretary manual collapse, the Emergency Defense Fund, and termination when no valid members remain?
6. **Graceful exit:** Does the member sign alone, or does the Advocate or secretary acknowledge? When are their savings returned?
7. **Subgroup assignment:** Who signs on-chain: the subgroup leader, the Advocate, or both?
8. **Newcomers and community size:** For a newcomer's savings-only first month, is 1.1× or 1.2× required? Is the minimum community 12 members in three subgroups of four?

---

## Addendum A: Design rationale — fracture friction is the penalty

This addendum explains **why** the rules above behave as they do. It adds no protocol rules. Part A.1 quotes the owner. Parts A.2–A.4 are reviewer analysis and are labelled as such.

### A.1 Owner's position [OD]

- "building a protocol that is optimized for giving people sufficient time to reach consensus is non-trivial. If the only penalty a protocol can inflict upon communities is termination, I think it follows that some of TandaPay's inconvenient friction resulting from fractures are protocol features not bugs."
- "TandaPay can be user friendly when the community does not have problems. When the community fractures TandaPay is downright hostile because it has no other capacity to enforce penalities."
- Supporting statements from the same record:
  - "Failure to reach consensus is punishable by termination. Communities will reach consensus or they will die (disband not literally die)."
  - "The protocol will bleed these communities until they terminate."
  - "Premiums don't indemnify claims, premiums serve as a measure of how much confidence a community has in their members to reach consensus."

### A.2 Why fracture friction is a feature (reviewer analysis, agrees with A.1)

- **Termination is the only enforcement tool, so the road to it must be costly.** If fracture were comfortable, remaining members could simply wait it out, and the conscientious minority would lose its leverage. These costs are how the protocol says "you approved something contentious":
  - rising premiums;
  - savings drained to refill escrows;
  - refunds queued for three periods;
  - a frozen coverage requirement and no new members;
  - a recovery clock that resets on every quit or defection.
- **The friction is asymmetric by design.** A healthy community touches the protocol a few times a month: autopay in Stage 1, auto-finalize in Stage 3 (when there is a claim), refunds on day 4. The shortfall, queue and halt rules only engage after consensus breaks.
- **The harshness falls on those who stay**, because "The subgroup underwrites individual members. The community underwrites subgroups." [OD]. Paid-invalid members and subgroup-mates of defectors pay part of the cost even though they did nothing wrong. That shared liability is what makes subgroups and communities screen and police their own members.

### A.3 What friction is *not* a feature (reviewer analysis, a qualification of A.1)

"Friction is a feature" covers only friction that **delivers the penalty**. Two other kinds of friction weaken deterrence and should be treated as defects:

1. **Penalties members can't predict.** Deterrence works before the fact. A member deciding whether to go along with an invalid claim must be able to foresee roughly what a fracture will cost them. If the costs can only be reconstructed from diagrams, they punish after the event without deterring beforehand. They also make honest defectors and blameless subgroup members feel the protocol is arbitrary rather than strict. The shortfall split in Q3 (defector shortfalls to the subgroup first, other causes community-wide, paid-invalid members excluded from the next-escrow share) is defensible. It needs to be explainable in one paragraph and shown in the app before a member pays.
2. **Gaps in the rules.** A state the rules don't define is not friction. It is a place where disputes, exploits and loss of trust begin. That matters most in a protocol whose main product is the on-chain record as proof of consensus. Example: Unresolved item 1, a Next-escrow shortfall that appears in Stage 3 after its own 24-hour freeze has ended.

### A.4 Design test for future changes (reviewer analysis)

Every fracture-related rule should pass two checks:
- **Harsh:** does it make continued non-consensus costly for the community?
- **Legible:** can a member predict its effect on them before acting, and does every state it creates have a defined outcome?

Friction that fails the legibility check is likely to be what critics call "jank." It can be removed without softening the penalty. Friction that passes both checks should be kept even when it is inconvenient.

---

## Addendum B: Owner decision — defecting in Stage 3 after paying the next premium

**Decision [OD], Dec 3, 2026**
- **Defecting after paying the next premium is allowed.** The defector's funds are all removed immediately, including the next-period premium they paid days earlier.
- **This creates two defector shortfalls at the same moment:**
  - one in the **"last month" (claim) escrow**;
  - one in the **"current month" escrow**, the one the defector paid into during Stage 1.
- **Both shortfalls are defector shortfalls.** Each is charged to the remaining members of the defector's subgroup, from savings, first. Any excess is split equally across the community, and the secretary covers whatever remains.
- **Unpaid-invalid burdens stay community-wide.** Paid-invalid refunds triggered by the defection fall under the same community-wide rule (Q3).

**Exact evidence**
- [OD] "Defectors have ALL of their funds IMMEDIATELY removed from the system. This will create shortfalls in the 'current month' premiums escrow and the 'last month' premiums escrow."
- [OD] "Those shortfalls are handled differently because: 1. The burden of unpaid invalid members is equally borne by the entire community 2. The burden of defectors is disproportionately borne by subgroup members who remain."

**Owner's rationale (not a rule).** A member who paid for coverage days earlier and then defects is "1. Confused 2. Failing to honor their pledge 3. Purposefully engaging in deception. 4. Acting on new information obtained in the last 48 hours." Also: "The pledge makes clear that members must leave communities that approve invalid claims for payment and defect with their premiums. Did they obtain new information since they paid their premium less than 5 days ago? No? Then they are failing to uphold their pledge or they are confused." The protocol does not try to work out which of these applies. The subgroup bears the cost either way, consistent with "The subgroup underwrites individual members."

**Reading (inferred, not quoted)**
- *Deadline.* Both shortfalls arise during Stage 3. So the settlement deadline for both is the claim halt: up to 72 hours after Stage 3 ends. If both escrows do not meet the coverage requirement by then, the community terminates. Until they do, the community remains halted.
- *Subgroup validity.* A defection that leaves a subgroup with fewer than 4 members makes the remaining members paid-invalid at the moment of defection, not only at the close of the premium window. [D3]'s Day 33 panel shows this case.

**Confidence:**
- The shortfall allocation: **Confirmed**.
- The deadline and subgroup-invalidity readings: **Probable**. They follow from the existing claim-halt rule and [D3], but the owner has not stated them explicitly.

---

*End of document. Every rule above is quoted from the owner or a named document, or labelled as a Reading. No new protocol rules are proposed.*
