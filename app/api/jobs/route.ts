import { q } from '@/lib/db';
import { HttpError, email, json, limit, need, notify, phone, route, str } from '@/lib/http';
import { plain } from '@/lib/text-format';
import { RESUME_MAX, resumeKind, resumeName } from '@/lib/resume';

const TOO_BIG = 'That file is too large. Use one under 4 MB.';
/** Job applications. They are inquiries with the topic "Jobs"; the resume sits in its own table and only staff can open it. */
export const POST = route(async req => {
  if (Number(req.headers.get('content-length')) > RESUME_MAX + 50_000) throw new HttpError(413, TOO_BIG);
  await limit(req, 'job', 6);
  const f = await req.formData().catch(() => { throw new HttpError(400, 'That request could not be read.'); });
  if (str(f.get('website'), 100)) return json({ ok: true });
  const name = need(f.get('name'), 80, 'Enter your name.'), mail = email(f.get('email')), tel = phone(f.get('phone'));
  const role = need(f.get('role'), 40, 'Choose where you would fit.'), about = need(f.get('message'), 1800, 'Tell us a little about yourself.');
  const file = f.get('resume');
  let doc: { name: string; mime: string; bytes: Buffer } | null = null;
  if (file instanceof File && file.size) {
    if (file.size > RESUME_MAX) throw new HttpError(413, TOO_BIG);
    const bytes = Buffer.from(await file.arrayBuffer()), kind = resumeKind(bytes);
    if (!kind) throw new HttpError(415, "We can't open that kind of file. Use a PDF, a Word document or a photo of your resume.");
    doc = { name: resumeName(file.name, kind.ext), mime: kind.mime, bytes };
  }
  const cols = 'insert into inquiries (kind, topic, name, email, phone, message, resume) values (\'message\', \'Jobs\', $1, $2, $3, $4, $5) returning id';
  const vals = [name, mail, tel, `Interested in: ${role}\n\n${about}`, doc?.name ?? ''];
  // One statement, so an application is never saved without its resume.
  const [row] = doc ? await q(`with i as (${cols}) insert into resumes (inquiry_id, mime, bytes) select id, $6, $7 from i returning inquiry_id as id`, [...vals, doc.mime, doc.bytes]) : await q(cols, vals);
  await notify('message', row.id, `Job application from ${name}`, `${role}${doc ? ', resume attached' : ''}`,
    'jobs', `New job application. ${plain(name)}, ${plain(role)}${doc ? ', with a resume' : ''}.`);
  return json({ ok: true }, 201);
});
