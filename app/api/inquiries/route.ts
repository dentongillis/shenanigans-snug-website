import { q } from '@/lib/db';
import { HttpError, body, email, json, limit, need, notify, phone, route, str } from '@/lib/http';
import { plain } from '@/lib/text-format';
import { azNow, fmtDate, isDate } from '@/lib/time';

export const POST = route(async req => {
  const b = await body(req);
  if (str(b.website, 100)) return json({ ok: true });
  await limit(req, 'inquiry', 6);
  const party = b.kind === 'party';
  if (b.topic === 'Jobs') throw new HttpError(422, 'To apply for a job, use the form on our Jobs page.');
  const name = need(b.name, 80, 'Enter your name.'), mail = email(b.email);
  const tel = str(b.phone, 30) ? phone(b.phone) : '';
  let date = '', guests: number | null = null;
  if (party) {
    date = str(b.date, 10); guests = Number(b.guests);
    if (!isDate(date) || date < azNow().date) throw new HttpError(422, 'Choose a party date from today onward.');
    if (!Number.isInteger(guests) || guests < 9 || guests > 300) throw new HttpError(422, 'Enter a headcount from 9 to 300. For 8 or fewer, book a table.');
  }
  const message = party ? str(b.message, 2000) : need(b.message, 2000, 'Write a message first.');
  const [row] = await q(`insert into inquiries (kind, name, email, phone, date, guests, message, topic) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [party ? 'party' : 'message', name, mail, tel, date, guests, message, str(b.topic, 80)]);
  await notify(party ? 'party' : 'message', row.id, party ? `Party request from ${name}` : `Message from ${name}`,
    party ? `${guests} guests, ${fmtDate(date)}` : message.slice(0, 120),
    party ? 'private' : 'messages', party ? `New private event request. ${plain(name)}, ${guests} guests, ${fmtDate(date)}.` : `New message from ${plain(name)}.`);
  return json({ ok: true }, 201);
});
