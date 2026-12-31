/* ---- 학원 지도 ---- */
// 지도는 남십자성처럼 긴 십자 모양: [열, 행] (5열 × 4행)
const PLACES = {
  observatory: {
    name: '천문대',
    pos: [3, 1],
    desc: '십자의 머리 끝. 학원에서 별이 가장 가까운 곳이에요.',
    acts: ['observe'],
  },
  shop: {
    name: '매점',
    pos: [1, 2],
    desc: '회랑 서쪽 끝의 작은 가게.',
    goto: 'shop',
  },
  library: {
    name: '대도서관',
    pos: [2, 2],
    desc: '천장까지 닿는 서가와 잠긴 금서 구역이 있어요.',
    acts: ['study_mag', 'study_spi'],
  },
  hall: {
    name: '십자 회랑',
    pos: [3, 2],
    desc: '네 탑을 잇는 본관. 강의실이 모여 있어요.',
    acts: [],
    lec: true,
  },
  garden: {
    name: '별빛 정원',
    pos: [4, 2],
    desc: '밤이면 꽃잎이 희미하게 빛나는 정원.',
    acts: ['gather', 'walk'],
  },
  craft: {
    name: '공방',
    pos: [5, 2],
    desc: '회랑 동쪽 끝의 연금 공방.',
    goto: 'craft',
  },
  dorm: {
    name: '기숙사',
    pos: [3, 3],
    desc: '내 탑의 기숙사. 푹 쉴 수 있어요.',
    acts: ['rest'],
  },
  dungeon: {
    name: '지하 미궁',
    pos: [3, 4],
    desc: '십자의 발 아래로 끝없이 이어지는 미궁.',
    acts: ['explore', 'train', 'deep'],
  },
  forest: {
    name: '고목 숲',
    desc: '학원보다 오래 살았다는 나무들이 빽빽한 서쪽 숲. 나무들이 가끔 속삭여요.',
    acts: ['forest_walk', 'forest_talk', 'forest_hunt'],
  },
  lake: {
    name: '별빛 호수',
    desc: '밤하늘이 그대로 비치는 호수. 물속에도 별이 떠 있다는 소문이 있어요.',
    acts: ['lake_shore', 'lake_fish', 'lake_still'],
  },
  ruins: {
    name: '무너진 옛 탑',
    desc: '학원이 세워지기 전부터 있던 다섯 번째 탑의 잔해. 출입은… 굳이 막혀 있진 않아요.',
    acts: ['ruin_dig', 'ruin_read', 'ruin_guard'],
  },
  cliff: {
    name: '바람의 절벽',
    desc: '학원 북동쪽 끝, 늘 거센 바람이 부는 절벽. 그리폰이 둥지를 튼대요.',
    acts: ['cliff_fly', 'cliff_nest'],
  },
}
function placeName(id) {
  return id === 'dorm' ? `${HOUSES[me.house].name} 기숙사` : PLACES[id].name
}

const ACTS = {
  observe: {
    min: 30,
    name: '별 관측',
    desc: '별가루 2~3 · 피로 +10',
    xpMul: 1.3,
    ev: 0.4,
    run() {
      const g = rollMats(2 + Math.floor(Math.random() * 2), { dust: 1 })
      addMats(g)
      addFatigue(10)
      return matSummary(g)
    },
  },
  study_mag: {
    min: 30,
    name: '마법서 자습',
    desc: '경험치를 많이 얻어요 · 피로 +8',
    xpMul: 1.6,
    ev: 0.35,
    run() {
      addFatigue(8)
      return ''
    },
  },
  study_spi: {
    min: 30,
    name: '명상 독서',
    desc: '경험치 · 피로 −5',
    xpMul: 1.2,
    ev: 0.35,
    run() {
      me.fatigue = Math.max(0, me.fatigue - 5)
      return '피로 −5'
    },
  },
  gather: {
    min: 20,
    name: '재료 채집',
    desc: '재료 5~8개 · 피로 +10',
    xpMul: 0.8,
    ev: 0.3,
    run() {
      const g = rollMats(5 + Math.floor(Math.random() * 4), {
        moss: 3,
        water: 3,
        nectar: 3,
        dust: 1,
      })
      addMats(g)
      addFatigue(10)
      return matSummary(g)
    },
  },
  walk: {
    min: 10,
    name: '산책',
    desc: '피로 −15 · 우연한 만남이 잦아요',
    xpMul: 0.5,
    ev: 0.7,
    run() {
      me.fatigue = Math.max(0, me.fatigue - 15)
      return '피로 −15'
    },
  },
  rest: {
    min: 60,
    name: '휴식',
    desc: '피로 −40',
    xpMul: 0.3,
    ev: 0.25,
    run() {
      const r = 40 + (me.profile?.background === 'wanderer' ? 10 : 0)
      me.fatigue = Math.max(0, me.fatigue - r)
      return `피로 −${r}`
    },
  },
  explore: {
    min: 25,
    name: '통로 탐색',
    desc: '재료 2~4개 · 피로 +12 · 무언가 발견할지도',
    ev: 0.6,
    run() {
      const g = rollMats(2 + Math.floor(Math.random() * 3), {
        moss: 2,
        dust: 2,
      })
      addMats(g)
      addFatigue(12)
      return matSummary(g)
    },
  },
  train: {
    min: 15,
    name: '실전 훈련',
    desc: '마물과 전투 · 피로 +20',
    battle: true,
  },
  deep: {
    min: 40,
    name: '깊은 층 도전',
    desc: '강한 마물 · 보상 1.6배 · 피로 +25',
    battle: true,
  },
}
// 이벤트 경험치: 레벨 × n (주고 나서 준 양을 돌려준다)
function evExp(n) {
  const x = Math.max(1, Math.round((me.level || 1) * n))
  gainExp(x)
  return x
}
function giveItem(id, n = 1) {
  addItem(id, n)
  return `${ITEMS[id].name} +${n}`
}
/* ---- 꿈결: 잠든 동안 6~10시간 이어지는 활동 ---- */
const DREAM_MIN_H = 6,
  DREAM_MAX_H = 10
const DREAM_MODES = {
  dream_review: {
    label: '수업 복습',
    icon: '📖',
    d: '꿈속 강의실에서 오늘 배운 것을 되짚어요.',
    est: (h) =>
      `무작위 능력치 +1 × ${dreamReviewStats(h)} (${me && HOUSES[me.house] ? '기숙사 능력치 ' + STATS[HOUSES[me.house].stat] + ' 우대' : '기숙사 능력치 우대'}) · 경험치 +${dreamReviewExp(h)} · 피로 −${h * 4}`,
  },
  dream_explore: {
    label: '꿈속 탐사',
    icon: '🌙',
    d: '꿈의 세계를 헤매며 이것저것 주워 와요. 꿈속의 일이 잘 일어나요.',
    est: (h) =>
      `재료 ${dreamMats(h)}개 · 금화 약 ${h * (8 + me.level)} · 경험치 +${actExp(ACTS.dream_explore, { h })} · 피로 −${h * 3} · 가끔 알이나 영약`,
  },
}
// 수업 복습 능력치: 6시간 7 · 7시간 8 · 8시간 9 · 9시간 10 · 10시간 11
function dreamReviewStats(h) {
  return dreamHours({ h }) + 1
}
const DREAM_MAIN_W = 1.6 // 기숙사 주 능력치 가중치 (나머지는 1) → 주 능력치 약 35%, 나머지 각 약 22%
function dreamStatPick() {
  const ks = Object.keys(STATS),
    main = me && HOUSES[me.house] ? HOUSES[me.house].stat : null
  const w = ks.map((k) => (k === main ? DREAM_MAIN_W : 1)),
    sum = w.reduce((a, b) => a + b, 0)
  let r = Math.random() * sum
  for (let i = 0; i < ks.length; i++) {
    r -= w[i]
    if (r < 0) return ks[i]
  }
  return ks[ks.length - 1]
}
function dreamReviewExp(h) {
  return actExp(ACTS.dream_review, { h })
}
function dreamMats(h) {
  return Math.round(h * 1.5)
}
// 활동 경험치: 레벨 × 걸린 분 × EXP_K × 활동별 배율 (꿈결은 시간이 길어서 배율이 낮다)
const EXP_K = 0.6
function actExp(A, task) {
  if (!A || A.battle || !me) return 0
  const m = task && task.h ? task.h * 60 : A.min
  return Math.max(
    1,
    Math.round(
      (me.level || 1) *
        m *
        EXP_K *
        (A.xpMul ?? 1) *
        (A.dream && typeof roomCozyBonus === 'function'
          ? 1 + roomCozyBonus()
          : 1),
    ),
  )
} // 꿈결은 내 방의 아늑함만큼 더
let dreamSel = { mode: 'dream_review', h: 8 }
function dreamHours(t) {
  return Math.min(
    DREAM_MAX_H,
    Math.max(DREAM_MIN_H, Math.round(Number(t && t.h) || DREAM_MIN_H)),
  )
}
function startDream() {
  if (me.task) return
  if (me.lec) {
    toast(
      '수업을 듣는 중에는 꿈결에 빠질 수 없어요. 수업이 끝난 뒤에 해 주세요.',
    )
    return
  }
  const id = DREAM_MODES[dreamSel.mode] ? dreamSel.mode : 'dream_review',
    h = dreamHours({ h: dreamSel.h }),
    now = Date.now()
  me.task = { id, place: 'dorm', start: now, end: now + h * 3600000, h }
  pushLog(
    `${placeName('dorm')}: 꿈결 · ${DREAM_MODES[id].label} 시작 (${h}시간)`,
  )
  save()
  render()
  toast(`꿈결 · ${DREAM_MODES[id].label} 시작 · ${h}시간 뒤에 깨어나요`)
}
function dreamPanel() {
  const busy = !!me.task || !!me.lec,
    M = DREAM_MODES[dreamSel.mode]
  return `<div class="dreambox stack">
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">꿈결 · ${DREAM_MIN_H}~${DREAM_MAX_H}시간</span><span class="muted" style="font-size:12px">자기 전에 걸어 두면 좋아요</span></div>
    <p class="muted" style="margin:0;font-size:13px">기숙사 침대에 누워 꿈결에 빠져요. 잠든 동안 한 가지를 골라 할 수 있고, 일어나면 결과를 받아요.</p>
    <div class="chips wide">${Object.entries(DREAM_MODES)
      .map(
        ([k, D]) =>
          `<button class="pick" data-dream-mode="${k}" aria-pressed="${dreamSel.mode === k}"><span class="t">${D.icon} ${D.label}</span><span class="d">${D.d}</span></button>`,
      )
      .join('')}</div>
    <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:13px">잠잘 시간</span>
      ${Array.from(
        { length: DREAM_MAX_H - DREAM_MIN_H + 1 },
        (_, i) => DREAM_MIN_H + i,
      )
        .map(
          (h) =>
            `<button class="pick" data-dream-h="${h}" aria-pressed="${dreamSel.h === h}" style="padding:4px 12px"><span class="t num">${h}시간</span></button>`,
        )
        .join('')}</div>
    <div class="notice" style="font-size:13px"><b style="color:var(--brass);font-weight:600">${M.icon} ${M.label} · ${dreamSel.h}시간</b> <span class="muted">· ${M.est(dreamSel.h)}</span></div>
    <button class="btn primary" data-dream="start" ${busy ? 'disabled' : ''}>${busy ? (me.lec && !me.task ? '수업 중에는 꿈결에 빠질 수 없어요' : '다른 활동이 진행 중이에요') : `꿈결에 빠지기 (${dreamSel.h}시간)`}</button>
  </div>`
}
Object.assign(ACTS, {
  dream_review: {
    min: DREAM_MIN_H * 60,
    dream: true,
    name: '꿈결 · 수업 복습',
    desc: '잠든 동안 수업을 복습해요',
    xpMul: 0.4,
    ev: 0.3,
    evWhere: 'dream',
    run(t) {
      const h = dreamHours(t)
      me.fatigue = Math.max(0, me.fatigue - h * 4)
      // 복습한 만큼 몸에 익어요: (잠든 시간 + 1)번, 한 번에 +1씩 무작위 능력치에. 기숙사 주 능력치가 조금 더 잘 나와요.
      const ks = Object.keys(STATS),
        got = {}
      for (let i = 0; i < dreamReviewStats(h); i++) {
        const k = dreamStatPick()
        me.stats[k] = (me.stats[k] || 0) + 1
        got[k] = (got[k] || 0) + 1
      }
      return `${ks
        .filter((k) => got[k])
        .map((k) => `${STATS[k]} +${got[k]}`)
        .join(' · ')} · 피로 −${h * 4}`
    },
  },
  dream_explore: {
    min: DREAM_MIN_H * 60,
    dream: true,
    name: '꿈결 · 꿈속 탐사',
    desc: '잠든 동안 꿈의 세계를 탐사해요',
    xpMul: 0.2,
    ev: 0.85,
    evWhere: 'dream',
    run(t) {
      const h = dreamHours(t),
        g = rollMats(dreamMats(h), { moss: 2, water: 2, nectar: 2, dust: 2 })
      addMats(g)
      const gold = Math.round(h * (8 + me.level) * rnd(0.8, 1.2))
      me.gold += gold
      me.fatigue = Math.max(0, me.fatigue - h * 3)
      const extra = []
      if (Math.random() < h * 0.025) {
        addEgg('normal')
        extra.push('사역마의 알 1')
      }
      if (Math.random() < h * 0.03) {
        addItem('elixir', 1)
        extra.push('별빛 영약 1')
      }
      return `${matSummary(g)}, 금화 +${gold}${extra.length ? ', ' + extra.join(', ') : ''}, 피로 −${h * 3}`
    },
  },
})
Object.assign(ACTS, {
  forest_walk: {
    min: 30,
    name: '숲길 탐사',
    desc: '달빛 이끼·꽃꿀 4~6개 · 피로 +12 · 숲의 일이 잘 일어나요',
    ev: 0.55,
    run() {
      const g = rollMats(4 + Math.floor(Math.random() * 3), {
        moss: 4,
        nectar: 3,
        water: 1,
      })
      addMats(g)
      addFatigue(12)
      return matSummary(g)
    },
  },
  forest_talk: {
    min: 40,
    name: '고목의 속삭임 듣기',
    desc: '경험치를 많이 얻어요 · 피로 +8',
    xpMul: 1.6,
    ev: 0.35,
    run() {
      addFatigue(8)
      return ''
    },
  },
  forest_hunt: {
    min: 25,
    name: '숲의 마물 사냥',
    desc: '숲의 마물과 전투 · 보상 1.2배 · 피로 +20',
    battle: true,
    pool: 'forest',
    lvAdd: 1,
    mult: 1.2,
  },
  lake_shore: {
    min: 30,
    name: '호숫가 탐사',
    desc: '맑은 샘물 3~5 · 별가루가 섞여 있기도 · 피로 +10',
    ev: 0.5,
    run() {
      const g = rollMats(3 + Math.floor(Math.random() * 3), { water: 1 })
      if (Math.random() < 0.6) g.push('dust')
      if (Math.random() < 0.25) g.push('dust')
      addMats(g)
      addFatigue(10)
      return matSummary(g)
    },
  },
  lake_fish: {
    min: 25,
    name: '별빛 낚시',
    desc: '무엇이 걸릴지 몰라요 · 피로 +6',
    xpMul: 0.8,
    ev: 0.35,
    run() {
      const t = this._run()
      return `${t} · ${catchFish()}`
    },
    _run() {
      addFatigue(6)
      bump('fish')
      const r = Math.random()
      if (r < 0.35) {
        dexAdd('fish', 'silver')
        const g = 15 + Math.floor(Math.random() * 46)
        me.gold += g
        return `반짝이는 은화 주머니 · 금화 +${g}`
      }
      if (r < 0.6) {
        dexAdd('fish', 'bundle')
        const g = rollMats(3 + Math.floor(Math.random() * 2), {
          water: 2,
          dust: 1,
          moss: 1,
        })
        addMats(g)
        return `물에 젖은 꾸러미 · ${matSummary(g)}`
      }
      if (r < 0.75) {
        dexAdd('fish', 'letter')
        me.potions += 2
        return '병에 담긴 편지… 가 아니라 회복 물약 +2'
      }
      if (r < 0.85) {
        dexAdd('fish', 'bluefish')
        me.manaPotions = (me.manaPotions || 0) + 2
        return '푸르게 빛나는 물고기 · 마나 물약 +2'
      }
      if (r < 0.93) {
        dexAdd('fish', 'weed')
        return `물풀에 감긴 병 · ${giveItem('purify')}`
      }
      if (r < 0.97) {
        dexAdd('fish', 'lord')
        const lx = (me.level || 1) * 15
        gainExp(lx)
        return `호수의 주인 같은 거대한 물고기! 놓쳤지만 경험치 +${lx}`
      }
      dexAdd('fish', 'koi')
      return `별을 삼킨 황금 잉어! · ${giveItem('elixir')}`
    },
  },
  lake_still: {
    min: 40,
    name: '수면 위 명상',
    desc: '경험치 · 피로 −10',
    xpMul: 1.2,
    ev: 0.3,
    run() {
      me.fatigue = Math.max(0, me.fatigue - 10)
      return '피로 −10'
    },
  },
  ruin_dig: {
    min: 45,
    name: '폐허 발굴',
    desc: '금화·별가루 · 가끔 귀한 물건 · 피로 +15',
    ev: 0.45,
    run() {
      addFatigue(15)
      const g = 30 + Math.floor(Math.random() * 71)
      me.gold += g
      const m = rollMats(2 + Math.floor(Math.random() * 3), {
        dust: 2,
        moss: 1,
      })
      addMats(m)
      let extra = ''
      if (Math.random() < 0.02) {
        extra += `, ✦ 잔해 속에서 ${giveGear('acc', 'seal')}을(를) 찾았어요!`
      }
      if (Math.random() < 0.03) {
        addEgg('normal')
        extra += ', 흙 속에서 사역마의 알을 찾았어요!'
      }
      const r = Math.random()
      if (r < 0.08) extra = `, ${giveItem('elixir')}`
      else if (r < 0.23) extra = `, ${giveItem('flash')}`
      else if (r < 0.33) extra = `, ${giveItem('purify')}`
      return `금화 +${g}, ${matSummary(m)}${extra}`
    },
  },
  ruin_read: {
    min: 50,
    name: '옛 문장 해독',
    desc: '경험치를 아주 많이 얻어요 · 피로 +10',
    xpMul: 1.8,
    ev: 0.35,
    run() {
      addFatigue(10)
      return ''
    },
  },
  ruin_guard: {
    min: 35,
    name: '폐허의 수호자와 대결',
    desc: '강한 수호자 · 보상 1.8배 · 피로 +25',
    battle: true,
    pool: 'ruins',
    lvAdd: 3,
    mult: 1.8,
  },
  cliff_fly: {
    min: 35,
    name: '바람 타기 연습',
    desc: '경험치를 많이 얻어요 · 피로 +15',
    xpMul: 1.5,
    ev: 0.4,
    run() {
      addFatigue(15)
      return ''
    },
  },
  cliff_nest: {
    min: 30,
    name: '절벽 둥지 탐사',
    desc: '별가루·꽃꿀 3~4개 · 가끔 금화 · 피로 +12',
    ev: 0.5,
    run() {
      const g = rollMats(3 + Math.floor(Math.random() * 2), {
        dust: 2,
        nectar: 1,
      })
      addMats(g)
      addFatigue(12)
      let extra = ''
      if (Math.random() < 0.03) {
        extra += `, ✦ 둥지에서 ${giveGear('acc', 'feather')}을(를) 찾았어요!`
      }
      if (Math.random() < 0.05) {
        addEgg('griffon')
        extra += ', 둥지에서 그리폰의 알을 찾았어요!'
      }
      if (Math.random() < 0.12) {
        me.gold += 80
        extra = ', 그리폰이 모아 둔 금화 +80'
      }
      return matSummary(g) + extra
    },
  },
})
for (const c of CLASSES)
  ACTS[c.id] = {
    min: 60,
    name: c.name,
    desc: c.desc,
    ev: 0.25,
    run() {
      return classGain(c)
    },
  }

/* 탐험 이벤트: where = 장소 id 목록 (없으면 어디서나) */
const EVENTS = [
  {
    where: ['dream'],
    title: '끝없는 서가',
    text: '꿈속에서 천장이 보이지 않는 도서관에 서 있어요. 책들이 저마다 작은 목소리로 자기 이야기를 속삭여요.',
    choices: [
      {
        label: '아무 책이나 펼쳐 본다',
        go() {
          const x = evExp(12)
          return `읽은 적 없는 별의 문자가 이상하게 술술 읽혔어요. 경험치 +${x}.`
        },
      },
      {
        label: '사서를 따라간다',
        go() {
          const g = rollMats(2, { dust: 1 })
          addMats(g)
          return `얼굴이 보이지 않는 사서가 서가 끝에서 반짝이는 가루를 쥐여 줬어요. ${matSummary(g)}.`
        },
      },
    ],
  },
  {
    where: ['dream'],
    title: '거꾸로 흐르는 호수',
    text: '하늘에 호수가 떠 있고, 발밑에는 별이 흘러가요. 물방울이 위로 떨어지고 있어요.',
    choices: [
      {
        label: '위로 손을 뻗어 물을 뜬다',
        go() {
          const g = rollMats(3, { water: 1 })
          addMats(g)
          return `손바닥에 차가운 물이 고였어요. 깨어 보니 병 속에 담겨 있었어요. ${matSummary(g)}.`
        },
      },
      {
        label: '발밑의 별을 줍는다',
        go() {
          if (Math.random() < 0.35) {
            addItem('elixir', 1)
            return '별 하나가 손안에서 따뜻하게 녹아 물약이 되었어요. 별빛 영약 +1.'
          }
          const g = rollMats(1, { dust: 1 })
          addMats(g)
          return `별은 손가락 사이로 부서졌지만, 가루가 조금 남았어요. ${matSummary(g)}.`
        },
      },
    ],
  },
  {
    where: ['dream'],
    title: '거울 속의 나',
    text: '복도 끝 거울 속에서 내가 먼저 말을 걸어 와요. "오늘은 뭘 배웠어?"',
    choices: [
      {
        label: '솔직하게 이야기한다',
        go() {
          gainExp(40)
          return '거울 속의 나와 한참 이야기했어요. 마음이 조금 정리됐어요. 경험치 +40.'
        },
      },
      {
        label: '마법으로 겨뤄 본다',
        go() {
          const x = evExp(8)
          me.fatigue = Math.min(100, me.fatigue + 5)
          return `서로 똑같은 주문을 쏘다가 둘 다 웃음이 터졌어요. 경험치 +${x}, 피로 +5.`
        },
      },
    ],
  },
  {
    where: ['dream'],
    title: '구름 위의 둥지',
    text: '구름을 밟고 올라가니 솜털 같은 둥지에 알 하나가 놓여 있어요. 아무도 지키고 있지 않아요.',
    choices: [
      {
        label: '조심스럽게 품어 본다',
        go() {
          if (Math.random() < 0.2) {
            addEgg('normal')
            return '알이 꿈에서 빠져나와 베개 옆에 놓여 있었어요! 사역마의 알 +1.'
          }
          gainExp(20)
          return '알이 따뜻하게 두근거리다가 구름 속으로 사라졌어요. 경험치 +20.'
        },
      },
      {
        label: '둥지를 그대로 둔다',
        go() {
          me.fatigue = Math.max(0, me.fatigue - 10)
          return '주인이 곧 돌아올 거예요. 구름 위에서 한숨 더 잤어요. 피로 −10.'
        },
      },
    ],
  },
  {
    where: ['dream'],
    title: '꿈을 파는 상인',
    text: '별무늬 망토를 두른 상인이 작은 보따리를 펼쳐요. "꿈속 물건은 깨어나도 남는답니다. 금화 50이면 하나 골라 가요."',
    choices: [
      {
        label: '금화 50을 낸다',
        go() {
          if (me.gold < 50)
            return '주머니가 비어 있었어요. 상인이 웃으며 다음에 오라고 했어요.'
          me.gold -= 50
          const ids = Object.keys(ITEMS),
            id = ids[Math.floor(Math.random() * ids.length)]
          addItem(id, 1)
          return `금화 −50. 보따리에서 ${ITEMS[id].name}을(를) 골랐어요. 깨어나 보니 정말 가방에 들어 있었어요.`
        },
      },
      {
        label: '정중히 거절한다',
        go() {
          return '상인은 모자를 살짝 들어 인사하고 안개 속으로 사라졌어요.'
        },
      },
    ],
  },
  {
    where: ['library'],
    title: '떨어진 수첩',
    text: '서가 사이 바닥에 낡은 가죽 수첩이 떨어져 있어요. 표지에 이름은 없고, 안쪽에 빼곡한 주문식이 보여요.',
    choices: [
      {
        label: '주인을 찾아 돌려준다',
        go() {
          me.gold += 30
          return '3학년 선배의 수첩이었어요. 고맙다며 금화 30을 건네줬어요.'
        },
      },
      {
        label: '몰래 조금 읽어 본다',
        go() {
          const x = evExp(8)
          if (Math.random() < 0.35) {
            addFatigue(10)
            return `흥미로운 주문식이었어요. 경험치 +${x}. 하지만 주인에게 들켜 한참 사과했어요. 피로 +10.`
          }
          return `흥미로운 주문식이었어요. 경험치 +${x}.`
        },
      },
    ],
  },
  {
    where: ['library'],
    title: '교수님의 심부름',
    text: '결계학 교수님이 무거운 책 상자를 들고 서고 계단 앞에서 난처해하고 있어요.',
    choices: [
      {
        label: '돕는다',
        go() {
          gainExp(30)
          addFatigue(8)
          return '상자를 연구실까지 옮겨 드렸어요. 결계 이야기를 잔뜩 들었어요. 경험치 +30, 피로 +8.'
        },
      },
      {
        label: '못 본 척 지나간다',
        go() {
          return '조용히 지나쳤어요. 아무 일도 일어나지 않았어요.'
        },
      },
    ],
  },
  {
    where: ['library'],
    title: '금서 구역의 속삭임',
    text: '잠겨 있어야 할 금서 구역의 문이 조금 열려 있어요. 안쪽에서 누군가 이름을 부르는 듯한 소리가 들려요.',
    choices: [
      {
        label: '들어가 본다',
        go() {
          if (Math.random() < 0.5) {
            const x = evExp(20)
            return `빛나는 책 한 권이 스스로 펼쳐졌어요. 경험치 +${x}.`
          }
          addFatigue(20)
          return '사서에게 붙잡혀 반성문을 썼어요. 피로 +20.'
        },
      },
      {
        label: '문을 닫고 돌아선다',
        go() {
          gainExp(5)
          return '문을 닫자 속삭임도 멈췄어요. 경험치 +5.'
        },
      },
    ],
  },
  {
    where: ['library'],
    title: '바람에 넘어가는 주문서',
    text: '창문으로 들어온 바람에 펼쳐진 주문서가 저절로 넘어가요. 한 페이지가 유난히 눈에 들어와요.',
    choices: [
      {
        label: '끝까지 읽는다',
        go() {
          gainExp(40)
          return '어려운 이론이 한순간에 이해됐어요. 경험치 +40.'
        },
      },
    ],
  },
  {
    where: ['library', 'dorm'],
    title: '졸고 있는 고양이',
    text: '서가 사이에서 별무늬 고양이가 졸고 있어요. 학원 사람들은 이 고양이가 아주 오래 살았다고 해요.',
    choices: [
      {
        label: '살며시 쓰다듬는다',
        go() {
          me.fatigue = Math.max(0, me.fatigue - 10)
          return '고양이가 골골거렸어요. 마음이 편해졌어요. 피로 −10.'
        },
      },
      {
        label: '꽃꿀을 나눠 준다',
        need: () => matCount('nectar') >= 1,
        needText: '꽃꿀 1 필요',
        go() {
          me.mats.nectar--
          addMats(['dust', 'dust', 'dust'])
          return '고양이가 꿀을 핥더니 반짝이는 가루를 털어냈어요. 별가루 +3.'
        },
      },
    ],
  },
  {
    where: ['garden'],
    title: '빛나는 버섯 군락',
    text: '정원 구석, 나무 그늘 아래에서 푸르게 빛나는 버섯과 이끼를 발견했어요.',
    choices: [
      {
        label: '조심스럽게 모은다',
        go() {
          addMats(['moss', 'moss', 'moss'])
          return '달빛 이끼 +3.'
        },
      },
    ],
  },
  {
    where: ['garden'],
    title: '길 잃은 꽃 요정',
    text: '손바닥만 한 요정이 꽃잎 위에서 울고 있어요. 집으로 가는 길을 잃었대요.',
    choices: [
      {
        label: '길을 찾아 준다',
        go() {
          addMats(['nectar', 'nectar', 'water', 'water'])
          addFatigue(5)
          return '요정이 고맙다며 꽃꿀과 맑은 샘물을 줬어요. 꽃꿀 +2, 맑은 샘물 +2, 피로 +5.'
        },
      },
      {
        label: '그냥 지나간다',
        go() {
          addFatigue(5)
          return '요정이 화가 나서 머리카락을 잡아당겼어요. 피로 +5.'
        },
      },
    ],
  },
  {
    where: ['garden', 'observatory'],
    title: '물에 비친 별자리',
    text: '연못 수면에 별자리 하나가 또렷하게 비쳐요. 나를 비추는 운명의 성좌예요.',
    choices: [
      {
        label: '가만히 바라본다',
        go() {
          const x = evExp(12)
          return `${TRAITS[me.trait]?.name || '별자리'}가 잠시 더 밝게 빛났어요. 경험치 +${x}.`
        },
      },
    ],
  },
  {
    where: ['observatory'],
    title: '유성우',
    text: '하늘에서 별이 비처럼 쏟아져요. 떨어지는 별에 소원을 빌 수 있을 것 같아요.',
    choices: [
      {
        label: '강해지고 싶어',
        go() {
          const x = evExp(8)
          addMats(['dust', 'dust', 'dust'])
          return `손끝이 뜨거워졌어요. 경험치 +${x}, 별가루 +3.`
        },
      },
      {
        label: '건강하고 싶어',
        go() {
          me.fatigue = Math.max(0, me.fatigue - 20)
          addMats(['dust', 'dust', 'dust'])
          return '몸이 가벼워졌어요. 피로 −20, 별가루 +3.'
        },
      },
      {
        label: '부자가 되고 싶어',
        go() {
          me.gold += 50
          addMats(['dust', 'dust'])
          return '발밑에서 금화가 반짝였어요. 금화 +50, 별가루 +2.'
        },
      },
    ],
  },
  {
    where: ['observatory'],
    title: '늙은 천문학자',
    text: '망원경 옆에서 하얀 수염의 천문학자가 남십자성 이야기를 들려주겠다고 해요.',
    choices: [
      {
        label: '이야기를 듣는다',
        go() {
          gainExp(30)
          return '가장 희미한 별이 왜 이마이라 불리는지 들었어요. 경험치 +30.'
        },
      },
      {
        label: '정중히 사양한다',
        go() {
          return '천문학자가 껄껄 웃으며 손을 흔들었어요.'
        },
      },
    ],
  },
  {
    where: ['dungeon'],
    title: '숨겨진 보물상자',
    text: '무너진 벽 너머에 먼지 쌓인 보물상자가 있어요. 자물쇠는 녹슬어 있어요.',
    choices: [
      {
        label: '연다',
        go() {
          if (Math.random() < 0.7) {
            me.gold += 60
            me.potions++
            return '상자 안에서 금화 60과 회복 물약을 찾았어요!'
          }
          pendingBattle = {
            name: '미믹 마도서',
            house: 'pyra',
            level: me.level + 1,
            stats: scaledStats('pyra', me.level + 1),
          }
          return '상자가 입을 쩍 벌렸어요. 미믹이에요!'
        },
      },
      {
        label: '그냥 둔다',
        go() {
          return '왠지 불길한 느낌이 들어 그대로 두었어요.'
        },
      },
    ],
  },
  {
    where: ['dungeon'],
    title: '부서진 석상의 문양',
    text: '미궁 벽에 반쯤 부서진 기사 석상이 서 있어요. 방패에 결계 문양이 새겨져 있어요.',
    choices: [
      {
        label: '문양을 따라 그려 본다',
        go() {
          const x = evExp(10)
          return `결계를 짜는 법을 조금 알 것 같아요. 경험치 +${x}.`
        },
      },
    ],
  },
  {
    where: ['dorm'],
    title: '같은 탑 선배',
    text: '휴게실에서 같은 탑 선배가 말을 걸어요. 신입생 시절 이야기를 해 주겠대요.',
    choices: [
      {
        label: '조언을 듣는다',
        go() {
          gainExp(20)
          return '실전 훈련 요령을 배웠어요. 경험치 +20.'
        },
      },
      {
        label: '물약을 얻는다',
        go() {
          me.potions++
          return '선배가 쓰다 남은 물약을 줬어요. 회복 물약 +1.'
        },
      },
    ],
  },
  {
    where: ['forest'],
    title: '길 잃은 아기 사슴',
    text: '덤불 사이에서 별무늬 아기 사슴이 떨고 있어요. 어미를 잃은 것 같아요.',
    choices: [
      {
        label: '어미를 찾아 준다',
        go() {
          addFatigue(5)
          gainExp(20)
          addMats(['nectar', 'nectar'])
          return '숲 깊은 곳에서 어미 사슴을 만났어요. 어미가 꽃꿀이 가득한 덤불로 안내해 줬어요. 경험치 +20, 꽃꿀 +2.'
        },
      },
      {
        label: '조용히 물러난다',
        go() {
          return '사슴이 놀라지 않게 살금살금 물러났어요.'
        },
      },
    ],
  },
  {
    where: ['forest'],
    title: '속이 빈 고목',
    text: '거대한 고목 밑동에 사람 팔이 들어갈 만한 구멍이 뚫려 있어요. 안쪽에서 무언가 반짝여요.',
    choices: [
      {
        label: '손을 넣어 본다',
        go() {
          if (Math.random() < 0.6) {
            me.gold += 40
            addMats(['dust'])
            return '누군가 숨겨 둔 주머니였어요. 금화 +40, 별가루 +1.'
          }
          addFatigue(15)
          return '벌집이었어요! 정신없이 도망쳤어요. 피로 +15.'
        },
      },
      {
        label: '그냥 둔다',
        go() {
          return '고목이 살짝 웃은 것 같았어요.'
        },
      },
    ],
  },
  {
    where: ['forest'],
    title: '나무들의 회의',
    text: '바람도 없는데 고목들이 일제히 흔들리며 웅성거려요. 무슨 이야기를 나누는 것 같아요.',
    choices: [
      {
        label: '귀를 기울인다',
        go() {
          const x = evExp(12)
          return `학원이 세워지기 전의 이야기를 들었어요. 경험치 +${x}.`
        },
      },
      {
        label: '끼어든다',
        go() {
          if (Math.random() < 0.5) {
            return `나무들이 대견하다며 나무껍질에 싼 약초를 줬어요. ${giveItem('hipot')}.`
          }
          addFatigue(10)
          return '나무들이 버릇없다며 나뭇가지로 이마를 톡 쳤어요. 피로 +10.'
        },
      },
    ],
  },
  {
    where: ['lake'],
    title: '물 위를 걷는 빛',
    text: '작은 빛 하나가 수면 위를 통통 튀며 건너가요. 따라오라는 듯 멈췄다 가기를 반복해요.',
    choices: [
      {
        label: '따라간다',
        go() {
          me.manaPotions = (me.manaPotions || 0) + 2
          return '빛이 사라진 자리에 푸른 물약이 떠 있었어요. 마나 물약 +2.'
        },
      },
      {
        label: '물가에서 지켜본다',
        go() {
          gainExp(12)
          return '빛은 호수 한가운데에서 별이 되어 하늘로 올라갔어요. 경험치 +12.'
        },
      },
    ],
  },
  {
    where: ['lake'],
    title: '호수의 요정',
    text: '물안개 사이로 투명한 요정이 나타나 동전을 던지면 소원을 들어주겠대요.',
    choices: [
      {
        label: '금화를 던진다 (금화 10)',
        need: () => me.gold >= 10,
        needText: '금화 10 필요',
        go() {
          me.gold -= 10
          if (Math.random() < 0.5) {
            me.gold += 60
            return '요정이 금화를 여섯 배로 돌려줬어요! 금화 +50.'
          }
          return `요정이 물병 하나를 건넸어요. ${giveItem('purify')}.`
        },
      },
      {
        label: '인사만 한다',
        go() {
          me.fatigue = Math.max(0, me.fatigue - 5)
          return '요정이 웃으며 물보라를 뿌렸어요. 시원해요. 피로 −5.'
        },
      },
    ],
  },
  {
    where: ['ruins'],
    title: '봉인된 석판',
    text: '무너진 벽 아래에서 빛나는 문자가 새겨진 석판을 찾았어요. 봉인이 반쯤 풀려 있어요.',
    choices: [
      {
        label: '해독해 본다',
        go() {
          if (Math.random() < 0.55) {
            const x = evExp(20)
            return `옛 주문식이었어요! 경험치 +${x}.`
          }
          pendingBattle = {
            name: '깨어난 폐허의 수호 기사',
            house: 'luna',
            level: me.level + 2,
            stats: scaledStats('luna', me.level + 2),
          }
          return '봉인이 풀리며 갑옷 기사가 일어섰어요!'
        },
      },
      {
        label: '손대지 않는다',
        go() {
          gainExp(5)
          return '현명한 선택이었을지도 몰라요. 경험치 +5.'
        },
      },
    ],
  },
  {
    where: ['ruins'],
    title: '다섯 번째 탑의 일기',
    text: "부서진 서가에서 너덜너덜한 일기장이 나왔어요. 첫 장에 '다섯 번째 탑의 마지막 학생'이라고 적혀 있어요.",
    choices: [
      {
        label: '끝까지 읽는다',
        go() {
          gainExp(40)
          return '탑이 무너진 밤의 이야기가 적혀 있었어요. 경험치 +40.'
        },
      },
      {
        label: '덮어 둔다',
        go() {
          return '누군가의 비밀은 그대로 두기로 했어요.'
        },
      },
    ],
  },
  {
    where: ['cliff'],
    title: '그리폰의 깃털',
    text: '절벽 끝 바위틈에 금빛 깃털 하나가 꽂혀 있어요. 바람이 세서 손이 닿을 듯 말 듯 해요.',
    choices: [
      {
        label: '손을 뻗는다',
        go() {
          if (Math.random() < 0.7) {
            const x = evExp(10)
            return `깃털을 잡는 순간 몸이 가벼워졌어요. 경험치 +${x}.`
          }
          addFatigue(15)
          return '바람에 휘청여 겨우 버텼어요. 피로 +15.'
        },
      },
      {
        label: '포기한다',
        go() {
          return '깃털은 바람을 타고 하늘로 날아갔어요.'
        },
      },
    ],
  },
  {
    where: ['cliff'],
    title: '거센 돌풍',
    text: '갑자기 몸이 날아갈 듯한 돌풍이 불어와요.',
    choices: [
      {
        label: '버틴다',
        go() {
          const x = evExp(10)
          addFatigue(10)
          return `결계를 펼쳐 끝까지 버텼어요. 경험치 +${x}, 피로 +10.`
        },
      },
      {
        label: '바람에 몸을 맡긴다',
        go() {
          const x = evExp(10)
          if (Math.random() < 0.5) {
            addFatigue(20)
            return `멋지게 날았지만 착지에 실패했어요. 경험치 +${x}, 피로 +20.`
          }
          return `새처럼 날아올랐다 사뿐히 내려앉았어요. 경험치 +${x}.`
        },
      },
    ],
  },
  {
    where: ['dorm'],
    title: '한밤의 야식 파티',
    text: '자정이 넘었는데 휴게실에서 맛있는 냄새가 나요. 몰래 야식 파티가 열리고 있어요.',
    choices: [
      {
        label: '참여한다 (금화 10)',
        need: () => me.gold >= 10,
        needText: '금화 10 필요',
        go() {
          me.gold -= 10
          me.fatigue = Math.max(0, me.fatigue - 15)
          return '실컷 웃고 떠들었어요. 피로 −15, 금화 −10.'
        },
      },
      {
        label: '그냥 잔다',
        go() {
          me.fatigue = Math.max(0, me.fatigue - 5)
          return '푹 잤어요. 피로 −5.'
        },
      },
    ],
  },
  {
    title: '떠돌이 행상인',
    text: '망토를 깊게 눌러쓴 행상인이 다가와요. 마나 물약을 싸게 팔겠대요.',
    choices: [
      {
        label: '산다 (금화 15)',
        need: () => me.gold >= 15,
        needText: '금화 15 필요',
        go() {
          me.gold -= 15
          me.manaPotions = (me.manaPotions || 0) + 1
          return '마나 물약 +1. 행상인은 어느새 사라졌어요.'
        },
      },
      {
        label: '지나친다',
        go() {
          return '행상인이 어깨를 으쓱하고 사라졌어요.'
        },
      },
    ],
  },
]
let mapSel = 'hall'
let pendingEvent = null // {ev, result}
let pendingBattle = null
function scaledStats(house, lvl) {
  const b = HOUSES[house].base,
    st = {}
  for (const k in b) st[k] = Math.round(b[k] + (lvl - 1) * 1.6)
  return st
}

// 지도 좌표 (viewBox 360 × 440). 네 탑은 남십자성처럼 십자의 끝에 선다.
const TOWER_POS = {
  pyra: [180, 36],
  undine: [180, 398],
  sylva: [326, 200],
  luna: [34, 200],
}
const WILD_TINT = {
  forest: '#6fae7e',
  lake: '#5aa0e0',
  ruins: '#9aa1b0',
  cliff: '#c9d3e3',
}
const PLACE_XY = {
  observatory: [180, 112],
  library: [104, 200],
  hall: [180, 200],
  garden: [256, 200],
  shop: [128, 268],
  craft: [232, 268],
  dungeon: [180, 318],
  forest: [66, 124],
  lake: [284, 134],
  ruins: [72, 306],
  cliff: [316, 62],
}
function placeXY(id) {
  return id === 'dorm' ? TOWER_POS[me.house] : PLACE_XY[id]
}
function mapStars() {
  let seed = 7,
    out = ''
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 90; i++) {
    const x = 12 + r() * 336,
      y = 12 + r() * 416,
      s = r()
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.4 + s * 1.1).toFixed(2)}" opacity="${(0.25 + s * 0.6).toFixed(2)}"/>`
  }
  return out
}
const STAR4 = 'M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2 Z'
function mapSvg() {
  const lead = leaderHouse()
  const node = (id) => {
    const [x, y] = placeXY(id),
      pl = PLACES[id],
      sel = mapSel === id
    if (id === 'dorm') {
      const h = HOUSES[me.house],
        below = me.house !== 'undine'
      return `<g class="node tower mine${sel ? ' sel' : ''}" data-place="dorm" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${h.name} 기숙사" transform="translate(${x} ${y})" style="--tc:${h.color}">
        ${sel ? `<circle class="ring" r="24"/>` : ''}<rect x="-11" y="-11" width="22" height="22" transform="rotate(45)" class="tw"/>
        <path d="${STAR4}" transform="scale(.75)" class="core"/>
        <text y="${below ? 32 : -22}" class="lbl">내 기숙사</text><text y="${below ? 45 : -35}" class="sub2">${h.name}</text>${lead === me.house ? `<text y="${below ? -16 : 24}" class="crown">♛</text>` : ''}</g>`
    }
    const shop = !!pl.goto,
      wild = WILD_TINT[id]
    return `<g class="node${shop ? ' shop' : ''}${wild ? ' wild' : ''}${sel ? ' sel' : ''}"${wild ? ` style="--wc:${wild}"` : ''} data-place="${id}" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${pl.name}" transform="translate(${x} ${y})">
      ${sel ? `<circle class="ring" r="${shop ? 20 : 24}"/>` : ''}
      ${shop ? `<rect x="-11" y="-11" width="22" height="22" rx="4" class="bg"/>` : `<circle r="16" class="bg"/>`}
      <path d="${STAR4}" transform="scale(${shop ? 0.6 : 0.95})" class="core"/>
      <text y="${shop ? 28 : 31}" class="lbl">${pl.name}</text></g>`
  }
  const towers = Object.entries(TOWER_POS)
    .filter(([k]) => k !== me.house)
    .map(([k, [x, y]]) => {
      const h = HOUSES[k],
        below = k !== 'undine'
      return `<g class="tower" transform="translate(${x} ${y})" style="--tc:${h.color}" aria-hidden="true">
      <rect x="-8" y="-8" width="16" height="16" transform="rotate(45)" class="tw"/>
      <text y="${below ? 26 : -18}" class="sub2">${h.name}</text>${lead === k ? `<text y="${below ? -13 : 20}" class="crown">♛</text>` : ''}</g>`
    })
    .join('')
  const [cx, cy] = placeXY(me.task ? me.task.place : mapSel)
  return `<svg class="acmap" viewBox="0 0 360 440" role="group" aria-label="아스테리온 학원 지도">
    <defs>
      <radialGradient id="mbg" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#1c2533"/><stop offset="1" stop-color="#0f131a"/></radialGradient>
      <pattern id="mgrid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#c9a24a" stroke-opacity=".06" stroke-width=".6"/></pattern>
    </defs>
    <rect x="4" y="4" width="352" height="432" rx="14" fill="url(#mbg)" stroke="#8d6f2a" stroke-opacity=".7"/>
    <rect x="4" y="4" width="352" height="432" rx="14" fill="url(#mgrid)"/>
    <rect x="14" y="14" width="332" height="412" rx="10" fill="none" stroke="#8d6f2a" stroke-opacity=".35" stroke-dasharray="2 5"/>
    <g fill="#e9e1cf">${mapStars()}</g>
    <!-- 호수와 숲 -->
    <ellipse cx="284" cy="134" rx="40" ry="22" fill="#18314a" stroke="#2f5677" stroke-width="1"/>
    <path d="M258 132 q12 -5 24 0 t24 0" fill="none" stroke="#3d6c93" stroke-width=".8" opacity=".7"/>
    <g fill="#1f3a2b" stroke="#2f5a40" stroke-width=".8">
      <circle cx="282" cy="262" r="9"/><circle cx="296" cy="270" r="8"/><circle cx="286" cy="280" r="7"/><circle cx="304" cy="256" r="6"/><circle cx="270" cy="276" r="5"/>
      <circle cx="38" cy="104" r="9"/><circle cx="30" cy="124" r="7"/><circle cx="40" cy="146" r="8"/><circle cx="92" cy="104" r="8"/><circle cx="96" cy="128" r="6"/><circle cx="62" cy="88" r="7"/><circle cx="82" cy="150" r="6"/><circle cx="50" cy="160" r="5"/>
      <circle cx="104" cy="330" r="6"/><circle cx="36" cy="282" r="5"/>
    </g>
    <!-- 무너진 옛 탑 -->
    <g fill="#2a2f38" stroke="#4a5262" stroke-width=".8">
      <rect x="38" y="290" width="7" height="24" transform="rotate(-8 41 302)"/><rect x="100" y="292" width="6" height="16"/><rect x="46" y="328" width="20" height="5" transform="rotate(8 56 330)"/><rect x="88" y="326" width="6" height="11"/><rect x="62" y="274" width="5" height="9"/>
    </g>
    <!-- 바람의 절벽 -->
    <path d="M290 18 L300 26 L296 32 L340 40 M344 50 L338 60 L348 74 L340 82 L348 96" fill="none" stroke="#6b7486" stroke-width="1.4"/>
    <path d="M262 52 q8 -4 16 1 M268 74 q8 -4 16 1 M336 112 q6 -3 12 1" fill="none" stroke="#a9a393" stroke-width=".7" opacity=".6"/>    <!-- 길 -->
    <g fill="none" stroke-linecap="round">
      <path d="M180 36 V398 M34 200 H326 M180 200 L128 268 M180 200 L232 268" stroke="#26303f" stroke-width="12"/>
      <path d="M180 36 V398 M34 200 H326" stroke="#c9a24a" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="3 5"/>
      <path d="M180 200 L128 268 M180 200 L232 268" stroke="#a9a393" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 4"/>
      <path d="M104 200 Q86 166 66 124 M256 200 Q276 170 284 134 M284 134 Q300 96 316 62 M128 268 Q98 290 72 306" stroke="#252c37" stroke-width="7"/>
      <path d="M104 200 Q86 166 66 124 M256 200 Q276 170 284 134 M284 134 Q300 96 316 62 M128 268 Q98 290 72 306" stroke="#8a7a55" stroke-opacity=".5" stroke-width="1" stroke-dasharray="1.5 4"/>
    </g>
    ${towers}
    ${Object.keys(PLACES).map(node).join('')}
    <!-- 현재 위치 표식 -->
    <g class="pin${me.task && !taskDone() ? ' busy' : ''}" transform="translate(${cx} ${cy - 30})" aria-hidden="true"><path d="M0 0 L-6 -10 A7 7 0 1 1 6 -10 Z"/><circle cy="-13" r="2.6" class="pinhole"/></g>
    <!-- 나침반 -->
    <g transform="translate(46 392)" class="compass" aria-hidden="true">
      <circle r="17" fill="none" stroke="#8d6f2a" stroke-opacity=".6"/>
      <path d="M0 -15 L3.5 0 L0 15 L-3.5 0 Z" fill="#c9a24a"/><path d="M-15 0 L0 -3 L15 0 L0 3 Z" fill="#8d6f2a"/>
      <text y="-21" class="geo">북</text><text y="30" class="geo">남</text><text x="24" y="3.5" class="geo">동</text><text x="-24" y="3.5" class="geo">서</text>
    </g>
    <text x="320" y="420" class="geo" style="text-anchor:end">아스테리온 학원 전도</text>
  </svg>`
}
function dayView() {
  if (pendingEvent) return eventView()
  const p = PLACES[mapSel]
  const tired = me.fatigue >= 80
  return `<section class="mapwrap">
    <div class="panel stack" style="padding:12px">
      <div class="row" style="justify-content:space-between;align-items:baseline;padding:0 4px">
        <span class="label">학원 지도 · ${today()}일차</span><span class="muted" style="font-size:13px">피로 <span class="num">${me.fatigue}</span></span></div>
      ${mapSvg()}
    </div>
    <div class="panel stack">
      <div><div class="label">현재 위치</div><h2 style="font-size:22px;margin-top:2px">${placeName(mapSel)}</h2><p class="muted" style="margin:4px 0 0">${p.desc}</p></div>
      ${
        p.goto
          ? `<button class="btn primary" data-tab="${p.goto}">${p.name} 들어가기</button>`
          : `
      ${festOn() ? `<div class="notice festnote">🌠 <b>별똥별 축제</b> 중이에요! 활동을 마치면 15분마다 별똥별 조각을 1개씩 주워요. <button class="linkbtn" data-tab="fest">축제 보기</button></div>` : ''}
      ${me.ttReport ? ttReportHtml() : ''}
      ${me.task ? taskPanel() : ''}
      <div class="actions">${p.acts
        .map((a) => {
          const A = ACTS[a]
          const off = (A.battle && me.fatigue >= 90) || !!me.task
          return `<button class="btn" data-do="${a}" ${off ? 'disabled' : ''}><span class="t">${A.name} <span class="dur">${fmtMin(A.min)}</span></span><span class="d">${A.battle && me.fatigue >= 90 ? '너무 지쳤어요 · ' : ''}${A.desc}${A.battle ? '' : ` · 경험치 약 +${actExp(A)}`}</span></button>`
        })
        .join('')}</div>
      ${p.lec ? lecLinkHtml() : ''}
      ${mapSel === 'dorm' ? dreamPanel() : ''}
      ${mapSel === 'lake' ? fishPanel() : ''}
      <p class="muted" style="margin:0;font-size:12.5px">활동은 실제 시간이 걸려요. 한 번에 하나씩만 할 수 있고, 창을 닫아도 계속 진행돼요. 피로는 ${me.trait === 'capricorn' ? '4분마다 1씩 (♑ 염소자리)' : '6분마다 1씩'} 저절로 회복돼요.</p>`
      }
    </div>
  </section>`
}
function taskPanel() {
  const t = me.task,
    A = ACTS[t.id],
    done = taskDone()
  const pct = Math.min(100, ((Date.now() - t.start) / (t.end - t.start)) * 100)
  return `<div class="task">
    <div class="row" style="justify-content:space-between;align-items:baseline">
      <span><b style="font-weight:600">${placeName(t.place)}</b>에서 ${A.name} ${done ? '완료' : '중'}${t.tt && me.tt ? ` <span class="muted" style="font-size:12.5px">· 📅 시간표 ${me.tt.res.length + 1} / ${me.tt.all.length}교시${me.tt.q.length ? ` · 다음: ${ACTS[me.tt.q[0]].name}` : ' · 마지막 수업'}</span>` : ''}</span>
      <span class="num" id="tleft" style="color:var(--brass);font-size:18px">${done ? '0:00' : fmtLeft(t.end - Date.now())}</span></div>
    <div class="gauge"><i id="tbar" style="width:${pct}%;background:var(--brass)"></i></div>
    ${t.tt && me.tt && me.tt.q.length && !done ? `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;font-size:12.5px"><span class="muted">남은 시간표: ${me.tt.q.map((id) => ACTS[id].name).join(' → ')}</span><button class="linkbtn" data-tt="stop" style="font-size:12px">남은 수업 빼기</button></div>` : ''}
    <div class="row" style="gap:6px">${
      done
        ? `<button class="btn primary" data-finish="1">결과 확인</button>`
        : `<button class="btn" data-place="${t.place}">진행 중인 곳 보기</button>${cancelAsk ? `<span class="muted" style="align-self:center;font-size:13px">보상 없이 그만둘까요?</span><button class="btn" data-cancel="yes">그만두기</button><button class="btn" data-cancel="no">계속하기</button>` : `<button class="btn" data-cancel="ask">취소</button>`}`
    }</div>
  </div>`
}
let cancelAsk = false
function eventView() {
  const { ev, result, place } = pendingEvent
  const sceneCls = pendingEvent.scene ? ' scene' : ''
  return `<section class="stack">
    <div class="panel stack event${sceneCls}">
      <div class="label">${placeName(place)} · ${pendingEvent.scene ? today() + '일차' : '뜻밖의 일'}</div>
      <h2 style="font-size:24px">${ev.title}</h2>
      <p style="margin:0;max-width:60ch">${ev.text}</p>
      ${
        result
          ? `<div class="notice" style="color:var(--vellum)">${result}</div>
        ${pendingEvent.next ? `<p class="muted" style="margin:0;font-size:13px">…그런데 무언가 눈에 들어와요.</p>` : ''}
        <div><button class="btn primary" data-evdone="1">${pendingBattle || pendingEvent.battle ? '전투 시작' : pendingEvent.next ? '살펴본다' : '지도로 돌아가기'}</button></div>`
          : `<div class="stack" style="gap:8px">${ev.choices
              .map((c, i) => {
                const ok = !c.need || c.need()
                return `<button class="btn answer" data-choice="${i}" ${ok ? '' : 'disabled'}>${c.label}${!ok && c.needText ? ` <span class="muted">(${c.needText})</span>` : ''}</button>`
              })
              .join('')}</div>`
      }
    </div>
  </section>`
}
function classGain(c) {
  const msg = []
  // 수업은 피로를 쓰지 않는다 (피로에 따른 효과 절반도 없음)
  for (const k in c.gain) {
    let g = c.gain[k]
    if (Math.random() < (me.trait === 'virgo' ? tv('virgo', me) : 0.12)) {
      g++
    }
    me.stats[k] += g
    msg.push(`${STATS[k]} +${g}`)
  }
  gainExp(8)
  return msg.join(', ')
}
