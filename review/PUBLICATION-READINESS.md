# GitHub publication readiness review

> Historical pre-bootstrap publication review. The current 70-member implementation and Windows synchronization are described in [WINDOWS-SYNC-70-2026-12-04.md](WINDOWS-SYNC-70-2026-12-04.md). The original findings below describe the earlier source snapshot.

Prepared **December 4, 2026**. Scope: migrate the latest VM checkpoint into one contributor-ready source repository, inspect publication contents, and independently verify clean-export builds/tests. This is not a full smart-contract security audit or a production deployment approval.

## Result

The source is prepared for GitHub collaboration. Publication need not wait for a finished mainnet product. The README identifies the development status and points contributors to concrete remaining work.

No GitHub repository was created or pushed, no website was published, no infrastructure was purchased and no blockchain transactions were broadcast during this migration. The StepFun VM working tree was not modified.

## Provenance and preservation

- Imported archive: `tandapay-core-handoff-2026-12-04.tar.gz`.
- SHA-256: `4a378704b945c212e152fea5a0a09b375ad13244c8dd5bcfad57dd6834e2f946`.
- Archive verified against the supplied checksum; all 150 archive files matched the VM working source at inspection.
- Previous Windows source copy: preserved in the local root ZIP `TandaPay-before-GitHub-preparation-2026-12-04.zip`, excluded from Git/Docker. The ZIP contains 142 previous source/guidance files. Any pre-existing backup ZIPs remain separate.
- No dependencies, caches, build outputs, VM Git history or signing-key files were imported.
- Restored `review/independent-audit-tests.log` byte for byte from the previous Windows copy: the VM archive omitted this historical log although its reports still reference it. It records the earlier audit, not current failing tests.
- Original executable contracts, tools, simulator, web application and tests were retained byte for byte. Publication changes concern documentation, examples, ignore/line-ending rules and contributor automation.

The complete checksum/change inventory is `REPOSITORY-MIGRATION-2026-12-04.json` beside this report. That record excludes its own checksum to avoid self-reference.

## Independent clean-export verification

Extracted the supplied archive into a new isolated directory in the VM. Installed locked dependencies from the npm cache, without package lifecycle scripts. Used Node.js 22.14.0, npm 10.9.2, Foundry 1.10.1 and cached Solidity 0.8.24. No signing keys or live deployment were used.

| Check | Observed result |
|---|---|
| `npm ci --ignore-scripts --no-audit --no-fund --offline` | PASS |
| `forge build --offline` | PASS |
| `npm test` after contract compilation | 66 passed, 0 failed |
| `npm run typecheck` | PASS |
| `npm run build` | Web and simulator builds PASS |
| `forge test --offline` | 36 passed, 0 failed, 0 skipped |

Full successful-run output: [publication-clean-export-tests.log](publication-clean-export-tests.log). Compiler lint/deprecation warnings and the Vite bundle-size advisory remain visible in the log; they were not converted into passing deployment evidence.

The first clean `npm test` attempt failed only because the ABI artifact did not exist. The original CI installed Foundry too late and did not compile before those tests. CI and contributor instructions now compile first. The ABI regression is unchanged.

## Publication preparation

- Replaced stale root README wording with repository layout, reproducible setup, configuration and contribution instructions.
- Added contributor instructions, a bug-report template, a pull-request template, a demo configuration and a Docker environment example containing no credentials.
- CI runs source checks on pushes/pull requests without server secrets. Container image/configuration checks are defined separately; they have not been executed here because no container runtime is installed.
- Preserved the earlier server deployment workflow under `deploy/github-actions-deploy.example.yml`, outside the active Actions directory. Publishing source does not auto-deploy a server.
- Added Git/Docker exclusions for local backups and signing material; `.gitattributes` establishes LF text for cross-platform checkouts.
- Corrected the web README's claim that the checked-in configuration is mock mode. It is deliberately unconfigured viem mode.
- Corrected the server runbook to avoid installing a separate nginx service competing with Caddy for ports 80/443.
- Source publication inspection includes credential-pattern/file checks and the three local-UI screenshots. The one literal deployment key is the publicly known default Anvil development key in the local-only signing path, not a funded personal/testnet secret. Such fixture material must never be funded on a public network.

## Material correction to StepFun's feasibility claim

StepFun compared a 60.2-million-gas initialization with Base Sepolia's 120-million block limit. Base's [official limits](https://docs.base.org/specifications/transactions/throughput-and-limits) impose a separate **16,777,216 per-transaction cap**. The [Azul specification](https://docs.base.org/upgrades/azul/exec-engine) confirms it. The fixture therefore does not prove public-chain deployability. The raw reports/source are preserved with a correction banner and the issue is visible in the README.

Also, the mature fixture starts with 256 members but has 236 quit before its long history, leaving 20 paying members. Its measurements should not be represented as the maximum cost for 256 simultaneously active members.

## Still unperformed

Base Sepolia deployment and A01 receipt, explorer source verification, real Rabby/MetaMask acceptance, Docker/Caddy execution, VPS/HTTPS deployment and the complete real-environment acceptance journey remain open. The local injected-provider journey is useful evidence but does not substitute for them. See [known issues](../docs/KNOWN-ISSUES.md).
