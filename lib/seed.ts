import menu from '../data/menu.json';
import realEvents from '../data/real-events.json';
import type { EventType, Flyer, MenuItem, PubEvent, Settings, Space } from './types';
import { addDays, azNow, dowOf } from './time';

export const MENU_TABS = [
  { key: 'Main Menu', label: 'Food', slug: 'food' },
  { key: 'Happy Hour (Mon–Fri 1–6 PM)', label: 'Happy hour', slug: 'happy-hour' },
  { key: 'Breakfast Libations', label: 'Morning drinks', slug: 'morning-drinks' },
] as const;

const wk = { open: '11:00', close: '22:00' }, we = { open: '08:00', close: '22:00' };
/** The first pop-up, from before there was a date. lib/db.ts swaps it for the one below, unless staff have changed it. */
export const OLD_POPUP = { title: 'Opening soon', message: "Shenanigan's Snug is getting ready to pour. Leave your email and you'll be the first to know when the doors open." };
export const SEED_SETTINGS: Settings = {
  announcement: '', ordering: true, reservations: true, prepMinutes: 25, openingSoon: true,
  popup: {
    on: true, title: 'Opening', date: '2027-01-07', img: '', button: '', link: '', signup: true, until: '2027-01-07',
    message: "The doors open and the first pints are poured. Leave your email and we'll keep you posted until then.",
  },
  address: 'Corner of Tatum & Dynamite', phone: '', email: '', facebook: '', instagram: '', hours: [we, wk, wk, wk, wk, wk, we],
};
export const SEED_MENU: MenuItem[] = (menu as Omit<MenuItem, 'id' | 'out'>[]).map((m, i) => ({ ...m, id: i + 1, out: false }));
export const SEED_TYPES: EventType[] = [
  { id: 'music', name: 'Live music', color: '#f0a93b' }, { id: 'trivia', name: 'Trivia', color: '#7cc7ff' },
  { id: 'sport', name: 'Game day', color: '#b9f27c' }, { id: 'special', name: 'Special event', color: '#ff7a8a' },
];
export const SEED_SPACES: Space[] = [
  { id: 1, name: 'The Pitch & Pint', bookable: true, img: '/img/space-pitch.webp', best: 'Catching the game with a pint in hand.', blurb: 'Our main bar and gathering place, serving Irish beers on tap, a full line of Irish whiskey and your favorite pub fare.' },
  { id: 2, name: 'The Blarney', bookable: false, img: '/img/space-blarney.webp', best: 'A slow weekend morning with the whole crew.', blurb: 'Our signature Bloody Mary bar, featuring classic, spicy, loaded and Irish-style creations.' },
  { id: 3, name: 'The Shamrock Stage', bookable: true, img: '/img/space-stage.webp', best: 'Live music nights and private events.', blurb: 'The heart of our live entertainment, featuring local bands, Irish music and special events.' },
  { id: 4, name: 'The Paddy Patio', bookable: true, img: '/img/space-patio.webp', best: 'Long lunches and watch parties in the fresh air.', blurb: 'Our outdoor patio, the perfect spot to enjoy great food, cold drinks and live sports in a relaxed, Irish atmosphere.' },
];
export const SEED_FLYERS: Flyer[] = [{
  id: 1, img: '/img/flyers/turkey-bowl-2026.jpg', title: '8th Annual Turkey Bowl', date: '2026-11-18', time: '10:00', end: '2026-11-29', endTime: '22:00',
  note: 'Sign up now! Turkey bowling starts at noon on Wednesday, November 25. $80 per team, 4 players per team, and free team T-shirts. Live music by Danny Walls & The Canyon Walls Band from 5 to 9 PM. Fun for the whole family!',
}];

/** The same calendar the first version of the site showed: confirmed months, plus the example weekly line-up everywhere else. */
export function seedEvents(): PubEvent[] {
  const real = realEvents as Record<string, Omit<PubEvent, 'id'>[]>;
  const out: Omit<PubEvent, 'id'>[] = Object.values(real).flat();
  const today = azNow().date, start = today.slice(0, 8) + '01';
  for (let i = 0; i < 365; i++) {
    const date = addDays(start, i), dow = dowOf(date);
    if (real[date.slice(0, 7)]) continue;
    if (dow === 3) out.push({ date, title: 'Pub trivia night', time: '19:00', kind: 'trivia', note: 'Teams of up to six. Winners drink for less.' });
    if (dow === 5) out.push({ date, title: 'Friday live music', time: '19:00', kind: 'music', note: 'Local bands, no cover.' });
    if (dow === 6) out.push({ date, title: 'Saturday live music', time: '19:00', kind: 'music', note: 'Local bands, no cover.' });
    if (dow === 0) out.push({ date, title: 'Sunday football', time: '11:00', kind: 'sport', note: 'Every game on, breakfast until noon.' });
    if (date.endsWith('-03-17')) out.push({ date, title: "St. Patrick's Day party", time: '', kind: 'special', note: 'Bagpipers, Irish dancers and green beer.' });
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((e, i) => ({ ...e, id: i + 1 }));
}
