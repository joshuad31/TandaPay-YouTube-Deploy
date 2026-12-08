# Current owner amendment — December 8, 2026

Read /home/sandbox/workspaces/TandaPay Stepfun Architecture/Key-Refund-Upgrade-2026-12-08/OWNER-GAS-ADDENDUM-4M-2026-12-08.md first. The post-creation ceiling for this upgrade is now 4,000,000 gas; creation remains 8,000,000. This supersedes earlier 3M constraints. Finish verification and report remaining failures without a new redesign or lower-gas optimization loop. No time cutoff.

---

# Phase 1 — remove key replacement and stabilize claim identity

Final owner-requested instruction, December 8, 2026. Read START-HERE.md first. Complete and verify this phase before the refund phase. Both are explicitly included in the requested upgrade; save the phase checkpoint and continue to phase 2 without another permission request.

## Owner's current rules

Joshua explicitly stated: “Policyholders are NOT permitted to rotate keys for any reason” and “Each member is permitted to have only one key. That one key could be stored on many devices or one device.”

Membership and coverage belong to the approved key/address. Copying/restoring that same key on another device is not changing the address and needs no contract transaction. If the key and its recovery material are lost, the old address's funds and claims are not reassigned. A different address must follow normal Advocate admission as a new membership. There is no self-service replacement of a membership's approved address.

The presence of A27 in an earlier generated specification is not proof of owner approval. Record its removal as enforcement of the owner's explicit December 8 clarification; do not claim to have proved who originally inserted it or invent an earlier approval.

## Baseline and work boundary

Use only /home/sandbox/workspaces/TandaPay YouTube Deploy. Read applicable AGENTS.md instructions. Record HEAD, origin, complete status and source hashes; preserve uncommitted and newer work. The last independently checked contract SHA-256 is 01ef2d34bbc9ec58b50969e5861c5036425dbb08897e2df201e9b370c7873b35, including the verified defector-refund correction. It is an observation, not a reset target. Windows and VM histories differ; do not import Git metadata or synchronize Windows.

No changes to refund timing, savings allocation/rounding, queues, upkeep helpers, architecture optimization, claim eligibility windows, economic entitlements, or adopted community artifacts. Preserve the aggregate-defector-refund correction and its tests. This is preparation for future builds, not migration of an existing deployed contract.

## Required implementation

1. Remove the public replaceMemberKey and keyRotationDigest entry points, their rotation-only library logic and the MemberKeyReplaced event. Remove only signature/digest helpers and errors proven unused elsewhere. Retain existing struct fields/storage slots when removing them would shift layout; mark unused fields honestly. No remaining code may replace an existing member's key with another address. Ordinary initial assignment on admission remains valid. Keep ordinary admission and removal Advocate-only; do not give these powers to members or the secretary.
2. Anchor open-claim reservations to immutable member IDs throughout filing, co-claimant validation and period rollover. Append a new member-ID mapping if necessary; leave old slots reserved and unused rather than silently reinterpreting stored keys. Audit every reservation read/write. Document that this is new-build storage behavior; no live migration is authorized or claimed.
3. Preserve one open claim per member ID per funding period, including co-claimant membership and claims moving into later eligible periods. The protocol does not learn that different addresses belong to the same human. A new admission is a distinct membership with its own coverage/incident eligibility. Do not transfer the old membership's claim or funds to it, or invent biometric/person-identity tracking. Preventing one person from holding multiple concurrent approved memberships belongs to Advocate admission/community enforcement, not an imaginary on-chain identity oracle.
4. Remove the feature from Roles.tsx and any other controls, plans, mock/real adapters, ABI, tests and current traceability inventories. Preserve unrelated role/signature behavior. Check actual ABI encoding as well as visible buttons. Clear or invalidate stale local transaction previews that would call the removed function.
5. Update current Deploy specifications, matrix/UI flows, decision log and generated reference files consistently. Mark A27/E-A27/O-14 retired without renumbering other IDs. Preserve historical documents and receipts. Do not modify Communities' pinned runtime, charter, pledge or repository in this assignment. Explain that existing historical pins do not certify this new build.

Suggested member-facing wording: “Your membership uses this approved address. Restore the same key from your backup if needed. A different address requires normal admission as a new membership and does not receive this address's funds or claims.” Do not promise recovery of a lost key or guaranteed readmission.

## Verification

- Preserve the complete original ReviewIndependent.t.sol under review/defector-refund-fix/original-regressions/. Required SHA-256: 11f0a38a03d99595b40f8f7d1ec4305a762ed5b7d2172a52a8be89df9ad20f15. Do not edit this historical evidence or import its unrelated expected-failing tests into normal discovery.
- The old key-rotation reproduction is superseded by intentional feature removal, not simply deleted to hide a failure. Verify the removed selectors cannot successfully execute and cannot alter any member key or balance. A revert due merely to an uninitialized fixture is insufficient; use an initialized contract and formerly valid inputs. Verify removed events/functions are absent from the generated ABI.
- Test duplicate filing and co-claimant duplicates for the same member ID; current/future reservation conflicts; unwhitelisted claims rolling forward; and successful day-16 processing after permitted sequences. Use concrete enumerated cases and meaningful fuzz/invariant coverage; do not claim finite tests prove every imaginable sequence unreachable.
- Test normal new-address admission as a distinct member ID, with actual incident/admission/coverage requirements. Do not assert that the contract knows it is the same person. Show that admission does not assign old balances or claims to the new record. Keep lifetime 70-member/17-subgroup caps and the existing fracture admission restriction unchanged; report their consequences.
- Preserve all other Bootstrap assertions when replacing rotation-specific tests. Run focused, relevant existing and full Forge tests, production sizes, VM npm tests, typecheck and web build. Update and run affected structural traceability checks with honest source identity. Report pre-existing failures separately; do not weaken assertions or claim semantic certification from a structural check.
- Obtain capped loopback receipts for representative filing/duplicate rejection/rollover. Required transactions must remain at or below 4M gas, creation at or below 8M. If a reachable reservation collision still prevents progress, report the exact public sequence and attempted recovery; do not invent claim expiry, merging or a 36-day on-chain cutoff.

## Completion and continuation

No elapsed-time cutoff. Continue this single task through its checks, preserving checkpoints across contexts. Save this reviewed assignment verbatim to review/key-identity-fix/ASSIGNMENT.md. A handoff must include that exact assignment plus current source identity, work, commands/results and remaining checks. Continue after a context change without a new timer or redundant authorization request.

Save durable logs and a completion report under review/key-identity-fix/. Report every retired interface/event/error, source identities, test changes/results, receipts, sizes and any concrete blockers. Save a verified checkpoint and continue phase 2 as directed by START-HERE.md. External independent review follows completion of both requested phases. No commits, pushes, public/testnet/mainnet deployments, real funds, Windows synchronization, other-repository changes or adopted-artifact edits. Disposable loopback EVM testing with synthetic accounts is allowed.
