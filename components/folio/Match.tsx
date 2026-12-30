"use client";

import { useState } from "react";
import s from "./folio.module.css";

/** Large print on the cover, as fractions of it, and which title accounts for it. */
const LINES = [
  { text: "The Road", box: [0.105, 0.07, 0.8, 0.122], in: [0, 1] },
  { text: "to Tender", box: [0.06, 0.195, 0.885, 0.118], in: [1] },
  { text: "Hearts", box: [0.3, 0.316, 0.645, 0.12], in: [1] },
  { text: "Annie Hartnett", box: [0.22, 0.915, 0.57, 0.066], in: [1] },
];
const BOOKS = [
  { title: "The Road", author: "Cormac McCarthy", why: "The full title is on the cover, but that leaves three large words and the author left over." },
  { title: "The Road to Tender Hearts", author: "Annie Hartnett", why: "This matches all of the large words on the cover, and the author too." },
];

export default function Match() {
  const [pick, setPick] = useState(0);
  return (
    <div className={s.match}>
      <div className={s.matchCover}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/lab/folio/covers/road-to-tender-hearts.webp" alt="Cover of The Road to Tender Hearts by Annie Hartnett" />
        {LINES.map((l) => (
          <i
            key={l.text}
            data-on={l.in.includes(pick) || undefined}
            style={{ left: `${l.box[0] * 100}%`, top: `${l.box[1] * 100}%`, width: `${l.box[2] * 100}%`, height: `${l.box[3] * 100}%` }}
          />
        ))}
      </div>
      <div className={s.matchList} role="group" aria-label="Compare two possible books">
        {BOOKS.map((b, i) => (
          <button key={b.title} type="button" aria-pressed={pick === i} onClick={() => setPick(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setPick(i)}>
            <strong>{b.title}</strong>
            <span>{b.author}</span>
            <small>{b.why}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
