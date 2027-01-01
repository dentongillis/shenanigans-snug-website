import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/bits';
import { getSettings } from '@/lib/content';

export const metadata: Metadata = { title: 'Privacy Policy', description: "What Shenanigan's Snug collects through this website, why, and how to have it removed." };
export default async function Privacy() {
  const s = await getSettings();
  return (
    <>
      <PageHead title="Privacy policy" lede="What we collect on this website, why, and how to have it removed." />
      <section className="dark legal"><div>
        <p>In effect from December 30, 2026. &ldquo;We&rdquo; and &ldquo;the Snug&rdquo; mean Shenanigan&apos;s Snug Irish Pub &amp; Grill, {s.street}, Cave Creek, AZ {s.zip}.</p>
        <h2>What you give us</h2>
        <ul>
          <li><strong>Table bookings and private events:</strong> your name, phone number, email for private events, party size, date and any note.</li>
          <li><strong>Pickup orders:</strong> your name, phone number, what you ordered and any note. You pay at the pub, so we never ask for card details here.</li>
          <li><strong>Messages and the newsletter:</strong> your name, your email and what you write.</li>
          <li><strong>Job applications:</strong> your name, phone number, email, what you tell us and your resume, if you add one.</li>
        </ul>
        <h2>What we use it for</h2>
        <p>To hold your table, make your order, answer you, consider your application and send the newsletter if you signed up for it. We don&apos;t sell personal information, and we don&apos;t run ads or ad tracking on this site.</p>
        <h2>Text messages</h2>
        <p>If you book a table and tick the box for texts, we text you about that booking: a confirmation, a reminder and any changes. It&apos;s optional, and we don&apos;t use your number for marketing texts. Our own staff can also sign up for alerts about new bookings, messages, applications and orders. If you book without ticking the box, someone from the Snug may still call or text you personally about your table.</p>
        <p><strong>We do not share, sell or rent mobile numbers, text messaging sign-ups or consent to third parties or affiliates for their own use, including marketing.</strong> Anyone can stop our texts at any time by replying STOP.</p>
        <h2>Companies that run the site for us</h2>
        <p>Like most websites, ours runs on services from other companies. They store the site and its database, keep our internal records, handle staff sign-in, show the map on our contact page and deliver our texts. They handle information only to provide those services to us. This never includes passing on text messaging sign-ups or consent.</p>
        <h2>On your device</h2>
        <p>Your browser remembers what&apos;s in your order and whether you closed our welcome message. Staff sign-in uses cookies. The map comes from Google, which may set its own, and some photos load from Unsplash, a photo library.</p>
        <h2>How long we keep it, and your choices</h2>
        <p>We keep bookings, orders, messages and applications for as long as we need them to run the pub. You can ask to see, correct or delete what we have about you, or to come off the newsletter. <Link href="/contact#message">Send us a note</Link>{s.email && <> or email <a href={`mailto:${s.email}`}>{s.email}</a></>}.</p>
        <h2>Children</h2>
        <p>This site isn&apos;t meant for children under 13, and we don&apos;t knowingly collect their information.</p>
        <h2>Changes</h2>
        <p>If this policy changes, we&apos;ll post the new one here with a new date. See also our <Link href="/terms">Terms</Link>.</p>
      </div></section>
    </>
  );
}
