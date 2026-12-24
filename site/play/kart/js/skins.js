/* ============================================================
   PINK vs RIN — coins, skins and what this device remembers
   Skins recolour the uniform in the shader: navy cloth, red accents,
   gold trim and white shirts are told apart by colour and by height on
   the body, so skin, eyes and hair stay as they are.
   ============================================================ */
'use strict';

const OUTFIT = { pink: 'blazer', jay: 'blazer', sea: 'blazer', chae: 'blazer', gun: 'suit', rin: 'sailor', yui: 'sailor', kaito: 'gakuran' };
const HEM = { blazer: 0.395, suit: 0.47, sailor: 0.385, gakuran: 0.47 };      // below this height it is tights or trousers

// c cloth, l legs, a accents (tie, plaid, scarf), t trim and buttons, w white parts (null = leave)
const SKINS = [
  { id: 'base', name: '기본', price: 0, dots: ['#2f2348', '#b3203c', '#e8b52c'] },
  { id: 'xmas', name: '산타', price: 800, dots: ['#c81f2c', '#1f7a43', '#ffffff'],
    blazer:  { c: 0xc81f2c, l: 0x2a1a1c, a: 0x24884c, t: 0xffffff, w: null }, suit: { c: 0xc81f2c, l: 0x8f1620, a: 0x24884c, t: 0xffffff, w: null },
    sailor:  { c: 0x1f7a43, l: 0x1f7a43, a: 0xffe9b8, t: 0xffffff, w: 0xd42a36 }, gakuran: { c: 0xc81f2c, l: 0x8f1620, a: 0x24884c, t: 0xffffff, w: null } },
  { id: 'snow', name: '눈꽃', price: 1200, dots: ['#eef4ff', '#5aa4ea', '#c9d6e8'],
    blazer:  { c: 0xeaf1ff, l: 0xc4d6f0, a: 0x4a9bea, t: 0x8fb8e8, w: null }, suit: { c: 0xeaf1ff, l: 0xb9cdea, a: 0x3f8fe0, t: 0x8fb8e8, w: null },
    sailor:  { c: 0xeaf1ff, l: 0xeaf1ff, a: 0x2f7fd8, t: 0x8fb8e8, w: 0x8fc4f8 }, gakuran: { c: 0xeaf1ff, l: 0xb9cdea, a: 0x3f8fe0, t: 0x5a9fe8, w: 0x9fcdf8 } },
  { id: 'sakura', name: '벚꽃', price: 1200, dots: ['#ffa9c8', '#e8457f', '#fff3d6'],
    blazer:  { c: 0xffa9c8, l: 0xfbe6ee, a: 0xe8457f, t: 0xfff6e0, w: null }, suit: { c: 0xffa9c8, l: 0xf3dbe5, a: 0xe8457f, t: 0xfff6e0, w: null },
    sailor:  { c: 0xf0568f, l: 0xf0568f, a: 0xffffff, t: 0xfff6e0, w: 0xffc4da }, gakuran: { c: 0xff9dc0, l: 0xf3dbe5, a: 0xe8457f, t: 0xfff6e0, w: null } },
  { id: 'gold', name: '블랙골드', price: 3000, dots: ['#17171d', '#f0b93a', '#ffe08a'],
    blazer:  { c: 0x1b1b22, l: 0x141418, a: 0xf0b030, t: 0xffd25a, w: 0x2a2a33 }, suit: { c: 0x1b1b22, l: 0x141418, a: 0xf0b030, t: 0xffd25a, w: 0xe6ac34 },
    sailor:  { c: 0xe6a92e, l: 0xe6a92e, a: 0xffd25a, t: 0xffd25a, w: 0x202028 }, gakuran: { c: 0xe6a92e, l: 0x1b1b22, a: 0xf0b030, t: 0x1b1b22, w: 0x202028 } }
];

// a costume replaces the whole figure. It is bought once, everybody can wear it, and the skills stay those of the fighter inside.
// glow = [hue, strength, from which height]: the lights painted in this colour shine by themselves
const COSTUMES = [
  { id: 'ninja', name: '까마귀 닌자', price: 1000, glow: [184, 1.6, 0, 0.55] },
  { id: 'reaper', name: '두건 사신', price: 1000, glow: [118, 1.6, 0.7, 0.28] },
  { id: 'lantern', name: '등불 신사', price: 1000, glow: [62, 0.9, 0.72, 0.42] },
  { id: 'pumpkin', name: '호박 허수아비', price: 1000, glow: [54, 1.1, 0, 0.55] },
  { id: 'pirate', name: '바다 선장', price: 1000, glow: [0, 0, 0, 1] },
  { id: 'moon', name: '달빛 마법사', price: 1000, glow: [0, 0, 0, 1] },
  { id: 'frost', name: '서리 여왕', price: 1000, glow: [200, 0.25, 0.78, 0.2] },
  { id: 'candy', name: '솜사탕 요정', price: 1000, glow: [0, 0, 0, 1] },
  { id: 'frog', name: '개구리 우비', price: 1000, glow: [0, 0, 0, 1] },
  { id: 'robot', name: '구조 로봇', price: 1000, glow: [184, 1.6, 0, 0.5] },
  { id: 'dino', name: '공룡 잠옷', price: 1000, glow: [0, 0, 0, 1] },
  { id: 'fox', name: '구미호', price: 1000, glow: [28, 0.9, 0.45, 0.5] },
  { id: 'goblin', name: '꼬마 도깨비', price: 1000, glow: [0, 0, 0, 1] },
  { id: 'cat', name: '우주 고양이', price: 1000, glow: [0, 0, 0, 1] }
];

const Skins = {
  of(hero) { return SKINS.map(s => ({ id: s.id, name: s.name, price: s.price, dots: s.dots, pal: s[OUTFIT[hero]] || null })); },
  get(hero, id) { return this.costume(id) || this.of(hero).find(s => s.id === id) || this.of(hero)[0]; },
  costume(id) { const c = COSTUMES.find(c => c.id === id); return c ? Object.assign({ suit: true, pal: null }, c) : null; },

  uniforms(hero, suit) {
    const v = () => ({ value: new THREE.Vector3() });
    return { sGlow: { value: new THREE.Vector4(...(suit ? suit.glow : [0, 0, 0, 1])) }, sOn: { value: 0 }, sW: { value: 0 }, sHem: { value: HEM[OUTFIT[hero]] || 0.4 }, sRed: { value: hero === 'sea' ? 1 : 10 }, sBlack: { value: OUTFIT[hero] === 'gakuran' ? 1 : 0 }, sC: v(), sL: v(), sA: v(), sT: v(), sWh: v() };
  },
  paint(u, pal) {
    u.sOn.value = pal ? 1 : 0; if (!pal) return;
    const set = (k, hex) => u[k].value.set((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);
    set('sC', pal.c); set('sL', pal.l); set('sA', pal.a); set('sT', pal.t); u.sW.value = pal.w == null ? 0 : 1; set('sWh', pal.w || 0);
  },

  VERT: ['varying float vBY;', 'vBY = position.y;'],
  HEAD: 'varying float vBY; uniform float sOn, sW, sHem, sBlack, sRed; uniform vec4 sGlow; uniform vec3 sC, sL, sA, sT, sWh;',
  GLOW: `if (sGlow.y > 0.0) {
    vec3 s = pow(max(own, 0.0), vec3(1.0 / 2.2)); float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b)), d = max(mx - mn, 0.0001);
    float h = 60.0 * (mx == s.r ? mod((s.g - s.b) / d, 6.0) : mx == s.g ? (s.b - s.r) / d + 2.0 : (s.r - s.g) / d + 4.0);
    totalEmissiveRadiance += own * sGlow.y * smoothstep(sGlow.w - 0.1, sGlow.w + 0.1, d / max(mx, 0.001)) * smoothstep(0.6, 0.8, mx) * (1.0 - smoothstep(14.0, 26.0, abs(h - sGlow.x))) * smoothstep(sGlow.z - 0.01, sGlow.z + 0.01, vBY + 0.01);
  }`,
  FRAG: `if (sOn > 0.5) {
    vec3 s = pow(max(own, 0.0), vec3(1.0 / 2.2)); float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b)), d = max(mx - mn, 0.0001), sat = d / max(mx, 0.001);
    float h = mx == s.r ? mod((s.g - s.b) / d, 6.0) : mx == s.g ? (s.b - s.r) / d + 2.0 : (s.r - s.g) / d + 4.0; h *= 60.0;
    float below = 1.0 - smoothstep(0.745, 0.76, vBY), dark = 1.0 - smoothstep(0.42, 0.56, mx);
    float cloth = smoothstep(205.0, 220.0, h) * (1.0 - smoothstep(308.0, 318.0, h)) * smoothstep(0.14, 0.24, sat) * dark * below;
    cloth = max(cloth, sBlack * (1.0 - smoothstep(0.24, 0.34, mx)) * (1.0 - smoothstep(0.25, 0.45, sat)) * (1.0 - smoothstep(0.71, 0.722, vBY)) * smoothstep(0.075, 0.085, vBY));
    float red = max(smoothstep(308.0, 318.0, h), 1.0 - smoothstep(sRed - 4.0, sRed, h)) * smoothstep(-0.05, 0.05, sat - mix(0.42, mix(0.46, 0.74, smoothstep(0.55, 0.6, vBY)), smoothstep(0.35, 0.62, mx)));
    float gold = smoothstep(33.0, 38.0, h) * (1.0 - smoothstep(54.0, 62.0, h)) * smoothstep(0.52, 0.66, sat) * smoothstep(0.4, 0.55, mx) * below;
    float white = sW * (1.0 - smoothstep(0.12, 0.2, sat)) * smoothstep(0.5, 0.68, mx) * below;
    vec3 n = s;
    n = mix(n, mix(sL, sC, smoothstep(sHem - 0.004, sHem + 0.004, vBY)) * clamp(0.42 + 0.58 * mx / 0.27, 0.5, 1.25), cloth);
    n = mix(n, sA * clamp(0.3 + 0.7 * mx / 0.6, 0.35, 1.25), red);
    n = mix(n, sT * clamp(mx / 0.86, 0.5, 1.1), gold);
    n = mix(n, sWh * clamp(mx / 0.92, 0.5, 1.05), white);
    diffuseColor.rgb = mix(diffuseColor.rgb, pow(clamp(n, 0.0, 1.0), vec3(2.2)), max(max(cloth, red), max(gold, white)));
  }`
};

/* ---------- coins and owned skins, kept in this browser only ---------- */
const COIN = { perSec: 1, win: 300, diff: { easy: 1, normal: 1.2, hard: 1.5 } };

const Wallet = {
  d: null, paid: 0,

  _load() {
    if (this.d) return this.d;
    const s = U.store('wallet') || {}, n = Math.floor(+s.coins);
    return this.d = { coins: n > 0 ? n : 0, own: s.own && typeof s.own === 'object' ? s.own : {}, worn: s.worn && typeof s.worn === 'object' ? s.worn : {} };
  },
  // another tab may have earned or spent since: read again before every change
  _change(f) { this.d = null; const d = this._load(), r = f(d); U.store('wallet', d); return r; },

  get coins() { return this._load().coins; },
  // costumes belong to everybody, so they are kept under one name
  _key(hero, id) { return Skins.costume(id) ? 'all' : hero; },
  owns(hero, id) { return id === 'base' || (this._load().own[this._key(hero, id)] || []).includes(id); },
  worn(hero) { const id = this._load().worn[hero]; return id && this.owns(hero, id) ? id : 'base'; },
  wear(hero, id) { if (this.owns(hero, id)) this._change(d => { d.worn[hero] = id; }); },
  buy(hero, id) {
    const price = Skins.get(hero, id).price, key = this._key(hero, id);
    const ok = this._change(d => { if ((d.own[key] || []).includes(id) || d.coins < price) return false; d.coins -= price; (d.own[key] = d.own[key] || []).push(id); d.worn[hero] = id; return true; });
    // ask the browser not to clear it when space runs low (Firefox would show a prompt, so not there)
    if (ok && navigator.storage && navigator.storage.persist && !/firefox/i.test(navigator.userAgent)) navigator.storage.persist().catch(() => {});
    return ok;
  },

  // what the current run is worth so far; time is the main part, coins on the ground count for a quarter
  run() {
    const time = Math.floor(Game.time * COIN.perSec), found = Math.floor(Player.gold / 4), win = Game.won ? COIN.win : 0, bonus = Math.round((time + found + win) * (COIN.diff[Game.diffId] - 1));
    return { time, found, win, bonus, all: time + found + win + bonus };
  },
  begin() { this.paid = 0; },
  // pays only what has not been paid yet, so it is safe to call at any moment of a run
  settle() { const due = this.run().all - this.paid; if (due > 0) { this.paid += due; this._change(d => { d.coins += due; }); } return due; }
};
window.Skins = Skins; window.Wallet = Wallet;
