import type { DayHours, Rules } from './types.ts';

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

/** When an event is on: "5 to 9 PM", "Noon on", "7 PM", "All day". */
export function fmtWhen(e: { time: string; end?: string }) {
  if (!e.time) return 'All day';
  const say = (t: string) => (t === '12:00' ? 'Noon' : t === '00:00' ? 'midnight' : fmtTime(t));
  if (e.end === 'late') return `${say(e.time)} on`;
  if (!e.end) return say(e.time);
  const [a, b] = [say(e.time), say(e.end)];
  return a.slice(-3) === b.slice(-3) && / [AP]M$/.test(a) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`;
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

/** Just the parts of the settings the public forms need. */
export const rulesOf = ({ hours, opensOn, opensAt, daysOff, noTables }: Rules): Rules => ({ hours, opensOn, opensAt, daysOff, noTables });

/** Why guests can't choose a day, in words for them. Empty when they can. */
export function dayBlocked(r: Rules, date: string, what: 'tables' | 'orders'): string {
  if (r.opensOn && date < r.opensOn) return `We open ${fmtDate(r.opensOn, true)}. Choose that day or later.`;
  const off = r.daysOff.find(d => date >= d.from && date <= d.to && (what === 'tables' || d.closed));
  if (off) return `${off.closed ? "We're closed" : "We're not taking table bookings"} that day${off.reason ? ` (${off.reason})` : ''}.${off.closed || what === 'orders' ? ' Choose another one.' : ' Walk-ins are welcome, or choose another day.'}`;
  if (!r.hours[dowOf(date)]) return `We're closed on ${DAYS[dowOf(date)]}s. Choose another day.`;
  if (what === 'tables' && r.noTables.includes(dowOf(date))) return `We don't take table bookings on ${DAYS[dowOf(date)]}s. Walk-ins are welcome, or choose another day.`;
  return '';
}
/** Opening time on a date. Opening day itself can start later than usual. */
const opensThat = (r: Rules, date: string) => Math.max(toMins(r.hours[dowOf(date)]!.open), date === r.opensOn && r.opensAt ? toMins(r.opensAt) : 0);
export const firstOpen = (r: Rules, today: string) => (r.opensOn > today ? r.opensOn : today);

/** Pickup times: as soon as possible while the kitchen is open, then every 15 minutes, last pickup 30 minutes before close.
 *  Outside those hours it offers the next open day. */
export function pickupSlots(r: Rules, prep: number, n: AzNow): Slot[] {
  const out: Slot[] = [], from = firstOpen(r, n.date);
  for (let i = 0; i <= 31; i++) {
    const date = addDays(from, i), today = date === n.date;
    if (dayBlocked(r, date, 'orders')) continue;
    const open = opensThat(r, date), last = toMins(r.hours[dowOf(date)]!.close) - 30;
    let t = open + Math.max(15, prep);
    if (today) {
      if (n.mins >= open && n.mins + prep <= last) out.push({ value: 'asap', label: `As soon as possible (about ${prep} min)` });
      t = Math.max(t, n.mins + prep + 5);
    }
    t = Math.ceil(t / 15) * 15;
    const day = today ? '' : date === addDays(n.date, 1) ? 'Tomorrow, ' : date <= addDays(n.date, 6) ? `${DAYS[dowOf(date)]}, ` : `${fmtDate(date)}, `;
    for (; t <= last; t += 15) out.push({ value: `${date}T${toTime(t)}`, label: day + fmtTime(toTime(t)) });
    if (out.length) return out;
  }
  return out;
}

export const BOOKING_DAYS_AHEAD = 90;
/** The last day guests can book: 90 days from today, or from opening day while that is still ahead. */
export const lastBookable = (r: Rules, today: string) => addDays(firstOpen(r, today), BOOKING_DAYS_AHEAD);
/** Table times every 30 minutes, last seating an hour before close. Empty when closed or out of range. */
export function tableTimes(r: Rules, date: string, n: AzNow): string[] {
  if (!isDate(date) || date < n.date || date > lastBookable(r, n.date) || dayBlocked(r, date, 'tables')) return [];
  const out: string[] = [];
  for (let t = Math.ceil(opensThat(r, date) / 30) * 30; t <= toMins(r.hours[dowOf(date)]!.close) - 60; t += 30)
    if (date !== n.date || t >= n.mins + 30) out.push(toTime(t));
  return out;
}

/* ---------- Repeating events ---------- */
export type Every = 'day' | 'week' | '2weeks' | 'month-weekday' | 'month-date';
export type Repeat = { every: Every; days: number[]; until: string };
export const REPEAT_MAX = 366;
const nthOf = (date: string) => Math.ceil(+date.slice(8) / 7);
export const nthName = (date: string) => ['first', 'second', 'third', 'fourth', 'last'][nthOf(date) - 1];
/** Every date of a repeating event, first one included. Without an end it fills in the next 12 months. */
export function repeatDates(start: string, { every, days, until }: Repeat): string[] {
  const end = until || addDays(start, 364), out: string[] = [];
  if (every === 'day' || every === 'week' || every === '2weeks') {
    const on = every === 'day' ? [0, 1, 2, 3, 4, 5, 6] : days.length ? days : [dowOf(start)], sunday = -dowOf(start);
    for (let i = 0; out.length <= REPEAT_MAX; i++) {
      const date = addDays(start, i);
      if (date > end) break;
      if (on.includes(dowOf(date)) && (every !== '2weeks' || Math.floor((i - sunday) / 7) % 2 === 0)) out.push(date);
    }
    return out;
  }
  const [y, m, d] = start.split('-').map(Number), nth = nthOf(start), dow = dowOf(start);
  for (let k = 0; k < 120; k++) {
    const yy = y + Math.floor((m - 1 + k) / 12), mm = ((m - 1 + k) % 12) + 1, len = new Date(Date.UTC(yy, mm, 0)).getUTCDate(), at = (x: number) => `${yy}-${pad(mm)}-${pad(x)}`;
    let day = d;
    if (every === 'month-weekday') { day = 1 + ((dow - dowOf(at(1)) + 7) % 7) + (nth - 1) * 7; if (day > len) day -= 7; }
    if (at(1) > end) break;
    if (day <= len && at(day) <= end) out.push(at(day)); // a month without a 31st is skipped
  }
  return out;
}
