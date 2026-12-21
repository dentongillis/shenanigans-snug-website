import type { Metadata } from 'next';
import { Btn, PageHead } from '@/components/bits';
import { OrderView } from '@/components/order-view';
import { getMenu, getSettings } from '@/lib/content';
import { azNow, pickupSlots } from '@/lib/time';

export const metadata: Metadata = { title: 'Order online', description: "Order from Shenanigan's Snug for pickup in Cave Creek, Arizona." };
export default async function OrderPage() {
  const [s, menu] = await Promise.all([getSettings(), getMenu()]);
  if (!s.ordering) return <PageHead title="Online ordering is paused" lede="The kitchen has its hands full. Come in and we'll look after you at the bar." img="club"><Btn href="/menu" kind="brass">See the menu</Btn><Btn href="/reservations">Reserve a table</Btn></PageHead>;
  return (
    <>
      <PageHead title="Order for pickup" lede="Pick your plates, choose a time, and we'll have it ready at the bar." img="club" />
      <OrderView menu={menu.filter(i => i.online)} slots={pickupSlots(s.hours, s.prepMinutes, azNow())} />
    </>
  );
}
