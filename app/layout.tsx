import type { Metadata, Viewport } from 'next';
import { Figtree, Libre_Caslon_Display } from 'next/font/google';
import './globals.css';

const display = Libre_Caslon_Display({ weight: '400', subsets: ['latin'], variable: '--font-display' });
const text = Figtree({ subsets: ['latin'], variable: '--font-text' });

export const metadata: Metadata = {
  metadataBase: new URL('https://www.shenaniganssnug.com'),
  title: { default: "Shenanigan's Snug | Irish pub and grill in Cave Creek, Arizona", template: "%s | Shenanigan's Snug" },
  description: "Shenanigan's Snug is an Irish pub and grill in Cave Creek, Arizona. See the menu, order for pickup, reserve a table and check the live music calendar.",
  icons: '/favicon.png',
  openGraph: { type: 'website', siteName: "Shenanigan's Snug", images: ['/img/spread.jpg'] },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#0a120d' };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${display.variable} ${text.variable}`}><body>{children}</body></html>;
}
