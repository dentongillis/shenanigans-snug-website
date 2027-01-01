export type Opt = { label: string; price: number };
export type MenuItem = {
  id: number; menu: string; cat: string; note: string; name: string; desc: string;
  addons: string; opts: Opt[]; img: string; out: boolean; online: boolean;
};
export type EventType = { id: string; name: string; color: string };
/** `end` is a time, 'late' for "Noon on", or empty. Events made together by repeating share a `series`. */
export type PubEvent = { id: number; date: string; title: string; time: string; end: string; kind: string; note: string; series: string };
export type Flyer = { id: number; img: string; title: string; date: string; time: string; end: string; endTime: string; note: string };
export type DayHours = { open: string; close: string } | null;
/** Days guests can't book online. `closed` also stops pickup orders. Guests see the reason. */
export type DayOff = { id: string; from: string; to: string; reason: string; closed: boolean };
/** The message that opens over the landing page. `until` is the last day it shows; empty means no end. */
/** With a `date`, the pop-up becomes an announcement: the title sits small above the date in big letters. */
export type Popup = { on: boolean; title: string; date?: string; message: string; img: string; button: string; link: string; signup: boolean; until: string };
export type Space = { id: number; name: string; blurb: string; best: string; img: string; /** False for walk-up spots: no booking button, and not offered for private events. */ bookable: boolean; /** What table bookings call this spot, such as "By Bar". Empty leaves it out of the seating choices. */ seat: string };
export type Seat = { seat: string; spaces: string[] };
export type Subscriber = { id: number; email: string; name: string; source: string; createdAt: string };
export type Settings = {
  announcement: string; ordering: boolean; reservations: boolean; prepMinutes: number;
  openingSoon: boolean; popup: Popup;
  /** `address` is the corner people know it by; `street` and `zip` are the postal address, used for maps too. */
  address: string; street: string; zip: string; phone: string; email: string; facebook: string; instagram: string;
  hours: DayHours[]; // index 0 = Sunday
  /** Nothing can be booked or picked up before this day and time. Empty means no limit. */
  opensOn: string; opensAt: string;
  daysOff: DayOff[]; noTables: number[]; // weekdays without online table booking, 0 = Sunday
};
/** What decides which days and times guests can choose. */
export type Rules = Pick<Settings, 'hours' | 'opensOn' | 'opensAt' | 'daysOff' | 'noTables'>;
export type OrderLine = { name: string; option: string; addons: string[]; note: string; qty: number; cents: number };
export type Order = {
  id: number; name: string; phone: string; pickup: string; pickupAt: string; items: OrderLine[];
  subtotalCents: number; note: string; status: string; createdAt: string;
};
export type Reservation = {
  id: number; date: string; time: string; guests: number; name: string; phone: string; note: string;
  /** Where they asked to sit. Empty means no preference. */
  seat: string;
  /** They asked for texts about this booking. `told` is the last one about its status. */
  texts: boolean; told: { kind: string; sent: boolean; error: string } | null;
  status: string; source: string; createdAt: string;
};
export type Inquiry = {
  id: number; kind: 'party' | 'message'; name: string; email: string; phone: string; date: string;
  guests: number | null; message: string; topic: string;
  /** File name of the resume on a job application, or empty. */
  resume: string; status: string; createdAt: string;
};
export type Notice = { id: number; kind: string; refId: number; title: string; body: string; read: boolean; createdAt: string };
export type StaffMember = { userId: string; name: string; role: 'owner' | 'staff' };
