import type { Metadata } from 'next';
import { Btn, PageHead, Rule, SpaceName } from '@/components/bits';
import { getSpaces } from '@/lib/content';

export const metadata: Metadata = { title: 'Our spaces', description: "The Pitch & Pint, The Blarney, The Shamrock Stage and The Paddy Patio: the rooms of Shenanigan's Snug in Cave Creek, Arizona." };
export default async function Spaces() {
  const spaces = await getSpaces();
  return (
    <>
      <PageHead title={<>Explore our<br />spaces</>} lede="From the main bar to the patio, there's a spot at the Snug for every kind of night." />
      <section className="dark spaces-page">
        {spaces.map((x, i) => (
          <div key={x.id} id={`space-${x.id}`}><Rule />
            <article className={i % 2 ? 'flip' : ''} data-rise>
              <img src={x.img} alt={x.name} loading={i ? 'lazy' : undefined} />
              <div><h2><SpaceName name={x.name} /></h2><p>{x.blurb}</p>{x.best && <><h3>The perfect space for</h3><p>{x.best}</p></>}
                {x.bookable ? <Btn href={`/booking?space=${encodeURIComponent(x.name)}#${x.seat ? 'table' : 'private'}`}>Book this space</Btn> : <p className="walkup">Just walk up, no booking needed.</p>}</div>
            </article></div>))}
      </section>
    </>
  );
}
