# TandaPay Build Inputs

**Status:** implementation contract, not a claim that the target contracts, simulator or web app already exist.  
**Authority:** [Governing Principles](Updates/TandaPay-Governing-Principles.md), [Owner Record](Updates/TandaPay-Architecture-Answers-StepFun.md) including Addendum B, and the later owner [Reply](../../../Reply-to-StepFun-Build-Inputs.md).  
**Canonical behavior:** [Complete Specification](TANDAPAY-COMPLETE-SPECIFICATION.md).

## 1. Product boundary

Build a public repository that a self-selecting YouTube creator community can deploy and run itself. TandaPay does not recruit or operate a pilot, host a required backend, custody keys, sponsor gas or operate an evidence service.

The release contains contracts, tests and deployment scripts; a deterministic simulator; a static web app; human and AI guides; charter, pledge and claim procedure; and a pluggable evidence adapter with a simple default.

A paid claim is a **financially backed attestation** that a grievance is real. It is not a promise to make a claimant whole. User-facing product copy must not use insurance or compensation language.

## 2. Current tree versus target

The checked-in `src/` and `test/kernel.test.ts` implement the historical **TP-P0.2 experimental kernel**. Its fixed 36-day cycle, 90-day recovery, individual refusal and one-escrow model are not the TandaPay architecture. Preserve it as historical work; do not present it as the release implementation.

The root `package.json` names target commands such as `test:p03`, `simulator`, `build:web` and `test:contracts`. Target source is being assembled and some suites/configuration/deployment scripts may still be incomplete. Every guide must detect missing targets and stop rather than report false success. See [README](../README.md).

## 3. Required surfaces

| Surface | Responsibility | Verification |
|---|---|---|
| Solidity source root | Active A01–A32, AP01, X01–X09, events, lazy time | `npm run test:contracts` |
| Protocol tests | Calendar, accounting, coverage, shortfalls, exits, succession, termination, replay/security | `npm run test:p03`, `npm test` |
| `simulator/` | Deterministic T01–T18 replay and parameter explorer | `npm run simulator:build` |
| `web/` | Static SPA, RPC, injected wallet, evidence adapter, receipts/CSV/PDF | `npm run build:web`, `npm run typecheck` |
| Deployment scripts | Local, testnet and selected L2 deployment plus A01 evidence | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Documentation | Canonical protocol and community documents | Link/fence/ID validation |

Names may change only if root scripts and guides change with them. Stable protocol IDs must not be renumbered.

## 4. Protocol checklist

Implement the [complete specification](TANDAPAY-COMPLETE-SPECIFICATION.md), not the older baseline:

- calendar-month periods, three local dates on each side, six-day overlap;
- two immutable period-labelled escrows;
- individual savings, fixed 1.2× original-premium target, ceiling funding divisions;
- 4–7 paid members per valid subgroup; at least three valid subgroups;
- A08 `JoiningPledgeRecorded`, unconditional silence finalization, Stage 3-only defection;
- A13 immediate all-own-funds push; no savings allocation or paid-invalid cascade;
- exactly two shortfall checks, claim before next escrow;
- every defector old-subgroup tier before one pooled community remainder; no shortfall-ID interleaving;
- T08 paid-invalid classification at Stage 3 close; T06 release on March 4;
- one-sided handover: `HandoverExpired` then `SecretarySucceeded`, no retired claim UI;
- distinct `MemberRemoved`; settled E-1–E-4/RD-1–RD-4, E-3 following E-1;
- stranded `X`; `B=U+S+Q+L+X` and `F=O+B`;
- permissionless A30 catch-up and exact half-open local-calendar windows.

## 5. Simulator first

The first milestone tests whether conscientious-minority defection collapses a colluding community in the owner's 18–27% range. This is an exploration target, not a guarantee or termination trigger. GP-21 still has exactly two triggers.

Required capabilities:

- replay T01–T18 and assert every checkpoint;
- enter size, subgroup layout, CR, membership at CR set, savings and defection count;
- show each member's premium, savings debit, refund and defector receipt;
- show both escrows, all subgroup tiers, pooled remainder and secretary residual;
- sweep sizes/rates without floats and export reproducible results;
- distinguish protocol termination from a survival estimate.

Never encode 50% loss, a fixed 36-day cycle or an expected collapse percentage as contract logic.


## 6. Web application

- Desktop-first, tablet-usable, English-only static SPA; no native mobile app.
- EIP-1193 injected browser wallet; WalletConnect optional; no embedded/custodial wallet.
- Direct RPC authoritative; optional indexer only accelerates history.
- Verify chain ID, contract and token on every load.
- Separate approval and payment/injection transactions; exact 18-decimal DAI previews; local/UTC deadlines.
- Browser notifications and `.ics` only; no push service. Reminder/prefill never executes payment.
- Persistent left navigation and `BASE / OVERLAY` status bar.
- Implement all [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md), cross-tab coordination, restart/replacement/revert recovery and stale-quote rejection.
- Sortable ledgers, CSV history/events, printable/PDF claim record, WCAG 2.2 AA.

Communities may host centrally or themselves on IPFS/GitHub Pages. No required backend exists.

## 7. Chain, keys and gas

Build against a local EVM first, then a public testnet. Use the approved DAI/18-decimal payment profile on one configurable EVM L2. **Base and Polygon are examples, not mandatory choices.** Each community records chain ID, RPC, token, explorer, deployment hashes, charter hash, IANA zone and finality policy.

Reject rebasing, fee-on-transfer, ERC-777-hook, native and arbitrary-token paths.

Members back up their keys. A lost key cannot be recovered. Silence still finalizes; a missed premium is nonpayment even if a reminder was configured. Each community pays its own gas. Any caller may execute A30; the UI shows “Process due transitions” when behind. A27 is authorized rotation, not lost-key recovery.

## 8. Evidence and scripts

Ship the [default evidence adapter](EVIDENCE-STORAGE.md): client-side encrypted local export plus community URL. Keep it replaceable. No TandaPay-operated service is required.

```bash
npm install
npm test
npm run test:p03
npm run typecheck
npm run build
npm run simulator:build
npm run test:contracts
npm run deploy:local -- --config <community-config.json>
npm run deploy:testnet -- --config <community-config.json>
npm run deploy:l2 -- --chain base --config <community-config.json>
npm run deploy:l2 -- --chain polygon --config <community-config.json>
```

A missing command, source, test, configuration value or verification artifact is a **stop condition**. Never substitute a mock deployment for a real check.

## 9. Definition of build-ready

1. Tests reproduce all canonical traces and integer checkpoints.
2. Static web build works with no backend.
3. Fresh local and public-testnet deployments pass every A01 precondition/read.
4. Base and Polygon examples are verified or explicitly marked untested.
5. Evidence backend replacement needs no contract change.
6. Guides claim no operated pilot, legal review, hosted evidence service or production audit.
7. Documentation links, fences and stable IDs validate.
