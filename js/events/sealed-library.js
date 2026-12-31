/* ============ 📚 봉인된 서고 탈출: 7일 동안 하루 한 층(방 5개), 모두 35개 ============
   예전 단일 파일(2026-11)에서 옮겨 와 되살렸다. 2인 협동 방(아래)도 함께. 저장은 festivals 아래 (규칙은 그대로 맞음) */
// 운영자가 시작일을 정하면(festivals/ESCAPE-2026 · startAt) 그날 0시(한국 시간)부터 하루에 한 층씩 열린다.
// 풀이 방법은 모두 같지만 정답 숫자·글자는 학생마다 다르다 (학생 uid + 방 번호로 정한다).
// 기록(별·시간)과 보상은 이벤트 기간에 처음 푼 한 번만. 끝난 뒤에는 「기록 보관실」로 남아 순위 없이 다시 풀 수 있다.
const ESC_ID = 'ESCAPE-2026',
  ESC_DAY = 86400000,
  ESC_NF = 7,
  ESC_LOCK = 30000,
  ESC_GAP = 180000,
  ESC_ACC = 90
const escx = {
  cfg: null,
  cfgUnsub: null,
  list: [],
  unsub: null,
  open: null,
  pushed: '',
  dc: {},
  lkShown: false,
}
function escStart() {
  return Math.max(0, Number(escx.cfg && escx.cfg.startAt) || 0)
}
function escEnd() {
  const s = escStart()
  return s ? s + ESC_NF * ESC_DAY : 0
}
function escOn(t) {
  t = t || Date.now()
  const s = escStart()
  return !!s && t >= s && t < escEnd()
}

function escVisible() {
  return !!me
}

function escFloorAt(f) {
  return escStart() + f * ESC_DAY
}
function escFloorLive(f) {
  return !!escStart() && Date.now() >= escFloorAt(f)
} // 학생에게 열린 층
function escFloorOpen(f) {
  return escFloorLive(f) || !!notice.admin
} // 운영자는 미리 풀어 볼 수 있다 (기록 X)
function escDayNo(t) {
  return Math.floor(((t || Date.now()) + 9 * 3600000) / ESC_DAY)
}
function escKst(t) {
  const d = new Date(t + 9 * 3600000)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`
}
function escFmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    x = s % 60
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`
    : `${m}:${String(x).padStart(2, '0')}`
}
function myEsc() {
  if (!me.esc || me.esc.id !== ESC_ID)
    me.esc = {
      id: ESC_ID,
      done: {},
      fl: [],
      runs: {},
      att: {},
      magic: 0,
      acc: false,
    }
  const E = me.esc
  E.done = E.done || {}
  E.fl = E.fl || []
  E.runs = E.runs || {}
  E.att = E.att || {}
  return E
}
function escCfgWatch() {
  if (escx.cfgUnsub || !online.db || !online.uid) return
  escx.cfgUnsub = online.db.doc(`festivals/${ESC_ID}`).onSnapshot(
    (sn) => {
      escx.cfg = sn.exists ? sn.data() : null
      renderTabs()
      if (tab === 'escape' && !battle) render()
    },
    (e) => console.warn('서고 일정을 불러오지 못했어요:', e && e.code),
  )
}

/* ----- 작은 도구들 ----- */
const ez = {
  I: (r, a, b) => a + Math.floor(r() * (b - a + 1)),
  P: (r, a) => a[Math.floor(r() * a.length)],
  S(r, a) {
    a = a.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  },
  pick(r, a, n) {
    return ez.S(r, a).slice(0, n)
  },
  p2: (n) => String(n).padStart(2, '0'),
  shift: (w, k) =>
    w.replace(/[A-Z]/g, (c) =>
      String.fromCharCode(((((c.charCodeAt(0) - 65 + k) % 26) + 26) % 26) + 65),
    ),
  norm: (v) =>
    String(v == null ? '' : v)
      .replace(/\s+/g, '')
      .toUpperCase(),
}
function ezPress(g, n, i, one) {
  const x = i % n,
    y = Math.floor(i / n),
    t = [[x, y]]
  if (!one) t.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1])
  t.forEach(([a, b]) => {
    if (a >= 0 && b >= 0 && a < n && b < n) g[b * n + a] ^= 1
  })
}
function ezLights(r, n, k) {
  for (let t = 0; t < 60; t++) {
    const g = Array(n * n).fill(0)
    ez.pick(r, [...Array(n * n).keys()], k).forEach((i) => ezPress(g, n, i))
    if (g.filter((x) => x).length >= 3) return g
  }
  return Array(n * n).fill(1)
}
// 거울 퍼즐: 칸마다 거울(1) 또는 빈칸(0). 거울 방향 0 = ╱, 1 = ╲. 빛은 왼쪽 sr번째 줄에서 오른쪽으로 들어온다
function ezTrace(n, cells, o, sr) {
  let y = sr,
    x = 0,
    dy = 0,
    dx = 1
  const path = []
  for (let s = 0; s < n * n * 4 + 4; s++) {
    if (x < 0) return { path, side: 'l', i: y }
    if (x >= n) return { path, side: 'r', i: y }
    if (y < 0) return { path, side: 't', i: x }
    if (y >= n) return { path, side: 'b', i: x }
    const c = y * n + x
    path.push(c)
    if (cells[c]) {
      if (o[c]) [dy, dx] = [dx, dy]
      else [dy, dx] = [-dx, -dy]
    }
    y += dy
    x += dx
  }
  return { path, side: 'x', i: -1 }
}
function ezMirror(r, n, minM) {
  for (let t = 0; t < 600; t++) {
    const cells = Array.from({ length: n * n }, () => (r() < 0.55 ? 1 : 0)),
      sol = cells.map((c) => (c && r() < 0.5 ? 1 : 0)),
      sr = ez.I(r, 0, n - 1)
    const tr = ezTrace(n, cells, sol, sr),
      used = [...new Set(tr.path.filter((c) => cells[c]))]
    if (
      used.length < minM ||
      tr.side === 'x' ||
      (tr.side === 'l' && tr.i === sr)
    )
      continue
    const start = sol.slice(),
      stuck = ez.P(r, used)
    start[stuck] ^= 1
    cells.forEach((c, i) => {
      if (c && i !== stuck && r() < 0.5) start[i] ^= 1
    })
    const s2 = ezTrace(n, cells, start, sr)
    if (s2.side === tr.side && s2.i === tr.i) continue
    return { n, cells, sol, start, sr, ex: { side: tr.side, i: tr.i }, stuck }
  }
  return {
    n,
    cells: Array(n * n).fill(0),
    sol: Array(n * n).fill(0),
    start: Array(n * n).fill(0),
    sr: 0,
    ex: { side: 'r', i: 0 },
    stuck: -1,
  }
}
function ezSlide(r, n, moves) {
  for (let t = 0; t < 20; t++) {
    const b = [...Array(n * n - 1).keys()].map((i) => i + 1).concat(0)
    let z = n * n - 1,
      prev = -1
    for (let m = 0; m < moves; m++) {
      const x = z % n,
        y = Math.floor(z / n),
        nb = []
      if (x > 0) nb.push(z - 1)
      if (x < n - 1) nb.push(z + 1)
      if (y > 0) nb.push(z - n)
      if (y < n - 1) nb.push(z + n)
      const c = nb.filter((v) => v !== prev),
        to = ez.P(r, c.length ? c : nb)
      b[z] = b[to]
      b[to] = 0
      prev = z
      z = to
    }
    if (!ezSlideOk(b)) return b
  }
  const b = [...Array(n * n - 1).keys()].map((i) => i + 1).concat(0)
  ;[b[n * n - 2], b[n * n - 1]] = [b[n * n - 1], b[n * n - 2]]
  return b
}
function ezSlideOk(b) {
  return b.every((v, i) => v === (i === b.length - 1 ? 0 : i + 1))
}
function ezStars(r, k, extra) {
  const slots = ez.pick(r, [...Array(16).keys()], k)
  const pts = slots.map((s) => ({
    x: 13 + (s % 4) * 24.6 + ez.I(r, -5, 5),
    y: 13 + Math.floor(s / 4) * 24.6 + ez.I(r, -5, 5),
  }))
  const ord = ez.S(r, [...Array(k).keys()]),
    E = new Set(),
    key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`)
  for (let i = 1; i < k; i++)
    E.add(key(ord[i], ord[ez.I(r, Math.max(0, i - 2), i - 1)]))
  for (let t = 0; t < 30 && extra > 0; t++) {
    const a = ez.I(r, 0, k - 1),
      b = ez.I(r, 0, k - 1)
    if (a !== b && !E.has(key(a, b))) {
      E.add(key(a, b))
      extra--
    }
  }
  return { pts, edges: [...E].sort() }
}
// 미로: 칸마다 벽 비트 (북1 동2 남4 서8). 출발 왼쪽 위, 출구 오른쪽 아래
function ezMaze(r, w, h) {
  const W = Array(w * h).fill(15),
    seen = Array(w * h).fill(false),
    st = [0]
  seen[0] = true
  const D = [
    [0, -1, 1, 4],
    [1, 0, 2, 8],
    [0, 1, 4, 1],
    [-1, 0, 8, 2],
  ]
  while (st.length) {
    const c = st[st.length - 1],
      x = c % w,
      y = Math.floor(c / w)
    const nb = D.filter(([dx, dy]) => {
      const a = x + dx,
        b = y + dy
      return a >= 0 && b >= 0 && a < w && b < h && !seen[b * w + a]
    })
    if (!nb.length) {
      st.pop()
      continue
    }
    const [dx, dy, bit, ob] = ez.P(r, nb),
      n2 = (y + dy) * w + x + dx
    W[c] &= ~bit
    W[n2] &= ~ob
    seen[n2] = true
    st.push(n2)
  }
  return { w, h, W }
}
// 거짓말 초상화: 말 세 종류 (0: X에 있다 · 1: X에는 없다 · 2: X 아니면 Y). 거짓말쟁이 수가 맞는 답이 딱 하나인 판만 쓴다
function ezLiar(r, nPos, nSp, liars) {
  const truth = (s, c) =>
    s.k === 0 ? c === s.a : s.k === 1 ? c !== s.a : c === s.a || c === s.b
  for (let t = 0; t < 3000; t++) {
    const S = Array.from({ length: nSp }, () => {
      const k = ez.I(r, 0, 2),
        a = ez.I(r, 0, nPos - 1)
      let b = ez.I(r, 0, nPos - 1)
      if (b === a) b = (a + 1) % nPos
      return { k, a, b }
    })
    const ok = [...Array(nPos).keys()].filter(
      (c) => S.filter((s) => !truth(s, c)).length === liars,
    )
    if (ok.length === 1) return { S, ans: ok[0] }
  }
  return {
    S: Array.from({ length: nSp }, (_, i) => ({
      k: i < liars ? 1 : 0,
      a: 0,
      b: 1,
    })),
    ans: 0,
  }
}
function ezJugOk(caps, start, tg, well) {
  const key = (v) => v.join(','),
    seen = new Set([key(start)]),
    q = [start]
  while (q.length) {
    const v = q.shift()
    if (v.includes(tg)) return true
    for (let i = 0; i < v.length; i++) {
      const nx = []
      if (well) {
        const a = v.slice()
        a[i] = caps[i]
        nx.push(a)
        const b = v.slice()
        b[i] = 0
        nx.push(b)
      }
      for (let j = 0; j < v.length; j++)
        if (i !== j) {
          const m = Math.min(v[i], caps[j] - v[j])
          if (m > 0) {
            const c = v.slice()
            c[i] -= m
            c[j] += m
            nx.push(c)
          }
        }
      nx.forEach((a) => {
        const k = key(a)
        if (!seen.has(k)) {
          seen.add(k)
          q.push(a)
        }
      })
    }
  }
  return false
}

/* ----- 방 35개 ----- */
const ESC_WORDS = [
  'LUMEN',
  'ASTRA',
  'NOVA',
  'ORION',
  'VEGA',
  'LYRA',
  'CRUX',
  'COMET',
  'DRACO',
  'ALTAIR',
  'SIRIUS',
  'NEBULA',
  'AURORA',
  'POLARIS',
]
const ESC_ZOD = [
  '♈ 양',
  '♉ 황소',
  '♊ 쌍둥이',
  '♋ 게',
  '♌ 사자',
  '♍ 처녀',
  '♎ 천칭',
  '♏ 전갈',
  '♐ 궁수',
  '♑ 염소',
  '♒ 물병',
  '♓ 물고기',
]
const ESC_BOOKS = [
  '별자리 입문',
  '달의 위상',
  '혜성 연대기',
  '별빛 약초학',
  '탑의 역사',
  '그림자 문법',
  '고대 룬 사전',
  '천구 계산법',
  '유성우 기록',
  '거울 마법 개론',
]
const ESC_KO = [
  '별을삼킨자',
  '봉인의열쇠',
  '은빛책갈피',
  '잠든사서님',
  '밤의서고문',
  '거울너머로',
  '금서의목록',
  '시간의톱니',
  '그림자서가',
  '부엉이의눈',
  '잃어버린장',
  '별빛잉크병',
  '달빛도서관',
  '남십자성좌',
]
const ESC_NOISE = '가무흐리덤솔펀쿠몽'
const ESC_FIRE = ['붉은', '주황빛', '노란', '하얀', '푸른']
const ESC_RUNE = ['☀️', '🌙', '⭐', '☁️', '⚡', '❄️', '🔥', '🌿']
const ESC_BELL = [
  { nm: '달', c: '#c9b6ff' },
  { nm: '별', c: '#f2d37a' },
  { nm: '해', c: '#ff9a6b' },
  { nm: '바람', c: '#8fe0c8' },
  { nm: '물', c: '#7fb4ff' },
]
const ESC_FLOOR = [
  {
    nm: '1층 · 사서의 구역',
    ic: '🕰️',
    tx: '사서들이 일하던 곳이에요. 조사하고, 줍고, 조합하는 법을 익혀요.',
  },
  {
    nm: '2층 · 별자리 열람실',
    ic: '✨',
    tx: '천장 가득 별지도가 그려진 열람실이에요.',
  },
  {
    nm: '3층 · 연금술 서가',
    ic: '⚗️',
    tx: '물약 냄새가 밴 서가예요. 재고, 달고, 차례를 지켜야 해요.',
  },
  {
    nm: '4층 · 거울 복도',
    ic: '🪞',
    tx: '모든 것이 비치고, 모든 것이 뒤집히는 복도예요.',
  },
  {
    nm: '5층 · 시계탑 서고',
    ic: '⏳',
    tx: '멈춘 톱니와 종이 가득한 서고예요. 순서와 박자가 열쇠예요.',
  },
  {
    nm: '6층 · 그림자 서가',
    ic: '🌑',
    tx: '금서가 잠든 곳이에요. 빛이 거의 닿지 않아요.',
  },
  {
    nm: '최하층 · 봉인의 방',
    ic: '👁️',
    tx: '네 탑의 시험을 지나 「별을 삼킨 자」를 다시 봉인해요.',
  },
]
const ESC_FLR_RW = [
  { gold: 300, item: { elixir: 1 } },
  { gold: 400, mats: { nectar: 5 } },
  { gold: 500, dust: 8 },
  { gold: 600, item: { elixir: 2 } },
  { gold: 700, mats: { nectar: 8 } },
  { gold: 800, dust: 12 },
  { gold: 1500, mats: { nectar: 15 } },
]
const HINT_LIGHTS = [
  '등잔 하나를 누르면 십자 모양(위·아래·양옆)으로 함께 뒤집혀요.',
  '같은 등잔을 두 번 누르면 원래대로 돌아와요. 누르는 순서는 상관없어요.',
  "목표 그림에서 켜진 등잔 무리의 '십자 한가운데'가 될 만한 곳부터 눌러 보세요.",
]
const HINT_MIRROR = [
  '거울을 누르면 ╱ 와 ╲ 가 바뀌어요. 빛은 거울에 닿으면 꺾여요.',
  '목표 ◎ 쪽에서 거꾸로 빛을 따라가 보면 어느 거울이 어느 쪽이어야 하는지 보여요.',
  '╱ 는 오른쪽으로 가던 빛을 위로, ╲ 는 오른쪽으로 가던 빛을 아래로 꺾어요.',
]
const HINT_SLIDE = [
  '빈칸 옆 조각을 누르면 빈칸으로 미끄러져요.',
  '윗줄부터 1, 2, 3… 차례로 맞추고, 맞춘 줄은 건드리지 않아요.',
  '줄의 마지막 두 조각은 한 번에 넣기 어려워요. 하나를 먼저 모서리에 세워 두고 돌려 넣어요.',
]
const HINT_MAZE = [
  '벽은 보이는 칸에만 그려져요. 지나온 길은 기억돼요.',
  '막다른 길이면 마지막 갈림길로 돌아가요.',
  '한쪽 손을 벽에 대고 걷듯이, 늘 같은 쪽 벽을 따라가면 언젠가 출구에 닿아요.',
]
const HINT_BELL = [
  '▶ 듣기를 누르면 종이 울린 순서가 빛과 소리로 나와요.',
  '틀리면 그 단계 처음부터 다시 쳐요. 몇 번이든 다시 들어도 돼요.',
  '종 이름을 소리 내어 따라 말하면 외우기 쉬워요. (예: 달-별-해)',
]
const ESC_ROOMS = [
  /* ===== 1층 · 사서의 구역 ===== */
  {
    id: 'r1',
    f: 0,
    nm: '사서실',
    ic: '🕰️',
    par: 5,
    intro:
      '눈을 뜨니 사서실이에요. 문은 잠겨 있고, 책상 서랍에 숫자 자물쇠가 달려 있어요.',
    gen: (r) => ({ H: ez.I(r, 1, 12), M: ez.I(r, 0, 59) }),
    objs: [
      {
        id: 'clock',
        nm: '벽시계',
        ic: '🕰️',
        note: 1,
        tx: (d) => `바늘이 ${d.H}시 ${d.M}분을 가리킨 채 멈춰 있어요.`,
      },
      {
        id: 'log',
        nm: '사서 일지',
        ic: '📓',
        note: 1,
        tx: (d, st) =>
          st.fl.burn
            ? '「…서랍 번호는 언제나 시계가 멈춘 그 시각. 시 두 자리, 분 두 자리.」 그을린 글씨가 또렷하게 되살아났어요.'
            : '「…서랍 번호는 언제나 ▒▒▒▒▒ 그 시각.」 가운데가 불에 그을려 읽을 수 없어요. 마지막 줄만 보여요: 「숫자 네 자리를 잊지 말 것.」',
      },
      {
        id: 'desk',
        nm: '책상',
        ic: '🗄️',
        tx: '서랍에 숫자 네 자리 자물쇠가 달려 있어요.',
      },
      {
        id: 'shelf',
        nm: '책장',
        ic: '📚',
        tx: '먼지 쌓인 대출 장부가 빼곡해요. 마지막 기록은 아주 오래전이에요.',
      },
    ],
    steps: [
      {
        t: 'code',
        nm: '책상 서랍 자물쇠',
        len: 4,
        ans: (d) => ez.p2(d.H) + ez.p2(d.M),
      },
    ],
    hints: [
      '사서 일지에 서랍 번호를 정하는 규칙이 적혀 있어요.',
      "그을린 부분에 들어갈 말은 '시계가 멈춘'이에요.",
      '벽시계 시각을 시 두 자리 + 분 두 자리로 넣어요. (예: 3시 7분 → 0307)',
    ],
    magic: {
      h: 'pyra',
      tx: '일지의 그을린 쪽에 불꽃을 대어 사라진 글씨를 되살려요.',
      act: (d, st) => {
        st.fl.burn = 1
        return '불꽃이 그을음을 걷어 내자 사서 일지의 가려진 글씨가 떠올랐어요.'
      },
    },
    done: '서랍 안에서 낡은 열쇠를 찾아 문을 열었어요.',
  },
  {
    id: 'r2',
    f: 0,
    nm: '대출 창구',
    ic: '🛎️',
    par: 6,
    intro:
      '책을 빌려 주던 창구예요. 안쪽 직원 문은 출입증이 있어야 열려요. 주운 물건은 가방에서 조합할 수 있어요.',
    items: {
      stick: { nm: '긴 막대', ic: '🦯' },
      wire: { nm: '철사', ic: '〰️' },
      hook: { nm: '갈고리', ic: '🪝' },
      skey: { nm: '작은 열쇠', ic: '🗝️' },
      stamp: { nm: '사서 도장', ic: '🔖' },
      pass0: { nm: '빈 출입증', ic: '🪪' },
      pass: { nm: '도장 찍힌 출입증', ic: '🎫' },
    },
    combos: [
      {
        a: 'stick',
        b: 'wire',
        c: 'hook',
        tx: '막대 끝에 철사를 감아 갈고리를 만들었어요.',
      },
      {
        a: 'stamp',
        b: 'pass0',
        c: 'pass',
        tx: '빈 출입증에 사서 도장을 꾹 찍었어요.',
      },
    ],
    objs: [
      {
        id: 'box',
        nm: '반납함',
        ic: '📮',
        need: 'hook',
        nt: '책 반납 구멍 깊숙이 무언가 반짝여요. 손이 닿지 않아요.',
        tx: '갈고리로 반납함 안을 더듬어 반짝이는 것을 끌어냈어요.',
        give: 'skey',
      },
      {
        id: 'umb',
        nm: '우산꽂이',
        ic: '☂️',
        tx: '우산 사이에 긴 막대가 꽂혀 있어요.',
        give: 'stick',
      },
      {
        id: 'desk',
        nm: '창구 책상',
        ic: '🛎️',
        tx: '서류 집게 뭉치 속에서 철사를 한 가닥 뽑았어요.',
        give: 'wire',
      },
      {
        id: 'drawer',
        nm: '카드 서랍',
        ic: '🗃️',
        need: 'skey',
        nt: '작은 열쇠 구멍이 있는 서랍이에요. 잠겨 있어요.',
        tx: '작은 열쇠로 서랍을 열었어요. 안에 사서 도장이 있어요.',
        give: 'stamp',
      },
      {
        id: 'board',
        nm: '게시판',
        ic: '📌',
        tx: '게시판에 빈 출입증이 한 장 꽂혀 있어요.',
        give: 'pass0',
      },
      {
        id: 'sign',
        nm: '안내문',
        ic: '📜',
        note: 1,
        tx: '「직원 문은 사서 도장이 찍힌 출입증으로만 열립니다.」',
      },
    ],
    steps: [
      {
        t: 'use',
        nm: '직원 문',
        need: 'pass',
        ds: '출입증을 대는 판이 달린 문이에요.',
      },
    ],
    hints: [
      '반납함 안의 반짝이는 것을 꺼낼 도구가 필요해요.',
      '우산꽂이의 막대와 창구 책상의 철사를 가방에서 조합해 보세요.',
      '카드 서랍의 도장을 빈 출입증에 찍어 직원 문에 대 보세요.',
    ],
    magic: {
      h: 'luna',
      tx: '그림자가 되어 반납함 틈으로 손을 넣어요.',
      act: (d, st) => {
        if (!st.got.box) {
          st.got.box = 1
          st.inv.push('skey')
        }
        return '그림자 손이 반납함 바닥에서 작은 열쇠를 집어 올렸어요.'
      },
    },
    done: '출입증을 대자 직원 문이 덜컥 열렸어요.',
  },
  {
    id: 'r3',
    f: 0,
    nm: '색인 카드실',
    ic: '🗂️',
    par: 5,
    intro:
      '벽 가득 색인 카드 서랍이에요. 빈 칸 다섯 곳에 카드를 순서대로 꽂아야 다음 문이 열려요.',
    gen: (r) => {
      const t = ez.pick(r, ESC_BOOKS, 5),
        h = ez.pick(r, [1, 2, 3, 4, 5, 6, 7, 8, 9], 5),
        desc = r() < 0.5
      return {
        t,
        h,
        desc,
        ord: [0, 1, 2, 3, 4].sort((a, b) => (desc ? h[b] - h[a] : h[a] - h[b])),
      }
    },
    objs: [
      ...[0, 1, 2, 3, 4].map((k) => ({
        id: 'c' + k,
        nm: `${k + 1}번째 카드`,
        ic: '🎴',
        note: 1,
        tx: (d) =>
          `「${d.t[k]}」 카드. 모서리에 구멍이 ${d.h[k]}개 뚫려 있어요.`,
      })),
      {
        id: 'rule',
        nm: '분류 규칙',
        ic: '📋',
        note: 1,
        tx: (d) =>
          `「색인 카드는 구멍이 ${d.desc ? '많은' : '적은'} 것부터 꽂는다.」`,
      },
    ],
    steps: [
      { t: 'order', nm: '카드 꽂기', items: (d) => d.t, ans: (d) => d.ord },
    ],
    hints: [
      '카드마다 모서리 구멍 개수가 달라요.',
      '벽의 분류 규칙이 꽂는 순서를 알려 줘요.',
      (d) => `구멍이 ${d.desc ? '많은' : '적은'} 카드부터 차례로 눌러 보세요.`,
    ],
    done: '마지막 카드를 꽂자 서랍장이 옆으로 밀리며 길이 열렸어요.',
  },
  {
    id: 'r4',
    f: 0,
    nm: '열람 대기실',
    ic: '🪑',
    par: 5,
    intro:
      '차례를 기다리던 대기실이에요. 문에는 영문 글자 자물쇠가 달려 있어요.',
    gen: (r) => {
      const w = ez.P(
          r,
          ESC_WORDS.filter((x) => x.length <= 5),
        ),
        k = ez.I(r, 1, 3)
      return { w, k, c: ez.shift(w, k) }
    },
    objs: [
      {
        id: 'board',
        nm: '칠판',
        ic: '🧑‍🏫',
        note: 1,
        tx: (d) => `칠판에 낯선 글자가 적혀 있어요: 「${d.c}」`,
      },
      {
        id: 'memo',
        nm: '구겨진 쪽지',
        ic: '📄',
        note: 1,
        tx: (d, st) =>
          st.fl.light
            ? `「암호 연습: 글자마다 알파벳에서 ${d.k}칸 앞(A 쪽)으로 옮겨 읽을 것.」 투명 잉크 글씨가 별빛에 드러났어요.`
            : '「암호 연습: 글자마다 알파벳에서 ▒칸 앞(A 쪽)으로 옮겨 읽을 것.」 숫자 자리가 비어 있어요.',
      },
      {
        id: 'chart',
        nm: '알파벳 표',
        ic: '🔤',
        note: 1,
        tx: (d) =>
          `벽에 알파벳 표가 붙어 있어요. 맨 앞 ${'ABC'.slice(0, d.k).split('').join(', ')}에만 줄이 그어져 있어요.`,
      },
      {
        id: 'chair',
        nm: '의자',
        ic: '🪑',
        tx: '삐걱거리는 의자들. 하나에 「조용히」라고 새겨져 있어요.',
      },
    ],
    steps: [
      {
        t: 'word',
        nm: '문의 글자 자물쇠 (영문)',
        ph: '영문 단어',
        ans: (d) => d.w,
      },
    ],
    hints: [
      '칠판 글씨는 알파벳을 몇 칸씩 밀어 쓴 암호예요.',
      '알파벳 표에서 줄 그어진 글자 수가 밀어 쓴 칸 수예요.',
      (d) =>
        `칠판 글자마다 알파벳에서 ${d.k}칸 앞으로 당겨 읽어요. (예: ${ez.shift('B', d.k)} → B)`,
    ],
    magic: {
      h: 'undine',
      tx: '쪽지에 별빛을 비춰 투명 잉크를 드러내요.',
      act: (d, st) => {
        st.fl.light = 1
        return '별빛을 받은 쪽지에서 숨어 있던 숫자가 떠올랐어요.'
      },
    },
    done: '자물쇠의 글자가 맞물리며 문이 열렸어요.',
  },
  {
    id: 'r5',
    f: 0,
    nm: '1층 봉인문',
    ic: '🚪',
    par: 7,
    gate: 1,
    intro:
      '아래층으로 내려가는 문에 등잔 아홉 개가 걸려 있어요. 벽화와 같은 모양으로 불을 밝히면 봉인이 풀려요.',
    gen: (r) => ({ tg: ezLights(r, 3, 3) }),
    objs: [
      {
        id: 'mural',
        nm: '벽화',
        ic: '🖼️',
        tx: '문이 열릴 때의 등잔 모양이 그려져 있어요. (퍼즐 옆 작은 그림)',
      },
      {
        id: 'plate',
        nm: '놋쇠 판',
        ic: '🪧',
        note: 1,
        tx: '「등잔 하나에 손을 대면 위·아래·양옆 등잔도 함께 깜빡인다.」',
      },
    ],
    steps: [{ t: 'lights', nm: '아홉 등잔', n: 3, tg: (d) => d.tg }],
    hints: HINT_LIGHTS,
    done: '아홉 등잔이 벽화와 똑같이 빛나자 봉인이 풀리고 아래층 계단이 드러났어요.',
  },

  /* ===== 2층 · 별자리 열람실 ===== */
  {
    id: 'r6',
    f: 1,
    nm: '별지도실',
    ic: '🗺️',
    par: 6,
    intro:
      '바닥에 별 여섯 개가 박힌 판이 있어요. 별을 이어 천장 지도의 별자리를 만들어야 해요.',
    gen: (r) => ({ s: ezStars(r, 6, 0) }),
    objs: [
      {
        id: 'map',
        nm: '천장 별지도',
        ic: '🗺️',
        note: 1,
        tx: '천장에 별자리가 그려져 있어요. 귀퉁이에 「거울 지도」라는 글씨가 있어요. (퍼즐 옆 작은 그림)',
      },
      {
        id: 'mirror',
        nm: '큰 거울',
        ic: '🪞',
        note: 1,
        tx: '거울 테두리에 새겨진 글: 「하늘은 거울 속에서 좌우가 뒤집힌다.」',
      },
    ],
    steps: [{ t: 'stars', nm: '별 잇기 판', s: (d) => d.s, tf: 'mx' }],
    hints: [
      '별 하나를 누르고 다른 별을 누르면 선이 이어지거나 지워져요.',
      '천장 지도는 좌우가 뒤집힌 거울 지도예요.',
      '지도에서 왼쪽 끝에 있는 별은 판에서는 오른쪽 끝에 있어요. 선을 하나씩 옮겨 그려요.',
    ],
    done: '별자리가 완성되자 바닥 판이 빛나며 다음 문이 열렸어요.',
  },
  {
    id: 'r7',
    f: 1,
    nm: '천구의 방',
    ic: '🪐',
    par: 6,
    intro:
      '방 한가운데 커다란 천구의가 있어요. 고리 세 개를 알맞은 별자리에 맞춰야 해요.',
    gen: (r) => {
      const z = ez.pick(r, [...Array(12).keys()], 3),
        y = ez.pick(r, [1612, 1688, 1730, 1791, 1802, 1856, 1903, 1947], 3),
        ord = [0, 1, 2].sort((a, b) => y[a] - y[b])
      return {
        z,
        y,
        tg: ord.map((k) => z[k]),
        st: [0, 0, 0].map(() => ez.I(r, 0, 11)),
      }
    },
    objs: [
      ...[0, 1, 2].map((k) => ({
        id: 'fr' + k,
        nm: `${k + 1}번째 액자`,
        ic: '🖼️',
        note: 1,
        tx: (d) =>
          `낡은 액자. 「${ESC_ZOD[d.z[k]].slice(2)}자리」 그림이고, 구석에 ${d.y[k]}년이라고 적혀 있어요.`,
      })),
      {
        id: 'plq',
        nm: '천구의 팻말',
        ic: '🪧',
        note: 1,
        tx: '「고리는 위에서부터, 가장 오래된 기억부터 맞춘다.」',
      },
      {
        id: 'back',
        nm: '액자 뒷면',
        ic: '✨',
        show: (d, st) => !!st.fl.back,
        note: 1,
        tx: (d) =>
          `별빛에 비친 글씨: 「위 ${ESC_ZOD[d.tg[0]].slice(2)} · 가운데 ${ESC_ZOD[d.tg[1]].slice(2)} · 아래 ${ESC_ZOD[d.tg[2]].slice(2)}」`,
      },
    ],
    steps: [
      {
        t: 'dial',
        nm: '천구의 세 고리',
        sym: ESC_ZOD,
        tg: (d) => d.tg,
        st: (d) => d.st,
      },
    ],
    hints: [
      '세 액자의 별자리가 세 고리의 답이에요.',
      '팻말은 오래된 그림부터 위 고리에 맞추라고 해요.',
      '연도가 가장 이른 액자의 별자리를 맨 위 고리에, 가장 늦은 것을 맨 아래에 맞춰요.',
    ],
    magic: {
      h: 'undine',
      tx: '액자 뒷면을 별빛으로 비춰 숨은 글씨를 찾아요.',
      act: (d, st) => {
        st.fl.back = 1
        return "액자 뒷면에 고리의 답이 적혀 있었어요. '액자 뒷면'을 조사해 보세요."
      },
    },
    done: '세 고리가 맞물리자 천구의가 천천히 돌며 문을 밀어 열었어요.',
  },
  {
    id: 'r8',
    f: 1,
    nm: '등잔 회랑',
    ic: '🏮',
    par: 8,
    intro:
      '긴 회랑에 등잔 열여섯 개가 매달려 있어요. 받침대에 새겨진 모양대로 불을 밝혀야 해요.',
    gen: (r) => ({ tg: ezLights(r, 4, 4) }),
    objs: [
      {
        id: 'stand',
        nm: '받침대',
        ic: '🪔',
        tx: '받침대에 별 모양 표시가 새겨져 있어요. (퍼즐 옆 작은 그림)',
      },
      {
        id: 'plate',
        nm: '놋쇠 판',
        ic: '🪧',
        note: 1,
        tx: '「1층과 같은 등잔이다. 다만 넷씩 네 줄.」',
      },
    ],
    steps: [
      {
        t: 'lights',
        nm: '열여섯 등잔',
        n: 4,
        tg: (d) => d.tg,
        tgName: '받침대의 모양',
      },
    ],
    hints: HINT_LIGHTS,
    magic: {
      h: 'sylva',
      tx: '번개로 등잔 심지를 하나씩 정확히 때려요.',
      act: (d, st) => {
        st.fl.single = 3
        return '손끝에 번개가 맺혔어요. 다음 세 번은 누른 등잔 하나만 뒤집혀요.'
      },
    },
    done: '회랑 끝까지 불이 번지며 문이 열렸어요.',
  },
  {
    id: 'r9',
    f: 1,
    nm: '망원경 탑',
    ic: '🔭',
    par: 5,
    intro:
      '작은 탑 꼭대기에 망원경과 금고가 있어요. 금고 자물쇠는 숫자 세 자리예요.',
    gen: (r) => {
      const col = ['붉은', '푸른', '금빛'],
        c = [0, 1, 2].map(() => ez.I(r, 2, 9)),
        ord = ez.S(r, [0, 1, 2]),
        show = ez.S(r, [0, 1, 2])
      return { col, c, ord, show }
    },
    objs: [
      ...[0, 1, 2].map((k) => ({
        id: 'l' + k,
        nm: `렌즈 ${k + 1}`,
        ic: '🔍',
        note: 1,
        tx: (d) => {
          const j = d.show[k]
          return `${d.col[j]} 렌즈로 들여다보니 별이 ${'✦'.repeat(d.c[j])} 보여요.`
        },
      })),
      {
        id: 'memo',
        nm: '관측 기록',
        ic: '📜',
        note: 1,
        tx: (d) =>
          `「금고 번호: ${d.ord.map((j) => d.col[j]).join(' → ')} 렌즈 순서로, 보이는 별의 수.」`,
      },
      {
        id: 'scope',
        nm: '망원경',
        ic: '🔭',
        tx: '렌즈를 갈아 끼울 수 있는 망원경이에요. 렌즈마다 다른 별이 보여요.',
      },
    ],
    steps: [
      {
        t: 'code',
        nm: '망원경 금고',
        len: 3,
        ans: (d) => d.ord.map((j) => d.c[j]).join(''),
      },
    ],
    hints: [
      '렌즈마다 보이는 별의 수가 숫자 하나예요.',
      '관측 기록에 렌즈를 읽는 순서가 있어요.',
      '기록에 적힌 색 순서대로 그 렌즈의 별 개수를 이어 붙여요.',
    ],
    done: '금고 안의 별 열쇠로 탑의 문을 열었어요.',
  },
  {
    id: 'r10',
    f: 1,
    nm: '성도 금고',
    ic: '🔐',
    par: 9,
    gate: 1,
    intro:
      '2층의 봉인문은 거대한 금고예요. 별자리 판과 글자 자물쇠가 겹겹이 잠겨 있어요.',
    gen: (r) => {
      const s = ezStars(r, 7, 1),
        w = ez.P(r, ESC_WORDS)
      return { s, w, k: s.edges.length, c: ez.shift(w, s.edges.length) }
    },
    objs: [
      {
        id: 'chart',
        nm: '정답 성도',
        ic: '🗺️',
        tx: '금고 문 위에 성도가 걸려 있어요. 이번엔 거울 지도가 아니에요. (퍼즐 옆 작은 그림)',
      },
      {
        id: 'inner',
        nm: '금고 안쪽 판',
        ic: '🔆',
        show: (d, st) => st.sv >= 1,
        note: 1,
        tx: (d) =>
          `별자리가 빛나며 글자가 떠올랐어요: 「${d.c}」 아래 작은 글씨: 「이은 선의 수만큼 앞으로.」`,
      },
      {
        id: 'dust',
        nm: '먼지 쌓인 의자',
        ic: '🪑',
        tx: '누군가 오래 앉아 금고를 노려본 흔적이 있어요.',
      },
    ],
    steps: [
      { t: 'stars', nm: '금고의 별자리 판', s: (d) => d.s, tf: '' },
      {
        t: 'word',
        nm: '금고의 글자 자물쇠 (영문)',
        ph: '영문 단어',
        ans: (d) => d.w,
      },
    ],
    hints: [
      '먼저 성도와 똑같이 별을 이어요.',
      "별자리를 완성하면 '금고 안쪽 판'에 새 단서가 나타나요.",
      (d) =>
        `별자리의 선은 ${d.k}개예요. 글자마다 알파벳에서 그만큼 앞으로 당겨 읽어요.`,
    ],
    done: '금고 문이 열리며 3층으로 가는 계단이 나타났어요.',
  },

  /* ===== 3층 · 연금술 서가 ===== */
  {
    id: 'r11',
    f: 2,
    nm: '물약 선반',
    ic: '🧪',
    par: 6,
    intro:
      '선반 위에 눈금 없는 병 두 개와 처방전이 있어요. 정확한 양을 재야 문이 열려요.',
    gen: (r) => {
      const J = ez.P(r, [
        [5, 3, 4],
        [7, 4, 5],
        [7, 5, 1],
        [9, 4, 7],
        [8, 5, 2],
        [7, 3, 5],
        [9, 5, 3],
      ])
      return { caps: [J[0], J[1]], tg: J[2] }
    },
    objs: [
      {
        id: 'rx',
        nm: '처방전',
        ic: '📜',
        note: 1,
        tx: (d) =>
          `「달빛 물약: 샘물 정확히 ${d.tg}방울. 눈금 없는 ${d.caps[0]}방울 병과 ${d.caps[1]}방울 병만 쓸 것.」`,
      },
      {
        id: 'well',
        nm: '작은 샘',
        ic: '⛲',
        tx: '맑은 샘물이 끝없이 솟아요. 병을 가득 채우거나 쏟아 버릴 수 있어요.',
      },
      {
        id: 'shelf',
        nm: '선반',
        ic: '🗄️',
        tx: '이름표만 남은 빈 병들이 줄지어 있어요.',
      },
    ],
    steps: [
      {
        t: 'jug',
        nm: '눈금 없는 두 병',
        well: true,
        caps: (d) => d.caps,
        tg: (d) => d.tg,
      },
    ],
    hints: [
      '병에 눈금이 없으니, 가득 채우기·비우기·옮겨 붓기만으로 양을 재야 해요.',
      "큰 병을 채워 작은 병에 부으면, 큰 병에는 '큰 병 − 작은 병'만큼 남아요.",
      '작은 병을 비우고 남은 물을 다시 옮기는 일을 되풀이해 보세요.',
    ],
    magic: {
      h: 'pyra',
      tx: '불꽃으로 병 하나의 물을 한 방울 날려 보내요.',
      act: (d, st) => {
        st.fl.evap = 1
        return "불꽃을 손에 모았어요. 병을 고른 뒤 '불꽃으로 한 방울 증발'을 한 번 쓸 수 있어요."
      },
    },
    done: '물약이 은빛으로 빛나자 선반 뒤의 문이 열렸어요.',
  },
  {
    id: 'r12',
    f: 2,
    nm: '저울실',
    ic: '⚖️',
    par: 6,
    intro: '저울 옆에 보석 아홉 개가 놓여 있어요. 그중 하나가 가짜예요.',
    gen: (r) => ({ fake: ez.I(r, 0, 8) }),
    objs: [
      {
        id: 'note',
        nm: '저울 안내',
        ic: '📜',
        note: 1,
        tx: '「아홉 보석 중 하나는 납을 넣은 가짜. 진짜보다 무겁다. 저울은 세 번만 움직인다.」',
      },
      {
        id: 'gems',
        nm: '보석 상자',
        ic: '💎',
        tx: '겉보기에는 모두 똑같은 보석이에요.',
      },
    ],
    steps: [
      {
        t: 'scale',
        nm: '보석 저울',
        n: 9,
        k: 3,
        heavy: true,
        fake: (d) => d.fake,
      },
    ],
    hints: [
      "보석을 눌러 왼쪽·오른쪽 접시에 올린 뒤 '달아 보기'를 눌러요.",
      '3개 대 3개를 달면, 무거운 쪽 셋이나 올리지 않은 셋 중에 가짜가 있어요.',
      '남은 셋 중 1개 대 1개를 달면 가짜를 찾을 수 있어요.',
    ],
    done: '가짜 보석을 집어내자 저울이 기울며 숨은 문이 열렸어요.',
  },
  {
    id: 'r13',
    f: 2,
    nm: '증류실',
    ic: '🔥',
    par: 5,
    intro:
      '화로 다섯 개가 늘어선 증류실이에요. 올바른 순서로 불을 켜야 증류기가 돌아가요.',
    gen: (r) => {
      const cols = ez.S(r, [0, 1, 2, 3, 4]),
        asc = r() < 0.5
      return {
        cols,
        asc,
        ord: [0, 1, 2, 3, 4].sort((a, b) =>
          asc ? cols[a] - cols[b] : cols[b] - cols[a],
        ),
      }
    },
    objs: [
      ...[0, 1, 2, 3, 4].map((k) => ({
        id: 'b' + k,
        nm: `${k + 1}번 화로`,
        ic: '🔥',
        note: 1,
        tx: (d) =>
          `${k + 1}번 화로에서 ${ESC_FIRE[d.cols[k]]} 불꽃이 일렁여요.`,
      })),
      {
        id: 'rule',
        nm: '증류 규칙',
        ic: '📋',
        note: 1,
        tx: (d) =>
          `「증류는 가장 ${d.asc ? '약한' : '센'} 불부터 차례로 켠다.」`,
      },
      {
        id: 'book',
        nm: '불꽃 도감',
        ic: '📕',
        note: 1,
        tx: '「불꽃은 붉은색이 가장 약하고, 주황·노랑·하양 순으로 뜨거워지며, 푸른 불꽃이 가장 뜨겁다.」',
      },
    ],
    steps: [
      {
        t: 'order',
        nm: '화로 켜는 순서',
        items: () => [
          '1번 화로',
          '2번 화로',
          '3번 화로',
          '4번 화로',
          '5번 화로',
        ],
        ans: (d) => d.ord,
      },
    ],
    hints: [
      '화로마다 불꽃 색이 달라요.',
      '불꽃 도감에 색마다 얼마나 뜨거운지 적혀 있어요.',
      (d) =>
        `증류 규칙대로 가장 ${d.asc ? '약한(붉은)' : '센(푸른)'} 불꽃 화로부터 눌러요.`,
    ],
    done: '증류기가 돌아가며 김이 문틈을 녹였어요.',
  },
  {
    id: 'r14',
    f: 2,
    nm: '재료 창고',
    ic: '📦',
    par: 6,
    intro:
      '연금술 재료가 쌓인 창고예요. 문 열쇠는 높은 선반 위 어딘가에 있어요.',
    items: {
      rail: { nm: '사다리 기둥', ic: '🪵' },
      rung: { nm: '가로대 묶음', ic: '🥢' },
      ladder: { nm: '사다리', ic: '🪜' },
      jar: { nm: '밀랍 병', ic: '🏺' },
      key: { nm: '창고 열쇠', ic: '🗝️' },
    },
    combos: [
      {
        a: 'rail',
        b: 'rung',
        c: 'ladder',
        tx: '기둥에 가로대를 끼워 사다리를 만들었어요.',
      },
    ],
    objs: [
      {
        id: 'broken',
        nm: '부서진 사다리',
        ic: '🪵',
        tx: '가로대가 다 빠진 사다리 기둥을 챙겼어요.',
        give: 'rail',
      },
      {
        id: 'barrel',
        nm: '나무통',
        ic: '🛢️',
        tx: '통 안에서 가로대 묶음이 나왔어요.',
        give: 'rung',
      },
      {
        id: 'high',
        nm: '높은 선반',
        ic: '🗄️',
        need: 'ladder',
        nt: '손이 닿지 않는 높이에 밀랍으로 봉한 병이 보여요.',
        tx: '사다리를 딛고 올라가 밀랍 병을 꺼냈어요.',
        give: 'jar',
      },
      {
        id: 'oven',
        nm: '화덕',
        ic: '♨️',
        need: 'jar',
        nt: '불씨가 아직 남은 화덕이에요. 무언가를 데울 수 있을 것 같아요.',
        tx: '밀랍 병을 화덕에 대자 밀랍이 녹고, 안에서 열쇠가 나왔어요.',
        give: 'key',
      },
      {
        id: 'list',
        nm: '재고 목록',
        ic: '📋',
        note: 1,
        tx: '「창고 열쇠는 밀랍으로 봉해 높이 둘 것. — 창고지기」',
      },
    ],
    steps: [
      {
        t: 'use',
        nm: '창고 문',
        need: 'key',
        ds: '묵직한 자물쇠가 걸린 창고 문이에요.',
      },
    ],
    hints: [
      '높은 선반에 닿으려면 사다리가 필요해요.',
      '부서진 사다리 기둥과 나무통의 가로대를 가방에서 조합해요.',
      '밀랍 병은 따뜻한 곳에서 녹여야 열려요.',
    ],
    magic: {
      h: 'luna',
      tx: '그림자를 타고 높은 선반 위로 스며들어요.',
      act: (d, st) => {
        if (!st.got.high) {
          st.got.high = 1
          st.inv.push('jar')
        }
        return '그림자가 되어 선반 위로 올라가 밀랍 병을 가져왔어요.'
      },
    },
    done: '창고 열쇠가 딸깍 돌아갔어요.',
  },
  {
    id: 'r15',
    f: 2,
    nm: '연금 봉인문',
    ic: '⚗️',
    par: 10,
    gate: 1,
    intro:
      '3층의 봉인문 앞에 플라스크 세 개와 봉인석 저울이 있어요. 두 시험을 모두 넘어야 해요.',
    gen: (r) => {
      const opts = [
        [8, 5, 3, 4],
        [10, 7, 3, 5],
        [12, 7, 5, 6],
      ].filter((o) => ezJugOk(o.slice(0, 3), [o[0], 0, 0], o[3], false))
      const J = ez.P(r, opts.length ? opts : [[8, 5, 3, 4]])
      return { caps: J.slice(0, 3), tg: J[3], fake: ez.I(r, 0, 8) }
    },
    objs: [
      {
        id: 'rx',
        nm: '봉인문 첫째 글',
        ic: '📜',
        note: 1,
        tx: (d) =>
          `「가득 찬 ${d.caps[0]}방울 플라스크를 나누어, 어느 한 병에 정확히 ${d.tg}방울을 담아라. 샘은 없다.」`,
      },
      {
        id: 'stone',
        nm: '봉인문 둘째 글',
        ic: '🪨',
        note: 1,
        tx: '「봉인석 아홉 중 하나는 속이 빈 가짜. 진짜보다 가볍다. 저울은 두 번만.」',
      },
    ],
    steps: [
      {
        t: 'jug',
        nm: '세 개의 플라스크',
        well: false,
        caps: (d) => d.caps,
        tg: (d) => d.tg,
      },
      {
        t: 'scale',
        nm: '봉인석 저울',
        n: 9,
        k: 2,
        heavy: false,
        fake: (d) => d.fake,
      },
    ],
    hints: [
      '샘이 없으니 처음 가득 찬 플라스크의 물을 옮겨 붓기만 해요.',
      '가운데 병과 작은 병 사이를 오가며 붓다 보면 원하는 양이 생겨요.',
      '저울은 3개 대 3개로 먼저 달고, 가벼운 쪽(또는 남은 셋)에서 1개 대 1개로 달아요.',
    ],
    done: '두 시험을 넘자 봉인이 풀리며 거울 복도로 이어지는 계단이 열렸어요.',
  },

  /* ===== 4층 · 거울 복도 ===== */
  {
    id: 'r16',
    f: 3,
    nm: '거울 대기실',
    ic: '🔆',
    par: 5,
    intro:
      '작은 방에 거울 몇 장이 놓여 있어요. 빛을 목표 ◎까지 보내면 문이 열려요.',
    gen: (r) => ({ m: ezMirror(r, 3, 2) }),
    objs: [
      {
        id: 'sun',
        nm: '빛 구멍',
        ic: '☀️',
        tx: '벽 구멍으로 한 줄기 빛이 들어와요.',
      },
      {
        id: 'plate',
        nm: '안내판',
        ic: '🪧',
        note: 1,
        tx: '「거울은 손으로 돌릴 수 있다. 빛이 ◎에 닿으면 문이 열린다.」',
      },
    ],
    steps: [{ t: 'mirror', nm: '거울 판', m: (d) => d.m }],
    hints: HINT_MIRROR,
    done: '빛이 ◎에 닿자 문이 스르르 열렸어요.',
  },
  {
    id: 'r17',
    f: 3,
    nm: '갈라진 거울방',
    ic: '🧩',
    par: 8,
    intro:
      '커다란 거울이 아홉 조각으로 갈라져 있어요. 조각을 밀어 1부터 8까지 차례로 맞춰야 해요.',
    gen: (r) => ({ b: ezSlide(r, 3, 26) }),
    objs: [
      {
        id: 'frame',
        nm: '거울 틀',
        ic: '🪞',
        note: 1,
        tx: '「조각은 1부터 8까지, 위에서 아래로 왼쪽부터 차례로. 빈자리는 오른쪽 아래.」',
      },
    ],
    steps: [{ t: 'slide', nm: '갈라진 거울', n: 3, b: (d) => d.b }],
    hints: HINT_SLIDE,
    done: '거울이 하나로 붙자 그 속으로 다음 방이 비쳐 보였어요.',
  },
  {
    id: 'r18',
    f: 3,
    nm: '비치는 서가',
    ic: '📖',
    par: 6,
    intro:
      '책등의 글씨가 모두 거울에 비친 것처럼 뒤집혀 있어요. 문은 한글 다섯 글자를 원해요.',
    gen: (r) => {
      const w = ez.P(r, ESC_KO),
        rev = [...w].reverse()
      return {
        w,
        rev: rev.join(''),
        noisy: rev
          .map((ch) => ch + ESC_NOISE[ez.I(r, 0, ESC_NOISE.length - 1)])
          .join(''),
      }
    },
    objs: [
      {
        id: 'spine',
        nm: '책등',
        ic: '📚',
        note: 1,
        tx: (d, st) =>
          `책등에 글씨가 비쳐 보여요: 「${st.fl.clean ? d.rev : d.noisy}」`,
      },
      {
        id: 'sign',
        nm: '서가 안내',
        ic: '🪧',
        note: 1,
        tx: '「거울 서가의 글은 거꾸로 읽는다.」',
      },
      {
        id: 'stain',
        nm: '얼룩진 쪽지',
        ic: '📄',
        note: 1,
        tx: '「얼룩은 글자 사이사이에 하나씩 끼어든다. 첫 글자는 언제나 진짜다.」',
      },
    ],
    steps: [
      {
        t: 'word',
        nm: '문의 글자판 (한글 다섯 글자)',
        ph: '한글 다섯 글자',
        ans: (d) => d.w,
      },
    ],
    hints: [
      '책등 글씨에는 진짜 글자와 얼룩 글자가 섞여 있어요.',
      '첫 글자부터 한 글자 건너 하나씩만 진짜예요.',
      '진짜 글자만 모은 뒤, 순서를 거꾸로 뒤집어 읽어요.',
    ],
    magic: {
      h: 'undine',
      tx: '별빛으로 책등을 비춰 얼룩을 걷어 내요.',
      act: (d, st) => {
        st.fl.clean = 1
        return '별빛 아래에서 얼룩 글자가 사라졌어요. 책등을 다시 조사해 보세요.'
      },
    },
    done: '글자판이 맞춰지자 책장이 거울처럼 갈라졌어요.',
  },
  {
    id: 'r19',
    f: 3,
    nm: '초상화 복도',
    ic: '🖼️',
    par: 6,
    intro:
      '문 네 개가 늘어선 복도에 초상화 셋이 걸려 있어요. 초상화들이 출구를 알려 준대요.',
    gen: (r) => ({ L: ezLiar(r, 4, 3, 1) }),
    objs: [
      {
        id: 'sign',
        nm: '복도 팻말',
        ic: '🪧',
        note: 1,
        tx: '「이 복도의 초상화 셋 중 단 하나만 거짓을 말한다. 출구는 하나뿐.」',
      },
    ],
    steps: [
      {
        t: 'liar',
        nm: '네 개의 문',
        who: ['늙은 사서', '붉은 망토의 기사', '울보 견습생'],
        opts: ['첫째 문', '둘째 문', '셋째 문', '넷째 문'],
        L: (d) => d.L,
      },
    ],
    hints: [
      '딱 한 명만 거짓말을 해요. 문을 하나씩 출구라고 가정해 보세요.',
      '어떤 문을 출구로 가정했을 때 거짓말쟁이가 정확히 한 명이 되면 그게 답이에요.',
      "가정마다 '참인 말'과 '거짓인 말'을 세어 보세요. 거짓이 둘 이상이면 그 문은 아니에요.",
    ],
    done: '올바른 문이 열리고, 초상화들이 아쉽다는 듯 고개를 돌렸어요.',
  },
  {
    id: 'r20',
    f: 3,
    nm: '빛의 문',
    ic: '✴️',
    par: 10,
    gate: 1,
    intro:
      '4층의 봉인문은 열여섯 칸 거울 판이에요. 그런데 거울 하나가 녹슬어 돌아가지 않아요.',
    gen: (r) => ({ m: ezMirror(r, 4, 4) }),
    items: {
      rkey: { nm: '녹슨 열쇠', ic: '🗝️' },
      oil: { nm: '기름병', ic: '🫙' },
    },
    objs: [
      {
        id: 'rust',
        nm: '녹슨 거울',
        ic: '🔒',
        tx: (d, st) =>
          st.fl.oil || st.inv.includes('oil')
            ? '녹슨 거울이 부드럽게 돌아가요.'
            : '거울 하나가 녹슬어 꿈쩍도 하지 않아요. 기름을 치면 돌아갈 것 같아요.',
      },
      {
        id: 'frame',
        nm: '초상화 액자',
        ic: '🖼️',
        tx: '액자 뒤에 녹슨 열쇠가 테이프로 붙어 있었어요.',
        give: 'rkey',
      },
      {
        id: 'locker',
        nm: '청소 도구함',
        ic: '🧹',
        need: 'rkey',
        nt: '녹슨 자물쇠가 걸린 도구함이에요.',
        tx: '도구함 안에 기름병이 있어요. 녹슨 거울에 쓸 수 있겠어요.',
        give: 'oil',
      },
    ],
    steps: [{ t: 'mirror', nm: '빛의 문', m: (d) => d.m, stuck: true }],
    hints: [
      '🔒 표시된 거울은 기름을 쳐야 돌아가요. 초상화 액자부터 살펴봐요.',
      ...HINT_MIRROR.slice(1),
    ],
    magic: {
      h: 'sylva',
      tx: '번개로 녹을 털어 거울을 돌릴 수 있게 해요.',
      act: (d, st) => {
        st.fl.oil = 1
        return '번개가 녹을 털어 냈어요. 녹슨 거울이 돌아가요.'
      },
    },
    done: '빛이 문 한가운데 닿자 거울 복도가 하얗게 빛나며 아래층 길이 열렸어요.',
  },

  /* ===== 5층 · 시계탑 서고 ===== */
  {
    id: 'r21',
    f: 4,
    nm: '톱니실',
    ic: '⚙️',
    par: 6,
    intro:
      '맞물린 톱니 세 개가 문을 막고 있어요. 톱니마다 0부터 7까지 숫자가 새겨져 있어요.',
    gen: (r) => ({
      tg: [0, 0, 0].map(() => ez.I(r, 0, 7)),
      st: [0, 0, 0].map(() => ez.I(r, 0, 7)),
    }),
    objs: [
      {
        id: 'plan',
        nm: '설계도',
        ic: '📐',
        note: 1,
        tx: (d) =>
          `「톱니는 위에서부터 ${d.tg.join(', ')}을(를) 가리켜야 문이 열린다.」`,
      },
      {
        id: 'gear',
        nm: '톱니 축',
        ic: '⚙️',
        note: 1,
        tx: '「톱니는 서로 물려 있어, 한 톱니를 돌리면 바로 아래 톱니도 같은 쪽으로 한 칸 돈다.」',
      },
    ],
    steps: [
      {
        t: 'dial',
        nm: '맞물린 톱니',
        sym: ['0', '1', '2', '3', '4', '5', '6', '7'],
        tg: (d) => d.tg,
        st: (d) => d.st,
        couple: true,
      },
    ],
    hints: [
      '위 톱니를 돌리면 아래 톱니도 따라 돌아요.',
      '맨 아래 톱니는 혼자 돌아요.',
      '맨 위부터 맞추고 한 칸씩 내려오세요. 아래 것은 나중에 다시 고치면 돼요.',
    ],
    done: '톱니가 맞물려 돌며 문이 열렸어요.',
  },
  {
    id: 'r22',
    f: 4,
    nm: '진자실',
    ic: '🔔',
    par: 6,
    intro:
      '진자가 흔들릴 때마다 종 네 개가 울려요. 울린 순서를 그대로 따라 쳐야 해요.',
    gen: (r) => ({ seq: Array.from({ length: 5 }, () => ez.I(r, 0, 3)) }),
    objs: [
      {
        id: 'pend',
        nm: '진자',
        ic: '🕰️',
        note: 1,
        tx: '「종이 울린 순서를 따라 쳐라. 한 번 맞히면 종이 하나 더 운다.」',
      },
    ],
    steps: [{ t: 'bells', nm: '네 개의 종', k: 4, from: 3, seq: (d) => d.seq }],
    hints: HINT_BELL,
    magic: {
      h: 'undine',
      tx: '별빛으로 종소리의 잔향을 눈으로 봐요.',
      act: (d, st) => {
        st.fl.echo = 1
        return '종 위에 별빛 잔향이 남았어요. 울린 순서가 글자로 보여요.'
      },
    },
    done: '다섯 번째 종이 울리자 진자가 멈추고 문이 열렸어요.',
  },
  {
    id: 'r23',
    f: 4,
    nm: '모래시계 방',
    ic: '⏳',
    par: 6,
    intro:
      '크기가 다른 모래시계 세 개가 놓여 있어요. 문의 자물쇠는 숫자 두 자리예요.',
    gen: (r) => {
      const S = ez.P(r, [
          [2, 3, 4],
          [3, 4, 6],
          [4, 5, 10],
          [2, 5, 6],
          [3, 5, 6],
          [4, 6, 9],
          [3, 8, 12],
          [6, 8, 9],
          [4, 6, 10],
          [5, 6, 9],
          [2, 7, 4],
          [3, 7, 2],
          [5, 8, 4],
          [6, 4, 7],
          [5, 7, 2],
        ]),
        g = (a, b) => (b ? g(b, a % b) : a),
        l = S.reduce((a, b) => (a * b) / g(a, b))
      return { S, l }
    },
    objs: [
      ...[0, 1, 2].map((k) => ({
        id: 'h' + k,
        nm: `모래시계 ${k + 1}`,
        ic: '⏳',
        note: 1,
        tx: (d) =>
          `모래가 다 떨어지는 데 ${d.S[k]}분 걸리는 모래시계예요. 다 떨어지면 저절로 다시 뒤집혀요.`,
      })),
      {
        id: 'insc',
        nm: '문의 글',
        ic: '🪧',
        note: 1,
        tx: '「세 모래시계를 한꺼번에 뒤집은 뒤, 셋이 처음으로 다시 함께 다 떨어지는 때. 그 분이 열쇠다.」',
      },
      {
        id: 'base',
        nm: '모래시계 받침',
        ic: '🔥',
        show: (d, st) => !!st.fl.melt,
        note: 1,
        tx: '녹은 유리 아래에 새겨진 글: 「세 수가 모두 나누어떨어지는 가장 작은 수」',
      },
    ],
    steps: [
      { t: 'code', nm: '문의 숫자 자물쇠', len: 2, ans: (d) => ez.p2(d.l) },
    ],
    hints: [
      '모래시계는 다 떨어지면 다시 뒤집혀요. 언제 셋이 함께 떨어질까요?',
      '2분과 3분짜리라면 6분에 처음 함께 떨어져요.',
      '세 수의 최소공배수를 구해요.',
    ],
    magic: {
      h: 'pyra',
      tx: '불꽃으로 받침의 유리를 녹여요.',
      act: (d, st) => {
        st.fl.melt = 1
        return "받침의 유리가 녹아내리며 글씨가 드러났어요. '모래시계 받침'을 조사해 보세요."
      },
    },
    done: '마지막 모래알이 떨어지는 순간 문이 열렸어요.',
  },
  {
    id: 'r24',
    f: 4,
    nm: '멈춘 종탑',
    ic: '🛎️',
    par: 8,
    intro:
      '종탑에 종 다섯 개가 매달려 있어요. 이번엔 일곱 번까지 이어서 울려요.',
    gen: (r) => ({ seq: Array.from({ length: 7 }, () => ez.I(r, 0, 4)) }),
    objs: [
      {
        id: 'rope',
        nm: '종 줄',
        ic: '🪢',
        note: 1,
        tx: '「종탑의 노래는 일곱 음. 넷부터 시작해 하나씩 늘어난다.」',
      },
    ],
    steps: [
      { t: 'bells', nm: '다섯 개의 종', k: 5, from: 4, seq: (d) => d.seq },
    ],
    hints: HINT_BELL,
    done: '종탑의 노래가 끝나자 시계탑 깊은 곳의 문이 열렸어요.',
  },
  {
    id: 'r25',
    f: 4,
    nm: '시간의 문',
    ic: '🕰️',
    par: 9,
    gate: 1,
    intro: '5층의 봉인문 앞에 시계 다섯 개가 저마다 다른 시각을 가리켜요.',
    gen: (r) => {
      const nm = ['은 시계', '금 시계', '나무 시계', '유리 시계', '돌 시계'],
        tm = []
      while (tm.length < 5) {
        const v = ez.I(r, 0, 1439)
        if (tm.every((x) => Math.abs(x - v) > 20)) tm.push(v)
      }
      const ord = [0, 1, 2, 3, 4].sort((a, b) => tm[a] - tm[b])
      return {
        nm,
        tm,
        ord,
        code: ord.map((k) => Math.floor((tm[k] % 60) / 10)).join(''),
      }
    },
    objs: [
      ...[0, 1, 2, 3, 4].map((k) => ({
        id: 'c' + k,
        nm: ['은 시계', '금 시계', '나무 시계', '유리 시계', '돌 시계'][k],
        ic: '🕰️',
        note: 1,
        tx: (d) => {
          const h = Math.floor(d.tm[k] / 60),
            m = d.tm[k] % 60
          return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${m}분을 가리켜요.`
        },
      })),
      {
        id: 'top',
        nm: '문 위의 글',
        ic: '🪧',
        note: 1,
        tx: '「시계를 하루 중 이른 시각부터 세워라.」',
      },
      {
        id: 'stand',
        nm: '시계 받침대',
        ic: '🧱',
        show: (d, st) => st.sv >= 1,
        note: 1,
        tx: "받침대에 새 글이 떠올랐어요: 「줄 세운 시계의 '분'에서 앞자리 숫자만 차례로. (7분은 0)」",
      },
    ],
    steps: [
      { t: 'order', nm: '시계 세우기', items: (d) => d.nm, ans: (d) => d.ord },
      { t: 'code', nm: '시간의 자물쇠', len: 5, ans: (d) => d.code },
    ],
    hints: [
      '오전 시각이 오후 시각보다 일러요.',
      "시계를 다 세우면 '시계 받침대'에 새 단서가 나와요.",
      "세운 순서대로 각 시계의 '분'의 십의 자리 숫자를 이어요. (42분 → 4)",
    ],
    done: '다섯 시계가 한꺼번에 종을 치며 6층으로 가는 문이 열렸어요.',
  },

  /* ===== 6층 · 그림자 서가 ===== */
  {
    id: 'r26',
    f: 5,
    nm: '꺼진 열람실',
    ic: '🕯️',
    par: 6,
    intro:
      '불이 모두 꺼진 열람실이에요. 바로 옆 칸만 겨우 보여요. 오른쪽 아래 출구까지 더듬어 가야 해요.',
    gen: (r) => ({ mz: ezMaze(r, 6, 6) }),
    objs: [
      {
        id: 'candle',
        nm: '꺼진 초',
        ic: '🕯️',
        tx: '심지가 젖어 불이 붙지 않아요.',
      },
    ],
    steps: [{ t: 'maze', nm: '어둠 속 열람실', mz: (d) => d.mz }],
    hints: HINT_MAZE,
    magic: {
      h: 'luna',
      tx: '그림자와 하나가 되어 어둠 속 길을 모두 봐요.',
      act: (d, st) => {
        st.fl.reveal = 1
        return '그림자 너머로 열람실 전체가 보이기 시작했어요.'
      },
    },
    done: '출구의 손잡이를 찾아 밖으로 빠져나왔어요.',
  },
  {
    id: 'r27',
    f: 5,
    nm: '속삭이는 책장',
    ic: '📚',
    par: 7,
    intro:
      '다섯 칸 책장 어딘가에 열쇠가 숨어 있어요. 책 네 권이 저마다 속삭여요.',
    gen: (r) => ({ L: ezLiar(r, 5, 4, 2) }),
    objs: [
      {
        id: 'sign',
        nm: '책장 경고문',
        ic: '⚠️',
        note: 1,
        tx: '「이 책장의 책 넷 중 정확히 둘이 거짓을 속삭인다. 열쇠는 한 칸에만.」',
      },
    ],
    steps: [
      {
        t: 'liar',
        nm: '다섯 칸 책장',
        who: ['검은 표지 책', '찢어진 책', '금박 책', '속삭이는 두루마리'],
        opts: ['1번 칸', '2번 칸', '3번 칸', '4번 칸', '5번 칸'],
        L: (d) => d.L,
      },
    ],
    hints: [
      '이번엔 거짓말쟁이가 정확히 둘이에요.',
      '칸을 하나씩 정답이라고 가정하고 거짓인 말을 세어 보세요.',
      '거짓인 말이 정확히 두 개가 되는 칸은 하나뿐이에요.',
    ],
    done: '열쇠를 꺼내자 책들이 일제히 입을 다물었어요.',
  },
  {
    id: 'r28',
    f: 5,
    nm: '금서 목록실',
    ic: '📜',
    par: 7,
    intro:
      '금서의 이름은 숨겨서 적는 게 규칙이래요. 목록 맨 아래 이름이 문의 암호예요.',
    gen: (r) => {
      const w = ez.P(
          r,
          ESC_WORDS.filter((x) => x.length >= 5),
        ),
        k = ez.I(r, 3, 7)
      return { w, k, c: [...ez.shift(w, k)].reverse().join('') }
    },
    objs: [
      {
        id: 'list',
        nm: '금서 목록',
        ic: '📜',
        note: 1,
        tx: (d) => `목록 맨 아래 이름: 「${d.c}」`,
      },
      {
        id: 'chain',
        nm: '책장의 사슬',
        ic: '⛓️',
        note: 1,
        tx: (d) => `책장을 감은 사슬 고리를 세어 보니 ${'⛓️'.repeat(d.k)}`,
      },
      {
        id: 'rule',
        nm: '사서의 규칙',
        ic: '📋',
        note: 1,
        tx: '「금서의 이름은 거꾸로 쓰고, 사슬 고리 수만큼 알파벳을 밀어 숨긴다.」',
      },
    ],
    steps: [
      {
        t: 'word',
        nm: '목록실의 글자 자물쇠 (영문)',
        ph: '영문 단어',
        ans: (d) => d.w,
      },
    ],
    hints: [
      '숨기는 규칙이 두 단계예요. 거꾸로 쓰기 + 알파벳 밀기.',
      '사슬 고리 수가 밀어 쓴 칸 수예요.',
      (d) => `글자 순서를 뒤집고, 각 글자를 알파벳에서 ${d.k}칸 앞으로 당겨요.`,
    ],
    done: '금서의 진짜 이름을 부르자 목록실 문이 열렸어요.',
  },
  {
    id: 'r29',
    f: 5,
    nm: '사슬 서가',
    ic: '⛓️',
    par: 12,
    intro:
      '사슬에 묶인 책 열다섯 권이 뒤섞여 있어요. 1부터 15까지 차례로 밀어 맞춰야 해요.',
    gen: (r) => ({ b: ezSlide(r, 4, 34) }),
    objs: [
      {
        id: 'tag',
        nm: '서가 이름표',
        ic: '🏷️',
        note: 1,
        tx: '「책은 1부터 15까지, 위에서 아래로 왼쪽부터. 빈자리는 오른쪽 아래.」',
      },
    ],
    steps: [{ t: 'slide', nm: '사슬 서가', n: 4, b: (d) => d.b }],
    hints: HINT_SLIDE,
    magic: {
      h: 'sylva',
      tx: '번개로 사슬을 끊어 뒤엉킨 책을 거의 제자리로 되돌려요.',
      act: (d, st) => {
        const ps = st.ps[st.sv]
        if (ps && ps.b) ps.b = ezSlide(Math.random, 4, 10)
        return '번개가 사슬을 끊자 책들이 거의 제자리로 돌아갔어요.'
      },
    },
    done: '마지막 책이 제자리를 찾자 사슬이 스르르 풀렸어요.',
  },
  {
    id: 'r30',
    f: 5,
    nm: '금서의 문',
    ic: '🌑',
    par: 12,
    gate: 1,
    intro:
      '6층의 봉인문은 어둠 속 미로 끝에 있어요. 문 앞에는 스물다섯 개의 등잔이 기다려요.',
    gen: (r) => ({ mz: ezMaze(r, 8, 8), tg: ezLights(r, 5, 3) }),
    objs: [
      {
        id: 'warn',
        nm: '경고문',
        ic: '⚠️',
        note: 1,
        tx: '「어둠을 지나 문에 닿은 자만 등잔에 손댈 수 있다.」',
      },
      {
        id: 'mural',
        nm: '문의 벽화',
        ic: '🖼️',
        show: (d, st) => st.sv >= 1,
        tx: '문에 등잔 스물다섯 개의 모양이 그려져 있어요. (퍼즐 옆 작은 그림)',
      },
    ],
    steps: [
      { t: 'maze', nm: '어둠의 미로', mz: (d) => d.mz },
      {
        t: 'lights',
        nm: '스물다섯 등잔',
        n: 5,
        tg: (d) => d.tg,
        tgName: '문의 벽화',
      },
    ],
    hints: [
      '먼저 미로를 빠져나가 문 앞에 닿아야 해요.',
      ...HINT_LIGHTS.slice(1),
    ],
    done: '금서의 문이 무겁게 열리며 서고의 가장 깊은 곳으로 계단이 이어졌어요.',
  },

  /* ===== 최하층 · 봉인의 방 ===== */
  {
    id: 'r31',
    f: 6,
    nm: '첫째 봉인 · 불꽃의 시험',
    ic: '🔥',
    par: 9,
    intro:
      '가크룩스의 불꽃이 잠든 방이에요. 꺼진 화로 열여섯 개에 알맞게 불을 붙여야 불꽃 조각을 얻어요.',
    gen: (r) => ({ tg: ezLights(r, 4, 5) }),
    objs: [
      {
        id: 'brazier',
        nm: '불꽃 제단',
        ic: '🔥',
        tx: '제단에 불이 붙을 모양이 그려져 있어요. (퍼즐 옆 작은 그림)',
      },
      {
        id: 'verse',
        nm: '시험의 글',
        ic: '📜',
        note: 1,
        tx: '「불은 번진다. 하나에 붙이면 사방으로.」',
      },
    ],
    steps: [
      {
        t: 'lights',
        nm: '열여섯 화로',
        n: 4,
        tg: (d) => d.tg,
        tgName: '불꽃 제단의 모양',
        icon: '🔥',
      },
    ],
    hints: HINT_LIGHTS,
    magic: {
      h: 'pyra',
      tx: '가크룩스의 불꽃으로 화로 하나에만 정확히 불을 붙여요.',
      act: (d, st) => {
        st.fl.single = 3
        return '불꽃이 손끝에 모였어요. 다음 세 번은 누른 화로 하나만 바뀌어요.'
      },
    },
    done: '불꽃 조각 🔥을 얻었어요.',
  },
  {
    id: 'r32',
    f: 6,
    nm: '둘째 봉인 · 별빛의 시험',
    ic: '✨',
    par: 9,
    intro:
      '아크룩스의 별빛이 잠든 방이에요. 별 여덟 개를 이어 하늘의 별자리를 그려야 해요.',
    gen: (r) => ({ s: ezStars(r, 8, 1) }),
    objs: [
      {
        id: 'pool',
        nm: '별빛 연못',
        ic: '🌊',
        note: 1,
        tx: '연못에 별자리가 비쳐요. 그런데 「연못은 하늘을 거꾸로 비춘다 — 위아래도, 좌우도」라고 적혀 있어요. (퍼즐 옆 작은 그림)',
      },
    ],
    steps: [{ t: 'stars', nm: '별빛의 판', s: (d) => d.s, tf: 'r180' }],
    hints: [
      '연못 그림은 위아래와 좌우가 모두 뒤집힌 모양이에요.',
      '그림을 반 바퀴(180도) 돌리면 진짜 별자리가 돼요.',
      '연못 그림의 오른쪽 아래 별은 판에서 왼쪽 위 별이에요.',
    ],
    magic: {
      h: 'undine',
      tx: '아크룩스의 별빛으로 연못에 비친 모습을 바로 세워요.',
      act: (d, st) => {
        st.fl.truesky = 1
        return '연못의 별자리가 바로 섰어요.'
      },
    },
    done: '별빛 조각 ✨을 얻었어요.',
  },
  {
    id: 'r33',
    f: 6,
    nm: '셋째 봉인 · 번개의 시험',
    ic: '⚡',
    par: 9,
    intro:
      '미모사의 번개가 잠든 방이에요. 서로 맞물린 문양 고리 네 개를 맞춰야 해요.',
    gen: (r) => ({
      tg: [0, 0, 0, 0].map(() => ez.I(r, 0, 7)),
      st: [0, 0, 0, 0].map(() => ez.I(r, 0, 7)),
    }),
    objs: [
      {
        id: 'riddle',
        nm: '번개의 글',
        ic: '📜',
        note: 1,
        tx: (d) =>
          `「위에서부터 ${d.tg.map((i) => ESC_RUNE[i]).join(' ')} 이 하늘에 서면, 번개가 길을 연다.」`,
      },
      {
        id: 'gear',
        nm: '고리 축',
        ic: '⚙️',
        note: 1,
        tx: '「고리는 서로 물려 있어, 하나를 돌리면 바로 아래 고리도 같은 쪽으로 한 칸 돈다.」',
      },
    ],
    steps: [
      {
        t: 'dial',
        nm: '번개의 네 고리',
        sym: ESC_RUNE,
        tg: (d) => d.tg,
        st: (d) => d.st,
        couple: true,
      },
    ],
    hints: [
      '위 고리를 돌리면 아래 고리도 따라 돌아요.',
      '맨 아래 고리는 혼자 돌아요.',
      '맨 위부터 하나씩 맞추며 내려와요.',
    ],
    magic: {
      h: 'sylva',
      tx: '미모사의 번개로 고리 사이의 맞물림을 끊어요.',
      act: (d, st) => {
        st.fl.free = 1
        return '번개가 축을 끊었어요. 이제 고리가 하나씩 따로 돌아요.'
      },
    },
    done: '번개 조각 ⚡을 얻었어요.',
  },
  {
    id: 'r34',
    f: 6,
    nm: '넷째 봉인 · 그림자의 시험',
    ic: '🌑',
    par: 10,
    intro:
      '이마이의 그림자가 잠든 방이에요. 칠흑 같은 미로 끝에 그림자 조각이 있어요.',
    gen: (r) => ({ mz: ezMaze(r, 9, 9) }),
    objs: [
      {
        id: 'echo',
        nm: '그림자의 속삭임',
        ic: '🌫️',
        tx: '「보이지 않는 자가 끝까지 남는다.」 이마이탑의 말이 어둠 속에서 울려요.',
      },
    ],
    steps: [{ t: 'maze', nm: '그림자 미로', mz: (d) => d.mz }],
    hints: HINT_MAZE,
    magic: {
      h: 'luna',
      tx: '이마이의 그림자로 미로 전체를 내려다봐요.',
      act: (d, st) => {
        st.fl.reveal = 1
        return '그림자 너머로 미로 전체가 보여요.'
      },
    },
    done: '그림자 조각 🌑을 얻었어요.',
  },
  {
    id: 'r35',
    f: 6,
    nm: '별을 삼킨 자',
    ic: '👁️',
    par: 15,
    gate: 1,
    intro:
      '서고의 가장 깊은 곳, 십자 모양 제단 위에 금서 「별을 삼킨 자」가 떠 있어요. 네 조각으로 봉인을 다시 걸어야 해요.',
    gen: (r) => {
      const sp = ez.I(r, 0, 3),
        posPiece = [0, 3, 1, 2]
      return { sp, ans: [0, 1, 2, 3].map((k) => posPiece[(sp + k) % 4]) }
    },
    objs: [
      {
        id: 'altar',
        nm: '십자 제단',
        ic: '✝️',
        note: 1,
        tx: (d) =>
          `「제단의 ${['위', '오른쪽', '아래', '왼쪽'][d.sp]}부터 시계 방향으로, 조각을 하나씩 끼워라.」`,
      },
      {
        id: 'map',
        nm: '남십자자리 별지도',
        ic: '🗺️',
        note: 1,
        tx: '「머리는 가크룩스(불꽃), 발은 아크룩스(별빛), 동쪽 팔은 미모사(번개), 서쪽 팔은 이마이(그림자).」',
      },
      {
        id: 'warn',
        nm: '오래된 경고',
        ic: '⚠️',
        note: 1,
        tx: '「땅의 지도와 달리, 하늘을 올려다보며 그린 지도에서는 동쪽이 왼쪽에 있다.」',
      },
    ],
    steps: [
      {
        t: 'order',
        nm: '봉인 조각 끼우기',
        items: () => [
          '🔥 불꽃 조각',
          '✨ 별빛 조각',
          '⚡ 번개 조각',
          '🌑 그림자 조각',
        ],
        ans: (d) => d.ans,
      },
      { t: 'boss', nm: '별을 삼킨 자' },
    ],
    hints: [
      '제단 모양은 남십자자리예요. 위가 머리, 아래가 발이에요.',
      '하늘 지도에서는 동쪽이 왼쪽이에요. 그래서 미모사(번개)가 왼쪽, 이마이(그림자)가 오른쪽이에요.',
      (d) =>
        `${['위', '오른쪽', '아래', '왼쪽'][d.sp]}에서 시작해 시계 방향(위→오른쪽→아래→왼쪽)으로 그 자리의 조각을 끼워요.`,
    ],
    done: '「별을 삼킨 자」가 금서 속으로 다시 봉인되었어요. 서고의 모든 문이 열렸어요!',
  },
]
ESC_ROOMS.forEach((R, i) => {
  R.no = i + 1
})
function escRoom(id) {
  return ESC_ROOMS.find((R) => R.id === id) || null
}
function escData(R, att) {
  const k = `${R.id}:${att || 0}`
  if (!escx.dc[k])
    escx.dc[k] = R.gen
      ? R.gen(
          seeded(
            `${online.uid || (me && me.name) || 'x'}:${ESC_ID}:${R.id}:${att || 0}`,
          ),
        )
      : {}
  return escx.dc[k]
}
function escRun(R) {
  return R && me.esc && me.esc.runs ? me.esc.runs[R.id] || null : null
}
function escNewRun(R, att) {
  const st = {
    att: att || 0,
    t: 0,
    last: Date.now(),
    h: 0,
    wr: 0,
    lk: 0,
    inv: [],
    got: {},
    notes: [],
    fl: {},
    say: '',
    ps: [],
    sv: 0,
    mg: 0,
    clear: null,
  }
  const S = R.steps[0]
  st.ps[0] = EW[S.t].init(S, escData(R, st.att), st)
  return st
}
function escTick(st) {
  const now = Date.now()
  st.t += Math.min(Math.max(0, now - (st.last || now)), ESC_GAP)
  st.last = now
}
function escLockLeft(st) {
  return Math.max(0, (st.lk || 0) - Date.now())
}
function escTot() {
  const D = me && me.esc && me.esc.id === ESC_ID ? me.esc.done || {} : {},
    v = Object.values(D)
  return {
    rooms: v.length,
    stars: v.reduce((a, x) => a + (x.s || 0), 0),
    t: v.reduce((a, x) => a + (x.t || 0), 0),
  }
}
function escRoomRw(R, s) {
  const rw = { gold: 80 + 20 * R.f, exp: 60 + 40 * R.f }
  if (s >= 3) rw.dust = 2
  return rw
}
function escStarTxt(s) {
  return '★'.repeat(s) + '☆'.repeat(3 - s)
}

/* ----- 퍼즐 14종 ----- */
function escLockHtml(st) {
  const lk = escLockLeft(st)
  return lk
    ? `<div class="muted" style="font-size:12px;color:var(--hp)">자물쇠가 잠겼어요. <span id="esc-lk" class="num">${Math.ceil(lk / 1000)}</span>초 뒤에 다시 할 수 있어요.</div>`
    : ''
}
function escAnsView(S, st, num) {
  const lk = escLockLeft(st)
  return `<div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="esc-in" ${num ? `inputmode="numeric" maxlength="${S.len}"` : `maxlength="20"`} placeholder="${num ? `숫자 ${S.len}자리` : S.ph || '정답'}" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:0;max-width:none" ${lk ? 'disabled' : ''}><button class="btn primary" data-esc="w" data-a="go" ${lk ? 'disabled' : ''}>풀기</button></div>${escLockHtml(st)}`
}
function escMirXY(n, side, i) {
  return side === 'l'
    ? [i + 1, 0]
    : side === 'r'
      ? [i + 1, n + 1]
      : side === 't'
        ? [0, i + 1]
        : [n + 1, i + 1]
}
function escStarSvg(s, edges, tf, live, ps) {
  const P = s.pts.map((p) =>
    tf === 'mx'
      ? { x: 100 - p.x, y: p.y }
      : tf === 'r180'
        ? { x: 100 - p.x, y: 100 - p.y }
        : p,
  )
  const lines = edges
    .map((e) => {
      const [a, b] = e.split('-').map(Number)
      return `<line x1="${P[a].x}" y1="${P[a].y}" x2="${P[b].x}" y2="${P[b].y}"/>`
    })
    .join('')
  const dots = P.map((p, i) =>
    live
      ? `<g data-esc="w" data-a="st" data-i="${i}" class="escstar${ps.sel === i ? ' sel' : ''}"><circle cx="${p.x}" cy="${p.y}" r="9" class="hit"/><circle cx="${p.x}" cy="${p.y}" r="4.2"/><text x="${p.x}" y="${p.y - 7}">${String.fromCharCode(65 + i)}</text></g>`
      : `<circle cx="${p.x}" cy="${p.y}" r="3.4"/>`,
  ).join('')
  return `<svg viewBox="0 0 100 100" class="escsky${live ? '' : ' ref'}" aria-hidden="${live ? 'false' : 'true'}">${lines}${dots}</svg>`
}
const EW = {
  code: {
    init: () => ({}),
    view: (S, d, ps, st) => escAnsView(S, st, true),
    act: (S, d, ps, a, v) =>
      a === 'go'
        ? String(v || '').replace(/\D/g, '') === String(S.ans(d))
          ? 'ok'
          : 'bad'
        : null,
  },
  word: {
    init: () => ({}),
    view: (S, d, ps, st) => escAnsView(S, st, false),
    act: (S, d, ps, a, v) =>
      a === 'go' ? (ez.norm(v) === ez.norm(S.ans(d)) ? 'ok' : 'bad') : null,
  },
  use: {
    init: () => ({}),
    view: (S, d, ps, st) =>
      `<p class="muted" style="margin:0;font-size:13px">${S.ds || ''}</p><div><button class="btn primary" data-esc="w" data-a="use">${S.nm} 열기</button></div>`,
    act: (S, d, ps, a, v, st) =>
      a === 'use'
        ? st.inv.includes(S.need)
          ? 'ok'
          : { say: '맞는 물건이 아직 가방에 없어요.' }
        : null,
  },
  order: {
    init: () => ({ q: [] }),
    view(S, d, ps, st) {
      const it = S.items(d),
        lk = escLockLeft(st)
      return `<div class="escq">${it.map((_, k) => `<span class="escslot${ps.q[k] != null ? ' on' : ''}">${ps.q[k] != null ? esc(it[ps.q[k]]) : k + 1}</span>`).join('')}</div>
        <div class="escbtns">${it.map((x, k) => `<button class="btn mini" data-esc="w" data-a="pick" data-i="${k}" ${ps.q.includes(k) || lk ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div>
        <div><button class="linkbtn" data-esc="w" data-a="undo" ${ps.q.length ? '' : 'disabled'} style="font-size:12px">하나 빼기</button></div>${escLockHtml(st)}`
    },
    act(S, d, ps, a, v) {
      if (a === 'undo') {
        ps.q.pop()
        return
      }
      if (a !== 'pick' || ps.q.includes(v)) return
      ps.q.push(v)
      const ans = S.ans(d)
      if (ps.q.length < ans.length) return
      const ok = ps.q.every((x, k) => x === ans[k])
      ps.q = []
      return ok ? 'ok' : 'bad'
    },
  },
  liar: {
    init: () => ({}),
    view(S, d, ps, st) {
      const L = S.L(d),
        O = S.opts,
        lk = escLockLeft(st)
      const say = (s) =>
        s.k === 0
          ? `열쇠는 ${O[s.a]}에 있어.`
          : s.k === 1
            ? `${O[s.a]}에는 없어.`
            : `${O[s.a]} 아니면 ${O[s.b]}야.`
      return `<div class="stack" style="gap:5px">${L.S.map((s, k) => `<div class="escsay"><b>${S.who[k]}</b> 「${say(s)}」</div>`).join('')}</div>
        <div class="escbtns">${O.map((x, k) => `<button class="btn mini" data-esc="w" data-a="pick" data-i="${k}" ${lk ? 'disabled' : ''}>${x}</button>`).join('')}</div>${escLockHtml(st)}`
    },
    act: (S, d, ps, a, v) =>
      a === 'pick' ? (v === S.L(d).ans ? 'ok' : 'bad') : null,
  },
  lights: {
    init: (S) => ({ g: Array(S.n * S.n).fill(0) }),
    view(S, d, ps, st) {
      const n = S.n,
        tg = S.tg(d),
        ic = S.icon || '🕯️'
      return `<div class="row" style="gap:14px;align-items:flex-start;flex-wrap:wrap">
        <div class="escgrid" style="--n:${n}">${ps.g.map((v, i) => `<button class="esclamp${v ? ' on' : ''}" data-esc="w" data-a="tap" data-i="${i}" aria-label="${i + 1}번">${v ? ic : ''}</button>`).join('')}</div>
        <div class="stack" style="gap:6px"><span class="muted" style="font-size:12px">${S.tgName || '벽화의 모양'}</span><div class="escgrid mini" style="--n:${n}">${tg.map((v) => `<i class="${v ? 'on' : ''}"></i>`).join('')}</div>
          ${st.fl.single ? `<span style="font-size:12px;color:var(--brass)">✦ 다음 ${st.fl.single}번은 하나만 뒤집혀요</span>` : ''}
          <button class="linkbtn" data-esc="w" data-a="reset" style="font-size:12px">모두 끄기</button></div></div>`
    },
    act(S, d, ps, a, v, st) {
      if (a === 'reset') {
        ps.g = ps.g.map(() => 0)
        return
      }
      if (a !== 'tap') return
      const one = st.fl.single > 0
      if (one) st.fl.single--
      ezPress(ps.g, S.n, v, one)
      const tg = S.tg(d)
      return ps.g.every((x, i) => x === tg[i]) ? 'ok' : null
    },
  },
  mirror: {
    init: (S, d) => ({ o: S.m(d).start.slice() }),
    view(S, d, ps, st) {
      const M = S.m(d),
        n = M.n,
        tr = ezTrace(n, M.cells, ps.o, M.sr),
        on = new Set(tr.path),
        hit = tr.side === M.ex.side && tr.i === M.ex.i
      const [ty, tx] = escMirXY(n, M.ex.side, M.ex.i),
        oil = st.fl.oil || st.inv.includes('oil'),
        out = []
      for (let Y = 0; Y < n + 2; Y++)
        for (let X = 0; X < n + 2; X++) {
          const inner = Y > 0 && X > 0 && Y <= n && X <= n
          if (!inner) {
            out.push(
              Y === M.sr + 1 && X === 0
                ? `<span class="escedge sun">☀️</span>`
                : Y === ty && X === tx
                  ? `<span class="escedge tgt${hit ? ' hit' : ''}">${hit ? '✦' : '◎'}</span>`
                  : `<span></span>`,
            )
            continue
          }
          const c = (Y - 1) * n + X - 1,
            lock = S.stuck && c === M.stuck && !oil
          out.push(
            M.cells[c]
              ? `<button class="escmir${on.has(c) ? ' lit' : ''}${lock ? ' lock' : ''}" data-esc="w" data-a="rot" data-i="${c}">${ps.o[c] ? '╲' : '╱'}${lock ? '<small>🔒</small>' : ''}</button>`
              : `<span class="escmir empty${on.has(c) ? ' lit' : ''}"></span>`,
          )
        }
      return `<div class="escmirs" style="--n:${n + 2}">${out.join('')}</div><div class="muted" style="font-size:12px">거울을 누르면 방향이 바뀌어요. 빛이 지나는 칸은 밝게 보여요.</div>`
    },
    act(S, d, ps, a, v, st) {
      if (a !== 'rot') return
      const M = S.m(d)
      if (!M.cells[v]) return
      if (S.stuck && v === M.stuck && !(st.fl.oil || st.inv.includes('oil')))
        return { say: '🔒 녹슨 거울이 꿈쩍도 하지 않아요.' }
      ps.o[v] ^= 1
      const tr = ezTrace(M.n, M.cells, ps.o, M.sr)
      return tr.side === M.ex.side && tr.i === M.ex.i ? 'ok' : null
    },
  },
  slide: {
    init: (S, d) => ({ b: S.b(d).slice() }),
    view: (S, d, ps) =>
      `<div class="escslide" style="--n:${S.n}">${ps.b.map((v, i) => (v ? `<button class="esctile${v === i + 1 ? ' ok' : ''}" data-esc="w" data-a="mv" data-i="${i}">${v}</button>` : `<span class="esctile blank"></span>`)).join('')}</div>`,
    act(S, d, ps, a, v) {
      if (a !== 'mv') return
      const n = S.n,
        z = ps.b.indexOf(0),
        dx = Math.abs((z % n) - (v % n)),
        dy = Math.abs(Math.floor(z / n) - Math.floor(v / n))
      if (dx + dy !== 1) return
      ps.b[z] = ps.b[v]
      ps.b[v] = 0
      return ezSlideOk(ps.b) ? 'ok' : null
    },
  },
  stars: {
    init: () => ({ e: [], sel: -1 }),
    view(S, d, ps, st) {
      const s = S.s(d),
        tf = st.fl.truesky ? '' : S.tf
      return `<div class="row" style="gap:14px;align-items:flex-start;flex-wrap:wrap">${escStarSvg(s, ps.e, '', true, ps)}
        <div class="stack" style="gap:6px"><span class="muted" style="font-size:12px">${tf === 'mx' ? '천장 지도 (거울 지도)' : tf === 'r180' ? '연못에 비친 모습' : '정답 성도'}</span>${escStarSvg(s, s.edges, tf, false)}
        <span class="muted" style="font-size:12px">선 ${ps.e.length} / ${s.edges.length}</span><button class="linkbtn" data-esc="w" data-a="reset" style="font-size:12px">선 모두 지우기</button></div></div>
        <div class="muted" style="font-size:12px">별 하나를 누르고 다른 별을 누르면 선이 이어지고, 같은 선을 다시 그으면 지워져요.</div>`
    },
    act(S, d, ps, a, v) {
      if (a === 'reset') {
        ps.e = []
        ps.sel = -1
        return
      }
      if (a !== 'st') return
      if (ps.sel < 0 || ps.sel === v) {
        ps.sel = ps.sel === v ? -1 : v
        return
      }
      const k = ps.sel < v ? `${ps.sel}-${v}` : `${v}-${ps.sel}`
      ps.e = ps.e.includes(k) ? ps.e.filter((x) => x !== k) : [...ps.e, k]
      ps.sel = -1
      const tg = S.s(d).edges
      return ps.e.length === tg.length && tg.every((x) => ps.e.includes(x))
        ? 'ok'
        : null
    },
  },
  scale: {
    init: (S, d) => ({
      fake: S.fake(d),
      side: Array(S.n).fill(0),
      used: 0,
      log: [],
    }),
    view(S, d, ps, st) {
      const lk = escLockLeft(st),
        L = ps.side.filter((x) => x === 1).length,
        R = ps.side.filter((x) => x === 2).length
      return `<div class="escgems">${ps.side.map((s, i) => `<button class="escgem s${s}" data-esc="w" data-a="gem" data-i="${i}">💎<small>${i + 1}</small><em>${s === 1 ? '왼쪽' : s === 2 ? '오른쪽' : ''}</em></button>`).join('')}</div>
        <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" data-esc="w" data-a="weigh" ${ps.used >= S.k ? 'disabled' : ''}>⚖️ 달아 보기 (${L} : ${R})</button><span class="muted" style="font-size:12px">남은 횟수 ${S.k - ps.used}번 · 가짜는 진짜보다 ${S.heavy ? '무거워요' : '가벼워요'}</span></div>
        ${ps.log.length ? `<div class="stack" style="gap:2px;font-size:12.5px">${ps.log.map((x, i) => `<div>${i + 1}번째: ${x}</div>`).join('')}</div>` : ''}
        <div class="stack" style="gap:4px"><span class="muted" style="font-size:12px">가짜라고 생각하는 보석</span><div class="escbtns">${ps.side.map((_, i) => `<button class="btn mini" data-esc="w" data-a="acc" data-i="${i}" ${lk ? 'disabled' : ''}>${i + 1}번</button>`).join('')}</div></div>${escLockHtml(st)}`
    },
    act(S, d, ps, a, v) {
      if (a === 'gem') {
        ps.side[v] = (ps.side[v] + 1) % 3
        return
      }
      if (a === 'weigh') {
        const L = ps.side
            .map((s, i) => (s === 1 ? i : -1))
            .filter((i) => i >= 0),
          R = ps.side.map((s, i) => (s === 2 ? i : -1)).filter((i) => i >= 0)
        if (!L.length || L.length !== R.length)
          return { say: '양쪽 접시에 같은 수의 보석을 올려야 해요.' }
        if (ps.used >= S.k) return
        ps.used++
        const w = (x) => (x.includes(ps.fake) ? (S.heavy ? 1 : -1) : 0),
          dl = w(L) - w(R)
        ps.log.push(
          `[${L.map((i) => i + 1).join(',')}] 대 [${R.map((i) => i + 1).join(',')}] → ${dl > 0 ? '왼쪽이 무거워요' : dl < 0 ? '오른쪽이 무거워요' : '평형이에요'}`,
        )
        ps.side = ps.side.map(() => 0)
        return
      }
      if (a === 'acc') {
        if (v === ps.fake) return 'ok'
        ps.fake = Math.floor(Math.random() * S.n)
        ps.used = 0
        ps.log = []
        ps.side = ps.side.map(() => 0)
        return {
          bad: 1,
          say: '틀렸어요! 보석이 다시 섞여서 저울을 처음부터 쓸 수 있어요.',
        }
      }
    },
  },
  bells: {
    init: (S) => ({ stage: S.from, q: [] }),
    view(S, d, ps, st) {
      const seq = S.seq(d)
      return `<div class="escbells">${ESC_BELL.slice(0, S.k)
        .map(
          (b, i) =>
            `<button class="escbell" data-esc="w" data-a="b" data-i="${i}" data-bi="${i}" style="--bc:${b.c}">🔔<small>${b.nm}</small></button>`,
        )
        .join('')}</div>
        <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" data-esc="w" data-a="play">▶ 종소리 듣기 (${ps.stage}음)</button><span class="muted" style="font-size:12px">${ps.stage}음 중 ${ps.q.length}음 · 마지막 ${seq.length}음까지</span></div>
        ${
          st.fl.echo
            ? `<div style="font-size:12.5px;color:var(--brass)">✨ 잔향: ${seq
                .slice(0, ps.stage)
                .map((i) => ESC_BELL[i].nm)
                .join(' - ')}</div>`
            : ''
        }`
    },
    act(S, d, ps, a, v) {
      const seq = S.seq(d)
      if (a === 'play') {
        escBells(seq.slice(0, ps.stage))
        return
      }
      if (a !== 'b') return
      escBellHit(v)
      if (seq[ps.q.length] !== v) {
        ps.q = []
        return { say: '음이 어긋났어요. 다시 들어 보고 처음부터 쳐요.' }
      }
      ps.q.push(v)
      if (ps.q.length < ps.stage) return
      if (ps.stage >= seq.length) return 'ok'
      ps.stage++
      ps.q = []
      setTimeout(() => escBells(seq.slice(0, ps.stage)), 700)
      return { say: `좋아요! 이번엔 ${ps.stage}음이에요.` }
    },
  },
  dial: {
    init(S, d) {
      const p = S.st(d).slice(),
        tg = S.tg(d)
      if (p.every((x, i) => x === tg[i])) p[0] = (p[0] + 1) % S.sym.length
      return { pos: p }
    },
    view(S, d, ps, st) {
      const m = S.sym.length,
        cpl = S.couple && !st.fl.free
      return `<div class="stack" style="gap:6px">${ps.pos
        .map(
          (
            p,
            i,
          ) => `<div class="escdial"><span class="muted num" style="width:16px">${i + 1}</span><button class="btn mini" data-esc="w" data-a="l" data-i="${i}">◀</button>
        <span class="escsym dim">${S.sym[(p + m - 1) % m]}</span><span class="escsym cur">${S.sym[p]}</span><span class="escsym dim">${S.sym[(p + 1) % m]}</span>
        <button class="btn mini" data-esc="w" data-a="r" data-i="${i}">▶</button></div>`,
        )
        .join('')}</div>
        ${cpl ? `<div class="muted" style="font-size:12px">⚙️ 고리가 물려 있어, 돌리면 바로 아래 고리도 같은 쪽으로 한 칸 돌아요.</div>` : S.couple ? `<div style="font-size:12px;color:var(--brass)">⚡ 맞물림이 끊겨 고리가 하나씩 돌아요.</div>` : ''}`
    },
    act(S, d, ps, a, v, st) {
      if (a !== 'l' && a !== 'r') return
      const m = S.sym.length,
        s = a === 'l' ? -1 : 1
      ps.pos[v] = (ps.pos[v] + s + m) % m
      if (S.couple && !st.fl.free && v + 1 < ps.pos.length)
        ps.pos[v + 1] = (ps.pos[v + 1] + s + m) % m
      const tg = S.tg(d)
      return ps.pos.every((x, i) => x === tg[i]) ? 'ok' : null
    },
  },
  maze: {
    init: () => ({ p: 0, seen: [0] }),
    view(S, d, ps, st) {
      const M = S.mz(d),
        { w, h, W } = M,
        px = ps.p % w,
        py = Math.floor(ps.p / w),
        seen = new Set(ps.seen),
        out = []
      for (let i = 0; i < w * h; i++) {
        const x = i % w,
          y = Math.floor(i / w),
          near = Math.abs(x - px) + Math.abs(y - py) <= 1,
          vis = st.fl.reveal || seen.has(i) || near
        const b = W[i],
          cls = vis
            ? `${b & 1 ? ' n' : ''}${b & 2 ? ' e' : ''}${b & 4 ? ' s' : ''}${b & 8 ? ' w' : ''}`
            : ' fog'
        out.push(
          `<span class="esccell${cls}${seen.has(i) && vis ? ' been' : ''}">${i === ps.p ? '🧙' : i === w * h - 1 && vis ? '🚪' : ''}</span>`,
        )
      }
      return `<div class="escmaze" style="--w:${w}">${out.join('')}</div>
        <div class="escpad"><span></span><button class="btn" data-esc="w" data-a="mv" data-i="0" aria-label="위로">▲</button><span></span>
        <button class="btn" data-esc="w" data-a="mv" data-i="3" aria-label="왼쪽으로">◀</button><span class="muted" style="font-size:11px;text-align:center;align-self:center">이동</span><button class="btn" data-esc="w" data-a="mv" data-i="1" aria-label="오른쪽으로">▶</button>
        <span></span><button class="btn" data-esc="w" data-a="mv" data-i="2" aria-label="아래로">▼</button><span></span></div>`
    },
    act(S, d, ps, a, v) {
      if (a !== 'mv') return
      const M = S.mz(d),
        bit = [1, 2, 4, 8][v]
      if (M.W[ps.p] & bit) return { say: '벽에 막혔어요.' }
      ps.p += [-M.w, 1, M.w, -1][v]
      if (!ps.seen.includes(ps.p)) ps.seen.push(ps.p)
      return ps.p === M.w * M.h - 1 ? 'ok' : null
    },
  },
  jug: {
    init: (S, d) => {
      const c = S.caps(d)
      return {
        v: S.well ? c.map(() => 0) : c.map((x, i) => (i ? 0 : x)),
        sel: -1,
        evap: 0,
      }
    },
    view(S, d, ps, st) {
      const c = S.caps(d),
        tg = S.tg(d)
      return `<div class="escjugs">${c
        .map(
          (
            cap,
            i,
          ) => `<div class="escjug${ps.sel === i ? ' sel' : ''}"><button class="escjugb" data-esc="w" data-a="j" data-i="${i}" aria-label="${cap}방울 병"><span class="fill" style="height:${(ps.v[i] / cap) * 100}%"></span><b class="num">${ps.v[i]}</b></button>
        <span class="muted" style="font-size:11.5px">${cap}방울 병</span>${S.well ? `<span class="row" style="gap:4px"><button class="btn mini" data-esc="w" data-a="fill" data-i="${i}">채우기</button><button class="btn mini" data-esc="w" data-a="empty" data-i="${i}">비우기</button></span>` : ''}</div>`,
        )
        .join('')}</div>
        <div class="muted" style="font-size:12px">${ps.sel >= 0 ? `${c[ps.sel]}방울 병을 골랐어요. 부을 병을 누르세요. (같은 병을 누르면 취소)` : '병을 하나 누른 뒤 다른 병을 누르면 옮겨 부어요.'} · 목표: 한 병에 정확히 <b style="color:var(--vellum)">${tg}방울</b></div>
        <div class="row" style="gap:8px;flex-wrap:wrap">${st.fl.evap && !ps.evap ? `<button class="btn mini" data-esc="w" data-a="evap" ${ps.sel < 0 ? 'disabled' : ''}>🔥 불꽃으로 한 방울 증발</button>` : ''}<button class="linkbtn" data-esc="w" data-a="reset" style="font-size:12px">처음으로</button></div>`
    },
    act(S, d, ps, a, v, st) {
      const c = S.caps(d),
        tg = S.tg(d)
      if (a === 'reset') {
        Object.assign(ps, EW.jug.init(S, d), { evap: ps.evap })
        return
      }
      if (a === 'fill' && S.well) {
        ps.v[v] = c[v]
        ps.sel = -1
      } else if (a === 'empty' && S.well) {
        ps.v[v] = 0
        ps.sel = -1
      } else if (
        a === 'evap' &&
        st.fl.evap &&
        !ps.evap &&
        ps.sel >= 0 &&
        ps.v[ps.sel] > 0
      ) {
        ps.v[ps.sel]--
        ps.evap = 1
        ps.sel = -1
      } else if (a === 'j') {
        if (ps.sel < 0 || ps.sel === v) {
          ps.sel = ps.sel === v ? -1 : v
          return
        }
        const m = Math.min(ps.v[ps.sel], c[v] - ps.v[v])
        ps.v[ps.sel] -= m
        ps.v[v] += m
        ps.sel = -1
      } else return
      return ps.v.includes(tg) ? 'ok' : null
    },
  },
  boss: {
    init: () => ({}),
    view: () => `<p style="margin:0">봉인 조각이 제자리를 찾자, 금서가 찢어지며 <b>「별을 삼킨 자」</b>가 기어 나왔어요. 다시 가두려면 쓰러뜨려야 해요.</p>
      <div><button class="btn primary" data-esc="boss">⚔️ 맞서 싸운다</button></div><div class="muted" style="font-size:12px">져도 피로나 벌칙 없이 다시 도전할 수 있어요.</div>`,
    act: () => null,
  },
}
function escBellHit(i) {
  const el = document.querySelector(`[data-bi="${i}"]`)
  if (el) {
    el.classList.add('lit')
    setTimeout(() => el.classList.remove('lit'), 300)
  }
  if (!snd.on) return
  const ctx = sndCtx()
  if (!ctx || ctx.state !== 'running') return
  const f = [523.3, 659.3, 784, 987.8, 1174.7][i] || 600,
    t0 = ctx.currentTime + 0.01,
    o = ctx.createOscillator(),
    g = ctx.createGain()
  o.type = 'triangle'
  o.frequency.value = f
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(0.2, t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.5)
  o.connect(g)
  g.connect(ctx.destination)
  o.start(t0)
  o.stop(t0 + 0.55)
}
function escBells(seq) {
  ;(escx.bt || []).forEach(clearTimeout)
  escx.bt = seq.map((b, k) => setTimeout(() => escBellHit(b), 250 + k * 620))
}

/* ----- 진행 ----- */
function escOpen(id, replay) {
  const R = escRoom(id)
  if (!R || !me || battle) return
  const E = myEsc()
  if (!escFloorOpen(R.f)) return
  let st = E.runs[R.id]
  if (replay || !st) {
    const att =
      replay || E.done[R.id] ? (E.att[R.id] = (E.att[R.id] || 0) + 1) : 0
    st = E.runs[R.id] = escNewRun(R, att)
  } else if (!st.clear) st.last = Date.now()
  escx.open = R.id
  save()
  render()
  window.scrollTo({ top: 0 })
}
function escLeave() {
  const R = escRoom(escx.open),
    st = escRun(R)
  if (st && !st.clear) escTick(st)
  escx.open = null
  save()
  render()
}
function escWrong(st) {
  st.wr = (st.wr || 0) + 1
  if (st.wr >= 3) {
    st.wr = 0
    st.lk = Date.now() + ESC_LOCK
    return '세 번 연달아 틀려 자물쇠가 30초 동안 잠겼어요.'
  }
  return `틀렸어요. (연달아 ${st.wr}번)`
}
function escStepDone(R, st) {
  st.wr = 0
  st.sv++
  if (st.sv >= R.steps.length) {
    escClear(R, st)
    return
  }
  const S = R.steps[st.sv]
  st.ps[st.sv] = EW[S.t].init(S, escData(R, st.att), st)
  st.say = `✦ 「${R.steps[st.sv - 1].nm}」을(를) 풀었어요! 다음은 「${S.nm}」이에요.`
}
function escClear(R, st) {
  escTick(st)
  const t = st.t,
    s = st.h === 0 && t <= R.par * 60000 ? 3 : st.h <= 1 ? 2 : 1,
    E = myEsc()
  const rec = st.att === 0 && !E.done[R.id] && escOn() && escFloorLive(R.f)
  let txt = ''
  if (rec) {
    E.done[R.id] = { s, t: Math.round(t / 1000) }
    const rw = escRoomRw(R, s)
    giveRw(rw)
    txt = rwText(rw)
    bump('escRoom')
    const T = escTot()
    me.counts = me.counts || {}
    me.counts.escStars = Math.max(cnt('escStars'), T.stars)
    const fr = ESC_ROOMS.filter((x) => x.f === R.f)
    if (fr.every((x) => E.done[x.id]) && !E.fl.includes(R.f)) {
      E.fl.push(R.f)
      giveRw(ESC_FLR_RW[R.f])
      bump('escFloor')
      txt += ` · ${ESC_FLOOR[R.f].nm} 돌파 보상: ${rwText(ESC_FLR_RW[R.f])}`
      pushLog(`봉인된 서고: ${ESC_FLOOR[R.f].nm} 돌파`)
    }
    if (!E.acc && T.stars >= ESC_ACC) {
      E.acc = true
      txt += ` · 장신구 「${giveGear('acc', 'bookmark')}」`
    }
    if (T.rooms >= ESC_ROOMS.length) pushLog('봉인된 서고: 35개 방 모두 탈출!')
    escPush()
  }
  st.clear = { s, t, rec, txt, at: Date.now() }
  delete st.ps
  delete st.notes
  delete st.got
  st.say = ''
}
function escAct(a, v) {
  const R = escRoom(escx.open),
    st = escRun(R)
  if (!R || !st || st.clear || battle) return
  const S = R.steps[st.sv],
    d = escData(R, st.att)
  if (!S) return
  if (['go', 'pick', 'acc'].includes(a) && escLockLeft(st)) return
  if (a === 'go') {
    const el = document.getElementById('esc-in')
    v = el ? el.value : ''
    if (!String(v).trim()) return
  }
  escTick(st)
  const ps = (st.ps[st.sv] = st.ps[st.sv] || EW[S.t].init(S, d, st))
  const res = EW[S.t].act(S, d, ps, a, v, st)
  if (res === 'ok') {
    playSound('task')
    escStepDone(R, st)
  } else if (res === 'bad') {
    st.say = '✗ ' + escWrong(st)
  } else if (res && res.bad) {
    st.say = '✗ ' + res.say + ' ' + escWrong(st)
  } else if (res && res.say) st.say = res.say
  save()
  render()
  if (st.clear) window.scrollTo({ top: 0, behavior: 'smooth' })
}
function escInspect(oid) {
  const R = escRoom(escx.open),
    st = escRun(R)
  if (!R || !st || st.clear) return
  const d = escData(R, st.att),
    o = (R.objs || []).find((x) => x.id === oid)
  if (!o || (o.show && !o.show(d, st))) return
  escTick(st)
  const tx = (x) => (typeof x === 'function' ? x(d, st) : x)
  if (o.need && !st.inv.includes(o.need) && !st.got[o.id]) {
    st.say = `${o.ic} <b>${o.nm}</b> · ${tx(o.nt)}`
    save()
    render()
    return
  }
  let s = `${o.ic} <b>${o.nm}</b> · ${tx(o.tx)}`
  if (o.give && !st.got[o.id]) {
    st.got[o.id] = 1
    if (!st.inv.includes(o.give)) st.inv.push(o.give)
    s += ` <span style="color:var(--brass)">(가방에 「${R.items[o.give].nm}」을(를) 넣었어요)</span>`
  }
  if (o.note && !st.notes.includes(o.id)) st.notes.push(o.id)
  st.say = s
  save()
  render()
}
function escCombine(i) {
  const R = escRoom(escx.open),
    st = escRun(R),
    C = R && (R.combos || [])[i]
  if (!st || st.clear || !C || !st.inv.includes(C.a) || !st.inv.includes(C.b))
    return
  escTick(st)
  st.inv = st.inv.filter((x) => x !== C.a && x !== C.b)
  st.inv.push(C.c)
  st.say = `🧪 ${C.tx}`
  save()
  render()
}
function escHint() {
  const R = escRoom(escx.open),
    st = escRun(R)
  if (!R || !st || st.clear || st.h >= 3) return
  escTick(st)
  st.h++
  st.say = `🦉 부엉이가 힌트를 알려 줬어요. (${st.h}/3)`
  save()
  render()
}
function escMagic() {
  const R = escRoom(escx.open),
    st = escRun(R),
    E = myEsc()
  if (
    !R ||
    !st ||
    st.clear ||
    !R.magic ||
    R.magic.h !== me.house ||
    st.mg ||
    E.magic === escDayNo()
  )
    return
  escTick(st)
  st.mg = 1
  E.magic = escDayNo()
  st.say = `✦ ${R.magic.act(escData(R, st.att), st)}`
  save()
  render()
}
function escBoss() {
  const R = escRoom(escx.open),
    st = escRun(R)
  if (!R || !st || st.clear || battle || pendingEvent) return
  const S = R.steps[st.sv]
  if (!S || S.t !== 'boss') return
  escTick(st)
  const s2 = {}
  for (const k in me.stats) s2[k] = Math.round(me.stats[k] * 0.95)
  const foe = {
    name: '별을 삼킨 자',
    house: me.house === 'luna' ? 'pyra' : 'luna',
    level: me.level,
    stats: s2,
    cls: clsOf(me),
    awaken: awkOf(me),
  }
  startBattle('escape', foe)
  battle.esc = { rid: R.id }
  battle.e.mhp = Math.round(battle.e.mhp * 1.25)
  battle.e.hp = battle.e.mhp
  addLog(
    '금서의 틈에서 별을 삼킨 자가 기어 나왔다. 네 개의 봉인 조각이 손안에서 빛난다!',
    's',
  )
  save()
  render()
}
function finishEscBoss(win) {
  const R = escRoom(battle.esc && battle.esc.rid),
    st = escRun(R)
  if (win) {
    bump('win')
    if (st && !st.clear && R.steps[st.sv] && R.steps[st.sv].t === 'boss') {
      escStepDone(R, st)
      escx.open = R.id
    }
    const c = st && st.clear
    battle.reward = `「별을 삼킨 자」를 다시 봉인했어요!${c ? ` · ${escStarTxt(c.s)} · ${escFmt(c.t)}` : ''}${c && c.txt ? ` · ${c.txt}` : ''}`
    addLog(
      '별을 삼킨 자가 비명을 지르며 금서 속으로 빨려 들어갔다. 봉인이 다시 걸렸다!',
      's',
    )
  } else {
    battle.reward =
      '봉인이 아직 버티고 있어요. 숨을 고르고 다시 맞서 보세요. (벌칙 없음)'
    addLog('별을 삼킨 자의 그림자에 밀려 제단 아래로 물러났다…', 's')
  }
}
function escPush() {
  if (!online.db || !online.uid || !me || !escOn()) return
  const T = escTot(),
    sig = `${T.stars}|${T.rooms}|${T.t}`
  if (sig === escx.pushed || !T.rooms) return
  escx.pushed = sig
  online.db
    .doc(`festivals/${ESC_ID}/c/${online.uid}`)
    .set(
      {
        n: T.stars,
        r: T.rooms,
        t: T.t,
        name: me.name,
        house: me.house,
        at: Date.now(),
      },
      { merge: true },
    )
    .catch((e) => {
      escx.pushed = ''
      console.warn('서고 기록을 저장하지 못했어요:', e && e.code)
    })
}
function escWatch(on) {
  const db = online.db
  if (!db) return
  if (on && !escx.unsub && escStart()) {
    escx.unsub = db.collection(`festivals/${ESC_ID}/c`).onSnapshot(
      (qs) => {
        escx.list = qs.docs
          .filter((d) => d.exists)
          .map((d) => ({ id: d.id, ...d.data() }))
        if (tab === 'escape' && !battle && !escx.open) render()
      },
      (e) => console.warn('서고 순위를 불러오지 못했어요:', e && e.code),
    )
    if (me && escOn()) escPush()
  } else if (!on && escx.unsub) {
    escx.unsub()
    escx.unsub = null
  }
}
async function escSetStart(stop) {
  if (!notice.admin || !online.db) return
  let at = 0
  if (!stop) {
    const v = (document.getElementById('esc-date') || {}).value || ''
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      toast('시작 날짜를 골라 주세요.')
      return
    }
    const [y, m, dd] = v.split('-').map(Number)
    at = Date.UTC(y, m - 1, dd) - 9 * 3600000
  }
  try {
    await online.db
      .doc(`festivals/${ESC_ID}`)
      .set({ target: 1, startAt: at }, { merge: true })
    escx.cfg = { ...(escx.cfg || {}), startAt: at }
    toast(
      stop
        ? '서고 일정을 비웠어요. 학생에게는 메뉴가 숨겨져요.'
        : `봉인된 서고가 ${escKst(at)} 0시에 열려요.`,
    )
    render()
  } catch (e) {
    toast('정하지 못했어요. Firestore 규칙을 다시 게시했는지 확인해 주세요.')
  }
}
function escBadge() {
  if (!me || !escOn()) return 0
  const E = me.esc && me.esc.id === ESC_ID ? me.esc.done || {} : {}
  return ESC_ROOMS.filter((R) => escFloorLive(R.f) && !E[R.id]).length
}
setInterval(() => {
  if (tab !== 'escape' || battle || !me || !escx.open) return
  const R = escRoom(escx.open),
    st = escRun(R)
  if (!st || st.clear) return
  const el = document.getElementById('esc-clock')
  if (el)
    el.textContent = escFmt(
      st.t + Math.min(Math.max(0, Date.now() - st.last), ESC_GAP),
    )
  const lk = document.getElementById('esc-lk')
  if (lk) {
    const left = escLockLeft(st)
    if (left > 0) lk.textContent = Math.ceil(left / 1000)
    else render()
  }
}, 1000)

/* ----- 화면 ----- */
function escRoomView(R) {
  const st = escRun(R),
    d = escData(R, st.att),
    E = myEsc(),
    F = ESC_FLOOR[R.f],
    tx = (x) => (typeof x === 'function' ? x(d, st) : x)
  const rec = st.att === 0 && !E.done[R.id] && escOn() && escFloorLive(R.f)
  const idx = ESC_ROOMS.indexOf(R),
    nx = ESC_ROOMS[idx + 1],
    nxOpen = nx && escFloorOpen(nx.f)
  const head = `<div class="panel stack eschero">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:nowrap">
      <div style="min-width:0"><div class="label">${F.ic} ${F.nm} · ${R.no}번 방${R.gate ? ' · 봉인문' : ''}</div><h2 class="ctitle" style="margin:2px 0 0">${R.ic} ${R.nm}</h2></div>
      <div style="text-align:right;flex:none">${st.clear ? `<div class="num" style="font-size:18px;color:var(--brass)">${escStarTxt(st.clear.s)}</div>` : `<div class="num" style="font-size:18px">⏱ <span id="esc-clock">${escFmt(st.t)}</span></div>`}
        <div class="muted" style="font-size:11.5px">${rec ? `★3 기준 ${R.par}분 · 힌트 0` : st.att ? '다시 풀기 · 기록 없음' : !escOn() ? '연습 · 기록 없음' : '기록 없음'}</div></div></div>
    <p class="muted" style="margin:0">${R.intro}</p>
    <div class="row" style="gap:8px"><button class="btn mini" data-esc="leave">← 서고 지도</button></div></div>`
  if (st.clear) {
    const c = st.clear
    return `<section class="stack">${head}<div class="panel stack escdone">
      <span class="label">🚪 탈출 성공</span><p style="margin:0">${R.done}</p>
      <div class="row" style="gap:18px;flex-wrap:wrap"><div><div class="muted" style="font-size:12px">별</div><div class="num" style="font-size:24px;color:var(--brass)">${escStarTxt(c.s)}</div></div>
        <div><div class="muted" style="font-size:12px">걸린 시간</div><div class="num" style="font-size:24px">${escFmt(c.t)}</div></div></div>
      ${c.rec ? `<div style="font-size:13px">보상: ${c.txt}</div>` : `<div class="muted" style="font-size:12.5px">${st.att ? '다시 푼 기록은 순위와 보상에 들어가지 않아요.' : '이벤트 기간 밖이라 기록과 보상은 없어요.'}</div>`}
      <div class="row" style="gap:8px;flex-wrap:wrap">${nx && nxOpen ? `<button class="btn primary" data-esc="open" data-r="${nx.id}">다음 방: ${nx.ic} ${nx.nm} →</button>` : ''}
        <button class="btn" data-esc="leave">서고 지도</button><button class="btn" data-esc="replay" data-r="${R.id}">새 정답으로 다시 풀기</button></div></div></section>`
  }
  const objs = (R.objs || []).filter((o) => !o.show || o.show(d, st))
  const S = R.steps[st.sv],
    ps = (st.ps[st.sv] = st.ps[st.sv] || EW[S.t].init(S, d, st))
  const combos = (R.combos || [])
    .map((C, i) =>
      st.inv.includes(C.a) && st.inv.includes(C.b)
        ? `<button class="btn mini primary" data-esc="combo" data-i="${i}">🧪 조합: ${R.items[C.a].nm} + ${R.items[C.b].nm}</button>`
        : '',
    )
    .join('')
  const mg = R.magic && R.magic.h === me.house,
    mgUsedToday = E.magic === escDayNo()
  const notes = st.notes
    .map((k) => (R.objs || []).find((o) => o.id === k))
    .filter(Boolean)
  return `<section class="stack">${head}
    <div class="panel stack"><span class="label">🔍 조사하기</span>
      <div class="escobjs">${objs.map((o) => `<button class="escobj${st.notes.includes(o.id) || st.got[o.id] ? ' seen' : ''}" data-esc="obj" data-o="${o.id}"><span>${o.ic}</span>${o.nm}</button>`).join('')}</div>
      ${st.say ? `<div class="escsaybox">${st.say}</div>` : `<div class="muted" style="font-size:12.5px">물건을 눌러 살펴보세요. 단서는 아래 수첩에 저절로 적혀요.</div>`}</div>
    ${
      R.items
        ? `<div class="panel stack"><span class="label">🎒 가방</span>
      ${st.inv.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${st.inv.map((k) => `<span class="chip" style="margin:0">${R.items[k].ic} ${R.items[k].nm}</span>`).join('')}</div>` : `<div class="muted" style="font-size:12.5px">아직 주운 물건이 없어요.</div>`}
      ${combos ? `<div class="row" style="gap:6px;flex-wrap:wrap">${combos}</div>` : ''}</div>`
        : ''
    }
    ${
      mg
        ? `<div class="panel stack escmagic" style="--hc:${HOUSES[me.house].color}"><span class="label">✦ ${HOUSES[me.house].name}의 마법</span>
      <p class="muted" style="margin:0;font-size:13px">${R.magic.tx}</p>
      ${
        st.mg
          ? `<div style="font-size:12.5px;color:var(--brass)">이 방에서 마법을 썼어요.</div>`
          : mgUsedToday
            ? `<div class="muted" style="font-size:12.5px">탑 마법은 하루에 한 번이에요. 오늘은 이미 썼어요. (내일 0시에 다시 차올라요)</div>`
            : `<div><button class="btn primary" data-esc="magic">마법 쓰기 (오늘 남은 1번)</button></div>`
      }</div>`
        : ''
    }
    <div class="panel stack escpuz"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">🔐 ${S.nm}</span>${R.steps.length > 1 ? `<span class="muted num" style="font-size:12px">관문 ${st.sv + 1} / ${R.steps.length}</span>` : ''}</div>
      ${EW[S.t].view(S, d, ps, st)}</div>
    ${notes.length ? `<div class="panel stack"><span class="label">📝 수첩</span><div class="stack" style="gap:4px">${notes.map((o) => `<div class="escnote">${o.ic} <b>${o.nm}</b> · ${tx(o.tx)}</div>`).join('')}</div></div>` : ''}
    <div class="panel stack"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🦉 서고의 부엉이</span>
      <button class="btn mini" data-esc="hint" ${st.h >= 3 ? 'disabled' : ''}>힌트 보기 (${st.h}/3)</button></div>
      ${
        st.h
          ? `<div class="stack" style="gap:4px">${R.hints
              .slice(0, st.h)
              .map((h, i) => `<div class="escnote">${i + 1}. ${tx(h)}</div>`)
              .join('')}</div>`
          : `<div class="muted" style="font-size:12.5px">힌트를 보면 별이 줄어요. ★3은 힌트 없이 ${R.par}분 안에, ★2는 힌트 1개까지예요.</div>`
      }</div>
  </section>`
}
function escMapView() {
  const E = myEsc(),
    now = Date.now(),
    s = escStart(),
    on = escOn(),
    T = escTot(),
    D = E.done
  const when = !s
    ? '아직 열 날이 정해지지 않았어요'
    : now < s
      ? `열리기까지 ${fmtLeftLong(s - now)}`
      : on
        ? `닫히기까지 ${fmtLeftLong(escEnd() - now)}`
        : '이벤트가 끝났어요 · 기록 보관실'
  const ranks = escx.list
    .filter((x) => (x.r || 0) > 0)
    .sort((a, b) => (b.n || 0) - (a.n || 0) || (a.t || 0) - (b.t || 0))
    .slice(0, 10)
  const floors = ESC_FLOOR.map((F, f) => {
    const rooms = ESC_ROOMS.filter((R) => R.f === f),
      live = escFloorLive(f),
      open = escFloorOpen(f),
      got = rooms.filter((R) => D[R.id]).length
    return `<div class="panel stack escfloor${open ? '' : ' locked'}">
      <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">${F.ic} ${f + 1}일차 · ${F.nm}</span>
        <span class="muted" style="font-size:12px">${!s ? '' : live ? `${got} / 5 탈출${E.fl.includes(f) ? ' · 층 보상 받음' : ''}` : `${escKst(escFloorAt(f))} 0시에 열려요${open ? ' (운영자 미리 보기)' : ''}`}</span></div>
      <p class="muted" style="margin:0;font-size:12.5px">${F.tx}</p>
      <div class="escrooms">${rooms
        .map((R) => {
          const rec = D[R.id],
            run = E.runs[R.id],
            st = rec
              ? `<span class="escst">${escStarTxt(rec.s)}</span>`
              : run && !run.clear
                ? `<span class="escst go">진행 중</span>`
                : run && run.clear
                  ? `<span class="escst">연습 ${escStarTxt(run.clear.s)}</span>`
                  : ''
          return `<button class="escroom${rec ? ' done' : ''}${R.gate ? ' gate' : ''}" data-esc="open" data-r="${R.id}" ${open ? '' : 'disabled'}><span class="no num">${R.no}</span><span class="ic">${open ? R.ic : '🔒'}</span><b>${R.nm}</b>${st}${R.magic ? `<i class="mgdot" title="탑 마법 지름길이 있는 방" style="--hc:${HOUSES[R.magic.h].color}"></i>` : ''}</button>`
        })
        .join('')}</div></div>`
  }).join('')
  return `<section class="stack">
    <div class="panel stack festhero eschero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
        <div><div class="label">도전 · ${s ? `${escKst(s)} ~ ${escKst(escEnd() - 1)}` : '준비 중'}</div><h2 class="ctitle" style="margin:2px 0 0">📚 봉인된 서고</h2></div>
        <div style="text-align:right;flex:none"><div class="num" style="font-size:14px;color:var(--brass)">${when}</div></div></div>
      <p class="muted" style="margin:0;max-width:64ch">학원 지하 서고에 봉인된 금서 「별을 삼킨 자」가 깨어나려 해요. 문이 모두 잠긴 서고를 한 층씩 내려가며 탈출하고, 마지막 방에서 봉인을 다시 걸어요. 하루에 한 층(방 5개)씩, 7일 동안 35개의 방이 열려요.</p>
      <div class="row" style="gap:18px;flex-wrap:wrap">
        <div><div class="muted" style="font-size:12px">탈출한 방</div><div class="num" style="font-size:22px">🚪 ${T.rooms} / ${ESC_ROOMS.length}</div></div>
        <div><div class="muted" style="font-size:12px">모은 별</div><div class="num" style="font-size:22px;color:var(--brass)">★ ${T.stars} / ${ESC_ROOMS.length * 3}</div></div>
        <div><div class="muted" style="font-size:12px">걸린 시간 합계</div><div class="num" style="font-size:22px">⏱ ${escFmt(T.t * 1000)}</div></div></div>
      <div class="muted" style="font-size:12.5px">퍼즐 푸는 방법은 모두 같지만 <b style="color:var(--vellum)">정답은 학생마다 달라요.</b> 답 대신 푸는 법을 나눠 보세요. · 탑 마법(<i class="mgdot inl"></i> 표시 방)은 하루에 한 번 · 비밀번호를 세 번 연달아 틀리면 30초 잠겨요</div>
    </div>
    ${coLobby()}
    ${coRankPanel()}
    ${floors}
    <div class="panel stack"><span class="label">🎁 보상</span>
      <div class="stack" style="gap:4px;font-size:13px">
        <div>방마다 처음 탈출: 금화·경험치 (아래층일수록 많아요) · ★3이면 별가루 2</div>
        <div>층 돌파 (방 5개 모두): ${ESC_FLR_RW.map((rw, i) => `${i + 1}일차 ${rwText(rw)}`).join(' / ')}</div>
        <div>방 35개 모두 탈출: 칭호 「서고를 빠져나온 자」</div>
        <div>별 ${ESC_ACC}개 이상: 칭호 「봉인 사서」 · 한정 장신구 「${GEAR.acc.bookmark.name}」</div></div>
      <div class="muted" style="font-size:12px">기록과 보상은 이벤트 기간에 처음 푼 한 번만 남아요. 다시 풀기는 새 정답으로 연습할 수 있어요.</div></div>
    ${
      ranks.length
        ? `<div class="panel stack"><span class="label">🏆 서고 탈출 순위 <span class="muted" style="letter-spacing:0;text-transform:none">· 별이 많은 순, 같으면 시간이 짧은 순</span></span><div class="stack" style="gap:4px">${ranks
            .map((r, i) => {
              const p = personOf(r.id, r)
              return `<div class="row" style="justify-content:space-between;align-items:center;font-size:13.5px;gap:8px"><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:18px">${i + 1}</span>${avatar(p, 24)}<span>${esc(p.name || r.name || '학생')}</span></span><span class="num" style="white-space:nowrap">★ ${r.n || 0} · 🚪 ${r.r || 0} · ${escFmt((r.t || 0) * 1000)}</span></div>`
            })
            .join('')}</div></div>`
        : ''
    }
    ${
      notice.admin
        ? `<div class="panel stack"><span class="label">운영자 · 서고 일정</span>
      <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;font-size:13px"><span class="muted">시작일 (한국 시간 0시)</span><input type="date" id="esc-date" value="${s ? new Date(s + 9 * 3600000).toISOString().slice(0, 10) : ''}" style="width:auto"><button class="btn mini primary" data-esc="admstart">이날로 정하기</button>${s ? `<button class="btn mini" data-esc="admstop">일정 비우기</button>` : ''}</div>
      <div class="muted" style="font-size:12px">시작일부터 하루에 한 층씩 7일 동안 열려요. 시작일 전에는 학생에게 메뉴가 보이지 않아요. 운영자는 모든 방을 미리 풀어 볼 수 있지만, 아직 열리지 않은 층은 기록과 보상이 남지 않아요.</div></div>`
        : ''
    }
  </section>`
}
/* ============ 👥 봉인된 서고 · 2인 협동 방 ============ */
// 한 명은 방 「안」(물건이 보이지만 설명서가 없다), 한 명은 방 「밖」(설명서는 있지만 물건이 안 보인다).
// 두 학생은 방 안 대화로만 정보를 주고받아 관문 5개를 푼다. 정답은 방 코드마다 다르다.
// 저장: festivals/ESCO-<코드>/c/<uid> — 각자 자기 문서에만 쓴다 (n = 지금 관문). 퍼즐 진행(st)은 「안」 학생 문서가 기준이다.
const CO_STAGES = 5,
  CO_LOCK = 30000,
  CO_MSG = 40,
  CO_ALIVE = 3 * 3600000
// 친구가 사라질 때: 1분마다 「여기 있어요」 신호를 남기고, 2분 30초 넘게 조용하면 「조용함」, 10분 넘게 조용하거나 나가면 「떠남」
const CO_BEAT = 60000,
  CO_QUIET = 150000,
  CO_GONE = 600000
const CO_SYM = ['☀️', '🌙', '⭐', '☁️', '⚡', '❄️', '🔥', '🌿'],
  CO_SYMN = ['해', '달', '별', '구름', '번개', '눈꽃', '불꽃', '잎사귀']
const CO_FRAME = [
  { nm: '붉은', c: '#d0574a' },
  { nm: '푸른', c: '#4f8fd4' },
  { nm: '금빛', c: '#c9a24a' },
]
const CO_WIRE = [
  { nm: '빨강', c: '#d0574a' },
  { nm: '파랑', c: '#4f8fd4' },
  { nm: '노랑', c: '#e8c766' },
  { nm: '하양', c: '#eeeae0' },
  { nm: '검정', c: '#2a2a2a' },
]
const CO_LIGHT = [
  { nm: '빨간', c: '#ff6b5b' },
  { nm: '파란', c: '#5fa8e8' },
  { nm: '초록', c: '#6fbf8a' },
  { nm: '노란', c: '#f2d37a' },
]
const CO_BELL = ['달', '별', '해', '바람']
const escox = {
  code: null,
  unsub: null,
  docs: {},
  draft: '',
  wTimer: 0,
  rewarded: {},
}

function coCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]
  return s
}
function coRef(code, uid) {
  return online.db.doc(`festivals/ESCO-${code}/c/${uid}`)
}
function coMine() {
  return escox.docs[online.uid] || null
}
function coOthers() {
  return Object.entries(escox.docs)
    .filter(([id, d]) => id !== online.uid && d)
    .map(([id, d]) => ({ id, ...d }))
    .sort((a, b) => (b.at || 0) - (a.at || 0))
}
// 함께하는 친구: 나와 역할이 다르고, 나가지 않았고, 10분 안에 신호가 있었던 학생 (가장 최근)
function coPartner() {
  const r = coRole()
  return (
    coOthers().find(
      (d) => !d.left && d.role !== r && Date.now() - (d.at || 0) < CO_GONE,
    ) || null
  )
}
// 떠난 친구: 함께하는 친구가 없을 때, 마지막으로 있었던 학생
function coGonePeer() {
  return coPartner() ? null : coOthers()[0] || null
}
function coQuiet(p) {
  return p && Date.now() - (p.at || 0) >= CO_QUIET
    ? Math.floor((Date.now() - p.at) / 60000)
    : 0
}
function coRole() {
  return me && me.esco ? me.esco.role : null
}
function coInside() {
  const r = coRole()
  if (r === 'in') return coMine()
  const p = coPartner()
  if (p && p.role === 'in') return p
  const g = coGonePeer()
  return g && g.role === 'in' ? g : null
}
// 방 밖 학생이 떠난 친구 대신 방 안을 이어받기 (지금까지 푼 관문은 그대로)
function coTakeOver() {
  const g = coGonePeer()
  if (coRole() !== 'out' || !g || g.role !== 'in' || !g.st) return
  const st = JSON.parse(JSON.stringify(g.st))
  st.lk = 0
  me.esco.role = 'in'
  me.esco.at = Date.now()
  const mine = coMine() || {}
  mine.msgs = (mine.msgs || [])
    .concat({
      t: `🔁 ${me.name}이(가) 방 안을 이어받았어요. 새 친구는 같은 코드로 들어오면 방 밖이 돼요.`,
      at: Date.now(),
      sys: 1,
    })
    .slice(-CO_MSG)
  coWrite({ role: 'in', st, joinAt: Date.now(), took: g.id }, true)
  save()
  render()
  toast('🔁 방 안을 이어받았어요. 푼 관문은 그대로예요.')
}
// 내가 오래 자리를 비운 사이 같은 역할에 다른 학생이 들어왔으면, 자리를 넘겨주고 나온다
function coReplaced() {
  const mine = coMine()
  if (!mine || mine.left || coSt().done) return false
  const r = coOthers().find(
    (d) =>
      !d.left &&
      d.role === mine.role &&
      (d.joinAt || 0) > (mine.joinAt || 0) &&
      Date.now() - (d.at || 0) < CO_GONE,
  )
  if (!r) return false
  toast(
    `👥 자리를 비운 사이 ${r.name || '다른 학생'}이(가) 방 ${r.role === 'in' ? '안' : '밖'}을 맡았어요. 방에서 나왔어요.`,
  )
  coLeave(true)
  return true
}
function coSt() {
  const d = coInside()
  return (d && d.st) || { stage: 0, mis: 0, lk: 0 }
}

/* ----- 방 코드로 정해지는 문제 ----- */
function coWireCut(w) {
  // 실 끊기 규칙 (설명서와 같은 내용)
  const n = w.length,
    cnt = (c) => w.filter((x) => x === c).length,
    last = w[n - 1],
    lastIdx = (c) => w.lastIndexOf(c)
  if (n === 3) {
    if (!cnt(0)) return 1
    if (last === 3) return n - 1
    if (cnt(1) > 1) return lastIdx(1)
    return n - 1
  }
  if (n === 4) {
    if (cnt(0) > 1) return lastIdx(0)
    if (last === 2 && !cnt(0)) return 0
    if (cnt(1) === 1) return 0
    if (cnt(2) > 1) return n - 1
    return 1
  }
  if (last === 4) return 3
  if (cnt(0) === 1 && cnt(2) > 1) return 0
  if (!cnt(4)) return 1
  return 0
}
/* ----- 협동 서고 관문 30종 · 방마다 5개를 뽑는다 (방 코드로 정해짐) ----- */
// 관문 하나 = { id, nm, ic, gen(r) → 문제, init(d) → 진행 상태, in(d, g, x) → 방 안 화면, out(d, g, x) → 설명서, act(d, g, a, v, x) → "ok" | "bad:까닭" | "msg:알림" | 없음 }
// 버튼은 data-co="g" data-a="동작" data-i="번호" · 글자 입력은 #co-in + data-a="sub"
const coP = (t) => `<p class="muted" style="margin:0;font-size:13px">${t}</p>`
const coB = (a, i, inner, cls = 'btn', extra = '') =>
  `<button class="${cls}" data-co="g" data-a="${a}" data-i="${i}" ${extra}>${inner}</button>`
const coInp = (ph, mode = '') =>
  `<div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="co-in" ${mode} maxlength="20" placeholder="${ph}" value="${esc(escox.ansDraft || '')}" autocomplete="off" autocapitalize="characters" style="flex:1;min-width:0;max-width:none"><button class="btn primary" data-co="g" data-a="sub">확인</button></div>`
const coTb = (head, rows) =>
  `<div class="cotable"><table>${head ? `<tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>` : ''}${rows.map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th>${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</table></div>`
const coChk = `<button class="btn primary" data-co="g" data-a="chk">이대로 확인</button>`
const coDot = (c, nm) =>
  `<span class="codot" style="--dc:${c}"></span>${nm ? ` ${nm}` : ''}`
const coSeq = (g, n) =>
  `<div class="muted" style="font-size:12px">누른 순서 ${(g.inp || []).length} / ${n}${(g.inp || []).length ? ' · 틀리면 처음부터 다시' : ''}</div>`
// 차례대로 누르기 공통 처리
function coSeqAct(g, v, need, why) {
  g.inp = (g.inp || []).concat(v)
  if (need[g.inp.length - 1] !== v) {
    g.inp = []
    return `bad:${why} 처음부터 다시`
  }
  return g.inp.length === need.length ? 'ok' : undefined
}
const coSame = (a, b) =>
  a.length === b.length && a.every((x, i) => !!x === !!b[i])
const CO_COL = [
  { nm: '빨간', c: '#e0604f' },
  { nm: '파란', c: '#5fa8e8' },
  { nm: '초록', c: '#6fbf8a' },
  { nm: '노란', c: '#f2d37a' },
  { nm: '보라', c: '#a08bd6' },
  { nm: '하얀', c: '#eeeae0' },
]
const CO_RUNE = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟᚪᚫ'.split('')
const CO_ANIM = [
  ['🐈', '고양이'],
  ['🦉', '부엉이'],
  ['🐿️', '다람쥐'],
  ['🦎', '도마뱀'],
  ['🐇', '토끼'],
  ['🦌', '사슴'],
  ['🐺', '늑대'],
  ['🦊', '여우'],
  ['🐢', '거북'],
  ['🦇', '박쥐'],
]
const CO_FLOWER = [
  ['🌹', '장미'],
  ['🌻', '해바라기'],
  ['🌷', '튤립'],
  ['🌼', '데이지'],
  ['🌸', '벚꽃'],
  ['🪻', '히아신스'],
  ['🌺', '히비스커스'],
  ['💐', '꽃다발'],
  ['🍀', '네잎클로버'],
  ['🌵', '선인장'],
]
const CO_BOOKS = [
  '별을 삼킨 자의 일기',
  '달빛 약초 도감',
  '잊힌 탑의 연대기',
  '바람을 읽는 법',
  '물의 정령 사전',
  '불꽃 주문 입문',
  '고대 룬 해설',
  '밤하늘 항해술',
  '사역마 기르기',
  '시간의 모래',
  '그림자 마법 개론',
  '유리 정원의 비밀',
  '성좌 계산법',
  '첫 번째 마법사',
]
const CO_SONGS = [
  '별빛 자장가',
  '탑의 행진곡',
  '호수의 왈츠',
  '바람의 노래',
  '달의 춤',
  '불꽃 축제',
  '숲의 아침',
  '겨울 성가',
]
const CO_SPIRIT = [
  '루미',
  '아쿠아',
  '실피',
  '노르',
  '이그니',
  '셀레네',
  '테라',
  '미스트',
  '볼트',
  '오로라',
]
const CO_SPELLW = [
  '별빛이여',
  '잠든',
  '문을',
  '열어라',
  '어둠을',
  '가르고',
  '바람의',
  '노래로',
  '봉인을',
  '풀어라',
  '달의',
  '이름으로',
  '불꽃이여',
  '깨어나라',
  '고요한',
  '물결이여',
]
const CO_RIDDLE = [
  [
    '문지기가 가장 아끼는 보물은?',
    ['깃펜', '은 열쇠', '모래시계', '유리 구슬', '낡은 지도'],
  ],
  [
    '서고에서 가장 오래된 책의 표지 색은?',
    ['검은색', '진홍색', '남색', '은색', '녹색'],
  ],
  [
    '첫 번째 사서가 기르던 동물은?',
    ['부엉이', '흰 고양이', '거북', '까마귀', '도마뱀'],
  ],
  ['봉인의 별이 가장 밝게 뜨는 계절은?', ['봄', '여름', '가을', '겨울']],
  [
    '지하 서고의 비밀 문을 여는 말은?',
    ['루멘', '녹스', '아페리오', '실렌티아', '아스트라'],
  ],
  [
    '탑 꼭대기 종이 울리는 시각은?',
    ['새벽 3시', '정오', '해 질 녘', '자정', '아침 7시'],
  ],
  [
    '금서를 지키는 정령이 싫어하는 것은?',
    ['촛농', '소금', '거울', '휘파람', '은방울'],
  ],
  [
    '서고 바닥에 새겨진 별자리는?',
    ['백조자리', '용자리', '거문고자리', '오리온자리', '카시오페이아자리'],
  ],
  [
    '사서들이 밤샘할 때 마시는 차는?',
    ['박하차', '달맞이꽃차', '홍차', '별가루 우유', '생강차'],
  ],
  ['서고 열쇠를 만든 금속은?', ['별철', '청동', '은', '흑요석', '미스릴']],
]
const CO_PAINT = [
  { nm: '빨강', c: '#e0604f' },
  { nm: '파랑', c: '#5fa8e8' },
  { nm: '노랑', c: '#f2d37a' },
  { nm: '하양', c: '#eeeae0' },
]
const CO_PAINTT = [
  { nm: '보라', c: '#9a6fd0' },
  { nm: '주황', c: '#ef9a4a' },
  { nm: '초록', c: '#6fbf6a' },
  { nm: '분홍', c: '#f2a0c0' },
  { nm: '하늘', c: '#9fd3f0' },
  { nm: '갈색', c: '#9a6a44' },
]
const CO_STAIR = [
  ['짝수가', (n) => n % 2 === 0],
  ['홀수가', (n) => n % 2 === 1],
  ['3의 배수가', (n) => n % 3 === 0],
  ['10보다 큰 수가', (n) => n > 10],
  ['5의 배수가', (n) => n % 5 === 0],
  ['한 자리 수가', (n) => n < 10],
  ['4의 배수가', (n) => n % 4 === 0],
  ['20 이상이', (n) => n >= 20],
] // 이름에 조사까지 넣어 둔다
const CO_STAMP = [
    ['🦉', '부엉이'],
    ['🗝️', '열쇠'],
    ['🌹', '장미'],
    ['🕯️', '촛불'],
  ],
  CO_MAILBOX = ['불꽃 우편함', '물결 우편함', '바람 우편함', '달빛 우편함']
const CO_METAL = ['금빛', '은빛', '구릿빛'],
  CO_SAND = ['가득', '반쯤', '조금', '텅 빈'],
  CO_ELEM = [
    ['🔥', '불'],
    ['💧', '물'],
    ['🌪️', '바람'],
    ['🌙', '달'],
  ]
const coClock = (h, m) => {
  const hand = (deg, len, w, c) => {
    const a = ((deg - 90) * Math.PI) / 180
    return `<line x1="50" y1="50" x2="${50 + Math.cos(a) * len}" y2="${50 + Math.sin(a) * len}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`
  }
  return `<svg viewBox="0 0 100 100" width="150" height="150" style="display:block;margin:0 auto"><circle cx="50" cy="50" r="46" fill="var(--ink-2)" stroke="var(--brass)" stroke-width="2"/>${[
    ...Array(12).keys(),
  ]
    .map((k) => {
      const a = (((k + 1) * 30 - 90) * Math.PI) / 180
      return `<text x="${50 + Math.cos(a) * 37}" y="${50 + Math.sin(a) * 37 + 3.5}" font-size="9" text-anchor="middle" fill="var(--vellum)">${k + 1}</text>`
    })
    .join(
      '',
    )}${hand(m * 30, 33, 2, 'var(--vellum)')}${hand(h * 30, 21, 4, 'var(--brass)')}<circle cx="50" cy="50" r="3" fill="var(--brass)"/></svg>`
}

const CO_GATES = [
  /* 1 */ {
    id: 'lock',
    nm: '문양 자물쇠',
    ic: '🔒',
    gen(r) {
      const table = CO_FRAME.map(() =>
          ez.S(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 8),
        ),
        lock = [0, 1, 2, 3].map(() => ({ s: ez.I(r, 0, 7), f: ez.I(r, 0, 2) }))
      return { table, lock, ans: lock.map((x) => table[x.f][x.s]).join('') }
    },
    in: (d) =>
      coP(
        '문에 숫자 네 자리 자물쇠가 있고, 그 위에 문양 네 개가 색 틀 안에 새겨져 있어요.',
      ) +
      `<div class="cosyms">${d.lock.map((x, i) => `<div class="cosym" style="--fc:${CO_FRAME[x.f].c}"><span>${CO_SYM[x.s]}</span><small>${i + 1}번째</small></div>`).join('')}</div>` +
      coInp('숫자 4자리', 'inputmode="numeric"'),
    out: (d) =>
      coP(
        '친구가 말해 주는 「틀 색 + 문양」을 표에서 찾아 숫자를 알려 주세요.',
      ) +
      `<div class="cotable"><table><tr><th></th>${CO_SYM.map((s, i) => `<th>${s}<small>${CO_SYMN[i]}</small></th>`).join('')}</tr>${CO_FRAME.map((f, fi) => `<tr><th style="color:${f.c}">${f.nm} 틀</th>${d.table[fi].map((n) => `<td class="num">${n}</td>`).join('')}</tr>`).join('')}</table></div>`,
    act(d, g, a, v) {
      if (a !== 'sub') return
      const x = String(v).replace(/\D/g, '')
      if (x.length !== 4) return
      return x === d.ans ? 'ok' : 'bad:자물쇠가 꿈쩍도 하지 않아요'
    },
  },
  /* 2 */ {
    id: 'wire',
    nm: '마법 실 끊기',
    ic: '✂️',
    gen: (r) => ({
      boxes: [0, 1].map(() =>
        Array.from({ length: ez.I(r, 3, 5) }, () => ez.I(r, 0, 4)),
      ),
    }),
    init: () => ({ box: 0 }),
    in(d, g) {
      const w = d.boxes[g.box]
      return (
        coP(
          `봉인 상자 ${g.box + 1} / ${d.boxes.length}. 마법 실이 ${w.length}가닥 있어요. 딱 하나만 끊어야 해요.`,
        ) +
        `<div class="cowires">${w.map((c, i) => coB('cut', i, `<span class="no">${i + 1}</span><i style="--wc:${CO_WIRE[c].c}"></i><small>${CO_WIRE[c].nm}</small>`, 'cowire')).join('')}</div>`
      )
    },
    out: (d, g) =>
      coP(
        '실은 위에서부터 1, 2, 3… 번이에요. 실 개수에 맞는 규칙을 <b>위에서부터</b> 확인해, 처음으로 맞는 줄을 따르세요.',
      ) +
      `<div class="corules"><div><b>실이 3가닥일 때</b><ol><li>빨강이 없으면 → 2번째 실</li><li>마지막 실이 하양이면 → 마지막 실</li><li>파랑이 2가닥 이상이면 → 마지막 파랑 실</li><li>그 밖에는 → 마지막 실</li></ol></div>
      <div><b>실이 4가닥일 때</b><ol><li>빨강이 2가닥 이상이면 → 마지막 빨강 실</li><li>마지막 실이 노랑이고 빨강이 없으면 → 첫 번째 실</li><li>파랑이 딱 1가닥이면 → 첫 번째 실</li><li>노랑이 2가닥 이상이면 → 마지막 실</li><li>그 밖에는 → 2번째 실</li></ol></div>
      <div><b>실이 5가닥일 때</b><ol><li>마지막 실이 검정이면 → 4번째 실</li><li>빨강이 딱 1가닥이고 노랑이 2가닥 이상이면 → 첫 번째 실</li><li>검정이 없으면 → 2번째 실</li><li>그 밖에는 → 첫 번째 실</li></ol></div></div><div class="muted" style="font-size:12px">상자는 ${d.boxes.length}개예요. 지금 ${g.box + 1}번째 상자</div>`,
    act(d, g, a, v) {
      if (a !== 'cut') return
      const w = d.boxes[g.box]
      if (v !== coWireCut(w)) return `bad:${CO_WIRE[w[v]].nm} 실이 아니었어요`
      g.box++
      return g.box >= d.boxes.length
        ? 'ok'
        : 'msg:✂️ 상자 하나가 열렸어요. 다음 상자예요.'
    },
  },
  /* 3 */ {
    id: 'maze',
    nm: '어둠의 서가 미로',
    ic: '🌑',
    gen: (r) => ({
      mz: ezMaze(r, 6, 6),
      start: ez.I(r, 0, 5),
      exit: 30 + ez.I(r, 0, 5),
    }),
    init: (d) => ({ pos: d.start }),
    in(d, g) {
      const b = d.mz.W[g.pos],
        wall = (k) => (b & k ? '막힘' : '열림')
      return (
        coP(
          '불빛 하나 없는 서가 미로예요. 지금 서 있는 칸의 사방만 손으로 더듬어 알 수 있어요.',
        ) +
        `<div class="cocell"><span class="n${b & 1 ? ' x' : ''}">위 ${wall(1)}</span><span class="w${b & 8 ? ' x' : ''}">왼쪽 ${wall(8)}</span><span class="c">🧙</span><span class="e${b & 2 ? ' x' : ''}">오른쪽 ${wall(2)}</span><span class="s${b & 4 ? ' x' : ''}">아래 ${wall(4)}</span></div>
      <div class="escpad" style="margin:0 auto"><span></span>${coB('mv', 0, '▲')}<span></span>${coB('mv', 3, '◀')}<span></span>${coB('mv', 1, '▶')}<span></span>${coB('mv', 2, '▼')}<span></span></div>`
      )
    },
    out(d, g) {
      const M = d.mz,
        o = []
      for (let i = 0; i < 36; i++) {
        const b = M.W[i]
        o.push(
          `<span class="esccell${b & 1 ? ' n' : ''}${b & 2 ? ' e' : ''}${b & 4 ? ' s' : ''}${b & 8 ? ' w' : ''}">${i === g.pos ? '🧙' : i === d.exit ? '🚪' : ''}</span>`,
        )
      }
      return (
        coP(
          '🧙가 친구의 위치, 🚪가 출구예요. 「위로 두 칸, 오른쪽으로 한 칸」처럼 길을 알려 주세요.',
        ) + `<div class="escmaze" style="--w:6">${o.join('')}</div>`
      )
    },
    act(d, g, a, v) {
      if (a !== 'mv') return
      if (d.mz.W[g.pos] & [1, 2, 4, 8][v]) return 'bad:벽에 부딪혔어요'
      g.pos += [-6, 1, 6, -1][v]
      return g.pos === d.exit ? 'ok' : undefined
    },
  },
  /* 4 */ {
    id: 'bell',
    nm: '빛과 종',
    ic: '🔔',
    gen: (r) => ({
      bmap: [0, 1, 2].map(() => ez.S(r, [0, 1, 2, 3])),
      lights: Array.from({ length: 5 }, () => ez.I(r, 0, 3)),
    }),
    init: () => ({ inp: [] }),
    in: (d, g, x) =>
      coP(
        '제단 위에 빛 다섯 개가 떠 있어요. 빛마다 쳐야 하는 종이 따로 있고, 실수하면 대응표가 바뀐대요.',
      ) +
      `<div class="colights">${d.lights.map((l, i) => `<span class="colight${i < g.inp.length ? ' done' : ''}" style="--lc:${CO_LIGHT[l].c}">${i + 1}</span>`).join('')}</div>
      <div class="escbells">${CO_BELL.map((nm, i) => coB('b', i, `🔔<small>${nm}</small>`, 'escbell', `data-bi="${i}" style="--bc:${ESC_BELL[i].c}"`)).join('')}</div><div class="muted" style="font-size:12px">지금까지 실수 ${x.mis}번 · 친 종 ${g.inp.length} / 5</div>`,
    out(d, g, x) {
      const m = Math.min(2, x.mis)
      return (
        coP(
          '친구가 빛 색을 차례로 말해 주면, 지금까지의 <b>실수 횟수</b> 줄에서 종 이름을 알려 주세요.',
        ) +
        `<div class="cotable"><table><tr><th>실수 횟수</th>${CO_LIGHT.map((l) => `<th style="color:${l.c}">${l.nm} 빛</th>`).join('')}</tr>${d.bmap.map((r, i) => `<tr class="${i === m ? 'on' : ''}"><th>${i === 2 ? '2번 이상' : `${i}번`}</th>${r.map((b) => `<td>${CO_BELL[b]} 종</td>`).join('')}</tr>`).join('')}</table></div><div class="muted" style="font-size:12px">지금 실수 ${x.mis}번 → 칠한 줄을 보세요.</div>`
      )
    },
    act(d, g, a, v, x) {
      if (a !== 'b') return
      const map = d.bmap[Math.min(2, x.mis)]
      return coSeqAct(
        g,
        v,
        d.lights.map((l) => map[l]),
        `${CO_BELL[v]} 종이 아니었어요.`,
      )
    },
  },
  /* 5 */ {
    id: 'name',
    nm: '봉인의 이름',
    ic: '📜',
    gen(r) {
      const zk = ez.S(r, [...Array(12).keys()]).slice(0, 6),
        zs = zk.map(() => ez.I(r, 2, 9)),
        zi = ez.I(r, 0, 5),
        word = ez.P(
          r,
          ESC_WORDS.filter((w) => w.length >= 5),
        )
      return { zk, zs, zi, word, cipher: ez.shift(word, zs[zi]) }
    },
    in: (d) =>
      coP('제단에 낯선 글자와 별자리 문장이 새겨져 있어요.') +
      `<div class="coaltar"><div class="num" style="font-size:24px;letter-spacing:.2em">${d.cipher}</div><div style="font-size:14px">${ESC_ZOD[d.zk[d.zi]]}자리 문장</div></div>` +
      coInp('봉인의 이름 (영문)'),
    out: (d) =>
      coP(
        '제단의 글자는 별자리 문장마다 정해진 칸 수만큼 알파벳을 뒤로 밀어 쓴 거예요. 글자마다 그 칸 수만큼 <b>앞으로(A 쪽으로)</b> 당겨 읽으세요.',
      ) +
      coTb(
        ['별자리 문장', '밀어 쓴 칸'],
        d.zk.map((z, i) => [`${ESC_ZOD[z]}자리`, `${d.zs[i]}칸`]),
      ) +
      `<div class="muted num" style="font-size:12px;letter-spacing:.08em">A B C D E F G H I J K L M N O P Q R S T U V W X Y Z</div>`,
    act(d, g, a, v) {
      if (a !== 'sub') return
      return ez.norm(v) === d.word ? 'ok' : 'bad:봉인이 그 이름을 거부했어요'
    },
  },
  /* 6 */ {
    id: 'potion',
    nm: '물약 고르기',
    ic: '🧪',
    gen(r) {
      const SH = 4,
        safe = ez.S(r, [...Array(16).keys()]).slice(0, 5),
        unsafe = [...Array(16).keys()].filter((k) => !safe.includes(k))
      const bot = ez.S(r, [safe[0], ...ez.pick(r, unsafe, 4)])
      return { safe, bot, SH }
    },
    in: (d) =>
      coP(
        '탁자 위에 물약 다섯 병이 있어요. 마셔야 문이 열리는데, 마셔도 되는 병은 딱 하나예요.',
      ) +
      `<div class="cobtns">${d.bot.map((k, i) => coB('pick', i, `🧪 ${coDot(CO_COL[k >> 2].c, CO_COL[k >> 2].nm)} 물약<br><small>${['둥근 병', '네모 병', '긴 병', '별 모양 병'][k & 3]}</small>`, 'btn cobig')).join('')}</div>`,
    out: (d) =>
      coP(
        '물약의 색과 병 모양으로 안전한지 알 수 있어요. 친구가 말해 주는 병을 표에서 찾아, ✅인 병을 마시게 해 주세요.',
      ) +
      coTb(
        ['', '둥근 병', '네모 병', '긴 병', '별 모양 병'],
        [0, 1, 2, 3].map((c) => [
          `${coDot(CO_COL[c].c)} ${CO_COL[c].nm}`,
          ...[0, 1, 2, 3].map((s) =>
            d.safe.includes(c * 4 + s) ? '✅' : '☠️',
          ),
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      return d.bot[v] === d.safe[0] ? 'ok' : 'bad:쓴맛이 나요… 독이었어요'
    },
  },
  /* 7 */ {
    id: 'stars',
    nm: '별자리 잇기',
    ic: '✨',
    gen: (r) => ({ t: ez.pick(r, [...Array(16).keys()], 5) }),
    init: () => ({ on: Array(16).fill(0) }),
    in: (d, g) =>
      coP(
        '천장에 별 열여섯 개가 박혀 있어요. 정해진 다섯 개만 밝히면 별자리가 완성돼요. 별을 눌러 켜고 끌 수 있어요.',
      ) +
      `<div class="cogrid" style="--n:4">${g.on.map((o, i) => coB('tog', i, o ? '✦' : '·', `btn cocell2${o ? ' on' : ''}`)).join('')}</div>` +
      coChk,
    out: (d) =>
      coP(
        '완성된 별자리 그림이에요. 위에서부터 몇째 줄, 왼쪽부터 몇째 칸인지 알려 주세요.',
      ) +
      `<div class="cogrid" style="--n:4">${[...Array(16).keys()].map((i) => `<span class="cocell2${d.t.includes(i) ? ' on' : ''}">${d.t.includes(i) ? '✦' : '·'}</span>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a === 'tog') {
        g.on[v] ^= 1
        return
      }
      if (a !== 'chk') return
      return g.on.every((o, i) => !!o === d.t.includes(i))
        ? 'ok'
        : 'bad:별빛이 흩어졌어요. 별자리가 달라요'
    },
  },
  /* 8 */ {
    id: 'rune',
    nm: '룬 문자',
    ic: 'ᚱ',
    gen: (r) => ({
      map: ez.S(r, CO_RUNE),
      word: ez.P(
        r,
        ESC_WORDS.filter((w) => w.length <= 6),
      ),
    }),
    in: (d) =>
      coP(
        '돌문에 낯선 룬 문자가 새겨져 있어요. 읽어서 문에 대고 말하면 열린대요.',
      ) +
      `<div class="coaltar"><div style="font-size:30px;letter-spacing:.25em">${d.word
        .split('')
        .map((c) => d.map[c.charCodeAt(0) - 65])
        .join('')}</div></div>` +
      coInp('읽은 단어 (영문)'),
    out: (d) =>
      coP('룬 사전이에요. 친구가 룬 모양을 설명하면 알파벳을 찾아 주세요.') +
      `<div class="corunes">${CO_RUNE.map((rn) => `<span><b>${rn}</b>${String.fromCharCode(65 + d.map.indexOf(rn))}</span>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a !== 'sub') return
      return ez.norm(v) === d.word
        ? 'ok'
        : 'bad:돌문이 조용해요. 다른 단어인가 봐요'
    },
  },
  /* 9 */ {
    id: 'clock',
    nm: '시계탑의 별자리',
    ic: '🕰️',
    gen(r) {
      const h = ez.I(r, 1, 12)
      let m = ez.I(r, 1, 12)
      if (m === h) m = (m % 12) + 1
      return { h, m, map: ez.S(r, [...Array(12).keys()]) }
    },
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP(
        '멈춘 시계탑 아래에 별자리 단추 열두 개가 있어요. 정해진 단추 두 개를 차례로 눌러야 해요.',
      ) +
      coClock(d.h, d.m) +
      `<div class="cobtns">${ESC_ZOD.map((z, i) => coB('z', i, z, 'btn mini')).join('')}</div>` +
      coSeq(g, 2),
    out: (d) =>
      coP(
        '먼저 <b>짧은 바늘</b>이 가리키는 숫자, 다음 <b>긴 바늘</b>이 가리키는 숫자의 별자리를 누르게 해 주세요.',
      ) +
      coTb(
        ['시계 숫자', '별자리'],
        [...Array(12).keys()].map((k) => [k + 1, `${ESC_ZOD[d.map[k]]}자리`]),
      ),
    act(d, g, a, v) {
      if (a !== 'z') return
      return coSeqAct(
        g,
        v,
        [d.map[d.h - 1], d.map[d.m - 1]],
        '시계탑이 덜컹 멈췄어요.',
      )
    },
  },
  /* 10 */ {
    id: 'books',
    nm: '책 꽂기',
    ic: '📚',
    gen(r) {
      const cat = ez.pick(r, CO_BOOKS, 10),
        no = ez.pick(
          r,
          [...Array(900).keys()].map((n) => n + 100),
          10,
        ),
        books = ez.pick(r, [...Array(10).keys()], 5)
      return { cat, no, books }
    },
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP(
        '빈 책장 앞에 책 다섯 권이 쌓여 있어요. 올바른 순서로 꽂아야 책장이 열려요. 꽂을 책을 차례로 누르세요.',
      ) +
      `<div class="cobtns">${d.books.map((b, i) => coB('pick', i, `📕 ${d.cat[b]}`, `btn${(g.inp || []).includes(i) ? ' cogone' : ''}`, (g.inp || []).includes(i) ? 'disabled' : '')).join('')}</div>` +
      coSeq(g, 5),
    out: (d) =>
      coP('서고 목록이에요. <b>청구기호가 작은 책부터</b> 꽂아야 해요.') +
      coTb(
        ['책 제목', '청구기호'],
        d.cat
          .map((t, i) => [t, d.no[i]])
          .sort((a, b) => a[0].localeCompare(b[0], 'ko')),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      const need = d.books
        .map((b, i) => [d.no[b], i])
        .sort((a, b) => a[0] - b[0])
        .map((x) => x[1])
      return coSeqAct(g, v, need, '책이 튕겨 나왔어요.')
    },
  },
  /* 11 */ {
    id: 'crystal',
    nm: '수정구 셈',
    ic: '🔮',
    gen(r) {
      const ops = ez.S(r, [0, 1, 2, 3, 4, 5]),
        balls = [0, 1, 2].map(() => ({ c: ez.I(r, 0, 5), n: ez.I(r, 1, 9) }))
      return { ops, balls }
    },
    in: (d) =>
      coP(
        '받침대 위에 수정구 세 개가 빛나고, 그 안에 숫자가 떠 있어요. 문에는 숫자 자물쇠가 있어요.',
      ) +
      `<div class="cobtns">${d.balls.map((b) => `<div class="cocrys" style="--dc:${CO_COL[b.c].c}"><b class="num">${b.n}</b><small>${CO_COL[b.c].nm} 수정구</small></div>`).join('')}</div>` +
      coInp('숫자', 'inputmode="numeric"'),
    out: (d) =>
      coP(
        '수정구 색마다 숫자를 바꾸는 법이 달라요. 세 수정구의 숫자를 각각 바꾼 뒤 <b>모두 더한 값</b>이 비밀번호예요.',
      ) +
      coTb(
        ['수정구 색', '바꾸는 법'],
        CO_COL.map((c, i) => [
          `${coDot(c.c)} ${c.nm}`,
          ['×2', '+3', '−1', '×3', '+5', '−2'][d.ops[i]],
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'sub') return
      const f = [
          (x) => x * 2,
          (x) => x + 3,
          (x) => x - 1,
          (x) => x * 3,
          (x) => x + 5,
          (x) => x - 2,
        ],
        ans = d.balls.reduce((s, b) => s + f[d.ops[b.c]](b.n), 0)
      return Number(String(v).replace(/[^\d-]/g, '')) === ans
        ? 'ok'
        : 'bad:수정구가 흐려졌어요'
    },
  },
  /* 12 */ {
    id: 'candle',
    nm: '촛대의 불',
    ic: '🕯️',
    gen(r) {
      const rule = [0, 1, 2].map(() => {
        const k = ez.pick(r, [0, 1, 2, 3, 4, 5], ez.I(r, 2, 4))
        return [0, 1, 2, 3, 4, 5].map((i) => (k.includes(i) ? 1 : 0))
      })
      return {
        rule,
        h: ez.I(r, 0, 2),
        st: [0, 1, 2, 3, 4, 5].map(() => ez.I(r, 0, 1)),
      }
    },
    init: (d) => ({ on: d.st.slice() }),
    in: (d, g) =>
      coP(
        `<b style="color:var(--vellum)">${CO_METAL[d.h]}</b> 촛대에 초 여섯 자루가 꽂혀 있어요. 눌러서 불을 켜고 끌 수 있어요.`,
      ) +
      `<div class="cobtns">${g.on.map((o, i) => coB('tog', i, `${o ? '🔥' : '🕯️'}<br><small>${i + 1}번</small>`, `btn cobig${o ? ' on' : ''}`)).join('')}</div>` +
      coChk,
    out: (d) =>
      coP(
        '촛대 금속에 따라 켜 두어야 할 초가 달라요. 초는 왼쪽부터 1번이에요. 나머지 초는 모두 꺼야 해요.',
      ) +
      coTb(
        ['촛대', '켜 둘 초'],
        CO_METAL.map((m, i) => [
          `${m} 촛대`,
          d.rule[i]
            .map((o, k) => (o ? `${k + 1}번` : ''))
            .filter(Boolean)
            .join(', '),
        ]),
      ),
    act(d, g, a, v) {
      if (a === 'tog') {
        g.on[v] ^= 1
        return
      }
      if (a !== 'chk') return
      return coSame(g.on, d.rule[d.h]) ? 'ok' : 'bad:촛불이 한꺼번에 흔들렸어요'
    },
  },
  /* 13 */ {
    id: 'shadow',
    nm: '그림자 순서',
    ic: '🐾',
    gen: (r) => ({
      no: ez.S(r, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
      sh: ez.pick(r, [...Array(10).keys()], 4),
    }),
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP(
        '벽에 동물 그림자 네 개가 비쳐요. 정해진 순서대로 그림자를 눌러야 해요. 그림자 모양을 친구에게 설명해 보세요.',
      ) +
      `<div class="cobtns">${d.sh.map((k, i) => coB('pick', i, `<span class="coshadow">${CO_ANIM[k][0]}</span>`, `btn cobig${(g.inp || []).includes(i) ? ' cogone' : ''}`, (g.inp || []).includes(i) ? 'disabled' : '')).join('')}</div>` +
      coSeq(g, 4),
    out: (d) =>
      coP(
        '동물마다 숫자가 있어요. <b>숫자가 작은 동물의 그림자부터</b> 누르게 해 주세요.',
      ) +
      coTb(
        ['동물', '숫자'],
        CO_ANIM.map((a, i) => [`${a[0]} ${a[1]}`, d.no[i]]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      const need = d.sh
        .map((k, i) => [d.no[k], i])
        .sort((a, b) => a[0] - b[0])
        .map((x) => x[1])
      return coSeqAct(g, v, need, '그림자가 흩어졌어요.')
    },
  },
  /* 14 */ {
    id: 'music',
    nm: '오르골의 노래',
    ic: '🎶',
    gen(r) {
      const songs = ez.pick(r, CO_SONGS, 6),
        mel = []
      while (mel.length < 6) {
        const m = Array.from({ length: 5 }, () => ez.I(r, 0, 5)).join('')
        if (!mel.includes(m)) mel.push(m)
      }
      const t = ez.I(r, 0, 5),
        opts = ez.S(r, [
          t,
          ...ez.pick(
            r,
            [0, 1, 2, 3, 4, 5].filter((i) => i !== t),
            3,
          ),
        ])
      return { songs, mel, t, opts }
    },
    in: (d) =>
      coP(
        '오르골이 돌아가며 보석에 차례로 불이 들어와요. 이 노래의 제목을 골라야 뚜껑이 열려요.',
      ) +
      `<div class="cogems">${d.mel[d.t]
        .split('')
        .map(
          (c) =>
            `<span>${coDot(CO_COL[c].c)}<small>${CO_COL[c].nm}</small></span>`,
        )
        .join(
          '',
        )}</div><div class="cobtns">${d.opts.map((i) => coB('pick', i, `🎵 ${d.songs[i]}`)).join('')}</div>`,
    out: (d) =>
      coP(
        '노래책이에요. 친구가 보석 색을 차례로 말해 주면 어떤 노래인지 찾아 주세요.',
      ) +
      coTb(
        ['노래', '보석 순서'],
        d.songs.map((s, i) => [
          s,
          d.mel[i]
            .split('')
            .map((c) => coDot(CO_COL[c].c))
            .join(''),
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.t ? 'ok' : 'bad:오르골이 삐걱 멈췄어요'
    },
  },
  /* 15 */ {
    id: 'lever',
    nm: '비밀 통로 레버',
    ic: '🎚️',
    gen(r) {
      const lamp = ez.I(r, 0, 2),
        rule = [0, 1, 2].map(() => ez.pick(r, [...Array(8).keys()], 3)),
        lev = ez.S(r, [
          rule[lamp][0],
          ...ez.pick(
            r,
            [...Array(8).keys()].filter((k) => k !== rule[lamp][0]),
            5,
          ),
        ])
      return { lamp, rule, lev, st: lev.map(() => ez.I(r, 0, 1)) }
    },
    init: (d) => ({ on: d.st.slice() }),
    in: (d, g) =>
      coP(
        `벽에 레버 여섯 개가 있고, 위에 <b style="color:${CO_COL[d.lamp].c}">${CO_COL[d.lamp].nm} 등불</b>이 켜져 있어요. 레버를 눌러 올리고 내릴 수 있어요.`,
      ) +
      `<div class="cobtns">${d.lev.map((s, i) => coB('tog', i, `${g.on[i] ? '⬆️' : '⬇️'}<br>${CO_SYM[s]}`, `btn cobig${g.on[i] ? ' on' : ''}`)).join('')}</div>` +
      coChk,
    out: (d) =>
      coP(
        '등불 색에 따라 <b>올려야 할 레버의 문양</b>이 달라요. 표에 없는 문양의 레버는 모두 내려야 해요.',
      ) +
      coTb(
        ['등불', '올릴 문양'],
        [0, 1, 2].map((i) => [
          `${coDot(CO_COL[i].c)} ${CO_COL[i].nm}`,
          d.rule[i].map((s) => `${CO_SYM[s]} ${CO_SYMN[s]}`).join(' · '),
        ]),
      ),
    act(d, g, a, v) {
      if (a === 'tog') {
        g.on[v] ^= 1
        return
      }
      if (a !== 'chk') return
      return coSame(
        g.on,
        d.lev.map((s) => d.rule[d.lamp].includes(s)),
      )
        ? 'ok'
        : 'bad:통로가 열리다 다시 닫혔어요'
    },
  },
  /* 16 */ {
    id: 'ring',
    nm: '마법진 돌리기',
    ic: '🌀',
    gen(r) {
      const rings = [0, 1, 2].map(() => ez.pick(r, [...Array(8).keys()], 6)),
        gem = ez.I(r, 0, 3),
        tgt = [0, 1, 2, 3].map(() => rings.map((rg) => ez.P(r, rg)))
      return { rings, gem, tgt, st: rings.map(() => ez.I(r, 0, 5)) }
    },
    init: (d) => ({ pos: d.st.slice() }),
    in: (d, g) =>
      coP(
        `바닥에 고리 세 개로 된 마법진이 있고, 가운데에 <b style="color:${CO_COL[d.gem].c}">${CO_COL[d.gem].nm} 보석</b>이 박혀 있어요. 고리를 돌려 맨 위 문양을 맞추세요.`,
      ) +
      `<div class="cobtns">${d.rings.map((rg, i) => `<div class="coring"><small>${['바깥', '가운데', '안쪽'][i]} 고리</small><b>${CO_SYM[rg[g.pos[i]]]}</b>${coB('rot', i, '↻ 돌리기', 'btn mini')}</div>`).join('')}</div>` +
      coChk,
    out: (d) =>
      coP('가운데 보석 색에 따라 각 고리 맨 위에 와야 할 문양이 달라요.') +
      coTb(
        ['보석', '바깥', '가운데', '안쪽'],
        [0, 1, 2, 3].map((i) => [
          `${coDot(CO_COL[i].c)} ${CO_COL[i].nm}`,
          ...d.tgt[i].map((s) => `${CO_SYM[s]} ${CO_SYMN[s]}`),
        ]),
      ),
    act(d, g, a, v) {
      if (a === 'rot') {
        g.pos[v] = (g.pos[v] + 1) % 6
        return
      }
      if (a !== 'chk') return
      return d.rings.every((rg, i) => rg[g.pos[i]] === d.tgt[d.gem][i])
        ? 'ok'
        : 'bad:마법진이 빛을 잃었어요'
    },
  },
  /* 17 */ {
    id: 'mail',
    nm: '부엉이 우편',
    ic: '✉️',
    gen: (r) => ({
      chart: [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => ez.I(r, 0, 3))),
      seal: ez.I(r, 0, 3),
      stamp: ez.I(r, 0, 3),
    }),
    in: (d) =>
      coP('부엉이가 편지를 떨어뜨리고 갔어요. 맞는 우편함에 넣어야 해요.') +
      `<div class="coaltar"><div style="font-size:30px">✉️</div><div>${coDot([CO_COL[0], CO_COL[1], CO_COL[2], CO_COL[4]][d.seal].c)} ${[CO_COL[0], CO_COL[1], CO_COL[2], CO_COL[4]][d.seal].nm} 봉랍 · 우표 ${CO_STAMP[d.stamp][0]}</div></div><div class="cobtns">${CO_MAILBOX.map((m, i) => coB('pick', i, `📮 ${m}`)).join('')}</div>`,
    out: (d) =>
      coP('배달 규칙표예요. 봉랍 색과 우표 그림으로 우편함을 찾아 주세요.') +
      coTb(
        ['봉랍 \\ 우표', ...CO_STAMP.map((s) => `${s[0]} ${s[1]}`)],
        [0, 1, 2, 3].map((i) => {
          const c = [CO_COL[0], CO_COL[1], CO_COL[2], CO_COL[4]][i]
          return [
            `${coDot(c.c)} ${c.nm}`,
            ...d.chart[i].map((b) => CO_MAILBOX[b]),
          ]
        }),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.chart[d.seal][d.stamp] ? 'ok' : 'bad:편지가 튕겨 나왔어요'
    },
  },
  /* 18 */ {
    id: 'bridge',
    nm: '별빛 다리',
    ic: '🌉',
    gen(r) {
      const p = [ez.I(r, 0, 3)]
      for (let i = 1; i < 5; i++)
        p.push(Math.max(0, Math.min(3, p[i - 1] + ez.I(r, -1, 1))))
      return { p }
    },
    init: () => ({ row: 0 }),
    in: (d, g) =>
      coP(
        '낭떠러지 위에 별빛 발판이 네 개씩 다섯 줄 떠 있어요. 줄마다 진짜 발판은 하나뿐이에요. 가까운 줄부터 한 칸씩 밟아 건너세요.',
      ) +
      `<div class="cobridge">${[4, 3, 2, 1, 0].map((row) => `<div><small>${row + 1}번째 줄</small>${[0, 1, 2, 3].map((c) => (row < g.row ? `<span class="${d.p[row] === c ? 'on' : ''}">${d.p[row] === c ? '✦' : ''}</span>` : row === g.row ? coB('step', c, '◇', 'btn mini') : `<span></span>`)).join('')}</div>`).join('')}</div>`,
    out: (d, g) =>
      coP(
        '진짜 발판 지도예요. <b>맨 아래 줄이 1번째 줄</b>(가장 가까운 줄)이고, 칸은 왼쪽부터 1~4번이에요.',
      ) +
      `<div class="cobridge">${[4, 3, 2, 1, 0].map((row) => `<div><small>${row + 1}번째 줄${row === g.row ? ' ◀' : ''}</small>${[0, 1, 2, 3].map((c) => `<span class="${d.p[row] === c ? 'on' : ''}">${d.p[row] === c ? '✦' : ''}</span>`).join('')}</div>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a !== 'step') return
      if (v !== d.p[g.row]) {
        g.row = 0
        return 'bad:발판이 꺼져 처음 자리로 떨어졌어요'
      }
      g.row++
      return g.row >= 5 ? 'ok' : undefined
    },
  },
  /* 19 */ {
    id: 'scale',
    nm: '저울 맞추기',
    ic: '⚖️',
    gen(r) {
      const sy = ez.pick(r, [...Array(8).keys()], 6),
        w = sy.map(() => ez.I(r, 2, 12)),
        pick = ez.pick(r, [0, 1, 2, 3, 4, 5], 3)
      return { sy, w, tg: pick.reduce((s, i) => s + w[i], 0) }
    },
    init: () => ({ on: [0, 0, 0, 0, 0, 0] }),
    in: (d, g) =>
      coP(
        `저울 한쪽에 <b style="color:var(--vellum)">${d.tg}g</b>짜리 추가 올려져 있어요. 문양이 새겨진 돌을 반대쪽에 올려 무게를 맞추세요.`,
      ) +
      `<div class="cobtns">${d.sy.map((s, i) => coB('tog', i, `${CO_SYM[s]}<br><small>${g.on[i] ? '올림' : '내림'}</small>`, `btn cobig${g.on[i] ? ' on' : ''}`)).join('')}</div>` +
      coChk,
    out: (d) =>
      coP('돌의 무게표예요. 친구가 말하는 무게에 맞는 돌을 골라 주세요.') +
      coTb(
        ['문양', '무게'],
        CO_SYM.map((s, k) => [
          `${s} ${CO_SYMN[k]}`,
          d.sy.includes(k)
            ? `${d.w[d.sy.indexOf(k)]}g`
            : `${((k * 7) % 11) + 3}g`,
        ]),
      ),
    act(d, g, a, v) {
      if (a === 'tog') {
        g.on[v] ^= 1
        return
      }
      if (a !== 'chk') return
      return g.on.reduce((s, o, i) => s + (o ? d.w[i] : 0), 0) === d.tg
        ? 'ok'
        : 'bad:저울이 기울었어요'
    },
  },
  /* 20 */ {
    id: 'spirit',
    nm: '정령 도감',
    ic: '🧚',
    gen(r) {
      const all = []
      for (let c = 0; c < 4; c++)
        for (let e = 0; e < 4; e++)
          for (let y = 1; y <= 3; y++)
            for (let w = 0; w < 2; w++) all.push({ c, e, y, w })
      const sp = ez.pick(r, all, 8),
        names = ez.pick(r, CO_SPIRIT, 8)
      return {
        sp,
        names,
        t: ez.I(r, 0, 7),
        ord: ez.S(r, [0, 1, 2, 3, 4, 5, 6, 7]),
      }
    },
    in(d) {
      const s = d.sp[d.t]
      return (
        coP(
          '서고를 지키는 정령이 나타났어요. 이름을 정확히 불러 주면 길을 비켜 준대요.',
        ) +
        `<div class="coaltar"><div style="font-size:34px;filter:drop-shadow(0 0 8px ${CO_COL[s.c].c})">${CO_ELEM[s.e][0]}${s.w ? '🪽' : ''}</div><div>${CO_COL[s.c].nm} 빛 · 눈 ${s.y}개 · 날개 ${s.w ? '있음' : '없음'}</div></div><div class="cobtns">${d.ord.map((i) => coB('pick', i, d.names[i], 'btn mini')).join('')}</div>`
      )
    },
    out: (d) =>
      coP(
        '정령 도감이에요. 친구가 말하는 생김새로 정령의 이름을 찾아 주세요.',
      ) +
      coTb(
        ['이름', '빛', '속성', '눈', '날개'],
        d.sp.map((s, i) => [
          d.names[i],
          `${coDot(CO_COL[s.c].c)} ${CO_COL[s.c].nm}`,
          `${CO_ELEM[s.e][0]} ${CO_ELEM[s.e][1]}`,
          `${s.y}개`,
          s.w ? '있음' : '없음',
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.t ? 'ok' : 'bad:정령이 고개를 저었어요'
    },
  },
  /* 21 */ {
    id: 'morse',
    nm: '등대의 신호',
    ic: '🗼',
    gen(r) {
      const pats = []
      for (let L = 1; L <= 4; L++)
        for (let m = 0; m < 1 << L; m++)
          pats.push(
            [...Array(L).keys()]
              .map((k) => ((m >> k) & 1 ? '—' : '·'))
              .join(''),
          )
      return {
        map: ez.S(r, pats).slice(0, 26),
        word: ez.P(
          r,
          ESC_WORDS.filter((w) => w.length <= 5),
        ),
      }
    },
    in: (d) =>
      coP(
        '창밖 등대가 빛을 길게, 짧게 깜빡여요. 글자 사이는 잠깐 쉬어요. 신호가 뜻하는 단어를 말하면 창이 열려요.',
      ) +
      `<div class="coaltar"><div class="num" style="font-size:22px;letter-spacing:.12em">${d.word
        .split('')
        .map((c) => d.map[c.charCodeAt(0) - 65])
        .join(
          '  /  ',
        )}</div><small class="muted">· 짧게 · — 길게 · / 쉼</small></div>` +
      coInp('단어 (영문)'),
    out: (d) =>
      coP(
        '등대 신호표예요. 친구가 「짧게 길게」처럼 읽어 주면 글자를 찾아 주세요.',
      ) +
      `<div class="corunes">${d.map
        .map((p, i) => [p, String.fromCharCode(65 + i)])
        .sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0]))
        .map(
          ([p, c]) =>
            `<span><b class="num" style="font-size:14px">${p}</b>${c}</span>`,
        )
        .join('')}</div>`,
    act(d, g, a, v) {
      if (a !== 'sub') return
      return ez.norm(v) === d.word ? 'ok' : 'bad:등대가 다른 신호를 보냈어요'
    },
  },
  /* 22 */ {
    id: 'paint',
    nm: '물감 섞기',
    ic: '🎨',
    gen(r) {
      const rc = CO_PAINTT.map(() => {
        let x
        do {
          x = [0, 1, 2, 3].map(() => ez.I(r, 0, 3))
        } while (x.reduce((a, b) => a + b, 0) < 2)
        return x
      })
      return { rc, t: ez.I(r, 0, 5) }
    },
    init: () => ({ n: [0, 0, 0, 0] }),
    in: (d, g) =>
      coP(
        `문에 <b style="color:${CO_PAINTT[d.t].c}">${CO_PAINTT[d.t].nm}</b>색 빈 원이 그려져 있어요. 물감 단지를 눌러 몇 방울씩 섞어 똑같은 색을 만들어야 해요.`,
      ) +
      `<div class="coaltar"><div class="coswatch" style="--dc:${CO_PAINTT[d.t].c}"></div></div><div class="cobtns">${CO_PAINT.map((p, i) => coB('drop', i, `${coDot(p.c)} ${p.nm}<br><b class="num">${g.n[i]}</b>방울`, 'btn cobig')).join('')}</div><div class="row" style="gap:6px">${coB('clr', 0, '비우기', 'btn mini')}${coChk}</div>`,
    out: (d) =>
      coP(
        '물감 섞는 법이에요. 친구가 말하는 색을 찾아 방울 수를 알려 주세요.',
      ) +
      coTb(
        ['만들 색', ...CO_PAINT.map((p) => `${coDot(p.c)} ${p.nm}`)],
        CO_PAINTT.map((t, i) => [`${coDot(t.c)} ${t.nm}`, ...d.rc[i]]),
      ),
    act(d, g, a, v) {
      if (a === 'drop') {
        g.n[v] = Math.min(9, g.n[v] + 1)
        return
      }
      if (a === 'clr') {
        g.n = [0, 0, 0, 0]
        return
      }
      if (a !== 'chk') return
      if (g.n.every((x, i) => x === d.rc[d.t][i])) return 'ok'
      g.n = [0, 0, 0, 0]
      return 'bad:색이 탁해져서 단지를 비웠어요'
    },
  },
  /* 23 */ {
    id: 'stair',
    nm: '숫자 계단',
    ic: '🪜',
    gen(r) {
      const rule = ez.pick(r, [...Array(CO_STAIR.length).keys()], 3),
        c = ez.I(r, 0, 2)
      let n
      do {
        n = Array.from({ length: 8 }, () => ez.I(r, 1, 30))
        const k = n.filter(CO_STAIR[rule[c]][1]).length
        if (k >= 2 && k <= 6) break
      } while (true)
      return { rule, c, n }
    },
    init: () => ({ on: Array(8).fill(0) }),
    in: (d, g) =>
      coP(
        `숫자가 적힌 계단 여덟 칸이 있고, 첫 계단은 <b style="color:var(--vellum)">${CO_METAL[d.c]}</b>이에요. 밟을 계단을 고른 뒤 확인을 누르세요.`,
      ) +
      `<div class="cobtns">${d.n.map((x, i) => coB('tog', i, `<b class="num">${x}</b><br><small>${g.on[i] ? '밟음' : '　'}</small>`, `btn cobig${g.on[i] ? ' on' : ''}`)).join('')}</div>` +
      coChk,
    out: (d) =>
      coP(
        '첫 계단의 빛깔에 따라 밟아도 되는 계단이 달라요. 규칙에 맞는 계단을 <b>모두</b> 밟아야 하고, 다른 계단은 밟으면 안 돼요.',
      ) +
      coTb(
        ['첫 계단', '밟을 계단'],
        CO_METAL.map((m, i) => [m, `${CO_STAIR[d.rule[i]][0]} 적힌 계단`]),
      ),
    act(d, g, a, v) {
      if (a === 'tog') {
        g.on[v] ^= 1
        return
      }
      if (a !== 'chk') return
      return coSame(g.on, d.n.map(CO_STAIR[d.rule[d.c]][1]))
        ? 'ok'
        : 'bad:계단이 무너져 내려요! 다시 올라왔어요'
    },
  },
  /* 24 */ {
    id: 'sand',
    nm: '모래시계 뒤집기',
    ic: '⏳',
    gen(r) {
      const no = ez.S(
          r,
          [...Array(16).keys()].map((n) => n + 1),
        ),
        cs = ez.pick(r, [0, 1, 2, 3], 4)
      return { no, gl: cs.map((c) => ({ c, s: ez.I(r, 0, 3) })) }
    },
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP('모래시계 네 개가 있어요. 정해진 순서대로 뒤집어야 해요.') +
      `<div class="cobtns">${d.gl.map((x, i) => coB('pick', i, `⏳ ${coDot(CO_COL[x.c].c, CO_COL[x.c].nm)}<br><small>모래 ${CO_SAND[x.s]}</small>`, `btn cobig${(g.inp || []).includes(i) ? ' cogone' : ''}`, (g.inp || []).includes(i) ? 'disabled' : '')).join('')}</div>` +
      coSeq(g, 4),
    out: (d) =>
      coP(
        '모래시계마다 번호가 있어요. <b>번호가 작은 것부터</b> 뒤집게 해 주세요.',
      ) +
      coTb(
        ['', ...CO_SAND.map((s) => `모래 ${s}`)],
        [0, 1, 2, 3].map((c) => [
          `${coDot(CO_COL[c].c)} ${CO_COL[c].nm}`,
          ...[0, 1, 2, 3].map((s) => d.no[c * 4 + s]),
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      const need = d.gl
        .map((x, i) => [d.no[x.c * 4 + x.s], i])
        .sort((a, b) => a[0] - b[0])
        .map((x) => x[1])
      return coSeqAct(g, v, need, '모래가 엉뚱하게 쏟아졌어요.')
    },
  },
  /* 25 */ {
    id: 'portrait',
    nm: '초상화 속 교장',
    ic: '🖼️',
    gen(r) {
      const all = []
      for (let h = 0; h < 2; h++)
        for (let gl = 0; gl < 2; gl++)
          for (let b = 0; b < 2; b++)
            for (let c = 0; c < 4; c++) all.push({ h, gl, b, c })
      return { pt: ez.pick(r, all, 6), t: ez.I(r, 0, 5) }
    },
    in: (d) =>
      coP(
        '복도에 초상화 여섯 점이 걸려 있어요. 진짜 첫 교장의 초상화를 눌러야 비밀 문이 열려요.',
      ) +
      `<div class="cobtns">${d.pt.map((p, i) => coB('pick', i, `<span style="font-size:26px">🧙</span><br>${p.h ? '🎩' : ''}${p.gl ? '👓' : ''}${p.b ? '🧔' : ''}<br><small>${coDot(CO_COL[p.c].c, CO_COL[p.c].nm)} 망토</small>`, 'btn cobig')).join('')}</div>`,
    out(d) {
      const p = d.pt[d.t]
      return (
        coP('학원 연대기에 적힌 첫 교장의 모습이에요.') +
        `<ul class="colist"><li>모자를 ${p.h ? '썼어요' : '쓰지 않았어요'}</li><li>안경을 ${p.gl ? '썼어요' : '쓰지 않았어요'}</li><li>수염이 ${p.b ? '있어요' : '없어요'}</li><li>${CO_COL[p.c].nm} 망토를 둘렀어요</li></ul>`
      )
    },
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.t ? 'ok' : 'bad:초상화가 눈을 흘겼어요'
    },
  },
  /* 26 */ {
    id: 'flower',
    nm: '꽃말 화분',
    ic: '🌷',
    gen(r) {
      const word = ez.P(r, [
          'LYRA',
          'VEGA',
          'NOVA',
          'CRUX',
          'MOON',
          'STAR',
          'DAWN',
          'GLOW',
          'RUNE',
          'SAGE',
        ]),
        fl = ez.S(r, [...Array(10).keys()]),
        letters = [...new Set(word)],
        ab = ez.S(
          r,
          'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
            .split('')
            .filter((c) => !letters.includes(c)),
        )
      const map = {}
      letters.forEach((c, i) => {
        map[fl[i]] = c
      })
      fl.slice(letters.length).forEach((f, i) => {
        map[f] = ab[i]
      })
      return {
        word,
        map,
        pots: word
          .split('')
          .map((c) => +Object.keys(map).find((k) => map[k] === c)),
      }
    },
    in: (d) =>
      coP(
        '창가에 화분 네 개가 나란히 있어요. 꽃의 이름에 숨은 글자를 왼쪽부터 읽으면 암호가 돼요.',
      ) +
      `<div class="cobtns">${d.pots.map((f, i) => `<div class="cocrys"><b style="font-size:28px">${CO_FLOWER[f][0]}</b><small>${i + 1}번째 화분</small></div>`).join('')}</div>` +
      coInp('암호 (영문)'),
    out: (d) =>
      coP('꽃말 사전이에요. 친구가 말하는 꽃의 글자를 알려 주세요.') +
      `<div class="corunes" style="grid-template-columns:repeat(auto-fill,minmax(118px,1fr))">${CO_FLOWER.map((f, i) => `<span><b>${f[0]}</b>${f[1]} → ${d.map[i]}</span>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a !== 'sub') return
      return ez.norm(v) === d.word ? 'ok' : 'bad:꽃잎이 오므라들었어요'
    },
  },
  /* 27 */ {
    id: 'scope',
    nm: '뒤집힌 망원경',
    ic: '🔭',
    gen(r) {
      const st = ez.pick(r, [...Array(25).keys()], 8)
      return { st, t: st[ez.I(r, 0, 7)] }
    },
    in: (d) =>
      coP(
        '망원경으로 밤하늘을 보고 있어요. 봉인의 별 하나를 정확히 눌러야 해요.',
      ) +
      `<div class="cogrid" style="--n:5">${[...Array(25).keys()].map((i) => coB('pick', i, d.st.includes(i) ? '✦' : '·', 'btn cocell2')).join('')}</div>`,
    out: (d) =>
      coP(
        '별 지도예요. ⭐이 봉인의 별이에요. 그런데 <b>망원경으로 보면 좌우가 반대로 보여요!</b> 친구에게 알려 줄 때 왼쪽·오른쪽을 바꿔서 말해 주세요.',
      ) +
      `<div class="cogrid" style="--n:5">${[...Array(25).keys()]
        .map((j) => {
          const i = Math.floor(j / 5) * 5 + (4 - (j % 5))
          return `<span class="cocell2${i === d.t ? ' on' : ''}">${i === d.t ? '⭐' : d.st.includes(i) ? '✦' : '·'}</span>`
        })
        .join('')}</div>`,
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.t ? 'ok' : 'bad:엉뚱한 별이에요'
    },
  },
  /* 28 */ {
    id: 'riddle',
    nm: '문지기의 질문',
    ic: '🗿',
    gen(r) {
      const ans = CO_RIDDLE.map((q) => ez.I(r, 0, q[1].length - 1)),
        q = ez.I(r, 0, CO_RIDDLE.length - 1),
        opts = ez.S(r, [
          ans[q],
          ...ez.pick(
            r,
            [...CO_RIDDLE[q][1].keys()].filter((k) => k !== ans[q]),
            3,
          ),
        ])
      return { ans, q, opts }
    },
    in: (d) =>
      coP('돌 문지기가 눈을 뜨고 물어요. 바르게 대답해야 지나갈 수 있어요.') +
      `<div class="coaltar"><b>「${CO_RIDDLE[d.q][0]}」</b></div><div class="cobtns">${d.opts.map((k) => coB('pick', k, CO_RIDDLE[d.q][1][k])).join('')}</div>`,
    out: (d) =>
      coP('문지기의 답 책이에요. 친구가 들은 질문의 답을 찾아 주세요.') +
      coTb(
        ['질문', '답'],
        CO_RIDDLE.map((q, i) => [q[0], q[1][d.ans[i]]]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.ans[d.q] ? 'ok' : 'bad:문지기가 「틀렸다」고 웅웅거려요'
    },
  },
  /* 29 */ {
    id: 'key',
    nm: '맞는 열쇠',
    ic: '🗝️',
    gen(r) {
      const hole = [0, 1, 2, 3, 4].map(() => ez.I(r, 0, 1)),
        right = hole.map((x) => 1 - x),
        keys = [right.join('')]
      while (keys.length < 5) {
        const k = right.slice()
        ez.pick(r, [0, 1, 2, 3, 4], ez.I(r, 1, 2)).forEach((i) => {
          k[i] ^= 1
        })
        const s = k.join('')
        if (!keys.includes(s)) keys.push(s)
      }
      const ks = ez.S(r, keys)
      return { hole, ks, t: ks.indexOf(right.join('')) }
    },
    in: (d) =>
      coP(
        '열쇠 꾸러미에 비슷한 열쇠 다섯 개가 달려 있어요. 열쇠 이 모양이 다 달라요.',
      ) +
      `<div class="cobtns">${d.ks
        .map((k, i) =>
          coB(
            'pick',
            i,
            `🗝️ <span class="num" style="letter-spacing:.1em">${k
              .split('')
              .map((x) => (x === '1' ? '▲' : '▼'))
              .join('')}</span>`,
          ),
        )
        .join('')}</div>`,
    out: (d) =>
      coP(
        '문의 열쇠 구멍 그림이에요. <b>열쇠 이는 구멍과 반대 모양</b>이에요. 구멍이 ▲인 자리에는 ▼인 열쇠가 맞아요.',
      ) +
      `<div class="coaltar"><div class="num" style="font-size:26px;letter-spacing:.2em">${d.hole.map((x) => (x ? '▲' : '▼')).join('')}</div><small class="muted">열쇠 구멍 (왼쪽부터)</small></div>`,
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.t ? 'ok' : 'bad:열쇠가 돌아가지 않아요'
    },
  },
  /* 30 */ {
    id: 'scroll',
    nm: '주문서 복원',
    ic: '📜',
    gen(r) {
      const sp = []
      while (sp.length < 5) {
        const s = ez.pick(r, CO_SPELLW, 6)
        if (!sp.some((x) => x[0] === s[0])) sp.push(s)
      }
      const t = ez.I(r, 0, 4),
        bl = ez.pick(r, [1, 2, 3, 4, 5], 3).sort(),
        right = bl.map((i) => sp[t][i]),
        cards = ez.S(r, [
          ...right,
          ...ez.pick(
            r,
            CO_SPELLW.filter((w) => !sp[t].includes(w)),
            3,
          ),
        ])
      return { sp, t, bl, cards }
    },
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP(
        '찢어진 주문서에 빈칸이 세 개 있어요. 낱말 카드를 빈칸 순서대로 눌러 채우세요.',
      ) +
      `<div class="coaltar"><div style="text-align:center;line-height:1.9;font-size:14.5px">${d.sp[d.t].map((w, i) => (d.bl.includes(i) ? (d.bl.indexOf(i) < (g.inp || []).length ? `<b>${d.cards[g.inp[d.bl.indexOf(i)]]}</b>` : '<b>＿＿＿</b>') : w)).join(' ')}</div></div><div class="cobtns">${d.cards.map((w, i) => coB('pick', i, w, `btn${(g.inp || []).includes(i) ? ' cogone' : ''}`, (g.inp || []).includes(i) ? 'disabled' : '')).join('')}</div>`,
    out: (d) =>
      coP(
        '주문서 원본 모음이에요. 친구가 첫 낱말을 알려 주면 그 주문을 찾아 빈칸을 채워 주세요.',
      ) +
      `<ol class="colist">${d.sp.map((s) => `<li>${s.join(' ')}</li>`).join('')}</ol>`,
    act(d, g, a, v) {
      if (a !== 'pick') return
      const need = d.bl.map((i) => d.cards.indexOf(d.sp[d.t][i]))
      return coSeqAct(g, v, need, '주문서가 지지직 타올랐어요.')
    },
  },
]
const CO_GATE = Object.fromEntries(CO_GATES.map((G) => [G.id, G]))
/* ----- 협동 서고 관문 추가 10종 (31~40) ----- */
const CO_PARROT = [
  {
    nm: '거꾸로 읽기',
    ex: 'ABCD → DCBA',
    f: (s) => s.split('').reverse().join(''),
    inv: (s) => s.split('').reverse().join(''),
  },
  {
    nm: '두 글자씩 앞뒤 바꿔 읽기',
    ex: 'ABCDE → BADCE',
    f: (s) => s.replace(/(.)(.)/g, '$2$1'),
    inv: (s) => s.replace(/(.)(.)/g, '$2$1'),
  },
  {
    nm: '첫 글자를 맨 뒤로 보내 읽기',
    ex: 'ABCD → BCDA',
    f: (s) => s.slice(1) + s[0],
    inv: (s) => s.slice(-1) + s.slice(0, -1),
  },
  {
    nm: '마지막 글자를 맨 앞으로 가져와 읽기',
    ex: 'ABCD → DABC',
    f: (s) => s.slice(-1) + s.slice(0, -1),
    inv: (s) => s.slice(1) + s[0],
  },
  {
    nm: '1·3·5…번째 글자 먼저, 그다음 2·4·6…번째 글자',
    ex: 'ABCDE → ACEBD',
    f: (s) =>
      s
        .split('')
        .filter((_, i) => i % 2 === 0)
        .join('') +
      s
        .split('')
        .filter((_, i) => i % 2)
        .join(''),
    inv: (w) => {
      const h = Math.ceil(w.length / 2)
      let p = ''
      for (let i = 0; i < w.length; i++)
        p += i % 2 === 0 ? w[i / 2] : w[h + (i - 1) / 2]
      return p
    },
  },
]
const CO_HERB = [
    ['🍄', '버섯'],
    ['🪶', '깃털'],
    ['💎', '수정 가루'],
    ['🌿', '박하잎'],
    ['🦴', '뼛가루'],
    ['🍯', '꿀'],
  ],
  CO_POT = ['구리', '무쇠', '은'],
  CO_MOON = [
    ['🌕', '보름달'],
    ['🌙', '초승달'],
  ]
const CO_DIR = [
  ['⬆️', '북쪽'],
  ['➡️', '동쪽'],
  ['⬇️', '남쪽'],
  ['⬅️', '서쪽'],
]
const CO_FRUIT = [
  '🍎',
  '🍏',
  '🍐',
  '🍊',
  '🍋',
  '🍌',
  '🍉',
  '🍇',
  '🍓',
  '🫐',
  '🍒',
  '🍑',
  '🥝',
  '🍅',
  '🥥',
  '🍍',
]
const CO_FLAME = [
  '많이 약해요 — 훨씬 세게',
  '조금 약해요 — 조금 세게',
  '딱 맞아요!',
  '조금 세요 — 조금 약하게',
  '너무 세요 — 훨씬 약하게',
]
const CO_NOTE = ['도', '레', '미', '파', '솔', '라', '시']
const coFlameCat = (v, T) => {
  const x = v - T
  return x <= -6 ? 0 : x < 0 ? 1 : x === 0 ? 2 : x <= 5 ? 3 : 4
}
const coFlip9 = (on, i) => {
  const r = Math.floor(i / 3),
    c = i % 3
  ;[
    [r, c],
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ].forEach(([y, x]) => {
    if (y >= 0 && y < 3 && x >= 0 && x < 3) on[y * 3 + x] ^= 1
  })
}
CO_GATES.push(
  /* 31 */ {
    id: 'dial',
    nm: '금고 다이얼',
    ic: '🧰',
    gen(r) {
      const eng = ez.pick(r, [...Array(8).keys()], 4)
      return {
        eng,
        combo: eng.map(() => [ez.I(r, 1, 19), ez.I(r, 1, 19), ez.I(r, 1, 19)]),
        e: ez.I(r, 0, 3),
        st: ez.I(r, 0, 19),
      }
    },
    init: (d) => ({ pos: d.st, dir: 0, stops: [] }),
    in: (d, g) =>
      coP(
        `벽 속 금고에 0~19 눈금 다이얼이 있고, 문에 ${CO_SYM[d.eng[d.e]]} 문양이 새겨져 있어요. 다이얼을 돌려 정해진 숫자에서 「멈추기」를 세 번 해야 해요.`,
      ) +
      `<div class="coaltar"><div class="num" style="font-size:36px">${g.pos}</div><small class="muted">마지막으로 돌린 쪽: ${g.dir > 0 ? '오른쪽 ↻' : g.dir < 0 ? '왼쪽 ↺' : '아직 안 돌림'} · 멈춘 숫자 ${g.stops.length ? g.stops.join(' → ') : '없음'}</small></div>
    <div class="cobtns" style="justify-content:center">${coB('ll', 5, '↺ 왼쪽 5칸', 'btn mini')}${coB('ll', 1, '↺ 왼쪽 1칸')}${coB('rr', 1, '↻ 오른쪽 1칸')}${coB('rr', 5, '↻ 오른쪽 5칸', 'btn mini')}</div>${coB('stop', 0, '여기서 멈추기', 'btn primary')}`,
    out: (d) =>
      coP(
        '금고 문양에 따라 비밀번호가 달라요. <b>오른쪽(↻)으로 돌리면 숫자가 커지고, 왼쪽(↺)으로 돌리면 작아져요.</b> 숫자에 닿을 때 마지막으로 돌린 방향도 맞아야 해요. (19 다음은 0)',
      ) +
      coTb(
        ['문양', '첫째', '둘째', '셋째'],
        d.eng.map((e, i) => [
          `${CO_SYM[e]} ${CO_SYMN[e]}`,
          `↻ 오른쪽으로 ${d.combo[i][0]}`,
          `↺ 왼쪽으로 ${d.combo[i][1]}`,
          `↻ 오른쪽으로 ${d.combo[i][2]}`,
        ]),
      ),
    act(d, g, a, v) {
      if (a === 'rr' || a === 'll') {
        const s = a === 'rr' ? 1 : -1
        g.pos = (((g.pos + s * v) % 20) + 20) % 20
        g.dir = s
        return
      }
      if (a !== 'stop') return
      const k = g.stops.length,
        need = d.combo[d.e][k],
        nd = [1, -1, 1][k]
      if (g.pos !== need || g.dir !== nd) {
        g.stops = []
        return 'bad:금고 안에서 「철컥」 소리가 났어요. 처음부터 다시'
      }
      g.stops.push(g.pos)
      g.dir = 0
      return g.stops.length >= 3 ? 'ok' : 'msg:🧰 「딸깍」 맞는 숫자예요.'
    },
  },
  /* 32 */ {
    id: 'parrot',
    nm: '뒤죽박죽 앵무새',
    ic: '🦜',
    gen(r) {
      const rules = ez.pick(r, [0, 1, 2, 3, 4], 3),
        fc = ez.I(r, 0, 2),
        word = ez.P(
          r,
          ESC_WORDS.filter((w) => w.length >= 5 && w.length <= 7),
        )
      return { rules, fc, word, said: CO_PARROT[rules[fc]].inv(word) }
    },
    in: (d) =>
      coP(
        `<b style="color:${CO_COL[d.fc].c}">${CO_COL[d.fc].nm}</b> 깃털 앵무새가 횃대에 앉아 알파벳을 하나씩 외쳐요. 앵무새는 말을 뒤죽박죽 섞어서 해요.`,
      ) +
      `<div class="coaltar"><div style="font-size:30px">🦜</div><div class="num" style="font-size:22px;letter-spacing:.25em">${d.said.split('').join(' ')}</div></div>` +
      coInp('진짜 단어 (영문)'),
    out: (d) =>
      coP(
        '앵무새 깃털 색에 따라 말을 섞는 버릇이 달라요. 친구가 들은 글자를 이 방법대로 다시 읽으면 진짜 단어가 나와요.',
      ) +
      coTb(
        ['깃털', '읽는 법', '예'],
        d.rules.map((k, i) => [
          `${coDot(CO_COL[i].c)} ${CO_COL[i].nm}`,
          CO_PARROT[k].nm,
          CO_PARROT[k].ex,
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'sub') return
      return ez.norm(v) === d.word
        ? 'ok'
        : 'bad:앵무새가 「틀렸어! 틀렸어!」 하고 외쳐요'
    },
  },
  /* 33 */ {
    id: 'tile',
    nm: '뒤집히는 타일',
    ic: '🔲',
    gen(r) {
      const t = Array.from({ length: 9 }, () => ez.I(r, 0, 1)),
        st = t.slice()
      ez.pick(r, [...Array(9).keys()], ez.I(r, 2, 4)).forEach((i) =>
        coFlip9(st, i),
      )
      return { t, st }
    },
    init: (d) => ({ on: d.st.slice() }),
    in: (d, g) =>
      coP(
        '바닥에 3×3 마법 타일이 있어요. 타일을 밟으면 <b>그 타일과 위아래양옆 타일</b>이 함께 뒤집혀요. 정해진 무늬를 만들면 문이 열려요.',
      ) +
      `<div class="cogrid" style="--n:3">${g.on.map((o, i) => coB('flip', i, o ? '★' : '·', `btn cocell2${o ? ' on' : ''}`)).join('')}</div><div class="row" style="gap:6px">${coB('reset', 0, '처음 모양으로', 'btn mini')}${coChk}</div>`,
    out: (d) =>
      coP(
        '완성해야 할 무늬예요. 친구 바닥의 모양을 물어보고, 어느 타일을 밟을지 함께 궁리해 보세요. 타일 하나를 밟으면 그 타일과 위아래양옆이 함께 뒤집혀요.',
      ) +
      `<div class="cogrid" style="--n:3">${d.t.map((o) => `<span class="cocell2${o ? ' on' : ''}">${o ? '★' : '·'}</span>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a === 'flip') {
        coFlip9(g.on, v)
        return
      }
      if (a === 'reset') {
        g.on = d.st.slice()
        return
      }
      if (a !== 'chk') return
      return coSame(g.on, d.t) ? 'ok' : 'bad:무늬가 달라요'
    },
  },
  /* 34 */ {
    id: 'cauldron',
    nm: '달빛 가마솥',
    ic: '🍲',
    gen: (r) => ({
      rc: [...Array(6).keys()].map(() => ez.pick(r, [0, 1, 2, 3, 4, 5], 3)),
      pot: ez.I(r, 0, 2),
      moon: ez.I(r, 0, 1),
    }),
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP(
        `<b style="color:var(--vellum)">${CO_POT[d.pot]} 가마솥</b>이 끓고 있고, 창밖에 ${CO_MOON[d.moon][0]} <b style="color:var(--vellum)">${CO_MOON[d.moon][1]}</b>이 떠 있어요. 재료 세 가지를 차례로 넣어야 해요.`,
      ) +
      `<div class="cobtns">${CO_HERB.map((h, i) => coB('pick', i, `${h[0]}<br><small>${h[1]}</small>`, 'btn cobig')).join('')}</div>` +
      coSeq(g, 3),
    out: (d) =>
      coP('가마솥 재질과 그날 뜬 달에 따라 재료 넣는 순서가 달라요.') +
      coTb(
        ['가마솥', '달', '넣는 순서'],
        d.rc.map((x, i) => [
          `${CO_POT[i >> 1]}`,
          `${CO_MOON[i & 1][0]} ${CO_MOON[i & 1][1]}`,
          x.map((k) => `${CO_HERB[k][0]} ${CO_HERB[k][1]}`).join(' → '),
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'pick') return
      return coSeqAct(
        g,
        v,
        d.rc[d.pot * 2 + d.moon],
        '가마솥이 펑 하고 검은 연기를 뿜었어요.',
      )
    },
  },
  /* 35 */ {
    id: 'simon',
    nm: '기억의 수정',
    ic: '💠',
    gen(r) {
      const seq = Array.from({ length: 5 }, () => ez.I(r, 0, 3))
      return { seq, col: ez.pick(r, [0, 1, 2, 3, 4], 4) }
    },
    init: () => ({ round: 0, inp: [] }),
    in: (d, g) =>
      coP(
        `방 네 귀퉁이에 수정이 있어요. 수정은 <b>밖에서만</b> 깜빡이는 게 보여요. 친구가 알려 주는 순서대로 수정을 만지세요. (${g.round + 1} / 3라운드)`,
      ) +
      `<div class="cocompass">${[0, 1, 2, 3].map((i) => coB('pick', i, `💠 ${coDot(CO_COL[d.col[i]].c)}<br><small>${CO_DIR[i][1]}</small>`, `btn cobig cd${i}`)).join('')}</div>` +
      coSeq(g, g.round + 3),
    out: (d, g) =>
      coP(
        `밖 창문으로 방 안 수정이 깜빡이는 게 보여요. 이번 라운드(${g.round + 1} / 3)는 <b>${g.round + 3}번</b> 깜빡였어요. 순서대로 알려 주세요.`,
      ) +
      `<div class="coaltar"><div style="font-size:20px;letter-spacing:.15em">${d.seq
        .slice(0, g.round + 3)
        .map((k) => CO_DIR[k][0])
        .join(' ')}</div><small>${d.seq
        .slice(0, g.round + 3)
        .map((k) => CO_DIR[k][1])
        .join(' → ')}</small></div>`,
    act(d, g, a, v) {
      if (a !== 'pick') return
      const n = g.round + 3,
        r = coSeqAct(g, v, d.seq.slice(0, n), '수정이 꺼졌어요.')
      if (r !== 'ok') return r
      g.round++
      g.inp = []
      return g.round >= 3
        ? 'ok'
        : `msg:💠 ${g.round}라운드 성공! 수정이 다시 깜빡여요.`
    },
  },
  /* 36 */ {
    id: 'diff',
    nm: '틀린 그림 찾기',
    ic: '🔍',
    gen(r) {
      const a = Array.from({ length: 12 }, () => ez.P(r, CO_FRUIT)),
        k = ez.I(r, 0, 11),
        b = a.slice()
      b[k] = ez.P(
        r,
        CO_FRUIT.filter((f) => f !== a[k]),
      )
      return { orig: a, copy: b, k }
    },
    in: (d) =>
      coP(
        '벽에 과일 그림이 걸려 있어요. 원본과 <b>딱 한 칸</b>이 달라요. 친구에게 원본을 물어보고 다른 칸을 누르세요.',
      ) +
      `<div class="cogrid" style="--n:4">${d.copy.map((f, i) => coB('pick', i, f, 'btn cocell2')).join('')}</div>`,
    out: (d) =>
      coP(
        '원본 그림이에요. 친구와 줄마다 차례로 맞춰 보세요. 「첫째 줄은 사과, 바나나…」처럼요.',
      ) +
      `<div class="cogrid" style="--n:4">${d.orig.map((f) => `<span class="cocell2">${f}</span>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a !== 'pick') return
      return v === d.k ? 'ok' : 'bad:그 칸은 원본과 같아요'
    },
  },
  /* 37 */ {
    id: 'swap',
    nm: '카드 자리 바꾸기',
    ic: '🃏',
    gen(r) {
      const t = ez.pick(r, [...Array(8).keys()], 5)
      let st
      do {
        st = ez.S(r, t)
      } while (st.join() === t.join())
      return { t, st }
    },
    init: (d) => ({ c: d.st.slice() }),
    in: (d, g) =>
      coP(
        '탁자에 카드 다섯 장이 놓여 있어요. 옆에 있는 카드끼리만 자리를 바꿀 수 있어요. 정해진 순서로 놓으세요.',
      ) +
      `<div class="coswap">${g.c.map((s, i) => `<span class="cocard">${CO_SYM[s]}<small>${CO_SYMN[s]}</small></span>${i < 4 ? coB('sw', i, '⇄', 'btn mini') : ''}`).join('')}</div>` +
      coChk,
    out: (d) =>
      coP('카드를 놓아야 할 순서예요 (왼쪽부터).') +
      `<div class="coswap">${d.t.map((s) => `<span class="cocard">${CO_SYM[s]}<small>${CO_SYMN[s]}</small></span>`).join('')}</div>`,
    act(d, g, a, v) {
      if (a === 'sw') {
        ;[g.c[v], g.c[v + 1]] = [g.c[v + 1], g.c[v]]
        return
      }
      if (a !== 'chk') return
      return g.c.join() === d.t.join()
        ? 'ok'
        : 'bad:카드가 제자리로 돌아가지 않았어요. 순서가 달라요'
    },
  },
  /* 38 */ {
    id: 'flame',
    nm: '화로 불 세기',
    ic: '🔥',
    gen: (r) => ({
      T: ez.I(r, 1, 20),
      fc: ez.S(r, [0, 1, 2, 3, 4]),
      col: ez.pick(r, [0, 1, 2, 3, 4, 5], 5),
    }),
    init: () => ({ v: 10, seen: -1 }),
    in: (d, g) =>
      coP(
        '화로에 물약 냄비가 올려져 있어요. 불 세기(1~20)를 정하고 「불 지피기」를 누르면 불꽃 색이 바뀌어요. 딱 맞는 세기에서 「물약 완성」을 누르세요.',
      ) +
      `<div class="coaltar"><div class="num" style="font-size:32px">불 세기 ${g.v}</div>${g.seen >= 0 ? `<div>지난번(${g.seen})에 본 불꽃: ${coDot(CO_COL[d.col[d.fc[coFlameCat(g.seen, d.T)]]].c)} <b>${CO_COL[d.col[d.fc[coFlameCat(g.seen, d.T)]]].nm}</b> 불꽃</div>` : `<small class="muted">아직 불을 지피지 않았어요</small>`}</div>
    <div class="cobtns" style="justify-content:center">${coB('dn', 5, '−5', 'btn mini')}${coB('dn', 1, '−1')}${coB('up', 1, '+1')}${coB('up', 5, '+5', 'btn mini')}</div><div class="row" style="gap:6px">${coB('try', 0, '🔥 불 지피기')}${coB('brew', 0, '물약 완성', 'btn primary')}</div>`,
    out: (d) =>
      coP(
        '불꽃 색으로 불 세기가 맞는지 알 수 있어요. 친구가 불꽃 색을 말해 주면 어떻게 하라고 알려 주세요. (불 지피기는 몇 번을 해도 괜찮지만, 틀린 세기로 「물약 완성」을 누르면 실수예요.)',
      ) +
      coTb(
        ['불꽃 색', '뜻'],
        [0, 1, 2, 3, 4]
          .map((c) => [
            `${coDot(CO_COL[d.col[d.fc[c]]].c)} ${CO_COL[d.col[d.fc[c]]].nm}`,
            CO_FLAME[c],
          ])
          .sort((a, b) => a[0].localeCompare(b[0])),
      ),
    act(d, g, a, v) {
      if (a === 'up' || a === 'dn') {
        g.v = Math.max(1, Math.min(20, g.v + (a === 'up' ? v : -v)))
        return
      }
      if (a === 'try') {
        g.seen = g.v
        return
      }
      if (a !== 'brew') return
      return g.v === d.T ? 'ok' : 'bad:물약이 부글부글 넘쳤어요'
    },
  },
  /* 39 */ {
    id: 'together',
    nm: '동시에 돌리는 열쇠',
    ic: '🗝️',
    gen(r) {
      const doors = ez.pick(r, [...Array(8).keys()], 4)
      return {
        doors,
        key: doors.map(() => ez.I(r, 0, 2)),
        dr: ez.I(r, 0, 3),
        kc: ez.pick(r, [0, 1, 2, 3, 4], 3),
      }
    },
    init: () => ({ at: 0, pp: 0 }),
    in: (d, g) =>
      coP(
        `문에 ${CO_SYM[d.doors[d.dr]]} 문양이 있고, 열쇠 구멍이 <b>안과 밖에 하나씩</b> 있어요. 맞는 열쇠를 골라, 밖의 친구와 <b>동시에</b> 돌려야 해요. (2.5초 안)`,
      ) +
      `<div class="cobtns">${[0, 1, 2].map((i) => coB('turn', i, `🗝️ ${coDot(CO_COL[d.kc[i]].c, CO_COL[d.kc[i]].nm)} 열쇠`, 'btn cobig')).join('')}</div><div class="muted" style="font-size:12px">「하나, 둘, 셋!」 하고 같이 눌러 보세요.</div>`,
    out: (d) =>
      coP(
        '문양에 맞는 열쇠 색을 알려 주고, <b>친구와 동시에</b> 아래 버튼을 눌러 바깥 열쇠를 돌려 주세요. (2.5초 안)',
      ) +
      coTb(
        ['문양', '방 안 열쇠'],
        d.doors.map((s, i) => [
          `${CO_SYM[s]} ${CO_SYMN[s]}`,
          `${coDot(CO_COL[d.kc[d.key[i]]].c)} ${CO_COL[d.kc[d.key[i]]].nm} 열쇠`,
        ]),
      ) +
      `<button class="btn primary" data-co="pulse">🗝️ 바깥 열쇠 돌리기</button>`,
    act(d, g, a, v) {
      const now = Date.now()
      if (a === 'turn') {
        if (v !== d.key[d.dr]) return 'bad:열쇠가 구멍에 맞지 않아요'
        g.at = now
        return now - (g.pp || 0) < 2500
          ? 'ok'
          : 'msg:🗝️ 안쪽 열쇠를 돌렸어요. 바깥 열쇠도 함께 돌려야 해요!'
      }
      if (a === 'pulse') {
        g.pp = now
        return now - (g.at || 0) < 2500
          ? 'ok'
          : 'msg:🗝️ 바깥 열쇠가 돌아갔어요. 안쪽 열쇠도 함께 돌려야 해요!'
      }
    },
  },
  /* 40 */ {
    id: 'piano',
    nm: '숨은 건반',
    ic: '🎹',
    gen(r) {
      const sym = ez.pick(r, [...Array(8).keys()], 7),
        song = Array.from({ length: 5 }, () => ez.I(r, 0, 6))
      return { sym, song, pos: ez.S(r, [0, 1, 2, 3, 4, 5, 6]) }
    },
    init: () => ({ inp: [] }),
    in: (d, g) =>
      coP(
        '낡은 피아노 건반에 음 이름 대신 문양이 그려져 있어요. 악보대로 다섯 음을 쳐야 해요.',
      ) +
      `<div class="copiano">${d.pos.map((n) => coB('key', n, `${CO_SYM[d.sym[n]]}`, 'cokey')).join('')}</div>` +
      coSeq(g, 5),
    out: (d) =>
      coP(
        '악보와 건반 해설서예요. 악보의 음을 문양으로 바꿔 차례로 알려 주세요.',
      ) +
      `<div class="coaltar"><b style="font-size:18px">🎼 ${d.song.map((n) => CO_NOTE[n]).join(' ')}</b></div>` +
      coTb(
        ['음', '건반 문양'],
        CO_NOTE.map((nm, n) => [
          nm,
          `${CO_SYM[d.sym[n]]} ${CO_SYMN[d.sym[n]]}`,
        ]),
      ),
    act(d, g, a, v) {
      if (a !== 'key') return
      return coSeqAct(g, v, d.song, '음이 틀렸어요.')
    },
  },
)
CO_GATES.slice(30).forEach((G) => {
  CO_GATE[G.id] = G
})

// 방 코드로 관문 5개를 뽑고 문제를 만든다
// 문제 생성 방식의 판 번호: 관문을 더하거나 문제 만드는 법을 바꾸면 올린다.
// 두 학생의 판 번호가 다르면 같은 방 코드라도 서로 다른 문제가 나오므로, 방 문서에 cg를 남겨 비교한다.
const CO_GEN = 3
function coVerIssue() {
  const mine = CO_GEN,
    o = coOthers().filter((d) => !d.left && Date.now() - (d.at || 0) < CO_GONE)
  const bad = o.find((d) => (d.cg || 0) !== mine)
  if (!bad) return null
  return (bad.cg || 0) < mine
    ? { who: 'friend', name: bad.name || '친구' }
    : { who: 'me', name: bad.name || '친구' }
}
function coGen(code) {
  const ids = ez
    .S(
      seeded('ESCO:' + code),
      CO_GATES.map((G) => G.id),
    )
    .slice(0, CO_STAGES)
  return {
    ids,
    d: ids.map((id) => CO_GATE[id].gen(seeded(`ESCO:${code}:${id}`))),
  }
}
function coData() {
  if (!escox.code) return null
  if (!escox.gen || escox.gen.code !== escox.code)
    escox.gen = { code: escox.code, d: coGen(escox.code) }
  return escox.gen.d
}
function coGateOf(k) {
  const D = coData()
  return D && k < CO_STAGES ? CO_GATE[D.ids[k]] : null
}
function coGateInit(k) {
  const D = coData(),
    G = coGateOf(k)
  return G && G.init ? G.init(D.d[k]) : {}
}
function coStageNm(k) {
  const G = coGateOf(k)
  return G ? G.nm : ''
}

/* ----- 방 만들기·들어가기·나가기 ----- */
async function coCreate(role) {
  if (!online.db || !online.uid || !me) return
  const code = coCode()
  me.esco = { code, role, at: Date.now() }
  escox.code = code
  escox.docs = {}
  await coWrite(
    {
      n: 0,
      role,
      host: true,
      name: me.name,
      house: me.house,
      at: Date.now(),
      joinAt: Date.now(),
      msgs: [],
      left: false,
      st:
        role === 'in'
          ? { stage: 0, mis: 0, lk: 0, g: coGateInit(0), t0: 0 }
          : null,
    },
    true,
  )
  coWatch()
  save()
  escx.open = 'coop'
  render()
}
async function coJoin() {
  const el = document.getElementById('co-code'),
    code = String(el ? el.value : '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
  if (code.length !== 6) {
    toast('방 코드 6자리를 넣어 주세요.')
    return
  }
  try {
    const qs = await online.db.collection(`festivals/ESCO-${code}/c`).get(),
      list = qs.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(
          (d) =>
            !d.left &&
            Date.now() - (d.at || 0) < CO_GONE &&
            d.id !== online.uid,
        )
    if (!list.length) {
      toast('그 코드의 방이 없거나, 방에 있던 친구가 떠났어요.')
      return
    }
    if (list.length >= 2) {
      toast('이미 두 명이 들어가 있는 방이에요.')
      return
    }
    const ov = list.find((d) => (d.cg || 0) !== CO_GEN)
    if (ov) {
      toast(
        (ov.cg || 0) < CO_GEN
          ? `${ov.name || '친구'}의 게임이 옛 버전이라 문제가 다르게 나와요. 친구에게 새로고침한 뒤 새 방을 만들어 달라고 해 주세요.`
          : '내 게임이 옛 버전이라 문제가 다르게 나와요. 새로고침한 뒤 다시 들어가 주세요.',
      )
      return
    }
    const role = list[0].role === 'in' ? 'out' : 'in',
      prevIn = qs.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((d) => d.role === 'in' && d.st && !d.st.done)
        .sort((a, b) => (b.at || 0) - (a.at || 0))[0]
    me.esco = { code, role, at: Date.now() }
    escox.code = code
    escox.docs = {}
    list.forEach((d) => {
      escox.docs[d.id] = d
    })
    await coWrite(
      {
        n: 0,
        role,
        host: false,
        name: me.name,
        house: me.house,
        at: Date.now(),
        joinAt: Date.now(),
        msgs: [],
        left: false,
        st:
          role === 'in'
            ? prevIn
              ? { ...JSON.parse(JSON.stringify(prevIn.st)), lk: 0 }
              : { stage: 0, mis: 0, lk: 0, g: coGateInit(0), t0: 0 }
            : null,
      },
      true,
    )
    coWatch()
    save()
    escx.open = 'coop'
    render()
    toast(
      `👥 ${list[0].name || '친구'}의 방에 들어왔어요. 나는 방 ${role === 'in' ? '안' : '밖'}이에요.`,
    )
  } catch (e) {
    toast('방에 들어가지 못했어요. 잠시 뒤에 다시 해 주세요.')
  }
}
function coLeave() {
  if (escox.code && online.uid) coClose(escox.code, (coMine() || {}).n || 0)
  if (escox.unsub) {
    escox.unsub()
    escox.unsub = null
  }
  me.esco = null
  escox.code = null
  escox.docs = {}
  escx.open = null
  save()
  render()
}
function coWatch() {
  if (!online.db || !escox.code) return
  if (escox.unsub && escox.watching === escox.code) return
  if (escox.unsub) escox.unsub()
  escox.watching = escox.code
  escox.unsub = online.db
    .collection(`festivals/ESCO-${escox.code}/c`)
    .onSnapshot(
      (qs) => {
        qs.docs.forEach((d) => {
          if (!d.exists) return
          const v = d.data(),
            loc = escox.docs[d.id]
          if (d.id === online.uid && loc && (loc.at || 0) > (v.at || 0)) return // 아직 서버에 안 간 내 최신 상태(0.25초 모아 쓰기)를 옛 사본이 덮지 않게
          escox.docs[d.id] = v
        })
        if (coReplaced()) return
        coPulseCheck()
        coCheckDone()
        if (tab === 'escape' && escx.open === 'coop' && !battle) render()
      },
      (e) => console.warn('협동 방을 불러오지 못했어요:', e && e.code),
    )
}
// 방에서 나가기: 남은 친구가 없으면(모두 나갔거나 3시간 넘게 신호 없음) 방 문서를 모두 지운다. 친구가 남아 있으면 「나감」 표시만 남긴다.
async function coClose(code, n) {
  const db = online.db,
    uid = online.uid
  if (!db || !uid) return
  try {
    const qs = await db.collection(`festivals/ESCO-${code}/c`).get(),
      now = Date.now()
    const others = qs.docs
      .filter((d) => d.exists && d.id !== uid)
      .map((d) => ({ id: d.id, ...d.data() }))
    const last = others.every((d) => d.left || now - (d.at || 0) > CO_ALIVE)
    if (!last) {
      await coRef(code, uid).set({ left: true, at: now, n }, { merge: true })
      return
    }
    for (const d of others)
      await coRef(code, d.id)
        .delete()
        .catch((e) => console.warn('협동 방 정리 실패:', e && e.code)) // 친구 문서 먼저 (내 문서가 있어야 지울 수 있다)
    await coRef(code, uid).delete()
  } catch (e) {
    console.warn('협동 방을 닫지 못했어요:', e && e.code)
    coRef(code, uid)
      .set({ left: true, at: Date.now(), n }, { merge: true })
      .catch(() => {})
  }
}
function coResume() {
  if (me && me.esco && me.esco.code && !escox.code) {
    if (Date.now() - (me.esco.at || 0) > CO_ALIVE) {
      coClose(me.esco.code, 0)
      me.esco = null
      return
    }
    escox.code = me.esco.code
    coWatch()
    coBeat()
  }
}
// 「동시에 돌리는 열쇠」: 방 밖 학생이 바깥 열쇠를 돌리면 자기 문서에 pulse 시각을 남기고, 방 안 학생 기기가 받는 순간을 기준으로 판정한다 (기기 시계 차이 무시)
function coPulse() {
  if (coRole() !== 'out' || !escox.code || !online.uid) return
  const now = Date.now(),
    mine = coMine() || {}
  mine.pulse = now
  coRef(escox.code, online.uid)
    .set({ pulse: now, at: now, n: mine.n || 0 }, { merge: true })
    .catch(() => {})
  playSound('task')
  toast('🗝️ 바깥 열쇠를 돌렸어요!')
}
function coPulseCheck() {
  if (coRole() !== 'in') return
  const p = coPartner()
  if (!p) return
  if (escox.pulseSeen === undefined) {
    escox.pulseSeen = p.pulse || 0
    return
  }
  if (p.pulse && p.pulse !== escox.pulseSeen) {
    escox.pulseSeen = p.pulse
    coAct('pulse')
  }
}
// 「여기 있어요」 신호 (창이 열려 있는 동안 1분마다)
function coBeat() {
  if (!escox.code || !online.uid || !me || !me.esco) return
  const mine = coMine()
  if (mine && mine.left) return
  me.esco.at = Date.now()
  if (mine) mine.at = Date.now()
  coRef(escox.code, online.uid)
    .set({ at: Date.now(), n: (mine && mine.n) || 0 }, { merge: true })
    .catch(() => {})
}
setInterval(() => {
  if (!document.hidden) coBeat()
}, CO_BEAT)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && escox.code) {
    coBeat()
    if (tab === 'escape' && escx.open === 'coop' && !battle) render()
  }
})
// 내 문서 쓰기 (자주 바뀌는 미로 이동은 0.25초 모아서)
function coWrite(patch, now) {
  const mine = (escox.docs[online.uid] = {
    ...(escox.docs[online.uid] || {}),
    ...patch,
    cg: CO_GEN,
    at: Date.now(),
  })
  mine.n = Math.min(5000, (mine.st && mine.st.stage) || mine.n || 0)
  const go = () =>
    coRef(escox.code, online.uid)
      .set(escox.docs[online.uid])
      .catch((e) => console.warn('협동 방 저장 실패:', e && e.code))
  clearTimeout(escox.wTimer)
  if (now) return go()
  escox.wTimer = setTimeout(go, 250)
  return Promise.resolve()
}
function coSay() {
  const el = document.getElementById('co-msg'),
    t = String(el ? el.value : '')
      .trim()
      .slice(0, 120)
  if (!t || !escox.code) return
  const mine = coMine() || {},
    msgs = (mine.msgs || []).concat({ t, at: Date.now() }).slice(-CO_MSG)
  escox.draft = ''
  escox.chat.bottom = true
  coWrite({ msgs }, true)
  render()
  setTimeout(() => {
    const b = document.getElementById('co-chat')
    if (b) b.scrollTop = b.scrollHeight
    const i = document.getElementById('co-msg')
    if (i) i.focus()
  }, 30)
}

/* ----- 「안」 학생의 행동 ----- */
function coAct(a, v) {
  if (coRole() !== 'in' || !escox.code) return
  const D = coData(),
    mine = coMine()
  if (!mine || !mine.st) return
  const st = JSON.parse(JSON.stringify(mine.st))
  if (st.done || st.lk > Date.now()) return
  const G = coGateOf(st.stage)
  if (!G) return
  const d = D.d[st.stage]
  if (a === 'pulse' && G.id !== 'together') return
  if (!st.g || !Object.keys(st.g).length) st.g = coGateInit(st.stage)
  if (a === 'sub') {
    const el = document.getElementById('co-in')
    v = el ? el.value : ''
    if (!String(v).trim()) return
  }
  if (!st.t0 && coPartner()) st.t0 = Date.now()
  const res = G.act(d, st.g, a, v, { mis: st.mis || 0 })
  if (res === 'ok') {
    st.stage++
    if (st.stage >= CO_STAGES) {
      st.done = true
      st.doneAt = Date.now()
    } else st.g = coGateInit(st.stage)
    playSound('task')
    coSys(
      `✦ 관문 ${st.stage} 「${G.nm}」을(를) 풀었어요!${st.done ? ' 서고를 빠져나왔어요!' : ` 다음은 「${coStageNm(st.stage)}」예요.`}`,
    )
    const el = document.getElementById('co-in')
    if (el) el.value = ''
    escox.ansDraft = ''
  } else if (typeof res === 'string' && res.startsWith('bad:')) {
    st.mis = (st.mis || 0) + 1
    let m = `✗ ${res.slice(4)} (실수 ${st.mis}번)`
    if (st.mis % 3 === 0) {
      st.lk = Date.now() + CO_LOCK
      m += ' · 봉인이 요동쳐 30초 동안 손을 댈 수 없어요'
    }
    coSys(m)
  } else if (typeof res === 'string' && res.startsWith('msg:'))
    coSys(res.slice(4))
  const quiet =
    res === undefined &&
    [
      'mv',
      'tog',
      'rot',
      'drop',
      'clr',
      'step',
      'rr',
      'll',
      'flip',
      'reset',
      'sw',
      'up',
      'dn',
    ].includes(a)
  coWrite({ st }, !quiet)
  render()
}
function coSys(t) {
  const mine = coMine() || {}
  mine.msgs = (mine.msgs || [])
    .concat({ t, at: Date.now(), sys: 1 })
    .slice(-CO_MSG)
}
// 끝났는지 확인하고 보상 (두 학생 모두 각자 한 번)
function coCheckDone() {
  const st = coSt()
  if (!st.done || !escox.code || escox.rewarded[escox.code]) return
  me.escoDone = me.escoDone || []
  if (me.escoDone.includes(escox.code)) {
    escox.rewarded[escox.code] = 1
    return
  }
  escox.rewarded[escox.code] = 1
  me.escoDone = me.escoDone.concat(escox.code).slice(-30)
  bump('escoClear')
  coRecord(st)
  const day = escDayNo(),
    first = !cnt('escoRw')
  if (me.escoDay !== day) {
    me.escoDay = day
    const rw = first
      ? { gold: 1000, dust: 10, exp: 300 }
      : { gold: 300, dust: 3, exp: 150 }
    giveRw(rw)
    bump('escoRw')
    setTimeout(() => toast(`👥 함께 서고를 빠져나왔어요! ${rwText(rw)}`), 200)
    pushLog(`협동 서고 탈출 (${rwText(rw)})`)
  } else {
    setTimeout(
      () =>
        toast('👥 함께 서고를 빠져나왔어요! (협동 보상은 하루에 한 번이에요)'),
      200,
    )
    pushLog('협동 서고 탈출')
  }
  save()
}

/* ----- 주간 순위 (festivals/ESCORANK-<주>/c/<uid>) ----- */
// 점수 = 걸린 시간(초) + 실수 1번당 30초. 낮을수록 위. 한 주 동안 가장 좋은 기록 하나만 남는다.
// 두 학생이 각자 기록을 올리고, 같은 방(코드)의 기록은 한 줄로 합쳐 보여 준다.
const CO_MIS_SEC = 30,
  CO_RANK_MAX = 3 * 3600 // 방이 살아 있는 3시간 안이면 모두 인정
const corank = { w: '', list: [], unsub: null, prev: null, prevW: '' }
const CO_TOP_DUST = [30, 20, 10] // 지난주 1·2·3위 짝 (두 학생 모두) 별가루 + 순위별 칭호
const CO_TOP_TITLE = [
  '서고의 전설급 단짝',
  '눈이 되어 준 목소리',
  '어둠 속 맞잡은 손',
]
function coScore(r) {
  return (r.t || 0) + CO_MIS_SEC * (r.mis || 0)
}
// 기록은 「짝마다」 따로 남긴다: 내 문서 pairs[친구 uid] = { t, mis, code, pn } (그 친구와 낸 이번 주 최고 기록)
// 예전처럼 학생마다 최고 기록 하나만 남기면, 다른 친구와 더 좋은 기록이 있을 때 새 짝의 기록이 순위표에서 사라졌다.
const coRec = (r) => ({
  t: r.t,
  mis: r.mis || 0,
  code: r.code || '',
  pn: r.pn || '친구',
})
const coPk = (pid, code) => pid || `?${code}` // 친구 uid를 모를 때는 방 코드로 구분
function coPairsOf(d) {
  if (!d) return {}
  if (d.pairs && typeof d.pairs === 'object') return d.pairs
  return d.t > 0 ? { [coPk(d.pid, d.code)]: coRec(d) } : {}
}
// 두 기록 묶음을 합친다 (짝마다 더 좋은 쪽)
function coPairsMerge(a, b) {
  const o = { ...(a || {}) }
  Object.entries(b || {}).forEach(([k, r]) => {
    if (r && r.t > 0 && (!o[k] || coScore(r) < coScore(o[k]))) o[k] = coRec(r)
  })
  return o
}
function coPairsBest(P) {
  return (
    Object.values(P || {})
      .filter((r) => r && r.t > 0)
      .sort((a, b) => coScore(a) - coScore(b))[0] || null
  )
}
function coRecord(st) {
  const others = coOthers(),
    p = others.find((d) => d.role !== coRole()) || others[0] || {}
  // 시작 시각이 비어 있으면(첫 손댐을 놓친 경우) 두 학생 중 늦게 들어온 시각부터 잰다
  const t0 = st.t0 || Math.max((coMine() || {}).joinAt || 0, p.joinAt || 0)
  if (!t0 || !st.doneAt) {
    escox.recMsg =
      '⚠️ 걸린 시간을 알 수 없어서 이번 기록은 순위에 오르지 못했어요.'
    return
  }
  const t = Math.round((st.doneAt - t0) / 1000)
  if (t < 20 || t > CO_RANK_MAX) {
    escox.recMsg = `⚠️ 걸린 시간(${escFmt(Math.max(0, t) * 1000)})이 순위 기준(20초~3시간) 밖이라 순위에 오르지 못했어요.`
    return
  }
  const w = seasonId(st.doneAt),
    rec = { t, mis: st.mis || 0, code: escox.code, pn: p.name || '친구' },
    key = coPk(p.id, escox.code)
  const W = (me.escoWeek =
    me.escoWeek && me.escoWeek.w === w ? me.escoWeek : { w, n: 0 })
  W.pairs = coPairsMerge(
    coPairsOf(
      W.pairs ? { pairs: W.pairs } : W.best ? { ...W.best, t: W.best.t } : null,
    ),
    corank.w === w
      ? coPairsOf(corank.list.find((x) => x.id === online.uid))
      : {},
  )
  const prev = W.pairs[key],
    better = !prev || coScore(rec) < coScore(prev)
  if (better) W.pairs[key] = rec
  W.n = (W.n || 0) + 1
  W.best = coPairsBest(W.pairs)
  escox.recMsg = better
    ? `🏆 ${w === seasonId(Date.now()) ? '이번 주' : '지난주'} 순위표에 기록했어요.`
    : `🏆 순위표에는 ${esc(rec.pn)}와(과) 함께 낸 이번 주 더 좋은 기록(${escFmt(prev.t * 1000)} · 실수 ${prev.mis}번)이 남아 있어요.`
  coRankPush(W)
  if (better)
    setTimeout(
      () =>
        toast(
          `🏆 ${rec.pn}와(과) 이번 주 최고 기록! ${escFmt(t * 1000)} · 실수 ${rec.mis}번`,
        ),
      1200,
    )
}
function coRankPush(W) {
  if (!online.db || !online.uid || !W || !W.pairs) return
  corank.pushAt = Date.now()
  // 다른 기기(또는 다른 창)에서 올린 기록과 합쳐서 올린다 (짝마다 더 좋은 쪽)
  const ref = online.db.doc(`festivals/ESCORANK-${W.w}/c/${online.uid}`)
  Promise.resolve()
    .then(() => ref.get())
    .then((sn) => {
      const cur = sn && sn.exists ? sn.data() : null,
        pairs = coPairsMerge(W.pairs, coPairsOf(cur)),
        n = Math.min(5000, Math.max(W.n || 1, (cur && cur.n) || 0)),
        best = coPairsBest(pairs)
      W.pairs = pairs
      W.n = n
      W.best = best
      const pid = Object.keys(pairs).find((k) => pairs[k] === best) || ''
      return ref.set({
        n,
        ...best,
        pid: pid.startsWith('?') ? '' : pid,
        pairs,
        name: me.name,
        house: me.house || '',
        at: Date.now(),
      })
    })
    .then(() => {
      corank.err = ''
    })
    .catch((e) => {
      corank.err = (e && e.code) || '오류'
      escox.recMsg = `⚠️ 순위표에 올리지 못했어요 (${corank.err}). 잠시 뒤 다시 올려 볼게요.`
      toast(`🏆 협동 서고 기록을 순위표에 올리지 못했어요. (${corank.err})`)
    })
}
// 내 이번 주 기록이 순위표에 없거나 더 나쁜 기록으로 올라가 있으면 다시 올린다 · 서버 쪽이 더 좋으면 그걸로 맞춘다
function coRankSync() {
  if (!me || !online.uid || !corank.w) return
  const srv = corank.list.find((x) => x.id === online.uid),
    sp = coPairsOf(srv)
  if (!me.escoWeek || me.escoWeek.w !== corank.w) {
    if (srv && Object.keys(sp).length)
      me.escoWeek = {
        w: corank.w,
        n: srv.n || 1,
        pairs: sp,
        best: coPairsBest(sp),
      }
    return
  }
  const W = me.escoWeek
  if (!W.pairs) W.pairs = coPairsOf(W.best ? { ...W.best } : null)
  W.pairs = coPairsMerge(W.pairs, sp)
  W.best = coPairsBest(W.pairs)
  W.n = Math.max(W.n || 0, (srv && srv.n) || 0)
  const need = Object.entries(W.pairs).some(
    ([k, r]) => !sp[k] || coScore(r) < coScore(sp[k]),
  )
  if (!need || Date.now() - (corank.pushAt || 0) < 30000) return
  coRankPush(W)
}
setInterval(() => {
  if (corank.err) coRankSync()
}, 60000)
function coRankWatch() {
  const db = online.db
  if (!db) return
  const w = seasonId(Date.now())
  if (corank.unsub && corank.w === w) return
  if (corank.unsub) corank.unsub()
  corank.w = w
  corank.list = []
  corank.unsub = db.collection(`festivals/ESCORANK-${w}/c`).onSnapshot(
    (qs) => {
      corank.list = qs.docs
        .filter((d) => d.exists)
        .map((d) => ({ id: d.id, ...d.data() }))
      coRankSync()
      if (tab === 'escape' && (!escx.open || escx.open === 'coop') && !battle)
        render()
    },
    (e) => console.warn('협동 서고 순위를 불러오지 못했어요:', e && e.code),
  )
}
// 지난주 순위 (보상 확인용) 한 번만 불러오기
function coPrevLoad() {
  const pw = prevSeason()
  if (!online.db || corank.prevW === pw) return
  corank.prevW = pw
  Promise.resolve()
    .then(() => online.db.collection(`festivals/ESCORANK-${pw}/c`).get())
    .then((qs) => {
      corank.prev = qs.docs
        .filter((d) => d.exists)
        .map((d) => ({ id: d.id, ...d.data() }))
      if (tab === 'escape' && (!escx.open || escx.open === 'coop') && !battle)
        render()
    })
    .catch(() => {
      corank.prev = []
    })
}
function coPrizeInfo() {
  if (!corank.prev || !online.uid) return null
  const pw = prevSeason()
  if (me.escoPrize === pw) return null
  const rank =
    coRankRows(corank.prev)
      .slice(0, 3)
      .findIndex((r) => r.ids.includes(online.uid)) + 1
  return rank ? { pw, rank, dust: CO_TOP_DUST[rank - 1] } : null
}
function coClaimPrize() {
  const c = coPrizeInfo()
  if (!c) return
  me.escoPrize = c.pw
  giveRw({ dust: c.dust })
  bump('escoTop' + c.rank)
  pushLog(`협동 서고 지난주 ${c.rank}위 보상 (별가루 ${c.dust})`)
  save()
  render()
  toast(
    `💞 협동 서고 지난주 ${c.rank}위! 별가루 ${c.dust} · 칭호 「${CO_TOP_TITLE[c.rank - 1]}」`,
  )
}
// 같은 방 기록은 한 줄로 (두 학생 이름을 함께)
function coRankRows(src) {
  const list = src || corank.list,
    nameOf = {},
    by = {}
  list.forEach((r) => {
    nameOf[r.id] = r.name || '학생'
  })
  list.forEach((r) =>
    Object.entries(coPairsOf(r)).forEach(([pk, x]) => {
      if (!(x && x.t > 0)) return
      const real = !pk.startsWith('?'),
        key = real ? [r.id, pk].sort().join('|') : `${r.id}|${pk}`,
        o = by[key]
      const row = {
        key,
        code: x.code,
        t: x.t,
        mis: x.mis || 0,
        ids: real ? [r.id, pk] : [r.id],
        names: [nameOf[r.id], real && nameOf[pk] ? nameOf[pk] : x.pn || '친구'],
      }
      if (!o || coScore(row) < coScore(o)) by[key] = row
    }),
  )
  return Object.values(by).sort((a, b) => coScore(a) - coScore(b) || a.t - b.t)
}
function coRankPanel() {
  coRankWatch()
  coPrevLoad()
  const prize = coPrizeInfo(),
    last3 = corank.prev ? coRankRows(corank.prev).slice(0, 3) : []
  const pv = corank.view === 'prev',
    rows = pv ? coRankRows(corank.prev || []) : coRankRows(),
    top = rows
      .slice(0, 10)
      .map((r, i) => ({ ...r, rk: i + 1 }))
      .concat(
        rows
          .map((r, i) => ({ ...r, rk: i + 1 }))
          .slice(10)
          .filter((r) => r.ids.includes(online.uid)),
      ),
    myI = rows.findIndex((r) => r.ids.includes(online.uid)),
    W =
      !pv && me.escoWeek && me.escoWeek.w === seasonId(Date.now())
        ? me.escoWeek
        : null
  const pr = seasonRange(),
    fmt = (t) => {
      const k = new Date(t + KST)
      return `${k.getUTCMonth() + 1}/${k.getUTCDate()}`
    },
    prevLabel = `${fmt(pr.start - WEEK)} ~ ${fmt(pr.start - 1000)}`
  return `<div class="panel stack"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span class="label">🏆 협동 서고 순위 · ${pv ? '지난주' : '이번 주'} <span class="muted" style="letter-spacing:0;text-transform:none">${pv ? prevLabel : pr.label}</span></span>
      <span class="row" style="gap:4px"><button class="btn mini${pv ? '' : ' on'}" data-co="rk-cur">이번 주</button><button class="btn mini${pv ? ' on' : ''}" data-co="rk-prev">지난주</button></span></div>
    ${prize ? `<div class="row coprize" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:13.5px">💞 지난주 <b>${prize.rank}위</b> 짝이에요! 별가루 ${prize.dust} · 칭호 「${CO_TOP_TITLE[prize.rank - 1]}」</span><button class="btn primary mini" data-co="prize">보상 받기</button></div>` : ''}
    <div class="muted" style="font-size:12px">주간 순위 보상 (다음 주에 두 학생 모두): ${CO_TOP_TITLE.map((t, i) => `${i + 1}위 별가루 ${CO_TOP_DUST[i]} · 「${t}」`).join(' / ')}</div>
    <div class="muted" style="font-size:12px">점수 = 걸린 시간 + 실수 1번당 ${CO_MIS_SEC}초. 시간은 두 학생이 모두 들어온 뒤 방 안 학생이 처음 손댄 순간부터 재요. 같은 짝은 한 주 동안 가장 좋은 기록만 남고, 다른 친구와 낸 기록은 따로 올라가요.</div>
    ${
      top.length
        ? `<div class="stack" style="gap:4px">${top.map((r, i) => `${i === 10 ? `<div class="muted" style="text-align:center;font-size:12px">⋯</div>` : ''}<div class="row" style="justify-content:space-between;align-items:center;font-size:13.5px;gap:8px${r.ids.includes(online.uid) ? ';color:var(--brass)' : ''}"><span class="row" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"><span class="num muted" style="width:22px">${r.rk}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.names.map(esc).join(' & ')}</span></span><span class="num" style="white-space:nowrap">⏱ ${escFmt(r.t * 1000)} · ✗ ${r.mis}</span></div>`).join('')}</div>`
        : `<div class="muted" style="font-size:13px">${pv ? (corank.prev ? '지난주에는 함께 탈출한 짝이 없었어요.' : '지난주 순위를 불러오는 중이에요…') : '이번 주에는 아직 함께 탈출한 짝이 없어요. 첫 기록의 주인공이 되어 보세요! (순위는 매주 월요일 0시에 새로 시작해요)'}</div>`
    }
    ${W && W.best ? `<div class="muted" style="font-size:12.5px">내 이번 주 최고: <b style="color:var(--vellum)">${escFmt(W.best.t * 1000)} · 실수 ${W.best.mis}번</b> · 함께한 친구 ${esc(W.best.pn)}${W.pairs && Object.keys(W.pairs).length > 1 ? ` (짝 ${Object.keys(W.pairs).length}명과 기록)` : ''}${myI >= 0 ? ` · ${myI + 1}위` : ''} · 이번 주 탈출 ${W.n}번</div>` : ''}
    ${last3.length && !pv ? `<div class="muted" style="font-size:12px">💞 지난주 순위: ${last3.map((r, i) => `${i + 1}위 ${r.names.map(esc).join(' & ')} (${escFmt(r.t * 1000)})`).join(' · ')}</div>` : ''}</div>`
}

/* ----- 화면 ----- */
function coChat() {
  const all = []
  Object.entries(escox.docs).forEach(([id, d]) =>
    ((d && d.msgs) || []).forEach((m) =>
      all.push({ ...m, id, nm: d.name, role: d.role }),
    ),
  )
  all.sort((a, b) => a.at - b.at)
  return `<div class="cochat" id="co-chat">${
    all.length
      ? all
          .slice(-60)
          .map((m) =>
            m.sys
              ? `<div class="cosys">${esc(m.t)}</div>`
              : `<div class="comsg${m.id === online.uid ? ' mine' : ''}"><b>${esc(m.nm || '학생')} <span class="muted">· 방 ${m.role === 'in' ? '안' : '밖'}</span></b>${esc(m.t)}</div>`,
          )
          .join('')
      : `<div class="muted" style="font-size:12.5px">여기서 서로 보이는 것을 말로 설명해요. 화면을 캡처해서 보여 주면 반칙이에요!</div>`
  }</div>
    <div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="co-msg" maxlength="120" placeholder="예: 파란 틀 안에 번개가 있어" value="${esc(escox.draft)}" autocomplete="off" style="flex:1;min-width:0;max-width:none"><button class="btn primary" data-co="say">보내기</button></div>`
}
function coInsideView(D, st) {
  const G = coGateOf(st.stage),
    lk = st.lk > Date.now()
  if (!G) return ''
  const d = D.d[st.stage],
    g = st.g && Object.keys(st.g).length ? st.g : coGateInit(st.stage)
  const lockLine = lk
    ? `<div style="font-size:12.5px;color:var(--hp)">봉인이 요동쳐요. ${Math.ceil((st.lk - Date.now()) / 1000)}초 뒤에 다시 손댈 수 있어요.</div>`
    : ''
  return `<fieldset class="cofs" ${lk ? 'disabled' : ''}>${G.in(d, g, { mis: st.mis || 0 })}</fieldset>${lockLine}`
}
function coOutsideView(D, st) {
  const G = coGateOf(st.stage)
  if (!G) return ''
  const d = D.d[st.stage],
    g = st.g && Object.keys(st.g).length ? st.g : coGateInit(st.stage)
  return `<div class="stack" style="gap:8px">${G.out(d, g, { mis: st.mis || 0 })}</div>`
}
function coRoomView() {
  coResume()
  const d = coData(),
    st = coSt(),
    role = coRole(),
    part = coPartner(),
    mine = coMine(),
    gone = coGonePeer(),
    qm = coQuiet(part)
  const wait = !part,
    vi = coVerIssue()
  const verBox = vi
    ? `<div class="panel stack coalert"><b>⚠️ ${vi.who === 'friend' ? `${esc(vi.name)}의 게임이 옛 버전이에요` : '내 게임이 옛 버전이에요'} — 서로 다른 문제가 보여요</b><span class="muted" style="font-size:12.5px">${vi.who === 'friend' ? `${esc(vi.name)}에게 새로고침하라고 알려 주세요. 새로고침한 뒤에는 둘 다 이 방을 나가고 새 방을 만드는 게 가장 확실해요.` : '아래 버튼으로 새로고침해 주세요. 진행은 저장돼 있어요. 그다음 새 방을 만들어 다시 시작해 주세요.'}</span>${vi.who === 'me' ? `<div><button class="btn primary mini" data-co="reload">새로고침</button></div>` : ''}</div>`
    : ''
  const alert = st.done
    ? ''
    : part && qm
      ? `<div class="panel stack coalert"><b>🔕 ${esc(part.name || '친구')}이(가) ${qm}분째 조용해요</b><span class="muted" style="font-size:12.5px">창을 닫았거나 연결이 끊겼을 수 있어요. 10분이 지나도 돌아오지 않으면 새 친구를 부를 수 있어요.${role === 'in' ? ' 그동안 혼자 풀어 봐도 돼요.' : ''}</span></div>`
      : gone
        ? `<div class="panel stack coalert"><b>🚪 ${esc(gone.name || '친구')}이(가) ${gone.left ? '방을 나갔어요' : '10분 넘게 돌아오지 않았어요'}</b>
      <span class="muted" style="font-size:12.5px">${st.stage ? `지금까지 푼 관문 ${st.stage}개는 그대로 남아 있어요. ` : ''}방 코드 <b class="num" style="color:var(--brass)">${escox.code}</b>를 새 친구에게 알려 주면 이어서 할 수 있어요.${gone.role === 'in' && role === 'out' ? ' 내가 방 안을 이어받으면, 새 친구는 방 밖으로 들어와요.' : ''}</span>
      <div class="row" style="gap:6px;flex-wrap:wrap">${gone.role === 'in' && role === 'out' && gone.st ? `<button class="btn primary" data-co="take">내가 방 안을 이어받기</button>` : ''}<button class="btn mini" data-co="leave">방 닫고 나가기</button></div></div>`
        : ''
  const head = `<div class="panel stack eschero"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:nowrap">
      <div style="min-width:0"><div class="label">👥 협동 서고 · 방 코드 <b class="num" style="letter-spacing:.15em;color:var(--brass)">${escox.code}</b></div><h2 class="ctitle" style="margin:2px 0 0">${role === 'in' ? '🚪 방 안' : '📕 방 밖'}${st.done ? ' · 탈출 성공!' : ` · 관문 ${Math.min(CO_STAGES, st.stage + 1)} / ${CO_STAGES}`}</h2></div>
      <button class="btn mini" data-co="leave">나가기</button></div>
    <div class="coprog">${(d ? d.ids : []).map((id, i) => `<span class="${i < st.stage ? 'done' : i === st.stage && !st.done ? 'now' : ''}">${i + 1}. ${CO_GATE[id].ic} ${i <= st.stage || st.done ? CO_GATE[id].nm : '???'}</span>`).join('')}</div>
    <div class="muted" style="font-size:12.5px">${part ? `함께하는 친구: <b style="color:var(--vellum)">${esc(part.name || '학생')}</b> (방 ${part.role === 'in' ? '안' : '밖'})${qm ? ` · <span style="color:var(--warn)">${qm}분째 조용함</span>` : ` · <span style="color:var(--ok)">접속 중</span>`}` : `친구를 기다리는 중이에요. 방 코드 <b class="num" style="color:var(--brass)">${escox.code}</b>를 알려 주세요. 친구는 서고 탭의 「코드로 들어가기」에 넣으면 돼요.`}${st.mis ? ` · 실수 ${st.mis}번` : ''}</div></div>`
  if (st.done) {
    const t = st.t0 ? escFmt(st.doneAt - st.t0) : ''
    return `<section class="stack">${head}<div class="panel stack escdone"><span class="label">🎉 함께 빠져나왔어요!</span>${escox.recMsg ? `<div style="font-size:13px">${escox.recMsg}</div>` : ''}<p style="margin:0">두 사람의 목소리만으로 다섯 봉인을 모두 풀었어요.${t ? ` 걸린 시간 <b class="num">${t}</b> · 실수 ${st.mis || 0}번` : ''}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-co="leave">서고 지도로</button></div></div>${coRankPanel()}${`<div class="panel stack"><span class="label">💬 방 안 대화</span>${coChat()}</div>`}</section>`
  }
  const body = wait
    ? `${verBox}${alert}<div class="panel"><p class="muted" style="margin:0">친구가 들어오면 ${role === 'in' ? '방 안의 모습' : '설명서'}가 보여요.</p></div>`
    : `${verBox}${alert}<div class="panel stack escpuz"><span class="label">${role === 'in' ? '🔍 눈앞에 보이는 것' : '📕 설명서'} · ${coStageNm(st.stage)}</span>${role === 'in' ? coInsideView(d, st) : coOutsideView(d, st)}</div>`
  return `<section class="stack">${head}${body}<div class="panel stack"><span class="label">💬 방 안 대화</span>${coChat()}</div></section>`
}
function coLobby() {
  coResume()
  const cur = me.esco && escox.code
  return `<div class="panel stack"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">👥 협동 서고 (2인)</span><span class="muted" style="font-size:12px">첫 탈출 금화 1,000 · 별가루 10 · 칭호</span></div>
    <p class="muted" style="margin:0;font-size:13px">한 명은 방 <b style="color:var(--vellum)">안</b>에서 물건을 보고, 한 명은 방 <b style="color:var(--vellum)">밖</b>에서 설명서를 봐요. 서로의 화면은 보이지 않아서, 방 안 대화로 말로만 설명해 봉인 다섯 개를 풀어야 해요. 관문은 40종 가운데 방마다 다섯 개가 나와요.</p>
    ${
      cur
        ? `<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span style="font-size:13px">지금 방 <b class="num" style="color:var(--brass)">${escox.code}</b> (나는 방 ${coRole() === 'in' ? '안' : '밖'})</span><button class="btn primary" data-co="open">협동 방으로</button><button class="btn mini" data-co="leave">방 나가기</button></div>`
        : `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn primary" data-co="new-in">방 만들기 · 내가 안</button><button class="btn" data-co="new-out">방 만들기 · 내가 밖</button></div>
      <div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="co-code" maxlength="6" placeholder="친구에게 받은 방 코드" autocomplete="off" autocapitalize="characters" style="flex:1;min-width:0;max-width:none;text-transform:uppercase"><button class="btn" data-co="join">코드로 들어가기</button></div>`
    }
    <div class="muted" style="font-size:12px">협동 보상은 하루에 한 번이에요 (처음 한 번은 더 크게). 칭호 「함께 빠져나온 자」 · 다섯 번 탈출하면 「척척 맞는 짝꿍」</div></div>`
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-co]')
  if (!b || b.disabled || !me) return
  const k = b.dataset.co,
    i = b.dataset.i != null ? Number(b.dataset.i) : null
  if (k === 'new-in') coCreate('in')
  else if (k === 'new-out') coCreate('out')
  else if (k === 'join') coJoin()
  else if (k === 'open') {
    escx.open = 'coop'
    render()
  } else if (k === 'leave') {
    if (!b.dataset.sure && !coSt().done) {
      b.dataset.sure = '1'
      b.textContent = '정말 나갈까요?'
      return
    }
    coLeave()
  } else if (k === 'say') coSay()
  else if (k === 'take') coTakeOver()
  else if (k === 'pulse') coPulse()
  else if (k === 'reload') {
    Promise.resolve(me && me._dirty ? flushSave() : null)
      .catch(() => {})
      .then(() => location.reload())
  } else if (k === 'rk-cur' || k === 'rk-prev') {
    corank.view = k === 'rk-prev' ? 'prev' : 'cur'
    render()
  } else if (k === 'prize') coClaimPrize()
  else if (k === 'g') {
    if (b.dataset.bi != null) escBellHit(Number(b.dataset.bi))
    coAct(b.dataset.a, i)
  }
})
// 잠김 시간이 끝나면 화면 다시 그리기 · 친구가 오래 조용하면 끊김 표시
setInterval(() => {
  if (tab !== 'escape' || battle || !me || escx.open !== 'coop' || !escox.code)
    return
  const st = coSt(),
    p = coPartner(),
    sig = `${p ? p.id : '-'}:${coQuiet(p)}:${coGonePeer() ? 1 : 0}`
  if (sig !== escox.sig) {
    escox.sig = sig
    render()
    return
  }
  if (!st.lk) return
  if (st.lk > Date.now()) render()
  else if (escox.lkDrawn !== st.lk) {
    escox.lkDrawn = st.lk
    render()
  }
}, 1000)
document.addEventListener('input', (ev) => {
  if (ev.target && ev.target.id === 'co-msg') escox.draft = ev.target.value
  if (ev.target && ev.target.id === 'co-in') escox.ansDraft = ev.target.value
})
// 대화창 스크롤 지키기: 화면을 다시 그려도 보던 자리를 유지하고, 맨 아래를 보고 있었다면 새 말이 오면 계속 맨 아래로
escox.chat = { top: 0, bottom: true, n: -1 }
document.addEventListener(
  'scroll',
  (ev) => {
    const el = ev.target
    if (!el || el.id !== 'co-chat') return
    escox.chat.top = el.scrollTop
    escox.chat.bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24
  },
  true,
)
function coChatKeep() {
  const el = document.getElementById('co-chat')
  if (!el) {
    escox.chat.n = -1
    return
  }
  const n = el.children.length,
    first = escox.chat.n < 0
  if (first || escox.chat.bottom) el.scrollTop = el.scrollHeight
  else el.scrollTop = escox.chat.top
  escox.chat.n = n
  if (first) escox.chat.bottom = true
}
{
  const _renderCo = render
  render = function () {
    const r = _renderCo.apply(this, arguments)
    try {
      coChatKeep()
    } catch (e) {}
    return r
  }
}
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing || !ev.target) return
  if (ev.target.id === 'co-msg') {
    ev.preventDefault()
    coSay()
  } else if (ev.target.id === 'co-in') {
    ev.preventDefault()
    coAct('sub')
  } else if (ev.target.id === 'co-code') {
    ev.preventDefault()
    coJoin()
  }
})

function escView() {
  escWatch(true)
  if (escx.open === 'coop') {
    coResume()
    if (escox.code) return coRoomView()
    escx.open = null
  }
  const R = escx.open && escRoom(escx.open)
  if (R && escRun(R) && escFloorOpen(R.f)) return escRoomView(R)
  escx.open = null
  return escMapView()
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-esc]')
  if (!b || b.disabled || !me) return
  const k = b.dataset.esc,
    i = b.dataset.i != null ? Number(b.dataset.i) : null
  if (k === 'open') escOpen(b.dataset.r)
  else if (k === 'replay') escOpen(b.dataset.r, true)
  else if (k === 'leave') escLeave()
  else if (k === 'obj') escInspect(b.dataset.o)
  else if (k === 'combo') escCombine(i)
  else if (k === 'hint') escHint()
  else if (k === 'magic') escMagic()
  else if (k === 'boss') escBoss()
  else if (k === 'w') escAct(b.dataset.a, i)
  else if (k === 'admstart') escSetStart(false)
  else if (k === 'admstop') escSetStart(true)
})
document.addEventListener('keydown', (ev) => {
  if (
    ev.key === 'Enter' &&
    ev.target &&
    ev.target.id === 'esc-in' &&
    !ev.isComposing
  ) {
    ev.preventDefault()
    escAct('go')
  }
})

/* ---- 칭호 (봉인된 서고) ---- */
TITLES.push(
  {
    id: 'esc_out',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '서고를 빠져나온 자',
    how: '봉인된 서고의 방 35개 모두 탈출하기',
    goal: 35,
    cur: () => cnt('escRoom'),
  },
  {
    id: 'esc_lib',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '봉인 사서',
    how: '봉인된 서고에서 별 90개 모으기',
    goal: 90,
    cur: () => cnt('escStars'),
  },
  {
    id: 'esco1',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '함께 빠져나온 자',
    how: '협동 서고를 친구와 함께 탈출하기',
    goal: 1,
    cur: () => cnt('escoClear'),
  },
  {
    id: 'esco5',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '척척 맞는 짝꿍',
    how: '협동 서고를 5번 탈출하기',
    goal: 5,
    cur: () => cnt('escoClear'),
  },
  {
    id: 'escotop1',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '서고의 전설급 단짝',
    how: '협동 서고 주간 순위 1위 짝 되기',
    goal: 1,
    cur: () => cnt('escoTop1'),
  },
  {
    id: 'escotop2',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '눈이 되어 준 목소리',
    how: '협동 서고 주간 순위 2위 짝 되기',
    goal: 1,
    cur: () => cnt('escoTop2'),
  },
  {
    id: 'escotop3',
    event: true,
    group: '이벤트',
    evName: '봉인된 서고',
    name: '어둠 속 맞잡은 손',
    how: '협동 서고 주간 순위 3위 짝 되기',
    goal: 1,
    cur: () => cnt('escoTop3'),
  },
)
