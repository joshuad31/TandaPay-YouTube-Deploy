# Deterministic calendar oracle (A01/A30)

`TandaPay` establishes an immutable future timezone rule during the A01 bounded-bootstrap commitment from the configured IANA zone. The deployer supplies both the rule and exact local-midnight `MonthConfig` records inside the committed configuration; commitment recomputes every supplied timestamp on-chain and rejects any mismatch. Ordered calendar pages are then relayed against their precommitted hashes, and activation preserves every boundary exactly. The rule supports fixed-offset zones and stable two-transition positive-DST rules; unsupported political/non-recurring changes are rejected by tooling rather than guessed.

Existing months are immutable. Any caller may append future months in either of two ways:

- `appendNextCalendarMonths(count)` lets the contract derive all timestamps. This is the recommended keeper/UI path.
- `appendCalendarMonths(MonthConfig[])` accepts precomputed records only when every field exactly equals the contract-derived month. Caller-chosen or merely duration-valid timestamps revert.

Additions must be contiguous. Initialization provisions at least 24 months. At least two months must remain before the next period advance. Anyone can call `syncTime()` or `syncTime(maxSteps)` to materialize due transitions at their original effective timestamps. No signature, secretary action, deployer key or privileged keeper is required for period transitions, deadlines, refund maturity, CR effect, recovery or handover timeout.

Automatic maintenance is optional. `tools/maintain.ts` and `deploy/tandapay-keeper.service` use only `appendNextCalendarMonths` and `syncTime`; every member retains the same manual fallback in the Time page. Automation cannot affect claims, governance, recipients, funds or deadlines.

Provisional E-4 newcomer savings-only amount is `ceil(1.1 * originalPremium)`, as
specified by IC-01. All premium-setting divisions round up; refund and award
divisions round down with residue to lowest IDs.
