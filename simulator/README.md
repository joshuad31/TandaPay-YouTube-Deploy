# TP-P0.3 deterministic simulator

Pure TypeScript model of the TandaPay Governing Principles and Claude corrections C-01–C-23. It is a decision-support and regression simulator, **not** an EVM contract, wallet, indexer, or production deployment.

## Run

From the repository root:

```sh
npm run simulator       # browser UI (Vite)
npm run simulator:build # static build in simulator/dist
npm run test:p03        # deterministic regression suite
```

CLI (uses the already-installed Vite/Vite Node toolchain; no new dependency):

```sh
npm exec vite-node simulator/src/cli.ts -- preset T08
npm exec vite-node simulator/src/cli.ts -- preset T08 -- out /tmp/t08.json
npm exec vite-node simulator/src/cli.ts -- sweep --members 22 --cr 2200 --sizes 6,5,5,6
npm exec vite-node simulator/src/cli.ts -- preview --members 22 --cr 2200
npm exec vite-node simulator/src/cli.ts -- scenario /tmp/scenario.json
```

`preset` emits the complete result: members, subgroups, periods, refunds, shortfalls, ordered events, double-entry-style ledger entries, conservation checkpoints, and totals. `sweep --full` includes every row's complete result. JSON amounts are decimal strings; no `bigint` is lost in serialization.

## Implemented rules

- Integer `bigint` money only. Required premiums and savings top-ups round up; refunds/awards round down with lowest-ID residue.
- Configurable member count `>=12`, CR, exact or automatically balanced subgroup topology (4–7 members, at least three groups), IANA time zone, initial savings, and ordered periods.
- Covered snapshots, paid-invalid held premiums, unpaid-invalid grace/quit, defections, nonpayment, graceful exits/quits/removals, and existing-member reassignment.
- A13 pushes all defector-owned funds immediately and allocates no savings. All allocation happens at A14/A15.
- A14 checks the next escrow only. A15 checks both, claim first. All old-subgroup tiers finish before one community-wide remainder.
- Capped water-fill over positive savings in ascending member ID: `floor(R/n)+1` to the lowest `R mod n` IDs, drained balances removed, repeat. Secretary residual is explicit.
- Pay-then-defect invalidity is settled at Stage 3. Paid-invalid members never fund the next escrow; held premiums release after the contentious close without the N−3 queue (provisional E-2).
- Silence finalizes every covered nondefector. Multiple claims share one period CR across unique claimants.
- Fracture uses `defectors / covered snapshot >= 12%`; queued refunds mature at source month N−3; three stable periods recover and flush the queue.
- Exit money waits for final debits. Emergency windows are 24 hours for premium and 72 hours for claims. E-1 waits for an open claim halt before premium-side termination settlement.
- Exactly two termination triggers: expired uncured emergency, or fewer than three valid subgroups. Terminal claim entitlement is capped at finalized/reserved funds.
- Stranded `X` is separate and never usable. Every checkpoint verifies `B=U+S+Q+L+X` and `F=O+B`.

Provisional readings implemented: E-1, E-2, E-3 and E-4, as approved in the owner build-input sheet.

## First-job conscientious-defection sweep

The default UI fixture is 22 members, CR 2,200, topology `6,5,5,6`, savings at target, one funded claim escrow plus one funded next escrow, and no secretary injection. Defectors are selected canonically across larger subgroups first. The sweep resolves emergency deadlines, so “terminated” means the modeled community actually reached a terminal state.

| Fixture | First fracture | First termination | Actual share at first termination | 18–27% result |
|---|---:|---:|---:|---|
| 22 members, CR 2,200, `6,5,5,6` | 12% requested | 39% requested | 40.91% (9/22) | no collapse |
| 22 members, CR 2,200, T08 topology `6,4,4,4,4` | 12% requested | 30% requested | 31.82% (7/22) | no collapse |

**Finding:** this implementation does not reproduce the owner's expected 18–27% collapse range for these fixtures. Fracture begins at the 12% rule, but full savings cure both premium gaps for several further defections; termination arrives later when savings are exhausted (or structure fails in other topologies). This is a reported model result, not a tuned outcome. Change size, CR, topology, savings, or defector placement in `sweepConscientiousDefection` / `Scenario` to investigate sensitivity. The UI shows requested and actual percentages separately because member counts quantize the grid.

## Historical presets

`T03` silence/finalization; `T05` pay-then-defect; `T06` four-subgroup below-four fork; `T08` 22-member collision (D1–D3 each receive 320); `T10` savings exhaustion/termination; `T11` multiple claims; `T12` long fracture/N−3/recovery; `T13` graceful exit.

Presets are deterministic fixtures, not claims that every companion trace interaction is implemented.

## Scenario shape

```json
{
  "name": "custom",
  "config": { "memberCount": 16, "cr": "1600", "subgroupSizes": [5, 5, 6] },
  "initialMonth": "2027-03",
  "periods": [{
    "sourceMonth": "2027-03",
    "claims": [{ "claimId": "C1", "claimantIds": [1] }],
    "defects": [4],
    "nonpayments": [16],
    "exits": [{ "memberId": 15, "kind": "GRACEFUL" }],
    "injections": { "after": "A15", "claim": "25", "next": "50" }
  }]
}
```

The engine starts with a funded current period and full savings by default. Set `initialFunded: false` and `firstCoveredPeriod: true` for a savings-only founding start. `initialNextFunded` plus `skipNextPayments` supports seeded two-escrow contention fixtures. `quoteMemberCount` exists only for historical quote-roster fixtures such as T06.

## Deliberate scope boundaries

The simulator models the money/structure state machine needed for P0.3 validation. It does not implement token transfers, signatures, nonces, roles/handover actions, CR-change scheduling, invitations, evidence storage, or the full production web app. Calendar conversion supports IANA zones through `Intl`; emergency durations are elapsed seconds. No floating-point arithmetic is used for money.
