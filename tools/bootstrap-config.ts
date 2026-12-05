import { calendarRuleForTimeZone, generateCalendar } from './calendar';

export function currentMonth(timeZone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric' }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month) };
}

export function buildInitializeConfig(config: any) {
  const month = currentMonth(config.timeZone);
  const calendar = generateCalendar(config.timeZone, month.year, month.month, 24);
  return {
    charterHash: config.charterHash, timeZone: config.timeZone,
    initialCR: config.initialCR, secretary: config.secretary, advocate: config.advocate, successors: config.successorMemberIds,
    members: config.initialMembers, subgroups: config.initialSubgroups, calendar, initialMonthIndex: calendar[0].year * 12 + calendar[0].month - 1,
    memberKeys: config.initialMembers.map((member: any) => member.key),
    memberSubgroups: config.initialMembers.map((member: any) => member.subgroupId),
    memberPledges: config.initialMembers.map((member: any) => member.joiningPledgeHash),
    subgroupLeaders: config.initialSubgroups.map((group: any) => group.leaderMemberId),
    subgroupMetadata: config.initialSubgroups.map((group: any) => group.metadataHash),
    calendarYears: calendar.map((entry: any) => entry.year), calendarMonths: calendar.map((entry: any) => entry.month),
    calendarStage1Starts: calendar.map((entry: any) => entry.stage1Start), calendarStarts: calendar.map((entry: any) => entry.start),
    calendarEnds: calendar.map((entry: any) => entry.end), calendarStage3Ends: calendar.map((entry: any) => entry.stage3End),
    timeZoneRule: calendarRuleForTimeZone(config.timeZone),
  };
}
