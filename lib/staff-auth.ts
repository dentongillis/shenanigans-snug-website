import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, importSPKI, jwtVerify } from 'jose';
import { CLERK_DOMAIN } from './clerk-key';
import { signUps } from './clerk-signups';
import { TEMP_DB, q } from './db';
import { HttpError, limit, sha } from './http';
import type { StaffMember } from './types';

const issuer = `https://${CLERK_DOMAIN}`;
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
const pem = process.env.CLERK_JWT_KEY?.replace(/\\n/g, '\n');

/** Checks the Clerk session token. This proves who someone is, not that they work here: see `join`. */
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

/** `clerk` is the Clerk project a login belongs to. Moving to a new project starts with no owner, so the setup code works again there. */
const find = async (id: string) => {
  const [r] = await q('select user_id, name, role from staff where user_id = $1 and clerk = $2', [id, CLERK_DOMAIN]);
  return r ? { off: r.role === 'off', me: r.role === 'off' ? null : ({ userId: r.user_id, name: r.name, role: r.role } as StaffMember) } : null;
};
const noOwner = async () => (await q(`select 1 from staff where role = 'owner' and clerk = $1`, [CLERK_DOMAIN])).length === 0;

export async function requireStaff(req: Request, owner = false): Promise<StaffMember> {
  const me = (await find(await userId(req)))?.me;
  if (!me) throw new HttpError(403, "This account doesn't have staff access.");
  if (owner && me.role !== 'owner') throw new HttpError(403, 'Only an owner can change this.');
  return me;
}

/** Who is signed in. On a throwaway preview database there is nothing private yet, so any sign-in may look around. */
export async function session(req: Request) {
  const id = await userId(req);
  let who = await find(id);
  if (!who && TEMP_DB) {
    await q(`insert into staff (user_id, name, role, clerk) values ($1, 'Preview owner', 'owner', $2) on conflict do nothing`, [id, CLERK_DOMAIN]);
    who = await find(id);
  }
  return { me: who?.me ?? null, off: who?.off ?? false, needsOwner: await noOwner(), setupReady: (process.env.STAFF_SETUP_CODE ?? '').length >= 12 };
}

/** The very first owner uses STAFF_SETUP_CODE. */
export async function claim(req: Request, code: string, name: string) {
  const id = await userId(req);
  await limit(req, 'claim', 10);
  const setup = process.env.STAFF_SETUP_CODE ?? '';
  if (setup.length < 12 || !timingSafeEqual(Buffer.from(sha(setup)), Buffer.from(sha(code)))) throw new HttpError(403, "That code didn't work. Check it and try again.");
  const rows = await q(`insert into staff (user_id, name, role, clerk) select $1, $2, 'owner', $3
    where not exists (select 1 from staff where role = 'owner' and clerk = $3) on conflict (user_id) do update set role = 'owner' returning user_id`, [id, name || 'Owner', CLERK_DOMAIN]);
  if (!rows.length) throw new HttpError(403, 'The setup code has already been used.');
}

/**
 * Lets a new login in as staff. The owner decides who gets a login, in Clerk, so this only works while Clerk is
 * Invite-only. If sign-ups are ever opened, or Clerk can't be asked, nobody new gets in.
 */
export async function join(req: Request, name: string) {
  const id = await userId(req);
  if (await find(id)) return;
  if (await noOwner()) throw new HttpError(403, 'The staff area has no owner yet.');
  await limit(req, 'join', 30);
  const state = await signUps();
  if (state === 'unknown') throw new HttpError(503, "We couldn't check your access just now. Try again in a minute.");
  if (state === 'open') throw new HttpError(403, "Your login works, but new people can't come in yet. Ask the owner to open Settings, then Who can use the staff area.");
  await q(`insert into staff (user_id, name, role, clerk) values ($1, $2, 'staff', $3) on conflict do nothing`, [id, name || 'New staff member', CLERK_DOMAIN]);
}
