# Receipt verifier candidate — completion and independent-review handoff

**SYNTHETIC / NOT APPROVED / NON-PROTOCOL-RESULT.** This is an isolated evidence-verifier candidate, not a passed TandaPay gate, deployment approval, policy approval, relock, or proof of all protocol semantics.

## Assignment and package verification

Executed `/home/sandbox/workspaces/TandaPay Stepfun Architecture/Receipt-Verifier-2026-12-09/ASSIGNMENT.md`.

Before implementation, `PACKAGE-MANIFEST.json` was verified:

- `ASSIGNMENT.md`: 8,101 bytes
- SHA-256: `8df9f1c55452df32c0627036f3f223d5cd90f388e3803744e212b4de0ff007be`
- Manifest entry matched exactly.

No applicable `AGENTS.md` was found for this package. All writes were confined to this package's `work/` directory.

## Delivered candidate

- CLI: `work/verify-receipt.mjs`
- Implementation: `work/src/*.mjs`
- Schema: `work/SCHEMA.md`
- Synthetic inputs: `work/examples/SYNTHETIC-POLICY.json`, `work/examples/SYNTHETIC-REPORT.json`
- Original frozen expectations: `work/fixtures/EXPECTATIONS.json`
- Review regression expectations: `work/fixtures/REVIEW-EXPECTATIONS.json`
- Mock harness: `work/fixtures/run-fixtures.mjs`
- Adapter/rerun documentation: `work/README.md`
- Full checksums: `work/evidence/SHA256SUMS`

The policy and report examples are prominently SYNTHETIC/NOT APPROVED. Their hashes are:

- Policy: `645cb74a05a576c71af4c55233acb96f4bac2c71120897fc115cb03fe7a57689`
- Report: `9ad3f26d37f6aee14049d06be92f1e56078bfe4d4de2ace3cda42d287b6cdfd7`

## Implemented evidence checks

- Explicit policy-byte SHA-256 pin and canonical API object/byte binding.
- Manager-pinned chain ID, genesis hash, canonical boundary blocks, and post-collection rechecks by both block number and hash.
- Per-operation transaction/receipt/block reads; real hash, sender, target, input, inclusion/index, receipt linkage/status, exact submitted gas and gas used, positive quantities, 4M transaction cap, and manager block-gas cap.
- Exact-once required operation matching; duplicate/unknown/unexpected records fail; missing required operations/assertions are INCOMPLETE. `complete: true` has no semantic force.
- Pinned runtime-code SHA-256 checks for community, DAI18 token, and every listed linked library; token decimals via `eth_call`.
- Direct-creation receipt address checks and supported factory provenance via `debug_traceTransaction` callTracer, including root sender/target, factory caller, created address, and successful ancestor path.
- Exact DAI balance deltas at pinned start/end blocks and explicitly decoded state assertions. Credit availability is checked separately from wallet balance. Same-block per-transaction attribution is UNSUPPORTED/INCOMPLETE rather than inferred.
- Literal-loopback-only HTTP(S), no redirect following, read-only method allowlist enforced before transport, absolute request deadline, bounded response size, and no retries.
- Audit transcript with methods/parameters, normalized responses or explicit errors, response hashes, input hashes, actual/claimed gas details, code hashes, wallet/state comparisons, and precise assertion categories.
- Output confinement to `work/evidence/`, symlink-escape rejection, and explicit no-overwrite behavior.

## Frozen expectations and final results

Original inventory was written and hashed before implementation and never changed:

- Cases: 38
- SHA-256: `f40bbafaef55c0b282ed3e91552143d82787226e4c4814b81cb889dc9cca69e5`
- Final: **38 passed, 0 failed**
- Machine outcomes: `work/evidence/fixture-verdicts.json`
- SHA-256: `21e933dab43686930a0339e4b0ef5bea92694277c30f9a87cd8df836d09d7d32`
- Full log: `work/logs/fixtures.log`
- Per-case transcripts/inputs: `work/evidence/fixtures/`

A separate review-regression inventory preserves and references the original hash:

- Cases: 18
- SHA-256: `4c9a0b9e236766d8f932fa163be7e8f4e3d2100ccc4c5d46ea7eadd0e7081600`
- Final: **18 passed, 0 failed**
- Machine outcomes: `work/evidence/review-fixture-verdicts.json`
- SHA-256: `e2bbaaba0ec9991a19ab7d58b04cac39bd4028cb215d0e2b12790dadc0f6fd59`
- Full log: `work/logs/review-fixtures.log`
- Per-case transcripts/inputs: `work/evidence/review-fixtures/`

Both suites assert outcome, precise reason, required assertion categories, no mutating method, no full-verified result on failure, unchanged non-evidence inputs, and transport guarding. The review suite additionally covers canonical reorg with the old hash still queryable, API byte/object mismatch, wrong factory caller, failed ancestor CALL, absolute timeout, response-size bound, duplicate/unexpected inventories, missing receipt, duplicate inclusion, gas-used overflow, policy-pin mismatch, symlink confinement, transcript errors, and hex-case identity handling.


## Independent review and repairs

Two read-only independent review passes were performed within this assignment.

The first review reproduced false-PASS risks involving canonical reorgs, API object/byte binding, factory caller/ancestor validation, and inactivity-only timeout. Repairs added canonical-by-number rechecks, byte-bound parsed objects, callTracer root/caller/ancestor checks, an absolute deadline, structured gas details, inventory reconciliation, and stronger fixture reason/category assertions. The second review found one remaining `failed: true` ancestor edge; traversal now treats both `error` and `failed: true` as reverted, and the regression fixture models a failed ancestor CALL containing CREATE.

Review notes: `work/evidence/INDEPENDENT-REVIEW.md`.

## CLI validation

- Non-loopback endpoint rejected before transport: `work/evidence/cli-final/result.json`, log `work/logs/cli-final.log`.
- Existing output explicitly refused and original SHA-256 remained `5ff907788d4b91773d6aba744f7cc874099a4e3b219c065b3f19422a4d298152`: `work/evidence/cli-overwrite-verified.log`, log `work/logs/cli-overwrite.log`.
- All candidate and fixture modules passed `node --check`.

## Protected repositories

Read-only protocol checkout: `/home/sandbox/workspaces/TandaPay YouTube Deploy`.

- HEAD before/after: `93fc108e5df1d1a973a13c661fdbdc69906ecb66`
- Recursive files before/after: 16,990
- Git status bytes before/after: 12,777
- `work/evidence/protected-before.json` and `work/evidence/protected-after.json` are byte-identical.
- Inventory SHA-256 before/after: `6eca9e827597922712fb9fd92795e557f60f2c2282e3b2b64d79e7365dd275a1`

Completed read-only task: `/home/sandbox/workspaces/TandaPay Stepfun Architecture/Gate-Runner-Repair-2026-12-09`.

- Recursive files before/after: 1,267
- Included in the same byte-identical before/after inventory.
- Its handoff, checkpoints, tests, locks, candidate, and evidence were not modified.

Comparison log: `work/evidence/protected-comparison.log`.

## Exact rerun commands

From `/home/sandbox/workspaces/TandaPay Stepfun Architecture/Receipt-Verifier-2026-12-09`:

```sh
for f in work/verify-receipt.mjs work/src/*.mjs work/fixtures/*.mjs; do node --check "$f"; done
node work/fixtures/run-fixtures.mjs
REVIEW=1 node work/fixtures/run-fixtures.mjs
```

The harness overwrites only its own machine-outcome and per-case files under `work/evidence/`; it does not alter source, tests, locks, examples, or expectation inventories. Verify the complete handoff from `work/` with:

```sh
sha256sum -c evidence/SHA256SUMS
```

## Adapter boundary

A later authorized gate-runner adapter must supply approved policy bytes plus an independent policy SHA-256, builder report bytes, a literal-loopback RPC URL, and a fresh evidence path. It should call `verify()` from `work/src/verifier.mjs`, preserve the outcome/transcript hashes, and treat only PASS as verified evidence. FAIL and INCOMPLETE both block. The adapter must not derive policy from the report or translate PASS into owner approval. No integration was performed.

## Limitations and manager decisions

- No real chain was contacted; actual-chain integration and independent RPC rerun remain later review work.
- Source/compiler/linker provenance is trusted supplied input. Runtime code equality is verified separately; no compiler/linker was built or run.
- Factory provenance depends on node support for callTracer CREATE/CREATE2 output and the pinned factory directly being the creating caller. More complex factory/helper patterns require a separately reviewed provenance adapter.
- Wallet attribution within a block remains unsupported and INCOMPLETE when requested.
- ABI state decoding is limited to one-word `uint256`, `uint8`, `bool`, `address`, and `bytes32`.
- No money logic, gate policy, manifest, contract, test, lock, helper, compiler setting, or owner decision was changed.
- Normal 44-member/[4,4,4,4,5,5,5,6,7], 40 DAI base/1,760 DAI CR, separate savings, and separately labeled 70-member/17-group boundaries remain unchanged and outside this tool's approval scope.

## Stop boundary

Return this candidate and full evidence for independent review. Do not start another assignment automatically. No installation, relocking, deployment, transaction, signing, commit, push, synchronization, gate-runner integration, or policy approval was performed.
