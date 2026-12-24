/* ============================================================
   MEGABONK — weapons, projectiles, orbitals
   ============================================================ */
'use strict';

const Weapons = {
  scene: null,
  owned: [],
  projectiles: [],
  enemyShots: [],
  orbs: [],
  swings: [],
  pools: {},

  init(scene) {
    this.scene = scene;
    this.clearAll();
  },

  clearAll() {
    Combo.reset(); Skills.reset();
    for (const p of this.projectiles) this._release(p);
    this.projectiles.length = 0;
    for (const p of this.enemyShots) { this.scene.remove(p.mesh); }
    this.enemyShots.length = 0;
    for (const o of this.orbs) this.scene.remove(o.mesh);
    this.orbs.length = 0;
    for (const s of this.swings) this.scene.remove(s.mesh);
    this.swings.length = 0;
    this.owned.length = 0;
  },

  // weapons point at the nearest enemy, falling back to the way you are walking
  aimAngle(range) {
    const t = Enemies.nearest(Player.pos.x, Player.pos.z, range || 20);
    if (t) return Math.atan2(t.pos.x - Player.pos.x, t.pos.z - Player.pos.z);
    return Math.atan2(Player.aim.x, Player.aim.z);
  },

  has(id) { return this.owned.some(w => w.id === id); },
  get(id) { return this.owned.find(w => w.id === id); },
  levelOf(id) { const w = this.get(id); return w ? w.level : 0; },

  add(id) {
    const def = WEAPONS[id];
    if (!def) return null;
    let w = this.get(id);
    if (w) {
      if (w.level < def.max) w.level++;
    } else {
      w = { id, def, level: 1, cd: 0.35 };
      this.owned.push(w);
    }
    if (def.orbit) this._rebuildOrbs();
    return w;
  },

  // ---------- pooling ----------
  _meshFor(key, make) {
    const pool = this.pools[key] || (this.pools[key] = []);
    const m = pool.pop() || make();
    m.visible = true;
    this.scene.add(m);
    return m;
  },

  _release(p) {
    this.scene.remove(p.mesh);
    (this.pools[p.poolKey] || (this.pools[p.poolKey] = [])).push(p.mesh);
  },

  _shoot(opts) {
    const p = {
      poolKey: opts.poolKey,
      mesh: opts.mesh,
      vel: opts.vel,
      dmg: opts.dmg,
      life: opts.life || 3,
      radius: opts.radius || 0.5,
      pierce: opts.pierce === undefined ? 1 : opts.pierce,
      hit: new Set(),
      homing: opts.homing || 0,
      target: opts.target || null,
      gravity: opts.gravity || 0,
      spin: opts.spin || 0,
      speedCap: opts.speedCap || 0,
      trail: opts.trail || 0,
      trailSize: opts.trailSize || 0.2,
      trailT: 0,
      onExpire: opts.onExpire || null,
      onHit: opts.onHit || null,
      boomerang: opts.boomerang || null,
      knock: opts.knock || 0,
      slow: opts.slow || 0,
      age: 0,
      spinY: opts.spinY || 0, roll: !!opts.roll, look: !!opts.look, scale: opts.scale || 1
    };
    this.projectiles.push(p);
    return p;
  },

  // ---------- orbitals ----------
  _rebuildOrbs() {
    const w = this.owned.find(o => o.def.orbit);
    for (const o of this.orbs) {
      this.scene.remove(o.mesh);
    }
    this.orbs.length = 0;
    if (!w) return;
    const n = w.def.count(w.level);
    for (let i = 0; i < n; i++) {
      const mesh = w.def.make();
      this.scene.add(mesh);
      this.orbs.push({ mesh, phase: (i / n) * U.TAU, cd: 0 });
    }
  },

  // ---------- enemy fire ----------
  get SHOT() { return this._shot || (this._shot = { geo: new THREE.IcosahedronGeometry(0.52, 1), mat: GFX.glow(0xff1206, 1.25) }); },
  enemyShot(from, toPos) {
    // thrown in an arc at where the player is heading; a red circle shows the spot until it lands
    const at = this._lob || (this._lob = new THREE.Vector3()), lead = U.rand(0.1, 0.55);
    at.set(toPos.x + Player.vel.x * lead, 0, toPos.z + Player.vel.z * lead); World.confine(at, 3);
    const x = at.x, z = at.z, fx = from.pos.x, fz = from.pos.z, y0 = from.pos.y + 1.4, y1 = Bosses.ground(x, z) + 0.3, t = U.clamp(Math.hypot(x - fx, z - fz) / 13, 0.85, 1.4);
    Bosses.hold(() => new THREE.Mesh(this.SHOT.geo, this.SHOT.mat), t, (k, m) => { m.position.set(U.lerp(fx, x, k), U.lerp(y0, y1, k) + Math.sin(k * Math.PI) * 4.2, U.lerp(fz, z, k)); if (k > 0 && U.chance(0.4)) FX.trail(m.position, 0xff4030, 0.34, 0.28); });
    Bosses.warn({ x, z, r: 1.7 }, t, { dmg: from.dmg * 0.85, land: () => FX.burst(at.set(x, y1, z), 0xff4030, 8, { speed: 7, size: 0.24, life: 0.35 }) });
    SFX.shoot();
  },

  // ---------- per-frame ----------
  _clock: 0,

  update(dt) {
    this._clock += dt;
    // fire timers
    for (const w of this.owned) {
      const def = w.def;
      w.cd -= dt;
      if (def.passive) continue;
      if (w.cd <= 0) {
        const interval = def.cd(w.level) * Player.stats.cooldownMul / (Player.stats.attackSpeedMul * Skills.speedMul());
        w.cd = Math.max(0.05, interval);
        SFX.now = def.id; const full = w.cd; def.fire(w); SFX.now = null; if (w.cd === full) SFX.skill(def.id);      // a skill that found nobody shortens its own wait and stays silent
      }
    }

    this._updateProjectiles(dt);
    this._updateEnemyShots(dt);
    this._updateOrbs(dt);
    this._updateSwings(dt);
    Combo.update(dt);
    Skills.update(dt);
  },

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.life -= dt;

      if (p.boomerang) {
        const b = p.boomerang;
        const travelled = p.age * b.speed;
        if (b.out && travelled > b.range) {
          b.out = false;
          p.hit.clear();            // one fresh set of hits on the way home
        }
        if (!b.out) {
          const dx = Player.pos.x - p.mesh.position.x;
          const dy = (Player.pos.y + 1.3) - p.mesh.position.y;
          const dz = Player.pos.z - p.mesh.position.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          p.vel.set(dx / d * b.speed * 1.35, dy / d * b.speed * 0.4, dz / d * b.speed * 1.35);
          if (d < 1.5) { this._release(p); U.swapRemove(this.projectiles, i); continue; }
        }
      }

      if (p.homing) {
        let t = p.target;
        if (!t || t.dead) t = p.target = Enemies.nearest(p.mesh.position.x, p.mesh.position.z, 30);
        if (t) {
          const dx = t.pos.x - p.mesh.position.x;
          const dy = (t.pos.y + 0.8) - p.mesh.position.y;
          const dz = t.pos.z - p.mesh.position.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          p.vel.x += (dx / d) * p.homing * dt * 9;
          p.vel.y += (dy / d) * p.homing * dt * 9;
          p.vel.z += (dz / d) * p.homing * dt * 9;
          const cap = p.speedCap || 20;   // fallback for non-capped homers
          const sp = p.vel.length();
          if (sp > cap) p.vel.multiplyScalar(cap / sp);
        }
      }

      if (p.gravity) p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.roll) {                                // bowling ball: hugs the ground and turns as far as it travels
        p.mesh.position.y = World.heightAt(p.mesh.position.x, p.mesh.position.z) + 0.85 * p.scale;
        p.mesh.rotation.order = 'YXZ'; p.mesh.rotation.y = Math.atan2(p.vel.x, p.vel.z); p.mesh.rotation.x += Math.hypot(p.vel.x, p.vel.z) * dt / (0.85 * p.scale);
      }
      if (p.look) p.mesh.rotation.set(0, Math.atan2(p.vel.x, p.vel.z), Math.sin(p.age * 18) * 0.25);
      if (p.spinY) p.mesh.rotation.set(0.25, p.mesh.rotation.y + p.spinY * dt, 0);
      if (p.spin) { p.mesh.rotation.y += p.spin * dt; p.mesh.rotation.x += p.spin * 0.4 * dt; }

      if (p.trail) {
        p.trailT = (p.trailT || 0) - dt;
        if (p.trailT <= 0) { p.trailT = 0.028; FX.trail(p.mesh.position, p.trail, p.trailSize || 0.2); }
      }

      // ---- collisions ----
      if (p.pierce > 0 && p.dmg > 0) {
        let done = false;
        Enemies.query(p.mesh.position.x, p.mesh.position.z, p.radius + 0.4, e => {
          if (done || p.hit.has(e)) return;
          if (Math.abs(e.pos.y - p.mesh.position.y) > 3.5) return;
          p.hit.add(e);
          Enemies.hurt(e, p.dmg, { knock: p.knock ? p.mesh.position : null, knockPower: p.knock, slow: p.slow });
          SFX.hit();
          FX.burst(p.mesh.position, 0xffffff, 3, { speed: 5, size: 0.16, life: 0.3, grav: -10 });
          if (p.onHit) p.onHit(p, e);
          p.pierce--;
          if (p.pierce <= 0) done = true;
        });
        if (done) {
          if (p.onExpire) p.onExpire(p);
          this._release(p);
          U.swapRemove(this.projectiles, i);
          continue;
        }
      }

      // scenery stops shots. A bonkerang turns for home instead of dying,
      // and a bomb detonates against whatever it hit.
      let hitProp = false;
      if (!p.roll && World.blocked(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.radius * 0.4)) {
        if (p.boomerang && p.boomerang.out) {
          p.boomerang.out = false;
          p.hit.clear();
          FX.burst(p.mesh.position, 0xd8c9a8, 4, { speed: 4, size: 0.14, life: 0.3 });
        } else if (!p.boomerang) {
          hitProp = true;
          FX.burst(p.mesh.position, 0xd8c9a8, 5, { speed: 5, size: 0.16, life: 0.35 });
          SFX.hit();
        }
      }

      const ground = World.heightAt(p.mesh.position.x, p.mesh.position.z);
      const hitGround = p.gravity && p.mesh.position.y <= ground + 0.3;

      if (p.life <= 0 || hitGround || hitProp || Math.hypot(p.mesh.position.x, p.mesh.position.z) > World.RADIUS + 12) {
        if (p.onExpire) p.onExpire(p);
        this._release(p);
        U.swapRemove(this.projectiles, i);
      }
    }
  },

  _updateEnemyShots(dt) {
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const p = this.enemyShots[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      const dx = p.mesh.position.x - Player.pos.x;
      const dy = p.mesh.position.y - (Player.pos.y + 1.3);
      const dz = p.mesh.position.z - Player.pos.z;
      const hitPlayer = dx * dx + dy * dy + dz * dz < 1.4;

      const ground = World.heightAt(p.mesh.position.x, p.mesh.position.z);
      const blocked = World.blocked(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 0.15);
      if (hitPlayer || blocked || p.life <= 0 || p.mesh.position.y < ground) {
        if (blocked && !hitPlayer) FX.burst(p.mesh.position, 0x8dff6b, 4, { speed: 4, size: 0.16, life: 0.3 });
        if (hitPlayer) {
          Player.damage(p.dmg, p.mesh.position);
          FX.burst(p.mesh.position, 0x8dff6b, 6, { speed: 6, size: 0.2, life: 0.35 });
        }
        this.scene.remove(p.mesh);
        (this.pools[p.poolKey] || (this.pools[p.poolKey] = [])).push(p.mesh);
        U.swapRemove(this.enemyShots, i);
      }
    }
  },

  _updateOrbs(dt) {
    const w = this.owned.find(o => o.def.orbit);
    if (!w || !this.orbs.length) return;
    const lvl = w.level;
    const r = w.def.radius(lvl) * Player.stats.areaMul;
    const dmg = w.def.dmg(lvl) * Skills.damageMul();
    const spin = (1.5 + lvl * 0.16) * Player.stats.attackSpeedMul;

    for (const o of this.orbs) {
      o.phase += spin * dt;
      o.cd -= dt;
      const x = Player.pos.x + Math.cos(o.phase) * r;
      const z = Player.pos.z + Math.sin(o.phase) * r;
      o.mesh.position.set(x, Player.pos.y + 1.3 + Math.sin(o.phase * 2) * 0.3, z);
      o.mesh.rotation.y += dt * 4;
      // The orb used to go inert for 0.28s after touching ONE enemy, so it
      // could never sweep a crowd — the cooldown belongs on each victim, not
      // on the orb.
      const now = this._clock;
      let struck = 0;
      Enemies.query(x, z, 1.5 * Player.stats.areaMul, e => {
        if (e._orbT && e._orbT > now) return;
        e._orbT = now + 0.24;
        Enemies.hurt(e, dmg, { knock: o.mesh.position, knockPower: 6 });
        struck++;
      });
      if (struck) SFX.hit();
    }
  },

  _updateSwings(dt) {
    for (let i = this.swings.length - 1; i >= 0; i--) {
      const s = this.swings[i];
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        this.scene.remove(s.mesh);
        (this.pools[s.poolKey] || (this.pools[s.poolKey] = [])).push(s.mesh);
        U.swapRemove(this.swings, i);
        continue;
      }
      if (s.bolt) {
        s.mesh.material.opacity = 0.9 * (1 - k);
        s.mesh.scale.set(1 - k * 0.5, 1, 1 - k * 0.5);
      } else {
        const sweep = U.lerp(-1.1, 1.1, k);
        const a = s.aim + sweep;
        const d = s.reach * 0.55;
        s.mesh.position.set(
          Player.pos.x + Math.sin(a) * d,
          Player.pos.y + 0.4,
          Player.pos.z + Math.cos(a) * d
        );
        s.mesh.rotation.set(U.lerp(-0.9, 0.5, k), a, U.lerp(0.7, -0.7, k));
      }
    }
  }
};
