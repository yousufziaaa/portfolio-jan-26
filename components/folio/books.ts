import data from "@/data/folio-books.json";

/**
 * Folio's shelf, ported from the app so the page behaves like the real one:
 * ShelfLayout.swift (packing and leaning), ShelfInteraction.swift (the
 * pinch) and the per-book output of its cover code (data/folio-books.json).
 * Every length is in the app's points; components multiply by --u.
 */

export type Lettering = { bg: string; ink: string; size: number; title: number };
export type Book = {
  slug: string;
  title: string;
  /** The title without its subtitle, and the author's surname, as set on the spine. */
  short: string;
  author: string;
  by: string;
  w: number;
  h: number;
  trim: string;
  /** Height over width of the cover image. */
  ratio: number;
  flat: Lettering & { accent: string; by: number };
  /** The detail the app chose, as fractions of the cover: x, y, width, height. */
  art: (Lettering & { win: number[] }) | null;
  /** The cover's average colour from top to bottom (only for the books in the colour figure). */
  fade?: string[];
};

export const BOOKS = data as Book[];
export const book = (slug: string) => BOOKS.find((b) => b.slug === slug)!;
export const cover = (b: Book, large = false) => `/lab/folio/covers/${b.slug}${large ? "-large" : ""}.webp`;

export const ROW = 226;
export const LINE = 204;
const GAP = 1;
const LEAN = 0.1;

export type Place = { row: number; x: number; up: number; lean: number };

/** Packs spines side by side; the last in a row leans when there is room. */
export function pack(books: Book[], width: number): Place[] {
  const out: Place[] = [];
  let row = 0;
  let x = 0;
  let start = 0;
  const finish = (end: number) => {
    if (end - start <= 1) return;
    const b = books[end - 1];
    const left = x - b.w - GAP;
    const foot = b.h * Math.sin(LEAN) + b.w * Math.cos(LEAN);
    if (left + GAP + foot > width) return;
    out[end - 1] = {
      row,
      x: left + GAP + foot / 2,
      up: (b.w * Math.sin(LEAN) + b.h * Math.cos(LEAN)) / 2,
      lean: LEAN,
    };
  };
  books.forEach((b, i) => {
    if (i > start && x + b.w > width) {
      finish(i);
      row += 1;
      x = 0;
      start = i;
    }
    out.push({ row, x: x + b.w / 2, up: b.h / 2, lean: 0 });
    x += b.w + GAP;
  });
  finish(books.length);
  return out;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Books make room first… */
export const spread = (p: number) => 1 - Math.pow(1 - clamp(p), 3);
/** …and only then turn to face you. */
export const turn = (p: number) => {
  const t = clamp((p - 0.2) / 0.8);
  return t * t * (3 - 2 * t);
};

/** A 6% spread or pinch picks a layout; anything smaller is jitter. */
export function target(magnification: number, open: boolean): boolean | null {
  if (magnification >= 1.06 && !open) return true;
  if (magnification <= 0.94 && open) return false;
  return null;
}
