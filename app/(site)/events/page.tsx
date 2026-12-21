import type { Metadata } from 'next';
import { PageHead } from '@/components/bits';
import { EventsView } from '@/components/events-view';
import { getEvents, getFlyers, getTypes } from '@/lib/content';
import { azNow } from '@/lib/time';

export const metadata: Metadata = { title: 'Live music and events', description: 'Live music, trivia and game days at an Irish pub in Cave Creek, Arizona.' };
export default async function Events() {
  const [events, types, flyers] = await Promise.all([getEvents(), getTypes(), getFlyers()]);
  const today = azNow().date;
  return (
    <>
      <PageHead title="Music, trivia and craic" lede="Live bands on the weekend, trivia midweek, and every big game on the screens." img="band" pos="50% 30%" />
      <EventsView events={events} types={types} flyers={flyers.filter(f => (f.end || f.date) >= today)} today={today} />
    </>
  );
}
