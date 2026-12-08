# Owner amendments — gas-bounded redesign, December 7, 2026

Source: the current execution instruction `Gas-Redesign-2026-12-07/STEPFUN-INSTRUCTION-GAS-BOUNDED-REDESIGN.md`, section 1. This file records the supplied provenance; it does not claim that every implementation detail was separately spoken by the owner.

Joshua answered **“Yes, I approved all of those”** to: (a) at most three unique claimants per funding period, including co-claimants; (b) upward savings-debit rounding with excess kept in escrow; and (c) exact-or-revert premium payments with automatic use of available refunds.

Joshua selected **“Only the claimant may trigger their own payment”** for pull-based claim awards. Another wallet cannot collect or trigger that award, and noncollection does not expire financial entitlement.

On the rounding boundary Joshua clarified: **“the primary escrows MUST NEVER fall below target because of a rounding error”** and **“There is no penalty for a savings acct to fall below target, that shortfall to savings is simply added to next month's premiums.”** Primary-escrow safety therefore overrides the upward-rounding shortcut at the boundary; exact deterministic allocation is used where upward rounding would starve the other primary escrow that exact allocation would fully fund.

Retained rules include the 70/17 lifetime limits, app/charter 36-day norm without a new on-chain rejection or one-roll-only expiry, private pre-whitelist amendments with immutable final reviewed bundle, silence finalization, Stage 3 defection window and same-transaction defector payout, nondefector final-debit protection, frozen fracture denominator, exactly two savings checks, claim-primary priority, 24h/72h cures, subgroup validity, structural effective periods, succession and no manual collapse.

## Follow-up acceptance amendment — December 7, 2026

Joshua revised the acceptance ceiling to **8,000,000 gas for each contract/library creation transaction**. The **3,000,000-gas ceiling remains for every post-creation operation**, including initialization, bootstrap configuration, ordinary actions and maintenance. All stricter per-operation requirements and code-size limits remain unchanged. Creation must be validated with capped loopback receipts, and total deployment gas across all components must be reported. Outstanding runtime workload, deadline/anti-griefing and semantic checks remain required. Caller-side `gasleft()` measurements are diagnostic only and must not be classified as receipt-level passes. Disposable local EVM testing is permitted.
