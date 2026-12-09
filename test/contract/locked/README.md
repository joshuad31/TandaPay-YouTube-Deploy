# Locked tests (Phase 0 yardstick)

Written Dec 9 2026 from the spec and Joshua's confirmed invariants by an independent author (Claude).
The builder may not edit, add or remove anything in this folder. `node tools/check-lock.mjs` fails if any
file differs from `LOCK.sha256`. Only the owner relocks (`node tools/check-lock.mjs --relock`) after
approving a new or changed test.

Run: `forge test --match-path "test/contract/locked/*"` (about 4 minutes after the build).
A gate passes only when every test here is green, together with every earlier gate.

| File | What it checks |
| --- | --- |
| LockedTracesLayer1.t.sol | Traces T01, T02, T03, T11.1 with the trace's own numbers |
| LockedINV2Termination.t.sol | INV-2: a funded award survives termination |
| LockedMoneyRules.t.sol | P-2 (fuzzed), P-5, INV-5 (paid-invalid and leaver premiums) |
| LockedInvariants.t.sol | Fuzzer: INV-1..INV-5, P-1, P-3, P-4, P-5 at 44 and 70 members |
| LockedFuzzFindings.t.sol | Short replays of real bugs the fuzzer found |
| CommunityHandler.sol, LockedBase.sol | The fuzzer's community and its independent books |
