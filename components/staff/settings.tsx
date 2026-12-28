'use client';
import { useEffect, useState } from 'react';
import { DAYS, fmtDate, azNow } from '@/lib/time';
import { useStaff } from './app';

export function SettingsPanel() {
  const { feed, act, me } = useStaff(), s = feed.settings, [hours, setHours] = useState(s.hours);
  const save = (done: string) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); act('PATCH', 'settings', v.prepMinutes ? { ...v, prepMinutes: Number(v.prepMinutes) } : v, done); };
  const day = (d: number, h: (typeof hours)[0]) => setHours(hours.map((x, i) => (i === d ? h : x)));
  return (
    <>
      <div className="setgrid">
        <form className="sform panelbox" onSubmit={save('Prep time updated')}><h2>Pickup orders</h2><label>Minutes to make an order<input name="prepMinutes" type="number" min={5} max={180} defaultValue={s.prepMinutes} required /></label><p className="hint">Raise this when the kitchen is slammed. Switch ordering on and off in Orders.</p><button className="sbtn main">Save prep time</button></form>
        <form className="sform panelbox" onSubmit={save('Contact details updated')}><h2>Contact details</h2><label>Corner or landmark<input name="address" autoComplete="off" maxLength={200} defaultValue={s.address} /></label><label>Street address<input name="street" autoComplete="off" maxLength={200} defaultValue={s.street} /></label><label>ZIP code<input name="zip" inputMode="numeric" autoComplete="off" maxLength={10} defaultValue={s.zip} /></label><label>Phone<input name="phone" type="tel" autoComplete="off" defaultValue={s.phone} /></label><label>Email<input name="email" type="email" autoComplete="off" defaultValue={s.email} /></label><label>Facebook page<input name="facebook" type="url" placeholder="https://" autoComplete="off" defaultValue={s.facebook} /></label><label>Instagram page<input name="instagram" type="url" placeholder="https://" autoComplete="off" defaultValue={s.instagram} /></label><p className="hint">Anything left empty stays off the website.</p><button className="sbtn main">Save contact details</button></form>
        <form className="sform panelbox" onSubmit={e => { e.preventDefault(); act('PATCH', 'settings', { hours }, 'Hours updated'); }}><h2>Opening hours</h2>
          {[1, 2, 3, 4, 5, 6, 0].map(d => { const h = hours[d]; return <div key={d} className="hourrow"><label className="check"><input type="checkbox" checked={!!h} onChange={e => day(d, e.target.checked ? { open: '11:00', close: '22:00' } : null)} />{DAYS[d]}</label>{h ? <><input type="time" aria-label={`${DAYS[d]} opens`} required value={h.open} onChange={e => day(d, { ...h, open: e.target.value })} /><input type="time" aria-label={`${DAYS[d]} closes`} required value={h.close} onChange={e => day(d, { ...h, close: e.target.value })} /></> : <span>Closed</span>}</div>; })}
          <p className="hint">These also set which pickup and table times guests can choose.</p><button className="sbtn main">Save hours</button></form>
      </div>
      <section className="sec"><header><h2>Set up the kitchen iPad</h2></header><div className="panelbox"><ol className="howto">
        <li>On the iPad, open <strong>shenaniganssnug.com/staff</strong> in Safari and sign in.</li>
        <li>Tap <strong>iPad view</strong>, then Safari&apos;s share button, then <strong>Add to Home Screen</strong>. Next time, open it from that icon and it fills the whole screen.</li>
        <li>In the iPad&apos;s Settings, open Display &amp; Brightness and set <strong>Auto-Lock</strong> to <strong>Never</strong>. Keep it plugged in and turn the volume up.</li>
        <li>Each time it&apos;s opened, tap <strong>Turn on sound</strong>. New orders ring, and keep ringing every 30 seconds until someone taps Start.</li>
      </ol></div></section>
      <AirtableCard />
      {me.role === 'owner' && <Team />}
    </>
  );
}

type Copy = { on: boolean; waiting: number; error: string };
function AirtableCard() {
  const { api, act, say } = useStaff(), [s, setS] = useState<Copy | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { api<Copy>('GET', 'airtable').then(setS).catch(e => say(e.message, true)); }, [api, say]);
  if (!s) return null;
  const again = async () => { setBusy(true); const r: Copy | null = await act('POST', 'airtable', {}); if (r) { setS(r); say(r.waiting ? r.error || 'Some rows are still waiting' : 'Airtable has everything', !!r.waiting); } setBusy(false); };
  return (
    <section className="sec"><header><h2>Airtable copy</h2>{s.on && <button type="button" className="sbtn" disabled={busy} onClick={again}>{busy ? 'Copying' : 'Copy now'}</button>}</header><div className="panelbox">
      {!s.on ? <p>Not connected. The site works without it. To connect it, add AIRTABLE_TOKEN in Vercel, with the site&apos;s database, then redeploy.</p>
        : <><p><strong>{s.waiting ? `${s.waiting} waiting to be copied` : 'Up to date'}</strong></p>{s.error && <p className="bad">{s.error}</p>}
          <p className="hint">Orders, bookings, private events, messages, job applications and newsletter sign-ups are copied to Airtable on their own. Make changes here, not in Airtable: edits there don&apos;t come back.</p></>}</div></section>
  );
}

type TeamData = { staff: { userId: string; name: string; role: string }[]; invites: { id: number; name: string; role: string; expiresAt: string }[] };
function Team() {
  const { api, act, me, say } = useStaff(), [t, setT] = useState<TeamData | null>(null), [code, setCode] = useState<{ code: string; name: string } | null>(null), [sure, setSure] = useState('');
  const load = () => api<TeamData>('GET', 'team').then(setT).catch(e => say(e.message, true));
  useEffect(() => { load(); }, []); // eslint-disable-line
  const remove = async (id: string, name: string) => { if (sure !== id) return setSure(id); if (await act('DELETE', `team/${id}`, undefined, `${name} no longer has access`)) load(); setSure(''); };
  return (
    <section className="sec"><header><h2>Who can use the staff area</h2></header>
      {t && <ul className="rows">{t.staff.map(p => <li key={p.userId} className="row"><div className="who"><strong>{p.name}</strong><span>{p.role === 'owner' ? 'Owner: can do everything, including invites' : 'Staff: everything except managing access'}</span></div>{p.userId === me.userId ? <span>You</span> : <button type="button" className={`slink${sure === p.userId ? ' bad' : ''}`} onBlur={() => setSure('')} onClick={() => remove(p.userId, p.name)}>{sure === p.userId ? `Tap again to remove ${p.name}` : 'Remove access'}</button>}</li>)}
        {t.invites.map(i => <li key={i.id} className="row"><div className="who"><strong>{i.name}</strong><span>Invited, code works until {fmtDate(azNow(new Date(i.expiresAt)).date)}</span></div><button type="button" className="slink" onClick={() => remove(String(i.id), i.name)}>{sure === String(i.id) ? 'Tap again to cancel it' : 'Cancel invite'}</button></li>)}</ul>}
      {code && <div className="alert soft" role="status">Code for {code.name}: <strong className="code">{code.code}</strong> Send it to them with the link shenaniganssnug.com/staff. It works once and won&apos;t be shown again.</div>}
      <form className="sform panelbox grid3" onSubmit={async e => { e.preventDefault(); const f = e.currentTarget, v = Object.fromEntries(new FormData(f)) as { name: string }, r = await act('POST', 'team', v); if (r) { setCode({ code: r.code, name: v.name }); f.reset(); load(); } }}>
        <label>Name<input name="name" required maxLength={80} /></label><label>Access<select name="role"><option value="staff">Staff</option><option value="owner">Owner</option></select></label><button className="sbtn main">Create invite code</button></form>
    </section>
  );
}
