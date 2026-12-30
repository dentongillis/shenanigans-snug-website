/** Resumes: PDF, Word or a photo. Vercel refuses requests over 4.5 MB, so the file stays under 4. */
export const RESUME_MAX = 4_000_000;
export const RESUME_ACCEPT = '.pdf,.doc,.docx,image/*';

const has = (b: Uint8Array, head: number[]) => head.every((x, i) => b[i] === x);
/** Goes by what the file contains, not by its name or what the browser says it is. */
export function resumeKind(b: Uint8Array): { ext: string; mime: string } | null {
  if (has(b, [0x25, 0x50, 0x44, 0x46])) return { ext: 'pdf', mime: 'application/pdf' };
  if (has(b, [0xff, 0xd8, 0xff])) return { ext: 'jpg', mime: 'image/jpeg' };
  if (has(b, [0x89, 0x50, 0x4e, 0x47])) return { ext: 'png', mime: 'image/png' };
  if (has(b, [0xd0, 0xcf, 0x11, 0xe0])) return { ext: 'doc', mime: 'application/msword' };
  if (has(b, [0x50, 0x4b, 0x03, 0x04]) && new TextDecoder('latin1').decode(b).includes('word/document.xml')) return { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  return null;
}
export const resumeName = (name: string, ext: string) => `${name.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} ._()-]+/gu, '').replace(/^[ .]+/, '').trim().slice(0, 80) || 'resume'}.${ext}`;
