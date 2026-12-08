# Gas redesign report — 2026-12-08

**Status:** local gas/correctness evidence is complete for the exercised paths; **the candidate is not fully accepted** because stricter per-operation ceilings remain failed or unproven. Final owner acceptance also remains pending semantic review and a real-wallet journey.  
**Semantic conformance:** `NOT_REVIEWED`.  
**Deployment:** none. No public RPC transaction, real-fund transaction, commit, push, Communities runtime migration, adopted charter/pledge change, or Windows synchronization was performed.

## 1. Identity and build

| Item | Value |
| --- | --- |
| D HEAD | `93fc108e5df1d1a973a13c661fdbdc69906ecb66` |
| C HEAD | `68d09837208a144813f899b953b1b84a852dc7e1` |
| Profile | `gas-redesign-working-tree` |
| Compiler | solc 0.8.24, via IR, optimizer runs 1, Paris, bytecode hash none |
| ABI SHA-256 | `de5cff86abe366526746d27965932b381cae6cb160b927be52739fdb4595ccef` |
| Source-tree SHA-256 | `3be28f7bb6182a8127f85f40c046aa7957ad016b2786dc0d9afcb016d88b94c9` |
| `contracts/TandaPay.sol` SHA-256 | `257d842fd87b3fe576075fbdc44f3d81bf2c3718dd288f7b9542d37123241c48` |
| `web/src/abi.ts` SHA-256 | `2b2f1593f6abc312518ed5dcba8c2ee5ac3a28dfc8cbcfd50a08a3fa030df776` |
| TandaPay runtime / initcode | 23,108 / 24,191 bytes |

Production runtime/initcode sizes:

| Contract/library | Runtime bytes | Initcode bytes | EIP-170 runtime margin |
| --- | ---: | ---: | ---: |
| TandaPay | 23,108 | 24,191 | 1,468 |
| LifecycleLib | 24,359 | 24,394 | 217 |
| MemberLib | 23,879 | 23,914 | 697 |
| ClaimLib | 23,246 | 23,281 | 1,330 |
| SettlementLib | 24,274 | 24,309 | 302 |
| RoleLib | 13,784 | 13,818 | 10,792 |
| ViewLib | 12,631 | 12,665 | 11,945 |
| BootstrapLib | 13,476 | 13,510 | 11,100 |
| TestToken | 2,222 | 2,250 | 22,354 |
| DeployerFactory | 526 | 573 | 24,050 |

`forge build --sizes` passes. The test-only `SemanticHarness` was reduced from 29,811 to 7,792 runtime bytes by calling the real libraries directly instead of inheriting the full TandaPay ABI.

## 2. Commands and results

All commands were run in D unless marked C.

| Command | Result |
| --- | --- |
| `forge build --sizes` | PASS |
| `forge test --gas-report` | PASS; 89/89 tests |
| `forge test --isolate --gas-report` | PASS; 89/89 tests |
| `npm test` | PASS; 109/109 tests in 16 files |
| `npm run typecheck` | PASS; root, web, simulator |
| `npm run build` | PASS; web and simulator |
| `vite-node tools/spec-trace-check.ts --self-test --write` | PASS; regenerated traceability and identity |
| `vite-node tools/spec-trace-check.ts --self-test` | PASS; 111 requirements, 33 cards, 121 functions, 52 errors, 61 community events + 1 external event |
| C: `python3 -m unittest discover -s tests -v` | PASS; 64/64 tests |
| C: `python3 tools/charter.py doctor` | PASS; 101 runtime files |
| C: `python3 tools/check_sidecars.py --self-test` | PASS; 101 unchanged runtime files, 4 protected artifacts, 9 crosswalk rows, Deploy pin `93fc108…` |

Logs are under `/home/sandbox/workspaces/TandaPay Stepfun Architecture/Gas-Redesign-Evidence-2026-12-07/logs/`.

## 3. Gas policy and focused measurements

The governing policy is **8,000,000 gas per CREATE transaction** and **3,000,000 gas for every post-creation transaction**. The owner's follow-up explicitly retains all stricter per-operation requirements and code-size limits; they are acceptance ceilings, not waived optimization targets. Misses are reported as blockers.

The 70-member/14-subgroup Forge workload pays initialization, runs 36 monthly periods with one deliberate nonpayer per month, files a co-claim, whitelists it, advances another period, and catches up Stage 3. These `gasleft()` values are caller-side diagnostics and exclude intrinsic calldata gas; receipt-level evidence is in sections 5–6.

| Operation | Measured gas | Ceiling | Disposition |
| --- | ---: | ---: | --- |
| Initialization premium, maximum | 249,296 caller-side | 250,000 | Diagnostic only; receipt matrix is authoritative |
| Member payment after explicit maintenance | 336,477 caller-side; 374,335 receipt max | 250,000 bare / 1,500,000 combined | **Bare receipt ceiling fails**; combined path passes 1.5M |
| Monthly `advance` transaction, maximum | 1,948,799 caller-side | 3,000,000 | PASS |
| Co-claim filing | 356,183–358,702 caller-side; 343,715 receipt max | 400,000 | PASS receipt |
| Whitelist | 265,649–268,168 caller-side; 275,143 receipt max | 300,000 | PASS receipt |
| Final Stage 3 catch-up transaction, maximum | 2,413,161 caller-side | 800,000 | **FAIL**; containing transaction exceeds ceiling |
| Total measured maintenance gas, long history | 541,344,452 | report total | Diagnostic caller-side total |

Other stricter requirements remain acceptance ceilings: window opening/period advance 250k, premium-window close 600k, allocation/materialization page 1.5M, withdrawal 120k, defection 300k, explicit finalization 100k, claimant payout 150k, injection 250k, and other role/structure actions 300k. The strict `advance(1)` receipt run measured premium-close maximum 682,356 and Stage 3 maximum 2,305,611; allocation pages passed at 1,044,309. Injection (279,505), defection (631,160) and claimant payout (198,322) fail their whole-receipt ceilings.

## 4. Maintenance-drain failure and call-count reduction

The earlier `testFullyActive70CommunityLongHistoryWritesStayBounded` failure was caused by the test allowing staged maintenance jobs to accumulate until a final drain. The test now drains at each scheduled boundary—before payments, at month open, and at day-4/Stage 3—matching the product workflow. The drain assertion was not weakened.

Safe call-count reductions:

- cheap calendar/job phases may share `advance(4)`;
- Stage 3 finalization and held-refund release use 24-member pages;
- Stage 3 subgroup validity is computed in one pass, with invalidation in isolated 6-member pages only when the invalid mask is nonempty;
- up to four defector subgroup-tier allocations share one cure call;
- heavy allocation, invalidation, termination and no-claim-return units remain isolated;
- `advance` reserves 400k gas before another step and stops after a heavy unit or after a calendar transition starts a job.

The Time page now submits `advance(4)`, waits for the receipt, refreshes direct reads/nonce/quote/state, and repeats until `pendingSteps()==0` and `pendingTime()==false`. Maintenance is permissionless and the connected caller pays native gas.

| Workload | Maximum consecutive maintenance calls | Maximum transaction gas | Total maintenance gas | Payer |
| --- | ---: | ---: | ---: | --- |
| 70-member Forge long history | 21 | 2,413,161 | 541,344,452 | test caller; diagnostic |
| 70×17 fracture/recovery receipt scenario | 51 | 2,098,499 | 68,986,323 | Anvil account #0 |

The reported 71–76-call observation is therefore reduced to **21** in the Forge long-history workload and **51** in the worst final receipt scenario.

## 5. Fresh 8M-capped CREATE receipts

Anvil 1.10.1 ran on fresh loopback chain 31337, port 18545, with a 120,000,000 block gas limit and transaction gas-limit enforcement. Every CREATE was submitted with an 8,000,000 gas limit. The payer for every receipt was Anvil account #0, `0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266`. No real funds were used.

| CREATE path | Receipt gas used |
| --- | ---: |
| TestToken | 533,609 |
| DeployerFactory | 166,539 |
| LifecycleLib | 5,325,928 |
| MemberLib | 5,222,680 |
| ClaimLib | 5,085,180 |
| SettlementLib | 5,306,000 |
| RoleLib | 3,036,872 |
| ViewLib | 2,787,110 |
| BootstrapLib | 2,970,796 |
| TandaPay | 5,368,041 |
| **Total single deployment** | **35,802,755** |

Evidence: `logs/anvil-create-8m.json`.

## 6. Capped runtime workload matrix

The final matrix used an 8M cap for every CREATE and a 3M cap for every initialization, bootstrap, ordinary action and maintenance transaction. It covered 12/35/70 members, 3/7/14/17 subgroups, 1/3 claimants, 1/4 defections, unpaid/cure, depleted savings, CR decrease, fracture/recovery and long-idle/timely variants. All 36 scenario runs passed their expected outcomes and ledger audits.

| Layout | CREATE gas | Setup gas | Workload gas | Workload tx | Max tx gas | Max consecutive maintenance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 12×3 | 35,803,031 | 8,940,915 | 109,685,652 | 452 | 1,453,932 | 20 |
| 35×7 | 35,801,075 | 20,777,171 | 296,489,217 | 1,402 | 2,389,068 | 29 |
| 70×14 | 35,803,031 | 38,915,834 | 564,409,147 | 2,666 | 2,527,916 | 48 |
| 70×17 | 35,803,031 | 39,242,529 | 522,560,360 | 2,271 | 2,533,916 | 51 |
| **Matrix total** | **143,210,168** | **107,876,449** | **1,493,144,376** | **6,791** | **2,533,916** | **51** |

Worst transaction: 70×17 claimant scenario, **2,533,916 gas**, below the 3M hard cap. Worst consecutive maintenance: 70×17 fracture/recovery, **51 calls**. All maintenance receipts were paid by Anvil account #0; member actions were paid by their respective member accounts. Evidence: `logs/workload-matrix-8m-3m.json`.

## 7. ACC-07 and financial correctness

`_processCureJob` now implements ACC-07 in explicit phases:

1. every open defector old-subgroup tier in ascending shortfall ID, batched at most four per call;
2. exactly one community-wide pooled allocation for all remaining defector residuals;
3. unpaid-invalid then paid-invalid community-wide gaps.

No shortfall-ID ordering interleaves subgroup and pooled tiers. Pooled member debits emit `SavingsDebited(shortfallId=0, memberId, amount, balanceAfter, tier=3)`; funded amounts are attributed to open defector residuals in ascending shortfall ID. Savings are consumed once and ledger conservation is asserted.

Regression `testAllDefectorSubgroupTiersPrecedeOnePooledRemainder` uses two defectors from different subgroups and scarce savings. It verifies each member's final debit, both residuals, exact escrow funding and ledger conservation.

## 8. Behavioral and interface deltas

- `payPremium(periodId,maxAmount,nonce,appSentAutopay)` is exact-or-revert; available refunds credit automatically and `maxAmount` bounds gross required tokens.
- `advance(maxSteps)` and `syncTime(maxSteps)` expose bounded progress; no-argument `syncTime` is removed. The UI uses `advance(4)`.
- Stage 1 open freezes `eligibleAtOpen` and equal `basePremium`; later roster changes do not reprice the period.
- `withdraw()` is selection-independent for available refunds plus terminal member credit.
- `whitelistClaim` freezes the explicit private reviewed bundle tuple and enforces three unique claimants before nonce consumption.
- `claimPayout(periodId)` is claimant-only, once-only and non-expiring.
- On-chain `amendClaim` and amendment revision writes/events are removed; private encrypted amendment/history controls remain.
- `PaymentRejected` was removed because the retired under/excess-payment paths no longer exist.
- `MaintenanceRequired` is emitted when an advance leaves work pending. `Advanced`, `Stage1WindowOpened`, terminal-credit and paged-return events support direct reconstruction without trusting an indexer.
- Pooled `SavingsDebited` uses `shortfallId=0`, `tier=3`; indexers must not interpret zero as a missing source.

## 9. Private-data boundary

The chain stores commitments and public metadata only. Original filings, amendments, canonical manifests, review packets, narratives, evidence bodies, URLs, keys and passphrases remain encrypted local records. Export/import and authorized handoff are local packet workflows; there is no hosted service. The app verifies downloaded bytes/manifests against the trusted frozen tuple and invalidates stale previews. The contract cannot know which private draft is latest, and hashes cannot reconstruct missing content. This is a local-only prototype, not distributed storage.

## 10. Remaining acceptance blockers

1. Stricter whole-receipt failures: bare premium 374,335 > 250,000; injection 279,505 > 250,000; defection 631,160 > 300,000; claimant payout 198,322 > 150,000.
2. Strict `advance(1)` receipts: premium-close maximum 682,356 > 600,000 and Stage 3 maximum 2,305,611 > 800,000. Allocation pages pass at 1,044,309, but that does not waive the close ceilings.
3. Semantic conformance remains `NOT_REVIEWED`; structural traceability and passing assertions do not establish owner-rule semantic equivalence.
4. No real-wallet browser signing journey, public Sepolia/Base deployment, explorer verification, Windows execution or Base L1 fee/data/operator-dollar estimate was performed.
5. The receipt matrix is whole-transaction evidence. Caller-side `gasleft()` diagnostics are not classified as receipt-level passes.
6. No commit, push, deployment, real-fund transaction, Communities runtime migration or adopted charter/pledge artifact change was performed.

## 11. Native-gas payer

| Context | Payer |
| --- | --- |
| Loopback CREATE receipts | Anvil account #0 (`0xf39f…2266`) |
| Loopback maintenance | Permissionless connected caller; matrix used account #0 |
| Premium with zero external token pull | Member still signs and pays native gas |
| Claim payout | Entitled claimant pays native gas |
| Production UI | Connected wallet signs each `advance(4)` separately; no keeper is implicitly authorized |
