# TandaPay successor handoff — implementation completion package

**Prepared:** December 4, 2026  
**Workspace:** `/home/sandbox/workspaces/TandaPay All/tandapay-core`  
**Status:** substantial implementation and local/injected-provider UI validation exist. Base Sepolia deployment awaits the dedicated TandaPay test key/address; explorer, Docker/HTTPS and real Rabby/MetaMask acceptance remain unperformed. **For the current checkpoint, read `HANDOFF-OUTSIDE-VM.md` and `docs/OWNER-DECISIONS-TESTNET.md` first; they supersede the older D-1–D-13 status below.**

## 1. Read first, in this order

1. `docs/Updates/STEPFUN-COMPLETION-BRIEF.md` — authoritative scope for the next package; copied from `/home/sandbox/workspaces/STEPFUN-COMPLETION-BRIEF.md`.
2. `docs/Updates/TandaPay-Governing-Principles.md` — top protocol authority.
3. `docs/Updates/TandaPay-Architecture-Answers-StepFun.md` — second authority; use this 741-line Updates copy with Addendum B, not the older workspace-root copy.
4. `docs/Updates/TandaPay-Decision-Log.md`.
5. `docs/Updates/TandaPay-Spec-Corrections-for-StepFun.md`.
6. `docs/Updates/Reply-to-StepFun-Build-Inputs.md`.
7. `docs/TANDAPAY-COMPLETE-SPECIFICATION.md`, `docs/TANDAPAY-TRANSACTION-MATRIX.md`, `docs/TANDAPAY-UI-TRANSACTION-FLOWS.md`, and `docs/TANDAPAY-DECISIONS-AND-COVERAGE.md` as needed.
8. `PROGRESS.md`, especially the final implementation section.

The completion brief adds to the Governing Principles; it does not reopen them. If a fix appears to change rights, money flows, eligibility, deadlines or termination, stop and ask the owner.

## 2. Repository and environment

- Latest commit: `a1fa8b7 TP-P0.2: add reviewed deterministic protocol kernel`.
- The working tree is intentionally dirty. TP-P0.3 documentation, contracts, simulator, web app, deployment material and tests are uncommitted.
- Inspect `git status --short` and `git diff --check`; do not discard existing work.
- Prior specification package: `docs/Archive/Pre-Governing-Principles-2026-12-03/`.
- Older draft: `docs/TANDAPAY-SPECIFICATION-BASELINE-R1.md`.
- Preserve TP-P0.2 `src/` and `test/kernel.test.ts`.

Toolchain:

```bash
export PATH=/home/sandbox/.local/bin:/home/sandbox/.foundry/bin:$PATH
node --version   # v22.14.0
npm --version    # 10.9.2
forge --version  # 1.10.1
```

Dependencies are installed.

## 3. Completed and verified work

### Simulator

- `simulator/src/engine.ts`: deterministic bigint TP-P0.3 engine.
- `simulator/src/index.ts`: presets and 0–40% defection sweep.
- `simulator/src/cli.ts`: preset, sweep, preview and JSON-scenario CLI.
- React/Vite simulator with configurable size/CR, per-member previews, historical scenarios and JSON export.
- `test/p03/engine.test.ts`: 23 tests.
- Finding: tested 22-member topologies first terminated around 30–40% actual defection, not 18–27%. This is a simulator result, not a validated guarantee.

### Contracts

- `contracts/TandaPay.sol` and linked libraries: Lifecycle, Member, Claim, Settlement, Role and View.
- `contracts/lib/SafeERC20.sol`, `contracts/test/TestToken.sol`.
- `contracts/script/Deploy.s.sol` and restricted factory.
- 25 Foundry tests in `test/contract/`.
- Runtime **16,383 bytes**; initcode **17,466 bytes**; ABI 185 entries.
- Deployment script successfully deployed and initialized a community on Anvil.

### Web app

- Static React/TypeScript SPA in `web/`, viem and injected EIP-1193 wallets.
- Base, Polygon, Base Sepolia, Polygon Amoy and custom EVM configuration.
- Direct RPC getters/structs/events; no backend or required indexer.
- `web/src/abi.ts` generated from compiled ABI.
- Twelve pages: Dashboard, Premiums, Claims, Claim review, Stage 3, Savings & shortfalls, Refunds, Exits, Roles & succession, Time sync, Termination, History/receipts.
- Separate approval/payment, transaction recovery, stale-quote checks, BroadcastChannel multi-tab locks.
- CSV/ICS/print exports, optional browser notifications, WebCrypto evidence encryption.
- Mock mode and `?mockStage=stage3`.
- Browser checks passed after fixes for navigation, approval preview, calendar export, focus containment, Stage 3, tablet layout, console and wording.

### Documentation

`README.md`, `DEPLOYING-WITH-AN-AI-AGENT.md`, deployment/evidence guides, YouTube charter, pledge, claim procedure and GPL-3.0 `LICENSE`.

### Last verified results

```text
npm test          50 passed (21 TP-P0.2 + 23 simulator + 6 ABI/plan)
npm run typecheck passed
npm run build     web and simulator builds passed
forge test        25 passed, 0 failed
forge build --sizes passed with default EVM limits
git diff --check passed
```

These establish a baseline, not completion of the new brief.

## 4. Remaining authoritative scope

Only four deliverables remain:

1. Smart contracts/libraries.
2. Contract deployer, config tooling and post-deploy verification.
3. Browser UI against a real deployment through Rabby and MetaMask.
4. Server deployment of the UI.

Do not rewrite charters, pledge, claim prose, YouTube templates, simulator behavior or TP-P0.2 unless a build breaks.

Done means: public-testnet deployment, real HTTPS server, and the full end-to-end journey with both wallets and real transaction hashes.

## 5. P0 contract defects

### C1 — Unbounded gas growth

`_assertLedgerImpl` performs all-time scans:

- `_unallocatedImpl`: every period ever created.
- `_savingsTotalImpl`: every member ID ever issued.
- `_claimLiabilitiesImpl`: every period × every member, then every claim.

Other all-time/nested scans exist over refunds, shortfalls, claims, subgroups and members. `_syncThroughImpl` can process several months after inactivity and multiply cost. EIP-7825's 16,777,216 transaction gas cap can eventually make writes unusable.

Required repair:

1. Maintain running totals at each mutation: `totalUnallocated`, `totalSavings`, `totalClaimLiabilities`, per-status refund totals, per-escrow open-shortfall residual, per-period has-whitelisted-claim flag and claim-ID list.
2. Keep full recomputation only in view-only `auditLedger()`.
3. Add invariant tests comparing running totals with full recomputation after actions.
4. Bound loops to relevant period/member/claim/escrow indexes; remove members×members and refunds×members nesting.
5. Make catch-up resumable with `syncTime(maxSteps)` or equivalent; leave remaining transitions pending.
6. Add gas suite: 256 members, 48 months, 20+ claims, many refunds/shortfalls. Acceptance: every write ≤5,000,000 gas and no growth with past-period count.
7. Commit `forge test --gas-report` output under `review/`.

Use function names rather than old line numbers; they will move.

### C2 — Late processing extends cure deadlines

Catch-up passes the caller's processing timestamp into Stage 3 close, incorrectly starting cure windows late.

Required:

- Compute deadlines from scheduled effective instants.
- Process due consequences chronologically, including already-expired cure windows.
- Make `test_Late_processing_must_not_extend_premium_cure` pass.
- Add a differential test: identical state whether sync is on time or weeks late.

**Missing artifacts:** the brief references `review/INDEPENDENT-IMPLEMENTATION-REVIEW.md` and `review/IndependentAudit.t.sol`, but neither exists in the workspace. Obtain them from the owner/reviewer before claiming F1–F4 are fixed. The brief says two of four audit tests fail today.

## 6. P1/P2 contract work

### C3 — Calendar provisioning

Current contract advances only through pre-loaded months; default is six months and UTC-only.

Required:

- Add `tools/calendar.ts` using IANA data to emit `MonthConfig[]`.
- Test DST, February/leap years, 30/31-day months and year rollover.
- Provision at least 24 months at initialization.
- Add `calendarMonthsRemaining()`.
- UI warns secretary/deployer below six months.
- Owner decision D-8 required for authority if deployer key is lost.

### C4 — Tests

- Move passing versions of all four independent audit tests into `test/contract/`.
- Fuzz premium quote rounding, refund/award division and shortfall allocation.
- Stateful handler invariant for `B = U + S + Q + L + X` and running-total equality.
- Ordinary next-period premium test, not only initialization payment.

### C5 — Cleanup

- Delete stale root `script/Deploy.s.sol`; canonical script is `contracts/script/Deploy.s.sol`.
- Vendor pinned forge-std or remove stale `remappings.txt` entry.
- Satisfy the independent review's six-point acceptance list once obtained.

## 7. Deployer work

### D1 — Missing documented commands

Docs command these, but `package.json` does not define them:

```bash
npm run deploy:local -- --config <community-config.json>
npm run deploy:testnet -- --config <community-config.json>
npm run deploy:l2 -- --chain base --config <community-config.json>
npm run deploy:l2 -- --chain polygon --config <community-config.json>
```

Wrappers must: validate config with JSON schema; refuse chain-ID mismatch; generate calendar; check token code/decimals/symbol; run `forge script contracts/script/Deploy.s.sol --broadcast`; verify and write deployment record.

### D2 — Hash handling

Accept exact `bytes32` charter/community hashes and store unchanged. Reject non-32-byte values. Do not keccak hash the text of an existing hash. Testnet placeholder must be explicit.

### D3 — Key handling

- No raw `PRIVATE_KEY` for testnet/mainnet.
- Support Foundry `--account`, `--ledger`, `--trezor`.
- Raw Anvil key only for chain 31337, with a test.
- No secrets in records, config, repo or web build.

### D4 — Post-deploy/explorer verification

Implement `npm run verify:deployment`: RPC verification, explorer verification of contract and every linked library, and `deployments/<chainId>/<community>.json` with addresses, libraries, bytecode hashes, tx hashes, blocks, deployment block, sanitized config and PASS/STOP. Generate `runtime-config.json` from the record.

### D5 — Testnet roster

`npm run testnet:roster`: generate throwaway founder keystores, fund test gas/tokens and print Rabby/MetaMask import instructions. Label test-only.

## 8. Web UI and wallet work

### W1 — Premium targets wrong period

Stage 1 pays the **next** period, but UI uses `currentPeriodId`.

Model the payment obligation target explicitly, including initialization. Use it for quote, paid flag, allowance preview, deadline and calldata. Fix the regression asserting the wrong behavior.

### W2 — Amount unit mismatch

Field starts in raw minor units while payment parsing multiplies by 1,000,000.

Field must hold human text (`110.00`); one conversion returns validated bigint minor units. Approval, preview and payment use that same bigint. Add screen tests for default, integer, decimal, underpayment and overpayment.

### W3 — Filing commitments are not hashes

`hash32` pads/truncates text. Replace with documented keccak256 or SHA-256 over canonical JSON of the full filing payload. Use in Claims, ClaimReview and Roles. Prove narrative, URL or evidence changes alter the commitment.

### W4 — EIP-6963 multi-wallet support

Current app only uses `window.ethereum`.

Required:

- EIP-6963 discovery and wallet picker with names/icons.
- Fallback to `window.ethereum` only if none announce.
- Remember selection by `rdns` (`io.rabby`, `io.metamask`).
- Listen to `accountsChanged`, `chainChanged`, `disconnect`.
- Switch network; on `4902`, add chain then retry.
- Offer `wallet_watchAsset`.
- Handle `4001` and `-32002` as normal states.
- Wait for confirmation count from deployment record.

### W5 — Real mode

- Production refuses mock mode except explicit demo path.
- Serve generated `runtime-config.json` with `mode: viem`.
- Zero addresses are hard errors.
- Correct `web/README.md` to document actual getters/events, not nonexistent projection methods.

### W6 — RPC scaling

- Batch reads with Multicall3 or bounded/paged views.
- Configurable log chunk size; provider caps may be below 50,000 blocks.
- Deployment block from record; IndexedDB cache; fetch only new blocks.
- Configured production RPC, not public rate-limited defaults.

### W7 — Calendar/keeper status

Show calendar months remaining, state-behind/A30 status and bounded catch-up progress.

## 9. Server deployment — hard requirement

Create `deploy/` with:

- Multi-stage Dockerfile: Node 20 web build → minimal Caddy/nginx.
- `docker-compose.yml`.
- Caddy automatic HTTPS preferred; HTTP redirect and HSTS.
- Runtime config mounted outside image and served `no-store`.
- Hashed assets immutable cached; `index.html` no-cache.
- Strict CSP with configured RPC/evidence/corpus origins; no `unsafe-eval`; `frame-ancestors 'none'`.
- `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`.
- Self-host fonts; remove Google Fonts import.
- Required `/rpc` proxy if API key is used: server-side key injection, read methods only, per-IP rate limit.
- `/healthz` and smoke script validating site, viem mode and RPC chain ID.
- Optional read-only monitor; no keys.
- GitHub Actions: tests, typecheck, Foundry tests, image build and SSH deploy on tag.
- `deploy/SERVER.md`: Ubuntu LTS, firewall 22/80/443, SSH keys, upgrades, DNS, deploy, config change, rollback, certificates.

The protocol must not depend on the server. Keep IPFS/GitHub Pages secondary.

## 10. Owner inputs still required

None were supplied in the repository. Stop and ask if missing.

| ID | Input | Recommended default |
|---|---|---|
| D-1 | Production chain | **Base mainnet 8453** |
| D-2 | Test chain | Base Sepolia 84532 |
| D-3 | Token | Native USDC from Circle official list; accept upgrade/freeze risk |
| D-4 | RPC provider/keys | Separate deployer and domain-locked/proxied web keys |
| D-5 | Hosting | Small Linux VPS in Joshua's account |
| D-6 | Domain/DNS/email | Owner-supplied |
| D-7 | Deployer key | Hardware wallet or Foundry keystore; never share raw key |
| D-8 | Calendar authority if deployer lost | Secretary append permission or accepted documented risk |
| D-9 | Gas-funded sync keeper | No; read-only monitor |
| D-10 | Explorer API key | Etherscan V2 multichain key |
| D-11 | Mainnet parameters | Required only before mainnet |
| D-12 | GitHub repo/deploy SSH | Required for CI/CD |
| D-13 | Alert destination | Email or webhook |

Testnet can use generated roster/parameters. Mainnet needs D-11 and owner sign-off.

## 11. Required order of work

1. Obtain missing independent review and audit test files.
2. Fix C1/C2; add C4 tests; run full Foundry suite and gas report.
3. Implement D1–D3; deploy locally on Anvil.
4. Implement W1–W5; test against local deployment.
5. Implement C3, W6, W7 and remaining P1/P2 items.
6. Implement server deployment and deploy to owner VPS.
7. Deploy Base Sepolia with scripted deployer and generated roster.
8. Run full public-testnet/HTTPS acceptance with Rabby only, MetaMask only and both installed.
9. Write `review/ACCEPTANCE-REPORT.md` with hashes, explorer links, wallet/server results and unperformed items.
10. Mainnet only after owner sign-off and D-11.

## 12. End-to-end acceptance evidence

On public testnet through HTTPS:

1. Deploy/initialize 12+ members in 3+ subgroups; record hashes.
2. Verify contract/libraries on explorer.
3. Clean profiles: Rabby only, MetaMask only, both installed.
4. Wrong-network detection, chain add/switch, connect, account switch, dashboard.
5. Initialization savings-only approval/payment; compare preview, transfer and balances.
6. Ordinary next-period premium through real screen.
7. File, whitelist, finalize and defect; late-sync deadline differential.
8. Withdraw refund.
9. Attach C1 gas report.
10. Acceptance report separating unit, local EVM, public testnet, wallet, server and unperformed checks.

Never invent a hash, result or URL. If input is missing, report STOP and name it.

## 13. Current acceptance boundary

Performed:

- Unit tests and local Anvil deployment.
- Static production builds.
- Mock browser UI verification.

Not performed:

- Independent F1–F4 reproduction/fix verification; review artifacts absent.
- C1 mature-community gas suite.
- Public testnet deployment.
- Explorer verification.
- Real Rabby or MetaMask transaction.
- HTTPS server deployment.
- End-to-end acceptance report.

## 14. Guardrails

- No contract-level voting.
- No custody or embedded wallet.
- No sponsored gas.
- No TandaPay-operated evidence service.
- No protocol change without owner approval.
- Do not modify Pledge-to-Pay.
- Mock interactions are not real-wallet evidence.
- On-chain state is source of truth; server is static hosting and optional RPC proxying only.

