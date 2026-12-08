# Defector-refund fix — completion report

Date: 2026-12-08
Scope: aggregate refund credit omitted from the same-transaction defector payout. No rounding, public-interface, paging, upkeep-helper, claimant-award, or allocation-priority changes.

## Result

The reproduced public-protocol workflow now returns all **270 units** in `defect()` and leaves **0** refund credit collectible afterward. The focused suite also proves exactly-once behavior for aggregate-only, record-backed-only, mixed, and zero-credit cases; duplicate withdrawal rejection; transfer-failure atomic rollback/retry; and token/ledger conservation.

The production contract was not modified in this resumed context. Its SHA-256 remains the predecessor's partial-fix hash: `01ef2d34bbc9ec58b50969e5861c5036425dbb08897e2df201e9b370c7873b35`.

## Helper review

`TandaPayMemberLib._drainMemberRefundsImpl`:

1. Walks the member's HELD, QUEUED, and AVAILABLE record-backed refund lists and moves each record to PAID, adding its amount once to the returned total.
2. Reads `_memberAggregateRefundTotal[id]`, adds it once to the total, clears it, and subtracts it from both member and global AVAILABLE refund totals.
3. `defect` assigns that result to `v.other`; `v.total` includes `v.other` in the immediate `_push`.
4. `defect` finishes with `_assertLedger`. A failed/short token transfer reverts the entire transaction, including aggregate clearing and refund status changes.

The separate claimant-award collection path was not changed.

## Changed files in this task

- `contracts/TandaPay.sol` — existing partial helper fix, reviewed and retained unchanged.
- `test/contract/ReviewDefectionRefund.t.sol` — retained the two original regressions and added five coverage tests plus an explicit duplicate-withdrawal assertion. Final SHA-256: `bd086df426dc32f7e01338e363bd9eef512ed5e1fc7bb97afbe8d175a7028129`.
- `tools/gas-workload-receipts.mjs` — added the loopback-only `refunddefection` scenario. Existing scenarios were retained. Final SHA-256: `3273940486e5a260bfd53b763ce3e4356096f598784cf73a233cba0f7457ab1b`.
- `review/defector-refund-fix/` — preserved assignment/original regression and added verification logs, capped receipt JSON, and this report.

Fixture adaptation: the original focused storage fixture still omits only the unused `startReturn`/`advance` methods. The added coverage harness calls the real linked member/lifecycle libraries and uses the existing adversarial TestToken profiles. No original economic setup or assertion was weakened.

## Before / after regressions

Predecessor evidence is preserved in `logs/focused-before.log` and `logs/focused-after.log`.

- Before helper fix: **0 passed / 2 failed**. Protocol workflow pushed 220 instead of 270 and left 50 AVAILABLE; storage fixture pushed 300 instead of 350 and left 50.
- After helper fix (predecessor): **2 passed**.
- Resumed final focused run: **7 passed / 0 failed / 0 skipped**. The public workflow logged expected 270, actual 270, refund left 0.

Focused coverage tests:

- `testDefectionPushIncludesExistingAggregateRefund`
- `testProtocolDefectionPushIncludesUnusedRefundAfterCRDecrease`
- `testAggregateOnlyRefundIsIncludedOnce`
- `testRecordBackedOnlyRefundsAreIncludedOnce`
- `testMixedAggregateAndRecordBackedRefundsAreIncludedOnce`
- `testZeroAggregateAndZeroRecordsStillPaysOwnFunds`
- `testTransferFailureRollsBackAggregateAndRecordCredits`

## Commands and results

Foundry binary: `/home/sandbox/.foundry/bin/forge` (not on the shell PATH).

1. `/home/sandbox/.foundry/bin/forge test --match-contract ReviewDefectionRefundTest -vv`
   - Exit 0; **7 passed, 0 failed**.
   - Log: `logs/focused-coverage.log`; exit code: `logs/focused-coverage.exit`.

2. `/home/sandbox/.foundry/bin/forge test --match-path 'test/contract/{Settlement,TandaPay,DeadlineAntiGriefing,GasBoundedFeatures,Invariants}.t.sol' --match-test 'Defect|Refund|Withdraw|Transfer|Ledger|Accounting|CRChange' -vv`
   - Exit 0; **10 passed, 0 failed**, including 256 randomized invariant runs / 128,000 calls.
   - Log: `logs/relevant-existing.log`; exit code: `logs/relevant-existing.exit`.

3. `/home/sandbox/.foundry/bin/forge test`
   - Exit 0; **96 passed, 0 failed, 0 skipped** across 16 suites.
   - No unrelated baseline failures were observed.
   - Log: `logs/full-forge.log`; exit code: `logs/full-forge.exit`.

4. `/home/sandbox/.foundry/bin/forge build --sizes`
   - Exit 0; production runtime/initcode limits pass.
   - Log: `logs/production-sizes.log`; exit code: `logs/production-sizes.exit`.
   - Supplemental artifact measurements: `logs/production-artifact-sizes.txt`.

5. `SIZES=12 SCENARIOS=refunddefection OUTPUT=review/defector-refund-fix/capped-refund-defection-receipt.json node tools/gas-workload-receipts.mjs`
   - Disposable Anvil chain ID 31337, loopback only; node stopped afterward.
   - Exit 0; audit true, no failed transactions.
   - Log: `logs/capped-refund-defection-receipt.log`; exit code: `logs/capped-refund-defection-receipt.exit`.
   - Full receipt data: `capped-refund-defection-receipt.json`.

## Production size results

| Contract | Runtime bytes | Runtime margin to 24,576 | Initcode bytes | Initcode margin to 49,152 |
|---|---:|---:|---:|---:|
| TandaPay | 23,108 | 1,468 | 24,191 | 24,961 |
| TandaPayLifecycleLib | 24,359 | 217 | 24,394 | 24,758 |
| TandaPayMemberLib | 23,879 | 697 | 23,914 | 25,238 |
| TandaPayClaimLib | 23,364 | 1,212 | 23,399 | 25,753 |
| TandaPaySettlementLib | 24,274 | 302 | 24,309 | 24,843 |
| TandaPayRoleLib | 13,784 | 10,792 | 13,818 | 35,334 |
| TandaPayViewLib | 12,631 | 11,945 | 12,665 | 36,487 |
| TandaPayBootstrapLib | 13,476 | 11,100 | 13,510 | 35,642 |

All limits pass. `TandaPayLifecycleLib` has the tightest runtime margin at 217 bytes; no redesign was attempted.

## Capped loopback receipt

Transaction: `0xdc9c601cd2d7ee5c964c0a9ea91ebab0e99f52ce8d984a2f76b27ddbf5e10e55`

- Function: `defect`
- Status: success
- Submitted gas limit: **3,000,000**
- Actual receipt gas: **635,076**
- Refund credit before: **50,000,000 raw = 50 units**
- Expected payout: **270,000,000 raw = 270 units**
- Actual payout: **270,000,000 raw = 270 units**
- Refund credit after: **0**
- Ledger audit after: **true**
- Maximum creation gas in the run: **5,368,041** (below 8,000,000)
- Maximum non-creation gas in the run: **2,483,196** (below 3,000,000)

Historical context remains visible: earlier defection was 631,160 gas against a 300,000 non-blocking target; the corrected receipt is 635,076, still above that smaller target but well below the mandatory 3M ceiling. The historical Stage 3 step was 2,305,611 against an 800,000 non-blocking target; it was not rerun solely for that unrelated miss.

## Preservation / unresolved issues

- Assignment SHA-256: `dcab0a0fe9562c7e3e21920899c461bf5482b3748f88742f47ff10b973bdddae`.
- Original regression SHA-256 remains the required `11f0a38a03d99595b40f8f7d1ec4305a762ed5b7d2172a52a8be89df9ad20f15`.
- No commits, pushes, public/testnet/mainnet deployments, real funds, Windows synchronization, Communities migration, or adopted-artifact changes.
- No known correctness blocker or failed required check remains. The 300,000 defection gas target remains a non-blocking optimization target; the owner's separate exact-savings-allocation policy decision remains unresolved and untouched.

Stopped for independent review.
