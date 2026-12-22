import type { Metadata } from 'next';
import { Btn, PageHead } from '@/components/bits';
import { OrderView } from '@/components/order-view';
import { canOrder, getMenu, getSettings } from '@/lib/content';
import { azNow, pickupSlots } from '@/lib/time';

export const metadata: Metadata = { title: 'Order online', description: "Order from Shenanigan's Snug for pickup in Cave Creek, Arizona." };
export default async function OrderPage() {
  const [s, menu] = await Promise.all([getSettings(), getMenu()]);
  if (!canOrder(s)) return <PageHead title={s.openingSoon ? <>Online ordering<br />is coming soon</> : <>Online ordering<br />is paused</>} lede={s.openingSoon ? "We'll switch it on once the kitchen is up and running. Until then, have a look at what's on the menu." : "The kitchen has its hands full. Come in and we'll look after you at the bar."}><Btn href="/menu">See the menu</Btn><Btn href="/booking" kind="line">Make a booking</Btn></PageHead>;
  return (
    <>
      <PageHead title="Order for pickup" lede="Pick your plates, choose a time, and we'll have it ready at the bar. You pay when you pick up." />
      {s.openingSoon && <p className="trial"><strong>Trial run.</strong> This preview takes practice orders only. On the live site, ordering starts when staff switch off &ldquo;Opening soon&rdquo;.</p>}
      <OrderView menu={menu.filter(i => i.online)} slots={pickupSlots(s.hours, s.prepMinutes, azNow())} />
    </>
  );
}
