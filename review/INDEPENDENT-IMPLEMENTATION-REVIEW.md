# Independent review of StepFun's TandaPay implementation

Review date: December 3, 2026 (America/Chicago).

## Conclusion

StepFun built a substantial prototype with real contract logic, simulator code, a React application, and passing tests. Its reported test counts, builds, and bytecode sizes are reproducible. The claim that implementation is complete and validated is premature: independent checks reproduce a cure-deadline defect in the contract, a rejected premium-payment path, inconsistent token-unit handling in the payment UI, and a non-cryptographic filing commitment helper.

The simulator's 30–40% figures are reproducible for its fixtures, but they are not measurements of the older multi-period behavioral death spiral. They do not by themselves validate or invalidate the earlier 18–27% estimate.

This is a targeted implementation and claim-verification review, not a complete audit of every contract path or a browser-wallet acceptance certification. No fixes were made to StepFun's working source and no public-chain transactions or real funds were used.

## Evidence and source versions

Sources were copied from `/home/sandbox/workspaces/TandaPay All/tandapay-core` into an isolated audit checkout at `/tmp/tp-audit.AznzEV`. Dependencies already installed in the VM were reused. The final source was fetched again after StepFun's completion announcement. The relevant contract, adapter, plan helper, payment screen, and package manifest were byte-identical to the version used for the findings. The additional six tests were included in the final rerun.

Local evidence directory: `C:/Users/joshu/Desktop/TandaPay-implementation-audit-2026-12-03`.

- `final-snapshot/`: final source package, including local Solidity helpers and UI helper modules.
- `IndependentAudit.t.sol`: independent Foundry regressions. Copy beside the existing BaseTest.sol to run them.
- `audit-ui.ts`: direct checks using the actual UI plan/hash helpers.
- `independent-audit-tests.log`: exact output for the four independent Foundry tests.
- `source-snapshot.tar.gz` and `final-source-snapshot.tar.gz`: source archives. The earlier archive omitted helper directories; separate supplements and the complete final archive contain them. Missing files in the initial archive were an audit-packaging issue, not a product defect.

Verified final source SHA-256:

| Source | SHA-256 |
|---|---|
| contracts/TandaPay.sol | dddacfd542225326db50fcc123bcfbf7bcc3a6b656a9c70d940e7638dcc2a9f2 |
| web/src/adapters/viem.ts | 537d42de3ad720c603b7dc4dc9589870b7038c8f1e5f581465b1867d8e954f03 |
| web/src/lib/plans.ts | 768c881ec1aabfc070fc83a08c49a73a7379564ecec157797b09466818998bf8 |
| web/src/pages/Premiums.tsx | 4835b1e976b7fee87ff81fa1acb456775d20b5eb08c297940e8a6dd28bf14bce |

## Independently reproduced validation

| Check | Result | What it establishes |
|---|---|---|
| npm test, final version | 50 passed | 21 historical P0.2 tests, 23 P0.3 simulator tests, 6 ABI/plan regressions |
| npm run typecheck | Passed | All three configured TypeScript projects typecheck |
| npm run build | Passed | Web SPA and simulator static builds succeed |
| forge test -vv, original suite | 25 passed | Four Solidity test suites execute successfully |
| Four additional audit regressions | 2 passed, 2 failed | Existing coverage misses the payment-period and delayed-deadline failures |
| Actual UI helper checks | Two defects reproduced | Token-unit mismatch and identical commitments for changed filing content |
| Simulator sweeps, both reported layouts | Reproduced | Fixture-dependent first-termination counts match the report |

The original Solidity suite has 25 named example tests. The source snapshot does not contain Foundry fuzz-test functions or a stateful invariant suite. Several existing tests are meaningful, including failed-token-transfer and reentrancy checks; the issue is incomplete coverage, not fictitious passing output.

Compiled bytecode sizes, excluding constructor argument encoding:

| Contract/library | Runtime bytes | Initcode bytes |
|---|---:|---:|
| TandaPay | 16,383 | 17,466 |
| TandaPayLifecycleLib | 16,650 | 16,684 |
| TandaPayMemberLib | 19,240 | 19,274 |
| TandaPayClaimLib | 22,945 | 22,980 |
| TandaPaySettlementLib | 17,705 | 17,739 |
| TandaPayRoleLib | 11,531 | 11,565 |
| TandaPayViewLib | 6,429 | 6,464 |

All listed artifacts are within the deployment size ceilings checked by the deployment script. This verifies the size claim; it does not establish that a fresh public-testnet deployment or full wallet journey has passed. StepFun explicitly says no public deployment occurred.

## F1 — Delayed processing extends a contract cure deadline

**Priority: high. Reproduced against the final contract.**

Source: `final-snapshot/contracts/TandaPay.sol`, especially lines 643–700, 690–691, and 1397–1408. Governing requirement: `final-snapshot/docs/TANDAPAY-COMPLETE-SPECIFICATION.md`, TIME-03 and TIME-06, lines 160 and 166.

The specification starts the cure timers at Stage 3 close, even if a transaction materializes the transition later. The contract's lazy sync path passes the caller's processing timestamp into `_closeStage3`, which then uses that timestamp to establish deadlines. It also checks existing emergency expiry before creating the overdue emergency.

Independent reproduction:

1. Initialize 32 members in eight groups of four and fund the ordinary periods.
2. Whitelist an April claim; fund May's premiums.
3. On May 1, five members from five subgroups defect, leaving three valid paid subgroups.
4. Send no further action until May 10.
5. Call syncTime.

Stage 3 closed May 4. The residual next-escrow shortfall's 24-hour cure should have expired May 5. Instead, the contract creates a May 11 deadline and remains FRACTURED. There is no open claim halt in this reproduction, so the E-1 claim-window exception does not explain the delay.

Captured values:

```text
actual premium cure deadline:   1809993600  (2027-05-11 00:00 UTC)
expected premium cure deadline: 1809475200  (2027-05-05 00:00 UTC)
processing time:               1809907200  (2027-05-10 00:00 UTC)
claim halt deadline:           0
base state:                    3 (FRACTURED)
```

Test: `test_Late_processing_must_not_extend_premium_cure` fails. This is a protocol timing defect, not a missing owner decision.

Required correction: use original scheduled effective instants and chronologically process every newly due consequence through the requested time, including already-expired cure windows. Verify delayed processing gives the same result as timely processing for the same intervening authorized actions.

## F2 — The live UI targets the wrong period for premiums

**Priority: high. Contract rejection reproduced; UI source mapping confirmed.**

Sources:

- `final-snapshot/web/src/adapters/viem.ts`, lines 192 and 325: reads premiumQuote and paid status for currentPeriodId.
- `final-snapshot/web/src/pages/Premiums.tsx`, line 20: sends payPremium(currentPeriodId, ...); line 40 disables payment based on the current-period paid flag.
- `final-snapshot/web/src/lib/plans.ts`, premiumPlan: also targets currentPeriodId.
- `final-snapshot/contracts/TandaPay.sol`, lines 786–801: validates the requested period's actual premium window.

At the end of March, the payment is for April. The contract still reports March as current and April as next. The UI instead obtains and sends the March payment data. In a normal funded month the current-period paid flag can also disable the button although the upcoming premium is due.

The independent test initializes and pays March savings, advances to the April premium window, and submits the UI-selected current period. It reverts with WindowClosed(). The control test paying the proper upcoming period succeeds.

Tests:

```text
PASS test_Control_next_period_payment_succeeds
FAIL test_UI_current_period_payment_should_work: WindowClosed()
```

Required correction: explicitly model the payment obligation's period independently of the displayed calendar period, with a separate initialization path. Use that target consistently for quote, payment status, allowance preview, deadline and submitted calldata. Test a subsequent ordinary monthly payment through the actual screen and adapter.

The new web regression currently asserts that premiumPlan uses currentPeriodId. It therefore preserves this mistake rather than detecting it.

## F3 — Payment form mixes display amounts and integer token units

**Priority: high. Reproduced using actual UI helpers.**

Sources: `final-snapshot/web/src/pages/Premiums.tsx`, lines 9, 16 and 40; `final-snapshot/web/src/lib/plans.ts`, parseAmount and approvalPlan; `final-snapshot/web/src/adapters/viem.ts`, approve.

The form initializes its text field to premiumRequired, a raw integer minor-unit string. On payment it passes that field through parseAmount, which treats it as a human token amount and multiplies by 1,000,000. On approval it forwards the same text directly as minor units.

For a 110-token requirement with six decimals:

```text
initial field text:          110000000
approval minor units:        110000000
payment minor units:         110000000000000
payment / approval ratio:    1000000
```

The default approval authorizes 110 tokens while the generated payment attempts 110,000,000 tokens. Editing the field to 110 reverses the mismatch: approval is only 110 minor units while payment is 110 tokens. Decimal text such as 110.00 is also incompatible with BigInt conversion in the approval path.

This does not prove money was lost; no real funds were used, and insufficient allowance/balance should normally make the transfer fail. It proves the stated separate approval/payment journey is not correct.

Required correction: define a single conversion boundary for display text and minor units; produce the same validated minor-unit amount for approval, preview and payment. Add screen-level cases for untouched default, integer edits, decimal edits, underpayment and overpayment.

## F4 — Filing commitment helper truncates text instead of hashing it

**Priority: high for record integrity. Reproduced.**

Sources: `final-snapshot/web/src/lib/plans.ts`, line 4; `final-snapshot/web/src/pages/Claims.tsx`, lines 57–60; ClaimReview.tsx and Roles.tsx also use the helper.

hash32 encodes UTF-8 text, pads it, then takes the first 32 bytes. It is not a cryptographic hash. A filingHash is made from title, narrative, URL and evidence hash using this helper. If the title alone exceeds 32 bytes, every later part is omitted.

Direct reproduction using the real helper:

```text
hash32(longTitle + original narrative + original evidence)
==
hash32(the same longTitle + changed narrative + changed evidence)
```

Both produced:

```text
0x41206772696576616e6365207469746c65206c6f6e676572207468616e207468
```

The separate uploaded-file SHA-256 and AES-GCM implementation are real; the contract also separately stores evidenceHash. This finding concerns the filing/review/pledge commitment helper and should not be exaggerated into a claim that encryption itself is absent. The helper fails to bind the complete text that the UI claims to commit.

Required correction: hash an explicitly canonicalized full payload with an actual agreed digest, validate caller-provided digest inputs, distinguish digests from bytes32 labels, and test that changing narrative, URL or evidence changes the filing commitment.

## S1 — What the simulator does and does not establish

Sources: `final-snapshot/simulator/src/index.ts`, lines 56–111; engine.ts PeriodSpec; simulator/README.md.

The sweep simulates one claim-period settlement, using full savings and two pre-funded escrows. It does not simulate subsequent economically motivated departures in response to rising premiums or unavailable refunds. Exit and nonpayment choices can be supplied as scenario inputs; they are not generated by a behavioral response model in this sweep.

Defector placement is also specific: the algorithm first uses each subgroup's spare capacity above four, spreading departures to preserve subgroup validity before falling back to other IDs. That is an important condition on the reported threshold, especially for a protocol in which subgroup invalidation drives costs.

Independently reproduced:

| Fixture | First requested rate | Actual defectors | Actual rate | Reason |
|---|---:|---:|---:|---|
| 22 members, 6/5/5/6 | 39% | 9/22 | 40.91% | Premium freeze expiry |
| 22 members, 6/4/4/4/4 | 30% | 7/22 | 31.82% | Premium freeze expiry |

These are deterministic fixture results, not empirical observations of real participants. They answer when those funded fixtures fail under those imposed departures. They do not answer when a multi-period cascade of additional quits would terminate a community, nor whether defections identify invalid claims.

There are eight named presets in historicalPresets, not a complete T01–T18 executable trace suite. The simulator README acknowledges that not every companion trace interaction is implemented; it also explicitly excludes role/handover actions, CR-change scheduling, invitations and signatures. That is a narrower scope than the build-input requirement to replay every canonical trace/checkpoint.

Required next step: label the current sweep accurately. If evaluating the historical collapse estimate, specify and separately validate the behavioral/cascade assumptions, run multiple periods and placement/topology sensitivities, and keep those assumptions distinct from contract rules. Do not tune the contract or force a chosen percentage to make the old estimate appear correct.

## Completion and usability observations

- There are about 2,140 Solidity lines under contracts, 1,112 simulator TypeScript/TSX lines, 6,455 web TypeScript/TSX lines, and 1,065 test lines. This is substantial generated implementation, not an empty shell.
- The standing prompt tells StepFun to read the handoff, full specification, architecture and owner record. The build-input document explicitly enumerates required behavior. It was not starting from a few sentences: it had access to the accumulated design work supplied during this conversation.
- The final runtime-config.json defaults to mock mode. MockAdapter synthesizes transaction hashes and updates local demo state. This is useful for a demo, but a successful mock browser click does not demonstrate a wallet/contract journey.
- The default live adapter is genuinely implemented with viem/RPC and a compiled ABI; it is not merely a fake interface. The defects above are integration errors in real code.
- At the first inspection, contracts, simulator, web and most new docs were untracked and the repository had only the historical P0.2 commit. The work existed in the VM working tree; this did not establish a published or clean-clone-ready release.
- I did not independently reproduce the claimed MetaMask/Rabby browser checks or public-testnet deployment. StepFun itself says no public deployment occurred. No real-funds usage is established.

## Practical repair and acceptance scope

Address F1–F4 before calling the package complete. These are corrections to existing behavior, not a request for another protocol redesign or more owner decisions.

Acceptance should include:

1. Keep the existing passing tests and add the failing deadline/payment regressions as real correctness tests.
2. Execute an initialized local-EVM community through first savings payment, first coverage payment and a later monthly premium using the actual web screen, adapter, approval and token transfer.
3. Check every preview amount and target period against the mined transaction and resulting balances.
4. Run a claim/defection cycle with transactions arriving after scheduled boundaries; compare its effective deadlines and final result against timely execution.
5. Verify full-content commitments and evidence roundtrip independently.
6. Separate mock/browser appearance checks, contract unit tests, real local-EVM integration, public-testnet checks and unperformed checks in the completion report.
7. Treat the simulator's single-settlement thresholds separately from behavioral death-spiral evidence.

## Reproduction commands

In the isolated VM checkout used for this review:

```sh
cd /tmp/tp-audit.AznzEV
export PATH=/home/sandbox/.local/bin:/home/sandbox/.foundry/bin:$PATH
npm test
npm run typecheck
npm run build
forge test --match-contract IndependentAudit -vv
./node_modules/.bin/vite-node audit-ui.ts
./node_modules/.bin/vite-node simulator/src/cli.ts -- sweep --members 22 --cr 2200 --sizes 6,5,5,6
./node_modules/.bin/vite-node simulator/src/cli.ts -- sweep --members 22 --cr 2200 --sizes 6,4,4,4,4
```

IndependentAudit adds intentionally failing correctness expectations, so running the entire Solidity suite with that audit file present will report failures. The original 25-test result was obtained before adding it. The separate control/catch-up tests passed. Do not misreport those diagnostic failures as failures of StepFun's original suite, or omit them from a completion claim after they are known.