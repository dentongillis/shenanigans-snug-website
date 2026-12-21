import assert from 'node:assert/strict';
import { test } from 'node:test';
import { azNow, hoursTable, isDate, openStatus, pickupSlots, tableTimes } from '../lib/time.ts';

const wk = { open: '11:00', close: '22:00' }, we = { open: '08:00', close: '22:00' };
const hours = [we, wk, wk, wk, wk, wk, we];
const at = (iso: string) => azNow(new Date(iso)); // times below are UTC, seven hours ahead of Arizona

test('uses the Arizona date, not the server date', () => {
  assert.deepEqual(at('2026-12-22T05:30:00Z'), { date: '2026-12-21', dow: 1, mins: 22 * 60 + 30 });
});
test('open status', () => {
  assert.equal(openStatus(hours, at('2026-12-21T19:00:00Z')).text, 'Open now until 10 PM');
  assert.equal(openStatus(hours, at('2026-12-21T15:00:00Z')).text, 'Opens today at 11 AM');
  assert.equal(openStatus(hours, at('2026-12-22T05:30:00Z')).text, 'Closed now. Opens tomorrow at 11 AM');
});
test('pickup: ASAP while open, last pickup 30 minutes before close', () => {
  const s = pickupSlots(hours, 25, at('2026-12-21T19:00:00Z')); // noon
  assert.equal(s[0].value, 'asap'); assert.equal(s[1].value, '2026-12-21T12:30'); assert.equal(s.at(-1)!.value, '2026-12-21T21:30');
});
test('pickup: moves to the next open day after hours, skipping closed days', () => {
  const closedTue = hours.map((h, i) => (i === 2 ? null : h));
  const s = pickupSlots(closedTue, 25, at('2026-12-22T04:50:00Z')); // Monday 9:50 PM
  assert.equal(s[0].value, '2026-12-23T11:30'); assert.match(s[0].label, /^Wednesday/);
});
test('table times respect hours, today and the booking window', () => {
  const now = at('2026-12-21T19:10:00Z');
  assert.equal(tableTimes(hours, '2026-12-21', now)[0], '13:00');
  assert.equal(tableTimes(hours, '2026-12-22', now)[0], '11:00');
  assert.equal(tableTimes(hours, '2026-12-22', now).at(-1), '21:00');
  assert.deepEqual(tableTimes(hours, '2026-12-20', now), []); assert.deepEqual(tableTimes(hours, '2027-06-01', now), []);
});
test('dates and hours display', () => {
  assert.equal(isDate('2026-02-30'), false); assert.equal(isDate('2026-02-28'), true);
  assert.deepEqual(hoursTable(hours), [{ days: 'Monday to Friday', text: '11 AM to 10 PM' }, { days: 'Saturday and Sunday', text: '8 AM to 10 PM' }]);
});
