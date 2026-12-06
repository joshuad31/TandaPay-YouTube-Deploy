# Troubleshooting

Start from the symptom, then inspect the cited rule, finding and direct RPC reads. Do not infer “user error” from a requirement status.

| Symptom | Possible causes / rule | First checks | Intended? |
| --- | --- | --- | --- |
| `CommunityFull` with fewer than 70 active people | FIND-01 lifetime record cap | `memberCount()`, active roster | Known v1.0 limitation |
| Cannot create subgroup | FIND-01 lifetime 17-record cap | `subgroupCount()` | Known v1.0 limitation |
| Setup fails with bootstrap error | FIND-07 wrong digest/order or regenerated resume config | `bootstrapStatus()`, persisted `bootstrapConfig` | Intended guard |
| Claim shows wrong incident date | FIND-02 baseline UI used filing time | Claim record, filing payload | Baseline bug; working-tree fix |
| Prior-month incident rejected | FIND-03 baseline same-month guard | `currentPeriodId()`, incident/funding periods | Baseline discrepancy; working-tree fix |
| `NotAdmittedAtIncident` | Declared incident predates completed admission | `admittedAt(memberId)` for all claimants | Intended requirement |
| 36-day warning | Charter/app norm exceeded | Incident and whitelist timestamps | Warning, not contract rejection |
| `StaleClaimVersion` | Amendment or reviewed version changed | `claimMetadata`, revision count | Intended race protection |
| Amendment after whitelist fails | Frozen content | Claim status, frozen version | Intended |
| Evidence hash mismatch | File changed or wrong version served | Recompute hash; compare revision manifest | Must fail; do not substitute |
| Premium lands unexpectedly | Stage 1 window / prior F2 | `currentPeriodId`, `nextPeriodId`, `premiumQuote` | Check FIND-15 |
| Premium increased | Lower validN or savings top-up | `periodInfo`, `premiumQuote`, savings | ACC-02/03 |
| Refund not withdrawable | HELD/QUEUED or not mature | `refundInfo` status/eligibleAt | TIME-04 |
| Claim not paid | Not fully funded or payout not materialized | `overlay`, `claimHaltDeadline`, `claimPayout` | CLM-05 |
| Transition did not run | Lazy time | `lastSyncedAt`, `pendingTime`, `syncTime(maxSteps)` | TIME-06 |
| `syncTime` out of gas | Long idle history | Repeat bounded steps | FIND-09/13 |
| Termination without defections | Fewer than 3 valid subgroups or uncured freeze | `terminationReason` | GP-21 |
| Savings fell after defection | Scheduled close-time allocation | `shortfallInfo`, Stage 3 events | GP-08/ACC-07 |
| Secretary changed | Automatic succession | `secretary`, successors | GP-20 |
| Direct tokens not credited | Stranded `X` | `strandedX` | GP-11 |

## Error reference

See [ERRORS.md](ERRORS.md) for every compiled custom error plus wallet/RPC/token failure classes.

## Diagnostic reads

`baseState`, `overlay`, `currentPeriodId`, `nextPeriodId`, `lastMonthPeriodId`, `periodInfo`, `memberInfo`, `admittedAt`, `claimInfo`, `claimMetadata`, `claimRevisionCount`, `claimRevision`, `shortfallInfo`, `refundInfo`, `premiumQuote`, `auditLedger`, `terminationReason`, `bootstrapStatus`.
