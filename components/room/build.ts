import * as THREE from "three";
import { Batch, GLSL, Ink, PALETTE, Pen, uniforms, widthOf } from "@/lib/print";
import LETTERS from "./letters.json";
import { BOOKS } from "@/components/folio/books";
import { photos } from "@/data/about";

/* The engine is untyped JavaScript. */
/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * What the room is made of. Colours come in pairs, as the engine wants them:
 * how things are, and how they look after the print has burst.
 */
export const INKS: Record<string, [string, string]> = {
  ...PALETTE,
  wall: ["#3f9d60", "#4334d0"], // Playful's green
  wall2: ["#ff8fc1", "#8f3bea"],
  wall3: ["#7fb2ff", "#c81f9b"],
  skirting: ["#1f7a46", "#2a1fb8"],
  floor: ["#ffdf9e", "#ff7fb0"],
  inlay: ["#ffc46b", "#ff4f8b"],
  inlay2: ["#f0427e", "#ffe21f"],
  slab: ["#a06cf0", "#1b1070"],
  black: ["#1d1128", "#1b1070"],
  groq: ["#f5603f", "#ff2f7d"],
  phia: ["#7d9cff", "#16bcdc"],
  klarify: ["#f2a27e", "#ff8a3a"],
  latent: ["#c3a6ff", "#c81f9b"],
  lab: ["#ff8fc1", "#ffd83a"],
  folio: ["#ffe066", "#ffe21f"],
  about: ["#9fdcff", "#12d0e8"],
  paper: ["#f4efe3", "#fff3b8"],
};

type V3 = [number, number, number];

// ---------- Pictures

const pictureMaterial = (map: THREE.Texture | null, colour: string) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, uMap: { value: map }, uOn: { value: 0 }, uWait: { value: new THREE.Color(colour) }, uId: { value: 0.1 + Math.random() * 0.8 }, uCrop: { value: new THREE.Vector2(1, 1) } },
    vertexShader:
      GLSL.COMMON +
      `uniform vec2 uCrop;out vec2 vUv;out vec3 vN;out float vZ;
void main(){vUv=(uv-.5)*uCrop+.5;vec4 w=modelMatrix*vec4(position,1.);w.y+=hop(w.xyz);vN=mat3(modelMatrix)*normal;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader:
      GLSL.COMMON +
      `in vec2 vUv;in vec3 vN;in float vZ;uniform sampler2D uMap;uniform float uOn,uId;uniform vec3 uWait;
layout(location=0) out vec4 oCol;layout(location=1) out vec4 oGeo;
vec2 oct(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
void main(){oCol=vec4(mix(uWait,texture(uMap,vUv).rgb,uOn),1.);oGeo=vec4(oct(normalize(vN)),uId,vZ);}`,
  });

/** The site's own resized copy, so the room never downloads a full screenshot. */
const small = (src: string, w: number) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

/** A flat picture, filled with a colour until it has loaded, cropped to fit. */
export function picture(src: string, w: number, h: number, colour: string, px = 640): THREE.Mesh {
  const mat = pictureMaterial(blank(), colour);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.userData.noShadow = true;
  mesh.userData.load = () => {
    if (mesh.userData.asked) return;
    mesh.userData.asked = true;
    new THREE.TextureLoader().load(small(src, px), (t) => {
      if (mesh.userData.gone) return t.dispose();
      t.anisotropy = 4;
      const { width, height } = t.image as HTMLImageElement;
      const k = width / height / (w / h);
      mat.uniforms.uCrop.value.set(k > 1 ? 1 / k : 1, k > 1 ? 1 : k);
      mat.uniforms.uMap.value.dispose();
      mat.uniforms.uMap.value = t;
      mat.uniforms.uOn.value = 1;
    });
  };
  return mesh;
}

// ---------- Drawing helpers

/** Draw with the engine's pen and get one mesh back. */
export function draw(mat: any, f: (p: any, b: any) => void): THREE.Mesh {
  const b = new Batch();
  f(new Pen(new Ink(b), INKS, 11), b);
  return b.mesh(mat);
}

const look = (c: string, more = {}) => ({ c: INKS[c], id: 0.04 + Math.random() * 0.95, seed: 0.4, ...more });

/** Playful's colour plate: black words on a company's colour, cut to fit. */
export function plate(p: any, x: number, y: number, z: number, h: number, words: string, c: string, depth = 0.1) {
  const PAD = 26;
  const px = widthOf(words) + PAD * 2;
  const w = (px / 128) * h;
  const uv = p.back.sign(words);
  const mid = (uv[0] + uv[2]) / 2;
  const half = px / 2 / 2048;
  p.box(x, y, z, w, h, depth, c);
  p.face(x, y, z + depth / 2 + 0.006, w, h, c, { kind: 7, uv: [mid - half, uv[1], mid + half, uv[3]] });
  return w;
}

/** The site's eight-pointed star, lying flat or standing up. */
const starShape = (r: number) => {
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const k = i % 2 ? r * 0.62 : r;
    if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    else s.moveTo(k, 0);
  }
  return new THREE.ShapeGeometry(s);
};

const polar = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

// ---------- The shell of the room

export const ROOM = { w: 21, d: 13, back: -6.4, front: 6.6, h: 4.4 };

export function shell(mat: any) {
  const { w, back, front, h } = ROOM;
  const mid = (back + front) / 2;
  const d = front - back;
  return draw(mat, (p, b) => {
    // Floor, on a slab with a step along the open side
    p.box(0, -0.12, mid, w, 0.24, d, "floor", { id: 0.5 });
    p.box(0, -0.7, mid, w + 0.8, 0.92, d + 0.8, "slab");
    p.box(0, -0.35, front + 0.9, 7, 0.3, 1.1, "slab");
    // The star lattice from Playful's ground, laid as tiles
    const big = starShape(0.62);
    const wee = starShape(0.2);
    for (let i = -4; i <= 4; i++)
      for (let j = -2; j <= 3; j++) {
        const x = i * 2.1;
        const z = j * 2.1 - 0.4;
        b.at(big, x, 0.012, z, look("inlay", { id: 0.51 }), -Math.PI / 2, 0, 0);
        b.at(wee, x, 0.02, z, look((i + j) % 2 ? "wall" : "inlay2", { id: 0.52 }), -Math.PI / 2, 0, 0);
        if (i < 4 && j < 3) b.at(wee, x + 1.05, 0.012, z + 1.05, look("inlay", { id: 0.53 }), -Math.PI / 2, Math.PI / 8, 0);
      }
    // Three walls. The fourth is where we're standing
    p.box(0, h / 2, back - 0.15, w + 0.6, h, 0.3, "wall");
    p.box(-w / 2 - 0.15, h / 2, mid, 0.3, h, d, "wall2");
    p.box(w / 2 + 0.15, h / 2, mid, 0.3, h, d, "wall3");
    p.box(0, 0.16, back + 0.05, w, 0.32, 0.1, "skirting");
    p.box(-w / 2 + 0.05, 0.16, mid, 0.1, 0.32, d, "red");
    p.box(w / 2 - 0.05, 0.16, mid, 0.1, 0.32, d, "violet");
    // Truck-art band along the top, with the jhalar hanging off it
    const hue = ["groq", "yellow", "phia", "lab", "about", "klarify"];
    p.box(0, h + 0.14, back - 0.1, w + 0.8, 0.28, 0.5, "black");
    for (let i = 0; i <= 40; i++) {
      const x = -10 + i * 0.5;
      const c = hue[i % hue.length];
      p.ball(x, h + 0.14, back + 0.16, 0.055, 0.055, 0.03, "paper", { id: 0.61 });
      const drop = 0.24 + (i % 3) * 0.12;
      p.tube([x, h, back + 0.12], [x, h - drop, back + 0.12], 0.014, "black", { id: 0.6, seg: 5 });
      if (i % 3 === 1) p.prism(x, h - drop - 0.14, back + 0.12, [[0, 0.17], [0.11, 0], [0, -0.17], [-0.11, 0]], 0.05, c);
      else p.ball(x, h - drop - 0.1, back + 0.12, 0.085, 0.125, 0.05, c);
    }
    for (const s of [-1, 1]) p.box(s * (w / 2 + 0.1), h + 0.14, mid, 0.5, 0.28, d + 0.3, "black");
  });
}

// ---------- Letters

/** One extruded letter from the title face, standing on y = 0 and centred on x. */
export function letter(mat: any, ch: string, size: number, c: string, depth = 0.42) {
  const g = (LETTERS as any)[ch];
  const b = new Batch();
  const o = look(c);
  const side = look("black", { id: 0.31 });
  for (const s of g.shapes) {
    const shape = new THREE.Shape(s.outline.map(([x, y]: number[]) => new THREE.Vector2((x - g.w / 2) * size, y * size)));
    shape.holes = s.holes.map((h: number[][]) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2((x - g.w / 2) * size, y * size))));
    const front = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
    const back = new THREE.ExtrudeGeometry(shape, { depth: depth - 0.1, bevelEnabled: false });
    b.at(front, 0, 0, depth / 2 - 0.1, o);
    b.at(back, 0, 0, -depth / 2, side);
  }
  return b.mesh(mat) as THREE.Mesh;
}

/** A word hung in the air. Each letter bobs on its own. */
export function word(mat: any, text: string, size: number, colours: string[], at: V3, turn = 0) {
  const group = new THREE.Group();
  const total = [...text].reduce((n, ch) => n + (LETTERS as any)[ch].w * size * 1.02, 0);
  let x = -total / 2;
  const letters: THREE.Mesh[] = [];
  [...text].forEach((ch, i) => {
    const w = (LETTERS as any)[ch].w * size * 1.02;
    const m = letter(mat, ch, size, colours[i % colours.length]);
    m.position.x = x + w / 2;
    m.userData.at = i;
    x += w;
    letters.push(m);
    group.add(m);
  });
  group.position.set(...at);
  group.rotation.y = (turn * Math.PI) / 180;
  return { group, letters, width: total, size };
}

// ---------- Artifacts. Each stands on its own plinth, drawn round its own centre, facing +z.

const plinth = (p: any, name: string, c: string) => {
  p.box(0, 0.4, 0, 2.5, 0.8, 1.7, "paper");
  p.box(0, 0.84, 0, 2.7, 0.1, 1.9, "black");
  plate(p, 0, 0.42, 0.9, 0.42, name, c, 0.08);
};

/** Groq makes chips: a big one, on its board. */
export const groq = {
  still: (mat: any) => draw(mat, (p) => plinth(p, "Groq", "groq")),
  loose: (mat: any) =>
    draw(mat, (p) => {
      p.box(0, 0, 0, 1.7, 0.2, 1.7, "black");
      p.box(0, 0.13, 0, 1.15, 0.1, 1.15, "groq");
      p.box(0, 0.2, 0, 0.62, 0.06, 0.62, "yellow");
      for (let i = 0; i < 7; i++)
        for (const t of [0, 90, 180, 270]) p.in(0, 0, 0, t, (q: any) => q.box(-0.66 + i * 0.22, -0.02, 0.95, 0.1, 0.08, 0.26, "yellow", { id: 0.2 }));
      for (const [x, z] of [[-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7]]) p.tube([x, 0.1, z], [x, 0.17, z], 0.05, "paper", { seg: 10 });
    }),
};

/** Phia is about clothes: a rail of them. */
export const phia = {
  still: (mat: any) => draw(mat, (p) => plinth(p, "Phia", "phia")),
  loose: (mat: any) =>
    draw(mat, (p) => {
      for (const x of [-1.05, 1.05]) {
        p.tube([x, -0.75, 0], [x, 0.95, 0], 0.045, "black");
        p.box(x, -0.75, 0, 0.1, 0.07, 0.9, "black");
      }
      p.tube([-1.15, 0.95, 0], [1.15, 0.95, 0], 0.045, "black");
      ["phia", "yellow", "groq", "paper", "lab"].forEach((c, i) => {
        const x = -0.78 + i * 0.39;
        const long = i % 2 === 0;
        p.tube([x, 0.95, 0], [x, 0.78, 0], 0.016, "black", { seg: 5 });
        // A top or a dress, turned three-quarters so each one reads
        p.in(x, 0, 0, 52, (q: any) => {
          const l = long ? -0.55 : -0.2;
          const f = long ? 0.42 : 0.3;
          q.prism(0, 0, 0, [[-0.12, 0.78], [0.12, 0.78], [0.42, 0.62], [0.36, 0.38], [0.25, 0.44], [0.22, 0.1], [f, l], [-f, l], [-0.22, 0.1], [-0.25, 0.44], [-0.36, 0.38], [-0.42, 0.62]], 0.12, c);
          if (i === 1 || i === 3) q.box(0, 0.12, 0.07, 0.42, 0.09, 0.03, i === 1 ? "groq" : "phia");
        });
      });
    }),
};

/** Klarify's mark is a terracotta pot. Bloomy, its assistant, is what grew. */
export const klarify = {
  still: (mat: any) =>
    draw(mat, (p) => {
      plinth(p, "Klarify", "klarify");
      p.tube([0, 0.89, 0], [0, 1.55, 0], 0.4, "klarify", { r2: 0.58, seg: 16 });
      p.tube([0, 1.5, 0], [0, 1.7, 0], 0.66, "klarify", { seg: 16 });
      p.tube([0, 1.68, 0], [0, 1.72, 0], 0.56, "wood", { seg: 16 });
    }),
  loose: (mat: any) =>
    draw(mat, (p) => {
      p.tube([0, 0, 0], [0.05, 1, 0], 0.055, "leaf", { r2: 0.045 });
      for (const s of [-1, 1]) p.prism(s * 0.34, 0.42, 0.02, [[-0.32, -0.12 * s], [-0.1, 0.16], [0.24, 0.2], [0.34, 0.06 * s], [0.06, -0.14]], 0.05, "leaf2");
      for (let i = 0; i < 8; i++) {
        const [x, y] = polar((i * Math.PI) / 4, 0.36);
        p.ball(0.05 + x, 1.2 + y, 0.02, 0.19, 0.19, 0.08, i % 2 ? "paper" : "lab");
      }
      p.ball(0.05, 1.2, 0.08, 0.25, 0.25, 0.12, "yellow");
      for (const s of [-1, 1]) p.ball(0.05 + s * 0.085, 1.25, 0.19, 0.028, 0.045, 0.02, "black");
      for (const s of [-1, 1]) p.tube([0.05, 1.1, 0.2], [0.05 + s * 0.09, 1.145, 0.19], 0.014, "black", { seg: 5 });
    }),
};

/** The bench: glassware, and whatever is half finished. */
export const lab = {
  still: (mat: any) =>
    draw(mat, (p) => {
      p.box(0, 0.98, 0, 3.6, 0.12, 1.2, "paper");
      for (const x of [-1.6, 1.6]) for (const z of [-0.45, 0.45]) p.box(x, 0.46, z, 0.12, 0.92, 0.12, "black");
      p.box(0, 0.35, 0, 3.3, 0.08, 1, "lab");
      plate(p, 0, 0.72, 0.62, 0.34, "Lab", "lab", 0.06);
      // A stand, a rack of tubes, a half-built star
      p.tube([-1.3, 1.04, -0.2], [-1.3, 2, -0.2], 0.035, "black");
      p.box(-1.3, 1.07, -0.1, 0.5, 0.05, 0.5, "black");
      p.tube([-1.3, 1.75, -0.2], [-1, 1.75, 0], 0.025, "black");
      ["groq", "yellow", "phia", "leaf"].forEach((c, i) => {
        p.tube([0.75 + i * 0.22, 1.1, 0.1], [0.75 + i * 0.22, 1.55, 0.1], 0.07, c, { seg: 10 });
        p.tube([0.75 + i * 0.22, 1.55, 0.1], [0.75 + i * 0.22, 1.66, 0.1], 0.08, "paper", { seg: 10 });
      });
      p.box(1.08, 1.28, 0.1, 1, 0.06, 0.24, "wood");
    }),
  loose: (mat: any) =>
    draw(mat, (p) => {
      // A flask, on the boil
      p.tube([0, 0, 0], [0, 0.5, 0], 0.42, "about", { r2: 0.13, seg: 16 });
      p.tube([0, 0.5, 0], [0, 0.78, 0], 0.13, "about", { seg: 12 });
      p.tube([0, 0.76, 0], [0, 0.83, 0], 0.17, "paper", { seg: 12 });
      p.tube([0, 0.02, 0], [0, 0.26, 0], 0.425, "lab", { r2: 0.29, seg: 16 });
      ([[0.05, 1, 0.09], [-0.08, 1.2, 0.07], [0.1, 1.38, 0.11], [-0.02, 1.62, 0.06]] as V3[]).forEach(([x, y, r], i) => p.ball(x, y, 0, r, r, r, i % 2 ? "yellow" : "lab"));
    }),
};

/** Folio is a bookshelf, so it's a bookshelf: real spines, in the app's own colours. */
export const folio = {
  still: (mat: any) =>
    draw(mat, (p) => {
      p.box(0, 1.7, -0.32, 3, 3.4, 0.08, "wood");
      for (const x of [-1.5, 1.5]) p.box(x, 1.7, 0, 0.12, 3.4, 0.72, "wood");
      for (const y of [0.08, 0.92, 1.84, 2.76, 3.4]) p.box(0, y, 0, 3, 0.1, 0.72, "wood");
      plate(p, 0, 0.5, 0.38, 0.4, "Folio", "folio", 0.06);
      let k = 0;
      for (const y of [0.97, 1.89, 2.81]) {
        let x = -1.38;
        while (k < BOOKS.length) {
          const book = BOOKS[k];
          const w = book.w * 0.0056;
          if (x + w > 1.36) break;
          const h = book.h * (y > 2.5 ? 0.0029 : 0.0043);
          const name = `book${k}`;
          INKS[name] = [book.flat.bg, book.flat.accent];
          p.box(x + w / 2, y + h / 2, 0.06, w - 0.012, h, 0.46, name);
          INKS[`${name}i`] = [book.flat.ink, book.flat.ink];
          p.box(x + w / 2, y + h * 0.78, 0.295, w * 0.5, h * 0.05, 0.012, `${name}i`);
          p.box(x + w / 2, y + h * 0.2, 0.295, w * 0.5, h * 0.03, 0.012, `${name}i`);
          x += w;
          k++;
        }
      }
    }),
};

/** Off hours: a table with a pot, a camera and a game on it, and somewhere to sit. */
export const about = {
  still: (mat: any) =>
    draw(mat, (p) => {
      // Table
      p.tube([0, 0.78, 0], [0, 0.88, 0], 0.95, "paper", { seg: 22 });
      p.tube([0, 0, 0], [0, 0.8, 0], 0.1, "black");
      p.tube([0, 0, 0], [0, 0.07, 0], 0.5, "black", { seg: 18 });
      // Board game
      p.box(0.05, 0.92, 0.4, 0.66, 0.05, 0.66, "wall");
      ["groq", "yellow", "phia", "lab"].forEach((c, i) => {
        const x = -0.1 + (i % 2) * 0.28;
        const z = 0.24 + (i >> 1) * 0.3;
        p.tube([x, 0.94, z], [x, 1.08, z], 0.07, c, { r2: 0.02, seg: 10 });
        p.ball(x, 1.11, z, 0.045, 0.045, 0.045, c);
      });
      // Camera
      p.box(0.5, 1.02, -0.3, 0.42, 0.28, 0.18, "black");
      p.box(0.5, 1.18, -0.3, 0.16, 0.08, 0.14, "paper");
      p.tube([0.5, 1.02, -0.22], [0.5, 1.02, -0.02], 0.11, "violet", { seg: 14 });
      // Pot on the go
      p.tube([-0.45, 0.88, -0.25], [-0.45, 1.16, -0.25], 0.27, "groq", { seg: 18 });
      p.tube([-0.45, 1.16, -0.25], [-0.45, 1.2, -0.25], 0.3, "paper", { seg: 18 });
      p.ball(-0.45, 1.24, -0.25, 0.05, 0.05, 0.05, "black");
      // Armchair, turned towards the table
      p.in(-0.2, 0, 2.3, 200, (q: any) => {
        q.box(0, 0.35, 0, 1.25, 0.4, 1.05, "klarify");
        q.box(0, 0.62, 0.05, 0.95, 0.18, 0.9, "yellow");
        q.box(0, 0.85, -0.48, 1.25, 1.1, 0.24, "klarify");
        for (const s of [-1, 1]) q.box(s * 0.6, 0.6, 0.02, 0.24, 0.62, 1.02, "klarify");
      });
    }),
};

/** The About page's polaroids, pinned to the wall at the same tilts. */
export function polaroids(mat: any) {
  const g = new THREE.Group();
  const TILTS = [-2.4, 1.6, -1.1, 2.2];
  photos.forEach((ph, i) => {
    const one = new THREE.Group();
    one.add(draw(mat, (p) => {
      p.box(0, 0, 0, 1.3, 1.52, 0.04, "paper");
      p.ball(0, 0.72, 0.05, 0.05, 0.05, 0.05, "red");
    }));
    const pic = picture(ph.src, 1.1, 1.1, "#2a2622", 640);
    pic.position.set(0, 0.11, 0.03);
    pic.userData.load();
    one.add(pic);
    one.position.set((i % 2 ? 0.8 : -0.8), i < 2 ? 0.9 : -0.8, 0);
    one.rotation.z = (TILTS[i % 4] * 1.6 * Math.PI) / 180;
    g.add(one);
  });
  return g;
}

/** A framed picture, for the wall behind each project and for the hall. */
export function framed(mat: any, src: string, w: number, h: number, c: string, colour: string, px: number) {
  const g = new THREE.Group();
  g.add(draw(mat, (p) => {
    p.box(0, 0, -0.05, w + 0.28, h + 0.28, 0.1, c);
    p.box(0, 0, -0.02, w + 0.08, h + 0.08, 0.1, "black");
  }));
  const pic = picture(src, w, h, colour, px);
  pic.position.z = 0.045;
  g.add(pic);
  return { group: g, pic };
}
