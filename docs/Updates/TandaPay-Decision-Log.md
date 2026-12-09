# TandaPay Decision Log

State as of December 8, 2026. The December 2–3 owner decisions are preserved below. The later [Base Sepolia test checkpoint](../OWNER-DECISIONS-TESTNET.md) supersedes conflicting D-1–D-13 recommendations for test execution; it resolves D-8 calendar authority and D-9 automation without authorizing mainnet or real funds.

## D-18 — DAI selected as the 18-decimal payment asset (owner instruction, December 8, 2026)

Joshua stated: “Just use DAI so we don't have to constantly keep going over and over and over this.” The next TandaPay build therefore uses one explicit DAI/18-decimal profile: `ONE_DAI = 10^18` raw units. The contract, app, deployment configuration, tooling, mocks and tests must use that convention exactly once at human-input/display boundaries. This changes the asset/raw-unit scale, not refund, queue, savings, rounding, membership, claim or recovery rules. Historical six-decimal source/build/receipt records remain historical; no existing community balance is multiplied, migrated or reinterpreted. Base remains the selected network family, but no Ethereum-mainnet switch, bridge transaction or invented Base DAI address is authorized. A future public deployment must verify the precise network/token address from authoritative sources and actual contract reads; local verification may use the clearly labelled 18-decimal tDAI fixture.

## D-17 — Post-creation gas ceiling raised to 4M (owner correction, December 8, 2026)

The owner raised the project post-creation whole-transaction ceiling from 3M to 4M. CREATE remains capped at 8M and code-size limits are unchanged. Smaller operation budgets remain non-blocking targets. No additional redesign is authorized for the superseded 3M ceiling.

## D-16 — Wallet refunds, C(k+3) fracture queue and paid-invalid return (owner instruction, December 8, 2026)

Refunds complete only when tokens reach the recorded owner's wallet. Paid-invalid uncovered base premiums are returned in the classification transaction, including during fracture; savings remain until legitimate exit/final debits. Covered fracture refunds retain source age in a three-slot waiting queue and pay at `C(k+3)` at the latest (source F1 pays at end of F4). Recovery pays all remaining queued refunds. Anyone may trigger bounded due-refund sweeps, including on the local 25th; the 25th is not a hold. Claimant-only awards remain separate. Atomic token failure reverts the current page without skipping recipients or redesigning credit. The rolling recovery window examines the three periods before the current epoch period; the initial trigger and later defection/unpaid-invalid losses reset it, while graceful exits and paid-invalid classification do not. This supersedes older AVAILABLE-as-completed, day-1/N−3 and paid-invalid Stage-3-hold descriptions.

## D-15 — One approved member address; key replacement retired (owner clarification, December 8, 2026)

Joshua explicitly prohibited key rotation. A27/E-A27/O-14 are retired without renumbering. The new build removes `replaceMemberKey`, `keyRotationDigest` and `MemberKeyReplaced`; restoring the same key on another device is not a change, and a different address requires ordinary Advocate admission as a distinct member ID with no inherited funds or claims. Open-claim reservations use immutable member IDs. This records enforcement of the owner's clarification, not a claim about who originally inserted A27. Historical pins and receipts remain historical and do not certify this new build.

## D-14 — Maximum community size is 70 members (owner decision, December 5, 2026)

Joshua first set a 110-member maximum, then authorized **70 members** for version 1.0 after confirming that this projected atomic initialization cost (about 15.4M gas) falls below Base's 16,777,216-gas transaction cap. The 70-member limit replaces every earlier 110/256-member requirement, with **17 subgroups** maximum. The contract defines `MAX_MEMBERS = 70` once and `MAX_SUBGROUPS = 17`; configuration schema, deployer, verifier, web UI and tests use those limits. A founding roster above 70 reverts at bootstrap commitment with `CommunityFull()`. Invitations and every other path that creates or re-admits a member record must never create member 71. The 70 limit does not remove bounded bootstrap: it still provides headroom, resumability and separate receipts, so A01 remains the authenticated commit → ordered pages → activation sequence.

**Deliverables for StepFun (Dec 3):** `TandaPay-Governing-Principles.md` (GP-01 to GP-22, the clean statement of the principles below) and `TandaPay-Spec-Corrections-for-StepFun.md` (C-01 to C-25). The owner chose to let StepFun revise its own spec, traces and matrix.

## Governing principles (from the Dec 3 two-question rounds)

These sit above every other rule. Where a rule below conflicts with a principle, the principle wins.

**P1. Liability follows coverage.** A member who is not covered in a period SHALL NOT pay that period's premium. The gap becomes a shortfall.
- The community covers subgroups, not individual members. A member's grievance is evaluated and can become a whitelisted claim.
- A member without a subgroup has no coverage.
- A subgroup change always takes effect in a future premium period. A request never takes effect in the period it is made.
- When a community colludes to approve an invalid claim, it loses its honest defectors. The remaining members must cure the shortfalls this creates, or the community terminates.
- *This settles the T08 collision:* paid-invalid members do not fund next month's escrow. StepFun's T08 ordering must change.

**P2. Promises already made come first (claim before continuity).** The current claim is funded before next month's escrow. *Candidate rule 5 is confirmed, and IC-05 is reversed.*
- **Corollary: the two halts are asymmetric.**
  - The claim-payment halt (CR unmet after the 72-hour finalize window) is **lenient**. It gives the community as much time as possible to keep its promise to the claimant.
  - The premium halt (CR unmet after the 72-hour premium window) is **harsh**. A community that failed to reach consensus can't be trusted with the next claimant, so fast termination limits the harm.
  - Claim halt: an extra 72 hours. Premium freeze: 24 hours. This asymmetry is now settled. The owner describes the claim halt as an edge case: savings are first debited for next month's premium shortfall, then debited again when the defections hit the contentious period.

**P3. Silence keeps the pledge.** Inaction always counts as keeping the pledge; only an affirmative act withdraws from it.
- Defection is an action. It signals contention at the community level, and contention is the proxy for collusion.
- Failing to act is individual carelessness, such as a lost phone or lost keys. It carries no signal, and the protocol takes no interest in it.
- *Candidate rule 1 is confirmed.* There is no abstain option. Revoking auto-finalize (A09) is dropped. Setting up autopay is the pledge; only cancelling it withdraws.

**P4. Shortfalls come only from people.** Shortfalls arise because members withdraw, and defection (contention) is the main cause. The protocol must never create a shortfall itself.
- Rounding residues, stray remainders and execution timing must be designed out. Premiums round up, and remainders go to the escrow.
- StepFun's T15 and T16, where a community with no contention terminates over a rounding residue, are forbidden outcomes.
- **Confirmed by the owner:** when a member doesn't pay a premium, the resulting shortfall is a loss of confidence. It is human and legitimate, and it is the reason the premium halt is harsh.

**P5. The secretary has bounded powers.** The secretary cannot change the architecture: deadlines, shortfall mechanics, and so on.
- **Changing the CR:**
  - Only when the community is not fractured.
  - Allowed from the day after the whitelisting deadline (the 16th) until the premium window opens.
  - If the present period has no approved claim, the new CR applies to the premiums paid at the end of this month.
  - If a claim has been whitelisted for payment this month, the change waits 18 days so that any defections show first. It then applies to the premiums paid at the end of next month. (This supersedes the earlier "at least 15 days.")
  - Implied: the secretary cannot cancel a signed change (StepFun's A22 is removed). Only a fracture stops one.
- **Funder of last resort:** the secretary may inject only when a shortfall cannot be covered from savings, and only inside an emergency window. No prefunding or excess payments before a window.
  - Claim emergency: 72 hours after the 3-day finalize window closes.
  - Premium emergency: 24 hours after the 3-day premium window closes.
- The secretary keeps discretion to whitelist claims.

**P6. Shortfalls are computed at window close, and the claim escrow is cured first.**
- There are exactly two shortfall checks:
  - At the close of the 3-day premium window. This check covers next month's escrow only.
  - At the close of the 3-day finalize window. This check covers both escrows.
- Each check first tries to cure the shortfall by debiting savings. An emergency window opens only if those debits fail.
- Members within a window do not race each other.
- An individual's own sequence of actions still matters. A defector may arrive by either path: unpaid-invalid then defect, or pay then defect.
- Deadlines to reconcile: next month's escrow, 24 hours; last month's (claim) escrow, 72 hours.
- If both escrows are short at once, the claim escrow is cured first, then next month's (P2).
- *Candidate rule 4 is confirmed in substance.*

**P7. A member can always leave.** Nothing prevents a member from leaving at any time. TandaPay is built to encourage members to leave once a community fractures.
- An exit is graceful only if the member's subgroup still has at least 4 members afterwards. Any other exit is a quit.
- There may be practical constraints on a graceful exit, but none on leaving.

**P8. Secretary money cures shortfalls but is not consensus.**
- The secretary must cure any shortfall that savings cannot cover, or the community terminates.
- Injected money never substitutes for consensus. Consensus is the on-chain record that the community worked through claim validation together, not the money.
- Every injection is recorded on the blockchain. A secretary carrying an outsized share is visible to everyone, and suggests the members may only be "flesh proxies" for the secretary.
- A secretary who could buy coverage would be buying a substitute for communal commitment, which bypasses:
  - members not paying;
  - members refusing to finalize;
  - procedural rejection of a claim;
  - lack of participation.
- *Claude's reading:* there is no cap on injection; transparency is the safeguard. Injected money cannot make an invalid subgroup valid or pay a claim that was not whitelisted.

**P9. Only defection against a claim counts toward fracture.**
- Paid-invalid and unpaid-invalid members who finalized payment to the claimant do not count toward the 12%. Only members who defected against a claim count.
- **Denominator:** members covered in the claim's period, meaning members of valid subgroups whose premiums funded the escrow now paying the claimant.
- **Recovery clock:** to leave fracture, a community needs three consecutive periods with no defections and no members going unpaid-invalid. Unpaid-invalid is equivalent to quit/leave here, and it resets the clock.

**P10. A community needs three subgroups, of any size.** Each subgroup is valid at 4–7, so the minimum is 12 members. This is a continuing rule. If fewer than three valid subgroups remain when the premium window closes, the community terminates. Injected money cannot create the missing subgroup (P8).

**P11. One secretary; the Advocate role may be shared.**
- There is only ever one secretary, and only the secretary can whitelist a claim. Successors do not share the role.
- The Community Advocate role may be held by the secretary or by someone else, at any community size. The 12–24 range is not a contract rule. StepFun's ROLE_SHARING_FORBIDDEN rejection is removed.
- The Advocate ideally manages:
  - new members;
  - internal disputes not related to claims (subgroup leaders probably have final authority);
  - reorgs (the leader of the receiving subgroup probably has final authority);
  - advocating for a claimant with people outside the community.

**P12. Fracture freezes new members joining, not regrouping.** Existing members may move between subgroups or form new subgroups during a fracture. Changes take effect the next period (P1). Without this, every paid-invalid member in a fracture would be forced to quit.

**P13. Every leaver except a defector waits for final debits.** Defectors take all their funds immediately. A quitter or graceful exiter receives their savings once the Stage 3 debits for their last covered period are final. During a fracture, their queued refunds are released at the same time. Leaving never escapes a debt that staying would have paid.

**P14. Graceful-exit timing.**
- If the present period has no claim, a member may exit gracefully before the premium window opens, provided their subgroup keeps enough members.
- If the present period has a claim, the member's savings stay in place. The member must finalize payment to the claimant if they believe the claim is valid; otherwise defection is their route out.
- A graceful exit can always be requested if there is time to reorg the affected subgroup before the next premium window. Because a member going unpaid-invalid causes harm, secretaries should always honor the request (an app norm).
- *Claude's reading:* the "15 days' notice" is really the reorg deadline. Under the successor document, reorg requests must be in by the 15th so they can be confirmed before premiums are calculated.

**P15. The contract enforces money, deadlines and structure; the app enforces norms.**
- Unless stated otherwise, restrictions live in the app. The contract accepts a transaction the app would block, if someone signs it by hand.
- The contract always enforces:
  - money (savings and escrows);
  - deadlines;
  - validity of coverage;
  - subgroup structure: which member belongs to which subgroup, sizes of 4–7, and the minimum of three subgroups.
- App norms include voting, honoring graceful-exit requests, and successor eligibility. Bypassing a norm is visible on-chain but not blocked.
- Voting may happen in the app but is never recorded on-chain; it has no value there.
- With AI help, a secretary can now readily bypass the app. TandaPay cannot remedy willful disregard of the pledge. Members are expected to recognise flagrant charter violations from the on-chain record.

**P16. No manual collapse.** The secretary cannot end a community. Communities end through their members: if nobody pays premiums, the CR goes unmet and the community terminates.
- If the secretary is delinquent, the successors take over. Ideally they process all graceful-exit requests.
- The owner floated, as a "maybe", that a community should terminate if fewer than 50% of the period's valid members pay. This is recorded as a rule of thumb only; the unmet CR remains the sole trigger. A community in that position is almost certainly destined to fail anyway.

**P17. No grace period during a fracture.** Missing a premium during a fracture counts as leaving. The member receives their money once their debts are final (P13), and the recovery clock resets.

**P18. Whitelisting runs from day 1 to day 15.** Claims may overlap the finalize window. The owner sees no harm in this until evidence shows otherwise. The 36-day incident limit is an app norm (P21).

**P19. Defection happens only during the finalize window.** A member can defect only within the 3-day finalize window, never before or after it. A pay-then-defect member pays in the premium window and defects in the following finalize window. There is no other deadline. StepFun's 24-hour pay-then-defect deadline is not the owner's and is removed.

**Emergency hand-off:** the two successor signatures must come within 24 hours of each other. This reverses the successor document's one-hour figure.

**P20. Autopay is an app-sent transaction, and it is the member's responsibility.**
- Autopay works only when all of these hold:
  1. the app is configured on a device;
  2. the device has internet connectivity;
  3. the member's wallet holds enough to pay the premium;
  4. autopay is enabled.
- Autopay transactions are not pre-signed.
- If the device or key is unavailable, the member goes unpaid-invalid. This counts as the member's failure, not the protocol's mechanics, so it does not breach P4. TandaPay is not for communities with zero technical skill.
- Auto-finalize is unaffected, because under P3 silence finalizes with no transaction needed.

**P21. The 36-day incident limit is a charter and app norm.** The app warns the secretary about stale claims. Whitelisting a stale claim is visible to members, who can defect. The contract does not enforce the limit.

**P22. Successors: a minimum, not a fixed number.** At least 2 successors are required, and more are allowed. *Claude's reading:* the "6 above 35 members" in the successor document is not confirmed and is treated as app guidance.

**P23. Unrecognized transfers are rejected.** The contract rejects any transaction that is not a recognized one. If tokens still end up stuck in the contract address by some route, they stay there, even after termination. They never count toward coverage.

**P24. Deployment and initialization are delegated to the deployer agent.** Humans will not deploy community contracts themselves, and an agentic system is required. That agent handles initialization details, including how a community starts and its time zone. The spec states the preconditions (three valid subgroups, CR set, at least 2 successors) and leaves the mechanics to the deployer.

**P25. A removal takes effect at the next premium period.** It follows the subgroup-change rule. The removed member receives their money once the debts from their covered periods are final (P13).

**P26. The top-ranked successor takes over automatically when the secretary leaves.** This applies to any exit: defection, quitting, graceful exit, or leaving during a fracture. The change takes effect when the exit does, and the contract enforces it as structure.

**P27. The secretary may whitelist their own claim.** The contract allows it. It is visible on-chain, and members can defect. The app warns the community. The charter should require the secretary to seek help from the other subgroup leaders, so their judgement is not clouded.

**Graceful exit, owner clarification:** the leaver takes their savings, but not their premium for the current month, in which they still have coverage.

## Owner decisions (Joshua, Dec 2–3, 2026)

**Time**
- A period is one calendar month plus 3 days on each side. The two escrows overlap by 6 days.
- Period changes are automatic.
- The deployer agent sets each community's time zone.
- Normal refunds become available at the start of day 4.

**Savings and payment**
- A member's full savings target is 1.2× the premium at the time the CR was last set. It does not change when members leave.
- The required payment is the premium plus whatever tops savings back up to the target.
- Underpayment is refunded in full and counts as not paid. Overpayment is refunded.

**Subgroups**
- A subgroup is valid with 4–7 members.
- It is invalid if fewer than 4 have paid when the 72-hour Stage 1 window closes.

**Shortfalls**
- A defector's shortfall is charged to the remaining members of their subgroup first, from savings. Any excess is split equally across the community, and the secretary covers the rest.
- Shortfalls from unpaid-invalid and paid-invalid members are split equally across valid members, and the secretary covers the rest.
- Paid-invalid members:
  - are excluded from next month's premium shortfall (P1);
  - are charged at Stage 3 for defectors in their old subgroup.
- Savings never go negative. The secretary covers any remainder.
- The secretary cannot levy an in-protocol charge, but may raise money outside the protocol and inject it.

**Deadlines**
- Premium window: 72 hours. A shortfall then triggers a 24-hour freeze during which only the secretary can inject. If it is still short, the community terminates.
- Claim window: 72 hours. A shortfall then triggers a halt until the secretary injects, 72 more hours (P2). If it is still short, the community terminates. Members can do nothing else while halted.

**Termination**
- Two triggers: an unmet CR after its emergency window, and fewer than three valid subgroups at premium-window close (P10). The 50% figure is a rule of thumb.
- Termination is permanent.
- Funds are returned as if every member quit. The claimant keeps everything already finalized toward the claim.

**Fracture**
- A fracture begins when 12% or more of members defect, counted per period across all claims.
- Recovery takes three consecutive periods with no quits or defections.
- Graceful exits and paid-invalid status do not reset the recovery clock. A member going unpaid-invalid does reset it (P9).
- During fracture, the CR cannot change and no new members can join.

**Refunds**
- Refunds are queued only during fracture. In month N, a member receives the refund from month N−3.
- All of a member's queued refunds are released when that member exits, or when the community recovers.
- Defectors receive all their funds immediately.
- Paid-invalid members cannot withdraw until the contentious period ends.

**Member actions**
- Stage 3: finalize, defect, or do nothing. Doing nothing finalizes (P3). The advance authorization is the pledge signed on joining; it survives uninstalling the app and cannot be revoked.
- Stage 1: pay manually or by app-sent autopay (P20). If autopay fails, the member becomes unpaid-invalid.

**Unpaid-invalid**
- One period's grace, outside fracture only (P17). The member may return unless their subgroup leader or the Advocate refuses.
- A second consecutive miss removes them.

**Pay-then-defect**
- Allowed. All of the defector's funds leave immediately.
- This creates defector shortfalls in both escrows.

**Multiple claims**
- Claimants split one period's CR equally.

**CR changes**
- Only the secretary signs. There is no voting on-chain.
- Timing: see P5. The new CR applies to this month-end's premiums if no claim is approved; otherwise there is an 18-day delay and it applies to next month-end's premiums.
- Only a fracture can stop a signed change.

**Graceful exit**
- The member's subgroup must stay at 4–7 members.
- Timing: see P14. The 15-day notice is superseded by the reorg deadline.
- The member keeps the right to claim for their final period, and their pledge still applies.

**Roles**
- The Advocate adds and removes members.
- Regrouping needs the receiving subgroup leader's approval, signed on-chain, and takes effect the next premium period (P1).
- The secretary whitelists claims, changes the CR and injects funds.

**Terms**
- "Quit" means any non-graceful exit. "Leave" is merged into it (provisional).
- Termination handles funds like a quit but is not the same status.

**Rationale**
- Fracture hostility is the penalty. The protocol should be harsh but legible (Addendum A).

## Candidate rules awaiting confirmation

1. ~~Silence pays; there is no third option.~~ **Confirmed as P3.**
2. Hostility falls on staying, never on leaving.
3. ~~Debts before exit.~~ **Confirmed as P13.**
4. ~~No race.~~ **Confirmed as P6.**
5. ~~Last month's claim is funded before next month's coverage.~~ **Confirmed as P2.**
6. One CR per period, however many claims (already decided).
7. ~~One selfish defector can never fracture.~~ **Superseded by P10:** the minimum is three subgroups, for which the owner gave no other reason.
8. ~~12% denominator.~~ **Confirmed as P9:** members covered in the claim's period.
9. ~~Secretary has no discretion.~~ **Confirmed as P5.**
10. ~~Notice counting.~~ **Superseded by P14.**
- **Stray tokens: settled by P23.**
- ~~Can outside money substitute for consensus?~~ **Answered as P8.** No; money cures shortfalls, and the on-chain record exposes a secretary who carries a community.

## New items found in StepFun's final package (Dec 3)

- ~~**Collision of two rules.**~~ **Resolved by P1.** Paid-invalid members do not fund next month's escrow. StepFun's T08 must change.
- ~~**T08 fills next month's escrow before the claim (IC-05).**~~ **Reversed by P2.**
- ~~**Rounding can end a calm community.**~~ **Forbidden by P4.** In T15 and T16, a 10-unit floor-rounding residue terminates a community with no contention when the secretary doesn't inject.
- ~~**Revocation now only changes the record.**~~ **A09 is dropped (P3).** An abstainer's premium can no longer be refunded around the claimant, so revoking auto-finalize changes only the record label (ABSTAINED).
- ~~**Shared secretary/Advocate made a hard rule.**~~ **Reversed by P11.** StepFun allows it only at 12–24 members. The owner said "conceivable," and the Roles document says separation is "preferred."
- **Inconsistencies between documents:**
  - D-02 is open in the spec and decisions documents but settled in the UI document.
  - The UI document keeps the old scope for revoking auto-finalize.
  - Error codes differ: BAD_ADDRESS vs ROLE_SHARING_FORBIDDEN.
  - Creating a subgroup during fracture is allowed in the spec but forbidden in the matrix and UI documents. **P12 settles this as allowed.**
- ~~**24-hour pay-then-defect deadline.**~~ **Removed (P19).** The owner did not state it.

## Harvested from older documents (Dec 3): candidates, unconfirmed

Sources: `TandaPay_secretary_successor.md` (newer) and `Official_TandaPay_Smart_Contract_Specification.md` (older, Kevin, 5/31). Where the two disagree, the newer document's values are used by default.

**Line of succession**
- One secretary plus ranked successors, defined before initialization can succeed (contract-enforced). **At least 2 successors (P22); more are allowed.**
- If a successor leaves, or the community grows past 35 without 6 successors, the contract issues a warning only; normal operation continues.
- Only subgroup leaders or members of the secretary's own subgroup are eligible as successors (UI-enforced).
- **Smooth hand-off:** the outgoing and incoming secretary both sign within 24 hours. Allowed at any time.
- **One-sided hand-off:** if only the outgoing secretary signs within 24 hours, the highest-ranked successor becomes secretary (contract-enforced).
- **Emergency hand-off:** two successors sign within a short window, naming the same successor. If they name different successors, the highest-ranked successor takes over.
  - Allowed only from the 16th to the 26th of the month, so the new secretary can act before premiums are calculated.
  - Once per period.
  - The two signatures must come within **24 hours** of each other (confirmed).
- A replaced secretary takes the vacated place in the line of succession (older document).

**Enforcement layering (newer document), confirmed as P15:** unless specified otherwise, restrictions are enforced by the UI. The contract accepts any transaction the UI would prevent, if someone signs it manually.

**Joining:** ~~a joiner who needs a setup month keeps the money in their own wallet~~. **Superseded by the owner's Dec 2 answer:** a newcomer who cannot pay in full may pay into savings for one month without coverage. Savings are never debited for an uncovered period (P1). The savings-only amount (1.1× or 1.2×) remains open.

**Reorg mechanics (newer document)**
- Request by the 15th; confirmations before premiums are calculated (day −3).
- The contract checks 4–7 after each reorg.
- If a reorg fails within one period, the member must rejoin as a new member.

**Whitelisting:** the older document's days 4–15 window is **rejected; days 1–15 are kept (P18).** The 36-day incident limit is an app norm (P21).

**Obsolete under current rules**
- Secretary "adds a 31st day": periods are now calendar months.
- Secretary "divides shortfall": debits are now automatic.
- Defector refunds on day 4: defectors are now paid immediately.
- Too-small subgroups kicked: they become paid-invalid instead.

**Open conflicts with the principles**
- ~~Manual collapse and its cancellation.~~ **Dropped (P16).**
- ~~Grace during a fracture.~~ **No grace (P17).**

## 2026-12-07 — Gas-bounded redesign owner amendments

Source: `Gas-Redesign-2026-12-07/STEPFUN-INSTRUCTION-GAS-BOUNDED-REDESIGN.md`, section 1; detailed provenance in `docs/spec/authorities/OWNER-GAS-BOUNDED-2026-12-07.md`.

- Joshua confirmed **“Yes, I approved all of those”** for at most three unique claimants per funding period, upward savings-debit rounding with escrow-held excess, and exact-or-revert premiums with automatic available-refund credit.
- Joshua selected **“Only the claimant may trigger their own payment”**. Claimant-only pull replaces permissionless atomic all-awards payout; entitlement does not expire.
- Joshua clarified **“the primary escrows MUST NEVER fall below target because of a rounding error”** and **“There is no penalty for a savings acct to fall below target, that shortfall to savings is simply added to next month's premiums.”** Both-escrow safety overrides upward rounding at the boundary; exact deterministic allocation is the fallback.
- Retained: 70/17 lifetime limits; 36-day app/charter norm without on-chain age rejection or one-roll-only expiry; private amendments and immutable final reviewed bundle; silence finalization; Stage 3 defection and same-transaction own-fund payout; frozen fracture denominator; two savings checks; claim-primary priority; 24h/72h cures; subgroup validity; effective-period structure; succession; no manual collapse.
- Technical implementation decisions (bounded jobs, terminal aggregate credits, canonical adapter matching) are implementation choices, not separately attributed owner quotations.
