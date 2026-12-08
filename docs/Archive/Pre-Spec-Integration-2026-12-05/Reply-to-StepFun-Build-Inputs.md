# Owner answers: what you need to build TandaPay

## 0. What a claim means (read first)

**TandaPay does not indemnify claims.** A paid claim is not compensation, so the payout is not meant to make the claimant whole.

A paid claim is the means by which a community "red pills" its own members. To approve and pay a claim, each member must look at the evidence and put money behind the conclusion that the grievance is real. Members who have done that are galvanized, and galvanized members then support the claimant beyond the payout. They amplify the claimant, help with appeals, organize, and apply public pressure.

As TandaPay matures, an approved claim will also mean something to people outside the community, as a credible, financially backed attestation. We are not at that stage yet. For now, the audience for a paid claim is the community itself.

Design every claim-facing screen, every document and the charter around this. Never use the words insurance, coverage of losses, or compensation in user-facing text. Coverage in the protocol sense means that a subgroup is valid and the member is eligible to file a claim and take part in it.

## 1. Provisional rules

Approve E-1 through E-4 and RD-1 through RD-4 as written.

E-3 follows E-1: a structural termination at Stage 3 close does not shorten the claim's 72-hour window, and settlement waits for that window to resolve.

**UI additions**
- Show the reorg deadline wherever a regroup or graceful exit is possible.
- Recommend six or more successors when a community is above 35 members. This is a recommendation, not a contract rule.
- On the dashboard, show the secretary's share of all injected funding, all-time and per period. A secretary who is carrying the community should be visible without anyone having to read the chain (RD-1).

Also apply the three corrections from Claude's review:
- unify the event names;
- run the subgroup tiers before pooling the community-wide remainder;
- in T06, release on March 4;
- in T08, set paid-invalid status at Stage 3 close.

## 2. Scope

**There is no operated pilot.** The deliverable is a public open-source repository that any YouTube community can deploy and run itself, typically with an AI agent doing the deployment (GP-22).

- **Participants:** self-selecting YouTube creators and their communities. We do not recruit or operate any community.
- **Deployer agent:** each community runs its own. The repository must be written so that an AI agent can follow it end to end.

**The repository must contain**
- the contracts, tests and deployment scripts, defaulting to a local EVM and a public testnet;
- the simulator (see §8);
- the web app (see §7), as a static build any community can host;
- a README for humans, and a separate `DEPLOYING-WITH-AN-AI-AGENT.md` with exact steps, preconditions and verification checks:
  - at least three valid subgroups;
  - a CR is set;
  - at least two successors;
  - the time zone is set;
  - the charter hash is committed;
- the YouTube charter template, the pledge text and the claim procedure (see §4);
- a link to the NotebookLM corpus. The owner will supply the URL.

## 3. Environment

- Build against a local EVM first, then a public testnet. You may choose the testnet defaults.
- Design for one EVM L2 and a six-decimal stablecoin. The README documents how a community chooses its own chain and token. We do not pick one for them.
- **Wallets:** browser wallets only, through extension wallets using the standard injected provider. WalletConnect is optional. No embedded or custodial wallet.
- The README explains key backup and the consequences of losing a key:
  - a lost key cannot be recovered;
  - silence still finalizes;
  - a missed premium counts as nonpayment.
- **Gas:** each community pays its own gas. We do not sponsor it. Any member can call the permissionless time sync (A30), and the app shows a "process due transitions" button when the stored state is behind.

## 4. Charter and claim process: YouTube creator grievances against the platform

**Covered grievances.** A creator alleges that YouTube acted against its own Terms of Service, its Community Guidelines or applicable law. Examples:
- wrongful strikes or terminations;
- demonetization or limited ads;
- removal of videos;
- shadow-restriction;
- failed or ignored appeals;
- inconsistent enforcement.

**What validity means.** A claim is valid if, after reviewing the evidence, the community concludes that the platform's action was wrong under its own rules or the law. Members can test claims against the NotebookLM corpus, which covers the law, the ToS, the community guidelines and jurisprudence. The repository links to it.

**What a payout means.** A paid claim is the community's financially backed agreement that the grievance is real (§0). It is not compensation for lost revenue. The CR should be modest. Its size reflects how seriously the community commits, not the size of the creator's loss. The charter should say so.

**After a paid claim.** The charter should describe the support the community commits to give, which is the real value of TandaPay. Examples:
- amplifying the claimant;
- helping with appeals;
- coordinated public pressure;
- documentation.

**Typical evidence**
- strike, termination and demonetization notices;
- appeal correspondence;
- the video or a description of it;
- screenshots of relevant analytics;
- comparable cases where the platform enforced the rule differently;
- citations into the corpus.

**Your tasks**
- Draft the charter template, the pledge text and the claim procedure from the documents in `3-sources/`: claim validation, simplified claim filing and the Roles module.
- The pledge must state that:
  - silence finalizes;
  - defection, during the finalize window only, is the only way out of a claim (GP-01, GP-02).
- The owner will review the drafts.

## 5. Evidence and privacy

Approve your recommendation, with these adjustments:
- The claimant and the secretary see unredacted material. Subgroup leaders see only the subset the charter permits, per the Roles module. All covered members see the redacted claim.
- Most YouTube evidence is public or semi-public, so redaction will usually be light. Still support client-side encryption for private items, such as YouTube correspondence and revenue data.
- Every published version is hash-committed. Deletion removes access but never rewrites the committed history.
- Evidence storage must be choosable by the deploying community. Ship one simple default and document how to swap it. We run no evidence service.

## 6. Legal

There will be no legal review for this release.

The repository is published as open-source software, not operated as a service. The README says plainly:
- TandaPay is consensus infrastructure, not insurance;
- a paid claim is not indemnity;
- each community deploys and runs its own instance and is responsible for its own compliance.

## 7. UI: web only, no mobile app

**Platform**
- A desktop-first web app in the browser, with no native mobile app.
- It must stay usable down to tablet width, but do not design for phones.
- English only.

**Architecture**
- A static single-page app that any community can host, including on IPFS or GitHub Pages.
- No required backend. Read state directly from the contract over RPC.
- An optional indexer may speed up history views, but the app must work without one, and RPC remains the source of truth.

**Wallet connection**
- Use the injected browser provider (EIP-1193).
- On every load, verify the chain ID, the community contract address and the token address.
- Detect and warn about the wrong network.

**Layout**
- A persistent left navigation and a top status bar showing:
  - the state as `BASE / OVERLAY`;
  - the current stage and the next deadline, in the community's time zone and UTC;
  - the last-materialized time.
- Pages:
  - **Dashboard;** a highlighted call to action shows the member's one required action now;
  - **Premiums;** shows the exact quote and the separate approval and pay steps;
  - **Claims list;**
  - **Claim review;** shows the evidence, the corpus link and the redacted or unredacted view by role;
  - **Stage 3 decision;** one decision covers every claim in the frozen set: finalize, defect, or do nothing, which finalizes;
  - **Savings & shortfalls;**
  - **Refunds;**
  - **Exits;**
  - **Roles & succession;**
  - **Time sync;**
  - **Termination;**
  - **History/receipts.**

**Desktop conventions**
- Use tables for ledgers, with sortable columns and CSV export of the member's own history and the community's public events.
- Show a two-column layout on the claim review: evidence on the left, decision and consequences on the right.
- Keyboard navigation and visible focus states throughout.
- Make claim records printable or exportable as PDF, so the community can share a paid claim's record.

**Multi-tab safety**
- Sync pending transactions across tabs (for example with `BroadcastChannel`), so the same action is never submitted twice.
- Reconcile state from the chain on reload.

**Notifications**
- Optional browser notifications and calendar exports (`.ics`) for:
  - the premium window;
  - the finalize window;
  - emergency deadlines;
  - the reorg deadline.
- No push service is required.

**Before every signature, show**
- the exact amounts in six decimals;
- what will move, and which bucket it moves into;
- the coverage consequences and deadlines;
- the irreversible effects.

**Keep from the existing UI spec:** the transaction state machine, recovery after a drop, replacement or revert, the stale-quote rule, and WCAG 2.2 AA.

**Remove or reword:** every mobile, device-autopay and push-notification flow.
- Autopay on the web is a browser reminder with a prefilled payment, not automatic execution.
- If the member doesn't sign, it counts as nonpayment.

## 8. Start now, in this order

1. **The simulator first.** Its first job is to test, under the settled rules, whether defection by a conscientious minority collapses a colluding community in the 18–27% range. It should also let any prospective community enter its own size and CR and see what defection would cost each member.
2. The three corrections from Claude's review.
3. The local contracts and tests.
4. The web UI against mock data, then against the local chain.
5. The README, the AI-deployer guide, and the charter, pledge and claim-procedure drafts for owner review.
