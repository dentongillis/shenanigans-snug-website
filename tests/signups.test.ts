import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signUps } from '../lib/clerk-signups.ts';

const clerk = (mode: unknown, status = 200) => (async (u: string) => u.includes('dev_browser') ? Response.json({ token: 't' }) : Response.json({ user_settings: { sign_up: { mode } } }, { status })) as unknown as typeof fetch;
test('only a clear "closed" from Clerk lets new people in', async () => {
  assert.equal(await signUps(clerk('restricted')), 'closed');
  assert.equal(await signUps(clerk('public')), 'open'); assert.equal(await signUps(clerk('waitlist')), 'open');
  assert.equal(await signUps(clerk(undefined)), 'unknown'); assert.equal(await signUps(clerk('restricted', 500)), 'unknown');
  assert.equal(await signUps((async () => { throw new Error('offline'); }) as typeof fetch), 'unknown');
});
