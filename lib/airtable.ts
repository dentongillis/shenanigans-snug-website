import 'server-only';
import { TEMP_DB, q } from './db';
import { money } from './order';
import type { OrderLine } from './types';

/* A one-way copy of what guests send, kept in the pub's Airtable base for reading, sorting and automations.
   The database stays in charge. Triggers in lib/db.ts put every new or changed row in `airtable_queue`, and `sync`
   works through it after the guest already has an answer, so a slow or broken Airtable never holds up an order. */

const BASE = process.env.AIRTABLE_BASE_ID || 'appb4JZ5kuOgAHIbc', API = process.env.AIRTABLE_API_URL || 'https://api.airtable.com';
const token = process.env.AIRTABLE_TOKEN?.trim() || '';
/** Never from a throwaway database: its numbering starts again at 1 and would write over real rows. */
export const AIRTABLE_ON = !!token && !TEMP_DB;
/** Rows from a preview with its own database get their own keys, so they can't touch live ones. */
const key = (id: number | string) => (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production' ? `test-${id}` : String(id));

/* `key` is the Site ID column. Airtable only matches rows on plain types such as text, not on email fields.
   Fields go by id, so renaming a column or a table in Airtable breaks nothing. */
const T = {
  orders: { id: 'tbl3umneeBgmoMm98', key: 'fldqz28j0poz1eXcf' },
  tables: { id: 'tblMenntyTDnotINN', key: 'fldqqwtLjChFkxctn' },
  party: { id: 'tblHqQe7iRYlnm8Ko', key: 'fldAU2ZfLdbF4uLyJ' },
  message: { id: 'tblzDJuhyeLUqndoN', key: 'fldQa6aJEpaFWLhWF' },
  jobs: { id: 'tblCWalLWC9cqjn0s', key: 'fld9S7SZifhdN6wSQ' },
  news: { id: 'tblfXbQcB7C6uNx2I', key: 'fldsm70w046Klq9xw' },
};
type Target = keyof typeof T;
type Row = Record<string, any>;
type Fields = Record<string, string | number | null>;

const ORDER: Row = { new: 'New', preparing: 'Being made', ready: 'Ready', completed: 'Picked up', cancelled: 'Cancelled' };
const TABLE: Row = { requested: 'Needs an answer', confirmed: 'Confirmed', seated: 'Seated', declined: 'Declined', cancelled: 'Cancelled', no_show: 'No-show' };
const WHERE: Row = { popup: 'Pop-up', contact: 'Contact page', footer: 'Bottom of the site', website: 'Website' };
const iso = (d: unknown) => new Date(d as string).toISOString();
const line = (i: OrderLine) => `${i.qty} × ${[i.name, i.option, ...i.addons].filter(Boolean).join(', ')}, ${money(i.cents)}${i.note ? `\n     Request: ${i.note}` : ''}`;

const order = (o: Row): [Target, Fields] => ['orders', {
  fldqz28j0poz1eXcf: key(o.id), fldbpAFdzcWI94SDd: `#${100 + o.id}`, fldksQYQ299O0xHIH: ORDER[o.status], fld2FZNe98Y61vtzf: o.name, fldSt9U4rEAkkcfLn: o.phone,
  fld0ZM8MiwNahFNjw: (o.items as OrderLine[]).map(line).join('\n'), fldz3AkIkgeOUiLIq: o.note, fldve5CzA2Mg8BNLs: o.subtotal_cents / 100, fldiMwEPKwuXQm51P: iso(o.pickup_at), fldQgfmx80zjHYG4R: iso(o.created_at),
}];
const table = (r: Row): [Target, Fields] => ['tables', {
  fldqqwtLjChFkxctn: key(r.id), fldEFQxFaRKAdyv8w: r.name, fldOv2ZtA2tQEvjm3: TABLE[r.status], fldj0nEkzRR5M0XR8: iso(`${r.date}T${r.time}:00-07:00`), fld9OCLwurkQ4ub8M: r.guests, fldsEnGA4bxajPQvZ: r.phone,
  fld7eOsI7UTrLnfpA: r.note, fldBazxTPOdhQQvSS: r.seat || null, fldekuG8jXlGeSe3i: r.source === 'staff' ? 'Staff' : 'Website', fld5rkiCKoIs81tiP: iso(r.created_at),
}];
function inquiry(i: Row): [Target, Fields] {
  const status = i.status === 'handled' ? 'Handled' : 'New';
  if (i.kind === 'party') return ['party', {
    fldAU2ZfLdbF4uLyJ: key(i.id), fldNcBUy3MHS1SjOt: i.name, fld6yribjwOrj7lMT: status, fld9dBiXflQNH3sSx: i.date || null, fldtJWMbKUjr7Y047: i.guests, fldnzet4MV3V6qcQ8: i.topic, fldoanARoYRHZT1cN: i.email,
    fldYZJ82P35Y0uqtn: i.phone, fld8llE5ID9ZYzCsS: i.message, fldgB2rfJClc9i8gy: iso(i.created_at),
  }];
  if (i.topic === 'Jobs') {
    const m = /^Interested in: (.+)\n+([\s\S]*)$/.exec(i.message);
    return ['jobs', {
      fld9S7SZifhdN6wSQ: key(i.id), fld3JqnUOxtsAkotp: i.name, fldte1FyENy3yHKHK: status, fldhVfsZLa2gGwmvR: m?.[1] ?? '', fldk22TJvyDAbg8ng: m?.[2] ?? i.message, fldZpeixzwdUhda0a: i.email,
      fldxUsJdpWXcQ33B2: i.phone, fldFMVbWMlyYZrzzG: i.resume, fldsobTHAmhtXi6ID: iso(i.created_at),
    }];
  }
  return ['message', {
    fldQa6aJEpaFWLhWF: key(i.id), fldqKJ3S7TzsS2L2r: i.name, fldupiwf6jtNCFTq7: status, fldpWYjnhXHKIP7mA: i.topic, fldce9c3GluCRF80G: i.message, fldDJEfAZn2dS3RVG: i.email, fldKmzQ6N86lcqmZt: i.phone,
    fld4ysLs6SirWhpUB: iso(i.created_at),
  }];
}
const news = (s: Row, on: boolean): [Target, Fields] => ['news', {
  // By address, so someone who leaves and signs up again stays on one row.
  fldsm70w046Klq9xw: key(s.email), fldUjb4hxe3STqnGt: s.email, fldkgHXfIdRmgp3EI: on ? 'Subscribed' : 'Unsubscribed', fldACROYw2cPLyc30: s.name, fldygGlNhP2NDIfnf: iso(s.created_at), fldjiLB2qKCHHjRFx: WHERE[s.source] ?? 'Website',
}];

type Job = { kind: string; ref_id: number; rev: number; tries: number; data: Row | null };
const SOURCE: Record<string, [string, (r: Row) => [Target, Fields]]> = {
  order: ['orders', order], reservation: ['reservations', table], inquiry: ['inquiries', inquiry], subscriber: ['subscribers', s => news(s, true)],
};
/** The row as it is right now, ready for Airtable. Null when there is nothing left to copy. */
async function build(j: Job): Promise<[Target, Fields] | null> {
  if (j.kind === 'subscriber_gone') return (await q('select 1 from subscribers where email = $1', [j.data!.email])).length ? null : news(j.data!, false);
  const [from, make] = SOURCE[j.kind], [r] = await q(`select * from ${from} where id = $1`, [j.ref_id]);
  return r ? make(r) : null;
}

class Refused extends Error { constructor(public status: number, message: string) { super(message); } }
const WHY: Record<number, string> = {
  401: 'Airtable did not accept the key. Check AIRTABLE_TOKEN in Vercel.', 403: 'The Airtable key is not allowed to change this base.',
  404: 'Airtable could not find the base or one of its tables. The key may not have access, or a table was deleted.', 429: 'Airtable is busy or over its monthly limit.',
};
async function send(target: Target, rows: Fields[]) {
  const t = T[target];
  let r: Response;
  try {
    r = await fetch(`${API}/v0/${BASE}/${t.id}`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ performUpsert: { fieldsToMergeOn: [t.key] }, typecast: true, records: rows.map(fields => ({ fields })) }),
    });
  } catch { throw new Refused(0, 'Airtable could not be reached.'); }
  if (!r.ok) throw new Refused(r.status, WHY[r.status] ?? `Airtable answered ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
}

const done = async (j: Job) => {
  // If the row changed while it was on its way, keep it in line and send the newer version next.
  if (!(await q('delete from airtable_queue where kind = $1 and ref_id = $2 and rev = $3 returning 1 as ok', [j.kind, j.ref_id, j.rev])).length)
    await q(`update airtable_queue set hold_until = now(), tries = 0, error = '' where kind = $1 and ref_id = $2`, [j.kind, j.ref_id]);
};
/** Waits longer after each failure: 1 minute, 2, 4, up to an hour. Nothing is ever dropped. */
const later = (j: Job, why: string) =>
  q(`update airtable_queue set tries = tries + 1, error = $3, hold_until = now() + least(60 * power(2, least(tries, 6)), 3600) * interval '1 second' where kind = $1 and ref_id = $2`, [j.kind, j.ref_id, why]);

/** Copies whatever is waiting. Safe to run from several places at once: each run holds its rows for a minute. */
export async function sync() {
  if (!AIRTABLE_ON) return;
  const stop = Date.now() + 20_000;
  try {
    while (Date.now() < stop) {
      const jobs = (await q(`update airtable_queue set hold_until = now() + interval '60 seconds' where (kind, ref_id) in
        (select kind, ref_id from airtable_queue where hold_until <= now() order by (kind = 'subscriber_gone') desc, ref_id limit 50 for update skip locked) returning kind, ref_id, rev, tries, data`)) as Job[];
      if (!jobs.length) return;
      const groups = new Map<Target, { j: Job; fields: Fields }[]>();
      for (const j of jobs) {
        const b = await build(j);
        if (!b) await done(j); else groups.set(b[0], [...(groups.get(b[0]) ?? []), { j, fields: b[1] }]);
      }
      const parts = [...groups].flatMap(([t, all]) => Array.from({ length: Math.ceil(all.length / 10) }, (_, i) => ({ t, part: all.slice(i * 10, i * 10 + 10) })));
      for (let n = 0; n < parts.length; n++) {
        const { t, part } = parts[n];
        try { await send(t, part.map(p => p.fields)); for (const p of part) await done(p.j); }
        catch (e) {
          const why = (e as Error).message;
          // One bad row must not hold up the nine sent with it.
          if (e instanceof Refused && e.status === 422 && part.length > 1) { parts.push(...part.map(p => ({ t, part: [p] }))); continue; }
          console.error('airtable', why);
          if (e instanceof Refused && e.status === 422) { await later(part[0].j, why); continue; }
          for (const rest of parts.slice(n)) for (const p of rest.part) await later(p.j, why);
          return;
        }
        await new Promise(r => setTimeout(r, 220)); // Airtable allows 5 requests a second
      }
    }
  } catch (e) { console.error('airtable sync', e); }
}

export async function airtableStatus() {
  if (!AIRTABLE_ON) return { on: false, waiting: 0, error: '' };
  const [r] = await q(`select count(*)::int as n, coalesce((select error from airtable_queue where error <> '' order by hold_until desc limit 1), '') as error from airtable_queue`);
  return { on: true, waiting: r.n as number, error: r.error as string };
}
export async function syncNow() { await q('update airtable_queue set hold_until = now() where tries > 0'); await sync(); return airtableStatus(); }
