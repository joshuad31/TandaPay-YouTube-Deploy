# TandaPay Decisions and Coverage Audit

**Status:** documentation complete for covered portions; **not implementation-final** because `D-01`, `D-02`, and the owner-settled value for `D-03` remain open. No implementation, verifier CLI, build, or test run was required or performed for this documentation task.  
**Governing inputs:** owner answers dated December 2–3, 2026 and the subsequent settled pay-then-defect correction.  
**Companions:** [canonical specification](TANDAPAY-COMPLETE-SPECIFICATION.md), [transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md), [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md), [worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md). Final reconciliation covers A01–A32, direct canonical `R01`–`R10` reads, UI-only `U11`–`U14` labels, T01–T17, explicit D-01–D-03 handling, and the corrected A01, A06, A17, A13/A15, A22, role-overlap, A32, and IC-04 rules.

## 1. Source registry and authority

Authority order: `[OD]`/`[PTD]` → `[A1]`–`[A5]` → `[S1]` → `[D1]`–`[D3]` → `[S9]`. `[P03]` and this matrix consolidate the governing policy; `[SPEC]` is the architectural baseline, not authority over owner answers. `[P03R1]`, `[P02]`, and archived code are not governing architecture. AI syntheses are not primary evidence.

| ID | Exact source identity | Date | Exact locators used |
|---|---|---|---|
| `[OD]` | `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`, *TandaPay Architecture: Authoritative Answers* | Dec 2–3, 2026, America/Chicago | Source register lines 18–37; corrected baseline 45–62; §1 timing 66–108; §2 savings 112–149; §3 shortfall 153–201; §4 injection 205–237; §5 refunds 241–280; §6 fracture 284–324; §7 termination 328–371; §8 authorization 375–416; §9 CR 420–454; §10 graceful exit 458–503; §11 terminology 507–549; contradiction matrix 565–599; settled rules 602–638; unresolved 642–670 |
| `[PTD]` | `/home/sandbox/workspaces/TandaPay All/tandapay-core/HANDOFF.md`, *TandaPay Successor Handoff* | Prepared Dec 2, 2026; contains subsequent correction | §6 lines 113–183; §7 “Latest owner decision: pay-then-defect” lines 185–198; §8 lines 200–235; pitfalls 276–289 |
| `[INS]` | `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md` | Undated standing instruction | §§1–10, especially interaction inventory 15–33, 14-part contract 35–54, outbound 56–62, UI 64–81, time 83–89, accounting 91–99, traces 101–119, decisions 121–131, completion 145–159 |
| `[P03]` | `docs/TP-P0.3-ARCHITECTURE.md`, owner-decision revision | Undated; governing baseline | §§3–15 lines 36–310; §17 lines 336–356 expressly resolves former pay-then-defect open item |
| `[SPEC]` | `docs/TANDAPAY-COMPLETE-SPECIFICATION.md` | Undated consolidated draft | §§6–20 behavior; §29 O-01–O-40 lines 1692–1737; §30 lines 1739–1763; §32 traceability 1820–1836 |
| `[P03R1]` | `docs/TP-P0.3-ARCHITECTURE-R1.md` | Undated; superseded | §§11–12 90-day model and §14 resolution table; retained only to identify superseded rules |
| `[P02]` | `docs/TP-P0.2.md` | Undated experimental pilot | Included/excluded and accounting; fixed 36-day/one-escrow model not used |
| `[A1]` | `Claim_validation_section_only.docx`; local extract `/tmp/charters-new-extracted/Claim validation section only.docx.md` | Created/modified Mar 9, 2025 | TPTR “Critical Process Windows” lines 114–124; notes 126–138; “Protocol Behavior During Period Transitions” 140–150 |
| `[A2]` | `simplified_claim_filing_process.docx`; local extract of same name | Created Apr 24, modified Apr 25, 2025 | “Stages of Claim Processing” lines 3–20; filing 30–80; validation 84–142; vibe-check 166–182 |
| `[A3]` | `Module_1_Roles_and_Responsiblities.docx`; local extract of same name | No file date; Drive revisions Mar–Apr 2025 | Secretary 3–62; Advocate 64–122; subgroup leader 178–236; dispute quorum 352–409; cross-role checklist 411–447 |
| `[A4]` | `New_definitions_short.docx`; local extract `New definitions (short).docx.md` | No file date; Drive revisions Mar–Apr 2025 | Claim awards 9–21; consensus 29–37; zero reserve 66–103 |
| `[A5]` | `TandaPay_Technical_Description.docx`; local extract of same name | No file date | “TandaPay vs. Tribunal” 105–137; consensus/resolution 127–137 |
| `[D1]` | `first_five_diagrams.png`, Lucid “First 5 Diagrams”; transcription `/tmp/lucid-text-extract.txt` | Authoring date unknown | Page 0_0; shortfall nodes 65–67; 50% correction 91; exit nodes 103–137; injection 140–170; payment nodes 172–185 |
| `[D2]` | `payments_interpretation.png`, Lucid “Payments Interpretation”; same transcription | Authoring date unknown | Page kO.iM5SdBa89; refund notes 191–227; three-period recovery 221; auto-finalize/defect note 227 |
| `[D3]` | `community_dynamics.png`, Lucid “Community Dynamics Illustrated”; same transcription | Authoring date unknown | Page _c9iPeadhqxK begins line 230; worked example cited through `[OD]` §3 lines 177–180 and `[P03]` §16 lines 312–334 |
| `[S1]` | *Official TandaPay Smart Contract Specification* | May 31, 2024 | Via `[OD]` source register line 30 and exact quotations in §§1–11; not re-read directly in this audit |
| `[S4]` | *TandaPay Smart Contract Spec Notes* | Jan 5, 2024 | Via `[OD]` line 31; graceful exit/no-shortfall quotation in §10 |
| `[S6]` | *TandaPay SCHEDULE architecture integration* | Mar 2024; modified Jul 30, 2025 | Via `[OD]` line 32; superseded timing/onboarding statements in §§1,2,9,10 |
| `[S8]` | *Smart Contract Planned Changes / Claimant Payout Relinquishment* | Aug 2024 | Via `[OD]` line 33; nonautomatic-time conflict in §1 |
| `[S9]` | Archived `TandaPay.sol` in GITHUB.zip; inspected local `/home/sandbox/workspaces/TandaPay All/GitHub References/tandapay-contract/src/TandaPay.sol` | ZIP entry Jul 30, 2025 | Function/line inventory in §3 below; implementation evidence only |
| `[SA]` | *Copy of Tandapay Security Audit and Change Review* | Oct 7, 2024 | Via `[OD]` line 35 and §7 termination-refund conflict |

## 2. Artifacts actually inspected

- Read in full: `[INS]`, `[HANDOFF]` (registered as `[PTD]`), `[OD]`, `[P03]`, `[P03R1]`, `[P02]`, `[SPEC]`, `[A1]`, `[A2]`, `[A3]`, `[A4]` extract, `[A5]` extract, Lucid transcription lines 1–240, `ITandaPay.sol`, `TandaPayEvents.sol`, `secretary.sol`, and `tandaPayFactory.sol`.
- Inspected `TandaPay.sol` lines 1–1137 and 1624–2037 directly, plus the complete declaration inventory for lines 1138–1623 (period extension, subgroup leaving, emergency methods, period advancement, status update, claim withdrawal); inspected charter extract `TandaPay Charter YouTube Communities v 1.0 (2).docx.md` lines 50–110.
- Final companion inspection: complete heading/ID inventory and policy-sensitive sections of the UI and trace documents; A01–A32, direct `R01`–`R10` read IDs, UI-only `U11`–`U14`, T01–T17, and D-01–D-03 were rechecked. This reconciliation records the corrected A01, A06, A17, A13/A15, A22, role-overlap, A32, and IC-04 rules in the matrix and this audit; companion prose is non-authoritative where it differs. There is no read-ID alias or renumbering layer.
- Not directly re-read: DOCX binaries, Lucid image binaries, `[S1]`,`[S4]`,`[S6]`,`[S8]`,`[SA]`; cited only through the owner record's verbatim quotations/provenance. `[D3]` arithmetic is cited through `[OD]` §3 and `[P03]` §16, not claimed as a fresh image transcription.
- Initial repository check: `git status --short` showed pre-existing modified `PROGRESS.md` and untracked documentation/HANDOFF/prompt; latest commit `a1fa8b75d5859a14cb6cc0d8198a706573395f5f` dated `2026-12-03T00:36:12+00:00`. That historical check did not edit any file.
- This reconciliation edited only `docs/TANDAPAY-TRANSACTION-MATRIX.md` and `docs/TANDAPAY-DECISIONS-AND-COVERAGE.md`; the canonical specification, UI, traces, and architectural baseline were read but not modified.

### 2.1 Archived external surface inspected

`TandaPay.sol` external/public state-changing functions: `addMemberToCommunity` (168), `createSubgroup` (196), `assignMemberToSubgroup` (211), `joinCommunity` (268), `initiateDefaultState` (309), `approveSubgroupAssignment` (343), `approveNewSubgroupMember` (390), `whitelistClaim` (488), `defectFromCommunity` (538), `payPremium` (622), `updateCoverageAmount` (730), `defineSecretarySuccessorList` (768), `handoverSecretaryRoleToSuccessor` (809), `acceptSecretaryRole` (843), `emergencySecretaryHandoff` (902), `injectFunds` (1009), `divideShortfall` (1066), `extendPeriodByOneDay` (1137), `leaveSubgroup` (1208), `beginEmergency` (1259), `emergencyWithdraw` (1274), `endEmergency` (1288), `advancePeriod` (1302), `updateMemberStatus` (1393), `withdrawClaimFund` (1444), `submitClaim` (1624), `issueRefund` (1671), `emergencyRefund` (1692), `withdrawRefund` (1785). Internal helpers: `_checkInjectionWindow` (1041), `_ensureClaimOccured` (1055), `removeMemberFromArray` (1191), `_issueRefund` (1727).

`secretary.sol`: public getters 33–61; internal `_checkSecretary` (64), `_transferSecretary` (70); constructor (22). `tandaPayFactory.sol`: `createCommunity(address)` (15), caller becomes secretary. These deployment mechanics are implementation evidence, not additional protocol rights.

Archived getters at `TandaPay.sol` 1806–2035 map to `R01`–`R10`: payment token, member/subgroup/claim/period counters, coverage/base premium, community state, subgroup, claim, claim IDs, defector IDs, member lookup, whitelist IDs, member info by address/ID, defected flag, period info, all-not-paid flag. `ITandaPay.sol` additionally declares stale names/manual-collapse/emergency methods; matrix §10 disposes of them rather than treating the interface as current authority.

## 3. Delegated implementation choices (not new owner questions)

These choices make the covered documentation executable without changing owner-approved rights, money flows, permissions, deadlines, or eligibility. They are normative for the matrix/traces but are implementation policy, not quotations from Joshua.

| ID | Choice | Evidence and compatibility rationale |
|---|---|---|
| `IC-01` | **1.2× and newcomer rounding.** `originalPremium=floor(CR/membershipAtCRSet)`, `savingsTarget=floor(6*originalPremium/5)`, initialization savings-only=`floor(11*originalPremium/10)`. Newcomer savings-only month uses 1.1×; full premium+1.2× gives immediate coverage. | `[OD]` §2 lines 115–143; `[D1]` lines 178–185; `[P03]` §5 lines 74–94. Floor preserves the rational multiplier in integer units. Newcomer 1.1× is delegated, not owner-settled. |
| `IC-02` | **Premium/allocation rounding.** Base premium=floor CR/valid members; aggregate floor residue remains a shortfall. Savings water-fill uses floor equal shares plus one to the lowest remainder IDs each round, capped at balance; remove drained members and repeat. Secretary covers final residual. Claim remainder units go to lowest claimant IDs. | `[OD]` §3 lines 167–168,175–176 (“Secretary covers remaining shortfalls”, “NO EXCEPTIONS”); `[P03]` §8 lines 162–164. Implements “drain, then equally divided” deterministically and matches the companion trace arithmetic. |
| `IC-03` | **Multiple claims.** One period CR is split equally across the frozen whitelisted claimant set, not a full CR per claim. At `T-S2B`, sort claim IDs, assign floor CR/n each, remainder units to lowest IDs. If CR<n, lowest IDs receive one unit and later claims zero. | `[OD]` §8 lines 389–398; `[A4]` lines 19,49–50,73; `[P03]` §7 line 138. `D-02` asks whether separate claim CRs are intended; this is provisional shared policy. |
| `IC-04` | **Termination/partial finalization/refund order.** Matrix §5.1 first reserves the entire remaining balance of an underfunded claim escrow as claim-owed potential finalized entitlement, including eligible contributions left unfinalized by revoked/absent auto-finalize. Finalized eligible weights apportion that balance among claims under the confirmed `D-02` profile; unfinalized contribution is included in the reserved balance, not mislabeled as finalized weight. If no positive finalized weight exists, the amount up to aggregate provisional awards remains unallocated potential claim entitlement and MUST NOT become a member refund. Surplus above awards returns pro rata, then savings, then unused injection against obligations; refunds are available credits paid by `A19`, oldest ID first. | `[OD]` §7 lines 339–353 and §5 lines 250–262; `[SPEC]` §§13.8,17.9,20.2. Preserves the owner rule that only defectors recover premiums from an escrow owing a claim, while avoiding partial funded-award payout or invented claimant priority. |
| `IC-05` | **Shortfall priority.** Current/Next premium escrow before LastMonth claim escrow; cause `DEFECTOR`→`UNPAID_INVALID`→`PAID_INVALID`; ascending creation ID. Later obligations see reduced savings. | `[OD]` §3 establishes cause liability, not cross-escrow priority; `[PTD]` §7 requires both PTD escrows cured. A deterministic order prevents double use of savings. |
| `IC-06` | **Signatures.** EIP-712 domain `name="TandaPay",version="1",chainId,verifyingContract`; typed structs bind action, member/role, period/claim/change, nonce, deadline, hashes and amounts. Direct calls use `msg.sender`; embedded signatures only for `A04`,`A07`,`A08`,`A27`. Nonces consume atomically. | `[SPEC]` §22 lines 1294–1305 requires domain/nonce/expiry/binding but leaves encoding open. EIP-712 is delegated. Leader signature + member acceptance preserves the receiving-leader veto without Advocate override. |
| `IC-07` | **Automatic time.** Half-open local-calendar windows; permissionless `A30` catch-up in matrix §2.4 order; reads expose pending effects. Cure periods use elapsed seconds; calendar boundaries local midnight. | `[OD]` §1 lines 75–89 and §6 lines 293–314; `[INS]` lines 31,83–89. Automatic behavior does not mean an ordinary contract signs its own transaction. |
| `IC-08` | **Role/key succession.** Basis `[S9]` successor/handover functions, corrected as matrix `A23`–`A29`: 2 successors for 12–35, 6 above 35, at least 2 below provisional 12; ordinary nominee accepts within 24h; emergency handoff needs two distinct valid-member nominations for the same listed successor within 24h/same period. Secretary sets Advocate; outgoing leader sets leader, secretary fallback after 7 inactive days; member key rotation requires old-key EIP-712. Role assignments are nonzero and distinct as authorities. The same address may be both secretary and Advocate only while current valid membership is 12–24 inclusive; below 12 or at 25+ the addresses must differ. `A01`,`A25`,`A26`, and `A28` enforce this on role assignment with `BAD_ADDRESS`. No role action during halt/freeze; no deadline reset. | `[A3]` lines 26–36,86–96,199–209; `[S9]` functions 768,809,843,902 and `secretary.sol` 70; `[P03]` §15 lines 301–310 settles the 12–24 overlap. Advocate/member-key mechanics are not fully specified, so the succession mechanics are delegated and never override the leader admission veto. |
| `IC-09` | **Refund order/push-pull.** Only defectors receive immediate push (`X05`). Other refunds are credits released by class/time and pulled by `A19`, oldest refund ID first. Paid-invalid hold ends after contentious-period settlement/defector debits. Graceful exit flushes that member's eligible queue; recovery changes only `QUEUED` refunds to `AVAILABLE`, leaving already `AVAILABLE`/`PAID` credits untouched; the total amount already `AVAILABLE` is unchanged by reprocessing, and total refund liability and ledger balances are unchanged. Quit/defect reset recovery but never queue age. During continued fracture, `T-Nminus3` matures a source-month tranche at day 1 of month N (April→July 1), not day 4. | `[OD]` §5 lines 244–262; §10 lines 467–472; `[PTD]` §6 lines 171–182. Pull avoids one failed recipient blocking all others and prevents double refund. |
| `IC-10` | **Secretary accounting/abandonment.** Injection is a non-refundable gift to a named shortfall/escrow, not savings, debt, equity, or premium. Exact residual only; over-injection reverts. Absence/refusal does not extend deadline; `A31` follows expiry. Unused injection on termination offsets obligations and creates no repayment claim. | `[OD]` §4 lines 207–237; §7 lines 331–353; `[D1]` lines 146,162–163. Gift treatment avoids double-counting assets and liabilities and invents no rescue obligation. |
| `IC-11` | **Evidence/charter.** Store evidence hash/version and claimant commitment; bodies, redaction, write-up, retention and vibe-check remain off-chain. Initialization binds charter hash; no amendment transaction in this release. | `[OD]` §8 lines 388–390; `[A1]` lines 126–138; `[A2]` lines 96–114; `[SPEC]` §§13,24.12,33. Keeps disputed majority/supermajority procedure out of contract voting. |
| `IC-12` | **CR cancellation.** `A22` lets the secretary cancel a pending change while `D/F` with no overlay only before `effectiveAt`; fracture at effectiveness also cancels. Lazy sync runs first, so at `effectiveAt` the change is already applied or fracture-cancelled and `A22` cannot overlay it. This is an explicit implementation choice despite old “only fracture” language. | `[OD]` §9 lines 423–437 supports delay/fracture veto, not explicit cancellation; `[S9]` `updateCoverageAmount` 730 has none. Pre-effectiveness cancellation changes no accrued right and avoids stale instructions. |
| `IC-13` | **Gas/reorgs/UI finality.** Any relayer/keeper may pay gas for permissionless triggers; UI uses configurable confirmation depth and reorg-aware indexing. Sponsorship has no protocol authority. | `[INS]` lines 31,74,131; no owner gas rule. Confirmation depth is deployment/UI policy. |

## 4. Genuine owner questions

Only these three questions require the owner. They are not silently treated as settled. The matrix uses the stated provisional/implementation policy so independent flows remain calculable, but affected traces are conditional.

### D-01 — Fracture denominator

**Smallest question:** Should “at least 12% of members defect in a period, across all claims” divide by (a) all initial members admitted to the community, (b) current active members at the start of Stage 3, or (c) members valid/covered for the incident period at Stage 3 close?

- **Affected:** `A13`,`A14`,`A15`,`A30`,`A32`; `R01`,`R03`,`R06`; `F-A13`,`F-A15`,`F-A32`; `T04`,`T05`,`T07`,`T11`,`T12`.
- **Evidence:** `[OD]` §6 lines 286–315 fixes ≥12%, per period across all claims, but explicitly leaves denominator unresolved. `[OD]` line 649 asks whether it is members at start of Stage 3. `[S9]` `defectFromCommunity` lines 589–600 uses cumulative all-time `memberId` and `>` rather than owner `≥`; that implementation is not authority.
- **Alternatives already supported:** initial members matches archived code; start-of-Stage-3 active members matches the owner's own suggested clarification; valid-at-close matches coverage/liability language in `[OD]` §11 lines 513–518.
- **Current documentation policy:** none is represented as approved. Traces must show the numerator and all three denominator outcomes where they differ; UI displays “fracture threshold pending owner decision” rather than a guaranteed yes/no. Exact comparator is settled: `defectorCount * 100 >= denominator * 12`, integer arithmetic.

### D-02 — Multiple whitelisted claims and funding

**Smallest question:** When several claims are whitelisted in one period, is there (a) one period CR split among all claims, or (b) a separate full CR funding obligation for each whitelisted claim?

- **Affected:** `A11`,`A15`,`A20`,`T-S2B`; `R04`,`R06`; `F-A11`,`F-A15`,`F-A20`; `T11`,`T16`.
- **Evidence for one split CR:** `[OD]` §8 lines 389–398 says the claimant receives total premiums divided by number of claimants; `[A4]` lines 19,49–50,73 says all awards equal the CR and multiple claims divide it; `[P03]` §7 line 138 and `[PTD]` §6 line 153 say multiple claimants split the period CR equally.
- **Evidence creating ambiguity:** `[A4]` line 52 says all whitelisted claims are guaranteed paid in full; `[A4]` lines 49–50 can be read as each claim receiving the CR. `[OD]` §6 line 299 says the protocol cannot discern which claim was invalid when two are approved, which bears on multiple claim settlement.
- **Impact:** option (a) needs one shared LastMonth claim escrow with split awards; option (b) needs separate full-CR obligations/escrows or an explicit aggregate `claimCount * CR` requirement, new shortfall rules, and changed payout priority. It is not a rounding detail.
- **Current documentation policy:** `IC-03` uses one split CR as the strongest direct evidence, but `T11` labels outcomes conditional and must not claim owner settlement.

### D-03 — Minimum community size and initiation

**Smallest question:** Must a community initialize with at least 12 members in three valid subgroups of four, or may smaller/larger subgroup configurations initiate?

- **Affected:** `A01`,`A02`,`A03`,`A04`,`A05`; `R01`,`R05`; corresponding flows; `T01`,`T06`,`T15`.
- **Evidence:** `[OD]` unresolved item 3, lines 648 and 670: owner said “I believe” 12 members/three groups of four. `[S9]` `initiateDefaultState` lines 316–327 enforces `memberId>=12`, `subGroupId>=3`, first three groups ≥4. `[A3]` lines 366,436 says every community has at least three subgroups but does not settle a 12-person minimum.
- **Current implementation choice:** provisionally enforce a complete 12-member founding snapshot and three accepted subgroups of four at `A01`. `A01` rejects empty or incomplete snapshots; there is no empty bootstrap path, and `A02`–`A05` operate only after initialization for maintenance/reorganization, not founding-roster construction. This size is **not owner-settled** and must be configurable/flagged until answered. It does not alter the settled 4–7 valid subgroup rule. The explicit nonzero `deployerAgent` must be the `A01` caller and is stored immutably.

## 5. Original O-01–O-40 disposition

Every original item from `[SPEC]` §29 is classified exactly once. “Answered” means the owner/source record settles it; “implementation choice” points to §3; “owner unresolved” points to §4; “excluded” means no feature in this release.

| ID | Original area | Classification | Resolution / exact affected IDs |
|---|---|---|---|
| O-01 | Quit versus leave | Implementation choice | Merge “leave” into quit for contract state; preserve historical label in events only. `[OD]` §11 lines 516–517; `A18`, `T07`. |
| O-02 | Minimum size | Owner unresolved | `D-03`; provisional 12/three groups of four. `A01`–`A05`. |
| O-03 | Fracture denominator | Owner unresolved | `D-01`; comparator settled, denominator not. `A13`,`A32`. |
| O-04 | Automatic savings debits | Implementation choice | Automatic in `A14`/`A15`; no secretary `divideShortfall` gate. `[OD]` §3 lines 171–176; `IC-02`. |
| O-05 | Insufficient equal share | Implementation choice | Deterministic water-fill redistributes uncovered equal share among remaining positive balances, then secretary. `IC-02`, `A14`,`A15`. |
| O-06 | Other termination routes | Excluded | Manual collapse, Emergency Defense Fund and zero-valid auto termination excluded; only overdue unmet CR. `[OD]` §7; `A31`. |
| O-07 | Graceful-exit mechanics | Implementation choice | Member self-signs; no ordinary acknowledgment. Notice may precede the final premium window if the premium is still payable; payment, subgroup validity, shortfall, and claim obligations are revalidated at effective exit after final Stage 3 settlement. Queued refunds and savings less valid debits release only on successful effectiveness. `[OD]` §10; `IC-09`, `A17`,`A19`. |
| O-08 | Newcomer savings-only amount | Implementation choice | 1.1× original premium under `IC-01`; full 1.2× plus premium for immediate coverage. `A06`. |
| O-09 | Subgroup-leader vibe-check | Answered | Charter/off-chain process only; not contract authorization or validity voting. `[OD]` §8 lines 388–390; `IC-11`, `A11`. |
| O-10 | Assignment signature | Implementation choice | Receiving leader EIP-712 approval `A04`, member acceptance `A05`; Advocate cannot override. `IC-06`. |
| O-11 | Automatic time implementation | Implementation choice | Permissionless `A30` materializes due transitions in canonical order; reads expose pending state. `IC-07`. |
| O-12 | Integer rounding | Implementation choice | `IC-01`,`IC-02`; floor original/base/target, water-fill savings, secretary residual. `A01`,`A06`,`A14`,`A15`. |
| O-13 | Role replacement | Implementation choice | `A23`–`A29`, based on `[A3]` succession and `[S9]` functions; `IC-08`. Authorized role assignments are nonzero and distinct; the same address may hold secretary and Advocate only while valid membership is 12–24 inclusive, enforced by `A01`,`A25`,`A26`, and `A28`. |
| O-14 | Key rotation | Implementation choice | `A27` old-key signed rotation; role changes `A28`,`A29`; `IC-06`,`IC-08`. |
| O-15 | Auto-finalize revocation | Implementation choice | `A09` allowed only in Stage 3 before explicit outcome/close; revocation does not itself defect. `A08`,`A09`,`A15`. |
| O-16 | Signature scheme | Implementation choice | EIP-712, domain/nonce/deadline/action binding; `IC-06`. |
| O-17 | Evidence availability | Implementation choice | Hash/version commitment on-chain; storage/redaction/retention off-chain. `IC-11`, `A10`,`A11`. |
| O-18 | Calendar oracle tolerance | Implementation choice | No post-hoc tolerance that reopens closed windows; chain timestamp + configured calendar, UI confirmation policy. `IC-07`,`IC-13`, `A30`. |
| O-19 | Halt interaction scope | Answered | Members do nothing until claimant paid; only secretary cures, plus reads/permissionless payout/time. Refund withdrawal is blocked during halt. `[OD]` §4 lines 216–223; matrix §9. |
| O-20 | Freeze interaction scope | Answered | Only secretary injection cures; no member business action; existing available refunds/read/time remain. `[OD]` §4 lines 215–220; matrix §9. |
| O-21 | Termination refund mechanics | Implementation choice | `IC-04`, matrix §5.1; reserve claim-owed potential finalized entitlement, including unfinalized contribution left in an underfunded claim escrow, then return only true surplus/non-claim credits. `A31`,`A19`,`A20`. |
| O-22 | Multiple claims | Owner unresolved | `D-02`; provisional one split CR under `IC-03`. `A11`,`A15`,`A20`. |
| O-23 | Claimant award rounding | Implementation choice | `IC-02`,`IC-03`; equal floor awards, residual units to lowest claimant IDs. `T-S2B`,`A20`. |
| O-24 | Partial finalization | Implementation choice | `IC-04`; finalized eligible weights apportion the termination reserve, while unfinalized contribution remaining in an underfunded claim escrow is included as potential finalized entitlement and is not refunded. No partial funded-award payout. `A12`,`A15`,`A20`,`A31`. |
| O-25 | Secretary injection accounting | Implementation choice | `IC-10`; obligation-specific non-refundable gift, no debt/equity/double count. `A16`,`A31`. |
| O-26 | Paid-invalid regrouping failure | Implementation choice | No coverage until accepted assignment and next on-time payment; may quit for remaining savings after hold/debits; no automatic clock reset merely for paid-invalid status. `[OD]` §11; `A04`,`A05`,`A18`. |
| O-27 | Unpaid-invalid refusal | Implementation choice | Receiving subgroup leader or Advocate may refuse recorded return; no on-chain appeal; second miss removes. `[OD]` §11 line 515; `A04`,`A14`. |
| O-28 | Subgroup leader abandonment | Implementation choice | `A29` replacement by outgoing leader or secretary after 7 inactive days; never bypasses receiving-leader approval. `IC-08`. |
| O-29 | Advocate abandonment | Implementation choice | Secretary may replace Advocate via `A28`; no admission while role vacant. `IC-08`. |
| O-30 | Secretary abandonment | Implementation choice | `IC-10`: absence/refusal never extends the owner-set deadline; role handover may change who can inject but cannot reset cure clocks; expiry invokes `A31`. `[OD]` §4 lines 207–223 settles termination, while abandonment handling is delegated. |
| O-31 | Emergency procedures | Excluded | No pause/migration/emergency enum/rescue transfer in this release. `A31` is deadline settlement, not emergency administration. |
| O-32 | Charter amendments | Implementation choice | Bind hash at `A01`; no amendment path in this release; a different charter requires a new community. `IC-11`. |
| O-33 | Federation/portability | Excluded | Explicitly outside contract/UI release. `[INS]` line 7. |
| O-34 | Privacy/identity | Implementation choice | Pseudonymous member keys; no claim of sybil resistance or legal identity; evidence hash only. `IC-11`, `R03`. |
| O-35 | Gas/sponsorship | Implementation choice | Relayers/keepers may sponsor permissionless calls; no authority granted. `IC-13`, `A30`. |
| O-36 | Cross-chain/finality | Implementation choice | Single-chain domain separator; UI confirmation/reorg policy, no cross-chain timestamps. `IC-06`,`IC-13`. |
| O-37 | Accounting of excess | Implementation choice | Excess is an immediately available refund credit, not queued merely because community is fractured; `X03` on `A19`. `A06`,`R08`. |
| O-38 | Refund flush ordering | Implementation choice | Selected obligations become available atomically; recovery changes only `QUEUED` credits and never re-releases already `AVAILABLE`/`PAID` credits. Withdrawal pays oldest refund ID first. `IC-09`, `A19`,`A32`. |
| O-39 | Defector refund ordering | Implementation choice | `X05` pays defector first, then affected escrows/savings compute shortfalls in the same atomic `A13`. `[PTD]` §7; matrix `A13`,`X05`. |
| O-40 | Shortfall ordering | Implementation choice | `IC-05` escrow/cause/creation priority; no duplicate savings consumption. `A14`,`A15`,`A16`. |

### 5.1 Explicitly excluded mechanisms

Federation; manual secretary collapse; Emergency Defense Fund; zero-valid-member automatic termination; 50% membership-loss termination; old fixed 90-day/36-day/30-day counters; contract-level voting; the `EMERGENCY` enum; permits; native asset support; arbitrary rescue/migration; partial claim payout. These are not pending questions. Their exclusion is recorded in matrix §10 and, for scope, `[INS]` line 7 and `[OD]` §§6–9.

### 5.2 Settled item that must not reopen

**Pay-then-defect is answered, not open.** A member may pay Stage 1 and defect in Stage 3; all funds including next premium are returned immediately; both affected escrows develop defector shortfalls using subgroup→community→secretary allocation; triggered paid-invalid refunds remain community-wide. The ≤24-hour PTD cure applies only when `A13` withdraws contributions from both the LastMonth claim escrow and the Next premium escrow; both shortfalls must cure or the community terminates. An ordinary `A13` that does not withdraw from both escrows uses the ordinary `A15` claim-halt deadline of `T-S3-close + 72h`, not a 24-hour PTD timer. Evidence: `[PTD]` §7 lines 185–198; `[P03]` §§8–9 lines 149–159,189–203 and §17 line 354. The older unresolved-item-1 text in `[OD]` lines 646,663 is superseded by this subsequent correction.

## 6. Requirement-to-source-to-interaction-to-UI-to-trace coverage

“Covered” means specified in these documentation artifacts, not implemented/tested. “Conditional” means an exact owner answer is still required for a unique protocol outcome; the affected alternative is isolated in §4.

| RQ | Requirement | Source locator | Interactions / reads / events | UI flow | Trace | Coverage |
|---|---|---|---|---|---|---|
| RQ01 | Initialize charter, zone, CR, explicit immutable deployer, roles and complete founding subgroup roster | `[OD]` §1; `[SPEC]` §6.2; `D-03` | `A01`–`A05`,`R01`,`R02`,`R03`,`R05`,`R09`,`E-A01` | `F-A01`–`F-A05` | `T01`,`T06`,`T15` | Conditional D-03; complete nonempty snapshot required, no empty bootstrap; explicit deployer must call; shared secretary/Advocate address allowed only at 12–24 members |
| RQ02 | Calendar Stage 1/2A/2B/3 and six-day overlap | `[OD]` §1 lines 66–108; `[A1]` 114–150 | `A30`,`R02`,`T-S1-close`,`T-ME`,`T-S2A/B`,`T-S3-close` | `F-A30` | `T01`,`T17` | Covered |
| RQ03 | Two escrows; immutable Current/Next/LastMonth obligations | `[OD]` §1 lines 75–91 | `A06`,`A14`,`A15`,`A20`,`R04`,`T-ME` | `F-A06`,`F-A14`,`F-A15`,`F-A20` | `T01`,`T02`,`T08` | Covered |
| RQ04 | Individual savings; fixed 1.2× original premium; first payment 1.1× | `[OD]` §2 lines 112–149; `[D1]` 178–185 | `A01`,`A06`,`A16`,`R03`,`X06`,`IC-01` | `F-A01`,`F-A06`,`F-A16` | `T01`,`T09` | Covered; newcomer amount delegated |
| RQ05 | Required payment, arbitrary positive amount with exact/under/over classification, and approval | `[OD]` §2 lines 119–121; corrected baseline 53 | `AP01`,`A06`,`A07`,`X01`,`X02`,`X03`,`R10`,`E-A06` | `F-A06`,`F-A07` | `T01`,`T02`,`T07`,`T09` | Covered; exact equality is not an A06 guard; zero reverts BAD_AMOUNT |
| RQ06 | Valid subgroup 4–7; leader approval; accept/reject | `[OD]` baseline 50; §11; `[A3]` 211–236 | `A02`–`A05`,`A29`,`R05`,`E-A02`–`E-A05` | `F-A02`–`F-A05`,`F-A29` | `T01`,`T06`,`T13` | Covered |
| RQ07 | Unpaid-invalid grace, return/refusal, second miss | `[OD]` baseline 52; §11 line 515 | `A04`,`A06`,`A14`,`A18`,`R03`,`E-A14` | `F-A04`,`F-A06`,`F-A14`,`F-A18` | `T07` | Covered |
| RQ08 | Paid-invalid refund hold, savings debits and regrouping | `[OD]` baseline 51; §5 lines 250–262; §11 line 514 | `A04`,`A05`,`A13`–`A19`,`R03`,`R08`,`E-A13`–`E-A19` | `F-A04`,`F-A05`,`F-A13`–`F-A19` | `T06`,`T08` | Covered |
| RQ09 | Advocate admission/removal and role authority | `[OD]` settled rule 28; `[A3]` 64–122 | `A03`,`A18`,`A28`,`R09`,`E-A03`,`E-A28` | `F-A03`,`F-A18`,`F-A28` | `T01`,`T15` | Covered; succession delegated |
| RQ10 | Claim filing commitment and eligibility | `[OD]` settled rule 31; `[A1]` 126–138 | `A10`,`R03`,`R06`,`E-A10` | `F-A10` | `T03`,`T11`,`T13` | Covered |
| RQ11 | Secretary-only whitelist; no contract vote/vibe-check | `[OD]` §8 lines 388–390; `[A3]` 54–62 | `A11`,`R06`,`R09`,`E-A11` | `F-A11` | `T03`,`T11` | Covered |
| RQ12 | Multiple whitelisted claims funding and awards | `[OD]` §8 lines 389–398; `[A4]` 19,49–52 | `A11`,`A15`,`A20`,`R04`,`R06`,`T-S2B`,`E-A20` | `F-A11`,`F-A15`,`F-A20` | `T11`,`T16` | Conditional D-02 |
| RQ13 | Explicit finalize, pre-authorized inaction, revocation | `[OD]` §8 lines 377–395 | `A08`,`A09`,`A12`,`A15`,`E-A08`,`E-A09`,`E-A12` | `F-A08`,`F-A09`,`F-A12`,`F-A15` | `T03`,`T15` | Covered; revocation delegated |
| RQ14 | Defection and settled pay-then-defect dual shortfall | `[PTD]` §7; `[P03]` §9 | `A13`,`A14`,`A15`,`A16`,`X05`,`X06`,`E-A13` | `F-A13`–`F-A16` | `T04`,`T05`,`T16` | Covered; ≤24h PTD only for dual-escrow withdrawal, ordinary defect uses A15 halt |
| RQ15 | Cause-specific savings allocation and exact CR | `[OD]` §3 lines 153–201 | `A14`,`A15`,`A16`,`X06`,`R07`,`E-A14`–`E-A16` | `F-A14`–`F-A16` | `T05`,`T08`,`T09` | Covered; algorithm delegated |
| RQ16 | 24h freeze, 72h ordinary halt, ≤24h dual-escrow PTD cure | `[OD]` §§4,7; `[PTD]` §7 | `A13`–`A16`,`A31`,`T-freeze-end`,`T-halt-end`,`T-PTD-end` | `F-A13`–`F-A16`,`F-A31` | `T05`,`T09`,`T10`,`T16` | Covered; PTD timer is conditional on withdrawal from both escrows |
| RQ17 | Secretary-only injection and abandonment consequence | `[OD]` §4 lines 205–237 | `A16`,`A31`,`X07`,`R07`,`R09`,`E-A16`,`E-A31` | `F-A16`,`F-A31` | `T09`,`T10`,`T15`,`T16` | Covered; accounting delegated |
| RQ18 | Refund classes, N−3 queue, exit/recovery flush | `[OD]` §5 lines 241–280 | `A17`–`A19`,`A32`,`X03`,`R08`,`T-day4`,`T-Nminus3` | `F-A17`–`F-A19`,`F-A32` | `T02`,`T12`,`T13` | Covered; T-Nminus3 matures at day 1 of month N for source month N−3 (April→July 1), not day 4; recovery releases only QUEUED credits and leaves AVAILABLE/PAID untouched |
| RQ19 | ≥12% fracture per period across all claims | `[OD]` §6 lines 284–315 | `A13`,`A15`,`A30`,`R01`,`R06`,`E-A13` | `F-A13`,`F-A15` | `T04`,`T05`,`T07`,`T11` | Conditional D-01 |
| RQ20 | Three stable periods recovery and QUEUED-only flush | `[OD]` §6 lines 288–323 | `A32`,`A30`,`R02`,`R08`,`T-recovery`,`E-A32` | `F-A32` | `T12`,`T14` | Covered; AVAILABLE/PAID untouched and ledger totals unchanged |
| RQ21 | Graceful exit notice, subgroup condition, claim right | `[OD]` §10 lines 458–503 | `A10`,`A17`,`A19`,`R02`,`R03`,`R08`,`E-A17` | `F-A10`,`F-A17`,`F-A19` | `T13` | Covered; premium paid or still payable at notice, all conditions revalidated at effective exit |
| RQ22 | Quit returns non-claim funds and resets recovery | `[OD]` §11 lines 516–534 | `A18`,`A19`,`R08`,`E-A18` | `F-A18`,`F-A19` | `T07`,`T12`,`T16` | Covered |
| RQ23 | CR scheduling, 15-day delay, fracture veto, cancellation | `[OD]` §9 lines 420–454 | `A21`,`A22`,`A30`,`R01`,`R02`,`T-CR-effective`,`E-A21`,`E-A22` | `F-A21`,`F-A22` | `T14` | Covered; A22 allowed D/F without overlay only before effectiveAt, after lazy sync |
| RQ24 | Permanent termination and claimant/non-claim funds | `[OD]` §7 lines 328–371 | `A31`,`A19`,`A20`,`R04`,`R06`,`R08`,`E-A31` | `F-A31`,`F-A19`,`F-A20` | `T10`,`T16` | Covered; IC-04 reserves unfinalized claim-escrow remainder as potential finalized entitlement |
| RQ25 | Secretary/Advocate/leader/member-key succession | `[A3]` 26–36,86–96,199–209; `[S9]` 768–1001; `[P03]` §15 | `A23`–`A29`,`R09`,`E-A23`–`E-A29`,`T-handover` | `F-A23`–`F-A29` | `T15` | Covered; delegated IC-08, shared secretary/Advocate address allowed only at 12–24 members |
| RQ26 | Approval-only token flows and every outbound asset path | `[OD]` §§2–5; `[INS]` 56–62 | `AP01`,`X01`–`X09`,`R10`,`E-AP01` | `F-A06`,`F-A13`,`F-A16`,`F-A19`,`F-A20` | `T01`,`T05`,`T10`,`T16`,`T17` | Covered |
| RQ27 | Automatic time, freeze/halt overlays and catch-up | `[OD]` §§1,4,6; `[INS]` 83–89 | `A30`–`A32`,all `T-*`,`R01`,`R02`,`E-T01`–`E-T11` | `F-A30`–`F-A32` | `T12`,`T14`,`T15`,`T17` | Covered |
| RQ28 | Atomic transfers, replay/signature/domain/conflict rejection | `[SPEC]` §§22–24; `[INS]` 35–54 | All `A*`,`AP01`,`X01`–`X07`; stable errors matrix §2 | All flows' failure/resume states | `T17` | Covered as specification |
| RQ29 | Evidence commitment, privacy and off-chain charter process | `[A1]` 126–138; `[A2]` 96–114; `[OD]` §8 | `A10`,`A11`,`R06`,`E-A10`,`E-A11`,`IC-11` | `F-A10`,`F-A11` | `T03`,`T11`,`T13` | Covered; infrastructure excluded |
| RQ30 | Explicit exclusions and superseded mechanisms | `[INS]` line 7; `[OD]` §§6–9; matrix §10 | No A/X IDs for excluded features; `A31` only overdue CR | Disabled/absent controls with reasons | `T10`,`T16`,`T17` | Covered |

## 7. Completion audit

The standing instructions list seven completion bullets. To provide the requested six-question audit, the final two (contradiction resolution and attachment of gaps) are combined because both concern unresolved/conflicting behavior.

| # | Completion question | Honest status | Evidence / limitation |
|---|---|---|---|
| 1 | Does every applicable method, outbound transfer/call and time transition have behavior? | **Covered in documentation** | Matrix inventories `A01`–`A32`, `AP01`, `X01`–`X09`, `R01`–`R10`, `E-A01`–`E-A32`, and all named `T-*` triggers. Archived methods are disposed of in matrix §10 and §2.1 above. No deployed TP-P0.3 implementation exists to audit. |
| 2 | Does every supported UI action map to a contract interaction, read, or explicit off-chain action? | **Covered in documentation** | Every UI action maps to F-A01–F-A32/F-AP01, off-chain actions, or reads. UI uses canonical `R01`–`R10` directly with no aliases or renumbering; `U11`–`U14` are UI-only labels and are never contract read IDs. |
| 3 | Does every contract action have initiation/monitoring UI or a permissionless/background path with visible status? | **Covered in documentation** | Permissionless paths/status are defined for A14,A15,A20,A30,A31,A32. F-Axx flows monitor pending/due/completed/failed states, including restart and another-device execution. |
| 4 | Are role, state, status and time-window combinations accounted for, including rejection? | **Covered in documentation** | Matrix and canonical state/window tables cover role, membership, base-state, overlay and rejection combinations. Role assignments are nonzero and distinct as authorities; one address may be secretary and Advocate only at 12–24 valid members, and `A01`,`A25`,`A26`, and `A28` reject role assignments that would share the address outside that range. `A01` requires the explicit deployer caller and complete founding snapshot; `A06` classifies any positive amount. A22 is D/F without overlay only before `effectiveAt`. UI hides/disables controls with the same reason codes; D-01–D-03 branches fail closed. |
| 5 | Can every worked trace reach a unique monetary/status outcome from approved rules? | **Conditional, not universally unique** | T01–T17 calculate exact money/status outcomes under the stated provisional profile. D-01–D-03 branches stop or enumerate alternatives at the exact affected interaction; no affected outcome is represented as owner-approved. |
| 6 | Are contradictions resolved by cited authority or isolated, and is every gap attached to exact interactions? | **Yes for documentation scope** | `[OD]`/`[PTD]` supersede old timing/vote/refund/termination rules; O-01–O-40 each classified; only D-01–D-03 remain, with exact A/R/F/T IDs. Pay-then-defect is settled and excluded from open questions. |

### 7.1 ID and link validation

- Canonical actions: `A01` initialize, `A02` createSubgroup, `A03` invite/admit, `A04` leader approve assignment, `A05` member accept/reject, `A06` payPremium, `A07` authorizeAutopay, `A08` authorizeAutoFinalize, `A09` revokeAutoFinalize, `A10` fileClaimCommitment, `A11` whitelistClaim, `A12` finalizeClaim, `A13` defect, `A14` closePremiumWindow, `A15` closeStage3, `A16` injectShortfall, `A17` declareGracefulExit, `A18` quit, `A19` withdrawRefund, `A20` claimPayout, `A21` scheduleCRChange, `A22` cancelCRChange, `A23` setSecretarySuccessors, `A24` requestSecretaryHandover, `A25` acceptSecretaryRole, `A26` emergencySecretaryHandoff, `A27` replaceMemberKey, `A28` setAdvocate, `A29` setSubgroupLeader, `A30` syncTime, `A31` terminate, `A32` recoverFracture.
- `X01`–`X09`, `R01`–`R10`, `E-A01`–`E-A32`, `T01`–`T17`, `RQ01`–`RQ30`, `O-01`–`O-40`, `D-01`–`D-03`, and `IC-01`–`IC-13` are complete and non-duplicated. `T-S2A/B` is shorthand for separately defined `T-S2A` and `T-S2B`, not an extra ID.
- Read IDs are direct and canonical: `R01`–`R10` are the only protocol read groups; `U11`–`U14` are UI-only labels. No `R11`–`R14` protocol reads, alias map, or renumbering exists.
- All relative companion links resolve. UI/trace ID inventories contain 32/32 flows and 17/17 traces, with direct canonical reads, UI-only labels, and explicit owner-decision stops. Their policy-sensitive wording was re-read during this reconciliation; this audit and the matrix carry the corrected rules and do not rely on stale companion prose.

### 7.2 Execution disclosure

No protocol implementation, build, deployment, simulation, or test-suite run was required or performed. A documentation-only validation script checked canonical inventory completeness/uniqueness, ID reference ranges, ISO-date parsing, corrected-policy strings, and relative companion links: **45 checks passed**. Validation also included reading cited artifacts, checking repository state, and reviewing ID/link/classification/coverage consistency. Historical TP-P0.2 test results in `[HANDOFF]` are not evidence about TP-P0.3.

### 7.3 Corrected-policy consistency validation

| Corrected rule | Matrix enforcement | Audit enforcement | Validation result |
|---|---|---|---|
| A01 requires the explicit deployer caller and a complete, nonempty founding snapshot; empty bootstrap is forbidden | `A01` signature, guards, transition and boundary example | `D-03`,`RQ01`, completion audit | PASS — caller/deployer binding and full roster validation precede initialization; A02–A05 cannot bootstrap |
| A06 accepts any positive amount and classifies exact/under/over; exact equality is not a guard | `A06`,`X02`, boundary example | `RQ05`, completion audit | PASS — under is refunded without coverage, exact funds the requirement, over applies the requirement and credits excess; zero reverts BAD_AMOUNT |
| A17 accepts a final premium already paid or still payable in its Stage 1, then revalidates at effective exit | `A17` guard/transition and boundary example | `IC-09`,`O-07`,`RQ21` | PASS — declaration and effectiveness are distinct; missed payment cannot become graceful exit |
| PTD ≤24h applies only when A13 withdraws from both claim and Next premium escrows; ordinary defect uses A15 halt timing | `A13`,`A15`,`T-PTD-end`, boundary example | §5.2,`RQ14`,`RQ16` | PASS — no ordinary defect is assigned the PTD timer |
| A22 is callable in D/F without overlay only before `effectiveAt`; lazy sync wins at the boundary | `A22`, boundary example | `IC-12`,`RQ23` | PASS — cancellation cannot overlay effectiveness or fracture cancellation |
| Secretary and Advocate may share one address only at 12–24 valid members; assignments remain nonzero and distinct | §1 role rule, `A01`,`A25`,`A26`,`A28`, boundary example | `IC-08`,`O-13`,`RQ01`,`RQ25` | PASS — role-assignment calls reject shared addresses below 12 and at 25+ with BAD_ADDRESS |
| T-Nminus3 matures on day 1 of month N for source month N−3, independently of day-4 normal availability | `T-Nminus3`, `T-day4` | `IC-09`,`RQ18` | PASS — April-source queue matures July 1, not July 4; later recovery resets do not change age |
| Recovery changes only QUEUED refunds; AVAILABLE/PAID are untouched and ledger totals do not change | `A32`,`E-A32`,`T-recovery`,`T12` | `IC-09`,`O-38`,`RQ18`,`RQ20` | PASS — status-only release with no duplicate refund or balance movement |
| IC-04 reserves unfinalized contribution left in an underfunded claim escrow as potential finalized entitlement | §5.1,`A31` | `IC-04`,`O-21`,`O-24`,`RQ24` | PASS — claim-owing escrow remainder is not refunded merely because A12/A08 was absent |

Documentation checks also verify A01–A32, X01–X09, R01–R10, RQ01–RQ30, O-01–O-40, D-01–D-03, and IC-01–IC-13 are present and non-duplicated, and that relative companion links resolve. These are documentation checks, not protocol implementation tests.

## 8. Prioritized owner follow-up

1. **D-02** — multiple-claim funding changes core liabilities/payouts (`A11`,`A15`,`A20`,`T11`).
2. **D-01** — fracture denominator changes community outcome (`A13`,`A32`,`T12`).
3. **D-03** — minimum size/initiation changes deployment eligibility (`A01`–`A05`); provisional 12 is implementation policy only.

All other original gaps are answered, explicitly excluded, or resolved as labelled delegated implementation choices. No additional owner questions are justified by the available record.









