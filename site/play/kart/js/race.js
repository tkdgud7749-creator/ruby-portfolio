/* ============================================================
   one race: eight karts on the grid, two laps, places, prizes.
   No drawing in here either, so that whole races can be checked as numbers.
   ============================================================ */
'use strict';

const LAPS = 2, STEP_T = 1 / 60, CAST = ['pink', 'jay', 'sea', 'gun', 'chae', 'rin', 'yui', 'kaito'];
const PRIZE = [0, 150, 220, 300, 400, 550];                      // coins for the first place, by stars
const prize = (stars, place) => Math.round(PRIZE[stars] * (place === 1 ? 1 : place === 2 ? 0.7 : place === 3 ? 0.5 : 0.25) / 5) * 5;
const SKILL = [0, [0.12, 0.5], [0.2, 0.62], [0.3, 0.74], [0.42, 0.88], [0.55, 1]];      // weakest and strongest rival, by stars

class Race {
  constructor(course, me, seed = (Math.random() * 1e6) | 0) {
    this.c = course; this.seed = seed; let s = seed + 1; const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647, [lo, hi] = SKILL[course.map.stars], rest = CAST.filter(i => i !== me); for (let i = rest.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; }
    // the strongest stand in front; you start sixth
    const grid = rest.slice(); grid.splice(5, 0, me); this.karts = grid.map((id, k) => { const r = new Kart(course, id); r.place(5 + k * 4.4, (k % 2 ? 1 : -1) * Math.min(3.4, course.map.half * 0.42)); return r; }); this.me = this.karts[5]; this.ai = new Map(); let n = 0; for (const k of this.karts) if (k !== this.me) { this.ai.set(k, new Driver(k, hi - (hi - lo) * n / 6, seed % 1000 + n * 37 + 5)); n++; }
    this.t = -3.6; this.steps = 0; this.over = false; this.order = this.karts.slice(); this.laps = []; this.events = [];
  }
  get going() { return this.t >= 0; }
  step(input) {
    const L = this.c.len; this.t += STEP_T; this.steps++; const me = this.me;
    if (!this.going) { for (const k of this.karts) k.in = { gas: 0, steer: 0, drift: false, boost: false }; return; }
    for (const k of this.karts) {
      const d = this.ai.get(k); if (d) { d.drive(STEP_T); if (this.steps < 90 + d.q % 40) k.in.boost = false; if (k !== me && !me.done) k.rub *= Math.max(0.955, Math.min(1.05, 1 - (k.m - me.m) / 1600)); if (k.done) { k.rub *= 0.8; k.in.boost = false; } } else Object.assign(k.in, input);
      k.step(STEP_T); k.time += STEP_T; const lap = Math.floor(k.m / L); if (k === me && lap > k.lap && !k.done) { this.laps.push(this.t - this.laps.reduce((a, b) => a + b, 0)); this.events.push('lap'); } k.lap = Math.max(k.lap, lap); if (!k.done && k.m >= L * LAPS) { k.done = this.t; if (k === me) { this.over = true; this.events.push('end'); const a = new Driver(me, 0.4, 9); this.ai.set(me, a); } }
    }
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const p = bump(this.karts[i], this.karts[j]); if (p > 1.5 && (this.karts[i] === me || this.karts[j] === me)) this.events.push('bump'); }
    this.order.sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.m - a.m);
  }
  place(k = this.me) { return this.order.indexOf(k) + 1; }
  // when somebody is not in yet, their time is worked out from how fast they were
  table() { const L = this.c.len * LAPS; return this.order.map(k => ({ id: k.id, me: k === this.me, t: k.done || this.t + (L - k.m) / Math.max(18, k.m / Math.max(1, this.t)) })).sort((a, b) => a.t - b.t); }
}
