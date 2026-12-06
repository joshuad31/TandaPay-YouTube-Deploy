> **Historical document.** Preserved for provenance; not the current specification or implementation evidence. See `docs/spec/README.md`.

# TandaPay Complete Protocol Specification

**Document status:** consolidated specification draft; not yet implementation-final  
**Baseline:** TP-P0.3 owner-decision revision plus the complete authoritative source corpus  
**Governing answer record:** `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`  
**Purpose:** define the complete TandaPay protocol as far as the available evidence permits, and expose every remaining gap rather than hiding it.

## 1. Conformance language

- **MUST / MUST NOT** indicates a settled requirement.
- **SHOULD** indicates a strong design recommendation that is not yet a frozen protocol rule.
- **⚠️ OPEN** indicates a material rule that is not sufficiently specified.
- **Reading** indicates an operational interpretation of owner wording, not a direct quotation.
- **Proposed** indicates implementation policy suggested by this specification but not yet approved by the owner.

Where this document conflicts with the December 2–3, 2026 Owner Decision record, the Owner Decision record controls.

## 2. Source authority

The authority order is:

1. Owner Decision record `[OD]`, December 2–3, 2026.
2. 2025 operational and charter documents `[A1]–[A5]`.
3. Official TandaPay Smart Contract Specification, May 31, 2024 `[S1]`.
4. Lucid diagrams `[D1]–[D3]` and earlier notes.
5. Archived Solidity code `[S9]`, which records an implementation but is not the specification.

Primary sources include:

- `Claim_validation_section_only.docx`
- `simplified_claim_filing_process.docx`
- `Module_1_Roles_and_Responsiblities.docx`
- `New_definitions_short.docx`
- `TandaPay_Technical_Description.docx`
- all nine Lucid tabs;
- the large Lucid worked-example chart;
- the complete `CHARTERS NEW!` corpus;
- the owner-decision answer record.

## 3. Design principles

1. **No claim-popularity vote.** Claim validity is expressed through payment, finalization, defection, survival, and termination—not majority voting.
2. **Subgroup-only coverage.** No individual receives coverage independently of a valid subgroup.
3. **Zero reserve across periods.** Premiums fund claims or become refund obligations; they are not retained as investment float.
4. **Exact coverage requirement.** The coverage requirement is a hard floor. Partial satisfaction is not coverage.
5. **Designed hostility during fracture.** Fracture friction is an enforcement mechanism, not an accidental defect.
6. **Legibility at all times.** Every state, cost, deadline, and exit path must be deterministic and explainable before members act.
7. **Individual savings, collective liability.** Savings are individually owned but may be debited under subgroup-first or community-wide rules.
8. **Automatic time.** Calendar transitions, freezes, halts, recovery, and refund aging must not depend on a privileged keeper remaining online.
9. **Terminal termination.** A community that cannot meet a coverage-requirement deadline cannot restart.
10. **No silent rule invention.** Any unresolved rule is marked `⚠️ OPEN` and blocks the affected implementation path.

## 4. Glossary

| Term | Definition |
|---|---|
| **Community** | A TandaPay instance founded on a charter, with members, subgroups, roles, escrows, and a coverage requirement |
| **Period** | One calendar month plus the preceding and following three-day windows |
| **Stage 1** | The 72-hour premium window during the last three days of the previous month |
| **Stage 2** | The named calendar month; days 1–15 for whitelisting, day 16–month-end for evaluation |
| **Stage 3** | The 72-hour finalize-or-defect window during the first three days of the following month |
| **Coverage Requirement (CR)** | The exact total value that must be funded for a period or paid for a claim |
| **Base premium** | The member's premium share before savings replenishment |
| **Original premium** | CR divided by membership when the CR was last set |
| **Savings target** | 1.2× the original premium; fixed until the CR changes |
| **Current escrow** | Escrow funding the current period's claim/refund obligation |
| **Next escrow** | Escrow receiving premiums for the following period |
| **Last-month escrow** | The former Current escrow after month-end, settled during Stage 3 |
| **Valid member** | Paid within the window and belongs to a subgroup with 4–7 paid members |
| **Paid-invalid** | Paid, but the subgroup had fewer than four paid members when the window closed |
| **Unpaid-invalid** | Did not pay, including autopay or connectivity failure |
| **Quit** | Non-graceful departure; resets the fracture recovery clock |
| **Defector** | Signed a Stage 3 defect transaction and permanently exited |
| **Graceful exit** | Notice-based exit that leaves the subgroup within 4–7 members |
| **Fracture** | State entered when at least 12% of members defect in a period |
| **Halt** | Temporary claim-period state in which members cannot interact until the claimant is paid |
| **Freeze** | Temporary premium-period state in which only the secretary may cure a shortfall |
| **Termination** | Permanent community outcome after a coverage-requirement deadline is missed |
| **Community Advocate** | Role responsible for adding and removing members |
| **Secretary** | Role responsible for whitelisting claims, signing CR changes, and injecting residual shortfalls |
| **Deployer agent** | Agent that initializes a community contract and configures its time zone |

## 5. Actors, roles, and authority

### 5.1 Member

A member MUST have a wallet or equivalent signing identity. A member MAY:

- pay premiums manually or through autopay;
- pre-authorize automatic claim finalization;
- finalize a claim;
- defect;
- declare graceful exit;
- submit claim evidence;
- participate in off-chain discussion.

A member MUST NOT receive coverage unless their subgroup is valid for the period.

### 5.2 Claimant

A claimant MUST be eligible under the charter and MUST have an incident attributable to a covered period. A claimant MAY be a current member or a gracefully departed member whose final covered period gives rise to the incident.

The secretary has discretion over whitelisting. Failing to whitelist a valid claim is not itself a charter violation; whitelisting an invalid claim is.

### 5.3 Subgroup leader

A subgroup leader coordinates discussion and MUST approve admission of a member into their subgroup during regrouping. The leader's approval cannot be overridden by the secretary or Community Advocate.

⚠️ OPEN: the exact on-chain signature or co-signature pattern for subgroup assignment is not settled.

### 5.4 Secretary

The secretary MAY:

- review and whitelist claims;
- sign coverage-requirement changes;
- inject external funds to cure shortfalls;
- perform administrative actions explicitly granted by the charter.

The secretary MUST NOT:

- decide claim validity by contract-level vote;
- charge members a new in-protocol fee to cure a shortfall;
- change the CR while fractured;
- override a receiving subgroup leader's regroup approval.

### 5.5 Community Advocate

The Community Advocate adds and removes members. In communities of 12–24 members, one person MAY hold both Advocate and secretary roles.

⚠️ OPEN: the exact scope of Advocate authority during unpaid-invalid return, regrouping, and termination is not fully specified.

### 5.6 Deployer agent

The deployer agent initializes the community contract and MUST configure the community's preferred time zone. Etherscan or chain timestamps being UTC does not require the community to use UTC.

⚠️ OPEN: the mechanism for trustless automatic calendar transitions without a privileged caller is an implementation design item.

### 5.7 Verifier and attestation layer

A verifier SHOULD independently replay canonical events and verify:

- state transitions;
- accounting conservation;
- role signatures;
- calendar windows;
- shortfall allocation;
- refund aging;
- termination conditions.

The verifier attests protocol consistency, not factual truth of the underlying grievance.

## 6. Community lifecycle

### 6.1 States

A community MUST be in exactly one of these states:

1. `UNINITIALIZED`
2. `INITIALIZED`
3. `DEFAULT`
4. `FRACTURED`
5. `PREMIUM_FREEZE`
6. `CLAIM_HALT`
7. `TERMINATED`

`PREMIUM_FREEZE` and `CLAIM_HALT` are overlays that preserve the underlying `DEFAULT` or `FRACTURED` condition.

### 6.2 Initialization

- All communities begin `UNINITIALIZED`.
- Initialization MUST configure charter hash, time zone, initial CR, roles, and subgroup structure.
- The first period has no coverage.
- The first payment provisions savings to 1.1× the premium.
- The second payment adds the premium and the remaining top-up to the 1.2× savings target.
- The community enters `DEFAULT` after the initialization period.

⚠️ OPEN: minimum community size is believed to be 12 members in three subgroups of four, but this is not confirmed.

### 6.3 Default state

The community remains `DEFAULT` until cumulative defections in a period reach the fracture threshold.

### 6.4 Fractured state

A community enters `FRACTURED` when at least 12% of members defect in a period, measured across all claims in that period.

While fractured:

- the CR MUST NOT change;
- no new members MAY be added;
- refunds are queued under the three-period rolling rule;
- quits and defections reset the recovery clock.

⚠️ OPEN: the denominator for the 12% calculation is not settled.

### 6.5 Premium freeze

If Stage 1 closes without meeting the CR:

1. the community enters `PREMIUM_FREEZE` for 24 hours;
2. only the secretary may inject funds;
3. if the CR remains unmet, the community terminates.

### 6.6 Claim halt

If Stage 3 closes with a claim shortfall:

1. the community enters `CLAIM_HALT`;
2. savings are debited under the applicable shortfall rule;
3. members cannot interact with the system until the claimant is paid;
4. the secretary has up to 72 additional hours to inject the residual;
5. if the CR remains unmet, the community terminates.

For a Stage 3 pay-then-defect shortfall, both affected escrows MUST be cured within 24 hours or less.

### 6.7 Termination

Termination is permanent. No new premiums are accepted. Funds are handled as if every member quit, subject to claimant entitlements.

## 7. Calendar and time model

### 7.1 Period boundaries

For a period named `M`:

- Stage 1: the last three calendar days of the previous month;
- Stage 2: calendar month `M`;
- Stage 3: the first three calendar days of the following month.

Consecutive periods overlap by six days.

### 7.2 Automatic transitions

Period changes MUST occur automatically. No secretary transaction is required.

### 7.3 Time zone

Each community MUST have a configured IANA time zone or equivalent calendar configuration selected by its deployer agent.

### 7.4 Boundary reading

The operational boundary is midnight at the end of the last calendar day in the community time zone. This is a reading of the owner's calendar rule, not a direct quotation.

### 7.5 Refund availability

Outside fracture, refunds become available at the start of day 4 of the month.

## 8. Canonical data model

The reference implementation SHOULD use integer minor units and event-sourced state. The following entities are normative at the conceptual level; field names may differ in code.

### 8.1 Community

```text
Community {
  communityId
  charterHash
  timeZone
  state
  underlyingConsensusState       // DEFAULT or FRACTURED
  coverageRequirement
  coverageRequirementSetAt
  membershipAtCoverageRequirementSet
  savingsTarget
  secretary
  communityAdvocate
  deployerAgent
  currentPeriod
  nextPeriod
  fractureStablePeriodCount
  terminationReason
}
```

### 8.2 Period

```text
Period {
  periodId
  calendarMonth
  stage1Start, stage1End
  stage2Start, stage2End
  stage3Start, stage3End
  coverageRequirement
  currentEscrowId
  nextEscrowId
  lastMonthEscrowId
  claimIds[]
  defectorCount
  quitCount
  status
}
```

### 8.3 Member

```text
Member {
  memberId
  signingAddress
  status
  subgroupId
  joinedAtPeriod
  lastPaidPeriod
  consecutiveMissedPayments
  savingsBalance
  savingsTarget
  queuedRefunds[]
  gracefulExitNoticePeriod
  autoFinalizeAuthorization
  autopayAuthorization
}
```

### 8.4 Subgroup

```text
Subgroup {
  subgroupId
  leaderId
  memberIds[]
  paidMemberCount
  valid
  invalidReason
}
```

### 8.5 Escrow

```text
Escrow {
  escrowId
  kind                       // CURRENT, NEXT, LAST_MONTH
  periodId
  balance
  coverageRequirement
  obligations[]
  shortfalls[]
  status
}
```

### 8.6 Claim

```text
Claim {
  claimId
  incidentPeriodId
  whitelistPeriodId
  claimantIds[]
  evidenceHash
  evidenceVersion
  secretarySignature
  status                    // FILED, WHITELISTED, FINALIZING, PAID, FAILED
  coverageRequirement
  perClaimantAward
  finalizedBy[]
  defectedBy[]
}
```

### 8.7 Shortfall

```text
Shortfall {
  shortfallId
  cause                     // DEFECTOR, UNPAID_INVALID, PAID_INVALID, PAY_THEN_DEFECT
  escrowId
  amount
  allocationPlan[]
  residual
  deadline
  status                    // OPEN, CURED, TERMINATING
}
```

### 8.8 Refund obligation

```text
RefundObligation {
  refundId
  memberId
  sourcePeriodId
  amount
  queuedAtPeriod
  eligibleAtPeriod
  status                    // QUEUED, AVAILABLE, PAID, CANCELLED
}
```

## 9. Accounting model

### 9.1 Coverage requirement

The CR is an exact integer amount. An escrow MUST NOT be considered funded unless its eligible balance is at least the CR and all required obligations are satisfied.

### 9.2 Original premium and savings target

```text
originalPremium = CR / membershipAtCoverageRequirementSet
savingsTarget   = 1.2 × originalPremium
```

The savings target MUST NOT change merely because members leave. It changes only when the CR changes.

⚠️ OPEN: integer rounding for `originalPremium` and `savingsTarget` is not specified.

### 9.3 Base premium

```text
basePremium = CR / currentValidMemberCount
```

⚠️ OPEN: integer rounding and residual allocation for base premium are not specified. The secretary currently covers shortfall rounding residuals, but premium-division rounding requires an explicit rule.

### 9.4 Required payment

```text
savingsReplenishment = max(0, savingsTarget - member.savingsBalance)
requiredPayment      = basePremium + savingsReplenishment
```

- Overpayment MUST be refunded.
- Underpayment MUST be refunded in full and treated as not paid.
- A member who pays the required amount within Stage 1 and belongs to a valid subgroup is covered for the period.

### 9.5 Conservation

For every transition:

```text
totalEscrowBalances
+ totalMemberSavings
+ totalQueuedRefunds
+ totalPaidClaims
+ totalPaidRefunds
+ secretaryContributions
= totalContributions
```

The implementation MUST reject any transition that violates conservation.

### 9.6 No negative balances

Member savings, escrow balances, and refund obligations MUST NOT become negative.

### 9.7 Exact funding

The protocol MUST NOT accept a deficit merely because it is small. The CR is exact: `NO EXCEPTIONS`.

## 10. Membership lifecycle

### 10.1 Joining

A new member MUST be approved by the Community Advocate and assigned to a subgroup with the receiving subgroup leader's approval.

A newcomer who pays the premium plus full savings within the 72-hour window MUST be covered immediately.

A newcomer who cannot pay the full amount MAY fund savings during the first month without coverage.

⚠️ OPEN: whether the savings-only month requires 1.1× or the full 1.2× target is not settled.

### 10.2 Valid

A member is valid for a period only if:

1. the required payment was made within Stage 1;
2. the member's subgroup has 4–7 paid members when Stage 1 closes;
3. the member is not suspended, terminated, or otherwise ineligible.

Coverage is subgroup-based. There is no individual coverage.

### 10.3 Unpaid-invalid

A member who does not pay becomes unpaid-invalid. This includes:

- manual nonpayment;
- autopay failure;
- insufficient wallet funds;
- offline phone;
- uninstalled application.

Outside fracture:

- the member loses coverage for one period;
- the member MAY return by paying the next period;
- the subgroup or Community Advocate MAY refuse return;
- a second consecutive miss removes the member.

During fracture, nonpayment is a quit and resets the recovery clock.

### 10.4 Paid-invalid

A member is paid-invalid if they paid but their subgroup had fewer than four paid members when the premium window closed.

Paid-invalid members:

- receive no coverage for the period;
- have their premium refunded;
- cannot withdraw funds until the contentious period ends;
- retain savings until defector debits are finalized;
- MUST be placed in a new subgroup before the next premium window;
- require the receiving subgroup leader's approval;
- MAY decline to continue and receive remaining savings;
- do not reset the fracture recovery clock merely by being paid-invalid.

### 10.5 Quit

A quit is any non-graceful departure. It resets the fracture recovery clock.

All member funds not owed to a claimant are returned.

⚠️ OPEN: whether the older term "leave" remains distinct from "quit" is provisional.

### 10.6 Defector

A defector signs a Stage 3 defect transaction.

A defector:

- permanently leaves;
- immediately receives all funds in the system;
- may have paid the next premium before defecting;
- creates defector shortfalls in every affected escrow;
- contributes to the fracture threshold;
- resets the recovery clock.

### 10.7 Graceful exit

A graceful exit MUST:

- be declared at least 15 days before the next premium window;
- include payment of the final premium;
- leave the subgroup with 4–7 members;
- create no shortfall;
- avoid resetting the recovery clock.

A graceful exit releases all queued refunds.

The member retains the right to report an incident from the final covered period, subject to secretary whitelisting.

⚠️ OPEN: exact signatures, acknowledgment, and savings-return timing are not settled.

### 10.8 Terminated member status

When a community terminates, all members are financially treated as if they quit, but the community outcome is `TERMINATED`, not `QUIT`.

## 11. Subgroup rules

### 11.1 Size

A subgroup MUST contain 4–7 paid members to be valid.

### 11.2 Validity check

Subgroup validity is evaluated when the 72-hour premium window closes.

### 11.3 Invalidation

A subgroup becomes invalid if it has fewer than four paid members.

A Stage 3 defection that leaves fewer than four members invalidates the subgroup immediately.

### 11.4 Consequences

When a subgroup becomes invalid:

- remaining paid members become paid-invalid;
- no member of that subgroup receives individual coverage;
- paid-invalid premium refunds create community-wide shortfall burdens;
- affected members must regroup before the next premium window.

### 11.5 Regrouping

Regrouping MUST receive approval from the receiving subgroup leader.

Neither the secretary nor the Community Advocate may override that approval.

⚠️ OPEN: the exact on-chain signing model for assignment is not settled.

## 12. Period lifecycle

### 12.1 Stage 1 — premium window

Stage 1 lasts 72 hours.

During Stage 1, a member MAY:

- pay manually;
- execute autopay;
- pre-authorize future automatic finalization.

At Stage 1 close, the protocol MUST:

1. reject or refund underpayments;
2. refund overpayments;
3. classify nonpayers as unpaid-invalid;
4. count paid members per subgroup;
5. mark subgroups with fewer than four paid members invalid;
6. mark their paid members paid-invalid;
7. create unpaid-invalid and paid-invalid shortfalls;
8. allocate those shortfalls community-wide;
9. compare the Next escrow with the CR;
10. enter `PREMIUM_FREEZE` if the CR is unmet.

### 12.2 Premium freeze

The freeze lasts 24 hours.

Only the secretary MAY inject funds. If the CR remains unmet at the end of the freeze, the community MUST terminate.

### 12.3 Month-end handoff

At the end of the calendar month:

- `Next` becomes `Current`;
- the old `Current` becomes `LastMonth`;
- the period change is automatic.

### 12.4 Stage 2 — claim processing

Days 1–15 are for whitelisting.

Day 16 through month-end is for evaluation.

The secretary MAY whitelist a claim only after the charter-level review and write-up process.

### 12.5 Stage 3 — finalization

Stage 3 lasts 72 hours.

Each member MUST be treated as having exactly one of three outcomes:

1. explicit finalize;
2. explicit defect;
3. no action, resulting in automatic finalization under a prior authorization.

### 12.6 Claim settlement

At Stage 3 close, the protocol MUST:

1. remove defectors and pay them all funds immediately;
2. calculate defector shortfalls;
3. invalidate subgroups left with fewer than four members;
4. create paid-invalid refund obligations;
5. debit savings under the cause-specific shortfall rules;
6. compare the claim escrow with the CR;
7. enter `CLAIM_HALT` if the claim remains short;
8. pay the claimant only when the full CR is available.

### 12.7 Claim halt

The halt lasts up to 72 additional hours.

Members MUST NOT interact with the system until the claimant is paid in full.

Only the secretary MAY inject the residual.

If the CR remains unmet after the halt, the community MUST terminate.

### 12.8 Day 4 refunds

Outside fracture, refunds become available at the start of day 4.

## 13. Claim specification

### 13.1 Eligibility

A claim MUST:

- allege a grievance within charter scope;
- identify an incident period;
- satisfy the burden of proof;
- satisfy timing requirements;
- be submitted by an eligible claimant.

### 13.2 Filing

A claimant SHOULD file within 48 hours of becoming aware of eligibility.

The secretary MUST have at least 10 days to produce a write-up when the calendar permits.

### 13.3 Whitelisting

The secretary MUST whitelist only claims satisfying the charter criteria or warranting full community review.

Whitelisting MUST record:

- claim ID;
- incident period;
- evidence hash and version;
- claimant list;
- secretary signature;
- whitelist timestamp.

### 13.4 Evaluation

Community evaluation occurs from day 16 through month-end.

Discussion, polls, and vibe-checks are off-chain charter processes. They do not constitute contract-level voting.

### 13.5 Multiple claimants

The period's CR MUST be split equally among all whitelisted claimants.

⚠️ OPEN: integer rounding for per-claimant awards is not specified.

### 13.6 Finalization

A member MAY finalize during Stage 3.

If the member does nothing, the pre-authorized automatic finalization MUST apply at the end of Stage 3.

### 13.7 Defection

A member MAY defect during Stage 3.

Defection:

- is irrevocable;
- immediately returns all member funds;
- permanently removes membership;
- creates defector shortfalls;
- contributes to the fracture threshold;
- resets the recovery clock.

### 13.8 Claim outcome

- If the full CR is paid, the claim is paid.
- If the community terminates, the claimant keeps funds already finalized toward the claim.
- The protocol does not label a claim factually true or false; it records payment, defection, survival, or termination.

## 14. Escrow specification

### 14.1 Escrow types

A community MUST maintain two active premium escrows:

- `Current`;
- `Next`.

At month-end, the old `Current` becomes `LastMonth` and is settled during Stage 3.

### 14.2 Current escrow

The Current escrow funds:

- the current period's claim award; or
- refund obligations if no claim is paid.

### 14.3 Next escrow

The Next escrow receives Stage 1 premiums for the following period.

### 14.4 Last-month escrow

The Last-month escrow is the former Current escrow during Stage 3. It MUST be paid to claimants or retained until refund obligations are satisfied.

### 14.5 No pooled reserve

Premiums MUST NOT be retained across periods as investment float or reserve capital.

### 14.6 Escrow solvency

An escrow MUST NOT be marked funded unless its eligible balance meets the CR exactly or exceeds it with refundable excess.

## 15. Shortfall specification

### 15.1 Causes

Every shortfall MUST be classified by cause:

- `DEFECTOR`
- `UNPAID_INVALID`
- `PAID_INVALID`
- `PAY_THEN_DEFECT`

### 15.2 Allocation matrix

| Cause | Allocation order |
|---|---|
| Defector withholds claim payment | Remaining subgroup savings → all valid community savings equally → secretary |
| Unpaid-invalid missed premium | All valid community savings equally → secretary |
| Paid-invalid premium refund | All valid community savings equally → secretary; paid-invalid members excluded |
| Stage 3 pay-then-defect | Defector rule for both affected escrows; triggered paid-invalid refunds remain community-wide |

### 15.3 Defector allocation algorithm

For a defector shortfall:

1. identify the defector's subgroup;
2. identify remaining eligible members of that subgroup;
3. divide the shortfall equally among their available savings;
4. drain balances to zero if necessary;
5. divide any remainder equally among all valid community members' savings;
6. drain balances to zero if necessary;
7. assign the residual to the secretary.

### 15.4 Community-wide allocation algorithm

For an unpaid-invalid or paid-invalid shortfall:

1. identify all valid community members;
2. divide the shortfall equally among their available savings;
3. drain balances to zero if necessary;
4. assign the residual to the secretary.

Paid-invalid members MUST be excluded from the allocation for the next-period shortfall.

### 15.5 Savings floor

Savings MUST NOT become negative.

⚠️ OPEN: when an equal share exceeds a member's balance, it is not settled whether the gap is redistributed across other members or falls directly to the secretary.

### 15.6 Rounding

The secretary MUST cover any rounding residual so that the CR is met exactly.

⚠️ OPEN: the deterministic rounding method for equal division is not specified.

### 15.7 Automatic versus triggered debits

⚠️ OPEN: owner wording implies automatic savings debits, but the older specification includes a secretary-triggered `divideShortfall` transaction. This must be resolved before contract implementation.

### 15.8 Shortfall deadlines

| Window | Cure period |
|---|---|
| Stage 1 premium shortfall | 24-hour freeze after the 72-hour premium window |
| Stage 3 ordinary claim shortfall | Up to 72-hour halt after the 72-hour claim window |
| Stage 3 pay-then-defect shortfall | 24 hours or less for both affected escrows |

### 15.9 Secretary injection

Only the secretary MAY inject shortfall funds.

The secretary MAY use personal funds or funds raised outside the protocol.

The secretary MUST NOT create a new in-protocol charge to members.

### 15.10 Expected savings sufficiency

Savings are expected to be sufficient when total defectors remain below 25%.

This is a design expectation, not an exception to exact funding.

## 16. Worked shortfall example

For a 22-member community:

- CR = `$2,200`;
- original premium = `$100`;
- savings target = `$120`;
- three members pay Stage 1 and later defect;
- their subgroup falls from six to three, so three members become paid-invalid;
- the defectors' Stage 1 premiums create a `$300` current-month shortfall;
- paid-invalid refunds create another community-wide `$300` shortfall;
- the defectors' last-month premiums create a `$300` claim shortfall;
- defector shortfalls use subgroup-first allocation;
- paid-invalid refunds use community-wide allocation;
- the claimant receives the full `$2,200`;
- all resulting shortfalls must be cured within 24 hours or less because they were caused by Stage 3 pay-then-defect.

## 17. Refund specification

### 17.1 Refund classes

Refund obligations MUST be classified as:

- normal no-claim premium refund;
- defector refund;
- paid-invalid premium refund;
- quit refund;
- graceful-exit refund;
- overpayment refund;
- termination refund.

### 17.2 Normal refunds

Outside fracture, normal refunds become available at the start of day 4 of the following month.

Members are expected to leave refunds available for autopay.

### 17.3 Fracture queue

During fracture, refunds are queued for three periods.

In month `N`, the member receives the queued refund from month `N−3`.

The rolling release continues even when the recovery clock resets.

### 17.4 Queue flush

All queued refunds MUST be released at once when:

1. the member exits by any route; or
2. the community exits fracture after three stable periods.

### 17.5 Defector refunds

Defectors MUST receive all funds immediately.

### 17.6 Paid-invalid refunds

Paid-invalid premiums are refunded, but no funds are withdrawable until the contentious period ends.

Savings remain held until defector debits are finalized.

### 17.7 Quit refunds

A quit returns all funds not owed to a claimant.

### 17.8 Graceful-exit refunds

Graceful exit releases all queued refunds and does not reset the recovery clock.

### 17.9 Termination refunds

Termination returns all funds not owed to a claimant. The claimant keeps funds already finalized toward the claim.

## 18. Fracture and recovery specification

### 18.1 Trigger

A fracture begins when at least 12% of members defect in a period.

The count is per period across all claims, not per claim.

⚠️ OPEN: the denominator for the 12% calculation is not specified.

### 18.2 Restrictions

While fractured:

- the CR MUST NOT change;
- no new members MAY be added;
- refunds are queued for three periods on a rolling basis;
- quits and defections reset the recovery clock.

### 18.3 Recovery

Recovery requires three consecutive periods with:

- no quits;
- no defections.

Graceful exits and paid-invalid status do not reset the clock.

Recovery is automatic when the third stable period completes. No signature is required.

### 18.4 Claim validity and fracture

The protocol does not identify which claim was invalid when multiple claims occur in one period.

Survival and recovery attest consensus; termination attests failure to sustain consensus.

## 19. Coverage-requirement changes

Only the secretary MAY sign a CR change.

A CR change MUST:

- be signed while the community is unfractured;
- take effect no sooner than 15 days after signing;
- be cancelled if the community is fractured at the effective time;
- recalculate the base premium and savings target.

If no claim was whitelisted that month, the change MAY take effect at the coming month-end even when fewer than 15 days remain.

An app vote MAY be used to unlock the signing screen, but the smart contract MUST NOT contain or verify voting logic.

## 20. Termination specification

### 20.1 Triggers

Termination occurs when:

1. the Stage 1 CR remains unmet after the 24-hour freeze; or
2. the Stage 3 claim CR remains unmet after the applicable halt; or
3. a Stage 3 pay-then-defect shortfall remains unmet after 24 hours or less.

### 20.2 Permanent effects

After termination:

- no new premiums are accepted;
- the community cannot restart;
- all members are financially treated as if they quit;
- funds not owed to a claimant are returned;
- the claimant keeps funds already finalized toward the claim;
- only defectors receive premiums back from an escrow that owes a claim.

### 20.3 Non-triggers

The following are not confirmed terminal rules:

- 50% membership loss;
- secretary manual collapse;
- Emergency Defense Fund activation;
- zero valid members.

⚠️ OPEN: these older mechanisms must be confirmed or rejected.

## 21. Transactions and canonical events

Every state-changing action MUST produce a canonical event suitable for deterministic replay.

### 21.1 Community initialization

```text
CommunityInitialized {
  communityId
  charterHash
  timeZone
  initialCoverageRequirement
  secretary
  communityAdvocate
  deployerAgent
  subgroupDefinitions
  timestamp
}
```

Authorization: deployer agent.

### 21.2 Period transition

```text
PeriodAdvanced {
  communityId
  completedPeriodId
  newPeriodId
  calendarBoundary
  automatic
}
```

Authorization: calendar rule; no signer.

### 21.3 Premium payment

```text
PremiumPaid {
  communityId
  memberId
  periodId
  basePremium
  savingsReplenishment
  totalPaid
  excessRefund
  timestamp
}
```

Authorization: member or autopay authorization.

### 21.4 Payment failure

```text
PremiumPaymentFailed {
  communityId
  memberId
  periodId
  reason
  timestamp
}
```

### 21.5 Member status change

```text
MemberStatusChanged {
  communityId
  memberId
  fromStatus
  toStatus
  reason
  effectivePeriodId
}
```

### 21.6 Subgroup assignment

```text
SubgroupAssigned {
  communityId
  memberId
  fromSubgroupId
  toSubgroupId
  receivingLeaderSignature
  timestamp
}
```

⚠️ OPEN: final signature model.

### 21.7 Claim filed

```text
ClaimFiled {
  claimId
  communityId
  claimantId
  incidentPeriodId
  evidenceHash
  evidenceVersion
  filedAt
}
```

### 21.8 Claim whitelisted

```text
ClaimWhitelisted {
  claimId
  secretarySignature
  whitelistPeriodId
  claimantIds
  timestamp
}
```

### 21.9 Claim finalized

```text
ClaimFinalized {
  claimId
  memberId
  explicit | automatic
  timestamp
}
```

### 21.10 Member defected

```text
MemberDefected {
  communityId
  memberId
  periodId
  claimIds[]
  refundBreakdown
  timestamp
}
```

### 21.11 Shortfall created

```text
ShortfallCreated {
  shortfallId
  cause
  escrowId
  amount
  deadline
}
```

### 21.12 Savings debited

```text
SavingsDebited {
  shortfallId
  memberId
  amount
  balanceAfter
}
```

### 21.13 Secretary injection

```text
SecretaryInjected {
  shortfallId
  secretary
  amount
  escrowId
  timestamp
}
```

### 21.14 Refund queued

```text
RefundQueued {
  refundId
  memberId
  sourcePeriodId
  amount
  eligibleAtPeriod
}
```

### 21.15 Refund released

```text
RefundReleased {
  refundId
  memberId
  amount
  releaseReason
}
```

### 21.16 Graceful exit

```text
GracefulExitDeclared {
  memberId
  effectivePeriodId
  noticeTimestamp
  finalPremiumPaid
}
```

### 21.17 CR change

```text
CoverageRequirementChangeSigned {
  changeId
  secretary
  newCoverageRequirement
  signedAt
  earliestEffectiveAt
}
```

```text
CoverageRequirementChangeEffective {
  changeId
  effectiveAt
  newSavingsTarget
}
```

### 21.18 Termination

```text
CommunityTerminated {
  communityId
  reason
  unmetEscrowId
  unmetAmount
  terminatedAt
  refundObligations
  claimantEntitlements
}
```

## 22. Signature and authorization model

### 22.1 Member signatures

A member signature MUST authorize:

- premium payment or autopay;
- automatic claim finalization;
- explicit finalization;
- defection;
- graceful exit.

### 22.2 Pre-authorized auto-finalization

A member MUST sign an advance authorization permitting automatic finalization if no explicit action is taken during Stage 3.

This authorization MUST work when the member is offline or has uninstalled the application.

### 22.3 Defection signature

Defection MUST require a signed transaction during Stage 3.

No warning, notice, or subgroup-leader acknowledgment is required on-chain.

### 22.4 Secretary signature

The secretary signature MUST authorize:

- claim whitelisting;
- CR changes;
- shortfall injection.

### 22.5 Advocate signature

The Community Advocate signature MUST authorize member addition and removal.

### 22.6 Subgroup leader signature

The receiving subgroup leader's approval MUST authorize regrouping.

⚠️ OPEN: whether the leader signs directly, co-signs with the Advocate, or delegates approval is unresolved.

### 22.7 Replay protection

Every signed authorization MUST include:

- community ID;
- chain ID or domain separator;
- action type;
- nonce or period binding;
- expiry where applicable;
- relevant claim, period, or member identifiers.

⚠️ OPEN: exact signature scheme, domain separator, and nonce strategy are implementation choices not settled by the source material.

## 23. Protocol invariants

The implementation MUST enforce the following invariants on every transition.

### 23.1 Conservation

Total funds MUST be conserved across escrows, savings, refunds, claim payments, and secretary contributions.

### 23.2 Exact CR

An escrow MUST NOT be marked funded unless the CR is fully met.

### 23.3 No negative savings

Savings balances MUST never be negative.

### 23.4 Subgroup coverage

No member MAY receive coverage unless their subgroup is valid.

### 23.5 Subgroup size

A valid subgroup MUST contain 4–7 paid members.

### 23.6 No double payment

A member MUST NOT be charged twice for the same period.

### 23.7 No double refund

A refund obligation MUST NOT be paid more than once.

### 23.8 No double finalization

A member MUST NOT finalize the same claim more than once.

### 23.9 Irreversible defection

A defection MUST NOT be reversed.

### 23.10 Irreversible termination

A terminated community MUST NOT return to an active state.

### 23.11 CR lock

The CR MUST NOT change while fractured.

### 23.12 Role separation

A transaction MUST be rejected if signed by a role that lacks authority for that action.

### 23.13 Calendar ordering

Events MUST NOT occur outside their valid calendar windows unless the protocol explicitly allows a freeze or halt.

### 23.14 Refund aging

Fracture refunds MUST follow the rolling `N−3` schedule unless flushed by exit or recovery.

### 23.15 Claim entitlement

A claimant MUST retain funds already finalized toward the claim if the community later terminates.

## 24. Threat model

### 24.1 Collusive defection

Actors may coordinate to defect, drain subgroup savings, invalidate subgroups, and terminate the community.

Mitigations:

- subgroup-first defector liability;
- community-wide secondary liability;
- exact CR;
- secretary residual duty;
- permanent termination.

### 24.2 Subgroup capture

A subgroup may collude to approve invalid claims or drive honest members out.

Mitigations:

- individual defection right;
- automatic finalization only under prior authorization;
- subgroup invalidation below four;
- public attestation of actions.

### 24.3 Secretary extortion or absence

The secretary may refuse to inject funds or may abuse whitelisting power.

Mitigations:

- secretary duty is explicit;
- failure leads to termination, not indefinite halt;
- claimant entitlement is preserved;
- off-chain charter accountability.

⚠️ OPEN: secretary replacement, removal, and key-rotation rules are not specified.

### 24.4 Advocate censorship

The Community Advocate may refuse membership changes or unpaid-invalid return.

⚠️ OPEN: appeal, replacement, and accountability mechanisms are not specified.

### 24.5 Subgroup leader veto

A subgroup leader may refuse regrouping.

This is intentional under the settled rule, but it creates a liveness dependency.

⚠️ OPEN: abandonment, leader replacement, and dead-leader recovery are not specified.

### 24.6 Timestamp manipulation

Miners or validators may influence block timestamps near boundaries.

The protocol SHOULD use calendar-aware windows with reasonable tolerance and deterministic verification.

⚠️ OPEN: tolerance and oracle strategy are not specified.

### 24.7 Replay and front-running

Signed actions may be replayed or front-run.

The implementation MUST use domain-separated signatures, nonces, and period binding.

### 24.8 Autopay failure

Autopay may fail due to insufficient funds, offline devices, or revoked approvals.

The protocol treats failure as nonpayment and applies unpaid-invalid rules.

### 24.9 Auto-finalize key compromise

A compromised pre-authorization could finalize claims the member would have opposed.

The member retains the ability to defect during Stage 3.

⚠️ OPEN: revocation timing and emergency defect mechanisms are not specified.

### 24.10 Griefing through rounding

Rounding may create repeated residuals.

The secretary covers residuals, but repeated griefing could impose cost.

⚠️ OPEN: deterministic rounding and anti-griefing policy are required.

### 24.11 Halt denial-of-service

A claimant shortfall halts member interactions.

The halt is time-bounded and ends in payment or termination.

### 24.12 Privacy

Claim evidence may contain sensitive information.

The protocol SHOULD store evidence hashes on-chain and keep redacted evidence off-chain.

⚠️ OPEN: evidence availability, encryption, and retention rules are not specified.

## 25. Liveness and safety

### 25.1 Safety

The protocol MUST NOT:

- create coverage without full funding;
- create coverage without a valid subgroup;
- pay a claim partially and label it fully paid;
- trap funds indefinitely after termination;
- permit negative savings;
- permit double refunds;
- permit restart after termination.

### 25.2 Liveness

The protocol SHOULD ensure:

- automatic period transitions;
- automatic recovery after three stable periods;
- rolling refund release without keeper intervention;
- bounded freezes and halts;
- deterministic termination.

### 25.3 Explicit liveness failures

The protocol accepts that liveness fails permanently when:

- the secretary cannot cure a shortfall;
- no valid subgroup remains;
- the community terminates.

⚠️ OPEN: zero-valid-member behavior is not confirmed as an independent termination trigger.

## 26. Reference implementation architecture

### 26.1 Deterministic kernel

The reference kernel SHOULD be:

- integer-only;
- event-sourced;
- deterministic;
- replayable;
- independent of wall-clock reads during replay;
- explicit about trusted ingestion boundaries.

### 26.2 Event sourcing

Every state change MUST be represented by a canonical event. Replaying the same canonical event sequence MUST produce the same state root.

### 26.3 Attestation root

The verifier SHOULD compute a SHA-256 or equivalent attestation root over canonical events.

The attestation root proves internal consistency, not factual truth.

### 26.4 Signature ingestion

Signature verification MUST be separated from kernel accounting. The kernel may trust ingested events only when the ingestion layer authenticates:

- signer role;
- domain;
- nonce;
- expiry;
- action binding.

### 26.5 Calendar engine

The calendar engine MUST support:

- configurable community time zone;
- month length variation;
- leap years;
- automatic period transitions;
- Stage 1/2/3 boundaries;
- freeze and halt deadlines.

⚠️ OPEN: trustless automatic time implementation is unresolved.

### 26.6 Standalone verifier CLI

The verifier CLI SHOULD support:

- replay from genesis;
- state-root comparison;
- invariant checking;
- signature verification;
- calendar validation;
- shortfall audit;
- refund audit;
- termination audit;
- human-readable trace output.

### 26.7 Smart contracts

Escrow contracts SHOULD be written only after:

- the reference kernel passes adversarial tests;
- signature ingestion is specified;
- calendar automation is designed;
- open accounting items are resolved.

## 27. Required test coverage

### 27.1 Calendar tests

- 28-, 29-, 30-, and 31-day months;
- leap year;
- year boundary;
- community time zone;
- overlapping periods;
- automatic transition;
- freeze and halt deadlines.

### 27.2 Membership tests

- valid member;
- unpaid-invalid one-period grace;
- second consecutive miss;
- paid-invalid refund;
- subgroup invalidation;
- regrouping approval;
- graceful exit;
- defection;
- pay-then-defect.

### 27.3 Accounting tests

- exact CR;
- underpayment refund;
- overpayment refund;
- savings target fixed after departures;
- savings replenishment;
- no negative savings;
- rounding residual;
- conservation.

### 27.4 Shortfall tests

- defector subgroup-first allocation;
- unpaid-invalid community-wide allocation;
- paid-invalid community-wide allocation;
- subgroup savings exhaustion;
- community savings exhaustion;
- secretary residual;
- pay-then-defect dual shortfall;
- 24-hour cure deadline;
- 72-hour claim halt;
- 24-hour premium freeze.

### 27.5 Refund tests

- normal day-4 refund;
- fracture `N−3` rolling release;
- recovery clock reset;
- queue flush on member exit;
- queue flush on recovery;
- immediate defector refund;
- delayed paid-invalid withdrawal.

### 27.6 Fracture tests

- exactly 12%;
- below 12%;
- above 12%;
- multiple claims in one period;
- three stable periods;
- quit reset;
- defection reset;
- graceful exit no reset;
- paid-invalid no reset.

### 27.7 Termination tests

- premium freeze expiry;
- claim halt expiry;
- pay-then-defect deadline expiry;
- claimant keeps finalized funds;
- non-claim funds returned;
- no restart;
- no new premiums.

### 27.8 Security tests

- replayed signature;
- wrong role;
- wrong domain;
- expired authorization;
- front-running;
- duplicate payment;
- duplicate refund;
- duplicate finalization;
- timestamp boundary manipulation;
- halted-contract interaction rejection.

## 28. Adversarial scenarios

1. A coordinated subgroup defects after paying Stage 1 premiums.
2. The defection invalidates the subgroup and triggers paid-invalid refunds.
3. Both the claim escrow and current-month escrow become short.
4. Subgroup savings are insufficient.
5. Community savings are insufficient.
6. The secretary cures within 24 hours.
7. The secretary fails to cure within 24 hours and the community terminates.
8. A member does nothing in Stage 3 and auto-finalizes.
9. A member's autopay fails because the phone is offline.
10. An unpaid-invalid member returns after one period.
11. An unpaid-invalid member misses a second consecutive period.
12. A graceful exit does not reset fracture recovery.
13. A quit resets fracture recovery.
14. A long fracture continues rolling `N−3` refunds.
15. Recovery flushes all remaining queued refunds.
16. A CR change is signed, then a fracture cancels it.
17. A CR change with no whitelisted claim takes effect at month-end.
18. A claimant keeps finalized funds after termination.
19. A member attempts to receive coverage without a valid subgroup.
20. Rounding residuals are assigned to the secretary.

## 29. Open issues register

The following areas are not sufficiently specified. Items `O-01` through `O-11` come directly from the owner-decision answer record. Items `O-12` onward are additional gaps exposed by producing this complete specification.

| ID | Area | Unresolved question | Impact |
|---|---|---|---|
| O-01 | Terminology | Is "leave" distinct from "quit"? | Medium |
| O-02 | Minimum size | Is the minimum community 12 members in three subgroups of four? | High |
| O-03 | Fracture threshold | What denominator is used for the 12% count? | High |
| O-04 | Savings debits | Are debits automatic or secretary-triggered? | High |
| O-05 | Insufficient equal share | Is the unpaid portion redistributed or charged to the secretary? | High |
| O-06 | Other termination routes | Keep or drop manual collapse, Emergency Defense Fund, and zero-valid-member termination? | High |
| O-07 | Graceful exit | Who signs or acknowledges, and when are savings returned? | Medium |
| O-08 | Newcomer savings month | Does savings-only onboarding require 1.1× or 1.2×? | Medium |
| O-09 | Vibe-check | Majority or supermajority; binding or advisory? | Medium |
| O-10 | Subgroup assignment signature | Leader, Advocate, or co-signature? | High |
| O-11 | Automatic time | How are calendar transitions executed without a privileged caller? | High |
| O-12 | Integer rounding | How are original premium, base premium, savings target, equal shares, and claimant awards rounded? | Critical |
| O-13 | Role replacement | How are secretary, Advocate, or subgroup leaders replaced? | High |
| O-14 | Key rotation | How are compromised or lost role keys rotated? | High |
| O-15 | Auto-finalize revocation | Can a member revoke pre-authorization during Stage 3, and how quickly? | High |
| O-16 | Signature scheme | What signature format, domain separator, nonce, and expiry rules are used? | Critical |
| O-17 | Evidence availability | How is evidence stored, redacted, encrypted, and kept available? | High |
| O-18 | Calendar oracle tolerance | What timestamp tolerance applies near boundaries? | High |
| O-19 | Halt interaction scope | Which actions remain callable during `CLAIM_HALT` beyond secretary injection? | High |
| O-20 | Freeze interaction scope | Which actions remain callable during `PREMIUM_FREEZE`? | Medium |
| O-21 | Termination refund mechanics | How are refunds calculated and paid after termination without violating claimant entitlement? | Critical |
| O-22 | Multiple claims | How are multiple claims in one period prioritized if funds are insufficient? | Critical |
| O-23 | Claimant award rounding | How is an indivisible CR split among multiple claimants? | Critical |
| O-24 | Partial finalization | What does "funds already finalized toward the claim" mean operationally? | Critical |
| O-25 | Secretary injection accounting | Are injections gifts, debts, or permanently community-owned funds? | High |
| O-26 | Paid-invalid regrouping failure | What happens if a paid-invalid member cannot find a receiving subgroup? | High |
| O-27 | Unpaid-invalid refusal | Who may refuse return, and is there an appeal? | Medium |
| O-28 | Subgroup leader abandonment | What happens when a leader disappears or refuses all regrouping? | High |
| O-29 | Community Advocate abandonment | What happens when the Advocate is absent? | High |
| O-30 | Secretary abandonment | What happens when the secretary cannot or will not inject? | Critical |
| O-31 | Emergency procedures | Is there any emergency pause, migration, or user rescue? | High |
| O-32 | Charter amendments | How are charter changes bound to contract state? | Medium |
| O-33 | Federation and portability | Can members or attestations move between communities? | Low |
| O-34 | Privacy and identity | What identity, pseudonymity, and sybil-resistance assumptions apply? | High |
| O-35 | Gas and transaction sponsorship | Who pays gas for automatic transitions and refunds? | High |
| O-36 | Cross-chain/time finality | How does the protocol handle reorgs and cross-chain timestamps? | Medium |
| O-37 | Accounting of excess | Where does overpayment reside before refund, and is it queued during fracture? | Medium |
| O-38 | Refund flush ordering | In what order are refunds flushed on exit or recovery? | Medium |
| O-39 | Defector refund ordering | Are defectors paid before or after savings debits are computed? | Critical |
| O-40 | Shortfall ordering | When multiple shortfalls exist, what is their priority order? | Critical |

## 30. Critical clarification priority

The following issues block contract implementation:

1. `O-12` integer rounding.
2. `O-16` signature scheme.
3. `O-21` termination refund mechanics.
4. `O-22` multiple-claim priority.
5. `O-23` claimant award rounding.
6. `O-24` partial finalization semantics.
7. `O-25` secretary injection accounting.
8. `O-30` secretary abandonment.
9. `O-39` defector refund ordering.
10. `O-40` shortfall priority.

The following block reference-kernel implementation:

1. `O-03` fracture denominator.
2. `O-04` automatic savings debits.
3. `O-05` insufficient equal share.
4. `O-10` subgroup assignment signature.
5. `O-12` integer rounding.
6. `O-22` multiple-claim priority.
7. `O-39` defector refund ordering.
8. `O-40` shortfall priority.

## 31. Settled rules summary

The following rules are sufficiently specified to implement in the reference kernel, subject to the open accounting items above:

1. Calendar-based Stage 1/2/3 timing.
2. Six-day overlap between consecutive periods.
3. Automatic period changes.
4. Community-configured time zone.
5. Two active escrows: Current and Next.
6. Old Current becomes LastMonth at month-end.
7. One individual savings account per member.
8. No community or subgroup savings pool.
9. Savings target = 1.2× original premium.
10. Savings target changes only when the CR changes.
11. Required payment = base premium + savings replenishment.
12. Underpayment refunded and treated as unpaid.
13. Overpayment refunded.
14. Subgroup validity requires 4–7 paid members.
15. Coverage is subgroup-only.
16. Unpaid-invalid has a one-period grace outside fracture.
17. Second consecutive miss removes an unpaid-invalid member.
18. Paid-invalid members receive no coverage.
19. Paid-invalid withdrawals wait until the contentious period ends.
20. Defectors receive all funds immediately.
21. Defecting after paying the next premium is allowed.
22. Pay-then-defect creates defector shortfalls in both affected escrows.
23. Defector shortfalls are subgroup-first.
24. Unpaid-invalid and paid-invalid shortfalls are community-wide.
25. Savings cannot go negative.
26. Secretary covers residual shortfalls.
27. Secretary may not levy a new in-protocol charge.
28. Premium shortfall cure window is 24 hours.
29. Ordinary claim shortfall cure window is up to 72 hours.
30. Pay-then-defect cure window is 24 hours or less.
31. Stage 3 outcomes are finalize, defect, or automatic finalization.
32. Automatic finalization requires a prior authorization.
33. No contract-level voting decides claim validity.
34. Multiple claimants split the CR equally.
35. Fracture triggers at ≥12% defections per period.
36. Recovery requires three stable periods.
37. Quits and defections reset recovery.
38. Graceful exits and paid-invalid status do not reset recovery.
39. Refunds queue only during fracture.
40. Fracture refunds release on a rolling `N−3` basis.
41. All queued refunds release on member exit or community recovery.
42. CR changes require the secretary's signature.
43. CR changes have a 15-day delay unless no claim was whitelisted.
44. Fracture cancels a pending CR change.
45. Termination is permanent.
46. Termination returns non-claim funds.
47. Claimants keep funds already finalized toward their claim.
48. The 50% rule is illustrative, not a contract rule.
49. Graceful exit requires 15 days' notice and a valid subgroup afterward.
50. Regrouping requires the receiving subgroup leader's approval.

## 32. Traceability matrix

| Specification area | Primary authority |
|---|---|
| Calendar and period overlap | Answers §1; `[A1]`; `[OD]` |
| Savings target and onboarding | Answers §2; `[D1]`; `[S1]`; `[OD]` |
| Shortfall allocation | Answers §3; `[D3]`; `[S1]`; `[OD]` |
| Secretary injection | Answers §4; `[D1]`; `[OD]` |
| Refund queue | Answers §5; `[A1]`; `[D2]`; `[OD]` |
| Fracture recovery | Answers §6; `[S1]`; `[D2]`; `[OD]` |
| Termination | Answers §7; `[D1]`; `[OD]` |
| Member authorization | Answers §8; `[D2]`; `[A2]`; `[OD]` |
| CR changes | Answers §9; `[S1]`; `[OD]` |
| Graceful exit | Answers §10; `[D1]`; `[S4]`; `[OD]` |
| Terminology | Answers §11; `[OD]` |
| Contradictions | Answers §12 |
| Stage 3 pay-then-defect | Owner decision following the answer record |

## 33. Explicit non-goals

This specification does not claim to define:

- factual truth of grievances;
- legal validity of claims;
- off-chain social moderation;
- final UI/UX;
- final cryptographic signature scheme;
- final chain or contract architecture;
- emergency migration;
- federation;
- sybil-resistant identity;
- evidence storage infrastructure.

Those areas require separate design work.

## 34. Completion criteria

TandaPay can be considered fully specified only when:

1. every `⚠️ OPEN` item is resolved or explicitly deferred;
2. the reference kernel passes all adversarial scenarios;
3. canonical event replay is deterministic;
4. signature ingestion is authenticated;
5. calendar automation is trustless or explicitly trusted;
6. accounting invariants hold under fuzzing;
7. termination refunds are exact;
8. multiple-claim and rounding behavior is deterministic;
9. role replacement and abandonment are defined;
10. the verifier CLI independently reproduces state roots.

Until then, this document is the most complete evidence-based specification available, not a claim that every edge case is closed.

