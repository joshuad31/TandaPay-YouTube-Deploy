# Owner amendment — 4M post-creation ceiling; finish verification

December 8, 2026. Joshua explicitly selected:

> Raise the project ceiling to 4M and finish verification; report any remaining failure without starting another redesign.

This is the latest subject-specific owner instruction for the current key/refund upgrade. It supersedes every 3,000,000-gas post-creation acceptance requirement in the delivered package, repository assignments, handoffs, tests/harness assumptions and earlier gas-authority text for this upgrade. Do not ask again for permission to apply it.

## Limits

- Post-creation whole-transaction ceiling: **4,000,000 gas**, including bootstrap, ordinary operations, refund sweeps and all maintenance/fracture paths.
- Contract/library creation ceiling remains **8,000,000 gas**.
- Runtime/initcode size limits and all financial, signing, refund timing, coverage, recovery, accounting and bounded-progress rules remain mandatory.
- All smaller per-operation gas budgets, including the old 3M post-creation target, are non-blocking optimization targets. Report them honestly; do not refactor solely to meet them.
- Base's published per-transaction maximum is a separate network limit, not this project budget. Official reference checked for this amendment: https://docs.base.org/specifications/transactions/throughput-and-limits (16,777,216 gas maximum). This amendment does not claim deployment or a live fee estimate.

## Finish the existing work

Preserve the current Phase 1 and Phase 2 implementation, focused tests, receipts and logs. Do not restart the upgrade, reset the VM checkout or copy Windows source over it. Inspect the latest source before proceeding; a reported recent contract hash is 283c825240cba136410e4037505cd2f9ae2834daba832e5b5403b345875b7a79, which is an observation, not a rollback target. Another agent may already have advanced it. Coordinate against that work rather than editing the same source concurrently.

1. Record current source/test/tool hashes. Let already-running verification finish rather than launching competing builds or overwriting its logs. Reuse a result only if its source binding is established and no relevant changes followed it.
2. Apply the 4M allowance to the receipt harness, submitted transaction limits and gas-only acceptance assertions where necessary. Do not change financial assertions, skip cases, hide reverts or relabel an old 3M failure as a new 4M success. No economic or broad architectural redesign is authorized.
3. Finish the remaining 70-record receipt scenarios using submitted post-creation limits no greater than 4M: refund sweep, fracture enqueue/oldest-slot payout/recovery flush, paid-invalid wallet return and mixed refund-defection paths. Run each required scenario to a recorded result; use isolated scenario runs if one failure would otherwise prevent the others from running. The reported refund-sweep setup estimate of 3,092,606 is diagnostic, not a successful receipt; obtain the actual receipt.
4. Rerun final focused/full Forge, relevant npm/typecheck/web checks and production sizes after the last relevant source change. If a new edit occurs, clearly identify which results became stale. Keep the verified defector-refund and key-identity behaviors intact.
5. Save a durable Phase 2 checkpoint and completion/verification report even if a check remains unsuccessful. Record source hashes, actual commands, exit codes, all required scenarios, submitted gas limits, actual receipt gas, failed calls, wallet/queue/accounting outcomes and size margins. Preserve historical failed receipts as evidence.
6. Return for independent review once these checks have recorded outcomes. If a required case still fails or exceeds 4M, report the exact remaining failure without starting another redesign or continuing an open-ended optimization loop. Finish unaffected checks where possible. Do not call a remaining failed or unexecuted requirement a pass.

There is no elapsed-time cutoff, new three-hour/five-hour gate or separate approval required to finish these checks. The endpoint is a complete, honestly reported verification result, not an indefinite search for lower gas.

No commits, pushes, public deployments, real funds, Windows synchronization, rounding change, upkeep-helper implementation, unrelated fixes or adopted-artifact changes. Disposable loopback testing with synthetic accounts remains allowed. Copy this amendment into current review checkpoints and quote its precedence on handoff so an older 3M instruction does not reactivate the blocker.
