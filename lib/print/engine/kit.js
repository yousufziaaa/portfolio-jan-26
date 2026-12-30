// Modelling kit: parts are described in code and merged. Big results draw in blocks, so what is out of sight is skipped.
import * as THREE from 'three';
const C = new Map(), col = h => { if (!C.has(h)) C.set(h, new THREE.Color(h).toArray()); return C.get(h); };
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3();
const BOX = new THREE.BoxGeometry(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), DN = new THREE.Vector3();
const cyl = new Map();
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const newId = () => .04 + rnd() * .95;

export class Batch {
  constructor() { this.d = { position: [], normal: [], uv: [], colA: [], colB: [], fx: [] }; this.i = []; this.n = 0; }
  // o: {c:[worldA, worldB], kind, glow, seed, id, su (repeat across), uv:[u0,v0,u1,v1]}
  add(geo, m, o) {
    const p = geo.attributes.position, n = geo.attributes.normal, t = geo.attributes.uv, d = this.d;
    const a = col(o.c[0]), b = col(o.c[1]), fx = [o.kind || 0, o.glow || 0, o.seed ?? rnd(), o.id ?? newId()];
    const r = o.uv, su = o.su || 1; N.getNormalMatrix(m);
    for (let k = 0; k < p.count; k++) {
      P.fromBufferAttribute(p, k).applyMatrix4(m); d.position.push(P.x, P.y, P.z);
      P.fromBufferAttribute(n, k).applyMatrix3(N).normalize(); d.normal.push(P.x, P.y, P.z);
      const u = t ? t.getX(k) : 0, v = t ? t.getY(k) : 0;
      r ? d.uv.push(r[0] + u * (r[2] - r[0]), r[1] + v * (r[3] - r[1])) : d.uv.push(u * su, v);
      d.colA.push(...a); d.colB.push(...b); d.fx.push(...fx);
    }
    if (geo.index) for (const x of geo.index.array) this.i.push(x + this.n);
    else for (let k = 0; k < p.count; k++) this.i.push(k + this.n);
    this.n += p.count; return this;
  }
  at(geo, x, y, z, o, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    return this.add(geo, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)), o);
  }
  box(x, y, z, w, h, d, o, rx, ry, rz) { return this.at(BOX, x, y, z, o, rx, ry, rz, w, h, d); }
  // Tube between two points, optionally tapered
  tube(a, b, r, o, r2 = r, seg = 8) {
    const key = r + ',' + r2 + ',' + seg;
    if (!cyl.has(key)) cyl.set(key, new THREE.CylinderGeometry(r2, r, 1, seg));
    DN.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = DN.length();
    Q.setFromUnitVectors(UP, DN.divideScalar(L));
    return this.add(cyl.get(key), M.compose(P.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, S.set(1, L, 1)), o);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), size = { position: 3, normal: 3, uv: 2, colA: 3, colB: 3, fx: 4 };
    for (const k in size) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(this.d[k]), size[k]));
    const index = new Uint32Array(this.i), parts = split(this.d.position, index);
    g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere(); if (parts) g.userData.parts = parts;
    return parts ? new BlockMesh(g, mat) : new THREE.Mesh(g, mat);
  }
}
// Sort the triangles of a wide mesh into 50 m squares. Triangles too big for a square (ground slabs) form one block of their own.
const BLOCK = 50, WORTH = 2000;
function split(pos, index) {
  if (index.length < WORTH * 3) return null;
  const n = index.length / 3, key = new Array(n), lists = new Map(), span = [Infinity, -Infinity, Infinity, -Infinity];
  for (let t = 0; t < n; t++) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) { const v = index[t * 3 + k] * 3, x = pos[v], z = pos[v + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    key[t] = Math.max(x1 - x0, z1 - z0) > BLOCK ? 'wide' : Math.floor((x0 + x1) / 2 / BLOCK) + ',' + Math.floor((z0 + z1) / 2 / BLOCK);
    span[0] = Math.min(span[0], x0); span[1] = Math.max(span[1], x1); span[2] = Math.min(span[2], z0); span[3] = Math.max(span[3], z1);
    if (!lists.has(key[t])) lists.set(key[t], []); lists.get(key[t]).push(t);
  }
  if (Math.max(span[1] - span[0], span[3] - span[2]) < BLOCK * 1.5) return null;   // a tram or a fountain stays whole
  const old = index.slice(), parts = [], p = new THREE.Vector3(), box = new THREE.Box3(); let at = 0;
  for (const list of lists.values()) {
    const start = at; box.makeEmpty();
    for (const t of list) for (let k = 0; k < 3; k++) { const v = old[t * 3 + k]; index[at++] = v; box.expandByPoint(p.fromArray(pos, v * 3)); }
    parts.push({ start, count: at - start, sphere: box.getBoundingSphere(new THREE.Sphere()) });
  }
  return parts;
}
// Behaves as one mesh (geometry, position, visible, raycast, dispose, clone) but is drawn by its blocks, each skipped when unseen
export class BlockMesh extends THREE.Mesh {
  constructor(geometry, material) { super(geometry, material); if (geometry?.userData.parts) this.#build(); }
  #build() {
    this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), -Infinity);   // never in view itself: only the blocks are drawn
    this.blocks = this.geometry.userData.parts.map(({ start, count, sphere }) => {
      const g = new THREE.BufferGeometry(); g.attributes = this.geometry.attributes; g.index = this.geometry.index; g.setDrawRange(start, count); g.boundingSphere = sphere;
      const m = new THREE.Mesh(g, this.material); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld = this.matrixWorld; m.raycast = () => {}; return m;
    });
    const blocks = this.blocks, whole = this.geometry; this.add(...blocks);
    whole.addEventListener('dispose', function gone() { whole.removeEventListener('dispose', gone); for (const m of blocks) m.geometry.dispose(); });
  }
  copy(from, deep = true) { super.copy(from, false); if (deep) for (const c of from.children) if (!from.blocks.includes(c)) this.add(c.clone()); this.#build(); return this; }
  raycast(ray, hits) { const n = hits.length; for (const m of this.blocks) THREE.Mesh.prototype.raycast.call(m, ray, hits); for (let i = n; i < hits.length; i++) hits[i].object = this; }
}
// Stretch a unit limb mesh (length 1 along y, centred) between two points.
export function limb(m, a, b) {
  DN.subVectors(b, a); const L = DN.length(); m.position.addVectors(a, b).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(UP, DN.divideScalar(L)); m.scale.set(1, L, 1);
}
