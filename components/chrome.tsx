'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const LEFT = [['/menu', 'Menu'], ['/events', 'Live music'], ['/private-parties', 'Private parties']];
const RIGHT = [['/our-story', 'Our story'], ['/visit', 'Visit']];
const ALL = [...LEFT, ['/reservations', 'Reservations'], ['/our-story', 'Our story'], ['/gallery', 'Gallery'], ['/visit', 'Visit']];

export function Header({ announcement }: { announcement: string }) {
  const path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc);
    return () => { document.body.style.overflow = ''; removeEventListener('keydown', esc); };
  }, [open]);
  const link = ([href, label]: string[]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>;
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      {announcement && <p className="announce">{announcement}</p>}
      <header className="top">
        <button className="burger" type="button" aria-expanded={open} aria-controls="drawer" onClick={() => setOpen(!open)}>
          <span aria-hidden="true" /><span className="sr">{open ? 'Close menu' : 'Open menu'}</span>
        </button>
        <nav aria-label="Main">{LEFT.map(link)}</nav>
        <Link className="logo" href="/"><img src="/img/logo.png" alt="Shenanigan's Snug Irish Pub and Grill, home" width={190} height={74} /></Link>
        <nav aria-label="More">{RIGHT.map(link)}<Link className="btn line sm" href="/order">Order online</Link></nav>
        <Link className="btn brass sm reserve" href="/reservations">Reserve</Link>
      </header>
      <div id="drawer" className="drawer" hidden={!open}>
        <nav aria-label="Mobile">{ALL.map(link)}</nav>
        <Link className="btn brass" href="/order">Order online</Link>
      </div>
    </>
  );
}

/** The first version of the site used addresses like /#menu. Old links and bookmarks still land in the right place. */
export function OldLinks() {
  const router = useRouter();
  useEffect(() => {
    const to: Record<string, string> = { menu: '/menu', order: '/order', events: '/events', reservations: '/reservations', parties: '/private-parties', about: '/our-story', gallery: '/gallery', contact: '/visit', staff: '/staff' };
    const go = to[location.hash.slice(1)];
    if (go) router.replace(go);
  }, [router]);
  return null;
}
