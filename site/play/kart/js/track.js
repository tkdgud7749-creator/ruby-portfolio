/* ============================================================
   roads as numbers: every road is a row of points two metres apart
   with a direction, a height and a width. No drawing in here, so the
   checks can run it without a browser.
   ============================================================ */
'use strict';

const STEP = 2;

class Road {
  // pts = [x, z, radius, height]; closed = goes round
  constructor(pts, closed, half) {
    this.closed = closed; this.half = half; this.bad = []; const P = [], n = pts.length, H = [];
    const put = (x, z, y) => { const l = P[P.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) P.push([x, z, y]); }; let back = 0, first = 0;
    for (let k = 0; k < n; k++) {
      const p = pts[k], y = p[3] || 0; if (!closed && (k === 0 || k === n - 1)) { put(p[0], p[1], y); continue; }
      const a = pts[(k + n - 1) % n], b = pts[(k + 1) % n], ux = p[0] - a[0], uz = p[1] - a[1], ul = Math.hypot(ux, uz), vx = b[0] - p[0], vz = b[1] - p[1], vl = Math.hypot(vx, vz);
      const e = [ux / ul, uz / ul], f = [vx / vl, vz / vl], cr = e[0] * f[1] - e[1] * f[0], dt = e[0] * f[0] + e[1] * f[1], th = Math.atan2(cr, dt), t = p[2] * Math.tan(Math.abs(th) / 2);
      if (back + t > ul + 1e-6) this.bad.push(`corner ${k}: ${Math.round(back + t - ul)} m too tight before it`); if (!k) first = t; else if (k === n - 1 && closed && t + first > vl) this.bad.push(`corner ${k}: ${Math.round(t + first - vl)} m too tight after it`); back = t;
      const sx = p[0] - e[0] * t, sz = p[1] - e[1] * t, m = Math.max(2, Math.ceil(Math.abs(th) * p[2])), sg = Math.sign(th), cx = sx - e[1] * p[2] * sg, cz = sz + e[0] * p[2] * sg;
      for (let i = 0; i <= m; i++) { const q = th * i / m, c = Math.cos(q), s = Math.sin(q), dx = sx - cx, dz = sz - cz; put(cx + dx * c - dz * s, cz + dx * s + dz * c, y); }
    }
    if (closed) P.push(P[0].slice());
    // evenly spaced
    const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    this.len = D[D.length - 1]; const N = this.n = closed ? Math.round(this.len / STEP) : Math.max(4, Math.round(this.len / STEP) + 1), gap = this.gap = this.len / (closed ? N : N - 1); this.x = new Float32Array(N); this.z = new Float32Array(N); this.y = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++) { const d = Math.min(this.len, i * gap); while (j < D.length - 2 && D[j + 1] < d) j++; const q = (d - D[j]) / Math.max(1e-6, D[j + 1] - D[j]); this.x[i] = P[j][0] + (P[j + 1][0] - P[j][0]) * q; this.z[i] = P[j][1] + (P[j + 1][1] - P[j][1]) * q; this.y[i] = P[j][2] + (P[j + 1][2] - P[j][2]) * q; }
    this.smooth(12); this.dirs();
    this.hw = new Float32Array(this.n).fill(half);     // half the width at every point
    this.hole = null;       // [first, last] point with no road under it
  }
  at(i) { return this.closed ? ((i % this.n) + this.n) % this.n : Math.max(0, Math.min(this.n - 1, i)); }
  smooth(times) { for (let k = 0; k < times; k++) { const y = this.y.slice(); for (let i = 0; i < this.n; i++) { if (!this.closed && (i === 0 || i === this.n - 1)) continue; this.y[i] = (y[this.at(i - 2)] + y[this.at(i - 1)] + y[i] + y[this.at(i + 1)] + y[this.at(i + 2)]) / 5; } } }
  dirs() { const N = this.n; this.a = new Float32Array(N); this.k = new Float32Array(N); for (let i = 0; i < N; i++) { const p = this.at(i - 1), q = this.at(i + 1); this.a[i] = Math.atan2(this.x[q] - this.x[p], this.z[q] - this.z[p]); } for (let i = 0; i < N; i++) this.k[i] = wrap(this.a[this.at(i + 1)] - this.a[this.at(i - 1)]) / (2 * this.gap); }
  // the point of the road next to (x, z), searched near `i`. side > 0 = to the left of the driving direction
  near(x, z, i, reach = 6) {
    let best = 1e9, b = i; for (let k = -reach; k <= reach; k++) { const j = this.at(i + k), d = (this.x[j] - x) ** 2 + (this.z[j] - z) ** 2; if (d < best) { best = d; b = j; } }
    const s = Math.sin(this.a[b]), c = Math.cos(this.a[b]), dx = x - this.x[b], dz = z - this.z[b]; return { i: b, side: dx * c - dz * s, on: dx * s + dz * c, d: Math.sqrt(best) };
  }
  find(x, z) { let best = 1e9, b = 0; for (let j = 0; j < this.n; j++) { const d = (this.x[j] - x) ** 2 + (this.z[j] - z) ** 2; if (d < best) { best = d; b = j; } } return this.near(x, z, b, 1); }
  // height of the road; null over a hole
  height(i, on) { const j = this.at(i + Math.sign(on)); if (this.hole && i >= this.hole[0] && i <= this.hole[1]) return null; return this.y[i] + (this.y[j] - this.y[i]) * Math.min(1, Math.abs(on) / this.gap); }
}
const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

const JUMP = { up: 5, ramp: 16, gap: 22, land: 30 };        // the broken bridge: height of the deck, length of the ramp, width of the hole, length of the landing slope

class Course {
  constructor(map) {
    this.map = map; const S = map.scale, pts = map.line.map(p => [p[0] * S, p[1] * S, p[2] * S, p[3] || 0]); this.main = new Road(pts, true, map.half); this.len = this.main.len; this.bad = this.main.bad.slice(); const M = this.main;
    // where the start line is: a little before the middle of the first stretch
    const sx = pts[0][0] * 0.42 + pts[1][0] * 0.58, sz = pts[0][1] * 0.42 + pts[1][1] * 0.58; this.start = M.find(sx, sz).i;
    this.cuts = map.cuts.map((c, k) => {
      const on = ([e, f]) => { const a = pts[e % pts.length], b = pts[(e + 1) % pts.length]; return M.find(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f).i; }, A = on(c.from), B = on(c.to), pt = i => [M.x[i], M.z[i], 0, M.y[i]];
      const r = new Road([pt(A), ...c.via.map(v => [v[0] * S, v[1] * S, v[2], v[3] === undefined ? (M.y[A] + M.y[B]) / 2 : v[3]]), pt(B)], false, c.half || (c.kind === 'jump' ? 5 : 4.6)); r.kind = c.kind; r.no = k + 1; r.A = A; r.B = B; r.saves = (((B - A) + M.n) % M.n) * M.gap - r.len;
      // which part of it lies outside the main road
      let i = 0; while (i < r.n && Math.abs(M.near(r.x[i], r.z[i], A, 40).side) < map.half && M.near(r.x[i], r.z[i], A, 40).d < map.half + 1) i++; let j = r.n - 1; while (j > 0 && M.near(r.x[j], r.z[j], B, 40).d < map.half + 0.5) j--; r.out = [i, j];
      // the mouths are wider than the way itself
      for (let q = 0; q < r.n; q++) { const u = Math.max(0, 1 - Math.max(0, Math.min(q - i, j - q)) * r.gap / 13); r.hw[q] = r.half + (c.kind === 'drift' ? 2.6 : 4) * u * u * (3 - 2 * u); }
      // how a good driver takes it: from the main road, through, and back
      const go = []; for (let m = -46; m <= -16; m += 10) { const q = M.at(A + Math.round(m / M.gap)); go.push([M.x[q], M.z[q], 1]); } go.push([M.x[A], M.z[A], 13], ...c.via.map(v => [v[0] * S, v[1] * S, v[2]]), [M.x[B], M.z[B], 13]); for (let m = 16; m <= 46; m += 10) { const q = M.at(B + Math.round(m / M.gap)); go.push([M.x[q], M.z[q], 1]); } const w = r.path = new Road(go, false, 3); w.from = M.at(A - Math.round(46 / M.gap)); w.to = M.at(B + Math.round(46 / M.gap)); w.lk = new Float32Array(w.n); for (let q = 0; q < w.n; q++) { const a = w.at(q - 2), b = w.at(q + 2); w.lk[q] = wrap(w.a[b] - w.a[a]) / Math.max(1, (b - a) * w.gap); }
      if (c.kind === 'jump') { const g = r.gap, mid = Math.round(c.mid ? r.n * c.mid : (i + j) / 2 - 2), h = Math.round(JUMP.gap / g / 2), up = Math.round(JUMP.ramp / g), dn = Math.round(JUMP.land / g); r.hole = [mid - h, mid + h]; const Y = r.y.slice(); for (let q = 0; q < r.n; q++) { let u = 0; if (q <= mid) u = Math.max(0, Math.min(1, (q - (mid - h - up)) / up)); else u = Math.max(0, Math.min(1, (mid + h + dn - q) / dn)); r.y[q] = Y[q] + JUMP.up * u; } if (mid - h - up < i || mid + h + dn > j + 6) r.bad.push(`jump ${k + 1}: no room (${mid - h - up} >= ${i}, ${mid + h + dn} <= ${j})`); }
      this.bad.push(...r.bad); return r;
    });
    this.roads = [M, ...this.cuts]; for (const r of this.roads) this.best(r);
  }
  // the quickest line through the corners: pulled tight like a string, but it stays on the road
  best(r) {
    const n = r.n, o = r.side = new Float32Array(n), max = r.half - 2.1, c = r.a.map(Math.cos), s = r.a.map(Math.sin), X = r.x.slice(), Z = r.z.slice(), put = (i, v) => { o[i] = Math.max(-max, Math.min(max, v)); X[i] = r.x[i] + c[i] * o[i]; Z[i] = r.z[i] - s[i] * o[i]; };
    // coarse first, then finer: far apart points settle quickly
    for (const h of [16, 8, 4, 2, 1]) {
      const id = []; for (let i = 0; i < n - (r.closed ? h / 2 : 0); i += h) id.push(i); if (!r.closed && id[id.length - 1] !== n - 1) id.push(n - 1); const m = id.length, at = k => id[r.closed ? (k + m * 2) % m : Math.max(0, Math.min(m - 1, k))];
      for (let t = 0; t < (h === 1 ? 60 : 260); t++) for (let k = r.closed ? 0 : 1; k < (r.closed ? m : m - 1); k++) { const i = at(k), p = at(k - 1), q = at(k + 1), pp = at(k - 2), qq = at(k + 2), mx = (4 * (X[p] + X[q]) - X[pp] - X[qq]) / 6, mz = (4 * (Z[p] + Z[q]) - Z[pp] - Z[qq]) / 6; put(i, (mx - r.x[i]) * c[i] - (mz - r.z[i]) * s[i]); }
      if (h > 1) for (let k = 0; k < (r.closed ? m : m - 1); k++) { const i = at(k), q = at(k + 1), w = ((q - i) + n) % n; for (let e = 1; e < w; e++) put((i + e) % n, o[i] + (o[q] - o[i]) * e / w); }
    }
    r.lx = X; r.lz = Z; r.lk = new Float32Array(n); const a = new Float32Array(n); for (let i = 0; i < n; i++) { const p = r.at(i - 1), q = r.at(i + 1); a[i] = Math.atan2(X[q] - X[p], Z[q] - Z[p]); } for (let i = 0; i < n; i++) { const p = r.at(i - 2), q = r.at(i + 2); r.lk[i] = wrap(a[q] - a[p]) / Math.max(1, Math.hypot(X[q] - X[p], Z[q] - Z[p])); }
  }
  // metres since the start line, 0..len
  meters(r, i, on = 0) { const M = this.main; let m; if (r === M) m = (i - this.start) * M.gap + on; else { const span = ((r.B - r.A) + M.n) % M.n; m = (r.A - this.start + span * i / (r.n - 1)) * M.gap; } m %= this.len; return m < 0 ? m + this.len : m; }
}
if (typeof window !== 'undefined') { window.MAPS = MAPS; }
