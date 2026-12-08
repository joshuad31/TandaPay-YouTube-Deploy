# Findings register

A finding records a disagreement between intended rule, observed behavior or evidence. Disposition is not conformance. Baseline observations refer to `93fc108`; claim-fix working-tree changes are identified separately.

| ID | Finding | Baseline observation | Disposition / current state |
| --- | --- | --- | --- |
| FIND-01 | Lifetime counters, not active capacity | `memberCount` and `subgroupCount` never decrement; departures do not free 70/17 slots | Attributed owner ruling: known v1.0 limitation, document only. Add characterization test; do not silently change counters. |
| FIND-02 | Filing time used as incident time | `Claims.tsx` sent `Date.now()` as `incidentAt`; no incident input | Implemented and tested in claim-fix working tree: required incident date/time, separate filing time, admission and 36-day app checks. Not deployed. |
| FIND-03 | Incident month conflated with funding period | Contract required `incidentPeriodId == currentPeriodId`; coverage, uniqueness and settlement all used it | Implemented and tested in claim-fix working tree: retain incident period, add target funding period, current-period coverage for Stage 2A filings, prior incidents allowed, post-day-15 filings target the next period, missed-window filings roll once with ID/history/uniqueness preserved, and whitelist rechecks target-period coverage. No contractual 36-day block. Not deployed. |
| FIND-04 | No versioned pre-whitelist amendment path | No revision ABI; whitelist re-emitted original evidence fields | Superseded by direct owner correction. Implemented and tested in claim-fix working tree: append-only revisions, exact-version whitelist freeze, post-whitelist rejection and versioned UI archive. Not deployed. |
| FIND-05 | Public `closeStage3(uint256)` omitted from earlier inventory | Function exists | Document only; include in ABI trace. |
| FIND-06 | Spec body omitted 70/17 maximum | `LOG:D-14` and source enforce it | Amend spec. |
| FIND-07 | Spec described atomic A01 | Source uses commit → pages → activation; `initialize` reverts `UseBoundedBootstrap` | Amend spec. |
| FIND-08 | Calendar extension authority unclear | `DEPLOY:D-8` permits any member; exact deterministic appends | Amend spec. |
| FIND-09 | Bounded catch-up needs citation | `syncTime(uint256)` exists and has regression coverage | Amend spec with measured citation. |
| FIND-10 | Autopay event naming/signature drift | `appSentAutopay` is caller-supplied and unverified | Document only; do not reopen no-executor rule. |
| FIND-11 | Filing ABI uses one struct | Spec listed flat arguments | Document selector/encoding difference. |
| FIND-12 | Spec header and REPLY link stale | Header denied implementation; link escaped repo | Fix in stage 2. |
| FIND-13 | Gas above 5M target | Mature premium 13.4M; Stage 3 5.25M; both below 16,777,216 cap | Document measured exceptions; no cap violation. |
| FIND-14 | Audit F1 late cure deadline | Regression exists | Re-run and record. |
| FIND-15 | Audit F2 wrong premium period | Regression exists | Re-run and record. |
| FIND-16 | Audit F3 display vs token units | Existing web tests | Re-run and record. |
| FIND-17 | Audit F4 filing helper truncation | Existing helper hashes canonical payload | Re-run and record. |

## Claim-fix acceptance status

- Same-month and prior-month incidents funded by the current period.
- Exactly 36 days and just over: app warning, no contract block.
- Pre-admission and co-claimant admission checks.
- Version 1 → 2 → 3 retained; exact version 3 frozen; stale and unauthorized amendments rejected.
- Amendment-versus-whitelist ordering and post-whitelist immutability.
- No change to claimants, coverage, reservations, awards, fracture denominator or accounting.
