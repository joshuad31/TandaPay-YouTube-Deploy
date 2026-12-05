# TandaPay Complete Specification

**Canonical contract, accounting, time, outbound-movement, and interaction specification**  
**Date:** December 3, 2026  
**Status:** documentation-complete for covered behavior; **not owner-final** for D-01, D-02, and D-03. No implementation, deployment, build, or test execution is claimed.  
**Scope:** one TandaPay community contract and supporting UI. Federation is excluded.  
**Preserved predecessor:** [TANDAPAY-SPECIFICATION-BASELINE-R1.md](TANDAPAY-SPECIFICATION-BASELINE-R1.md), unchanged and historical rather than governing.

## 0. Authority, notation, and sources

Authority is `[OD]` plus the subsequent pay-then-defect correction `[PTD]`, then `[A1]`–`[A5]`, `[S1]`, `[D1]`–`[D3]`, and archived `[S9]`. `[P03]` consolidates owner architecture. `[DEC]` supplies delegated choices, not owner authority. `[INS]` defines this documentation contract. This file is canonical among companions; `[OD]`/`[PTD]` control over this file.

* **MUST/MUST NOT** is required. **IC-xx** is a delegated implementation choice, normative for this profile but not an owner quotation. **D-01/D-02/D-03** remains an owner decision and affected outcomes are conditional.
* Amounts are `uint256` integer minor units of the configured conventional ERC-20. Six decimals are the conventional deployment/display profile; formatting never performs arithmetic.
* Windows are half-open `[start,end)` in the configured IANA zone. A call at `end` is late. Cure timers use elapsed seconds.
* Credit is a liability, not delivered funds. Reserve is a reclassification to claim liability, not a payout.
* Signatures below are the proposed canonical interface; equivalent ABI encoding is allowed only if all bound values and behavior are preserved.

### 0.1 Source registry

| Label | Exact identity and locators |
|---|---|
| `[OD]` | `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`, Dec 2–3, 2026. Register 18–37; baseline 45–62; §1 timing 66–108; §2 savings 112–149; §3 shortfall 153–201; §4 injection 205–237; §5 refunds 241–280; §6 fracture 284–324; §7 termination 328–371; §8 authorization 375–416; §9 CR 420–454; §10 exit 458–503; §11 terms 507–549; contradictions 565–599; settled 602–638; unresolved 642–670. |
| `[PTD]` | `../HANDOFF.md`, §6 lines 113–183; §7 pay-then-defect 185–198; pitfalls 276–289. |
| `[P03]` | `docs/TP-P0.3-ARCHITECTURE.md`, owner-decision revision, §§3–18. |
| `[INS]` | `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md`, §§1–10. |
| `[A1]` | `Claim_validation_section_only.docx`, extract `/tmp/charters-new-extracted/Claim validation section only.docx.md`, Mar 9, 2025: windows 114–124, notes 126–138, transitions 140–150. |
| `[A2]` | `simplified_claim_filing_process.docx`, Apr 2025: stages 3–20, filing 30–80, validation 84–142, vibe-check 166–182. |
| `[A3]` | `Module_1_Roles_and_Responsiblities.docx`: secretary 3–62, Advocate 64–122, leader 178–236, checklist 411–447. |
| `[A4]` | `New_definitions_short.docx`, extract: awards 9–21, consensus 29–37, zero reserve 66–103. |
| `[A5]` | `TandaPay_Technical_Description.docx`, extract: “TandaPay vs. Tribunal” 105–137. |
| `[D1]` | `first_five_diagrams.png`, transcription `/tmp/lucid-text-extract.txt` page `0_0`: shortfall 65–67, correction 91, exits 103–137, injection 140–170, payments 172–185. |
| `[D2]` | `payments_interpretation.png`, same transcription page `kO.iM5SdBa89`: refunds 191–227, recovery 221, auto-finalize/defect 227. |
| `[D3]` | `community_dynamics.png`, same transcription page `_c9iPeadhqxK` from line 230; arithmetic cited via `[OD]` §3 and `[P03]` §16. |
| `[S1]` | *Official TandaPay Smart Contract Specification*, May 31, 2024, quoted through `[OD]`; not independently re-read. |
| `[S9]` | Archived `GitHub References/tandapay-contract/src/TandaPay.sol`, `secretary.sol`, `tandaPayFactory.sol`, ZIP Jul 30, 2025; implementation evidence only. |
| `[DEC]` | `docs/TANDAPAY-DECISIONS-AND-COVERAGE.md`: IC-01–IC-13, D-01–D-03, O-01–O-40. |
| `[TX]` | `docs/TANDAPAY-TRANSACTION-MATRIX.md`: inbound/outbound/read/event/time inventory. |
| `[UI]` | `docs/TANDAPAY-UI-TRANSACTION-FLOWS.md`: screens, runtime, notifications, failure/resume. |
| `[TR]` | `docs/TANDAPAY-WORKED-TRANSACTION-TRACES.md`: T01–T17. |

Companions: [transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md) · [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md) · [worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md) · [decisions/coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md) · [architecture](TP-P0.3-ARCHITECTURE.md) · [preserved baseline](TANDAPAY-SPECIFICATION-BASELINE-R1.md) · [instructions](TANDAPAY-SPECIFICATION-INSTRUCTIONS.md).

## 1. Shared executable rules

### 1.1 Security and replay (SEC-01–SEC-08)

**SEC-01 One instance.** One contract is one community. No federation, cross-community transfer, migration, upgrade, or shared escrow. A factory has no post-deployment authority.

**SEC-02 Actor/caller.** Direct actions require `msg.sender` to be the registered actor. Delegation is limited to A04 attached leader approval, A06 under A07, A12/A15 under A08, and A27 attached old-key authorization. A relayer cannot change actor, target, period, amount, claimants, or beneficiary. Anyone may execute A14/A15/A20/A30/A31/A32; sponsorship grants no other authority.

**SEC-03 Domain.** EIP-712 domain: `name="TandaPay"`, `version="1"`, `chainId`, `verifyingContract`. Typed data binds community, action, actor/role, period/claim/change/subgroup, nonce, deadline, and all material hashes/amounts. Direct calldata binds the same values. No cross-chain/community replay.

**SEC-04 Nonces.** Actor nonces are increasing `uint256`; zero is invalid. Success consumes atomically. Different payload with consumed nonce reverts `STALE_NONCE`; exact successful replay returns the stored receipt without effects. Permissionless materializers are idempotent by trigger/period, not caller nonce.

**SEC-05 Expiry.** Authorization deadline is inclusive (`block.timestamp <= deadline`); action windows remain half-open. A08 must remain valid and unrevoked at Stage 3 close to auto-finalize; an A09 revocation effective before close defeats even a frozen A11 snapshot. A07 expiry cannot exceed target Stage 1 end. Consumed authorization cannot be revoked, and revocation never reverses an already-effective A12/A13/A15 outcome.

**SEC-06 Assets.** Only the immutable configured conventional ERC-20 is accepted. Native, permits, swaps, arbitrary rescue, ERC-777 hooks, rebasing and fee-on-transfer tokens are unsupported. X02/X07 require exact contract before/after balance delta; X03–X05 require exact recipient delta. False return, revert, or short delta reverts the whole A call. Effects precede calls; a reentrancy lock is held.

**SEC-07 Approval.** AP01 is a separate token transaction and changes no TandaPay state. Exact approval equals displayed payment/injection; standing autopay approval may equal displayed cap. TandaPay never exceeds validated A06/A16 amount. Failed payment does not undo approval.

**SEC-08 Conflicts.** Store `(actionHash,actor,nonce,transactionHash,eventIds,result)`. First successful conflict wins: A13 beats later A12/auto-finalize; A12 beats A13; A09 effective before Stage 3 close beats auto-finalization for that incident period, including from a frozen A11 snapshot; A22 cannot undo effective CR. UI reconciles before resubmission.

### 1.2 Token and accounting (TOK-01; ACC-01–ACC-09)

**TOK-01.** Token MUST have code, nonzero address, `decimals()==6`, and conventional non-rebasing/non-fee behavior. Native or any nonconfigured token reverts `BAD_TOKEN`. Six decimals are a deployment convention, not an ERC-20 universal.

Let `B` be actual configured-token balance; `U` unallocated escrows; `S` individual savings liabilities; `Q` all refund liabilities (HELD/QUEUED/AVAILABLE); `L` reserved unpaid claims; `F` cumulative external configured-token inflows; `O` cumulative external outflows. The corrected conservation equations are exactly:

```text
B = U + S + Q + L
F = O + B
```

Beneficial ownership is exact: savings belong to their individual member; refund liabilities belong to their named member; reserved claim liabilities belong to the named claimant(s); unallocated escrow amounts belong to the recorded period contributors subject to the period claim/refund settlement rules, not to the secretary or caller. Secretary injections are non-refundable gifts to the named obligation. Secretary injections increase `F` and the receiving escrow; they are not a separate RHS asset or a debt. Queued refunds are only in `Q`, never also `U`. Reserve: `U-=x;L+=x`. Payout: `L-=x;B-=x;O+=x`. Savings cure: `S-=x;U+=x`. Withdrawal: `Q-=x;B-=x;O+=x`.

**ACC-01** Integer checked arithmetic only; floor division unless stated; no negative balance or conservation violation.

**ACC-02** `membershipAtCRSet>0`; `originalPremium=floor(CR/membershipAtCRSet)`, `savingsTarget=floor(6*originalPremium/5)`, `firstInitPayment=floor(11*originalPremium/10)`. Departures do not raise target. CR effectiveness recomputes target for future periods only and MUST NOT set or retain a zero denominator.

**ACC-03** `validN` is actual VALID count at A14. Stage 1 quotes use the projected eligible roster and A14 rebases authoritatively. `basePremium=floor(lockedCR/validN)`; `required=basePremium+max(0,savingsTarget-savingsBefore)`. Aggregate floor residue is a real shortfall.

**ACC-04** Underpay pulls full amount into AVAILABLE refund liability, leaves unpaid/no coverage. Exact/excess posts base to immutable target escrow and replenishment to savings; excess becomes AVAILABLE refund, never queued merely for fracture. Same-member wallet credit may fund a liability; external remainder equals amount minus applied credit.

**ACC-05** Water-fill `R` over positive eligible balances sorted by member ID: with `n`, propose `floor(R/n)+1` to lowest `R mod n` IDs and floor to others, capped at balance; remove drained members and repeat. Final residual belongs to secretary (IC-02).

**ACC-06** Defector: remaining old-subgroup savings first, including paid-invalid held savings for old-subgroup Stage 3 liability; then valid-community savings; then secretary. Unpaid/paid-invalid next-escrow burden: valid-community savings only, then secretary; paid-invalid excluded there but liable for old-subgroup defectors. Defectors are removed before allocation.

**ACC-07** Simultaneous shortfalls: premium escrow before LastMonth claim escrow; within escrow `DEFECTOR`, `UNPAID_INVALID`, `PAID_INVALID`, then shortfall ID. Savings consumed once (IC-05).

**ACC-08** No-claim settlement credits the entire unallocated pool equally to nondefector covered members, residue to lowest IDs. Termination no-claim pools return pro rata by recorded base contribution, residue to lowest ID; unused injection first offsets obligations and creates no secretary debt (IC-04/IC-09).

**ACC-09 Ledger entries.**

| Operation | Debit | Credit | External |
|---|---|---|---|
| A06 exact/excess | wallet remainder | escrow base; savings top-up; excess refund | X02 `B+=x,F+=x` |
| A06 underpay | wallet | full refund liability | X02 `B+=x,F+=x` |
| Savings cure | savings | named escrow | none |
| Refund creation/reserve | escrow | refund `Q` / claim `L` | none |
| A16 | secretary wallet | named escrow | X07 `B+=x,F+=x` |
| A19 | refund `Q` | recipient | X03 `B-=x,O+=x` |
| A20 | claim `L` | claimant | X04 `B-=x,O+=x` |
| A13 | member buckets | defector | X05 `B-=x,O+=x` |

### 1.3 Calendar, escrows, and membership (TIME-01–TIME-06; MEM-01–MEM-08)

**TIME-01.** `P(M)` is named for Stage 2 month M. Stage 1 is `[00:00 first of the last three local dates of prior month, 00:00 day 1 of M)`, Stage 2A `[day 1,day 16)`, Stage 2B `[day 16,next month day 1)`, Stage 3 `[next month day 1,day 4)`. Consecutive periods overlap six dates. Two active premium escrows exist. At month-end old Current becomes LastMonth, Next becomes Current, and a new Next record is created; immutable period IDs and obligations do not change.

**TIME-02.** `block.timestamp` is the only clock. Local midnights convert to Unix instants. The calendar engine handles 28/29/30/31 days, leap years, year boundaries and DST. Three local dates may span 71/72/73 elapsed hours. Cure periods use seconds. Device/indexer clocks are advisory.

**TIME-03.** Premium close starts 86,400-second freeze if CR remains short after allocation. Ordinary claim shortfall starts up to 259,200-second halt. Only a dual-escrow pay-then-defect starts an 86,400-second cure from that A13 unless an earlier active termination boundary applies. Both PTD escrows must cure. An ordinary one-escrow defect instead uses A15 claim-halt timing from Stage 3 close. Expiry/termination precedes same-instant unlock, payout, CR effect or recovery.

**TIME-04.** Normal no-claim refunds become AVAILABLE at local day 4 00:00. In fracture they are QUEUED until local day 1 00:00 three named months after source month (month N releases N-3). Queue age never resets. Every exit flushes that member's queue; recovery flushes all still-QUEUED credits; already AVAILABLE/PAID credits are unchanged.

**TIME-05.** Recovery requires three consecutive named periods completed with no quit/defection. Quit/defection sets stable count zero. Graceful exit and paid-invalid do not reset. Recovery occurs after the third period's Stage 3 settlement; no signature is required.

**TIME-06.** Automatic time is logical, not an unsigned contract transaction. Every mutating call runs `_syncThrough(block.timestamp)`; A30 runs it without another action. Without a transaction, stored state is stale and reads expose `pendingMaterialization`. Next call applies all due effects at original effective times. Same-instant order: (1) cure expiry/A31; (2) T-ME; (3) T-S1-close/A14; (4) T-S2A; (5) T-S2B; (6) T-S3-close/A15; (7) non-expiring freeze/halt/PTD end; (8) T-day4; (9) T-Nminus3; (10) T-CR-effective; (11) T-recovery/A32; (12) T-handover. Within a trigger sort period, shortfall, member, claim, refund IDs ascending; complete child effects before advancing time.

**MEM-01.** VALID means paid in Stage 1, assigned to a subgroup with 4–7 paid members at close, and covered for that immutable period. Membership status and coverage are separate. No individual coverage. Fewer than four paid members invalidates the subgroup and makes its paid members PAID_INVALID.

**MEM-02.** UNPAID_INVALID means no successful required payment. Outside fracture it has one-period grace and may return by next on-time payment unless receiving leader or Advocate refuses; a second consecutive miss removes as QUIT. In fracture the first miss is QUIT and resets recovery. Offline/uninstalled/insufficient funds/failed autopay are nonpayment.

**MEM-03.** PAID_INVALID means paid without subgroup coverage. Premium becomes HELD refund; savings stay liable for old-subgroup Stage 3 defector debits. Withdrawal unlocks only after contentious Stage 3 settlement and related defector debits. A new leader-approved assignment is required before next premium to seek coverage. Failure to regroup does not reset recovery.

**MEM-04.** DEFECTOR is permanent, requires signed A13 in Stage 3, receives all funds by same-transaction push, is removed before allocation, and counts once per incident period across all claims. A13 may follow Stage 1 payment; this is settled pay-then-defect.

**MEM-05.** GRACEFUL_EXIT requires member-signed notice at least 15 calendar days before the final period's Stage 1, a final premium already paid or still payable in that window, and subgroup remaining 4–7 after departure; payment and size are revalidated at effectiveness. Effective after final covered period's Stage 3. No shortfall/recovery reset. Final-period claim right and pledge to finalize/defect remain.

**MEM-06.** QUIT merges non-graceful departure and historical “leave”; resets recovery and returns non-claim funds. Advocate forced removal uses identical finances under A18's evidence-backed delegated variant.

**MEM-07.** Newcomer paying premium plus full target savings in Stage 1 gets provisional coverage, confirmed at A14 if subgroup valid. Alternatively savings-only first month is `floor(11*originalPremium/10)` (IC-01), no coverage that month, then exact premium plus remaining top-up. Founders' first initialization period is wholly savings-only.

**MEM-08.** A03 is INVITED, not final membership/coverage. A04 records receiving-leader approval; A05 acceptance completes admission/regrouping. Secretary/Advocate cannot override A04. New admission is forbidden in fracture; existing-member reorganization is allowed.

### 1.4 Claims and CR (CLM-01–CLM-07; CR-01–CR-04)

**CLM-01.** A10 commits incident period/timestamp, unique claimant IDs, evidence hash/version and filing hash. Bodies, redaction, write-up and vibe-check are off-chain. Claimant needs incident-period coverage, including eligible graceful departee. One active claim per claimant/incident period. Filing is not whitelisting/award.

**CLM-02.** Only secretary A11 whitelists in applicable Stage 2A. It freezes claimants, evidence, review/write-up/leader-review hashes and A08 snapshot. No contract voting, vote verification, popularity test or truth oracle. Secretary discretion not to whitelist is not itself a contract violation.

**CLM-03.** Provisional D-02 profile: one period CR is shared by all frozen whitelisted claims. A member's single base contribution is reserved once even when finalizing multiple claims. Unique claimants split one CR equally. At T-S2B sort claimant IDs ascending: `floor(CR/n)+1` to lowest `CR mod n`, floor to others; if CR<n, lowest CR IDs get one unit and later IDs zero. D-02 is still open: separate full CR per claim changes funding/shortfalls/termination. Activation requires explicit owner-approved `claimFundingRule=SPLIT_PERIOD_CR`; no silent default.

**CLM-04.** A12 finalizes all frozen claims and moves eligible LastMonth base contribution from U to L once; irreversible and closes A13. A08 auto-finalizes at Stage 3 close only if no explicit outcome exists and the authorization remains valid and unrevoked then. A09 effective before Stage 3 close revokes auto-finalization for that incident period even when its authorization was captured in the frozen A11 whitelist snapshot; it does not revoke membership or alter the frozen claim commitment. A revoked, expired, unauthorized, or otherwise abstaining member is not auto-finalized. On abstention and while the claim remains underfunded, that member's eligible contribution stays in U, not Q or L. If no claim exists, or only surplus remains after full claim reservation/caps, it is refundable under the ordinary/termination rules. In an underfunded claim escrow it remains U pending cure or IC-04 termination reservation and participates in the reservation basis as potential entitlement; it MUST NOT be refunded around the claimant. While underfunded, only A31 moves this potential entitlement into L; if later cure makes the claim fully funded, A15/A16 may reserve the needed U in L for payout without changing the member's ABSTAINED outcome.

**CLM-05.** Active-cycle claims pay only when full applicable CR is funded/reserved. No partial award/deficit tolerance. A20 pays all claimant awards atomically; any failed transfer reverts all debits/marks/events. Claimant signature is unnecessary; caller never receives funds.

**CLM-06.** A15 applies valid auto-finalizations, freezes outcomes, processes committed A13 effects, allocates shortfalls, reserves/pays full CR if funded, otherwise creates ordinary halt or PTD cure. No claim creates refunds under TIME-04.

**CLM-07.** Termination preserves finalized claim funds and potential entitlements: eligible LastMonth base released by A12/valid A08, savings cures reserved to the claim, and still-unallocated eligible base from revoked/expired/unauthorized abstainers. A15 leaves the latter in U while underfunded; A31 reserves it by IC-04, or A15/A16 reserves it if a cure achieves full funding, without retroactively marking the member finalized. Termination creates no new award or larger provisional award. A20 in TERMINATED pays only reserved entitlement (§5).

**CR-01.** Only secretary A21 signs, only DEFAULT/no overlay schedules. App vote may unlock UI but is never calldata.

**CR-02.** Effective time is first Stage 1 start at least `15*86400` seconds after signing. If no claim was whitelisted in signing month, immediately upcoming Stage 1 may be used sooner; a claim whitelisted before that effectiveness removes the exception.

**CR-03.** Fracture at effectiveness cancels pending change. A22 permits secretary cancellation before effect (IC-12), despite older “only fracture” wording. A30 applies before same-instant quotes. Effectiveness recomputes original/target for future periods only.

**CR-04.** A21/A22 forbidden in freeze/halt/terminated. Handover does not reset delay. Effective change cannot be cancelled/reapplied.

### 1.5 Roles (ROLE-01; IC-08)

Advocate admits/removes; receiving leader alone approves assignment; secretary alone whitelists, changes CR and injects. Assigning one person to both Advocate and secretary is permitted only while active community size is 12–24 inclusive; a proposed shared assignment reverts `ROLE_SHARING_FORBIDDEN` at 11 or fewer, or 25 or more, active members. A01 validates this against the complete founding roster and every later appointment/handover validates it against the active count after the proposed change. Missing roles create no substitute authority. IC-08 fixes succession: A23 ordered active-member successors (2 for 12–35 members, 6 above 35, at least 2 below 12; not a D-03 size rule). A24 nominee has 24 elapsed hours for A25; old secretary retains authority until acceptance/expiry. A26 needs two distinct valid members nominating the same listed successor within 24 hours and same named period; second matching nomination transfers role. A27 requires old-key EIP-712 rotation; new key may submit; old authorizations invalidate. A28 secretary appoints nonzero active-member Advocate. A29 outgoing leader appoints active subgroup member, secretary fallback after seven inactive days; it never supplies A04 approval. No role action in freeze/halt/terminated; none resets cure/recovery.

### 1.6 Stable errors and outcomes (ERR-01)

| Error | Result and recovery |
|---|---|
| `NOT_INITIALIZED`, `ALREADY_INITIALIZED` | Revert; run/read A01 |
| `WRONG_ROLE`, `ROLE_SHARING_FORBIDDEN` | Revert; use role key or choose distinct role holders/allowed community size |
| `BAD_DOMAIN`, `INVALID_SIGNATURE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION` | Revert; rebuild/reconcile authorization |
| `BAD_ADDRESS`, `BAD_AMOUNT`, `BAD_TOKEN` | Revert; correct input/token |
| `WINDOW_CLOSED`, `WINDOW_NOT_OPEN`, `STATE_FORBIDDEN` | Revert; read state/deadline |
| `HALTED`, `FROZEN`, `TERMINATED` | Revert; wait/cure or terminal settlement |
| `NOT_MEMBER`, `INVALID_SUBGROUP_SIZE`, `LEADER_APPROVAL_REQUIRED` | Revert; invite/regroup/obtain approval |
| `ALREADY_PAID`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED` | Revert or exact receipt no-op; reconcile |
| `ALREADY_WITHDRAWN`, `ZERO_REFUND`, `ALREADY_PAID_CLAIM` | Revert; read history |
| `CLAIM_NOT_ELIGIBLE`, `CLAIM_NOT_WHITELISTED`, `SHORTFALL_OPEN` | Revert; review coverage/whitelist/funding |
| `NOTHING_DUE` | No-op; refresh |
| `TRANSFER_FAILED`, `REENTRANT_CALL` | Whole transaction reverts; fix/retry |
| `CONFIG_REQUIRED`, `CLAIM_FUNDING_UNCONFIRMED` | Revert; explicit owner-approved D-01/D-03/D-02 input required |

Business rejection reverts without TandaPay state/event changes. Underpayment deliberately succeeds with full refund credit and unpaid status. Signer rejection is UI-only. Reverted transfer creates no refund; an existing AVAILABLE credit needs separate A19. UI-only codes: `UI_WRONG_CHAIN`, `UI_DISCONNECTED`, `UI_STALE_QUOTE`, `UI_SIGNATURE_REJECTED`, `UI_TX_DROPPED`, `UI_TX_REPLACED`.

## 2. State and action availability

Base is exactly `UNINITIALIZED`, `INITIALIZED`, `DEFAULT`, `FRACTURED`, or `TERMINATED`; overlay is exactly `NONE`, `PREMIUM_FREEZE`, or `CLAIM_HALT`. Overlay preserves base. Termination sets NONE. If both cure obligations could exist, CLAIM_HALT is displayed/enforced first while independent earlier deadlines remain active.

Legend: Y allowed if guards pass; T due materializer only; C stated conditional cure/payout/regroup/recovery; R refund only; — rejected. Each A contract adds guards.

| Action | U | I | S1 | S2A | S2B | S3 | PF | CH | Z |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| A01 | Y | — | — | — | — | — | — | — | — |
| A02 | — | Y | Y | — | — | — | — | — | — |
| A03 | — | Y | Y | — | — | — | — | — | — |
| A04 | — | Y | Y | C | C | — | — | — | — |
| A05 | — | Y | Y | C | C | — | — | — | — |
| A06 | — | Y* | Y | — | — | — | — | — | — |
| A07 | — | Y | Y | Y | Y | Y | — | — | — |
| A08 | — | Y | Y | Y | Y | Y | — | — | — |
| A09 | — | Y | Y | Y | Y | Y | — | — | — |
| A10 | — | — | — | Y | Y | — | — | — | — |
| A11 | — | — | — | Y | — | — | — | — | — |
| A12 | — | — | — | — | — | Y | — | — | — |
| A13 | — | — | — | — | — | Y | — | — | — |
| A14 | — | — | T | — | — | — | — | — | — |
| A15 | — | — | — | — | — | T | — | — | — |
| A16 | — | — | — | — | — | C | C | C | — |
| A17 | — | — | Y | Y | Y | Y | — | — | — |
| A18 | — | — | Y | Y | Y | Y | — | — | — |
| A19 | — | R | R | R | R | R | R | — | R |
| A20 | — | — | — | — | — | C | — | C | C |
| A21 | — | — | Y | Y | Y | Y | — | — | — |
| A22 | — | — | Y | Y | Y | Y | — | — | — |
| A23–A29 | — | Y | Y | Y | Y | Y | — | — | — |
| A30 | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| A31 | — | — | — | — | — | — | T | T | — |
| A32 | — | — | C | C | C | C | — | — | — |

`A06*` in I is first/second initialization payments by founders admitted in the complete A01 snapshot. A02 creates additional shells only after A01; A03–A05 govern later admissions and cannot supply a missing founding roster. A04/A05 in S2 are existing-member regrouping only. A16 in S3 is active PTD cure only. A20 in S3 needs full funding; in Z pays only reserved entitlement. A19 in PF pays already-AVAILABLE amounts, never held paid-invalid early. FRACTURED inherits DEFAULT but forbids new admission/CR effect; existing-member reorganization remains allowed. A32 is available at due recovery in any ordinary window.

## 3. Deployment and initialization sequence

1. Deployer agent verifies chain, conventional ERC-20 code/address/decimals, and obtains charter hash, IANA zone, CR, roles, complete founding member/subgroup roster with active founding leaders, and explicit owner-approved D-01 denominator rule, D-03 charter minimum and D-02 funding profile.
2. If a factory is used, deployer signs the factory deployment transaction and verifies its address/code. Factory has no fund authority.
3. Deployer signs `TandaPayFactory.createCommunity(address token,address deployerAgent)`. Factory internally deploys one `TandaPay(token,deployerAgent)` and emits `CommunityDeployed(factory,community,token,deployerAgent)`. Without factory, deployer signs the direct constructor transaction with identical immutable arguments. No unsigned contract transaction occurs.
4. Deployer reads new instance, verifies UNINITIALIZED/token/deployer/bytecode, then signs A01 with the complete founding snapshot. Constructor and A01 are separate signed transactions. Failed A01 leaves an uninitialized instance, not partial configuration.
5. A01 atomically admits the complete founding snapshot and stores immutable charter/zone/token/deployer/decision configuration, roles, CR, positive membershipAtCRSet, original premium, target, and initial period/escrow records. Every founder is ACTIVE/ASSIGNED, every founding subgroup has an active member leader and 4–7 founders, and the configured minimum is met. All balances start zero; first period has no coverage.
6. Only after successful A01 may A02 create additional subgroup shells or A03–A05 admit/regroup later members under the ordinary rules. They cannot complete or repair an empty founding snapshot. Examples use 16 founders, valid under every candidate minimum. An eight-founder outcome remains conditional on D-03 and is accepted by A01 only if the explicit minimum permits it and all subgroups are valid.

## 4. Reads, events, and time triggers

### 4.1 Reads R01–R10

| ID | Minimum returned data |
|---|---|
| R01 community | `communityId,charterHash,timeZone,baseState,overlay,CR,originalPremium,savingsTarget,membershipAtCRSet,currentPeriodId,nextPeriodId,lastMonthPeriodId,pendingCRChange,fractureStableCount,terminationReason,decisionConfiguration` |
| R02 clock | `chainTimestamp,localCalendar,periodBounds,S1/S2A/S2B/S3,freeze/halt/PTD deadlines,dueTransitions,pendingMaterialization,lastMaterializedAt` |
| R03 member | `memberId,key,status,subgroupId,paidPeriods,coverageByPeriod,savings,refunds,authorizations,nonces,gracefulExit` |
| R04 period/escrow | immutable `periodId,kind,CR,balance,eligibleBalance,contributions,obligations,shortfalls,funded,settled` |
| R05 subgroup | `subgroupId,leader,roster,paidCount,valid,invalidReason,pendingAssignments,leaderInactiveSince` |
| R06 claim | `claimId,incidentPeriod,claimants,evidenceHash/version,status,whitelistSetCommitment,award,finalizedBy,defectedBy,paidAmount,reservedEntitlement` |
| R07 shortfall | `shortfallId,cause,escrowId,amount,allocations,residual,deadline,status,priority` |
| R08 refund | `refundId,member,sourcePeriod,class,amount,queuedAt,eligibleAt,status,holdReason` |
| R09 roles | `secretary,advocate,leaders,successors,pendingHandover,nominees,deadlines,roleNonces,leaderInactiveSince` |
| R10 token | `tokenAddress,decimals,memberBalance,allowance,contractBalance,supported,lastTransferDeltaChecks` |

Reads never mutate. UI simulates lazy sync with `eth_call`, labels due-but-unmaterialized state, and refreshes one block before signing. Evidence/notifications are non-authoritative.

### 4.2 Events

Every event includes `communityId,chainId,transactionHash,logIndex,blockTimestamp`. Effective time may precede materialization. Events do not replace ledger checks.

| ID | Name and required payload beyond common fields |
|---|---|
| E-A01 | `CommunityInitialized(charterHash,timeZone,token,initialCR,membershipAtCRSet,originalPremium,savingsTarget,secretary,advocate,deployerAgent,decisionConfiguration,initialPeriodIds,initialEscrowIds)` |
| E-A02 | `SubgroupCreated(subgroupId,leaderMemberId,metadataHash)` |
| E-A03 | `MemberInvited(memberId,invitee,proposedSubgroupId,inviteNonce,expiry,charterConsentHash)` |
| E-A04 | `AssignmentApprovedByLeader(assignmentId,memberId,fromSubgroupId,toSubgroupId,leaderMemberId,approvalHash,deadline)` |
| E-A05 | `AssignmentAccepted(assignmentId,memberId,fromSubgroupId,toSubgroupId)` / `AssignmentRejected(assignmentId,memberId,reason)` |
| E-A06 | `PremiumPaid(memberId,periodId,base,replenishment,externalAmount,walletCredit,excessRefundId,firstInit,automatic)` / `PaymentRejected(memberId,periodId,amount,refundId,reason)` |
| E-A07 | `AutopayAuthorized(memberId,periodId,maxAmount,token,nonce,deadline)` |
| E-A08 | `AutoFinalizeAuthorized(memberId,nonce,deadline,authorizationEpoch)` |
| E-A09 | `AutoFinalizeRevoked(memberId,incidentPeriodId,nonce,authorizationEpoch)` |
| E-A10 | `ClaimFiled(claimId,incidentPeriodId,incidentAt,claimantIds,evidenceHash,evidenceVersion,filingHash)` |
| E-A11 | `ClaimWhitelisted(claimId,incidentPeriodId,whitelistPeriodId,claimantIds,evidenceHash,evidenceVersion,reviewHash,writeupHash,leaderReviewHash,whitelistSetCommitment,autoFinalizeSnapshotHash)` |
| E-A12 | `ClaimFinalized(claimIds,memberId,incidentPeriodId,explicit,authorizationNonce,reservedAmount)` |
| E-A13 | `MemberDefected(memberId,incidentPeriodId,claimIds,refundBreakdown,totalPushed,shortfallIds,oldSubgroupId,paidInvalidMemberIds,fractureEvaluation)` |
| E-A14 | `PremiumWindowClosed(periodId,validN,paidCount,unpaidInvalidIds,paidInvalidIds,shortfallIds,escrowBalance,CR,freezeDeadline)` |
| E-A15 | `Stage3Closed(incidentPeriodId,outcome,awards,shortfallIds,haltOrPTDDeadline,refundIds,recoveryStableCount)` |
| E-A16 | `SecretaryInjected(shortfallId,escrowId,secretary,amount,residualAfter,allCured)` |
| E-A17 | `GracefulExitDeclared(memberId,finalPeriodId,noticeTimestamp,effectiveAt)` / `GracefulExitEffective(memberId,finalPeriodId,refundIds)` |
| E-A18 | `MemberQuit(memberId,periodId,reason,refundIds,shortfallIds)` / `MemberRemoved(memberId,advocate,evidenceHash,refundIds)` |
| E-A19 | `RefundWithdrawn(refundIds,memberId,amount,recipient)` |
| E-A20 | `ClaimPaid(claimIds,incidentPeriodId,claimantId,award,escrowId,terminationEntitlement)` / `ClaimSettlementCompleted(incidentPeriodId,totalAwards)` |
| E-A21 | `CRChangeScheduled(changeId,oldCR,newCR,signedAt,effectiveAt,noClaimException)` |
| E-A22 | `CRChangeCancelled(changeId,reason,secretary,timestamp)` |
| E-A23 | `SecretarySuccessorsSet(successorMemberIds,listVersion)` |
| E-A24 | `SecretaryHandoverRequested(requestId,nomineeMemberId,deadline)` |
| E-A25 | `SecretaryRoleAccepted(requestId,oldSecretary,newSecretary)` |
| E-A26 | `EmergencySecretaryHandoffNominated(requestId,nomineeMemberId,nominatorMemberId,deadline)` / `EmergencySecretaryHandoffCompleted(requestId,nomineeMemberId,nominatorMemberIds,newSecretary)` |
| E-A27 | `MemberKeyReplaced(memberId,oldKey,newKey,nonce)` |
| E-A28 | `AdvocateChanged(oldAdvocate,newAdvocate)` |
| E-A29 | `SubgroupLeaderChanged(subgroupId,oldLeaderMemberId,newLeaderMemberId,authority)` |
| E-A30 | `TimeSynchronized(throughTimestamp,dueIds,appliedIds,skippedIds,baseState,overlay)` |
| E-A31 | `CommunityTerminated(reason,shortfallId,unmetEscrowId,unmetAmount,claimEntitlements,refundIds,terminatedAt)` |
| E-A32 | `FractureRecovered(stablePeriodIds,stableCount,releasedRefundIds)` |
| E-AP01 | `ApprovalObserved(token,owner,spender,amount,observedInAction)`; token `Approval` is authoritative |
| E-T01/E-T02 | `Stage2AOpened(periodId,effectiveAt)` / `Stage2BOpened(periodId,effectiveAt)` |
| E-T03 | `WhitelistFrozen(periodId,claimIds,uniqueClaimantIds,whitelistSetCommitment,awards)` |
| E-T04 | `PeriodAdvanced(completedPeriodId,newPeriodId,oldCurrentAsLastMonthId,nextAsCurrentId,newNextId)` |
| E-T05/E-T06 | `RefundsAvailable(refundIds,reason=DAY4)` / `QueueReleased(refundIds,sourcePeriodId,reason=ROLLING_N_MINUS_3)` |
| E-T07 | `CRChangeEffective(changeId,oldCR,newCR,membershipAtCRSet,originalPremium,savingsTarget,effectiveAt)` |
| E-T08/E-T09/E-T10 | `FreezeEnded(periodId,cured,terminationTriggered)` / `HaltEnded(incidentPeriodId,cured,terminationTriggered)` / `PTDEnded(shortfallIds,allCured,terminationTriggered)` |
| E-T11 | `HandoverExpired(requestId,nomineeMemberId)` |

Required child events: `SavingsDebited(shortfallId,memberId,amount,balanceAfter,tier)`, `RefundCredited(refundId,memberId,sourcePeriodId,class,amount,status,holdReason,eligibleAt)`, `RefundStatusChanged(refundId,fromStatus,toStatus,reason)`, `ShortfallCreated(shortfallId,cause,escrowId,amount,deadline)`, `ShortfallCured(shortfallId,amount)`, `MemberStatusChanged(memberId,periodId,fromStatus,toStatus,reason)`, `SubgroupInvalidated(subgroupId,periodId,paidCount,paidInvalidMemberIds)`, `FractureEntered(periodId,defectorCount,denominator,denominatorRule,comparator)`.

### 4.3 Time triggers

| Trigger | Instant | Materializer / effect |
|---|---|---|
| T-S1-close | local day 1 00:00 | A14/A30/lazy: classify/allocate/freeze |
| T-ME | same month-end after expiry | A30/lazy: escrow relabel/new Next |
| T-S2A | local day 1 00:00 | A30/lazy: filing/whitelist opens |
| T-S2B | local day 16 00:00 | A30/lazy: freeze whitelist/provisional awards |
| T-S3-close | local day 4 00:00 | A15/A30/lazy: outcomes/settlement/refund/recovery |
| T-freeze-end | S1 close + 86,400s | A31/A30/lazy: terminate if short |
| T-halt-end | S3 close + 259,200s | A31/A30/lazy: terminate if short |
| T-PTD-end | A13 + at most 86,400s | A31/A30/lazy: both escrows must cure |
| T-day4 | local day 4 00:00 | A30/lazy or A15 child: normal refunds AVAILABLE |
| T-Nminus3 | local day 1 of source month + 3 months | A30/lazy: rolling queue maturity |
| T-CR-effective | A21 stored instant | A30/lazy: apply if unfractured, else cancel |
| T-recovery | third stable period S3 complete | A32/A30/lazy: F→D/flush |
| T-handover | A24 + 86,400s | A30/lazy: expire, no automatic transfer |

### 4.4 America/Chicago calendar fixture

| Case | Half-open local window | Elapsed duration / exact result |
|---|---|---|
| March 2027 Stage 1 | `[2027-02-26 00:00:00 CST,2027-03-01 00:00:00 CST)` | 72 h; Feb 28 23:59:59 accepted, Mar 1 00:00 late |
| Leap February 2028 Stage 1 | `[2028-02-27 00:00:00 CST,2028-03-01 00:00:00 CST)` | 72 h; last three dates are Feb 27/28/29 |
| November 2026 Stage 3 | `[2026-11-01 00:00:00 CDT,2026-11-04 00:00:00 CST)` | 73 h; 05:00 UTC Nov 1 to 06:00 UTC Nov 4 |
| Ordinary claim halt beginning Nov 4 2026 00:00 CST | `[2026-11-04 00:00:00 CST,2026-11-07 00:00:00 CST)` | Exactly 259,200 elapsed seconds |
| Premium freeze beginning Mar 1 2027 00:00 CST | `[2027-03-01 00:00:00 CST,2027-03-02 00:00:00 CST)` | Exactly 86,400 elapsed seconds |
| PTD defect Nov 1 2026 00:30 CDT | Deadline `2026-11-01 23:30:00 CST` | Exactly 86,400 seconds despite fall-back; same local date, not Nov 2 |

These are test fixtures for the configurable calendar engine, not a mandate that every community use America/Chicago. At a closing instant the action is late; cure expiry is processed before any same-instant injection, payout, CR effect or recovery.

## 5. Termination algorithm (IC-04; A31 dependency)

A31 has no discretionary trigger. It runs only when an approved cure deadline is at/before `block.timestamp` and CR remains unmet after automatic allocation. It performs no external transfer.

1. Set TERMINATED/NONE; record reason/shortfall; stop periods/business actions. Completed payouts are historical outflows, never clawed back. Defectors already received X05 and have no balance.
2. For each underfunded LastMonth claim escrow, execute this reservation branch. Let `A_i>0` be each frozen claim's provisional award and `E` its total unpaid claim asset base: attributable U plus unpaid L (never already-paid amounts). Let `F_i` be existing unpaid L attributable to finalized eligible base/savings cures; cap `F_i` at `A_i` and return any excess L to U first. Let `P` be all remaining eligible U base of incident-covered nondefectors not already released to L, including revoked/expired/unauthorized abstainers and claim-owed U retained after a post-close quit. P is potential entitlement, not a refund. If claims exist and `P>0`, allocate P to potential weights `p_i` in proportion to `A_i`: floor each share, then give one unit each to lowest claim IDs for the remainder (when `P<claimCount`, only the lowest P IDs receive one); this changes no member's finalization/abstention/departure outcome. Set `C_i=F_i+p_i` and `T=sum(C_i)`. If `T>0`, reserve `R=min(E,sum(A_i))`: repeatedly propose `floor(remainingR*C_i/remainingC)` over the current uncapped claims, cap at `A_i`, subtract capped amounts from remainingR, remove capped claims and their C weights, then repeat; after floors, give one unit each to the lowest still-uncapped claim IDs for the integer residue (fewer units than uncapped claims), so no allocation exceeds its award or R. Move `target_i-F_i` from U to L (or excess L back to U if normalization requires it). Only if `T==0` AND no eligible/finalizable contribution remains anywhere in that escrow may the reserve be zero and the escrow be treated as non-claim. Any remaining contribution in an underfunded claim escrow is potential entitlement and MUST NOT be refunded around the claimant. No nondefector premium is refunded before this reservation and award caps.
3. Only surplus above all claim reserves and provisional award caps returns pro rata by recorded eligible base contribution, residue to lowest member ID. Injections are not member weights. Unused injection first offsets claim/refund obligations and creates no secretary debt; injection-only residual with no member contribution weights has no named refund beneficiary and remains unattributed surplus, never a secretary receivable or rescue path.
4. A premium escrow with no claim returns remaining balance pro rata by base contribution, residue to lowest ID. If a claim escrow takes the genuinely zero-reservation branch, apply the same contribution-based surplus rule. Savings return fully to owners. Existing refund liabilities remain Q; paid-invalid holds become AVAILABLE because contentious period ended.
5. Resulting refunds are AVAILABLE, paid oldest refund ID first via A19/X03. Reserved claims remain payable via A20/X04 in TERMINATED. No new coverage, premium, claim, role, CR or recovery action is accepted.
6. Recheck `B=U+S+Q+L` and `F=O+B`; A31 itself leaves B/F/O unchanged.

Example: underfunded E=1,508; two claims with finalized weights 900 and 600 and provisional awards 800 each. Raw reserves `floor(1508*900/1500)=904` capped 800 and `floor(1508*600/1500)=603`; residue 105 goes to lowest positive-weight claim, giving 800 and 708, total 1,508. A20 pays those termination entitlements, not the unfunded 92. If an abstainer's additional 100 remains in U, E=1,608 and P=100 splits 50/50, so C=950/650; reserves become 800 and 808. The abstainer is still not finalized, and no 100 is refunded around the claimants.

## 6. Outbound movements and external calls

An ordinary contract cannot originate a signed transaction. X calls occur inside an A transaction.

| ID | Initiator/executor | Target/recipient | Asset/source/exact amount | Condition/priority | Failure/obligation |
|---|---|---|---|---|---|
| X01 | AP01 wallet signer | token `approve(TandaPay,amount)` | no asset movement; exact payment/injection or standing cap | separate prior transaction | rejection leaves allowance; later A failure does not undo |
| X02 | A06 member/autopay executor | token `transferFrom(member,TandaPay,externalRemainder)` | wallet → immutable target escrow/savings/refund split | after guards/quote; credit first | false/revert/short delta reverts all A06; retry after funds/allowance fix |
| X03 | A19 beneficiary/relayer | token `transfer(beneficiary,total)` | selected AVAILABLE refund liabilities; oldest ID first | consumed before call; lock | whole withdrawal reverts; credits remain AVAILABLE |
| X04 | A20/A15/A16 any caller | token `transfer(claimant,award)` | reserved LastMonth liability; exact frozen award | full CR; ascending claimant; all-or-nothing | any failure reverts every debit/payment/event; award unpaid |
| X05 | A13 defector | token `transfer(defector,total)` | all member-funded escrows+savings+refund credits | remove member/compute shortfalls; push before claimant payout | whole A13 reverts; no defect/refund/shortfall/fracture survives |
| X06 | A14/A15/A18/A31 | internal ledger | savings → named escrow | ACC-05/ACC-06 order | no external failure; invariant failure reverts parent |
| X07 | A16 secretary | token `transferFrom(secretary,TandaPay,amount)` | wallet → named shortfall escrow | exact residual; PF/CH/PTD only | false/revert/short delta reverts cures; deadline unchanged |
| X08 | native/fallback | TandaPay receive/fallback | native | always reject `BAD_TOKEN` | revert; forced native outside liability, no sweep |
| X09 | wrong token | asset guard | native/nonconfigured token | always reject `BAD_TOKEN` | revert before state change; no conversion/rescue |

Direct configured-token transfers outside A06/A16 are unattributed unallocated surplus: B and F increase, but no premium, coverage, refund or claim right arises and no rescue exists. Forced native is outside B/conservation.

## 7. Security and invariants

Every transition preserves: I-01 `B=U+S+Q+L`; I-02 `F=O+B`; I-03 no negative balance; I-04 exact CR before coverage/payout; I-05 subgroup-only coverage with 4–7 paid; I-06 one premium/member/period; I-07 one finalize/defect outcome/member/incident period; I-08 one withdrawal/refund; I-09 one payout/award; I-10 irrevocable defection/termination; I-11 CR lock in fracture; I-12 role authorization and receiving-leader approval; I-13 half-open windows/chronological catch-up; I-14 queue age independent of recovery reset; I-15 finalized claimant entitlement and eligible abstainer potential entitlement survive termination through IC-04 reservation; I-16 no member charge beyond premium and owned savings debits; I-17 no double-counted refund/reserve; I-18 exact-delta external calls and reentrancy guard.

Collusive defection is allocated by ACC-06 and may terminate. A09 before Stage 3 close defeats auto-finalization even for a frozen whitelist snapshot; abstainer U in an underfunded claim escrow is potential IC-04 entitlement, never a refund workaround. Secretary absence never extends deadlines; succession never resets them. Advocate censorship affects admission only; no secretary override. Leader veto is intentional; A29 replaces a leader but never bypasses A04. Chain timestamp controls without reopening closed windows. EIP-712/nonces bind replay/front-running. Autopay failure is nonpayment. Auto-finalize compromise can be revoked before Stage 3 close, including after snapshot freeze; explicit defect remains during Stage 3. Rounding grief is deterministic with secretary residual. Halt DoS is time-bounded. Evidence privacy remains off-chain.

## 8. Shared UI runtime

Each A part 13 maps to `F-Axx` in `[UI]`. Screens: S00 connect/select, S01 dashboard, S02 initialization, S03 members, S04 subgroups, S05 premium, S06 authorizations, S07 claims, S08 filing, S09 secretary review, S10 Stage 3, S11 savings/shortfalls, S12 injection, S13 refunds, S14 exits, S15 CR, S16 roles/keys, S17 time, S18 termination, S19 receipts, S20 notifications.

Before signing UI MUST verify chain/community/token, refresh R01–R10 at one block, simulate lazy sync, validate role/state/window/nonce/amount, and preview wallet debit, escrow/savings/refund/claim credits, coverage gain/loss, subgroup effects, local/UTC deadlines, separate approval, and irreversible effects. Approval and TandaPay transactions are separately recoverable.

Every flow implements DRAFT → QUOTE_VALID → AWAITING_SIGNATURE → SIGNED → SUBMITTED → PENDING_CONFIRMATION → CONFIRMED → POSTCONDITION_CHECK → SUCCESS, with signature rejection, dropped/replaced, revert, disconnect, stale quote, indexer lag, restart and other-device branches. Resume by reads plus nonce/hash/event matching; never blindly resubmit. Notifications are convenience and acknowledgment is never protocol-required. UI restrictions mirror but do not replace contract guards. Accessibility/evidence handling follows `[UI]` §11.

## 9. Interaction contracts A01–A32

Each contract has exactly fourteen numbered parts. Shared rules are incorporated with explicit dependencies.

### A01 initialize

1. **Identity, purpose, authority.** A01 / initialize creates the sole community configuration and initial period/escrow records. Authority: `[OD]` §1, §9; `[PTD]` §6; `[P03]` §§3–5; deployment §3. D-01/D-03/D-02 configuration is owner-controlled, not guessed.
2. **Actors and targets.** UI actor: deployer agent. Transaction signer/caller: immutable deployer agent. Target: newly deployed TandaPay instance. Asset sender: none. Token value: zero. No approval.
3. **Proposed signature and values.** `initialize(bytes32 charterHash,string calldata ianaTimeZone,uint256 initialCR,address secretary,address communityAdvocate,bytes32 fractureDenominatorRule,uint256 charterMinimumMembers,bytes32 claimFundingRule,MemberConfig[] calldata initialMembers,SubgroupConfig[] calldata initialSubgroups)`. `MemberConfig=(address key,uint256 subgroupId)`; founder member IDs and founding subgroup IDs are one-based initialMembers/initialSubgroups array positions respectively; `SubgroupConfig=(uint256 leaderMemberId,bytes32 metadataHash)`. CR/minimum are minor units/counts; IDs are nonzero unique integers; keys are nonzero and unique within each role (secretary and Advocate may share an address only for a 12–24 member founding roster); zone is IANA; rule is explicit owner-approved enum/hash; funding rule must equal confirmed `SPLIT_PERIOD_CR`. No native value.
4. **Lifecycle/window/membership.** Only UNINITIALIZED, no overlay, no calendar window. A01 MUST receive the complete founding snapshot: nonempty initialMembers and initialSubgroups, total founders at least the configured D-03 minimum, every subgroup containing 4–7 founders, and every founding subgroup led by an active founding member. There is no empty-roster or deferred-construction alternative. D-03 controls whether 12/three groups or another minimum is enforced. First initialization period has no coverage.
5. **Ordered preconditions/authorization.** Run lazy sync (none due); require UNINITIALIZED; require caller=deployerAgent; validate immutable token profile; nonzero secretary and Advocate assignments; require each role holder to be an active founder; if their addresses match, require 12–24 founders or revert ROLE_SHARING_FORBIDDEN; valid zone; CR>0; explicit valid D-01 rule, positive D-03 minimum and D-02 profile; unique member keys/IDs; every member assigned exactly once to an existing founding subgroup; every subgroup size 4–7; every leader ID references an active member of that subgroup; total count≥minimum; membershipAtCRSet=total count>0; checked arithmetic succeeds.
6. **Transition steps.** Snapshot empty state. Assign community ID from chain/address. Store charter, zone, token, deployer, roles, decision configuration, CR, positive membershipAtCRSet=complete founding member count. Admit every supplied founder as ACTIVE/ASSIGNED and store every subgroup with its founding leader/roster. Compute originalPremium, savingsTarget, firstInitPayment by ACC-02. Create initial Current/Next immutable escrow records and first period bounds. Set INITIALIZED/NONE. Store deployment receipt. No balances, authorizations or refund/claim queues change.
7. **Debits/credits/transfers.** None. B=U=S=Q=L=F=O=0. No external call; token was validated by reads/constructor. Constructor/factory deployment is the separate signed sequence in §3.
8. **Postconditions.** Exactly one initialized community with a complete, active founding roster and valid founding subgroup leaders; immutable token/zone/charter/deployer/decision configuration; roles and founding snapshot fixed as recorded; membershipAtCRSet>0; first payment quote is savings-only; no coverage; A02–A05 may perform only later shell creation/admission/regrouping and cannot alter the founding snapshot retroactively. All later business actions remain unavailable until their windows/guards pass.
9. **Events.** E-A01 `CommunityInitialized` with every configuration field, computed original/target/first payment, initial period and escrow IDs.
10. **Errors/revert/credit.** `NOT_INITIALIZED` does not apply; reject `ALREADY_INITIALIZED`, `WRONG_ROLE`, `ROLE_SHARING_FORBIDDEN`, `BAD_ADDRESS`, `BAD_AMOUNT`, `BAD_TOKEN`, `INVALID_SUBGROUP_SIZE`, `NOT_MEMBER`, `CONFIG_REQUIRED`, `CLAIM_FUNDING_UNCONFIRMED`. Empty/incomplete snapshots, zero denominator, inactive founding leaders and invalid role holders all revert without state/events; no credit is created.
11. **Repeat/conflict/replay.** Second A01 reverts ALREADY_INITIALIZED. Exact transaction replay cannot redeploy/alter state. Conflicting deployment creates a different instance, not a second community in this contract. No cancellation; failed initialization is retried only with corrected configuration on the same uninitialized instance.
12. **Atomicity/retry.** All validation and writes are one transaction. Failure leaves UNINITIALIZED and zero balances. Retry after refreshing token/roles/roster. UI discovers prior success by R01 and E-A01, never by local flags.
13. **UI flow/reads/events/notifications.** F-A01/S02: wizard for charter, zone, CR, decision configuration, roles, roster, subgroups; reads R01/R02/R05/R09/R10; preview original/target/first/second payments and no first-period coverage; one deployer signature. E-A01 opens S01. Notify deployer and founders; acknowledgment is not required.
14. **Examples/boundaries.** Success: 16 active founders in four valid leader-assigned subgroups, CR 1,600,000,000 minor units → membershipAtCRSet=16, original 100,000,000, target 120,000,000, first payment 110,000,000, second 110,000,000; B=0, INITIALIZED/NONE. Eight founders: accepted only if explicit D-03 minimum permits eight and two valid leader-assigned subgroups exist; otherwise CONFIG_REQUIRED/INVALID_SUBGROUP_SIZE. Empty roster/subgroups, inactive founding leader, or zero denominator reverts with zero state. Missing D-01 or unconfirmed D-02 reverts CONFIG_REQUIRED/CLAIM_FUNDING_UNCONFIRMED. Duplicate member key reverts BAD_ADDRESS.

### A02 createSubgroup

1. **Identity, purpose, authority.** A02 / createSubgroup creates an additional empty subgroup shell after A01 for later leader-approved assignments. It cannot create or complete the founding roster. Authority: `[OD]` settled rule 29; `[A3]` leader 178–236; IC-08 role allocation.
2. **Actors and targets.** UI actor: Advocate. Signer/caller: current Advocate. Target: TandaPay. Asset sender: none; value zero; no approval.
3. **Proposed signature.** `createSubgroup(uint256 leaderMemberId,bytes32 metadataHash)`. Leader ID must reference an active member; metadataHash is bytes32 off-chain name/description commitment. No asset amount.
4. **Lifecycle/window/membership.** Only after successful A01: INITIALIZED or DEFAULT/FRACTURED, overlay NONE, no ordinary Stage 2 restriction. In fracture only shells for existing-member reorganization are permitted. New empty subgroup is not valid until 4–7 accepted paid members exist at A14. Terminated forbidden.
5. **Ordered preconditions/authorization.** Lazy sync; require initialized active base/no overlay; require Advocate; validate active leader member admitted by A01 or a later completed A05 (a founding leader MUST already be active after A01); require unused metadataHash for this community; compute next subgroup ID; require projected use can satisfy 4–7 policy; no new-member admission right is created.
6. **Transition steps.** Snapshot subgroup counter/roster. Increment subgroup ID; store leader, metadataHash, empty roster, paidCount=0, valid=false, pendingAssignments empty, leaderInactiveSince=creation time. No member status, savings, escrow or authorization changes.
7. **Debits/credits/transfers.** None; all accounting buckets unchanged. No external call.
8. **Postconditions.** Subgroup exists as an invalid shell with the designated leader. A04 can approve assignments into it; coverage still requires A05 and exact A06 plus A14 validity. In fracture, only existing members may be assigned.
9. **Events.** E-A02 `SubgroupCreated(subgroupId,leaderMemberId,metadataHash)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `BAD_AMOUNT` for duplicate/invalid metadata or impossible configuration. Revert only; no credit.
11. **Repeat/conflict/replay.** A repeated successful call with a new nonce intentionally creates a distinct shell; exact replay returns its receipt. UI checks intended subgroup ID before retry. No deletion/cancellation; unused shells remain inert.
12. **Atomicity/retry.** Single atomic write; failure changes nothing. Retry with unused metadata/current leader. Reconcile by metadataHash and E-A02.
13. **UI flow/reads/events/notifications.** F-A02/S04: fields leader and metadata; reads R01/R03/R05/R09; preview empty/invalid status and no coverage; Advocate signs. E-A02 refreshes roster and notifies leader/Advocate.
14. **Examples/boundaries.** Create subgroup 4 led by H for H/I/J plus approved transferee K: four assignments still required and validity waits for four payments at close. Creating while CLAIM_HALT reverts STATE_FORBIDDEN/HALTED. Exact replay does not create subgroup 5.

### A03 invite/admit

1. **Identity, purpose, authority.** A03 / invite/admit creates a candidate invitation; final admission requires A04 and A05. Authority: `[OD]` settled rules 28–29, 32; `[A3]` Advocate 64–122; MEM-08.
2. **Actors and targets.** UI actor: Advocate; candidate later responds. Signer/caller: Advocate. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `inviteMember(address candidate,uint256 proposedSubgroupId,bytes32 charterConsentHash,uint256 nonce,uint256 expiry)`. Candidate is nonzero unique key; subgroup exists; consentHash commits off-chain charter consent; nonce is Advocate nonce; expiry is inclusive Unix second. No asset amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT, overlay NONE, no Stage 2 restriction; FRACTURED and TERMINATED forbid new members. Candidate is INVITED, not covered. Destination projected roster may not exceed seven.
5. **Ordered preconditions/authorization.** Lazy sync; active base/no overlay; Advocate; not fractured/terminated; candidate not zero/existing/invited; destination exists; projected size≤7; consent hash nonzero; nonce current; expiry future and no later than intended admission policy deadline; no competing invite for candidate.
6. **Transition steps.** Snapshot member/invite counters. Reserve member ID; store INVITED candidate, proposed subgroup, consent hash, nonce/expiry and one-use admission authorization. Increment member counter only as reserved; do not add to active roster, savings, validN or coverage. A04/A05 consume the invite.
7. **Debits/credits/transfers.** None; B/U/S/Q/L unchanged. No external call.
8. **Postconditions.** Candidate can seek receiving-leader A04 approval and then A05 acceptance. Invitation alone creates no savings obligation or coverage. Expiry/rejection leaves no active membership.
9. **Events.** E-A03 `MemberInvited` with member ID, candidate, proposed subgroup, consent hash, nonce and expiry.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `BAD_ADDRESS`, `BAD_AMOUNT`, `INVALID_SUBGROUP_SIZE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Revert only; no credit.
11. **Repeat/conflict/replay.** Same nonce/payload returns receipt; new nonce for same candidate reverts BAD_ADDRESS while invite active. Replacing an expired invite requires a new nonce. A05 acceptance permanently consumes it. No cancellation method; expiry makes it unusable.
12. **Atomicity/retry.** Atomic reservation; failure changes nothing. Retry after checking candidate/invite state. Another device's success is discovered via R03/E-A03.
13. **UI flow/reads/events/notifications.** F-A03/S03: candidate, subgroup, consent upload/hash, expiry; reads R01/R03/R05/R09; preview “not a member until A04/A05; no coverage.” Advocate signs; candidate receives notification opening S04, not a prerequisite.
14. **Examples/boundaries.** Invite 0xCandidate to subgroup 2; member 13 is reserved INVITED with zero savings. Invitation during fracture reverts STATE_FORBIDDEN. A second live invite to the same address reverts BAD_ADDRESS. Accepting after expiry reverts EXPIRED_AUTHORIZATION.

### A04 leader approve assignment

1. **Identity, purpose, authority.** A04 / leader approve assignment records the receiving leader's mandatory approval or rejection. Authority: `[OD]` settled rule 29; `[A3]` leader 178–236; IC-06; MEM-08.
2. **Actors and targets.** UI actor: receiving subgroup leader. Signer: leader; caller may be leader or relayer carrying attached leader authorization. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `approveAssignment(uint256 assignmentId,uint256 memberId,uint256 toSubgroupId,bool accepted,uint256 nonce,uint256 deadline,bytes calldata leaderSignature)`. Direct leader call passes empty leaderSignature and requires caller=leader; delegated call requires EIP-712 binding all fields. accepted=true approves; false rejects. No asset amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT, or FRACTURED for existing-member regrouping only; overlay NONE. Candidate must be INVITED, eligible unpaid-invalid return, or PAID_INVALID regrouping. Destination must remain≤7 and have a feasible 4–7 close. Stage 2 regrouping is existing-member only.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; recover leader signer or validate attached signature/domain/nonce/deadline; assignment pending and bound to member/destination; candidate eligible; not a new admission while fractured; destination leader current; capacity and size checks; no prior leader response; member response not already consumed.
6. **Transition steps.** Snapshot assignment/roster. On approval store leader approval hash, leader ID, deadline and status LEADER_APPROVED; do not move roster. On rejection close assignment LEADER_REJECTED and leave member unassigned/regroup-needed. Consume leader nonce once. No payment/coverage/savings changes.
7. **Debits/credits/transfers.** None; all buckets unchanged. No external call.
8. **Postconditions.** Approval enables A05 only; it is not admission/regrouping/coverage. Rejection cannot be overridden by secretary/Advocate. New A03 invitation may be proposed later.
9. **Events.** E-A04 `AssignmentApprovedByLeader` for accepted=true; `AssignmentRejected` with leader reason for false.
10. **Errors/revert/credit.** `WRONG_ROLE`, `LEADER_APPROVAL_REQUIRED`, `INVALID_SIGNATURE`, `BAD_DOMAIN`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `STATE_FORBIDDEN`, `INVALID_SUBGROUP_SIZE`, `NOT_MEMBER`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; contradictory second leader response reverts. Member A05 may race; first successful response wins and later A04 reverts. A29 leader replacement leaves pending assignment for new leader but invalidates old leader's authority. No cancellation after member response.
12. **Atomicity/retry.** Approval/rejection and nonce commit together; failure changes nothing. Retry with current leader/nonce after reads. Relayer failure does not consume leader nonce.
13. **UI flow/reads/events/notifications.** F-A04/S04: assignment, old/new subgroup, counts, risk, candidate status; reads R03/R05/R09; preview no coverage until A05/A06/A14. Leader signs; E-A04 notifies candidate to S05/S04.
14. **Examples/boundaries.** Leader H approves member 13 to subgroup 2; roster unchanged and A05 enabled. Secretary calling directly reverts WRONG_ROLE. Approval into a seven-member subgroup reverts INVALID_SUBGROUP_SIZE. Fracture approval for a brand-new candidate reverts STATE_FORBIDDEN; existing paid-invalid regrouping remains allowed.

### A05 member accept/reject

1. **Identity, purpose, authority.** A05 / member accept/reject completes or declines a leader-approved admission/regrouping. Authority: `[OD]` settled rule 29; `[A1]` newcomer coverage; MEM-08.
2. **Actors and targets.** UI actor/signer/caller: invited or assigned member. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `respondToAssignment(uint256 assignmentId,bool accepted,uint256 nonce)`. accepted=true accepts; false rejects. Nonce belongs to member/candidate key. No asset amount.
4. **Lifecycle/window/membership.** Same base/overlay rules as A04; pending LEADER_APPROVED assignment only. In fracture only existing-member regrouping. Acceptance makes candidate ACTIVE/ASSIGNED or REGROUPED; it does not itself grant period coverage.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller=assigned member; nonce current; assignment pending leader approval and unexpired; member has not responded; destination/capacity still valid; new admission not fractured; acceptance does not create duplicate active membership.
6. **Transition steps.** Snapshot old/new roster and assignment. Accept: remove member from INVITED/unassigned/old subgroup roster as applicable, add to destination, set ACTIVE/ASSIGNED or REGROUPED, clear old paid-invalid regrouping requirement only prospectively, close assignment ACCEPTED. Reject: close assignment MEMBER_REJECTED, leave member unassigned/regroup-needed or INVITED expired. Consume nonce. Do not alter savings/refunds/coverage.
7. **Debits/credits/transfers.** None; B/U/S/Q/L unchanged. No external call.
8. **Postconditions.** Accepted member is eligible for the next A06 quote, but coverage requires exact payment and A14 subgroup validity. Rejection creates no refund and no automatic quit; ordinary membership rules continue.
9. **Events.** E-A05 `AssignmentAccepted` or `AssignmentRejected` with assignment/member/from/to/reason; `MemberStatusChanged` where status changes.
10. **Errors/revert/credit.** `WRONG_ROLE`, `NOT_MEMBER`, `LEADER_APPROVAL_REQUIRED`, `STATE_FORBIDDEN`, `INVALID_SUBGROUP_SIZE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `BAD_AMOUNT` for already-consumed assignment. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; contradictory response reverts BAD_AMOUNT/ALREADY_RESPONDED semantics. A29 leader change does not erase an already valid approval. Another device's response is discovered, not repeated. No cancellation after acceptance.
12. **Atomicity/retry.** Roster/status/nonce commit atomically. Failure leaves assignment pending. Retry after current reads; match assignment ID/E-A05 after restart.
13. **UI flow/reads/events/notifications.** F-A05/S04: show leader approval, subgroup, premium quote, first/newcomer rules and no coverage yet; reads R03/R05/R09; member signs. E-A05 notifies member/leader/Advocate and opens S05 when payment window applies.
14. **Examples/boundaries.** Member 13 accepts subgroup 2 and becomes eligible to pay; no savings move. Rejecting leaves subgroup unchanged. Accepting an assignment without A04 reverts LEADER_APPROVAL_REQUIRED. In fracture, accepting regrouping for paid-invalid member H succeeds; accepting a new invite reverts STATE_FORBIDDEN.

### A06 payPremium

1. **Identity, purpose, authority.** A06 / payPremium pays the exact required amount, applies wallet credit, and records under/excess outcomes. Authority: `[OD]` §2, §8; `[D1]` 172–185; `[S1]` payment window; ACC-02–ACC-04.
2. **Actors and targets.** UI actor: member. Signer: member, or permissionless executor under unconsumed A07. Caller: same/executor. Target: TandaPay. Asset sender: member wallet through configured token. Native value zero; AP01 approval required for external remainder.
3. **Proposed signature.** `payPremium(uint256 periodId,uint256 amount,uint256 nonce,uint256[] calldata applyRefundIds,bytes calldata autopaySignature)`. amount>0 minor units; applyRefundIds are same-member AVAILABLE credits; autopaySignature is empty for direct call or EIP-712 `AutopayExecution(member,periodId,amount,nonce,applyRefundIdsHash)` for delegated call. Wallet credit is deducted first; token pull equals amount minus applied credit. AP01 approves that exact remainder or A07 standing cap.
4. **Lifecycle/window/membership.** Stage 1 for periodId, DEFAULT/FRACTURED or first/second INITIALIZED payment; overlay NONE. Member accepted/assigned or eligible unpaid-invalid return; not already paid for period. Normal coverage remains provisional until A14 validates 4–7 paid subgroup. First initialization payment is savings-only/no coverage.
5. **Ordered preconditions/authorization.** Lazy sync; token fixed; active/no overlay; member eligible; Stage 1 open; not paid; authenticate direct member or A07/domain/nonce/deadline/cap; compute quote from one snapshot; validate amount>0 and apply credits belong to member/AVAILABLE; balance/allowance for external remainder; reserve nonce; perform X02 exact-delta; then classify.
6. **Transition steps.** Snapshot savings, quote, credits and escrow. Consume applied credits. If amount<required: create AVAILABLE refund for full amount, mark payment attempt rejected/unpaid, emit failure; do not post base/savings. If amount>=required: post base to immutable target escrow; post replenishment (all amount for first init) to savings; create AVAILABLE excess refund for amount-required; mark paid; increment initialization count when applicable; automatic flag records A07 execution. A14 later computes authoritative validN and any floor shortfall.
7. **Debits/credits/transfers.** X02 debits wallet externalRemainder; credits target escrow base, member savings replenishment, refund liability excess/underpay. Underpay: only Q increases. Exact/excess: U/S/Q increase by their splits. B/F increase exactly by externalRemainder; applied credit reduces Q without external flow. No outbound transfer.
8. **Postconditions.** Paid member has provisional target-period coverage unless first init; savings increased by replenishment; excess/underpay is AVAILABLE, not paid. Unpaid-invalid rules apply at A14 after underpay/failure. No duplicate payment possible.
9. **Events.** E-A06 `PremiumPaid` or `PaymentRejected`; `SavingsCredited`, `RefundCredited`, `MemberStatusChanged` as applicable; E-AP01 on allowance observation.
10. **Errors/revert/credit.** Token/balance/allowance failure, false return or short delta reverts TRANSFER_FAILED with no credit. Wrong window/state/member/already paid reverts respective error. Underpayment is successful with full refund credit and unpaid status. Overpayment succeeds with only excess credited.
11. **Repeat/conflict/replay.** One paid record/member/period. Exact nonce/hash replay returns receipt; different repeat reverts ALREADY_PAID. Failed underpay may be retried with exact amount and a new nonce while window open. A07 is consumed once. A19 may withdraw underpay credit but does not restore payment eligibility after close.
12. **Atomicity/retry.** Pull, delta check, credits, escrow/savings writes and events commit together. Any failure rolls all back; prior AP01 remains. Retry after funds/allowance/quote refresh. UI reconciles nonce/hash/E-A06 after dropped/replaced transaction.
13. **UI flow/reads/events/notifications.** F-A06/S05: quote base/top-up/total, wallet credit selection, balance/allowance, coverage caveat, separate approval; reads R02/R03/R04/R08/R10. E-A06 updates S05/S13; notify member, secretary on failure; notification acknowledgment not required.
14. **Examples/boundaries.** Required 1,237: pay 1,236 → Q+1,236, unpaid; pay 1,240 → base/top-up funded and Q+3. First init required 110 → savings 110, escrow 0, no coverage. Applying same-member credit 100 to amount 200 pulls only 100. Token short delta reverts all state and creates no refund.

### A07 authorizeAutopay

1. **Identity, purpose, authority.** A07 / authorizeAutopay creates a period-specific permissionless payment mandate. Authority: `[OD]` §8; `[D2]` payment-default note; SEC-03–SEC-07.
2. **Actors and targets.** UI actor/signer: member. Later caller: any executor through A30/lazy sync/A06. Target: TandaPay. Asset sender remains member wallet. No funds move at authorization; zero native value.
3. **Proposed signature.** `authorizeAutopay(uint256 periodId,uint256 maxAmount,uint256 nonce,uint256 deadline,bytes calldata memberSignature)`. maxAmount>0 minor units and is a cap, not the charge; deadline≤Stage 1 end. EIP-712 binds member, token, period, cap, nonce, deadline. AP01 separately approves cap or exact expected pull.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; target period's Stage 1 must not have closed. Member active/eligible return. Authorization may be made before Stage 1. Terminated/freeze/halt forbidden.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; recover member signer; domain/member/token/period valid; nonce current; deadline valid; cap>0; no executed mandate for member/period; replacement allowed only before execution. Approval is not required to store mandate but is required for later pull.
6. **Transition steps.** Snapshot existing mandate/nonce. Store period, cap, deadline, authorization epoch and token; consume nonce; replace prior unexecuted mandate for same period. No balance or coverage change. At Stage 1 opening/lazy sync compute Q; if Q≤cap and funds/allowance suffice execute A06 for exactly Q and mark mandate executed; otherwise emit PremiumPaymentFailed and leave unpaid for A14.
7. **Debits/credits/transfers.** Authorization: none. Execution: X02 from member wallet for exact Q minus applied same-member credit under ACC-04; never pulls unused cap. No outbound transfer.
8. **Postconditions.** Stored mandate can execute while app offline/uninstalled. Success has ordinary A06 postconditions; failure is ordinary nonpayment. Mandate cannot execute twice or after expiry/close.
9. **Events.** E-A07 `AutopayAuthorized`; later E-A06 automatic=true or `PremiumPaymentFailed(memberId,periodId,reason)`; E-AP01 when allowance observed.
10. **Errors/revert/credit.** Invalid signer/domain/nonce/expiry/cap/state reverts without mandate. Execution transfer failure is recorded as failed autopay without a refund because no assets moved; if a pull itself reverts, no payment state survives. Underpayment is not applicable to automatic exact-Q execution.
11. **Repeat/conflict/replay.** Same signed payload returns receipt; new nonce replaces only unexecuted mandate. Executed mandate cannot be replaced/replayed. Token allowance revocation is separate and causes execution failure, not mandate revocation. A09 is unrelated.
12. **Atomicity/retry.** Authorization storage atomic. Execution uses A06 atomicity; failure leaves mandate unconsumed until close, then nonpayment classification. Retry manual A06 while window open. Reconcile via R03/R10/E-A07/E-A06.
13. **UI flow/reads/events/notifications.** F-A07/S06: target period, cap, estimated Q, expiry, allowance, offline behavior, separate approval then mandate; reads R02/R03/R04/R10. E-A07 shows authorized; later payment/failure notifies member/secretary.
14. **Examples/boundaries.** Cap 200, Q 167.5 → pull exactly 167.5; unused allowance is not refund. Q 201>cap → autopay fails and member may become unpaid-invalid. Offline app does not prevent permissionless execution. Executed replay cannot pull twice.

### A08 authorizeAutoFinalize

1. **Identity, purpose, authority.** A08 / authorizeAutoFinalize signs advance consent for inaction at Stage 3 close. Authority: `[OD]` §8; `[D2]` teal note; CLM-04.
2. **Actors and targets.** UI actor/signer: covered member. Later caller: A15/A30 or A12 executor. Target: TandaPay. Asset sender: none at authorization; zero value; no token approval.
3. **Proposed signature.** `authorizeAutoFinalize(uint256 nonce,uint256 deadline,bytes calldata memberSignature)`. EIP-712 binds member, action, authorizationEpoch, nonce and deadline. The authorization is standing; A11 snapshots it per whitelist set. No amount is authorized beyond the member's recorded eligible escrow contribution.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; active member; may authorize before a future whitelist. Must remain unexpired at Stage 3 close to apply. It does not override explicit A12/A13.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; recover member; domain/action/member valid; nonce current; deadline future; no terminated status; authorization epoch recorded. A later A09 increments the epoch and revokes auto-finalization for its selected incident period, including an already-frozen snapshot.
6. **Transition steps.** Store authorization epoch/nonce/deadline and standing validity; consume nonce. A11 hashes eligible authorizations into its immutable snapshot as historical evidence. At A15, for each snapshot member without explicit outcome, require the authorization still valid and unrevoked for that incident period at Stage 3 close before calling the A12 finalization transition with explicit=false; then consume authorization once. Re-authorization after A09 uses a new epoch/nonce and is evaluated under the same close-time rule.
7. **Debits/credits/transfers.** Authorization: none. Later finalization only reclassifies eligible U to L once; no external transfer until full-CR A20.
8. **Postconditions.** Member's inaction auto-finalizes only claims in the frozen snapshot and only while authorization remains valid and unrevoked at Stage 3 close. Offline/uninstalled app is equivalent to inaction, not failure. Without valid unrevoked authorization, inaction is abstention and follows CLM-04.
9. **Events.** E-A08 `AutoFinalizeAuthorized`; later E-A12 `ClaimFinalized(explicit=false,authorizationNonce)`.
10. **Errors/revert/credit.** Wrong member/domain/nonce/expiry/state reverts. Missing/expired/revoked authorization cannot be used by A15; no claim funds move and no refund is automatically created until settlement. No credit at authorization.
11. **Repeat/conflict/replay.** Exact replay returns receipt; new nonce rotates standing authorization. A09 effective before Stage 3 close invalidates auto-finalization from both future and already-frozen A11 snapshots for the selected incident period. Explicit A12 consumes outcome and prevents duplicate auto-finalize; A13 prevents it permanently.
12. **Atomicity/retry.** Authorization and nonce atomic. A15 child finalizations and any payout are atomic with the close; failure reverts close. Retry A30/A15 after authorization/transfer issue resolution.
13. **UI flow/reads/events/notifications.** F-A08/S06: explain default finalize, explicit defect right, expiry, offline behavior; reads R03/R06/R09. E-A08 confirms; whitelist/Stage 3 notifications show snapshot status; no acknowledgment prerequisite.
14. **Examples/boundaries.** Authorize March 1; A11 March 10 snapshots it; phone offline through May 4 with no revocation/expiry → A15 emits explicit=false and reserves contribution once. Expiry April 30 makes May 4 auto-finalize unavailable. A13 before close wins and returns all funds instead. A09 on April 20 makes the frozen March 10 snapshot ineligible at May 4 close.

### A09 revokeAutoFinalize

1. **Identity, purpose, authority.** A09 / revokeAutoFinalize withdraws automatic consent for an incident period, including consent captured in a frozen whitelist snapshot; it is not defection. Authority: `[OD]` §8 establishes advance authorization; revocation scope is IC-AUTH-01/CLM-04.
2. **Actors and targets.** UI actor/signer/caller: member. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `revokeAutoFinalize(uint256 incidentPeriodId,uint256 nonce)`. incidentPeriodId selects an S3 incident period; nonce is member nonce. No amount.
4. **Lifecycle/window/membership.** Active member, DEFAULT/FRACTURED or INITIALIZED with a future incident authorization, overlay NONE. Callable before Stage 3 close; after explicit finalize it cannot reverse that outcome; after defection membership is gone.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller=member; nonce current; incident period exists and authorization snapshot not yet consumed; if explicit outcome exists, reject ALREADY_FINALIZED/ALREADY_DEFECTED; if Stage 3 closed, reject WINDOW_CLOSED.
6. **Transition steps.** Snapshot authorization epoch and whitelist snapshots. Increment epoch; mark standing authorization revoked; record an incident-period revocation effective at this transaction's timestamp. Apply it to every A11 snapshot for that incident period, whether already frozen or created later. Preserve the frozen whitelist/claim/evidence/claimant commitment and historical snapshot hash unchanged; alter only auto-finalization eligibility. Consume nonce. No funds move.
7. **Debits/credits/transfers.** None; B/U/S/Q/L unchanged. No external call.
8. **Postconditions.** Inaction for the selected incident period does not auto-finalize at Stage 3 close, even from a frozen A11 snapshot. Eligible base stays in U and follows CLM-04: refundable only if no claim or surplus, otherwise potential IC-04 termination entitlement. Member may A08 re-authorize with new nonce before close or A12 explicitly finalize while the window permits.
9. **Events.** E-A09 `AutoFinalizeRevoked(memberId,incidentPeriodId,nonce,authorizationEpoch)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `WINDOW_CLOSED`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED`, `STALE_NONCE`. Revert only; no credit.
11. **Repeat/conflict/replay.** Exact replay returns receipt. Repeated revocation with new nonce is idempotent in effect but consumes nonce. Re-authorization requires A08. Revocation cannot reverse A12/A13 or a completed A15.
12. **Atomicity/retry.** Epoch/nonce update atomic. Failure changes nothing. Retry after reads; reconcile by E-A09. UI shows frozen versus future claims separately.
13. **UI flow/reads/events/notifications.** F-A09/S06: list frozen and future claims for the incident period whose auto-finalization will be revoked; reads R03/R06/R09; preview abstention and potential termination-reservation consequences. Member signs; E-A09 updates S06/S10 and notifies member.
14. **Examples/boundaries.** Revoke March 20: claims whitelisted March 10 and March 21 both remain frozen/committed but neither auto-finalizes at close. Revoking after A12 reverts ALREADY_FINALIZED. At Stage 3 close revocation reverts WINDOW_CLOSED; lazy-synced A15 auto-finalization already completed is irreversible.

### A10 fileClaimCommitment

1. **Identity, purpose, authority.** A10 / fileClaimCommitment commits a claim and evidence version without publishing sensitive evidence. Authority: `[OD]` §8, §10; `[A1]` 36-day rule; `[A2]` filing; IC-11.
2. **Actors and targets.** UI actor/signer/caller: eligible claimant. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `fileClaimCommitment(uint256 incidentPeriodId,uint64 incidentAt,address[] calldata coClaimants,bytes32 evidenceHash,uint32 evidenceVersion,bytes32 filingHash,uint256 nonce)`. Claimant list includes signer plus unique co-claimant member keys; incidentAt is Unix second; evidenceVersion≥1; hashes nonzero. No asset amount.
4. **Lifecycle/window/membership.** Stage 2A/2B of applicable whitelist period, DEFAULT/FRACTURED, overlay NONE. Signer must have incident-period coverage, including eligible graceful departee. Incidents days 1–3 use that month's whitelist window; later incidents use next month days 1–15, preserving the 36-day maximum. One active claim/claimant/incident period.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller eligible claimant; coverage record matches incidentPeriod; incidentAt inside covered period; applicable filing window open; unique claimant IDs and each eligible; no duplicate active claim; hashes/version valid; nonce current; off-chain filing hash matches uploaded manifest.
6. **Transition steps.** Snapshot claim counter. Allocate claim ID; store FILED/COMMITTED, incident period/time, claimant set, evidence hash/version, filing hash, filer and timestamp. No whitelist, award, reserve or payment. Pre-whitelist revision requires new version/hash and nonce; post-whitelist immutable.
7. **Debits/credits/transfers.** None; all buckets unchanged. Evidence storage is off-chain and not an external contract call.
8. **Postconditions.** Claim is committed and visible to secretary; no entitlement or coverage change. It may be reviewed/whitelisted only by A11. Sensitive evidence remains off-chain.
9. **Events.** E-A10 `ClaimFiled`; revision emits `ClaimCommitmentRevised(claimId,oldHash,newHash,newVersion)`.
10. **Errors/revert/credit.** `CLAIM_NOT_ELIGIBLE`, `WINDOW_CLOSED`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `BAD_AMOUNT`, `STALE_NONCE`. Revert only; no credit.
11. **Repeat/conflict/replay.** Exact replay returns receipt; another active claim by same claimant/incident reverts BAD_AMOUNT. New evidence version before whitelist is allowed with new nonce. Whitelisted evidence cannot be replaced. No on-chain withdrawal in this profile; off-chain withdrawal cannot erase the commitment.
12. **Atomicity/retry.** Commitment/nonce atomic. Off-chain upload may survive dropped transaction; restart matches filingHash before recommit. Failed chain call leaves no claim record.
13. **UI flow/reads/events/notifications.** F-A10/S08: incident, coverage proof, narrative, witnesses, encrypted evidence, consent, co-claimants; reads R02/R03/R06 plus off-chain manifest. Preview public hashes/IDs and no payout promise. Claimant signs; E-A10 notifies claimant/secretary to S09.
14. **Examples/boundaries.** March 20 incident → whitelist by April 15 local end; evidence v1 committed. Incident outside coverage reverts CLAIM_NOT_ELIGIBLE. Duplicate active claim reverts BAD_AMOUNT. Evidence-service outage does not alter existing chain commitment but blocks new verified upload.

### A11 whitelistClaim

1. **Identity, purpose, authority.** A11 / whitelistClaim freezes a committed claim for member finalization. Authority: `[OD]` §8, settled rule 28; `[A3]` secretary 3–62; CLM-02/CLM-03.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `whitelistClaim(uint256 claimId,bytes32 reviewHash,bytes32 writeupHash,bytes32 leaderReviewHash,uint256 nonce)`. Hashes commit off-chain secretary review, write-up and subgroup-leader vibe-check; none is an on-chain vote. No amount.
4. **Lifecycle/window/membership.** Applicable Stage 2A `[day 1,day 16)`, DEFAULT/FRACTURED, overlay NONE. Claim FILED/COMMITTED and eligible; not already whitelisted/rejected. Claimants' coverage and filing window are revalidated.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; Stage 2A open; claim exists/committed; evidence hash/version matches current commitment; claimant set unchanged and eligible; review/write-up/leader hashes nonzero; nonce current; D-02 confirmed profile active; no duplicate whitelist.
6. **Transition steps.** Snapshot claim, authorization epochs, existing whitelist set. Set WHITELISTED; freeze claimants/evidence/review hashes; snapshot eligible A08 authorizations and hash them; add claim to incident period whitelist set; record secretary/time. Do not compute final claimant awards until T-S2B freezes the complete set. No funds move.
7. **Debits/credits/transfers.** None; B/U/S/Q/L unchanged. No external call; off-chain review is not contract-executed.
8. **Postconditions.** Claim enters Stage 3 response set; A08 snapshot commitment and frozen claim fields are immutable historical evidence, but A15 still checks later A09 revocation/expiry against auto-finalization eligibility. A12/A13 become available in S3. Multiple claims remain provisional under D-02 until T-S2B. No entitlement is funded yet.
9. **Events.** E-A11 `ClaimWhitelisted` with claim/incident/whitelist periods, claimants, evidence/review hashes, whitelist commitment and authorization snapshot hash.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `WINDOW_CLOSED`, `CLAIM_NOT_ELIGIBLE`, `BAD_AMOUNT`, `STALE_NONCE`, `CLAIM_FUNDING_UNCONFIRMED`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; second whitelist reverts BAD_AMOUNT. Evidence cannot be silently substituted. Missing secretary blocks A11 but not filing/time. No cancellation after whitelist in this profile.
12. **Atomicity/retry.** Claim/snapshot/nonce commit atomically. Failure leaves FILED. Retry with verified packet while S2A open. Reconcile by claim ID/E-A11.
13. **UI flow/reads/events/notifications.** F-A11/S09: review packet, coverage, evidence version, write-up, vibe-check hash, claimant/award explanation; reads R02/R03/R06/R09 and off-chain R13-equivalent evidence service. Secretary signs; E-A11 publishes S07/S10 and notifies eligible members/claimants.
14. **Examples/boundaries.** Claim 7 for March with two claimants is frozen April 15; CR 2,200 yields provisional 1,100 each under one-CR D-02 profile. Call at April 16 00:00 reverts WINDOW_CLOSED. Non secretary reverts WRONG_ROLE. Evidence hash mismatch reverts BAD_AMOUNT with no whitelist.

### A12 finalizeClaim

1. **Identity, purpose, authority.** A12 / finalizeClaim explicitly releases a member's eligible contribution to all frozen claims. Authority: `[OD]` §8; `[A2]` §4; `[D2]`; CLM-04.
2. **Actors and targets.** UI actor/signer: eligible member. Caller: member or executor carrying valid A08. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `finalizeClaim(uint256 incidentPeriodId,uint256[] calldata claimIds,uint256 nonce,bytes calldata autoFinalizeSignature)`. claimIds must be a nonempty subset of the frozen whitelist set; canonical call lists all. Direct member signature uses empty autoFinalizeSignature; delegated call requires EIP-712 binding member, period, claim IDs hash and nonce. No amount input; reserved amount is derived.
4. **Lifecycle/window/membership.** Stage 3 for incident period, DEFAULT/FRACTURED, overlay NONE. Member covered for incident period, not defected, no prior finalize/defect outcome. A08 delegation only for snapshot-authorized member with no explicit outcome.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; Stage 3 open; caller/authorization authenticates member; incident coverage valid; every claim ID whitelisted/frozen; no prior outcome; nonce current; derived eligible contribution>0; full claim funding not required to record consent.
6. **Transition steps.** Snapshot member contribution, claim set and L. Mark FINALIZED_EXPLICIT or AUTOMATIC once for member/period. Move eligible LastMonth base contribution from U to L once, allocating its claim weights by the frozen set without duplicating the contribution. Record each claim response. Consume nonce/authorization. Do not transfer to claimant.
7. **Debits/credits/transfers.** Debit named LastMonth U; credit L by exact eligible contribution. No external transfer; B/F/O unchanged.
8. **Postconditions.** Member cannot later A13 for the period; automatic finalization will not duplicate. Claim funding may still be short and requires savings/secretary cure. Multiple listed claims share the one contribution.
9. **Events.** E-A12 `ClaimFinalized(claimIds,memberId,incidentPeriodId,explicit,authorizationNonce,reservedAmount)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `WINDOW_CLOSED`, `STATE_FORBIDDEN`, `CLAIM_NOT_WHITELISTED`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED`, `INVALID_SIGNATURE`, `STALE_NONCE`, `BAD_AMOUNT`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; another finalize reverts ALREADY_FINALIZED; later defect reverts same. A13 that already succeeded makes A12 revert ALREADY_DEFECTED. A09 cannot reverse explicit finalization.
12. **Atomicity/retry.** Response/reserve/nonce atomic. Any failure leaves contribution in U. Retry while S3 open or through A15 only for a valid, unexpired, unrevoked A08. Reconcile by member/period/E-A12.
13. **UI flow/reads/events/notifications.** F-A12/S10: claim/evidence hash, CR/awards, member contribution, irreversible warning, full-funding requirement; reads R02/R03/R04/R06. Member signs; E-A12 updates S10 and disables defect for that member.
14. **Examples/boundaries.** Member with 100 contribution finalizes two claims: U-100,L+100 total, not L+200. A13 afterward reverts ALREADY_FINALIZED. Delegated replay without valid A08 reverts INVALID_SIGNATURE. A12 after S3 close reverts WINDOW_CLOSED unless A15 itself is materializing a valid snapshot.

### A13 defect

1. **Identity, purpose, authority.** A13 / defect irrevocably exits and immediately returns all funds, creating cause-coded shortfalls. Authority: `[OD]` §3, §5, §8; `[PTD]` §7; `[D3]`; MEM-04, ACC-06/07.
2. **Actors and targets.** UI actor/signer: covered or affected paid-invalid member. Caller: member only. Target: TandaPay. Asset sender: community contract to defector's registered key via X05. Native value zero; no approval.
3. **Proposed signature.** `defect(uint256 incidentPeriodId,uint256[] calldata claimIds,uint256 nonce)`. claimIds must identify at least one frozen whitelisted claim for the incident period; defect applies to all claims, not selective claims. No amount input; refund and shortfalls are derived.
4. **Lifecycle/window/membership.** Stage 3 `[next month day 1,day 4)`, DEFAULT/FRACTURED, overlay NONE. Member covered for incident period or paid-invalid from affected old subgroup; not already finalized/defected. No notice/leader acknowledgment. Pay-then-defect after Stage 1 payment is allowed.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; S3 open; caller=member; incident coverage/affected status; frozen whitelist nonempty; no prior outcome; nonce current; snapshot all owned escrow contributions, savings and refund credits; compute subgroup remaining count and both shortfalls; verify contract can pay total; reserve nonce/outcome before external call.
6. **Transition steps.** Remove member from active roster and mark DEFECTOR. Debit all funded Current/Next/LastMonth contributions, savings and refund credits; create same-transaction X05 total. For every affected escrow create DEFECTOR shortfall for the withdrawn contribution, including both premium and claim escrow for pay-then-defect. If old subgroup falls below four, invalidate it immediately, mark remaining paid members PAID_INVALID, move their premium to HELD refunds and create PAID_INVALID community-wide shortfall. Allocate each shortfall by ACC-05/06/07; residual belongs to secretary. Reset recovery stable count to zero; increment incident defector count once; evaluate D-01 using explicit configured denominator and `count*100>=denominator*12`. Only if both LastMonth claim and Next/Current premium contributions were withdrawn, start PTD deadline at min(A13+86,400s, earlier active termination boundary); otherwise ordinary A15 claim-halt timing applies.
7. **Debits/credits/transfers.** X05 pushes total = all member-owned U contributions + S + Q. Then X06 moves subgroup/community savings to affected escrows and paid-invalid premiums from U to Q. B/O increase/decrease exactly by pushed total; F unchanged. Claim payout cannot precede this push.
8. **Postconditions.** Member permanently out with zero balances and no A19 credit for pushed funds. Shortfalls are OPEN/CURED with exact residuals/deadlines; paid-invalid members have no coverage and held refunds. PTD requires both affected escrows cured; ordinary claim shortfall uses S3-close halt rules. Fracture result is conditional only on D-01 denominator.
9. **Events.** E-A13 `MemberDefected`; `RefundPaid`, `ShortfallCreated`, `SavingsDebited`, `SubgroupInvalidated`, `MemberStatusChanged`, `RefundCredited`, `FractureEntered`, and PTD cure-start child event.
10. **Errors/revert/credit.** Wrong window/state/member/outcome reverts respective error. X05 false/revert/short delta reverts TRANSFER_FAILED and every debit/status/shortfall/fracture effect. No separate refund credit survives a failed push. D-01 missing configuration reverts CONFIG_REQUIRED before funds move.
11. **Repeat/conflict/replay.** Exact replay returns stored receipt; second defect reverts ALREADY_DEFECTED. A12 after defect reverts ALREADY_DEFECTED; A13 after finalize reverts ALREADY_FINALIZED. No cancellation/rejoin. Sequential defects see savings already debited by earlier defects; refunds need not be equal.
12. **Atomicity/retry.** Push, all ledger writes, allocations, statuses and events are one transaction. Failure leaves membership/funds untouched. Retry only after recipient/token issue resolved and window still open. UI reconciles member/period nonce and E-A13.
13. **UI flow/reads/events/notifications.** F-A13/S10: irreversible warning, exact immediate transfer breakdown, both escrow shortfalls, subgroup/paid-invalid effects, D-01 status, cure deadline; reads R02/R03/R04/R05/R06/R07/R08. Member signs; E-A13 notifies defector, old subgroup, community and secretary. Notification is not acknowledgment.
14. **Examples/boundaries.** Member with March premium 100, April premium 100, savings 120 receives 320 immediately; two 100 DEFECTOR shortfalls arise. If four subgroup members each have 120, each shortfall debits 25, total 50 each. One cured/one uncured at PTD deadline still terminates. A13 at day 4 00:00 reverts WINDOW_CLOSED. Failed X05 reverts everything.

### A14 closePremiumWindow

1. **Identity, purpose, authority.** A14 / closePremiumWindow materializes due Stage 1 close, membership classification and premium funding. Authority: `[OD]` §1–§4, §11; `[A1]`; TIME-03, ACC-03–07.
2. **Actors and targets.** UI actor: any member/keeper. Signer/caller: any address. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `closePremiumWindow(uint256 periodId)`. periodId names the Stage 2 month whose Stage 1 ends at local day 1 00:00. No amount.
4. **Lifecycle/window/membership.** Due and unmaterialized T-S1-close only; underlying DEFAULT/FRACTURED or initialization close. Not discretionary; lazy sync may already have applied it. Evaluates all paid/unpaid members and 4–7 subgroup counts for the immutable period.
5. **Ordered preconditions/authorization.** Lazy sync through timestamp; if already closed return NOTHING_DUE/receipt; require timestamp≥Stage 1 end; require not terminated; snapshot paid records, projected/actual subgroup rosters, savings, escrow and CR; no role check.
6. **Transition steps.** Freeze paid roster. Mark nonpayers UNPAID_INVALID; outside fracture increment consecutive misses and remove as QUIT on second miss, in fracture mark QUIT on first miss and reset recovery. Count paid members per subgroup; mark <4 invalid and paid members PAID_INVALID; move their premiums to HELD refunds. If validN=0, do not divide by zero: no member is covered, the unpaid premium obligation is the full CR, no valid-community savings are eligible, and the secretary owns the full residual; this is not an independent zero-valid termination trigger. Otherwise compute missing-base and paid-invalid shortfalls. Process by ACC-07; allocate community-wide savings excluding paid-invalid for next-escrow burdens. Compare escrow eligible balance with locked CR. If short, set PREMIUM_FREEZE and deadline=close+86,400s; otherwise NONE. Materialize month handoff/T-S2A due at same instant in canonical order. Record close receipt.
7. **Debits/credits/transfers.** X06 only: savings → escrow for cures; premium escrow → HELD refund Q for paid-invalid. Removed QUIT savings/non-claim funds become refund credits under exit rules. No external transfer; B/F/O unchanged.
8. **Postconditions.** Period coverage statuses immutable; validN authoritative; shortfalls/residuals exact; freeze active if CR short. No member business action during freeze except already-available A19. Deadline expiry may terminate.
9. **Events.** E-A14 `PremiumWindowClosed`; `MemberStatusChanged`, `SubgroupInvalidated`, `RefundCredited`, `ShortfallCreated`, `SavingsDebited`, `MemberQuit` for second miss, `Fracture` reset child where applicable; E-T01/E-T04 as due.
10. **Errors/revert/credit.** Early call returns NOTHING_DUE or reverts WINDOW_NOT_OPEN; terminated/bad period reverts. Accounting invariant failure reverts entire close. No transfer failure because X06 is internal. No credit is created by a reverted call.
11. **Repeat/conflict/replay.** Idempotent by period; repeated call returns stored summary/NOTHING_DUE and never reallocates. A30/any mutating call may have performed it. A06 cannot reopen a closed window.
12. **Atomicity/retry.** Classifications, refunds, allocations and overlay commit together. Failure leaves close unmaterialized. Any later A30/A14 catches up from original effective time. UI reads due preview before gas-sponsored submission.
13. **UI flow/reads/events/notifications.** F-A14/S17: preview every status, debit, held refund, shortfall and deadline; reads R02/R03/R04/R05/R07/R08. Anyone signs; E-A14 updates S01/S11/S13 and notifies affected members/secretary/leaders.
14. **Examples/boundaries.** CR 1,600, 16 paid but aggregate base 1,590 → shortfall 10; water-fill debits 1 from lowest ten eligible IDs, escrow 1,600. Two nonpayers in a five-member subgroup leave three paid → those three become PAID_INVALID with HELD premiums and community-wide burden. Repeat A14 creates no second debit. If residual remains, freeze deadline is exactly close+24 elapsed hours.

### A15 closeStage3

1. **Identity, purpose, authority.** A15 / closeStage3 freezes member outcomes, settles claims/refunds and evaluates recovery. Authority: `[OD]` §1, §5–§8; `[PTD]` §7; CLM-05/06, TIME-04/05.
2. **Actors and targets.** UI actor: any member/keeper. Signer/caller: any address. Target: TandaPay. Asset sender: contract only if fully funded X04 payout is due. Zero native value; no approval.
3. **Proposed signature.** `closeStage3(uint256 incidentPeriodId)`. Names the incident month whose Stage 3 ends at following month day 4 00:00. No amount.
4. **Lifecycle/window/membership.** Due/unmaterialized T-S3-close only, DEFAULT/FRACTURED. Uses frozen whitelist and incident-period coverage, not current membership. A13 effects already committed remain final. No new member responses after close.
5. **Ordered preconditions/authorization.** Lazy sync; if already closed return receipt/NOTHING_DUE; require timestamp≥S3 end; not terminated; snapshot A08 snapshot, explicit outcomes, defectors, claimant set, LastMonth U/L, shortfalls, savings, refund queues and stable-period history; D-02 confirmed.
6. **Transition steps.** Apply A12 explicit=false only for each snapshot nonresponder whose A08 is valid, unexpired and unrevoked for the incident period at close. Mark revoked/expired/unauthorized nonresponders ABSTAINED, never FINALIZED; leave their eligible base in U. Freeze outcomes. Process any remaining cause-coded shortfalls in ACC-07 order. If whitelist nonempty, compute provisional one-CR unique-claimant awards and let E be attributable eligible U plus unpaid L. If E covers full CR, normalize each claim's existing L to at most its award, move any required U→L reserve shortfall by ascending claim ID, refund only E-CR post-award surplus pro rata by eligible base contribution (lowest member ID residue, TIME-04 availability/queue status), mark awards paid and execute X04 atomically. This settlement reserve does not change an abstainer's outcome. Otherwise set CLAIM_HALT with deadline=S3 close+259,200s, unless active PTD imposes earlier 86,400s deadline. Do not refund any contribution from an underfunded claim escrow; retain all eligible U for cure or IC-04 reservation. If no claim, create normal refunds for the entire unallocated pool to nondefector covered members; outside fracture mark AVAILABLE at day 4, in fracture QUEUED with N-3 maturity. Release due N-3 tranches. Evaluate stable period: quit/defection already reset; abstention alone does not reset; otherwise increment; third stable completion invokes A32 recovery/flush. Materialize same-instant day-4 effects.
7. **Debits/credits/transfers.** Valid auto-finalize U→L; abstainer U remains U while underfunded, or only the needed settlement reserve moves U→L once fully funded. Savings cures S→U; no-claim or post-award surplus U→Q. Funded payout L→external via X04, reducing B/increasing O. No partial payout; if any X04 fails the entire close reverts.
8. **Postconditions.** Exactly one outcome per eligible member; abstainers are not finalized and retain no refund right to underfunded claim escrow. Claim PAID only if full CR delivered, otherwise halt/PTD obligation with exact residual/deadline and U potential entitlement preserved for IC-04. Refunds are credits with correct availability. Recovery may set DEFAULT and flush queues; no duplicate release.
9. **Events.** E-A15 `Stage3Closed`; E-A12 explicit=false; `ShortfallCreated/Cured`, `SavingsDebited`, E-A20/`ClaimPaid`, `RefundCredited/StatusChanged`, E-T05/E-T06, E-A32/E-T07 as due.
10. **Errors/revert/credit.** Early/duplicate returns NOTHING_DUE; bad state/period/D-02 reverts. Unfunded claim does not revert the close; it creates halt. Any transfer failure reverts entire close including auto-finalization/refunds. No partial paid state or refund survives.
11. **Repeat/conflict/replay.** Idempotent by incident period. A30/any call may have closed it. A12/A13 after close revert WINDOW_CLOSED. A20 may retry a funded unpaid award after a prior failed close, but cannot pay an unfunded award.
12. **Atomicity/retry.** Outcomes, allocations, refunds, recovery and all payouts commit together. On failure nothing closes; retry A30/A15 after token issue resolution. Reconcile by incident period/E-A15/E-A20.
13. **UI flow/reads/events/notifications.** F-A15/S17: preview auto-finalizations, abstentions, defector effects, awards, shortfall/deadline, refunds and recovery; reads R02/R03/R04/R05/R06/R07/R08. Anyone signs; events update S07/S10/S13/S17 and notify all affected parties.
14. **Examples/boundaries.** CR 1,001 with three unique claimants → 334/334/333, all paid only if 1,001 reserved. CR 1,600 with only 1,508 finalized and no cure → CLAIM_HALT, no partial 1,508 active-cycle payout. If a revoked member's 100 remains in U, total E=1,608 and L=1,508: the claim is fully funded, so settlement reserves the needed 92 from U without finalizing the member, pays 1,600, and refunds only the 8 post-award surplus. If E were only 1,508, all eligible U would remain reserved for cure/IC-04 with no member refund around the claimant. No claim outside fracture → 16 credits of 100 AVAILABLE at day 4. In fracture same credits queue to N-3. One claimant transfer failure reverts every payout.

### A16 injectShortfall

1. **Identity, purpose, authority.** A16 / injectShortfall lets only the secretary cure exact residual shortfalls. Authority: `[OD]` §4; `[D1]` 140–170; IC-10; ACC-09.
2. **Actors and targets.** UI actor/signer: current secretary. Caller: secretary. Target: TandaPay. Asset sender: secretary wallet via configured token. Zero native value; AP01 approval required.
3. **Proposed signature.** `injectShortfall(uint256[] calldata shortfallIds,uint256[] calldata amounts,uint256 nonce)`. Arrays have equal nonzero length, unique IDs, ascending priority; each amount equals current residual at execution. No over-injection. EIP-712/direct secretary signature binds IDs/amounts/nonce.
4. **Lifecycle/window/membership.** Only active PREMIUM_FREEZE, CLAIM_HALT, or PTD cure; DEFAULT/FRACTURED; before applicable deadline. Not speculative, not in ordinary S1/S2, not terminated. Role handover changes signer but never deadline.
5. **Ordered preconditions/authorization.** Lazy sync through timestamp, which terminates first if deadline reached; secretary; overlay/cure active; every ID OPEN and in selected priority; amount equals residual; aggregate balance/allowance sufficient; nonce current; no duplicate selected ID; exact token supported.
6. **Transition steps.** Snapshot residuals/deadlines/escrows. Consume nonce and mark cures in progress. X07 pulls aggregate exact amount with delta check. Credit each named immutable escrow, mark corresponding shortfall CURED, record non-refundable gift/inflow. Recompute all obligations in ACC-07 order; if all blocking shortfalls cured, clear overlay. If claim now has attributable eligible U plus unpaid L≥CR, apply A15's funded-claim branch: normalize claim L to awards, reserve needed U→L without changing abstainer outcomes, refund only post-award surplus, and invoke full X04 payout. If any residual remains, retain overlay/deadline and all eligible U potential entitlement.
7. **Debits/credits/transfers.** X07 debits secretary wallet; credits named U. B/F increase by aggregate. Savings are not debited again. Subsequent X04 reduces L/B and increases O. Injection creates no secretary liability/debt.
8. **Postconditions.** Selected residuals zero; no overfunding credit to secretary. All-cured state clears only the relevant overlay. Claim paid only in full. Missed deadline still terminates; handover/absence grants no extension.
9. **Events.** E-A16 `SecretaryInjected`; `ShortfallCured`, overlay-ended E-T08/E-T09/E-T10, E-A20 if payout; E-AP01 allowance observation.
10. **Errors/revert/credit.** Wrong role/state/deadline/amount/ID reverts respective error. Token false/revert/short delta reverts TRANSFER_FAILED and all cures. No refund or debt is created on failure. Over-injection reverts BAD_AMOUNT.
11. **Repeat/conflict/replay.** Exact replay returns receipt; repeat after cure finds no OPEN residual and returns existing result/NOTHING_DUE, never pulls again. Different amount with consumed nonce reverts STALE_NONCE. A22/role actions cannot cancel a cure.
12. **Atomicity/retry.** Pull, allocations, overlay and payout commit together. Failure leaves residual/deadline unchanged. Retry with exact refreshed residual before deadline; after deadline A31 wins.
13. **UI flow/reads/events/notifications.** F-A16/S12: residual, cause, immutable escrow, local/UTC deadline, balance/allowance, no-refund gift warning, separate approval; reads R02/R04/R07/R09/R10. Secretary signs; E-A16 notifies secretary/members/claimant.
14. **Examples/boundaries.** Residual 92: approve/inject 92; claim escrow reaches 1,600 and A20 pays 1,600. Inject 93 reverts BAD_AMOUNT. At deadline exactly, lazy sync terminates before A16. If one of two PTD residuals remains, overlay remains and termination occurs at PTD deadline.

### A17 declareGracefulExit

1. **Identity, purpose, authority.** A17 / declareGracefulExit records notice-based exit preserving final-period coverage and claim rights. Authority: `[OD]` §10; `[D1]` node 112; MEM-05; IC-09.
2. **Actors and targets.** UI actor/signer/caller: member. Target: TandaPay. Asset sender: none at declaration; zero value; no approval.
3. **Proposed signature.** `declareGracefulExit(uint256 finalPeriodId,uint256 nonce)`. finalPeriodId is the last period for which member will pay and be covered; nonce is member nonce. No amount; premium is separately paid by A06.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; active member not already exiting. Notice local calendar date≤finalPeriod Stage1Start local date−15 calendar days; comparison is by local date, while the stored timestamp is Unix time. Projected subgroup after departure remains 4–7. Effective after final period's Stage 3 settlement, not at declaration.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller=member; nonce current; final period exists and is next eligible coverage period; notice deadline met; subgroup projected size valid; no existing exit; final premium paid or still payable in its Stage 1; no unresolved action that makes exit invalid.
6. **Transition steps.** Store EXITING, finalPeriodId, notice time and effectiveAt=final period S3 close. Do not remove member or move funds. Member pays final premium through A06. At effective A30/A15, after final claim settlement and savings debits, revalidate final-premium payment and subgroup size; on failure apply ordinary unpaid-invalid/quit rules instead. On success mark GRACEFUL_EXITED, remove from future denominators, release all queued/held refunds to AVAILABLE, return remaining savings to refund credit, preserve final-period claim eligibility and pledge. Do not reset recovery.
7. **Debits/credits/transfers.** Declaration: none. Effectiveness: U/Q/S internal reclassification to member refund liabilities as applicable; no push. B/F/O unchanged. A19 later performs X03.
8. **Postconditions.** Final period coverage remains if paid/valid; member may file for incidents in it and must finalize/defect on claims finalized while member. Exit creates no shortfall. All queued refunds become AVAILABLE at effectiveness. Future membership/denominator excludes member.
9. **Events.** E-A17 `GracefulExitDeclared`; later `GracefulExitEffective`, `RefundStatusChanged`, `RefundCredited`, `MemberStatusChanged`.
10. **Errors/revert/credit.** Late notice, invalid subgroup size, overlay, wrong member/period, duplicate exit or unpaid final premium at effectiveness rejects. Declaration failure creates no credit. Missed final premium follows ordinary unpaid-invalid rules; no silent graceful conversion.
11. **Repeat/conflict/replay.** Exact replay returns receipt; changing final period requires a new nonce before effectiveness and revalidation. Effective exit cannot be cancelled/reversed. A18/A13 before effectiveness follow their own irreversible rules.
12. **Atomicity/retry.** Declaration atomic; effectiveness and final settlement atomic. Failed declaration changes nothing. Retry after correcting timing/assignment while window permits. UI reconciles notice by member/finalPeriod/E-A17.
13. **UI flow/reads/events/notifications.** F-A17/S14: notice deadline, final period, premium status, subgroup after exit, retained claim right, refund release time; reads R02/R03/R04/R05/R08. Member signs; E-A17 notifies member/leader/secretary; E-A17 effectiveness opens S13.
14. **Examples/boundaries.** Notice Feb 10 for Stage 1 Feb 26 is >15 days; subgroup 6→5 valid; final premium paid; exit effective Apr 4 with old queue 200+final premium 100+savings 120=420 credit. Subgroup 4→3 reverts INVALID_SUBGROUP_SIZE. Missing final premium at effectiveness prevents graceful exit and applies ordinary rules.

### A18 quit

1. **Identity, purpose, authority.** A18 / quit performs non-graceful departure and returns non-claim funds. Authority: `[OD]` §5–§7, §11; MEM-06; IC-09. Advocate forced removal is delegated IC-ROLE-03.
2. **Actors and targets.** UI actor: member; Advocate for evidence-backed removal variant. Signer/caller: member or current Advocate. Target: TandaPay. Asset sender: none; refunds are credits pulled later. Zero value; no approval.
3. **Proposed signatures.** `quit(uint256 periodId,uint256 nonce)`; Advocate variant `removeMember(uint256 memberId,bytes32 evidenceHash,uint256 nonce)`. periodId is current named period; evidenceHash is nonzero for forced removal. No amount input.
4. **Lifecycle/window/membership.** DEFAULT/FRACTURED, overlay NONE, ordinary window including S3 only if no unresolved whitelisted-claim finalize/defect choice; then A12/A13 must be used. Member may be active, unpaid-invalid, paid-invalid or exiting. Terminated/freeze/halt forbidden.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; authenticate member or Advocate; not terminated; membership exists; no S3 unresolved choice; for removal evidence hash valid; snapshot all funds, claimant-owed amounts, subgroup and recovery state.
6. **Transition steps.** Mark QUIT/REMOVED; remove from active subgroup. Reset recovery stable count to zero. If subgroup falls below four, mark remaining paid members PAID_INVALID and create community-wide paid-invalid shortfall. Return savings and all non-claim escrow/refund funds to member AVAILABLE credits; flush queued refunds. Funds owed to a claimant are not refunded. Allocate resulting shortfalls by ACC-06/07. Record removal evidence for Advocate variant. No automatic transfer.
7. **Debits/credits/transfers.** Internal S/U/Q reclassification to member refund liabilities; savings cures S→U where required. No external call in A18; B/F/O unchanged. A19/X03 delivers later.
8. **Postconditions.** Membership permanently ended for this instance; recovery reset; subgroup consequences applied; exact refund credits itemized. Eligible claim-owed premiums remain U potential entitlement until funded settlement or IC-04 termination reservation; they are not refunded to the quitting member. Paid-invalid status itself did not reset recovery, but A18 quit does.
9. **Events.** E-A18 `MemberQuit` or `MemberRemoved`; `MemberStatusChanged`, `RefundCredited/StatusChanged`, `SubgroupInvalidated`, `ShortfallCreated`, `SavingsDebited`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `HALTED`, `FROZEN`, `BAD_ADDRESS`, `STALE_NONCE`, or S3 conflict. Revert only. A zero returnable amount is a valid outcome with explanatory UI, not a failed withdrawal.
11. **Repeat/conflict/replay.** Exact replay returns receipt; repeat quit/removal reverts NOT_MEMBER or returns receipt. No cancellation/rejoin. A13/A12 outcomes take precedence in unresolved S3.
12. **Atomicity/retry.** Status, subgroup, allocations and credits commit together. Failure changes nothing. Retry after reads; reconcile member/period/E-A18. Forced removal evidence is on-chain hash only.
13. **UI flow/reads/events/notifications.** F-A18/S14 and S03: funds by source, claim exclusions, subgroup effects, recovery reset, evidence for removal; reads R02/R03/R04/R05/R07/R08/R09. Member/Advocate signs; E-A18 notifies member/leader/secretary and opens S13.
14. **Examples/boundaries.** Member with savings 50 and queued refund 20, no claim obligation → AVAILABLE credit 70; recovery resets; A19 later transfers 70. Quit during unresolved S3 reverts and UI routes to A12/A13. Advocate removal without evidenceHash reverts BAD_ADDRESS. Claim-owed premium is excluded from refund.

### A19 withdrawRefund

1. **Identity, purpose, authority.** A19 / withdrawRefund pulls mature refund credits. Authority: `[OD]` §5, §7; `[A1]` day 4; `[S9]` `withdrawRefund` evidence; IC-09.
2. **Actors and targets.** UI actor/signer/caller: registered credit owner. Gas sponsorship off-chain does not change caller or recipient. Target: TandaPay. Caller must be the registered owner; an ordinary relayer cannot substitute its address. Asset sender: contract to owner via X03. Zero native value; no approval. Gas sponsorship off-chain grants no authority.
3. **Proposed signature.** `withdrawRefund(uint256[] calldata refundIds,uint256 expectedTotal)`. IDs unique, nonzero, owned by caller, AVAILABLE; expectedTotal equals sum exactly. No negative/zero selection.
4. **Lifecycle/window/membership.** Any active base or TERMINATED; no calendar window. PF permits already-AVAILABLE credits only; CH blocks withdrawal until claimant paid. HELD/QUEUED/PAID credits unavailable. Defector X05 credits cannot be selected again.
5. **Ordered preconditions/authorization.** Lazy sync; caller=registered owner; base allows withdrawal; overlay permits; every ID exists/owned/AVAILABLE; expectedTotal>0 and exact; contract has sufficient B; recipient key current; reentrancy lock available.
6. **Transition steps.** Sort selected IDs ascending. Snapshot amounts/status. Verify total. Mark all selected credits consumed/PAID-in-progress before external call. X03 transfers exact total to owner and verifies recipient delta. On success store PAID and receipt. On failure EVM revert restores all statuses.
7. **Debits/credits/transfers.** Debit Q by total; X03 debits B and credits recipient; O increases total. U/S/L unchanged. No double-counted escrow amount.
8. **Postconditions.** Selected credits PAID exactly once; owner receives tokens; remaining credits retain original status/maturity. No coverage/savings effect.
9. **Events.** E-A19 `RefundWithdrawn(refundIds,memberId,amount,recipient)`.
10. **Errors/revert/credit.** `ZERO_REFUND`, `ALREADY_WITHDRAWN`, `BAD_AMOUNT`, `WRONG_ROLE`, `HALTED`, `STATE_FORBIDDEN`, `TRANSFER_FAILED`. All revert; no new credit. Failed transfer leaves original AVAILABLE credits intact.
11. **Repeat/conflict/replay.** Exact replay returns receipt; later selection of paid IDs reverts ZERO_REFUND/ALREADY_WITHDRAWN. Partial overlap with new IDs is allowed only for still-AVAILABLE IDs and exact total. Oldest-ID priority applies when a withdrawal requests “all available”; explicit selection remains auditable.
12. **Atomicity/retry.** All marks and one transfer commit together. Failure restores credits. Retry after recipient/token issue resolution. Another device's success is discovered by R08/E-A19.
13. **UI flow/reads/events/notifications.** F-A19/S13/S18: list IDs, class, source period, status, hold/maturity, total and recipient; reads R02/R03/R08/R10. Owner signs; E-A19 updates receipt/history and notifies owner.
14. **Examples/boundaries.** AVAILABLE 100 → transfer 100, Q/B-100,O+100; replay reverts ZERO_REFUND. ExpectedTotal 100 with available 99 reverts BAD_AMOUNT. QUEUED credit reverts before transfer. Transfer failure reverts PAID mark and credit remains AVAILABLE.

### A20 claimPayout

1. **Identity, purpose, authority.** A20 / claimPayout pays a fully funded incident-period award or termination entitlement. Authority: `[OD]` §7–§8; `[A4]` awards; CLM-03/05/07; IC-03/04.
2. **Actors and targets.** UI actor: claimant/keeper. Signer/caller: any address. Target: TandaPay. Asset sender: contract; recipients are registered unique claimants. Zero native value; no approval.
3. **Proposed signature.** `claimPayout(uint256 incidentPeriodId)`. No amount input; awards are derived from frozen claimant set and CR or termination reserve. No caller fee or caller beneficiary.
4. **Lifecycle/window/membership.** After A12/A15 finalization and full CR funding, or in TERMINATED for reserved entitlement only. Not during unresolved shortfall. Claimants need not be current members; eligible graceful departee remains payee. One settlement per incident period.
5. **Ordered preconditions/authorization.** Lazy sync; incident period exists; D-02 profile confirmed; claimant set frozen/nonempty; no prior settlement; active cycle requires all required finalizations and full applicable CR reserved; TERMINATED instead requires the exact §5 reserve, including potential abstainer weight, and does not require abstainers to be finalized; no OPEN blocking shortfall; contract B covers total; recipients current keys.
6. **Transition steps.** Snapshot L, awards and recipients. Active cycle: derive floor equal awards plus lowest-ID residue from one CR. Termination: use exact §5 reserved entitlements, never recompute a larger award. Sort claimant IDs ascending. Mark settlement in progress and debit L. For each claimant create consumed entitlement then X04 exact transfer with recipient delta check. Only after all succeed mark claims/awards PAID and settlement complete.
7. **Debits/credits/transfers.** Debit L and B by total awards; credit external claimants; O increases total. U/S/Q unchanged. No reserve is paid twice.
8. **Postconditions.** Every award PAID and delivered, or entire transaction reverted. Active claim requires full CR; termination may pay only already-finalized amount. Caller receives nothing.
9. **Events.** E-A20 `ClaimPaid` per claimant and `ClaimSettlementCompleted(incidentPeriodId,totalAwards)`.
10. **Errors/revert/credit.** `SHORTFALL_OPEN`, `CLAIM_NOT_WHITELISTED`, `ALREADY_PAID_CLAIM`, `STATE_FORBIDDEN`, `BAD_AMOUNT`, `TRANSFER_FAILED`, `CLAIM_FUNDING_UNCONFIRMED`. Revert only; no partial payment/refund.
11. **Repeat/conflict/replay.** Exact replay returns receipt; later call reverts ALREADY_PAID_CLAIM. A16/A15 may have already triggered payout; UI reads settlement state. No cancellation after success.
12. **Atomicity/retry.** All awards/transfers are one transaction. Any recipient failure restores L/B/statuses. Retry after resolving recipient/token condition; award remains funded/unpaid. Reconcile incident period/E-A20.
13. **UI flow/reads/events/notifications.** F-A20/S07/S18: full CR or reserved entitlement, every claimant/key/award, residue, atomic warning; reads R02/R04/R06/R07/R10. Anyone signs; E-A20 notifies claimants/community and shows receipt.
14. **Examples/boundaries.** CR 2,200,000,000, claimants IDs 2/8/11 → 733,333,334 / 733,333,333 / 733,333,333. If only 999 of 1,001 funded, A20 reverts SHORTFALL_OPEN and pays nothing. Termination reserve 1,508 pays exactly 1,508. One failed transfer reverts all three payments.

### A21 scheduleCRChange

1. **Identity, purpose, authority.** A21 / scheduleCRChange signs a delayed future coverage requirement. Authority: `[OD]` §9; `[S1]` CR transaction; CR-01–CR-04.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `scheduleCRChange(uint256 newCR,uint256 nonce,uint256 deadline)`. newCR>0 minor units; nonce secretary nonce; deadline inclusive. Contract derives and stores effectiveAt; caller cannot choose an earlier instant. No amount moves.
4. **Lifecycle/window/membership.** DEFAULT, overlay NONE, any ordinary window; not FRACTURED/TERMINATED. One pending change. Existing period CRs and savings balances remain unchanged.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; not fractured; newCR positive/checked; nonce current/deadline valid; no pending change; snapshot signing month whitelist activity and next Stage 1 starts; compute CR-02 effectiveAt.
6. **Transition steps.** Store change ID, old/new CR, signedAt, effectiveAt, noClaimException flag and secretary. Compute prospective originalPremium/target using current membershipAtCRSet for preview only. Do not alter current CR, escrow requirements, premiums or savings. A30 at effectiveAt cancels if fractured; otherwise applies CR-03 before same-instant quotes.
7. **Debits/credits/transfers.** None; all buckets unchanged. No external call.
8. **Postconditions.** One PENDING change with exact effective instant. Current rights/obligations unchanged. Fracture before effect cancels; A22 may cancel before effect; effective change recomputes future original/target only.
9. **Events.** E-A21 `CRChangeScheduled(changeId,oldCR,newCR,signedAt,effectiveAt,noClaimException)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `BAD_AMOUNT`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, or conflicting pending change. Revert only; no credit.
11. **Repeat/conflict/replay.** Exact replay returns receipt. New change while one pending reverts; cancel/effect first. A22 cannot cancel after effectiveness. App vote is not calldata and cannot authorize on-chain.
12. **Atomicity/retry.** Pending record/nonce atomic. Failure changes nothing. Retry after current whitelist/state read. Reconcile change ID/E-A21.
13. **UI flow/reads/events/notifications.** F-A21/S15: old/new CR, prospective original/target/base, effective local/UTC window, no-claim exception, fracture/cancel conditions, optional off-chain vote; reads R01/R02/R06/R09. Secretary signs; E-A21 notifies all members.
14. **Examples/boundaries.** Sign Mar 10 09:00 for CR 2,400: earliest Mar 25 09:00, first Stage 1 Mar 26 00:00; prospective original 150/target 180 for 16 members. No-claim sign Mar 20 may use Mar 26. Fracture at effect cancels. Nonsecretary reverts WRONG_ROLE.

### A22 cancelCRChange

1. **Identity, purpose, authority.** A22 / cancelCRChange cancels a pending change before effect. Authority: delegated IC-12; `[OD]` §9 establishes fracture veto but older “only fracture” wording is expressly superseded for this implementation choice.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `cancelCRChange(uint256 changeId,uint256 nonce)`. changeId identifies PENDING record; nonce secretary nonce. No amount.
4. **Lifecycle/window/membership.** DEFAULT or FRACTURED, overlay NONE, before effectiveAt; pending change only. Not terminated. Cancellation while fractured is permitted because fracture already prevents effect.
5. **Ordered preconditions/authorization.** Lazy sync through timestamp, which applies/cancels due change first; secretary; active/no overlay; change exists/PENDING; timestamp<effectiveAt; nonce current.
6. **Transition steps.** Snapshot change. Set CANCELLED_BY_SECRETARY with reason/timestamp; clear pending pointer; consume nonce. Do not alter current CR/target/escrows. If A30 already applied at same instant, reject cancellation.
7. **Debits/credits/transfers.** None; B/U/S/Q/L/F/O unchanged. No external call.
8. **Postconditions.** Change can never take effect; old CR remains. Existing period obligations and accrued rights unchanged.
9. **Events.** E-A22 `CRChangeCancelled(changeId,reason=SECRETARY,secretary,timestamp)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `BAD_AMOUNT`, `STALE_NONCE`, `WINDOW_CLOSED` if already effective. Revert only.
11. **Repeat/conflict/replay.** Exact replay/already cancelled returns receipt; no resurrection. Different nonce after cancellation has no pending effect. Effectiveness winning the race cannot be undone.
12. **Atomicity/retry.** Cancellation/nonce atomic. Failure leaves pending change. Retry only before effectiveAt after reads. Reconcile change ID/E-A22/E-T07.
13. **UI flow/reads/events/notifications.** F-A22/S15: change, old/new CR, effective time, irreversible cancellation; reads R01/R02/R09. Secretary signs; E-A22 clears pending badge and notifies members.
14. **Examples/boundaries.** Pending CR 2,500 cancelled Mar 20 → current CR 2,200 remains. Cancellation at effectiveAt loses to A30 and reverts WINDOW_CLOSED. Replaying cancellation does not schedule a new change.

### A23 setSecretarySuccessors

1. **Identity, purpose, authority.** A23 / setSecretarySuccessors maintains ordered succession candidates. Authority: `[A3]` roles; `[S9]` `defineSecretarySuccessorList`; IC-08/ROLE-01.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `setSecretarySuccessors(uint256[] calldata successorMemberIds,uint256 nonce)`. IDs unique, nonzero, active members, ordered. Required count: 2 for community size 12–35, 6 above 35, at least 2 below 12. This is not D-03 minimum size.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, any ordinary window. Not terminated. No funds move.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; nonce current; list count valid; every ID active/unique; pending handover interaction checked.
6. **Transition steps.** Snapshot old list/version. Store new ordered list and increment version. If pending ordinary handover nominee remains listed, preserve it; otherwise cancel pending request and emit HandoverExpired/Cancelled reason LIST_CHANGED. Do not change current secretary, cure clocks or recovery count.
7. **Debits/credits/transfers.** None; all accounting unchanged. No external call.
8. **Postconditions.** New list governs A24/A26 immediately. Current secretary unchanged. No new monetary authority until A25/A26 completes.
9. **Events.** E-A23 `SecretarySuccessorsSet(successorMemberIds,listVersion)`; cancellation child if applicable.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; same list/new nonce is idempotent in effect but increments version. A24/A26 race follows first successful state change. No cancellation of current secretary.
12. **Atomicity/retry.** List/version/nonce atomic. Failure preserves old list. Retry after R03/R09 refresh; reconcile E-A23.
13. **UI flow/reads/events/notifications.** F-A23/S16: ordered candidates/status/count rationale, pending handover effect; reads R03/R09. Secretary signs; E-A23 notifies listed members/secretary.
14. **Examples/boundaries.** 22 members set [S2,S3]; both eligible for handover. Duplicate ID reverts BAD_AMOUNT. Changing list while S2 handover pending cancels request but leaves S1 secretary. No balance changes.

### A24 requestSecretaryHandover

1. **Identity, purpose, authority.** A24 / requestSecretaryHandover starts orderly handover to a listed successor. Authority: `[A3]`; `[S9]` `handoverSecretaryRoleToSuccessor`; IC-08.
2. **Actors and targets.** UI actor/signer/caller: outgoing secretary; nominee later A25. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `requestSecretaryHandover(uint256 nomineeMemberId,uint256 nonce)`. nomineeMemberId must be listed; nonce secretary nonce. No amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; no active emergency handover; not terminated. Outgoing secretary retains all authority until A25 or request+24 elapsed hours.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; successor list nonempty; nominee listed/active; no pending ordinary request; no active emergency request; nonce current.
6. **Transition steps.** Allocate request ID; store nominee, requester, createdAt and deadline=createdAt+86,400. Keep current secretary unchanged. Do not reset any cure/recovery/CR clock. A25 within window transfers atomically; A30 at expiry clears request without transfer.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** Pending request visible; old secretary can still A11/A16/A21/A22/A23/A24 as applicable. Nominee can A25. Expiry creates no role vacuum beyond existing secretary.
9. **Events.** E-A24 `SecretaryHandoverRequested(requestId,nomineeMemberId,deadline)`; E-T11 on expiry.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; conflicting live request reverts. A25 first success clears request; later A24 requires new nonce/request. Expiry cannot auto-transfer.
12. **Atomicity/retry.** Request/nonce atomic. Failure preserves current role state. Retry after R09 refresh. Reconcile request ID/E-A24.
13. **UI flow/reads/events/notifications.** F-A24/S16: nominee, deadline, retained old authority, no fund movement; reads R03/R09. Secretary signs; E-A24 notifies nominee/secretary and opens A25 action.
14. **Examples/boundaries.** S1 requests S2 at 11:00; S2 accepts at 12:00 → role changes then. If no acceptance by next day 11:00, A30 expires request and S1 remains secretary. Cure deadline is unchanged in both cases.

### A25 acceptSecretaryRole

1. **Identity, purpose, authority.** A25 / acceptSecretaryRole completes an ordinary requested handover. Authority: `[A3]`; `[S9]` `acceptSecretaryRole`, `secretary.sol._transferSecretary`; IC-08.
2. **Actors and targets.** UI actor/signer/caller: pending nominee. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `acceptSecretaryRole(uint256 requestId)`. requestId identifies live ordinary request naming caller. No amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; pending request; timestamp≤request deadline; caller listed nominee; not terminated.
5. **Ordered preconditions/authorization.** Lazy sync, which expires request first at deadline; caller=nominee; request exists/pending; active/no overlay; nominee still active/listed; request not superseded by emergency handoff; if nominee is current Advocate, require active community size 12–24 inclusive after transfer, otherwise revert ROLE_SHARING_FORBIDDEN.
6. **Transition steps.** Snapshot old secretary/request/successor list. Set secretary=nominee; clear request; remove accepted nominee from successor list while preserving order; increment role version. Preserve all balances, obligations, deadlines, pending CR changes and recovery count.
7. **Debits/credits/transfers.** None; B/U/S/Q/L/F/O unchanged. No external call.
8. **Postconditions.** New secretary alone has A11/A16/A21/A22/A23/A24 authority. Old secretary loses them immediately. No deadline extension or automatic cure occurs.
9. **Events.** E-A25 `SecretaryRoleAccepted(requestId,oldSecretary,newSecretary)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `ROLE_SHARING_FORBIDDEN`, `STATE_FORBIDDEN`, `EXPIRED_AUTHORIZATION`, `NOT_MEMBER`, `BAD_AMOUNT`. Revert only; request remains pending.
11. **Repeat/conflict/replay.** Exact replay returns receipt; second acceptance finds no request and returns existing result/NOTHING_DUE. Emergency completion first makes ordinary request invalid. No reversal.
12. **Atomicity/retry.** Role/request/list commit atomically. Failure leaves old secretary. Retry before expiry after reads. Reconcile request ID/E-A25.
13. **UI flow/reads/events/notifications.** F-A25/S16: old/new secretary, acquired powers, open claims/shortfalls/deadlines; reads R03/R07/R09. Nominee signs; E-A25 notifies old/new secretary and members, updates all secretary-only controls.
14. **Examples/boundaries.** S2 accepts S1 request before deadline → S2 secretary, no token transfer. Call exactly at deadline loses to A30 expiry and reverts EXPIRED_AUTHORIZATION. Old secretary A16 afterward reverts WRONG_ROLE.

### A26 emergencySecretaryHandoff

1. **Identity, purpose, authority.** A26 / emergencySecretaryHandoff recovers a missing secretary through two matching member nominations. Authority: `[A3]`; `[S9]` `emergencySecretaryHandoff`; IC-08/ROLE-01.
2. **Actors and targets.** UI actors/signers: two distinct valid members. Callers: each nominator. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `emergencySecretaryHandoff(uint256 nomineeMemberId,uint256 nonce)`. Nominee must be on current successor list. First call opens request; second distinct matching call completes. No amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; no live ordinary handover; not terminated. Both nominations must occur within 24 elapsed hours and same named period. Each nominator MUST be VALID for the most recently completed period, or for the current period if no period has yet completed.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller valid member; successor list nonempty; nominee listed/active; nonce current; no completed handoff this named period; no live ordinary request. If a matching second nomination would complete transfer and nominee is current Advocate, require active community size 12–24 inclusive after transfer, otherwise revert ROLE_SHARING_FORBIDDEN without completing. If request exists, require same nominee, distinct nominator, before deadline and same period; otherwise revert conflict.
6. **Transition steps.** First call stores request ID, nominee, nominator, period and deadline=now+86,400. Second distinct matching call sets secretary=nominee, clears request, removes nominee from list, increments role version, records both nominators. Do not reset cure/recovery/CR clocks or move funds.
7. **Debits/credits/transfers.** None; all accounting unchanged. No external call.
8. **Postconditions.** New secretary has sole secretary powers. One nomination alone changes nothing. Same signer cannot count twice. Expiry permits a fresh request but never transfers automatically.
9. **Events.** E-A26 `EmergencySecretaryHandoffNominated` then `EmergencySecretaryHandoffCompleted` with both nominators.
10. **Errors/revert/credit.** `WRONG_ROLE`, `ROLE_SHARING_FORBIDDEN`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Conflicting nominee or duplicate nominator reverts; forbidden sharing leaves the first nomination pending.
11. **Repeat/conflict/replay.** Exact first-call replay returns nomination receipt and cannot count as second. Completed handoff is permanent for that request; no reversal. A later new request requires new period/state eligibility.
12. **Atomicity/retry.** Each nomination/nonce atomic. Second-call failure preserves first nomination. Retry with distinct eligible member before deadline. Reconcile request ID/E-A26.
13. **UI flow/reads/events/notifications.** F-A26/S16: nominee, current endorsers, 24h/same-period window, powers transferred only on second match; reads R03/R09. Each member signs separately; events notify members/old/new secretary.
14. **Examples/boundaries.** Alice and Bob endorse Carol within 24h → Carol secretary. Alice repeating cannot complete. Bob endorsing Dave conflicts and reverts. A live ordinary handover blocks emergency path. No accounting bucket changes.

### A27 replaceMemberKey

1. **Identity, purpose, authority.** A27 / replaceMemberKey rotates a member signing key while preserving member ID and funds. Authority: `[A3]` role/key responsibility; IC-06/IC-08. No direct `[S9]` equivalent.
2. **Actors and targets.** UI actors: old key and new key. Signer: old key EIP-712; new key co-signs acknowledgment and may submit. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `replaceMemberKey(uint256 memberId,address newKey,uint256 nonce,uint256 deadline,bytes calldata oldKeySignature,bytes calldata newKeySignature)`. Both signatures bind domain/member/old/new/nonce/deadline. New key nonzero and unused by another member. No amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; current old key valid; member not terminated; before authorization deadline. Funds/status/subgroup remain with member ID.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; member exists; recover old key or validate oldKeySignature; validate newKeySignature; domain/member/nonce/deadline; new key nonzero/unique; old and new distinct; no completed rotation for nonce.
6. **Transition steps.** Snapshot member/authorizations. Rebind signingAddress=newKey; increment key epoch; invalidate all old-key autopay/auto-finalize/assignment authorizations; preserve savings, refunds, coverage, obligations and role membership unless member personally holds a role bound to old key, in which case role key rebinds to new key without changing role holder. Consume nonce; store receipt.
7. **Debits/credits/transfers.** None; B/U/S/Q/L/F/O unchanged. Future refunds/payouts go to new key. No external call.
8. **Postconditions.** Only new key can act for member; old signatures fail. Member ID and all economics unchanged. Lost old key has no recovery in this release.
9. **Events.** E-A27 `MemberKeyReplaced(memberId,oldKey,newKey,nonce)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `INVALID_SIGNATURE`, `BAD_DOMAIN`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `BAD_ADDRESS`, `STATE_FORBIDDEN`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; reused nonce/different key reverts STALE_NONCE. Old key cannot rotate again after success. No cancellation; a further rotation needs new key's authorization.
12. **Atomicity/retry.** Key/epoch/authorization invalidation atomic. Failure preserves old key. Retry with both valid signatures before deadline. Reconcile member/nonce/E-A27.
13. **UI flow/reads/events/notifications.** F-A27/S16: old/new keys, preserved funds/obligations, invalidated mandates, two-signature flow; reads R03/R09. Both keys sign; E-A27 notifies member and role-affected viewers, updates signer everywhere.
14. **Examples/boundaries.** Member 7 rotates laptop to phone; savings 120 and refund credits remain; old autopay invalidates. New key already used by member 8 reverts BAD_ADDRESS. Missing old signature reverts INVALID_SIGNATURE with no key change.

### A28 setAdvocate

1. **Identity, purpose, authority.** A28 / setAdvocate appoints a replacement Community Advocate. Authority: `[OD]` settled rule 28; `[A3]` Advocate; delegated IC-08 secretary-appointment choice.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `setAdvocate(address newAdvocate,uint256 nonce,uint256 deadline)`. New Advocate must be nonzero active member; nonce secretary nonce; deadline inclusive. No amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, any ordinary window; not terminated. Current Advocate need not co-sign under this delegated profile.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; nonce current/deadline valid; newAdvocate active member; no zero address or duplicate assignment within the same role; the same address may be secretary and Advocate only when active community size is 12–24 inclusive, otherwise revert ROLE_SHARING_FORBIDDEN.
6. **Transition steps.** Snapshot old Advocate. Set communityAdvocate=newAdvocate; increment role version; consume nonce. Preserve memberships, assignments, balances and deadlines. Old Advocate immediately loses A03/A18 removal authority; new gains it.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** One active Advocate; admission/removal authority transferred. No secretary override of receiving leader is created. Lost Advocate key has no separate recovery beyond this secretary appointment.
9. **Events.** E-A28 `AdvocateChanged(oldAdvocate,newAdvocate)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `ROLE_SHARING_FORBIDDEN`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; same appointment/new nonce is idempotent in effect. No cancellation; another appointment requires current secretary.
12. **Atomicity/retry.** Role/nonce atomic. Failure preserves old Advocate. Retry after R03/R09 refresh; reconcile E-A28.
13. **UI flow/reads/events/notifications.** F-A28/S16: old/new Advocate, admission/removal powers, no fund effect; reads R03/R09. Secretary signs; E-A28 notifies old/new Advocate and members.
14. **Examples/boundaries.** Secretary appoints Bob → Bob can invite/remove; Alice's old A03 reverts WRONG_ROLE. Nonmember nominee reverts NOT_MEMBER. During CLAIM_HALT appointment reverts STATE_FORBIDDEN and no role changes.

### A29 setSubgroupLeader

1. **Identity, purpose, authority.** A29 / setSubgroupLeader changes a subgroup leader without changing roster or bypassing admission approval. Authority: `[A3]` leader responsibilities; IC-08/ROLE-01.
2. **Actors and targets.** UI actor/signer: outgoing leader, or secretary after seven elapsed leader-inactive days. Caller: same. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `setSubgroupLeader(uint256 subgroupId,uint256 newLeaderMemberId,uint256 nonce,uint256 deadline)`. New leader active member of that subgroup; nonce belongs to authorizing leader/secretary; deadline inclusive. No amount.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; subgroup exists; not terminated. Secretary fallback only when `block.timestamp >= leaderInactiveSince + 7*86400`. Pending A04 assignments remain pending for new leader.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; subgroup exists; authorizer is outgoing leader or eligible secretary fallback; new leader active subgroup member; nonce current/deadline valid; no conflicting completed change.
6. **Transition steps.** Snapshot old leader/inactivity. Set leader=newLeaderMemberId; clear leaderInactiveSince; increment role version; consume nonce. Preserve roster, paid counts, assignments, balances and deadlines. Existing pending assignments require new leader's A04; old approvals already recorded remain valid because approval was authorized when given.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** New leader alone can issue future A04 approvals. Secretary/Advocate cannot approve assignment by virtue of this role change. No coverage/funds change.
9. **Events.** E-A29 `SubgroupLeaderChanged(subgroupId,oldLeaderMemberId,newLeaderMemberId,authority)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; same leader/new nonce idempotent in effect. No cancellation; later change needs current authority. A04 already consumed cannot be replayed by old leader.
12. **Atomicity/retry.** Leader/nonce atomic. Failure preserves old leader. Retry after R05/R09 refresh. Reconcile subgroup/nonce/E-A29.
13. **UI flow/reads/events/notifications.** F-A29/S04/S16: old/new leader, inactivity proof if secretary fallback, pending assignments, no fund effect; reads R03/R05/R09. Authorizer signs; E-A29 notifies subgroup/secretary/Advocate.
14. **Examples/boundaries.** Leader Alice appoints subgroup member Bob → Bob can A04. Secretary fallback before seven days reverts WRONG_ROLE. New leader outside subgroup reverts NOT_MEMBER. Existing pending assignment still needs Bob's approval; no balance changes.

### A30 syncTime

1. **Identity, purpose, authority.** A30 / syncTime permissionlessly materializes all due logical transitions. Authority: `[OD]` §1, §6; `[INS]` automatic time; TIME-06; IC-07.
2. **Actors and targets.** UI actor: any user/keeper. Signer/caller: any address. Target: TandaPay. Asset sender: members/secretary only if due authorized X02/X07 occurs; contract if due X04/X05. Caller pays gas only. Zero native value.
3. **Proposed signature.** `syncTime()`. No arguments/amount. The contract reads `block.timestamp`; caller cannot supply a fictitious time.
4. **Lifecycle/window/membership.** Any base including UNINITIALIZED/TERMINATED for idempotent status; overlays allowed. Applies due effects only, never opens/closes windows discretionarily.
5. **Ordered preconditions/authorization.** No role check. Determine lastMaterializedAt and all due triggers through timestamp. Reject reentrancy. Sort by TIME-06 `(effectiveAt,priority,id)`. Already-applied triggers are skipped. If terminated, only idempotent time status and already-created settlement availability remain.
6. **Transition steps.** For each due trigger in canonical order: apply expiry/A31 first; then T-ME; A14; S2A; S2B; A15; non-expiring cure ends; day4; N-3; CR effect; A32 recovery; handover expiry. Within each trigger apply due graceful exits and ascending IDs. Autopay executes A06 exact Q; funded payouts execute A20; any failed external call reverts entire catch-up. Update lastMaterializedAt only after all due effects succeed and emit E-A30 summary.
7. **Debits/credits/transfers.** Only those of child actions: X02/X07 inflows, X04/X05 outflows, X06 internal cures, U/Q/L reclassifications. No movement if nothing due. Exact conservation checked after each child and at end.
8. **Postconditions.** Stored state equals logical state through block timestamp, except blocked child failure reverts all. Events carry original effective times and actual materialization transaction. No privileged keeper is required; any later call catches up.
9. **Events.** E-A30 `TimeSynchronized(throughTimestamp,dueIds,appliedIds,skippedIds,baseState,overlay)` plus every child event. No due work emits no state-changing event or returns NOTHING_DUE.
10. **Errors/revert/credit.** `NOTHING_DUE` no-op; `TRANSFER_FAILED`/child error reverts entire catch-up. No partial chronology or credit survives. A30 in TERMINATED cannot restart or create obligations.
11. **Repeat/conflict/replay.** Idempotent by trigger/period; repeat skips applied effects. A14/A15/A31/A32 targeted calls use same engine and receipts. User actions after lazy sync see post-sync state.
12. **Atomicity/retry.** Whole catch-up one transaction. Failure leaves lastMaterializedAt and all child state unchanged. Retry after resolving token/configuration issue; no need to recompute history manually.
13. **UI flow/reads/events/notifications.** F-A30/S01/S17: effective versus materialized time, chronological due list, asset effects, gas; reads R01–R10. Anyone signs; E-A30 and child events refresh all screens. Keeper reminders are optional and not correctness prerequisites.
14. **Examples/boundaries.** Last sync Feb 28; Mar 5 call applies Mar 1 close/handoff at original effective time, not Mar 5. November 2026 S3 spans 73 elapsed hours; cure timer remains exact seconds. A due failed claim transfer reverts even earlier successful refund maturity in that catch-up; retry starts from old boundary.

### A31 terminate

1. **Identity, purpose, authority.** A31 / terminate permanently settles a community after an approved CR deadline fails. Authority: `[OD]` §7; `[D1]` node 71; §5 IC-04. It is not manual collapse.
2. **Actors and targets.** UI actor: any keeper/member. Signer/caller: any address. Target: TandaPay. Asset sender: none; A31 creates credits/reserves only. Zero value; no approval.
3. **Proposed signature.** `terminate(uint256 shortfallId)`. shortfallId must identify an overdue unmet premium-freeze, ordinary claim-halt or PTD obligation. No amount input.
4. **Lifecycle/window/membership.** Only when `block.timestamp >=` applicable cure deadline and CR remains unmet after automatic allocation. Not for 50% loss, zero valid members, manual collapse, Emergency Defense Fund or secretary discretion. Already terminated makes repeat idempotent.
5. **Ordered preconditions/authorization.** Lazy sync, which itself may terminate first; no role check; shortfall exists/OPEN; deadline due; named escrow still below CR; not already terminated; reason matches approved trigger; snapshot all U/S/Q/L, finalized claim weights, and eligible abstainer U potential entitlements.
6. **Transition steps.** Execute §5 exactly: set TERMINATED/NONE; stop periods/business; reserve underfunded claim funds by finalized plus potential abstainer weights capped at provisional awards, moving only the required U→L delta; use the zero-reserve branch only when no eligible/finalizable contribution exists; return only post-reservation surplus/no-claim escrows pro rata by base contribution; return savings; preserve existing refunds and release paid-invalid holds; apply unused injection to obligations without secretary debt; create AVAILABLE refunds and reserved claim liabilities; recheck conservation; store receipt.
7. **Debits/credits/transfers.** Internal U/S→Q/L only. No external transfer; B/F/O unchanged. A19/X03 and A20/X04 deliver later. Already-paid claims remain historical O and are not clawed back.
8. **Postconditions.** Permanent TERMINATED/NONE; no new premium/membership/claim/role/CR/recovery. Claimant retains exact finalized and potential-entitlement reserve; members receive only non-claim/post-cap surplus as credits, never underfunded claim escrow around the claimant. Defectors already paid have zero balance.
9. **Events.** E-A31 `CommunityTerminated(reason,shortfallId,unmetEscrowId,unmetAmount,claimEntitlements,refundIds,terminatedAt)`; refund/status/reserve child events.
10. **Errors/revert/credit.** Early/nonqualifying call reverts WINDOW_CLOSED/STATE_FORBIDDEN/BAD_AMOUNT. Conservation failure reverts all. No refund is created by failed termination. Exact replay returns receipt.
11. **Repeat/conflict/replay.** Idempotent after success; no restart/cancel. A30 may already have terminated. A19/A20 remain callable only for created liabilities; all business actions revert TERMINATED.
12. **Atomicity/retry.** Entire settlement snapshot atomic. Failure leaves active overdue state; retry A31/A30. UI reconciles shortfall/E-A31 and reads R04/R06/R08 before withdrawal/payout.
13. **UI flow/reads/events/notifications.** F-A31/S17/S18: terminal reason, unmet amount, claimant reserve, member credits, no restart; reads R01/R04/R06/R07/R08. Anyone signs; E-A31 notifies all members/claimants critically and opens S18.
14. **Examples/boundaries.** Claim escrow 1,508 of 1,600 after savings exhausted → terminate at halt deadline; reserve 1,508, refund non-claim pools, no partial active payout. With 1,508 in L plus a revoked member's 100 in U and aggregate awards capped at 1,600, reserve 1,600 and return only the 8 post-cap surplus, not a 100 member refund. Next escrow short 10 at freeze deadline → terminate. 50% departure without unmet deadline cannot call A31. A31 leaves B/F/O unchanged; later A19/A20 reduce B and increase O.

### A32 recoverFracture

1. **Identity, purpose, authority.** A32 / recoverFracture materializes automatic recovery after three stable periods. Authority: `[OD]` §6; `[D2]`; TIME-05; IC-07.
2. **Actors and targets.** UI actor: any keeper/member. Signer/caller: any address. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `recoverFracture()`. No arguments/amount. Uses stored stable-period history and original D-01 configuration.
4. **Lifecycle/window/membership.** Underlying FRACTURED, overlay NONE, third consecutive named period completed with no quit/defection; not terminated. Graceful exits and paid-invalid do not reset. Due trigger may occur in any ordinary window.
5. **Ordered preconditions/authorization.** Lazy sync; base FRACTURED; no overlay; three stable period IDs recorded and latest Stage 3 complete; recovery not already applied; no quit/defection in those periods; decision configuration present.
6. **Transition steps.** Snapshot stable count/history and all QUEUED refunds. Set base DEFAULT, overlay NONE, stable count zero for future fractures. Release every remaining QUEUED refund to AVAILABLE without changing amount/maturity history. Preserve already AVAILABLE/PAID credits and avoid duplicate release. Unlock CR/membership prospectively only; do not reopen past windows.
7. **Debits/credits/transfers.** Internal Q status changes only; B/U/S/Q totals unchanged (Q remains same sum, statuses change). No external transfer. A19 later performs X03.
8. **Postconditions.** DEFAULT/NONE; all queued refunds AVAILABLE; CR/new-member rules unlocked prospectively; rolling N-3 releases already made remain valid. No payout occurs merely from recovery.
9. **Events.** E-A32 `FractureRecovered(stablePeriodIds,stableCount,releasedRefundIds)` and `RefundStatusChanged` per credit.
10. **Errors/revert/credit.** Not due/not fractured/overlay/terminated returns NOTHING_DUE or reverts STATE_FORBIDDEN. No credit is created by failed recovery.
11. **Repeat/conflict/replay.** Idempotent after success; repeat returns receipt/NOTHING_DUE. A30 may already have recovered. A quit/defection before third completion resets count and prevents recovery.
12. **Atomicity/retry.** Base change and all queue statuses commit together. Failure leaves FRACTURED and queues unchanged. Retry A32/A30 after reads; reconcile E-A32.
13. **UI flow/reads/events/notifications.** F-A32/S17: stable periods, reset history, DEFAULT transition, all released refund IDs, no token push; reads R01/R02/R08. Anyone signs; E-A32 notifies all members and opens S13.
14. **Examples/boundaries.** Stable February/March/April; Apr 4 after S3 close → DEFAULT and all remaining queues AVAILABLE. A graceful exit in March does not reset; a quit resets count to zero. Already matured April credit is not released twice. Recovery does not change B/F/O.

## 10. Approval, off-chain, and complete interaction inventory

### 10.1 AP01 token approval

**AP01 / approve** is a separate state-changing transaction to the configured token, not a TandaPay method. UI actor/asset owner is the member for A06/A07 or secretary for A16. Signer/caller is that wallet; a wallet-supported relayer cannot change owner. Target is immutable token; `approve(spender=TandaPay,amount)` uses `uint256` minor units. Exact approval equals displayed external payment/injection; standing A07 cap may be larger but is the only delegated cap. Native value is zero. AP01 has no TandaPay lifecycle guard beyond correct chain/token/spender, but UI validates the pending A action first. Success changes allowance only; failure leaves allowance unchanged and blocks funding. AP01 is never rolled back by a later failed A06/A16. Token `Approval` is authoritative; E-AP01 `ApprovalObserved` is emitted when TandaPay consumes/observes it. UI F-AP01/S05/S06/S12 shows owner, spender, exact amount/cap, existing allowance, separate receipt, and incomplete approval-versus-payment states.

### 10.2 Off-chain actions

| ID | Action | Actor | Relationship to protocol |
|---|---|---|---|
| OF01 | Charter consent and community configuration gathering | Deployer agent/founders | Input hashes/config to signed deployment and A01; chain is authoritative after commit |
| OF02 | Encrypted evidence upload, manifest, redaction, retention and access control | Claimant/evidence service | Supplies evidenceHash/version/filingHash to A10; outage does not alter chain state |
| OF03 | Secretary review, write-up and subgroup-leader vibe-check | Secretary/leader | Supplies reviewHash/writeupHash/leaderReviewHash to A11; never a contract vote or payment truth |
| OF04 | App discussion, polling or vote to unlock CR signing screen | Members/secretary | Convenience only; never calldata or contract-verified authority |
| OF05 | Reminders, keeper scheduling, notifications and acknowledgment | UI/keeper | No protocol prerequisite; any later A30 catches up |
| OF06 | Transaction indexing, receipt reconstruction and support diagnostics | Indexer/UI | Cache only; direct RPC/events are authoritative |

### 10.3 Inventory coverage

A01–A32 are the complete state-changing TandaPay surface. AP01 is the only separate token transaction. X01–X09 cover every outbound external call/asset path and internal bookkeeping class. R01–R10 cover all reads needed for rendering, quoting, authorization, monitoring and recovery. E-A01–E-A32, E-AP01, E-T01–E-T11 and named child events cover every state change. TIME-01–TIME-06 and §4.3 cover every scheduled/time-dependent transition. OF01–OF06 identify all supporting off-chain actions. UI flows F-A01–F-A32/F-AP01 map one-to-one; worked traces T01–T17 map in §13.

## 11. Decision register and unresolved owner questions

Only D-01, D-02 and D-03 require the owner. All other former gaps are answered, explicitly excluded, or fixed as labeled implementation choices in §12. No implementation may silently choose an owner answer.

### D-01 — Fracture denominator

**Smallest question:** For “at least 12% of members defect in a period, across all claims,” is the denominator (a) all initial members admitted, (b) active members at the start of Stage 3, or (c) members VALID/covered for the incident period at Stage 3 close?

**Settled:** per incident period, across all claims, inclusive comparator `defectorCount*100 >= denominator*12`, count each defector once. **Affected:** A01 configuration, A13, A15, A30, A32; R01/R02/R03/R06; F-A13/F-A15/F-A30/F-A32; T04/T05/T07/T11/T12. **Evidence:** `[OD]` §6 lines 286–315 and unresolved line 649; `[S9]` `defectFromCommunity` 589–600 uses all-time member IDs and `>`, which is not authority. **Alternatives:** initial members matches archive; start-of-Stage-3 active matches owner's suggested clarification; valid-at-close matches coverage/liability language. **Required behavior:** A01 stores explicit owner-approved denominator rule; absence reverts CONFIG_REQUIRED. Reads/UI show numerator, denominator and rule, never a guessed yes/no. A13 records all defections even if threshold evaluation is not configured.

### D-02 — Multiple whitelisted claims and funding

**Smallest question:** Is there (a) one period CR split among all unique claimants of all whitelisted claims, or (b) a separate full CR obligation for each whitelisted claim?

**Affected:** A01 configuration, A11, A15, A20, A31; R04/R06; F-A11/F-A15/F-A20; T11/T16. **Evidence for one CR:** `[OD]` §8 lines 389–398; `[A4]` 19,49–50,73; `[PTD]` §6 line 153; `[P03]` §7. **Ambiguity:** `[A4]` line 52 says all whitelisted claims paid in full and can be read as full CR each; `[OD]` §6 line 299 notes no discernment between two approved claims. **Provisional implementation profile:** SPLIT_PERIOD_CR exactly as CLM-03. **Required behavior:** A01 requires explicit owner-confirmed `claimFundingRule`; unconfirmed profile reverts CLAIM_FUNDING_UNCONFIRMED. One claim with multiple claimants is not D-02 and is deterministic. Separate full CR per claim would require aggregate `claimCount*CR`, new shortfall and termination rules; it is not implemented as a silent fallback.

### D-03 — Minimum community size and initiation

**Smallest question:** Must a community initialize with at least 12 members in three valid subgroups of four, or may another smaller/larger configuration initiate?

**Affected:** A01–A05; R01/R05; F-A01–F-A05; T01/T06/T15. **Evidence:** `[OD]` lines 648,670 says “I believe” 12/three groups; `[S9]` `initiateDefaultState` 316–327 enforces 12/three/first three≥4; `[A3]` 366,436 says at least three subgroups but does not settle 12 people. **Required behavior:** A01 takes explicit positive `charterMinimumMembers` and the complete initial subgroup/member configuration from owner-approved deployment input. There is no provisional default of 12 and no inferred rejection of 8. The settled 4–7 valid subgroup rule always applies, every founding subgroup must have an active founding leader, and A01 rejects an empty/incomplete snapshot. A02–A05 operate only after A01 and cannot bypass configured initiation policy or supply missing founders.

### 11.1 Delegated implementation choices

| ID | Normative choice |
|---|---|
| IC-01 | Floor original/target/first-init/newcomer 1.1x formulas |
| IC-02 | Base floor; water-fill cap/redistribute; lowest-ID residues; secretary final residual |
| IC-03 | Provisional one-CR split and lowest-claimant-ID award residue, subject to D-02 confirmation |
| IC-04 | Termination reservation by finalized plus eligible abstainer potential weights, award caps, zero reserve only with no eligible/finalizable contribution, post-reserve surplus/no-claim pro-rata refunds, no partial active payout |
| IC-05 | Premium escrow before claim escrow; cause and creation-ID shortfall order |
| IC-06 | EIP-712 domain/nonces/deadlines and embedded signatures only where SEC-02 allows |
| IC-07 | Permissionless A30/lazy chronological materialization; pending reads |
| IC-08 | Role/key succession mechanics in §1.5 |
| IC-09 | Defector-only push; other refunds pull; hold/queue/flush and oldest-ID order |
| IC-10 | Injection is non-refundable obligation gift, no debt; absence never extends deadline |
| IC-11 | Evidence/charter hashes on-chain; bodies/review/retention off-chain |
| IC-12 | A22 secretary cancellation before effectiveness |
| IC-13 | Gas sponsorship/reorg-aware UI policy grants no authority |

## 12. Candidate feature disposition

### 12.1 Original O-01–O-40

| ID | Disposition | Canonical resolution |
|---|---|---|
| O-01 | Delegated | “Leave” merged into QUIT; A18 |
| O-02 | Owner-open | D-03; A01–A05 |
| O-03 | Owner-open | D-01; A13/A32 |
| O-04 | Delegated | Automatic A14/A15 savings debits |
| O-05 | Delegated | ACC-05 water-fill redistribution |
| O-06 | Excluded | Manual collapse, Emergency Defense Fund, zero-valid auto-termination |
| O-07 | Delegated | A17 self-signature, final-period effectiveness, savings credit after obligations |
| O-08 | Delegated | Newcomer savings-only 1.1x; A06 |
| O-09 | Answered/off-chain | Vibe-check hash only; no contract vote |
| O-10 | Delegated | A04 leader approval + A05 member response |
| O-11 | Delegated | A30/lazy sync |
| O-12 | Delegated | IC-01/02 integer rules |
| O-13 | Delegated | A23–A29/IC-08 |
| O-14 | Delegated | A27 old-key signed rotation |
| O-15 | Delegated | A09 before Stage 3 close defeats auto-finalization even from frozen snapshot; abstention follows CLM-04/IC-04 |
| O-16 | Delegated | EIP-712/SEC-03–05 |
| O-17 | Delegated | Hash/version on-chain; OF02 off-chain |
| O-18 | Delegated | Chain timestamp, half-open windows, no reopening |
| O-19 | Answered | CH blocks member business/A19; A16/A20/A30/A31 only |
| O-20 | Answered | PF allows A16, already-available A19, A30/A31 |
| O-21 | Delegated | §5/IC-04 termination settlement |
| O-22 | Owner-open | D-02; provisional IC-03 |
| O-23 | Delegated | Lowest-claimant-ID residue |
| O-24 | Delegated | Finalized plus abstainer potential eligible weight; zero reserve only if none exists; no partial active payout |
| O-25 | Delegated | IC-10 gift accounting |
| O-26 | Delegated | No coverage until regroup/payment; may quit after hold/debits |
| O-27 | Delegated | Leader or Advocate may refuse return; no on-chain appeal |
| O-28 | Delegated | A29 outgoing leader or secretary after seven inactive days |
| O-29 | Delegated | A28 secretary appointment |
| O-30 | Delegated | Absence never extends cure; A31 at expiry |
| O-31 | Excluded | No pause/migration/emergency enum/rescue |
| O-32 | Delegated | Charter hash immutable; new charter needs new instance |
| O-33 | Excluded | Federation/portability |
| O-34 | Delegated | Pseudonymous keys; no sybil-resistance claim |
| O-35 | Delegated | Permissionless sponsorship; no authority |
| O-36 | Delegated | Single-chain domain; UI reorg policy |
| O-37 | Delegated | Excess AVAILABLE, not fracture-queued |
| O-38 | Delegated | Atomic release; A19 oldest ID first |
| O-39 | Delegated | A13 push before shortfall computation |
| O-40 | Delegated | IC-05 priority |

### 12.2 Archived and candidate mechanisms

| Candidate | Disposition | Canonical treatment |
|---|---|---|
| `[S9] addMemberToCommunity` | Superseded authority | A03 Advocate invitation + A04/A05 |
| `[S9] createSubgroup` | Supported concept | A02 |
| `[S9] assignMemberToSubgroup`, `approveNewSubgroupMember` | Superseded signatures | A04 receiving-leader approval |
| `[S9] approveSubgroupAssignment` | Supported concept | A05 member response |
| `[S9] joinCommunity` 11/12 current-base savings | Superseded | A06 fixed target/full-pay immediate coverage |
| `[S9] initiateDefaultState` | Superseded | A01; explicit D-03 configuration |
| `[S9] updateCoverageAmount` immediate | Superseded | A21/A22/A30 delayed CR |
| `[S9] advancePeriod`, `extendPeriodByOneDay`, `updateMemberStatus` | Superseded | A30/T-* and A14/A15 |
| `[S9] whitelistClaim`, `submitClaim` | Supported/corrected | A10/A11 hashes, windows, snapshot |
| `[S9] payPremium(bool)` | Superseded accounting | A06 exact quote/under/excess/fixed target |
| `[S9] defectFromCommunity` | Supported/corrected | A13 immediate push, ≥12%, PTD |
| `[S9] injectFunds`, `divideShortfall` | Merged/superseded | A14/A15 automatic allocation + A16 residual |
| `[S9] withdrawClaimFund(bool)` deficit tolerance | Superseded | A20 full-CR atomic/no partial |
| `[S9] issueRefund(bool)` push | Superseded | Credits + A19 pull |
| `[S9] withdrawRefund` | Supported concept | A19 exact pull |
| `[S9] emergencyRefund` | Excluded as emergency | A31/A19 terminal settlement |
| `[S9] successor/handover/accept/emergency handoff` | Supported basis/corrected | A23–A26/IC-08 |
| `[S9] leaveSubgroup`, interface `leaveFromASubGroup`, `exitSubGroup` | Excluded bypass | A17/A18/A13 preserve economics |
| `[S9] beginEmergency`, `emergencyWithdraw`, `endEmergency`, EMERGENCY enum | Excluded | No emergency administration/rescue |
| `[S1]`/`[S9]` manual collapse/cancel | Excluded | A31 only overdue unmet CR |
| Emergency Defense Fund | Excluded | No bucket/activation |
| Zero-valid auto-termination | Excluded as independent trigger | Only unmet CR after cure |
| 50% membership-loss termination | Excluded | Illustrative only |
| Fixed 30/36/90-day counters | Superseded/excluded | Calendar + three-period rules |
| Contract claim/popularity vote | Excluded | No vote logic |
| Federation/cross-chain portability | Excluded | Single instance/chain domain |
| Permits/native/arbitrary tokens | Excluded | AP01 configured ERC-20; X08/X09 reject |
| Partial claim payout | Excluded | Full CR active cycle; termination reserve only |
| Automatic time without transaction | Superseded implementation reading | Logical automatic + permissionless materialization |
| Pay-then-defect prohibition/open question | Superseded | Settled allowed; dual shortfall/≤24h cure |

## 13. Trace index and preservation of prior work

The preserved R1 baseline remains the record of earlier architectural work and O-01–O-40; it is not overwritten. The fully calculated executable examples are in `[TR]`: T01 initialization/first two payments; T02 no-claim/refund; T03 explicit/auto-finalize/payout; T04 defect before next payment; T05 pay-then-defect dual cure; T06 subgroup below four/regroup; T07 unpaid grace/return/second miss; T08 complete 22-member CR 2,200 ledger; T09 unequal/zero/exhausted savings/injection; T10 missed cure/termination; T11 multiple claims/D-02 stop; T12 long fracture/N-3/reset/recovery; T13 graceful exit; T14 CR schedule/effect/cancel/fracture; T15 missing roles/inactivity; T16 termination settlement; T17 DST/leap/catch-up. A01–A32 each also include a concrete success and material boundary/failure example in part 14.

## 14. Sources inspected and execution disclosure

Read in full for this deliverable: `[INS]`, `[PTD]`, `[OD]`, `[P03]`, preserved R1 baseline, `[TX]`, `[UI]`, `[TR]`, and `[DEC]`. Inspected `TP-P0.3-ARCHITECTURE-R1.md` to identify superseded 90-day/fixed-cycle rules. Source extracts/diagram transcriptions and archived Solidity were inspected through the exact local artifacts registered in §0.1 and the companion source inventories. DOCX/image binaries and `[S1]` were not independently re-read; their rules are cited through `[OD]`/`[A1]`–`[A5]` locators, not misrepresented as fresh direct reads.

Repository inspection showed pre-existing modified `PROGRESS.md` and untracked documentation/HANDOFF/prompt. This task created only `docs/TANDAPAY-COMPLETE-SPECIFICATION.md`; no baseline, companion, source, contract, test, or Pledge-to-Pay file was modified. A temporary empty scratch file created during drafting was removed before validation. No contract implementation, deployment, build, verifier CLI, simulation, or test suite was run. Historical TP-P0.2 results are not evidence for this specification.

## 15. Completion audit

| Completion question | Result |
|---|---|
| Every applicable inbound method specified? | Yes: A01–A32 each has all 14 required parts; AP01 separately specified. |
| Every outbound transfer/external call specified? | Yes: X01–X09 with recipient, asset, source, formula, condition, priority and failure. |
| Every read/event/time transition specified? | Yes: R01–R10, E-A01–E-A32/E-AP01/E-T01–E-T11/child events, §4.3 triggers and TIME-06 ordering. |
| Every UI action maps to protocol/read/off-chain action? | Yes: F-A01–F-A32/F-AP01 plus OF01–OF06 and shared runtime. |
| Every action has UI or permissionless path? | Yes: A14/A15/A20/A30/A31/A32 are visible permissionless materializers/payouts; all others map to screens. |
| Role/state/status/window combinations accounted for? | Yes: §2 matrix plus per-A lifecycle/preconditions/rejections. |
| Accounting executable and conserved? | Yes: corrected `B=U+S+Q+L`, `F=O+B`, exact ledger entries, water-fill, reserves, refunds and termination algorithm. |
| Every worked trace uniquely calculable from approved rules? | Covered traces yes; D-01/D-02/D-03 branches explicitly conditional and never claimed settled. |
| Contradictions resolved or isolated? | Yes: owner/PTD supersede old timing/vote/refund/termination rules; only D-01–D-03 remain owner-open. |
| Every gap attached to exact interactions? | Yes: §11 lists affected A/R/F/T IDs. |
| Documentation validation performed? | Yes: automated 32-ID/name, 14-part, fence, open-marker, link and accounting-string checks; results below. |
| Implementation/test execution performed? | No; not required for this documentation deliverable and not claimed. |

**Final status:** canonical documentation is complete for the specified profile. Production activation remains blocked on explicit owner answers/configuration for D-01, D-02 and D-03. All other behavior is settled by owner authority, explicitly excluded, or labeled delegated implementation policy.

### 15.1 Validation results

The final automated documentation check reported: **PASS** — 32 canonical A IDs/names in exact order; **PASS** — 32/32 contracts contain parts 1–14 exactly once and in order; **PASS** — code fences balanced; **PASS** — no unresolved drafting markers; **PASS** — both corrected conservation equations present; **PASS** — AP01, X01–X09 and R01–R10 present; **PASS** — all relative Markdown companion links resolve. Final size at that checkpoint: 163,879 bytes and 1,079 lines before the calendar fixture and this validation subsection were added. The subsequent final rerun passed the same checks, with all 8 relative companion links resolving. Repository status confirmed only the pre-existing dirty files plus this new canonical specification; no other file was edited.
