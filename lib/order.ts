import type { MenuItem, OrderLine } from './types.ts';

export type CartLine = { id: number; opt: number; addons: number[]; note: string; qty: number };
export type Addon = { name: string; price: number };

/** Turns "Add cheese +$1.00; bacon +$3.00" into priced choices. */
export function parseAddons(text: string): Addon[] {
  return text.split(';').flatMap(part => {
    const m = part.trim().match(/^(?:add\s+)?(.+?)\s*\+\s*\$(\d+(?:\.\d{1,2})?)$/i);
    if (!m) return [];
    return [{ name: m[1].charAt(0).toUpperCase() + m[1].slice(1), price: Number(m[2]) }];
  });
}
export const cents = (n: number) => Math.round(n * 100);
export const money = (c: number) => '$' + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
export const dollars = (n: number) => money(cents(n));

export class OrderError extends Error {}

/** Prices always come from the menu, never from what the browser sent. */
export function priceOrder(lines: unknown, menu: MenuItem[]): { items: OrderLine[]; subtotalCents: number } {
  if (!Array.isArray(lines) || !lines.length) throw new OrderError('Your order is empty. Add something from the menu first.');
  if (lines.length > 40) throw new OrderError('That order is too large to place online. Please call us instead.');
  let total = 0, count = 0;
  const items = lines.map((l: Partial<CartLine>) => {
    const it = menu.find(m => m.id === l?.id);
    if (!it || !it.online) throw new OrderError('Something in your order is no longer available online. Remove it and try again.');
    if (it.out) throw new OrderError(`${it.name} just sold out. Remove it and try again.`);
    const opt = it.opts[Number.isInteger(l.opt) ? l.opt! : -1];
    if (!opt) throw new OrderError(`Choose an option for ${it.name}.`);
    const qty = l.qty!;
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw new OrderError(`Choose a quantity from 1 to 20 for ${it.name}.`);
    const all = parseAddons(it.addons);
    const adds = [...new Set(Array.isArray(l.addons) ? l.addons : [])].map(i => all[i]).filter(Boolean);
    const each = cents(opt.price) + adds.reduce((s, a) => s + cents(a.price), 0);
    total += each * qty; count += qty;
    return { name: it.name, option: opt.label, addons: adds.map(a => a.name), note: String(l.note ?? '').trim().slice(0, 200), qty, cents: each * qty };
  });
  if (count > 60) throw new OrderError('That order is too large to place online. Please call us instead.');
  return { items, subtotalCents: total };
}
