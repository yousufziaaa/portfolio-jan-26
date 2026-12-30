"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ModeSwitch from "@/components/mode/ModeSwitch";
import { COMPANY, DEFAULT_PLATE } from "@/components/site/palette";
import { projectContents } from "@/data/projects";
import { beatsOf } from "@/lib/beats";
import { Opening } from "./Door";
import { PLACES, placeAt, type Place } from "./places";
import { AboutSheet, Closer, FramedSheet, LabSheet, Pages, Read, WalkCard, WAYS, type Way } from "./Reader";
import type { Cover, Stage } from "./stage";
import s from "./room.module.css";

const WAY_KEY = "case-way";
const slugOf = (path: string) => {
  const slug = path.match(/^\/projects\/([^/]+)$/)?.[1];
  return slug && projectContents[slug] ? slug : undefined;
};

/** The place for an address. Older projects have no object of their own, so they open in the middle of the room. */
function resolve(path: string): Place | null {
  const known = placeAt(path);
  if (known) return known;
  const slug = slugOf(path);
  if (!slug) return null;
  const label = projectContents[slug].title;
  return { ...PLACES[1], id: slug, path, label, action: `Open ${label}`, colour: COMPANY[slug] ?? DEFAULT_PLATE };
}

/** Keep in step with the sizes in room.module.css. */
function coverFor(kind: "none" | "sheet" | "card" | "full"): Cover {
  const w = window.innerWidth;
  const none = { right: 0, bottom: 0, left: 0 };
  if (kind === "none" || kind === "full") return none;
  if (w < 860 && window.innerHeight > w) return { ...none, bottom: kind === "card" ? 0.52 : 0.66 };
  return { ...none, right: Math.min(kind === "card" ? 440 : 680, w * (kind === "card" ? 0.4 : 0.54)) / w };
}

export default function Room() {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [ready, setReady] = useState(false);
  const [path, setPath] = useState(() => (typeof window === "undefined" ? "/" : window.location.pathname));
  const [way, setWayState] = useState<Way>("read");
  const [beat, setBeat] = useState(0);
  const [look, setLook] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [walked, setWalked] = useState(false);
  const [touch, setTouch] = useState(false);

  const place = useMemo(() => resolve(path), [path]);
  const slug = slugOf(path);
  const beats = useMemo(() => (slug ? beatsOf(slug) : []), [slug]);

  const setWay = useCallback((w: Way) => {
    setWayState(w);
    try {
      localStorage.setItem(WAY_KEY, w);
    } catch {}
  }, []);

  /** Go to an address: walk over to it first if we're in the room, then open it. */
  const go = useCallback((to: string) => {
    const now = window.location.pathname;
    if (to === now) return;
    const next = resolve(to);
    if (!next && to !== "/") return window.location.assign(to);
    const arrive = () => {
      window.history.pushState(null, "", to);
      setBeat(0);
      setLook(null);
      setPath(to);
    };
    if (next && now === "/" && stage.current) stage.current.walkTo(next, arrive);
    else {
      if (next) stage.current?.placeAt(next);
      arrive();
    }
  }, []);

  // Open the room
  useEffect(() => {
    let gone = false;
    let st: Stage | null = null;
    const leave = () => window.location.replace(`${window.location.pathname}?mode=playful`);
    try {
      const w = localStorage.getItem(WAY_KEY);
      if (WAYS.includes(w as Way)) setWayState(w as Way);
    } catch {}
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    // An address the room doesn't have
    if (!resolve(window.location.pathname) && window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
      setPath("/");
    }
    (async () => {
      const { Stage } = await import("./stage");
      // The signs are painted once, so the title face has to be in first
      const face = getComputedStyle(document.body).getPropertyValue("--font-bricolage").trim();
      if (face) await Promise.race([document.fonts.load(`800 96px ${face}`, "Work"), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
      if (gone || !host.current) return;
      const canvas = document.createElement("canvas");
      canvas.className = s.canvas;
      canvas.setAttribute("aria-hidden", "true");
      host.current.append(canvas);
      st = new Stage(
        canvas,
        {
          onOpen: (to) => go(to),
          onLeaveHall: () => go("/"),
          onBeat: setBeat,
          onLook: setLook,
          onWalk: () => setWalked(true),
          onHover: setHover,
        },
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      stage.current = st;
      if (process.env.NODE_ENV !== "production" || window.location.hash === "#stage") Object.assign(window, { stage: st });
      const first = resolve(window.location.pathname);
      if (first) st.placeAt(first);
      await st.start();
      if (!gone) setReady(true);
    })().catch((e) => {
      console.error("The room couldn't open:", e);
      if (!gone) leave();
    });
    const onPop = () => {
      const to = window.location.pathname;
      const next = resolve(to);
      if (next) stage.current?.placeAt(next);
      setBeat(0);
      setLook(null);
      setPath(to);
    };
    window.addEventListener("popstate", onPop);
    const box = host.current;
    return () => {
      gone = true;
      window.removeEventListener("popstate", onPop);
      st?.dispose();
      stage.current = null;
      box?.replaceChildren();
    };
  }, [go]);

  // Keep the room in step with the address and the way of reading
  const walking = !!slug && way === "walk";
  const kind = !place ? "none" : slug && way === "pages" ? "full" : walking ? "card" : "sheet";
  useEffect(() => {
    const st = stage.current;
    if (!ready || !st) return;
    if (walking && slug) {
      st.enterHall(slug, beats, beat);
      st.show(place, coverFor(kind));
    } else {
      st.show(place, coverFor(kind));
      st.leaveHall();
    }
    // The action button sits in the middle of whatever part of the room is showing
    const fit = () => {
      const c = coverFor(kind);
      st.setCover(c);
      document.body.style.setProperty("--offer-x", `${((1 - c.right) / 2) * 100}%`);
      if (c.bottom) document.body.style.setProperty("--offer-y", `calc(${c.bottom * 100}% + 8px)`);
      else document.body.style.removeProperty("--offer-y");
    };
    fit();
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      document.body.style.removeProperty("--offer-x");
      document.body.style.removeProperty("--offer-y");
    };
    // `beat` only matters on the way in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, place, slug, walking, kind, beats]);

  useEffect(() => {
    document.title = place ? place.label : "designing the details";
  }, [place]);

  useEffect(() => {
    stage.current?.hold(!!look);
  }, [look, ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (look) setLook(null);
      else if (window.location.pathname !== "/") go("/");
    };
    // Links inside a framed write-up are for the room to follow
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && typeof e.data?.goTo === "string" && /^\/(?!\/)/.test(e.data.goTo)) go(e.data.goTo);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("message", onMessage);
    };
  }, [look, go]);

  const close = useCallback(() => go("/"), [go]);
  const bar = { close };
  const caseBar = { close, way, setWay };
  const colour = place?.colour ?? "#ffe066";

  return (
    <main className={s.room} data-open={kind}>
      <div ref={host} className={s.host} />
      {!ready && <Opening />}
      {ready && !place && (
        <>
          <header className={s.hud}>
            <h1>Yousuf Zia</h1>
            <nav aria-label="Places in the room">
              {PLACES.map((p) => (
                <a
                  key={p.id}
                  href={p.path}
                  style={{ "--c": p.colour } as React.CSSProperties}
                  data-hover={hover === p.label || undefined}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    go(p.path);
                  }}
                >
                  {p.label}
                </a>
              ))}
            </nav>
          </header>
          {!walked && (
            <p className={s.hint}>{touch ? "Tap anything to walk over to it, or drag on the left side to walk yourself." : "Walk with the arrow keys or WASD, or click anything to go over to it."}</p>
          )}
        </>
      )}
      {ready && slug && way === "read" && <Read key={slug} slug={slug} colour={colour} from={beat ? beats[beat]?.id : undefined} onLook={setLook} {...caseBar} />}
      {ready && slug && way === "pages" && beats[beat] && <Pages key={slug} beats={beats} at={beat} setAt={setBeat} colour={colour} onLook={setLook} held={!!look} {...caseBar} />}
      {ready && walking && beats[beat] && <WalkCard beats={beats} at={beat} go={(i) => stage.current?.goToBeat(i)} colour={colour} {...caseBar} />}
      {ready && path === "/lab" && <LabSheet go={go} onLook={setLook} colour={colour} {...bar} />}
      {ready && path === "/about" && <AboutSheet go={go} colour={colour} {...bar} />}
      {ready && path === "/lab/folio" && <FramedSheet path={path} title="Folio" colour={colour} {...bar} />}
      {look && <Closer src={look} close={() => setLook(null)} />}
      <ModeSwitch mode="immersive" />
    </main>
  );
}
