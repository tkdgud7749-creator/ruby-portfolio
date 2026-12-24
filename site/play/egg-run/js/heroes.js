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
    return this.wait[id] = this.wait[id] || new Promise((ok, no) => new THREE.GLTFLoader().load('../pink-vs-rin/assets/models/' + id + '.glb', g => { this.cache[id] = this._prepare(g); ok(); }, undefined, e => { delete this.wait[id]; no(e); }));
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

  revive() { this.dead = false; this.busy.L = this.busy.U = 0; this.base('idle', 0.25); }

  // both arms straight up, whatever the animation is doing
  lift(k) {
    this.group.updateMatrixWorld(true); const v = Hero._v || (Hero._v = [0, 1, 2].map(() => new THREE.Vector3())), q = Hero._q || (Hero._q = [0, 1, 2].map(() => new THREE.Quaternion()));
    for (const [s, x] of [['Left', 0.42], ['Right', -0.42]]) for (const [a, b, w] of [[s + 'Arm', s + 'ForeArm', x], [s + 'ForeArm', s + 'Hand', x * 0.35]]) {
      const A = this.bones[a], B = this.bones[b]; if (!A || !B) continue;
      A.getWorldPosition(v[0]); B.getWorldPosition(v[1]); v[1].sub(v[0]).normalize();
      v[2].set(w, 1, 0.12).normalize().applyQuaternion(this.group.quaternion);
      q[0].setFromUnitVectors(v[1], v[2]); A.getWorldQuaternion(q[1]); q[0].multiply(q[1]); A.parent.getWorldQuaternion(q[2]).invert(); A.quaternion.slerp(q[2].multiply(q[0]), k); A.updateMatrixWorld(true);
    }
  }

  wear(skin) { Skins.paint(this.skin, skin.pal); }

  where(bone, out) { return this.bones[bone].getWorldPosition(out); }

  tint(r, g, b) { for (const m of this.mats) m.emissive.setRGB(0.16 + r, 0.16 + g, 0.16 + b); }
}

