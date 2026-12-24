/* ============================================================
   알 훔치기 — every number and rule in one place, no drawing here
   ============================================================ */
'use strict';

// one straight road: base, then six zones of the same length with a short safe passage between them.
// need = speed of the guardian, pay = how much more its eggs earn, hatch = how much longer they take, run = how fast that guardian really runs
const LANE = { len: 110, gap: 34, half: 21, nestZ: -99, eggs: 24 }; LANE.pitch = LANE.len + LANE.gap;
const ZONES = [
  { id: 'school', name: '학교', guard: '거대 닭둘기', need: 30, pay: 1, hatch: 1, run: 13.86 },
  { id: 'park', name: '한강 공원', guard: '거대 거위', need: 100, pay: 4, hatch: 1.3, run: 15 },
  { id: 'subway', name: '지하철역', guard: '거대 너구리', need: 400, pay: 15, hatch: 1.7, run: 16 },
  { id: 'fair', name: '놀이공원', guard: '곰 인형탈', need: 1500, pay: 60, hatch: 2.2, run: 17 },
  { id: 'snow', name: '설산', guard: '흰 호랑이', need: 6000, pay: 250, hatch: 2.8, run: 18 },
  { id: 'fire', name: '화산', guard: '꼬마 용', need: 20000, pay: 1000, hatch: 3.5, run: 19 }
].map((z, i) => Object.assign(z, LANE, { i }));
let ZONE = ZONES[0];                 // the zone the player is in
const TIME = { open: 300, rest: 60, wake: 0.7, refill: 12 };
const SPEED = { start: 10, max: 27000 };
const SLOT = { start: 4, max: 8 };
const COST = 1.112;                  // how much dearer every step gets after speed 28
const JUMP = { up: 12.5, fall: 28 };
const MAX = 10000;

// how much an egg slows its carrier: size 1 0%, 10 3%, 100 8%, 1000 14%, 10000 20% (agreed 12-24)
const WEIGHT = { on: true, slow: 0.20, curve: 1.3 };

// eight animals in every zone, one per grade; `w` = chance from the smallest egg, bigger eggs shift it upwards
const GRADES = [
  { grade: '흔함', mul: 1, w: 38, c: '#d8d2c4' }, { grade: '보통', mul: 1.5, w: 25, c: '#8fe07a' }, { grade: '고급', mul: 2.2, w: 16, c: '#5fd3c0' }, { grade: '희귀', mul: 3.5, w: 10, c: '#5fb0ff' },
  { grade: '영웅', mul: 5.5, w: 6, c: '#b58aff' }, { grade: '전설', mul: 9, w: 3, c: '#ff8fc4' }, { grade: '신화', mul: 16, w: 1.5, c: '#ff9a4d' }, { grade: '초월', mul: 30, w: 0.5, c: '#ffd23d' }
];
const NAMES = {
  school: ['chick 병아리', 'rabbit 토끼', 'hamster 햄스터', 'turtle 거북이', 'dog 강아지', 'cat 고양이', 'owl 아기_부엉이', 'parrot 무지개_앵무새'],
  park: ['sparrow 참새', 'duck 오리', 'frog 개구리', 'squirrel 다람쥐', 'hedgehog 고슴도치', 'otter 수달', 'heron 백로', 'carp 황금_잉어'],
  subway: ['mouse 생쥐', 'mole 두더지', 'bat 박쥐', 'lizard 도마뱀', 'weasel 족제비', 'chameleon 카멜레온', 'ghostcat 유령_고양이', 'robodog 로봇_강아지'],
  fair: ['monkey 원숭이', 'panda 판다', 'elephant 코끼리', 'giraffe 기린', 'lion 사자', 'balloondog 풍선_강아지', 'carousel 회전목마', 'unicorn 유니콘'],
  snow: ['penguin 펭귄', 'snowrabbit 눈토끼', 'seal 물개', 'reindeer 순록', 'arcticfox 북극여우', 'polarbear 북극곰', 'snowleopard 눈표범', 'frostwolf 서리_늑대'],
  fire: ['newt 도롱뇽', 'crab 용암_게', 'scorpion 전갈', 'armadillo 아르마딜로', 'rhino 코뿔소', 'dino 아기_공룡', 'firefox 불여우', 'phoenix 불사조']
};
const PETS = [];
for (const z of ZONES) { z.pets = NAMES[z.id].map((t, i) => { const [id, n] = t.split(' '); return Object.assign({ id, name: n.replace('_', ' '), zone: z }, GRADES[i]); }); PETS.push(...z.pets); }
const PET = id => PETS.find(p => p.id === id);
const J = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);      // 이/가, 을/를 after a name
const have = (d, z) => z.pets.filter(p => d.dex.includes(p.id)).length;

// size of an egg: first the band, then a number inside it that also leans towards the small end
const BANDS = [{ to: 10, w: 46 }, { to: 100, w: 33 }, { to: 1000, w: 16 }, { to: 5000, w: 4 }, { to: MAX, w: 1 }];
const SHELLS = [
  { from: 5001, c: 0xffc42e, d: 0xfff2b0, glow: 0.4, tag: '#ffc42e' }, { from: 1001, c: 0xb07cff, d: 0xead9ff, glow: 0.14, tag: '#c9a4ff' },
  { from: 101, c: 0xff8fb8, d: 0xffe0ec, glow: 0, tag: '#ff9fc2' }, { from: 11, c: 0x7fe0c0, d: 0xe2fff5, glow: 0, tag: '#8fe8cc' }, { from: 0, c: 0xfff6e4, d: 0xe6cfa6, glow: 0, tag: '#fff6e4' }
];

const Rules = {
  // what counts is your speed against the guardian's: the ground of every zone asks for more, so the same number runs slower there
  pace(speed, z = ZONE) { return z.run * Math.min(1.5, Math.sqrt(speed / z.need)); },
  // share of the pace that is left with an egg of this size overhead
  carry(size) { return WEIGHT.on ? 1 - WEIGHT.slow * Math.pow(Math.log10(size) / 4, WEIGHT.curve) : 1; },
  size(depth) {
    const k = 0.7 + 0.6 * depth, i = BANDS.indexOf(U.weighted(BANDS.map((b, i) => Object.assign(b, { weight: b.w * Math.pow(k, i) })))), lo = i ? BANDS[i - 1].to + 1 : 1, hi = BANDS[i].to;
    return Math.min(hi, Math.floor(lo * Math.pow((hi + 1) / lo, Math.random())));
  },
  tall(size) { return 0.95 + 3.7 * Math.pow(Math.log10(size) / 4, 1.4); },
  shell(size) { return SHELLS.find(s => size >= s.from); },
  odds8(size) { const r = 1 + 0.75 * Math.log10(size) / 4, w = GRADES.map((p, i) => p.w * Math.pow(r, i)), all = w.reduce((a, b) => a + b, 0); return w.map(v => v / all); },
  pet(size, z = ZONE) { let u = Math.random(); const o = this.odds8(size); for (let i = 0; i < 8; i++) if ((u -= o[i]) <= 0) return z.pets[i].id; return z.pets[0].id; },
  income(p) { return Math.max(1, Math.round(Math.pow(p.size, 0.75) * PET(p.kind).mul * PET(p.kind).zone.pay)); },
  price(p) { return this.income(p) * 60; },
  // an egg sold before it hatches: nobody knows yet what is inside, so only its size counts
  eggPrice(e) { return Math.max(5, Math.round(Math.pow(e.size, 0.75) * 30 * PET(e.kind).zone.pay)); },
  hatch(size, z = ZONE) { return 3 * Math.pow(size, 0.476) * z.hatch; },
  // one step up: +1 while small, later about nine percent
  faster(speed) { return speed < 40 ? speed + 1 : Math.min(SPEED.max, Math.ceil(speed * 1.09)); },
  speedCost(speed) { const n = speed <= 40 ? speed - 10 : 30 + Math.log(speed / 40) / Math.log(1.09); return Math.round(100 * Math.pow(1.5, Math.min(n, 18)) * Math.pow(COST, Math.max(0, n - 18))); },
  // zones open one after the other: outrun one guardian to be let through to the next
  open(i, d) { return i === 0 || d.speed >= ZONES[i - 1].need; },
  slotCost(slots) { return 1000 * Math.pow(6, slots - SLOT.start); },
  // how likely an egg is to make it home when the guardian starts from the nest: 2 safe, 1 close, 0 caught
  odds(x, z, speed, size) {
    const me = this.pace(speed) * this.carry(size), it = this.pace(ZONE.need), gap = Math.hypot(x, z - ZONE.nestZ) - 3 + TIME.wake * me, home = -z / me;
    const r = me >= it ? 9 : gap / (it - me) / home;
    return r > 1.25 ? 2 : r > 1 ? 1 : 0;
  },
  won(n) { n = Math.floor(n); if (n >= 1e16) return (n / 1e16).toFixed(1) + '경'; if (n >= 1e12) return (n / 1e12).toFixed(n < 1e14 ? 2 : 1) + '조'; if (n >= 1e8) return (n / 1e8).toFixed(n < 1e10 ? 2 : 1) + '억'; if (n >= 1e5) return (n / 1e4).toFixed(n < 1e7 ? 1 : 0) + '만'; return n.toLocaleString('ko-KR'); },
  clock(s) { s = Math.ceil(s); return s < 60 ? s + '초' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
};

/* ---------- what this browser remembers ---------- */
const Save = {
  d: null,
  load() {
    const s = U.store('save') || {}, num = (v, lo, hi, def) => Number.isFinite(+v) && v != null ? U.clamp(+v, lo, hi) : def, list = v => Array.isArray(v) ? v : [], good = p => p && PET(p.kind) && p.size >= 1 && p.size <= MAX;
    const slots = Math.floor(num(s.slots, SLOT.start, SLOT.max, SLOT.start));
    const pets = list(s.pets).slice(0, slots).map(p => good(p) ? { kind: p.kind, size: Math.round(p.size) } : null); while (pets.length < slots) pets.push(null);
    // eggs go on hatching while the page is closed
    const away = U.clamp((Date.now() - num(s.at, 0, 1e15, Date.now())) / 1000, 0, 1e7), nest = [];
    for (const e of list(s.nest)) if (good(e) && e.slot >= 0 && e.slot < slots && !pets[e.slot] && !nest.some(n => n.slot === e.slot)) nest.push({ slot: e.slot, kind: e.kind, size: Math.round(e.size), left: Math.max(0, num(e.left, 0, 1e6, 0) - away) });
    const dex = PETS.map(p => p.id).filter(id => list(s.dex).includes(id) || pets.some(p => p && p.kind === id));
    return this.d = { money: num(s.money, 0, 1e18, 0), speed: Math.floor(num(s.speed, SPEED.start, SPEED.max, SPEED.start)), slots, pets, nest, dex, buddy: ZONES.some(z => z.id === s.buddy && z.pets.every(p => dex.includes(p.id))) ? s.buddy : null, hero: typeof s.hero === 'string' ? s.hero : 'pink', suits: COSTUMES.map(c => c.id).filter(id => list(s.suits).includes(id)), suit: Skins.costume(s.suit) && list(s.suits).includes(s.suit) ? s.suit : null, best: num(s.best, 0, MAX, 0), stolen: num(s.stolen, 0, 1e9, 0) };
  },
  keep() { this.d.nest = Eggs.list.filter(e => e.state === 'hatch').map(e => ({ slot: e.slot, kind: e.kind, size: e.size, left: e.left })); this.d.at = Date.now(); U.store('save', this.d); },
  get perSec() { return this.d.pets.reduce((a, p) => a + (p ? Rules.income(p) : 0), 0); },
  free() { return this.d.pets.findIndex((p, i) => !p && !Eggs.list.some(e => e.state === 'hatch' && e.slot === i)); }
};
