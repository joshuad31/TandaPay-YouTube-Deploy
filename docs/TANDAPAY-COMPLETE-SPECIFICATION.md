# TandaPay Complete Specification

**Canonical contract, accounting, time, outbound-movement, and interaction specification**
**Date:** December 5, 2026 · **Revision:** reviewed specification integration
**Status:** current intended specification tied to the implementation baseline in [spec/BASELINE.md](spec/BASELINE.md). Local build/test/deployment evidence is recorded there and in `review/`; no public-testnet deployment is claimed.
**Scope:** one TandaPay community contract and supporting UI. Federation is excluded.
**Preserved predecessor:** [Pre-Governing-Principles archive](Archive/Pre-Governing-Principles-2026-12-03/TANDAPAY-COMPLETE-SPECIFICATION.md), unchanged and historical rather than governing.

## 0. Authority, notation, and sources

### 0.1 Authority and provenance

Authority is subject-specific and dated. Later explicit owner decisions amend older text only on their subject. See [spec/AUTHORITY.md](spec/AUTHORITY.md) for the full provenance register.

- `[GP]` Governing Principles and `[REPLY]` settlements remain applicable except where later amended.
- `[DL]` includes `LOG:D-14` (70 members / 17 subgroups and bounded bootstrap). `[DEPLOY]` includes `DEPLOY:D-8` calendar authority.
- Direct December 5 owner clarifications establish present-period whitelisting with a 36-day incident-to-whitelist charter/app norm, and the pre-whitelist amendment lifecycle in `spec/FINDINGS.md` FIND-02–04.
- Attributed rulings without a bundled primary owner record remain attributed and are not promoted to decision-log authority.
- Code and tests describe execution; they do not approve a rule.

### 0.2 Notation and trace rule

* **MUST/MUST NOT** is required. **IC-xx** is a delegated implementation choice, normative only where it does not conflict with `[GP]`/`[OD]`. **RD-x** and **E-x** retain their historical labels but are settled as written by `[REPLY]`; E-3 follows E-1.
* Amounts are `uint256` integer raw units of the configured conventional ERC-20. The approved new-build profile is DAI with 18 decimals: `ONE_DAI = 10^18` raw units. Human-input/display conversion happens exactly once at the app boundary; formatting never performs arithmetic.
* Windows are half-open `[start,end)` in the configured IANA zone. A call at `end` is late. Cure timers use elapsed seconds.
* Credit is a liability, not delivered funds. Reserve is a reclassification to claim liability, not a payout.
* Every normative rule below traces to `[GP]` or `[OD]` through the index in §0.4 and the authority line in each active interaction. No rule traces to retired `[PTD]` behavior.

### 0.3 Source registry

| Label | Exact identity and role |
|---|---|
| `[GP]` | `docs/Updates/TandaPay-Governing-Principles.md`, GP-01–GP-22, parameters, RD-1–RD-4 and E-1–E-4; top authority. |
| `[OD]` | `docs/Updates/TandaPay-Architecture-Answers-StepFun.md`, Dec 2–3, 2026, including Addendum B; current owner record, second authority. |
| `[REPLY]` | `docs/Updates/Reply-to-StepFun-Build-Inputs.md`, owner answers on build inputs; latest authority for final corrections, release scope and settled E/RD readings. |
| `[DL]` | `docs/Updates/TandaPay-Decision-Log.md`, Dec 3, 2026; owner-decision record. |
| `[COR]` | `docs/Updates/TandaPay-Spec-Corrections-for-StepFun.md`, C-01–C-25; mandatory correction map. |
| `[PTD]` | `../HANDOFF.md`; historical only where consistent with `[GP]`/`[OD]`. |
| `[P03]` | `docs/TP-P0.3-ARCHITECTURE.md`; older consolidated architecture. |
| `[INS]` | `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md`; documentation contract only. |
| `[A1]`–`[A5]`, `[D1]`–`[D3]`, `[S1]`, `[S9]` | Older charter, diagram, specification and archived implementation sources registered in the preserved predecessor; subordinate evidence only. |
| `[DEC]`, `[TX]`, `[UI]`, `[TR]` | Companion decisions/coverage, transaction matrix, UI flows and worked traces; subordinate and subject to C-25 reconciliation. |

### 0.4 Rule-to-authority index

| Rule family | Governing trace |
|---|---|
| SEC-01–SEC-08 | GP-01, GP-02, GP-11, GP-15, GP-16, GP-20; OD security/replay and delegation answers |
| TOK-01, ACC-01–ACC-09 | GP-05, GP-07–GP-11; OD savings/shortfall answers |
| TIME-01–TIME-06 | GP-02, GP-04, GP-06, GP-08, GP-10, GP-14, GP-21; OD calendar/deadline answers |
| MEM-01–MEM-08 | GP-01, GP-02, GP-04, GP-05, GP-10, GP-12–GP-15; OD membership/exit answers |
| CLM-01–CLM-07, CR-01–CR-04 | GP-01–GP-03, GP-06, GP-16–GP-18, GP-21; OD claim/CR answers |
| ROLE-01 and A23–A29 | GP-16–GP-20; OD role/succession answers; RD-3/RD-4 settled where marked |
| ERR-01 | GP-16 and the cited substantive rule |
| A01–A32 and X01–X09 | Each active interaction’s part 1 and outbound table cite the controlling GP/OD rule |
| Termination and conservation | GP-10, GP-11, GP-21; OD termination/funds answers |

### 0.5 C-01–C-25 correction map

| Correction | Canonical application |
|---|---|
| C-01 | §0, §1.3–1.4, §3, §10: D-01 snapshot denominator, D-02 `SPLIT_PERIOD_CR`, D-03 three valid subgroups/12 members; flags/errors/open statuses removed. |
| C-02 | §1.1, A06, §6: A07 retired; browser assistance may remind/prefill; the member signs with the injected wallet; no mandate or executor. |
| C-03 | A08, A12, A15, §5, §10: A08 is the irrevocable joining pledge; A09/ABSTAINED/authorization epochs removed; silence finalizes every covered nondefector at A15. |
| C-04 | ACC-02–ACC-05, A06, A14, A15, A20: required premiums round up; escrow excess returns normally; refund/award divisions round down with lowest-ID residue. |
| C-05 | A13–A15, A18: A13 pushes all original own funds immediately but allocates no savings and creates no paid-invalid cascade; all such allocation occurs at A15. The close-time paid-invalid cascade is the settled E-3/RD application. |
| C-06 | ACC-06, A13–A15: each escrow’s shortfall is charged only to members covered for that escrow’s period; newly paid-invalid members are excluded from next escrow. |
| C-07 | ACC-07, A14–A16: claim escrow is cured before next escrow; IC-05 retired. |
| C-08 | TIME-03/TIME-06, A13/A15/A16, §4: all PTD timers/events/triggers/fixtures removed; S3-close starts claim halt 72h and premium freeze 24h independently. |
| C-09 | MEM-03, A15, §5: paid-invalid uncovered base is paid to the recorded wallet when classification materializes; no Stage-3 hold or fracture queue (D-16 supersedes E-2). |
| C-10 | MEM-05, A17: declaration permitted under any overlay; current period is final; no further premium; claim/no-claim branches; size judged at next close counting reorgs; 15th is settled RD-2 reorg deadline; funds only after final debits. |
| C-11 | MEM-06, A18: declaration permitted under any overlay; quit/removal creates no immediate allocation or paid-invalid cascade; structural effects are future-period; funds wait for final debits; A13 remains Stage 3-only. The structural timing implements GP-13. |
| C-12 | CLM-01, A10/A11: filing belongs to the present funding/whitelisting period; the incident may be earlier; current-period coverage is required; whitelisting remains days 1–15; the 36-day incident-to-whitelist limit is an app/charter norm, not a contract rejection. |
| C-13 | CLM-02, A11: secretary may whitelist own claim; app warns; leader consultation is a charter norm. |
| C-14 | CR-01–CR-04, A21: day 16 until Stage 1, DEFAULT only; no-claim/claim effect rules; only fracture cancels at effect; A22 retired. |
| C-15 | ROLE-01, A01/A25/A26/A28, ERR-01: secretary and Advocate may share roles at any size; size restriction/error removed. |
| C-16 | ROLE-01, A01/A23: at least two successors, no maximum; six above 35 is app guidance only. |
| C-17 | A24/A25: one-sided hand-off; nominee’s 24h expiry installs top-ranked successor. |
| C-18 | A26: only listed successors; days 16–26; once per period; signatures within 24h; same nominee else top-ranked; RD-4 details settled. |
| C-19 | A13/A14/A17/A18: automatic top-ranked succession when any secretary exit takes effect; no A33 is needed. |
| C-20 | A02, MEM-08, §2: subgroup creation/regrouping during fracture is allowed for existing members and takes effect next period. |
| C-21 | §3, A01: deployer-agent preconditions are three valid subgroups, CR, and at least two successors. |
| C-22 | A14/A15, §5: fewer than three valid subgroups at Stage 1 close terminates immediately without emergency; E-3 repeat check at A15 is settled and follows E-1. |
| C-23 | ACC/conservation, §5–§7: stranded bucket `X`; `B=U+S+Q+L+X`; never usable. |
| C-24 | §9 and §15: affected interaction contracts recomputed; required new secretary-defection succession trace is specified for the companion trace update, not a new interaction. |
| C-25 | §0/§15: companion reconciliation is required but outside this single-file edit; no claim that companion files were changed. |

Companions: [transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md) · [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md) · [worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md) · [decisions/coverage](TANDAPAY-DECISIONS-AND-COVERAGE.md) · [architecture](TP-P0.3-ARCHITECTURE.md) · [preserved predecessor](Archive/Pre-Governing-Principles-2026-12-03/TANDAPAY-COMPLETE-SPECIFICATION.md).


## 1. Shared executable rules

### 1.1 Security and replay (SEC-01–SEC-08)

**SEC-01 One instance.** One contract is one community. No federation, cross-community transfer, migration, upgrade, or shared escrow. A factory has no post-deployment authority. *(GP-16; OD architecture.)*

**SEC-02 Actor/caller.** Direct actions require `msg.sender` to be the registered actor. Delegation is limited to A04 attached receiving-leader approval; A27 key replacement is retired. A06 payment assistance is a browser reminder with prefilled calldata that the member personally reviews, signs and sends; there is no A07 mandate or third-party executor. A12 is direct/optional; A15 is permissionless. Anyone may execute A14/A15/A20/A30/A31/A32; sponsorship grants no authority. *(GP-15, GP-16; OD delegation/autopay.)*

**SEC-03 Domain.** EIP-712 domain is `name="TandaPay"`, `version="1"`, `chainId`, `verifyingContract`. Typed data binds community, action, actor/role, period/claim/change/subgroup, nonce, deadline and all material hashes/amounts. Direct calldata binds the same values. No cross-chain/community replay. *(GP-16; OD security.)*

**SEC-04 Nonces.** Actor nonces increase; zero is invalid. Success consumes atomically. Different payload with a consumed nonce reverts `STALE_NONCE`; exact successful replay returns the stored receipt without effects. Permissionless materializers are idempotent by trigger/period. *(GP-16; OD security.)*

**SEC-05 Expiry.** Authorization deadlines are inclusive; action windows are half-open. A08 is the irrevocable joining pledge, is never checked as an authorization precondition, has no expiry/revocation/epoch, and survives uninstalling the app. Consumed authorization cannot be revoked. *(GP-01; OD pledge.)*

**SEC-06 Assets.** Only the immutable configured conventional ERC-20 is accepted. Native, permits, swaps, arbitrary rescue, ERC-777 hooks, rebasing and fee-on-transfer tokens are unsupported. X02/X07 require exact contract before/after balance delta; X03–X05 require exact recipient delta. False return, revert or short delta reverts the whole A call. Effects precede calls; a reentrancy lock is held. *(GP-11, GP-16; OD assets.)*

**SEC-07 Approval.** AP01 is a separate token transaction and changes no TandaPay state. Exact approval equals displayed payment/injection. TandaPay never exceeds validated A06/A16 amount. Failed payment does not undo approval. *(GP-15; OD payments.)*

**SEC-08 Conflicts.** Store `(actionHash,actor,nonce,transactionHash,eventIds,result)`. First successful conflict wins: A13 beats later A12; A12 beats A13. A15 finalizes every covered nondefector without an A08 precondition. A21 cannot be cancelled by the secretary; only fracture at its effective instant prevents effect. *(GP-01, GP-02, GP-18; OD outcomes.)*

### 1.2 Token and accounting (TOK-01; ACC-01–ACC-09)

**TOK-01.** Token MUST have code, nonzero address, `decimals()==18`, and conventional non-rebasing/non-fee behavior. Native or any nonconfigured token reverts `BAD_TOKEN`. The approved payment profile is DAI/18 decimals; symbol alone is not identity, so deployment configuration must pin and verify the precise chain/address. *(GP-11; OD token profile; D-18.)*

Let `B` be actual configured-token balance; `U` unallocated escrows; `S` individual savings liabilities; `Q` all refund liabilities (HELD/QUEUED/AVAILABLE); `L` reserved unpaid claims; `X` stranded unrecognized tokens; `F` cumulative external configured-token inflows; `O` cumulative external outflows. Exactly:

```text
B = U + S + Q + L + X
F = O + B
```

Savings belong to their member; refund liabilities to their named member; reserved claim liabilities to named claimant(s); unallocated escrow to recorded period contributors subject to settlement. Secretary injections are non-refundable gifts to the named obligation, increase `F` and the receiving escrow, and create no debt. Queued refunds are only in `Q`, never also `U`. Reserve: `U-=x;L+=x`. Payout: `L-=x;B-=x;O+=x`. Savings cure: `S-=x;U+=x`. Withdrawal: `Q-=x;B-=x;O+=x`. Direct unrecognized transfer: `B+=x;F+=x;X+=x`. *(GP-07, GP-09, GP-11; OD accounting.)*

**ACC-01** Integer checked arithmetic only. Divisions setting required premiums or savings top-ups round up; refund/award divisions round down with residue to lowest IDs. No negative balance or conservation violation. *(GP-07; OD rounding.)*

**ACC-02** `membershipAtCRSet>0`; `originalPremium=ceil(CR/membershipAtCRSet)`; `savingsTarget=ceil(6*originalPremium/5)`; founder `firstInitPayment=ceil(11*originalPremium/10)`; newcomer savings-only remains `ceil(11*originalPremium/10)` under settled E-4/IC-01. Departures do not raise the target. CR effectiveness recomputes target for future periods only and MUST NOT retain a zero denominator. *(GP-07, parameters; OD savings; E-4 settled.)*

**ACC-03** `validN` is actual VALID count at A14. Stage 1 quotes use the projected eligible roster and A14 rebases authoritatively. `basePremium=ceil(lockedCR/validN)`; `required=basePremium+max(0,savingsTarget-savingsBefore)`. Aggregate excess above CR stays in that escrow and is returned with its normal refund or post-award surplus. If actual validN is lower than projected, A14 treats only the positive rebase delta as a shortfall and cures it at Check 1 from savings of members covered for that period, then secretary; Stage 1 never reopens and no paid member is retroactively labelled underpaid. This is a delegated GP-07/GP-08 reconciliation, not a rounding residue. A rounding residue can never be a shortfall. *(GP-07; OD premiums.)*

**ACC-04** Underpay pulls the full amount into AVAILABLE refund liability, leaves unpaid/no coverage. Exact/excess posts base to immutable target escrow and replenishment to savings; excess becomes AVAILABLE refund, never queued merely for fracture. Same-member wallet credit may fund a liability; external remainder equals amount minus applied credit. *(GP-07; OD payments.)*

**ACC-05** Water-fill `R` over positive eligible balances sorted by member ID: with `n`, propose `floor(R/n)+1` to lowest `R mod n` IDs and floor to others, capped at balance; remove drained members and repeat. Final residual belongs to secretary. *(GP-08; OD shortfall allocation.)*

**ACC-06** A member not covered for an escrow’s period SHALL NOT pay toward that period; any gap is a shortfall, and an uncovered member’s savings are never debited. A13 allocates no savings. At the two checks, each defector shortfall is allocated only to members covered for that escrow’s period. Claim escrow: remaining old-subgroup members covered for the claim period (paid-invalid included), then all members covered for that period community-wide, then secretary. Next escrow: remaining old-subgroup members only if covered next period, then all members covered next period, then secretary. Newly paid-invalid members are excluded from next escrow. Unpaid-invalid/paid-invalid shortfalls use only members covered for that period community-wide, then secretary. *(GP-05, GP-08; OD shortfalls.)*

**ACC-07** Exactly two shortfall checks: A14 at Stage 1 close checks next escrow only; A15 at Stage 3 close checks both escrows. Each check cures what savings can, claim escrow first, then next escrow. For each escrow, complete every defector old-subgroup tier first, in ascending shortfall ID; only then pool all remaining defector shortfalls into one community-wide remainder allocation; process unpaid-invalid and paid-invalid community-wide gaps last. No shortfall-ID ordering may interleave subgroup and pooled tiers. Savings are consumed once. Nothing is debited between checks. IC-05 is retired. *(GP-06, GP-08; OD checks.)*

**ACC-08** No-claim settlement and refunds round down, with each integer remainder unit assigned to the lowest eligible member IDs. Termination no-claim pools return pro rata by recorded base contribution on the same floor/lowest-ID rule. Unused injection first offsets obligations and creates no secretary debt. *(GP-07, GP-10; OD refunds.)*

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
| A13 | defector-owned buckets | defector | X05 `B-=x,O+=x` |
| Unrecognized direct transfer | none | stranded `X` | `B+=x,F+=x,X+=x` |

### 1.3 Calendar, escrows, and membership (TIME-01–TIME-06; MEM-01–MEM-08)

**TIME-01.** `P(M)` is named for Stage 2 month M. Stage 1 is `[00:00 first of the last three local dates of prior month, 00:00 day 1 of M)`, Stage 2A `[day 1,day 16)`, Stage 2B `[day 16,next month day 1)`, Stage 3 `[next month day 1,day 4)`. Consecutive periods overlap six dates. Two active premium escrows exist. At month-end old Current becomes LastMonth, Next becomes Current, and a new Next record is created; immutable period IDs and obligations do not change. *(GP parameters; OD calendar.)*

**TIME-02.** `block.timestamp` is the only clock. Local midnights convert to Unix instants. The calendar engine handles 28/29/30/31 days, leap years, year boundaries and DST. Three local dates may span 71/72/73 elapsed hours. Cure periods use seconds. Device/indexer clocks are advisory. *(OD calendar.)*

**TIME-03.** Stage 1 close starts a 24-hour `PREMIUM_FREEZE` if next escrow remains short after savings allocation. Stage 3 close, after savings allocation, independently starts `CLAIM_HALT` for 72 hours if the claim escrow remains short and `PREMIUM_FREEZE` for 24 hours if next escrow remains short. Both Stage 3 timers run from Stage 3 close; there is no PTD timer, trigger or event. Injections cure claim first. Under settled E-1, if premium freeze expires while claim halt remains open, the claim keeps its full 72 hours and termination settlement waits for the claim window to resolve. Expiry/termination precedes same-instant unlock, payout, CR effect or recovery. *(GP-02, GP-06, GP-08; OD deadlines; E-1 settled.)*

**TIME-04 (superseded by D-16).** A refund is complete only when tokens reach the recorded owner's wallet. Ordinary due refunds and paid-invalid base returns are paid by `sweepRefunds`; AVAILABLE is a due liability, not completion. Covered refunds earned during fracture retain their source period in the three-slot waiting queue. A cohort entering at `C(k)` pays at `C(k+3)` at the latest, where `C(k)` is the source month's Stage 3 close; source F1 therefore pays at the end of F4. The local 25th is only a fallback sweep occasion and never delays earlier eligibility. Recovery makes all remaining queued refunds due and bounded maintenance pays them. Claimant-only awards and savings are excluded. *(GP-04, GP-10; OWNER:2026-12-08-REFUNDS.)*

**TIME-05.** Recovery requires three consecutive named periods with no defections and no quits. Quit, defection or a member going unpaid-invalid sets stable count zero. Graceful exit and paid-invalid status do not reset. Recovery occurs after the third period’s Stage 3 settlement; no signature is required. *(GP-04; OD recovery.)*

**TIME-06.** Automatic time is logical, not an unsigned contract transaction. Every mutating call runs `_syncThrough(block.timestamp)`; A30 runs it without another action. Reads expose `pendingMaterialization`. Same-instant order: (1) cure expiry/A31; (2) T-ME; (3) T-S1-close/A14; (4) T-S2A; (5) T-S2B; (6) T-S3-close/A15; (7) freeze/halt end; (8) T-day4; (9) T-Nminus3; (10) T-CR-effective; (11) T-recovery/A32; (12) T-handover. Within a trigger sort period and shortfall IDs ascending for deterministic subgroup-tier traversal only; never interleave a pooled community remainder ahead of an unfinished subgroup tier. Sort member/claim/refund IDs ascending within each tier and complete child effects before advancing time. *(GP-06, GP-08, GP-21; OD lazy time.)*

**MEM-01.** A subgroup is VALID at Stage 1 close when 4–7 of its members have paid. Member coverage for the immutable period is provisional until the escrow’s full CR is funded; it becomes active on cure and never arises if the community terminates first. Membership status and coverage are separate. No individual coverage. Fewer than four paid members invalidates the subgroup and makes its paid members PAID_INVALID. A community requires at least three valid subgroups at start and continuously; founding subgroups are structurally valid until the first ordinary paid close. *(GP-05, GP-12; OD coverage.)*

**MEM-02.** UNPAID_INVALID means no successful required payment. Outside fracture it has one-period grace and may return by next on-time payment unless receiving leader or Advocate refuses; a second consecutive miss removes as QUIT. In fracture the first miss is QUIT and resets recovery. No member-signed browser payment, insufficient funds or a failed transaction are nonpayment. *(GP-15; OD nonpayment.)*

**MEM-03.** PAID_INVALID means paid without subgroup coverage. When classification materializes, the uncovered coverage base is pushed immediately to the recorded wallet, including during fracture; it is not held to Stage 3 and does not enter the fracture queue. Savings remain until legitimate exit, subject to prior/final obligations. Becoming paid-invalid later does not reclassify earlier covered refunds or reset recovery. A leader-approved assignment is required before the next premium to seek coverage. *(GP-05, GP-10; OWNER:2026-12-08-REFUNDS.)*

**MEM-04.** DEFECTOR is permanent, requires signed A13 only in Stage 3, receives all original own funds by same-transaction push, and counts once per funding period across all claims. A13 may follow Stage 1 payment. A13 debits nobody’s savings and creates no paid-invalid cascade; all shortfalls are tallied for A15, and every defector in the window receives all original own funds regardless of action order. *(GP-02, GP-08, GP-10; OD defection.)*

**MEM-05.** GRACEFUL_EXIT makes the current period the final covered period and imposes no further premium. A17 declaration is permitted under any overlay, but money is never released before final debits. With no claim in the present period, the member may declare before Stage 1 opens; the current premium cycle is final, no further premium is due, and structural exit takes effect at the next premium-window close. With a claim present, savings stay until Stage 3 settlement and the member finalizes or defects even if structural exit has already taken effect. Judge subgroup size at that same next premium-window close, counting completed reorgs; if fewer than four remain, the exit is a quit. If a reorg is needed, the request must leave time before the premium window; the 15th is the settled RD-2 reorg-request deadline. Funds release after final debits. The current premium stays in escrow; final-period claim right and pledge remain. *(GP-10, GP-14; OD graceful exit; RD-2 settled.)*

**MEM-06.** QUIT merges non-graceful departure and historical “leave”; it resets recovery. A18 declaration is permitted under any overlay, but money is never released before final debits and A13 remains Stage 3-only. GP-13 structural timing: a quit creates no immediate paid-invalid status, shortfall or savings allocation; current coverage stands and subgroup consequences are judged at a future premium close. Advocate removal has identical finances and takes effect at the next premium period. Savings and queued refunds release only after final debits for the last covered period. *(GP-08, GP-10, GP-13; OD quit/removal.)*

**MEM-07.** Newcomer paying premium plus full target savings in Stage 1 gets provisional coverage, confirmed at A14 if subgroup valid. Alternatively savings-only first month is `ceil(11*originalPremium/10)` (settled E-4/IC-01), no coverage that month, then exact premium plus remaining top-up. Founders’ first initialization period is wholly savings-only with required amount `firstInitPayment=ceil(11*originalPremium/10)`; the second payment is the ordinary premium plus the remaining savings top-up. *(GP-05, parameters; OD newcomer; E-4 settled.)*

**MEM-08.** A03 is INVITED, not final membership/coverage. A04 records receiving-leader approval; A05 acceptance completes admission/regrouping for a future premium period. Secretary/Advocate cannot override A04. New admission is forbidden in fracture; existing-member reorganization and A02 subgroup creation are allowed during fracture, effective next period. *(GP-04, GP-13; OD regrouping.)*

**MEM-09.** Version 1.0 supports 12–70 founders and at most 70 member records / 17 subgroup records over the community lifetime. `MAX_MEMBERS()` and `MAX_SUBGROUPS()` are the authoritative limits. The current counters do not decrement on departure, so a slot is not reused; this is the documented FIND-01 v1.0 limitation, not a statement of 70 simultaneously active members. *(LOG:D-14; FIND-01.)*

### 1.4 Claims and CR (CLM-01–CLM-07; CR-01–CR-04)

**CLM-01.** A10 commits the actual incident period/timestamp, target funding/whitelisting period, unique claimant IDs, original evidence hash/version and filing hash. The incident may precede the funding period. Stage 2A filings target the present period; later filings target the next. At each day-15 freeze, still-FILED claims remain eligible for future Stage 2A windows and move to the next period; there is no one-roll-only expiry. Every claimant must have completed admission by incident time and have target-period coverage at whitelist (and at filing when the present period is the target). One active claim per claimant per target funding period remains. The 36-day maximum is a charter/app norm only. *(GP-16; OWNER:2026-12-07-GAS-BOUNDED; FIND-02/03.)*

**CLM-02.** Only secretary A11 whitelists in Stage 2A of the current target period. The original filing is immutable version 1. Pre-whitelist amendments are private encrypted app records controlled by the original filer; version 1 and every intermediate record remain separately retrievable under existing permissions. No on-chain amendment transaction, revision write or `ClaimAmended` event exists. Amendments cannot change claimants, incident facts or entitlement. A11 freezes the explicitly reviewed final `(evidenceVersion, reviewedBundleHash, reviewHash, writeupHash, leaderReviewHash, nonce, deadline)` tuple. Without an on-chain revision head, the app must invalidate stale private previews and require explicit review; the chain cannot identify the latest private draft. After whitelisting, canonical content cannot change. *(GP-16, GP-17; OWNER:2026-12-07-GAS-BOUNDED; FIND-04.)*

**CLM-03.** One period CR is shared by all frozen whitelisted claims. A member's base is reserved once. At most THREE distinct claimant member IDs may be whitelisted per funding period, including co-claimants; a fourth unique claimant reverts `ClaimantLimit` before writes/nonce consumption. Sort unique IDs ascending and split one CR as `floor(CR/K)` plus one to the lowest `CR mod K` IDs. Duplicate appearances do not multiply entitlement. *(GP-03; OWNER:2026-12-07-GAS-BOUNDED.)*

**CLM-04.** A12 is optional explicit early finalization and moves eligible LastMonth base contribution from U to L once. A08 is the irrevocable joining pledge and never a precondition. At Stage 3 close, A15 finalizes every member covered for the funding period who has not defected, with no abstain outcome, revocation, expiry or authorization epoch. An underfunded claim escrow is never refunded around the claimant. *(GP-01, GP-02; OD silence/finalization.)*

**CLM-05.** Active-cycle awards become claimable only when full CR is funded/reserved. Settlement performs no external claimant transfer. `claimPayout(periodId)` may be triggered only by the connected entitled claimant, pays that claimant's remaining award once, and has no expiry. Another wallet reverts `WrongClaimant`; a failed token transfer reverts only that claimant's pull. This deliberately replaces the former permissionless atomic all-awards payout. *(GP-06; OWNER:2026-12-07-GAS-BOUNDED.)*

**CLM-06.** A15 applies automatic finalizations, freezes outcomes, processes A13 tallies, performs the two scheduled savings checks, cures claim primary before next primary and marks full awards claimable. If underfunded it starts CLAIM_HALT 72h and/or PREMIUM_FREEZE 24h from the original Stage 3 close. Upward savings rounding is used only when both primary escrows remain safe; otherwise exact deterministic allocation applies. A savings deficit is not an independent penalty. *(GP-01, GP-06, GP-08; OWNER:2026-12-07-GAS-BOUNDED.)*

**CLM-07.** Termination protects only prescribed capped claimant reserves and preserves early explicit reserves. It creates no new full award. The terminal checkpoint materializes remaining member-owned liabilities in bounded pages; A20 pays only the caller's protected terminal claimant award and A19 settles the caller's terminal credit/available refunds. *(GP-01, GP-21; OWNER:2026-12-07-GAS-BOUNDED.)*

**CR-01.** Only secretary A21 signs, only from day 16 until Stage 1 opens, and only in DEFAULT with no overlay. An app vote may unlock UI but is never calldata. *(GP-17, GP-18; OD CR.)*

**CR-02.** With no claim whitelisted in the present period, A21 takes effect at the upcoming Stage 1. With a claim whitelisted, it takes effect at the Stage 1 at the end of next month, at least 18 days after signing. *(GP-18; OD CR timing.)*

**CR-03.** Only a fracture at the effective instant cancels a signed change. The secretary cannot cancel it; A22 is retired. A30 applies before same-instant quotes. Effectiveness recomputes original/target for future periods only. *(GP-18; OD CR.)*

**CR-04.** A21 is forbidden outside its day-16-to-Stage-1 window, outside DEFAULT, and in freeze/halt/terminated. Handover does not reset timing. An effective change cannot be cancelled or reapplied. *(GP-17, GP-18; OD CR.)*

### 1.5 Roles (ROLE-01)

Advocate admits/removes; receiving leader alone approves assignment; secretary alone whitelists, changes CR and injects. One person may hold both secretary and Advocate roles at any community size; there is no size restriction or retired role-sharing rejection error. *(GP-17, GP-19; OD roles.)*

At least two ranked successors are required before the first covered period; more are allowed with no maximum. Six above 35 members is app guidance only. A24/A25 smooth hand-off requires outgoing secretary and nominee signatures within 24 hours; if the nominee does not accept, the top-ranked successor becomes secretary. A26 emergency hand-off is allowed only on days 16–26, once per period, with two listed successors signing within 24 hours and naming the same successor; differing names install the top-ranked successor. RD-4 succession details are settled. A27 key replacement is retired. A28 appoints Advocate. A29 changes a subgroup leader and never supplies A04 approval. No ordinary role action is allowed in freeze/halt/terminated, but automatic top-ranked succession when the secretary’s exit takes effect is structural and occurs inside A13/A14/A17/A18 regardless of overlay. *(GP-16, GP-20; OD succession; RD-3/RD-4 settled.)*

### 1.6 Stable errors and outcomes (ERR-01)

| Error | Result and recovery |
|---|---|
| `NOT_INITIALIZED`, `ALREADY_INITIALIZED` | Revert; run/read A01 |
| `WRONG_ROLE` | Revert; use current role key |
| `BAD_DOMAIN`, `INVALID_SIGNATURE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION` | Revert; rebuild/reconcile authorization |
| `BAD_ADDRESS`, `BAD_AMOUNT`, `BAD_TOKEN` | Revert; correct input/token |
| `WINDOW_CLOSED`, `WINDOW_NOT_OPEN`, `STATE_FORBIDDEN` | Revert; read state/deadline |
| `HALTED`, `FROZEN`, `TERMINATED` | Revert; wait/cure or terminal settlement |
| `NOT_MEMBER`, `INVALID_SUBGROUP_SIZE`, `LEADER_APPROVAL_REQUIRED` | Revert; invite/regroup/obtain approval |
| `ALREADY_PAID`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED` | Revert or exact receipt no-op; reconcile |
| `ALREADY_WITHDRAWN`, `ZERO_REFUND`, `ALREADY_PAID_CLAIM` | Revert; read history |
| `CLAIM_NOT_ELIGIBLE`, `CLAIM_NOT_WHITELISTED`, `SHORTFALL_OPEN` | Revert; review coverage/whitelist/funding |
| `CLAIM_LIMIT`, `WRONG_CLAIMANT`, `NO_ENTITLEMENT` | Revert; review unique claimant set/caller entitlement |
| `MAX_AMOUNT_EXCEEDED` | Revert before nonce/pull; rebuild exact gross quote |
| `CATCH_UP_REQUIRED`, `INVALID_JOB_STATE` | Revert before member action/nonce; run permissionless bounded maintenance |
| `NOTHING_DUE` | No-op; refresh |
| `TRANSFER_FAILED`, `REENTRANT_CALL` | Whole transaction reverts; fix/retry |

Business rejection reverts without TandaPay state/event changes. Premiums are exact-or-revert: low `maxAmount`, insufficient external allowance/balance or wrong token delta leaves no payment state. Reverted transfer creates no refund; existing AVAILABLE credit remains. UI-only codes: `UI_WRONG_CHAIN`, `UI_DISCONNECTED`, `UI_STALE_QUOTE`, `UI_SIGNATURE_REJECTED`, `UI_TX_DROPPED`, `UI_TX_REPLACED`. *(GP-16; OWNER:2026-12-07-GAS-BOUNDED.)*


## 2. State and action availability

Base is exactly `UNINITIALIZED`, `INITIALIZED`, `DEFAULT`, `FRACTURED`, or `TERMINATED`; overlay is exactly `NONE`, `PREMIUM_FREEZE`, or `CLAIM_HALT`. Overlay preserves base. Termination sets NONE. If both cure obligations could exist, CLAIM_HALT is displayed/enforced first while independent earlier deadlines remain active. *(GP-06, GP-21; OD state.)*

Legend: Y allowed if guards pass; T due materializer only; C stated conditional cure/payout/regroup/recovery; R refund only; — rejected. Each active A contract adds guards.

| Action | U | I | S1 | S2A | S2B | S3 | PF | CH | Z |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| A01 | Y | — | — | — | — | — | — | — | — |
| A02 | — | Y | Y | — | — | — | — | — | — |
| A03 | — | Y | Y | — | — | — | — | — | — |
| A04 | — | Y | Y | C | C | — | — | — | — |
| A05 | — | Y | Y | C | C | — | — | — | — |
| A06 | — | Y* | Y | — | — | — | — | — | — |
| A08 | — | Y | Y | Y | Y | Y | — | — | — |
| A10 | — | — | — | Y | — | — | — | — | — |
| A11 | — | — | — | Y | — | — | — | — | — |
| A12 | — | — | — | — | — | Y | — | — | — |
| A13 | — | — | — | — | — | Y | — | — | — |
| A14 | — | — | T | — | — | — | — | — | — |
| A15 | — | — | — | — | — | T | — | — | — |
| A16 | — | — | — | — | — | C | C | C | — |
| A17 | — | — | Y | Y | Y | Y | Y | Y | — |
| A18 | — | — | Y | Y | Y | Y | Y | Y | — |
| A19 | — | — | R | R | R | R | R | — | R |
| A20 | — | — | — | — | — | C | — | C | C |
| A21 | — | — | — | — | Y | — | — | — | — |
| A23–A29 | — | Y | Y | Y | Y | Y | — | — | — |
| A30 | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| A31 | — | — | — | — | — | — | T | T | — |
| A32 | — | — | C | C | C | C | — | — | — |

`A06*` in I is first/second initialization payments by founders admitted in the complete A01 snapshot. A02 creates subgroup shells only after A01 and is allowed during fracture for existing-member regrouping, effective next period. A03–A05 govern later admissions/regrouping and cannot supply a missing founding roster. A04/A05 in S2 are existing-member regrouping only. A16 in S3 is active claim/premium emergency cure only. A17/A18 declarations are permitted under either overlay; this does not release money before final debits, alter future-period structural timing, or permit A13 outside Stage 3. A20 in S3 needs full funding; in Z pays only reserved entitlement. A19 in PF pays already-AVAILABLE amounts, never held paid-invalid early. FRACTURED inherits DEFAULT but forbids new admission and CR effect; existing-member reorganization remains allowed. Automatic secretary succession inside A13/A14/A17/A18 is structural and is not blocked by PF/CH. *(GP-04, GP-13, GP-20; OD matrix.)*

### 2.1 Retired interaction register — IDs are not renumbered

| Retired ID | Historical name | Canonical disposition |
|---|---|---|
| A07 | authorizeAutopay | Removed. Browser reminder/prefill only; the member reviews, signs and sends A06 through the injected wallet. No automatic execution, mandate, cap, executor, event or UI flow remains. C-02/GP-15. |
| A09 | revokeAutoFinalize | Removed. A08 is the irrevocable joining pledge; silence finalizes all covered nondefectors at A15. No abstain/revocation/epoch remains. C-03/GP-01. |
| A22 | cancelCRChange | Removed. A21 is irrevocable once signed; only fracture at its effective instant cancels. C-14/GP-18. |

All other IDs A01–A32 remain stable. No A33 is introduced: automatic secretary succession is performed inside A13/A14/A17/A18 under GP-20/C-19.

## 3. Deployment and initialization sequence

1. An agentic deployer verifies chain/token identity, charter hash, IANA zone, CR, roles, 12–70 founders, 3–17 subgroups, 4–7 founders per subgroup, ordered successors and the complete 24-month calendar. `MAX_MEMBERS()` / `MAX_SUBGROUPS()` are authoritative. *(LOG:D-14; GP-22.)*
2. Construction deploys the factory, seven linked libraries and one community. The legacy atomic `initialize(cfg)` is disabled and reverts `UseBoundedBootstrap`. *(LOG:D-14; FIND-07.)*
3. Only the deployer calls `beginBootstrap(cfg,expectedDigest)` once. The versioned domain binds chain, community, token, deployer, charter, timezone and complete configuration. The whole configuration is validated, including the 70/17 limits, and one hash per page is stored before any page is written. *(LOG:D-14.)*
4. Anyone may relay `applyBootstrapPages(digest,pages)` in fixed calendar → subgroup → founder → successor order. Every page is checked against its precommitted hash before writing. Verified replay is a no-op; wrong digest, bytes, index, section, length, overlap or order reverts. Resume reuses the exact persisted `bootstrapConfig`; it never regenerates the calendar. *(LOG:D-14.)*
5. `activateBootstrap(digest)` is permissionless, requires every page complete and the committed activation window, sets the live state once without re-looping over every founder, and emits `CommunityInitialized` exactly once. No calendar boundary moves. *(LOG:D-14.)*
6. Every ordinary mutator, including payments, claims, exits, roles and `syncTime`, reverts `NotInitialized` before activation. `BaseState` numeric values remain unchanged; progress is exposed separately by `bootstrapStatus()`. *(LOG:D-14.)*

## 4. Reads, events, and time triggers

### 4.1 Reads R01–R10

| ID | Minimum returned data |
|---|---|
| R01 community | `communityId,charterHash,timeZone,baseState,overlay,CR,originalPremium,savingsTarget,firstInitPayment,membershipAtCRSet,currentPeriodId,nextPeriodId,lastMonthPeriodId,pendingCRChange,fractureStableCount,terminationReason` |
| R02 clock | `chainTimestamp,localCalendar,periodBounds,S1/S2A/S2B/S3,freeze/halt deadlines,dueTransitions,pendingMaterialization,lastMaterializedAt` |
| R03 member | `memberId,key,status,subgroupId,paidPeriods,coverageByPeriod,savings,refunds,joiningPledgeHash,nonces,gracefulExit` |
| R04 period/escrow | immutable `periodId,kind,CR,balance,eligibleBalance,contributions,obligations,shortfalls,funded,settled,coverageStatus` |
| R05 subgroup | `subgroupId,leader,roster,paidCount,valid,invalidReason,pendingAssignments,leaderInactiveSince` |
| R06 claim | `claimId,incidentPeriod,incidentAt,fundingPeriod,filedAt,whitelistedAt,filer,claimants,originalEvidenceHash/version,currentEvidenceHash/version/filingHash,frozenEvidenceHash/version/filingHash,revisionHistory,status,award,finalizedBy,defectedBy,paidAmount,reservedEntitlement` |
| R07 shortfall | `shortfallId,cause,escrowId,amount,allocations,residual,deadline,status,priority` |
| R08 refund | `refundId,member,sourcePeriod,class,amount,queuedAt,eligibleAt,status,holdReason` |
| R09 roles | `secretary,advocate,leaders,successors,pendingHandover,nominees,deadlines,roleNonces,leaderInactiveSince` |
| R10 token | `tokenAddress,decimals,memberBalance,allowance,contractBalance,strandedX,supported,lastTransferDeltaChecks` |

Reads never mutate. UI simulates lazy sync with `eth_call`, labels due-but-unmaterialized state, and refreshes one block before signing. Evidence/notifications are non-authoritative.

### 4.2 Events

Every event includes `communityId,chainId,transactionHash,logIndex,blockTimestamp`. Effective time may precede materialization. Events do not replace ledger checks.

| ID | Name and required payload beyond common fields |
|---|---|
| E-A01 | `CommunityInitialized(charterHash,timeZone,token,initialCR,membershipAtCRSet,originalPremium,savingsTarget,firstInitPayment,secretary,advocate,deployerAgent,successorMemberIds,initialPeriodIds,initialEscrowIds)` |
| E-A02 | `SubgroupCreated(subgroupId,leaderMemberId,metadataHash,effectivePeriodId)` |
| E-A03 | `MemberInvited(memberId,invitee,proposedSubgroupId,inviteNonce,expiry,charterConsentHash)` |
| E-A04 | `AssignmentApprovedByLeader(assignmentId,memberId,fromSubgroupId,toSubgroupId,leaderMemberId,approvalHash,deadline,effectivePeriodId)` |
| E-A05 | `AssignmentAccepted(assignmentId,memberId,fromSubgroupId,toSubgroupId,effectivePeriodId)` / `AssignmentRejected(assignmentId,memberId,reason)` |
| E-A06 | `PremiumPaid(memberId,periodId,base,replenishment,externalAmount,walletCredit,excessRefundId,firstInit,browserReminderUsed)` / `PaymentRejected(memberId,periodId,amount,refundId,reason)` |
| E-A08 | `JoiningPledgeRecorded(memberId,pledgeHash,admissionId)` |
| E-A10 | `ClaimFiled(claimId,incidentPeriodId,incidentAt,claimantIds,evidenceHash,evidenceVersion,filingHash)` / `ClaimFundingPeriodAssigned(claimId,fundingPeriodId,filedAt)` / `ClaimAmended(claimId,previousVersion,newVersion,evidenceHash,filingHash,amendedBy)` |
| E-A11 | `ClaimVersionFrozen(claimId,evidenceVersion,evidenceHash,filingHash)` / `ClaimWhitelisted(claimId,incidentPeriodId,whitelistPeriodId,claimantIds,evidenceHash,evidenceVersion,reviewHash,writeupHash,leaderReviewHash,whitelistSetCommitment)` |
| E-A12 | `ClaimFinalized(claimIds,memberId,fundingPeriodId,explicit,reservedAmount)` |
| E-A13 | `MemberDefected(memberId,fundingPeriodId,claimIds,refundBreakdown,totalPushed,oldSubgroupId,fractureEvaluation)` |
| E-A14 | `PremiumWindowClosed(periodId,validSubgroupCount,validN,paidCount,unpaidInvalidIds,paidInvalidIds,shortfallIds,escrowBalance,CR,freezeDeadline,terminationTriggered)` |
| E-A15 | `Stage3Closed(fundingPeriodId,outcome,awards,shortfallIds,claimHaltDeadline,premiumFreezeDeadline,refundIds,recoveryStableCount,validSubgroupCount,terminationTriggered)` |
| E-A16 | `SecretaryInjected(shortfallId,escrowId,secretary,amount,residualAfter,allCured)` |
| E-A17 | `GracefulExitDeclared(memberId,finalPeriodId,noticeTimestamp,effectiveAt)` / `GracefulExitEffective(memberId,finalPeriodId,refundIds,outcome)` |
| E-A18 | `MemberQuit(memberId,periodId,reason,refundIds,effectivePeriodId)` / `MemberRemoved(memberId,advocate,evidenceHash,refundIds,effectivePeriodId)` |
| E-A19 | `RefundWithdrawn(refundIds,memberId,amount,recipient)`; canonical sweep emits `RefundSwept(refundId,memberId,recipient,amount,sourcePeriodId)` and `RefundSweepProgress(cursor,paidCount,paidAmount,done)` |
| E-A20 | `ClaimPaid(claimIds,fundingPeriodId,claimantId,award,escrowId,terminationEntitlement)` / `ClaimSettlementCompleted(fundingPeriodId,totalAwards)` |
| E-A21 | `CRChangeScheduled(changeId,oldCR,newCR,signedAt,effectiveAt,hasWhitelistedClaim)` |
| E-A23 | `SecretarySuccessorsSet(successorMemberIds,listVersion)` |
| E-A24 | `SecretaryHandoverRequested(requestId,nomineeMemberId,deadline)` |
| E-A25 | `SecretaryRoleAccepted(requestId,oldSecretary,newSecretary)` |
| E-A26 | `EmergencySecretaryHandoffNominated(requestId,nomineeMemberId,nominatorMemberId,deadline)` / `EmergencySecretaryHandoffCompleted(requestId,nomineeMemberId,nominatorMemberIds,newSecretary)` |
| E-A27 | **Retired** `MemberKeyReplaced`; removed from ABI with no producer/listener |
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
| E-T08/E-T09 | `FreezeEnded(periodId,cured,terminationTriggered)` / `HaltEnded(fundingPeriodId,cured,terminationTriggered)` |
| E-T11 | `HandoverExpired(requestId,nomineeMemberId,newSecretary)` |

Required child events: `SavingsDebited(shortfallId,memberId,amount,balanceAfter,tier)`, `RefundCredited(refundId,memberId,sourcePeriodId,class,amount,status,holdReason,eligibleAt)`, `RefundStatusChanged(refundId,fromStatus,toStatus,reason)`, `ShortfallCreated(shortfallId,cause,escrowId,amount,deadline)`, `ShortfallCured(shortfallId,amount)`, `MemberStatusChanged(memberId,periodId,fromStatus,toStatus,reason)`, `SubgroupInvalidated(subgroupId,periodId,paidCount,paidInvalidMemberIds)`, `CoverageActivated(periodId,memberIds,escrowId)`, `FractureEntered(periodId,defectorCount,denominator,comparator)`, `SecretarySucceeded(oldSecretary,newSecretary,triggerActionId,effectiveAt)`. For the single pooled defector remainder, `SavingsDebited` uses `shortfallId=0` and `tier=3`; the maintenance job/checkpoint identifies the pool and subsequent `ShortfallCured` events identify residual attribution.

### 4.3 Time triggers

| Trigger | Instant | Materializer / effect |
|---|---|---|
| T-S1-close | local day 1 00:00 | A14/A30/lazy: classify/allocate next escrow; immediate termination if fewer than three valid subgroups; otherwise freeze if short |
| T-ME | same month-end after expiry | A30/lazy: escrow relabel/new Next |
| T-S2A | local day 1 00:00 | A30/lazy: filing/whitelist opens |
| T-S2B | local day 16 00:00 | A30/lazy: freeze whitelist/provisional awards |
| T-S3-close | local day 4 00:00 | A15/A30/lazy: silence finalization, A13 tally, claim-first allocation, settlement/refund/recovery; start any 72h claim halt and 24h premium freeze |
| T-freeze-end | applicable close + 86,400s | A31/A30/lazy: terminate if that escrow remains short, subject to settled E-1 claim-window wait |
| T-halt-end | S3 close + 259,200s | A31/A30/lazy: terminate if claim remains short |
| T-day4 | local day 4 00:00 | A30/lazy or A15 child: normal refunds AVAILABLE |
| T-CkPlus3 | source month Stage 3 close + three scheduled period boundaries | A30/lazy or permissionless sweep: oldest fracture cohort pays recorded wallets |
| T-CR-effective | A21 stored instant | A30/lazy: apply if unfractured, else cancel |
| T-recovery | third stable period S3 complete | A32/A30/lazy: F→D/flush |
| T-handover | A24 + 86,400s | A30/lazy: install top-ranked successor if nominee has not accepted |

There is no T-PTD-end, PTD event, PTD fixture or PTD state. *(GP-02, GP-06, GP-08; C-08.)*

### 4.4 America/Chicago calendar fixture

| Case | Half-open local window | Elapsed duration / exact result |
|---|---|---|
| March 2027 Stage 1 | `[2027-02-26 00:00:00 CST,2027-03-01 00:00:00 CST)` | 72 h; Feb 28 23:59:59 accepted, Mar 1 00:00 late |
| Leap February 2028 Stage 1 | `[2028-02-27 00:00:00 CST,2028-03-01 00:00:00 CST)` | 72 h; last three dates are Feb 27/28/29 |
| November 2026 Stage 3 | `[2026-11-01 00:00:00 CDT,2026-11-04 00:00:00 CST)` | 73 h; 05:00 UTC Nov 1 to 06:00 UTC Nov 4 |
| Claim halt beginning Nov 4 2026 00:00 CST | `[2026-11-04 00:00:00 CST,2026-11-07 00:00:00 CST)` | Exactly 259,200 elapsed seconds |
| Premium freeze beginning Mar 1 2027 00:00 CST | `[2027-03-01 00:00:00 CST,2027-03-02 00:00:00 CST)` | Exactly 86,400 elapsed seconds |

These are test fixtures for the configurable calendar engine, not a mandate that every community use America/Chicago. At a closing instant the action is late; cure expiry is processed before any same-instant injection, payout, CR effect or recovery.

## 5. Termination algorithm (A14/A31)

Termination has exactly two triggers: (1) a shortfall still uncured when its emergency window ends; (2) fewer than three valid subgroups at Stage 1 close, which terminates immediately with no emergency window. There is no manual collapse. Under settled E-3, A15 repeats the three-valid-subgroup check after pay-then-defect; failure records structural termination. Following E-1, an open claim halt retains its full 72 hours and settlement waits for that window to resolve. *(GP-12, GP-21; OD termination; E-3 settled.)*

A14 invokes this algorithm immediately for trigger (2). A31 has no discretionary trigger and invokes it only for trigger (1) when the applicable deadline is at/before `block.timestamp`. Under settled E-1, if a premium deadline expires while a claim halt remains open, settlement waits for the claim window to resolve; the claim retains its full 72 hours. *(GP-06, GP-21; E-1/E-3 settled.)*

1. Set TERMINATED/NONE; record reason/shortfall; stop periods and business actions. Completed payouts are historical outflows, never clawed back. Defectors already received all original own funds and have no balance. *(GP-10, GP-21; OD termination.)*
2. For each underfunded claim escrow, preserve only finalized claim liability. Let `A_i>0` be each frozen provisional award, `E` the unpaid claim asset base (attributable U plus unpaid L), and `F_i` existing unpaid L attributable to finalized eligible base and savings cures. Cap `F_i` at `A_i`; return excess L to U. There are no abstainer or potential-entitlement weights. If `sum(F_i)==0`, no finalized claim entitlement exists: reserve zero, do not divide by zero, and retain all remaining claim-escrow balance unattributed in U with no refund or award; the no-claim surplus rule applies only to a genuinely non-claim escrow. Otherwise reserve `R=min(E,sum(A_i))` proportionally to finalized weights `F_i`: repeatedly propose `floor(remainingR*F_i/remainingF)` over uncapped claims, cap at `A_i`, subtract capped amounts, remove capped claims and repeat; assign integer residue one unit at a time to lowest still-uncapped claim IDs with `F_i>0`; a zero-weight claim receives no residue. Move `target_i-F_i` from U to L. Any remaining contribution in an underfunded claim escrow is never refunded around the claimant. *(GP-01, GP-21; OD finalized entitlement.)*
3. Only surplus above all claim reserves and provisional award caps returns pro rata by recorded eligible base contribution, floor division with residue to lowest member IDs. Injections are not member weights. Unused injection first offsets obligations and creates no secretary debt; injection-only residual with no member weights remains unattributed surplus in U, never a secretary receivable or rescue path. *(GP-07, GP-09, GP-10; OD surplus.)*
4. A premium escrow with no claim returns remaining balance pro rata by base contribution, floor division with residue to the appropriate active escrow/terminal remainder exception. The returned amount leaves reusable escrow and becomes a source-period refund liability. Outside fracture it is due for wallet payment; during fracture it retains C(k+3) age. Savings return only after legitimate exit/final debits. Paid-invalid base returns are immediate wallet payments at classification, not held credits. *(GP-07, GP-10; OWNER:2026-12-08-REFUNDS.)*
5. Resulting refunds are AVAILABLE, paid oldest refund ID first via A19/X03. Reserved claims remain payable via A20/X04 in TERMINATED. No new coverage, premium, claim, role, CR or recovery action is accepted. *(GP-10, GP-21; OD terminal actions.)*
6. Stranded `X` remains untouched and unusable after termination. Recheck `B=U+S+Q+L+X` and `F=O+B`; A31 itself leaves B/F/O unchanged. *(GP-11; OD conservation.)*

Example: underfunded E=1,508; two claims have finalized weights 900 and 600 and provisional awards 800 each. Raw reserves `floor(1508*900/1500)=904` capped 800 and `floor(1508*600/1500)=603`; residue 105 goes to the lowest still-uncapped claim, giving 800 and 708, total 1,508. A20 pays those finalized termination entitlements, not the unfunded 92. There is no abstainer branch.

## 6. Outbound movements and external calls

An ordinary contract cannot originate a signed transaction. X calls occur inside an A transaction.

| ID | Initiator/executor | Target/recipient | Asset/source/exact amount | Condition/priority | Failure/obligation |
|---|---|---|---|---|---|
| X01 | AP01 wallet signer | token `approve(TandaPay,amount)` | no asset movement; exact payment/injection | separate prior transaction | rejection leaves allowance; later A failure does not undo |
| X02 | A06 member; browser payment assistance uses member’s own device | token `transferFrom(member,TandaPay,externalRemainder)` | wallet → immutable target escrow/savings/refund split | after guards/quote; credit first | false/revert/short delta reverts all A06; retry after funds/allowance fix |
| X03 | A19 beneficiary | token `transfer(beneficiary,total)` | selected AVAILABLE refund liabilities; oldest ID first | consumed before call; lock | whole withdrawal reverts; credits remain AVAILABLE |
| X04 | A20/A15/A16 any caller | token `transfer(claimant,award)` | reserved LastMonth liability; exact frozen award or termination entitlement | full CR in active cycle; ascending claimant; all-or-nothing | any failure reverts every debit/payment/event; award unpaid |
| X05 | A13 defector | token `transfer(defector,total)` | all original defector-owned escrow+savings+refund funds | immediate full push before any A15 allocation; no savings debit/cascade in A13 | whole A13 reverts; no defect/refund/fracture survives |
| X06 | A14/A15/A31 | internal ledger | savings → named escrow | exactly two checks; claim first; ACC-05/ACC-06 | no external failure; invariant failure reverts parent |
| X07 | A16 secretary | token `transferFrom(secretary,TandaPay,amount)` | wallet → named shortfall escrow | exact residual; PF/CH only; claim first | false/revert/short delta reverts cures; deadline unchanged |
| X08 | native/fallback | TandaPay receive/fallback | native | always reject `BAD_TOKEN` | revert; forced native outside liability, no sweep |
| X09 | wrong token | asset guard | native/nonconfigured token | always reject `BAD_TOKEN` | revert before state change; no conversion/rescue |

Direct configured-token transfers outside A06/A16 are stranded in `X`: B and F increase and X increases, but no premium, coverage, refund or claim right arises and no rescue exists. Forced native is outside B/conservation. *(GP-11; OD stray tokens.)*

## 7. Security and invariants

Every transition preserves: I-01 `B=U+S+Q+L+X`; I-02 `F=O+B`; I-03 no negative balance; I-04 exact CR before active coverage/payout; I-05 subgroup-only coverage with 4–7 paid and at least three valid subgroups; I-06 one premium/member/period; I-07 one finalize/defect outcome/member/funding period; I-08 one withdrawal/refund; I-09 one payout/award; I-10 irrevocable defection/termination; I-11 CR lock in fracture; I-12 role authorization and receiving-leader approval; I-13 half-open windows/chronological catch-up; I-14 queue age independent of recovery reset; I-15 finalized claimant entitlement survives termination; I-16 no member charge beyond premium and owned savings debits at the two checks; I-17 no double-counted refund/reserve; I-18 exact-delta external calls and reentrancy guard; I-19 X is never usable; I-20 all covered nondefectors finalize at A15 without authorization preconditions. *(GP-01, GP-05–GP-12, GP-16, GP-21; OD invariants.)*

Threat notes: collusive defection is allocated only at A15 and may terminate. Secretary absence never extends deadlines; succession never resets them. Advocate censorship affects admission only; no secretary override of receiving-leader approval. Chain timestamp controls without reopening closed windows. EIP-712/nonces bind replay/front-running. Autopay failure is nonpayment. Explicit defect remains available only in Stage 3. Premium rounding cannot create a shortfall. Halt DoS is time-bounded. Evidence privacy remains off-chain. Stray tokens remain stranded forever.

## 8. Shared UI runtime

Each active A part 13 maps to `F-Axx` in `[UI]`; F-A07, F-A09 and F-A22 are retired. Screens: S00 connect/select, S01 dashboard, S02 initialization, S03 members, S04 subgroups, S05 premium/browser reminder setting, S06 joining pledge, S07 claims, S08 filing, S09 secretary review, S10 Stage 3, S11 savings/shortfalls, S12 injection, S13 refunds, S14 exits, S15 CR, S16 roles/keys, S17 time, S18 termination, S19 receipts, S20 notifications.

Before signing UI MUST verify chain/community/token, refresh R01–R10 at one block, simulate lazy sync, validate role/state/window/nonce/amount, and preview wallet debit, escrow/savings/refund/claim credits, coverage gain/loss, subgroup effects, local/UTC deadlines, separate approval, and irreversible effects. Approval and TandaPay transactions are separately recoverable.

Every flow implements DRAFT → QUOTE_VALID → AWAITING_SIGNATURE → SIGNED → SUBMITTED → PENDING_CONFIRMATION → CONFIRMED → POSTCONDITION_CHECK → SUCCESS, with signature rejection, dropped/replaced, revert, disconnect, stale quote, indexer lag, restart and other-device branches. Resume by reads plus nonce/hash/event matching; never blindly resubmit. Notifications are convenience and acknowledgment is never protocol-required.

App/charter norms, not contract guards, include the 36-day incident-to-whitelisting limit, honoring timely graceful-exit requests, secretary consultation with other leaders on a self-whitelisted claim, successor eligibility guidance, and the recommendation for more than two successors in large communities. Autopay is an app setting only; the browser may remind the member and prefill A06, but only the member’s injected-wallet signature submits payment. No transaction is pre-signed and no third party executes it. *(GP-15–GP-20; OD app/contract split.)*
### 8.1 Release architecture, hosting, evidence, and claims meaning

- **Web only.** The client is a desktop-first static SPA, usable at tablet width, English-only, with no native mobile app. It reads the contract directly over RPC; an optional indexer is only a cache and RPC remains authoritative. Any community may host the static build itself, including on IPFS or GitHub Pages. Centralized hosting is optional, not required.
- **Wallet.** Use the standard EIP-1193 injected browser provider. WalletConnect is optional; embedded/custodial wallets are excluded. On every load verify chain ID, community contract address and token address, and warn on a wrong network.
- **Chain and token.** Build against a local EVM first and a public testnet second. The approved new-build payment profile is DAI with 18 decimals. Base remains the selected network family; Ethereum mainnet, bridging and any public token address are not authorized by this profile. Base and Polygon remain supported deployment examples, not mandatory chain choices; the community chooses and documents its own chain/token.
- **Reminders.** Optional browser notifications and `.ics` calendar exports cover premium, finalize, emergency and reorg deadlines. No push service is required. A browser reminder/prefill never submits a premium; no member signature means nonpayment.
- **Time and gas.** Any member or caller may execute A30 and pay that community's gas. The app shows “Process due transitions” when stored state is behind. There is no gas sponsorship or operated keeper service.
- **Evidence.** The default adapter is a client-side encrypted local export plus a community-published URL. Storage is pluggable and selected by each deploying community; TandaPay operates no evidence service. Claimant and secretary see unredacted material; subgroup leaders see the charter-permitted subset; all covered members see the redacted claim. Every published version is hash-committed. Deletion removes access, never committed history. See [EVIDENCE-STORAGE.md](EVIDENCE-STORAGE.md).
- **Meaning of a paid claim.** It is the community's financially backed attestation that a creator grievance is real, not indemnity or compensation for loss. The modest CR measures commitment, not damages. The charter's post-claim support—amplification, appeals, documentation and coordinated public pressure—is the real value. User-facing text must not describe the protocol as insurance or promise compensation. See [YOUTUBE-CHARTER-TEMPLATE.md](YOUTUBE-CHARTER-TEMPLATE.md), [PLEDGE.md](PLEDGE.md), and [CLAIM-PROCEDURE.md](CLAIM-PROCEDURE.md).
- **Release boundary.** This is a public open-source repository for communities to deploy and run themselves. There is no operated pilot, no recruited or operated community, and no legal review for this release. Each deploying community is responsible for its own compliance. The software is consensus infrastructure, not an operated service.



## 9. Interaction contracts A01–A32

A07, A09 and A22 are retired in §2.1 and are not renumbered. The 29 remaining interactions each have exactly fourteen numbered parts. Shared rules are incorporated with explicit dependencies. No A33 is added; secretary succession is structural inside A13/A14/A17/A18.

### A01 bounded bootstrap

1. **Identity, purpose, authority.** A01 creates the sole community through authenticated bounded bootstrap. Authority: LOG:D-14; GP-12, GP-20, GP-22.
2. **Actors and targets.** Deployer signs commitment; anyone may relay pages and activate. Target: newly deployed TandaPay. No asset movement.
3. **Signatures.** `beginBootstrap(InitializeConfig cfg,bytes32 expectedDigest)`, `applyBootstrapPages(bytes32 digest,BootstrapPage[] pages)`, `activateBootstrap(bytes32 digest)`. `initialize(InitializeConfig)` remains in the ABI only to revert `UseBoundedBootstrap`.
4. **Lifecycle/window/membership.** BootstrapPhase NONE → LOADING → READY → ACTIVATED. Complete founding snapshot: 12–70 founders, 3–17 subgroups, 4–7 founders per subgroup, at least two ordered successors, complete calendar and timezone rule. Activation must occur inside the committed first-month window.
5. **Ordered preconditions/authorization.** Commitment: caller is deployer, phase NONE, BaseState UNINITIALIZED, immutable identity matches, full config valid. Pages: digest matches, section/index/length/hash/order match precommitment. Activation: all counts complete and window open.
6. **Transition steps.** Commitment validates and stores page hashes. Pages append calendar, subgroups, founders and successors in fixed order. Activation sets counters, roles, CR, premium formulas, initial periods and ACTIVATED exactly once. No committed boundary or configuration can be replaced.
7. **Debits/credits/transfers.** None. All balances and queues start zero.
8. **Postconditions.** Live BaseState INITIALIZED, bootstrap phase ACTIVATED, complete founding state, no initial coverage, ordinary mutators enabled only after activation.
9. **Events.** `BootstrapCommitted`, `BootstrapPageApplied`, `BootstrapActivated`, then one `CommunityInitialized` at activation.
10. **Errors/revert/credit.** `UseBoundedBootstrap`, `BootstrapAlreadyStarted`, `WrongBootstrapDigest`, `BootstrapPageOrder`, `BootstrapPageHash`, `BadBootstrap`, `BootstrapNotReady`, `BootstrapIncomplete`, `BootstrapWindow`, `CommunityFull`, `InvalidSubgroupSize`.
11. **Repeat/conflict/replay.** A second commitment or replacement configuration reverts. Verified page replay is a no-op. Activation replay reverts.
12. **Atomicity/retry.** Each transaction is atomic. Interrupted setup resumes from `bootstrapStatus().nextPage` using the exact persisted configuration.
13. **UI flow/reads/events/notifications.** F-A01/S02 shows page progress and each transaction hash; reads `bootstrapStatus`, page hashes and configuration digest.
14. **Examples/boundaries.** 70 founders in 14 subgroups of five succeed. 71 founders revert `CommunityFull` at commitment. Four founders per page and up to four pages per transaction keep each setup transaction below the Base cap.

### A02 createSubgroup

1. **Identity, purpose, authority.** A02 / createSubgroup creates an empty subgroup shell for a future premium period. Authority: GP-04, GP-13; OD regrouping; C-20.
2. **Actors and targets.** UI actor/signer/caller: secretary or authorized app actor under the charter. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `createSubgroup(uint256 leaderMemberId,bytes32 metadataHash,uint256 effectivePeriodId,uint256 nonce)`. Leader must be an existing active member; metadata hash nonzero; effective period is future.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, only where the base matrix permits. During fracture A02 is allowed for existing-member regrouping, never new admission. The shell has no coverage and takes effect next premium period.
5. **Ordered preconditions/authorization.** Lazy sync; authorized actor; active/no overlay; future effective period; leader active; subgroup capacity/id rules; nonce current. In fracture, no INVITED candidate may be attached.
6. **Transition steps.** Create empty shell with leader/metadata and `effectivePeriodId`; increment subgroup version; consume nonce. Do not change current rosters, paid counts, coverage, savings or shortfalls. Later A04/A05 assignments also take effect in a future premium period.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** Shell exists for future regrouping; it does not count as valid until 4–7 members pay at a future close. Fracture state and recovery count are unchanged.
9. **Events.** E-A02 `SubgroupCreated(...,effectivePeriodId)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `INVALID_SUBGROUP_SIZE`, `BAD_AMOUNT`, `STALE_NONCE`, `WINDOW_CLOSED`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; duplicate active shell/id reverts `BAD_AMOUNT`; no current-period coverage is created.
12. **Atomicity/retry.** Shell/id/nonce commit atomically. Failure changes nothing. Retry after R05 refresh.
13. **UI flow/reads/events/notifications.** F-A02/S04: future effective period, empty-shell status and fracture regrouping explanation; reads R02/R03/R05/R09. Actor signs; E-A02 notifies leaders/Advocate.
14. **Examples/boundaries.** During fracture an existing member may create a shell for next period and then request leader-approved regrouping. Attaching a brand-new invite during fracture reverts `STATE_FORBIDDEN`. The empty shell does not count toward the three-valid-subgroup minimum.

### A03 invite/admit

1. **Identity, purpose, authority.** A03 / invite/admit reserves an invited candidate for leader approval and member acceptance. Authority: GP-13, GP-16; OD admission; C-20.
2. **Actors and targets.** UI actor/signer/caller: Advocate. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `inviteMember(address candidate,uint256 proposedSubgroupId,bytes32 charterConsentHash,uint256 nonce,uint256 expiry)`. Candidate nonzero/unique; subgroup exists; consent hash nonzero; nonce Advocate; expiry inclusive.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT, overlay NONE; FRACTURED and TERMINATED forbid new members. Candidate is INVITED, not covered. Destination projected roster may not exceed seven.
5. **Ordered preconditions/authorization.** Lazy sync; Advocate; active/no overlay; not fractured; candidate not zero/existing/live-invited; destination exists/capacity≤7; hashes/nonce/expiry valid.
6. **Transition steps.** Reserve member ID; store INVITED candidate, proposed subgroup, consent hash and expiry. Do not add active roster, savings, validN or coverage. A04/A05 consume invite; A08 records joining pledge after admission.
7. **Debits/credits/transfers.** None; `B/U/S/Q/L/X` unchanged. No external call.
8. **Postconditions.** Candidate may seek A04 then A05. Invitation creates no savings obligation or coverage. Expiry/rejection leaves no active membership.
9. **Events.** E-A03 `MemberInvited(...)` without a joining-pledge field.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `BAD_ADDRESS`, `BAD_AMOUNT`, `INVALID_SUBGROUP_SIZE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; new nonce for same live candidate reverts `BAD_ADDRESS`; expired invite needs new nonce; A05 permanently consumes it.
12. **Atomicity/retry.** Reservation atomic. Failure changes nothing. Retry after R03/R05 refresh.
13. **UI flow/reads/events/notifications.** F-A03/S03: candidate, subgroup, consent hash, expiry and “not a member until A04/A05”; reads R01/R03/R05/R09. Advocate signs; E-A03 notifies candidate.
14. **Examples/boundaries.** Invite reserves member 13 INVITED with zero savings. Invitation during fracture reverts `STATE_FORBIDDEN`. Accepting after expiry reverts `EXPIRED_AUTHORIZATION`.

### A04 leader approve assignment

1. **Identity, purpose, authority.** A04 / leader approve assignment records receiving-leader approval for a future premium period. Authority: GP-13, GP-16; OD regrouping; C-20.
2. **Actors and targets.** UI actor/signer: receiving subgroup leader; caller may be leader or relayer with attached leader authorization. Target: TandaPay. No asset movement.
3. **Proposed signature.** `approveAssignment(uint256 assignmentId,uint256 memberId,uint256 toSubgroupId,bool accepted,uint256 effectivePeriodId,uint256 nonce,uint256 deadline,bytes calldata leaderSignature)`. Direct call has empty signature/caller=leader; delegated call binds all fields. `effectivePeriodId` is future.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT, or FRACTURED for existing-member regrouping only; overlay NONE. Candidate INVITED, eligible unpaid-invalid return or PAID_INVALID regrouping. Destination≤7 with feasible 4–7 close. Stage 2 regrouping is existing-member only.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; validate leader/signature/domain/nonce/deadline; assignment pending/bound; candidate eligible; no new admission while fractured; current destination leader; future effective period; capacity/size checks; no prior response.
6. **Transition steps.** On approval store leader approval/hash/deadline/effective period and LEADER_APPROVED; do not move current roster. On rejection close LEADER_REJECTED. Consume leader nonce once. No payment/coverage/savings change.
7. **Debits/credits/transfers.** None; all buckets unchanged. No external call.
8. **Postconditions.** Approval enables A05 only and never overrides receiving-leader authority. Regrouping/admission takes effect only in `effectivePeriodId`.
9. **Events.** E-A04 `AssignmentApprovedByLeader(...,effectivePeriodId)` or leader rejection.
10. **Errors/revert/credit.** `WRONG_ROLE`, `LEADER_APPROVAL_REQUIRED`, `INVALID_SIGNATURE`, `BAD_DOMAIN`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `STATE_FORBIDDEN`, `INVALID_SUBGROUP_SIZE`, `NOT_MEMBER`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; contradictory response reverts; A05 may race and first successful response wins; A29 leaves pending assignment for new leader but revokes old authority.
12. **Atomicity/retry.** Approval/rejection/effective period/nonce atomic. Failure changes nothing. Retry with current leader/nonce.
13. **UI flow/reads/events/notifications.** F-A04/S04: assignment, future effective period, counts and candidate status; reads R03/R05/R09. Leader signs; E-A04 notifies candidate.
14. **Examples/boundaries.** Leader approves member 13 for next period; roster unchanged and A05 enabled. Secretary cannot override. Approval into seven-member subgroup reverts. Fracture allows existing paid-invalid regrouping but forbids a brand-new candidate.

### A05 member accept/reject

1. **Identity, purpose, authority.** A05 / member accept/reject completes or declines a leader-approved future-period assignment. Authority: GP-05, GP-13; OD admission/regrouping; C-20.
2. **Actors and targets.** UI actor/signer/caller: invited or assigned member. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `respondToAssignment(uint256 assignmentId,bool accepted,uint256 nonce)`. Nonce belongs to member/candidate; no amount.
4. **Lifecycle/window/membership.** Same base/overlay rules as A04; pending LEADER_APPROVED only. In fracture only existing-member regrouping. Acceptance is effective in the assignment’s future premium period and grants no current coverage.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller=assigned member; nonce current; assignment pending/unexpired; future effective period; destination capacity valid; no new admission while fractured; no duplicate membership.
6. **Transition steps.** Accept: close ACCEPTED, set ACTIVE/ASSIGNED or REGROUPED effective in the recorded future period, and schedule roster move; do not alter current-period coverage. Reject: close MEMBER_REJECTED and leave member unassigned/regroup-needed or INVITED expired. Consume nonce. No savings/refund change.
7. **Debits/credits/transfers.** None; `B/U/S/Q/L/X` unchanged. No external call.
8. **Postconditions.** Accepted member is eligible for the future period’s A06 quote; coverage still requires exact payment, A14 subgroup validity and full CR funding. Rejection creates no refund/automatic quit.
9. **Events.** E-A05 `AssignmentAccepted(...effectivePeriodId)` or `AssignmentRejected(...)`; status event where applicable.
10. **Errors/revert/credit.** `WRONG_ROLE`, `NOT_MEMBER`, `LEADER_APPROVAL_REQUIRED`, `STATE_FORBIDDEN`, `INVALID_SUBGROUP_SIZE`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`, `BAD_AMOUNT`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; contradictory response reverts; A29 does not erase valid approval; no cancellation after acceptance.
12. **Atomicity/retry.** Response/status/scheduled move/nonce atomic. Failure leaves assignment pending. Retry after reads.
13. **UI flow/reads/events/notifications.** F-A05/S04: leader approval, future effective period, premium quote and no current coverage; reads R03/R05/R09. Member signs; E-A05 notifies member/leader/Advocate.
14. **Examples/boundaries.** Member accepts subgroup 2 effective next period; no savings move and no current coverage change. Fracture accepts existing paid-invalid regrouping but rejects a new invite. Missing A04 reverts `LEADER_APPROVAL_REQUIRED`.

### A06 payPremium

1. **Identity, purpose, authority.** A06 / payPremium pays the exact required gross using automatic available-refund credit plus an exact external pull. Authority: GP-07, GP-15; OWNER:2026-12-07-GAS-BOUNDED.
2. **Actors and targets.** UI actor/signer/caller: member. Browser reminder/prefill assistance only prefills A06 and reminds the member; the member personally reviews, signs and sends it. It never executes automatically. There is no mandate or third-party executor. Target: TandaPay. Asset sender: member wallet. AP01 approval required for external remainder.
3. **Signature.** `payPremium(uint256 periodId,uint256 maxAmount,uint256 nonce,bool appSentAutopay)`. `requiredGross=base+max(0,savingsTarget-effectiveSavings)` (explicit initialization/savings-only exceptions apply). Revert if `requiredGross>maxAmount`. `credit=min(availableRefund,requiredGross)` and `externalPull=requiredGross-credit`. Zero external pull needs no approval but still needs the member transaction/native gas. The old refund-ID/underpay/excess ABI is retired.
4. **Lifecycle/window/membership.** Stage 1 for periodId, DEFAULT/FRACTURED or first/second INITIALIZED payment; overlay NONE. Member accepted/assigned or eligible unpaid-invalid return; not already paid. Coverage is provisional until A14 validates a 4–7 paid subgroup and the escrow’s full CR is funded. First initialization payment is savings-only/no coverage.
5. **Ordered preconditions/authorization.** Safe inline catch-up or `CatchUpRequired`; fixed token; active/no overlay; eligible member; Stage 1 open; not paid; member caller; window-open base snapshot; `requiredGross<=maxAmount`; available credit; external allowance/balance; nonce; exact token deltas.
6. **Transition steps.** Consume available credit automatically in deterministic record order. Pull only `externalPull`. First initialization posts `firstInitPayment` to savings. Ordinary payment posts the immutable window-open base to the period escrow and the exact savings top-up to savings; increment paid count/base sum once. No underpayment or excess is retained.
7. **Debits/credits/transfers.** External pull increases B/F; credit reduces AVAILABLE liability without external flow; required gross splits exactly between U and S. No outbound transfer.
8. **Postconditions.** Exact payment is recorded once; savings is topped up; coverage remains provisional until A14. A subtarget savings balance is normal and is not delinquency/fracture/emergency/termination.
9. **Events.** `PremiumPaid` reports base, replenishment, external pull and wallet credit; `SavingsCredited`, refund-status and optional `Stage1WindowOpened` events explain state. No under/excess event is emitted.
10. **Errors/revert/credit.** `MaxAmountExceeded`, token/balance/allowance/short-delta, wrong window/state/member or already-paid reverts atomically with no nonce/payment/credit consumption.
11. **Repeat/conflict/replay.** One paid record/member/period. Exact replay returns receipt; different repeat reverts `ALREADY_PAID`. A19 does not restore eligibility after close.
12. **Atomicity/retry.** Pull, delta check, credits, escrow/savings writes and events commit together. Failure rolls back all; AP01 remains. Retry after quote/funds refresh and reconcile E-A06.
13. **UI flow/reads/events/notifications.** Show base, savings top-up, required gross/maxAmount guard, automatic credit, external pull and separate native gas. Approval/balance checks use external pull. Member signs; zero-pull still signs and pays native gas.
14. **Examples/boundaries.** CR 1,001 over 4 eligible members fixes base 251 at window open. Required gross 251 with AVAILABLE credit 251 has zero external pull. `maxAmount=250` reverts before nonce consumption. No signature is nonpayment.

### A08 recordJoiningPledge

1. **Identity, purpose, authority.** A08 / recordJoiningPledge is the chosen canonical standalone joining pledge. Authority: GP-01; OD silence/pledge; C-03. It is not an auto-finalization authorization, mandate, expiry or revocation.
2. **Actors and targets.** UI actor/signer/caller: admitted member. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `recordJoiningPledge(uint256 admissionId,bytes32 pledgeHash,uint256 nonce)`. `admissionId` identifies A03–A05 admission; `pledgeHash` commits the signed charter pledge; nonce belongs to member.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, at admission or before first covered period. The pledge survives uninstalling the app and has no expiry.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; caller=member; valid admission; pledge hash nonzero; nonce current; no conflicting pledge hash.
6. **Transition steps.** Store immutable `joiningPledgeHash` and admission ID; consume nonce. Do not store authorization epoch, deadline, revocation, whitelist snapshot or per-period consent. A15 never checks this record as a precondition.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** Member is bound by the pledge. At A15, every covered nondefector finalizes by silence whether or not the app is online and regardless of any missing app action. There is no ABSTAINED outcome.
9. **Events.** E-A08 `JoiningPledgeRecorded(memberId,pledgeHash,admissionId)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`. Missing A08 never blocks A15 finalization.
11. **Repeat/conflict/replay.** Exact replay returns receipt; a different hash for the same admission reverts `BAD_AMOUNT`; no revocation or re-authorization path exists.
12. **Atomicity/retry.** Pledge hash/nonce commit atomically. Failure changes nothing. Retry after R03 refresh.
13. **UI flow/reads/events/notifications.** F-A08/S06: explain irrevocable pledge, silence-finalizes rule and Stage 3 defect right; reads R03/R06. Member signs at admission; E-A08 confirms.
14. **Examples/boundaries.** Member joins, records pledge, then uninstalls the app. At the next covered claim’s Stage 3 close, A15 finalizes the member automatically. No expiry, revocation, epoch or abstention can prevent it; only A13 defection in Stage 3 withdraws from the pledge.

### A10 fileClaimCommitment and amendClaim

1. **Identity, purpose, authority.** A10 files the immutable original claim; amendments are private app-only versions. Authority: GP-16; OWNER:2026-12-07-GAS-BOUNDED.
2. **Actors and targets.** Eligible claimant files; only the original filer creates private amendments. No asset movement.
3. **Signature.** `fileClaimCommitment(FileClaimInput q)` where `q=(incidentPeriodId,incidentAt,coClaimants,evidenceHash,evidenceVersion,filingHash,nonce)`. There is no `amendClaim` contract function.
4. **Lifecycle/window/membership.** Filing occurs in Stage 2. Stage 2A targets the present funding period; after day 15 targets the next. Every claimant must be admitted by incident time and covered in the target at whitelist (also at filing for present-period targets). One active claim per claimant/target period remains.
5. **Ordered preconditions/authorization.** Safe catch-up; active/no overlay; valid original commitments; incident in its declared period and not future; admission/coverage; unique claimant IDs; no active duplicate; nonce.
6. **Transition steps.** Allocate claim ID and store immutable original filer/time, incident period/time, claimant set, target period and commitments. At each day-15 freeze, still-FILED claims move to the next eligible period using the per-period filed index; no lifetime scan and no one-roll cutoff. Private amendments are separate encrypted local records with signed/linked version history and do not write chain state.
7. **Debits/credits/transfers.** None.
8. **Postconditions.** Claim is FILED. The app warns on the 36-day charter norm; the contract does not reject solely for age. Original and every available private version remain retrievable under existing permissions.
9. **Events.** `ClaimFiled`, `ClaimFundingPeriodAssigned`. No amendment event exists.
10. **Errors/revert/credit.** `ClaimNotEligible`, `InvalidIncidentTime`, `NotAdmittedAtIncident`, `WindowClosed`, `BadAmount`, `StaleNonce`.
11. **Repeat/conflict/replay.** Duplicate active claim or stale nonce reverts. The chain cannot detect a substituted private draft; the app must invalidate stale reviewed tuples.
12. **Atomicity/retry.** Filing and nonce commit atomically. Private save/export/import is local and creates no chain transaction.
13. **UI flow/reads/events/notifications.** Encrypt original/amendments/manifests separately; export/import encrypted packets; retain original-filer authority; document local-only handoff limits.
14. **Examples/boundaries.** A March 31 incident may whitelist in a later eligible Stage 2A within the 36-day app norm. Missing May Stage 2A does not expire the claim; it may target June. A secretary on another device cannot read another device's localStorage without an authorized packet handoff.

### A11 whitelistClaim

1. **Identity, purpose, authority.** A11 freezes the exact privately reviewed final bundle. Authority: GP-16, GP-17; OWNER:2026-12-07-GAS-BOUNDED.
2. **Actors and targets.** Secretary only. No asset movement.
3. **Signature.** `whitelistClaim(uint256 claimId,uint32 evidenceVersion,bytes32 reviewedBundleHash,bytes32 reviewHash,bytes32 writeupHash,bytes32 leaderReviewHash,uint256 nonce,uint64 deadline)`.
4. **Lifecycle/window/membership.** Stage 2A of the current target funding period; claim FILED; all claimants covered. `deadline` is an authorization expiry checked against chain time, not a new whitelist window.
5. **Ordered preconditions/authorization.** Safe catch-up; secretary; active/no overlay; current target; Stage 2A; covered claimants; nonzero reviewed/review hashes; unexpired deadline; three-unique-claimant cap before nonce/writes; nonce.
6. **Transition steps.** Merge claimant IDs into the sorted per-period unique set; reject a fourth with `ClaimantLimit`. Set WHITELISTED and freeze version/bundle/review hashes and time. Original claim identity remains unchanged. Awards wait until T-S2B.
7. **Debits/credits/transfers.** None.
8. **Postconditions.** Exact reviewed bundle is immutable. The chain does not know the latest private draft; app review/salt and authorized packet handoff provide that boundary.
9. **Events.** `ClaimVersionFrozen`, `ClaimWhitelisted` with reviewed bundle commitment.
10. **Errors/revert/credit.** `Unauthorized`, `WindowClosed`, `ClaimNotEligible`, `ClaimantLimit`, `ExpiredAuthorization`, `BadAmount`, `StaleNonce`.
11. **Repeat/conflict/replay.** Second whitelist or stale nonce reverts. No cancellation or canonical amendment afterward.
12. **Atomicity/retry.** Cap check, status, frozen tuple and nonce commit atomically; failure leaves FILED and nonce unchanged.
13. **UI flow/reads/events/notifications.** Require explicit version review and private random salt; invalidate stale previews; verify downloaded bytes/manifests against the frozen bundle, never editable local hashes.
14. **Examples/boundaries.** Private versions 1→2→3 may be reviewed; only the exact final bundle commitment whitelists. A fourth unique claimant reverts before secretary nonce consumption. Duplicate/co-claimant appearances count once.

### A12 finalizeClaim

1. **Identity, purpose, authority.** A12 / finalizeClaim explicitly releases a member’s eligible contribution to all frozen claims. Authority: GP-01; OD finalization; C-03.
2. **Actors and targets.** UI actor/signer/caller: eligible member. Target: TandaPay. Asset sender: none; zero value; no approval. No executor or A08 signature path.
3. **Proposed signature.** `finalizeClaim(uint256 fundingPeriodId,uint256[] calldata claimIds,uint256 nonce)`. `claimIds` is a nonempty subset of the frozen whitelist set; canonical call lists all. No amount input; reserved amount is derived.
4. **Lifecycle/window/membership.** Stage 3 for funding period, DEFAULT/FRACTURED, overlay NONE. Member covered for funding period, not defected, no prior outcome. A12 is optional because A15 will finalize silence anyway.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; Stage 3 open; caller=member; incident coverage valid; every claim ID whitelisted/frozen; no prior outcome; nonce current; eligible contribution>0; full funding not required to record consent.
6. **Transition steps.** Mark FINALIZED_EXPLICIT once for member/period. Move eligible LastMonth base contribution from U to L once, allocating claim weights by frozen set without duplicating contribution. Record each claim response; consume nonce. Do not transfer to claimant.
7. **Debits/credits/transfers.** Debit named LastMonth U; credit L by exact eligible contribution. No external transfer; B/F/O unchanged.
8. **Postconditions.** Member cannot later A13 for the period; A15 will not duplicate. Claim funding may remain short and requires savings/secretary cure. Multiple claims share one contribution.
9. **Events.** E-A12 `ClaimFinalized(...,explicit=true,reservedAmount)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `WINDOW_CLOSED`, `STATE_FORBIDDEN`, `CLAIM_NOT_WHITELISTED`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED`, `STALE_NONCE`, `BAD_AMOUNT`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; another finalize reverts `ALREADY_FINALIZED`; later defect reverts same. A13 success makes A12 revert `ALREADY_DEFECTED`.
12. **Atomicity/retry.** Response/reserve/nonce atomic. Failure leaves contribution in U. Retry while S3 open or let A15 finalize by silence.
13. **UI flow/reads/events/notifications.** F-A12/S10: claim/evidence hash, CR/awards, contribution, irreversible warning and full-funding requirement; reads R02/R03/R04/R06. Member signs; E-A12 disables defect for that member.
14. **Examples/boundaries.** Member with 100 contribution finalizes two claims: U−100,L+100 total, not L+200. A13 afterward reverts `ALREADY_FINALIZED`. No action through Stage 3 close has the same finalization result through A15.

### A13 defect

1. **Identity, purpose, authority.** A13 / defect irrevocably exits, immediately returns all original own funds and records the window’s contention tally. Authority: GP-02, GP-08, GP-10, GP-20; OD defection; C-05/C-08/C-19.
2. **Actors and targets.** UI actor/signer/caller: covered or affected paid-invalid member. Target: TandaPay. Asset sender: contract to defector’s registered key via X05. Zero native value; no approval.
3. **Proposed signature.** `defect(uint256 fundingPeriodId,uint256[] calldata claimIds,uint256 nonce)`. Claim IDs identify the frozen set; nonce belongs to member. No amount input; total is derived from original own funds.
4. **Lifecycle/window/membership.** Stage 3 only, DEFAULT/FRACTURED, overlay NONE. A nonempty frozen whitelisted claim set must exist for the funding period. Member covered for funding period or affected paid-invalid member with old-subgroup liability; no prior finalize/defect outcome. There is no 24-hour pay-then-defect deadline.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; Stage 3 open; caller=member; eligible incident relationship; nonempty frozen whitelist set and every supplied claim ID whitelisted/frozen; no prior outcome; nonce current; derive all original own escrow/savings/refund funds; reserve nonce; X05 exact-delta.
6. **Transition steps.** Snapshot original own funds and old subgroup. Mark DEFECTOR permanently and remove from future eligibility. Push the full original amount immediately. Tally claim/next-escrow shortfalls for A15 without debiting savings, without allocating to anyone, and without creating paid-invalid status. Count member once across all claims. If defector is secretary, install top-ranked successor in the same transaction regardless of overlay.
7. **Debits/credits/transfers.** X05 debits defector-owned U/S/Q and B, credits recipient and O by the full original total. No other member’s balance changes; no savings cure occurs.
8. **Postconditions.** Defector has no remaining funds or membership and cannot act again. Every defector in the window receives full original own funds regardless of order. Pending shortfalls are settled only at A15. Fracture is evaluated against the fixed covered denominator, including this defector.
9. **Events.** E-A13 `MemberDefected(...totalPushed...)`; `MemberStatusChanged`; `FractureEntered` when threshold reached; `SecretarySucceeded` if applicable. No shortfall allocation event is emitted by A13.
10. **Errors/revert/credit.** `WRONG_ROLE`, `WINDOW_CLOSED`, `STATE_FORBIDDEN`, `ALREADY_FINALIZED`, `ALREADY_DEFECTED`, `CLAIM_NOT_WHITELISTED`, `STALE_NONCE`, `TRANSFER_FAILED`. Whole transaction reverts; no partial defect/push/tally.
11. **Repeat/conflict/replay.** Exact replay returns receipt; repeat/new nonce reverts `ALREADY_DEFECTED`/`NOT_MEMBER`; A12 success makes A13 revert `ALREADY_FINALIZED`.
12. **Atomicity/retry.** Status, full push, tally, fracture and succession commit atomically. Failure changes nothing. Retry only while S3 open after R03/R04/R08 refresh.
13. **UI flow/reads/events/notifications.** F-A13/S10: full original refund breakdown, irreversible exit, contention/fracture effect and succession if secretary; reads R02/R03/R04/R06/R08/R09. Member signs; E-A13 updates all views.
14. **Examples/boundaries.** Three pay-then-defect members each receive 320 immediately; none is reduced by later defectors. Their shortfalls are allocated once at A15. If the secretary defects, the top-ranked successor becomes secretary in that same A13 transaction.

### A14 closePremiumWindow

1. **Identity, purpose, authority.** A14 / closePremiumWindow classifies Stage 1 coverage and performs shortfall check 1 for next escrow only. Authority: GP-05, GP-07, GP-08, GP-12, GP-21; OD premium close; C-22.
2. **Actors and targets.** Permissionless materializer; UI may display due state. Target: TandaPay. Asset sender: none; no external transfer.
3. **Proposed signature.** `closePremiumWindow(uint256 periodId)` (or equivalent A30 lazy trigger). `periodId` is the period whose Stage 1 closes.
4. **Lifecycle/window/membership.** Due exactly at Stage 1 close in any active base. Runs before ordinary same-instant actions. No user window.
5. **Ordered preconditions/authorization.** Lazy sync through close; trigger due/not already materialized; immutable paid records and roster snapshot available.
6. **Transition steps.** For an ordinary paid premium period, mark each paid subgroup VALID only with 4–7 paid members; mark smaller subgroups invalid and their paid members PAID_INVALID. Initialization savings-only periods remain uncovered, do not become VALID merely by reaching A14, and are excluded from the three-valid-subgroup termination check; ordinary coverage/structure checks begin with the next paid premium period. Mark nonpayers UNPAID_INVALID; outside fracture the first miss has one period of grace and a second consecutive miss records QUIT, while during fracture the first miss records QUIT; reset recovery on unpaid-invalid/quit as TIME-05 requires. Count valid subgroups. If fewer than three, invoke §5 termination immediately with no emergency. Otherwise set provisional coverage for valid subgroup members; compute authoritative next-escrow quote/shortfall; allocate savings once under ACC-05/ACC-06/ACC-07; if residual remains, open 24-hour PREMIUM_FREEZE from Stage 1 close and keep coverage provisional; if savings fully cure the escrow, activate coverage for the fixed eligible snapshot and emit `CoverageActivated`. Do not touch claim escrow. If an unpaid-invalid member’s exit removes the secretary, install top-ranked successor when that exit takes effect.
7. **Debits/credits/transfers.** Internal savings debits S→U only for next escrow; refunds/status reclassifications as applicable. No external call; B/F/O unchanged.
8. **Postconditions.** Subgroup validity and validN are fixed for the immutable ordinary period, but coverage remains provisional until the next escrow’s full CR is funded; if the residual is not cured by the freeze deadline, termination prevents coverage. Structural termination is final if minimum subgroups fail.
9. **Events.** E-A14 `PremiumWindowClosed(...)`; `SubgroupInvalidated`, `MemberStatusChanged`, `ShortfallCreated`, `SavingsDebited`, `CoverageActivated` when funded; E-A31 if terminated; `SecretarySucceeded` if applicable.
10. **Errors/revert/credit.** Invariant/arithmetic failure reverts parent materialization. No business rejection once due; exact repeat is idempotent.
11. **Repeat/conflict/replay.** Idempotent by period/trigger; exact replay returns stored result; no duplicate debits/events.
12. **Atomicity/retry.** Classification, allocation, freeze/termination and succession commit atomically. Retry through A30 after invariant issue resolution.
13. **UI flow/reads/events/notifications.** F-A14/S17/S11: valid subgroups, paid-invalid list, shortfall/freeze or immediate termination; reads R02/R04/R05/R07. E-A14 notifies all affected members.
14. **Examples/boundaries.** Three valid subgroups continue even if one member is unpaid. Two valid subgroups at close terminate immediately; injection cannot prevent it. Next-escrow savings allocation never charges a newly paid-invalid member.

### A15 closeStage3

1. **Identity, purpose, authority.** A15 / closeStage3 finalizes silence, processes the defection tally, performs shortfall check 2 and settles the funding period. Authority: GP-01–GP-03, GP-06, GP-08, GP-10, GP-21; OD Stage 3; C-03/C-05–C-09/C-22.
2. **Actors and targets.** Permissionless materializer. Target: TandaPay. Asset sender: none except atomic A20 payout when fully funded.
3. **Proposed signature.** `closeStage3(uint256 fundingPeriodId)` (or equivalent A30 lazy trigger).
4. **Lifecycle/window/membership.** Due exactly at Stage 3 close in any active base. No user window.
5. **Ordered preconditions/authorization.** Lazy sync through close; trigger due/not materialized; frozen claim set and A13 tallies available; coverage snapshot fixed at incident Stage 1 close.
6. **Transition steps.** Finalize every member covered for the funding period who has not defected, with no A08/authorization precondition. Freeze outcomes. Tally all A13 shortfalls once. Close-time cascade under settled E-3: at this close, if defection leaves a subgroup with fewer than four remaining members who paid the next-period premium and remain assigned, mark only those next-period payers PAID_INVALID, hold their paid next-period premium, create the corresponding paid-invalid shortfalls for allocation at this same check, and exclude them from next-escrow liability. Next-period nonpayers are not cascaded; they retain the status already assigned at the next-period A14 (UNPAID_INVALID or QUIT). Repeat the three-valid-subgroup check under settled E-3. If fewer than three remain, record a pending structural termination. Following settled E-1, this does not shorten an open claim halt: finish the claim’s full 72-hour window and wait for it to resolve before §5 termination settlement; if no claim halt is needed, settle structural termination after the funded claim payout. Otherwise allocate savings once: claim escrow first, then next escrow, each only to members covered for that escrow’s period. Reserve/pay full CR if funded. If claim remains short, start CLAIM_HALT for 259,200 seconds from Stage 3 close. If next escrow remains short, independently start PREMIUM_FREEZE for 86,400 seconds from Stage 3 close. Release normal refunds and paid-invalid holds as applicable; evaluate recovery.
7. **Debits/credits/transfers.** Internal U→L reserves, S→U cures, U/Q refund reclassifications; A20/X04 only if full active CR funded. No PTD transfer/timer.
8. **Postconditions.** Every covered nondefector is finalized; no abstainers/revocations/epochs. All defectors already received full original funds. Claim is prioritized. Timers, if any, share the S3-close origin. E-1 governs premium expiry during an open claim halt.
9. **Events.** E-A15 `Stage3Closed(...claimHaltDeadline,premiumFreezeDeadline...)`; E-A12 automatic finalizations; `SavingsDebited`, `ShortfallCreated/Cured`, refund events, E-A20/E-A31/E-A32 as applicable.
10. **Errors/revert/credit.** Invariant/arithmetic/transfer failure reverts parent materialization; exact repeat is idempotent.
11. **Repeat/conflict/replay.** Idempotent by incident/trigger; no duplicate finalization, allocation, refund or payout.
12. **Atomicity/retry.** Finalization, tally, allocation, settlement, timers and recovery commit atomically. Retry through A30 after issue resolution.
13. **UI flow/reads/events/notifications.** F-A15/S10/S11/S17: finalized nondefectors, defectors, shortfalls, claim-first cures, independent deadlines, refunds and termination; reads R02/R04/R06/R07/R08. E-A15 notifies members/claimant.
14. **Examples/boundaries.** Offline member with no app action still finalizes. Three pay-then-defect members each kept 320 at A13; A15 alone allocates the resulting shortfalls. If both escrows remain short, claim halt is 72h and premium freeze 24h, both from S3 close.

### A16 injectShortfall

1. **Identity, purpose, authority.** A16 / injectShortfall lets the secretary cure an emergency residual as a non-refundable gift. Authority: GP-06, GP-09; OD injection; C-07/C-08.
2. **Actors and targets.** UI actor/signer/caller: current secretary. Target: TandaPay. Asset sender: secretary wallet through configured token. AP01 approval required.
3. **Proposed signature.** `injectShortfall(uint256 shortfallId,uint256 amount,uint256 nonce)`. Amount must equal current residual; nonce belongs to secretary.
4. **Lifecycle/window/membership.** Active PREMIUM_FREEZE or CLAIM_HALT only; before the applicable deadline. There is no PTD cure state. Injection cannot make an invalid subgroup valid or pay a non-whitelisted claim.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active emergency; shortfall exists/open; amount=current residual; nonce current; balance/allowance; deadline not reached. If a claim residual remains open, the named shortfall MUST be in the claim escrow; naming a premium shortfall first reverts `STATE_FORBIDDEN` so claim-first injection is enforced.
6. **Transition steps.** Apply injection to named escrow, claim escrow first when both are open. Mark shortfall cured/recompute residual; when the affected premium escrow becomes fully funded, activate its provisional coverage for the fixed Stage-1 eligible snapshot and emit `CoverageActivated`. Close overlay only when all obligations in that window are cured. Consume nonce. No debt is created.
7. **Debits/credits/transfers.** X07 debits secretary wallet; B/F and named U increase by exact amount. No member savings are debited by A16.
8. **Postconditions.** Residual decreases exactly; deadline unchanged; injection is visible on-chain and non-refundable; consensus/finalization record is unchanged. Coverage activates only when both subgroup validity and full CR funding hold.
9. **Events.** E-A16 `SecretaryInjected(...)`; `ShortfallCured`; `CoverageActivated` when a premium escrow becomes fully funded; overlay-end event when applicable.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `SHORTFALL_OPEN`, `BAD_AMOUNT`, `STALE_NONCE`, `TRANSFER_FAILED`, `HALTED`/`FROZEN` as applicable. Failure leaves residual/deadline unchanged.
11. **Repeat/conflict/replay.** Exact replay returns receipt; over/under injection reverts `BAD_AMOUNT`; after deadline A31 wins.
12. **Atomicity/retry.** Pull, delta check, cure and nonce commit atomically. Retry with refreshed residual before deadline.
13. **UI flow/reads/events/notifications.** F-A16/S12: residual, escrow, deadline, claim priority, no-refund gift warning and approval; reads R02/R04/R07/R09/R10. Secretary signs; E-A16 notifies members/claimant.
14. **Examples/boundaries.** Residual 92: inject 92 to reach 1,600 and permit A20. Inject 93 reverts `BAD_AMOUNT`. At the exact deadline lazy sync terminates before A16. Injection never substitutes for member finalization.

### A17 declareGracefulExit

1. **Identity, purpose, authority.** A17 / declareGracefulExit makes the current period the final covered period with no further premium. Authority: GP-10, GP-14, GP-20; OD graceful exit; C-10/C-19; RD-2 settled.
2. **Actors and targets.** UI actor/signer/caller: member. Target: TandaPay. Asset sender: none at declaration; zero value; no approval.
3. **Proposed signature.** `declareGracefulExit(uint256 finalPeriodId,uint256 nonce)`. `finalPeriodId` is the current period; nonce belongs to member.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, any overlay (NONE/PREMIUM_FREEZE/CLAIM_HALT), active member not already exiting. With no claim in the present period, declaration must occur before Stage 1 opens; the current premium cycle is final, no further premium is due, and structural exit takes effect at the next premium-window close. With a claim present, savings remain until Stage 3 settlement and the member finalizes or defects even after structural exit. An overlay never permits A13 outside Stage 3.
5. **Ordered preconditions/authorization.** Lazy sync; caller=member; nonce current; finalPeriodId=current; no existing exit; no-claim branch is before Stage 1; if reorg is needed, request leaves time before premium window (15th is settled RD-2 deadline). Neither overlay blocks declaration. Do not reject at declaration merely because projected size is currently four.
6. **Transition steps.** Store EXITING/final period/effectiveAt=next premium-window close. Do not move funds at declaration. No further premium is due after that close. At that same close, judge subgroup size counting completed reorgs; after any required final debits, complete the exit or apply QUIT. If at least four remain, mark GRACEFUL_EXITED and release savings/queued refunds after final debits; otherwise apply QUIT. If member is secretary, install top-ranked successor when exit takes effect.
7. **Debits/credits/transfers.** Declaration: none. Effectiveness: internal S/Q reclassification to member refund liabilities after final debits; no push; B/F/O unchanged.
8. **Postconditions.** Current-cycle premium stays in escrow; final-period claim right and pledge remain. No recovery reset for successful graceful exit. Future denominators exclude member only after effectiveness. Funds are never released before final debits.
9. **Events.** E-A17 `GracefulExitDeclared`; later `GracefulExitEffective(...,outcome)`, refund/status events and `SecretarySucceeded` if applicable.
10. **Errors/revert/credit.** Wrong member/period, duplicate exit or closed declaration window reverts; overlay is not a rejection condition. Failure of size/payment/claim obligations at effectiveness produces QUIT/ordinary settlement, not a silent graceful conversion.
11. **Repeat/conflict/replay.** Exact replay returns receipt; effective exit cannot be cancelled. A18/A13 before effectiveness follow their own rules.
12. **Atomicity/retry.** Declaration atomic; effectiveness and final settlement atomic. Retry after correcting reorg/timing while declaration remains open.
13. **UI flow/reads/events/notifications.** F-A17/S14: current final period, no further premium, claim branch, reorg deadline, size judged at next close, refund release after final debits; reads R02/R03/R04/R05/R08/R09. Member signs; E-A17 notifies member/leader/secretary.
14. **Examples/boundaries.** No claim: member declares before Stage 1, pays no further premium, and exits at the next premium-window close if reorged subgroup remains≥4. Claim present: structural exit may occur at that close, but savings stay until Stage 3 and member A12 finalizes or A13 defects. A subgroup of four that cannot be reorged by next close makes the exit a quit.

### A18 quit

1. **Identity, purpose, authority.** A18 / quit performs non-graceful departure; its removal variant is Advocate removal effective next premium period. Authority: GP-08, GP-10, GP-13, GP-20; OD quit/removal; C-11/C-19.
2. **Actors and targets.** UI actor: member, or Advocate for evidence-backed removal. Signer/caller: member or current Advocate. Target: TandaPay. Asset sender: none; refunds are credits pulled later.
3. **Proposed signatures.** `quit(uint256 periodId,uint256 nonce)`; Advocate variant `removeMember(uint256 memberId,bytes32 evidenceHash,uint256 nonce)`. `periodId` is current named period; evidence hash nonzero for removal.
4. **Lifecycle/window/membership.** DEFAULT/FRACTURED, any overlay (NONE/PREMIUM_FREEZE/CLAIM_HALT), ordinary window. In S3 with unresolved whitelisted-claim choice, member must A12/A13 instead; A13 remains Stage 3-only regardless of overlay. Removal takes effect at the next premium period.
5. **Ordered preconditions/authorization.** Lazy sync; authenticate member/Advocate; membership exists; no unresolved S3 choice; valid removal evidence; snapshot funds, last covered period, subgroup and recovery. Neither overlay blocks declaration.
6. **Transition steps.** GP-13 structural timing: record QUIT/REMOVED with future structural effective period; current coverage stands. Reset recovery for quit. Do not allocate savings, create shortfalls or mark remaining members PAID_INVALID now. At the future premium close, subgroup size is judged and ordinary A14 consequences apply. Release savings and queued refunds only after final debits for the last covered period. If member is secretary, install top-ranked successor when the exit takes effect.
7. **Debits/credits/transfers.** At permitted release time only, internal S/Q reclassification to member refund liabilities; no savings cure in A18; no external call; B/F/O unchanged.
8. **Postconditions.** Membership ends at effectiveness; no mid-period paid-invalid cascade or racing allocation. Claim-owed premiums are not refunded around a claimant. Exact refund credits are itemized after final debits.
9. **Events.** E-A18 `MemberQuit`/`MemberRemoved` with `effectivePeriodId`; status/refund events at allowed times; `SecretarySucceeded` if applicable. No immediate `ShortfallCreated`/`SavingsDebited` from A18.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `STALE_NONCE`, or S3 conflict. Overlay alone is not an error. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; repeat reverts `NOT_MEMBER` or returns receipt; no cancellation/rejoin. A12/A13 outcomes take precedence in unresolved S3.
12. **Atomicity/retry.** Status/effective period/nonce commit atomically; later fund release is separately materialized after final debits. Retry after reads; reconcile E-A18.
13. **UI flow/reads/events/notifications.** F-A18/S14/S03: future structural effect, funds held until final debits, claim exclusions, recovery reset and removal evidence; reads R02/R03/R04/R05/R08/R09. Member/Advocate signs; E-A18 notifies affected views.
14. **Examples/boundaries.** Member with savings 50 and queued refund 20 receives AVAILABLE credit 70 only after last-period debits are final. Quit does not immediately invalidate a four-paid subgroup or charge anyone. Secretary removal installs the top-ranked successor at effectiveness.

### A19 sweepRefunds

1. **Identity, purpose, authority.** Canonical permissionless `sweepRefunds()` pays due refund liabilities to recorded owner wallets. Optional member `withdraw()` remains a compatibility/self-service path, not a prerequisite. Authority: GP-10, GP-11; OWNER:2026-12-08-REFUNDS.
2. **Actors and targets.** Any caller, including a nonmember; each recipient is the immutable `_members[refund.memberId].key`. The caller cannot select or redirect recipients.
3. **Signature.** `sweepRefunds() returns (uint256 cursor,uint256 paidCount,uint256 paidAmount,bool done)`. One call scans at most 24 records.
4. **Lifecycle/window/membership.** Callable whenever due records exist, including before/on the local 25th. QUEUED fracture records are due only at C(k+3) while fracture continues, or immediately after recovery. Savings and claimant-only awards are excluded.
5. **Ordered preconditions/authorization.** Reentrancy lock; durable cursor; immutable owner lookup; exact conventional-token transfer. No member nonce or role.
6. **Transition steps.** Scan one bounded page; for each due record mark PAID and push its exact amount to the recorded wallet; advance cursor only after the page succeeds. A failed transfer reverts the whole page.
7. **Debits/credits/transfers.** Refund liabilities and contract token balance decrease; recorded wallets increase. Reusable premium escrow is never replenished from a due refund.
8. **Postconditions.** Paid records cannot be collected again; immature queues, savings and claimant awards remain unchanged and backed.
9. **Events.** `RefundSwept` per payment and `RefundSweepProgress` per page; `refundSweepProgress()` exposes cursor/due/active state.
10. **Errors/revert/credit.** `TransferFailed` or token revert; whole current page reverts with cursor/liabilities intact. No recipient skipping or alternate-address fallback.
11. **Repeat/conflict/replay.** Repeating after completion is a no-op; retry after failure pays only unpaid records once.
12. **Atomicity/retry.** Earlier successful pages remain completed; the failed page changes nothing.
13. **UI flow/reads/events/notifications.** Refunds page shows due amount, C(k+3), cursor and a permissionless sweep action. CLI `tools/sweep-refunds.ts` repeats bounded pages without a keeper.
14. **Examples/boundaries.** A 20-record ordinary refund cohort pays in one outsider call. A 70-record community uses multiple pages; no page can pay a still-queued F2 cohort before C(F5).

### A20 claimPayout

1. **Identity, purpose, authority.** Claimant-only pull of a live or protected terminal award. Authority: GP-06, GP-21; OWNER:2026-12-07-GAS-BOUNDED.
2. **Actors and targets.** Only the connected entitled claimant; recipient is that member's current authorized key. No approval.
3. **Signature.** `claimPayout(uint256 fundingPeriodId)`.
4. **Lifecycle/window/membership.** Live: after full CR is funded/reserved and Stage 3 closed. Terminal: only protected reserve. No expiry.
5. **Ordered preconditions/authorization.** Safe catch-up; caller member ID in the period's unique claimant set; positive remaining award; reentrancy lock.
6. **Transition steps.** Settle live awards as liabilities without external transfer if due. Compute only the caller's remaining award, mark it paid, reduce the matching liability and push once. Failed transfer reverts only this pull.
7. **Debits/credits/transfers.** Live/terminal claim liability decreases; B and recipient change by the exact amount.
8. **Postconditions.** Caller award paid once; other awards remain intact and claimable; key rotation follows member ID.
9. **Events.** `ClaimPaid` for the caller; `ClaimSettlementCompleted` at live settlement.
10. **Errors/revert/credit.** `WrongClaimant`, `NoEntitlement`, `ShortfallOpen`, `ClaimNotWhitelisted`, `TransferFailed`.
11. **Repeat/conflict/replay.** Later pull by the same claimant reverts `NoEntitlement`; another wallet cannot trigger it.
12. **Atomicity/retry.** Caller mark/liability/transfer commit together; other claimants are unaffected by failure.
13. **UI flow/reads/events/notifications.** Show the connected member's remaining `claimantAward`, funding/reserve status and separate native gas.
14. **Examples/boundaries.** Two claimants split CR 2,201 as 1,101/1,100; each pulls only their own share. The former permissionless all-awards atomic trigger is retired.

### A21 scheduleCRChange

1. **Identity, purpose, authority.** A21 / scheduleCRChange signs an irrevocable future CR change. Authority: GP-17, GP-18; OD CR; C-14. A22 cancellation is retired.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `scheduleCRChange(uint256 newCR,uint256 nonce)`. `newCR>0`; nonce belongs to secretary.
4. **Lifecycle/window/membership.** Only day 16 until Stage 1 opens (Stage 2B), DEFAULT with no overlay. Not callable in Stage 1, Stage 2A, Stage 3, FRACTURED, PF, CH or TERMINATED.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; DEFAULT/no overlay; Stage 2B open; nonce current; no conflicting pending change; determine whether any claim is whitelisted in the present period.
6. **Transition steps.** Store signed change and effectiveAt. No whitelisted claim: upcoming Stage 1. Whitelisted claim: Stage 1 at end of next month, at least 18 days after signing. Consume nonce. Do not alter current CR/target/escrows. Only fracture at effectiveAt cancels.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** Pending change cannot be cancelled by secretary. Handover does not reset timing. At effect, recompute originalPremium/savingsTarget for future periods only if not fractured.
9. **Events.** E-A21 `CRChangeScheduled(...hasWhitelistedClaim)`; later E-T07 on effect or cancellation-by-fracture event.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `WINDOW_CLOSED`, `WINDOW_NOT_OPEN`, `BAD_AMOUNT`, `STALE_NONCE`. No cancellation action/error exists.
11. **Repeat/conflict/replay.** Exact replay returns receipt; a second pending change reverts `BAD_AMOUNT`; effective change cannot be cancelled/reapplied.
12. **Atomicity/retry.** Change/effectiveAt/nonce commit atomically. Failure leaves no pending change. Retry only inside the same Stage 2B after reads.
13. **UI flow/reads/events/notifications.** F-A21/S15: old/new CR, signing window, claim-dependent effective date, irreversibility and fracture veto; reads R01/R02/R06/R09. Secretary signs; E-A21 notifies members.
14. **Examples/boundaries.** Sign Mar 16 with no claim → upcoming Mar 26 Stage 1. Sign Mar 16 with a whitelisted claim → Stage 1 at end of April, at least 18 days later. Fracture at effect cancels; secretary cancellation is impossible.

### A23 setSecretarySuccessors

1. **Identity, purpose, authority.** A23 / setSecretarySuccessors maintains the ordered succession list. Authority: GP-20; OD successors; C-16; RD-3 settled.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `setSecretarySuccessors(uint256[] calldata successorMemberIds,uint256 nonce)`. IDs unique, nonzero, active and ordered; count≥2 with no maximum. Six above 35 members is app guidance, not a contract rule.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, ordinary window; not terminated. No funds move.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; nonce current; count≥2; every ID active/unique; pending handover interaction checked.
6. **Transition steps.** Store new ordered list/version. If pending ordinary nominee remains listed, preserve request; otherwise cancel it and install top-ranked successor if its deadline has passed or apply ordinary handover rules. Do not change current secretary, cure clocks or recovery.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** New list governs A24/A26 immediately. Current secretary unchanged until a valid handover or automatic succession. No monetary authority is created merely by listing.
9. **Events.** E-A23 `SecretarySuccessorsSet(...)`; handover child events if applicable.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; fewer than two reverts `BAD_AMOUNT`; no maximum-count rejection exists.
12. **Atomicity/retry.** List/version/nonce commit atomically. Failure preserves old list. Retry after R09 refresh.
13. **UI flow/reads/events/notifications.** F-A23/S16: ordered list, minimum two, optional large-community guidance and pending handover effects; reads R03/R09. Secretary signs; E-A23 notifies members.
14. **Examples/boundaries.** A 40-member community may list two successors or ten; neither is rejected. Listing one reverts `BAD_AMOUNT`. A successor who leaves triggers a warning/app guidance, not a size-based contract failure.

### A24 requestSecretaryHandover

1. **Identity, purpose, authority.** A24 / requestSecretaryHandover starts a smooth 24-hour hand-off. Authority: GP-20; OD succession; C-17; RD-4 settled.
2. **Actors and targets.** UI actor/signer/caller: outgoing secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `requestSecretaryHandover(uint256 nomineeMemberId,uint256 nonce)`. Nominee must be a listed successor; nonce belongs to outgoing secretary.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, ordinary window; not terminated. Nominee has 24 elapsed hours to accept via A25.
5. **Ordered preconditions/authorization.** Lazy sync; outgoing secretary; active/no overlay; nominee listed/active; nonce current; no conflicting pending handover.
6. **Transition steps.** Store request/nominee/deadline=now+86,400. Outgoing secretary retains authority until acceptance or expiry. At expiry without A25, top-ranked successor becomes secretary automatically; request closes.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** Smooth hand-off occurs on A25; one-sided hand-off occurs at expiry. Deadlines and cure clocks are never reset.
9. **Events.** E-A24 `SecretaryHandoverRequested(...)`; later E-A25 or E-T11 `HandoverExpired(...newSecretary)` and `SecretarySucceeded`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; one pending request at a time; expiry is idempotent.
12. **Atomicity/retry.** Request/deadline/nonce commit atomically. Failure preserves prior state. Retry after R09 refresh.
13. **UI flow/reads/events/notifications.** F-A24/S16: nominee, 24h deadline and automatic top-ranked fallback; reads R02/R03/R09. Outgoing secretary signs; E-A24 notifies nominee/members.
14. **Examples/boundaries.** Secretary requests Carol; Carol accepts within 24h → Carol takes role. Carol does not accept → top-ranked successor, not necessarily Carol, becomes secretary at expiry.

### A25 acceptSecretaryRole

1. **Identity, purpose, authority.** A25 / acceptSecretaryRole completes a smooth hand-off. Authority: GP-20; OD succession; C-17; RD-4 settled.
2. **Actors and targets.** UI actor/signer/caller: pending nominee. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `acceptSecretaryRole(uint256 requestId,uint256 nonce)`. Request ID from A24; nonce belongs to nominee.
4. **Lifecycle/window/membership.** Pending A24 request before its 24h deadline; INITIALIZED/DEFAULT/FRACTURED, overlay NONE; not terminated. Role sharing with Advocate is allowed at any size.
5. **Ordered preconditions/authorization.** Lazy sync; caller=nominee; request pending/unexpired; nominee still listed/active; nonce current; no conflicting completed handover.
6. **Transition steps.** Set secretary=nominee; close request; increment role version; consume nonce. Preserve successor order, memberships, balances, deadlines and recovery. Emit succession record.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** Nominee alone has secretary powers; outgoing secretary loses them. No cure/recovery clock resets.
9. **Events.** E-A25 `SecretaryRoleAccepted(...)`; `SecretarySucceeded(...triggerActionId=A25...)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`, `WINDOW_CLOSED`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; late acceptance after expiry reverts `WINDOW_CLOSED` because top-ranked successor already took over.
12. **Atomicity/retry.** Role/request/nonce commit atomically. Failure preserves pending request. Retry before deadline after R09 refresh.
13. **UI flow/reads/events/notifications.** F-A25/S16: request, old/new secretary and preserved deadlines; reads R02/R03/R09. Nominee signs; E-A25 notifies all members.
14. **Examples/boundaries.** Carol accepts at hour 23 → Carol becomes secretary. At hour 24 exactly, lazy sync installs top-ranked successor before a late A25, which then reverts.

### A26 emergencySecretaryHandoff

1. **Identity, purpose, authority.** A26 / emergencySecretaryHandoff lets listed successors replace the secretary in the bounded emergency window. Authority: GP-20; OD succession; C-18; RD-4 settled.
2. **Actors and targets.** UI actors/signers: two distinct listed successors. Caller: either signer. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signatures.** `nominateEmergencySecretary(uint256 periodId,uint256 nomineeMemberId,uint256 nonce)` and `confirmEmergencySecretary(uint256 requestId,uint256 nomineeMemberId,uint256 nonce)`. Both signers must be listed successors.
4. **Lifecycle/window/membership.** Only days 16–26, once per period, DEFAULT/FRACTURED with no overlay; not terminated. The two signatures must be within 24 elapsed hours.
5. **Ordered preconditions/authorization.** Lazy sync; each signer listed/active/distinct; day 16–26; no prior completed emergency hand-off this period; request unexpired; nonces current; nominee listed/active.
6. **Transition steps.** First signature records nominee/deadline. Second within 24h: if same nominee, install that successor; if different, install top-ranked successor. Mark emergency hand-off used for the period; close request; increment role version; consume nonce.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** One new secretary; emergency path cannot repeat this period. Cure/recovery clocks and balances unchanged. Replaced-secretary placement in succession remains settled RD-4 and is app guidance unless owner confirms.
9. **Events.** E-A26 nomination/completion with both signers, named nominees and resulting secretary; `SecretarySucceeded(...triggerActionId=A26...)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `WINDOW_CLOSED`, `NOT_MEMBER`, `BAD_AMOUNT`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; same signer twice cannot complete; second use in a period reverts `STATE_FORBIDDEN`; mismatched names do not revert but select top-ranked successor.
12. **Atomicity/retry.** Each signature commits separately; completion/role/nonces atomic. Failed second call preserves first nomination. Retry with distinct listed successor before deadline.
13. **UI flow/reads/events/notifications.** F-A26/S16: days 16–26, once/period, listed-successor signers, 24h window, same/different nominee outcome; reads R02/R03/R09. Each successor signs; E-A26 notifies members.
14. **Examples/boundaries.** Alice and Bob, both listed, name Carol within 24h → Carol secretary. Bob names Dave instead → top-ranked successor becomes secretary. Non-successor signer or day 27 reverts. A second emergency hand-off in the same period reverts.

### A27 replaceMemberKey — retired

**Retired by the owner's explicit December 8, 2026 clarification.** A27, E-A27 `MemberKeyReplaced`, F-A27 and the `replaceMemberKey`/`keyRotationDigest` ABI entries are removed. This enforces the stated one-key policy; it does not claim to establish who originally inserted A27 into an earlier generated specification.

Each membership keeps its approved address for life. Restoring the same key on another device is not an address change and needs no transaction. A lost key does not cause the old address's funds or claims to be reassigned. A different address must receive ordinary Advocate admission as a new member ID and inherits no old funds or claims. Normal admission/removal remains Advocate-only. The legacy `keyEpoch` and address-keyed reservation storage slots remain reserved and unused in this new-build layout; no live migration is authorized or claimed.

### A28 setAdvocate

1. **Identity, purpose, authority.** A28 / setAdvocate appoints a replacement Community Advocate. Authority: GP-17, GP-19; OD roles; C-15.
2. **Actors and targets.** UI actor/signer/caller: secretary. Target: TandaPay. Asset sender: none; zero value; no approval.
3. **Proposed signature.** `setAdvocate(address newAdvocate,uint256 nonce,uint256 deadline)`. New Advocate nonzero active member; nonce secretary; deadline inclusive.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE, ordinary window; not terminated. Same person may be secretary and Advocate at any community size.
5. **Ordered preconditions/authorization.** Lazy sync; secretary; active/no overlay; nonce/deadline valid; new Advocate active member; no zero address or duplicate assignment within the same role. No role-sharing size check exists.
6. **Transition steps.** Set Advocate; increment role version; consume nonce. Preserve memberships, assignments, balances and deadlines. Old Advocate loses A03/A18 removal authority; new gains it.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** One active Advocate; admission/removal authority transferred. No secretary override of receiving leader is created.
9. **Events.** E-A28 `AdvocateChanged(...)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. The former role-sharing rejection is retired.
11. **Repeat/conflict/replay.** Exact replay returns receipt; same appointment/new nonce idempotent; another appointment requires current secretary.
12. **Atomicity/retry.** Role/nonce atomic. Failure preserves old Advocate. Retry after R03/R09 refresh.
13. **UI flow/reads/events/notifications.** F-A28/S16: old/new Advocate, shared-role allowance at any size and no fund effect; reads R03/R09. Secretary signs; E-A28 notifies members.
14. **Examples/boundaries.** A 40-member community may appoint the secretary as Advocate. Nonmember nominee reverts `NOT_MEMBER`. During CLAIM_HALT ordinary appointment reverts `STATE_FORBIDDEN`; automatic succession is separate.

### A29 setSubgroupLeader

1. **Identity, purpose, authority.** A29 / setSubgroupLeader changes a subgroup leader without changing roster or bypassing admission approval. Authority: GP-13, GP-16; OD leader authority.
2. **Actors and targets.** UI actor/signer: outgoing leader, or secretary after seven elapsed leader-inactive days. Caller: same. Target: TandaPay. No asset movement.
3. **Proposed signature.** `setSubgroupLeader(uint256 subgroupId,uint256 newLeaderMemberId,uint256 nonce,uint256 deadline)`. New leader active subgroup member; nonce belongs to authorizer; deadline inclusive.
4. **Lifecycle/window/membership.** INITIALIZED/DEFAULT/FRACTURED, overlay NONE; subgroup exists; not terminated. Secretary fallback only at/after `leaderInactiveSince+7*86400`.
5. **Ordered preconditions/authorization.** Lazy sync; active/no overlay; subgroup exists; authorizer eligible; new leader active member; nonce/deadline valid; no conflicting completed change.
6. **Transition steps.** Set leader; clear inactivity; increment role version; consume nonce. Preserve roster, paid counts, assignments, balances and deadlines. Existing pending assignments require new leader’s A04; old approvals already recorded remain valid.
7. **Debits/credits/transfers.** None; accounting unchanged. No external call.
8. **Postconditions.** New leader alone issues future A04 approvals. Secretary/Advocate cannot approve assignment by virtue of this change.
9. **Events.** E-A29 `SubgroupLeaderChanged(...)`.
10. **Errors/revert/credit.** `WRONG_ROLE`, `STATE_FORBIDDEN`, `NOT_MEMBER`, `BAD_ADDRESS`, `STALE_NONCE`, `EXPIRED_AUTHORIZATION`. Revert only.
11. **Repeat/conflict/replay.** Exact replay returns receipt; repeated appointment/new nonce idempotent; no roster change.
12. **Atomicity/retry.** Leader/inactivity/nonce atomic. Failure preserves old leader. Retry after R05/R09 refresh.
13. **UI flow/reads/events/notifications.** F-A29/S16/S04: old/new leader, inactivity fallback and unchanged approvals; reads R03/R05/R09. Authorizer signs; E-A29 notifies subgroup.
14. **Examples/boundaries.** Outgoing leader appoints an active subgroup member. Secretary fallback before seven days reverts `WRONG_ROLE`. A29 never substitutes for receiving-leader A04 approval.

### A30 syncTime

1. **Identity, purpose, authority.** Canonical `advance(maxSteps)` executes a bounded canonical maintenance prefix. Authority: GP-06, GP-08, GP-21; OWNER:2026-12-07-GAS-BOUNDED.
2. **Actors and targets.** Permissionless caller; caller pays native gas. No inferred keeper authorization.
3. **Signatures.** `advance(uint256 maxSteps) returns (bool done,uint256 pending)`, `pendingSteps()`, `maintenanceProgress()`. `syncTime(uint256)` is a compatibility alias; the no-arg overload is removed. `syncThrough(uint256)` remains bounded.
4. **Lifecycle/window/membership.** Any base/overlay; terminal jobs continue after TERMINATED until the checkpoint completes.
5. **Ordered preconditions/authorization.** `maxSteps` clamped to four; zero persists no progress; chronological scheduled order; reentrancy lock; invariant/event/return reserve.
6. **Transition steps.** Execute one indivisible bounded unit per step: cheap clock transition, one period reserve, at most 24 member materializations, or one allocation page. Persist a valid prefix and return success when more work remains. Jobs freeze scheduled identity, phase, cursor, order and inputs; callers cannot reset/reopen them.
7. **Debits/credits/transfers.** Only child effects required by the completed unit; no external claimant push at settlement.
8. **Postconditions.** `done` is truthful; `pending` is a maintained upper bound/estimate, not unbounded history replay. Absolute deadlines never move.
9. **Events.** `TimeSynchronized`, `Advanced`, `Stage1WindowOpened`, `MaintenanceRequired` where applicable, plus child events.
10. **Errors/revert/credit.** `CatchUpRequired` before unsafe member inline work/nonce; `InvalidJobState`; invariant failure reverts only the current atomic transaction.
11. **Repeat/conflict/replay.** Duplicate/zero-step/adversarial calls cannot restart or multiply jobs. Completed jobs cannot reopen.
12. **Atomicity/retry.** Each transaction commits its prefix atomically; a late revert is not the normal recovery path.
13. **UI flow/reads/events/notifications.** Preflight pending work; request separate maintenance authorization; wait for receipt; refresh state/nonce/quotes; rebuild the member action. Canonical signature matching is enforced through the actual Viem adapter.
14. **Examples/boundaries.** The supplied 70-member missed-May termination completes in 11 one-step calls under a 3M subcall cap; maximum caller-measured step was 2,051,891 gas in the focused run. This is not a monthly total or a live Base receipt.

### A31 terminate

1. **Identity, purpose, authority.** Executes permanent settlement only for approved structural/emergency triggers. Authority: GP-10, GP-11, GP-21.
2. **Actors and targets.** Permissionless trigger/materializer; bounded continuation via A30. No asset transfer at checkpoint.
3. **Signature.** `terminate(uint256 triggerId)` or A14/A30 child; no manual-collapse method.
4. **Lifecycle/window/membership.** Due at fewer than three valid subgroups or an uncured governing deadline. Terminal state is irreversible.
5. **Ordered preconditions/authorization.** Safe catch-up; valid due trigger; not already terminated.
6. **Transition steps.** Set TERMINATED/NONE and start a monotonic terminal job. Per active period protect only capped claimant reserves, preserving early explicit reserves. Materialize remaining period balances and savings into one terminal credit per member in 24-member pages. Existing refund records remain distinct; no per-source refund explosion.
7. **Debits/credits/transfers.** Internal U/S/L reclassification only; B/F/O unchanged until later A19/A20 pulls.
8. **Postconditions.** Claimants keep only protected awards; defectors receive no duplicate funds; member credits and unclaimed awards do not expire; X remains stranded.
9. **Events.** `CommunityTerminated`, `TerminalCreditMaterialized`, child status/refund events.
10. **Errors/revert/credit.** Invariant/arithmetic failure reverts the current page; exact repeat cannot invent a trigger.
11. **Repeat/conflict/replay.** Terminal job cursor is monotonic and permissionless; completed jobs cannot reopen.
12. **Atomicity/retry.** Terminal checkpoint plus each page commit atomically; remaining pages are explicit maintenance.
13. **UI flow/reads/events/notifications.** Show trigger, protected reserve, pending pages and member-position liabilities.
14. **Examples/boundaries.** Two valid subgroups terminate with no injection window. Terminal return residue goes to lowest eligible member IDs, not a post-termination escrow or withdrawal order.

### A32 recoverFracture

1. **Identity, purpose, authority.** A32 ends a fracture only after the owner's rolling three-clean-period window. Authority: GP-04; OWNER:2026-12-08-REFUNDS.
2. **Actors and targets.** Permissionless materializer. Target: TandaPay. Remaining queued refunds become due for actual wallet payment through bounded maintenance/A19.
3. **Proposed signature.** `recoverFracture(uint256 stablePeriodId)`; the ID must be one of the three completed periods preceding the current epoch period, or equivalent A30 child.
4. **Lifecycle/window/membership.** Current epoch period 4 examines F1–F3; period 5 examines F2–F4; period 6 examines F3–F5; period 7 examines F4–F6. No exit before period 4. Base FRACTURED.
5. **Ordered preconditions/authorization.** Lazy sync; stable count=3 from the preceding window; named stable period closed; no reset in that window.
6. **Transition steps.** Set DEFAULT; make every remaining QUEUED refund due; start bounded member-release sweep pages; reset the stable counter. Paid-invalid classification itself is not another reset; defection and unpaid-invalid loss reset, graceful exit does not.
7. **Debits/credits/transfers.** Refund statuses become due, then each sweep page decreases Q/B and increases recorded wallets. Claimant awards and savings are untouched.
8. **Postconditions.** No refund is stranded in a fresh queue after recovery; new admissions/CR signing remain subject to their ordinary windows.
9. **Events.** `FractureRecovered` with the three preceding stable IDs; `RefundSwept`/`RefundSweepProgress` for payments.
10. **Errors/revert/credit.** `STATE_FORBIDDEN` if not due; exact repeat idempotent; no discretionary early recovery.
11. **Repeat/conflict/replay.** The initial trigger is not counted as clean history. A later reset excludes that period from the next rolling window.
12. **Atomicity/retry.** Recovery state and due-liability changes commit together; payment pages commit separately and atomically.
13. **UI flow/reads/events/notifications.** Show `recoveryWindow()` epoch/periods/count/stable plus sweep progress; do not label the current closing period as an examined stable period.
14. **Examples/boundaries.** With trigger F1 and clean F2/F3/F4, recovery is first eligible at F5, not F4. A reset in F3 makes F7 the first clean-window boundary after F4/F5/F6.

## 10. Approval, off-chain, and complete interaction inventory

### 10.1 AP01 token approval

AP01 is a separate token transaction, not a TandaPay interaction. The wallet signer approves the exact displayed A06 payment remainder or A16 injection amount to the immutable TandaPay address. It changes no TandaPay state, creates no mandate and grants no executor authority. Failed payment does not undo approval. TandaPay observes the token `Approval` event only as evidence and emits E-AP01 when relevant. *(GP-15, GP-16; OD approvals.)*

### 10.2 Active and retired inventory

Active contract interactions, in stable order: A01, A02, A03, A04, A05, A06, A08, A10, A11, A12, A13, A14, A15, A16, A17, A18, A19, A20, A21, A23, A24, A25, A26, A28, A29, A30, A31, A32. Each active interaction has fourteen numbered parts.

Retired with no renumbering: A07 authorizeAutopay, A09 revokeAutoFinalize, A22 cancelCRChange, A27 replaceMemberKey. See §2.1. No A33 exists.

Outbound movements X01–X09, reads R01–R10, events E-A01–E-A32 (retired event IDs omitted), E-AP01, E-T01–E-T11 (E-T10 retired) and child events are specified in §§4 and 6.

### 10.3 Off-chain norms and records

Off-chain: charter/pledge text, evidence bodies, redaction, write-ups, vibe-checks, app votes, notifications, the 36-day incident warning, graceful-exit honoring norm, secretary self-claim consultation norm, successor eligibility guidance and deployer initialization mechanics. None creates an on-chain vote or overrides money, deadlines, coverage or structure. *(GP-16–GP-22; OD app/contract split.)*

## 11. Decision register and settled owner questions

### D-01 — Fracture denominator

**Settled.** The denominator is the number of members covered for the claim’s funding period, fixed at that period’s Stage 1 close. It includes members who later defect. The numerator is members who defected against a claim in the period, counted once each across all claims. Fracture begins at 12% or more. Members who finalized never count, regardless of paid-invalid/unpaid-invalid status. *(GP-03; OD fracture; C-01.)*

### D-02 — Multiple claims

**Settled.** One period’s CR is split equally among unique claimants (`SPLIT_PERIOD_CR`). A member’s single base contribution is reserved once. Award division rounds down with residue to lowest claimant IDs. There is no configuration flag or unconfirmed status. *(GP parameters; OD multiple claims; C-01/C-04.)*

### D-03 — Minimum community size

**Settled.** A community requires at least three valid subgroups, each 4–7 paid members at premium-window close, hence at least 12 members. This applies at start and continuously. Fewer than three at Stage 1 close terminates immediately with no emergency. *(GP-12, GP-21; OD subgroups; C-01/C-22.)*

### 11.1 Delegated implementation choices

| ID | Normative choice |
|---|---|
| IC-01 | Founder first initialization and newcomer savings-only use `ceil(11*originalPremium/10)`; newcomer savings-only remains settled E-4; all required premiums use ceil |
| IC-02 | Savings water-fill caps/redistributes; refund/award residue to lowest IDs; secretary final residual |
| IC-03 | Settled `SPLIT_PERIOD_CR`; lowest-claimant-ID award residue |
| IC-04 | Termination reservation uses finalized weights only, award caps, floor/lowest-ID residue and post-reserve surplus/no-claim pro-rata refunds; no abstainer weights |
| IC-05 | **Retired.** Claim escrow is cured before next escrow under GP-06/ACC-07 |
| IC-06 | EIP-712 domain/nonces/deadlines and embedded signatures only where SEC-02 allows |
| IC-07 | Permissionless A30/lazy chronological materialization; pending reads |
| IC-08 | Role/key succession mechanics in §1.5 and A23–A29; RD-3/RD-4 details settled |
| IC-09 | Defector immediate push; ordinary due refunds and recovery queues pay recorded wallets through bounded permissionless sweep after final debits; C(k+3) source age |
| IC-10 | Injection is non-refundable obligation gift, no debt; absence never extends deadline |
| IC-11 | Evidence/charter hashes on-chain; bodies/review/retention off-chain |
| IC-12 | **Retired.** A22 secretary cancellation is removed; only fracture cancels at effect |
| IC-13 | Gas sponsorship/reorg-aware UI policy grants no authority |

### 11.2 Settled readings and edge cases

The later owner Reply approves RD-1–RD-4 and E-1–E-4 as written. These labels are retained for traceability and are not open questions. E-3 follows E-1.

| Item | Settled treatment |
|---|---|
| RD-1 | Secretary injection has no cap; transparency is the safeguard; it cannot validate a subgroup or non-whitelisted claim |
| RD-2 | The 15th is the reorg-request deadline for a graceful exit needing reorg; it is not a fixed 15-day notice rule |
| RD-3 | Six successors above 35 members is app guidance, not a contract rule |
| RD-4 | One-sided fallback, differing-emergency-nominee fallback, days 16–26/once-per-period and replaced-secretary placement in the vacated succession position |
| E-1 | Claim halt keeps full 72h; if premium freeze expires first, termination settlement waits for claim resolution |
| E-2 | **Superseded by D-16.** Paid-invalid uncovered base is paid immediately at classification; savings remain subject to legitimate obligations |
| E-3 | A15 repeats the three-valid-subgroup check after pay-then-defect; following E-1, structural termination does not shorten an open claim halt and settlement waits for its resolution |
| E-4 | Newcomer savings-only amount is 1.1× under IC-01 |

No owner protocol question remains open in this canonical profile.

## 12. Candidate feature disposition

### 12.1 Original O-01–O-40

| ID | Disposition | Canonical resolution |
|---|---|---|
| O-01 | Settled | “Leave” merged into QUIT; A18 |
| O-02 | Settled | D-03: three valid subgroups/12 members; A01–A05 |
| O-03 | Settled | D-01: covered incident-period snapshot denominator; A13/A32 |
| O-04 | Settled | Automatic A14/A15 savings debits at exactly two checks |
| O-05 | Delegated | ACC-05 water-fill redistribution |
| O-06 | Corrected | No manual collapse; zero-valid at Stage 1 close is an immediate termination trigger |
| O-07 | Corrected | A17 current-period final exit; no further premium; size judged next close; funds after final debits |
| O-08 | Settled | Newcomer savings-only 1.1× under settled E-4; A06 |
| O-09 | Off-chain | Vibe-check hash only; no contract vote |
| O-10 | Settled | A04 receiving-leader approval + A05 response; future effective |
| O-11 | Delegated | A30/lazy sync |
| O-12 | Corrected | Required premiums ceil; refunds/awards floor with lowest-ID residue |
| O-13 | Corrected | A23–A29; at least two successors, no maximum; automatic succession in A13/A14/A17/A18 |
| O-14 | Retired | A27/E-A27 removed by owner clarification 2026-12-08; one approved address per membership |
| O-15 | Retired | A09/abstention removed; A08 irrevocable pledge; A15 silence finalizes all covered nondefectors |
| O-16 | Delegated | EIP-712/SEC-03–05 |
| O-17 | Delegated | Hash/version on-chain; bodies off-chain |
| O-18 | Settled | Chain timestamp, half-open windows, no reopening |
| O-19 | Settled | CH blocks member business/A19 except A17/A18 declarations; A16/A20/A30/A31 remain available |
| O-20 | Settled | PF allows A16, A17/A18 declarations, already-AVAILABLE A19, A30/A31 |
| O-21 | Corrected | §5 termination settlement; finalized weights only; no abstainers |
| O-22 | Settled | D-02 `SPLIT_PERIOD_CR` |
| O-23 | Settled | Lowest-claimant-ID residue |
| O-24 | Corrected | Finalized eligible weight only; zero reserve only if no finalized contribution; no partial active payout |
| O-25 | Delegated | IC-10 gift accounting |
| O-26 | Corrected | No coverage until regroup/payment; paid-invalid uncovered base pays the recorded wallet at classification (D-16) |
| O-27 | Settled | Leader or Advocate may refuse unpaid-invalid return; no on-chain appeal |
| O-28 | Delegated | A29 outgoing leader or secretary after seven inactive days |
| O-29 | Delegated | A28 secretary appointment; role sharing allowed at any size |
| O-30 | Settled | Absence never extends cure; A31 at expiry |
| O-31 | Excluded | No pause/migration/emergency enum/rescue |
| O-32 | Settled | Charter hash immutable; new charter needs new instance |
| O-33 | Excluded | Federation/portability |
| O-34 | Delegated | Pseudonymous keys; no sybil-resistance claim |
| O-35 | Delegated | Permissionless sponsorship; no authority |
| O-36 | Delegated | Single-chain domain; UI reorg policy |
| O-37 | Settled | Excess/escrow surplus returned normally; not fracture-queued |
| O-38 | Delegated | Atomic release; A19 oldest ID first |
| O-39 | Corrected | A13 full immediate push; no allocation/shortfall computation until A15 |
| O-40 | Corrected | Claim escrow before next escrow; IC-05 retired |

### 12.2 Archived and candidate mechanisms

| Candidate | Disposition | Canonical treatment |
|---|---|---|
| `[S9] addMemberToCommunity` | Superseded | A03 invitation + A04/A05 |
| `[S9] createSubgroup` | Corrected | A02, allowed in fracture for existing members, future effective |
| `[S9] assignMemberToSubgroup`, `approveNewSubgroupMember` | Superseded signatures | A04 receiving-leader approval |
| `[S9] approveSubgroupAssignment` | Supported concept | A05 member response |
| `[S9] joinCommunity` savings formulas | Superseded | A06 fixed target/full-pay immediate provisional coverage; E-4 newcomer amount settled |
| `[S9] initiateDefaultState` | Superseded | A01; GP-22 preconditions |
| `[S9] updateCoverageAmount` immediate | Superseded | A21/A30 delayed CR; A22 removed |
| `[S9] advancePeriod`, `extendPeriodByOneDay`, `updateMemberStatus` | Superseded | A30/T-* and A14/A15 |
| `[S9] whitelistClaim`, `submitClaim` | Supported/corrected | A10/A11 hashes/windows; no authorization snapshot |
| `[S9] payPremium(bool)` | Superseded accounting | A06 ceil quote/under/excess/fixed target |
| `[S9] defectFromCommunity` | Corrected | A13 immediate full own-funds push, Stage 3 only, allocation at A15 |
| `[S9] injectFunds`, `divideShortfall` | Merged/superseded | A14/A15 automatic allocation + A16 residual |
| `[S9] withdrawClaimFund(bool)` deficit tolerance | Superseded | A20 full-CR atomic active payout; finalized terminal entitlement only |
| `[S9] issueRefund(bool)` push | Superseded | Credits + A19 pull |
| `[S9] withdrawRefund` | Supported concept | A19 exact pull |
| `[S9] emergencyRefund` | Excluded as emergency | A31/A19 terminal settlement |
| `[S9] successor/handover/accept/emergency handoff` | Corrected | A23–A26; GP-20 mechanics |
| `[S9] leaveSubgroup` variants | Excluded bypass | A17/A18/A13 preserve economics |
| `[S9] beginEmergency`, `emergencyWithdraw`, `endEmergency` | Excluded | No emergency administration/rescue |
| `[S1]`/`[S9]` manual collapse/cancel | Excluded | A14/A31 only under GP-21 |
| Emergency Defense Fund | Excluded | No bucket/activation |
| Zero-valid auto-termination | Corrected | Immediate A14 trigger when fewer than three valid subgroups |
| 50% membership-loss termination | Excluded | Rule of thumb only; not a trigger |
| A07 autopay mandate | Retired | Browser reminder/prefill only; member-signed A06 |
| A09 auto-finalize revocation | Retired | Irrevocable pledge; silence finalizes |
| A22 CR cancellation | Retired | Only fracture at effect cancels |
| PTD 24-hour cure/timer/event | Retired | No PTD state; A15 starts both S3-close timers |
| Stray-token surplus | Corrected | Stranded X; never usable |

## 13. Trace index and preservation of prior work

The unchanged pre-Governing-Principles package is preserved under `docs/Archive/Pre-Governing-Principles-2026-12-03/`. It is historical evidence, not authority.

Historical companion traces remain evidence for their recorded policy dates. Their old AVAILABLE-credit, day-1/N−3 and paid-invalid Stage-3-hold assertions are superseded by D-16 and are not certification of this new build. Current wallet-payment, C(k+3), recovery-window and paid-invalid behavior is exercised by `RefundWalletQueue.t.sol` and the capped loopback receipts. No historical receipt is rewritten.

## 14. Sources inspected and execution disclosure

Authority sources read in full for this revision: `[GP]`, `[OD]` (the 741-line Updates copy including Addendum B), `[DL]`, and `[COR]`. All five companion package documents were reconciled under C-25. The preserved predecessor was used only as history.

The package revision edited the canonical specification, matrix, UI flows, worked traces, decisions/coverage audit, and `PROGRESS.md`. No contract implementation, deployment, build, verifier CLI, simulation or test suite was run. Historical implementation results are not evidence for this specification.

## 15. Completion audit

| Completion question | Result |
|---|---|
| Governing Principles are top authority and OD second? | Yes: §0.1; PTD is subordinate and its rejected cure is removed |
| C-01–C-25 applied or explicitly scoped? | Yes: §0.5 map; C-25 companion reconciliation completed across all five documents |
| Stable IDs preserved? | Yes: A01–A32 retained; A07/A09/A22 retired in §2.1; no renumbering and no A33 |
| Every remaining interaction has fourteen parts? | Yes: 29 active A contracts, parts 1–14 exactly once and in order; validation in §15.1 |
| D-01/D-02/D-03 settled and flags/errors/open statuses removed? | Yes: §11; no retired configuration flag, error or field remains |
| Silence/pledge/defection rules consistent? | Yes: A08 irrevocable pledge, no A09/abstain/epoch, A15 finalizes all covered nondefectors, A13 only in Stage 3 |
| Money rules consistent? | Yes: ceil required premiums, normal excess return, floor/lowest-ID refunds/awards, two checks, claim first, coverage-limited liability |
| A13/A17/A18 timing consistent? | Yes: A13 is Stage 3-only with full immediate own-funds push and no allocation/cascade; A17/A18 declarations are allowed under either overlay, but funds remain held until final debits and structural effects retain their stated timing |
| PTD fully removed? | Yes: no PTD timer, trigger, event, fixture, state or action path |
| Exit/CR/succession/termination rules consistent? | Yes: GP-10/13/14/18/20/21/22 applied, including automatic succession in A13/A14/A17/A18 |
| Stray-token accounting correct? | Yes: `B=U+S+Q+L+X`; X never usable, including after termination |
| Every rule traces to GP/OD? | Yes: §0.4 index and each active interaction part 1; settled RD/E items applied |
| Documentation validation performed? | Yes: structural and contradiction checks recorded in §15.1 |
| Implementation/test execution performed? | No; not required and not claimed |

**Final status:** the five-document package is reconciled to the Governing-Principles profile and later owner Reply. D-01–D-03 and E-1–E-4/RD-1–RD-4 are settled; E-3 follows E-1.

### 15.1 Validation results

Final owner-Reply static recheck: **PASS** — 14 release documents; relative links resolve; code fences balance; Markdown table widths match; 29 active A IDs retain exact order and parts 1–14; canonical `JoiningPledgeRecorded`, one-sided `HandoverExpired` + `SecretarySucceeded`, distinct `MemberRemoved`, T06 March 4 release, T08 Stage 3-close paid-invalid classification, all-subgroup-tiers-before-pooling, and E-3 following E-1 are present. `git diff --check` passed for the edited documentation. No contract/build/deployment/test execution is claimed.

## 22. Gas-bounded redesign addendum (December 7, 2026)

This addendum supersedes conflicting older text above. Historical measurements remain historical. Under the December 8 owner correction, the candidate acceptance ceiling is **8,000,000 gas for each contract/library CREATE transaction** and **4,000,000 gas for every post-creation whole transaction**, including initialization, bootstrap configuration, ordinary actions and maintenance. This supersedes the earlier 3M post-creation ceiling; stricter operation budgets remain non-blocking targets. All stricter operation ceilings in `docs/spec/GAS-REDESIGN-DESIGN.md` and all code-size limits remain unchanged. Creation requires capped loopback receipts and a total deployment-gas report; caller-side `gasleft()` measurements are diagnostic, not receipt-level passes.

Canonical interface deltas:

- `payPremium(uint256,uint256,uint256,bool)` replaces the refund-ID/underpay/excess ABI.
- `advance(uint256)` and truthful pending/progress views replace the no-arg catch-up path; `syncTime(uint256)` is compatibility-only.
- `withdraw()` is the selection-independent member credit pull; legacy `withdrawRefund` is compatibility-only.
- `amendClaim`, on-chain revision getters and `ClaimAmended` are removed. Private encrypted version history remains in the app.
- `whitelistClaim` binds the reviewed private bundle and authorization deadline; three unique claimants maximum.
- Settlement creates pull liabilities; `claimPayout` is claimant-only, once, non-expiring.

New public events include `Advanced`, `Stage1WindowOpened`, `MaintenanceRequired`, `MemberRefundCredited`, `TerminalCreditMaterialized` and `TerminalWithdrawn`. `ClaimAmended` is retired. Indexers must derive private versions from authorized packet archives, not chain events, and must treat `Advanced`/progress plus direct reads as maintenance truth rather than assuming one transaction completes a job.

Private-data boundary: claim existence, addresses, times, money and commitments remain public. Narratives, evidence bodies, private URLs, keys and passphrases are never calldata/events. A local-only encrypted archive is not a distributed storage service; missing bytes cannot be reconstructed from hashes.

Semantic conformance remains `NOT_REVIEWED` unless a cited assertion review supports a narrower result.
