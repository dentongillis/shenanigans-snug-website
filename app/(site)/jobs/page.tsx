import type { Metadata } from 'next';
import { PageHead } from '@/components/bits';
import { JobsForm } from '@/components/forms';
import { getSettings } from '@/lib/content';

export const metadata: Metadata = { title: 'Jobs', description: "Work at Shenanigan's Snug, an Irish pub and grill in Cave Creek, Arizona. Kitchen, bar, floor and live music." };
export default async function Jobs() {
  const s = await getSettings();
  return (
    <>
      <PageHead title={<>Work at<br />the Snug</>} lede={s.openingSoon ? "We're putting our crew together before the doors open. Kitchen, bar or floor, tell us what you do best and when you can work."
        : "We're always glad to hear from good people. Kitchen, bar or floor, tell us what you do best and when you can work."} />
      <section className="dark booking"><div className="narrow" id="apply"><JobsForm /></div></section>
    </>
  );
}
