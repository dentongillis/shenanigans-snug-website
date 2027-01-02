import 'server-only';
import { Pool } from 'pg';
import { SEED_EVENTS, SEED_FLYERS, SEED_MENU, OLD_POPUP, SEED_SETTINGS, SEED_SPACES, SEED_TYPES } from './seed';

type Row = Record<string, any>;
type Client = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }> };
type Db = Client & { tx: <T>(fn: (c: Client) => Promise<T>) => Promise<T> };

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
/** Previews and local runs work without setup, on a throwaway in-memory database. The live site never does. */
export const TEMP_DB = !url && process.env.VERCEL_ENV !== 'production';

export class NoDatabase extends Error {
  constructor() { super('No database is connected'); }
}

const SCHEMA = `
create table if not exists settings (id int primary key check (id = 1), data jsonb not null);
create table if not exists menu_items (
  id serial primary key, menu text not null, cat text not null, note text not null default '', name text not null,
  descr text not null default '', addons text not null default '', opts jsonb not null, img text not null default '',
  sold_out boolean not null default false, online boolean not null default false, sort int not null default 0);
create table if not exists event_types (id text primary key, name text not null, color text not null, sort serial);
create table if not exists events (
  id serial primary key, date text not null, title text not null, time text not null default '',
  kind text not null, note text not null default '');
create index if not exists events_date on events (date);
create table if not exists flyers (
  id serial primary key, img text not null, title text not null, date text not null, time text not null default '',
  end_date text not null default '', end_time text not null default '', note text not null default '');
create table if not exists images (id text primary key, mime text not null, bytes bytea not null, created_at timestamptz not null default now());
create table if not exists orders (
  id serial primary key, token text not null unique, request_key text not null unique, name text not null, phone text not null, pickup text not null,
  pickup_at timestamptz not null, items jsonb not null, subtotal_cents int not null, note text not null default '',
  status text not null default 'new', created_at timestamptz not null default now());
create table if not exists reservations (
  id serial primary key, token text not null unique, date text not null, time text not null, guests int not null,
  name text not null, phone text not null, note text not null default '', status text not null default 'requested',
  source text not null default 'website', created_at timestamptz not null default now());
create index if not exists reservations_date on reservations (date);
create table if not exists inquiries (
  id serial primary key, kind text not null, name text not null, email text not null default '', phone text not null default '',
  date text not null default '', guests int, message text not null default '', status text not null default 'new',
  created_at timestamptz not null default now());
create table if not exists notifications (
  id serial primary key, kind text not null, ref_id int not null, title text not null, body text not null default '',
  read_at timestamptz, created_at timestamptz not null default now());
create table if not exists staff (
  user_id text primary key, name text not null, role text not null, created_at timestamptz not null default now());
create table if not exists staff_invites (
  id serial primary key, code_hash text not null unique, name text not null, role text not null,
  expires_at timestamptz not null, used_at timestamptz);
create table if not exists rate_hits (key text not null, at timestamptz not null default now());
create index if not exists rate_hits_key on rate_hits (key, at);
`;

/** Added after the first version. Safe to run again: databases made earlier pick these up the next time the site starts. */
const ADDED = `
create table if not exists subscribers (
  id serial primary key, email text not null unique, name text not null default '', source text not null default 'website',
  created_at timestamptz not null default now());
alter table inquiries add column if not exists topic text not null default '';
create table if not exists spaces (
  id serial primary key, name text not null, blurb text not null default '', best text not null default '', img text not null default '', sort serial);
alter table spaces add column if not exists bookable boolean not null default true;
alter table inquiries add column if not exists resume text not null default '';
create table if not exists text_people (
  user_id text primary key, phone text not null, kinds jsonb not null default '[]', quiet boolean not null default true, agreed_at timestamptz not null default now(),
  confirmed_at timestamptz, stopped text not null default '', code_hash text not null default '', code_until timestamptz not null default now(), code_tries int not null default 0);
create table if not exists texts (
  id serial primary key, user_id text not null, kind text not null, line text not null, due timestamptz not null default now(), tries int not null default 0,
  error text not null default '', sent_at timestamptz, created_at timestamptz not null default now());
create index if not exists texts_due on texts (due) where sent_at is null;
alter table reservations add column if not exists texts boolean not null default false;
create table if not exists guest_texts (
  id serial primary key, reservation_id int not null references reservations (id) on delete cascade, phone text not null, kind text not null, due timestamptz not null default now(),
  tries int not null default 0, error text not null default '', sid text not null default '', sent_at timestamptz);
create index if not exists guest_texts_due on guest_texts (due) where sent_at is null;
create table if not exists resumes (inquiry_id int primary key references inquiries (id) on delete cascade, mime text not null, bytes bytea not null);
alter table staff add column if not exists clerk text not null default 'poetic-moccasin-9220.clerk.accounts.dev';
alter table spaces add column if not exists seat text not null default '';
alter table reservations add column if not exists seat text not null default '';
alter table events add column if not exists end_time text not null default '';
alter table events add column if not exists series text not null default '';
create table if not exists site_updates (name text primary key, done_at timestamptz not null default now());
create table if not exists airtable_queue (
  kind text not null, ref_id int not null, rev int not null default 1, tries int not null default 0, error text not null default '',
  hold_until timestamptz not null default now(), data jsonb, primary key (kind, ref_id));
create or replace function airtable_touch() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    insert into airtable_queue (kind, ref_id, data) values (tg_argv[0] || '_gone', old.id, to_jsonb(old)) on conflict do nothing;
    return old;
  end if;
  insert into airtable_queue (kind, ref_id) values (tg_argv[0], new.id) on conflict (kind, ref_id) do update set rev = airtable_queue.rev + 1;
  return new;
end $$;
drop trigger if exists airtable_copy on orders;
create trigger airtable_copy after insert or update on orders for each row execute function airtable_touch('order');
drop trigger if exists airtable_copy on reservations;
create trigger airtable_copy after insert or update on reservations for each row execute function airtable_touch('reservation');
drop trigger if exists airtable_copy on inquiries;
create trigger airtable_copy after insert or update on inquiries for each row execute function airtable_touch('inquiry');
drop trigger if exists airtable_copy on subscribers;
create trigger airtable_copy after insert or update or delete on subscribers for each row execute function airtable_touch('subscriber');
insert into airtable_queue (kind, ref_id) select 'order', id from orders union all select 'reservation', id from reservations
  union all select 'inquiry', id from inquiries union all select 'subscriber', id from subscribers on conflict do nothing;
`;
async function seedSpaces(c: Client) {
  if ((await c.query('select 1 from spaces limit 1')).rows.length) return;
  for (const s of SEED_SPACES) await c.query('insert into spaces (name, blurb, best, img, bookable, seat) values ($1,$2,$3,$4,$5,$6)', [s.name, s.blurb, s.best, s.img, s.bookable, s.seat]);
}

const seedEvents = (c: Client) => c.query(`insert into events (date, title, time, end_time, kind, note)
  select date, title, time, "end", kind, note from jsonb_to_recordset($1::jsonb) as r(date text, title text, time text, "end" text, kind text, note text)`, [JSON.stringify(SEED_EVENTS)]);

/** Marks a run-once update as done. False if it already ran. */
const first = async (c: Client, name: string) => (await c.query('insert into site_updates (name) values ($1) on conflict do nothing returning name', [name])).rows.length > 0;
const OPENING = '2026-12-24 opening calendar', SEATS = '2026-12-28 seating', TEAM = '2026-12-29 team without invite codes', RESUMES = '2026-12-29 resumes', TEXTS = '2026-12-30 text alerts', GUESTS = '2026-12-31 guest texts', INSIDE = '2027-01-01 inside or outside';
/** Every run-once update. A database that is missing any of them gets the ones it lacks. */
const UPDATES = [OPENING, SEATS, TEAM, RESUMES, TEXTS, GUESTS, INSIDE];
/** Runs once. Takes the example line-up off the calendar (kept in events_removed), puts up opening day, and sets when bookings start.
 *  Online ordering used to wait for "Opening soon" to be switched off. Its own switch now decides, so it starts switched off. */
async function openingCalendar(c: Client) {
  if (!(await first(c, OPENING))) return;
  await c.query('create table if not exists events_removed as select *, now() as removed_at from events');
  await c.query('delete from events');
  await seedEvents(c);
  await c.query(`update settings set data = data || $1::jsonb || case when (data->>'openingSoon')::boolean then '{"ordering":false}'::jsonb else '{}'::jsonb end where id = 1`,
    [JSON.stringify({ opensOn: SEED_SETTINGS.opensOn, opensAt: SEED_SETTINGS.opensAt })]);
}

/** Runs once. Gives the spaces their seating names. A space staff have renamed is still found by its photo. */
async function nameSeats(c: Client) {
  if (!(await first(c, SEATS))) return;
  for (const s of SEED_SPACES) if (s.seat) await c.query(`update spaces set seat = $1 where seat = '' and (name = $2 or img = $3)`, [s.seat, s.name, s.img]);
}

/** Runs once. Guests now choose inside or outside, not a spot. Bookings already made keep what the guest asked for. */
async function insideOrOutside(c: Client) {
  if (await first(c, INSIDE)) await c.query(`update spaces set seat = 'Inside' where seat in ('By Bar', 'By Stage')`);
}

async function prepare(db: Db, exec: (sql: string) => Promise<unknown>) {
  if (url) {
    const { rows } = await db.query(`select to_regclass('public.settings') is not null as ok`);
    if (rows[0].ok && (await db.query('select 1 from settings where id = 1')).rows.length) {
      const has = async (c: Client) => (await c.query(`select to_regclass('public.site_updates') is not null as ok`)).rows[0].ok && (await c.query('select 1 from site_updates where name = any($1)', [UPDATES])).rows.length === UPDATES.length;
      if (!(await has(db))) await db.tx(async c => {
        await c.query('select pg_advisory_xact_lock(727274)');
        if (await has(c)) return;
        await c.query(ADDED);
        await seedSpaces(c);
        await openingCalendar(c);
        await nameSeats(c);
        await insideOrOutside(c);
        for (const name of UPDATES) await first(c, name);
      });
      await db.query(`update settings set data = jsonb_set(data, '{popup}', $1::jsonb) where id = 1 and data->'popup'->>'title' = $2 and data->'popup'->>'message' = $3`,
        [JSON.stringify(SEED_SETTINGS.popup), OLD_POPUP.title, OLD_POPUP.message]);
      return;
    }
  }
  await exec(SCHEMA + ADDED);
  await db.tx(async c => {
    if (url) await c.query('select pg_advisory_xact_lock(727274)');
    if ((await c.query('select 1 from settings where id = 1')).rows.length) return;
    await c.query(`insert into menu_items (menu, cat, note, name, descr, addons, opts, img, online, sort)
      select menu, cat, note, name, "desc", addons, opts, img, online, (ord * 10)::int
      from jsonb_array_elements($1::jsonb) with ordinality as e(v, ord),
      jsonb_to_record(v) as r(menu text, cat text, note text, name text, "desc" text, addons text, opts jsonb, img text, online boolean)
      order by ord`, [JSON.stringify(SEED_MENU)]);
    for (const t of SEED_TYPES) await c.query('insert into event_types (id, name, color) values ($1, $2, $3)', [t.id, t.name, t.color]);
    await seedEvents(c);
    for (const name of UPDATES) await first(c, name);
    for (const f of SEED_FLYERS)
      await c.query('insert into flyers (img, title, date, time, end_date, end_time, note) values ($1,$2,$3,$4,$5,$6,$7)',
        [f.img, f.title, f.date, f.time, f.end, f.endTime, f.note]);
    await seedSpaces(c);
    await c.query('insert into settings (id, data) values (1, $1::jsonb)', [JSON.stringify(SEED_SETTINGS)]);
  });
}

async function connect(): Promise<Db> {
  if (url) {
    const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
    pool.on('error', e => console.error('database pool', e.message));
    const db: Db = {
      query: (s, p) => pool.query(s, p as any[]),
      async tx(fn) {
        const c = await pool.connect();
        try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
        catch (e) { await c.query('rollback').catch(() => {}); throw e; }
        finally { c.release(); }
      },
    };
    await prepare(db, s => db.tx(async c => { await c.query('select pg_advisory_xact_lock(727274)'); await c.query(s); }));
    return db;
  }
  if (!TEMP_DB) throw new NoDatabase();
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = new PGlite();
  const db: Db = {
    query: (s, p) => lite.query<Row>(s, p as any[]),
    tx: fn => lite.transaction(t => fn({ query: (s, p) => t.query<Row>(s, p as any[]) })) as Promise<any>,
  };
  await prepare(db, s => lite.exec(s));
  return db;
}

const g = globalThis as unknown as { snugDb?: Promise<Db> };
export function db(): Promise<Db> {
  if (!g.snugDb) {
    g.snugDb = connect();
    g.snugDb.catch(() => { g.snugDb = undefined; });
  }
  return g.snugDb;
}
export async function q(sql: string, params?: unknown[]): Promise<Row[]> {
  return (await (await db()).query(sql, params)).rows;
}
