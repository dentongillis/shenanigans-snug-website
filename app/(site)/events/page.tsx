import type { Metadata } from 'next';
import { PageHead } from '@/components/bits';
import { EventsView } from '@/components/events-view';
import { getEvents, getFlyers, getSettings, getTypes } from '@/lib/content';
import { azNow, rulesOf } from '@/lib/time';

export const metadata: Metadata = { title: 'Live music and events', description: 'Live music, trivia and game days at an Irish pub in Cave Creek, Arizona.' };
export default async function Events() {
  const [events, types, flyers, s] = await Promise.all([getEvents(), getTypes(), getFlyers(), getSettings()]);
  const today = azNow().date;
  return (
    <>
      <PageHead title={<>Music, trivia<br />and craic</>} lede="Live bands, trivia nights and every big game on the screens. Here's what's coming up." />
      <EventsView events={events} types={types} flyers={flyers.filter(f => (f.end || f.date) >= today)} today={today} rules={s.reservations ? rulesOf(s) : null} />
    </>
  );
}
