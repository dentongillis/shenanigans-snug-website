import type { Metadata } from 'next';
import { Btn, PageHead, Panel } from '@/components/bits';

export const metadata: Metadata = { title: 'Our story', description: 'A second home in Cave Creek from the family behind Mountain View Pub.' };
export default function Story() {
  return (
    <>
      <PageHead title="Our story" lede="From the family behind Mountain View Pub." img="barrels" pos="50% 30%" />
      <section className="manifesto defn"><p className="big">snug</p><p className="say">/snʌg/ noun, Irish</p>
        <p>A small, cozy room tucked inside a pub, where the best conversations and the worst-kept secrets have always lived.</p></section>
      <Panel img="exterior" alt="Mountain View Pub in Cave Creek seen from above">
        <h2>A second home in Cave Creek</h2>
        <p>We&apos;ve been pouring pints and plating fish and chips in Cave Creek for years at Mountain View Pub. Shenanigan&apos;s Snug is our second home in town: the same family recipes and the same warm welcome.</p>
        <p>Come for the Guinness-braised Reuben. Stay because somebody started a singalong.</p>
      </Panel>
      <Panel img="pretzel" alt="The big pretzel hanging on its stand" flip>
        <h2>Made in house, poured properly</h2>
        <p>The cod is battered in Guinness. The corned beef is cooked in it. The Bloody Mary mix has thirteen ingredients and we&apos;re not telling you a single one.</p>
        <Btn href="/menu">See the menu</Btn>
      </Panel>
    </>
  );
}
