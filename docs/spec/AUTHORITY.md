# Authority and amendment provenance

Authority is **subject-specific and dated**, not a blanket ranking of filenames. A later explicit owner decision amends older text only on the subject it addresses. Historical sources remain evidence; code describes execution and is not normative authority.

| Subject | Authority | Date / scope | Status |
| --- | --- | --- | --- |
| Money, silence-finalization, shortfalls, exits, bounded secretary powers | `docs/Updates/TandaPay-Governing-Principles.md` GP-01–GP-22 | December 3, 2026 | Applicable unless later amended on the same subject |
| Spec corrections and reply settlements | `docs/Updates/TandaPay-Spec-Corrections-for-StepFun.md`, `docs/Updates/Reply-to-StepFun-Build-Inputs.md` | December 3–4, 2026 | Applicable subject to later owner decisions |
| 70 members / 17 subgroups; bounded bootstrap | `LOG:D-14` in `docs/Updates/TandaPay-Decision-Log.md` | December 5, 2026 | Direct owner decision |
| Permissionless deterministic calendar maintenance | `DEPLOY:D-8` in `docs/OWNER-DECISIONS-TESTNET.md` | Test-stage owner record | Applicable to calendar authority |
| Present-period whitelisting privilege; incident-to-whitelisting maximum 36 days | Direct Joshua quotation reproduced in `Spec-integration-review-2026-12-05/STEPFUN-START-HERE.md` and the reviewed plan | December 5, 2026 | Direct owner clarification |
| Claim amendments before whitelisting; original and all versions retained; exact final version frozen; no post-whitelist content amendment | `Claim-amendment-clarification-2026-12-05/STEPFUN-ARCHITECTURE-CORRECTION.md` | December 5, 2026 | Direct owner clarification; supersedes revision-2 FIND-04 informal-amendment proposal |
| Lifetime rather than active 70/17 cap; incident-date bug; detailed FIND-03 follow-ups | Attributed December 5 rulings in the reviewed plan | December 5, 2026 | Attributed only where no primary owner record is bundled; do not promote to decision log without exact provenance |

## Amendment rules

- Preserve original owner sources and superseded specifications; do not rewrite history to match code.
- The consolidated spec cites the authority for each changed rule.
- Unresolved conflicts remain in `FINDINGS.md` with an explicit disposition.
- A disposition of “document only” or “accepted limitation” does not by itself establish conformance.
- The 36-day rule is a charter/app enforcement norm in the authorized design, not a new contract rejection. Membership-on-incident-date remains a requirement; the new build records completed admission time and validates the declared timestamp.

## Implementation identity

The normative pages describe baseline `93fc108e5df1d1a973a13c661fdbdc69906ecb66` unless a page explicitly says “claim-fix working tree” or “gas-redesign working tree.” The current uncommitted redesign is identified by `SOURCE-IDENTITY.json` (HEAD, ABI hash and sorted source-tree hash); it is not deployed and does not inherit baseline deployment evidence. Exact owner quotations retained for these profiles are copied with provenance under `authorities/`, including `OWNER-GAS-BOUNDED-2026-12-07.md`.
