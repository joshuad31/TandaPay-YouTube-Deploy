# Current owner amendment — December 8, 2026

Read /home/sandbox/workspaces/TandaPay Stepfun Architecture/Key-Refund-Upgrade-2026-12-08/OWNER-GAS-ADDENDUM-4M-2026-12-08.md first. The post-creation ceiling for this upgrade is now 4,000,000 gas; creation remains 8,000,000. This supersedes earlier 3M constraints. Finish verification and report remaining failures without a new redesign or lower-gas optimization loop. No time cutoff.

---

# Phase 2 — wallet refunds, three-slot fracture queue and paid-invalid savings

Final owner-requested instruction, December 8, 2026. Read START-HERE.md first. This phase follows the verified key-identity phase in this same authorized upgrade. Do not revive the older credit-based refund proposal or any time cutoff.

## Required financial behavior

The owner requires actual token payments to the recorded owner's wallet. Marking a refund AVAILABLE while the tokens remain in the contract is not completion of a refund. No member should have to claim an ordinary due refund before the premium escrow can be reused. Existing two active premium escrows remain two; pending maintenance, queued refunds, savings and claimant awards must be separately accounted liabilities, never funding for a reused premium escrow.

1. A member who paid but has no coverage for that period because the subgroup became invalid receives that period's coverage premium back immediately when paid-invalid classification is materialized. Pay the recorded wallet in the classification transaction, including during fracture. Do not wait until Stage 3 or put this uncovered premium in the fracture queue. Return the coverage base, not the savings component of the gross payment.
2. That member's savings remain in the community until the member leaves, subject to already applicable final debits for prior obligations. Paid-invalid status itself is not an exit. Preserve legitimate completed-exit/termination settlement and the verified same-transaction defector payout.
3. Refunds earned with coverage during a fracture epoch enter the three-slot queue. Otherwise pay them to their owners' wallets when due. Becoming paid-invalid later must not reclassify an earlier covered-period refund or erase its source/age.
4. While fracture continues, advance each existing refund cohort once per scheduled period boundary. The oldest slot pays its owners' wallets; later slots advance; newly due covered refunds enter the first slot without aging twice at the same boundary. A refund entering at C(k), the source period's Stage 3 close, pays at C(k+3) at the latest, or earlier if recovery/qualified exit releases it. C(k+3) is stage3End of the month three after the source month. Thus the period-1 refund exits at the end of period 4. This replaces TIME-04's older day-1 maturity. Refer to the later premium payment window having closed, not to every member having paid it.
5. When the community exits the fracture epoch, pay ALL remaining queued refunds to their recorded wallets. Do not merely flush them into AVAILABLE credit. Preserve the refund owner's original identity and eligibility, and preserve the approved allocation of rounding residue to the appropriate active escrow and terminal remainder exception.
6. Anyone may trigger due refund payments to recorded owners. Caller and recipient are separate: the caller cannot select another recipient, redirect the money, accelerate a still-queued refund, withdraw savings prematurely or force a claimant award reserved for claimant-only collection.
7. Provide permissionless bounded refund-sweep maintenance for outstanding due refunds. It must be callable when refunds are due, including on the community-local 25th, so the secretary, delegate or any member can clear remaining due refunds. The 25th is a fallback maintenance occasion, not a new hold until that date. Include a usable CLI/UI invocation and progress/remaining-balance reads; do not implement an operating keeper in this assignment. A self-hosted helper can invoke it later. Check that sweeps cannot bypass queue maturity, final debits, claimant-only collection or still-active escrow obligations.
8. A paid or queued amount must not remain counted in the reusable premium escrow. Remove/reclassify liabilities exactly once; do not make a zero escrow appear funded by its old refunds. During paged work, unresolved payments must remain visible and fully backed. The total contract token balance need not be zero because other legitimate liabilities remain. Tests must check each compartment and real wallet deltas, not just conservation.

## Recovery and paid-invalid causes

Use the owner's rolling completed-period window, with explicit epoch numbering:

| Current epoch period | Earlier periods examined |
| --- | --- |
| 1, 2, 3 | Do not exit yet |
| 4 | 1, 2, 3 |
| 5 | 2, 3, 4 |
| 6 | 3, 4, 5 |
| 7 | 4, 5, 6 |

Any unpaid-invalid loss in the examined window prevents recovery. Preserve the owner's independently stated rule that defections reset recovery as well. A graceful exit does not reset it. Paid-invalid classification is a consequence, not a second independent loss to count: record the underlying unpaid-invalid/defection once. The initial trigger starts the fracture epoch; do not count it again when delayed maintenance materializes it. Do not silently discard defection resets because the owner's example listed unpaid-invalid losses.

Use scheduled effective periods and timestamps. Distinguish the current calendar/coverage period, the source period whose Stage 3 is closing, and the epoch labels. They are not interchangeable. Explain the actual first eligible recovery boundary in the tests using a concrete date table and the rolling windows above. Do not add another waiting period after the required clean window.

A member can become paid-invalid after having paid when a subgroup-mate fails to pay, or a subgroup-mate later defects after premiums for the following period were paid. Cover that latter edge case. Do not invent a paid-invalid member who was unable to pay because the subgroup had already become invalid before payment. Preserve normal subgroup formation/assignment and payment eligibility. Do not remove legitimate historical liabilities when classifying the affected period.

## Token-transfer behavior selected by owner

Use normal atomic token-transfer failure behavior. If a transfer fails, the affected transaction/batch reverts; it must not mark a refund paid, destroy credit, drop the liability, advance its cursor or make the same funds available to another escrow. Correctly completed earlier transactions remain completed. Ordinary retry must not duplicate them.

No blacklist-specific detection, recipient skipping, alternate-address recovery, token replacement or new withdrawable-credit default is requested. The owner accepts that token rejection can prevent the affected operation from completing. Report the actual failed call if this happens; do not reopen that policy choice or redesign around a hypothetical blacklist. Retain existing conventional-token and reentrancy checks. Claimant-only awards remain governed by their separate rule and are not automatically swept.

## Implementation scope and preservation

Work only in /home/sandbox/workspaces/TandaPay YouTube Deploy, reading applicable AGENTS.md. Record HEAD/origin/full status and hashes; preserve all uncommitted/newer work and phase 1. Baseline before this upgrade was contract SHA-256 01ef2d34bbc9ec58b50969e5861c5036425dbb08897e2df201e9b370c7873b35 with the verified aggregate-defector-refund correction. Do not reset to that hash after phase 1. Do not import Windows Git metadata or synchronize Windows.

Keep paged maintenance. Snapshot the source/epoch, coverage cohort, financial inputs and disposition needed for consistent pages. Check refund/recovery ordering so no refund becomes stranded in a fresh queue after a recovery flush. Preserve totalPendingReturns and all refund/savings/escrow totals exactly once. Late processing and replay cannot alter scheduled maturity or advance a cohort twice.

Audit and minimally correct the changed classification, maturity, recovery, exit, payment and sweep paths. Do not forbid a necessary helper correction. Keep public reads truthful in intermediate job states. Provide a bounded calendar-provisioning and continuation path when a future maturity month is absent, including append's own synchronization; show a real sequence rather than claiming permissionless append means the month always exists.

Fracture gas is NOT an optimization project. Required: each changed fracture transaction fits the 4M whole-transaction cap and a 70-record community has finite, permissionless technical progress to its financially justified recovery or termination, provided callers submit the necessary transactions and the token accepts required transfers. Limit the bounded-work audit to changed paths; preserve existing regressions. No unrelated lower-gas targets, broad aggregate rewrite, keeper, new allocation/rounding rule, membership-cap change or other application backlog.

If small movement among existing libraries is necessary to meet actual size limits, document it and preserve behavior. Do not expand into a broad redesign. Do not erase liabilities, truncate supported history or invent credit expiry to meet gas limits.

## Required tests and capped receipts

Preserve original ReviewIndependent.t.sol unchanged under review/defector-refund-fix/original-regressions/, SHA-256 11f0a38a03d99595b40f8f7d1ec4305a762ed5b7d2172a52a8be89df9ad20f15. Activate only relevant focused tests. Preserve the original economic reproduction; explicitly document policy-date and wallet-payment assertion changes rather than calling them interface-only adaptations. No skipping/reversing assertions to hide failures.

- Use a real whitelisted trigger claim and eligible defections to establish F1. Subsequent no-claim periods supply refund cohorts; do not require F1 to be simultaneously claim-paying and a fully returned no-claim escrow.
- Test no further loss, a later reset, genuine successful recovery and genuine termination, each through public calls with sufficient valid subgroups/funding for the intended outcome. For the extended example use a quit in F3 and otherwise clean F4/F5/F6. Show F2 refund payment at C(F5) while fracture is still active; determine recovery from the owner's rolling-window table and show all remaining due/queued cohorts paid then. Label actual current-period versus closing-period dates explicitly; do not hardcode incompatible epoch labels merely to obtain a pass.
- Test source refund not paid before its three-slot maturity, paid on maturity while fracture continues, all queue paid on recovery, repeated fracture epochs, exact before/at/after boundaries, delayed processing and repeated/tiny maintenance calls.
- Test paid-invalid after payment from nonpayment and subsequent defection: uncovered premium reaches its wallet in the classification transaction, even during fracture, while savings stay. A member without a valid subgroup cannot manufacture an earlier premium payment to fake this setup.
- Test later held-release/sweep/recovery cannot repay that premium; prior covered queues keep their original age; regrouping does not duplicate/refund savings. Preserve legitimate final-debit exit and termination settlement.
- Test recovery windows/reset causation and graceful exits; use appropriate public exit paths. Do not count paid-invalid classification itself as an additional reset.
- Test permissionless sweep by a nonmember/ordinary member/secretary, forced payouts to recorded owners, unchanged claimant-only awards, and no redirect, queue acceleration or premature savings withdrawal. Exercise the 25th and demonstrate it does not delay earlier eligibility.
- Test emptying/reusing each logical premium escrow over successive periods with unpaid claimant awards, queued refunds and savings separately backed. A due but incomplete maintenance payment cannot become next-period coverage funding. Verify wallet balance deltas, contract balance deltas, per-member/escrow balances, job cursor/progress and auditLedger after every transaction/page.
- Test failed token transfer rolls back all current-batch changes; a later successful retry pays once. Do not invent recipient-isolation behavior contrary to the selected atomic policy.
- Preserve and rerun all seven defector-refund regression/coverage tests. Run focused/relevant/full Forge tests and production sizes; run VM npm tests, typecheck and web build for changed UI/ABI/adapters/tooling. Report baseline unrelated failures separately.
- Obtain capped loopback receipts at 70 records for fracture enqueue, oldest-slot payout, recovery flush, paid-invalid wallet return, due-refund sweep and changed mixed refund-defection paths. Report submitted limit and actual gas separately, total calls/gas/payer, and real payout/remaining-liability values. Mandatory caps: 8M creation, 4M post-creation. Smaller operation budgets remain non-blocking targets.

Update current Deploy specs, matrix/UI/traceability/decision log for the actual owner rules, retire old credit-as-completed-refund and Stage 3 hold descriptions, and explain the C(k+3) replacement for TIME-04. No invented five-period claim waiting restriction. Preserve historical evidence and adopted artifacts; do not change the Communities repository/runtime.

## Continuation and completion

No elapsed-time cutoff or repeated permission request. Save this file verbatim to review/refund-queue-paidinvalid-fix/ASSIGNMENT.md. Handoffs must retain the exact instruction plus current source identity, work, commands/results and remaining checks. Continue this phase through verification after context changes. Save durable logs and a completion report, then return for independent review as START-HERE.md specifies.

No commits, pushes, public/testnet/mainnet deployments, real funds, Windows synchronization, other-repository changes or adopted charter/pledge edits. Disposable loopback-only EVM testing with synthetic accounts is allowed. A concrete technical failure must be reported with the actual reproduction; elapsed time or a superseded draft is not a blocker.
