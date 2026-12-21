'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fmtDate, fmtTime } from '@/lib/time';
import type { EventType, Flyer, PubEvent } from '@/lib/types';
import { MonthGrid, MonthNav, type YM, monthName, typeOf, ymOf } from './calendar';

function EventRow({ e, types }: { e: PubEvent; types: EventType[] }) {
  const t = typeOf(types, e.kind);
  return <li><i style={{ background: t.color }} /><div><strong>{e.title}</strong><span>{fmtTime(e.time)}, {t.name.toLowerCase()}</span>{e.note && <p>{e.note}</p>}</div></li>;
}

export function EventsView({ events, types, flyers, today }: { events: PubEvent[]; types: EventType[]; flyers: Flyer[]; today: string }) {
  const [view, setView] = useState<YM>(ymOf(today)), [picked, setPicked] = useState(today), [mode, setMode] = useState<'cal' | 'list'>('cal'), [msg, setMsg] = useState('');
  useEffect(() => { if (matchMedia('(max-width: 760px)').matches) setMode('list'); }, []);
  const inMonth = events.filter(e => { const v = ymOf(e.date); return v.y === view.y && v.m === view.m; });
  const upcoming = inMonth.filter(e => e.date >= today), list = upcoming.length ? upcoming : inMonth;
  const byDay = [...new Set(list.map(e => e.date))], day = events.filter(e => e.date === picked);
  async function pdf() {
    setMsg('Building your calendar.');
    try { await (await import('@/lib/calendar-pdf')).downloadCalendar(view, inMonth, types); setMsg(`${monthName(view)} calendar downloaded.`); }
    catch { setMsg('The PDF could not be made. Check your connection and try again.'); }
  }
  return (
    <section className="paper events">
      <div className="events-bar">
        <MonthNav view={view} set={v => { setView(v); setMsg(''); }} />
        <div className="seg" role="group" aria-label="Choose a view">
          <button type="button" aria-pressed={mode === 'cal'} onClick={() => setMode('cal')}>Calendar</button><button type="button" aria-pressed={mode === 'list'} onClick={() => setMode('list')}>List</button></div>
        <button type="button" className="btn line dark sm" onClick={pdf}>Download calendar (PDF)</button>
      </div>
      <p className="fine" role="status">{msg}</p>
      {mode === 'cal' ? (
        <div className="cal-wrap">
          <div><MonthGrid {...{ view, events, types, today, picked }} onPick={setPicked} />
            <ul className="legend">{types.map(t => <li key={t.id}><i style={{ background: t.color }} />{t.name}</li>)}</ul></div>
          <div className="dayview" aria-live="polite"><h3>{fmtDate(picked, true)}</h3>
            {day.length ? <ul className="evs">{day.map(e => <EventRow key={e.id} e={e} types={types} />)}</ul> : <p>Nothing on the calendar. The bar is open and the stools are free.</p>}
            {picked >= today && <Link className="btn ink" href={`/reservations?date=${picked}`}>Reserve a table</Link>}</div>
        </div>
      ) : (
        <div className="evlist">{byDay.map(d => <section key={d}><h3>{fmtDate(d)}</h3><ul className="evs">{list.filter(e => e.date === d).map(e => <EventRow key={e.id} e={e} types={types} />)}</ul></section>)}
          {!byDay.length && <p>Nothing scheduled for {monthName(view)} yet.</p>}</div>
      )}
      {flyers.length > 0 && <div className="flyers"><h2>Coming up</h2><div>{flyers.map(f => (
        <article key={f.id}><img src={f.img} alt={`Flyer for ${f.title}`} loading="lazy" />
          <div><h3>{f.title}</h3><p><b>{fmtDate(f.date, true)}{f.end && f.end !== f.date ? ` to ${fmtDate(f.end, true)}` : ''}{f.time ? `, ${fmtTime(f.time)}` : ''}{f.endTime ? ` to ${fmtTime(f.endTime)}` : ''}</b></p>{f.note && <p>{f.note}</p>}
            <Link className="btn ink sm" href={`/reservations?date=${f.date < today ? today : f.date}`}>Reserve a table</Link></div></article>))}</div></div>}
    </section>
  );
}
