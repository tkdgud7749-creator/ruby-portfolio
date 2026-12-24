/* ============================================================
   background music, played live from notes (no audio files), and
   the two sound switches. Used by 알 훔치기 and 핑크 vs 린.
   Songs are in songs.js.
   ============================================================ */
'use strict';

/* how a song is written
   bpm, root (midi note of degree 1), scale, eighths in a bar (8, or 6 for a waltz)
   parts: chords = one degree a bar, lead = one line a bar. In a line every token has the same length:
     3 = third degree, 3' = an octave up, 3, = an octave down, - = hold, . = silence
   comp = strummed/plucked chord: 0 1 2 3 pick one chord tone, x = all of them
   bass: R root, 5 fifth, O octave.  drums: k kick, s snare, c clap, h hat, o open hat, r shaker, t tom
   hot = drums and bass that only join in while somebody is chasing you */
const Music = {
  want: null, song: null, level: 1, heatTo: 0, heatNow: 0, calmed: false, low: false, LOUD: 0.5,

  /* ---------- switching ---------- */
  play(name) { if (name === this.want) return; this.want = name; this.wake(); },
  stop() { this.play(null); },
  heat(v) { this.heatTo = v; },
  calm(on) { this.calmed = on; this._mix(); },
  duck(on) { if (this.low !== on) { this.low = on; this._mix(); } },
  wake() {
    const c = SFX.ctx; if (!c || c.state === 'closed') return; if (!this.rig) { this.rig = this.make(c, c.destination); this._mix(); setInterval(() => this.tick(), 60); }
    if (this.want !== this.name) { const r = this.rig, t = c.currentTime; this.name = this.want; r.fade.gain.cancelScheduledValues(t); r.fade.gain.setTargetAtTime(0, t, 0.09); this.next = t + 0.42; this.song = null; if (this.want) { const n = this.want; setTimeout(() => { if (this.want !== n) return; const u = c.currentTime; r.fade.gain.cancelScheduledValues(u); r.fade.gain.setValueAtTime(SONGS[n].gain || 1, u); this.song = SONGS[n]; this.step = 0; this.next = u + 0.06; }, 400); } }
  },
  tick() { const c = SFX.ctx, r = this.rig; if (!this.song || c.state !== 'running') return; this.heatNow += (this.heatTo - this.heatNow) * 0.12; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05; while (this.next < c.currentTime + 0.32) this.next = this.beat(r, this.song, this.step++, this.next, this.heatNow); r.hot.gain.setTargetAtTime(this.calmed ? 0 : this.heatNow, c.currentTime, 0.05); },
  _mix() { const r = this.rig; if (!r) return; const t = r.c.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, 0.15); set(r.out, this.level * this.LOUD * (this.low ? 0.45 : 1)); set(r.drums, this.calmed ? 0 : 1); set(r.lead, this.calmed ? 0.35 : 1); },

  /* ---------- the mixing desk ---------- */
  make(c, dest) {
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, r = { c };
    const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 3.5; cp.attack.value = 0.006; cp.release.value = 0.16; r.out = G(this.LOUD, dest); cp.connect(r.out); r.fade = G(1, cp);
    for (const n of ['lead', 'chord', 'bass', 'drums', 'hot']) r[n] = G(n === 'hot' ? 0 : 1, r.fade);
    const len = Math.floor(c.sampleRate * 1.5), im = c.createBuffer(2, len, c.sampleRate); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1; for (let k = 0; k < 2; k++) { const d = im.getChannelData(k); for (let i = 0; i < len; i++) d[i] = rnd() * Math.pow(1 - i / len, 3.2); }
    const cv = c.createConvolver(); cv.buffer = im; cv.connect(G(0.5, r.fade)); r.room = G(1, cv); G(0.22, r.room); r.lead.connect(r.sl = G(0.22, r.room)); r.chord.connect(r.sc = G(0.16, r.room));
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(); r.noise = n; return r;
  },

  /* ---------- one eighth note of a song ---------- */
  hz(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  deg(S, d, up = 0) { const n = S.scale.length, k = d - 1; return S.root + S.scale[((k % n) + n) % n] + 12 * (Math.floor(k / n) + up); },
  parse(S) {
    if (S.bars) return S.bars; const E = S.eighths || 8; S.bars = [];
    for (const ch of S.form) { const P = S.parts[ch.toUpperCase()]; P.chords.forEach((cd, b) => { const tk = P.lead[b].split(' '), notes = []; tk.forEach((t, i) => { if (t === '.' || t === '-') { if (t === '-' && notes.length && !notes[notes.length - 1].cut) notes[notes.length - 1].len += E / tk.length; else if (t === '.' && notes.length) notes[notes.length - 1].cut = true; return; } notes.push({ at: i * E / tk.length, len: E / tk.length, m: this.deg(S, +t.match(/\d/)[0], (t.match(/'/g) || []).length - (t.match(/,/g) || []).length) }); }); S.bars.push({ cd, notes, soft: ch !== ch.toUpperCase(), fill: b === P.chords.length - 1 }); }); }
    return S.bars;
  },
  beat(r, S, step, t, heat) {
    const E = S.eighths || 8, bars = this.parse(S), k = step % E, bar = bars[Math.floor(step / E) % bars.length], e = 30 / (S.bpm * (1 + 0.07 * heat)), sw = (S.swing || 0) * e, at = i => t + (i - k) * e + (Math.floor(i) % 2 ? sw : 0) + (i % 1) * 0;
    const chord = [0, 2, 4].map(i => this.deg(S, bar.cd + i)); if (S.seven) chord.push(this.deg(S, bar.cd + 6)); while (chord.length < 4) chord.push(chord[0] + 12); const low = m => { while (m > S.root + 7) m -= 12; return m; }, cc = chord.map(m => low(m)).sort((a, b) => a - b);
    for (const n of bar.notes) if (n.at >= k && n.at < k + 1) this.voice(r, r.lead, bar.soft ? S.lead2 || S.leadV : S.leadV, n.m + (bar.soft ? S.up2 || 0 : 0), at(k) + (n.at - k) * e, n.len * e, (bar.soft ? 0.8 : 1) * (S.leadG || 1));
    const c = S.comp && S.comp[k % S.comp.length]; if (c && c !== '.') { const L = e * (S.compL || 1.4); if (c === 'x') cc.forEach((m, i) => this.voice(r, r.chord, S.compV, m, at(k) + i * 0.012, L, 0.62)); else this.voice(r, r.chord, S.compV, cc[+c % cc.length] + (+c > 3 ? 12 : 0), at(k), L, 1); }
    if (S.pad && k === 0) for (const m of cc.slice(0, 3)) this.voice(r, r.chord, 'pad', m, t, e * E * 0.98, S.pad);
    const bs = m => { while (m > 50) m -= 12; while (m < 33) m += 12; return m; }, R = bs(this.deg(S, bar.cd)), b = S.bass[k % S.bass.length]; if (b !== '.') this.voice(r, r.bass, S.bassV || 'bass', b === 'O' ? R + 12 : b === '5' ? R + 7 : R, at(k), e * (S.bassL || 0.9), 1);
    const D = (bus, set, q) => { for (const id in set) { const p = set[id], n = p.length / E, i0 = k * n; for (let i = i0; i < i0 + n; i++) if (p[i] !== '.') this.drum(r, bus, id, at(k) + (i - i0) * e / n, p[i] === 'X' ? 1.25 : p[i] === '-' ? 0.45 : 1); } void q; };
    if (S.drums) D(r.drums, bar.fill && S.fill ? S.fill : S.drums); if (heat > 0.03) { if (S.hot) D(r.hot, S.hot); const h = S.hotArp || [0, 2, 1, 2]; for (const q of [0, 0.5]) this.voice(r, r.hot, 'tick', cc[h[(step * 2 + q * 2) % h.length] % cc.length] + 12, at(k) + q * e, e * 0.4, 0.8); }
    return t + e;
  },

  /* ---------- instruments ---------- */
  voice(r, bus, kind, m, t, len, vol) {
    const c = r.c, f = this.hz(m), out = c.createGain(); out.connect(bus); const osc = (type, fr, g, det = 0) => { const o = c.createOscillator(), q = c.createGain(); o.type = type; o.frequency.value = fr; o.detune.value = det; q.gain.value = g; o.connect(q); q.connect(to); o.start(t); o.stop(end); return o; };
    let to = out, end = t + len + 0.1; const env = (a, peak, hold, rel) => { const g = out.gain; g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(peak * vol, t + a); if (hold !== null) g.setTargetAtTime(peak * vol * hold, t + a, 0.12); g.setTargetAtTime(0.0001, Math.max(t + a, t + len * 0.92), rel); end = t + Math.max(a, len) + rel * 6; };
    const pluck = (peak, tau) => { const g = out.gain; g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(peak * vol, t + 0.004); g.setTargetAtTime(0.0001, t + 0.004, tau); end = t + tau * 6; }, lp = (from, down, tau, Q = 0.8) => { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = Q; q.frequency.setValueAtTime(from, t); if (down) q.frequency.setTargetAtTime(down, t, tau); q.connect(out); to = q; };
    const wob = (o, cents) => { if (len < 0.28) return; const l = c.createOscillator(), g = c.createGain(); l.frequency.value = 5.4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(cents, t + 0.3); l.connect(g); for (const x of o) g.connect(x.detune); l.start(t); l.stop(end); };
    switch (kind) {
      case 'uke': pluck(0.24, 0.16); lp(3200, 900, 0.09); osc('triangle', f, 0.9); osc('sawtooth', f, 0.22, 4); break;
      case 'marimba': pluck(0.34, 0.13); osc('sine', f, 1); osc('sine', f * 3.98, 0.16); break;
      case 'bell': { pluck(0.2, 0.5); const a = osc('sine', f, 0.9), md = c.createOscillator(), mg = c.createGain(); md.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 1.6, t); mg.gain.setTargetAtTime(0.01, t, 0.16); md.connect(mg); mg.connect(a.frequency); md.start(t); md.stop(end); osc('sine', f * 2, 0.2); break; }
      case 'flute': env(0.045, 0.26, 0.85, 0.05); wob([osc('sine', f, 0.9), osc('triangle', f, 0.28), osc('sine', f * 2, 0.12)], 14); break;
      case 'whistle': env(0.02, 0.2, 0.9, 0.04); wob([osc('sine', f * 2, 0.8), osc('triangle', f, 0.34)], 18); break;
      case 'chip': env(0.006, 0.12, 0.7, 0.03); lp(3600); wob([osc('square', f, 0.8), osc('square', f, 0.35, 9)], 12); break;
      case 'lead': env(0.01, 0.15, 0.8, 0.05); lp(4200, 1900, 0.2, 1.4); wob([osc('sawtooth', f, 0.5, -7), osc('sawtooth', f, 0.5, 7), osc('square', f / 2, 0.22)], 14); break;
      case 'brass': env(0.028, 0.19, 0.78, 0.05); lp(700, 2300, 0.05, 1); osc('sawtooth', f, 0.55, -5); osc('sawtooth', f, 0.55, 6); osc('triangle', f / 2, 0.4); break;
      case 'organ': env(0.012, 0.13, 1, 0.03); osc('sine', f, 0.8); osc('sine', f * 2, 0.5); osc('sine', f * 3, 0.24); osc('triangle', f * 4, 0.1); break;
      case 'pad': env(Math.min(0.35, len * 0.3), 0.06, 1, 0.18); lp(1100); osc('sawtooth', f, 0.6, -8); osc('sawtooth', f, 0.6, 8); break;
      case 'stab': pluck(0.15, 0.11); lp(3800, 600, 0.07, 2); osc('sawtooth', f, 0.6, -6); osc('sawtooth', f, 0.6, 6); break;
      case 'chug': pluck(0.19, 0.09); lp(1500, 420, 0.05, 1.6); osc('sawtooth', f / 2, 0.8, -4); osc('square', f / 2, 0.5, 5); break;
      case 'tick': pluck(0.1, 0.05); osc('square', f, 0.6); break;
      case 'upright': pluck(0.5, 0.2); osc('sine', f, 0.9); osc('triangle', f, 0.4); osc('triangle', f * 2, 0.12); break;
      case 'synbass': env(0.006, 0.3, 0.7, 0.03); lp(900, 320, 0.09, 3); osc('sawtooth', f, 0.7); osc('square', f / 1, 0.3, 6); osc('sine', f, 0.5); break;
      default: env(0.008, 0.42, 0.6, 0.04); lp(1400); osc('triangle', f, 1); osc('sine', f, 0.4); osc('triangle', f * 2, 0.12);
    }
  },
  drum(r, bus, id, t, v) {
    const c = r.c, g = c.createGain(); g.connect(bus); const hit = (peak, tau) => { g.gain.setValueAtTime(peak * v, t); g.gain.setTargetAtTime(0.0001, t, tau); return t + tau * 7; }, noise = (type, fr, Q, end) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = r.noise; f.type = type; f.frequency.value = fr; f.Q.value = Q; s.connect(f); f.connect(g); s.start(t, (t * 7.31) % 0.6); s.stop(Math.min(end, t + 0.39)); };
    const tone = (type, a, b, tau, end) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.setTargetAtTime(b, t, tau); o.connect(g); o.start(t); o.stop(end); };
    if (id === 'k') tone('sine', 165, 46, 0.03, hit(0.62, 0.075)); else if (id === 't') tone('sine', 210, 92, 0.06, hit(0.36, 0.09));
    else if (id === 's') { const e = hit(0.3, 0.05); noise('highpass', 1500, 0.6, e); tone('triangle', 260, 170, 0.03, e); } else if (id === 'c') { g.gain.setValueAtTime(0, t); for (const d of [0, 0.012, 0.024]) { g.gain.setValueAtTime(0.34 * v, t + d); g.gain.setTargetAtTime(0.02, t + d, d === 0.024 ? 0.05 : 0.004); } g.gain.setTargetAtTime(0.0001, t + 0.12, 0.03); noise('bandpass', 1500, 1.1, t + 0.35); }
    else if (id === 'h') noise('highpass', 7800, 0.7, hit(0.12, 0.016)); else if (id === 'o') noise('highpass', 7000, 0.7, hit(0.12, 0.07)); else if (id === 'r') noise('bandpass', 5600, 1.4, hit(0.14, 0.022));
  },

  // for the checks: a stretch of a song as numbers, without playing it
  async render(name, sec, heat = 0) { const c = new OfflineAudioContext(2, Math.floor(44100 * sec), 44100), r = this.make(c, c.destination), S = SONGS[name]; r.fade.gain.value = S.gain || 1; r.hot.gain.value = heat; let t = 0.05, i = 0; while (t < sec) t = this.beat(r, S, i++, t, heat); return c.startRendering(); }
};

/* ---------- the two switches: music, effects ---------- */
const Sound = {
  d: Object.assign({ music: true, sfx: true }, U.store('sound')),
  apply() { SFX.muted = !this.d.sfx; Music.level = this.d.music ? 1 : 0; Music._mix(); U.store('sound', this.d); for (const b of document.querySelectorAll('[data-sound]')) { const on = this.d[b.dataset.sound]; b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); const w = b.querySelector('u'); if (w) w.textContent = on ? '켬' : '끔'; } },
  flip(k) { SFX.resume(); this.d[k] = !this.d[k]; this.apply(); if (this.d.sfx) SFX.tone(760, 0.05, 'square', 0.1); return this.d[k]; },
  // the M key: everything off, or everything on again
  toggle() { const on = !(this.d.music || this.d.sfx); this.d.music = this.d.sfx = on; SFX.resume(); this.apply(); return on; }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-sound]'); if (b) { e.stopPropagation(); Sound.flip(b.dataset.sound); } }, true);
{ const wake = SFX.resume.bind(SFX); SFX.resume = () => { wake(); Music.wake(); }; }
document.addEventListener('visibilitychange', () => { const c = SFX.ctx; if (c && c.state !== 'closed') document.hidden ? c.suspend() : c.resume(); });
Sound.apply();
