# TandaPay Governing Principles

**Owner:** Joshua (TandaPay inventor) · **Compiled:** December 3, 2026 · **For:** StepFun, as the top authority for revising the TandaPay specification package

This document states the principles that govern every other TandaPay rule. Where any specification, trace, matrix, UI flow or implementation choice conflicts with this document, this document wins. Next in authority comes the owner record in `TandaPay-Architecture-Answers-StepFun.md`, and then the older sources.

Everything here was stated or confirmed by the owner, except:
- items marked **RD** are Claude's readings that the owner has not yet confirmed;
- items marked **E** are open edge cases.

Not every edge case follows cleanly from these principles. Edge cases are exceptions to normal operation, so expect a few to need an owner ruling.

---

## 1. Foundations

**Assumptions**
- **FA-1.** Charters and pledges are effective governance.
- **FA-2.** A conscientious minority always exists.
- **FA-3.** A large enough minority forces a colluding community to collapse.
- **FA-4.** The collapse threshold lies between 18% and 27%. The Parable describes the range:
  - below about 15%, collapse is unlikely;
  - above 21%, it is increasingly likely;
  - above 25%, it is virtually guaranteed.

**Design rules**
- **DR-1.** Reward consensus on real facts.
- **DR-2.** Punish collusion.
- **DR-3.** Fracture is the proxy for detecting collusion.
- **DR-4.** Be maximally friendly when there is no contention.
- **DR-5.** Be maximally hostile under contention, but not so hostile that a 13% loss guarantees collapse.

**Rationale.** Hostility during a fracture is the penalty, not a defect. The protocol should be harsh but legible.

---

## 2. Governing principles

### Signals

**GP-01. Silence keeps the pledge.**
- Inaction always counts as keeping the pledge. Only an affirmative act, defection, withdraws from it.
- When the finalize window closes, every member who was covered for the claim's period and has not defected has finalized.
- There is no abstain option and no way to revoke auto-finalization.
- The advance authorization the owner described is the pledge each member signs on joining. It survives uninstalling the app and needs no action in any period.
- Inaction is individual carelessness, such as a lost phone or lost keys. It carries no signal.

**GP-02. Defection is the contention signal, and it happens only in the finalize window.**
- A member can defect only during the 3-day finalize window (Stage 3), never before or after it.
- A pay-then-defect member pays in the premium window and defects in the following finalize window.
- There is no other deadline for defection.

**GP-03. Fracture measures defection against a claim.**
- **Numerator:** members who defected against a claim in the period, counted once each across all claims.
- **Denominator:** members covered for the claim's period, meaning members of valid subgroups whose premiums funded the escrow paying the claimant.
- **Threshold:** fracture begins at 12% or more.
- Members who finalized never count toward the threshold, whatever their status (paid-invalid and unpaid-invalid included).

**GP-04. Fracture is hostile, but leaving stays open.**
- During a fracture:
  - no new members join;
  - the CR cannot change, and a pending change does not take effect;
  - refunds are queued, so in month N a member receives month N−3's refund;
  - missing a premium counts as leaving, with no grace period.
- Existing members may still regroup or form new subgroups. Changes take effect the next period.
- **Recovery:** three consecutive periods with no defections and no quits. A member going unpaid-invalid counts as a quit. Graceful exits and paid-invalid status do not reset the count.
- On recovery, all queued refunds are released.

### Money

**GP-05. Liability follows coverage.**
- A member not covered in a period SHALL NOT pay toward that period. The gap becomes a shortfall.
- The community covers subgroups, never individual members. A member without a valid subgroup has no coverage. A member's grievance is evaluated and can become a whitelisted claim.
- An uncovered member's savings are never debited for that period.

**GP-06. Promises already made come first.**
- The escrow paying the claimant is cured before next month's escrow, always.
- The two emergency windows are deliberately asymmetric:
  - **Claim emergency: 72 hours, lenient.** The community gets as much time as possible to keep a promise already made.
  - **Premium emergency: 24 hours, harsh.** A community that failed to reach consensus cannot be trusted with the next claimant, so fast termination limits the harm.

**GP-07. Shortfalls come only from people.**
- A shortfall means a person withdrew, through defection or nonpayment. Nonpayment is a loss of confidence.
- The protocol must never create a shortfall itself:
  - premiums round up;
  - any excess stays in the escrow and is returned with it;
  - rounding, timing and execution order never produce a shortfall.
- A lost device or key is the member's failure, not the protocol's.

**GP-08. Two shortfall checks, no race.**
- There are exactly two shortfall checks:
  - **Check 1, at premium-window close:** next month's escrow only.
  - **Check 2, at finalize-window close:** both escrows.
- Each check first cures what it can from savings:
  - **Defector shortfall:** first the defector's remaining subgroup members who are covered for that escrow's period, then all members covered for that period, community-wide.
  - **Unpaid-invalid and paid-invalid shortfalls:** members covered for that period, community-wide.
- Only what savings cannot cover opens an emergency window (GP-06).
- Nothing is debited between checks. The order in which members act within a window never changes anyone's outcome.
- A member's own sequence of actions still matters. For example, they may become unpaid-invalid and then defect, or pay and then defect.

**GP-09. Secretary money cures shortfalls; it is not consensus.**
- The secretary must cure any shortfall that savings cannot, or the community terminates. The secretary cannot levy an in-protocol charge, but may raise money outside the protocol.
- The secretary may inject only inside an emergency window. There is no prefunding.
- Every injection is visible on-chain. A secretary who carries a community on their own suggests its members may be only proxies for the secretary's will.
- Consensus is the record that the community worked through claim validation together. Money cannot substitute for it.

**GP-10. Leavers wait for final debits; defectors do not.**
- Defectors receive all their funds immediately.
- Every other leaver receives their savings, and any queued refunds, once the debits for their last covered period are final. This covers quitting, graceful exit, removal, and termination, where funds are handled as if every member quit.
- Leaving never escapes a debt that staying would have paid.

**GP-11. Stray tokens never count.**
- The contract rejects transactions it does not recognize.
- Tokens that reach the contract anyway, such as a plain ERC-20 transfer, stay stranded. They never count toward an escrow, cure, refund or claim, even after termination.

### Structure

**GP-12. A community needs three valid subgroups, always.**
- A subgroup is valid when 4–7 of its members have paid at premium-window close.
- A community needs at least three valid subgroups to start and to continue. Since each needs at least 4 members, the minimum is 12 members.
- If fewer than three valid subgroups remain at premium-window close, the community terminates. No injection can prevent this.

**GP-13. Structural changes take effect next period.**
- These changes always take effect at a future premium period, never in the period they are requested:
  - moving a member to another subgroup;
  - creating a new subgroup;
  - removal of a member by the Advocate.
- Regrouping requires the receiving subgroup leader's approval, signed on-chain. The secretary and Advocate cannot override it.

**GP-14. A member can always leave.**
- Nothing blocks leaving. TandaPay is built to encourage members to leave once a community fractures.
- An exit is **graceful** only if the member's subgroup still has at least 4 members after the departure. Reorgs completed before the next premium window count. Any other exit is a **quit**.
- **No claim in the present period:** the member may exit gracefully before the premium window opens. They pay no further premium and take their savings.
- **A claim in the present period:** the member's savings stay until it is settled. The member finalizes, or defects if they believe the claim is invalid.
- A graceful exiter leaves behind the premium for the current period, in which they are still covered. They keep the right to claim for that period, and their pledge still applies.
- A graceful exit can always be requested if there is time to reorg the subgroup before the next premium window. Secretaries should always honor such requests; this is an app norm.

**GP-15. Nonpayment.**
- **Outside a fracture:** a member who misses a premium becomes unpaid-invalid, with one period's grace. They may return by paying next period unless the receiving subgroup leader or the Advocate refuses. A second consecutive miss removes them as a quit.
- **During a fracture:** the first miss is a quit (GP-04).
- **Autopay:** the app signs and sends the premium payment from the member's own device. Transactions are not pre-signed or executed by third parties. Autopay works only when all of these hold:
  1. the app is configured on a device;
  2. the device is online;
  3. the wallet holds enough to pay;
  4. autopay is enabled.

  A failed autopay counts as nonpayment. TandaPay is not for communities with no technical skill.

### Authority

**GP-16. The contract enforces money, deadlines and structure; the app enforces norms.**
- Unless stated otherwise, restrictions live in the app. The contract accepts a transaction the app would block if someone signs it by hand.
- The contract always enforces:
  - money (savings and escrows);
  - deadlines;
  - validity of coverage;
  - subgroup structure: which member belongs to which subgroup, sizes of 4–7, and the three-subgroup minimum.
- App norms include voting, honoring graceful exits, successor eligibility, and the 36-day incident limit. Bypassing a norm is visible on-chain, not blocked.
- No voting is ever recorded on-chain. Votes held in the app have no on-chain value.
- TandaPay cannot remedy willful disregard of the pledge. Members are expected to recognize flagrant charter violations from the on-chain record.

**GP-17. One secretary, with bounded powers.**
- There is only ever one secretary.
- The secretary alone:
  - whitelists claims, on days 1–15;
  - changes the CR (GP-18);
  - injects funds, only in emergency windows.
- The secretary may whitelist a claim on which they are a claimant. The app warns members, and the charter should require the secretary to consult the other subgroup leaders first.
- The secretary cannot:
  - change the architecture, such as deadlines or shortfall mechanics;
  - cancel a signed CR change;
  - end the community.

**GP-18. CR changes.**
- Only when the community is not fractured.
- Signed from day 16 until the premium window opens.
- **No claim whitelisted in the present period:** applies to this month-end's premiums.
- **A claim whitelisted:** applies to next month-end's premiums. That is at least 18 days, so any defections show first.
- Only a fracture can stop a signed change.

**GP-19. The Advocate role may be held by the secretary.**
- The secretary or someone else may hold the role, at any community size.
- The Advocate admits and removes members. Ideally they also manage:
  - new members;
  - internal disputes not related to claims, with subgroup leaders having final authority;
  - reorgs, with the receiving subgroup leader having final authority;
  - advocacy for a claimant outside the community.

**GP-20. Succession.**
- At least 2 ranked successors must be named before the first covered period. More are allowed.
- **Smooth hand-off:** the outgoing secretary and the nominee both sign within 24 hours.
- **One-sided hand-off:** if the nominee does not accept within 24 hours, the top-ranked successor becomes secretary.
- **Emergency hand-off:**
  - two successors sign within 24 hours of each other, naming the same successor;
  - allowed only on days 16–26, once per period;
  - if the two name different successors, the top-ranked successor takes over.
- **Automatic succession:** when the secretary's exit of any kind takes effect, the top-ranked successor becomes secretary at that moment. The contract enforces this as structure.

**GP-21. Termination.**
- There are exactly two triggers:
  1. a shortfall still uncured when its emergency window ends;
  2. fewer than three valid subgroups at premium-window close.
- There is no manual collapse.
- Losing 50% of members is a rule of thumb, not a trigger. A community that far gone is almost certainly doomed anyway.
- Termination is permanent. Funds are handled as if every member quit, and the claimant keeps everything already finalized toward the claim.

**GP-22. Deployment is delegated.**
- An agentic deployer is required; humans do not deploy communities by hand.
- The deployer handles initialization mechanics, the time zone, and how a community starts.
- The spec states only the preconditions:
  - three valid subgroups;
  - a CR set;
  - at least two successors.

---

## 3. Parameters

| Item | Value |
|---|---|
| Period | One calendar month, in the deployer-set time zone. Stage 1 (premiums) is the last 3 days of the prior month. Stage 2 is the month itself: days 1–15 for whitelisting, day 16 onward for evaluation and CR signing. Stage 3 (finalize or defect) is the first 3 days of the next month. |
| Escrows | Two overlapping escrows, with a 6-day overlap |
| Normal refunds | Available from the start of day 4 |
| Fracture refunds | Month N releases month N−3. A member's queue is released on exit (after final debits) or at recovery. |
| Savings target | 1.2 × the premium at the time the CR was last set. Departures do not change it. |
| Required payment | Premium, rounded up, plus the top-up to the savings target. Underpayment is refunded in full and counts as unpaid. Overpayment is refunded. |
| Newcomer | Full premium plus full savings in the premium window means covered that period. Otherwise one savings-only month without coverage (amount: see E-4). |
| Emergency windows | Premium: 24 hours. Claim: 72 hours. |
| Fracture threshold | 12% or more (GP-03) |
| Recovery | 3 consecutive stable periods |
| Subgroup | 4–7 members |
| Community | At least 3 valid subgroups |
| Multiple claims | Claimants split one period's CR equally |
| Successors | At least 2 |
| Emergency hand-off | Two successors, within 24 hours of each other, days 16–26, once per period |

---

## 4. Claude's readings not yet confirmed by the owner (RD)

- **RD-1.** Secretary injection has no cap; transparency is the safeguard. Injected money cannot make an invalid subgroup valid, and cannot pay a claim that was not whitelisted.
- **RD-2.** The old "15 days' notice" for graceful exit is really the reorg deadline. A member whose departure needs a reorg must ask in time for it to complete before the premium window. The successor document sets reorg requests by the 15th.
- **RD-3.** "6 successors above 35 members" is guidance for the app, not a contract rule.
- **RD-4.** These succession details come from the owner's successor document and were not contradicted when reviewed:
  - one-sided hand-off;
  - the top-ranked successor taking over when emergency nominations differ;
  - days 16–26 and once per period for an emergency hand-off.

  From the older spec, unconfirmed: a replaced secretary takes the vacated place in the line of succession.

## 5. Open edge cases (E)

Each comes with a suggested reading. StepFun may implement the suggestion and mark it provisional.

- **E-1. Premium-side termination during a claim halt.**
  - **Case:** at finalize-window close, both escrows are short. Next month's 24-hour window ends with its escrow still short, while the claim's 72-hour window is still open.
  - *Suggested (GP-06):* the claim keeps its full 72 hours. Termination settlement waits for the claim window to resolve.
- **E-2. Paid-invalid premiums during a fracture.**
  - **Case:** the held premium of a paid-invalid member is released when the contentious period ends. Should it then also enter the N−3 fracture queue?
  - *Suggested (GP-05):* no queue. It is a premium for a period without coverage.
- **E-3. Pay-then-defect that leaves fewer than three valid subgroups for next month.**
  - **Case:** the three-subgroup check runs at premium-window close, but this defection happens later.
  - *Suggested:* repeat the check at finalize-window close, which is the second shortfall check (GP-08).
- **E-4. Newcomer savings-only month.**
  - **Case:** should the newcomer pay 1.1× (StepFun's IC-01) or the full 1.2×?
  - *Suggested:* keep IC-01 unless the owner says otherwise.
