import type { Metadata } from 'next';
import { PageHead } from '@/components/bits';
import { PartyForm } from '@/components/forms';
import { azNow } from '@/lib/time';

export const metadata: Metadata = { title: 'Private parties', description: 'Birthdays, team nights and rehearsal dinners for 9 to 300 at an Irish pub in Cave Creek, Arizona.' };
export default function Parties() {
  return (
    <>
      <PageHead title="Private parties" lede="Birthdays, team nights, rehearsal dinners, wakes done right." img="pizza" />
      <section className="paper duo">
        <div><h2>Your party, our pub</h2><p>Tell us the date and headcount. We&apos;ll get back to you with food and drink options that fit your crowd and your budget.</p>
          <ul className="know"><li>Shared platters, a full buffet, or order off the menu.</li><li>Drink packages or a simple bar tab.</li>
            <li>Book around a live music night and the band comes free.</li><li>Catering for pickup when the party is at your place.</li></ul></div>
        <div className="card"><h2>Plan a party</h2><PartyForm today={azNow().date} /></div>
      </section>
    </>
  );
}
