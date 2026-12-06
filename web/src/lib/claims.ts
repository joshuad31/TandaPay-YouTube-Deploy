export const CLAIM_WHITELIST_MAX_AGE_SECONDS = 36 * 24 * 60 * 60;

export function claimFundingPeriodForFiling(stage: string, currentPeriodId: number): number {
  return stage === 'STAGE_2A' ? currentPeriodId : currentPeriodId + 1;
}

export function periodIdForTimestamp(timestampSeconds: number, timeZone: string): number {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric' }).formatToParts(new Date(timestampSeconds * 1000)).map(part => [part.type, part.value]));
  return Number(parts.year) * 12 + Number(parts.month);
}

export function claimWhitelistAgeWarning(incidentAt: string | number, whitelistAt: string | number): string | null {
  const incident = typeof incidentAt === 'number' ? incidentAt : Math.floor(new Date(incidentAt).getTime() / 1000);
  const whitelist = typeof whitelistAt === 'number' ? whitelistAt : Math.floor(new Date(whitelistAt).getTime() / 1000);
  if (whitelist - incident > CLAIM_WHITELIST_MAX_AGE_SECONDS) return `Whitelisting would occur ${Math.floor((whitelist - incident) / 86400)} days after the incident, exceeding the charter's 36-day norm.`;
  return null;
}

export function admittedForIncident(admittedAt: string | undefined, incidentAt: number): boolean {
  if (!admittedAt) return false;
  return Math.floor(new Date(admittedAt).getTime() / 1000) <= incidentAt;
}
