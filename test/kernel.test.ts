// HISTORICAL TP-P0.2 EXPERIMENTAL KERNEL — not current protocol evidence.
import { describe, expect, it } from "vitest";
import { accountNames, applyEvent, DEFAULT_PROFILE, replay, TandaPayKernel, type KernelConfig } from "../src";
import { assertConservation, balance } from "../src/ledger";

const DAY = 86_400n;
const PERIOD = 36n * DAY;
const START = 1_700_000_000n;

function config(): KernelConfig {
  const members = Array.from({ length: 12 }, (_, index) => ({ id: `m${index.toString().padStart(2, "0")}`, subgroupId: `g${Math.floor(index / 4)}` }));
  const subgroups = Array.from({ length: 3 }, (_, index) => ({ id: `g${index}`, memberIds: members.slice(index * 4, index * 4 + 4).map((member) => member.id) }));
  return {
    profile: DEFAULT_PROFILE,
    coverage: 180n,
    createdAt: START,
    members,
    subgroups,
    charter: {
      id: "charter-demo",
      version: "1.0.0",
      coverageCriteria: "Synthetic test claim",
      burdenOfProof: "preponderance",
      evidenceRules: ["packet-bound"],
      rolePermissions: ["secretary:whitelist", "member:finalize-or-refuse"],
      subgroupRules: { min: 4, max: 7 },
      fractureThresholdBps: 1200,
      recoveryDays: 90,
      refundRules: "period-close-or-90-day-queue",
      amendmentRules: "new-version",
      privacyRules: "public-actions-private-evidence",
      appealCorrectionRules: "fork-only",
    },
  };
}

function activeKernel(): TandaPayKernel {
  const kernel = new TandaPayKernel(config());
  kernel.activate(START);
  return kernel;
}

function openClaim(kernel: TandaPayKernel, claimId = "claim-1"): void {
  kernel.submitClaim(START + 1n, claimId, "packet-1", "1", "m00", kernel.state.coverage);
  kernel.whitelist(START + 2n, claimId);
  kernel.openAction(START + 3n, claimId);
}

function finalizeAll(kernel: TandaPayKernel, claimId = "claim-1", refusers: string[] = [], at = START + 4n): void {
  const eligible = kernel.state.claims[claimId]?.eligibleMemberIds ?? Object.keys(kernel.state.members).sort();
  for (const member of [...eligible].sort()) {
    kernel.act(at, claimId, member, refusers.includes(member) ? "REFUSE" : "FINALIZE");
  }
}

describe("TP-P0.2 executable kernel", () => {
  it("funds an all-finalize claim and refunds unused overpayment at period close", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel);
    kernel.closeAction(START + 5n, "claim-1");
    expect(kernel.state.claims["claim-1"]?.state).toBe("FUNDED");
    expect(balance(kernel.state.ledger, "external:claimant:claim-1")).toBe(180n);
    kernel.closePeriod(START + PERIOD);
    for (const member of Object.keys(kernel.state.members)) {
      expect(balance(kernel.state.ledger, accountNames(member).wallet)).toBe(5n);
      expect(balance(kernel.state.ledger, accountNames(member).premium)).toBe(0n);
      expect(balance(kernel.state.ledger, accountNames(member).overpayment)).toBe(0n);
      expect(balance(kernel.state.ledger, accountNames(member).savings)).toBe(18n);
    }
    assertConservation(kernel.state.ledger);
  });

  it("absorbs one refusal with subgroup overpayment without fracture", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    expect(kernel.state.claims["claim-1"]?.state).toBe("FUNDED");
    expect(kernel.state.status).toBe("ACTIVE");
    expect(kernel.state.members.m11?.status).toBe("REFUSED");
    expect(balance(kernel.state.ledger, "external:claimant:claim-1")).toBe(180n);
    assertConservation(kernel.state.ledger);
  });

  it("fractures at the refusal threshold and queues refunds", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m10", "m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    expect(kernel.state.status).toBe("FRACTURED");
    expect(kernel.state.claims["claim-1"]?.state).toBe("FUNDED");
    kernel.closePeriod(START + PERIOD);
    expect(Object.values(kernel.state.refunds).every((refund) => !refund.paid)).toBe(true);
    kernel.processRefunds(START + 90n * DAY + 5n);
    expect(kernel.state.status).toBe("ACTIVE");
    expect(Object.values(kernel.state.refunds).every((refund) => refund.paid)).toBe(true);
    assertConservation(kernel.state.ledger);
  });

  it("marks an uncovered claim unpaid and never partially pays", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m04", "m05", "m06", "m07", "m08", "m09", "m10", "m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    expect(kernel.state.claims["claim-1"]?.state).toBe("UNPAID");
    expect(kernel.state.status).toBe("TERMINATED_SHORTFALL");
    expect(balance(kernel.state.ledger, "external:claimant:claim-1")).toBe(0n);
    expect(kernel.state.claims["claim-1"]?.shortfall).toBeGreaterThan(0n);
    assertConservation(kernel.state.ledger);
  });

  it("rejects duplicate member actions", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    kernel.act(START + 4n, "claim-1", "m00", "FINALIZE");
    expect(() => kernel.act(START + 4n, "claim-1", "m00", "REFUSE")).toThrow(/already acted/);
  });

  it("does not silently pay after a timeout", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    for (const member of Object.keys(kernel.state.members).sort().slice(0, 11)) kernel.act(START + 4n, "claim-1", member, "FINALIZE");
    kernel.closeAction(START + 5n, "claim-1");
    expect(kernel.state.claims["claim-1"]?.state).toBe("TIMEOUT_REVIEW");
    expect(balance(kernel.state.ledger, "external:claimant:claim-1")).toBe(0n);
  });

  it("forks a correction without rewriting the original claim", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    kernel.forkClaim(START + 5n, "claim-1", "claim-2", "packet-1", "2", "corrected evidence");
    expect(kernel.state.claims["claim-1"]?.state).toBe("SUPERSEDED");
    expect(kernel.state.claims["claim-1"]?.packetVersion).toBe("1");
    expect(kernel.state.claims["claim-2"]?.packetVersion).toBe("2");
    expect(kernel.state.claims["claim-2"]?.state).toBe("SUBMITTED");
  });

  it("replays to an identical state and emits a stable attestation root", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    const replayed = replay(kernel.initial, kernel.events);
    expect(replayed).toEqual(kernel.state);
    expect(kernel.attestation().eventRoot).toMatch(/^[0-9a-f]{64}$/);
  });

  it("uses each member's subgroup size for overpayment", () => {
    const base = config();
    base.coverage = 780n;
    base.members = Array.from({ length: 13 }, (_, index) => ({ id: `m${index.toString().padStart(2, "0")}`, subgroupId: index < 4 ? "g0" : index < 8 ? "g1" : "g2" }));
    base.subgroups = [
      { id: "g0", memberIds: base.members.slice(0, 4).map((member) => member.id) },
      { id: "g1", memberIds: base.members.slice(4, 8).map((member) => member.id) },
      { id: "g2", memberIds: base.members.slice(8, 13).map((member) => member.id) },
    ];
    const kernel = new TandaPayKernel(base);
    kernel.activate(START);
    expect(kernel.state.members.m00?.overpayment).toBe(20n);
    expect(kernel.state.members.m08?.overpayment).toBe(15n);
    expect(balance(kernel.state.ledger, accountNames("m00").overpayment)).toBe(20n);
    expect(balance(kernel.state.ledger, accountNames("m08").overpayment)).toBe(15n);
  });

  it("opens a new funded period and accepts a subsequent claim", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    kernel.openPeriod(START + PERIOD + 1n);
    kernel.submitClaim(START + PERIOD + 2n, "claim-2", "packet-2", "1", "m01", 180n);
    kernel.whitelist(START + PERIOD + 3n, "claim-2");
    kernel.openAction(START + PERIOD + 4n, "claim-2");
    finalizeAll(kernel, "claim-2", [], START + PERIOD + 4n);
    kernel.closeAction(START + PERIOD + 5n, "claim-2");
    expect(kernel.state.claims["claim-2"]?.state).toBe("FUNDED");
    expect(kernel.state.claims["claim-2"]?.period).toBe(1n);
  });

  it("rejects fork ID collisions and re-forking superseded claims", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    kernel.forkClaim(START + 5n, "claim-1", "claim-2", "packet-1", "2", "correction");
    expect(() => kernel.forkClaim(START + 6n, "claim-1", "claim-2", "packet-1", "3", "collision")).toThrow(/cannot be forked|already exists/);
    kernel.whitelist(START + 7n, "claim-2");
    kernel.openAction(START + 8n, "claim-2");
    finalizeAll(kernel, "claim-2", [], START + 8n);
    kernel.closeAction(START + 9n, "claim-2");
    expect(() => kernel.forkClaim(START + 10n, "claim-1", "claim-2", "packet-1", "3", "collision")).toThrow(/cannot be forked/);
  });

  it("rejects semantically tampered settlement events during replay", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel);
    kernel.closeAction(START + 5n, "claim-1");
    const events = kernel.events;
    const index = events.findIndex((event) => event.type === "claim.funded");
    const prefix = replay(kernel.initial, events.slice(0, index));
    const funded = events[index]!;
    if (funded.type !== "claim.funded") throw new Error("Expected funded event.");
    expect(() => applyEvent(prefix, { ...funded, transfers: [] })).toThrow(/Non-canonical/);
  });

  it("rejects malformed membership topology", () => {
    const malformed = config();
    malformed.members[0]!.subgroupId = "unknown";
    expect(() => new TandaPayKernel(malformed)).toThrow(/topology/);
  });

  it("rejects opening the same period twice", () => {
    const kernel = activeKernel();
    expect(() => kernel.openPeriod(START + 1n)).toThrow(/already open/);
    openClaim(kernel);
    finalizeAll(kernel);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    expect(() => kernel.closePeriod(START + PERIOD + 1n)).toThrow(/not open/);
    kernel.openPeriod(START + PERIOD + 1n);
    expect(() => kernel.openPeriod(START + PERIOD + 2n)).toThrow(/already open/);
  });

  it("rejects reusing a historical claim ID in a later period", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    expect(() => kernel.submitClaim(START + PERIOD + 1n, "claim-2", "packet-2", "1", "m00", 180n)).toThrow(/not open and funded/);
    kernel.openPeriod(START + PERIOD + 1n);
    expect(() => kernel.submitClaim(START + PERIOD + 2n, "claim-1", "packet-2", "1", "m00", 180n)).toThrow(/already exists/);
  });

  it("rejects backward-time and tampered eligibility replay", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    const events = kernel.events;
    expect(() => replay(kernel.initial, [events[0]!, { ...events[1]!, at: START - 1n }])).toThrow(/backwards/);
    const openedIndex = events.findIndex((event) => event.type === "action.opened");
    const prefix = replay(kernel.initial, events.slice(0, openedIndex));
    const opened = events[openedIndex]!;
    if (opened.type !== "action.opened") throw new Error("Expected action.opened.");
    expect(() => applyEvent(prefix, { ...opened, eligibleMemberIds: ["m00"] })).toThrow(/Non-canonical eligible/);
  });

  it("rejects timeout replay when every eligible member acted", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel);
    kernel.closeAction(START + 5n, "claim-1");
    const events = kernel.events;
    const closedIndex = events.findIndex((event) => event.type === "action.closed");
    const prefix = replay(kernel.initial, events.slice(0, closedIndex + 1));
    expect(() => applyEvent(prefix, { type: "claim.timeout", at: START + 6n, claimId: "claim-1" })).toThrow(/complete action set/);
  });

  it("refunds premium and overpayment at the close of an empty period", () => {
    const kernel = activeKernel();
    kernel.closePeriod(START + PERIOD);
    expect(kernel.state.period).toBe(1n);
    expect(kernel.state.periodOpened).toBe(false);
    for (const member of Object.keys(kernel.state.members)) {
      expect(balance(kernel.state.ledger, accountNames(member).wallet)).toBe(20n);
      expect(balance(kernel.state.ledger, accountNames(member).premium)).toBe(0n);
      expect(balance(kernel.state.ledger, accountNames(member).overpayment)).toBe(0n);
      expect(balance(kernel.state.ledger, accountNames(member).savings)).toBe(18n);
    }
    assertConservation(kernel.state.ledger);
  });

  it("rejects a post-exit period when coverage no longer divides across active members", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    expect(() => kernel.openPeriod(START + PERIOD + 1n)).toThrow(/active members/);
  });

  it("funds and settles a post-fracture period using the remaining active membership", () => {
    const kernel = activeKernel();
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m10", "m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    kernel.processRefunds(START + 90n * DAY + 5n);
    kernel.openPeriod(START + 90n * DAY + 6n);
    expect(kernel.state.members.m00?.overpayment).toBe(6n);
    kernel.submitClaim(START + 90n * DAY + 7n, "claim-2", "packet-2", "1", "m00", 180n);
    kernel.whitelist(START + 90n * DAY + 8n, "claim-2");
    kernel.openAction(START + 90n * DAY + 9n, "claim-2");
    finalizeAll(kernel, "claim-2", [], START + 90n * DAY + 10n);
    kernel.closeAction(START + 90n * DAY + 11n, "claim-2");
    expect(kernel.state.claims["claim-2"]?.state).toBe("FUNDED");
    expect(balance(kernel.state.ledger, "external:claimant:claim-2")).toBe(180n);
    assertConservation(kernel.state.ledger);
  });

  it("refunds a post-exit empty period using active-member premiums", () => {
    const postExit = config();
    postExit.coverage = 1980n;
    const kernel = new TandaPayKernel(postExit);
    kernel.activate(START);
    openClaim(kernel);
    finalizeAll(kernel, "claim-1", ["m11"]);
    kernel.closeAction(START + 5n, "claim-1");
    kernel.closePeriod(START + PERIOD);
    kernel.openPeriod(START + PERIOD + 1n);
    expect(kernel.state.members.m00?.overpayment).toBe(60n);
    kernel.closePeriod(START + 2n * PERIOD);
    for (const member of Object.values(kernel.state.members).filter((item) => item.status === "ACTIVE")) {
      expect(balance(kernel.state.ledger, accountNames(member.id).premium)).toBe(0n);
      expect(balance(kernel.state.ledger, accountNames(member.id).overpayment)).toBe(0n);
    }
    assertConservation(kernel.state.ledger);
  });
});
