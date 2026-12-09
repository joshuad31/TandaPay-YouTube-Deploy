# Progress

## TP-P0.2 reference kernel — initial accepted milestone

Implemented:

- 36-day pilot profile with 12–28 members and subgroups of 4–7.
- Integer-only double-entry ledger with conservation checks.
- Versioned charter and evidence-packet binding.
- Fixed-award claim state machine.
- Individual finalize/refuse actions with duplicate-action rejection.
- Subgroup-local overpayment absorption using each member's actual subgroup size.
- Equal floor-division savings debit with explicit residual-shortfall behavior.
- Full-funded or explicit unpaid outcome; no partial payout.
- Fracture at 12% refusals and 90-day recovery/refund queue.
- Empty-period and post-exit active-member refunds.
- Explicit funded-period lifecycle with duplicate-open and double-close rejection.
- Append-only claim IDs and collision-safe fork/correction history.
- Canonical event validation for activation, period opening/closing, eligibility, settlement, timeout, and refund payment.
- Deterministic replay with nondecreasing-time enforcement.
- SHA-256 attestation root over canonical event encoding.

Validation:

```text
npm run typecheck
passed.

npm test
21 passed, 0 failed.
```

Independent review initially identified mixed-subgroup, period-lifecycle, fork-collision, replay-semantics, refund-timing, topology, canonicalization, and active-membership funding issues. All were addressed with regression tests. Final independent verdict: **ACCEPT** for the documented TP-P0.2 pilot profile.

Documented boundary: whitelist and member-action events are trusted ingestion records; signature verification, secretary authorization, and external envelope authentication are integration layers not implemented in this kernel.

## TP-P0.3 architecture reconciliation — owner-decision revision

Reviewed the complete `CHARTERS NEW!` corpus, all nine Lucid tabs, the large Lucid edge-case chart, and the returned owner-decision record at `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`.

Preserved the earlier draft as `docs/TP-P0.3-ARCHITECTURE-R1.md` and replaced the main baseline with `docs/TP-P0.3-ARCHITECTURE.md`.

Material corrections from the owner-decision revision:

- recovery and fracture refund queueing are three periods, not 90 days;
- unpaid-invalid has a one-period grace outside fracture and is removed after a second consecutive miss;
- paid-invalid withdrawals are delayed until the contentious period ends;
- defector shortfalls are subgroup-first, while unpaid-invalid and paid-invalid shortfalls are community-wide;
- Stage 3 inaction auto-finalizes under a pre-signed authorization;
- premium shortfalls receive a 24-hour freeze; claim shortfalls receive up to a 72-hour halt;
- termination returns non-claim funds while the claimant keeps finalized funds;
- coverage-requirement changes are secretary-signed, delayed 15 days, and never voted on-chain;
- the savings target remains fixed at 1.2× the premium when the coverage requirement was last set.

The document records 11 remaining open items. The former open item 1 is resolved: Stage 3 pay-then-defect is allowed, removes all defector funds immediately, creates defector shortfalls in both the claim and current-month escrows, and uses subgroup-first defector allocation. Paid-invalid refunds remain community-wide, and no individual can receive coverage without a valid subgroup. Both shortfalls must be cured within 24 hours or less. Savings are expected to be sufficient below 25% total defection, but exact funding still applies and the secretary covers any residual.

No TP-P0.2 kernel code was changed. TP-P0.2 remains preserved as an experimental pilot profile and is not the architecture-faithful TandaPay implementation.

## Complete TandaPay specification — consolidated draft

Created `docs/TANDAPAY-COMPLETE-SPECIFICATION.md` as the most complete evidence-based protocol specification available.

It includes:

- normative conformance language;
- source authority and traceability;
- roles and trust boundaries;
- community states and calendar timing;
- canonical data model and accounting formulas;
- membership and subgroup lifecycle;
- period and claim lifecycle;
- escrow and shortfall rules;
- refund, fracture, recovery, CR-change, and termination rules;
- canonical events and signature requirements;
- invariants, threat model, liveness, and safety;
- reference implementation architecture;
- required tests and adversarial scenarios;
- 50 settled rules;
- 40 highlighted open issues, including 10 critical contract-blocking questions.

The specification deliberately marks unresolved rules instead of inventing them. No kernel code was changed.

## Successor handoff and StepFun orientation

Created:

- `HANDOFF.md` — same-VM successor handoff with source authority, settled rules, open issues, active deliverables, environment constraints, pitfalls, and definition of done.
- `STEPFun-INITIAL-PROMPT.md` — ready-to-paste prompt directing StepFun to read the handoff and standing instructions, inspect repository state, and return an orientation before editing.

The handoff identifies `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md` as the active assignment: produce the complete contract-behavior and UI-interaction specification, transaction matrix, worked traces, and coverage audit.

## Complete contract and UI interaction specification — revised deliverables

Substantially replaced the architectural draft with the required interaction-level specification and produced all four supporting deliverables:

- `docs/TANDAPAY-COMPLETE-SPECIFICATION.md` — canonical behavior, corrected accounting/conservation, calendar and overlay model, deployer/deployment sequence, outbound movements, termination algorithm, and full 14-part contracts for A01–A32.
- `docs/TANDAPAY-UI-TRANSACTION-FLOWS.md` — F-A01–F-A32 actor-specific screens, controls, fields, previews, signing/approval, failure/resume, notifications, role/window availability, and canonical read/event mappings.
- `docs/TANDAPAY-TRANSACTION-MATRIX.md` — inbound approvals/actions, X01–X09 outbound paths, R01–R10 reads, events, time triggers, atomicity/replay, and state/window matrix.
- `docs/TANDAPAY-WORKED-TRANSACTION-TRACES.md` — T01–T17 calculated integer traces, including every individual in the 22-member CR 2,200 example, sequential defections, subgroup invalidation/regrouping, fracture aging/recovery, exits, CR changes, termination, DST/leap boundaries, and missing roles.
- `docs/TANDAPAY-DECISIONS-AND-COVERAGE.md` — exact source registry, O-01–O-40 dispositions, delegated implementation choices, RQ01–RQ30 coverage, and completion audit.

Preserved the prior 1,871-line draft as `docs/TANDAPAY-SPECIFICATION-BASELINE-R1.md`. No kernel code changed. Federation, manual collapse, Emergency Defense Fund, zero-valid-member automatic termination, the 50% rule, fixed 30/36/90-day counters, and contract voting remain excluded. The settled pay-then-defect rule is preserved: both affected escrows use defector allocation and must cure within 24 hours or less.

Validation actually performed:

- automated documentation checks passed for five deliverables, relative links, balanced code fences, no drafting markers, A01–A32 with exactly 14 numbered parts each, 32 UI flows, T01–T17, X01–X09, R01–R10, and O-01–O-40;
- selected integer/conservation checks passed, including the corrected T08 individual-ledger totals, T12 no-injection fracture accounting (final savings/balance 1,369), and T15/T16 terminal refunds;
- independent audits identified and corrected trace chronology/priority/refund errors, UI permission/read/event mismatches, initialization, revocation, DST, N−3 maturity, and termination-reservation issues;
- `git diff --check` passed.

Documentation status: complete for the covered behavior, but not implementation-final. Three genuine owner decisions remain and fail closed at their exact affected interactions: D-01 fracture denominator (A13/A15/A30/A32), D-02 funding when multiple claims are whitelisted (A11/A15/A20), and D-03 minimum community size/initiation configuration (A01–A05). No contract implementation, build, deployment, or test suite was run for this documentation assignment; historical TP-P0.2 results are unchanged and are not evidence about TP-P0.3.

## Governing Principles reconciliation — December 3, 2026

Read and applied the new authoritative package in `docs/Updates/`:

- `TandaPay-Governing-Principles.md` — top authority;
- `TandaPay-Architecture-Answers-StepFun.md` — second authority, using the newer 741-line Updates copy including Addendum B rather than the older 715-line workspace-root copy;
- `TandaPay-Decision-Log.md`;
- `TandaPay-Spec-Corrections-for-StepFun.md` — C-01 through C-25.

Preserved the entire previous five-document package unchanged under `docs/Archive/Pre-Governing-Principles-2026-12-03/`.

Material corrections applied across all five deliverables:

- D-01, D-02 and D-03 are settled: covered-incident-member denominator, one CR split among unique claimants, and at least three valid subgroups/12 members.
- A07, A09 and A22 are retired without renumbering. Autopay is an app-sent transaction from the member's own device; A08 is the irrevocable joining pledge; silence finalizes every covered non-defector; CR changes cannot be cancelled by the secretary.
- Premiums round up; excess remains in escrow for normal refund. Rounding can no longer create a shortfall.
- A13 immediately pays each defector all of their own funds but debits nobody's savings. A18 also allocates nothing immediately. All allocation occurs at the two close checks.
- Claim escrow is cured before next month's escrow. The former 24-hour pay-then-defect cure is removed; Stage 3 close starts a 72-hour claim halt and, if needed, a separate 24-hour premium emergency.
- Liability follows coverage for each escrow period. Newly paid-invalid members are excluded from next-period liability but remain liable for old-subgroup claim shortfalls.
- Graceful exit makes the current period final with no further premium; quit/removal structural effects apply next period; non-defector funds wait for final debits.
- CR signing is restricted to day 16 until Stage 1 in DEFAULT; no-claim changes apply at the upcoming Stage 1, claim-period changes at the end of next month (at least 18 days).
- Secretary and Advocate may share roles at any community size. At least two successors are required; revised smooth, one-sided, emergency and automatic succession rules apply.
- Fewer than three valid subgroups at premium-window close terminates immediately. E-3's finalize-close repeat check is provisional.
- Stray tokens use stranded bucket `X`; conservation is `B = U + S + Q + L + X`, and `X` is never usable.
- The 36-day incident limit and subgroup-leader vibe-check remain app/charter norms, not contract authorization checks. The secretary may whitelist their own claim.

Recomputed T01–T17 and added T18 (secretary defects during Stage 3; top-ranked successor takes over). T08 now pays each of D1–D3 `320` and reconciles to `F=7,040`, `O=5,660`, `B=1,380`. T07/T13 use `ceil(1,600/15)=107`; no calm community terminates over rounding.

Validation actually performed:

- final static checks passed for all five deliverables, relative links, balanced fences, drafting-marker absence, 29 active A IDs with exactly 14 parts each, retired A07/A09/A22, T01–T18, C-01–C-25, O-01–O-40, settled D-01–D-03, removed configuration flags/errors, the governing OD link, and consistent A10 filing windows;
- independent audits found and corrected authority/link, initialization-payment, exit-availability, pledge-placement, per-period claim semantics, E-4 formula, and trace-premium contradictions;
- `git diff --check` passed.

Remaining confirmations are only E-1–E-4 and RD-1–RD-4, each marked provisional against exact affected IDs.

## TP-P0.3 implementation — simulator, contracts and static web app

Implemented the approved open-source, community-deployed build described in `docs/BUILD-INPUTS.md` and `/home/sandbox/workspaces/Reply-to-StepFun-Build-Inputs.md`.

### Simulator

- Added `simulator/src/engine.ts` with deterministic bigint accounting, the two close checks, claim-first settlement, all-subgroup-tiers-before-community allocation, ceiling premiums, fracture/recovery, refunds, exits, termination and stranded `X`.
- Added historical presets, configurable size/CR previews, a 0–40% defection sweep, JSON export and CLI.
- Added `test/p03/engine.test.ts` with 23 tests.
- Sweep result for the tested 22-member topologies: first termination at approximately 30–40% actual defection, not 18–27%. This is reported as an empirical simulator result, not a validated protocol guarantee.

### Contracts

- Added the complete `contracts/TandaPay.sol` state machine and linked libraries for lifecycle, members, claims, settlement, roles and views.
- Preserved the canonical external ABI while splitting runtime code. Final TandaPay runtime is 16,383 bytes and initcode 17,466 bytes, within EIP-170/EIP-3860.
- Added `contracts/script/Deploy.s.sol`, restricted factory, calendar configuration, safe token handling and deployment documentation. The December 8 DAI compatibility update moves the new-build profile to 18 decimals; the original six-decimal line above is retained as historical progress evidence.
- Added 25 Foundry tests covering initialization, ceiling premiums, pledge, claims, silent finalization, order-independent defection, refunds, role sharing, succession, CR changes, DST/leap calendars, termination, reentrancy and stranded tokens.
- The deployment script successfully deployed and initialized a community on Anvil during validation.

### Web app

- Added a static React/TypeScript SPA in `web/` using injected EIP-1193 wallets through viem. No backend, custodial wallet or required indexer.
- Supports Base, Polygon, Base Sepolia and Polygon Amoy, plus arbitrary EVM chain configuration.
- Added Dashboard, Premiums, Claims, two-column Claim review, Stage 3, Savings & shortfalls, Refunds, Exits, Roles & succession, Time sync, Termination, and History/receipts.
- Added direct RPC reads from actual contract getters/structs/events; generated `web/src/abi.ts` from the compiled 185-entry ABI.
- Added exact approval/payment separation, transaction previews, stale-quote protection, dropped/replaced/reverted recovery, BroadcastChannel multi-tab locks, CSV/ICS/print exports, optional browser notifications, WebCrypto evidence encryption and responsive tablet styling.
- Browser “autopay” is only a reminder/prefill and always requires the member’s signature.
- Added mock mode and `?mockStage=stage3` for safe interactive review.

### Documentation

- Completed the human README, `DEPLOYING-WITH-AN-AI-AGENT.md`, deployment/evidence guides, YouTube charter template, pledge and claim procedure.
- Added GPL-3.0 `LICENSE`.
- Documented community-selected chain/token, centralized or self-hosted static deployment, key-loss consequences, gas responsibility and the no-legal-review open-source release boundary.

### Validation actually performed

- `npm test`: **50 passed** — 21 preserved TP-P0.2 tests, 23 TP-P0.3 simulator tests and 6 ABI/transaction-plan regression tests.
- `npm run typecheck`: passed for kernel/tests, web and simulator.
- `npm run build`: passed for web and simulator static production builds.
- `forge test`: **25 passed, 0 failed**.
- `forge build --sizes`: passed with default EVM code-size limits.
- Browser verification: navigation, dashboard, separate approval, claim review/print, Stage 3 previews, CSV/ICS exports, keyboard focus containment, tablet layout, console cleanliness and approved user-facing wording passed after corrections.
- `git diff --check`: passed.

No public-testnet or mainnet deployment was performed. No real wallet or real funds were used. Foundry lint warnings about timestamp assumptions, loops and safe integer casts remain documented compiler/linter advisories; the behavioral tests pass.

## Successor handoff for the completion package

Created `HANDOFF-NEXT-CONTEXT.md` and copied the owner's authoritative `STEPFUN-COMPLETION-BRIEF.md` into `docs/Updates/`.

The handoff records the verified baseline and the remaining P0/P1/P2 work: bounded-gas running totals and resumable catch-up, scheduled-time correctness, independent F1–F4 audit artifacts, calendar generation/provisioning, deployer commands and key handling, EIP-6963 Rabby/MetaMask integration, real-mode corrections, HTTPS server deployment, and public-testnet acceptance evidence.

It explicitly records that `review/INDEPENDENT-IMPLEMENTATION-REVIEW.md` and `review/IndependentAudit.t.sol` are absent from the workspace and must be obtained before claiming those defects are fixed. It also lists owner inputs D-1 through D-13 and the exact required execution order. No public-testnet, real-wallet, explorer-verification or server-deployment result is claimed.

## December 4, 2026 independent-review repair checkpoint

The missing review artifacts were subsequently supplied under `review/` and verified against `TRANSFER-RECEIPT-2026-12-04.json`. The prior “absent” statement above is historical.

- Ported all independent audit regressions; current independent-audit result is 5 passed, 0 failed.
- Added mutation-maintained ledger totals, bounded refund/shortfall/claim/subgroup indexes, chronological scheduled-time catch-up, `syncTime(maxSteps)`, full `auditLedger()` recomputation, fuzz/invariant tests and mature-community gas coverage.
- Repaired premium obligation targeting, token-unit conversion and canonical keccak-256 filing commitments in the web app.
- Added EIP-6963 wallet discovery/picker foundations, provider event handling, chain switching, strict real-mode configuration, Multicall3/log-cache RPC scaling and calendar status views.
- Added IANA calendar generation, 24-month provisioning, deployer schema/commands, exact bytes32 hash handling, non-Anvil signing modes, deployment verification records and reproducible server packaging.
- Removed the stale root `script/Deploy.s.sol` and unused `forge-std` remapping.

Validation actually performed at this checkpoint:

- `npm test`: 62 passed; `npm run typecheck`: passed; `npm run build`: passed.
- `forge test --gas-report`: 36 passed, 0 failed. Reports are under `review/`.
- `npm run deploy:local` and `npm run verify:deployment`: PASS on Anvil chain 31337, 24 calendar months.
- Direct local-EVM initialization and ordinary next-period premium payments: PASS; hashes are in `review/local-evm-journey.json`.

Explicit boundaries: full 256-member initialization is a separate 59.8M-gas deployment-sized operation and is not included in the mature-write ≤5M claim. No public-testnet, explorer, real-wallet, HTTPS server or complete end-to-end acceptance was performed. D-1 through D-13 remain unresolved, including D-8 calendar authority. See `review/ACCEPTANCE-REPORT.md` for evidence and stop conditions.

## December 4, 2026 owner-authorized Base Sepolia checkpoint

The owner superseded the old D-1–D-13 recommendations for the test stage. The authoritative record is `docs/OWNER-DECISIONS-TESTNET.md`; the outside-VM handoff is `HANDOFF-OUTSIDE-VM.md`.

- Resolved D-8: calendar extension is permissionless. A01 stores an immutable timezone rule and recomputes initial months on-chain. `appendNextCalendarMonths(count)` derives dates; the explicit-record overload accepts only exact matches. Existing months are immutable.
- Resolved D-9: added `tools/maintain.ts` and `deploy/tandapay-keeper.service` for automatic deterministic maintenance with the same manual UI fallback. Automation has no governance/fund authority.
- Added Base Sepolia-only `PRIVATE_KEY_FILE` support with outside-repository/mode-0600 checks; production raw-key restrictions remain.
- Added repository TestToken deployment/distribution, Base Sepolia roster/config generation, RPC retries/timeouts and stage-specific verification records.
- Corrected deployment broadcasting so factory, libraries, community and A01 are real transactions; added token distribution receipts and actual gas/block evidence.
- Fixed real UI defects found by browser automation: unnamed calendar tuples, initialization deadline display, approval-preview gating and Anvil multicall fallback.

Validation at this checkpoint:

- `npm test`: 66 passed; `npm run typecheck`: passed; web/simulator builds: passed.
- `forge test --gas-report`: 36 passed, 0 failed. Full 256-member monolithic A01 execution is 60,232,553 gas, which **exceeds Base’s 16,777,216-gas per-transaction cap**; the earlier 120M block-limit comparison was wrong. Mature writes remain ≤5M.
- Scripted local deployment and RPC verification: PASS. Record: `deployments/31337/Local-Calendar-Acceptance.json`.
- Production SPA with an injected local provider: approval, initialization premium and two permissionless calendar appends PASS. Evidence: `review/local-ui-journey.json`. This is not Rabby/MetaMask evidence.
- Server component smoke: PASS; Docker/Caddy/HTTPS not run because no container runtime is installed.
- Base Sepolia RPC preflight: PASS, chain 84532. The observed 120M block limit does not override Base’s 16,777,216 transaction cap. Deployment is blocked by the missing TandaPay-dedicated funded test key/address and the monolithic initialization redesign; the Pledge-to-Pay key was not reused.

No mainnet, real-fund, explorer-verification, real-wallet or HTTPS acceptance is claimed.

## December 5, 2026 — 70-member maximum and bounded bootstrap

Joshua authorized a version 1.0 maximum of **70 members** after the intermediate 110-member decision. This supersedes every earlier 256/110-member requirement.

- Added one shared `MAX_MEMBERS = 70` limit and `MAX_SUBGROUPS = 17`; removed duplicate library constants.
- Added `CommunityFull()` for 71-founder commitments and invitations at 70. Key replacement and succession preserve the 70-record population.
- Added schema, deployer, verifier and UI enforcement; live membership controls disable at the on-chain limit.
- Implemented authenticated bounded bootstrap with precommitted page hashes, ordered replay/resume, one activation, activation guards on every ordinary mutator and separate bootstrap status.
- Fixed EIP-712 key-rotation signature recovery and added `keyRotationDigest(...)` for wallets.
- Deployment records now persist the exact `bootstrapConfig`; resume refuses to regenerate the calendar.
- Replaced the 256-member fixture with fully-active 70-member long-history, mixed-layout, succession, fracture/recovery and termination tests; added a randomized conservation invariant.

Validation:

- `forge test --gas-report`: **52 passed, 0 failed**; randomized invariant **256 runs / 128,000 calls / 0 handler reverts**.
- `npm test`: **69 passed, 0 failed**; typecheck and web/simulator builds passed.
- `forge build --sizes`: passed; TandaPay runtime **20,867 bytes**.
- Local 70-founder deployment and RPC verification: **PASS**. Record: `deployments/31337/Local-Bootstrap-70.json`.
- Actual receipts: `review/bootstrap-receipts-70.json`; gas report: `review/GAS-REPORT-70.md`.
- Resume against the activated record: **PASS** using the persisted configuration.

No measured write exceeds Base's 16,777,216-gas transaction cap. Two measured writes exceed the 5M engineering target and have documented exceptions: mature premium (13,414,093 gas) and Stage 3 catch-up (5,253,110 gas). Base Sepolia remains blocked by the missing dedicated test key/address; explorer, Docker/HTTPS and real-wallet acceptance remain unperformed.

## December 5, 2026 — specification integration and claim lifecycle fix

- Archived the exact pre-integration spec package under `docs/Archive/Pre-Spec-Integration-2026-12-05/` with SHA-256 provenance.
- Added `docs/spec/` baseline, authority, findings, pilot/full ABI traceability, intended-vs-built, troubleshooting, expectations, glossary, scenarios and AI guidance.
- Added structural trace CI covering 118 functions, 46 errors and 58 events.
- Implemented FIND-02/03/04: separate incident/funding/filing/whitelist times; completed-admission history; prior-period incidents; append-only pre-whitelist amendments; exact-version freeze; post-whitelist content rejection; versioned encrypted UI archive.
- Added Communities protocol/charter sidecars without changing adopted charter/pledge bytes or the 101-file legacy runtime snapshot.
- Validation: Forge 57 passed; npm 72 passed; typecheck/build passed; Communities 64 tests, doctor and sidecar checks passed.
- Claim-fix runtime is 22,422 bytes. No measured write exceeds 16,777,216 gas. The build is not deployed; no commit, push or runtime migration was performed.
