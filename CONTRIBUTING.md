# Contributing to TandaPay

This is an implementation checkpoint open for review. Start with [README.md](README.md) and [known issues](docs/KNOWN-ISSUES.md). No wallet key, funded account, RPC subscription or server is required to build and run unit tests.

## Setup and checks

Use Node.js 22.14.0 and Foundry 1.10.1 on Linux/macOS/WSL2. Solidity 0.8.24 and compiler settings are pinned in `foundry.toml`.

```bash
npm ci --ignore-scripts
forge build
npm test
npm run typecheck
npm run build
forge test
git diff --check
```

Compile before TypeScript tests: the ABI parity regression compares the web ABI with the generated contract artifact. Keep `out/`, caches, dependencies and web build output out of commits.

For accounting, allocation, time-processing or initialization changes, run relevant invariant/fuzz/gas suites and explain their scope. An assertion against a block limit does not prove a transaction fits the chain's transaction cap. An injected Anvil provider is not a real Rabby/MetaMask check.

## Protocol authority

The Governing Principles are the top protocol authority. Apply the latest explicit owner decisions, including `docs/OWNER-DECISIONS-TESTNET.md`, to the subjects they settle; then consult the authoritative owner answers/decision log and specifications. Older handoffs are historical execution notes. Identify document conflicts rather than quietly changing financial rights or consensus rules.

Preserve the TP-P0.2 kernel and historical tests unless a specific change requires modifying them. Current implementations and tests concern TP-P0.3.

## Sending a contribution

Open an issue or pull request with the problem, expected behavior, reproduction and evidence. Describe the fix and checks actually run. Label results as unit, local EVM, injected provider, real wallet, public testnet or HTTPS. Include transaction hashes only for transactions that exist.

Useful areas are in `docs/KNOWN-ISSUES.md`. Use disposable test identities. Never include private keys, seed phrases, evidence passphrases, provider credentials or personal claim evidence in issues, screenshots or commits. For a potentially exploitable issue, begin with a minimal description and agree on a private contact route before sharing an exploit against a funded deployment.

## Automation

`.github/workflows/ci.yml` checks source without deployment secrets. It does not broadcast transactions or publish a site. The earlier server workflow is preserved as the disabled `deploy/github-actions-deploy.example.yml`; review/configure it only when hosting and deployment authorization are supplied.

## Specification and evidence changes

Read `docs/spec/README.md` and `docs/spec/AUTHORITY.md`. Reference stable spec/FIND IDs, separate intended rules from observed behavior, and record actual commands/results. Run `npx vite-node tools/spec-trace-check.ts` after ABI or traceability changes. A disposition or linked test name is not a conformance certificate.
