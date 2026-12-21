import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, importSPKI, jwtVerify } from 'jose';
import { CLERK_DOMAIN } from './clerk-key';
import { TEMP_DB, q } from './db';
import { HttpError, limit, sha } from './http';
import type { StaffMember } from './types';

const issuer = `https://${CLERK_DOMAIN}`;
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
const pem = process.env.CLERK_JWT_KEY?.replace(/\\n/g, '\n');

/** Checks the Clerk session token. This proves who someone is, not that they work here: Clerk sign-up is open to anyone. */
async function userId(req: Request): Promise<string> {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) throw new HttpError(401, 'Sign in to continue.');
  try {
    const opts = { issuer, algorithms: ['RS256'], clockTolerance: 5 };
    const { payload } = pem ? await jwtVerify(token, await importSPKI(pem, 'RS256'), opts) : await jwtVerify(token, jwks, opts);
    if (typeof payload.azp === 'string' && new URL(payload.azp).host !== req.headers.get('host')) throw new Error('wrong site');
    if (!payload.sub) throw new Error('no user');
    return payload.sub;
  } catch {
    throw new HttpError(401, 'Your sign-in has expired. Sign in again.');
  }
}

const find = async (id: string): Promise<StaffMember | null> => {
  const [r] = await q('select user_id, name, role from staff where user_id = $1', [id]);
  return r ? { userId: r.user_id, name: r.name, role: r.role } : null;
};

export async function requireStaff(req: Request, owner = false): Promise<StaffMember> {
  const me = await find(await userId(req));
  if (!me) throw new HttpError(403, "This account doesn't have staff access.");
  if (owner && me.role !== 'owner') throw new HttpError(403, 'Only an owner can change this.');
  return me;
}

/** Who is signed in. On a throwaway preview database there is nothing private yet, so any sign-in may look around. */
export async function session(req: Request) {
  const id = await userId(req);
  let me = await find(id);
  if (!me && TEMP_DB) {
    await q(`insert into staff (user_id, name, role) values ($1, 'Preview owner', 'owner') on conflict do nothing`, [id]);
    me = await find(id);
  }
  const [{ n }] = await q(`select count(*)::int as n from staff where role = 'owner'`);
  return { me, needsOwner: n === 0, setupReady: (process.env.STAFF_SETUP_CODE ?? '').length >= 12 };
}

/** A staff member joins with an invite code from an owner. The very first owner uses STAFF_SETUP_CODE. */
export async function claim(req: Request, code: string, name: string) {
  const id = await userId(req);
  await limit(req, 'claim', 10);
  const setup = process.env.STAFF_SETUP_CODE ?? '';
  if (setup.length >= 12 && timingSafeEqual(Buffer.from(sha(setup)), Buffer.from(sha(code)))) {
    const rows = await q(`insert into staff (user_id, name, role) select $1, $2, 'owner'
      where not exists (select 1 from staff where role = 'owner') on conflict do nothing returning user_id`, [id, name || 'Owner']);
    if (rows.length) return;
    throw new HttpError(403, 'The setup code has already been used. Ask an owner for an invite code.');
  }
  const [inv] = await q(`update staff_invites set used_at = now()
    where code_hash = $1 and used_at is null and expires_at > now() returning name, role`, [sha(code.toUpperCase().replace(/[^A-Z0-9]/g, ''))]);
  if (!inv) throw new HttpError(403, "That code didn't work. It may have been used or expired. Ask an owner for a new one.");
  await q(`insert into staff (user_id, name, role) values ($1, $2, $3) on conflict do nothing`, [id, inv.name, inv.role]);
}
