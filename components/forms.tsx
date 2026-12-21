'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BOOKING_DAYS_AHEAD, addDays, azNow, dowOf, fmtTime, tableTimes } from '@/lib/time';
import type { DayHours } from '@/lib/types';

export async function send(url: string, data: unknown): Promise<any> {
  let r: Response;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); }
  catch { throw new Error("We couldn't reach the pub. Check your connection and try again."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'That did not go through. Please try again.');
  return j;
}
export const Trap = () => <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>;
const vals = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Record<string, string>;

function useSend(url: string, done: (r: any) => void) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return {
    busy, error, async submit(data: unknown) {
      setBusy(true); setError('');
      try { done(await send(url, data)); } catch (e) { setError((e as Error).message); setBusy(false); }
    },
  };
}
const guestsLabel = (n: number) => `${n} guest${n === 1 ? '' : 's'}`;
/** The first day with a table free, so the form never opens on a day with nothing to offer. */
function firstDay(hours: DayHours[], today: string) {
  for (let i = 0; i < 14; i++) if (tableTimes(hours, addDays(today, i), azNow()).length) return addDays(today, i);
  return today;
}
const prefer = (times: string[]) => times.find(t => t >= '18:00') ?? times[0] ?? '';

export function QuickReserve({ hours, today }: { hours: DayHours[]; today: string }) {
  const router = useRouter();
  const [date, setDate] = useState(() => firstDay(hours, today)), times = tableTimes(hours, date, azNow());
  const [time, setTime] = useState(() => prefer(times));
  return (
    <form className="quick" onSubmit={e => { e.preventDefault(); const v = vals(e.currentTarget); router.push(`/reservations?${new URLSearchParams(v)}`); }} suppressHydrationWarning>
      <label>Guests<select name="guests" defaultValue="2">{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{guestsLabel(n)}</option>)}</select></label>
      <label>Date<input name="date" type="date" required value={date} min={today} max={addDays(today, BOOKING_DAYS_AHEAD)} onChange={e => setDate(e.target.value)} /></label>
      <label>Time<select name="time" value={times.includes(time) ? time : prefer(times)} onChange={e => setTime(e.target.value)} suppressHydrationWarning>
        {times.map(t => <option key={t} value={t}>{fmtTime(t)}</option>)}{!times.length && <option value="">Closed that day</option>}</select></label>
      <button className="btn brass" type="submit">Find a table</button>
    </form>
  );
}

export function ReserveForm({ hours, today, start }: { hours: DayHours[]; today: string; start: { date?: string; time?: string; guests?: string } }) {
  const router = useRouter();
  const [date, setDate] = useState(() => (start.date && tableTimes(hours, start.date, azNow()).length ? start.date : firstDay(hours, today)));
  const times = tableTimes(hours, date, azNow());
  const [time, setTime] = useState(start.time ?? '');
  const s = useSend('/api/reservations', r => router.push(`/confirmation/${r.token}`));
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); s.submit(vals(e.currentTarget)); }}>
      <div className="two">
        <label>Date<input name="date" type="date" required value={date} min={today} max={addDays(today, BOOKING_DAYS_AHEAD)} onChange={e => setDate(e.target.value)} /></label>
        <label>Guests<select name="guests" defaultValue={/^[1-8]$/.test(start.guests ?? '') ? start.guests : '2'}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{guestsLabel(n)}</option>)}</select></label>
      </div>
      <label>Time<select name="time" required value={times.includes(time) ? time : prefer(times)} onChange={e => setTime(e.target.value)} suppressHydrationWarning>
        {times.map(t => <option key={t} value={t}>{fmtTime(t)}</option>)}{!times.length && <option value="">{date && hours[dowOf(date)] ? 'No tables left that day' : 'Closed that day'}</option>}</select></label>
      <div className="two">
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required /></label>
      </div>
      <label>Anything we should know? <small>Optional</small><input name="note" maxLength={400} placeholder="Birthday, high chair, patio" /></label>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn ink" type="submit" disabled={s.busy || !times.length}>{s.busy ? 'Sending' : 'Request this table'}</button>
    </form>
  );
}

export function PartyForm({ today }: { today: string }) {
  const [done, setDone] = useState(false), s = useSend('/api/inquiries', () => setDone(true));
  if (done) return <div className="done" role="status"><h3>Your party request is in</h3><p>We&apos;ll get back to you with food and drink options for your crowd.</p></div>;
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); s.submit({ ...vals(e.currentTarget), kind: 'party' }); }}>
      <div className="two">
        <label>Party date<input name="date" type="date" min={today} required /></label>
        <label>Headcount<input name="guests" type="number" min={9} max={300} placeholder="25" required /></label>
      </div>
      <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
      <div className="two">
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Phone <small>Optional</small><input name="phone" type="tel" autoComplete="tel" /></label>
      </div>
      <label>What are we celebrating? <small>Optional</small><textarea name="message" rows={3} maxLength={2000} /></label>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn ink" type="submit" disabled={s.busy}>{s.busy ? 'Sending' : 'Send party request'}</button>
    </form>
  );
}

export function MessageForm() {
  const [done, setDone] = useState(false), s = useSend('/api/inquiries', () => setDone(true));
  if (done) return <div className="done" role="status"><h3>Message sent</h3><p>Thanks for the note. We read everything.</p></div>;
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); s.submit({ ...vals(e.currentTarget), kind: 'message' }); }}>
      <div className="two">
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      </div>
      <label>Message<textarea name="message" rows={4} maxLength={2000} required /></label>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn ink" type="submit" disabled={s.busy}>{s.busy ? 'Sending' : 'Send message'}</button>
    </form>
  );
}
