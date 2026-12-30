// The explorer: a mind for a Figure. Turns intent into movement, or follows whatever is carrying them.
import { Figure } from './figure.js';
import { Mover, clamp } from './controls.js';
import { DEFAULT } from './look.js';

export class Player {
  constructor({ engine, world, controls, look = DEFAULT }) {
    Object.assign(this, { engine, world, controls, pos: { x: 0, y: 0, z: 0 }, turn: 180, free: true, pose: 'walk', carry: false, frame: null, inside: null, last: engine.t }); this.mover = new Mover();
    this.figure = new Figure({ engine, world, look }); this.f = t => this.#frame(t); engine.onFrame.push(this.f); this.#carried();
  }
  get group() { return this.figure.group; }
  get look() { return this.figure.look; }
  setLook(look) { this.figure.set(look); }
  // How fast they really go, in metres a second, whoever is moving them
  get speed() { return this.free ? this.mover.speed : this.pulled; }
  // Walk about inside something that moves (a world/frame.js Frame), or null to step off. Whoever moves it calls frame.set() first.
  board(frame) { this.frame = frame || null; this.inside = null; this.mover.halt(); this.#carried(); }
  place(s) { this.inside = null; Object.assign(this.pos, { x: s.at[0], y: s.y ?? 0, z: s.at[1] }); this.turn = s.turn || 0; this.mover.halt(); this.#carried(); this.figure.was = null; this.figure.step(0, this); }
  // What they hold hangs from hand; set carry to hold that arm up. gesture() is 'bite', 'cheer' or 'wave'.
  get hand() { return this.figure.hand; }
  gesture(name) { return this.figure.gesture(name); }
  show(v) { this.figure.show(v); }
  dispose() { const e = this.engine; e.onFrame = e.onFrame.filter(f => f !== this.f); this.figure.dispose(); }
  #carried() { this.pulled = 0; this.seen = { ...this.pos }; }
  // Lead when walking, so the camera follows; go last when carried, so the body sits on its bike and not a frame behind it
  #queue() { const e = this.engine, l = e.onFrame, own = l[this.free ? 0 : l.length - 1]; if (own !== this.f) { const rest = l.filter(f => f !== this.f); e.onFrame = this.free ? [this.f, ...rest] : [...rest, this.f]; } }
  #frame(t) {
    this.#queue();
    const dt = clamp(t - this.last, 0, .1); this.last = t;
    if (this.free) {
      if (this.pose !== 'walk') this.pose = 'walk';
      const fr = this.frame, off = fr ? fr.turn : 0; if (!fr) this.inside = null; else if (this.inside?.of !== fr) this.inside = { of: fr, pos: fr.toLocal(this.pos), turn: this.turn - off };
      // Measured inside the frame, so the carriage takes them along and its floor never slides underfoot. The camera has not moved yet: use the turn it was made with
      const e = this.engine.cam.matrixWorld.elements, yaw = Math.atan2(-e[8], -e[10]) - (fr ? (this.inside.seen ?? off) : 0) * Math.PI / 180, at = fr ? this.inside.pos : this.pos;
      const n = this.mover.step(dt, at, fr ? this.inside.turn : this.turn, this.controls.locked ? { x: 0, y: 0 } : this.controls.move, this.controls.run, yaw, fr ? fr.field : this.world.field);
      if (fr) { this.inside = { of: fr, pos: n.pos, turn: n.turn, seen: off }; Object.assign(this.pos, fr.toWorld(n.pos)); this.turn = n.turn + off; }
      else { const { x, y, z } = n.pos; Object.assign(this.pos, { x, y, z }); this.turn = n.turn; } this.controls.went?.(this.mover.gone); this.#carried();
    } else if (dt) { this.inside = null; this.mover.halt(); const gone = Math.hypot(this.pos.x - this.seen.x, this.pos.z - this.seen.z), v = gone > 6 ? 0 : gone / dt; this.pulled += (v - this.pulled) * Math.min(1, dt * 12); this.seen = { ...this.pos }; }
    this.figure.step(dt, this);
    // Out of the way when a wall squeezes the camera into their head
    const c = this.engine.cam.position, d = Math.hypot(c.x - this.pos.x, c.y - this.figure.y - 1.55, c.z - this.pos.z), rig = this.figure.rig; rig.visible = d > (rig.visible ? .8 : .95);
  }
}
