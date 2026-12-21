import Link from 'next/link';
import { Btn, Panel } from '@/components/bits';
import { OldLinks } from '@/components/chrome';
import { QuickReserve } from '@/components/forms';
import { getEvents, getMenu, getSettings } from '@/lib/content';
import { dollars } from '@/lib/order';
import { MONTHS, addDays, azNow, dowOf, DAYS, fmtTime, isHappyHour, openStatus } from '@/lib/time';

const FAVS = ["Pub's Big Pretzel", 'Irish Pub Nachos', 'Shrimp Buckets', 'Steamed Clams or Mussels', 'Grilled Skewers', 'Irish Club'];

export default async function Home() {
  const [s, menu, events] = await Promise.all([getSettings(), getMenu(), getEvents()]);
  const now = azNow(), status = openStatus(s.hours, now), happy = isHappyHour(now);
  const favs = FAVS.map(n => menu.find(i => i.name === n && i.menu === 'Main Menu')).filter(i => !!i);
  const week = events.filter(e => e.date >= now.date && e.date <= addDays(now.date, 13)).slice(0, 5);
  return (
    <>
      <OldLinks />
      <section className="hero">
        <img src="/img/mussels2.jpg" alt="Steamed mussels with toasted bread and a pint of Guinness" fetchPriority="high" />
        <div className="hero-copy">
          <h1>Pull up a stool. Stay for the shenanigans.</h1>
          <p>Guinness-battered fish and chips, a proper pint, and live music on the weekend. Cave Creek&apos;s snug little Irish pub.</p>
          <div className="cta"><Btn href="/reservations" kind="brass">Reserve a table</Btn><Btn href="/menu">See the menu</Btn></div>
          <p className="open"><i className={status.open ? 'on' : ''} />{status.text}</p>
        </div>
      </section>
      {s.reservations && <QuickReserve hours={s.hours} today={now.date} />}

      <section className="manifesto">
        <p className="big">The cod is battered in Guinness. The corned beef is cooked in it.</p>
        <p>The Bloody Mary mix has thirteen ingredients, and we&apos;re not telling you a single one. Same family recipes as Mountain View Pub, in a room built for settling in.</p>
      </section>

      <section className="favs">
        <div className="sec-head"><h2>House favorites</h2><p>The plates regulars order before they&apos;ve sat down.</p></div>
        <div className="fav-grid">
          {favs.map(i => (
            <Link key={i.id} href={`/menu#${i.cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="fav">
              <img src={i.img} alt="" loading="lazy" />
              <h3>{i.name}</h3>
              <span>{i.out ? 'Sold out today' : i.opts.length > 1 ? `From ${dollars(Math.min(...i.opts.map(o => o.price)))}` : dollars(i.opts[0].price)}</span>
            </Link>
          ))}
        </div>
        <div className="center"><Btn href="/menu">See the full menu</Btn></div>
      </section>

      <Panel img="bar" alt="The back bar at Mountain View Pub, stacked with whiskey bottles">
        <h2>Meet us at the bar</h2>
        <p>{happy ? 'Happy hour is on right now, until 6 PM.' : 'Happy hour runs Monday to Friday, 1 to 6 PM.'}</p>
        <dl className="prices">
          {[['20oz domestic drafts', '$5'], ['Frozen margaritas', '$6'], ['Well drinks', '$6'], ['Half pub nachos', '$8']].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
        </dl>
        <Btn href="/menu?tab=happy-hour">See the happy hour menu</Btn>
      </Panel>

      <Panel img="band" alt="A band playing live on the patio" pos="50% 35%" flip>
        <h2>What&apos;s on</h2>
        <ol className="week">
          {week.map(e => (
            <li key={e.id}><time dateTime={e.date}><b>{Number(e.date.slice(8))}</b>{MONTHS[+e.date.slice(5, 7) - 1].slice(0, 3)}</time>
              <div><strong>{e.title}</strong><span>{DAYS[dowOf(e.date)]}, {fmtTime(e.time)}</span></div></li>
          ))}
          {!week.length && <li>Nothing on the calendar for the next two weeks. Come for the pint instead.</li>}
        </ol>
        <Btn href="/events">See the full calendar</Btn>
      </Panel>

      <Panel img="pizza" alt="Pizza and wine on the patio" light>
        <h2>Bring the whole crew</h2>
        <p>Birthdays, team nights, rehearsal dinners and send-offs. Tell us the date and the headcount and we&apos;ll sort the food, the drinks and the room.</p>
        <Btn href="/private-parties" kind="ink">Plan a party</Btn>
      </Panel>
    </>
  );
}
