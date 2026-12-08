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
