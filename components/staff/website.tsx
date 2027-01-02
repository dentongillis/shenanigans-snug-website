'use client';
import { useState } from 'react';
import { PopupCard } from '@/components/popup';
import type { Popup, Space } from '@/lib/types';
import { useStaff } from './app';
import { DeleteBtn, Picture } from './content';

function PopupEditor() {
  const { feed, act } = useStaff(), [p, setP] = useState<Popup>(feed.settings.popup), over = !!p.until && p.until < feed.today;
  const on = (k: 'title' | 'date' | 'message' | 'button' | 'link' | 'until') => ({ value: p[k] ?? '', onChange: (e: { target: { value: string } }) => setP({ ...p, [k]: e.target.value }) });
  const save = (next: Popup, done: string) => act('PATCH', 'settings', { popup: next }, done);
  return (
    <section className="sec"><header><h2>Pop-up on the home page</h2></header>
      <p>Opens over the home page once per visit. When you change the message, everyone sees it again.</p>
      <div className="popwork">
        <form className="sform panelbox" onSubmit={e => { e.preventDefault(); save(p, p.on ? 'Pop-up updated' : 'Pop-up saved, but it is switched off'); }}>
          <label className="switch"><input type="checkbox" role="switch" checked={p.on} onChange={async e => { const next = { ...p, on: e.target.checked }; if (await save(next, next.on ? 'The pop-up is showing' : 'The pop-up is off')) setP(next); }} /><span><strong>Show the pop-up</strong>{!p.on ? 'Off' : over ? 'Finished: the last day has passed' : 'On'}</span></label>
          <label>Title<input maxLength={80} required={p.on} {...on('title')} /></label>
          <label>Big date (optional)<input type="date" {...on('date')} /></label>
          <label>Message<textarea rows={4} maxLength={600} {...on('message')} /></label>
          <label className="check"><input type="checkbox" checked={p.signup} onChange={e => setP({ ...p, signup: e.target.checked })} />Ask for their email (goes to your newsletter list)</label>
          <div className="grid2"><label>Button words (optional)<input maxLength={40} placeholder="See the calendar" {...on('button')} /></label><label>Button goes to<input maxLength={300} placeholder="/events" list="pages" {...on('link')} /></label></div>
          <datalist id="pages">{['/menu', '/events', '/booking', '/our-spaces', '/our-story', '/contact', '/order'].map(x => <option key={x} value={x} />)}</datalist>
          <label>Last day to show it (optional)<input type="date" {...on('until')} /></label>
          <Picture img={p.img} set={img => setP(x => ({ ...x, img }))} label="Picture (optional, the logo shows without one)" />
          <button className="sbtn main">Save pop-up</button>
        </form>
        <div className="popview" aria-label="Preview"><p className="hint">Preview</p><PopupCard p={p} preview /></div>
      </div>
    </section>
  );
}

function Spaces() {
  const { content, setContent, act } = useStaff(), c = content!, [edit, setEdit] = useState<Space | 'new' | null>(null), [img, setImg] = useState(''), cur = edit === 'new' ? null : edit;
  const open = (s: Space | 'new') => { setEdit(s); setImg(s === 'new' ? '' : s.img); }, take = (r: Space[] | null) => { if (r) { setContent({ ...c, spaces: r }); setEdit(null); } };
  return (
    <section className="sec"><header><h2>Our spaces</h2>{!edit && <button type="button" className="sbtn main" onClick={() => open('new')}>Add a space</button>}</header>
      {edit ? <form className="sform panelbox" onSubmit={async e => { e.preventDefault(); take(await act(cur ? 'PUT' : 'POST', cur ? `spaces/${cur.id}` : 'spaces', { ...Object.fromEntries(new FormData(e.currentTarget)), bookable: new FormData(e.currentTarget).has('bookable'), img }, 'Space saved')); }}>
        <Picture img={img} set={setImg} label="Photo" />
        <label>Name<input name="name" required maxLength={60} defaultValue={cur?.name} placeholder="The Blarney" /></label>
        <label>Description<textarea name="blurb" rows={3} required maxLength={400} defaultValue={cur?.blurb} /></label>
        <label>The perfect space for (optional)<input name="best" maxLength={160} defaultValue={cur?.best} /></label>
        <label className="check"><input name="bookable" type="checkbox" defaultChecked={cur?.bookable ?? true} />Guests can book this space (untick for walk-up only)</label>
        <label>Seating choice on table bookings (optional)<input name="seat" maxLength={40} defaultValue={cur?.seat} placeholder="Inside" /></label><p className="hint">Guests can pick this when they book a table. Spaces with the same name show as one choice. Leave it empty to keep this space off the list.</p>
        <div className="tools"><button className="sbtn main">Save space</button><button type="button" className="sbtn" onClick={() => setEdit(null)}>Go back without saving</button></div></form>
        : <ul className="rows">{c.spaces.map((s, i) => <li key={s.id} className="row"><img className="thumbnail wide" src={s.img} alt="" /><div className="who"><strong>{s.name}{s.bookable && s.seat && <i className="seat">{s.seat}</i>}</strong><span>{s.blurb}</span></div>
          <button type="button" className="sbtn" disabled={!i} aria-label={`Move ${s.name} earlier`} onClick={async () => take(await act('PATCH', `spaces/${s.id}`, { move: 'up' }))}>↑</button><button type="button" className="sbtn" disabled={i === c.spaces.length - 1} aria-label={`Move ${s.name} later`} onClick={async () => take(await act('PATCH', `spaces/${s.id}`, { move: 'down' }))}>↓</button>
          <button type="button" className="sbtn" onClick={() => open(s)}>Edit</button><DeleteBtn what={s.name} onDelete={async () => take(await act('DELETE', `spaces/${s.id}`, undefined, `${s.name} is deleted`))} /></li>)}</ul>}
    </section>
  );
}

export function WebsitePanel() {
  const { feed, act } = useStaff(), s = feed.settings;
  return (
    <>
      <div className="switches"><label className="switch"><input type="checkbox" role="switch" checked={s.openingSoon} onChange={e => act('PATCH', 'settings', { openingSoon: e.target.checked }, e.target.checked ? 'The site says opening soon' : 'The site shows you as open')} /><span><strong>Opening soon</strong>{s.openingSoon ? 'On: switch this off the day you open. Ordering has its own switch in Orders.' : 'Off: the site shows you as open'}</span></label></div>
      <PopupEditor />
      <Spaces />
      <section className="sec"><header><h2>Announcement bar</h2></header>
        <form className="sform panelbox" onSubmit={e => { e.preventDefault(); act('PATCH', 'settings', Object.fromEntries(new FormData(e.currentTarget)), 'Announcement updated'); }}><label>One line across the top of every page<input name="announcement" maxLength={160} defaultValue={s.announcement} /></label><p className="hint">Leave it empty to hide the bar.</p><button className="sbtn main">Save announcement</button></form></section>
    </>
  );
}
