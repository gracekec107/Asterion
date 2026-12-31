/* ============ 게임 데이터 ============ */
const HOUSES = {
  pyra: {
    name: '가크룩스탑',
    en: 'Gacrux',
    color: 'var(--pyra)',
    stat: 'mag',
    star: '십자의 머리 · 홀로 붉게 빛나는 거성',
    motto: '홀로 붉게, 가장 뜨겁게',
    desc: '불의 학파. 강한 한 방과 화상으로 몰아붙이고, 타오르는 불길에서 힘을 얻는 공격형.',
    base: { mag: 7, hp: 5, def: 4, agi: 5 },
  },
  undine: {
    name: '아크룩스탑',
    en: 'Acrux',
    color: 'var(--undine)',
    stat: 'hp',
    star: '십자의 발 · 가장 밝은 쌍성',
    motto: '함께일 때 가장 밝다',
    desc: '별빛의 학파. 회복과 눈부심으로 버티는 수호형.',
    base: { mag: 5, hp: 6, def: 5, agi: 4 },
  },
  sylva: {
    name: '미모사탑',
    en: 'Mimosa',
    color: 'var(--sylva)',
    stat: 'agi',
    star: '동쪽 팔 · 푸르게 타오르는 젊은 별',
    motto: '누구보다 먼저 닿는다',
    desc: '번개와 바람의 학파. 빠른 연타와 속박으로 흐름을 끊는 속도형.',
    base: { mag: 5, hp: 5, def: 4, agi: 7 },
  },
  luna: {
    name: '이마이탑',
    en: 'Imai',
    color: 'var(--luna)',
    stat: 'def',
    star: '서쪽 팔 · 가장 희미한 별',
    motto: '보이지 않는 자가 끝까지 남는다',
    desc: '그림자의 학파. 체력과 마나를 빼앗아 버티며 깎아내는 전략형.',
    base: { mag: 6, hp: 5, def: 5, agi: 5 },
  },
}
const STATS = { mag: '마력', hp: '체력', def: '방어', agi: '민첩' }
// 예전 정신 능력치의 탑 기본값: 옛 저장본의 정신을 포인트로 돌려줄 때, 금지된 실험실 실험체 세기를 예전과 같게 맞출 때 쓴다
const LEGACY_SPI = { pyra: 4, undine: 6, sylva: 5, luna: 5 }

// 주문: pow(위력) mp(소모) lv(습득 레벨) fx(효과)
const COMMON = [
  {
    id: 'bolt',
    name: '마력탄',
    pow: 10,
    mp: 0,
    lv: 1,
    desc: '마나 없이 쏘는 기본 공격',
  },
  {
    id: 'guard',
    name: '방어 결계',
    mp: 0,
    lv: 1,
    fx: 'guard',
    desc: '다음 내 차례까지 받는 피해 60% 감소 (천칭자리 75%)',
  },
  {
    id: 'focus',
    name: '명상',
    mp: 0,
    lv: 1,
    fx: 'focus',
    desc: '최대 마나의 35% 회복',
  },
]
const SPELLS = {
  pyra: [
    {
      id: 'p1',
      name: '적성탄',
      pow: 22,
      mp: 6,
      lv: 1,
      desc: '응축한 붉은 별빛을 쏘아 보낸다',
    },
    {
      id: 'p2',
      name: '거성의 불길',
      pow: 34,
      mp: 14,
      lv: 3,
      fx: 'burn',
      desc: '거성의 숨결이 불길로 번진다 · 화상 1개 (3턴)',
    },
    {
      id: 'p3',
      name: '붉은 초신성',
      pow: 56,
      mp: 22,
      lv: 5,
      desc: '붉은 별이 터지듯 강하게 내리친다',
    },
    {
      id: 'p4',
      name: '홍련의 창',
      pow: 70,
      mp: 26,
      lv: 10,
      fx: 'burn',
      desc: '불꽃을 창처럼 벼려 꿰뚫는다 · 화상 1개 (3턴)',
    },
    {
      id: 'p5',
      name: '작열하는 의지',
      pow: 60,
      mp: 35,
      lv: 20,
      fx: 'burn',
      ward: true,
      burnAdd: 3,
      desc: '심장의 불씨를 터뜨려 내리친다 · 화상 3개 (3턴) · 3턴 동안 받는 피해 −20%',
    },
    {
      id: 'p6',
      name: '거성 붕괴',
      pow: 110,
      mp: 55,
      lv: 35,
      fx: 'execute',
      stackPow: 5,
      desc: '늙은 거성이 무너지듯 짓누른다 · 화상 스택 당 위력 +5 · 상대 체력 30% 이하면 피해 1.8배',
    },
    {
      id: 'p7',
      name: '태양의 심장',
      pow: 160,
      mp: 68,
      lv: 50,
      fx: 'burn',
      burnAdd: 2,
      stackPow: 5,
      desc: '한낮의 태양처럼 모든 것을 사른다 · 화상 스택 당 위력 +5 · 화상 2개 (3턴)',
    },
    {
      id: 'pu5',
      name: '가크룩스의 낙인',
      pow: 250,
      mp: 70,
      lv: 1,
      cls: 5,
      once: true,
      fx: 'burn',
      burnAdd: 3,
      desc: '궁극기 · 남십자자리 꼭대기의 붉은 별이 불의 낙인을 새긴다 · 화상 3개 (3턴)',
    },
    {
      id: 'pu8',
      name: '적색 거성의 분노',
      pow: 400,
      mp: 90,
      lv: 1,
      cls: 8,
      once: true,
      fx: 'burn',
      burnAdd: 2,
      stackPow: 6,
      desc: '궁극기 · 적색 거성이 마지막 숨을 터뜨린다 · 화상 스택 당 위력 +6 · 화상 2개 (3턴)',
    },
  ],
  undine: [
    {
      id: 'u1',
      name: '별빛 화살',
      pow: 22,
      mp: 6,
      lv: 1,
      desc: '하얀 별빛을 날리는 일격',
    },
    {
      id: 'u2',
      name: '쌍성의 축복',
      mp: 12,
      lv: 3,
      fx: 'heal',
      purge: true,
      desc: '최대 체력의 32% 회복 · 상태이상을 모두 풀어 준다 · 쓰고 나면 내 차례 2번 동안 다시 쓸 수 없음',
    },
    {
      id: 'u3',
      name: '성광 폭류',
      pow: 50,
      mp: 22,
      lv: 5,
      fx: 'slow',
      desc: '눈부신 성광의 일격 · 둔화 3턴 (민첩 −40%)',
    },
    {
      id: 'u4',
      name: '쌍성의 장막',
      mp: 18,
      lv: 10,
      fx: 'barrier',
      twin: true,
      desc: '3턴 동안 받는 피해 50% 감소 · 시전자는 3턴 동안 주문 위력 +30%',
    },
    {
      id: 'u5',
      name: '별비',
      pow: 34,
      mp: 35,
      lv: 20,
      hits: 3,
      fx: 'slow',
      desc: '별이 비처럼 쏟아진다 · 3회 연속 공격 · 둔화 3턴 (민첩 −40%)',
    },
    {
      id: 'u6s',
      name: '쌍성의 맹세',
      pow: 120,
      mp: 50,
      lv: 35,
      desc: '두 별의 빛이 하나로 겹쳐 내리꽂힌다',
    },
    {
      id: 'u7',
      name: '남십자 성광',
      pow: 150,
      mp: 55,
      lv: 50,
      fx: ['slow', 'drain'],
      desc: '남십자의 거대한 빛 · 둔화 3턴 (민첩 −40%) · 준 피해의 50% 흡수',
    },
    {
      id: 'uu5',
      name: '아크룩스의 가호',
      mp: 60,
      lv: 1,
      cls: 5,
      once: true,
      fx: 'bless',
      desc: '궁극기 · 쌍성의 가호가 내린다 · 최대 체력의 70% 회복 · 3턴 동안 받는 피해 50% 감소',
    },
    {
      id: 'uu8',
      name: '영원한 쌍성',
      pow: 300,
      mp: 85,
      lv: 1,
      cls: 8,
      once: true,
      fx: 'bless',
      desc: '궁극기 · 영원히 빛나는 쌍성의 일격 · 최대 체력의 40% 회복 · 3턴 동안 받는 피해 50% 감소',
    },
  ],
  sylva: [
    {
      id: 's1',
      name: '뇌전 연격',
      pow: 12,
      mp: 6,
      lv: 1,
      hits: 2,
      desc: '번개처럼 빠른 일격 · 2회 연속 공격',
    },
    {
      id: 's2',
      name: '청백의 사슬',
      pow: 28,
      mp: 14,
      lv: 3,
      fx: 'stun',
      desc: '청백의 사슬로 묶는다 · 40% 확률로 속박 (상대 1턴 행동 불가) · 적중했는데 속박이 안 걸리면 난기류',
    },
    {
      id: 's3',
      name: '청성 낙뢰',
      pow: 56,
      mp: 19,
      lv: 5,
      desc: '푸른 별에서 떨어지는 벼락',
    },
    {
      id: 's4',
      name: '섬광 질주',
      pow: 25,
      mp: 23,
      lv: 10,
      hits: 3,
      desc: '눈에 보이지 않는 속도로 친다 · 3회 연속 공격',
    },
    {
      id: 's5',
      name: '뇌운 소환',
      pow: 70,
      mp: 35,
      lv: 20,
      fx: 'stun',
      desc: '먹구름의 벼락 · 40% 확률로 속박 (상대 1턴 행동 불가) · 적중했는데 속박이 안 걸리면 난기류',
    },
    {
      id: 's6',
      name: '청백의 폭풍',
      pow: 27,
      mp: 47,
      lv: 35,
      hits: 5,
      fx: 'buff',
      desc: '번개 폭풍이 몰아친다 · 5회 연속 공격 · 축전: 다음 공격 3번 위력 +30%',
    },
    {
      id: 's7',
      name: '천둥의 왕관',
      pow: 160,
      mp: 60,
      lv: 50,
      fx: 'stun',
      desc: '하늘을 가르는 천둥 · 40% 확률로 속박 (상대 1턴 행동 불가) · 적중했는데 속박이 안 걸리면 난기류',
    },
    {
      id: 'su5',
      name: '미모사 낙뢰우',
      pow: 55,
      mp: 65,
      lv: 1,
      cls: 5,
      once: true,
      hits: 6,
      desc: '궁극기 · 미모사의 벼락이 쏟아진다 · 6회 연속 공격',
    },
    {
      id: 'su8',
      name: '광속의 별',
      pow: 90,
      mp: 85,
      lv: 1,
      cls: 8,
      once: true,
      hits: 6,
      fx: 'stun',
      stunSure: true,
      desc: '궁극기 · 빛보다 빠른 연격 · 6회 연속 공격 · 반드시 속박 (상대 1턴 행동 불가)',
    },
  ],
  luna: [
    {
      id: 'l1',
      name: '희미한 송곳',
      pow: 22,
      mp: 6,
      lv: 1,
      desc: '보이지 않는 곳에서 찌르는 일격',
    },
    {
      id: 'l2',
      name: '빛 삼키기',
      pow: 36,
      mp: 16,
      lv: 3,
      fx: 'drain',
      dr: 0.7,
      desc: '빛을 삼키는 그림자 · 준 피해의 70% 흡수',
    },
    {
      id: 'l3',
      name: '성식',
      pow: 56,
      mp: 22,
      lv: 5,
      desc: '별을 가리는 깊은 그림자의 일격',
    },
    {
      id: 'l4',
      name: '그림자 족쇄',
      pow: 50,
      mp: 40,
      lv: 10,
      fx: 'mpburn',
      mb: 0.35,
      desc: '그림자로 묶는다 · 75% 확률로 상대 전체 마나의 35% 흡수',
    },
    {
      id: 'l5',
      name: '흡혈 성운',
      pow: 70,
      mp: 30,
      lv: 20,
      fx: 'drain',
      dr: 0.7,
      desc: '피를 머금은 성운 · 준 피해의 70% 흡수',
    },
    {
      id: 'l6',
      name: '무영참',
      pow: 130,
      mp: 60,
      lv: 35,
      fx: 'mpburn',
      mb: 0.35,
      desc: '그림자 없는 일격 · 75% 확률로 상대 전체 마나의 35% 흡수',
    },
    {
      id: 'l7',
      name: '식의 장막',
      pow: 150,
      mp: 50,
      lv: 50,
      fx: 'drain',
      dr: 0.7,
      desc: '별을 삼키는 그림자의 장막 · 준 피해의 70% 흡수',
    },
    {
      id: 'lu5',
      name: '이마이의 그림자',
      pow: 300,
      mp: 78,
      lv: 1,
      cls: 5,
      once: true,
      fx: 'drain',
      dr: 0.7,
      desc: '궁극기 · 가장 희미한 별의 그림자 · 준 피해의 70% 흡수',
    },
    {
      id: 'lu8',
      name: '별이 없는 밤',
      pow: 470,
      mp: 100,
      lv: 1,
      cls: 8,
      once: true,
      fx: ['execute', 'drain'],
      dr: 0.7,
      desc: '궁극기 · 모든 빛을 삼킨다 · 상대 체력 30% 이하면 피해 1.8배 · 준 피해의 70% 흡수',
    },
  ],
}
const MONSTERS = [
  { name: '떠도는 잉크 정령', house: 'undine' },
  { name: '서고의 박쥐 떼', house: 'sylva' },
  { name: '빈 갑옷 기사', house: 'luna' },
  { name: '불씨 도마뱀', house: 'pyra' },
  { name: '석상 가고일', house: 'luna' },
  { name: '안개 늑대', house: 'sylva' },
  { name: '미믹 마도서', house: 'pyra' },
  { name: '호수의 물귀신', house: 'undine' },
]
const MONSTER_POOLS = {
  forest: [
    { name: '이끼 골렘', house: 'sylva' },
    { name: '고목의 성난 정령', house: 'sylva' },
    { name: '독버섯 무리', house: 'luna' },
    { name: '숲 늑대 떼', house: 'sylva' },
    { name: '가시덩굴 괴수', house: 'pyra' },
  ],
  ruins: [
    { name: '폐허의 수호 기사', house: 'luna' },
    { name: '저주받은 석상', house: 'luna' },
    { name: '잿불 망령', house: 'pyra' },
    { name: '옛 탑의 골렘', house: 'undine' },
  ],
}
const CLASSES = [
  { id: 'c_mag', name: '원소 마법학', gain: { mag: 2 }, desc: '마력 +2' },
  {
    id: 'c_hp',
    name: '마법 체술',
    gain: { hp: 2, agi: 1 },
    desc: '체력 +2, 민첩 +1',
  },
  { id: 'c_def', name: '결계학', gain: { def: 2 }, desc: '방어 +2' },
  { id: 'c_agi', name: '비행 수업', gain: { agi: 2 }, desc: '민첩 +2' },
  {
    id: 'c_spi',
    name: '점성술과 명상',
    gain: { mag: 1, def: 1 },
    desc: '마력 +1, 방어 +1',
  },
]

// 보조 주문의 버튼 설명: 궁극기 표시와 꾸밈말을 빼고 효과만
function spShort(sp) {
  const seg = String(sp.desc || '')
    .replace(/ \(3턴 · 마력 비례 피해[^)]*\)/, '')
    .split(' · ')
  if (seg[0] === '궁극기') seg.splice(0, 2)
  else if (seg.length > 1 && !/\d/.test(seg[0])) seg.shift()
  /* 버튼에는 꾸밈말을 빼고 효과만 */ return seg.join(' · ') || sp.desc
}
// 전투 버튼에 붙는 짧은 효과 꼬리표 (공격 주문용 · 보조 주문은 설명 전체가 버튼에 나온다)
function burnFoeDef(f) {
  try {
    if (battle && f && f.isPlayer && battle.e && battle.e.stats)
      return battle.e.stats.def || 0
  } catch (e) {}
  return 0
}
function spTags(sp, f) {
  if (!sp || !sp.pow) return ''
  const fx = [].concat(sp.fx || []),
    t = []
  if (fx.includes('true'))
    t.push(`🗡 방어 ${Math.round(TRUE_PIERCE * 100)}% 무시`)
  if (fx.includes('execute')) t.push('💀 빈사 ×1.8')
  if (fx.includes('burn')) {
    t.push(`🔥 화상 ${Math.max(1, sp.burnAdd || 1)}개 · 3턴`)
    if (f && f.stats) t.push(`턴당 피해 ${burnDmg(f.stats.mag, burnFoeDef(f))}`)
  }
  if (sp.stackPow) t.push(`🔥 화상 스택 당 위력 +${sp.stackPow}`)
  if (sp.burnPow) t.push(`🔥 화상 상태일 경우 위력 +${sp.burnPow}`)
  if (fx.includes('stun')) t.push(sp.stunSure ? '⛓ 반드시 속박' : '⛓ 속박 40%')
  if (fx.includes('stun') && !sp.stunSure && f && f.house === 'sylva')
    t.push(`난기류 −${Math.round(GALE_CUT * 100)}%`)
  if (fx.includes('slow')) t.push('🐌 둔화 3턴')
  if (fx.includes('drain'))
    t.push(`🩸 흡수 ${Math.round((sp.dr || 0.5) * 100)}%`)
  if (fx.includes('mpburn'))
    t.push(
      `🌀 ${Math.round(MB_CHANCE * 100)}% 확률 · 전체 마나 ${Math.round((sp.mb || 0.35) * 100)}% 흡수`,
    )
  if (fx.includes('buff')) t.push('⚡ 축전 +30%')
  if (fx.includes('bless')) t.push('💚 체력 40% 회복', '🛡 장막 3턴')
  if (sp.twin) t.push('✧ 쌍성 공명 +30%')
  return t.length
    ? `<span class="fxl">${t.map((x) => `<i>${x}</i>`).join('')}</span>`
    : ''
}
