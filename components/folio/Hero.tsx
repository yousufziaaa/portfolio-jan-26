"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BOOKS, ROW, target, type Book } from "./books";
import Shelf, { type ShelfHandle } from "./Shelf";
import s from "./folio.module.css";

const ROWS = 2;
// Keep in step with --u on .hero.
const unit = (px: number) => Math.min(1.45, Math.max(1, px / 1080));

/** The column count that shows the largest covers in the shelf's own footprint. */
const grid = (n: number, width: number) => {
  let best = 1;
  let size = 0;
  for (let c = 1; c <= n; c++) {
    const k = Math.min((width / c - 8) / 124, ((ROWS * ROW) / Math.ceil(n / c) - 10) / 184);
    if (k > size) [size, best] = [k, c];
  }
  return best;
};

export default function Hero() {
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState<Book | null>(null);
  const shelf = useRef<ShelfHandle | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const motion = useRef({ x: 0, v: 0, to: 0, raf: 0, last: 0 });
  const isOpen = useRef(false);

  // The app's settle: a critically damped spring with a 0.65s response.
  const go = useCallback((next: boolean) => {
    isOpen.current = next;
    setOpen(next);
    const m = motion.current;
    m.to = next ? 1 : 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      m.x = m.to;
      m.v = 0;
      shelf.current?.draw(m.x);
      return;
    }
    if (m.raf) return; // already moving: it carries on from here, at this speed
    m.last = performance.now();
    const w = (2 * Math.PI) / 0.65;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - m.last) / 1000);
      m.last = now;
      const d = m.x - m.to;
      const c = m.v + w * d;
      const e = Math.exp(-w * dt);
      m.x = m.to + (d + c * dt) * e;
      m.v = (m.v - c * w * dt) * e;
      if (Math.abs(m.x - m.to) < 0.0005 && Math.abs(m.v) < 0.005) {
        m.x = m.to;
        m.v = 0;
        m.raf = 0;
      } else m.raf = requestAnimationFrame(tick);
      shelf.current?.draw(m.x);
    };
    m.raf = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    const el = area.current!;
    const m = motion.current;
    let latched = false;
    let zoom = 1;
    let idle = 0;
    const feel = (magnification: number) => {
      if (latched) return;
      const next = target(magnification, isOpen.current);
      if (next === null) return;
      latched = true; // one change per gesture
      go(next);
    };
    // Trackpad pinches arrive as ctrl + wheel.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoom *= Math.exp(-e.deltaY / 100);
      feel(zoom);
      clearTimeout(idle);
      idle = window.setTimeout(() => ((zoom = 1), (latched = false)), 180);
    };
    let start = 0;
    const gap = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const down = (e: TouchEvent) => {
      if (e.touches.length === 2) [start, latched] = [gap(e.touches), false];
    };
    const move = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault();
      feel(gap(e.touches) / start);
    };
    const up = () => (start = 0);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    return () => {
      clearTimeout(idle);
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, [go]);

  return (
    <figure className={s.hero}>
      <div ref={area} className={s.heroArea} role="img" aria-label={open ? "Books laid out by cover" : "Two shelves of books standing side by side, showing their spines"}>
        <Shelf books={BOOKS} rows={ROWS} handle={shelf} unit={unit} grid={grid} names={setOver} />
      </div>
      <figcaption className={s.heroBar}>
        <span className={s.heroText}>
          {over ? (
            <>
              <em>{over.title}</em>, {over.author}
            </>
          ) : (
            "This is the shelf from the app, rebuilt for the web. Try pinching it!"
          )}
        </span>
        <span className={s.switch} role="group" aria-label="Show books by">
          <button type="button" aria-pressed={!open} onClick={() => go(false)}>
            Spines
          </button>
          <button type="button" aria-pressed={open} onClick={() => go(true)}>
            Covers
          </button>
        </span>
      </figcaption>
    </figure>
  );
}
