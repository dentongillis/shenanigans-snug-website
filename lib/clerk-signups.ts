import { CLERK_DOMAIN, CLERK_KEY } from './clerk-key.ts';

export type SignUps = 'closed' | 'open' | 'unknown';

/** Asks Clerk whether strangers can make a login. Only "closed" (Invite-only in Clerk, "restricted" in its API) may let people in. */
export async function signUps(get: typeof fetch = fetch): Promise<SignUps> {
  try {
    const api = `https://${CLERK_DOMAIN}/v1`, opts = { cache: 'no-store' as const, signal: AbortSignal.timeout(5000) };
    let query = '';
    if (CLERK_KEY.startsWith('pk_test_')) { // A development project only answers a registered browser.
      const { token } = await (await get(`${api}/dev_browser`, { ...opts, method: 'POST' })).json();
      query = `?__clerk_db_jwt=${encodeURIComponent(token)}`;
    }
    const r = await get(`${api}/environment${query}`, opts), mode = r.ok ? (await r.json()).user_settings?.sign_up?.mode : undefined;
    return mode === 'restricted' ? 'closed' : typeof mode === 'string' ? 'open' : 'unknown';
  } catch { return 'unknown'; }
}
