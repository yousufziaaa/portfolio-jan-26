// A body without a mind: the player, and anyone else in the world. Posed in code on held drawings, carried smoothly between.
// The whole body is one mesh with sixteen stiff parts (two of them bend skirts and coats), so a person costs one draw call,
// and people who look the same share one shape. A scarf with loose ends is a second, tiny mesh.
import * as THREE from 'three';
import { Batch } from '../engine/kit.js';
import { PALETTE as P } from '../world/palette.js';
import { gait, ease, clamp, wrap } from './controls.js';
import { DEFAULT, CLOTH, HAIR, SKIN, clean } from './look.js';

const THIGH = .415, SHIN = .4, UPPER = .28, LOWER = .27, HIP = .92, LEG = THIGH + SHIN - .006, TAU = Math.PI * 2, FAR = 38;
const BONES = { hips: 0, chest: 1, head: 2, eyes: 3, arms: [[4, 5], [6, 7]], legs: [[8, 9, 10], [11, 12, 13]], cloth: [14, 15] };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), T = V(), T2 = V(), D = V(), POLE = V(), M = new THREE.Matrix4(), HANG = new THREE.Object3D();
const mix = (a, b, k) => a + (b - a) * k, frac = v => v - Math.floor(v), smooth = v => (v = clamp(v, 0, 1), v * v * (3 - 2 * v));
const big = new THREE.SphereGeometry(1, 14, 10), mid = new THREE.SphereGeometry(1, 10, 7), wee = new THREE.SphereGeometry(1, 7, 5), dome = new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, 1.65);
const shapes = new Map(), shape = (k, make) => { if (!shapes.has(k)) shapes.set(k, make()); return shapes.get(k); };
const cyl = (top, low, h, open = false, n = 14) => shape(['c', top, low, h, open, n].join(), () => new THREE.CylinderGeometry(top, low, h, n, 1, open));
const ring = (r, t, n = 16, arc = TAU, m = 6) => shape(['r', r, t, n, arc, m].join(), () => new THREE.TorusGeometry(r, t, m, n, arc));
// The joint between a and b, bent toward pole
function joint(a, b, l1, l2, pole, out) {
  D.subVectors(b, a); const L = clamp(D.length(), .05, l1 + l2 - .002), c = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); D.normalize();
  T.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); return out.copy(a).addScaledVector(D, c).addScaledVector(T, h);
}
const bone = (m, a, b) => { m.position.copy(a); m.quaternion.setFromUnitVectors(DOWN, D.subVectors(b, a).normalize()); };

// ---- Material: the world's own, taught to follow a skeleton. Any use of modelMatrix in it gains the part's own movement ----
const mats = new WeakMap();
function bodyMaterial(mat) {
  if (!mats.has(mat)) mats.set(mat, new THREE.ShaderMaterial({ glslVersion: mat.glslVersion, uniforms: mat.uniforms, side: mat.side, fragmentShader: mat.fragmentShader,
    vertexShader: `#include <skinning_pars_vertex>\nmat4 part(){return skinWeight.x*getBoneMatrix(skinIndex.x)+skinWeight.y*getBoneMatrix(skinIndex.y)+skinWeight.z*getBoneMatrix(skinIndex.z);}\n#define modelMatrix (modelMatrix*part())\n${mat.vertexShader}` }));
  return mats.get(mat);
}
// Just enough skeleton for the renderer: sixteen matrices in one small texture
class Bones {
  constructor() { this.m = new Float32Array(256); this.boneTexture = new THREE.DataTexture(this.m, 8, 8, THREE.RGBAFormat, THREE.FloatType); for (let i = 0; i < 16; i++) M.identity().toArray(this.m, i * 16); this.sent(); }
  set(i, m) { m.toArray(this.m, i * 16); } sent() { this.boneTexture.needsUpdate = true; } update() {} computeBoneTexture() {} dispose() { this.boneTexture.dispose(); }
}

// ---- Shape ----
const BUILD = { slim: { t: .9, m: .87, z: .92, h: .92, a: .87 }, medium: { t: 1, m: 1, z: 1, h: 1, a: 1 }, broad: { t: 1.17, m: 1.04, z: 1.07, h: 1.03, a: 1.12 }, full: { t: 1.05, m: 1.12, z: 1.1, h: 1.2, a: 1.13 }, round: { t: 1.12, m: 1.3, z: 1.28, h: 1.2, a: 1.1 } };
const paler = (a, k) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), [255, 248, 236][(i - 1) / 2], k)).toString(16).padStart(2, '0')).join('');
const pale = (pair, k = .5) => pair.map(c => paler(c, k)), LIGHT = ['white', 'sand', 'yellow'], contrast = name => LIGHT.includes(name) ? CLOTH.indigo : P.white;
// The colours of what people give you, before and after a burst
const GIFT = { towel: P.white, stripe: P.teal, mitts: P.red, bag: ['#c9793f', '#d1409a'], flap: ['#7d3f34', '#5f2184'], jacket: P.orange, lining: P.trim, glow: P.lime };
class Body extends Batch {
  constructor() { super(); this.skin = []; this.heft = []; }
  part(i, f) { const from = this.n; f(this); for (let k = from; k < this.n; k++) { this.skin.push(i, 0, 0, 0); this.heft.push(1, 0, 0, 0); } return this; }
  // Hanging cloth, from rows of [y, half width, half depth] below the waist. Lower down it follows whichever leg is nearer.
  // arc is the part of the circle it covers, in turns from the front; n is how many pieces round.
  drape(rows, o, arc = [0, 1], n = 18) {
    const d = this.d, a = new THREE.Color(o.c[0]).toArray(), b = new THREE.Color(o.c[1]).toArray(), at = this.n;
    rows.forEach(([y, rx, rz], j) => { const [y2, r2] = rows[Math.min(j + 1, rows.length - 1)], [y1, r1] = rows[Math.max(j - 1, 0)], up = (r2 - r1) / Math.max(.01, y1 - y2);
      for (let i = 0; i <= n; i++) { const q = mix(arc[0], arc[1], i / n) * TAU, s = Math.sin(q), c = Math.cos(q), w = smooth((.06 - y) / .32), side = smooth(s * rx / .16 + .5);
        d.position.push(s * rx, y, c * rz); T.set(s / rx, 0, c / rz).normalize(); T.y = up; T.normalize(); d.normal.push(T.x, T.y, T.z); d.uv.push(i / n * 6, j / rows.length); d.colA.push(...a); d.colB.push(...b); d.fx.push(o.kind || 0, 0, o.seed ?? .4, o.id);
        this.skin.push(BONES.hips, ...BONES.cloth, 0); this.heft.push(1 - w, w * side, w * (1 - side), 0); } });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const k = at + j * (n + 1) + i, l = k + n + 1; this.i.push(k, l, k + 1, k + 1, l, l + 1); }
    this.n += rows.length * (n + 1);
  }
  geometry() {
    const g = this.mesh(null).geometry; g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.skin), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(this.heft), 4)); return g;
  }
}

function build(k) {
  const b = new Body(), B = BUILD[k.build], skin = SKIN[k.skin], hairC = HAIR[k.hairColour], cover = CLOTH[k.cover], top = CLOTH[k.topColour], low = CLOTH[k.bottomColour], shoe = CLOTH[k.shoesColour], trim = contrast(k.topColour);
  const o = (c, id, more) => ({ c, id, seed: .4, ...more }), ink = ['#2a0b4a', '#140a52'], dark = P.dark, both = [1, -1], A = B.a;
  const rt = .185 * B.t, rm = .215 * B.m, dz = .74 * B.z / B.t, back = rm * dz - .159, out = y => mix(rm - .215 * .74 / dz, rt - .185 * .74 / dz, clamp((y - .01) / .4, 0, 1)) * dz + (k.build === 'round' && y < .26 ? .016 : 0);   // how much further out the chest is than a medium one
  const long = k.top === 'coat' || k.top === 'tunic', skirt = k.bottom === 'skirt' || k.bottom === 'maxi', bare = k.bottom === 'shorts' || skirt, short = k.top === 'tee';

  // Hips and anything that hangs from them
  b.part(BONES.hips, () => { const c = o(low, .1106); b.at(cyl(.15 * Math.max(B.h, B.m * .95), .165 * B.h, .2), 0, 0, 0, c, 0, 0, 0, 1, 1, .8 * Math.max(1, B.z * .92)); b.at(mid, 0, -.08, 0, c, 0, 0, 0, .165 * B.h, .09, .13 * Math.max(1, B.z * .95)); });
  const hw = .165 * B.h, hd = .137 * Math.max(1, B.z * .97);
  const layers = [[[.12, rm, rm * dz], [-.05, hw, hd], [-.6, hw, hd]]], hang = (rows, c) => { layers.push(rows); b.drape(rows, c); };   // everything round the hips, so that a gift can go over it
  if (skirt) { const l = k.bottom === 'maxi' ? .7 : .43, f = k.bottom === 'maxi' ? .1 : .105; hang([[.07, .152 * Math.max(B.h, B.m * .97), .125 * Math.max(1, B.z)], [-.06, hw + .025, hd + .025], [-.2, hw + .055, hd + .055], [-l * .72, hw + f * .85, hd + f * .85], [-l, hw + f + .015, hd + f + .015]], o(low, .1106)); if (k.bottom === 'maxi') b.drape([[-l, hw + f + .017, hd + f + .017], [-l - .045, hw + f + .024, hd + f + .024]], o(pale(low), .12)); }
  if (long) { const l = k.top === 'coat' ? .5 : .4, f = skirt ? .075 : .045, w = Math.max(hw + .02, rm - .005), d = Math.max(hd + .03, rm * .75 * B.z / Math.min(1.1, B.m)); hang([[.1, w, d], [-.08, w + .01, d + .012], [-.24, w + f * .7, d + f * .7], [-l, w + f + .02, d + f + .02]], o(top, .2)); b.drape([[-l, w + f + .022, d + f + .022], [-l - .035, w + f + .027, d + f + .027]], o(trim, .22)); }
  // Half width and half depth of whatever they wear, at a height below the waist
  const round = (y, more = 0) => layers.reduce((most, rows) => { let i = rows.findIndex(r => r[0] <= y); if (i < 0) return most; i = Math.max(1, i); const [a, b] = [rows[i - 1], rows[i]], q = clamp((a[0] - y) / (a[0] - b[0]), 0, 1); return [1, 2].map(j => Math.max(most[j - 1], mix(a[j], b[j], q) + more)); }, [0, 0]);
  if (k.waist === 'on') { const c = GIFT.jacket, row = (y, more) => [y, ...round(y, more)], [w, d] = round(.06, .02);
    b.drape([row(.03, .016), row(-.04, .035), row(-.18, .05), row(-.36, .07)], o(c, .3), [.2, .8]); b.drape([row(-.36, .073), row(-.4, .078)], o(GIFT.lining, .32), [.2, .8]);   // the back of it, then its hem
    b.part(BONES.hips, () => { b.at(cyl(w, w, .075, true, 18), 0, .055, 0, o(c, .31), 0, 0, 0, 1, 1, d / w); b.at(wee, 0, .05, d + .012, o(GIFT.lining, .33), 0, 0, 0, .05, .045, .035); });
    for (const s of both) { const arc = [s * .02, s * .085]; b.drape([row(.05, .03), row(-.1, .045), row(-.24, .055)], o(c, .34 + s * .005), arc, 3); b.drape([row(-.24, .058), row(-.29, .06)], o(GIFT.lining, .32), arc, 3); } }
  if (k.bag === 'on') { const z = -round(-.26, k.waist === 'on' ? .1 : .02)[1] - .05; b.part(BONES.hips, () => { const c = o(GIFT.bag, .44); b.box(.07, -.17, z, .29, .21, .1, c); b.box(.07, -.125, z - .015, .3, .13, .1, o(GIFT.flap, .46)); for (const x of [-.01, .15]) b.box(x, -.18, z - .07, .03, .07, .02, o(P.yellow, .48)); }); }

  b.part(BONES.chest, () => {
    const c = o(top, .2), t = o(trim, .22), f = (x, y, w, h, d, col, rx = -.05, z = .155) => b.box(x, y, z + out(y), w, h, d, col, rx);
    b.at(cyl(rt, rm, .4), 0, .21, 0, c, 0, 0, 0, 1, 1, dz); b.at(big, 0, .405, 0, c, 0, 0, 0, .215 * B.t, .1, .145 * B.z);
    if (k.build === 'round') b.at(big, 0, .12, .03, c, 0, 0, 0, rm * .98, .17, rm * .74);
    if (k.top === 'jacket') { b.at(cyl(rm + .005, rm, .06), 0, .01, 0, t, 0, 0, 0, 1, 1, .76 * B.z / B.t); f(0, .2, .02, .32, .02, o(trim, .23)); }
    if (k.top === 'tee') b.at(ring(.075, .016, 14), 0, .478, .01, t, Math.PI / 2 - .1);
    if (k.top === 'stripes') for (const y of [.05, .15, .25, .34]) { const r = mix(rm, rt, clamp((y - .01) / .4, 0, 1)) + .005; b.at(cyl(r - .001, r + .002, .05), 0, y, 0, t, 0, 0, 0, 1, 1, dz); }
    if (k.top === 'hoodie') { const p = o(pale(top, .18), .24); b.at(cyl(rm + .006, rm - .006, .07), 0, .015, 0, p, 0, 0, 0, 1, 1, .77 * B.z / B.t); f(0, .1, .2, .12, .03, p, -.05, .146); b.at(ring(.1, .045, 14), 0, .47, -.02, o(top, .25), Math.PI / 2 - .35); b.at(mid, 0, .42, -.12 - back * .5, o(top, .25), 0, 0, 0, .12, .09, .06); for (const s of both) f(s * .04, .36, .013, .15, .016, t, -.12, .152); }
    if (k.top === 'shirt') { f(0, .21, .045, .38, .014, o(pale(top, .3), .23)); for (const y of [.08, .18, .28]) f(0, y, .016, .016, .03, o(ink, .27)); for (const s of both) b.box(s * .052, .465, .095 + out(.4), .085, .05, .03, t, -.5, s * .5, s * -.5); b.box(-.1 * B.t, .3, .146 + out(.3), .07, .07, .014, o(pale(top, .3), .28), -.1); }
    if (k.top === 'coat') { f(0, .2, .02, .4, .016, o(ink, .23)); for (const y of [.06, .18, .3]) for (const s of both) f(s * .055, y, .026, .026, .024, t); for (const s of both) b.box(s * .075, .4, .135 + out(.4), .07, .16, .03, o(pale(top, .2), .24), -.25, s * .35, s * .35); }
    if (k.top === 'tunic') { b.at(ring(.078, .015, 14), 0, .478, .01, t, Math.PI / 2 - .1); f(0, .36, .05, .2, .014, t, -.12, .15); for (const y of [.3, .36]) f(0, y, .014, .014, .03, o(ink, .27), -.1, .15); }
    if (k.backpack !== 'none') { const pack = o(CLOTH[k.backpack], .5), flap = o(k.backpack === 'yellow' ? P.orange : pale(CLOTH[k.backpack], .28), .52), roll = o(k.backpack === 'rose' ? P.teal : P.rose, .6), strap = o(k.backpack === 'midnight' ? P.lilac : dark, .25), z = -back;
      for (const s of both) { f(s * .115 * B.t, .3, .05, .24, .03, strap, -.1, .137); b.box(s * .115 * B.t, .47, .02, .05, .03, .24 * B.z, strap, .1); f(s * .115 * B.t, .24, .06, .035, .02, pack, -.1, .158); }
      b.box(0, .22, z - .265, .33, .4, .2, pack); b.box(0, .43, z - .262, .35, .09, .24, flap, .12); b.box(0, .13, z - .385, .24, .19, .06, { ...flap, id: .54 }); b.box(0, .2, z - .42, .25, .03, .02, { ...strap, id: .55 });
      b.at(cyl(.032, .032, .02, false, 10), .07, .11, z - .42, o(P.red, .57), Math.PI / 2); for (const s of both) b.box(s * .09, .36, z - .37, .035, .14, .02, { ...strap, id: .55 });
      b.tube([-.21, -.05, z - .27], [.21, -.05, z - .27], .075, roll, .075, 12); for (const s of both) b.tube([s * .11 - .02, -.05, z - .27], [s * .11 + .02, -.05, z - .27], .081, { ...strap, id: .61 }, .081, 12);
      b.tube([-.2, .04, z - .25], [-.2, .2, z - .25], .04, o(P.white, .63), .04, 8); b.tube([-.2, .2, z - .25], [-.2, .24, z - .25], .025, { ...roll, id: .64 }, .025, 8); }
    if (k.scarf !== 'none') { const s = o(CLOTH[k.scarf], .33); b.at(ring(.115, .06, 16, TAU, 8), 0, .49, .005, s, Math.PI / 2 - .12, 0, 0, 1, .95, 1); b.at(wee, .085, .485, -.085, { ...s, id: .34 }, 0, 0, 0, .06, .055, .055); }
  });

  // Presents worn on the chest. at(x, y) is how far out the front is just there; the back is the same the other way
  const girth = (x, y) => { const r = mix(rm, rt, clamp((y - .01) / .4, 0, 1)); return Math.max(.05, r * dz * Math.sqrt(Math.max(.05, 1 - (x / r) ** 2))) + (k.build === 'round' && y < .26 ? .03 : 0); };
  if (k.glow === 'on') b.part(BONES.chest, () => { const c = o(GIFT.glow, .36, { glow: .55 }), shine = o(P.white, .37, { glow: .9 }), y = .12, r = mix(rm, rt, .28) + .014, deep = dz * (k.build === 'round' ? 1.06 : 1) + .03, X = .068 * B.t;
    b.at(cyl(r, r + .002, .085, true, 18), 0, y, 0, c, 0, 0, 0, 1, 1, deep); b.at(cyl(r + .005, r + .007, .026, true, 18), 0, y, 0, shine, 0, 0, 0, 1, 1, deep);
    for (const s of both) for (const way of both) { const p = [[.14], [.26], [.38], [.47, .72]].map(([h, q = 1]) => [h, way * (girth(X, Math.min(h, .4)) * q + .016)]); p.push([.518, 0]);
      for (let i = 1; i < p.length; i++) { const [y0, z0] = p[i - 1], [y1, z1] = p[i], long = Math.hypot(y1 - y0, z1 - z0) + .012, tip = Math.atan2(z1 - z0, y1 - y0), up = i > 3; b.box(s * X, (y0 + y1) / 2, (z0 + z1) / 2, .07, long, .022, c, tip); b.box(s * X, (y0 + y1) / 2 + (up ? .008 : 0), (z0 + z1) / 2 + way * (up ? .005 : .008), .022, long, .022, shine, tip); } } });
  if (k.bag === 'on') b.part(BONES.chest, () => { const c = o(GIFT.flap, .46), out_ = k.glow === 'on' ? .05 : .024, line = way => [[-.13 * B.t, .47, .4], [-.1, .4, 1], [-.03, .28, 1], [.05, .15, 1], [.12, .03, 1], [.17, -.06, 1], ...(way < 0 ? [[.17, -.15, 1.05]] : [])].map(([x, y, q]) => [x, y, way * (girth(x, y) * q + out_)]);
    for (const way of both) { const p = [[-.13 * B.t, .507, 0], ...line(way)]; for (let i = 1; i < p.length; i++) b.tube(p[i - 1], p[i], .019, c, .019, 6); } });
  if (k.towel === 'on') b.part(BONES.chest, () => { const c = o(GIFT.towel, .38), line = o(GIFT.stripe, .39); b.at(ring(.142, .05, 18, TAU, 7), 0, .462, -.012, c, Math.PI / 2 - .16, 0, 0, 1.02 * Math.max(1, B.t), .95 * Math.max(1, B.z), .8);
    for (const s of both) { const x = s * .1 * Math.max(1, B.t), low = s > 0 ? .06 : .13, z = y => girth(Math.abs(x) * .8, Math.min(y, .4)) * (y > .4 ? .9 : 1) + (k.glow === 'on' ? .042 : .024), slab = (y0, y1, m, fat) => { const a = z(y0), e = z(y1); b.box(x, (y0 + y1) / 2, (a + e) / 2, .105 + fat, Math.hypot(y1 - y0, a - e) + .012, .03 + fat, m, Math.atan2(e - a, y1 - y0)); };
      slab(.33, .45, c, 0); slab(.22, .33, c, 0); slab(low, .22, c, 0); slab(low + .035, low + .06, line, .008); slab(low + .085, low + .1, line, .008); } });
  b.part(BONES.head, () => head(b, k, { o, skin, hairC, cover, ink, both }));
  const deep = +k.skin > 7;   // on deep skin the eyes get a little white round them, or they would vanish
  if (deep) b.part(BONES.head, () => { for (const s of both) b.at(wee, s * .054, .2, .1395, o(P.white, .735), 0, 0, 0, .026, .034, .011); });
  b.part(BONES.eyes, () => { for (const s of both) b.at(wee, s * .054, 0, deep ? .005 : 0, o(ink, .74), 0, 0, 0, .017, .027, .012); });

  both.forEach((s, i) => { const [a1, a2] = BONES.arms[i], [l1, l2, l3] = BONES.legs[i], sleeve = o(top, .81 + s * .01), arm = o(skin, .85), leg = o(low, .1106 + s * .0016), limb = (l, r, r2, c) => { b.at(cyl(r * A, r2 * A, l, true), 0, -l / 2, 0, c); b.at(mid, 0, 0, 0, c, 0, 0, 0, r * A, r * A, r * A); };
    b.part(a1, () => { limb(UPPER, short ? .058 : .068, short ? .05 : .06, short ? arm : sleeve); if (short) { b.at(cyl(.07 * A, .078 * A, .16), 0, -.075, 0, sleeve); b.at(mid, 0, 0, 0, sleeve, 0, 0, 0, .071 * A, .071 * A, .071 * A); } if (k.top === 'jacket' || k.top === 'stripes') b.at(cyl(.071 * A, .07 * A, .035), 0, -.15, 0, o(trim, .83)); if (k.top === 'stripes') b.at(cyl(.067 * A, .066 * A, .035), 0, -.24, 0, o(trim, .83));
      if (k.glow === 'on') { b.at(cyl(.079 * A, .078 * A, .05), 0, -.19, 0, o(GIFT.glow, .87, { glow: .55 })); b.at(cyl(.081 * A, .08 * A, .016), 0, -.19, 0, o(P.white, .88, { glow: .9 })); } });
    b.part(a2, () => { limb(LOWER - .03, short ? .05 : .06, short ? .04 : .052, short ? arm : sleeve); if (!short) b.at(cyl(.056 * A, .056 * A, .035), 0, -LOWER + .035, 0, k.top === 'hoodie' ? o(pale(top, .18), .84) : o(trim, .84)); if (k.top === 'stripes') b.at(cyl(.062 * A, .06 * A, .035), 0, -.1, 0, o(trim, .83));
      b.at(mid, 0, -LOWER - .02, .005, arm, 0, 0, 0, .038, .052, .042); b.at(wee, -s * .03, -LOWER - .005, .025, arm, 0, 0, 0, .015, .028, .015);
      if (k.mitts === 'on') { const m = o(GIFT.mitts, .87), r = Math.max(.052, .064 * A); b.at(mid, 0, -LOWER - .028, .005, m, 0, 0, 0, .054, .07, .056); b.at(wee, -s * .044, -LOWER - .008, .03, m, 0, 0, 0, .023, .04, .024); b.at(cyl(r, r * .96, .06), 0, -LOWER + .035, 0, o(P.white, .88)); } });
    // Legs: what they wear, then what the shoes leave to see
    const legSkin = o(skin, .9 + s * .002), sock = o(k.shoes === 'boots' ? shoe : P.white, .94), w = k.bottom === 'wide' ? 1.28 : k.bottom === 'slim' ? .88 : 1, boots = k.shoes === 'boots', sandals = k.shoes === 'sandals', noSock = sandals || k.shoes === 'slipons';
    b.part(l1, () => { if (bare) { limb(THIGH, .078, .062, legSkin); if (k.bottom === 'shorts') { b.at(cyl(.094 * A, .108 * A, .3, true), 0, -.15, 0, leg); b.at(mid, 0, 0, 0, leg, 0, 0, 0, .094 * A, .094 * A, .094 * A); b.at(cyl(.109 * A, .11 * A, .03), 0, -.3, 0, o(pale(low), .93)); } } else limb(THIGH, .092 * Math.max(1, w * .9), .078 * w, leg); });
    b.part(l2, () => { if (bare) { limb(.3, .061, .046, legSkin); b.at(cyl(.044, .04, .12), 0, -.35, 0, noSock ? legSkin : sock); }
      else { limb(k.bottom === 'trousers' ? .27 : .31, .078 * w, k.bottom === 'wide' ? .125 : k.bottom === 'slim' ? .054 : .083, leg); if (k.bottom === 'trousers') b.at(cyl(.088 * A, .088 * A, .045), 0, -.27, 0, o(k.bottomColour === 'indigo' ? P.lilac : pale(low), .93)); b.at(cyl(.042, .04, .14), 0, -.34, 0, noSock ? legSkin : sock); }
      if (boots) { const wide = k.bottom === 'trousers' || k.bottom === 'wide'; b.at(cyl(wide ? .06 : .07, .058, wide ? .14 : .2), 0, wide ? -.34 : -.31, 0, o(shoe, .96)); if (!wide) b.at(cyl(.073, .073, .03), 0, -.215, 0, o(pale(shoe), .97)); } });
    // The shoe turns about the ball of the foot
    b.part(l3, () => { const sole = o(boots ? dark : LIGHT.includes(k.shoesColour) && k.shoes !== 'trainers' ? P.wood : P.white, .95), up = o(shoe, .96); b.box(0, .022, -.03, .112, .044, .29, sole); b.at(wee, 0, .022, .115, sole, 0, 0, 0, .056, .022, .03);
      if (sandals) { const f = o(skin, .9 + s * .002); b.box(0, .062, -.045, .08, .05, .2, f); b.at(wee, 0, .058, .07, f, 0, 0, 0, .042, .03, .06); b.at(cyl(.042, .046, .1, false, 10), 0, .12, -.11, f); b.box(0, .082, .045, .096, .03, .045, up, .2); b.box(0, .1, -.05, .094, .028, .035, up, .3); b.at(cyl(.052, .052, .028, false, 10), 0, .13, -.11, up); }
      else { b.box(0, .07, -.055, .092, .07, .2, up); b.at(mid, 0, .05, .06, up, 0, 0, 0, .052, .05, .078); if (k.shoes !== 'slipons') { b.at(cyl(.053, .056, .1), 0, .125, -.11, up); b.box(0, .108, -.03, .05, .02, .09, { ...(boots ? o(pale(shoe), .97) : sole), id: .97 }, .45); } else b.at(cyl(.042, .046, .08, false, 10), 0, .13, -.11, o(skin, .9 + s * .002)); } });
  });
  return b.geometry();
}

function head(b, k, { o, skin, hairC, cover, ink, both }) {
  const y = .195, h = o(hairC, .72), c = o(cover, .72), c2 = o(pale(cover, .3), .73), face = o(skin, .7), feature = o(skin, .705), style = k.hair, ball = (g, x, yy, z, r, m, rx = 0, rz = 0) => b.at(g, x, y + yy, z, m, rx, 0, rz, ...r), ribbon = o(k.hairColour === 'rose' ? P.yellow : P.rose, .76);
  const brow = o(HAIR[{ white: 'silver', silver: 'espresso', honey: 'auburn', black: +k.skin > 8 ? 'espresso' : 'black' }[k.hairColour] || k.hairColour], .72);
  b.tube([0, -.05, 0], [0, .1, .005], .052, face, .052, 10); b.at(big, 0, y, .012, face, 0, 0, 0, .137, .162, .145); ball(wee, 0, -.025, .158, [.022, .024, .022], feature);
  for (const s of both) { if (style !== 'headscarf') ball(wee, s * .135, -.015, 0, [.025, .038, .028], feature); b.box(s * .056, y + .066, .139, .058, .014, .02, brow, -.2, s * .3, s * -.1); }
  // Beard first, then the smile over it
  const full = k.beard === 'full'; if (full || k.beard === 'short') { ball(mid, 0, full ? -.115 : -.1, full ? .055 : .058, full ? [.112, .1, .1] : [.1, .068, .09], h); for (const s of both) ball(wee, s * .112, -.055, .045, [.026, .075, .05], h); if (full) ball(mid, 0, -.175, .075, [.07, .065, .06], h); }
  if (k.beard !== 'none') for (const s of both) ball(wee, s * .025, -.046, .15, [.034, .013, .016], h, 0, s * -.25);
  const lip = full || k.beard === 'short'; if (lip) ball(wee, 0, -.075, .148, [.035, .014, .014], o(P.white, .745)); else b.at(ring(.034, .006, 10, 2, 5), .004, y - .052, .142, o(+k.skin > 7 ? P.white : ink, .745), .25, 0, -Math.PI / 2 - 1);

  const crown = (r = [.158, .17, .16], tilt = -.42, m = h) => b.at(dome, 0, y + .022, -.022, m, tilt, 0, 0, ...r), nape = (r = [.13, .13, .095]) => ball(mid, 0, -.03, -.075, r, h), fringe = () => { ball(mid, -.03, .135, .095, [.125, .05, .07], h, .5, .32); ball(wee, .085, .11, .09, [.07, .036, .055], h, .4, -.65); };
  if (style === 'buzz') crown([.144, .16, .15], -.38);
  if (style === 'short') { crown([.153, .168, .157], -.4); nape([.125, .1, .085]); ball(mid, 0, .15, .07, [.105, .04, .07], h, .45); for (const s of both) ball(wee, s * .132, .035, .035, [.018, .05, .035], h); }
  if (style === 'swept') { crown(); nape(); fringe(); ball(mid, .02, .185, .03, [.12, .045, .11], h, .1, -.18); }
  if (style === 'knot') { crown(); nape(); fringe(); ball(wee, -.092, .118, .097, [.062, .024, .058], ribbon, .5, .66); ball(mid, .015, .215, -.075, [.078, .07, .075], h, 0, .2); b.at(ring(.045, .016, 12), .01, y + .158, -.06, ribbon, Math.PI / 2 - .3); b.at(wee, .148, y - .062, 0, o(P.yellow, .75), 0, 0, 0, .016, .022, .016); }
  if (style === 'bob') { crown([.165, .175, .168]); ball(mid, 0, -.05, -.07, [.16, .16, .105], h); for (const s of both) ball(mid, s * .135, -.04, .01, [.042, .135, .085], h, 0, s * .06); ball(mid, 0, .128, .088, [.125, .045, .068], h, .5); }
  if (style === 'long') { crown([.163, .174, .166]); for (const s of both) ball(mid, s * .13, -.09, -.02, [.045, .19, .08], h, 0, s * .1); ball(mid, 0, -.12, -.095, [.155, .25, .085], h, .08); ball(mid, -.05, .13, .085, [.105, .042, .072], h, .5, .35); ball(wee, .08, .115, .085, [.07, .036, .06], h, .4, -.6); }
  if (style === 'ponytail') { crown(); nape([.128, .1, .085]); ball(mid, 0, .14, .08, [.115, .038, .066], h, .5); b.at(ring(.035, .016, 12), 0, y + .11, -.17, ribbon, .5); ball(mid, 0, .07, -.215, [.052, .075, .05], h, .35); ball(mid, .01, -.06, -.23, [.05, .115, .046], h, .1); ball(wee, .015, -.18, -.22, [.03, .07, .03], h, -.1); }
  if (style === 'braids') { crown(); nape(); for (const s of both) { ball(mid, s * .07, .13, .085, [.075, .036, .06], h, .5, s * -.45); for (let i = 0; i < 6; i++) ball(wee, s * (.14 + i * .006), -.05 - i * .052, -.01 + i * .008, [.036 - i * .002, .036, .034 - i * .002], { ...h, id: i % 2 ? .72 : .725 }); ball(wee, s * .177, -.365, .035, [.022, .04, .02], h); b.at(ring(.02, .012, 8, TAU, 5), s * .175, y - .335, .032, ribbon, Math.PI / 2); } }
  if (style === 'curly') { crown([.158, .172, .16], -.4); const at = [[0, .2, .05], [.09, .18, .06], [-.09, .185, .055], [.05, .15, .115], [-.05, .155, .118], [.12, .115, .075], [-.125, .11, .07], [0, .235, -.04], [.11, .18, -.05], [-.11, .185, -.045], [.155, .08, -.03], [-.155, .08, -.03], [.14, -.01, -.08], [-.14, -.01, -.08], [.07, .15, -.14], [-.07, .15, -.14], [0, .06, -.175], [.1, .03, -.145], [-.1, .03, -.145], [.05, -.07, -.14], [-.05, -.07, -.14]]; at.forEach(([x, yy, z], i) => ball(wee, x, yy, z, [.06, .056, .058], { ...h, id: .72 + (i % 3) * .003 }, i, i)); }
  if (style === 'afro') { ball(big, 0, .098, -.062, [.225, .212, .198], h); for (const s of both) ball(mid, s * .15, .02, -.03, [.075, .11, .1], h); }
  if (style === 'headscarf') { ball(big, 0, .012, -.026, [.165, .188, .166], c); b.at(ring(.128, .022, 18), 0, y + .002, .062, c, -.06, 0, 0, .98, 1.16, 1); b.at(cyl(.105, .19, .17), 0, y - .2, -.005, c, 0, 0, 0, 1, 1, .85); ball(mid, .03, -.165, .075, [.12, .05, .07], c2, .3, .3); ball(mid, 0, -.2, -.1, [.14, .14, .07], c, .2); }
  if (style === 'turban') { ball(big, 0, .135, -.025, [.182, .125, .18], c); for (const [t, z, m] of [[.34, .02, c2], [-.34, .02, c], [.16, -.01, c]]) b.at(ring(.148, .042, 18), 0, y + .1, -.012 + z * .4, m, Math.PI / 2 - .28, t * .8, 0, 1, 1.02, 1); ball(wee, 0, .15, .142, [.05, .055, .03], c, -.3); nape([.118, .07, .075]); }
  if (style === 'cap') { b.at(dome, 0, y + .045, -.012, c, -.12, 0, 0, .162, .165, .168); b.at(cyl(.16, .163, .03), 0, y + .05, -.012, c2, -.1, 0, 0, 1, 1, 1.03); b.at(mid, 0, y + .062, .15, c2, .12, 0, 0, .118, .014, .115); ball(wee, 0, .212, -.03, [.02, .012, .02], c2); nape([.132, .1, .09]); for (const s of both) ball(wee, s * .132, .012, .025, [.018, .045, .035], h); }
  if (style === 'beanie') { b.at(dome, 0, y + .055, -.02, c, -.16, 0, 0, .166, .185, .17); b.at(cyl(.168, .17, .065), 0, y + .075, -.016, c2, -.16, 0, 0, 1, 1, 1.02); ball(mid, 0, .262, -.05, [.05, .05, .05], c2); nape([.135, .12, .092]); for (const s of both) ball(wee, s * .134, .005, .01, [.022, .06, .045], h); }

  if (k.glasses !== 'none') { const g = o(CLOTH[k.glasses], .77); for (const s of both) { b.at(ring(.041, .0085, 14, TAU, 5), s * .056, y + .004, .158, g, 0, s * .22); b.box(s * .118, y + .012, .085, .01, .014, .135, g, 0, s * -.3); } b.box(0, y + .012, .166, .03, .011, .012, g); }
  if (k.headphones !== 'none') { const g = o(CLOTH[k.headphones], .78), s2 = o(contrast(k.headphones), .785), R = { afro: .232, curly: .2, turban: .2, headscarf: .19, beanie: .188, bob: .185, long: .185, knot: .18, cap: .178 }[style] || .172, side = Math.min(R, .178); b.at(ring(1, .1, 18, Math.PI, 5), 0, y - .005, -.012, g, 0, 0, 0, side, R + .012, .17); for (const s of both) { b.at(cyl(.052, .056, .045, false, 12), s * (side - .012), y - .015, -.005, g, 0, 0, Math.PI / 2); b.at(cyl(.034, .034, .05, false, 10), s * (side + .002), y - .015, -.005, s2, 0, 0, Math.PI / 2); } }
}

// Shapes in use, shared by everyone who looks the same
const wardrobe = new Map();
function borrow(look) { const key = JSON.stringify(look); let e = wardrobe.get(key); if (!e) wardrobe.set(key, e = { key, geo: build(look), uses: 0 }); e.uses++; return e; }
function giveBack(e) { if (e && --e.uses <= 0) { e.geo.dispose(); wardrobe.delete(e.key); } }

// Two scarf tails: little chains in world space, drawn as one ribbon
class Scarf {
  constructor(mat, main, tip) {
    this.tails = [{ n: 8, len: .105, x: .085 }, { n: 5, len: .1, x: .035 }]; this.w = .062;
    const n = this.tails.reduce((s, t) => s + t.n, 0), g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 4 * s), s); g.setAttribute(k, a); return a; };
    this.pos = at('position', 3); this.nor = at('normal', 3); at('uv', 2); const A = at('colA', 3), B = at('colB', 3), fx = at('fx', 4), idx = [], col = h => new THREE.Color(h).toArray(); let q = 0;
    for (const t of this.tails) { t.p = Array.from({ length: t.n + 1 }, () => V()); t.o = t.p.map(() => V());
      for (let i = 0; i < t.n; i++, q++) { const pair = i === t.n - 1 || i === t.n - 3 ? tip : main;
        for (let k = 0; k < 4; k++) { const v = q * 4 + k; A.setXYZ(v, ...col(pair[0])); B.setXYZ(v, ...col(pair[1])); fx.setXYZW(v, 0, 0, .4, t.n === 8 ? .31 : .37); }
        idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2); } }
    g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.ready = false;
  }
  // root: back of the neck in rig space; f: where the rig is, {x, y, z} with the sine and cosine of its turn; behind: how far the back or pack reaches
  step(dt, t, root, f, breeze, behind) {
    const n = Math.min(12, Math.round(dt * 48)), h = 1 / 48;
    for (const a of this.tails) {
      const wx = f.x + (root.x + a.x) * f.c + root.z * f.s, wy = f.y + root.y, wz = f.z - (root.x + a.x) * f.s + root.z * f.c;
      if (!this.ready || Math.hypot(wx - a.p[0].x, wz - a.p[0].z) > 6) a.p.forEach((p, i) => { p.set(wx - f.s * .16 * Math.min(i, 2), wy - i * a.len * .9, wz - f.c * .16 * Math.min(i, 2)); a.o[i].copy(p); });
      const sx = a.p[0].x, sy = a.p[0].y, sz = a.p[0].z;
      for (let j = 1; j <= n; j++) { const time = t - (n - j) * h, r = j / n, bx = mix(sx, wx, r), by = mix(sy, wy, r), bz = mix(sz, wz, r);
        for (let i = 1; i <= a.n; i++) { const p = a.p[i], o = a.o[i], drag = 1 - 5 * h, gust = breeze * (i / a.n) * (.6 + Math.sin(time * 6.5 - i * .9 + a.x * 40)) * 9 * h * h;
          const vx = (p.x - o.x) * drag, vy = (p.y - o.y) * drag, vz = (p.z - o.z) * drag; o.copy(p); p.x += vx + f.c * gust; p.y += vy - 8 * h * h; p.z += vz - f.s * gust; }
        a.p[0].set(bx, by, bz);
        for (let it = 0; it < 5; it++) for (let i = 1; i <= a.n; i++) { const p = a.p[i], q = a.p[i - 1], d = T.subVectors(p, q), L = d.length() || 1e-6, k = (L - a.len) / L;
          if (i === 1) p.addScaledVector(d, -k); else { p.addScaledVector(d, -k * .5); q.addScaledVector(d, k * .5); }
          // Stay outside the back and the pack
          const x = p.x - f.x, z = p.z - f.z, ly = p.y - f.y; let lx = x * f.c - z * f.s, lz = x * f.s + z * f.c;
          if (ly > .8 && ly < 1.4 && lx > -.25 && lx < .25 && lz > -behind && lz < .2) { if (.25 - lx < lz + behind) lx = .25; else lz = -behind; p.x = f.x + lx * f.c + lz * f.s; p.z = f.z - lx * f.s + lz * f.c; }
          if (ly < .06) p.y = f.y + .06; }
        a.p[0].set(bx, by, bz); } }
    this.ready = true; this.#draw(f);
  }
  #draw(f) {
    let v = 0; const a = V(), b = V(), w = V(), w0 = V(), nn = V(), local = (p, o) => { const x = p.x - f.x, z = p.z - f.z; return o.set(x * f.c - z * f.s, p.y - f.y, x * f.s + z * f.c); };
    for (const t of this.tails) for (let i = 0; i < t.n; i++) { local(t.p[i], a); local(t.p[i + 1], b); D.subVectors(b, a).normalize();
      w.set(.75, .65, .1).addScaledVector(D, -(D.x * .75 + D.y * .65 + D.z * .1)); if (w.lengthSq() < .04) w.set(0, 1, 0).addScaledVector(D, -D.y); w.normalize(); if (!i) w0.copy(w); nn.crossVectors(w, D);
      for (const [p, k] of [[a, w0], [b, w]]) for (const s of [-1, 1]) { this.pos.setXYZ(v, p.x + k.x * s * this.w, p.y + k.y * s * this.w, p.z + k.z * s * this.w); this.nor.setXYZ(v++, nn.x, nn.y, nn.z); }
      w0.copy(w); }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

// Short moves for the right hand (and both, for a cheer): how long each takes, in seconds
export const GESTURES = { bite: .95, cheer: 1.2, wave: 1.7 };
export const POSES = ['walk', 'bike', 'scooter', 'car', 'sit'];
const RISE = 4.7, PULL = 13.5;   // a jump: metres a second upwards, and what brings them down again
export class Figure {
  // Where each pose expects things (facing +z, from pos): the bike's and scooter's own seat and bars in kits/vehicles.js; in a car, the
  // left front seat; for 'sit', pos is under the hips on the ground in front of a seat about 46 cm high.
  constructor({ engine, world, look = DEFAULT }) {
    Object.assign(this, { engine, world, pos: { x: 0, y: 0, z: 0 }, turn: 0, speed: 0, pose: 'walk', phase: 0, crank: 0, shuffle: 0, tick: null, was: null });
    this.group = new THREE.Group(); this.rig = new THREE.Group(); this.group.add(this.rig); this.bones = new Bones();
    this.hand = new THREE.Group(); this.rig.add(this.hand);   // put things here to be held: the palm of the right hand, always upright, +z ahead. Whoever adds them removes them.
    const part = () => new THREE.Object3D(); this.hips = part(); this.chest = part(); this.head = part(); this.head.position.set(0, .5, 0); this.eyes = part();
    this.arms = [1, -1].map((s, i) => ({ s, i: BONES.arms[i], sh: V(), el: V(), ha: V(), a: part(), b: part() }));
    this.legs = [1, -1].map((s, i) => ({ s, i: BONES.legs[i], cloth: BONES.cloth[i], off: i / 2, on: false, x: 0, y: 0, z: 0, a: 0, l: V(), pitch: 0, yaw: s * .12, at: V(), root: V(), hip: V(), knee: V(), ankle: V(), a1: part(), b1: part(), foot: part() }));
    for (const l of this.legs) l.foot.rotation.order = 'YXZ'; this.bend = V(0, .1, 1);
    this.set(look); engine.scene.add(this.group);
  }
  // Wear something else. Costs a few milliseconds the first time a look is seen.
  set(look) {
    look = clean(look); const next = borrow(look); if (this.shape === next) { giveBack(next); return; }
    giveBack(this.shape); this.shape = next; this.look = look; const B = BUILD[look.build];
    if (!this.mesh) { this.mesh = new THREE.SkinnedMesh(next.geo, bodyMaterial(this.world.mat)); this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(this.bones, new THREE.Matrix4()); this.mesh.boundingSphere = new THREE.Sphere(V(0, .95, 0), 1.35); this.mesh.raycast = () => {}; this.rig.add(this.mesh); } else this.mesh.geometry = next.geo;
    if (this.scarf) { this.rig.remove(this.scarf.mesh); this.scarf.mesh.geometry.dispose(); this.scarf = null; }
    if (look.scarf !== 'none') { this.scarf = new Scarf(this.world.mat, CLOTH[look.scarf], look.scarf === 'white' || look.scarf === 'sand' ? P.rose : P.trim); this.rig.add(this.scarf.mesh); }
    for (const m of this.arms) m.sh.set(m.s * .205 * mix(1, B.t, .9), .4, 0); for (const l of this.legs) l.root.set(l.s * .09 * mix(1, B.h, .6), -.05, 0); this.behind = look.backpack !== 'none' ? .44 + (B.z - 1) * .2 : .2 * Math.max(1, B.z);
    this.flow = look.bottom === 'maxi' ? .34 : look.top === 'coat' || look.top === 'tunic' ? .2 : look.bottom === 'skirt' ? .12 : look.waist === 'on' ? .1 : null; this.tick = null;
  }
  get triangles() { return (this.mesh.geometry.index.count + (this.scarf?.mesh.geometry.index.count || 0)) / 3; }
  get visible() { return this.group.visible; }
  show(v) { v = !!v; if (v && !this.group.visible) this.was = null; this.group.visible = v; }
  dispose() { if (!this.shape) return; this.engine.scene.remove(this.group); giveBack(this.shape); this.shape = null; this.scarf?.mesh.geometry.dispose(); this.bones.dispose(); }

  // A one-off move, on top of whatever else they are doing. Returns false for a name it does not know.
  gesture(name) { if (!Object.hasOwn(GESTURES, name)) return false; this.doing = { name, at: this.engine.t }; return true; }
  // Turn as if standing on a turntable: the feet come along
  swivel(deg) { const a = deg * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), { x, z } = this.pos; this.turn += deg; for (const l of this.legs) { const X = l.x - x, Z = l.z - z; l.x = x + X * c + Z * s; l.z = z - X * s + Z * c; l.a += a; } }
  // Off the ground for a moment, legs tucked. False when they already are, or are not on foot
  leap(k = 1) { if (this.air || this.pose !== 'walk' || !this.shape) return false; this.air = { t: 0, h: 0, k }; return true; }
  #fly(dt) { const a = this.air; if (!a) return; a.t += dt; a.h = Math.max(0, RISE * a.k * a.t - PULL * a.t * a.t / 2); if (this.pose !== 'walk' || (a.t > .1 && a.h <= 0)) { this.air = null; for (const l of this.legs) this.#plant(l, l.s * .1, l.s * .08); this.drawn = null; this.landed?.(); return; }
    const tuck = Math.min(1, a.h / .45), run = Math.min(1, this.speed / 4); for (const l of this.legs) this.#rest(l, l.s * .1, .02 + tuck * (.16 + (l.s > 0 ? .14 : 0)), l.s * (.1 + .2 * run) * tuck, l.s > 0 ? -.2 : .5 * tuck); }
  // Call every frame, after moving. speed is in metres a second along the ground; pos.y is the ground, or the vehicle's own height.
  step(dt, { pos, turn, speed = 0, pose = 'walk', carry = false }) {
    if (!this.shape || !this.group.visible) return; dt = clamp(dt || 0, 0, .1); if (!POSES.includes(pose)) pose = 'walk'; speed = Number.isFinite(speed) ? clamp(speed, 0, 80) : 0;
    const p = this.pos, jump = !this.was || pose !== this.pose || Math.hypot(pos.x - p.x, pos.z - p.z) > 3; const by = jump ? 0 : wrap((turn - this.turn) * Math.PI / 180);
    p.x = pos.x; p.y = pos.y; p.z = pos.z; this.turn = turn; this.pose = pose; this.speed = speed; this.was = true; this.carry = !!carry;
    if (jump) this.#reset(); else if (dt) this.spin += (by / dt - this.spin) * ease(30, dt);
    if (pose === 'walk') { if (this.moving) this.phase = frac(this.phase + speed * dt / gait(speed).length); this.y = Math.abs(p.y - this.y) > 1.8 ? p.y : this.y + (p.y - this.y) * ease(15, dt); }
    else { this.y = p.y; if (pose === 'bike') this.crank = frac(this.crank + speed * dt / 4.6); }
    // Far away, moving between held drawings cannot be seen
    const c = this.engine.cam.position, far = Math.hypot(c.x - p.x, c.z - p.z) > FAR, fresh = this.tick !== this.engine.tick || jump;
    if (fresh) { this.tick = this.engine.tick; this.#pose(far); } this.#fly(dt); if (fresh || (!far && dt)) this.#carry();
  }

  #reset() { this.y = this.pos.y; this.moving = false; this.still = 0; this.lean = this.sway = this.pace = this.spin = 0; this.drawn = null; if (this.scarf) this.scarf.ready = false; for (const l of this.legs) this.#plant(l, l.s * .1, .06); }
  get #dir() { const a = this.turn * Math.PI / 180; return { s: Math.sin(a), c: Math.cos(a) }; }
  #ground(x, z) { return this.world.field.height(x, z, this.pos.y) ?? this.pos.y; }
  // Put a foot down at a spot in the world. It stays there until the next step.
  #plant(l, x, z) { const { s, c } = this.#dir; l.on = true; l.x = this.pos.x + x * c + z * s; l.z = this.pos.z - x * s + z * c; l.y = this.#ground(l.x, l.z); l.a = this.turn * Math.PI / 180 + l.s * .12; }
  #local(l, out) { const { s, c } = this.#dir, x = l.x - this.pos.x, z = l.z - this.pos.z; return out.set(x * c - z * s, l.y - this.y, x * s + z * c); }
  #swing(l, x, z, lift, pitch) { const { s, c } = this.#dir; l.on = false; l.yaw = l.s * .12; l.l.set(x, lift + this.#ground(this.pos.x + x * c + z * s, this.pos.z - x * s + z * c) - this.pos.y, z); l.pitch = pitch; }
  #rest(l, x, y, z, pitch = 0, yaw = 0) { l.on = false; l.l.set(x, y, z); l.pitch = pitch; l.yaw = yaw; }

  // Between drawings the body glides, but a foot on the ground stays where it was put
  #carry() {
    this.group.position.set(this.pos.x, this.y + (this.air?.h || 0), this.pos.z); this.group.rotation.y = this.turn * Math.PI / 180;
    for (const l of this.legs) {
      let pitch = l.pitch, yaw = l.yaw;
      if (l.on) { const z = this.#local(l, l.at).z; pitch = z < -.08 ? Math.min(1.05, (-.08 - z) * 2.1) : z > .26 ? (.26 - z) * 1.1 : 0; yaw = clamp(wrap(l.a - this.turn * Math.PI / 180), -.9, .9); } else l.at.copy(l.l);
      l.foot.rotation.set(pitch, yaw, 0); l.hip.copy(l.root).applyMatrix4(this.hips.matrix); l.ankle.set(0, .1, -.11).applyEuler(l.foot.rotation).add(l.at);
      const far = T.subVectors(l.ankle, l.hip).length(); if (far > LEG) { T.multiplyScalar(LEG / far - 1); l.ankle.add(T); l.at.add(T); }
      l.foot.position.copy(l.at); joint(l.hip, l.ankle, THIGH, SHIN, POLE.copy(this.bend).setX(l.s * .12), l.knee); bone(l.a1, l.hip, l.knee); bone(l.b1, l.knee, l.ankle);
      for (const [i, o] of [[0, l.a1], [1, l.b1], [2, l.foot]]) { o.updateMatrix(); this.bones.set(l.i[i], o.matrix); }
      // Cloth is drawn round the hips and follows the thigh; the longer it is, the more it listens to the foot as well
      if (this.flow != null) { bone(HANG, l.hip, T.lerpVectors(l.knee, l.ankle, this.flow)); HANG.scale.z = this.pose === 'walk' || this.pose === 'scooter' ? 1 : .5; HANG.updateMatrix(); this.bones.set(l.cloth, M.makeTranslation(-l.root.x, -l.root.y, 0).premultiply(HANG.matrix)); }
    }
    this.bones.sent();
  }

  // One held drawing
  #pose(far) {
    const t = this.engine.tick * this.engine.hold / 24, first = this.drawn == null, dt = first ? 1 / 12 : clamp(t - this.drawn, 0, .4); this.drawn = t; const calm = this.engine.calm, small = calm ? .4 : 1, on = this.pose === 'walk';
    this.#body(t, dt, calm, small, on ? this.#walk(t, dt, small) : this.#ride(t, calm));
    if (this.scarf && !far) this.scarf.step(dt, t, T2.set(0, .47, -.13).applyMatrix4(this.chest.matrix), { x: this.pos.x, y: this.y, z: this.pos.z, ...this.#dir }, calm ? 0 : 1, this.behind);
  }
  #walk(t, dt, small) {
    const v = this.speed, legs = this.legs, push = clamp((v - this.pace) / Math.max(dt, .04) / 24, -1, 1), go = v > .25, { jog, run, reach, down, centre, length } = gait(v), next = v * this.engine.hold / 24 / length; this.pace = v; this.bend.set(0, .1, 1);
    if (go && !this.moving) this.phase = frac(.84 + (this.#local(legs[0], T2).z <= this.#local(legs[1], T).z ? 0 : .5));   // the foot behind steps first
    this.moving = go; this.still = go ? 0 : this.still + dt; const wide = mix(.085, .05, run);
    if (go) for (const l of legs) { const p = frac(this.phase + l.off), x = l.s * wide;
      // A foot lifts on the drawing nearest the end of its step, or the body would drag it along until the next one
      if (p < down && (p < next || p + next * .7 < down)) { const z = centre + reach * (1 - 2 * p / down); if (l.on) this.#local(l, T); if (!l.on || Math.hypot(T.x - x, T.z - z) > .32) this.#plant(l, x, z); }
      else { const u = Math.max(0, (p - down) / (1 - down)), up = Math.sin(Math.PI * Math.pow(u, .8)); this.#swing(l, x, centre + reach * mix(-1, 1, smooth(u)), up * mix(mix(.12, .2, jog), .38, run) + .015, mix(mix(mix(.75, .95, jog), 1.3, run) * (1 - u), -.28, smooth(u * 1.15 - .15))); } }
    else { // Tidy the feet, one at a time
      const up = legs.find(l => !l.on), off = l => { this.#local(l, T); return Math.hypot(T.x - l.s * .1, T.z - .06) + Math.abs(wrap(l.a - this.turn * Math.PI / 180 - l.s * .12)) * .2; };
      if (t - this.shuffle >= .075 || t < this.shuffle) { const worst = off(legs[0]) > off(legs[1]) ? legs[0] : legs[1];
        if (up) { this.#plant(up, up.s * .1, .06); this.shuffle = t; } else if (off(worst) > .09) { this.#local(worst, T); this.#swing(worst, (T.x + worst.s * .1) / 2, (T.z + .06) / 2, .07, .25); this.shuffle = t; } }
    }
    const w = clamp(v / 1.4, 0, 1), a = (this.phase - down / 2) * TAU, stride = Math.cos(this.phase * TAU);
    this.lean += (mix(mix(.03, .12, jog) * w, .27, run) + push * .16 * small - this.lean) * ease(16, dt); this.sway += (clamp(this.spin * v * .009, -.22, .22) * small - this.sway) * ease(14, dt);
    const bob = Math.cos(a * 2) * mix(mix(.02, -.032, jog), -.05, run) * w * small, free = mix(jog * .62, 1, run);
    return { idle: 1 - w, y: HIP + mix(.03, -mix(mix(.022, .05, jog), .08, run), w) + bob, twist: stride * mix(mix(.12, .16, jog), .22, run) * w * small, roll: Math.sin(a) * .05 * w * small, counter: 1.1, stride,
      hand: (m, breath, calm) => { const f = -m.s * stride * w, th = f * .6 * (calm ? .7 : 1);
        m.ha.set(m.s * .055, -.515 * Math.cos(th) + breath * .004, Math.sin(th) * .515 + .035).lerp(T.set(-m.s * (.03 + Math.max(0, f) * .06), -.2 + f * .12, .16 + f * .27), free).add(m.sh); POLE.set(m.s * .45, -.25, -1); } };
  }
  // Riding and sitting: the seat holds the hips, the feet and hands go to their places on the vehicle
  #ride(t, calm) {
    const v = this.speed, moving = v > .4, [L, R] = this.legs, to = (x, y, z) => m => { m.ha.set(m.s * x, y, z).applyMatrix4(M.copy(this.chest.matrix).invert()); POLE.set(m.s * .7, -.6, -.5); }, k = clamp(v / 9, 0, 1), still = { idle: moving ? 0 : 1, twist: 0, roll: 0, counter: 0, stride: 0 };
    this.moving = false; this.still = 0; this.bend.set(0, .1, 1); this.sway = clamp(this.spin * v * .012, -.2, .2) * (calm ? .4 : 1);
    if (this.pose === 'bike') { this.lean = .42 + k * .16;
      for (const l of this.legs) { const a = (this.crank + l.off) * TAU; this.#rest(l, l.s * .115, .345 + Math.cos(a) * .15, -.075 + Math.sin(a) * .15, .12 - Math.sin(a + .6) * .22, l.s * .04); }
      if (!moving) { this.#rest(R, -.2, 0, .02, .35, -.25); this.#rest(L, .115, .38, .075, 0, .04); }
      return { ...still, x: moving ? 0 : -.055, y: moving ? 1.02 : .95, z: moving ? -.2 : -.14, hand: to(.225, 1.05, .27) }; }
    if (this.pose === 'scooter') { this.lean = .1 + k * .12; this.#rest(L, .03, .19, .15, 0, .1); this.#rest(R, -.035, .19, -.17, .12, -.5); if (!moving) this.#rest(R, -.2, 0, -.02, 0, -.25);
      return { ...still, x: moving ? 0 : -.05, y: (moving ? 1.05 : .97) + (calm ? 0 : Math.sin(t * 9) * .006 * k), z: -.05, hand: to(.2, 1.12, .345) }; }
    if (this.pose === 'car') { this.lean = -.12; this.bend.set(0, 1, .5); for (const l of this.legs) this.#rest(l, .38 + l.s * .1, .3, .32 + (l.s > 0 ? 0 : .03), -.45, l.s * .05);
      return { ...still, x: .38, y: .5, z: -.38, hand: m => { m.ha.set(.38 + m.s * .15, .86, .06).applyMatrix4(M.copy(this.chest.matrix).invert()); POLE.set(m.s * .6, -1, -.2); } }; }
    this.lean = .02; this.bend.set(0, 1, .6); this.#rest(L, .11, 0, .43, 0, .16); this.#rest(R, -.1, 0, .47, 0, -.1);
    return { ...still, idle: 1, y: .6, hand: m => { m.ha.set(m.s * .115, .655, .33).applyMatrix4(M.copy(this.chest.matrix).invert()); POLE.set(m.s * .8, -.5, -.6); } };
  }
  #body(t, dt, calm, small, p) {
    const breath = calm ? 0 : Math.sin(t * 1.9) * p.idle, slow = calm ? 0 : Math.sin(t * .55) * p.idle, x = p.x || 0, z = p.z || 0, on = this.pose === 'walk', put = (i, o) => this.bones.set(i, o.matrix);
    this.hips.position.set(x + slow * .012 * on, p.y, z); this.hips.rotation.set(this.lean * .4, -p.twist, p.roll - this.sway * .5); this.hips.updateMatrix(); put(BONES.hips, this.hips);
    this.chest.position.set(x + slow * .014 * on, p.y + .07 + breath * .005, z + this.lean * .05); this.chest.rotation.set(this.lean + breath * .012, p.twist * p.counter, -this.sway - slow * .012); this.chest.updateMatrix(); put(BONES.chest, this.chest);
    // Look into turns; when waiting, look around
    const glance = calm || !on || this.still < 4 ? 0 : [0, .5, .5, 0, -.45, -.3][Math.floor(t / 1.3) % 6];
    this.head.rotation.set(-this.lean * .75 + breath * .01, clamp(this.spin * .07, -.5, .5) - this.chest.rotation.y * .8 + glance, this.sway * .5 - glance * .08); if (this.doing?.name === 'bite') { const q = (t - this.doing.at) / GESTURES.bite; if (q > .3 && q < 1) this.head.rotation.x += calm ? .06 : .09 + Math.sin(q * 26) * .05; }   // lean in, then chew
    this.head.updateMatrix(); this.head.matrix.premultiply(this.chest.matrix); put(BONES.head, this.head);
    this.eyes.position.set(0, .2, .143); this.eyes.scale.y = !calm && frac(t / 3.7) < .025 ? .15 : 1; this.eyes.updateMatrix(); this.eyes.matrix.premultiply(this.head.matrix); put(BONES.eyes, this.eyes);
    const g = this.doing, u = g ? (t - g.at) / GESTURES[g.name] : 1, act = u >= -.2 && u < 1 ? g.name : null, e = act ? smooth(u / .22) * smooth((1 - u) / .22) : 0; if (g && !act) this.doing = null;
    const strap = on && !this.carry && !act && this.look.backpack !== 'none' ? smooth((this.still - 2.5) / .4) : 0;   // a hand on the pack strap once settled
    for (const m of this.arms) { p.hand(m, breath, calm);
      if (m.s < 0 && strap) { m.ha.lerp(T.set(-.125, .25 + breath * .005, .2), strap); POLE.lerp(T.set(-1, -.7, -.1), strap); }
      if (m.s < 0 && this.carry && (on || this.pose === 'sit')) { m.ha.set(-.17, .17 - p.stride * .012, .3); POLE.set(-.5, -1, -.3); }
      if (e && (m.s < 0 || (act === 'cheer' && on))) { const wag = calm ? 0 : Math.sin((t - g.at) * 12);
        if (act === 'bite') T.set(-.035, .565, .27); else if (act === 'wave') T.set(-.36 + wag * .1, .83, .1); else T.set(m.s * .3, .87 + wag * .03, .06);
        m.ha.lerp(T, e); POLE.lerp(T.set(m.s, act === 'bite' ? -.7 : -.2, act === 'bite' ? .1 : -.3), e); }
      if (T.subVectors(m.ha, m.sh).length() > UPPER + LOWER - .004) m.ha.copy(T.setLength(UPPER + LOWER - .004)).add(m.sh);
      joint(m.sh, m.ha, UPPER, LOWER, POLE, m.el); bone(m.a, m.sh, m.el); bone(m.b, m.el, m.ha); for (const [i, o] of [[0, m.a], [1, m.b]]) { o.updateMatrix(); o.matrix.premultiply(this.chest.matrix); put(m.i[i], o); } }
    this.hand.position.set(-.004, -LOWER - .035, .03).applyMatrix4(this.arms[1].b.matrix); this.hand.rotation.y = this.chest.rotation.y;
  }
}
