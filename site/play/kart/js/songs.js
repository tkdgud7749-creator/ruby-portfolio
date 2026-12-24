/* ============================================================
   드리프트 카트 — the tunes (menu and one for every course) and its
   own sounds: engine, tyres, booster. How a song is written: see music.js
   ============================================================ */
'use strict';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const DRIVE = { k: 'x...x...', s: '..x...x.', h: 'xxxxxxxxxxxxxxxx' }, ROLL = { k: 'x...x...', s: '..x.x.xxx.xxxxxx', h: 'x-x-x-x-' }, FOUR = { k: 'x.x.x.x.', c: '..x...x.', o: '.x.x.x.x' };
const SONGS = {
  menu: { bpm: 112, root: 62, scale: MAJOR, swing: 0.12, form: 'AaBA', leadV: 'chip', lead2: 'marimba', up2: 12, compV: 'uke', comp: '.x.x.x.x', compL: 0.7, bass: 'R.5.R.5.', bassV: 'upright', drums: { k: 'x...x...', c: '..x...x.', r: 'x-x-x-x-' }, parts: {
    A: { chords: [1, 4, 5, 1, 6, 4, 5, 1], lead: ["3 . 5 . 1' - 5 .", "6 . 4 . 6 - . .", "5 . 7 . 2' - 7 .", "1' - - . 5 . . .", "3' . 1' . 6 - 1' .", "6 . 4 . 1' - 6 .", "7 . 5 . 2' - 7 .", "1' - - - . . . ."] },
    B: { chords: [4, 5, 3, 6, 2, 5, 1, 1], lead: ["6 - 1' - 6 4 6 .", "7 - 2' - 7 5 7 .", "5 - 7 - 5 3 5 .", "6 - 1' - 3' - . .", "4 - 6 - 2' - 6 .", "5 - 7 - 4' - 2' .", "3' - 1' - 5 - 3 .", "1 - - - . . . ."] } } },
  park: { bpm: 148, root: 60, scale: MAJOR, form: 'AABa', leadV: 'whistle', lead2: 'bell', compV: 'uke', comp: 'x.xx.xx.', compL: 0.6, bass: 'R.R5R.5O', bassV: 'upright', drums: DRIVE, fill: ROLL, parts: {
    A: { chords: [1, 5, 6, 4, 1, 5, 4, 1], lead: ["5 . 5 6 5 . 3 .", "2 . 5 . 7 - 5 .", "1' . 1' 7 6 . 3 .", "4 . 6 . 1' - . .", "5 . 5 6 5 . 3 .", "2 . 5 . 2' - 7 .", "6 . 1' . 6 5 4 .", "3 . 5 . 1' - . ."] },
    B: { chords: [4, 1, 4, 5, 6, 3, 4, 5], lead: ["1' - 6 4 6 - 1' -", "5 - 3 1 3 - 5 -", "4 - 6 - 1' - 2' -", "2' - - - 7 - . .", "3' - 1' 6 1' - 3' -", "7 - 5 3 5 - 7 -", "6 - 1' - 6 - 4 -", "5 . 6 . 7 . 2' ."] } } },
  school: { bpm: 156, root: 65, scale: MAJOR, form: 'AaBA', leadV: 'lead', lead2: 'marimba', up2: 12, compV: 'stab', comp: 'x..x..x.', compL: 0.7, bass: 'RR.RRR.O', bassV: 'synbass', drums: DRIVE, fill: ROLL, parts: {
    A: { chords: [4, 5, 3, 6, 4, 5, 1, 1], lead: ["6 . 1' . 3' - 1' .", "7 . 5 . 2' - 7 .", "5 . 7 . 3' - 2' .", "1' - 7 - 6 - 5 .", "6 . 1' . 3' - 5' .", "4' . 2' . 7 - 5 .", "1' - 2' - 3' - - -", "3' . 2' . 1' . . ."] },
    B: { chords: [6, 4, 1, 5, 6, 4, 5, 5], lead: ["3' - - 2' 1' - 6 .", "1' - - 7 6 - 4 .", "5 - 3 - 5 - 1' .", "7 - - - 2' - . .", "3' - - 4' 5' - 3' .", "4' - - 3' 1' - 6 .", "7 . 2' . 4' . 5' .", "2' - - - 7 . 5 ."] } } },
  fair: { bpm: 152, root: 57, scale: MINOR, form: 'AABa', leadV: 'organ', lead2: 'bell', compV: 'stab', comp: '.x.x.x.x', compL: 0.6, leadG: 1.1, bass: 'R.O.R.O.', bassV: 'synbass', drums: FOUR, fill: ROLL, hotArp: [0, 1, 2, 3], parts: {
    A: { chords: [1, 4, 7, 3, 6, 4, 5, 1], lead: ["1' . 5 . 3' . 1' .", "4' 3' 1' . 6 . 1' .", "2' . 7 . 4' . 2' .", "3' 2' 7 . 5 . 7 .", "1' . 6 . 3' . 1' .", "6 1' 4' . 3' . 1' .", "7 . 2' . 5' . 4' .", "3' . 2' . 1' - . ."] },
    B: { chords: [6, 7, 1, 1, 6, 7, 5, 5], lead: ["3' - 1' - 6 - 1' -", "4' - 2' - 7 - 2' -", "5' - 3' - 1' - 3' -", "5' - - - 1' - . .", "6' - 5' - 3' - 1' -", "4' - 5' - 4' - 2' -", "7 - 2' - 4' - 7' -", "5' . 4' . 2' . 7 ."] } } },
  snow: { bpm: 146, root: 64, scale: MAJOR, form: 'AaBA', leadV: 'bell', lead2: 'flute', compV: 'marimba', comp: '01230123', compL: 0.9, pad: 0.8, bass: 'R.R.5.R.', bassV: 'upright', drums: { k: 'x..xx...', s: '..x...x.', r: 'xxxxxxxxxxxxxxxx' }, fill: ROLL, parts: {
    A: { chords: [1, 6, 4, 5, 1, 6, 2, 5], lead: ["5 - 1' - 3' - 2' 1'", "6 - 1' - 3' - - .", "4' - 3' - 1' - 6 -", "7 - 2' - 5 - - .", "5 - 1' - 3' - 5' 3'", "6' - 5' - 3' - - .", "4' - 2' - 6 - 1' -", "2' - - - 7 - . ."] },
    B: { chords: [4, 4, 1, 1, 2, 2, 5, 5], lead: ["6 1' 4' - 1' - 6 -", "6 1' 4' - 6' - 4' -", "5 1' 3' - 1' - 5 -", "5 1' 3' - 5' - 3' -", "4 6 2' - 6 - 4 -", "4 6 2' - 4' - 2' -", "5 7 2' - 4' - 2' -", "7 - 5 - 7 - 2' -"] } } },
  city: { gain: 0.95, bpm: 168, root: 52, scale: MINOR, form: 'AABA', leadV: 'lead', lead2: 'chip', compV: 'chug', comp: '0.00.0.0', compL: 0.5, pad: 0.9, bass: 'RRRRRROO', bassV: 'synbass', drums: FOUR, fill: { k: 'x.x.xxxx', s: '..x.x.xxx.xxxxxx' }, parts: {
    A: { chords: [1, 6, 3, 7, 1, 6, 4, 5], lead: ["1' - - 3' 5' - 4' 3'", "1' - - 3' 6' - 5' -", "5' - - 3' 7 - 3' -", "2' - - 4' 2' - 7 -", "1' - - 3' 5' - 4' 3'", "6' - 5' - 3' - 1' -", "4' - 3' - 1' - 6 -", "7 - 2' - 5' - - ."] },
    B: { chords: [6, 7, 1, 3, 6, 7, 1, 1], lead: ["3' . 3' 4' 5' . 3' .", "4' . 4' 5' 7' . 4' .", "5' . 3' . 1'' - 7' -", "5' - - - 3' - . .", "6' . 5' 3' 1' . 3' .", "7' . 5' 4' 2' . 4' .", "5' - 1'' - 5' - 3' -", "1' - - - - . . ."] } } }
};

Object.assign(SFX, {
  seq(list, gap) { list.forEach((a, i) => setTimeout(() => this.tone(...a), i * gap)); }, click() { this.tone(760, 0.05, 'square', 0.1); }, no() { this.seq([[190, 0.09, 'square', 0.12], [150, 0.13, 'square', 0.12]], 80); },
  count() { this.tone(440, 0.22, 'square', 0.22); }, start() { this.tone(880, 0.6, 'square', 0.24); this.noise(0.4, 0.12, 3000); },
  boost() { this.noise(0.9, 0.34, 1500); this.tone(180, 0.7, 'sawtooth', 0.2, 900); }, full() { this.seq([[988, 0.09, 'triangle', 0.24], [1480, 0.16, 'triangle', 0.24]], 70); }, wall(k) { if (this._gate('wall', 160)) { this.noise(0.12, 0.12 + 0.3 * k, 900); this.tone(110, 0.12, 'square', 0.1 + 0.14 * k, 60); } },
  bump() { if (this._gate('bump', 200)) { this.tone(210, 0.09, 'square', 0.16, 90); this.noise(0.06, 0.16, 1800); } }, fell() { this.tone(700, 0.7, 'sine', 0.26, 110); setTimeout(() => this.noise(0.4, 0.3, 1200), 520); }, land() { this.tone(120, 0.12, 'sine', 0.36, 56); this.noise(0.08, 0.14, 800); }, lap() { this.seq([[784, 0.1, 'triangle', 0.24], [988, 0.1, 'triangle', 0.24], [1318, 0.2, 'triangle', 0.24]], 90); }
});

// the engine and the tyres sound all the time; only their pitch and strength change
const Motor = {
  make() {
    const c = SFX.ctx; if (this.on || !c || c.state === 'closed') return this.on; const g = this.g = c.createGain(), f = this.f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 500; f.connect(g); g.connect(SFX.master); this.o = [['sawtooth', 1, 0.5], ['square', 0.5, 0.4], ['sawtooth', 1.505, 0.18]].map(([t, k, v]) => { const o = c.createOscillator(), q = c.createGain(); o.type = t; q.gain.value = v; o.connect(q); q.connect(f); o.start(); return [o, k]; });
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const loop = (type, hz, q) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), e = c.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = hz; l.Q.value = q; e.gain.value = 0; s.connect(l); l.connect(e); e.connect(SFX.master); s.start(); return [e, l]; }; [this.sk, this.skf] = loop('bandpass', 1900, 5); [this.jet] = loop('lowpass', 900, 0.7); return this.on = true;
  },
  set(k, live) { if (!this.make()) return; const t = SFX.ctx.currentTime, on = live && !SFX.muted, p = Math.min(1.45, Math.abs(k.v) / 30), hz = 46 + 118 * p + 6 * Math.sin(t * 31); for (const [o, m] of this.o) o.frequency.setTargetAtTime(hz * m, t, 0.05); this.f.frequency.setTargetAtTime(260 + 900 * p, t, 0.08); this.g.gain.setTargetAtTime(on ? 0.1 + 0.07 * p : 0, t, 0.06); this.sk.gain.setTargetAtTime(on && k.dir && !k.air ? 0.1 + 0.22 * Math.abs(k.slip) : 0, t, 0.05); this.skf.frequency.setTargetAtTime(1500 + 900 * Math.abs(k.slip), t, 0.08); this.jet.gain.setTargetAtTime(on && k.boost > 0 ? 0.42 : 0, t, 0.08); }
};
