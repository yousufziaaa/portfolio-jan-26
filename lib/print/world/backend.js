// The real drawing backend: everything a pen draws is merged into one mesh or many blocks.
import * as THREE from 'three';
import { Batch } from '../engine/kit.js';
import { take, drop, place } from './lettering.js';
const BALL = new THREE.SphereGeometry(1, 14, 8), PLAIN = new THREE.SphereGeometry(1, 8, 5), FACE = new THREE.PlaneGeometry(1, 1);

export class Ink {
  // b is where shapes go: one mesh (Batch) or, for scenery, many small blocks (Blocks)
  constructor(b = new Batch()) { this.b = b; this.held = new Map(); }
  box(p, s, r, o) { this.b.box(...p, ...s, o, ...r); }
  ball(p, s, ry, o, plain) { this.b.at(plain ? PLAIN : BALL, ...p, o, 0, ry, 0, ...s); }
  tube(a, b, r, r2, seg, o) { this.b.tube(a, b, r, o, r2, seg); }
  face(p, s, r, o) { this.b.at(FACE, ...p, o, ...r, ...s, 1); }
  prism(p, line, depth, ry, o) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(line.map(q => new THREE.Vector2(...q))), { depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2); this.b.at(g, ...p, o, 0, ry, 0, 1, 1, 1, line.reduce((m, q) => Math.max(m, Math.abs(q[0])), depth / 2) * 2); g.dispose(); }
  // Room for these words on the lettering sheet, kept until release()
  sign(words) { if (!this.held.has(words)) this.held.set(words, take(words)); const i = this.held.get(words); return i < 0 ? [0, 0, 0, 0] : place(i); }
  release() { for (const i of this.held.values()) drop(i); this.held.clear(); }
}
// Notes down what a pen draws, to be drawn for real a stroke at a time: one elaborate building would otherwise hold up a picture
export class Tape {
  constructor(ink) { this.ink = ink; this.notes = []; }
  sign(words) { return this.ink.sign(words); }
  *play() { const list = this.notes; this.notes = []; for (let i = 0; i < list.length; i++) { const [k, a] = list[i]; list[i] = null; this.ink[k](...a); yield; } }
}
for (const k of ['box', 'ball', 'tube', 'face', 'prism']) Tape.prototype[k] = function (...a) { this.notes.push([k, a]); };
