/* ============================================================
   MEGABONK — DOM / HUD
   ============================================================ */
'use strict';

const UI = {
  el: {},
  _lastLoadoutKey: '',

  init() {
    const id = s => document.getElementById(s);
    this.el = {
      hud: id('hud'), menu: id('menu'), levelup: id('levelup'), pause: id('pause'),
      gameover: id('gameover'), loading: id('loading'),
      xpfill: id('xpfill'), lvl: id('lvl'), clock: id('clock'),
      kills: id('c-kills'), gold: id('c-gold'), wave: id('c-wave'),
      hpfill: id('hpfill'), hptext: id('hptext'), loadout: id('loadout'),
      dashfill: id('dashfill'),
      bosswrap: id('bosswrap'), bossname: id('bossname'), bossfill: id('bossfill'), bossface: id('bossface'), bossmove: id('bossmove'), bossshield: id('bossshield'),
      toasts: id('toasts'), cards: id('cards'), luLvl: id('lu-lvl'),
      rerollBtn: id('rerollbtn'), rerolls: id('rerolls'),
      chars: id('chars'), kit: id('kit'), diffs: id('diffs'), playbtn: id('playbtn'),
      statlist: id('statlist'), goStats: id('go-stats'), goTitle: id('go-title'),
      bestline: id('bestline'), skinbtn: id('skinbtn'), coins: id('coins'), goCoins: id('go-coins')
    };

    this._buildCharPicker(); this._buildKit(Game.selectedChar); this._buildDiffs();

    document.querySelectorAll('[data-gfx] .gfx-opt').forEach(el => {
      el.onclick = () => {
        Game._qualityLocked = true;      // an explicit choice wins over auto-tuning
        Game.setQuality(el.dataset.q);
        SFX.resume(); SFX.tone(760, 0.05, 'square', 0.1);
      };
    });
    this.syncQuality();

    this.el.playbtn.onclick = () => { TouchCtl.fullscreen(); Game.start(); };
    document.getElementById('resumebtn').onclick = () => Game.togglePause();
    document.getElementById('pausebtn').onclick = e => { e.currentTarget.blur(); if (Game.state === 'playing') Game.togglePause(); };
    document.getElementById('quitbtn').onclick = () => Game.quitToMenu();
    document.getElementById('againbtn').onclick = () => Game.toMenuFromGameOver();
    this.el.rerollBtn.onclick = () => Game.reroll();

    this.el.skinbtn.onclick = () => { SFX.resume(); SFX.tone(700, 0.06, 'square', 0.12); this.shop = !this.shop; this.tryOn = null; this._buildKit(Game.selectedChar); this._dress(); };

    this.showBest(); this.showCoins();
    this.el.viewbtn = id('viewbtn'); this.el.viewbtn.onclick = () => { this.el.viewbtn.blur(); if (Game.state === 'playing') Game.setView(!Game.camFixed); }; this.syncView();
  },
  syncView() { const b = this.el.viewbtn; b.classList.toggle('free', !Game.camFixed); b.lastChild.textContent = Game.camFixed ? '시야 고정' : '시야 자유'; document.body.classList.toggle('fixview', Game.camFixed); },

  shop: false, tryOn: null,      // shop: the sheet on the right shows skins; tryOn: skin worn only as a preview
  showCoins() { this.el.menu.classList.toggle('shop', this.shop); this.el.coins.textContent = Wallet.coins.toLocaleString('ko-KR'); this.el.skinbtn.classList.toggle('sel', this.shop); },

  // put the chosen skin on the hero standing in the menu
  _dress() {
    const c = CHARACTERS[Game.selectedChar]; if (Game.state !== 'menu' || !Player.hero || Player.char.id !== c.id) return;
    const s = Skins.get(c.id, this.tryOn || Wallet.worn(c.id)), suit = s.suit ? s.id : '';
    if (suit === Player.hero.suit) return Player.hero.wear(s);
    if (!suit || Heroes.cache[suit]) { Player.init(Game.scene, Player.char, s.id); Player.hero.base('idle', 0); return; }
    Heroes.load(suit).then(() => { if (Game.state === 'menu') { this._buildKit(Game.selectedChar); this._dress(); } }, () => { if (this.tryOn === suit) this.tryOn = null; if (Game.state === 'menu') this._buildKit(Game.selectedChar); });
    this._buildKit(Game.selectedChar);
  },

  _buildShop(c) {
    const worn = Wallet.worn(c.id), on = this.tryOn || worn, pick = Skins.get(c.id, on), have = Wallet.coins, own = Wallet.owns(c.id, on), lack = pick.price - have;
    this.el.kit.innerHTML = `<div class="kh"><b>${c.name}</b><em>옷장</em><button type="button" class="back">능력 보기</button></div>
      <div class="skins">${Skins.of(c.id).map(s => `<button type="button" class="skin${s.id === on ? ' sel' : ''}" data-s="${s.id}"><span class="dots">${s.dots.map(d => `<i style="background:${d}"></i>`).join('')}</span><b>${s.name}</b><small>${s.id === worn ? '입는 중' : Wallet.owns(c.id, s.id) ? '있음' : '◉ ' + s.price.toLocaleString('ko-KR')}</small></button>`).join('')}</div>
      <div class="kt">코스튬 <b>한 번 사면 8명 모두</b></div><div class="skins suits">${COSTUMES.map(s => `<button type="button" class="skin${s.id === on ? ' sel' : ''}" data-s="${s.id}"><img src="assets/ui/${s.id}.png" alt=""><span><b>${s.name}</b><small>${Heroes.wait[s.id] && !Heroes.cache[s.id] ? '불러오는 중' : s.id === worn ? '입는 중' : Wallet.owns(c.id, s.id) ? '있음' : '◉ ' + s.price.toLocaleString('ko-KR')}</small></span></button>`).join('')}</div>
      <button type="button" class="buy${own ? ' done' : lack > 0 ? ' lack' : ''}">${own ? '입었어요' : lack > 0 ? `코인 ${lack.toLocaleString('ko-KR')}개 더 필요해요` : `◉ ${pick.price.toLocaleString('ko-KR')}에 사서 입기`}</button>
      <p class="note">1초 버틸 때마다 코인 1개. 코인과 옷은 지금 쓰는 브라우저에만 저장돼요. ${/iPhone|iPad/.test(navigator.userAgent) && !TouchCtl.isApp() ? '아이폰은 7일 동안 안 열면 지워질 수 있어요.' : '방문 기록을 지우면 사라져요.'}</p>`;
    this.el.kit.querySelector('.back').onclick = () => this.el.skinbtn.onclick();
    this.el.kit.querySelectorAll('.skin').forEach(b => b.onclick = () => {
      SFX.resume(); SFX.tone(760, 0.05, 'square', 0.1); const s = b.dataset.s;
      if (Wallet.owns(c.id, s)) { Wallet.wear(c.id, s); this.tryOn = null; } else this.tryOn = s;
      this._buildKit(Game.selectedChar); this._dress();
    });
    this.el.kit.querySelector('.buy').onclick = () => {
      if (own || !Wallet.buy(c.id, on)) return this._buildKit(Game.selectedChar);
      SFX.chest(); this.tryOn = null; this._buildKit(Game.selectedChar); this._dress();
    };
  },

  syncQuality() {
    document.querySelectorAll('[data-gfx] .gfx-opt').forEach(el => {
      el.classList.toggle('sel', el.dataset.q === GFX.tier);
    });
  },

  showBest() {
    const best = U.store('best_' + Game.diffId);
    this.el.bestline.textContent = best && best.time ? `최고 기록 (${DIFFS[Game.diffId].name}): ${best.who || ''} ${U.fmtTime(best.time)} · ${best.kills}명` : '';
  },

  _buildCharPicker() {
    const box = this.el.chars; box.innerHTML = '';
    for (const team in TEAMS) {
      const row = document.createElement('div'); row.className = 'team ' + team;
      row.innerHTML = `<div class="tn">${TEAMS[team]}</div>`;
      CHARACTERS.forEach((c, i) => {
        if (c.team !== team) return;
        const d = document.createElement('button');
        d.className = 'char' + (i === Game.selectedChar ? ' sel' : ''); d.dataset.i = i;
        d.innerHTML = `<img src="assets/ui/${c.id}.png" alt=""><span class="nm">${c.name}</span>`;
        d.onclick = () => { SFX.resume(); SFX.tone(700, 0.06, 'square', 0.12); Game.pickChar(i); };
        row.appendChild(d);
      });
      box.appendChild(row);
    }
  },

  _buildKit(i) {
    const c = CHARACTERS[i], bar = (n, v) => `<div class="bar"><span>${n}</span><i>${'<b></b>'.repeat(v)}${'<u></u>'.repeat(5 - v)}</i></div>`;
    this.el.kit.className = c.team; this.showCoins();
    if (this.shop) return this._buildShop(c);
    this.el.kit.innerHTML = `<div class="kh"><b>${c.name}</b><em>${c.role}</em><span class="hd">다루기 ${['쉬움', '보통', '어려움'][c.hard - 1]}</span></div><p>${c.tip}</p>
      <div class="bars">${bar('체력', c.bars[0])}${bar('속도', c.bars[1])}${bar('한 방', c.bars[2])}${bar('거리', c.bars[3])}</div>
      <div class="kt">기본 공격</div>${this._skillRow(WEAPONS[c.kit[0]])}
      <div class="kt">전용 스킬 <b>3개 중 ${c.slots}개</b>까지</div>${c.kit.slice(1).map(k => this._skillRow(WEAPONS[k])).join('')}`;
  },
  _skillRow(d) { return `<div class="sk"><span class="ic">${d.icon}</span><div><b>${d.name}</b><small>${d.desc}</small></div></div>`; },

  _buildDiffs() {
    this.el.diffs.innerHTML = '';
    for (const id in DIFFS) {
      const b = document.createElement('button'); b.className = 'diff' + (Game.diffId === id ? ' sel' : ''); b.dataset.d = id; b.innerHTML = `${DIFFS[id].name}<small>${DIFFS[id].note}</small>`;
      b.onclick = () => { SFX.resume(); SFX.tone(620, 0.06, 'square', 0.12); Game.setDiff(id); }; this.el.diffs.appendChild(b);
    }
  },
  markDiff(id) { this.el.diffs.querySelectorAll('.diff').forEach(n => n.classList.toggle('sel', n.dataset.d === id)); this.showBest(); },

  markChar(i, loading) {
    this.tryOn = null;
    this._buildKit(i);
    this.el.chars.querySelectorAll('.char').forEach(n => { n.classList.toggle('sel', +n.dataset.i === i); n.classList.toggle('load', loading && +n.dataset.i === i); });
  },

  show(name) {
    ['menu', 'levelup', 'pause', 'gameover', 'loading'].forEach(k => {
      this.el[k].classList.toggle('hidden', k !== name);
    });
    this.el.hud.classList.toggle('hidden', name === 'menu' || name === 'loading');
  },

  hideOverlays() {
    ['menu', 'levelup', 'pause', 'gameover', 'loading'].forEach(k => this.el[k].classList.add('hidden'));
    this.el.hud.classList.remove('hidden');
  },

  toast(text, color = '#ffffff') {
    const d = document.createElement('div');
    d.className = 'toast';
    d.style.color = color;
    d.textContent = text;
    this.el.toasts.appendChild(d);
    setTimeout(() => d.remove(), 1700);
    while (this.el.toasts.children.length > 5) this.el.toasts.firstChild.remove();
  },

  updateHud() {
    const p = Player;
    const hpPct = U.clamp(p.hp / p.stats.maxHp, 0, 1) * 100;
    this.el.hpfill.style.width = hpPct + '%';
    this.el.hptext.textContent = Math.ceil(Math.max(0, p.hp)) + ' / ' + Math.round(p.stats.maxHp);

    this.el.xpfill.style.width = U.clamp(p.xp / p.xpNext, 0, 1) * 100 + '%';
    this.el.lvl.textContent = 'LV ' + p.level;
    this.el.clock.textContent = U.fmtTime(Game.time);
    this.el.kills.textContent = '☠ ' + p.kills;
    this.el.gold.textContent = '◉ ' + Wallet.run().all;
    this.el.wave.textContent = Game.diff.name + ' · ' + U.fmtTime(Math.max(0, Game.RUN_LENGTH - Game.time)) + ' 남음';

    const dashPct = p.dashStock > 0
      ? 100
      : U.clamp(1 - p.dashCdLeft / p.stats.dashCd, 0, 1) * 100;
    this.el.dashfill.style.width = dashPct + '%';
    this.el.dashfill.style.background = p.dashStock > 0 ? '#3dd6ff' : '#66607a';

    if (Enemies.boss) {
      this.el.bossfill.style.width = U.clamp(Enemies.boss.hp / Enemies.boss.maxHp, 0, 1) * 100 + '%';
    }

    this.renderLoadout();
  },

  renderLoadout() {
    const parts = [];
    for (const w of Weapons.owned) parts.push('w' + w.id + w.level);
    for (const k in Upgrades.levels) parts.push('p' + k + Upgrades.levels[k]);
    const key = parts.join('|');
    if (key === this._lastLoadoutKey) return;
    this._lastLoadoutKey = key;

    // own skills first with their empty slots, then the shared passives
    const slot = (d, lv, cls = '') => `<div class="slot ${cls}${lv >= d.max ? ' maxed' : ''}" title="${d.name}">${d.icon}<span class="lv">${lv}</span></div>`;
    let html = '';
    for (const w of Weapons.owned) html += slot(w.def, w.level, w.def.basic ? 'basic' : '');
    html += '<div class="slot empty"></div>'.repeat(Math.max(0, Upgrades.skillSlots() - Upgrades.skillsOwned()));
    for (const k in Upgrades.levels) html += slot(PASSIVES[k], Upgrades.levels[k], 'passive');
    this.el.loadout.innerHTML = html;
  },

  showLevelUp(picks, onPick, rerollsLeft) {
    this.el.luLvl.textContent = Player.level;
    this.el.cards.innerHTML = '';
    picks.forEach(c => {
      const d = document.createElement('div');
      d.className = 'card ' + (c.rarity || '');
      const lvlText = c.kind === 'bonus' ? '' :
        (c.level === 0 ? '새로 배움' : c.level + '단계 → ' + (c.level + 1) + '단계');
      d.innerHTML =
        `<div class="ico">${c.icon}</div>` +
        `<div class="tag">${c.tag}</div>` +
        `<div class="nm">${c.name}</div>` +
        `<div class="ds">${c.desc}</div>` +
        `<div class="lvpill">${lvlText}</div>`;
      d.onclick = () => onPick(c);
      this.el.cards.appendChild(d);
    });

    this.el.rerolls.textContent = rerollsLeft;
    this.el.rerollBtn.classList.toggle('off', rerollsLeft <= 0);

    this.el.levelup.classList.remove('hidden');
    this.el.hud.classList.remove('hidden');
  },

  hideLevelUp() { this.el.levelup.classList.add('hidden'); },

  showBoss(name, id) {
    this.el.bossface.src = 'assets/ui/' + id + '.png'; this.el.bossmove.textContent = ''; this.bossShield(0);
    this.el.bossname.textContent = name;
    this.el.bossfill.style.width = '100%';
    this.el.bosswrap.classList.remove('hidden');
  },
  bossMove(name) { const m = this.el.bossmove; m.textContent = name; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); },
  bossShield(k) { if (this._bs !== k) { this._bs = k; this.el.bossshield.style.width = k * 100 + '%'; } },
  hideBoss() { this.el.bosswrap.classList.add('hidden'); },

  showPause() {
    const rows = Upgrades.statRows();
    this.el.statlist.innerHTML = rows.map(r => `<div>${r[0]} <b>${r[1]}</b></div>`).join('');
    this.el.pause.classList.remove('hidden');
  },
  hidePause() { this.el.pause.classList.add('hidden'); },

  showGameOver(win) {
    this.el.goTitle.textContent = win ? Player.char.name + ' 승리!' : '쓰러졌다…';
    this.el.goTitle.classList.toggle('win', !!win);
    this.el.goStats.innerHTML =
      `버틴 시간 <b>${U.fmtTime(Game.time)}</b><br>` +
      `레벨 <b>${Player.level}</b><br>` +
      `쓰러뜨린 수 <b>${Player.kills}</b><br>` +
      `준 데미지 <b>${U.fmtNum(Player.damageDealt)}</b>`;
    const r = Wallet.run();
    this.el.goCoins.innerHTML = `<b>◉ +${r.all.toLocaleString('ko-KR')}</b><small>버틴 시간 ${r.time} · 주운 코인 ${r.found}${r.win ? ' · 승리 ' + r.win : ''}${r.bonus ? ' · ' + Game.diff.name + ' 보너스 ' + r.bonus : ''}</small><small>모은 코인 ◉ ${Wallet.coins.toLocaleString('ko-KR')}</small>`;
    this.el.gameover.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
  }
};
