"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ParagraphWithLinks from "@/components/ParagraphWithLinks";
import { photos, about } from "@/data/about";
import { labIntro, labProjects, shots } from "@/data/lab";
import { projectContents } from "@/data/projects";
import { intro, links, work } from "@/data/work";
import FadeImage from "@/components/site/FadeImage";
import { StarMark, TruckHem } from "@/components/site/Ornament";
import type { Beat } from "@/lib/beats";
import { preview } from "@/lib/placeholders";
import s from "./room.module.css";

/**
 * Three ways to open a case study, all from the same copy:
 *   Read   the whole thing on a sheet beside the object
 *   Pages  a comic you turn, one moment to a page
 *   Walk   a hall you walk down, with the captions in a card
 */
export const WAYS = ["read", "pages", "walk"] as const;
export type Way = (typeof WAYS)[number];
const WAY_LABEL: Record<Way, string> = { read: "Read", pages: "Pages", walk: "Walk" };

type Go = (path: string) => void;
type BarProps = { way?: Way; setWay?: (w: Way) => void; close: () => void };

function Bar({ way, setWay, close }: BarProps) {
  return (
    <div className={s.bar}>
      {way && setWay && (
        <div className={s.ways} role="group" aria-label="How to go through this case study">
          {WAYS.map((w) => (
            <button key={w} type="button" aria-pressed={w === way} onClick={() => setWay(w)}>
              {WAY_LABEL[w]}
            </button>
          ))}
        </div>
      )}
      <button type="button" className={s.close} onClick={close}>
        Back to the room
      </button>
    </div>
  );
}

const Words = ({ items, tone }: { items: string[]; tone: string }) => (
  <>
    {items.map((t, i) => (
      <p key={i}>
        <ParagraphWithLinks text={t} tone={tone} />
      </p>
    ))}
  </>
);

function Pictures({ images, label, onLook, sizes = "(max-width: 860px) 92vw, 620px" }: { images: string[]; label: string; onLook: (src: string) => void; sizes?: string }) {
  if (!images.length) return null;
  return (
    <div className={s.pictures} data-grid={images.length % 2 === 0 || undefined}>
      {images.map((src, i) => (
        <button key={src} type="button" onClick={() => onLook(src)} aria-label={`Enlarge ${label}, image ${i + 1}`}>
          <FadeImage src={src} alt="" width={1600} height={900} sizes={sizes} preview={preview(src)} />
        </button>
      ))}
    </div>
  );
}

/** The paper sheet everything is read on. */
function Sheet({ title, colour, children, frame, ...bar }: BarProps & { title: string; colour: string; children: React.ReactNode; frame?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div ref={ref} className={s.sheet} data-frame={frame || undefined} role="dialog" aria-label={title} tabIndex={-1} style={{ "--c": colour } as React.CSSProperties}>
      <Bar {...bar} />
      {frame ? (
        children
      ) : (
        <div className={s.scroll}>
          <header className={s.title}>
            <h1>{title}</h1>
          </header>
          <TruckHem />
          <div className={s.body}>{children}</div>
        </div>
      )}
    </div>
  );
}

export function Read({ slug, colour, from, onLook, ...bar }: BarProps & { slug: string; colour: string; from?: string; onLook: (src: string) => void }) {
  const p = projectContents[slug];
  const meta = work.find((w) => w.slug === slug);
  const body = useRef<HTMLDivElement>(null);
  // Swapping over from another way: carry on from the same place.
  useEffect(() => {
    if (from && from !== "preface") body.current?.querySelector(`[data-id="${from}"]`)?.scrollIntoView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Sheet title={p.title} colour={colour} {...bar}>
      <div ref={body}>
        <dl className={s.facts}>
          {[
            ["Role", meta?.role ?? "Designer"],
            ["Timeline", p.dateRange.replace(" - ", " – ")],
            ["Length", meta ? `${meta.months} months` : "—"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <Words items={p.preface} tone={colour} />
        {p.sections
          .filter((x) => x.content.length || x.images?.length || x.subsections?.length)
          .map((x) => (
            <section key={x.id} data-id={x.id}>
              <h2>
                {x.level === 1 && <StarMark colour={colour} size={16} />}
                {x.title}
              </h2>
              <Words items={x.content} tone={colour} />
              <Pictures images={x.images ?? []} label={x.title} onLook={onLook} />
              {x.subsections?.map((y) => (
                <section key={y.id} data-id={y.id}>
                  <h3>{y.title}</h3>
                  <Words items={y.content} tone={colour} />
                  <Pictures images={y.images ?? []} label={y.title} onLook={onLook} />
                </section>
              ))}
            </section>
          ))}
        {p.conclusion && (
          <section data-id="conclusion">
            <h2>
              <StarMark colour={colour} size={16} />
              Conclusion
            </h2>
            <Words items={p.conclusion} tone={colour} />
          </section>
        )}
      </div>
    </Sheet>
  );
}

function Turn({ at, of, go }: { at: number; of: number; go: (i: number) => void }) {
  return (
    <div className={s.turn}>
      <button type="button" onClick={() => go(at - 1)} disabled={at === 0}>
        Previous
      </button>
      <span aria-live="polite">
        {at + 1} of {of}
      </span>
      <button type="button" onClick={() => go(at + 1)} disabled={at === of - 1}>
        Next
      </button>
    </div>
  );
}

export function Pages({ beats, at, setAt, colour, onLook, held, ...bar }: BarProps & { beats: Beat[]; at: number; setAt: (i: number) => void; colour: string; onLook: (src: string) => void; held: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [way, setDir] = useState(1);
  const go = useCallback(
    (i: number) => {
      if (i < 0 || i >= beats.length || i === at) return;
      setDir(i > at ? 1 : -1);
      setAt(i);
    },
    [at, beats.length, setAt],
  );
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (held) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(at + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, go, held]);
  const swipe = useRef<[number, number] | null>(null);
  const b = beats[at];
  return (
    <div
      ref={ref}
      className={s.comic}
      role="dialog"
      aria-label={`${beats[0].title}, page ${at + 1}`}
      tabIndex={-1}
      style={{ "--c": colour } as React.CSSProperties}
      onTouchStart={(e) => (swipe.current = [e.touches[0].clientX, e.touches[0].clientY])}
      onTouchEnd={(e) => {
        const a = swipe.current;
        swipe.current = null;
        if (!a) return;
        const dx = e.changedTouches[0].clientX - a[0];
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - a[1]) * 1.6) go(at + (dx < 0 ? 1 : -1));
      }}
    >
      <Bar {...bar} />
      <article key={b.id} className={s.leaf} data-way={way} data-plain={!b.images.length || undefined}>
        {b.images.length > 0 && (
          <div className={s.panels} data-n={Math.min(b.images.length, 5)}>
            {b.images.map((src, i) => (
              <button key={src} type="button" onClick={() => onLook(src)} aria-label={`Enlarge ${b.title}, image ${i + 1}`}>
                <FadeImage src={src} alt="" fill sizes={b.images.length > 1 ? "(max-width: 860px) 46vw, 400px" : "(max-width: 860px) 92vw, 760px"} preview={preview(src)} />
              </button>
            ))}
          </div>
        )}
        <div className={s.caption}>
          <header>
            {b.chapter && <p>{b.chapter}</p>}
            <h1>{b.title}</h1>
          </header>
          <Words items={b.content} tone={colour} />
        </div>
      </article>
      <Turn at={at} of={beats.length} go={go} />
    </div>
  );
}

export function WalkCard({ beats, at, go, colour, ...bar }: BarProps & { beats: Beat[]; at: number; go: (i: number) => void; colour: string }) {
  const b = beats[at];
  return (
    <section className={s.card} aria-label="Caption" style={{ "--c": colour } as React.CSSProperties}>
      <Bar {...bar} />
      <div key={b.id} className={s.caption} aria-live="polite">
        <header>
          {b.chapter && <p>{b.chapter}</p>}
          <h1>{b.title}</h1>
        </header>
        <Words items={b.content} tone={colour} />
      </div>
      <Turn at={at} of={beats.length} go={go} />
    </section>
  );
}

export function LabSheet({ go, onLook, colour, ...bar }: BarProps & { go: Go; onLook: (src: string) => void; colour: string }) {
  return (
    <Sheet title="Lab" colour={colour} {...bar}>
      <p>{labIntro}</p>
      <section>
        <h2>
          <StarMark colour={colour} size={16} />
          Projects
        </h2>
        {labProjects.map((p) => (
          <a
            key={p.slug}
            className={s.project}
            href={p.href}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              go(p.href);
            }}
          >
            <FadeImage src={p.image} alt="" width={1200} height={630} sizes="(max-width: 860px) 92vw, 620px" preview={preview(p.image)} />
            <strong>{p.title}</strong>
            <span>{p.description}</span>
          </a>
        ))}
      </section>
      <section>
        <h2>
          <StarMark colour={colour} size={16} />
          Snippets
        </h2>
        <Pictures images={shots.map((x) => x.src)} label="Past work" onLook={onLook} sizes="(max-width: 860px) 46vw, 310px" />
      </section>
    </Sheet>
  );
}

const TILTS = [-2.4, 1.6, -1.1, 2.2];

export function AboutSheet({ go, colour, ...bar }: BarProps & { go: Go; colour: string }) {
  const open = (path: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    go(path);
  };
  return (
    <Sheet title="About" colour={colour} {...bar}>
      {about.map((parts, i) => (
        <p key={i}>{parts.map((x) => (typeof x === "string" ? x : x.label)).join("")}</p>
      ))}
      <div className={s.polaroids}>
        {photos.map((ph, i) => (
          <figure key={ph.id} style={{ rotate: `${TILTS[i % 4]}deg` }}>
            <span>
              <FadeImage src={ph.src} alt={ph.alt} fill sizes="(max-width: 860px) 44vw, 280px" preview={preview(ph.src)} />
            </span>
            <figcaption>{ph.caption}</figcaption>
          </figure>
        ))}
      </div>
      <section>
        <h2>
          <StarMark colour={colour} size={16} />
          Work
        </h2>
        <p>
          {intro.map((x, i) =>
            typeof x === "string" ? (
              x
            ) : work.some((w) => w.slug === x.company) ? (
              <a key={i} className={s.link} href={`/projects/${x.company}`} onClick={open(`/projects/${x.company}`)}>
                {x.label}
              </a>
            ) : (
              x.label
            ),
          )}
        </p>
        <ul className={s.links}>
          {links.map((l) => (
            <li key={l.label}>
              <a className={s.link} href={l.href} {...(/^http|\.pdf$/.test(l.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Sheet>
  );
}

/** Folio's write-up has its own page with things to play with, so it's shown as itself. */
export function FramedSheet({ path, title, colour, ...bar }: BarProps & { path: string; title: string; colour: string }) {
  return (
    <Sheet title={title} colour={colour} frame {...bar}>
      <iframe src={`${path}?embed=1`} title={title} />
    </Sheet>
  );
}

export function Closer({ src, close }: { src: string; close: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const had = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => had?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div className={s.closer} role="dialog" aria-modal="true" aria-label="Picture, enlarged" onClick={close}>
      <FadeImage src={src} alt="" width={1920} height={1080} sizes="96vw" preview={preview(src)} />
      <button ref={ref} type="button" className={s.close} onClick={close}>
        Close
      </button>
    </div>
  );
}
