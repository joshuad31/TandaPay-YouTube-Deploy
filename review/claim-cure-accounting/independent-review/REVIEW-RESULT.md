# Independent review of StepFun's claim-cure accounting result

Reviewed December 8, 2026, America/Chicago. This is a review, not implementation, synchronization, deployment approval, or a new StepFun assignment.

## Disposition

The focused **live-community claim-cure correction works in the exercised scenarios**. Independently reran all ten new regressions and both complete Forge modes. The required mixed 44-member fixture retains the 40 DAI base, 1,760 DAI coverage requirement, and separate savings funding. The combined path pays the claimant in full while the community remains operational.

**Do not treat this build as fully accepted for community use.** An additional public-workflow review probe found that a funded, uncollected award becomes inaccessible after later community termination. The final structural traceability check also fails, contrary to the completion report. Neither finding was repaired or sent as a new assignment in this review.

## Important findings

### 1. Funded unpaid awards become inaccessible after later termination

**Priority: high. Observed on the current candidate; the responsible termination/payout logic is unchanged from the prior DAI snapshot.** This is not evidence that StepFun introduced the defect in the new reservation helper. An older-bytecode replay was not performed.

An independent disposable Anvil run used the existing receipt harness in memory, with the exact 44-member roster and 40 DAI base. After the public defection and savings cure, but before claimant collection, it took a chain snapshot. It then left the following period unpaid and advanced public maintenance through structural termination.

| Observation | Before termination | After termination |
| --- | ---: | ---: |
| Base state | DEFAULT | TERMINATED |
| Claim period balance | 0 | 0 |
| Claim period `claimSettled` | true | true |
| Claimant visible award | 1,760 DAI | 0 |
| Claimant paid | 0 | 0 |
| Global claim liabilities | 1,760 DAI | 1,760 DAI |

After maintenance completed, an EVM simulation of the claimant's public `claimPayout(periodId)` reverted with **`NoEntitlement()`**, selector `0x9d541841`. The terminating transitions were actual capped loopback transactions; the rejected payout was an `eth_call` simulation, not a mined failed transaction. The money was still recorded as claim liability, rather than paid or reclassified away.

Source explanation:

- `contracts/TandaPay.sol:1073`: termination only constructs terminal claimant awards for a period with nonzero balance, claims, **not** already claim-settled, and nonzero finalized weight. The funded settled period does not enter that branch.
- `contracts/TandaPay.sol:2633`: after termination, collection selects `_terminalClaimantAward`, disregarding the surviving live entitlement/reserve.
- `contracts/TandaPay.sol:3180`: the public award view switches to the same empty terminal-award mapping.

This conflicts with the existing requirement for claimant-only, nonexpiring awards. It is distinct from the live-community panic repaired here. It warrants a separately authorized correction before community use; this review does not start one.

Evidence: [TERMINATION-FINDING.json](TERMINATION-FINDING.json), [termination_probe.py](termination_probe.py), [termination-probe.log](termination-probe.log), and [independent receipts](independent-44-receipts-with-termination-probe.json). The probe reverted its disposable chain snapshot and then completed the original live claimant payment and onward premium action successfully. The disposable process was stopped; no existing chain or repository source was modified.

### 2. Final structural traceability evidence is stale

The independent command `node_modules/.bin/vite-node tools/spec-trace-check.ts --self-test` exited **1**, reporting `docs/spec/TRACEABILITY.md is stale; run with --write`.

`docs/spec/SOURCE-IDENTITY.json` pins the new regression file to SHA-256 `2695214e6145e5caaa82b59648657931ec3a7c3db9c9f6cc6d07e064f8146317`. The actual final file is `5b81a3f90c246dfe1a216b491f0229071c267a90a359dfc75ab3210fe2ab702c`, matching StepFun's completion-report hash. All other pinned files matched the exported snapshot. The saved passing traceability log therefore does not establish a pass on the final test source.

The generated identity/trace documents need regeneration and a final check against the final test file. This review left those files untouched. See [trace-independent.log](trace-independent.log) and [STALE-IDENTITY.json](STALE-IDENTITY.json).

## What the repair changes

Compared with the independently reviewed DAI source, the production change is small:

1. `_settleIfFundedImpl` calls the new reservation helper before marking the period claim-settled and before surplus classification.
2. The helper derives frozen awards, subtracts prior claimant payments and existing period reserves, and transfers the funded missing amount from period balance/total unallocated to period/global claim liabilities. It updates the existing `claimReserved` field without increasing claimant entitlements again.
3. A redundant internal mapping accessor was removed to meet the size limit. Its public accessor retains the same behavior.

The new helper is in the existing View library. No storage declarations, compiler configuration, community ABI file, token profile, or rounding formulas changed. Existing test files were preserved. Necessary structural generated artifacts changed, along with the new test, receipt-harness support, review evidence, and the previous unresolved-issue cross-reference. The prior DAI evidence logs were preserved and included in the export.

The source supports the intended fix: 1,720 DAI of finalized nondefector bases plus a 40 DAI savings cure become 1,760 DAI of claimant liability, with zero claim-cure refunds. The claimant receives 1,760 DAI, the liability reaches zero, the next escrow stays separately funded, and an onward premium succeeds. The defector receives 128 DAI: two 40 DAI bases plus 48 DAI savings. Initialization and first ordinary gross payments are 44 DAI, reflecting separate savings rules.

StepFun's preserved baseline log records the original combined-path panic `0x11`; that pre-fix run was audited, not independently rebuilt/replayed. The final regression remains durable under the normal test directory and now passes independently. See [TandaPay.sol.patch](TandaPay.sol.patch), [CHANGED-FILES.json](CHANGED-FILES.json), and the exported completion report.

## Independent verification

| Check | Result |
| --- | --- |
| New claim-cure regression suite | 10 passed, 0 failed |
| Full Forge | 121 passed, 2 failed |
| Full Forge `--isolate` | 121 passed, same 2 failed |
| npm | 119 passed |
| Typecheck | Passed |
| Web production build | Passed; existing chunk-size warning |
| Production runtime/initcode size check | Passed |
| Structural traceability/self-test | **Failed: stale final test identity** |
| Source hashes before/after standard checks | Unchanged |

The focused tests cover one/two defectors, four-member subgroup invalidation, genuine no-claim refunds, no-defection claims, three co-claimants in both collection orders, repeated calls, raw-unit residue, and injection controls. The genuine incomplete-funding edge is a **storage-seeded real-library harness with actual token backing**, explicitly separate from public-protocol acceptance. Its public 44-member injection control injects before claim filing; it does not establish the same later open claim-residual path end to end. The primary live acceptance path uses public protocol operations without storage seeding.

The two complete-suite failures are reproducible, and their test files are byte-for-byte unchanged from the prior reviewed snapshot, where both passed:

- `DeadlineAntiGriefingTest.testDuplicateAndRevertedDefectionsDoNotResetTheOnlyStage3Job`: fails at line 455 because it requires a chained excess-return job. The trace reserves the 200-unit claim gap over 1,400 existing reserves for 1,600 total awards, leaving no such claim-period excess. Earlier assertions execute; assertions after this failure remain unverified in this run.
- `RefundWalletQueueTest.testFractureCohortPaysAtCkPlus3AndRecoveryFlushesAll`: fails at line 146 because it asserts a 118-unit F2 refund; the corrected trace produces 117, with QUEUED status and the recorded maturity timestamp. Its later chronological/recovery assertions are not reached.

These are changed expectations associated with corrected reserve/surplus classification, not simply two unrelated failures that were already present. Their test domains are excluded from this implementation assignment, and no repair was attempted. The traces do not establish the later recovery behavior or solve the separately deferred chronological/sweep work. See [two-failures-trace.log](two-failures-trace.log), [DIAGNOSTICS.json](DIAGNOSTICS.json), and [INDEPENDENT-CHECKS.json](INDEPENDENT-CHECKS.json).

## Gas, sizes, and evidence limits

Audited **1,154 saved receipt entries**, including creation/setup and **771 workload transactions**. No recorded cap, status, or gas-used-versus-limit violations. These two saved configurations were audited; the 70-member configuration was not independently replayed.

| Saved configuration | Workload transactions | Maximum creation gas used | Maximum post-creation gas used |
| --- | ---: | ---: | ---: |
| 44 members, exact nine-group roster | 306 | 5,475,311 | 2,483,267 |
| 70 members, fourteen groups of five | 465 | 5,475,311 | 2,488,067 |

Submitted limits are 8M creation / 4M post-creation. Both saved scenarios record full claimant wallet payment, zero remaining claim liabilities, a true ledger audit, DEFAULT state, and onward premium payment. The 70-member cap case explicitly uses a 100 DAI base/7,000 DAI CR; it does not replace the 44-member/40 DAI default. Both use `ADVANCE_STEPS=1`; maximum consecutive maintenance calls are 49 and 76. No advance-batching or historical sweep repair is established.

The independent termination probe also replayed the 44-member setup, live cure, full claimant collection, and onward action on a fresh loopback chain, using the existing harness in memory. Its separate termination branch is described above.

Independent compiled-artifact inspection confirms SettlementLib runtime **24,573 bytes**, only **3 bytes** below the limit. LifecycleLib remains 24,531 bytes, with 45 bytes remaining. All eight production artifacts satisfy runtime/initcode limits. Foundry configuration remains Solidity 0.8.24, optimizer runs 1, via-IR, Paris EVM, metadata bytecode hash none. Community ABI source and Foundry configuration match the prior snapshot exactly. No arbitrary headroom threshold is imposed.

See [RECEIPT-AUDIT.json](RECEIPT-AUDIT.json), [sizes-independent.log](sizes-independent.log), and [DIAGNOSTICS.json](DIAGNOSTICS.json).

## Identity and preservation

- VM repository: `/home/sandbox/workspaces/TandaPay YouTube Deploy`.
- HEAD: `93fc108e5df1d1a973a13c661fdbdc69906ecb66`; origin is the existing Deploy GitHub repository.
- Reviewed final contract SHA-256: `7291d1ed572ccfb01723db6ef3442cb314da30c8a7208450d7714222dfd3fa3b`.
- Final regression SHA-256: `5b81a3f90c246dfe1a216b491f0229071c267a90a359dfc75ab3210fe2ab702c`.
- The delivered assignment is byte-for-byte unchanged.
- Export: 454 source/evidence files, verified on extraction by byte count and SHA-256; this is local audit evidence, not a competing canonical checkout.
- Standard checks preserved all 396 tracked/nonignored-untracked source/evidence hashes. Final export matches those hashes as well.

Implementation remains uncommitted. No StepFun restart/message/new task, source repair, commit, push, public deployment, real funds, Windows repository synchronization, Communities edit, or adopted-artifact change occurred. All new review scripts, logs, snapshots, and reports are under this development-folder review directory.
