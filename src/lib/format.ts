// src/lib/format.ts
// To switch the site's date language to Indonesian, change LOCALE to 'id-ID'.
const LOCALE = 'en-GB';
const TZ = 'Asia/Jakarta';

const dateFmt = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TZ,
});

const timeFmt = new Intl.DateTimeFormat(LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TZ,
});

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));

// ISO strings carry the +07:00 offset, so the first 10 chars are the Jakarta date.
const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);

export function formatDateRange(start: string, end?: string): string {
  if (!end || sameDay(start, end)) return formatDate(start);
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function formatTimeRange(start: string, end?: string): string {
  if (!end || !sameDay(start, end)) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
}