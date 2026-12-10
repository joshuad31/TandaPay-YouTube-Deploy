# Receipt-verifier repaired checkpoint: independent review

December 9, 2026. **Accepted as an isolated tooling checkpoint. NON-PROTOCOL-RESULT.** This accepts the four requested repairs and their synthetic evidence. It does not install the verifier, integrate either gate runner, approve policy/tests/relocking, pass a TandaPay gate, or approve deployment.

Exported the complete VM handback: **312 files / 29,265,384 bytes**, verified by size and SHA256. The reported completion SHA256 `ac5e6d2cc05f5c8c500c30b827f8d100a395475fe380176540b9c1fd5bdbc27d` and checksum-list SHA256 `cf8a8cd3a1bf3072804cf2de8d3d684172763d8ff76ce33e1e224ea97cb79f6d` match. All **311 checksum entries** verify. The checkpoint contains byte-identical copies of all 108 files exported in the original manager review. Both old frozen inventories remain unchanged, and the new 21-case inventory matches `2f181b37b86c6c0815c66b78b73232ab90c83b2f357ab01448cf86ffd26e7898`.

## Independent results

Reran the exact harnesses in a separate VM review copy on Node v22.14.0:

| Suite | Result |
| --- | --- |
| Original frozen inventory | 38 passed / 0 failed |
| Prior review inventory | 18 passed / 0 failed |
| New manager inventory, preserved candidate | 13 passed / 8 failed |
| Same new inventory, repaired candidate | 21 passed / 0 failed |

All 18 current candidate/fixture modules pass syntax checks on Windows Node v24.9.0. The exact original manager probe source was replayed on Windows and the VM: positive control plus all four findings now behave correctly. A legitimate -10 debit passes; contradictory fetched transaction index fails; IPv6 loopback is accepted; continuous partial HTTP responses time out and their underlying socket closes. The suite separately proves missing/malformed indexes are INCOMPLETE and the CLI exits within its bounded deadline with one request and closed response/socket.

Additional synthetic built-in HTTP probes return the expected results for a complete valid JSON-RPC response, malformed JSON, oversized response, redirect and abruptly closed connection, on both runtimes. Oversized/interrupted requests close their sockets. Completed responses may leave a normal idle HTTP keep-alive connection; the first draft incorrectly required all completed connections to close. That draft output is preserved as HTTP-ROUNDTRIP-PROBES.json; the corrected contract and results are in HTTP-ROUNDTRIP-RESULTS.json and VM-HTTP-ROUNDTRIP-RESULTS.json. This was a reviewer probe correction, not a candidate or frozen-inventory change.

Independent CLI checks reject a nonloopback endpoint without contacting it, refuse an existing output while preserving both output hashes and input bytes, and reject eth_sendRawTransaction, eth_sendTransaction and eth_sign before transport (zero transport calls).

## Source review and preservation

Only three implementation files changed: src/util.mjs, src/transactions.mjs and src/rpc.mjs. The signed parser retains positive gas and nonnegative balance restrictions; fetched transaction indexes are canonical and cross-checked; the HTTP transport has its own absolute cancellation/cleanup; bracketed IPv6 normalization retains the literal-loopback allowlist. The other implementation modules are unchanged.

The saved full protocol/previous-task before/after inventories remain byte-identical. Our VM rerun additionally verified unchanged protocol HEAD `93fc108e5df1d1a973a13c661fdbdc69906ecb66`, Git status, 396 tracked/nonignored protocol files, all 312 candidate handback files, 1,267 files of the previous gate-runner task, and the earlier manager-review directory. No original candidate/checkpoint was overwritten. Independent runs used the sibling manager-repaired-review-2026-12-09 directory.

Actual-chain integration remains unverified. Factory trace support and one-word ABI limitations remain disclosed. Expected source/compiler/linker provenance and money outcomes must come from independently pinned manager inputs; a synthetic PASS does not establish them. Both gate-runner input schemas still need reviewed integration. Claude v3's relock package remains DISAGREE pending its separate corrections; this checkpoint does not supersede that verdict.

The exact candidate handback and manager review are copied additively into the existing Windows checkout at review/receipt-verifier-2026-12-09/, with transfer hashes checked and all preexisting source and Git metadata preserved. The local TRANSFER-RECEIPT.json records the completed transfer. No installation, protocol/test/lock change, relock, commit, push, Ethereum node, real-chain transaction or deployment occurred. VM originals remain in place; no new StepFun assignment was started.
