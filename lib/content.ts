import 'server-only';
import { NoDatabase, TEMP_DB, q } from './db';
import { SEED_FLYERS, SEED_MENU, SEED_SETTINGS, SEED_SPACES, SEED_TYPES, seedEvents } from './seed';
import type { EventType, Flyer, MenuItem, PubEvent, Settings, Space } from './types';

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
/** Real guests can't order before the doors open. Previews can, so staff can try it: nothing there reaches a kitchen. */
export const canOrder = (s: Settings) => s.ordering && (!s.openingSoon || TEMP_DB);
export const loadMenu = async () => (await q('select * from menu_items order by sort, id')).map(menuRow);
export const loadEvents = async () => (await q('select id, date, title, time, kind, note from events order by date, time, id')) as PubEvent[];
export const loadTypes = async () => (await q('select id, name, color from event_types order by sort')) as EventType[];
export const loadFlyers = async () => (await q('select * from flyers order by date, id')).map(flyerRow);

export const loadSpaces = async () => (await q('select id, name, blurb, best, img, bookable from spaces order by sort, id')) as Space[];

export const getSpaces = () => orSeed(loadSpaces, () => SEED_SPACES);
export const getSettings = () => orSeed(loadSettings, () => SEED_SETTINGS);
export const getMenu = () => orSeed(loadMenu, () => SEED_MENU);
export const getEvents = () => orSeed(loadEvents, seedEvents);
export const getTypes = () => orSeed(loadTypes, () => SEED_TYPES);
export const getFlyers = () => orSeed(loadFlyers, () => SEED_FLYERS);
