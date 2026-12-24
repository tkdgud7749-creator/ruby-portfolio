/* ============================================================
   PINK vs RIN — every hero owns one basic attack and three skills
   that nobody else can learn. Levels run 1 to 5.
   ============================================================ */
'use strict';

const HERO_LV = 5;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- engines the skills are built from ---------- */
const Skills = {
  zones: [], decoys: [], live: [], shield: 0, counterT: 0, cheerT: 0, _lastHit: null, _inDash: null, _geo: {},

  reset() {
    for (const z of this.zones.concat(this.decoys, this.live)) if (z.mesh && z.mesh.parent) z.mesh.parent.remove(z.mesh);
    this.zones.length = this.decoys.length = this.live.length = 0;
    this.shield = 0; this.counterT = 0; this.cheerT = 0; this._inDash = null;
  },

  // ---- numbers that other code asks for ----
  damageMul() {
    let m = Player.stats.damageMul;
    const r = Weapons.get('gun_rage');
    if (r) m *= 1 + (1 - Player.hp / Player.stats.maxHp) * r.def.bonus(r.level);
    if (this.counterT > 0) { const c = Weapons.get('sea_counter'); if (c) m *= c.def.bonus(c.level); }
    return m;
  },
  speedMul() { return this.cheerT > 0 ? 1.35 : 1; },

  hurt(e, dmg, o) { return Enemies.hurt(e, dmg * this.damageMul(), o || {}); },

  area(x, z, r, dmg, o = {}) {
    let n = 0;
    Enemies.query(x, z, r, e => {
      if (o.aim !== undefined && Math.abs(U.angleDelta(o.aim, Math.atan2(e.pos.x - x, e.pos.z - z))) > o.half) return;
      if (dmg) this.hurt(e, dmg, { knock: o.knock ? V3(x, 0, z) : null, knockPower: o.knock || 0, slow: o.slow || 0, silent: o.silent, canCrit: o.canCrit });
      if (o.each) o.each(e);
      n++;
    });
    return n;
  },

  stun(e, t) { e.stun = Math.max(e.stun || 0, e.isBoss ? t * 0.25 : t); },
  bleed(e, dps, t) { e.bleed = Math.max(e.bleed || 0, dps); e.bleedT = t; },

  // a body gesture that never interrupts the punches
  act(name, dur) { const h = Player.hero; if (h.busy.U <= 0 && Player.dashTime <= 0) h.move(name, dur, true); },

  // the nearest enemy, but the boss comes first as long as nobody is right in your face
  target(range) {
    const P = Player.pos, t = Enemies.nearest(P.x, P.z, range), b = Enemies.boss;
    return t && b && !b.dead && U.dist2(b.pos.x, b.pos.z, P.x, P.z) < range * range && U.dist2(t.pos.x, t.pos.z, P.x, P.z) > 12 ? b : t;
  },
  aimAt(range) { const t = this.target(range); return t ? { t, a: Math.atan2(t.pos.x - Player.pos.x, t.pos.z - Player.pos.z) } : null; },

  face(a, t) { Player.strikeAim = a; Player.strikeT = Math.max(Player.strikeT, t); },

  // ---- thrown things ----
  throwAt(w, key, make, a, o) {
    const mesh = Weapons._meshFor(key, make), sp = o.speed * Player.stats.projSpeedMul;
    mesh.position.set(Player.pos.x + Math.sin(a) * 0.8, Player.pos.y + (o.y || 1.5), Player.pos.z + Math.cos(a) * 0.8);
    mesh.scale.setScalar(o.scale || 1); mesh.rotation.set(0, a, 0);
    return Weapons._shoot(Object.assign({ poolKey: key, mesh, radius: 0.6, life: 1.6, pierce: 1, trailSize: 0.16, vel: V3(Math.sin(a) * sp, 0, Math.cos(a) * sp) }, o, { dmg: w.def.dmg(w.level) * this.damageMul() * (o.mul || 1) }));
  },

  // straight throw; bounce = how many more enemies the ball jumps to
  ball(w, key, make, o) {
    const s = this.aimAt(o.range || 20); if (!s) { w.cd = 0.12; return; }
    const n = w.def.count ? w.def.count(w.level) : 1;
    this.act('throw', 0.42); this.face(s.a, 0.25);
    for (let i = 0; i < n; i++) {
      const p = this.throwAt(w, key, make, s.a + (i - (n - 1) / 2) * 0.16, o);
      if (o.bounce) {
        p.pierce = 1 + w.def.bounce(w.level);
        p.onHit = (q, hit) => {
          const next = Enemies.list.filter(e => !e.dead && !q.hit.has(e) && U.dist2(e.pos.x, e.pos.z, hit.pos.x, hit.pos.z) < 100).sort((a, b) => U.dist2(a.pos.x, a.pos.z, hit.pos.x, hit.pos.z) - U.dist2(b.pos.x, b.pos.z, hit.pos.x, hit.pos.z))[0];
          if (!next) { q.pierce = 1; return; }
          const sp = q.vel.length(), d = V3(next.pos.x - q.mesh.position.x, next.pos.y + 0.9 - q.mesh.position.y, next.pos.z - q.mesh.position.z).normalize();
          q.vel.copy(d.multiplyScalar(sp)); q.life = 1.2;
        };
      }
    }
    SFX.shoot();
  },

  boomerang(w, key, make, o) {
    const range = w.def.range(w.level) * Player.stats.areaMul, s = this.aimAt(range + 4); if (!s) { w.cd = 0.15; return; }
    const n = w.def.count(w.level), sp = o.speed;
    this.act('throw', 0.42); this.face(s.a, 0.25);
    for (let i = 0; i < n; i++) {
      const a = s.a + (i - (n - 1) / 2) * 0.5;
      this.throwAt(w, key, make, a, Object.assign({}, o, { pierce: 9999, life: 4, boomerang: { out: true, range, speed: sp * Player.stats.projSpeedMul, angle: a } }));
    }
    SFX.shoot();
  },

  homing(w, key, make, o) {
    const n = w.def.count(w.level); let f = 0;
    for (let i = 0; i < n; i++) {
      const t = i % 2 ? Enemies.randomNear(Player.pos.x, Player.pos.z, o.range || 22) : this.target(o.range || 22); if (!t) break;
      const a = Math.random() * U.TAU, p = this.throwAt(w, key, make, a, Object.assign({ homing: 11, target: t, life: 3, speedCap: o.speed * Player.stats.projSpeedMul }, o, { speed: 6 }));
      p.vel.y = U.rand(1, 4); f++;
    }
    if (f) { this.act('cast', 0.5); SFX.shoot(); } else w.cd = 0.15;
  },

  lob(w, key, make, o) {
    const n = w.def.count(w.level), r = w.def.area(w.level) * Player.stats.areaMul; let f = 0;
    for (let i = 0; i < n; i++) {
      const t = i ? Enemies.randomNear(Player.pos.x, Player.pos.z, 15) : this.target(15); if (!t) break; f++;
      const dx = t.pos.x - Player.pos.x, dz = t.pos.z - Player.pos.z, fl = o.flight || 0.6, a = Math.atan2(dx, dz);
      const p = this.throwAt(w, key, make, a, { speed: 1, life: fl, gravity: -30, spin: 9, trail: o.color, pierce: 0, radius: 0.4 });
      const dmg = w.def.dmg(w.level); p.dmg = 0; p.vel.set(dx / fl, 15 * fl + (t.pos.y - Player.pos.y - 0.9) / fl, dz / fl);
      p.onExpire = q => {
        const at = q.mesh.position; FX.ring(at, o.color, 0.6, r * 1.6, 0.34); FX.burst(at, o.color, 14, { speed: 10, size: 0.24, life: 0.5 }); FX.burst(at, 0xffffff, 6, { speed: 7, size: 0.16, life: 0.4 });
        SFX.boom(); FX.kick(0.12); this.area(at.x, at.z, r, dmg, { knock: o.knock || 5, slow: o.slow || 0 });
        if (o.puddle) this.zone(at.x, at.z, r, o.puddle, o.color, dmg * 0.18, o.slow || 0.5);
      };
      if (!i) this.face(a, 0.25);
    }
    if (f) { this.act('throw', 0.42); SFX.shoot(); } else w.cd = 0.15;
  },

  // a patch on the ground that keeps hurting and slowing
  zone(x, z, r, life, color, dps, slow, puff) {
    const m = new THREE.Mesh(this._geo.disc = this._geo.disc ? GFX.makeDisc(3, 30, 0) : GFX.makeDisc(3, 30, 0), new THREE.MeshBasicMaterial({ color: GFX.col(color), transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, World.heightAt(x, z), z); m.renderOrder = 1; GFX.conform(m, x, z, r, 0.12);
    Weapons.scene.add(m); this.zones.push({ mesh: m, x, z, r, t: life, life, dps, slow, tick: 0, puff, color });
    if (this.zones.length > 14) { const o = this.zones.shift(); Weapons.scene.remove(o.mesh); o.mesh.geometry.dispose(); }
  },

  // short-lived mesh with its own animation
  show(mesh, dur, fn) { Weapons.scene.add(mesh); this.live.push({ mesh, t: 0, dur, fn }); fn(0, mesh); },

  // a filled wedge of light, for swings and cones
  wedge(a, r, half, color, dur, inner = 0.25, y = 1.0) {
    const g = new THREE.RingGeometry(r * inner, r, 40, 1, Math.PI / 2 - half, half * 2), n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0.05, 0, n * 1.5); c.fill(1, n * 1.5); g.setAttribute('color', new THREE.BufferAttribute(c, 3));   // light only gathers at the rim
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: GFX.col(color).multiplyScalar(1.4), vertexColors: true, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, a + Math.PI, 0); m.position.set(Player.pos.x, Player.pos.y + y, Player.pos.z);
    this.show(m, dur, (k, o) => { o.material.opacity = 0.7 * (1 - k); o.scale.setScalar(0.8 + 0.25 * k); });
  },

  // ---- hooks from the player ----
  onDash() {
    const P = Player.pos, r = Weapons.get('pink_rush'), g = Weapons.get('sea_ghost'), c = Weapons.get('sea_counter');
    this._inDash = r ? new Set() : null;
    if (c) { this.counterT = c.def.time(c.level); FX.ring(P, 0xffd23d, 0.5, 4, 0.3); }
    if (g) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 2.7, 10, 1, true), new THREE.MeshBasicMaterial({ color: GFX.col(0x9fd8ff).multiplyScalar(1.5), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(P.x, P.y + 1.35, P.z); Weapons.scene.add(m); this.decoys.push({ mesh: m, t: 1.1, w: g });
    }
  },

  onLand() {
    const w = Weapons.get('pink_dive'); if (!w || w.cd > 0) return;
    const r = w.def.area(w.level) * Player.stats.areaMul; w.cd = w.def.wait(w.level) * Player.stats.cooldownMul;
    FX.ring(Player.pos, 0xff8ac4, 0.8, r * 1.15, 0.4); FX.ring(Player.pos, 0xffffff, 0.4, r * 0.7, 0.3); FX.burst(Player.pos, 0xd8c28a, 20, { speed: 11, size: 0.28, life: 0.5 });
    SFX.boom(); FX.kick(0.5);
    this.area(Player.pos.x, Player.pos.z, r, w.def.dmg(w.level), { knock: 15, each: e => this.stun(e, 0.7) });
  },

  // true = the hit was swallowed
  onHurt(from) {
    if (this.shield > 0) {
      this.shield--; Player.invuln = 0.6; FX.ring(Player.pos, 0x8dffc4, 1, 6, 0.4); FX.burst(V3(Player.pos.x, Player.pos.y + 1.5, Player.pos.z), 0x8dffc4, 12, { speed: 9, size: 0.2, life: 0.4, additive: true, glow: 2 }); SFX.heal();
      this.area(Player.pos.x, Player.pos.z, 5, 0, { each: e => { e.knock = 0.16; const d = Math.hypot(e.pos.x - Player.pos.x, e.pos.z - Player.pos.z) || 1; e.vx += (e.pos.x - Player.pos.x) / d * 12; e.vz += (e.pos.z - Player.pos.z) / d * 12; } });
      return true;
    }
    const r = Weapons.get('gun_rage');
    if (r) { FX.ring(Player.pos, 0xff5a3d, 1, 8, 0.35); this.area(Player.pos.x, Player.pos.z, 4.5 * Player.stats.areaMul, r.def.dmg(r.level), { knock: 14 }); }
    return false;
  },

  update(dt) {
    this.counterT -= dt; this.cheerT -= dt;
    const P = Player.pos;

    // Pink's charge: everything she runs through is hit once
    if (this._inDash) {
      if (Player.dashTime > 0) {
        const w = Weapons.get('pink_rush');
        Enemies.query(P.x, P.z, 2.4 * Player.stats.areaMul, e => { if (this._inDash.has(e)) return; this._inDash.add(e); this.hurt(e, w.def.dmg(w.level), { knock: P, knockPower: 13 }); SFX.bonk(); FX.kick(0.1); });
        FX.trail(V3(P.x, P.y + 1.3, P.z), 0xff6fb5, 0.5, 0.3);
      } else {
        const w = Weapons.get('pink_rush'); if (w && this._inDash.size >= w.def.need(w.level) && Player.dashStock < Player.stats.dashCharges) Player.dashCdLeft *= 0.35;
        this._inDash = null;
      }
    }

    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i]; d.t -= dt; d.mesh.material.opacity = 0.3 + 0.25 * Math.sin(d.t * 26);
      if (d.t > 0) continue;
      const w = d.w, r = w.def.area(w.level) * Player.stats.areaMul, p = d.mesh.position;
      FX.ring(p, 0x9fd8ff, 0.8, r * 1.15, 0.36); FX.burst(p, 0x9fd8ff, 18, { speed: 12, size: 0.24, life: 0.45, additive: true, glow: 2 }); SFX.zap(); FX.kick(0.2);
      this.area(p.x, p.z, r, w.def.dmg(w.level), { knock: 9 });
      Weapons.scene.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.dispose(); this.decoys.splice(i, 1);
    }

    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t -= dt; z.tick -= dt;
      z.mesh.material.opacity = 0.42 * Math.min(1, z.t / 0.6);
      if (z.puff && U.chance(dt * 16)) { const a = Math.random() * U.TAU, r = Math.random() * z.r; FX.trail(V3(z.x + Math.cos(a) * r, z.mesh.position.y + U.rand(0.3, 1.6), z.z + Math.sin(a) * r), z.color, U.rand(0.3, 0.6), 0.5); }
      if (z.tick <= 0) { z.tick = 0.33; Enemies.query(z.x, z.z, z.r, e => Enemies.hurt(e, z.dps * this.damageMul(), { slow: z.slow, silent: !U.chance(0.4), canCrit: false })); }
      if (z.t <= 0) { Weapons.scene.remove(z.mesh); z.mesh.geometry.dispose(); z.mesh.material.dispose(); this.zones.splice(i, 1); }
    }

    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i]; s.t += dt; const k = s.t / s.dur;
      if (k >= 1) { Weapons.scene.remove(s.mesh); s.mesh.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.live.splice(i, 1); } else s.fn(k, s.mesh);
    }
  }
};

/* ---------- props ---------- */
const Props = {
  _tex: {},
  tex(id, draw) { if (!this._tex[id]) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; this._tex[id] = t; } return this._tex[id]; },
  mesh(g, m) { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; },
  mat(c, r = 0.5, map) { return new THREE.MeshStandardMaterial({ color: map ? 0xffffff : GFX.col(c), roughness: r, map: map || null, emissive: GFX.col(map ? 0xffffff : c).multiplyScalar(0.18), emissiveMap: map || null }); },

  volley() { return Props.mesh(new THREE.SphereGeometry(0.42, 18, 14), Props.mat(0, 0.6, Props.tex('v', x => { x.fillStyle = '#ffe14d'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#2b6be0'; for (let i = 0; i < 4; i++) x.fillRect(i * 32, 0, 14, 64); x.strokeStyle = '#fff'; x.lineWidth = 2; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, 64); x.stroke(); } }))); },
  baseball() { return Props.mesh(new THREE.SphereGeometry(0.27, 16, 12), Props.mat(0, 0.6, Props.tex('b', x => { x.fillStyle = '#fffdf5'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#d3263a'; x.lineWidth = 4; x.setLineDash([4, 3]); x.beginPath(); for (let i = 0; i <= 128; i += 4) x.lineTo(i, 32 + Math.sin(i / 128 * Math.PI * 4) * 18); x.stroke(); }))); },
  bowling() { const m = Props.mesh(new THREE.SphereGeometry(0.85, 22, 16), Props.mat(0x2a2f8a, 0.12)); for (const [a, b] of [[0, 0.25], [0.25, 0], [-0.25, 0]]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshBasicMaterial({ color: 0 })); h.position.set(a, b, 0.86).normalize().multiplyScalar(0.856); h.lookAt(h.position.clone().multiplyScalar(2)); m.add(h); } return m; },
  can() { const g = new THREE.Group(), s = Props.mat(0xd8dde6, 0.25); g.add(Props.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 14), Props.mat(0xd01525, 0.3))); for (const y of [0.3, -0.3]) { const c = Props.mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 14), s); if (y < 0) c.rotation.x = Math.PI; c.position.y = y; g.add(c); } const b = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.1, 14, 1, true), Props.mat(0xffffff, 0.4)); g.add(b); g.scale.setScalar(1.3); return g; },
  pie() { const g = new THREE.Group(), c = Props.mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.18, 18), Props.mat(0xd99a55, 0.8)), t = Props.mesh(new THREE.SphereGeometry(0.43, 18, 8, 0, U.TAU, 0, Math.PI / 2), Props.mat(0xfff6e6, 0.7)), r = Props.mesh(new THREE.SphereGeometry(0.11, 10, 8), Props.mat(0xe02a3c, 0.3)); t.scale.y = 0.55; t.position.y = 0.09; r.position.y = 0.38; g.add(c, t, r); return g; },
  tray() { const g = new THREE.Group(), m = Props.mat(0xc9d2dc, 0.22); g.add(Props.mesh(new THREE.BoxGeometry(1.25, 0.06, 0.85), m)); const d = Props.mat(0x9aa6b4, 0.3); for (const [x, z, w, h] of [[-0.35, 0.16, 0.4, 0.36], [0.27, 0.16, 0.6, 0.36], [-0.38, -0.22, 0.32, 0.26], [0, -0.22, 0.32, 0.26], [0.38, -0.22, 0.32, 0.26]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, h), d); b.position.set(x, 0.035, z); g.add(b); } return g; },
  scissors() { const g = new THREE.Group(), s = Props.mat(0xdfe6ee, 0.18), h = Props.mat(0xe0245e, 0.4); for (const k of [-1, 1]) { const p = new THREE.Group(), b = Props.mesh(new THREE.ConeGeometry(0.09, 0.95, 4), s), r = Props.mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 16), h); b.scale.z = 0.35; b.position.y = 0.45; r.position.set(k * 0.1, -0.24, 0); p.add(b, r); p.rotation.z = k * 0.3; g.add(p); } g.rotation.order = 'YXZ'; const o = new THREE.Group(); g.rotation.x = Math.PI / 2; o.add(g); return o; },
  word() { return Props.mesh(new THREE.OctahedronGeometry(0.26, 0), GFX.glow(0xc05cff, 2.2)); },
  crane() { const v = [0, 0, 0.75, 0.14, 0, 0, 0, 0.18, 0, -0.14, 0, 0, 0, 0, 0.75, 0, 0.18, 0, 0.14, 0, 0.1, 1, 0.32, -0.12, 0.1, 0, -0.35, -0.14, 0, 0.1, -0.1, 0, -0.35, -1, 0.32, -0.12, 0, 0.05, -0.1, 0.07, 0, -0.3, 0, 0.42, -0.85, 0, 0.05, -0.1, 0, 0.42, -0.85, -0.07, 0, -0.3], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); const m = Props.mat(0xfff0f4, 0.8); m.side = THREE.DoubleSide; m.emissive = GFX.col(0xff9fc0).multiplyScalar(0.35); return Props.mesh(g, m); },
  bat() { return Props.mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.06], [0.07, 0.12], [0.08, 0.7], [0.17, 1.5], [0.18, 2.1], [0.12, 2.25], [0, 2.27]].map(p => new THREE.Vector2(p[0], p[1])), 14), Props.mat(0xb9803f, 0.45)); }
};

/* ---------- skill table ---------- */
const melee = (o) => Object.assign({ basic: true, max: HERO_LV, melee: true, fire(w) { Combo.fire(w); } }, o);
const skill = (o) => Object.assign({ max: HERO_LV, wait: o.cd }, o);
const J = { m: 'jab', arc: 0.36, mul: 1, knock: 7 }, C = { m: 'cross', arc: 0.36, mul: 1, knock: 7 };

const WEAPONS = {
  /* 핑크 — 발차기. 뛰어들수록 강하다 */
  pink_combo: melee({ name: '핑크 콤보', icon: '👊', color: 0xff4fa0, desc: '잽, 스트레이트, 하이킥. 하이킥은 넓게 날린다.', up: ['데미지 증가', '더 빠르게', '범위와 데미지 증가', '완성: 하이킥 데미지 2배'],
    steps: [J, C, { m: 'kick', arc: 0.62, mul: 2, knock: 17, reach: 1.25, big: true }], cd: l => 0.46 - l * 0.03, dmg: l => 24 + l * 11, area: l => 4.3 + l * 0.32, last: 2 }),
  pink_whirl: skill({ name: '회오리 킥', icon: '🌪️', desc: '주변 전체를 한 바퀴 휩쓸어 멀리 날린다.', up: ['데미지 증가', '범위 증가', '더 자주', '완성: 두 바퀴 연속'],
    cd: l => 4.6 - l * 0.45, dmg: l => 44 + l * 24, area: l => 5 + l * 0.45,
    fire(w) {
      const r = this.area(w.level) * Player.stats.areaMul; if (!Enemies.nearest(Player.pos.x, Player.pos.z, r)) { w.cd = 0.15; return; }
      const hit = () => { const n = Skills.area(Player.pos.x, Player.pos.z, r, this.dmg(w.level), { knock: 18 }); Skills.wedge(Math.random() * 6, r, Math.PI, 0xff6fb5, 0.3, 0.55, 1.4); FX.ring(Player.pos, 0xff8ac4, 1, r * 1.1, 0.3); if (n) { SFX.bonk(); FX.kick(0.35); } };
      Player.hero.move('kick', 0.5); Player.spinT = 0.45; hit(); if (w.level >= HERO_LV) Skills.live.push({ mesh: new THREE.Group(), t: 0, dur: 0.35, fn(k) { if (k > 0.8 && !this.d) { this.d = 1; Player.spinT = 0.4; hit(); } } });
    } }),
  pink_dive: skill({ name: '점프 찍기', icon: '💫', desc: '점프했다 내려오는 순간 땅을 찍어 주변을 기절시킨다. (SPACE)', up: ['데미지 증가', '범위 증가', '더 자주', '완성: 범위와 데미지 크게 증가'],
    passive: true, cd: () => 999, wait: l => 2.6 - l * 0.25, dmg: l => 50 + l * 28 + (l > 4 ? 60 : 0), area: l => 4.6 + l * 0.5 + (l > 4 ? 1.4 : 0), fire() { } }),
  pink_rush: skill({ name: '돌진 킥', icon: '🚀', desc: '회피로 뚫고 지나간 적을 전부 때린다. 3명 이상이면 회피가 빨리 찬다. (SHIFT)', up: ['데미지 증가', '2명만 맞아도 회전', '데미지 증가', '완성: 1명만 맞아도 회전'],
    passive: true, cd: () => 999, dmg: l => 40 + l * 26, need: l => l > 4 ? 1 : l > 2 ? 2 : 3, fire() { } }),

  /* 제이 — 배구. 멀리서 던지고 버틴다 */
  jay_spike: skill({ basic: true, name: '배구 스파이크', icon: '🏐', desc: '공이 적에게 맞고 옆의 적에게 튄다.', up: ['한 번 더 튄다', '데미지 증가', '한 번 더 튄다', '완성: 공 2개'],
    cd: l => 0.74 - l * 0.045, dmg: l => 17 + l * 9, bounce: l => 1 + Math.ceil(l / 2), count: l => l > 4 ? 2 : 1, fire(w) { Skills.ball(w, 'volley', Props.volley, { speed: 25, bounce: true, spin: 14, trail: 0xffe14d, radius: 0.75, knock: 4, life: 1.1 }); } }),
  jay_orbit: skill({ name: '공 돌리기', icon: '🪀', desc: '배구공이 몸 주위를 돌며 다가오는 적을 친다.', up: ['공 +1', '데미지 증가', '공 +1', '완성: 공 +2, 더 넓게'],
    passive: true, orbit: true, make: () => Props.volley(), cd: () => 999, dmg: l => 15 + l * 8, count: l => [2, 3, 3, 4, 6][l - 1], radius: l => 3.3 + l * 0.22, fire() { } }),
  jay_ace: skill({ name: '서브 에이스', icon: '☄️', desc: '강한 서브가 일직선으로 전부 뚫고 간다.', up: ['데미지 증가', '더 자주', '데미지 증가', '완성: 3방향 서브'],
    cd: l => 3.7 - l * 0.35, dmg: l => 42 + l * 24, count: l => l > 4 ? 3 : 1, fire(w) { Skills.ball(w, 'volley', Props.volley, { speed: 38, pierce: 99, scale: 1.7, radius: 1.2, knock: 15, trail: 0xff9a3d, trailSize: 0.34, spin: 22, life: 0.9, range: 24 }); } }),
  jay_cheer: skill({ name: '응원', icon: '📣', desc: '체력을 채우고 5초 동안 공격이 35% 빨라진다.', up: ['회복 증가', '더 자주', '회복 증가', '완성: 주변 적도 밀어낸다'],
    cd: l => 15 - l * 1.3, heal: l => 5 + l * 3, fire(w) { Player.heal(this.heal(w.level)); Skills.cheerT = 5; Skills.act('cast', 0.6); FX.ring(Player.pos, 0xb6ff3d, 0.6, 7, 0.5); FX.burst(V3(Player.pos.x, Player.pos.y + 2.5, Player.pos.z), 0xffe14d, 14, { speed: 7, size: 0.18, life: 0.7, additive: true, glow: 1.6 }); SFX.heal(); if (w.level >= HERO_LV) Skills.area(Player.pos.x, Player.pos.z, 7, 40, { knock: 22 }); } }),

  /* 세아 — 가장 빠르고 가장 약하다. 피하면서 이긴다 */
  sea_pitch: skill({ basic: true, name: '야구공 던지기', icon: '⚾', desc: '빠른 공을 쉬지 않고 던진다.', up: ['데미지 증가', '적 1명 관통', '더 빠르게', '완성: 한 번에 2개'],
    cd: l => 0.44 - l * 0.03, dmg: l => 17 + l * 9.5, count: l => l > 4 ? 2 : 1, fire(w) { Skills.ball(w, 'baseball', Props.baseball, { speed: 34, spin: 20, trail: 0xffffff, trailSize: 0.13, radius: 0.6, knock: 3, pierce: w.level > 2 ? 2 : 1, life: 0.8 }); } }),
  sea_flash: skill({ name: '휴대폰 플래시', icon: '📸', desc: '앞쪽 적을 찰칵, 잠시 굳게 만든다.', up: ['더 오래 굳는다', '범위 증가', '더 자주', '완성: 사방으로 찰칵'],
    cd: l => 6.4 - l * 0.6, dmg: l => 14 + l * 9, area: l => 8 + l * 0.6, time: l => 1.1 + l * 0.25,
    fire(w) { const r = this.area(w.level) * Player.stats.areaMul, s = Skills.aimAt(r); if (!s) { w.cd = 0.2; return; } const half = w.level >= HERO_LV ? Math.PI : 0.85; Skills.act('cast', 0.45); Skills.face(s.a, 0.3); Skills.wedge(s.a, r, half, 0xffffff, 0.28, 0.08, 1.3); FX.burst(V3(Player.pos.x + Math.sin(s.a), Player.pos.y + 1.8, Player.pos.z + Math.cos(s.a)), 0xffffff, 8, { speed: 6, size: 0.2, life: 0.25, additive: true, glow: 3 }); SFX.tone(1900, 0.05, 'square', 0.16); setTimeout(() => SFX.tone(1300, 0.06, 'square', 0.14), 70); Skills.area(Player.pos.x, Player.pos.z, r, this.dmg(w.level), { aim: s.a, half, each: e => Skills.stun(e, this.time(w.level)) }); } }),
  sea_ghost: skill({ name: '잔상', icon: '👥', desc: '회피한 자리에 잔상이 남아 1초 뒤 터진다. (SHIFT)', up: ['데미지 증가', '범위 증가', '데미지 증가', '완성: 범위와 데미지 크게 증가'],
    passive: true, cd: () => 999, dmg: l => 46 + l * 26 + (l > 4 ? 60 : 0), area: l => 4 + l * 0.4 + (l > 4 ? 1.5 : 0), fire() { } }),
  sea_counter: skill({ name: '역공', icon: '⚡', desc: '회피 직후 2초 동안 모든 공격이 세진다. (SHIFT)', up: ['더 세게', '더 오래', '더 세게', '완성: 데미지 2.6배'],
    passive: true, cd: () => 999, bonus: l => [1.5, 1.7, 1.7, 2, 2.6][l - 1], time: l => l > 2 ? 3 : 2, fire() { } }),

  /* 건 — 느리지만 한 방이 가장 세다 */
  gun_hook: melee({ name: '묵직한 훅', icon: '🥊', color: 0xff5a3d, desc: '느리지만 맞은 적은 멀리 날아간다.', up: ['데미지 증가', '범위 증가', '데미지 증가', '완성: 맞은 적 기절'],
    steps: [{ m: 'cross', arc: 0.5, mul: 1, knock: 17, big: true }, { m: 'hook', arc: 0.5, mul: 1.35, knock: 22, big: true }], cd: l => 0.84 - l * 0.04, dmg: l => 46 + l * 22, area: l => 4.4 + l * 0.3, slow: true, stunAt: 5 }),
  gun_bat: skill({ name: '배트 풀스윙', icon: '🏏', desc: '배트로 앞쪽을 크게 쓸어 버린다.', up: ['데미지 증가', '더 자주', '범위 증가', '완성: 한 바퀴 스윙'],
    cd: l => 5 - l * 0.45, dmg: l => 70 + l * 34, area: l => 5.6 + l * 0.4,
    fire(w) {
      const r = this.area(w.level) * Player.stats.areaMul, s = Skills.aimAt(r); if (!s) { w.cd = 0.15; return; } const half = w.level >= HERO_LV ? Math.PI : 1.75, bat = Props.bat(); bat.scale.setScalar(r / 3.4); bat.rotation.order = 'YXZ'; Skills.face(s.a, 0.4); Player.hero.move('throw', 0.45, true);
      Skills.show(bat, 0.26, (k, m) => { m.position.set(Player.pos.x, Player.pos.y + 1.4, Player.pos.z); m.rotation.set(Math.PI / 2, s.a + half * (1 - 2 * k), 0); }); Skills.wedge(s.a, r, half, 0xffb36b, 0.34, 0.4, 1.3);
      if (Skills.area(Player.pos.x, Player.pos.z, r, this.dmg(w.level), { aim: s.a, half, knock: 26 })) { SFX.bonk(); SFX.boom(); FX.kick(0.5); Game.hitStop = 0.05; }
    } }),
  gun_quake: skill({ name: '내려찍기', icon: '🌋', desc: '바닥을 내려쳐 땅이 한 줄로 갈라진다.', up: ['데미지 증가', '더 길게', '더 자주', '완성: 세 갈래로 갈라진다'],
    cd: l => 5.6 - l * 0.5, dmg: l => 56 + l * 30, len: l => 11 + l * 1.4,
    fire(w) {
      const s = Skills.aimAt(12); if (!s) { w.cd = 0.2; return; } Skills.face(s.a, 0.5); if (Player.hero.busy.U <= 0) Player.hero.move('smash', 0.5, true); const hit = new Set(), P = Player.pos.clone(), L = this.len(w.level), dmg = this.dmg(w.level);
      for (const off of w.level >= HERO_LV ? [-0.5, 0, 0.5] : [0]) { let last = 0; Skills.show(new THREE.Group(), 0.5, k => { while (last < k * L) { last += 1.4; const x = P.x + Math.sin(s.a + off) * last, z = P.z + Math.cos(s.a + off) * last, at = V3(x, World.heightAt(x, z) + 0.2, z); FX.burst(at, 0x8a5a35, 7, { speed: 9, size: 0.36, life: 0.55 }); FX.burst(at, 0xff7a3d, 3, { speed: 7, size: 0.2, life: 0.4, additive: true, glow: 2 }); Skills.area(x, z, 2 * Player.stats.areaMul, 0, { each: e => { if (hit.has(e)) return; hit.add(e); Skills.hurt(e, dmg, { knock: V3(x, 0, z), knockPower: 9 }); Skills.stun(e, 0.5); } }); } }); }
      SFX.boom(); FX.kick(0.55);
    } }),
  gun_rage: skill({ name: '분노', icon: '😡', desc: '체력이 깎일수록 세지고, 맞으면 주변을 밀쳐낸다.', up: ['더 세게', '밀쳐내기 강화', '더 세게', '완성: 최대 3배'],
    passive: true, cd: () => 999, bonus: l => [0.8, 1.05, 1.3, 1.6, 2][l - 1], dmg: l => 26 + l * 18, fire() { } }),

  /* 채영 — 가위와 비웃음. 천천히 말려 죽인다 */
  chae_cut: melee({ name: '가위 베기', icon: '✂️', color: 0xff2e63, desc: '베인 적은 3초 동안 계속 피해를 입는다.', up: ['데미지 증가', '출혈 증가', '더 빠르게', '완성: 출혈 2배'],
    steps: [J, C], cd: l => 0.42 - l * 0.024, dmg: l => 17 + l * 8, area: l => 4.5 + l * 0.32, bleed: l => (11 + l * 7) * (l > 4 ? 2 : 1) }),
  chae_throw: skill({ name: '가위 던지기', icon: '🌀', desc: '빙글 돌아 되돌아오며 두 번 벤다.', up: ['데미지 증가', '가위 +1', '더 멀리', '완성: 가위 +2'],
    cd: l => 2.7 - l * 0.2, dmg: l => 20 + l * 11, count: l => [1, 1, 2, 2, 4][l - 1], range: l => 10 + l * 1.1, fire(w) { Skills.boomerang(w, 'scissors', Props.scissors, { speed: 18, spin: 20, trail: 0xff2e63, radius: 0.95, onHit: (p, e) => Skills.bleed(e, (6 + w.level * 4) * Skills.damageMul(), 3) }); } }),
  chae_sneer: skill({ name: '비웃음', icon: '😏', desc: '주변 적이 느려지고 5초 동안 피해를 더 받는다.', up: ['약점 +10%', '범위 증가', '더 자주', '완성: 약점 2배'],
    cd: l => 8.4 - l * 0.7, area: l => 8 + l * 0.7, weak: l => [0.3, 0.4, 0.4, 0.5, 1][l - 1], fire(w) { const r = this.area(w.level) * Player.stats.areaMul; if (!Enemies.nearest(Player.pos.x, Player.pos.z, r)) { w.cd = 0.2; return; } Skills.act('laugh', 0.8); FX.ring(Player.pos, 0xc05cff, 1, r * 1.05, 0.55); FX.ring(Player.pos, 0xff2e63, 0.5, r * 0.7, 0.45); [880, 740, 880, 660].forEach((f, i) => setTimeout(() => SFX.tone(f, 0.07, 'triangle', 0.14), i * 90)); Skills.area(Player.pos.x, Player.pos.z, r, 0, { each: e => { e.vuln = this.weak(w.level); e.vulnT = 5; e.slow = Math.max(e.slow, 1); } }); } }),
  chae_gossip: skill({ name: '험담', icon: '💬', desc: '험담이 적을 쫓아가 맞히고 옆으로 번진다.', up: ['험담 +1', '데미지 증가', '험담 +1', '완성: 2명에게 더 번진다'],
    cd: l => 2.1 - l * 0.12, dmg: l => 16 + l * 8, count: l => [2, 3, 3, 4, 4][l - 1], fire(w) { Skills.homing(w, 'word', Props.word, { speed: 21, spin: 9, trail: 0xc05cff, trailSize: 0.2, pierce: w.level > 4 ? 4 : 2, onHit: p => { p.target = null; p.life = Math.min(p.life, 1); } }); } }),

  /* 린 — 가장 빠른 연타. 약해진 적을 끝낸다 */
  rin_rush: melee({ name: '린 연타', icon: '👊', color: 0x3fe0a0, desc: '주먹 네 번을 빠르게 꽂고 돌려차기로 끝낸다.', up: ['데미지 증가', '더 빠르게', '데미지 증가', '완성: 돌려차기 범위 2배'],
    steps: [J, C, J, C, { m: 'back', arc: 0.8, mul: 2.4, knock: 15, reach: 1.2, big: true }], cd: l => 0.32 - l * 0.02, dmg: l => 15 + l * 7, area: l => 4 + l * 0.25, wide: 5 }),
  rin_powder: skill({ name: '소화기 분사', icon: '🧯', desc: '앞쪽에 흰 분말을 뿜어 크게 느리게 만든다.', up: ['데미지 증가', '범위 증가', '더 자주', '완성: 뿜은 자리에 분말이 남는다'],
    cd: l => 5.2 - l * 0.45, dmg: l => 9 + l * 5, area: l => 7 + l * 0.6,
    fire(w) {
      const r = this.area(w.level) * Player.stats.areaMul, s = Skills.aimAt(r); if (!s) { w.cd = 0.2; return; } Skills.act('cast', 0.8); Skills.face(s.a, 0.6); let n = 0; const dmg = this.dmg(w.level);
      Skills.show(new THREE.Group(), 0.75, k => { const P = Player.pos; for (let i = 0; i < 3; i++) { const a = s.a + U.rand(-0.5, 0.5), d = U.rand(0.12, 1) * r; FX.trail(V3(P.x + Math.sin(a) * d, P.y + U.rand(0.6, 2), P.z + Math.cos(a) * d), 0xc8d4dc, 0.25 + d * 0.06, 0.4); } if (k * 5 >= n) { n++; Skills.area(P.x, P.z, r, dmg, { aim: s.a, half: 0.62, slow: 1, knock: 3, canCrit: false, silent: n % 2 === 0 }); SFX.noise(0.16, 0.12, 4200); } });
      if (w.level >= HERO_LV) Skills.zone(Player.pos.x + Math.sin(s.a) * r * 0.6, Player.pos.z + Math.cos(s.a) * r * 0.6, r * 0.45, 4, 0xe8eef2, 14, 0.9, true);
    } }),
  rin_fly: skill({ name: '플라잉 옆차기', icon: '🦵', desc: '가장 센 적에게 날아가 걷어찬다. 나는 동안은 맞지 않는다.', up: ['데미지 증가', '더 자주', '데미지 증가', '완성: 착지할 때 주변도 날린다'],
    cd: l => 6 - l * 0.55, dmg: l => 72 + l * 38,
    fire(w) {
      let t = null; Enemies.query(Player.pos.x, Player.pos.z, 13, e => { if (!t || e.hp > t.hp) t = e; }); if (!t || Player.dashTime > 0 || !Player.onGround) { w.cd = 0.2; return; }
      const P = Player.pos, a = Math.atan2(t.pos.x - P.x, t.pos.z - P.z), d = Math.max(0, Math.hypot(t.pos.x - P.x, t.pos.z - P.z) - 1.6 - t.radius), from = P.clone(), hit = new Set(); Player.hero.busy.L = Player.hero.busy.U = 0; Player.hero.move('kick', 0.5); Skills.face(a, 0.5); Player.invuln = Math.max(Player.invuln, 0.45); SFX.dash();
      Skills.show(new THREE.Group(), 0.25, k => { P.x = from.x + Math.sin(a) * d * k; P.z = from.z + Math.cos(a) * d * k; World.confine(P, 2); World.resolveCircle(P, Player.radius, P.y + 0.25); FX.trail(V3(P.x, P.y + 1.4, P.z), 0x3fe0a0, 0.45, 0.3); Skills.area(P.x, P.z, 2.6, 0, { each: e => { if (hit.has(e)) return; hit.add(e); Skills.hurt(e, this.dmg(w.level) * (e === t ? 1 : 0.5), { knock: from, knockPower: 20 }); FX.kick(0.16); SFX.bonk(); } }); if (k > 0.85 && w.level >= HERO_LV && !hit.end) { hit.end = 1; FX.ring(P, 0x3fe0a0, 1, 7, 0.4); Skills.area(P.x, P.z, 5.5, 80, { knock: 18 }); } });
    } }),
  rin_finish: skill({ name: '끝장내기', icon: '☠️', desc: '체력이 25% 아래인 적은 맞는 즉시 쓰러진다.', up: ['30% 아래', '35% 아래', '40% 아래', '완성: 쓰러뜨리면 체력 회복'],
    passive: true, cd: () => 999, line: l => 0.2 + l * 0.05, fire() { } }),

  /* 유이 — 약하지만 준비가 좋다. 막고 돌려준다 */
  yui_crane: skill({ basic: true, name: '종이학', icon: '🕊️', desc: '종이학이 적을 스스로 찾아간다.', up: ['종이학 +1', '데미지 증가', '종이학 +1', '완성: 종이학 +2'],
    cd: l => 1.0 - l * 0.04, dmg: l => 11 + l * 5, count: l => [2, 3, 3, 4, 6][l - 1], fire(w) { Skills.homing(w, 'crane', Props.crane, { speed: 19, trail: 0xff9fc0, trailSize: 0.14, look: true, radius: 0.7 }); } }),
  yui_tray: skill({ name: '식판 던지기', icon: '🍱', desc: '식판이 날아갔다가 손으로 돌아온다.', up: ['데미지 증가', '식판 +1', '더 멀리', '완성: 식판 +1, 기절'],
    cd: l => 2.6 - l * 0.18, dmg: l => 20 + l * 10, count: l => [1, 1, 2, 2, 3][l - 1], range: l => 11 + l * 1.1, fire(w) { Skills.boomerang(w, 'tray', Props.tray, { speed: 17, spinY: 16, trail: 0xdfe8f2, radius: 1.1, knock: 8, onHit: (p, e) => { if (w.level >= HERO_LV) Skills.stun(e, 0.6); } }); } }),
  yui_pie: skill({ name: '크림 파이', icon: '🥧', desc: '터진 자리에 크림이 남아 적이 미끄러지듯 느려진다.', up: ['데미지 증가', '범위 증가', '파이 +1', '완성: 파이 +1'],
    cd: l => 4.2 - l * 0.3, dmg: l => 22 + l * 11, count: l => [1, 1, 1, 2, 3][l - 1], area: l => 3.4 + l * 0.35, fire(w) { Skills.lob(w, 'pie', Props.pie, { color: 0xffeccc, slow: 0.9, puddle: 3.2 }); } }),
  yui_charm: skill({ name: '부적', icon: '🧿', desc: '공격 한 번을 완전히 막고 주변을 밀어낸다.', up: ['더 자주', '더 자주', '더 자주', '완성: 두 번까지 막는다'],
    cd: l => 20 - l * 2, fire(w) { const m = w.level >= HERO_LV ? 2 : 1; if (Skills.shield < m) { Skills.shield++; FX.ring(Player.pos, 0x8dffc4, 3, 1.2, 0.5); SFX.tone(990, 0.12, 'triangle', 0.14, 1480); } } }),

  /* 카이토 — 바닥을 자기 것으로 만든다 */
  kaito_cola: skill({ basic: true, name: '콜라 투척', icon: '🥤', desc: '콜라 캔이 떨어진 자리에서 터진다.', up: ['데미지 증가', '범위 증가', '더 빠르게', '완성: 캔 2개'],
    cd: l => 0.98 - l * 0.06, dmg: l => 21 + l * 8, count: l => l > 4 ? 2 : 1, area: l => 2.8 + l * 0.28, fire(w) { Skills.lob(w, 'can', Props.can, { color: 0xb5472a, flight: 0.46, knock: 7 }); } }),
  kaito_bowl: skill({ name: '볼링공', icon: '🎳', desc: '무거운 공이 굴러가며 전부 쓰러뜨린다.', up: ['데미지 증가', '더 자주', '더 크게', '완성: 공 2개'],
    cd: l => 4.8 - l * 0.4, dmg: l => 52 + l * 28, count: l => l > 4 ? 2 : 1, fire(w) { Skills.ball(w, 'bowling', Props.bowling, { speed: 17, pierce: 99, radius: w.level > 3 ? 1.9 : 1.4, scale: w.level > 3 ? 1.35 : 1, roll: true, y: 0.85, knock: 19, trail: 0x6f7bff, trailSize: 0.26, life: 1.9 }); } }),
  kaito_smoke: skill({ name: '분말 장막', icon: '💨', desc: '지나온 자리에 분말 구름을 남긴다. 들어온 적은 느려지고 계속 다친다.', up: ['데미지 증가', '더 넓게', '더 오래', '완성: 데미지 2배'],
    cd: l => 2.8 - l * 0.16, dmg: l => (6 + l * 3) * (l > 4 ? 2 : 1), area: l => 3 + l * 0.32, time: l => 4 + l * 0.4, fire(w) { Skills.zone(Player.pos.x, Player.pos.z, this.area(w.level) * Player.stats.areaMul, this.time(w.level), 0xd9e2e8, this.dmg(w.level), 0.85, true); SFX.noise(0.2, 0.08, 3600); } }),
  kaito_trap: skill({ name: '콜라 함정', icon: '🧨', desc: '흔든 콜라를 깔아 둔다. 적이 밟으면 크게 터진다.', up: ['데미지 증가', '함정 +2', '범위 증가', '완성: 함정 +3'],
    cd: l => 2.6 - l * 0.2, dmg: l => 40 + l * 19, area: l => 3.2 + l * 0.35, most: l => [4, 4, 6, 6, 9][l - 1],
    fire(w) {
      if (Skills.live.filter(o => o.trap).length >= this.most(w.level)) { w.cd = 0.4; return; } const m = Props.can(), x = Player.pos.x, z = Player.pos.z, y = World.heightAt(x, z); m.position.set(x, y + 0.42, z);
      Skills.show(m, 25, (k, o) => { if (o.gone) return; o.rotation.z = Math.sin(performance.now() * 0.03) * 0.09; const e = k > 0.02 && Enemies.nearest(x, z, 1.9); if (!e) return; o.gone = true; o.visible = false; const l = Skills.live.find(q => q.mesh === o); l.t = l.dur; l.trap = false; const r = this.area(w.level) * Player.stats.areaMul, at = V3(x, y + 0.4, z); FX.ring(at, 0xd0452a, 0.6, r * 1.2, 0.4); FX.burst(at, 0x8a2f18, 18, { speed: 14, size: 0.28, life: 0.6 }); FX.burst(at, 0xfff0e0, 10, { speed: 12, size: 0.18, life: 0.5 }); SFX.boom(); FX.kick(0.3); Skills.area(x, z, r, this.dmg(w.level), { knock: 13 }); }); Skills.live[Skills.live.length - 1].trap = true;
    } })
};
for (const id in WEAPONS) WEAPONS[id].id = id;
