# Implementation baseline

- **Implementation commit:** `93fc108e5df1d1a973a13c661fdbdc69906ecb66`
- **Documentation revision:** `pre-spec-integration-2026-12-05`
- **Compiler:** solc 0.8.24, `via_ir = true`, optimizer runs 1, `evm_version = paris`, `bytecode_hash = none`
- **ABI SHA-256:** `78d614386c20691bdf22ee89f614a2010ccc456d0c8cb80b75397de99ede75e7`
- **Manifest:** `deployments/31337/Local-Bootstrap-70.manifest.json`

## Deployment evidence

The historical local deployment is Anvil chain 31337, community `0x482aC222ea5724ea8eF757A9ba0742EA708724d5`. A fresh read-only RPC check on December 5, 2026 confirmed block 372 hash `0xb1565532fae9d8d635c53daaf78c6b97b82808cbb6cf21d70f79e5c6da01cd4f`; genesis hash is `0x80e9c60ca3f99afa3f505f7c60288be06ad5cb300456814abdcfd4ad0c95a97e`.

This is **local** evidence, not a public-testnet deployment. The baseline predates the FIND-02/03/04 claim-fix working tree. New contract/UI source requires a new source identity, ABI, tests and deployment record; none of the evidence above automatically transfers.

## Baseline checks actually run

- `forge test --gas-report`: 52 passed, 0 failed.
- `npm test`: 69 passed, 0 failed.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- Communities: 64 unit tests passed; charter doctor passed with 101 runtime files.

Logs from the execution are retained under `review/` as the work proceeds.
