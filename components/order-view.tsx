'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { type CartLine, cents, dollars, money, parseAddons } from '@/lib/order';
import type { Slot } from '@/lib/time';
import type { MenuItem } from '@/lib/types';
import { Trap, send } from './forms';
import { sections, slug } from './menu-view';

const KEY = 'snug-cart-v2';

export function OrderView({ menu, slots }: { menu: MenuItem[]; slots: Slot[] }) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]), [pick, setPick] = useState<MenuItem | null>(null), [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), ready = useRef(false);
  const key = useRef('');
  useEffect(() => {
    try { const c = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(c)) setCart(c.filter((l: CartLine) => menu.some(m => m.id === l.id && !m.out && m.opts[l.opt]))); } catch {}
    ready.current = true;
  }, []); // eslint-disable-line
  const save = (c: CartLine[]) => { setCart(c); key.current = ''; setError(''); try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
  const add = (l: CartLine) => {
    const same = cart.findIndex(c => c.id === l.id && c.opt === l.opt && c.note === l.note && c.addons.join() === l.addons.join());
    save(same >= 0 ? cart.map((c, i) => (i === same ? { ...c, qty: Math.min(20, c.qty + l.qty) } : c)) : [...cart, l]);
    setPick(null);
  };
  const line = (l: CartLine) => {
    const it = menu.find(m => m.id === l.id)!, adds = l.addons.map(a => parseAddons(it.addons)[a]).filter(Boolean);
    return { it, adds, cents: (cents(it.opts[l.opt].price) + adds.reduce((s, a) => s + cents(a.price), 0)) * l.qty };
  };
  const total = cart.reduce((s, l) => s + line(l).cents, 0), count = cart.reduce((s, l) => s + l.qty, 0);
  const qty = (i: number, n: number) => save(n < 1 ? cart.filter((_, j) => j !== i) : cart.map((l, j) => (j === i ? { ...l, qty: Math.min(20, n) } : l)));

  async function place(f: HTMLFormElement) {
    setBusy(true); setError('');
    key.current ||= crypto.randomUUID();
    try {
      const r = await send('/api/orders', { ...Object.fromEntries(new FormData(f)), lines: cart, key: key.current });
      try { localStorage.removeItem(KEY); } catch {}
      router.push(`/confirmation/${r.token}`);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const secs = sections(menu);
  return (
    <section className="paper order">
      <div className="order-menu">
        <nav className="jump" aria-label="Menu sections">{secs.map(([c]) => <a key={c} href={`#${slug(c)}`}>{c}</a>)}</nav>
        {secs.map(([cat, items]) => (
          <section key={cat} id={slug(cat)} className="osec"><h2>{cat}</h2>
            <ul>{items.map(i => (
              <li key={i.id}><button type="button" disabled={i.out} onClick={() => setPick(i)}>
                <span><strong>{i.name}</strong>{i.desc && <small>{i.desc}</small>}<b>{i.out ? 'Sold out today' : i.opts.length > 1 ? `From ${dollars(Math.min(...i.opts.map(o => o.price)))}` : dollars(i.opts[0].price)}</b></span>
                {i.img && <img src={i.img} alt="" loading="lazy" />}
              </button></li>))}</ul>
          </section>))}
      </div>
      <aside className={`cart${open ? ' open' : ''}`} aria-label="Your order">
        <div className="cart-head"><h2>Your order</h2><button type="button" className="textbtn cart-close" onClick={() => setOpen(false)}>Back to the menu</button></div>
        {!cart.length ? <p>Nothing here yet. Choose a dish to start your order.</p> : (
          <>
            <ul className="lines">{cart.map((l, i) => { const x = line(l); return (
              <li key={i}><div><strong>{x.it.name}</strong>{x.it.opts[l.opt].label && <small>{x.it.opts[l.opt].label}</small>}{x.adds.map(a => <small key={a.name}>{a.name}</small>)}{l.note && <small>“{l.note}”</small>}
                <span className="qty"><button type="button" aria-label={`One less ${x.it.name}`} onClick={() => qty(i, l.qty - 1)}>−</button>{l.qty}<button type="button" aria-label={`One more ${x.it.name}`} onClick={() => qty(i, l.qty + 1)}>+</button></span></div><b>{money(x.cents)}</b></li>); })}</ul>
            <p className="sub"><span>Subtotal</span><b>{money(total)}</b></p>
            <p className="fine">Tax is added when you pay at pickup.</p>
            <form className="form" onSubmit={e => { e.preventDefault(); place(e.currentTarget); }}>
              <label>Pickup time<select name="pickup" required>{slots.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
              <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
              <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required /></label>
              <label>Note for the kitchen <small>Optional</small><input name="note" maxLength={400} /></label>
              <Trap />
              {!slots.length && <p className="err" role="status">There are no pickup times right now. Please check back soon.</p>}
              {error && <p className="err" role="alert">{error}</p>}
              <button className="btn main" type="submit" disabled={busy || !slots.length}>{busy ? 'Placing your order' : `Place order, ${money(total)}`}</button>
            </form>
          </>)}
      </aside>
      {count > 0 && !open && <button type="button" className="btn main cartbar" onClick={() => { setOpen(true); scrollTo({ top: 0 }); }}>View your order ({count}), {money(total)}</button>}
      {pick && <ItemDialog item={pick} onAdd={add} onClose={() => setPick(null)} />}
    </section>
  );
}

function ItemDialog({ item, onAdd, onClose }: { item: MenuItem; onAdd: (l: CartLine) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), adds = parseAddons(item.addons);
  const [opt, setOpt] = useState(0), [on, setOn] = useState<number[]>([]), [qty, setQty] = useState(1), [note, setNote] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);
  const total = (cents(item.opts[opt].price) + on.reduce((s, a) => s + cents(adds[a].price), 0)) * qty;
  return (
    <dialog ref={ref} className="item" onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current?.close(); }} aria-labelledby="item-name">
      <form method="dialog" onSubmit={e => { e.preventDefault(); onAdd({ id: item.id, opt, addons: on, note: note.trim(), qty }); }}>
        {item.img && <img src={item.img} alt="" />}
        <div className="item-body">
          <h2 id="item-name">{item.name}</h2>{item.desc && <p>{item.desc}</p>}
          {item.opts.length > 1 && <fieldset><legend>Choose one</legend>{item.opts.map((o, i) => <label key={o.label}><input type="radio" name="opt" checked={opt === i} onChange={() => setOpt(i)} />{o.label}<b>{dollars(o.price)}</b></label>)}</fieldset>}
          {adds.length > 0 && <fieldset><legend>Add</legend>{adds.map((a, i) => <label key={a.name}><input type="checkbox" checked={on.includes(i)} onChange={() => setOn(on.includes(i) ? on.filter(x => x !== i) : [...on, i].sort())} />{a.name}<b>+{dollars(a.price)}</b></label>)}</fieldset>}
          <label className="stack">Sauce, side or other requests<input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="Fries, no onion, sauce on the side" /></label>
          <div className="item-foot">
            <span className="qty"><button type="button" aria-label="One less" disabled={qty < 2} onClick={() => setQty(qty - 1)}>−</button>{qty}<button type="button" aria-label="One more" disabled={qty > 19} onClick={() => setQty(qty + 1)}>+</button></span>
            <button className="btn main" type="submit">Add to order, {money(total)}</button>
          </div>
          <button type="button" className="textbtn" onClick={() => ref.current?.close()}>Back to the menu</button>
        </div>
      </form>
    </dialog>
  );
}
