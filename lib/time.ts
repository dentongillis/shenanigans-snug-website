import type { DayHours } from './types.ts';

/** Arizona does not observe daylight saving time, so it is always UTC-7. */
export type AzNow = { date: string; dow: number; mins: number };
export const pad = (n: number) => String(n).padStart(2, '0');

export function azNow(now = new Date()): AzNow {
  const d = new Date(now.getTime() - 7 * 3600_000);
  return { date: d.toISOString().slice(0, 10), dow: d.getUTCDay(), mins: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export const toMins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400_000).toISOString().slice(0, 10);
export const dowOf = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay();
export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && addDays(s, 0) === s;
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function fmtTime(t: string) {
  if (!t) return 'All day';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}${m ? ':' + pad(m) : ''} ${h < 12 ? 'AM' : 'PM'}`;
}
export function fmtDate(date: string, long = false) {
  const [, m, d] = date.split('-').map(Number);
  const day = DAYS[dowOf(date)];
  return long ? `${day}, ${MONTHS[m - 1]} ${d}` : `${day.slice(0, 3)}, ${MONTHS[m - 1].slice(0, 3)} ${d}`;
}

export const HAPPY_HOUR = { days: [1, 2, 3, 4, 5], open: 13 * 60, close: 18 * 60 };
export const isHappyHour = (n: AzNow) => HAPPY_HOUR.days.includes(n.dow) && n.mins >= HAPPY_HOUR.open && n.mins < HAPPY_HOUR.close;

export function openStatus(hours: DayHours[], n: AzNow) {
  const h = hours[n.dow];
  if (h && n.mins >= toMins(h.open) && n.mins < toMins(h.close)) return { open: true, text: `Open now until ${fmtTime(h.close)}` };
  if (h && n.mins < toMins(h.open)) return { open: false, text: `Opens today at ${fmtTime(h.open)}` };
  for (let i = 1; i <= 7; i++) {
    const dow = (n.dow + i) % 7, next = hours[dow];
    if (next) return { open: false, text: `Closed now. Opens ${i === 1 ? 'tomorrow' : DAYS[dow]} at ${fmtTime(next.open)}` };
  }
  return { open: false, text: 'Closed for now' };
}

/** Groups days that share the same hours: "Monday to Friday, 11 AM to 10 PM". */
export function hoursTable(hours: DayHours[]) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const text = (h: DayHours) => (h ? `${fmtTime(h.open)} to ${fmtTime(h.close)}` : 'Closed');
  const rows: { from: number; to: number; text: string }[] = [];
  for (const d of order) {
    const last = rows[rows.length - 1], t = text(hours[d]);
    if (last && last.text === t) last.to = d; else rows.push({ from: d, to: d, text: t });
  }
  return rows.map(r => ({
    days: r.from === r.to ? DAYS[r.from] : `${DAYS[r.from]} ${(r.from + 1) % 7 === r.to ? 'and' : 'to'} ${DAYS[r.to]}`, text: r.text,
  }));
}

export type Slot = { value: string; label: string };

/** Pickup times: as soon as possible while the kitchen is open, then every 15 minutes, last pickup 30 minutes before close.
 *  Outside those hours it offers the next open day. */
export function pickupSlots(hours: DayHours[], prep: number, n: AzNow): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i <= 7; i++) {
    const date = addDays(n.date, i), h = hours[dowOf(date)];
    if (!h) continue;
    const open = toMins(h.open), last = toMins(h.close) - 30;
    let t = open + Math.max(15, prep);
    if (i === 0) {
      if (n.mins >= open && n.mins + prep <= last) out.push({ value: 'asap', label: `As soon as possible (about ${prep} min)` });
      t = Math.max(t, n.mins + prep + 5);
    }
    t = Math.ceil(t / 15) * 15;
    const day = i === 0 ? '' : i === 1 ? 'Tomorrow, ' : `${DAYS[dowOf(date)]}, `;
    for (; t <= last; t += 15) out.push({ value: `${date}T${toTime(t)}`, label: day + fmtTime(toTime(t)) });
    if (out.length) return out;
  }
  return out;
}

export const BOOKING_DAYS_AHEAD = 90;
/** Table times every 30 minutes, last seating an hour before close. Empty when closed or out of range. */
export function tableTimes(hours: DayHours[], date: string, n: AzNow): string[] {
  if (!isDate(date) || date < n.date || date > addDays(n.date, BOOKING_DAYS_AHEAD)) return [];
  const h = hours[dowOf(date)];
  if (!h) return [];
  const out: string[] = [];
  for (let t = Math.ceil(toMins(h.open) / 30) * 30; t <= toMins(h.close) - 60; t += 30)
    if (date !== n.date || t >= n.mins + 30) out.push(toTime(t));
  return out;
}
