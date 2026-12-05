import { encodeAbiParameters, keccak256, stringToHex, type Address } from 'viem';

export type MonthConfig = { year: number; month: number; stage1Start: number; start: number; end: number; stage3End: number };
export type TimeZoneRule = { standardOffset: number; daylightOffset: number; hasDST: boolean; startMonth: number; startWeek: number; startWeekday: number; startTime: number; endMonth: number; endWeek: number; endWeekday: number; endTime: number };
export type InitializeConfig = {
  charterHash: `0x${string}`; timeZone: string; initialCR: string; secretary: Address; advocate: Address;
  successors: number[]; members: { key: Address; subgroupId: number; joiningPledgeHash: `0x${string}` }[];
  subgroups: { leaderMemberId: number; metadataHash: `0x${string}` }[];
  calendar: MonthConfig[]; initialMonthIndex: number; timeZoneRule: TimeZoneRule;
};
export type BootstrapPage = { section: number; globalPageIndex: number; records: `0x${string}` };

const monthComponents = [
  { name: 'year', type: 'uint16' }, { name: 'month', type: 'uint8' },
  { name: 'stage1Start', type: 'uint64' }, { name: 'start', type: 'uint64' },
  { name: 'end', type: 'uint64' }, { name: 'stage3End', type: 'uint64' },
] as const;
const ruleComponents = [
  { name: 'standardOffset', type: 'int32' }, { name: 'daylightOffset', type: 'int32' }, { name: 'hasDST', type: 'bool' },
  { name: 'startMonth', type: 'uint8' }, { name: 'startWeek', type: 'uint8' }, { name: 'startWeekday', type: 'uint8' }, { name: 'startTime', type: 'uint32' },
  { name: 'endMonth', type: 'uint8' }, { name: 'endWeek', type: 'uint8' }, { name: 'endWeekday', type: 'uint8' }, { name: 'endTime', type: 'uint32' },
] as const;
const memberComponents = [
  { name: 'key', type: 'address' }, { name: 'subgroupId', type: 'uint256' }, { name: 'joiningPledgeHash', type: 'bytes32' },
] as const;
const subgroupComponents = [
  { name: 'leaderMemberId', type: 'uint256' }, { name: 'metadataHash', type: 'bytes32' },
] as const;
export const initializeConfigComponents = [
  { name: 'charterHash', type: 'bytes32' }, { name: 'timeZone', type: 'string' }, { name: 'initialCR', type: 'uint256' },
  { name: 'secretary', type: 'address' }, { name: 'advocate', type: 'address' },
  { name: 'successors', type: 'uint256[]' }, { name: 'members', type: 'tuple[]', components: memberComponents },
  { name: 'subgroups', type: 'tuple[]', components: subgroupComponents },
  { name: 'calendar', type: 'tuple[]', components: monthComponents }, { name: 'initialMonthIndex', type: 'uint256' },
  { name: 'timeZoneRule', type: 'tuple', components: ruleComponents },
] as const;

const BOOTSTRAP_V1 = keccak256(stringToHex('TANDAPAY_BOOTSTRAP_V1'));
const PAGE_V1 = keccak256(stringToHex('TANDAPAY_BOOTSTRAP_PAGE_V1'));
export const toAbiInitializeConfig = (cfg: InitializeConfig) => ({
  charterHash: cfg.charterHash, timeZone: cfg.timeZone, initialCR: BigInt(cfg.initialCR), secretary: cfg.secretary, advocate: cfg.advocate,
  successors: cfg.successors.map(BigInt),
  members: cfg.members.map(member => ({ key: member.key, subgroupId: BigInt(member.subgroupId), joiningPledgeHash: member.joiningPledgeHash })),
  subgroups: cfg.subgroups.map(group => ({ leaderMemberId: BigInt(group.leaderMemberId), metadataHash: group.metadataHash })),
  calendar: cfg.calendar.map(month => ({ year: month.year, month: month.month, stage1Start: BigInt(month.stage1Start), start: BigInt(month.start), end: BigInt(month.end), stage3End: BigInt(month.stage3End) })),
  initialMonthIndex: BigInt(cfg.initialMonthIndex),
  timeZoneRule: { standardOffset: cfg.timeZoneRule.standardOffset, daylightOffset: cfg.timeZoneRule.daylightOffset, hasDST: cfg.timeZoneRule.hasDST, startMonth: cfg.timeZoneRule.startMonth, startWeek: cfg.timeZoneRule.startWeek, startWeekday: cfg.timeZoneRule.startWeekday, startTime: BigInt(cfg.timeZoneRule.startTime), endMonth: cfg.timeZoneRule.endMonth, endWeek: cfg.timeZoneRule.endWeek, endWeekday: cfg.timeZoneRule.endWeekday, endTime: BigInt(cfg.timeZoneRule.endTime) } as any,
});
const encodedConfig = (cfg: InitializeConfig) => encodeAbiParameters([{ type: 'tuple', components: initializeConfigComponents }], [toAbiInitializeConfig(cfg)]);

export function computeBootstrapDigest(input: { chainId: number; communityAddress: Address; tokenAddress: Address; deployerAgent: Address; communityId: `0x${string}`; charterHash: `0x${string}`; timeZone: string; config: InitializeConfig }): `0x${string}` {
  const domain = keccak256(encodeAbiParameters(
    [{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }, { type: 'address' }, { type: 'address' }, { type: 'bytes32' }, { type: 'bytes32' }],
    [BOOTSTRAP_V1, BigInt(input.chainId), input.communityAddress, input.communityId, input.tokenAddress, input.deployerAgent, input.charterHash, keccak256(stringToHex(input.timeZone))],
  ));
  return keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }], [domain, keccak256(encodedConfig(input.config))]));
}

export function buildBootstrapPages(config: InitializeConfig, digest: `0x${string}`): BootstrapPage[] {
  const pages: BootstrapPage[] = [];
  const add = (section: number, first: number, records: unknown[], components: readonly any[]) => {
    const index = pages.length;
    const encoded = encodeAbiParameters([{ type: 'tuple[]', components }], [records as any[]]);
    pages.push({ section, globalPageIndex: index, records: encoded });
  };
  for (let first = 0; first < config.calendar.length; first += 4) add(0, first, config.calendar.slice(first, first + 4), monthComponents);
  for (let first = 0; first < config.subgroups.length; first += 4) add(1, first, config.subgroups.slice(first, first + 4), subgroupComponents);
  for (let first = 0; first < config.members.length; first += 4) add(2, first, config.members.slice(first, first + 4), memberComponents);
  for (let first = 0; first < config.successors.length; first += 8) {
    const index = pages.length;
    pages.push({ section: 3, globalPageIndex: index, records: encodeAbiParameters([{ type: 'uint256[]' }], [config.successors.slice(first, first + 8).map(BigInt)]) });
  }
  // Touch the digest so callers cannot accidentally build pages for another commitment.
  if (digest === '0x0000000000000000000000000000000000000000000000000000000000000000') throw new Error('Zero bootstrap digest');
  return pages;
}

export function bootstrapPageHash(digest: `0x${string}`, page: BootstrapPage, first: number, count: number): `0x${string}` {
  return keccak256(encodeAbiParameters(
    [{ type: 'bytes32' }, { type: 'bytes32' }, { type: 'uint8' }, { type: 'uint32' }, { type: 'uint32' }, { type: 'uint32' }, { type: 'bytes32' }],
    [PAGE_V1, digest, page.section, page.globalPageIndex, first, count, keccak256(page.records)],
  ));
}
