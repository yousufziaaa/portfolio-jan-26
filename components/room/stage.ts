import * as THREE from "three";
import { comicMaterial, Controls, Engine, Field, Player, setAir, setFace, uniforms, widthOf } from "@/lib/print";
import { CASE_GROUND, COMPANY, DEFAULT_PLATE, mixHex } from "@/components/site/palette";
import type { Beat } from "@/lib/beats";
import * as B from "./build";
import { LOOK } from "./look";
import { PLACES, type Place } from "./places";

/* The engine is untyped JavaScript. */
/* eslint-disable @typescript-eslint/no-explicit-any */

/** How much of the screen a reader is covering, as fractions, so the camera can aim at what's left. */
export type Cover = { right: number; bottom: number; left: number };
type Events = {
  onOpen: (path: string) => void;
  onLeaveHall: () => void;
  onBeat: (i: number) => void;
  onLook: (src: string) => void;
  onWalk: () => void;
  onHover: (label: string | null) => void;
};
type Hall = { slug: string; group: THREE.Group; beats: Beat[]; x: number[]; at: number; pics: { mesh: THREE.Mesh; i: number }[]; door: THREE.Object3D };

const AIR = { a: ["#ffe699", "#ff9eb3", "#b399ff"], b: ["#fff7ad", "#ffd41a", "#ff8c1f"], haze: 0.6 };
const HALL_Z = 300;
const GAP = 7.4;
const REACH = 1.9;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Stage {
  engine: any;
  world: any;
  controls: any;
  player: any;
  calm: boolean;
  private ev: Events;
  private canvas: HTMLCanvasElement;
  private off: (() => void)[] = [];
  private hits: { box: THREE.Mesh; path: string; label: string }[] = [];
  private words: { letters: THREE.Mesh[]; path: string; size: number }[] = [];
  private loose: { mesh: THREE.Object3D; id: string; y: number; spin: boolean; lift: number }[] = [];
  private route: [number, number][] = [];
  private arrive: (() => void) | null = null;
  private routeAt = 0;
  private near: string | null = null;
  private hover: string | null = null;
  private open: Place | null = null;
  private cover: Cover = { right: 0, bottom: 0, left: 0 };
  private cam = { p: new THREE.Vector3(0, 7, 17), t: new THREE.Vector3(0, 1.6, -2), swing: 0, tilt: 0, rise: 0, set: false };
  private hall: Hall | null = null;
  /** The room itself, out of sight while a hall is up. */
  private home = new THREE.Group();
  private back: { at: [number, number]; turn: number } | null = null;
  private last = 0;
  private walked = false;
  private busy = false;
  private down: { x: number; y: number; id: number } | null = null;

  constructor(canvas: HTMLCanvasElement, ev: Events, calm: boolean) {
    this.canvas = canvas;
    this.ev = ev;
    this.calm = calm;
    this.engine = new Engine(canvas, { calm });
    const face = getComputedStyle(document.body).getPropertyValue("--font-bricolage").trim() || "sans-serif";
    setFace(face);
    setAir(AIR);
    // Over our shoulder, so the walls we face are the lit ones
    uniforms.uSun.value.set(-0.16, 0.62, 0.77).normalize();
    const field = new Field();
    this.world = { engine: this.engine, mat: comicMaterial(), field };
    this.build();
    this.controls = new Controls(canvas);
    // The character listens to the visitor, or to the route we've set for them.
    const self = this;
    const pilot = {
      get move() {
        return self.steer();
      },
      get run() {
        return self.route.length ? true : self.controls.run;
      },
      get locked() {
        return self.route.length ? false : self.controls.locked;
      },
      went: (d: number) => {
        this.controls.went(d);
        if (d > 0 && !this.walked) {
          this.walked = true;
          this.ev.onWalk();
        }
      },
    };
    this.player = new Player({ engine: this.engine, world: this.world, controls: pilot, look: LOOK });
    this.player.place({ at: [0, 2.4], turn: 0 });
    this.engine.onFrame.push((t: number) => this.frame(t));
    this.engine.onTick.push((t: number) => this.tick(t));
    this.listen();
    this.frame(0);
  }

  async start() {
    await this.engine.warm().catch(() => {});
    this.engine.start();
  }

  // ---------- Building

  private build() {
    const { mat, field } = this.world;
    const scene = this.home;
    this.engine.scene.add(scene);
    const { w, back, front } = B.ROOM;
    const mid = (back + front) / 2;
    scene.add(B.shell(mat));
    const solids: any[] = [];
    const wall = (x: number, z: number, sx: number, sz: number, h = 4) => solids.push({ at: [x, z], size: [sx, sz], h, y: 0 });
    wall(0, back - 0.2, w + 1, 0.4);
    wall(-w / 2 - 0.2, mid, 0.4, front - back);
    wall(w / 2 + 0.2, mid, 0.4, front - back);

    const box = (path: string, label: string, at: [number, number, number], size: [number, number, number], turn = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...size));
      m.position.set(...at);
      m.rotation.y = (turn * Math.PI) / 180;
      m.updateMatrixWorld();
      this.hits.push({ box: m, path, label });
    };
    const put = (art: { still: (m: any) => THREE.Mesh; loose?: (m: any) => THREE.Mesh }, id: string, at: [number, number], turn: number, y: number, spin: boolean) => {
      const g = new THREE.Group();
      g.position.set(at[0], 0, at[1]);
      g.rotation.y = (turn * Math.PI) / 180;
      g.add(art.still(mat));
      if (art.loose) {
        const l = art.loose(mat);
        l.position.y = y;
        l.userData.still = false;
        g.add(l);
        this.loose.push({ mesh: l, id, y, spin, lift: 0 });
      }
      scene.add(g);
      return g;
    };

    // The work, each in front of its own picture
    const works: [string, any, number, number, boolean][] = [
      ["groq", B.groq, -4.5, 1.75, true],
      ["phia", B.phia, 0, 1.68, false],
      ["klarify", B.klarify, 4.5, 1.7, false],
    ];
    for (const [id, art, x, y, spin] of works) {
      put(art, id, [x, -4], 0, y, spin);
      if (spin) this.loose[this.loose.length - 1].mesh.rotation.x = 0.7;
      const f = B.framed(mat, `/${id}-hero.png`, 3.7, 2.08, id, COMPANY[id], 1080);
      f.group.position.set(x, 2.55, back + 0.14);
      f.pic.userData.load();
      scene.add(f.group);
      wall(x, -4, 2.7, 1.9, 1);
      const place = PLACES.find((p) => p.id === id)!;
      box(place.path, place.label, [x, 1.9, -4.6], [4, 3.8, 3]);
    }
    // The lab corner
    put(B.lab, "lab", [-8.6, -3.1], 40, 1.05, false);
    wall(-8.8, -3.2, 2.7, 2.6, 1.2);
    box("/lab", "Lab", [-8.6, 1.2, -3.1], [3.8, 2.4, 1.6], 40);
    put(B.folio, "folio", [-9.2, 1], 55, 0, false);
    solids.push({ at: [-9.2, 1], size: [3.1, 0.8], h: 3.4, y: 0, turn: 55 });
    box("/lab/folio", "Folio", [-9.2, 1.7, 1], [3.2, 3.4, 1], 55);
    // Off hours
    put(B.about, "about", [8.9, -1.2], 0, 0, false);
    wall(8.9, -1.2, 1.9, 1.9, 0.9);
    wall(8.7, 1.1, 1.3, 1.2, 1);
    const pics = B.polaroids(mat);
    pics.position.set(w / 2 - 0.06, 2.3, 0.4);
    pics.rotation.y = -Math.PI / 2;
    scene.add(pics);
    box("/about", "About", [9.9, 1.7, 0.2], [1.8, 3.4, 5]);

    // The words over each part of the room
    const hang = (text: string, path: string, size: number, colours: string[], at: [number, number, number], turn: number) => {
      const x = B.word(mat, text, size, colours, at, turn);
      scene.add(x.group);
      this.words.push({ letters: x.letters, path, size });
      box(path, text[0] + text.slice(1).toLowerCase(), [at[0], at[1] + size / 2, at[2]], [x.width, size, 0.8], turn);
    };
    hang("WORK", "work", 1.9, ["yellow", "groq", "phia", "klarify"], [0, 5.15, back + 0.3], 0);
    hang("LAB", "/lab", 1.5, ["lab", "yellow", "about"], [-7.9, 4.5, -2.6], 30);
    hang("ABOUT", "/about", 1.12, ["about", "yellow", "groq", "lab", "paper"], [7.7, 4.6, -2.4], -30);

    field.add("room", [{ at: [0, mid], size: [w, front - back], y: 0, walk: true, turn: 0 }], solids);
  }

  /** A case study as somewhere to walk: one board per moment, in order. */
  private raise(slug: string, beats: Beat[]) {
    const { mat, field } = this.world;
    const colour = COMPANY[slug] ?? DEFAULT_PLATE;
    const deep = CASE_GROUND[slug] ?? "#1f1e1b";
    B.INKS.hall = [mixHex(colour, "#fff3da", 0.45), mixHex(deep, colour, 0.25)];
    B.INKS.hall2 = [mixHex(colour, "#fff3da", 0.2), mixHex(deep, colour, 0.45)];
    B.INKS.frame = [colour, mixHex(colour, "#ffffff", 0.2)];
    const group = new THREE.Group();
    group.position.z = HALL_Z;
    const x = beats.map((_, i) => i * GAP);
    const end = x[x.length - 1] + GAP;
    const from = -GAP * 0.9;
    const len = end - from + 4;
    const mid = (from + end) / 2;
    const pics: Hall["pics"] = [];
    group.add(
      B.draw(mat, (p) => {
        p.box(mid, -0.35, 0.6, len, 0.7, 6.4, "hall");
        p.box(mid, 0.01, 0.9, len, 0.02, 1.7, "hall2", { id: 0.5 });
        // Playful's string of pendants runs the whole way
        const hue = ["groq", "yellow", "phia", "lab", "about", "klarify"];
        p.box(mid, 5.02, -2.3, len, 0.07, 0.07, "black");
        for (let i = 0; i < len / 0.6; i++) p.ball(from - 1.8 + i * 0.6, 4.86 - (i % 3) * 0.08, -2.3, 0.08, 0.13, 0.05, hue[i % 6]);
        beats.forEach((b, i) => {
          const X = x[i];
          for (const s of [-1, 1]) p.tube([X + s * 2.75, 0, -2.3], [X + s * 2.75, 5, -2.3], 0.06, "black");
          if (!b.images.length) {
            // Nothing to show, so the title is the picture
            p.box(X, 2.55, -2.3, 5, 2.9, 0.16, "frame");
            const lines = wrap(b.title, 13);
            const h = Math.min(1.5, 2.5 / lines.length, (4.7 * 128) / (Math.max(...lines.map(widthOf)) + 52));
            lines.forEach((t, k) => B.plate(p, X, 2.55 + ((lines.length - 1) / 2 - k) * h, -2.2, h * 0.94, t, "frame", 0.02));
          } else {
            p.box(X, 2.55, -2.36, 5.1, 3, 0.08, "frame");
            B.plate(p, X, 4.3, -2.2, 0.42, b.title.length > 34 ? b.title.slice(0, 33) + "…" : b.title, "frame", 0.06);
          }
        });
        // The way out, at both ends
        for (const X of [from, end]) {
          p.box(X, 1.5, -2.3, 1.9, 3, 0.2, "black");
          p.box(X, 1.42, -2.22, 1.5, 2.7, 0.12, "wall");
          p.ball(X + 0.55, 1.4, -2.1, 0.08, 0.08, 0.08, "yellow");
          B.plate(p, X, 3.3, -2.2, 0.36, "Back to the room", "yellow", 0.06);
        }
      }),
    );
    beats.forEach((b, i) => {
      const n = b.images.length;
      const cols = n > 2 ? 2 : n;
      const w = cols === 2 ? 2.38 : 4.84;
      const h = (w * 9) / 16;
      b.images.forEach((src, k) => {
        const f = B.picture(src, w, h, colour, n > 1 ? 750 : 1200);
        const rows = Math.ceil(n / cols);
        f.position.set(x[i] + ((k % cols) - (cols - 1) / 2) * (w + 0.1), 2.55 - (Math.floor(k / cols) - (rows - 1) / 2) * (h + 0.1), -2.3);
        group.add(f);
        f.userData.src = src;
        pics.push({ mesh: f, i });
      });
    });
    const door = new THREE.Object3D();
    this.engine.scene.add(group);
    group.updateMatrixWorld(true);
    field.add("hall", [{ at: [mid, HALL_Z + 0.6], size: [len, 6.2], y: 0, walk: true, turn: 0 }], [
      { at: [mid, HALL_Z - 2.3], size: [len, 0.7], h: 5, y: 0 },
      { at: [from - 1.6, HALL_Z], size: [0.3, 8], h: 5, y: 0 },
      { at: [end + 1.6, HALL_Z], size: [0.3, 8], h: 5, y: 0 },
    ]);
    this.hall = { slug, group, beats, x, at: -1, pics, door };
  }

  private raze() {
    const h = this.hall;
    if (!h) return;
    h.pics.forEach(({ mesh }) => {
      mesh.userData.gone = true;
      (mesh.material as THREE.ShaderMaterial).uniforms.uMap.value.dispose();
      (mesh.material as THREE.ShaderMaterial).dispose();
    });
    h.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.engine.scene.remove(h.group);
    this.world.field.remove("hall");
    this.hall = null;
  }

  // ---------- What the page asks for

  /** Stand somewhere, look at it, and leave room for whatever is covering the screen. */
  show(place: Place | null, cover: Cover = { right: 0, bottom: 0, left: 0 }) {
    this.cover = cover;
    if (place?.path === this.open?.path) return;
    const had = this.open;
    this.open = place;
    this.controls.locked = !!place && !this.hall;
    if (place && !this.hall) {
      this.stop();
      this.player.gesture("wave");
      this.burstAt(new THREE.Vector3(...place.look), 1);
    } else if (had && !place && !this.hall) this.burstAt(new THREE.Vector3(...had.look), 0);
  }

  setCover(cover: Cover) {
    this.cover = cover;
  }

  /** Walk there, then do something. Resolves early if the visitor takes over. */
  walkTo(place: Place, then: () => void) {
    if (this.hall) return then();
    const { x, z } = this.player.pos;
    const done = () => {
      this.player.turn = place.turn ?? place.face;
      then();
    };
    if (this.calm || Math.hypot(x - place.stand[0], z - place.stand[1]) < 0.5) {
      this.player.place({ at: place.stand, turn: place.turn ?? place.face });
      return then();
    }
    this.go(this.plan(place.stand), done);
  }

  /** Put the character somewhere without walking, for a direct link. */
  placeAt(place: Place) {
    this.player.place({ at: place.stand, turn: place.turn ?? place.face });
  }

  enterHall(slug: string, beats: Beat[], at = 0) {
    if (this.hall?.slug === slug) return;
    if (!this.hall) this.back = { at: [this.player.pos.x, this.player.pos.z], turn: this.player.turn };
    this.raze();
    this.stop();
    this.raise(slug, beats);
    this.home.visible = false;
    const colour = COMPANY[slug] ?? DEFAULT_PLATE;
    setAir({ a: [mixHex(colour, "#fff3da", 0.75), mixHex(colour, "#fff3da", 0.35), colour], b: [mixHex(colour, "#fff3da", 0.6), colour, CASE_GROUND[slug] ?? "#1f1e1b"], haze: 0.35 });
    this.player.place({ at: [this.hall!.x[at] - 2.1, HALL_Z - 0.9], turn: 150 });
    this.controls.locked = false;
    this.controls.withdraw("spot");
    this.near = null;
    this.cam.set = false;
    this.cam.swing = 0;
    this.flash();
  }

  leaveHall() {
    if (!this.hall) return;
    this.raze();
    this.home.visible = true;
    this.stop();
    setAir(AIR);
    if (this.back) this.player.place(this.back);
    this.back = null;
    this.controls.withdraw("spot");
    this.near = null;
    this.cam.set = false;
    this.controls.locked = !!this.open;
    this.flash();
  }

  goToBeat(i: number) {
    const h = this.hall;
    if (!h) return;
    const k = clamp(i, 0, h.beats.length - 1);
    const to: [number, number] = [h.x[k] - 2.1, HALL_Z - 0.9];
    if (this.calm) {
      this.player.place({ at: to, turn: 150 });
      this.cam.set = false;
    } else this.go([to], () => (this.player.turn = 150));
  }

  /** Hold the visitor still, for a lightbox or anything else on top. */
  hold(v: boolean) {
    this.controls.locked = v || (!!this.open && !this.hall);
  }

  dispose() {
    this.raze();
    this.off.forEach((f) => f());
    this.controls.dispose();
    this.player.dispose();
    this.engine.dispose();
  }

  // ---------- Getting about

  private go(route: [number, number][], then: () => void) {
    this.route = route;
    this.arrive = then;
    this.routeAt = performance.now();
  }
  private stop() {
    this.route = [];
    this.arrive = null;
  }
  /** Straight there if nothing is in the way; otherwise by the open middle of the room. */
  private plan(to: [number, number]): [number, number][] {
    const { x, z } = this.player.pos;
    const clear = (a: [number, number], b: [number, number]) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25);
      for (let i = 1; i < n; i++) if (this.world.field.push(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0, 0.38).hit) return false;
      return true;
    };
    if (clear([x, z], to)) return [to];
    const aisle = 1.6;
    const mid = (v: number) => clamp(v, -6.8, 6.8);
    return [[mid(x), aisle], [mid(to[0]), aisle], to];
  }
  /** Which way to push the stick: the visitor's, or along the route. */
  private steer(): { x: number; y: number } {
    const m = this.controls.move;
    if (!this.route.length) return m;
    if (Math.hypot(m.x, m.y) > 0.2) {
      this.stop();
      return m;
    }
    const { x, z } = this.player.pos;
    const last = this.route.length === 1;
    const [tx, tz] = this.route[0];
    const dx = tx - x;
    const dz = tz - z;
    const d = Math.hypot(dx, dz);
    if (d < (last ? 0.28 : 0.6) || performance.now() - this.routeAt > 7000) {
      if (d > 0.6) this.player.place({ at: this.route[this.route.length - 1], turn: this.player.turn });
      if (last || d > 0.6) {
        const then = this.arrive;
        this.stop();
        // After this frame, so nothing is moved from under the character
        if (then) queueMicrotask(then);
        return { x: 0, y: 0 };
      }
      this.route.shift();
      return this.steer();
    }
    const e = this.engine.cam.matrixWorld.elements;
    const yaw = Math.atan2(-e[8], -e[10]);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const k = (last ? clamp(d / 1.2, 0.35, 1) : 1) / d;
    return { x: (-c * dx + s * dz) * k, y: (s * dx + c * dz) * k };
  }

  // ---------- Every picture

  private frame(t: number) {
    const dt = clamp(t - this.last, 0, 0.1);
    this.last = t;
    const cam = this.engine.cam as THREE.PerspectiveCamera;
    const p = this.player.pos;
    const l = this.controls.takeLook();
    this.cam.swing = clamp(this.cam.swing - l.x * 0.6, -0.55, 0.55);
    this.cam.tilt = clamp(this.cam.tilt - l.y * 0.6, -0.12, 0.3);
    const tall = cam.aspect < 0.9;
    const P = new THREE.Vector3();
    const T = new THREE.Vector3();
    if (this.hall) {
      const h = this.hall;
      let i = Math.round(p.x / GAP);
      i = clamp(i, 0, h.x.length - 1);
      const off = p.x - h.x[i];
      // Rest on a board while beside it, and slide along between them
      const x = Math.abs(off) < 2.4 ? h.x[i] + off * 0.12 : p.x - Math.sign(off) * 2.4 * 0.88 * clamp(2 - Math.abs(off) / 2.4, 0, 1);
      const back = tall ? 10.5 : 8.6;
      T.set(x, 2.2, HALL_Z - 2);
      P.set(x, 2.9, HALL_Z - 2 + back);
    } else if (this.open) {
      const [x, y, z] = this.open.look;
      const a = ((this.open.face + 180) * Math.PI) / 180;
      const back = tall ? 8.2 : 7.4;
      T.set(x, y, z);
      P.set(x + Math.sin(a) * back, y + 1.5, z + Math.cos(a) * back);
    } else {
      const x = tall ? clamp(p.x * 0.9, -7.2, 7.2) : clamp(p.x * 0.45, -3.6, 3.6);
      const back = tall ? 18 : 14.4;
      T.set(x, tall ? 2.7 : 2.55, -2.4 + p.z * 0.18);
      P.set(x * 0.94, 6.1 + this.cam.tilt * 9, -2.4 + back + p.z * 0.18);
      const [sx, sz] = [P.x - T.x, P.z - T.z];
      const c = Math.cos(this.cam.swing);
      const s = Math.sin(this.cam.swing);
      P.x = T.x + sx * c + sz * s;
      P.z = T.z - sx * s + sz * c;
    }
    // Aim past the target, so it lands in the middle of whatever isn't covered
    const dist = P.distanceTo(T);
    const hh = Math.tan((cam.fov * Math.PI) / 360) * dist;
    const side = new THREE.Vector3().subVectors(T, P).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const shift = side.multiplyScalar((this.cover.right - this.cover.left) * hh * cam.aspect);
    shift.y = 0;
    P.add(shift);
    T.add(shift);
    const k = !this.cam.set || this.calm ? 1 : 1 - Math.exp(-dt * (this.open || this.hall ? 4.2 : 5));
    this.cam.set = true;
    this.cam.p.lerp(P, k);
    this.cam.t.lerp(T, k);
    // Upwards it's the lens that shifts, not the camera, which would end up under the floor
    this.cam.rise += (this.cover.bottom / 2 - this.cam.rise) * k;
    cam.setViewOffset(cam.aspect, 1, 0, this.cam.rise, cam.aspect, 1);
    cam.position.copy(this.cam.p);
    cam.lookAt(this.cam.t);
    cam.updateMatrixWorld();
    this.engine.light(this.hall ? p.x : 0, this.hall ? HALL_Z : 0);
    this.spots();
  }

  /** What's within reach, and which board we're at. */
  private spots() {
    const p = this.player.pos;
    if (this.hall) {
      const h = this.hall;
      const i = clamp(Math.round(p.x / GAP), 0, h.x.length - 1);
      if (i !== h.at) {
        h.at = i;
        this.ev.onBeat(i);
        h.pics.forEach((q) => Math.abs(q.i - i) < 3 && q.mesh.userData.load());
      }
      const out = p.x < -GAP * 0.55 || p.x > h.x[h.x.length - 1] + GAP * 0.6;
      const pic = !out && h.beats[i].images[0];
      const now = out ? "door" : pic ? `pic${i}` : null;
      if (now !== this.near) {
        this.near = now;
        if (out) this.controls.offer("spot", { label: "Back to the room", distance: 0, run: () => this.ev.onLeaveHall() });
        else if (pic) this.controls.offer("spot", { label: "Look closer", distance: 0, run: () => this.ev.onLook(pic) });
        else this.controls.withdraw("spot");
      }
      return;
    }
    if (this.open || this.route.length) {
      if (this.near) this.controls.withdraw("spot");
      this.near = null;
      return;
    }
    let best: Place | null = null;
    let most = REACH;
    for (const q of PLACES) {
      const d = Math.hypot(p.x - q.stand[0], p.z - q.stand[1]);
      if (d < most) [most, best] = [d, q];
    }
    if ((best?.id ?? null) === this.near) return;
    this.near = best?.id ?? null;
    if (!best) return this.controls.withdraw("spot");
    const { path, action } = best;
    this.controls.offer("spot", { label: action, distance: most, run: () => this.ev.onOpen(path) });
  }

  /** Once per held drawing: whatever moves by itself. */
  private tick(t: number) {
    const amp = this.calm ? 0 : 1;
    for (const w of this.words) {
      const lit = this.hover === w.path || (!!this.near && PLACES.find((q) => q.id === this.near)?.path === w.path);
      w.letters.forEach((m, i) => {
        m.position.y = Math.sin(t * 1.5 + i * 0.9) * 0.09 * w.size * amp + (lit ? 0.16 * w.size : 0);
        m.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.035 * amp;
        m.rotation.y = Math.sin(t * 0.8 + i) * 0.12 * amp;
      });
    }
    for (const o of this.loose) {
      const on = this.near === o.id || this.open?.id === o.id || (!!this.hover && PLACES.find((q) => q.id === o.id)?.path === this.hover);
      o.lift += ((on ? 1 : 0) - o.lift) * 0.3;
      if (o.spin) {
        o.mesh.rotation.y = t * 0.7 * amp + 0.5;
        o.mesh.position.y = o.y + Math.sin(t * 1.6) * 0.07 * amp + o.lift * 0.25;
      } else o.mesh.rotation.z = Math.sin(t * (1.2 + o.lift)) * (0.025 + o.lift * 0.05) * amp;
    }
  }

  // ---------- The burst: the engine's way of turning a page

  private burstAt(at: THREE.Vector3, to: 0 | 1) {
    if (this.engine.world === to) return;
    const v = at.clone().project(this.engine.cam);
    this.engine.age = 99;
    this.engine.burst(clamp(v.x, -0.9, 0.9), clamp(v.y, -0.9, 0.9), []);
  }
  /** Arriving somewhere new: the impact beat, without swapping inks. */
  private flash() {
    this.engine.age = 99;
    if (this.engine.world === 1) this.engine.burst(0, 0, []);
    if (!this.calm) this.engine.age = 0;
  }

  // ---------- Pointing

  private pick(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.engine.cam);
    if (this.hall) {
      const hit = ray.intersectObjects(this.hall.pics.map((q) => q.mesh), false)[0];
      if (hit) return { src: hit.object.userData.src as string };
    } else {
      let best: (typeof this.hits)[number] | null = null;
      let far = Infinity;
      for (const h of this.hits) {
        const d = ray.intersectObject(h.box, false)[0]?.distance ?? Infinity;
        if (d < far) [far, best] = [d, h];
      }
      if (best) return { path: best.path, label: best.label };
    }
    const g = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return g ? { floor: [g.x, g.z] as [number, number] } : {};
  }

  private listen() {
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      this.canvas.addEventListener(k, f as EventListener);
      this.off.push(() => this.canvas.removeEventListener(k, f as EventListener));
    };
    on("pointerdown", (e) => {
      if (e.isPrimary && !e.button) this.down = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    on("pointerup", (e) => {
      const d = this.down;
      this.down = null;
      if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
      if (this.open && !this.hall) return this.ev.onOpen("/"); // tapping the room puts the page away
      const h: { src?: string; path?: string; floor?: [number, number] } = this.pick(e.clientX, e.clientY);
      if (h.src) this.ev.onLook(h.src);
      else if (h.path === "work") this.go(this.plan([0, 0.6]), () => (this.player.turn = 180));
      else if (h.path) this.ev.onOpen(h.path);
      else if (h.floor && this.world.field.height(h.floor[0], h.floor[1], 0) != null && !this.world.field.push(h.floor[0], h.floor[1], 0).hit) this.go(this.plan(h.floor), () => {});
    });
    on("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      const h: { src?: string; path?: string; label?: string } = this.open && !this.hall ? {} : this.pick(e.clientX, e.clientY);
      this.hover = h.path ?? null;
      this.canvas.style.cursor = h.path || h.src ? "pointer" : "";
      this.ev.onHover(h.label ?? null);
    });
    on("pointerleave", () => {
      this.hover = null;
      this.ev.onHover(null);
    });
  }
}

function wrap(text: string, n: number) {
  const out: string[] = [];
  for (const w of text.split(" ")) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= n) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
}
