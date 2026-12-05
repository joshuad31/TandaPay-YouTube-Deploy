export type MonthConfig = {
  year: number;
  month: number;
  stage1Start: number;
  start: number;
  end: number;
  stage3End: number;
};

const formatter = (timeZone: string) => new Intl.DateTimeFormat('en-US', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function localMidnightUtc(timeZone: string, year: number, month: number, day: number): number {
  const format = formatter(timeZone);
  const targetAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  let guess = targetAsUtc;
  for (let i = 0; i < 5; i++) {
    const parts = Object.fromEntries(format.formatToParts(new Date(guess)).map(part => [part.type, part.value]));
    const representedAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    const correction = targetAsUtc - representedAsUtc;
    guess += correction;
    if (correction === 0) break;
  }
  return Math.floor(guess / 1000);
}

export type TimeZoneRule = {
  standardOffset: number;
  daylightOffset: number;
  hasDST: boolean;
  startMonth: number;
  startWeek: number;
  startWeekday: number;
  startTime: number;
  endMonth: number;
  endWeek: number;
  endWeekday: number;
  endTime: number;
};

function offsetSeconds(timeZone: string, at: Date) {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(at).map(part => [part.type, part.value]));
  const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return (represented - Math.floor(at.getTime() / 1000) * 1000) / 1000;
}

type Transition = { at: number; before: number; after: number };

function transitionsForYear(timeZone: string, year: number): Transition[] {
  const start = Date.UTC(year, 0, 1) / 1000;
  const end = Date.UTC(year + 1, 0, 1) / 1000;
  const step = 6 * 3600;
  const transitions: Transition[] = [];
  let previousTime = start;
  let previousOffset = offsetSeconds(timeZone, new Date(start * 1000));
  for (let at = start + step; at <= end; at += step) {
    const offset = offsetSeconds(timeZone, new Date(at * 1000));
    if (offset === previousOffset) continue;
    let low = previousTime; let high = at;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (offsetSeconds(timeZone, new Date(middle * 1000)) === previousOffset) low = middle;
      else high = middle;
    }
    transitions.push({ at: high, before: previousOffset, after: offset });
    previousOffset = offset;
    previousTime = at;
  }
  return transitions;
}

function transitionFields(transition: Transition) {
  const local = new Date((transition.at + transition.before) * 1000);
  const day = local.getUTCDate();
  return {
    month: local.getUTCMonth() + 1,
    week: Math.ceil(day / 7),
    weekday: local.getUTCDay(),
    time: local.getUTCHours() * 3600 + local.getUTCMinutes() * 60 + local.getUTCSeconds(),
  };
}

/**
 * Capture the IANA zone's stable future recurring rule. Fixed-offset zones and
 * conventional positive-DST rules are supported. A rule is established at A01
 * and cannot be changed by calendar append callers.
 */
export function calendarRuleForTimeZone(timeZone: string): TimeZoneRule {
  formatter(timeZone);
  const first = transitionsForYear(timeZone, 2026);
  const second = transitionsForYear(timeZone, 2027);
  if (first.length === 0 && second.length === 0) {
    const standardOffset = offsetSeconds(timeZone, new Date(Date.UTC(2026, 0, 1)));
    if (offsetSeconds(timeZone, new Date(Date.UTC(2026, 6, 1))) !== standardOffset) throw new Error(`Unsupported non-recurring timezone rule: ${timeZone}`);
    return { standardOffset, daylightOffset: standardOffset, hasDST: false, startMonth: 0, startWeek: 0, startWeekday: 0, startTime: 0, endMonth: 0, endWeek: 0, endWeekday: 0, endTime: 0 };
  }
  if (first.length !== 2 || second.length !== 2) throw new Error(`Timezone must have exactly two recurring transitions: ${timeZone}`);
  const startA = first.find(item => item.after > item.before)!;
  const endA = first.find(item => item.after < item.before)!;
  const startB = second.find(item => item.after > item.before)!;
  const endB = second.find(item => item.after < item.before)!;
  if (startA.before !== endA.after || startA.after !== endA.before || startA.before !== startB.before || startA.after !== startB.after || endA.before !== endB.before || endA.after !== endB.after) throw new Error(`Timezone transition offsets are not stable: ${timeZone}`);
  const start = transitionFields(startA); const end = transitionFields(endA);
  const startNext = transitionFields(startB); const endNext = transitionFields(endB);
  if (JSON.stringify(start) !== JSON.stringify(startNext) || JSON.stringify(end) !== JSON.stringify(endNext)) throw new Error(`Timezone transition rule is not a stable recurring rule: ${timeZone}`);
  return {
    standardOffset: startA.before, daylightOffset: startA.after, hasDST: true,
    startMonth: start.month, startWeek: start.week, startWeekday: start.weekday, startTime: start.time,
    endMonth: end.month, endWeek: end.week, endWeekday: end.weekday, endTime: end.time,
  };
}

/** Emit exact local-midnight boundaries for contiguous calendar months. */
export function generateCalendar(timeZone: string, fromYear: number, fromMonth: number, count = 24): MonthConfig[] {
  // Validate the IANA zone before doing any date math.
  formatter(timeZone);
  if (!Number.isInteger(fromYear) || fromYear < 1 || fromYear > 9999 || !Number.isInteger(fromMonth) || fromMonth < 1 || fromMonth > 12 || !Number.isInteger(count) || count < 1) {
    throw new Error('Invalid calendar range');
  }
  const result: MonthConfig[] = [];
  let year = fromYear; let month = fromMonth;
  for (let i = 0; i < count; i++) {
    const start = localMidnightUtc(timeZone, year, month, 1);
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const end = localMidnightUtc(timeZone, nextYear, nextMonth, 1);
    const stage1Date = new Date(Date.UTC(year, month - 1, 1 - 3));
    const stage3Date = new Date(Date.UTC(nextYear, nextMonth - 1, 1 + 3));
    result.push({
      year, month,
      stage1Start: localMidnightUtc(timeZone, stage1Date.getUTCFullYear(), stage1Date.getUTCMonth() + 1, stage1Date.getUTCDate()),
      start, end,
      stage3End: localMidnightUtc(timeZone, stage3Date.getUTCFullYear(), stage3Date.getUTCMonth() + 1, stage3Date.getUTCDate()),
    });
    year = nextYear; month = nextMonth;
  }
  return result;
}
