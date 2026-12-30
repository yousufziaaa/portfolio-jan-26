import type { CSSProperties } from "react";
import { cover, type Book } from "./books";
import s from "./folio.module.css";

export const u = (n: number) => `calc(var(--u) * ${Math.round(n * 1000) / 1000})`;

/** A crop of the cover, placed so `win` fills the box. */
export function cropStyle(b: Book, win: number[], large = false): CSSProperties {
  const [x, y, w, h] = win;
  return {
    backgroundImage: `url(${cover(b, large)})`,
    backgroundSize: `${100 / w}% ${100 / h}%`,
    backgroundPosition: `${w < 1 ? (x / (1 - w)) * 100 : 0}% ${h < 1 ? (y / (1 - h)) * 100 : 0}%`,
  };
}

type Look = "app" | "flat" | "fade" | "wrap";

/** A book's spine as the app draws it (BookSpine in ShelfView.swift), or one of the looks tried first. */
export default function Spine({ b, look = "app", large = false }: { b: Book; look?: Look; large?: boolean }) {
  const art = look === "app" ? b.art : null;
  const t = art ?? b.flat;
  const artH = art ? (b.w * art.win[3] * b.ratio) / art.win[2] : 0;
  const [top, bottom] = art ? [9, artH + 6] : b.trim === "topBand" ? [22, 8] : b.trim === "footBand" ? [8, 23] : [17, 16];
  const length = b.h - top - bottom;

  const ground: CSSProperties =
    look === "fade" && b.fade
      ? { backgroundImage: `linear-gradient(${b.fade.join(",")})` }
      : look === "wrap"
        ? {}
        : { backgroundColor: t.bg };

  return (
    <div className={s.spine} style={{ width: u(b.w), height: u(b.h), color: look === "app" || look === "flat" ? t.ink : "#fff", ...ground }}>
      {look === "wrap" && (
        <i className={s.wrap} style={{ backgroundImage: `url(${cover(b, large)})`, backgroundSize: `${u(b.h / b.ratio)} 100%` }} />
      )}
      {!art && (look === "app" || look === "flat") && (
        <>
          {b.trim === "topBand" && <i style={{ top: 0, height: u(14), background: b.flat.accent }} />}
          {b.trim === "footBand" && <i style={{ bottom: 0, height: u(16), background: b.flat.accent }} />}
          {b.trim === "rules" && (
            <>
              <i style={{ top: u(8), height: u(2), background: b.flat.accent }} />
              <i style={{ bottom: u(8), height: u(2), background: b.flat.accent }} />
            </>
          )}
        </>
      )}
      {art && <i style={{ bottom: 0, height: u(artH), ...cropStyle(b, art.win, large) }} />}
      <div className={s.lettering} style={{ top: u(top), width: u(length), height: u(b.w) }}>
        <b style={{ width: u(t.title), fontSize: u(t.size) }}>{b.short}</b>
        <span style={{ width: u(b.flat.by) }}>{b.by}</span>
      </div>
    </div>
  );
}
