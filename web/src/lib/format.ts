import type { Address } from '../types';

export const ZERO: Address = '0x0000000000000000000000000000000000000000';
export const MOCK_ADDRESS: Address = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
export const SECRETARY_ADDRESS: Address = '0x8Ba1f109551bD432803012645Ac136ddd64DBA72';
export const ADVOCATE_ADDRESS: Address = '0x9735A0E2B9d8E4F1a6D98e50A68b4c4a2B43f62';

/** The approved payment profile is DAI with 18 decimals. Raw amounts stay bigint/string. */
export const TOKEN_DECIMALS = 18;
export const ONE_DAI = 10n ** 18n;
export function money(amount: string | bigint | undefined, symbol = 'DAI') {
  const value = typeof amount === 'bigint' ? amount : BigInt(amount || '0');
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / ONE_DAI;
  const fraction = (abs % ONE_DAI).toString().padStart(TOKEN_DECIMALS, '0');
  return `${negative ? '−' : ''}${whole.toLocaleString('en-US')}.${fraction} ${symbol}`;
}
export function tokenAmount(amount: string | bigint | undefined) { return money(amount, '').trim(); }
export function shortAddress(address?: string) {
  if (!address) return 'Not connected';
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
export function dateTime(value?: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(value));
}
export function utcDateTime(value?: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(value)) + ' UTC';
}
export function localInZone(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone }).format(new Date(value));
}
export function countdown(value: string) {
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return 'Deadline reached';
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h remaining`;
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  return `${hours}h ${minutes}m remaining`;
}
export function percent(part: string | bigint, whole: string | bigint) {
  const p = BigInt(part || '0'); const w = BigInt(whole || '0');
  if (w === 0n) return '0.0%';
  const tenths = p * 1000n / w;
  return `${tenths / 10n}.${tenths % 10n}%`;
}
export function csvCell(value: unknown) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
export function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const content = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
  downloadFile(filename, content, 'text/csv;charset=utf-8');
}
export function downloadFile(filename: string, content: BlobPart, type: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function icsDate(value: string | Date) {
  const d = new Date(value);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}
export function downloadCalendar(deadlines: { label: string; at: string; description: string }[], timeZone: string) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TandaPay//Community Deadlines//EN', 'CALSCALE:GREGORIAN', `X-WR-TIMEZONE:${timeZone}`];
  deadlines.forEach((d, index) => {
    const end = new Date(new Date(d.at).getTime() + 30 * 60_000);
    lines.push('BEGIN:VEVENT', `UID:tandapay-${icsDate(d.at)}-${index}@static.local`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(d.at)}`, `DTEND:${icsDate(end)}`, `SUMMARY:${escapeIcs(d.label)}`, `DESCRIPTION:${escapeIcs(d.description)}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcs(d.label)}`, 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  downloadFile('tandapay-deadlines.ics', lines.join('\r\n'), 'text/calendar;charset=utf-8');
}
function escapeIcs(text: string) { return text.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;'); }
export function safeUrl(url: string) {
  try { const parsed = new URL(url); return ['https:', 'http:'].includes(parsed.protocol) ? parsed.toString() : ''; }
  catch { return ''; }
}
