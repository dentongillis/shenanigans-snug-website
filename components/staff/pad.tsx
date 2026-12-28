'use client';
import { useEffect, useRef, useState } from 'react';
import { money } from '@/lib/order';
import { azNow, fmtDate, fmtTime, fmtWhen, pad } from '@/lib/time';
import type { MenuItem, Order, Reservation } from '@/lib/types';
import { useStaff, type Tab } from './app';
import { ORDER_LABEL } from './live';

/* The always-on screen for the kitchen and the bar. Everything fits without scrolling the page: orders as tickets
   on the left, the rest of the day down the side. Lists that grow scroll inside themselves. */

const clock = (d: Date) => { const { mins } = azNow(d); return fmtTime(`${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`); };
const wait = (m: number) => (m >= 120 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
const NEXT: Record<string, [string, string]> = { new: ['preparing', 'Start'], preparing: ['ready', 'Ready'], ready: ['completed', 'Picked up and paid'] };
const BACK: Record<string, string> = { preparing: 'new', ready: 'preparing' };

/** Keeps the screen awake while this view is open. Says so if the iPad refuses. */
function useAwake() {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null, gone = false;
    const hold = async () => {
      if (document.hidden) return;
      try { const l = await (navigator as any).wakeLock.request('screen'); if (gone) l.release(); else { lock = l; setAwake(true); } } catch { setAwake(false); }
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { gone = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}); };
  }, []);
  return awake;
}

export function PadView({ close }: { close: (t?: Tab) => void }) {
  const { feed, act, say, sound, alerts, ring, offline } = useStaff(), s = feed.settings;
  const [now, setNow] = useState(() => new Date()), [out, setOut] = useState(false), [struck, setStruck] = useState<Record<string, boolean>>({}), awake = useAwake();
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(id); }, []);

  const mins = (o: Order) => Math.round((Date.parse(o.pickupAt) - now.getTime()) / 60_000);
  const far = (o: Order) => o.status === 'new' && mins(o) > Math.max(60, s.prepMinutes + 30);
  const lane = (k: string) => feed.orders.filter(o => o.status === k);
  const fresh = lane('new').filter(o => !far(o)), later = lane('new').filter(far), making = lane('preparing'), ready = lane('ready');

  // An order nobody has started keeps ringing until someone taps Start.
  const waiting = fresh.length > 0;
  useEffect(() => { if (!waiting) return; const id = setInterval(ring, 30_000); return () => clearInterval(id); }, [waiting, ring]);

  const move = async (o: Order, to: string) => {
    if (await act('PATCH', `orders/${o.id}`, { status: to })) say(`#${100 + o.id} ${o.name}: ${ORDER_LABEL[to].toLowerCase()}`, false, () => act('PATCH', `orders/${o.id}`, { status: o.status }));
  };
  const table = async (r: Reservation, to: string, done: string) => {
    if (await act('PATCH', `reservations/${r.id}`, { status: to })) say(`${r.name}, ${r.guests}: ${done}`, false, () => act('PATCH', `reservations/${r.id}`, { status: r.status }));
  };
  const tally = new Map<string, number>();
  for (const o of [...fresh, ...making]) for (const i of o.items) { const k = i.option ? `${i.name}, ${i.option}` : i.name; tally.set(k, (tally.get(k) ?? 0) + i.qty); }
  const tables = feed.reservations.filter(r => r.date === feed.today && ['requested', 'confirmed'].includes(r.status)), seated = feed.reservations.filter(r => r.date === feed.today && r.status === 'seated');
  const asks = ([
    ['bookings', feed.reservations.filter(r => r.status === 'requested' && r.date > feed.today).length, 'table request', 'for another day'],
    ['bookings', feed.inquiries.filter(i => i.kind === 'party' && i.status === 'new').length, 'private event', 'to answer'],
    ['contacts', feed.inquiries.filter(i => i.kind === 'message' && i.status === 'new').length, 'message', 'to read'],
  ] as [Tab, number, string, string][]).filter(a => a[1]);
  const prep = (n: number) => act('PATCH', 'settings', { prepMinutes: Math.min(180, Math.max(5, s.prepMinutes + n)) });
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
  const canFull = typeof document !== 'undefined' && document.fullscreenEnabled;
  const ticket = { mins, now, move, struck, strike: (k: string) => setStruck(x => ({ ...x, [k]: !x[k] })) };

  return (
    <div className="pad">
      <header className="pad-top">
        <img src="/img/badge.webp" alt="Shenanigan's Snug" width={56} height={57} />
        <p className="pad-clock"><b>{clock(now)}</b><span>{fmtDate(feed.today, true)}</span></p>
        <button type="button" className={`pad-order${s.ordering ? ' on' : ''}`} aria-pressed={s.ordering} onClick={() => act('PATCH', 'settings', { ordering: !s.ordering }, s.ordering ? 'Online ordering is paused' : 'Online ordering is on')}><span>Online ordering</span><b>{s.ordering ? 'On' : 'Paused'}</b></button>
        <div className="pad-prep" role="group" aria-label="Minutes to make an order"><button type="button" aria-label="Five minutes less" disabled={s.prepMinutes <= 5} onClick={() => prep(-5)}>−</button><p><span>Prep time</span><b>{s.prepMinutes} min</b></p><button type="button" aria-label="Five minutes more" disabled={s.prepMinutes >= 180} onClick={() => prep(5)}>+</button></div>
        <button type="button" className={`pad-btn${sound ? '' : ' warn'}`} aria-pressed={sound} onClick={alerts}>{sound ? 'Sound on' : 'Turn on sound'}</button>
        {canFull && <button type="button" className="pad-btn pad-full" onClick={full}>Full screen</button>}
        <button type="button" className="pad-btn" onClick={() => close()}>Close</button>
      </header>
      {(offline || feed.preview || !awake) && <p className={`pad-note${offline ? ' bad' : ''}`} role={offline ? 'alert' : undefined}>{offline ? `Not updating: ${offline} Still trying.` : feed.preview ? 'Practice screen. This preview can clear itself at any time.' : 'To keep this iPad from going to sleep, open its Settings, then Display & Brightness, and set Auto-Lock to Never.'}</p>}
      <main className="pad-main">
        <Lane kind="new" title="New" n={fresh.length} empty="No new orders">
          {fresh.map(o => <Ticket key={o.id} o={o} {...ticket} />)}
          {later.length > 0 && <div className="pad-later"><h3>For later</h3>{later.map(o => <details key={o.id}><summary><b>{o.name}</b><span>{azNow(new Date(o.pickupAt)).date !== feed.today && `${fmtDate(azNow(new Date(o.pickupAt)).date)}, `}{clock(new Date(o.pickupAt))}</span></summary><Ticket o={o} {...ticket} /></details>)}</div>}
        </Lane>
        <Lane kind="preparing" title="Being made" n={making.length} empty="Nothing on the go">{making.map(o => <Ticket key={o.id} o={o} {...ticket} />)}</Lane>
        <Lane kind="ready" title="Ready for pickup" n={ready.length} empty="Nothing waiting">{ready.map(o => <Ticket key={o.id} o={o} {...ticket} />)}</Lane>
      </main>
      <aside className="pad-side" aria-label="The rest of today">
        {tally.size > 0 && <section><h2>To make</h2><ul className="pad-tally">{[...tally].sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k}><b>{n}</b>{k}</li>)}</ul></section>}
        <section><h2>Tables today <span>{tables.length + seated.length ? `${[...tables, ...seated].reduce((n, r) => n + r.guests, 0)} guests` : ''}</span></h2>
          {tables.length ? <ul>{tables.map(r => <li key={r.id} className={`pad-table${r.status === 'requested' ? ' ask' : ''}`}><p><b>{fmtTime(r.time)}</b> {r.name}, {r.guests}{r.seat && <i className="seat">{r.seat}</i>}{r.note && <small>{r.note}</small>}</p>
            {r.status === 'requested' ? <button type="button" onClick={() => table(r, 'confirmed', 'confirmed')}>Confirm</button> : <button type="button" onClick={() => table(r, 'seated', 'seated')}>Seat</button>}</li>)}</ul> : <p className="pad-none">{seated.length ? 'Everyone is seated.' : 'No tables booked.'}</p>}
          {seated.length > 0 && <p className="pad-none">Seated: {seated.map(r => `${r.name}, ${r.guests}`).join('; ')}</p>}</section>
        <section><h2>Sold out</h2>{feed.out.length > 0 && <ul className="pad-out">{feed.out.map(i => <li key={i.id}>{i.name}</li>)}</ul>}<button type="button" className="pad-wide" onClick={() => setOut(true)}>{feed.out.length ? 'Change sold out dishes' : 'Mark a dish sold out'}</button></section>
        <section><h2>On today</h2>{feed.onToday.length ? <ul>{feed.onToday.map(e => <li key={e.id} className="pad-event"><i style={{ background: e.color }} /><p><b>{fmtWhen(e)}</b> {e.title}</p></li>)}</ul> : <p className="pad-none">Nothing on the calendar.</p>}</section>
        {asks.length > 0 && <section><h2>Waiting for an answer</h2>{asks.map(([t, n, what, tail]) => <button key={what} type="button" className="pad-wide" onClick={() => close(t)}>{n} {what}{n === 1 ? '' : 's'} {tail}</button>)}</section>}
      </aside>
      {out && <SoldOut close={() => setOut(false)} />}
    </div>
  );
}

function Lane({ kind, title, n, empty, children }: { kind: string; title: string; n: number; empty: string; children: React.ReactNode }) {
  return <section className={`lane l-${kind}`}><h2>{title}<span>{n}</span></h2><div className="lane-in">{children}{!n && <p className="pad-none">{empty}</p>}</div></section>;
}

function Ticket({ o, mins, move, struck, strike }: { o: Order; mins: (o: Order) => number; now: Date; move: (o: Order, to: string) => void; struck: Record<string, boolean>; strike: (k: string) => void }) {
  const [more, setMore] = useState(false), [sure, setSure] = useState(false), m = mins(o), late = m < 0 && o.status !== 'ready', next = NEXT[o.status];
  return (
    <article className={`ticket t-${o.status}${late ? ' late' : ''}`}>
      <header><h3><span>#{100 + o.id}</span> {o.name}</h3><p><b>{clock(new Date(o.pickupAt))}</b>{o.status !== 'ready' && <span>{late ? `${wait(-m)} late` : m === 0 ? 'due now' : `in ${wait(m)}`}</span>}</p></header>
      <ul>{o.items.map((i, n) => { const k = `${o.id}-${n}`; return (
        <li key={n}><button type="button" disabled={o.status !== 'preparing'} aria-pressed={o.status === 'preparing' ? !!struck[k] : undefined} onClick={() => strike(k)}><b>{i.qty}</b><span>{i.name}{[i.option, ...i.addons].filter(Boolean).map((x, j) => <small key={j}>{x}</small>)}{i.note && <em>{i.note}</em>}</span></button></li>); })}</ul>
      {o.note && <p className="tnote">{o.note}</p>}
      {o.status === 'ready' && <p className="tpay"><b>{money(o.subtotalCents)}</b> plus tax to collect</p>}
      <footer><button type="button" className="go" onClick={() => move(o, next[0])}>{next[1]}</button><button type="button" className="dots" aria-expanded={more} aria-label={`More for order ${100 + o.id}`} onClick={() => { setMore(!more); setSure(false); }}>•••</button></footer>
      {more && <div className="tmore"><a href={`tel:${o.phone.replace(/[^\d+]/g, '')}`}>Call {o.phone}</a>{BACK[o.status] && <button type="button" onClick={() => move(o, BACK[o.status])}>Move back a step</button>}<button type="button" className={sure ? 'bad' : ''} onClick={() => (sure ? move(o, 'cancelled') : setSure(true))}>{sure ? 'Tap again to cancel' : 'Cancel this order'}</button></div>}
    </article>
  );
}

/** A big, quick list for taking dishes off the site and putting them back. */
function SoldOut({ close }: { close: () => void }) {
  const { api, act, say, refresh } = useStaff(), ref = useRef<HTMLDialogElement>(null), [menu, setMenu] = useState<MenuItem[] | null>(null), [find, setFind] = useState('');
  useEffect(() => { ref.current?.showModal(); api<{ menu: MenuItem[] }>('GET', 'content').then(c => setMenu(c.menu)).catch(e => { say(e.message, true); close(); }); }, []); // eslint-disable-line
  const flip = async (i: MenuItem) => { const r: MenuItem | null = await act('PATCH', `menu/${i.id}`, { out: !i.out }); if (r) { setMenu(m => m!.map(x => (x.id === r.id ? r : x))); refresh(); } };
  const shown = (menu ?? []).filter(i => i.name.toLowerCase().includes(find.toLowerCase())).sort((a, b) => Number(b.out) - Number(a.out));
  return (
    <dialog ref={ref} className="padout" onClose={close} aria-labelledby="padout-t" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <header><h2 id="padout-t">Sold out dishes</h2><button type="button" className="pad-wide" onClick={() => ref.current?.close()}>Done</button></header>
      <p>Tap a dish to take it off online ordering and mark it sold out on the menu. Tap again when it&apos;s back.</p>
      <input type="search" aria-label="Find a dish" placeholder="Find a dish" value={find} onChange={e => setFind(e.target.value)} />
      {!menu ? <p role="status">Loading the menu.</p> : <ul>{shown.map(i => <li key={i.id}><button type="button" aria-pressed={i.out} onClick={() => flip(i)}><span>{i.name}<small>{i.menu.startsWith('Happy') ? 'Happy hour' : i.cat}</small></span><b>{i.out ? 'Sold out' : 'On'}</b></button></li>)}</ul>}
    </dialog>
  );
}
