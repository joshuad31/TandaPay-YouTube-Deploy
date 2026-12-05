import { describe, expect, it } from 'vitest';
import { calendarRuleForTimeZone, generateCalendar } from '../../tools/calendar';

describe('IANA calendar generator', () => {
  it('captures immutable Chicago and UTC rules for on-chain exact append validation', () => {
    expect(calendarRuleForTimeZone('UTC')).toMatchObject({ standardOffset: 0, daylightOffset: 0, hasDST: false });
    expect(calendarRuleForTimeZone('America/Chicago')).toEqual({
      standardOffset: -21600, daylightOffset: -18000, hasDST: true,
      startMonth: 3, startWeek: 2, startWeekday: 0, startTime: 7200,
      endMonth: 11, endWeek: 1, endWeekday: 0, endTime: 7200,
    });
  });
  it('encodes Chicago DST with 71-hour Stage 1 and 73-hour Stage 3 windows', () => {
    const [march, april] = generateCalendar('America/Chicago', 2027, 3, 2);
    expect(march.start).toBe(1_803_880_800); // 2027-03-01T06:00:00Z
    expect(april.start).toBe(1_806_555_600); // 2027-04-01T05:00:00Z
    expect(april.start - march.end).toBe(0);
    expect(march.end - march.start).toBe(31 * 86400 - 3600);
    expect(april.stage3End - april.end).toBe(72 * 3600);
  });

  it('handles leap February, 30/31-day months and year rollover', () => {
    const calendar = generateCalendar('UTC', 2028, 2, 3);
    expect(calendar[0].end - calendar[0].start).toBe(29 * 86400);
    expect(calendar[1].end - calendar[1].start).toBe(31 * 86400);
    expect(calendar[2].year).toBe(2028);
    expect(calendar[2].month).toBe(4);
    const rollover = generateCalendar('UTC', 2027, 12, 2);
    expect(rollover[1].year).toBe(2028);
    expect(rollover[1].month).toBe(1);
    expect(rollover[1].start).toBe(rollover[0].end);
  });

  it('keeps three local dates rather than assuming 72 elapsed hours', () => {
    const [november, december] = generateCalendar('America/Chicago', 2026, 11, 2);
    expect(december.start - november.end).toBe(0);
    expect(november.start - november.stage1Start).toBe(72 * 3600);
    expect(december.start - december.stage1Start).toBe(72 * 3600);
    expect(december.stage3End - december.end).toBe(72 * 3600);
  });
});
