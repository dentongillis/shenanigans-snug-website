import Link from 'next/link';
import { Leaf } from './logo';

export const Btn = ({ href, kind = 'main', children }: { href: string; kind?: string; children: React.ReactNode }) =>
  /^https?:/.test(href) ? <a className={`btn ${kind}`} href={href} target="_blank" rel="noopener">{children}</a> : <Link className={`btn ${kind}`} href={href}>{children}</Link>;

/** The thin line with dots that threads the pages together. */
export const Node = ({ flip }: { flip?: boolean }) => <span className={`node${flip ? ' flip' : ''}`} aria-hidden="true"><i /><b /><i className="big" /><i /></span>;
export const Rule = () => <div className="rule" aria-hidden="true" data-rise><i /><b /><i /><i className="big" /><i /><b /><i /></div>;
export const LeafRule = () => <span className="leafrule" aria-hidden="true"><b /><Leaf /><b /></span>;
export const Kicker = ({ children }: { children: React.ReactNode }) => <p className="kicker"><span aria-hidden="true"><b /><i /></span>{children}</p>;

/** "The Paddy Patio" sits on two lines, like the sign over the door. */
export const SpaceName = ({ name }: { name: string }) => (name.startsWith('The ') ? <>The<br />{name.slice(4)}</> : <>{name}</>);

export function PageHead({ title, lede, children }: { title: React.ReactNode; lede?: string; children?: React.ReactNode }) {
  return (
    <section className="phead">
      <Node />
      <h1>{title}</h1>
      {lede && <p className="lede">{lede}</p>}
      {children && <div className="cta">{children}</div>}
      <Node flip />
    </section>
  );
}
