import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAddons, priceOrder } from '../lib/order.ts';
import type { MenuItem } from '../lib/types.ts';

const item = (o: Partial<MenuItem>): MenuItem => ({ id: 1, menu: 'Main Menu', cat: 'Burgers', note: '', name: 'Burger', desc: '', addons: '', opts: [{ label: '', price: 17 }], img: '', out: false, online: true, ...o });
const menu = [item({ addons: 'Add cheese +$1.00; bacon +$3.00' }), item({ id: 2, name: 'Wings', opts: [{ label: '6', price: 13 }, { label: '12', price: 21 }] }), item({ id: 3, name: 'Gone', out: true }), item({ id: 4, name: 'Draft', online: false })];

test('reads priced extras from menu text', () => {
  assert.deepEqual(parseAddons(menu[0].addons), [{ name: 'Cheese', price: 1 }, { name: 'Bacon', price: 3 }]);
  assert.deepEqual(parseAddons('Ask your server'), []);
});
test('prices come from the menu, and extras count once', () => {
  const r = priceOrder([{ id: 1, opt: 0, addons: [0, 1, 1], qty: 2, price: 0.01 }, { id: 2, opt: 1, addons: [], qty: 1 }], menu);
  assert.equal(r.subtotalCents, 2 * 2100 + 2100);
  assert.deepEqual(r.items[0].addons, ['Cheese', 'Bacon']);
});
test('refuses what the kitchen cannot make', () => {
  for (const bad of [[], 'x', [{ id: 3, opt: 0, qty: 1 }], [{ id: 4, opt: 0, qty: 1 }], [{ id: 99, opt: 0, qty: 1 }], [{ id: 2, opt: 5, qty: 1 }], [{ id: 1, opt: 0, qty: -1 }], [{ id: 1, opt: 0, qty: 1.5 }], [null]])
    assert.throws(() => priceOrder(bad, menu));
});
