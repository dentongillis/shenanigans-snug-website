'use client';
import { useEffect, useState } from 'react';
import { azNow, fmtDate } from '@/lib/time';
import type { Inquiry, Subscriber } from '@/lib/types';
import { useStaff } from './app';
import { DeleteBtn } from './content';
import { InquiryList } from './live';

const FROM: Record<string, string> = { popup: 'Pop-up', contact: 'Contact page', footer: 'Bottom of the site', website: 'Website' };
/** Quotes every value, and disarms ones a spreadsheet would run as a formula. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

function Newsletter() {
  const { api, act, say, feed } = useStaff(), [list, setList] = useState<Subscriber[] | null>(null), [find, setFind] = useState('');
  useEffect(() => { api<Subscriber[]>('GET', 'subscribers').then(setList).catch(e => say(e.message, true)); }, [api, say]);
  if (!list) return <p role="status">Loading the newsletter list.</p>;
  const day = (s: Subscriber) => azNow(new Date(s.createdAt)).date, week = list.filter(s => Date.now() - Date.parse(s.createdAt) < 7 * 86400_000).length;
  const shown = list.filter(s => `${s.email} ${s.name}`.toLowerCase().includes(find.toLowerCase()));
  function csv() {
    const text = [['Email', 'Name', 'Signed up', 'Where'], ...list!.map(s => [s.email, s.name, day(s), FROM[s.source] ?? s.source])].map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = `snug-newsletter-${feed.today}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <div className="stats"><p><b>{list.length}</b>on the list</p><p><b>{week}</b>new in the last 7 days</p></div>
      <div className="tools"><label className="find">Find someone<input type="search" value={find} onChange={e => setFind(e.target.value)} /></label>
        <button type="button" className="sbtn" disabled={!list.length} onClick={() => navigator.clipboard.writeText(list.map(s => s.email).join(', ')).then(() => say(`${list.length} email address${list.length === 1 ? '' : 'es'} copied`), () => say('Copying is blocked in this browser. Download the list instead.', true))}>Copy all emails</button>
        <button type="button" className="sbtn main" disabled={!list.length} onClick={csv}>Download the list</button></div>
      <p className="hint">Paste copied emails into the BCC line so guests can&apos;t see each other. Remove anyone who asks to come off the list.</p>
      {shown.length ? <div className="scroll"><table><thead><tr><th>Email</th><th>Name</th><th>Signed up</th><th>Where</th><th /></tr></thead><tbody>{shown.map(s => (
        <tr key={s.id}><td data-l="Email"><a href={`mailto:${s.email}`}>{s.email}</a></td><td data-l="Name">{s.name}</td><td data-l="Signed up">{fmtDate(day(s))}</td><td data-l="Where">{FROM[s.source] ?? s.source}</td><td><DeleteBtn what="them" onDelete={async () => { if (await act('DELETE', `subscribers/${s.id}`, undefined, `${s.email} is off the list`)) setList(list.filter(x => x.id !== s.id)); }} /></td></tr>))}</tbody></table></div>
        : <p>{find ? `Nobody matches “${find}”.` : 'Nobody has signed up yet. Sign-ups from the pop-up, the contact page and the bottom of the site land here.'}</p>}
    </>
  );
}

export const isJob = (i: Inquiry) => i.kind === 'message' && i.topic === 'Jobs', isNote = (i: Inquiry) => i.kind === 'message' && i.topic !== 'Jobs';
export function ContactsPanel() {
  const { feed } = useStaff(), fresh = feed.inquiries.filter(i => i.status === 'new'), notes = fresh.filter(isNote).length, jobs = fresh.filter(isJob).length;
  const [show, setShow] = useState<'msgs' | 'jobs' | 'news'>(notes ? 'msgs' : jobs ? 'jobs' : 'news');
  const seg = (k: typeof show, label: string, n = 0) => <button type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{label}{n > 0 && ` (${n} new)`}</button>;
  return (
    <>
      <div className="segs big" role="group" aria-label="Kind of contact">{seg('msgs', 'Messages', notes)}{seg('jobs', 'Job applications', jobs)}{seg('news', 'Newsletter list')}</div>
      {show === 'news' ? <Newsletter /> : show === 'jobs' ? <InquiryList key="jobs" match={isJob} empty="No applications waiting. People who apply on the Jobs page land here." /> : <InquiryList key="msgs" match={isNote} empty="No messages waiting. Notes from the contact page land here." />}
    </>
  );
}
