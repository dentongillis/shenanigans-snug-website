import 'server-only';
import { NoDatabase, q } from './db';
import { SEED_FLYERS, SEED_MENU, SEED_SETTINGS, SEED_SPACES, SEED_TYPES, SEED_EVENTS } from './seed';
import type { EventType, Flyer, MenuItem, PubEvent, Seat, Settings, Space } from './types';

/** Public pages keep working from the built-in menu and calendar if the database is missing or down. */
async function orSeed<T>(load: () => Promise<T>, seed: () => T): Promise<T> {
  try { return await load(); }
  catch (e) { if (!(e instanceof NoDatabase)) console.error('content fallback', e); return seed(); }
}

export const menuRow = (r: any): MenuItem => ({
  id: r.id, menu: r.menu, cat: r.cat, note: r.note, name: r.name, desc: r.descr, addons: r.addons, opts: r.opts, img: r.img, out: r.sold_out, online: r.online,
});
export const flyerRow = (r: any): Flyer => ({
  id: r.id, img: r.img, title: r.title, date: r.date, time: r.time, end: r.end_date, endTime: r.end_time, note: r.note,
});

export const loadSettings = async (): Promise<Settings> => ({ ...SEED_SETTINGS, ...(await q('select data from settings where id = 1'))[0]?.data });
export const loadMenu = async () => (await q('select * from menu_items order by sort, id')).map(menuRow);
export const loadEvents = async () => (await q('select id, date, title, time, end_time as "end", kind, note, series from events order by date, time, id')) as PubEvent[];
export const loadTypes = async () => (await q('select id, name, color from event_types order by sort')) as EventType[];
export const loadFlyers = async () => (await q('select * from flyers order by date, id')).map(flyerRow);

export const loadSpaces = async () => (await q('select id, name, blurb, best, img, bookable, seat from spaces order by sort, id')) as Space[];
/** The seating choices on a table booking. They come from the spaces, so staff change them in Website. */
export function seatsOf(spaces: Space[]): Seat[] {
  const all = new Map<string, string[]>();
  for (const s of spaces) if (s.bookable && s.seat) all.set(s.seat, [...(all.get(s.seat) ?? []), s.name]);
  return [...all].map(([seat, names]) => ({ seat, spaces: names }));
}

export const getSpaces = () => orSeed(loadSpaces, () => SEED_SPACES);
export const getSettings = () => orSeed(loadSettings, () => SEED_SETTINGS);
export const getMenu = () => orSeed(loadMenu, () => SEED_MENU);
export const getEvents = () => orSeed(loadEvents, () => SEED_EVENTS);
export const getTypes = () => orSeed(loadTypes, () => SEED_TYPES);
export const getFlyers = () => orSeed(loadFlyers, () => SEED_FLYERS);
