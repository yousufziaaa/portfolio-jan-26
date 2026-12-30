"use client";

import { useEffect, useState } from "react";
import s from "./folio.module.css";

export type Stop = { id: string; label: string; colour: string; length: number };

/** The page's contents as a pile of books on its side. The one you're reading slides out. */
export default function Pile({ stops }: { stops: Stop[] }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = innerHeight * 0.4;
      let now = 0;
      stops.forEach((st, i) => {
        const el = document.getElementById(st.id);
        if (el && el.getBoundingClientRect().top <= line) now = i;
      });
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) now = stops.length - 1;
      setAt(now);
    };
    const queue = () => void (raf ||= requestAnimationFrame(read));
    read();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
    };
  }, [stops]);

  return (
    <nav className={s.pile} data-away={at === 0 || undefined} aria-label="Contents">
      <ol>
        {stops.map((st, i) => (
          <li key={st.id}>
            <a href={`#${st.id}`} aria-current={i === at ? "location" : undefined}>
              <i style={{ width: st.length, background: st.colour }} />
              <span>{st.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
