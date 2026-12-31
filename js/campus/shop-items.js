/* ---- 매점 ---- */
/* ---- 금화로 사는 축복 (시간제) ---- */
const BUFF_H = 2,
  BUFF_MAX_H = 8
const BUFFS = { exp: { icon: '🕯️', name: '축복의 향초', eff: '경험치 +20%' } }
function buffLeft(k) {
  const b = me && me.buffs && me.buffs[k]
  return b ? Math.max(0, b - Date.now()) : 0
}
function buffOn(k) {
  return buffLeft(k) > 0
}
function addBuff(k) {
  me.buffs = me.buffs || {}
  const base = Math.max(Date.now(), me.buffs[k] || 0)
  me.buffs[k] = Math.min(
    Date.now() + BUFF_MAX_H * 3600000,
    base + BUFF_H * 3600000,
  )
  bump('buff')
}
// 전투에서 쓰는 새 물품 (me.items에 보관)
const PURE_TURNS = 2 // 정화의 물: 마신 뒤 상대 차례 2번 동안 상태이상 면역 (내 차례가 시작될 때마다 1씩 줄어든다)
const ITEMS = {
  hipot: {
    name: '고급 회복 물약',
    short: '체력 80%',
    desc: '전투 중 체력을 최대치의 80% 회복',
    use(a) {
      const g = Math.round(a.mhp * 0.8)
      a.hp = Math.min(a.mhp, a.hp + g)
      return `체력 ${g} 회복`
    },
  },
  elixir: {
    name: '별빛 영약',
    short: '체력·마나 70%',
    desc: '전투 중 체력과 마나를 모두 최대치의 70% 회복',
    use(a) {
      const h = Math.round(a.mhp * 0.7),
        m = Math.round(a.mmp * 0.7)
      a.hp = Math.min(a.mhp, a.hp + h)
      a.mp = Math.min(a.mmp, a.mp + m)
      return `체력 ${h}, 마나 ${m} 회복`
    },
  },
  purify: {
    name: '정화의 물',
    short: '해제 + 2턴 면역 + 체력 25%',
    desc: `상태이상을 풀고, ${PURE_TURNS}턴 동안 새 상태이상에 걸리지 않아요. 체력도 최대치의 25% 회복해요`,
    use(a) {
      a.fx = { pure: PURE_TURNS }
      const g = Math.min(a.mhp - a.hp, Math.round(a.mhp * 0.25))
      a.hp += Math.max(0, g)
      return `몸이 맑아졌다. 체력 ${Math.max(0, g)} 회복 · ${PURE_TURNS}턴 동안 나쁜 기운이 닿지 않는다`
    },
  },
  flash: {
    name: '섬광 구슬',
    short: '80% 속박',
    desc: '던지면 80% 확률로 상대가 1턴 동안 움직이지 못함',
    use(a, d) {
      if (d.fx && d.fx.pure > 0) return `정화의 물 기운이 빛을 막아냈다`
      if (Math.random() < 0.8) {
        d.fx.stun = 1
        return `눈부신 빛! ${d.name}이(가) 눈을 감싸 쥐었다`
      }
      return `${d.name}이(가) 빛을 피했다`
    },
  },
}
let lastBuyMsg = null
function itemCount(id) {
  return (me.items && me.items[id]) || 0
}
function addItem(id, n = 1) {
  me.items = me.items || {}
  me.items[id] = itemCount(id) + n
}
const SHOP = [
  {
    id: 'hpot',
    name: '회복 물약',
    price: 30,
    kind: '전투용',
    desc: '전투 중 체력을 최대치의 40% 회복',
    have: () => me.potions,
    buy() {
      me.potions++
    },
  },
  {
    id: 'mpot',
    name: '마나 물약',
    price: 25,
    kind: '전투용',
    desc: '전투 중 마나를 최대치의 50% 회복',
    have: () => me.manaPotions || 0,
    buy() {
      me.manaPotions = (me.manaPotions || 0) + 1
    },
  },
  {
    id: 'hipot',
    name: '고급 회복 물약',
    price: 80,
    kind: '전투용',
    desc: ITEMS.hipot.desc,
    have: () => itemCount('hipot'),
    buy() {
      addItem('hipot')
    },
  },
  {
    id: 'elixir',
    name: '별빛 영약',
    price: 250,
    kind: '전투용',
    desc: ITEMS.elixir.desc,
    have: () => itemCount('elixir'),
    buy() {
      addItem('elixir')
    },
  },
  {
    id: 'purify',
    name: '정화의 물',
    price: 35,
    kind: '전투용',
    desc: ITEMS.purify.desc,
    have: () => itemCount('purify'),
    buy() {
      addItem('purify')
    },
  },
  {
    id: 'flash',
    name: '섬광 구슬',
    price: 50,
    kind: '전투용',
    desc: ITEMS.flash.desc,
    have: () => itemCount('flash'),
    buy() {
      addItem('flash')
    },
  },
  {
    id: 'cocoa',
    name: '따뜻한 코코아',
    price: 20,
    kind: '즉시 사용',
    desc: '마시면 바로 피로 −10',
    buy() {
      me.fatigue = Math.max(0, me.fatigue - 10)
    },
    can: () => me.fatigue > 0,
    done: '몸이 녹았어요. 피로 −10.',
  },
  {
    id: 'candy',
    name: '별사탕',
    price: 40,
    kind: '즉시 사용',
    desc: '먹으면 바로 피로 −25 (하루가 지나지 않아요)',
    buy() {
      me.fatigue = Math.max(0, me.fatigue - 25)
    },
    can: () => me.fatigue > 0,
    done: '피로가 25 줄었어요.',
  },
  {
    id: 'egg',
    name: '사역마의 알',
    price: 500,
    kind: '즉시 사용',
    desc: '사역마 탭에서 품으면 활동 6번 뒤에 깨어나요',
    have: () => eggCount('normal'),
    buy() {
      addEgg('normal')
    },
    done: '사역마의 알을 샀어요. 나 → 사역마 탭에서 품어 주세요.',
  },
  {
    id: 'matpack',
    name: '재료 꾸러미',
    price: 60,
    kind: '즉시 사용',
    desc: '공방 재료 5개가 무작위로 들어 있어요',
    buy() {
      const g = rollMats(5, { moss: 1, water: 1, dust: 1, nectar: 1 })
      addMats(g)
      lastBuyMsg = `꾸러미에서 ${matSummary(g)}이(가) 나왔어요.`
    },
  },
  {
    id: 'b_exp',
    name: '축복의 향초',
    price: 800,
    kind: '즉시 사용',
    desc: `피우면 ${BUFF_H}시간 동안 얻는 경험치 +20% (켜져 있으면 시간이 늘어나요, 최대 ${BUFF_MAX_H}시간)`,
    buy() {
      addBuff('exp')
    },
    can: () => buffLeft('exp') < (BUFF_MAX_H - BUFF_H) * 3600000 + 60000,
    done: '향초에 불을 붙였어요. 경험치 +20%',
  },
  {
    id: 'hourglass',
    name: '모래시계',
    price: 1000,
    kind: '즉시 사용',
    desc: '진행 중인 활동의 남은 시간을 절반으로 줄여요 (활동 하나에 한 번 · 꿈결에는 쓸 수 없어요)',
    buy() {
      const left = me.task.end - Date.now()
      me.task.end = Date.now() + Math.floor(left / 2)
      me.task.hg = true
    },
    can: () =>
      me.task &&
      !taskDone() &&
      !(ACTS[me.task.id] && ACTS[me.task.id].dream) &&
      !me.task.hg,
    why: () =>
      !me.task || taskDone()
        ? ''
        : ACTS[me.task.id] && ACTS[me.task.id].dream
          ? '꿈결 중에는 모래시계를 쓸 수 없어요.'
          : me.task.hg
            ? '이 활동에는 이미 모래시계를 썼어요.'
            : '',
    done: '모래가 빠르게 흘러내려요. 남은 시간이 절반이 됐어요.',
  },
]
