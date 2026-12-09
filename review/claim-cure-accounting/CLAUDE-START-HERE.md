# Claim-cure accounting review package

Copied into the existing Windows Deploy checkout at Joshua's request on December 8, 2026. Files are uncommitted. Windows Git history was preserved independently of the VM's history.

Start with:

1. `review/claim-cure-accounting/COMPLETION.md` — StepFun's implementation report.
2. `review/claim-cure-accounting/independent-review/REVIEW-RESULT.md` — independent review, including important differences from the completion report.
3. `review/claim-cure-accounting/ASSIGNMENT.md` — the original delivered scope.
4. `contracts/TandaPay.sol`, `test/contract/ClaimCureAccounting.t.sol`, and `tools/gas-workload-receipts.mjs` — current implementation and acceptance evidence.

The default remains exactly **44 members** in subgroups **[4,4,4,4,5,5,5,6,7]**, with **40 DAI base premiums** (`40 * 10^18`) and **1,760 DAI coverage**. Savings funding/replenishment remains separate. The 70-member/100 DAI receipt configuration is labelled cap coverage, not the default.

Independent review verified the live combined cure/full-claimant-payment/onward-action path. Focused tests: 10 pass. Both full Forge modes: 121 pass, 2 fail. npm: 119 pass. Build/typecheck/size checks pass. SettlementLib runtime is 24,573 bytes, leaving 3 bytes.

Two issues prevent full build acceptance:

- A separately reproduced public-workflow termination issue: a funded but uncollected 1,760 DAI award becomes visibly zero after later termination; claimant collection simulation reverts `NoEntitlement`, while the claim liability remains recorded. Responsible source logic predates this patch. Evidence and the reproducible in-memory probe are in `independent-review/`.
- The final structural traceability check fails because the generated source identity pins an older version of the new regression file. StepFun's saved passing log is not a pass on the final test source.

The two full-suite failures are unchanged tests whose expectations are affected by the corrected reserve/surplus classification. They passed the prior reviewed DAI snapshot; do not simply label them unrelated pre-existing failures. Their later assertions are not reached. Details and traces are in the independent report.

Current contract SHA-256: `7291d1ed572ccfb01723db6ef3442cb314da30c8a7208450d7714222dfd3fa3b`.

The transfer contains source and review evidence. Existing Windows `out/`, `cache/`, and `node_modules/` were preserved, rather than synchronized from Linux. Rebuild before relying on Windows compiled artifacts. Functional results in the independent report came from the VM review; this copy was verified by bytes and hashes, without another test run. A Windows `git diff --check` also reports extra EOF blank lines in `web/src/adapters/viem.test.ts` and `web/src/lib/plans.test.ts`; source bytes were preserved exactly.

The transfer does not repair these issues, restart StepFun, or authorize commits, pushes, deployments, other assignments, or changes to adopted artifacts. The VM source was copied, not removed. Historical reports are retained as evidence.
