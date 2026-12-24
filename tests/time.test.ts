import assert from 'node:assert/strict';
import { test } from 'node:test';
import { azNow, dayBlocked, fmtWhen, hoursTable, isDate, openStatus, pickupSlots, repeatDates, tableTimes } from '../lib/time.ts';

const wk = { open: '11:00', close: '22:00' }, we = { open: '08:00', close: '22:00' };
const hours = [we, wk, wk, wk, wk, wk, we];
const rules = { hours, opensOn: '', opensAt: '', daysOff: [], noTables: [] };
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
  const s = pickupSlots(rules, 25, at('2026-12-21T19:00:00Z')); // noon
  assert.equal(s[0].value, 'asap'); assert.equal(s[1].value, '2026-12-21T12:30'); assert.equal(s.at(-1)!.value, '2026-12-21T21:30');
});
test('pickup: moves to the next open day after hours, skipping closed days', () => {
  const closedTue = hours.map((h, i) => (i === 2 ? null : h));
  const s = pickupSlots({ ...rules, hours: closedTue }, 25, at('2026-12-22T04:50:00Z')); // Monday 9:50 PM
  assert.equal(s[0].value, '2026-12-23T11:30'); assert.match(s[0].label, /^Wednesday/);
});
test('table times respect hours, today and the booking window', () => {
  const now = at('2026-12-21T19:10:00Z');
  assert.equal(tableTimes(rules, '2026-12-21', now)[0], '13:00');
  assert.equal(tableTimes(rules, '2026-12-22', now)[0], '11:00');
  assert.equal(tableTimes(rules, '2026-12-22', now).at(-1), '21:00');
  assert.deepEqual(tableTimes(rules, '2026-12-20', now), []); assert.deepEqual(tableTimes(rules, '2027-06-01', now), []);
});
test('dates and hours display', () => {
  assert.equal(isDate('2026-02-30'), false); assert.equal(isDate('2026-02-28'), true);
  assert.deepEqual(hoursTable(hours), [{ days: 'Monday to Friday', text: '11 AM to 10 PM' }, { days: 'Saturday and Sunday', text: '8 AM to 10 PM' }]);
});
test('nothing before opening day, which starts at noon', () => {
  const r = { ...rules, opensOn: '2027-01-07', opensAt: '12:00' }, now = at('2026-12-24T19:00:00Z');
  assert.deepEqual(tableTimes(r, '2027-01-06', now), []); assert.match(dayBlocked(r, '2027-01-06', 'tables'), /We open Thursday, January 7/);
  assert.equal(tableTimes(r, '2027-01-07', now)[0], '12:00'); assert.equal(tableTimes(r, '2027-01-08', now)[0], '11:00');
  assert.ok(tableTimes(r, '2027-04-01', now).length, '90 days count from opening day');
  assert.deepEqual(pickupSlots(r, 25, now)[0], { value: '2027-01-07T12:30', label: 'Thu, Jan 7, 12:30 PM' });
});
test('days off and weekdays without tables', () => {
  const now = at('2026-12-21T19:00:00Z'), off = { id: 'a', from: '2026-12-24', to: '2026-12-26', reason: 'Private party', closed: false }, r = { ...rules, daysOff: [off], noTables: [5] };
  assert.deepEqual(tableTimes(r, '2026-12-25', now), []); assert.match(dayBlocked(r, '2026-12-25', 'tables'), /Private party/); assert.equal(dayBlocked(r, '2026-12-25', 'orders'), '');
  assert.match(dayBlocked(r, '2027-01-01', 'tables'), /Fridays/); assert.ok(tableTimes(r, '2026-12-27', now).length);
  const shut = { ...rules, daysOff: [{ ...off, from: '2026-12-21', to: '2026-12-22', closed: true }] };
  assert.equal(pickupSlots(shut, 25, now)[0].value, '2026-12-23T11:30');
});
test('repeating events', () => {
  const go = (start: string, every: any, until = '', days: number[] = []) => repeatDates(start, { every, days, until });
  assert.deepEqual(go('2027-01-07', 'week', '2027-01-28'), ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28']);
  assert.deepEqual(go('2027-01-07', 'week', '2027-01-16', [5, 6]), ['2027-01-08', '2027-01-09', '2027-01-15', '2027-01-16']);
  assert.deepEqual(go('2027-01-08', '2weeks', '2027-02-08', [5, 0]), ['2027-01-08', '2027-01-17', '2027-01-22', '2027-01-31', '2027-02-05']);
  assert.deepEqual(go('2027-01-01', 'month-weekday', '2027-04-30'), ['2027-01-01', '2027-02-05', '2027-03-05', '2027-04-02']);
  assert.deepEqual(go('2027-01-29', 'month-weekday', '2027-03-31'), ['2027-01-29', '2027-02-26', '2027-03-26']);
  assert.deepEqual(go('2027-01-31', 'month-date', '2027-04-30'), ['2027-01-31', '2027-03-31']);
  assert.equal(go('2027-01-07', 'week').length, 52 + 1); assert.equal(go('2027-01-07', 'day').length, 365);
});
test('event times', () => {
  assert.equal(fmtWhen({ time: '12:00', end: 'late' }), 'Noon on'); assert.equal(fmtWhen({ time: '17:00', end: '21:00' }), '5 to 9 PM');
  assert.equal(fmtWhen({ time: '11:00', end: '14:00' }), '11 AM to 2 PM'); assert.equal(fmtWhen({ time: '12:00', end: '17:00' }), 'Noon to 5 PM'); assert.equal(fmtWhen({ time: '' }), 'All day'); assert.equal(fmtWhen({ time: '19:30', end: '' }), '7:30 PM');
});
