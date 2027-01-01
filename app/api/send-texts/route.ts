import { handleSchedule } from '@vercel/schedules';
import { flush } from '@/lib/texts';

/** Every hour from 8 AM to 8 PM (see vercel.json): booking reminders, and what came in overnight. Only Vercel's scheduler can call it.
 *  Not more often, because every run wakes the database. In between, visits and the kitchen iPad do this job. */
export const POST = handleSchedule(async () => { await flush(); });
