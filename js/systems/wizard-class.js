/* ============ 마법사 클래스 (1~8) ============ */
const H = 3600000
const TIER_NAME = [
  '',
  '견습 마법사',
  '초급 마법사',
  '정식 마법사',
  '숙련 마법사',
  '상급 마법사',
  '고위 마법사',
  '대마법사',
  '성좌의 마법사',
]
// 각 클래스로 올라가기 위한 조건과 승급 시험
const CLS_TITLE_GROUPS = [
  '학원 생활',
  '탐험',
  '도전',
  '성장',
  '사역마',
  '공방과 매점',
  '도감',
  '레이드',
  '인연의 미궁',
]
const TIERS = {
  2: {
    lv: 3,
    days: 2,
    stat: 45,
    trial: { count: 1, lv: 4, boost: 1.0 },
    cd: 0.5 * H,
  },
  3: {
    lv: 7,
    days: 7,
    stat: 80,
    titles: 3,
    trial: { count: 1, lv: 9, boost: 0.95 },
    cd: 2 * H,
  },
  4: {
    lv: 12,
    days: 14,
    stat: 130,
    titles: 6,
    deep: 10,
    trial: { count: 1, lv: 15, boost: 1.15 },
    cd: 6 * H,
  },
  5: {
    lv: 18,
    days: 30,
    stat: 200,
    titles: 9,
    deep: 25,
    trial: { count: 2, lv: 22, boost: 1.0 },
    cd: 12 * H,
  },
  6: {
    lv: 25,
    days: 45,
    stat: 300,
    titles: 12,
    deep: 60,
    trial: { count: 2, lv: 31, boost: 1.05 },
    cd: 24 * H,
  },
  7: {
    lv: 35,
    days: 60,
    stat: 450,
    each: 60,
    titles: 30,
    titleGroups: CLS_TITLE_GROUPS,
    deep: 150,
    trial: { count: 3, lv: 45, boost: 1.13, noItems: true },
    cd: 72 * H,
  },
  8: {
    lv: 50,
    days: 90,
    stat: 800,
    each: 140,
    titles: 60,
    titleGroups: CLS_TITLE_GROUPS,
    deep: 500,
    wins: 1500,
    trial: { masters: true, lv: 66, boost: 1.55, noItems: true },
    cd: 168 * H,
  },
}
const TOWER_MASTERS = [
  { name: '가크룩스 탑주 · 홍염의 아르덴', house: 'pyra', trait: 'aries' },
  { name: '아크룩스 탑주 · 쌍성의 세린', house: 'undine', trait: 'aquarius' },
  { name: '미모사 탑주 · 뇌명의 카엘', house: 'sylva', trait: 'gemini' },
  { name: '이마이 탑주 · 무영의 노크스', house: 'luna', trait: 'ophiuchus' },
]
const EXAMINERS = [
  '심사관 로웰',
  '심사관 하이델',
  '심사관 미르카',
  '심사관 베른',
  '심사관 오필리아',
  '심사관 테오도르',
]
function clsOf(st) {
  return (st && st.cls) || 1
}
function clsDmg(c) {
  return 1 + 0.12 * (c - 1)
}
// 주문 피해 공식 (운영자 지정, 11/15 수정): 0.51 × 위력 × (1 + 마력/8) × (1 + 합연산 보너스) × 치명타 × [마력 ÷ (마력 + 2 × 방어)]
// 예전에는 방어 경감을 나누고 있어서 방어가 높을수록 피해를 더 받았다 → 곱하기로 고치고, 가중치를 0.13 → 0.51로 올려 피해 크기를 맞췄다
const DMG_K = 0.51,
  DEF_K = 2
function defRatio(mag, def) {
  const m = Math.max(1, Number(mag) || 0),
    d = Math.max(0, Number(def) || 0)
  return m / (m + DEF_K * d)
}
// 피해 증가 보너스(합연산 버킷): 클래스·성좌·무기/장비·숙련·강화 효과의 +%를 모두 더한 뒤 한 번만 곱한다.
// 마력·치명타·방어 경감·처형·결계/장막 같은 받는 쪽 효과는 따로 곱한다.
function dmgBonusParts(a, sp) {
  const P = []
  const push = (k, v) => {
    if (v) P.push([k, v])
  }
  push('클래스', clsDmg(a.cls || 1) - 1)
  push(
    '사자자리',
    a.trait === 'leo' &&
      sp &&
      SPELLS[a.house] &&
      SPELLS[a.house].some((x) => x.id === sp.id)
      ? tv('leo', a) - 1
      : 0,
  )
  push(
    '양자리 첫 턴',
    a.trait === 'aries' && battle && battle.turn === 1 ? tv('aries', a) - 1 : 0,
  )
  push('무기·장비', a.spellPct || 0)
  push('숙련', sp ? mastMul(a, sp) - 1 : 0)
  push('축전', a.fx && a.fx.empower ? 0.3 : 0)
  push('쌍성 공명', a.fx && a.fx.twin ? TWIN_POW - 1 : 0)
  push('음식', a.foodDmg || 0)
  return P
}
// 가크룩스 스택 주문: 상대에게 붙은 화상 하나당 위력 +stackPow (11/15: 비율 %에서 고정 수치로 변경)
function spPowVs(sp, d) {
  const n = burnStacks(d)
  return (
    sp.pow +
    (sp.stackPow ? sp.stackPow * n : 0) +
    (sp.burnPow && n ? sp.burnPow : 0)
  )
}
function dmgBonus(a, sp) {
  return dmgBonusParts(a, sp).reduce((t, [, v]) => t + v, 0)
}
function clsHp(c) {
  return 1 + 0.15 * (c - 1)
}
function statSum(st) {
  return Object.values(st.stats || {}).reduce((a, b) => a + b, 0)
}
function statMin(st) {
  return Math.min(...Object.values(st.stats || { 0: 0 }))
}
function tierReqs(c) {
  const T = TIERS[c]
  if (!T) return []
  const r = []
  r.push({ label: `LV ${T.lv}`, cur: me.level, goal: T.lv })
  r.push({ label: `입학 ${T.days}일차`, cur: today(), goal: T.days })
  r.push({ label: `능력치 합계 ${T.stat}`, cur: statSum(me), goal: T.stat })
  if (T.each)
    r.push({
      label: `모든 능력치 ${T.each} 이상`,
      cur: statMin(me),
      goal: T.each,
    })
  // 기간 한정 이벤트 칭호(event)는 승급 조건에 들어가지 않는다
  if (T.titles) {
    const pool = TITLES.filter(
        (t) =>
          t.id !== 'cls8' &&
          !t.event &&
          (!T.titleGroups || T.titleGroups.includes(t.group)),
      ),
      ids = new Set(pool.map((t) => t.id)),
      need = T.titles === 'all' ? pool.length : T.titles
    r.push({
      label:
        T.titles === 'all'
          ? `칭호 ${need}개 (별에 닿은 자·이벤트 칭호 제외 전부)`
          : `칭호 ${need}개 (이벤트 및 일부 칭호 제외)`,
      cur: (me.titles || []).filter((t) => ids.has(t)).length,
      goal: need,
    })
  }
  if (T.deep)
    r.push({
      label: `깊은 층 승리 ${T.deep.toLocaleString()}번`,
      cur: cnt('deepWin'),
      goal: T.deep,
    })
  if (T.wins)
    r.push({
      label: `전투 승리 ${T.wins.toLocaleString()}번`,
      cur: cnt('win'),
      goal: T.wins,
    })
  return r.map((x) => ({ ...x, ok: x.cur >= x.goal }))
}
function trialFoes(c) {
  const T = TIERS[c].trial
  const boostStats = (house, lvl, b) => {
    const st = scaledStats(house, lvl)
    for (const k in st) st[k] = Math.round(st[k] * b)
    return st
  }
  if (T.masters)
    return TOWER_MASTERS.map((m) => ({
      name: m.name,
      house: m.house,
      trait: m.trait,
      level: T.lv,
      cls: 8,
      stats: boostStats(m.house, T.lv, T.boost),
    }))
  const houses = Object.keys(HOUSES)
  return Array.from({ length: T.count }, (_, i) => {
    const hs = houses[Math.floor(Math.random() * houses.length)]
    return {
      name: EXAMINERS[(c + i) % EXAMINERS.length],
      house: hs,
      trait: Object.keys(TRAITS)[Math.floor(Math.random() * 13)],
      level: T.lv + i,
      cls: c - 1,
      stats: boostStats(hs, T.lv + i, T.boost),
    }
  })
}
function trialDesc(c) {
  const T = TIERS[c].trial
  if (T.masters)
    return `네 탑의 탑주와 4연전 (LV ${T.lv} · 8클래스). 체력과 마나가 다음 전투로 이어지고, 물약과 아이템을 쓸 수 없어요.`
  return `${T.count > 1 ? `심사관과 ${T.count}연전` : '심사관과 1대1'} (LV ${T.lv}${T.count > 1 ? '~' + (T.lv + T.count - 1) : ''} · ${c - 1}클래스)${T.count > 1 ? '. 체력과 마나가 다음 전투로 이어져요' : ''}${T.noItems ? '. 물약과 아이템을 쓸 수 없어요' : ''}.`
}
function trialCdLeft() {
  return Math.max(0, (me.trialCd || 0) - Date.now())
}
function fmtCd(ms) {
  const t = Math.ceil(ms / 60000),
    h = Math.floor(t / 60),
    m = t % 60
  return h >= 24
    ? `${Math.floor(h / 24)}일${h % 24 ? ' ' + (h % 24) + '시간' : ''}`
    : h
      ? `${h}시간${m ? ' ' + m + '분' : ''}`
      : `${m}분`
}
