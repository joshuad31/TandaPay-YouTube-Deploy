# TandaPay acceptance report — implementation checkpoint

**Date:** December 5, 2026  
**Workspace:** `/home/sandbox/workspaces/TandaPay All/tandapay-core`  
**Overall status:** **Local 70-member bounded-bootstrap implementation, contract tests, tooling, UI controls and Anvil receipts PASS. Base Sepolia deployment remains blocked by the missing TandaPay-dedicated test key/address. Explorer, Docker/HTTPS and real Rabby/MetaMask acceptance remain unperformed.**

## 0. December 5 owner update — 70-member maximum and bounded bootstrap

Joshua authorized a version 1.0 maximum of **70 members** after the 110-member intermediate decision. The contract now defines `MAX_MEMBERS = 70` and `MAX_SUBGROUPS = 17` once; schema, deployer, verifier, UI and tests use those limits. A 71-founder commitment reverts with `CommunityFull()`, an invite at 70 reverts with `CommunityFull()`, and key replacement at 70 preserves the population.

Validation actually run:

- `forge test --gas-report` — **52 passed, 0 failed** across 10 suites, including the randomized invariant (256 runs / 128,000 calls, zero handler reverts).
- `npm test` — **69 passed, 0 failed** across 8 files.
- `npm run typecheck` — **passed**.
- `npm run build` — **passed** for web and simulator.
- `forge build --sizes` — **passed**; TandaPay runtime 20,867 bytes, initcode 21,950 bytes.
- `git diff --check` — **passed**.
- `npm run deploy:local -- --config review/local-bootstrap-70-config.json` — **PASS**.
- `npm run verify:deployment -- --record deployments/31337/Local-Bootstrap-70.json --rpc-only` — **PASS**.
- `npm run resume:bootstrap` against the activated record — **PASS**, with no replacement configuration or calendar regeneration.

Evidence:

- `review/GAS-REPORT-70.md`
- `review/bootstrap-receipts-70.json`
- `review/full-forge-gas-report-70.txt`
- `review/build-sizes-70.txt`
- `deployments/31337/Local-Bootstrap-70.json`
- `review/bootstrap-resume-31337-1796437641634.json`

Interface/protocol changes: `MAX_SUBGROUPS()`, `CommunityFull()`, `keyRotationDigest(uint256,address,uint256,uint256)`, bounded-bootstrap functions/events/status, activation guards on every ordinary mutator, and legacy `initialize(cfg)` reverting with `UseBoundedBootstrap`. No public-testnet or wallet claim is made.

Not separately isolated at 70 members: every held/queued/released refund state and a formal on-time-versus-late `syncTime` differential. Existing regressions still cover those mechanics at smaller sizes; the 70-member suite covers normal refunds, delayed synchronization during fracture/recovery, claims/co-claimants, shortfalls, succession and termination.


Sections 1–4 preserve the December 4 checkpoint for audit history. Where they conflict with Section 0, Section 0 supersedes them.

## 1. Independent review evidence

The previously missing files are present and were read:

- `review/INDEPENDENT-IMPLEMENTATION-REVIEW.md`
- `review/IndependentAudit.t.sol`
- `review/independent-audit-tests.log`
- `review/audit-ui.ts`
- `review/REVIEW-HANDOFF.md`
- `review/TRANSFER-RECEIPT-2026-12-04.json`

The current source initially matched the reviewed SHA-256 identities. The four audit regressions were ported to `test/contract/IndependentAudit.t.sol`; the wrong-period UI regression was adapted to assert the repaired upcoming-period obligation rather than weakening the contract window.

Current independent-audit contract results: **5 passed, 0 failed**, including the late-processing deadline test and an on-time-versus-late convergence differential.

## 2. Unit and static validation

Actually run:

- `npm test` — **66 passed, 0 failed** across 7 files.
- `npm run typecheck` — **passed** for root/tests/tools, web and simulator.
- `npm run build` — **passed** for web and simulator.
- `npm run build:web` after the local UI fixes — **passed**. The checked-in runtime config is deliberately unconfigured; local deployment writes ignored `runtime-config.local.json`.
- `git diff --check` — **passed**.

The web bundle emits Vite's advisory that the main chunk exceeds 500 kB; this is not a test failure.

## 3. Contract validation

- `forge test --gas-report` — **36 passed, 0 failed** across 7 suites.
- Full output: `review/full-forge-gas-report.txt`  
  SHA-256: `98c8d9d620a0e2a2025d721d6c4235b619be32ae6b6342f63ac21451c23c5e2a`
- EIP-170/EIP-3860 size check: `review/build-sizes.txt`. All listed runtime and initcode sizes pass. TandaPay runtime is 17,711 bytes; Lifecycle library runtime is 22,803 bytes.  
  SHA-256: `1d1a58bf1d567f30188fba5f972aad1a15d81bbcfa9f9e29289d00fecc20dcc2`
- Mature-community suite: `review/mature-community-gas-report.txt`  
  SHA-256: `efff95786a8a2c4e10b52924c073fffd46270015bc9d9ce7045d3ad63332f623`

Measured mature writes in the 256-member, 48-month, 20-claim fixture:

| Write | Gas | Result |
|---|---:|---|
| Premium payment | 1,993,796 | PASS ≤ 5M |
| Monthly `syncTime(64)` | 4,254,364 | PASS ≤ 5M |
| File claim | 368,510 | PASS |
| Whitelist claim | 326,396 | PASS |
| Bounded Stage 3 catch-up steps | 257,692 / 4,525,770 / 2,902,879 | PASS ≤ 5M |

**Initialization gas versus Base transaction limits:** the full 256-member fixture measured **60,232,553 gas** for monolithic A01 execution. Base's binding per-transaction cap is **16,777,216 gas**; the 120,000,000 block limit does not override it. Official evidence is saved in `review/base-limits-official.txt`. Therefore the current one-transaction initialization **does not fit Base Sepolia** and must be replaced by bounded staged construction before public deployment. The 12-member local A01 used **4,857,235 gas** and fits, but that does not establish 256-member compliance. The earlier claim of 59.7M headroom was incorrect and is withdrawn.


## 4. Local Anvil deployment, UI transactions and deterministic maintenance

Actually run:

- `npm run deploy:local -- --config /tmp/tandapay-local-config.json` — **PASS**
- `npm run verify:deployment -- --record deployments/31337/Local-Calendar-Acceptance.json --rpc-only` — **PASS**

Deployment record: `deployments/31337/Local-Calendar-Acceptance.json`

- Chain: Anvil `31337`
- Community: `0x8f46f37Ec07D3f52A3D93720793D48E5456C246B`
- Factory: `0x70e0ba845a1a0f2da3359c97e0285013525ffc49`
- Token: `0x998abeb3e57409262ae5b751f60747921b33613e`
- Calendar months: **24 at initialization**
- Explorer: **NOT_APPLICABLE** locally
- A01 transaction: `0x168b4dc104e4a9b7b9574d6de743fd9525550f393c9b4f224af45bc63dccf92d`, block 30, **4,857,235 gas**
- TestToken distribution: **12 labelled test founders**, individual hashes in the record

The deployment path was corrected to broadcast the factory CREATE itself, then each linked library, community CREATE and A01. Post-deploy RPC checks confirmed factory/libraries/community bytecode, immutable identity, token identity, initialized state and 24 months.

### Real UI transaction path (local injected provider)

Evidence: `review/local-ui-journey.json` and three screenshots under `review/`.

- Exact approval: `0x07954c593f9ea31970e23a5d7352aa0300c95e474e8aeeef6e77260dcdece385`, block 43, **45,923 gas**
- Initialization savings-only premium: `0xd58f46ab744e1810f60b5eb19101031ae9d9f88c1c630f63c12f44e19d289569`, block 44, **300,979 gas**
- Result: member savings `110000000`; `firstPaid` set; member nonce `1`
- UI calendar append #1: `0xccfb80d3715076753740ca6418d483550d21c66be88d80617c01f53a286db59e`, block 46, **1,572,688 gas**
- UI calendar append #2: `0xfa00d9a04162aa907f5d4d338b7f2bc7d2b14c665b3cf3e3dc77585b679a50f5`, block 48, **1,572,765 gas**
- Calendar remaining moved **48 → 72** in the final UI append; total `monthCount` is **72**

This exercised the production SPA, transaction preview, wallet request, confirmation wait, direct-read refresh and manual calendar fallback. It used an injected EIP-1193 provider backed by unlocked Anvil accounts. It is **not** Rabby/MetaMask evidence.

The journey also exposed and fixed three real UI issues: unnamed `monthConfig()` tuple outputs were read as objects, the initialization deadline displayed the current-month start instead of the next Stage 1 opening, and an approval transaction preview incorrectly required a prior approval.


## 5. UI and wallet implementation checks

Implemented and unit-tested:

- explicit initialization/ordinary premium obligation target;
- one human-text to minor-unit conversion shared by approval, preview and payment;
- keccak-256 canonical-JSON filing/review/pledge commitments;
- EIP-6963 discovery/picker foundation, `rdns` persistence, provider event handling, chain add/switch, `wallet_watchAsset`, rejection/pending-request normalization;
- strict real-mode runtime config validation and positive deployment-block requirement;
- Multicall3 batching with direct-read fallback for Anvil, configurable log chunks and IndexedDB history cache;
- calendar remaining, permissionless deterministic append and bounded catch-up status;
- corrected unnamed calendar tuple decoding, initialization deadline display and approval-preview gating.

Not performed: clean-browser Rabby-only, MetaMask-only, both-installed, account-switch, real-signature or real-wallet transaction checks.

## 6. Server package

Created `deploy/` with multi-stage Docker build, Compose, Caddy HTTPS/CSP/caching, read-only rate-limited RPC proxy, runtime-config mount, health/smoke script, CI workflow, Ubuntu runbook and a test-only keeper service template.

Actually run: Node syntax checks, temporary static-server smoke, runtime mode/chain check, `/healthz`, Base Sepolia RPC proxy chain-ID check and forbidden `eth_sendRawTransaction` rejection (HTTP 403). Evidence: `review/server-component-smoke.json`.

Not performed: Docker image build, Caddy/Compose deployment, VPS provisioning, DNS/certificate issuance or HTTPS journey. Docker, Podman, Buildah and nerdctl are unavailable in this environment. Hosting/domain/certificate details are not supplied.

## 7. Base Sepolia checkpoint

Owner decisions are recorded in `docs/OWNER-DECISIONS-TESTNET.md` and supersede the old D-1–D-13 recommendations for this test stage.

Actually verified:

- RPC `https://sepolia.base.org` reports chain ID **84532**;
- block gas limit **120000000**;
- explorer `https://sepolia.basescan.org`;
- evidence: `review/base-sepolia-preflight.json`.

Not performed:

- Base Sepolia deployment or A01 receipt;
- explorer verification of contract/libraries;
- real Rabby or MetaMask transaction;
- real HTTPS server journey;
- complete end-to-end acceptance sequence.

**Specific blocker:** no TandaPay-dedicated funded Base Sepolia test key/address was present. The Pledge-to-Pay key was not reused. Provide the dedicated TandaPay key-file path or funded address; ETH on Ethereum Sepolia is not sufficient. Explorer API access is needed only for source verification.

## 8. Remaining stage-specific inputs

- Dedicated TandaPay Base Sepolia test key/address for deployment and founder funding.
- Explorer API access if source verification is attempted.
- Hosting/domain/DNS/certificate contact for HTTPS.
- GitHub/server access only for publication or CI/CD.
- Monitoring destination only for alerts.
- Production chain/token/community parameters and explicit approval only before mainnet.

D-8 and D-9 are resolved. Do not describe D-1 through D-13 as a single unresolved blocker.

## 9. Completion boundary

The December 5 checkpoint establishes the 70-member maximum, authenticated resumable bounded bootstrap, fully-active 70-member gas coverage, randomized ledger invariants, local transaction receipts and static builds. It does **not** establish Base Sepolia deployment, explorer verification, real Rabby/MetaMask acceptance, Docker/HTTPS acceptance or release completion.
