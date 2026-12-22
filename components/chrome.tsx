'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from './logo';

const LEFT = [['/our-story', 'Our story'], ['/our-spaces', 'Our spaces'], ['/menu', 'Menu'], ['/events#calendar', 'Live music']];
const RIGHT = [['/events', 'Events'], ['/contact', 'Contact']];

export function Header({ announcement }: { announcement: string }) {
  const path = usePathname(), [open, setOpen] = useState(false), [state, setState] = useState<'top' | 'away' | 'back'>('top');
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    let last = scrollY;
    // Scrolls away with the page, then drops back in as soon as you scroll up.
    const on = () => { const y = scrollY; if (y < 140) setState('top'); else if (y > last + 6) setState('away'); else if (y < last - 6) setState('back'); last = y; };
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc);
    return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', esc); };
  }, [open]);
  const link = ([href, label]: string[]) => <Link key={label} href={href} onClick={() => setOpen(false)} aria-current={path === href ? 'page' : undefined}>{label}</Link>;
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      {announcement && <p className="announce">{announcement}</p>}
      <header className={`top is-${open ? 'top' : state}${open ? ' menu-open' : ''}`}>
        <nav aria-label="Main">{LEFT.map(link)}</nav>
        <Link className="logo" href="/" aria-label="Shenanigan's Snug, home" onClick={() => setOpen(false)}><Logo /></Link>
        <nav aria-label="More">{RIGHT.map(link)}<Link className="pill" href="/booking" aria-current={path === '/booking' ? 'page' : undefined}>Make a booking</Link></nav>
        <button className="burger" type="button" aria-expanded={open} aria-controls="drawer" onClick={() => setOpen(!open)}>
          <span aria-hidden="true" /><span className="sr">{open ? 'Close menu' : 'Open menu'}</span>
        </button>
      </header>
      <div id="drawer" className="drawer" hidden={!open}>
        <nav aria-label="Mobile">{[['/', 'Home'], ...LEFT, ...RIGHT].map(link)}</nav>
        <Link className="btn main" href="/booking" onClick={() => setOpen(false)}>Make a booking</Link>
      </div>
    </>
  );
}

/** Lets sections rise into place as they come into view. Without JavaScript everything is simply there. */
export function Motion() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = [...document.querySelectorAll<HTMLElement>('[data-rise]')].filter(e => e.getBoundingClientRect().top > innerHeight * 0.9);
    els.forEach(e => e.classList.add('wait'));
    const io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.remove('wait'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(e => io.observe(e));
    return () => { io.disconnect(); els.forEach(e => e.classList.remove('wait')); };
  }, [path]);
  return null;
}

/** The bar opens out of a small circle to fill the screen while the logo lights up. Scrolling drives it both ways. */
export function Reveal({ img, small, alt }: { img: string; small: string; alt: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2), clamp = (n: number) => Math.min(1, Math.max(0, n));
    const draw = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), h = innerHeight, w = el.clientWidth;
      if (r.bottom < -h || r.top > h * 1.2) return;
      const come = clamp((h - r.top) / h), pinned = clamp(-r.top / Math.max(1, r.height - h)), grow = ease(clamp(pinned / 0.72));
      const r0 = Math.min(w * 0.4, h * 0.62) * (0.7 + 0.3 * come), r1 = Math.hypot(w / 2, h * 0.62) + 4;
      el.style.setProperty('--r', `${r0 + (r1 - r0) * grow}px`);
      el.style.setProperty('--cy', `${(1 - grow) * 78 + grow * 50}%`);
      el.style.setProperty('--dark', String(0.86 - 0.62 * clamp(pinned / 0.6)));
      el.style.setProperty('--lit', String(clamp(0.25 * come + pinned * 1.8)));
      el.style.setProperty('--zoom', String(1.16 - 0.16 * grow));
    };
    const on = () => { raf ||= requestAnimationFrame(draw); };
    el.classList.add('live'); draw();
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', on); removeEventListener('resize', on); el.classList.remove('live'); };
  }, []);
  return (
    <section className="reveal" ref={ref}>
      <div className="reveal-pin">
        <div className="reveal-img"><img src={img} srcSet={`${small} 900w, ${img} 2000w`} sizes="100vw" alt={alt} loading="lazy" /></div>
        <Logo className="reveal-logo" />
      </div>
    </section>
  );
}

/** A sideways row with arrows. The arrows only show when there is more to see. */
export function Track({ label, className, children }: { label: string; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null), [more, setMore] = useState({ l: false, r: false });
  useEffect(() => {
    const el = ref.current!, on = () => setMore({ l: el.scrollLeft > 8, r: el.scrollLeft < el.scrollWidth - el.clientWidth - 8 });
    on(); el.addEventListener('scroll', on, { passive: true });
    const ro = new ResizeObserver(on); ro.observe(el);
    return () => { el.removeEventListener('scroll', on); ro.disconnect(); };
  }, []);
  const go = (d: number) => { const el = ref.current!, card = el.children[0] as HTMLElement; el.scrollBy({ left: d * (card.offsetWidth + 24), behavior: 'smooth' }); };
  return (
    <div className={`track-row ${className}`}>
      <button type="button" className="arrow prev" aria-label={`Previous ${label}`} disabled={!more.l} onClick={() => go(-1)}>‹</button>
      <ul ref={ref}>{children}</ul>
      <button type="button" className="arrow next" aria-label={`Next ${label}`} disabled={!more.r} onClick={() => go(1)}>›</button>
    </div>
  );
}

/** The first version of the site used addresses like /#menu. Old links and bookmarks still land in the right place. */
export function OldLinks() {
  const router = useRouter();
  useEffect(() => {
    const to: Record<string, string> = { menu: '/menu', order: '/order', events: '/events', reservations: '/booking', parties: '/booking#private', about: '/our-story', gallery: '/our-spaces', contact: '/contact', staff: '/staff' };
    const go = to[location.hash.slice(1)];
    if (go) router.replace(go);
  }, [router]);
  return null;
}
