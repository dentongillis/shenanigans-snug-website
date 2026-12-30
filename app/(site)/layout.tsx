import Link from 'next/link';
import { Header, Motion } from '@/components/chrome';
import { NewsletterForm } from '@/components/forms';
import { getSettings } from '@/lib/content';
import { hoursTable } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings(), base = 'https://www.shenaniganssnug.com';
  const ld = {
    '@context': 'https://schema.org', '@type': 'Restaurant', name: "Shenanigan's Snug Irish Pub & Grill", url: base,
    image: `${base}/img/og.jpg`, logo: `${base}/img/badge.webp`, servesCuisine: ['Irish', 'American'], menu: `${base}/menu`, acceptsReservations: true,
    address: { '@type': 'PostalAddress', ...((s.street || s.address) && { streetAddress: s.street || s.address }), addressLocality: 'Cave Creek', addressRegion: 'AZ', ...(s.zip && { postalCode: s.zip }), addressCountry: 'US' },
    ...(s.phone && { telephone: s.phone }), ...(s.email && { email: s.email }),
    ...(!s.openingSoon && { openingHoursSpecification: s.hours.flatMap((h, i) => h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], opens: h.open, closes: h.close }] : []) }),
  };
  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <Header announcement={s.announcement} /><Motion />
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="foot-in">
          <img className="foot-badge" src="/img/badge.webp" alt="Shenanigan's Snug" width={190} height={194} loading="lazy" />
          <nav className="foot-big" aria-label="Footer"><Link href="/booking">Make a booking</Link><Link href="/menu">Menu</Link><Link href="/our-story">Our story</Link><Link href="/order">Order online</Link><Link href="/jobs">Jobs</Link></nav>
          <div><h2>Find us</h2>{s.address && <p>{s.address}<br />Cave Creek, Arizona</p>}{s.street && <p>{s.street}<br />Cave Creek, AZ {s.zip}</p>}
            {s.phone && <p><a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a></p>}{s.email && <p><a href={`mailto:${s.email}`}>{s.email}</a></p>}
            {(s.facebook || s.instagram) && <p className="social">{s.facebook && <a href={s.facebook} target="_blank" rel="noopener">Facebook</a>}{s.instagram && <a href={s.instagram} target="_blank" rel="noopener">Instagram</a>}</p>}</div>
          <div><h2>{s.openingSoon ? 'Opening hours, from day one' : 'Opening hours'}</h2>{hoursTable(s.hours).map(r => <p key={r.days}>{r.days}<br />{r.text}</p>)}</div>
          <div className="foot-news"><h2>News from the Snug</h2><p>Live music, events and what&apos;s new, by email.</p><NewsletterForm source="footer" /></div>
        </div>
        <div className="foot-end"><span>Shenanigan&apos;s Snug Irish Pub &amp; Grill</span><nav aria-label="Policies"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav><Link className="foot-staff" href="/staff" prefetch={false}><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="7" width="11" height="7.5" rx="1.5" /><path d="M5 7V4.8a3 3 0 0 1 6 0V7" /></svg>Staff login</Link></div>
      </footer>
    </div>
  );
}
