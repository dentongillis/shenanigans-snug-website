import { loadSettings, loadSpaces, seatsOf } from '@/lib/content';
import { q } from '@/lib/db';
import { HttpError, body, json, limit, need, newToken, notify, phone, route, str } from '@/lib/http';
import { e164, plain } from '@/lib/text-format';
import { azNow, dayBlocked, fmtDate, fmtTime, isDate, tableTimes } from '@/lib/time';

export const POST = route(async req => {
  const b = await body(req);
  if (str(b.website, 100)) return json({ ok: true });
  await limit(req, 'reserve', 8);
  const settings = await loadSettings();
  if (!settings.reservations) throw new HttpError(409, 'Online reservations are paused right now. Walk-ins are welcome at the bar.');
  const name = need(b.name, 80, 'Enter a name for the table.'), tel = phone(b.phone);
  const guests = Number(b.guests), date = str(b.date, 10), time = str(b.time, 5);
  if (!Number.isInteger(guests) || guests < 1 || guests > 8) throw new HttpError(422, 'Choose from 1 to 8 guests. For more, send a private party request.');
  const blocked = isDate(date) && dayBlocked(settings, date, 'tables');
  if (blocked) throw new HttpError(422, blocked);
  if (!tableTimes(settings, date, azNow()).includes(time)) throw new HttpError(422, "That time isn't available. Choose another one.");
  const seat = str(b.seat, 40);
  if (seat && !seatsOf(await loadSpaces()).some(s => s.seat === seat)) throw new HttpError(422, 'That seating choice is no longer offered. Choose another one, or leave it on no preference.');
  const texts = b.texts === 'on';
  if (texts && !e164(tel)) throw new HttpError(422, 'We can only text US and Canadian mobile numbers. Check the number, or untick the box about texts.');
  const [row] = await q(`insert into reservations (token, date, time, guests, name, phone, note, seat, texts) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id, token`,
    [newToken(), date, time, guests, name, tel, str(b.note, 400), seat, texts]);
  await notify('reservation', row.id, `Table request from ${name}`, `${guests} guest${guests === 1 ? '' : 's'}, ${fmtDate(date)} at ${fmtTime(time)}${seat ? `, ${seat}` : ''}`,
    'tables', `New table request. ${plain(name)}, ${guests} guest${guests === 1 ? '' : 's'}, ${fmtDate(date)} at ${fmtTime(time)}${seat ? `, ${plain(seat)}` : ''}.`);
  return json({ token: row.token }, 201);
});
