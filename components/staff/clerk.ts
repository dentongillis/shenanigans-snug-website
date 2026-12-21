import { CLERK_DOMAIN, CLERK_KEY } from '@/lib/clerk-key';

let ready: Promise<any> | null = null;
const add = (src: string, attrs: Record<string, string> = {}) => new Promise<void>((res, rej) => {
  const s = document.createElement('script');
  s.src = src; s.crossOrigin = 'anonymous'; s.async = true;
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  s.onload = () => res(); s.onerror = () => rej(new Error('load')); document.head.appendChild(s);
});

/** Loads Clerk from the pub's own Clerk domain, only on the staff page. */
export function loadClerk(): Promise<any> {
  ready ??= (async () => {
    await add(`https://${CLERK_DOMAIN}/npm/@clerk/ui@1/dist/ui.browser.js`);
    await add(`https://${CLERK_DOMAIN}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, { 'data-clerk-publishable-key': CLERK_KEY });
    const w = window as any;
    await w.Clerk.load({
      ui: { ClerkUI: w.__internal_ClerkUICtor }, afterSignOutUrl: '/staff', signInUrl: '/staff', signUpUrl: '/staff',
      appearance: { variables: { colorPrimary: '#141d17', colorPrimaryForeground: '#f6f0e4', colorBackground: '#ffffff', colorForeground: '#141d17', borderRadius: '4px', fontFamily: 'inherit', fontSize: '16px' } },
    });
    return w.Clerk;
  })();
  ready.catch(() => { ready = null; });
  return ready;
}
