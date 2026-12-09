# Claim-cure accounting handoff

## Current state

- Task status: **not implemented yet**. No contract, test, tooling or documentation source was changed for this assignment.
- Work completed in this context: read the assignment, preserved it verbatim as `ASSIGNMENT.md`, recorded `baseline.txt`, inspected the relevant accounting paths and prior DAI failure evidence, and prepared this handoff.
- Canonical repository: `/home/sandbox/workspaces/TandaPay YouTube Deploy`
- HEAD/origin: `93fc108e5df1d1a973a13c661fdbdc69906ecb66`
- Current contract SHA-256: `a302b34e6a18281a06c1ddb09a48e2f6f559049c4913c7b0b250b5dc98da2324`
- Applicable `AGENTS.md`: none found in the canonical Deploy repository.
- Active Forge/Anvil/npm processes at handoff: none in the canonical checkout.
- All pre-existing DAI/key/refund work remains uncommitted and preserved. Do not reset, clean, checkout an older commit, copy Windows `.git`, commit, push, deploy publicly, use real funds, or synchronize Windows.

Full baseline status and hashes are in `baseline.txt`. The DAI completion evidence remains under `review/dai-compatibility/`; its former unresolved issue is `review/dai-compatibility/UNRESOLVED-PREEXISTING.md` and trace `review/dai-compatibility/logs/defection-debug.log`.

## Exact working diagnosis to reproduce

The prior trace used a 12-member/600 DAI fixture and panicked with `0x11` in `TandaPaySettlementLib.claimPayout`. Current source review indicates:

1. `_finalizeMember` moves nondefector base premiums from period balance into `_periodClaimLiabilities` / `totalClaimLiabilities`.
2. `_debitWaterfillImpl` and `_debitDefectorPoolImpl` move savings into period balance to cure a defector shortfall, without a matching claim-reservation transition.
3. `_settleIfFundedImpl` accepts `period.balance + reserved >= period.cr`, marks the claim settled, and calls the return path.
4. `_startNoClaimReturnJob` treats remaining period balance as returnable, so restored claim funding can become `ESCROW_RETURN` refund credits.
5. `claimPayout` subtracts the full live claimant award from insufficient claim-liability counters and reverts.

Relevant current locations in `contracts/TandaPay.sol`:

- `_addClaimAwardImpl`: around lines 884–889.
- `_startNoClaimReturnJob`: around lines 1154–1168.
- `_finalizeMember`: around lines 1891–1900.
- `_cureEscrow`: around lines 2218–2257.
- `_debitWaterfillImpl`: around lines 2258–2285.
- `_debitDefectorPoolImpl`: around lines 2286–2327.
- `_settleIfFundedImpl`: around lines 2610–2621.
- `claimPayout`: around lines 2627–2655.

Candidate minimal correction direction, **not yet implemented or approved by test**: derive the frozen total award with `TandaPayClaimLib._periodAwards`, compute the genuinely funded unpaid amount still missing from `_periodClaimLiabilities`, and move exactly that amount from claim-period balance into claim liability before marking `claimSettled` and before starting surplus return. True excess must remain refundable. Repeated settlement must not reserve twice. Verify active-period bookkeeping, per-period/global totals, termination attribution, multiple claimants, incomplete funding and next-period cures.

## Owner-required default fixture

Use exactly 44 members in nine subgroups sized `[4,4,4,4,5,5,5,6,7]`:

- Subgroup 1: IDs 1–4
- Subgroup 2: IDs 5–8
- Subgroup 3: IDs 9–12
- Subgroup 4: IDs 13–16
- Subgroup 5: IDs 17–21
- Subgroup 6: IDs 22–26
- Subgroup 7: IDs 27–31
- Subgroup 8: IDs 32–37
- Subgroup 9: IDs 38–44

One DAI is `10^18` raw units. Base premium is `40 * 10^18`; baseline coverage is `1760 * 10^18`. Savings target remains formula-derived (`48 DAI` at this fixture); first initialization gross is `44 DAI`, and the first ordinary gross is `44 DAI` while savings tops up from 44 to 48. Do not force gross premium to equal 40 DAI.

Primary regression setup: claimant member 1 stays; non-leader member 18 defects from five-member subgroup 5. Pay the next period before Stage 3 defection. One loss leaves subgroup 5 at four members and the community live. Nondefector finalized bases must total `1720 DAI`; the claim-period savings cure must be `40 DAI`; frozen award and required unpaid claim liability before payout must total `1760 DAI`.

## Immediate next steps for the fresh context

1. Re-read `ASSIGNMENT.md` below and inspect current status/hashes before editing.
2. Add a permanent public-protocol 44-member regression under `test/contract/` using real bootstrap, premiums, claim filing/whitelisting, defection, maintenance and claimant collection. `BaseTest` currently has `address[16] people`; either extend that test-only array to 70 or use a local 44-address array. No production getter should be added merely for tests.
3. Run the new regression **before any production fix** and preserve the genuine failure. It must reach claimant collection in the live community and reproduce the panic/accounting failure; do not hide it with `expectRevert`.
4. Assert independent expected values: defector wallet payout, 1,720 DAI finalized bases, 40 DAI claim-period cure, 1,760 DAI unpaid claim liability before payout, zero claim-cure refund, separate next-period accounting, claimant wallet delta, liability decrease to zero, and onward premium progress.
5. Implement the smallest coherent reservation/surplus-classification correction only after the baseline failure is saved.
6. Add required variants: two defectors (18 and 23), four-member subgroup loss (member 6), no-defection control, no-claim refund control, sweep-not-touching-claim-funds, repeated maintenance/collection, nonclaimant rejection, up to three claimants and collection orders, genuine incomplete funding/cure/injection, non-divisible raw-unit variant, old defector regressions, and 70-member cap coverage.
7. Run focused and full Forge in plain and `--isolate`, npm, typecheck, web build, production sizes and structural traceability on final source.
8. Use fresh loopback chain(s), synthetic accounts and `DaiTestToken`; disclose `ADVANCE_STEPS=1`. Obtain capped 44-member and 70-member receipts under 4M post-creation / 8M creation. Keep the separate sweep/gas-reserve repair out of scope.
9. Write `review/claim-cure-accounting/COMPLETION.md` with root cause, transition fixed, before/after results, fixture amounts, receipts, sizes/margins, hashes and remaining failures. Update the former DAI unresolved cross-reference only after the regression demonstrates correction.

## Verbatim assignment

<!-- BEGIN VERBATIM ASSIGNMENT -->
# StepFun assignment: fix claimant accounting after a defection and savings cure

Prepared December 8, 2026, at Joshua's request. This authorizes one focused repair in the existing VM Deploy repository. Delivery does not start the task: Joshua will invoke it with the supplied prompt. These instructions supersede older 50 DAI default-fixture instructions. Historical reports remain historical evidence.

## Required outcome

After a legitimate defection, savings used to restore the claim-period shortfall must become correctly reserved claimant funds. The entitled claimant must be able to collect the full funded award. Those same funds must never become member refunds, remain counted as savings, fund the next premium escrow, or be counted/reserved/paid twice.

Repair the accounting transition, not just the arithmetic panic. Do not hard-code 40 or 50, reduce a legitimate award, clamp the subtraction, disable the ledger check, mint/inject missing test funds without a protocol action, or route the test through termination to avoid live-community collection. Passing defector payout and claimant collection in separate scenarios is insufficient.

## Workspace and baseline

Work only in `/home/sandbox/workspaces/TandaPay YouTube Deploy`. Read any applicable AGENTS.md before editing. Preserve all existing uncommitted DAI/key/refund work and tests. Windows and VM Git histories are independent; do not reset, checkout an old commit, clean the repository or import any .git directory.

Last independently checked baseline: VM HEAD `93fc108e5df1d1a973a13c661fdbdc69906ecb66`; contract SHA-256 `a302b34e6a18281a06c1ddb09a48e2f6f559049c4913c7b0b250b5dc98da2324`. Plain and isolated Forge each passed 113 tests; npm passed 119; typecheck, web build, production sizes and structural traceability passed. These identities are observations, not reset targets. Inspect/preserve any newer work and record a refreshed baseline rather than stopping solely because a hash changed.

Preserve this assignment verbatim under `review/claim-cure-accounting/ASSIGNMENT.md` before implementation. Keep baseline identities, reproductions, commands, logs and receipts in that review directory. Add permanent regression tests under the repository's normal contract-test folder, not only /tmp or a disposable script.

## Owner-required default fixture: 44 members, 40 DAI base premium

Use exactly nine subgroups with sizes `[4,4,4,4,5,5,5,6,7]`, totaling 44 members:

| Subgroup | Member IDs for the new fixture | Size |
|---|---|---:|
| 1 | 1-4 | 4 |
| 2 | 5-8 | 4 |
| 3 | 9-12 | 4 |
| 4 | 13-16 | 4 |
| 5 | 17-21 | 5 |
| 6 | 22-26 | 5 |
| 7 | 27-31 | 5 |
| 8 | 32-37 | 6 |
| 9 | 38-44 | 7 |

One DAI is `10^18` raw units. Base coverage premium is `40 * 10^18` raw units; fully covered baseline coverage requirement is `1760 * 10^18`. Maintain exact bigint/raw-unit arithmetic. Savings funding and replenishment remain separate under the existing formulas; do not force a gross premium including replenishment to equal 40 DAI. Record actual required gross payments.

Use this as the default for new community workflow tests, reproductions and acceptance receipts. Preserve historical 12-member regressions and small arithmetic tests as supplementary evidence. Preserve 70-member cap coverage. Do not rescale every existing test or rewrite old reports to make them appear to have used 44 members. A deliberately varied amount or boundary size must be explicitly labelled.

## Evidence and working diagnosis to verify

Read `review/dai-compatibility/UNRESOLVED-PREEXISTING.md` and its `logs/defection-debug.log`. That earlier trace uses a 600 DAI / 12-member fixture and records a panic 0x11 on claimant collection. It was not repaired during DAI compatibility.

Source review indicates this chain:

1. `_finalizeMember` moves nondefector base premiums from period balance into claim liabilities.
2. `_debitWaterfillImpl` / `_debitDefectorPoolImpl` move savings into period balance to cure the defector's shortfall, without a matching claim-reservation transition there.
3. `_settleIfFundedImpl` accepts period balance plus reserved claim liabilities as sufficient, marks the claim settled, and starts the return path.
4. `_startNoClaimReturnJob` treats remaining period balance as returnable. The saved trace actually creates ESCROW_RETURN refund credits from the restored claim funds.
5. `claimPayout` later subtracts the whole award from insufficient claim-liability counters and reverts.

This is a working diagnosis to reproduce, not a new accounting rule. An overall ledger equality can still pass when value is assigned to the wrong category/beneficiary. Merely increasing totalClaimLiabilities after creating refunds would count the same funds twice. Investigate both reservation and surplus classification.

The old missing 50-unit defector refund was a separate unused-credit entry. Both old examples happened to use the same 50-unit premium. The new 40 DAI fixture should expose the amount dependence; do not assume a literal constant is the cause.

## Implementation boundaries

Trace finalization, cure, settlement, claim reservation, surplus/refund creation and payout together. Make the smallest coherent correction that ensures sufficient claimant reserves exist before any claim-period surplus becomes returnable. Preserve consistent global/per-period/per-member accounting and the existing contributor/finalized-reserve attribution needed for termination. Derive amounts from frozen awards, actual funds and prior reservations/payments. Reserve only what is genuinely funded and owed, exactly once; keep true excess separately refundable under existing rules.

Keep claim-period and next-period cures distinct. A savings debit for the next premium escrow must not be credited as a current claimant liability. Preserve the claim-primary priority, timing and allocation rules, final-debit protections and genuine shortfall/deadline/termination behavior. Inspect secretary-injection and other callers only where they share a changed settlement/reservation path; do not start unrelated repairs. Make necessary ABI/tooling/structural artifact updates if the focused correction changes them.

Preserve DAI/18 decimals, member-ID identity rules, no key rotation, actual-wallet refund delivery, paid-invalid immediate uncovered-base return with savings retained, C(k+3)/recovery queues, defector all-own-funds payout, claimant-only nonexpiring awards, and existing rounding formulas. Do not reopen token choice, add credit fallback or blacklist-specific handling, change the charter, or make a bug normative by rewriting the specification.

## Required regression and acceptance evidence

First add a durable public-protocol regression using the new default fixture. Run it against the current baseline and preserve the genuine failure before implementing the repair. If it does not reproduce, trace and report the actual reason and recreate the legitimate preconditions without storage seeding or expected-revert assertions that hide the defect. Use monotonically increasing timestamps and real public initialization, premium payments, claim filing/whitelisting, defection, maintenance and claimant collection.

Primary setup: choose a claimant who stays, such as member 1, and a non-leader defector such as member 18 from a five-member subgroup. Pay the next period's premiums before the Stage 3 defection to cover both escrow effects. One loss leaves that subgroup with four members and the community operational. With a single full-coverage claim, nondefector finalized bases are 1,720 DAI and the claim-period savings cure is 40 DAI, restoring the full 1,760 DAI award. Verify the fixture and frozen award actually have these values. Do not lower the coverage requirement after the loss.

Required cases, using the same 44-member roster unless explicitly a numeric variant:

1. **Combined primary path:** defection pays all the defector's own eligible funds exactly once; claim cure succeeds; full claimant collection succeeds while the community is still live. Required claim reserves are present before payout, decrease by the actual payout and reach zero for this fully paid period. No 40 DAI claim cure is reclassified into refunds. Next-period funds remain correctly accounted for. Continue to the next permitted premium-payment action to demonstrate operational progress.
2. **Two defectors:** choose members 18 and 23 from separate five-member groups; the claim-period gap is 80 DAI. Maintain a live community and verify full cure/claim collection and separate next-period treatment. No amount-specific patch.
3. **Four-member subgroup loss:** choose a non-leader such as member 6. The loss invalidates that subgroup, but the other eight groups keep the community viable. Verify approved paid-invalid handling of already-paid next-period subgroup mates, legitimate wallet returns and savings retention, and the full claim-period cure/collection. Do not confuse legitimate uncovered-premium refunds with the incorrectly refunded claim cure.
4. **Controls:** no-defection claim collection and no-claim genuine refunds still work; an otherwise valid refund sweep must not touch claimant funds. Repeated maintenance/settlement does not reserve twice, repeated collection does not pay twice, and a nonclaimant cannot collect the award.
5. **Multiple claimants:** use up to three distinct legitimate claimants; verify existing award/residue allocation, different collection orders, remaining liabilities and exact total payout. No claimant can borrow another claimant's or another period's reserve.
6. **Genuine incomplete funding:** keep a real residual shortfall open and enforce its existing payout restriction. Exercise a legitimate cure/injection before the deadline and then collect, if sufficient funding is supplied. Inspect affected termination regressions too; do not manufacture a full live liability from unfunded promises or steal from the next escrow.
7. **Precision/amount variation:** retain the 40 DAI default and add an explicitly labelled non-divisible raw-unit variant to check residues and zero/double reservation. Preserve the old defector-refund regressions. No blanket test rescaling or weakening failed assertions.

At the relevant boundaries, assert both balance conservation and correct ownership/category: wallet deltas, savings debits, both period balances, global and per-period claim liabilities, claimant entitlements/paid amounts, member refund records/totals, pending returns and repeated-call behavior. In the primary single-claim case, total restored claim funding must become 1,760 DAI of unpaid claim liabilities before collection, not 1,720 claim plus 40 refunds. Use independent expected arithmetic and production read methods where possible; narrowly scoped read-only test inspection is acceptable if no production getter exists. Do not add production getters merely for test convenience or write storage to create the main acceptance state.

## Final verification and caps

Run focused regressions and all existing relevant defection/cure/refund/settlement/termination tests. Run the complete Forge suite in plain and --isolate modes, npm tests, typecheck, web build, production runtime/initcode size checks and affected structural traceability checks on the final source. Preserve failures honestly; a structural check alone does not establish semantic correctness. Record before/after test names, commands, outcomes, source hashes and changed files. Do not delete the original failing combined regression after the fix.

On a fresh loopback chain with synthetic accounts and labelled 18-decimal DaiTestToken, obtain real capped transaction receipts for the 44-member combined primary workflow through claimant wallet payout and onward progress. Include a 70-member worst-size version of the changed cure/settlement/payout path; label it as cap coverage. Reuse/adapt the existing receipt harness rather than implementing another application. Report each submitted gas limit separately from gas used, statuses, wallet amounts/raw units, ledger audit and any incomplete cases.

Mandatory whole-transaction caps: **4,000,000 gas post-creation and 8,000,000 creation**. Existing one-maintenance-step-per-transaction operation is allowed and must be disclosed. Do not claim advance(4) or historical sweep work was repaired. If a required transaction fails the cap, preserve the failure and finish unaffected checks; report the unresolved result without raising the cap or launching a redesign.

Actual runtime/initcode limits remain mandatory. Baseline LifecycleLib has only 45 bytes of runtime margin. Minimal necessary code movement to another appropriate existing library is permitted, with storage/layout and external-call behavior preserved. Do not impose arbitrary spare-byte targets or change compiler/optimizer/via-IR settings merely to pass sizes. Serialize conflicting builds in the shared checkout.

## Scope, handoff and completion

The separate sweep-history/cursor correction, advance gas-reserve change and chronological fracture-test repair remain separate assignments. Do not add them here. Do not build a keeper, rewrite the allocation architecture, change savings rounding, remove existing tests, modify Communities/adopted artifacts or start another task automatically.

There is **no elapsed-time cutoff** and no requirement to ask permission at a context boundary. If a new context is needed, save a durable HANDOFF.md in the review directory with this assignment quoted verbatim, source identities, exact work/results and remaining checks, then continue the same scope. Preserve concurrent/new work instead of resetting it. Return for independent review after the scoped work and verification are finished; honestly list any unresolved required check.

Completion report: `review/claim-cure-accounting/COMPLETION.md`. Include root cause, the actual accounting transition fixed, baseline reproduction, changed files, before/after test results, exact 44-member fixture and amounts, capped 44/70-member receipt evidence, production sizes/margins, source/ABI hashes and remaining failures. Preserve the earlier DAI report/trace; add a current cross-reference to its former unresolved issue only after the regression demonstrates correction.

No commits, pushes, public deployments, real funds, public token mint/bridge/swap actions, Windows synchronization or edits to other repositories. Disposable loopback deployments and synthetic-token tests are authorized. Leave implementation uncommitted for independent review.
<!-- END VERBATIM ASSIGNMENT -->

## Handoff integrity

This handoff quotes the assignment verbatim between the markers above. Continue the same scope without a new permission gate or elapsed-time cutoff. If another context change is needed, update this file with current hashes, commands/results and remaining checks.
