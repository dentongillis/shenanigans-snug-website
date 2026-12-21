import { HttpError, json, route } from '@/lib/http';
import { track } from '@/lib/track';

export const GET = route(async (_req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const t = await track((await params).token);
  if (!t) throw new HttpError(404, "We couldn't find that request.");
  return json(t);
});
