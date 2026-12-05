# TandaPay Transaction Matrix

**Status:** documentation coverage matrix; protocol implementation and tests not performed.  
**Governing policy:** December 2–3, 2026 owner answers plus the subsequent settled pay-then-defect correction. This matrix uses the canonical IDs and shared policy in [TANDAPAY-DECISIONS-AND-COVERAGE.md](TANDAPAY-DECISIONS-AND-COVERAGE.md).  
**Companion specification:** [TANDAPAY-COMPLETE-SPECIFICATION.md](TANDAPAY-COMPLETE-SPECIFICATION.md) (architectural baseline; where its OPEN text conflicts with the policy below, the owner record controls).  
**Companion deliverables:** [TANDAPAY-UI-TRANSACTION-FLOWS.md](TANDAPAY-UI-TRANSACTION-FLOWS.md) and [TANDAPAY-WORKED-TRANSACTION-TRACES.md](TANDAPAY-WORKED-TRANSACTION-TRACES.md). Their policy-sensitive sections were re-read during this reconciliation. All 32 flows, direct canonical `R01`–`R10` reads, UI-only `U11`–`U14` labels, all 17 traces, and D-01–D-03 handling use the same ID model; the canonical specification and this corrected matrix control any stale companion wording. There is no read-ID alias or renumbering layer.

## 1. Scope, notation, and authority

- `A01`–`A32` are state-changing TandaPay entry points. `AP01` is a separate inbound transaction to the configured ERC-20, not a TandaPay call. Permits are excluded; the supported asset path is explicit ERC-20 `approve` followed by `transferFrom`.
- `X01`–`X09` are outbound external calls or explicitly internal bookkeeping. `R01`–`R10` are read groups. `E-Axx` is the canonical event for the same-numbered A call. `E-T*` records time materialization; `E-AP01` records approval observation.
- `F-Axx` names the matching UI flow. `T01`–`T17` are the worked-trace contracts. Source labels are defined in the decisions document.
- Direct calls require `msg.sender` to be the actor. Embedded EIP-712 authorizations are used only where stated. Asset sender, transaction signer, caller, and beneficiary are distinguished below.
- Windows are half-open `[start,end)` in the configured IANA time zone, materialized against chain time. Calendar midnight, not a fixed 36-day counter, controls. A call at a closing instant is late.
- Base state is `U` (uninitialized), `I` (initialized), `D` (default), `F` (fractured), or `Z` (terminated). Exactly one overlay may exist: none, `PF` (premium freeze), or `CH` (claim halt). `PF`/`CH` preserve `D` or `F`; they are not a fifth base state.
- `S1` = last three calendar days of the prior month; `S2A` = days 1–15; `S2B` = day 16–month end; `S3` = first three days of the next month. `Current`, `Next`, and `LastMonth` are immutable period-labelled escrow obligations, even when their display role changes.
- `D/F` means both base states, subject to row restrictions. `Z` permits only refund withdrawal and idempotent time synchronization; it never permits new premiums, claims, membership, role changes, CR changes, or restart.
- Secretary and Advocate are distinct authorized role assignments. The same nonzero address may hold both only while the current valid member count is **12–24 inclusive**; at 25 or more members, or below 12, the two assignments must use different addresses. Every role assignment must satisfy it, including Advocate replacement (`A28`) and ordinary/emergency secretary handover (`A25`/`A26`).

## 2. Shared transaction atomicity and replay policy

1. **One A call is one atomic EVM transaction.** Guards, nonce consumption, signature verification, token pull, all ledger writes, every outbound transfer, and every event commit together or revert together. A reverted token transfer does not roll back the separate prior ERC-20 approval. No TandaPay ledger/event change survives a failed A call.
2. **Effects-before-interactions, then reentrancy lock.** Mark authorizations/obligations consumed and update balances before `transferFrom`/`transfer`; recheck post-transfer balance deltas. Only the configured conventional ERC-20 is supported. A false return, revert, insufficient balance/allowance, or short delta reverts the entire A call.
3. **No independent contract transaction.** `X*` calls and time transitions occur inside an A call. Permissionless execution materializes a due calendar effect; it does not create a privileged keeper. If nobody calls, reads report the logically due transition as `pendingMaterialization`; the next valid call or `A30 syncTime` applies all due transitions in canonical order before its own action.
4. **Canonical catch-up order.** At one timestamp: freeze/halt/PTD expiry and termination; `T-ME`; `T-S1-close`; `T-S2A`; `T-S2B`; `T-S3-close`; `T-freeze-end`; `T-halt-end`; `T-PTD-end`; `T-day4`; `T-Nminus3`; `T-CR-effective`; `T-recovery`; `T-handover`. Within a trigger: ascending period, shortfall, member, claim, refund ID. Already-applied due effects are skipped.
5. **Stable failures.** `NOT_INITIALIZED`, `ALREADY_INITIALIZED`, `WRONG_ROLE`, `INVALID_SIGNATURE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `BAD_DOMAIN`, `BAD_ADDRESS`, `BAD_AMOUNT`, `BAD_TOKEN`, `WINDOW_CLOSED`, `WINDOW_NOT_OPEN`, `STATE_FORBIDDEN`, `HALTED`, `FROZEN`, `TERMINATED`, `NOT_MEMBER`, `ALREADY_PAID`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED`, `INVALID_SUBGROUP_SIZE`, `LEADER_APPROVAL_REQUIRED`, `CLAIM_NOT_ELIGIBLE`, `CLAIM_NOT_WHITELISTED`, `SHORTFALL_OPEN`, `NOTHING_DUE`, `ZERO_REFUND`, `TRANSFER_FAILED`, `REENTRANT_CALL`. Business rejection reverts without state change. Signer rejection before submission is UI-only.
6. **Repeat/conflict behavior.** Exact replay of a successful action returns its stored receipt as a no-op when nonce/hash matches; conflicting replay reverts with the relevant `ALREADY_*` error. `A30` is idempotent. `A13` permanently wins over `A12`/automatic finalize. `A09` wins only before Stage 3 close. Replaying `A22` after cancellation/effect is a no-op; it never resurrects a change.
7. **Approval is not arbitrary spending authority.** `AP01` allowance is bounded by the displayed exact amount (or standing cap for `A07`). TandaPay pulls only the amount fixed by validated `A06`/`A16`. Approval alone changes no coverage, membership, or claim outcome.
8. **UI recovery.** Read `R01`–`R10` after restart/reconnect; match transaction hash and canonical event IDs. A dropped/replaced transaction is resolved by nonce/hash, never blind resubmission. Notifications are never protocol prerequisites.

## 3. Inbound token approval and delegated authorizations

| ID | Target / signer | Caller / asset sender | Authorization and funds | Atomicity | Reads / event / UI / trace |
|---|---|---|---|---|---|
| `AP01` approve | Configured ERC-20; member or secretary | Relayer may submit signed token tx; token pulls from that wallet | `approve(spender=TandaPay,amount)`; exact displayed payment/injection or standing autopay cap. No native value. Token-level revocation supported; permits excluded. | Separate prior transaction; required before `X02`/`X07`. | `R10`; `E-AP01 ApprovalObserved(spender,amount,nonce)` on consumption; `F-A06`,`F-A07`,`F-A16`; `T01`,`T08`,`T10` |
| `A07` authorizeAutopay | TandaPay; member | Executor may later call `A06`; asset sender remains member | EIP-712 `AutopayAuthorization(member,periodId,maxAmount,nonce,deadline)`; period-specific cap and token. No funds move. Replaced nonce or expiry revokes. | Separate authorization; later `A06` atomically pulls validated amount only. | `R03`,`R04`,`R10`; `E-A07`; `F-A07`; `T01`,`T07`,`T15` |
| `A08` authorizeAutoFinalize | TandaPay; member | Executor at `T-S3-close` or `A12` | EIP-712 `AutoFinalizeAuthorization(member,incidentPeriodId,whitelistCommitment,nonce,deadline)`; frozen whitelist set only. No funds move; explicit finalize/defect retained. | Separate authorization; finalization commits later. | `R03`,`R06`; `E-A08`; `F-A08`; `T03`,`T15` |

## 4. Inbound A-call inventory

All signatures below are proposed canonical interfaces, not claims about deployed code. `uint256` amounts are integer minor token units. Member ID is bound to the recovered signer; callers cannot substitute another member. `periodId` identifies the named Stage 2 calendar month.

### 4.1 Initialization, membership, and roles

| ID / proposed call | Actor, signer, target; arguments | Availability and ordered guards | Transition / asset movement | Reads; event; UI; traces |
|---|---|---|---|---|
| `A01` initialize | Explicit deployer agent signs/calls TandaPay: `(charterHash,timeZone,initialCR,token,secretary,advocate,deployerAgent,initialMembers,initialSubgroups)`; require `msg.sender == deployerAgent` and nonzero immutable deployer | `U`; supported token; valid IANA zone; positive CR; explicit owner-approved initiation configuration (`D-03`); nonzero secretary and Advocate addresses, shared only for a complete 12–24-member founding snapshot; complete, nonempty founding roster with unique member keys/IDs, exactly one subgroup assignment per member, valid leaders, valid subgroup count, 4–7 members per subgroup, and configured minimum met. Provisional examples use 12 members and three groups of four; size is implementation policy, **not owner-settled**. Empty/bootstrap snapshots are rejected; `A02`–`A05` cannot construct the founding roster. | Store charter/immutable deployer/roles/CR, complete founding roster, original premium and savings target; create period/escrow records; no transfer. First period has no coverage. | `R01`,`R02`,`R03`,`R05`,`R09`,`R10`; `E-A01 CommunityInitialized`; `F-A01`; `T01`,`T15` |
| `A02` createSubgroup | Advocate signs/calls: `(leaderMemberId)` | `I` or `D`, no overlay; Advocate; active leader; not fractured. Cannot delete a subgroup. | Create subgroup with leader and zero members; eligible only when 4–7 accept. | `R05`,`R09`; `E-A02 SubgroupCreated`; `F-A02`; `T01`,`T06` |
| `A03` invite/admit | Advocate signs/calls: `(invitee,inviteNonce,expiry)` | `I`/`D`; no overlay; Advocate; unique invitee; not fractured. | Create invited member and one-use admission authorization. No funds; no coverage. | `R01`,`R03`,`R05`; `E-A03 MemberInvited`; `F-A03`; `T01`,`T06`,`T07` |
| `A04` leader approve assignment | Receiving leader signs/calls with embedded EIP-712 approval: `(memberId,toSubgroupId,leaderNonce,deadline)` | `I`/`D` or `S1`; no overlay; destination leader; invited/unpaid-returning/paid-invalid-regrouping member; capacity ≤7; unused approval. Advocate cannot override. | Record leader approval and pending assignment. No assets; not valid until `A05` and `A06`. | `R03`,`R05`,`R09`; `E-A04 AssignmentApprovedByLeader`; `F-A04`; `T06`,`T07`,`T13` |
| `A05` member accept/reject | Invitee/member signs/calls: `(assignmentId,accept)` | `I`/`D` or `S1`; no overlay; pending assignment for signer; accept checks eligibility. | Accept atomically moves roster/clears old assignment; reject cancels assignment. No assets; no coverage until `A06`. | `R03`,`R05`; `E-A05 AssignmentAccepted` or `AssignmentRejected`; `F-A05`; `T01`,`T06`,`T07` |
| `A23` setSecretarySuccessors | Secretary signs/calls: `(successorMemberIds[])` | Active, no overlay; current secretary; unique active members; 2 for 12–35 members, 6 above 35; below provisional 12 at least 2. | Replace successor list atomically; preserve pending handover only if nominee remains, otherwise cancel it. No assets. | `R03`,`R09`; `E-A23 SecretarySuccessorsSet`; `F-A23`; `T15` |
| `A24` requestSecretaryHandover | Secretary signs/calls: `(nomineeMemberId,nonce,deadline)` | Active, no overlay; secretary; listed nominee; no emergency handover in progress. | Set pending nominee and handover deadline; old secretary retains authority until `A25` or timeout. | `R09`; `E-A24 SecretaryHandoverRequested`; `F-A24`; `T15` |
| `A25` acceptSecretaryRole | Nominee signs/calls: `(requestId)` | Active, no overlay; pending request; signer is nominee; before timeout; if nominee is the current Advocate, current valid membership must be 12–24 inclusive, otherwise revert `BAD_ADDRESS`. | Atomically transfer secretary authority, clear request, remove nominee. No deadline extension. | `R09`; `E-A25 SecretaryRoleAccepted`; `F-A25`; `T15` |
| `A26` emergencySecretaryHandoff | Two distinct valid members each sign/call: `(nomineeMemberId,requestId)` | Active, no ordinary pending handover; listed nominee; no completed handover this period; same nominee, within 24 hours and same named period; before completion, if nominee is the current Advocate, current valid membership must be 12–24 inclusive, otherwise revert `BAD_ADDRESS`. | First nomination opens request; second distinct nomination transfers authority and removes nominee. Does not reset cure/recovery deadline. | `R03`,`R09`; `E-A26 EmergencySecretaryHandoffNominated` then `EmergencySecretaryHandoffCompleted`; `F-A26`; `T15` |
| `A27` replaceMemberKey | Existing member key signs EIP-712 `KeyRotation(memberId,newKey,nonce,deadline)`; new key may submit | Active, no overlay; old key valid; new key nonzero/unused; not already rotated. | Rebind member address, invalidate old-key authorizations, preserve savings/obligations. No assets. | `R03`,`R09`; `E-A27 MemberKeyReplaced`; `F-A27`; `T15` |
| `A28` setAdvocate | Secretary signs/calls: `(newAdvocate,nonce,deadline)` | Active, no overlay; secretary; nonzero new key; no pending change; if `newAdvocate` equals the secretary address, current valid membership must be 12–24 inclusive, otherwise revert `BAD_ADDRESS`. Implementation succession choice based on `[A3]` and `[S9]`. | Replace advocate authority atomically; no membership/funds changes. | `R09`; `E-A28 AdvocateChanged`; `F-A28`; `T15` |
| `A29` setSubgroupLeader | Outgoing leader signs, or secretary after 7 leader-inactive days: `(subgroupId,newLeaderMemberId,nonce,deadline)` | Active, no overlay; new leader is active member of subgroup; no competing request. Secretary fallback cannot bypass `A04`. | Change leader key; preserve roster/pending assignments. No assets. | `R05`,`R09`; `E-A29 SubgroupLeaderChanged`; `F-A29`; `T06`,`T15` |

### 4.2 Premiums, claims, shortfalls, and exits

Shared accounting used by these rows:

- `originalPremium = floor(CR / membershipAtCRSet)`; `savingsTarget = floor(6 * originalPremium / 5)`; initialization savings-only requirement = `floor(11 * originalPremium / 10)`. Full newcomer payment = `basePremium + savingsTarget`.
- `basePremium = floor(lockedCR / currentValidMemberCount)`. `requiredPayment = basePremium + max(0,savingsTarget-memberSavings)`. Floor residues in aggregate premium funding are a shortfall, not silently waived. `A14` allocates savings; residual falls to secretary injection.
- Equal savings allocation uses deterministic water-filling over ascending member IDs: in each round debit `floor(residual/n)+1` to the lowest `residual mod n` eligible positive-balance members and `floor(residual/n)` to the others, capped at each balance; remove drained members and repeat. Never debit below zero. Final residual is secretary-owned and must be injected before deadline.
- Shortfall priority: current/Next premium escrow before LastMonth claim escrow; within an escrow, `DEFECTOR` before `UNPAID_INVALID` before `PAID_INVALID`; then ascending shortfall creation ID. This is delegated implementation policy `IC-05`, not an owner ranking.

| ID / proposed call | Actor, signer, target; arguments | Availability and ordered guards | Transition / asset movement | Reads; event; UI; traces |
|---|---|---|---|---|
| `A06` payPremium | Member signs, or executor with `A07`: `(periodId,amount,useWalletCredit,authorization?)` | `S1`; `D/F`, no overlay; accepted active member; not already paid; arbitrary positive `amount` is accepted for classification against the computed requirement, not required to equal it; validated wallet credit in `[0,amount]` may fund all/part and an `A07` amount must not exceed its cap; zero amount or out-of-range credit reverts `BAD_AMOUNT`. `X02` pulls `max(0,amount-validatedWalletCredit)`. | Classify `amount` versus `requiredPayment`: **under** → no coverage and the full amount is refundable; **exact** → post base share to Next, replenish savings, mark paid; **over** → apply the exact requirement as for exact payment and credit the excess as refundable. `AP01` precedes. | `R03`,`R04`,`R10`; `E-A06 PremiumPaid` plus `E-A06 PaymentRejected`; `F-A06`; `T01`,`T02`,`T07`,`T08`,`T09` |
| `A09` revokeAutoFinalize | Member signs/calls: `(incidentPeriodId,nonce)` | `S3`, `D/F`, no overlay; valid authorization; not finalized/defected; before close. | Invalidate authorization; inaction then means no automatic finalization and escrow remains pending settlement, not implicit defect. At `A15`, an abstainer's contribution is excluded from finalized claim weight: it is refundable if no claim or surplus remains, but stays in an underfunded claim escrow as potential finalized entitlement for termination reservation because that escrow owes a claim. Membership/next-period payment duties are unchanged. | `R03`,`R06`; `E-A09 AutoFinalizeRevoked`; `F-A09`; `T03`,`T15` |
| `A10` fileClaimCommitment | Claimant signs/calls: `(incidentPeriodId,evidenceHash,evidenceVersion,claimantIds,nonce)` | `S2A`/`S2B`; `D/F`, no overlay; signer covered for incident period, including eligible graceful departee; one claim per claimant/incident; evidence immutable. | Store commitment only; no whitelist/award/transfer. Filing deadline is charter review input, not a vote. | `R03`,`R06`; `E-A10 ClaimFiled`; `F-A10`; `T03`,`T11`,`T13` |
| `A11` whitelistClaim | Secretary signs/calls: `(claimId,evidenceHash,version,claimantIds,nonce)` | `S2A`; `D/F`, no overlay; secretary; filed commitment matches; timing checks pass. No on-chain vibe-check. | Freeze claimant set/evidence; add to whitelist set. Compute total awards once at `T-S2B` under `IC-03`: one CR split, not one CR per claim. | `R06`,`R09`; `E-A11 ClaimWhitelisted`; `F-A11`; `T03`,`T11` |
| `A12` finalizeClaim | Member signs/calls: `(incidentPeriodId,claimIds,nonce)` | `S3`; `D/F`, no overlay; covered non-defector; frozen whitelist set. May finalize all claims in one call. | Atomically mark member finalized for each listed claim and release eligible LastMonth contribution into claim obligation. No direct claimant transfer; `A20` pays only full funded award. | `R03`,`R06`; `E-A12 ClaimFinalized(explicit=true)`; `F-A12`; `T03`,`T04`,`T11` |
| `A13` defect | Member signs/calls: `(incidentPeriodId,claimIds,nonce)` | `S3`; `D/F`, no overlay; member covered for incident period or paid-invalid from the affected subgroup; not already defected; at least one whitelisted claim. No notice/leader approval. | Irrevocably remove member; return all funds via `X05`; create defector shortfall in every funded escrow; invalidate subgroup below four and mark remaining paid members paid-invalid; reset recovery clock; count once per period. Only when `A13` withdraws contributions from both the LastMonth claim escrow and the Next premium escrow (Current after month handoff) does pay-then-defect create both shortfalls with a ≤24-hour PTD cure from `A13`. Any ordinary defect uses `A15` claim-halt timing from `T-S3-close` (≤72 hours); it does not start a 24-hour PTD timer. | `R03`,`R04`,`R05`,`R06`,`R07`; `E-A13 MemberDefected`; `F-A13`; `T04`,`T05`,`T07`,`T08`,`T16` |
| `A14` closePremiumWindow | Permissionless caller; no protocol signer | Exactly due `T-S1-close`; idempotent; never discretionary. | Classify nonpayers unpaid-invalid (second miss outside fracture removes); validate 4–7 paid subgroups; mark paid-invalid; refund premiums; create unpaid/paid-invalid shortfalls; allocate savings in priority order; if CR unmet enter `PF` with 24-hour deadline. | `R02`,`R03`,`R04`,`R05`,`R07`,`R08`; `E-A14 PremiumWindowClosed`; `F-A14`; `T01`,`T05`,`T06`,`T07`,`T09`,`T10` |
| `A15` closeStage3 | Permissionless caller; no protocol signer | Exactly due `T-S3-close`; apply automatic finalization for valid `A08`, not revoked; idempotent. | Freeze outcomes; resolve claim shortfalls; invalidate subgroups; pay fully funded awards via `A20`; otherwise enter ordinary `CH` with deadline `T-S3-close + 72h`, or retain an active dual-escrow `PTD` cure (≤24h from `A13`) when applicable; create no-claim refunds under queue rules. | `R02`,`R03`,`R04`,`R05`,`R06`,`R07`,`R08`; `E-A15 Stage3Closed`; `F-A15`; `T02`,`T03`,`T04`,`T05`,`T11`,`T16` |
| `A16` injectShortfall | Secretary signs/calls: `(shortfallIds[],amounts[])` | `PF`, `CH`, or active `PTD` cure only; secretary; IDs open; amount equals exact current residual; approval precedes. | `X07` pulls funds; credit escrow; reduce residual; mark injection non-refundable gift to that obligation. If all cured, clear overlay and run due payout. Over-injection reverts. | `R04`,`R07`,`R09`,`R10`; `E-A16 SecretaryInjected`; `F-A16`; `T05`,`T08`,`T09`,`T10`,`T15`,`T16` |
| `A17` declareGracefulExit | Member signs/calls: `(finalPeriodId,noticeNonce)` | `D/F`, no overlay; notice ≥15 days before the final period's `S1`; final premium paid **or still payable in that Stage 1**; projected subgroup stays 4–7; no shortfall. Declaration may precede the payment window so notice can be timely. | Schedule exit effective at the final period's `S3` close. At effectiveness, after final claim settlement and savings debits, `A30`/`A15` revalidates final-premium payment, subgroup validity, no shortfall, and all other exit conditions. If revalidation fails, no graceful exit occurs and ordinary unpaid-invalid/quit rules apply. On success mark graceful-exited, release queued/held refunds to available credit, return remaining savings, and preserve the final-period claim right/pledge. No recovery reset. | `R02`,`R03`,`R05`,`R08`; `E-A17 GracefulExitDeclared` then `GracefulExitEffective`; `F-A17`; `T13` |
| `A18` quit | Member signs/calls: `(periodId,nonce)` | `D/F`, no overlay; active member; not in `S3` with unresolved finalize/defect choice (use `A13`). | Remove membership; release non-claim funds to available credit; return savings; reset recovery clock; create resulting shortfalls/paid-invalid consequences under `A14`/`A15`. | `R03`,`R04`,`R05`,`R07`,`R08`; `E-A18 MemberQuit`; `F-A18`; `T07`,`T12`,`T16` |
| `A19` withdrawRefund | Member/beneficiary signs/calls: `(refundIds[],expectedTotal)` | Active or `Z`; obligations `AVAILABLE`; expected total matches; zero reverts. | Atomically mark refunds paid and call `X03`; failed transfer reverts marks. Queued/held amounts unavailable; defector push refunds cannot be withdrawn again. | `R03`,`R08`,`R10`; `E-A19 RefundWithdrawn`; `F-A19`; `T02`,`T08`,`T12`,`T16` |
| `A20` claimPayout | Permissionless caller; claimant need not sign | Active cycle: award fully funded after `A12`/`A15`/`A16`. Termination: exact `IC-04` reserved entitlement in `Z`. Not previously paid; valid claimant. | Atomically mark award paid and call `X04`; failed transfer reverts payment state. Multiple active-cycle awards use one split CR, ascending claim ID. No partial funded-award payout; termination pays only the reserved entitlement. | `R04`,`R06`,`R10`; `E-A20 ClaimPaid`; `F-A20`; `T03`,`T05`,`T10`,`T11`,`T16` |

### 4.3 Coverage changes, time, recovery, and termination

| ID / proposed call | Actor, signer, target; arguments | Availability and ordered guards | Transition / asset movement | Reads; event; UI; traces |
|---|---|---|---|---|
| `A21` scheduleCRChange | Secretary signs/calls: `(newCR,effectivePeriodId,nonce,deadline)` | `D`, no overlay; positive CR; one pending change; signed ≥15 days before next effective `S1`, except no claim whitelisted that month permits next month-end. App vote may unlock UI only. | Store pending change, not current CR. Compute prospective original premium/savings target; existing period CRs unchanged. | `R01`,`R02`,`R06`,`R09`; `E-A21 CRChangeScheduled`; `F-A21`; `T14` |
| `A22` cancelCRChange | Secretary signs/calls: `(changeId,nonce)` | `D/F`, no overlay; secretary; pending change; after lazy sync, `block.timestamp < effectiveAt`. At `effectiveAt`, time sync first applies the CR change or cancels it for fracture, so `A22` cannot overlay that result. Implementation choice expressly permits pre-effectiveness cancellation despite old “only fracture” language; no owner funds/rights change. | Cancel pending change atomically; no effect on current CR or past obligations. Replay after cancellation is a receipt/no-op; replay after effectiveness never resurrects or reverses the change. | `R01`,`R02`,`R09`; `E-A22 CRChangeCancelled`; `F-A22`; `T14` |
| `A30` syncTime | Any caller; permissionless | Any non-`Z` state, or idempotent in `Z`; no role requirement. | Apply due `T-*` transitions and scheduled graceful exits in §2 order, emit each result, then return. No discretionary window opening/closing. | `R01`–`R10` as due; `E-A30 TimeSynchronized(dueIds[])`; `F-A30`; `T12`,`T13`,`T14`,`T15`,`T17` |
| `A31` terminate | Permissionless caller; no manual collapse | Only a proven overdue cure: `T-freeze-end`, `T-halt-end`, or `T-PTD-end` with an unmet CR. Zero valid members or 50% loss alone never calls this. | Permanently set `Z`; reject new business actions; snapshot claimant entitlements, including `IC-04` potential finalized entitlement from unfinalized contributions left in an underfunded claim escrow; convert remaining assets to refund/claim credits; no automatic transfer. | `R01`,`R04`,`R06`,`R07`,`R08`; `E-A31 CommunityTerminated`; `F-A31`; `T10`,`T16` |
| `A32` recoverFracture | Permissionless caller at `T-recovery`; no signer | Underlying `F`, no overlay; third consecutive named period completed with no quit/defection; recovery not already applied. Graceful exit/paid-invalid do not reset. | Set base `D`; change only `QUEUED` refunds to `AVAILABLE`. Already `AVAILABLE` or `PAID` credits are untouched and are not released or emitted again; the total amount already `AVAILABLE` is unchanged by reprocessing. Recovery changes statuses only: total refund liability and all ledger balances remain unchanged, and no new refund is created. Unlock CR/membership rules prospectively. Rolling `N−3` maturity is not delayed by clock resets. | `R01`,`R02`,`R08`; `E-A32 FractureRecovered`; `F-A32`; `T12`,`T14` |

### 4.4 Required A-call examples and boundary outcomes

- `A01`: complete 12-member founding snapshot, CR 12,000 units, token 6 decimals → original premium 1,000; target 1,200; first savings-only payment 1,100; second required payment 2,200. Invalid subgroup count, a zero role/deployer address, a duplicate member key, an incomplete/empty founding snapshot, or a caller other than the explicit deployer agent reverts `BAD_AMOUNT`/`BAD_ADDRESS`/`INVALID_SUBGROUP_SIZE`/`WRONG_ROLE` as applicable. One nonzero address assigned as both secretary and Advocate is valid at 12–24 members only; sharing at 25 or more, or below 12, reverts `BAD_ADDRESS`.
- `A06`: requirement 1,237; paying positive 1,236 is **under**, refunds 1,236, and leaves the member unpaid with no coverage (`A14` later classifies nonpayment); paying 1,237 is **exact** and posts 1,000 base + 237 replenishment; paying 1,240 is **over**, posts the same 1,237 requirement, and credits 3 excess. Paying twice returns stored receipt/no-op only for the same nonce, otherwise `ALREADY_PAID`.
- `A13`: paying next premium then defecting in `S3` returns both premium and savings, creates two defector shortfalls plus any paid-invalid refund burden, and starts the dual-escrow PTD cure no later than 24 hours from the defect. A defect that does not withdraw from both escrows instead follows the ordinary `A15` halt deadline of `T-S3-close + 72h`. A late `A12` for the same member returns `ALREADY_DEFECTED`.
- `A15`: two whitelisted claims share CR 1,001 as awards 501 and 500 (ascending claim ID); no claim receives 1,001. If only 999 is funded, neither award is partially paid; `A16` must cure 2 before `A20`.
- `A17`: notice may be signed before the final premium window while that premium remains payable. The exit is only provisional until the final period's Stage 3 close, where payment, subgroup validity, shortfall, and claim obligations are revalidated; a missed final premium prevents graceful effectiveness and invokes ordinary rules.
- `A22`: a pending change may be cancelled while `D/F` with no overlay only before `effectiveAt`. At `effectiveAt`, lazy sync applies or fracture-cancels the change first; `A22` then cannot override it.
- `A19`: withdrawing 100 with only 99 available reverts `BAD_AMOUNT`; transfer failure reverts the paid mark; after success a second withdrawal returns `ZERO_REFUND`.

## 5. Outbound calls, transfers, and internal bookkeeping

EVM accuracy: `X01` originates from the user's wallet/token transaction, not from an unsigned contract transaction. `X02`–`X05` and `X07` are contract-initiated external token calls inside A transactions. `X06` is internal ledger bookkeeping. `X08`/`X09` are rejection paths, not successful asset movements.

| ID | Initiating interactions / executor | Recipient or target; asset and source | Exact amount / condition / priority | Failure and resulting obligation |
|---|---|---|---|---|
| `X01` approval call | Prerequisite to `A06`,`A07`,`A16`; wallet signer | Token contract `approve(TandaPay,amount)`; no asset leaves wallet | Exact displayed `A06` payment amount (which may classify under/exact/over), exact `A16` injection amount, or displayed standing autopay cap; precedes `X02`/`X07`. Permits excluded. | Rejected approval leaves no allowance; UI blocks submission. Failed later payment does not undo approval. |
| `X02` transferFrom premium | `A06`; member or autopay executor | Token `transferFrom(member,TandaPay,externalRemainder)`; member wallet → immutable Next escrow for `periodId` | `max(0,amount-validatedWalletCredit)`; credit applied first. Classify total `amount`: underpayment is fully refundable with no coverage; exact payment funds the requirement; overpayment funds only the requirement and posts the excess to refund credit. | False/revert/short delta reverts all `A06` state. Retry after correcting balance/allowance; no coverage until success. |
| `X03` refund transfer | `A19`; beneficiary or relayer | Token `transfer(beneficiary,amount)`; source escrow/savings/refund liability backing the selected IDs | Sum of selected `AVAILABLE` refunds; oldest refund ID first; `PAID` mark before call. Used for under/overpayments, paid-invalid after hold, quit/graceful/termination, normal/day-4, rolling and flushed refunds. | Entire withdrawal reverts on failure, IDs remain available. Defector `X05` cannot be selected again. |
| `X04` claim payout | `A20` after `A12`,`A15`,`A16`, or `A31` termination reservation; permissionless | Token `transfer(claimant,award)`; fully funded LastMonth claim escrow in the active cycle, or exact `IC-04` reserved entitlement in `Z` | Active cycle: exact frozen award; multiple claims split one CR; ascending claim ID; no partial payout. Termination: exact reserved entitlement only. | Entire payout reverts on failure; award/entitlement remains funded/unpaid and retryable. |
| `X05` defector transfer | `A13`; defector signs | Token `transfer(defector,total)`; all defector-funded escrow contributions plus remaining individual savings | All funds immediately; subtract from every affected escrow before computing shortfalls; paid-invalid consequences then allocated. Priority before claimant payout. | Entire defect transaction reverts; membership/defection/shortfalls do not occur. Retry safely by member/period nonce. |
| `X06` savings bookkeeping internal | `A14`,`A15`,`A16`,`A18`,`A31` | Individual savings liability → designated escrow obligation; no token call | Deterministic water-filling; defector subgroup-first then community; unpaid/paid-invalid community-wide; paid-invalid excluded from next-escrow burden but liable for old-subgroup defectors. | No external failure; conservation/no-negative checks revert whole transition if violated. |
| `X07` injection transferFrom | `A16`; current secretary | Token `transferFrom(secretary,TandaPay,amount)`; secretary wallet → selected shortfall escrow | Exact residual for each selected shortfall; priority per `IC-05`; only during `PF`,`CH`,`PTD`. | False/revert/short delta reverts all selected cures. A role handover never changes amount/deadline. |
| `X08` direct native fallback reject | Any direct native transfer or non-payable fallback | TandaPay receive/fallback | No accepted native asset path; revert `BAD_TOKEN`. Forced native balance is not protocol liability and cannot be swept by this release. | Sender transaction reverts where possible; forcibly sent native is outside conservation/accounting. |

| `X09` unsupported token reject | Any attempted payment/injection/refund in wrong token | TandaPay asset guard | Only token fixed at `A01`; native, fee-on-transfer, rebasing, ERC-777 and arbitrary tokens rejected `BAD_TOKEN`. | Revert before state change. No swap, rescue, or conversion path. |

### 5.1 Termination settlement (`IC-04`)

Termination is a ledger snapshot, not an automatic bulk transfer. Claim entitlement is protected before refunds:

1. Defectors already received `X05`; they have no remaining balance.
2. For each underfunded LastMonth claim escrow, first treat the entire remaining unallocated balance `E` as claim-owed **potential finalized entitlement**, including eligible contributions that remained unfinalized (for example, revoked or absent auto-finalize). Those contributions are not refunded merely because `A12`/`A08` did not release them; no non-defector premium is refunded from an escrow owing a claim, and defectors already received `X05`. Under the confirmed `D-02` funding profile, apportion `E` among claims by recorded finalized eligible weights where positive weights exist: `floor(E * claim.finalizedEligibleWeight / totalFinalizedEligibleWeight)`, capped at each provisional award, with residual integer units to the lowest claim ID with positive weight. Finalized weight is the member's eligible LastMonth base contribution released by `A12`/valid `A08` plus savings cures reserved to that claim; unfinalized contribution is included in `E`, not mislabeled as finalized weight. If no positive finalized weight exists, retain `min(E, aggregateProvisionalAwards)` as unallocated potential claim entitlement for attribution under the confirmed `D-02`/`IC-03` profile; termination MUST NOT convert it into a member refund. Any balance above aggregate provisional awards is surplus under step 3.
3. Any escrow surplus above reserved awards is refundable to its contributors pro rata by recorded base contribution, with lowest member ID receiving residual units. Secretary injections are gifts, not member contribution weights.
4. Next/current escrow with no claim obligation returns remaining premiums to contributors pro rata; individual savings return in full. Unused injection amount remains community-owned and is applied to outstanding claim/refund obligations before any member refund; it creates no secretary debt.
5. Every resulting refund is `AVAILABLE`; `A19`/`X03` pays it. Claimant reserved credits remain payable by `A20`/`X04` even in `Z`. No new business action is accepted in `Z`.

## 6. Read-only inventory

Reads are `eth_call`/indexer projections; they never mutate state. UI uses canonical `R01`–`R10` directly, with no aliases or renumbering; `U11`–`U14` are UI-only labels, not contract read IDs. UI combines confirmed on-chain state with explicitly labelled off-chain evidence/notification data. `pendingMaterialization` derives from `R02` and is not presented as already finalized.

| ID | Read group and minimum returned data | Consumers / purpose |
|---|---|---|
| `R01` community | `communityId,charterHash,timeZone,baseState,overlay,CR,originalPremium,savingsTarget,membershipAtCRSet,current/next/lastMonthPeriodIds,pendingCRChange,fractureStableCount,terminationReason` | Dashboards; gating; CR/fracture/termination |
| `R02` clock | `chainTimestamp,localCalendar,periodBounds,S1/S2A/S2B/S3,freeze/halt/PTD deadlines,dueTransitions,pendingMaterialization,lastMaterializedAt` | Deadlines, catch-up, background execution |
| `R03` member | `memberId,key,status,subgroup,paidPeriods,coverageByPeriod,savings,queued/available/paid refunds,authorizations,nonces,gracefulExit` | Dashboard, eligibility, signing, previews |
| `R04` period/escrow | Immutable `periodId,kind,CR,balance,eligibleBalance,obligations,shortfalls,contributions,funded,settled` | Payment, close, injection, payout, conservation |
| `R05` subgroup | `subgroupId,leader,roster,paidCount,valid,invalidReason,pendingAssignments,leaderInactiveSince` | Invitation, acceptance, regrouping, succession |
| `R06` claim | `claimId,incidentPeriod,claimants,evidenceHash/version,status,whitelistSetCommitment,award,finalizedBy,defectedBy,paidAmount,reservedEntitlement` | Filing through payout |
| `R07` shortfall | `shortfallId,cause,escrowId,amount,allocations,residual,deadline,status,priority` | Freeze/halt/PTD and injection preview |
| `R08` refund | `refundId,member,sourcePeriod,class,amount,queuedAt,eligibleAt,status,holdReason` | Queue, withdrawal, termination |
| `R09` roles | `secretary,advocate,subgroupLeaders,successors,pendingHandover,nominees,deadlines,roleNonces` | Governance and authority verification |
| `R10` token | `tokenAddress,decimals,memberBalance,allowance,contractBalance,supported,supplyDeltaChecks` | Approval, payment/injection, diagnosis |

## 7. Canonical event inventory

Every event includes `communityId`, `chainId`, `transactionHash`, `logIndex`, and `blockTimestamp`. IDs are stable canonical labels; an ABI may encode them as named Solidity events. Events notify/index UI state but never replace ledger verification.

| Event | Emitted by | Required payload / UI update |
|---|---|---|
| `E-A01 CommunityInitialized` | `A01` | Charter, zone, CR, roles, period/escrow IDs; open dashboard |
| `E-A02 SubgroupCreated` | `A02` | Subgroup/leader; refresh roster |
| `E-A03 MemberInvited` | `A03` | Member/invitee/nonce/expiry; show invitation |
| `E-A04 AssignmentApprovedByLeader` | `A04` | Assignment/member/destination/leader/hash; enable decision |
| `E-A05 AssignmentAccepted` / `AssignmentRejected` | `A05` | Assignment/member/from/to/outcome; update roster |
| `E-A06 PremiumPaid` / `PaymentRejected` | `A06` | Period/member/base/replenishment/external/credit/excess/outcome |
| `E-A07 AutopayAuthorized` | `A07` | Member/period/cap/nonce/expiry |
| `E-A08 AutoFinalizeAuthorized` | `A08` | Member/incident/whitelist commitment/nonce/expiry |
| `E-A09 AutoFinalizeRevoked` | `A09` | Member/incident/nonce; disable auto-finalize |
| `E-A10 ClaimFiled` | `A10` | Claim/incident/claimants/evidence hash/version |
| `E-A11 ClaimWhitelisted` | `A11` | Claim/incident/claimants/evidence/secretary; publish review |
| `E-A12 ClaimFinalized` | `A12` or `T-S3-close` | Claim/member/incident/explicit flag/nonce; update weight |
| `E-A13 MemberDefected` | `A13` | Member/period/claims/refund/shortfall IDs/subgroup |
| `E-A14 PremiumWindowClosed` | `A14` | Period/statuses/paid-invalid IDs/shortfalls/freeze deadline |
| `E-A15 Stage3Closed` | `A15` | Incident/outcomes/awards/shortfalls/halt or PTD deadline |
| `E-A16 SecretaryInjected` | `A16` | Shortfall/escrow/amount/residual after |
| `E-A17 GracefulExitDeclared` / `GracefulExitEffective` | `A17` or due `A30` | Member/effective period/final premium; declared versus effective outcome |
| `E-A18 MemberQuit` | `A18` | Member/period/refund IDs/shortfall IDs |
| `E-A19 RefundWithdrawn` | `A19` | Refund IDs/member/amount; mark paid |
| `E-A20 ClaimPaid` | `A20` | Claim/claimant/award/escrow; mark paid |
| `E-A21 CRChangeScheduled` | `A21` | Change ID/new CR/effective period/earliest time |
| `E-A22 CRChangeCancelled` | `A22` | Change ID/reason; clear pending change |
| `E-A23 SecretarySuccessorsSet` | `A23` | Successor IDs/list version |
| `E-A24 SecretaryHandoverRequested` | `A24` | Request/nominee/deadline |
| `E-A25 SecretaryRoleAccepted` | `A25` | Request/old/new secretary |
| `E-A26 EmergencySecretaryHandoffNominated` / `Completed` | `A26` | Request/nominee/two nominators/outcome |
| `E-A27 MemberKeyReplaced` | `A27` | Member/old/new key/nonce |
| `E-A28 AdvocateChanged` | `A28` | Old/new advocate |
| `E-A29 SubgroupLeaderChanged` | `A29` | Subgroup/old/new leader |
| `E-A30 TimeSynchronized` | `A30` | Due IDs/applied/skipped/current state |
| `E-A31 CommunityTerminated` | `A31` | Reason/unmet escrow/amount/entitlements/refund IDs |
| `E-A32 FractureRecovered` | `A32` | Stable count/newly released `QUEUED` refund IDs only; already `AVAILABLE`/`PAID` credits are not repeated |
| `E-AP01 ApprovalObserved` | `AP01` consumption | Token/spender/owner/amount/nonce |
| `E-T01 Stage2AOpened`, `E-T02 Stage2BOpened`, `E-T03 WhitelistFrozen`, `E-T04 PeriodAdvanced`, `E-T05 RefundsAvailable`, `E-T06 QueueReleased`, `E-T07 CRChangeEffective`, `E-T08 FreezeEnded`, `E-T09 HaltEnded`, `E-T10 PTDEnded`, `E-T11 HandoverExpired` | Time triggers | Trigger ID, timestamp, affected IDs, outcome |

## 8. Time-trigger inventory

A trigger is a deterministic due transition, not an independently signed transaction. Any caller may materialize it through `A30`, the naturally corresponding A call, or another valid A call after automatic catch-up. Gas sponsorship is an implementation/UI service choice and grants no authority.
| Trigger | Exact effective instant | Materializing call / executor | Effect and event |
|---|---|---|---|
| `T-S1-close` | End of last day of prior month, local midnight starting day 1 | `A14`; permissionless | Close premiums, classify/allocate/refund, open freeze if short; `E-A14` |
| `T-ME` | Same local month-end instant, after any expiry termination | `A30`; permissionless | Next→Current, old Current→LastMonth, create next escrow; `E-T04 PeriodAdvanced` |
| `T-S2A` | Start of day 1, local time | `A30`; permissionless | Open filing/whitelisting; `E-T01` |
| `T-S2B` | Start of day 16, local time | `A30`; permissionless | Close whitelisting, freeze claimant set, compute split awards; `E-T02`,`E-T03` |
| `T-S3-close` | Local midnight starting day 4 | `A15`; permissionless | Auto-finalize valid authorizations, close outcomes, settle or halt; `E-A15` |
| `T-freeze-end` | `T-S1-close + 24 elapsed hours` | `A31`; permissionless | If still short terminate; otherwise clear freeze; `E-T08` |
| `T-halt-end` | `T-S3-close + 72 elapsed hours` | `A31`; permissionless | If claim still short terminate; otherwise clear halt/pay; `E-T09` |
| `T-PTD-end` | Dual-escrow pay-then-defect shortfall creation + at most 24 elapsed hours; earlier explicit policy deadline allowed | `A31`; permissionless | Applies only when `A13` withdrew from both the LastMonth claim escrow and the Next premium escrow. If either affected escrow remains short terminate; otherwise clear PTD; `E-T10`. Ordinary defects use `T-halt-end`. |
| `T-day4` | Start of day 4, local time, after Stage 3 settlement | `A30`; permissionless | Normal no-claim refunds become `AVAILABLE`; `E-T05` |
| `T-Nminus3` | Start of day 1 in named month N for source month N−3, while fractured (for example, an April-source tranche matures July 1, not July 4) | `A30`; permissionless | Release matured queue tranche without resetting age on later loss; `E-T06` |
| `T-CR-effective` | First eligible premium-window start ≥15 elapsed days after signing, or coming month-end if no whitelisted claim; only while unfractured | `A30`; permissionless | Apply pending CR, recalculate original premium/target, cancel if fractured; `E-T07` |
| `T-recovery` | Completion of third consecutive stable named period, after its Stage 3 | `A32`; permissionless | F→D and change only `QUEUED` refunds to `AVAILABLE`; already `AVAILABLE`/`PAID` credits and all ledger totals are unchanged; `E-A32` lists newly released IDs only |
| `T-handover` | 24 elapsed hours after ordinary handover request | `A30`; permissionless | Expire unaccepted request; no automatic role transfer; `E-T11` |
Elapsed-hour cure periods use exact seconds, including across daylight-saving changes. Calendar windows use local midnight; no three-local-day interval is assumed to equal 72 elapsed hours. Boundary priority is §2.4. `T-Nminus3` and `T-day4` are availability transitions, not automatic pushes; `A19` performs `X03`.

## 9. State/window availability matrix

`Y` = callable if row guards pass; `—` = contract-rejected; `T` = only by due trigger; `C` = only for described conditional cure/payout; `R` = refund withdrawal only. UI enablement follows this matrix, but on-chain guards are authoritative. `F` inherits windows with no `A02`/`A03` admission, no CR effectiveness, queued refunds, and recovery reset on quit/defect.
| Call | U | I | S1 | S2A | S2B | S3 | PF | CH | Z |
|---|---|---|---|---|---|---|---|---|---|
| A01 initialize | Y | — | — | — | — | — | — | — | — |
| A02 createSubgroup | — | Y | Y | — | — | — | — | — | — |
| A03 invite/admit | — | Y | Y | — | — | — | — | — | — |
| A04 leader approve assignment | — | Y | Y | — | — | — | — | — | — |
| A05 member accept/reject | — | Y | Y | — | — | — | — | — | — |
| A06 payPremium | — | — | Y | — | — | — | — | — | — |
| A07 authorizeAutopay | — | Y | Y | Y | Y | Y | — | — | — |
| A08 authorizeAutoFinalize | — | Y | Y | Y | Y | Y | — | — | — |
| A09 revokeAutoFinalize | — | — | — | — | — | Y | — | — | — |
| A10 fileClaimCommitment | — | — | — | Y | Y | — | — | — | — |
| A11 whitelistClaim | — | — | — | Y | — | — | — | — | — |
| A12 finalizeClaim | — | — | — | — | — | Y | — | — | — |
| A13 defect | — | — | — | — | — | Y | — | — | — |
| A14 closePremiumWindow | — | — | T | — | — | — | — | — | — |
| A15 closeStage3 | — | — | — | — | — | T | — | — | — |
| A16 injectShortfall | — | — | — | — | — | C | C | C | — |
| A17 declareGracefulExit | — | — | Y | Y | Y | Y | — | — | — |
| A18 quit | — | — | Y | Y | Y | Y | — | — | — |
| A19 withdrawRefund | — | R | R | R | R | R | R | — | R |
| A20 claimPayout | — | — | — | — | — | C | — | C | C |
| A21 scheduleCRChange | — | — | Y | Y | Y | Y | — | — | — |
| A22 cancelCRChange | — | — | Y | Y | Y | Y | — | — | — |
| A23 setSecretarySuccessors | — | Y | Y | Y | Y | Y | — | — | — |
| A24 requestSecretaryHandover | — | Y | Y | Y | Y | Y | — | — | — |
| A25 acceptSecretaryRole | — | Y | Y | Y | Y | Y | — | — | — |
| A26 emergencySecretaryHandoff | — | Y | Y | Y | Y | Y | — | — | — |
| A27 replaceMemberKey | — | Y | Y | Y | Y | Y | — | — | — |
| A28 setAdvocate | — | Y | Y | Y | Y | Y | — | — | — |
| A29 setSubgroupLeader | — | Y | Y | Y | Y | Y | — | — | — |
| A30 syncTime | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| A31 terminate | — | — | — | — | — | — | T | T | — |
| A32 recoverFracture | — | — | — | — | — | — | — | — | — |
Additional qualifications:

- `A16` in `S3` is only for an active PTD cure from `A13`; no speculative injection. In `PF`/`CH`, only secretary injection, `A19`, `A20` when funded, `A30`, and due `A31` are callable. No member finalize/defect/exit/role action during halt.
- `A20` in `Z` pays only credit reserved by `IC-04`; it creates no award. `A19` is blocked during `CH`; during `PF` it pays only already-available obligations and cannot release held paid-invalid savings prematurely.
- `A17`/`A18` in `S3` require no unresolved whitelisted-claim choice; then members use `A12`/`A13`. `A18` cannot bypass defection rights/obligations.
- `A32` is available in underlying `F` at `T-recovery`, even while another window is active; dashes mean no ordinary window, not that the trigger is forbidden.
- After a missed executor deadline, `A30` catches up in canonical order. Actions in a logically closed window revert even if the closing event is not yet mined.

## 10. Archived and excluded candidate disposition

| Candidate | Disposition | Canonical replacement / reason |
|---|---|---|
| `[S9] addMemberToCommunity`, `createSubgroup`, `assignMemberToSubgroup`, `approveSubgroupAssignment`, `approveNewSubgroupMember` | Supported behavior, superseded authority/signatures | `A02`–`A05`; Advocate admits, receiving leader approves, member accepts |
| `[S9] joinCommunity` 11/12 savings-only | Superseded | `A06`; full payment immediate coverage; savings-only amount `IC-01` |
| `[S9] initiateDefaultState`, `updateCoverageAmount`, `advancePeriod`, `extendPeriodByOneDay`, `updateMemberStatus` | Superseded | `A01`,`A21`,`A30`,`T-*`; no secretary clock/immediate CR write |
| `[S9] whitelistClaim`, `submitClaim`, `defectFromCommunity`, `payPremium` | Supported semantics, corrected guards/accounting | `A06`,`A10`–`A13`; calendar, ≥12%, pay-then-defect |
| `[S9] injectFunds`, `divideShortfall` | Merged/superseded | `A14`,`A15`,`A16`; automatic water-fill plus residual injection |
| `[S9] withdrawClaimFund`, `issueRefund`, `withdrawRefund`, `emergencyRefund` | Supported payout/pull, superseded timing | `A19`,`A20`,`A31`; no forfeiture/partial payout |
| `[S9] defineSecretarySuccessorList`, `handoverSecretaryRoleToSuccessor`, `acceptSecretaryRole`, `emergencySecretaryHandoff` | Supported implementation basis | `A23`–`A26`; `IC-08` |
| `[S9] beginEmergency`, `emergencyWithdraw`, `endEmergency`, `CommunityStates.EMERGENCY` | Excluded | No Emergency enum/arbitrary rescue transfer |
| `[S9] leaveSubgroup`; `[ITandaPay] leaveFromASubGroup`, `exitSubGroup` | Excluded as standalone bypass | `A17`,`A18`,`A13` preserve shortfall/exit semantics |
| `[S1]/`[S9] manual collapse and cancel | Excluded | `A31` only on proven overdue CR failure |
| Emergency Defense Fund | Excluded | No asset bucket/activation path |
| Zero-valid-member auto termination | Excluded as independent trigger | Only unmet CR after cure deadline |
| 50% membership-loss trigger | Excluded | Illustrative rule of thumb |
| Fixed 30/36/90-day counters | Superseded/excluded | Calendar; three-period fracture queue/recovery |
| Contract vote / claim popularity vote | Excluded | App vote never decides on-chain validity |
| Federation / cross-community portability | Excluded | Single-community scope |
| Permits / native / arbitrary tokens | Excluded | `AP01`, `X08`,`X09`; approval-only configured ERC-20 |

## 11. Flow and trace index

`F-A01`–`F-A32` map one-to-one to A calls and share the transaction-state handling in §2.8. `F-AP01` is the token approval flow. `F-A30` is the visible background/time status flow; `F-A14`,`F-A15`,`F-A20`,`F-A31`,`F-A32` remain visible even when execution is permissionless. Each preview shows asset spent/received, savings debit, refund credit versus transfer, coverage change, subgroup consequence, deadline, and irreversible effect. Every flow has awaiting-signature, signer-rejected, submitted, pending, confirmed, reverted, dropped/replaced, disconnected, stale, and safe-resume states.

| Trace | Required worked scenario | Principal IDs exercised |
|---|---|---|
| `T01` | Initialization and first two payments | `A01`–`A08`,`A14`,`AP01`,`X02`,`T-S1-close`,`T-ME` |
| `T02` | Ordinary no-claim cycle and refund | `A06`,`A15`,`A19`,`X03`,`T-day4` |
| `T03` | Explicit and automatic claim finalization/payout | `A08`–`A12`,`A15`,`A20`,`X04` |
| `T04` | Defection before paying next premium | `A12`,`A13`,`A15`,`X05` |
| `T05` | Pay-then-defect, two shortfalls, 24-hour cure | `A13`,`A15`,`A16`,`A20`,`X05`,`X06`,`T-PTD-end` |
| `T06` | Subgroup below four; paid-invalid refund; regroup success/failure | `A02`–`A05`,`A14`,`A18`,`A29` |
| `T07` | Unpaid-invalid grace, return, second miss, fracture quit | `A03`–`A06`,`A14`,`A18` |
| `T08` | 22-member $2,200 example through every ledger/escrow | `A06`,`A13`–`A16`,`A19`,`A20` |
| `T09` | Unequal/zero savings, indivisible units, exhaustion, injection | `A06`,`A13`–`A16`,`A20`,`X06`,`X07` |
| `T10` | Missed claim cure and termination entitlements | `A15`,`A16`,`A19`,`A20`,`A31`,`T-halt-end` |
| `T11` | Multiple whitelisted claims, differing responses, D-02 fork | `A10`–`A15`,`A20` |
| `T12` | Long fracture, rolling maturity, reset, recovery, QUEUED-only flush with AVAILABLE/PAID untouched | `A13`–`A15`,`A18`,`A19`,`A30`,`A32`,`T-Nminus3`,`T-recovery` |
| `T13` | Graceful notice before final payment, effective-exit revalidation, subgroup/queue/claim consequences | `A10`,`A17`,`A19` |
| `T14` | CR schedule, effectiveness, cancellation, fracture veto | `A21`,`A22`,`A30`,`A32`,`T-CR-effective` |
| `T15` | Missing roles, offline members, handover, inactivity | `A07`–`A09`,`A23`–`A30`,`T-handover` |
| `T16` | Termination refunds and claimant entitlements | `A13`,`A16`,`A19`,`A20`,`A31` |
| `T17` | Calendar/DST/leap boundaries, catch-up, replay and atomic failure | All guards, `A30`, all `T-*` |
