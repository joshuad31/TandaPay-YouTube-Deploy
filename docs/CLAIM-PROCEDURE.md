# TandaPay YouTube Claim Procedure

**Draft for owner and community review.** This off-chain charter procedure does not override the [Governing Principles](Updates/TandaPay-Governing-Principles.md). The contract enforces money, deadlines, coverage and structure; it does not decide truth or verify an app vote. No legal review has been performed for this release.

## 1. Purpose

This procedure evaluates a creator's allegation that YouTube acted against its own Terms of Service, Community Guidelines or applicable law.

A paid claim is the community's **financially backed attestation** that the grievance is real. It is not indemnity, is not calculated from lost revenue and does not promise to make the creator whole. Post-payment support—amplification, appeals, documentation and public pressure—is the real value.

Typical grievances include wrongful strikes or terminations, demonetization, removed videos, shadow-restriction, failed appeals and inconsistent enforcement.

## 2. Roles and access

| Role | Evidence access | Responsibility |
|---|---|---|
| Claimant | Own unredacted material | Truthful narrative, evidence and redaction requests |
| Secretary | Unredacted review packet | Review, consult leaders, whitelist days 1–15 |
| Subgroup leaders | Charter-permitted subset | Review and advise; no on-chain vote |
| Covered members | Redacted claim and permitted evidence | Finalize or defect in Stage 3 |
| Advocate | As charter permits | Claimant/community support |

All covered members see the redacted claim. Public/semi-public evidence usually needs little redaction. Private YouTube correspondence and revenue data use client-side encryption.

## 3. Evidence packet

The claimant supplies:

1. community/member identity and contact preference;
2. incident date, time and time zone;
3. affected video/channel/account identifier;
4. concise narrative and why the action appears wrong under YouTube's rules or law;
5. strike, termination, demonetization or restriction notices;
6. appeal correspondence and outcomes;
7. video or description;
8. relevant analytics screenshots;
9. comparable enforcement cases;
10. citations into the NotebookLM corpus: `[corpus URL — owner to supply]`;
11. witnesses and sharing consent;
12. confidentiality requests and proposed redactions.

Never submit passwords, private keys, secrets or unrelated personal data. Minimize revenue information and redact identifiers where possible.

## 4. Storage and commitment

Use the community-selected adapter in [EVIDENCE-STORAGE.md](EVIDENCE-STORAGE.md). The default is client-side encrypted local export plus community URL.

1. Separate public, redacted and private artifacts.
2. Encrypt private items in the browser before export.
3. Hash each file and create a canonical manifest.
4. Publish the permitted packet to the community location.
5. Verify published bytes against the manifest.
6. Submit A10 with incident period, evidence hash/version and filing hash.
7. Publish corrections as a new version; never silently replace a committed file.

Deletion removes access but never rewrites an on-chain hash. A mismatch is an integrity failure, not permission to substitute a newer file.

## 5. Filing and eligibility

- The claimant must have been covered for the incident period, including an eligible graceful exiter's final period.
- Filing is open in Stage 2A and 2B; whitelisting only on days 1–15.
- A Stage 2B filing must show that the current whitelist window has closed.
- The app warns when incident-to-whitelist time exceeds 36 days. This charter norm is not a contract rejection; a manually signed stale claim remains visible and members may defect.
- One active claim per claimant/incident period is allowed.


## 6. Secretary review

The secretary writes a public-facing summary with alleged action and relevant YouTube rule or legal basis; supporting and contradicting evidence; corpus citations and comparable cases; redactions/access limits; claimant questions; proposed claimant set; and leader consultation record.

If the secretary is the claimant, the app warns members. The charter requires consultation with other subgroup leaders and a record of it. The contract permits self-whitelisting; members may defect.

The secretary alone signs A11 on days 1–15, freezing claimants, evidence version and review hashes. App polls and leader reviews create no on-chain vote.

## 7. Member evaluation and Stage 3

Every covered member reviews the redacted claim and may test it against the corpus. The member has one outcome for the incident period across all frozen whitelisted claims:

- **Finalize (A12):** explicitly release the eligible contribution toward the frozen claims;
- **Do nothing:** keep the pledge and finalize automatically at Stage 3 close;
- **Defect (A13):** permanently leave, receive all own funds immediately and signal contention.

Defection is available only during Stage 3, the first three local calendar days of the next month. No notice, abstention or revocation exists. A member cannot finalize one claim and defect against another in the same period.

Multiple claimants share one period CR equally, with integer residue to lowest claimant IDs. No active claim is partially paid: full applicable CR funding or the emergency/termination rules apply.

## 8. Funding and settlement

Premiums round up; excess follows the escrow's normal refund. Savings are debited only at the two close checks. All defector subgroup tiers finish before the pooled community remainder. The secretary may inject only in an emergency.

The claim escrow is cured before next month's escrow. A claim shortfall gets a 72-hour halt after Stage 3 close; a next-escrow shortfall gets a separate 24-hour emergency. If premium expiry comes first, the claim keeps its full window and termination settlement waits for it to resolve.

A20 pays frozen awards atomically when fully funded. On termination, the claimant keeps funds already finalized toward the claim. No document can promise a particular payout.

## 9. After a paid claim

Record the paid claim as a financially backed attestation, then:

1. publish a printable/PDF record with private material removed;
2. amplify the claimant and verified facts;
3. assist with appeals and documentation;
4. organize agreed public pressure;
5. preserve committed evidence and correction history;
6. avoid presenting the attestation as an outside legal judgment or guaranteed platform action.

Post-claim support is a charter commitment, not an escrow held by the contract.

## 10. Integrity and disputes

- **Hash mismatch:** stop review, preserve the mismatch and request a new committed version.
- **Storage unavailable:** use a local encrypted export; chain commitments remain unchanged.
- **Confidentiality conflict:** restrict access and publish a redacted view; never rewrite history.
- **Alleged false evidence:** record the allegation; members still decide economically through finalization or defection.
- **Secretary misconduct:** visible on-chain; use charter, succession and exit/defection rights. There is no truth oracle.

Each community is responsible for its own compliance and legal choices. This procedure is not legal advice.
