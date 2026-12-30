import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compose, e164, plain, quietUntil } from '../lib/text-format.ts';

test('numbers', () => { assert.equal(e164('(480) 555-0142'.replace('555', '370')), '+14803700142'); assert.equal(e164('1 480 370 0142'), '+14803700142'); assert.equal(e164('+44 20 7946 0958'), ''); assert.equal(e164('123'), ''); });
test('guests cannot put links or symbols in a text', () => { assert.equal(plain('Win! http://evil.com/x'), 'Win httpevilcomx'); assert.equal(plain('Siobhán O’Neil 🍀'), "Siobhan O'Neil"); assert.equal(plain('🍀'), 'someone'); });
test('overnight waits until 8 AM Arizona time', () => {
  assert.equal(quietUntil(new Date('2027-01-07T19:00:00Z')), null); // noon
  assert.equal(quietUntil(new Date('2027-01-08T05:30:00Z'))?.toISOString(), '2027-01-08T15:00:00.000Z'); // 10:30 PM on the 7th
  assert.equal(quietUntil(new Date('2027-01-08T14:59:00Z'))?.toISOString(), '2027-01-08T15:00:00.000Z'); assert.equal(quietUntil(new Date('2027-01-08T15:00:00Z')), null);
});
test('one text fits in one message, several become a summary', () => {
  const one = compose([{ kind: 'tables', line: `New table request. ${plain('Alexandrina Featherstonehaugh Smith')}, 8 guests, Thu, Jan 7 at 12:30 PM, By Stage.` }]);
  assert.ok(one.length <= 160, String(one.length)); assert.match(one, /^[\x20-\x7e]+$/);
  assert.equal(compose([{ kind: 'jobs', line: 'a' }, { kind: 'tables', line: 'b' }, { kind: 'tables', line: 'c' }]), "Shenanigan's Snug: 3 new on the website. 2 table requests, 1 job application. shenaniganssnug.com/staff");
});
