'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { EventType, Flyer, Inquiry, MenuItem, Notice, Order, PubEvent, Reservation, Settings, Space, StaffMember } from '@/lib/types';
import { loadClerk } from './clerk';
import { BookingsPanel, OrdersPanel, TodayPanel, ago } from './live';
import { Logo } from '../logo';
import { ContactsPanel } from './contacts';
import { PadView } from './pad';
import { CalendarPanel, MenuPanel } from './content';
import { SettingsPanel } from './settings';
import { WebsitePanel } from './website';

export type Feed = { settings: Settings; orders: Order[]; reservations: Reservation[]; inquiries: Inquiry[]; notices: Notice[]; unread: number; today: string; preview: boolean; onToday: { id: number; title: string; time: string; end: string; note: string; color: string }[]; out: { id: number; name: string }[]; seats: string[]; /** Booking texts go out on their own. */ texting: boolean };
export type Content = { spaces: Space[]; menu: MenuItem[]; events: PubEvent[]; types: EventType[]; flyers: Flyer[] };
type Session = { me: StaffMember | null; off: boolean; needsOwner: boolean; setupReady: boolean };
export type Tab = 'today' | 'orders' | 'bookings' | 'contacts' | 'calendar' | 'menu' | 'website' | 'settings';

type Ctx = {
  me: StaffMember; feed: Feed; content: Content | null; setContent: (c: Content) => void; go: (t: Tab) => void;
  api: <T = any>(method: string, path: string, data?: unknown) => Promise<T>;
  /** Runs a change, refreshes the live lists if it returned them, and shows any error in the page. */
  act: (method: string, path: string, data?: unknown, done?: string) => Promise<any>;
  say: (text: string, bad?: boolean, undo?: () => void) => void;
  refresh: () => void; offline: string; openPad: () => void;
  sound: boolean; alerts: () => void; ring: () => void;
};
const Staff = createContext<Ctx>(null as unknown as Ctx);
export const useStaff = () => useContext(Staff);

const GROUPS: [string, [Tab, string][]][] = [
  ['Every day', [['today', 'Today'], ['orders', 'Orders'], ['bookings', 'Bookings'], ['contacts', 'Contacts']]],
  ['The website', [['menu', 'Menu'], ['calendar', 'Calendar'], ['website', 'Website'], ['settings', 'Settings']]],
];
const TABS = GROUPS.flatMap(g => g[1]);
/** The four tabs under your thumb on a phone. The rest are behind More. */
const THUMB: Tab[] = ['today', 'orders', 'bookings', 'menu'];
const ICONS: Record<Tab | 'more' | 'pad' | 'bell' | 'sound' | 'mute', string> = {
  bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4ZM10 21h4', sound: 'M4 9h4l5-4v14l-5-4H4ZM16 9a4 4 0 0 1 0 6M18.5 6.500a8 8 0 0 1 0 11', mute: 'M4 9h4l5-4v14l-5-4H4ZM16.500 9.500l5 5M21.500 9.500l-5 5',
  today: 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z', orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6', bookings: 'M4 6h16v14H4ZM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4',
  contacts: 'M3 6h18v12H3ZM3 7l9 7 9-7', menu: 'M7 3v7a2 2 0 0 0 2 2v9M5 3v5M9 3v5M17 3c-2 2-3 5-3 9h3v9', calendar: 'M4 6h16v14H4ZM4 10h16M8 3v5M16 3v5',
  website: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', more: 'M5 7h14M5 12h14M5 17h14', pad: 'M3 5h18v14H3ZM8 5v14M14 5v14',
};
const Icon = ({ k }: { k: keyof typeof ICONS }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[k]} /></svg>;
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
    if (r.ok && !r.headers.get('content-type')?.includes('json')) return r.blob();
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'That did not work. Try again.'), { status: r.status });
    return j;
  }, []);
  useEffect(() => {
    let off = () => {};
    loadClerk().then(c => { setClerk(c); setSignedIn(!!c.isSignedIn); off = c.addListener(() => setSignedIn(!!c.isSignedIn)) ?? off; }).catch(() => setFailed(true));
    return () => off();
  }, []);
  // The owner adds people in Clerk, so a login the site hasn't met yet is let in here, as staff.
  const check = useCallback(() => {
    setError('');
    api('GET', 'session').then(async (s: Session) => setSession(s.me || s.off || s.needsOwner ? s : await api('POST', 'session', { name: nameOf(await loadClerk()) }))).catch(e => setError(e.message));
  }, [api]);
  useEffect(() => { if (signedIn) check(); else setSession(null); }, [signedIn, check]);

  if (failed) return <Gate title="Sign-in could not load"><p>Check your internet connection, then try again.</p><button className="sbtn main" onClick={() => location.reload()}>Try again</button></Gate>;
  if (!clerk) return <Gate title="Staff sign-in"><p role="status">Loading sign-in.</p></Gate>;
  if (!signedIn) return <Gate title="Staff sign-in"><p>Orders, bookings, the menu and the calendar, all in one place.</p><SignIn clerk={clerk} /><p className="gate-new"><strong>First time here?</strong> Use the email address the owner added for you. Not added yet? Ask them.</p></Gate>;
  if (error) return <Gate title="The staff area could not open"><p role="alert">{error}</p><button className="sbtn main" onClick={check}>Try again</button><SignOut clerk={clerk} /></Gate>;
  if (!session) return <Gate title="Staff sign-in"><p role="status">Checking your access.</p></Gate>;
  if (session.off) return <Gate title="Your access is turned off"><p>If that&apos;s a mistake, ask the owner to turn it back on.</p><SignOut clerk={clerk} /></Gate>;
  if (!session.me) return <Claim clerk={clerk} session={session} api={api} done={setSession} />;
  return <Dashboard me={session.me} clerk={clerk} api={api} />;
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="gate">
      <div className="gate-scene"><img src="/img/hero-left.webp" alt="" /><img src="/img/hero-right.webp" alt="" /><Logo /></div>
      <div className="gate-panel"><div className="gate-box"><h1>{title}</h1>{children}<a className="gate-back" href="/">Back to the website</a></div></div>
    </main>
  );
}
/** Clerk's form without its own card, so it sits on our page like the site's other forms. */
const LOOK = {
  variables: { colorPrimary: '#2b6e1d', colorPrimaryForeground: '#fff6e8', colorForeground: '#2a201a', colorMutedForeground: '#62564a', colorBackground: '#f9eee1', colorInput: '#fffdf9', colorInputForeground: '#2a201a', borderRadius: '10px', fontFamily: 'inherit', fontSize: '16px' },
  elements: {
    rootBox: { width: '100%' }, cardBox: { width: '100%', maxWidth: 'none', background: 'none', border: 0, borderRadius: 0, boxShadow: 'none', overflow: 'visible' },
    card: { padding: 0, background: 'none', border: 0, borderRadius: 0, boxShadow: 'none', overflow: 'visible', textAlign: 'left' }, header: { textAlign: 'left', alignItems: 'flex-start' },
    socialButtonsBlockButton: { minHeight: '54px', background: '#fffdf9', border: '1px solid #b9a68e', boxShadow: 'none' }, socialButtonsBlockButtonText: { fontSize: '1rem', fontWeight: 500, color: '#2a201a' },
    dividerLine: { background: '#d5c2a8' }, formFieldLabel: { fontSize: '1rem', fontWeight: 500 }, formFieldInput: { minHeight: '54px', fontSize: '1rem', border: '1px solid #b9a68e', boxShadow: 'none' },
    formButtonPrimary: { minHeight: '58px', borderRadius: '80px', background: '#2b6e1d', border: 0, boxShadow: 'none !important', fontSize: '1rem', fontWeight: 600, '&::after': { display: 'none' }, '&:hover': { background: '#38892a' } },
    footer: { background: 'none', marginTop: '20px' }, footerItem: { background: 'none' },
  },
};
function SignIn({ clerk }: { clerk: any }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    clerk.mountSignIn(el, { appearance: LOOK, routing: 'hash', withSignUp: false, forceRedirectUrl: `/staff${location.search}` });
    return () => clerk.unmountSignIn(el);
  }, [clerk]);
  return <div ref={ref} />;
}
const SignOut = ({ clerk }: { clerk: any }) => <button className="sbtn" type="button" onClick={() => clerk.signOut({ redirectUrl: '/staff' })}>Sign out</button>;

const nameOf = (clerk: any): string => clerk.user?.fullName || clerk.user?.primaryEmailAddress?.emailAddress || '';
function Claim({ clerk, session, api, done }: { clerk: any; session: Session; api: Ctx['api']; done: (s: Session) => void }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  return (
    <Gate title="Set up the owner account">
      {!session.setupReady ? <p>Add a setting named STAFF_SETUP_CODE in Vercel, at least 12 characters long, and redeploy. Then come back and enter it here to become the owner.</p> : (
        <form className="sform" onSubmit={async e => {
          e.preventDefault(); setBusy(true); setError('');
          try { done(await api('POST', 'session', { ...Object.fromEntries(new FormData(e.currentTarget)), name: nameOf(clerk) })); }
          catch (x) { setError((x as Error).message); setBusy(false); }
        }}>
          <label>Setup code<input name="code" required autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
          <p className="hint">This is the STAFF_SETUP_CODE saved in Vercel.</p>
          {error && <p className="bad" role="alert">{error}</p>}
          <button className="sbtn main" disabled={busy}>Become the owner</button>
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
  const [toast, setToast] = useState<{ text: string; bad: boolean; undo?: () => void } | null>(null), [offline, setOffline] = useState(''), [bell, setBell] = useState(false), [more, setMore] = useState(false), [sound, setSound] = useState(false);
  // The iPad view has its own address, so a refresh or a Home Screen icon opens straight into it.
  const [pad, setPad] = useState(() => new URLSearchParams(location.search).get('view') === 'ipad');
  const newest = useRef<number | null>(null), audio = useRef<AudioContext | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((text: string, bad = false, undo?: () => void) => { setToast({ text, bad, undo }); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), bad || undo ? 9000 : 3500); }, []);
  const ring = useCallback(() => { if (audio.current?.state === 'running') chime(audio.current); }, []);
  const take = useCallback((f: Feed) => {
    const top = f.notices[0]?.id ?? 0;
    if (newest.current !== null && top > newest.current) {
      const fresh = f.notices.filter(n => n.id > newest.current! && !n.read);
      if (fresh.length) {
        say(fresh[0].title);
        ring();
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted')
          fresh.slice(0, 3).forEach(n => { try { const x = new Notification(n.title, { body: n.body, tag: `snug-${n.id}`, icon: '/favicon.png' }); x.onclick = () => { focus(); setTab(KIND_TAB[n.kind]); }; } catch {} });
      }
    }
    newest.current = Math.max(top, newest.current ?? 0);
    setFeed(f); setOffline('');
  }, [say, ring]);
  const refresh = useCallback(() => api('GET', 'feed').then(take).catch(e => setOffline(e.message)), [api, take]);
  useEffect(() => { refresh(); const id = setInterval(refresh, 10_000); const vis = () => { if (!document.hidden) refresh(); }; document.addEventListener('visibilitychange', vis); return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); }; }, [refresh]);
  useEffect(() => { if (!content && (tab === 'calendar' || tab === 'menu' || tab === 'website')) api('GET', 'content').then(setContent).catch(e => say(e.message, true)); }, [tab, content, api, say]);
  useEffect(() => { document.title = `${feed?.unread ? `(${feed.unread}) ` : ''}Staff | Shenanigan's Snug`; }, [feed?.unread]);

  const act = useCallback(async (method: string, path: string, data?: unknown, done?: string) => {
    try { const r = await api(method, path, data); if (r && 'notices' in r) take(r); if (done) say(done); return r; }
    catch (e) { say((e as Error).message, true); return null; }
  }, [api, take, say]);
  /** Browsers only allow sound after a tap, and an iPad can cut it off when another app takes over. The button always shows the truth. */
  const alerts = useCallback(async () => {
    const had = audio.current?.state === 'running', a = audio.current ??= new AudioContext();
    a.onstatechange = () => setSound(a.state === 'running');
    if (had) { await a.suspend(); setSound(false); return; }
    await a.resume(); chime(a); setSound(true);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }, []);
  const go = useCallback((t: Tab) => { setTab(t); setBell(false); setMore(false); scrollTo(0, 0); }, []);
  const showPad = useCallback((on: boolean) => { setPad(on); setMore(false); setBell(false); history.replaceState(null, '', on ? '/staff?view=ipad' : '/staff'); }, []);
  const openPad = useCallback(() => { showPad(true); if (audio.current?.state !== 'running') alerts(); }, [showPad, alerts]);
  const toasts = <div className="toast" role="status">{toast && <p className={toast.bad ? 'is-bad' : ''}>{toast.text}{toast.undo && <button type="button" onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>}</p>}</div>;
  const ctx = useMemo(() => feed && ({ me, feed, content, setContent, go, api, act, say, refresh, offline, openPad, sound, alerts, ring }), [me, feed, content, go, api, act, say, refresh, offline, openPad, sound, alerts, ring]);
  if (!ctx || !feed) return <Gate title="Opening the staff area"><p role="status">{offline || 'Loading today’s orders and reservations.'}</p></Gate>;

  const counts: Partial<Record<Tab, number>> = {
    orders: feed.orders.filter(o => o.status === 'new').length, bookings: feed.reservations.filter(r => r.status === 'requested' && r.date >= feed.today).length + feed.inquiries.filter(i => i.kind === 'party' && i.status === 'new').length, contacts: feed.inquiries.filter(i => i.kind === 'message' && i.status === 'new').length,
  };
  if (pad) return <Staff.Provider value={ctx}><PadView close={t => { showPad(false); if (t) go(t); }} />{toasts}</Staff.Provider>;
  const item = ([k, l]: [Tab, string]) => <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><Icon k={k} />{l}{counts[k] ? <b aria-label={`${counts[k]} waiting`}>{counts[k]}</b> : null}</button>;
  const hidden = TABS.filter(t => !THUMB.includes(t[0])), waiting = hidden.reduce((n, t) => n + (counts[t[0]] ?? 0), 0);
  const foot = <><a href="/" target="_blank" rel="noopener">See the website</a><button type="button" onClick={() => clerk.openUserProfile()}>Account and password</button><button type="button" onClick={() => clerk.signOut({ redirectUrl: '/staff' })}>Sign out</button></>;
  return (
    <Staff.Provider value={ctx}>
      <div className="staff">
        <aside className="side">
          <img src="/img/logo.png" alt="Shenanigan's Snug staff area" width={170} height={66} />
          <button type="button" className="padlink" onClick={openPad}><Icon k="pad" />iPad view</button>
          <nav aria-label="Staff">{GROUPS.map(([g, l]) => <div key={g}><h2>{g}</h2>{l.map(item)}</div>)}</nav>
          <div className="side-foot"><span>{me.name}</span>{foot}</div>
        </aside>
        <main className="work">
          <header className="bar">
            <h1>{TABS.find(t => t[0] === tab)![1]}</h1>
            <button type="button" className="sbtn" aria-pressed={sound} onClick={alerts}><Icon k={sound ? 'sound' : 'mute'} /><span>{sound ? 'Sound is on' : 'Turn on sound'}</span></button>
            <button type="button" className="sbtn bell" aria-expanded={bell} aria-controls="notices" onClick={() => setBell(!bell)}><Icon k="bell" /><span>Notifications</span>{feed.unread > 0 && <b>{feed.unread}</b>}</button>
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
        {more && <div className="sheet" role="dialog" aria-label="More staff tools" onClick={e => { if (e.target === e.currentTarget) setMore(false); }}><div><button type="button" className="padlink" onClick={openPad}><Icon k="pad" />iPad view</button><nav aria-label="More">{hidden.map(item)}</nav><div className="side-foot"><span>{me.name}</span>{foot}</div></div></div>}
        <nav className="thumb" aria-label="Staff, phone">{TABS.filter(t => THUMB.includes(t[0])).map(item)}<button type="button" aria-expanded={more} aria-current={!more && hidden.some(t => t[0] === tab) ? 'page' : undefined} onClick={() => setMore(!more)}><Icon k="more" />More{waiting > 0 && <b aria-label={`${waiting} waiting`}>{waiting}</b>}</button></nav>
        {toasts}
      </div>
    </Staff.Provider>
  );
}
