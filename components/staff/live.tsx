'use client';
import { useState } from 'react';
import { money } from '@/lib/order';
import { azNow, fmtDate, fmtTime, fmtWhen } from '@/lib/time';
import type { Inquiry, Order, Reservation } from '@/lib/types';
import { useStaff, type Tab } from './app';
import { OrderingSwitch, RulesPanel, TablesSwitch } from './rules';

export function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`;
}
const tel = (p: string) => p.replace(/[^\d+]/g, '');
const text = (p: string, body: string) => `sms:${tel(p)}?&body=${encodeURIComponent(body)}`;
const Phone = ({ p }: { p: string }) => (p ? <a href={`tel:${tel(p)}`}>{p}</a> : null);

function useBusy() {
  const { act } = useStaff(), [busy, setBusy] = useState('');
  return { busy, run: async (key: string, ...a: Parameters<typeof act>) => { setBusy(key); await act(...a); setBusy(''); } };
}

/* ---------- Today ---------- */
export function TodayPanel() {
  const { feed, go, act, openPad, refresh } = useStaff();
  const open = feed.orders.filter(o => ['new', 'preparing', 'ready'].includes(o.status));
  const tables = feed.reservations.filter(r => r.date === feed.today && ['requested', 'confirmed', 'seated'].includes(r.status));
  const waiting = feed.reservations.filter(r => r.status === 'requested' && r.date > feed.today);
  const fresh = feed.inquiries.filter(i => i.status === 'new');
  const done = feed.orders.filter(o => o.status !== 'cancelled' && azNow(new Date(o.createdAt)).date === feed.today);
  const guests = tables.reduce((n, r) => n + r.guests, 0), asks = feed.reservations.filter(r => r.status === 'requested' && r.date >= feed.today).length + fresh.filter(i => i.kind === 'party').length, notes = fresh.filter(i => i.kind === 'message').length;
  const tile = (t: Tab, n: number, what: string, sub: string, hot = false) => <button type="button" className={hot && n ? 'hot' : ''} onClick={() => go(t)}><b>{n}</b><strong>{what}</strong><span>{sub}</span></button>;
  return (
    <>
      <div className="tiles">
        {tile('orders', open.length, open.length === 1 ? 'order in progress' : 'orders in progress', `${done.length} today, ${money(done.reduce((s, o) => s + o.subtotalCents, 0))} before tax`, open.some(o => o.status === 'new'))}
        {tile('bookings', tables.length, tables.length === 1 ? 'table today' : 'tables today', `${guests} guest${guests === 1 ? '' : 's'}`)}
        {tile('bookings', asks, asks === 1 ? 'booking to answer' : 'bookings to answer', 'Tables and private events', true)}
        {tile('contacts', notes, notes === 1 ? 'new message' : 'new messages', 'Notes and job applications', true)}
      </div>
      <div className="switches">
        <OrderingSwitch /><TablesSwitch />
        <button type="button" className="sbtn" onClick={openPad}>Open the iPad view</button>
      </div>
      <Section title="Orders in progress" more={() => go('orders')}>{open.length ? <div className="cards">{open.map(o => <OrderCard key={o.id} o={o} />)}</div> : <p>No orders waiting. New ones appear here on their own.</p>}</Section>
      <Section title="Tables today" more={() => go('bookings')}>{tables.length ? <ul className="rows">{tables.map(r => <TableRow key={r.id} r={r} />)}</ul> : <p>No reservations for today yet.</p>}</Section>
      <div className="pair">
        <Section title="On today" all="Open the calendar" more={() => go('calendar')}>{feed.onToday.length ? <ul className="rows">{feed.onToday.map(e => <li key={e.id} className="row"><i className="dot" style={{ background: e.color }} /><div className="who"><strong>{e.title}</strong><span>{fmtWhen(e)}</span></div></li>)}</ul> : <p>Nothing on the calendar today.</p>}</Section>
        <Section title="Sold out" all="Open the menu" more={() => go('menu')}>{feed.out.length ? <ul className="rows">{feed.out.map(i => <li key={i.id} className="row"><div className="who"><strong>{i.name}</strong></div><button type="button" className="sbtn" onClick={async () => { if (await act('PATCH', `menu/${i.id}`, { out: false }, `${i.name} is back on`)) refresh(); }}>Put it back on</button></li>)}</ul> : <p>Everything on the menu is available.</p>}</Section>
      </div>
      {waiting.length > 0 && <Section title="Reservations waiting for an answer" more={() => go('bookings')}><ul className="rows">{waiting.map(r => <TableRow key={r.id} r={r} dated />)}</ul></Section>}
      {fresh.length > 0 && <Section title="New private events and messages" more={() => go(fresh[0].kind === 'party' ? 'bookings' : 'contacts')}><ul className="rows">{fresh.slice(0, 5).map(i => <InquiryRow key={i.id} i={i} />)}</ul></Section>}
    </>
  );
}
function Section({ title, more, all = 'See all', children }: { title: string; more: () => void; all?: string; children: React.ReactNode }) {
  return <section className="sec"><header><h2>{title}</h2><button type="button" className="slink" onClick={more}>{all}</button></header>{children}</section>;
}

/* ---------- Orders ---------- */
const NEXT: Record<string, [string, string]> = { new: ['preparing', 'Start making it'], preparing: ['ready', 'Mark ready'], ready: ['completed', 'Picked up and paid'] };
export const ORDER_LABEL: Record<string, string> = { new: 'New', preparing: 'Being made', ready: 'Ready', completed: 'Picked up', cancelled: 'Cancelled' };

export function OrderCard({ o }: { o: Order }) {
  const { busy, run } = useBusy(), [sure, setSure] = useState(false), next = NEXT[o.status], path = `orders/${o.id}`;
  const due = new Date(o.pickupAt), late = due.getTime() < Date.now() && o.status !== 'ready', at = azNow(due), today = azNow().date;
  return (
    <article className={`ocard s-${o.status}`}>
      <header><h3>#{100 + o.id} {o.name}</h3><span className="tag">{ORDER_LABEL[o.status]}</span></header>
      <p className={late ? 'due late' : 'due'}>{o.pickup === 'ASAP' ? 'ASAP, due ' : 'Due '}{at.date !== today && `${fmtDate(at.date)}, `}{fmtTime(`${Math.floor(at.mins / 60)}:${String(at.mins % 60).padStart(2, '0')}`)}{late && ' (late)'}</p>
      <ul>{o.items.map((i, n) => <li key={n}><b>{i.qty}</b><div>{i.name}{[i.option, ...i.addons].filter(Boolean).map((x, k) => <small key={k}>{x}</small>)}{i.note && <em>{i.note}</em>}</div></li>)}</ul>
      {o.note && <p className="note">{o.note}</p>}
      <p className="meta"><span>{money(o.subtotalCents)} plus tax</span><Phone p={o.phone} /></p>
      <footer>
        {next && <button type="button" className="sbtn main" disabled={!!busy} onClick={() => run('n', 'PATCH', path, { status: next[0] })}>{next[1]}</button>}
        {o.status === 'ready' && <a className="sbtn" href={text(o.phone, `Hi ${o.name}, your order #${100 + o.id} from Shenanigan's Snug is ready. Come and get it at the bar!`)}>Text them</a>}
        <button type="button" className={`slink${sure ? ' bad' : ''}`} disabled={!!busy} onBlur={() => setSure(false)} onClick={() => (sure ? run('c', 'PATCH', path, { status: 'cancelled' }) : setSure(true))}>{sure ? `Tap again to cancel #${100 + o.id}` : 'Cancel order'}</button>
      </footer>
    </article>
  );
}
export function OrdersPanel() {
  const { feed } = useStaff(), past = feed.orders.filter(o => ['completed', 'cancelled'].includes(o.status)).sort((a, b) => b.id - a.id), { run, busy } = useBusy();
  return (
    <>
      <div className="switches"><OrderingSwitch /></div>
      <div className="board">{(['new', 'preparing', 'ready'] as const).map(s => { const list = feed.orders.filter(o => o.status === s); return (
        <section key={s}><h2>{ORDER_LABEL[s]} <span>{list.length}</span></h2>{list.map(o => <OrderCard key={o.id} o={o} />)}{!list.length && <p>{s === 'new' ? 'No new orders.' : s === 'preparing' ? 'Nothing being made.' : 'Nothing waiting for pickup.'}</p>}</section>); })}</div>
      <section className="sec"><header><h2>Finished in the last 14 days</h2></header>
        {past.length ? <div className="scroll"><table><thead><tr><th>Order</th><th>Name</th><th>Placed</th><th>Items</th><th>Subtotal</th><th>Status</th><th /></tr></thead><tbody>{past.map(o => { const at = azNow(new Date(o.createdAt)); return (
          <tr key={o.id}><td data-l="Order">#{100 + o.id}</td><td data-l="Name">{o.name}</td><td data-l="Placed">{fmtDate(at.date)}</td><td data-l="Items">{o.items.map(i => `${i.qty} ${i.name}`).join(', ')}</td><td data-l="Subtotal">{money(o.subtotalCents)}</td><td data-l="Status">{ORDER_LABEL[o.status]}</td><td><button type="button" className="slink" disabled={!!busy} onClick={() => run('r', 'PATCH', `orders/${o.id}`, { status: 'ready' }, `Order #${100 + o.id} is open again`)}>Reopen</button></td></tr>); })}</tbody></table></div> : <p>Finished and cancelled orders are listed here.</p>}</section>
    </>
  );
}

/* ---------- Reservations ---------- */
const TABLE_LABEL: Record<string, string> = { requested: 'Needs an answer', confirmed: 'Confirmed', seated: 'Seated', declined: 'Declined', cancelled: 'Cancelled', no_show: 'No-show' };
function TableRow({ r, dated }: { r: Reservation; dated?: boolean }) {
  const { feed } = useStaff(), { busy, run } = useBusy(), set = (status: string, done: string) => run(status, 'PATCH', `reservations/${r.id}`, { status }, done);
  const when = `${fmtDate(r.date, true)} at ${fmtTime(r.time)}`, auto = feed.texting && r.texts, texting = auto ? ". We're texting them" : '';
  const told = r.told && (r.told.error ? `Text not delivered. ${r.told.error} Please call them.` : r.told.sent ? `${r.told.kind === 'confirmed' ? 'Confirmation' : r.told.kind === 'declined' ? 'Answer' : 'Cancellation'} texted` : 'Text going out');
  return (
    <li className={`row s-${r.status}`}>
      <div className="when"><b>{fmtTime(r.time)}</b>{dated && <span>{fmtDate(r.date)}</span>}</div>
      <div className="who"><strong>{r.name}, {r.guests}{r.seat && <i className="seat">{r.seat}</i>}</strong><span><Phone p={r.phone} />{r.source === 'staff' && ' Added by staff'}</span>{r.note && <em>{r.note}</em>}{told ? <small className={`told${r.told!.error ? ' bad' : ''}`}>{told}</small> : r.texts && ['requested', 'confirmed'].includes(r.status) && <small className="told">Wants texts about this booking</small>}</div>
      <span className="tag">{TABLE_LABEL[r.status]}</span>
      <div className="acts">
        {r.status === 'requested' && <><button className="sbtn main" disabled={!!busy} onClick={() => set('confirmed', `${r.name}'s table is confirmed${texting}`)}>Confirm</button><button className="sbtn" disabled={!!busy} onClick={() => set('declined', `${r.name}'s request was declined${texting}`)}>Decline</button></>}
        {r.status === 'confirmed' && <><button className="sbtn main" disabled={!!busy} onClick={() => set('seated', `${r.name} is seated`)}>Seat them</button>
          {r.phone && (!auto || r.told?.error) && <a className="sbtn" href={text(r.phone, `Hi ${r.name}, your table for ${r.guests} at Shenanigan's Snug is confirmed for ${when}.${r.seat ? ` Seating request: ${r.seat}.` : ''} We hold it for 15 minutes. See you soon!`)}>Text confirmation</a>}
          <button className="slink" disabled={!!busy} onClick={() => set('no_show', `${r.name} is marked as a no-show`)}>No-show</button><button className="slink" disabled={!!busy} onClick={() => set('cancelled', `${r.name}'s table was cancelled${texting}`)}>Cancel</button></>}
        {['declined', 'cancelled', 'no_show', 'seated'].includes(r.status) && <button className="slink" disabled={!!busy} onClick={() => set('confirmed', `${r.name}'s table is confirmed again`)}>Undo</button>}
      </div>
    </li>
  );
}
function ReservationsPanel() {
  const { feed, act } = useStaff(), [adding, setAdding] = useState(false), [show, setShow] = useState<'open' | 'all'>('open');
  const list = feed.reservations.filter(r => show === 'all' || (r.date >= feed.today && ['requested', 'confirmed', 'seated'].includes(r.status)));
  const days = [...new Set(list.map(r => r.date))];
  return (
    <>
      <div className="tools"><div className="segs" role="group" aria-label="Show"><button type="button" aria-pressed={show === 'open'} onClick={() => setShow('open')}>Upcoming</button><button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>All, with the past week</button></div>
        <button type="button" className="sbtn main" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'Close the form' : 'Add a phone reservation'}</button></div>
      {adding && <form className="sform panelbox grid3" onSubmit={async e => { e.preventDefault(); if (await act('POST', 'reservations', Object.fromEntries(new FormData(e.currentTarget)), 'Reservation added')) setAdding(false); }}>
        <label>Date<input name="date" type="date" defaultValue={feed.today} required /></label><label>Time<input name="time" type="time" defaultValue="18:00" required /></label><label>Guests<input name="guests" type="number" min={1} max={300} defaultValue={2} required /></label>
        <label>Name<input name="name" required maxLength={80} /></label><label>Phone (optional)<input name="phone" type="tel" /></label><label>Seating (optional)<select name="seat"><option value="">No preference</option>{feed.seats.map(x => <option key={x}>{x}</option>)}</select></label><label className="wide">Note (optional)<input name="note" maxLength={400} /></label>
        <button className="sbtn main">Add reservation</button></form>}
      {days.map(d => { const on = list.filter(r => r.date === d), live = on.filter(r => ['requested', 'confirmed', 'seated'].includes(r.status)); return (
        <section key={d} className="sec"><header><h2>{d === feed.today ? 'Today, ' : ''}{fmtDate(d, d !== feed.today)}</h2><span>{live.length} table{live.length === 1 ? '' : 's'}, {live.reduce((s, r) => s + r.guests, 0)} guests</span></header><ul className="rows">{on.map(r => <TableRow key={r.id} r={r} />)}</ul></section>); })}
      {!days.length && <p>No reservations yet. Requests from the website land here, and you can add ones you take by phone.</p>}
    </>
  );
}

/* ---------- Parties and messages ---------- */
/** Opens a PDF or photo in a new tab. Word files are saved instead, since browsers can't show them. */
function ResumeBtn({ i }: { i: Inquiry }) {
  const { api, say } = useStaff(), [busy, setBusy] = useState(false), view = !/\.docx?$/.test(i.resume);
  async function open() {
    const tab = view ? window.open('', '_blank') : null; // Opened before the wait, or the browser blocks it.
    setBusy(true);
    try {
      const url = URL.createObjectURL(await api<Blob>('GET', `resumes/${i.id}`));
      if (tab) tab.location.href = url; else { const a = document.createElement('a'); a.href = url; a.download = `${i.name} - ${i.resume}`; a.click(); }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) { tab?.close(); say((e as Error).message, true); }
    setBusy(false);
  }
  return <button type="button" className="sbtn resumebtn" disabled={busy} onClick={open}>{busy ? 'Opening' : view ? 'Open resume' : 'Download resume'}<span>{i.resume}</span></button>;
}
export function InquiryRow({ i }: { i: Inquiry }) {
  const { busy, run } = useBusy(), done = i.status === 'handled';
  const subject = i.kind === 'party' ? `Your party at Shenanigan's Snug, ${fmtDate(i.date, true)}` : i.topic === 'Jobs' ? "Working at Shenanigan's Snug" : "Your message to Shenanigan's Snug";
  return (
    <li className={`row s-${i.status}`}>
      <div className="who"><strong>{i.kind === 'party' ? `${i.name}: party of ${i.guests}, ${fmtDate(i.date, true)}` : `${i.name}: ${i.topic === 'Jobs' ? 'job application' : 'message'}`}</strong><span>{i.email} <Phone p={i.phone} /></span>{i.topic && i.topic !== 'Jobs' && <em>{i.kind === 'party' ? 'Space: ' : 'About: '}{i.topic}</em>}{i.message && <p className="msg">{i.message}</p>}{i.resume && <ResumeBtn i={i} />}<small>{ago(i.createdAt)}</small></div>
      <div className="acts"><a className="sbtn main" href={`mailto:${i.email}?subject=${encodeURIComponent(subject)}`}>Reply by email</a>
        <button className="sbtn" disabled={!!busy} onClick={() => run('s', 'PATCH', `inquiries/${i.id}`, { status: done ? 'new' : 'handled' }, done ? 'Moved back to new' : 'Marked as handled')}>{done ? 'Move back to new' : 'Mark handled'}</button></div>
    </li>
  );
}
export function InquiryList({ match, empty }: { match: (i: Inquiry) => boolean; empty: string }) {
  const { feed } = useStaff();
  return <>{(['new', 'handled'] as const).map(s => { const l = feed.inquiries.filter(i => match(i) && i.status === s); return <section key={s} className="sec"><header><h2>{s === 'new' ? 'New' : 'Handled'}</h2></header>{l.length ? <ul className="rows">{l.map(i => <InquiryRow key={i.id} i={i} />)}</ul> : <p>{s === 'new' ? empty : 'Nothing handled yet.'}</p>}</section>; })}</>;
}

/* ---------- Bookings: tables and private events in one place ---------- */
export function BookingsPanel() {
  const { feed } = useStaff(), waiting = feed.inquiries.filter(i => i.kind === 'party' && i.status === 'new').length;
  const [show, setShow] = useState<'tables' | 'events' | 'rules'>(() => (waiting && !feed.reservations.some(r => r.status === 'requested' && r.date >= feed.today) ? 'events' : 'tables'));
  return (
    <>
      <div className="segs big" role="group" aria-label="Kind of booking"><button type="button" aria-pressed={show === 'tables'} onClick={() => setShow('tables')}>Tables</button><button type="button" aria-pressed={show === 'events'} onClick={() => setShow('events')}>Private events{waiting > 0 && ` (${waiting} new)`}</button><button type="button" aria-pressed={show === 'rules'} onClick={() => setShow('rules')}>Days and rules</button></div>
      {show === 'rules' ? <RulesPanel /> : show === 'tables' ? <ReservationsPanel /> : <InquiryList match={i => i.kind === 'party'} empty="No inquiries waiting. Private event requests from the booking page land here." />}
    </>
  );
}
