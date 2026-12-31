/* ============ 로브 · 장신구 ============ */
const GEAR = {
  robe: {
    novice: {
      name: '견습생 로브',
      icon: '🧥',
      price: 200,
      desc: '입학생에게 나눠 주는 튼튼한 로브.',
      line: (L) => `최대 체력 +${15 + 10 * L} · 방어 +${1 + Math.floor(L / 2)}`,
      apply(f, L) {
        f.mhp += 15 + 10 * L
        f.hp = f.mhp
        f.stats.def += 1 + Math.floor(L / 2)
      },
    },
    starry: {
      name: '별무늬 로브',
      icon: '🌌',
      price: 450,
      desc: '별자리가 수놓인 로브. 입으면 마나가 맑아져요.',
      line: (L) => `최대 마나 +${15 + 6 * L} · 주문 위력 +${2 + L}%`,
      apply(f, L) {
        f.mmp += 15 + 6 * L
        f.mp = f.mmp
        f.spellPct = (f.spellPct || 0) + (2 + L) / 100
      },
    },
    shadow: {
      name: '그림자 망토',
      icon: '🦇',
      price: 400,
      desc: '이마이탑 학생들이 즐겨 입는 망토. 몸이 그림자에 녹아들어요.',
      line: (L) =>
        `회피율 +${3 + L}%${Math.ceil(L / 2) ? ` · 민첩 +${Math.ceil(L / 2)}` : ''}`,
      apply(f, L) {
        f.evadeBonus = (f.evadeBonus || 0) + 3 + L
        f.stats.agi += Math.ceil(L / 2)
      },
    },
    master: {
      name: '탑주의 예복',
      icon: '👘',
      price: 0,
      special: '레이드 토벌 보상에서 가끔 나와요',
      desc: '네 탑의 탑주만 입는다는 예복. 모든 힘이 고르게 차올라요.',
      line: (L) => `모든 능력치 +${2 + L} · 최대 체력 +${(2 + L) * HP_K}`,
      apply(f, L) {
        for (const k in f.stats) f.stats[k] += 2 + L
        f.mhp += (2 + L) * HP_K
        f.hp = f.mhp
      },
    }, // 체력 1당 최대 체력(HP_K = 36)에 맞춘다
  },
  acc: {
    ring: {
      name: '마나의 반지',
      icon: '💍',
      price: 300,
      desc: '끼고 있으면 마나가 조금씩 차올라요.',
      line: (L) => `전투 중 매 턴 마나 +${1 + Math.ceil(L / 2)}`,
      apply(f, L) {
        f.mpRegen = (f.mpRegen || 0) + 1 + Math.ceil(L / 2)
      },
    },
    amulet: {
      name: '수호 목걸이',
      icon: '📿',
      price: 350,
      desc: '결계학 교수님이 축복한 목걸이. 나쁜 기운을 튕겨내요.',
      line: (L) => `상태이상을 막을 확률 ${20 + 5 * L}%`,
      apply(f, L) {
        f.resist = (f.resist || 0) + 20 + 5 * L
      },
    },
    brooch: {
      name: '행운의 별 브로치',
      icon: '🌟',
      price: 400,
      desc: '떨어지는 별을 본 사람이 만든 브로치.',
      line: (L) => `전투 승리 경험치·금화 +${5 + 3 * L}%`,
      apply(f, L) {
        f.luck = (f.luck || 0) + 5 + 3 * L
      },
    },
    seal: {
      name: '고대 탑의 인장',
      icon: '🔱',
      price: 0,
      special: '무너진 옛 탑 발굴에서 아주 가끔 나와요',
      desc: '다섯 번째 탑의 문장이 새겨진 인장. 옛 주문의 힘이 깃들어 있어요.',
      line: (L) => `주문 위력 +${5 + 2 * L}%`,
      apply(f, L) {
        f.spellPct = (f.spellPct || 0) + (5 + 2 * L) / 100
      },
    },
    bookmark: {
      name: '봉인 사서의 책갈피',
      icon: '🔖',
      price: 0,
      special: '봉인된 서고에서 별 90개를 모으면 받아요',
      desc: '금서를 다시 봉인한 사서에게만 주어지는 은빛 책갈피. 나쁜 기운이 책장 사이에 끼어 버려요.',
      line: (L) =>
        `전투 중 매 턴 마나 +${1 + Math.ceil(L / 2)} · 상태이상을 막을 확률 ${10 + 3 * L}%`,
      apply(f, L) {
        f.mpRegen = (f.mpRegen || 0) + 1 + Math.ceil(L / 2)
        f.resist = (f.resist || 0) + 10 + 3 * L
      },
    },
    feather: {
      name: '그리폰 깃털 귀걸이',
      icon: '🪶',
      price: 0,
      special: '바람의 절벽 둥지에서 아주 가끔 나와요',
      desc: '그리폰 왕의 깃털로 만든 귀걸이. 바람이 등을 밀어 줘요.',
      line: (L) => `민첩 +${2 + L} · 회피율 +${2 + Math.floor(L / 2)}%`,
      apply(f, L) {
        f.stats.agi += 2 + L
        f.evadeBonus = (f.evadeBonus || 0) + 2 + Math.floor(L / 2)
      },
    },
    monocle: {
      name: '모르간의 단안경',
      icon: '🧐',
      price: 0,
      special: '금지된 실험실 20층을 처음 돌파하면 받아요',
      desc: '금지된 실험을 끝까지 지켜본 연금술사의 단안경. 상대의 약점이 또렷이 보여요.',
      line: (L) => `치명타 확률 +${4 + L}% · 주문 피해 +${3 + L}%`,
      apply(f, L) {
        f.critBonus = (f.critBonus || 0) + 4 + L
        f.spellMult = (f.spellMult || 1) * (1 + (3 + L) / 100)
      },
    },
  },
}
const GEAR_MAX = WEAPON_MAX // 로브·장신구 강화 최대 단계 (무기와 같다)
const SLOT_NAME = { robe: '로브', acc: '장신구' },
  SLOT_MAT = { robe: 'moss', acc: 'nectar' }
function gearOf(slot, id) {
  return (me.gear && me.gear[slot] && me.gear[slot][id]) || null
}
function gearEq(slot) {
  const id = me.gearEq && me.gearEq[slot]
  const g = id && gearOf(slot, id)
  return g ? { id, lv: g.lv, def: GEAR[slot][id] } : null
}
function gearLabel(slot, id, lv) {
  return `${lv ? `+${lv} ` : ''}${GEAR[slot][id].name}`
}
function giveGear(slot, id) {
  me.gear = me.gear || {}
  me.gear[slot] = me.gear[slot] || {}
  if (me.gear[slot][id]) {
    me.gold += 300
    return `${GEAR[slot][id].name}(이미 있어서 금화 300으로 바꿨어요)`
  }
  me.gear[slot][id] = { lv: 0 }
  me.gearEq = me.gearEq || {}
  if (!me.gearEq[slot]) me.gearEq[slot] = id
  bump('gearGot')
  return GEAR[slot][id].name
}
function applyGear(f) {
  for (const slot of ['robe', 'acc']) {
    const g = gearEq(slot)
    if (g) {
      g.def.apply(f, g.lv)
      ;(f.gearNames = f.gearNames || []).push(gearLabel(slot, g.id, g.lv))
    }
  }
}
function resisted(d) {
  if (d.fx && d.fx.pure > 0) {
    addLog(
      `정화의 물 기운이 ${d.name}에게 닿는 나쁜 기운을 막아냈다!`,
      d.isPlayer ? 'p' : 'e',
    )
    return true
  }
  if (d.resist && Math.random() * 100 < d.resist) {
    addLog(
      `${d.name}이(가) 수호의 힘으로 나쁜 기운을 막아냈다!`,
      d.isPlayer ? 'p' : 'e',
    )
    return true
  }
  return false
}
let gearRes = null
function gearHtml(slot) {
  const list = GEAR[slot],
    matK = SLOT_MAT[slot]
  return `<div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">${SLOT_NAME[slot]}</span>
      <span class="muted" style="font-size:12.5px">하나만 장착 · 강화 재료: 금화 + ${MATS[matK].name}</span></div>
    <div class="weapons">${Object.entries(list)
      .map(([id, G]) => {
        const own = gearOf(slot, id),
          lv = own ? own.lv : 0,
          on = me.gearEq && me.gearEq[slot] === id
        let foot
        if (!own)
          foot = G.special
            ? `<div class="enh max"><span class="muted" style="font-size:12.5px">✦ 매점에서 팔지 않아요 · ${G.special}</span></div>`
            : `<button class="btn primary" data-gbuy="${slot}:${id}" ${me.gold >= G.price ? '' : 'disabled'}>사기 · 금화 <span class="num">${G.price}</span></button>`
        else {
          const n = lv + 1,
            cost = enhCost(n),
            canPay = me.gold >= cost.gold && matCount(matK) >= cost.dust
          foot = `<button class="btn ${on ? '' : 'primary'}" data-gequip="${slot}:${id}" style="text-align:center">${on ? '장착 해제' : '장착'}</button>
          ${
            lv < WEAPON_MAX
              ? `<div class="enh">
            <div class="row" style="justify-content:space-between;font-size:12.5px"><span>+${lv} → <b style="color:var(--brass)">+${n}</b></span><span class="muted">성공률 <b class="num" style="color:${ENH_RATE[n] >= 70 ? 'var(--ok)' : ENH_RATE[n] >= 40 ? 'var(--warn)' : 'var(--hp)'}">${ENH_RATE[n]}%</b></span></div>
            <div class="muted" style="font-size:12px">강화 후: ${G.line(n)}</div>
            <div class="muted" style="font-size:12px">금화 <span class="num" style="color:${me.gold >= cost.gold ? 'var(--vellum)' : 'var(--hp)'}">${cost.gold.toLocaleString()}</span> · ${MATS[matK].name} <span class="num" style="color:${matCount(matK) >= cost.dust ? 'var(--vellum)' : 'var(--hp)'}">${matCount(matK)}/${cost.dust}</span>${enhRisk(lv)}</div>
            <button class="btn" data-genh="${slot}:${id}" ${canPay ? '' : 'disabled'}>+${n} 강화하기</button></div>`
              : `<div class="enh max"><b style="color:var(--brass)">최대 강화 완료!</b></div>`
          }`
        }
        const res =
          gearRes && gearRes.key === slot + ':' + id
            ? `<div class="enhres ${gearRes.ok ? 'ok' : 'bad'}">${gearRes.ok ? `강화 성공! +${gearRes.to}` : gearRes.to < gearRes.from ? `강화 실패… +${gearRes.from} → +${gearRes.to} · 재료와 금화 절반을 돌려받았어요` : `강화 실패… +${gearRes.from} 유지 · 재료와 금화 절반을 돌려받았어요`}</div>`
            : ''
        return `<div class="weapon${on ? ' on' : ''}${G.special && !own ? ' locked' : ''}">
        <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
          <div class="row" style="gap:10px;align-items:center"><span class="wicon" aria-hidden="true">${G.icon}</span>
            <div><div class="muted" style="font-size:11.5px;letter-spacing:.08em">${SLOT_NAME[slot]}${G.special ? ' · 희귀' : ''}${on ? ' · 장착 중' : ''}</div><b style="font-family:var(--f-display);font-size:17px">${own ? gearLabel(slot, id, lv) : G.name}</b></div></div>
          ${own ? `<span class="wlv num">+${lv}</span>` : ''}</div>
        <div class="muted" style="font-size:12.5px">${G.desc}</div>
        <div style="font-size:13px">${G.line(lv)}</div>
        ${own ? `<div class="wpips">${Array.from({ length: WEAPON_MAX }, (_, i) => `<span class="${i < lv ? 'on' : ''}"></span>`).join('')}</div>` : ''}
        ${res}${foot}
      </div>`
      })
      .join('')}</div>
  </div>`
}
function gearClick(d) {
  if (d.gbuy) {
    const [slot, id] = d.gbuy.split(':'),
      G = GEAR[slot][id]
    if (!G || G.special || gearOf(slot, id) || me.gold < G.price) return
    me.gold -= G.price
    bump('spent', G.price)
    giveGear(slot, id)
    gearRes = null
    save()
    render()
    toast(`${G.name}을(를) 샀어요.`)
    return
  }
  if (d.gequip) {
    const [slot, id] = d.gequip.split(':')
    if (!gearOf(slot, id)) return
    me.gearEq = me.gearEq || {}
    me.gearEq[slot] = me.gearEq[slot] === id ? null : id
    gearRes = null
    if (equipped() && gearEq('robe') && gearEq('acc')) bump('fullEquip')
    save()
    render()
    return
  }
  if (d.genh) {
    const [slot, id] = d.genh.split(':'),
      g = gearOf(slot, id)
    if (!g || g.lv >= WEAPON_MAX) return
    const n = g.lv + 1,
      cost = enhCost(n),
      matK = SLOT_MAT[slot]
    if (me.gold < cost.gold || matCount(matK) < cost.dust) return
    me.gold -= cost.gold
    me.mats[matK] -= cost.dust
    bump('enhance')
    const from = g.lv,
      ok = Math.random() * 100 < ENH_RATE[n]
    if (ok) {
      g.lv = n
      bump('enhOk')
      if (n >= WEAPON_MAX) bump('enhMax')
    } else {
      if (enhDrops(g.lv)) g.lv = Math.max(0, g.lv - 1)
      me.gold += Math.floor(cost.gold * ENH_REFUND)
      me.mats[matK] = (me.mats[matK] || 0) + cost.dust
    } // 실패하면 재료는 모두, 금화는 절반 돌려준다
    gearRes = { key: d.genh, ok, from, to: g.lv, refund: ok ? null : cost }
    pushLog(
      ok
        ? `${GEAR[slot][id].name} +${g.lv} 강화 성공`
        : `${GEAR[slot][id].name} 강화 실패 (+${g.lv})`,
    )
    save()
    render()
    toast(
      ok
        ? `강화 성공! ${gearLabel(slot, id, g.lv)}`
        : `강화에 실패했어요… 돌려받았어요: 금화 ${Math.floor(cost.gold * ENH_REFUND).toLocaleString()} (절반) · ${MATS[matK].name} ${cost.dust}`,
    )
    return
  }
}

/* ---- 가방 ---- */
function bagView() {
  const items = [
    { name: '회복 물약', n: me.potions, desc: '전투 중 체력 40% 회복' },
    {
      name: '마나 물약',
      n: me.manaPotions || 0,
      desc: '전투 중 마나 50% 회복',
    },
    ...Object.entries(ITEMS).map(([id, it]) => ({
      name: it.name,
      n: itemCount(id),
      desc: it.desc,
    })),
  ]
  const card = (
    name,
    n,
    desc,
  ) => `<div class="item" style="gap:2px;opacity:${n > 0 ? 1 : 0.55}">
      <div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-weight:600">${name}</b><span class="num" style="color:var(--brass);font-size:18px">${n}</span></div>
      <div class="muted" style="font-size:12.5px">${desc}</div></div>`
  return `<section class="stack">
    <div class="panel row" style="justify-content:space-between;align-items:center">
      <div><div class="label">${esc(me.name)}의 가방</div><p class="muted" style="margin:4px 0 0">전투 물품은 미궁 전투 중에 꺼내 쓸 수 있어요.</p></div>
      <div>금화 <b class="num" style="color:var(--brass);font-size:20px">${me.gold}</b></div>
    </div>
    <div class="panel row" style="justify-content:space-between;align-items:center">
      <div class="stack" style="gap:4px"><div class="label">장착한 장비</div>
        <div style="font-size:13.5px"><span class="muted">무기</span> ${equipped() ? `<b style="font-family:var(--f-display)">${weaponLabel(equipped().id, equipped().lv)}</b> <span class="muted" style="font-size:12.5px">· ${equipped().def.line(equipped().lv)}</span>` : `<span class="muted">없음</span>`}</div>
        ${['robe', 'acc']
          .map((sl) => {
            const g = gearEq(sl)
            return `<div style="font-size:13.5px"><span class="muted">${SLOT_NAME[sl]}</span> ${g ? `<b style="font-family:var(--f-display)">${gearLabel(sl, g.id, g.lv)}</b> <span class="muted" style="font-size:12.5px">· ${g.def.line(g.lv)}</span>` : `<span class="muted">없음</span>`}</div>`
          })
          .join('')}
        ${
          Object.keys(me.weapons || {}).length > 1
            ? `<div class="muted" style="font-size:12.5px;margin-top:2px">보유 무기: ${Object.entries(
                me.weapons,
              )
                .map(([id, w]) => weaponLabel(id, w.lv))
                .join(', ')}</div>`
            : ''
        }</div>
      <button class="btn mini" data-tab="shop">장비 관리</button>
    </div>
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:center"><span class="label">전투 물품</span><button class="btn" data-tab="shop" style="padding:4px 10px;font-size:13px">매점</button></div>
      <div class="shop">${items.map((i) => card(i.name, i.n, i.desc)).join('')}</div>
    </div>
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:center"><span class="label">재료</span><button class="btn" data-tab="craft" style="padding:4px 10px;font-size:13px">공방</button></div>
      <div class="shop">${Object.entries(MATS)
        .map(([k, m]) => card(m.name, matCount(k), m.where))
        .join('')}</div>
    </div>
  </section>`
}

/* ---- 공방 ---- */
const MATS = {
  moss: { name: '달빛 이끼', where: '정원 그늘, 미궁 벽' },
  water: { name: '맑은 샘물', where: '정원 연못' },
  dust: { name: '별가루', where: '미궁 마물, 밤의 정원' },
  nectar: { name: '꽃꿀', where: '정원 꽃밭' },
}
const RECIPES = [
  {
    id: 'r_hpot',
    lv: 1,
    xp: 2,
    name: '회복 물약',
    need: { moss: 2, water: 1 },
    desc: '전투 중 체력 40% 회복',
    make() {
      me.potions++
    },
    have: () => me.potions,
  },
  {
    id: 'r_mpot',
    lv: 1,
    xp: 2,
    name: '마나 물약',
    need: { dust: 2, water: 1 },
    desc: '전투 중 마나 50% 회복',
    make() {
      me.manaPotions = (me.manaPotions || 0) + 1
    },
    have: () => me.manaPotions || 0,
  },
  {
    id: 'r_candy',
    lv: 1,
    xp: 2,
    name: '별사탕',
    need: { dust: 1, nectar: 2 },
    desc: '만들면 바로 먹어서 피로 −25',
    eat: true,
    make() {
      me.fatigue = Math.max(0, me.fatigue - 25)
    },
    can: () => me.fatigue > 0,
  },
  {
    id: 'r_purify',
    lv: 2,
    xp: 3,
    name: '정화의 물',
    need: { water: 2, nectar: 1 },
    desc: ITEMS.purify.desc,
    make() {
      addItem('purify')
    },
    have: () => itemCount('purify'),
  },
  {
    id: 'r_hipot',
    lv: 3,
    xp: 4,
    name: '고급 회복 물약',
    need: { moss: 3, water: 2, nectar: 1 },
    desc: ITEMS.hipot.desc,
    make() {
      addItem('hipot')
    },
    have: () => itemCount('hipot'),
  },
  {
    id: 'r_flash',
    lv: 4,
    xp: 4,
    name: '섬광 구슬',
    need: { dust: 2, moss: 2 },
    desc: ITEMS.flash.desc,
    make() {
      addItem('flash')
    },
    have: () => itemCount('flash'),
  },
  {
    id: 'r_snack',
    lv: 6,
    xp: 5,
    name: '사역마 간식',
    need: { nectar: 2, moss: 2 },
    desc: '만들면 바로 데리고 다니는 사역마에게 먹여요. 성장 +80',
    eat: true,
    make() {
      const pt = activePet()
      if (pt && pt.lv < PET_MAX_LV) {
        pt.exp += 80
        while (pt.lv < PET_MAX_LV && pt.exp >= petNeed(pt.lv)) {
          pt.exp -= petNeed(pt.lv)
          pt.lv++
        }
        if (pt.lv >= PET_MAX_LV) pt.exp = 0
      }
    },
    can: () => {
      const pt = activePet()
      return !!pt && pt.lv < PET_MAX_LV
    },
    why: '성장할 수 있는 사역마를 데리고 다녀야 해요',
  },
  {
    id: 'r_elixir',
    lv: 7,
    xp: 8,
    name: '별빛 영약',
    need: { dust: 5, water: 3, nectar: 2 },
    gold: 50,
    desc: ITEMS.elixir.desc + ' · 성좌 각성 재료',
    make() {
      addItem('elixir')
    },
    have: () => itemCount('elixir'),
  },
  {
    id: 'r_tea',
    lv: 8,
    xp: 6,
    name: '기운의 차',
    need: { nectar: 3, water: 2, moss: 1 },
    desc: '만들면 바로 마셔서 피로 −50',
    eat: true,
    make() {
      me.fatigue = Math.max(0, me.fatigue - 50)
    },
    can: () => me.fatigue > 0,
  },
  {
    id: 'r_hatch',
    lv: 9,
    xp: 8,
    name: '부화 촉진제',
    need: { dust: 3, nectar: 3, water: 2 },
    desc: '품고 있는 알에 바로 뿌려요. 부화까지 남은 활동 −3',
    eat: true,
    make() {
      if (me.egg) {
        me.egg.prog = Math.min(me.egg.need, me.egg.prog + 3)
      }
    },
    can: () => !!me.egg && me.egg.prog < me.egg.need,
    why: '부화 중인 알이 있어야 해요',
  },
  {
    id: 'r_egg',
    lv: 10,
    xp: 15,
    name: '사역마의 알',
    need: { dust: 10, moss: 5, nectar: 5, water: 5 },
    gold: 300,
    desc: '직접 빚어낸 알. 어떤 사역마가 나올지 몰라요',
    make() {
      addEgg('normal')
    },
    have: () => eggCount('normal'),
  },
]
/* ---- 공방 숙련 ---- */
const CRAFT_MAX = 10
const CRAFT_TITLES = [
  '',
  '견습 조수',
  '공방 조수',
  '물약 제조사',
  '도구 제작자',
  '공방 장인',
  '사역마 요리사',
  '영약 연금술사',
  '향차 명인',
  '생명의 연금술사',
  '별빛 연금술사',
]
function craftNeed(L) {
  return 6 * L
}
function craftXp() {
  return Math.max(0, Number(me.craftXp ?? cnt('craft') * 2) || 0)
}
function craftLvInfo() {
  let xp = craftXp(),
    L = 1
  while (L < CRAFT_MAX && xp >= craftNeed(L)) {
    xp -= craftNeed(L)
    L++
  }
  return { lv: L, cur: xp, need: L >= CRAFT_MAX ? 0 : craftNeed(L) }
}
function craftLv() {
  return craftLvInfo().lv
}
function craftGreat(L) {
  return 0.05 + 0.02 * L
} // 대성공: 두 개 만들어짐
function craftSave(L) {
  return L >= 5 ? 0.05 + 0.02 * (L - 5) : 0
} // 재료 하나를 아낌
function matCount(k) {
  return (me.mats && me.mats[k]) || 0
}
function addMats(list) {
  me.mats = me.mats || {}
  for (const k of list) me.mats[k] = (me.mats[k] || 0) + 1
}
function matSummary(list) {
  const c = {}
  list.forEach((k) => (c[k] = (c[k] || 0) + 1))
  return Object.entries(c)
    .map(([k, n]) => `${MATS[k].name} ${n}`)
    .join(', ')
}
function rollMats(n, weights) {
  const pool = []
  for (const k in weights) for (let i = 0; i < weights[k]; i++) pool.push(k)
  return Array.from(
    { length: n },
    () => pool[Math.floor(Math.random() * pool.length)],
  )
}
function canCraft(r, n = 1) {
  return (
    craftLv() >= (r.lv || 1) &&
    Object.entries(r.need).every(([k, c]) => matCount(k) >= c * n) &&
    me.gold >= (r.gold || 0) * n &&
    (!r.can || r.can())
  )
}
function maxCraft(r) {
  if (r.eat || craftLv() < (r.lv || 1)) return canCraft(r) ? 1 : 0
  let n = 99
  for (const [k, c] of Object.entries(r.need))
    n = Math.min(n, Math.floor(matCount(k) / c))
  if (r.gold) n = Math.min(n, Math.floor(me.gold / r.gold))
  return Math.max(0, n)
}
function doCraft(id, n) {
  const r = RECIPES.find((x) => x.id === id)
  if (!r) return
  n = r.eat ? 1 : Math.max(1, Math.min(n || 1, maxCraft(r)))
  if (!canCraft(r, n)) return
  const before = craftLv()
  let made = 0,
    great = 0,
    saved = 0
  for (let i = 0; i < n; i++) {
    for (const [k, c] of Object.entries(r.need)) me.mats[k] -= c
    if (r.gold) me.gold -= r.gold
    const L = craftLv()
    if (Math.random() < craftSave(L)) {
      const ks = Object.keys(r.need),
        k = ks[Math.floor(Math.random() * ks.length)]
      me.mats[k]++
      saved++
    }
    r.make()
    made++
    if (!r.eat && Math.random() < craftGreat(L)) {
      r.make()
      made++
      great++
    }
    me.craftXp = craftXp() + (r.xp || 2)
    bump('craft')
    addPts(2)
  }
  const after = craftLv()
  const unlocked =
    after > before
      ? RECIPES.filter((x) => x.lv > before && x.lv <= after).map((x) => x.name)
      : []
  if (after > before) {
    pushLog(`공방 숙련 Lv ${after} 「${CRAFT_TITLES[after]}」`)
    bump('craftUp')
  }
  craftMsg = {
    name: r.name,
    made,
    great,
    saved,
    up: after > before ? after : 0,
    unlocked,
    eat: !!r.eat,
  }
  save()
  render()
  toast(
    r.eat
      ? r.id === 'r_candy'
        ? '별사탕을 만들어 먹었어요. 피로 −25'
        : `${r.name}을(를) 썼어요.`
      : `${r.name} ${made}개를 만들었어요${great ? ` (대성공 ${great}번!)` : ''}`,
  )
}
let craftMsg = null
function craftView() {
  const CI = craftLvInfo(),
    L = CI.lv
  return `<section class="stack">
    <div class="panel stack craftlv">
      <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">공방 숙련</span><span class="muted num" style="font-size:12.5px">${L >= CRAFT_MAX ? '최고 단계' : `${CI.cur} / ${CI.need}`}</span></div>
      <div><b style="font-family:var(--f-display);font-size:18px;color:var(--brass)">Lv ${L} · ${CRAFT_TITLES[L]}</b></div>
      <div class="gauge" style="height:6px"><i style="width:${L >= CRAFT_MAX ? 100 : (CI.cur / CI.need) * 100}%;background:var(--brass)"></i></div>
      <div class="muted" style="font-size:13px">대성공(하나 더 만들어짐) ${Math.round(craftGreat(L) * 100)}%${craftSave(L) ? ` · 재료 아끼기 ${Math.round(craftSave(L) * 100)}%` : ' · Lv 5부터 가끔 재료를 아껴요'}${
        L < CRAFT_MAX
          ? ` · 다음 단계에 열리는 조합법: <b style="color:var(--vellum)">${
              RECIPES.filter((x) => x.lv === L + 1)
                .map((x) => x.name)
                .join(', ') || '없음'
            }</b>`
          : ''
      }</div>
      ${craftMsg ? `<div class="notice" style="font-size:13px;color:var(--vellum)">${craftMsg.eat ? `${esc(craftMsg.name)} 사용` : `${esc(craftMsg.name)} ${craftMsg.made}개 완성`}${craftMsg.great ? ` · ✨ 대성공 ${craftMsg.great}번` : ''}${craftMsg.saved ? ` · 재료 ${craftMsg.saved}개 아낌` : ''}${craftMsg.up ? `<div style="color:var(--brass);margin-top:2px">공방 숙련 Lv ${craftMsg.up} 「${CRAFT_TITLES[craftMsg.up]}」!${craftMsg.unlocked.length ? ` 새 조합법: ${craftMsg.unlocked.join(', ')}` : ''}</div>` : ''}</div>` : ''}
    </div>
    ${marketSellPanel()}
    <div class="panel"><div class="label">연금 공방</div>
      <p class="muted" style="margin:4px 0 0">모은 재료로 물약과 별사탕을 만들어요. 제작에는 하루가 걸리지 않아요. 재료는 일과의 '별빛 정원 채집'과 실전 훈련 승리로 얻어요.</p></div>
    <div class="panel stack"><div class="label">재료 보관함</div>
      <div class="shop matgrid">${Object.entries(MATS)
        .map(
          ([k, m]) => `<div class="item" style="gap:2px">
        <div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-weight:600">${m.name}</b><span class="num" style="color:var(--brass);font-size:18px">${matCount(k)}</span></div>
        <div class="muted" style="font-size:12px">${m.where}</div></div>`,
        )
        .join('')}</div>
    </div>
    <div class="panel stack"><div class="label">제작법</div>
      <div class="shop">${RECIPES.map((r) => {
        const locked = L < (r.lv || 1),
          mx = maxCraft(r)
        if (locked)
          return `<div class="item locked"><div class="row" style="justify-content:space-between;align-items:baseline;gap:6px"><b style="font-weight:600">🔒 ${r.name}</b><span class="muted" style="font-size:12px">공방 숙련 Lv ${r.lv}</span></div><div class="muted" style="font-size:13px">${r.desc}</div></div>`
        return `<div class="item">
        <div class="row" style="justify-content:space-between;align-items:baseline;gap:6px"><b style="font-weight:600">${r.name}</b>${r.have ? `<span class="muted" style="font-size:12px">보유 <span class="num">${r.have()}</span></span>` : ''}</div>
        <div class="muted" style="font-size:13px">${r.desc}</div>
        <div style="font-size:13px">${Object.entries(r.need)
          .map(
            ([k, n]) =>
              `<span style="color:${matCount(k) >= n ? 'var(--ok)' : 'var(--hp)'}">${MATS[k].name} <span class="num">${matCount(k)}/${n}</span></span>`,
          )
          .join(' · ')}</div>
        ${r.gold ? `<div style="font-size:13px;color:${me.gold >= r.gold ? 'var(--ok)' : 'var(--hp)'}">금화 <span class="num">${r.gold}</span></div>` : ''}
        ${r.why && r.can && !r.can() ? `<div class="muted" style="font-size:12px">${r.why}</div>` : ''}
        <div class="row" style="gap:6px"><button class="btn" data-craft="${r.id}" ${canCraft(r) ? '' : 'disabled'} style="flex:1">${r.eat ? '만들어 쓰기' : '만들기'}</button>${r.eat ? '' : `<button class="btn" data-craft="${r.id}" data-n="5" ${mx >= 5 ? '' : 'disabled'}>×5</button><button class="btn" data-craft="${r.id}" data-n="all" ${mx >= 2 ? '' : 'disabled'} title="재료가 되는 만큼">전부${mx >= 2 ? ` ${mx}` : ''}</button>`}</div>
      </div>`
      }).join('')}</div>
    </div>
  </section>`
}

/* ---- 동급생 (명부용) ---- */
function opponents() {
  const ids = new Set(online.roster.map((r) => r.id))
  const src = [
    ...online.roster,
    ...Object.values(rosterExtra).filter((r) => !ids.has(r.id)),
  ]
  const real = src
    .filter(
      (r) =>
        r.id !== online.uid &&
        r.id !== STAFF_ID &&
        (r.stats || r.v) &&
        r.house &&
        HOUSES[r.house],
    )
    .map((r) => ({
      id: r.id,
      name: r.name,
      house: r.house,
      level: r.level || 1,
      exp: r.exp || 0,
      trait: fixTrait(r.trait),
      photo: safePhoto(r.photo),
      title: typeof r.title === 'string' ? r.title : null,
      pet:
        r.pet && PET_SP[r.pet.sp]
          ? r.pet
          : Array.isArray(r.pets)
            ? r.pets.find((x) => x && x.id === r.petActive && PET_SP[x.sp]) ||
              null
            : null,
      duoRuns: r.duoRuns || null,
      club: r.club && r.club.id ? r.club : null,
      awaken: r.awaken || 0,
      cls: Math.min(8, Math.max(1, Number(r.cls) || 1)),
      bio: typeof r.bio === 'string' ? r.bio.slice(0, BIO_MAX) : '',
      relations: Array.isArray(r.relations)
        ? r.relations.slice(0, REL_MAX)
        : [],
      lastSeen: r.lastSeen || 0,
      task: r.task || null,
      seasons: r.seasons && typeof r.seasons === 'object' ? r.seasons : {},
      npc: false,
    }))
  return real
}
const byLevel = (a, b) =>
  clsOf(b) - clsOf(a) || b.level - a.level || (b.exp || 0) - (a.exp || 0)
