import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_MODE, isMode, MODE_COOKIE, type Mode } from "@/lib/mode";

/**
 * Two jobs.
 *
 * 1. Modes. `?mode=simple` (or a visit to /simple or /immersive) remembers
 *    the choice in a cookie and sends you on to the clean address. After
 *    that each page is quietly served from that mode's own route, so the
 *    address never changes and nothing flashes. Playful is the default and
 *    needs no rewrite.
 *
 * 2. LinkedIn files a page that has og:video as a video and then shows no
 *    image, while iMessage plays the same tag inline. So LinkedIn's crawler
 *    alone gets each page with its og:video tags taken out.
 */
const LINKEDIN = /LinkedInBot/i;
const SKIP = "x-skip-og-video";
const YEAR = 60 * 60 * 24 * 365;

/** Where a mode keeps its version of a page, or null if every mode shares it. */
function routeFor(mode: Mode, path: string): string | null {
  const page = path === "/" || path === "/about" || path === "/lab" || /^\/projects\/[^/]+$/.test(path);
  if (mode === "simple" && page) return path === "/" ? "/simple" : `/simple${path}`;
  // The room is a single page; it reads the address to know what to open.
  if (mode === "immersive" && (page || path === "/lab/folio")) return "/immersive";
  return null;
}

export async function middleware(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  if (LINKEDIN.test(ua) && !req.headers.has(SKIP)) {
    // Fetch the page as it's normally served (the header stops this running
    // again), then strip the video tags.
    const page = await fetch(req.url, { headers: { "user-agent": ua, [SKIP]: "1" } });
    const type = page.headers.get("content-type") ?? "";
    if (!page.ok || !type.includes("text/html")) return NextResponse.next();
    const html = (await page.text()).replace(/<meta property="og:video[^>]*>/g, "");
    return new NextResponse(html, { status: page.status, headers: { "content-type": type } });
  }

  const url = req.nextUrl.clone();
  const own = url.pathname.match(/^\/(simple|immersive)(\/.*)?$/);
  const asked = url.searchParams.get("mode") ?? own?.[1];
  if (isMode(asked)) {
    url.searchParams.delete("mode");
    if (own) url.pathname = own[2] ?? "/";
    const res = NextResponse.redirect(url);
    res.cookies.set(MODE_COOKIE, asked, { path: "/", maxAge: YEAR, sameSite: "lax" });
    res.headers.set("cache-control", "no-store");
    return res;
  }

  // Folio's write-up is shown inside the room in a frame, as itself.
  if (url.searchParams.has("embed")) return NextResponse.next();

  const saved = req.cookies.get(MODE_COOKIE)?.value;
  const to = routeFor(isMode(saved) ? saved : DEFAULT_MODE, url.pathname);
  if (!to) return NextResponse.next();
  url.pathname = to;
  return NextResponse.rewrite(url);
}

// Pages only: not Next's assets, API routes or files like og.png.
export const config = {
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
