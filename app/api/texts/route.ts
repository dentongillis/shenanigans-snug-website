import { after } from 'next/server';
import { q } from '@/lib/db';
import { notify } from '@/lib/http';
import { HELP, guestText, plain, tableAt } from '@/lib/text-format';
import { flush, fromTwilio, undelivered } from '@/lib/texts';
import { azNow, fmtDate, fmtTime } from '@/lib/time';

/** An answer to the person texting, or nothing. */
const say = (words = '') => new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${words && `<Message>${words.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Message>`}</Response>`, { headers: { 'Content-Type': 'text/xml' } });
const STOP = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'END', 'QUIT', 'REVOKE', 'OPTOUT'];

/** Twilio calls this when a guest answers a booking text, and when a text could not be delivered. */
export async function POST(req: Request) {
  const raw = await req.text(), form = new URLSearchParams(raw.slice(0, 20_000));
  if (!fromTwilio(req.headers.get('x-twilio-signature') ?? '', form)) return new Response('Not from Twilio', { status: 403 });
  const status = form.get('MessageStatus');
  if (status) { if (status === 'failed' || status === 'undelivered') await undelivered(form.get('MessageSid') ?? '', Number(form.get('ErrorCode'))); return say(); }

  const from = form.get('From') ?? '', words = (form.get('Body') ?? '').trim().slice(0, 300), word = words.toUpperCase().replace(/[^A-Z]/g, '');
  if (STOP.includes(word) || word === 'CANCEL') { // Twilio answers these itself, and sends this phone nothing more.
    await q('update reservations set texts = false where id in (select reservation_id from guest_texts where phone = $1)', [from]);
    await q('delete from guest_texts where phone = $1 and sent_at is null', [from]);
  }
  if (STOP.includes(word) || word === 'START' || word === 'UNSTOP') return say();
  if (word === 'HELP' || word === 'INFO') return say(HELP);

  // The booking we last texted this phone about.
  const [r] = await q(`select r.id, r.name, r.date, r.time, r.guests, r.status from reservations r join guest_texts g on g.reservation_id = r.id
    where g.phone = $1 and g.sent_at is not null and r.date >= $2 order by g.sent_at desc limit 1`, [from, azNow().date]);
  if (!r) return say();
  const t = r as any, when = `${r.guests} guests, ${fmtDate(r.date)} at ${fmtTime(r.time)}`;
  if ((word === 'C' || word === 'CANCEL') && tableAt(t) > new Date()) {
    const done = await q(`update reservations set status = 'cancelled' where id = $1 and status in ('requested', 'confirmed') returning id`, [r.id]);
    if (done.length) {
      await q('delete from guest_texts where reservation_id = $1 and sent_at is null', [r.id]);
      await notify('reservation', r.id, `${r.name} cancelled by text`, when, 'tables', `Table cancelled. ${plain(r.name)}, ${when}.`);
      after(flush);
    }
    return say(word === 'CANCEL' ? '' : guestText('cancelled', t, true));
  }
  const [{ n }] = await q(`select count(*)::int as n from notifications where kind = 'reservation' and ref_id = $1 and title like 'Text from %' and created_at > now() - interval '1 hour'`, [r.id]);
  if (n >= 5) return say();
  await notify('reservation', r.id, `Text from ${r.name}`, `"${words}" About: ${when}`, 'tables', `${plain(r.name)} answered a booking text. Read it in the staff area.`);
  after(flush);
  return say("Shenanigan's Snug: Thanks, we've passed that on to the team. To cancel your table, reply C.");
}
