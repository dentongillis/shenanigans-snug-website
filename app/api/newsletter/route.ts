import { q } from '@/lib/db';
import { body, email, json, limit, route, str } from '@/lib/http';

/** Signing up twice is fine, and the answer is the same either way, so nobody can check who is on the list. */
export const POST = route(async req => {
  const b = await body(req);
  if (str(b.website, 100)) return json({ ok: true });
  await limit(req, 'newsletter', 6);
  await q(`insert into subscribers (email, name, source) values ($1, $2, $3)
    on conflict (email) do update set name = case when excluded.name = '' then subscribers.name else excluded.name end`,
    [email(b.email).toLowerCase(), str(b.name, 80), ['popup', 'contact', 'footer'].includes(str(b.source, 20)) ? str(b.source, 20) : 'website']);
  return json({ ok: true }, 201);
});
