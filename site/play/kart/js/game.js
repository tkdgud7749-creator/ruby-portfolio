/* ============================================================
   드리프트 카트 — the screen: menu, camera, dust and sparks, controls, results
   ============================================================ */
'use strict';

const $ = id => document.getElementById(id), GFX = { q: { bloom: true, msaa: true }, col: C3 }, NAME = { pink: '핑크', jay: '제이', sea: '세아', gun: '건', chae: '채영', rin: '린', yui: '유이', kaito: '카이토' };
const clock = s => Math.floor(s / 60) + ':' + (s % 60 < 9.95 ? '0' : '') + (s % 60).toFixed(1), Save = { d: Object.assign({ hero: 'pink', map: 'park', best: {}, place: {} }, U.store('kart')), keep() { U.store('kart', this.d); } };

/* ---------- smoke, sparks, tyre marks ---------- */
const Dust = {
  N: 420, i: 0,
  init(scene) {
    const n = this.N; this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); this.o = new Float32Array(n); this.L = Array.from({ length: n }, () => ({ t: 0 })); const g = this.g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', this.p, 3], ['tint', this.c, 3], ['size', this.s, 1], ['alpha', this.o, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, w));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec3 tint; attribute float size, alpha; varying vec4 c; uniform float h; void main() { c = vec4(tint, alpha); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * h / max(0.5, -p.z); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c.rgb, c.a * (1.0 - smoothstep(0.28, 0.5, d)));\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
    // marks of the tyres: a long ring of small flat pieces
    const M = this.MN = 700; this.mp = new Float32Array(M * 12); const mi = []; for (let i = 0; i < M; i++) mi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); const mg = this.mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(this.mp, 3)); mg.setIndex(mi); this.mm = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0x0c0c14, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.mm.frustumCulled = false; scene.add(this.mm); this.mk = 0; this.was = new Map();
  },
  clear() { this.p.fill(-999); this.o.fill(0); for (const l of this.L) l.t = 0; this.mp.fill(0); this.mg.attributes.position.needsUpdate = true; this.was.clear(); },
  add(x, y, z, vx, vy, vz, col, size, life, o = 0.6, grow = 1, fall = 0) { const i = this.i = (this.i + 1) % this.N; Object.assign(this.L[i], { t: life, life, vx, vy, vz, size, o, grow, fall }); this.p.set([x, y, z], i * 3); this.c.set([col.r, col.g, col.b], i * 3); },
  update(dt) { for (let i = 0; i < this.N; i++) { const l = this.L[i]; if (l.t <= 0) { this.o[i] = 0; continue; } l.t -= dt; l.vy -= l.fall * dt; this.p[i * 3] += l.vx * dt; this.p[i * 3 + 1] += l.vy * dt; this.p[i * 3 + 2] += l.vz * dt; const q = Math.max(0, l.t / l.life); this.s[i] = l.size * (1 + (1 - q) * l.grow); this.o[i] = l.o * q; } for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true; },
  mark(key, x, y, z, a, on) { const w = this.was.get(key); if (!on) { if (w) this.was.delete(key); return; } if (w && Math.hypot(w[0] - x, w[2] - z) < 0.7) return; const c = Math.cos(a) * 0.2, s = -Math.sin(a) * 0.2, cur = [x, y + 0.03, z, c, s]; if (w && Math.hypot(w[0] - x, w[2] - z) < 4) { const i = this.mk = (this.mk + 1) % this.MN; this.mp.set([w[0] + w[3], w[1], w[2] + w[4], w[0] - w[3], w[1], w[2] - w[4], x + c, y + 0.03, z + s, x - c, y + 0.03, z - s], i * 12); this.mg.attributes.position.needsUpdate = true; } this.was.set(key, cur); }
};

const Game = {
  state: 'load', t: 0, rides: [], input: { gas: 0, steer: 0, drift: false, boost: false }, keys: {}, hold: {}, courses: {},

  async boot() {
    const q = new URLSearchParams(location.search); this.touch = q.has('touch') || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0); document.body.classList.toggle('touch', this.touch); GFX.q = this.touch ? { bloom: false, msaa: false } : { bloom: true, msaa: true };
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' }); this.px = Math.min(devicePixelRatio || 1, this.touch ? 1.6 : 1.5); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; PostFX.init(r); if (!GFX.q.bloom) { r.toneMapping = THREE.ACESFilmicToneMapping; r.outputEncoding = THREE.sRGBEncoding; }
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, 0.3, 1000); World.init(this.scene, this.touch); Dust.init(this.scene); this.resize(); addEventListener('resize', () => this.resize());
    this.controls(); this.menuBuild(); const d = Save.d; if (!CAST.includes(d.hero)) d.hero = 'pink'; if (!MAPS.some(m => m.id === d.map)) d.map = 'park';
    this.setMap(d.map); try { await this.look(d.hero); } catch (e) { $('loading').textContent = '캐릭터를 불러오지 못했다. 새로고침해 주세요.'; console.error(e); return; }
    $('loading').classList.add('hidden'); this.toMenu(1); let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; this.frame(dt); }; requestAnimationFrame(loop);
    // the others are fetched while you choose
    for (const id of CAST) await Heroes.ready(id, Wallet.worn(id)).catch(() => {});
  },
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.px); this.renderer.setSize(w, h, false); PostFX.setSize(Math.floor(w * this.px), Math.floor(h * this.px)); this.cam.aspect = w / h; Dust.m.material.uniforms.h.value = h * this.px * 0.8; this.fov0 = w < h ? 78 : 62; },

  setMap(id, again) {
    if (this.course && this.course.map.id === id && !again) return; if (!Props.all(id) && !again) Props.load(id).then(() => { if (this.course.map.id !== id) return; if (this.state === 'menu') this.setMap(id, true); else World.old = true; });       // built once more when the models are here
    World.old = false; const m = MAPS.find(m => m.id === id); this.course = this.courses[id] || (this.courses[id] = new Course(m)); World.build(this.course); Dust.clear(); Save.d.map = id;
    // the sky and the ground colour, mirrored in the paint of the karts
    if (this.envT) this.envT.dispose(); const pm = new THREE.PMREMGenerator(this.renderer), s = new THREE.Scene(), T = World.T, sky = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 12), new THREE.MeshBasicMaterial({ color: C3(T.top), side: THREE.BackSide })), low = new THREE.Mesh(new THREE.CylinderGeometry(38, 38, 16, 20, 1, true), new THREE.MeshBasicMaterial({ color: C3(T.low), side: THREE.BackSide })), gr = new THREE.Mesh(new THREE.CircleGeometry(38, 20), new THREE.MeshBasicMaterial({ color: C3(T.ground[0]) })), lamp = new THREE.Mesh(new THREE.BoxGeometry(22, 1, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.9, 1.9) })); low.position.y = 4; gr.rotation.x = -Math.PI / 2; gr.position.y = -5; lamp.position.set(6, 26, 4); s.add(sky, low, gr, lamp); const tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping; this.envT = pm.fromScene(s, 0.02); this.renderer.toneMapping = tm; this.env = this.envT.texture; pm.dispose(); for (const o of [sky, low, gr, lamp]) { o.geometry.dispose(); o.material.dispose(); }
    for (const r of this.rides) { r.mat.envMap = r.tyre.envMap = this.env; r.mat.needsUpdate = r.tyre.needsUpdate = true; } this.miniMake();
  },

  /* ---------- menu ---------- */
  menuBuild() {
    $('cast').innerHTML = CAST.map(c => `<button type="button" data-id="${c}"><img src="../pink-vs-rin/assets/ui/${c}.png" alt="">${NAME[c]}</button>`).join(''); $('cast').onclick = e => { const b = e.target.closest('button'); if (b) { SFX.resume(); SFX.click(); this.look(b.dataset.id); } };
    $('maps').innerHTML = MAPS.map(m => `<button type="button" data-id="${m.id}"><canvas width="156" height="124"></canvas><span><b>${m.name}</b> <em>${'★'.repeat(m.stars)}</em><small class="i">${m.info}</small><small class="best"></small></span><span class="pay"><i class="coin"></i>${prize(m.stars, 1)}</span></button>`).join(''); $('maps').onclick = e => { const b = e.target.closest('button'); if (b) { SFX.resume(); SFX.click(); this.pickMap(b.dataset.id); } };
    for (const b of $('maps').children) this.outline(b.querySelector('canvas'), MAPS.find(m => m.id === b.dataset.id), 7);
    $('suits').onclick = e => { const b = e.target.closest('button'); if (b) this.suit(b.dataset.suit); }; const tap = (id, f) => { $(id).onclick = () => { SFX.resume(); SFX.click(); f(); }; };
    tap('next', () => this.toMenu(2)); tap('prev', () => this.toMenu(1)); tap('play', () => this.start()); tap('stop', () => this.pause(true)); tap('back', () => this.pause(false)); tap('retry', () => { this.pause(false); this.start(); }); tap('quit', () => { this.pause(false); this.toMenu(2); }); tap('e-again', () => this.start()); tap('e-map', () => this.toMenu(2));
  },
  outline(cv, map, w) { const g = cv.getContext('2d'), C = this.courses[map.id] || (this.courses[map.id] = new Course(map)), M = C.main, W = cv.width, H = cv.height; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < M.n; i++) { x0 = Math.min(x0, M.x[i]); x1 = Math.max(x1, M.x[i]); z0 = Math.min(z0, M.z[i]); z1 = Math.max(z1, M.z[i]); } const p = w * 1.6, k = Math.min((W - p * 2) / (x1 - x0), (H - p * 2) / (z1 - z0)), at = (x, z) => [W / 2 + (x - (x0 + x1) / 2) * k, H / 2 + (z - (z0 + z1) / 2) * k]; g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; const line = (r, c, l) => { g.beginPath(); for (let i = 0; i < r.n; i += 2) g.lineTo(...at(r.x[i], r.z[i])); if (r.closed) g.closePath(); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }; line(M, '#1c2440', w * 1.7); for (const r of C.cuts) line(r, r.kind === 'jump' ? '#4f9bff' : '#ff9a3a', w * 0.62); line(M, '#ffffff', w); const s = at(M.x[C.start], M.z[C.start]); g.fillStyle = '#ff3d5e'; g.beginPath(); g.arc(s[0], s[1], w * 0.8, 0, 7); g.fill(); return at; },
  toMenu(step) {
    this.state = 'menu'; this.race = null; document.body.classList.remove('racing'); $('menu').dataset.step = step; for (const [k, h] of [['menu', 0], ['hud', 1], ['end', 1], ['rest', 1]]) $(k).classList.toggle('hidden', !!h); $('rush').className = ''; $('say').className = ''; Music.play('menu'); Music.duck(false); Dust.clear(); this.step = step; this.fly = 0; this.menuDraw(); if (this.mine) this.only(this.mine); if (this.rides.length > 1) { for (const r of this.rides) if (r !== this.mine) { this.scene.remove(r.group); r.dispose(); } this.rides = [this.mine]; }
  },
  only(r) { if (!r.group.parent) this.scene.add(r.group); },
  // choose a fighter (and show their kart). skin = a costume tried on, not bought yet
  async look(id, skin) {
    const n = this.want = id + '/' + (skin || ''); this.menuDraw(); const w = skin || Wallet.worn(id); await Heroes.ready(id, w); if (this.want !== n) return; this.want = ''; Save.d.hero = id; Save.keep(); this.tryOn = skin && !Wallet.owns(id, skin) && Heroes.cache[skin] ? skin : null; const old = this.mine; this.mine = new Ride(id, w, this.env); this.scene.add(this.mine.group); this.rides = this.rides.filter(r => r !== old).concat(this.mine); if (old) { this.scene.remove(old.group); old.dispose(); } this.menuDraw();
  },
  suit(id) { const h = Save.d.hero, c = Skins.costume(id); SFX.resume(); if (Wallet.owns(h, id)) { SFX.click(); Wallet.wear(h, Wallet.worn(h) === id ? 'base' : id); return this.look(h); } if (this.tryOn !== id) { SFX.click(); return this.look(h, id); } if (Wallet.coins < c.price || !Wallet.buy(h, id)) return SFX.no(); SFX.win(); this.look(h); },
  menuDraw() {
    const h = this.want ? this.want.split('/')[0] : Save.d.hero, w = this.want ? this.want.split('/')[1] : '', S = STATS[h]; $('money').textContent = Wallet.coins.toLocaleString(); for (const b of $('cast').children) b.classList.toggle('on', b.dataset.id === h); $('stats').innerHTML = [['최고 속도', 'top', 0.97, 1.025], ['가속', 'accel', 0.86, 1.13], ['핸들', 'turn', 0.92, 1.08], ['게이지', 'gauge', 0.9, 1.13]].map(([n, k, a, b]) => `<div><span>${n.replace('최고 ', '')}</span><i style="--v:${Math.round((S[k] - a) / (b - a) * 100)}%"></i></div>`).join('');
    const on = Wallet.worn(h), id = w || this.tryOn || (Skins.costume(on) ? on : ''), c = Skins.costume(id), own = c && Wallet.owns(h, id), load = w && !Heroes.cache[w], coins = Wallet.coins;
    $('suits').innerHTML = `<div>${COSTUMES.map(k => `<button type="button" data-suit="${k.id}" title="${k.name}" aria-label="${k.name}" class="${k.id === id ? 'on' : ''}${Wallet.owns(h, k.id) ? ' own' : ''}${load && w === k.id ? ' wait' : ''}"><img src="../pink-vs-rin/assets/ui/${k.id}.png" alt=""></button>`).join('')}</div>` + (!c ? `<p>코스튬 · 눌러서 입어 보기 · 하나에 ${COSTUMES[0].price.toLocaleString()}코인</p>` : `<button type="button" data-suit="${id}" class="line${!own && coins < c.price ? ' poor' : ''}"><b>${c.name}</b> ${load ? '불러오는 중' : own ? '입는 중 · 누르면 벗기' : coins < c.price ? `${c.price.toLocaleString()}코인 · ${(c.price - coins).toLocaleString()} 부족해요` : `한 번 더 누르면 구매 · ${c.price.toLocaleString()}코인`}</button>`);
    for (const b of $('maps').children) { const m = b.dataset.id, t = Save.d.best[m]; b.classList.toggle('on', m === Save.d.map); b.querySelector('.best').textContent = t ? `최고 기록 ${clock(t)} · 최고 ${Save.d.place[m]}위` : '아직 기록 없음'; }
  },
  pickMap(id) { if (id === Save.d.map) return; this.setMap(id); Save.keep(); this.fly = 0; this.menuDraw(); },

  /* ---------- a race ---------- */
  async start() { if (World.old) this.setMap(this.course.map.id, true);
    if (this.busy) return; this.busy = true; const me = Save.d.hero; if (this.tryOn) await this.look(me); this.say('불러오는 중', 60000); await Promise.all(CAST.map(id => Heroes.ready(id, Wallet.worn(id)).catch(() => 0))); this.busy = false; $('say').className = '';
    const R = this.race = new Race(this.course, me); for (const r of this.rides) if (r !== this.mine) { this.scene.remove(r.group); r.dispose(); } this.rides = R.karts.filter(k => Heroes.cache[k.id]).map(k => { const r = k === R.me ? this.mine : new Ride(k.id, Wallet.worn(k.id), this.env); r.k = k; r.p = r.q = null; if (!r.group.parent) this.scene.add(r.group); return r; });
    this.state = 'race'; this.acc = 0; this.said = 0; this.shake = 0; this.fovK = 0; this.yaw = R.me.a; this.paid = false; this.held = {}; Dust.clear(); document.body.classList.add('racing'); for (const [k, h] of [['menu', 1], ['hud', 0], ['end', 1], ['rest', 1]]) $(k).classList.toggle('hidden', !!h); $('split').textContent = ''; $('rank').className = ''; Music.play(null); this.camAt = null; this.endOn = 0; this.numbers(true);
  },
  pause(on) { if (this.state !== 'race' || !!this.paused === on) return; this.paused = on; $('rest').classList.toggle('hidden', !on); document.body.classList.toggle('paused', on); Music.duck(on); if (on) { Motor.set(this.race.me, false); this.keys = {}; this.hold = {}; } },
  tick() { // one step of the rules
    const R = this.race, me = R.me, was = Math.ceil(-R.t), I = this.read(); for (const r of this.rides) if (r.k) { const k = r.k; r.p = [k.x, k.y, k.z, k.h]; } R.step(I); const now = Math.ceil(-R.t); if (now !== was && now >= 1 && now <= 3) { this.big(now); SFX.count(); } if (R.t >= 0 && R.t - STEP_T < 0) { this.big('출발!'); SFX.start(); Music.play(this.course.map.id); }
    if (me.boosted) { SFX.boost(); this.shake = 0.5; } if (me.full) SFX.full(); if (me.hit) { SFX.wall(me.hit); this.shake = Math.max(this.shake, me.hit * 0.8); for (let i = 0; i < 6; i++) this.spark(me, 0xffd27a, 5); } if (me.landed) { me.landed = false; SFX.land(); this.shake = 0.35; } if (me.falls !== this.fell) { if (me.falls && this.fell !== undefined) { SFX.fell(); this.say('부스터를 켜야 건널 수 있어요', 2200, true); } this.fell = me.falls; }
    for (const e of R.events.splice(0)) { if (e === 'bump') SFX.bump(); if (e === 'lap') { const t = R.laps[R.laps.length - 1]; $('split').textContent = `${R.laps.length}바퀴 ${clock(t)}`; if (!R.over) { SFX.lap(); this.say('마지막 바퀴', 1800); } } if (e === 'end') this.finish(); }
    if (me.wrong > 45 && !R.over) this.say('반대 방향이에요', 500, true); const u = Object.values(me.used).reduce((a, b) => a + b, 0); if (u !== this.used) { if (u) this.say('지름길 통과!', 1300); this.used = u; }
  },
  finish() { const R = this.race, m = this.course.map, p = R.place(), t = R.me.done, won = prize(m.stars, p), d = Save.d, best = !d.best[m.id] || t < d.best[m.id]; Wallet._change(w => { w.coins += won; }); if (best) d.best[m.id] = Math.round(t * 100) / 100; d.place[m.id] = Math.min(p, d.place[m.id] || 9); Save.keep(); this.big(p === 1 ? '우승!' : p + '위'); p <= 3 ? SFX.win() : SFX.over(); Music.play('menu'); this.endAt = this.t + 1.9; this.result = { p, t, won, best }; },
  results() { const { p, t, won, best } = this.result, R = this.race; this.endAt = 0; $('hud').classList.add('hidden'); $('end').classList.remove('hidden'); $('e-place').textContent = p === 1 ? '우승!' : p + '위'; $('e-place').className = p === 1 ? 'top' : ''; $('e-time').textContent = `${this.course.map.name} ${'★'.repeat(this.course.map.stars)} · ${clock(t)}${best ? ' · 새 기록' : ''} · 빠른 바퀴 ${clock(Math.min(...R.laps))}`; $('e-won').textContent = '+' + won; $('e-all').textContent = `가진 코인 ${Wallet.coins.toLocaleString()}`; $('e-list').innerHTML = R.table().map((k, i) => `<li class="${k.me ? 'me' : ''}"><span>${i + 1}</span><img src="../pink-vs-rin/assets/ui/${k.id}.png" alt=""><b>${NAME[k.id]}</b><span>${clock(k.t)}</span></li>`).join(''); },

  /* ---------- controls ---------- */
  controls() {
    const K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', KeyS: 'b', ShiftLeft: 'd', ShiftRight: 'd', KeyX: 'd', Space: 'n', KeyZ: 'n' };
    addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (this.state === 'race' && !this.race.over) this.pause(!this.paused); else if (this.state === 'menu' && this.step === 2) this.toMenu(1); return; } if (e.code === 'KeyM' && !e.repeat) return void Sound.toggle(); if (K[e.code] && this.state === 'race') { e.preventDefault(); SFX.resume(); if (!e.repeat) this.held[K[e.code]] = true; this.keys[e.code] = K[e.code]; } }); addEventListener('keyup', e => { delete this.keys[e.code]; if (/Shift/.test(e.code)) { delete this.keys.ShiftLeft; delete this.keys.ShiftRight; } });
    addEventListener('blur', () => { this.keys = {}; this.hold = {}; if (!this.race || !this.race.over) this.pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden && (!this.race || !this.race.over)) this.pause(true); }); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('pointerdown', () => SFX.resume(), true);
    const S = $('steer'), side = e => { const r = S.getBoundingClientRect(), v = e.clientX < r.left + r.width / 2 ? 'l' : 'r'; this.hold.s = v; S.children[0].classList.toggle('on', v === 'l'); S.children[1].classList.toggle('on', v === 'r'); }, off = () => { delete this.hold.s; for (const i of S.children) i.classList.remove('on'); }; S.addEventListener('pointerdown', e => { e.preventDefault(); try { S.setPointerCapture(e.pointerId); } catch (_) {} this.sid = e.pointerId; side(e); }); S.addEventListener('pointermove', e => { if (this.hold.s && e.pointerId === this.sid) side(e); }); for (const n of ['pointerup', 'pointercancel']) S.addEventListener(n, off);
    for (const [id, k] of [['b-drift', 'd'], ['b-boost', 'n'], ['b-brake', 'b']]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} this.hold[k] = true; this.held[k] = true; b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { delete this.hold[k]; b.classList.remove('on'); }); }
    for (const n of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(n, e => { if (this.state === 'race' && !this.paused && !(this.race && this.race.over)) e.preventDefault(); }, { passive: false });
  },
  // held = pressed since the last step, so that even the shortest tap counts
  read() { const k = new Set(Object.values(this.keys)), h = this.hold, on = c => k.has(c) || !!h[c] || !!this.held[c], I = this.input, l = k.has('l') || h.s === 'l', r = k.has('r') || h.s === 'r'; I.steer = (l ? 1 : 0) - (r ? 1 : 0); I.gas = on('b') ? -1 : this.touch || k.has('g') ? 1 : 0; I.drift = on('d'); I.boost = on('n'); this.held = {}; return I; },

  /* ---------- what is on the screen ---------- */
  say(s, ms = 1500, bad) { const e = $('say'); e.textContent = s; e.className = 'on' + (bad ? ' bad' : ''); clearTimeout(this.sayT); this.sayT = setTimeout(() => { e.className = ''; }, ms); },
  big(s) { const e = $('big'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'pop'; },
  miniMake() { const c = this.miniBg = document.createElement('canvas'); c.width = c.height = 300; this.miniAt = this.outline(c, this.course.map, 11); },
  numbers(all) {
    const R = this.race, me = R.me, p = R.place(), set = (id, v) => { const e = $(id); if (e._v !== v) { e._v = v; e.textContent = v; } }; set('place', p); if (this._p !== p) { this._p = p; $('rank').classList.toggle('top', p === 1); } set('lap', `${Math.min(LAPS, Math.max(1, me.lap + 1))} / ${LAPS} 바퀴`); set('now', clock(Math.max(0, me.done || R.t))); set('kmh', Math.round(Math.abs(me.v) * 5));
    const full = me.stock >= CAR.slots, g = full ? 1 : me.gauge / CAR.gauge; $('fill').style.transform = `scaleX(${g.toFixed(3)})`; $('gauge').className = full ? 'max' : g > 0.7 ? 'hot' : ''; set('hint', me.boost > 0 ? '부스터!' : full ? '부스터 가득' : me.stock ? '부스터 준비' : '드리프트로 채우기'); [...$('slots').children].forEach((e, i) => { const v = i < me.stock ? 'on' : ''; if (e.className !== v) e.className = v; }); $('b-boost').classList.toggle('can', me.stock > 0);
    const c = $('mini').getContext('2d'); c.clearRect(0, 0, 300, 300); c.drawImage(this.miniBg, 0, 0); for (const k of R.order.slice().reverse()) { if (k === me) continue; this.dot(c, k, 8, '#' + new THREE.Color(KART[k.id].b).getHexString(), '#fff', 3); } this.dot(c, me, 13, '#ffe14a', '#1c2440', 5);
  },
  dot(c, k, r, f, s, w) { const [x, y] = this.miniAt(k.x, k.z); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); c.lineWidth = w; c.strokeStyle = s; c.stroke(); },

  spark(k, hex, n) { const s = Math.sin(k.h), c = Math.cos(k.h), e = Math.random() < 0.5 ? 1 : -1; Dust.add(k.x - s * 1.2 + c * e, k.y + 0.2, k.z - c * 1.2 - s * e, U.rand(-n, n) * 0.6 - s * 3, U.rand(1, n), U.rand(-n, n) * 0.6 - c * 3, C3(hex), 0.16, 0.35, 1, 0, 14); },
  effects(k, dt) {
    const s = Math.sin(k.h), c = Math.cos(k.h), far = this.cam.position.distanceToSquared(this.v1 || (this.v1 = new THREE.Vector3()).set(k.x, k.y, k.z)); this.v1.set(k.x, k.y, k.z); const drift = k.dir && !k.air && k.wait <= 0; if (far > 90 * 90 && k !== this.race.me) return;
    for (const e of [1, -1]) { const x = k.x - s * 1.2 + c * e * 1.05, z = k.z - c * 1.2 - s * e * 1.05; Dust.mark(k.id + e, x, k.y, z, k.h, drift && Math.abs(k.slip) > 0.16); if (drift && Math.random() < dt * 34) Dust.add(x, k.y + 0.25, z, U.rand(-1, 1), U.rand(0.6, 1.8), U.rand(-1, 1), this.smoke || (this.smoke = C3(0xf2f4f8)), 0.7, 0.5, 0.3, 1.8); }
    if (drift && k === this.race.me && Math.random() < dt * 60) this.spark(k, k.stock >= 2 || k.gauge / CAR.gauge > 0.7 ? 0xff8a1f : k.gauge / CAR.gauge > 0.35 ? 0xffe14a : 0x7fd8ff, 6); if (k.boost > 0 && Math.random() < dt * 50) Dust.add(k.x - s * 2.6, k.y + 0.8, k.z - c * 2.6, -s * 4 + U.rand(-1, 1), U.rand(0, 1.6), -c * 4 + U.rand(-1, 1), this.blue || (this.blue = C3(0x6fc4ff)), 0.6, 0.35, 0.7, 0.6);
  },

  frame(dt) {
    this.t += dt; const S = this.scene, cam = this.cam, t = this.t;
    if (this.state === 'race') {
      const R = this.race, me = R.me; if (!this.paused) { this.acc += Math.min(dt, 0.1); while (this.acc >= STEP_T) { this.acc -= STEP_T; this.tick(); } }
      const u = this.acc / STEP_T; let F = null; for (const r of this.rides) { const k = r.k, p = r.p || [k.x, k.y, k.z, k.h], j = Math.hypot(k.x - p[0], k.z - p[2]) > 6 ? 1 : u, x = p[0] + (k.x - p[0]) * j, y = p[1] + (k.y - p[1]) * j, z = p[2] + (k.z - p[2]) * j, h = p[3] + wrap(k.h - p[3]) * j, a = k.r.at(k.i - 1), b = k.r.at(k.i + 1), slope = k.air ? Math.max(-0.4, Math.min(0.4, k.vy / Math.max(8, k.v))) : (k.r.y[b] - k.r.y[a]) / (2 * k.r.gap); r.show(k, x, y, z, h, slope, this.paused ? 0 : dt, t); if (!this.paused) this.effects(k, dt); if (k === me) F = [x, y, z]; }
      if (!this.paused) { this.follow(me, F, dt); this.numbers(); Motor.set(me, !R.over || t < this.endAt); $('rush').className = me.boost > 0.2 && !R.over ? 'on' : ''; if (this.endAt && t > this.endAt) this.results(); }
      World.update(this.paused ? 0 : dt, t, cam.position, this.v2.set(F[0], F[1], F[2]));
    } else if (this.mine) this.menuFrame(dt, t);
    if (!this.paused) { Dust.update(dt); PostFX.update(dt); } PostFX.setSun(0.5, 0.9, 0); PostFX.render(S, cam);
  },
  v2: new THREE.Vector3(),
  // the camera behind the kart: it follows where the kart goes, not where its nose points
  follow(k, [x, y, z], dt) {
    const cam = this.cam, R = this.race, up = innerWidth < innerHeight; if (k.wait > 0) return; this.fovK += ((k.boost > 0 ? 1 : 0) - this.fovK) * Math.min(1, dt * 5); this.shake = Math.max(0, this.shake - dt * 1.6);
    if (R.over) { // it flies round to the front of the kart and drives along with it
      if (!this.endOn) { this.endOn = 1; this.endA = this.yaw; this.endD = up ? 9.4 : 7.4; } const q = Math.min(1, dt * 2.2), side = up ? 0 : 1.9; this.endA += wrap(k.a + Math.PI * 0.84 + Math.sin(this.t * 0.4) * 0.35 - this.endA) * q; this.endD += ((up ? 10.5 : 7.2) - this.endD) * q; cam.position.set(x - Math.sin(this.endA) * this.endD, y + 2.7, z - Math.cos(this.endA) * this.endD); this.camTo.set(x, y + (up ? -2.4 : 0.9), z); cam.lookAt(this.camTo); if (side) cam.translateX(side); cam.fov += (52 - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); return; }
    this.yaw = this.yaw + wrap(k.a + k.slip * 0.28 - this.yaw) * Math.min(1, dt * (k.dir ? 5.5 : 7)); const intro = Math.max(0, Math.min(1, (-R.t - 0.9) / 2.6)), e = intro * intro * (3 - 2 * intro), D = (up ? 9.4 : 7.4) + this.fovK * 1 + e * 7, H = (up ? 4.6 : 3.5) + e * 7, a = this.yaw + e * 1.6; this.cy = this.camAt ? this.cy + (y - this.cy) * Math.min(1, dt * 10) : y; this.camAt = 1;
    const sh = this.shake * 0.16; cam.position.set(x - Math.sin(a) * D + U.rand(-sh, sh), this.cy + H + U.rand(-sh, sh), z - Math.cos(a) * D); this.camTo.set(x + Math.sin(a) * 6 * (1 - e), this.cy + 1.25, z + Math.cos(a) * 6 * (1 - e)); cam.lookAt(this.camTo); cam.fov = this.fov0 + this.fovK * 15 + Math.min(1, Math.abs(k.v) / 30) * 4; cam.updateProjectionMatrix();
  },
  v3: new THREE.Vector3(), camTo: new THREE.Vector3(),
  menuFrame(dt, t) {
    const M = this.course.main, i = M.at(this.course.start - 6), cam = this.cam, up = innerWidth < innerHeight, x = M.x[i], y = M.y[i], z = M.z[i]; this.fly += dt; const k = this.idle || (this.idle = { v: 0, st: 0, dir: 0, slip: 0, boost: 0, wait: 0 }); this.mine.group.visible = true; this.mine.show(k, x, y, z, M.a[i] + (this.step === 1 ? t * 0.35 : 0), 0, dt, t);
    if (this.step === 1) { const a = M.a[i] + 0.55, D = up ? 8.4 : 6.6; cam.position.set(x + Math.sin(a) * D, y + 2.5, z + Math.cos(a) * D); this.camTo.set(x, y + (up ? -1.1 : 1.05), z); cam.lookAt(this.camTo); if (!up) cam.translateX(-1.75 * Math.min(1.25, innerWidth / innerHeight / 1.7)); cam.fov = up ? 58 : 46; }
    else { const w = (this.fly * 15 / M.gap + this.course.start) % M.n, a = Math.floor(w), b = M.at(a + 1), f = w - a, px = M.x[a] + (M.x[b] - M.x[a]) * f, pz = M.z[a] + (M.z[b] - M.z[a]) * f, py = M.y[a] + (M.y[b] - M.y[a]) * f, q = M.at(a + 24); this.camTo.lerp(this.v3.set(M.x[q], M.y[q] + 1, M.z[q]), this.fly < 0.05 ? 1 : Math.min(1, dt * 2)); cam.position.set(px, py + 15, pz); cam.lookAt(this.camTo); if (up) cam.rotateX(-0.42); cam.fov = 62; }
    cam.updateProjectionMatrix(); World.update(dt, t, cam.position, this.step === 1 ? this.v2.set(x, y, z) : this.camTo);
  }
};
Object.assign(window, { Game, World, SONGS, Music });
Game.boot();
