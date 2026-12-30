import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { after } from 'next/server';
import { sync } from './airtable';
import { NoDatabase, q } from './db';
import type { AlertKind } from './text-format';
import { flush, queue } from './texts';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(18).toString('base64url');

export function route<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try { const r = await fn(req, ctx); if (req.method !== 'GET') { after(sync); after(flush); } return r; }
    catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      if (e instanceof NoDatabase) return json({ error: "Online requests aren't switched on yet. Please stop in and see us." }, 503);
      console.error(e);
      return json({ error: 'Something went wrong on our side and nothing was saved. Please try again.' }, 500);
    }
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get('content-type')?.includes('application/json')) throw new HttpError(415, 'Send JSON.');
  const text = await req.text();
  if (text.length > 60_000) throw new HttpError(413, 'That is too long to send.');
  try { const v = JSON.parse(text); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch {}
  throw new HttpError(400, 'That request could not be read.');
}

export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export function need(v: unknown, max: number, message: string) {
  const s = str(v, max);
  if (!s) throw new HttpError(422, message);
  return s;
}
export function phone(v: unknown) {
  const s = str(v, 30), digits = s.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) throw new HttpError(422, 'Enter a phone number with the area code, like 480 555 0142.');
  return s;
}
export function email(v: unknown) {
  const s = str(v, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(422, 'Enter an email address like name@example.com.');
  return s;
}

/** At most `max` requests per visitor in ten minutes. Addresses are stored only as a hash. */
export async function limit(req: Request, bucket: string, max: number) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const key = `${bucket}:${sha(ip).slice(0, 32)}`;
  await q(`delete from rate_hits where at < now() - interval '1 hour'`);
  await q('insert into rate_hits (key) values ($1)', [key]);
  const [{ n }] = await q(`select count(*)::int as n from rate_hits where key = $1 and at > now() - interval '10 minutes'`, [key]);
  if (n > max) throw new HttpError(429, 'That was a lot of requests in a short time. Please wait ten minutes and try again.');
}

/** Tells staff about something new: in the staff area, and by text to those who asked. `line` is the text's own wording. */
export async function notify(kind: string, refId: number, title: string, text: string, alert: AlertKind, line: string) {
  await q('insert into notifications (kind, ref_id, title, body) values ($1, $2, $3, $4)', [kind, refId, title, text]);
  await queue(alert, line).catch(e => console.error('text alert', e)); // A booking never fails because of a text.
}
