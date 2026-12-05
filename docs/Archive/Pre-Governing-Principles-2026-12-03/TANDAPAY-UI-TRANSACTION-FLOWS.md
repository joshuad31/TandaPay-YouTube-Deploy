# TandaPay UI Transaction Flows

**Document status:** implementation-ready UI/transaction specification. D-01 (fracture denominator) and D-03 (minimum initiation size) remain open and fail closed; D-02 is settled by the canonical matrix as `SPLIT_PERIOD_CR`.  
**Scope:** TandaPay contract UI, transaction authorization, monitoring, recovery, notifications, and off-chain claim evidence. Federation is excluded.  
**Companions:** [Complete spec](TANDAPAY-COMPLETE-SPECIFICATION.md) · [Transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md) · [Worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md) · [Decisions/coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md) · [Architecture](TP-P0.3-ARCHITECTURE.md) · [Instructions](TANDAPAY-SPECIFICATION-INSTRUCTIONS.md).

## 1. Authority and conformance

Authority order: latest owner decisions **[OD] §1–§12** in `TandaPay-Architecture-Answers-StepFun.md` and the pay-then-defect correction in `HANDOFF.md` §7; then **[A1]–[A5]**; then **[S1]**; then **[D1]–[D3]**; then archived **[S9]**. **MUST** is settled. **Implementation choice** is a deterministic detail within approved behavior, not an owner quotation. **D-01** and **D-03** are unresolved and never hidden by guessed defaults; affected behavior fails closed. D-02 uses the canonical matrix's settled `SPLIT_PERIOD_CR` rule.

### 1.1 Source locators

| Label | Source and exact locators |
|---|---|
| [OD] | Owner answer record: §1 timing; §2 savings; §3 shortfalls; §4 injection; §5 refunds; §6 fracture; §7 collapse; §8 authorization; §9 CR; §10 graceful exit; §11 terminology; §12 roles/contradictions. |
| [A1] | `Claim_validation_section_only.docx`: “Critical Process Windows,” “Protocol Behavior During Period Transitions,” TPTR table, 36-day incident-to-whitelist rule. |
| [A2] | `simplified_claim_filing_process.docx`: “Stages of Claim Processing,” “Claim Validation Process” §4. |
| [A3] | `Module_1_Roles_and_Responsiblities.docx`: “Updated Must-Verify Checklist” and role responsibilities. |
| [A4] | `New_definitions_short.docx`: membership definitions; older collapse wording superseded. |
| [A5] | `TandaPay_Technical_Description.docx`: role/claim narrative; older 90-day and >12% wording superseded. |
| [D1] | `first_five_diagrams.png`: payment flowchart; node 112 graceful exit; nodes 161–162 injection; node 71 terminal condition. |
| [D2] | `payments_interpretation.png`: teal auto-finalize note; queuing notes. |
| [D3] | `community_dynamics.png`: Day 33 panels; $18.75 community-wide and $33.33 subgroup allocations. |
| [S1] | *Official TandaPay Smart Contract Specification*, May 31, 2024: “Premiums Payment Window,” “Calculating Savings Account Requirements,” “Dynamics of the Payment Process,” “Secretary Divides Shortfall,” “Secretary Injects Funds,” “The State Machine,” “Transactions.” |
| [S9] | Archived `tandapay-contract/src/TandaPay.sol`, `secretary.sol`, `tandaPayFactory.sol`; exact functions in §16. |

### 1.2 Settled shared policy

- Base state: `INITIALIZED`, `DEFAULT`, `FRACTURED`, `TERMINATED`; `UNINITIALIZED` only before A01. Overlay: `NONE`, `PREMIUM_FREEZE`, `CLAIM_HALT`; it never replaces base state. A dual-escrow pay-then-defect (`PTD`) cure is a timed shortfall condition within the base/overlay model, not another base state or overlay.
- ERC20 has **6 decimals**. Calldata/events/storage use integer minor-unit strings; formatting is render-only.
- Premiums/injections use exact `transferFrom` with before/after balance-delta equality. Approval is separate. False return, revert, fee-on-transfer behavior, or delta mismatch reverts.
- Automatic behavior is permissionless materialization via **A30** and lazy sync on every state-changing call. Contracts do not originate transactions. Events occur only on materialization.
- Catch-up is chronological. Without a transaction, stored state may be stale; UI shows effective preview and last materialized boundary, not a fictitious receipt.
- `basePremium=floor(CR/validN)`; `originalPremium=floor(CR/memberAtCRSet)`; `savingsTarget=floor(6*originalPremium/5)`; `requiredPayment=basePremium+max(0,savingsTarget-savings)`.
- First initialization payment and a newcomer's optional savings-only first payment are `floor(11*originalPremium/10)`, all savings, with no coverage for that period. The 1.2× savings target is `floor(6*originalPremium/5)`; a full newcomer payment is `basePremium+savingsTarget`. The second initialization payment is `basePremium+max(0,savingsTarget-savings)`. Never substitute `basePremium` for `originalPremium` in the 1.1×/1.2× formulas.
- Underpayment transfers entirely into refund credit and leaves member unpaid. Overpayment applies required amount and credits excess.
- Equal allocations floor to minor units; residue to lowest eligible member ID, then secretary. Claim awards: floor each, residue to lowest claimant ID.
- Defectors receive all funds by credit and same-tx push. Only a defect that withdraws contributions from **both** the LastMonth claim escrow and the Current premium escrow is dual-escrow pay-then-defect (`PTD`); both resulting shortfalls have deadlines no later than defect time + 86,400 seconds. A one-escrow or ordinary defect instead follows the ordinary `CLAIM_HALT` deadline of Stage 3 close + 259,200 seconds. No ordinary defect receives a 24-hour PTD timer.
- Claim payout is full CR once, equal among unique whitelisted claimants, atomic all-or-nothing.
- Refunds are credits; **A19** pulls. Defection is the same-tx push exception.
- Fracture is `>=12%`; denominator **D-01 OPEN**. Queue age is period `N-3`, independent of recovery reset.
- Graceful exit preserves final-period coverage/claim rights, creates no shortfall, no recovery reset.
- Secretary-only A11/A16/A21/A22; Advocate addition/removal through A03/A18. No contract voting. The same address may be both secretary and Advocate **only when the community has 12–24 members**; otherwise the role assignments must use different addresses. This range check applies at A01 and whenever A28 would create the overlap.
- A22 cancellation is an **implementation choice**; older “only fracture prevents” is superseded on this point.
- Excluded: federation, manual collapse, Emergency Defense Fund/emergency defense, zero-valid auto-termination, 50% loss termination.

### 1.3 Canonical event vocabulary

The transaction matrix §7 is the exhaustive event vocabulary. UI receipts, previews, notifications, and §13 MUST use its exact event names: `CommunityInitialized`, `SubgroupCreated`, `MemberInvited`, `AssignmentApprovedByLeader`, `AssignmentAccepted`, `AssignmentRejected`, `PremiumPaid`, `PaymentRejected`, `AutopayAuthorized`, `AutoFinalizeAuthorized`, `AutoFinalizeRevoked`, `ClaimFiled`, `ClaimWhitelisted`, `ClaimFinalized`, `MemberDefected`, `PremiumWindowClosed`, `Stage3Closed`, `SecretaryInjected`, `GracefulExitDeclared`, `GracefulExitEffective`, `MemberQuit`, `RefundWithdrawn`, `ClaimPaid`, `CRChangeScheduled`, `CRChangeCancelled`, `SecretarySuccessorsSet`, `SecretaryHandoverRequested`, `SecretaryRoleAccepted`, `EmergencySecretaryHandoffNominated`, `EmergencySecretaryHandoffCompleted`, `MemberKeyReplaced`, `AdvocateChanged`, `SubgroupLeaderChanged`, `TimeSynchronized`, `CommunityTerminated`, `FractureRecovered`, `ApprovalObserved`, `Stage2AOpened`, `Stage2BOpened`, `WhitelistFrozen`, `PeriodAdvanced`, `RefundsAvailable`, `QueueReleased`, `CRChangeEffective`, `FreezeEnded`, `HaltEnded`, `PTDEnded`, and `HandoverExpired`. Auxiliary ledger/status changes are verified through R01–R10; they do not invent additional protocol event names. In particular, underpayment is `PaymentRejected`, A30 is `TimeSynchronized`, and A04 approval is `AssignmentApprovedByLeader`.

### 1.4 Companion reconciliation

This document uses canonical interaction IDs `A01`–`A32` and flow IDs `F-A01`–`F-A32`, canonical protocol read IDs `R01`–`R10` directly, and UI-only labels `U11`–`U14` for evidence, CR view, succession view, and receipts. `U11`–`U14` are not protocol reads and never redefine or replace `R01`–`R10`. `D-01` (fracture denominator) and `D-03` (minimum initiation size) remain owner decisions and affected screens fail closed. D-02 is settled: one period CR is split across all frozen whitelisted claimants under `SPLIT_PERIOD_CR`. Role mechanics labeled `IC-ROLE-*` are delegated implementation choices. The canonical specification and owner record control over this UI document.

## 2. UI information architecture

### 2.1 Screen inventory

| Screen | Purpose | Primary interactions |
|---|---|---|
| S00 Connect/community select | Chain, wallet, community, timezone, contract/token identity | Read-only |
| S01 Dashboard | Base+overlay state, period, deadlines, balances, required actions | Links to all flows; A30 |
| S02 Founding snapshot | Charter, CR, roles, complete founding roster, complete subgroups, timezone | A01 only |
| S03 Members/invites | Candidate invitation, admission, removal, key status | A03, A18, A27 |
| S04 Subgroups/assignments | Leader approval, member response, regrouping, leaders | A04, A05, A29 |
| S05 Premium | Quote, wallet payment, first/second initialization payment | A06 |
| S06 Authorizations | Autopay mandate/allowance and auto-finalize authorization | A07, A08, A09 |
| S07 Claims list | Filed, committed, whitelisted, finalizing, paid, blocked | A10–A12, A20 |
| S08 Claim filing/evidence | Off-chain evidence upload, commitment, versions | A10 |
| S09 Secretary claim review | Evidence review, write-up, whitelist | A11 |
| S10 Stage 3 decision | Finalize/defect/no-action outcome per claim | A12, A13 |
| S11 Savings/shortfalls | Savings, allocation plan, cure deadlines, residual | A16 context |
| S12 Secretary injection | Exact residual, token approval, injection | A16 |
| S13 Refunds | Queued/available/paid credits and withdrawal | A19 |
| S14 Exits | Graceful notice, quit, final coverage, consequences | A17, A18 |
| S15 CR governance | Schedule/effective/cancel CR change | A21, A22 |
| S16 Roles/keys | Secretary succession, Advocate, subgroup leaders, member keys | A23–A29 |
| S17 Time/sync | Materialized vs effective time, due transitions, catch-up | A14, A15, A30, A31, A32 |
| S18 Termination settlement | Claim entitlements, refund credits, permanent status | A19, A20, A31 |
| S19 Activity/receipts | Transaction history, event links, failures, replacements | All |
| S20 Notifications | Reminders and event-driven alerts | No protocol authority |

### 2.2 Global layout

```text
+--------------------------------------------------------------+
| TandaPay | Community name | Chain | [wallet 0x12…ab]          |
+----------------+---------------------------------------------+
| State badge    | Period: March 2026                          |
| DEFAULT        | Stage 2A: whitelist · ends Mar 16 00:00 CDT |
| Overlay: NONE  | Last materialized: Mar 10 14:03:21 UTC      |
+----------------+---------------------------------------------+
| Premium due    | Savings          | Refund credit           |
| 100.000000     | 120.000000       | 0.000000                |
+----------------+---------------------------------------------+
| Required now: [Pay premium] [Authorize autopay] [View claims] |
| Warning: 2 actions need attention                            |
+--------------------------------------------------------------+
```

The state badge MUST render base and overlay separately, for example `FRACTURED / CLAIM_HALT`, never a single ambiguous “halted” state. Money widgets always show token symbol and six decimals; raw minor units are available in a details drawer.

### 2.3 Read sources and truth hierarchy

| Read ID | Data | Authoritative source | UI use |
|---|---|---|---|
| R01 | Community identity/configuration/state: `communityId`, charter, timezone, base state, overlay, CR, original premium, savings target, CR-set membership, current/next/last-month period IDs, pending CR change, fracture stable count, termination reason, decision configuration | Direct contract reads; deployment registry confirms chain/contract/token identity | S00/S01 and all availability rules |
| R02 | Chain/calendar clock: timestamp, local calendar, period/window bounds, freeze/halt/PTD deadlines, due transitions, pending materialization, last materialized boundary | Contract calendar snapshot; chain timestamp is authoritative | Deadlines and A30 status |
| R03 | Member ID, key, status, subgroup, paid periods, coverage, savings, refunds, authorizations, nonces, graceful-exit state | Contract member snapshot | Member actions, coverage, balances |
| R04 | Immutable period/escrow: period ID/kind, CR, balance, eligible balance, contributions, obligations, shortfalls, funded/settled | Contract period/escrow snapshot | Payment, settlement, conservation |
| R05 | Subgroups: roster, leader, paid count, validity, invalid reason, pending assignments, leader inactivity | Contract subgroup snapshot | S04; leader authority/inactivity |
| R06 | Claims: incident period, evidence hash/version, status, claimant set, whitelist commitment, awards, responses, defections, paid amount, reserved entitlement | Contract claim snapshot | S07/S10; eligibility and settlement |
| R07 | Shortfalls: cause, escrow, amount, allocations, residual, deadline, status, priority | Contract shortfall snapshot | S11/S12; cure and termination |
| R08 | Refunds: owner, source period, class, amount, queue time, eligibility time, status, hold reason | Contract refund snapshot | S13/S18; availability |
| R09 | Roles: secretary, Advocate, subgroup leaders, successors, handovers, nominations, deadlines, role nonces, leader inactivity | Contract role snapshot | S16; all signer authority checks |
| R10 | Token: configured address, decimals, member/contract balances, allowance, supported-token and transfer-delta checks | Configured token and contract reads at the same block | Approval, payment, injection, transfers |
| U11 | **UI-only:** evidence files, secretary write-up, off-chain discussion and manifest | Encrypted evidence service | S08/S09; never payment or eligibility truth |
| U12 | **UI-only:** CR change view combining pending change, effective time, whitelist activity and signer authority | Projection of R01/R02/R06/R09 | S15; not a separate protocol read |
| U13 | **UI-only:** succession/handover view combining member eligibility, subgroup leadership and role state | Projection of R03/R05/R09 | S16; not a separate protocol read |
| U14 | **UI-only:** receipts, canonical events, transaction status | RPC receipt plus reconstructable indexer | S19 and all postconditions; events do not replace ledger reads |

**Canonical IDs are used directly.** `R01`–`R10` are the protocol read groups above; there is no local alias layer. `U11`–`U14` are UI-only labels and MUST NOT be sent to or treated as contract read IDs. All `R01`–`R10` data used for a decision MUST be fetched at one confirmed block; off-chain views are refreshed alongside it and labeled separately.

**Owner-decision UI behavior.** `D-01`: F-A13/F-A15/F-A32 show numerator and all candidate denominator outcomes, never a guaranteed fracture result. `D-02`: F-A11/F-A15/F-A20 show the settled `SPLIT_PERIOD_CR` rule—one period CR split across all frozen whitelisted claimants, floor equal awards with residue to the lowest claimant ID—not a full CR per claim. `D-03`: F-A01 displays the configured owner-approved initiation minimum; without it, initialization is unavailable and the founding-snapshot screen stops at review. No screen substitutes the provisional 12-member example for an owner answer.

Contract state is authoritative. The indexer is a cache and MUST support direct-RPC reconstruction. Off-chain evidence never proves on-chain eligibility. Local storage stores drafts and transaction bookmarks only.

## 3. Shared transaction runtime

### 3.1 Canonical transaction state machine

Every signed action uses this state machine; flow sections add only action-specific states.

```text
DRAFT -> QUOTE_VALID -> AWAITING_SIGNATURE -> SIGNED -> SUBMITTED
  |          |               |                |          |
  |          v               v                v          v
  |     STALE_QUOTE     SIGNATURE_REJECTED  DROPPED   PENDING_CONFIRMATION
  |          |               |                |          |
  |          +-----> DRAFT <-+----------------+          |
  |                                                     |
  +---------------- replay check <----------------------+
                                                        |
                         +------------------------------+-------------------+
                         |                              |                   |
                         v                              v                   v
                       REVERTED                   REPLACED              CONFIRMED
                         |                              |                   |
                         v                              v                   v
                    DRAFT/RETRY                 track replacement      POSTCONDITION_CHECK
                                                                |                   |
                                                                +----> SUCCESS      +----> INDEXER_LAG
```

- `DRAFT`: local only; no protocol effect.
- `QUOTE_VALID`: reads from one identified block; quote includes block, chain, community, and relevant period/claim.
- `AWAITING_SIGNATURE`: wallet prompts for exact calldata or typed-data digest.
- `SIGNATURE_REJECTED`: no transaction; preserve draft/reason.
- `SUBMITTED`: hash recorded locally before leaving screen.
- `PENDING_CONFIRMATION`: poll receipt; disable duplicate submission.
- `DROPPED`: no receipt after wallet replacement window; re-read chain and quote before resubmitting.
- `REPLACED`: same sender/nonce or wallet-reported replacement; follow final hash.
- `REVERTED`: failed receipt; no TandaPay state change. Parse custom error and refresh reads.
- `CONFIRMED`: successful receipt from UI-only U14; verify expected event/postcondition against direct `R01`–`R10` reads. If indexer lags, show “confirmed on chain; indexing.”
- `SUCCESS`: postcondition observed from direct RPC or reconstructed event; U14 is receipt evidence, never a substitute for ledger truth.

### 3.2 Mandatory pre-sign sequence

1. Verify chain ID, community address, token address, and `decimals()==6`.
2. Refresh relevant R01–R10 reads at a single block.
3. Run lazy-sync simulation (`eth_call`) to expose due transitions and resulting quote.
4. Validate role, base state, overlay, member/claim status, window, nonce, and amount.
5. Render full preview and irreversible effects.
6. If token funding is needed, show a **separate approval transaction** with spender, exact amount or mandate cap, current allowance, and token target. Approval success does not mean payment success.
7. Submit TandaPay transaction only after required approval confirms.
8. Re-read before broadcast; changed block/state invalidates the preview.

UI hiding is convenience; the contract enforces the same rule.

### 3.3 Restart, multi-device, and replay

- Persist community/chain/action IDs, period/claim/member, calldata hash, from address, nonce when known, transaction and approval hashes, UTC timestamp.
- On restart, reconstruct status from wallet history and RPC before showing Retry. Local pending flags are never authoritative.
- Multi-device safety is contractual: one initialization; one invitation/admission; one assignment response; one premium per member/period; one autopay execution per mandate; one finalize/defect per member/claim; one payout per incident period; one withdrawal per credit.
- If another device completed the action, show its receipt/state; do not resubmit.
- A14/A15/A30/A31/A32 are idempotent materializers. Repeats MUST NOT duplicate events, debits, refunds, or payouts; UI may show `NOTHING_TO_SYNC`.
- Authorizations include chain/domain, community, action type, nonce or period/claim binding, expiry where applicable, and IDs, implementing [OD] §8 and [S1] “Transactions.”

### 3.4 Stable error catalogue

| Error | Meaning | Recovery |
|---|---|---|
| `E_WRONG_CHAIN` | Wallet chain differs | Switch network |
| `E_WALLET_DISCONNECTED` | Signer unavailable | Reconnect; draft preserved |
| `E_SIGNATURE_REJECTED` | Signing rejected | Return to preview |
| `E_TX_DROPPED` / `E_TX_REPLACED` | Nonce/hash lifecycle | Reconcile, follow final hash |
| `E_STALE_QUOTE` | State/block changed | Refresh and re-preview |
| `E_NOT_INITIALIZED` / `E_ALREADY_INITIALIZED` | A01 violation | Open correct screen |
| `E_WRONG_ROLE` | Signer lacks role | Show role holder |
| `E_WRONG_STATE` | Base/overlay blocks action | Show blocker/deadline |
| `E_OUTSIDE_WINDOW` / `E_DEADLINE_PASSED` | Calendar action unavailable | Show UTC/local deadline |
| `E_INVALID_MEMBER` / `E_INVALID_SUBGROUP` | Invalid ID/address | Refresh roster |
| `E_SUBGROUP_SIZE` | Would leave subgroup outside 4–7 | Regroup or quit |
| `E_ASSIGNMENT_CONFLICT` | Conflicting response | Refresh assignment |
| `E_ALREADY_RESPONDED` / `E_ALREADY_PAID` | Replay/other device | Show existing result |
| `E_INSUFFICIENT_ALLOWANCE` | Allowance too low | Separate approval |
| `E_INSUFFICIENT_BALANCE` | Wallet balance too low | Fund wallet |
| `E_TOKEN_TRANSFER_FAILED` / `E_TOKEN_DELTA_MISMATCH` | Token failure/wrong delta | No state change; retry after resolution |
| `E_UNDERPAYMENT_CREDITED` | Tx succeeded but member unpaid | Show refund credit; pay exact quote |
| `E_SHORTFALL_NOT_DUE` / `E_NOTHING_TO_SYNC` | Nothing due | Refresh dashboard |
| `E_REFUND_NOT_AVAILABLE` / `E_REFUND_ALREADY_PAID` | A19 blocked/replayed | Show queue/paid record |
| `E_CLAIM_NOT_FUNDED` / `E_CLAIM_ALREADY_PAID` | A20 blocked/replayed | Show funding or receipt |
| `E_PAYOUT_TRANSFER_FAILED` | Atomic payout reverted | No payout state changed; retry |
| `E_CR_CHANGE_CANCELLED` | A22/fracture cancelled change | Show cancellation event |
| `E_FRACTURE_RULE_UNCONFIGURED` | D-01 not configured | Fail closed; do not guess threshold |

## 4. Time, state, and materialization

### 4.1 Calendar boundaries

A period is named for its Stage 2 month. Windows are half-open `[start,end)`:

- Stage 1: 00:00 first of the last three local dates of the prior month to 00:00 day 1 of the named month.
- Stage 2A: 00:00 day 1 to 00:00 day 16; Stage 2B: day 16 to next month day 1.
- Stage 3: 00:00 day 1 to 00:00 day 4 of the following month.
- Normal refunds mature at 00:00 day 4.
- Premium freeze: exactly 86,400 elapsed seconds after Stage 1 close.
- Ordinary claim halt: exactly 259,200 elapsed seconds after Stage 3 close, including halt caused by an ordinary or one-escrow defect.
- Dual-escrow pay-then-defect: only when A13 withdraws from both the LastMonth claim escrow and the Current premium escrow; each resulting shortfall deadline is creation + 86,400 seconds, bounded by any earlier applicable termination boundary. A16 is available throughout this active PTD cure, including during Stage 3 before A15 materializes the ordinary halt.

The owner's “last three days” calendar wording controls Stage 1/3. Across daylight-saving changes elapsed duration can be 71 or 73 hours; UI shows local boundaries and actual duration rather than silently equating three dates with 72 elapsed hours. Cure timers are elapsed seconds. This is the explicit operational reading of [OD] §1 and [A1] “Critical Process Windows.”

Every deadline renders community-local time, IANA timezone, UTC instant, and block estimate. Contract UTC snapshots are authoritative; device clock is advisory.

### 4.2 State and overlay priority

```text
base = INITIALIZED | DEFAULT | FRACTURED | TERMINATED
overlay = NONE | PREMIUM_FREEZE | CLAIM_HALT
display = base + " / " + overlay
```

`CLAIM_HALT` outranks `PREMIUM_FREEZE` when both obligations exist; independent deadlines remain enforced. Termination sets base `TERMINATED`, overlay `NONE`.

- `PREMIUM_FREEZE`: only A16, already-available A19, A30, and due A31 materialization. If an active dual-escrow PTD cure also exists, its independent ≤24-hour deadline remains visible and A16 may cure it.
- `CLAIM_HALT`: only A16, A30, due A31, and A20 after full funding. UI conservatively blocks A19 until claimant payment. An ordinary/one-escrow defect uses the 72-hour halt; an active dual-escrow PTD cure instead retains its ≤24-hour deadline and permits A16 even before A15 materializes the halt.
- `TERMINATED`: only A19, A20 for funded claimant entitlement, and A30/idempotent status. No restart.

### 4.3 Lazy synchronization

Every mutating call first invokes `_syncThrough(block.timestamp)`, the same engine used by A30. A14/A15/A31/A32 are targeted materializers, not alternate rule engines.

Due transitions sort by `(effectiveAt, priority, id)` in exactly this order:

1. Cure expiry and due A31 termination (`T-freeze-end`, `T-halt-end`, `T-PTD-end`).
2. `T-ME` month-end/escrow rename.
3. `T-S1-close` / A14 Stage 1 close.
4. `T-S2A` Stage 2A opening.
5. `T-S2B` Stage 2B opening.
6. `T-S3-close` / A15 Stage 3 close.
7. Non-expiring freeze/halt/PTD cure-end materialization.
8. `T-day4` refund maturity.
9. `T-Nminus3` rolling refund release.
10. `T-CR-effective` CR effectiveness or fracture cancellation.
11. `T-recovery` / A32 recovery.
12. `T-handover` handover expiry: clear an unaccepted ordinary request, retain the old secretary, emit `HandoverExpired`; never promote a fallback.

Within each trigger, sort period, shortfall, member, claim, and refund IDs ascending; complete same-timestamp child effects before advancing time. Due graceful exits are processed within their applicable trigger. Expiry/A31 always precedes same-instant injection, payout, unlock, CR effect, or recovery. `TimeSynchronized` identifies the through-boundary and canonical child events. Wall-clock passage alone emits nothing.

### 4.4 D-01: fracture denominator

**D-01 OPEN — owner protocol decision.** Comparator is settled: `defectorCount * 100 >= denominator * 12`. Denominator is not. Production A01 MUST receive an explicit immutable denominator-rule configuration. Until then, reference UI/contract fail closed with `E_FRACTURE_RULE_UNCONFIGURED`: record defections/counts but do not guess a fracture. A13/A30/A32 display this prominently. D-03 separately gates initialization; D-02 uses settled `SPLIT_PERIOD_CR` for multi-claim awards. All unrelated money, deadline, refund, and role flows remain deterministic.

## 5. Accounting and preview model

### 5.1 UI accounting buckets

| Bucket | Meaning | Counts as member-available? |
|---|---|---|
| Current escrow | Funds current-period claim or refund obligation | No |
| Next escrow | Receives premiums for following period | No |
| Last-month escrow | Former Current during Stage 3 | No |
| Individual savings | Member-owned, contract-held, subject to shortfall debits | No |
| Refund credit | Contract liability released for A19 pull | Yes, unless overlay blocks withdrawal |
| Queued refund | Contract liability not yet mature | No |
| Claim entitlement | Funded award owed to claimant | Only through A20 |
| Paid claim/refund | Historical outflow; already left contract | No |

Conservation display MUST avoid double counting:

```text
tokenBalance(contract)
  = currentEscrow + nextEscrow + lastMonthEscrow
  + savings + refundCredits + queuedRefunds
  + fundedUnpaidClaimEntitlements
  + accountedResidual
```

Secretary injection is an inflow already included in the receiving escrow; it is not added again as a separate asset. Paid claims/refunds are historical outflow, not liabilities. Accidental direct token transfers are accounted separately and are not automatically owed to any member.

### 5.2 Premium quote example

CR `2,200,000,000` minor units, 22 members at CR set, 16 currently valid:

```text
originalPremium = floor(2,200,000,000 / 22) = 100,000,000
savingsTarget   = floor(6 * 100,000,000 / 5)  = 120,000,000
basePremium     = floor(2,200,000,000 / 16)   = 137,500,000
savings now=90,000,000 -> replenishment=30,000,000
requiredPayment=167,500,000
```

If the member pays `167,000,000`, the entire `167,000,000` becomes refund credit and the member remains unpaid. If the member pays `168,000,000`, premium/savings are funded and `500,000` becomes refund credit.

**Newcomer and initialization formulas.** Always derive the 1.1×/1.2× amounts from `originalPremium`, not from the current `basePremium`:

```text
originalPremium = floor(CR / memberAtCRSet)       // 100,000,000 in the example
savingsTarget   = floor(6 * originalPremium / 5) = 120,000,000  // 1.2×
savingsOnly     = floor(11 * originalPremium / 10) = 110,000,000 // 1.1×
fullNewcomer    = basePremium + savingsTarget = 137,500,000 + 120,000,000
secondInit      = basePremium + max(0, savingsTarget - savingsAfterFirst)
                = 137,500,000 + max(0, 120,000,000 - 110,000,000)
                = 147,500,000
```

A newcomer may choose the savings-only first month (1.1× `originalPremium`, no first-period coverage); otherwise the full newcomer payment covers the base premium and the full 1.2× target. After a savings-only month, the next payment uses current `basePremium` plus only the remaining target top-up. The first initialization period is always uncovered; the second initialization payment follows the same remaining-top-up formula. Changing `validN` changes `basePremium`, never the locked `originalPremium` used for 1.1×/1.2×.

### 5.3 Mandatory preview blocks

Every money-affecting preview shows:

- token, six-decimal amount, raw minor units, wallet balance, allowance, and gas estimate;
- exact debit/credit by bucket and beneficial owner;
- separate “refund credit” versus “token transferred now” rows;
- coverage gained/lost and affected period/subgroup;
- savings before/after and any shortfall allocation consequence;
- deadlines in local timezone and UTC;
- irreversible effects, replay protection, and next required action;
- whether a separate approval is required and its exact spender/amount;
- quote block and expiry/staleness rule.

No preview may describe a contract credit as money already in the wallet.

## 6. Role, state, and time availability matrix

Legend: **Y** allowed; **C** conditional as stated in the flow; **—** blocked. “Sync” means lazy sync may run before the action even when the action itself is blocked; the blocked action reverts atomically.

| ID | Signer/executor | INITIALIZED | DEFAULT | FRACTURED | TERMINATED | Overlay/time condition |
|---|---|---|---|---|---|---|
| A01 | Deployer agent | Y, once from `UNINITIALIZED` | — | — | — | `UNINITIALIZED` only |
| A02 | Advocate | Y | Y | — | — | No overlay; active leader only; never a bootstrap step |
| A03 | Advocate invites; candidate admits via A04/A05 | Y | Y | — | — | No overlay |
| A04 | Receiving subgroup leader | Y | Y | C, regroup only | — | No overlay; invited, unpaid-invalid returning, and paid-invalid regrouping members |
| A05 | Invited/assigned member | Y | Y | C, regroup response | — | No overlay |
| A06 | Member or autopay caller | Y, first/second init rules | Y | Y | — | Stage 1 only; no overlay |
| A07 | Member | Y | Y | Y | — | Before target Stage 1 closes; no overlay; cap > 0 |
| A08 | Member | Y | Y | Y | — | No overlay; future claims |
| A09 | Member | Y | Y | Y | — | No overlay; affects claims not yet whitelisted |
| A10 | Eligible claimant | — | Y | Y | — | Filing window; no overlay |
| A11 | Secretary | — | Y | Y | — | Stage 2A; no overlay |
| A12 | Member | — | Y | Y | — | Stage 3 only; never after Stage 3 close |
| A13 | Member | — | Y | Y | — | Stage 3; no overlay |
| A14 | Anyone | C | C | C | C, no-op | Materialize due Stage 1 close |
| A15 | Anyone | C | C | C | C, no-op | Materialize due Stage 3 close |
| A16 | Secretary | — | Y | Y | — | Due `PREMIUM_FREEZE`, ordinary `CLAIM_HALT` (72h), or active dual-escrow `PTD` cure (≤24h) |
| A17 | Member | — | Y | Y | — | Notice deadline; no overlay |
| A18 | Member; Advocate-only forced removal variant | — | Y | Y | — | No overlay; forced removal Advocate evidence |
| A19 | Member/credit owner | Y | Y | Y | Y | Mature credit; overlay restrictions |
| A20 | Anyone, including claimant/keeper | — | Y | Y | Y, reserved entitlement only | Full CR funded in active state, or exact A31 reserve in termination; atomic |
| A21 | Secretary | — | Y | — | — | No overlay; unfractured |
| A22 | Secretary | — | Y | Y | — | Overlay `NONE`; strictly before `effectiveAt`; IC-CR-01 |
| A23 | Secretary | Y | Y | Y | — | Role admin; overlay `NONE`; no money movement |
| A24 | Secretary | Y | Y | Y | — | One nonzero listed nominee; 24h deadline; no conflicting handover; overlay `NONE` |
| A25 | Named nominee only | Y | Y | Y | — | Pending handover; strictly before deadline; overlay `NONE`; timeout clears, no fallback |
| A26 | Two distinct valid members (IC-ROLE-02) | Y | Y | Y | — | Listed successor; overlay `NONE`; no live ordinary handover |
| A27 | Old and new member keys | Y | Y | Y | — | Member key rotation; overlay `NONE`; invalidates old-key authorizations |
| A28 | Secretary | Y | Y | Y | — | Appoints active-member Advocate; overlay `NONE` |
| A29 | Outgoing leader, or secretary after 7 inactive days | Y | Y | Y | — | New leader is active subgroup member; overlay `NONE`; never Advocate |
| A30 | Anyone | Y | Y | Y | Y | Permissionless; idempotent |
| A31 | Anyone | — | C | C | — | Only when a due CR deadline triggers termination |
| A32 | Anyone | — | — | C | — | Only when third stable period is due |

Role choices IC-ROLE-01/02 are implementation choices grounded in [A3], [OD] §12, and [S9] role functions; they do not alter secretary-only whitelist/CR/injection/Advocate-appointment or Advocate-only add/remove authority. A02 is available only after the complete A01 founding snapshot and requires an active leader from that roster; it does not admit a member and is not a fractured-state shell-creation path. A23–A29 role actions are forbidden during `PREMIUM_FREEZE`, `CLAIM_HALT`, and `TERMINATED`, and none resets cure or recovery clocks. Fracture never enables new admission, A02, CR scheduling/effectiveness, or role-based admission override; existing-member regrouping and role maintenance remain subject to the ordinary fences. Shared secretary/Advocate addresses are permitted only for 12–24-member communities.

## 7. Canonical interaction flows A01–A32

Each flow uses the shared transaction state machine, preview blocks, reads, errors, restart rules, and accessibility requirements. Signatures below are the proposed canonical interface; [S9] names are historical evidence, not the target ABI.

### A01 initialize — F-A01

**Purpose/authority.** Create one community, calendar, accounting, and role configuration. [OD] §1, §9; [A1] “Period Handoff”; [D1] payment flowchart. Historical: [S9] `TandaPayFactory.createCommunity(address)`, `TandaPay(address,address)`, `initiateDefaultState(uint256)`.

**Actors/target.** Deployer agent signs/calls community; no asset movement.

**Availability.** S02 founding snapshot only; base `UNINITIALIZED`; deployer agent; token configured with 6 decimals. Overlay is not yet applicable. A02 is unavailable until this complete snapshot succeeds.

**Proposed call.** `initialize(bytes32 charterHash, string ianaTimeZone, uint256 initialCR, address token, address secretary, address communityAdvocate, address deployerAgent, bytes32 fractureDenominatorRule, uint256 charterMinimumMembers, bytes32 claimFundingRule, MemberConfig[] roster, SubgroupConfig[] initialSubgroups)`. CR is minor units. D-01 configuration and D-03 minimum are mandatory; `claimFundingRule` MUST equal the canonical settled D-02 value `SPLIT_PERIOD_CR`, which the UI displays rather than presenting as an open choice.

**Screen/fields.** S02: charter hash, community name (off-chain), IANA timezone, CR, token, deployer agent, secretary/Advocate, D-01 rule ID, read-only settled D-02 `SPLIT_PERIOD_CR` rule, charter minimum, the **complete founding roster**, and all initial subgroups with member IDs/leaders. R01/R02/R05/R09/R10 confirm uninitialized state, configuration, roster/roles, and 6 decimals. There is no empty-roster initialization mode and no A02 step in this founding-snapshot screen.

**Validation/order.** Deployer, uninitialized, valid token, nonzero role assignments, valid timezone, CR > 0, complete nonempty founding roster with no zero/duplicate member, each initial subgroup 4–7 unique members with an active-member leader, each founding member assigned exactly once, roster meets explicit charter minimum, D-01 and D-03 configured, and the canonical D-02 `SPLIT_PERIOD_CR` rule recorded. If secretary and Advocate use the same address, the founding roster MUST contain 12–24 members; otherwise their addresses MUST differ. Missing decision configuration fails closed.

**Preview/signing.** Complete roles/roster/subgroups, shared secretary/Advocate address and 12–24 member-count eligibility when applicable, timezone/DST note, CR, original premium, target, first/second payments, no first-period coverage, irreversibility. One signature; no approval.

**Transition/postcondition.** Atomically create `INITIALIZED/NONE`, calendar, Current/Next escrows, member IDs, zero savings, CR-set membership, roles. Emit `CommunityInitialized` with all configuration and timestamp.

**Errors/repeat/resume.** `E_ALREADY_INITIALIZED`, `E_WRONG_ROLE`, invalid roster/timezone/subgroup, missing/unconfirmed D-01 or D-03 configuration, or a noncanonical D-02 funding rule. Repeat shows existing receipt. Dropped tx reconciled by community ID/deployer nonce.

**Example.** CR `1,200,000,000`, 12 members: original `100,000,000`, target `120,000,000`, first savings-only payment `110,000,000`, second `100,000,000+10,000,000=110,000,000`; no initialization-period coverage. If only 10 members are valid at the second quote, original/target stay `100,000,000`/`120,000,000`, base becomes `120,000,000`, and second payment becomes `130,000,000`—never `floor(11*basePremium/10)`.

### A02 createSubgroup — F-A02

**Purpose/authority.** Create a subgroup shell for later assignment. [OD] §12; [A3]; [D1]/[D3]. Historical: [S9] `createSubgroup()`.

**Actors/target.** Advocate creates (IC-ROLE-01), signs/calls; no assets.

**Proposed call.** `createSubgroup(uint256 leaderMemberId, bytes32 metadataHash)`; `leaderMemberId` MUST reference an active member, and off-chain name/description is referenced by hash.

**Availability.** S04; `INITIALIZED` or `DEFAULT` only; overlay `NONE`; not terminated; A01 complete. The Advocate MUST select an active leader from the existing roster. A02 is unavailable in `FRACTURED`; regrouping uses A04/A05 without A02, new-member admission, or CR effect.

**Reads/fields/validation.** R01/R02/R03/R05/R09; active leader member ID, metadata hash, projected size, purpose. Reject wrong role/state, inactive/nonexistent leader, duplicate hash, or shell that cannot satisfy 4–7 assignment policy.

**Preview/signing.** New subgroup ID, active leader member ID, zero-member ineligible roster until 4–7 accepted paid members exist at A14, no coverage effect, post-founding expansion purpose only. One signature.

**Transition/events.** Increment ID, create empty subgroup with the active `leaderMemberId`, `paidCount=0`, `valid=false`, and leader-inactivity timestamp; emit `SubgroupCreated(subgroupId, leaderMemberId, metadataHash)`. No balance change. A29 may later replace the leader but does not itself admit members or bypass A04/A05.

**Errors/repeat.** Wrong role/state, duplicate metadata. A repeated successful call creates a distinct shell; UI checks intended ID before retry. Restart matches metadata hash.

**Example.** After A01, the Advocate creates subgroup 4 with active member 7 as leader. It has zero members and is ineligible until 4–7 accepted paid members exist at A14; it is not part of the founding snapshot.

### A03 invite/admit — F-A03

**Purpose/authority.** Advocate invites a candidate and proposes a subgroup; admission is final only after A04 and A05. Advocate-only addition is preserved. [OD] §12; [A3]; [A1] joining. Historical [S9] `addMemberToCommunity(address)` was secretary-only and is superseded.

**Actors/target.** Advocate signs/calls; candidate later signs A05; no assets.

**Proposed call.** `inviteMember(address candidate, uint256 proposedSubgroupId, bytes32 charterConsentHash, uint256 nonce, uint256 expiry)`, binding chain/community/candidate/subgroup/nonce/expiry.

**Availability.** S03; `INITIALIZED` or `DEFAULT`, overlay `NONE`; never fractured/terminated. Candidate must be new.

**Reads/fields/validation.** R01/R02/R03/R05/R09; candidate, subgroup, consent hash, nonce/expiry. Validate Advocate, subgroup exists, projected size ≤ 7, nonzero/unique candidate, consent present, unexpired, no conflict.

**Preview/signing.** Candidate, subgroup, A04/A05 still required, no coverage until premium rules met, expiry. One signature.

**Transition/events.** Create `INVITED` candidate with reserved ID/proposed subgroup; emit `MemberInvited`. No savings/premium/coverage. A05 after A04 sets `ACTIVE/ASSIGNED` and emits the actual admission.

**Errors/repeat/resume.** Wrong role/state, duplicate, full subgroup, expired/conflicting invitation. Repeat returns existing invite; replacement needs new nonce. Multi-device admission detected through R04.

**Example.** Invite 0xCandidate to subgroup 2; leader approves; candidate accepts; member 13 admitted with zero savings/no current coverage.

### A04 leader approve assignment — F-A04

**Purpose/authority.** Receiving subgroup leader approves or rejects the proposed assignment; neither secretary nor Advocate may override. [OD] §12; [A3]; [S1] regrouping. Historical [S9] `assignMemberToSubgroup(address,uint256,bool)` and `approveNewSubgroupMember(uint256,uint256,bool)` show assignment evidence but old secretary authority is superseded.

**Actors/target.** Receiving leader signs/calls; no assets.

**Proposed call.** `approveAssignment(uint256 assignmentId, bool accepted)`.

**Availability.** S04; pending A03 invitation, unpaid-invalid return, or paid-invalid regrouping; overlay `NONE`. Returning unpaid-invalid members are explicitly eligible; fracture permits only existing-member regrouping.

**Reads/fields/validation.** R03/R05/R09; assignment ID, candidate, current/proposed subgroup, paid/assigned counts. Validate caller is current leader of receiving subgroup, pending assignment, candidate eligible, resulting subgroup 4–7 by effective premium close, no conflicting leader response.

**Preview/signing.** Candidate, old/new subgroup, size before/after, invalidation risk, coverage consequences, A05 still required. One signature.

**Transition/events.** Acceptance records leader approval and emits `AssignmentApprovedByLeader`; rejection closes assignment as `LEADER_REJECTED` and returns candidate to unassigned/regroup-needed. The matrix defines no separate A04 rejection event, so rejection is confirmed through assignment state/receipt, not an invented event name. No balances move.

**Errors/repeat.** Wrong role, no pending assignment, size conflict, already responded. Repeat shows recorded response; UI never allows a second contradictory leader response.

**Example.** Leader of subgroup 2 approves member 13; assignment awaits member acceptance. Rejection instead leaves subgroup unchanged and candidate unassigned.

### A05 member accept/reject — F-A05

**Purpose/authority.** Candidate accepts or rejects leader-approved assignment; acceptance completes admission/regrouping. [OD] §12; [A1] newcomer coverage; [D1]. Historical [S9] `approveSubgroupAssignment(bool)`.

**Actors/target.** Assigned member signs/calls; no assets.

**Proposed call.** `respondToAssignment(uint256 assignmentId, bool accepted)`.

**Availability.** S04; pending leader-approved assignment; overlay `NONE`. Fracture only for existing-member regroup response.

**Reads/fields/validation.** R03/R05/R09; assignment, subgroup, leader approval, premium requirements. Validate member identity, approval present, unexpired, no prior response, subgroup still valid for intended effective period.

**Preview/signing.** Acceptance admits/regroups but does not itself grant coverage; show A06 full-newcomer amount `basePremium+savingsTarget` or the optional savings-only amount `floor(11*originalPremium/10)`, with the 1.2× target `floor(6*originalPremium/5)` and no coverage for a savings-only first period. Rejection leaves member unassigned/regroup-needed and does not itself create a refund. One signature.

**Transition/events.** Accept: set subgroup, `ACTIVE/ASSIGNED` or `REGROUPED`, emit `AssignmentAccepted`. Reject: close assignment and emit `AssignmentRejected`. No balances move.

**Errors/repeat.** No approval, wrong member, expired, subgroup conflict, already responded. Another device's response is shown, not retried.

**Example.** Member 13 accepts subgroup 2 and becomes eligible to pay; coverage begins only after exact payment and valid subgroup at close.

### A06 payPremium — F-A06

**Purpose/authority.** Pay one exact required premium in Stage 1. [OD] §2, §8; [A1] premium window; [D1] first-period/too-little/too-much flowchart; [S1] “Premiums Payment Window.” Historical [S9] `payPremium(bool)` is superseded: it recalculates savings from current base premium and permits partial application.

**Actors/target.** Member signs/calls; community is target; member wallet is asset sender via token `transferFrom`.

**Proposed call.** `payPremium(uint256 periodId, uint256 amount, uint256 nonce, uint256[] applyRefundIds, bytes autopaySignature)`; `amount` is the positive total funding amount in minor units, `applyRefundIds` selects same-member `AVAILABLE` credits, and `autopaySignature` is empty for a direct call or the bound A07 execution authorization. The contract applies validated credit first and pulls only `externalRemainder = amount - appliedCredit`; token value is zero and approval is separate.

**Availability.** S05; Stage 1 for period; member active/assigned or eligible unpaid-invalid return; overlay `NONE`; not already paid. `INITIALIZED` uses first/second rules; `DEFAULT/FRACTURED` normal rules. Exact Stage 1 end is expired.

**Reads/fields.** R02/R03/R04/R08/R10; period, same-member `AVAILABLE` credits, balance, allowance, savings, validN, base/original/target, newcomer/initialization payment count. Editor accepts integer minor units and defaults to exact Q; the preview separately shows applied credit and wallet remainder and labels whether Q is full newcomer, savings-only 1.1×, second initialization, or ordinary.

**Validation/order.** Sync; member/window/state; unpaid; quote Q. Q is `floor(11*originalPremium/10)` for first initialization or a chosen newcomer savings-only month, `basePremium+max(0,savingsTarget-savings)` for second initialization/after a savings-only month, `basePremium+savingsTarget` for a full newcomer, and `basePremium+max(0,savingsTarget-savings)` otherwise. Then require amount > 0; every applied credit belongs to the member and is `AVAILABLE`, with applied credit ≤ amount; compute `externalRemainder = amount - appliedCredit`; validate balance/allowance for that remainder; if the remainder is positive, exact `transferFrom` of only the remainder and community balance delta == external remainder (zero remainder performs no token call). Fee-on-transfer tokens unsupported.

**Preview.** Separate approval for the exact wallet remainder if needed; applied same-member credit first, wallet debit second; premium to period escrow; savings increase; excess refund credit or entire underpayment credit; coverage provisional until Stage 1 close and subgroup 4–7 validation; first initialization period “no coverage”; gas/quote block. Applied credits are consumed whether the attempt is underpaid or fully funded.

**Transition/accounting.** Consume selected credits before classification. If `amount < Q`: create refund credit for the full funding amount `amount` (applied credit plus any external pull), mark failed/unpaid, emit `PaymentRejected`; no escrow/savings credit. If `amount >= Q`: for a savings-only first initialization/newcomer period, credit all Q to savings and no premium to escrow; otherwise credit base premium to period escrow and replenishment to savings. Credit `amount-Q` to a new refund credit and mark paid. Contract balance increases only by the external remainder; consumed credit reduces existing refund liability without an external flow. Savings-only first init/newcomer increments the relevant count and never marks coverage. Second init funds premium/savings but initialization period remains uncovered. A full newcomer or normal payment becomes covered only at Stage 1 close if subgroup has 4–7 paid members.

**Events/postcondition.** `PremiumPaid` or `PaymentRejected`. Savings, refund, and member-status changes are verified through R03/R04/R08, not additional invented events. Success shows receipt, savings, refund, period status, next action.

**Errors/failure.** Allowance/balance, token failure/delta mismatch, stale quote, already paid, expired. Token failure reverts all accounting. Underpayment succeeds but leaves member unpaid. Dropped/replaced follows §3.

**Examples.** Q `167,500,000`: pay `167,000,000` → refund `167,000,000`, unpaid; pay `168,000,000` → required buckets funded, refund `500,000`. With same-member `AVAILABLE` credit `100,000,000` and amount `200,000,000`, consume that credit first and pull only `100,000,000`; if Q is `200,000,000`, no excess refund is created. First init `110,000,000` → savings `110,000,000`, no premium escrow/no coverage.

### A07 authorizeAutopay — F-A07

**Purpose/authority.** Pre-authorize permissionless Stage 1 autopay for one period. [OD] §8; [D2] payment-default note; [S1] authorization. No equivalent mandate exists in [S9].

**Actors/target.** Member signs mandate; any caller materializes via A30; community pulls from member wallet. Approval is separate.

**Proposed calls.** Token `approve(community, cap)`; community `authorizeAutopay(uint256 periodId, uint256 maxAmount, uint256 nonce, uint256 deadline, bytes memberSignature)`. `maxAmount` is a strictly positive minor-unit cap, not the charge; deadline ≤ Stage 1 end; the signature binds member/token/period/cap/nonce/deadline.

**Availability.** S06; before the target Stage 1 closes; active/eligible member; overlay `NONE`. A new signed authorization with a fresh nonce may replace an unexecuted mandate for the same period. There is **no protocol revoke action** in A07. To stop relying on an unexecuted mandate, submit a replacement authorization with a new nonce (or allow it to expire); token allowance revocation is a separate ERC-20 action and does not revoke the mandate. Zero is not a valid cap.

**Reads/fields/validation.** R02/R03/R04/R10; period, estimated Q, same-member credits, cap, balance, allowance, nonce/deadline. Require cap > 0, bound expiry, signed mandate, and no executed mandate.

**Preview/signing.** Two ordered transactions: token approval, then community mandate. Autopay applies same-member `AVAILABLE` credit first and pulls only the remainder of actual Q, never the cap. Q > cap is a business rejection recorded as `PaymentRejected` with ordinary unpaid-invalid treatment at close; a token-transfer failure reverts atomically and leaves ordinary nonpayment without a successful rejection event. To disable an unexecuted mandate, submit a signed replacement with a new nonce; do not call A07 with cap `0` and do not offer a protocol “Revoke autopay” control. A separate token allowance revoke may reduce future spending permission but does not revoke the stored mandate or prevent its permissionless execution attempt.

**Transition/events.** Store mandate; emit `AutopayAuthorized`. At Stage 1 opening A30/lazy sync computes Q, checks cap/allowance/balance, applies validated credit, exact-pulls only the external remainder, applies A06 accounting, marks executed, and emits `PremiumPaid(automatic=true)` or `PaymentRejected` for a successful business-rejection/underpayment path. A token-transfer failure reverts atomically and emits no successful payment/rejection event.

**Errors/resume.** Approval-only and mandate-only are visible incomplete states. Executed repeat shows receipt, never second pull. Offline/uninstalled app does not prevent permissionless execution.

**Example.** Cap `200,000,000`, Q `167,500,000`; A30 pulls exactly Q; unused allowance is not a refund.

### A08 authorizeAutoFinalize — F-A08

**Purpose/authority.** Standing advance authorization to release claim payment on inaction. [OD] §8; [A2]; [D2] teal note. No [S9] equivalent.

**Actors/target.** Member signs typed authorization; any caller materializes via A15/A30; no asset approval.

**Proposed call.** `authorizeAutoFinalize(uint256 nonce, uint256 expiry)`; domain includes chain, community, member, action, nonce, expiry.

**Availability.** S06; active member; no overlay. Recommended at admission/before whitelist.

**Reads/fields/validation.** R03/R06/R09; member authorization epoch/nonce/deadline, relevant claim snapshots, role/member validity. Validate active member, unexpired authorization, domain binding, and no replay.

**Preview/signing.** Explicit A12 overrides; A13 defects; inaction auto-finalizes at Stage 3 close for claims whose whitelist snapshot includes the authorization; works offline/uninstalled. Show expiry and A09 limitation.

**Transition/events.** Store authorization epoch/nonce; emit `AutoFinalizeAuthorized`. A11 snapshots authorized eligible members per claim. Stage 3 close emits `ClaimFinalized(explicit=false)` for snapshot members without response.

**Errors/repeat.** Wrong member, expired, terminated. Same nonce idempotent; new nonce rotates. Authorization absent at whitelist is not added retroactively; A12 explicit consent required.

**Example.** Authorize March 1; claim whitelisted March 10 snapshots member; phone offline through Stage 3; A30 April 4 emits automatic finalization.

### A09 revokeAutoFinalize — F-A09

**Purpose/authority.** Revoke standing authorization for claims not yet whitelisted. [OD] §8 establishes advance authorization; revocation scope is **implementation choice IC-AUTH-01** to avoid retroactively removing consent from an already-public claim.

**Actors/target.** Member signs/calls; no assets.

**Proposed call.** `revokeAutoFinalize(uint256 nonce, uint256 expiry)`.

**Availability.** S06; active member; no overlay. Pending claims already whitelisted are shown but not changed.

**Reads/fields/validation.** R03/R06/R09; authorization epoch/nonce, frozen versus future whitelist snapshots, member validity. Validate active member, domain binding, and no replay.

**Preview/signing.** List claims already whitelisted (“still covered by snapshot”) and future claims (“will require explicit A12 during Stage 3”). Warn that no action during Stage 3 without authorization leaves claim `AWAITING_MEMBER`; after Stage 3 closes neither late A12 consent nor A13 is available, and ordinary settlement/refund/termination rules apply.

**Transition/events.** Increment authorization epoch, mark standing authorization revoked, emit `AutoFinalizeRevoked`. Existing whitelist snapshots remain immutable.

**Errors/repeat.** Already revoked is idempotent; wrong member/expired reverts. Re-authorization requires A08 with a new nonce.

**Example.** Revoke March 20; claim whitelisted March 10 still auto-finalizes; claim whitelisted March 21 does not.

### A10 fileClaimCommitment — F-A10

**Purpose/authority.** Commit an off-chain filed claim/evidence version without publishing sensitive evidence. [OD] §8, §10; [A1] 36-day rule; [A2]; [S1] filing. Historical [S9] `submitClaim()` lacked evidence fields and is superseded.

**Actors/target.** Eligible claimant signs/calls; no assets.

**Proposed call.** `fileClaimCommitment(uint256 incidentPeriodId, uint64 incidentAt, address[] coClaimants, bytes32 evidenceHash, uint32 evidenceVersion, bytes32 filingHash, uint256 nonce)`.

**Off-chain filing.** S08 collects incident date/time/timezone, charter category, narrative, witnesses, encrypted evidence, confidentiality/consent, co-claimants, contact preference. Service returns evidence hash/version and filing hash. Initial status `FILED_OFFCHAIN`; A10 makes it `COMMITTED`.

**Availability/validation.** Claimant covered for incident period, including graceful-exit final period; not terminated; no overlay. Incident days 1–3 use that month's whitelist window; later incidents use next month days 1–15, enforcing [A1]'s 36-day maximum. Verify unique claimants, incident in period, hashes/version, one active claim per claimant/incident period, nonce.

**Reads/fields.** R02/R03/R06 plus UI-only U11; incident period/window, member coverage/status, existing claims, evidence manifest/hash/version. U11 never proves on-chain eligibility.

**Preview/signing.** Public period/timestamp/claimants/hash/version; hidden evidence; deadline; no payout promise; secretary discretion; gas. One signature.

**Transition/events.** Create claim ID `FILED/COMMITTED`; emit `ClaimFiled`. A pre-whitelist revision calls A10 with claim ID/next version and emits `ClaimFiled` carrying the new version/hash; post-whitelist immutable.

**Errors/resume.** Ineligible, late, duplicate, invalid hash/period/state. Off-chain filing may survive dropped A10; restart matches filing hash before recommitment.

**Example.** March 20 incident → whitelist by April 15 community-time end; evidence v1 committed; secretary sees hash, authorized reviewers see encrypted files.

### A11 whitelistClaim — F-A11

**Purpose/authority.** Secretary-only whitelist after charter review/write-up. [OD] §8, §12; [A1]/[A2]; [A3]. Historical [S9] `whitelistClaim(uint256)`.

**Actors/target.** Secretary signs/calls; no assets.

**Proposed call.** `whitelistClaim(uint256 claimId, bytes32 reviewHash, bytes32 writeupHash, bytes32 leaderReviewHash)`.

**Availability.** S09; applicable Stage 2A; `DEFAULT/FRACTURED`; overlay `NONE`; committed claim, not already whitelisted/rejected.

**Reads/fields/validation.** R02/R03/R06/R09/U11; review packet, evidence version, eligibility snapshot, write-up, off-chain leader vibe-check. Validate secretary/window/hash/claimants. Vibe-check is charter/off-chain, not contract voting; only its hash is recorded.

**Preview/signing.** Claimants, incident/whitelist periods, evidence hash/version, review hashes, A08 snapshot, settled D-02 `SPLIT_PERIOD_CR` aggregate formula (one period CR split across all frozen whitelisted claimants, floor equal shares and lowest-ID residue), secretary accountability. One signature.

**Transition/events.** Set `WHITELISTED`; freeze claimant/evidence set; snapshot eligible members' A08; emit `ClaimWhitelisted` with secretary/hashes/claimants/time. No funds move.

**Errors/repeat.** Wrong role/window/state, invalid evidence, already whitelisted. Repeat shows receipt. Missing secretary blocks A11, not filing/reminders/permissionless time.

**Example.** Claim 7 for March with two claimants; CR `2,200,000,000` gives provisional `1,100,000,000` each.

### A12 finalizeClaim — F-A12

**Purpose/authority.** Explicit member finalization during Stage 3. [OD] §8; [A2] §4; [D2]. No exact explicit-finalize function exists in [S9]; `defectFromCommunity()` is the historical opposing action.

**Actors/target.** Eligible member signs/calls; no immediate asset transfer.

**Proposed call.** `finalizeClaim(uint256 claimId, uint256 nonce)`.

**Availability.** S10; Stage 3 only; eligible response set; no prior finalize/defect; overlay `NONE`. There is no post-close A12 path: once Stage 3 closes, missing/revoked-at-whitelist authorization cannot be cured by late consent, and defection is also closed.

**Reads/fields/validation.** R02/R03/R06; claim, evidence hash, CR, claimant count/award, A08 snapshot, response. Validate member, open Stage 3 window, and no conflict; no post-close/late-consent branch exists.

**Preview/signing.** “Release my period escrow contribution toward this claim”; award split, full-CR requirement, no truth verdict, irreversible finalization, A13 becomes unavailable. One signature.

**Transition/events.** Record `FINALIZED_EXPLICIT`; emit `ClaimFinalized(explicit=true)`. All responses complete → A15/A20 funding logic; no partial payout.

**Errors/repeat.** Already responded, wrong member, Stage 3 closed, not whitelisted. Other-device response shown; dropped tx reconciled by claim/member.

**Example.** Member 4 finalizes claim 7 April 1; automatic finalization will not duplicate it.

### A13 defect — F-A13

**Purpose/authority.** Irrevocable Stage 3 defection with immediate all-funds push. [OD] §3, §5, §8; [A2]; [D3]. Historical [S9] `defectFromCommunity()` used pending refunds and a superseded fracture comparator.

**Actors/target.** Member signs/calls; community pushes tokens to registered member key in same transaction.

**Proposed call.** `defect(uint256 claimId, uint256 nonce)`.

**Availability.** S10; Stage 3; eligible response set; no prior response; overlay `NONE`; default/fractured. No warning/leader acknowledgment on-chain.

**Reads/fields/validation.** R01/R02/R03/R04/R05/R06/R07/R08/R10; affected claim, all escrow contributions, savings, credits, subgroup remaining count, two-shortfall preview. Validate member/window/no response; compute funds/shortfalls before external call.

**Preview.** Permanent exit; exact immediate transfer; all savings/premiums/credits returned; affected escrows, subgroup-first allocation, paid-invalid effects, and fracture count/D-01. The cure branch MUST be computed from actual withdrawals: only withdrawals from **both** the LastMonth claim escrow and the Current premium escrow create dual-escrow PTD with two shortfalls due no later than A13 time + 24 hours; a one-escrow or ordinary defect shows the ordinary 72-hour halt deadline measured from Stage 3 close, never a 24-hour timer. Triggered paid-invalid refunds stay community-wide. Irreversibility checkbox is UI-only.

**Transition/accounting.** Snapshot all member-owned funds. Debit buckets, create credit then same-tx payment, zero balances, set `DEFECTED`, remove from subgroup; if < 4 remain, invalidate and mark remaining paid-invalid. Create a defector shortfall for each affected escrow; allocate remaining subgroup savings, then valid community equally, then secretary residual. If both LastMonth claim and Current premium contributions were withdrawn, mark the condition `PTD` and give **both** shortfalls deadlines of at most A13 time + 86,400 seconds. Otherwise record the ordinary cause and use the Stage 3 close + 259,200-seconds halt deadline; do not create a PTD timer. Increment period defector count/reset recovery; evaluate D-01.

**External call/atomicity.** Final exact token transfer verifies recipient delta. Failure reverts credits, debits, status, shortfalls, events.

**Errors/repeat.** `E_WRONG_STATE`, `E_OUTSIDE_WINDOW`, `E_ALREADY_RESPONDED`, `E_TOKEN_TRANSFER_FAILED`, `E_TOKEN_DELTA_MISMATCH`. Successful repeat returns existing receipt; conflicting replay cannot change the outcome.

**Events/postcondition.** `MemberDefected`; the same-tx defector transfer is verified through R03/R04/R07/R10 and the token receipt. Refund, shortfall, savings, subgroup, and fracture changes are ledger postconditions, not additional protocol event names. S10 shows permanent exit/transfer; affected members get alerts.

**Example.** Member paid `137,500,000` next premium and has `120,000,000` savings: receives `257,500,000` immediately; both escrows get cause-coded shortfalls.

### A14 closePremiumWindow — F-A14

**Purpose/authority.** Permissionless targeted materialization of a due Stage 1 close; not a secretary privilege. [OD] §1, §4; [A1] Stage 1 close; [D1] node 71. Historical [S9] `advancePeriod()`/`updateMemberStatus()` are superseded secretary-triggered fixed-period logic.

**Actors/target.** Any connected wallet/keeper signs/calls; no assets.

**Proposed call.** `closePremiumWindow(uint256 periodId)`.

**Availability.** S17; callable anytime but succeeds only when that period's Stage 1 close is due and not materialized. Lazy sync on any call may already have performed it.

**Reads/validation.** R01/R02/R03/R04/R05/R07; period boundary, materialized boundary, paid roster, subgroup counts, escrow/CR. Validate due/unprocessed; then run standard chronological sync.

**Preview/signing.** Show every due classification and allocation: under/overpay credits, unpaid-invalid, paid-invalid, subgroup validity, shortfalls, freeze/termination boundary, events to be emitted. Gas only.

**Transition/events.** Execute §4.3 Stage 1 close: classify payments; validate 4–7 paid subgroups; mark paid members in <4 subgroups paid-invalid; create unpaid/paid-invalid shortfalls; allocate community-wide excluding paid-invalid; compare Next escrow to CR; enter `PREMIUM_FREEZE` if short; emit `PremiumWindowClosed`. Status, shortfall, savings, and refund changes are verified through R03/R04/R07/R08, not separate invented events.

**Errors/repeat/failure.** Already closed returns `NOTHING_TO_SYNC` or existing summary; no duplicate allocation. `E_OUTSIDE_WINDOW`, `E_NOTHING_TO_SYNC`, or transfer failure leaves stored state unchanged; any later call catches up.

**Example.** 16 paid across valid subgroups and Next escrow below CR by `10,000,000`; A14 allocates savings then opens 24-hour freeze.

### A15 closeStage3 — F-A15

**Purpose/authority.** Permissionless targeted materialization of due Stage 3 close, auto-finalization, settlement test, refund maturity, recovery. [OD] §1, §6, §8; [A1]/[A2]; [D2]. Historical [S9] `advancePeriod()` is superseded.

**Actors/target.** Any wallet/keeper signs/calls; may trigger outbound payout through the same atomic settlement engine.

**Proposed call.** `closeStage3(uint256 incidentPeriodId)`.

**Availability.** S17; due and unprocessed Stage 3 close. A30/any call may already have processed it.

**Reads/validation.** R01/R02/R03/R04/R05/R06/R07/R08; responses, A08 snapshot, defectors, claimant set, escrow/CR, refund queue, stable-period count. Validate due/unprocessed.

**Preview/signing.** List automatic finalizations, defector shortfalls, paid-invalid effects, full-CR test, claimant awards/residue, the applicable halt/PTD/termination deadline, refund maturity, recovery result. A pre-existing active dual-escrow PTD cure keeps its ≤24-hour deadlines; an ordinary or one-escrow defect uses the 72-hour halt from Stage 3 close. Gas; no signer asset cost unless caller is also a claimant receiving tokens.

**Transition/events.** Apply §4.3: auto-finalize authorized nonresponders; detect missing authorization without permitting post-close A12; apply defector/paid-invalid accounting; if full CR funded, atomically pay all claimants; else retain an already-active dual-escrow PTD cure with its ≤24-hour deadlines, or enter ordinary `CLAIM_HALT` for exactly 72 hours from Stage 3 close. Mature normal refunds or queue during fracture; release `N-3`; evaluate three stable periods and flush queue on recovery. Emit `Stage3Closed` and the applicable canonical child events.

**Errors/repeat/failure.** Idempotent; duplicate close cannot repay. `E_NOTHING_TO_SYNC`, `E_CLAIM_NOT_FUNDED`, or `E_PAYOUT_TRANSFER_FAILED` leaves the close unapplied; payout failure reverts auto-finalization events, and a later call retries.

**Example.** Two claimants, CR `2,200,000,000`, IDs 5 and 9: awards `1,100,000,000` each; one failed transfer reverts both.

### A16 injectShortfall — F-A16

**Purpose/authority.** Secretary-only residual injection during premium freeze, ordinary claim halt, or an active dual-escrow PTD cure. [OD] §4; [D1] nodes 161–162; [S1] “Secretary Injects Funds.” Historical [S9] `injectFunds()` and `divideShortfall()` are superseded: target Next escrow was missing and division is now automatic.

**Actors/target.** Secretary signs/calls; secretary wallet funds via exact `transferFrom`; approval separate.

**Proposed call.** `injectShortfall(uint256 shortfallId, uint256 amount, uint256 nonce)`; amount must equal current residual.

**Availability.** S12; due `PREMIUM_FREEZE`, ordinary `CLAIM_HALT`, **or active dual-escrow PTD cure**; base default/fractured; before the applicable deadline; shortfall open. Active PTD permits A16 during Stage 3 even before A15 has materialized `CLAIM_HALT`. Only secretary.

**Reads/fields/validation.** R01/R02/R04/R07/R09/R10; shortfall cause/escrow/deadline/residual, PTD linkage of both escrows, token balance/allowance. Validate secretary, one of the three permitted cure conditions, due window, exact residual, balance/allowance; sync first. An ordinary/one-escrow defect never enables the PTD branch.

**Preview/signing.** Separate approval then injection; exact residual, receiving immutable escrow/period, remaining shortfall after, cure/termination result, no member charge, no refund to secretary. One injection signature.

**Transition/accounting.** Exact `transferFrom(secretary, community, residual)` with delta check; increase only named escrow; mark shortfall cured; record secretary inflow historically without double counting; clear the cured overlay/PTD condition only if no other blocking obligation remains (an active dual-escrow PTD cure requires both linked shortfalls cured); if claim now fully funded, atomically pay all claimants; emit `SecretaryInjected` and, when settlement occurs, the canonical `ClaimPaid`/time-trigger events. Other ledger changes are read postconditions.

**Errors/failure.** Wrong role/state, stale residual, insufficient allowance/balance, token failure/delta mismatch, deadline passed. Any failure reverts all. Repeat after cure shows receipt; no over-injection.

**Example.** Residual `10,000,000`; secretary approves/injects exactly that; Next escrow meets CR, freeze clears, no termination.

### A17 declareGracefulExit — F-A17

**Purpose/authority.** Member self-declares notice-based graceful exit preserving final-period coverage. [OD] §10; [D1] node 112; [A1] claim rights; [A4]. Historical [S9] `leaveSubgroup()` is not graceful exit and is superseded.

**Actors/target.** Member signs/calls; no immediate asset transfer.

**Proposed call.** `declareGracefulExit(uint256 finalPeriodId, uint256 nonce)`.

**Availability.** S14; active member; no overlay; notice signature at least 15 calendar days before final period's Stage 1 start; projected subgroup after departure remains 4–7; final premium is paid or remains payable in its Stage 1 window. Declaration is provisional, not an effective exit.

**Reads/fields/validation.** R01/R02/R03/R04/R05/R06/R07/R08; subgroup, candidate final period, Stage 1 start, notice deadline, premium status, queued refunds, final claim settlement, and shortfalls. Validate member, timing, size, no existing exit, final-period eligibility; the same reads are revalidated after settlement at effectiveness.

**Preview/signing.** Notice timestamp, final covered period, final premium amount/status, effective exit at final period's Stage 3 close after claim settlement, retained claim right for final period, no shortfall, no recovery reset, queued refunds released to credits at effective exit (not instant), and A19 pull requirement. One signature.

**Transition/events.** Set `EXITING`, record notice/final period, emit `GracefulExitDeclared`. At the final period's Stage 3 close, **after final claim settlement and savings/shortfall debits**, A15/A30 MUST revalidate final-premium payment, subgroup validity, absence of shortfall, and every other exit condition. Only if all pass does it set `GRACEFUL_EXITED`, remove the member from the future denominator, release all queued refunds to available credits, preserve final-period claim eligibility, and emit `GracefulExitEffective`. If revalidation fails, no graceful exit occurs: the member remains subject to ordinary unpaid-invalid/quit rules, with no `GracefulExitEffective` event and no recovery reset. Savings not needed for obligations become refund credit only on successful effectiveness; final-period obligations are resolved first.

**Errors/repeat.** Too-late notice, subgroup would fall below 4, overlay, already exiting. If payment, subgroup, shortfall, or any other revalidation fails at effectiveness, graceful exit fails and ordinary unpaid-invalid/quit rules apply; no silent conversion to quit outside fracture.

**Example.** Notice March 1 for April Stage 1 (31 days); subgroup 6→5; April premium paid; member covered for April and exits after April Stage 3, with claim rights retained.

### A18 quit — F-A18

**Purpose/authority.** Non-graceful immediate departure; resets recovery and returns funds not owed to a claimant. [OD] §5–§7, §11; [A4]. Historical [S9] `leaveSubgroup()` conflated departure with paid-invalid and is superseded.

**Actors/target.** Member signs/calls. **Implementation choice IC-ROLE-03:** Advocate may execute a separate evidence-backed forced-removal variant, preserving Advocate-only removal authority; it uses the same financial rules and requires an evidence hash.

**Proposed calls.** `quit(uint256 nonce)`; Advocate variant `removeMember(address member, bytes32 evidenceHash, uint256 nonce)`.

**Availability.** S14/S03; active/exiting/unpaid-invalid/paid-invalid member as applicable; no overlay; not terminated. During fracture, nonpayment/quit remains a quit and resets recovery.

**Reads/fields/validation.** R01/R02/R03/R04/R05/R06/R07/R08/R09; all funds, claimant obligations, subgroup remaining count, queued refunds. Validate signer authority and evidence for forced removal; compute returnable amount excluding funds owed to claimants.

**Preview/signing.** Immediate membership loss, no final-period coverage after effective quit, subgroup invalidation consequences, recovery reset, refund credits by source, queued refunds flushed to credits, claim obligations retained, A19 required. Forced removal shows evidence hash and member notice off-chain; no secretary override.

**Transition/events.** Set `QUIT/REMOVED`, remove from active subgroup, invalidate/regroup-needed if <4, reset stable-period count, calculate returnable funds, release queued refunds, credit refunds, and emit `MemberQuit` for both member quit and Advocate forced removal. Refund-status changes are verified through R08; no separate removal/refund-release event is invented. No automatic push; A19 pulls.

**Errors/repeat.** Wrong authority, no membership, overlay, terminated. Repeat shows existing exit. If claimant obligation makes amount zero, UI explains rather than showing a failed withdrawal.

**Example.** Member with `50,000,000` savings and no claim-obligated premium quits during fracture; queued `20,000,000` also becomes credit; recovery resets; member withdraws `70,000,000` via A19.

### A19 withdrawRefund — F-A19

**Purpose/authority.** Member pulls mature refund credit. [OD] §5, §7; [A1] day-4 refunds; [S1] withdrawals. Historical [S9] `withdrawRefund()` is the direct ancestor; `issueRefund(bool)` push behavior is not used for normal refunds.

**Actors/target.** Credit owner signs/calls; community transfers tokens to registered key.

**Proposed call.** `withdrawRefund(uint256 refundId)` or `withdrawAllRefunds()`; canonical UI uses per-credit IDs for auditability.

**Availability.** S13/S18; `AVAILABLE` credit; member key matches owner; overlay rules in §4.2; terminated allows refunds.

**Reads/fields/validation.** R02/R03/R08/R10; credit ID, amount, source period, status, token balance. Validate available/not paid/no halt block/nonzero.

**Preview/signing.** Exact token received, credit removed, no coverage/savings effect, gas, destination key. No approval.

**Transition/external call.** Zero credit before transfer, exact token transfer, verify recipient delta, mark `PAID`, emit `RefundWithdrawn`. Failure reverts zeroing and event; credit remains available.

**Errors/repeat.** Not available, already paid, zero, halt, transfer failure. Another device's withdrawal is detected by credit status/history.

**Example.** Available credit `500,000`; A19 transfers `500,000`, marks paid; retry returns `E_REFUND_ALREADY_PAID` with receipt.

### A20 claimPayout — F-A20

**Purpose/authority.** Permissionless atomic payout of a funded incident period's full CR to all unique whitelisted claimants. [OD] §7–§8; [A1]/[A2]; [D2]. Historical [S9] `withdrawClaimFund(bool)` allowed partial/deficit payout and is superseded.

**Actors/target.** Claimant or any keeper signs/calls; community is asset sender; recipients are all unique claimants. No approval.

**Proposed call.** `claimPayout(uint256 incidentPeriodId)`.

**Availability.** S07/S18; in an active community, claim set finalized, applicable full CR funded/reserved, no unresolved shortfall, and no prior payout. In `CLAIM_HALT`, allowed only once A16 or savings allocation makes CR fully funded. In `TERMINATED`, only the exact reserved entitlement created by A31 is payable; A31 creates no new full-CR award.

**Reads/validation.** R02/R04/R06/R07/R10; incident period, frozen claimant set, applicable CR or termination reserve, escrow/entitlement, shortfalls, prior payout. For an active full-CR payout compute `award=floor(CR/claimantCount)`; residue `CR-award*count` goes to the lowest claimant ID. Validate exact conservation and nonzero claimant set.

**Preview/signing.** Full CR, every claimant ID/address/award, residue recipient, escrow debit, atomic all-or-nothing warning, gas, no claimant signature required. Anyone may execute; funds always go to claimants, never caller.

**Transition/external calls.** Mark payout in progress; debit CR from named escrow; for each claimant ascending ID, zero/create entitlement then exact-transfer award; verify each recipient delta; mark all claims `PAID` only after every transfer succeeds. Emit `ClaimPaid` per claimant; settlement completion is derived from R04/R06 and the receipt, not a separate settlement event. Any transfer failure reverts all debits/marks/events; no partial payment.

**Errors/repeat.** Not funded, unresolved shortfall, already paid, transfer failure. Repeat shows settlement receipt. Dropped tx reconciled by incident period/payout ID.

**Example.** CR `2,200,000,000`, three claimants IDs 2, 8, 11: floor award `733,333,333`; residue `1` to ID 2 → `733,333,334`, others `733,333,333`.

### A21 scheduleCRChange — F-A21

**Purpose/authority.** Secretary signs a delayed CR change. [OD] §9; [S1] “The coverage requirement is changed”; [A4] zero-reserve context. Historical [S9] `updateCoverageAmount(uint256)` applied immediately and is superseded.

**Actors/target.** Secretary signs/calls; no assets.

**Proposed call.** `scheduleCRChange(uint256 newCR, uint256 nonce, uint256 deadline)`. The contract derives `effectiveAt`; the caller cannot choose an earlier instant.

**Availability.** S15; `DEFAULT` only, overlay `NONE`; secretary; no conflicting pending change; new CR > 0. Fractured and terminated communities cannot schedule CR changes.

**Reads/fields/validation.** R01/R02/R06/R09/U12; current CR, signing time, whitelist activity, next Stage 1 windows, pending change. Normal effective time is the first Stage 1 start at least `15*86400` elapsed seconds after signing. Only if no claim was whitelisted in the signing calendar month may the immediately upcoming Stage 1 start be used sooner; a claim whitelisted before that effectiveness removes the exception. This is the operational reading in [OD] §9 and canonical CR-02.

**Preview/signing.** Old/new CR, original premium, target, projected base premium/validN, effective window, no-claim exception, fracture cancellation condition, A22 implementation-choice cancellation. Optional app vote may unlock UI but is not calldata/contract logic.

**Transition/events.** Store `PENDING` change with signedAt/effectiveAt/newCR; emit `CRChangeScheduled`. At effectiveness A30 applies only if still unfractured; it recomputes original/target for future periods only, leaves existing period CRs and accrued rights unchanged, and emits the canonical time event `CRChangeEffective`. If fractured at effectiveness, emit `CRChangeCancelled(reason=FRACTURE)` without applying any overlay or changing CR.

**Errors/repeat.** Wrong role/state, fractured, zero CR, conflicting pending change, stale effective calculation. Repeat shows pending change; new signature requires A22 or effectiveness first.

**Example.** Sign March 20 with a March whitelisted claim → first Stage 1 at least `15*86400` elapsed seconds after signing; no March whitelist → the immediately upcoming Stage 1 may apply unless a claim is whitelisted before effectiveness.

### A22 cancelCRChange — F-A22

**Purpose/authority.** Secretary cancels a pending change before effectiveness. **Implementation choice IC-CR-01**, expressly permitted by the assignment; older [OD] §9 wording “only fracture” is superseded on this point.

**Actors/target.** Secretary signs/calls; no assets.

**Proposed call.** `cancelCRChange(uint256 changeId, uint256 nonce)`.

**Availability.** S15; secretary; base `DEFAULT` or `FRACTURED`; overlay `NONE`; change `PENDING`; chain timestamp strictly before `effectiveAt`; not terminated. Allowed while fractured, but never during `PREMIUM_FREEZE` or `CLAIM_HALT`. Lazy sync runs first.

**Reads/fields/validation.** R01/R02/R09/U12; change ID, PENDING status, secretary, overlay, effectiveAt, nonce. At `timestamp >= effectiveAt`, A22 is closed and cannot overlay the result.

**Preview/signing.** Change ID, old/new CR, effective time, cancellation reason, no asset effect. One signature.

**Transition/events.** Set `CANCELLED_BY_SECRETARY`; emit `CRChangeCancelled(changeId, secretary, timestamp)`. If effectiveness won the same-block race, show the `CRChangeEffective` or fracture `CRChangeCancelled` receipt and reject A22.

**Errors/repeat.** No pending change, wrong secretary, already effective/cancelled. Repeat is idempotent with existing cancellation receipt.

**Example.** Pending CR `2,500,000,000`; secretary cancels before effective Stage 1; current CR remains `2,200,000,000`.

### A23 setSecretarySuccessors — F-A23

**Purpose/authority.** Secretary maintains ordered successor list. [OD] §12; [A3] roles. Historical [S9] `defineSecretarySuccessorList(address[])` and `secretary.sol.getSecretarySuccessorList()`.

**Actors/target.** Secretary signs/calls; no assets.

**Proposed call.** `setSecretarySuccessors(address[] successors, uint256 nonce)`.

**Availability.** S16; secretary; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; no pending handover that would be invalidated.

**Reads/fields/validation.** R01/R03/R09 and UI-only U13; current secretary, member eligibility, existing list/handover, role nonce, overlay/base state. Unique nonzero active members. **Implementation choice IC-ROLE-04:** 12–35 members require at least two; >35 require at least six, following [S9] evidence. Below 12 requires at least two; no termination rule is implied.

**Preview/signing.** Ordered list, member IDs/status, threshold rationale, effect on A24/A25/A26, no money movement. One signature.

**Transition/events.** Replace list atomically; emit `SecretarySuccessorsSet`. Existing pending handover is cancelled and event emitted if list changes; UI warns before signing.

**Errors/repeat.** Wrong secretary, invalid/nonmember/duplicate, pending handover conflict. Same list/nonce idempotent.

**Example.** 22-member community sets [0xAlice,0xBob]; both become eligible for handover/emergency nomination.

### A24 requestSecretaryHandover — F-A24

**Purpose/authority.** Secretary requests orderly handover to listed successor. [OD] §12; [A3]. Historical [S9] `handoverSecretaryRoleToSuccessor(address)`.

**Actors/target.** Secretary signs/calls; successor later A25; no assets.

**Proposed call.** `requestSecretaryHandover(address nomineeMemberId, uint256 nonce)`; the nominee MUST be a nonzero listed successor. There is no zero-address or implicit fallback selection.

**Availability.** S16; secretary; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; successor list nonempty; no active ordinary or emergency handover; named nominee currently listed. The handover deadline is request time + 86,400 seconds.

**Reads/fields/validation.** R01/R02/R03/R09 and UI-only U13; secretary, named nominee's active membership and list inclusion, handover state/deadline, nonce, overlay/base state.

**Preview/signing.** Named nominee only, request/deadline, pending status, old secretary remains secretary until that nominee successfully calls A25, no money movement. If the nominee does not accept before expiry, the request is cleared with `HandoverExpired`; no other successor receives authority. One signature.

**Transition/events.** Store the named nominee and 24-hour deadline; emit `SecretaryHandoverRequested`. No role change yet.

**Errors/repeat.** Wrong secretary, zero/unlisted/inactive nominee, conflicting handover, expired request. Repeat returns the current request; no replacement is implied.

**Example.** Secretary requests Alice; only Alice may accept before the 24-hour deadline. If she does not, timeout clears the request and the old secretary remains secretary.

### A25 acceptSecretaryRole — F-A25

**Purpose/authority.** Listed successor accepts pending handover. [OD] §12; [A3]. Historical [S9] `acceptSecretaryRole()` and `secretary.sol._transferSecretary(address)`.

**Actors/target.** Listed successor signs/calls; no assets.

**Proposed call.** `acceptSecretaryRole()`.

**Availability.** S16; pending ordinary handover; caller MUST be the named nominee; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; chain timestamp strictly before the request's 24-hour deadline. Being listed is not sufficient for a different successor. At or after the deadline the request is cleared and A25 is unavailable.

**Reads/fields/validation.** R01/R02/R03/R09 and UI-only U13; pending handover, named nominee, deadline, caller eligibility, overlay/base state.

**Preview/signing.** Current/new secretary, authority gained (A11/A16/A21/A22), pending claims/shortfalls, no asset transfer. One signature.

**Transition/events.** Atomically transfer secretary role, clear handover, remove accepted successor from list, emit `SecretaryRoleAccepted`.

**Errors/repeat.** No pending handover, caller is not the named nominee, deadline reached/passed, already completed. Repeat shows role transfer receipt.

**Example.** Alice accepts her named handover before expiry; dashboard immediately shows Alice as secretary and disables old secretary's secretary-only controls.

### A26 emergencySecretaryHandoff — F-A26

**Purpose/authority.** Missing/unresponsive secretary recovery by two distinct valid members nominating the same listed successor. [OD] §12; [A3]. Historical [S9] `emergencySecretaryHandoff(address)` is evidence but its mismatched-nominee behavior is not adopted.

**Actors/target.** Two distinct valid members each sign/call; no assets.

**Proposed call.** `emergencySecretaryHandoff(address successor, uint256 nonce)`.

**Availability.** S16; base initialized/default/fractured; overlay `NONE`; successor list nonempty; no live ordinary handover. Each nominator MUST be VALID for the most recently completed period, or for the current period if none has completed; both matching nominations must occur within 24 elapsed hours and the same named period.

**Reads/fields/validation.** R02/R03/R09 and UI-only U13; chain time, valid-member fence, successor list, existing nomination/deadline, handover state, nonce, overlay/base state.

**Preview/signing.** Successor, first/second endorser, 24-elapsed-hour endorsement window and same-named-period fence, role powers transferred on second matching endorsement, no fund movement or cure/recovery reset. Each signer sees current endorsements.

**Transition/events.** First endorsement stores nominee/member/time and emits `EmergencySecretaryHandoffNominated`. Second distinct member matching nominee within 24 hours atomically transfers role, clears emergency state, removes successor, and emits `EmergencySecretaryHandoffCompleted`. A different nominee after the first reverts as a conflict and does not replace the request; after expiry a new first endorsement may start.

**Errors/repeat.** Wrong role/state, unlisted successor, same signer twice, conflict, expired window, no successor list. Repeat endorsement by same signer is idempotent and cannot count twice.

**Example.** Alice and Bob endorse Carol; Carol becomes secretary. If successor list is empty, UI states no on-chain recovery exists in this release; secretary-only actions remain blocked while permissionless time continues.

### A27 replaceMemberKey — F-A27

**Purpose/authority.** Rotate a member signing key without changing member ID or funds. Role/key evidence: [A3], [OD] §12; no [S9] member-key rotation function exists. Dual-signature mechanics are **implementation choice IC-ROLE-08**.

**Actors/target.** Old and new keys sign typed authorization; either may submit; no assets.

**Proposed call.** `replaceMemberKey(uint256 memberId, address newKey, uint256 nonce, uint256 expiry, bytes oldKeySignature, bytes newKeySignature)`.

**Availability.** S16; current member key; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; new key nonzero, distinct from old key, and not another member's key.

**Reads/fields/validation.** R01/R03/R09; member ID, old/new address, nonce/deadline, pending authorizations. Validate both signatures/domain, no nonce replay, new key uniqueness.

**Preview/signing.** Funds/status/subgroup/coverage/obligations preserved; old key disabled atomically; **all old-key autopay, auto-finalize, assignment, and other member authorizations invalidated**; refunds/payouts go to new key; a personally held role rebinds to the new key without changing the role holder; lost old key has no recovery in this release. Two signatures, one transaction.

**Transition/events.** Replace signing address, increment key epoch, invalidate every authorization issued by the old key, emit `MemberKeyReplaced(memberId, oldKey, newKey, nonce)`. No balance change and no cure/recovery reset.

**Errors/resume.** Bad/missing signature, reused nonce, duplicate key, terminated. Multi-device: new device can submit only after both signatures; restart recovers typed-data draft securely.

**Example.** Member 7 rotates laptop key to phone key; savings `120,000,000` and refund credits remain with member ID 7.

### A28 setAdvocate — F-A28

**Purpose/authority.** Secretary appoints a replacement Community Advocate. [OD] §12; [A3]; canonical ROLE-01/IC-08. No direct [S9] Advocate function exists. Secretary appointment without current-Advocate co-signature is **implementation choice IC-ROLE-07**.

**Actors/target.** Secretary signs/calls; no assets. The current Advocate does not appoint their own successor.

**Proposed call.** `setAdvocate(address newAdvocate, uint256 nonce, uint256 deadline)`.

**Availability.** S16; secretary; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; new Advocate nonzero active member; unexpired deadline. If the new Advocate address equals the secretary address, the community MUST have 12–24 members; otherwise the appointment is rejected.

**Reads/fields/validation.** R01/R03/R09; current/new Advocate, secretary authority, nominee active membership, current member count for the 12–24 overlap fence, role nonce/deadline, overlay/base state.

**Preview/signing.** Addition/removal authority transfer, current nominee, shared-address eligibility (12–24 members only), no money effect, no cure/recovery reset. One secretary signature.

**Transition/events.** Atomically replace Advocate and increment role version; emit `AdvocateChanged(old,new)`. Old Advocate immediately loses A03/A18 removal authority. The new Advocate never gains A29 leader-appointment authority.

**Errors/repeat.** Wrong secretary, invalid/inactive member, prohibited secretary/Advocate overlap outside 12–24 members, overlay, terminated, expired authorization. Lost Advocate key is recoverable through this secretary appointment; missing secretary follows A23–A26 without inventing another override.

**Example.** Secretary appoints Bob as Advocate; Bob can invite/remove members, while subgroup leaders are changed only through A29.

### A29 setSubgroupLeader — F-A29

**Purpose/authority.** Outgoing subgroup leader appoints a replacement; the secretary has a fallback only after seven elapsed leader-inactive days. [A3]; [OD] §12; canonical ROLE-01/IC-08. The Advocate never calls A29. **Implementation choice IC-ROLE-01** governs A02 shell creation, not leader appointment.

**Actors/target.** Outgoing leader signs/calls; alternatively the secretary signs/calls only when `block.timestamp >= leaderInactiveSince + 7*86400`; no assets.

**Proposed call.** `setSubgroupLeader(uint256 subgroupId, uint256 newLeaderMemberId, uint256 nonce, uint256 deadline)`.

**Availability.** S16/S04; subgroup exists; authorizer is the outgoing leader or the secretary after the seven-inactive-day fence; new leader is an active member of that subgroup; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated. Advocate calls always revert.

**Reads/fields/validation.** R01/R03/R05/R09; subgroup, outgoing/new leader IDs, `leaderInactiveSince`, chain timestamp, authorizer role, nonce/deadline, overlay/base state.

**Preview/signing.** Old/new leader, inactivity proof for secretary fallback, pending assignments affected, A04 authority transfer. One authorized signature.

**Transition/events.** Set leader, clear `leaderInactiveSince`, increment role version; emit `SubgroupLeaderChanged(subgroupId, oldLeaderMemberId, newLeaderMemberId, authority)`. Existing pending A04 requests remain pending for the new leader; previously valid approvals remain valid. No balances, cure clocks, or recovery count change. Neither secretary fallback nor Advocate status supplies A04 approval.

**Errors/repeat.** Wrong role, secretary fallback before seven inactive days, Advocate caller, leader not an active subgroup member, invalid subgroup, overlay/terminated, expired authorization. Repeat same leader is idempotent.

**Example.** Subgroup 2 leader Alice appoints Bob; Bob alone can approve new A04 assignments. Secretary fallback before seven inactive days reverts.

### A30 syncTime — F-A30

**Purpose/authority.** Permissionless materialization of every due calendar/accounting transition. [OD] §1, §6; [D2]; [S1] automatic time. Historical [S9] `advancePeriod()` and `extendPeriodByOneDay()` are superseded.

**Actors/target.** Any wallet/keeper signs/calls; caller pays gas only; contract may pull authorized autopay or push funded claimant/defector transfers as due transitions require.

**Proposed call.** `syncTime()`.

**Availability.** S01/S17; all base states, including terminated for status/idempotence. No role requirement.

**Reads/validation.** R01–R10; chain timestamp, last materialized boundary, due queue, effective preview. No user input beyond confirmation.

**Preview/signing.** Chronological list of due transitions, affected periods/claims/refunds, any autopay pulls, allocations, payouts, state changes, gas estimate, and “events emitted only if this transaction confirms.” One signature.

**Transition/events.** Run §4.3 through current block timestamp. Emit `TimeSynchronized(dueIds[])` plus every applicable canonical child event. No due work emits only `TimeSynchronized` or returns `NOTHING_TO_SYNC` without state change.

**Errors/failure/resume.** `E_NOTHING_TO_SYNC`, `E_TOKEN_TRANSFER_FAILED`, or `E_PAYOUT_TRANSFER_FAILED`. Any child external-transfer failure reverts entire catch-up atomically; no partial chronology. Later call retries from last materialized boundary. App need not remain open; any keeper or user call provides liveness.

**Example.** Last sync Feb 28; a later call catches up each due instant in canonical order: cure expiry/A31 if due, then `T-ME`, A14 Stage 1 close, and S2A at March 1; later due instants process A15 Stage 3 close before non-expiring cure end and day-4 refunds, followed by N-3, CR effect, recovery, and handover only when due.

### A31 terminate — F-A31

**Purpose/authority.** Permissionless materialization of termination only when an approved CR deadline has actually failed. This is not manual collapse. [OD] §7; [D1] node 71; [S1] terminal state. Excluded [S9] manual/emergency collapse functions are not implemented.

**Actors/target.** Any wallet/keeper signs/calls; no caller asset movement; creates refund credits/claim entitlements.

**Proposed call.** `terminate(uint256 shortfallId)`.

**Availability.** S17/S18; shortfall deadline ≤ chain timestamp, still unmet after automatic savings allocation, not already terminated. Only premium-freeze 24-hour, ordinary claim-halt 72-hour, or pay-then-defect 24-hour deadlines qualify.

**Reads/validation.** R01/R02/R04/R06/R07/R08; named shortfall, CR, escrows, deadline, finalized eligible claim weights, provisional awards, reserved entitlements, contributions, and all member buckets. Validate due trigger; reject discretionary use.

**Preview/signing.** Terminal reason, unmet amount, permanent no-restart/no-new-premium status, finalized claimant entitlement reserved before any refund, non-claim surplus/funds returned as credits, defector treatment, A19/A20 next steps. Gas only.

**Transition/accounting.** Set `TERMINATED/NONE`; stop periods and all business actions. Defectors already received their same-tx A13 push, including premiums from claim escrows, and have no remaining balance. For each underfunded LastMonth claim escrow, reserve claim entitlement **before** computing refunds: treat its remaining unallocated balance as claim-owed potential finalized entitlement, including eligible contributions left unfinalized by absent/revoked auto-finalize; apportion by finalized eligible weights (A12/valid A08 base plus savings cures reserved to the claim), capped at provisional awards with residue to lowest positive-weight claim ID. If no positive finalized weight exists, retain up to aggregate provisional awards as unallocated potential claim entitlement under the confirmed D-02 rule; never refund it to members. Only surplus above reserved awards, no-claim premium escrows, individual savings, and existing refund liabilities may become member refund credits, pro rata by base contribution where applicable. Unused injection offsets obligations and creates no secretary debt. Emit `CommunityTerminated` with entitlement/refund IDs. A31 makes no outbound transfer; A19/A20 later emit `RefundWithdrawn`/`ClaimPaid` only when the resulting liabilities are paid.

**Errors/repeat.** No due unmet CR, already terminated, wrong shortfall. Repeat shows termination receipt. This flow cannot be invoked for 50% loss, zero valid members, manual collapse, or emergency defense.

**Example.** Next escrow remains `10,000,000` short at freeze deadline; A31 terminates and creates member refund credits while preserving funded claim rights.

### A32 recoverFracture — F-A32

**Purpose/authority.** Permissionless materialization of automatic recovery after three consecutive stable periods. [OD] §6; [D2]; [S1] “Fractured State.” Historical [S9] `advancePeriod()` used a different reset test and is superseded.

**Actors/target.** Any wallet/keeper signs/calls; no assets.

**Proposed call.** `recoverFracture()`.

**Availability.** S17; base `FRACTURED`; third consecutive period with no quits/defections has completed; not terminated. Graceful exits and paid-invalid status do not reset. Refund ages remain `N-3` regardless of prior resets.

**Reads/validation.** R01/R02/R08; stable-period count, last reset period, completed periods, queued refunds. Validate due recovery and D-01 configuration used for original fracture.

**Preview/signing.** Stable periods, reset history, base change to `DEFAULT`, CR unlock, new-member unlock, all queued refunds released to credits, no token push, gas.

**Transition/events.** Set base `DEFAULT`, reset stable counter, release all queued refunds to available credits, and emit `FractureRecovered` with newly released IDs. Rolling `N-3` releases already made remain paid/available and are not duplicated; no separate per-credit recovery event is invented.

**Errors/repeat.** Not due, not fractured, terminated. Repeat shows recovery receipt; A30 may already have performed it.

**Example.** Fractured in January; stable February, March, April; A32 on April 4 sets DEFAULT and flushes all still-queued credits, even if a January refund had already matured in April.

## 8. Off-chain claim filing and evidence workflow

### 8.1 States and ownership

```text
DRAFT -> FILED_OFFCHAIN -> COMMITTED -> UNDER_REVIEW -> WHITELISTED
                            |             |               |
                            |             +-> NOT_WHITELISTED
                            +-> WITHDRAWN_BEFORE_WHITELIST
WHITELISTED -> FINALIZING -> FUNDED -> PAID
                          -> CLAIM_HALT -> PAID | TERMINATED_ENTITLEMENT
```

- Claimant controls draft/filing and consent; secretary controls review/whitelist; contract controls commitment/whitelist/finalization/payment.
- Evidence service stores encrypted files, hashes, versions, access log, retention policy, and chain-of-custody metadata. On-chain data never includes narrative, witness identity, medical/legal files, or contact data.
- Evidence hash is deterministic over canonical file bytes plus manifest; version increments monotonically. A changed file requires a new version and A10 revision before whitelist.
- Secretary write-up and subgroup-leader vibe-check are off-chain charter steps. Their hashes are recorded by A11; the contract does not count votes or decide factual truth.
- A withdrawn pre-whitelist claim remains auditable off-chain and on-chain as `WITHDRAWN`; it cannot be whitelisted without a new commitment/nonce.
- Notification acknowledgment, opening an email, or completing a vibe-check is never an on-chain prerequisite.

### 8.2 S08/S09 review packet

Required packet fields: claim/incident IDs; claimant member IDs; incident timestamp/timezone; covered-period proof; charter category; evidence manifest/hash/version; confidentiality classification; co-claimant consent; secretary review checklist; write-up hash; leader-review hash; applicable deadline; decision rationale. Missing packet fields disable A11 with a specific off-chain validation message, not a contract error.

### 8.3 Privacy and failure behavior

- Role-based access: claimant sees own evidence; secretary sees review packet; subgroup leader sees only charter-permitted subset; other members see public commitment and outcome, not private files.
- Evidence-service outage does not alter chain state. Previously committed hashes remain visible; A11 is disabled if required review material cannot be retrieved/verified.
- Hash mismatch blocks A11 and displays “evidence integrity failure”; it never silently substitutes a newer file.
- Deletion/retention follows charter/legal policy off-chain; the chain retains the hash and version as an audit commitment.

## 9. Outbound transfers and external calls

| Origin | Condition | Sender → recipient | Amount | Priority/atomicity | Failure result |
|---|---|---|---|---|---|
| Token approval (A06/A07/A16) | Allowance insufficient | Member → token contract | Exact payment or autopay cap | Separate transaction before TandaPay call | Approval failure blocks funding; no TandaPay change |
| A06 | Stage 1 valid payment attempt | Member wallet → community | `amount - applied same-member AVAILABLE credit` | Credit consumed first; pull remainder only if positive; exact delta required | Token failure reverts entire A06; no new refund credit or credit consumption survives |
| A07 via A30/any sync | Due autopay mandate | Member wallet → community | Actual required Q minus applied same-member AVAILABLE credit, never cap | Chronological Stage 1 opening; exact delta | Business rejection emits `PaymentRejected` and leaves unpaid; token-transfer failure reverts atomically and leaves ordinary nonpayment |
| A13 | Stage 3 defect | Community → defector key | All member-owned buckets | Last external call; credit and push same tx | Entire defect reverts, including status/shortfalls |
| A16 | Due residual cure | Secretary wallet → community | Exact residual | Last funding call before cure/payout test | Entire injection reverts |
| A19 | Mature refund credit | Community → credit owner | Credit amount | Single-credit pull; zero before transfer | Entire withdrawal reverts; credit remains |
| A20 / A15 / A16 funded settlement | Full CR funded | Community → each claimant | Floor equal award + lowest-ID residue | One atomic transaction for all recipients | Any recipient failure reverts every debit/payment/event |
| A30/A14/A15/A31/A32 | Due transition requires one of above | As above | As above | Same shared engine/order | Whole catch-up reverts; retry from last materialized boundary |

No native currency is accepted. `receive()`/`fallback()` MUST revert. Direct ERC20 transfers are accounted as `UNATTRIBUTED_SURPLUS`, are not premiums, and create no member credit or claim right. Unsupported tokens and fee-on-transfer tokens are rejected at configuration/payment by exact-delta checks. The protocol cannot reverse a token transfer forced directly to the contract outside its interface.

## 10. Notifications, offline behavior, and missing roles

### 10.1 Notification matrix

Acknowledging any notification is **not** a protocol prerequisite. Clicking opens the listed screen and refreshes chain reads.

| Event/condition | Recipients | Click target | Priority |
|---|---|---|---|
| Premium window opening / due in 72h/24h | Eligible members | S05 | Normal/reminder |
| Autopay authorized/approval incomplete | Member | S06 | Action required |
| `PremiumPaid`, `PaymentRejected` | Member; secretary on rejection | S05/S13 | High on rejection |
| Stage 1 closed; unpaid/paid-invalid; shortfall | Affected members; secretary; leaders | S01/S11 | High |
| `PREMIUM_FREEZE` / cure deadline | Secretary; all members read-only | S12/S17 | Critical |
| Claim filed/committed/revised | Claimant; secretary | S07/S09 | Normal |
| Claim whitelisted; Stage 3 opening | Eligible members; claimants | S10 | High |
| Finalize/defect response recorded | Acting member; community status viewers | S10 | Normal |
| Defection/shortfall/subgroup invalidation | Remaining subgroup; valid community; secretary | S10/S11 | Critical |
| Ordinary `CLAIM_HALT` / 72h deadline, or active dual-escrow `PTD` / ≤24h deadline | Secretary; all members | S12/S17 | Critical |
| Claim funded/paid | Claimants; community | S07 | High |
| Refund queued/mature/paid | Credit owner | S13 | Normal |
| Graceful exit declared/effective | Member; leader; secretary | S14 | Normal |
| CR signed/effective/cancelled | All members | S15 | Normal |
| Role handover/key change | Old/new role holder; affected members | S16 | High for key change |
| Fracture/recovery/termination | All members | S01/S17/S18 | Critical |
| Transaction dropped/replaced/reverted | Signer | S19 | High |
| Materialization stale | Any user; keeper dashboard | S17 | Normal |

Notifications contain no sensitive evidence. Push/email/SMS are convenience channels; the dashboard and chain receipt remain authoritative.

### 10.2 Offline and uninstalled-app behavior

- Stage 1 nonpayment is the default. Offline phone, insufficient funds, failed autopay, or uninstalled app produces unpaid-invalid at close; outside fracture the one-period grace/return rules apply, and a second consecutive miss removes the member. During fracture nonpayment is a quit and resets recovery. [OD] §8, §11.
- Stage 3 inaction auto-finalizes only for members included in A08's whitelist snapshot. It requires no new phone signature and works when offline/uninstalled. [OD] §8; [D2].
- A07 autopay executes only with sufficient wallet funds and allowance; permissionless A30/lazy sync pulls exact Q. The app need not be running.
- A keeper UI SHOULD schedule A30 near boundaries, but correctness does not depend on it: any later call catches up chronologically.
- Offline drafts are encrypted locally and labeled unsent. On reconnect, the app refreshes all reads and never broadcasts a stale quote automatically.

### 10.3 Missing-role and missing-service matrix

| Missing party/service | Blocked | Still works | UI behavior |
|---|---|---|---|
| Secretary | A11/A16/A21/A22/A23/A24 | Filing, member actions, A25/A26 if eligible, all permissionless time | Show secretary address, pending deadlines, succession controls; no override |
| Secretary and empty successor list | All secretary-only actions | A30/A31/A32, A19/A20, evidence filing | State “no on-chain secretary recovery in this release”; show termination countdown |
| Advocate | A03 new invites and A18 forced removal | Existing member/claim/premium flows; secretary A28 appointment; A29 by outgoing leader or eligible secretary fallback | Show missing-role blocker and secretary A28 recovery path; no secretary substitution for A03/A18 |
| Subgroup leader | A04 for that subgroup | Member filing/premium/claim actions; A29 by outgoing leader or secretary only after seven inactive days | Show leader vacancy, inactivity timestamp, and the authorized A29 path; never Advocate override |
| Claimant offline | Claimant signature for A10; claimant A19 pull | Commitment already filed can be whitelisted/finalized/paid; keeper A20 pushes | Remind claimants; no acknowledgment prerequisite |
| Member offline | Manual A06/A12/A13/A17/A18/A19 | A07/A08 if pre-authorized; permissionless sync | Show offline-safe authorization status before deadlines |
| Keeper absent | Timely materialization only | Stored state unchanged; effective preview computed; any later call catches up | S17 shows stale materialization and “Process due transitions” |
| RPC/indexer unavailable | Fresh reads/submission | Cached read-only draft clearly marked stale | Block signing; never present cache as current chain truth |
| Evidence service unavailable | A11 review if packet unavailable | Existing chain commitments, payments, time | Show integrity/availability error; do not substitute evidence |
| Token transfer failure | A13/A16/A19/A20 and dependent sync | Reads, non-asset actions | Atomic revert message; retry guidance; no partial state |

## 11. Accessibility, security, and responsive requirements

- Conform to WCAG 2.2 AA: semantic headings/landmarks, labeled inputs, programmatic error summary, visible focus, keyboard-only operation, 44×44 CSS-pixel targets, text contrast ≥4.5:1, non-text contrast ≥3:1.
- Never communicate state by color alone. Render `DEFAULT / CLAIM_HALT`, icons plus text, and timestamp text. Defect uses a persistent irreversible-action warning, not red alone.
- Money fields accept exact integer minor units and localized display; screen readers announce token, six-decimal value, raw units, and whether value is wallet, credit, queued, or entitlement.
- Deadline components expose local time, timezone, UTC, and duration; avoid live countdowns that constantly interrupt screen readers. Provide a static “time remaining” summary and optional announcement at meaningful thresholds.
- Transaction status uses `aria-live="polite"` for progress and `assertive` for failure/critical deadlines; success includes receipt link and postcondition.
- Modals trap focus, return focus to invoking control, and support Escape only before signing/submission. Irreversible confirmation requires explicit typed phrase for A13/A18/A31 where applicable.
- Support 200% zoom and 320 CSS-pixel reflow; no horizontal scrolling for critical actions. Preview tables become labeled definition lists on narrow screens.
- Localize dates with the community IANA timezone, not device timezone; show DST anomalies. Use Unicode clock/calendar labels and unambiguous month names.
- Respect reduced motion; no animated countdown or celebratory payout animation is required to understand state.
- Sensitive evidence is never placed in URLs, analytics, crash reports, notifications, clipboard history, or logs. Redact wallet/evidence identifiers in support exports according to role.
- All signing screens display chain ID, community address, token address, target contract, function/action ID, amount, spender, and nonce/expiry. Wallet blind-signing is disabled.
- External links use `rel="noopener noreferrer"`; receipt/evidence links are sanitized. CSP disallows arbitrary inline scripts and unsafe eval.
- Local drafts encrypt sensitive off-chain data at rest; signing keys/seed phrases are never stored by TandaPay.

## 12. Reference wireframes

### 12.1 S05 premium

```text
Premium · March 2026                         Stage 1 open
Required payment                          167.500000 TOK
  Base premium                           137.500000 TOK
  Savings top-up                          30.000000 TOK
Wallet balance                           500.000000 TOK
Allowance to community                     0.000000 TOK
Coverage: provisional until Stage 1 close and subgroup validation

[Approve 167.500000 TOK]  [Pay premium]
Separate transaction 1 of 2: token approval
Quote block 19,402,881 · refreshes before signing
```

### 12.2 S10 Stage 3 decision

```text
Claim 7 · March incident · CR 2,200.000000 TOK
Claimants: member 5, member 9 · award 1,100.000000 each
Evidence hash 0x71…9a · version 2
Your status: NO_RESPONSE · auto-finalize authorized

[Finalize claim]  [Defect and permanently exit]
Finalize releases your escrow contribution; irreversible.
Defect returns all your funds now and creates shortfalls.
Window ends Apr 4 00:00 America/Chicago (Apr 4 05:00 UTC)
```

### 12.3 S12 injection

```text
CLAIM_HALT · ordinary claim shortfall
Escrow: March last-month · residual 10.000000 TOK
Deadline: Apr 7 00:00 CDT (72-hour halt)
Savings allocation complete · secretary residual required

[Approve 10.000000 TOK] [Inject exact residual]
No member charge. Injection is not refundable to secretary.
On full funding, all claimants are paid atomically.
```

### 12.4 S17 time synchronization

```text
Stored state as of block 19,402,100
Effective chain time is multiple boundaries ahead.
Due in canonical chronological order:
  1. Cure expiry / A31, if due · termination precedes unlock
  2. T-ME · rename escrows
  3. T-S1-close / A14 · classify 22 members
  4. T-S2A · open filing/whitelisting
  5. Next T-ME · rename escrows
  6. Next T-S2A · open filing/whitelisting
  7. T-S3-close / A15 · 2 auto-finalizations
  8. Non-expiring cure end, then T-day4 · release 18 credits
Then, when due: T-Nminus3 → T-CR-effective → T-recovery → T-handover
[Preview catch-up] [Sync time]
Events appear only after confirmation. Any wallet may sync.
```

## 13. Exact UI mapping index

| ID | Screen and control | Signer/caller | Key reads | Success signal |
|---|---|---|---|---|
| A01 | S02 “Initialize community” | Deployer agent | R01/R02/R05/R09/R10 | `CommunityInitialized`; S01 |
| A02 | S04 “Create subgroup” | Advocate | R01/R02/R03/R05/R09 | `SubgroupCreated`; S04 |
| A03 | S03 “Invite member” | Advocate; candidate responds via A05 | R01/R02/R03/R05/R09 | `MemberInvited`; pending A04/A05 |
| A04 | S04 “Approve/reject assignment” | Receiving leader | R03/R05/R09 | Approval: `AssignmentApprovedByLeader`; rejection: receipt plus R05 assignment state |
| A05 | S04 “Accept/reject assignment” | Member | R03/R05/R09 | `AssignmentAccepted`/`AssignmentRejected` |
| A06 | S05 “Pay premium” | Member | R02/R03/R04/R08/R10 | `PremiumPaid`/`PaymentRejected`; S05/S13 |
| A07 | S06 “Authorize/replace autopay”; separate “Revoke token allowance (not mandate)” | Member; A30 executes | R02/R03/R04/R10 | `AutopayAuthorized`; later `PremiumPaid`/`PaymentRejected` |
| A08 | S06 “Authorize auto-finalize” | Member | R03/R06/R09 | `AutoFinalizeAuthorized` |
| A09 | S06 “Revoke future auto-finalize” | Member | R03/R06/R09 | `AutoFinalizeRevoked` |
| A10 | S08 “Commit filing” | Claimant | R02/R03/R06/U11 | `ClaimFiled` (new commitment or revised version) |
| A11 | S09 “Whitelist claim” | Secretary | R02/R03/R06/R09/U11 | `ClaimWhitelisted`; S10 |
| A12 | S10 “Finalize claim” | Member | R02/R03/R06 | `ClaimFinalized(explicit=true)` |
| A13 | S10 “Defect and exit” | Member | R01/R02/R03/R04/R05/R06/R07/R08/R10 | `MemberDefected`; transfer receipt |
| A14 | S17 “Process Stage 1 close” | Anyone | R01/R02/R03/R04/R05/R07 | `PremiumWindowClosed` |
| A15 | S17 “Process Stage 3 close” | Anyone | R01/R02/R03/R04/R05/R06/R07/R08 | `Stage3Closed`; child events |
| A16 | S12 “Inject exact residual” | Secretary | R01/R02/R04/R07/R09/R10 | `SecretaryInjected`; R07 cure and canonical payout/time events if applicable |
| A17 | S14 “Declare graceful exit” | Member | R01/R02/R03/R04/R05/R06/R07/R08 | `GracefulExitDeclared`; later `GracefulExitEffective` only after revalidation |
| A18 | S14 “Quit”; S03 Advocate “Remove member” | Member/Advocate | R01/R02/R03/R04/R05/R06/R07/R08/R09 | `MemberQuit`; R03/R08 postconditions |
| A19 | S13 “Withdraw refund” | Credit owner | R02/R03/R08/R10 | `RefundWithdrawn`; token receipt |
| A20 | S07/S18 “Pay funded claim” | Anyone | R02/R04/R06/R07/R10 | `ClaimPaid` per claimant; R04/R06 settlement |
| A21 | S15 “Schedule CR change” | Secretary | R01/R02/R06/R09/U12 | `CRChangeScheduled` |
| A22 | S15 “Cancel CR change” | Secretary | R01/R02/R09/U12 | `CRChangeCancelled` |
| A23 | S16 “Set secretary successors” | Secretary | R01/R03/R09/U13 | `SecretarySuccessorsSet` |
| A24 | S16 “Request handover” | Secretary | R01/R02/R03/R09/U13 | `SecretaryHandoverRequested` |
| A25 | S16 “Accept secretary role” | Named nominee only | R01/R02/R03/R09/U13 | `SecretaryRoleAccepted` |
| A26 | S16 “Emergency handoff” | Two valid members | R02/R03/R09/U13 | `EmergencySecretaryHandoffNominated` then `EmergencySecretaryHandoffCompleted` |
| A27 | S16 “Replace member key” | Old + new keys | R01/R03/R09 | `MemberKeyReplaced` |
| A28 | S16 “Set Advocate” | Secretary | R01/R03/R09 | `AdvocateChanged`; shared address only at 12–24 members |
| A29 | S04/S16 “Set subgroup leader” | Outgoing leader, or secretary after 7 inactive days | R01/R03/R05/R09 | `SubgroupLeaderChanged` |
| A30 | S01/S17 “Sync time” | Anyone | R01–R10 | `TimeSynchronized`; canonical child events |
| A31 | S17/S18 “Materialize termination” | Anyone | R01/R02/R04/R06/R07/R08 | `CommunityTerminated`; S18 |
| A32 | S17 “Materialize recovery” | Anyone | R01/R02/R08 | `FractureRecovered`; R08 released IDs |

## 14. Historical [S9] crosswalk and disposition

Archived code is evidence, not authority. “Superseded” means the UI flow implements newer [OD]/shared policy instead.

| Exact [S9] function | Disposition | Canonical UI treatment |
|---|---|---|
| `TandaPayFactory.createCommunity(address)` | Supported concept | Deployment precedes A01; caller became secretary in archive, while A01 explicitly configures roles. |
| `TandaPay(address,address)` constructor | Supported concept | Token/initial secretary; A01 completes timezone/CR/roster configuration. |
| `initiateDefaultState(uint256)` | Superseded | A01; no guessed minimum, no immediate uncovered default transition. |
| `addMemberToCommunity(address)` | Superseded authority | A03 Advocate invitation + A04/A05; archive was secretary-only. |
| `createSubgroup()` | Supported concept | A02, with active `leaderMemberId` and metadata hash. |
| `assignMemberToSubgroup(address,uint256,bool)` | Superseded authority/model | A03/A04/A05; receiving leader approval is mandatory. |
| `joinCommunity()` | Superseded accounting | A05/A06; archive used 11/12 of current-base savings and no full-pay immediate coverage. |
| `approveSubgroupAssignment(bool)` | Supported concept | A05. |
| `approveNewSubgroupMember(uint256,uint256,bool)` | Superseded role model | A04 leader-specific approval, not any subgroup member. |
| `whitelistClaim(uint256)` | Supported concept | A11 adds evidence/review/write-up hashes and authorization snapshot. |
| `defectFromCommunity()` | Superseded details | A13 immediate credit+push, cause-coded shortfalls, D-01 comparator. |
| `payPremium(bool)` | Superseded accounting | A06 exact quote/underpay refund/overpay refund/fixed savings target. |
| `updateCoverageAmount(uint256)` | Superseded timing | A21 delayed schedule + A22 implementation-choice cancel. |
| `defineSecretarySuccessorList(address[])` | Supported concept | A23. |
| `handoverSecretaryRoleToSuccessor(address)` | Supported concept | A24. |
| `acceptSecretaryRole()` | Supported concept | A25 permits only the named nominee before the 24-hour deadline; timeout clears without fallback. |
| `emergencySecretaryHandoff(address)` | Adapted | A26 requires two distinct matching endorsers; archive mismatch behavior not adopted. |
| `injectFunds()` | Superseded scope | A16 supports Next and claim escrows during approved overlays. |
| `divideShortfall()` | Superseded trigger/algorithm | Automatic A14/A15/A30 allocation by cause; cap-redistribute equal shares. |
| `extendPeriodByOneDay()` | Excluded/superseded | Calendar boundaries cannot be extended by secretary. |
| `manuallyCollapseCommunity()` (commented) | Excluded | No manual collapse UI or ABI. |
| `cancelManualCollapse()` (commented) | Excluded | No manual-collapse cancellation. |
| `leaveSubgroup()` | Superseded | A17 graceful exit and A18 quit are distinct. |
| `beginEmergency()` | Excluded | No Emergency Defense Fund/emergency base state. |
| `emergencyWithdraw(address,uint256)` | Excluded | No arbitrary emergency asset transfer. |
| `endEmergency()` | Excluded | No emergency-to-collapse path. |
| `advancePeriod()` | Superseded | A30/lazy sync; permissionless chronological calendar materialization. |
| `updateMemberStatus()` | Superseded | Internal Stage 1 close logic in A14/A30, not independent UI action. |
| `withdrawClaimFund(bool)` | Superseded | A20 full-CR atomic all-claimant payout; no partial/deficit tolerance. |
| `submitClaim()` | Supported concept | A10 adds evidence commitment/version and off-chain filing. |
| `issueRefund(bool)` | Superseded push model | A14/A15/A30 create credits; A19 pulls. |
| `emergencyRefund()` | Excluded | Termination settlement is A31 plus A19/A20, not emergency mode. |
| `withdrawRefund()` | Supported concept | A19 per-credit pull with exact transfer verification. |
| `getMemberInfoFromAddress`, `getPeriodIdToPeriodInfo`, `getClaimInfo`, `getSubgroupInfo`, `getWhitelistedClaimIdsInPeriod`, `getDefectorMemberIdsInPeriod` | Supported read evidence | R01–R10 conceptual reads; target ABI may consolidate snapshots. |
| `secretary.sol._transferSecretary(address)`, `getSecretarySuccessorList()`, `getUpcomingSecretary()` | Supported role evidence | A23–A26/R09. |

## 15. Decision register and exclusions

### 15.1 Owner protocol decisions and settled funding rule

| ID | Status | Affected interactions | Smallest decision required / settled rule |
|---|---|---|---|
| D-01 | **OPEN** | A01, A13, A14, A15, A30, A31, A32 | Define the denominator used for `>=12%` defections per period, including its membership snapshot/time. Comparator and per-period/across-claims scope are already settled. |
| D-02 | **SETTLED** | A01, A11, A15, A20, A31 | Canonical matrix: one period CR is split among all frozen whitelisted claimants (`SPLIT_PERIOD_CR`), floor equal awards with residue to lowest claimant IDs; no full CR per claim. |
| D-03 | **OPEN** | A01 | Define the minimum initiation roster size. No example or successor-list threshold is a substitute. |

D-01 and D-03 each fail closed in their affected production behavior as specified in §4.4 and the owner-decision UI behavior above. Initialization requires explicit owner-approved D-01/D-03 configuration and records canonical D-02 `SPLIT_PERIOD_CR`; absent D-01/D-03 configuration makes the affected fracture/initialization outcome unavailable rather than guessed. The UI MUST NOT select “current members,” “members at period start,” or an initiation minimum by default, and MUST NOT offer full-CR-per-claim as an alternative to settled D-02.

### 15.2 Delegated implementation choices fixed by this document

| ID | Choice | Rationale/constraint |
|---|---|---|
| IC-AUTH-01 | A09 affects claims not yet whitelisted; A11 freezes authorization snapshot | Prevents retroactive consent removal. A12 is Stage 3 only; missing authorization after close follows ordinary settlement rules with no late-consent recovery. |
| IC-CR-01 | Secretary may cancel pending CR change via A22 | Explicitly permitted by assignment; labeled against older “only fracture” record. |
| IC-ROLE-01 | Advocate creates subgroup shells with an active `leaderMemberId` | Consistent with Advocate membership administration; A29, not this choice, changes leaders; never overrides receiving leader A04. |
| IC-ROLE-02 | Emergency handoff requires two distinct members endorsing same listed successor | Avoids archive's mismatched-nominee ambiguity; no asset authority added. |
| IC-ROLE-03 | Advocate forced removal uses evidence hash and quit financial rules | Preserves Advocate-only removal without secretary override. |
| IC-ROLE-04 | Successor minimums: 2 for 12–35, 6 for >35, at least 2 below 12 | Follows canonical IC-08/[S9] evidence; does not create a community-size termination rule or answer D-03. |
| IC-ROLE-05 | Ordinary handover names one listed nominee; only that nominee may accept before the 24-hour deadline; timeout clears the request with no automatic or fallback transfer | Matches canonical A24/A25 and `HandoverExpired`; list order never creates acceptance authority. |
| IC-ROLE-06 | Emergency handoff requires no live ordinary handover; two VALID nominators in the same named period and within 24 elapsed hours | Follows canonical ROLE-01/IC-08 fences and prevents race confusion. |
| IC-ROLE-07 | Secretary appoints a nonzero active-member Advocate; current Advocate co-signature is not required | Preserves Advocate-only membership authority while providing the canonical missing-Advocate path. |
| IC-ROLE-08 | Member key rotation requires old- and new-key signatures and invalidates all old-key authorizations | Preserves member control, prevents unilateral takeover, and prevents stale mandates/consent from surviving rotation. |
| IC-TIME-01 | Stage windows use local calendar dates; cure timers use elapsed seconds | Explicit resolution required by specification instructions; shows DST duration honestly. |

These choices are exposed in previews and events where relevant. They do not change secretary-only whitelist/CR/injection/Advocate appointment, Advocate-only addition/removal, outgoing-leader or seven-day secretary-fallback leader appointment, money formulas, deadlines, or claimant rights.

### 15.3 Explicitly excluded

- Federation and cross-community transfers.
- Secretary manual collapse and cancellation of manual collapse.
- Emergency Defense Fund, `beginEmergency`, `emergencyWithdraw`, `endEmergency`.
- Zero-valid-member automatic termination.
- 50% membership-loss termination.
- Contract-level claim voting or vote verification.
- Secretary-added extra day / fixed 30-day period.
- Partial claim payout or deficit tolerance.
- Normal refund push; normal refunds are A19 pulls.
- Native asset payments and arbitrary token support.

## 16. Implementation acceptance criteria

The UI implementation is acceptable only when all of the following are demonstrated:

1. Every A01–A32 row in §13 has a reachable screen/control or documented permissionless path, and no enabled control bypasses contract authorization.
2. Every money preview reconciles to §5 buckets and uses six-decimal integer minor units; no float arithmetic reaches calldata.
3. Approval and TandaPay transactions are separate, independently recoverable, and show incomplete combined states.
4. Underpayment succeeds with full refund credit/unpaid status; overpayment credits only excess; exact `transferFrom` delta is checked.
5. First/second initialization payments and no-first-period coverage render correctly.
6. A13 previews and executes same-tx all-funds push; transfer failure leaves no partial defect/shortfall state.
7. Only dual-escrow pay-then-defect produces both cause-coded shortfalls with maximum 24-hour cure displays; ordinary/one-escrow defects display the 72-hour halt from Stage 3 close. Paid-invalid refunds remain community-wide.
8. A20 computes floor equal claimant awards plus lowest-ID residue and reverts all payments if any transfer fails.
9. A14/A15/A30/A31/A32 are idempotent and share one chronological catch-up engine; events occur only on confirmed materialization.
10. Base and overlay are always distinct; `CLAIM_HALT` priority and independent deadlines are visible.
11. Fracture D-01 is configurable only from explicit owner-approved deployment input; absence fails closed.
12. Refund queue uses period `N-3`, survives recovery resets, and flushes on member exit/recovery without duplication.
13. Graceful exit shows final coverage/claim rights and no recovery reset; subgroup size precondition is enforced.
14. Dropped, replaced, reverted, disconnected, restarted, stale, and multi-device cases all follow §3 without duplicate protocol effects.
15. Missing-role behavior matches §10.3 and never invents secretary/Advocate override authority.
16. Notifications are convenience-only and contain no sensitive evidence.
17. Keyboard, screen-reader, zoom, contrast, timezone, and money announcements pass §11 checks.
18. DST, February, leap year, month-end, and exact `[start,end)` boundaries match the contract's UTC snapshots.
19. Termination can be materialized only for an actually missed approved CR deadline; excluded mechanisms have no UI/ABI entry.
20. Direct token transfers/native transfers/fallback calls have the documented unsupported/unattributed outcome.
21. Every flow uses canonical `R01`–`R10` directly; `U11`–`U14` are visibly UI-only, and no legacy local read alias remains. A02 requires an active `leaderMemberId`.
22. A06/A07 consume same-member `AVAILABLE` credit first and pull only the remainder; A07 rejects cap `0`, has no protocol revoke action, and replacement uses a new nonce. Token allowance revocation is separate and never described as mandate revocation.
23. A21 uses `15*86400` elapsed seconds; A22 is D/F with overlay `NONE` strictly before `effectiveAt`; fracture at effectiveness cancels without a CR overlay.
24. A27 invalidates all old-key authorizations; A28 is secretary-only; A29 is outgoing-leader or secretary-after-seven-inactive-days only, never Advocate; no A23–A29 role action is available in freeze/halt/terminated or creates new-member/CR effects in fracture.
25. A31 reserves finalized claim entitlement before non-claim refunds, preserves potential entitlement where required, and never re-refunds defector premiums already pushed by A13. D-01/D-03 fail closed in their affected behavior; D-02 uses `SPLIT_PERIOD_CR`.
26. A14/A15/A30/A31/A32 use the exact §4.3 trigger order, including expiry/A31 before same-instant unlocks, payouts, CR effects, and recovery.
27. A01 accepts only a complete founding roster/subgroup snapshot; S02 has no A02/empty-roster bootstrap path. A02 is post-A01, `INITIALIZED`/`DEFAULT` only, and requires an active leader.
28. Shared secretary/Advocate addresses are accepted at A01/A28 only for 12–24-member communities and are rejected otherwise.
29. Only dual-escrow defects enter PTD with two ≤24-hour shortfalls; A16 is enabled throughout active PTD. Ordinary/one-escrow defects use the 72-hour halt from Stage 3 close.
30. A07 has no protocol revoke action: replacement uses a new nonce and token allowance revocation is separate. A12 has no post-close path.
31. A24 names one listed nominee; only that nominee can A25 before the 24-hour deadline, and timeout clears with no fallback transfer.
32. A17 revalidates payment, subgroup validity, and shortfalls after final settlement; failure uses ordinary rules and emits no `GracefulExitEffective`.
33. Newcomer/initialization 1.1× and 1.2× formulas use `originalPremium`; §13 success signals use exact matrix event names, including `AssignmentApprovedByLeader`, `PaymentRejected`, and `TimeSynchronized`.

**Validation performed for this document:** automated structural checks passed for all 32 `F-A01`–`F-A32` flow headings, all 32 availability rows, all 32 mapping-index rows in canonical order, all 17 Markdown tables' column widths, read-label validity (`R01`–`R10`, `U11`–`U14` only), and canonical event names in every §13 success signal. Targeted scans confirmed removal of stale A04/A06/A07/A12/A21/A22/A25/A26/A30 event labels and revoked/fallback/post-close wording. Manual canonical cross-checks covered A01/A02 bootstrap semantics, the 12–24 shared-role fence, dual-escrow-only PTD and ordinary 72-hour halt timing, A16 during active PTD, A17 post-settlement revalidation, `originalPremium` newcomer formulas, direct read IDs, synchronization order, and D-01/D-03 fail-closed behavior with settled D-02 `SPLIT_PERIOD_CR`. No application, contract, or test suite was built or executed for this UI specification.

## 17. UI coverage checklist

### 17.1 Canonical interactions

- [x] **A01 initialize** — S02 complete founding snapshot, explicit D-01/D-03 inputs, read-only settled D-02 rule, roster/role/calendar preview, one-time signature, `CommunityInitialized`.
- [x] **A02 createSubgroup** — S04 Advocate control, active `leaderMemberId`, metadata/size validation, `SubgroupCreated`.
- [x] **A03 invite/admit** — S03 Advocate invitation, A04/A05 admission sequence, replay/expiry handling.
- [x] **A04 leader approve assignment** — S04 receiving-leader authority, invited/unpaid-invalid-return/paid-invalid eligibility, size/coverage preview, canonical `AssignmentApprovedByLeader` on approval and receipt/state confirmation on rejection.
- [x] **A05 member accept/reject** — S04 member response, admission/regroup postcondition, no automatic coverage.
- [x] **A06 payPremium** — S05 exact quote, same-member `AVAILABLE` credit first and remainder-only pull, separate approval, under/overpay credits, first/second init rules.
- [x] **A07 authorizeAutopay** — S06 positive cap, replacement by new nonce only (never zero cap), no protocol revoke, separate token allowance revocation, credit-first permissionless execution, failure/offline behavior.
- [x] **A08 authorizeAutoFinalize** — S06 standing authorization, whitelist snapshot, offline inaction finalization.
- [x] **A09 revokeAutoFinalize** — S06 future-claim revocation scope, pending-claim explanation, Stage 3-only A12 with no post-close recovery.
- [x] **A10 fileClaimCommitment** — S08 off-chain evidence filing, hashes/versions, deadline/eligibility, commitment events.
- [x] **A11 whitelistClaim** — S09 secretary-only review packet, evidence integrity, authorization snapshot.
- [x] **A12 finalizeClaim** — S10 explicit finalize, irreversible preview, response/replay handling.
- [x] **A13 defect** — S10 permanent exit, all-funds same-tx push, dual-escrow-only two-shortfall/≤24-hour PTD preview versus ordinary 72-hour halt, atomic failure.
- [x] **A14 closePremiumWindow** — S17 permissionless Stage 1 materializer, classification/allocation/freeze preview.
- [x] **A15 closeStage3** — S17 permissionless Stage 3 materializer, auto-finalization/payout/refund/recovery preview.
- [x] **A16 injectShortfall** — S12 secretary-only exact residual during premium freeze, ordinary 72-hour halt, or active dual-escrow ≤24-hour PTD cure; separate approval and cure/payout atomicity.
- [x] **A17 declareGracefulExit** — S14 notice/final-period coverage/claim rights/no reset, delayed refund release, and post-settlement payment/subgroup/shortfall revalidation with ordinary-rule fallback on failure.
- [x] **A18 quit** — S14 member quit and Advocate evidence-backed removal, credits/recovery reset.
- [x] **A19 withdrawRefund** — S13 per-credit pull, availability/overlay checks, transfer failure/replay.
- [x] **A20 claimPayout** — S07/S18 full-CR equal split, lowest-ID residue, all-claimant atomic payout.
- [x] **A21 scheduleCRChange** — S15 secretary signature, `15*86400`-second/no-claim timing, future-only effect, fracture cancellation.
- [x] **A22 cancelCRChange** — S15 secretary cancellation in D/F with overlay `NONE`, strictly before `effectiveAt`, explicitly labeled implementation choice.
- [x] **A23 setSecretarySuccessors** — S16 ordered list, validation, pending-handover consequence.
- [x] **A24 requestSecretaryHandover** — S16 one named listed nominee, 24-hour deadline, timeout clears with no fallback.
- [x] **A25 acceptSecretaryRole** — S16 only the named nominee may accept before expiry; authority transfer and old-key disablement.
- [x] **A26 emergencySecretaryHandoff** — S16 two-distinct-member matching endorsement, missing-secretary path.
- [x] **A27 replaceMemberKey** — S16 old/new dual signatures, fund/status preservation, all old-key authorizations invalidated, lost-key limitation.
- [x] **A28 setAdvocate** — S16 secretary appointment of an active-member Advocate, no current-Advocate co-signature.
- [x] **A29 setSubgroupLeader** — S04/S16 outgoing-leader appointment or secretary fallback only after seven inactive days, never Advocate, A04 authority transfer.
- [x] **A30 syncTime** — S01/S17 permissionless chronological catch-up, events-on-materialization, keeper independence.
- [x] **A31 terminate** — S17/S18 due-deadline-only materialization, finalized claimant entitlement reserved before non-claim refunds, defector premiums already paid via A13, excluded manual collapse.
- [x] **A32 recoverFracture** — S17 three-stable-period materialization, queue flush, no reset of refund age.

### 17.2 Cross-cutting UI requirements

- [x] All screens, controls, fields, read sources, validation, previews, signing, approval, success, revert, dropped/replaced, disconnect, stale, restart, and multi-device states are specified.
- [x] Base-state/overlay representation, half-open calendar windows, DST handling, exact chronological catch-up order, and role/state/time availability are defined; role actions fail closed in freeze/halt/terminated.
- [x] Canonical `R01`–`R10` are used directly; UI-only `U11` evidence, `U12` CR view, `U13` succession view, and `U14` receipts are distinct from protocol reads.
- [x] Integer minor units, six decimals, exact `transferFrom` delta checks, separate approvals, credit-versus-transfer language, and conservation are defined.
- [x] Every outbound transfer/external call has sender, recipient, formula, priority, atomicity, and failure behavior.
- [x] Off-chain filing/evidence, privacy, secretary review, non-voting evaluation, and notification acknowledgment semantics are defined.
- [x] Offline/uninstalled-app, pre-authorization, missing-role/service, keeper absence, and blocked/expired action behavior are defined.
- [x] Accessibility, responsive layout, security, localization/timezone, and sensitive-data requirements are defined.
- [x] [OD] §1–§12, [A1]–[A5], [D1]–[D3], [S1], and exact [S9] functions are cited and dispositioned.
- [x] Latest pay-then-defect, cap-redistribute, claimant residue, graceful-exit, `N-3`, and A22-cancellation policies are preserved.
- [x] Federation, manual collapse, emergency defense, zero-valid auto-termination, and other excluded mechanisms have no implementation path.
- [x] D-01 and D-03 remain explicitly open and fail closed in affected behavior; no denominator or initiation minimum is invented. D-02 uses the canonical settled `SPLIT_PERIOD_CR` rule.
- [x] Companion specification, matrix, traces, decisions, architecture, and instructions are linked.

