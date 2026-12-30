// Long jobs, done a little at a time so that no picture waits for them. A job is a generator: it does one small piece, then yields.
//   const job = engine.work.run(steps(), { rank: () => metres });   await job;   job.cancel();
// While pictures are being drawn, all jobs together get about `budget` ms after each one. When nothing is drawing (behind a loading
// screen, or in a hidden page) they run in bigger bites and get done sooner. A lower rank goes first.
export class Cancelled extends Error { constructor() { super('cancelled'); this.name = 'AbortError'; } }
const browser = typeof document !== 'undefined';
export class Work {
  constructor({ budget = 4.5, bite = 24, idle = 120, now = () => performance.now() } = {}) { Object.assign(this, { budget, bite, idle, now, jobs: [], beat: -Infinity, worst: 0, spent: 0 }); }
  run(steps, { rank = () => 0 } = {}) {
    const job = { steps, rank, live: true }; job.done = new Promise((yes, no) => { job.yes = yes; job.no = no; });
    this.jobs.push(job); this.#wake();
    const p = job.done; p.cancel = () => this.#end(job, () => { try { steps.return(); } finally { job.no(new Cancelled()); } }); return p;
  }
  // The engine calls this once after each picture
  pictured() { this.beat = this.now(); if (this.jobs.length) this.step(this.budget); }
  // Work for up to this many milliseconds. A single piece is never interrupted, so pieces must be small.
  step(ms) {
    const start = this.now(); let t = start, job = null, held = 0;
    while (this.jobs.length) {
      if (!job?.live || held++ > 32) { job = this.jobs[0]; if (this.jobs.length > 1) { let best = Infinity; for (const j of this.jobs) { const r = j.rank(); if (r < best) { best = r; job = j; } } } held = 0; }
      try { const { done, value } = job.steps.next(); if (done) this.#end(job, () => job.yes(value)); } catch (e) { this.#end(job, () => job.no(e)); }
      const n = this.now(); if (n - t > this.worst) this.worst = n - t; t = n; if (t - start >= ms) break;
    }
    this.spent += t - start; return t - start;
  }
  #end(job, tell) { if (!job.live) return; job.live = false; this.jobs = this.jobs.filter(j => j !== job); tell(); }
  // Keep going by ourselves while nobody is drawing. A hidden page slows timers down, but not messages.
  #wake() {
    if (this.awake) return; this.awake = true; let post;
    const go = () => {
      if (!this.jobs.length) { this.awake = false; return; }
      const quiet = this.now() - this.beat; if (quiet < this.idle) return void setTimeout(go, this.idle - quiet + 1);
      this.step(this.bite); post();
    };
    if (browser) { const c = this.line ||= new MessageChannel(); c.port1.onmessage = go; post = () => c.port2.postMessage(0); } else post = () => setTimeout(go);
    post();
  }
}
// Do a whole job at once
export function finish(steps) { for (;;) { const { done, value } = steps.next(); if (done) return value; } }
