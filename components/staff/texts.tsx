'use client';
import { useEffect, useState } from 'react';
import { ALERTS, type AlertKind, CONSENT } from '@/lib/text-format';
import { useStaff } from './app';

type Mine = { phone: string; kinds: AlertKind[]; quiet: boolean; confirmed: boolean; stopped: string; codeSent: boolean };
type Status = { on: boolean; from: string; me: Mine | null; people: { name: string; last4: string; kinds: AlertKind[]; confirmed: boolean; stopped: string }[]; problem: string; replies: boolean };
const KINDS = Object.keys(ALERTS) as AlertKind[], pretty = (p: string) => p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

export function TextAlerts() {
  const { api, say, me: who } = useStaff(), [s, setS] = useState<Status | null>(null), [busy, setBusy] = useState(false), [edit, setEdit] = useState(false), [kinds, setKinds] = useState<AlertKind[]>([]), [phone, setPhone] = useState('');
  const take = (r: Status) => { setS(r); setKinds(r.me?.kinds ?? KINDS.filter(k => k !== 'orders')); setPhone(r.me ? pretty(r.me.phone) : ''); };
  useEffect(() => { api<Status>('GET', 'alerts').then(take).catch(e => say(e.message, true)); }, [api, say]);
  if (!s) return null;
  async function go(method: string, data: unknown, done: string | ((r: Status) => string)) {
    setBusy(true);
    try { const r = await api<Status>(method, 'alerts', data); take(r); setEdit(false); say(typeof done === 'string' ? done : done(r)); }
    catch (e) { const why = (e as Error).message; await api<Status>('GET', 'alerts').then(r => { setS(r); if (r.me && method === 'PUT') setEdit(!r.me.confirmed && r.me.phone.slice(-10) !== phone.replace(/\D/g, '').slice(-10)); }).catch(() => {}); say(why, true); }
    setBusy(false);
  }
  const me = s.me, fresh = !me || phone.replace(/\D/g, '').slice(-10) !== me.phone.slice(-10);
  return (
    <section className="sec textalerts"><header><h2>Text alerts</h2>{me && !edit && <button type="button" className="sbtn" onClick={() => { take(s); setEdit(true); }}>Change</button>}</header>
      {me && !edit ? (
        <div className="panelbox">
          <p><strong>{me.stopped ? 'Your texts have stopped' : !me.confirmed ? 'One more step' : s.on ? `On for ${pretty(me.phone)}` : 'Texting is paused'}</strong></p>
          {me.stopped ? <><p>{me.stopped === 'STOP' ? `Your phone replied STOP. To start again, text START to ${pretty(s.from)} from it, then confirm your number.` : me.stopped}</p><button type="button" className="sbtn main" disabled={busy} onClick={() => go('POST', {}, 'Code sent')}>Text me a code</button></>
            : !me.confirmed ? (!s.on ? <p>Your choices are saved. Texting isn&apos;t connected yet. When it is, come back here to confirm {pretty(me.phone)}.</p>
              : me.codeSent ? <form className="sform coderow" onSubmit={e => { e.preventDefault(); go('POST', { code: new FormData(e.currentTarget).get('code') }, 'Text alerts are on'); }}><label>Code we texted to {pretty(me.phone)}<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required /></label><button className="sbtn main" disabled={busy}>Confirm</button><button type="button" className="slink" disabled={busy} onClick={() => go('POST', {}, 'New code sent')}>Send a new code</button></form>
                : <><p>Confirm {pretty(me.phone)} with a code, so alerts can&apos;t go to the wrong phone.</p><button type="button" className="sbtn main" disabled={busy} onClick={() => go('POST', {}, 'Code sent')}>{busy ? 'Sending' : 'Text me a code'}</button></>)
              : <p>{me.kinds.map(k => ALERTS[k].name).join(', ')}. {me.quiet ? 'Overnight news waits until 8 AM.' : 'Day and night.'}</p>}
        </div>
      ) : (
        <form className="sform panelbox" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); go('PUT', { phone, kinds, quiet: f.get('quiet') === 'on', agree: f.get('agree') === 'on' }, r => (r.me?.confirmed ? 'Text alerts saved' : r.on ? 'Code sent' : 'Saved')); }}>
          <p>Shenanigan&apos;s Snug can text you when something new comes in from the website. It&apos;s your choice: the staff area works the same without it.</p>
          <label>Your mobile number<input type="tel" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} /></label>
          <div><p className="flabel">Text me about</p><div className="chips" role="group" aria-label="Text me about">{KINDS.map(k => <button key={k} type="button" className="chip" aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter(x => x !== k) : [...kinds, k])}>{ALERTS[k].name}</button>)}</div></div>
          <label className="check"><input name="quiet" type="checkbox" defaultChecked={me?.quiet ?? true} />Hold texts from 10 PM to 8 AM, then send one summary</label>
          {fresh && <label className="check agree"><input name="agree" type="checkbox" required /><span>{CONSENT} See our <a href="/privacy" target="_blank">Privacy Policy</a> and <a href="/terms" target="_blank">Terms</a>.</span></label>}
          <div className="tools"><button className="sbtn main" disabled={busy}>{busy ? 'Saving' : me ? 'Save' : 'Turn on text alerts'}</button>
            {me && <button type="button" className="sbtn" onClick={() => setEdit(false)}>Go back without saving</button>}{me && <button type="button" className="slink" disabled={busy} onClick={() => go('DELETE', undefined, 'Text alerts are off and your number is removed')}>Turn off and remove my number</button>}</div>
        </form>)}
      {s.on && !s.replies && who.role === 'owner' && <div className="alert soft" role="status"><p><strong>Guests can&apos;t answer our booking texts yet.</strong> Connect replies, so they can cancel a table by texting C.</p><button type="button" className="sbtn" disabled={busy} onClick={async () => { setBusy(true); try { take(await api<Status>('POST', 'replies', {})); say('Replies are connected'); } catch (e) { say((e as Error).message, true); } setBusy(false); }}>Connect replies</button></div>}
      {s.problem && <div className="alert" role="status">Some texts are waiting: {s.problem}</div>}
      {s.people.length > 0 && <><h3 className="subh">Who gets texts</h3><ul className="rows">{s.people.map((p, i) => <li key={i} className="row"><div className="who"><strong>{p.name}</strong><span>Number ending {p.last4}. {p.stopped ? 'Stopped' : !p.confirmed ? 'Not confirmed yet' : p.kinds.map(k => ALERTS[k].name).join(', ')}</span></div></li>)}</ul></>}
    </section>
  );
}
