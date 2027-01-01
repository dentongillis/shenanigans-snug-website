import 'server-only';
import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { CLERK_DOMAIN } from './clerk-key';
import { TEMP_DB, q } from './db';
import { type AlertKind, type GuestText, WELCOME, codeText, compose, e164, guestText, quietUntil, reminderAt, tableAt } from './text-format';

/* Texts through Twilio: alerts to staff who signed up, and booking texts to guests who ticked the box for that booking. `queue` writes them down with the thing they are about,
   and `flush` sends them after the guest has an answer, so a slow Twilio never holds up a booking. */

const env = (k: string) => process.env[k]?.trim() ?? '';
const SID = env('TWILIO_ACCOUNT_SID'), TOKEN = env('TWILIO_AUTH_TOKEN'), API = env('TWILIO_API_URL') || 'https://api.twilio.com';
export const TEXT_FROM = env('TWILIO_PHONE_NUMBER').replace(/[^\d+]/g, '').replace(/^(?=\d{10}$)/, '+1').replace(/^(?=1\d{10}$)/, '+');
/** Previews hold copies of real sign-ups, so only the live site may text. */
export const TEXTS_ON = !!(SID && TOKEN && TEXT_FROM) && !TEMP_DB && (process.env.VERCEL_ENV ?? 'production') === 'production';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
class Refused extends Error { constructor(public code: number, message: string) { super(message); } }
const WHY: Record<number, string> = {
  20003: "Twilio didn't accept the pub's keys. Check the three TWILIO settings in Vercel.", 21606: "The number in TWILIO_PHONE_NUMBER can't send texts from this Twilio account.",
  21659: "The number in TWILIO_PHONE_NUMBER isn't in this Twilio account.", 21608: 'The Twilio account is still a trial. Upgrade it first.', 30032: "Twilio hasn't approved the pub's number for texting yet.",
  30034: "Twilio hasn't approved the pub's number for texting yet.", 21610: 'STOP', 21211: "That number can't get texts.", 21612: "That number can't get texts.", 21614: "That number can't get texts.", 30006: "That number can't get texts. Use a mobile number.",
};
/** These are about the person's number, so trying again won't help. */
const PERSON = [21610, 21211, 21612, 21614, 30006];
async function twilio(path: string, form?: Record<string, string>, query = '') {
  let r: Response;
  try {
    r = await fetch(`${API}/2010-04-01/Accounts/${SID}/${path}.json${query}`, { method: form ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Basic ${Buffer.from(`${SID}:${TOKEN}`).toString('base64')}` }, ...(form && { body: new URLSearchParams(form) }) });
  } catch { throw new Refused(0, 'Twilio could not be reached.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const code = Number(j.code) || r.status; throw new Refused(code, WHY[code] ?? (r.status === 401 ? WHY[20003] : `Twilio answered ${code}.`)); }
  return j;
}
/** Twilio signs its calls with this exact address, so it has to match the live one. */
export const HOOK = `${env('SITE_URL') || 'https://www.shenaniganssnug.com'}/api/texts`;
const text = (to: string, body: string, report = false) => twilio('Messages', { To: to, From: TEXT_FROM, Body: body, ...(report && { StatusCallback: HOOK }) });

/** Notes something new for everyone who wants to hear about it. Overnight it waits until 8 AM for those who asked. */
export async function queue(kind: AlertKind, line: string) {
  if (!TEXTS_ON) return;
  await q(`insert into texts (user_id, kind, line, due) select p.user_id, $1, $2, case when p.quiet then $3::timestamptz else now() end
    from text_people p join staff s on s.user_id = p.user_id and s.clerk = $4 and s.role <> 'off'
    where p.confirmed_at is not null and p.stopped = '' and p.kinds @> to_jsonb($1::text)`, [kind, line, (quietUntil(new Date()) ?? new Date()).toISOString(), CLERK_DOMAIN]);
}

const DAILY = 40;
/** Sends what is due. Each run holds its rows for two minutes, so two at once never send the same text. */
export async function flush() {
  if (!TEXTS_ON) return;
  await flushGuests();
  try {
    const rows = await q(`update texts set due = now() + interval '2 minutes', tries = tries + 1 where id in
      (select id from texts where sent_at is null and due <= now() order by id limit 200 for update skip locked) returning id, user_id, kind, line, tries`);
    if (!rows.length) return;
    const by = new Map<string, typeof rows>();
    for (const r of rows.sort((a, b) => a.id - b.id)) by.set(r.user_id, [...(by.get(r.user_id) ?? []), r]);
    for (const [user, list] of by) {
      const ids = list.map(r => r.id);
      // Asked again here, because access or the sign-up may have changed while the text waited.
      const [p] = await q(`select p.phone, (select count(distinct sent_at)::int from texts where user_id = p.user_id and sent_at > now() - interval '1 day') as sent
        from text_people p join staff s on s.user_id = p.user_id and s.clerk = $2 and s.role <> 'off' where p.user_id = $1 and p.confirmed_at is not null and p.stopped = ''`, [user, CLERK_DOMAIN]);
      if (!p) { await q('delete from texts where id = any($1)', [ids]); continue; }
      // On a flood, one summary an hour instead of a text for each.
      if (p.sent >= DAILY && (await q(`select 1 from texts where user_id = $1 and sent_at > now() - interval '1 hour' limit 1`, [user])).length) {
        await q(`update texts set due = now() + interval '1 hour', tries = 0 where id = any($1)`, [ids]); continue;
      }
      try { await text(p.phone, compose(list as { kind: AlertKind; line: string }[])); await q(`update texts set sent_at = now(), error = '' where id = any($1)`, [ids]); }
      catch (e) {
        const x = e as Refused;
        if (PERSON.includes(x.code)) { await q('update text_people set stopped = $2 where user_id = $1', [user, x.message]); await q('delete from texts where id = any($1)', [ids]); continue; }
        console.error('text alert', x.message);
        await q(`update texts set due = now() + tries * interval '5 minutes', error = $2 where id = any($1)`, [ids, x.message]);
        await q('delete from texts where id = any($1) and tries >= 8', [ids]);
      }
    }
    await q(`delete from texts where created_at < now() - interval '14 days'`);
  } catch (e) { console.error('text alerts', e); }
}

export async function textStatus(userId: string, owner: boolean) {
  const [me] = await q(`select phone, kinds, quiet, confirmed_at is not null as confirmed, stopped, code_hash <> '' and code_until > now() as "codeSent" from text_people where user_id = $1`, [userId]);
  const people = owner ? await q(`select s.name, right(p.phone, 4) as last4, p.kinds, p.confirmed_at is not null as confirmed, p.stopped from text_people p join staff s on s.user_id = p.user_id where s.clerk = $1 and s.role <> 'off' order by p.agreed_at`, [CLERK_DOMAIN]) : [];
  const [bad] = TEXTS_ON ? await q(`select error from texts where sent_at is null and error <> '' order by id desc limit 1`) : [];
  return { on: TEXTS_ON, from: TEXTS_ON ? TEXT_FROM : '', me: me ?? null, people, problem: bad?.error ?? '', replies: !TEXTS_ON || (await repliesOn()) };
}

/** Saves the choices. A new number has to be confirmed with a code before any alert goes to it. True when a code is needed. */
export async function savePerson(userId: string, phone: string, kinds: AlertKind[], quiet: boolean, agreed: boolean) {
  const [old] = await q('select phone, confirmed_at from text_people where user_id = $1', [userId]);
  if (old?.phone === phone) { await q('update text_people set kinds = $2::jsonb, quiet = $3 where user_id = $1', [userId, JSON.stringify(kinds), quiet]); return !old.confirmed_at; }
  if (!agreed) return null;
  await q(`insert into text_people (user_id, phone, kinds, quiet) values ($1, $2, $3::jsonb, $4) on conflict (user_id) do update
    set phone = $2, kinds = $3::jsonb, quiet = $4, agreed_at = now(), confirmed_at = null, stopped = '', code_hash = '', code_tries = 0`, [userId, phone, JSON.stringify(kinds), quiet]);
  return true;
}
/** Sends a code, then waits a moment to see if Twilio lets it through. Returns what went wrong, or empty. */
export async function sendCode(userId: string) {
  const [p] = await q('select phone from text_people where user_id = $1', [userId]);
  if (!p) return 'Save your mobile number first.';
  if (!TEXTS_ON) return "Texting isn't connected yet.";
  const code = String(randomInt(100_000, 1_000_000));
  try {
    const m = await text(p.phone, codeText(code));
    await q(`update text_people set code_hash = $2, code_until = now() + interval '10 minutes', code_tries = 0, stopped = '' where user_id = $1`, [userId, hash(userId + code)]);
    for (let i = 0; i < 3; i++) {
      await new Promise(r => setTimeout(r, 1200));
      const now = await twilio(`Messages/${m.sid}`).catch(() => null);
      if (now?.status === 'failed' || now?.status === 'undelivered') throw new Refused(Number(now.error_code), WHY[Number(now.error_code)] ?? `The text didn't arrive. Twilio gives the reason as ${now.error_code}.`);
      if (now?.status === 'sent' || now?.status === 'delivered') break;
    }
    return '';
  } catch (e) {
    const x = e as Refused;
    await q(`update text_people set code_hash = '' where user_id = $1`, [userId]);
    return x.code === 21610 ? `This phone replied STOP before. Text START to ${TEXT_FROM} from it, then try again.` : x.message;
  }
}
export async function checkCode(userId: string, code: string) {
  // Counted first, so a code can't be guessed by trying many at once.
  const [p] = await q(`update text_people set code_tries = code_tries + 1 where user_id = $1 and code_hash <> '' and code_until > now() and code_tries < 5 returning phone, code_hash`, [userId]);
  if (!p) return 'That code has run out. Ask for a new one.';
  if (p.code_hash !== hash(userId + code.replace(/\D/g, ''))) return "That code doesn't match. Check the text and try again.";
  await q(`update text_people set confirmed_at = now(), code_hash = '', stopped = '' where user_id = $1`, [userId]);
  await text(p.phone, WELCOME).catch(e => console.error('text welcome', (e as Error).message));
  return '';
}
export const removePerson = async (userId: string) => { await q('delete from texts where user_id = $1', [userId]); await q('delete from text_people where user_id = $1', [userId]); };

/* ---------- Guests ---------- */
/** True when Twilio passes guests' answers on to us. Remembered per number, so a new number has to be connected again. */
const REPLIES = `text replies ${TEXT_FROM}`;
const repliesOn = async () => (await q('select 1 from site_updates where name = $1', [REPLIES])).length > 0;
export async function connectReplies() {
  if (!TEXTS_ON) return "Texting isn't connected yet.";
  try {
    const { incoming_phone_numbers: [n] = [] } = await twilio('IncomingPhoneNumbers', undefined, `?PhoneNumber=${encodeURIComponent(TEXT_FROM)}`);
    if (!n) return WHY[21659];
    await twilio(`IncomingPhoneNumbers/${n.sid}`, { SmsUrl: HOOK, SmsMethod: 'POST' });
    await q('insert into site_updates (name) values ($1) on conflict do nothing', [REPLIES]);
    return '';
  } catch (e) { return (e as Error).message; }
}
/** Twilio signs each call with the account's key. Anything else pretending to be a guest is turned away. */
export function fromTwilio(signature: string, form: URLSearchParams) {
  const want = createHmac('sha1', TOKEN).update(HOOK + [...form.keys()].sort().map(k => k + form.get(k)).join('')).digest('base64');
  return TEXTS_ON && signature.length === want.length && timingSafeEqual(Buffer.from(signature), Buffer.from(want));
}

/** Plans the texts that go with a booking's new status. They wait a few seconds, so a wrong tap can be undone first. */
export async function planGuest(id: number, status: string) {
  if (!TEXTS_ON) return;
  await q('delete from guest_texts where reservation_id = $1 and sent_at is null', [id]);
  const [r] = await q('select name, phone, date, time, guests from reservations where id = $1 and texts', [id]), phone = r && e164(r.phone);
  if (!phone || !['confirmed', 'declined', 'cancelled'].includes(status)) return;
  const now = new Date(), at = tableAt(r as any);
  if (at < now) return;
  const add = (kind: GuestText, due: Date) => q('insert into guest_texts (reservation_id, phone, kind, due) values ($1, $2, $3, $4)', [id, phone, kind, due.toISOString()]);
  const [last] = await q(`select kind from guest_texts where reservation_id = $1 and kind <> 'reminder' order by id desc limit 1`, [id]);
  if (last?.kind !== status) {
    const morning = quietUntil(now); // Not in the middle of the night, unless the table is first thing.
    await add(status as GuestText, morning && morning.getTime() < at.getTime() - 3600_000 ? morning : new Date(now.getTime() + 15_000));
  }
  const remind = reminderAt(r as any);
  if (status === 'confirmed' && remind.getTime() > now.getTime() + 2 * 3600_000) await add('reminder', remind);
}

async function flushGuests() {
  try {
    const rows = await q(`update guest_texts set due = now() + interval '2 minutes', tries = tries + 1 where id in
      (select id from guest_texts where sent_at is null and due <= now() order by id limit 50 for update skip locked) returning id, reservation_id, phone, kind, tries`);
    if (!rows.length) return;
    const replies = await repliesOn();
    for (const g of rows) {
      const [r] = await q('select name, date, time, guests, status from reservations where id = $1 and texts', [g.reservation_id]);
      const late = r && tableAt(r as any).getTime() - Date.now() < (g.kind === 'reminder' ? 30 * 60_000 : 0);
      if (!r || late || r.status !== (g.kind === 'reminder' ? 'confirmed' : g.kind)) { await q('delete from guest_texts where id = $1', [g.id]); continue; }
      try { const m = await text(g.phone, guestText(g.kind, r as any, replies), true); await q(`update guest_texts set sent_at = now(), sid = $2, error = '' where id = $1`, [g.id, m.sid ?? '']); }
      catch (e) {
        const x = e as Refused, final = PERSON.includes(x.code) || g.tries >= 6;
        console.error('guest text', x.message);
        // Kept with its reason, so staff see that this guest still needs a call.
        await q(`update guest_texts set error = $2, due = case when $3 then 'infinity'::timestamptz else now() + tries * interval '5 minutes' end where id = $1`, [g.id, x.code === 21610 ? 'They replied STOP.' : x.message, final]);
      }
    }
  } catch (e) { console.error('guest texts', e); }
}
/** Twilio's later word on whether a text arrived. */
export const undelivered = (sid: string, code: number) => q('update guest_texts set error = $2 where sid = $1', [sid, WHY[code] && code !== 21610 ? WHY[code] : "The text didn't arrive."]);
