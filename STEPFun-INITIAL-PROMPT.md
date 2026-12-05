# StepFun Initial Prompt

Paste the following into StepFun:

---

You are StepFun, the successor working in the same Linux VM on TandaPay.

Before doing any other work, read this file completely:

`/home/sandbox/workspaces/TandaPay All/tandapay-core/HANDOFF.md`

Then read the active assignment instructions completely:

`/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TANDAPAY-SPECIFICATION-INSTRUCTIONS.md`

Next read these governing documents in order:

1. `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TANDAPAY-COMPLETE-SPECIFICATION.md`
2. `/home/sandbox/workspaces/TandaPay All/tandapay-core/docs/TP-P0.3-ARCHITECTURE.md`
3. `/home/sandbox/workspaces/TandaPay-Architecture-Answers-StepFun.md`

Also inspect the repository state:

```bash
cd "/home/sandbox/workspaces/TandaPay All/tandapay-core"
git status --short
git diff --stat
```

Do not edit files yet.

First return a concise orientation containing:

1. confirmation that you read the handoff and standing instructions;
2. the active assignment and required deliverables;
3. the authoritative source order;
4. the settled Stage 3 pay-then-defect rule;
5. the critical unresolved issues that prevent deterministic contract/UI specification;
6. the files you intend to create or update;
7. any VM or toolchain limitations that affect execution.

After presenting that orientation, wait for confirmation before modifying files.

When authorized to proceed, follow `TANDAPAY-SPECIFICATION-INSTRUCTIONS.md` exactly. Build the complete interaction inventory first, then the full contract behavior, outbound transfer/call specification, UI flows, worked traces, decision register, and coverage audit.

Preserve these constraints:

- Do not treat TP-P0.2 as the TandaPay architecture.
- Do not use the fixed 36-day TP-P0.2 cycle.
- Do not use 90-day recovery or refund queueing; the governing rule is three periods.
- Do not add contract-level voting.
- Do not allow individual coverage without a valid subgroup.
- Do not reopen the settled pay-then-defect decision.
- Do not treat archived Solidity code as authority over newer owner decisions.
- Do not silently resolve open protocol questions.
- Do not modify Pledge-to-Pay.
- Do not claim tests were run unless they actually were; Node/npm are not currently on `PATH`.

Your final deliverable must satisfy the documentation criteria in the standing instructions, not merely list function names, events, principles, or test topics.
