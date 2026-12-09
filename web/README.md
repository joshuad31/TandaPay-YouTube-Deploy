# TandaPay static web console

Desktop-first/tablet React + TypeScript UI for one TandaPay community. It is a static SPA with no backend, custodian, WalletConnect dependency, push service, or operated evidence service. The checked-in runtime is deliberately unconfigured viem mode: install a deployment configuration or explicitly select the mock example before opening the app. The viem adapter uses injected EIP-1193 wallets and JSON-RPC.

TandaPay is consensus infrastructure, not insurance. A paid claim is not indemnity or compensation. Each community deploys and runs its own instance and is responsible for its own compliance.

## Run and validate

```bash
cd tandapay-core
npm install
npm run dev          # web/vite.config.ts
npm run build:web    # web/dist
npm run typecheck
```

Node 20+ is required. `web/` is self-contained source; `web/dist/` is the deployable static site.

## Adapters

`src/adapters/index.ts` chooses the adapter after `runtime-config.json` loads.

- **Mock (explicit development/demo configuration):** copy `config.demo.example.json` over `public/runtime-config.json` for local exploration. A built mock requires the explicit `?demo=1` URL. Restore the checked-in template before committing. The app simulates actions locally and labels mock data “Interactive demo”; it is never chain truth.
- **viem:** set `"mode":"viem"`, `chainId`, `rpcUrl`, `communityAddress`, and `tokenAddress`. On every load/connect the adapter verifies the wallet chain, non-empty community contract code, the contract's `token()` value, token `decimals() === 18`, `tokenProfile: "DAI_18"`, and token symbol. Zero addresses are hard errors. Wrong-network signing is blocked; switching adds an unknown chain on `4902` and retries. Wallets are discovered through EIP-6963 with a picker; `window.ethereum` is used only when no wallet announces.

Environment equivalents: `VITE_ADAPTER_MODE`, `VITE_CHAIN_ID`, `VITE_RPC_URL`, `VITE_COMMUNITY_ADDRESS`, `VITE_TOKEN_ADDRESS`, `VITE_TOKEN_SYMBOL`, `VITE_COMMUNITY_NAME`, `VITE_EXPLORER_URL`, `VITE_EVIDENCE_BASE_URL`, `VITE_CORPUS_URL`, `VITE_DEPLOYMENT_BLOCK`, `VITE_LOG_CHUNK_SIZE`, `VITE_CONFIRMATIONS`, `VITE_ABI_URL`.

Base (`8453`) and Polygon (`137`) are built in, with Base Sepolia (`84532`) and Polygon Amoy (`80002`) for testnets. The approved payment profile is DAI with 18 decimals; a community chooses its own chain and must pin the precise token address. Update `CHAINS` in `src/config.ts` for another EVM L2.

### ABI and direct reads

`src/abi.ts` is generated from the compiled `TandaPay` artifact. It contains the actual external getters, actions, events and errors; there is no `getCommunitySnapshot`, `getMembers`, `getEvents`, `projectionAbi`, `acceptAssignment`, `fileClaim` or `closePremiumWindow` method. Retired A07/A09/A22 remain absent.

The viem adapter reads the contract directly:

- scalars such as `baseState`, `overlay`, `currentPeriodId`, `nextPeriodId`, `lastMonthPeriodId`, `accounting()`, `pendingTime()`, deadlines, role IDs and counts;
- `periodInfo`, `memberInfo`, `subgroupInfo`, `contribution`, `isCovered`, `claimInfo`, `refundInfo`, `shortfallInfo`, `successorAt`, `assignmentInfo` and `monthConfig`;
- public history from the actual events in `tandaPayEvents`, starting at `deploymentBlock` from the deployment record.

No indexer or peripheral projection contract is required. Set `abiUrl` only when intentionally loading a different compiled ABI, and verify it before enabling signing. Receipts wait for `confirmations` from the deployment record.

## Static hosting

### GitHub Pages / any subpath

Vite uses `base: './'`, so links and assets are relative.

```bash
npm run build:web
# publish web/dist to gh-pages, with runtime-config.json at the site root
```

Do not use router paths that require server rewrites. Navigation is local React state; refresh loads the SPA root.

### IPFS

Add `web/dist` to IPFS. `runtime-config.json` is fetched relative to the SPA base. A central RPC is strongly recommended because public RPCs may rate-limit or censor. The UI never sends wallet keys, evidence contents, or passphrases to the RPC.

### Conventional static host

## Evidence and privacy

Evidence is off-chain and choosable by each deploying community. Set `evidenceBaseUrl` to the community's storage adapter. The helper builds a hash-addressed URL; the app never uploads evidence itself. Published versions are SHA-256 committed. Deletion removes access but does not rewrite history.

`src/lib/evidence.ts` provides WebCrypto AES-256-GCM encryption with PBKDF2-SHA256 (210,000 iterations), random salt/IV, SHA-256 hashing, and decryption. The claim form encrypts files locally and downloads a `.tanda.enc` envelope. Passphrases never leave the browser. To swap storage, replace the adapter URL/download behavior with the community's pinning or gateway flow while retaining the hash commitment and client-side encryption contract.

Claim review shows a redacted member view. The claimant and secretary may see the unredacted view; subgroup leaders see only the subset the charter permits. Do not put sensitive evidence in URLs, logs, analytics, notifications, or public events.

## Transaction safety

- Every signature preview shows exact 18-decimal DAI amounts, bucket movements, coverage consequences, deadlines, and irreversible effects.
- ERC-20 approval is a separate exact-amount transaction. Approval success is not payment success.
- Quotes are bound to a confirmed block/state version and refreshed immediately before broadcast. A changed version becomes `STALE_QUOTE`.
- The runtime tracks `DRAFT`, `QUOTE_VALID`, `AWAITING_SIGNATURE`, `SIGNATURE_REJECTED`, `SUBMITTED`, `PENDING_CONFIRMATION`, `DROPPED`, `REPLACED`, `REVERTED`, `CONFIRMED`, `SUCCESS`, `STALE_QUOTE`, and `DISCONNECTED`. Receipts are reconciled against direct reads before success.
- `BroadcastChannel` plus a local pending lock prevents duplicate action submission across tabs. Transaction bookmarks are local-only and reconciled on reload. Contract nonces/period bindings remain the cross-device authority.
- Autopay is a browser reminder with a prefilled quote only. There is no mandate, pre-signed premium, third-party executor, push service, or automatic signature.

## Calendar, exports and accessibility

Deadlines show community-local time (IANA zone) and UTC. `.ics` exports cover premium, finalize, emergency and reorg deadlines. Optional browser notifications are permissioned locally and never protocol prerequisites. Public events and the member's own ledger/transactions have sortable tables and CSV export. Claim records are printable; use the browser's “Save as PDF” destination for PDF sharing.

The UI includes a skip link, semantic landmarks, visible focus, labelled controls, native modal focus behavior, non-color status labels, keyboard-operable sortable tables, and tablet reflow. It is intentionally not a phone-first app.

## Key backup and consequences

Back up the wallet recovery phrase offline. A lost key cannot be recovered. Silence still finalizes a covered member at Stage 3 close. A missed premium counts as nonpayment. Defection is the only exit from a claim during the finalize window and is irreversible.

## Central RPC note

A community may point `rpcUrl` at its own node or a provider such as Infura, Alchemy, QuickNode, Ankr, or a self-hosted Base/Polygon RPC. The provider sees IP addresses and read traffic, not wallet keys or transaction signatures. Prefer a community-controlled endpoint for censorship resistance and privacy.


Publish `web/dist` over HTTPS. Serve `runtime-config.json` with `Cache-Control: no-store`; production refuses `"mode":"mock"` unless the URL is explicitly `/demo` or `?demo=1`. A strict CSP should allow only the configured RPC/evidence/corpus origins plus `'self'`; avoid `unsafe-eval`. Fonts use the system stack, so no Google Fonts request is made.
