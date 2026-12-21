import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="lost">
      <img src="/img/logo.png" alt="Shenanigan's Snug" width={300} height={117} />
      <h1>This page wandered off</h1>
      <p>It may have gone for a pint. Head back to the bar and start again.</p>
      <Link className="btn brass" href="/">Go to the home page</Link>
    </main>
  );
}
