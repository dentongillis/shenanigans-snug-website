'use client';
import { useState } from 'react';
import { DAYS, dayBlocked, fmtDate, fmtWhen, pickupSlots, azNow } from '@/lib/time';
import type { DayOff } from '@/lib/types';
import { useStaff } from './app';

export const offLabel = (d: DayOff) => (d.from === d.to ? fmtDate(d.from, true) : `${fmtDate(d.from)} to ${fmtDate(d.to)}`);

/** The one switch for online ordering. Shown on Today and at the top of Orders. */
export function OrderingSwitch() {
  const { feed, act } = useStaff(), s = feed.settings, next = s.ordering ? pickupSlots(s, s.prepMinutes, azNow())[0] : null;
  return (
    <label className={`switch bigswitch${s.ordering ? ' on' : ''}`}><input type="checkbox" role="switch" checked={s.ordering} onChange={e => act('PATCH', 'settings', { ordering: e.target.checked }, e.target.checked ? 'Online ordering is on' : 'Online ordering is off')} />
      <span><strong>Online ordering is {s.ordering ? 'on' : 'off'}</strong>{!s.ordering ? 'Guests see that ordering is closed.' : next ? `Guests can order now. Next pickup: ${next.value === 'asap' ? 'as soon as possible' : next.label}.` : 'On, but no pickup times are open. Check your hours and days off.'}</span></label>
  );
}
export function TablesSwitch() {
  const { feed, act } = useStaff(), on = feed.settings.reservations;
  return (
    <label className={`switch bigswitch${on ? ' on' : ''}`}><input type="checkbox" role="switch" checked={on} onChange={e => act('PATCH', 'settings', { reservations: e.target.checked }, e.target.checked ? 'Online table booking is on' : 'Online table booking is off')} />
      <span><strong>Online table booking is {on ? 'on' : 'off'}</strong>{on ? 'Guests can request tables on the days you allow.' : 'Guests are told to walk in.'}</span></label>
  );
}

/** Stops or allows table bookings on the day picked in the calendar. */
export function DayBookings({ day }: { day: string }) {
  const { feed, act, go } = useStaff(), s = feed.settings, off = s.daysOff.find(d => day >= d.from && day <= d.to), why = dayBlocked(s, day, 'tables');
  if (day < feed.today) return null;
  const booked = feed.reservations.filter(r => r.date === day && ['requested', 'confirmed'].includes(r.status)).length;
  const save = (daysOff: DayOff[], done: string) => act('PATCH', 'settings', { daysOff }, done);
  return (
    <div className={`daybook${why ? ' off' : ''}`}>
      <p><strong>{why ? 'No online table bookings' : 'Guests can book tables'}</strong>{off ? `${off.closed ? 'Closed' : 'Tables blocked'}${off.reason ? `: ${off.reason}` : ''}${off.from !== off.to ? ` (${offLabel(off)})` : ''}` : why ? (s.opensOn && day < s.opensOn ? `Bookings start ${fmtDate(s.opensOn, true)}` : 'Set in Bookings, under Days and rules') : !s.reservations ? 'But table booking is switched off right now' : booked ? `${booked} booked so far` : 'None booked yet'}</p>
      {off && off.from === off.to ? <button type="button" className="sbtn" onClick={() => save(s.daysOff.filter(d => d !== off), `Guests can book ${fmtDate(day)} again`)}>Allow bookings</button>
        : why ? <button type="button" className="sbtn" onClick={() => go('bookings')}>Change it</button>
          : <button type="button" className="sbtn" onClick={() => save([...s.daysOff, { id: crypto.randomUUID().slice(0, 12), from: day, to: day, reason: '', closed: false }], `No online table bookings on ${fmtDate(day)}`)}>Stop bookings this day</button>}
    </div>
  );
}

export function RulesPanel() {
  const { feed, act } = useStaff(), s = feed.settings, [n, setN] = useState(0);
  const now = s.daysOff.filter(d => d.to >= feed.today), save = (daysOff: DayOff[], done: string) => act('PATCH', 'settings', { daysOff }, done);
  const hit = (d: DayOff) => feed.reservations.filter(r => r.date >= d.from && r.date <= d.to && ['requested', 'confirmed'].includes(r.status)).length;
  return (
    <>
      <div className="switches"><TablesSwitch /></div>
      <section className="sec"><header><h2>Days guests can&apos;t book</h2></header>
        <p>Private parties, holidays, sold-out nights. You can still add phone reservations on these days yourself.</p>
        {now.length > 0 && <ul className="rows">{now.map(d => <li key={d.id} className="row"><div className="who"><strong>{offLabel(d)}</strong><span>{d.closed ? 'Closed: no tables or pickup orders' : 'No table bookings'}{d.reason && `. Guests see: ${d.reason}`}</span>{hit(d) > 0 && <em>{hit(d)} already booked. Call them if you need to move them.</em>}</div><button type="button" className="sbtn" onClick={() => save(s.daysOff.filter(x => x.id !== d.id), `${offLabel(d)} is open for bookings again`)}>Allow bookings</button></li>)}</ul>}
        <form key={n} className="sform panelbox" onSubmit={async e => {
          e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const d: DayOff = { id: crypto.randomUUID().slice(0, 12), from: f.from, to: f.to || f.from, reason: f.reason, closed: f.closed === 'on' };
          if (await save([...s.daysOff, d], `No table bookings: ${offLabel(d)}`)) setN(n + 1);
        }}>
          <h3>Block a day or a run of days</h3>
          <div className="grid2"><label>First day<input name="from" type="date" min={feed.today} required /></label><label>Last day (leave empty for one day)<input name="to" type="date" min={feed.today} /></label></div>
          <label>Reason guests see (optional)<input name="reason" maxLength={80} placeholder="Private party" /></label>
          <label className="check"><input name="closed" type="checkbox" />We&apos;re closed, so stop pickup orders too</label>
          <button className="sbtn main">Block these days</button>
        </form></section>
      <section className="sec"><header><h2>Every week</h2></header>
        <div className="panelbox"><p>Tap the weekdays when you don&apos;t take online table bookings. Walk-ins only.</p>
          <div className="chips" role="group" aria-label="Weekdays without table bookings">{[1, 2, 3, 4, 5, 6, 0].map(d => { const on = s.noTables.includes(d); return <button key={d} type="button" className="chip" aria-pressed={on} onClick={() => act('PATCH', 'settings', { noTables: on ? s.noTables.filter(x => x !== d) : [...s.noTables, d] }, on ? `Guests can book ${DAYS[d]}s again` : `No table bookings on ${DAYS[d]}s`)}>{DAYS[d]}</button>; })}</div></div></section>
      <section className="sec"><header><h2>Opening day</h2></header>
        <form className="sform panelbox" onSubmit={e => { e.preventDefault(); act('PATCH', 'settings', Object.fromEntries(new FormData(e.currentTarget)), 'Opening day saved'); }}>
          <p className="hint">No tables or pickup orders before this day{s.opensAt && ', or before this time on the day itself'}. {s.opensOn > feed.today ? `Right now that's ${fmtDate(s.opensOn, true)}${s.opensAt ? `, ${fmtWhen({ time: s.opensAt, end: 'late' })}` : ''}.` : ''}</p>
          <div className="grid2"><label>First day<input name="opensOn" type="date" defaultValue={s.opensOn} /></label><label>From (optional)<input name="opensAt" type="time" defaultValue={s.opensAt} /></label></div>
          <button className="sbtn main">Save opening day</button></form></section>
    </>
  );
}
