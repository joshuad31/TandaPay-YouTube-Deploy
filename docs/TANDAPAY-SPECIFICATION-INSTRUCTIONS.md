# Instructions for StepFun: Complete TandaPay contract and UI interaction specification

## Assignment and definition of complete

Replace the current draft with a complete specification of every interaction TO the TandaPay smart contract, every transfer or external call FROM it, and every UI flow needed to initiate, authorize, monitor, complete, or recover from those interactions.

Scope is the TandaPay contract and its supporting UI. Federation is excluded.

A developer should be able to implement the contract behavior and corresponding UI without inventing business rules. A reviewer should be able to trace every action from its UI control through authorization, validation, state/accounting changes, external transfers, emitted events, and the resulting UI state.

A list of function names, event fields, principles, or test topics does not meet this requirement. Specify behavior and exact outcomes.

Use the latest owner decisions as the governing authority. Read the full owner answer record and subsequent corrections, including the pay-then-defect decision. Preserve those decisions even when older research or archived code differs. Recover missing details from the existing sources before asking Joshua to decide anything. Cite precise owner-answer IDs, source sections, diagram page/node IDs, or code functions. Do not silently promote a proposal or interpretation into an owner-approved rule.

## 1. Produce the complete interaction inventory first

Inspect all available contract interfaces, implementations, inherited methods, token interactions, diagrams, specifications, owner decisions, and existing UI requirements. Identify the exact artifacts inspected. Archived code is evidence of implementation behavior, not automatic authority over newer decisions.

Create stable IDs for:

- State-changing calls initiated by members, claimants, subgroup leaders, the Community Advocate, secretary, deployer, or any permitted caller.
- Token approvals, permits, delegated authorizations, and revocations needed to use the system, including transactions sent to a token contract rather than directly to TandaPay.
- Contract-initiated token/native-asset transfers and external contract calls.
- Scheduled or time-dependent transitions, with their actual execution trigger and permitted executor.
- Read-only queries needed to render screens, compute available actions, or verify balances and deadlines.
- Events consumed by the UI and the updates they cause.
- Off-chain actions that support a transaction, clearly identified as off-chain.

For each item identify the sender/caller, target, transaction or call type, purpose, controlling rule, and corresponding UI flow. Explain which items share one atomic transaction and which require separate transactions.

EVM terminology must be accurate: an ordinary contract does not independently originate a signed transaction. It can execute internal calls, transfer assets, and emit events when execution is triggered. Preserve the owner's automatic-time behavior as a product requirement while specifying how it becomes effective and how execution is materialized. Describe behavior if nobody submits a transaction for an extended interval.

Check coverage of initialization, joining, subgroup assignment/acceptance/rejection/reorganization, premium payments, nonpayment, claimant eligibility and filing where contract-relevant, whitelisting, explicit and automatic finalization, defection, graceful exit, other exits/removals, shortfall allocation, secretary injection, refunds and withdrawals, fracture/recovery, CR changes, role succession/replacement/key changes, and termination. Include any additional applicable interaction found in the sources. For each candidate say supported, superseded, excluded by owner decision, or unresolved; do not implement a feature merely because it appears in old code.

## 2. Write one full contract for each state-changing interaction

Use this template for every interaction:

1. Stable ID, name, purpose, and authority citation.
2. UI actor, transaction signer, contract caller, contract target, and asset sender. Distinguish them where delegated execution is allowed.
3. Function/call signature or clearly labeled proposed interface; argument types, units, identifiers, allowed values, and meaning. State token/native-asset value and approval requirements.
4. Allowed lifecycle state, freeze/halt overlay, membership status, subgroup status, coverage period, and exact time window. Distinguish current membership from eligibility in the period whose claim is being settled.
5. Preconditions and authorization checks, in the order evaluated when order changes the outcome.
6. Step-by-step transition: snapshot basis, formulas, integer division, caps, allocation order, counters, queue updates, pending authorizations, and state updates.
7. Every balance debited and credited, the beneficial owner of those funds, and every external transfer/call. Identify the immutable period/escrow obligation, not just an ambiguous Current/Next label.
8. Exact postconditions, resulting statuses, coverage rights, and remaining obligations.
9. Emitted events, their meaning, and enough fields for the UI to identify the affected records. Events do not replace the transition definition.
10. Rejection conditions and stable error identifiers. Specify whether an invalid attempt reverts, returns funds, or leaves a credit; distinguish a reverted transfer from a separately executed refund.
11. Repeat submission, already-completed action, conflicting action, replay protection requirements, cancellation/revocation if supported, and ordering with other applicable actions.
12. Atomicity and failure: effect of a failed asset transfer or external call; which changes roll back; and how the user safely retries or discovers that the action already succeeded.
13. Matching UI flow IDs, reads, events, and notifications.
14. At least one concrete successful example and the material failure/boundary examples, with exact expected results.

Use a shared rule by reference where appropriate, but make dependencies explicit. Do not replace steps with phrases such as handle appropriately, update balances, process refunds, or apply normal rules.

## 3. Specify every outbound transfer and external call

For each outgoing movement record its initiating interaction, execution condition, recipient, asset, amount formula, funding account, period, priority, and resulting obligation state. Cover claim payouts, refund withdrawals/transfers, overpayments and rejected payments, exit refunds, queued-refund releases, any secretary excess repayment, and termination settlement where supported.

Distinguish a bookkeeping credit from an on-chain transfer and a claim entitlement from funds already delivered. Explain whether funds are pushed or withdrawn and whether another account may execute the transfer. Specify transfer failure and retry behavior and prevent double payment.

Any receive/fallback path, accidental direct transfer, unsupported asset, or unrecognized sender must have a documented outcome. Separate what the protocol can enforce from assets forcibly or accidentally sent outside its normal interface.

## 4. Build the UI specification from the inventory

For every actor and interaction provide the actual screen or panel, entry point, visible balances/statuses/deadlines, fields, controls, and screen transitions. A sentence saying the user can defect is insufficient.

Each UI flow must show:

- When the action is visible, enabled, disabled, unavailable, or expired, with a specific reason.
- Information fetched from the contract and any off-chain information. Identify the source of truth.
- Input validation and the complete preview: assets spent/received, savings deductions, refund credits versus transfers, coverage gained/lost, subgroup consequences, deadlines, and irreversible effects.
- Signing and execution steps, including any separate asset approval or advance authorization. Identify who signs and what they authorize.
- States for awaiting signature, rejection by the signer, submission, pending confirmation, success, revert, dropped/replaced transaction, disconnect, and stale information. Show safe resume behavior after app restart and execution from another device.
- Post-success screen, updated balances and statuses, transaction receipt/history, and any next required action.
- Relevant notifications, who receives them, what opens when clicked, and whether acknowledging a notification is actually a protocol prerequisite.
- UI restrictions versus contract-enforced restrictions. A hidden button is not an on-chain authorization check.

Include the minimum screens needed for dashboards, membership/subgroups, premiums, claims, finalization/defection, savings/shortfalls, secretary injection, refunds, governance/role actions, and termination settlement. Shared screens are acceptable if every flow is explicitly mapped.

Include offline members, pre-authorized finalization, revocation where supported, nonpayment, missing role holders, and blocked/expired actions. Separate reminders and convenience automation from correctness-critical execution.

## 5. Define time and state transitions precisely

Represent base lifecycle state and freeze/halt overlays consistently. The current draft says exactly one state while also treating two states as overlays; resolve the representation without changing owner-approved behavior.

Specify exact boundary inclusivity, timezone, calendar-month lengths, leap years, daylight-saving changes, deadline priority, and deterministic ordering for events effective at the same instant. Do not equate three local calendar days with 72 elapsed hours across daylight-saving transitions without an explicit governing rule.

Explain how prior-period claim settlement and new-period coverage coexist. Specify permitted actions during each freeze/halt, action availability after a missed deadline, and catch-up processing after inactivity. Maintain transaction/call and UI availability matrices for every state and relevant window.

## 6. Make the accounting executable on paper

Define distinct accounting buckets, units, beneficial ownership, and whether each amount is an asset balance, liability, cumulative inflow, or historical outflow. Establish conservation without counting the same funds twice. In particular, audit the existing equation's treatment of secretaryContributions and clarify whether queued refunds remain within reported escrow balances.

Specify all calculations: CR reference premium, savings target, required payment, membership denominator and snapshot, fracture threshold denominator/comparator, subgroup-first allocation, community-wide allocation, zero or unequal balances, rounding and residuals, multiple claimants, refunds, queue aging and flushing, secretary contributions, and termination payouts.

Resolve the conflict between the existing allocation algorithm and its open question about insufficient equal shares. Do not prescribe one algorithm and simultaneously call its defining behavior unresolved.

For each movement give ledger entries and before/after values. Ensure rounding and simultaneous shortfalls preserve exact funding and prevent negative balances and duplicate liabilities. Specify what happens if the available money is insufficient; an invariant alone is not a settlement algorithm.

## 7. Supply fully calculated interaction traces

Include traces for:

- Initialization and the first two payments.
- An ordinary no-claim cycle and refund.
- A claim paid after explicit/automatic finalization under the approved model.
- Defection before versus after the next premium was paid.
- The existing 22-member, $2,200 CR example, carried through every affected individual's ledger, each escrow, every refund and final settlement. Identify all groups and starting balances.
- A subgroup falling below four, paid-invalid refunds, reorganization success and failure.
- Unpaid-invalid grace, return, second miss, and fracture-specific behavior.
- Unequal savings balances, zero savings, indivisible token amounts, savings exhaustion, successful injection, and missed cure deadlines.
- Multiple claims, different member responses, and claimant entitlements after termination.
- A long fracture, rolling refund maturity, clock reset, recovery and queue flush.
- Graceful exit and its subgroup/queue consequences.
- CR change scheduling, effectiveness and cancellation.
- Missing role holders and inactivity across multiple time boundaries.

Use exact timestamps and integer token units. For each step list the UI action or timed trigger, caller/signature, pre-state, transition, external transfers, post-state, events and visible UI result. Give expected outputs; test names alone do not demonstrate that rules are complete. If an approved rule is unavailable, show the trace up to that decision and identify precisely what cannot yet be determined.

## 8. Resolve gaps proportionately

Maintain one decision register. First check whether every existing OPEN item is already answered in the owner record, later messages, diagrams, or source documents. Remove answered duplicates.

Classify remaining gaps as:

- Owner protocol decision: changes rights, money, permissions, deadlines, eligibility, or termination.
- Delegated implementation choice: can be selected within the approved behavior, with rationale and compatibility constraints.
- Explicitly excluded feature: outside this contract/UI release.

Do not turn every library, database, cryptographic encoding, UI layout, or deployment detail into another owner question. Specify the required observable guarantees; label any unapproved design recommendation. For real unresolved protocol decisions provide the exact affected interaction IDs, supporting/conflicting evidence, concrete alternatives already supported by the record where available, and the smallest question needed. Continue all independent work. Never claim an affected flow is deterministic while its outcome is undecided.

## 9. Deliverables

Produce Markdown files:

1. TANDAPAY-COMPLETE-SPECIFICATION.md: canonical contract behavior, accounting, time/state rules, and full interaction specifications.
2. TANDAPAY-UI-TRANSACTION-FLOWS.md: screens, controls, actor-specific flows, failure/resume behavior and notifications.
3. TANDAPAY-TRANSACTION-MATRIX.md: exhaustive inbound actions, outbound transfers/calls, reads, events and time transitions, linked to UI flows.
4. TANDAPAY-WORKED-TRANSACTION-TRACES.md: fully calculated traces and expected outcomes.
5. TANDAPAY-DECISIONS-AND-COVERAGE.md: remaining decisions and source-to-requirement-to-interaction-to-UI-to-trace coverage.

A cohesive single file with these sections is acceptable if the cross-references remain usable. Use stable requirement, interaction, flow and trace IDs. Include source identity/date and exact authority locators. Define and link every citation label; broad references such as OD or all nine Lucid tabs do not establish a particular rule.

## 10. Completion check

Finish with a coverage audit that answers:

- Does every applicable contract method, external transfer/call and time transition have a behavioral specification?
- Does every supported UI action map to a defined contract interaction, read, or explicitly off-chain action?
- Does every required contract action have an initiation/monitoring UI, or a documented permissionless/background execution path with visible status?
- Are all role, state, status and time-window combinations accounted for, including rejection paths?
- Can every worked trace be calculated to a unique monetary and status outcome from approved rules?
- Are all contradictions resolved by cited authority or explicitly isolated as unresolved?
- Is each remaining gap attached to the exact interaction it affects?

Evaluate specification completeness using these documentation criteria. Report implementation and test execution separately with commands/results if actually performed. Do not require building the application, a verifier CLI, or a production contract merely to finish the specification.

Deliver the completed covered portions and a concise, prioritized list of any owner decisions still needed. Use an honest status label if material behavior remains unresolved. Do not replace the requested specification with a long list of things that might someday be designed.