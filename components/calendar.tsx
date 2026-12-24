'use client';
import { DAYS, MONTHS, fmtWhen, pad } from '@/lib/time';
import type { EventType, PubEvent } from '@/lib/types';

export const inkOn = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#12241a' : '#ffffff'; };
export const typeOf = (types: EventType[], id: string) => types.find(t => t.id === id) ?? { id, name: 'Event', color: '#cfd6cf' };
export type YM = { y: number; m: number };
export const shift = ({ y, m }: YM, n: number): YM => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 });
export const ymOf = (date: string): YM => ({ y: +date.slice(0, 4), m: +date.slice(5, 7) - 1 });
export const monthName = ({ y, m }: YM) => `${MONTHS[m]} ${y}`;

export function MonthNav({ view, set }: { view: YM; set: (v: YM) => void }) {
  return <div className="month-nav"><button type="button" aria-label="Previous month" onClick={() => set(shift(view, -1))}>‹</button><h2 aria-live="polite">{monthName(view)}</h2><button type="button" aria-label="Next month" onClick={() => set(shift(view, 1))}>›</button></div>;
}

export function MonthGrid({ view, events, types, today, picked, onPick, off }: { view: YM; events: PubEvent[]; types: EventType[]; today: string; picked: string; onPick: (d: string) => void; /** Staff only: marks days guests can't book. */ off?: (d: string) => boolean }) {
  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay(), days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  return (
    <div className="cal">
      {DAYS.map(d => <div key={d} className="dow" aria-hidden="true">{d.slice(0, 3)}</div>)}
      {Array.from({ length: first }, (_, i) => <div key={`b${i}`} className="blank" />)}
      {Array.from({ length: days }, (_, i) => {
        const date = `${view.y}-${pad(view.m + 1)}-${pad(i + 1)}`, on = events.filter(e => e.date === date);
        return (
          <button key={date} type="button" className={`day${date === today ? ' today' : ''}${off?.(date) ? ' nobook' : ''}`} aria-pressed={date === picked} onClick={() => onPick(date)}
            aria-label={`${MONTHS[view.m]} ${i + 1}, ${on.length ? on.map(e => `${e.title} ${fmtWhen(e)}`).join('; ') : 'nothing scheduled'}${off?.(date) ? ', no table bookings' : ''}`}>
            <b>{i + 1}</b>
            {on.map(e => { const c = typeOf(types, e.kind).color; return <span key={e.id} style={{ background: c, color: inkOn(c) }}>{e.time && <i>{fmtWhen({ time: e.time, end: e.end === 'late' ? 'late' : '' })}</i>}{e.time && ' '}{e.title}</span>; })}
          </button>);
      })}
    </div>
  );
}
