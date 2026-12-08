# Corrections to the TandaPay Specification Package

**For:** StepFun · **From:** Joshua (owner), compiled with Claude · **Date:** December 3, 2026
**Applies to:** `TANDAPAY-COMPLETE-SPECIFICATION.md` (Dec 3 version) and its companion documents:
- worked traces;
- transaction matrix;
- UI transaction flows;
- decisions and coverage;
- `PROGRESS.md`.

**Authority:** `TandaPay-Governing-Principles.md`, cited here as GP-xx.

## How to apply

1. In §0, make the Governing Principles the top authority. The owner record `[OD]` comes next. `[PTD]` (HANDOFF.md) applies only where it agrees with the principles.
2. Apply C-01 to C-23 to the complete specification. Then recompute the traces (C-24) and bring the companion documents into line (C-25).
3. Add one check to the completion audit: every rule traces to a GP or an owner decision, and none contradicts a GP.
4. Mark as provisional anything implemented from a **Derived** fix or an open edge case (E-1 to E-4 in the principles document).

**Source labels used below:**
- **Owner:** the owner stated it.
- **Derived:** follows from the cited principle, but the owner has not stated it in these words.
- **Successor doc:** from the owner's older successor document. The owner did not contradict it when it was reviewed.

Entries follow the order of the specification. Each entry lists every section it affects.

---

**C-01 · §0, §11 (D-01, D-02, D-03), §15, A01 · The owner decisions StepFun was waiting for are made**
- **Now:**
  - D-01, D-02 and D-03 are open.
  - A01 requires the configuration flags `fractureDenominatorRule`, `charterMinimumMembers` and `claimFundingRule`.
  - Production is blocked.
  - `[PTD]` is treated as owner authority.
- **Principle:** GP-03, GP-12 and the parameters table (Owner).
- **Fix:**
  - **D-01:** the denominator is the number of members covered for the claim's incident period, as fixed at that period's premium-window close. It includes members who later defect. The comparator stays at 12% or more.
  - **D-02:** settled. One period's CR is split equally among the unique claimants (`SPLIT_PERIOD_CR`).
  - **D-03:** at least three valid subgroups (so at least 12 members), both at start and continuously (C-22).
  - Remove the three configuration flags, `CONFIG_REQUIRED` for them, `CLAIM_FUNDING_UNCONFIRMED`, the "not owner-final" and "blocked" status lines, and the eight-founder example.
  - In §0, `[PTD]` loses authority wherever it conflicts with the principles. It is the source of the 24-hour pay-then-defect deadline, which the owner rejects (C-08).

**C-02 · §1.1 SEC-02, SEC-07 · §6 X02 · §10.1 AP01 · A06, A07, A30 · IC-06 · Autopay runs on a stored mandate**
- **Now:** A07 stores a pre-signed mandate that anyone can execute, including through A30, while the member's app is offline.
- **Principle:** GP-15 (Owner: autopay transactions are not pre-signed).
- **Fix:**
  - Remove A07 as a contract action.
  - Remove the third-party executor path from SEC-02, X02, A06 (`autopaySignature`) and A30.
  - Autopay becomes an app setting: the app on the member's own device signs and sends A06 during the premium window. A failed autopay is nonpayment, as MEM-02 already says.
  - Drop the "standing A07 cap" language. Allowance handling becomes an ordinary implementation detail.

**C-03 · §1.1 SEC-05, SEC-08 · §1.4 CLM-04, CLM-06, CLM-07 · A08, A09, A11 part 6, A12, A15 part 6 · §5 · §7 (I-15 and prose) · IC-04 · O-15, O-24 · Abstention and revocable auto-finalize**
- **Now:**
  - Auto-finalization requires a valid, unrevoked A08.
  - A09 revokes it.
  - A member without an authorization becomes ABSTAINED.
  - Termination reserves "potential abstainer weights".
- **Principle:** GP-01 (Owner: inaction keeps the pledge; revocation is dropped).
- **Fix:**
  - Remove A09, the ABSTAINED outcome, authorization epochs and the A11 authorization snapshot.
  - At Stage 3 close, every member covered for the incident period who has not defected is finalized, with no precondition.
  - A08 either becomes the pledge each member signs on admission, irrevocable and never checked as a precondition, or is deleted.
  - A12, explicit early finalization, may stay as an optional action.
  - Simplify §5 and IC-04 to match: every non-defector's contribution counts as finalized.

**C-04 · §1.2 ACC-01, ACC-02, ACC-03 · A14 part 6 and its example · IC-01, IC-02 · §7 "rounding grief" · Rounding down creates shortfalls**
- **Now:** `basePremium = floor(lockedCR/validN)`, and "aggregate floor residue is a real shortfall". Traces T15 and T16 terminate communities over such a residue.
- **Principle:** GP-07 (Owner: premiums round up; the protocol never creates a shortfall).
- **Fix:**
  - Any division that sets how much must reach an escrow rounds up: `basePremium = ceil(lockedCR/validN)`.
  - Any excess above the CR stays in the escrow. It is returned with that escrow's normal refund, or with the surplus left after the award.
  - A rounding residue can never be a shortfall.
  - Divisions that set refunds or awards may keep rounding down, with the remainder going to the lowest IDs.

**C-05 · §1.2 ACC-05, ACC-06 (timing) · A13 parts 6, 8, 11, 14 · A18 part 6 · T08, T10, T12 · Allocating each defection as it happens rewards racing to defect**
- **Now:** each A13 allocates its shortfalls immediately, so later defectors in the same window receive less. In T08 the three defectors receive 320, 280 and 230. A18 also allocates immediately.
- **Principle:** GP-08 (Owner: only two shortfall checks, and no race); GP-10.
- **Fix:**
  - A13 still pays the defector all of their own funds at once. That is unchanged.
  - A13 debits nobody's savings. All shortfalls from the window are tallied and allocated once, at Stage 3 close (A15), among the members remaining then.
  - Every defector in a window receives all of their own funds. No defector's payout is reduced by another defector's shortfall.
  - **Derived:** paid-invalid status caused by a pay-then-defect is also settled at Stage 3 close, not at each A13.
  - A18 allocates nothing at the time of the quit (C-11).

**C-06 · §1.2 ACC-06 · A13 · T08 step 3 · Uncovered members are charged for next month's defector shortfall**
- **Now:** a defector's shortfall in next month's escrow goes first to the old subgroup, including members who have just become paid-invalid. T08 charges P1–P3 30 each toward April.
- **Principle:** GP-05 and GP-08 (Owner: paid-invalid members never pay toward next month's escrow).
- **Fix:** allocate each defector shortfall only to members covered for that escrow's period.
  - **Claim escrow:**
    1. the remaining members of the old subgroup, paid-invalid included;
    2. then the community;
    3. then the secretary.
  - **Next month's escrow:**
    1. the remaining members of the old subgroup, but only if they stay covered next period;
    2. then the members covered next period, community-wide;
    3. then the secretary.

**C-07 · §1.2 ACC-07 · IC-05 · A14 part 6 · A16 part 6 · O-40 · The premium escrow is cured before the claim**
- **Now:** next month's premium escrow is cured before last month's claim escrow.
- **Principle:** GP-06 (Owner: promises already made come first).
- **Fix:** cure the claim escrow first, then next month's escrow. Apply the same order to savings debits and to injections. Retire IC-05.

**C-08 · §1.3 TIME-03 · §2 note on A16 · §4.1 R02 · §4.2 E-T10 · §4.3 T-PTD-end · §4.4 PTD fixture · A13 part 6 · A15 part 6 · A16 part 4 · A31 part 3 · §12.2 last row · T05, T17 · The 24-hour pay-then-defect cure**
- **Now:** a pay-then-defect starts an 86,400-second cure clock from the A13 timestamp.
- **Principle:** GP-02, GP-06 and GP-08 (Owner: defection happens only in the finalize window, and there is no other deadline).
- **Fix:**
  - Remove the PTD cure, its trigger, its event, its fixture and its traces.
  - At Stage 3 close, after the savings debits:
    - if the claim escrow is still short, start CLAIM_HALT for 72 hours from Stage 3 close;
    - if next month's escrow is still short, start the premium emergency (PREMIUM_FREEZE) for 24 hours from Stage 3 close;
    - injections go to the claim escrow first (C-07).
  - The 24-hour premium emergency also still runs from Stage 1 close, as now.
  - See open edge E-1 for how the two windows interact.

**C-09 · §1.3 MEM-03 against T08 step 7 · A paid-invalid member's held premium**
- **Now:** MEM-03 releases it after the contentious Stage 3 settlement. T08 instead places it in the N−3 fracture queue.
- **Principle:** Owner ("paid-invalid members cannot withdraw until the contentious period ends"); GP-05; open edge E-2.
- **Fix:** make the spec and the trace agree. The suggested rule follows MEM-03: release the premium when the contentious period ends, with no N−3 queue. Mark it provisional until the owner rules on E-2.

**C-10 · §1.3 MEM-05 · A17, E-A17 · TIME-04 (timing of queue release on exit) · T13 · Graceful-exit timing**
- **Now:**
  - Notice must come at least 15 calendar days before the final period's Stage 1.
  - The member pays one more premium, which adds about a month.
  - A17 rejects at declaration if the projected subgroup would fall below four.
- **Principle:** GP-14 (Owner); RD-2.
- **Fix:**
  - The current period is the final covered period. The member pays no further premium.
  - **No claim in the present period:** the exit can be declared at any time before the premium window opens. It takes effect at the end of the current period.
  - **A claim in the present period:** savings stay until the Stage 3 settlement. The member finalizes or defects.
  - Judge subgroup size when the exit takes effect, at the next premium-window close, counting completed reorgs. Do not judge it at declaration. If the subgroup would then have fewer than four members, the exit is a quit.
  - Release savings and queued refunds once the debits for the final period are final (GP-10). The current period's premium stays in the escrow.
  - Replace the 15-day rule: if the exit needs a reorg, the declaration must leave time for that reorg before the premium window. Under RD-2 this is the reorg request deadline, which the successor document sets at the 15th.

**C-11 · §1.3 MEM-06 · A18 (quit and removeMember) · T12 step 4 · Timing of quits and removals**
- **Now:**
  - A quit immediately credits savings and non-claim funds as AVAILABLE and releases queued refunds.
  - If the quit leaves the subgroup below four, it immediately creates paid-invalid status and shortfalls.
  - Removal takes effect immediately.
- **Principle:** GP-05, GP-08, GP-10 and GP-13 (Owner). The structural part is Derived.
- **Fix:**
  - **Funds:** release savings and queued refunds only once the debits for the member's last covered period are final.
  - **Derived:** a quit creates no paid-invalid status or shortfall in the middle of a period. Coverage for the current period stands, and the subgroup's size matters only at the next premium-window close.
  - **Removal:** a removal by the Advocate takes effect at the next premium period (GP-13), with funds handled as above.

**C-12 · §1.4 CLM-01 · A10 · The 36-day limit is in the contract**
- **Now:** A10 maps incident dates to whitelist windows, "preserving the 36-day maximum".
- **Principle:** GP-16 (Owner: the 36-day limit is a charter and app norm).
- **Fix:**
  - The contract checks only that the claimant was covered in the incident period and that whitelisting happens on days 1–15.
  - The app shows the 36-day limit and warns when it is exceeded (F-A10, F-A11).
  - Whitelisting a stale claim is visible to members, who can defect.

**C-13 · §1.4 CLM-02 · A11 · The secretary as claimant**
- **Now:** not addressed.
- **Principle:** GP-17 (Owner).
- **Fix:**
  - State that the secretary may whitelist a claim that names them as claimant.
  - The app warns members.
  - The charter should require the secretary to consult the other subgroup leaders. The existing leader-review hash can record that consultation.

**C-14 · §1.4 CR-01 to CR-04 · §2 rows A21, A22 · A21, A22, E-A22 · IC-12 · T14 · Timing and cancellation of CR changes**
- **Now:**
  - A21 can be signed in Stages 1, 2A, 2B and 3.
  - A change takes effect at the first Stage 1 at least 15 days after signing, with a no-claim exception.
  - A22 lets the secretary cancel a change.
- **Principle:** GP-17 and GP-18 (Owner).
- **Fix:**
  - A21 can be signed only from day 16 until Stage 1 opens (Stage 2B), and only in DEFAULT.
  - **No claim whitelisted in the present period:** the change takes effect at the upcoming Stage 1.
  - **A claim whitelisted:** the change takes effect at the Stage 1 at the end of next month, which is at least 18 days after signing.
  - A fracture at the moment of effect cancels the change, as now.
  - Remove A22, E-A22, IC-12 and the cancellation branch of T14.

**C-15 · §1.5 ROLE-01, IC-08 · A01, A25, A26, A28 · ERR-01 · Secretary and Advocate may share a role only at 12–24 members**
- **Now:** sharing is rejected outside 12–24 members. The spec uses `ROLE_SHARING_FORBIDDEN`; the matrix and the decisions document use `BAD_ADDRESS`.
- **Principle:** GP-19 (Owner).
- **Fix:** one person may hold both roles at any community size. Remove the check and the error code from every document.

**C-16 · §1.5 IC-08 · A23 · Number of successors**
- **Now:** 2 successors for 12–35 members, and 6 above 35.
- **Principle:** GP-20 (Owner: "you only need 2 successors but you can have more"); RD-3.
- **Fix:** at least 2, with more allowed, at any size. "6 above 35" becomes a recommendation in the app.

**C-17 · A24 · §4.3 T-handover · E-T11 · Handover expiry**
- **Now:** if the nominee does not accept within 24 hours, the request expires and the old secretary stays on.
- **Principle:** GP-20 (Successor doc).
- **Fix:** make it a one-sided hand-off. When the request expires, the top-ranked successor becomes secretary.

**C-18 · A26 · Emergency hand-off**
- **Now:** any two distinct valid members may nominate, at any time, and mismatched nominations revert.
- **Principle:** GP-20 (Owner: the 24-hour window; Successor doc: the rest).
- **Fix:**
  - Only listed successors may sign.
  - Allowed on days 16–26 only, once per period.
  - The two signatures must come within 24 hours of each other and name the same successor.
  - If the two name different successors, the top-ranked successor takes over.
  - **Optional (older spec, RD-4):** the replaced secretary takes the vacated place in the line of succession.

**C-19 · New behavior in A13, A14 (fracture quit), A17, A18 · The secretary leaves**
- **Now:** nothing says what happens when the secretary defects, quits, exits or is removed.
- **Principle:** GP-20 (Owner).
- **Fix:**
  - When the secretary's exit takes effect, the top-ranked successor becomes secretary in the same transaction, whatever overlay is active.
  - This is structure, so the "no role action during freeze or halt" rule does not block it.

**C-20 · §2 row A02 · A02 · matrix row A02 · UI sections on A02 · Creating subgroups during a fracture**
- **Now:** the spec allows empty subgroups to be created during a fracture so existing members can regroup, but the matrix and the UI forbid A02 in FRACTURED.
- **Principle:** GP-04 and GP-13 (Owner).
- **Fix:** allow it for existing members, with changes taking effect next period. Bring the matrix and UI flows into line with the spec.

**C-21 · §3 · A01 · Deployment preconditions**
- **Now:** A01 requires the D-01, D-02 and D-03 configuration and restricts role sharing. Successors are not a precondition.
- **Principle:** GP-12, GP-20 and GP-22 (Owner).
- **Fix:**
  - The preconditions are three valid subgroups, a CR, and at least two successors before the first covered period.
  - How the deployer agent meets them is its own choice. For example, it could include a successor list in A01, or run A23 before INITIALIZED ends.

**C-22 · A14 part 6 · A31 part 4 · §5 · §12.1 O-06 · §12.2 "zero-valid" row · Fewer than three valid subgroups**
- **Now:** this is "not an independent termination trigger", and only an unmet CR terminates a community.
- **Principle:** GP-12 and GP-21 (Owner).
- **Fix:**
  - If fewer than three valid subgroups remain at Stage 1 close, the community terminates immediately. There is no emergency window, because an injection cannot create a subgroup.
  - Termination now has exactly two triggers (GP-21).
  - Open edge E-3 covers a pay-then-defect that drops the community below three subgroups after Stage 1 close.

**C-23 · §6 final paragraph · §1.2 conservation · §5 step 3 · Stray tokens**
- **Now:** tokens transferred directly to the contract become "unattributed unallocated surplus", which appears to sit inside U.
- **Principle:** GP-11 (Owner).
- **Fix:**
  - Hold them in a separate stranded bucket `X`, outside U, so that `B = U + S + Q + L + X`.
  - `X` never counts toward an escrow, a cure, a refund or a claim. It can never be withdrawn, and it remains after termination.
  - The bucket is needed even though the contract rejects every call it does not recognize. A plain ERC-20 transfer never calls the receiving contract, so the contract cannot refuse it.

**C-24 · Worked traces · Recompute under the corrected rules**
The affected traces:
- **T03:** auto-finalize with no A08 precondition (C-03).
- **T04, T07, T09 step 5, T12, T13 step 6:** premiums round up (C-04).
- **T06:** in the below-four fork, G2 becomes invalid and only two valid subgroups remain at Stage 1 close, so the community now terminates (C-22). The regrouping example needs a fixture with at least four subgroups.
- **T05:** delete the PTD cure and rewrite it as a pay-then-defect settled at Stage 3 close (C-08).
- **T08:** apply C-05, C-06 and C-07, plus C-09 for the held premiums. Under the corrected rules D1, D2 and D3 each receive 320.
- **T10, T12:** allocate at Stage 3 close (C-05).
- **T11:** D-02 is settled (C-01) and A09 is removed (C-03).
- **T13:** graceful exit (C-10).
- **T14:** CR timing, with no cancellation (C-14).
- **T15:** termination over a rounding residue can no longer happen (C-04). Correct who may sign an emergency hand-off (C-18).
- **T16:** termination over a rounding residue can no longer happen (C-04).
- **T17:** delete the PTD rows (C-08).

Add one new trace: the secretary defects during Stage 3, and the top-ranked successor takes over (C-19).

**C-25 · Companion documents**
- Apply C-01 to C-24 to the transaction matrix, the UI flows, the decisions and coverage document, and `PROGRESS.md`.
- Remove these existing contradictions:
  - D-02 is "open" in the spec and the decisions document but "settled" in the UI document. It is now settled everywhere.
  - A02 during a fracture (C-20).
  - `BAD_ADDRESS` against `ROLE_SHARING_FORBIDDEN`. The check itself is removed (C-15).
  - The UI keeps an old scope for A09. A09 is removed (C-03).
- Remove flows F-A07 (the autopay mandate becomes an app setting), F-A09 and F-A22.
- Revise F-A08, F-A13, F-A15, F-A17, F-A21, F-A24 and F-A26.

---

## Confirmed correct: keep

- Complete founding snapshot at A01.
- An underfunded claim escrow is never refunded around the claimant.
- MEM-02: the first miss during a fracture is a quit, which resets recovery.
- MEM-07: newcomer rules. The savings-only amount is open edge E-4.
- MEM-08: the receiving leader's veto, which the secretary and Advocate cannot override.
- TIME-04: the rolling N−3 queue.
- TIME-05: graceful exits and paid-invalid status do not reset recovery.
- Defectors receive all of their own funds at once (X05).
- Whitelisting on days 1–15 (Stage 2A).
- No voting in the contract.
- Injections never create a debt owed to the secretary.
- The calendar fixtures other than the PTD rows, including the 73-hour November Stage 3.

## Open edges

Open edges E-1 to E-4 are listed in the Governing Principles, §5, each with a suggested reading. StepFun may implement the suggestions and mark them provisional.
