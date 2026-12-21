import { loadScript } from '@/lib/calendar-pdf';

/** Turns a photo, or the first page of a PDF, into a JPEG no wider or taller than `max`. */
export async function toJpeg(file: File, max: number): Promise<Blob> {
  let src: CanvasImageSource, w: number, h: number;
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
  if (file.type === 'application/pdf') {
    await loadScript('/vendor/pdf.min.js');
    const lib = (window as any).pdfjsLib; lib.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.js';
    const page = await (await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise).getPage(1), base = page.getViewport({ scale: 1 });
    const view = page.getViewport({ scale: max / Math.max(base.width, base.height) }), c = document.createElement('canvas');
    c.width = view.width; c.height = view.height; await page.render({ canvasContext: c.getContext('2d'), viewport: view }).promise;
    src = c; w = c.width; h = c.height;
  } else {
    const bmp = await createImageBitmap(file).catch(() => { throw new Error('That picture could not be opened. Use a JPG, PNG or PDF.'); });
    src = bmp; w = bmp.width; h = bmp.height;
  }
  const s = Math.min(1, max / Math.max(w, h));
  canvas.width = Math.round(w * s); canvas.height = Math.round(h * s);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('That picture could not be saved.'))), 'image/jpeg', 0.86));
}
