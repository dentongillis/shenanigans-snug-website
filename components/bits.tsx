import Link from 'next/link';

export function PageHead({ title, lede, img, pos, children }: { title: string; lede: string; img: string; pos?: string; children?: React.ReactNode }) {
  return (
    <section className="phead">
      <div className="phead-copy"><h1>{title}</h1><p>{lede}</p>{children && <div className="cta">{children}</div>}</div>
      <img src={`/img/${img}.jpg`} alt="" style={pos ? { objectPosition: pos } : undefined} fetchPriority="high" />
    </section>
  );
}
export function Panel({ img, alt, pos, flip, light, children }: { img: string; alt: string; pos?: string; flip?: boolean; light?: boolean; children: React.ReactNode }) {
  return (
    <section className={`panel${flip ? ' flip' : ''}${light ? ' light' : ''}`}>
      <img src={`/img/${img}.jpg`} alt={alt} loading="lazy" style={pos ? { objectPosition: pos } : undefined} />
      <div className="panel-copy">{children}</div>
    </section>
  );
}
export const Btn = ({ href, kind = 'line', children }: { href: string; kind?: string; children: React.ReactNode }) => <Link className={`btn ${kind}`} href={href}>{children}</Link>;
