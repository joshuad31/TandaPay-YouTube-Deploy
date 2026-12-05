# Review evidence handoff for StepFun

Prepared December 4, 2026. Workspace: `/home/sandbox/workspaces/TandaPay All/tandapay-core`.

The owner requested transfer of the missing review files and supporting materials. This supplies evidence; it does not change protocol authority, fill in D-1 through D-13, or authorize publishing, public-chain deployment, server purchases, or mainnet work.

## Files now supplied

- `review/INDEPENDENT-IMPLEMENTATION-REVIEW.md`: full independent review, confirmed findings F1–F4, simulator scope limits, and acceptance guidance.
- `review/IndependentAudit.t.sol`: all FOUR independent Solidity audit tests in ONE file. Two originally passed and two failed. No four separate test files are missing.
- `review/independent-audit-tests.log`: original outcomes and the exact delayed-deadline values.
- `review/audit-ui.ts`: direct use of the actual UI helper functions to demonstrate the token-unit mismatch and filing commitment collision.
- The Windows copies of the five supporting inputs under `docs/Updates` were compared by checksum. Matching existing copies were retained. If a copy differed, the VM's existing document was preserved and the Windows version placed under `review/Windows-Source-Copies-2026-12-04/`; use the transfer receipt to inspect differences, not an automatic authority switch.

The current VM already contains `HANDOFF-NEXT-CONTEXT.md` and `docs/Updates/STEPFUN-COMPLETION-BRIEF.md`. Continue to follow those and the governing documents in their stated authority order. The 741-line `docs/Updates/TandaPay-Architecture-Answers-StepFun.md` with Addendum B is the relevant owner answer record; the older workspace-root copy is not a replacement.

## Reproduce the independent tests

Use an isolated checkout or preserve existing uncommitted work. The Solidity file expects to be beside `test/contract/BaseTest.sol`:

```sh
cd "/home/sandbox/workspaces/TandaPay All/tandapay-core"
export PATH=/home/sandbox/.local/bin:/home/sandbox/.foundry/bin:$PATH
cp review/IndependentAudit.t.sol test/contract/IndependentAudit.t.sol
forge test --match-contract IndependentAudit -vv
```

If current interfaces have changed, port fixture setup and calls while preserving the intended assertions. These are correctness expectations: do not reverse or weaken them merely to obtain a pass.

Original test purposes:

1. `test_Control_next_period_payment_succeeds`: control; upcoming-period premium succeeds.
2. `test_UI_current_period_payment_should_work`: reproduces the UI's wrong-period call, which originally reverted with WindowClosed(). Fix the UI/obligation target and adapt the regression to assert the repaired real payment path; do not alter valid contract payment-window rules just to accept the wrong period.
3. `test_Catchup_should_close_all_elapsed_stage3_windows`: passing catch-up control; not a reported defect.
4. `test_Late_processing_must_not_extend_premium_cure`: failing deadline regression. Stage 3 closes May 4, 2027 and the premium cure ends May 5. Processing on May 10 must not create a May 11 deadline. Original log: actual 1809993600, required 1809475200, processing 1809907200, claim-halt deadline 0, base state FRACTURED.

## UI helper diagnostic

Its imports are relative to the REPOSITORY ROOT. Copy the diagnostic there in an isolated checkout or port its imports:

```sh
cp review/audit-ui.ts audit-ui.independent.ts
./node_modules/.bin/vite-node audit-ui.independent.ts
```

The original output showed:

- A 110,000,000-minor-unit approval versus a 110,000,000,000,000-minor-unit payment: factor 1,000,000.
- Identical filing commitments after changing narrative/evidence beyond a long title, because hash32 truncates instead of hashing.

This is a diagnostic, not a substitute for screen/adapter/contract integration tests. The actual uploaded-file SHA-256/AES-GCM implementation is distinct from the defective filing text helper.

## How the files relate to the completion brief

- C2 is review F1: scheduled effective timestamps and chronological catch-up/expiry.
- W1 is review F2: explicit payment obligation period, including initialization and ordinary next-period payments.
- W2 is review F3: one conversion from human text to token minor units, used consistently for approval, preview and payment.
- W3 is review F4: a genuine digest over the canonical full payload.
- C1/C4 gas growth, bounded catch-up, fuzz/invariant tests and mature-community acceptance are additional requirements in the completion brief. Do not claim the four audit tests alone satisfy them.

The original 50 TypeScript and 25 contract tests really passed; that did not cover the independently reproduced defects. Report original-suite results and new regression results separately.

## Deployment inputs still require explicit owner answers

No RPC key, explorer key, VPS account, DNS control, wallet signing authority, or mainnet approval is created by this upload. The recommended defaults in the completion brief are not submitted owner choices. D-8 changes calendar authority and must not be guessed.

Keep each missing deployment input tied to the stage it blocks. The local contract correctness, UI unit fixes, test design and tooling work described in the completion brief are technically distinct from live deployment credentials. Follow any explicit owner-input gates in that brief and report those precisely instead of describing the now-present review files as missing.

## Historical review source identity

The report was written against the source whose TandaPay.sol SHA-256 was:

`dddacfd542225326db50fcc123bcfbf7bcc3a6b656a9c70d940e7638dcc2a9f2`

Its `final-snapshot/...` references identify the same relative paths in that reviewed tree. Source line numbers can change; use function names and current source checks. Recheck current behavior rather than treating historical failures as proof about repaired code.
