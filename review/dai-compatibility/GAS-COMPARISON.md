# DAI-scaled gas measurements

All final receipts use the labelled 18-decimal `DaiTestToken` on fresh loopback chain 31337 with synthetic accounts. Submitted caps are 8,000,000 for creation and 4,000,000 for post-creation calls.

## Final capped results

| Workload | Transactions | Total gas | Max post-creation gas | Result |
|---|---:|---:|---:|---|
| Creation/library deployment | 10 | 36,413,076 | 5,475,491 creation | PASS |
| 70-member refund sweep | 458 | 95,879,329 | 2,823,718 | PASS; 3 pages, 1,200.00000000000000006 DAI paid |
| 70-member paid-invalid | 209 | 31,238,876 | 778,468 | PASS; 17.142857142857142858 DAI returned |
| 70-member fracture queue/recovery | 1,396 | 328,144,631 | 3,057,921 | PASS; 22.201405152224824355 DAI paid, claimant award unchanged |
| 12-member refund/defection | 154 | 29,303,397 | 2,574,011 | PASS; 270 DAI pushed once |

Every recorded receipt status matched its expected status and every submitted gas limit was within the applicable cap.

## Comparable six-decimal baseline

The valid 70-member baseline is `baseline-sixdecimal-receipts-70.json` (SHA-256 `647dafde0485aefd50459f5075a8f581d3702520064b691f9d38ed3b5e10f708`). It uses the same prior production source with six-decimal raw amounts representing the same human DAI-scale economics after multiplying raw values by `10^12`.

- 70-member creation gas is unchanged: **36,413,076** in both builds.
- The three `sweepRefunds()` pages have identical gas: **2,823,718 / 2,772,425 / 2,542,794**. These calls contain no amount argument.
- Across 283 matching successful non-`advance` refund-sweep calls, the three no-amount sweep calls are exact; 140 approvals use **60 more gas**, 140 payments use **48 more gas**, for a total **+15,120**.
- Across 136 matching successful non-`advance` paid-invalid calls, each uses **60 more gas** (total **+8,160**).
- Calldata length is unchanged. The new harness records byte composition: a representative approval is 68 bytes with 33 nonzero bytes, and a representative `payPremium` is 132 bytes with 16 nonzero bytes. The old harness did not record zero/nonzero byte counts, so the report does not invent them; the measured uniform delta is consistent with calldata byte-content gas and is not treated as a fixed integer-size surcharge.

Scenario totals are not directly compared because the final DAI run uses `ADVANCE_STEPS=1` while the baseline batches four steps. The older 12-member defector receipt also predates the final prior source and is labelled non-comparable; only its raw workflow is retained as historical evidence.

## Separate gas-reserve failure preserved

The initial DAI 70-member run with `ADVANCE_STEPS=4` failed at `fracture-queue-70:close-5:advance-11`:

- transaction `0x8797f062cecb2b358b0dbe6774fa18eda6db312808b649956d21cadca9312b5d`
- submitted limit 4,000,000; used 3,927,571; reverted
- exact pre-state estimate: **8,301,327** gas

This is the separately assigned advance gas-reserve repair. It was not changed in this DAI task. The final receipt run completes the same scenario with one maintenance step per transaction; maximum observed post-creation gas is 3,057,921.
