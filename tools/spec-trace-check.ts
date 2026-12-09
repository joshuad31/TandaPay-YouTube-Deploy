import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

type AbiParam = { type: string; name?: string; components?: AbiParam[]; indexed?: boolean };
type AbiItem = { type: string; name?: string; stateMutability?: string; inputs?: AbiParam[]; outputs?: AbiParam[] };
type Anchor = { file: string; symbol?: string; line?: number };
type TxCard = { id: string; title: string; rule: string; functions: string[]; ui: Anchor[]; tests: Anchor[]; signer: string; guards: string[]; reads: string[]; fundPath: string; diagnostics: string[]; assertion: string };
type Requirement = { id: string; title: string; rule: string; authorities: string[]; transactions: string[]; abi: string[]; ui: Anchor[]; tests: Anchor[]; conformance: 'NOT_REVIEWED' | 'MATCHES' | 'DISCREPANCY'; coverage: 'STRUCTURAL_ONLY' | 'ASSERTED' | 'PARTIAL'; run: string | null };

const root = process.cwd();
const read = (file: string) => readFileSync(path.resolve(root, file), 'utf8');
const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const artifactPath = 'out/TandaPay.sol/TandaPay.json';
const artifact = JSON.parse(read(artifactPath));
const abi = artifact.abi as AbiItem[];
const contractSource = read('contracts/TandaPay.sol');
const specSource = read('docs/TANDAPAY-COMPLETE-SPECIFICATION.md');
const gpSource = read('docs/Updates/TandaPay-Governing-Principles.md');

const typeOf = (input: AbiParam): string => input.type.startsWith('tuple')
  ? `(${input.components?.map(typeOf).join(',') || ''})${input.type.slice(5)}`
  : input.type;
const signature = (item: AbiItem) => item.type === 'constructor' ? `constructor(${(item.inputs || []).map(typeOf).join(',')})` : item.type === 'receive' || item.type === 'fallback' ? `${item.type}()` : `${item.name}(${(item.inputs || []).map(typeOf).join(',')})`;
const abiId = (item: AbiItem) => item.type === 'constructor' ? `ABI:C:${signature(item)}` : item.type === 'receive' || item.type === 'fallback' ? `ABI:X:${signature(item)}` : `ABI:${item.type === 'function' ? 'F' : item.type === 'error' ? 'E' : 'V'}:${signature(item)}`;
const abiSha256 = sha(JSON.stringify(abi));

function lines(file: string) { return read(file).split('\n'); }
function lineOf(file: string, needle: string): number {
  const index = lines(file).findIndex(line => line.includes(needle));
  if (index < 0) throw new Error(`Anchor symbol not found in ${file}: ${needle}`);
  return index + 1;
}
function resolveAnchor(anchor: Anchor): string {
  const count = lines(anchor.file).length;
  const line = anchor.line || (anchor.symbol ? lineOf(anchor.file, anchor.symbol) : 1);
  if (line < 1 || line > count) throw new Error(`Anchor out of range in ${anchor.file}: ${line}`);
  return `${anchor.file}#L${line}-L${line}`;
}
function slug(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
}
function headingExists(file: string, fragment: string): boolean {
  if (!fragment) return true;
  return lines(file).some(line => /^#{1,6}\s/.test(line) && slug(line.replace(/^#{1,6}\s+/, '').replace(/[.#]+$/, '')) === fragment);
}
function validateRule(rule: string) {
  const [file, fragment] = rule.split('#');
  if (!existsSync(path.resolve(root, file))) throw new Error(`Broken rule file: ${rule}`);
  if (fragment && !headingExists(file, fragment)) throw new Error(`Broken rule fragment: ${rule}`);
}
function solidityFiles(dir = 'contracts'): string[] {
  return readdirSync(path.resolve(root,dir), { withFileTypes:true }).flatMap(entry => entry.isDirectory() ? solidityFiles(`${dir}/${entry.name}`) : entry.name.endsWith('.sol') ? [`${dir}/${entry.name}`] : []);
}
function sourceAnchor(name: string, kind: 'function' | 'error' | 'event'): string {
  const patterns = kind === 'function' ? [`function ${name}(`, `public constant ${name}`, `public ${name}`] : kind === 'error' ? [`error ${name}(`] : [`event ${name}(`];
  for (const file of solidityFiles()) for (const pattern of patterns) {
    const index = lines(file).findIndex(line => line.includes(pattern));
    if (index >= 0) return `${file}#L${index + 1}-L${index + 1}`;
  }
  throw new Error(`Anchor symbol not found in Solidity sources: ${name}`);
}
function occurrenceAnchors(name: string, kind: 'raise' | 'emit'): string[] {
  const pattern = kind === 'raise' ? new RegExp(`revert\\s+(?:[A-Za-z0-9_.]+\\.)?${name}\\s*\\(`) : new RegExp(`emit\\s+(?:[A-Za-z0-9_.]+\\.)?${name}\\s*\\(`);
  const found = solidityFiles().flatMap(file => lines(file).flatMap((line, index) => pattern.test(line) ? [`${file}#L${index + 1}-L${index + 1}`] : []));
  if (!found.length && kind === 'emit' && name === 'CommunityInitialized') {
    const line = lineOf('contracts/TandaPay.sol','function _emitInitializedImpl');
    return [`contracts/TandaPay.sol#L${line}-L${line}`];
  }
  return found;
}
function nearestFunction(line: number): string | null {
  const sourceLines = contractSource.split('\n');
  for (let index = line - 1; index >= 0; index--) {
    const match = sourceLines[index]?.match(/function\s+([A-Za-z0-9_]+)\s*\(/);
    if (match) return match[1];
  }
  return null;
}

const tx = (id: string, title: string, rule: string, functions: string[], ui: Anchor[], tests: Anchor[], signer: string, guards: string[], reads: string[], fundPath: string, diagnostics: string[], assertion: string): TxCard =>
  ({ id, title, rule, functions, ui, tests, signer, guards, reads, fundPath, diagnostics, assertion });

const transactions: TxCard[] = [
  tx('A01', 'bounded bootstrap', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a01-bounded-bootstrap', ['beginBootstrap','applyBootstrapPages','activateBootstrap','initialize','computeBootstrapDigest','bootstrapStatus','bootstrapPageHash'], [{file:'web/src/pages/Dashboard.tsx',symbol:'export function Dashboard'}], [{file:'test/contract/Bootstrap.t.sol',symbol:'contract BootstrapTest'}], 'deployer for commit; anyone for ordered relay/activation', ['onlyDeployer','expected digest','page order/hash/window','one activation','legacy initialize rejected'], ['bootstrapStatus','bootstrapPageHash'], 'none', ['Check deployer, digest, page order and activation state.'], '70 founders activate; 71st record, replay, order, digest and window cases reject.'),
  tx('A02', 'create subgroup', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a02-createsubgroup', ['createSubgroup'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'secretary', ['active/no overlay','leader membership','17 lifetime record cap','nonce'], ['subgroupInfo','subgroupCount'], 'none', ['Read role, subgroup count and current period.'], 'Subgroup creation enforces leader, cap, timing and nonce.'),
  tx('A03', 'invite/admit', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a03-inviteadmit', ['inviteMember'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'advocate', ['active/no overlay','candidate nonzero/unique','70 lifetime record cap','admission completed at acceptance'], ['memberInfo','memberCount'], 'none', ['Check advocate, candidate and lifetime record count.'], 'Invitation and completed admission boundaries are asserted.'),
  tx('A04', 'leader approves assignment', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a04-leader-approve-assignment', ['approveAssignment'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'receiving subgroup leader', ['attached signature/domain/deadline','assignment/member/subgroup','nonce'], ['assignmentInfo','subgroupInfo','memberInfo'], 'none', ['Rebuild EIP-712 authorization and reconcile assignment.'], 'Leader signature, deadline and assignment guards are asserted.'),
  tx('A05', 'member accepts/rejects assignment', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a05-member-acceptreject', ['respondToAssignment'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'assigned member', ['assignment actor','pending state','nonce'], ['assignmentInfo','memberInfo'], 'none', ['Check assignment actor and state.'], 'Accept/reject transitions and replay protection are asserted.'),
  tx('A06', 'pay exact premium', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a06-paypremium', ['payPremium','premiumQuote','basePremiumFor','availableRefund'], [{file:'web/src/pages/Premiums.tsx',symbol:'export function Premiums'}], [{file:'test/contract/TandaPay.t.sol',symbol:'contract TandaPayTest'},{file:'test/contract/GasBoundedFeatures.t.sol',symbol:'contract GasBoundedFeaturesTest'},{file:'test/contract/Gas.t.sol',symbol:'contract GasTest'}], 'member', ['activated','period/window','requiredGross <= maxAmount','automatic available credit','external pull exact','nonce','token delta'], ['premiumQuote','basePremiumFor','availableRefund','periodInfo','contribution'], 'X01 available refund credit + member wallet -> exact escrow/savings', ['Check gross, credit, external pull, allowance, balance, period and token return/delta.'], 'Exact-or-revert, zero external pull, savings top-up and gas bounds are asserted.'),
  tx('A07', 'retired authorizeAutopay', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#21-retired-interaction-register--ids-are-not-renumbered', [], [], [], 'none', ['retired; no ABI entry'], [], 'none', ['Do not construct calldata.'], 'Retired ID is preserved with no executable surface.'),
  tx('A08', 'record joining pledge', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a08-recordjoiningpledge', ['recordJoiningPledge'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'joining member', ['admission actor','one irrevocable pledge','nonce'], ['memberInfo'], 'none', ['Check admission and existing pledge.'], 'Pledge irrevocability and replay protection are asserted.'),
  tx('A09', 'retired revokeAutoFinalize', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#21-retired-interaction-register--ids-are-not-renumbered', [], [], [], 'none', ['retired; no ABI entry'], [], 'none', ['Do not construct calldata.'], 'Retired ID is preserved with no executable surface.'),
  tx('A10', 'file claim and amend privately', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a10-fileclaimcommitment-and-amendclaim', ['fileClaimCommitment','claimMetadata','admittedAt'], [{file:'web/src/pages/Claims.tsx',symbol:'function ClaimComposer'},{file:'web/src/pages/ClaimReview.tsx',symbol:'export function ClaimReview'}], [{file:'test/contract/ClaimLifecycle.t.sol',symbol:'contract ClaimLifecycleTest'},{file:'web/src/lib/evidence.test.ts',symbol:"describe('trusted local evidence archive'"}], 'original filer', ['activated','stage/window','completed admission by incident','coverage/co-claimants','uniqueness','nonce','private amendments only','future eligible whitelist windows'], ['claimMetadata','admittedAt','isCovered'], 'none', ['Check incident/funding periods, admission, private version archive and nonce.'], 'Prior-period incident/current funding, future-window rollover, encrypted private v1-v2-v3 retention and trusted frozen-bundle verification are asserted.'),
  tx('A11', 'whitelist exact reviewed private bundle', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a11-whitelistclaim', ['whitelistClaim'], [{file:'web/src/pages/ClaimReview.tsx',symbol:'export function ClaimReview'}], [{file:'test/contract/ClaimLifecycle.t.sol',symbol:'contract ClaimLifecycleTest'},{file:'test/contract/GasBoundedFeatures.t.sol',symbol:'contract GasBoundedFeaturesTest'},{file:'web/src/lib/claim-review.test.ts',symbol:"describe('explicit reviewed-version binding'"}], 'secretary', ['activated','Stage 2A','target funding period current','all claimants covered','three unique claimant cap before nonce','reviewed bundle/version','authorization deadline','nonce','no post-whitelist amendment'], ['claimMetadata','claimInfo'], 'none', ['Re-read chain/private archive and reject stale tuple, expired authorization or fourth claimant before signing.'], 'Cap rejection before nonce, future-window coverage, private v3 bundle freeze and post-whitelist rejection are asserted.'),
  tx('A12', 'finalize claim', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a12-finalizeclaim', ['finalizeClaim'], [{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}], [{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}], 'covered claimant', ['Stage 3','funding-period frozen set','not already finalized/defected','nonce'], ['claimInfo','periodInfo'], 'none', ['Re-read frozen claim set and member outcome.'], 'Finalization is once per member/funding period.'),
  tx('A13', 'defect and exit', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a13-defect', ['defect'], [{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}], [{file:'test/contract/FullCommunity.t.sol',symbol:'contract FullCommunityTest'}], 'covered claimant', ['Stage 3','funding-period frozen set','not already finalized/defected','nonce'], ['claimInfo','periodInfo','accounting'], 'X04 defector-owned U/S/Q -> defector wallet', ['Check period, outcome and own-fund balances.'], '70-member fracture/recovery and accounting conservation are asserted.'),
  tx('A14', 'close premium window', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a14-closepremiumwindow', [], [{file:'web/src/pages/Time.tsx',symbol:'export function Time'}], [{file:'test/contract/Calendar.t.sol',symbol:'contract CalendarTest'}], 'anyone via time materialization', ['deterministic deadline','idempotent transition'], ['periodInfo','pendingTime'], 'none', ['Read due transition and call A30.'], 'Calendar transition tests cover the premium close.'),
  tx('A15', 'close Stage 3', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a15-closestage3', ['closeStage3'], [{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}], [{file:'test/contract/Gas.t.sol',symbol:'contract GasTest'},{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}], 'anyone', ['deterministic deadline','funding-period claim set','bounded catch-up'], ['periodInfo','claimInfo','accounting'], 'reserve/pay within L; no new external pull', ['Check due transition, funding and gas budget.'], 'Stage 3 catch-up and settlement accounting are asserted.'),
  tx('A16', 'inject shortfall', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a16-injectshortfall', ['injectShortfall'], [{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}], [{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}], 'secretary', ['activated','open shortfall','exact residual','nonce','token delta'], ['shortfallInfo','accounting'], 'X05 secretary wallet -> named escrow via immutable token', ['Check shortfall residual, allowance and token delta.'], 'Exact residual injection and whole-call revert are asserted.'),
  tx('A17', 'declare graceful exit', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a17-declaregracefulexit', ['declareGracefulExit'], [{file:'web/src/pages/Exits.tsx',symbol:'export function Exits'}], [{file:'test/contract/TandaPay.t.sol',symbol:'contract TandaPayTest'}], 'member', ['period/window','nonce','no overlay bypass'], ['memberInfo','periodInfo'], 'none', ['Check exit period and outstanding debits.'], 'Graceful exit timing and liability preservation are asserted.'),
  tx('A18', 'quit', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a18-quit', ['quit'], [{file:'web/src/pages/Exits.tsx',symbol:'export function Exits'}], [{file:'test/contract/TandaPay.t.sol',symbol:'contract TandaPayTest'}], 'member', ['period/window','nonce','final debits'], ['memberInfo','periodInfo'], 'none', ['Check quit window and liabilities.'], 'Quit processing and refund timing are asserted.'),
  tx('A19', 'permissionless due refund sweep', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a19-sweeprefunds', ['sweepRefunds','refundSweepProgress','refundQueuePosition','withdraw','withdrawRefund'], [{file:'web/src/pages/Refunds.tsx',symbol:'export function Refunds'},{file:'tools/sweep-refunds.ts',symbol:'for (let page'}], [{file:'test/contract/RefundWalletQueue.t.sol',symbol:'contract RefundWalletQueueTest'},{file:'test/contract/ReviewDefectionRefund.t.sol',symbol:'contract ReviewDefectionRefundTest'}], 'anyone; recipients are recorded owners', ['bounded 24-record page','due status/C(k+3)','immutable recipient','atomic token delta','durable cursor'], ['refundSweepProgress','refundQueuePosition','refundInfo','refundCount','accounting','auditLedger'], 'X03 due refund liability -> recorded owner wallet', ['Check real wallet/contract deltas, maturity, cursor rollback, duplicate prevention and untouched savings/claimant awards.'], 'Wallet payment, C(k+3), recovery flush, paid-invalid immediate return and failed-page rollback are asserted.'),
  tx('A20', 'claimant-only pull award', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a20-claimpayout', ['claimPayout','claimantAward'], [{file:'web/src/pages/Claims.tsx',symbol:'export function Claims'}], [{file:'test/contract/GasBoundedFeatures.t.sol',symbol:'contract GasBoundedFeaturesTest'},{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}], 'entitled connected claimant only', ['funding period','fully funded or terminal protected reserve','caller in unique claimant set','remaining award','token delta'], ['claimantAward','claimInfo','periodInfo','accounting'], 'X02 live/terminal claim liability -> entitled claimant wallet', ['Check caller entitlement, remaining award and token delta.'], 'Wrong-caller rejection, one-time pull and non-expiring liability are asserted; atomic all-awards push is retired.'),
  tx('A21', 'schedule CR change', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a21-schedulecrchange', ['scheduleCRChange'], [{file:'web/src/pages/Savings.tsx',symbol:'export function Savings'}], [{file:'test/contract/TandaPay.t.sol',symbol:'contract TandaPayTest'}], 'secretary', ['day 16 to Stage 1','DEFAULT/no overlay','nonce','effective timing'], ['pendingCRChangeId','periodInfo'], 'none', ['Check role, window, claims and effective period.'], 'CR timing, claim deferral and fracture cancellation are asserted.'),
  tx('A22', 'retired cancelCRChange', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#21-retired-interaction-register--ids-are-not-renumbered', [], [], [], 'none', ['retired; no ABI entry'], [], 'none', ['Do not construct calldata.'], 'Retired ID is preserved with no executable surface.'),
  tx('A23', 'set secretary successors', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a23-setsecretarysuccessors', ['setSecretarySuccessors'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'secretary', ['active/no overlay','at least two ranked eligible successors','nonce'], ['successors','successorCount'], 'none', ['Check role, ordering and eligibility.'], 'Successor ordering and minimum count are asserted.'),
  tx('A24', 'request secretary handover', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a24-requestsecretaryhandover', ['requestSecretaryHandover'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'secretary', ['active/no overlay','nominee successor','24-hour deadline','nonce'], ['pendingHandoverId','successors'], 'none', ['Check nominee, deadline and pending request.'], 'Handover request and expiry are asserted.'),
  tx('A25', 'accept secretary role', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a25-acceptsecretaryrole', ['acceptSecretaryRole'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'nominee', ['pending request','nominee actor','deadline','nonce'], ['pendingHandoverId'], 'none', ['Check request actor and deadline.'], 'Acceptance and top-ranked fallback are asserted.'),
  tx('A26', 'emergency secretary handoff', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a26-emergencysecretaryhandoff', ['nominateEmergencySecretary','confirmEmergencySecretary'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'two listed successors', ['days 16-26','once per period','same nominee','24-hour deadline','nonce'], ['pendingEmergencyId','successors'], 'none', ['Check period, nominees, signatures and deadline.'], 'Emergency nomination/confirmation and fallback are asserted.'),
  tx('A27', 'retired replace member key', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a27-replacememberkey--retired', [], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Bootstrap.t.sol',symbol:'testRemovedKeyRotationCannotExecuteOnInitializedContract'}], 'none', ['retired by owner clarification 2026-12-08; no ABI entry'], ['memberInfo','memberIdByKey'], 'none', ['Do not construct calldata; restore the same approved key or seek normal new admission.'], 'Removed selectors revert on an initialized contract and cannot alter key, nonce or savings.'),
  tx('A28', 'set advocate', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a28-setadvocate', ['setAdvocate'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'secretary', ['active/no overlay','deadline','nonce'], ['advocate','memberInfo'], 'none', ['Check secretary, deadline and candidate.'], 'Advocate appointment boundaries are asserted.'),
  tx('A29', 'set subgroup leader', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a29-setsubgroupleader', ['setSubgroupLeader'], [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], 'secretary', ['active/no overlay','subgroup/member','deadline','nonce'], ['subgroupInfo','memberInfo'], 'none', ['Check subgroup, candidate and deadline.'], 'Leader change does not grant assignment approval.'),
  tx('A30', 'advance bounded maintenance', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a30-synctime', ['advance','syncTime','syncThrough','pendingSteps','maintenanceProgress','appendCalendarMonths','appendNextCalendarMonths'], [{file:'web/src/pages/Time.tsx',symbol:'export function Time'}], [{file:'test/contract/Invariants.t.sol',symbol:'contract InvariantsTest'},{file:'test/contract/IndependentSync.t.sol',symbol:'contract IndependentSync'},{file:'test/contract/Calendar.t.sol',symbol:'contract CalendarTest'}], 'anyone', ['activated','canonical chronological prefix','bounded resume','immutable job cursor/order','4M whole transaction','deterministic calendar'], ['pendingSteps','maintenanceProgress','pendingTime','periodInfo','monthConfig'], 'none', ['Read truthful pending bound; authorize separate maintenance; wait for receipt and refresh.'], '70-member termination drains in 11 capped steps; late/timely convergence and bounded catch-up are asserted.'),
  tx('A31', 'terminate', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a31-terminate', ['terminate'], [{file:'web/src/pages/Termination.tsx',symbol:'export function Termination'}], [{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}], 'anyone after valid trigger', ['terminal trigger','finalized claim entitlement','no new award'], ['baseState','accounting','claimInfo'], 'terminal reserved entitlement only', ['Check trigger, finalized entitlements and reserves.'], 'Termination conservation and reserved claim payout are asserted.'),
  tx('A32', 'rolling-window fracture recovery and refund flush', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#a32-recoverfracture', ['recoverFracture','recoveryWindow'], [{file:'web/src/pages/Termination.tsx',symbol:'export function Termination'}], [{file:'test/contract/RefundWalletQueue.t.sol',symbol:'contract RefundWalletQueueTest'},{file:'test/contract/FullCommunity.t.sol',symbol:'contract FullCommunityTest'}], 'anyone', ['fractured','three preceding clean periods','reset causation','bounded wallet-payment flush'], ['recoveryWindow','baseState','periodInfo','refundSweepProgress','accounting'], 'X03 all remaining due refunds -> recorded owner wallets', ['Check epoch/window dates, reset exclusions and no stranded post-recovery queue.'], 'F2 pays at C(F5), recovery flushes all queues and claimant-only awards remain untouched.'),
  tx('AP01', 'exact token approval', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#101-ap01-token-approval', ['approve'], [{file:'web/src/pages/Premiums.tsx',symbol:'export function Premiums'},{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}], [{file:'test/contract/BaseTest.sol',symbol:'function _approve'}], 'token owner', ['exact displayed amount','immutable TandaPay spender','separate transaction'], ['token','allowance via adapter'], 'none; authorizes later X01/X05 pull', ['Check token address, spender, exact amount and current allowance.'], 'Exact approval is separate from protocol execution.'),
];

const readGroups: Record<string, string[]> = {
  R01: ['communityId','charterHash','timeZone','token','deployerAgent','baseState','overlay','coverageRequirement','originalPremium','savingsTarget','firstInitPayment','membershipAtCRSet','pendingCRChangeId','nextCRChangeId','currentPeriodId','nextPeriodId','lastMonthPeriodId','stablePeriodCount','terminationReason','BPS','CLAIM_CURE','FRACTURE_BPS','HANDOVER_DELAY','LEADER_INACTIVE_DELAY','MAX_MEMBERS','MAX_SUBGROUPS','PREMIUM_CURE'],
  R02: ['calendarMonthConfig','monthConfig','monthCount','calendarMonthsRemaining','periodInfo','lastSyncedAt','claimHaltDeadline','premiumFreezeDeadline','pendingTime','pendingSteps','maintenanceProgress','recoveryWindow'],
  R03: ['memberInfo','memberIdByKey','memberPosition','admittedAt','isCovered','contribution','assignmentIdByMember','assignmentInfo','nextAssignmentId'],
  R04: ['accounting','auditLedger','totalInflows','totalOutflows'],
  R05: ['subgroupInfo','subgroupCount','memberCount'],
  R06: ['claimInfo','claimMetadata','claimantAward','nextClaimId'],
  R07: ['shortfallInfo','shortfallCount','nextShortfallId'],
  R08: ['refundInfo','refundCount','nextRefundId','refundSweepProgress','refundQueuePosition'],
  R09: ['secretary','advocate','successors','successorCount','successorsVersion','successorAt','pendingHandoverId','nextHandoverId','pendingEmergencyId','nextEmergencyId','emergencyUsedPeriodId'],
  R10: ['token','strandedX'],
};
const directFunctions: Record<string, string[]> = { 'MEM-06': ['removeMember'], 'TIME-05': ['appendCalendarMonths','appendNextCalendarMonths'] };
const uiForRead: Record<string, Anchor[]> = {
  R01: [{file:'web/src/pages/Dashboard.tsx',symbol:'export function Dashboard'}], R02: [{file:'web/src/pages/Time.tsx',symbol:'export function Time'}],
  R03: [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], R04: [{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}],
  R05: [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], R06: [{file:'web/src/pages/ClaimReview.tsx',symbol:'export function ClaimReview'}],
  R07: [{file:'web/src/pages/Stage3.tsx',symbol:'export function Stage3'}], R08: [{file:'web/src/pages/Refunds.tsx',symbol:'export function Refunds'}],
  R09: [{file:'web/src/pages/Roles.tsx',symbol:'export function Roles'}], R10: [{file:'web/src/adapters/viem.ts',symbol:'async getSnapshot()'}],
};
const testsForRead: Record<string, Anchor[]> = {
  R01: [{file:'test/contract/TandaPay.t.sol',symbol:'contract TandaPayTest'}], R02: [{file:'test/contract/Calendar.t.sol',symbol:'contract CalendarTest'}],
  R03: [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], R04: [{file:'test/contract/Invariants.t.sol',symbol:'contract InvariantsTest'}],
  R05: [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], R06: [{file:'test/contract/ClaimLifecycle.t.sol',symbol:'contract ClaimLifecycleTest'}],
  R07: [{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}], R08: [{file:'test/contract/Settlement.t.sol',symbol:'contract SettlementTest'}],
  R09: [{file:'test/contract/Roles.t.sol',symbol:'contract RolesTest'}], R10: [{file:'test/contract/IndependentAudit.t.sol',symbol:'contract IndependentAudit is'}],
};
const authorities = [
  ...Array.from({length:22}, (_, i) => `GP-${String(i + 1).padStart(2,'0')}`),
  'LOG:D-14','DEPLOY:D-8','OWNER:2026-12-05-CLAIM-TIMING','OWNER:2026-12-05-AMENDMENT','OWNER:2026-12-07-GAS-BOUNDED','OWNER:2026-12-08-REFUNDS',
];
const authorityAnchors: Record<string,string> = Object.fromEntries(authorities.map(id => [id, id.startsWith('GP-') ? `docs/Updates/TandaPay-Governing-Principles.md#L${lineOf('docs/Updates/TandaPay-Governing-Principles.md', `**${id}.`)}-L${lineOf('docs/Updates/TandaPay-Governing-Principles.md', `**${id}.`)}` : id === 'LOG:D-14' ? 'docs/Updates/TandaPay-Decision-Log.md#L1-L1' : id === 'DEPLOY:D-8' ? 'docs/OWNER-DECISIONS-TESTNET.md#L1-L1' : id === 'OWNER:2026-12-05-CLAIM-TIMING' ? 'docs/spec/authorities/OWNER-CLAIM-TIMING.md#L1-L1' : id === 'OWNER:2026-12-05-AMENDMENT' ? 'docs/spec/authorities/OWNER-CLAIM-AMENDMENT.md#L1-L1' : 'docs/spec/authorities/OWNER-GAS-BOUNDED-2026-12-07.md#L1-L1']));
authorityAnchors['OWNER:2026-12-08-REFUNDS'] = 'docs/spec/authorities/OWNER-REFUNDS-2026-12-08.md#L1-L1';
const abiItems = abi.map(item => ({ item, id: abiId(item) }));
const abiById = new Map(abiItems.map(entry => [entry.id, entry.item]));
const functionByName = new Map<string,string[]>();
for (const entry of abiItems) if (entry.item.type === 'function' && entry.item.name) functionByName.set(entry.item.name, [...(functionByName.get(entry.item.name) || []), entry.id]);
const txById = new Map(transactions.map(card => [card.id, card]));
const functionToTx = new Map<string,string[]>();
for (const card of transactions) for (const name of card.functions) for (const id of functionByName.get(name) || []) functionToTx.set(id, [...(functionToTx.get(id) || []), card.id]);
const functionToRead = new Map<string,string[]>();
for (const [readId, names] of Object.entries(readGroups)) for (const name of names) for (const id of functionByName.get(name) || []) functionToRead.set(id, [...(functionToRead.get(id) || []), readId]);
const externalApprove: AbiItem = { type:'function', name:'approve', stateMutability:'nonpayable', inputs:[{type:'address',name:'spender'},{type:'uint256',name:'amount'}], outputs:[{type:'bool',name:''}] };
abiById.set('ABI:F:approve(address,uint256)', externalApprove);
functionByName.set('approve', ['ABI:F:approve(address,uint256)']);
function nearestHeading(source: string, index: number): string {
  const before = source.slice(0, index).split('\n');
  for (let i = before.length - 1; i >= 0; i--) if (/^#{1,6}\s/.test(before[i])) return before[i].replace(/^#{1,6}\s+/, '').replace(/[.#]+$/, '');
  return '';
}
function extractRequirements(): Requirement[] {
  const found: Requirement[] = [];
  const add = (id: string, title: string, file: string, source: string, index: number) => {
    const heading = nearestHeading(source, index);
    const rule = `${file}#${slug(heading)}`;
    const authorities = [...new Set((source.slice(index, source.indexOf('\n', index)).match(/\b(?:GP-\d{2}|LOG:D-\d+|DEPLOY:D-\d+|OWNER:[A-Z0-9-]+)\b/g) || []))];
    let transactionsFor: string[] = [];
    if (id.startsWith('A') && /^A\d{2}$/.test(id)) transactionsFor = [id];
    const gpTransactions: Record<string,string[]> = {
      'GP-01':['A12','A13','A15','A20','A31'], 'GP-02':['A12','A13','A15'], 'GP-03':['A13','A15','A32'], 'GP-04':['A13','A17','A18','A32'],
      'GP-05':['A06','A10','A11','A13','A15','A20'], 'GP-06':['A13','A15','A16','A19','A20','A31'], 'GP-07':['A06','A15','A16'], 'GP-08':['A14','A15','A16','A30'],
      'GP-09':['A16'], 'GP-10':['A13','A17','A18','A19'], 'GP-11':['A06','A16','A19','A20','A31'], 'GP-12':['A02','A29','A32'], 'GP-13':['A02','A21','A29'],
      'GP-14':['A17','A18'], 'GP-15':['A06','A16','A19'], 'GP-16':transactions.map(card => card.id), 'GP-17':['A11','A16','A21','A23','A24','A25','A26','A28','A29'],
      'GP-18':['A15','A21','A32'], 'GP-19':['A28'], 'GP-20':['A13','A17','A18','A23','A24','A25','A26'], 'GP-21':['A31'], 'GP-22':['A01','A30'],
    };
    if (gpTransactions[id]) transactionsFor = gpTransactions[id];
    if (id.startsWith('SEC-')) transactionsFor = ['A01','A03','A04','A06','A10','A11','A12','A13','A16','A19','A21','A24','A25','A26','A28','A29'];
    if (id.startsWith('TOK-') || id.startsWith('ACC-')) transactionsFor = ['A06','A13','A15','A16','A19','A20','A31'];
    if (id.startsWith('TIME-')) transactionsFor = ['A14','A15','A17','A18','A30','A31','A32'];
    if (id.startsWith('MEM-')) transactionsFor = ['A02','A03','A04','A05','A13','A17','A18','A29','A32'];
    if (id.startsWith('CLM-')) transactionsFor = ['A10','A11','A12','A13','A15','A20','A31'];
    if (id.startsWith('CR-')) transactionsFor = ['A15','A21','A32'];
    if (id === 'ROLE-01') transactionsFor = ['A02','A11','A16','A21','A23','A24','A25','A26','A28','A29'];
    if (id === 'ERR-01') transactionsFor = transactions.map(card => card.id);
    if (id === 'AP01') transactionsFor = ['AP01'];
    const abiFor = [...new Set(transactionsFor.flatMap(txId => (txById.get(txId)?.functions || []).flatMap(name => functionByName.get(name) || [])))];
    for (const [reqId, names] of Object.entries(directFunctions)) if (reqId === id) abiFor.push(...names.flatMap(name => functionByName.get(name) || []));
    if (/^R\d{2}$/.test(id)) abiFor.push(...(readGroups[id] || []).flatMap(name => functionByName.get(name) || []));
    const ui = [...new Map([...transactionsFor.flatMap(txId => txById.get(txId)?.ui || []), ...(uiForRead[id] || [])].map(anchor => [resolveAnchor(anchor), anchor])).values()];
    const tests = [...new Map([...transactionsFor.flatMap(txId => txById.get(txId)?.tests || []), ...(testsForRead[id] || [])].map(anchor => [resolveAnchor(anchor), anchor])).values()];
    found.push({ id, title, rule, authorities, transactions: transactionsFor, abi: [...new Set(abiFor)], ui, tests, conformance: 'NOT_REVIEWED', coverage: tests.length ? 'STRUCTURAL_ONLY' : 'STRUCTURAL_ONLY', run: null });
  };
  for (const [file, source] of [['docs/Updates/TandaPay-Governing-Principles.md', gpSource], ['docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource]] as const) {
    const pattern = /\*\*((?:GP|SEC|TOK|ACC|TIME|MEM|CLM|CR)-\d{2})(?:\.)?\s*([^*]*)\*\*/g;
    for (const match of source.matchAll(pattern)) add(match[1], match[2].trim().split('. ')[0] || match[1], file, source, match.index || 0);
  }
  const actionPattern = /^### (A\d{2}|AP01)\s+(.+)$/gm;
  for (const match of specSource.matchAll(actionPattern)) add(match[1], match[2].trim(), 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, match.index || 0);
  const readPattern = /^\| (R\d{2})\s+([^|]+)\|/gm;
  for (const match of specSource.matchAll(readPattern)) add(match[1], match[2].trim(), 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, match.index || 0);
  add('ROLE-01', 'Roles and bounded powers', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, specSource.indexOf('### 1.5 Roles'));
  add('ERR-01', 'Stable errors and outcomes', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, specSource.indexOf('### 1.6 Stable errors'));
  add('DEPLOY-SURFACE', 'Constructor, receive and fallback', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, specSource.indexOf('## 3. Deployment'));
  add('EVENT-SURFACE', 'Community and external event surface', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, specSource.indexOf('### 4.2 Events'));
  add('ERROR-SURFACE', 'Stable custom-error surface', 'docs/TANDAPAY-COMPLETE-SPECIFICATION.md', specSource, specSource.indexOf('### 1.6 Stable errors'));
  return found;
}
const requirements = extractRequirements();
const requirementById = new Map(requirements.map(requirement => [requirement.id, requirement]));


if (!requirementById.has('AP01')) requirements.push({ id:'AP01', title:'token approval', rule:'docs/TANDAPAY-COMPLETE-SPECIFICATION.md#101-ap01-token-approval', authorities:['GP-15','GP-16'], transactions:['AP01'], abi:(functionByName.get('approve') || []), ui:txById.get('AP01')!.ui, tests:txById.get('AP01')!.tests, conformance:'NOT_REVIEWED', coverage:'STRUCTURAL_ONLY', run:null });
for (const requirement of requirements) {
  if (requirement.id === 'DEPLOY-SURFACE') requirement.abi = abiItems.filter(entry => ['constructor','receive','fallback'].includes(entry.item.type)).map(entry => entry.id);
  if (requirement.id === 'EVENT-SURFACE') requirement.abi = abiItems.filter(entry => entry.item.type === 'event').map(entry => entry.id);
  if (requirement.id === 'ERROR-SURFACE') requirement.abi = abiItems.filter(entry => entry.item.type === 'error').map(entry => entry.id);
}
const inventory = abiItems.map(({ item, id }) => {
  const requirementsFor = requirements.filter(requirement => requirement.abi.includes(id)).map(requirement => requirement.id);
  const transactionsFor = item.type === 'function' ? (functionToTx.get(id) || []) : [];
  const readsFor = item.type === 'function' ? (functionToRead.get(id) || []) : [];
  let code: string;
  if (item.type === 'constructor') code = `contracts/TandaPay.sol#L${lineOf('contracts/TandaPay.sol','constructor(')}-L${lineOf('contracts/TandaPay.sol','constructor(')}`;
  else if (item.type === 'receive' || item.type === 'fallback') code = `contracts/TandaPay.sol#L${lineOf('contracts/TandaPay.sol',`${item.type}(`)}-L${lineOf('contracts/TandaPay.sol',`${item.type}(`)}`;
  else code = sourceAnchor(item.name!, item.type as 'function'|'error'|'event');
  const raiseSites = item.type === 'error' ? occurrenceAnchors(item.name!, 'raise') : [];
  const emitSites = item.type === 'event' ? occurrenceAnchors(item.name!, 'emit') : [];
  return { id, kind:item.type, signature:signature(item), stateMutability:item.stateMutability || null, inputs:item.inputs || [], outputs:item.outputs || [], code, requirements:requirementsFor, transactions:transactionsFor, reads:readsFor, raiseSites, emitSites, conformance:'NOT_REVIEWED' };
});
inventory.push({ id:'ABI:V:Transfer(address,address,uint256)', kind:'event', signature:'Transfer(address,address,uint256)', stateMutability:null, inputs:[{type:'address',name:'from',indexed:true},{type:'address',name:'to',indexed:true},{type:'uint256',name:'value',indexed:false}], outputs:[], code:'external:ERC-20', requirements:['EVENT-SURFACE'], transactions:['A06','A13','A16','A19','A20','A31'], reads:[], raiseSites:[], emitSites:[], conformance:'NOT_REVIEWED' });
inventory.push({ id:'ABI:F:approve(address,uint256)', kind:'function', signature:'approve(address,uint256)', stateMutability:'nonpayable', inputs:externalApprove.inputs!, outputs:externalApprove.outputs!, code:'external:ERC-20', requirements:['AP01'], transactions:['AP01'], reads:[], raiseSites:[], emitSites:[], conformance:'NOT_REVIEWED' });

function errorTransactions(name: string): string[] {
  if (/Bootstrap|Initialized/.test(name)) return ['A01'];
  if (/Claim|Incident|Admitted/.test(name)) return ['A10','A11','A12','A13','A15','A20'];
  if (/Token|Transfer|Reentrant|Ledger/.test(name)) return ['A06','A13','A15','A16','A19','A20','A31'];
  if (/Refund/.test(name)) return ['A19'];
  if (/Shortfall/.test(name)) return ['A16','A15'];
  if (/Nonce|Signature|Authorization|Unauthorized|Member/.test(name)) return ['A03','A04','A05','A06','A10','A11','A12','A13','A16','A17','A18','A19','A21','A23','A24','A25','A26','A28','A29'];
  if (/Window|State|Time/.test(name)) return ['A06','A10','A11','A12','A13','A14','A15','A17','A18','A21','A30','A31','A32'];
  return [];
}
function eventTransactions(name: string): string[] {
  if (/Claim|Whitelist|Version/.test(name)) return ['A10','A11','A12','A13','A15','A20'];
  if (/Premium|Payment/.test(name)) return ['A06','A14'];
  if (/Refund/.test(name)) return ['A13','A15','A17','A18','A19','A30'];
  if (/Shortfall/.test(name)) return ['A15','A16'];
  if (/Bootstrap|CommunityInitialized/.test(name)) return ['A01'];
  if (/Time|Period|Stage|Calendar/.test(name)) return ['A14','A15','A30'];
  if (/Secretary|Advocate|Subgroup|Member|Assignment|Joining/.test(name)) return ['A02','A03','A04','A05','A08','A17','A18','A23','A24','A25','A26','A28','A29'];
  if (/Fracture|Termination/.test(name)) return ['A31','A32'];
  if (/Advanced|Maintenance/.test(name)) return ['A30'];
  if (/Terminal/.test(name)) return ['A19','A20','A30','A31'];
  return [];
}
const functionNameToTx = new Map<string,string[]>();
for (const card of transactions) for (const name of card.functions) functionNameToTx.set(name, [...(functionNameToTx.get(name) || []), card.id]);
for (const row of inventory) {
  if (row.kind === 'error') {
    const precise = row.raiseSites.flatMap(anchor => {
      const match = anchor.match(/^contracts\/TandaPay\.sol#L(\d+)-/); if (!match) return [];
      const fn = nearestFunction(Number(match[1])); return fn ? (functionNameToTx.get(fn) || []) : [];
    });
    row.transactions = [...new Set([...errorTransactions(row.signature.split('(')[0]), ...precise])];
  }
  if (row.kind === 'event') row.transactions = eventTransactions(row.signature.split('(')[0]);
}

function validateGraph() {
  const runEvidence = JSON.parse(read('docs/spec/traceability/runs.json')) as { runs: Array<{ id:string; profile:string; commands:Array<{command:string;result:string;summary:string;log:string}> }> };
  const runIds = new Set(runEvidence.runs.map(run => run.id));
  for (const run of runEvidence.runs) {
    if (!['claim-fix-working-tree','gas-redesign-working-tree','dai-compatibility-working-tree'].includes(run.profile)) throw new Error(`Run ${run.id} has the wrong source profile`);
    if (!run.commands.length || run.commands.some(command => command.result !== 'PASS' || !command.summary || !command.log)) throw new Error(`Run ${run.id} lacks concrete passing command evidence`);
  }
  const requirementIds = requirements.map(requirement => requirement.id);
  if (new Set(requirementIds).size !== requirementIds.length) throw new Error('Duplicate requirement IDs');
  for (const requirement of requirements) {
    validateRule(requirement.rule);
    for (const authority of requirement.authorities) if (!authorities.includes(authority)) throw new Error(`${requirement.id} references unknown authority ${authority}`);
    for (const txId of requirement.transactions) if (!txById.has(txId)) throw new Error(`${requirement.id} references unknown transaction ${txId}`);
    for (const id of requirement.abi) if (!abiById.has(id)) throw new Error(`${requirement.id} references unknown ABI ID ${id}`);
    for (const anchor of [...requirement.ui, ...requirement.tests]) resolveAnchor(anchor);
  }
  for (const card of transactions) {
    validateRule(card.rule);
    for (const name of card.functions) if (!functionByName.has(name)) throw new Error(`${card.id} references missing function ${name}`);
    for (const anchor of [...card.ui, ...card.tests]) resolveAnchor(anchor);
  }
  for (const row of inventory) {
    if (!row.requirements.length) throw new Error(`Orphan ABI entry: ${row.id}`);
    for (const requirement of row.requirements) if (!requirementIds.includes(requirement)) throw new Error(`${row.id} references missing ${requirement}`);
    for (const txId of row.transactions) if (!txById.has(txId)) throw new Error(`${row.id} references missing transaction ${txId}`);
    if (row.kind === 'event' && row.id !== 'ABI:V:Transfer(address,address,uint256)' && !row.emitSites.length) throw new Error(`No emit site mapped for ${row.id}`);
  }
  for (const [id, anchor] of Object.entries(authorityAnchors)) {
    const [file, range] = anchor.split('#');
    if (!existsSync(path.resolve(root,file))) throw new Error(`Authority ${id} has missing source ${file}`);
    const match = range?.match(/^L(\d+)-L(\d+)$/);
    if (match && (Number(match[1]) < 1 || Number(match[2]) > lines(file).length)) throw new Error(`Authority ${id} has broken anchor`);
  }
  const findingsDoc = read('docs/spec/FINDINGS.md');
  const pilot = read('docs/spec/traceability/pilot.yaml');
  for (const block of pilot.split(/^- id: /m).slice(1)) {
    const id = block.split('\n')[0].trim();
    if (!txById.has(id)) throw new Error(`Pilot references unknown transaction ${id}`);
    const findings = (block.match(/^  findings: \[(.*)\]$/m)?.[1] || '').split(',').map(value => value.trim()).filter(Boolean);
    for (const finding of findings) if (!new RegExp(`\\| ${finding} \\|`).test(findingsDoc)) throw new Error(`${id} references missing ${finding}`);
    const rule = block.match(/^    rule: (.+)$/m)?.[1]; if (rule) validateRule(rule);
    const run = block.match(/^  run: (.+)$/m)?.[1]; if (!run || !runIds.has(run)) throw new Error(`${id} references missing run ${run || '(none)'}`);
    const auth = block.match(/^    authority: \[(.*)\]$/m)?.[1] || '';
    for (const authority of auth.split(',').map(value => value.trim()).filter(Boolean)) if (!authorities.includes(authority) && !requirementById.has(authority)) throw new Error(`${id} references unknown authority ${authority}`);
  }
  const baseline = '93fc108e5df1d1a973a13c661fdbdc69906ecb66';
  git('cat-file','-e',`${baseline}^{commit}`);
  if (git('rev-parse','HEAD') !== baseline) throw new Error(`Deploy HEAD changed from reviewed baseline ${baseline}`);
  const baselineAbi = execFileSync('git', ['show',`${baseline}:web/src/abi.ts`], { cwd: root, encoding:'utf8' });
  const manifest = JSON.parse(read('deployments/31337/Local-Bootstrap-70.manifest.json'));
  if (manifest.abiSha256 !== sha(baselineAbi)) throw new Error('Baseline manifest ABI hash does not match the pinned Git tree');
}
validateGraph();
function listFiles(dir: string): string[] {
  if (!existsSync(path.resolve(root,dir))) return [];
  return readdirSync(path.resolve(root,dir), { withFileTypes:true }).flatMap(entry => entry.isDirectory() ? listFiles(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]);
}
const identityFiles = [...new Set(['contracts/TandaPay.sol','src/kernel.ts','foundry.toml','package-lock.json','docs/TANDAPAY-COMPLETE-SPECIFICATION.md','tools/spec-trace-check.ts',...listFiles('web/src'),...listFiles('test'),...listFiles('docs/spec')])]
  .filter(file => !['docs/spec/TRACEABILITY.md','docs/spec/ERRORS.md','docs/spec/INTENDED-VS-BUILT.md','docs/spec/SOURCE-IDENTITY.json','docs/spec/traceability/abi-inventory.json'].includes(file)).sort();
const treeSha256 = sha(identityFiles.map(file => `${file}\0${sha(read(file))}`).join('\n'));
const sourceIdentity = { profile:'dai-compatibility-working-tree', kind:'uncommitted-working-tree', head:git('rev-parse','HEAD'), origin:git('remote','get-url','origin'), dirty:true, abiArtifact:artifactPath, abiSha256, treeSha256, files:identityFiles.map(file => ({path:file,sha256:sha(read(file))})), deployment:'none; baseline receipts do not transfer' };
const identityPath = 'docs/spec/SOURCE-IDENTITY.json';
const communityEvents = abi.filter(item => item.type === 'event').length;
const externalEvents = 1;
const counts = { functions:abi.filter(item => item.type === 'function').length, errors:abi.filter(item => item.type === 'error').length, communityEvents, events:communityEvents + externalEvents, constructors:abi.filter(item => item.type === 'constructor').length, receive:abi.filter(item => item.type === 'receive').length, fallback:abi.filter(item => item.type === 'fallback').length };
const traceDoc = [
  '# Traceability','','Generated by `tools/spec-trace-check.ts`. Structural completeness is separate from semantic conformance, test coverage and deployment binding.','',
  '## Source profile','',`- Profile: \`${sourceIdentity.profile}\``,`- HEAD: \`${sourceIdentity.head}\` (dirty working tree)`,`- ABI SHA-256: \`${abiSha256}\``,`- Tree SHA-256: \`${treeSha256}\``,'- Deployment: none for this DAI/18-decimal profile. Historical six-decimal baseline receipts do not transfer.','',
  '## Requirement graph','',`- Requirements: ${requirements.length}`,`- Transaction cards: ${transactions.length} (including retired IDs and AP01)`,`- Functions: ${counts.functions}`,`- Errors: ${counts.errors}`,`- Community ABI events: ${counts.communityEvents}`,`- External ERC-20 events: ${externalEvents}`,`- Constructor/receive/fallback: ${counts.constructors}/${counts.receive}/${counts.fallback}`,'',
  '| Requirement | Title | Rule | Transactions | ABI entries | UI anchors | Test anchors | Conformance | Coverage |','| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...requirements.map(requirement => `| ${requirement.id} | ${requirement.title.replaceAll('|','/')} | ${requirement.rule} | ${requirement.transactions.join(', ') || '—'} | ${requirement.abi.length} | ${requirement.ui.length} | ${requirement.tests.length} | ${requirement.conformance} | ${requirement.coverage} |`),'',
  '## Disposition','','Structural graph, anchors, ABI details and pinned baseline identity are checked. Semantic conformance remains `NOT_REVIEWED` unless a cited human review establishes otherwise. A passing test run is recorded separately in `SOURCE-IDENTITY.json` and the completion report; it is not a deployment certificate.','',
].join('\n');
const errorDoc = [
  '# Error reference','','Generated from the compiled working-tree ABI and Solidity raise sites. Inputs, calls, guards and diagnostics are structural mappings; they do not prove semantic conformance.','',
  '| Error | Inputs | Raising calls | Transaction cards | Diagnostic check |','| --- | --- | --- | --- | --- |',
  ...inventory.filter(row => row.kind === 'error').map(row => `| \`${row.signature}\` | ${row.inputs.map(input => `${input.type}${input.name ? ` ${input.name}` : ''}`).join(', ') || 'none'} | ${row.raiseSites.map(anchor => `\`${anchor}\``).join('<br>') || 'Declared; no raising call in current source'} | ${row.transactions.join(', ')} | Inspect the linked guard and transaction reads; reconcile caller, state, window, nonce and token delta before retrying. |`),'',
  '## Non-ABI failure classes','','| Failure | First checks |','| --- | --- |','| `Error(string)` | Read exact message and compare with current state. |','| `Panic(uint256)` | Preserve trace; inspect arithmetic/assertion. |','| Empty/undecodable revert | Chain/address/code/linking/RPC/out-of-gas. |','| Out of gas | Estimate and use bounded steps. |','| Allowance/transfer failure | Balance, allowance, token mode and delta. |','| Wallet rejection | No submission; re-read before retry. |','| Wrong chain | Verify chain/community/token. |','| RPC/transport failure | Retry read-only; do not assume submission failed. |','| Stale indexer | Refresh direct RPC. |','',
].join('\n');
const cardsDoc = [
  '# Intended versus built — transaction cards','','Generated by `tools/spec-trace-check.ts`. Baseline is `93fc108`; `dai-compatibility-working-tree` is not deployed. Each card separates intended rule, observed surface and evidence.','',
  ...transactions.flatMap(card => [
    `## ${card.id} ${card.title}`,'',`- **Intended rule:** ${card.rule}`,`- **Signer/caller:** ${card.signer}`,`- **Canonical functions:** ${card.functions.length ? card.functions.map(name => `${name}(${(abi.find(item => item.type === 'function' && item.name === name)?.inputs || []).map(typeOf).join(',')})`).join(', ') : 'none (retired or time-triggered)'}`,`- **Ordered guards:** ${card.guards.join(' → ')}`,`- **Reads/stale checks:** ${card.reads.join(', ') || 'none'}`,`- **Fund path:** ${card.fundPath}`,`- **UI:** ${card.ui.map(resolveAnchor).join(', ') || 'none'}`,`- **Assertions/evidence:** ${card.tests.map(resolveAnchor).join(', ') || 'none'} — ${card.assertion}`,`- **Diagnostics:** ${card.diagnostics.join(' ')}`,`- **Conformance:** NOT_REVIEWED (structural card only)`,'',
  ]),
  '## Outbound fund paths','','| Path | Source | Authorizing rule | Failure |','| --- | --- | --- | --- |','| Premium pull | Member wallet | A06 / ACC-02–04 | False/revert/short delta reverts all |','| Refund withdrawal | Refund liability Q | A19 / TIME-04 | Whole withdrawal reverts |','| Claim payout | Live/terminal claim liability L | A20 / CLM-05 | Only the entitled claimant pull reverts |','| Defector push | Defector-owned U/S/Q | A13 / GP-10 | Whole defect reverts |','| Secretary injection | Secretary wallet | A16 / GP-09 | Exact residual only; whole cure reverts |','','No other outbound fund path is authorized. Direct token transfers are stranded `X`.','',
].join('\n');
const inventoryDoc = JSON.stringify({ profile:sourceIdentity.profile, abiSha256, counts, inventory }, null, 2) + '\n';
function selfTest() {
  const failures: Array<[string, () => void]> = [
    ['broken authority ID', () => { if (authorities.includes('GP-99')) return; throw new Error('unknown authority accepted'); }],
    ['broken heading fragment', () => validateRule('docs/TANDAPAY-COMPLETE-SPECIFICATION.md#definitely-not-a-heading')],
    ['broken code anchor', () => resolveAnchor({file:'contracts/TandaPay.sol',line:999999})],
    ['broken ABI ID', () => { if (!abiById.has('ABI:F:doesNotExist()')) throw new Error('unknown ABI accepted'); }],
    ['broken pinned commit', () => execFileSync('git', ['cat-file','-e',`${'0'.repeat(40)}^{commit}`], { cwd:root, stdio:'ignore' })],
  ];
  for (const [label, check] of failures) {
    let failed = false;
    try { check(); } catch { failed = true; }
    if (!failed) throw new Error(`Negative traceability check did not fail: ${label}`);
  }
}
if (process.argv.includes('--self-test')) selfTest();
const outputs: Record<string,string> = {
  'docs/spec/TRACEABILITY.md':traceDoc,
  'docs/spec/ERRORS.md':errorDoc,
  'docs/spec/INTENDED-VS-BUILT.md':cardsDoc,
  'docs/spec/traceability/abi-inventory.json':inventoryDoc,
  'docs/spec/SOURCE-IDENTITY.json':JSON.stringify(sourceIdentity,null,2) + '\n',
};
if (process.argv.includes('--write')) for (const [file, content] of Object.entries(outputs)) writeFileSync(path.resolve(root,file),content);
else for (const [file, content] of Object.entries(outputs)) if (!existsSync(path.resolve(root,file)) || read(file) !== content) throw new Error(`${file} is stale; run with --write`);
console.log(`Spec trace check PASS: ${requirements.length} requirements, ${transactions.length} transaction cards, ${counts.functions} functions, ${counts.errors} errors, ${counts.communityEvents} community events + ${externalEvents} external event; semantic conformance NOT_REVIEWED.`);
