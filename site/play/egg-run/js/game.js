/* ============================================================
   알 훔치기 — loop, player, camera, screen text, input
   ============================================================ */
'use strict';

const CAST = [['pink', '핑크'], ['jay', '제이'], ['sea', '세아'], ['gun', '건'], ['chae', '채영'], ['rin', '린'], ['yui', '유이'], ['kaito', '카이토']];
const $ = id => document.getElementById(id);

const Game = {
  state: 'load', time: 0, clock: 0, open: true, left: TIME.open, carry: null, down: 0, shake: 0, refill: 0,
  reached: 0, pos: new THREE.Vector3(0, 0, 6), face: Math.PI, y: 0, vy: 0, moving: 0, book: false, keys: {}, axis: null, cam: { z: 16, y: 15, ahead: 0 },

  async boot() {
    const d = Save.load(); if (!CAST.some(c => c[0] === d.hero)) d.hero = 'pink'; while (d.pets.length < d.slots) d.pets.push(null);
    const R = this.renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
    this.touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'); document.body.classList.toggle('touch', this.touch);
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = this.scene = new THREE.Scene(); S.background = C(0x9fdcff); S.fog = new THREE.Fog(C(0x9fdcff), 90, 230);
    const hemi = new THREE.HemisphereLight(C(0xdff1ff), C(0xa8946c), 0.62); S.add(hemi); const sun = this.sun = new THREE.DirectionalLight(C(0xffefd0), 1.75); sun.castShadow = true; sun.shadow.mapSize.setScalar(this.touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 40, bottom: -40, near: 1, far: 140 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; S.add(sun, sun.target); World.light = { hemi, sun };
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 420);
    World.build(S); World.doors(d); World.setSlots(d.slots); Guard.build(S); Bits.build(S); this.resize(); addEventListener('resize', () => this.resize());
    d.pets.forEach((p, i) => Pets.put(i, p)); for (const n of d.nest) { const s = World.nests[n.slot], e = Eggs.make(n.size, n.kind, s.x, s.z); Eggs.nest(e, n.slot, n.left); } Eggs.fill(false); World.shut(false); this.live = true; Buddy.show();
    this.input(); this.menu(); await this.wear(d.hero); this.warm(); $('loading').classList.add('hidden'); $('menu').classList.remove('hidden'); this.toMenu();
    let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const dt = U.clamp((now - last) / 1000, 0, 0.05); last = now; this.step(dt); this.draw(); }; if (!window.NOLOOP) requestAnimationFrame(loop);
    const keep = () => Save.keep(); addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); if (!this.book && !this.maps) this.pause(true); } });
  },

  // draw everything once behind the loading screen, so that nothing freezes on the first run
  warm() { const c = this.camera; c.layers.enable(1); c.position.set(0, 60, 40); c.lookAt(0, 0, -40); for (const z of World.zones) z.group.visible = true; const cut = []; this.scene.traverse(o => { if (o.frustumCulled) { cut.push(o); o.frustumCulled = false; } }); this.draw(); cut.forEach(o => { o.frustumCulled = true; }); World.place(0); for (const p of ZONES[0].pets) Pets.photo(p.id); Pets.photo('school'); this.photos = ZONES.slice(1).flatMap(z => [...z.pets.map(p => p.id), z.id]); this.draw(); },

  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.touch ? 1.5 : 1.75)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w < h ? 66 : 50; this.camera.updateProjectionMatrix(); },

  // the chosen fighter, in the costume that is owned or being tried on
  async wear(id, suit = Save.d.suit) {
    const n = this._want = id + '/' + suit; this.menuPick(); await Heroes.ready(id, suit); if (n !== this._want) return; if (this.hero) this.scene.remove(this.hero.group);
    this.hero = Heroes.create(id, id === 'gun' || id === 'kaito' ? 1.07 : 1, suit); this.scene.add(this.hero.group); const own = !suit || Save.d.suits.includes(suit); this.tryOn = !own && Heroes.cache[suit] ? suit : null; Save.d.hero = id; if (own) Save.d.suit = suit; this._want = ''; if (this.live) Save.keep(); this.menuPick();
  },
  // costume button: wear or take off what is owned; otherwise the first press tries it on and the second one buys it
  suit(id) {
    const d = Save.d, c = Skins.costume(id); SFX.resume(); if (d.suits.includes(id)) { SFX.click(); return this.wear(d.hero, d.suit === id ? null : id); }
    if (this.tryOn !== id) { SFX.click(); return this.wear(d.hero, id); }
    if (d.money < c.price) return SFX.no(); d.money -= c.price; d.suits.push(id); SFX.win(); this.wear(d.hero, id);
  },

  /* ---------- screens ---------- */
  toMenu() { this.state = 'menu'; this.camera.layers.disable(1); this.pos.set(0, 0, 1.6); this.y = this.vy = 0; this.down = 0; this.reset(false); this.menuPick(); if (World.cur) this.travel(0); Music.play('menu'); if (this.hero.dead) this.hero.revive(); if (Guard.state !== 'nest') { const e = Guard.egg; Guard.home(); Guard.reset(); void e; } },
  // start over: a second press within three seconds is needed
  reset(go) { const b = $('again'); clearTimeout(this.sureT); if (go && b.classList.contains('sure')) { this.live = false; Save.keep = () => {}; U.store('save', {}); location.reload(); return; } b.classList.toggle('sure', !!go); b.textContent = go ? '한 번 더 누르면 모두 지워진다' : '처음부터 다시'; b.classList.toggle('hidden', !Save.d.stolen); if (go) this.sureT = setTimeout(() => this.reset(false), 3000); },
  menu() {
    $('cast').innerHTML = CAST.map(([id, n]) => `<button data-id="${id}"><img src="../pink-vs-rin/assets/ui/${id}.png" alt=""><span>${n}</span></button>`).join('');
    $('cast').onclick = e => { const b = e.target.closest('button'); if (b) { SFX.resume(); SFX.click(); this.wear(b.dataset.id); } };
    $('suits').onclick = e => { const b = e.target.closest('button'); if (b) this.suit(b.dataset.suit); };
    setInterval(() => { const c = this.state === 'menu' && this.tryOn && Skins.costume(this.tryOn); if (c && Save.d.money >= c.price && $('suits').querySelector('.poor')) this.menuPick(); }, 1000);      // pets go on earning in the menu
    $('play').onclick = () => this.start(); $('again').onclick = () => this.reset(true); $('stop').onclick = () => this.pause(true); $('back').onclick = () => this.pause(false); $('swap').onclick = () => { if (this.carry) return; this.pause(false); this.shut(); this.toMenu(); Save.keep(); $('hud').classList.add('hidden'); $('menu').classList.remove('hidden'); };
    $('fast').onclick = () => this.buySpeed(); $('room').onclick = () => this.buySlot(); $('act').onclick = () => this.act(); $('dexb').onclick = () => this.book ? this.shut() : this.read(); $('go').onclick = () => this.map(); $('mapx').onclick = () => this.unmap(); $('map').onclick = e => { if (e.target.id === 'map') this.unmap(); const b = e.target.closest('[data-zone]'); if (b) this.jumpTo(+b.dataset.zone); }; $('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { this.tab = +b.dataset.tab; SFX.click(); this.read(); } }; $('close').onclick = () => this.shut(); $('book').onclick = e => { if (e.target.id === 'book') this.shut(); const b = e.target.closest('[data-sell]'); if (b) this.sell(+b.dataset.sell, b); if (e.target.closest('#buddy')) this.tame(); };
    $('jump').addEventListener('pointerdown', e => { e.preventDefault(); this.jump(); });
    for (const b of document.querySelectorAll('button')) b.addEventListener('pointerup', () => b.blur());
    $('play').textContent = Save.d.stolen ? '이어서 하기' : '시작';
  },
  menuPick() {
    const d = Save.d; for (const b of $('cast').children) b.classList.toggle('on', b.dataset.id === d.hero);
    const cost = n => Rules.won(n).replace('.0', '') + '원', id = this.tryOn || d.suit, c = Skins.costume(id), own = d.suits.includes(id), wait = this._want ? this._want.split('/')[1] : '', loads = !!wait && !Heroes.cache[wait];
    $('suits').innerHTML = `<div>${COSTUMES.map(k => `<button type="button" data-suit="${k.id}" title="${k.name}" aria-label="${k.name}" class="${k.id === id ? 'on' : ''}${d.suits.includes(k.id) ? ' own' : ''}${loads && wait === k.id ? ' wait' : ''}"><img src="../pink-vs-rin/assets/ui/${k.id}.png" alt=""></button>`).join('')}</div>` + (!c ? `<p>코스튬 · 눌러서 입어 보기 · 하나에 ${cost(COSTUMES[0].price)}</p>` :
      `<button type="button" data-suit="${id}" class="line${!own && d.money < c.price ? ' poor' : ''}"><b>${c.name}</b> ${loads && wait === id ? '불러오는 중' : own ? '입는 중 · 누르면 벗기' : d.money < c.price ? `${cost(c.price)} · ${cost(c.price - d.money)} 모자란다` : `한 번 더 누르면 산다 · ${cost(c.price)}`}</button>`);
  },
  // everything stands still: the clock, the guardian and the hatching eggs
  pause(on) { if (on === !!this.paused || on && this.state !== 'play') return; this.paused = on; this.keys = {}; this.axis = null; $('stick').classList.add('hidden'); $('rest').classList.toggle('hidden', !on); $('swap').disabled = !!this.carry; $('swap').textContent = this.carry ? '알을 들고는 캐릭터를 바꿀 수 없다' : '캐릭터 바꾸기'; SFX.click(); if (on) Save.keep(); },

  start() { if (this.state !== 'menu') return; if (this.tryOn || this._want) this.wear(Save.d.hero);      // a costume that was only tried on stays in the shop
    SFX.resume(); Music.play(ZONE.id); SFX.click(); $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); this.state = 'play'; this.camera.layers.enable(1); if (!this.began) { this.began = true; this.clock = 0; this.say('알을 들고 안전선까지 달려라!', 3); } this.pos.set(0, 0, 6); this.face = Math.PI; },
  say(t, sec = 2, hot) { const e = $('say'); e.textContent = t; e.className = hot ? 'hot' : ''; void e.offsetWidth; e.classList.add('on'); this.sayT = sec; },

  /* ---------- controls ---------- */
  input() {
    addEventListener('keydown', e => { const k = e.code; this.keys[k] = true; if (this.state !== 'play') { if ((k === 'Enter' || k === 'Space') && this.state === 'menu') { e.preventDefault(); this.start(); } return; } if (/Arrow|Space/.test(k)) e.preventDefault(); if (e.repeat) return; if (this.paused) { if (k === 'Escape' || k === 'KeyP') this.pause(false); return; } if (k === 'KeyP' || k === 'Escape' && !this.maps && !this.book) return this.pause(true); if (this.maps) { if (k === 'KeyG' || k === 'Escape') this.unmap(); const n = +k.slice(5); if (/^Digit[1-6]$/.test(k)) this.jumpTo(n - 1); return; } if (k === 'KeyB' || k === 'Escape' && this.book) return this.book ? this.shut() : this.read(); if (this.book) return; if (k === 'KeyG') return this.map(); if (k === 'KeyE') this.act(); if (k === 'Space') this.jump(); if (k === 'Digit1') this.buySpeed(); if (k === 'Digit2') this.buySlot(); if (k === 'KeyM') this.say(Sound.toggle() ? '소리 켬' : '소리 끔', 1); });
    addEventListener('keyup', e => { this.keys[e.code] = false; }); addEventListener('blur', () => { this.keys = {}; }); addEventListener('pointerdown', () => SFX.resume()); addEventListener('keydown', () => SFX.resume());
    const pad = $('pad'), st = $('stick'), R = 56; let id = null, ox = 0, oy = 0;
    const end = e => { if (e.pointerId !== id) return; id = null; this.axis = null; st.classList.add('hidden'); };
    pad.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !this.touch || id !== null) return; SFX.resume(); id = e.pointerId; ox = e.clientX; oy = e.clientY; try { pad.setPointerCapture(id); } catch (_) {} st.classList.remove('hidden'); st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.firstElementChild.style.transform = ''; });
    pad.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; this.axis = l > 8 ? { x: x / R, y: y / R } : null; st.firstElementChild.style.transform = `translate(${x}px,${y}px)`; });
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('contextmenu', e => e.preventDefault());
  },

  /* ---------- what the player can do ---------- */
  jump() { if (this.state !== 'play' || this.down > 0 || this.book || !this.ground) return; this.vy = JUMP.up; this.ground = false; SFX.jump(); },
  act() {
    if (this.state !== 'play' || this.down > 0 || this.book) return;
    if (this.carry) { const e = this.carry; this.carry = null; e.tag.s.visible = true; Eggs.put(e, this.pos.x + Math.sin(this.face) * 1.4, this.pos.z + Math.cos(this.face) * 1.4); Guard.lose(e); SFX.put(); return; }
    const e = Eggs.near(this.pos); if (!e) return;
    if (Guard.busy) { SFX.no(); return this.say(`${J(ZONE.guard, '이', '가')} 둥지에 돌아갈 때까지 훔칠 수 없다`, 1.6); }
    if (Save.free() < 0) return this.read();
    this.carry = e; e.state = 'held'; e.tag.s.position.y = e.h * 0.5; Eggs.mark(e); SFX.lift(e.size); Guard.alarm(e); this.say('들켰다! 뛰어!', 1.5, true);
  },
  caught() {
    const e = this.carry; if (!e) return; this.carry = null; this.down = 1.9; this.hero.move('fall', 1.2); Guard.grab(e); this.shake = 0.9; SFX.caught(); Bits.puff(this.pos.x, 1, this.pos.z, 0xffffff, 14); this.say('잡혔다! 알을 뺏겼다', 2, true); this.lost = (this.lost || 0) + 1;
  },
  bank() {
    const e = this.carry, d = Save.d; this.carry = null; Guard.lose(null); d.stolen++; d.best = Math.max(d.best, e.size); SFX.safe(e.size); Bits.burst(this.pos.x, 3, this.pos.z, [0xffd84a, 0xffffff, 0x2fd07a]);
    const i = Save.free(); if (i < 0) { d.money += Rules.eggPrice(e); Eggs.remove(e); return Save.keep(); }
    Eggs.nest(e, i, Rules.hatch(e.size), e.g.position.clone()); this.say(`성공! 크기 ${e.size.toLocaleString()} 알 · 부화까지 ${Rules.clock(e.left)}`, 2.5); Save.keep();
  },
  found(n, p) {
    const d = Save.d, pay = `1초에 ${Rules.won(Rules.income(p))}원`; if (d.dex.includes(n.id)) return this.say(`${n.name} 부화! ${pay}`, 2.5);
    d.dex.push(n.id); const Z = n.zone, k = have(d, Z); if (k < 8) return this.say(`새 동물 ${n.name}! ${Z.name} 도감 ${k}/8 · ${pay}`, 3.5);
    this.tab = Z.i; this.fresh = true; this.say(`${Z.name} 도감 완성! ${J(Z.guard, '을', '를')} 데리고 다닐 수 있다`, 6); SFX.win(); Bits.burst(this.pos.x, 4, this.pos.z, [0xffd84a, 0xff8fb8, 0x7fe0c0, 0xffffff], 80);
  },

  /* ---------- the book: my pets on top, the eight animals of one zone below, a tab for every zone ---------- */
  read() {
    if (this.state !== 'play') return; if (this.carry) return this.say('알을 들고는 볼 수 없다', 1.2); if (!this.book) $('say').classList.remove('on'); const opening = !this.book; if (!this.book) { SFX.page(); if (!this.fresh) this.tab = World.cur; } this.fresh = false; this.book = true; this.keys = {}; this.axis = null; const d = Save.d, won = Rules.won, Z = ZONES[this.tab || 0], got = have(d, Z), all = got === 8, on = d.buddy === Z.id;
    $('tabs').innerHTML = ZONES.map((z, i) => `<button data-tab="${i}" class="${z === Z ? 'on' : ''}${have(d, z) === 8 ? ' full' : ''}">${z.name}<small>${have(d, z)}/8</small></button>`).join('');
    $('mine').innerHTML = d.pets.map((p, i) => {
      const e = Eggs.list.find(o => o.state === 'hatch' && o.slot === i), row = (pic, a, b, price) => `<li>${pic}<div><b>${a}</b><small>${b}</small></div>${price ? `<button data-sell="${i}" data-price="${won(price)}">팔기<em>${won(price)}원</em></button>` : ''}</li>`;
      if (p) { const n = PET(p.kind); return row(`<img src="${Pets.photo(p.kind)}" alt="">`, `${n.name} <i style="color:${n.c}">${n.grade}</i>`, `크기 ${p.size.toLocaleString()} · 1초 +${won(Rules.income(p))}원`, Rules.price(p)); }
      if (e) return row(`<s style="background:#${Rules.shell(e.size).c.toString(16)}"></s>`, `알 ${e.size.toLocaleString()}`, `부화까지 <span data-left="${i}">${Rules.clock(Math.max(0, e.left))}</span>`, Rules.eggPrice(e)); return row('<s class="no"></s>', '빈 자리', '알을 훔쳐 오면 채워진다');
    }).join('');
    $('dex').innerHTML = Z.pets.map(n => { const on = d.dex.includes(n.id); return `<li class="${on ? 'on' : ''}" style="--c:${n.c}"><img src="${Pets.photo(n.id)}" alt=""><b>${on ? n.name : '???'}</b><small>${n.grade}</small></li>`; }).join('');
    $('mission').innerHTML = `<img class="${all ? '' : 'dark'}" src="${Pets.photo(Z.id)}" alt=""><div><b>${all ? '도감 완성!' : `미션: ${Z.name} 동물 8마리 모으기`}</b><small>${all ? `이제 ${J(Z.guard, '이', '가')} 내 펫이다. 달릴 때 따라다닌다` : `모두 모으면 ${J(Z.guard, '을', '를')} 데리고 다닐 수 있다`}</small><p><i style="width:${got / 8 * 100}%"></i><span>${got} / 8</span></p></div>${all ? `<button id="buddy" class="${on ? 'on' : ''}">${on ? '쉬게 하기' : '데리고 다니기'}</button>` : ''}`;
    $('book').classList.remove('hidden'); if (opening) for (const e of [$('book'), ...$('book').querySelectorAll('*')]) if (e.scrollTop) e.scrollTop = 0;
  },
  shut() { if (this.book) SFX.page(); this.book = false; $('book').classList.add('hidden'); },

  /* ---------- from zone to zone ---------- */
  // the whole road slides so that the zone you are in lies at the origin; `walk` keeps you exactly where you stood
  travel(i, walk) {
    const from = World.cur; if (i === from) return; if (Guard.egg) Guard.home(); const was = Guard.state; Guard.reset(); void was; const s = (i - from) * LANE.pitch; World.place(i); Guard.wake(i); this.reached = Math.max(this.reached, i);
    if (walk) { this.pos.z += s; this.cam.pz += s; Buddy.pos.z += s; } else { this.pos.set(0, 0, 6); this.y = this.vy = 0; this.face = Math.PI; this.cam.on = 0; Buddy.pos.set(-1.8, 0, 7.6); World.air(1); }
    Eggs.move(from, i); World.shut(!this.open); Music.play(ZONE.id); if (this.state === 'play') { SFX.gate(); this.say(`${i + 1}구역 ${ZONE.name} · ${ZONE.guard} 속도 ${ZONE.need.toLocaleString()}`, 3); }
  },
  map() {
    if (this.state !== 'play' || this.down > 0) return; if (this.carry) return this.say('알을 들고는 이동할 수 없다', 1.2); if (this.book) this.shut(); SFX.page(); this.maps = true; this.keys = {}; this.axis = null; $('say').classList.remove('on'); const d = Save.d;
    $('zones').innerHTML = ZONES.map((z, i) => { const on = Rules.open(i, d), here = i === World.cur; return `<li><button data-zone="${i}" class="${on ? '' : 'no'}${here ? ' here' : ''}"><img src="${Pets.photo(z.id)}" alt=""><b>${i + 1}구역 ${z.name}</b><small>${on ? `수호자 속도 ${z.need.toLocaleString()} · 돈 ${z.pay.toLocaleString()}배` : `속도 ${ZONES[i - 1].need.toLocaleString()}부터 열림`}</small><em>${here ? '지금 여기' : on ? `도감 ${have(d, z)}/8` : '잠김'}</em></button></li>`; }).join(''); $('map').classList.remove('hidden');
  },
  unmap() { this.maps = false; $('map').classList.add('hidden'); },
  jumpTo(i) { if (!Rules.open(i, Save.d)) return SFX.no(); this.unmap(); if (i !== World.cur) this.travel(i); else { this.pos.set(0, 0, 6); this.cam.on = 0; } },
  // first press asks, second press sells
  sell(i, b) {
    if (!b.classList.contains('sure')) { for (const o of $('mine').querySelectorAll('.sure')) { o.classList.remove('sure'); o.firstChild.textContent = '팔기'; } b.classList.add('sure'); b.firstChild.textContent = '정말 팔기'; return; }
    const d = Save.d, p = d.pets[i], e = Eggs.list.find(o => o.state === 'hatch' && o.slot === i); if (!p && !e) return; const c = p ? Rules.price(p) : Rules.eggPrice(e); d.money += c; if (p) { d.pets[i] = null; Pets.take(i); } else Eggs.remove(e);
    SFX.sell(); Save.keep(); this.read();
  },
  tame() { const d = Save.d, Z = ZONES[this.tab]; if (have(d, Z) < 8) return; d.buddy = d.buddy === Z.id ? null : Z.id; Buddy.show(); if (d.buddy) SFX.cry(Z.id); Save.keep(); this.read(); },
  buySpeed() { const d = Save.d, c = Rules.speedCost(d.speed); if (d.speed >= SPEED.max || d.money < c) return SFX.no(); d.money -= c; const v0 = d.speed; d.speed = Rules.faster(v0); SFX.faster(); Eggs.markAll(); Save.keep(); const Z = ZONES.find(z => v0 < z.need && d.speed >= z.need); if (Z) { World.doors(d); this.say(Z.i < 5 ? `${Z.guard}보다 빠르다! ${Z.i + 2}구역 ${ZONES[Z.i + 1].name} 열림` : `${Z.guard}보다 빠르다! 이제 아무도 못 잡는다`, 4); SFX.win(); Bits.burst(this.pos.x, 4, this.pos.z, [0xffd84a, 0xff8fb8, 0x7fe0c0, 0xffffff], 60); } },
  buySlot() { const d = Save.d, c = Rules.slotCost(d.slots); if (d.slots >= SLOT.max || d.money < c) return SFX.no(); d.money -= c; d.slots++; d.pets.push(null); World.setSlots(d.slots); SFX.levelup(); Save.keep(); },

  /* ---------- the five-minute door ---------- */
  door(dt) {
    const T = TIME.open + TIME.rest; this.clock += dt; const t = this.clock % T, open = t < TIME.open; this.left = open ? TIME.open - t : T - t;
    if (open && this.left <= 10 && Math.ceil(this.left) !== this._tick) { this._tick = Math.ceil(this.left); SFX.tick(); if (this._tick === 10) this.say('10초 뒤 문이 닫힌다!', 2, true); }
    if (open === this.open) { if (open) { this.refill += dt; if (this.refill > TIME.refill) { this.refill = 0; if (Eggs.list.filter(e => e.state === 'field').length < ZONE.eggs) Eggs.grow(true); } } return; }
    this.open = open; World.shut(!open); Music.calm(!open); SFX.gate();
    if (!open) { if (this.carry) { this.carry = null; } Eggs.clear(); Eggs.clearAway(); if (Guard.egg) Guard.egg = null; Guard.reset(); this.down = 0; if (this.hero.dead) this.hero.revive(); if (this.pos.z < 0.6) this.pos.set(U.clamp(this.pos.x, -10, 10), 0, 5); this.say('문이 닫혔다. 1분 쉬는 시간', 3); }
    else { this.refill = 0; Eggs.fill(true); this.say('문이 열렸다! 새 알이 나왔다', 3); SFX.levelup(); }
  },

  step(dt) { if (this.paused) return;
    this.time += dt; const d = Save.d; if (!this.hero) return;
    d.money += Save.perSec * dt; Buddy.update(dt); Pets.update(dt); Bits.update(dt); Eggs.update(dt);
    if (this.began) this.door(dt); World.air(1 - Math.pow(0.12, dt)); if (this.photos && this.photos.length && !this.carry && (this.snapT = (this.snapT || 0) - dt) < 0) { this.snapT = 0.12; Pets.photo(this.photos.shift()); }
    const P = this.pos; let x = 0, z = 0;
    if (this.state === 'play' && this.down <= 0 && !this.book && !this.maps) { const k = this.keys; x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); z = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0); if (this.axis) { x = this.axis.x; z = this.axis.y; } }
    const l = Math.hypot(x, z), v = Rules.pace(d.speed) * Math.min(1, l) * (this.carry ? Rules.carry(this.carry.size) : 1); this.moving = l > 0.1 ? v : 0;
    if (this.down > 0) { this.down -= dt; if (this.down <= 0) this.hero.revive(); }
    else if (l > 0.1) { P.x += x / l * v * dt; P.z += z / l * v * dt; this.face = U.approachAngle(this.face, Math.atan2(x, z), 1 - Math.pow(0.00001, dt)); if (this.ground && (this.stepT = (this.stepT || 0) - v * dt) < 0) { this.stepT = 2.3; SFX.foot(ZONE.id); } this.hero.base('run', 0.14, this.ground ? U.clamp(v / 7.5, 0.8, 2) : 0.3); } else this.hero.base('idle', 0.18);
    const most = Rules.pace(d.speed) * dt + 0.2; if (!this.ground || this.y > 0) { this.vy -= JUMP.fall * dt; this.y += this.vy * dt; const f = World.floor(P, this.y); if (this.y <= f && this.vy <= 0) { if (!this.ground && this.vy < -5) { SFX.land(); Bits.puff(P.x, f + 0.1, P.z, 0xe9cf9a, 4); } this.y = f; this.vy = 0; this.ground = true; } else this.ground = false; } else this.ground = true;
    for (const e of Eggs.list) if (e.state === 'field' && !e.fall && this.y < e.h * 0.8) { const dx = P.x - e.x, dz = P.z - e.z, q = Math.hypot(dx, dz), m = e.h * 0.36 + 0.55; if (q < m && q > 0.001) { const h = Math.min(m - q, most); P.x += dx / q * h; P.z += dz / q * h; } }
    World.hold(P, 0.7, !this.open, this.y, most, this.open && !this.carry && World.cur < 5 && Rules.open(World.cur + 1, d)); if (this.state === 'menu') { this.face = 0; }
    if (this.state === 'play' && !this.carry) { if (P.z < -LANE.len - 7) this.travel(World.cur + 1, true); else if (World.cur && P.z > LANE.pitch - LANE.len - 6.5) this.travel(World.cur - 1, true); }
    const g = this.hero.group; g.position.set(P.x, this.y, P.z); g.rotation.y = this.face; this.hero.update(dt); if (this.carry) this.hero.lift(1);
    if (this.state === 'play') Guard.update(dt); else { Guard.g.position.set(3.4, 0, -9 + Math.sin(this.time * 1.4) * 0.3); Guard.g.rotation.y = -0.22; Guard.body.position.y = Math.abs(Math.sin(this.time * 2)) * 0.12; Guard.body.rotation.set(0, 0, 0); Guard.feet.forEach(f => { f.visible = true; f.position.y = 0; }); }
    if (this.carry) { const e = this.carry; e.x = P.x; e.z = P.z; e.g.position.set(P.x, this.y + 2.6 + Math.abs(Math.sin(this.time * 11)) * (l > 0.1 ? 0.16 : 0), P.z); e.g.rotation.z = Math.sin(this.time * 11) * (l > 0.1 ? 0.07 : 0); if (P.z >= 0) this.bank(); }
    for (const e of Eggs.list.slice()) if (e.state === 'hatch') {
      const s = World.nests[e.slot], k = Math.min(1, e.t / 0.8); e.g.position.set(U.lerp(e.from.x, s.x, k), U.lerp(e.from.y, 0.2, k) + Math.sin(k * Math.PI) * 5, U.lerp(e.from.z, s.z, k)); e.left -= dt; e.m.rotation.z = k < 1 ? 0 : Math.sin(e.t * 30) * 0.18 * U.clamp(1 - e.left / 8, 0.02, 1); e.tag.set(Rules.clock(Math.max(0, e.left)), '#ffffff', '#6f7fd8');
      if (e.left <= 0 && this.state === 'play') { const p = { kind: e.kind, size: e.size }, n = PET(p.kind); d.pets[e.slot] = p; Pets.put(e.slot, p); if (!World.cur) Bits.burst(s.x, 2, s.z, [0xffffff, 0xffe08a, Rules.shell(e.size).c]); SFX.hatch(GRADES.findIndex(g => g.grade === n.grade)); Eggs.remove(e); this.found(n, p); Save.keep(); if (this.book) this.read(); }
    }
    this.saveT = (this.saveT || 0) + dt; if (this.saveT > 5) { this.saveT = 0; Save.keep(); }
    if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) $('say').classList.remove('on'); }
    this.look(dt); this.hud();
  },

  // stays behind the base looking up the lane; while carrying it pulls back so the pigeon behind you stays in view
  look(dt) {
    const c = this.cam, P = this.pos, up = innerWidth < innerHeight, menu = this.state === 'menu', run = !!this.carry;
    const y = menu ? 4.2 : (up ? 21 : 15.5) + (run ? 2.5 : 0), z = menu ? 9.5 : (up ? 17 : 16.5) + (run ? 3.5 : 0), a = menu ? 0 : run ? 1.2 : -7, q = menu ? 0.0001 : 0.03;
    if (!c.on || menu !== c.menu) { Object.assign(c, { y, z, a, x: P.x, pz: P.z, on: 1, menu }); }
    c.y = U.damp(c.y, y, q, dt); c.z = U.damp(c.z, z, q, dt); c.a = U.damp(c.a, a, q, dt); c.x = U.damp(c.x, P.x * 0.9, 0.0002, dt); c.pz = U.damp(c.pz, P.z, 0.00002, dt); this.shake = U.damp(this.shake, 0, 0.02, dt);
    const s = this.shake, side = menu && !up ? -3.4 : 0, low = menu && up ? 2.6 : 0; this.camera.position.set(c.x + side + U.rand(-s, s), c.y + U.rand(-s, s), c.pz + c.z); this.camera.lookAt(c.x + side, menu ? 1.9 + low * 0 - (up ? 1.7 : 0) : 1.5, c.pz + c.a);
    this.sun.target.position.set(c.x, 0, c.pz - 8); this.sun.position.set(c.x + 26, 48, c.pz + 20);
  },

  hud() {
    const d = Save.d, t = (id, s) => { const e = $(id); if (e._t !== s) { e._t = s; e.textContent = s; } }, cls = (id, c, on) => $(id).classList.toggle(c, !!on);
    if (this.state !== 'play') return;
    t('money', Rules.won(d.money)); t('rate', `1초에 +${Rules.won(Save.perSec)}`); t('timer', U.fmtTime(Math.ceil(this.left)).slice(1)); t('door', this.open ? '문 닫힐 때까지' : '새 알까지'); cls('clock', 'shut', !this.open); cls('clock', 'soon', this.open && this.left <= 10);
    const top = d.speed >= SPEED.max, sc = Rules.speedCost(d.speed), full = d.slots >= SLOT.max, rc = Rules.slotCost(d.slots);
    t('fast-n', `속도 ${d.speed.toLocaleString()}`); t('fast-c', top ? '최고' : Rules.won(sc) + '원'); cls('fast', 'can', !top && d.money >= sc); t('room-n', `펫 자리 ${d.slots}`); t('room-c', full ? '최대' : Rules.won(rc) + '원'); cls('room', 'can', !full && d.money >= rc);
    const Z = ZONES.find(z => d.speed < z.need), low = Z && Z.i ? ZONES[Z.i - 1].need : SPEED.start, g = Z ? U.clamp(Math.log(d.speed / low) / Math.log(Z.need / low), 0, 1) : 1; $('goalfill').style.width = g * 100 + '%'; t('goaltext', !Z ? '모든 수호자보다 빠르다!' : Z.i < 5 ? `${Z.i + 2}구역까지 속도 ${d.speed.toLocaleString()} / ${Z.need.toLocaleString()}` : `꼬마 용까지 속도 ${d.speed.toLocaleString()} / ${Z.need.toLocaleString()}`);
    t('go-n', `${World.cur + 1}구역 ${ZONE.name}`); cls('go', 'hidden', this.carry); cls('go', 'can', !this.carry && Z && Z.i > this.reached);
    const e = this.carry ? null : Eggs.near(this.pos), ok = this.down <= 0 && (this.carry || e); cls('act', 'hidden', !ok); if (ok) t('act-n', this.carry ? '내려놓기' : Guard.busy ? '훔치기 금지' : Save.free() < 0 ? '자리가 꽉 찼다 · 펫 팔기' : `크기 ${e.size.toLocaleString()} 알 들기`); cls('act', 'let', this.carry || Guard.busy); cls('lock', 'hidden', !Guard.busy); if (Guard.busy) t('lock', `훔치기 금지 · ${J(ZONE.guard, '이', '가')} 돌아가는 중 ${Math.ceil(Guard.back)}초`);
    t('dexb-n', `펫·도감 ${have(d, ZONE)}/8`); cls('dexb', 'can', this.fresh); Music.heat(this.carry ? 1 : 0); if (this.book) for (const q of document.querySelectorAll('[data-left]')) { const o = Eggs.list.find(o => o.state === 'hatch' && o.slot === +q.dataset.left), s = o ? Rules.clock(Math.max(0, o.left)) : ''; if (q.textContent !== s) q.textContent = s; }
    const ch = this.carry && Guard.state !== 'nest'; cls('chase', 'hidden', !ch); if (ch) { const f = v => U.clamp(100 + v / ZONE.len * 100, 0, 100) + '%'; $('c-me').style.left = f(this.pos.z); $('c-it').style.left = f(Guard.pos.z); }
  },
  draw() { this.renderer.render(this.scene, this.camera); }
};
window.Game = Game; window.Save = Save; window.Eggs = Eggs; window.Guard = Guard; window.Rules = Rules; window.Buddy = Buddy; window.World = World; window.Pets = Pets;
Game.boot().catch(e => { console.error(e); $('loading').textContent = '불러오지 못했습니다. 새로고침해 주세요.'; });
