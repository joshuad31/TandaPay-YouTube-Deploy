# TandaPay Decisions and Coverage Audit

**Status:** documentation reconciled to the December 3, 2026 Governing Principles and C-01–C-25. `D-01`, `D-02`, and `D-03` are **SETTLED**. No implementation, verifier CLI, build, deployment, or test-suite run is claimed.  
**Governing inputs:** [Governing Principles](Updates/TandaPay-Governing-Principles.md) `[GP]` first, together with the later owner [Reply](../../../Reply-to-StepFun-Build-Inputs.md) `[REPLY]` (E-1–E-4/RD-1–RD-4 settled; final corrections), [Owner Record](Updates/TandaPay-Architecture-Answers-StepFun.md) `[OD]` second, then [Decision Log](Updates/TandaPay-Decision-Log.md) `[DL]` and [Corrections](Updates/TandaPay-Spec-Corrections-for-StepFun.md) `[CORR]` as the decision record and application map; `[PTD]` applies only where it agrees with `[GP]`/`[OD]`.  
**Companions:** [canonical specification](TANDAPAY-COMPLETE-SPECIFICATION.md), [transaction matrix](TANDAPAY-TRANSACTION-MATRIX.md), [UI flows](TANDAPAY-UI-TRANSACTION-FLOWS.md), and [worked traces](TANDAPAY-WORKED-TRANSACTION-TRACES.md). This audit covers active calls `A01`–`A06`, `A08`, `A10`–`A21`, `A23`–`A32`; retired IDs `A07`,`A09`,`A22`; `AP01`; `X01`–`X09`; `R01`–`R10`; `T01`–`T18`; `O-01`–`O-40`; `RQ01`–`RQ30`; and `C-01`–`C-25`.

## 1. Source registry and authority

Authority order is `[GP]` together with later owner `[REPLY]` → `[OD]` → `[DL]`/`[CORR]` as the decision record and application map → `[PTD]` only where consistent with `[GP]`/`[OD]` → `[A1]`–`[A5]` → `[S1]` → diagrams/notes → `[S9]`. `[SPEC]`, `[P03]`, and this audit are consolidations, not authority over the governing updates. `[P03R1]`, `[P02]`, and archived code are not governing architecture. AI syntheses are not primary evidence.

| ID | Exact source identity | Date | Exact locators used |
|---|---|---|---|
| `[GP]` | `docs/Updates/TandaPay-Governing-Principles.md` | Compiled Dec 3, 2026 | Read in full: GP-01–GP-22; parameters; RD-1–RD-4; E-1–E-4 |
| `[REPLY]` | `../../Reply-to-StepFun-Build-Inputs.md` | Later owner answers | §§0–8; lines 15–17 settle E/RD and E-3 follows E-1; lines 24–28 final corrections; release/UI/evidence/legal scope |
| `[OD]` | `docs/Updates/TandaPay-Architecture-Answers-StepFun.md`, *TandaPay Architecture: Authoritative Answers* | Prepared Dec 3, 2026; owner answers Dec 2–3, America/Chicago | Read in full (741 lines): source register; corrected baseline; §§1–12; contradiction matrix; settled rules; unresolved list; Addendum A; Addendum B. This Updates copy supersedes the older 715-line workspace-root copy. |
| `[DL]` | `docs/Updates/TandaPay-Decision-Log.md` | State as of Dec 3, 2026 | Read in full: P1–P27; owner decisions; candidate rules; new package findings; harvested successor rules |
| `[CORR]` | `docs/Updates/TandaPay-Spec-Corrections-for-StepFun.md` | Dec 3, 2026 | Read in full: C-01–C-25; confirmed-correct list; open edges |
| `[PTD]` | `HANDOFF.md`, *TandaPay Successor Handoff* | Prepared Dec 2, 2026; contains later correction | §6; §7 pay-then-defect; §8; pitfalls. Subordinate to `[GP]`; its 24-hour PTD deadline is rejected by C-08 |
| `[INS]` | `docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md` | Undated standing instruction | Interaction inventory; 14-part contract; outbound/UI/time/accounting/traces/decisions/completion sections |
| `[SPEC]` | `docs/TANDAPAY-COMPLETE-SPECIFICATION.md` | Governing-Principles revision | Canonical companion; subordinate to `[GP]`/`[OD]`; includes C-01–C-25 map and active/retired interaction contracts |
| `[P03]` | `docs/TP-P0.3-ARCHITECTURE.md` | Owner-decision revision | Architecture and former PTD treatment; historical/consolidated evidence only |
| `[P03R1]` | `docs/TP-P0.3-ARCHITECTURE-R1.md` | Superseded | Retained only to identify superseded 90-day/PTD rules |
| `[P02]` | `docs/TP-P0.2.md` | Experimental pilot | Fixed 36-day/one-escrow model not used |
| `[A1]` | `Claim_validation_section_only.docx` | Mar 9, 2025 | Claim windows, period transitions, 36-day incident norm |
| `[A2]` | `simplified_claim_filing_process.docx` | Apr 24–25, 2025 | Claim stages, filing, validation, vibe-check |
| `[A3]` | `Module_1_Roles_and_Responsiblities.docx` | Drive revisions Mar–Apr 2025 | Secretary, Advocate, subgroup leader, dispute and cross-role material |
| `[A4]` | `New_definitions_short.docx` | Drive revisions Mar–Apr 2025 | Claim awards, consensus, zero reserve |
| `[A5]` | `TandaPay_Technical_Description.docx` | Undated | Consensus/resolution and tribunal comparison |
| `[D1]`–`[D3]` | Lucid diagrams: First 5 Diagrams; Payments Interpretation; Community Dynamics | Authoring dates unknown | Payment/savings/refund/shortfall/exit diagrams; cited through `[OD]` where not freshly transcribed |
| `[S1]` | *Official TandaPay Smart Contract Specification* | May 31, 2024 | Via `[OD]` source register and quotations; not independently re-read |
| `[S4]`,`[S6]`,`[S8]`,`[SA]` | Older specification notes, integration, planned changes, security review | 2024–2025 | Via `[OD]`; superseded where conflicting |
| `[S9]` | Archived `TandaPay.sol`, `secretary.sol`, `tandaPayFactory.sol` | ZIP entry Jul 30, 2025 | Implementation evidence only; external surface and getters inspected |

## 2. Artifacts actually inspected and edit boundary

- Read in full for this reconciliation: `[GP]`, `[DL]`, `[CORR]`, `[OD]`, the prior archived matrix and decisions audit, the current transaction matrix and decisions audit, and `TANDAPAY-WORKED-TRANSACTION-TRACES.md` (T01–T17 in the stale companion).
- Inspected the revised UI flow heading/ID inventory and retired/settled mappings after C-25 reconciliation. D-01/D-03 are settled, PTD is removed, and the role-size restriction is removed.
- Inspected the revised canonical specification and the older architecture baseline. The canonical file applies `[GP]`/`[CORR]`; the older architecture remains historical evidence only.
- Inspected archived external Solidity surface and getters as implementation evidence only.
- The Governing-Principles reconciliation updated all five package documents plus `PROGRESS.md`. The pre-revision package is preserved unchanged in `docs/Archive/Pre-Governing-Principles-2026-12-03/`; governing updates and owner records were read but not edited.

## 3. Settled decision register

These are values, not owner questions, warnings, fail-closed branches, or deployment flags.

| ID | Status | Settled value | Date and authority | Affected IDs |
|---|---|---|---|---|
| `D-01` | **SETTLED** | Numerator = unique members who defected against a claim in the period, counted once across all claims. Denominator = members covered for the claim's period at that period's premium-window close, including later defectors. Comparator = `defectorCount * 100 >= denominator * 12`. | Dec 3, 2026: `[GP-03]`, `[DL P9]`, `[CORR C-01]`, confirming `[OD]` §6 | `A13`,`A14`,`A15`,`A30`,`A32`,`R01`,`R03`,`R06`,`F-A13`,`F-A15`,`F-A32`,`T04`,`T05`,`T07`,`T11`,`T12` |
| `D-02` | **SETTLED** | `SPLIT_PERIOD_CR`: one period CR split equally among all unique frozen whitelisted claimants; floor equal awards with residual units to lowest claimant IDs. | Dec 3, 2026: `[GP]` parameters, `[DL]`, `[CORR C-01]`, confirming `[OD]` §8 | `A11`,`A15`,`A20`,`A31`,`R04`,`R06`,`T-S2B`,`F-A11`,`F-A15`,`F-A20`,`T11`,`T16` |
| `D-03` | **SETTLED** | At least three valid 4–7-member subgroups at start and continuously; therefore at least 12 members. Fewer than three at premium-window close terminates immediately. | Dec 3, 2026: `[GP-12,GP-21,GP-22]`, `[DL P10,P16,P24]`, `[CORR C-01,C-21,C-22]`, confirming `[OD]` baseline and superseding its former unresolved item | `A01`–`A05`,`A14`,`A15`,`A31`,`R01`,`R05`,`F-A01`–`F-A05`,`F-A14`,`F-A15`,`F-A31`,`T01`,`T06`,`T15`,`T16` |

No retired configuration flag or associated rejection code remains in the governing matrix/audit. Settled values apply unconditionally; “not owner-final”, “blocked”, and eight-founder ambiguity are removed.

## 4. C-01–C-25 traceability and source-to-GP/OD audit

Every correction is mapped to its governing principle, owner-record support, and concrete matrix/coverage effect. Delegated implementation choices remain labelled; E/RD items are settled by the owner Reply.

| Correction | Required change | GP / OD authority | Matrix / audit enforcement |
|---|---|---|---|
| `C-01` | Settle D-01/D-02/D-03; remove flags/open errors | GP-03, GP-12, GP-21, GP-22; OD §§6–8 and baseline | §1, §3; audit §3; all RQ rows updated |
| `C-02` | Remove A07 mandate/executor; browser payment assistance; ordinary allowance | GP-15; OD §8 | §1–§3 retired register; `AP01`,`A06`,`X01`,`X02`; RQ05/RQ26 |
| `C-03` | Remove A09/abstain/epochs; A08 joining pledge; silence finalizes | GP-01; OD §8 | §3, `A08`,`A15`,`E-A08`,`E-A12`; RQ13; T03/T11 |
| `C-04` | Ceil premiums; excess stays escrow; no rounding shortfall | GP-07; OD §§2–3 | §4.2 accounting, `A06`,`A14`; IC-01/IC-02; RQ04/RQ15; T09/T16 |
| `C-05` | A13 pushes own funds only; allocate at A15; A18 no immediate allocation | GP-08, GP-10; OD §§3,5,8 | `A13`,`A15`,`A18`,`X05`,`X06`; RQ14/RQ15/RQ22; T04/T05/T08/T10/T12 |
| `C-06` | Charge only members covered for each escrow's period | GP-05, GP-08; OD §3 | §4.2 allocation; `X06`; RQ15; T08 |
| `C-07` | Claim escrow before Next; retire IC-05 priority | GP-06; OD §§4,7 | §4.2, `A15`,`A16`,`X06`,`X07`; RQ16; T05/T08/T10 |
| `C-08` | Remove PTD cure/event/fixture; two checks and asymmetric windows | GP-02, GP-06, GP-08; OD §§1,4,7 | §2, `A13`–`A16`, §8; RQ14/RQ16/RQ27; T05/T17 |
| `C-09` | Paid-invalid premium release follows E-2 settledly | GP-05; OD §5 | `A14`,`A15`,`A19`,`R08`; RQ08/RQ18; E-2 |
| `C-10` | Revised graceful exit: declaration under any overlay; current period final, no further premium, size next close | GP-14, RD-2; OD §10 | `A17`; RQ21; T13 |
| `C-11` | Quit/removal declaration under any overlay; funds after final debits; structure future; A13 Stage 3-only | GP-05, GP-08, GP-10, GP-13; OD §§10–11 | `A13`,`A18`; RQ22/RQ25; T07/T12/T16 |
| `C-12` | 36-day incident limit is app/charter norm | GP-16; OD §10/A1 | `A10`,`A11`; RQ10/RQ29; UI warning only |
| `C-13` | Secretary may whitelist own claim; app warning/charter consultation | GP-17; OD §8 | `A11`,`E-A11`; RQ11 |
| `C-14` | A21 day 16–Stage 1 in DEFAULT; no-claim current end; claim next end ≥18d; retire A22 | GP-17, GP-18; OD §9 | `A21`, §8, retired register; RQ23; T14 |
| `C-15` | Secretary/Advocate sharing allowed at any size; remove error | GP-19; OD roles | §1, `A01`,`A25`,`A26`,`A28`; RQ01/RQ25 |
| `C-16` | At least 2 successors; more allowed; 6-above-35 guidance only | GP-20, RD-3; successor doc via DL | `A01`,`A23`; RQ25; T15 |
| `C-17` | One-sided handoff: timeout promotes top-ranked successor | GP-20; successor doc via DL | `A24`,`A25`,`T-handover`; RQ25; T15 |
| `C-18` | Emergency handoff: listed successors, days 16–26, once/period, two within 24h, mismatch fallback | GP-20, RD-4; successor doc via DL | `A26`; RQ25; T15 |
| `C-19` | Automatic succession when secretary exit takes effect | GP-20; DL P26 | `A13`,`A17`,`A18`, role transitions; RQ25; T18 |
| `C-20` | A02 allowed during fracture for existing members; future period | GP-04, GP-13; OD fracture/roles | `A02`,`A04`,`A05`; RQ06; T06 |
| `C-21` | Deployment preconditions: three valid subgroups, CR, ≥2 successors; deployer delegated | GP-12, GP-20, GP-22; OD baseline | `A01`; RQ01; T01 |
| `C-22` | Fewer than three valid subgroups at Stage 1 close terminates immediately; E-3 repeat at A15 | GP-12, GP-21; OD baseline/termination | `A14`,`A15`,`A31`; RQ24/RQ30; T06; E-3 |
| `C-23` | Stranded configured-token bucket X; conservation `B=U+S+Q+L+X` | GP-11; OD stray-token decision | §5.2, `R10`; RQ26/RQ30 |
| `C-24` | Recompute affected traces; add secretary-defection trace | GP-01–GP-22; all OD-supported corrections | §11 T01–T18 index; RQ trace column; T18 |
| `C-25` | Reconcile companions; remove contradictions and retired flows | All GP; DL package findings | Retired register §3.1/§10; RQ01–RQ30; completion audit |

## 5. Delegated implementation choices and retired choices

These choices make the documentation executable without changing owner-approved rights, money flows, permissions, deadlines, or eligibility. They are normative for the matrix but are not quotations from Joshua. Settled owner values are not mislabeled as implementation choices.

| ID | Choice | Evidence and compatibility rationale |
|---|---|---|
| `IC-01` | **Ceiling premiums and savings integer policy.** `originalPremium=ceil(CR/membershipAtCRSet)`, `savingsTarget=ceil(6*originalPremium/5)`, newcomer savings-only=`ceil(11*originalPremium/10)`. Full premium+1.2× gives immediate coverage. | GP-07 and C-04 require ceiling wherever a division sets an escrow-bound amount. E-4 settles the newcomer amount at 1.1×. |
| `IC-02` | **Allocation rounding.** Savings water-fill uses floor equal shares plus one to lowest remainder IDs each round, capped at balance; remove drained members and repeat. Claim award/refund residue may round down with remainder to lowest IDs. Premium ceiling excess remains in escrow. | GP-07; C-04. No aggregate premium residue is a shortfall. Deterministic water-fill implements drain/equal division without negative savings. |
| `IC-03` | **Multiple claims.** `SPLIT_PERIOD_CR` is settled, not delegated: sort frozen unique claimants, assign floor CR/n each, residual units to lowest IDs. If CR<n, lowest IDs receive one unit and later claims zero. | D-02 SETTLED by GP parameters, DL, C-01 and OD §8. |
| `IC-04` | **Termination/partial-finalization/refund order.** Preserve claim-owed escrow balance; attribute finalized eligible entitlement among split-CR awards by finalized weights where possible; retain unattributed amount as reserved potential claim entitlement, never a member refund. Return only true surplus/non-claim credits; savings return in full; unused injection offsets obligations and creates no secretary debt. | OD §7 and GP-10/GP-21. Removes revoked/absent-auto-finalize language because A09 is retired and every covered non-defector finalizes at A15. |
| `IC-05` | **Retired priority choice.** The former Next-before-claim priority is withdrawn. The governing order is claim first, then Next at A15; A14 checks Next only. | GP-06/GP-08 and C-07. The ID is retained only as a historical tombstone and is not cited as active policy. |
| `IC-06` | **Signatures.** EIP-712 domain `name="TandaPay",version="1",chainId,verifyingContract`; typed structs bind action, member/role, period/claim/change, nonce, deadline, hashes and amounts. Direct calls use `msg.sender`; embedded signatures only for `A04`,`A27`. `A08` is a direct one-time standalone joining pledge, not a per-period or auto-finalization authorization. | SPEC §22 leaves encoding open. C-02/C-03 remove A07 and per-period A08 authorization. |
| `IC-07` | **Automatic time.** Half-open local-calendar windows; permissionless `A30` catch-up in matrix §2.4 order; reads expose pending effects. Cure periods use elapsed seconds; calendar boundaries local midnight. | OD §1; INS time section. Automatic behavior does not mean an ordinary contract signs its own transaction. |
| `IC-08` | **Role/key succession.** At least 2 successors at any size; ordinary outgoing+nominee signatures within 24h, with top-ranked successor automatic at timeout; emergency handoff by two listed successors within 24h, days 16–26, once per period, same nominee or top-ranked fallback; automatic top-ranked succession on any secretary exit. Secretary/Advocate sharing allowed at any size. Secretary sets Advocate; outgoing leader sets leader, secretary fallback after 7 inactive days; member key rotation requires old-key EIP-712. | GP-19/GP-20; C-15–C-19; A3 and S9 are implementation basis only. No role action during freeze/halt except automatic succession required by an exit taking effect. |
| `IC-09` | **Refund order/push-pull.** Only defectors receive immediate push (`X05`). Other refunds are credits released by class/time and pulled by `A19`, oldest ID first. Paid-invalid hold ends after contentious-period settlement/defector debits. Graceful exit flushes that member's eligible queue after final debits; recovery changes only `QUEUED` credits. Quit/defect reset recovery but never queue age. | OD §5; GP-04/GP-10; C-09–C-11. E-2 settledly keeps paid-invalid released premium out of the N−3 queue. |
| `IC-10` | **Secretary accounting/abandonment.** Injection is a non-refundable gift to a named shortfall/escrow, not savings, debt, equity, or premium. Exact residual only; over-injection reverts. Absence/refusal does not extend deadline; `A31` follows expiry. | OD §4; GP-09. RD-1 (no cap) is settled by the owner Reply. |
| `IC-11` | **Evidence/charter.** Store evidence hash/version and claimant commitment; bodies, redaction, write-up, retention and vibe-check remain off-chain. Initialization binds charter hash; no amendment transaction in this release. The app warns on the 36-day incident norm and secretary self-claims. | OD §8; GP-16/GP-17; C-12/C-13. No contract voting. |
| `IC-12` | **Retired CR cancellation choice.** A22 and pre-effectiveness secretary cancellation are withdrawn. A21 is signed only day 16–Stage 1 in DEFAULT; only fracture at effect stops it. | GP-17/GP-18; C-14. ID retained only as a historical tombstone. |
| `IC-13` | **Gas/reorgs/UI finality.** Any relayer/keeper may pay gas for permissionless triggers; UI uses configurable confirmation depth and reorg-aware indexing. Sponsorship has no protocol authority. | INS; no owner gas rule. This does not permit third-party execution of a member's premium transaction. |

## 6. Original O-01–O-40 reclassification

Every original item from `[SPEC]` §29 is classified exactly once under the new authority. No row remains “owner unresolved”. Settled edge/reading labels point to §10.

| ID | Original area | Reclassification | Resolution / exact affected IDs |
|---|---|---|---|
| O-01 | Quit versus leave | Settled terminology; delegated label merge | “Quit” is the active term; “leave” is obsolete. Merge remains a terminology implementation choice, not an open protocol branch. `A18`,`T07`. |
| O-02 | Minimum size | **Settled D-03** | Three valid 4–7 subgroups, minimum 12, at start and continuously. `A01`–`A05`,`A14`,`A15`,`A31`. |
| O-03 | Fracture denominator | **Settled D-01** | Covered-for-claim-period denominator at premium close, including later defectors; `>=12%`. `A13`,`A15`,`A32`. |
| O-04 | Automatic savings debits | Settled by GP; implementation delegated | Automatic only at `A14`/`A15`; no secretary `divideShortfall` gate. GP-08; `IC-02`. |
| O-05 | Insufficient equal share | Implementation choice | Deterministic water-fill redistributes among remaining positive balances, then secretary. `IC-02`,`A14`,`A15`. |
| O-06 | Other termination routes | **Settled/excluded** | Exactly two triggers: overdue uncured emergency, or fewer than three valid subgroups. Manual collapse, Emergency Defense Fund, 50%, and independent zero-member trigger excluded. `A31`. |
| O-07 | Graceful-exit mechanics | Settled by GP; mechanics delegated | Current period final; no further premium; size judged next premium close after reorgs; funds after final debits. GP-14; `A17`,`A19`,`T13`. |
| O-08 | Newcomer savings-only amount | **Settled E-4** | 1.1× (`ceil`) as settled E-4; full 1.2× plus premium for immediate coverage. `IC-01`,`A06`. |
| O-09 | Subgroup-leader vibe-check | Settled/excluded from contract | Charter/off-chain only; not contract authorization or validity voting. `IC-11`,`A11`. |
| O-10 | Assignment signature | Implementation choice | Receiving leader EIP-712 approval `A04`, member acceptance `A05`; Advocate cannot override; future-period effect. `IC-06`. |
| O-11 | Automatic time implementation | Implementation choice | Permissionless `A30` materializes due transitions; reads expose pending state. `IC-07`. |
| O-12 | Integer rounding | **Settled principle; implementation delegated** | Premiums ceil; excess escrow; savings water-fill; award/refund residue to lowest IDs. GP-07; `IC-01`,`IC-02`. |
| O-13 | Role replacement | Settled by GP; mechanics delegated | `A23`–`A29`; sharing allowed at any size; at least 2 successors; revised handoffs. `IC-08`. |
| O-14 | Key rotation | Implementation choice | `A27` old-key signed rotation; role changes `A28`,`A29`; `IC-06`,`IC-08`. |
| O-15 | Auto-finalize revocation | **Retired/excluded** | A09/F-A09/E-A09 removed; no abstain or epoch. Silence finalizes; A08 is joining pledge. GP-01; C-03. |
| O-16 | Signature scheme | Implementation choice | EIP-712 domain/nonce/deadline/action binding; `IC-06`. |
| O-17 | Evidence availability | Implementation choice | Hash/version commitment on-chain; storage/redaction/retention off-chain. `IC-11`,`A10`,`A11`. |
| O-18 | Calendar oracle tolerance | Implementation choice | No post-hoc tolerance that reopens closed windows; chain timestamp + configured calendar, UI confirmation policy. `IC-07`,`IC-13`,`A30`. |
| O-19 | Halt interaction scope | Settled by GP/OD | CH blocks member business/A19 except A17/A18 declarations; A16/A20/A30/A31 remain available. GP-06; matrix §9. |
| O-20 | Freeze interaction scope | Settled by GP/OD | PF allows A16, A17/A18 declarations, already-AVAILABLE A19, A30/A31; no other member business action. GP-06; matrix §9. |
| O-21 | Termination refund mechanics | Implementation choice under settled GP | `IC-04`; reserve claim-owed balance, then return only true surplus/non-claim credits. `A31`,`A19`,`A20`. |
| O-22 | Multiple claims | **Settled D-02** | `SPLIT_PERIOD_CR`; one period CR across unique claimants. `A11`,`A15`,`A20`. |
| O-23 | Claimant award rounding | Implementation choice | Equal floor awards, residual units to lowest claimant IDs. `IC-02`,`IC-03`,`T-S2B`,`A20`. |
| O-24 | Partial finalization | Implementation choice under settled GP | Finalized weights apportion reserved entitlement; no partial funded active-cycle award; every covered non-defector finalizes at A15. `A12`,`A15`,`A20`,`A31`. |
| O-25 | Secretary injection accounting | Implementation choice | Obligation-specific non-refundable gift, no debt/equity/double count. `IC-10`,`A16`,`A31`. |
| O-26 | Paid-invalid regrouping failure | Settled by GP; mechanics delegated | No coverage until accepted assignment and next on-time payment; may quit after hold/debits; paid-invalid does not reset recovery. `A04`,`A05`,`A18`. |
| O-27 | Unpaid-invalid refusal | Settled by GP; mechanics delegated | Receiving leader or Advocate may refuse return; second miss removes; first miss during fracture quits. `A04`,`A14`. |
| O-28 | Subgroup leader abandonment | Implementation choice | `A29` replacement by outgoing leader or secretary after 7 inactive days; never bypasses receiving-leader approval. `IC-08`. |
| O-29 | Advocate abandonment | Implementation choice | Secretary may replace Advocate via `A28`; no admission while role vacant. `IC-08`. |
| O-30 | Secretary abandonment | Settled deadline; mechanics delegated | Absence/refusal never extends deadline; handover may change who can inject but cannot reset clocks; automatic succession on exit. `IC-08`,`IC-10`,`A31`,`T18`. |
| O-31 | Emergency procedures | Excluded | No pause/migration/emergency enum/rescue transfer. `A31` is deadline/structural settlement, not emergency administration. |
| O-32 | Charter amendments | Implementation choice | Bind hash at `A01`; no amendment path in this release; different charter requires new community. `IC-11`. |
| O-33 | Federation/portability | Excluded | Outside contract/UI release. |
| O-34 | Privacy/identity | Implementation choice | Pseudonymous member keys; no sybil-resistance or legal-identity claim; evidence hash only. `IC-11`,`R03`. |
| O-35 | Gas/sponsorship | Implementation choice | Relayers/keepers may sponsor permissionless calls; no authority granted and no third-party premium execution. `IC-13`,`A30`. |
| O-36 | Cross-chain/finality | Implementation choice | Single-chain domain separator; UI confirmation/reorg policy, no cross-chain timestamps. `IC-06`,`IC-13`. |
| O-37 | Accounting of excess | **Settled principle; mechanics delegated** | Overpayment is refund credit; premium ceiling excess stays in escrow and returns with normal refund/surplus. GP-07; `A06`,`R04`,`R08`. |
| O-38 | Refund flush ordering | Implementation choice | Recovery changes only `QUEUED` credits; never re-releases `AVAILABLE`/`PAID`; withdrawal pays oldest ID first. `IC-09`,`A19`,`A32`. |
| O-39 | Defector refund ordering | **Settled by GP; mechanics delegated** | `X05` pays all own funds immediately in A13; shortfall allocation is deferred to A15. GP-08/GP-10; `A13`,`A15`,`X05`,`X06`. |
| O-40 | Shortfall ordering | **Settled by GP; mechanics delegated** | A14 Next only; A15 claim first then Next; all subgroup tiers before pooled remainder; water-fill delegated. GP-06/GP-08; `A14`,`A15`,`A16`. |

### 6.1 Explicitly excluded or retired mechanisms

Retired: `A07`,`F-A07`,`E-A07`; `A09`,`F-A09`,`E-A09`; `A22`,`F-A22`,`E-A22`; PTD overlay/timer/`T-PTD-end`/`E-T10`; stored autopay mandates; third-party premium executors; abstention; authorization epochs; secretary CR cancellation; role-sharing size fence; D-01–D-03 configuration flags.

Excluded: federation; manual collapse; Emergency Defense Fund; 50% termination; independent zero-member termination; old fixed 90/36/30-day protocol counters; contract voting; `EMERGENCY` enum; permits; native asset support; arbitrary rescue/migration; partial active-cycle claim payout. The 36-day incident limit survives only as an app/charter norm.

## 7. Retired interaction and flow mapping

Retired IDs remain addressable only as historical tombstones. No active call, event, flow, read field, availability row, or trace step may reuse them.

| Retired ID(s) | Former interaction/flow | Replacement behavior | Authority |
|---|---|---|---|
| `A07`,`F-A07`,`E-A07` | `authorizeAutopay`; stored mandate; third-party executor | App browser reminder setting only. The member reviews/signs/sends `A06` through the injected browser wallet; `AP01` is an ordinary exact allowance. No `AP07` exists. | GP-15; C-02 |
| `A09`,`F-A09`,`E-A09` | `revokeAutoFinalize`; abstain/epoch | No replacement action. A08 records the joining pledge once; every covered non-defector finalizes at A15. | GP-01; C-03 |
| `A22`,`F-A22`,`E-A22` | `cancelCRChange` | No replacement action. A21 is day 16–Stage 1 in DEFAULT; only fracture at effect stops it. | GP-17/GP-18; C-14 |
| `T-PTD-end`,`E-T10`, PTD overlay/cure | Dual-escrow 24-hour pay-then-defect cure | No replacement trigger. A14 checks Next only; A15 checks both claim-first and opens 72h CH/24h PF as needed. | GP-02/GP-06/GP-08; C-08 |
| `F-A08` old per-period authorization | Period-specific revocable auto-finalize mandate | Revised active F-A08: one-time irrevocable joining pledge; no revocation or per-period precondition. | GP-01; C-03 |

## 8. Requirement-to-source-to-interaction-to-UI-to-trace coverage

“Covered” means specified in these documentation artifacts, not implemented/tested. E-1–E-4 and RD-1–RD-4 are settled by the owner Reply. No RQ row is conditional on D-01–D-03.

| RQ | Requirement | Source locator | Interactions / reads / events | UI flow | Trace | Coverage |
|---|---|---|---|---|---|---|
| RQ01 | Initialize charter, zone, CR, immutable deployer, roles, ≥2 successors, complete founding roster | GP-12,GP-20,GP-22; OD baseline; C-01,C-21 | `A01`–`A05`,`A08`,`A23`,`R01`,`R02`,`R03`,`R05`,`R09`,`E-A01` | `F-A01`–`F-A05`,`F-A08`,`F-A23` | `T01`,`T06`,`T15` | Covered; D-03 settled; role sharing any size |
| RQ02 | Calendar Stage 1/2A/2B/3 and six-day overlap | GP parameters; OD §1 | `A30`,`R02`,`T-S1-close`,`T-ME`,`T-S2A`,`T-S2B`,`T-S3-close` | `F-A30` | `T01`,`T17` | Covered |
| RQ03 | Two overlapping escrows; immutable Current/Next/LastMonth obligations | GP parameters; OD §1 | `A06`,`A14`,`A15`,`A20`,`R04`,`T-ME` | `F-A06`,`F-A14`,`F-A15`,`F-A20` | `T01`,`T02`,`T08` | Covered |
| RQ04 | Individual savings; fixed 1.2× original premium; ceiling premiums; newcomer rules | GP-07, parameters; OD §2; C-04 | `A01`,`A06`,`A14`,`A15`,`A16`,`R03`,`R04`,`X06`,`IC-01` | `F-A01`,`F-A06`,`F-A14`,`F-A15`,`F-A16` | `T01`,`T09` | Covered; newcomer 1.1× is settled E-4 |
| RQ05 | Required payment, arbitrary positive amount with exact/under/over classification, ordinary allowance, browser reminder/prefill | GP-07,GP-15; OD §2; C-02,C-04 | `AP01`,`A06`,`X01`,`X02`,`X03`,`R10`,`E-A06` | `F-A06`,`F-AP01` | `T01`,`T02`,`T07`,`T09` | Covered; A07 retired |
| RQ06 | Valid subgroup 4–7; leader approval; accept/reject; fracture regrouping | GP-04,GP-12,GP-13; OD baseline/roles; C-20 | `A02`–`A05`,`A29`,`R05`,`E-A02`–`E-A05` | `F-A02`–`F-A05`,`F-A29` | `T01`,`T06`,`T13` | Covered; future-period effect |
| RQ07 | Unpaid-invalid grace, return/refusal, second miss, fracture quit | GP-04,GP-15; OD §11 | `A04`,`A06`,`A14`,`A18`,`R03`,`E-A14` | `F-A04`,`F-A06`,`F-A14`,`F-A18` | `T07` | Covered |
| RQ08 | Paid-invalid refund hold, savings debits and regrouping | GP-05,GP-08,GP-10; OD §§3,5,11; C-09 | `A04`,`A05`,`A13`–`A19`,`R03`,`R08`,`E-A13`–`E-A19` | `F-A04`,`F-A05`,`F-A13`–`F-A19` | `T06`,`T08` | Covered; E-2 settled queue treatment |
| RQ09 | Advocate admission/removal and role authority | GP-13,GP-19; OD roles | `A03`,`A18`,`A28`,`R09`,`E-A03`,`E-A18`,`E-A28` | `F-A03`,`F-A18`,`F-A28` | `T01`,`T15` | Covered; removal next premium period |
| RQ10 | Claim filing commitment in Stage 2A or 2B and eligibility; 36-day app norm | GP-16; OD §10; C-12 | `A10`,`R03`,`R06`,`E-A10` | `F-A10` | `T03`,`T11`,`T13` | Covered; filing closes at the end of Stage 2B; contract does not enforce 36 days |
| RQ11 | Secretary-only whitelist; self-claim allowed; no contract vote | GP-16,GP-17; OD §8; C-13 | `A11`,`R06`,`R09`,`E-A11` | `F-A11` | `T03`,`T11` | Covered; app warning/charter consultation |
| RQ12 | Multiple whitelisted claims funding and awards | GP parameters; OD §8; C-01 | `A11`,`A15`,`A20`,`R04`,`R06`,`T-S2B`,`E-A20` | `F-A11`,`F-A15`,`F-A20` | `T11`,`T16` | Covered; D-02 settled `SPLIT_PERIOD_CR` |
| RQ13 | Chosen canonical standalone joining pledge, explicit finalize, unconditional inaction finalization | GP-01; OD §8; C-03 | `A08`,`A12`,`A15`,`E-A08`,`E-A12` | `F-A08`,`F-A12`,`F-A15` | `T03`,`T11`,`T15` | Covered; A09 retired |
| RQ14 | Defection only in Stage 3; immediate own-funds push; allocation at A15 | GP-02,GP-08,GP-10; OD §8; C-05,C-08 | `A13`,`A15`,`A16`,`X05`,`X06`,`E-A13` | `F-A13`–`F-A16` | `T04`,`T05`,`T08`,`T12`,`T18` | Covered; no PTD timer |
| RQ15 | Cause-specific savings allocation, coverage eligibility, ceiling premiums | GP-05,GP-07,GP-08; OD §3; C-04–C-07 | `A14`,`A15`,`A16`,`X06`,`R04`,`R07`,`E-A14`–`E-A16` | `F-A14`–`F-A16` | `T05`,`T08`,`T09` | Covered; algorithm delegated |
| RQ16 | Exactly two checks; claim-first; 24h PF and 72h CH | GP-06,GP-08; OD §§4,7; C-07,C-08 | `A14`–`A16`,`A31`,`T-freeze-end`,`T-halt-end` | `F-A14`–`F-A16`,`F-A31` | `T05`,`T09`,`T10`,`T16`,`T17` | Covered; no PTD |
| RQ17 | Secretary-only injection and abandonment consequence | GP-09; OD §4; RD-1 | `A16`,`A31`,`X07`,`R07`,`R09`,`E-A16`,`E-A31` | `F-A16`,`F-A31` | `T09`,`T10`,`T15`,`T16` | Covered; RD-1 no-cap reading settled |
| RQ18 | Refund classes, N−3 queue, exit/recovery flush | GP-04,GP-10; OD §5; C-09–C-11 | `A17`–`A19`,`A32`,`X03`,`R08`,`T-day4`,`T-Nminus3` | `F-A17`–`F-A19`,`F-A32` | `T02`,`T12`,`T13` | Covered; E-2 settled |
| RQ19 | ≥12% fracture per period across all claims | GP-03; OD §6; C-01 | `A13`,`A15`,`A30`,`A32`,`R01`,`R06`,`E-A13` | `F-A13`,`F-A15`,`F-A32` | `T04`,`T05`,`T07`,`T11`,`T12` | Covered; D-01 settled |
| RQ20 | Three stable periods recovery; unpaid-invalid resets; QUEUED-only flush | GP-04; OD §6 | `A32`,`A30`,`R02`,`R08`,`T-recovery`,`E-A32` | `F-A32` | `T12`,`T14` | Covered |
| RQ21 | Graceful exit declaration under any overlay; current period final, no further premium, size next close, claim right | GP-14; OD §10; C-10; RD-2 | `A10`,`A17`,`A19`,`R02`,`R03`,`R08`,`E-A17` | `F-A10`,`F-A17`,`F-A19` | `T13` | Covered; money only after final debits; RD-2 reorg deadline settled |
| RQ22 | Quit/removal declaration under any overlay; deferred structure; funds after final debits; recovery reset | GP-08,GP-10,GP-13,GP-14; OD §11; C-11 | `A18`,`A19`,`R08`,`E-A18` | `F-A18`,`F-A19` | `T07`,`T12`,`T16` | Covered; PF/CH do not block declaration or release funds early; A13 remains Stage 3-only |
| RQ23 | CR signing day 16–Stage 1 in DEFAULT; timing; fracture-only stop | GP-17,GP-18; OD §9; C-14 | `A21`,`A30`,`R01`,`R02`,`T-CR-effective`,`E-A21` | `F-A21` | `T14` | Covered; A22 retired |
| RQ24 | Permanent termination and claimant/non-claim funds | GP-10,GP-21; OD §7; C-22 | `A14`,`A15`,`A31`,`A19`,`A20`,`R04`,`R06`,`R08`,`E-A31` | `F-A14`,`F-A15`,`F-A31`,`F-A19`,`F-A20` | `T06`,`T10`,`T16`,`T18` | Covered; E-1/E-3 settled where applicable |
| RQ25 | Secretary/Advocate/leader/member-key succession | GP-19,GP-20; OD/A3/S9; C-15–C-19 | `A23`–`A29`,`A13`,`A17`,`A18`,`R09`,`E-A23`–`E-A29`,`T-handover` | `F-A23`–`F-A29` | `T15`,`T18` | Covered; RD-3/RD-4 labelled |
| RQ26 | Approval-only token flows, every outbound path, stranded X conservation | GP-11,GP-15; OD token rules; C-02,C-23 | `AP01`,`X01`–`X09`,`R10`,`E-AP01` | `F-A06`,`F-A13`,`F-A16`,`F-A19`,`F-A20` | `T01`,`T05`,`T10`,`T16`,`T17` | Covered; no AP07 |
| RQ27 | Automatic time, PF/CH overlays and catch-up | GP-06,GP-08; OD §§1,4,6 | `A30`–`A32`, active `T-*`,`R01`,`R02`,`E-T01`–`E-T09`,`E-T11` | `F-A30`–`F-A32` | `T12`,`T14`,`T15`,`T17`,`T18` | Covered; E-T10 retired |
| RQ28 | Atomic transfers, replay/signature/domain/conflict rejection | SPEC §§22–24; INS; GP-16 | Active `A*`,`AP01`,`X01`–`X07`; stable errors matrix §2 | All active flows' failure/resume states | `T17` | Covered as specification |
| RQ29 | Evidence commitment, privacy, off-chain charter process, app norms | GP-16,GP-17; OD §8; C-12,C-13 | `A10`,`A11`,`R06`,`E-A10`,`E-A11`,`IC-11` | `F-A10`,`F-A11` | `T03`,`T11`,`T13` | Covered; infrastructure excluded |
| RQ30 | Explicit exclusions, retired mechanisms, superseded rules | GP-11,GP-16,GP-21; DL; C-25 | No active IDs for retired/excluded features; `A31` only two triggers | Disabled/absent controls with reasons | `T06`,`T10`,`T16`,`T17`,`T18` | Covered |

## 9. Completion audit

| # | Completion question | Honest status | Evidence / limitation |
|---|---|---|---|
| 1 | Does every applicable method, outbound transfer/call and time transition have behavior? | **Covered in documentation** | Matrix inventories active A calls, retired tombstones, `AP01`, `X01`–`X09`, `R01`–`R10`, active events, and all active `T-*` triggers. No deployed TP-P0.3 implementation exists to audit. |
| 2 | Does every supported UI action map to a contract interaction, read, or explicit off-chain action? | **Covered in documentation** | Active F-Axx/F-AP01 flows map to active calls/reads; F-A07/F-A09/F-A22 are retired. UI-only `U11`–`U14` are not protocol reads. |
| 3 | Does every contract action have initiation/monitoring UI or a permissionless/background path with visible status? | **Covered in documentation** | Permissionless paths/status are defined for A14,A15,A20,A30,A31,A32. A08 is a one-time joining pledge. Browser assistance prefills A06; only the member submits it. |
| 4 | Are role, state, status and time-window combinations accounted for, including rejection? | **Covered in documentation** | Matrix §9 covers active calls; role sharing is allowed at any size; A02 is allowed in F for existing members; A10 filing is open in S2A and S2B; A17/A18 declarations remain available under PF/CH without early fund release; A21 is S2B/D only; retired calls have no rows; E/RD items are isolated in §10. |
| 5 | Can every worked trace reach a unique monetary/status outcome from approved rules? | **Covered as a trace contract** | T01–T18 are recomputed in the trace companion and indexed in matrix §11. D-01–D-03 no longer branch. E-1–E-4/RD-1–RD-4 are settled by [REPLY] and applied consistently. |
| 6 | Are contradictions resolved by cited authority or isolated, and is every gap attached to exact interactions? | **Yes for documentation scope** | C-01–C-25 are traced in §4; O-01–O-40 are reclassified in §6; RQ01–RQ30 are updated in §8; only E-1–E-4/RD-1–RD-4 remain in §10. |
| 7 | Does every rule trace to a GP or owner decision and avoid contradicting a GP? | **Yes for these two documents** | Source-to-GP/OD audit in §4 and RQ source column. Delegated choices are labelled; stale OD/PTD conflicts are expressly superseded. |

### 9.1 ID and link validation

- Active actions: `A01`–`A06`, `A08`, `A10`–`A21`, `A23`–`A32`. Retired tombstones: `A07`,`A09`,`A22`; no renumbering.
- Retired flows/events: `F-A07`,`F-A09`,`F-A22`; `E-A07`,`E-A09`,`E-A22`; retired PTD trigger/event `T-PTD-end`,`E-T10`.
- `AP01` is the only approval ID; there is no `AP07`. `X01`–`X09`, `R01`–`R10`, `T01`–`T18`, `RQ01`–`RQ30`, `O-01`–`O-40`, `C-01`–`C-25`, `D-01`–`D-03`, and `IC-01`–`IC-13` are represented.
- Read IDs are direct and canonical: `R01`–`R10` are the only protocol read groups; `U11`–`U14` are UI-only labels. No alias or renumbering layer exists.
- Relative links to repository companions and governing updates resolve. The governing owner record is `docs/Updates/TandaPay-Architecture-Answers-StepFun.md` (741 lines, including Addendum B); the older workspace-root copy is not the governing copy.

### 9.2 Execution disclosure and validation result

No protocol implementation, build, deployment, simulation, or test-suite run was performed. Documentation validation is a static consistency check only.

Final owner-Reply static recheck: **PASS** for 14 release documents, all relative links, balanced fences, Markdown table widths, 29 active A IDs with ordered parts 1–14, canonical `JoiningPledgeRecorded`, one-sided `HandoverExpired` + `SecretarySucceeded`, distinct `MemberRemoved`, T06 March 4 release, T08 close-time paid-invalid classification, and E-3 following E-1. No code execution is claimed.

The validator checks active/retired ID inventories, C-01–C-25/O-01–O-40/RQ01–RQ30/T01–T-18 completeness, settled D values, required GP-compliance phrases, absence of stale active-policy terms, Markdown table column consistency, and relative companion links. It does not validate Solidity, EVM behavior, signatures, token transfers, or production security.

### 9.3 Corrected-policy consistency validation

| Corrected rule | Matrix enforcement | Audit enforcement | Result |
|---|---|---|---|
| GP first, OD second; DL/CORR application map; PTD subordinate | Canonical §0.1 | Header and §1 source registry | PASS |
| D-01/D-02/D-03 settled; no flags/open errors | §1, §3 | §3, all RQ rows | PASS |
| A07/A09/A22 retired with no renumber | §3.1, §10, no availability rows | §6.1, §7, §9.1 | PASS |
| A08 chosen canonical standalone joining pledge; silence finalizes | §3, `A08`,`A15` | C-03, IC-06, RQ13 | PASS |
| Own-browser payment assistance; AP01 ordinary allowance; no AP07 | §1–§3, `A06`,`X01`,`X02` | C-02, RQ05/RQ26 | PASS |
| A13 immediate own-funds push only; A15 allocation | `A13`,`A15`,`X05`,`X06` | C-05, RQ14/RQ15 | PASS |
| Exactly two checks; A14 Next only; A15 both claim-first; no PTD | §2, §4.2, §8 | C-07/C-08, RQ16 | PASS |
| Ceiling premiums and 1.1× savings-only; excess escrow; no rounding shortfall | §4.2, `A06`,`A14`,`R04` | C-04, IC-01/IC-02, RQ04/RQ15, E-4 | PASS |
| A10 filing only in Stage 2A; closes at Stage 2B | `A10`, §2 availability | C-12, RQ10 | PASS |
| A17/A18 declarations under PF/CH; money after final debits; A13 Stage 3-only | `A13`,`A17`,`A18`, §2 availability | C-05/C-10/C-11, O-19/O-20, RQ14/RQ21/RQ22 | PASS |
| A02 allowed in fracture; future-period structure | `A02`,`A04`,`A05`, §9 | C-20, RQ06 | PASS |
| CR day 16–Stage 1/DEFAULT; no-claim current end; claim next end ≥18d; fracture-only stop | `A21`, `T-CR-effective` | C-14, RQ23 | PASS |
| Graceful exit current period final; no further premium; size next close | `A17` | C-10, RQ21 | PASS |
| 36-day incident limit app norm; self-whitelist allowed | `A10`,`A11` | C-12/C-13, RQ10/RQ11/RQ29 | PASS |
| Role sharing any size; ≥2 successors; revised handoffs/auto succession | §1, `A01`,`A23`–`A26`,`A28` | C-15–C-19, RQ25, T18 | PASS |
| A14 <3 valid subgroups immediate termination; E-3 settled A15 repeat | `A14`,`A15`,`A31`, §12 | C-22, RQ24, E-3 | PASS |
| Stray X conservation | §5.2, `R10` | C-23, RQ26 | PASS |
| E-1–E-4 and RD-1–RD-4 settled by owner Reply and applied | §12 | §10 | PASS |
| T01–T18 reflected | §11 | RQ trace column, §9.1 | PASS |

## 10. Settled edges and readings

The owner Reply (`../../Reply-to-StepFun-Build-Inputs.md`, lines 15–17) approves E-1–E-4 and RD-1–RD-4 as written. No protocol confirmation remains open in this profile. E-3 follows E-1.

| ID | Status | Settled treatment | Exact affected IDs |
|---|---|---|---|
| `E-1` | **SETTLED** | Claim keeps full 72h; premium expiry waits and termination settlement waits for claim resolution. | `A15`,`A16`,`A31`,`T-freeze-end`,`T-halt-end`,`T10`,`T16` |
| `E-2` | **SETTLED** | Paid-invalid held premium releases without N−3 queue. | `A14`,`A15`,`A19`,`R08`,`T08`,`T12` |
| `E-3` | **SETTLED** | Repeat subgroup check at A15; structural termination follows E-1 and waits for an open claim halt’s full window/resolution. | `A13`,`A15`,`A31`,`T06`,`T18` |
| `E-4` | **SETTLED** | Newcomer savings-only amount is `ceil(11*originalPremium/10)`. | `A01`,`A06`,`T01`,`T09` |
| `RD-1` | **SETTLED** | Injection has no cap; transparency safeguard; cannot validate a subgroup or pay a non-whitelisted claim. | `A16`,`X07`,`R07`, dashboard injection share |
| `RD-2` | **SETTLED** | Reorg requests by the 15th; deadline shown wherever regrouping/graceful exit is possible. | `A04`,`A05`,`A17`,`T13` |
| `RD-3` | **SETTLED** | Recommend six or more successors above 35 members; contract minimum remains two. | `A01`,`A23`,`T15` |
| `RD-4` | **SETTLED** | One-sided/top-ranked fallback, days 16–26/once per period, and replaced-secretary placement in the vacated succession position. | `A24`–`A26`,`T-handover`,`T15` |

### 10.1 Required source-to-GP/OD audit for future edits

Every future rule change must cite the highest applicable GP and owner source, affected A/AP/X/R/event/time/flow/trace IDs, and whether it is owner-settled or a delegated implementation choice. A lower-authority source cannot override GP, OD or the later owner Reply.
