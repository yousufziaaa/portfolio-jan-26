import Link from "next/link";
import { notFound } from "next/navigation";
import Pile, { type Stop } from "@/components/folio/Pile";
import ParagraphWithLinks from "@/components/ParagraphWithLinks";
import { Facts, Head } from "@/components/simple/parts";
import s from "@/components/simple/simple.module.css";
import FadeImage from "@/components/site/FadeImage";
import { CASE_GROUND, COMPANY, DEFAULT_PLATE, mixHex } from "@/components/site/palette";
import { projectContents, type ProjectSection } from "@/data/projects";
import { visibleWork, work } from "@/data/work";
import { preview } from "@/lib/placeholders";

export function generateStaticParams() {
  return Object.keys(projectContents).map((slug) => ({ slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  return { title: projectContents[params.slug]?.title ?? "Project" };
}

/** Key phrases get a soft pencil-weight underline here, not the company's colour. */
const Words = ({ items }: { items: string[] }) => (
  <>
    {items.map((t, i) => (
      <p key={i}>
        <ParagraphWithLinks text={t} tone="#cfc8b6" />
      </p>
    ))}
  </>
);

function Figures({ images = [], label }: { images?: string[]; label: string }) {
  if (!images.length) return null;
  const grid = images.length % 2 === 0;
  return (
    <div className={s.figure} data-grid={grid || undefined}>
      {images.map((src, i) => (
        <div key={src} className={s.plate}>
          <FadeImage src={src} alt={`${label}, image ${i + 1}`} width={1600} height={900} sizes={grid ? "(max-width: 1100px) 46vw, 480px" : "(max-width: 1100px) 92vw, 980px"} preview={preview(src)} />
        </div>
      ))}
    </div>
  );
}

const hasContent = (x: ProjectSection) => x.content.length > 0 || !!x.images?.length || !!x.subsections?.length;

export default function Page({ params }: { params: { slug: string } }) {
  const project = projectContents[params.slug];
  if (!project) notFound();
  const meta = work.find((w) => w.slug === params.slug);
  const at = visibleWork.findIndex((w) => w.slug === params.slug);
  const next = at >= 0 ? visibleWork[(at + 1) % visibleWork.length] : undefined;

  // Second-level sections sit under the first-level one before them.
  const chapters: { head: ProjectSection; under: ProjectSection[] }[] = [];
  for (const x of project.sections.filter(hasContent)) {
    if (x.level === 1 || !chapters.length) chapters.push({ head: x, under: [] });
    else chapters[chapters.length - 1].under.push(x);
  }

  // The contents, as Folio's pile of books, in shades of the company's colour.
  const a = COMPANY[params.slug] ?? DEFAULT_PLATE;
  const b = CASE_GROUND[params.slug] ?? "#252820";
  const stops: Stop[] = [{ id: "top", label: project.title }, ...chapters.map((c) => ({ id: c.head.id, label: c.head.title }))].map((x, i) => ({
    ...x,
    colour: i % 3 === 1 ? a : i % 3 === 2 ? mixHex(a, "#faf9f6", 0.5) : b,
    length: 44 + ((i * 17) % 21),
  }));

  return (
    <article>
      <Pile stops={stops} />
      <Head title={project.title}>
        <div>
          <p>{meta?.description ?? project.preface[0]}</p>
        </div>
        <Facts
          rows={[
            ["Role", meta?.role ?? "Designer"],
            ["Timeline", project.dateRange.replace(" - ", " – ")],
            ...(meta ? ([["Length", `${meta.months} months`]] as [string, string][]) : []),
          ]}
        />
      </Head>
      <div className={`${s.lead} ${s.wide}`}>
        <span className={s.shot}>
          <FadeImage src={meta ? `/${params.slug.replace("-ai", "")}-hero.png` : "/og.png"} alt="" fill priority sizes="(max-width: 1240px) 92vw, 1180px" />
        </span>
      </div>
      {project.preface.length > 0 && (
        <section className={s.section} aria-label="Summary">
          <Words items={project.preface} />
        </section>
      )}
      {chapters.map(({ head, under }) => (
        <section key={head.id} id={head.id} className={s.section}>
          <h2>{head.title}</h2>
          <Words items={head.content} />
          <Figures images={head.images} label={head.title} />
          {[...(head.subsections ?? []), ...under].map((x) => (
            <div key={x.id} id={x.id}>
              <h3>{x.title}</h3>
              <Words items={x.content} />
              <Figures images={x.images} label={x.title} />
            </div>
          ))}
        </section>
      ))}
      {project.conclusion && (
        <section className={s.section}>
          <h2>Conclusion</h2>
          <Words items={project.conclusion} />
        </section>
      )}
      <footer className={s.foot}>
        <Link href="/" className={s.text}>
          All work
        </Link>
        {next && next.slug !== params.slug && (
          <Link href={`/projects/${next.slug}`} className={s.text}>
            Next: {next.title}
          </Link>
        )}
      </footer>
    </article>
  );
}
