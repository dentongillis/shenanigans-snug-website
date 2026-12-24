'use client';
import { useEffect, useRef, useState } from 'react';
import type { Popup as P } from '@/lib/types';
import { MONTHS } from '@/lib/time';
import { Btn, LeafRule } from './bits';
import { NewsletterForm } from './forms';

const nth = (d: number) => `${d}${d > 3 && d < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][d % 10] ?? 'th'}`;
/** What the pop-up looks like. The staff area shows this same card as its preview. */
export function PopupCard({ p, close, preview }: { p: P; close?: () => void; preview?: boolean }) {
  const [y, m, d] = (p.date || '').split('-').map(Number);
  return (
    <div className={`popcard${d ? ' big-date' : ''}`} tabIndex={-1}>
      <button type="button" className="popx" aria-label="Close this message" onClick={close} tabIndex={preview ? -1 : undefined}>×</button>
      <img className={p.img ? 'popimg' : 'popbadge'} src={p.img || '/img/badge.webp'} alt="" />
      {d ? <h2 id="pop-title"><span className="pop-kick">{p.title || 'Your title'}</span> <span className="pop-month">{MONTHS[m - 1]}</span> <span className="pop-day">{nth(d)}<i>,</i></span> <span className="pop-year">{y}</span></h2>
        : <><h2 id="pop-title">{p.title || 'Your title'}</h2><LeafRule /></>}
      {p.message && <p>{p.message}</p>}
      {p.signup && (preview ? <div className="news"><span className="fakein">Your email</span><span className="btn main">Keep me posted</span></div> : <NewsletterForm source="popup" />)}
      {p.button && p.link && (preview ? <span className="btn line">{p.button}</span> : <Btn href={p.link} kind={p.signup ? 'line' : 'main'}>{p.button}</Btn>)}
    </div>
  );
}

const KEY = 'snug-popup';
/** Opens once per visit. Changing the message makes it open again for everyone. */
export function Popup({ p }: { p: P }) {
  const ref = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false), id = JSON.stringify([p.title, p.date, p.message, p.img, p.button]);
  useEffect(() => {
    try { if (sessionStorage.getItem(KEY) === id) return; } catch {}
    const t = setTimeout(() => setOpen(true), 1300);
    return () => clearTimeout(t);
  }, [id]);
  useEffect(() => { if (open && !ref.current?.open) { ref.current?.showModal(); ref.current?.querySelector<HTMLElement>('.popcard')?.focus(); } }, [open]);
  // Noted straight away: following the button can take the pop-up off the page before it reports closing.
  const note = () => { try { sessionStorage.setItem(KEY, id); } catch {} }, seen = () => { setOpen(false); note(); };
  if (!open) return null;
  return (
    <dialog ref={ref} className="pop" aria-labelledby="pop-title" onClose={seen} onClick={e => { const t = e.target as HTMLElement; if (t === ref.current || t.closest('a')) { note(); ref.current?.close(); } }}>
      <PopupCard p={p} close={() => ref.current?.close()} />
    </dialog>
  );
}
