"use client";

import { useEffect } from "react";

/** When the write-up is framed inside the room, its links are for the room to follow. */
export default function Embed() {
  useEffect(() => {
    if (window.self === window.top) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      const href = a?.getAttribute("href");
      if (!href?.startsWith("/")) return;
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({ goTo: href }, window.location.origin);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.parent.postMessage({ goTo: "/" }, window.location.origin);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return null;
}
