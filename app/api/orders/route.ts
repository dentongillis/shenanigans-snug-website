import { loadMenu, loadSettings } from '@/lib/content';
import { q } from '@/lib/db';
import { HttpError, body, json, limit, need, newToken, notify, phone, route, str } from '@/lib/http';
import { OrderError, money, priceOrder } from '@/lib/order';
import { plain } from '@/lib/text-format';
import { azNow, fmtDate, fmtTime, pickupSlots } from '@/lib/time';

export const POST = route(async req => {
  const b = await body(req);
  if (str(b.website, 100)) return json({ ok: true }); // hidden field that only bots fill in
  await limit(req, 'order', 8);
  const [settings, menu] = [await loadSettings(), await loadMenu()];
  if (!settings.ordering) throw new HttpError(409, settings.openingSoon ? "Online ordering isn't open yet. We can't wait to cook for you." : 'Online ordering is paused right now. Please stop in or try again later.');
  const name = need(b.name, 80, 'Enter a name for the order.'), tel = phone(b.phone);
  const key = need(b.key, 60, 'Refresh the page and try again.');
  let priced;
  try { priced = priceOrder(b.lines, menu); }
  catch (e) { if (e instanceof OrderError) throw new HttpError(422, e.message); throw e; }

  const now = azNow(), slot = pickupSlots(settings, settings.prepMinutes, now).find(s => s.value === b.pickup);
  if (!slot) throw new HttpError(422, "That pickup time isn't available any more. Refresh the page to see the latest times.");
  const at = slot.value === 'asap' ? new Date(Date.now() + settings.prepMinutes * 60_000) : new Date(slot.value + ':00-07:00');

  // The real day, not "Tomorrow": the guest and the kitchen may read this the next day.
  const day = slot.value.slice(0, 10), when = slot.value === 'asap' ? 'ASAP' : `${day === now.date ? '' : `${fmtDate(day)}, `}${fmtTime(slot.value.slice(11))}`;
  const [row] = await q(`insert into orders (token, request_key, name, phone, pickup, pickup_at, items, subtotal_cents, note)
    values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9) on conflict (request_key) do nothing returning id, token`,
    [newToken(), key, name, tel, when, at.toISOString(), JSON.stringify(priced.items), priced.subtotalCents, str(b.note, 400)]);
  if (!row) return json({ token: (await q('select token from orders where request_key = $1', [key]))[0].token });
  const count = priced.items.reduce((s, i) => s + i.qty, 0);
  await notify('order', row.id, `New order #${100 + row.id} from ${name}`, `${count} item${count === 1 ? '' : 's'}, ${money(priced.subtotalCents)}. Pickup: ${when}`,
    'orders', `New order #${100 + row.id}. ${plain(name)}, ${count} item${count === 1 ? '' : 's'}, pickup ${when}.`);
  return json({ token: row.token }, 201);
});
