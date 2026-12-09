# Gate-runner candidate completion

**NON-PROTOCOL-RESULT.** Isolated synthetic tool candidate only. Not a passed TandaPay gate, policy approval, release approval, or production-ready deployment. Return for independent review.

## Package verification

Verified before implementation against `PACKAGE-MANIFEST.json`:

| Input | Bytes | SHA-256 | Result |
|---|---:|---|---|
| `ASSIGNMENT.md` | 8729 | `d20e345eb685d7f8da25ca4cdcf403129de54b31aed088651e4db53b84aa5a55` | match |
| `INPUT-check-gate.mjs` | 5956 | `68a04d641173396c70204c5314e07942540e7962c5d8edd8061fc47bfa1daf8a` | match |
| `INPUT-GATE-MANIFEST.json` | 8633 | `fba680152a422b4cd5347c15bab6bf45803d5b700c01d6ef5de464eb03372ad0` | match |

No applicable `AGENTS.md` was found. The draft manifest was read but never edited or approved.

## Candidate files

- `check-gate-candidate.mjs`: outside-checkout CLI/campaign orchestration.
- `gate-lib.mjs`: complete Forge parser, gate/deferral classification, size/receipt validators.
- `fixtures/EXPECTATIONS.json` and `.sha256`: pre-implementation expectations and original hash.
- `fixtures/run-fixtures.mjs`: dependency-injected synthetic suite.
- `evidence/fixture-verdicts.json`, `logs/fixtures.log`: actual outcomes/reasons and full output.
- `IMPLEMENTATION.diff`: diff against supplied runner; new library is hashed separately.
- `PROPOSED-POLICY-DELTA.md`: review-only suggestions, no policy edits.
- `repo-inventory.py`, `evidence/repo-before.json`, `evidence/repo-after.json`: read-only inventory.
- `evidence/SHA256SUMS`: final hashes.

## Implementation summary

- Explicit `--repo`; rejects `--out` inside the inspected repository.
- Externally pins manifest, trusted complete inventory, gate0 manager baseline, and later accepted result.
- Protected hashes use normalized LF while raw hashes are recorded separately; never relocks or changes selectors.
- Executes protected checker before Forge in campaign/fixture mode; audit mode executes no repository commands.
- Campaign ID binds tree/contract, manifest, inventory, protected inputs, tool versions, seed, effective config, gate, plain/isolated modes.
- Streams Forge logs to disk and parses a bounded transcript. Requires exact inventory and suite/final counts; rejects duplicates, missing/unexpected results, skips, compiler/build errors, truncation, spawn errors and signals.
- Normal exit1 is accepted only for complete output with explicitly permitted later-layer reds or exact deferrals. Required/current/prior/accepted-green failures fail closed.
- Plain and isolated are separate; missing isolated is INCOMPLETE.
- Sizes enforce 24,576 runtime / 49,152 initcode and manager-required artifacts.
- Receipts enforce chain/build/source identity, DAI18, mined success, 4M submitted cap including creation, used<=submitted, manager-defined operations, wallet completion and state assertions.
- Receipt results state `structuralValidationOnly` and `independentRpcVerification: false`.
- Import is AUDIT-ONLY and never release PASS. Fixtures are prominently NON-PROTOCOL-RESULT.
- Does not delete `cache/invariant`; Forge cache/output redirect beneath `--out`.

## Synthetic acceptance

Original expectation hash, written before implementation:

`df25e379e29de1a3c3897e743df17d2ebf19d04ce33e48e6a79a46c9562e3a32`

Final: **30 passed, 0 failed**. Expectations were not revised or weakened. Fixture-generator defects discovered during development were fixed.

Coverage: complete valid campaign; missing baseline; accepted/manifest mismatch; modified helper; accepted INV4 regression; only23 PASS lines; approved deferred versus new unassigned failure; partial output; kill; spawn/compiler errors; duplicate conflict; missing invariant; missing isolated/sizes/receipts; 8M cap; used>limit; reverted; unmined; missing operation; wrong chain/build; missing wallet completion; valid4M structure; stale/matching import; read-only/output confinement.

Integrity negatives failed before Forge. Import fixtures ran zero Forge commands. Every fake input corpus remained unchanged.

## Read-only repository evidence

Repository: `/home/sandbox/workspaces/TandaPay YouTube Deploy`.

Before and after inventories are byte-identical:

- HEAD `93fc108e5df1d1a973a13c661fdbdc69906ecb66`
- 396 tracked/nonignored-untracked files
- Tree SHA `752bf9a7c98ae196762daec2c8c94e1e1183c642b747ed7bf9e0f445c638db15`
- Contract SHA `7291d1ed572ccfb01723db6ef3442cb314da30c8a7208450d7714222dfd3fa3b`
- `cache/invariant`: 0 files before/after
- Inventory SHA before/after `14e7a475f264ca74b813bcea978cb01dd9e9d38f20ee7a86f1a553a10503e50d`

No repository tests, locks, checker/helper/compiler config, contract, cache, or policy input changed. No install, relock, Forge deployment, expensive protocol campaign, commit, push, public transaction, real funds, Windows sync, deployment split, or Layer1 work occurred.


## Exact commands

From the package root:

```sh
sha256sum ASSIGNMENT.md INPUT-check-gate.mjs INPUT-GATE-MANIFEST.json
wc -c ASSIGNMENT.md INPUT-check-gate.mjs INPUT-GATE-MANIFEST.json
sha256sum work/fixtures/EXPECTATIONS.json | tee work/fixtures/EXPECTATIONS.sha256
python3 work/repo-inventory.py '/home/sandbox/workspaces/TandaPay YouTube Deploy' work/evidence/repo-before.json
node --check work/check-gate-candidate.mjs
node --check work/gate-lib.mjs
node --check work/fixtures/run-fixtures.mjs
node work/fixtures/run-fixtures.mjs > work/logs/fixtures.log 2>&1
diff -u INPUT-check-gate.mjs work/check-gate-candidate.mjs > work/IMPLEMENTATION.diff
python3 work/repo-inventory.py '/home/sandbox/workspaces/TandaPay YouTube Deploy' work/evidence/repo-after.json
sha256sum work/check-gate-candidate.mjs work/gate-lib.mjs work/fixtures/run-fixtures.mjs work/fixtures/EXPECTATIONS.json work/evidence/fixture-verdicts.json work/evidence/repo-before.json work/evidence/repo-after.json | tee work/evidence/SHA256SUMS
```

Node v22.14.0. No dependencies installed. No real Forge campaign was run for this tool assignment.

## Final hashes

- Runner: `e8b41603141a342ce295129c9bf76fc5ea7a03ea2234e69b786b13d675b2e3d8`
- Library: `0c1c80f87833931f67c223729ce1c17c2df13553ec45ff196135574871386589`
- Fixture harness: `d5cf36176ad206b063e6836e53934a10a3d6dd5ff22bde1331135ca48b92204a`
- Fixture verdicts: `81faeb95915ada45e47d467a7a72f08773c0a5ea991dec2b02ba747ee17e07aa`

## Limitations / manager actions

1. Checkout lacks draft-referenced `test/contract/locked/LOCK.sha256` and `tools/check-lock.mjs`; candidate fails closed until manager supplies approved inputs separately.
2. Draft lacks trusted complete inventory, baseline/accepted schemas, explicit deferrals, and machine-readable physical operations/assertions. See proposed sidecar.
3. Legacy failures need explicit owner/manager assignment; no broad exceptions were added.
4. Synthetic fixtures prove runner behavior only. Real campaign, independent RPC rerun, final policy acceptance, installation and relocking remain separate.
5. Parser retains at most 4MB transcript; raw logs stream to disk. Larger parser input fails closed.

## Independent-review repair addendum (2026-12-09)

The original handback is preserved at `checkpoints/pre-review-2026-12-09/` with its own `SHA256SUMS`. Original `fixtures/EXPECTATIONS.json` remains byte-identical at SHA-256 `df25e379e29de1a3c3897e743df17d2ebf19d04ce33e48e6a79a46c9562e3a32`.

Before implementation, separate review expectations were written and hashed:

- `fixtures/REVIEW-EXPECTATIONS.json`
- SHA-256 `51fca1287c89e49603e861633704f6adcf7ff90cf9bbd0c16f1f4ef3a56e394e`
- Recorded in `fixtures/REVIEW-EXPECTATIONS.sha256`

### Defects fixed

1. Gate0 now includes original manager-baseline greens in each execution mode. Baseline greens remain required at every later gate together with the immediately prior accepted gate's mode-specific greens.
2. Baseline and accepted evidence must be complete, accepted, provenance-bound, and at the expected gate/stage. Missing modes, failed/nonaccepted prior results, wrong prior stage, and self-baseline identities fail before Forge.
3. Compatibility is enforced before lock/Forge for actual Forge version, Foundry-managed solc version, fuzz seed, lock fingerprint, trusted inventory fingerprint, protected-input map and effective Foundry configuration. Source tree hashes are explicitly preserved on both sides and are not required to match.
4. Version detection records actual values. It runs `forge --version` and `forge config --json`; no global `solc` executable is required. Failed/unparseable probes fail closed.
5. Child-process stdout/stderr streams are fully finished before logs are read, using `stream/promises.finished`.
6. Original fixtures now assert expected Forge command counts and explicit reason fragments as well as verdict labels.

### Before / after results

Using the final harness against the preserved checkpoint:

- Before: **3 passed, 16 failed** (`evidence/review-fixture-verdicts-before.json`, `logs/review-before.log`).
- After: **19 passed, 0 failed** (`evidence/review-fixture-verdicts.json`, `logs/review-after.log`).
- Original suite after repair: **30 passed, 0 failed**, now including command-count and reason assertions (`evidence/fixture-verdicts.json`, `logs/fixtures.log`).

The 16 pre-fix failures include both gate0 baseline-only-green counterexamples, later-gate baseline protection, missing modes, invalid prior results, every compatibility mismatch, and failed version detection. The real child-process streaming fixture passes after repair.

### Review commands

```sh
REVIEW=1 CANDIDATE="$PWD/work/checkpoints/pre-review-2026-12-09/check-gate-candidate.mjs" node work/fixtures/run-fixtures.mjs
REVIEW=1 node work/fixtures/run-fixtures.mjs
node work/fixtures/run-fixtures.mjs
node --check work/check-gate-candidate.mjs
node --check work/gate-lib.mjs
node --check work/fixtures/run-fixtures.mjs
```

### Final review-repair identities

- Runner: `b0090bca7ef29a8c8698e7c8e162d90008b881abe6407087f91174bb82aff7b4`
- Library: `ca8ad2535273c0969fee78a7348e2d605b454961429aedba5e31e04b518c434d`
- Fixture harness: `2df76cd5589d594a2280aafc81a3e1aa24f455ca59837452e5779c5074a9e97e`
- Original fixture verdicts: `03cb6aeafcd66661385106e14e5232c9833ca810736596dac5fe373bec9dc1fd`
- Review fixture verdicts: `3db988d9b94e3ac7fbeaad5195f6175ae7cd0085c1594751bbd715d1a09e4c6e`
- `evidence/repo-after-review.json` is byte-identical to `evidence/repo-before.json`: SHA-256 `14e7a475f264ca74b813bcea978cb01dd9e9d38f20ee7a86f1a553a10503e50d`.
- Full hash list: `evidence/SHA256SUMS-REVIEW`.

No protocol repository, test, lock, policy input, installation, deployment, Layer1/resource work, or new assignment was touched. The candidate remains NON-PROTOCOL-RESULT and requires independent review.

6. Receipt validation checks declared structure/identities/assertions, not RPC truth. Manager-defined operations and independent rerun remain mandatory.
