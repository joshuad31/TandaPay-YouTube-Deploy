# DAI compatibility completion report

Status: implementation, required local verification, capped loopback receipts and gas comparison are complete for independent review.

## Scope and preserved rules

The new build uses one explicit DAI/18-decimal payment profile. `ONE_DAI = 10^18` raw units. The upstream DAI source declares `uint8 public constant decimals = 18` (https://github.com/sky-ecosystem/dss/blob/master/src/dai.sol); this establishes the unit convention only, not a Base token address. The change does not migrate or reinterpret any existing six-decimal deployment, and it does not alter refund delivery, the three-slot queue, C(k+3), paid-invalid savings retention, defector refunds, claimant-only awards, member-ID claim reservations, key-rotation removal, membership limits, recovery/reset rules or savings rounding.

The historical six-decimal `TestToken` remains identifiable. The active local fixture is `DaiTestToken` (`tDAI`, 18 decimals) with the same adversarial transfer modes.

## Implementation

- Contract constructor now requires `decimals()==18`; configured token address remains immutable.
- App parsing/formatting uses exact bigint/decimal-string conversion at the human boundary, rejects excess precision and values above `uint256.max`, and never sends monetary values through JavaScript `Number`.
- Wallet registration, runtime profile checks, mocks, previews, approvals and calldata use the 18-decimal profile.
- Deployment schema/examples, verifier, roster funding, bootstrap resume, sweep tooling and receipt harnesses use DAI raw units and 8M/4M caps.
- Current Deploy/spec/UI/decision-log documentation records D-18 and the exact owner instruction. Historical archives, adopted charter/pledge artifacts and Communities runtime were not edited.
- No production/testnet DAI address is asserted. Public-testnet configuration remains unresolved pending authoritative address provenance and actual contract reads.

## Arithmetic and precision audit

See `ARITHMETIC-AUDIT.md`. It records every token-amount multiplication, operand bounds, Solidity checked-overflow behavior, JavaScript `Number` audit and boundary tests.

## Verification completed

| Check | Result | Evidence |
|---|---|---|
| Old build rejects 18-decimal token | Reproduced `BadToken` | `logs/baseline-18decimal-rejection.log` |
| Focused DAI/refund/defector Forge | 22 passed, 0 failed | `logs/focused-dai.log` |
| Full Forge plain | 113 passed, 0 failed, 0 skipped | `logs/full-forge-plain.log` |
| Full Forge `--isolate` | 113 passed, 0 failed, 0 skipped | `logs/full-forge-isolate.log` |
| npm tests | 119 passed | `logs/npm-test-final.log` |
| Typecheck | Passed | `logs/typecheck-final.log` |
| Web production build | Passed; existing chunk warning | `logs/web-build-final.log` |
| Production sizes | Passed | `logs/production-sizes-force.log`, `production-artifact-sizes.txt` |
| Structural traceability | Passed; semantic `NOT_REVIEWED` | `logs/spec-trace-write.log`, `logs/spec-trace-check.log` |

Production size highlights: TandaPay runtime 23,604 B (972 B margin); LifecycleLib runtime 24,531 B (45 B margin, tightest); all initcode limits pass.

## DAI-scaled coverage

- 1 DAI, 0.1 DAI and one raw unit convert exactly; leading/trailing zeros, 18-decimal boundary, excess precision, negative/invalid input, values above `Number.MAX_SAFE_INTEGER` and `uint256.max` round-trip or reject correctly.
- Bootstrap, quote, separate approval, exact pull and savings top-up use realistic raw amounts.
- Paid-invalid uncovered base reaches the recorded wallet while savings remain.
- Ordinary permissionless sweep pays recorded wallets and preserves liabilities.
- The corrected public defector workflow returns exactly 270 DAI with refund credit.
- Claimant-only collection is verified in a separate fully funded scaled workflow.
- Non-divisible DAI amounts, one-raw-unit ceiling-premium excess and unequal-savings cure use the unchanged formulas.
- The premium multiplication boundary tests the largest safe value and first Solidity overflow panic.

## Unresolved pre-existing issue

`UNRESOLVED-PREEXISTING.md` records a combined defection → savings cure → claimant collection edge where live entitlement can exceed `totalClaimLiabilities`. It is not DAI-specific and was not fixed because this assignment prohibits broadening into unrelated protocol repairs. The trace is preserved in `logs/defection-debug.log`.

## Source identities

Current hashes are recorded in `source-hashes.txt`. Key identities:

- Contract SHA-256: `a302b34e6a18281a06c1ddb09a48e2f6f559049c4913c7b0b250b5dc98da2324`
- Web ABI SHA-256: `15585144cee9c78f719c95bb6df431876868bdb281b23e365da5882f15ee1383` (ABI unchanged by the profile check)
- Assignment SHA-256: `8fc4bb257bea3066c626285e8438ca3ca7e5010e63916ca2ff2535d0bc8d5bea`

## Receipts and gas comparison

Fresh loopback chain 31337 with synthetic accounts and the labelled 18-decimal tDAI fixture is complete. Submitted caps were 8,000,000 creation and 4,000,000 post-creation.

| Receipt set | Result |
|---|---|
| `gas-create-receipts.json` | 10/10 successful; max creation gas 5,475,491; total 36,413,076 |
| `dai-receipts-70.json` | 2,295/2,295 expected statuses; no cap violations; refund sweep, paid-invalid and fracture/recovery passed |
| `dai-receipts-12-defection.json` | 206/206 expected statuses; no cap violations; exact 270 DAI defector payout and ledger audit passed |

Measured wallet results:

- 70-member refund sweep: `1200000000000000000060` raw units = `1200.00000000000000006` DAI; three sweep pages used 2,823,718 / 2,772,425 / 2,542,794 gas.
- 70-member paid-invalid: `17142857142857142858` raw units = `17.142857142857142858` DAI returned; savings unchanged.
- 70-member fracture/recovery: `22201405152224824355` raw units = `22.201405152224824355` DAI paid; claimant-only award unchanged; maximum post-creation gas 3,057,921.
- 12-member defection: `270000000000000000000` raw units = 270 DAI pushed once; 50 DAI refund credit cleared; transaction gas 753,859.

`GAS-COMPARISON.md` records the valid six-decimal comparison. Equivalent 70-member creation gas is unchanged. No-amount sweep-page gas is identical; matched approvals use +60 gas and matched payments use +48 gas, consistent with the recorded calldata byte-content change. Scenario totals with different `advance` batch sizes are not treated as directly comparable.

The initial `ADVANCE_STEPS=4` fracture run failed at `close-5:advance-11` with an exact pre-state estimate of 8,301,327 gas. This is the separately assigned advance gas-reserve issue and was not repaired. Final receipts use `ADVANCE_STEPS=1` and complete all required bounded paths under 4M.
