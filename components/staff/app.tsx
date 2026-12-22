'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { EventType, Flyer, Inquiry, MenuItem, Notice, Order, PubEvent, Reservation, Settings, Space, StaffMember } from '@/lib/types';
import { loadClerk } from './clerk';
import { BookingsPanel, OrdersPanel, TodayPanel, ago } from './live';
import { ContactsPanel } from './contacts';
import { CalendarPanel, MenuPanel } from './content';
import { SettingsPanel } from './settings';
import { WebsitePanel } from './website';

export type Feed = { settings: Settings; orders: Order[]; reservations: Reservation[]; inquiries: Inquiry[]; notices: Notice[]; unread: number; today: string; preview: boolean };
export type Content = { spaces: Space[]; menu: MenuItem[]; events: PubEvent[]; types: EventType[]; flyers: Flyer[] };
type Session = { me: StaffMember | null; needsOwner: boolean; setupReady: boolean };
export type Tab = 'today' | 'orders' | 'bookings' | 'contacts' | 'calendar' | 'menu' | 'website' | 'settings';

type Ctx = {
  me: StaffMember; feed: Feed; content: Content | null; setContent: (c: Content) => void; go: (t: Tab) => void;
  api: <T = any>(method: string, path: string, data?: unknown) => Promise<T>;
  /** Runs a change, refreshes the live lists if it returned them, and shows any error in the page. */
  act: (method: string, path: string, data?: unknown, done?: string) => Promise<any>;
  say: (text: string, bad?: boolean) => void;
};
const Staff = createContext<Ctx>(null as unknown as Ctx);
export const useStaff = () => useContext(Staff);

const TABS: [Tab, string][] = [['today', 'Today'], ['orders', 'Orders'], ['bookings', 'Bookings'], ['contacts', 'Contacts'], ['calendar', 'Calendar'], ['menu', 'Menu'], ['website', 'Website'], ['settings', 'Settings']];
const KIND_TAB: Record<string, Tab> = { order: 'orders', reservation: 'bookings', party: 'bookings', message: 'contacts' };

export function StaffApp() {
  const [clerk, setClerk] = useState<any>(null), [signedIn, setSignedIn] = useState(false), [failed, setFailed] = useState(false), [session, setSession] = useState<Session | null>(null), [error, setError] = useState('');
  const api = useCallback(async (method: string, path: string, data?: unknown) => {
    const c = await loadClerk(), token = await c.session?.getToken();
    const blob = data instanceof Blob;
    let r: Response;
    try {
      r = await fetch(`/api/staff/${path}`, { method, headers: { Authorization: `Bearer ${token ?? ''}`, ...(data !== undefined && { 'Content-Type': blob ? data.type : 'application/json' }) }, body: data === undefined ? undefined : blob ? data : JSON.stringify(data) });
    } catch { throw new Error('No connection. Check the internet and try again.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'That did not work. Try again.'), { status: r.status });
    return j;
  }, []);
  useEffect(() => {
    let off = () => {};
    loadClerk().then(c => { setClerk(c); setSignedIn(!!c.isSignedIn); off = c.addListener(() => setSignedIn(!!c.isSignedIn)) ?? off; }).catch(() => setFailed(true));
    return () => off();
  }, []);
  const check = useCallback(() => { setError(''); api('GET', 'session').then(setSession).catch(e => setError(e.message)); }, [api]);
  useEffect(() => { if (signedIn) check(); else setSession(null); }, [signedIn, check]);

  if (failed) return <Gate title="Sign-in could not load"><p>Check your internet connection, then try again.</p><button className="sbtn main" onClick={() => location.reload()}>Try again</button></Gate>;
  if (!clerk) return <Gate title="Staff sign-in"><p role="status">Loading sign-in.</p></Gate>;
  if (!signedIn) return <Gate title="Staff sign-in"><p>New here? Create an account, then enter the invite code from your manager.</p><SignIn clerk={clerk} /></Gate>;
  if (error) return <Gate title="The staff area could not open"><p role="alert">{error}</p><button className="sbtn main" onClick={check}>Try again</button><SignOut clerk={clerk} /></Gate>;
  if (!session) return <Gate title="Staff sign-in"><p role="status">Checking your access.</p></Gate>;
  if (!session.me) return <Claim clerk={clerk} session={session} api={api} done={setSession} />;
  return <Dashboard me={session.me} clerk={clerk} api={api} />;
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="gate"><img src="/img/badge.webp" alt="Shenanigan's Snug" width={200} height={204} /><div className="gate-box"><h1>{title}</h1>{children}</div><a href="/">Go to the public site</a></main>;
}
function SignIn({ clerk }: { clerk: any }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    clerk.mountSignIn(el, { routing: 'hash', withSignUp: true, forceRedirectUrl: '/staff', signUpForceRedirectUrl: '/staff' });
    return () => clerk.unmountSignIn(el);
  }, [clerk]);
  return <div ref={ref} />;
}
const SignOut = ({ clerk }: { clerk: any }) => <button className="sbtn" type="button" onClick={() => clerk.signOut({ redirectUrl: '/staff' })}>Sign out</button>;

function Claim({ clerk, session, api, done }: { clerk: any; session: Session; api: Ctx['api']; done: (s: Session) => void }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const setup = session.needsOwner;
  return (
    <Gate title={setup ? 'Set up the owner account' : 'Enter your invite code'}>
      {setup && !session.setupReady ? <p>Add a setting named STAFF_SETUP_CODE in Vercel, at least 12 characters long, and redeploy. Then come back and enter it here to become the owner.</p> : (
        <form className="sform" onSubmit={async e => {
          e.preventDefault(); setBusy(true); setError('');
          try { done(await api('POST', 'session', { ...Object.fromEntries(new FormData(e.currentTarget)), name: clerk.user?.fullName || clerk.user?.primaryEmailAddress?.emailAddress || '' })); }
          catch (x) { setError((x as Error).message); setBusy(false); }
        }}>
          <label>{setup ? 'Setup code' : 'Invite code'}<input name="code" required autoComplete="off" autoCapitalize={setup ? 'none' : 'characters'} spellCheck={false} /></label>
          <p className="hint">{setup ? 'This is the STAFF_SETUP_CODE saved in Vercel.' : 'An owner makes these in Settings. Each one works once, for 7 days.'}</p>
          {error && <p className="bad" role="alert">{error}</p>}
          <button className="sbtn main" disabled={busy}>{setup ? 'Become the owner' : 'Join the staff area'}</button>
        </form>)}
      <SignOut clerk={clerk} />
    </Gate>
  );
}

/** Two rising notes, loud enough for a kitchen and short enough not to annoy it. */
function chime(ctx: AudioContext) {
  [660, 880, 660, 880].forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.18;
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.18);
  });
}

function Dashboard({ me, clerk, api }: { me: StaffMember; clerk: any; api: Ctx['api'] }) {
  const [tab, setTab] = useState<Tab>('today'), [feed, setFeed] = useState<Feed | null>(null), [content, setContent] = useState<Content | null>(null);
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null), [offline, setOffline] = useState(''), [bell, setBell] = useState(false), [sound, setSound] = useState(false);
  const newest = useRef<number | null>(null), audio = useRef<AudioContext | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((text: string, bad = false) => { setToast({ text, bad }); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), bad ? 9000 : 3500); }, []);
  const take = useCallback((f: Feed) => {
    const top = f.notices[0]?.id ?? 0;
    if (newest.current !== null && top > newest.current) {
      const fresh = f.notices.filter(n => n.id > newest.current! && !n.read);
      if (fresh.length) {
        say(fresh[0].title);
        if (audio.current?.state === 'running') chime(audio.current);
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted')
          fresh.slice(0, 3).forEach(n => { try { const x = new Notification(n.title, { body: n.body, tag: `snug-${n.id}`, icon: '/favicon.png' }); x.onclick = () => { focus(); setTab(KIND_TAB[n.kind]); }; } catch {} });
      }
    }
    newest.current = Math.max(top, newest.current ?? 0);
    setFeed(f); setOffline('');
  }, [say]);
  const refresh = useCallback(() => api('GET', 'feed').then(take).catch(e => setOffline(e.message)), [api, take]);
  useEffect(() => { refresh(); const id = setInterval(refresh, 10_000); const vis = () => { if (!document.hidden) refresh(); }; document.addEventListener('visibilitychange', vis); return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); }; }, [refresh]);
  useEffect(() => { if (!content && (tab === 'calendar' || tab === 'menu' || tab === 'website')) api('GET', 'content').then(setContent).catch(e => say(e.message, true)); }, [tab, content, api, say]);
  useEffect(() => { document.title = `${feed?.unread ? `(${feed.unread}) ` : ''}Staff | Shenanigan's Snug`; }, [feed?.unread]);

  const act = useCallback(async (method: string, path: string, data?: unknown, done?: string) => {
    try { const r = await api(method, path, data); if (r && 'notices' in r) take(r); if (done) say(done); return r; }
    catch (e) { say((e as Error).message, true); return null; }
  }, [api, take, say]);
  async function alerts() {
    if (sound) { await audio.current?.suspend(); setSound(false); return; }
    audio.current ??= new AudioContext(); await audio.current.resume(); chime(audio.current); setSound(true);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }
  const go = useCallback((t: Tab) => { setTab(t); setBell(false); scrollTo(0, 0); }, []);
  const ctx = useMemo(() => feed && ({ me, feed, content, setContent, go, api, act, say }), [me, feed, content, go, api, act, say]);
  if (!ctx || !feed) return <Gate title="Opening the staff area"><p role="status">{offline || 'Loading today’s orders and reservations.'}</p></Gate>;

  const counts: Partial<Record<Tab, number>> = {
    orders: feed.orders.filter(o => o.status === 'new').length, bookings: feed.reservations.filter(r => r.status === 'requested' && r.date >= feed.today).length + feed.inquiries.filter(i => i.kind === 'party' && i.status === 'new').length, contacts: feed.inquiries.filter(i => i.kind === 'message' && i.status === 'new').length,
  };
  return (
    <Staff.Provider value={ctx}>
      <div className="staff">
        <aside className="side">
          <img src="/img/logo.png" alt="Shenanigan's Snug staff area" width={170} height={66} />
          <nav aria-label="Staff">{TABS.map(([k, l]) => <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{l}{counts[k] ? <b aria-label={`${counts[k]} waiting`}>{counts[k]}</b> : null}</button>)}</nav>
          <div className="side-foot"><span>{me.name}</span><button type="button" onClick={() => clerk.openUserProfile()}>Account and password</button><button type="button" onClick={() => clerk.signOut({ redirectUrl: '/staff' })}>Sign out</button></div>
        </aside>
        <main className="work">
          <header className="bar">
            <h1>{TABS.find(t => t[0] === tab)![1]}</h1>
            <button type="button" className="sbtn" aria-pressed={sound} onClick={alerts}>{sound ? 'Sound is on' : 'Turn on sound alerts'}</button>
            <button type="button" className="sbtn bell" aria-expanded={bell} aria-controls="notices" onClick={() => setBell(!bell)}>Notifications{feed.unread > 0 && <b>{feed.unread}</b>}</button>
          </header>
          {bell && (
            <section id="notices" className="notices" aria-label="Notifications">
              <header><h2>Notifications</h2>{feed.unread > 0 && <button type="button" className="slink" onClick={() => act('POST', 'notifications', {})}>Mark all as read</button>}</header>
              {feed.notices.length ? <ul>{feed.notices.map(n => <li key={n.id} className={n.read ? '' : 'unread'}><button type="button" onClick={() => { if (!n.read) act('POST', 'notifications', { id: n.id }); go(KIND_TAB[n.kind]); }}><strong>{n.title}</strong><span>{n.body}</span><small>{ago(n.createdAt)}</small></button></li>)}</ul> : <p>New orders, reservations and requests show up here.</p>}
            </section>)}
          {offline && <p className="alert" role="alert">Not updating: {offline} This page keeps trying.</p>}
          {feed.preview && <p className="alert soft">This is a preview with a temporary database. Anything entered here can disappear at any time.</p>}
          {tab === 'today' && <TodayPanel />}{tab === 'orders' && <OrdersPanel />}{tab === 'bookings' && <BookingsPanel />}{tab === 'contacts' && <ContactsPanel />}
          {tab === 'calendar' && (content ? <CalendarPanel /> : <p>Loading the calendar.</p>)}{tab === 'menu' && (content ? <MenuPanel /> : <p>Loading the menu.</p>)}{tab === 'website' && (content ? <WebsitePanel /> : <p>Loading the website tools.</p>)}{tab === 'settings' && <SettingsPanel />}
        </main>
        <div className="toast" role="status">{toast && <p className={toast.bad ? 'is-bad' : ''}>{toast.text}</p>}</div>
      </div>
    </Staff.Provider>
  );
}
