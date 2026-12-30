"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DEFAULT_MODE, isMode, MODE_COOKIE, MODE_LABEL, MODES, type Mode } from "@/lib/mode";
import s from "./mode.module.css";

/**
 * Simple / Playful / Immersive, in the same spot on every page. These are
 * plain links: middleware.ts remembers the choice and serves the page you're
 * on in that mode, so it works before any script has loaded.
 *
 * Pages every mode shares (Folio's write-up) leave `mode` out and the
 * cookie says which one is on.
 */
export default function ModeSwitch({ mode, look = mode, lifted }: { mode?: Mode; look?: Mode; lifted?: boolean }) {
  const [saved, setSaved] = useState<Mode | undefined>(mode);
  const [hidden, setHidden] = useState(false);
  const [flat, setFlat] = useState(false);
  // In the room the address changes without Next knowing, so links are built on press.
  const path = usePathname();

  useEffect(() => {
    if (window.self !== window.top) return setHidden(true); // framed inside the room
    if (!mode) {
      const v = document.cookie.match(new RegExp(`(?:^|; )${MODE_COOKIE}=([^;]*)`))?.[1];
      setSaved(isMode(v) ? v : DEFAULT_MODE);
    }
    setFlat(!("WebGL2RenderingContext" in window));
  }, [mode]);

  if (hidden) return null;
  return (
    <nav className={s.switch} data-look={look} data-lifted={lifted || undefined} aria-label="How to see this site">
      {MODES.filter((m) => m !== "immersive" || !flat).map((m) => (
        <a
          key={m}
          href={`${path.replace(/^\/(simple|immersive)/, "") || "/"}?mode=${m}`}
          rel="nofollow"
          aria-current={saved === m ? "true" : undefined}
          onClick={(e) => {
            if (saved === m) return e.preventDefault();
            e.currentTarget.href = `${window.location.pathname}?mode=${m}`;
          }}
        >
          {MODE_LABEL[m]}
        </a>
      ))}
    </nav>
  );
}
