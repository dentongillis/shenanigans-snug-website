import type { Metadata } from 'next';
import { Btn, PageHead, Rule } from '@/components/bits';
import { PartyForm, ReserveForm } from '@/components/forms';
import { getSettings, getSpaces, seatsOf } from '@/lib/content';
import { azNow, firstOpen, fmtDate, rulesOf } from '@/lib/time';

export const metadata: Metadata = { title: 'Make a booking', description: "Book a table for up to 8, or a whole space for a private event, at Shenanigan's Snug in Cave Creek, Arizona." };
export default async function Booking({ searchParams }: { searchParams: Promise<{ date?: string; time?: string; guests?: string; space?: string }> }) {
  const [s, spaces, start] = await Promise.all([getSettings(), getSpaces(), searchParams]), today = azNow().date;
  return (
    <>
      <PageHead title={<>Book<br />a table</>} lede={s.opensOn > today ? `We open ${fmtDate(s.opensOn, true)}. Send your request now and we'll get back to you to confirm it. For nine or more, or a private event, use the inquiry form further down.` : s.openingSoon ? "We're opening soon. Send your request now and we'll get back to you to confirm it. For nine or more, or a private event, use the inquiry form further down."
        : "Walk-ins are always welcome, but live music nights fill up early, so it's worth booking ahead. For nine or more, or a private event, use the inquiry form further down."} />
      <section className="dark booking">
        <div className="narrow" id="table">
          {s.reservations ? <><ReserveForm rules={rulesOf(s)} today={today} start={start} seats={seatsOf(spaces)} /><p className="fine center">Tables are for up to 8. We hold yours for 15 minutes.<br />More people, or want a space to yourselves? <a href="#private">Ask about a private event</a>.</p></>
            : <div className="center"><h2>Online booking is paused</h2><p>Walk-ins are always welcome at the bar.</p><Btn href="/contact">Hours and location</Btn></div>}
        </div>
        <Rule />
        <div className="narrow center" id="private">
          <h2 className="huge">Private<br />event hire</h2>
          <p className="lede">Birthdays, team nights, rehearsal dinners and wakes done right. Take a corner of the bar, the stage or the whole patio, with shared platters, a full buffet or orders off the menu.</p>
          <Btn href="/our-spaces">View our spaces</Btn>
          <h3>Make an inquiry</h3>
          <PartyForm today={firstOpen(s, today)} spaces={[...spaces.filter(x => x.bookable).map(x => x.name), 'The whole pub']} space={start.space} />
        </div>
      </section>
    </>
  );
}
