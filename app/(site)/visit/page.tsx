import type { Metadata } from 'next';
import { PageHead } from '@/components/bits';
import { MessageForm } from '@/components/forms';
import { getSettings } from '@/lib/content';
import { azNow, hoursTable, openStatus } from '@/lib/time';

export const metadata: Metadata = { title: 'Visit', description: "Hours, location and contact details for Shenanigan's Snug in Cave Creek, Arizona." };
export default async function Visit() {
  const s = await getSettings();
  return (
    <>
      <PageHead title="Find the Snug" lede={`Cave Creek, Arizona. ${openStatus(s.hours, azNow()).text}.`} img="beer" />
      <section className="visit">
        <div><h2>Hours</h2><table><tbody>{hoursTable(s.hours).map(r => <tr key={r.days}><th scope="row">{r.days}</th><td>{r.text}</td></tr>)}<tr><th scope="row">Happy hour</th><td>Mon to Fri, 1 to 6 PM</td></tr></tbody></table></div>
        <div><h2>Where</h2><p>{s.address || 'Street address coming soon'}<br />Cave Creek, Arizona</p>
          {s.address && <p><a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address + ', Cave Creek, AZ')}`}>Get directions</a></p>}</div>
        <div><h2>Say hello</h2>{s.phone || s.email ? <p>{s.phone && <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a>}{s.phone && s.email && <br />}{s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}</p> : <p>Phone and email coming soon. Until then, use the form below.</p>}</div>
      </section>
      <section className="paper duo" id="message">
        <div><h2>Send us a note</h2><p>Questions, lost hats, band bookings, job inquiries. We read everything.</p></div>
        <div className="card"><MessageForm /></div>
      </section>
    </>
  );
}
