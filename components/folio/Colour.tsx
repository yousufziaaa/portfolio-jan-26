"use client";

import { useState } from "react";
import { book, cover } from "./books";
import Spine from "./Spine";
import s from "./folio.module.css";

const CHOICES = ["circe", "klara-and-the-sun", "educated", "pachinko", "beloved"].map(book);

/** One cover, four ways to make a spine from it. The last is the one that shipped. */
export default function Colour() {
  const [i, setI] = useState(0);
  const b = CHOICES[i];
  const [x, y, w, h] = b.art!.win;
  const miss = b.slug === "beloved";

  return (
    <div className={s.colour}>
      <div className={s.colourStage}>
        <div className={s.source}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover(b, true)} alt={`Cover of ${b.title}`} style={{ aspectRatio: `1 / ${b.ratio}` }} />
          <i className={s.window} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />
        </div>
        <ol className={s.tries}>
          <li>
            <Spine b={b} look="flat" />
            <strong>Flat color</strong>
            <em>clean, but you lose the cover</em>
          </li>
          <li>
            <Spine b={b} look="fade" />
            <strong>Faded</strong>
            <em>muddy on most books</em>
          </li>
          <li>
            <Spine b={b} look="wrap" large />
            <strong>Wrapped</strong>
            <em>cut off + mirrored text</em>
          </li>
          <li className={s.kept}>
            <Spine b={b} large />
            <strong>One detail</strong>
            <em>{miss ? "picked the title by mistake" : "this one stuck"}</em>
          </li>
        </ol>
      </div>
      <div className={s.thumbs} role="group" aria-label="Choose a cover">
        {CHOICES.map((c, k) => (
          <button key={c.slug} type="button" aria-pressed={k === i} aria-label={c.title} onClick={() => setI(k)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover(c)} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}
