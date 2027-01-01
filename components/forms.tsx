'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { addDays, azNow, dayBlocked, firstOpen, fmtTime, lastBookable, tableTimes } from '@/lib/time';
import { RESUME_ACCEPT, RESUME_MAX } from '@/lib/resume';
import { GUEST_CONSENT } from '@/lib/text-format';
import type { Rules, Seat } from '@/lib/types';

export async function send(url: string, data: unknown): Promise<any> {
  let r: Response;
  try { r = await fetch(url, { method: 'POST', ...(data instanceof FormData ? { body: data } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }) }); }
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
function firstDay(rules: Rules, today: string) {
  const from = firstOpen(rules, today);
  for (let i = 0; i < 60; i++) if (tableTimes(rules, addDays(from, i), azNow()).length) return addDays(from, i);
  return from;
}
const prefer = (times: string[]) => times.find(t => t >= '18:00') ?? times[0] ?? '';

const ICON = {
  guests: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c0-3.6 3.1-6 7-6s7 2.4 7 6Z', date: 'M4 6h16v14H4ZM4 10h16M8 3v5M16 3v5', time: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
};
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>;

export function QuickReserve({ rules, today }: { rules: Rules; today: string }) {
  const router = useRouter();
  const [date, setDate] = useState(() => firstDay(rules, today)), times = tableTimes(rules, date, azNow());
  const [time, setTime] = useState(() => prefer(times));
  return (
    <form className="quick" aria-labelledby="quick-t" onSubmit={e => { e.preventDefault(); const v = vals(e.currentTarget); router.push(`/booking?${new URLSearchParams(v)}#table`); }}>
      <p id="quick-t">Make a booking</p>
      <div>
        <label><Icon d={ICON.guests} /><span className="sr">Guests</span><select name="guests" defaultValue="2">{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n === 1 ? '1 person' : `${n} people`}</option>)}</select></label>
        <label><Icon d={ICON.date} /><span className="sr">Date</span><input name="date" type="date" required value={date} min={firstOpen(rules, today)} max={lastBookable(rules, today)} onChange={e => setDate(e.target.value)} /></label>
        <label><Icon d={ICON.time} /><span className="sr">Time</span><select name="time" value={times.includes(time) ? time : prefer(times)} onChange={e => setTime(e.target.value)} suppressHydrationWarning>
          {times.map(t => <option key={t} value={t}>{fmtTime(t)}</option>)}{!times.length && <option value="">No tables that day</option>}</select></label>
        <button type="submit">Find a table</button>
      </div>
    </form>
  );
}

export function NewsletterForm({ source, name }: { source: 'popup' | 'contact' | 'footer'; name?: boolean }) {
  const [done, setDone] = useState(false), s = useSend('/api/newsletter', () => setDone(true));
  if (done) return <p className="news-done" role="status">You&apos;re on the list. Sláinte!</p>;
  return (
    <form className="news" onSubmit={e => { e.preventDefault(); s.submit({ ...vals(e.currentTarget), source }); }}>
      {name && <label><span className="sr">Name</span><input name="name" autoComplete="name" maxLength={80} placeholder="Your name (optional)" /></label>}
      <label><span className="sr">Email</span><input name="email" type="email" autoComplete="email" required placeholder="Your email" /></label>
      <Trap />
      <button className="btn main" type="submit" disabled={s.busy}>{s.busy ? 'Sending' : 'Keep me posted'}</button>
      {s.error && <p className="err" role="alert">{s.error}</p>}
    </form>
  );
}

export function ReserveForm({ rules, today, start, seats }: { rules: Rules; today: string; start: { date?: string; time?: string; guests?: string; space?: string }; seats: Seat[] }) {
  const router = useRouter();
  const [date, setDate] = useState(() => (start.date && tableTimes(rules, start.date, azNow()).length ? start.date : firstDay(rules, today)));
  const times = tableTimes(rules, date, azNow());
  const [time, setTime] = useState(start.time ?? ''), why = date ? dayBlocked(rules, date, 'tables') : '';
  const s = useSend('/api/reservations', r => router.push(`/confirmation/${r.token}`));
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); s.submit(vals(e.currentTarget)); }}>
      <div className="two">
        <label>Date<input name="date" type="date" required value={date} min={firstOpen(rules, today)} max={lastBookable(rules, today)} onChange={e => setDate(e.target.value)} /></label>
        <label>Guests<select name="guests" defaultValue={/^[1-8]$/.test(start.guests ?? '') ? start.guests : '2'}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{guestsLabel(n)}</option>)}</select></label>
      </div>
      <label>Time<select name="time" required value={times.includes(time) ? time : prefer(times)} onChange={e => setTime(e.target.value)} suppressHydrationWarning>
        {times.map(t => <option key={t} value={t}>{fmtTime(t)}</option>)}{!times.length && <option value="">No tables that day</option>}</select></label>
      {why && <p className="err" role="status">{why}</p>}
      {seats.length > 0 && <label>Where would you like to sit? <small>Optional</small><select name="seat" defaultValue={seats.find(x => x.spaces.includes(start.space ?? ''))?.seat ?? ''}>
        <option value="">No preference</option>{seats.map(x => <option key={x.seat} value={x.seat}>{x.seat} ({x.spaces.join(', ')})</option>)}</select></label>}
      <div className="two">
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required /></label>
      </div>
      <label>Anything we should know? <small>Optional</small><input name="note" maxLength={400} placeholder="Birthday, high chair, allergies" /></label>
      <label className="tick"><input name="texts" type="checkbox" /><span>{GUEST_CONSENT} It&apos;s optional. See our <a href="/privacy" target="_blank">Privacy Policy</a> and <a href="/terms" target="_blank">Terms</a>.</span></label>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn main" type="submit" disabled={s.busy || !times.length}>{s.busy ? 'Sending' : 'Request this table'}</button>
    </form>
  );
}

export function PartyForm({ today, spaces, space }: { today: string; spaces: string[]; space?: string }) {
  const [done, setDone] = useState(false), s = useSend('/api/inquiries', () => setDone(true));
  if (done) return <div className="done" role="status"><h3>Your inquiry is in</h3><p>We&apos;ll get back to you with food, drink and space options for your crowd.</p></div>;
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); s.submit({ ...vals(e.currentTarget), kind: 'party' }); }}>
      <div className="two">
        <label>Event date<input name="date" type="date" min={today} required /></label>
        <label>Headcount<input name="guests" type="number" min={9} max={300} placeholder="25" required /></label>
      </div>
      <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
      <div className="two">
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Phone <small>Optional</small><input name="phone" type="tel" autoComplete="tel" /></label>
      </div>
      <label>Which space?<select name="topic" defaultValue={spaces.includes(space ?? '') ? space : ''}><option value="">Not sure yet</option>{spaces.map(x => <option key={x}>{x}</option>)}</select></label>
      <label>What are we celebrating? <small>Optional</small><textarea name="message" rows={3} maxLength={2000} /></label>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn main" type="submit" disabled={s.busy}>{s.busy ? 'Sending' : 'Send inquiry'}</button>
    </form>
  );
}

const TOPICS = ['Something else', 'Playing live music', 'Feedback', 'Lost and found'];
export function MessageForm({ topic }: { topic?: string }) {
  const [done, setDone] = useState(false), s = useSend('/api/inquiries', () => setDone(true));
  if (done) return <div className="done" role="status"><h3>Message sent</h3><p>Thanks for the note. We read everything.</p></div>;
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); s.submit({ ...vals(e.currentTarget), kind: 'message' }); }}>
      <div className="two">
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      </div>
      <label>What is it about?<select name="topic" defaultValue={TOPICS.includes(topic ?? '') ? topic : TOPICS[0]}>{TOPICS.map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Message<textarea name="message" rows={4} maxLength={2000} required /></label>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn main" type="submit" disabled={s.busy}>{s.busy ? 'Sending' : 'Send message'}</button>
    </form>
  );
}

/** Phone photos of a resume are often too large to send, so pictures are made smaller first. */
async function readyResume(file: File): Promise<File> {
  if (file.type.startsWith('image/')) {
    const { toJpeg } = await import('./staff/upload');
    const jpg = await toJpeg(file, 2200).catch(() => { throw new Error("That picture couldn't be opened. Try a screenshot of it, a PDF or a Word document."); });
    return new File([jpg], file.name, { type: 'image/jpeg' });
  }
  if (!/\.(pdf|docx?)$/i.test(file.name)) throw new Error('Use a PDF, a Word document or a photo of your resume.');
  if (file.size > RESUME_MAX) throw new Error('That file is too large. Use one under 4 MB, or a photo of your resume.');
  return file;
}
export function JobsForm() {
  const [done, setDone] = useState(false), s = useSend('/api/jobs', () => setDone(true));
  const [file, setFile] = useState<File | null>(null), [bad, setBad] = useState(''), [reading, setReading] = useState(false), pick = useRef<HTMLInputElement>(null);
  const clear = () => { setFile(null); setBad(''); if (pick.current) pick.current.value = ''; };
  if (done) return <div className="done" role="status"><h3>We have your details</h3><p>Thanks for thinking of the Snug. If it looks like a fit, we&apos;ll call or email you.</p></div>;
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); f.delete('resume'); if (file) f.set('resume', file); s.submit(f); }}>
      <div className="two">
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Where would you fit?<select name="role">{['Kitchen', 'Bar', 'Floor and serving', 'Host', 'Anywhere you need me'].map(x => <option key={x}>{x}</option>)}</select></label>
      </div>
      <div className="two">
        <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      </div>
      <label>Tell us about yourself<textarea name="message" rows={5} maxLength={1800} required placeholder="Where you've worked, and the days and hours that suit you" /></label>
      <div className="resume">
        <label>Resume <small>Optional</small><input ref={pick} name="resume" type="file" accept={RESUME_ACCEPT} aria-describedby="resume-hint" onChange={async e => {
          const f = e.target.files?.[0]; setFile(null); setBad(''); if (!f) return;
          setReading(true);
          try { setFile(await readyResume(f)); } catch (x) { setBad((x as Error).message); if (pick.current) pick.current.value = ''; }
          setReading(false);
        }} /></label>
        <p id="resume-hint">PDF, Word or a clear photo, up to 4 MB. Only the Snug's team can see it.{file && <> <button type="button" onClick={clear}>Remove it</button></>}</p>
        {bad && <p className="err" role="alert">{bad}</p>}
      </div>
      <Trap />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="btn main" type="submit" disabled={s.busy || reading}>{s.busy ? 'Sending' : 'Send my application'}</button>
    </form>
  );
}
