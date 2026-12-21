import { q } from '@/lib/db';
import { HttpError, route } from '@/lib/http';

export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const [r] = await q('select mime, bytes from images where id = $1', [(await params).id]);
  if (!r) throw new HttpError(404, 'No such image.');
  return new Response(new Uint8Array(r.bytes), { headers: { 'Content-Type': r.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } });
});
