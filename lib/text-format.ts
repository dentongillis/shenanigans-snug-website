/* Wording and timing of staff texts. No secrets and no database here, so the form and the tests can use it too. */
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
