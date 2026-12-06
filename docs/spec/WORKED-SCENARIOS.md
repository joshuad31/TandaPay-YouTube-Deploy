# Worked scenarios

These are test scenarios, not deployments.

1. **70 founders, 14×5 subgroups:** bounded bootstrap commit → 37 pages in 10 transactions → activation; 71 founders revert at commitment.
2. **36-month fully-active community:** all 70 pay across history; one missed member per month creates shortfalls; overpayments create refunds; co-claim and Stage 3 settle.
3. **Prior-period incident:** March 20 incident filed April 2 uses April coverage/funding; admission must predate the incident.
4. **Post-day-15 / next-period whitelist:** an April 16 filing targets May; an April 10 filing that misses the April day-15 freeze rolls once to May. Claim ID, original filing and v1→v2→v3 history remain intact; May coverage/funding apply; missing May Stage 2A prevents a June rollover.
5. **Versioned amendment:** v1→v2→v3 before whitelist; all retained; secretary freezes v3; stale v2 and post-whitelist v4 fail.
6. **Fracture/recovery:** 9 of 70 defect across nine subgroups; three stable periods recover automatically.
7. **Termination with open claim:** only two valid subgroups pay; structural termination preserves the whitelisted claim record.
8. **Randomized ledger sequence:** handler performs randomized valid/invalid actions; invariant checks `B=U+S+Q+L+X` after each sequence.

Exact assertions and gas are in `test/contract/` and `review/full-forge-gas-report-70.txt`.
