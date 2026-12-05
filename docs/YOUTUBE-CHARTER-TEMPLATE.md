# TandaPay YouTube Community Charter Template

**Draft for owner and community review.** Replace every `[bracketed field]` before committing the charter hash. This template adds no contract powers and does not override the [Governing Principles](Updates/TandaPay-Governing-Principles.md). It has not received legal review.

## 1. Identity

- Community: `[name]`
- Purpose: `[purpose]`
- Contract: `[address]`
- Chain ID: `[ID]`
- Six-decimal token: `[address/symbol]`
- IANA time zone: `[zone]`
- Charter version/hash: `[version/hash of final canonical text]`
- Effective date: `[date]`

We are a self-selecting creator community. We deploy and run our own TandaPay instance and make our own governance and compliance choices.

## 2. What TandaPay means here

TandaPay lets us put money behind our shared assessment of a creator grievance against YouTube. A paid claim is our community's **financially backed attestation** that the grievance is real. It is not indemnity, is not calculated from lost revenue and does not promise to make anyone whole.

Our coverage requirement (CR) is `[amount]`. We keep it modest: its size reflects the seriousness of our commitment, not the size of anyone's loss. In protocol terms, “covered” means a member belongs to a valid subgroup, paid for the incident period, and is eligible to file and participate in a claim. It does not mean a guaranteed outcome.

## 3. Membership

1. A valid subgroup has 4–7 paid members at premium-window close. We need at least three.
2. The Advocate admits and removes members. Removal takes effect next premium period.
3. A receiving subgroup leader must approve each assignment on-chain; neither secretary nor Advocate may override it.
4. Existing members may regroup or create subgroups during fracture, effective next period. New members may not join during fracture.
5. Members back up their keys. TandaPay cannot recover a lost key.

## 4. Pledge and claim decision

Every member accepts [PLEDGE.md](PLEDGE.md). The pledge is irrevocable. Silence keeps it: at Stage 3 close, every member covered for the incident period who has not defected finalizes all whitelisted claims for that period.

Defection is the only way to withdraw from a claim. It is available only during the three-local-day Stage 3 window. A defector permanently leaves and immediately receives all own funds. There is no abstention or revocation.

## 5. Roles

### Secretary

The secretary alone whitelists claims on days 1–15, signs CR changes from day 16 until the premium window, and injects during an emergency. The secretary cannot change architecture, cancel a signed CR change or manually end the community. The secretary may whitelist their own claim only after consulting other subgroup leaders and recording that consultation.

At least two ranked successors are named before the first covered period; above 35 members we recommend six or more. A one-sided handover installs the top-ranked successor if the nominee does not accept within 24 hours. Automatic succession occurs when the secretary's exit takes effect.

### Advocate and subgroup leaders

The Advocate admits/removes members and ideally supports newcomers, disputes, regrouping and claimant advocacy. The secretary may also hold this role. Leaders review permitted evidence and approve receiving assignments; their review is consultation, not an on-chain vote.

## 6. Claims we consider

A creator may allege that YouTube acted against its own Terms of Service, Community Guidelines or applicable law: wrongful strikes or terminations, demonetization, removed videos, shadow-restriction, failed appeals or inconsistent enforcement.

A claim is valid when, after reviewing the evidence, the community concludes that YouTube's action was wrong under its own rules or the law. Members may test claims against our NotebookLM corpus: `[corpus URL — owner to supply]`.

The secretary has discretion to whitelist. The 36-day incident-to-whitelist limit is a charter/app norm, not a contract check. The app warns when exceeded; a manually signed stale claim remains visible and members may defect.


## 7. Evidence and procedure

We use [CLAIM-PROCEDURE.md](CLAIM-PROCEDURE.md). Every claim has a narrative, evidence manifest, version hashes, secretary review and redacted member view.

- Claimant and secretary see unredacted material.
- Subgroup leaders see only `[charter-permitted subset]`.
- Every covered member sees the redacted claim.
- Public/semi-public evidence usually needs light redaction. Private correspondence and revenue data are encrypted client-side.
- Our storage adapter/URL is `[adapter/URL]`; we may replace it without changing the contract.
- Every published version is hash-committed. Deleting access never rewrites committed history.

No app poll or on-chain vote decides truth. Individual finalization or defection is the economic decision.

## 8. Shortfalls, fracture and leaving

Premiums round up. Savings are debited only at the two shortfall checks. Defector shortfalls use remaining old-subgroup savings first, then the covered community; all subgroup tiers finish before the pooled community remainder. Members not covered for an escrow's period do not pay toward it. The secretary cures any residual or the community terminates.

Fracture begins at 12% or more defection against the covered incident-period denominator, counted once across all claims. During fracture, refunds mature N−3, new admissions stop and CR changes stop. Recovery takes three consecutive periods with no defections or quits. Graceful exits and paid-invalid status do not reset recovery.

A member may always leave. Defectors receive all own funds immediately. Others receive savings and queued refunds after final debits. A graceful exit makes the current period final, requires no further premium and retains final-period claim rights. Request a needed reorg by the 15th.

## 9. After a paid claim

Payment begins our support. We commit to amplify the claimant and verified record, help with appeals and documentation, organize agreed public pressure, preserve the committed record, and treat the claimant with dignity without promising outcomes.

Specific commitments/coordinators: `[commitments and limits]`. These are charter commitments, not contract-held funds.

## 10. Termination, records and responsibility

Termination occurs only after an uncured emergency deadline or fewer than three valid subgroups at premium-window close. A later Stage 3 structural failure does not shorten an open claim halt. Termination is permanent: claimants keep finalized funds and other funds are handled as quits. Stray tokens remain stranded.

Public records: `[events, claim records, receipts, export location]`. Private evidence is not published without authorization.

The contract commits this charter hash; this release has no amendment transaction. A different charter requires a new instance. Each community is responsible for its own compliance and legal choices. This is open-source software, not an operated service, and this release has no legal review.

### Adoption

- Secretary: `[name/key]`
- Advocate: `[name/key]`
- Subgroup leaders: `[names/keys]`
- Adoption record: `[date/transaction/off-chain record]`
