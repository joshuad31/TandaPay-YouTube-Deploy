import { describe, expect, it } from 'vitest';
import { admittedForIncident, claimFundingPeriodForFiling, claimWhitelistAgeWarning, periodIdForTimestamp } from './claims';

describe('claim timing helpers', () => {
  it('derives the absolute period ID in the community timezone', () => {
    expect(periodIdForTimestamp(Date.parse('2027-04-01T00:00:00Z') / 1000, 'UTC')).toBe(2027 * 12 + 4);
  });
  it('projects post-day-15 filings into the next whitelist period across month and year boundaries', () => {
    expect(claimFundingPeriodForFiling('STAGE_2A', 2027 * 12 + 4)).toBe(2027 * 12 + 4);
    expect(claimFundingPeriodForFiling('STAGE_2B', 2027 * 12 + 4)).toBe(2027 * 12 + 5);
    expect(claimFundingPeriodForFiling('STAGE_3', 2027 * 12 + 12)).toBe(2028 * 12 + 1);
  });
  it('flags whitelisting just over 36 days but not exactly 36 days', () => {
    const incident = Date.parse('2027-03-01T00:00:00Z') / 1000;
    expect(claimWhitelistAgeWarning(incident, incident + 36 * 86400)).toBeNull();
    expect(claimWhitelistAgeWarning(incident, incident + 36 * 86400 + 1)).toMatch(/36-day/);
  });
  it('requires completed admission no later than the incident', () => {
    const incident = Date.parse('2027-03-10T00:00:00Z');
    expect(admittedForIncident('2027-03-09T23:59:59Z', incident / 1000)).toBe(true);
    expect(admittedForIncident('2027-03-10T00:00:01Z', incident / 1000)).toBe(false);
    expect(admittedForIncident(undefined, incident / 1000)).toBe(false);
  });
});
