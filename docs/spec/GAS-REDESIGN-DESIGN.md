# Gas-bounded redesign design record

**Date:** 2026-12-07  
**Status:** implementation design; semantic conformance remains `NOT_REVIEWED` until assertions and receipts are reviewed.  
**Authority:** `Gas-Redesign-2026-12-07/STEPFUN-INSTRUCTION-GAS-BOUNDED-REDESIGN.md`, sections 1–11. This record does not reopen owner decisions.

## 1. Preserved baseline and provenance

The input is the dirty D working tree at HEAD `93fc108e5df1d1a973a13c661fdbdc69906ecb66`; C HEAD is `68d09837208a144813f899b953b1b84a852dc7e1`. The pre-change archive, identities, tool versions and regression log are under `A/Gas-Redesign-Evidence-2026-12-07`.

The supplied `IndependentSync` fixture was run in `H/scratch-pre-redesign`. Its 16,777,216-gas `syncTime(1)` subcall failed; the uncapped retry measured 27,025,043 caller-side gas. The expected failure was not changed.

Owner amendments are only those in instruction section 1: three unique claimants per funding period; upward savings-debit rounding subject to the both-primary-escrows safety exception; exact-or-revert premiums with automatic available-refund credit; and claimant-only, non-expiring pull collection. The 36-day rule remains an app/charter norm, not a contract rejection. Private amendments replace on-chain amendment writes/events.

## 2. State identities and invariants

### 2.1 Money buckets

Let `B` be the conventional ERC-20 balance and `X` stranded tokens:

```text
B = U + S + H + Q + A + L_live + L_terminal + T + X
Inflows = Outflows + B
```

`U` is unallocated period escrow; `S` member savings; `H/Q/A` held/queued/available refunds; `L_live` settled uncollected live awards; `L_terminal` protected terminal claimant awards; `T` materialized terminal member credits (one aggregate per member, not one record per source period); `X` is never spendable.

Every mutation preserves the identity atomically. Token pulls require exact contract and sender deltas; pushes require exact contract and recipient deltas. Reentrancy remains blocked.

### 2.2 Period and contribution identity

A period stores its own CR, calendar identity, paid count/base sum, frozen covered denominator, valid subgroup count, finalized weight, total unique-claimant award cap and settlement flags. Historical subgroup/coverage is never inferred from mutable current status.

A contribution is `(paid, base, defected, finalized, finalizedReserve)`. `base` is nonzero only while the ordinary escrow return remains unallocated. First payment increments counters once. Defection returns the defector's own base in the same transaction and creates a shortfall; it does not start allocation.

### 2.3 Claim identity

A claim retains immutable ID, original filer, filing time, incident period/time, claimant IDs and original commitment. Private revisions do not change those fields. Whitelisting freezes the explicitly reviewed `(claimId, evidenceVersion, reviewedBundleHash, reviewHash, writeupHash, leaderReviewHash, nonce, deadline)` tuple.

At most three distinct claimant IDs are whitelisted per funding period. For sorted `C_p`, `K=|C_p|`, claimant cap `W_i` sums all frozen claim shares for claimant `c_i`, and `sum(W_i)=CR_p`. Within each claim, integer remainders go to lowest claimant IDs. Duplicate appearances do not multiply entitlement.

Live settlement marks awards claimable without token transfer. `claimPayout(periodId)` resolves the current authorized member key, permits only that entitled claimant, and pays the remaining award once. Key rotation follows member ID. Failed transfer reverts only that pull.

## 3. Premium equation and exact-or-revert API

```solidity
payPremium(uint256 periodId, uint256 maxAmount, uint256 nonce, bool appSentAutopay)
```

For ordinary payment:

```text
base          = periodBaseSnapshot(periodId)
topUp         = max(0, savingsTarget - effectiveSavings(member))
requiredGross = base + topUp
credit        = min(availableRefund(member), requiredGross)
externalPull  = requiredGross - credit
```

Initialization/savings-only exceptions are explicit. `maxAmount` bounds `requiredGross`, not wallet pull. Revert if it is exceeded, allowance/balance is insufficient for `externalPull`, or token deltas are wrong. Zero external pull needs no approval but still needs a signed transaction and native gas.

Old `applyRefundIds`, underpayment and excess paths are removed from the canonical API. Available refunds are consumed automatically in deterministic ID order; held/queued money is never used.

### 3.1 Window-open base snapshot

Stage 1 open fixes:

```text
eligibleAtOpen(p) = effective-roster members admitted and assigned to an existing
                    subgroup, excluding exits/removals/defectors effective for p
                    and paid-invalid positions
base(p) = ceil(CR_p / eligibleAtOpen(p)) when eligibleAtOpen(p) > 0
base(p) = 0 when eligibleAtOpen(p) == 0
```

Initialization members are eligible for the first ordinary period. Savings-only members do not create ordinary coverage but remain roster members where existing rules make them liable. Simultaneous exits/assignments/CR effects use one effective roster, not ID order. Later changes do not reprice an opened period. Zero population is defined without division by zero; ordinary payment is unavailable.

## 4. Clock, jobs and bounded progress

```solidity
advance(uint256 maxSteps) returns (bool done, uint256 pending)
pendingSteps() returns (uint256)
syncTime(uint256 maxSteps) returns (bool complete) // compatibility alias
```

`maxSteps == 0` persists no progress. Positive calls execute a canonical prefix and succeed even when work remains. `maxSteps` is clamped conservatively. A step is indivisible bounded work; no unit may approach 3M. Events, return data and checks are included in measurement.

Jobs have immutable scheduled identity/deadline, phase, cursor, frozen input/order and permissionless continuation. Callers cannot choose ordering, reset cursors, replace inputs or reopen completed work. Duplicate/zero-step calls cannot restart work. `pendingSteps()` reads maintained counters/bounds, never lifetime history.

Expensive due work is split into pages of at most 24 members or one period/claim unit. Member/role actions preflight due work. Cheap transitions may complete inline within a conservative budget; unsafe inline completion reverts with `CatchUpRequired` before nonce consumption. The UI requests separate maintenance authorization, waits for receipts, refreshes nonce/quote/state and rebuilds the action.

The earlier long-history drain failure was resolved by explicitly draining at each scheduled boundary (pre-payment, month open and day-4/Stage 3) instead of allowing staged jobs to accumulate until one final drain. The candidate also groups cheap calendar/job phases, uses 24-member finalization/refund pages, computes Stage 3 subgroup validity in one bounded pass and invalidates members in 6-member pages only when the invalid-subgroup mask is nonempty, and batches up to four defector subgroup-tier allocations per cure call. Heavy allocation, invalidation, termination and no-claim-return units remain isolated. `advance` reserves 400k gas before attempting another step and stops after any heavy unit or after a calendar transition starts a job.

Every transition receives absolute scheduled timestamp `at`; delay never resets deadlines. Brief bounded serialization is disclosed, not treated as zero delay.

## 5. Settlement and savings allocation

Check 1 derives subgroup masks from 4–7 paid members, applies the three-valid-subgroup rule, freezes coverage/counts, classifies nonpayment and creates exact residuals. Check 2 finalizes eligible nondefectors, applies invalidation/cascade, cures claim primary before next primary, preserves 24h/72h overlays and materializes refunds/awards lazily.

The savings job freezes its eligible cohort and cause order. ACC-07 is implemented in three explicit phases: (1) every open defector old-subgroup tier in ascending shortfall ID, batched at most four per call; (2) exactly one community-wide pooled allocation for all remaining defector residuals; (3) unpaid-invalid then paid-invalid community-wide gaps. No shortfall-ID ordering interleaves subgroup and pooled tiers. Pooled member debits emit `SavingsDebited` with `shortfallId=0` and `tier=3`; the resulting funded amount is then attributed to open defector residuals in ascending shortfall ID. Each debit is capped by both residual and actual savings. Rounded excess is never counted twice.

For amount `a` across `n` eligible members, upward shares are `q=floor(a/n)` plus one to the lowest `r=a%n` IDs. Before commit, the both-escrow safety check proves the allocation cannot make the other primary escrow short when exact allocation would fund both. Otherwise exact deterministic water-filling/caps are used for that boundary. Individual savings below target is normal and is topped up by the next required premium; it is not an independent penalty/emergency/fracture/termination trigger.

## 6. Lazy entitlements, returns and termination

Live no-claim return uses frozen eligible paid population `n`:

```text
share   = floor(returnTotal / n)
residue = returnTotal - n * share
```

`n * share` becomes refund liabilities. In a live community the residue goes once to the primary escrow then being collected. If no future primary exists because of termination, residue remains member-owned terminal liability and one-unit remainders go to lowest eligible IDs. `n == 0` with nonzero funds is an invariant failure. No-claim returns use a paged aggregate job: an in-transit `totalPendingReturns` liability preserves conservation between pages, each member credit emits a public source event, and no per-source refund record array is created.

Termination is an irreversible checkpoint job:

1. Mark terminal and freeze deadlines/roles.
2. Per active period, protect only prescribed capped claimant reserves, preserving early explicit reserves. Store one aggregate terminal award per unique claimant.
3. Move remaining period balances and savings into per-member terminal credits in 24-member pages, not per-source refund records.
4. Existing refund records remain distinct and cannot be duplicated. Defectors already received their same-transaction payout.
5. `withdraw()` settles the caller's available refunds plus terminal credit to the current authorized key. Awards/credits do not expire.

`memberPosition(memberId)` exposes status, subgroup, effective savings, top-up and held/queued/available/live/terminal entitlements with source references. Public checkpoints plus direct reads explain materialization.

## 7. Private data and canonical commitments

Original, every amendment, canonical manifest and review packet are separate encrypted local records. The original filer controls amendments and signs/links history. Export/import and authorized sharing use encrypted packets; no hosted service is assumed. The app invalidates stale reviewed tuples and requires explicit review of the exact final bundle.

Canonical serialization is versioned UTF-8 JSON with recursively sorted keys, LF newlines, explicit array order and domain separation by chain ID, community address, claim ID, claimant IDs, incident period/time and version. A private random salt is included where document-guessing resistance is required. No narrative, evidence body, private URL, key or passphrase enters calldata/events/logs.

The contract cannot know the latest private draft. Assurance is limited to: the app reviewed/submitted the displayed tuple; chain freezes it; downloaded bytes/manifests verify against that frozen tuple. Local-only storage is not a distributed service. Missing bytes remain unavailable even when hashes survive.

## 8. Counter update matrix

| Action | Paid/base counters | Coverage counts | Claimant index | Money | Job counters |
|---|---|---|---|---|---|
| First ordinary payment | ++ once | none until close | none | exact top-up | touch period |
| Repeat payment | no change/revert | none | none | none | none |
| Admission/move | none | future roster only | none | none | roster delta |
| Exit/removal | none | exclude at effective period | none | flush after final liabilities | exit checkpoint |
| Paid-invalid | retain historical paid/base | remove current coverage, retain old liability | frozen rights unchanged | held after final debits | invalidation page |
| Defection | remove/refund base once | defector ++ once; denominator frozen | none | all own funds now | shortfall only |
| Finalization | no paid-count change | finalized weight += reserve once | cap unchanged | U → live liability | none |
| Whitelist | none | none | sorted insert; fourth rejects before nonce | none | none |
| Claim pull | none | none | remaining award -- once | liability → member | none |
| Termination | no reactivation | terminal checkpoint | capped reserve once | U/S → terminal credits | monotonic job |

## 9. Conflicts and boundaries

No owner-rule conflict is silently resolved. Tradeoffs to measure: brief job serialization; local-only private packets; terminal aggregate member-credit materialization; and any operation exceeding its section 9 ceiling. A measured failure is a blocker, not a waived exception.

The December 7 follow-up amendment separates deployment from recurring execution: each contract/library CREATE transaction is capped at **8,000,000 gas**, while every post-creation transaction—including initialization, bootstrap configuration, ordinary actions and maintenance—remains capped at **3,000,000 gas**. Every pre-existing per-operation ceiling below 3M is a **non-blocking optimization target** under `OPTIMIZATION-TARGETS-ADDENDUM.md`; measurements and misses remain reported, but no financial rule is changed and no extra refactor is required solely to meet them. Page sizes and steps per transaction may be chosen from capped receipt evidence. CREATE acceptance requires capped loopback receipts and total deployment gas across token, factory, libraries and community. Caller-side `gasleft()` values are diagnostic only.

## 10. Acceptance evidence

Independent reference model (not historical `src/kernel.ts`), negative token/reentrancy tests, arithmetic boundaries, 12/35/70 members, 14/17 subgroups, long-idle/timely comparison, repeated fracture/recovery, adversarial jobs, cap/pull tests, private version/download tests, actual Viem execution, all section 11 commands and loopback receipts. Semantic conformance stays `NOT_REVIEWED` until assertion review supports a narrower statement.
