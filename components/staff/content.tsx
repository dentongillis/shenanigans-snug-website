'use client';
import { useState } from 'react';
import { MonthGrid, MonthNav, typeOf, ymOf } from '@/components/calendar';
import { sections } from '@/components/menu-view';
import { dollars } from '@/lib/order';
import { dowOf, fmtDate, fmtTime } from '@/lib/time';
import type { EventType, Flyer, MenuItem, PubEvent } from '@/lib/types';
import { useStaff } from './app';
import { toJpeg } from './upload';

export function DeleteBtn({ what, label = 'Delete', onDelete }: { what: string; label?: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  return <button type="button" className={`slink${sure ? ' bad' : ''}`} onBlur={() => setSure(false)} onClick={() => (sure ? onDelete() : setSure(true))}>{sure ? `Tap again to delete ${what}` : label}</button>;
}
export function Picture({ img, set, label, pdf }: { img: string; set: (u: string) => void; label: string; pdf?: boolean }) {
  const { api, say } = useStaff(), [busy, setBusy] = useState(false);
  return (
    <div className="pic">{img && <img src={img} alt="" />}
      <label>{label}<input type="file" accept={pdf ? 'image/*,application/pdf' : 'image/*'} disabled={busy} onChange={async e => {
        const f = e.target.files?.[0]; if (!f) return;
        setBusy(true);
        try { set((await api('POST', 'images', await toJpeg(f, pdf ? 1400 : 1000))).url); } catch (x) { say((x as Error).message, true); }
        setBusy(false);
      }} /></label>{busy && <p role="status">Uploading.</p>}{img && !pdf && <button type="button" className="slink" onClick={() => set('')}>Remove picture</button>}</div>
  );
}

/* ---------- Menu ---------- */
export function MenuPanel() {
  const { content, setContent, act } = useStaff(), { menu } = content!;
  const [find, setFind] = useState(''), [edit, setEdit] = useState<MenuItem | 'new' | null>(null), menus = [...new Set(menu.map(i => i.menu))], [tab, setTab] = useState(menus[0]);
  const put = (i: MenuItem) => setContent({ ...content!, menu: menu.some(m => m.id === i.id) ? menu.map(m => (m.id === i.id ? i : m)) : [...menu, i] });
  const flip = async (i: MenuItem, k: 'out' | 'online') => { const r = await act('PATCH', `menu/${i.id}`, { [k]: !i[k] }, k === 'out' ? (i.out ? `${i.name} is back on` : `${i.name} is sold out`) : `${i.name} ${i.online ? "can't be ordered online" : 'can be ordered online'}`); if (r) put(r); };
  const shown = menu.filter(i => (find ? i.name.toLowerCase().includes(find.toLowerCase()) : i.menu === tab));
  if (edit) return <ItemForm item={edit === 'new' ? null : edit} menus={menus} cats={[...new Set(menu.map(i => i.cat))]} tab={tab} close={() => setEdit(null)} saved={i => { put(i); setEdit(null); }} gone={id => { setContent({ ...content!, menu: menu.filter(m => m.id !== id) }); setEdit(null); }} />;
  const out = menu.filter(i => i.out);
  return (
    <>
      <div className="tools"><div className="segs" role="group" aria-label="Menu">{menus.map(m => <button key={m} type="button" aria-pressed={!find && m === tab} onClick={() => { setTab(m); setFind(''); }}>{m.replace(/ \(.*/, '')}</button>)}</div>
        <label className="find">Find a dish<input type="search" value={find} onChange={e => setFind(e.target.value)} /></label><button type="button" className="sbtn main" onClick={() => setEdit('new')}>Add a dish</button></div>
      {out.length > 0 && <p className="alert soft">Sold out right now: {out.map(i => i.name).join(', ')}. Switch them back on when they return.</p>}
      {sections(shown).map(([cat, items]) => <section key={cat} className="sec"><header><h2>{cat}</h2></header><ul className="rows">{items.map(i => (
        <li key={i.id} className="row"><div className="who"><strong>{i.name}</strong><span>{i.opts.map(o => `${o.label ? o.label + ' ' : ''}${dollars(o.price)}`).join(', ')}{find && `, ${i.menu.replace(/ \(.*/, '')}`}</span></div>
          <label className="check"><input type="checkbox" checked={i.out} onChange={() => flip(i, 'out')} />Sold out</label><label className="check"><input type="checkbox" checked={i.online} onChange={() => flip(i, 'online')} />Order online</label>
          <button type="button" className="sbtn" aria-label={`Edit ${i.name}`} onClick={() => { setEdit(i); scrollTo(0, 0); }}>Edit</button></li>))}</ul></section>)}
      {!shown.length && <p>No dish matches “{find}”.</p>}
    </>
  );
}
function ItemForm({ item, menus, cats, tab, close, saved, gone }: { item: MenuItem | null; menus: string[]; cats: string[]; tab: string; close: () => void; saved: (i: MenuItem) => void; gone: (id: number) => void }) {
  const { act } = useStaff();
  const [f, setF] = useState<Omit<MenuItem, 'id'>>(item ?? { menu: tab, cat: '', note: '', name: '', desc: '', addons: '', opts: [{ label: '', price: 0 }], img: '', out: false, online: tab === 'Main Menu' });
  const [prices, setPrices] = useState(() => (item ? item.opts.map(o => String(o.price)) : ['']));
  const on = (k: keyof typeof f) => ({ value: f[k] as string, onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const setOpts = (opts: typeof f.opts, p: string[]) => { setF({ ...f, opts }); setPrices(p); };
  return (
    <form className="sform panelbox" onSubmit={async e => { e.preventDefault(); const r = await act(item ? 'PUT' : 'POST', item ? `menu/${item.id}` : 'menu', { ...f, opts: f.opts.map((o, i) => ({ label: o.label, price: prices[i] === '' ? NaN : Number(prices[i]) })) }, `${f.name} is saved`); if (r) saved(r); }}>
      <h2>{item ? `Edit ${item.name}` : 'Add a dish'}</h2>
      <label>Dish name<input required maxLength={120} {...on('name')} /></label>
      <div className="grid2"><label>Menu<select {...on('menu')}>{menus.map(m => <option key={m}>{m}</option>)}</select></label><label>Section<input required list="cats" maxLength={80} {...on('cat')} /><datalist id="cats">{cats.map(c => <option key={c} value={c} />)}</datalist></label></div>
      <label>Description<textarea rows={3} maxLength={600} {...on('desc')} /></label>
      <fieldset><legend>Prices</legend>{f.opts.map((o, i) => (
        <div key={i} className="optrow"><label>Size or style{f.opts.length < 2 && ' (optional)'}<input value={o.label} maxLength={80} onChange={e => setF({ ...f, opts: f.opts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} /></label>
          <label>Price in dollars<input required type="number" min={0} max={1000} step="0.01" inputMode="decimal" value={prices[i]} onChange={e => setPrices(prices.map((x, j) => (j === i ? e.target.value : x)))} /></label>
          {f.opts.length > 1 && <button type="button" className="slink" onClick={() => setOpts(f.opts.filter((_, j) => j !== i), prices.filter((_, j) => j !== i))}>Remove</button>}</div>))}
        {f.opts.length < 8 && <button type="button" className="slink" onClick={() => setOpts([...f.opts, { label: '', price: 0 }], [...prices, ''])}>Add another size</button>}</fieldset>
      <label>Paid extras<input maxLength={300} placeholder="Add cheese +$1.00; bacon +$3.00" {...on('addons')} /></label><p className="hint">Write each extra as a name and +$ price, separated by semicolons. Guests can tick them when they order online.</p>
      <label>Note for the whole section<input maxLength={200} placeholder="Served with fries or potato chips" {...on('note')} /></label>
      <Picture img={f.img} set={img => setF(x => ({ ...x, img }))} label="Photo" />
      <div className="tools"><label className="check"><input type="checkbox" checked={f.online} onChange={e => setF({ ...f, online: e.target.checked })} />Order online</label><label className="check"><input type="checkbox" checked={f.out} onChange={e => setF({ ...f, out: e.target.checked })} />Sold out today</label></div>
      <div className="tools"><button className="sbtn main">Save dish</button><button type="button" className="sbtn" onClick={close}>Go back without saving</button>{item && <DeleteBtn what={item.name} onDelete={async () => { if (await act('DELETE', `menu/${item.id}`, undefined, `${item.name} is deleted`)) gone(item.id); }} />}</div>
    </form>
  );
}

/* ---------- Calendar, event types and flyers ---------- */
/** How many more of a weekly event come after this one. */
const laterThan = (all: PubEvent[], e: PubEvent) => all.filter(x => x.title === e.title && x.date > e.date && dowOf(x.date) === dowOf(e.date)).length;
export function CalendarPanel() {
  const { feed, content, setContent, act } = useStaff(), c = content!;
  const [view, setView] = useState(ymOf(feed.today)), [day, setDay] = useState(feed.today), [edit, setEdit] = useState<PubEvent | null>(null), [n, setN] = useState(0);
  const events = (r: PubEvent[] | null) => { if (r) { setContent({ ...c, events: r }); setEdit(null); setN(n + 1); } };
  const on = c.events.filter(e => e.date === day);
  return (
    <>
      <div className="calwork">
        <div><MonthNav view={view} set={setView} /><MonthGrid view={view} events={c.events} types={c.types} today={feed.today} picked={day} onPick={d => { setDay(d); setEdit(null); }} /></div>
        <div className="calside">
          <h2>{fmtDate(day, true)}</h2>
          {on.length ? <ul className="rows">{on.map(e => <li key={e.id} className="row"><i className="dot" style={{ background: typeOf(c.types, e.kind).color }} /><div className="who"><strong>{e.title}</strong><span>{fmtTime(e.time)}</span></div><button type="button" className="slink" onClick={() => setEdit(e)}>Edit</button><DeleteBtn what="it" onDelete={async () => events(await act('DELETE', `events/${e.id}`, undefined, `${e.title} is deleted`))} /></li>)}</ul> : <p>Nothing on this day.</p>}
          <form key={`${edit?.id ?? 'new'}-${day}-${n}`} className="sform panelbox" onSubmit={async e => { e.preventDefault(); events(await act(edit ? 'PUT' : 'POST', edit ? `events/${edit.id}` : 'events', Object.fromEntries(new FormData(e.currentTarget)), edit ? 'Event saved' : 'Event added')); }}>
            <h3>{edit ? 'Edit event' : 'Add an event'}</h3>
            <label>Name<input name="title" required maxLength={120} defaultValue={edit?.title} /></label>
            <div className="grid2"><label>Date<input name="date" type="date" required defaultValue={edit?.date ?? day} /></label><label>Time (empty for all day)<input name="time" type="time" defaultValue={edit?.time} /></label></div>
            <label>Type<select name="kind" defaultValue={edit?.kind ?? c.types[0]?.id}>{c.types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
            <label>Details (optional)<input name="note" maxLength={400} defaultValue={edit?.note} /></label>
            {edit && laterThan(c.events, edit) > 0 && <label className="check"><input name="later" type="checkbox" />Change the {laterThan(c.events, edit)} later ones too</label>}
            {!edit && <label>Repeat every week for<select name="weeks" defaultValue="1"><option value="1">Just this once</option><option value="4">4 weeks</option><option value="8">8 weeks</option><option value="12">12 weeks</option><option value="26">26 weeks</option></select></label>}
            <div className="tools"><button className="sbtn main">{edit ? 'Save event' : 'Add to calendar'}</button>{edit && <button type="button" className="sbtn" onClick={() => setEdit(null)}>Go back without saving</button>}</div>
            {edit && laterThan(c.events, edit) > 0 && <DeleteBtn label={`Delete this and the ${laterThan(c.events, edit)} later ones`} what="them all" onDelete={async () => events(await act('DELETE', `series/${edit.id}`, undefined, `${edit.title} is off the calendar`))} />}
          </form>
        </div>
      </div>
      <Flyers /><Types />
    </>
  );
}
function Types() {
  const { content, setContent, act } = useStaff(), c = content!, take = (r: EventType[] | null) => r && setContent({ ...c, types: r });
  return (
    <section className="sec"><header><h2>Event types and colors</h2></header>
      <ul className="rows">{c.types.map(t => <li key={t.id + t.name + t.color} className="row"><form className="typeform" onSubmit={async e => { e.preventDefault(); take(await act('PUT', `types/${t.id}`, Object.fromEntries(new FormData(e.currentTarget)), 'Event type saved')); }}>
        <label>Color<input type="color" name="color" defaultValue={t.color} /></label><label>Name<input name="name" defaultValue={t.name} required maxLength={40} /></label><button className="sbtn">Save</button></form><DeleteBtn what={t.name} onDelete={async () => take(await act('DELETE', `types/${t.id}`, undefined, `${t.name} is deleted`))} /></li>)}
        <li className="row"><form className="typeform" onSubmit={async e => { e.preventDefault(); const f = e.currentTarget, r = await act('POST', 'types', Object.fromEntries(new FormData(f)), 'Event type added'); if (r) { take(r); f.reset(); } }}><label>Color<input type="color" name="color" defaultValue="#c79bff" /></label><label>New type<input name="name" required maxLength={40} /></label><button className="sbtn main">Add type</button></form></li></ul></section>
  );
}
function Flyers() {
  const { feed, content, setContent, act } = useStaff(), c = content!, [edit, setEdit] = useState<Flyer | 'new' | null>(null), [img, setImg] = useState('');
  const open = (f: Flyer | 'new') => { setEdit(f); setImg(f === 'new' ? '' : f.img); }, cur = edit === 'new' ? null : edit;
  return (
    <section className="sec"><header><h2>Event flyers</h2>{!edit && <button type="button" className="sbtn main" onClick={() => open('new')}>Add a flyer</button>}</header>
      {edit ? <form className="sform panelbox" onSubmit={async e => { e.preventDefault(); const r: Flyer | null = await act(cur ? 'PUT' : 'POST', cur ? `flyers/${cur.id}` : 'flyers', { ...Object.fromEntries(new FormData(e.currentTarget)), img }, 'Flyer saved'); if (r) { setContent({ ...c, flyers: [...c.flyers.filter(f => f.id !== r.id), r].sort((a, b) => a.date.localeCompare(b.date)) }); setEdit(null); } }}>
        <Picture img={img} set={setImg} label="Flyer (photo or PDF)" pdf />
        <label>Event name<input name="title" required maxLength={120} defaultValue={cur?.title} /></label>
        <div className="grid2"><label>First day<input name="date" type="date" required defaultValue={cur?.date} /></label><label>Last day (optional)<input name="end" type="date" defaultValue={cur?.end} /></label><label>Starts (optional)<input name="time" type="time" defaultValue={cur?.time} /></label><label>Ends (optional)<input name="endTime" type="time" defaultValue={cur?.endTime} /></label></div>
        <label>Details<textarea name="note" rows={3} maxLength={800} defaultValue={cur?.note} /></label>
        <div className="tools"><button className="sbtn main">Save flyer</button><button type="button" className="sbtn" onClick={() => setEdit(null)}>Go back without saving</button></div></form>
        : c.flyers.length ? <ul className="rows">{c.flyers.map(f => <li key={f.id} className="row"><img className="thumbnail" src={f.img} alt="" /><div className="who"><strong>{f.title}</strong><span>{fmtDate(f.date, true)}{(f.end || f.date) < feed.today && ', finished and hidden from the site'}</span></div><button type="button" className="sbtn" onClick={() => open(f)}>Edit</button><DeleteBtn what="this flyer" onDelete={async () => { if (await act('DELETE', `flyers/${f.id}`, undefined, 'Flyer deleted')) setContent({ ...c, flyers: c.flyers.filter(x => x.id !== f.id) }); }} /></li>)}</ul>
          : <p>No flyers yet. Add one to feature an event under the calendar.</p>}</section>
  );
}
