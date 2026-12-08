# TandaPay 70-Member Gas Report

Date: December 5, 2026  
Scope: version 1.0 owner limit of **70 members / 17 subgroups**.  
Base transaction cap: **16,777,216 gas**. Engineering target: **5,000,000 gas**.

All figures below are measured Solidity test-call gas unless explicitly identified as local transaction receipts. Test-call gas excludes transaction intrinsic cost; the separate local deployment record supplies actual transaction `gasLimit`, `gasUsed`, hash, block and status.

## Bootstrap page-size selection

Measured with 70 founders, 14 subgroups, 70 ranked successors and 24 calendar months. Each founder page contains four records; the transaction grouping below is 1–4 pages. No multicall or wrapper combines pages.

| Founders per transaction | Pages per transaction | Worst measured batch gas | Fits 16,777,216 cap | Fits 5M target |
| ---: | ---: | ---: | :---: | :---: |
| 4 | 1 | 866,815 | PASS | PASS |
| 8 | 2 | 1,680,329 | PASS | PASS |
| 12 | 3 | 2,494,074 | PASS | PASS |
| **16** | **4** | **3,302,919** | **PASS** | **PASS** |

**Selected layout:** four founders per page, four pages (16 founders) per transaction. It is the largest measured option and remains below the 5M target.

## Bootstrap writes

| Write | Worst measured gas | Cap | 5M target |
| --- | ---: | :---: | :---: |
| `beginBootstrap` | 2,111,680 | PASS | PASS |
| `applyBootstrapPages` (4 pages / 16 founders) | 3,302,690 | PASS | PASS |
| `activateBootstrap` | 815,194 | PASS | PASS |

## Fully-active 70-member long-history suite

The suite starts with all 70 members active in 14 subgroups of five, pays initialization premiums for all 70, runs 36 months of premiums with one missed member per month, creates shortfalls and overpayment refunds, files a co-claim, whitelists it, and processes Stage 3. Every external write is checked against the Base cap.

| Write | Worst measured gas | Cap | 5M target / exception |
| --- | ---: | :---: | :---: |
| Initialization premium | 330,283 | PASS | PASS |
| Ordinary premium after long history | 13,414,093 | PASS | Documented measured exception: 14,000,000 |
| Monthly `syncTime(64)` | 1,759,556 | PASS | PASS |
| Co-claim filing | 405,085 | PASS | PASS |
| Claim whitelist | 328,788 | PASS | PASS |
| Stage 3 catch-up | 5,253,110 | PASS | Documented measured exception: 6,000,000 |

### Documented exceptions

1. **Mature ordinary premium — 13,414,093 gas.** At 70 active members and 36 months of history, cold-history reads dominate `payPremium`. This is below the binding 16,777,216 cap but above the 5M engineering target. The gas suite permits up to 14,000,000 only for this measured case and fails above that exception.
2. **Stage 3 catch-up — 5,253,110 gas.** The 70-member claim-settlement catch-up is below the binding cap but above the 5M target. The gas suite permits up to 6,000,000 only for this measured case and fails above that exception.

No ordinary write in the table above exceeds 16,777,216 gas. The separate full-suite no-arg `syncTime()` exception is disclosed in the claim-fix section below.

## Additional 70-member scenarios

`test/contract/FullCommunity.t.sol` runs fully-active 70-member scenarios for smooth and automatic secretary succession, emergency succession, fracture/recovery, and termination with a whitelisted claim open. `test/contract/Bootstrap.t.sol` also runs a mixed 4/6-member subgroup layout at 70. The randomized invariant handler ran 256 invariant runs / 128,000 calls with zero handler reverts and conserved `B = U + S + Q + L + X`.

## Local transaction receipts

Actual Anvil receipts are in `review/bootstrap-receipts-70.json` and `deployments/31337/Local-Bootstrap-70.json`:

| Write | Actual gas used | Transaction gas limit | Cap |
| --- | ---: | ---: | :---: |
| `beginBootstrap` | 2,036,842 | 2,978,881 | PASS |
| Largest `applyBootstrapPages` batch | 3,286,346 | 4,806,280 | PASS |
| `activateBootstrap` | 791,098 | 1,156,980 | PASS |
| Largest setup transaction (Claim library CREATE) | 5,224,660 | 7,216,561 | PASS |
| Largest TestToken distribution | 68,025 | 68,025 | PASS |

The deployment tool asserts every broadcast setup transaction and every TestToken mint gas limit is at or below 16,777,216 before writing `transactionCapEnforced: true`. RPC verification passed for bytecode, identity, token, 24 calendar months and bootstrap phase `ACTIVATED` with 70 founders, 14 subgroups, 70 successors and 37/37 pages.

## Claim-fix working-tree measurements (not deployed)

`forge test --gas-report` after FIND-02/03/04 and next-period whitelist changes: **64 passed, 0 failed** across 11 suites.

| Write | Worst measured gas | Cap | Target / exception |
| --- | ---: | :---: | :---: |
| `beginBootstrap` | 2,112,926 | PASS | PASS |
| Largest page batch | 3,302,800 | PASS | PASS |
| `activateBootstrap` | 837,249 | PASS | PASS |
| Initialization premium | 330,349 | PASS | PASS |
| Mature ordinary premium | 13,414,159 | PASS | 14M documented exception |
| Monthly `syncTime(64)` | 1,759,712 | PASS | PASS |
| No-arg `syncTime()` — worst observed full-suite call | 19,568,612 | **FAIL** | Unsafe as one transaction; use bounded recovery |
| `syncTime(uint256)` — worst observed full-suite call | 11,076,190 | PASS | PASS |
| Co-claim filing with admission/revision metadata | 682,021 | PASS | PASS |
| Exact-version whitelist | 471,959 | PASS | PASS |
| Stage 3 catch-up | 5,254,003 | PASS | 6M documented exception |

### Sync gas disclosure and bounded recovery

The no-arg `syncTime()` workflow has a worst observed full-suite measurement of **19,568,612 gas**, above the 16,777,216 Base cap. The implementation internally limits one call to 32 transitions, but that does not make every caller-facing no-arg catch-up safe as a single transaction. The earlier statement that no measured write exceeded the cap was incomplete and is corrected here.

`testNoArgSyncMeasurementAndBoundedRecoveryConverge` verifies the supported recovery workflow: repeated `syncTime(1)` calls stay individually under the cap, drain all pending transitions, conserve the ledger, and converge to the same period/state/overlay/accounting fingerprint as the no-arg branch. In the dedicated regression scenario the no-arg call measured 7,108,417 gas and bounded recovery used at most 6,992,273 gas per step across 2 steps; the higher 19,568,612 figure remains the disclosed worst observed full-suite measurement.

The historical local receipts above remain valid only for baseline `93fc108`. The claim-fix working tree has not been deployed.
