import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/bits';
import { getSettings } from '@/lib/content';
import { CONSENT } from '@/lib/text-format';

export const metadata: Metadata = { title: 'Terms and Conditions', description: "The terms for using the Shenanigan's Snug website: bookings, pickup orders, and text alerts for staff." };
export default async function Terms() {
  const s = await getSettings();
  return (
    <>
      <PageHead title={<>Terms and<br />conditions</>} lede="The plain rules for bookings, orders and texts." />
      <section className="dark legal"><div>
        <p>In effect from December 30, 2026. This website belongs to Shenanigan&apos;s Snug Irish Pub &amp; Grill, {s.street}, Cave Creek, AZ {s.zip}. By using it, you agree to these terms.</p>
        <h2>Table bookings and private events</h2>
        <p>What you send is a request. It&apos;s confirmed when we get back to you. We hold a table for 15 minutes. A seating choice is a preference, and we&apos;ll do our best with it.</p>
        <h2>Pickup orders</h2>
        <p>You pay at the pub when you pick up. Prices on the site don&apos;t include tax, and pickup times are estimates. We may have to change or decline an order, for example if something runs out.</p>
        <h2>Food and alcohol</h2>
        <p>Tell us about allergies before you order. Our kitchen handles common allergens, so we can&apos;t promise that any dish is free of them. You must be 21 or over, with valid ID, to be served alcohol.</p>
        <h2 id="texts">Text alerts for our staff</h2>
        <p><strong>Program:</strong> Shenanigan&apos;s Snug Staff Alerts. We text our own staff when a new booking, private event request, message, job application or order comes in from this website. We don&apos;t send automatic texts to guests, and we don&apos;t send marketing texts.</p>
        <p><strong>Signing up:</strong> staff enter their own mobile number in our staff area, tick a box that starts empty, then confirm the number with a code. It&apos;s optional, and nobody has to sign up to work here. The box says:</p>
        <blockquote>{CONSENT}</blockquote>
        <p><strong>How often:</strong> it varies with how busy we are. <strong>Cost:</strong> message and data rates may apply. <strong>To stop:</strong> reply STOP to any text. <strong>For help:</strong> reply HELP, or <Link href="/contact#message">send us a note</Link>. Phone companies aren&apos;t liable for late or undelivered messages.</p>
        <figure><img src="/img/staff-text-alerts-signup.png" alt="The staff sign-up form for text alerts, with a mobile number, a choice of alerts and an empty consent box" width={1722} height={1266} loading="lazy" /><figcaption>The sign-up form our staff see.</figcaption></figure>
        <p>We do not share, sell or rent mobile numbers, text messaging sign-ups or consent to third parties or affiliates for their own use. Our <Link href="/privacy">Privacy Policy</Link> says more.</p>
        <h2>The website</h2>
        <p>We try to keep menus, hours and events right, but they can change without notice. The site is offered as it is, and we aren&apos;t responsible for losses caused by it being wrong or unavailable, as far as the law allows. Arizona law applies.</p>
        <h2>Questions</h2>
        <p><Link href="/contact#message">Send us a note</Link>{s.email && <> or email <a href={`mailto:${s.email}`}>{s.email}</a></>}. If these terms change, we&apos;ll post the new ones here with a new date.</p>
      </div></section>
    </>
  );
}
