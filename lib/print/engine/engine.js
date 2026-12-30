// Runtime: held-frame clock, render passes, burst state, and automatic quality.
import * as THREE from 'three';
import { Work } from './work.js';
import { uniforms as U, printMaterial, smoothMaterial, glowMaterial, skyMesh, PRESETS } from './style.js';

export class Engine {
  constructor(canvas, { calm = false } = {}) {
    THREE.ColorManagement.enabled = false;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .3, 700);
    this.sky = skyMesh(); this.scene.add(this.sky);
    this.calm = calm; this.toSun = new THREE.Vector3(); this.hold = 2; this.t = 0; this.last = 0; this.tick = -1; this.world = 0; this.age = 99;
    this.quality = 1; this.frames = []; this.onTick = []; this.onFrame = []; this.paused = false;
    this.work = new Work(); this.dock = new THREE.Scene(); this.dock.matrixWorldAutoUpdate = false;   // long jobs, a little after each picture; and where new blocks are sent to the graphics chip
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType });
    this.rt.textures[0].type = THREE.UnsignedByteType;
    this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter;
    this.print = printMaterial(this.rt);
    this.post = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.print); q.frustumCulled = false; this.post.add(q);
    this.page = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.smooth = new THREE.Scene(); const s = new THREE.Mesh(q.geometry, smoothMaterial(this.page.texture)); s.frustumCulled = false; this.smooth.add(s);
    this.glow = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })); this.lamps = new THREE.Scene(); this.gather = glowMaterial(); const l = new THREE.Mesh(q.geometry, this.gather); l.frustumCulled = false; this.lamps.add(l); this.shine = 1;   // 0 turns spilled light off
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene.matrixWorldAutoUpdate = false;   // draw() places everything once per frame, not once per pass
    // Sun shadows, sharp for about 60 m around the point of interest and coarse for the whole district. Still things are kept in
    // saved maps, redrawn only when the light moves or something still comes or goes. Each held drawing copies those and adds what moves
    const map = n => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat }); };
    this.srt = map(2048); this.wrt = map(1024); this.stillMap = map(2048); this.wideStillMap = map(1024); this.still = []; this.moved = new WeakMap();
    this.sun = new THREE.OrthographicCamera(-62, 62, 48, -48, 1, 220); this.wideSun = new THREE.OrthographicCamera(-190, 190, 150, -150, 1, 560);
    U.uShadow.value = this.srt.depthTexture; U.uWide.value = this.wrt.depthTexture; this.light(2, -36);
    const flat = () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); this.depthMat = flat(); this.depthMany = flat(); this.depthSkin = flat();
    // If the phone takes the graphics chip away and gives it back, Three.js re-sends everything; the shadow maps must be redrawn too
    canvas.addEventListener('webglcontextrestored', () => { this.stale = this.wideStale = true; });
    this.look('comic'); this.sized = () => this.resize(); addEventListener('resize', this.sized); this.resize();
  }
  // Centre the sun's shadow on a point, in steps, so the saved maps last while someone walks
  light(x, z) {
    const near = Math.round(x / 8) + ',' + Math.round(z / 8), wide = Math.round(x / 32) + ',' + Math.round(z / 32);
    const aim = (cam, step, reach, size, m) => {
      const c = new THREE.Vector3(Math.round(x / step) * step, 0, Math.round(z / step) * step); cam.position.copy(U.uSun.value).multiplyScalar(reach).add(c); cam.lookAt(c); cam.updateMatrixWorld();
      // Land on whole shadow pixels, so the edges of still shadows do not twitch at each step
      const e = cam.matrixWorld.elements, side = new THREE.Vector3(e[0], e[1], e[2]), up = new THREE.Vector3(e[4], e[5], e[6]), w = (cam.right - cam.left) / size, h = (cam.top - cam.bottom) / size, a = cam.position.dot(side), b = cam.position.dot(up);
      cam.position.addScaledVector(side, Math.round(a / w) * w - a).addScaledVector(up, Math.round(b / h) * h - b); cam.updateMatrixWorld();
      m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); };
    if (this.lit !== near) { this.lit = near; this.stale = true; aim(this.sun, 8, 110, 2048, U.uShadowM.value); }
    if (this.wideLit !== wide) { const [a, b] = this.wideLit?.split(',') || []; this.jumped ||= !this.wideLit || Math.abs(a - Math.round(x / 32)) + Math.abs(b - Math.round(z / 32)) > 2;
      this.wideLit = wide; this.wideStale = true; this.aimWide = () => aim(this.wideSun, 32, 280, 1024, U.uWideM.value); }   // aimed only as its map is drawn, so the two always agree
  }
  // Indoors: no sky, no sun and no shadows, but one even light. room.hide() lists what to leave out of every picture; null goes back outdoors
  enter(room) { this.room = room || null; U.uIndoor.value = room ? 1 : 0; this.stale = this.wideStale = true; }
  look(p) { const s = typeof p === 'string' ? PRESETS[p] : p; this.style = { ...this.style, ...s };
    U.uDot.value = this.style.dot; U.uInk.value = this.style.ink; U.uMis.value = this.style.misprint; U.uSoft.value = this.style.soft; }
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return;
    // Never shade more than about 2.4 million pixels, whatever the screen
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (w * h))) * this.quality;
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
    const W = Math.floor(w * dpr), H = Math.floor(h * dpr); this.rt.setSize(W, H); this.print.uniforms.uRes.value.set(W, H);
    this.cam.aspect = w / h; this.cam.fov = w / h < .8 ? 66 : w / h < 1.25 ? 58 : 50; this.cam.updateProjectionMatrix();
    U.uPx.value = dpr; U.uFocal.value = H / 2 / Math.tan(this.cam.fov * Math.PI / 360);
  }
  // Tear the print open at a screen position (-1..1)
  burst(x, y, targets) {
    if (this.age < 1.3) return false;
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x, y), this.cam); ray.far = 60;
    const hit = ray.intersectObjects(targets, false)[0];
    U.uOrigin.value.copy(hit ? hit.point : ray.ray.at(32, new THREE.Vector3()));
    this.print.uniforms.uHit.value.set(x / 2 + .5, y / 2 + .5);
    U.uFrom.value = this.world; this.world = 1 - this.world; U.uTo.value = this.world;
    this.age = this.calm ? 90 : 0; return true;
  }
  // Optional: prepare everything in the scene ahead of its first appearance. Await it behind a loading screen or before a place is shown
  async warm() {
    const r = this.r, was = r.getRenderTarget(); r.setRenderTarget(this.rt); const a = r.compileAsync(this.scene, this.cam);
    r.setRenderTarget(null); const b = r.compileAsync(this.post, this.flat), c = r.compileAsync(this.smooth, this.flat), d = r.compileAsync(this.lamps, this.flat); r.setRenderTarget(was); await Promise.all([a, b, c, d]);
  }
  // Send new meshes to the graphics chip, one a step, before they are first seen. Drawing nothing of them is enough
  *send(meshes) {
    for (const m of meshes) { const r = this.r, was = r.getRenderTarget(), { start, count } = m.geometry.drawRange, mat = m.material, cull = m.frustumCulled;
      this.dock.children = [m]; m.material = this.depthMat; m.frustumCulled = false; m.geometry.setDrawRange(0, 0); const clear = r.autoClear; r.autoClear = false;
      try { r.setRenderTarget(this.crumb ||= new THREE.WebGLRenderTarget(1, 1)); r.render(this.dock, this.flat); } finally { r.autoClear = clear; r.setRenderTarget(was); this.dock.children = []; m.material = mat; m.frustumCulled = cull; m.geometry.setDrawRange(start, count); }
      yield; }
  }
  start() { this.r.setAnimationLoop(now => this.frame(now)); }
  // Added for the site: a page can leave, so everything has to let go
  dispose() {
    this.r.setAnimationLoop(null); removeEventListener('resize', this.sized); this.onTick = []; this.onFrame = [];
    this.scene.traverse(o => o.geometry?.dispose()); for (const t of [this.rt, this.page, ...this.glow, this.srt, this.wrt, this.stillMap, this.wideStillMap]) t.dispose();
    this.r.dispose(); this.r.forceContextLoss(); THREE.ColorManagement.enabled = true;
  }
  frame(now) {
    const dt = Math.min(.1, (now - this.last) / 1000 || 0); this.last = now;
    if (!document.hidden) this.govern(dt);
    if (!this.paused) this.t += dt; this.age += dt;
    this.draw();
  }
  draw() {
    const step = this.hold / 24, k = Math.floor(this.t / step), fresh = k !== this.tick, a = this.age;
    if (fresh) { this.tick = k; U.uTick.value = k % 97; U.uTime.value = k * step; for (const f of this.onTick) f(k * step); }
    U.uAge.value = Math.floor(a / step) * step;
    U.uRadius.value = a > 2.6 ? 1e4 : a * 26 + a * a * 62;
    U.uHop.value = a > 2.6 ? 0 : 1.1 * Math.exp(-a * .8);
    for (const f of this.onFrame) f(this.t);
    const r = this.r; r.info.reset(); U.uSigns.value?.flush?.(r);   // new lettering
    const left = this.room ? this.room.hide().filter(o => o.visible) : []; for (const o of left) o.visible = false;
    this.scene.updateMatrixWorld(); this.cam.updateMatrixWorld();
    if (this.room ? !this.mapped : fresh || this.stale || this.wideStale) { this.#shadows(); this.mapped = true; }   // the maps must exist even when the first picture is indoors
    const up = this.print.uniforms.uSunUp.value, sun = this.toSun.copy(U.uSun.value).transformDirection(this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert()); up.set(sun.x, sun.y); up.lengthSq() > .01 ? up.normalize() : up.set(0, 1);
    r.setRenderTarget(this.rt); r.render(this.scene, this.cam); for (const o of left) o.visible = true;
    this.#light(Math.max(U.uFrom.value * (U.uRadius.value < 1e4 ? 1 : 0), U.uTo.value));
    // Below about 1.5 pixels per point, steps in the ink show: print to a page first, then smooth the ink. Skipped on a device already struggling
    const rough = U.uPx.value < 1.45 && this.style.ink > 0 && this.quality > .8, { width, height } = this.rt; if (rough && (this.page.width !== width || this.page.height !== height)) this.page.setSize(width, height);
    this.print.uniforms.uKeep.value = rough ? 1 : 0; r.setRenderTarget(rough ? this.page : null); r.render(this.post, this.flat); if (rough) { r.setRenderTarget(null); r.render(this.smooth, this.flat); }
    this.work.pictured();
  }
  // Everything that throws a shadow, sorted into still and moving. Big meshes that have never moved count as still; userData.still = true or false decides otherwise
  #casters(o, still, moving) {
    if (!o.visible || o === this.sky || o.userData.noShadow) return;
    if ((o.isMesh || o.isPoints || o.isLine) && o.layers.mask & 1 && o.material.visible !== false) {
      const flag = o.userData.still, big = o.blocks || (o.geometry.index?.count >= 6000 && !o.isInstancedMesh && !o.isSkinnedMesh && !o.customDepthMaterial); let rests = flag ?? big;
      if (rests && flag !== true) { const was = this.moved.get(o); if (!was) this.moved.set(o, o.matrixWorld.clone()); else if (was === true || !was.equals(o.matrixWorld)) { this.moved.set(o, true); rests = false; } }
      if (o.blocks) { for (const b of o.blocks) { b.material = o.material; b.customDepthMaterial = o.customDepthMaterial; (rests ? still : moving).push(b); } } else (rests ? still : moving).push(o);
    }
    for (const c of o.children) if (!o.blocks?.includes(c)) this.#casters(c, still, moving);
  }
  #cast(list, cam, map, clear) {
    const r = this.r, was = list.map(o => [o.material, o.layers.mask]); r.setRenderTarget(map); if (clear) r.clear();
    for (const o of list) { o.material = o.customDepthMaterial || (o.isInstancedMesh ? this.depthMany : o.isSkinnedMesh ? this.depthSkin : this.depthMat); o.layers.enable(31); }
    if (list.length) { cam.layers.set(31); r.autoClear = false; r.render(this.scene, cam); r.autoClear = true; }
    list.forEach((o, i) => { o.material = was[i][0]; o.layers.mask = was[i][1]; });
  }
  #shadows() {
    const r = this.r, gl = r.getContext(), still = [], moving = []; this.#casters(this.scene, still, moving);
    if (still.length !== this.still.length || still.some((o, i) => o !== this.still[i])) { this.still = still; this.stale = this.wideStale = true; }
    // Two maps in one picture would be felt while walking: the far one waits for the next, unless someone has just arrived from far away
    const near = this.stale, wide = this.wideStale && (!near || !this.mapped || this.jumped); this.jumped = false;
    if (near) this.#cast(still, this.sun, this.stillMap, true);
    if (wide) { this.aimWide?.(); this.aimWide = null; } if (wide) this.#cast(still, this.wideSun, this.wideStillMap, true);
    const copy = (from, to) => { r.initRenderTarget(from); r.setRenderTarget(to); const fb = m => r.properties.get(m).__webglFramebuffer, n = to.width;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from)); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(to)); };
    copy(this.stillMap, this.srt); this.#cast(moving, this.sun, this.srt);
    // People are smaller than a pixel of the coarse map; trams and cars are not
    const large = moving.filter(o => { if (o.isInstancedMesh) return false; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); return o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 1.2; });
    if (wide || large.length || this.wideHad) { copy(this.wideStillMap, this.wrt); this.#cast(large, this.wideSun, this.wrt); this.wideHad = large.length > 0; }
    this.stale = false; this.wideStale &&= !wide;
  }
  // Light spilled by lamps, signs and lit windows, only in the world after a burst. 120 rows high, so it costs little on any screen
  #light(on) {
    const r = this.r, [a, b] = this.glow, u = this.gather.uniforms, p = this.print.uniforms; p.uGlow.value = this.quality > .6 ? on * this.shine : 0; if (!p.uGlow.value) return;
    const h = 120, w = Math.max(1, Math.round(h * this.rt.width / this.rt.height)); if (a.width !== w) { a.setSize(w, h); b.setSize(w, h); }
    const pass = (from, to, x, y) => { u.tIn.value = from; u.uStep.value.set(x, y); r.setRenderTarget(to); r.render(this.lamps, this.flat); };
    pass(this.rt.textures[0], a, 0, 0); pass(a.texture, b, 1.7 / w, 0); pass(b.texture, a, 0, 1.7 / h); p.tGlow.value = a.texture;
  }
  // Slow device: lower the internal resolution in steps, never the frame hold.
  // A temporary stall recovers; a level that proves too heavy twice is not tried again.
  govern(dt) {
    this.frames.push(dt); if (this.frames.length < 60) return;
    const mid = this.frames.sort((x, y) => x - y)[30]; this.frames = []; this.fps = 1 / mid;
    if (mid > .021 && this.quality > .45) { this.fails = (this.fails || 0) + (this.raised ? 1 : 0); this.raised = false; this.good = 0; this.quality *= .82; this.resize(); }
    else if (mid < .0185 && this.quality < 1 && (this.fails || 0) < 2 && (this.good = (this.good || 0) + 1) > 4) { this.good = 0; this.raised = true; this.quality = Math.min(1, this.quality / .82); this.resize(); }
  }
}
