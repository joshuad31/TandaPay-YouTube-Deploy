# Windows synchronization of the 70-member checkpoint

This Windows repository now follows the latest VM implementation with **70 members / 17 subgroups**, authenticated bounded bootstrap and persisted exact bootstrap configuration. The owner's latest instruction supersedes earlier 256/110-member targets. VM-authored report dates are preserved; this sync is identified by the client date December 4, 2026.

## Source and preservation

Imported all 170 source/evidence files from a fresh VM export, including uncommitted work. The old VM Git HEAD alone does not identify this checkpoint. Export SHA-256:

`f418229bbea4622252829d1655dc6d1f1d2fcb7f499880802d12d2c579e9a265`

The previous Windows source and local Git metadata are preserved in the ignored root ZIP `TandaPay-before-70-member-update-2026-12-04.zip`. Existing older backups remain separate. No dependencies, build caches, broadcast output, signing keys or local runtime configuration were imported. Credential-pattern and JSON secret-field scans found no matches in the exported content; publicly known Anvil fixture keys remain local-test examples in source.

All executable contract, test, tooling, ABI and application files match the VM snapshot byte for byte. Windows-only contributor templates, compile-before-tests CI, ignore/line-ending rules, demo/environment examples and historical evidence are retained. Current README/known-issues/status documents were reconciled with the new implementation. The VM's stale tagged server workflow remains disabled as an example rather than replacing the existing contributor CI.

The shared owner record now explicitly includes the 70/17 decision. The server runbook retains the Caddy-only port setup and distinguishes the approved test-only maintenance service from keyless monitoring. The gas-report label for the 5,224,660-gas setup creation was corrected to Claim library CREATE, matching the actual receipt.

## Independent checks

An isolated extraction of this exact VM export, using its locked dependencies and pinned compiler, passed:

- Dependency installation from cache with lifecycle scripts disabled.
- `forge build --offline`.
- `npm test`: **69 passed**.
- `npm run typecheck`.
- `npm run build`: web and simulator.
- `forge test --offline --gas-report`: **52 passed, 0 failed, 0 skipped**.
- Randomized conservation invariant: **256 runs / 128,000 calls / 0 handler reverts**.
- `forge build --offline --sizes`: PASS; TandaPay runtime **20,867 bytes**, initcode **21,950 bytes**.

Logs: [clean build/tests](windows-70-clean-check.log), [size check](windows-70-build-sizes.log), [RPC-only verification](windows-70-rpc-verification.log).

Read-only local RPC checks independently verified all **22 setup receipts**, their successful status, gas used and submitted gas limits. The largest requested setup limit was **7,216,561**, below 16,777,216. The local community is `0x482aC222ea5724ea8eF757A9ba0742EA708724d5` on chain 31337. It reports MAX_MEMBERS=70, MAX_SUBGROUPS=17, 70 founders, 14 subgroups, 70 successors, 24 calendar months and completed bootstrap phase 3, **37/37 pages**. The isolated deployment verifier passed bytecode, immutable identity, token and bootstrap checks. It did not broadcast transactions.

## Remaining boundaries

The 13,414,093-gas mature premium and 5,253,110-gas Stage 3 catch-up are test-call measurements with documented 14M/6M test budgets, not public-chain receipts. Public-testnet deployment, explorer verification, real Rabby/MetaMask, Docker/Caddy/HTTPS and full end-to-end acceptance remain pending. Full 70-member coverage does not yet separately isolate every refund status or a formal on-time-versus-late differential.

This was a source synchronization and verification, not a complete independent security audit. No production deployment or real funds were used. The existing Windows Git repository is retained and the resulting source is staged for review; no commit, remote or GitHub publication was created.

Exact source hashes, carry-forward choices, editorial differences and backup identity are recorded in `WINDOWS-SYNC-70-2026-12-04.json` alongside this report. Older migration manifests/reviews remain historical identities of their own snapshots.
