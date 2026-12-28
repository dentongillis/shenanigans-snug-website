import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Tracker } from '@/components/tracker';
import { getSettings } from '@/lib/content';
import { NoDatabase } from '@/lib/db';
import { track } from '@/lib/track';

export const metadata: Metadata = { title: 'Your confirmation', robots: { index: false }, referrer: 'no-referrer' };
export default async function Confirmation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await track(token).catch(e => { if (e instanceof NoDatabase) return null; throw e; });
  if (!t) notFound();
  const s = await getSettings();
  return <Tracker token={token} start={t} where={s.street || s.address ? `${s.street || s.address}, Cave Creek` : ''} phone={s.phone} />;
}
