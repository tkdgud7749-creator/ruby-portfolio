/* ============================================================
   알 훔치기 — the tunes (menu and one for every zone) and its
   own sound effects. How a song is written: see music.js
   ============================================================ */
'use strict';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DARK = [0, 2, 3, 5, 7, 8, 11];
const RUSH = { k: 'x.x.x.x.', h: 'xxxxxxxxxxxxxxxx' };
const SONGS = {
  menu: { gain: 1, bpm: 100, root: 60, scale: MAJOR, swing: 0.16, form: 'AaBA', leadV: 'flute', lead2: 'marimba', up2: 12, compV: 'uke', comp: '0.21.321', bass: 'R...5...', bassV: 'upright', drums: { k: 'x...x...', r: '-x-x-x-x', c: '..x...x.' }, parts: {
    A: { chords: [1, 6, 4, 5, 1, 6, 5, 1], lead: ["5 - 3 5 6 - 5 -", "3 - 1 - 3 - - .", "4 - 6 1' 6 - 4 -", "5 - - - 2 - 3 .", "5 - 3 5 6 - 5 -", "1' - 6 - 3 - - .", "2 - 4 - 5 - 7 -", "1' - - - 5 - 1 ."] },
    B: { chords: [4, 5, 3, 6, 4, 5, 1, 1], lead: ["6 - 6 5 4 - 6 -", "7 - 7 6 5 - 7 -", "5 - 3 - 5 - 7 -", "6 - - - 1' - - .", "6 - 4 - 6 1' 6 -", "7 - 5 - 2' - 7 -", "1' - - 5 3 - 5 -", "1' - - - - - . ."] } } },
  school: { bpm: 126, root: 62, scale: MAJOR, swing: 0.1, form: 'AABa', leadV: 'whistle', lead2: 'marimba', up2: 12, compV: 'uke', comp: '.x.x.x.x', compL: 0.6, bass: 'R.5.R.5.', bassV: 'upright', drums: { k: 'x...x...', s: '..x...x.', h: 'x-x-x-x-' }, fill: { k: 'x...x...', s: '..x.x.xxx.xxxxxx', h: 'x-x-x-x-' }, hot: RUSH, parts: {
    A: { chords: [1, 1, 4, 5, 1, 1, 5, 1], lead: ["1 . 1 2 3 . 5 .", "3 . 1 . 5, . . .", "4 . 4 5 6 . 1' .", "5 - - . 3 4 5 .", "1' . 5 . 3 . 5 .", "6 5 3 . 1 . . .", "2 . 2 3 4 . 7, .", "1 . 5 . 1' . . ."] },
    B: { chords: [6, 4, 1, 5, 6, 4, 5, 5], lead: ["6 - 1' - 6 5 3 .", "4 - 6 - 4 . . .", "5 - 1' - 5 4 3 .", "2 - 5 - - . . .", "6 - 1' - 3' - 1' .", "6 5 4 . 6 . 1' .", "7 . 5 . 2 . 5 .", "7 . 6 . 5 . 4 ."] } } },
  park: { gain: 0.86, bpm: 112, root: 65, scale: MAJOR, seven: true, form: 'AaBA', leadV: 'flute', lead2: 'bell', compV: 'uke', comp: 'x..x..x.', compL: 1.1, pad: 0.6, bass: 'R..55..R', bassV: 'upright', drums: { k: 'x..xx..x', r: 'x-x-x-x-x-x-x-x-', c: '..x...x.' }, hot: RUSH, parts: {
    A: { chords: [1, 6, 2, 5, 1, 6, 2, 5], lead: ["3 - - 5 - - 6 5", "3 - - - 1 - 2 -", "4 - - 6 - - 1' 6", "5 - - - - . . .", "3 - - 5 - - 1' 7", "6 - - - 5 - 3 -", "2 - - 4 - - 6 -", "7 - 5 - 2 - . ."] },
    B: { chords: [4, 5, 3, 6, 2, 5, 1, 1], lead: ["6 - 1' - - - 6 -", "7 - 2' - - - 7 -", "5 - 7 - - - 5 -", "6 - - 5 3 - - .", "4 - 6 - 1' - 6 -", "5 - 4 - 2 - 7, -", "1 - - 3 5 - 3 -", "1 - - - - . . ."] } } },
  subway: { gain: 1.08, bpm: 122, root: 57, scale: MINOR, form: 'AABa', leadV: 'chip', lead2: 'bell', up2: 12, compV: 'stab', comp: 'x..x..x.', compL: 0.8, bass: 'R.OR.RO.', bassV: 'synbass', drums: { k: 'x.x.x.x.', c: '..x...x.', h: '.x.x.x.x' }, fill: { k: 'x.x.x.x.', c: '..x...xx', o: '.x.x.x.x' }, hot: { k: 'x.xxx.xx', h: 'xxxxxxxxxxxxxxxx' }, hotArp: [0, 1, 2, 3], parts: {
    A: { chords: [1, 1, 6, 7, 1, 1, 4, 5], lead: ["1' . 5' . 3' . 5' 1'", "7 . 5 . 3' 4' 3' .", "6 . 3 . 1' . 6 .", "7 . 5 . 2' . 7 .", "1' . 5 . 3' . 5 1'", "3' . 2' . 1' 7 5 .", "4 . 6 . 1' . 6 4", "5 . 7 . 2' . . ."] },
    B: { chords: [6, 7, 3, 1, 6, 7, 1, 1], lead: ["6 - - 1' 3' - 1' -", "2' - - 7 5 - 7 -", "5 - - 7 2' - 7 -", "1' - - 5 3 - . .", "6 - - 1' 3' - 4' -", "5' - 4' - 2' - 7 -", "1' . 1' 7 1' . 5 .", "1' - - . . . . ."] } } },
  fair: { gain: 1.2, bpm: 176, root: 67, scale: MAJOR, eighths: 6, form: 'AaBA', leadV: 'organ', lead2: 'bell', compV: 'organ', comp: '..x.x.', compL: 0.7, leadG: 1.15, bass: 'R.....', bassV: 'upright', drums: { k: 'x.....', r: '..x.x.', h: 'x-x-x-' }, fill: { k: 'x.....', s: '..x.xx' }, hot: { k: 'x.x.x.', h: 'xxxxxxxxxxxx' }, parts: {
    A: { chords: [1, 1, 5, 5, 5, 5, 1, 1], lead: ["5 - 3' - 2' -", "1' - 5 - 3 -", "4 - 2' - 1' -", "7 - - - 5 -", "4 - 2' - 1' -", "7 - 5 - 4 -", "3 - 5 - 7 -", "1' - - - . ."] },
    B: { chords: [6, 6, 3, 3, 4, 4, 5, 5], lead: ["6 - 1' - 3' -", "1' - 6 - 1' -", "7 - 3 - 5 -", "7 - - - 5 -", "6 - 4 - 6 -", "1' - 6 - 4 -", "5 - 7 - 2' -", "4' - 2' - 7 -"] } } },
  snow: { gain: 1.22, bpm: 92, root: 62, scale: MAJOR, form: 'AaBA', leadV: 'bell', lead2: 'flute', compV: 'marimba', comp: '01232123', compL: 1.2, pad: 1, bass: 'R...R...', drums: { k: 'x.......', r: '-.x.-.x.', c: '....x...' }, hot: { k: 'x.x.x.x.', h: 'xxxxxxxxxxxxxxxx', s: '..x...x.' }, parts: {
    A: { chords: [1, 5, 6, 4, 1, 5, 4, 4], lead: ["5 - - 3' - - 2' -", "7 - - - 5 - - -", "6 - - 1' - - 3' -", "1' - 6 - 4 - - -", "5 - - 3' - - 5' -", "4' - 2' - 7 - - -", "6 - - 1' - 2' 1' -", "6 - - - - - . ."] },
    B: { chords: [6, 3, 4, 1, 6, 3, 2, 5], lead: ["1' - 3' - 6' - 5' -", "3' - - - 7 - - -", "4' - 3' - 1' - 6 -", "5 - - - 1' - - -", "1' - 3' - 6' - 5' -", "7' - 5' - 3' - - -", "4' - 2' - 6 - 2' -", "7 - - - 5 - . ."] } } },
  fire: { gain: 0.95, bpm: 138, root: 52, scale: DARK, form: 'AABa', leadV: 'brass', lead2: 'lead', up2: 12, compV: 'chug', comp: '0.00.00.', compL: 0.6, pad: 0.8, bass: 'RR.RR.RO', bassV: 'synbass', drums: { k: 'x..xx...', s: '..x...x.', h: 'x-x-x-x-', t: '.......x' }, fill: { k: 'x...x...', t: 'x.xxx.xx', s: '..x...xx' }, hot: { k: 'xxxxxxxx', h: 'xxxxxxxxxxxxxxxx' }, hotArp: [0, 1, 2, 1], parts: {
    A: { chords: [1, 1, 6, 5, 1, 1, 4, 5], lead: ["1' . 1' 3' 5' . 3' .", "1' . 1' 3' 6' . 5' .", "1' . 6 . 3' . 6 .", "5 - 7 - 2' - - .", "1' . 1' 7 1' . 5 .", "3' . 4' . 5' - - .", "6 . 4 . 1' . 6 .", "7 . 2' . 5 . 2 ."] },
    B: { chords: [1, 4, 5, 1, 6, 4, 5, 5], lead: ["5' - - - 3' - 1' -", "4' - - - 1' - 6 -", "5 - 7 - 2' - 4' -", "3' - 2' - 1' - - .", "6 - 1' - 3' - 1' -", "4' - 3' - 1' - 6 -", "7 - - - 2' - - -", "4' . 2' . 7 . 5 ."] } } }
};

/* ---------- sound effects of this game ---------- */
Object.assign(SFX, {
  seq(list, gap) { list.forEach((a, i) => setTimeout(() => this.tone(...a), i * gap)); },
  click() { this.tone(760, 0.05, 'square', 0.1); },
  no() { this.seq([[190, 0.09, 'square', 0.12], [150, 0.13, 'square', 0.12]], 80); },
  page() { this.noise(0.09, 0.14, 2600); this.tone(520, 0.05, 'triangle', 0.1, 700); },
  jump() { this.tone(340, 0.17, 'sine', 0.24, 760); }, land() { this.tone(130, 0.08, 'sine', 0.24, 66); this.noise(0.05, 0.08, 900); },
  // one step; the ground of every zone sounds different
  foot(id) { const [v, hz, f] = { school: [0.05, 900, 120], park: [0.05, 1500, 0], subway: [0.05, 2600, 190], fair: [0.05, 1200, 150], snow: [0.09, 3400, 0], fire: [0.06, 700, 95] }[id]; this.noise(0.045, v * U.rand(0.8, 1.2), hz); if (f) this.tone(f * U.rand(0.9, 1.1), 0.04, 'sine', 0.07, f * 0.6); },
  // bigger eggs come off the ground with a deeper pop
  lift(size) { const k = Math.log10(size) / 4, f = 620 - 380 * k; this.tone(f, 0.12, 'sine', 0.3, f * 1.9); this.noise(0.08 + 0.1 * k, 0.12 + 0.1 * k, 1800 - 1100 * k); },
  put() { this.tone(300, 0.1, 'sine', 0.22, 160); this.noise(0.05, 0.08, 1200); },
  stomp(n) { this.tone(72, 0.12, 'sine', 0.12 + 0.4 * n, 40); },
  caught() { this.ouch(); this.boom(); this.seq([[392, 0.16, 'square', 0.14], [330, 0.16, 'square', 0.14], [262, 0.3, 'square', 0.14, 180]], 150); },
  // the bigger the egg, the longer the cheer
  safe(size) { const n = 3 + Math.round(Math.log10(size)); this.seq([523, 659, 784, 1046, 1318, 1568, 2093].slice(0, n).map(f => [f, 0.18, 'triangle', 0.2]), 75); this.noise(0.2, 0.08, 5000); },
  hatch(g) { this.noise(0.04, 0.2, 4200); setTimeout(() => this.noise(0.05, 0.2, 3200), 110); setTimeout(() => this.seq([659, 784, 988, 1318, 1568, 1760, 2093, 2637].slice(0, 2 + Math.ceil(g * 0.85)).map(f => [f, 0.2, g > 4 ? 'square' : 'triangle', g > 4 ? 0.13 : 0.18]), 85), 220); },
  sell() { this.coin(); setTimeout(() => this.coin(), 110); setTimeout(() => this.tone(1975, 0.18, 'triangle', 0.14), 230); },
  faster() { this.coin(); this.tone(420, 0.2, 'sawtooth', 0.09, 1250); },
  tick() { this.tone(880, 0.07, 'square', 0.12); },
  gate() { this.tone(70, 0.5, 'sawtooth', 0.16, 48); this.noise(0.35, 0.14, 600); this.seq([[784, 0.35, 'triangle', 0.18], [587, 0.5, 'triangle', 0.18]], 190); },
  // the voice of every guardian: pigeon, goose, raccoon, bear costume, tiger, little dragon
  cry(id) {
    const s = { school: () => this.seq([[420, 0.2, 'triangle', 0.32, 300], [330, 0.14, 'triangle', 0.3, 420], [400, 0.34, 'triangle', 0.34, 250]], 150), park: () => this.seq([[520, 0.16, 'sawtooth', 0.24, 410], [560, 0.26, 'sawtooth', 0.26, 380]], 190), subway: () => this.seq([700, 900, 640, 860, 600].map(f => [f, 0.07, 'square', 0.15, f * 0.75]), 70),
      fair: () => { this.seq([[233, 0.16, 'square', 0.2], [233, 0.12, 'square', 0.2], [175, 0.42, 'square', 0.22, 150]], 170); }, snow: () => { this.tone(150, 0.75, 'sawtooth', 0.34, 62); this.tone(96, 0.75, 'square', 0.16, 48); this.noise(0.65, 0.22, 700); }, fire: () => { this.tone(330, 0.24, 'sawtooth', 0.24, 520); setTimeout(() => { this.tone(210, 0.6, 'sawtooth', 0.32, 80); this.noise(0.7, 0.3, 1300); }, 170); } }[id]; if (s) s();
  }
});
