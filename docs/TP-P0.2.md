> **Historical document.** Preserved for provenance; not the current specification or implementation evidence. See `docs/spec/README.md`.

# TP-P0.2 — Executable Pilot Profile

**Status:** proposed reference profile for testing; not a production authorization  
**Parent family:** later nonvoting TandaPay with individual refusal  
**Cycle:** 36 days

## Included

- Versioned charter and pledge records.
- Trusted pseudonymous membership.
- Subgroups of 4–7 members.
- Evidence-packet ID and version bound to each claim.
- Secretary whitelist under the charter.
- Individual signed finalize/refuse actions.
- Fixed award equal to the period coverage requirement.
- Equal base premiums.
- Subgroup overpayment escrow.
- Individual savings initialized to 1.2 base premiums.
- Fracture at 12% signed refusals.
- Recovery after 90 consecutive days without exit.
- Explicit full-funded or unpaid outcome.
- Event-sourced public attestation.

## Excluded

- Majority voting on claims.
- Pooled investment float.
- Partial claim payout.
- Emergency conversion.
- Secretary top-up in the core ledger.
- Binding AI adjudication.
- Federation enforcement.
- Real-money custody.

## Accounting

Let `N` be active members, `C` the fixed coverage requirement, `P = C / N`, `k` subgroup size, and `O = P / (k - 1)`.

Opening member accounts:

- premium escrow: `P`;
- overpayment escrow: `O`;
- savings: `1.2P`.

All amounts are integer minor units. Pilot activation requires exact divisibility.

## Claim outcome

For each subgroup with `d` refusers:

1. Refusers receive refund obligations for `P + O`.
2. Missing premium obligation is `d * P`.
3. Remaining members’ overpayment escrow covers that missing amount, up to available funds.
4. Unused overpayment becomes refundable at period close.

Finalizer premiums plus applied overpayment form available claim funds. Any shortfall is covered by one equal savings debit from remaining members, limited by the smallest savings balance. The debit uses floor division; any remainder is not redistributed in this pilot and may leave the claim `UNPAID`. If a shortfall remains, no partial payout occurs and the community enters `TERMINATED_SHORTFALL`.

## Trust and ingestion boundary

This reference kernel treats whitelist and member-action events as trusted ingestion records. It validates state-machine guards and accounting semantics, but it does not verify signatures, operate a secretary key, or authenticate an external event envelope. Those are explicit integration layers, not hidden assumptions.

## Time and refunds

- Period length: 36 days.
- No-fracture refunds: available at period close.
- Fracture refunds: queued for 90 days.
- Recovery: 90 consecutive days without member exit.

## Attestation boundary

The public attestation records charter version, packet version, signed actions, funding result, refunds, and community outcome. It does not assert factual truth. Evidential weight depends on conscientious membership, detectability, action capacity, and financial consequences.
