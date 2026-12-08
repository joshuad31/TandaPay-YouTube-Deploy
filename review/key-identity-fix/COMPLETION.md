# Phase 1 completion — immutable member identity

Status: verified checkpoint; phase 2 authorized to continue.

## Implementation

- Removed `replaceMemberKey`, `keyRotationDigest`, their library logic, and `MemberKeyReplaced` from the contract and generated ABI.
- Retained `Member.keyEpoch` and legacy address-keyed `_activeClaim` storage slots as reserved/unused. Appended `_activeClaimById` without moving existing slots. This is new-build behavior; no live migration is claimed.
- Filing, co-claimant validation, reservation writes and rollover now use immutable member IDs. Ordinary admission/removal remains Advocate-only and a new address receives a distinct member ID with no inherited funds or claims.
- Removed the Roles rotation form, mock mutation, adapter special case and ABI entries. Added immutable-address guidance and a retired-action guard that invalidates persisted A27 drafts and blocks previews/retries.
- Marked A27/E-A27/O-14 retired without renumbering in current Deploy/spec/matrix/UI/decision-log/traceability files. Historical archives and pins were not edited and do not certify this build.

## Source identity

- Baseline contract: `01ef2d34bbc9ec58b50969e5861c5036425dbb08897e2df201e9b370c7873b35`
- Phase-1 contract: `ee3b30d3721117e30facad8da8cda0159d363f5af2c526c36aa66faa339b5d15`
- Generated ABI: `2f538c041e6227e1f110af573800c02aa2a6ef61df95bcb1c6db24feeb7f367d`
- Full checkpoint hashes: `CHECKPOINT-SHA256.txt`

## Verification

- Focused Bootstrap/ClaimLifecycle/Roles: **29 passed, 0 failed** (`logs/focused-phase1.log`).
- Full Forge: **98 passed, 0 failed, 0 skipped** (`logs/full-forge-phase1.log`).
- VM npm tests: **111 passed** (`logs/npm-test.log`).
- Typecheck: passed (`logs/typecheck.log`).
- Web production build: passed (`logs/web-build.log`); existing large-chunk warning remains non-blocking.
- Structural traceability: passed, 111 requirements / 33 cards / 119 functions / 52 errors / 60 community events; semantic conformance remains NOT_REVIEWED (`logs/spec-trace.log`).
- Production sizes: passed (`logs/production-sizes-phase1.log`). TandaPay runtime 22,572 B (2,004 B margin); TandaPayLifecycleLib runtime 24,552 B (**24 B margin**, tightest); initcode limits all pass.

The initialized removal test reconstructs the formerly valid EIP-712 dual-signature payload and verifies both removed selectors hit the reverting fallback without changing key, mapping, savings or nonce. ABI absence is checked separately from source/artifact generation.

## Capped loopback receipt

`identity-claims-receipt.json`, chain 31337, synthetic accounts only:

- Filing: submitted 3,000,000 gas; used **341,412**.
- Duplicate filing: submitted 3,000,000; reverted as expected using **101,422**.
- Day-15 rollover advances: **294,898** and **166,492** gas.
- Funding period rolled 24326 → 24327; audit true.
- Maximum creation gas: **5,367,660** (< 8M).
- Maximum non-creation gas: **2,483,174** (< 3M).

## Retired surfaces

`replaceMemberKey`, `keyRotationDigest`, `MemberKeyReplaced`, A27/F-A27/E-A27/O-14 active behavior. No rotation-only error required removal because the implementation reused general errors.

No known phase-1 blocker. Continuing to phase 2 under the same authorization.
