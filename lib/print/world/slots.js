// Which words are where on the lettering sheet (lettering.js). Pure, so it is tested in Node.
export const PAGE = 32, W = 1024, H = 128, SIDE = 2048;
const FIRST = 4, LAST = 16;   // pages: 4 take 22 MB on the graphics chip, as the old sheet of 32 did

export class Slots {
  constructor(pages = FIRST, last = LAST) { this.pages = pages; this.last = last; this.list = []; this.of = new Map(); this.clock = 0; }
  // Take a slot for these words. Returns { i, fresh, grew }; i is -1 when every slot of the largest sheet is in use
  take(words) {
    let i = this.of.get(words), fresh = false, grew = false;
    if (i == null) { fresh = true;
      if (this.list.length < this.pages * PAGE) i = this.list.length;
      else { let old = Infinity; i = -1; this.list.forEach((s, k) => { if (!s.uses && s.at < old) { old = s.at; i = k; } }); if (i < 0) { if (this.pages >= this.last) return { i: -1 }; this.pages = Math.min(this.last, this.pages * 2); grew = true; i = this.list.length; } else this.of.delete(this.list[i].words); }
      this.list[i] = { words, uses: 0, at: 0 }; this.of.set(words, i); }
    this.list[i].uses++; return { i, fresh, grew };
  }
  drop(i) { const s = this.list[i]; if (s && s.uses > 0 && !--s.uses) s.at = ++this.clock; }
}
// Where a slot is, as [left, bottom, right, top]. Each page adds 2 to the first and third numbers; the shader takes it off again
export const place = i => { const page = Math.floor(i / PAGE), k = i % PAGE, u = page * 2 + k % 2 / 2, v = 1 - (k >> 1) / 16; return [u, v - 1 / 16, u + .5, v]; };
