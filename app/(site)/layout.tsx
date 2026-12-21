import Link from 'next/link';
import { Header } from '@/components/chrome';
import { getSettings } from '@/lib/content';
import { hoursTable } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const ld = {
    '@context': 'https://schema.org', '@type': 'Restaurant', name: "Shenanigan's Snug Irish Pub & Grill", url: 'https://www.shenaniganssnug.com',
    image: 'https://www.shenaniganssnug.com/img/spread.jpg', servesCuisine: ['Irish', 'American'], menu: 'https://www.shenaniganssnug.com/menu', acceptsReservations: true,
    address: { '@type': 'PostalAddress', ...(s.address && { streetAddress: s.address }), addressLocality: 'Cave Creek', addressRegion: 'AZ', addressCountry: 'US' },
    ...(s.phone && { telephone: s.phone }), ...(s.email && { email: s.email }),
    openingHoursSpecification: s.hours.flatMap((h, i) => h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], opens: h.open, closes: h.close }] : []),
  };
  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <Header announcement={s.announcement} />
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="foot-in">
          <div className="foot-brand">
            <img src="/img/logo.png" alt="Shenanigan's Snug" width={220} height={86} loading="lazy" />
            <p>From the family behind Mountain View Pub.</p>
          </div>
          <div><h2>Hours</h2>{hoursTable(s.hours).map(r => <p key={r.days}>{r.days}<br />{r.text}</p>)}</div>
          <div><h2>Find us</h2><p>{s.address || 'Street address coming soon'}<br />Cave Creek, Arizona</p>
            {s.phone ? <p><a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a></p> : null}
            {s.email ? <p><a href={`mailto:${s.email}`}>{s.email}</a></p> : null}</div>
          <nav aria-label="Footer"><h2>Come in</h2>
            <Link href="/reservations">Reserve a table</Link><Link href="/order">Order online</Link><Link href="/private-parties">Plan a party</Link><Link href="/gallery">Gallery</Link><Link href="/visit#message">Send a message</Link></nav>
        </div>
        <div className="foot-end"><span>Shenanigan&apos;s Snug Irish Pub &amp; Grill</span><Link href="/staff" prefetch={false}>Staff sign-in</Link></div>
      </footer>
      <div className="thumb"><Link className="btn line" href="/order">Order online</Link><Link className="btn brass" href="/reservations">Reserve a table</Link></div>
    </div>
  );
}
