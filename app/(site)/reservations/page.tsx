import type { Metadata } from 'next';
import Link from 'next/link';
import { Btn, PageHead } from '@/components/bits';
import { ReserveForm } from '@/components/forms';
import { getSettings } from '@/lib/content';
import { azNow } from '@/lib/time';

export const metadata: Metadata = { title: 'Reservations', description: "Reserve a table for up to 8 at Shenanigan's Snug in Cave Creek, Arizona." };
export default async function Reservations({ searchParams }: { searchParams: Promise<{ date?: string; time?: string; guests?: string }> }) {
  const s = await getSettings();
  return (
    <>
      <PageHead title="Reserve a table" lede="Tables for up to 8, any day we're open." img="salad" />
      <section className="paper duo">
        {s.reservations ? <div className="card"><h2>Reserve your spot</h2><ReserveForm hours={s.hours} today={azNow().date} start={await searchParams} /></div>
          : <div className="card"><h2>Online reservations are paused</h2><p>Walk-ins are always welcome at the bar.</p><Btn href="/visit" kind="ink">See hours and location</Btn></div>}
        <div><h2>Good to know</h2>
          <ul className="know">
            <li>We hold your table for 15 minutes.</li><li>Walk-ins are always welcome at the bar.</li>
            <li>More than 8 of you? <Link href="/private-parties">Send a party request</Link> and we&apos;ll set up a space.</li>
            <li>Live music nights fill up early, so book ahead for Friday and Saturday.</li>
          </ul></div>
      </section>
    </>
  );
}
