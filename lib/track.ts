import 'server-only';
import { q } from './db';

/** What a guest sees on their private confirmation link. */
export async function track(token: string) {
  const [o] = await q('select * from orders where token = $1', [token]);
  if (o) return { kind: 'order' as const, number: 100 + o.id, name: o.name as string, status: o.status as string, pickup: o.pickup as string,
    items: o.items as { name: string; option: string; addons: string[]; note: string; qty: number; cents: number }[], subtotalCents: o.subtotal_cents as number };
  const [r] = await q('select * from reservations where token = $1', [token]);
  if (r) return { kind: 'reservation' as const, name: r.name as string, status: r.status as string, date: r.date as string, time: r.time as string, guests: r.guests as number, seat: r.seat as string };
  return null;
}
export type Tracked = NonNullable<Awaited<ReturnType<typeof track>>>;
