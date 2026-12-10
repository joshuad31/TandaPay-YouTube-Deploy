# Independent loopback receipt verifier — candidate handoff

**SYNTHETIC / NOT APPROVED / NON-PROTOCOL-RESULT.** This package does not release deployment, change policy, relock tests, install tools, or prove protocol semantics.

## Entry point

```sh
node work/verify-receipt.mjs \
  --policy work/examples/SYNTHETIC-POLICY.json \
  --policy-sha256 <64-lowercase-hex> \
  --report work/examples/SYNTHETIC-REPORT.json \
  --rpc-url http://127.0.0.1:8545 \
  --out work/evidence/<new-directory>/result.json
```

The output path must be a new file below this package's `work/evidence/`. Existing outputs are never overwritten. A sibling `transcript.json` is written. The command exits 0 only for PASS; FAIL/INCOMPLETE exit 1. A non-loopback URL is rejected before transport. No node is started by this tool.

## Exact fixture rerun

From `/home/sandbox/workspaces/TandaPay Stepfun Architecture/Receipt-Verifier-2026-12-09`:

```sh
for f in work/verify-receipt.mjs work/src/*.mjs work/fixtures/*.mjs; do node --check "$f"; done
node work/fixtures/run-fixtures.mjs
REVIEW=1 node work/fixtures/run-fixtures.mjs
node work/fixtures/run-manager-review-fixtures.mjs
```

To reproduce the preserved pre-repair candidate's expected failures without modifying it:

```sh
CANDIDATE_ROOT="$PWD/work/checkpoints/pre-manager-review-2026-12-09" RUN_LABEL=before \
  node work/fixtures/run-manager-review-fixtures.mjs
```

The original 38-case inventory remains frozen and unchanged. The separate 18-case review regression inventory preserves the original hash and records why it was added. The 21-case manager-review inventory covers the four corrective findings and preserves both prior hashes. The harnesses use only in-process mocked RPC transports plus the explicitly permitted temporary synthetic HTTP responder. They rewrite only their own machine-outcome and per-case files under `work/evidence/`. Frozen hashes: original `f40bbafaef55c0b282ed3e91552143d82787226e4c4814b81cb889dc9cca69e5`; prior review `4c9a0b9e236766d8f932fa163be7e8f4e3d2100ccc4c5d46ea7eadd0e7081600`; manager review `2f181b37b86c6c0815c66b78b73232ab90c83b2f357ab01448cf86ffd26e7898`.

## Adapter boundary for later gate-runner integration

A future authorized adapter should:

1. Receive manager-approved policy bytes and an independently pinned policy SHA-256; do not derive either from the builder report.
2. Receive builder report bytes, an explicitly configured literal-loopback RPC URL, and a fresh evidence output path.
3. Call `verify({ policy, policyBytes, policySha256, report, reportBytes, rpcUrl, transport?, timeoutMs?, maxResponseBytes? })` from `work/src/verifier.mjs`.
4. Treat only `status === "PASS"` as verified evidence. Preserve the complete outcome and transcript hashes. FAIL and INCOMPLETE both block a gate; their reason categories remain distinct. The API parses the supplied byte buffers and rejects any supplied object that is not canonically identical, then verifies the parsed byte-bound objects.
5. Keep this verifier outside protocol tests/locks/policy. Do not translate a PASS into owner approval or source-to-bytecode certification.

The production CLI uses the built-in HTTP transport. Tests may inject a transport implementing the same request/response contract; the method allowlist is enforced before that transport is called.

## Protected boundaries

The protocol checkout and completed gate-runner package are read-only. Before/after recursive inventories and Git identities are under `work/evidence/`. This candidate does not modify the contract, tests, locks, helpers, compiler settings, gate runner, or policy. It does not install, relock, commit, push, sign, send transactions, deploy, mint, approve, transfer, or access public RPC.

## Key limitations

- Actual-chain integration and independent rerun remain later review work.
- Manager policy/build provenance is trusted input; runtime code hashes are checked independently, but source compilation/linking is not reproduced.
- Factory provenance requires a node supporting `debug_traceTransaction` callTracer CREATE/CREATE2 output; unavailable traces are INCOMPLETE. The trace root must match the transaction sender/factory target, the creating caller must be the pinned factory, and the ancestor path must not be reverted.
- Same-block per-transaction wallet attribution is not inferred and is INCOMPLETE when requested.
- ABI decoding is intentionally limited to one-word `uint256`, `uint8`, `bool`, `address`, and `bytes32` values.
- The verifier checks pinned evidence only. It is not proof of all protocol semantics, money outcomes, gate policy, or owner approval.
