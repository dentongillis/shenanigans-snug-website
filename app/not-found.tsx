import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="lost">
      <img src="/img/badge.webp" alt="Shenanigan's Snug" width={220} height={224} />
      <h1>This page wandered off</h1>
      <p>It may have gone for a pint. Head back to the bar and start again.</p>
      <Link className="btn main" href="/">Go to the home page</Link>
    </main>
  );
}
