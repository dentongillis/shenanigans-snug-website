import type { Metadata } from 'next';
import { Btn, PageHead } from '@/components/bits';
import { MenuView } from '@/components/menu-view';
import { getMenu } from '@/lib/content';

export const metadata: Metadata = { title: 'Menu', description: 'Guinness-battered fish and chips, shepherd’s pie, signature Reuben, Black Angus burgers, happy hour and morning drinks.' };
export default async function MenuPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <>
      <PageHead title="The menu" lede="Irish favorites and American pub classics, made in house." img="burger"><Btn href="/order" kind="brass">Order online for pickup</Btn></PageHead>
      <MenuView menu={await getMenu()} initial={(await searchParams).tab ?? ''} />
    </>
  );
}
