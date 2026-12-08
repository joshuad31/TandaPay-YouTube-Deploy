# Current owner amendment — December 8, 2026

Read /home/sandbox/workspaces/TandaPay Stepfun Architecture/Key-Refund-Upgrade-2026-12-08/OWNER-GAS-ADDENDUM-4M-2026-12-08.md first. The post-creation ceiling for this upgrade is now 4,000,000 gas; creation remains 8,000,000. This supersedes earlier 3M constraints. Finish verification and report remaining failures without a new redesign or lower-gas optimization loop. No time cutoff.

---

# Complete the owner-requested key and refund upgrade

December 8, 2026. This final package replaces the earlier keys/queue/paid-invalid drafts and their proposed AVAILABLE-credit refund mechanism. Read the two phase files in this folder and perform only their stated work, in order:

1. 01-KEY-IDENTITY.md — remove key replacement and use immutable membership identity for open-claim reservations.
2. 02-REFUNDS-QUEUE-PAIDINVALID.md — actual wallet refunds, the three-slot fracture queue, paid-invalid premium return/savings retention, and permissionless due-refund sweep.

Joshua has requested completion of both phases. Keep them separate in implementation and reporting. Complete and verify phase 1, save its source hashes/results/checkpoint, then continue phase 2 under this same authorization. Do not stop merely to ask whether to start phase 2. An independent external review follows the completed package; no earlier draft's review sentence should become a permission gate between the two explicitly requested phases. A concrete technical blocker should be reported, with evidence and preserved work. Do not replace a narrow failure with another broad redesign.

There is NO three-hour/five-hour or other elapsed-time cutoff. Preserve checkpoints across context windows, then continue the remaining checks. No automatic extra assignment, new agent or unrelated backlog is authorized.

## Owner choices to preserve

- One approved key/address per membership; no key rotation. Restoring the same key on another device is not a change of address. The Advocate retains ordinary admission/removal authority. A different admitted address is a new membership and does not inherit old funds or claims.
- Refunds required to be returned must reach the recorded owner's wallet. An on-contract AVAILABLE credit is not a completed refund. Paid-invalid uncovered premiums are returned when classification is materialized, not held until Stage 3 or put into the covered-refund queue. Savings remain until exit, subject to existing legitimate obligations.
- Covered fracture refunds enter three queue slots, advancing once per scheduled period boundary; oldest pays the wallet. Recovery pays all remaining queued funds. Preserve each source refund's age. The three-period convention is C(k+3), as defined in phase 2.
- Anyone may trigger due refund payments to their recorded owners, including a bounded sweep on the local 25th. Do not require waiting until the 25th when payment is already due. Do not sweep immature queues, savings or claimant-only awards.
- Preserve the owner's recovery-window table and loss/reset rules. Paid-invalid classification is not independently another loss; nonpayment and later defection can invalidate a paid member's subgroup. No new five-period claim waiting rule.
- Keep the paged architecture and verified defector-refund correction. No rounding change or upkeep-helper implementation. Fracture paths must fit the 4M cap and make bounded progress; do not undertake extra fracture-gas optimization.
- Normal atomic token-transfer failure is accepted: a failed current transaction is not completion, and its liabilities cannot be discarded or reused. No blacklist-specific workaround, skipped recipient, alternative payment address or default withdrawable-credit redesign is requested.

## Work location and baseline

Canonical VM checkout: /home/sandbox/workspaces/TandaPay YouTube Deploy. Read its applicable AGENTS.md. Inspect current HEAD/origin/full status and hashes; preserve newer work. The last independently checked contract was 01ef2d34bbc9ec58b50969e5861c5036425dbb08897e2df201e9b370c7873b35 with 96 passing Forge tests and passing production sizes. Do not reset the checkout to that hash. Windows and VM histories are independent; do not synchronize them or copy .git metadata.

The exact original ReviewIndependent.t.sol is included here for durable availability, SHA-256 11f0a38a03d99595b40f8f7d1ec4305a762ed5b7d2172a52a8be89df9ad20f15. Preserve it unchanged as historical evidence; do not import unrelated expected-failing contracts into the active suite.

Save this coordinator and both phase files verbatim under review/key-refund-upgrade/ before editing. Each phase maintains its own exact assignment and durable logs/report as specified. A context handoff includes exact current instructions plus source hashes, work, commands/results and remaining checks; it does not revive old time cutoffs or broaden scope.

On completion, provide one summary linking both phase reports, source identities, focused/full Forge and relevant npm/build results, production sizes, capped receipts, wallet payouts/remaining liabilities and any unresolved concrete issues. Then stop for independent review. Do not commit, push, publicly deploy, send real-fund transactions, synchronize Windows, migrate Communities runtime or edit adopted charter/pledge artifacts. Disposable loopback-only EVM testing with synthetic accounts remains allowed.
