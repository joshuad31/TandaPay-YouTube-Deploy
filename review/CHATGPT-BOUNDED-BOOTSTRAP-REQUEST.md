# Copy-paste request for ChatGPT

Use the following as one request. It asks for evidence and a concrete design brief without changing the repository.

```text
Inspect the TandaPay repository at:
C:\Users\joshu\Documents\GitHub\TandaPay Deploy

Do not modify, commit or publish it. I need an evidence-backed bounded-bootstrap design brief so another coding agent can implement and independently test it.

The VM-built baseline archive is tandapay-core-handoff-2026-12-04.tar.gz with SHA-256:
4a378704b945c212e152fea5a0a09b375ad13244c8dd5bcfad57dd6834e2f946
If that archive is available locally, compare it with the Windows repository. If it is not available, say so and do not guess.

Return these sections:

1. External repository state
- Git branch/HEAD/status, staged file count and whether anything is committed.
- SHA-256 manifest or equivalent identity for the current source tree.
- Exact files changed or added relative to the VM archive, if comparable.
- Confirm whether contracts/TandaPay.sol, test/contract/Gas.t.sol, tools/deploy.ts and review/ACCEPTANCE-REPORT.md differ from the VM baseline.

2. Correct Base limit evidence
- Quote or precisely cite Base's per-transaction gas cap and block gas limit from official Base documentation.
- Confirm the binding cap is 16,777,216 gas and that a 120,000,000 block limit does not permit a 60,232,553-gas transaction.
- Provide the official URL and access date.

3. Reproducible initialization measurements
- Verify the reported monolithic A01 gas: 12 founders about 4.90M; 32 about 9.29M; 64 about 16.32M; 128 about 30.37M; 256 about 58.50M, with 24 calendar months.
- State exactly what was measured, which source snapshot, compiler settings, calendar length, and whether calldata/intrinsic transaction overhead was included.
- If you cannot reproduce a number, label it unverified.

4. Affected implementation map
- List the exact files, functions, structs, storage fields, events, deployment scripts, ABI entries and tests that staged bootstrap will affect.
- Identify every place that currently assumes A01 is atomic or that live actions require only BaseState.UNINITIALIZED/INITIALIZED.
- Identify any external-repository changes that must be preserved.

5. Commitment/batch design comparison
- Compare at least two concrete ways to authenticate bounded bootstrap batches: full-config calldata commitment plus chunk hashes, and Merkle-root/proof batches.
- Recommend one for this codebase.
- Include a proposed Solidity interface sketch, storage additions, event design, resume/idempotency rules, incomplete-setup guards and activation validation.
- Explain how the design binds chain, community, token, timezone rule, calendar, CR, roles, successors, subgroups and founders.
- Explain how it prevents mixed configurations, duplicate founders, invalid indices and deployer replacement.

6. Gas and test plan
- Propose measured batch-size budgets below 16,777,216 gas, targeting 5,000,000 where practical.
- List tests for wrong digests, duplicate/invalid batches, interruption/resume, idempotency, relayer independence, batch-size independence, calendar immutability and pre-activation action rejection.
- List full-population tests with all 70 members active through premiums, claims/co-claimants, shortfalls, refunds, delayed sync, fracture, succession, termination and recovery.
- Identify which existing tests may need explicit migration rather than being weakened.

7. Focused prototype assignment
- Write the first implementation assignment as a complete bounded-bootstrap prototype supporting 70 founders and the committed 24-month calendar.
- Acceptance condition: identical complete founding state reached through separate transactions that each fit the measured Base cap, with actual local receipts.
- Do not propose multicall as the solution and do not reduce supported membership.

Be concise but concrete. Separate verified facts, measurements, recommendations and open questions. Do not claim that splitting files or adding libraries alone reduces transaction gas.
```
