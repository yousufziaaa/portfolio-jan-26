// Keys, mouse and touch, turned into intent. Also the pure walking maths, so it can be tested without a screen.
//   move {x: right, y: forward} never longer than 1    look {x: right, y: up} in radians
export const wrap = a => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;                 // radians, to -PI..PI
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);                               // same feel at any frame rate
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Which way in the world a push on the stick goes. yaw is where the camera looks: 0 is +z, a quarter turn is +x.
export function steer({ x, y }, yaw) {
  const l = Math.max(1, Math.hypot(x, y)), s = Math.sin(yaw), c = Math.cos(yaw);
  return { x: (s * y - c * x) / l, z: (c * y + s * x) / l };
}
export const PACE = { walk: 4.2, run: 8.5, start: 32, stop: 38, turn: 13 };
const part = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k;
// How legs move at a speed: jog and run (0 to 1), reach of a step, share of time each foot is down, where a step is centred
// under the body, and the length of a full cycle. A foot on the ground covers exactly the ground the body does, so it never skates;
// the cycle stays under two a second, so drawings held for a twelfth of a second never flutter.
export function gait(v) {
  const jog = part(v, 1.6, PACE.walk), run = part(v, PACE.walk, PACE.run), at = (a, b, c) => mix(mix(a, b, jog), c, run);
  const reach = at(.42 * Math.min(1, .4 + .35 * v), .48, .58), down = at(.6, .37, .24); return { jog, run, reach, down, centre: at(.06, .03, -.04), length: 2 * reach / down };
}
// Quick to start, quicker to stop. The world has the last word: speed is what was really covered, so nobody jogs into a wall.
export class Mover {
  constructor() { this.halt(); }
  halt() { this.x = this.z = this.speed = this.spin = this.gone = 0; }
  // Returns the new {pos, turn}; turn in degrees
  step(dt, pos, turn, move, run, yaw, field) {
    if (dt <= 0) { this.gone = 0; return { pos, turn }; }
    const d = steer(move, yaw), top = run ? PACE.run : PACE.walk, dx = d.x * top - this.x, dz = d.z * top - this.z, gap = Math.hypot(dx, dz);
    const faster = Math.hypot(d.x, d.z) * top > this.speed, k = gap ? Math.min(1, (faster ? PACE.start : PACE.stop) * dt / gap) : 0;
    this.x += dx * k; this.z += dz * k;
    const want = Math.hypot(this.x, this.z) * dt; let p = pos;
    if (want > 1e-6) p = field.move(pos, this.x * dt, this.z * dt); else this.x = this.z = 0;
    const gx = p.x - pos.x, gz = p.z - pos.z, went = Math.hypot(gx, gz); this.gone = Math.min(want, went);
    if (Math.hypot(gx - this.x * dt, gz - this.z * dt) > want * .02) { const q = Math.min(1, want / (went || 1)) / dt; this.x = gx * q; this.z = gz * q; }
    this.speed = this.gone / dt;
    let by = 0; if (Math.hypot(d.x, d.z) > .05) by = clamp(wrap(Math.atan2(d.x, d.z) - turn * Math.PI / 180) * ease(PACE.turn, dt), -16 * dt, 16 * dt);
    this.spin = by / dt; return { pos: p, turn: wrap(turn * Math.PI / 180 + by) * 180 / Math.PI };
  }
}

const GO = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const HELD = new Set([...Object.keys(GO), 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyR']);
const TYPING = 'input,select,textarea,dialog,[contenteditable]:not([contenteditable=false]),[role=dialog],[role=alertdialog]', PRESSING = 'button,a[href],summary,[role=button]';
// In a field or a dialog that is showing. A closed dialog can still hold the focus; that must not freeze anyone.
const busy = el => { const b = el?.closest?.(TYPING); return !!b && b.getClientRects?.().length !== 0; };
const TWICE = 300, REACH = 52, DEAD = .14, SPRINT = 1.3, MOUSE = .0045, TOUCH = .0065, KEYTURN = 2;
const CSS = `
.hw-offer{position:fixed;left:var(--offer-x,50%);bottom:var(--offer-y,calc(80px + env(safe-area-inset-bottom)));transform:translateX(-50%);z-index:5;display:flex;align-items:center;justify-content:center;gap:12px;width:max-content;max-width:min(420px,calc(100vw - 32px));min-height:56px;min-width:44px;padding:8px 20px;border:2px solid #2a0b4a;border-radius:4px;background:#fff3da;color:#2a0b4a;font:700 20px/1.15 var(--font-bricolage),system-ui,sans-serif;text-align:left;overflow-wrap:anywhere;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.hw-offer[hidden],.hw-stick[hidden]{display:none}
@media(hover:hover){.hw-offer:hover{background:#fff}}
.hw-offer:active{background:#ff3057}.hw-offer:focus-visible{outline:3px solid #2a0b4a;outline-offset:3px;box-shadow:0 0 0 3px #fff}
.hw-offer kbd{flex:none;min-width:28px;padding:5px 7px;border-radius:4px;background:#2a0b4a;color:#fff3da;font:700 16px/1 var(--font-bricolage),system-ui,sans-serif;text-align:center}
.hw-touch .hw-offer kbd{display:none}
.hw-stick{position:fixed;z-index:4;width:${REACH * 2}px;height:${REACH * 2}px;margin:${-REACH}px 0 0 ${-REACH}px;box-sizing:border-box;border:2px solid #2a0b4a;border-radius:50%;background:rgba(255,243,218,.45);pointer-events:none}
.hw-stick i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;box-sizing:border-box;border:2px solid #2a0b4a;border-radius:50%;background:#fff3da}
.hw-stick.run i{background:#ff3057}
.hw-stick b{position:absolute;left:50%;top:50%;margin:-13px 0 0 -26px;width:52px;border-radius:4px;background:#fff3da;color:#2a0b4a;font:700 16px/26px var(--font-bricolage),system-ui,sans-serif;text-align:center;opacity:0}
.hw-stick.far b{opacity:1}.hw-stick.run b{background:#ff3057}
.hw-run{position:fixed;z-index:5;right:max(12px,env(safe-area-inset-right));bottom:calc(100px + env(safe-area-inset-bottom));display:none;align-items:center;gap:8px;min-height:44px;min-width:64px;padding:0 14px;border:2px solid #2a0b4a;border-radius:4px;background:#fff3da;color:#2a0b4a;font:700 16px/1 var(--font-bricolage),system-ui,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.hw-run[hidden]{display:none}.hw-run svg{width:22px;height:18px;flex:none}.hw-run kbd{font:500 14px/1 var(--font-bricolage),system-ui,sans-serif}.hw-touch .hw-run kbd{display:none}
@media(hover:hover){.hw-run:hover{background:#fff}}.hw-run.on{background:#ff3057}.hw-run:active{transform:translateY(2px)}.hw-run:focus-visible{outline:3px solid #2a0b4a;outline-offset:3px;box-shadow:0 0 0 3px #fff}
@media(min-width:900px){.hw-run{bottom:calc(28px + env(safe-area-inset-bottom))}}
.hw-say{position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

export class Controls {
  #locked = false; #look = { x: 0, y: 0 }; #keys = new Set(); #offers = new Map(); #stick = null; #drags = new Map(); #off = []; #asked = null; #shown = null; #kept = false; #double = false; #last = null; #tapped = -1e4; #claims = []; #pressed = null; #touched = -1e4;
  constructor(canvas) {
    this.canvas = canvas; const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
    this.style = make('style', ''); this.style.textContent = CSS; document.head.append(this.style);
    this.button = make('button', 'hw-offer'); this.button.type = 'button'; this.button.hidden = true;
    this.label = make('span', ''); const key = make('kbd', ''); key.textContent = 'E'; key.setAttribute('aria-hidden', 'true'); this.button.append(key, this.label);
    this.ring = make('div', 'hw-stick'); this.ring.hidden = true; this.ring.setAttribute('aria-hidden', 'true'); this.knob = make('i', ''); this.tag = make('b', ''); this.tag.textContent = 'Run'; this.ring.append(this.knob, this.tag);
    // Shows when they are running and how to; pressing it keeps them running. It arrives once they have walked a little.
    this.runner = make('button', 'hw-run'); this.runner.type = 'button'; this.runner.hidden = true; this.runner.setAttribute('aria-pressed', 'false'); this.walked = 0;
    const word = make('span', ''), shift = make('kbd', ''); word.textContent = 'Run'; shift.textContent = 'Shift'; shift.setAttribute('aria-hidden', 'true'); this.runner.append(word, shift);
    this.say = make('div', 'hw-say'); this.say.setAttribute('role', 'status'); document.body.append(this.button, this.runner, this.ring, this.say);
    this.was = { touch: canvas.style.touchAction, select: canvas.style.userSelect }; canvas.style.touchAction = 'none'; canvas.style.userSelect = 'none';
    const on = (o, names, f, opt) => names.split(' ').forEach(n => { o.addEventListener(n, f, opt); this.#off.push(() => o.removeEventListener(n, f, opt)); });
    on(window, 'keydown', e => this.#down(e)); on(window, 'keyup', e => { this.#keys.delete(e.code); this.#easeOff(); this.#letGo(e.code); });
    on(window, 'blur', () => this.clear()); on(document, 'visibilitychange', () => { if (document.hidden) this.clear(); });
    on(document, 'focusin', e => { if (busy(e.target)) this.clear(); });
    on(this.button, 'click', e => { if (!this.#claims.length) { if (e.timeStamp - this.#touched > 700) this.act(); } else if (e.timeStamp - this.#touched > 700) { this.#push('click'); this.#letGo('click'); } });
    on(this.button, 'pointerdown', e => { if (e.button || !this.#claims.length) return; this.#touched = e.timeStamp; try { this.button.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } this.#push('p' + e.pointerId); });
    on(this.button, 'pointerup pointercancel lostpointercapture', e => { if (this.#pressed === 'p' + e.pointerId) { this.#touched = e.timeStamp; this.#letGo(); } });
    // A second finger gets no click while the first is on the stick, so touch acts at once
    on(this.runner, 'pointerdown', e => { if (e.button) return; e.preventDefault(); this.#tapped = e.timeStamp; this.keepRunning(!this.#kept); });
    on(this.runner, 'click', e => { if (e.timeStamp - this.#tapped > 700) this.keepRunning(!this.#kept); });
    on(canvas, 'pointerdown', e => this.#press(e)); on(canvas, 'pointermove', e => this.#drag(e)); on(canvas, 'pointerup pointercancel lostpointercapture', e => this.#lift(e));
    on(canvas, 'contextmenu', e => e.preventDefault());
  }
  get locked() { return this.#locked; }
  set locked(v) { v = !!v; if (v === this.#locked) return; this.#locked = v; this.clear(); this.#show(); this.#mark(); }
  get move() {
    let x = 0, y = 0; if (this.#locked) return { x, y };
    for (const k of this.#keys) if (GO[k]) { x += GO[k][0]; y += GO[k][1]; }
    x = clamp(x, -1, 1); y = clamp(y, -1, 1); if (this.#stick) { x += this.#stick.x; y += this.#stick.y; }
    const l = Math.max(1, Math.hypot(x, y)); return { x: x / l, y: y / l };
  }
  get run() { return !this.#locked && (this.#keys.has('ShiftLeft') || this.#keys.has('ShiftRight') || this.#kept || this.#double || !!this.#stick?.run); }
  keepRunning(v) { this.#kept = !!v; this.#mark(); }
  // The player says how far they went, so the Run button can arrive in its own time
  went(d) { this.walked += d; this.#mark(); }
  #mark() { const r = this.run, h = this.#locked || this.walked < 6; if (this.runner.hidden !== h) this.runner.hidden = h; if (r !== this.lit) this.runner.classList.toggle('on', this.lit = r); if (this.#kept !== this.held) this.runner.setAttribute('aria-pressed', String(this.held = this.#kept)); }
  // A double tap lasts until every direction is let go
  #easeOff() { if (![...this.#keys].some(k => GO[k])) this.#double = false; }
  // Gathered since last asked. Q and R turn the view for people without a pointer.
  takeLook(now = performance.now()) {
    const l = this.#look, dt = this.#asked == null ? 0 : clamp((now - this.#asked) / 1000, 0, .1); this.#asked = now; this.#look = { x: 0, y: 0 };
    l.x += (this.#keys.has('KeyR') - this.#keys.has('KeyQ')) * KEYTURN * dt; return l;
  }
  // Let go of everything held
  clear() { this.#letGo(); this.#keys.clear(); this.#double = false; this.#last = null; this.#look = { x: 0, y: 0 }; this.#drags.clear(); this.#stick = null; this.ring.hidden = true; }

  offer(id, o) { this.#offers.set(id, o); this.#show(); }
  withdraw(id) { if (this.#offers.delete(id)) this.#show(); }
  get best() { let b = null; if (!this.#locked) for (const o of this.#offers.values()) if (!b || (o.distance ?? Infinity) < (b.distance ?? Infinity)) b = o; return b; }
  // Lend the main action, key and button, to something that needs press and release: fn(true) then fn(false). It works while
  // locked too, so whoever holds it can also stop the walking. Call what it returns to give it back. The latest claim wins.
  claim(fn, label = 'Press and hold') { this.#letGo(); const c = { fn, label }; this.#claims.push(c); this.#show(); return () => { const i = this.#claims.indexOf(c); if (i < 0) return; if (this.#pressed != null && i === this.#claims.length - 1) this.#letGo(); this.#claims.splice(i, 1); this.#show(); }; }
  #push(by) { const c = this.#claims.at(-1); if (!c || this.#pressed != null) return; this.#pressed = by; c.fn(true); }
  #letGo(by = this.#pressed) { if (this.#pressed == null || by !== this.#pressed) return; this.#pressed = null; this.#claims.at(-1)?.fn(false); }
  act() { const b = this.best; if (b) { b.run(); this.#show(); } return !!b; }
  #show() { const t = this.#claims.at(-1)?.label ?? this.best?.label ?? null; if (t === this.#shown) return; this.#shown = t; this.button.hidden = t == null; if (t != null) this.label.textContent = t; this.say.textContent = t == null ? '' : `${t} available`; }

  #down(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) { this.#double = false; this.#letGo(); return this.#keys.clear(); }          // shortcuts; macOS also swallows the key-up
    const main = e.code === 'KeyE' || e.code === 'Enter' || e.code === 'NumpadEnter';
    if (this.#claims.length && !e.defaultPrevented && !e.isComposing && !busy(e.target)) { const press = e.target?.closest?.(PRESSING), own = e.target === this.button;
      if (e.code === 'KeyE' || (main && (own || !press)) || (own && e.code === 'Space')) { e.preventDefault(); if (!e.repeat) this.#push(e.code); return; } }
    if (this.#locked || e.defaultPrevented || e.isComposing || busy(e.target)) return;
    if (main) {
      if (e.repeat || (e.code !== 'KeyE' && e.target?.closest?.(PRESSING))) return;   // Enter on a focused button already presses it
      if (this.act()) e.preventDefault(); return;
    }
    if (!HELD.has(e.code)) return; if (e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return;
    if (GO[e.code]) { const l = this.#last; if (l?.code === e.code && e.timeStamp - l.at < TWICE) this.#double = true; this.#last = { code: e.code, at: e.timeStamp }; }   // tap twice to run
    this.#keys.add(e.code);
  }
  #press(e) {
    if (e.button) return; const touch = e.pointerType !== 'mouse'; document.documentElement.classList.toggle('hw-touch', touch);
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    const box = this.canvas.getBoundingClientRect();
    if (touch && !this.#locked && !this.#stick && e.clientX - box.left < box.width / 2) {
      this.#stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, run: false };
      this.ring.style.left = e.clientX + 'px'; this.ring.style.top = e.clientY + 'px'; this.knob.style.transform = ''; this.ring.classList.remove('run', 'far'); this.ring.hidden = false;
    } else this.#drags.set(e.pointerId, { x: e.clientX, y: e.clientY, k: touch ? TOUCH : MOUSE });
  }
  #drag(e) {
    const s = this.#stick, d = this.#drags.get(e.pointerId);
    if (s?.id === e.pointerId) {
      const x = (e.clientX - s.ox) / REACH, y = (s.oy - e.clientY) / REACH, l = Math.hypot(x, y), to = l < DEAD ? 0 : Math.min(1, (l - DEAD) / (1 - DEAD)) / l, c = Math.min(1, 1 / (l || 1)) * REACH;
      s.x = x * to; s.y = y * to; s.run = l > (s.run ? SPRINT - .15 : SPRINT);  // push past the ring to run
      this.knob.style.transform = `translate(${x * c}px,${-y * c}px)`; this.ring.classList.toggle('run', s.run); this.ring.classList.toggle('far', l > .8);
      if (l > .8) this.tag.style.transform = `translate(${x / l * REACH * 1.62}px,${-y / l * REACH * 1.62}px)`;   // out past the ring, where to push
    } else if (d) { this.#look.x += (e.clientX - d.x) * d.k; this.#look.y += (d.y - e.clientY) * d.k; d.x = e.clientX; d.y = e.clientY; }
  }
  #lift(e) { this.#drags.delete(e.pointerId); if (this.#stick?.id === e.pointerId) { this.#stick = null; this.ring.hidden = true; } }
  dispose() {
    this.clear(); this.#claims = []; this.#offers.clear(); this.#off.forEach(f => f()); this.#off = []; for (const o of [this.style, this.button, this.runner, this.ring, this.say]) o.remove();
    this.canvas.style.touchAction = this.was.touch; this.canvas.style.userSelect = this.was.select; document.documentElement.classList.remove('hw-touch');
  }
}
