"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import s from "./simple.module.css";

const NAV = [
  { href: "/", label: "Work", here: (p: string) => p === "/" || p.startsWith("/projects") },
  { href: "/lab", label: "Lab", here: (p: string) => p.startsWith("/lab") },
  { href: "/about", label: "About", here: (p: string) => p.startsWith("/about") },
];

export default function Nav() {
  // The address bar's path. While prerendering it's this mode's own route.
  const path = usePathname().replace(/^\/simple/, "") || "/";
  return (
    <nav className={s.top} aria-label="Main">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={n.here(path) ? "page" : undefined}>
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
