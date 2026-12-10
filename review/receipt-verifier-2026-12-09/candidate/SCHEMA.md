# Receipt verifier schema v1 — SYNTHETIC / NOT APPROVED

This is a small evidence schema, not a gate policy or protocol manifest. All JSON files are UTF-8. Objects are closed: unknown fields fail validation. Addresses are `0x` plus 40 hex digits; hashes are `0x` plus 64 hex digits; calldata/code is even-length `0x` hex (`0x` is valid empty data). Comparisons are case-insensitive for hex identities.

## Exact quantities

Gas, balances, block numbers, transaction indexes, ABI integer values, and wallet deltas are **decimal strings**, never JSON numbers or exponential notation. Positive quantities reject zero/negative values. Balances and ABI unsigned integers permit zero. Wallet deltas permit exact negative, zero, and positive decimal strings, including magnitudes beyond `Number.MAX_SAFE_INTEGER`; no numeric conversion is used. Block numbers and indexes must fit JavaScript's safe-integer range. RPC quantities must be canonical `0x` hex. No floating-point arithmetic is used.

## Policy: `tandapay-receipt-policy/v1`

The manager supplies this file out of band and pins its exact SHA-256 through `--policy-sha256`. The verifier compares that pin to the bytes it reads.

- `label`: prominent provenance label.
- `chain`: `{ chainId, genesisHash, gasLimitCap, blockGasLimitCap }`. `chainId` is a positive safe integer. `gasLimitCap` may not exceed the assignment's absolute 4,000,000 transaction cap.
- `build`: `{ sourceTreeHash, contractSha256, compilerVersion, linkerVersion, provenance }`. These are trusted supplied provenance, not source-to-bytecode proof.
- `blocks`: nonempty pinned boundaries, at least two, each `{ id, number, hash }`; IDs and numbers are unique.
- `operations`: required manager-defined operations, each `{ id, hash, from, to, input, blockId, transactionIndex, gasLimit, gasUsed, provenance, createdAddress? }`. `to` is an address or null for creation. `provenance` is `direct`, `factory`, or `call`. Direct/factory operations require `createdAddress`; direct also requires `to: null`. IDs and hashes are unique.
- `code`: runtime pins, each `{ id, role, address, blockId, runtimeHash }`; role is `community`, `token`, or `library`. Community and token pins are mandatory; every required linked library must be listed.
- `token`: `{ address, blockId, decimals }`; address must match the token runtime pin. This candidate checks DAI18 through the supplied expected decimals and does not infer token semantics.
- `wallets`: each `{ id, address, startBlockId, endBlockId, expectedDelta, attributePerTransaction }`. Deltas compare exact start/end token balances. Requested per-transaction attribution is INCOMPLETE/UNSUPPORTED rather than inferred from block snapshots.
- `stateAssertions`: each `{ id, to, blockId, data, type, expected }`; `type` is `uint256`, `uint8`, `bool`, `address`, or `bytes32`. Expected values use the same exact-value conventions. Calls use `eth_call` at the pinned block.
- `unknownOperations`: must be `reject`. There is no silent-discard mode.

## Report: `tandapay-receipt-report/v1`

The builder supplies claims. No claim is trusted without its corresponding RPC check.

- `label`, `complete` (boolean), `build`, `chain: { chainId, genesisHash }`.
- `blocks`: `{ id, number, hash }[]` matching the pinned inventory.
- `transactions`: `{ id, hash, from, to, input, blockHash, blockNumber, transactionIndex, status, gasLimit, gasUsed, createdAddress? }[]`. `status` must be `success`.
- `code`: `{ id, address, blockHash, runtimeHash }[]`.
- `token`: `{ address, blockHash, decimals }`.
- `wallets`: `{ id, startBalance, endBalance }[]`.
- `stateAssertions`: `{ id, value }[]`.

`complete: true` has no semantic force. Missing required operations or state reports remain INCOMPLETE. Unknown operation IDs and duplicate hashes/operations fail. For transaction inclusion, the block position, fetched transaction index, receipt index, report index, and manager index must agree. A contradictory index is FAIL; a missing or noncanonical fetched transaction index is INCOMPLETE.

## Outcome: `tandapay-receipt-verification/v1`

`status` is `PASS`, `FAIL`, or `INCOMPLETE`. PASS requires every required assertion to be VERIFIED and no failed/incomplete/unsupported assertion. Each assertion records `id`, category, status, precise reason, and optional code/details. The outcome includes original policy/report hashes, chain/block identities, actual-versus-expected values, RPC counts, and limitations. `transcript.json` contains requested methods/parameters and normalized responses or explicit transport errors.

## Read-only RPC boundary

Allowed methods only: `eth_chainId`, `eth_getBlockByNumber`, `eth_getBlockByHash`, `eth_getTransactionByHash`, `eth_getTransactionReceipt`, `eth_getCode`, `eth_getBalance`, `eth_call`, `debug_traceTransaction`. The URL must explicitly use literal `127.0.0.1`, `::1`, or `localhost` (Node's bracketed `[::1]` hostname is normalized safely); credentials, query, fragment, and redirects are rejected. Default timeout is 5 seconds, default response bound is 4 MiB, and there are no retries. Timeout is an absolute request deadline: the built-in HTTP transport aborts and destroys the request/response and removes its listeners, while injected transports remain bounded by the same deadline. Factory provenance uses `debug_traceTransaction` with `tracer: "callTracer"` and requires a successful root/ancestor path plus a CREATE/CREATE2 node whose caller is the pinned factory and whose created address matches policy. Pinned blocks are rechecked both canonically by number and by hash after evidence collection.
