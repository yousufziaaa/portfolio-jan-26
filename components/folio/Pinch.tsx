"use client";

import { useEffect, useRef, useState } from "react";
import { book, spread, turn } from "./books";
import Shelf, { type ShelfHandle } from "./Shelf";
import s from "./folio.module.css";

const NAMES = ["circe", "normal-people", "klara-and-the-sun", "educated", "homegoing"];
const books = NAMES.map(book);
const unit = (px: number) => Math.min(1.5, Math.max(1, px / 560));
const grid = (n: number) => n;

const W = 320;
const H = 120;
const path = (f: (p: number) => number) =>
  Array.from({ length: 41 }, (_, i) => `${i ? "L" : "M"}${((i / 40) * W).toFixed(1)} ${(H - f(i / 40) * H).toFixed(1)}`).join("");

/** Drag through the pinch to see that it is two movements, one after the other. */
export default function Pinch() {
  const [p, setP] = useState(0.34);
  const shelf = useRef<ShelfHandle | null>(null);
  useEffect(() => shelf.current?.draw(p), [p]);

  return (
    <div className={s.pinch}>
      <div className={s.pinchShelf} aria-hidden>
        <Shelf books={books} rows={1} handle={shelf} unit={unit} grid={grid} />
      </div>
      <div className={s.pinchGraph}>
        <svg viewBox={`-6 -10 ${W + 12} ${H + 20}`} aria-hidden>
          <path d={`M0 ${H}H${W}`} className={s.axis} />
          <path d={path(spread)} className={s.curveA} />
          <path d={path(turn)} className={s.curveB} />
          <path d={`M${p * W} 0V${H}`} className={s.now} />
          <circle cx={p * W} cy={H - spread(p) * H} r="4.5" className={s.dotA} />
          <circle cx={p * W} cy={H - turn(p) * H} r="4.5" className={s.dotB} />
        </svg>
        <dl className={s.key}>
          <div>
            <dt className={s.keyA}>Spread out</dt>
            <dd>{Math.round(spread(p) * 100)}%</dd>
          </div>
          <div>
            <dt className={s.keyB}>Turn</dt>
            <dd>{Math.round(turn(p) * 100)}%</dd>
          </div>
        </dl>
      </div>
      <input
        className={s.range}
        type="range"
        min={0}
        max={100}
        value={Math.round(p * 100)}
        onChange={(e) => setP(Number(e.target.value) / 100)}
        aria-label="How far through the pinch"
        style={{ "--p": p } as React.CSSProperties}
      />
    </div>
  );
}
