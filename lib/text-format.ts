import { fmtDate, fmtTime } from './time.ts';

/* Wording and timing of the texts we send. No secrets and no database here, so the form and the tests can use it too. */
export const ALERTS = {
  tables: { name: 'Table reservations', one: 'table request', many: 'table requests' },
  private: { name: 'Private event requests', one: 'private event request', many: 'private event requests' },
  messages: { name: 'Contact messages', one: 'message', many: 'messages' },
  jobs: { name: 'Job applications', one: 'job application', many: 'job applications' },
  orders: { name: 'Online orders', one: 'online order', many: 'online orders' },
} as const;
export type AlertKind = keyof typeof ALERTS;
export const isAlert = (v: unknown): v is AlertKind => typeof v === 'string' && Object.hasOwn(ALERTS, v);
export const CONSENT = "I agree to get text alerts from Shenanigan's Snug at this number about new bookings, messages, job applications and orders from the website. How many depends on how busy we are. Message and data rates may apply. Reply STOP to stop or HELP for help.";

/** What a guest typed, made safe for a text: plain letters only, so it can't carry a link and doesn't cost extra. */
export const plain = (s: string, max = 30) => s.normalize('NFKD').replace(/[\u2018\u2019]/g, "'").replace(/[^A-Za-z0-9 '&-]+/g, '').replace(/ +/g, ' ').trim().slice(0, max).trim() || 'someone';

/** +14805550142, or empty when it isn't a US or Canadian number. */
export function e164(v: string) {
  const d = v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? `+1${d}` : '';
}

/** Overnight is 10 PM to 8 AM in Arizona, which is UTC-7 all year. Returns 8 AM, or null in the daytime. */
export function quietUntil(now: Date): Date | null {
  const az = new Date(now.getTime() - 7 * 3600_000), h = az.getUTCHours();
  if (h >= 8 && h < 22) return null;
  return new Date(Date.UTC(az.getUTCFullYear(), az.getUTCMonth(), az.getUTCDate() + (h >= 22 ? 1 : 0), 15));
}

const FROM = "Shenanigan's Snug:", LINK = 'shenaniganssnug.com/staff';
/** One thing is described. Several that wait together become one summary. */
export function compose(items: { kind: AlertKind; line: string }[]) {
  if (items.length === 1) return `${FROM} ${items[0].line} ${LINK}`;
  const n = new Map<AlertKind, number>();
  for (const i of items) n.set(i.kind, (n.get(i.kind) ?? 0) + 1);
  const parts = (Object.keys(ALERTS) as AlertKind[]).filter(k => n.has(k)).map(k => `${n.get(k)} ${n.get(k) === 1 ? ALERTS[k].one : ALERTS[k].many}`);
  return `${FROM} ${items.length} new on the website. ${parts.join(', ')}. ${LINK}`;
}
export const codeText = (code: string) => `${FROM} ${code} is your code for staff text alerts. It works for 10 minutes. If you didn't ask for this, ignore it.`;
export const WELCOME = `${FROM} staff text alerts are on. You'll get one when something new comes in from the website. Msg & data rates may apply. Reply HELP for help, STOP to stop.`;

/* ---------- Guests: one booking, only when they ticked the box ---------- */
export const GUEST_CONSENT = "Text me about this booking: a confirmation, a reminder and any changes, from Shenanigan's Snug to this number. Message and data rates may apply. Reply STOP to stop or HELP for help.";
export type GuestText = 'confirmed' | 'declined' | 'cancelled' | 'reminder';
type Table = { name: string; date: string; time: string; guests: number };
const azTime = (date: string, time: string) => new Date(`${date}T${time}:00-07:00`);
export const tableAt = (t: Table) => azTime(t.date, t.time);
/** Three hours before the table. Before 11 AM that would be too early in the day, so 6 PM the evening before. */
export const reminderAt = (t: Table) => (t.time < '11:00' ? new Date(azTime(t.date, '18:00').getTime() - 86_400_000) : new Date(tableAt(t).getTime() - 3 * 3600_000));

/** `replies` is whether answers reach us. Never offer "Reply C" when they don't. CANCEL is not offered: phone companies read it as STOP. */
export function guestText(kind: GuestText, t: Table, replies: boolean, now = new Date()) {
  const when = `${fmtDate(t.date)} at ${fmtTime(t.time)}`, out = replies ? 'Reply C to cancel, STOP for no texts.' : `Plans change? shenaniganssnug.com/contact. STOP for no texts.`;
  const today = new Date(now.getTime() - 7 * 3600_000).toISOString().slice(0, 10) === t.date;
  if (kind === 'confirmed') return `${FROM} You're booked, ${plain(t.name, 20)}! ${when}, table for ${t.guests}. ${out}`;
  if (kind === 'reminder') return `${FROM} See you ${today ? `today at ${fmtTime(t.time)}` : when}, table for ${t.guests}. ${out}`;
  if (kind === 'declined') return `${FROM} Sorry, we can't fit you in on ${when}. Try another time at shenaniganssnug.com/booking`;
  return `${FROM} Your table for ${when} is cancelled. Book again any time at shenaniganssnug.com/booking`;
}
export const HELP = `${FROM} we text about bookings you make on our website. Help: shenaniganssnug.com/contact. Msg & data rates may apply. Reply STOP to stop.`;
