import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Btn, Kicker, Node, PageHead } from '@/components/bits';
import { MessageForm, NewsletterForm } from '@/components/forms';
import { getSettings } from '@/lib/content';
import { hoursTable } from '@/lib/time';

export const metadata: Metadata = { title: 'Contact', description: "Hours, location, newsletter and contact details for Shenanigan's Snug in Cave Creek, Arizona." };
export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const s = await getSettings(), { topic } = await searchParams;
  if (topic === 'Jobs') redirect('/jobs#apply'); // Old links
  // Maps gets the street address, or the crossing by its full street names when there is none.
  const place = encodeURIComponent(s.street ? `${s.street}, Cave Creek, AZ ${s.zip}`.trim() : 'N Tatum Blvd & E Dynamite Blvd, Cave Creek, AZ');
  return (
    <>
      <PageHead title={<>Have a<br />question?</>} />
      <section className="dark reach">
        <dl>
          <div><dt>Address</dt>{s.address && <dd>{s.address}<br />Cave Creek, Arizona</dd>}{s.street && <dd className="sm">{s.street}<br />Cave Creek, AZ {s.zip}</dd>}</div>
          {s.phone && <div><dt>Phone</dt><dd><a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a></dd></div>}
          {s.email && <div><dt>Email</dt><dd><a href={`mailto:${s.email}`}>{s.email}</a></dd></div>}
          <div><dt>{s.openingSoon ? 'Opening hours, from day one' : 'Opening hours'}</dt>{hoursTable(s.hours).map(r => <dd key={r.days} className="sm">{r.days}, {r.text}</dd>)}</div>
        </dl>
        <Btn href="#message">Send us a note</Btn>
        <Node />
        <h2>Find us</h2>
        <iframe className="map" title="Map of Tatum and Dynamite in Cave Creek" src={`https://www.google.com/maps?q=${place}&z=14&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        <Btn href={`https://www.google.com/maps/dir/?api=1&destination=${place}`}>Get directions</Btn>
      </section>
      <section className="cream touch">
        <div className="touch-news" id="newsletter" data-rise><img src="/img/badge.webp" alt="" width={150} height={153} loading="lazy" /><Kicker>Newsletter</Kicker><h2>Be the first<br />to know</h2><p>Opening news, live music and the odd bit of craic, straight to your inbox. Want off the list? Just reply and tell us.</p><NewsletterForm source="contact" name /></div>
        <div id="message" data-rise><Kicker>Say hello</Kicker><h2>Send us a note</h2><p>Questions, band bookings, lost hats. We read everything. Looking for work? <a href="/jobs">Apply on our Jobs page</a>.</p><MessageForm topic={topic} key={topic} /></div>
      </section>
    </>
  );
}
