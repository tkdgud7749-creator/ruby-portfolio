/* ============================================================
   PINK vs RIN — level-up choices
   Skills come only from the hero's own kit, and only a few fit in one run.
   Passives are shared by everyone, four per run.
   ============================================================ */
'use strict';

const PASSIVES = {
  might:    { name: '힘',          icon: '💪', max: 5, desc: '모든 공격 데미지 +12%',           apply: s => s.damageMul += 0.12 },
  haste:    { name: '빠른 손',     icon: '⏱️', max: 5, desc: '공격 속도 +10%',                  apply: s => s.attackSpeedMul += 0.10 },
  area:     { name: '큰 동작',     icon: '🔆', max: 5, desc: '공격 범위 +10%',                  apply: s => s.areaMul += 0.10 },
  crit:     { name: '급소',        icon: '🎯', max: 5, desc: '치명타 확률 +7%, 치명타 데미지 +15%', apply: s => { s.critChance += 0.07; s.critMul += 0.15; } },
  vitality: { name: '체력',        icon: '❤️', max: 5, desc: '최대 체력 +20, 바로 20 회복',     apply: s => { s.maxHp += 20; Player.heal(20); } },
  regen:    { name: '회복',        icon: '🌿', max: 5, desc: '1초마다 체력 +0.5',               apply: s => s.hpRegen += 0.5 },
  armor:    { name: '맷집',        icon: '🛡️', max: 5, desc: '맞을 때 피해 -2',                 apply: s => s.armor += 2 },
  swift:    { name: '운동화',      icon: '👟', max: 5, desc: '이동 속도 +7%',                   apply: s => s.moveSpeed *= 1.07 },
  dash:     { name: '회피 연습',   icon: '💨', max: 2, desc: '회피 횟수 +1, 더 빨리 찬다',      apply: s => { s.dashCharges += 1; s.dashCd *= 0.85; }, weight: 9 },
  magnet:   { name: '자석',        icon: '🧲', max: 4, desc: '아이템을 줍는 거리 +35%',         apply: s => s.pickupRadius *= 1.35 },
  wisdom:   { name: '공부',        icon: '📘', max: 4, desc: '경험치 +12%',                     apply: s => s.xpMul += 0.12 },
  revive:   { name: '다시 한번',   icon: '💖', max: 1, desc: '쓰러져도 체력 60%로 한 번 일어난다', apply: s => s.revives += 1, weight: 6 }
};

const Upgrades = {
  levels: {},           // passive id -> level
  MAX_PASSIVES: 4,

  reset() { this.levels = {}; },
  passiveLevel(id) { return this.levels[id] || 0; },

  skillSlots() { return Player.char.slots; },
  skillsOwned() { return Weapons.owned.filter(w => !w.def.basic).length; },

  _skillCandidates() {
    const out = [], full = this.skillsOwned() >= this.skillSlots();
    for (const id of Player.char.kit) {
      const def = WEAPONS[id], lvl = Weapons.levelOf(id);
      if (lvl >= def.max || (lvl === 0 && full)) continue;
      out.push({
        kind: 'weapon', id, def, level: lvl, name: def.name, icon: def.icon,
        desc: lvl ? def.up[lvl - 1] : def.desc,
        tag: lvl === 0 ? `새 스킬 (${this.skillsOwned() + 1}/${this.skillSlots()})` : (def.basic ? '기본 공격' : '전용 스킬'),
        rarity: lvl === 0 ? 'new' : (lvl === 4 ? 'epic' : 'rare'),
        weight: lvl === 0 ? 34 : 26
      });
    }
    return out;
  },

  _passiveCandidates() {
    const out = [], full = Object.keys(this.levels).length >= this.MAX_PASSIVES;
    for (const id in PASSIVES) {
      const def = PASSIVES[id], lvl = this.passiveLevel(id);
      if (lvl >= def.max || (lvl === 0 && full)) continue;
      out.push({ kind: 'passive', id, def, level: lvl, name: def.name, icon: def.icon, desc: def.desc, tag: '능력', rarity: '', weight: def.weight || 14 });
    }
    return out;
  },

  roll(n = 3) {
    const skills = this._skillCandidates(), pool = skills.concat(this._passiveCandidates());
    const picks = [], take = from => { const c = U.weighted(from); picks.push(c); pool.splice(pool.indexOf(c), 1); };
    if (skills.length) take(skills);                    // one card is always about the hero's own skills
    while (picks.length < n && pool.length) take(pool);
    if (!picks.length) picks.push({ kind: 'bonus', id: 'gold', name: '간식', icon: '🍙', desc: '더 배울 것이 없다. 체력 40 회복.', tag: '보너스', rarity: '', level: 0 });
    return picks;
  },

  apply(choice) {
    if (choice.kind === 'weapon') {
      Weapons.add(choice.id);
      const lvl = Weapons.levelOf(choice.id);
      UI.toast(choice.name + (lvl >= HERO_LV ? ' 완성!' : ' ' + lvl + '단계'), lvl >= HERO_LV ? '#ffd23d' : '#b6ff3d');
    } else if (choice.kind === 'passive') {
      this.levels[choice.id] = this.passiveLevel(choice.id) + 1;
      choice.def.apply(Player.stats);
      Player.hp = Math.min(Player.hp, Player.stats.maxHp);
      Player.dashStock = Math.min(Player.stats.dashCharges, Player.dashStock + (choice.id === 'dash' ? 1 : 0));
      UI.toast(choice.name + ' ' + this.levels[choice.id] + '단계', '#3dd6ff');
    } else {
      Player.heal(40);
    }
    SFX.levelup();
  },

  // summary rows for the pause screen
  statRows() {
    const s = Player.stats, pc = v => Math.round(v * 100) + '%';
    return [
      ['최대 체력', Math.round(s.maxHp)], ['데미지', pc(Skills.damageMul())], ['공격 속도', pc(s.attackSpeedMul)], ['공격 범위', pc(s.areaMul)],
      ['이동 속도', s.moveSpeed.toFixed(1)], ['치명타', pc(s.critChance)], ['맷집', Math.round(s.armor)], ['회복', s.hpRegen.toFixed(1) + '/초'],
      ['회피 횟수', s.dashCharges], ['경험치', pc(s.xpMul)]
    ];
  }
};
