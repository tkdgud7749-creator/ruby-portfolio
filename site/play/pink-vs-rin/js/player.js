/* ============================================================
   MEGABONK — the bonker
   ============================================================ */
'use strict';

const TEAMS = { pink: '핑크 편', rin: '린 편' };
// kit = basic attack + the three skills only this hero can learn; slots = how many of the three fit in one run
// bars (1 to 5): health, speed, power, reach
const CHARACTERS = [
  { id: 'pink',  name: '핑크',   team: 'pink', role: '돌격수', tip: '뛰어들수록 강하다. 회피와 점프가 곧 공격.', hard: 2, slots: 2, bars: [4, 3, 3, 2], kit: ['pink_combo', 'pink_whirl', 'pink_dive', 'pink_rush'], mods: { maxHp: 145, moveSpeed: 7.5, armor: 2, hpRegen: 0.8 } },
  { id: 'jay',   name: '제이',   team: 'pink', role: '배구부', tip: '멀리서 때리고 스스로 회복한다.', hard: 1, slots: 2, bars: [3, 3, 2, 4], kit: ['jay_spike', 'jay_orbit', 'jay_ace', 'jay_cheer'], mods: { maxHp: 125, moveSpeed: 7.0 } },
  { id: 'sea',   name: '세아',   team: 'pink', role: '회피왕', tip: '회피 2회. 가장 빠르지만 가장 약하다.', hard: 3, slots: 3, bars: [1, 5, 3, 4], kit: ['sea_pitch', 'sea_flash', 'sea_ghost', 'sea_counter'], mods: { maxHp: 135, moveSpeed: 8.6, dashCharges: 2, dashCd: 1.7 } },
  { id: 'gun',   name: '건',     team: 'pink', role: '한 방', tip: '느리고 단단하다. 맞을수록 위험해진다.', hard: 2, slots: 2, bars: [5, 1, 5, 2], size: 1.07, kit: ['gun_hook', 'gun_bat', 'gun_quake', 'gun_rage'], mods: { maxHp: 180, moveSpeed: 6.5, armor: 3 } },
  { id: 'chae',  name: '채영',   team: 'pink', role: '출혈', tip: '베어서 피를 말리고, 준 피해만큼 조금씩 회복한다.', hard: 2, slots: 2, bars: [2, 4, 3, 3], kit: ['chae_cut', 'chae_throw', 'chae_sneer', 'chae_gossip'], mods: { maxHp: 110, moveSpeed: 7.7, lifesteal: 0.012 } },
  { id: 'rin',   name: '린',     team: 'rin',  role: '연타', tip: '가장 빠른 주먹. 약해진 적을 끝낸다.', hard: 3, slots: 2, bars: [3, 4, 4, 1], kit: ['rin_rush', 'rin_powder', 'rin_fly', 'rin_finish'], mods: { maxHp: 130, moveSpeed: 7.8, armor: 1, hpRegen: 0.5 } },
  { id: 'yui',   name: '유이',   team: 'rin',  role: '준비왕', tip: '몸은 약해도 한 번은 막아낸다.', hard: 1, slots: 3, bars: [2, 3, 2, 5], kit: ['yui_crane', 'yui_tray', 'yui_pie', 'yui_charm'], mods: { maxHp: 100, moveSpeed: 7.0, pickupRadius: 6.5 } },
  { id: 'kaito', name: '카이토', team: 'rin',  role: '함정꾼', tip: '바닥을 자기 것으로 만들고 끌어들인다.', hard: 1, slots: 2, bars: [3, 2, 4, 3], size: 1.07, kit: ['kaito_cola', 'kaito_bowl', 'kaito_smoke', 'kaito_trap'], mods: { maxHp: 145, moveSpeed: 6.7 } }
];

const Player = {
  mesh: null,
  parts: {},
  char: CHARACTERS[0],

  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  facing: 0,
  moveDir: new THREE.Vector3(),
  aim: new THREE.Vector3(0, 0, -1),   // last non-zero move direction (weapons fire this way)

  hp: 100,
  level: 1,
  xp: 0,
  xpNext: 5,
  gold: 0,
  kills: 0,
  damageDealt: 0,

  onGround: true,
  jumpVel: 0,
  swimT: 0,
  slowT: 0,
  _wasSwimming: false,
  _splashT: 0,
  dashTime: 0,
  dashCdLeft: 0,
  dashStock: 1,
  invuln: 0,
  hurtFlash: 0,
  bobT: 0,
  alive: true,

  stats: null,

  baseStats() {
    return {
      maxHp: 100,
      hpRegen: 0,
      moveSpeed: 7.0,
      damageMul: 1,
      attackSpeedMul: 1,
      areaMul: 1,
      projSpeedMul: 1,
      pickupRadius: 4.2,
      critChance: 0.05,
      critMul: 2.0,
      armor: 0,
      xpMul: 1,
      luck: 0,
      goldMul: 1,
      cooldownMul: 1,
      dashCd: 2.2,
      dashCharges: 1,
      revives: 0,
      thorns: 0,
      lifesteal: 0
    };
  },

  init(scene, character, look) {      // look: a skin or costume that is only being tried on
    this.look = look;
    this.char = character || CHARACTERS[0];
    this.stats = Object.assign(this.baseStats(), this.char.mods || {});

    this.hp = this.stats.maxHp;
    this.level = 1; this.xp = 0; this.xpNext = 6;
    this.gold = 0; this.kills = 0; this.damageDealt = 0;
    this.alive = true;
    this.vel.set(0, 0, 0);
    this.jumpVel = 0; this.onGround = true;
    this.dashTime = 0; this.dashCdLeft = 0; this.spinT = 0;
    this.dashStock = this.stats.dashCharges;
    this.invuln = 0; this.hurtFlash = 0;
    this.facing = 0;
    this.aim.set(0, 0, -1);

    this.pos.set(0, World.heightAt(0, 0), 0);

    if (this.mesh) { scene.remove(this.mesh); this.disposeMesh(); }
    this.mesh = this._buildMesh(this.char.colors);
    this.mesh.position.copy(this.pos);
    scene.add(this.mesh);

    // The ground blob lives in world space, not under the character: it has to
    // stay level with the terrain while the character spins, and its verts get
    // re-projected onto the height field so it never sinks into a slope.
    if (this.blob) scene.remove(this.blob);
    this.blob = GFX.blob(0.92, 0.3);
    scene.add(this.blob);
  },

  disposeMesh() {
    if (!this.mesh) return;
    this.hero.mixer.stopAllAction();      // geometry and textures are shared, keep them
    this.mesh = null;
    this.parts = {};
  },

  _buildMesh() {
    this.hero = Heroes.create(this.char.id, this.char.size, this.look || Wallet.worn(this.char.id));
    this.strikeT = 0; this.slowT = 0;
    return this.hero.group;
  },

  get radius() { return 0.62; },

  // ---- combat ----
  damage(amount, fromPos) {
    if (!this.alive || this.invuln > 0 || this.dashTime > 0) return false;
    if (Skills.onHurt(fromPos)) return false;
    const reduced = Math.max(1, amount - this.stats.armor);
    this.hp -= reduced;
    this.invuln = 0.68;
    this.hurtFlash = 0.35;
    FX.kick(0.5);
    PostFX.flash(0.26, 0xff2d4a);
    FX.damage(this.pos, reduced, { color: '#ff5570' });
    SFX.ouch();
    this.hero.move('hurt', 0.32, true);

    if (fromPos) {
      const dx = this.pos.x - fromPos.x, dz = this.pos.z - fromPos.z;
      const d = Math.hypot(dx, dz) || 1;
      this.vel.x += (dx / d) * 6;
      this.vel.z += (dz / d) * 6;
    }

    if (this.hp <= 0) {
      if (this.stats.revives > 0) {
        this.stats.revives--;
        this.hp = this.stats.maxHp * 0.6;
        this.invuln = 2.5;
        FX.ring(this.pos, 0xb6ff3d, 1, 14, 0.9);
        SFX.levelup();
        UI.toast('다시 일어섰다!', '#b6ff3d');
      } else {
        this.hp = 0;
        this.alive = false;
        this.hero.busy.L = this.hero.busy.U = 0; this.mesh.visible = true;
        this.hero.move('fall', 1.7);
      }
    }
    return true;
  },

  heal(amount) {
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount);
    const gained = Math.round(this.hp - before);
    if (gained > 0) FX.damage(this.pos, gained, { color: '#7dff8a', text: '+' + gained });
  },

  addXp(n) {
    this.xp += n * this.stats.xpMul;
    let levels = 0;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      levels++;
      this.xpNext = Math.round(5 + Math.pow(this.level, 1.75) * 3.0);
      if (levels > 12) break;   // safety valve against a runaway loop
    }
    return levels;
  },

  tryDash(dir) {
    if (this.dashStock <= 0 || this.dashTime > 0) return false;
    this.dashStock--;
    this.dashTime = 0.20;
    if (dir.lengthSq() > 0.01) {
      this.aim.copy(dir).normalize();
      this.facing = Math.atan2(dir.x, dir.z);
    }
    FX.ring(this.pos, 0x3dd6ff, 0.6, 5, 0.35);
    FX.burst(this.pos, 0x3dd6ff, 8, { speed: 6, size: 0.22, life: 0.4 });
    SFX.dash();
    this.hero.move('dash', 0.46);
    this.strikeT = 0;
    Skills.onDash();
    return true;
  },

  update(dt, input, camYaw) {
    if (!this.alive) return;
    const st = this.stats;

    // ---- input -> world-space direction (camera relative) ----
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    this.moveDir.set(0, 0, 0);
    let throttle = 1;
    if (input.axis) {
      // analog thumbstick: keep the magnitude so a light push walks
      this.moveDir.addScaledVector(fwd, input.axis.y).addScaledVector(right, input.axis.x);
      throttle = Math.min(1, this.moveDir.length());
    } else {
      if (input.up) this.moveDir.add(fwd);
      if (input.down) this.moveDir.sub(fwd);
      if (input.right) this.moveDir.add(right);
      if (input.left) this.moveDir.sub(right);
    }
    const moving = this.moveDir.lengthSq() > 0.0001 && throttle > 0.12;
    if (moving) {
      this.moveDir.normalize();
      this.aim.copy(this.moveDir);
    }

    // ---- dash ----
    if (this.dashTime > 0) this.dashTime -= dt;
    if (this.dashStock < st.dashCharges) {
      this.dashCdLeft -= dt;
      if (this.dashCdLeft <= 0) {
        this.dashStock = Math.min(st.dashCharges, this.dashStock + 1);
        this.dashCdLeft = st.dashCd;
      }
    } else {
      this.dashCdLeft = st.dashCd;
    }
    if (input.dash) {
      if (this.tryDash(this.moveDir.lengthSq() > 0.01 ? this.moveDir : this.aim)) {
        if (this.dashStock < st.dashCharges && this.dashCdLeft <= 0) this.dashCdLeft = st.dashCd;
      }
      input.dash = false;
    }

    // ---- water ----
    // Deep water is swimmable: you float at the surface and move at about
    // half speed, so the lake is a real tactical hazard rather than scenery.
    const swim = World.swimFactor(this.pos.x, this.pos.z);
    this.swimT = U.damp(this.swimT, swim, 0.0001, dt);
    if (swim > 0.5 && !this._wasSwimming) {
      this._wasSwimming = true;
      // splash at the waterline, not down at the swimmer's feet
      const surf = new THREE.Vector3(this.pos.x, World.surfaceY(this.pos.x, this.pos.z), this.pos.z);
      FX.burst(surf, 0x9fe8ff, 14, { speed: 7, size: 0.22, life: 0.5, additive: true, glow: 1.6 });
      FX.ring(surf, 0x9fe8ff, 0.6, 4, 0.5);
      SFX.noise(0.22, 0.2, 1400);
    } else if (swim < 0.2) {
      this._wasSwimming = false;
    }

    // ---- horizontal movement ----
    const waterDrag = U.lerp(1, 0.48, this.swimT);
    const speed = st.moveSpeed * (this.dashTime > 0 ? 4.2 : this.slowT > 0 ? 0.6 : 1) * waterDrag;
    this.slowT -= dt;
    const accel = this.onGround ? 42 : 18;
    const target = this.dashTime > 0
      ? this.aim.clone().multiplyScalar(speed)
      : this.moveDir.clone().multiplyScalar(moving ? speed * throttle : 0);

    this.vel.x = U.damp(this.vel.x, target.x, 0.0001, dt * (accel / 42));
    this.vel.z = U.damp(this.vel.z, target.z, 0.0001, dt * (accel / 42));

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    if (World.confine(this.pos, 2)) { this.vel.x *= 0.2; this.vel.z *= 0.2; }

    // trees, boulders, crystals and logs are solid; slide along them rather
    // than stopping dead, and note that jumping clears the shorter ones
    if (World.resolveCircle(this.pos, this.radius, this.pos.y + 0.25)) {
      World.slide(this.vel);
      if (this.dashTime > 0) this.dashTime = 0;      // a dash ends on impact
    }

    // ---- jump / gravity (terrain following) ----
    const terrain = World.heightAt(this.pos.x, this.pos.z);
    const ground = World.floatY(terrain, this.swimT, this.pos.x, this.pos.z, 1.3);
    if (input.jump && this.onGround) {
      this.jumpVel = this.swimT > 0.4 ? 5.5 : 11.5;   // you cannot leap out of deep water
      this.onGround = false;
      this.hero.move('jump', 0.72);
      SFX.tone(this.swimT > 0.4 ? 300 : 420, 0.09, 'square', 0.12, 700);
    }
    input.jump = false;

    if (!this.onGround) {
      this.jumpVel -= 32 * dt;
      this.pos.y += this.jumpVel * dt;
      if (this.pos.y <= ground) {
        this.pos.y = ground;
        this.onGround = true;
        this.jumpVel = 0;
        Skills.onLand();
        FX.burst(this.pos, 0xc8b78a, 4, { speed: 3.5, size: 0.16, life: 0.3 });
      }
    } else {
      // the height field is continuous, so snapping is stable and keeps the
      // feet planted on slopes; swimmers bob on the surface instead
      // the wave itself supplies the rise and fall; this is just a little life
      this.pos.y = ground + (this.swimT > 0.05 ? Math.sin(this.bobT * 1.7) * 0.05 * this.swimT : 0);
    }

    // wake trail while moving through water
    if (this.swimT > 0.25) {
      this._splashT -= dt;
      const moveSpeed = Math.hypot(this.vel.x, this.vel.z);
      if (this._splashT <= 0 && moveSpeed > 1.5) {
        this._splashT = 0.09;
        FX._tmp.set(this.pos.x, World.surfaceY(this.pos.x, this.pos.z) + 0.05, this.pos.z);
        FX.trail(FX._tmp, 0xbdf0ff, 0.3, 0.4);
      }
    }

    // ---- facing + animation ----
    if (moving || this.dashTime > 0) {
      const want = Math.atan2(this.aim.x, this.aim.z);
      this.facing = U.approachAngle(this.facing, want, 1 - Math.pow(0.0005, dt));
    }
    const speedNow = Math.hypot(this.vel.x, this.vel.z);
    this.bobT += dt * (2.5 + speedNow * 1.5);

    // ---- hero animation ----
    const h = this.hero;
    if (this.onGround) h.base(speedNow > 0.8 ? 'run' : 'idle', 0.12, speedNow > 0.8 ? U.clamp(speedNow / 5.6, 0.7, 1.9) : 1);
    if (this.onGround && speedNow > 0.8 && (this.stepD = (this.stepD || 0) + speedNow * dt) > 2.7) { this.stepD = 0; SFX.foot(); }
    this.strikeT -= dt;
    if (this.strikeT > 0 && this.dashTime <= 0) this.facing = U.approachAngle(this.facing, this.strikeAim, 1 - Math.pow(0.00000001, dt));
    if (this.spinT > 0) { this.spinT -= dt; this.facing += dt * U.TAU / 0.45; }
    this.mesh.rotation.x = 0.32 * this.swimT;

    // hurt flash / invulnerability blink
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    const blink = this.invuln > 0 && Math.floor(this.invuln * 14) % 2 === 0;
    this.mesh.visible = !blink;
    const f = Math.max(0, this.hurtFlash) * 2.2;
    h.tint(f, 0, f * 0.1);

    // regen
    if (st.hpRegen > 0 && this.hp > 0) this.heal2(st.hpRegen * dt);

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.facing;

    // ground blob: sits on the terrain surface and shrinks as you jump
    if (this.blob) {
      const air = U.clamp(1 - (this.pos.y - ground) / 7, 0.3, 1);
      const r = 0.92 * air;
      this.blob.visible = GFX.q.blobs && this.swimT < 0.6;
      this.blob.position.set(this.pos.x, terrain, this.pos.z);
      this.blob.material.opacity = 0.3 * air * (1 - this.swimT);
      GFX.conform(this.blob, this.pos.x, this.pos.z, r, 0.07);
    }
  },

  // silent regen (no floating text spam)
  heal2(amount) {
    this.hp = Math.min(this.stats.maxHp, this.hp + amount);
  }
};
