# TandaPay YouTube Deploy

YouTube creators can face copyright claims, strikes, demonetization and appeals that leave important questions unanswered. TandaPay lets a community of **12–70 members** adopt clear rules for assessing those grievances and put money behind its judgments. Members can support creators through documentation, appeal assistance and accurate public advocacy.

This repository contains the **smart contracts, browser console, simulator and deployment tools** for those communities. Each community chooses and adopts its own charter, evidence standard and privacy arrangements. The runtime executes the protocol's financial and governance rules; it does not decide whether a grievance is true.

**Development checkpoint — 70-member bounded bootstrap. Open for review and contributions.** The current contract enforces **70 member records and 17 subgroup records over the community lifetime** (departures do not free slots), uses authenticated resumable bootstrap and has local setup receipts. Public-testnet deployment, real browser-wallet acceptance and Docker/HTTPS acceptance remain pending. See [known issues](docs/KNOWN-ISSUES.md), the [specification reading path](docs/spec/README.md), the [70-member gas report](review/GAS-REPORT-70.md), and the [Windows sync report](review/WINDOWS-SYNC-70-2026-12-04.md).

## How the community and deployment projects fit together

The companion **TandaPay YouTube Charter Technology** project is currently in the sibling folder `../TandaPay Youtube communities`. It provides charter/pledge authoring, neutral decision menus, adoption records and manual claim-research workflows. This deployment repository provides the current runtime implementation and its validation evidence. Follow each project's source/build identity when moving artifacts between them.

Founders choose the substantive rules; an agent explains options and implements the choices actually adopted. Use verified charter and separate pledge artifacts and their exact hashes when preparing the founding configuration. Charter wording cannot grant new contract powers.

## What a paid claim means

A paid claim is a **financially backed judgment under a published charter**. The payment is a fixed community commitment rather than a calculation of lost ad revenue. It does not prove the claimant is right or that YouTube broke a rule, and it does not guarantee reinstatement, monetization or a successful appeal. Eligible members who take no action are counted as accepting; records should distinguish active decisions from inaction.

During the permitted dissent window, an eligible member who has not already finalized can defect, receive their own funds back and leave permanently. The resulting shortfalls, subgroup changes and premiums can place financial pressure on members who remain. Neither survival nor collapse by itself proves a claim's truth. Simulator outcomes depend on their assumptions.

## Privacy and research

The community project calls for redacted claims even within the community. The claimant and secretary may review the full packet; subgroup leaders receive what the adopted charter permits, and other members receive redacted material. External publication requires the claimant's agreement and any other necessary permissions.

Blockchain transactions and commitments are public. This static runtime supplies local encryption/export helpers, while the community must supply the storage, redaction and access controls its charter requires. It does not operate an evidence-hosting service. See [evidence storage](docs/EVIDENCE-STORAGE.md).

The companion project's configured public NotebookLM corpus supports manual source research. Automated claim-registry and NotebookLM question-and-answer integration remain future work; deploying these contracts does not supply those services.

## Repository layout

| Directory | Purpose |
|---|---|
| `contracts/` | Current Solidity contracts, linked libraries, deployment script and TestToken |
| `web/` | Static React/TypeScript app using injected wallets and direct RPC reads |
| `simulator/` | Deterministic bigint simulator, scenarios, preview and CLI |
| `tools/` | Calendar, resumable bounded bootstrap, verification, test roster and maintenance tools |
| `test/` | TypeScript regressions and Foundry contract tests |
| `deploy/` | Docker/Caddy/RPC-proxy packaging and testnet maintenance service template |
| `docs/` | Governing documents, specifications, owner decisions and deployment guides |
| `review/` | Acceptance records, independent-review material and validation evidence |
| `src/` | Historical TP-P0.2 kernel and regression tests; not the current contract implementation |

## Build and test a fresh checkout

Use Linux, macOS or WSL2 for the full toolchain. Signing tools require POSIX file permissions. The verified toolchain is Node.js 22.14.0, npm 10.9.2, Foundry 1.10.1 and Solidity 0.8.24.

From the repository root:

```bash
npm ci --ignore-scripts
forge build
npm test
npm run typecheck
npm run build
forge test
```

**Run `forge build` before `npm test`.** The ABI parity test reads `out/TandaPay.sol/TandaPay.json`. This artifact is generated locally and deliberately excluded from Git. Do not skip or weaken the test to work around a missing artifact.

Explore the simulator with `npm run simulator`, then open the URL Vite prints. It does not require a wallet or deployment. Start web development with `npm run dev` after configuring the app below. CI checks pushes and pull requests without wallet keys or server credentials.

## App configuration

The checked-in `web/public/runtime-config.json` deliberately contains zero deployment addresses. It is not a functioning deployed community.

For the mock UI, copy `web/config.demo.example.json` over `web/public/runtime-config.json`, then run `npm run dev`. Mock interactions are local simulations. A production build of that mock requires the explicit `?demo=1` URL. Restore the unconfigured template before committing a demo-only change.

For a real community, follow [the deployment guide](docs/DEPLOYMENT.md) and install its generated runtime configuration. Local deployment writes an ignored `web/public/runtime-config.local.json`; install it as `runtime-config.json` in your local served copy. Runtime configuration is public and must contain no secrets. Browser transactions are signed by the user's wallet.

## Current owner decisions

The approved test checkpoint uses **Base Sepolia (84532)**, the repository's **TestToken**, a dedicated test-only signing account and the public RPC. Deterministic calendar/time maintenance is permissionless, with automatic execution and manual fallback. The version 1.0 limit is 70 members / 17 subgroups. Production chain, token and community parameters remain deferred. Read [the owner record](docs/OWNER-DECISIONS-TESTNET.md) before changing behavior.

Plaintext test-key files are approved only for this Base Sepolia checkpoint, outside the repository with mode `0600`. Never commit signing keys, key-containing founder rosters, provider secrets or environment files. No funded account is required for builds or unit tests.

## Help finish the checkpoint

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Useful contributions include reducing mature write gas, expanding 70-member refund/deferred-sync coverage, actual Rabby/MetaMask flows, Base Sepolia/explorer evidence and Docker/Caddy/HTTPS validation.

The current 70-founder local setup used separate successful transactions: commitment **2,036,842 gas**, largest page batch **3,286,346**, and activation **791,098**. All 22 setup transaction limits were checked against local RPC and remain below **16,777,216**. Mature premium processing (**13,414,093**) and Stage 3 catch-up (**5,253,110**) exceed the 5M engineering target in test-call measurements; their documented budgets and remaining limits are in [GAS-REPORT-70.md](review/GAS-REPORT-70.md). These are local results, not public-testnet acceptance.

## Protocol and evidence

Read the [Governing Principles](docs/Updates/TandaPay-Governing-Principles.md), [owner answers](docs/Updates/TandaPay-Architecture-Answers-StepFun.md), [specification](docs/TANDAPAY-COMPLETE-SPECIFICATION.md), [transaction matrix](docs/TANDAPAY-TRANSACTION-MATRIX.md), [UI flows](docs/TANDAPAY-UI-TRANSACTION-FLOWS.md) and [worked traces](docs/TANDAPAY-WORKED-TRANSACTION-TRACES.md). The owner answers in `docs/Updates/` are the authoritative 741-line copy with Addendum B.

Section 0 of the [latest StepFun acceptance report](review/ACCEPTANCE-REPORT.md) describes the 70-member checkpoint and supersedes its historical sections. The [earlier publication review](review/PUBLICATION-READINESS.md) concerns the former monolithic implementation. Historical reports do not prove current public deployment or an independent production audit. Simulator sweeps are model findings, not real-community guarantees.

## License and scope

[GPL-3.0](LICENSE). TandaPay is consensus infrastructure, not insurance or a promise to make a claimant whole. Each community controls its deployment, evidence storage and compliance. No legal review was performed. No mainnet deployment or real community funds are approved by this checkpoint.
