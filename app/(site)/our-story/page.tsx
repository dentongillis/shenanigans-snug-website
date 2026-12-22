import type { Metadata } from 'next';
import { Btn, Kicker, PageHead } from '@/components/bits';
import { getSettings } from '@/lib/content';
import { PHOTOS, photo } from '@/lib/photos';

export const metadata: Metadata = { title: 'Our story', description: "How Shenanigan's Snug came to the corner of Tatum & Dynamite in Cave Creek, Arizona." };
const Line = ({ items }: { items: [string, React.ReactNode][] }) => <ol className="timeline">{items.map(([l, c]) => <li key={l}><span>{l}</span><p>{c}</p></li>)}</ol>;

export default async function Story() {
  const s = await getSettings();
  return (
    <>
      <PageHead title="Our story" lede="How a small room in an Irish pub found its way to the Arizona desert." />
      <section className="dark tale">
        <div className="tale-a">
          <img src={photo(PHOTOS.hills, 1300)} alt="Green Irish hills under a cloudy sky" />
          <figure data-rise><img src={photo(PHOTOS.fireplace, 1000)} alt="A dog asleep by the fire in a traditional pub" loading="lazy" />
            <blockquote>A small, cozy room tucked inside a pub, where the best conversations and the worst-kept secrets have always lived.<cite>snug, noun, Irish</cite></blockquote></figure>
          <div data-rise><h2>Our past</h2>
            <Line items={[
              ['The family', <>We&apos;ve been pouring pints and plating fish and chips in Cave Creek for years, at our first home in town, Mountain View Pub.</>],
              ['The recipes', <>The cod is battered in Guinness. The corned beef is cooked in it. The Bloody Mary mix has thirteen ingredients, and we&apos;re not telling you a single one.</>],
              ['The idea', <>What we kept coming back to was the snug: the little room off the bar where you settle in, lose track of time and leave with a story.</>],
            ]} /></div>
        </div>
        <div className="tale-b">
          <img src={photo(PHOTOS.bar, 1100)} alt="A long green bar glowing under amber lights" loading="lazy" data-rise />
          <div data-rise><h2>Today</h2>
            <Line items={[
              ['The corner', <>So we found a corner of our own, at Tatum &amp; Dynamite, and built the whole pub around that feeling.</>],
              ['The rooms', <>A main bar for the match, a Bloody Mary bar for the morning after, a stage for the bands and a patio for that Arizona sky.</>],
              s.openingSoon ? ['Opening soon', <>The taps are nearly on. Come for the Guinness-braised Reuben. Stay because somebody started a singalong.</>]
                : ['Now pouring', <>Come for the Guinness-braised Reuben. Stay because somebody started a singalong.</>],
            ]} /></div>
        </div>
      </section>
      <section className="cream behind">
        <div data-rise><Kicker>Jobs</Kicker><h2>Come and pour<br />with us</h2><p>Bartenders, cooks, servers and musicians: tell us who you are.</p><Btn href="/contact?topic=Jobs#message">Join the team</Btn></div>
        <img src={photo(PHOTOS.pour, 1600)} alt="A pint being pulled at the tap" loading="lazy" data-rise />
      </section>
    </>
  );
}
