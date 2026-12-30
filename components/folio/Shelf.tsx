"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { cover, LINE, pack, ROW, spread, turn, type Book } from "./books";
import Spine from "./Spine";
import s from "./folio.module.css";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The shelf at any point of the pinch: `progress` 0 is spines, 1 is covers.
 * Only transforms change, written straight to the nodes, so a frame costs
 * no layout and no React render. Same faces as ShelfBook in the app: an
 * orthographic turn, spine closing while the cover opens.
 */
export type ShelfHandle = { draw: (progress: number) => void };

export default function Shelf({
  books,
  rows,
  handle,
  unit,
  grid,
  names,
}: {
  books: Book[];
  rows: number;
  /** Receives the draw function. */
  handle: React.MutableRefObject<ShelfHandle | null>;
  /** Pixels per point for a given width. The same sum is in the CSS as --u. */
  unit: (width: number) => number;
  /** Columns of covers, given how many books are showing. */
  grid: (count: number, width: number) => number;
  /** Told which book is under the pointer. */
  names?: (b: Book | null) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const lines = useRef<(HTMLElement | null)[]>([]);
  const at = useRef(0);
  const geo = useRef<{ u: number; n: number; from: ReturnType<typeof pack>; to: { x: number; y: number }[]; k: number } | null>(null);

  const draw = useCallback(
    (p: number) => {
      at.current = p;
      const g = geo.current;
      if (!g) return;
      const move = spread(p);
      const angle = ((1 - turn(p)) * Math.PI) / 2;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const k = 1 + (g.k - 1) * move;
      for (let i = 0; i < g.n; i++) {
        const el = nodes.current[i];
        if (!el) continue;
        const b = books[i];
        const a = g.from[i];
        const z = g.to[i];
        const x = a.x + (z.x - a.x) * move;
        const y0 = a.row * ROW + LINE - a.up;
        const y = y0 + (z.y - y0) * move;
        const h = b.h + (184 - b.h) * move;
        el.style.transform = `translate(${x * g.u}px,${y * g.u}px) rotate(${-a.lean * (1 - move)}rad) scale(${k})`;
        const [spine, face] = el.children as unknown as HTMLElement[];
        spine.style.transform = `translate(-50%,-50%) translateX(${-62 * cos * g.u}px) scale(${sin},${h / b.h})`;
        spine.style.visibility = sin < 0.01 ? "hidden" : "visible";
        face.style.transform = `translate(-50%,-50%) translateX(${(b.w / 2) * sin * g.u}px) scale(${cos},${h / 184})`;
        face.style.visibility = cos < 0.01 ? "hidden" : "visible";
      }
      lines.current.forEach((l) => l && (l.style.opacity = String(Math.max(0, 1 - p * 3))));
    },
    [books],
  );

  useIsoLayoutEffect(() => {
    handle.current = { draw };
    const el = root.current!;
    const measure = () => {
      const px = el.clientWidth;
      if (!px) return;
      const scale = unit(px);
      const width = px / scale;
      const all = pack(books, width);
      const over = all.findIndex((a) => a.row >= rows);
      const n = over < 0 ? books.length : over;
      const from = pack(books.slice(0, n), width);
      const cols = grid(n, width);
      const gridRows = Math.ceil(n / cols);
      const height = rows * ROW;
      // Covers fill the same footprint as the shelf, so nothing below moves.
      const k = Math.min((width / cols - 8) / 124, (height / gridRows - 10) / 184);
      const cw = Math.min(width / cols, 124 * k + 22);
      const ch = Math.min(height / gridRows, 184 * k + 26);
      const left = (width - cw * cols) / 2;
      const top = (height - ch * gridRows) / 2;
      const to = from.map((_, i) => ({ x: left + cw * ((i % cols) + 0.5), y: top + ch * (Math.floor(i / cols) + 0.5) }));
      geo.current = { u: scale, n, from, to, k };
      nodes.current.forEach((node, i) => node && (node.hidden = i >= n));
      draw(at.current);
      el.dataset.ready = "";
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [books, rows, draw, grid, unit, handle]);

  return (
    <div ref={root} className={s.shelf} style={{ height: `calc(var(--u) * ${rows * ROW})` }} onPointerLeave={() => names?.(null)}>
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} ref={(n) => void (lines.current[i] = n)} className={s.plank} style={{ top: `calc(var(--u) * ${i * ROW + LINE})` }} />
      ))}
      {books.map((b, i) => (
        <div key={b.slug} hidden ref={(n) => void (nodes.current[i] = n)} className={s.book} onPointerEnter={(e) => e.pointerType === "mouse" && names?.(b)}>
          <div className={s.face}>
            <Spine b={b} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.cover} src={cover(b)} alt="" decoding="async" loading="lazy" draggable={false} />
        </div>
      ))}
    </div>
  );
}
