import type { Metadata } from 'next';
import { PageHead } from '@/components/bits';

export const metadata: Metadata = { title: 'Gallery' };
const GAL = [['spread', 'A table of favorites on the patio'], ['pretzel', "Pub's Big Pretzel"], ['nachos', 'Irish Pub Nachos'], ['bucket', 'Shrimp bucket'], ['salad', 'Strawberry chicken salad and a Guinness'], ['club', 'Irish Club'], ['mussels2', 'Steamed mussels'], ['skewers', 'Grilled skewers'], ['drunken', 'Dubliner Drunken Shrimp'], ['burger', 'Pub burger'], ['marg', 'Frozen margarita'], ['pizza', 'Pizza and wine'], ['shrimp', 'Peel and eat shrimp'], ['beer', 'Cold ones on ice'], ['bar', 'Behind the bar at Mountain View Pub'], ['barrels', 'Barrels and neon at Mountain View Pub']];
export default function Gallery() {
  return (
    <>
      <PageHead title="Gallery" lede="A taste of what's coming out of the kitchen." img="skewers" />
      <section className="gal">{GAL.map(([f, c]) => <figure key={f}><img src={`/img/${f}.jpg`} alt={c} loading="lazy" /><figcaption>{c}</figcaption></figure>)}</section>
    </>
  );
}
