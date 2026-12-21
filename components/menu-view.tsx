'use client';
import { useState } from 'react';
import { dollars } from '@/lib/order';
import type { MenuItem } from '@/lib/types';

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const LABELS: Record<string, [string, string]> = { 'Main Menu': ['Food', 'food'], 'Happy Hour (Mon–Fri 1–6 PM)': ['Happy hour', 'happy-hour'], 'Breakfast Libations': ['Morning drinks', 'morning-drinks'] };

export function sections(items: MenuItem[]) {
  const map = new Map<string, MenuItem[]>();
  for (const i of items) map.set(i.cat, [...(map.get(i.cat) ?? []), i]);
  return [...map];
}

export function MenuView({ menu, initial }: { menu: MenuItem[]; initial: string }) {
  const tabs = [...new Set(menu.map(i => i.menu))];
  const [tab, setTab] = useState(() => tabs.find(t => LABELS[t]?.[1] === initial) ?? tabs[0]);
  const secs = sections(menu.filter(i => i.menu === tab));
  return (
    <section className="paper">
      <div className="tabs" role="group" aria-label="Choose a menu">
        {tabs.map(t => <button key={t} type="button" aria-pressed={t === tab} onClick={() => setTab(t)}>{LABELS[t]?.[0] ?? t}</button>)}
      </div>
      {tab.startsWith('Happy') && <p className="tabnote">Monday to Friday, 1 to 6 PM.</p>}
      {secs.length > 1 && <nav className="jump" aria-label="Menu sections">{secs.map(([c]) => <a key={c} href={`#${slug(c)}`}>{c}</a>)}</nav>}
      {secs.map(([cat, items]) => (
        <section key={cat} id={slug(cat)} className="msec">
          <header><h2>{cat}</h2>{items.find(i => i.note)?.note && <p>{items.find(i => i.note)!.note}</p>}</header>
          <ul>
            {items.map(i => (
              <li key={i.id} className={i.out ? 'out' : ''}>
                {i.img && <img src={i.img} alt="" loading="lazy" />}
                <div>
                  <h3>{i.name}{i.out && <em>Sold out today</em>}</h3>
                  {i.desc && <p>{i.desc}</p>}
                  {i.addons && <p className="add">{i.addons}</p>}
                  {i.opts.length > 1 && <dl>{i.opts.map(o => <div key={o.label}><dt>{o.label}</dt><dd>{dollars(o.price)}</dd></div>)}</dl>}
                </div>
                {i.opts.length === 1 && <b className="price">{dollars(i.opts[0].price)}{i.opts[0].label && <small>{i.opts[0].label}</small>}</b>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
