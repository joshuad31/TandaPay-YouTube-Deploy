# Known issues and remaining acceptance work

Current checkpoint: **70 members / 17 subgroups with authenticated bounded bootstrap**. The earlier 256-member monolithic initialization is historical; its gas defect is not the current setup path.

## Lifetime capacity limitation (FIND-01)

`memberCount` and `subgroupCount` count records ever created and are not decremented when members leave. Version 1.0 therefore permits **70 member records and 17 subgroup records over the community lifetime**, not 70 simultaneously active members. Departures do not free a slot. This is a documented v1.0 limitation, not a hidden active-member guarantee. The Communities legacy runtime is a separate 256-member historical profile and must not be described as enforcing this Deploy-70 lifetime limit.

## Claim lifecycle working-tree change (FIND-02/03/04)

The reviewed baseline predates the authorized claim fix. The working tree separates incident time/period from the present funding period, records completed admission time, adds append-only pre-whitelist evidence versions and freezes the exact reviewed version at whitelist. It is not deployed; new source/ABI/test/deployment identity is required. The 36-day limit remains a charter/app warning, not a contract rejection.

## Local evidence and gas budgets

The current [gas report](../review/GAS-REPORT-70.md) and [acceptance report](../review/ACCEPTANCE-REPORT.md) describe the latest VM source. All 22 recorded setup transactions were independently checked against the running local Anvil node during Windows synchronization. Their submitted limits fit the Base cap; the largest was 7,216,561 gas. Setup commitment/page/activation gas used was 2,036,842 / 3,286,346 maximum / 791,098.

Two operating writes exceed the five-million engineering target in test-call measurements: mature premium processing at **13,414,093** and Stage 3 catch-up at **5,253,110**. These have documented test budgets of 14M and 6M. Test-call gas excludes transaction intrinsic charging; public-network receipts are still needed. Longer histories and other legally reachable worst cases remain useful areas for gas analysis. Claim-library creation also used 5,224,660 gas in the actual local setup receipts.

## Remaining 70-member scenario coverage

The latest implementation adds fully-active long-history, claim/co-claimant, succession, fracture/recovery, termination and randomized ledger tests. Every held/queued/released refund state and a formal 70-member on-time-versus-late sync differential were not separately isolated. Preserve the smaller-community regressions while expanding those full-population cases.

## Public testnet and wallet acceptance

Base Sepolia deployment remains blocked by the missing dedicated TandaPay test key/address. Confirm its funded balance on chain 84532; do not reuse another project's key. Source review/unit tests do not require that credential.

Explorer source verification, real Rabby/MetaMask transactions and the full end-to-end journey remain unperformed. Older injected-provider UI screenshots describe a previous local checkpoint and do not validate the new bootstrap UI through those actual wallet extensions.

## Docker and HTTPS

No container runtime is available in the verification environment. Source builds and Node smoke checks do not establish Docker/Caddy/Compose, certificate or live HTTPS acceptance. CI retains container build/configuration checks; an actual CI result is needed before claiming those pass. Hosting/domain/DNS and certificate contact remain later-stage inputs.

## Configuration and calendar scope

The checked-in runtime configuration remains deliberately unconfigured. Install the generated public deployment configuration before serving a real community. It must contain no signing/provider secrets.

The immutable timezone rule supports fixed-offset and stable recurring positive-DST patterns inferred from 2026/2027. It is not a complete on-chain IANA database and cannot predict political timezone changes. Resume must use the persisted exact bootstrapConfig, not generate a new calendar.

## Production boundary

Production chain/token, real community parameters, service funding/key handling, alert destinations and mainnet approval remain deferred. Earlier reports/plans and the old migration manifest are retained as historical evidence; see the [current Windows sync report](../review/WINDOWS-SYNC-70-2026-12-04.md) for this copy's provenance and checks.
