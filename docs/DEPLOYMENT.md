# TandaPay Deployment Guide

> **Historical deployment instructions.** Use the [modular prototype guide](../contracts/DEPLOYMENT.md) for the current build. Do not broadcast transactions from this guide.

**Audience:** communities and their deployment agents.  
**Status:** procedure for the target release. The current documentation snapshot does not contain a verified production deployment. Stop if required scripts/source are absent; see [BUILD-INPUTS.md](BUILD-INPUTS.md).

TandaPay is deployed and run by each community. There is no operated pilot, mandatory hosted backend, sponsored gas or TandaPay-operated evidence service. Each community is responsible for its own compliance and legal choices; this release has no legal review.

## 1. Deployment order

1. Local EVM deployment and full verification.
2. Public testnet deployment and full verification.
3. Community-selected EVM L2 deployment and full verification.
4. Static web app publication and wallet/RPC smoke test.
5. Community sign-off before any member funds the contract.

Do not skip directly to an L2. Base and Polygon are supported examples; the community may choose another compatible L2. The approved new-build protocol profile uses one configurable chain and DAI with 18 decimals. No existing deployment is migrated or reinterpreted.

## 2. Required tools and artifacts

- Node.js 20+, npm and Git;
- Solidity toolchain/Foundry when contract source is present;
- local EVM RPC and funded local signer;
- public testnet RPC, funded test signer and faucet-funded conventional token;
- selected L2 RPC and funded deployer;
- verified token address/code/decimals;
- final charter and reproducible hash;
- IANA time zone;
- complete founding roster/subgroups/leaders/roles;
- CR and at least two ranked successors;
- evidence adapter configuration;
- deployment record location.

The root package must provide the commands below. A missing command/source/config is a stop condition, not permission to improvise a deployment.

## 3. Community configuration

Use a community-approved JSON file with:

```json
{
  "communityName": "[name]",
  "chain": "local|testnet|base|polygon",
  "chainId": 0,
  "rpcUrl": "[RPC]",
  "explorerUrl": "[explorer]",
  "tokenAddress": "[address]",
  "tokenDecimals": 18,
  "tokenProfile": "DAI_18",
  "tokenSymbol": "DAI",
  "timeZone": "[IANA zone]",
  "charterFile": "[path]",
  "charterHash": "[SHA-256]",
  "initialCR": "[integer raw DAI units; 1 DAI = 1000000000000000000]",
  "deployerAgent": "[address]",
  "secretary": "[address]",
  "advocate": "[address]",
  "successorMemberIds": "[ordered IDs, at least 2]",
  "initialMembers": "[12–70 unique key/subgroup/pledge rows]",
  "initialSubgroups": "[3–17 groups, 4-7 founders each, leaders]",
  "evidenceAdapter": "local-export-community-url",
  "evidenceUrl": "[community URL]",
  "confirmationPolicy": "[blocks/finality]"
}
```

Keep private keys outside this file. `initialMembers` contains key, subgroup and joining-pledge hash. Subgroups contain leader member ID and metadata hash. All IDs/keys are unique/nonzero. The machine-readable schema is `docs/community-config.schema.json`; the deploy wrapper validates it before sending any transaction and generates 24 contiguous calendar months with `tools/calendar.ts` from the configured IANA zone. `communityId` and `charterHash` must be exact 32-byte hex values and are stored unchanged.

Each membership has one approved address for life. This new build has no key-replacement function or event; restoring the same key on another device needs no transaction, while a different address requires normal Advocate admission as a new member ID and inherits no old funds or claims. Existing historical deployment pins do not certify this new build.

Refund operators do not need a member role. Use the Refunds page or `tools/sweep-refunds.ts` with `RPC_URL`, `COMMUNITY_ADDRESS` and a gas-funded `SWEEPER_PRIVATE_KEY` to invoke bounded `sweepRefunds()` pages. The CLI reports submitted gas, actual gas, cursor and ledger audit; it is not an operating keeper. Due refunds pay recorded wallets, covered fracture cohorts pay at C(k+3), recovery pays all remaining queues, and paid-invalid uncovered base pays at classification. Token rejection reverts the current page and is not bypassed.

## 4. Preflight checks

The deployer must record a pass/fail and evidence for every check:

1. Final charter has no unresolved bracketed fields; recompute its hash from canonical bytes.
2. IANA zone is valid; show sample local/UTC period boundaries and DST behavior.
3. Chain ID/RPC/explorer agree.
4. Token has code, the precise configured chain/address, `decimals()==18`, expected symbol, and conventional non-rebasing/non-fee behavior. Symbol/decimals alone do not prove genuine DAI identity.
5. CR is a positive integer in raw DAI units and understood as commitment, not a loss calculation.
6. 12–70 unique founders; every key assigned exactly once. The contract rejects a founding roster above 70 with `CommunityFull()`.
7. Three to 17 founding subgroups, each 4–7 founders with an active member leader.
8. One secretary and one Advocate are set; sharing is allowed at any size.
9. At least two unique active ranked successors; six or more recommended above 35 members.
10. Every founder pledge hash is present.
11. Evidence adapter and community URL are configured; no operated TandaPay service is assumed.
12. Deployer has gas and a finality/reorg policy.

A01 is now authenticated bounded bootstrap: the deployer commits one complete, validated configuration; anyone relays precommitted calendar, subgroup, founder and successor pages in order; permissionless activation starts the community exactly once. The legacy atomic `initialize(cfg)` reverts with `UseBoundedBootstrap`. A02–A05 cannot construct the founding roster after activation. A page relay may resume after interruption from the exact persisted `bootstrapConfig`; it may not regenerate the calendar or replace the committed configuration.

The FIND-02/03/04 claim-fix working tree changes the contract ABI and runtime. It has not been deployed. A future deployment must compile and link the new source, regenerate the ABI, run the full suites, and create a new manifest/receipt set; the baseline `Local-Bootstrap-70` evidence does not transfer.


## 5. Build and test gates

```bash
npm install
npm test
npm run test:p03
npm run typecheck
npm run build
npm run simulator:build
npm run test:contracts
```

Every command must exit successfully. Record versions/results. Historical TP-P0.2 tests do not validate TP-P0.3. Missing target source/config is a stop condition.

## 6. Local EVM

Start the repository's local EVM with configured chain ID/RPC. Fund the deployer from a local account only. Then:

```bash
npm run deploy:local -- --config <community-config.json>
```

The script deploys contract/factory and submits separate A01. Record address, bytecode hash, chain ID, hashes and receipts. Failed A01 leaves an uninitialized instance; stop rather than presenting it as configured. Reinitialize only a fresh instance after correcting input. The script never reads a raw `PRIVATE_KEY` environment variable outside Anvil. For the owner-approved Base Sepolia test checkpoint only, `PRIVATE_KEY_FILE` may point to a mode-0600 plaintext key outside the repository. The deployer verifies chain ID 84532 and that exact account's Base Sepolia ETH balance before broadcasting. Production chains still require exactly one of `--account <keystore-name>`, `--ledger`, or `--trezor`; raw key files are forbidden there. Deployment records contain sanitized config and the signing mode, never key material or the key-file path.

## 7. Base Sepolia test checkpoint

Use Base Sepolia chain ID **84532**, RPC `https://sepolia.base.org`, ETH and explorer `https://sepolia.basescan.org`. The repository `DaiTestToken` may be deployed with `"deployTestToken": true`, `"testOnly": true`, `tokenSymbol: "tDAI"` and the zero address as `tokenAddress`; the wrapper replaces it with the actual deployed address and verifies 18 decimals plus founder balances. This is a labelled local/test fixture, not genuine DAI. No verified public-testnet DAI address is asserted here; public-testnet configuration remains unresolved until authoritative network/token sources and actual contract reads establish it.

```bash
export PRIVATE_KEY_FILE=/etc/tandapay/base-sepolia-test.key # mode 600, outside repo
npm run deploy:testnet -- --config /path/to/base-sepolia-test.json
npm run verify:deployment -- --record deployments/84532/<community>.json
npm run maintain:testnet -- --record deployments/84532/<community>.json \
  --private-key-file "$PRIVATE_KEY_FILE" --once
```

The key file exception is test-only and limited to chain 84532. Verify the derived address and its Base Sepolia balance; ETH on Ethereum Sepolia does not fund Base Sepolia. Never put the key or its path in config, logs, records or web assets.

A01 now stores an immutable timezone rule and recomputes all initial calendar timestamps on-chain. Any member can run `appendNextCalendarMonths(count)` or `syncTime(maxSteps)` from the Time page. For automatic operation, install `deploy/tandapay-keeper.service`; it invokes the same permissionless functions and has no governance/fund authority. The manual UI remains available if the service stops.

Repeat §8. Explorer source verification requires an API key and is recorded separately from RPC/deployment PASS. No mainnet or real-fund authorization is implied.

## 8. Post-deployment checklist — every environment

Verify through direct RPC, not only logs:

1. Code exists and matches the reviewed build hash.
2. State moved `UNINITIALIZED` → `INITIALIZED` only after confirmed A01.
3. Immutable token, deployer, charter hash and IANA zone match config.
4. CR, membership at CR set, original premium, savings target and first-init payment match integer formulas.
5. Founder count and one subgroup assignment per member are exact.
6. At least three subgroups; each 4–7 founders with an active leader.
7. Secretary, Advocate and ordered successors match config.
8. `CommunityInitialized` contains full snapshot; founder `JoiningPledgeRecorded` commitments exist.
9. First period is savings-only with no coverage and correct quote.
10. All protocol balances start at zero; no unexpected transfer occurred.
11. App reads R01–R10 and verifies chain/community/token.
12. Wrong-network warning and “Process due transitions” work.
13. Browser reminder/prefill never submits without member signature.

Any mismatch is a stop condition before funding.

## 9. Base and Polygon

Base and Polygon are examples, not mandatory defaults. Obtain explicit approval of chain, RPC, token, explorer, gas budget and finality policy. Run only the selected profile:

```bash
npm run deploy:l2 -- --chain base --config <community-config.json>
npm run deploy:l2 -- --chain polygon --config <community-config.json>
```

Repeat §8 on the selected L2. Record chain ID, token code/decimals, community-paid gas and finality evidence. TandaPay does not sponsor gas. Mark an example untested if not actually deployed.

## 10. Static app and evidence

```bash
npm run build:web
```

Host static output on community infrastructure, IPFS or GitHub Pages. No backend is required. Configure RPC, chain ID, contract, token, explorer and evidence adapter. Never embed private keys.

Test with a clean injected-wallet profile: connect, wrong-network warning, direct reads, exact preview, separate approval, dropped/replaced recovery and A30 status. RPC remains authoritative if an indexer is unavailable.

Configure the [evidence adapter](EVIDENCE-STORAGE.md). Default: client-side encrypted local export plus community URL. The community owns hosting, access and retention. TandaPay runs no evidence service.

## 11. Deployment record

Record community/config and charter hash; chain ID/RPC/token/decimals/explorer/finality; contract/factory addresses and bytecode hashes; constructor/A01 hashes, blocks and receipts; all checks with evidence; test/build versions and exit codes; static URL/hosting owner; evidence adapter/URL/retention owner; gas payer; limitations; and explicit **PASS** or **STOP**.

Do not claim legal review, production audit, operated pilot, hosted evidence service or successful deployment without evidence. For agent-operated deployment, use [the AI guide](../DEPLOYING-WITH-AN-AI-AGENT.md).
