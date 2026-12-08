# Resume the defector-refund task — owner correction, December 8, 2026

The owner expressly rejects the timer that stopped this assignment. All three-hour/five-hour cutoffs and timeout-based authorization gates in earlier copies of this assignment, starting prompts and handoffs are revoked. There is no replacement elapsed-time limit. This correction supersedes conflicting older task text, even if that text was previously required to remain verbatim. Do not ask again for permission to disregard those cutoffs.

Read the corrected ASSIGNMENT.md and HANDOFF.md under /home/sandbox/workspaces/TandaPay YouTube Deploy/review/defector-refund-fix/. Continue from the existing partial fix; do not restart or overwrite it. The corrected package assignment is also at /home/sandbox/workspaces/TandaPay Stepfun Architecture/Defector-Refund-Fix-2026-12-07/STEPFUN-REVIEW-FIX-PROMPT.md.

The inspected partial contract SHA-256 is 01ef2d34bbc9ec58b50969e5861c5036425dbb08897e2df201e9b370c7873b35, and focused test SHA-256 is 4e431e58921ed99f81f9718947dc3567c65df0ee184c6c0aa12047c4374bbe17. Preserve newer work if identities have since advanced. Previous logs report 0/2 passing before the correction and 2/2 after, with the public workflow returning 270 and zero credit left. These are predecessor results, not a substitute for the remaining checks.

Complete the outstanding verification now within this same task:

1. Review the existing aggregate-credit change for exactly-once clearing/debiting and correct same-transaction payout. This review is part of your work; do not wait for outside review before running the remaining checks.
2. Verify aggregate-only, record-backed-only, mixed and zero-aggregate cases, duplicate collection prevention, transfer-failure rollback and ledger conservation.
3. Run the relevant existing defection/refund/transfer tests and standard Forge suite, distinguishing unrelated baseline failures.
4. Run the production size check.
5. Obtain the capped loopback defection receipt, reporting submitted gas limit separately from actual gas used.
6. Save logs and the completion report, then return for independent review.

Make only any corrections necessary for this defector-refund task to pass its checks. No broad redesign, rounding change, upkeep-helper implementation or unrelated bug fixes. Retain mandatory 8M creation/3M post-creation and code-size limits; smaller gas targets remain non-blocking. Preserve source/tests across contexts and continue the outstanding task after handoff. Stop for a concrete technical blocker or completion, not because elapsed time exceeded an old cutoff. No commits, pushes, public deployments, real funds, Windows synchronization or adopted-artifact changes.


--- Corrected assignment, verbatim ---

# StepFun assignment: return aggregate credits during defection

This is a prepared local assignment for Joshua to deliver/invoke. Saving it does not start StepFun. Once invoked, this exact assignment defines the execution scope; older broad redesign prompts do not expand it.

## One task and acceptance result

Fix the omission of aggregate refund credit from the same-transaction defector payout. The reviewed public-protocol workflow has 270 units of own refundable funds, but defect() returns 220 and leaves 50 AVAILABLE. The required result is 270 returned in that transaction, zero of that credit left behind, and no duplicate collection afterward. Money must remain correctly accounted for.

The reviewed defect() calls _drainMemberRefundsImpl, which drains record-backed refunds but omits _memberAggregateRefundTotal. Inspect the current implementation before choosing the smallest correct fix. Consume each entitled aggregate and legacy credit once; preserve the separate claimant-award collection rule and existing financial allocation priorities.

Keep the bounded/paged architecture and public interfaces. No rounding change, architecture optimization, upkeep-helper implementation or unrelated bug fix belongs in this assignment. The owner has not approved exact savings allocation throughout; that policy decision is separate and pending. Preserve the current rounding implementation during this isolated repair without describing the policy discrepancy as resolved.

## Repository and baseline

Work only in the canonical VM checkout /home/sandbox/workspaces/TandaPay YouTube Deploy. Read its applicable AGENTS.md instructions. Record HEAD, origin, full uncommitted status and contract SHA-256 before editing; preserve newer work. The reviewed contract SHA-256 is 257d842fd87b3fe576075fbdc44f3d81bf2c3718dd288f7b9542d37123241c48. If it differs, inspect whether this defect remains and adapt the fixture honestly; do not reset or overwrite newer work.

Windows and VM copies are independent. Windows Deploy was repaired/pushed at dab321654b22204c57ec596cc8867431325b3f22, preserving the reviewed candidate tree. Do not synchronize Windows, change other repositories, or revive older task prompts.

## Preserve and activate the relevant regressions

The durable delivery folder is /home/sandbox/workspaces/TandaPay Stepfun Architecture/Defector-Refund-Fix-2026-12-07. Read this assignment from STEPFUN-REVIEW-FIX-PROMPT.md there and obtain ReviewIndependent.t.sol beside it, SHA-256 11f0a38a03d99595b40f8f7d1ec4305a762ed5b7d2172a52a8be89df9ad20f15. A matching Windows original is preserved under C:/Users/joshu/Desktop/TandaPay development/Gas-redesign-return-review-2026-12-07/ReviewIndependent.t.sol. Do not depend on Windows access or /tmp surviving. If the delivered regression source is unavailable or its hash differs, request the verified original rather than inventing a passing substitute.

Preserve the complete original under review/defector-refund-fix/original-regressions/ReviewIndependent.t.sol in the VM checkout, verify its hash, and retain it as review evidence outside normal test discovery. It contains five expected-failing tests covering three distinct defects; do not import that complete test contract into the active suite for this assignment.

Add a focused test/contract/ReviewDefectionRefund.t.sol containing the two defection regression assertions and the necessary fixtures from the original: testDefectionPushIncludesExistingAggregateRefund and testProtocolDefectionPushIncludesUnusedRefundAfterCRDecrease. Preserve their economic setup and assertions. Record any interface-only fixture adaptation. Show these failing before the fix and passing afterward. Also verify aggregate-only, record-backed-only and mixed credits, zero aggregate credit, no duplicate withdrawal, atomic rollback on transfer failure, and ledger conservation using meaningful existing tests where available. Do not reverse, skip or weaken tests to hide a failure.

## Gas, size and verification

Mandatory ceilings remain 8M per creation transaction and 3M per post-creation transaction. Smaller operation budgets are non-blocking targets. Historical receipts measured defection at 631,160 versus its 300,000 target, and a Stage 3 step at 2,305,611 versus its 800,000 target. Keep these visible, but do not expand this assignment to meet them or rerun unrelated scenarios solely for those misses. Measure the corrected defection path with a capped loopback receipt, reporting submitted limit and actual receipt gas separately.

Rerun the focused regressions, relevant existing defection/refund/transfer tests, standard Forge suite and production size check. Respect actual runtime/initcode limits; do not silently undertake a broad library redesign if size becomes a blocker. Report any failed or unexecuted checks accurately. List baseline unrelated failures separately rather than fixing them here. Run extra TypeScript or other suites only if the change affects those surfaces.

## Continuation, handoff and completion checkpoint

Owner correction, December 8, 2026: all earlier three-hour/five-hour stopping rules for this assignment are revoked. There is no elapsed-time cutoff. Preserve checkpoints for continuity, but do not halt implementation or verification merely because time has passed, an earlier context stopped, or a previous checkpoint says timeout. Continue this one task through the required verification without requesting renewed authorization. Do not start another assignment automatically or expand this task's scope.

Preserve the current partial fix, focused tests and logs. Save this corrected prompt verbatim as review/defector-refund-fix/ASSIGNMENT.md. If a new context is needed, write review/defector-refund-fix/HANDOFF.md with this corrected prompt quoted word for word, followed by source identity, changes, exact commands/results, remaining work and the current continuation point. A summary supplements the exact assignment; it does not replace or broaden it. The successor must read both files and continue the remaining checks without treating an old timeout as a blocker. Review the helper change as part of this verification; external independent review is requested after completing the assignment, not as a permission gate before running the outstanding checks.

On completion, report changed files, before/after regression outcomes, standard-suite results, size results, capped receipt and unresolved issues, with durable logs under review/defector-refund-fix/. Then return for independent review. If a concrete technical blocker prevents further progress, report the specific failure and evidence; elapsed time alone is not a blocker. No commits, pushes, public/testnet/mainnet deployments, real funds, Windows synchronization, Communities runtime migration or adopted charter/pledge changes. Disposable loopback-only EVM testing with synthetic accounts is allowed; preserve existing operational chains and records.

--- COMPLETION ---
Verification completed on 2026-12-08. See COMPLETION-2026-12-08.md and logs/ for exact commands and evidence. Focused 7/7 passed; relevant existing 10/10 passed; full Forge 96/96 passed; production size check passed; capped loopback defect paid 270 units, left 0 credit, submitted 3,000,000 gas and used 635,076. No known correctness blocker remains. Stopped for independent review.
