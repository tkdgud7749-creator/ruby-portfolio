/* ============================================================
   PINK vs RIN — the other team shows up as bosses.
   Every attack is painted on the ground first, fills up, and only
   then lands, so it can be walked, dashed or jumped out of.
   ============================================================ */
'use strict';

const BOSS_TEAM = { pink: ['yui', 'kaito', 'rin'], rin: ['chae', 'gun', 'pink'] };
const BOSS_RANK = [
  { hp: 1150,  dmg: 10, scale: 2.8 },
  { hp: 4400,  dmg: 17, scale: 3.0 },
  { hp: 12500, dmg: 26, scale: 3.4 }
];

const Bosses = {
  warns: [], shots: [], zones: [], timers: [], fallen: [], props: [],

  reset() {
    for (const o of this.warns.concat(this.shots, this.zones, this.fallen, this.props)) this._drop(o);
    this.warns.length = this.shots.length = this.zones.length = this.timers.length = this.fallen.length = this.props.length = 0;
  },
  _drop(o) { if (o.mesh.parent) o.mesh.parent.remove(o.mesh); if (o.own) { o.mesh.geometry.dispose(); o.mesh.material.dispose(); } },

  foes() { return BOSS_TEAM[Player.char.team]; },
  prepare() { this.foes().reduce((p, id) => p.then(() => Heroes.load(id)), Promise.resolve()).catch(e => console.warn('boss model', e)); },

  // ---------- arriving ----------
  spawn(index) {
    const id = this.foes()[index], c = CHARACTERS.find(o => o.id === id), rank = BOSS_RANK[index], D = Game.diff, kit = BOSS_KIT[id];
    if (!Heroes.cache[id]) { if (!Heroes.wait[id]) this.prepare(); return null; }
    const def = { color: kit.color, hp: rank.hp, speed: kit.speed, dmg: rank.dmg, scale: rank.scale, xp: 1 };
    const e = Enemies.spawnAt('boss', World.ringPoint(Player.pos, 13, 17), { bossDef: def, heroId: id });
    e.hp = e.maxHp = rank.hp * D.boss; e.dmg = rank.dmg * D.dmg; e.xp = 90 + index * 60; e.radius = rank.scale * 0.42;
    e.bossName = c.name; e.kit = kit; e.ai = { gap: 1.6, lock: 1.3, cds: {}, side: 1, sideT: 0, shield: 0, charms: [0.65, 0.3], phase: 1 };
    e.spawnT = 0; e.mesh.scale.setScalar(e.scale);
    e.leap = { x0: e.pos.x, z0: e.pos.z, x1: e.pos.x, z1: e.pos.z, t: 0, dur: 0.7, h: 0, drop: 22, land: () => { FX.ring(e.pos, kit.color, 1, 11, 0.5); FX.burst(e.pos, 0xc8b78a, 22, { speed: 11, size: 0.3, life: 0.6 }); FX.kick(1); SFX.boom(); } };
    SFX.boss(); UI.toast(c.name + ' 등장!', '#ff3d7f'); UI.showBoss(c.name + ' · ' + c.role, id);
    return e;
  },

  buildMesh(id) {
    const g = new THREE.Group(), hero = Heroes.create(id, 0.6), blob = GFX.blob(0.72, 0.2);
    blob.scale.setScalar(0.5); g.add(hero.group, blob); g.rotation.order = 'YXZ';
    g.userData = { hero, blob, legs: [], extras: [], baseColor: BOSS_KIT[id].color, body: { material: { color: new THREE.Color() } } };
    return g;
  },

  // the shield on a charm soaks damage; breaking it leaves her wide open
  absorb(e, dmg) {
    const a = e.ai; if (e.leap && e.leap.drop) return 0;
    if (!(a.shield > 0)) return dmg;
    a.shield -= dmg;
    if (a.shield > 0) return 0;
    this._bubbleOff(e); a.lock = 2.4; a.open = 2.4; this.cancel(e);
    FX.ring(e.pos, 0x8dffc4, 1, 9, 0.5); FX.burst(V3(e.pos.x, e.pos.y + 3, e.pos.z), 0x8dffc4, 26, { speed: 13, size: 0.28, life: 0.6, additive: true, glow: 2 }); SFX.zap(); FX.kick(0.5);
    UI.toast('부적이 깨졌다! 지금!', '#8dffc4'); e.mesh.userData.hero.move('hurt', 0.9);
    return 0;
  },
  _bubbleOff(e) { e.ai.shield = 0; if (e.bubble) { e.mesh.remove(e.bubble); e.bubble.geometry.dispose(); e.bubble.material.dispose(); e.bubble = null; } },

  cancel() { for (const l of [this.warns, this.shots, this.zones, this.props]) { for (const o of l) this._drop(o); l.length = 0; } this.timers.length = 0; },

  defeat(e) {
    this.cancel(); this._bubbleOff(e); e.gone = true;
    const h = e.mesh.userData.hero; h.busy.L = h.busy.U = 0; h.tint(0, 0, 0); h.move('fall', 1.4);
    e.mesh.position.y = this.ground(e.pos.x, e.pos.z); e.mesh.rotation.x = 0;
    this.fallen.push({ mesh: e.mesh, hero: h, t: 3.2, s: e.scale });
  },

  // ---------- ground warnings ----------
  ground(x, z) { return World.swimFactor(x, z) > 0.4 ? World.surfaceY(x, z) : World.heightAt(x, z); },

  _geo(s) {
    const pos = [], pr = [], ed = [], idx = [], lane = s.len !== undefined, y0 = this.ground(s.x, s.z);
    const n = lane ? Math.max(4, Math.round(s.len / 1.1)) : Math.max(4, Math.round(s.r / 1.2)), m = lane ? 4 : 40, half = s.half || Math.PI;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const p = i / n, q = j / m * 2 - 1; let x, z, e;
      if (lane) { const f = p * s.len, r = q * s.w / 2; x = Math.sin(s.a) * f + Math.cos(s.a) * r; z = Math.cos(s.a) * f - Math.sin(s.a) * r; e = Math.abs(q); }
      else { const a = (s.a || 0) + q * half; x = Math.sin(a) * p * s.r; z = Math.cos(a) * p * s.r; e = Math.max(p, s.half ? Math.pow(Math.abs(q), 6) * p : 0); }
      pos.push(x, this.ground(s.x + x, s.z + z) - y0 + 0.22, z); pr.push(p); ed.push(e);
      if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(pr, 1)); g.setAttribute('aE', new THREE.Float32BufferAttribute(ed, 1)); g.setIndex(idx);
    return { g, y0 };
  },

  // s = circle {x,z,r}, cone {x,z,r,a,half} or lane {x,z,a,len,w}; lands after `delay` seconds
  warn(s, delay, o = {}) {
    const { g, y0 } = this._geo(s);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { k: { value: 0 }, c: { value: new THREE.Color(o.low ? 1.0 : 1.0, o.low ? 0.42 : 0.05, o.low ? 0.03 : 0.09) } },
      vertexShader: 'attribute float aP; attribute float aE; varying float p; varying float e; void main(){ p = aP; e = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float k; uniform vec3 c; varying float p; varying float e; void main(){ float f = step(p, k); float a = 0.20 + 0.34 * f + 0.55 * smoothstep(0.90, 0.97, e) + 0.35 * f * smoothstep(k - 0.10, k, p); gl_FragColor = vec4(c * (1.0 + 0.5 * f), min(a, 0.92));\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'
    });
    const mesh = new THREE.Mesh(g, mat); mesh.position.set(s.x, y0, s.z); mesh.renderOrder = 2; mesh.frustumCulled = false; Weapons.scene.add(mesh);
    const w = Object.assign({ s, mesh, own: true, t: 0, delay, dmg: 0 }, o); this.warns.push(w); return w;
  },

  inside(s, x, z, pad = 0) {
    const dx = x - s.x, dz = z - s.z;
    if (s.len !== undefined) { const f = dx * Math.sin(s.a) + dz * Math.cos(s.a), r = dx * Math.cos(s.a) - dz * Math.sin(s.a); return f > -pad && f < s.len + pad && Math.abs(r) < s.w / 2 + pad; }
    const d = Math.hypot(dx, dz); if (d > s.r + pad) return false;
    return !s.half || d < 1 + pad || Math.abs(U.angleDelta(s.a, Math.atan2(dx, dz))) < s.half + pad / Math.max(1, d);
  },

  strike(dmg, from, o = {}) {
    if (o.low && !Player.onGround && Player.pos.y > this.ground(Player.pos.x, Player.pos.z) + 0.7) return false;    // jumped over it
    if (!Player.damage(dmg, from)) return false;
    if (o.slow) { Player.slowT = Math.max(Player.slowT || 0, o.slow); FX.ring(Player.pos, o.color || 0xcfe3ff, 0.5, 3, 0.4); }
    return true;
  },

  later(t, fn) { this.timers.push({ t, fn }); },

  // ---------- things in the air ----------
  shot(e, make, a, o) {
    const mesh = make(); mesh.scale.setScalar(o.scale || 1.6);
    mesh.position.set(e.pos.x + Math.sin(a) * 1.4, e.pos.y + (o.y || 1.6), e.pos.z + Math.cos(a) * 1.4); mesh.rotation.y = a; Weapons.scene.add(mesh); this._danger(mesh, (o.r || 1.1) / (o.scale || 1.6));
    this.shots.push(Object.assign({ mesh, e, vx: Math.sin(a) * o.speed, vz: Math.cos(a) * o.speed, r: 1.1, life: 1.5, dmg: e.dmg }, o));
  },
  // everything thrown at the player wears a red shell, so it never looks like loot
  _danger(mesh, r) {
    const d = this._shell || (this._shell = { geo: new THREE.IcosahedronGeometry(1, 2), mat: new THREE.MeshBasicMaterial({ color: GFX.col(0xff2418).multiplyScalar(1.5), transparent: true, opacity: 0.55, side: THREE.BackSide, depthWrite: false }) });
    const m = new THREE.Mesh(d.geo, d.mat); m.scale.setScalar(r * 1.05); mesh.add(m);
  },
  // purely for the eye: an object flies in an arc and arrives with its warning
  arc(e, make, x, z, dur, scale = 1.5) {
    const mesh = make(), from = V3(e.pos.x, e.pos.y + 3, e.pos.z), y1 = this.ground(x, z); mesh.scale.setScalar(scale); Weapons.scene.add(mesh); this._danger(mesh, 0.75);
    this.props.push({ mesh, t: 0, dur, fn: (k, m) => { m.position.set(U.lerp(from.x, x, k), U.lerp(from.y, y1 + 0.3, k) + Math.sin(k * Math.PI) * 6, U.lerp(from.z, z, k)); m.rotation.x += 0.16; m.rotation.z += 0.08; } });
  },
  hold(make, dur, fn, scale = 1) { const mesh = make(); mesh.scale.setScalar(scale); fn(0, mesh); Weapons.scene.add(mesh); this.props.push({ mesh, t: 0, dur, fn }); },
  zone(x, z, r, life, color, dmg, slow) {
    const m = new THREE.Mesh(GFX.makeDisc(3, 30, 0), new THREE.MeshBasicMaterial({ color: GFX.col(color), transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, World.heightAt(x, z), z); GFX.conform(m, x, z, r, 0.16); Weapons.scene.add(m); this.zones.push({ mesh: m, own: true, x, z, r, t: life, tick: 0.5, dmg, slow, color });
  },

  // plays a move slowly while the warning fills, so that the contact frame meets the end of it
  swing(e, name, delay) {
    const h = e.mesh.userData.hero; if (!h.act[name + '_U']) name = 'cross';
    const m = MOVES[name], f = (m.hit > 8 ? 0.5 : (m.hit - m.from) / (m.to - m.from));
    h.busy.L = h.busy.U = 0; h.move(name, delay / f);
    this.later(delay, () => { for (const l of ['L', 'U']) { if (h.cur[l]) h.cur[l].timeScale *= 1.8; h.busy[l] /= 1.8; } });
  },

  aim(e) { return Math.atan2(Player.pos.x - e.pos.x, Player.pos.z - e.pos.z); },
  face(e, a, lock) { e.ai.face = a; e.ai.lock = Math.max(e.ai.lock, lock); },

  dash(e, a, len, dur) {
    let l = len; while (l > 3 && Math.hypot(e.pos.x + Math.sin(a) * l, e.pos.z + Math.cos(a) * l) > World.RADIUS - 6) l -= 1;
    e.dash = { vx: Math.sin(a) * l / dur, vz: Math.cos(a) * l / dur, t: dur };
    SFX.dash(); FX.kick(0.2);
  },

  // ---------- per frame ----------
  update(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); if (!this.timers.length) break; i = Math.min(i, this.timers.length); } }

    for (let i = this.warns.length - 1; i >= 0; i--) {
      const w = this.warns[i]; if (!w) continue; w.t += dt; w.mesh.material.uniforms.k.value = Math.min(1, w.t / w.delay);
      if (w.t < w.delay) continue;
      this.warns.splice(i, 1); this._drop(w);
      if (w.dmg && this.inside(w.s, Player.pos.x, Player.pos.z, 0.25)) this.strike(w.dmg, V3(w.s.x, 0, w.s.z), w);
      if (w.land) w.land(w.s);
    }

    const P = Player.pos;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; if (!s) continue; const p = s.mesh.position; s.life -= dt; s.age = (s.age || 0) + dt;
      if (s.home) { const a = Math.atan2(P.x - p.x, P.z - p.z), c = Math.atan2(s.vx, s.vz), n = U.approachAngle(c, a, 1 - Math.pow(1 - s.home, dt)); s.vx = Math.sin(n) * s.speed; s.vz = Math.cos(n) * s.speed; }
      if (s.back && s.age > s.back) { const d = Math.hypot(s.e.pos.x - p.x, s.e.pos.z - p.z) || 1; s.vx = (s.e.pos.x - p.x) / d * s.speed * 1.1; s.vz = (s.e.pos.z - p.z) / d * s.speed * 1.1; if (d < 2) s.life = 0; }
      p.x += s.vx * dt; p.z += s.vz * dt; p.y = U.damp(p.y, this.ground(p.x, p.z) + (s.y || 1.6), 0.001, dt);
      if (s.roll) s.mesh.rotation.x += dt * s.speed / (0.85 * s.scale); else s.mesh.rotation.y += dt * (s.spin || 0);
      if (s.trail && U.chance(dt * 40)) FX.trail(p, s.trail, 0.32, 0.3);
      const hit = Math.hypot(P.x - p.x, P.z - p.z) < s.r + 0.4 && P.y < p.y + s.r + 0.2 && !s.done;
      if (hit && this.strike(s.dmg, p, s)) { s.done = !s.back; FX.burst(p, s.trail || 0xffffff, 10, { speed: 9, size: 0.22, life: 0.4 }); SFX.bonk(); if (!s.pierce) s.life = 0; }
      if (!s.pierce && !s.back && World.blocked(p.x, p.y, p.z, 0.2)) { FX.burst(p, s.trail || 0xffffff, 6, { speed: 6, size: 0.18, life: 0.3 }); s.life = 0; }
      if (s.life <= 0) { this._drop(s); const j = this.shots.indexOf(s); if (j >= 0) this.shots.splice(j, 1); }
    }

    for (let i = this.props.length - 1; i >= 0; i--) { const p = this.props[i]; if (!p) continue; p.t += dt; const k = p.t / p.dur; if (k >= 1) { this._drop(p); this.props.splice(i, 1); } else p.fn(k, p.mesh); }

    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t -= dt; z.tick -= dt; z.mesh.material.opacity = 0.45 * Math.min(1, z.t / 0.6);
      if (U.chance(dt * 26)) { const a = Math.random() * U.TAU, r = Math.random() * z.r; FX.trail(V3(z.x + Math.cos(a) * r, z.mesh.position.y + U.rand(0.3, 2), z.z + Math.sin(a) * r), z.color, U.rand(0.4, 0.8), 0.6); }
      if (Math.hypot(P.x - z.x, P.z - z.z) < z.r) { Player.slowT = Math.max(Player.slowT || 0, 0.25); if (z.tick <= 0) { z.tick = 0.9; Player.damage(z.dmg, null); } }
      if (z.t <= 0) { this._drop(z); this.zones.splice(i, 1); }
    }

    for (let i = this.fallen.length - 1; i >= 0; i--) {
      const f = this.fallen[i]; f.t -= dt; f.hero.update(dt); if (f.t < 0.5) f.mesh.scale.setScalar(Math.max(0.01, f.s * f.t / 0.5));
      if (f.t <= 0) { FX.burst(f.mesh.position, 0xffe08a, 18, { speed: 9, size: 0.24, life: 0.6, additive: true, glow: 2 }); this._drop(f); this.fallen.splice(i, 1); }
    }
  },

  // one boss, called instead of the normal steering
  think(e, dt, dist, sx, sz) {
    const a = e.ai, h = e.mesh.userData.hero, k = e.kit, P = Player.pos, held = e.stun > 0;
    if (a.phase === 1 && e.hp < e.maxHp * 0.5) {
      a.phase = 2; a.lock = Math.max(a.lock, 0.7); FX.ring(e.pos, k.color, 1, 13, 0.6); FX.kick(0.6); SFX.boss(); UI.toast(k.angry, '#ff5a3d');
    }
    if (k.charm && a.charms.length && e.hp < e.maxHp * a.charms[0] && !e.leap) {
      a.charms.shift(); a.shield = a.shieldMax = e.maxHp * 0.09; a.shieldT = 9; UI.toast('유이가 부적을 붙였다', '#8dffc4');
      e.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 16), new THREE.MeshBasicMaterial({ color: GFX.col(0x8dffc4), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); e.bubble.position.y = 0.95; e.mesh.add(e.bubble); SFX.heal();
    }
    if (a.shield > 0) { a.shieldT -= dt; e.bubble.material.opacity = 0.14 + 0.2 * a.shield / a.shieldMax + 0.04 * Math.sin(e.hopT * 9); if (a.shieldT <= 0) this._bubbleOff(e); }

    a.lock -= dt; a.gap -= dt; if (a.open > 0) a.open -= dt; for (const n in a.cds) a.cds[n] -= dt;
    let vx = 0, vz = 0, run = false;

    if (e.leap) {
      const L = e.leap; L.t += dt; const q = Math.min(1, L.t / L.dur);
      e.pos.x = U.lerp(L.x0, L.x1, q); e.pos.z = U.lerp(L.z0, L.z1, q);
      e.pos.y = this.ground(e.pos.x, e.pos.z) + (L.drop ? L.drop * (1 - q * q) : Math.sin(q * Math.PI) * L.h);
      if (q >= 1) { e.leap = null; if (L.land) L.land(); }
    } else if (e.dash) {
      e.dash.t -= dt; vx = e.dash.vx; vz = e.dash.vz; FX.trail(V3(e.pos.x, e.pos.y + 2.4, e.pos.z), k.color, 0.7, 0.35); if (e.dash.t <= 0) e.dash = null;
    } else if (!held && a.lock <= 0) {
      a.face = undefined;
      if (a.gap <= 0) {
        const can = k.moves.filter(m => !(a.cds[m.name] > 0) && dist >= (m.min || 0) && dist <= m.max && (!m.when || m.when(e)));
        if (can.length) { const m = U.weighted(can.map(m => ({ m, weight: m.w || 1 }))).m; a.cds[m.name] = m.cd * U.rand(0.85, 1.15); SFX.warn(); a.gap = k.gap * (a.phase === 2 ? 0.7 : 1); UI.bossMove(m.name); if (SFX.tone) SFX.tone(480, 0.09, 'square', 0.09, 620); m.go(e, a.phase === 2); }
      }
      if (a.lock <= 0) {
        a.sideT -= dt; if (a.sideT <= 0) { a.sideT = U.rand(1.2, 2.6); a.side = Math.random() < 0.5 ? -1 : 1; }
        const near = dist < k.keep - 2, far = dist > k.keep + 1, sp = e.speed * (a.phase === 2 ? 1.12 : 1) * (1 - e.slow * 0.4) * U.lerp(1, 0.6, e.swimT);
        const f = far ? 1 : near ? -0.8 : 0, s = far ? 0.15 : 0.55;
        vx = (sx * f + sz * s * a.side) * sp; vz = (sz * f - sx * s * a.side) * sp; run = true;
      }
    }

    e.vx = U.damp(e.vx, 0, 0.0005, dt); e.vz = U.damp(e.vz, 0, 0.0005, dt);
    if (!e.leap) {
      e.swimT = U.damp(e.swimT || 0, World.swimFactor(e.pos.x, e.pos.z), 0.0001, dt);
      e.pos.x += (vx + e.vx) * dt; e.pos.z += (vz + e.vz) * dt; World.confine(e.pos, 3);
      if (!e.dash && World.resolveCircle(e.pos, 0.9, e.pos.y + 0.3) && run && U.chance(dt * 3)) a.side *= -1;
      e.pos.y = World.floatY(World.heightAt(e.pos.x, e.pos.z), e.swimT, e.pos.x, e.pos.z, 2.2);
    }

    const want = e.dash ? Math.atan2(vx, vz) : a.face !== undefined ? a.face : Math.atan2(sx, sz);
    if (e.spin > 0) { e.spin -= dt; e.mesh.rotation.y += dt * U.TAU / 0.4; } else e.mesh.rotation.y = U.approachAngle(e.mesh.rotation.y, want, 1 - Math.pow(0.0004, dt));
    const v = Math.hypot(vx, vz); h.base(run && v > 0.8 ? 'run' : 'idle', 0.15, run ? U.clamp(v / 6.5, 0.6, 1.4) : 1);
    if (!held) h.update(dt);
    if (e.flash > 0) e.flash -= dt;
    const f = e.flash > 0 ? 0.35 : 0, red = a.phase === 2 && k.red ? 0.12 + 0.06 * Math.sin(e.hopT * 8) : 0; h.tint(f + red, f, f);
    const b = e.mesh.userData.blob, gy = World.heightAt(e.pos.x, e.pos.z); b.visible = GFX.q.blobs && e.swimT < 0.6; b.position.y = (gy - e.pos.y) / e.scale + 0.05; GFX.tiltToGround(b, e.pos.x, e.pos.z, e.mesh.rotation.y);
    UI.bossShield(a.shield > 0 ? a.shield / a.shieldMax : 0);

    // bumping into them hurts, but far less than a real attack
    e.attackCd -= dt;
    if (!held && !e.leap && !(a.open > 0) && dist < e.radius + Player.radius && Math.abs(e.pos.y - P.y) < 3 && e.attackCd <= 0 && Player.damage(e.dmg * 0.45, e.pos)) { e.attackCd = 1.1; if (Player.stats.thorns > 0) Enemies.hurt(e, Player.stats.thorns, { canCrit: false, silent: true }); }
  }
};

/* ---------- shared building blocks for the attacks ---------- */
const B = {
  // several cones one after another, each aimed again: [anim, delay, radius, half, damage]
  cones(e, list, o = {}) {
    let t = 0; Bosses.face(e, Bosses.aim(e), list.reduce((s, c) => s + c[1], 0) + 0.35);
    for (const [anim, d, r, half, mul] of list) {
      Bosses.later(t, () => {
        if (e.dead) return; const a = Bosses.aim(e); Bosses.face(e, a, d); Bosses.swing(e, anim, d);
        Bosses.warn({ x: e.pos.x, z: e.pos.z, r, a, half }, d, { dmg: e.dmg * mul, slow: o.slow, land: s => { B.slash(s, e.kit.color, e.pos.y); if (o.land) o.land(s); } });
      });
      t += d + 0.04;
    }
  },
  slash(s, color, y) {
    const g = new THREE.RingGeometry(s.r * 0.5, s.r, 40, 1, Math.PI / 2 - s.half, s.half * 2), n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0.05, 0, n * 1.5); c.fill(1, n * 1.5); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: GFX.col(color).multiplyScalar(1.7), vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, s.a + Math.PI, 0); m.position.set(s.x, y + 2.2, s.z); Weapons.scene.add(m);
    Bosses.props.push({ mesh: m, own: true, t: 0, dur: 0.24, fn: (k, o) => { o.material.opacity = 1 - k; o.scale.setScalar(0.85 + 0.2 * k); } }); SFX.noise(0.1, 0.16, 1500); FX.kick(0.18);
  },
  // a lane that the boss flies down; n > 1 = again and again
  charge(e, anim, n, delay, w, mul, max) {
    const once = i => {
      if (e.dead) return; const a = Bosses.aim(e), d = Math.hypot(Player.pos.x - e.pos.x, Player.pos.z - e.pos.z), len = U.clamp(d + 4, 7, max), wait = i ? delay * 0.8 : delay;
      Bosses.face(e, a, wait + 0.55); Bosses.swing(e, anim, wait + 0.12);
      Bosses.warn({ x: e.pos.x, z: e.pos.z, a, len, w }, wait, { dmg: e.dmg * mul, land: () => { Bosses.dash(e, a, len - 1, 0.24); if (i + 1 < n) Bosses.later(0.42, () => once(i + 1)); } });
    };
    once(0);
  },
  // jump on top of where the player is standing
  drop(e, anim, delay, r, mul) {
    const x = Player.pos.x, z = Player.pos.z; Bosses.face(e, Bosses.aim(e), delay + 0.6); Bosses.swing(e, anim, delay);
    e.leap = { x0: e.pos.x, z0: e.pos.z, x1: x, z1: z, t: 0, dur: delay, h: 9 };
    Bosses.warn({ x, z, r }, delay, { dmg: e.dmg * mul, low: true, land: s => { FX.ring(V3(s.x, 0, s.z), e.kit.color, 1, r * 1.3, 0.4); FX.burst(V3(s.x, Bosses.ground(s.x, s.z), s.z), 0xc8b78a, 24, { speed: 13, size: 0.3, life: 0.6 }); SFX.boom(); FX.kick(0.7); } });
  },
  // things thrown in an arc at marked spots
  bombs(e, make, spots, r, delay, step, mul, color, slow) {
    Bosses.face(e, Bosses.aim(e), 0.7); Bosses.swing(e, 'throw', 0.4);
    spots.forEach(([x, z], i) => { const d = delay + i * step; Bosses.arc(e, make, x, z, d); Bosses.warn({ x, z, r }, d, { dmg: e.dmg * mul, slow, color, land: s => { const at = V3(s.x, Bosses.ground(s.x, s.z) + 0.3, s.z); FX.ring(at, color, 0.6, r * 1.4, 0.34); FX.burst(at, color, 16, { speed: 11, size: 0.28, life: 0.5 }); SFX.boom(); FX.kick(0.12); } }); });
  },
  around(n, lo, hi) { const P = Player.pos, v = Player.vel, a0 = Math.random() * U.TAU, l = [[P.x + v.x * 0.35, P.z + v.z * 0.35]]; for (let i = 1; i < n; i++) { const a = a0 + i / (n - 1) * U.TAU, r = U.rand(lo, hi); l.push([P.x + Math.sin(a) * r, P.z + Math.cos(a) * r]); } return l; },
  // straight throws with their paths marked first
  lanes(e, anim, n, spread, len, w, delay, shoot) {
    const a = Bosses.aim(e); Bosses.face(e, a, delay + 0.35); Bosses.swing(e, anim, delay);
    for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * spread; Bosses.warn({ x: e.pos.x, z: e.pos.z, a: b, len, w }, delay, { land: () => { if (!e.dead) shoot(b); } }); }
  }
};

const BOSS_KIT = {
  yui: { color: 0x7fd0ff, speed: 5.0, keep: 10, gap: 1.5, charm: true, angry: '유이가 진심이 됐다', moves: [
    { name: '식판 던지기', min: 0, max: 22, cd: 3.4, w: 2, go(e, p2) { B.lanes(e, 'throw', p2 ? 5 : 3, 0.3, 19, 1.7, 0.75, a => { Bosses.shot(e, Props.tray, a, { speed: 24, scale: 1.7, r: 0.35, life: 0.85, spin: 18, trail: 0xdfe9f5, y: 1.3 }); SFX.shoot(); }); } },
    { name: '크림 파이', min: 0, max: 24, cd: 5.5, w: 2, go(e, p2) { B.bombs(e, Props.pie, B.around(p2 ? 6 : 4, 4, 7), 2.9, 1.15, 0.14, 0.9, 0xfff0d8, 1.6); } }
  ] },
  kaito: { color: 0xd01525, speed: 4.8, keep: 8, gap: 1.35, angry: '카이토가 웃음을 거뒀다', moves: [
    { name: '볼링공', min: 3, max: 26, cd: 4.6, w: 2, go(e, p2) { B.lanes(e, 'throw', p2 ? 3 : 1, 0.42, 26, 3.0, 0.85, a => { Bosses.shot(e, Props.bowling, a, { speed: 27, scale: 1.6, r: 1.15, life: 1.0, roll: true, pierce: true, trail: 0x6f7bff, y: 1.3, dmg: e.dmg * 1.15 }); SFX.boom(); }); } },
    { name: '콜라 투척', min: 0, max: 20, cd: 2.4, go(e, p2) { B.bombs(e, Props.can, B.around(p2 ? 3 : 2, 3, 5), 2.6, 0.95, 0.2, 0.8, 0xff5a4a, 0); } },
    { name: '콜라 함정', min: 0, max: 26, cd: 8, w: 1.6, go(e, p2) {
      Bosses.face(e, Bosses.aim(e), 0.8); Bosses.swing(e, 'cast', 0.5);
      B.around(p2 ? 9 : 6, 4, 9).forEach(([x, z], i) => { const d = 1.45 + i * 0.1, y = Bosses.ground(x, z) + 0.7; Bosses.hold(Props.can, d, (k, m) => m.position.set(x + Math.sin(k * 60) * 0.12 * k, y, z), 2.2); Bosses.warn({ x, z, r: 2.8 }, d, { dmg: e.dmg, low: true, land: s => { FX.ring(V3(s.x, 0, s.z), 0xff5a4a, 0.6, 4, 0.34); FX.burst(V3(s.x, y, s.z), 0x8a2a1a, 14, { speed: 13, size: 0.26, life: 0.6 }); SFX.boom(); } }); });
    } },
    { name: '분말 장막', min: 0, max: 9, cd: 10, go(e, p2) { Bosses.face(e, Bosses.aim(e), 1.1); Bosses.swing(e, 'cast', 0.8); Bosses.warn({ x: e.pos.x, z: e.pos.z, r: 6.5 }, 0.85, { dmg: e.dmg * 0.6, land: s => { Bosses.zone(s.x, s.z, 6.5, p2 ? 6 : 4.5, 0xf2f2ec, e.dmg * 0.3); SFX.noise(0.4, 0.25, 2600); } }); } }
  ] },
  rin: { color: 0x3fe0a0, speed: 6.0, keep: 4.5, gap: 1.0, angry: '린이 진짜로 화났다', moves: [
    { name: '플라잉 옆차기', min: 5, max: 20, cd: 4, w: 2, go(e, p2) { B.charge(e, 'kick', p2 ? 3 : 1, 0.7, 2.8, 1.1, 19); } },
    { name: '린 연타', min: 0, max: 6.5, cd: 2.6, w: 2, go(e, p2) { B.cones(e, [['jab', 0.55, 6.5, 0.62, 0.7], ['cross', 0.36, 6.5, 0.62, 0.7], ['jab', 0.36, 6.5, 0.62, 0.7]].concat(p2 ? [['kick', 0.5, 8, 0.95, 1.1]] : [])); } },
    { name: '소화기 분사', min: 0, max: 11, cd: 7, go(e) { B.cones(e, [['cast', 0.85, 12, 0.5, 0.75]], { slow: 2, land: s => { for (let i = 1; i < 9; i++) for (const o of [-0.3, 0, 0.3]) FX.burst(V3(s.x + Math.sin(s.a + o) * i * 1.3, e.pos.y + 1.5, s.z + Math.cos(s.a + o) * i * 1.3), 0xffffff, 3, { speed: 5, size: 0.45, life: 0.6, grav: -3 }); SFX.noise(0.5, 0.3, 3000); } }); } },
    { name: '끝장내기', min: 0, max: 24, cd: 9, w: 4, when: () => Player.hp < Player.stats.maxHp * 0.45, go(e) { B.drop(e, 'smash', 1.15, 6, 1.35); } }
  ] },
  chae: { color: 0xff2e63, speed: 5.4, keep: 6.5, gap: 1.35, angry: '채영의 표정이 사라졌다', moves: [
    { name: '가위 베기', min: 0, max: 6.5, cd: 2.8, w: 2, go(e, p2) { B.cones(e, [['cross', 0.6, 6.3, 0.7, 0.8], ['jab', 0.42, 6.3, 0.7, 0.8]].concat(p2 ? [['back', 0.5, 7.5, 1.0, 1]] : [])); } },
    { name: '가위 던지기', min: 3, max: 20, cd: 4.2, w: 2, go(e, p2) { B.lanes(e, 'throw', p2 ? 4 : 2, 0.4, 15, 1.7, 0.75, a => { Bosses.shot(e, Props.scissors, a, { speed: 21, scale: 2, r: 0.4, life: 2.4, spin: 22, back: 0.72, trail: 0xff6f98, y: 1.4, dmg: e.dmg * 0.85 }); SFX.shoot(); }); } },
    { name: '험담', min: 0, max: 24, cd: 8, go(e, p2) { Bosses.face(e, Bosses.aim(e), 0.8); Bosses.swing(e, 'cast', 0.5); for (let i = 0; i < (p2 ? 6 : 4); i++) Bosses.later(0.5 + i * 0.16, () => { if (!e.dead) Bosses.shot(e, Props.word, Bosses.aim(e) + U.rand(-1.4, 1.4), { speed: 6.2, scale: 2.2, r: 0.8, life: 4.2, home: 0.9, spin: 5, trail: 0xc05cff, y: 1.5, dmg: e.dmg * 0.55 }); }); } },
    { name: '비웃음', min: 0, max: 8, cd: 9, go(e) { Bosses.face(e, Bosses.aim(e), 1.3); Bosses.swing(e, 'laugh', 1.0); Bosses.warn({ x: e.pos.x, z: e.pos.z, r: 7.5 }, 1.0, { dmg: e.dmg * 0.5, slow: 2.4, color: 0xc05cff, land: s => { FX.ring(V3(s.x, 0, s.z), 0xc05cff, 1, 9, 0.5); SFX.zap(); } }); } }
  ] },
  gun: { color: 0xff7a3d, speed: 4.7, keep: 4.5, gap: 1.3, red: true, angry: '건이 폭발했다', moves: [
    { name: '배트 풀스윙', min: 0, max: 7.5, cd: 3.4, w: 2, go(e, p2) { const a = Bosses.aim(e); B.cones(e, [['throw', 0.9, 8, 1.6, 1.2]].concat(p2 ? [['throw', 0.65, 8, 1.6, 1.1]] : []), { land: s => { Bosses.hold(Props.bat, 0.2, (k, m) => { m.rotation.order = 'YXZ'; m.position.set(e.pos.x, e.pos.y + 2.2, e.pos.z); m.rotation.set(Math.PI / 2, s.a + s.half * (1 - 2 * k), 0); }, 3.2); SFX.boom(); } }); } },
    { name: '내려찍기', min: 3, max: 20, cd: 4.6, w: 2, go(e, p2) {
      const a = Bosses.aim(e), n = p2 ? 3 : 1; Bosses.face(e, a, 1.4); Bosses.swing(e, 'smash', 0.95);
      for (let i = 0; i < n; i++) Bosses.warn({ x: e.pos.x, z: e.pos.z, a: a + (i - (n - 1) / 2) * 0.55, len: 20, w: 3 }, 0.95, { dmg: e.dmg * 1.15, low: true, land: s => { for (let d = 1.5; d < s.len; d += 1.5) { const x = s.x + Math.sin(s.a) * d, z = s.z + Math.cos(s.a) * d; FX.burst(V3(x, Bosses.ground(x, z) + 0.2, z), 0x8a5a35, 5, { speed: 10, size: 0.34, life: 0.5 }); } SFX.boom(); FX.kick(0.6); } });
    } },
    { name: '돌진 훅', min: 6, max: 20, cd: 5.5, w: 1.5, go(e, p2) { B.charge(e, 'hook', p2 ? 2 : 1, 0.85, 3.2, 1.15, 18); } }
  ] },
  pink: { color: 0xff4fa0, speed: 6.0, keep: 4.5, gap: 1.0, angry: '핑크가 소매를 걷었다', moves: [
    { name: '핑크 콤보', min: 0, max: 6.5, cd: 2.6, w: 2, go(e) { B.cones(e, [['jab', 0.55, 6.3, 0.62, 0.7], ['cross', 0.38, 6.3, 0.62, 0.7], ['kick', 0.55, 8, 1.0, 1.15]]); } },
    { name: '돌진 킥', min: 5, max: 20, cd: 4, w: 2, go(e, p2) { B.charge(e, 'kick', p2 ? 3 : 1, 0.7, 2.8, 1.1, 19); } },
    { name: '회오리 킥', min: 0, max: 8, cd: 6, w: 1.5, go(e, p2) {
      Bosses.face(e, Bosses.aim(e), p2 ? 1.75 : 1.1); const hit = t => Bosses.later(t, () => { if (e.dead) return; Bosses.swing(e, 'kick', 0.8); Bosses.warn({ x: e.pos.x, z: e.pos.z, r: 7.5 }, 0.8, { dmg: e.dmg, land: s => { e.spin = 0.4; FX.ring(V3(s.x, 0, s.z), 0xff8ac4, 1, 8.5, 0.35); FX.kick(0.4); SFX.boom(); } }); }); hit(0); if (p2) hit(0.85);
    } },
    { name: '점프 찍기', min: 3, max: 22, cd: 6.5, w: 1.5, go(e) { B.drop(e, 'smash', 1.05, 6, 1.25); } }
  ] }
};
