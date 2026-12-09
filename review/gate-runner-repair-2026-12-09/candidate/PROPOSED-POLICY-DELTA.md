# Proposed policy delta — review only, NOT APPROVED

The supplied `INPUT-GATE-MANIFEST.json` remains unchanged. Its package SHA-256 is `fba680152a422b4cd5347c15bab6bf45803d5b700c01d6ef5de464eb03372ad0`. These suggestions require owner/manager review and a separate relock action.

## 1. Legacy failures missing from `assignedLayer`

The draft's `gates` and `assignedLayer` lists cover the new locked batches, but existing repository failures observed in the prior campaign are not assigned. Before using this policy on the current checkout, the manager must supply a complete trusted inventory and explicitly classify at least:

- `DeadlineAntiGriefingTest::testDuplicateAndRevertedDefectionsDoNotResetTheOnlyStage3Job` — observed `expected exactly one chained excess-return job`.
- `RefundWalletQueueTest::testFractureCohortPaysAtCkPlus3AndRecoveryFlushesAll` — observed `F2 source amount includes the backed period balance/residue`.

Suggested action: do not add broad exceptions. Assign each to its real owning layer or record an explicit, reasoned deferral with an expiry gate after the separate chronological/fracture repair is reviewed.

## 2. Tool-version-specific baseline differences

`toolchain.forge` says tests were authored with 1.7.1 while the VM uses 1.10.1. Fuzz sequences can differ by version.

Suggested entries:

- Record exact `forge --version`, `solc --version`, Node version, platform and effective Foundry config in every baseline/accepted file.
- Require the externally pinned accepted result to bind those versions and the fuzz seed.
- If a seed-dependent invariant differs across tool versions, create a new manager baseline for that exact toolchain; do not silently carry greens across versions.

## 3. Optional baseline protection

The prose requires gate-0 baseline greens and later accepted greens, but the draft has no machine-readable schema for those files.

Suggested entries:

- `baselineSchema`: manager baseline provenance, original campaign ID, source identity, complete inventory, toolchain, seed, effective config and greens.
- `acceptedSchema`: prior accepted campaign ID, source identity, gate, toolchain, seed, config and greens.
- Require external SHA-256 for both files. Never reset the protected-green set implicitly.

## 4. Physical checks are prose only

The four `physicalChecks` strings do not define machine-validatable operations, expected artifacts, chain/build identity, wallet deltas or completion assertions.

Suggested action: add a separately pinned physical-evidence policy with:

- Required artifact names and hard runtime/initcode bounds.
- Expected 44x9 and 70x17 configurations and manager-defined deployment/workflow operation labels.
- Chain ID, build ID, source-tree hash, contract hash and DAI18 profile.
- Per-transaction hash, block, status, submitted gas limit and gas used; hard cap 4,000,000 for creation and post-creation.
- Expected wallet-completion and final-state assertions.
- An explicit statement that structural validation is not independent RPC verification.

## 5. Missing protected inputs in the inspected checkout

The draft references `test/contract/locked/LOCK.sha256` and `tools/check-lock.mjs`, but neither exists in the inspected repository at HEAD `93fc108e5df1d1a973a13c661fdbdc69906ecb66`.

Suggested action: manager supplies/installs the approved locked batch and checker in a separate authorized task, then pins their hashes. The candidate intentionally fails closed when they are missing; it does not create or relock them.

## 6. Deferred-failure schema

The draft has no explicit machine-readable deferral list.

Suggested action: add entries of the form `{ "test": "Contract::fn", "reason": "...", "throughGate": "gate-N" }`. A deferral must never override a current/prior required selector or an accepted baseline green.
