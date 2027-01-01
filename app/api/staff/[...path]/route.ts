import { flyerRow, loadEvents, loadFlyers, loadMenu, loadSettings, loadSpaces, loadTypes, menuRow, seatsOf } from '@/lib/content';
import { TEMP_DB, q } from '@/lib/db';
import { HttpError, body, json, limit, need, newToken, phone, route, str } from '@/lib/http';
import { CLERK_DOMAIN } from '@/lib/clerk-key';
import { signUps } from '@/lib/clerk-signups';
import { type AlertKind, e164, isAlert } from '@/lib/text-format';
import { TEXTS_ON, checkCode, connectReplies, flush, planGuest, removePerson, savePerson, sendCode, textStatus } from '@/lib/texts';
import { claim, join, requireStaff, session } from '@/lib/staff-auth';
import { addDays, azNow, isDate, isTime, REPEAT_MAX, repeatDates, toMins, type Every } from '@/lib/time';
import type { DayHours, DayOff, Popup, Settings } from '@/lib/types';
import { AIRTABLE_ON, airtableStatus, sync, syncNow } from '@/lib/airtable';
import { after } from 'next/server';

type Ctx = { params: Promise<{ path: string[] }> };
type Handler = (req: Request, id: number, raw: string) => Promise<unknown>;

const STATUSES: Record<string, string[]> = {
  orders: ['new', 'preparing', 'ready', 'completed', 'cancelled'],
  reservations: ['requested', 'confirmed', 'seated', 'declined', 'cancelled', 'no_show'],
  inquiries: ['new', 'handled'],
};
const NOTICE_KINDS: Record<string, string[]> = { orders: ['order'], reservations: ['reservation'], inquiries: ['party', 'message'] };

async function setStatus(table: 'orders' | 'reservations' | 'inquiries', req: Request, id: number) {
  const status = str((await body(req)).status, 20);
  if (!STATUSES[table].includes(status)) throw new HttpError(422, 'Unknown status.');
  const rows = await q(`update ${table} set status = $1 where id = $2 returning id`, [status, id]);
  if (!rows.length) throw new HttpError(404, 'That entry no longer exists.');
  if (table === 'reservations' && TEXTS_ON) {
    await planGuest(id, status).catch(e => console.error('guest text', e)); // Confirming a table never fails because of a text.
    after(async () => { await new Promise(r => setTimeout(r, 16_000)); await flush(); });
  }
  // Acting on something counts as having seen its notification.
  await q(`update notifications set read_at = now() where ref_id = $1 and read_at is null and kind in (${NOTICE_KINDS[table].map(k => `'${k}'`).join(',')})`, [id]);
  return feed();
}

async function feed() {
  const today = azNow().date;
  const [settings, orders, reservations, inquiries, notices, unread, onToday, out, spaces] = await Promise.all([
    loadSettings(),
    q(`select id, name, phone, pickup, pickup_at as "pickupAt", items, subtotal_cents as "subtotalCents", note, status, created_at as "createdAt"
       from orders where status in ('new','preparing','ready') or created_at > now() - interval '14 days' order by pickup_at, id limit 500`),
    q(`select id, date, time, guests, name, phone, note, seat, texts, status, source, created_at as "createdAt",
       (select jsonb_build_object('kind', g.kind, 'sent', g.sent_at is not null, 'error', g.error) from guest_texts g where g.reservation_id = reservations.id and g.kind <> 'reminder' order by g.id desc limit 1) as told
       from reservations where date >= $1 order by date, time, id limit 500`, [addDays(today, -7)]),
    q(`select id, kind, name, email, phone, date, guests, message, topic, resume, status, created_at as "createdAt" from inquiries order by id desc limit 200`),
    q(`select id, kind, ref_id as "refId", title, body, read_at is not null as read, created_at as "createdAt" from notifications order by id desc limit 40`),
    q('select count(*)::int as n from notifications where read_at is null'),
    q(`select e.id, e.title, e.time, e.end_time as "end", e.note, coalesce(t.color, '#cfd6cf') as color from events e left join event_types t on t.id = e.kind where e.date = $1 order by e.time, e.id`, [today]),
    q('select id, name from menu_items where sold_out order by name'),
    loadSpaces(),
  ]);
  return { settings, orders, reservations, inquiries, notices, unread: unread[0].n, onToday, out, seats: seatsOf(spaces).map(s => s.seat), today, texting: TEXTS_ON, preview: TEMP_DB };
}

const content = async () => ({ spaces: await loadSpaces(), menu: await loadMenu(), events: await loadEvents(), types: await loadTypes(), flyers: await loadFlyers() });

const okImage = (v: unknown) => { const s = str(v, 200); return (/^\/(img\/[\w./-]+|api\/images\/[\w-]+)$/.test(s) && !s.includes('..')) || /^https:\/\/images\.unsplash\.com\/photo-[\w-]+(\?[\w=&]*)?$/.test(s) ? s : ''; };
const site = (v: unknown, what: string) => { const s = str(v, 200); if (s && !/^https:\/\/[^\s"'<>]+$/.test(s)) throw new HttpError(422, `Paste the full ${what} address, starting with https://`); return s; };
function popupFields(v: unknown): Popup {
  const p = (v ?? {}) as Record<string, unknown>, link = str(p.link, 300), until = str(p.until, 10), date = str(p.date, 10), button = str(p.button, 40), on = p.on === true;
  if (link && !/^(\/(?!\/)|https:\/\/)[^\s"'<>]*$/.test(link)) throw new HttpError(422, 'The button link must start with / for a page on this site, or https:// for another one.');
  if (!!button !== !!link) throw new HttpError(422, 'A button needs both words and a link. Fill in both, or leave both empty.');
  if (until && !isDate(until)) throw new HttpError(422, 'Check the last day.');
  if (date && !isDate(date)) throw new HttpError(422, 'Check the big date.');
  return { on, title: on ? need(p.title, 80, 'Enter a title for the pop-up.') : str(p.title, 80), date, message: str(p.message, 600), img: okImage(p.img), button, link, signup: p.signup === true, until };
}
async function spaceFields(req: Request) {
  const b = await body(req), img = okImage(b.img);
  if (!img) throw new HttpError(422, 'Add a photo of the space first.');
  return [need(b.name, 60, 'Enter the name of the space.'), need(b.blurb, 400, 'Describe the space.'), str(b.best, 160), img, b.bookable !== false, str(b.seat, 40)];
}

async function menuFields(req: Request) {
  const b = await body(req);
  const opts = (Array.isArray(b.opts) ? b.opts : []).slice(0, 8).map((o: any) => ({ label: str(o?.label, 80), price: typeof o?.price === 'number' ? Math.round(o.price * 100) / 100 : NaN }));
  if (!opts.length || opts.some(o => !Number.isFinite(o.price) || o.price < 0 || o.price > 1000)) throw new HttpError(422, 'Enter a price from 0 to 1000 for every size.');
  if (opts.length > 1 && opts.some(o => !o.label)) throw new HttpError(422, 'Name each size, such as Half and Full.');
  return [need(b.menu, 80, 'Choose a menu.'), need(b.cat, 80, 'Choose a section.'), str(b.note, 200), need(b.name, 120, 'Enter the dish name.'),
    str(b.desc, 600), str(b.addons, 300), JSON.stringify(opts), okImage(b.img), b.out === true, b.online === true];
}
async function eventFields(req: Request) {
  const b = await body(req), date = str(b.date, 10), time = str(b.time, 5), kind = str(b.kind, 40), end = b.late === 'on' ? 'late' : str(b.end, 5);
  if (!isDate(date)) throw new HttpError(422, 'Choose a date.');
  if (time && !isTime(time)) throw new HttpError(422, 'Choose a time, or leave it empty for all day.');
  if (end && !time) throw new HttpError(422, 'Choose when it starts too.');
  if (end && end !== 'late' && !isTime(end)) throw new HttpError(422, 'Check when it ends.');
  if (!(await q('select 1 from event_types where id = $1', [kind])).length) throw new HttpError(422, 'Choose an event type.');
  return { vals: [date, need(b.title, 120, 'Enter the event name.'), time, end, kind, str(b.note, 400)], b, later: b.later === 'on' };
}
/** The dates to add. One date, unless it repeats. */
function eventDates(start: string, b: Record<string, unknown>): string[] {
  const every = str(b.every, 20) as Every, until = str(b.until, 10);
  if (!every) return [start];
  if (!['day', 'week', '2weeks', 'month-weekday', 'month-date'].includes(every)) throw new HttpError(422, 'Choose how often it repeats.');
  if (until && (!isDate(until) || until < start)) throw new HttpError(422, 'The last date must be on or after the first one.');
  const days = (Array.isArray(b.days) ? b.days : []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6);
  const dates = repeatDates(start, { every, days, until });
  if (!dates.length) throw new HttpError(422, 'None of those days fall before the last date. Check the days and the dates.');
  if (dates.length > REPEAT_MAX) throw new HttpError(422, `That adds more than ${REPEAT_MAX} dates. Choose an earlier last date.`);
  return dates;
}
/** The rest of a repeating event, after this one. */
const laterOnes = (id: number) => q(`select l.id, l.date from events e join events l on l.series = e.series and l.date > e.date where e.id = $1 and e.series <> ''`, [id]);

const dayList = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
function daysOff(v: unknown): DayOff[] {
  return (Array.isArray(v) ? v : []).slice(0, 200).map((d: any, i) => {
    const from = str(d?.from, 10), to = str(d?.to, 10) || from;
    if (!isDate(from) || !isDate(to)) throw new HttpError(422, 'Choose the day.');
    if (to < from) throw new HttpError(422, 'The last day must be on or after the first day.');
    return { id: str(d.id, 20) || `d${i}`, from, to, reason: str(d.reason, 80), closed: d.closed === true };
  }).sort((a, b) => a.from.localeCompare(b.from));
}
async function flyerFields(req: Request) {
  const b = await body(req), date = str(b.date, 10), end = str(b.end, 10), time = str(b.time, 5), endTime = str(b.endTime, 5), img = okImage(b.img);
  if (!img) throw new HttpError(422, 'Add the flyer picture first.');
  if (!isDate(date)) throw new HttpError(422, 'Choose the date of the event.');
  if (end && (!isDate(end) || end < date)) throw new HttpError(422, 'The last day must be on or after the first day.');
  if ((time && !isTime(time)) || (endTime && !isTime(endTime))) throw new HttpError(422, 'Check the times.');
  return [img, need(b.title, 120, 'Enter the event name.'), date, time, end, endTime, str(b.note, 800)];
}
function one<T>(rows: T[]) { if (!rows.length) throw new HttpError(404, 'That entry no longer exists.'); return rows[0]; }

/** Text alerts belong to the person signed in. Owners also see who gets them. */
async function alerts(req: Request) { const me = await requireStaff(req); return textStatus(me.userId, me.role === 'owner'); }
async function texted(req: Request, id: string) {
  await limit(req, 'textcode', 5);
  const bad = await sendCode(id);
  if (bad) throw new HttpError(422, bad);
  return alerts(req);
}

let swept = 0;
const H: Record<string, Handler> = {
  // The kitchen iPad asks for this all day, so it also picks up anything Airtable missed earlier.
  'GET feed': async () => { if ((AIRTABLE_ON || TEXTS_ON) && Date.now() - swept > 60_000) { swept = Date.now(); after(sync); after(flush); } return feed(); },
  'GET alerts': req => alerts(req),
  'PUT alerts': async req => {
    const b = await body(req), me = await requireStaff(req), kinds = Array.isArray(b.kinds) ? [...new Set(b.kinds.filter(isAlert))] as AlertKind[] : [];
    const to = e164(str(b.phone, 30));
    if (!to) throw new HttpError(422, 'Enter a US mobile number with the area code, like 480 555 0142.');
    if (!kinds.length) throw new HttpError(422, 'Choose at least one thing to be texted about.');
    const code = await savePerson(me.userId, to, kinds, b.quiet !== false, b.agree === true);
    if (code === null) throw new HttpError(422, 'Tick the box to agree to get texts.');
    return code && TEXTS_ON ? texted(req, me.userId) : alerts(req);
  },
  'POST alerts': async req => {
    const b = await body(req), me = await requireStaff(req);
    if (!('code' in b)) return texted(req, me.userId);
    const bad = await checkCode(me.userId, str(b.code, 12));
    if (bad) throw new HttpError(422, bad);
    return alerts(req);
  },
  'POST replies': async req => {
    await requireStaff(req, true);
    const bad = await connectReplies();
    if (bad) throw new HttpError(422, bad);
    return alerts(req);
  },
  'DELETE alerts': async req => { await removePerson((await requireStaff(req)).userId); return alerts(req); },
  'GET airtable': airtableStatus,
  'POST airtable': syncNow,
  'GET content': content,
  'PATCH orders/:id': (req, id) => setStatus('orders', req, id),
  'PATCH reservations/:id': (req, id) => setStatus('reservations', req, id),
  'GET resumes/:id': async (_req, id) => {
    const [r] = await q('select mime, bytes from resumes where inquiry_id = $1', [id]);
    if (!r) throw new HttpError(404, 'That resume is no longer here.');
    return new Response(new Uint8Array(r.bytes), { headers: { 'Content-Type': r.mime, 'Content-Disposition': 'attachment', 'Cache-Control': 'private, no-store' } });
  },
  'PATCH inquiries/:id': (req, id) => setStatus('inquiries', req, id),
  'POST reservations': async req => {
    const b = await body(req), date = str(b.date, 10), time = str(b.time, 5), guests = Number(b.guests);
    if (!isDate(date) || !isTime(time)) throw new HttpError(422, 'Choose a date and time.');
    if (!Number.isInteger(guests) || guests < 1 || guests > 300) throw new HttpError(422, 'Enter the number of guests.');
    await q(`insert into reservations (token, date, time, guests, name, phone, note, seat, status, source) values ($1,$2,$3,$4,$5,$6,$7,$8,'confirmed','staff')`,
      [newToken(), date, time, guests, need(b.name, 80, 'Enter a name.'), str(b.phone, 30) ? phone(b.phone) : '', str(b.note, 400), str(b.seat, 40)]);
    return feed();
  },
  'POST notifications': async req => {
    const id = Number((await body(req)).id);
    if (id) await q('update notifications set read_at = now() where id = $1 and read_at is null', [id]);
    else await q('update notifications set read_at = now() where read_at is null');
    return feed();
  },
  'PATCH settings': async req => {
    const b = await body(req), cur = await loadSettings(), next: Settings = { ...cur };
    if ('ordering' in b) next.ordering = b.ordering === true;
    if ('reservations' in b) next.reservations = b.reservations === true;
    if ('openingSoon' in b) next.openingSoon = b.openingSoon === true;
    if ('opensOn' in b) { next.opensOn = str(b.opensOn, 10); if (next.opensOn && !isDate(next.opensOn)) throw new HttpError(422, 'Check the first day.'); }
    if ('opensAt' in b) { next.opensAt = str(b.opensAt, 5); if (next.opensAt && !isTime(next.opensAt)) throw new HttpError(422, 'Check the time.'); }
    if ('daysOff' in b) next.daysOff = daysOff(b.daysOff);
    if ('noTables' in b) next.noTables = dayList(b.noTables);
    if ('popup' in b) next.popup = popupFields(b.popup);
    if ('facebook' in b) next.facebook = site(b.facebook, 'Facebook');
    if ('instagram' in b) next.instagram = site(b.instagram, 'Instagram');
    if ('announcement' in b) next.announcement = str(b.announcement, 160);
    if ('address' in b) next.address = str(b.address, 200);
    if ('street' in b) next.street = str(b.street, 200);
    if ('zip' in b) next.zip = str(b.zip, 10);
    if ('phone' in b) next.phone = str(b.phone, 30);
    if ('email' in b) next.email = str(b.email, 200);
    if ('prepMinutes' in b) {
      const n = Number(b.prepMinutes);
      if (!Number.isInteger(n) || n < 5 || n > 180) throw new HttpError(422, 'Enter a prep time from 5 to 180 minutes.');
      next.prepMinutes = n;
    }
    if ('hours' in b) {
      if (!Array.isArray(b.hours) || b.hours.length !== 7) throw new HttpError(422, 'Enter hours for every day.');
      next.hours = b.hours.map((h: any): DayHours => {
        if (h === null) return null;
        if (!isTime(h?.open) || !isTime(h?.close) || toMins(h.open) >= toMins(h.close)) throw new HttpError(422, 'Closing time must be later than opening time, before midnight.');
        return { open: h.open, close: h.close };
      });
    }
    await q('update settings set data = $1::jsonb where id = 1', [JSON.stringify(next)]);
    return feed();
  },

  'POST menu': async req => menuRow(one(await q(`insert into menu_items (menu, cat, note, name, descr, addons, opts, img, sold_out, online, sort)
    values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10, coalesce((select max(sort) from menu_items where menu = $1 and cat = $2), (select max(sort) + 10 from menu_items), 0)) returning *`, await menuFields(req)))),
  'PUT menu/:id': async (req, id) => menuRow(one(await q(`update menu_items set menu=$1, cat=$2, note=$3, name=$4, descr=$5, addons=$6, opts=$7::jsonb, img=$8, sold_out=$9, online=$10 where id=$11 returning *`, [...await menuFields(req), id]))),
  'PATCH menu/:id': async (req, id) => {
    const b = await body(req);
    return menuRow(one(await q('update menu_items set sold_out = coalesce($1, sold_out), online = coalesce($2, online) where id = $3 returning *',
      [typeof b.out === 'boolean' ? b.out : null, typeof b.online === 'boolean' ? b.online : null, id])));
  },
  'DELETE menu/:id': async (_r, id) => { await q('delete from menu_items where id = $1', [id]); return { ok: true }; },

  'POST events': async req => {
    const { vals, b } = await eventFields(req), dates = eventDates(vals[0], b);
    await q('insert into events (date, title, time, end_time, kind, note, series) select d, $2, $3, $4, $5, $6, $7 from unnest($1::text[]) d', [dates, ...vals.slice(1), dates.length > 1 ? newToken() : '']);
    return loadEvents();
  },
  'PUT events/:id': async (req, id) => {
    const { vals, later } = await eventFields(req), run = later ? await laterOnes(id) : [];
    const old = one(await q('select date from events where id = $1', [id]));
    await q('update events set date=$1, title=$2, time=$3, end_time=$4, kind=$5, note=$6 where id=$7', [...vals, id]);
    // A new date moves the later ones by the same number of days, so a Wednesday night can become a Thursday night.
    const days = Math.round((Date.parse(vals[0]) - Date.parse(old.date)) / 86400_000);
    for (const e of run) await q('update events set date=$1, title=$2, time=$3, end_time=$4, kind=$5, note=$6 where id=$7', [addDays(e.date, days), ...vals.slice(1), e.id]);
    return loadEvents();
  },
  'DELETE series/:id': async (_r, id) => { await q('delete from events where id = any($1::int[])', [[id, ...(await laterOnes(id)).map(e => e.id)]]); return loadEvents(); },
  'DELETE events/:id': async (_r, id) => { await q('delete from events where id = $1', [id]); return loadEvents(); },

  'POST types': async req => {
    const b = await body(req);
    await q('insert into event_types (id, name, color) values ($1, $2, $3)', ['t' + newToken().slice(0, 8), need(b.name, 40, 'Enter a name.'), color(b.color)]);
    return loadTypes();
  },
  'PUT types/:id': async (req, _id, raw) => {
    const b = await body(req);
    one(await q('update event_types set name = $1, color = $2 where id = $3 returning id', [need(b.name, 40, 'Enter a name.'), color(b.color), raw]));
    return loadTypes();
  },
  'DELETE types/:id': async (_r, _id, raw) => {
    if ((await q('select 1 from events where kind = $1 limit 1', [raw])).length) throw new HttpError(409, 'Events still use this type. Change or delete those events first.');
    await q('delete from event_types where id = $1', [raw]);
    return loadTypes();
  },

  'GET subscribers': async () => q(`select id, email, name, source, created_at as "createdAt" from subscribers order by id desc limit 5000`),
  'DELETE subscribers/:id': async (_r, id) => { await q('delete from subscribers where id = $1', [id]); return { ok: true }; },

  'POST spaces': async req => { await q('insert into spaces (name, blurb, best, img, bookable, seat) values ($1,$2,$3,$4,$5,$6)', await spaceFields(req)); return loadSpaces(); },
  'PUT spaces/:id': async (req, id) => { one(await q('update spaces set name=$1, blurb=$2, best=$3, img=$4, bookable=$5, seat=$6 where id=$7 returning id', [...await spaceFields(req), id])); return loadSpaces(); },
  'DELETE spaces/:id': async (_r, id) => { await q('delete from spaces where id = $1', [id]); return loadSpaces(); },
  'PATCH spaces/:id': async (req, id) => {
    const dir = (await body(req)).move === 'up' ? -1 : 1, all = await q('select id, sort from spaces order by sort, id'), i = all.findIndex(s => s.id === id), other = all[i + dir];
    if (i >= 0 && other) { await q('update spaces set sort = $1 where id = $2', [other.sort, id]); await q('update spaces set sort = $1 where id = $2', [all[i].sort, other.id]); }
    return loadSpaces();
  },

  'POST flyers': async req => flyerRow(one(await q('insert into flyers (img, title, date, time, end_date, end_time, note) values ($1,$2,$3,$4,$5,$6,$7) returning *', await flyerFields(req)))),
  'PUT flyers/:id': async (req, id) => flyerRow(one(await q('update flyers set img=$1, title=$2, date=$3, time=$4, end_date=$5, end_time=$6, note=$7 where id=$8 returning *', [...await flyerFields(req), id]))),
  'DELETE flyers/:id': async (_r, id) => { await q('delete from flyers where id = $1', [id]); return { ok: true }; },

  'POST images': async req => {
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > 3_000_000) throw new HttpError(413, 'That picture is too large. Use one under 3 MB.');
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new HttpError(415, 'That file is not a picture we can use.');
    const id = newToken();
    await q(`insert into images (id, mime, bytes) values ($1, 'image/jpeg', $2)`, [id, bytes]);
    return { url: `/api/images/${id}` };
  },
};
const color = (v: unknown) => { const s = str(v, 7); if (!/^#[0-9a-f]{6}$/i.test(s)) throw new HttpError(422, 'Choose a color.'); return s; };

const OWNER: Record<string, Handler> = {
  'GET team': async () => {
    const [staff, signups] = await Promise.all([q(`select user_id as "userId", name, role from staff where clerk = $1 order by role = 'off', created_at`, [CLERK_DOMAIN]), signUps()]);
    return { staff, signups };
  },
  'PATCH team/:id': async (req, id, raw) => {
    const role = (await body(req)).role;
    if (role !== 'owner' && role !== 'staff' && role !== 'off') throw new HttpError(422, 'Choose what they can do.');
    if ((await requireStaff(req, true)).userId === raw) throw new HttpError(409, "You can't change your own access. Ask another owner.");
    if (!(await q('update staff set role = $1 where user_id = $2 and clerk = $3 returning 1', [role, raw, CLERK_DOMAIN])).length) throw new HttpError(404, 'That person is no longer on the list.');
    return { ok: true };
  },
};

const handle = route<Ctx>(async (req, { params }) => {
  const path = (await params).path;
  if (path.length === 1 && path[0] === 'session') {
    if (req.method === 'POST') { const b = await body(req); if ('code' in b) await claim(req, need(b.code, 200, 'Enter your code.'), str(b.name, 80)); else await join(req, str(b.name, 80)); }
    return json(await session(req));
  }
  const key = `${req.method} ${path[0]}${path.length === 2 ? '/:id' : ''}`;
  const h = path.length <= 2 ? H[key] ?? OWNER[key] : undefined;
  await requireStaff(req, key in OWNER);
  if (!h) throw new HttpError(404, 'Not found.');
  const raw = path[1] ?? '', id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
  const out = await h(req, id, raw);
  return out instanceof Response ? out : json(out);
});
export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
