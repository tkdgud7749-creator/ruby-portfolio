/* ============================================================
   PINK vs RIN — rigged heroes (Tripo GLB, Mixamo skeleton)
   Upper and lower body are separate animation layers, so a hero can
   punch while running; kicks, dashes and falls take the whole body.
   ============================================================ */
'use strict';

const HERO_HEIGHT = 3.0;

// from/to = part of the clip that is used, hit = moment of contact, dir = where the clip strikes (rad, 0 = forward)
const MOVES = {
  jab:   { clip: 'box_01',        from: 0.42, hit: 0.61, to: 1.00, dir: -0.10, layer: 'upper', hand: 'LeftHand' },
  cross: { clip: 'box_03',        from: 0.50, hit: 0.67, to: 1.02, dir:  0.20, layer: 'upper', hand: 'LeftHand' },
  kick:  { clip: 'front_kick_01', from: 0.72, hit: 1.02, to: 1.72, dir:  1.52, layer: 'full',  hand: 'RightFoot' },
  hook:  { clip: 'box_02',        from: 1.86, hit: 2.17, to: 2.66, dir:  0.05, layer: 'upper', hand: 'RightHand' },
  back:  { clip: 'front_kick_02', from: 0.36, hit: 0.78, to: 1.30, dir:  1.86, layer: 'full',  hand: 'RightFoot' },
  throw: { clip: 'pitch_baseball',from: 1.52, hit: 1.90, to: 2.30, dir:  0.27, layer: 'upper', hand: 'RightHand' },
  smash: { clip: 'chop',          from: 1.55, hit: 2.12, to: 2.60, dir:  0,    layer: 'full',  hand: 'RightHand' },
  cast:  { clip: 'cast_a_spell',  from: 2.40, hit: 3.00, to: 3.60, dir:  0,    layer: 'upper', hand: 'RightHand' },
  laugh: { clip: 'laugh_01',      from: 1.90, hit: 2.40, to: 3.30, dir:  0,    layer: 'upper' },
  dash:  { clip: 'flip',          from: 1.45, hit: 9,    to: 2.75, dir:  0,    layer: 'full' },
  jump:  { clip: 'jump',          from: 0.45, hit: 9,    to: 0.92, dir:  0,    layer: 'full' },
  hurt:  { clip: 'hit_to_body_01',from: 0.15, hit: 9,    to: 0.85, dir:  0,    layer: 'upper' },
  fall:  { clip: 'fall',          from: 0.55, hit: 9,    to: 3.00, dir:  0,    layer: 'full', hold: true }
};
const LOOPS = ['idle', 'run', 'cheer'];

const Heroes = {
  cache: {}, wait: {},

  load(id) {
    if (this.cache[id]) return Promise.resolve();
    return this.wait[id] = this.wait[id] || new Promise((ok, no) => new THREE.GLTFLoader().load('assets/models/' + id + '.glb', g => { this.cache[id] = this._prepare(g); ok(); }, undefined, e => { delete this.wait[id]; no(e); }));
  },

  _prepare(g) {
    const lower = /Hips|UpLeg|Leg|Foot|Toe/, clips = {};
    g.scene.updateMatrixWorld(true);
    let hips = null;
    g.scene.traverse(o => { if (o.isBone && /Hips$/.test(o.name)) hips = o; });
    const pq = hips.parent.getWorldQuaternion(new THREE.Quaternion()), pqi = pq.clone().invert();

    const cut = (clip, name, from, to, yaw) => {
      const c = THREE.AnimationUtils.subclip(clip, name, Math.round(from * 30), Math.round(to * 30), 30);
      if (yaw) {                                   // turn the whole motion so that the strike lands straight ahead
        const y = pqi.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw)).multiply(pq);
        for (const t of c.tracks) if (/Hips/.test(t.name)) {
          const v = t.values;
          if (/quaternion$/.test(t.name)) for (let i = 0; i < v.length; i += 4) { const q = new THREE.Quaternion(v[i], v[i + 1], v[i + 2], v[i + 3]).premultiply(y); q.toArray(v, i); }
          else if (/position$/.test(t.name)) for (let i = 0; i < v.length; i += 3) new THREE.Vector3(v[i], v[i + 1], v[i + 2]).applyQuaternion(y).toArray(v, i);
        }
      }
      const part = (suffix, test) => new THREE.AnimationClip(name + suffix, c.duration, c.tracks.filter(t => test(t.name)));
      clips[name + '_L'] = part('_L', n => lower.test(n));
      clips[name + '_U'] = part('_U', n => !lower.test(n));
    };
    const src = n => g.animations.find(a => a.name === n);
    for (const n of LOOPS) if (src(n)) cut(src(n), n, 0, src(n).duration, 0);
    for (const k in MOVES) { const m = MOVES[k]; if (src(m.clip)) cut(src(m.clip), k, m.from, m.to, m.dir); }
    return { scene: g.scene, clips };
  },

  // a costume that is not there yet (or fails to load) never keeps anyone from playing: the fighter's own look is used
  create(id, size = 1, skin) {
    const suit = this.cache[skin] && Skins.costume(skin), h = new Hero(this.cache[suit ? suit.id : id], size, id === 'gun' && !suit, Skins.uniforms(id, suit));
    h.suit = suit ? suit.id : ''; if (skin && !suit) h.wear(Skins.get(id, skin)); return h;
  },
  // everything needed to show this fighter in this look
  ready(id, skin) { return Promise.all([this.load(id), Skins.costume(skin) ? this.load(skin).catch(e => console.warn('costume', e)) : 0]); }
};

class Hero {
  constructor(src, size, brownToBlack, skin) {
    this.skin = skin;
    this.group = new THREE.Group();
    const m = THREE.SkeletonUtils.clone(src.scene);
    m.scale.setScalar(HERO_HEIGHT * size / 0.98);
    this.group.add(m);
    this.bones = {};
    this.mats = [];
    m.traverse(o => {
      if (o.isBone) this.bones[o.name.replace(/^mixamorig:?/, '')] = o;
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        o.material = o.material.clone();
        o.material.metalness = 0.0; o.material.metalnessMap = null;
        o.material.envMapIntensity = 0.9;
        // a little of its own colour, so the face stays readable in shade
        o.material.emissiveMap = o.material.map; o.material.emissive = new THREE.Color(0.16, 0.16, 0.16);
        if (o.material.map) o.material.map.anisotropy = 8;
        // the warm sun turns black hair and black uniforms brown: pull near-black greys back to a cool black
        o.material.onBeforeCompile = sh => {
          Object.assign(sh.uniforms, skin);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + Skins.VERT[0]).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + Skins.VERT[1]);
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + Skins.HEAD)
            .replace('#include <emissivemap_fragment>', 'vec3 glow0 = totalEmissiveRadiance;\n#include <emissivemap_fragment>\nif (sOn > 0.5) totalEmissiveRadiance = glow0 * diffuseColor.rgb;\n' + Skins.GLOW)
            .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 own = diffuseColor.rgb;
          { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
            float k = (1.0 - smoothstep(0.03, 0.14, mx)) * (1.0 - smoothstep(0.35, 0.62, (mx - mn) / max(mx, 0.001)));
            ${brownToBlack ? 'if (c.g >= c.b * 0.92) k = 1.0 - smoothstep(0.05, 0.16, mx);' : ''}
            diffuseColor.rgb = mix(c, mx * vec3(0.34, 0.44, 0.72), k); }
          ${Skins.FRAG}`); };
        o.material.customProgramCacheKey = () => 'hero' + !!brownToBlack;
        this.mats.push(o.material);
      }
    });
    this.mixer = new THREE.AnimationMixer(m);
    this.act = {};
    for (const k in src.clips) this.act[k] = this.mixer.clipAction(src.clips[k]);
    this.cur = { L: null, U: null };
    this.busy = { L: 0, U: 0 };      // seconds left of a one-shot move on each layer
    this.dead = false;
    this.base('idle', 0);
  }

  _to(layer, name, fade, speed, once) {
    const a = this.act[name + '_' + layer], p = this.cur[layer];
    if (!a) return;
    if (p === a && !once) { a.timeScale = speed; return; }
    a.reset(); a.timeScale = speed; a.enabled = true;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!once;
    if (p && p !== a) { a.play(); a.crossFadeFrom(p, Math.max(0.001, fade), false); }
    else { a.setEffectiveWeight(1); a.play(); }
    this.cur[layer] = a;
  }

  // looping locomotion, used by every layer that is not busy with a move
  base(name, fade = 0.14, speed = 1) {
    if (this.dead) return;
    if (this.busy.L <= 0) this._to('L', name, fade, speed);
    if (this.busy.U <= 0) this._to('U', name, fade, speed);
  }

  // one-shot move; dur = seconds the whole move should take. Returns the delay until contact.
  move(name, dur, moving) {
    if (this.dead) return 0;
    if (!this.act[name + '_U']) name = 'cross';
    const m = MOVES[name], len = m.to - m.from, sp = len / dur;
    this.busy.U = dur; this._to('U', name, 0.05, sp, true);
    if (m.layer === 'full' || !moving) { this.busy.L = dur; this._to('L', name, 0.05, sp, true); }
    if (m.hold) this.dead = true;
    return (m.hit - m.from) / sp;
  }

  update(dt) {
    this.busy.L -= dt; this.busy.U -= dt;
    this.mixer.update(dt);
  }

  wear(skin) { Skins.paint(this.skin, skin.pal); }

  where(bone, out) { return this.bones[bone].getWorldPosition(out); }

  tint(r, g, b) { for (const m of this.mats) m.emissive.setRGB(0.16 + r, 0.16 + g, 0.16 + b); }
}

/* ---------- melee chains: every fighter has their own list of steps ---------- */
const Combo = {
  step: 0, pending: [], arcs: [], _v: new THREE.Vector3(),

  reset() { this.step = 0; this.pending.length = 0; for (const a of this.arcs) if (a.mesh.parent) a.mesh.parent.remove(a.mesh); this.arcs.length = 0; },

  fire(w) {
    const d = w.def, reach = d.area(w.level) * Player.stats.areaMul;
    const t = Enemies.nearest(Player.pos.x, Player.pos.z, reach + 1.2);
    if (!t || Player.dashTime > 0) { w.cd = 0.06; return; }      // nobody close: keep running, strike as soon as someone is
    const s = d.steps[this.step % d.steps.length]; this.step = (this.step + 1) % d.steps.length;
    const cd = w.cd, full = MOVES[s.m].layer === 'full', dur = full ? Math.max(0.42, cd * 1.25) : U.clamp(cd * 0.95, 0.24, 0.6);
    if (full) w.cd = dur * 0.95;
    const aim = Math.atan2(t.pos.x - Player.pos.x, t.pos.z - Player.pos.z);
    Player.strikeAim = aim; Player.strikeT = dur;
    const wait = Player.hero.move(s.m, dur, Math.hypot(Player.vel.x, Player.vel.z) > 1.5);
    this.pending.push({ t: wait, s, aim, w, reach, side: this.step % 2 });
    SFX.noise(0.08, 0.10, s.big ? 900 : 1700);
  },

  _land(p) {
    const s = p.s, d = p.w.def, lvl = p.w.level, wide = s.big && d.wide && lvl >= d.wide;
    const dmg = d.dmg(lvl) * (s.mul + (s.m === 'kick' && d.last && lvl >= HERO_LV ? d.last : 0));
    const reach = p.reach * (s.reach || 1) * (wide ? 1.45 : 1), arc = Math.PI * (wide ? 1 : s.arc);
    const bleed = d.bleed ? d.bleed(lvl) * Skills.damageMul() : 0;
    const hits = Skills.area(Player.pos.x, Player.pos.z, reach, dmg, { aim: p.aim, half: arc, knock: s.knock, each: e => { if (bleed) Skills.bleed(e, bleed, 3); if (d.stunAt && lvl >= d.stunAt) Skills.stun(e, 0.8); } });
    this._arc(p.aim, reach, arc, s.big, d.color, p.side);
    if (hits) {
      Player.hero.where(MOVES[s.m].hand, this._v);
      this._v.x += Math.sin(p.aim) * 0.7; this._v.z += Math.cos(p.aim) * 0.7;
      FX.burst(this._v, s.big ? 0xffe08a : d.color, s.big ? 16 : 8, { speed: s.big ? 12 : 8, size: s.big ? 0.26 : 0.18, life: 0.3, additive: true, glow: 2 });
      SFX.bonk(); FX.kick(s.big ? 0.34 : 0.12);
      if (s.big) Game.hitStop = 0.05;
    }
  },

  _arc(aim, reach, half, kick, color, side) {
    const inner = reach * (kick ? 0.72 : 0.62), seg = 28, pos = [], col = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const k = i / seg, a = -half + 2 * half * k, w = Math.sin(k * Math.PI), r1 = reach, r0 = reach - (reach - inner) * w;
      pos.push(Math.sin(a) * r0, 0, Math.cos(a) * r0, Math.sin(a) * r1, 0, Math.cos(a) * r1);
      col.push(0, 0, 0, k, k, k);
      if (i < seg) { const n = i * 2; idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: GFX.col(color).multiplyScalar(kick ? 1.7 : 1.3), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(Player.pos.x, Player.pos.y + (kick ? 2.0 : 1.55), Player.pos.z);
    m.rotation.set(kick ? -0.22 : 0.05, aim, kick ? 0.12 : (side ? 0.25 : -0.25), 'YXZ');
    Weapons.scene.add(m); this.arcs.push({ mesh: m, t: 0, dur: kick ? 0.26 : 0.16 });
  },

  update(dt) {
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); this._land(p); } }
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i]; a.t += dt; const k = a.t / a.dur;
      if (k >= 1) { a.mesh.parent && a.mesh.parent.remove(a.mesh); a.mesh.geometry.dispose(); a.mesh.material.dispose(); this.arcs.splice(i, 1); continue; }
      a.mesh.material.opacity = 1 - k * k; a.mesh.scale.setScalar(0.82 + 0.22 * k);
    }
  }
};

/* ---------- scenery between the camera and the hero dissolves ---------- */
const SeeThrough = {
  u: { value: new THREE.Vector4(0, 0, 0, 1) },      // hero on screen: x px, y px, view depth, radius px
  low: { value: new THREE.Vector2(0, 0) },         // height of the hero's feet, 1 while the view is fixed
  _p: new THREE.Vector3(),

  attach(scene) {
    const done = new Set();
    scene.traverse(o => {
      if (!o.isInstancedMesh) return;
      for (const m of [].concat(o.material)) {
        if (done.has(m)) continue; done.add(m);
        const prev = m.onBeforeCompile;
        m.onBeforeCompile = (s, r) => {
          prev.call(m, s, r);
          s.uniforms.uHero = this.u; s.uniforms.uLow = this.low;
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTall;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvTall = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHero; uniform vec2 uLow; varying float vTall;')
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            {
              float vd = 1.0 / gl_FragCoord.w;
              vec2 dd = (gl_FragCoord.xy - uHero.xy) / uHero.w; dd.y *= 0.8;
              float open = (1.0 - smoothstep(0.6, 1.0, length(dd))) * smoothstep(0.6, 1.6, uHero.z - vd);
              open = max(open, uLow.y * 0.8 * smoothstep(1.0, 2.2, vTall - uLow.x) * smoothstep(0.5, 3.0, uHero.z - vd));      // tall things nearer than the hero hide the crowd
              float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
              if (n < open) discard;
            }`);
        };
        m.customProgramCacheKey = () => prev.toString() + '|seethrough';
        m.needsUpdate = true;
      }
    });
  },

  update(cam, w, h) {
    this.low.value.set(Player.pos.y, Game.camFixed && Game.state !== 'menu' ? 1 : 0);
    const p = this._p.copy(Player.pos); p.y += 1.5;
    p.applyMatrix4(cam.matrixWorldInverse);
    const depth = -p.z, f = h / 2 / Math.tan(cam.fov * Math.PI / 360);
    this.u.value.set(w / 2 + p.x * f / depth, h / 2 + p.y * f / depth, depth, Math.max(40, (Game.camFixed ? 6.4 : 3.6) * f / depth));
  }
};
