# Unresolved pre-existing edge observed during DAI verification

## Combined defection, savings cure, then claimant collection

A scaled public-protocol fixture was exercised in this order:

1. Fund a 600 DAI claim-period escrow with 12 members.
2. Defect one member during Stage 3, returning that member's own base/savings/refund funds in the same transaction.
3. Let Stage 3 cure the resulting claim shortfall from remaining members' savings.
4. Attempt claimant-only collection.

The defector payout and ledger audit succeeded. Claimant collection then reverted with panic `0x11` in `TandaPaySettlementLib.claimPayout`.

Trace evidence: `logs/defection-debug.log`.

The observed cause is that live claimant entitlement is the full 600 DAI award, while `totalClaimLiabilities` contains only the 550 DAI finalized non-defector reserves. The 50 DAI cured from savings is present in the period balance but is not added to `totalClaimLiabilities`; `claimPayout` subtracts the full 600 DAI award and underflows.

This behavior is not introduced by the DAI scale: the same accounting shape exists for raw six-decimal units. It is outside the approved DAI compatibility assignment, which prohibits broadening into unrelated protocol repairs. No assertion was weakened and no alternative accounting rule was invented.

DAI verification therefore covers:

- the exact 270 DAI defector payout with refund credit; and
- claimant-only collection in a separate fully funded, no-defection scaled workflow.

Independent review should decide whether to authorize a separate minimal claim-liability correction.

## Current correction cross-reference (2026-12-09)

The separately authorized claim-cure accounting assignment reproduced this failure chain with the owner's 44-member / 40 DAI fixture, preserved the baseline panic `0x11`, and corrected the funded unpaid award reservation before surplus return. The retained public-protocol regression now passes full live claimant collection with 1,760 DAI reserved before payout and zero claim-cure refunds.

See `../claim-cure-accounting/COMPLETION.md`, `logs/baseline-44-combined.log`, and `test/contract/ClaimCureAccounting.t.sol`. This cross-reference does not rewrite the historical DAI-scale evidence above.
