# TandaPay handoff — one repository outside the VM

**Prepared:** December 5, 2026  
**Single source repository:** `/home/sandbox/workspaces/TandaPay All/tandapay-core`  
**Transfer archive:** `/home/sandbox/tandapay-core-handoff-2026-12-04.tar.gz`  
**External checksum:** `/home/sandbox/tandapay-core-handoff-2026-12-04.tar.gz.sha256`  
Source/tests/docs/evidence only; no dependencies, build cache, Git history or secrets.

## December 5, 2026 update — supersedes earlier 256/110-member requirements

- Version 1.0 maximum is **70 members / 17 subgroups** (`MAX_MEMBERS()` / `MAX_SUBGROUPS()`), per Joshua's authorization.
- Authenticated bounded bootstrap is implemented: commit → ordered prehashed pages → one activation. Legacy atomic `initialize(cfg)` reverts with `UseBoundedBootstrap`.
- `forge test --gas-report`: **52 passed, 0 failed**. `npm test`: **69 passed, 0 failed**. Typecheck and web/simulator builds passed.
- Local 70-founder Anvil deployment and RPC verification passed. Separate setup/page/activation receipts are in `review/bootstrap-receipts-70.json`; gas report is `review/GAS-REPORT-70.md`.
- Resume now reuses the exact persisted `bootstrapConfig`; it refuses to regenerate a calendar during resume.
- Base Sepolia is blocked only by the missing dedicated TandaPay test key/address. Explorer, Docker/HTTPS and real-wallet acceptance remain unperformed.

## 1. Start here

1. Read `docs/OWNER-DECISIONS-TESTNET.md`. It supersedes the old D-1–D-13 recommendations for this test checkpoint.
2. Read `review/ACCEPTANCE-REPORT.md` for performed/unperformed checks and exact evidence.
3. Read `HANDOFF-NEXT-CONTEXT.md` for protocol background, then use this file for the current execution state.
4. Keep this directory as the **one** repository. Do not reconstruct the project from the surrounding `workspaces/TandaPay All` deliverables; those are historical source material.

No mainnet, real-fund, website-publication or repository-publication authorization exists.

## 2. Implemented in this checkpoint

- D-8 resolved: calendar extension is permissionless and deterministic.
  - A01 stores an immutable timezone rule and recomputes every supplied initial month on-chain.
  - `appendNextCalendarMonths(count)` derives dates entirely on-chain.
  - `appendCalendarMonths(MonthConfig[])` accepts only exact contract-derived records.
  - Existing months cannot be changed; additions must be contiguous.
  - Ordinary-member, wrong-date, DST, leap-year and year-rollover tests were added.
- D-9 resolved: `tools/maintain.ts` performs automatic calendar/time maintenance using only permissionless contract calls. `deploy/tandapay-keeper.service` is the service template. The Time page retains the same manual actions.
- Base Sepolia test-only signing:
  - `PRIVATE_KEY_FILE` is accepted only on chain 84532.
  - The file must be outside the repository and mode `0600`.
  - Production chains still forbid raw key files.
  - Signing mode, never key material or key-file path, is recorded.
- Base Sepolia TestToken deployment/distribution and roster/config generation were added.
- RPC calls use timeouts/retries; chain ID is checked before signing.
- Full 256-member monolithic A01 measured **60,232,553 gas**, which exceeds Base’s **16,777,216-gas per-transaction cap**. The 120M block limit is not the relevant limit. Bounded staged bootstrap is required before Base deployment; the earlier “fits 120M” statement was incorrect and is withdrawn.
- Local deployment writes `runtime-config.local.json` instead of overwriting release runtime configuration. The checked-in runtime config is deliberately unconfigured.

## 3. Validation status

Final command results and hashes are recorded in `review/ACCEPTANCE-REPORT.md`. At the time this handoff was prepared:

- TypeScript tests, typecheck and web/simulator builds passed.
- Contract calendar tests passed after correcting the test fixture to represent the real 73-hour post-DST Stage 3 window.
- Local server-component smoke passed: SPA index, runtime mode/chain, health endpoint, read-only RPC proxy and forbidden-write rejection.
- Docker itself is unavailable in this VM, so the image build and Caddy/Compose deployment remain unperformed.

## 4. Base Sepolia execution state

RPC preflight passed:

- Chain ID: **84532**
- RPC: `https://sepolia.base.org`
- Latest observed block gas limit: **120000000**
- Explorer: `https://sepolia.basescan.org`

**Specific blocker:** no TandaPay-dedicated funded Base Sepolia test key/address was present in the workspace. Bounded bootstrap removed the monolithic-A01 cap blocker. The only discovered Base Sepolia key belongs to Pledge-to-Pay and was deliberately not reused.

Smallest unblock: provide the path to the dedicated TandaPay Base Sepolia test key file, or confirm the funded address so its existing mode-0600 key file can be located. ETH on Ethereum Sepolia is not sufficient.

After the key is available:

```bash
export PATH=/home/sandbox/.local/bin:/home/sandbox/.foundry/bin:$PATH
export PRIVATE_KEY_FILE=/home/sandbox/.config/tandapay/base-sepolia-test.key
chmod 600 "$PRIVATE_KEY_FILE"

npm run testnet:roster -- --generate-only \
  --keystore-dir /home/sandbox/.local/share/tandapay/testnet-rosters \
  --config-out /home/sandbox/.local/share/tandapay/base-sepolia-test.json

npm run deploy:testnet -- --config /home/sandbox/.local/share/tandapay/base-sepolia-test.json
npm run verify:deployment -- --record deployments/84532/TandaPay-Base-Sepolia-Test.json --rpc-only

# Read the actual TestToken address from the deployment record, then fund founders:
npm run testnet:roster -- --fund-existing \
  --keystore-dir /home/sandbox/.local/share/tandapay/testnet-rosters \
  --private-key-file "$PRIVATE_KEY_FILE" \
  --token <ACTUAL_TEST_TOKEN_ADDRESS> \
  --community <ACTUAL_COMMUNITY_ADDRESS>

npm run maintain:testnet -- \
  --record deployments/84532/TandaPay-Base-Sepolia-Test.json \
  --private-key-file "$PRIVATE_KEY_FILE" --once
```

Do not put the key, password, roster or local config in this repository. The deploy command may exit `2` after a successful broadcast when explorer verification is unavailable; inspect the written record and run `--rpc-only`. Explorer source verification remains separately STOP until an API key is supplied.

## 5. UI/wallet work still to perform

- Run the built SPA against the Base Sepolia runtime config.
- Use clean browser profiles and the generated test founder keystores.
- Exercise connect, wrong-network add/switch, accountsChanged, exact approval, initialization payment, ordinary premium, calendar append and time sync.
- Record actual Rabby and MetaMask results separately. An injected-provider or mock-provider test is not real-wallet evidence.
- A local injected-provider journey may be used for development feedback, but must be labelled as such.

## 6. Docker/HTTPS work still to perform

Docker, Podman, Buildah and nerdctl are unavailable here. When Docker is available:

```bash
docker compose --env-file .env -f deploy/docker-compose.yml up -d --build
SITE_URL=https://<approved-domain> EXPECTED_CHAIN_ID=84532 node deploy/smoke.mjs
```

Hosting, domain/DNS and certificate contact are not supplied. Do not buy infrastructure or publish the site/repository without authorization.

## 7. Guardrails for the next LLM

- Preserve all existing uncommitted work; the baseline Git commit is old and the working tree is intentionally dirty.
- Do not reuse Pledge-to-Pay keys or modify Pledge-to-Pay.
- Never mark an unperformed check passed.
- Keep automation limited to `syncTime` and deterministic calendar append. Do not give it claim, governance, recipient, fund or deadline authority.
- Production chain/token/community parameters and mainnet approval remain deferred.
- The timezone implementation supports fixed offsets and stable positive-DST rules. Unsupported non-recurring political changes must be rejected explicitly, not guessed.
