'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MONTHS, azNow, fmtDate, fmtTime, fmtWhen, tableTimes } from '@/lib/time';
import type { EventType, Flyer, PubEvent, Rules } from '@/lib/types';
import { MonthGrid, MonthNav, type YM, monthName, typeOf, ymOf } from './calendar';

function EventRow({ e, types }: { e: PubEvent; types: EventType[] }) {
  const t = typeOf(types, e.kind);
  return <li><i style={{ background: t.color }} /><div><strong>{e.title}</strong><span>{fmtWhen(e)}, {t.name.toLowerCase()}</span>{e.note && <p>{e.note}</p>}</div></li>;
}

/** Flyer on the front, details on the back. Turns on hover, tap or Enter. */
function FlyerCard({ f, today }: { f: Flyer; today: string }) {
  const [on, setOn] = useState(false), [m, d] = [MONTHS[+f.date.slice(5, 7) - 1].slice(0, 3), +f.date.slice(8)];
  return (
    <div className={`flyer${on ? ' on' : ''}`} role="button" tabIndex={0} aria-pressed={on} aria-label={`${f.title}, ${on ? 'show the flyer' : 'show the details'}`}
      onClick={e => { if (!(e.target as HTMLElement).closest('a')) setOn(!on); }} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOn(!on); } }}>
      <div className="flyer-in">
        <div className="fside front"><span style={{ backgroundImage: `url("${f.img}")` }} /><img src={f.img} alt={`Flyer for ${f.title}`} loading="lazy" /><em>Details</em></div>
        <div className="fside back"><header><time dateTime={f.date}>{m}<b>{d}</b></time><h4>{f.title}</h4></header>
          <p className="fwhen">{fmtDate(f.date, true)}{f.end && f.end !== f.date ? ` to ${fmtDate(f.end, true)}` : ''}{f.time ? `, ${fmtTime(f.time)}` : ''}{f.endTime ? ` to ${fmtTime(f.endTime)}` : ''}</p>
          <p className="fnote">{f.note}</p><Link className="btn main sm" tabIndex={on ? 0 : -1} href={`/booking?date=${f.date < today ? today : f.date}#table`}>Book a table</Link></div>
      </div>
    </div>
  );
}

export function EventsView({ events, types, flyers, today, rules }: { events: PubEvent[]; types: EventType[]; flyers: Flyer[]; today: string; rules: Rules | null }) {
  // Opens on the next day with something on, so nobody lands on an empty month.
  const next = events.find(e => e.date >= today)?.date ?? today;
  const [view, setView] = useState<YM>(ymOf(next)), [picked, setPicked] = useState(next), [mode, setMode] = useState<'cal' | 'list'>('cal'), [msg, setMsg] = useState('');
  const inMonth = events.filter(e => { const v = ymOf(e.date); return v.y === view.y && v.m === view.m; });
  const upcoming = inMonth.filter(e => e.date >= today), list = upcoming.length ? upcoming : inMonth;
  const byDay = [...new Set(list.map(e => e.date))], day = events.filter(e => e.date === picked);
  async function pdf() {
    setMsg('Building your calendar.');
    try { await (await import('@/lib/calendar-pdf')).downloadCalendar(view, inMonth, types); setMsg(`${monthName(view)} calendar downloaded.`); }
    catch { setMsg('The PDF could not be made. Check your connection and try again.'); }
  }
  return (
    <section className="dark events">
      <div className="events-bar" id="calendar">
        <MonthNav view={view} set={v => { setView(v); setMsg(''); }} />
        <div className="seg" role="group" aria-label="Choose a view">
          <button type="button" aria-pressed={mode === 'cal'} onClick={() => setMode('cal')}>Calendar</button><button type="button" aria-pressed={mode === 'list'} onClick={() => setMode('list')}>List</button></div>
        <button type="button" className="btn line sm" onClick={pdf}>Download calendar (PDF)</button>
      </div>
      <p className="fine" role="status">{msg}</p>
      {mode === 'cal' ? (
        <div className="cal-wrap">
          <div><MonthGrid {...{ view, events, types, today, picked }} onPick={setPicked} />
            <ul className="legend">{types.map(t => <li key={t.id}><i style={{ background: t.color }} />{t.name}</li>)}</ul></div>
          <div className="cal-side">
            <div className="dayview" aria-live="polite"><h3>{fmtDate(picked, true)}</h3>
              {day.length ? <ul className="evs">{day.map(e => <EventRow key={e.id} e={e} types={types} />)}</ul> : <p>Nothing on the calendar for this day.</p>}
              {rules && tableTimes(rules, picked, azNow()).length > 0 && <Link className="btn main" href={`/booking?date=${picked}#table`}>Book a table for this day</Link>}</div>
            {flyers.length > 0 && <div className="flyers"><h3>Event flyers</h3><div>{flyers.map(f => <FlyerCard key={f.id} f={f} today={today} />)}</div></div>}
          </div>
        </div>
      ) : (
        <div className="evlist">{byDay.map(d => <section key={d}><h3>{fmtDate(d)}</h3><ul className="evs">{list.filter(e => e.date === d).map(e => <EventRow key={e.id} e={e} types={types} />)}</ul></section>)}
          {!byDay.length && <p>Nothing scheduled for {monthName(view)} yet.</p>}</div>
      )}
    </section>
  );
}
