import { projectContents } from "@/data/projects";

/**
 * A case study as a run of single moments, for the ways of reading that show
 * one thing at a time (Pages and Walk). Same words and pictures as the page.
 */
export type Beat = {
  id: string;
  /** The first-level section this belongs to, when it isn't one itself. */
  chapter?: string;
  title: string;
  content: string[];
  images: string[];
};

export function beatsOf(slug: string): Beat[] {
  const p = projectContents[slug];
  if (!p) return [];
  const out: Beat[] = [];
  if (p.preface.length) out.push({ id: "preface", title: p.title, content: p.preface, images: [] });
  let chapter = "";
  for (const x of p.sections) {
    if (x.level === 1) chapter = x.title;
    if (x.content.length || x.images?.length)
      out.push({ id: x.id, chapter: x.level === 1 ? undefined : chapter, title: x.title, content: x.content, images: x.images ?? [] });
    for (const y of x.subsections ?? []) out.push({ id: y.id, chapter: x.title, title: y.title, content: y.content, images: y.images ?? [] });
  }
  if (p.conclusion) out.push({ id: "conclusion", title: "Conclusion", content: p.conclusion, images: [] });
  return out;
}
