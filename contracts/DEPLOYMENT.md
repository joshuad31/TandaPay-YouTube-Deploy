# Modular TandaPay prototype

This is a source release for development and review. No live deployment is certified. Use the offline checks below. Keep real funds out of this prototype.

## What changed

Members and the UI still interact with one community address. The community contract holds the state. Linked libraries handle tasks such as collecting premiums, calculating refunds and settling a claim. The contract and libraries share [one Solidity source file](TandaPay.sol). The split happens when Solidity compiles and links them.

The deployment uses **18 contracts**. A small factory creates 16 libraries in a fixed order and then creates TandaPay. The planner computes the addresses up front so the libraries can refer to each other. TandaPay's runtime dropped from 23,604 to **16,047 bytes**. That leaves 953 bytes under the project's 17,000-byte target.

The [graph](../tools/deployment-graph-v2.json) records the links and sizes. The factory is created directly. The factory nonce is the order in which it creates the other contracts. The test token, test adapters and bootstrap calls are outside this count.

| Factory nonce | Contract | Runtime bytes | Creation bytes including arguments |
|---:|---|---:|---:|
| — | `DeployerFactory` | 526 | 573 |
| 1 | `TandaPayCalendarLib` | 7,921 | 7,955 |
| 2 | `TandaPayLedgerLib` | 7,636 | 7,670 |
| 3 | `TandaPayMaintenanceLib` | 11,712 | 11,746 |
| 4 | `TandaPayPremiumLib` | 5,075 | 5,109 |
| 5 | `TandaPayRosterLib` | 14,436 | 14,470 |
| 6 | `TandaPayRefundLib` | 6,586 | 6,620 |
| 7 | `TandaPayClaimLib` | 11,881 | 11,915 |
| 8 | `TandaPayCoverageLib` | 6,803 | 6,837 |
| 9 | `TandaPayShortfallLib` | 7,325 | 7,359 |
| 10 | `TandaPayCureLib` | 13,262 | 13,296 |
| 11 | `TandaPayStage3Lib` | 10,179 | 10,213 |
| 12 | `TandaPayTerminalLib` | 5,757 | 5,791 |
| 13 | `TandaPayReadCodecLib` | 11,195 | 11,227 |
| 14 | `TandaPayRoleLib` | 15,826 | 15,860 |
| 15 | `TandaPayViewLib` | 13,290 | 13,324 |
| 16 | `TandaPayBootstrapLib` | 13,458 | 13,492 |
| 17 | `TandaPay` | 16,047 | 17,354 |

Sizes use Solidity 0.8.24, the repository's `foundry.toml` and the example constructor arguments. The 49,152-byte creation limit includes the arguments. Code size alone cannot establish transaction gas usage.

## Reproduce the checks offline

Use Node 22.14.0 and Forge 1.10.1. Install dependencies first with `npm ci --ignore-scripts` and ensure Solidity 0.8.24 is available. From the repository root in a POSIX shell, run the following commands.

```sh
forge build --offline
node --experimental-strip-types --test test/deployment/records.mjs
PLAN_ONLY=1 OUTPUT=out/deployment-plan.json node tools/gas-create-receipts.mjs
```

Keep `PLAN_ONLY=1` set on the last command. Expect `OFFLINE_PLAN_ONLY` and zero receipts. The [record tests](../test/deployment/records.mjs) use simulated responses. They cover interrupted creation, partial setup, recovery after a lost transaction response, duplicate mint prevention and rejection of unsupported legacy records. Their [fixtures](../test/deployment/workflows.json) supply test inputs only.

## Community setup

The default test community has **44 members** in groups of 4, 4, 4, 4, 5, 5, 5, 6 and 7. The base premium is 40 DAI per member, for 1,760 DAI of coverage. Savings are separate. The 70-member, 17-subgroup case tests the lifetime limit.

After creation, `beginBootstrap` commits to the founding configuration, `applyBootstrapPages` loads ordered batches, and `activateBootstrap` completes setup. The tool records progress so it can reconcile prior transactions before resuming. For a newly created test token, the expected setup history has 28 records for 44 members and 31 at the 70-member limit. Test-token distributions are counted separately.

## Before deployment

1. Compare the final build against the accepted baseline in both Forge modes and replay the saved cases. The public checkout retains its existing tests and locks. The separate review suite has additional cases.
2. On fresh local chains, verify complete setup, receipts and activation for both sizes under the 4,000,000 gas limit per transaction and per block. Verify ongoing operations separately.
3. Resolve the [known financial and lifecycle failures](../docs/KNOWN-ISSUES.md), including queued refunds and prepaid premiums after departure. Preserve the claim and termination rules during that work.
4. Verify the testnet deployment and wallet flows before considering real use. Earlier setup receipts apply only to the builds that produced them.
