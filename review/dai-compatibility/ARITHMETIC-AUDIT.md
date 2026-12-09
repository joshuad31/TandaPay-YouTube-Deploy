# DAI amount multiplication, overflow and JavaScript precision audit

Scope: the December 8 DAI/18-decimal compatibility change. Protocol formulas and economic limits are unchanged. Solidity 0.8.24 checked arithmetic remains the overflow boundary; no formula was weakened and no supported history was truncated.

## Contract audit

| Site | Operands and units | Bound / failure behavior | Coverage |
|---|---|---|---|
| `TandaPayLifecycleLib._recomputePremiumImpl` | `originalPremium * 6`, `originalPremium * 11`; raw token units | `originalPremium = ceil(CR / membershipAtCRSet)`. The `*11` path is the tighter bound: safe while `originalPremium <= floor(uint256.max/11)`; otherwise Solidity panic `0x11` reverts the whole call. Protocol membership is 12–70, but the harness uses one member to isolate the exact arithmetic boundary. | `testPremiumMultiplicationBoundaryIsChecked` tests the largest safe original premium and the first overflowing value. |
| Termination protected-award allocation | `protected * cap`; raw token units | Both values are ledger-backed token amounts. Checked multiplication reverts if `protected > floor(uint256.max/cap)`; no liability is discarded or reused. Existing terminal conservation/residue tests remain active. | Existing termination/semantic suites; DAI-scaled workflow and ledger audit. |
| Terminal weighted reserve | `finalizedWeight * cap`; raw token units | `finalizedWeight` is summed finalized reserve and `cap` is the claim award cap. Checked multiplication reverts on overflow rather than changing weights or rounding. | Existing terminal/semantic suites. |
| Terminal water-fill | `remaining * weights[i]`; raw token units | `remaining <= totalAwards`; weights are derived from finalized reserve. Checked multiplication reverts on overflow. | Existing terminal/semantic suites. |
| Terminal claimant split | `entitlement * c.awards[j]`; raw token units | `entitlement <= cap` for the claim. Checked multiplication reverts on overflow; deterministic residue logic is unchanged. | Existing claimant/terminal suites and DAI-scaled claimant collection. |
| Fracture threshold | `defectorCount * BPS`, `coveredN * FRACTURE_BPS`; counters, not token amounts | Counts are bounded by the unchanged 70-member limit, so products are at most 700,000 and 840,000. | Existing fracture/recovery suites. |
| Calendar/date arithmetic | year/month/day/count multiplications | IDs, dates and counters are not rescaled. Existing calendar suites remain authoritative. | Existing calendar/DST/leap suites. |

The DAI change does not multiply an existing balance by `10^12`. New configurations and fixtures express raw 18-decimal values directly. Old six-decimal source and receipts remain historical evidence.

## JavaScript / TypeScript audit

- `web/src/lib/format.ts` uses `bigint` with `ONE_DAI = 10n ** 18n`; display division/remainder never converts a monetary value to `Number`.
- `web/src/lib/plans.ts` parses decimal strings directly into `bigint`, rejects more than 18 fractional digits, negative/invalid input and values above `uint256.max`, and returns exact decimal strings for calldata.
- `web/src/adapters/viem.ts` encodes every `uint*` argument through `BigInt`; approvals and `payPremium.maxAmount` use the same exact raw string/bigint.
- Monetary table sorting now compares `bigint` values directly. The prior `Number(BigInt(amount))` sort-only conversions were removed.
- `percent` and the dashboard savings percentage use bounded bigint basis-point math; only the small display percentage is converted to `Number`.
- Deployment and receipt tooling use `bigint` for token amounts. `Number` is used only for chain IDs, gas, block numbers, timestamps, counters and other bounded non-monetary values.
- Simulator residues converted to `Number` are remainders below the member/claimant count (bounded by existing caps); the monetary base and totals remain `bigint`.
- No `parseFloat` or monetary `Number(...)` conversion reaches calldata.

## Boundary tests

- `1 DAI -> 1000000000000000000`
- `0.1 DAI -> 100000000000000000`
- `0.000000000000000001 DAI -> 1`
- Leading/trailing zeros and an empty fractional part round-trip exactly.
- Excess precision, negative, signed, malformed and empty inputs reject.
- Values above `Number.MAX_SAFE_INTEGER` and the maximum `uint256` round-trip without floating-point loss.
- DAI-scaled non-divisible CR fixture leaves exactly one raw unit of ceiling-premium excess (`12 * ceil(CR/12) = CR + 1`); equal shares return that excess exactly once under the unchanged formula. Existing abstract semantic tests separately cover refund/award division residues.
- A DAI-scaled storage-harness test calls the real settlement library with unequal savings (`10 DAI`, `10 DAI + 1 raw`, `10 DAI + 7 raw`) and a non-divisible `5 DAI + 3 raw` cure, asserting the exact floor/residue debits and ledger audit.
- The public-protocol defector fixture returns exactly `270 * 10^18` raw units (270 DAI), then the entitled claimant collects the separate claimant-only award.
