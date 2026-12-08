# TandaPay Transaction Matrix

**Status:** documentation reconciled to the December 3, 2026 Governing Principles; protocol implementation and tests not performed.  
**Authority:** [TandaPay-Governing-Principles.md](Updates/TandaPay-Governing-Principles.md) `[GP]` plus the later owner [Reply](../../../Reply-to-StepFun-Build-Inputs.md) `[REPLY]` (E-1–E-4/RD-1–RD-4 settled; final corrections) → [TandaPay-Architecture-Answers-StepFun.md](Updates/TandaPay-Architecture-Answers-StepFun.md) `[OD]` → [TandaPay-Decision-Log.md](Updates/TandaPay-Decision-Log.md) `[DL]` / [TandaPay-Spec-Corrections-for-StepFun.md](Updates/TandaPay-Spec-Corrections-for-StepFun.md) `[CORR]` → `[PTD]` only where it agrees with `[GP]` → older sources.  
**Companions:** [complete specification](TANDAPAY-COMPLETE-SPECIFICATION.md), [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md), and [worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md). Their stale policy-sensitive prose is non-authoritative; this matrix and the decisions/coverage audit carry the corrected rules. The canonical trace contract is `T01`–`T18`.

## 1. Scope, notation, and authority

- Active TandaPay calls are `A01`–`A06`, `A08`, and `A10`–`A21`, `A23`–`A32`. `A07`, `A09`, and `A22` are **retired IDs with no call, event, flow, control, or availability row**. They are never renumbered or reused.
- `AP01` is the only inbound token-approval transaction. There is no `AP07`. Permits, stored autopay mandates, pre-signed premium transactions, and third-party premium executors are excluded. Browser payment assistance may remind the member and prefill `A06`; only the member's injected-wallet signature sends it during Stage 1.
- `X01`–`X09` are outbound external calls or explicit internal bookkeeping. `R01`–`R10` are canonical read groups. `E-Axx` is the event for an active same-numbered A call; `E-T*` records time materialization; `E-AP01` records allowance observation.
- `F-Axx` names the matching UI flow for active calls. `F-A07`, `F-A09`, and `F-A22` are retired with their calls. `T01`–`T18` are the canonical worked-trace contracts.
- Direct calls require `msg.sender` to be the named actor. Embedded EIP-712 authorization is used only where stated. Asset sender, transaction signer, caller, and beneficiary are distinguished below.
- Windows are half-open `[start,end)` in the configured IANA time zone, materialized against chain time. Calendar midnight, not a fixed 36-day counter, controls. A call at a closing instant is late.
- Base state is `U` (uninitialized), `I` (initialized), `D` (default), `F` (fractured), or `Z` (terminated). Exactly one overlay may exist: none, `PF` (premium freeze), or `CH` (claim halt). `PF`/`CH` preserve `D` or `F`; they are not a fifth base state. There is no PTD overlay or timer.
- `S1` = last three calendar days of the prior month; `S2A` = days 1–15; `S2B` = day 16–month end; `S3` = first three days of the next month. `Current`, `Next`, and `LastMonth` are immutable period-labelled escrow obligations, even when their display role changes.
- `D/F` means both base states, subject to row restrictions. `Z` permits only refund withdrawal, reserved claim payout, and idempotent time synchronization; it never permits new premiums, claims, membership, role changes, CR changes, or restart.
- The secretary and Advocate are separate role assignments, but one nonzero address may hold both at **any community size**. Role sharing is not an error and has no size-based rejection code.
- Whenever the secretary's exit takes effect—through defection, quit, graceful exit, or Advocate removal—the top-ranked successor becomes secretary in the same transaction, whatever overlay is active. This is contract-enforced structure, not an app norm. `[GP-20]`
- `D-01`, `D-02`, and `D-03` are **SETTLED**, not configuration inputs: fracture denominator = members covered for the claim's period at that period's premium-window close; multiple claims = one period CR split equally (`SPLIT_PERIOD_CR`); minimum/continuing structure = at least three valid 4–7-member subgroups (minimum 12 members). Authority: `[GP-03,GP-12,GP-21,GP-22]`, `[DL]`, `[CORR C-01,C-21,C-22]`, owner decisions dated December 3, 2026.

## 2. Shared transaction atomicity and replay policy

1. **One A call is one atomic EVM transaction.** Guards, nonce consumption, signature verification, token pull, all ledger writes, every outbound transfer, and every event commit together or revert together. A reverted token transfer does not roll back the separate prior ERC-20 approval. No TandaPay ledger/event change survives a failed A call.
2. **Effects-before-interactions, then reentrancy lock.** Mark obligations consumed and update balances before `transferFrom`/`transfer`; recheck post-transfer balance deltas. Only the configured conventional ERC-20 is supported. A false return, revert, insufficient balance/allowance, or short delta reverts the entire A call.
3. **No independent contract transaction.** `X*` calls and time transitions occur inside an A call. Permissionless execution materializes a due calendar effect; it does not create a privileged keeper. If nobody calls, reads report the logically due transition as `pendingMaterialization`; the next valid call or `A30 syncTime` applies all due transitions in canonical order before its own action.
4. **Canonical catch-up order.** At one timestamp: freeze/halt expiry and termination; `T-ME`; `T-S1-close`; `T-S2A`; `T-S2B`; `T-S3-close`; `T-freeze-end`; `T-halt-end`; `T-day4`; `T-Nminus3`; `T-CR-effective`; `T-recovery`; `T-handover`. Within a trigger: ascending period, shortfall, member, claim, refund ID. Already-applied due effects are skipped. There is no `T-PTD-end`.
5. **Stable failures.** `NOT_INITIALIZED`, `ALREADY_INITIALIZED`, `WRONG_ROLE`, `INVALID_SIGNATURE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `BAD_DOMAIN`, `BAD_ADDRESS`, `BAD_AMOUNT`, `BAD_TOKEN`, `WINDOW_CLOSED`, `WINDOW_NOT_OPEN`, `STATE_FORBIDDEN`, `HALTED`, `FROZEN`, `TERMINATED`, `NOT_MEMBER`, `ALREADY_PAID`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED`, `INVALID_SUBGROUP_SIZE`, `LEADER_APPROVAL_REQUIRED`, `CLAIM_NOT_ELIGIBLE`, `CLAIM_NOT_WHITELISTED`, `SHORTFALL_OPEN`, `NOTHING_DUE`, `ZERO_REFUND`, `TRANSFER_FAILED`, `REENTRANT_CALL`. Business rejection reverts without state change. Signer rejection before submission is UI-only. Removed role-sharing and configuration errors are retired and have no active use.
6. **Repeat/conflict behavior.** Exact replay of a successful action returns its stored receipt as a no-op when nonce/hash matches; conflicting replay reverts with the relevant `ALREADY_*` error. `A30` is idempotent. `A13` permanently wins over `A12` and automatic finalization. Retired `A07`/`A09`/`A22` have no replay behavior because they have no call.
7. **Allowance is ordinary and bounded.** `AP01` approves the exact displayed `A06` payment or `A16` injection amount. There is no standing autopay cap. Approval alone changes no coverage, membership, or claim outcome.
8. **UI recovery.** Read `R01`–`R10` after restart/reconnect; match transaction hash and canonical event IDs. A dropped/replaced transaction is resolved by nonce/hash, never blind resubmission. Notifications are never protocol prerequisites.

## 3. Inbound token approval and joining pledge

| ID | Target / signer | Caller / asset sender | Authorization and funds | Atomicity | Reads / event / UI / trace |
|---|---|---|---|---|---|
| `AP01` approve | Configured ERC-20; member or secretary wallet | Wallet owner signs/sends; token pulls from that wallet | `approve(spender=TandaPay,amount)` for the exact displayed payment/injection. No native value. Token-level revocation supported; permits excluded. | Separate prior transaction; required before `X02`/`X07`. | `R10`; `E-AP01 ApprovalObserved(spender,amount)` on consumption; `F-A06`,`F-A16`; `T01`,`T08`,`T10` |
| `A08` recordJoiningPledge | TandaPay; joining member | Member signs directly; no executor | **Standalone active joining-pledge call.** Records the irrevocable joining pledge that silence keeps the pledge and Stage 3 inaction finalizes. No funds move. It is never checked as a per-period precondition and cannot be revoked. | One-time admission record; no later transaction is required for auto-finalization. It is not merged into `A06` or initialization. | `R03`; `E-A08 JoiningPledgeRecorded`; `F-A08`; `T01`,`T03`,`T15` |

### 3.1 Retired register (no replacement IDs)

| Retired ID | Former behavior | Governing disposition |
|---|---|---|
| `A07` / `F-A07` / `E-A07` | Stored autopay mandate and third-party executor | **Retired.** Browser reminder/prefill only; the member reviews, signs and sends `A06` through the injected wallet. No automatic execution, mandate, cap, pre-signing or executor path. `[GP-15]`, `[CORR C-02]`. |
| `A09` / `F-A09` / `E-A09` | Revoke auto-finalize / abstain | **Retired with no replacement.** Every covered non-defector finalizes at Stage 3 close. There is no abstain, revocation, authorization epoch, or `ABSTAINED` outcome. `[GP-01]`, `[CORR C-03]`. |
| `A22` / `F-A22` / `E-A22` | Cancel a signed CR change | **Retired with no replacement.** The secretary cannot cancel a signed change; only a fracture at its effective instant stops it. `[GP-17,GP-18]`, `[CORR C-14]`. |

## 4. Inbound A-call inventory

All signatures below are proposed canonical interfaces, not claims about deployed code. `uint256` amounts are integer minor token units. Member ID is bound to the recovered signer; callers cannot substitute another member. `periodId` identifies the named Stage 2 calendar month.

### 4.1 Initialization, membership, and roles

| ID / proposed call | Actor, signer, target; arguments | Availability and ordered guards | Transition / asset movement | Reads; event; UI; traces |
|---|---|---|---|---|
| `A01` bounded bootstrap | Deployer signs `beginBootstrap(cfg,expectedDigest)`; anyone relays `applyBootstrapPages(digest,pages)` and calls `activateBootstrap(digest)` | `U`/bootstrap NONE; 12–70 founders, 3–17 subgroups, 4–7 per subgroup, complete calendar/config; page hashes precommitted; fixed section/order; activation window | Commit once, load ordered pages, activate once. Legacy `initialize(cfg)` reverts `UseBoundedBootstrap`. No transfer. | `bootstrapStatus`, page hashes, `R01`–`R10`; `BootstrapCommitted`, `BootstrapPageApplied`, `BootstrapActivated`, one `CommunityInitialized`; `F-A01`; `T01`,`T15` |
| `A02` createSubgroup | Advocate signs/calls: `(leaderMemberId)` | `I` or `D/F`, no overlay; Advocate; active leader. In `F`, only existing-member regrouping is allowed; no new-member admission. Cannot delete a subgroup. | Create subgroup with leader and zero members; structural changes take effect in a future premium period, never the request period. | `R05`,`R09`; `E-A02 SubgroupCreated`; `F-A02`; `T01`,`T06` |
| `A03` invite/admit | Advocate signs/calls: `(invitee,inviteNonce,expiry)` | `I`/`D`, no overlay; Advocate; unique invitee; forbidden in `F`. | Create invited member and one-use admission authorization. No funds; no coverage. | `R01`,`R03`,`R05`; `E-A03 MemberInvited`; `F-A03`; `T01`,`T06`,`T07` |
| `A04` leader approve assignment | Receiving leader signs/calls with embedded EIP-712 approval: `(memberId,toSubgroupId,leaderNonce,deadline)` | `I`/`D/F`, no overlay; destination leader; invited/unpaid-returning/paid-invalid-regrouping member; capacity ≤7; unused approval. Advocate and secretary cannot override. | Record leader approval and pending assignment. No assets; assignment takes effect in a future premium period. | `R03`,`R05`,`R09`; `E-A04 AssignmentApprovedByLeader`; `F-A04`; `T06`,`T07`,`T13` |
| `A05` member accept/reject | Invitee/member signs/calls: `(assignmentId,accept)` | `I`/`D/F`, no overlay; pending assignment for signer; accept checks eligibility. | Accept atomically records the future-period roster move/clears old assignment; reject cancels the assignment. No assets; no current-period coverage change. | `R03`,`R05`; `E-A05 AssignmentAccepted` or `AssignmentRejected`; `F-A05`; `T01`,`T06`,`T07`,`T13` |
| `A23` setSecretarySuccessors | Secretary signs/calls: `(successorMemberIds[])` | Active, no overlay; current secretary; unique active members; **at least 2**, more allowed at any size. | Replace successor list atomically; preserve pending handover only if nominee remains, otherwise cancel it. No assets. | `R03`,`R09`; `E-A23 SecretarySuccessorsSet`; `F-A23`; `T15` |
| `A24` requestSecretaryHandover | Secretary signs/calls: `(nomineeMemberId,nonce,deadline)` | Active, no overlay; secretary; listed nominee; no emergency handover in progress. | Set pending nominee and 24-hour deadline; old secretary retains authority until `A25` or timeout. At timeout the top-ranked successor becomes secretary. | `R09`; `E-A24 SecretaryHandoverRequested`; `F-A24`; `T15` |
| `A25` acceptSecretaryRole | Nominee signs/calls: `(requestId)` | Active, no overlay; pending request; signer is nominee; before timeout. Role sharing with Advocate is allowed at any size. | Atomically transfer secretary authority, clear request, preserve ranked successor order. No deadline extension. | `R09`; `E-A25 SecretaryRoleAccepted`; `F-A25`; `T15` |
| `A26` emergencySecretaryHandoff | Listed successors each sign/call: `(nomineeMemberId,requestId)` | Active, no ordinary pending handover; only listed successors may sign; days 16–26 only; once per period; two distinct signatures within 24 hours of each other. Nominee must be a listed successor. | Same nominee: second signature transfers authority. Different nominees: top-ranked successor takes over. Remove successful nominee; no cure/recovery deadline reset. | `R03`,`R09`; `E-A26 EmergencySecretaryHandoffNominated` then `EmergencySecretaryHandoffCompleted`; `F-A26`; `T15` |
| `A27` replaceMemberKey | **Retired by owner clarification 2026-12-08; no caller or ABI entry.** | Not executable. Restoring the same approved key needs no transaction; a different address requires normal Advocate admission. | No key replacement, fund transfer or claim transfer. A new member ID inherits nothing. | `R03`; `E-A27` retired; `F-A27` retired; initialized-selector rejection test |
| `A28` setAdvocate | Secretary signs/calls: `(newAdvocate,nonce,deadline)` | Active, no overlay; secretary; nonzero new key; no pending change. The new Advocate may equal the secretary at any community size. | Replace advocate authority atomically; no membership/funds changes. | `R09`; `E-A28 AdvocateChanged`; `F-A28`; `T15` |
| `A29` setSubgroupLeader | Outgoing leader signs, or secretary after 7 leader-inactive days: `(subgroupId,newLeaderMemberId,nonce,deadline)` | Active, no overlay; new leader is active member of subgroup; no competing request. Secretary fallback cannot bypass `A04`. | Change leader key; preserve roster/pending assignments. No assets. | `R05`,`R09`; `E-A29 SubgroupLeaderChanged`; `F-A29`; `T06`,`T15` |

### 4.2 Premiums, claims, shortfalls, and exits

Shared accounting used by these rows:

- `originalPremium = ceil(CR / membershipAtCRSet)`; `savingsTarget = ceil(6 * originalPremium / 5)`. The newcomer savings-only amount is `ceil(11*originalPremium/10)` under settled `E-4`; full immediate-coverage payment is `basePremium + savingsTarget`.
- `basePremium = ceil(lockedCR / currentValidMemberCount)`. `requiredPayment = basePremium + max(0,savingsTarget-memberSavings)`. Aggregate premiums therefore meet or exceed the CR. Any excess stays in that escrow and is returned with its normal refund or post-award surplus; rounding never creates a shortfall. `[GP-07]`, `[CORR C-04]`.
- Equal savings allocation uses deterministic water-filling over ascending member IDs: debit `floor(residual/n)+1` to the lowest `residual mod n` eligible positive-balance members and `floor(residual/n)` to the others, capped at each balance; remove drained members and repeat. Never debit below zero. Final residual is secretary-owned and must be injected before the applicable deadline.
- There are exactly two shortfall checks. `A14` checks **Next only** at Stage 1 close. `A15` checks **both escrows** at Stage 3 close and cures the claim escrow first, then Next. Nothing is debited between checks. For each escrow, complete every defector old-subgroup tier (ascending shortfall ID), then one pooled community remainder for all defector gaps, then unpaid-invalid and paid-invalid community-wide gaps. Never interleave subgroup tiers and pooled remainders by shortfall ID. `[GP-06,GP-08]`, `[CORR C-05–C-08]`.

| ID / proposed call | Actor, signer, target; arguments | Availability and ordered guards | Transition / asset movement | Reads; event; UI; traces |
|---|---|---|---|---|
| `A06` payPremium | Member reviews, signs and calls from the injected browser wallet: `(periodId,amount,useWalletCredit)` | **`I` (`INITIALIZED`) for the first and second initialization payments; `D/F` (`DEFAULT`/`FRACTURED`) for normal `S1` payments.** No overlay; accepted active member; not already paid for the applicable payment; arbitrary positive `amount` is accepted for classification against the computed requirement, not required to equal it; validated wallet credit in `[0,amount]` may fund all/part; zero amount or out-of-range credit reverts `BAD_AMOUNT`. `X02` pulls `max(0,amount-validatedWalletCredit)`. Browser assistance only prefills this call; the member reviews, signs and sends it. No automatic execution, mandate or executor exists. | Classify `amount` versus the applicable `requiredPayment`: **under** → no coverage and the full amount is refundable; **exact** → for a savings-only initialization payment, credit savings only; otherwise post base share to Next, replenish savings, and mark paid; **over** → apply the exact requirement and credit the excess as refundable. The first initialization payment is savings-only at `ceil(11*originalPremium/10)` under settled E-4 and gives no coverage; the second is the base premium plus the remaining savings top-up. Base-premium rounding excess remains in escrow. `AP01` precedes. | `R03`,`R04`,`R10`; `E-A06 PremiumPaid` plus `E-A06 PaymentRejected`; `F-A06`; `T01`,`T02`,`T07`,`T08`,`T09` |
| `A10` fileClaimCommitment / amendClaim | Claimant files `FileClaimInput`; original filer amends `(claimId,expectedVersion,newEvidenceHash,newEvidenceVersion,newFilingHash,nonce)` | Stage 2 of present funding period; incident may be earlier; all claimants admitted by incident and covered in funding period; one active claim/claimant/funding period; amendment only while FILED, same period, sequential version | Store incident and funding periods separately; retain v1 and every amendment; no whitelist/award/transfer. App flags >36 days; contract does not enforce the charter norm. | `R03`,`R06`, revisions; `ClaimFiled`, `ClaimFundingPeriodAssigned`, `ClaimAmended`; `F-A10`; `T03`,`T11`,`T13` |
| `A11` whitelistClaim | Secretary signs `(claimId,expectedEvidenceVersion,expectedEvidenceHash,expectedFilingHash,reviewHash,writeupHash,leaderReviewHash,nonce)` | Stage 2A of funding period; secretary; FILED; exact current version/hash/filing hash; claimants covered | Freeze exact reviewed version and review hashes; add to funding-period set. No post-whitelist content amendment. | `R06`,`R09`; `ClaimVersionFrozen`, `ClaimWhitelisted`; `F-A11`; `T03`,`T11` |
| `A12` finalizeClaim | Member signs/calls: `(fundingPeriodId,claimIds,nonce)` | `S3`; `D/F`, no overlay; covered non-defector; frozen whitelist set. May finalize all claims in one call. Optional explicit early finalization. | Atomically mark member finalized for each listed claim and release eligible LastMonth contribution into claim obligation. No direct claimant transfer; `A20` pays only a fully funded award. | `R03`,`R06`; `E-A12 ClaimFinalized(explicit=true)`; `F-A12`; `T03`,`T04`,`T11` |
| `A13` defect | Member signs/calls: `(fundingPeriodId,claimIds,nonce)` | `S3` only; `D/F`, no overlay; member covered for funding period or paid-invalid from the affected subgroup; not already defected; at least one whitelisted claim. No notice/leader approval and no pay-then-defect deadline. | Irrevocably remove member and return **all of the defector's own funds immediately** via `X05`. Record defector shortfalls for withdrawn contributions and count the member once per period. **Do not debit anyone's savings, invalidate subgroups, create paid-invalid cascades, or allocate shortfalls here.** Those effects occur only at `A15`. If the secretary exits, the top-ranked successor becomes secretary in this same transaction. | `R03`,`R04`,`R05`,`R06`,`R07`,`R09`; `E-A13 MemberDefected`; `F-A13`; `T04`,`T05`,`T08`,`T12`,`T16`,`T18` |
| `A14` closePremiumWindow | Permissionless caller; no protocol signer | Exactly due `T-S1-close`; idempotent; never discretionary. | Check **Next only**. Classify nonpayers unpaid-invalid (second miss outside fracture removes; first miss during fracture is a quit). Validate 4–7 paid subgroups. If fewer than three valid subgroups remain, terminate immediately with no emergency window. Otherwise mark paid-invalid, refund their premiums, create unpaid/paid-invalid shortfalls, allocate eligible savings, and open `PF` for 24 hours only if a residual remains. | `R02`,`R03`,`R04`,`R05`,`R07`,`R08`; `E-A14 PremiumWindowClosed`; `F-A14`; `T01`,`T05`,`T06`,`T07`,`T09`,`T10`,`T15`,`T16` |
| `A15` closeStage3 | Permissionless caller; no protocol signer | Exactly due `T-S3-close`; idempotent. | Every covered member who has not defected is finalized; `A08` is never consulted. Check **both escrows, claim first**, tally all window shortfalls, and only now debit savings/create cascades among members remaining at close. Repeat the three-valid-subgroup check under settled E-3; if fewer than three remain, record structural termination. Following E-1, preserve any open claim halt’s full 72-hour window and wait for its resolution before termination settlement. Pay fully funded awards; otherwise open `CH` for 72 hours and/or `PF` for 24 hours from this close, claim-first. Create no-claim refunds under queue rules. There is no PTD cure. | `R02`,`R03`,`R04`,`R05`,`R06`,`R07`,`R08`; `E-A15 Stage3Closed`; `F-A15`; `T02`,`T03`,`T04`,`T05`,`T08`,`T11`,`T12`,`T16`,`T18` |
| `A16` injectShortfall | Secretary signs/calls: `(shortfallIds[],amounts[])` | `PF` or `CH` only; secretary; IDs open; amount equals exact current residual; approval precedes. No prefunding and no injection outside an emergency window. | `X07` pulls funds; credit the selected escrow; reduce residual; mark injection a non-refundable gift to that obligation. If multiple escrows are open, cure claim first. If all cured, clear overlay and run due payout. Over-injection reverts. | `R04`,`R07`,`R09`,`R10`; `E-A16 SecretaryInjected`; `F-A16`; `T05`,`T08`,`T09`,`T10`,`T15`,`T16` |
| `A17` declareGracefulExit | Member signs/calls: `(finalPeriodId,noticeNonce)` | `D/F`, including `PF`/`CH`; **an exit declaration is available under any overlay**, and leaving is always available. With no claim in the present period, declaration must precede the next premium window; the current period is the final covered period and no further premium is due. With a claim in the present period, the declaration may still be recorded, but savings stay until settlement and the declaration does not finalize or defect; the member must resolve that choice through `A12`/`A13` when callable. A reorg-dependent request must leave time to complete before the next premium window (request-by-15th is settled `RD-2`). | Schedule effectiveness after the current period's final debits. Judge subgroup size at the next premium-window close, counting completed reorgs—not at declaration. If the subgroup would have fewer than four, classify the exit as a quit. On graceful effectiveness, release savings and queued refunds only after final debits; the current-period premium stays in escrow and the claim right/pledge remain. No recovery reset. If the member is secretary, the top-ranked successor becomes secretary in the same transaction. | `R02`,`R03`,`R05`,`R08`; `E-A17 GracefulExitDeclared` then `GracefulExitEffective`; `F-A17`; `T13` |
| `A18` quitOrRemove | Member signs/calls to quit: `(periodId,nonce)`; Advocate signs/calls to remove: `(memberId,periodId,nonce)` | `D/F`, including `PF`/`CH`; **a quit/removal declaration is available under any overlay**, and leaving is always available. Active member. In `S3` with an unresolved whitelisted-claim choice, the declaration may still be recorded, but it does not finalize or defect; the member must resolve that choice through `A12`/`A13` when callable. Advocate removal takes effect at the next premium period. | Record quit/removal without immediate savings allocation, paid-invalid cascade, or shortfall creation. Current-period coverage stands; subgroup structure is evaluated at the next premium-window close. Release savings and queued refunds only after debits for the last covered period are final. Quit resets recovery; structural/financial effects are deferred to `A14`/`A15`. If the departing/removed member is secretary, the top-ranked successor becomes secretary when the exit takes effect. | `R03`,`R04`,`R05`,`R07`,`R08`; `E-A18 MemberQuit` or `MemberRemoved`; `F-A18`; `T07`,`T12`,`T16` |
| `A19` sweepRefunds | Anyone calls `sweepRefunds()`; recipients are recorded owner keys, not caller-selected | Active or `Z`; scans at most 24 records. AVAILABLE is due; QUEUED is due at C(k+3) while fractured or after recovery. Zero-due calls are harmless. | Mark each due record PAID and push exact tokens via `X03`; failed transfer reverts the whole page/cursor. No savings, claimant awards, queue acceleration or redirect. | `R03`,`R04`,`R08`,`R10`; `RefundSwept`,`RefundSweepProgress`; `F-A19`; `T02`,`T08`,`T12`,`T13`,`T16` |
| `A20` claimPayout | Permissionless caller; claimant need not sign | Active cycle: award fully funded after `A12`/`A15`/`A16`. Termination: exact reserved entitlement in `Z`. Not previously paid; valid claimant. | Atomically mark award paid and call `X04`; failed transfer reverts payment state. Multiple active-cycle awards split one CR, ascending claim ID. No partial funded-award payout; termination pays only reserved entitlement. | `R04`,`R06`,`R10`; `E-A20 ClaimPaid`; `F-A20`; `T03`,`T05`,`T08`,`T10`,`T11`,`T16` |

### 4.3 Coverage changes, time, recovery, and termination

| ID / proposed call | Actor, signer, target; arguments | Availability and ordered guards | Transition / asset movement | Reads; event; UI; traces |
|---|---|---|---|---|
| `A21` scheduleCRChange | Secretary signs/calls: `(newCR,effectivePeriodId,nonce,deadline)` | **`D` only, no overlay, from day 16 until Stage 1 opens.** Positive CR; one pending change. App voting may unlock UI only and has no on-chain value. | Store pending change, not current CR. No claim whitelisted in the present period: effect at the upcoming Stage 1/current month-end. Claim whitelisted: effect at the Stage 1 at the end of next month, at least 18 days after signing. Compute prospective original premium/savings target; existing period CRs unchanged. Only a fracture at the effective instant stops the change. | `R01`,`R02`,`R06`,`R09`; `E-A21 CRChangeScheduled`; `F-A21`; `T14` |
| `A30` syncTime | Any caller; permissionless | Any non-`Z` state, or idempotent in `Z`; no role requirement. | Apply due `T-*` transitions and scheduled exits in §2 order, emit each result, then return. No discretionary window opening/closing. | `R01`–`R10` as due; `E-A30 TimeSynchronized(dueIds[])`; `F-A30`; `T12`,`T13`,`T14`,`T15`,`T17`,`T18` |
| `A31` terminate | Permissionless caller; no manual collapse | Only one of the two governing triggers: (1) an uncured shortfall after its 24-hour premium emergency or 72-hour claim emergency; (2) fewer than three valid subgroups at premium-window close. Settled E-3 repeats trigger (2) at A15; following E-1, an open claim halt keeps its full window and settlement waits for its resolution. No 50% or zero-member trigger. | Permanently set `Z`; reject new business actions; snapshot reserved claimant entitlement and convert remaining assets to refund/claim credits; no automatic bulk transfer. | `R01`,`R04`,`R06`,`R07`,`R08`; `E-A31 CommunityTerminated`; `F-A31`; `T06`,`T10`,`T15`,`T16`,`T18` |
| `A32` recoverFracture | Permissionless caller at `T-recovery`; no signer | Underlying `F`; the three completed periods preceding the current epoch period are clean. Initial trigger, defection and unpaid-invalid loss reset; graceful exit and paid-invalid classification do not. | Set base `D`; make all remaining `QUEUED` refunds due and pay them through bounded sweep pages to recorded wallets. No fresh queue, savings debit or claimant-award payment. | `R01`,`R02`,`R04`,`R08`; `E-A32 FractureRecovered`, `RefundSwept`; `F-A32`; `T12`,`T14` |

### 4.4 Required A-call examples and boundary outcomes

- `A01`: 12 founders in three groups of four, CR 12,000 → original premium 1,000; savings target 1,200; first savings-only payment 1,100 with no coverage; second required payment 2,200. Fewer than three valid subgroups, zero CR, fewer than two successors, duplicate keys, incomplete roster, or a caller other than the deployer agent reverts. Secretary/Advocate role sharing is valid at 12 or any other size.
- `A06`: requirement 1,237; paying 1,236 is under, refunds 1,236, and gives no coverage; paying 1,237 is exact; paying 1,240 applies 1,237 and credits 3. Paying twice returns a receipt/no-op only for the same nonce, otherwise `ALREADY_PAID`.
- `A13`: a pay-then-defect member receives all own funds immediately. No savings debit, paid-invalid cascade, or shortfall allocation occurs until `A15`; no 24-hour PTD clock starts. A late `A12` for the same member returns `ALREADY_DEFECTED`.
- `A14`: if only two valid subgroups remain at Stage 1 close, `A31` termination is immediate; no injection can create the missing subgroup.
- `A15`: two whitelisted claimants share CR 1,001 as 501 and 500. If only 999 is funded, neither award is partially paid; `A16` must cure 2. If both escrows are short, claim savings/injection priority comes first.
- `A17`: with no current-period claim, the current period is final and no further premium is due. Subgroup size is judged at the next premium close after completed reorgs; savings/queued refunds release only after final debits.
- `A21`: signed on March 16 with no current-period claim → upcoming March 26 Stage 1. Signed on March 16 with a current-period claim → April 26 Stage 1 (next month-end), never a 15-day shortcut. A fracture at the effective instant is the only stop.
- `A19`: withdrawing 100 with only 99 available reverts `BAD_AMOUNT`; transfer failure reverts the paid mark; after success a second withdrawal returns `ZERO_REFUND`.

## 5. Outbound calls, transfers, and internal bookkeeping

EVM accuracy: `X01` originates from the user's wallet/token transaction, not from an unsigned contract transaction. `X02`–`X05` and `X07` are contract-initiated external token calls inside A transactions. `X06` is internal ledger bookkeeping. `X08`/`X09` are rejection/unsupported paths, not successful asset movements.

| ID | Initiating interactions / executor | Recipient or target; asset and source | Exact amount / condition / priority | Failure and resulting obligation |
|---|---|---|---|---|
| `X01` approval call | Prerequisite to `A06`,`A16`; wallet owner | Token contract `approve(TandaPay,amount)`; no asset leaves wallet | Exact displayed `A06` payment amount (which may classify under/exact/over) or exact `A16` injection amount; precedes `X02`/`X07`. No standing cap; permits excluded. | Rejected approval leaves no allowance; UI blocks submission. Failed later payment does not undo approval. |
| `X02` transferFrom premium | `A06`; member reviews/signs/sends through injected browser wallet | Token `transferFrom(member,TandaPay,externalRemainder)`; member wallet → immutable Next escrow for a normal premium, or → the member's savings liability for the first initialization savings-only payment | `max(0,amount-validatedWalletCredit)`; credit applied first. The first initialization payment funds savings only at `ceil(11*originalPremium/10)` under settled E-4 and gives no coverage; the second funds the base premium plus remaining savings top-up. For normal premiums, underpayment is fully refundable with no coverage; exact payment funds the requirement; overpayment funds only the requirement and posts excess to refund credit. Base-premium ceiling excess stays in escrow. | False/revert/short delta reverts all `A06` state. Retry after correcting balance/allowance; no coverage until success. |
| `X03` refund transfer | `A19`; anyone may relay | Token `transfer(recordedOwner,amount)` for each due record in a bounded page; caller cannot choose recipient | Due AVAILABLE records, mature C(k+3) cohorts and recovery-flushed queues; paid-invalid base uses the same exact push at classification. | Entire current page reverts on failure; cursor/status/liabilities unchanged. Defector `X05` and claimant-only `X04` cannot be selected again. |
| `X04` claim payout | `A20` after `A12`,`A15`,`A16`, or `A31` reservation; permissionless | Token `transfer(claimant,award)`; fully funded LastMonth claim escrow in the active cycle, or exact reserved entitlement in `Z` | Active cycle: exact frozen award; multiple claimants split one CR; ascending claimant ID; no partial payout. Termination: exact reserved entitlement only. | Entire payout reverts on failure; award/entitlement remains funded/unpaid and retryable. |
| `X05` defector transfer | `A13`; defector signs | Token `transfer(defector,total)`; all defector-funded escrow contributions plus remaining individual savings | All own funds immediately. Subtract from every affected escrow and record shortfalls, but perform no savings allocation or subgroup cascade until `A15`. | Entire defect transaction reverts; membership/defection/shortfall records do not occur. Retry safely by member/period nonce. |
| `X06` savings bookkeeping internal | `A14`,`A15`,`A31` | Individual savings liability → designated escrow obligation; no token call | Only at the two close checks. `A14`: Next only. `A15`: claim first, then Next. All defector subgroup tiers before one pooled community remainder; unpaid/paid-invalid community-wide; paid-invalid excluded from Next burden but liable for old-subgroup defectors in the claim check. | No external failure; conservation/no-negative checks revert the whole transition if violated. |
| `X07` injection transferFrom | `A16`; current secretary | Token `transferFrom(secretary,TandaPay,amount)`; secretary wallet → selected shortfall escrow | Exact residual for each selected shortfall; claim before Next; only during `PF`/`CH`. | False/revert/short delta reverts all selected cures. A role handover never changes amount/deadline. |
| `X08` direct native fallback reject | Any direct native transfer or non-payable fallback | TandaPay receive/fallback | No accepted native asset path; revert `BAD_TOKEN`. Forced native balance is not configured-token protocol liability and cannot be swept. | Sender transaction reverts where possible; forcibly sent native is outside configured-token conservation. |
| `X09` unsupported token reject | Any attempted payment/injection/refund in wrong token | TandaPay asset guard | Only token fixed at `A01`; native, fee-on-transfer, rebasing, ERC-777 and arbitrary tokens rejected `BAD_TOKEN`. A plain transfer of the configured token cannot call this guard and is handled as stranded `X` below. | Revert before state change for recognized calls. No swap, rescue, or conversion path. |

### 5.1 Termination settlement (`IC-04`)

Termination is a ledger snapshot, not an automatic bulk transfer. Claim entitlement is protected before refunds:

1. Defectors already received `X05`; they have no remaining balance.
2. For each underfunded LastMonth claim escrow, preserve the remaining balance as claim-owed. Finalized eligible entitlement is attributed among the settled `SPLIT_PERIOD_CR` awards by recorded finalized eligible weights where positive weights exist: `floor(E * claim.finalizedEligibleWeight / totalFinalizedEligibleWeight)`, capped at each provisional award, with residual units to the lowest claim ID with positive weight. Any amount that cannot yet be attributed remains reserved potential claim entitlement and MUST NOT become a member refund. There is no revoked/absent-auto-finalize category: every covered non-defector finalizes at `A15`.
3. Any escrow surplus above reserved awards is refundable to contributors pro rata by recorded base contribution, with lowest member ID receiving residual units. Secretary injections are gifts, not member contribution weights.
4. Next/current escrow with no claim obligation returns remaining premiums to contributors pro rata; individual savings return in full. Unused injection amount remains community-owned and is applied to outstanding claim/refund obligations before member refunds; it creates no secretary debt.
5. Every resulting refund is `AVAILABLE`; `A19`/`X03` pays it. Claimant reserved credits remain payable by `A20`/`X04` even in `Z`. No new business action is accepted in `Z`.

### 5.2 Stranded-token conservation (`X`)

Configured ERC-20 tokens that arrive by a plain `transfer` never execute TandaPay code and cannot be rejected. They are recorded in a separate stranded bucket `X`, outside all protocol liabilities:

```text
B = U + S + Q + L + X
```

`X` never counts toward an escrow, cure, refund, claim, savings target, or termination distribution; it cannot be withdrawn and remains after termination. Unsupported recognized calls still revert under `X09`. `[GP-11]`, `[CORR C-23]`.

## 6. Read-only inventory

Reads are `eth_call`/indexer projections; they never mutate state. UI uses canonical `R01`–`R10` directly, with no aliases or renumbering; `U11`–`U14` are UI-only labels, not contract read IDs. UI combines confirmed on-chain state with explicitly labelled off-chain evidence/notification data. `pendingMaterialization` derives from `R02` and is not presented as already finalized.

| ID | Read group and minimum returned data | Consumers / purpose |
|---|---|---|
| `R01` community | `communityId,charterHash,timeZone,baseState,overlay,CR,originalPremium,savingsTarget,membershipAtCRSet,current/next/lastMonthPeriodIds,pendingCRChange,fractureStableCount,terminationReason` | Dashboards; gating; CR/fracture/termination |
| `R02` clock | `chainTimestamp,localCalendar,periodBounds,S1/S2A/S2B/S3,freeze/halt deadlines,dueTransitions,pendingMaterialization,lastMaterializedAt` | Deadlines, catch-up, background execution |
| `R03` member | `memberId,key,status,subgroup,paidPeriods,coverageByPeriod,savings,queued/available/paid refunds,joiningPledgeRecorded,nonces,gracefulExit` | Dashboard, eligibility, signing, previews |
| `R04` period/escrow | Immutable `periodId,kind,CR,balance,eligibleBalance,obligations,shortfalls,contributions,funded,settled,roundingSurplus` | Payment, close, injection, payout, conservation |
| `R05` subgroup | `subgroupId,leader,roster,paidCount,valid,invalidReason,pendingAssignments,leaderInactiveSince` | Invitation, acceptance, regrouping, succession |
| `R06` claim | `claimId,incidentPeriod,claimants,evidenceHash/version,status,whitelistSetCommitment,award,finalizedBy,defectedBy,paidAmount,reservedEntitlement` | Filing through payout |
| `R07` shortfall | `shortfallId,cause,escrowId,amount,allocations,residual,deadline,status,priority` | Freeze/halt and injection preview |
| `R08` refund | `refundId,member,sourcePeriod,class,amount,queuedAt,eligibleAt,status,holdReason` | Queue, withdrawal, termination |
| `R09` roles | `secretary,advocate,subgroupLeaders,successors,pendingHandover,nominees,deadlines,roleNonces` | Governance and authority verification |
| `R10` token | `tokenAddress,decimals,memberBalance,allowance,contractBalance,strandedX,supported,supplyDeltaChecks` | Approval, payment/injection, stranded-token diagnosis |

## 7. Canonical event inventory

Every event includes `communityId`, `chainId`, `transactionHash`, `logIndex`, and `blockTimestamp`. IDs are stable canonical labels; an ABI may encode them as named Solidity events. Events notify/index UI state but never replace ledger verification. Retired `E-A07`, `E-A09`, `E-A22`, and `E-T10 PTDEnded` do not exist.

| Event | Emitted by | Required payload / UI update |
|---|---|---|
| `E-A01 CommunityInitialized` | `A01` | Charter, zone, CR, roles, successors, period/escrow IDs; open dashboard |
| `E-A02 SubgroupCreated` | `A02` | Subgroup/leader/effective period; refresh roster |
| `E-A03 MemberInvited` | `A03` | Member/invitee/nonce/expiry; show invitation |
| `E-A04 AssignmentApprovedByLeader` | `A04` | Assignment/member/destination/leader/hash/effective period; enable decision |
| `E-A05 AssignmentAccepted` / `AssignmentRejected` | `A05` | Assignment/member/from/to/outcome/effective period; update roster |
| `E-A06 PremiumPaid` / `PaymentRejected` | `A06` | Period/member/base/replenishment/external/credit/excess/outcome |
| `E-A08 JoiningPledgeRecorded` | `A08` | Member/admission time; irrevocable pledge record; no revocation control |
| `E-A10 ClaimFiled` | `A10` | Claim/incident/claimants/evidence hash/version |
| `E-A11 ClaimWhitelisted` | `A11` | Claim/incident/claimants/evidence/secretary/self-claim flag; publish review/warning |
| `E-A12 ClaimFinalized` | `A12` or `T-S3-close` | Claim/member/incident/explicit flag/nonce; update weight |
| `E-A13 MemberDefected` | `A13` | Member/period/claims/refund/shortfall IDs/subgroup/successor takeover if applicable |
| `E-A14 PremiumWindowClosed` | `A14` | Period/statuses/paid-invalid IDs/shortfalls/freeze deadline or structural termination |
| `E-A15 Stage3Closed` | `A15` | Incident/outcomes/awards/shortfalls/halt and/or freeze deadlines/structural check |
| `E-A16 SecretaryInjected` | `A16` | Shortfall/escrow/amount/residual after |
| `E-A17 GracefulExitDeclared` / `GracefulExitEffective` | `A17` or due `A30` | Member/effective period/final premium/classification; declared versus effective outcome |
| `E-A18 MemberQuit` / `MemberRemoved` | `A18` | Member/period/refund IDs/deferred structural effect |
| `E-A19 RefundWithdrawn` | `A19` | Refund IDs/member/amount; mark paid |
| `E-A20 ClaimPaid` | `A20` | Claim/claimant/award/escrow; mark paid |
| `E-A21 CRChangeScheduled` | `A21` | Change ID/new CR/effective period/earliest time |
| `E-A23 SecretarySuccessorsSet` | `A23` | Successor IDs/list version |
| `E-A24 SecretaryHandoverRequested` | `A24` | Request/nominee/deadline |
| `E-A25 SecretaryRoleAccepted` | `A25` | Request/old/new secretary |
| `E-A26 EmergencySecretaryHandoffNominated` / `Completed` | `A26` | Request/nominee/two nominators/outcome |
| `E-A27 MemberKeyReplaced` | **Retired** | Removed from ABI; no producer/listener |
| `E-A28 AdvocateChanged` | `A28` | Old/new advocate |
| `E-A29 SubgroupLeaderChanged` | `A29` | Subgroup/old/new leader |
| `E-A30 TimeSynchronized` | `A30` | Due IDs/applied/skipped/current state |
| `E-A31 CommunityTerminated` | `A31` | Reason/unmet escrow or subgroup count/amount/entitlements/refund IDs |
| `E-A32 FractureRecovered` | `A32` | Stable count/newly released `QUEUED` refund IDs only |
| `E-AP01 ApprovalObserved` | `AP01` consumption | Token/spender/owner/amount |
| `E-T01 Stage2AOpened`, `E-T02 Stage2BOpened`, `E-T03 WhitelistFrozen`, `E-T04 PeriodAdvanced`, `E-T05 RefundsAvailable`, `E-T06 QueueReleased`, `E-T07 CRChangeEffective`, `E-T08 FreezeEnded`, `E-T09 HaltEnded`, `E-T11 HandoverExpired` | Time triggers | Trigger ID, timestamp, affected IDs, outcome |

## 8. Time-trigger inventory

A trigger is a deterministic due transition, not an independently signed transaction. Any caller may materialize it through `A30`, the naturally corresponding A call, or another valid A call after automatic catch-up. Gas sponsorship is an implementation/UI service choice and grants no authority.

| Trigger | Exact effective instant | Materializing call / executor | Effect and event |
|---|---|---|---|
| `T-S1-close` | Local midnight starting day 1 | `A14`; permissionless | Close premiums; check Next only; classify/allocate/refund; open 24-hour freeze if short; terminate immediately if fewer than three valid subgroups; `E-A14` |
| `T-ME` | Same local month-end instant, after any expiry termination | `A30`; permissionless | Next→Current, old Current→LastMonth, create next escrow; `E-T04 PeriodAdvanced` |
| `T-S2A` | Start of day 1, local time | `A30`; permissionless | Open filing/whitelisting; `E-T01` |
| `T-S2B` | Start of day 16, local time | `A30`; permissionless | Close whitelisting, freeze claimant set, compute split awards; open CR signing in `D`; `E-T02`,`E-T03` |
| `T-S3-close` | Local midnight starting day 4 | `A15`; permissionless | Finalize every covered non-defector; check claim then Next; allocate all window shortfalls; repeat the subgroup check under settled E-3 (which follows E-1); settle or open emergencies; `E-A15` |
| `T-freeze-end` | `T-S1-close + 24 elapsed hours`, or `T-S3-close + 24 elapsed hours` for a Next residual found at `A15` | `A31`; permissionless | If still short terminate; otherwise clear freeze; `E-T08` |
| `T-halt-end` | `T-S3-close + 72 elapsed hours` | `A31`; permissionless | If claim still short terminate; otherwise clear halt/pay; `E-T09` |
| `T-day4` | Start of day 4, local time, after Stage 3 settlement | `A30`; permissionless | Normal no-claim refunds become due liabilities; `A19` pays recorded wallets |
| `T-CkPlus3` | Source month Stage 3 close plus three scheduled period boundaries (F1 source pays at end of F4), while fractured | `A30` or `A19`; permissionless | Oldest due cohort pays recorded wallets without resetting source age; `RefundSwept` |
| `T-CR-effective` | Upcoming Stage 1 if no claim was whitelisted when signed; otherwise Stage 1 at the end of next month (at least 18 days after signing) | `A30`; permissionless | Apply pending CR only if `D`; a fracture at this instant stops it; recalculate original premium/target; `E-T07` |
| `T-recovery` | Current epoch period whose three preceding completed periods are clean (first possible F5 after trigger F1) | `A32`; permissionless | F→D; all remaining queued refunds become due and bounded `A19` pages pay recorded wallets; `E-A32` |
| `T-handover` | 24 elapsed hours after ordinary handover request | `A30`; permissionless | If nominee has not accepted, top-ranked successor becomes secretary; `E-T11 HandoverExpired` plus `SecretarySucceeded` |

Elapsed-hour cure periods use exact seconds, including across daylight-saving changes. Calendar windows use local midnight; no three-local-day interval is assumed to equal 72 elapsed hours. Boundary priority is §2.4. `T-CkPlus3` and `T-day4` create due liabilities; permissionless `A19` performs actual wallet payments via `X03`. The local 25th is a fallback sweep occasion, not a hold. There is no `T-PTD-end`.

## 9. State/window availability matrix

`Y` = callable if row guards pass; `—` = contract-rejected; `T` = only by due trigger; `C` = only for described conditional cure/payout; `R` = refund withdrawal only. UI enablement follows this matrix, but on-chain guards are authoritative. `I` is `INITIALIZED`; the `S1`–`S3` columns apply to `D/F` (`DEFAULT`/`FRACTURED`) unless a row states otherwise. `F` permits existing-member subgroup creation/regrouping for a future period, forbids new-member admission and CR effectiveness, queues refunds, and resets recovery on quit/defection or unpaid-invalid.

| Call | U | I | S1 | S2A | S2B | S3 | PF | CH | Z |
|---|---|---|---|---|---|---|---|---|---|
| A01 initialize | Y | — | — | — | — | — | — | — | — |
| A02 createSubgroup | — | Y | Y | Y | Y | Y | — | — | — |
| A03 invite/admit | — | Y | Y | — | — | — | — | — | — |
| A04 leader approve assignment | — | Y | Y | Y | Y | Y | — | — | — |
| A05 member accept/reject | — | Y | Y | Y | Y | Y | — | — | — |
| A06 payPremium | — | Y* | Y | — | — | — | — | — | — |
| A08 recordJoiningPledge | — | Y | Y | Y | Y | Y | — | — | — |
| A10 fileClaimCommitment | — | — | — | Y | Y | — | — | — | — |
| A11 whitelistClaim | — | — | — | Y | — | — | — | — | — |
| A12 finalizeClaim | — | — | — | — | — | Y | — | — | — |
| A13 defect | — | — | — | — | — | Y | — | — | — |
| A14 closePremiumWindow | — | — | T | — | — | — | — | — | — |
| A15 closeStage3 | — | — | — | — | — | T | — | — | — |
| A16 injectShortfall | — | — | — | — | — | — | C | C | — |
| A17 declareGracefulExit | — | — | Y | Y | Y | Y | Y | Y | — |
| A18 quitOrRemove | — | — | Y | Y | Y | Y | Y | Y | — |
| A19 sweepRefunds | — | Y | Y | Y | Y | Y | Y | — | Y |
| A20 claimPayout | — | — | — | — | — | C | — | C | C |
| A21 scheduleCRChange | — | — | — | — | Y | — | — | — | — |
| A23 setSecretarySuccessors | — | Y | Y | Y | Y | Y | — | — | — |
| A24 requestSecretaryHandover | — | Y | Y | Y | Y | Y | — | — | — |
| A25 acceptSecretaryRole | — | Y | Y | Y | Y | Y | — | — | — |
| A26 emergencySecretaryHandoff | — | — | — | — | Y | — | — | — | — |
| A27 replaceMemberKey | Retired | — | — | — | — | — | — | — | — |
| A28 setAdvocate | — | Y | Y | Y | Y | Y | — | — | — |
| A29 setSubgroupLeader | — | Y | Y | Y | Y | Y | — | — | — |
| A30 syncTime | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| A31 terminate | — | — | T | — | — | T | T | T | — |
| A32 recoverFracture | — | — | — | — | — | — | — | — | — |

Additional qualifications:

- Retired `A07`, `A09`, and `A22` intentionally have no rows. `A02`/`A04`/`A05` are available in `F` only for existing members and always take effect in a future premium period.
- `A06` in `I` (`Y*`) is restricted to the first and second initialization payments; the `S1` entry is the normal `D/F` (`DEFAULT`/`FRACTURED`) premium payment. `A08` remains a standalone active joining-pledge call.
- In `PF`/`CH`, only secretary injection, exit declaration/quit (`A17`/`A18`), permissionless `A19` for already-due refunds, `A20` when funded, `A30`, and due `A31` are callable. `A17`/`A18` declarations are allowed under any overlay; exit funds still wait for final debits. No member finalize/defect/role action during halt. Automatic secretary succession remains callable as structure when an exit takes effect.
- `A20` in `Z` pays only credit reserved by `IC-04`; it creates no award. `A19` never accelerates immature queues, pays savings, or touches claimant-only awards; token failure reverts its current page.
- `A17`/`A18` declarations remain available in `S3`, including under an overlay. They do not resolve an outstanding whitelisted-claim choice: the member must still use `A12`/`A13` when those calls are available. `A18` cannot bypass defection rights/obligations.
- `A21` is available only in `S2B` while `D`; `A26` only on days 16–26. `A32` is available in underlying `F` at `T-recovery`, even while another window is active; dashes mean no ordinary window, not that the trigger is forbidden.
- `A31` in `S1`/`S3` is trigger-only for the structural subgroup check; it is never a manual collapse path.
- After a missed executor deadline, `A30` catches up in canonical order. Actions in a logically closed window revert even if the closing event is not yet mined.

## 10. Archived, retired, and excluded candidate disposition

| Candidate | Disposition | Canonical replacement / reason |
|---|---|---|
| `A07` / `F-A07` / `E-A07` autopay mandate | **Retired; no replacement ID** | Browser reminder/prefill only; member-signed `A06`. No automatic execution, pre-signing, cap, or third-party executor. |
| `A09` / `F-A09` / `E-A09` revoke auto-finalize | **Retired; no replacement ID** | Silence keeps the joining pledge; every covered non-defector finalizes at `A15`. |
| `A22` / `F-A22` / `E-A22` cancel CR change | **Retired; no replacement ID** | `A21`; only fracture at effect stops a signed change. |
| `T-PTD-end` / `E-T10 PTDEnded` / PTD cure overlay | **Retired; no replacement ID** | Exactly two checks: `A14` Next only; `A15` both, claim-first. |
| `[S9] addMemberToCommunity`, `createSubgroup`, `assignMemberToSubgroup`, `approveSubgroupAssignment`, `approveNewSubgroupMember` | Supported behavior, superseded authority/signatures | `A02`–`A05`; Advocate admits, receiving leader approves, member accepts; future-period effect |
| `[S9] joinCommunity` savings-only | Superseded | `A06`; full payment immediate coverage; savings-only amount `ceil(11*originalPremium/10)` under settled `E-4` |
| `[S9] initiateDefaultState`, `updateCoverageAmount`, `advancePeriod`, `extendPeriodByOneDay`, `updateMemberStatus` | Superseded | `A01`,`A21`,`A30`,`T-*`; no secretary clock/immediate CR write |
| `[S9] whitelistClaim`, `submitClaim`, `defectFromCommunity`, `payPremium` | Supported semantics, corrected guards/accounting | `A06`,`A10`–`A13`; calendar, settled denominator, no-race `A15` allocation |
| `[S9] injectFunds`, `divideShortfall` | Merged/superseded | `A14`,`A15`,`A16`; two close checks, water-fill plus residual injection |
| `[S9] withdrawClaimFund`, `issueRefund`, `withdrawRefund`, `emergencyRefund` | Supported payout/pull, superseded timing | `A19`,`A20`,`A31`; no forfeiture/partial active-cycle payout |
| `[S9] defineSecretarySuccessorList`, `handoverSecretaryRoleToSuccessor`, `acceptSecretaryRole`, `emergencySecretaryHandoff` | Supported implementation basis, corrected | `A23`–`A26`; at least 2 successors, one-sided/emergency/automatic succession |
| `[S9] beginEmergency`, `emergencyWithdraw`, `endEmergency`, `CommunityStates.EMERGENCY` | Excluded | No Emergency enum/arbitrary rescue transfer |
| `[S9] leaveSubgroup`; `[ITandaPay] leaveFromASubGroup`, `exitSubGroup` | Excluded as standalone bypass | `A17`,`A18`,`A13` preserve final-debit/exit semantics |
| `[S1]`/`[S9]` manual collapse and cancel | Excluded | `A31` only on the two governing triggers |
| Emergency Defense Fund | Excluded | No asset bucket/activation path |
| Zero-valid-member or 50% membership-loss trigger | Excluded | Only fewer than three valid subgroups or overdue uncured shortfall |
| Fixed 30/36/90-day counters | Superseded/excluded | Calendar; three-period fracture queue/recovery; 36-day incident limit is app norm only |
| Contract vote / claim popularity vote | Excluded | App vote never decides on-chain validity |
| Federation / cross-community portability | Excluded | Single-community scope |
| Permits / native / arbitrary tokens | Excluded | `AP01`, `X08`,`X09`; approval-only configured ERC-20 |

## 11. Flow and trace index

Active `F-Axx` flows map one-to-one to active A calls and share the transaction-state handling in §2.8. `F-AP01` is the token approval flow. Retired flows are listed only in §3.1/§10. `F-A30` is the visible background/time status flow; `F-A14`,`F-A15`,`F-A20`,`F-A31`,`F-A32` remain visible even when execution is permissionless. Each preview shows asset spent/received, savings debit, refund credit versus transfer, coverage change, subgroup consequence, deadline, and irreversible effect. Every flow has awaiting-signature, signer-rejected, submitted, pending, confirmed, reverted, dropped/replaced, disconnected, stale, and safe-resume states.

| Trace | Required worked scenario | Principal IDs exercised |
|---|---|---|
| `T01` | Initialization, joining pledge, first two payments; D-03 settled | `A01`–`A06`,`A08`,`A14`,`AP01`,`X02`,`T-S1-close`,`T-ME` |
| `T02` | Ordinary no-claim cycle and refund | `A06`,`A15`,`A19`,`X03`,`T-day4` |
| `T03` | Explicit finalization and unconditional inaction finalization/payout | `A08`,`A10`–`A12`,`A15`,`A20`,`X04` |
| `T04` | Defection before paying next premium; no allocation until `A15` | `A12`,`A13`,`A15`,`X05` |
| `T05` | Pay-then-defect, two shortfalls settled at `A15`, no PTD timer | `A13`,`A15`,`A16`,`A20`,`X05`,`X06` |
| `T06` | Subgroup below four; immediate structural termination fork; regroup success/failure | `A02`–`A05`,`A14`,`A18`,`A29`,`A31` |
| `T07` | Unpaid-invalid grace, return, second miss, fracture quit | `A03`–`A06`,`A14`,`A18` |
| `T08` | 22-member CR 2,200 example; three equal 320 defector pushes; claim-first `A15` allocation | `A06`,`A13`–`A16`,`A19`,`A20` |
| `T09` | Unequal/zero savings, indivisible units, exhaustion, injection; no rounding shortfall | `A06`,`A13`–`A16`,`A20`,`X06`,`X07` |
| `T10` | Missed claim cure and termination entitlements | `A15`,`A16`,`A19`,`A20`,`A31`,`T-halt-end` |
| `T11` | Multiple whitelisted claimants/claims under settled `SPLIT_PERIOD_CR`; silence finalizes | `A10`–`A15`,`A20` |
| `T12` | Long fracture, rolling maturity, reset, recovery, QUEUED-only flush | `A13`–`A15`,`A18`,`A19`,`A30`,`A32`,`T-Nminus3`,`T-recovery` |
| `T13` | Revised graceful exit: current period final, no further premium, size at next close | `A10`,`A17`,`A19` |
| `T14` | CR signing day 16–Stage 1; no-claim current end; claim next end ≥18 days; fracture-only stop | `A21`,`A30`,`A32`,`T-CR-effective` |
| `T15` | Missing roles, offline members, ≥2 successors, one-sided/emergency handover, inactivity | `A08`,`A14`,`A23`–`A30`,`T-handover` |
| `T16` | Termination refunds and claimant entitlements; no rounding-residue termination | `A13`,`A16`,`A19`,`A20`,`A31` |
| `T17` | Calendar/DST/leap boundaries, catch-up, replay and atomic failure; no PTD rows | All active guards, `A30`, all active `T-*` |
| `T18` | Secretary defects during Stage 3; immediate own-funds push; top-ranked successor in same transaction; `A15` allocation | `A13`,`A15`,`A23`,`A30`,`E-A13` |

## 12. Settled edges and readings

The owner Reply (`../../Reply-to-StepFun-Build-Inputs.md`, lines 15–17) approves E-1–E-4 and RD-1–RD-4 as written. They are settled policy, not open questions. E-3 follows E-1.

| ID | Status | Settled implementation |
|---|---|---|
| `E-1` | **SETTLED** | If premium-side termination is due while a claim halt remains open, the claim keeps its full 72 hours; termination settlement waits for the claim window to resolve. |
| `E-2` | **SUPERSEDED by D-16** | Paid-invalid uncovered base is paid to the recorded wallet when classification materializes; savings remain subject to legitimate obligations. |
| `E-3` | **SETTLED** | Repeat the three-valid-subgroup check at A15 after pay-then-defect. Structural termination follows E-1: it does not shorten an open claim halt and settlement waits for that window to resolve. |
| `E-4` | **SETTLED** | Newcomer savings-only month uses `ceil(11*originalPremium/10)`. |
| `RD-1` | **SETTLED** | Secretary injection has no cap; transparency is the safeguard. It cannot validate a subgroup or pay a non-whitelisted claim. |
| `RD-2` | **SETTLED** | The old 15-day notice is the reorg deadline; reorg requests are due by the 15th. |
| `RD-3` | **SETTLED** | Six successors above 35 members is app guidance, not a contract rule. |
| `RD-4` | **SETTLED** | One-sided fallback, top-ranked fallback on differing emergency nominations, days 16–26/once-per-period emergency handoff, and replaced-secretary placement in the vacated succession position apply. |

## December 7 gas-bounded redesign delta

| ID | Canonical surface | Signer / gas payer | Required change |
|---|---|---|---|
| A06 | `payPremium(periodId,maxAmount,nonce,appSentAutopay)` | member / member native gas | Exact gross; automatic AVAILABLE credit; external-only approval; zero-pull signed transaction |
| A10 | `fileClaimCommitment`; private app amendments | filer / filer native gas only for filing | No on-chain amendment transaction/event; encrypted version archive and handoff |
| A11 | `whitelistClaim(claimId,version,bundle,review,writeup,leader,nonce,deadline)` | secretary / secretary native gas | Three unique claimants max; cap rejects before nonce; final private bundle frozen |
| A19 | `sweepRefunds()` | anyone / caller native gas | Bounded actual wallet payment to recorded owners; C(k+3) queue; recovery flush; claimant awards/savings excluded |
| A20 | `claimPayout(periodId)` | entitled connected claimant only / claimant native gas | One pull, no expiry; wrong caller and duplicate reject; no atomic all-awards push |
| A30 | `advance(maxSteps)`, `pendingSteps`, `maintenanceProgress` | anyone / caller native gas | Canonical bounded prefix; monotonic jobs; no no-arg overload; separate maintenance authorization |
| A31 | terminal checkpoint via A30 | anyone / caller native gas | Protected claimant reserves plus paged member terminal credits; no eager per-source refunds |

All candidate whole transactions are subject to the December 8 owner-corrected ceiling: 8,000,000 gas per CREATE and 4,000,000 gas per post-creation transaction. Stricter operation budgets remain non-blocking targets. Historical gas reports are not rewritten.
