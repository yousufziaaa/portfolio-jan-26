// Where you can walk. Pure maths, shared by the player, the tram and the robot walker.
export const BODY = { radius: .35, height: 1.8, step: .45 };
export const DEEP = -1.5;
const CELL = 8, key = (i, j) => i * 100003 + j;
// Turn is in degrees; at 0 a thing faces +z, at 90 it faces +x.
export const spin = (x, z, turn = 0) => { const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; };

export class Field {
  constructor() { this.cells = new Map(); this.owners = new Map(); }
  // grounds: {at,size,turn,y,rise,walk,bridge,slab}  solids: {at,size,turn,y,h}
  // Ground is solid all the way down, as a hill is, with three exceptions: a bridge (0.4 m thick) and a slab (1.2 m) can be passed
  // beneath, and a floor below the streets ("deep") may have anything above it that leaves headroom.
  add(owner, grounds, solids) {
    const mine = [...grounds.map(o => ({ ...o, ground: true, deep: o.deep ?? Math.min(o.y || 0, (o.y || 0) + (o.rise || 0)) < DEEP })), ...solids];
    for (const o of mine) { const a = (o.turn || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hx = (o.size[0] * c + o.size[1] * s) / 2 + 1, hz = (o.size[0] * s + o.size[1] * c) / 2 + 1;
      o.keys = []; for (let i = Math.floor((o.at[0] - hx) / CELL); i <= Math.floor((o.at[0] + hx) / CELL); i++) for (let j = Math.floor((o.at[1] - hz) / CELL); j <= Math.floor((o.at[1] + hz) / CELL); j++) { const k = key(i, j); o.keys.push(k); this.cells.has(k) || this.cells.set(k, new Set()); this.cells.get(k).add(o); } }
    this.owners.set(owner, mine);
  }
  remove(owner) { for (const o of this.owners.get(owner) || []) for (const k of o.keys) { const c = this.cells.get(k); c?.delete(o); if (c && !c.size) this.cells.delete(k); } this.owners.delete(owner); }
  near(x, z) { return this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []; }
  // Height of the walkable surface here for someone standing at y, or null if they cannot be here.
  height(x, z, y, step = BODY.step) {
    // Somebody standing on top of something may step off its edge (game/climb.js sets drop)
    let best = null, roof = Infinity, buried = false;
    for (const o of this.near(x, z)) { if (!o.ground) continue;
      const [lx, lz] = spin(x - o.at[0], z - o.at[1], -(o.turn || 0)); if (Math.abs(lx) > o.size[0] / 2 || Math.abs(lz) > o.size[1] / 2) continue;
      const h = (o.y || 0) + (o.rise || 0) * (.5 - lz / o.size[1]);
      if (h > y + step) { if (!o.bridge && !o.slab) buried = true; roof = Math.min(roof, h - (o.bridge ? .4 : 1.2)); continue; }
      if (!best || h > best.h) best = { h, walk: o.walk, deep: o.deep };
    }
    if (buried && !best?.deep) return null;
    // Headroom counts from the ground you would stand on, so stepping uphill can never wedge you under a deck
    if (best && roof < best.h + BODY.height) return null;
    return best && best.walk && best.h >= y - (this.drop || step) ? best.h : null;
  }
  // Push a body out of anything solid. Returns the corrected [x, z] and whether it touched.
  push(x, z, y, r = BODY.radius) {
    let hit = false;
    for (let pass = 0; pass < 3; pass++) { let moved = false;
      for (const o of this.near(x, z)) { if (o.ground || y + BODY.height < (o.y || 0) || y + .1 > (o.y || 0) + o.h) continue;
        const [lx, lz] = spin(x - o.at[0], z - o.at[1], -(o.turn || 0)), hx = o.size[0] / 2, hz = o.size[1] / 2, cx = Math.max(-hx, Math.min(hx, lx)), cz = Math.max(-hz, Math.min(hz, lz));
        let dx = lx - cx, dz = lz - cz; const d = Math.hypot(dx, dz); if (d >= r - 1e-6) continue;
        let nx, nz;
        if (d > 1e-9) { nx = cx + dx / d * r; nz = cz + dz / d * r; }
        else if (hx - Math.abs(lx) < hz - Math.abs(lz)) { nx = Math.sign(lx || 1) * (hx + r); nz = lz; } else { nx = lx; nz = Math.sign(lz || 1) * (hz + r); }
        const [wx, wz] = spin(nx, nz, o.turn || 0); x = o.at[0] + wx; z = o.at[1] + wz; hit = moved = true; }
      if (!moved) break; }
    return { x, z, hit };
  }
  // Move a body, sliding along walls and edges. pos is {x, y, z}; returns the new position.
  move(pos, dx, dz) {
    let { x, y, z } = pos; const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .15)); dx /= n; dz /= n;
    const go = (ax, az) => { const p = this.push(x + ax, z + az, y), h = this.height(p.x, p.z, y); if (h == null || this.push(p.x, p.z, h).hit) return false; x = p.x; z = p.z; y = h; return true; };
    for (let i = 0; i < n; i++) if (!go(dx, dz) && !(dx && go(dx, 0)) && !(dz && go(0, dz))) break;
    return { x, y, z };
  }
}
