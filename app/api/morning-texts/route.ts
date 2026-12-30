import { handleSchedule } from '@vercel/schedules';
import { flush } from '@/lib/texts';

/** Runs at 8 AM (see vercel.json) and sends what came in overnight. Only Vercel's scheduler can call it.
 *  Once a day on purpose: every run wakes the database. The rest of the day, visits and the kitchen iPad do this job. */
export const POST = handleSchedule(async () => { await flush(); });
