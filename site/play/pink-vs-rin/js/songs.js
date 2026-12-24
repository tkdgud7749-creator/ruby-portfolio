/* ============================================================
   PINK vs RIN — the tunes, when each one plays, and the sounds
   of the single skills. How a song is written: see music.js
   ============================================================ */
'use strict';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DARK = [0, 2, 3, 5, 7, 8, 11];
const SONGS = {
  menu: { bpm: 120, root: 57, scale: MAJOR, form: 'AaBA', leadV: 'lead', lead2: 'bell', up2: 12, compV: 'stab', comp: 'x..x..x.', compL: 0.9, pad: 0.7, bass: 'R.RO.R5.', bassV: 'synbass', drums: { k: 'x...x...', c: '..x...x.', h: 'x-x-x-x-x-x-x-x-' }, fill: { k: 'x...x.x.', s: '..x.xxxx', h: 'x-x-x-x-' }, parts: {
    A: { chords: [1, 5, 6, 4, 1, 5, 6, 4], lead: ["1' - 1' 7 5 - 3 -", "7 - - 5 2 - 5 -", "6 - 6 5 3 - 1' -", "6 - - - 4 5 6 .", "1' - 1' 2' 3' - 1' -", "2' - - 7 5 - 7 -", "1' - 6 - 3' - 2' -", "1' - - - . . . ."] },
    B: { chords: [4, 5, 3, 6, 4, 5, 1, 1], lead: ["6 . 6 1' . 6 . 4", "7 . 7 2' . 7 . 5", "5 - 7 - 3' - 2' -", "1' - - 6 . . 1' 2'", "3' - 1' - 6 - 1' -", "2' - 7 - 5 - 2' -", "3' - - - 5' - 3' -", "1' - - - . . . ."] } } },
  // the first five minutes
  fight: { bpm: 142, root: 52, scale: MINOR, form: 'AABa', leadV: 'lead', lead2: 'chip', compV: 'chug', comp: '0.00.000', compL: 0.6, pad: 0.7, bass: 'RR.RR.RO', bassV: 'synbass', drums: { k: 'x..xx...', s: '..x...x.', h: 'x-x-x-x-' }, fill: { k: 'x...x...', s: '..x.xxxx', t: '....x.x.', h: 'x-x-....' }, hot: { k: '..x...xx', h: 'xxxxxxxxxxxxxxxx' }, hotArp: [0, 1, 2, 1], parts: {
    A: { chords: [1, 1, 6, 7, 1, 1, 6, 5], lead: ["1' . 3' 4' 5' - 4' 3'", "5' - - 7' - - 5' .", "6' - 5' 3' - - 1' .", "2' - 4' - 7' - 5' .", "1' . 3' 4' 5' - 4' 3'", "1'' - - 7' - - 5' .", "6' - 5' 6' 1'' - 6' .", "5' - - - 2' - 5' ."] },
    B: { chords: [6, 7, 1, 1, 6, 7, 3, 5], lead: ["3' - 3' 6' - 5' 3' -", "2' - 2' 5' - 4' 2' -", "1' - 3' - 5' - 1'' -", "7' - 5' - 3' - - .", "1'' - 1'' 7' 6' - 3' -", "7' - 7' 6' 5' - 2' -", "3'' - 2'' - 7' - 5' -", "5' - - 7' 2'' - - ."] } } },
  // the last five
  night: { bpm: 148, root: 48, scale: MINOR, form: 'AaBA', leadV: 'chip', lead2: 'brass', compV: 'stab', comp: '.x.x.x.x', compL: 0.7, pad: 0.8, bass: 'R.ORR.OR', bassV: 'synbass', drums: { k: 'x.x.x.x.', c: '..x...x.', o: '.x.x.x.x' }, fill: { k: 'x.x.x.x.', s: 'x.x.xxxxxxxxxxxx' }, hot: { k: '...x...x', h: 'xxxxxxxxxxxxxxxx', s: '..x...x.' }, hotArp: [0, 1, 2, 3], parts: {
    A: { chords: [1, 6, 3, 7, 1, 6, 3, 7], lead: ["5' 5' . 5' 3' . 1' .", "6' 6' . 5' 3' . 1' .", "5' . 7' . 3'' . 2'' 7'", "2'' - 7' - 4' - 5' .", "5' 5' . 5' 1'' . 5' .", "6' 6' . 1'' 3'' . 1'' .", "7' . 5' . 3' . 5' 7'", "4' - 5' - 2' - - ."] },
    B: { chords: [4, 1, 5, 6, 4, 1, 7, 7], lead: ["4' - 6' - 1'' - 6' -", "5' - 3' - 1' - - .", "5' - 7' - 2'' - 7' -", "1'' - - 6' 3' - - .", "1'' - 6' - 4' - 6' -", "5' - 1'' - 3'' - 1'' -", "2'' - 7' - 4' - 7' -", "2'' . 2'' . 4'' . 2'' ."] } } },
  boss: { bpm: 160, gain: 0.85, root: 50, scale: DARK, form: 'AABA', leadV: 'brass', compV: 'chug', comp: '00.00.00', compL: 0.55, pad: 1, bass: 'RRRRRRRO', bassV: 'synbass', drums: { k: 'x.xxx.x.', s: '..x...x.', h: 'xxxxxxxx' }, fill: { k: 'x...x...', t: 'x.xxx.xxx.xxxxxx', s: '......xx' }, hot: { k: 'xxxxxxxx', h: 'xxxxxxxxxxxxxxxx' }, hotArp: [0, 1, 2, 1], parts: {
    A: { chords: [1, 1, 5, 5, 6, 4, 5, 1], lead: ["1' . 1' . 1' 2' 3' .", "5' - 4' 3' 1' . 1' .", "7 . 2' . 5' - 4' .", "4' - 2' - 7 - - .", "6' . 6' 5' 3' . 1' .", "4' . 6' . 1'' - 6' .", "7' - 5' - 2' - 7' -", "1'' - - - . . . ."] },
    B: { chords: [6, 1, 4, 1, 6, 1, 5, 5], lead: ["3' - - - 6' - 1'' -", "5' - - - 3' - 1' -", "4' - - - 6' - 1'' -", "5' - - - 1' - - .", "3'' - 1'' - 6' - 3' -", "5' - 3' - 1' - 5' -", "7' - 2'' - 5' - 7' -", "2'' . 4'' . 7' . 5' ."] } } }
};

/* ---------- which tune, and how fierce ---------- */
const Score = {
  beat: 0, wave: 0,
  update(dt) {
    const st = Game.state, on = st === 'playing', B = Enemies.boss, boss = B && !B.dead; if (st === 'over') Music.play(null); else if (st === 'menu') Music.play('menu'); else Music.play(boss ? 'boss' : Game.time < 300 ? 'fight' : 'night');
    Music.duck(st === 'paused' || st === 'levelup'); if (!on) { if (st === 'menu') Music.heat(0); this.wave = Game.wave; return; }
    const low = Player.hp < Player.stats.maxHp * 0.3; Music.heat(boss ? (B.ai && B.ai.phase === 2 ? 1 : 0.35) : Math.min(1, (Game.time % 300) / 300 + (low ? 0.3 : 0)));
    this.beat -= dt; if (low && this.beat <= 0) { this.beat = 0.95; SFX.heart(); } if (Game.wave > this.wave && this.wave) SFX.wave(); this.wave = Game.wave;
  }
};

/* ---------- the sounds of the skills; the ones not listed keep the sound they make themselves ---------- */
const VOICE = {
  jay_spike: s => { s.tone(U.rand(220, 250), 0.09, 'sine', 0.24, 120); s.noise(0.035, 0.09, 2600); }, jay_ace: s => { s.noise(0.24, 0.18, 2400); s.tone(300, 0.2, 'sawtooth', 0.13, 90); }, jay_cheer: s => s.seq([[523, 0.12, 'square', 0.11], [659, 0.12, 'square', 0.11], [784, 0.2, 'square', 0.12]], 90),
  sea_pitch: s => { s.noise(0.05, 0.08, 4600); s.tone(U.rand(820, 940), 0.05, 'triangle', 0.08, 420); }, sea_flash: s => { s.noise(0.02, 0.24, 6500); setTimeout(() => s.noise(0.03, 0.2, 5200), 70); },
  pink_whirl: s => { s.noise(0.3, 0.2, 1700); s.tone(240, 0.28, 'triangle', 0.16, 620); }, gun_bat: s => { s.noise(0.24, 0.24, 1100); s.tone(170, 0.2, 'triangle', 0.18, 320); }, gun_quake: s => s.tone(60, 0.5, 'sawtooth', 0.2, 34),
  chae_throw: s => { s.tone(2300, 0.06, 'triangle', 0.11, 1500); setTimeout(() => s.tone(2600, 0.07, 'triangle', 0.1, 1700), 80); }, chae_gossip: s => s.seq([0, 1, 2].map(() => [U.rand(480, 900), 0.045, 'square', 0.07]), 55),
  yui_crane: s => { s.tone(U.rand(1150, 1300), 0.07, 'triangle', 0.09, 1750); s.noise(0.04, 0.05, 5200); }, yui_tray: s => { s.tone(1480, 0.13, 'square', 0.06, 1430); s.tone(2210, 0.16, 'triangle', 0.09); }, yui_pie: s => { s.noise(0.09, 0.14, 1000); s.tone(330, 0.12, 'sine', 0.18, 130); },
  kaito_cola: s => { s.noise(0.1, 0.09, 6400); s.tone(U.rand(560, 640), 0.07, 'sine', 0.13, 260); }, kaito_bowl: s => { s.noise(0.55, 0.22, 380); s.tone(74, 0.5, 'triangle', 0.24, 52); }, kaito_smoke: s => s.noise(0.28, 0.07, 1500), kaito_trap: s => s.seq([[480, 0.05, 'square', 0.08], [720, 0.05, 'square', 0.08]], 60)
};
Object.assign(SFX, {
  now: null, _run: 0,
  seq(list, gap) { list.forEach((a, i) => setTimeout(() => this.tone(...a), i * gap)); },
  skill(id) { if (VOICE[id] && this._gate(id, 90)) VOICE[id](this); },
  shoot() { if (this.now && VOICE[this.now]) return; if (this._gate('shoot', 60)) this.tone(U.rand(620, 700), 0.07, 'sawtooth', 0.10, 320); },
  // gems picked up in one go climb the scale
  gem() { const t = performance.now(); if (!this._gate('gem', 45)) return; this._run = t - (this._gemT || 0) < 500 ? Math.min(this._run + 1, 14) : 0; this._gemT = t; const s = [0, 2, 4, 7, 9]; this.tone(784 * Math.pow(2, (s[this._run % 5] + 12 * Math.floor(this._run / 5)) / 12), 0.07, 'triangle', 0.11); },
  heart() { this.tone(62, 0.12, 'sine', 0.5, 44); setTimeout(() => this.tone(56, 0.14, 'sine', 0.4, 40), 170); },
  wave() { this.seq([[392, 0.14, 'square', 0.1], [523, 0.22, 'square', 0.11]], 120); },
  warn() { if (this._gate('warn', 500)) this.seq([[740, 0.08, 'square', 0.11], [740, 0.08, 'square', 0.11]], 120); },
  foot() { this.noise(0.04, U.rand(0.03, 0.05), 1000); },
  // a boss walks in: a falling dark chord under the roar
  boss() { this.tone(70, 1.0, 'sawtooth', 0.3, 40); this.noise(0.8, 0.2, 400); this.seq([[294, 0.3, 'sawtooth', 0.15], [233, 0.3, 'sawtooth', 0.15], [277, 0.3, 'sawtooth', 0.15], [147, 0.9, 'sawtooth', 0.2]], 170); }
});
