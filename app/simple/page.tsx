import Link from "next/link";
import { Cards, folioCards, Head, workCards } from "@/components/simple/parts";
import s from "@/components/simple/simple.module.css";
import { intro, links, visibleWork } from "@/data/work";

export default function Page() {
  return (
    <>
      <Head title="Yousuf Zia">
        <p>
          {intro.map((part, i) =>
            typeof part === "string" ? (
              part
            ) : visibleWork.some((w) => w.slug === part.company) ? (
              <Link key={i} href={`/projects/${part.company}`} className={s.text}>
                {part.label}
              </Link>
            ) : (
              part.label
            ),
          )}
        </p>
        <ul className={s.links}>
          {links.map((l) => (
            <li key={l.label}>
              <a href={l.href} {...(/^http|\.pdf$/.test(l.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </Head>
      <section aria-label="Selected work">
        <Cards items={[...workCards, ...folioCards]} />
      </section>
    </>
  );
}
