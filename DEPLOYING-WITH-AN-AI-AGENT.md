# Deploying TandaPay with an AI Agent

> **Historical deployment instructions.** Use the [modular prototype guide](contracts/DEPLOYMENT.md) for the current build. Do not broadcast transactions from this guide.

**Audience:** a deployment agent working for a self-selecting YouTube creator community.  
**Read first:** [Complete Specification](docs/TANDAPAY-COMPLETE-SPECIFICATION.md), [Deployment Guide](docs/DEPLOYMENT.md), [Build Inputs](docs/BUILD-INPUTS.md), [Governing Principles](docs/Updates/TandaPay-Governing-Principles.md) and the owner [Reply](../../Reply-to-StepFun-Build-Inputs.md).

You are deploying software for the community, not operating a TandaPay pilot. Do not recruit members, custody keys, sponsor gas, choose a chain/token without instruction, or create a hosted evidence service. Stop when a required artifact or check is missing.

## 1. Non-negotiable stop conditions

Stop and report the exact missing item if any of these fails:

- Node.js/npm, Git, Solidity/Foundry or required RPC access is unavailable;
- root scripts, contract source, ABI, tests or deployment configuration required below do not exist;
- the charter still has unresolved bracketed fields or its hash cannot be reproduced;
- chain ID, RPC, token code/address/decimals, time zone or community identity is ambiguous;
- fewer than three valid founding subgroups, fewer than 12 founders, more than 70 founders or 17 subgroups, CR unset, or fewer than two ranked successors;
- any founder/key/subgroup/leader is duplicated, missing or inconsistent;
- tests, builds, local deployment, testnet deployment or post-deployment reads fail;
- a command would deploy to a chain other than the community's explicit choice;
- the user asks you to bypass a contract check, hide a failure or use the TP-P0.2 kernel.

Never invent a successful transaction hash, test result, corpus URL, token address or deployment record.

## 2. Collect the community configuration

Create a community-approved JSON file outside secrets storage. Required fields:

```json
{
  "communityName": "[name]",
  "chain": "local|testnet|base|polygon",
  "chainId": 0,
  "rpcUrl": "[RPC]",
  "explorerUrl": "[explorer]",
  "tokenAddress": "[verified DAI address on the selected chain]",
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
  "initialSubgroups": "[3–17 groups, each 4-7 founders and a leader]",
  "evidenceAdapter": "local-export-community-url",
  "evidenceUrl": "[community URL]",
  "confirmationPolicy": "[blocks/finality]"
}
```

`initialMembers` must include each founder's key, subgroup and joining-pledge hash. `initialSubgroups` must include an active founding leader and metadata hash. The deployer must verify that the secretary, Advocate and deployer are active founders where the canonical A01 requires it.

Do not put private keys or seed phrases in this file. Use the community's signing wallet/agent signer.

## 3. Verify every precondition before deployment

Produce a checklist with evidence for each item:

1. **Charter:** final text has no unresolved placeholders; recompute `charterHash` from canonical bytes; record algorithm/version.
2. **Time zone:** valid IANA identifier; show sample Stage 1/3 boundaries in local time and UTC, including DST if relevant.
3. **Chain/token:** expected chain ID; RPC reachable; precise token address has code; `decimals()==18`; `tokenProfile="DAI_18"`; conventional non-rebasing/non-fee behavior; explorer matches chain.
4. **CR:** positive integer minor units; community understands it is modest commitment, not a loss calculation.
5. **Founding roster:** 12–70 unique founders; every key nonzero/unique; exactly one subgroup each. Reject 71 before any transaction.
6. **Subgroups:** three to 17; each 4–7 founders; each has an active member leader; IDs and metadata unique.
7. **Roles:** one secretary; Advocate set (may equal secretary); role keys controlled by the community.
8. **Successors:** at least two unique active ranked IDs; no maximum; recommend six or more above 35 members.
9. **Pledges:** each founder's pledge hash committed; A08 is the joining pledge, not an auto-finalization mandate.
10. **Evidence:** adapter selected; default local encrypted export plus community URL; no TandaPay-operated service.
11. **Gas/finality:** community knows it pays gas and has a confirmation/reorg policy.

Reject an incomplete or oversized founding snapshot. A01 is authenticated bounded bootstrap (`beginBootstrap` → ordered `applyBootstrapPages` → `activateBootstrap`); it replaces the atomic initializer, may resume from recorded progress, and cannot change the committed configuration. A02–A05 cannot repair the founding roster after activation.

## 4. Inspect the repository honestly

From the repository root:

```bash
git status --short
node --version
npm --version
npm install
npm test
npm run test:p03
npm run typecheck
npm run build
npm run simulator:build
npm run test:contracts
```

Record exact commands and exit codes. Historical TP-P0.2 results are not evidence for TP-P0.3. A missing `test:p03`, web/simulator config or contract suite is a stop condition for release deployment.

Before signing, inspect the source/ABI and confirm active IDs A01–A06, A08, A10–A21, A23–A32. A07/A09/A22 must not exist. Confirm the final corrections: `JoiningPledgeRecorded`, one-sided `HandoverExpired` + `SecretarySucceeded`, distinct `MemberRemoved`, subgroup tiers before pooled remainder, T06 March 4 release, T08 paid-invalid at Stage 3 close, and settled E/RD with E-3 following E-1.


## 5. Local deployment

Start a local EVM using the repository's documented development command. Ensure chain ID, RPC and funded signer match config. Then:

```bash
npm run deploy:local -- --config <community-config.json>
```

The script deploys the contract (and factory if used), then submits the separate A01 transaction. Constructor and A01 are separate signed transactions. A failed A01 leaves an uninitialized instance; do not present it as configured.

Record contract address, deployer, bytecode hash, chain ID, transaction hashes, block numbers and A01 receipt. A factory, if used, has no post-deployment fund authority.

## 6. Post-deployment verification — every chain

Read directly through RPC, not only script output:

1. Contract has code; bytecode matches the reviewed build.
2. `UNINITIALIZED` before A01 and `INITIALIZED` after confirmed A01.
3. Immutable token, deployer, charter hash and IANA zone match config.
4. CR, membership at CR set, original premium, savings target and first-init payment match integer formulas.
5. Complete founder count and one subgroup assignment per member.
6. Every subgroup has 4–7 founders and an active leader; at least three subgroups.
7. Secretary, Advocate and ordered successors match config.
8. `CommunityInitialized` contains the full snapshot; founder `JoiningPledgeRecorded` commitments exist.
9. First period is savings-only with no coverage; first payment quote is correct.
10. Balances are zero before funding; no unexpected transfer occurred.
11. Static app connects, detects chain and reads R01–R10.
12. Wrong-network warning works; chain/community/token identity is shown.
13. “Process due transitions” is visible when appropriate; no reminder auto-submits payment.

Any mismatch is a stop condition before funding.

## 7. Testnet deployment

Use a public testnet and a verified 18-decimal DAI-profile token, or the clearly labelled tDAI fixture where test-token deployment is explicitly approved. Never reuse mainnet keys or call test funds real funds.

```bash
npm run deploy:testnet -- --config <community-config.json>
```

Repeat §6. Confirm testnet chain ID/explorer. Exercise only approved test flows: initialization payment, premium quote, A30 and failure recovery. Do not recruit or operate a pilot.

## 8. Base or Polygon deployment

Obtain explicit community approval of L2, RPC, token, explorer and gas budget. Run only the selected command:

```bash
npm run deploy:l2 -- --chain base --config <community-config.json>
npm run deploy:l2 -- --chain polygon --config <community-config.json>
```

Repeat §6 and verify L2 chain ID, token code/decimals and finality policy. Record gas paid by the community. TandaPay does not sponsor it.

## 9. Static web hosting

```bash
npm run build:web
```

Publish the static directory to community infrastructure, IPFS or GitHub Pages. Centralized hosting is optional. No backend is required; RPC is authoritative and an indexer is only a cache.

Configure chain ID, RPC, contract, token, explorer and evidence adapter. Never put private keys in static configuration. Test from a clean injected-wallet browser profile, including wrong-network detection and direct-RPC reconstruction.

## 10. Handoff and stop report

Give the community deployment/initialization hashes and addresses; chain/token/explorer and finality policy; charter hash/text; config with secrets removed; all check results; command results; static URL/hosting owner; evidence adapter/URL/retention owner; and known limitations.

Report **PASS** or **STOP** with exact evidence. Separate documentation review from actual execution. Never claim legal review, production audit, operated pilot or hosted evidence service.
