import Link from "next/link";
import FadeImage from "@/components/site/FadeImage";
import { labProjects } from "@/data/lab";
import { visibleWork } from "@/data/work";
import { preview } from "@/lib/placeholders";
import Nav from "./Nav";
import s from "./simple.module.css";

/** The opening of every page: nav, one very large word, then whatever introduces it. */
export function Head({ title, children, single }: { title: string; children: React.ReactNode; single?: boolean }) {
  return (
    <header id="top" className={s.head}>
      <Nav />
      <h1>{title}</h1>
      <div className={s.intro} data-single={single || undefined}>
        {children}
      </div>
    </header>
  );
}

export function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className={s.facts}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

type Card = { href: string; title: string; role: string; dates: string; image: string };

export const folioCards: Card[] = labProjects.map((p) => ({ href: p.href, title: p.title, role: p.role, dates: p.dateRange, image: p.image }));
export const workCards: Card[] = visibleWork.map((w) => ({ href: `/projects/${w.slug}`, title: w.title, role: w.role, dates: w.dateRange, image: `/${w.slug}-hero.png` }));

export function Cards({ items }: { items: Card[] }) {
  const single = items.length === 1;
  return (
    <ul className={`${s.work} ${s.wide}`} data-single={single || undefined}>
      {items.map((c, i) => (
        <li key={c.href}>
          <Link href={c.href}>
            <span className={s.shot}>
              <FadeImage src={c.image} alt="" fill priority={i < 2} sizes={single ? "(max-width: 1240px) 92vw, 1180px" : "(max-width: 760px) 92vw, 570px"} preview={preview(c.image)} />
            </span>
            <span className={s.name}>
              <strong>{c.title}</strong>
              <span>{c.dates}</span>
            </span>
            <span className={s.role}>{c.role}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
