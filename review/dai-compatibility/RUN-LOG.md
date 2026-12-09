# DAI compatibility run log

## Baseline

- Assignment preserved verbatim as `ASSIGNMENT.md`; SHA-256 `8fc4bb257bea3066c626285e8438ca3ca7e5010e63916ca2ff2535d0bc8d5bea`.
- HEAD/origin: `93fc108e5df1d1a973a13c661fdbdc69906ecb66`.
- Baseline contract SHA-256: `19615b5e0ca0b07385ec96f84cd11b73334d99813d40a2aa2e65b0d139c0b9ef`.
- Full baseline status/hashes: `baseline.txt`.
- The initial shell lacked `forge` on `PATH`; all Forge commands use `/home/sandbox/.foundry/bin/forge`.
- Baseline reproduction: `logs/baseline-18decimal-rejection.log` proves the old constructor rejected the labelled 18-decimal fixture with `BadToken`.

## Implementation checks completed

- `forge test --match-contract 'DaiCompatibilityTest|RefundWalletQueueTest|ReviewDefectionRefundTest' -vv`: 22 passed, 0 failed.
- `forge test`: 113 passed, 0 failed, 0 skipped.
- `forge test --isolate`: 113 passed, 0 failed, 0 skipped.
- `npm test`: 119 passed.
- `npm run typecheck`: passed.
- `npm run build:web`: passed; existing large-chunk warning remains non-blocking.
- `forge build --sizes`: passed. TandaPay runtime 23,604 B; LifecycleLib runtime 24,531 B with 45 B margin.
- `npx vite-node tools/spec-trace-check.ts --write` and plain check: passed; 111 requirements, 33 cards, 123 functions, 52 errors, 62 community events + 1 external event; semantic conformance `NOT_REVIEWED`.

## Concurrency/tooling note

A separate forced Forge build ran concurrently in the same checkout. One compiler was killed with `SIGKILL` during duplicate compilation; repeated identical polling then tripped the tool loop guard. No contract test failure was involved. The DAI source was not reset, and no other agent process was killed. Receipt collection waits for the externally started forced build to finish before using `out/`.

## Capped receipts completed

- `gas-create-receipts.json`: 10/10 successful; max creation gas 5,475,491; total 36,413,076.
- `dai-receipts-70.json`: 2,295/2,295 expected statuses; no 8M/4M cap violations. Refund sweep, paid-invalid and fracture/recovery passed with real wallet deltas and ledger audit.
- `dai-receipts-12-defection.json`: 206/206 expected statuses; exact 270 DAI defector payout; no cap violations.
- Final 70-member maximum post-creation gas: 3,057,921 with `ADVANCE_STEPS=1`.
- The initial four-step fracture failure is preserved in `dai-receipts-70-advance4-failed.json`, `logs/dai-receipts-70-advance4-failed.log`, and `fracture-advance4-failure.json`; it is the separate gas-reserve assignment and was not repaired.

