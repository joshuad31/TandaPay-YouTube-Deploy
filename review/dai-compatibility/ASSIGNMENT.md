# StepFun assignment — DAI compatibility with correct 18-decimal amounts

Final assignment prepared December 8, 2026, after Joshua requested delivery of the Claude-reviewed proposal with the overflow and measured-gas additions. Delivery does not start StepFun; the owner invokes this task with the supplied starting prompt. Joshua has selected DAI. This task implements that choice; it does not reopen token selection, refund delivery or the accepted atomic-transfer behavior. This file is the current instruction for this DAI task; older upgrade prompts do not expand it.

## One task

Make the next TandaPay build work end to end with DAI's 18 decimals. A label change is insufficient: the current contract rejects tokens with anything other than six decimals, and its app and tooling parse/format amounts using a 1,000,000 scale.

For this new build, use one explicit DAI/18-decimal payment profile. Do not introduce a general arbitrary-token framework, silently substitute USDS/sDAI/another token, or support a six-decimal token renamed DAI. Old six-decimal source/build/receipt records remain historical evidence, not a migration input.

DAI source reference: https://github.com/sky-ecosystem/dss/blob/master/src/dai.sol declares decimals = 18. That reference establishes the unit convention, not a verified DAI contract address on every chain. Keep Base as the selected network family; changing the payment asset does not select Ethereum mainnet or authorize a bridge transaction.

## Baseline and preservation

Canonical VM checkout: /home/sandbox/workspaces/TandaPay YouTube Deploy. Read applicable AGENTS.md. Record HEAD, origin, full uncommitted status, contract/ABI/configuration hashes and the commands used for a baseline check. Preserve all current work.

Last independently checked key/refund build: contracts/TandaPay.sol SHA-256 19615b5e0ca0b07385ec96f84cd11b73334d99813d40a2aa2e65b0d139c0b9ef; 104 Forge tests, 111 npm tests, typecheck, web build, production sizes and structural traceability passed. Windows subsequently committed that build as 79c443bd60686999f05cdf50dfb4e29dcceeb04d. VM and Windows Git histories are independent.

These are observed identities, not reset targets. If source has advanced, inspect the difference, preserve newer work and record the refreshed baseline. Do not halt solely because the printed hash differs. Do not copy Windows .git into the VM or synchronize Windows in this task.

## Required implementation

1. **Contract token profile.** Replace the six-decimal requirement with the new 18-decimal profile and retain deployed-code/token-interface checks. Keep the configured token address immutable for a deployed community. Do not add a live token-switch, balance migration, wrapper conversion or owner withdrawal facility. No existing community balance is multiplied or reinterpreted.

2. **One consistent amount convention.** All money in the contract and serialized transaction/configuration data remains an integer number of raw token units. For the new profile, ONE_DAI = 10^18 raw units. Use explicit conversion at the human-input/display boundary, exactly once. Audit any monetary conversion to JavaScript Number; use bigint or exact decimal strings for balances, allowances, quotes and calldata. Audit every multiplication of a token amount, including multiplication by member counts, basis points or months, for uint256 overflow in the contract and precision loss in JavaScript. Record the operand bounds and meaningful boundary tests; do not silently change economic limits or allocation formulas to hide an overflow. IDs, dates, gas and counters are not token amounts and must not be rescaled.

3. **App.** Update amount parsing, input validation, formatting, wallet token registration, runtime configuration checks, connection checks, mocks, previews and approval calculations. Audit web/src/lib/format.ts, web/src/lib/plans.ts, config/types, adapters/viem.ts, data/mock.ts, Layout.tsx and every caller using the old six-decimal helpers. A display may use fewer decimal places for readability only if the exact signed amount is available; never round or truncate the amount actually submitted. Reject excess precision rather than silently changing a payment. Native ETH/POL gas amounts keep their own existing convention.

4. **Deployment and operational tooling.** Update deploy.ts, verify-deployment.ts, testnet-roster.ts, bootstrap/resume/config validation, sweep tooling, generated runtime configuration and receipt harnesses wherever the token profile or human amounts are assumed to use six decimals. Keep token chain/address, decimals and expected symbol checks consistent. Symbol/decimals alone do not establish the genuine token identity; do not accept an arbitrary token merely because its symbol is DAI.

5. **Local test token.** Provide a clearly labelled 18-decimal DAI test profile for disposable local testing (for example tDAI). It must not be presented as genuine DAI or require buying, bridging or minting real assets. Preserve relevant adversarial TestToken modes and rollback coverage. Adjust the smallest necessary fixtures so the new contract, app, tool and mock profiles agree. A dedicated local test-token implementation is acceptable; keep old source and evidence identifiable instead of silently rewriting historical receipts.

6. **Configuration examples and current documentation.** Show the new profile and exact unit convention in current Deploy examples, editable docs and decision log, with the actual owner instruction: “Just use DAI so we don't have to constantly keep going over and over and over this.” Explain that a new payment profile/build is being prepared; no old deployment is migrated. Preserve adopted charter/pledge bytes, pinned historical Communities runtime and historical source identities. Do not edit the Communities repository in this task; record any separate six-decimal integration dependency honestly, without claiming that it is already DAI-compatible or making it a gate for completing local Deploy verification.

7. **Address provenance before eventual deployment.** Never copy the Ethereum DAI address into a Base configuration by assumption or invent a production/testnet address. An eventual public deployment must verify the precise network and token address using authoritative network/token sources and actual contract reads. This local task does not require public deployment. If no verified DAI test token is available on a public testnet, complete local verification with the labelled mock and report public-testnet configuration as unresolved; do not silently change networks or assets.

## Preserve the financial rules

DAI changes the asset and raw-unit scale, not the economic rules. Retain:

- Fixed premium quotes, exact-or-revert payments and existing legitimate credit accounting; do not add a new refund-credit fallback in place of required wallet payments.
- Actual wallet refunds, permissionless sweeps, immediate paid-invalid coverage-base return, savings retention until exit and legitimate prior/final debits.
- Three-slot covered fracture refunds, C(k+3) maturity, recovery/exit release, the owner's recovery/reset rules and claimant-only awards.
- Same-transaction return of all a defector's own refundable funds and all seven defector-refund regression assertions.
- Immutable member-ID claim reservations, no key rotation and existing Advocate authority, membership/claimant limits, calendar/deadline rules and signing authority.
- The existing savings allocation/rounding implementation pending its separate owner decision. Do not change a rounding formula under the guise of changing token precision.

One smallest-unit residue in the new profile means 10^-18 DAI. Preserve deterministic residual ownership and allocation priorities; do not multiply old one-unit rounding expectations by 10^12 indiscriminately. Classify each fixture as an abstract raw-unit boundary test or a human-denominated monetary example before changing it.

## Required verification

Show the old build rejecting an 18-decimal test token or otherwise reproduce the specific incompatible paths before changing them. Then demonstrate:

1. **Exact conversion.** 1 DAI maps to 1000000000000000000 raw units; 0.1 to 100000000000000000; the smallest unit to 1. Test whole/fractional input, leading/trailing zeros, the 18-decimal boundary, excessive precision, negative/invalid input and amounts above Number.MAX_SAFE_INTEGER. Parsing, display and calldata must round-trip without floating-point loss. Monetary display preferences cannot alter calldata.
2. **Contract and configuration consistency.** A matching 18-decimal test profile deploys and connects correctly; a six-decimal token is rejected by the new profile; chain/address/profile mismatches fail clearly. Retain ordinary transfer, allowance and reentrancy checks. Do not add blacklist-specific mechanisms or claim that switching asset proves every future token call infallible.
3. **Full monetary workflow.** With realistically scaled 18-decimal values, run bootstrap, premium quote/approval/exact pull, savings top-up, a paid-invalid wallet refund, an ordinary sweep, defection with refund credit and claimant collection. Assert real token deltas and separate liability compartments. Include a public-protocol equivalent of the corrected 270-unit defector workflow using 270 * 10^18 raw units, or explain the exact scaled fixture if the previous fixture's legitimate rounding changes its human-denominated outcome. Do not silently weaken the original raw-unit regressions to obtain that amount.
4. **Rounding boundaries.** Retain abstract small-integer tests that verify exact formulas and add DAI-scaled tests with non-divisible amounts, one-raw-unit residues and unequal savings. Do not assume multiplying an old fixture preserves its integer rounding behavior. Expected results must come from the unchanged governing formulas, not copied output from the implementation under test.
5. **App/tool integration.** Exercise the actual adapters and approval/payment plans, not just parsing helpers. Verify displayed DAI, raw approval amount, maxAmount and actual transfer agree. Local mint/funding amounts must be scaled intentionally so a fixture does not accidentally provide only microscopic DAI balances. Regenerate ABI/source identities only where affected and keep their provenance honest.
6. **Final checks.** Run focused and full Forge in plain and --isolate modes, npm tests, typecheck, web build, production size checks and affected structural traceability checks on the final source. Record commands/versions/source hashes and distinguish old failures from new regressions. Do not label a plain-mode failure established merely because an earlier report claimed it; reproduce its exact source/configuration.
7. **Capped local receipts.** Use a fresh loopback node with synthetic accounts and the 18-decimal mock. Obtain receipts for creation/bootstrap and the representative monetary paths above, including a 70-record sweep using the existing implementation. Report submitted limits, actual gas, raw amounts and human DAI equivalents. Report whether DAI-scaled amounts change measured gas figures, comparing equivalent human-denominated cases where a valid previous measurement exists. Account for encoded calldata byte contents rather than assuming a fixed surcharge solely from a larger integer value; clearly label estimates or non-comparable baselines. Preserve the measurements for the later sweep assignment. Mandatory ceilings remain 8M creation and 4M post-creation. Smaller budgets are targets. Do not undertake another gas optimization/refund-index redesign in this task; record any remaining failure and finish unaffected checks.

Actual runtime/initcode limits remain mandatory. The baseline has only 45 bytes of LifecycleLib runtime margin. Small necessary code movement is allowed if the DAI change requires it; no arbitrary 1,000-byte headroom requirement or broad library redesign. Do not change compiler/optimizer/via-IR settings merely to make a size result pass.

## Out of scope and completion

The historical sweep-index correction, advance gas-reserve repair and chronological fracture test form a separate assignment. DAI compatibility does not fix or approve those issues. Do not expand this task to implement them. Also exclude general token support, token-risk research, new permit/signing flows, upkeep bots, unrelated app fixes and protocol economics changes.

There is no elapsed-time cutoff. Preserve this reviewed assignment verbatim under review/dai-compatibility/ASSIGNMENT.md and keep durable logs. On a context change, preserve the exact instruction plus current source identity, work, commands/results and remaining checks, then continue without a timer or another permission gate. Do not start another assignment automatically.

On completion, provide source/ABI/configuration hashes, changed files, a table of human and raw DAI examples, test/build/trace/size results, capped receipts, any existing integration dependencies and remaining failures. Return for independent review. Never report token compatibility complete merely because the symbol changed.

No commits, pushes, public/testnet/mainnet deployments, real funds, public mint/bridge/swap transactions, Windows synchronization, Communities runtime migration or adopted-artifact edits. Disposable loopback EVM testing with synthetic accounts is allowed. Preserve existing chains and records.
