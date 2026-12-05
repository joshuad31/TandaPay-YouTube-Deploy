# Deployment

```sh
# Local anvil: deploys TestToken and TandaPay; initializes 12 anvil founders.
INITIALIZE=true forge script contracts/script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8545 --broadcast --non-interactive

# Testnet: conventional six-decimal token must already exist.
RPC_URL=https://... PRIVATE_KEY=0x... TOKEN_ADDRESS=0x... \
TIME_ZONE=America/Chicago COMMUNITY_ID=... CHARTER_HASH=0x... \
INITIALIZE=true INIT_FILE=script/community.json \
forge script contracts/script/Deploy.s.sol:Deploy --rpc-url "$RPC_URL" --broadcast
```

The founding configuration is limited to **70 members** and **17 subgroups** (`MAX_MEMBERS()` and `MAX_SUBGROUPS()`). `INIT_FILE` JSON contains `initialCR`, `secretary`, `advocate`, `successors`,
`members`, `subgroups`, and `calendar`. Member/subgroup tuples follow the A01
struct field order. Calendar boundaries must be generated from the named IANA
zone (see `CALENDAR.md`), verified off-chain, and include enough future months
for premium windows, Stage 3, and N−3 refund maturity. The deployer can append
more contiguous months later; it cannot alter existing boundaries.

## EIP-170 deployment status

The community contract is deployable. Its runtime and initcode are below EIP-170
and EIP-3860, and the Foundry profile uses the default code-size limit.

| Contract | Runtime (bytes) | Initcode (bytes) |
| --- | ---: | ---: |
| TandaPay | 20,867 | 21,950 |
| TandaPayLifecycleLib | 20,443 | 20,477 |
| TandaPayMemberLib | 21,593 | 21,627 |
| TandaPayClaimLib | 23,897 | 23,932 |
| TandaPaySettlementLib | 18,540 | 18,574 |
| TandaPayRoleLib | 12,261 | 12,295 |
| TandaPayViewLib | 7,738 | 7,772 |
| TandaPayBootstrapLib | 13,363 | 13,397 |

`contracts/script/Deploy.s.sol` deploys a small factory and all linked logic
libraries, size-checks each deployment, links the community initcode, deploys
one community address, and verifies its runtime size before bootstrap.

A01 is no longer a single atomic transaction. The deployer calls
`beginBootstrap(cfg, expectedDigest)` once to authenticate and validate the full
configuration and derive every page hash. Anyone may then relay ordered pages
with `applyBootstrapPages(digest, pages)` (four founders per page, up to four
pages per transaction), and anyone may call `activateBootstrap(digest)` once
all pages are complete. The legacy `initialize(cfg)` reverts with
`UseBoundedBootstrap`. The sequence is resumable and emits
`CommunityInitialized` only at activation. Every bootstrap transaction must be
at or below Base's 16,777,216-gas per-transaction cap; the engineering target is
about 5,000,000 gas. Run `forge build --sizes` to reproduce the size report.
