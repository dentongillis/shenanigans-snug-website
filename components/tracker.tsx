'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { money } from '@/lib/order';
import { fmtDate, fmtTime } from '@/lib/time';
import type { Tracked } from '@/lib/track';

const ORDER: Record<string, [string, string]> = {
  new: ['We have your order', "It's with the kitchen now. This page updates on its own."],
  preparing: ['Your order is being made', 'The kitchen is on it.'],
  ready: ['Your order is ready', 'Come and get it at the bar.'],
  completed: ['Enjoy your meal', 'This order has been picked up.'],
  cancelled: ['This order was cancelled', 'Nothing will be made or charged.'],
};
const TABLE: Record<string, [string, string]> = {
  requested: ['We have your request', "This isn't confirmed yet. Keep this page: it changes as soon as we confirm your table."],
  confirmed: ['Your table is confirmed', 'We hold it for 15 minutes. See you soon.'],
  seated: ['Welcome in', 'Enjoy your evening.'],
  declined: ["We couldn't fit you in", 'That time is full. Try another time, or walk in and sit at the bar.'],
  cancelled: ['This reservation was cancelled', 'You can reserve another time whenever you like.'],
  no_show: ['We missed you', 'You can reserve another time whenever you like.'],
};
const STEPS = ['new', 'preparing', 'ready'];

export function Tracker({ token, start, where, phone }: { token: string; start: Tracked; where: string; phone: string }) {
  const [t, setT] = useState(start);
  const over = ['completed', 'cancelled', 'declined', 'no_show', 'seated'].includes(t.status);
  useEffect(() => {
    if (over) return;
    const id = setInterval(async () => {
      if (document.hidden) return;
      try { const r = await fetch(`/api/track/${token}`); if (r.ok) setT(await r.json()); } catch {}
    }, t.kind === 'order' ? 15_000 : 60_000);
    return () => clearInterval(id);
  }, [token, over, t.kind]);
  const [title, text] = (t.kind === 'order' ? ORDER : TABLE)[t.status] ?? ['Your request', ''];
  return (
    <section className="paper track">
      <div className="card">
        <div role="status"><h1>{title}</h1><p>{text}</p></div>
        {t.kind === 'order' ? (
          <>
            {STEPS.includes(t.status) && <ol className="steps">{['Received', 'Being made', 'Ready'].map((l, i) => <li key={l} className={i <= STEPS.indexOf(t.status) ? 'on' : ''}>{l}</li>)}</ol>}
            <dl><div><dt>Order</dt><dd>#{t.number}, {t.name}</dd></div><div><dt>Pickup</dt><dd>{t.pickup === 'ASAP' ? 'As soon as it is ready' : t.pickup}</dd></div>{where && <div><dt>Where</dt><dd>{where}</dd></div>}</dl>
            <ul className="lines">{t.items.map((i, n) => <li key={n}><div><strong>{i.qty} × {i.name}</strong>{[i.option, ...i.addons, i.note].filter(Boolean).map((x, k) => <small key={k}>{x}</small>)}</div><b>{money(i.cents)}</b></li>)}</ul>
            <p className="sub"><span>Subtotal</span><b>{money(t.subtotalCents)}</b></p><p className="fine">Pay at pickup. Tax is added then.</p>
          </>
        ) : (
          <>
            <dl><div><dt>When</dt><dd>{fmtDate(t.date, true)}, {fmtTime(t.time)}</dd></div><div><dt>Table</dt><dd>{t.guests} guest{t.guests === 1 ? '' : 's'}, {t.name}</dd></div>{t.seat && <div><dt>Seating</dt><dd>{t.seat} (requested)</dd></div>}{where && <div><dt>Where</dt><dd>{where}</dd></div>}</dl>
            {['declined', 'cancelled', 'no_show'].includes(t.status) && <Link className="btn main" href="/booking">Choose another time</Link>}
          </>
        )}
        {phone && <p className="fine">Need to change something? Call <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>.</p>}
      </div>
    </section>
  );
}
