# Phase 2 completion — wallet refunds, C(k+3) queue and paid-invalid return

Status: complete; stopped for independent review. The owner's December 8 correction raises the post-creation whole-transaction ceiling to **4,000,000 gas**; CREATE remains 8,000,000 and code-size limits are unchanged.

## Implemented behavior

- No-claim returns are source-period refund records, not new aggregate credits. Records leave reusable premium escrow exactly once and remain separately backed while paged.
- Ordinary due records are paid to immutable recorded owner wallets by permissionless `sweepRefunds()`, bounded to 24 records per call. AVAILABLE is a due liability, not completion.
- Covered fracture cohorts retain `eligibleAt = C(k+3)` (source month Stage 3 close plus three scheduled boundaries). `refundQueuePosition()` exposes the remaining three-slot wait. A cohort cannot pay early while fracture continues.
- Recovery is O(1): it switches to DEFAULT, marks the sweep due, and bounded pages pay all remaining QUEUED records. No refund is stranded in a new queue and claimant-only awards are untouched.
- Paid-invalid uncovered base premiums are pushed to the recorded wallet in the classification transaction, including during fracture. Savings remain subject only to legitimate prior/final debits.
- Token failure reverts the current sweep page, including statuses and cursor; retry pays only unpaid records. No recipient skipping, alternate address, blacklist workaround or new credit fallback was added.
- Missing `C(k+3)` calendar months revert atomically with `BadCalendar`. Permissionless append can provision the month while a job is active; the caller then continues with `advance()`.
- No-claim materialization uses 12-record pages so record writes fit the transaction ceiling. Existing zero-step/cursor/gas assertions were updated to the six-page 70-member schedule, not weakened.
- Small library movement only: sweep/maturity/member-release dispatch lives in `TandaPayRoleLib`; no broad redesign, rounding change, upkeep bot or public-interface removal.

## Source identity

- Final contract SHA-256: `19615b5e0ca0b07385ec96f84cd11b73334d99813d40a2aa2e65b0d139c0b9ef`
- Generated ABI: `15585144cee9c78f719c95bb6df431876868bdb281b23e365da5882f15ee1383`
- Full hashes: `CHECKPOINT-SHA256.txt`
- Historical ReviewIndependent.t.sol remains `11f0a38a03d99595b40f8f7d1ec4305a762ed5b7d2172a52a8be89df9ad20f15`.

## Verification

- Focused defector + refund suites: **12 passed, 0 failed** (`logs/compile-defector.log`).
- Full Forge: **104 passed, 0 failed, 0 skipped** across 17 suites (`logs/full-forge.log`). All seven defector-refund regressions pass, including the 270-unit public workflow.
- VM npm: **111 passed** (`logs/npm-test.log`).
- Typecheck: passed (`logs/typecheck.log`).
- Web production build: passed (`logs/web-build.log`); existing chunk-size warning is non-blocking.
- Structural traceability: passed, 111 requirements / 33 cards / 123 functions / 52 errors / 62 community events; semantic conformance remains NOT_REVIEWED (`logs/spec-trace.log`).
- Production sizes: passed (`logs/production-sizes.log`, `logs/production-artifact-sizes.txt`). Tightest runtime margin is **45 bytes** in `TandaPayLifecycleLib`; `TandaPaySettlementLib` has 94 bytes.

## Capped 70-record loopback receipts

All used synthetic accounts on disposable chain 31337 with a **4,000,000 submitted post-creation limit** and one-step maintenance where needed. Full receipt data and logs are preserved.

### Ordinary sweep and paid-invalid (`sweep-paidinvalid-receipts-70.json`)

- 70 refund records paid in 3 outsider sweep pages: **2,823,718**, **2,772,425**, **2,542,794** gas.
- Total wallet payment: **1,200,000,060 raw**; remaining refund: **0**; audit true.
- Paid-invalid member 1 received **17,142,858 raw** in classification; savings remained **20,571,430** before and after.
- Maximum CREATE gas: **5,475,491**; maximum post-creation gas: **2,823,718**.

### Fracture queue and recovery (`fracture-receipt-70.json`)

- Real whitelisted F1 claim plus nine spread defections established fracture.
- F2 cohort 63 remained QUEUED before maturity; amount **19,672,131 raw**.
- F2 matured at `C(F5)`; member wallet received **22,201,404 raw** across due/recovery payments.
- Recovery flush: 47 calls, **44,448,640** total gas, maximum **2,677,768**.
- Claimant-only award paid remained **0** before and after; audit true; base state DEFAULT.
- Maximum CREATE gas: **5,475,491**; maximum post-creation gas: **3,057,921**.

### Mixed refund-defection (`refund-defection-receipt-70.json`)

- Member 2 had **8,571,429 raw** refund credit before defection and **0** after.
- Expected and actual same-transaction payout: **46,285,717 raw**.
- Transaction `0xa6d3f64b503014a22cbf6f184f12ac80904e36345688469dd0dcdaadfe833633`: submitted **4,000,000**, used **753,859** gas.
- Maximum CREATE gas: **5,475,491**; maximum post-creation gas: **2,528,509**; audit true.

## Remaining issues

No known correctness blocker or failed required check remains. The 45-byte runtime margin is tight but valid. Smaller historical gas targets remain non-blocking, and the separate exact-savings-allocation policy question remains unresolved and untouched. No commits, pushes, public deployments, real funds, Windows synchronization, Communities migration or adopted-artifact changes were performed.
