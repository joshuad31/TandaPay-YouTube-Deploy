# TandaPay Successor Handoff

**Prepared:** December 2, 2026  
**Workspace:** `/home/sandbox/workspaces/TandaPay All/tandapay-core`  
**Purpose:** orient a successor operating in the same VM, preserve authoritative decisions, and prevent rework or implementation against superseded rules.

## 1. Mission

Build TandaPay's governance/accounting foundation without compromising the separation from Pledge-to-Pay.

The immediate active assignment is defined in:

`/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md`

That file requires a complete contract-behavior and UI-interaction specification, including:

- every inbound state-changing interaction;
- every outbound transfer and external call;
- every read, event, and time transition;
- every UI flow, authorization, failure, and resume path;
- exact accounting and worked traces;
- a decision register and coverage audit.

The current `TANDAPAY-COMPLETE-SPECIFICATION.md` is the architectural baseline for that work. It is **not** yet the full interaction/UI specification required by the standing instructions.

## 2. First actions for the successor

1. Read this handoff completely.
2. Read `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md` completely.
3. Read `docs/TANDAPAY-COMPLETE-SPECIFICATION.md`.
4. Read `docs/TP-P0.3-ARCHITECTURE.md`.
5. Read `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`.
6. Inspect the git working tree before editing.
7. Produce a short orientation summary before changing files:
   - active assignment;
   - authoritative source order;
   - latest owner decisions;
   - critical unresolved items;
   - intended deliverables.
8. Then execute the standing instructions.

Do not begin by rewriting the architecture from memory or by reading archived code as authority.

## 3. Repository state

Latest commit:

```text
a1fa8b7 TP-P0.2: add reviewed deterministic protocol kernel
```

The working tree is intentionally dirty with documentation:

```text
 M PROGRESS.md
?? docs/DRIVE-RESEARCH-QUERY.md
?? docs/TANDAPAY-COMPLETE-SPECIFICATION.md
?? docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md
?? docs/TP-P0.3-ARCHITECTURE-R1.md
?? docs/TP-P0.3-ARCHITECTURE.md
```

Inspect `git status` and `git diff` before editing. Do not discard these files.

## 4. Authoritative source order

1. Owner Decision record `[OD]`, December 2–3, 2026:
   `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`
2. Subsequent owner corrections in conversation, especially the Stage 3 pay-then-defect decision.
3. 2025 operational and charter documents `[A1]–[A5]`.
4. Official TandaPay Smart Contract Specification, May 31, 2024 `[S1]`.
5. Lucid diagrams `[D1]–[D3]` and earlier notes.
6. Archived Solidity code `[S9]`, which is implementation evidence, not specification.

AI-generated syntheses are not primary evidence.

## 5. Key files

### Active instructions

- `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md`

### Current architecture and specification

- `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TANDAPAY-COMPLETE-SPECIFICATION.md`
- `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TP-P0.3-ARCHITECTURE.md`
- `/home/sandbox/workspaces/TandaPay All/tandapay-core/PROGRESS.md`

### Superseded draft — preserve but do not treat as governing

- `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TP-P0.3-ARCHITECTURE-R1.md`

### Experimental kernel — preserve unchanged

- `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TP-P0.2.md`
- `/home/sandbox/workspaces/TandaPay All/tandapay-core/src/`
- `/home/sandbox/workspaces/TandaPay All/tandapay-core/test/`

### Owner answers

- `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`

### Source corpus and extracts

- `/home/sandbox/workspaces/TandaPay All/TandaPay new and old/CHARTERS NEW!/`
- `/tmp/charters-new-extracted/`
- `/tmp/lucid-text-extract.txt`

### Separate project — do not modify for TandaPay work

- `/home/sandbox/workspaces/Pledge to Pay/p2p-core`

## 6. Settled architecture the successor must preserve

### Calendar and escrows

- Period = three days before a calendar month + the calendar month + three days after it.
- Consecutive periods overlap by six days.
- Stage 1: last three days of the previous month, 72-hour premium window.
- Stage 2: named calendar month; days 1–15 whitelisting, day 16–month-end evaluation.
- Stage 3: first three days of the following month, 72-hour finalize-or-defect window.
- Period changes are automatic.
- The deployer agent configures the community time zone; UTC is not mandatory.
- Two active escrows: `Current` and `Next`.
- At month-end, old `Current` becomes `LastMonth` and settles during Stage 3.

### Savings and premiums

- One individual savings account per member.
- No community savings pool and no subgroup savings pool.
- Full savings = 1.2× the premium when the CR was last set.
- The savings target does not rise merely because members leave.
- Required payment = current base premium + savings replenishment.
- Underpayment is refunded and treated as unpaid.
- Overpayment is refunded.

### Membership and coverage

- A valid subgroup has 4–7 paid members.
- Coverage is subgroup-only. No subgroup means no coverage.
- Unpaid-invalid has a one-period grace outside fracture and is removed after a second consecutive miss.
- Paid-invalid members receive no coverage.
- Paid-invalid withdrawals wait until the contentious period ends.
- Defectors receive all funds immediately.
- Defecting after paying the next premium is allowed.

### Claims and authorization

- No contract-level voting decides claim validity.
- Stage 3 outcomes: explicit finalize, explicit defect, or inaction.
- Inaction auto-finalizes under a pre-signed authorization.
- Defection requires a signed Stage 3 transaction.
- Multiple claimants split the period CR equally.

### Shortfalls

- Defector shortfall: remaining subgroup savings first, then all valid community savings equally, then secretary.
- Unpaid-invalid shortfall: all valid community savings equally, then secretary.
- Paid-invalid shortfall: all valid community savings equally, then secretary; paid-invalid members excluded.
- Savings cannot go negative.
- The secretary covers residual shortfalls and rounding leftovers.
- The secretary may not levy a new in-protocol charge.

### Deadlines

- Stage 1 premium shortfall: 72-hour window + 24-hour freeze, then termination.
- Ordinary Stage 3 claim shortfall: 72-hour window + up to 72-hour halt, then termination.
- Stage 3 pay-then-defect shortfall: both affected escrows must be cured within 24 hours or less.
- Savings are expected to suffice below 25% defection, but exact funding still applies.

### Refunds, fracture, and termination

- Normal refunds are available at the start of day 4.
- Refunds queue only during fracture.
- Fracture refunds release on a rolling `N−3` basis.
- All queued refunds release on member exit or community recovery.
- Fracture triggers at ≥12% defections per period across all claims.
- Recovery requires three consecutive periods with no quits or defections.
- Quits and defections reset recovery; graceful exits and paid-invalid status do not.
- CR changes require the secretary's signature, a 15-day delay, and no fracture.
- Termination is permanent.
- Termination returns non-claim funds; claimants keep funds already finalized toward their claim.
- The 50% rule is illustrative, not a contract rule.

## 7. Latest owner decision: pay-then-defect

This decision is settled and must not be reopened:

- A member may pay the Stage 1 premium and then defect in Stage 3.
- The defector immediately loses all funds, including the next-period premium.
- This creates two defector shortfalls:
  - one in the last-month/claim escrow;
  - one in the current-month premium escrow.
- Both use defector allocation: subgroup savings → community savings → secretary.
- Paid-invalid refunds triggered by the defection remain community-wide.
- If the subgroup falls below four, remaining members immediately become paid-invalid.
- Both shortfalls must be cured within 24 hours or less.
- If either remains short, the community terminates.

## 8. Open issues

The complete specification contains 40 open issues, `O-01` through `O-40`.

The 11 inherited owner-open items are:

1. quit versus leave terminology;
2. minimum community size;
3. 12% denominator;
4. automatic versus secretary-triggered savings debits;
5. insufficient equal-share behavior;
6. manual collapse, Emergency Defense Fund, and zero-valid-member termination;
7. graceful-exit mechanics;
8. newcomer savings-only month amount;
9. subgroup-leader vibe-check rule;
10. subgroup assignment signature;
11. trustless automatic time implementation.

The most critical additional gaps are:

- integer rounding;
- signature scheme;
- termination refund mechanics;
- multiple-claim priority;
- claimant award rounding;
- partial finalization semantics;
- secretary injection accounting;
- secretary abandonment;
- defector refund ordering;
- shortfall priority.

Do not silently resolve these. Classify each as:

- owner protocol decision;
- delegated implementation choice;
- explicitly excluded feature.

## 9. Active deliverables

Follow `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md`. The required Markdown deliverables are:

1. `TANDAPAY-COMPLETE-SPECIFICATION.md` — canonical contract behavior, accounting, time/state rules, and full interaction specifications.
2. `TANDAPAY-UI-TRANSACTION-FLOWS.md` — screens, controls, actor flows, failure/resume behavior, notifications.
3. `TANDAPAY-TRANSACTION-MATRIX.md` — exhaustive inbound actions, outbound transfers/calls, reads, events, time transitions.
4. `TANDAPAY-WORKED-TRANSACTION-TRACES.md` — fully calculated traces and expected outcomes.
5. `TANDAPAY-DECISIONS-AND-COVERAGE.md` — remaining decisions and source-to-requirement-to-interaction-to-UI-to-trace coverage.

A cohesive single file is acceptable if cross-references remain usable, but separate files are preferred.

## 10. Required working method

1. Build the complete interaction inventory first.
2. Assign stable IDs to interactions, UI flows, traces, and requirements.
3. Specify every interaction using the 14-part template in the instructions.
4. Specify every outbound transfer and external call.
5. Build UI flows from the interaction inventory.
6. Resolve time/state representation, including freeze/halt overlays.
7. Make accounting executable on paper with ledger entries and before/after values.
8. Produce fully calculated traces.
9. Maintain one decision register.
10. Finish with a coverage audit.

Do not deliver only function names, event schemas, principles, or test topics. The instructions require exact behavior and outcomes.

## 11. Environment constraints

- The VM is Linux.
- Working directory for commands should be:
  `/home/sandbox/workspaces/TandaPay All/tandapay-core`
- `node`, `npm`, and `corepack` are not currently on `PATH`.
- `node_modules` exists, but tests cannot be run until a Node toolchain is available.
- TP-P0.2 previously passed 21 tests and TypeScript checks, but that result is historical.
- Do not claim tests were run in this VM unless they actually were.
- No Google credentials were read or used.
- The Lucid chart and extracted sources are local; network access is not required for orientation.

## 12. Pitfalls to avoid

- Do not treat TP-P0.2 as the TandaPay architecture.
- Do not use the fixed 36-day TP-P0.2 cycle.
- Do not use 90-day recovery or refund queueing; the governing rule is three periods.
- Do not treat paid-invalid refunds as immediately withdrawable.
- Do not treat unpaid-invalid as immediate termination outside fracture.
- Do not apply subgroup-first allocation to unpaid-invalid or paid-invalid shortfalls.
- Do not add contract-level voting.
- Do not allow individual coverage without a valid subgroup.
- Do not reopen the settled pay-then-defect rule.
- Do not treat archived Solidity as authoritative over newer owner decisions.
- Do not silently resolve open accounting or role questions.
- Do not modify Pledge-to-Pay.

## 13. Recommended sequence

### Phase 1 — orientation

- Read the handoff, instructions, complete specification, TP-P0.3 baseline, and owner answers.
- Summarize understanding and inspect the working tree.

### Phase 2 — inventory

- Inspect available source artifacts.
- Build stable interaction/read/event/time-transition IDs.
- Mark each candidate supported, superseded, excluded, or unresolved.

### Phase 3 — contract behavior

- Write full interaction specifications.
- Define accounting buckets, formulas, rounding, priorities, and failure behavior.
- Resolve representation issues that do not require owner decisions.

### Phase 4 — UI and traces

- Write UI flows.
- Write exact worked traces.
- Link every flow and trace to interactions and requirements.

### Phase 5 — decisions and audit

- Classify remaining gaps.
- Ask Joshua only the smallest necessary protocol questions.
- Complete the coverage audit.
- Report documentation completeness separately from implementation/test execution.

## 14. Definition of done

The successor's work is complete when:

- every applicable contract interaction has a behavioral specification;
- every outbound transfer/call has an exact recipient, amount formula, and failure behavior;
- every UI action maps to a contract interaction, read, or explicit off-chain action;
- every required contract action has a UI or documented permissionless/background path;
- every role/state/time-window combination is accounted for;
- every worked trace has a unique monetary and status outcome from approved rules;
- every contradiction is resolved by cited authority or isolated as unresolved;
- every remaining gap is attached to the exact interaction it affects;
- the final status honestly states any material unresolved behavior.

## 15. Orientation output expected from StepFun

Before editing, StepFun should return:

1. confirmation that it read this handoff and the standing instructions;
2. a concise summary of the active assignment;
3. the authoritative source order;
4. the latest settled pay-then-defect rule;
5. the critical open issues that block deterministic specification;
6. the files it intends to create or update;
7. any environment limitations affecting execution.

Only after that orientation should it begin the full specification work.
