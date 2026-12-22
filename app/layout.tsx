import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const display = localFont({ src: './fonts/forum-latin-400-normal.woff2', weight: '400', variable: '--font-display' });
const text = localFont({ src: [
  { path: './fonts/poppins-latin-300-normal.woff2', weight: '300' }, { path: './fonts/poppins-latin-400-normal.woff2', weight: '400' },
  { path: './fonts/poppins-latin-500-normal.woff2', weight: '500' }, { path: './fonts/poppins-latin-600-normal.woff2', weight: '600' },
], variable: '--font-text' });

export const metadata: Metadata = {
  metadataBase: new URL('https://www.shenaniganssnug.com'),
  title: { default: "Shenanigan's Snug | Your neighborhood Irish pub in Cave Creek, Arizona", template: "%s | Shenanigan's Snug" },
  description: "Shenanigan's Snug brings the warmth of a traditional Irish pub to the corner of Tatum & Dynamite. See the menu, the live music calendar and our spaces, and make a booking.",
  icons: '/favicon.png',
  openGraph: { type: 'website', siteName: "Shenanigan's Snug", images: ['/img/og.jpg'] },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#070302' };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${display.variable} ${text.variable}`}><body>{children}</body></html>;
}
