# Drive-Wide Architecture Research Query

Use the following prompt with both ChatGPT and Gemini. Each model should search the entire Google Drive independently and return citations rather than speculative answers.

---

## Role

You are auditing the authoritative TandaPay governance and accounting architecture. Search my entire Google Drive thoroughly, including Google Docs, Sheets, Slides, PDFs, images/whiteboards, exported Lucid diagrams, code repositories, smart-contract specifications, comments, and older drafts. Use OCR where necessary.

Do not rely on memory or inference. Every substantive answer must include an exact quotation and a precise source location: file name, section heading, page, cell, slide, comment, or link. If the evidence is only in an image, identify the image and transcribe the relevant text. If no evidence exists, say "No evidence found."

## Known baseline to verify

The current working baseline is:

- Periods are calendar-based: Stage 1 is the last three days of the previous month; Stage 2 is the current calendar month; Stage 3 is the first three days of the following month.
- There are two community escrows: `Current` and `Next`.
- Each member has one individual savings account. There is no community savings pool and no subgroup savings pool.
- A valid subgroup has 4–7 members. Below four, the subgroup becomes invalid.
- Members who paid into an invalid subgroup become paid-invalid and are refunded immediately.
- Members who do not pay the required next-period amount become unpaid-invalid and quit.
- The required payment is one amount: base premium share plus individual savings replenishment.
- Coordinated defection can create two shortfalls within six days: one in the Next Period Escrow and one in the Current Period Claim Escrow.
- Shortfall allocation is: remaining subgroup members' individual savings first, then other community members' individual savings, then secretary external injection.
- The secretary may not impose a new in-protocol premium charge to cover a residual shortfall.
- The coverage requirement is a hard requirement. If it remains unmet after the three-day window, the community collapses.
- Collapse is terminal; the contract rejects transactions and becomes unresponsive.
- Paid-invalid and defector refunds are immediate. Covered members' no-claim refunds are queued for 90 days.
- The queue resets on defection or unpaid-invalid quit, but not on graceful exit.
- Claim validity is not decided by majority vote. Members finalize payment or defect/exit.
- The coverage requirement cannot change while the community is fractured.

## Questions to answer with evidence

1. **Period timing**
   - Is the period transition based on calendar months or a fixed day counter?
   - What exact timestamp/event moves `Next` to `Current` and settles the old `Current` escrow?

2. **Savings account**
   - Is a full savings account exactly 1.2× the original premium?
   - Is the first payment intended to fund 1.1×, followed by a later top-up to 1.2×?
   - What exactly does "original premium" mean after premiums rise?

3. **Shortfall allocation**
   - Is the order subgroup savings → other community savings → secretary injection correct?
   - How are uneven integer divisions handled? Who receives rounding residuals?
   - Can a savings account be debited below zero, or is the secretary responsible for the residual immediately?

4. **Secretary injection**
   - Must the secretary inject the entire residual personally?
   - May the secretary collect funds outside the protocol and inject them?
   - Which escrow receives the injection, and by what deadline?

5. **Refund queue**
   - Is the delay exactly 90 days or three calendar periods?
   - Which events reset the clock?
   - After recovery, are all queued refunds released together or on a rolling schedule?
   - Are defector and paid-invalid refunds always immediate?

6. **Fracture recovery**
   - Is recovery 90 consecutive days without member loss or three consecutive periods?
   - Is any signed transaction required to exit fracture?
   - Who may sign it?

7. **Collapse**
   - Is the only terminal condition an unmet coverage requirement after all savings and secretary injection?
   - Is 50% membership loss a hard rule or only an illustrative threshold?
   - Is restart impossible, or is there any documented recovery mechanism?

8. **Member authorization**
   - Does a member explicitly sign "finalize," or does payment happen automatically unless the member signs a defect transaction?
   - Are warnings or subgroup-leader notifications required?

9. **Coverage requirement changes**
   - Who can change the coverage requirement, and when?
   - Is a vote required, or is there a nonvoting signed/administrative mechanism?

10. **Graceful exit**
    - Does the member mark themselves as gracefully exiting, or must the secretary also acknowledge it?
    - What happens if the exit would drop the subgroup below four?

11. **Terminology**
    - Are "unpaid-invalid," "paid-invalid," "quit," "leave," and "defector" defined consistently across current documents?
    - Which terms are current and which are obsolete?

12. **Contradictions**
    - List every material contradiction found among current documents.
    - Identify which document is newest or most authoritative when rules differ.

## Required output format

For each question:

1. **Answer**
2. **Exact evidence quotations**
3. **Source file and location**
4. **Document date/version, if available**
5. **Confidence: confirmed / probable / unresolved**
6. **Conflicting evidence, if any**

Finish with:

- a consolidated contradiction matrix;
- a list of rules that are fully settled;
- a list of rules that remain unresolved;
- the minimum set of additional questions Joshua must answer.

Do not propose new protocol rules. Report only what the documents support.
