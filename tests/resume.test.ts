import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeKind, resumeName } from '../lib/resume.ts';

const b = (s: string) => new Uint8Array(Buffer.from(s, 'latin1'));
test('resumes are judged by what is inside', () => {
  assert.equal(resumeKind(b('%PDF-1.7 x'))?.ext, 'pdf'); assert.equal(resumeKind(b('PK\x03\x04 [Content_Types].xml word/document.xml'))?.ext, 'docx');
  assert.equal(resumeKind(b('PK\x03\x04 some.exe')), null); assert.equal(resumeKind(b('MZ virus')), null); assert.equal(resumeKind(b('<html><script>')), null); assert.equal(resumeKind(b('')), null);
});
test('file names are cleaned and get the right ending', () => {
  assert.equal(resumeName('C:\\x\\Mary "O\'Neil" <b>.exe', 'pdf'), 'Mary ONeil b.pdf'); assert.equal(resumeName('../../résumé final.docx', 'docx'), 'résumé final.docx'); assert.equal(resumeName('...', 'jpg'), 'resume.jpg');
});
