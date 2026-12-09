# Isolated gate-runner repair: independent checkpoint review

December9,2026. **Accepted as the scoped isolated tool-repair checkpoint.** This is synthetic runner evidence, not a passed TandaPay gate, a contract correction, approved gate policy, or production deployment acceptance.

Exported1260files/1642487bytes from the VM handback, verifying every size/SHA256. Inspected the baseline-green requirement, baseline/prior accepted record checks, tool/configuration compatibility and stream completion changes. Independently reran the harness in a separate disposable local copy:

| Run | Passed | Failed |
| --- | ---: | ---: |
| Original expectations against repaired candidate |30|0|
| Review regressions against repaired candidate |19|0|
| Same review regressions against preserved checkpoint |3|16|

Original expectationSHA256 remains `df25e379e29de1a3c3897e743df17d2ebf19d04ce33e48e6a79a46c9562e3a32`; review expectations are `51fca1287c89e49603e861633704f6adcf7ff90cf9bbd0c16f1f4ef3a56e394e`.

The specific gate0 baseline-only-green counterexample is covered by the repaired code and new tests. Baseline greens now join the required set in both modes and later gates. Prior-record provenance/stage and compatibility checks run before Forge, while baseline/candidate source identities may differ. Actual version values come from Node/Forge and Foundry-managed compiler configuration; stream completion is awaited before reading logs. The fixture harness now checks rejection reasons and command counts as well as labels.

The supplied repository before/after-review inventories are byte-identical. The original checkpoint and evidence were retained. No contract, installed test, lock, compiler configuration or policy was changed by this task. No public transaction/deployment, commit, push or Windows source synchronization is implied.

## Remaining integration work

Before this candidate becomes a live acceptance runner, the manager still needs the owner-approved locked inputs/gate policy, trusted complete inventory, actual baseline/accepted schema, machine-readable required production artifacts/operations, and physical evidence bound to the real build. Its current receipt validation is explicitly structural, not independent RPC verification. The approved policy's traceability requirement, runtime target and other integration requirements must be connected and checked; this isolated checkpoint does not claim those integrations are complete.

The parser's4MB bound fails closed; large real traces may need streaming-summary integration. The real protocol campaign, canonical wallet assertions and fresh4M deployment receipts have not run as part of this tool assignment. No test relock or policy approval was performed here.

## Review identities

- Candidate `check-gate-candidate.mjs`: `b0090bca7ef29a8c8698e7c8e162d90008b881abe6407087f91174bb82aff7b4`
- `gate-lib.mjs`: `ca8ad2535273c0969fee78a7348e2d605b454961429aedba5e31e04b518c434d`
- Protocol source remains `7291d1ed572ccfb01723db6ef3442cb314da30c8a7208450d7714222dfd3fa3b` per saved unchanged inventory.

See INDEPENDENT-RESULTS.json, independent logs and EXPORT-MANIFEST.json. This is a meaningful transferable checkpoint for Claude's analysis. Transfer the candidate as review material under the existing checkout's review folder; do not replace tools/check-gate.mjs or test/contract/locked/.
