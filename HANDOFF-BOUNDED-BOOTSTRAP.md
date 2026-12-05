# TandaPay bounded-bootstrap refactor handoff

> Historical refactor design handoff. Bounded bootstrap is now implemented for the approved 70-member maximum. Read [the latest acceptance report](review/ACCEPTANCE-REPORT.md) and [Windows sync report](review/WINDOWS-SYNC-70-2026-12-04.md) for current execution status.

**Date:** December 4, 2026  
**Status:** required before Base Sepolia deployment  
**Baseline:** `/home/sandbox/workspaces/TandaPay All/tandapay-core` and the VM handoff archive. The Windows repository at `C:\Users\joshu\Documents\GitHub\TandaPay Deploy` is not mounted in this VM and must be treated as a potentially newer copy until compared.

## 1. Corrected constraint

Owner decision (December 5, 2026): the maximum is **70 members**, replacing every earlier 256-member requirement. The monolithic A01 supports 12 founders locally. At 70 founders it projects to about 15.4M gas (below the cap but with limited headroom), so A01 is still replaced by bounded bootstrap for resumability and separate receipts:

- historical measured 256-founder A01: **60,232,553 gas**; the 70-founder projection is about 15.4M, below the 16,777,216 cap but above the 5M engineering target;
- Base per-transaction cap: **16,777,216 gas**;
- Base block gas limit: **120,000,000 gas**, which does not override the transaction cap;
- official source: <https://docs.base.org/specifications/transactions/throughput-and-limits>.

The earlier VM report comparing A01 to the block limit was wrong. That claim is withdrawn in `review/ACCEPTANCE-REPORT.md`, `PROGRESS.md`, `HANDOFF-OUTSIDE-VM.md` and the gas test.

## 2. Refactor goal

Replace one-transaction founding with **resumable staged construction** while preserving one community contract that holds all funds and the existing protocol semantics.

Required properties:

1. The complete founding configuration is committed before any batch is accepted.
2. Every batch is authenticated against that commitment before writing state.
3. Batches are bounded, resumable and idempotent.
4. Duplicate founders, invalid indices, invalid subgroup assignments and mixed configurations revert.
5. Setup progress cannot be reset or quietly replaced.
6. Activation requires the complete roster, subgroups, leaders, roles, successors, calendar and financial parameters.
7. Live financial/membership/claim actions reject incomplete setup.
8. Final state is identical regardless of batch size or relayer.
9. Calendar windows remain anchored to the committed calendar, not setup completion time.
10. Every setup transaction fits a measured budget below **16,777,216 gas**, with **5,000,000** as the normal engineering target.

Multicall does not solve this: it combines gas into one transaction.

## 3. Suggested interface shape

Names are provisional; preserve existing public financial actions and event meanings.

```solidity
commitBootstrap(bytes32 configDigest, bytes32 calldataDigest, BootstrapMetadata memory meta)
loadBootstrapBatch(uint256 batchIndex, bytes32 batchDigest, bytes calldata batchData)
activateBootstrap()
bootstrapStatus() returns (...)
```

The metadata should bind chain/community identity, timezone rule, initial month, CR, secretary, Advocate, successors, subgroup count, founder count and the complete calendar. A secure design may commit the full configuration bytes and load authenticated chunks, or commit a Merkle root and supply per-batch proofs. Choose one after measuring calldata and storage costs.

## 4. Must-not-change semantics

- One community contract remains the fund custodian.
- No upgradeable proxy, new governance power, custodian or sponsored gas.
- Existing money flows, deadlines, rounding, claim-first settlement, defection, refunds, exits, succession, fracture, termination and recovery remain unchanged.
- D-8 permissionless deterministic calendar extension remains intact.
- D-9 automation remains limited to deterministic maintenance.
- A01 semantics must be explicitly reconciled with staged setup; do not silently redefine initialization.

## 5. Implementation checkpoints

1. **Baseline and sync:** compare the Windows repository with the VM archive; preserve the newer copy; record hashes and diffs.
2. **Module boundaries:** extract clear bootstrap/calendar/ledger/membership/claims/settlement/roles/read interfaces without behavior changes. Existing tests must pass.
3. **Commitment and batches:** implement authenticated bounded loading with progress, idempotency and incomplete-setup guards.
4. **Activation:** validate the complete founding state and emit an activation event containing the same authoritative snapshot as the old `CommunityInitialized` event.
5. **Tooling/UI:** make deployment present one resumable setup process with per-transaction progress and receipts.
6. **Full-population tests:** exercise 70 simultaneously active members, not a fixture where 236 quit before mature operation.
7. **Actual transactions:** deploy and run every setup step as separate signed local transactions; record gas/receipts; then repeat on Base Sepolia when the dedicated test key is available.

## 6. Acceptance tests

Add tests for:

- every batch below the transaction cap with margin;
- wrong digest, wrong index, duplicate founder, duplicate key, invalid subgroup and mixed-config rejection;
- resume after interruption and idempotent resubmission;
- activation before/after completeness;
- all live actions blocked before activation;
- identical final state across batch sizes and relayers;
- calendar immutability and exact timezone rules across staged setup;
- conservation and running-total/full-recomputation equality after every batch and activation;
- 70 active members through premiums, claims/co-claimants, shortfalls, refunds, delayed sync, fracture, succession, termination and recovery;
- one expensive transition cannot hide inside a nominally bounded step;
- runtime/initcode size limits and actual deployment receipts.

## 7. Immediate next action

Run the copy-paste request in `review/CHATGPT-BOUNDED-BOOTSTRAP-REQUEST.md` against the Windows repository. Use its response to establish the external baseline and gather official references, then independently implement and test the bounded-bootstrap prototype.
