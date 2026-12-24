/* ============================================================
   how a kart moves, and the drivers of the other seven.
   Nothing here draws: the checks run whole races without a browser.
   h = where the nose points, a = where the kart really goes; in a drift the two differ,
   and that difference (slip) both turns the kart sharply and fills the gauge.
   turn > 0 = to the left
   ============================================================ */
'use strict';

const CAR = {
  top: 30, boost: 41, accel: 15, push: 46, brake: 34, back: 9,
  turn: 0.86, turnSlow: 1.6,               // steering without a drift, at full speed and slowly (rad/s)
  slipMin: 0.2, slipMax: 0.78, carve: 3.1, slipIn: 5.2, drag: 0.27,
  gauge: 50, boostFor: 2.7, slots: 2, grav: 30, minDrift: 11, body: 1.3
};
// how the eight differ. Small on purpose: the driver decides, not the choice.
const STATS = {
  pink: { top: 1.0, accel: 1.0, turn: 1.0, gauge: 1.0 }, jay: { top: 0.985, accel: 1.03, turn: 1.06, gauge: 1.0 }, sea: { top: 0.99, accel: 1.1, turn: 1.02, gauge: 0.98 }, gun: { top: 1.018, accel: 0.92, turn: 0.96, gauge: 0.98 },
  chae: { top: 0.99, accel: 0.98, turn: 0.99, gauge: 1.1 }, rin: { top: 1.008, accel: 0.98, turn: 1.0, gauge: 1.02 }, yui: { top: 0.98, accel: 1.06, turn: 1.04, gauge: 1.05 }, kaito: { top: 1.012, accel: 0.96, turn: 1.02, gauge: 0.95 }
};

class Kart {
  constructor(course, id) { this.c = course; this.id = id; this.s = STATS[id] || STATS.pink; this.in = { gas: 0, steer: 0, drift: false, boost: false }; this.hits = 0; this.falls = 0; this.used = {}; this.place(0, 0); }

  // on the main road, `back` metres before the start line and `side` metres from the middle
  place(back, side) {
    const M = this.c.main, i = M.at(Math.round(this.c.start - back / M.gap)); this.r = M; this.i = i; this.side = side; this.h = this.a = M.a[i]; this.x = M.x[i] + Math.cos(this.h) * side; this.z = M.z[i] - Math.sin(this.h) * side; this.y = M.y[i];
    this.v = 0; this.vy = 0; this.air = false; this.slip = 0; this.dir = 0; this.gauge = 0; this.stock = 0; this.boost = 0; this.wait = 0; this.held = false; this.st = 0; this.m = back ? -back : 0; this.lap = 0; this.time = 0; this.done = 0; this.wrong = 0; this.rub = 1; this.hurt = 0; this.last = this.c.meters(M, i, 0);
  }
  get drifting() { return this.dir !== 0; }

  step(dt) {
    const I = this.in, S = this.s, C = CAR; this.hit = 0; this.boosted = false; this.full = false;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.back(); return; }
    // the driver's hands are not instant
    this.st += Math.max(-dt * 7.5, Math.min(dt * 7.5, I.steer - this.st));
    if (I.boost && !this.held && this.stock > 0 && this.boost <= 0.25) { this.stock--; this.boost = C.boostFor; this.boosted = true; this.v = Math.max(this.v, Math.min(C.top, this.v + 5)); } this.held = I.boost;
    if (this.boost > 0) this.boost -= dt; if (this.hurt > 0) this.hurt -= dt;
    const on = this.boost > 0, top = (on ? C.boost : C.top) * S.top * this.rub, sp = Math.abs(this.v);
    // drift: starts with the button and a direction, ends with the button
    if (!this.dir) { if (I.drift && Math.abs(this.st) > 0.3 && this.v > C.minDrift && !this.air) { this.dir = Math.sign(this.st); this.slip = 0; } } else if (!I.drift || this.v < C.minDrift * 0.7) this.dir = 0;
    const slowed = 1 - C.drag * Math.abs(this.slip), goal = top * slowed;
    if (!this.air) {
      if (I.gas > 0) { if (this.v < goal) this.v += (on ? C.push : C.accel * S.accel) * Math.min(1, 1.25 - this.v / goal) * dt * I.gas; else this.v += (goal - this.v) * Math.min(1, dt * (on ? 3 : 1.5)); }
      else if (I.gas < 0) { if (this.v > 0.5) this.v -= C.brake * dt; else this.v = Math.max(-C.back, this.v - 10 * dt); } else this.v -= this.v * Math.min(1, dt * 0.7);
    }
    if (!this.air) {
      if (this.dir) {
        const t = this.dir * (C.slipMin + (C.slipMax - C.slipMin) * Math.max(0, Math.min(1, (this.st * this.dir + 0.35) / 1.35))) * S.turn; this.slip += (t - this.slip) * Math.min(1, dt * C.slipIn); const w = C.carve * this.slip; this.a += w * dt; this.h = this.a + this.slip;
        const more = Math.abs(this.slip) * this.v * dt * S.gauge * 1.15; if (this.stock < C.slots) { this.gauge += more; if (this.gauge >= C.gauge) { this.gauge -= C.gauge; this.stock++; this.full = true; if (this.stock >= C.slots) this.gauge = 0; } }
      } else {
        this.slip = wrap(this.h - this.a); this.slip -= this.slip * Math.min(1, dt * 6.5); const k = Math.min(1, sp / C.top), w = this.st * (C.turnSlow + (C.turn - C.turnSlow) * k) * S.turn * Math.min(1, sp / 5) * Math.sign(this.v || 1); this.a += w * dt; this.h = this.a + this.slip;
      }
    }
    const vx = Math.sin(this.a) * this.v, vz = Math.cos(this.a) * this.v; this.x += vx * dt; this.z += vz * dt; this.floor(dt); if (this.wait <= 0) this.walls(); this.count();
  }

  floor(dt) {
    const N = this.r.near(this.x, this.z, this.i); this.i = N.i; this.side = N.side; this.on = N.on; const g = this.r.height(N.i, N.on);
    if (this.air) { this.vy -= CAR.grav * dt; this.y += this.vy * dt; if (g !== null && this.y <= g) { if (g - this.y > 1.4) return this.fall(); this.y = g; this.air = false; this.vy = 0; this.landed = true; } else if (this.y < (this.gy || 0) - 4) return this.fall(); }
    else { const was = this.y; if (g === null) { this.air = true; this.vy = this.climb * 1; this.gy = this.r.y[this.r.hole[0]] - JUMP.up; } else { const c = (g - was) / dt; this.climb = this.climb === undefined ? c : this.climb + (c - this.climb) * Math.min(1, dt * 14); if (c < this.climb - 7 && this.climb > 1 && this.v > 26 && !this.r.hole) { /* a crest: stay on the ground, it is no jump */ } this.y = g; } }
  }
  fall() { this.falls++; this.wait = 1.1; this.v = 0; this.boost = 0; this.dir = 0; this.slip = 0; }
  // put back on the main road where the broken bridge began
  back() { const M = this.c.main, c = this.r === M ? this.i : this.r.A, m = this.m, lap = this.lap, stock = this.stock, gauge = this.gauge, time = this.time; const i = M.at(c + 4); this.r = M; this.i = i; this.side = 0; this.x = M.x[i]; this.z = M.z[i]; this.y = M.y[i]; this.h = this.a = M.a[i]; this.st = 0; this.air = false; this.vy = 0; this.climb = 0; this.m = m; this.lap = lap; this.stock = stock; this.gauge = gauge; this.time = time; }

  walls() {
    const R = this.r, M = this.c.main, edge = R.hw[this.i] - 0.95, over = Math.abs(this.side) - edge;
    if (R !== M) { const N = M.near(this.x, this.z, this.i < R.n / 2 ? R.A : R.B, 45); if ((over > 0 || this.i >= R.n - 2 || this.i <= 1 || (this.i > R.out[1] && Math.abs(N.side) < M.half - 1.2)) && Math.abs(N.side) < M.half && N.d < M.half + 2) { this.r = M; this.i = N.i; this.side = N.side; if (this.i !== undefined && this.cut) { this.used[this.cut] = (this.used[this.cut] || 0) + 1; this.cut = 0; } return; } }
    if (over <= 0) return;
    if (R === M) for (const c of this.c.cuts) { const d = c.near(this.x, this.z, 0, c.out[0] + 14), e = c.near(this.x, this.z, c.n - 1, c.n - c.out[1] + 14), q = d.d < e.d ? d : e; if (Math.abs(q.side) < c.hw[q.i] - 0.8 && q.d < c.hw[q.i] + 1) { this.r = c; this.i = q.i; this.side = q.side; this.cut = q === d ? c.no : 0; return; } }
    if (this.air) { }
    // against the barrier: slide along it, slower the harder it was hit
    const sg = Math.sign(this.side), c = Math.cos(R.a[this.i]), s = Math.sin(R.a[this.i]); this.x -= c * over * sg; this.z += s * over * sg; this.side = edge * sg; const t = this.v < 0 ? wrap(R.a[this.i] + Math.PI) : R.a[this.i], d = wrap(this.a - t); if (Math.sign(d) !== sg * Math.sign(this.v || 1) && Math.abs(d) < 3) return;
    // it is turned along the wall within a few steps, forwards unless it clearly came the other way; the speed is taken only once per hit
    const face = Math.abs(d) > 2.2 ? wrap(t + Math.PI) : t, e = wrap(this.a - face), hard = Math.min(1, Math.abs(Math.sin(e))) || 0; if (this.hurt <= 0) { this.v *= 1 - (R === M ? 0.62 : 0.9) * Math.pow(hard, R === M ? 1.35 : 0.9); if (hard > 0.12) { this.hit = hard; this.hits++; } if (hard > 0.34) this.dir = 0; } else this.v *= 1 - 0.03 * hard; this.hurt = 0.3;
    this.a = wrap(face + (Math.abs(e) < 0.05 ? -Math.sign(e) * 0.04 : e * 0.72)); this.h = this.dir ? this.a + this.slip : this.a + wrap(this.h - this.a) * 0.7;
  }

  // how far in the race: m only ever counts real progress
  count() { const now = this.c.meters(this.r, this.i, this.on || 0), L = this.c.len; let d = now - this.last; if (d > L / 2) d -= L; if (d < -L / 2) d += L; this.last = now; this.m += d; const f = Math.cos(wrap(this.a - this.r.a[this.i])); this.wrong = f < -0.3 && this.v > 4 ? this.wrong + 1 : 0; }
}

// two karts never share a place: each is two round bumpers, one in front of the other
function bump(A, B) {
  if (A.wait > 0 || B.wait > 0 || Math.abs(A.y - B.y) > 1.6) return 0; if ((A.x - B.x) ** 2 + (A.z - B.z) ** 2 > 20) return 0; const L = 0.98, m = 2.24, as = Math.sin(A.h) * L, ac = Math.cos(A.h) * L, bs = Math.sin(B.h) * L, bc = Math.cos(B.h) * L; let d = m, dx = 0, dz = 0;
  for (const i of [1, -1]) for (const j of [1, -1]) { const x = B.x + bs * j - A.x - as * i, z = B.z + bc * j - A.z - ac * i, q = Math.hypot(x, z); if (q < d) { d = q; dx = x; dz = z; } } if (d >= m || d < 1e-4) return 0;
  const p = (m - d) / 2, nx = dx / d, nz = dz / d; A.x -= nx * p; A.z -= nz * p; B.x += nx * p; B.z += nz * p; const ca = Math.sin(A.a) * nx + Math.cos(A.a) * nz, cb = Math.sin(B.a) * nx + Math.cos(B.a) * nz, k = ca * A.v - cb * B.v; if (k <= 0) return 0; // only a push from behind changes the speed; side by side they just shove each other
  const f = Math.min(4, k * 0.32); if (Math.abs(ca) > 0.6) A.v -= f * ca; if (Math.abs(cb) > 0.6) B.v += f * cb; return k;
}

/* ---------- a driver ----------
   skill 0..1: how much of the speed is used, how clean the line is, how often a way through is tried */
class Driver {
  constructor(kart, skill, seed = 1, plan) { this.k = kart; this.skill = skill; this.pi = -1; this.q = seed * 7919 % 233280; this.plan = plan; this.want = null; this.lane = (this.rnd() - 0.5) * (1 - skill) * 5; this.t = 0; this.stuck = 0; this.seen = {}; }
  rnd() { this.q = (this.q * 9301 + 49297) % 233280; return this.q / 233280; }

  // the point of the planned way `d` metres ahead
  ahead(d) {
    const k = this.k, C = this.k.c, M = C.main, w = this.want && this.want.path; let R = M, i, l = this.lane;
    if (w && this.pi >= 0) { const j = this.pi + d / w.gap; if (j <= w.n - 1) { const q = Math.round(j); return { x: w.x[q], z: w.z[q], k: w.lk[q], R: w, i: q }; } i = w.to + (j - w.n + 1) * w.gap / M.gap; }
    else if (k.r !== M) { const m = (k.r.n - 1 - k.i) * k.r.gap; if (d < m) { const q = k.r.at(k.i + Math.round(d / k.r.gap)); return { x: k.r.lx[q], z: k.r.lz[q], k: k.r.lk[q], R: k.r, i: q }; } i = k.r.B + (d - m) / M.gap; }
    else { i = k.i + d / M.gap; if (w) { const to = ((w.from - k.i) + M.n) % M.n; if (to < 200 && d / M.gap >= to) { const q = Math.min(w.n - 1, Math.round((d - to * M.gap) / w.gap)); return { x: w.x[q], z: w.z[q], k: w.lk[q], R: w, i: q }; } } }
    i = M.at(Math.round(i)); const s = R.a[i], side = Math.max(2.1 - R.half, Math.min(R.half - 2.1, R.side[i] + l)); return { x: R.x[i] + Math.cos(s) * side, z: R.z[i] - Math.sin(s) * side, k: R.lk[i], R, i };
  }

  drive(dt) {
    const k = this.k, I = k.in, C = k.c, M = C.main; this.t -= dt;
    // decide in good time about the next way through
    if (k.r === M && !this.want) for (const c of C.cuts) { const to = ((c.A - k.i) + M.n) % M.n * M.gap; if (to < 100 && to > 62) { const key = c.no + ':' + Math.floor(k.m / C.len + 0.5); if (this.seen[key] === undefined) this.seen[key] = this.plan ? this.plan(c) : (c.kind === 'drift' ? this.rnd() < this.skill * 0.9 - 0.25 : k.stock > 0 && this.rnd() < this.skill * 1.1 - 0.25); if (this.seen[key]) this.want = c; } }
    if (this.want) { const w = this.want.path; if (this.pi < 0) { const to = ((k.i - w.from) + M.n) % M.n; if (to < 20) this.pi = to; } else { const N = w.near(k.x, k.z, this.pi, 8); this.pi = N.i; if (N.i >= w.n - 3 || N.d > 24 || (k.r === M && this.t0 !== k.falls)) { this.want = null; this.pi = -1; } } } this.t0 = k.falls;
    const v = Math.max(6, k.v), look = Math.max(6, v * (k.dir ? 0.42 : 0.48)), p = this.ahead(look), dir = Math.atan2(p.x - k.x, p.z - k.z), d = wrap(dir - k.a), need = 2 * Math.sin(Math.max(-1.5, Math.min(1.5, d))) / look * v;
    // the sharpest bend of the next stretch decides about drifting and braking
    let sharp = 0, at = 0; for (let m = 3; m < 34; m += 3) { const q = this.ahead(m); if (Math.abs(q.k) > Math.abs(sharp)) { sharp = q.k; at = m; } } let far = 0; for (let m = 6; m < 70; m += 6) far = Math.max(far, Math.abs(this.ahead(m).k));
    const plain = (CAR.turnSlow + (CAR.turn - CAR.turnSlow) * Math.min(1, v / CAR.top)) * k.s.turn, bend = Math.abs(sharp) * v; I.gas = 1;
    if (!k.dir) { const gain = k.stock < CAR.slots && this.skill > 0.45 ? 0.5 : 0.86; I.drift = Math.abs(need) > plain * gain && bend > plain * gain && v > CAR.minDrift + 1; I.steer = I.drift ? Math.sign(need) : Math.max(-1, Math.min(1, need / plain)); }
    else { const slip = Math.abs(need) / CAR.carve * Math.sign(need * k.dir); I.steer = k.dir * Math.max(-1, Math.min(1, (slip / k.s.turn - CAR.slipMin) / (CAR.slipMax - CAR.slipMin) * 1.35 - 0.35)); I.drift = !(need * k.dir < 0.3 * plain && Math.abs(sharp) * v < plain * 0.6) && need * k.dir > -0.2; }
    const can = CAR.carve * CAR.slipMax * 0.86 * k.s.turn; if (Math.abs(sharp) * v > can * 1.06 && v > 17) I.gas = Math.abs(sharp) * v > can * 1.3 ? -1 : 0;
    // the booster: for the broken bridge, else on straight road
    const R = k.r; let go = false; if (R !== M && R.kind === 'jump') { const to = (R.hole[0] - k.i) * R.gap; go = to > 0 && to < 34 && k.boost < 0.8; } else if (this.want) go = false; else { const nj = C.cuts.find(c => c.kind === 'jump'), far2 = nj ? ((nj.A - k.i) + M.n) % M.n * M.gap : 1e9, save = this.skill > 0.6 && far2 < 330 && k.stock < 2; go = far < 0.02 && !save && k.stock > 0; } I.boost = go && !I.boost;
    k.rub = 0.9 + 0.1 * this.skill;
    // against a wall: back off for a moment
    this.stuck = Math.abs(k.v) < 2.5 && k.wait <= 0 ? this.stuck + dt : 0; if (this.stuck > 0.9) this.rev = 0.8; if (this.rev > 0) { this.rev -= dt; I.gas = -1; I.steer = -Math.sign(d); I.drift = false; this.stuck = 0; }
    if (this.t <= 0) { this.t = 1.5 + this.rnd() * 2; this.lane = (this.rnd() - 0.5) * (1 - this.skill) * 6; }
  }
}
