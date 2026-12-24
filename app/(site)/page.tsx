import { Btn, Kicker, LeafRule, Node, Rule, SpaceName } from '@/components/bits';
import { OldLinks, Reveal, Track } from '@/components/chrome';
import { QuickReserve } from '@/components/forms';
import { Leaf } from '@/components/logo';
import { Popup } from '@/components/popup';
import { getSettings, getSpaces } from '@/lib/content';
import { PHOTOS, photo } from '@/lib/photos';
import { azNow, rulesOf } from '@/lib/time';

const PLATES = [['fish', 'Guinness-battered fish and chips'], ['pie', "Shepherd's pie under garlic mash and Irish cheddar"], ['burger', 'Black Angus pub burger and fries'], ['mussels', 'Mussels steamed in white wine and garlic'], ['bloody', 'The house Bloody Mary']] as const;

export default async function Home() {
  const [s, spaces] = await Promise.all([getSettings(), getSpaces()]), today = azNow().date;
  return (
    <>
      <OldLinks />
      {s.popup.on && (!s.popup.until || s.popup.until >= today) && <Popup p={s.popup} />}
      <section className="hero">
        <div className="hero-scene" aria-hidden="true"><img src="/img/hero-left.webp" alt="" fetchPriority="high" /><img src="/img/hero-right.webp" alt="" fetchPriority="high" /></div>
        <div className="glow" aria-hidden="true" />
        <Node />
        <h1><span>Your neighborhood</span> <span>Irish pub</span></h1>
        <p className="lede">Located on the corner of Tatum &amp; Dynamite, Shenanigan&apos;s Snug brings the warmth and charm of a traditional Irish pub to your neighborhood. Enjoy homemade breakfast, lunch and dinner, Irish beers on tap, a fine selection of Irish whiskey and a little shenanigans.</p>
        {s.reservations ? <QuickReserve rules={rulesOf(s)} today={today} /> : <Btn href="/contact">Hours and location</Btn>}
        <Node flip />
      </section>

      <Reveal img={photo(PHOTOS.bar, 2000)} small={photo(PHOTOS.bar, 900)} alt="A long green bar glowing under amber lights, with whiskey shelved to the ceiling" />

      <section className="cream story-home">
        <div data-rise>
          <Kicker>Our story</Kicker>
          <h2>Shenanigan&apos;s Snug</h2>
          <p>In an Irish pub, the snug is the small, cozy room off the bar where the best conversations happen. Ours has a proper pint, a plate from the family recipe book, and room for the whole neighborhood.</p>
          <div className="cta"><Btn href="/our-story">More about us</Btn><Btn href="/contact">Find us</Btn></div>
        </div>
        <div className="overlap" data-rise><img src={photo(PHOTOS.fireplace, 1100)} alt="A dog asleep by the fire in a traditional pub" loading="lazy" /><img src={photo(PHOTOS.pint, 700)} alt="A pint of red ale by an open fire" loading="lazy" /></div>
      </section>

      <section className="dark spaces-home">
        <div className="shead" data-rise><span className="arcs" aria-hidden="true"><b /><Leaf /><b /></span><h2><i aria-hidden="true" />Explore our spaces<i aria-hidden="true" /></h2></div>
        <Track label="space" className={`spaces n${Math.min(4, spaces.length)}`}>
          {spaces.map(x => <li key={x.id} data-rise><a href={`/our-spaces#space-${x.id}`}><span className="frame"><img src={x.img} alt="" loading="lazy" /></span><h3><SpaceName name={x.name} /></h3></a><LeafRule /><p>{x.blurb}</p></li>)}
        </Track>
        <div className="center"><Btn href="/our-spaces">See more</Btn></div>
        <Rule />
        <div className="music">
          <div className="music-head" data-rise><Kicker>Must hear</Kicker><h2>Live music at the Snug</h2></div>
          <div className="music-pics" data-rise><img src={photo(PHOTOS.banjo, 900)} alt="A banjo player in a dim pub session" loading="lazy" /><img src={photo(PHOTOS.fiddle, 900)} alt="A fiddler playing in the corner of a pub" loading="lazy" /></div>
          <div className="music-copy" data-rise><p>Local bands on the Shamrock Stage, trivia nights, and every big game on the screens.</p><Btn href="/events">See what&apos;s on</Btn></div>
        </div>
      </section>

      <section className="cream menu-home">
        <div data-rise><Kicker>Food and drinks at the Snug</Kicker><h2>Menu</h2>
          <p>Cod battered in Guinness, corned beef cooked in it, and a Bloody Mary mix with thirteen ingredients we&apos;re not telling you. Irish favorites and American pub classics, made in house.</p>
          <div className="cta"><Btn href="/menu">View full menu</Btn><Btn href="/order" kind="line">Order online</Btn></div></div>
        <Track label="dish" className="plates">{PLATES.map(([k, c]) => <li key={k}><figure><img src={photo(PHOTOS[k], 1300)} alt={c} loading="lazy" /><figcaption>{c}</figcaption></figure></li>)}</Track>
      </section>
    </>
  );
}
