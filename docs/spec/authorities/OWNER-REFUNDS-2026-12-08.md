# Owner refund instruction — December 8, 2026

Source: `/home/sandbox/workspaces/TandaPay Stepfun Architecture/Key-Refund-Upgrade-2026-12-08/02-REFUNDS-QUEUE-PAIDINVALID.md`, preserved verbatim in `review/refund-queue-paidinvalid-fix/ASSIGNMENT.md`.

Current rules: actual token payment to recorded wallets; immediate paid-invalid uncovered-base return with savings retained; covered fracture cohorts retain source age and pay at `C(k+3)`; recovery pays all remaining queues; anyone may trigger bounded due-refund sweeps; claimant-only awards remain separate; atomic token failure reverts the current page; the rolling recovery window examines the three periods before the current epoch period and the trigger/defection/unpaid-invalid loss reset it while graceful exits and paid-invalid classification do not. No blacklist workaround, rounding change, upkeep bot or broad redesign is authorized.
