/* ============================================================
   알 훔치기 — eggs, pets, the guardians, confetti
   ============================================================ */
'use strict';

const ball = (r, s = 14) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
const part = (g, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };

/* ---------- text that always faces the camera ---------- */
class Tag {
  constructor(h) { this.c = document.createElement('canvas'); this.c.width = 256; this.c.height = 96; this.t = new THREE.CanvasTexture(this.c); this.t.encoding = THREE.sRGBEncoding; this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.t, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); this.s.scale.set(h * 256 / 96, h, 1); this.s.renderOrder = 10; this.s.layers.set(1); }      // layer 1 is switched off on the menu
  set(text, fg, edge) {
    if (this.k === text + fg + edge) return; this.k = text + fg + edge; const g = this.c.getContext('2d'); g.clearRect(0, 0, 256, 96);
    g.font = '900 60px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(244, g.measureText(text).width + 44);
    g.fillStyle = edge; g.beginPath(); g.arc(128 - w / 2 + 44, 48, 44, Math.PI / 2, Math.PI * 1.5); g.arc(128 + w / 2 - 44, 48, 44, -Math.PI / 2, Math.PI / 2); g.fill();
    g.fillStyle = '#1b2136'; g.beginPath(); g.arc(128 - w / 2 + 44, 48, 36, Math.PI / 2, Math.PI * 1.5); g.arc(128 + w / 2 - 44, 48, 36, -Math.PI / 2, Math.PI / 2); g.fill();
    g.fillStyle = fg; g.fillText(text, 128, 51, 220); this.t.needsUpdate = true;
  }
  drop() { if (this.s.parent) this.s.parent.remove(this.s); this.t.dispose(); this.s.material.dispose(); }
}

/* ---------- eggs ---------- */
const EGG_GEO = (() => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI, y = -Math.cos(a); p.push(new THREE.Vector2(Math.max(0.0001, Math.sin(a) * 0.38 * (1 - y * 0.16)), (y + 1) / 2)); } return new THREE.LatheGeometry(p, 18); })();
const ODDS = ['#ff4d5e', '#ffc531', '#2fd07a'];

const Eggs = {
  list: [], away: {}, mats: {},          // `list` = eggs of this zone and those hatching at the base, `away` = eggs left lying in the other zones
  mat(size) {
    const s = Rules.shell(size); if (this.mats[s.from]) return this.mats[s.from];
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), hex = h => '#' + h.toString(16).padStart(6, '0'); g.fillStyle = hex(s.c); g.fillRect(0, 0, 256, 128); g.fillStyle = hex(s.d);
    for (let i = 0; i < 22; i++) { const x = i * 53 % 256, y = 14 + i * 31 % 100, r = 6 + i * 7 % 9; for (const o of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + o, y, r, r * 0.8, 0, 0, 7); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping;
    return this.mats[s.from] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, emissive: C(s.c), emissiveIntensity: s.glow });
  },
  make(size, kind, x, z) {
    const h = Rules.tall(size), g = new THREE.Group(), m = part(g, EGG_GEO, this.mat(size), 0, 0, 0, h, h, h), tag = new Tag(1.15 + h * 0.22); g.add(tag.s); tag.s.position.y = h + 1.05; g.position.set(x, 0, z);
    const e = { size, kind, h, g, m, tag, x, z, state: 'field', t: 0 }; World.zones[World.cur].group.add(g); this.list.push(e); this.mark(e); return e;
  },
  mark(e) { e.tag.set(e.size.toLocaleString(), Rules.shell(e.size).tag, e.state === 'field' ? Guard.busy ? '#7d869c' : ODDS[Rules.odds(e.x, e.z, Save.d.speed, e.size)] : '#ffffff'); },
  markAll() { for (const e of this.list) this.mark(e); },
  spot(back = -ZONE.len + 19) {
    for (let i = 0; i < 60; i++) {
      const x = U.rand(-ZONE.half + 2.5, ZONE.half - 2.5), z = -U.rand(9, -back);
      if (Math.hypot(x, z - ZONE.nestZ) < 9 || !World.free(x, z, 1.6) || this.list.some(e => Math.hypot(e.x - x, e.z - z) < 4.6)) continue; return [x, z];
    } return null;
  },
  grow(drop) { const s = this.spot(); if (!s) return; const n = Rules.size(U.clamp(-s[1] / (ZONE.len - 15), 0, 1)), e = this.make(n, Rules.pet(n), s[0], s[1]); if (drop) { e.fall = 16 + Math.random() * 10; e.g.position.y = e.fall; } return e; },
  // every opening has three decent eggs within reach of a beginner, so nobody is stuck on tiny ones
  fill(drop) { for (let i = 0; i < 3; i++) { const s = this.spot(-46); if (s) { const n = U.randInt(18, 60), e = this.make(n, Rules.pet(n), s[0], s[1]); if (drop) { e.fall = 20; e.g.position.y = 20; } } } for (let i = this.list.filter(e => e.state === 'field').length; i < ZONE.eggs; i++) this.grow(drop); },
  remove(e) { const i = this.list.indexOf(e); if (i >= 0) this.list.splice(i, 1); if (e.g.parent) e.g.parent.remove(e.g); e.tag.drop(); },
  clear() { for (const e of this.list.slice()) if (e.state !== 'hatch') this.remove(e); },
  clearAway() { for (const k in this.away) for (const e of this.away[k]) { if (e.g.parent) e.g.parent.remove(e.g); e.tag.drop(); } this.away = {}; },
  // walking into another zone: its eggs lie where they were, a zone not yet seen since the door opened gets new ones
  move(from, to) { const stay = this.list.filter(e => e.state === 'field'); for (const e of stay) if (e.fall) { e.fall = 0; e.g.position.y = 0; } if (from !== to) { this.away[from] = stay; const back = this.away[to]; delete this.away[to]; this.list = this.list.filter(e => e.state === 'hatch').concat(back || []); if (!back && Game.open) this.fill(true); } this.markAll(); },
  near(p) { let b = null, d = 1e9; for (const e of this.list) if (e.state === 'field' && !e.fall) { const q = Math.hypot(e.x - p.x, e.z - p.z) - e.h * 0.38; if (q < 1.9 && q < d) { d = q; b = e; } } return b; },
  // an egg lying in its nest at the base; `left` = seconds until it opens
  nest(e, slot, left, from) { World.base.add(e.g); if (from) from.z -= World.cur * LANE.pitch; e.state = 'hatch'; e.slot = slot; e.t = from ? 0 : 9; e.left = left; e.from = from || e.g.position.clone(); e.tag.s.visible = true; e.tag.s.position.y = e.h + 1.05; return e; },
  put(e, x, z) { e.state = 'field'; e.tag.s.position.y = e.h + 1.05; e.x = x; e.z = z; e.g.position.set(x, 0, z); e.g.rotation.set(0, 0, 0); this.mark(e); },
  update(dt) {
    for (const e of this.list) {
      e.t += dt;
      if (e.fall) { e.vy = (e.vy || 0) - 40 * dt; e.g.position.y += e.vy * dt; if (e.g.position.y <= 0) { e.g.position.y = 0; if (e.vy < -7) { e.vy *= -0.3; } else { e.fall = 0; e.vy = 0; } } }
      else if (e.state === 'field') e.m.rotation.z = Math.max(0, Math.sin(e.t * 1.7 + e.x) - 0.8) * Math.sin(e.t * 26) * 0.5;
    }
  }
};

/* ---------- pets, built from balls until the real models are made ---------- */
const EYE = Mat(0x17131f, { roughness: 0.3 });
const PetLook = {
  hamster(g) { const o = Mat(0xf0a95a), w = Mat(0xfff3e0), p = Mat(0xffa9b8); part(g, ball(0.7), o, 0, 0.66, 0, 1.08, 0.95, 1); part(g, ball(0.52), w, 0, 0.58, 0.3, 1, 0.95, 0.85); part(g, ball(0.54), o, 0, 1.3, 0.16, 1.12, 0.95, 1); for (const s of [-1, 1]) { part(g, ball(0.27, 10), w, s * 0.33, 1.16, 0.46); part(g, ball(0.18, 8), o, s * 0.4, 1.76, 0.06, 1, 1, 0.6); part(g, ball(0.11, 8), p, s * 0.4, 1.77, 0.14, 1, 1, 0.5); part(g, ball(0.15, 6), p, s * 0.27, 0.07, 0.42, 1, 0.6, 1.5); part(g, ball(0.13, 6), p, s * 0.24, 0.8, 0.72); } part(g, ball(0.07, 6), p, 0, 1.25, 0.72); this.eyes(g, 0.23, 1.44, 0.59, 0.09); },
  turtle(g) { const s0 = Mat(0x3f9a62, { flatShading: true }), s1 = Mat(0x2f7a4c), k = Mat(0xa6dd7a), y = Mat(0xf3e2a0); part(g, new THREE.IcosahedronGeometry(0.92, 1), s0, 0, 0.72, -0.1, 1.05, 0.78, 1.15); part(g, new THREE.TorusGeometry(0.9, 0.15, 8, 20), s1, 0, 0.56, -0.1, 1.05, 1.15, 1).rotation.x = Math.PI / 2; part(g, ball(0.8), y, 0, 0.42, -0.1, 1, 0.4, 1.1); part(g, ball(0.44), k, 0, 1.1, 1.08, 1, 1, 0.95); part(g, ball(0.26, 8), k, 0, 0.78, 0.86); for (const a of [-1, 1]) { part(g, ball(0.27, 8), k, a * 0.8, 0.24, 0.6, 1, 0.85, 1.2); part(g, ball(0.25, 8), k, a * 0.76, 0.22, -0.78, 1, 0.85, 1.2); } this.eyes(g, 0.2, 1.22, 1.42, 0.08); },
  dog(g) { const b = Mat(0xd9a066), w = Mat(0xfff4e2), d = Mat(0x7a4c2c), r = Mat(0xe23b3b), n = Mat(0x2a1c1a); part(g, ball(0.62), b, 0, 0.72, -0.1, 0.95, 1, 1.15); part(g, ball(0.42), w, 0, 0.66, 0.34, 0.9, 1.05, 0.7); part(g, ball(0.55), b, 0, 1.46, 0.2); part(g, ball(0.3, 10), w, 0, 1.3, 0.62, 1, 0.8, 1); part(g, ball(0.1, 8), n, 0, 1.4, 0.9, 1.3, 1, 1); part(g, new THREE.TorusGeometry(0.4, 0.09, 6, 16), r, 0, 1.06, 0.12).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { part(g, ball(0.25, 10), d, s * 0.54, 1.42, 0.12, 0.5, 1.5, 0.9); part(g, ball(0.19, 8), w, s * 0.32, 0.14, 0.38, 1, 0.8, 1.4); part(g, ball(0.19, 8), w, s * 0.34, 0.14, -0.5, 1, 0.8, 1.4); } part(g, ball(0.17, 8), d, 0, 1.12, -0.82, 0.7, 2, 0.7).rotation.x = -0.5; this.eyes(g, 0.23, 1.56, 0.68, 0.085); },
  cat(g) { const b = Mat(0x4a4a5c), w = Mat(0xffffff), p = Mat(0xff9fb8), y = Mat(0xffd84a, { emissive: 0x6a4a00 }); part(g, ball(0.58), b, 0, 0.7, -0.05, 0.95, 1.1, 1); part(g, ball(0.36), w, 0, 0.72, 0.32, 0.9, 1.2, 0.6); part(g, ball(0.54), b, 0, 1.46, 0.16, 1.1, 0.95, 1); for (const s of [-1, 1]) { part(g, new THREE.ConeGeometry(0.21, 0.46, 4), b, s * 0.36, 2.02, 0.12).rotation.z = -s * 0.2; part(g, new THREE.ConeGeometry(0.12, 0.28, 4), p, s * 0.355, 1.98, 0.22).rotation.z = -s * 0.2; part(g, ball(0.17, 8), w, s * 0.2, 1.28, 0.62, 1, 0.75, 0.8); part(g, ball(0.18, 8), w, s * 0.26, 0.12, 0.36, 1, 0.75, 1.4); part(g, ball(0.13, 10), y, s * 0.24, 1.53, 0.6, 1, 1.1, 0.6); part(g, ball(0.075, 8), EYE, s * 0.24, 1.53, 0.67, 0.6, 1.3, 0.6); } part(g, ball(0.07, 6), p, 0, 1.38, 0.74); for (let i = 0; i < 6; i++) part(g, ball(0.15, 8), i === 5 ? w : b, 0.12 * i, 0.4 + i * 0.26, -0.6 - Math.sin(i * 0.6) * 0.3); },
  parrot(g) { const r = Mat(0xff4d5e), o = Mat(0xff9a2e), y = Mat(0xffd83a), n = Mat(0x3fc46a), b = Mat(0x3f8fe0), v = Mat(0x9a5bff), w = Mat(0xffffff), k = Mat(0x3a3344); part(g, ball(0.62), r, 0, 0.86, 0, 0.95, 1.2, 0.95); part(g, ball(0.46), y, 0, 0.72, 0.3, 0.9, 1.15, 0.75); part(g, ball(0.5), r, 0, 1.68, 0.14); for (const s of [-1, 1]) { part(g, ball(0.24, 10), w, s * 0.24, 1.72, 0.44, 1, 1.1, 0.6); part(g, ball(0.36, 10), n, s * 0.62, 1.05, -0.02, 0.4, 1, 0.9); part(g, ball(0.34, 10), b, s * 0.66, 0.76, -0.12, 0.38, 1.1, 0.8); part(g, ball(0.14, 6), k, s * 0.22, 0.08, 0.14, 1, 0.5, 1.6); } part(g, ball(0.2, 10), k, 0, 1.6, 0.68, 0.8, 1.1, 1); [r, o, y, n, b, v].forEach((m, i) => { part(g, ball(0.11, 8), m, 0, 2.16 - i * 0.05, 0.2 - i * 0.12, 0.7, 2.3, 0.8).rotation.x = -0.25 - i * 0.22; part(g, ball(0.12, 8), m, (i - 2.5) * 0.16, 0.42, -0.72 - Math.abs(2.5 - i) * -0.04, 0.8, 0.5, 3).rotation.x = 0.35; }); this.eyes(g, 0.24, 1.74, 0.6, 0.085); },
  eyes(g, x, y, z, r) { for (const s of [-1, 1]) part(g, ball(r, 8), EYE, s * x, y, z); },
  chick(g) { const y = Mat(0xffd94a), o = Mat(0xff8f2e); part(g, ball(0.62), y, 0, 0.62, 0); part(g, ball(0.46), y, 0, 1.3, 0.12); part(g, new THREE.ConeGeometry(0.13, 0.3, 6), o, 0, 1.24, 0.62).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { part(g, ball(0.3, 8), y, s * 0.58, 0.66, 0, 0.45, 0.8, 1); part(g, ball(0.16, 6), o, s * 0.22, 0.06, 0.14, 1, 0.5, 1.6); } this.eyes(g, 0.2, 1.4, 0.5, 0.075); },
  rabbit(g) { const w = Mat(0xffffff), p = Mat(0xffb0c8); part(g, ball(0.6), w, 0, 0.6, 0); part(g, ball(0.5), w, 0, 1.3, 0.12); for (const s of [-1, 1]) { part(g, ball(0.2, 10), w, s * 0.22, 2.05, 0.06, 0.8, 2.6, 0.55); part(g, ball(0.13, 8), p, s * 0.22, 2.05, 0.15, 0.7, 2.6, 0.4); part(g, ball(0.2, 8), w, s * 0.28, 0.12, 0.3, 1, 0.7, 1.6); } part(g, ball(0.08, 6), p, 0, 1.24, 0.62); part(g, ball(0.22, 8), w, 0, 0.6, -0.6); this.eyes(g, 0.21, 1.4, 0.54, 0.08); },
  owl(g) { const b = Mat(0x8d63d6), l = Mat(0xf1e4ff), y = Mat(0xffcf3a); part(g, ball(0.72), b, 0, 0.8, 0, 1, 1.1, 0.95); part(g, ball(0.5), l, 0, 0.66, 0.34, 0.95, 1.1, 0.8); for (const s of [-1, 1]) { part(g, new THREE.ConeGeometry(0.17, 0.42, 5), b, s * 0.42, 1.66, 0.1).rotation.z = -s * 0.35; part(g, ball(0.26, 12), Mat(0xffffff), s * 0.27, 1.24, 0.5, 1, 1, 0.5); part(g, ball(0.12, 8), EYE, s * 0.25, 1.24, 0.65); part(g, ball(0.34, 8), b, s * 0.7, 0.78, 0, 0.4, 1.2, 0.9); } part(g, new THREE.ConeGeometry(0.1, 0.24, 5), y, 0, 1.06, 0.72).rotation.x = Math.PI * 0.7; }
};

const Pets = {
  shown: [],
  // smaller eggs still give a pet you can see; bigger ones give a bigger pet
  put(i, p) { this.take(i); if (!p) return; const s = World.nests[i], g = new THREE.Group(), b = new THREE.Group(); PetLook[p.kind](b); if (!b.userData.model) World.melt(b); g.add(b); b.scale.setScalar(0.8 + 0.8 * Math.log10(p.size) / 4); g.position.set(s.x, 0.15, s.z); const t = new Tag(0.95); t.s.position.y = 3.1 + Math.log10(p.size) * 0.3; t.set('+' + Rules.won(Rules.income(p)), '#ffe27a', '#ffffff'); g.add(t.s); World.base.add(g); this.shown[i] = { g, b, t, p: Math.random() * 9 }; },
  // a small picture of an animal for the book, drawn once
  photo(id) {
    this.pics = this.pics || {}; if (this.pics[id]) return this.pics[id];
    const n = 192, R = Game.renderer, S = new THREE.Scene(), g = new THREE.Group(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), T = new THREE.WebGLRenderTarget(n, n); T.texture.encoding = THREE.sRGBEncoding;
    if (Giant[id]) { const p = Giant[id](); p.g.scale.setScalar(id === 'school' ? 0.28 : 0.255); g.add(p.g); } else PetLook[id](g); g.rotation.y = 0.45; S.add(g, new THREE.HemisphereLight(0xffffff, 0x9a8f80, 0.9)); const l = new THREE.DirectionalLight(0xfff4e0, 1.3); l.position.set(3, 5, 6); S.add(l); cam.position.set(0, 1.7, 5.6); cam.lookAt(0, 1.08, 0);
    const a = R.getClearAlpha(), was = R.getRenderTarget(), sh = R.shadowMap.autoUpdate, c = document.createElement('canvas'), buf = new Uint8Array(n * n * 4); R.shadowMap.autoUpdate = false; R.setClearAlpha(0); R.setRenderTarget(T); R.clear(); R.render(S, cam); R.readRenderTargetPixels(T, 0, 0, n, n, buf); R.setRenderTarget(was); R.setClearAlpha(a); R.shadowMap.autoUpdate = sh; T.dispose();
    c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n); for (let y = 0; y < n; y++) d.data.set(buf.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); x.putImageData(d, 0, 0); return this.pics[id] = c.toDataURL();
  },
  take(i) { const o = this.shown[i]; if (o) { World.base.remove(o.g); o.b.traverse(m => { if (m.isMesh && !m.userData.shared) { m.geometry.dispose(); m.material.dispose(); } }); o.t.drop(); this.shown[i] = null; } },
  update(dt) { for (const o of this.shown) if (o) { o.p += dt; const h = Math.abs(Math.sin(o.p * 3)); o.b.position.y = h * 0.35; o.b.rotation.y = Math.sin(o.p * 0.7) * 0.6; o.b.rotation.z = Math.sin(o.p * 3) * 0.05; } }
};

/* ---------- the pigeon: the guardian, and the small one that follows you ---------- */
function Pigeon() {
  const o = {}, g = o.g = new THREE.Group(), b = o.body = new THREE.Group(); g.add(b);
  const grey = Mat(0x8b9bb8), dark = Mat(0x55637f), neck = Mat(0x2fa58a, { roughness: 0.35, metalness: 0.25 }), purple = Mat(0x8a58b8, { roughness: 0.35, metalness: 0.25 }), or = Mat(0xff8a3a), white = Mat(0xffffff);
  part(b, ball(2.5, 32), grey, 0, 3.1, 0, 1.08, 0.98, 1.2); part(b, ball(1.9, 32), Mat(0xb9c5da), 0, 2.7, 1.22, 0.95, 0.88, 1);
  part(b, new THREE.ConeGeometry(1.4, 3, 6), dark, 0, 3.5, -3.3, 1.2, 1, 0.35).rotation.x = -1.75;
  const h = o.head = new THREE.Group(); h.position.set(0, 4.6, 1.5); b.add(h);
  part(h, ball(1.25, 16), neck, 0, 0.1, 0, 1, 1.1, 1); part(h, ball(1.27, 16), purple, 0, -0.55, 0.05, 1.03, 0.55, 1.03); part(h, ball(1.15, 18), grey, 0, 1.5, 0.15);
  part(h, new THREE.ConeGeometry(0.34, 1.0, 8), or, 0, 1.3, 1.5).rotation.x = Math.PI / 2 + 0.15; part(h, ball(0.24, 8), white, 0, 1.62, 1.22, 1.3, 0.8, 1);
  o.brow = [];
  for (const s of [-1, 1]) { part(h, ball(0.42, 12), white, s * 0.62, 1.78, 0.85, 1, 1, 0.6); part(h, ball(0.3, 10), or, s * 0.66, 1.78, 1.0, 1, 1, 0.6); part(h, ball(0.15, 8), EYE, s * 0.67, 1.78, 1.17); const w = part(h, new THREE.BoxGeometry(0.85, 0.2, 0.25), dark, s * 0.6, 2.32, 1.0); w.rotation.z = s * 0.1; o.brow.push(w); }
  o.wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 2.45, 3.9, -0.1); part(w, ball(1.5, 14), dark, s * 0.15, -0.9, -0.3, 0.28, 0.95, 1.35); part(w, ball(1.1, 10), Mat(0x3b465e), s * 0.2, -1.2, -1.2, 0.24, 0.6, 1.2); b.add(w); return w; });
  o.feet = [-1, 1].map(s => { const f = new THREE.Group(); f.position.set(s * 0.95, 0, 0.2); part(f, new THREE.CylinderGeometry(0.17, 0.2, 1.4, 7), or, 0, 0.75, 0); for (const a of [-0.5, 0, 0.5]) part(f, ball(0.2, 6), or, Math.sin(a) * 0.75, 0.14, Math.cos(a) * 0.75, 1, 0.6, 3).rotation.y = a; g.add(f); return f; });
  return o;
}
// legs, wings and head; k = how far it has walked, move / angry = what it is doing
function strut(o, k, move, angry, T) {
  o.feet.forEach((f, i) => { const a = k + i * Math.PI; f.position.z = 0.2 + (move ? Math.sin(a) * 1.3 : 0); f.position.y = move ? Math.max(0, Math.cos(a)) * 0.9 : 0; });
  if (o.hz === undefined) o.hz = o.head.position.z;
  o.body.position.y = move ? Math.abs(Math.sin(k)) * 0.5 : 0; o.body.rotation.z = move ? Math.sin(k) * 0.13 : 0; o.head.position.z = o.hz + (move ? Math.sin(k * 2) * 0.45 : 0);
  const flap = angry ? 0.75 + Math.sin(T * 26) * 0.6 : move ? 0.15 : 0.03; const arm = o.soft ? flap * 0.4 : flap; o.wings[0].rotation.z = -arm; o.wings[1].rotation.z = arm; o.brow.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (angry ? 0.5 : -0.12); });
}

/* ---------- the guardian ---------- */
const Guard = {
  pos: new THREE.Vector3(0, 0, ZONE.nestZ), state: 'nest', t: 0, face: 0, egg: null, goal: null, stride: 0,

  build(scene) {
    this.all = ZONES.map((z, i) => { const o = Giant[z.id](); o.top = new THREE.Box3().setFromObject(o.g).max.y; this.sit(o); World.zones[i].group.add(o.g); return o; });
    this.bang = new Tag(2.4); this.bang.set('!', '#ff4d5e', '#ffffff'); this.bang.s.visible = false; this.wake(0); void scene;
  },
  // asleep on its eggs: how every guardian looks from the zone next door
  sit(o) { strut(o, 0, false, false, 0); o.g.position.set(0, 0.5, ZONE.nestZ); o.g.rotation.y = 0; o.body.position.y = -1.5; o.body.rotation.x = 0; o.head.rotation.x = 0.12; o.feet.forEach(f => { f.visible = false; }); },
  // the guardian of zone i takes over
  wake(i) { if (this.g) this.sit(this); Object.assign(this, { g: 0, body: 0, head: 0, wings: 0, feet: 0, brow: 0, hz: 0, top: 0 }, this.all[i]); this.bang.s.position.y = this.top + 2; this.g.add(this.bang.s); this.reset(); Models.zone(i); },
  reset() { this.pos.set(0, 0, ZONE.nestZ); this.state = 'nest'; this.t = 0; this.face = 0; if (this.egg) { this.egg = null; } this.goal = null; },

  // carrying an egg back: nothing may be stolen until it sits down again
  get busy() { return this.state === 'carry'; },
  get back() { return Math.hypot(this.pos.x, this.pos.z - ZONE.nestZ) / (Rules.pace(ZONE.need) * 0.8); },
  alarm(egg) { this.goal = egg; if (this.state === 'carry') return; this.state = 'wake'; this.t = this.state0 === 'home' ? 0.3 : TIME.wake; SFX.cry(ZONE.id); },
  // the player got away, or let go of the egg
  lose(egg) { if (this.state === 'carry') { this.goal = null; return; } this.goal = egg || null; this.state = egg ? 'fetch' : 'huff'; this.t = 0.9; },

  grab(egg) { this.egg = egg; egg.state = 'guard'; egg.tag.s.visible = false; this.state = 'carry'; this.goal = null; },
  home() {
    if (!this.egg) return; const e = this.egg; this.egg = null; e.tag.s.visible = true;
    for (let i = 0; i < 40; i++) { const a = U.rand(-1.35, 1.35), r = U.rand(7, 9.5), x = Math.sin(a) * r, z = ZONE.nestZ + Math.cos(a) * r; if (Eggs.list.every(o => o === e || Math.hypot(o.x - x, o.z - z) > 3.4) || i === 39) { Eggs.put(e, x, z); break; } }
  },
  _go(x, z, v, dt) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d > 0.01) { const s = Math.min(d, v * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.face = U.approachAngle(this.face, Math.atan2(dx, dz), 1 - Math.pow(0.0005, dt)); this.stride += s; } return d; },

  update(dt) {
    const P = Game.pos, v = Rules.pace(ZONE.need); this.t -= dt; let move = false, angry = false;
    if (this.state === 'wake') { angry = true; this.face = U.approachAngle(this.face, Math.atan2(P.x - this.pos.x, P.z - this.pos.z), 1 - Math.pow(0.001, dt)); if (this.t <= 0) this.state = Game.carry ? 'chase' : this.goal && this.goal.state === 'field' ? 'fetch' : 'home'; }
    else if (this.state === 'chase') { angry = move = true; const d = this._go(P.x, Math.min(P.z, 0), v, dt); if (d < 2.7 && Game.carry && P.z < 0) Game.caught(); else if (!Game.carry) this.lose(null); }
    else if (this.state === 'fetch') { move = true; const e = this.goal; if (!e || e.state !== 'field') this.state = 'home'; else if (this._go(e.x, e.z, v, dt) < 1.6) this.grab(e); }
    else if (this.state === 'huff') { angry = true; if (this.t <= 0) this.state = 'home'; }
    else if (this.state === 'carry' || this.state === 'home') { move = true; if (this._go(0, ZONE.nestZ, v * 0.8, dt) < 0.4) { this.home(); this.state = 'nest'; if (Game.carry) this.alarm(Game.carry); } }
    else { const near = P.z < 0 && Math.hypot(P.x - this.pos.x, P.z - this.pos.z) < 45; this.face = U.approachAngle(this.face, near ? Math.atan2(P.x - this.pos.x, P.z - this.pos.z) : 0, 1 - Math.pow(0.1, dt)); }
    this.state0 = this.state; if (this.busy !== this.wasBusy) { this.wasBusy = this.busy; Eggs.markAll(); }

    // looks
    const T = Game.time, k = this.stride * 0.62, g = this.g; g.position.set(this.pos.x, this.state === 'nest' ? 0.5 : 0, this.pos.z); g.rotation.y = this.face;
    strut(this, k, move, angry, T); this.feet.forEach(f => { f.visible = this.state !== 'nest'; }); if (this.state === 'nest') this.body.position.y = -1.5 + Math.sin(T * 1.6) * 0.08;
    this.body.rotation.x = this.state === 'chase' ? 0.2 : 0; this.head.rotation.x = this.state === 'nest' ? 0.12 : 0; this.bang.s.visible = this.state === 'wake';
    if (this.egg) { this.egg.g.position.set(this.pos.x, this.top + 0.2 + this.body.position.y, this.pos.z); }
    if (this.state === 'chase') { const s = Math.floor(k / Math.PI); if (s !== this._s) { this._s = s; const d = Math.hypot(P.x - this.pos.x, P.z - this.pos.z), n = U.clamp(1 - d / 40, 0, 1); SFX.stomp(n); Game.shake = Math.max(Game.shake, n * 0.35); Bits.puff(this.pos.x, 0.2, this.pos.z, 0xe9cf9a, 3); } }
  }
};

/* ---------- a tamed guardian that runs behind you ---------- */
const Buddy = {
  pos: new THREE.Vector3(-2, 0, 4), face: 0, k: 0,
  show() { const id = Save.d.buddy, on = !!id; if (this.o && (this.id !== id)) { Game.scene.remove(this.o.g); this.o = null; } if (on && !this.o) { this.id = id; this.o = Giant[id](); this.o.g.scale.setScalar(0.3); Game.scene.add(this.o.g); this.pos.set(Game.pos.x - 1.8, 0, Game.pos.z + 1.6); } if (this.o) this.o.g.visible = on; },
  update(dt) {
    if (!Save.d.buddy || !this.o) return; const P = Game.pos, menu = Game.state === 'menu', q = this.pos; let dx = P.x - q.x, dz = P.z - q.z, d = Math.hypot(dx, dz), v = 0;
    if (menu) { q.set(P.x - 1.9, 0, P.z - 0.3); this.face = 0.25; } else { if (d > 30) { q.set(P.x, 0, P.z + 2.5); d = 2.5; } if (d > 2.5) { v = Math.min((d - 2.5) * 6, Rules.pace(Save.d.speed) * 1.25); q.x += dx / d * v * dt; q.z += dz / d * v * dt; } if (d > 0.1) this.face = U.approachAngle(this.face, Math.atan2(dx, dz), 1 - Math.pow(0.0005, dt)); }
    q.y = U.damp(q.y, Game.y, 0.00001, dt); this.k += v * dt * 1.5; const o = this.o; o.g.position.copy(q); o.g.rotation.y = this.face; strut(o, this.k, v > 0.6, q.y > 0.3, Game.time);
  }
};

/* ---------- confetti and dust ---------- */
const Bits = {
  N: 220, i: 0, p: [],
  build(scene) { this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), this.N); this.m.frustumCulled = false; this.o = new THREE.Object3D(); for (let i = 0; i < this.N; i++) { this.p.push({ l: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.2, r: 0 }); this.m.setColorAt(i, C(0xffffff)); } scene.add(this.m); },
  add(x, y, z, c, sp, up, s, l) { const q = this.p[this.i], a = Math.random() * 6.283, v = sp * Math.random(); q.l = q.L = l * U.rand(0.7, 1); q.x = x; q.y = y; q.z = z; q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = up * U.rand(0.5, 1); q.s = s * U.rand(0.6, 1.2); q.r = a; this.m.setColorAt(this.i, C(c)); this.m.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.N; },
  burst(x, y, z, cols, n = 26) { for (let i = 0; i < n; i++) this.add(x, y, z, cols[i % cols.length], 7, 12, 0.32, 1.1); },
  puff(x, y, z, c, n) { for (let i = 0; i < n; i++) this.add(x, y, z, c, 3, 3, 0.45, 0.5); },
  update(dt) { this.p.forEach((q, i) => { const o = this.o; if (q.l > 0) { q.l -= dt; q.vy -= 22 * dt; q.x += q.vx * dt; q.y = Math.max(0.1, q.y + q.vy * dt); q.z += q.vz * dt; q.r += dt * 6; o.position.set(q.x, q.y, q.z); o.rotation.set(q.r, q.r, 0); o.scale.setScalar(q.s * Math.min(1, q.l / q.L * 2)); } else { o.position.set(0, -50, 0); o.scale.setScalar(0.001); } o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
};
