// The lettering sheet, shared by everything that has words on it. It has pages of 32 slots and grows by pages when it is full.
// Words stay after their last user has gone, until the room is needed, so a sign that comes back costs nothing.
import * as THREE from 'three';
import { uniforms } from '../engine/style.js';
import { Slots, place, PAGE, W, H, SIDE } from './slots.js';
export { place };

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/, slots = new Slots(), dirty = new Set();
// Added for the site: the room letters in the site's own title face
let face = 'sans-serif'; export const setFace = f => { face = f; again(); };
// How wide these words come out in their slot, in pixels, so a plate can be cut to fit them
export function widthOf(words) { sheet0(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.font = `800 96px ${face}`; return Math.min(940, pen.measureText(words).width); }
function sheet0() { if (!tex) sheet(); }
let tex = null, pen = null, shown = null, warned = false;
function sheet() {   // memory only: the words are sent one slot at a time
  tex?.dispose(); tex = new THREE.DataArrayTexture(null, SIDE, SIDE, slots.pages); tex.format = THREE.RedFormat; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.source.dataReady = false; tex.needsUpdate = true;
  tex.flush = flush; uniforms.uSigns.value = tex; again();
  if (!pen) { const c = document.createElement('canvas'); c.width = W; c.height = H; pen = c.getContext('2d', { willReadFrequently: true }); document.fonts?.addEventListener?.('loadingdone', again); }
}
const again = () => slots.list.forEach((s, i) => dirty.add(i));   // draw every word afresh: a larger sheet, a font that came late, or a lost graphics chip
// The browser joins and orders Arabic letters itself, as long as each text is drawn whole
export function write(x, words) {
  const arabic = ARABIC.test(words); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = arabic ? 'rtl' : 'ltr';
  x.font = arabic ? '900 88px "Geeza Pro", "Noto Kufi Arabic", "Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif' : `800 96px ${face}`;
  // Accents, rings and Arabic dots reach higher and lower than capitals: shrink and centre only when they would be cut
  const m = x.measureText(words), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, cut = 68 - up < 3 || 68 + down > H - 3, k = cut ? Math.min(1, (H - 8) / (up + down)) : 1;
  x.translate(W / 2, cut ? H / 2 + (up - down) / 2 * k : 68); x.scale(Math.min(k, 940 / m.width), k); x.fillText(words, 0, 0);
}
// Send new words to the graphics chip. The engine calls this before each picture
function flush(r) {
  const now = r.properties.get(tex); if (!now.__webglTexture || now.__version !== tex.version) r.initTexture(tex); const handle = r.properties.get(tex).__webglTexture; if (handle !== shown) { shown = handle; again(); }
  if (!dirty.size) return; const gl = r.getContext(); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const i of dirty) { const s = slots.list[i]; if (!s) continue; write(pen, s.words); const k = i % PAGE; gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, k % 2 * W, SIDE - ((k >> 1) + 1) * H, Math.floor(i / PAGE), W, H, 1, gl.RED, gl.UNSIGNED_BYTE, pen.canvas); }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); dirty.clear();
}
export function take(words) {
  const { i, fresh, grew } = slots.take(words); if (i < 0) { if (!warned) console.warn('The lettering sheet is full, so some signs are blank'); warned = true; return -1; }
  if (!tex || grew) sheet(); if (fresh) dirty.add(i); return i;
}
export const drop = i => slots.drop(i);
