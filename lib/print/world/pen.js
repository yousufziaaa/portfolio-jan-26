// What kits draw with. A pen knows where it is, so every part is written around its own centre, facing +z.
// It never touches the 3D library: the browser gives it a real backend, the checker a counting one.
import { spin } from './field.js';
export class Pen {
  constructor(back, colours, seed = 1) { this.back = back; this.colours = colours; this.o = { x: 0, y: 0, z: 0, turn: 0 }; this.s = (seed % 2147483646) + 1; this.n = 0; }
  rnd() { return (this.s = this.s * 16807 % 2147483647) / 2147483647; }     // same place, same result
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  id() { return .04 + this.rnd() * .95; }                                    // pieces sharing an id get no ink between them
  // Draw inside a moved or turned frame
  in(x, y, z, turn, f) { const was = this.o, [dx, dz] = spin(x, z, was.turn); this.o = { x: was.x + dx, y: was.y + y, z: was.z + dz, turn: was.turn + turn }; try { f(this); } finally { this.o = was; } }
  p(x, y, z) { const [a, b] = spin(x, z, this.o.turn); return [this.o.x + a, this.o.y + y, this.o.z + b]; }
  look(c, opt = {}) { const pair = this.colours[c]; if (!pair) throw new Error(`no colour called "${c}"`); return { c: pair, id: opt.id ?? this.id(), seed: opt.seed ?? this.rnd(), kind: opt.kind, glow: opt.glow, su: opt.su, uv: opt.uv }; }
  get ry() { return this.o.turn * Math.PI / 180; }
  box(x, y, z, w, h, d, c, opt = {}) { this.back.box(this.p(x, y, z), [w, h, d], [opt.rx || 0, this.ry + (opt.ry || 0), opt.rz || 0], this.look(c, opt)); }
  ball(x, y, z, rx, ry, rz, c, opt = {}) { this.back.ball(this.p(x, y, z), [rx, ry, rz], this.ry + (opt.ry || 0), this.look(c, opt)); }
  tube(a, b, r, c, opt = {}) { this.back.tube(this.p(...a), this.p(...b), r, opt.r2 ?? r, opt.seg || 8, this.look(c, opt)); }
  // Flat panel facing +z
  face(x, y, z, w, h, c, opt = {}) { this.back.face(this.p(x, y, z), [w, h], [opt.rx || 0, this.ry + (opt.ry || 0), opt.rz || 0], this.look(c, opt)); }
  text(x, y, z, w, h, words, c, opt = {}) { this.face(x, y, z, w, h, c, { ...opt, kind: 2, uv: this.back.sign(words) }); }
  // Outline [[x,y]...] pushed back along z by depth, centred
  prism(x, y, z, outline, depth, c, opt = {}) { this.back.prism(this.p(x, y, z), outline, depth, this.ry + (opt.ry || 0), this.look(c, opt)); }
}
// Counting backend for tools/check.mjs
export class Tally {
  constructor() { this.triangles = 0; this.signs = new Set(); }
  box() { this.triangles += 12; } ball(p, s, r, o, plain) { this.triangles += plain ? 64 : 2 * 14 * 7; } tube(a, b, r, r2, seg) { this.triangles += seg * 4; } face() { this.triangles += 2; }
  prism(p, o) { this.triangles += 4 * o.length - 4; } sign(w) { this.signs.add(w); return [0, 0, 1, 1]; }
}
// Passes on only what still shows from far away: the same shapes in the same colours, without the small ones. Makes the stand-in for a distant part
export class Rough {
  constructor(back) { this.back = back; }
  box(p, s, r, o) { const [a, b, c] = [...s].sort((x, y) => y - x); if (b >= 1.7 || (a >= 10 && b >= .7 && c >= .1)) this.back.box(p, s, r, o); }
  ball(p, s, r, o) { if (Math.max(...s) >= .8) this.back.ball(p, s, r, o, Math.max(...s) < 3); }
  tube(a, b, r, r2, seg, o) { const R = Math.max(r, r2) * 2, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if ((R >= .5 && L >= 2.2) || (L >= 9 && R >= .16)) this.back.tube(a, b, r, r2, Math.max(4, Math.min(seg, R > 3 ? 12 : 6)), o); }
  face(p, s, r, o) { if (o.kind !== 2 && s[0] * s[1] >= 1.4 && Math.min(...s) >= .6) this.back.face(p, s, r, o); }
  prism(p, line, d, r, o) { const x = line.map(q => q[0]), y = line.map(q => q[1]), s = [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y), d].sort((a, b) => b - a); if (s[1] < 1.9 && !(s[0] >= 10 && s[1] >= .7)) return;
    const kept = []; for (const q of line) { const k = kept.at(-1); if (!k || line.length < 6 || Math.hypot(q[0] - k[0], q[1] - k[1]) >= s[0] / 12) kept.push(q); } this.back.prism(p, kept.length > 2 ? kept : line, d, r, o); }
  sign() { return [0, 0, 0, 0]; }
}
