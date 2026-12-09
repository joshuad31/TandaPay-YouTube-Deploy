# Claim-cure accounting completion

## Status

Scoped implementation and verification are complete enough for independent review. Implementation remains uncommitted. No commit, push, public deployment, real-fund action, or Windows synchronization was performed.

The combined 44-member public-protocol regression reproduced panic `0x11` before the fix and now passes. Final focused result: **10 passed, 0 failed**. Final full Forge: **121 passed, 2 failed**; both failures are in the separately excluded chronological/fracture-test assignment areas and are listed below.

## Root cause and transition fixed

`_finalizeMember` reserves each nondefector base in `_periodClaimLiabilities`. A defection removes that member's base and creates a shortfall. `_debitWaterfillImpl` / `_debitDefectorPoolImpl` restore savings to the claim period's unallocated balance, but settlement previously checked `balance + reserved`, marked the claim settled, and started the no-claim return path without converting the funded unpaid award balance into claimant liability. The restored funds therefore became `ESCROW_RETURN` refund credits while `claimPayout` still subtracted the full award from insufficient liability counters.

The fix adds `TandaPayViewLib._reserveFundedClaimImpl`, called once by `_settleIfFundedImpl` before `claimSettled = true` and before surplus return:

1. Derive frozen total awards with `_periodAwards`.
2. Subtract actual prior claimant payments and existing live reserves.
3. Move `min(genuinely funded period balance, remaining unpaid award requirement)` from `totalUnallocated` / period balance into `_periodClaimLiabilities` / `totalClaimLiabilities`.
4. Record the cumulative amount in the existing `Period.claimReserved` field.
5. Leave only true excess on the existing return path.

Claimant entitlements and member live totals are not increased again. Repeated settlement cannot reserve twice because `claimSettled` remains the guard. Next-period cures remain separate. No payout clamp, award reduction, disabled ledger check, storage-layout change, ABI change, compiler-setting change, or new production getter was introduced.

The helper was placed in the existing View/award-freezing library to keep Settlement under the EIP-170 limit. A redundant internal liability accessor was removed and its two internal reads now use the same mapping directly; the public ABI accessor remains unchanged.

## Baseline reproduction

Evidence: `logs/baseline-44-combined.log`.

The durable regression in `test/contract/ClaimCureAccounting.t.sol` used real bootstrap, 44 initialization payments, 44 April premiums, claim filing/whitelisting, 44 May premiums, member 18 defection, bounded Stage 3 maintenance, and claimant collection. Against baseline source it reached `claimPayout` and failed with:

```
[FAIL: panic: arithmetic underflow or overflow (0x11)]
test44MemberCombinedDefectionSavingsCureThenLiveClaimantCollection()
```

Earlier fixture-only attempts and their traces are preserved separately; they are not presented as the baseline accounting reproduction.

## Owner fixture and independent amounts

Exactly 44 members and nine subgroups sized `[4,4,4,4,5,5,5,6,7]`:

- Subgroup 1: 1-4; 2: 5-8; 3: 9-12; 4: 13-16.
- Subgroup 5: 17-21; 6: 22-26; 7: 27-31; 8: 32-37; 9: 38-44.
- Base premium: `40 * 10^18`; baseline CR/award: `1760 * 10^18`.
- Savings target: 48 DAI; initialization gross: 44 DAI; first ordinary gross: 44 DAI (40 base + 4 top-up).

Primary member 18 defection results asserted independently:

- Defector wallet: 128 DAI = 40 claim base + 40 next base + 48 savings.
- Finalized nondefector bases: 1,720 DAI.
- Claim-period cure: 40 DAI.
- Pre-payout unpaid claimant liability: 1,760 DAI.
- Claim-cure refund liability/records: zero.
- Claimant wallet: 1,760 DAI; post-payout liability: zero.
- May escrow remains separately funded; onward June premium succeeds.
- Repeated close/advance does not reserve twice; repeated collection and nonclaimant collection reject; sweep does not touch claimant funds.

## Regression coverage

`test/contract/ClaimCureAccounting.t.sol` contains 10 passing tests:

- Combined primary defection/cure/live collection.
- Two defectors (18 and 23), 80 DAI cure.
- Four-member subgroup loss (member 6), paid-invalid wallet returns and savings retention subject to legitimate cure debits.
- No-defection claim control.
- No-claim genuine refund control.
- Three claimants in forward and reverse collection orders with exact formula awards and remaining liabilities.
- Explicit non-divisible raw-unit variant (`CR = 1760 DAI + 43`): only the exact 40 DAI unpaid gap is reserved; one true excess raw unit remains outside claimant liability under existing residue rules.
- Public 44-member three-group shortfall injection control.
- Genuine incomplete 100-unit liability using the real linked libraries, actual token backing, distinct escrow/secretary/claimant, open 40-unit residual, rejected payout, exact injection, full wallet payout, zero remaining liability and repeat rejection.

The incomplete edge uses a narrowly scoped read/write test harness because the attempted public three-group variant could not preserve a later claim residual: its initial cure runs before coverage activation and leaves savings available. This limitation is disclosed rather than presenting storage-seeded state as public-protocol evidence. The primary acceptance path itself is entirely public-protocol and does not seed storage.


## Changed files

- `contracts/TandaPay.sol`: funded-unpaid award reservation and minimal size simplification.
- `test/contract/ClaimCureAccounting.t.sol`: durable 10-test regression suite and real-library incomplete edge harness.
- `tools/gas-workload-receipts.mjs`: exact 44 roster support and `claimcure` capped receipt scenario for 44/70.
- `docs/spec/TRACEABILITY.md`: regenerated structural artifact after source-line changes.
- `review/claim-cure-accounting/`: assignment, handoff, baseline, logs, receipts, this report.
- `review/dai-compatibility/UNRESOLVED-PREEXISTING.md`: current correction cross-reference only.

No Communities/adopted artifacts, web ABI, token choice, charter, savings rounding, or unrelated sweep/gas-reserve implementation was changed.

## Final verification

- Focused ClaimCureAccounting: **10/10 pass** (`logs/focused-current.log`).
- Full Forge final: **121 pass, 2 fail** (`logs/forge-full-final.log`).
- Isolated Forge final: **121 pass, 2 fail**, the same two out-of-scope tests (`logs/forge-isolate-final.log`).
- npm: **119/119 pass**; exit 0 (`logs/npm-test.log`).
- Typecheck: exit 0 (`logs/typecheck.log`).
- Web production build: exit 0; existing chunk-size warning only (`logs/web-build.log`).
- Structural traceability: **PASS**, 111 requirements, 33 transaction cards, 123 functions, 52 errors, 62 community events + 1 external event; semantic conformance remains `NOT_REVIEWED` (`logs/traceability-final.log`).
- `forge build --sizes`: exit 0 (`logs/build-sizes.log`).

Remaining full-suite failures, both outside this assignment's scope:

1. `DeadlineAntiGriefingTest.testDuplicateAndRevertedDefectionsDoNotResetTheOnlyStage3Job`: `expected exactly one chained excess-return job`.
2. `RefundWalletQueueTest.testFractureCohortPaysAtCkPlus3AndRecoveryFlushesAll`: `F2 source amount includes the backed period balance/residue`.

These were preserved, not hidden, deleted, or repaired. The assignment separately excludes chronological fracture-test repair and sweep-history/cursor work.

## Production sizes

Runtime limit 24,576 bytes; initcode limit 49,152 bytes.

| Artifact | Runtime | Runtime margin | Initcode | Initcode margin |
|---|---:|---:|---:|---:|
| TandaPay | 23,604 | 972 | 24,687 | 24,465 |
| LifecycleLib | 24,531 | 45 | 24,566 | 24,586 |
| MemberLib | 23,517 | 1,059 | 23,552 | 25,600 |
| ClaimLib | 23,489 | 1,087 | 23,524 | 25,628 |
| SettlementLib | 24,573 | 3 | 24,608 | 24,544 |
| RoleLib | 15,628 | 8,948 | 15,662 | 33,490 |
| ViewLib | 13,290 | 11,286 | 13,324 | 35,828 |
| BootstrapLib | 13,476 | 11,100 | 13,510 | 35,642 |

Settlement has only a 3-byte runtime margin. This satisfies the mandatory limit but is a review-sensitive boundary; no arbitrary spare-byte target or compiler change was applied.


## Capped loopback receipts

Fresh Anvil chain 31337, synthetic accounts, 18-decimal `DaiTestToken`, `ADVANCE_STEPS=1` (one maintenance step per transaction). Every submitted post-creation transaction used a 4,000,000 gas limit; every creation used 8,000,000. All recorded statuses are `success`.

Evidence: `receipts-44-70.json` and `logs/receipts.log`.

| Configuration | Creation total gas | Max creation gas used | Max post-creation gas used | Transactions | Advances |
|---|---:|---:|---:|---:|---:|
| 44x9 exact | 36,528,142 | 5,475,311 | 2,483,267 | 306 | 124 |
| 70x14 cap | 36,527,914 | 5,475,311 | 2,488,067 | 465 | 179 |

44-member scenario:

- Defector push: 128 DAI; defect gas 642,296 / 4,000,000.
- Cure/reserve: 40 DAI; pre-payout liability 1,760 DAI; refund liability zero.
- Claimant push: 1,760 DAI; payout gas 170,893 / 4,000,000.
- Post-payout liability zero; audit true; onward premium paid.

70-member cap scenario:

- Defector push: 320 DAI; defect gas 642,296 / 4,000,000.
- Cure/reserve: 100 DAI; pre-payout liability 7,000 DAI; refund liability zero.
- Claimant push: 7,000 DAI; payout gas 170,893 / 4,000,000.
- Post-payout liability zero; audit true; onward premium paid.

The earlier failed creation receipt attempt (Settlement 24,866 bytes, over EIP-170) is preserved in `logs/receipts.log` history and was resolved by the code movement before the successful final receipt file.

## Hashes

- HEAD: `93fc108e5df1d1a973a13c661fdbdc69906ecb66`
- Baseline contract SHA-256: `a302b34e6a18281a06c1ddb09a48e2f6f559049c4913c7b0b250b5dc98da2324`
- Final `contracts/TandaPay.sol`: `7291d1ed572ccfb01723db6ef3442cb314da30c8a7208450d7714222dfd3fa3b`
- Final regression: `5b81a3f90c246dfe1a216b491f0229071c267a90a359dfc75ab3210fe2ab702c`
- Receipt harness: `0bdb035f192642a5c5780c5e911718d9d22c46e3e84d4ac743207dcf001f6e02`
- Traceability: `db4b1f1783ddc4ea055d883f046a2fa380acbd216303c7ddf802d94ce362f9df`
- ABI unchanged: `web/src/abi.ts` SHA-256 `15585144cee9c78f719c95bb6df431876868bdb281b23e365da5882f15ee1383`
- `foundry.toml` unchanged: `75c1b9aa5aaa3c0f4eedb49692c350584b5e0f052ab9c3425fd19991175867e9`
