/* ============ 🧸 소품: 가구 위에 올리는 작은 물건 ============
   - 책상·침대·원탁·수납 상자·옷장·책장 위, 벽 선반에 올린다. 놓인 가구마다 it.top = [{ id, fc }] (자리 순서대로)
   - 얻는 곳: 「가구 제작」(make) · 주말 가구점(price, 주마다 4종 진열)
   - 아늑함은 소품 하나에 +1, 소품 전체로 최대 +10
   - 천 색(DCLOTH)으로 색을 바꿀 수 있다: cloth = 색이 바뀌는 글자
   그림: px = 위에서 아래로 한 줄씩, '.'은 빈칸. 둘레에 자동으로 테두리를 그린다.
   이 파일은 dorm.js보다 먼저 읽힌다 (dorm.js가 DPROPS로 FURN에 소품을 넣는다). */
const DPROP_COZY_MAX = 10
const DPROPS = {
  p_books: {
    name: '책 더미',
    need: { dust: 1 },
    gold: 30,
    cloth: 'a',
    pal: { a: '#c24646', b: '#4688c8', c: '#5aa05a', w: '#f4ead6' },
    px: ['.aaaaa.', '.awwww.', 'bbbbbb.', 'bwwwww.', '.cccccc', '.wwwwwc'],
  },
  p_candle: {
    name: '촛불',
    need: { nectar: 1 },
    gold: 20,
    cloth: 'w',
    pal: { o: '#ff9a3c', y: '#ffe08a', w: '#f6efe0', g: '#d9a82a' },
    px: ['..o..', '..y..', '..w..', '.www.', '.www.', 'ggggg'],
  },
  p_vase: {
    name: '꽃병',
    need: { water: 1 },
    crops: { lily: 1 },
    gold: 30,
    cloth: 'a',
    pal: { r: '#e85a6e', p: '#f2c14e', g: '#4f9a50', a: '#6fa6d8' },
    px: ['r.p.r', '.rpr.', '..g..', '.aaa.', 'aaaaa', '.aaa.'],
  },
  p_teapot: {
    name: '찻주전자',
    need: { water: 1, dust: 1 },
    gold: 40,
    cloth: 'a',
    pal: { a: '#f2f4ff', b: '#d9a82a' },
    px: ['...b....', '.aaaaa..', 'aaaaaaaa', 'aaaaaa.a', '.aaaa...'],
  },
  p_plant: {
    name: '작은 화분',
    need: { moss: 1 },
    crops: { wheat: 1 },
    gold: 20,
    cloth: 'a',
    pal: { g: '#5fbf6a', a: '#c8643c' },
    px: ['g.g.g', '.ggg.', 'ggggg', 'aaaaa', '.aaa.'],
  },
  p_hourglass: {
    name: '모래시계',
    need: { dust: 2 },
    gold: 50,
    cloth: 'g',
    pal: { g: '#a86a44', s: '#f0c050', w: '#cfe8f2' },
    px: ['ggggg', '.wsw.', '..s..', '.wsw.', '.sss.', 'ggggg'],
  },
  p_ink: {
    name: '잉크병과 깃펜',
    need: { dust: 1, water: 1 },
    gold: 30,
    cloth: 'w',
    pal: { w: '#f2f4ff', k: '#2e3a66' },
    px: ['....w', '...ww', '..ww.', '.kw..', 'kkk..', 'kkk..'],
  },
  p_cookie: {
    name: '쿠키 접시',
    crops: { wheat: 2, berry: 1 },
    gold: 10,
    cloth: 'w',
    pal: { c: '#d9a066', d: '#6b3f24', w: '#f4f0e8' },
    px: ['..cdc..', '.cdccc.', 'wwwwwww', '.wwwww.'],
  },
  p_bear: {
    name: '곰 인형',
    price: 200,
    cloth: 'b',
    pal: { b: '#b07a4a', k: '#2b2140', n: '#f0dcc0' },
    px: ['bb.bb', 'bbbbb', 'bkbkb', 'bbnbb', '.bbb.', 'bbbbb', 'bb.bb'],
  },
  p_cat: {
    name: '고양이 인형',
    price: 200,
    cloth: 'c',
    pal: { c: '#c9c4d6', k: '#2b2140', p: '#f2a0b0' },
    px: ['c...c', 'cc.cc', 'ccccc', 'ckckc', 'ccpcc', '.ccc.', 'ccccc'],
  },
  p_orb: {
    name: '수정 구슬',
    price: 300,
    cloth: 'l',
    pal: { l: '#b9a9e8', h: '#ffffff', g: '#d9a82a' },
    px: ['.lll.', 'lhlll', 'lllll', 'lllll', '.lll.', '.ggg.', 'ggggg'],
  },
  p_musicbox: {
    name: '오르골',
    price: 280,
    cloth: 'a',
    pal: { a: '#8e4f5b', y: '#f5c542' },
    px: ['.y.y..', '..y...', 'aaaaaa', 'ayyyya', 'aaaaaa', 'aaaaaa'],
  },
  p_photo: {
    name: '사진 액자',
    price: 150,
    cloth: 'a',
    pal: { a: '#c9a85a', k: '#8fb3dc', w: '#fff4e0' },
    px: ['aaaaa', 'akwka', 'akwka', 'awwwa', 'aaaaa', '.a.a.'],
  },
  p_starlamp: {
    name: '별 모양 램프',
    price: 250,
    cloth: 'y',
    pal: { y: '#ffe08a', g: '#8a6a48' },
    px: ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.', '..g..', '.ggg.'],
  },
  p_wand: {
    name: '지팡이 받침',
    price: 220,
    cloth: 'a',
    pal: { s: '#fff3b0', b: '#4a3d66', a: '#7f4c2c' },
    px: ['.....s', '....b.', '...b..', '..b...', '.aaaa.', 'aaaaaa'],
  },
  p_wardstone: {
    name: '결계석',
    keep: '결계 퍼즐 7일 연속 복구',
    cond: () => ((me.ward && me.ward.bestStreak) || 0) >= 7,
    cloth: 'l',
    pal: { l: '#9fd8ff', h: '#ffffff', g: '#7a7392' },
    px: ['..l..', '.lhl.', 'lllll', '.lll.', 'ggggg', '.ggg.'],
  },
  p_ribbon: {
    name: '리본 장식',
    price: 180,
    cloth: 'a',
    pal: { a: '#e05a7a' },
    px: ['aa.aa', 'aaaaa', '.aaa.', '.a.a.', 'a...a'],
  },
}
const DPROP_SHOP_N = 4
const isProp = (id) => !!(FURN[id] && FURN[id].kind === 'prop')

// 가구 위 소품 자리: [x, y, z] (바닥 칸 좌표 · 높이). 앞에서 뒤 순서가 아니라 자리 번호 순서
function dTopSlots(it) {
  const F = FURN[it.id]
  if (!F) return []
  const sh = fshape(it.id)
  // 벽 선반은 한 칸 폭이라 소품 하나만 (둘이면 서로 겹쳐 보인다)
  if (F.kind === 'wall') {
    if (sh !== 'wshelf') return []
    const u = it.s + F.s / 2
    return [it.side === 'R' ? [u, 0.2, 34.5] : [0.2, u, 34.5]]
  }
  if (F.kind !== 'floor') return []
  const [w, d] = furnDims(it),
    cx = it.x + w / 2,
    cy = it.y + d / 2,
    alongX = w > d
  const along = (t, z) =>
    alongX ? [it.x + t * w, cy, z] : [cx, it.y + t * d, z]
  switch (sh) {
    case 'desk':
      return [along(0.24, 17), along(0.78, 17)]
    case 'bed':
      return [along(0.44, 10), along(0.9, 11.5)]
    case 'table':
      return [[cx, cy, 14]]
    case 'chest':
      return [[cx, cy, 10]]
    case 'wardrobe':
      return [[cx, cy, 40]]
    case 'shelf':
      return [[cx, cy, 40]]
  }
  return []
}
const dTopsOf = (it) =>
  (Array.isArray(it.top) ? it.top : []).filter((p) => p && isProp(p.id))
// 소품 하나 그리기: 바닥 좌표 (x, y, z)에 아래 가운데를 맞춘다
function dDrawProp(p, x, y, z) {
  const D = DPROPS[p.id]
  if (!D) return
  const Cl = p.fc && p.fc !== 'base' && DCLOTH[p.fc] ? DCLOTH[p.fc] : null,
    pal = {}
  for (const k in D.pal)
    pal[k] = Cl && D.cloth.includes(k) ? dClothTo(D.pal[k], Cl) : D.pal[k]
  const rows = D.px,
    w = Math.max(...rows.map((r) => r.length)),
    h = rows.length,
    a = dP(x, y, z),
    x0 = Math.round(a[0]) - Math.floor(w / 2),
    y0 = Math.round(a[1]) - h + 1
  const on = (i, j) =>
    j >= 0 && j < h && i >= 0 && i < w && rows[j][i] && rows[j][i] !== '.'
  for (let j = -1; j <= h; j++)
    for (let i = -1; i <= w; i++)
      if (
        !on(i, j) &&
        (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))
      )
        dpx(x0 + i, y0 + j, DV.OL)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (on(i, j)) dpx(x0 + i, y0 + j, pal[rows[j][i]] || '#ff00ff')
}
function dormDrawTops(it) {
  const S = dTopSlots(it)
  dTopsOf(it).forEach((p, k) => {
    if (S[k]) dDrawProp(p, ...S[k])
  })
}

// 아늑함: 소품 하나에 +1, 최대 +10
function propCozy(items) {
  let n = 0
  for (const it of items || [])
    n += dTopsOf(it)
      .slice(0, dTopSlots(it).length)
      .reduce((a, p) => a + (FURN[p.id].pts || 1), 0)
  return Math.min(DPROP_COZY_MAX, n)
}
// 자리보다 많이 올라간 소품은 보관함으로 (자리 수가 줄었을 때)
function propsFit(R) {
  for (const it of R.items) {
    const T = dTopsOf(it),
      S = dTopSlots(it).length
    if (T.length > S) {
      for (const p of T.slice(S)) R.inv[p.id] = (R.inv[p.id] || 0) + 1
      if (S) it.top = T.slice(0, S)
      else delete it.top
    }
  }
}
const propsOnItems = (items, id) =>
  (items || []).reduce(
    (a, it) => a + dTopsOf(it).filter((p) => p.id === id).length,
    0,
  )

// 소품 올리기 · 내리기
function propPut(item, id) {
  const R = myRoom()
  if (!item || !isProp(id) || !(R.inv[id] > 0)) return false
  const S = dTopSlots(item)
  if (!S.length) {
    toast('이 가구 위에는 소품을 올릴 수 없어요.')
    return false
  }
  const T = dTopsOf(item)
  if (T.length >= S.length) {
    toast('이 가구 위는 꽉 찼어요. 소품을 하나 내려 주세요.')
    return false
  }
  item.top = T.concat({ id })
  R.inv[id]--
  if (R.inv[id] <= 0) delete R.inv[id]
  dorm.ptop = item.top.length - 1
  return true
}
function propDown(item, k) {
  const R = myRoom(),
    T = dTopsOf(item),
    p = T[k]
  if (!p) return
  T.splice(k, 1)
  if (T.length) item.top = T
  else delete item.top
  R.inv[p.id] = (R.inv[p.id] || 0) + 1
  dorm.ptop = null
}
function propsBack(item) {
  const R = myRoom()
  for (const p of dTopsOf(item)) R.inv[p.id] = (R.inv[p.id] || 0) + 1
  delete item.top
}

// 고른 가구의 소품 칸 (꾸미기 화면)
function propSelHtml(it) {
  const S = dTopSlots(it)
  if (!S.length) return ''
  const R = myRoom(),
    T = dTopsOf(it),
    inv = FURN_ORDER.filter((id) => isProp(id) && R.inv[id] > 0),
    cur = dorm.ptop != null && T[dorm.ptop] ? dorm.ptop : null
  const chips = T.map(
    (p, k) =>
      `<span class="row" style="gap:4px;align-items:center"><button class="pick" data-dorm="psel" data-id="${k}" aria-pressed="${cur === k}" style="padding:4px 8px">${FURN[p.id].name}</button><button class="btn mini" data-dorm="pdown" data-id="${k}">내리기</button></span>`,
  ).join('')
  let colors = ''
  if (cur != null) {
    const p = T[cur],
      D = DPROPS[p.id],
      base = D.pal[D.cloth[0]]
    colors = `<div class="label" style="margin-top:8px">${FURN[p.id].name} 색</div><div class="dswgrid dswgrid-s">${Object.entries(
      DCLOTH,
    )
      .map(
        ([id, C]) =>
          `<button class="dsw dsw-s" data-dorm="pfc" data-id="${id}" aria-pressed="${(p.fc || 'base') === id}" title="${C.name}"><i style="background:${id === 'base' ? base : dClothTo(base, C)}"></i><span>${C.name}</span></button>`,
      )
      .join('')}</div>`
  }
  const add =
    T.length < S.length
      ? inv.length
        ? `<div class="label" style="margin-top:8px">올릴 소품 · 보관함</div><div class="row" style="gap:5px;flex-wrap:wrap">${inv.map((id) => `<button class="btn mini" data-dorm="ptop" data-id="${id}">${FURN[id].name} <span class="muted">×${R.inv[id]}</span></button>`).join('')}</div>`
        : `<div class="muted" style="font-size:12px;margin-top:6px">보관함에 소품이 없어요. 「가구 제작」이나 주말 가구점에서 얻을 수 있어요.</div>`
      : ''
  return `<div class="label" style="margin-top:8px">🧸 소품 · ${T.length} / ${S.length}자리</div>${T.length ? `<div class="row" style="gap:8px;flex-wrap:wrap">${chips}</div>` : ''}${colors}${add}`
}
