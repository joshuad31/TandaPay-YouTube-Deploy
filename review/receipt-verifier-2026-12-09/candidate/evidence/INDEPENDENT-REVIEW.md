# Independent review record — receipt verifier candidate

**SYNTHETIC / NOT APPROVED / NON-PROTOCOL-RESULT**

Two independent read-only review passes were commissioned within this assignment. Reviewers inspected source, fixtures, schema, and generated evidence and ran only the local mocked-RPC harness. No reviewer edited source, tests, locks, policy, protocol files, or the previous task.

## First review findings and repairs

1. **Canonical reorg false PASS:** rechecking only by hash can accept a noncanonical old block. Repaired by rechecking every pinned block by number and hash after evidence collection.
2. **API object/byte binding:** separately supplied objects could differ from pinned byte buffers. Repaired by parsing the buffers inside `verify()`, canonically comparing supplied objects, and verifying the parsed byte-bound objects.
3. **Factory provenance too permissive:** nested CREATE evidence lacked root/caller/ancestor checks. Repaired with callTracer root sender/target, pinned factory caller, created-address, and successful ancestor-path validation.
4. **Inactivity-only timeout:** a trickling peer could outlive socket inactivity. Repaired with an absolute per-request deadline.
5. **Inventory and evidence gaps:** added duplicate/unexpected code/wallet/state/block rejection, structured actual/claimed gas details, explicit RPC error transcript records, case-insensitive hash identity handling, stricter fixture category checks, and filesystem input snapshots.

The original 38-case expectation inventory remained unchanged. A separate 18-case review inventory was frozen at `4c9a0b9e236766d8f932fa163be7e8f4e3d2100ccc4c5d46ea7eadd0e7081600` to cover the repairs.

## Second review finding and repair

The second pass confirmed closure of the canonical reorg, API binding, timeout, and inventory blockers, but reproduced one remaining factory edge: a nested ancestor with `failed: true` containing a matching CREATE could still pass.

Repair: ancestor-path validity now requires no `error` and `failed !== true` at every traversed node. The existing `factory-reverted-ancestor` regression was strengthened to place `failed: true` on an ancestor CALL containing the CREATE node.

## Final local validation

- Original suite: 38/38 passed.
- Review regression suite: 18/18 passed.
- Syntax checks: all candidate and fixture modules passed.
- CLI non-loopback rejection: verified before transport.
- CLI existing-output refusal: verified with original evidence hash unchanged.
- Protected protocol and previous-task inventories: byte-identical before/after.

These results establish mocked candidate behavior only. Actual-chain integration and independent RPC rerun remain separate review work.
