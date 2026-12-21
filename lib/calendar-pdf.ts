import { DAYS, MONTHS, fmtTime } from './time';
import type { EventType, PubEvent } from './types';

export function loadScript(src: string) {
  return new Promise<void>((res, rej) => {
    if (document.querySelector(`script[src="${src}"][data-ok]`)) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = () => { s.dataset.ok = '1'; res(); }; s.onerror = () => rej(new Error('load'));
    document.head.appendChild(s);
  });
}
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const ink = (hex: string): [number, number, number] => { const [r, g, b] = rgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? [18, 36, 26] : [255, 255, 255]; };

/** One landscape letter page: logo, month grid, events with details, and a color key. */
export async function downloadCalendar({ y, m }: { y: number; m: number }, events: PubEvent[], types: EventType[]) {
  await loadScript('/vendor/jspdf.umd.min.js');
  const doc = new (window as any).jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });
  const W = 792, H = 612, M = 36, INK = [22, 38, 28];
  const logo = new Image(); logo.src = '/img/logo.png'; await logo.decode();
  doc.addImage(logo, 'PNG', M, M - 8, (66 * logo.naturalWidth) / logo.naturalHeight, 66);
  doc.setFont('times', 'bold'); doc.setFontSize(32); doc.setTextColor(...INK); doc.text(`${MONTHS[m]} ${y}`, W - M, M + 24, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(76, 91, 80); doc.text('Events calendar', W - M, M + 42, { align: 'right' });
  const top = M + 72, cw = (W - 2 * M) / 7, hh = 18;
  doc.setDrawColor(35, 160, 90); doc.setLineWidth(2); doc.line(M, top - 8, W - M, top - 8);
  doc.setFillColor(15, 51, 35); doc.rect(M, top, W - 2 * M, hh, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
  DAYS.forEach((d, i) => doc.text(d, M + i * cw + cw / 2, top + 12.5, { align: 'center' }));
  const first = new Date(Date.UTC(y, m, 1)).getUTCDay(), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), weeks = Math.ceil((first + days) / 7);
  const gy = top + hh, footY = H - M, ch = (footY - 24 - gy) / weeks;
  doc.setLineWidth(0.6); doc.setDrawColor(190, 190, 180);
  for (let i = 0; i < weeks * 7; i++) {
    const x = M + (i % 7) * cw, y0 = gy + Math.floor(i / 7) * ch, d = i - first + 1, inMonth = d >= 1 && d <= days;
    doc.setFillColor(...(inMonth ? [255, 255, 255] : [244, 240, 230])); doc.rect(x, y0, cw, ch, 'FD');
    if (!inMonth) continue;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(String(d), x + 5, y0 + 12);
    let yy = y0 + 17;
    const TW = cw - 14, room = y0 + ch - 2 - yy;
    const blocks = events.filter(e => +e.date.slice(8) === d).map(e => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); const tl: string[] = doc.splitTextToSize(`${fmtTime(e.time)}  ${e.title}`, TW);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); const nl: string[] = e.note ? doc.splitTextToSize(e.note, TW) : [];
      return { c: types.find(t => t.id === e.kind)?.color ?? '#cfd6cf', tl, nl };
    });
    const height = (b: (typeof blocks)[0], notes: boolean) => b.tl.length * 8.6 + 4.5 + (notes && b.nl.length ? b.nl.length * 7.4 + 1 : 0);
    const notes = blocks.reduce((s, b) => s + height(b, true) + 2.5, 0) <= room;
    for (let k = 0; k < blocks.length; k++) {
      const b = blocks[k], h = height(b, notes);
      if (yy + h > y0 + ch - (k < blocks.length - 1 ? 11 : 2)) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(76, 91, 80); doc.text(`+${blocks.length - k} more`, x + 5, yy + 7); break; }
      doc.setFillColor(...rgb(b.c)); doc.roundedRect(x + 3, yy, cw - 6, h, 2.5, 2.5, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...ink(b.c)); doc.text(b.tl, x + 7, yy + 8.6);
      if (notes && b.nl.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.text(b.nl, x + 7, yy + b.tl.length * 8.6 + 7.6); }
      yy += h + 2.5;
    }
  }
  let lx = M; doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  for (const t of types) { if (lx > W - M - 330) break; doc.setFillColor(...rgb(t.color)); doc.roundedRect(lx, footY - 9, 9, 9, 2, 2, 'F'); doc.setTextColor(76, 91, 80); doc.text(t.name, lx + 13, footY - 1.5); lx += 29 + doc.getTextWidth(t.name); }
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.text("Shenanigan's Snug Irish Pub & Grill, Cave Creek, Arizona", W - M, footY - 1.5, { align: 'right' });
  doc.save(`Shenanigans-Snug-Events-${MONTHS[m]}-${y}.pdf`);
}
