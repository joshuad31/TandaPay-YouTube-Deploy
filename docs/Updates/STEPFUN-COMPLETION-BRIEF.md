# StepFun completion brief: contracts, deployer, wallet web UI, server deployment

**To:** StepFun
**From:** Joshua (owner), prepared December 4, 2026
**Status of this brief:** authoritative scope for the next work package. It adds to, and does not reopen, the Governing Principles, the Architecture Answers, the Decision Log, the Spec Corrections and `docs/Updates/Reply-to-StepFun-Build-Inputs.md`.

## 0. Scope and how to read this

Your remaining job is limited to four deliverables:

1. **Smart contracts** (`contracts/TandaPay.sol` and its libraries).
2. **Contract deployer** (the Foundry script, config tooling and post-deploy verification).
3. **Browser web UI** working against a real deployed contract through **Rabby** and **MetaMask**.
4. **Server deployment** of the web UI. This is a **hard requirement** and replaces "hosting is optional" wherever earlier docs say that.

Out of scope for this package: charters, pledge wording, claim-procedure prose, YouTube templates, the simulator's behavioral model, and the TP-P0.2 kernel. Do not edit them except where a build breaks.

The work is **not done** until a fresh community has been deployed to a public testnet with the scripted deployer, the web app is served from a real HTTPS server pointed at that contract, and the end-to-end journey in §6 has been executed with both Rabby and MetaMask, with real transaction hashes recorded. Mock-mode clicks do not count as evidence.

Priority labels: **P0** blocks any real use. **P1** blocks release. **P2** should ship but does not block.

---

## 1. Current state (what was verified)

- The contract covers roughly 85–90% of the specification. Its 25 Foundry tests and 50 TypeScript tests pass, and bytecode fits EIP-170. That work stands.
- The independent review (`review/INDEPENDENT-IMPLEMENTATION-REVIEW.md`) reproduced four high-priority defects, F1–F4. Its regression tests are in `review/IndependentAudit.t.sol`; two of its four tests fail today.
- `web/public/runtime-config.json` ships `"mode":"mock"`. The app has never completed a real wallet journey, and no public-testnet deployment exists.
- The live premium-payment path in the web app cannot succeed (F2 + F3 below).
- Gas cost of almost every state-changing call grows with the age of the community, which will eventually freeze it (C1 below).

---

## 2. Smart contract work

### C1 (P0). Unbounded gas growth will freeze a mature community

`_assertLedgerImpl` runs at the end of nearly every state-changing call (`TandaPay.sol` lines 699, 808, 972, 1143, 1308, 1385, 1453, 1506, 1574). It calls:

- `_unallocatedImpl`: loops over **every period ever created** (`ds._periodIds`, line 597).
- `_savingsTotalImpl`: loops over every member ID ever issued (line 599).
- `_claimLiabilitiesImpl`: loops over **every period × every member** (lines 601–603), then **every claim ever filed** (line 605).

Elsewhere, scans over `ds._refunds`, `ds._shortfalls` and `1..nextClaimId` are all-time arrays that never shrink (for example lines 755, 946, 949, 1028, 1125, 1222–1290, 1315–1343, 1424, 1497–1502, 1518–1564, 1603). Some are nested: refunds × members (1028, 1502), subgroups × members (1150–1165, 1351–1362), members × members (1014). `_syncThroughImpl` (line 669) can also advance several months in one transaction after a quiet period, multiplying all of this.

With `MAX_MEMBERS = 70`, 36 months of history still makes cold storage reads a material gas risk in `_claimLiabilitiesImpl` alone, about 19M gas, before any real work. Ethereum's Fusaka upgrade (EIP-7825) caps a single transaction at 2^24 = 16,777,216 gas, and L2s are adopting the same cap (see Base's Azul execution-engine notes). Once the invariant check exceeds the cap, **every payment, defection, withdrawal and `syncTime` reverts and funds are stuck**. Smaller communities hit it later, but they all hit it.

Required fix:

1. Replace every all-time scan used on a write path with **running totals** maintained at each mutation: `totalUnallocated`, `totalSavings`, `totalClaimLiabilities`, per-status refund totals (already partly present in `_refundTotals`), per-escrow open-shortfall residual, per-period "has whitelisted claim" flag and claim-ID list.
2. Keep the full recomputation as a **view-only** `auditLedger()` function, plus a Foundry invariant test that asserts the running totals equal the full recomputation after every action.
3. Bound everything that remains: per-period loops may iterate only that period's members or claims; refunds/shortfalls must be indexed per member and per escrow, not scanned globally. Remove members×members and refunds×members nesting.
4. Make time catch-up resumable. `syncTime(maxSteps)` (or an equivalent bounded variant) must process at most N due transitions per call and leave the rest pending, so a long-idle community can always be unstuck by repeated calls. Each step must still use the **original scheduled timestamps** (see C2).
5. Add a gas test suite: a fully-active 70-member community, at least 36 months of history, claims/co-claimants, many refunds and shortfalls. Report gas for every external write function. **Acceptance: no write path exceeds 16,777,216 gas; any write above the 5,000,000 engineering target requires a documented measured exception.** Commit the report (`forge test --gas-report` output) to `review/`.

### C2 (P0). Delayed processing extends cure deadlines (review F1)

`_syncThroughImpl` passes the caller's processing timestamp into `_closeStage3`, which then sets cure deadlines from the late timestamp. The specification (TIME-03, TIME-06) starts the timers at the **scheduled** Stage 3 close.

Fix: every transition, deadline, freeze and halt must be computed from its scheduled effective instant. During catch-up, process each due consequence in chronological order, including cure windows that have already expired. Make `test_Late_processing_must_not_extend_premium_cure` in `review/IndependentAudit.t.sol` pass, and add a differential test: the same sequence of authorized actions produces identical state whether `syncTime` is called on time or weeks late.

### C3 (P1). Calendar provisioning is a liveness risk

The contract only advances through months the deployer has pre-loaded (`appendCalendarMonths`, line 275, `onlyDeployer`). The local default calendar is 6 months, UTC only (`_defaultCalendar`). No tool in the repo generates `MonthConfig` records from an IANA zone. If the deployer key is lost or the deployer stops appending, **the community stops advancing**.

Required:

1. Ship a calendar generator (`tools/calendar.ts`) that uses the IANA database (`Intl`/Temporal or a pinned tz library) to emit `MonthConfig[]` JSON for a zone and a month range, with tests for DST transitions, 28/29/30/31-day months and year rollover, matching `contracts/CALENDAR.md`.
2. Provision at least **24 months** at initialization.
3. Expose a `calendarMonthsRemaining()` view. The web app must warn the secretary and deployer when fewer than 6 months remain.
4. Owner decision needed (see §7, D-8): who may append months if the deployer key is unavailable. Until decided, document the risk plainly in the deployment record.

### C4 (P1). Test-suite gaps

- Add the passing versions of all four `IndependentAudit.t.sol` tests to `test/contract/`.
- Add Foundry fuzz tests for premium quote rounding, refund/award division and shortfall allocation.
- Add a stateful invariant test (handler-based) for `B = U + S + Q + L + X` and the running-total equality from C1.
- Add a test that pays the **next** period premium in an ordinary month, not just the initialization payment.

### C5 (P2). Clean-up

- `foundry.toml` points `script` at `contracts/script`; the root `script/Deploy.s.sol` is a stale duplicate that deploys without the factory. Delete it so nobody runs the wrong one.
- `remappings.txt` references `forge-std` but there is no `lib/` folder. Either vendor forge-std (pinned) or remove the remapping.
- The independent review's six-point acceptance list (§"Practical repair and acceptance scope") is mandatory.

---

## 3. Contract deployer work

### D1 (P0). The documented deploy commands do not exist

`DEPLOYING-WITH-AN-AI-AGENT.md` and `docs/DEPLOYMENT.md` tell the agent to run `npm run deploy:local`, `deploy:testnet` and `deploy:l2 -- --chain base`. **`package.json` has none of these scripts.** Add them, each as a thin wrapper that:

1. Reads one community config JSON (schema in `docs/DEPLOYMENT.md` §3) and validates it with a JSON schema before anything is sent.
2. Refuses to run if the RPC's `eth_chainId` differs from the config's `chainId`.
3. Generates the calendar (C3), checks the token (`code` exists, `decimals()==6`, symbol), then runs `forge script contracts/script/Deploy.s.sol` with `--broadcast`.
4. Runs the post-deploy verification in D4 and writes a deployment record.

### D2 (P0). Charter hash and community ID are double-hashed

`Deploy.s.sol` does `keccak256(bytes(envOr("CHARTER_HASH", ...)))`. If a real SHA-256 hex hash is supplied, the contract stores the keccak of that **text**, not the hash. Same for `COMMUNITY_ID`. Accept a `bytes32` hex value and store it as-is; reject anything that is not 32 bytes. Charter content is out of scope, but the field must be correct; on testnet use an explicit placeholder hash and record it as such.

### D3 (P0). Key handling

- Never read a raw `PRIVATE_KEY` from the environment for testnet or mainnet. Support `--account` (Foundry encrypted keystore), `--ledger` and `--trezor`. Keep the raw key path for Anvil only.
- Remove the hard-coded Anvil key path from any non-31337 branch (it is already gated; keep it that way and add a test).
- No secret may ever be written to the deployment record, the config file, the repo or the web build.

### D4 (P1). Post-deploy verification and explorer verification

- Implement §8 of `docs/DEPLOYMENT.md` as a script (`npm run verify:deployment`) that reads everything through RPC and fails loudly on any mismatch.
- Verify the TandaPay contract **and every linked library** on the block explorer (`forge verify-contract` with library link arguments, using an Etherscan-family API key).
- Write `deployments/<chainId>/<community>.json` containing addresses, library addresses, bytecode hashes, transaction hashes, blocks, the deployment block number (the web app needs it), config with secrets removed, and PASS/STOP.
- Emit a ready-to-serve `runtime-config.json` from that record, so the server deployment (§5) never needs hand-typed addresses.

### D5 (P1). Testnet founder roster

A testnet community needs at least 12 founder addresses in 3+ subgroups. Provide `npm run testnet:roster` that generates throwaway founder keystores, funds them with test gas and test tokens from the deployer, and prints which ones to import into Rabby and MetaMask for §6. Label them clearly as test-only.

---

## 4. Web UI and wallet integration (Rabby and MetaMask)

### W1 (P0). Premium payment targets the wrong period (review F2)

`viem.ts` (lines 192 and 325), `Premiums.tsx` (line 20) and `plans.ts premiumPlan` all use `currentPeriodId`. During Stage 1 the payment is for the **next** period, so the contract reverts with `WindowClosed()`, and the "Paid" badge reads the wrong period. Model the payment obligation's target period explicitly (with its own initialization case) and use that one value for quote, paid flag, allowance preview, deadline and calldata. Fix the existing web regression that asserts the wrong behavior.

### W2 (P0). Approval and payment amounts disagree by 10^6 (review F3)

The amount field starts as raw minor units, approval sends it raw, payment runs it through `parseAmount` (×1,000,000). Create one conversion boundary: the field holds human text (for example `110.00`), one function converts it to a validated `bigint` of minor units, and approval, preview and payment all use that same `bigint`. Add screen-level tests for untouched default, integer edit, decimal edit, underpayment and overpayment.

### W3 (P0). Filing commitments are not hashes (review F4)

`hash32` in `plans.ts` pads and truncates text to 32 bytes. Replace it with `keccak256` (or SHA-256, pick one and document it) over a canonical JSON encoding of the full filing payload. Use it in Claims, ClaimReview and Roles. Add tests proving that a change to narrative, URL or evidence changes the commitment.

### W4 (P0). Multi-wallet discovery: Rabby and MetaMask both installed

`connect()` uses only `window.ethereum` (viem.ts line 64). When both Rabby and MetaMask are installed they compete for that object, so the user cannot reliably choose. Required:

1. Implement **EIP-6963** provider discovery. Show a wallet picker listing each announced wallet by name and icon; fall back to `window.ethereum` only if nothing announces.
2. Remember the chosen wallet by its EIP-6963 `rdns` (`io.rabby`, `io.metamask`) and reconnect to the same one on reload.
3. Subscribe to `accountsChanged`, `chainChanged` and `disconnect` on the chosen provider and refresh state or clear the session. There are no such listeners today.
4. Wrong network: call `wallet_switchEthereumChain`; on error code `4902` call `wallet_addEthereumChain` with the configured chain's name, RPC, explorer and native currency, then retry. Today the switch path fails for chains the wallet does not know (for example Base Sepolia in a fresh MetaMask).
5. Offer `wallet_watchAsset` so members can add the community token to their wallet.
6. Handle user rejection (`4001`) and pending-request (`-32002`) as normal, non-fatal states with clear text.
7. Wait for receipts with a configured confirmation count from the deployment record, not the viem default.

### W5 (P0). Turn off mock mode for real deployments

- The production build must refuse to start in mock mode unless the URL is explicitly a demo path. A production server must serve the generated `runtime-config.json` from D4 with `"mode":"viem"`.
- Validate `runtime-config.json` at load; zero addresses (as in `config.example.json`) are a hard error, not a silent fallback.
- Correct `web/README.md`: it documents projection methods (`getCommunitySnapshot`, `getMembers`, `getEvents`) that the contract does not have. Document what the adapter actually reads.

### W6 (P1). RPC load grows with community size and age

- `getSnapshot` issues one RPC call per member, claim, refund and shortfall, then another per member for `contribution` and `isCovered`. Batch these with **Multicall3** (deployed at the same address on Base, Polygon and their testnets) or add bounded view functions that return pages.
- `history()` scans logs from `deploymentBlock` in 50,000-block chunks. Many providers cap `eth_getLogs` at 10,000 blocks or fewer, and if `deploymentBlock` is 0 the app scans the entire chain. Make the chunk size configurable, set `deploymentBlock` from the deployment record, cache results in IndexedDB, and fetch only new blocks on refresh.
- Do not default to public RPCs such as `polygon-rpc.com` or `mainnet.base.org` for production; they are rate-limited. Use the configured RPC (see §5 RPC proxy).

### W7 (P1). Show calendar and keeper status

Show months of calendar remaining (C3), "state is behind" with the Process due transitions (A30) button, and the bounded catch-up progress from C1.4.

---

## 5. Server deployment (hard requirement)

The app stays a static SPA with direct RPC reads; nothing in the protocol may depend on the server. But a real, reproducible server deployment must ship in the repo and be executed on testnet.

### Required deliverables

1. **`deploy/` folder** with a `Dockerfile` (multi-stage: Node 20 build of `web/` → minimal Caddy or nginx image serving `web/dist`) and a `docker-compose.yml`.
2. **HTTPS:** Caddy with automatic Let's Encrypt certificates (preferred), or nginx + certbot with auto-renewal. HTTP redirects to HTTPS. HSTS enabled.
3. **Runtime config outside the image:** `runtime-config.json` is mounted from the host (generated by D4), served with `Cache-Control: no-store`. Changing contract or RPC must not require a rebuild.
4. **Caching:** hashed assets under `assets/` served `Cache-Control: public, max-age=31536000, immutable`; `index.html` served `no-cache`.
5. **Security headers:** a strict Content-Security-Policy whose `connect-src` lists only the RPC origin(s), evidence origin and corpus origin from config; no `unsafe-eval`; `frame-ancestors 'none'`; `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`. Self-host fonts (drop the Google Fonts import) so CSP stays tight.
6. **RPC proxy (required if the RPC URL contains an API key):** a key embedded in a static bundle is public. Either use a provider key locked to the site's domain, or add a small reverse-proxy route (`/rpc`) in Caddy/nginx that forwards JSON-RPC to the provider with the key injected server-side, rate-limited per IP and allowing only read methods. Write methods such as `eth_sendRawTransaction` are not needed, because wallets broadcast through their own RPC. The key lives in a server env file, never in git.
7. **Health check:** `/healthz` returns 200; a smoke script checks the site loads, `runtime-config.json` has `mode: viem`, and the configured RPC answers `eth_chainId` with the expected chain.
8. **Monitor (optional but recommended):** a read-only cron job on the server that alerts (email or webhook) when `pendingTime()` shows the community is behind, when calendar months remaining < 6, or when an emergency deadline is open. It holds **no keys**. A gas-funded keeper that calls `syncTime` is an owner decision (D-9).
9. **CI/CD:** a GitHub Actions workflow that runs `npm test`, `npm run typecheck`, `forge test`, builds the image, and deploys to the server over SSH on tag. Rollback = redeploy the previous image tag.
10. **Runbook:** `deploy/SERVER.md` with provisioning steps (Ubuntu LTS VPS, firewall open on 22/80/443 only, SSH keys only, unattended security upgrades), DNS setup, first deploy, config change, rollback and certificate troubleshooting.
11. Keep the IPFS/GitHub Pages instructions as secondary options, but the server path is the primary, tested one.

---

## 6. End-to-end acceptance (must be executed, with evidence)

On the chosen public testnet, using the scripted deployer and the HTTPS server:

1. Deploy and initialize a 12+ member, 3+ subgroup community. Record all hashes.
2. Verify contract and libraries on the explorer.
3. Open the HTTPS site in a clean browser profile with **Rabby only**, then **MetaMask only**, then **both installed**; pick each wallet through the EIP-6963 picker.
4. With each wallet: wrong-network detection, add/switch chain, connect, account switch mid-session, read dashboard.
5. Initialization (savings-only) payment: approve exact amount, pay, compare preview to mined transfer and resulting balances.
6. Advance to the next Stage 1 (use a short testnet calendar or `evm_increaseTime` on a forked node) and pay an **ordinary monthly premium** through the real screen.
7. File, whitelist, finalize and defect on a claim; call `syncTime` late and confirm deadlines match on-time processing.
8. Withdraw a refund.
9. Run the C1 gas suite and attach the report.
10. Produce `review/ACCEPTANCE-REPORT.md` separating: unit tests, local-EVM integration, public-testnet runs (with hashes and explorer links), wallet checks per wallet, server checks, and anything not performed.

Never invent a transaction hash, test result or URL. If a step cannot run, say STOP and name the missing input.

---

## 7. Decisions and inputs Joshua must supply

StepFun must stop and ask if any of these is missing. Recommended defaults are marked.

| # | Decision / input | Recommended default | Needed for |
|---|---|---|---|
| D-1 | Production chain | **Base mainnet (8453)** | D1, W4, §5 |
| D-2 | Test chain | **Base Sepolia (84532)** | §6 |
| D-3 | Token | **Native USDC by Circle** on the chosen chain; testnet USDC from Circle's faucet, or the repo's TestToken. Take addresses only from Circle's official address list. Note: USDC is upgradeable and can freeze addresses; owner should accept that. | D1, W2 |
| D-4 | RPC provider and API key(s) | One paid provider (Alchemy, QuickNode or similar): one key for the deployer, one domain-locked key (or the server proxy) for the web app | D1, W6, §5.6 |
| D-5 | Hosting | A small Linux VPS (2 vCPU / 2–4 GB, any major provider), owned by Joshua's account | §5 |
| D-6 | Domain and DNS access | A domain or subdomain (for example `app.<domain>`), DNS control, and an email for Let's Encrypt notices | §5.2 |
| D-7 | Deployer key | A fresh key in a hardware wallet or Foundry keystore, funded with a small amount of ETH on Base (and test ETH on Base Sepolia). Never shared with StepFun as plain text. | D3 |
| D-8 | Calendar authority if the deployer key is lost | Allow the secretary to append months too (contract change) **or** accept the risk and document it | C3 |
| D-9 | Run a gas-funded `syncTime` keeper on the server? | **No** for now; read-only monitor only | §5.8 |
| D-10 | Explorer API key | One Etherscan V2 multichain key | D4 |
| D-11 | Real community parameters (mainnet only) | Time zone, CR in minor units, secretary/advocate addresses, 12+ founder addresses in 3+ subgroups, 2+ ranked successors, charter hash. Testnet can use generated values. | D1 |
| D-12 | GitHub repo and server SSH access for CI/CD | Private repo plus a deploy-only SSH key on the VPS | §5.9 |
| D-13 | Alert destination for the monitor | An email address or webhook | §5.8 |

---

## 8. Order of work

1. C1 and C2 (contract correctness and gas), with C4 tests. Re-run full Foundry suite.
2. D1–D3 (deployer commands, hashing, key handling), then local Anvil deployment.
3. W1–W5 (payment path, amounts, hashing, EIP-6963 wallets, real mode). Test against the local deployment.
4. Server deployment §5 on the VPS, pointed at a Base Sepolia deployment (D4, D5).
5. Full §6 acceptance with Rabby and MetaMask; C3, W6, W7 and remaining P1/P2 items.
6. Acceptance report. Mainnet only after Joshua signs off on the report and supplies D-11.

## 9. Rules that still apply

- Governing Principles and settled decisions are not to be reopened; if a fix seems to require a protocol change, stop and ask.
- No contract-level voting, no custody, no sponsored gas, no TandaPay-operated evidence service.
- Report what was actually run, with exit codes and hashes. Distinguish mock, local, testnet and unperformed checks.
