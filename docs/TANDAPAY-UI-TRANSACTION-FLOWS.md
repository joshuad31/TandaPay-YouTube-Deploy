# TandaPay UI Transaction Flows

**Document status:** implementation-ready UI/transaction specification revised against the December 3, 2026 Governing Principles and C-01–C-25. D-01, D-02 and D-03 are settled displays, not warnings or configuration choices. Edges E-1–E-4 and readings RD-1–RD-4 are settled by the owner Reply and applied where used.  
**Scope:** TandaPay contract UI, transaction authorization, monitoring, recovery, notifications, and off-chain claim evidence. Federation is excluded.  
**Companions:** [Governing Principles](Updates/TandaPay-Governing-Principles.md) · [Decision log](Updates/TandaPay-Decision-Log.md) · [Corrections C-01–C-25](Updates/TandaPay-Spec-Corrections-for-StepFun.md) · [Complete spec](TANDAPAY-COMPLETE-SPECIFICATION.md) · [Transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md) · [Worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md) · [Decisions/coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md) · [Architecture](TP-P0.3-ARCHITECTURE.md) · [Instructions](TANDAPAY-SPECIFICATION-INSTRUCTIONS.md).

## 1. Authority and conformance

Authority order: **[GP]** `Updates/TandaPay-Governing-Principles.md` (GP-01–GP-22, parameters, RD and E) and the later owner **[REPLY]** `../../Reply-to-StepFun-Build-Inputs.md` win; the Reply settles E-1–E-4/RD-1–RD-4 and supplies the final release corrections; **[OD]** `TandaPay-Architecture-Answers-StepFun.md` is the owner record next, where it agrees with GP; **[DL]** `Updates/TandaPay-Decision-Log.md` and **[C]** `Updates/TandaPay-Spec-Corrections-for-StepFun.md` (C-01–C-25) follow, with C directing this revision. **[PTD]** (`HANDOFF.md`) applies only where it agrees with GP; its 24-hour pay-then-defect cure is rejected (C-08). Then **[A1]–[A5]**, **[S1]**, **[D1]–[D3]**, archived **[S9]**. **MUST** is settled; E-n/RD-n labels retain historical traceability and are no longer open. UI-only choices cannot contradict money, deadlines or structure (GP-16).

C-25 companion mapping: this document implements C-01 (settled D-01/D-02/D-03), C-02/C-03 (retire A07/A09; A08 joining pledge), C-04 (round up), C-05–C-09 (two close checks, claim-first, no PTD timer, E-2), C-10–C-11 (exit timing), C-12–C-13 (app warning norms/self-claim), C-14 (A21/no A22), C-15–C-19 (roles/succession), C-20 (A02 fracture), C-21–C-23 (deployment, subgroup termination, stranded tokens), and C-24/C-25 indexes, retired mappings and validation.

### 1.1 Source locators

| Label | Source and exact locators |
|---|---|
| [GP] | `Updates/TandaPay-Governing-Principles.md`: GP-01–GP-22; §3 parameters; §4 RD-1–RD-4; §5 E-1–E-4. Top authority. |
| [REPLY] | `../../Reply-to-StepFun-Build-Inputs.md`: §§0–8; lines 15–17 settle E-1–E-4/RD-1–RD-4 and E-3 follows E-1; lines 24–28 supply final event/allocation/T06/T08 corrections; §§2–7 define release scope, web UI, evidence and legal disclosure. |
| [OD] | Owner answer record, next after GP: §1 timing; §2 savings; §3 shortfalls; §4 injection; §5 refunds; §6 fracture; §7 collapse; §8 authorization; §9 CR; §10 graceful exit; §11 terminology; §12 roles/contradictions. |
| [DL] | `Updates/TandaPay-Decision-Log.md`: P1–P27, emergency hand-off, owner decisions and harvested succession/reorg rules. |
| [C] | `Updates/TandaPay-Spec-Corrections-for-StepFun.md`: C-01–C-25, especially C-25 companion mappings. |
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

- Base state: `INITIALIZED`, `DEFAULT`, `FRACTURED`, `TERMINATED`; `UNINITIALIZED` only before A01. Overlay: `NONE`, `PREMIUM_FREEZE`, `CLAIM_HALT`; it never replaces base state. There is no PTD state, overlay or cure timer.
- ERC20 has **6 decimals**. Calldata/events/storage use integer minor-unit strings; formatting is render-only.
- Premiums/injections use exact `transferFrom` with before/after balance-delta equality. Approval is separate. False return, revert, fee-on-transfer behavior, or delta mismatch reverts.
- Automatic behavior is permissionless materialization via **A30** and lazy sync on every state-changing call. Contracts do not originate transactions. Browser payment assistance is a local reminder/prefill setting, not a stored mandate or automatic execution; Stage 1 payment requires the member to review, sign and send A06 through the injected browser wallet. Events occur only on materialization.
- Catch-up is chronological. Without a transaction, stored state may be stale; UI shows effective preview and last materialized boundary, not a fictitious receipt.
- `basePremium=ceil(CR/validN)`; `originalPremium=ceil(CR/memberAtCRSet)`; `savingsTarget=ceil(6*originalPremium/5)`; `requiredPayment=basePremium+max(0,savingsTarget-savings)`. Required funding divisions round up (C-04); excess stays in the receiving escrow and is returned with it. Refund/award shares may floor with lowest-ID residue.
- First initialization payment and a newcomer's optional savings-only first payment are `ceil(11*originalPremium/10)`, all savings, with no coverage for that period (**Settled E-4**: keep the 1.1× reading, with the division rounded up). The 1.2× savings target is `ceil(6*originalPremium/5)`; a full newcomer payment is `basePremium+savingsTarget`. The second initialization payment is `basePremium+max(0,savingsTarget-savings)`. Never substitute `basePremium` for `originalPremium`.
- Underpayment transfers entirely into refund credit and leaves member unpaid. Overpayment applies required amount and credits excess.
- Equal shortfall allocations floor to minor units; residue to lowest eligible member ID, then secretary. Claim awards: floor each, residue to lowest claimant ID.
- Defectors receive all their own funds by credit and same-tx push. No defector payout is reduced by another defector. A13 allocates no savings; all shortfalls are tallied at the two close checks only (GP-08).
- Claim payout is full CR once, equal among unique whitelisted claimants, atomic all-or-nothing. Whitelisting closes at the end of Stage 2A (day 15); filing remains open through Stage 2A and Stage 2B. At the Stage 2A close, freeze each funding period's whitelisted `claimIds[]` and each covered member's identical frozen list for that period. A12/A13 submit one outcome for the member/period across all IDs in that list, atomically; no member can finalize one claim and defect against another in the same period.
- Refunds are credits; **A19** pulls. Defection is the same-tx push exception.
- Fracture is `>=12%`; numerator is unique defectors against claims in the period, denominator is members covered for the claim's period at that period's premium close (D-01 settled, GP-03). Queue age is period `N-3`, independent of recovery reset.
- Graceful exit preserves final-period coverage/claim rights, creates no shortfall, no recovery reset.
- Secretary-only A11/A16/A21/A24; Advocate addition/removal through A03/A18. No contract voting. The same address may be both secretary and Advocate at **any community size** (GP-19).
- Signed CR changes cannot be cancelled by the secretary; only a fracture at effectiveness stops them (GP-18).
- The contract enforces money, deadlines, coverage and subgroup structure. Voting, honoring graceful exits, successor eligibility, 36-day incident limit and “6 successors above 35” are app norms; manual bypass is visible, not contract-blocked (GP-16).
- Excluded: federation, manual collapse, Emergency Defense Fund/emergency defense, 50% loss termination. Zero-valid/under-three-subgroup termination **is included** at Stage 1 close (GP-12/GP-21).

### 1.3 Canonical event vocabulary

The transaction matrix §7 is the exhaustive event vocabulary. UI receipts, previews, notifications, and §13 MUST use its exact event names: `CommunityInitialized`, `SubgroupCreated`, `MemberInvited`, `AssignmentApprovedByLeader`, `AssignmentAccepted`, `AssignmentRejected`, `PremiumPaid`, `PaymentRejected`, `JoiningPledgeRecorded`, `ClaimFiled`, `ClaimWhitelisted`, `ClaimFinalized`, `MemberDefected`, `PremiumWindowClosed`, `Stage3Closed`, `SecretaryInjected`, `GracefulExitDeclared`, `GracefulExitEffective`, `MemberQuit`, `MemberRemoved`, `RefundWithdrawn`, `ClaimPaid`, `CRChangeScheduled`, `CRChangeCancelled`, `SecretarySuccessorsSet`, `SecretaryHandoverRequested`, `SecretaryRoleAccepted`, `HandoverExpired`, `EmergencySecretaryHandoffNominated`, `EmergencySecretaryHandoffCompleted`, `MemberKeyReplaced`, `AdvocateChanged`, `SubgroupLeaderChanged`, `TimeSynchronized`, `CommunityTerminated`, `FractureRecovered`, `ApprovalObserved`, `Stage2AOpened`, `Stage2BOpened`, `WhitelistFrozen`, `PeriodAdvanced`, `RefundsAvailable`, `QueueReleased`, `CRChangeEffective`, `FreezeEnded`, `HaltEnded`, `HandoverExpired`. `SecretarySucceeded` is the canonical succession child event. Other ledger/status changes are verified through R01–R10. In particular, underpayment is `PaymentRejected`, A30 is `TimeSynchronized`, and A04 approval is `AssignmentApprovedByLeader`. Retired events have no producer or listener (§1.5).

### 1.4 Companion reconciliation

This document uses canonical interaction IDs `A01`–`A32` and flow IDs `F-A01`–`F-A32`; A07/A09/A22 are retired IDs with no flow, call, control or availability row. Retired mappings live only in §1.5/§17.3. Canonical protocol read IDs `R01`–`R10` are used directly, and UI-only labels `U11`–`U14` cover evidence, CR view, succession view and receipts. D-01/D-02/D-03 are settled (§15.1), not warnings. Role mechanics labeled `IC-ROLE-*` are delegated implementation choices. GP and the owner record control over this UI document.

### 1.5 Retired register (no contract flows)

| Retired ID | Former action | Replacement and user-facing explanation |
|---|---|---|
| A07 / F-A07 | Stored/autopay mandate and permissionless executor | **Retired.** S05 has a local browser reminder/prefill setting. The browser may remind and prefill A06; the member must review, sign and send through the injected wallet. No automatic execution, pre-signing or third-party execution. Disable the reminder locally; token allowance is separate. |
| A08 / F-A08 | Revocable auto-finalize authorization | **Replaced, not retired.** A08 is the active, standalone joining-pledge flow on S03/S04, signed by the joining member before A05 completes admission. A05 links to it and never substitutes for it. The pledge has no expiry, nonce rotation, snapshot precondition or revocation. Every covered nondefector finalizes at Stage 3 close even if offline/uninstalled. |
| A09 / F-A09 | Revoke auto-finalize | **Retired with no replacement action.** Silence keeps the pledge (GP-01). There is no abstain, revoke, late-consent or authorization epoch; only A13 during Stage 3 withdraws. |
| A22 / F-A22 | Cancel signed CR change | **Retired with no replacement action.** The secretary cannot cancel (GP-17). A21 signing is day 16–Stage 1 in DEFAULT; no-claim changes apply at upcoming Stage 1, claim changes at next month-end (at least 18 days). Only a fracture at effect stops the change. |

Retired event names `AutopayAuthorized`, `AutoFinalizeAuthorized`, `AutoFinalizeRevoked` and `PTDEnded` MUST NOT be emitted, subscribed to or shown as pending. `HandoverExpired` and `SecretarySucceeded` are active canonical events. `CRChangeCancelled` remains valid only for a fracture stopping A21 at effectiveness.

## 2. UI information architecture

### 2.1 Screen inventory

| Screen | Purpose | Primary interactions |
|---|---|---|
| S00 Connect/community select | Chain, wallet, community, timezone, contract/token identity | Read-only |
| S01 Dashboard | Base+overlay state, period, deadlines, balances, required actions | Links to all flows; A30 |
| S02 Founding snapshot | Charter, CR, roles, complete founding roster, complete subgroups, timezone | A01 only |
| S03 Members/invites | Candidate invitation, standalone joining pledge, admission, removal, key status | A03, A08, A18, A27 |
| S04 Subgroups/assignments | Leader approval, member response, regrouping, leaders | A04, A05, A29 |
| S05 Premium | Quote, wallet payment, first/second initialization payment, local browser reminder setting | A06; browser reminder/prefill only |
| S07 Claims list | Filed, committed, whitelisted, finalizing, paid, blocked | A10–A12, A20 |
| S08 Claim filing/evidence | Off-chain evidence upload, commitment, versions | A10 |
| S09 Secretary claim review | Evidence review, write-up, whitelist | A11 |
| S10 Stage 3 decision | One finalize/defect/no-action outcome per member/period across frozen `claimIds[]` | A12, A13 |
| S11 Savings/shortfalls | Savings, allocation plan, cure deadlines, residual | A16 context |
| S12 Secretary injection | Exact residual, token approval, injection | A16 |
| S13 Refunds | Queued/available/paid credits and withdrawal | A19 |
| S14 Exits | Graceful-exit declaration, quit, final coverage, consequences | A17, A18 |
| S15 CR governance | Schedule/view effective CR change; no cancellation | A21 |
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
| Required now: [Pay premium] [Browser reminder: on/off] [View claims]      |
| Warning: 2 actions need attention                            |
+--------------------------------------------------------------+
```

The state badge MUST render base and overlay separately, for example `FRACTURED / CLAIM_HALT`, never a single ambiguous “halted” state. Money widgets always show token symbol and six decimals; raw minor units are available in a details drawer.

### 2.3 Read sources and truth hierarchy

| Read ID | Data | Authoritative source | UI use |
|---|---|---|---|
| R01 | Community identity/configuration/state: `communityId`, charter, timezone, base state, overlay, CR, original premium, savings target, CR-set membership, current/next/last-month period IDs, pending CR change, fracture stable count, termination reason | Direct contract reads; deployment registry confirms chain/contract/token identity | S00/S01 and all availability rules |
| R02 | Chain/calendar clock: timestamp, local calendar, period/window bounds, premium-freeze/claim-halt deadlines, due transitions, pending materialization, last materialized boundary | Contract calendar snapshot; chain timestamp is authoritative | Deadlines and A30 status |
| R03 | Member ID, key, status, subgroup, paid periods, coverage, savings, refunds, joining-pledge flag, nonces, graceful-exit state | Contract member snapshot | Member actions, coverage, balances |
| R04 | Immutable period/escrow: period ID/kind, CR, balance, eligible balance, contributions, obligations, shortfalls, funded/settled | Contract period/escrow snapshot | Payment, settlement, conservation |
| R05 | Subgroups: roster, leader, paid count, validity, invalid reason, pending assignments, leader inactivity | Contract subgroup snapshot | S04; leader authority/inactivity |
| R06 | Claims: incident period/time, funding period, evidence hash/version, status, claimant set, whitelist commitment, frozen per-period `claimIds[]`, per-member/period outcome, awards, responses, defections, paid amount, reserved entitlement | Contract claim/period snapshot | S07/S10; eligibility and settlement |
| R07 | Shortfalls: cause, escrow, amount, allocations, residual, deadline, status, priority | Contract shortfall snapshot | S11/S12; cure and termination |
| R08 | Refunds: owner, source period, class, amount, queue time, eligibility time, status, hold reason | Contract refund snapshot | S13/S18; availability |
| R09 | Roles: secretary, Advocate, subgroup leaders, successors, handovers, nominations, deadlines, role nonces, leader inactivity | Contract role snapshot | S16; all signer authority checks |
| R10 | Token: configured address, decimals, member/contract balances, allowance, supported-token and transfer-delta checks | Configured token and contract reads at the same block | Approval, payment, injection, transfers |
| U11 | **UI-only:** evidence files, secretary write-up, off-chain discussion and manifest | Pluggable community-selected storage adapter; default local encrypted export plus community URL | S08/S09; never payment or eligibility truth |
| U12 | **UI-only:** CR change view combining pending change, effective time, whitelist activity and signer authority | Projection of R01/R02/R06/R09 | S15; not a separate protocol read |
| U13 | **UI-only:** succession/handover view combining member eligibility, subgroup leadership and role state | Projection of R03/R05/R09 | S16; not a separate protocol read |
| U14 | **UI-only:** receipts, canonical events, transaction status | RPC receipt plus reconstructable indexer | S19 and all postconditions; events do not replace ledger reads |

**Canonical IDs are used directly.** `R01`–`R10` are the protocol read groups above; there is no local alias layer. `U11`–`U14` are UI-only labels and MUST NOT be sent to or treated as contract read IDs. All `R01`–`R10` data used for a decision MUST be fetched at one confirmed block; off-chain views are refreshed alongside it and labeled separately.

**Settled-decision UI behavior.** `D-01`: F-A13/F-A15/F-A32 show the fixed denominator (members covered for the claim's period at premium-window close, including later defectors), unique defector numerator and `>=12%` comparator. `D-02`: F-A11/F-A15/F-A20 show `SPLIT_PERIOD_CR`—one period CR split across all frozen whitelisted claimants, floor equal awards with residue to the lowest claimant ID. `D-03`: F-A01 requires at least three valid 4–7-member subgroups (minimum 12 members) at start and continuously. These are informational settled rules, never “open”, warning badges, configuration flags or fail-closed choices (C-01).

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
6. If token funding is needed, show a **separate approval transaction** with spender, exact amount, current allowance, and token target. Approval success does not mean payment success.
7. Submit TandaPay transaction only after required approval confirms.
8. Re-read before broadcast; changed block/state invalidates the preview.

UI hiding is convenience. Contract checks cover money, deadlines, coverage and structure; app norms are visibly bypassable, not mislabeled as contract guarantees (GP-16).

### 3.3 Restart, multi-device, and replay

- Persist community/chain/action IDs, period/claim/member, calldata hash, from address, nonce when known, transaction and approval hashes, UTC timestamp.
- On restart, reconstruct status from wallet history and RPC before showing Retry. Local pending flags are never authoritative.
- Multi-device safety is contractual where it concerns money, deadlines, coverage or structure: one initialization; one invitation/admission; one joining pledge per member; one assignment response; one premium per member/period; one finalize/defect outcome per member/period across the frozen `claimIds[]`; one payout per funding period; one withdrawal per credit. Browser reminder setting is local to each device and sends no stored authorization.
- If another device completed the action, show its receipt/state; do not resubmit.
- A14/A15/A30/A31/A32 are idempotent materializers. Repeats MUST NOT duplicate events, debits, refunds, or payouts; UI may show `NOTHING_TO_SYNC`.
- Signed actions include chain/domain, community, action type, nonce or period/claim binding, expiry where applicable, and IDs. The A08 joining pledge is irrevocable and is never a period-specific execution authorization.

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
| `E_CR_CHANGE_BLOCKED_BY_FRACTURE` | Signed A21 stopped at effectiveness | Show `CRChangeCancelled(reason=FRACTURE)`; no cancellation control |
| `E_SUBGROUP_MINIMUM` | Fewer than three valid subgroups at Stage 1 close | Show termination; injection cannot cure structure |
| `E_STRANDED_TOKENS` | Unrecognized direct token transfer | Explain tokens remain stranded forever and count toward nothing |
| `E_NORM_BYPASS_VISIBLE` | Manually signed action bypasses an app norm | Show on-chain evidence; never claim contract rejection |

## 4. Time, state, and materialization

### 4.1 Calendar boundaries

A period is named for its Stage 2 month. Windows are half-open `[start,end)`:

- Stage 1: 00:00 first of the last three local dates of the prior month to 00:00 day 1 of the named month.
- Stage 2A: 00:00 day 1 to 00:00 day 16; Stage 2B: day 16 to next month day 1.
- Stage 3: 00:00 day 1 to 00:00 day 4 of the following month.
- Normal refunds mature at 00:00 day 4.
- Premium freeze: exactly 86,400 elapsed seconds after Stage 1 close (GP-06).
- Claim halt: exactly 259,200 elapsed seconds after Stage 3 close. At Stage 3 close, after the single savings allocation, open claim and premium windows together if needed; both clocks start at that same close. Claim escrow is always cured first (GP-06/GP-08).
- There is no PTD cure and no 86,400-second timer from A13. A13 itself neither opens a window nor debits savings.
- **Settled E-1:** if the 24-hour premium window expires while the 72-hour claim window remains open, the claim retains its full 72 hours and termination settlement waits for the claim window to resolve.

The owner's “last three days” calendar wording controls Stage 1/3. Across daylight-saving changes elapsed duration can be 71 or 73 hours; UI shows local boundaries and actual duration rather than silently equating three dates with 72 elapsed hours. Cure timers are elapsed seconds. This is the explicit operational reading of [OD] §1 and [A1] “Critical Process Windows.”

Every deadline renders community-local time, IANA timezone, UTC instant, and block estimate. Contract UTC snapshots are authoritative; device clock is advisory.

### 4.2 State and overlay priority

```text
base = INITIALIZED | DEFAULT | FRACTURED | TERMINATED
overlay = NONE | PREMIUM_FREEZE | CLAIM_HALT
display = base + " / " + overlay
```

`CLAIM_HALT` outranks `PREMIUM_FREEZE` when both obligations exist; independent deadlines remain enforced. Termination sets base `TERMINATED`, overlay `NONE`.

- `PREMIUM_FREEZE`: only A16, A17/A18 declarations, already-available A19, A30, and due A31 materialization. A16 targets the next-month escrow at Stage 1 close, or a remaining premium shortfall at Stage 3 close.
- `CLAIM_HALT`: only A16, A17/A18 declarations, A30, due A31, and A20 after full funding. UI conservatively blocks A19 until claimant payment.
- `TERMINATED`: only A19, A20 for reserved claimant entitlement, and A30/idempotent status. No restart.
- A17/A18 declarations remain available during freeze/halt because a member can always leave (GP-14); they release funds only after final debits. A12/A13 remain limited to Stage 3 in an unoverlaid state, and defection never opens outside Stage 3 (GP-02). When the secretary's exit takes effect, the top-ranked successor automatically becomes secretary in the same transaction, even during freeze/halt (GP-20/C-19). No other role action bypasses an overlay.

### 4.3 Lazy synchronization

Every mutating call first invokes `_syncThrough(block.timestamp)`, the same engine used by A30. A14/A15/A31/A32 are targeted materializers, not alternate rule engines.

Due transitions sort by `(effectiveAt, priority, id)` in exactly this order:

1. Cure expiry and due A31 termination (`T-freeze-end`, `T-halt-end`), subject to Settled E-1.
2. `T-ME` month-end/escrow rename.
3. `T-S1-close` / A14 Stage 1 close.
4. `T-S2A` Stage 2A opening.
5. `T-S2B` Stage 2B opening: freeze each funding period's whitelisted `claimIds[]` and each covered member/period list; emit `Stage2BOpened` and `WhitelistFrozen`.
6. `T-S3-close` / A15 Stage 3 close.
7. Non-expiring freeze/halt cure-end materialization.
8. `T-day4` refund maturity.
9. `T-Nminus3` rolling refund release.
10. `T-CR-effective` CR effectiveness or fracture cancellation.
11. `T-recovery` / A32 recovery.
12. `T-handover` one-sided hand-off: if the nominee has not accepted within 24 hours, the top-ranked listed successor becomes secretary; emit `HandoverExpired(requestId,nomineeMemberId,newSecretary)` then `SecretarySucceeded(oldSecretary,newSecretary,triggerActionId=T-handover,effectiveAt)`. No pending acceptance control remains.

Within each trigger, sort period and shortfall IDs for subgroup-tier traversal, then member/claim/refund IDs within each tier; complete all subgroup tiers before the pooled community remainder; complete same-timestamp child effects before advancing time. Due graceful exits are processed within their applicable trigger. Expiry/A31 always precedes same-instant injection, payout, unlock, CR effect, or recovery. `TimeSynchronized` identifies the through-boundary and canonical child events. Wall-clock passage alone emits nothing.

### 4.4 D-01: settled fracture denominator

D-01 is **SETTLED** (GP-03/C-01), not configurable. For each claim, `denominator` is the members covered for the claim's funding period, fixed at that period's premium-window close: members of valid subgroups whose premiums funded that escrow. `numerator` counts each member who defected against a claim in the period once, across all claims. Fracture begins when `defectorCount * 100 >= denominator * 12`. Finalized members, including paid-invalid and unpaid-invalid finalizers, never enter the numerator. A13/A15/A30/A32 display these settled inputs and the result. D-02 uses `SPLIT_PERIOD_CR`; D-03 requires three valid subgroups.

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
| Stranded tokens (`X`) | Unrecognized direct transfers, outside `U`; permanently stranded | No |
| Paid claim/refund | Historical outflow; already left contract | No |

Conservation display MUST avoid double counting:

```text
tokenBalance(contract)
  = currentEscrow + nextEscrow + lastMonthEscrow
  + savings + refundCredits + queuedRefunds
  + fundedUnpaidClaimEntitlements
  + strandedTokensX
```

Secretary injection is an inflow already included in the receiving escrow; it is not added again. Paid claims/refunds are historical outflow. Unrecognized direct token transfers live in `X`, outside usable funds `U`; `X` is never an escrow, cure, refund, claim or surplus, cannot be withdrawn, and remains stranded after termination (GP-11/C-23).

### 5.2 Premium quote example

CR `2,200,000,000` minor units, 22 members at CR set, 16 currently valid:

```text
originalPremium = ceil(2,200,000,000 / 22) = 100,000,000
savingsTarget   = ceil(6 * 100,000,000 / 5)  = 120,000,000
basePremium     = ceil(2,200,000,000 / 16)   = 137,500,000
savings now=90,000,000 -> replenishment=30,000,000
requiredPayment=167,500,000
```

If the member pays `167,000,000`, the entire `167,000,000` becomes refund credit and the member remains unpaid. If the member pays `168,000,000`, premium/savings are funded and `500,000` becomes refund credit.

**Newcomer and initialization formulas.** Always derive the 1.1×/1.2× amounts from `originalPremium`, not from the current `basePremium`:

```text
originalPremium = ceil(CR / memberAtCRSet)       // 100,000,000 in the example
savingsTarget   = ceil(6 * originalPremium / 5) = 120,000,000  // 1.2×
savingsOnly     = ceil(11 * originalPremium / 10) = 110,000,000 // 1.1×, Settled E-4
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
| A02 | Advocate | Y | Y | Y, existing members only | — | No overlay; active leader; future-period regroup/create only |
| A03 | Advocate invites; candidate admits via A04/A05 | Y | Y | — | — | No overlay; no new members during fracture |
| A04 | Receiving subgroup leader | Y | Y | C, existing-member regroup only | — | No overlay; future-period effect; leader approval required |
| A05 | Invited/assigned member | Y | Y | C, existing-member regroup only | — | No overlay; future-period effect |
| A06 | Member via injected browser wallet (manual or reminder/prefill) | Y, first/second init rules | Y | Y | — | Stage 1 only; no overlay |
| A08 | Joining member (standalone joining pledge before A05) | Y, after A04 | Y, after A04 | — | — | Irrevocable pledge; S03/S04 control; A05 links here; no asset movement |
| A10 | Eligible claimant | — | Y | Y | — | Filing in Stage 2A or 2B; no overlay; 36-day check app-only |
| A11 | Secretary | — | Y | Y | — | Whitelist days 1–15 (Stage 2A) only; no overlay |
| A12 | Member | — | Y | Y | — | Stage 3 only; one outcome for the member/period frozen `claimIds[]`; never after close |
| A13 | Member | — | Y | Y | — | Stage 3 only; same frozen `claimIds[]`, including affected paid-invalid; no overlay; no savings allocation |
| A14 | Anyone | C | C | C | C, no-op | Due Stage 1 close |
| A15 | Anyone | C | C | C | C, no-op | Due Stage 3 close |
| A16 | Secretary | — | Y | Y | — | Due premium freeze (24h) or claim halt (72h) |
| A17 | Member | — | Y | Y | — | Declaration allowed during PREMIUM_FREEZE/CLAIM_HALT; no claim: before Stage 1; claim: final-period obligations remain; no defection outside Stage 3 |
| A18 | Member; Advocate-only forced removal variant | — | Y | Y | — | Declaration allowed during PREMIUM_FREEZE/CLAIM_HALT; removal effective next premium period; funds after final debits |
| A19 | Member/credit owner | Y | Y | Y | Y | Mature credit; overlay restrictions |
| A20 | Anyone, including claimant/keeper | — | Y | Y | Y, reserved entitlement only | Full CR funded/reserved, or exact termination reserve; atomic |
| A21 | Secretary | — | Y, day 16–Stage 1 | — | — | DEFAULT, overlay NONE; no cancellation |
| A23 | Secretary | Y | Y | Y | — | Role admin; overlay NONE; at least 2 successors |
| A24 | Secretary | Y | Y | Y | — | One listed nominee; 24h; no conflicting handover; overlay NONE |
| A25 | Named nominee only | Y | Y | Y | — | Pending handover; before deadline; overlay NONE |
| A26 | Two distinct listed successors | Y | Y | Y | — | Days 16–26; once/period; 24h between signatures; overlay NONE |
| A27 | Old and new member keys | Y | Y | Y | — | Member key rotation; overlay NONE |
| A28 | Secretary | Y | Y | Y | — | Active-member Advocate; any size; overlay NONE |
| A29 | Outgoing leader, or secretary after 7 inactive days | Y | Y | Y | — | Active subgroup member; overlay NONE; never Advocate |
| A30 | Anyone | Y | Y | Y | Y | Permissionless; idempotent |
| A31 | Anyone | — | C | C | — | Due unmet 24h premium/72h claim deadline, or <3 valid subgroups at Stage 1 close |
| A32 | Anyone | — | — | C | — | Third consecutive stable period due |

Role choices IC-ROLE-01/02 are implementation choices grounded in [A3], [OD] §12 and [S9]; they do not alter secretary-only whitelist/CR/injection or Advocate-only add/remove authority. A02 is available in FRACTURED for existing-member regrouping/new subgroup formation only, with future-period effect; it never admits a new member or changes current coverage (GP-04/GP-13/C-20). A23–A29 role actions are forbidden during freeze/halt/terminated, except automatic succession when the secretary's exit takes effect. Shared secretary/Advocate addresses are permitted at any size (GP-19/C-15). App norms are not contract fences (GP-16).

## 7. Canonical interaction flows A01–A32

Each flow uses the shared transaction state machine, preview blocks, reads, errors, restart rules, and accessibility requirements. Signatures below are the proposed canonical interface; [S9] names are historical evidence, not the target ABI.

### A01 initialize — F-A01

**Purpose/authority.** Create one community, calendar, accounting, and role configuration. [GP] GP-12/GP-20/GP-22; [C] C-01/C-21; [OD] §1, §9; [A1] “Period Handoff”; [D1] payment flowchart. Historical: [S9] `TandaPayFactory.createCommunity(address)`, `TandaPay(address,address)`, `initiateDefaultState(uint256)`.

**Actors/target.** Deployer agent signs/calls community; no asset movement.

**Availability.** S02 founding snapshot only; base `UNINITIALIZED`; deployer agent; token configured with 6 decimals. Overlay is not yet applicable. A02 is unavailable until this complete snapshot succeeds.

**Proposed call.** `initialize(bytes32 charterHash, string ianaTimeZone, uint256 initialCR, address token, address secretary, address communityAdvocate, address deployerAgent, address[] successors, MemberConfig[] roster, SubgroupConfig[] initialSubgroups)`. CR is minor units. The deployer agent supplies all preconditions; there are no D-01/D-03/claim-funding configuration flags.

**Screen/fields.** S02: charter hash, community name (off-chain), IANA timezone, CR, token, deployer agent, secretary/Advocate, read-only settled D-01 denominator, D-02 `SPLIT_PERIOD_CR` rule, D-03 three-subgroup minimum, ordered successors (at least two), the **complete founding roster**, and all initial subgroups with member IDs/leaders. R01/R02/R05/R09/R10 confirm uninitialized state, configuration, roster/roles, and 6 decimals. There is no empty-roster initialization mode and no A02 step in this founding-snapshot screen.

**Validation/order.** Deployer, uninitialized, valid token, nonzero role assignments, valid timezone, CR > 0, complete nonempty founding roster with no zero/duplicate member, each initial subgroup 4–7 unique members with an active-member leader, each founding member assigned exactly once, at least three valid subgroups (minimum 12 members), at least two unique listed successors, and the joining pledge included in admission. Secretary and Advocate may share an address at any size. Missing preconditions block initialization; settled decisions are not inputs.

**Preview/signing.** Complete roles/roster/subgroups/successors, shared-address disclosure without a size fence, timezone/DST note, CR, original premium, target, first/second payments, no first-period coverage, irreversibility. One signature; no approval.

**Transition/postcondition.** Atomically create `INITIALIZED/NONE`, calendar, Current/Next escrows, member IDs, zero savings, CR-set membership, roles. Emit `CommunityInitialized` with all configuration and timestamp.

**Errors/repeat/resume.** `E_ALREADY_INITIALIZED`, `E_WRONG_ROLE`, invalid roster/timezone/subgroup, fewer than three valid subgroups, fewer than two successors, or noncanonical funding display. Repeat shows existing receipt. Dropped tx reconciled by community ID/deployer nonce.

**Example.** CR `1,200,000,000`, 12 members: original `100,000,000`, target `120,000,000`, first savings-only payment `110,000,000`, second `100,000,000+10,000,000=110,000,000`; no initialization-period coverage. If only 10 members are valid at the second quote, original/target stay `100,000,000`/`120,000,000`, base becomes `120,000,000`, and second payment becomes `130,000,000`—never `floor(11*basePremium/10)`.

### A02 createSubgroup — F-A02

**Purpose/authority.** Create a subgroup shell for future assignment or existing-member regrouping. [GP] GP-04/GP-13; [C] C-20; [OD] §12; [A3]; [D1]/[D3]. Historical: [S9] `createSubgroup()`.

**Actors/target.** Advocate creates (IC-ROLE-01), signs/calls; no assets.

**Proposed call.** `createSubgroup(uint256 leaderMemberId, bytes32 metadataHash)`; `leaderMemberId` MUST reference an active member, and off-chain name/description is referenced by hash.

**Availability.** S04; `INITIALIZED`, `DEFAULT`, or `FRACTURED`; overlay `NONE`; not terminated; A01 complete. The Advocate MUST select an active leader from the existing roster. A02 is allowed during fracture for existing members only: no new admission, no current-period coverage change, and no CR effect. Assignment/regroup changes take effect at a future premium period (A04/A05).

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

**Availability.** S04; pending A03 invitation, unpaid-invalid return, or paid-invalid regrouping; overlay `NONE`. Returning unpaid-invalid members are explicitly eligible; fracture permits only existing-member regrouping. No move takes effect in the request period: A04 records approval for a future premium period.

**Reads/fields/validation.** R03/R05/R09; assignment ID, candidate, current/proposed subgroup, paid/assigned counts. Validate caller is current leader of receiving subgroup, pending assignment, candidate eligible, resulting subgroup 4–7 by effective premium close, no conflicting leader response.

**Preview/signing.** Candidate, old/new subgroup, size before/after, invalidation risk, coverage consequences, A05 still required. One signature.

**Transition/events.** Acceptance records leader approval and emits `AssignmentApprovedByLeader`; rejection closes assignment as `LEADER_REJECTED` and returns candidate to unassigned/regroup-needed. The matrix defines no separate A04 rejection event, so rejection is confirmed through assignment state/receipt, not an invented event name. No balances move.

**Errors/repeat.** Wrong role, no pending assignment, size conflict, already responded. Repeat shows recorded response; UI never allows a second contradictory leader response.

**Example.** Leader of subgroup 2 approves member 13; assignment awaits member acceptance. Rejection instead leaves subgroup unchanged and candidate unassigned.

### A05 member accept/reject — F-A05

**Purpose/authority.** Candidate accepts or rejects leader-approved assignment; acceptance completes admission/regrouping. [OD] §12; [A1] newcomer coverage; [D1]. Historical [S9] `approveSubgroupAssignment(bool)`.

**Actors/target.** Assigned member signs/calls; no assets.

**Proposed call.** `respondToAssignment(uint256 assignmentId, bool accepted)`.

**Availability.** S04; pending leader-approved assignment; overlay `NONE`. Fracture only for existing-member regroup response. Acceptance schedules the move for a future premium period; it never changes current coverage.

**Reads/fields/validation.** R02/R03/R05/R09; assignment, subgroup, leader approval, A08 pledge status, effective period and premium requirements. A new member MUST complete the standalone A08 joining-pledge flow before acceptance; an existing member regrouping already has the pledge and follows the A08 link only to review it. Validate member identity, approval present, pledge present for new admission, unexpired assignment, no prior response and subgroup validity for the intended effective period.

**Preview/signing.** Acceptance schedules admission/regrouping for a future premium period and does not itself grant current coverage. Link to the standalone A08 “Review joining pledge” control for a new member; A05 never embeds or substitutes for that pledge. Show A06 full-newcomer amount `basePremium+savingsTarget` or the optional savings-only amount `ceil(11*originalPremium/10)` (**Settled E-4**), with the 1.2× target `ceil(6*originalPremium/5)` and no coverage for a savings-only first period. Rejection leaves member unassigned/regroup-needed and does not itself create a refund. One signature.

**Transition/events.** Accept: require the new member's recorded A08 pledge, set subgroup, `ACTIVE/ASSIGNED` or `REGROUPED`, emit `AssignmentAccepted`. Reject: close assignment and emit `AssignmentRejected`. No balances move; A05 never creates or renews a pledge.

**Errors/repeat.** No approval, wrong member, expired, subgroup conflict, already responded. Another device's response is shown, not retried.

**Example.** Member 13 completes the standalone A08 pledge, follows its link to accept subgroup 2 and becomes eligible to pay; coverage begins only after exact payment and valid subgroup at close.

### A06 payPremium — F-A06

**Purpose/authority.** Pay one exact required premium in Stage 1. [GP] GP-15; [C] C-02; [OD] §2, §8; [A1] premium window; [D1] first-period/too-little/too-much flowchart; [S1] “Premiums Payment Window.” Historical [S9] `payPremium(bool)` is superseded: it recalculates savings from current base premium and permits partial application.

**Actors/target.** Member reviews, signs and calls through the injected browser wallet; community is target; member wallet is asset sender via token `transferFrom`. Browser reminder/prefill uses this same A06 path and never signs or sends automatically; no pre-signed mandate or third-party executor exists.

**Proposed call.** `payPremium(uint256 periodId, uint256 amount, uint256 nonce, uint256[] applyRefundIds)`; `amount` is the positive total funding amount in minor units and `applyRefundIds` selects same-member `AVAILABLE` credits. The contract applies validated credit first and pulls only `externalRemainder = amount - appliedCredit`; token value is zero and approval is separate.

**Browser reminder/prefill setting (no contract action).** S05 stores a local on/off preference. When enabled and the browser is open in Stage 1, it may show the exact quote, a browser notification and prefilled A06 calldata. The member must review, sign and send in the injected wallet. The app never signs or sends automatically and never pre-signs. Disabling the reminder is local with no on-chain effect. A closed browser, dismissed reminder, rejected signature, insufficient funds or no confirmed payment means nonpayment at close.

**Availability.** S05; Stage 1 for period; member active/assigned or eligible unpaid-invalid return; overlay `NONE`; not already paid. `INITIALIZED` uses first/second rules; `DEFAULT/FRACTURED` normal rules. Exact Stage 1 end is expired.

**Reads/fields.** R02/R03/R04/R08/R10; period, same-member `AVAILABLE` credits, balance, allowance, savings, validN, base/original/target, newcomer/initialization payment count. Editor accepts integer minor units and defaults to exact Q; the preview separately shows applied credit and wallet remainder and labels whether Q is full newcomer, savings-only 1.1×, second initialization, or ordinary.

**Validation/order.** Sync; member/window/state; unpaid; quote Q. Q is `ceil(11*originalPremium/10)` for first initialization or a chosen newcomer savings-only month, `basePremium+max(0,savingsTarget-savings)` for second initialization/after a savings-only month, `basePremium+savingsTarget` for a full newcomer, and `basePremium+max(0,savingsTarget-savings)` otherwise. Then require amount > 0; every applied credit belongs to the member and is `AVAILABLE`, with applied credit ≤ amount; compute `externalRemainder = amount - appliedCredit`; validate balance/allowance for that remainder; if the remainder is positive, exact `transferFrom` of only the remainder and community balance delta == external remainder (zero remainder performs no token call). Fee-on-transfer tokens unsupported.

**Preview.** Separate approval for the exact wallet remainder if needed; applied same-member credit first, wallet debit second; premium to period escrow; savings increase; excess refund credit or entire underpayment credit; coverage provisional until Stage 1 close and subgroup 4–7 validation; first initialization period “no coverage”; gas/quote block. Applied credits are consumed whether the attempt is underpaid or fully funded.

**Transition/accounting.** Consume selected credits before classification. If `amount < Q`: create refund credit for the full funding amount `amount` (applied credit plus any external pull), mark failed/unpaid, emit `PaymentRejected`; no escrow/savings credit. If `amount >= Q`: for a savings-only first initialization/newcomer period, credit all Q to savings and no premium to escrow; otherwise credit base premium to period escrow and replenishment to savings. Credit `amount-Q` to a new refund credit and mark paid. Contract balance increases only by the external remainder; consumed credit reduces existing refund liability without an external flow. Savings-only first init/newcomer increments the relevant count and never marks coverage. Second init funds premium/savings but initialization period remains uncovered. A full newcomer or normal payment becomes covered only at Stage 1 close if subgroup has 4–7 paid members.

**Events/postcondition.** `PremiumPaid` or `PaymentRejected`. Savings, refund, and member-status changes are verified through R03/R04/R08, not additional invented events. Success shows receipt, savings, refund, period status, next action.

**Errors/failure.** Allowance/balance, token failure/delta mismatch, stale quote, already paid, expired. Token failure reverts all accounting. Underpayment succeeds but leaves member unpaid. Dropped/replaced follows §3.

**Examples.** Q `167,500,000`: pay `167,000,000` → refund `167,000,000`, unpaid; pay `168,000,000` → required buckets funded, refund `500,000`. With same-member `AVAILABLE` credit `100,000,000` and amount `200,000,000`, consume that credit first and pull only `100,000,000`; if Q is `200,000,000`, no excess refund is created. First init `110,000,000` → savings `110,000,000`, no premium escrow/no coverage.

### A08 joining pledge — F-A08

**Purpose/authority.** The active, standalone pledge each new member signs on admission, not a revocable period authorization and not a step embedded only in A05. [GP] GP-01/GP-02; [C] C-03; [DL] P3/P19. No [S9] equivalent.

**Actors/target.** Admitted joining member signs/calls; no asset approval, asset transfer or keeper signature. A05 completes admission and links to this standalone A08 flow; A08 is not an A05 precondition.

**Proposed call.** `recordJoiningPledge(uint256 admissionId, bytes32 pledgeHash, uint256 nonce)`. The signed domain binds chain, community, candidate member ID and leader-approved assignment. It has no expiry, nonce rotation, authorization epoch or per-claim snapshot. Founding members sign the equivalent pledge in the A01 admission payload.

**Availability/reads.** S03/S04 “Record joining pledge” is a reachable standalone control for an admitted member before the first covered period; base `INITIALIZED/DEFAULT/FRACTURED`, overlay `NONE`. R01/R02/R03/R09 confirm admission, member, charter and absent pledge. R03 retains the immutable pledge hash for later display. Existing members regrouping may open the read-only pledge review but never sign a replacement. The pledge survives uninstalling the app and lost device/keys. Missing A08 never blocks A15 finalization.

**Preview/signing.** “While covered, my silence finalizes every claim for which I am covered at Stage 3 close. During Stage 3 I may explicitly finalize (A12) or defect (A13) for my frozen period claim set. There is no abstain or revocation.” Show charter hash, community, member ID, assignment and irreversibility. One pledge signature after admission, separate from A05 acceptance; no approval.

**Transition/events.** Record the immutable joining pledge and assignment binding; verify through R03. Emit the canonical `JoiningPledgeRecorded(memberId,pledgeHash,admissionId)` once; no retired authorization event is emitted. A05 completes admission independently; this record does not gate A05 or A15. A11 freezes claim eligibility, never consent. At A15, every member covered for the claim's period who has not defected is finalized, regardless of app presence or response; emit `ClaimFinalized(explicit=false)` for silent covered nondefectors.

**Errors/repeat.** Wrong candidate/assignment/state, missing leader approval or already pledged. Replay shows the existing pledge and returns the member to A05; there is no expiry, rotation, absent-authorization or late-consent branch. A dropped pledge is reconciled by assignment/member before signing again.

**Example.** Member 13 completes A04/A05 admission, opens S03 “Record joining pledge,” then signs standalone A08 `recordJoiningPledge(admissionId,pledgeHash,nonce)`. Closing the browser or losing the key in April does not revoke the pledge: if covered for a March claim, silence finalizes at April's Stage 3 close.

### A10 fileClaimCommitment / amendClaim — F-A10

**Purpose/authority.** Commit the original claim and preserve every pre-whitelist evidence version. Direct owner clarification December 5, 2026; GP-16; C-12 as amended.

**Actors/target.** Eligible claimant files; only the original filer amends. No assets.

**Calls.** `fileClaimCommitment(FileClaimInput)` and `amendClaim(claimId,expectedVersion,newEvidenceHash,newEvidenceVersion,newFilingHash,nonce)`.

**Off-chain filing.** S08 requires actual incident date/time, narrative, encrypted evidence, co-claimants and consent. Filing time is recorded separately. The storage adapter retains version 1 and each amendment as distinct encrypted objects/manifests; it never overwrites an earlier object. The app derives incident period in the community timezone and displays the target funding/whitelisting period: the present period during Stage 2A, otherwise the next period.

**Availability/validation.** Filing is open in Stage 2 of the present calendar period. A Stage 2A filing targets the present funding period; a post-day-15 filing targets the next period. An unwhitelisted present-period filing rolls once to the next period at the day-15 freeze, preserving claim ID and complete history. The incident may be earlier, but every claimant must have completed admission by the declared incident time. Present-period coverage is checked at filing only when the present period is the target; target-period coverage is always checked at whitelist. One active claim exists per claimant/target funding period. The 36-day incident-to-whitelisting maximum is a charter/app norm: the app flags it and does not add a contract rejection. Amendments require FILED status, the original filer, the current target period or its first pending rollover, and the exact next version.

**Reads/fields.** R02/R03/R06 plus `claimMetadata`, `claimRevisionCount`, `claimRevision` and `admittedAt`; incident/filing/funding times, admission, coverage, version history and commitments.

**Preview/signing.** Show incident and funding periods, claimant set, version, evidence/filing hashes, 36-day warning and no-funds consequence. One signature per filing or amendment.

**Transition/events.** Filing emits `ClaimFiled` and `ClaimFundingPeriodAssigned`. Amendment emits `ClaimAmended`; version 1 and intermediate hashes remain on-chain and retrievable through the versioned storage/UI history.

**Errors/resume.** Ineligible, future/pre-admission incident, late, duplicate, unauthorized amendment, stale version/nonce. Restart matches filing hash/version before recommitment.

**Example.** March 20 incident filed April 2 is funded by April if admission and April coverage are valid. Versions 1→2→3 remain separately viewable before whitelisting.

### A11 whitelistClaim — F-A11

**Purpose/authority.** Secretary-only exact-version whitelist after charter review/write-up. GP-16/GP-17; direct owner amendment clarification; C-13.

**Actors/target.** Secretary signs/calls; no assets.

**Call.** `whitelistClaim(claimId,expectedEvidenceVersion,expectedEvidenceHash,expectedFilingHash,reviewHash,writeupHash,leaderReviewHash,nonce)`.

**Availability.** S09; Stage 2A of the current target funding period; DEFAULT/FRACTURED; overlay NONE; claim FILED with target period current; claimants covered in that period.

**Reads/fields/validation.** R02/R03/R06/R09 plus metadata/revisions. Show original and every amendment, the exact final version/hash/filing hash, admission/coverage and the 36-day charter warning. A stale reviewed version reverts `StaleClaimVersion`.

**Preview/signing.** Show exact frozen version, incident and funding periods, review hashes, self-claim warning and leader-consultation norm. One signature.

**Transition/events.** Set WHITELISTED; freeze exact reviewed commitments; add to funding-period set; emit `ClaimVersionFrozen` and `ClaimWhitelisted`. No content amendment is available afterward; payout/finalization/defection continue normally.

**Errors/repeat.** Wrong role/window/state, invalid or stale version/hash, already whitelisted. Repeat shows receipt.

**Example.** Version 3 is explicitly reviewed and frozen; versions 1 and 2 remain viewable. A version-2 whitelist attempt after version 3 reverts.

### A12 finalizeClaim — F-A12

**Purpose/authority.** Explicit member finalization during Stage 3, with one outcome across the member/period's frozen `claimIds[]`. [GP] GP-01/GP-03; [OD] §8; [A2] §4; [D2]. No exact explicit-finalize function exists in [S9]; `defectFromCommunity()` is the historical opposing action.

**Actors/target.** Eligible member signs/calls; no immediate asset transfer.

**Proposed call.** `finalizeClaim(uint256 fundingPeriodId, uint256[] claimIds, uint256 nonce)`. `claimIds` MUST exactly equal the member's frozen list for that period; omission, addition, reordering or substitution reverts.

**Availability.** S10; Stage 3 only; member covered for the claim period, including paid-invalid and unpaid-invalid finalizers; nonempty frozen `claimIds[]`; no prior member/period outcome; overlay `NONE`. There is no post-close A12 path: silence already finalized the whole frozen set at close, and defection is also closed.

**Reads/fields/validation.** R02/R03/R06; frozen `claimIds[]`, all evidence hashes, period CR, aggregate claimant count/awards, covered-member eligibility and member/period outcome. Validate member, open Stage 3 window, exact frozen-list equality and no conflict; no post-close/late-consent branch exists. Never accept a per-claim response that could split the period outcome.

**Preview/signing.** List every claim in the frozen set. “Finalize my one outcome for this period across all listed claims, releasing my period escrow contribution toward them”; aggregate award split, full-CR requirement, no truth verdict, irreversible finalization, A13 becomes unavailable for the entire set. One signature and one atomic outcome.

**Transition/events.** Record `FINALIZED_EXPLICIT` once for member/period and the same outcome against every ID in the frozen `claimIds[]`; emit `ClaimFinalized(explicit=true)` for each affected claim with the shared member/period outcome ID. A15/A20 funding logic follows; no partial payout.

**Errors/repeat.** Already responded for the period, wrong member, Stage 3 closed, empty/non-whitelisted set or frozen-list mismatch. Other-device outcome shown; dropped tx reconciled by member/period and exact calldata.

**Example.** Member 4's March frozen set is `[7,8]`; one April 1 A12 finalizes both. A later attempt to finalize 7 and defect against 8 is impossible and cannot change the recorded period outcome.

### A13 defect — F-A13

**Purpose/authority.** Irrevocable Stage 3 defection with immediate all-own-funds push; one outcome across the member/period's frozen `claimIds[]`, with no savings debit or cascade until close. [GP] GP-02/GP-03/GP-08/GP-10; [C] C-05/C-08/C-19; [OD] §3, §5, §8; [A2]; [D3]. Historical [S9] `defectFromCommunity()` used pending refunds and a superseded fracture comparator.

**Actors/target.** Member signs/calls; community pushes tokens to registered member key in the same transaction. If this member is secretary, the top-ranked successor becomes secretary as the exit takes effect, in the same transaction.

**Proposed call.** `defect(uint256 fundingPeriodId, uint256[] claimIds, uint256 nonce)`. `claimIds` MUST exactly equal the member's frozen list for that period; omission, addition, reordering or substitution reverts.

**Availability.** S10; Stage 3 only, never before/after and never as an overlay exit substitute; member covered for the claim period, including affected paid-invalid members; nonempty frozen `claimIds[]`; no prior member/period outcome; overlay `NONE`; default/fractured. No warning/leader acknowledgment on-chain.

**Reads/fields/validation.** R01/R02/R03/R04/R05/R06/R07/R08/R09/R10; frozen `claimIds[]`, all affected claims, all own escrow contributions, savings, credits, subgroup remaining count and member/period outcome. Validate member/window/exact frozen list/no response; compute exact own funds before external call. Do not compute or apply a 24-hour PTD cure.

**Preview.** List every claim in the frozen `claimIds[]`; the defection applies to all of them and no mixed finalize/defect outcome is possible. Permanent exit; exact immediate transfer of all and only the member's own funds (savings, own premium contributions in both escrows, refund credits, queued refunds); no deduction for another defector's shortfall. Show that no savings are debited now, no shortfall is allocated now, and no subgroup is invalidated mid-period. At Stage 3 close, A15 tallies each defecting member once across all claims and completes every defector old-subgroup tier first, including affected paid-invalid members for the claim escrow; only then pools the remaining defector shortfall across all members covered for that escrow's period. Next-escrow tiers and pooling use only members covered next period, never paid-invalid/uncovered members. No shortfall-ID ordering interleaves subgroup tiers and pooled remainders. Residual opens claim halt 72h and/or premium freeze 24h from that close. Show settled D-01 fracture inputs and automatic succession if applicable. Irreversibility checkbox is UI-only.

**Transition/accounting.** Snapshot and debit all member-owned buckets, create credit then same-tx payment, zero balances, set `DEFECTED`, remove from future subgroup membership, record one `DEFECTED` outcome for member/period against every ID in the frozen `claimIds[]`, count the member once in the D-01 numerator and reset recovery. Current-period coverage already funded stands until close. Create pending cause-coded shortfall records for affected escrows but **no allocation, savings debit, subgroup invalidation, paid-invalid reclassification or emergency clock at A13**. Every defector receives the same full own-funds treatment regardless of order. At A15, the subgroup size for the next period is checked against completed exits/reorgs; under-three valid subgroups triggers termination (C-22; **Settled E-3** repeats this check at Stage 3 close). If the defector was secretary, promote the top-ranked listed successor immediately (GP-20/C-19).

**External call/atomicity.** Final exact token transfer verifies recipient delta. Failure reverts credits, debits, status, succession, pending shortfalls and events.

**Errors/repeat.** `E_WRONG_STATE`, `E_OUTSIDE_WINDOW`, `E_ALREADY_RESPONDED`, `E_TOKEN_TRANSFER_FAILED`, `E_TOKEN_DELTA_MISMATCH`. Successful repeat returns existing receipt; conflicting replay cannot change the outcome.

**Events/postcondition.** `MemberDefected`; succession, if any, is visible through R09 and `SecretarySucceeded`. The same-tx defector transfer is verified through R03/R04/R07/R10 and the token receipt. Savings, subgroup and fracture changes are ledger postconditions, not additional protocol event names. S10 shows permanent exit/transfer; affected members get alerts.

**Example.** Member paid `137,500,000` next premium and has `120,000,000` savings: receives `257,500,000` immediately. A15 later tallies the two escrow shortfalls and allocates them once, claim first.

### A14 closePremiumWindow — F-A14

**Purpose/authority.** Permissionless targeted materialization of a due Stage 1 close; not a secretary privilege. [OD] §1, §4; [A1] Stage 1 close; [D1] node 71. Historical [S9] `advancePeriod()`/`updateMemberStatus()` are superseded secretary-triggered fixed-period logic.

**Actors/target.** Any connected wallet/keeper signs/calls; no assets.

**Proposed call.** `closePremiumWindow(uint256 periodId)`.

**Availability.** S17; callable anytime but succeeds only when that period's Stage 1 close is due and not materialized. Lazy sync on any call may already have performed it.

**Reads/validation.** R01/R02/R03/R04/R05/R07; period boundary, materialized boundary, paid roster, subgroup counts, escrow/CR. Validate due/unprocessed; then run standard chronological sync.

**Preview/signing.** Show every due classification and allocation: under/overpay credits, unpaid-invalid, paid-invalid, subgroup validity, shortfalls, freeze/termination boundary, events to be emitted. Gas only.

**Transition/events.** Execute the first of exactly two shortfall checks (GP-08). Classify payments; outside fracture, a first miss is unpaid-invalid with one period's grace and a second consecutive miss is a quit; during fracture, the first miss is a quit and resets recovery. Validate 4–7 paid subgroups; mark paid members in <4 subgroups paid-invalid; if fewer than three valid subgroups remain, terminate immediately—no emergency window or injection can cure structure. Otherwise compare Next escrow to CR. Its shortfall comes only from uncovered/nonpaying people; allocate once from savings of members covered for that next period, community-wide (paid-invalid/uncovered members excluded), then open `PREMIUM_FREEZE` for 24 hours from Stage 1 close only for the residual. No claim-escrow check occurs here. Rounding excess remains in escrow and cannot create a shortfall. Emit `PremiumWindowClosed`; if structural termination occurs, emit `CommunityTerminated` instead of opening a freeze. Status, shortfall, savings and refund changes are verified through R03/R04/R07/R08.

**Errors/repeat/failure.** Already closed returns `NOTHING_TO_SYNC` or existing summary; no duplicate allocation. `E_OUTSIDE_WINDOW`, `E_NOTHING_TO_SYNC`, or transfer failure leaves stored state unchanged; any later call catches up.

**Example.** 16 paid across valid subgroups and Next escrow below CR by `10,000,000`; A14 allocates savings then opens 24-hour freeze.

### A15 closeStage3 — F-A15

**Purpose/authority.** Permissionless materialization of due Stage 3 close, automatic finalization of all covered nondefectors, the second shortfall check, settlement, refund maturity and recovery. [GP] GP-01/GP-03/GP-06/GP-08; [C] C-03/C-05–C-09; [OD] §1, §6, §8; [A1]/[A2]; [D2]. Historical [S9] `advancePeriod()` is superseded.

**Actors/target.** Any wallet/keeper signs/calls; may trigger outbound payout through the same atomic settlement engine.

**Proposed call.** `closeStage3(uint256 fundingPeriodId)`.

**Availability.** S17; due and unprocessed Stage 3 close. A30/any call may already have processed it.

**Reads/validation.** R01/R02/R03/R04/R05/R06/R07/R08; covered-member set, frozen per-member/period `claimIds[]`, member/period outcomes, all defectors, claimant set, escrow/CR, refund queue, stable-period count. Validate due/unprocessed.

**Preview/signing.** List every covered nondefector being finalized by silence across the frozen `claimIds[]` (including paid-invalid/unpaid-invalid finalizers; never abstain), all pending defections and cause-coded allocations, the two escrow residuals after one savings pass, claim-first cure order, full-CR test, claimant awards/residue, claim halt 72h and premium freeze 24h both measured from this close, refund maturity, recovery result. Show Settled E-1 if premium expiry would precede claim expiry. Gas; no signer asset cost unless caller is also a claimant receiving tokens.

**Transition/events.** In order:
1. For each member covered for the claim period who has not defected, record or materialize one `FINALIZED_SILENT` member/period outcome across that member's entire frozen `claimIds[]`; emit `ClaimFinalized(explicit=false)` for each claim in the set. Explicit A12 outcomes remain unchanged. No authorization check, abstain, missing-consent reserve or post-close action exists.
2. Tally each defecting member once across the frozen `claimIds[]`; allocate pending shortfalls once. Claim escrow first: complete every defector’s covered old-subgroup tier, including affected paid-invalid members, then one pooled remainder across all covered members. Next escrow: complete every defector’s covered old-subgroup tier only for members covered next period, then one pooled remainder across all members covered next period. Never interleave subgroup tiers and pooled remainders by shortfall ID. Unpaid-invalid/paid-invalid shortfalls use members covered for that escrow's period, community-wide. Savings never go negative. Nothing is debited between checks.
3. If fewer than three valid subgroups remain, record structural termination (**Settled E-3** for pay-then-defect after Stage 1); no injection can prevent it. Following E-1, do not shorten an open claim halt: finish its full 72-hour window and wait for resolution before termination settlement. If no claim halt is needed, settle structural termination after the funded claim payout.
4. If claim CR is fully funded, reserve/pay all claimants atomically; otherwise open `CLAIM_HALT` for 72 hours from Stage 3 close. Then, if Next escrow is short, open `PREMIUM_FREEZE` for 24 hours from the same close. Both may be active; claim cure has priority.
5. Release paid-invalid held premiums when the contentious period ends, **without N−3 queue** (**Settled E-2**). Mature normal refunds or queue during fracture; release `N-3`; evaluate three stable periods with no defections/quits and flush queue on recovery. Graceful exits and paid-invalid status do not reset; unpaid-invalid does.
6. Emit `Stage3Closed` and applicable canonical child events. Under Settled E-1, an earlier premium expiry waits for the claim's full 72 hours before termination settlement.

**Errors/repeat/failure.** Idempotent; duplicate close cannot repay. `E_NOTHING_TO_SYNC`, `E_CLAIM_NOT_FUNDED`, or `E_PAYOUT_TRANSFER_FAILED` leaves the close unapplied; payout failure reverts auto-finalization events, and a later call retries.

**Example.** Two claimants, CR `2,200,000,000`, IDs 5 and 9: awards `1,100,000,000` each; one failed transfer reverts both.

### A16 injectShortfall — F-A16

**Purpose/authority.** Secretary-only exact residual injection during premium freeze or claim halt; claim escrow first. [GP] GP-06/GP-09; [C] C-07/C-08; [OD] §4; [D1] nodes 161–162; [S1] “Secretary Injects Funds.” Historical [S9] `injectFunds()` and `divideShortfall()` are superseded: target escrow was missing and division is now automatic.

**Actors/target.** Secretary signs/calls; secretary wallet funds via exact `transferFrom`; approval separate.

**Proposed call.** `injectShortfall(uint256 shortfallId, uint256 amount, uint256 nonce)`; amount must equal current residual.

**Availability.** S12; due `PREMIUM_FREEZE` (24h) or `CLAIM_HALT` (72h); base default/fractured; before the applicable deadline; shortfall open. Only secretary. No prefunding or injection between checks.

**Reads/fields/validation.** R01/R02/R04/R07/R09/R10; shortfall cause/escrow/deadline/residual, token balance/allowance. Validate secretary, active emergency window, exact residual, balance/allowance; sync first. If both escrows are short, present the claim residual first and block a next-escrow injection until the claim is fully cured.

**Preview/signing.** Separate approval then injection; exact residual, receiving immutable escrow/period, claim-first order, remaining shortfall after, cure/termination result, no member charge, no refund to secretary, no debt created. **Provisional RD-1:** injection is uncapped, but cannot make an invalid subgroup valid or pay a non-whitelisted claim. One injection signature.

**Transition/accounting.** Exact `transferFrom(secretary, community, residual)` with delta check; increase only named escrow; mark shortfall cured; record secretary inflow historically without double counting; clear the cured overlay only if no other blocking obligation remains. If claim now fully funded, atomically pay all claimants. Emit `SecretaryInjected` and, when settlement occurs, canonical `ClaimPaid`/time-trigger events. Other ledger changes are read postconditions.

**Errors/failure.** Wrong role/state, stale residual, insufficient allowance/balance, token failure/delta mismatch, deadline passed. Any failure reverts all. Repeat after cure shows receipt; no over-injection.

**Example.** Residual `10,000,000`; secretary approves/injects exactly that; Next escrow meets CR, freeze clears, no termination.

### A17 declareGracefulExit — F-A17

**Purpose/authority.** Member declares graceful exit with the current period as final covered period; no unconditional 15-day notice and no next premium. [GP] GP-10/GP-14; [C] C-10; RD-2; [OD] §10; [D1] node 112; [A1] claim rights; [A4]. Historical [S9] `leaveSubgroup()` is not graceful exit and is superseded.

**Actors/target.** Member signs/calls; no immediate asset transfer. If the member is secretary, the top-ranked successor becomes secretary when the exit takes effect (GP-20/C-19).

**Proposed call.** `declareGracefulExit(uint256 finalPeriodId, uint256 nonce)`.

**Availability.** S14; active/exiting member; declaration is allowed in `NONE`, `PREMIUM_FREEZE` and `CLAIM_HALT` because a member can always leave (GP-14). If no claim is whitelisted in the present period, declaration may occur before the premium window opens and the current period is the final covered period; no further premium is due. If a claim is whitelisted, savings stay until the claim is settled and final-period claim obligations remain: use A12/A13 only if Stage 3 is still open; otherwise retain the close-time outcome. An exit declaration never creates a defection window outside Stage 3 (GP-02). A graceful-exit request can always be made if time remains to reorg before the next premium window; honoring it is an app norm (GP-14/GP-16).

**Reads/fields/validation.** R01/R02/R03/R04/R05/R06/R07/R08; subgroup, current period, Stage 1 start, whitelist activity, premium status, queued refunds, final claim settlement and shortfalls. Validate member/timing/no existing exit/final-period eligibility. Do **not** reject merely because declaration projects fewer than four members. Judge graceful vs quit when the exit takes effect at the next premium-window close, counting completed reorgs. **Settled RD-2:** app requests reorgs by the 15th so they can complete before premiums; this is a reorg deadline, not unconditional 15-day notice.

**Preview/signing.** Current period is final covered period; no next premium. No-claim path takes effect at current period end; claim path keeps savings until final claim settlement and final debits. Retain final-period claim right and pledge; if Stage 3 has closed, show its existing finalized/defected outcome and never offer late defection. If subgroup remains at least four after completed reorgs at next premium close, exit is graceful; otherwise it is a quit. Savings and queued refunds become credits only after final debits are resolved (GP-10), including any debits at Stage 3 close; current premium stays in escrow. A freeze/halt does not accelerate these funds. Graceful exit creates no shortfall and does not reset recovery. One signature.

**Transition/events.** Set `EXITING`, record current final period, emit `GracefulExitDeclared`. At the applicable effectiveness boundary, after final claim settlement and final debits, evaluate subgroup size counting completed reorgs. If at least four remain, set `GRACEFUL_EXITED`, remove from future coverage/denominator, release savings and queued refunds to credits and emit `GracefulExitEffective`. If fewer than four remain, classify as `QUIT` and emit `MemberQuit`, with the same final-debt hold. No unconditional payment/shortfall revalidation overrides this size rule. If this member is secretary, promote the top-ranked listed successor in the same transaction as either effective exit.

**Errors/repeat.** Too late for the selected path, existing exit, terminated, no reorg time for the app norm. Freeze/halt is not an error. A projected-small subgroup is disclosed as quit risk, not a declaration-time rejection. Repeat shows recorded exit.

**Example.** No March claim: member declares March 20 before April Stage 1; March is final covered period, no April premium, subgroup 6→5 after a completed reorg; savings release after final debits. With a March claim: savings remain until April Stage 3, then the member finalizes or defects.

### A18 quit/removal — F-A18

**Purpose/authority.** Non-graceful departure; funds wait for final debits. [GP] GP-10/GP-13/GP-14; [C] C-11/C-19; [OD] §5–§7, §11; [A4]. Historical [S9] `leaveSubgroup()` conflated departure with paid-invalid and is superseded.

**Actors/target.** Member signs/calls. Advocate may execute a separate evidence-backed forced-removal variant; it uses the same financial rules. If the departing member is secretary, the top-ranked successor becomes secretary when the exit takes effect.

**Proposed calls.** `quit(uint256 nonce)`; Advocate variant `removeMember(address member, bytes32 evidenceHash, uint256 nonce)`.

**Availability.** S14/S03; active/exiting/unpaid-invalid/paid-invalid member as applicable; declarations are allowed in `NONE`, `PREMIUM_FREEZE` and `CLAIM_HALT` because a member can always leave (GP-14); not terminated. A quit never opens defection outside Stage 3 (GP-02). During fracture, first nonpayment is a quit and resets recovery. Advocate removal takes effect at the next premium period, never immediately (GP-13).

**Reads/fields/validation.** R01/R02/R03/R04/R05/R06/R07/R08/R09; all funds, claimant obligations, subgroup remaining count, queued refunds. Validate signer authority and evidence for forced removal; identify last covered period and pending final debits.

**Preview/signing.** Membership loss at effectiveness; no future coverage after the last covered period; subgroup size matters at next premium close, not mid-period; quit resets recovery; savings and queued refunds are held until debits for the last covered period are final, then become credits for A19. Freeze/halt does not accelerate release or block the declaration. Claim obligations remain payable; if Stage 3 is open, A12/A13 remain the only claim-decision controls and defection remains Stage 3-only; after close, retain the recorded outcome. Leaving never escapes final debits. Forced removal shows next-period effect, evidence hash and off-chain notice.

**Transition/events.** Record `QUIT` or `REMOVED` and effective period, remove from future subgroup roster, reset the stable-period count for a quit, and emit distinct canonical events: `MemberQuit` for member quit or `MemberRemoved(memberId,advocate,evidenceHash,refundIds,effectivePeriodId)` for Advocate removal. Create no mid-period paid-invalid status or shortfall. Once final debits resolve, release savings and queued refunds to credits. Automatic succession occurs in the same transaction if the secretary exits. Refund-status changes are verified through R08.

**Errors/repeat.** Wrong authority, no membership, terminated. Freeze/halt is not an error. Repeat shows existing exit. A zero currently releasable amount is explained as “held for final debits,” not a failed withdrawal.

**Example.** Member with `50,000,000` savings quits during fracture: funds stay held through final debits, then `50,000,000` savings plus `20,000,000` queued refunds become credits; recovery resets; A19 pulls `70,000,000`.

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

**Purpose/authority.** Permissionless atomic payout of a funded funding period's full CR to all unique whitelisted claimants. [OD] §7–§8; [A1]/[A2]; [D2]. Historical [S9] `withdrawClaimFund(bool)` allowed partial/deficit payout and is superseded.

**Actors/target.** Claimant or any keeper signs/calls; community is asset sender; recipients are all unique claimants. No approval.

**Proposed call.** `claimPayout(uint256 fundingPeriodId)`.

**Availability.** S07/S18; in an active community, claim set finalized, applicable full CR funded/reserved, no unresolved shortfall, and no prior payout. In `CLAIM_HALT`, allowed only once A16 or savings allocation makes CR fully funded. In `TERMINATED`, only the exact reserved entitlement created by A31 is payable; A31 creates no new full-CR award.

**Reads/validation.** R02/R04/R06/R07/R10; funding period, frozen claimant set, applicable CR or termination reserve, escrow/entitlement, shortfalls, prior payout. For an active full-CR payout compute `award=floor(CR/claimantCount)`; residue `CR-award*count` goes to the lowest claimant ID. Validate exact conservation and nonzero claimant set.

**Preview/signing.** Full CR, every claimant ID/address/award, residue recipient, escrow debit, atomic all-or-nothing warning, gas, no claimant signature required. Anyone may execute; funds always go to claimants, never caller.

**Transition/external calls.** Mark payout in progress; debit CR from named escrow; for each claimant ascending ID, zero/create entitlement then exact-transfer award; verify each recipient delta; mark all claims `PAID` only after every transfer succeeds. Emit `ClaimPaid` per claimant; settlement completion is derived from R04/R06 and the receipt, not a separate settlement event. Any transfer failure reverts all debits/marks/events; no partial payment.

**Errors/repeat.** Not funded, unresolved shortfall, already paid, transfer failure. Repeat shows settlement receipt. Dropped tx reconciled by funding period/payout ID.

**Example.** CR `2,200,000,000`, three claimants IDs 2, 8, 11: floor award `733,333,333`; residue `1` to ID 2 → `733,333,334`, others `733,333,333`.

### A21 scheduleCRChange — F-A21

**Purpose/authority.** Secretary signs a delayed CR change only from day 16 until Stage 1 opens, in DEFAULT. [GP] GP-17/GP-18; [C] C-14; [OD] §9; [S1] “The coverage requirement is changed”; [A4] zero-reserve context. Historical [S9] `updateCoverageAmount(uint256)` applied immediately and is superseded.

**Actors/target.** Secretary signs/calls; no assets.

**Proposed call.** `scheduleCRChange(uint256 newCR, uint256 nonce, uint256 deadline)`. The contract derives `effectiveAt`; the caller cannot choose an earlier instant.

**Availability.** S15; `DEFAULT` only, overlay `NONE`; secretary; day 16 until the premium window opens; no conflicting pending change; new CR > 0. Fractured and terminated communities cannot schedule CR changes.

**Reads/fields/validation.** R01/R02/R06/R09/U12; current CR, signing time, whitelist activity, next Stage 1 windows, pending change. With no claim whitelisted in the present period, `effectiveAt` is the upcoming Stage 1. With a claim whitelisted, `effectiveAt` is the Stage 1 at the end of next month, at least 18 days after signing. There is no 15-day rule and no caller-selected earlier instant.

**Preview/signing.** Old/new CR, original premium, target, projected base premium/validN, exact effective Stage 1, no-claim versus claim branch, and “cannot cancel; only a fracture at effectiveness stops this change.” Optional app vote may inform the secretary but is not calldata/contract logic.

**Transition/events.** Store `PENDING` change with signedAt/effectiveAt/newCR; emit `CRChangeScheduled`. At effectiveness A30 applies only if still unfractured; it recomputes original/target for future periods only, leaves existing period CRs and accrued rights unchanged, and emits `CRChangeEffective`. If fractured at effectiveness, emit `CRChangeCancelled(reason=FRACTURE)` without applying any overlay or changing CR. There is no secretary cancellation branch.

**Errors/repeat.** Wrong role/state, outside day-16–Stage-1 window, fractured, zero CR, conflicting pending change, stale effective calculation. Repeat shows pending change; another signature must wait for effectiveness.

**Example.** Sign March 20 with a March whitelisted claim → effective at April month-end Stage 1 (at least 18 days). With no March whitelist → effective at upcoming April Stage 1.

### A23 setSecretarySuccessors — F-A23

**Purpose/authority.** Secretary maintains ordered successor list. [OD] §12; [A3] roles. Historical [S9] `defineSecretarySuccessorList(address[])` and `secretary.sol.getSecretarySuccessorList()`.

**Actors/target.** Secretary signs/calls; no assets.

**Proposed call.** `setSecretarySuccessors(address[] successors, uint256 nonce)`.

**Availability.** S16; secretary; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; no pending handover that would be invalidated.

**Reads/fields/validation.** R01/R03/R09 and UI-only U13; current secretary, member eligibility, existing list/handover, role nonce, overlay/base state. Require unique nonzero active members and **at least 2 ranked successors**, with more allowed at any community size (GP-20/C-16). “6 above 35” is an app recommendation only (**Settled RD-3**), not a contract threshold. Eligibility restrictions are app norms under GP-16.

**Preview/signing.** Ordered list, member IDs/status, threshold rationale, effect on A24/A25/A26, no money movement. One signature.

**Transition/events.** Replace list atomically; emit `SecretarySuccessorsSet`. Preserve a pending ordinary handover if its nominee remains listed; otherwise cancel it and apply the canonical handover rules. UI warns before signing.

**Errors/repeat.** Wrong secretary, invalid/nonmember/duplicate, pending handover conflict. Same list/nonce idempotent.

**Example.** 22-member community sets [0xAlice,0xBob]; both become eligible for handover/emergency nomination.

### A24 requestSecretaryHandover — F-A24

**Purpose/authority.** Secretary requests smooth handover to a listed successor; nominee acceptance within 24 hours completes it. [GP] GP-20; [C] C-17; RD-4; [OD] §12; [A3]. Historical [S9] `handoverSecretaryRoleToSuccessor(address)`.

**Actors/target.** Secretary signs/calls; successor later A25; no assets.

**Proposed call.** `requestSecretaryHandover(address nomineeMemberId, uint256 nonce)`; the nominee MUST be a nonzero listed successor. There is no zero-address or implicit fallback selection.

**Availability.** S16; secretary; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; successor list nonempty; no active ordinary or emergency handover; named nominee currently listed. The handover deadline is request time + 86,400 seconds.

**Reads/fields/validation.** R01/R02/R03/R09 and UI-only U13; secretary, named nominee's active membership and list inclusion, handover state/deadline, nonce, overlay/base state.

**Preview/signing.** Named nominee, request/deadline, pending status, old secretary remains until A25 or timeout, no money movement. If the nominee does not accept within 24 hours, the **top-ranked listed successor** automatically becomes secretary; the request does not merely expire. One signature.

**Transition/events.** Store the named nominee and 24-hour deadline; emit `SecretaryHandoverRequested`. No role change yet. A25 before deadline completes the smooth hand-off. Otherwise A30/lazy sync at deadline performs the one-sided hand-off to the top-ranked successor and emits `HandoverExpired(requestId,nomineeMemberId,newSecretary)` followed by `SecretarySucceeded(oldSecretary,newSecretary,triggerActionId=T-handover,effectiveAt)`; no pending acceptance control remains.

**Errors/repeat.** Wrong secretary, zero/unlisted/inactive nominee, conflicting handover. Repeat returns current request; timeout shows the completed one-sided transfer.

**Example.** Secretary requests Alice; she may accept before the 24-hour deadline. If she does not, top-ranked Bob becomes secretary at expiry.

### A25 acceptSecretaryRole — F-A25

**Purpose/authority.** Listed successor accepts pending handover. [OD] §12; [A3]. Historical [S9] `acceptSecretaryRole()` and `secretary.sol._transferSecretary(address)`.

**Actors/target.** Listed successor signs/calls; no assets.

**Proposed call.** `acceptSecretaryRole()`.

**Availability.** S16; pending ordinary handover; caller MUST be the named nominee; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; chain timestamp strictly before the request's 24-hour deadline. Being listed is not sufficient for a different successor. At or after the deadline, lazy sync performs the one-sided hand-off to the top-ranked successor and A25 is unavailable.

**Reads/fields/validation.** R01/R02/R03/R09 and UI-only U13; pending handover, named nominee, deadline, caller eligibility, overlay/base state.

**Preview/signing.** Current/new secretary, authority gained (A11/A16/A21/A24), pending claims/shortfalls, no asset transfer. One signature.

**Transition/events.** Atomically transfer secretary role, clear handover, preserve the ranked successor list, emit `SecretaryRoleAccepted` and `SecretarySucceeded(oldSecretary,newSecretary,triggerActionId=A25,effectiveAt)`.

**Errors/repeat.** No pending handover, caller is not the named nominee, deadline reached/passed, already completed. Repeat shows role transfer receipt.

**Example.** Alice accepts her named handover before expiry; dashboard immediately shows Alice as secretary and disables old secretary's secretary-only controls.

### A26 emergencySecretaryHandoff — F-A26

**Purpose/authority.** Emergency hand-off by listed successors only, days 16–26, once per period, signatures within 24 hours. [GP] GP-20; [C] C-18; RD-4; [OD] §12; [A3]. Historical [S9] `emergencySecretaryHandoff(address)` is evidence but its unrestricted/mismatched behavior is not adopted.

**Actors/target.** Two distinct listed successors each sign/call; no assets.

**Proposed call.** `emergencySecretaryHandoff(address successor, uint256 nonce)`.

**Availability.** S16; base initialized/default/fractured; overlay `NONE`; days 16–26 only; no emergency hand-off already used this period; no live ordinary handover. Each signer MUST be on the listed successor roster, not merely a valid member. The two signatures must be within 24 elapsed hours of each other. A mismatch does not revert: the top-ranked successor takes over.

**Reads/fields/validation.** R02/R03/R09 and UI-only U13; chain date, listed-successor status, successor list, existing nomination/deadline, once-per-period usage, handover state, nonce, overlay/base state. Successor eligibility restrictions remain app norms (GP-16); listed-roster membership is structural.

**Preview/signing.** Proposed successor, first/second endorser, 24-elapsed-hour window, days-16–26 and once-per-period fences, mismatch outcome, role powers transferred on second signature, no fund movement or cure/recovery reset. Each signer sees current endorsements.

**Transition/events.** First endorsement stores nominee/member/time and emits `EmergencySecretaryHandoffNominated`. Second distinct listed successor within 24 hours transfers role, clears emergency state, marks the period used, preserves the ranked successor list, and emits `EmergencySecretaryHandoffCompleted` plus `SecretarySucceeded(oldSecretary,newSecretary,triggerActionId=A26,effectiveAt)`. If the two name different successors, the top-ranked listed successor takes over. After expiry a new first endorsement may start only if the period has not been used and days 16–26 still apply.

**Errors/repeat.** Outside day-16–26 window, unlisted signer/nominee, same signer twice, expired window, already used this period, no successor list, overlay. Repeat endorsement by same signer is idempotent and cannot count twice.

**Example.** Listed successors Alice and Bob endorse Carol; Carol becomes secretary. If Alice endorses Carol and Bob endorses Dave within 24 hours, top-ranked Alice becomes secretary. At least two successors must remain named; the app recommends six above 35 members, but the contract does not require six.

### A27 replaceMemberKey — F-A27

**Purpose/authority.** Rotate a member signing key without changing member ID or funds. Role/key evidence: [A3], [OD] §12; no [S9] member-key rotation function exists. Dual-signature mechanics are **implementation choice IC-ROLE-08**.

**Actors/target.** Old and new keys sign typed authorization; either may submit; no assets.

**Proposed call.** `replaceMemberKey(uint256 memberId, address newKey, uint256 nonce, uint256 expiry, bytes oldKeySignature, bytes newKeySignature)`.

**Availability.** S16; current member key; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; new key nonzero, distinct from old key, and not another member's key.

**Reads/fields/validation.** R01/R03/R09; member ID, old/new address, nonce/deadline, pending authorizations. Validate both signatures/domain, no nonce replay, new key uniqueness.

**Preview/signing.** Funds/status/subgroup/coverage/obligations preserved; old key disabled atomically; **pending old-key transaction authorizations invalidated**; local browser reminder settings do not transfer and the new device must configure its own; the irrevocable joining pledge remains with member ID. Refunds/payouts go to new key; a personally held role rebinds to the new key without changing the role holder; lost old key has no recovery in this release. Two signatures, one transaction.

**Transition/events.** Replace signing address, increment key epoch, invalidate pending old-key transaction authorizations, emit `MemberKeyReplaced(memberId, oldKey, newKey, nonce)`. The joining pledge remains with member ID. No balance change and no cure/recovery reset.

**Errors/resume.** Bad/missing signature, reused nonce, duplicate key, terminated. Multi-device: new device can submit only after both signatures; restart recovers typed-data draft securely.

**Example.** Member 7 rotates an old browser-wallet key to a new key; savings `120,000,000` and refund credits remain with member ID 7.

### A28 setAdvocate — F-A28

**Purpose/authority.** Secretary appoints a replacement Community Advocate. [OD] §12; [A3]; canonical ROLE-01/IC-08. No direct [S9] Advocate function exists. Secretary appointment without current-Advocate co-signature is **implementation choice IC-ROLE-07**.

**Actors/target.** Secretary signs/calls; no assets. The current Advocate does not appoint their own successor.

**Proposed call.** `setAdvocate(address newAdvocate, uint256 nonce, uint256 deadline)`.

**Availability.** S16; secretary; `INITIALIZED/DEFAULT/FRACTURED`; overlay `NONE`; not terminated; new Advocate nonzero active member; unexpired deadline. The secretary may also be Advocate at **any community size** (GP-19/C-15).

**Reads/fields/validation.** R01/R03/R09; current/new Advocate, secretary authority, nominee active membership, role nonce/deadline, overlay/base state. No member-count role-sharing fence exists.

**Preview/signing.** Addition/removal authority transfer, current nominee, shared-address disclosure permitted at any size, no money effect, no cure/recovery reset. One secretary signature.

**Transition/events.** Atomically replace Advocate and increment role version; emit `AdvocateChanged(old,new)`. Old Advocate immediately loses A03/A18 removal authority. The new Advocate never gains A29 leader-appointment authority.

**Errors/repeat.** Wrong secretary, invalid/inactive member, overlay, terminated, expired authorization. Lost Advocate key is recoverable through this secretary appointment; missing secretary follows A23–A26 or automatic succession without inventing another override.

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

**Actors/target.** Any wallet/keeper signs/calls; caller pays gas only; contract may push funded claimant/defector transfers already due. It never pulls premium payments.

**Proposed call.** `syncTime()`.

**Availability.** S01/S17; all base states, including terminated for status/idempotence. No role requirement.

**Reads/validation.** R01–R10; chain timestamp, last materialized boundary, due queue, effective preview. No user input beyond confirmation.

**Preview/signing.** Chronological list of due transitions, affected periods/claims/refunds, allocations, payouts, state changes, gas estimate, and “events emitted only if this transaction confirms.” It shows no automatic payment execution; payment requires the member's injected-wallet-signed A06. One signature.

**Transition/events.** Run §4.3 through current block timestamp. Emit `TimeSynchronized(dueIds[])` plus every applicable canonical child event. No due work emits only `TimeSynchronized` or returns `NOTHING_TO_SYNC` without state change.

**Errors/failure/resume.** `E_NOTHING_TO_SYNC`, `E_TOKEN_TRANSFER_FAILED`, or `E_PAYOUT_TRANSFER_FAILED`. Any child external-transfer failure reverts entire catch-up atomically; no partial chronology. Later call retries from last materialized boundary. App need not remain open; any keeper or user call provides liveness.

**Example.** Last sync Feb 28; a later call catches up each due instant in canonical order: cure expiry/A31 if due, then `T-ME`, A14 Stage 1 close, and S2A at March 1; later due instants process A15 Stage 3 close before non-expiring cure end and day-4 refunds, followed by N-3, CR effect, recovery, and handover only when due.

### A31 terminate — F-A31

**Purpose/authority.** Permissionless materialization of one of exactly two termination triggers; never manual collapse. [GP] GP-12/GP-21; [C] C-22/C-23; [OD] §7; [D1] node 71; [S1] terminal state. Excluded [S9] manual/emergency collapse functions are not implemented.

**Actors/target.** Any wallet/keeper signs/calls; no caller asset movement; creates refund credits/claim entitlements.

**Proposed call.** `terminate(uint256 reasonId)`.

**Availability.** S17/S18; either (1) fewer than three valid subgroups at Stage 1 close, or (2) a shortfall remains uncured when its emergency window ends (premium 24h, claim 72h). No injection can prevent structural termination. Settled E-1 delays settlement while an earlier premium expiry coincides with an open claim window.

**Reads/validation.** R01/R02/R04/R05/R06/R07/R08; trigger, CR, escrows, subgroup validity, finalized claim contributions, provisional awards, reserved entitlements and all member buckets. Validate an actual trigger; reject discretionary use.

**Preview/signing.** Terminal reason, unmet amount or invalid subgroup count, permanent no-restart/no-new-premium status, finalized claimant entitlement reserved before any refund, non-claim surplus/funds returned as credits, defector treatment, stranded `X` excluded, A19/A20 next steps. Gas only.

**Transition/accounting.** Set `TERMINATED/NONE`; stop periods and all business actions. Defectors already received their same-tx A13 push and have no remaining balance. The claimant keeps everything already finalized toward the claim. Reserve the remaining funded claim entitlement before computing refunds; all covered nondefectors finalized at Stage 3 close, so there are no abstainer or missing-authorization reserves. Only surplus above reserved awards, no-claim premium escrows, individual savings and existing refund liabilities may become member refund credits. Unused injection offsets obligations and creates no secretary debt. `X` is excluded from every calculation and remains stranded after termination. Emit `CommunityTerminated` with entitlement/refund IDs. A31 makes no outbound transfer; A19/A20 later emit `RefundWithdrawn`/`ClaimPaid`.

**Errors/repeat.** No actual trigger, already terminated, wrong reason ID. Repeat shows termination receipt. This flow cannot be invoked for 50% loss, zero-valid without the Stage 1 three-subgroup rule, manual collapse or emergency defense.

**Example.** Only two valid subgroups remain at Stage 1 close: A31 terminates immediately, with no emergency window. Alternatively, Next escrow remains `10,000,000` short at its 24-hour deadline: A31 terminates and creates refund credits while preserving funded claim rights.

### A32 recoverFracture — F-A32

**Purpose/authority.** Permissionless materialization of automatic recovery after three consecutive stable periods. [OD] §6; [D2]; [S1] “Fractured State.” Historical [S9] `advancePeriod()` used a different reset test and is superseded.

**Actors/target.** Any wallet/keeper signs/calls; no assets.

**Proposed call.** `recoverFracture()`.

**Availability.** S17; base `FRACTURED`; third consecutive period with no quits/defections has completed; not terminated. Graceful exits and paid-invalid status do not reset. Refund ages remain `N-3` regardless of prior resets.

**Reads/validation.** R01/R02/R08; stable-period count, last reset period, completed periods, queued refunds. Validate due recovery using the settled D-01 denominator/numerator record.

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

- Role-based access: claimant and secretary see unredacted material; subgroup leaders see only the charter-permitted subset; every covered member sees the redacted claim. Public/semi-public evidence usually needs light redaction. Private correspondence and revenue data support client-side encryption. The default adapter is a local encrypted export plus community URL; communities may swap the backend. No evidence service is operated by TandaPay. Every published version is hash-committed; deletion removes access but never rewrites committed history.
- Evidence-storage/provider outage does not alter chain state; the local encrypted export remains available to its holder. Previously committed hashes remain visible; A11 is disabled if required review material cannot be retrieved/verified.
- Hash mismatch blocks A11 and displays “evidence integrity failure”; it never silently substitutes a newer file.
- Deletion/retention follows charter/legal policy off-chain; the chain retains the hash and version as an audit commitment.

## 9. Outbound transfers and external calls

| Origin | Condition | Sender → recipient | Amount | Priority/atomicity | Failure result |
|---|---|---|---|---|---|
| Token approval (A06/A16) | Allowance insufficient | Member/secretary → token contract | Exact payment/injection | Separate transaction before TandaPay call | Approval failure blocks funding; no TandaPay change |
| A06 (manual or reminder/prefill) | Stage 1, member via injected browser wallet | Member wallet → community | `amount - applied same-member AVAILABLE credit` | Credit consumed first; pull remainder only if positive; exact delta | Token failure reverts entire A06; no confirmed payment means nonpayment |
| A13 | Stage 3 defect | Community → defector key | All member-owned buckets | Last external call; credit and push same tx; no savings cascade | Entire defect reverts, including status/pending shortfalls/succession |
| A16 | Due residual cure | Secretary wallet → community | Exact residual | Claim before next escrow; last funding call before cure/payout test | Entire injection reverts |
| A19 | Mature refund credit | Community → credit owner | Credit amount | Single-credit pull; zero before transfer | Entire withdrawal reverts; credit remains |
| A20 / A15 / A16 funded settlement | Full CR funded | Community → each claimant | Floor equal award + lowest-ID residue | One atomic transaction for all recipients | Any recipient failure reverts every debit/payment/event |
| A30/A14/A15/A31/A32 | Due transition requires one of above | As above | As above | Same shared engine/order | Whole catch-up reverts; retry from last materialized boundary |

No native currency is accepted. `receive()`/`fallback()` MUST revert. The contract rejects unrecognized calls. Direct ERC20 transfers bypass the receiver and enter stranded bucket `X`: never premiums, cures, refunds, claims or surplus, never withdrawable, and still stranded after termination. Unsupported and fee-on-transfer tokens are rejected at configuration/payment by exact-delta checks.

## 10. Notifications, offline behavior, and missing roles

### 10.1 Notification matrix

Acknowledging any notification is **not** a protocol prerequisite. Clicking opens the listed screen and refreshes chain reads.

| Event/condition | Recipients | Click target | Priority |
|---|---|---|---|
| Premium window opening / due in 72h/24h | Eligible members | S05 | Normal/reminder |
| Browser reminder enabled/disabled; no confirmed payment | Member | S05 | Action required |
| `PremiumPaid`, `PaymentRejected` | Member; secretary on rejection | S05/S13 | High on rejection |
| Stage 1 closed; unpaid/paid-invalid; shortfall | Affected members; secretary; leaders | S01/S11 | High |
| `PREMIUM_FREEZE` / cure deadline | Secretary; all members read-only | S12/S17 | Critical |
| Claim filed/committed/revised | Claimant; secretary | S07/S09 | Normal |
| Claim whitelisted; Stage 3 opening; stale-claim or secretary-self-claim warning | Eligible members; claimants | S07/S10 | High; warning is app-only |
| Finalize/defect response recorded | Acting member; community status viewers | S10 | Normal |
| Defection/shortfall/subgroup invalidation | Remaining subgroup; valid community; secretary | S10/S11 | Critical |
| `CLAIM_HALT` / 72h deadline and/or `PREMIUM_FREEZE` / 24h deadline, both from the applicable close | Secretary; all members | S12/S17 | Critical |
| Claim funded/paid | Claimants; community | S07 | High |
| Refund queued/mature/paid | Credit owner | S13 | Normal |
| Graceful exit declared/effective | Member; leader; secretary | S14 | Normal |
| CR signed/effective/cancelled | All members | S15 | Normal |
| Role handover/key change | Old/new role holder; affected members | S16 | High for key change |
| Fracture/recovery/termination | All members | S01/S17/S18 | Critical |
| Transaction dropped/replaced/reverted | Signer | S19 | High |
| Materialization stale | Any user; keeper dashboard | S17 | Normal |

Notifications contain no sensitive evidence. Only optional browser notifications and `.ics` calendar exports are supported; no push service, email or SMS is required. The dashboard and chain receipt remain authoritative.

### 10.2 Offline and uninstalled-app behavior

- Stage 1 nonpayment is the default. Closed browser, insufficient funds, dismissed reminder, rejected signature or failed send produces unpaid-invalid at close; outside fracture the one-period grace/return rules apply, and a second consecutive miss removes the member. During fracture nonpayment is a quit and resets recovery (GP-15).
- Stage 3 inaction finalizes every covered nondefector. It requires no signature, authorization snapshot or app presence and works offline/uninstalled (GP-01).
- The browser may remind the member and prefill A06. It never signs or sends automatically; the member must review and confirm in the injected wallet. Missing confirmation is nonpayment.
- A keeper UI SHOULD schedule A30 near boundaries, but correctness does not depend on it: any later call catches up chronologically.
- Offline drafts are encrypted locally and labeled unsent. On reconnect, the app refreshes all reads and never broadcasts a stale quote automatically.

### 10.3 Missing-role and missing-service matrix

| Missing party/service | Blocked | Still works | UI behavior |
|---|---|---|---|
| Secretary | A11/A16/A21/A23/A24 | Filing, member actions, A25/A26 if eligible, automatic succession on exit, all permissionless time | Show secretary address, pending deadlines, succession controls; no override |
| Secretary and empty successor list | All secretary-only actions | A30/A31/A32, A19/A20, evidence filing | State “no on-chain secretary recovery”; show termination countdown |
| Advocate | A03 new invites and A18 forced removal | Existing member/claim/premium flows; secretary A28 appointment; A29 by outgoing leader or eligible secretary fallback | Show missing-role blocker and secretary A28 recovery path; no secretary substitution for A03/A18 |
| Subgroup leader | A04 for that subgroup | Member filing/premium/claim actions; A29 by outgoing leader or secretary only after seven inactive days | Show leader vacancy, inactivity timestamp, and the authorized A29 path; never Advocate override |
| Claimant offline | Claimant signature for A10; claimant A19 pull | Commitment already filed can be whitelisted/finalized/paid; keeper A20 pushes | Remind claimants; no acknowledgment prerequisite |
| Member offline | Manual A06/A12/A13/A17/A18/A19 | Silence finalization; permissionless sync | Show unpaid risk before Stage 1 close and pledge status before Stage 3 |
| Keeper absent | Timely materialization only | Stored state unchanged; effective preview computed; any later call catches up | S17 shows stale materialization and “Process due transitions” |
| RPC/indexer unavailable | Fresh reads/submission | Cached read-only draft clearly marked stale | Block signing; never present cache as current chain truth |
| Community evidence URL/provider unavailable | A11 review if packet unavailable; local export may restore it | Existing chain commitments, payments, time | Show integrity/availability error; do not substitute evidence |
| Token transfer failure | A13/A16/A19/A20 and dependent sync | Reads, non-asset actions | Atomic revert message; retry guidance; no partial state |

## 11. Accessibility, security, and responsive requirements

- Conform to WCAG 2.2 AA: semantic headings/landmarks, labeled inputs, programmatic error summary, visible focus, keyboard-only operation, 44×44 CSS-pixel targets, text contrast ≥4.5:1, non-text contrast ≥3:1.
- Never communicate state by color alone. Render `DEFAULT / CLAIM_HALT`, icons plus text, and timestamp text. Defect uses a persistent irreversible-action warning, not red alone.
- Money fields accept exact integer minor units and localized display; screen readers announce token, six-decimal value, raw units, and whether value is wallet, credit, queued, or entitlement.
- Deadline components expose local time, timezone, UTC, and duration; avoid live countdowns that constantly interrupt screen readers. Provide a static “time remaining” summary and optional announcement at meaningful thresholds.
- Transaction status uses `aria-live="polite"` for progress and `assertive` for failure/critical deadlines; success includes receipt link and postcondition.
- Modals trap focus, return focus to invoking control, and support Escape only before signing/submission. Irreversible confirmation requires explicit typed phrase for A13/A18/A31 where applicable.
- Desktop-first, usable at tablet width; no native mobile or phone-specific layout. Support 200% zoom and tablet-width reflow. Keep tables sortable and allow horizontal scrolling within ledger containers while critical actions remain reachable.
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
March incident · frozen claimIds[] [7, 8] · CR 2,200.000000 TOK
Claimants across set: member 5, member 9 · 1,100.000000 each
Evidence hashes: 0x71…9a v2 · 0x82…4c v1
Your member/period status: NO_RESPONSE · silence finalizes all listed claims at close
[Finalize period claims]  [Defect from period claims and permanently exit]
One outcome applies to every listed claim; no mixed finalize/defect.
Defect returns all your funds now; savings allocation occurs only at close.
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
| A05 | S04 “Accept/reject assignment”; links to A08 after admission | Member | R03/R05/R09 | `AssignmentAccepted`/`AssignmentRejected`; A08 remains standalone |
| A06 | S05 “Pay premium”; browser reminder/prefill on/off | Member via injected browser wallet | R02/R03/R04/R08/R10 | `PremiumPaid`/`PaymentRejected`; S05/S13 |
| A08 | S03/S04 “Record joining pledge” | Admitted member | R01/R02/R03/R09 | `JoiningPledgeRecorded(memberId,pledgeHash,admissionId)`; R03 postcondition |
| A10 | S08 “Commit filing” | Claimant | R02/R03/R06/U11 | `ClaimFiled` (new commitment or revised version); Stage 2A/2B filing, days 1–15 whitelist notice |
| A11 | S09 “Whitelist claim” | Secretary | R02/R03/R06/R09/U11 | `ClaimWhitelisted`; S10 |
| A12 | S10 “Finalize period claims” | Member | R02/R03/R06 | One member/period outcome; `ClaimFinalized(explicit=true)` for every frozen `claimIds[]` entry |
| A13 | S10 “Defect from period claims and exit” | Member, including affected paid-invalid | R01/R02/R03/R04/R05/R06/R07/R08/R09/R10 | One member/period defection across frozen `claimIds[]`; `MemberDefected`; transfer receipt; `SecretarySucceeded` if succession |
| A14 | S17 “Process Stage 1 close” | Anyone | R01/R02/R03/R04/R05/R07 | `PremiumWindowClosed` |
| A15 | S17 “Process Stage 3 close” | Anyone | R01/R02/R03/R04/R05/R06/R07/R08 | `Stage3Closed`; child events |
| A16 | S12 “Inject exact residual” | Secretary | R01/R02/R04/R07/R09/R10 | `SecretaryInjected`; R07 cure and canonical payout/time events if applicable |
| A17 | S14 “Declare graceful exit” (available during freeze/halt) | Member | R01/R02/R03/R04/R05/R06/R07/R08 | `GracefulExitDeclared`; funds only after final debits; later graceful-effective or quit classification at size check |
| A18 | S14 “Quit”; S03 Advocate “Remove member” (available during freeze/halt) | Member/Advocate | R01/R02/R03/R04/R05/R06/R07/R08/R09 | `MemberQuit` or distinct `MemberRemoved`; funds only after final debits; R03/R08 postconditions |
| A19 | S13 “Withdraw refund” | Credit owner | R02/R03/R08/R10 | `RefundWithdrawn`; token receipt |
| A20 | S07/S18 “Pay funded claim” | Anyone | R02/R04/R06/R07/R10 | `ClaimPaid` per claimant; R04/R06 settlement |
| A21 | S15 “Schedule CR change” | Secretary | R01/R02/R06/R09/U12 | `CRChangeScheduled` |
| A23 | S16 “Set secretary successors” | Secretary | R01/R03/R09/U13 | `SecretarySuccessorsSet` |
| A24 | S16 “Request handover” | Secretary | R01/R02/R03/R09/U13 | `SecretaryHandoverRequested`; then A25 `SecretaryRoleAccepted` or timeout `HandoverExpired` + `SecretarySucceeded` |
| A25 | S16 “Accept secretary role” | Named nominee only | R01/R02/R03/R09/U13 | `SecretaryRoleAccepted` |
| A26 | S16 “Emergency handoff” | Two distinct listed successors | R02/R03/R09/U13 | `EmergencySecretaryHandoffNominated` then `EmergencySecretaryHandoffCompleted`; mismatch promotes top-ranked |
| A27 | S16 “Replace member key” | Old + new keys | R01/R03/R09 | `MemberKeyReplaced` |
| A28 | S16 “Set Advocate” | Secretary | R01/R03/R09 | `AdvocateChanged`; shared address allowed at any size |
| A29 | S04/S16 “Set subgroup leader” | Outgoing leader, or secretary after 7 inactive days | R01/R03/R05/R09 | `SubgroupLeaderChanged` |
| A30 | S01/S17 “Sync time” | Anyone | R01–R10 | `TimeSynchronized`; canonical child events |
| A31 | S17/S18 “Materialize termination” | Anyone | R01/R02/R04/R05/R06/R07/R08 | `CommunityTerminated`; S18 |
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
| `whitelistClaim(uint256)` | Supported concept | A11 adds evidence/review/write-up hashes and covered-member eligibility, not authorization snapshots. |
| `defectFromCommunity()` | Superseded details | A13 immediate all-own-funds credit+push, no savings cascade; settled D-01 comparator; close-time allocation. |
| `payPremium(bool)` | Superseded accounting | A06 exact quote/underpay refund/overpay refund/fixed savings target; browser assistance prefills A06; the member signs and sends it. |
| `updateCoverageAmount(uint256)` | Superseded timing | A21 day-16–Stage-1 schedule with claim/no-claim effect; no cancellation action. |
| `defineSecretarySuccessorList(address[])` | Supported concept | A23. |
| `handoverSecretaryRoleToSuccessor(address)` | Supported concept | A24. |
| `acceptSecretaryRole()` | Supported concept | A25 permits only the named nominee before the 24-hour deadline; timeout promotes the top-ranked successor. |
| `emergencySecretaryHandoff(address)` | Adapted | A26 requires two listed successors, days 16–26, once/period, 24h between signatures; mismatch promotes top-ranked. |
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

### 15.1 Settled decisions (display only)

| ID | Status | Affected interactions | Settled rule |
|---|---|---|---|
| D-01 | **SETTLED** | A01, A13, A14, A15, A30, A31, A32 | Numerator: unique members defecting against claims in the period, once each across claims. Denominator: members covered for the claim's funding period at premium-window close, including later defectors. Fracture at `>=12%`; finalizers never count. |
| D-02 | **SETTLED** | A01, A11, A12, A13, A15, A20, A31 | One period CR is split among all frozen whitelisted claimants (`SPLIT_PERIOD_CR`), floor equal awards with residue to lowest claimant IDs; no full CR per claim. Stage 3 uses each member/period's frozen `claimIds[]` for one outcome across all claims. |
| D-03 | **SETTLED** | A01, A14, A15, A31 | At least three valid 4–7-member subgroups (minimum 12 members) at start and continuously; fewer at Stage 1 close terminates immediately. |

D-01/D-02/D-03 are never “open”, warning badges, configuration flags or fail-closed choices. They have no configuration inputs. The UI displays the settled rules and computed outcomes.

### 15.2 Delegated implementation choices fixed by this document

| ID | Choice | Rationale/constraint |
|---|---|---|
| IC-ROLE-01 | Advocate creates subgroup shells with an active `leaderMemberId`, including during fracture for existing members | Consistent with Advocate membership administration; A29 changes leaders; never overrides receiving leader A04. |
| IC-ROLE-02 | Emergency handoff uses two distinct listed successors | GP-20/C-18 controls days 16–26, once/period, 24h and mismatch outcome; no asset authority added. |
| IC-ROLE-03 | Advocate forced removal uses evidence hash and quit financial rules | Preserves Advocate-only removal; effect is next premium period under GP-13. |
| IC-ROLE-04 | At least 2 ranked successors at any size; more allowed | GP-20/C-16. Six above 35 is app guidance only (Settled RD-3). |
| IC-ROLE-05 | Ordinary handover names one listed nominee; only that nominee accepts before 24h; timeout promotes top-ranked | GP-20/C-17; one-sided hand-off is structural. |
| IC-ROLE-06 | Emergency handoff requires no live ordinary handover; two listed successors within 24 elapsed hours | GP-20/C-18; days 16–26 and once/period; mismatches promote top-ranked. |
| IC-ROLE-07 | Secretary appoints a nonzero active-member Advocate; current Advocate co-signature is not required | Preserves Advocate-only membership authority and missing-Advocate recovery; sharing allowed at any size. |
| IC-ROLE-08 | Member key rotation requires old- and new-key signatures and invalidates pending old-key transaction authorizations | Preserves member control; local browser reminder does not transfer and joining pledge remains with member ID. |
| IC-TIME-01 | Stage windows use local calendar dates; cure timers use elapsed seconds | Shows DST duration honestly without changing GP deadlines. |

### 15.3 Settled readings and edge cases

The owner Reply settles E-1–E-4 and RD-1–RD-4 as written. The UI applies them without provisional badges. E-3 follows E-1.

| ID | Status | UI treatment |
|---|---|---|
| RD-1 | **SETTLED** | Secretary injection uncapped; show all-time and per-period secretary share of injected funding. Injection cannot validate subgroups or pay non-whitelisted claims. |
| RD-2 | **SETTLED** | Show the reorg request deadline (15th) wherever regrouping or graceful exit is possible. |
| RD-3 | **SETTLED** | Recommend six or more successors above 35 members; never block with fewer than six. |
| RD-4 | **SETTLED** | One-sided handoff, mismatch top-ranked fallback, days 16–26/once-period, and replaced-secretary placement in the vacated succession position apply. |
| E-1 | **SETTLED** | Premium expiry waits for an open claim's full 72 hours before termination settlement. |
| E-2 | **SETTLED** | Paid-invalid held premium releases without N−3 fracture queue. |
| E-3 | **SETTLED** | Repeat under-three-subgroup check at Stage 3 close; following E-1, structural termination does not shorten an open claim halt and settlement waits for its resolution. |
| E-4 | **SETTLED** | Newcomer savings-only amount is `ceil(11*originalPremium/10)`. |

### 15.4 Explicitly excluded

- Federation and cross-community transfers.
- Secretary manual collapse and cancellation of manual collapse.
- Emergency Defense Fund, `beginEmergency`, `emergencyWithdraw`, `endEmergency`.
- Fewer than three valid subgroups at Stage 1 close without termination (this is a mandatory trigger, not an exclusion).
- 50% membership-loss termination.
- Stored autopay mandates, auto-finalize revocation/abstention, PTD 24-hour cure, and secretary CR cancellation.
- Contract-level claim voting or vote verification.
- Secretary-added extra day / fixed 30-day period.
- Partial claim payout or deficit tolerance.
- Normal refund push; normal refunds are A19 pulls.
- Native asset payments and arbitrary token support.

## 16. Implementation acceptance criteria

The UI implementation is acceptable only when all of the following are demonstrated:

1. Every active A01–A32 ID in §13 has a reachable screen/control or documented permissionless path; retired A07/A09/A22 have none. No enabled control bypasses contract money/deadline/structure checks.
2. Every money preview reconciles to §5 buckets, including stranded `X`, and uses six-decimal integer minor units; no float arithmetic reaches calldata.
3. Approval and TandaPay transactions are separate and independently recoverable.
4. Required funding divisions round up; underpayment is fully refunded/unpaid, overpayment credits excess, and rounding never creates a shortfall.
5. First/second initialization payments and no-first-period coverage render correctly; savings-only `ceil(11*originalPremium/10)` is marked Settled E-4.
6. A13 includes affected paid-invalid members, immediately transfers all and only the defector's own funds, debits no savings, allocates no shortfall, invalidates no subgroup mid-period, and reverts atomically on transfer failure.
7. Exactly two shortfall checks exist: Stage 1 close for next escrow only; Stage 3 close for both, claim first. Both Stage 3 emergency clocks start at close: claim 72h, premium 24h. No PTD timer exists.
8. Stage 2A close freezes each covered member/period's `claimIds[]`. A12/A13 accept only that exact list and record one atomic outcome across all its claims; Stage 3 close finalizes every covered nondefector across the frozen set, with no abstain, authorization snapshot, revocation or late-consent path.
9. A02 and A04/A05 regrouping are allowed during fracture for existing members only, always future-period effective; new admission remains blocked.
10. A14/A31 terminate immediately when fewer than three valid subgroups remain at Stage 1 close; no injection can prevent it. Settled E-3 repeats the check at Stage 3 close.
11. A15 allocation respects coverage: paid-invalid/uncovered members never fund next month; claim allocation is old subgroup first, then all covered members.
12. A20 computes floor equal claimant awards plus lowest-ID residue and reverts all payments if any transfer fails.
13. A14/A15/A30/A31/A32 are idempotent and share one chronological catch-up engine; events occur only on confirmed materialization.
14. Base and overlay are distinct; independent claim/premium deadlines and Settled E-1 are visible.
15. D-01/D-02/D-03 render as settled displays, never warnings, configuration flags or fail-closed choices.
16. Refund queue uses period `N-3`, survives recovery resets, and flushes on exit/recovery without duplication. Settled E-2 releases paid-invalid held premiums without queue.
17. Graceful exit uses the current period as final covered period, charges no next premium, retains final claim rights, and classifies graceful vs quit by subgroup size at next premium close after reorgs. A17/A18 declarations remain available during PREMIUM_FREEZE/CLAIM_HALT; defection remains Stage 3-only. No unconditional 15-day rule.
18. Quits/removals hold savings and queued refunds until final debits, including during freeze/halt; Advocate removal takes effect next premium period. Defectors alone receive immediate funds.
19. A21 is day 16–Stage 1 in DEFAULT; no-claim effect is upcoming Stage 1, claim effect next month-end (at least 18 days); only fracture at effect stops it. No cancellation control exists.
20. A24/A25 implement one-sided handoff after 24h to the top-ranked successor. A26 uses two listed successors, days 16–26, once/period, 24h between signatures; mismatch promotes top-ranked.
21. At least two successors are required at any size; six above 35 is app guidance. Secretary/Advocate sharing is allowed at any size.
22. Any secretary exit triggers automatic top-ranked succession in the same transaction, including during overlays.
23. Browser payment assistance is a local reminder/prefill setting; only the member's injected-wallet signature sends A06. No signature means nonpayment; no automatic execution, mandate event or keeper pull exists.
24. The 36-day limit, voting, graceful-exit honoring and successor eligibility are app norms; manual bypass is visible, not falsely described as contract-blocked. Secretary self-claim and stale-claim warnings render without blocking A11.
25. Termination has exactly the two GP-21 triggers, preserves finalized claimant entitlement, excludes `X`, and leaves stray tokens stranded forever.
26. Direct token transfers/native transfers/fallback calls have the documented rejected/stranded outcome.
27. Canonical `R01`–`R10` are used directly; `U11`–`U14` are visibly UI-only. A02 requires an active `leaderMemberId`.
28. Dropped, replaced, reverted, disconnected, restarted, stale and multi-device cases follow §3 without duplicate protocol effects.
29. Missing-role behavior matches §10.3 and never invents secretary/Advocate override authority.
30. Notifications are convenience-only and contain no sensitive evidence.
31. Keyboard, screen-reader, zoom, contrast, timezone and money announcements pass §11 checks.
32. DST, February, leap year, month-end and exact `[start,end)` boundaries match contract UTC snapshots.
33. Every E/RD treatment is rendered as settled; E-3 follows E-1, and no retired action/event appears in an active index or availability row.

**Validation performed for this document:** structural checks cover 29 active flow headings, 29 availability rows and 29 mapping-index rows in canonical ID order (A07/A09/A22 intentionally absent), all Markdown table widths, read-label validity (`R01`–`R10`, `U11`–`U14`), and event names in §13. Targeted scans check removal of active retired actions/events, PTD timers, open/fail-closed decision wording, 12–24 role-sharing fences, 15-day CR/exit rules, authorization snapshots and no-fallback handovers. Manual GP/C-25 cross-checks cover authority, C-01–C-25 mapping, two close checks, claim-first cure, all-covered silence finalization, own-funds-only defection, fracture regrouping, next-period structural effect, succession, termination, stranded tokens and settled E-1–E-4/RD-1–RD-4. No application, contract or test suite was built or executed for this UI specification.

## 17. UI coverage checklist

### 17.1 Canonical interactions

- [x] **A01 initialize** — S02 complete founding snapshot, settled D-01/D-02/D-03 displays, at least three valid subgroups, at least two successors, any-size role sharing, `CommunityInitialized`.
- [x] **A02 createSubgroup** — S04 Advocate control, active leader, allowed in fracture for existing members, future-period regroup effect, `SubgroupCreated`.
- [x] **A03 invite/admit** — S03 Advocate invitation, A04/A05 sequence, replay/expiry handling; no new admission during fracture.
- [x] **A04 leader approve assignment** — receiving-leader authority, future-period effect, size/coverage preview, canonical approval event.
- [x] **A05 member accept/reject** — member response, future-period effect, links to standalone A08 after admission; A08 is not an admission precondition, no automatic current coverage.
- [x] **A06 payPremium** — S05 exact quote, same-member credit first, separate approval, under/overpay credits, app-only browser reminder/prefill, offline failure unpaid.
- [x] **A08 joining pledge** — active standalone S03/S04 flow after admission, reachable control and R03 pledge postcondition, no expiry/revocation/snapshot, silence finalizes all covered nondefectors.
- [x] **A10 fileClaimCommitment** — S08 evidence filing in Stage 2A or 2B, hashes/versions, coverage checks; whitelist remains days 1–15 and 36-day limit is an app warning only.
- [x] **A11 whitelistClaim** — secretary-only days 1–15, covered eligibility, no consent snapshot, self-claim/stale warnings, no contract voting.
- [x] **A12 finalizeClaim** — S10 explicit Stage 3 finalize, one member/period outcome across frozen `claimIds[]`, irreversible preview, no post-close path.
- [x] **A13 defect** — Stage 3 only, same frozen `claimIds[]` including affected paid-invalid, one outcome, exact all-own-funds same-tx push, no savings debit/cascade/PTD timer, close-time allocation, automatic secretary succession.
- [x] **A14 closePremiumWindow** — first shortfall check (next escrow only), 24h residual freeze, under-three-subgroup immediate termination.
- [x] **A15 closeStage3** — all-covered silence finalization, second check (both escrows, claim first), claim 72h/premium 24h from close, E-1/E-2/E-3 settled.
- [x] **A16 injectShortfall** — secretary-only exact residual in 24h/72h windows, claim first, no prefunding, RD-1 settled.
- [x] **A17 declareGracefulExit** — declaration allowed during freeze/halt, current period final, no next premium, final claim right, size judged at next close after reorgs, funds after final debits, no unconditional 15-day notice, RD-2 settled.
- [x] **A18 quit** — declaration allowed during freeze/halt, member quit/Advocate next-period removal, final-debt hold, queue release after debits, recovery reset, automatic succession; defection remains Stage 3-only.
- [x] **A19 withdrawRefund** — per-credit pull, availability/overlay checks, transfer failure/replay.
- [x] **A20 claimPayout** — full-CR equal split, lowest-ID residue, all-claimant atomic payout.
- [x] **A21 scheduleCRChange** — day 16–Stage 1 DEFAULT only, upcoming Stage 1 if no claim/next month-end if claim (≥18 days), no cancellation.
- [x] **A23 setSecretarySuccessors** — at least two at any size, more allowed, six-above-35 app guidance only.
- [x] **A24 requestSecretaryHandover** — one listed nominee, 24h, one-sided timeout promotes top-ranked.
- [x] **A25 acceptSecretaryRole** — named nominee before deadline; no fallback acceptance authority.
- [x] **A26 emergencySecretaryHandoff** — two listed successors, days 16–26, once/period, 24h between signatures, mismatch top-ranked.
- [x] **A27 replaceMemberKey** — old/new signatures, funds/status/pledge preserved, pending old-key authorizations invalidated.
- [x] **A28 setAdvocate** — secretary appointment, any-size secretary/Advocate sharing.
- [x] **A29 setSubgroupLeader** — outgoing leader or secretary after seven inactive days, never Advocate.
- [x] **A30 syncTime** — permissionless chronological catch-up, no automatic premium pulls, events-on-materialization.
- [x] **A31 terminate** — exactly two triggers, final claimant entitlement preserved, stranded `X` excluded, no manual collapse.
- [x] **A32 recoverFracture** — three stable periods with no defections/quits, unpaid-invalid resets, queue flush, no refund-age reset.

### 17.2 Cross-cutting UI requirements

- [x] GP → OD → DL/C authority and C-01–C-25 companion mapping are explicit; every rule traces to GP/owner decision or a labelled delegated implementation choice.
- [x] Base/overlay, calendar/DST, two close checks, claim-first cure, exact catch-up order, and GP-16 enforcement layering are defined.
- [x] Canonical reads, exact money, rounding up, stranded `X`, separate approvals, credit-versus-transfer language and conservation are defined.
- [x] Off-chain evidence, self-claim/stale warnings, non-voting evaluation and notification acknowledgment semantics are defined.
- [x] Missing browser payment confirmation, silence finalization, missing roles/services, keeper absence and blocked/expired behavior are defined.
- [x] Accessibility, responsive layout, security, localization/timezone and sensitive-data requirements are defined.
- [x] [GP], [DL], [C], [OD], [A1]–[A5], [D1]–[D3], [S1] and exact [S9] functions are cited and dispositioned.
- [x] D-01/D-02/D-03 are settled displays; E-1–E-4 and RD-1–RD-4 are settled.
- [x] A07/A09/A22 and retired events have no active flow, call, control, availability row or mapping row.
- [x] Federation, manual collapse, emergency defense, 50% loss termination and retired mechanisms have no implementation path.
- [x] Companion specification, matrix, traces, decisions, architecture, and instructions are linked.


### 17.3 Retired mapping validation

- [x] **A07 / F-A07 retired** — no heading, call, availability/mapping row, S06 control, mandate, event, keeper pull or offline execution path. Replacement: S05 local browser reminder setting plus own-device A06.
- [x] **A09 / F-A09 retired** — no revoke/abstain/authorization epoch/late-consent path. Replacement explanation: irrevocable A08 joining pledge and silence finalization.
- [x] **A22 / F-A22 retired** — no cancel call, control, availability/mapping row or `CANCELLED_BY_SECRETARY` outcome. Replacement: A21 timing plus fracture-only stop at effect.
- [x] Retired events are absent from active indexes; `CRChangeCancelled` is fracture-only.


## December 7 gas-bounded UI delta

1. **Maintenance preflight.** Read `pendingSteps()` and `maintenanceProgress()`. If work is due, show the canonical next `advance(uint256)` transaction, native-gas payer and bounded pending estimate. Do not silently execute it as part of a member action.
2. **Separate authorization and rebuild.** Wait for the maintenance receipt, refresh snapshot/member nonce/token allowance/quote, invalidate stale previews, then rebuild the member transaction. The Viem adapter selects one canonical ABI signature and encodes a one-function ABI before sending.
3. **Premium review.** Display base, savings top-up, required gross/maxAmount guard, automatic AVAILABLE credit, external token pull and native fee separately. Approval/balance checks use external pull only. Zero external pull still requires the member's protocol signature.
4. **Private claim review.** Keep original and every amendment as separate encrypted local records. Explicitly select/review a retained version and private random salt. Whitelist freezes the resulting bundle commitment. Export/import encrypted packets for authorized handoff; document that localStorage is not available on another device and no hosted service is assumed.
5. **Verified retrieval.** For a frozen final bundle, decrypt bytes and canonical manifest, recompute the domain-bound bundle commitment and compare only with the trusted on-chain frozen hash. Local expected hashes are not authoritative. Original/intermediate versions remain downloadable under existing permissions when bytes exist.
6. **Claim awards.** Show only the connected member's remaining claimant award. Only that member can submit `claimPayout`; a different wallet is rejected. Unclaimed awards do not expire.

