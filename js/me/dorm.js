/* ============ 🏠 기숙사 방 꾸미기 ============
   1단계: 내 방, 가구 배치, 공방 제작, 아늑함 → 꿈결 경험치
   2단계: 주말 별빛 가구점(주마다 12종 + 한정 2종), 세트 5종(3개 +5 · 5개 +10과 방 효과), 기념품 가구, 가구 도감과 칭호
   3단계: 공개용 방 문서 dormrooms/{uid}, 방 구경, 방명록(dormrooms/{uid}/book), ★ 주기(dormrooms/{uid}/stars), 이달의 방
   개인실의 「내 방」: 쿼터뷰 도트 방(바닥 6×6칸 + 벽 두 면)에 가구를 놓고 꾸민다.
   - me.room = { inv:{ 가구ID: 개수 }, items:[{ u, id, x, y, r, side, s }], seq }
       바닥 가구: x, y(칸) · r(0/1 회전)   벽 장식: side("R" 오른쪽 벽 / "L" 왼쪽 벽) · s(칸)
   - 아늑함 점수(0~100) → 꿈결(수업 복습·꿈속 탐사) 경험치 최대 +10%
   그림은 캔버스(210×165)에 한 점씩 찍어서 그리고, 화면에는 3배로 키워 보여 준다. */
const DORM_N = 6,
  DORM_NMAX = 9,
  DORM_WH = 56,
  DORM_COZY_MAX = 100,
  DORM_COZY_EXP = 0.1
// kind: floor(바닥 가구) · rug(러그, 가구 밑에 깔림) · wall(벽 장식, s칸 차지) · garland(줄전구, 벽 한 면 전체)
// w×d: 바닥 칸 (회전하면 바뀜) · h: 높이(누르기 판정용) · pts: 아늑함 · tag: 기본 갖춤(bed/light/rug)
const FURN = {
  bed: {
    name: '포근한 침대',
    kind: 'floor',
    w: 2,
    d: 3,
    h: 20,
    pts: 6,
    tag: 'bed',
    need: { moss: 5, water: 2 },
    gold: 200,
  },
  desk: {
    name: '공부 책상',
    kind: 'floor',
    w: 1,
    d: 2,
    h: 20,
    pts: 3,
    need: { moss: 3, dust: 1 },
    gold: 80,
  },
  chair: {
    name: '나무 의자',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 19,
    pts: 2,
    need: { moss: 2 },
    gold: 40,
  },
  shelf: {
    name: '책장',
    kind: 'floor',
    w: 1,
    d: 2,
    h: 40,
    pts: 4,
    need: { moss: 4, dust: 2 },
    gold: 120,
  },
  wardrobe: {
    name: '옷장',
    kind: 'floor',
    w: 1,
    d: 2,
    h: 38,
    pts: 4,
    need: { moss: 4, water: 2 },
    gold: 150,
  },
  lamp: {
    name: '스탠드 조명',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 30,
    pts: 3,
    tag: 'light',
    need: { dust: 3, nectar: 1 },
    gold: 100,
  },
  table: {
    name: '작은 원탁',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 12,
    pts: 2,
    need: { moss: 3 },
    gold: 70,
  },
  chest: {
    name: '수납 상자',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 10,
    pts: 2,
    need: { moss: 2, dust: 1 },
    gold: 60,
  },
  cushion: {
    name: '폭신한 방석',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 4,
    pts: 1,
    need: { nectar: 1 },
    crops: { wheat: 2 },
    gold: 30,
  },
  plant: {
    name: '화분',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 22,
    pts: 2,
    need: { water: 2, moss: 1 },
    crops: { wheat: 1 },
    gold: 30,
  },
  cauldron: {
    name: '작은 가마솥',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 12,
    pts: 3,
    need: { dust: 3, water: 2 },
    gold: 150,
  },
  petbed: {
    name: '사역마 쿠션',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 5,
    pts: 3,
    need: { nectar: 2, moss: 2 },
    gold: 80,
  },
  rug_round: {
    name: '둥근 러그',
    kind: 'rug',
    w: 2,
    d: 2,
    pts: 3,
    tag: 'rug',
    need: { nectar: 2, water: 1 },
    gold: 60,
  },
  rug_long: {
    name: '줄무늬 러그',
    kind: 'rug',
    w: 2,
    d: 3,
    pts: 3,
    tag: 'rug',
    need: { nectar: 3, water: 2 },
    gold: 90,
  },
  window: {
    name: '별이 보이는 창',
    kind: 'wall',
    s: 2,
    z0: 20,
    z1: 44,
    pts: 4,
    need: { water: 3, dust: 2 },
    gold: 200,
  },
  frame: {
    name: '별자리 액자',
    kind: 'wall',
    s: 1,
    z0: 24,
    z1: 42,
    pts: 2,
    need: { dust: 2 },
    gold: 80,
  },
  wshelf: {
    name: '벽 선반',
    kind: 'wall',
    s: 1,
    z0: 28,
    z1: 34,
    pts: 2,
    need: { moss: 2 },
    gold: 50,
  },
  clock: {
    name: '벽시계',
    kind: 'wall',
    s: 1,
    z0: 30,
    z1: 42,
    pts: 2,
    need: { dust: 2, water: 1 },
    gold: 90,
  },
  flag: {
    name: '탑 깃발',
    kind: 'wall',
    s: 1,
    z0: 22,
    z1: 42,
    pts: 2,
    need: { dust: 1, nectar: 1 },
    gold: 50,
  },
  lights: {
    name: '줄전구',
    kind: 'garland',
    pts: 3,
    tag: 'light',
    need: { dust: 4, nectar: 2 },
    gold: 150,
  },
}
// 같은 모양에 색만 바꾼 가구: shape(그리는 모양) + pal(색) · set(세트) · price(가구점 금화) · src(얻는 곳)
const V = (shape, o) => {
  const B = FURN[shape]
  return {
    kind: B.kind,
    w: B.w,
    d: B.d,
    h: B.h,
    s: B.s,
    z0: B.z0,
    z1: B.z1,
    tag: B.tag,
    shape,
    ...o,
  }
}
const DSETS = {
  giant: { name: '붉은 거성', c: '#e0704a' },
  twin: { name: '쌍성', c: '#cfe0ff' },
  bolt: { name: '청백의 번개', c: '#7ad0ff' },
  shade: { name: '그림자 정원', c: '#b48cff' },
  snow: { name: '첫눈', c: '#ffffff', theme: '12월 한정' },
}
Object.assign(FURN, {
  giant_bed: V('bed', {
    name: '거성의 침대',
    pts: 7,
    set: 'giant',
    price: 520,
    pal: {
      wood: ['#8f3b2e', '#7a2f24', '#62251c'],
      frame: ['#7a2f24', '#6b281f', '#521d16'],
      blanket: ['#d9564a', '#e9806c', '#b8443a', '#9a372f'],
      gem: '#f5c542',
    },
  }),
  giant_ward: V('wardrobe', {
    name: '거성의 옷장',
    pts: 5,
    set: 'giant',
    price: 420,
    pal: {
      body: ['#8f3b2e', '#7a2f24', '#62251c'],
      top: ['#a8483a', '#8f3b2e', '#7a2f24'],
      knob: '#f5c542',
    },
  }),
  giant_lamp: V('lamp', {
    name: '불씨 램프',
    pts: 4,
    set: 'giant',
    price: 300,
    pal: {
      shade: ['#f08a5a', '#e0704a', '#c25a38'],
      glow: 'rgba(255,150,90,0.18)',
    },
  }),
  giant_rug: V('rug_round', {
    name: '거성의 러그',
    pts: 4,
    set: 'giant',
    price: 320,
    pal: { rug: ['#6b1f1a', '#f5c542', '#b8443a', '#d9665a'] },
  }),
  giant_frame: V('frame', {
    name: '붉은 별의 액자',
    pts: 3,
    set: 'giant',
    price: 260,
    pal: { bg: '#4a1d1a', star: '#ffb070', line: '#d9a050', rim: '#d9a050' },
  }),
  twin_bed: V('bed', {
    name: '쌍성의 침대',
    pts: 7,
    set: 'twin',
    price: 520,
    pal: {
      wood: ['#eae6f0', '#d8d2e2', '#bdb6cc'],
      frame: ['#d8d2e2', '#c9c2d6', '#a9a1bc'],
      blanket: ['#b9cdf0', '#dbe6fa', '#9fb3dc', '#8698c4'],
      gem: '#cfe0ff',
    },
  }),
  twin_ward: V('wardrobe', {
    name: '쌍성의 옷장',
    pts: 5,
    set: 'twin',
    price: 420,
    pal: {
      body: ['#eae6f0', '#d8d2e2', '#bdb6cc'],
      top: ['#f5f2fa', '#e3dded', '#c9c2d6'],
      line: '#a9a1bc',
      knob: '#9fb3dc',
    },
  }),
  twin_lamp: V('lamp', {
    name: '달빛 램프',
    pts: 4,
    set: 'twin',
    price: 300,
    pal: {
      shade: ['#e6efff', '#cfe0ff', '#a9c2ec'],
      glow: 'rgba(200,220,255,0.2)',
      base: ['#d8d2e2', '#bdb6cc', '#a9a1bc'],
    },
  }),
  twin_rug: V('rug_round', {
    name: '쌍성의 러그',
    pts: 4,
    set: 'twin',
    price: 320,
    pal: { rug: ['#6f86b8', '#ffffff', '#b9cdf0', '#dbe6fa'] },
  }),
  twin_window: V('window', {
    name: '쌍성의 창',
    pts: 5,
    set: 'twin',
    price: 380,
    pal: { curtain: ['#a9c2ec', '#cfe0ff'] },
  }),
  bolt_bed: V('bed', {
    name: '번개구름 침대',
    pts: 7,
    set: 'bolt',
    price: 520,
    pal: {
      wood: ['#3b5a80', '#2f4a6b', '#243a55'],
      frame: ['#2f4a6b', '#2a4260', '#1e3048'],
      blanket: ['#5fb8d9', '#d8f1fb', '#4a9cc0', '#3a82a4'],
      gem: '#7ad0ff',
    },
  }),
  bolt_shelf: V('shelf', {
    name: '번개구름 책장',
    pts: 5,
    set: 'bolt',
    price: 420,
    pal: { wood: ['#3b5a80', '#2f4a6b', '#243a55'], plank: '#1e3048' },
  }),
  bolt_lamp: V('lamp', {
    name: '축전 램프',
    pts: 4,
    set: 'bolt',
    price: 300,
    pal: {
      shade: ['#9ee6ff', '#7ad0ff', '#4fb2e6'],
      glow: 'rgba(130,220,255,0.2)',
    },
  }),
  bolt_rug: V('rug_long', {
    name: '번개 무늬 러그',
    pts: 4,
    set: 'bolt',
    price: 320,
    pal: { rug: ['#243a55', '#7ad0ff', '#e9f6fc'] },
  }),
  bolt_clock: V('clock', {
    name: '폭풍 벽시계',
    pts: 3,
    set: 'bolt',
    price: 260,
    pal: { rim: '#2f4a6b', face: '#e9f6fc' },
  }),
  shade_bed: V('bed', {
    name: '그림자 침대',
    pts: 7,
    set: 'shade',
    price: 520,
    pal: {
      wood: ['#4a3d66', '#3b3052', '#2c2440'],
      frame: ['#3b3052', '#352b4a', '#262036'],
      blanket: ['#6b4c9a', '#8f6bc2', '#58407e', '#463266'],
      gem: '#b48cff',
    },
  }),
  shade_ward: V('wardrobe', {
    name: '그림자 옷장',
    pts: 5,
    set: 'shade',
    price: 420,
    pal: {
      body: ['#4a3d66', '#3b3052', '#2c2440'],
      top: ['#5a4b7a', '#4a3d66', '#3b3052'],
      knob: '#b48cff',
    },
  }),
  shade_plant: V('plant', {
    name: '밤의 화분',
    pts: 4,
    set: 'shade',
    price: 300,
    pal: {
      pot: ['#3b3052', '#4a3d66', '#2c2440'],
      leaves: ['#5b3f8a', '#8a5fc8', '#c9a8ff'],
    },
  }),
  shade_rug: V('rug_round', {
    name: '그림자 러그',
    pts: 4,
    set: 'shade',
    price: 320,
    pal: { rug: ['#1e1830', '#b48cff', '#3b3052', '#5a4b7a'] },
  }),
  shade_frame: V('frame', {
    name: '초승달 액자',
    pts: 3,
    set: 'shade',
    price: 260,
    pal: { bg: '#15111f', star: '#d9c4ff', line: '#8a6fc8', rim: '#8a6fc8' },
  }),
  snow_bed: V('bed', {
    name: '첫눈 침대',
    pts: 7,
    set: 'snow',
    price: 600,
    limited: true,
    pal: {
      wood: ['#f2f4f2', '#dfe6e3', '#c3ceca'],
      frame: ['#dfe6e3', '#cfd8d4', '#b3c0bb'],
      blanket: ['#a8dccb', '#e3f5ee', '#8cc6b4', '#74ad9b'],
      gem: '#a8dccb',
    },
  }),
  snow_table: V('table', {
    name: '눈송이 원탁',
    pts: 4,
    set: 'snow',
    price: 420,
    limited: true,
    pal: { top: ['#f2f4f2', '#dfe6e3', '#c3ceca'], leg: '#b3c0bb' },
  }),
  snow_lamp: V('lamp', {
    name: '눈꽃 램프',
    pts: 4,
    set: 'snow',
    price: 420,
    limited: true,
    pal: {
      shade: ['#ffffff', '#eef4f2', '#d3dfdb'],
      glow: 'rgba(255,245,220,0.2)',
      base: ['#dfe6e3', '#c3ceca', '#b3c0bb'],
    },
  }),
  snow_rug: V('rug_round', {
    name: '눈꽃 러그',
    pts: 4,
    set: 'snow',
    price: 420,
    limited: true,
    pal: { rug: ['#74ad9b', '#ffffff', '#a8dccb', '#e3f5ee'] },
  }),
  snow_window: V('window', {
    name: '눈 내리는 창',
    pts: 5,
    set: 'snow',
    price: 500,
    limited: true,
    pal: { curtain: ['#8cc6b4', '#c9ebde'], snow: true },
  }),
  snowman: {
    name: '작은 눈사람',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 24,
    pts: 3,
    price: 450,
    limited: true,
  },
  telescope: {
    name: '망원경',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 26,
    pts: 4,
    price: 480,
  },
  globe: {
    name: '천구의',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 22,
    pts: 4,
    price: 420,
  },
  fireplace: {
    name: '벽난로',
    kind: 'floor',
    w: 2,
    d: 1,
    h: 26,
    pts: 6,
    tag: 'light',
    price: 800,
  },
  tower_model: {
    name: '성좌의 탑 모형',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 36,
    pts: 5,
    keep: '성좌의 탑 30층 돌파',
    cond: () => ((me.tower && me.tower.best) || 0) >= 30,
  },
  fishtank: {
    name: '별빛 어항',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 20,
    pts: 5,
    keep: '대회용 물고기 100cm 이상 낚기',
    cond: () => cnt('fish100') >= 1,
  },
  crystal_lamp: {
    name: '실험 결정 램프',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 22,
    pts: 5,
    tag: 'light',
    keep: '금지된 실험실 20층 도달',
    cond: () => !!(me.lab && (me.lab.best || 0) >= 20),
  },
  month_frame: V('frame', {
    name: '이달의 방 금빛 액자',
    pts: 5,
    keep: '이달의 방에 뽑히기',
    cond: () => ((me.room && me.room.wonN) || 0) >= 1,
    pal: { bg: '#5a4310', star: '#fff3b0', line: '#f5c542', rim: '#f5c542' },
  }),
  trophy: {
    name: '보스 토벌 트로피',
    kind: 'floor',
    w: 1,
    d: 1,
    h: 20,
    pts: 5,
    keep: '협동 레이드 토벌 보상 받기',
    cond: () => cnt('raidClear') >= 1,
  },
})
const FURN_ORDER = [
  'bed',
  'desk',
  'chair',
  'shelf',
  'wardrobe',
  'lamp',
  'table',
  'chest',
  'cushion',
  'plant',
  'cauldron',
  'petbed',
  'rug_round',
  'rug_long',
  'window',
  'frame',
  'wshelf',
  'clock',
  'flag',
  'lights',
  'giant_bed',
  'giant_ward',
  'giant_lamp',
  'giant_rug',
  'giant_frame',
  'twin_bed',
  'twin_ward',
  'twin_lamp',
  'twin_rug',
  'twin_window',
  'bolt_bed',
  'bolt_shelf',
  'bolt_lamp',
  'bolt_rug',
  'bolt_clock',
  'shade_bed',
  'shade_ward',
  'shade_plant',
  'shade_rug',
  'shade_frame',
  'telescope',
  'globe',
  'fireplace',
  'snow_bed',
  'snow_table',
  'snow_lamp',
  'snow_rug',
  'snow_window',
  'snowman',
  'tower_model',
  'fishtank',
  'crystal_lamp',
  'trophy',
  'month_frame',
]
// 소품 (dorm-props.js): 가구 위에 올리는 작은 물건
for (const id in DPROPS) {
  const D = DPROPS[id]
  FURN[id] = {
    name: D.name,
    kind: 'prop',
    pts: 1,
    need: D.need,
    crops: D.crops,
    gold: D.gold,
    price: D.price,
    keep: D.keep,
    cond: D.cond,
    prop: true,
  }
  FURN_ORDER.push(id)
}
for (const id in FURN)
  FURN[id].src = FURN[id].keep
    ? 'keep'
    : FURN[id].limited
      ? 'limited'
      : FURN[id].price
        ? 'shop'
        : 'make'
const FURN_MAKE = FURN_ORDER.filter((id) => FURN[id].src === 'make')
// 탑마다 벽지와 깃발 색 (채도를 낮춘 톤)
const DORM_WALL = {
  pyra: {
    R: ['#dcb3a9', '#d4aaa0', '#f2e0d9'],
    L: ['#c3988e', '#bc9087', '#e6cfc8'],
    flag: '#c24a43',
    mark: '#f5c542',
  },
  undine: {
    R: ['#c9d2e6', '#c1cadf', '#eef2fa'],
    L: ['#aab4cc', '#a3adc6', '#dde3f0'],
    flag: '#eef1f7',
    mark: '#d9b44a',
  },
  sylva: {
    R: ['#b3cfe0', '#aac7d9', '#e3f0f7'],
    L: ['#97b5c8', '#90aec1', '#d3e3ec'],
    flag: '#3f7fbf',
    mark: '#e9f0ff',
  },
  luna: {
    R: ['#b3a9e2', '#aaa0db', '#e2dcf8'],
    L: ['#968bcc', '#8f84c5', '#cfc7f0'],
    flag: '#3a2f5c',
    mark: '#e6e0ff',
  },
}
// 벽지 색 (house = 우리 탑 색) · 벽지 무늬 · 바닥. 모두 처음부터 고를 수 있다. me.room.look = { wc, wp, fl }
const DWALLC = {
  house: { name: '우리 탑 색' },
  cream: { name: '크림', c: '#ece3cf' },
  ivory: { name: '상아', c: '#f2eee4' },
  peach: { name: '복숭아', c: '#efcdb8' },
  rose: { name: '장밋빛', c: '#e2b6ba' },
  apricot: { name: '살구', c: '#f1c99e' },
  lemon: { name: '레몬', c: '#f0e2a6' },
  olive: { name: '올리브', c: '#c5c393' },
  sage: { name: '세이지', c: '#bacbab' },
  mint: { name: '민트', c: '#c1e2d3' },
  aqua: { name: '물빛', c: '#a8cfd6' },
  sky: { name: '하늘', c: '#bfd8ea' },
  lilac: { name: '라일락', c: '#cdbfe3' },
  violet: { name: '제비꽃', c: '#ab9bd0' },
  terra: { name: '테라코타', c: '#cc9078' },
  mist: { name: '안개', c: '#cfd0d4' },
  wine: { name: '와인', c: '#7e4653' },
  forest: { name: '숲', c: '#5f7d63' },
  night: { name: '밤하늘', c: '#535e8c' },
  ink: { name: '남색', c: '#3e4a6e' },
  char: { name: '숯', c: '#5b5b63' },
}
const DWALLP = {
  stripe: '줄무늬',
  plain: '민무늬',
  dots: '물방울',
  star: '별무늬',
  check: '체크',
  wains: '판벽',
}
// t: plank 마루 · herring 엮은 마루 · checker 체크 · tile 타일 · marble 대리석 · carpet 카펫
const DFLOOR = {
  oak: {
    name: '원목 마루',
    t: 'plank',
    c: ['#dba26a', '#cf955c'],
    g: '#9a5f36',
  },
  birch: {
    name: '자작나무 마루',
    t: 'plank',
    c: ['#ecd3a8', '#e2c697'],
    g: '#b8996a',
  },
  walnut: {
    name: '호두나무 마루',
    t: 'plank',
    c: ['#94603f', '#88573a'],
    g: '#5e3b26',
  },
  ebony: {
    name: '흑단 마루',
    t: 'plank',
    c: ['#4f3c36', '#46352f'],
    g: '#2c211d',
  },
  white: {
    name: '하얀 마루',
    t: 'plank',
    c: ['#ece6db', '#e1d9cc'],
    g: '#bdb3a3',
  },
  ash: {
    name: '잿빛 마루',
    t: 'plank',
    c: ['#b8b0a6', '#aca499'],
    g: '#857d72',
  },
  honey: {
    name: '꿀빛 엮은 마루',
    t: 'herring',
    c: ['#e0b070', '#d4a362'],
    g: '#a9783e',
  },
  cherry: {
    name: '벚나무 엮은 마루',
    t: 'herring',
    c: ['#cd8a6c', '#c07d60'],
    g: '#8e5a42',
  },
  chess: { name: '흑백 체크', t: 'checker', c: ['#ebe7df', '#4b4749'] },
  rosec: { name: '장미 체크', t: 'checker', c: ['#f3e1df', '#d6a8ae'] },
  mintc: { name: '민트 체크', t: 'checker', c: ['#e6f2ec', '#a9d4c2'] },
  skyt: {
    name: '하늘 타일',
    t: 'tile',
    c: ['#cfe3ee', '#bcd6e6'],
    g: '#9ab8cc',
  },
  terrat: {
    name: '테라코타 타일',
    t: 'tile',
    c: ['#d39b7b', '#c98f6f'],
    g: '#a8735a',
  },
  marble: {
    name: '대리석',
    t: 'marble',
    c: ['#efece7', '#e4e0d9'],
    g: '#b9b3ab',
  },
  moss: { name: '이끼 카펫', t: 'carpet', c: ['#7f9a72', '#76906a'] },
  wine: { name: '와인 카펫', t: 'carpet', c: ['#8e4f5b', '#844753'] },
  nightc: {
    name: '밤하늘 카펫',
    t: 'carpet',
    c: ['#3f4772', '#39406a'],
    spark: '#e9e4c8',
  },
}
const dHexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const dRgbHex = (a) =>
  '#' +
  a
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
const dShade = (h, f) => dRgbHex(dHexRgb(h).map((v) => v * f))
const dLight = (h, t) => dRgbHex(dHexRgb(h).map((v) => v + (255 - v) * t))
function roomLook(look) {
  const L = look && typeof look === 'object' ? look : {}
  return {
    wc: DWALLC[L.wc] ? L.wc : 'house',
    wp: DWALLP[L.wp] ? L.wp : 'stripe',
    fl: DFLOOR[L.fl] ? L.fl : 'oak',
  }
}
// 벽 두 면의 색: R = 밝은 면, L = 그늘진 면 [바탕, 바탕2, 무늬]
function wallPal(look, house) {
  if (look.wc === 'house') {
    const W = DORM_WALL[house] || DORM_WALL.luna
    return { R: W.R, L: W.L }
  }
  const c = DWALLC[look.wc].c,
    dark = dHexRgb(c).reduce((a, v) => a + v, 0) < 420,
    l = (c) => dLight(c, dark ? 0.32 : 0.55)
  return {
    R: [c, dShade(c, 0.965), l(c)],
    L: [dShade(c, 0.86), dShade(c, 0.83), l(dShade(c, 0.86))],
  }
}
// 방 넓히기: 넓힐 크기 → 금화. 방은 앞쪽(벽 반대편)으로 넓어지고, 놓인 가구는 그대로 있다
const DORM_GROW = { 7: 3000, 8: 6000, 9: 10000 }
const roomN = (R) =>
  Math.max(DORM_N, Math.min(DORM_NMAX, (R && R.n) | 0 || DORM_N))
const dormCvW = (n) => 24 * n + 66,
  dormCvH = (n) => 12 * n + 93
function dormCanvas(n, label) {
  return `<canvas id="dorm-cv" width="${dormCvW(n)}" height="${dormCvH(n)}" style="width:${dormCvW(n) * 3}px" aria-label="${label}"></canvas>`
}
const dN = () => (DROOM && DROOM.n ? DROOM.n : roomN(myRoom()))
const dorm = {
  edit: false,
  pick: null,
  sel: null,
  tab: 'inv',
  err: '',
  grid: true,
}

function myRoom() {
  if (!me.room || typeof me.room !== 'object')
    me.room = { inv: {}, items: [], seq: 0 }
  const R = me.room
  R.inv = R.inv || {}
  R.items = Array.isArray(R.items) ? R.items.filter((it) => FURN[it.id]) : []
  R.seq = R.seq || 0
  if (!R.started) {
    // 처음 들어온 학생에게 기본 가구 (침대·러그·탑 깃발)를 놓아 준다
    R.started = 1
    R.items.push(
      { u: ++R.seq, id: 'bed', x: 4, y: 0, r: 0 },
      { u: ++R.seq, id: 'rug_round', x: 2, y: 3, r: 0 },
      { u: ++R.seq, id: 'flag', side: 'R', s: 0 },
    )
  }
  R.seen = R.seen || {}
  R.sets = R.sets || {}
  if (typeof propsFit === 'function') propsFit(R)
  for (const it of R.items) {
    R.seen[it.id] = 1
    if (Array.isArray(it.top))
      for (const q of it.top) if (q && FURN[q.id]) R.seen[q.id] = 1
  }
  for (const id in R.inv) R.seen[id] = 1
  return R
}
function furnGive(id, n = 1) {
  const R = myRoom()
  R.inv[id] = (R.inv[id] || 0) + n
  R.seen[id] = 1
}
// 기념품 가구: 조건을 이루면 한 번 받는다
function dormKeepsakes() {
  if (!me) return
  const R = myRoom()
  R.keep = R.keep || {}
  const got = []
  for (const id of FURN_ORDER) {
    const F = FURN[id]
    if (F.src !== 'keep' || R.keep[id]) continue
    let ok = false
    try {
      ok = F.cond()
    } catch (e) {}
    if (ok) {
      R.keep[id] = 1
      furnGive(id)
      got.push(F.name)
    }
  }
  if (got.length) {
    pushLog(`기념품 가구: ${got.join(', ')}`)
    save()
    setTimeout(
      () =>
        toast(`🏆 기념품 가구를 받았어요: ${got.join(', ')} (내 방 보관함)`),
      100,
    )
  }
}
function furnDims(it) {
  const F = FURN[it.id]
  return it.r ? [F.d, F.w] : [F.w, F.d]
}
function furnOwned(id) {
  const R = myRoom()
  return (
    (R.inv[id] || 0) +
    R.items.filter((it) => it.id === id).length +
    propsOnItems(R.items, id)
  )
}

/* ---- 아늑함 ---- */
// 아늑함 총점: 100점에서 멈추지 않는 점수 (아늑함 순위용). 꿈결 보너스는 100점까지만
function roomCozy() {
  return Math.min(DORM_COZY_MAX, roomCozyAll())
}
function roomCozyAll() {
  if (!me || !me.room) return 0
  const R = me.room,
    seen = {}
  let s = 0
  for (const it of R.items || []) {
    const F = FURN[it.id]
    if (!F) continue
    seen[it.id] = (seen[it.id] || 0) + 1
    s += seen[it.id] === 1 ? F.pts : F.pts / 2
  } // 같은 가구는 두 번째부터 절반
  const tags = new Set(
    (R.items || []).map((it) => FURN[it.id] && FURN[it.id].tag).filter(Boolean),
  )
  if (tags.has('bed') && tags.has('light') && tags.has('rug')) s += 5 // 기본 갖춤: 침대 · 조명 · 러그
  for (const k in DSETS) {
    const n = dormSetCount(k)
    s += n >= 5 ? 10 : n >= 3 ? 5 : 0
  } // 세트: 3개 +5, 5개 +10
  s += propCozy(R.items) // 소품: 하나에 +1, 최대 +10
  return Math.round(s)
}
function dormSetCount(k, items) {
  return new Set(
    (items || (me.room && me.room.items) || [])
      .filter((it) => FURN[it.id] && FURN[it.id].set === k)
      .map((it) => it.id),
  ).size
}
function dormSetPieces(k) {
  return FURN_ORDER.filter((id) => FURN[id].set === k)
}
// 세트 완성·최고 아늑함 기록 (칭호용)
function dormRecord() {
  const R = myRoom()
  for (const k in DSETS) if (dormSetCount(k) >= 5) R.sets[k] = 1
  R.cozyBest = Math.max(R.cozyBest || 0, roomCozy())
  dormPublishSoon()
}
function roomCozyBonus() {
  return (roomCozy() / DORM_COZY_MAX) * DORM_COZY_EXP
} // 100점이면 +10%

/* ---- 놓을 수 있는지 ---- */
function dormFree(it, ignore) {
  const R = myRoom(),
    F = FURN[it.id],
    N = roomN(R)
  if (F.kind === 'garland')
    return !R.items.some(
      (o) =>
        o !== ignore && FURN[o.id].kind === 'garland' && o.side === it.side,
    )
  if (F.kind === 'wall') {
    if (it.s < 0 || it.s + F.s > N) return false
    return !R.items.some(
      (o) =>
        o !== ignore &&
        FURN[o.id].kind === 'wall' &&
        o.side === it.side &&
        it.s < o.s + FURN[o.id].s &&
        o.s < it.s + F.s,
    )
  }
  const [w, d] = furnDims(it)
  if (it.x < 0 || it.y < 0 || it.x + w > N || it.y + d > N) return false
  return !R.items.some((o) => {
    if (o === ignore) return false
    const G = FURN[o.id]
    if (G.kind !== F.kind) return false // 러그는 러그끼리만, 가구는 가구끼리만 겹치면 안 된다
    const [ow, od] = furnDims(o)
    return (
      it.x < o.x + ow && o.x < it.x + w && it.y < o.y + od && o.y < it.y + d
    )
  })
}

/* ---- 그리기 (도트) ---- */
const DV = { ox: 105, oy: 64, OL: '#2b2140' }
let dctx = null,
  DROOM = null,
  DRC = null // DRC: 지금 그리는 가구의 색 바꾸기 (hex → hex)   // DROOM: 지금 그리는 방 { items, house }
const dP = (x, y, z) => [DV.ox + (x - y) * 12, DV.oy + (x + y) * 6 - z]
const dfr = (v) => v - Math.floor(v)
const dhs = (a, b) => dfr(Math.sin(a * 127.1 + b * 311.7) * 43758.5)
function dpx(i, j, c) {
  if (DRC) c = DRC(c)
  dctx.fillStyle = c
  dctx.fillRect(i, j, 1, 1)
}
function dIn(p, x, y) {
  let r = false
  for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
    const [xi, yi] = p[a],
      [xj, yj] = p[b]
    if (yi > y != yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r
  }
  return r
}
function dFill(p, fn) {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9
  p.forEach(([x, y]) => {
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  })
  for (let j = Math.floor(y0); j <= Math.ceil(y1); j++)
    for (let i = Math.floor(x0); i <= Math.ceil(x1); i++)
      if (dIn(p, i + 0.5, j + 0.5)) {
        const c = typeof fn === 'string' ? fn : fn(i + 0.5, j + 0.5)
        if (c) dpx(i, j, c)
      }
}
function dLine(a, b, c) {
  let [x0, y0] = a.map(Math.round),
    [x1, y1] = b.map(Math.round)
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1
  let e = dx + dy
  for (let n = 0; n < 500; n++) {
    dpx(x0, y0, c)
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * e
    if (e2 >= dy) {
      e += dy
      x0 += sx
    }
    if (e2 <= dx) {
      e += dx
      y0 += sy
    }
  }
}
function dBox(x0, y0, z0, x1, y1, z1, top, left, right, ol) {
  const T = [dP(x0, y0, z1), dP(x1, y0, z1), dP(x1, y1, z1), dP(x0, y1, z1)],
    L = [dP(x0, y1, z0), dP(x1, y1, z0), dP(x1, y1, z1), dP(x0, y1, z1)],
    Rr = [dP(x1, y0, z0), dP(x1, y1, z0), dP(x1, y1, z1), dP(x1, y0, z1)]
  dFill(L, left)
  dFill(Rr, right)
  dFill(T, top)
  if (ol !== false) {
    const o = ol || DV.OL
    ;[
      [dP(x0, y1, z0), dP(x1, y1, z0)],
      [dP(x1, y1, z0), dP(x1, y0, z0)],
      [dP(x0, y1, z0), dP(x0, y1, z1)],
      [dP(x1, y0, z0), dP(x1, y0, z1)],
      [dP(x0, y0, z1), dP(x1, y0, z1)],
      [dP(x1, y0, z1), dP(x1, y1, z1)],
      [dP(x1, y1, z1), dP(x0, y1, z1)],
      [dP(x0, y1, z1), dP(x0, y0, z1)],
    ].forEach(([a, b]) => dLine(a, b, o))
  }
}
const dTopUV = (i, j, z) => {
  const a = (i - DV.ox) / 12,
    b = (j - DV.oy + z) / 6
  return [(a + b) / 2, (b - a) / 2]
}
// 벽 위의 한 점: 오른쪽 벽은 (u, 0, z), 왼쪽 벽은 (0, u, z)
const dW = (side, u, z) => (side === 'R' ? dP(u, 0, z) : dP(0, u, z))
const dWU = (side, i, j) =>
  side === 'R'
    ? [(i - DV.ox) / 12, DV.oy + 6 * ((i - DV.ox) / 12) - j]
    : [-(i - DV.ox) / 12, DV.oy + 6 * (-(i - DV.ox) / 12) - j]
function dWallQuad(side, u0, u1, z0, z1, fn) {
  dFill(
    [dW(side, u0, z0), dW(side, u1, z0), dW(side, u1, z1), dW(side, u0, z1)],
    typeof fn === 'string'
      ? fn
      : (i, j) => {
          const [u, z] = dWU(side, i, j)
          return fn(u, z)
        },
  )
}
function dWallFrame(side, u0, u1, z0, z1, c) {
  ;[
    [dW(side, u0, z0), dW(side, u1, z0)],
    [dW(side, u1, z0), dW(side, u1, z1)],
    [dW(side, u1, z1), dW(side, u0, z1)],
    [dW(side, u0, z1), dW(side, u0, z0)],
  ].forEach(([a, b]) => dLine(a, b, c))
}

function dormDrawRoom() {
  const look = roomLook(DROOM.look),
    W = wallPal(look, DROOM.house),
    H = DORM_WH,
    FL = DFLOOR[look.fl],
    N = DROOM.n || DORM_N
  const wall = (side) => (i, j) => {
    const [u, z] = dWU(side, i, j),
      C = W[side]
    if (z < 14) {
      if (z > 12) return side === 'R' ? '#f2d6a2' : '#e3c38f'
      return dfr(u * 2) < 0.07
        ? side === 'R'
          ? '#5e3a2a'
          : '#4f3023'
        : z < 2
          ? side === 'R'
            ? '#6b4232'
            : '#5a372a'
          : side === 'R'
            ? '#8a5a44'
            : '#774a38'
    }
    if (z > H - 2) return side === 'R' ? '#f2d6a2' : '#e3c38f'
    return dWallPat(look.wp, side, u, z, C, H)
  }
  dFill(
    [dP(0, N, -6), dP(N, N, -6), dP(N, N, 0), dP(0, N, 0)],
    dShade(FL.c[0], 0.56),
  )
  dFill(
    [dP(N, 0, -6), dP(N, N, -6), dP(N, N, 0), dP(N, 0, 0)],
    dShade(FL.c[0], 0.43),
  )
  dFill([dP(0, 0, 0), dP(N, 0, 0), dP(N, 0, H), dP(0, 0, H)], wall('R'))
  dFill([dP(0, 0, 0), dP(0, N, 0), dP(0, N, H), dP(0, 0, H)], wall('L'))
  const rugs = DROOM.items.filter((it) => FURN[it.id].kind === 'rug')
  dFill([dP(0, 0, 0), dP(N, 0, 0), dP(N, N, 0), dP(0, N, 0)], (i, j) => {
    const [x, y] = dTopUV(i, j, 0)
    for (const it of rugs) {
      const c = dRugColor(it, x, y)
      if (c) {
        const f = drcFor(it)
        return f ? f(c) : c
      }
    }
    const c = dFloorPat(FL, x, y)
    return x < 0.22 || y < 0.22 ? dShade(c, 0.88) : c
  })
  ;[
    [dP(0, 0, H), dP(N, 0, H)],
    [dP(0, 0, H), dP(0, N, H)],
    [dP(0, 0, 0), dP(0, 0, H)],
    [dP(N, 0, 0), dP(N, 0, H)],
    [dP(0, N, 0), dP(0, N, H)],
    [dP(N, 0, -6), dP(N, N, -6)],
    [dP(0, N, -6), dP(N, N, -6)],
    [dP(N, N, -6), dP(N, N, 0)],
    [dP(N, 0, 0), dP(N, 0, -6)],
    [dP(0, N, 0), dP(0, N, -6)],
  ].forEach(([a, b]) => dLine(a, b, DV.OL))
  if (dorm.edit && !dorm.visit && dorm.grid)
    for (let i = 1; i < N; i++) {
      dLine(dP(0, i, 0), dP(N, i, 0), '#0000ff')
      dLine(dP(i, 0, 0), dP(i, N, 0), '#ff0000')
      dLine(dP(i, 0, 0), dP(i, 0, H), '#00ff00')
      dLine(dP(0, i, 0), dP(0, i, H), '#00ff00')
    }
}
// 벽지 무늬: u = 벽을 따라 (0~6), z = 높이
function dWallPat(p, side, u, z, C, H) {
  const alt = side === 'R' ? 0 : 1
  if (p === 'plain')
    return dhs(Math.round(u * 24), Math.round(z)) > 0.94 ? C[1] : C[0]
  if (p === 'dots') {
    const row = Math.floor(z / 7),
      a = dfr(u * 5 + (row % 2) * 0.5) - 0.5,
      b = dfr(z / 7) - 0.5
    return a * a * 4 + b * b < 0.03 ? C[2] : C[0]
  }
  if (p === 'star') {
    const cu = Math.floor(u * 3),
      cz = Math.floor(z / 10),
      a = dfr(u * 3) - 0.3 - dhs(cu, cz) * 0.4,
      b = dfr(z / 10) - 0.5
    if (
      dhs(cz, cu) < 0.55 &&
      ((Math.abs(a) < 0.03 && Math.abs(b) < 0.2) ||
        (Math.abs(b) < 0.06 && Math.abs(a) < 0.09))
    )
      return C[2]
    return dfr(u * 4) < 0.5 ? C[0] : C[1]
  }
  if (p === 'check')
    return (Math.floor(u * 4) + Math.floor(z / 7)) % 2 ? C[0] : C[1]
  if (p === 'wains') {
    if (z < 30) {
      if (z > 28) return C[2]
      const a = dfr(u * 2)
      return a < 0.08 || a > 0.92 || z < 16 || z > 26.5
        ? C[1]
        : dShade(C[0], 0.94)
    }
    return C[0]
  }
  // 줄무늬 (처음 벽지)
  const a = dfr(u * 6),
    b = dfr(z / 8)
  if (
    (Math.floor(u * 6) + Math.floor(z / 8)) % 2 === alt &&
    Math.abs(a - 0.5) < 0.1 &&
    Math.abs(b - 0.5) < 0.13
  )
    return C[2]
  return dfr(u * 4) < 0.5 ? C[0] : C[1]
}
// 바닥 무늬: x, y = 바닥 칸 좌표 (0~6)
function dFloorPat(F, x, y) {
  const [c0, c1] = F.c
  if (F.t === 'plank') {
    const row = Math.floor(y * 3)
    if (dfr(y * 3) < 0.09 || dfr(x * 1.1 + row * 0.43) < 0.04) return F.g
    return row % 2 ? c0 : c1
  }
  if (F.t === 'herring') {
    // 엮은 마루: 칸마다 판자 방향이 번갈아
    const h = (Math.floor(x) + Math.floor(y)) % 2,
      a = dfr(x),
      b = dfr(y),
      s = (h ? b : a) * 2
    if (a < 0.04 || b < 0.04 || dfr(s) < 0.07) return F.g
    return Math.floor(s) % 2 ? c0 : c1
  }
  if (F.t === 'checker') return (Math.floor(x) + Math.floor(y)) % 2 ? c1 : c0
  if (F.t === 'tile') {
    if (dfr(x * 1.5) < 0.06 || dfr(y * 1.5) < 0.06) return F.g
    return dhs(Math.floor(x * 1.5), Math.floor(y * 1.5)) < 0.5 ? c0 : c1
  }
  if (F.t === 'marble') {
    const v = Math.sin(x * 2.2 + y * 1.3 + Math.sin(y * 2.7 + x * 0.6) * 1.3)
    if (Math.abs(v) < 0.045) return F.g
    if (dfr(x) < 0.015 || dfr(y) < 0.015) return dShade(c1, 0.95)
    return dhs(Math.round(x * 6), Math.round(y * 6)) < 0.3 ? c1 : c0
  }
  // 카펫
  if (F.spark && dhs(Math.round(x * 14), Math.round(y * 14)) > 0.985)
    return F.spark
  return dhs(Math.round(x * 12), Math.round(y * 12)) < 0.35 ? c1 : c0
}
// 모양마다 기본 색. 세트 가구는 FURN.pal로 일부만 바꾼다
const DPAL = {
  bed: {
    wood: ['#b97a4c', '#9a6038', '#7f4c2c'],
    frame: ['#9a6038', '#8f5a3c', '#6b3f24'],
    sheet: ['#fff4e0', '#ecdcc2', '#d8c5a8'],
    pillow: ['#ffffff', '#ece4d8', '#d6cbbb'],
    blanket: ['#8cc3ee', '#a9d4f5', '#6fa6d8', '#5a8fc4'],
    gem: '#f5c542',
  },
  wardrobe: {
    body: ['#9a6038', '#8f5a3c', '#7a4a2c'],
    top: ['#b97a4c', '#a86a44', '#8f5a3c'],
    line: '#5a3420',
    knob: '#f5c542',
  },
  lamp: {
    shade: ['#ffe08a', '#ffd56b', '#f0b840'],
    glow: 'rgba(255,224,120,0.16)',
    base: ['#8a6a48', '#6b5238', '#5a4430'],
  },
  shelf: {
    wood: ['#a86a44', '#8f5a3c', '#7a4a2c'],
    plank: '#6b3f24',
    inner: '#3d2618',
  },
  table: { top: ['#c98a5a', '#a86a44', '#8f5a3c'], leg: '#7f4c2c' },
  plant: {
    pot: ['#a24f2e', '#c8643c', '#a24f2e'],
    leaves: ['#3f9a50', '#5fbf6a', '#8fdc84'],
  },
  rug_round: { rug: ['#8e2f55', '#fff1d6', '#c9557d', '#e889a6'] },
  rug_long: { rug: ['#4a6b8a', '#9fbfd6', '#e8ddc4'] },
  window: { curtain: ['#d9758f', '#f39ab0'], snow: false },
  frame: { bg: '#243066', star: '#ffe08a', line: '#c9a85a', rim: '#e3c38f' },
  clock: { rim: '#8f5a3c', face: '#fff4e0' },
}
/* ---- 가구 색 바꾸기: 놓인 가구마다 wc(원목 색) · fc(천·장식 색) ---- */
// 원목 색: 나무 빛깔(갈색) 점만 골라 색조·채도·밝기를 바꾼다. 새 밝기 = a × 원래 밝기 + b
const DWOOD = {
  oak: { name: '원목' },
  birch: { name: '자작나무', h: 36, s: 0.75, a: 0.72, b: 0.3 },
  cherry: { name: '벚나무', h: 14, s: 0.9, a: 0.9, b: 0 },
  walnut: { name: '호두나무', h: 22, s: 0.8, a: 0.68, b: 0 },
  ebony: { name: '흑단', h: 15, s: 0.35, a: 0.45, b: 0 },
  white: { name: '하얀 칠', h: 40, s: 0.14, a: 0.32, b: 0.62 },
  ash: { name: '잿빛 칠', h: 220, s: 0.08, a: 0.8, b: 0.1 },
  black: { name: '검은 칠', h: 250, s: 0.14, a: 0.42, b: 0 },
  mint: { name: '민트 칠', h: 155, S: 0.32, a: 0.5, b: 0.4 },
  pink: { name: '분홍 칠', h: 345, S: 0.45, a: 0.5, b: 0.42 },
  sky: { name: '하늘 칠', h: 205, S: 0.42, a: 0.5, b: 0.42 },
  navy: { name: '남색 칠', h: 225, S: 0.35, a: 0.6, b: 0.06 },
}
// 천·장식 색: 가구마다 정해진 점만 색조와 채도를 바꾼다 (밝기는 그대로, d만큼 더함)
const DCLOTH = {
  base: { name: '처음 색' },
  red: { name: '빨강', h: 0, s: 0.62 },
  pink: { name: '분홍', h: 340, s: 0.62 },
  coral: { name: '산호', h: 12, s: 0.7 },
  orange: { name: '주황', h: 28, s: 0.75 },
  yellow: { name: '노랑', h: 46, s: 0.8 },
  lime: { name: '연두', h: 85, s: 0.5 },
  green: { name: '초록', h: 135, s: 0.42 },
  mint: { name: '민트', h: 165, s: 0.45 },
  sky: { name: '하늘', h: 200, s: 0.62 },
  blue: { name: '파랑', h: 222, s: 0.55 },
  violet: { name: '보라', h: 268, s: 0.48 },
  lav: { name: '라벤더', h: 262, s: 0.32, d: 0.08 },
  brown: { name: '갈색', h: 24, s: 0.35, d: -0.1 },
  gray: { name: '회색', h: 220, s: 0.06 },
  white: { name: '하양', h: 40, s: 0.2, d: 0.25 },
  black: { name: '검정', h: 240, s: 0.12, d: -0.38 },
}
// 색을 바꿀 수 있는 가구 (처음 가구만 · 세트와 한정 가구는 그대로): wood = 원목 색, cloth = 바뀌는 천·장식 점, cn = 그 부분 이름
const DRECOL = {
  bed: { wood: 1, cloth: (p) => p.blanket, cn: '이불' },
  desk: { wood: 1 },
  chair: { wood: 1 },
  shelf: { wood: 1 },
  wardrobe: { wood: 1 },
  table: { wood: 1 },
  chest: { wood: 1 },
  wshelf: { wood: 1 },
  clock: { wood: 1 },
  lamp: { wood: 1, cloth: (p) => p.shade, cn: '갓' },
  window: { cloth: (p) => p.curtain, cn: '커튼' },
  cushion: { cloth: () => ['#e8a0b4', '#d9889e', '#c27389'], cn: '방석' },
  petbed: { cloth: () => ['#c9b6e8', '#b39fd6', '#9c88c0'], cn: '쿠션' },
  rug_round: { cloth: (p) => [p.rug[0], p.rug[2], p.rug[3]], cn: '러그' },
  rug_long: { cloth: (p) => [p.rug[0], p.rug[1]], cn: '러그' },
  plant: { cloth: (p) => p.pot, cn: '화분' },
}
const drecol = (id) => (FURN[id] && !FURN[id].shape ? DRECOL[id] || null : null)
function dHsl(hex) {
  const [r, g, b] = dHexRgb(hex).map((v) => v / 255),
    mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mx + mn) / 2
  let h = 0,
    s = 0
  if (mx !== mn) {
    const d = mx - mn
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
    h =
      mx === r
        ? (g - b) / d + (g < b ? 6 : 0)
        : mx === g
          ? (b - r) / d + 2
          : (r - g) / d + 4
    h *= 60
  }
  return [h, s, l]
}
function dFromHsl(h, s, l) {
  s = Math.max(0, Math.min(1, s))
  l = Math.max(0, Math.min(1, l))
  const k = (n) => (n + h / 30) % 12,
    a = s * Math.min(l, 1 - l)
  return dRgbHex(
    [0, 8, 4].map(
      (n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))),
    ),
  )
}
const isWoodC = ([h, s, l]) =>
  h >= 12 && h <= 45 && s >= 0.22 && s <= 0.86 && l >= 0.13 && l <= 0.72
const dWoodTo = (c, T) => {
  const [, s, l] = dHsl(c)
  return dFromHsl(T.h, T.S !== undefined ? T.S : s * T.s, l * T.a + T.b)
}
const dClothTo = (c, T) => {
  const [, , l] = dHsl(c)
  return dFromHsl(T.h, T.s, l + (T.d || 0))
}
const DRC_CACHE = {}
// 놓인 가구 하나의 색 바꾸기 함수 (바꿀 것이 없으면 null)
function drcFor(it) {
  const R = drecol(it.id)
  if (!R) return null
  const W =
      R.wood && it.wc && it.wc !== 'oak' && DWOOD[it.wc] ? DWOOD[it.wc] : null,
    Cl =
      R.cloth && it.fc && it.fc !== 'base' && DCLOTH[it.fc]
        ? DCLOTH[it.fc]
        : null
  if (!W && !Cl) return null
  const key = `${it.id}|${W ? it.wc : ''}|${Cl ? it.fc : ''}`
  if (DRC_CACHE[key]) return DRC_CACHE[key]
  const cloth = Cl
      ? new Set(
          (R.cloth(fpal(it.id)) || []).map((c) => String(c).toLowerCase()),
        )
      : null,
    memo = {}
  const fn = (c) => {
    if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c
    const k = c.toLowerCase()
    if (memo[k]) return memo[k]
    let o = c
    if (cloth && cloth.has(k)) o = dClothTo(c, Cl)
    else if (W && isWoodC(dHsl(c))) o = dWoodTo(c, W)
    return (memo[k] = o)
  }
  return (DRC_CACHE[key] = fn)
}
function dWithColor(it, draw) {
  DRC = drcFor(it)
  try {
    draw(it)
  } finally {
    DRC = null
  }
}
const fshape = (id) => FURN[id].shape || id
const fpal = (id) => ({ ...(DPAL[fshape(id)] || {}), ...(FURN[id].pal || {}) })
function dRugColor(it, x, y) {
  const [w, d] = furnDims(it)
  if (x < it.x || y < it.y || x > it.x + w || y > it.y + d) return null
  const c = fpal(it.id).rug
  if (fshape(it.id) === 'rug_round') {
    const cx = it.x + w / 2,
      cy = it.y + d / 2,
      r = Math.hypot((x - cx) / (w / 2 - 0.05), (y - cy) / (d / 2 - 0.05))
    if (r > 1) return null
    if (r > 0.9) return c[0]
    if (r > 0.8) return c[1]
    if (r > 0.62) return c[2]
    return dfr((Math.abs(x - cx) + Math.abs(y - cy)) * 3) < 0.18 ? c[1] : c[3]
  }
  const ex = Math.min(x - it.x, it.x + w - x),
    ey = Math.min(y - it.y, it.y + d - y)
  if (ex < 0.08 || ey < 0.08) return null
  if (ex < 0.2 || ey < 0.2) return c[0]
  const along = it.r ? x - it.x : y - it.y
  return dfr(along * 2) < 0.5 ? c[1] : c[2]
}
function dormDrawWall(it) {
  const F = FURN[it.id],
    side = it.side,
    u0 = it.s + 0.1,
    u1 = it.s + F.s - 0.1,
    W = DORM_WALL[DROOM.house] || DORM_WALL.luna,
    sh = fshape(it.id),
    pl = fpal(it.id)
  if (sh === 'window') {
    dWallQuad(side, u0, u1, F.z0, F.z1, (u, z) => {
      const mid = (u0 + u1) / 2
      if (Math.abs(u - mid) * 12 < 0.7 || Math.abs(z - 32) < 0.8)
        return '#f7e7c4'
      const dm = Math.hypot((u - (u1 - 0.4)) * 12, z - 38.5)
      if (dm < 3.3) return dm < 2.2 ? '#fff3c4' : '#ffe08a'
      if (pl.snow) {
        if (z < F.z0 + 3) return '#eef4f2'
        if (dhs(Math.round(u * 24), Math.round(z / 2)) > 0.86) return '#ffffff'
      }
      if (dhs(Math.round(u * 12), Math.round(z)) > 0.93) return '#fff6c8'
      return z > 32 ? '#22306a' : '#1c2758'
    })
    dWallFrame(side, u0, u1, F.z0, F.z1, '#f7e7c4')
    dWallQuad(side, u0 - 0.28, u0 + 0.02, F.z0 - 4, F.z1 + 2, (u, z) =>
      dfr(u * 4) < 0.34 ? pl.curtain[0] : pl.curtain[1],
    )
    dWallQuad(side, u1 - 0.02, u1 + 0.28, F.z0 - 4, F.z1 + 2, (u, z) =>
      dfr(u * 4) < 0.34 ? pl.curtain[0] : pl.curtain[1],
    )
    dLine(dW(side, u0 - 0.4, F.z1 + 3), dW(side, u1 + 0.4, F.z1 + 3), '#f2d6a2')
  } else if (sh === 'frame') {
    const pts = [
      [0.2, 0.8],
      [0.45, 0.55],
      [0.7, 0.7],
      [0.8, 0.3],
      [0.35, 0.25],
    ].map(([a, b]) => [u0 + a * (u1 - u0), F.z0 + b * (F.z1 - F.z0)])
    dWallQuad(side, u0 + 0.05, u1 - 0.05, F.z0, F.z1, (u, z) => {
      for (const [a, b] of pts)
        if (Math.hypot((u - a) * 12, z - b) < 1.1) return pl.star
      for (let k = 0; k < pts.length - 1; k++) {
        const [a1, b1] = pts[k],
          [a2, b2] = pts[k + 1],
          ax = a1 * 12,
          bx = a2 * 12,
          uu = u * 12
        const t = Math.max(
          0,
          Math.min(
            1,
            ((uu - ax) * (bx - ax) + (z - b1) * (b2 - b1)) /
              ((bx - ax) ** 2 + (b2 - b1) ** 2),
          ),
        )
        if (
          Math.hypot(uu - (ax + t * (bx - ax)), z - (b1 + t * (b2 - b1))) < 0.45
        )
          return pl.line
      }
      return pl.bg
    })
    dWallFrame(side, u0 + 0.05, u1 - 0.05, F.z0, F.z1, pl.rim)
  } else if (sh === 'wshelf') {
    dWallQuad(side, u0, u1, F.z0, F.z0 + 2, '#8f5a3c')
    dLine(dW(side, u0, F.z0), dW(side, u1, F.z0), DV.OL)
    ;[
      ['#e05a5a', 0.1, 7],
      ['#5aa0e0', 0.25, 6],
      ['#f0c050', 0.4, 8],
      ['#6cc28a', 0.62, 5],
    ].forEach(([c, a, hgt]) =>
      dWallQuad(
        side,
        u0 + a * (u1 - u0),
        u0 + (a + 0.12) * (u1 - u0),
        F.z0 + 2,
        F.z0 + 2 + hgt,
        c,
      ),
    )
    const pu = u0 + 0.82 * (u1 - u0)
    dWallQuad(side, pu - 0.06, pu + 0.06, F.z0 + 2, F.z0 + 5, '#c8643c')
    dpx(
      Math.round(dW(side, pu, F.z0 + 7)[0]),
      Math.round(dW(side, pu, F.z0 + 7)[1]),
      '#5fbf6a',
    )
  } else if (sh === 'clock') {
    const cu = (u0 + u1) / 2,
      cz = (F.z0 + F.z1) / 2
    dWallQuad(side, it.s, it.s + F.s, F.z0 - 1, F.z1 + 1, (u, z) => {
      const r = Math.hypot((u - cu) * 12, z - cz)
      if (r > 5.5) return null
      if (r > 4.6) return pl.rim
      if (
        (Math.abs((u - cu) * 12) < 0.6 && z > cz && z < cz + 3.6) ||
        (Math.abs(z - cz) < 0.6 && (u - cu) * 12 > 0 && (u - cu) * 12 < 2.6)
      )
        return DV.OL
      return pl.face
    })
  } else if (sh === 'ball_wreath') {
    const cu = (u0 + u1) / 2,
      cz = (F.z0 + F.z1) / 2
    dWallQuad(side, u0, u1, F.z0, F.z1, (u, z) => {
      const du = (u - cu) * 12,
        dz = z - cz,
        r = Math.hypot(du, dz)
      if (dz < -4 && Math.abs(du) < 1.6 && dz > -8)
        return Math.abs(du) < 0.6 ? '#e0503a' : '#c23a30' // 리본 꼬리
      if (r > 6.6 || r < 3.4) return null
      if (dz < -5.2 && Math.abs(du) < 2.6) return '#e0503a' // 리본
      const h = dhs(Math.round(du * 2), Math.round(dz * 2))
      if (h > 0.9) return '#f2f4ff'
      if (h > 0.82) return '#e05a5a'
      return r > 5.4 ? '#3f7a5a' : h > 0.4 ? '#5a9a6e' : '#4a8a60'
    })
  } else if (sh === 'xm_star') {
    // 성야제: 벽에 매단 겨울 별 장식
    const cu = (u0 + u1) / 2,
      cz = F.z0 + 6
    dWallQuad(side, u0, u1, F.z0, F.z1, (u, z) => {
      const du = (u - cu) * 12,
        dz = z - cz
      if (Math.abs(du) < 0.5 && dz > 4.5) return '#c9a03a' // 매단 끈
      const a = Math.atan2(dz, du),
        r = Math.hypot(du, dz),
        R = 2.4 + 2.6 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3)
      if (r > R + 0.6) return null
      if (r > R - 0.5) return '#b8862a'
      return r < 1.4 ? '#fffbe0' : du + dz < 0 ? '#ffe9a0' : '#f5c542'
    })
  } else if (sh === 'xm_stocking') {
    // 성야제: 양말 걸이 (양말 셋)
    dLine(dW(side, u0, F.z1 - 1), dW(side, u1, F.z1 - 1), '#8a6a48')
    const cols = [
      ['#d9463c', '#b8342c'],
      ['#4f9a60', '#3c7a4a'],
      ['#e9e2d0', '#cfc5ae'],
    ]
    ;[0.2, 0.5, 0.8].forEach((t, k) => {
      const cu = u0 + (u1 - u0) * t,
        [c1, c2] = cols[k]
      dWallQuad(side, cu - 0.14, cu + 0.2, F.z0, F.z1 - 1, (u, z) => {
        const du = (u - cu) * 12,
          dz = z - F.z0
        if (dz > 11 && Math.abs(du) < 1.8) return '#ffffff' // 흰 테
        if (dz > 4 && dz <= 11 && Math.abs(du) < 1.6)
          return Math.round(dz) % 3 === 0 ? c2 : c1 // 다리
        if (dz <= 4 && du > -1.6 && du < 3.2 - dz * 0.2) return dz < 1 ? c2 : c1 // 발
        return null
      })
    })
  } else if (sh === 'flag') {
    const cu = (u0 + u1) / 2
    dWallQuad(side, u0 + 0.1, u1 - 0.1, F.z0, F.z1, (u, z) => {
      const du = Math.abs((u - cu) * 12)
      if (z < F.z0 + 2.5 && du > z - F.z0 - 0.5) return null
      const d = du + Math.abs(z - (F.z0 + F.z1) / 2 - 1)
      if (d < 3.2) return d < 1.6 ? '#fff3b0' : W.mark
      return W.flag
    })
    dLine(dW(side, u0, F.z1 + 0.5), dW(side, u1, F.z1 + 0.5), '#f2d6a2')
  }
}
function dormDrawGarland(it) {
  const bulbs = ['#ffd56b', '#ff9eb5', '#9ee6ff', '#b9f5a0']
  let prev = null,
    k = 0,
    n = 0
  for (let t = 0.2; t <= (DROOM.n || DORM_N) - 0.1; t += 0.15) {
    const z = DORM_WH - 6 - 3 * Math.sin(Math.PI * dfr(t / 1.4)),
      p = dW(it.side, t, z)
    if (prev) dLine(prev, p, '#3b2f5c')
    prev = p
    if (n++ % 3 === 1) {
      const c = bulbs[k++ % 4],
        x = Math.round(p[0]),
        y = Math.round(p[1])
      dctx.fillStyle = c + '44'
      dctx.fillRect(x - 2, y, 5, 5)
      dpx(x, y + 1, '#3b2f5c')
      dpx(x, y + 2, c)
      dpx(x - 1, y + 3, c)
      dpx(x, y + 3, c)
      dpx(x + 1, y + 3, c)
      dpx(x, y + 4, c)
      dpx(x - 1, y + 2, '#ffffff')
    }
  }
}
// 바닥 가구: (x0,y0)~(x1,y1) 칸 안에 그린다. 뒤쪽(벽 쪽)은 r=0이면 y0, r=1이면 x0
function dormDrawFloor(it) {
  const [w, d] = furnDims(it),
    x0 = it.x + 0.05,
    y0 = it.y + 0.05,
    x1 = it.x + w - 0.05,
    y1 = it.y + d - 0.05,
    rot = !!it.r
  const back = (t) => (rot ? [x0, y0, x0 + t, y1] : [x0, y0, x1, y0 + t]) // 뒤쪽 띠
  const front = (t) => (rot ? [x0 + t, y0, x1, y1] : [x0, y0 + t, x1, y1]) // 앞쪽 부분
  const B = (b, z0, z1, c1, c2, c3, ol) =>
    dBox(b[0], b[1], z0, b[2], b[3], z1, c1, c2, c3, ol)
  const C = fpal(it.id),
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2
  switch (fshape(it.id)) {
    case 'bed': {
      B(back(0.25), 0, 20, ...C.wood)
      {
        const hb = rot ? dP(x0 + 0.12, cy, 21) : dP(cx, y0 + 0.12, 21)
        dpx(Math.round(hb[0]), Math.round(hb[1]), C.gem)
      }
      B(front(0.25), 0, 7, ...C.frame)
      const mat = front(0.3)
      B(mat, 7, 10, ...C.sheet)
      const pl = rot
        ? [x0 + 0.35, y0 + 0.25, x0 + 0.85, y1 - 0.25]
        : [x0 + 0.25, y0 + 0.35, x1 - 0.25, y0 + 0.85]
      B(pl, 10, 13, ...C.pillow)
      const bl = front(1.1)
      dBox(
        bl[0] - 0.02,
        bl[1] - 0.02,
        7,
        bl[2] + 0.02,
        bl[3] + 0.02,
        11.5,
        (i, j) => {
          const [x, y] = dTopUV(i, j, 11.5)
          return (Math.floor(x * 5) + Math.floor(y * 5)) % 2
            ? C.blanket[0]
            : C.blanket[1]
        },
        C.blanket[2],
        C.blanket[3],
      )
      break
    }
    case 'desk': {
      ;[
        [x0 + 0.05, y0 + 0.05],
        [x1 - 0.2, y0 + 0.05],
        [x0 + 0.05, y1 - 0.2],
        [x1 - 0.2, y1 - 0.2],
      ].forEach(([a, b]) =>
        dBox(
          a,
          b,
          0,
          a + 0.15,
          b + 0.15,
          15,
          '#7f4c2c',
          '#7f4c2c',
          '#6b3f24',
          false,
        ),
      )
      B(
        rot
          ? [x1 - 0.8, y0 + 0.05, x1 - 0.05, y1 - 0.05]
          : [x0 + 0.05, y1 - 0.8, x1 - 0.05, y1 - 0.05],
        9,
        15,
        '#b97a4c',
        '#a86a44',
        '#8f5a3c',
      )
      dBox(x0, y0, 15, x1, y1, 17, '#c98a5a', '#a86a44', '#8f5a3c')
      if (!dTopsOf(it).length) {
        dBox(
          cx - 0.2,
          cy - 0.2,
          17,
          cx + 0.2,
          cy + 0.2,
          19,
          '#e05a5a',
          '#c24646',
          '#a33838',
        )
        dBox(
          cx - 0.18,
          cy - 0.16,
          19,
          cx + 0.18,
          cy + 0.16,
          20.5,
          '#5aa0e0',
          '#4688c8',
          '#3a72aa',
        )
      }
      break
    }
    case 'chair': {
      ;[
        [cx - 0.25, cy - 0.25],
        [cx + 0.17, cy - 0.25],
        [cx - 0.25, cy + 0.17],
        [cx + 0.17, cy + 0.17],
      ].forEach(([a, b]) =>
        dBox(
          a,
          b,
          0,
          a + 0.08,
          b + 0.08,
          9,
          '#8f5a3c',
          '#8f5a3c',
          '#6b3f24',
          false,
        ),
      )
      dBox(
        cx - 0.28,
        cy - 0.28,
        9,
        cx + 0.28,
        cy + 0.28,
        10.5,
        '#e0946c',
        '#c97f5a',
        '#a8653f',
      )
      if (rot)
        dBox(
          cx - 0.3,
          cy - 0.28,
          10.5,
          cx - 0.2,
          cy + 0.28,
          19,
          '#e0946c',
          '#c97f5a',
          '#a8653f',
        )
      else
        dBox(
          cx - 0.28,
          cy - 0.3,
          10.5,
          cx + 0.28,
          cy - 0.2,
          19,
          '#e0946c',
          '#c97f5a',
          '#a8653f',
        )
      break
    }
    case 'shelf': {
      dBox(x0, y0, 0, x1, y1, 40, ...C.wood)
      const books = (i, j, fx) => {
        const [u, z] = fx(i, j),
          s = z % 10
        if (s < 1.4) return C.plank
        const b = Math.floor(u * 9),
          hgt = 6.5 + dhs(b, Math.floor(z / 10)) * 2.5
        if (s > hgt) return C.inner
        return [
          '#e05a5a',
          '#5aa0e0',
          '#6cc28a',
          '#f0c050',
          '#b080e0',
          '#f08a5a',
        ][(b + Math.floor(z / 10)) % 6]
      }
      if (!rot)
        dFill(
          [
            dP(x1, y0 + 0.05, 1),
            dP(x1, y1 - 0.05, 1),
            dP(x1, y1 - 0.05, 39),
            dP(x1, y0 + 0.05, 39),
          ],
          (i, j) =>
            books(i, j, (i, j) => {
              const y = x1 - (i - DV.ox) / 12
              return [y, DV.oy + (x1 + y) * 6 - j]
            }),
        )
      else
        dFill(
          [
            dP(x0 + 0.05, y1, 1),
            dP(x1 - 0.05, y1, 1),
            dP(x1 - 0.05, y1, 39),
            dP(x0 + 0.05, y1, 39),
          ],
          (i, j) =>
            books(i, j, (i, j) => {
              const x = (i - DV.ox) / 12 + y1
              return [x, DV.oy + (x + y1) * 6 - j]
            }),
        )
      break
    }
    case 'wardrobe': {
      dBox(x0, y0, 0, x1, y1, 38, ...C.body)
      if (!rot) {
        const m = (y0 + y1) / 2
        dLine(dP(x1, m, 2), dP(x1, m, 36), C.line)
        ;[m - 0.12, m + 0.12].forEach((y) =>
          dpx(
            Math.round(dP(x1, y, 20)[0]),
            Math.round(dP(x1, y, 20)[1]),
            C.knob,
          ),
        )
      } else {
        const m = (x0 + x1) / 2
        dLine(dP(m, y1, 2), dP(m, y1, 36), C.line)
        ;[m - 0.12, m + 0.12].forEach((x) =>
          dpx(
            Math.round(dP(x, y1, 20)[0]),
            Math.round(dP(x, y1, 20)[1]),
            C.knob,
          ),
        )
      }
      dBox(x0 - 0.03, y0 - 0.03, 38, x1 + 0.03, y1 + 0.03, 40, ...C.top)
      break
    }
    case 'lamp': {
      const c = dP(cx, cy, 24)
      dctx.fillStyle = C.glow
      dctx.beginPath()
      dctx.arc(c[0], c[1] + 6, 12, 0, 7)
      dctx.fill()
      dBox(cx - 0.18, cy - 0.18, 0, cx + 0.18, cy + 0.18, 2, ...C.base)
      dLine(dP(cx, cy, 2), dP(cx, cy, 24), C.base[2])
      dBox(cx - 0.25, cy - 0.25, 24, cx + 0.25, cy + 0.25, 30, ...C.shade)
      break
    }
    case 'table': {
      dBox(cx - 0.2, cy - 0.2, 0, cx + 0.2, cy + 0.2, 1, C.leg, C.leg, C.leg)
      dBox(
        cx - 0.06,
        cy - 0.06,
        1,
        cx + 0.06,
        cy + 0.06,
        10,
        C.leg,
        C.leg,
        C.leg,
        false,
      )
      dBox(cx - 0.38, cy - 0.38, 10, cx + 0.38, cy + 0.38, 12, ...C.top)
      dBox(
        cx - 0.08,
        cy - 0.08,
        12,
        cx + 0.08,
        cy + 0.08,
        14,
        '#fff4e0',
        '#ecdcc2',
        '#d8c5a8',
      )
      break
    }
    case 'chest': {
      dBox(
        x0 + 0.1,
        y0 + 0.15,
        0,
        x1 - 0.1,
        y1 - 0.15,
        8,
        '#a86a44',
        '#8f5a3c',
        '#7a4a2c',
      )
      dBox(
        x0 + 0.08,
        y0 + 0.13,
        8,
        x1 - 0.08,
        y1 - 0.13,
        10,
        '#b97a4c',
        '#a86a44',
        '#8f5a3c',
      )
      const p = dP(x1 - 0.1, (y0 + y1) / 2, 7)
      dpx(Math.round(p[0]), Math.round(p[1]), '#f5c542')
      break
    }
    case 'cushion':
      dBox(
        x0 + 0.12,
        y0 + 0.12,
        0,
        x1 - 0.12,
        y1 - 0.12,
        3.5,
        '#e8a0b4',
        '#d9889e',
        '#c27389',
      )
      break
    case 'petbed': {
      dBox(
        x0 + 0.08,
        y0 + 0.08,
        0,
        x1 - 0.08,
        y1 - 0.08,
        4.5,
        '#c9b6e8',
        '#b39fd6',
        '#9c88c0',
      )
      dBox(
        x0 + 0.22,
        y0 + 0.22,
        4.5,
        x1 - 0.22,
        y1 - 0.22,
        5,
        '#fff1d6',
        '#ecdcc2',
        '#d8c5a8',
        false,
      )
      break
    }
    case 'plant': {
      dBox(cx - 0.25, cy - 0.25, 0, cx + 0.25, cy + 0.25, 7, ...C.pot)
      const pb = dP(cx, cy, 8)
      ;[
        [-7, -2],
        [-4, -7],
        [0, -10],
        [4, -6],
        [6, -1],
        [-1, -4],
        [2, -13],
        [-6, -10],
        [3, -2],
      ].forEach(([dx, dy], k) => {
        const x = Math.round(pb[0]) + dx,
          y = Math.round(pb[1]) + dy
        dctx.fillStyle = DV.OL
        dctx.fillRect(x - 1, y - 1, 5, 4)
        dctx.fillStyle = k % 2 ? C.leaves[0] : C.leaves[1]
        dctx.fillRect(x, y, 3, 2)
        dpx(x + 1, y, C.leaves[2])
      })
      break
    }
    case 'cauldron': {
      ;[
        [-0.24, -0.02],
        [-0.02, -0.24],
        [0.16, 0.16],
      ].forEach(([a, b]) =>
        dBox(
          cx + a - 0.04,
          cy + b - 0.04,
          0,
          cx + a + 0.04,
          cy + b + 0.04,
          3,
          '#2f2a3b',
          '#2f2a3b',
          '#211b30',
          false,
        ),
      )
      const c = dP(cx, cy, 8),
        ox = Math.round(c[0]),
        oy = Math.round(c[1])
      for (let j = -6; j <= 6; j++)
        for (let i = -7; i <= 7; i++) {
          const d = Math.hypot(i / 7.2, j / 5.6)
          if (d > 1 || j < -2) continue
          dpx(
            ox + i,
            oy + j,
            d > 0.86
              ? '#211b30'
              : i + j < -3
                ? '#625b7a'
                : i > 3
                  ? '#2f2a3b'
                  : '#4a4458',
          )
        }
      const t = dP(cx, cy, 11),
        tx = Math.round(t[0]),
        ty = Math.round(t[1])
      for (let j = -3; j <= 3; j++)
        for (let i = -7; i <= 7; i++) {
          const d = Math.hypot(i / 7, j / 3.2)
          if (d > 1) continue
          dpx(
            tx + i,
            ty + j,
            d > 0.78
              ? j < 0
                ? '#7a7392'
                : '#3b3548'
              : i < -1 && j < 0
                ? '#b9f5a0'
                : dhs(i, j) > 0.8
                  ? '#8fe09a'
                  : '#6cc28a',
          )
        }
      ;[
        [-2, -4],
        [2, -6],
        [0, -8],
      ].forEach(([i, j]) => dpx(tx + i, ty + j, '#b9f5a0'))
      break
    }
    case 'snowman': {
      const ball = (z, r, ol) => {
        const c = dP(cx, cy, z)
        for (let j = -r; j <= r; j++)
          for (let i = -r; i <= r; i++) {
            const d = Math.hypot(i, j * 1.05)
            if (d <= r)
              dpx(
                Math.round(c[0]) + i,
                Math.round(c[1]) + j,
                d > r - 1 ? ol : i + j < -r * 0.6 ? '#ffffff' : '#eef3f2',
              )
          }
      }
      ball(6, 6, '#9fb3b0')
      ball(15, 4, '#9fb3b0')
      const hd = dP(cx, cy, 15)
      dpx(Math.round(hd[0]) - 1, Math.round(hd[1]) - 1, DV.OL)
      dpx(Math.round(hd[0]) + 2, Math.round(hd[1]) - 1, DV.OL)
      dpx(Math.round(hd[0]), Math.round(hd[1]) + 1, '#f08a3a')
      dpx(Math.round(hd[0]) + 1, Math.round(hd[1]) + 1, '#f08a3a')
      dBox(
        cx - 0.14,
        cy - 0.14,
        19,
        cx + 0.14,
        cy + 0.14,
        23,
        '#3b3052',
        '#2c2440',
        '#211b30',
      )
      const sc = dP(cx, cy, 11)
      dctx.fillStyle = '#d9564a'
      dctx.fillRect(Math.round(sc[0]) - 3, Math.round(sc[1]), 7, 2)
      break
    }
    case 'telescope': {
      ;[
        [-0.25, -0.2],
        [0.2, -0.2],
        [0, 0.25],
      ].forEach(([a, b]) =>
        dLine(dP(cx + a, cy + b, 0), dP(cx, cy, 16), '#6b5238'),
      )
      dBox(
        cx - 0.3,
        cy - 0.07,
        16,
        cx + 0.32,
        cy + 0.07,
        20,
        '#e3c38f',
        '#c9a85a',
        '#a8893e',
      )
      dBox(
        cx + 0.32,
        cy - 0.1,
        15.5,
        cx + 0.4,
        cy + 0.1,
        20.5,
        '#f2d6a2',
        '#d9b46a',
        '#b8944a',
      )
      break
    }
    case 'globe': {
      dBox(
        cx - 0.2,
        cy - 0.2,
        0,
        cx + 0.2,
        cy + 0.2,
        2,
        '#8a6a48',
        '#6b5238',
        '#5a4430',
      )
      dLine(dP(cx, cy, 2), dP(cx, cy, 8), '#5a4430')
      const c = dP(cx, cy, 14),
        r = 6
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const d = Math.hypot(i, j)
          if (d > r) continue
          dpx(
            Math.round(c[0]) + i,
            Math.round(c[1]) + j,
            d > r - 1
              ? DV.OL
              : dhs(i + 7, j + 3) > 0.62
                ? '#6cc28a'
                : i + j < -3
                  ? '#7fb6e6'
                  : '#5a9ad0',
          )
        }
      for (let t = -r; t <= r; t++)
        dpx(
          Math.round(c[0]) + t,
          Math.round(c[1]) + Math.round(t * 0.35),
          '#e3c38f',
        )
      break
    }
    case 'fireplace': {
      dBox(x0, y0, 0, x1, y1, 24, '#b0735a', '#9a6048', '#7f4c38')
      dBox(
        x0 - 0.04,
        y0 - 0.04,
        24,
        x1 + 0.04,
        y1 + 0.04,
        26,
        '#f2d6a2',
        '#d9b46a',
        '#b8944a',
      )
      // 불 아궁이: 앞면(r=0이면 y=y1 면, r=1이면 x=x1 면)
      const face = rot
        ? (t, z) => dP(x1, y0 + t * (y1 - y0), z)
        : (t, z) => dP(x0 + t * (x1 - x0), y1, z)
      dFill(
        [face(0.25, 1), face(0.75, 1), face(0.75, 14), face(0.25, 14)],
        '#2b1a14',
      )
      for (let k = 0; k < 14; k++) {
        const t = 0.3 + 0.4 * dhs(k, 3),
          z = 2 + 9 * dhs(k, 7),
          p = face(t, z)
        dpx(
          Math.round(p[0]),
          Math.round(p[1]),
          z > 8 ? '#ffd56b' : k % 2 ? '#f08a3a' : '#e0503a',
        )
      }
      const g = face(0.5, 6)
      dctx.fillStyle = 'rgba(255,170,90,0.16)'
      dctx.beginPath()
      dctx.arc(g[0], g[1] + 8, 14, 0, 7)
      dctx.fill()
      break
    }
    case 'tower_model': {
      dBox(
        cx - 0.3,
        cy - 0.3,
        0,
        cx + 0.3,
        cy + 0.3,
        3,
        '#8a6a48',
        '#6b5238',
        '#5a4430',
      )
      dBox(
        cx - 0.2,
        cy - 0.2,
        3,
        cx + 0.2,
        cy + 0.2,
        18,
        '#c9c2d6',
        '#a9a1bc',
        '#8a8299',
      )
      dBox(
        cx - 0.15,
        cy - 0.15,
        18,
        cx + 0.15,
        cy + 0.15,
        28,
        '#d8d2e2',
        '#bdb6cc',
        '#9c94ad',
      )
      dBox(
        cx - 0.09,
        cy - 0.09,
        28,
        cx + 0.09,
        cy + 0.09,
        34,
        '#eae6f0',
        '#cfc8dd',
        '#ada5bd',
      )
      const t = dP(cx, cy, 37)
      ;[
        [0, 0],
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ].forEach(([a, b]) =>
        dpx(Math.round(t[0]) + a, Math.round(t[1]) + b, '#f5c542'),
      )
      break
    }
    case 'fishtank': {
      dBox(
        cx - 0.38,
        cy - 0.3,
        0,
        cx + 0.38,
        cy + 0.3,
        8,
        '#8f5a3c',
        '#7a4a2c',
        '#6b3f24',
      )
      dBox(
        cx - 0.36,
        cy - 0.28,
        8,
        cx + 0.36,
        cy + 0.28,
        19,
        '#bfe6f2',
        '#7fc6e0',
        '#5fb0d0',
      )
      ;[
        [cx - 0.1, cy + 0.28, 13, '#f08a3a'],
        [cx + 0.15, cy + 0.28, 11, '#f5c542'],
        [cx + 0.36, cy - 0.05, 14, '#e05a8a'],
      ].forEach(([a, b, z, c]) => {
        const p = dP(a, b, z)
        dpx(Math.round(p[0]), Math.round(p[1]), c)
        dpx(Math.round(p[0]) + 1, Math.round(p[1]), c)
      })
      break
    }
    case 'crystal_lamp': {
      dBox(
        cx - 0.2,
        cy - 0.2,
        0,
        cx + 0.2,
        cy + 0.2,
        4,
        '#4a4458',
        '#3b3548',
        '#2f2a3b',
      )
      const c = dP(cx, cy, 13)
      dctx.fillStyle = 'rgba(190,150,255,0.2)'
      dctx.beginPath()
      dctx.arc(c[0], c[1], 11, 0, 7)
      dctx.fill()
      for (let j = -8; j <= 8; j++) {
        const w = 4 - Math.abs(j) / 2
        for (let i = -Math.floor(w); i <= Math.floor(w); i++)
          dpx(
            Math.round(c[0]) + i,
            Math.round(c[1]) + j,
            i === -Math.floor(w) || i === Math.floor(w)
              ? '#6b4cc2'
              : i < 0
                ? '#c9a8ff'
                : '#9a78e6',
          )
      }
      break
    }
    case 'ball_chandelier': {
      dLine(dP(cx, cy, 56), dP(cx, cy, 42), '#a8893e')
      const g = dP(cx, cy, 38)
      dctx.fillStyle = 'rgba(255,230,160,0.18)'
      dctx.beginPath()
      dctx.arc(g[0], g[1] + 4, 15, 0, 7)
      dctx.fill()
      dBox(
        cx - 0.3,
        cy - 0.3,
        38,
        cx + 0.3,
        cy + 0.3,
        40,
        '#ffe08a',
        '#f5c542',
        '#d9a82a',
      )
      dBox(
        cx - 0.1,
        cy - 0.1,
        40,
        cx + 0.1,
        cy + 0.1,
        42,
        '#ffe08a',
        '#f5c542',
        '#d9a82a',
        false,
      )
      ;[
        [-0.24, -0.24],
        [0.24, -0.24],
        [-0.24, 0.24],
        [0.24, 0.24],
      ].forEach(([a, b]) => {
        dBox(
          cx + a - 0.04,
          cy + b - 0.04,
          40,
          cx + a + 0.04,
          cy + b + 0.04,
          43,
          '#fff8e8',
          '#f2e6cc',
          '#d8c8a8',
          false,
        )
        const f = dP(cx + a, cy + b, 45)
        dpx(Math.round(f[0]), Math.round(f[1]), '#ffd56b')
        dpx(Math.round(f[0]), Math.round(f[1]) - 1, '#fff3c4')
      })
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2,
          p = dP(cx + Math.cos(a) * 0.28, cy + Math.sin(a) * 0.28, 35)
        dpx(Math.round(p[0]), Math.round(p[1]), '#cfe0ff')
        dpx(Math.round(p[0]), Math.round(p[1]) + 1, '#ffffff')
      }
      break
    }
    case 'ball_candle': {
      dBox(
        cx - 0.2,
        cy - 0.2,
        0,
        cx + 0.2,
        cy + 0.2,
        2,
        '#f5c542',
        '#d9a82a',
        '#b8862a',
      )
      dLine(dP(cx, cy, 2), dP(cx, cy, 20), '#c9a03a')
      dLine(dP(cx - 0.3, cy + 0.3, 20), dP(cx + 0.3, cy - 0.3, 20), '#c9a03a')
      ;[
        [-0.3, 0.3, 20],
        [0, 0, 23],
        [0.3, -0.3, 20],
      ].forEach(([a, b, z]) => {
        dBox(
          cx + a - 0.05,
          cy + b - 0.05,
          z,
          cx + a + 0.05,
          cy + b + 0.05,
          z + 5,
          '#fff8e8',
          '#f2e6cc',
          '#d8c8a8',
          false,
        )
        const f = dP(cx + a, cy + b, z + 7)
        dpx(Math.round(f[0]), Math.round(f[1]), '#ffd56b')
        dpx(Math.round(f[0]), Math.round(f[1]) - 1, '#fff3c4')
        dctx.fillStyle = 'rgba(255,220,140,0.14)'
        dctx.beginPath()
        dctx.arc(f[0], f[1], 6, 0, 7)
        dctx.fill()
      })
      break
    }
    case 'ball_piano': {
      const legs = rot
        ? [
            [x0 + 0.1, y0 + 0.1],
            [x0 + 0.1, y1 - 0.2],
            [x1 - 0.2, (y0 + y1) / 2],
          ]
        : [
            [x0 + 0.1, y0 + 0.1],
            [x1 - 0.2, y0 + 0.1],
            [(x0 + x1) / 2, y1 - 0.2],
          ]
      legs.forEach(([a, b]) =>
        dBox(
          a,
          b,
          0,
          a + 0.1,
          b + 0.1,
          9,
          '#bfe3f2',
          '#9fcde3',
          '#7fb3cc',
          false,
        ),
      )
      dBox(x0, y0, 9, x1, y1, 17, '#e9f7fc', '#c9e8f4', '#a9d4e8')
      // 건반: 앞쪽 가장자리에 흰 건반과 검은 건반
      const n = 14
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n,
          p = rot
            ? dP(x1, y0 + t * (y1 - y0), 13)
            : dP(x0 + t * (x1 - x0), y1, 13)
        dpx(Math.round(p[0]), Math.round(p[1]), '#ffffff')
        if (k % 7 !== 2 && k % 7 !== 6)
          dpx(Math.round(p[0]), Math.round(p[1]) - 1, '#3b4a66')
      }
      // 반쯤 열린 뚜껑
      const lid = rot
        ? [
            dP(x0, y0, 17),
            dP(x0, y1, 17),
            dP(x0 + 0.45, y1, 27),
            dP(x0 + 0.45, y0, 27),
          ]
        : [
            dP(x0, y0, 17),
            dP(x1, y0, 17),
            dP(x1, y0 + 0.45, 27),
            dP(x0, y0 + 0.45, 27),
          ]
      dFill(lid, (i, j) =>
        dhs(Math.round(i / 3), Math.round(j / 3)) > 0.8 ? '#e9f7fc' : '#a9d4e8',
      )
      lid.forEach((a, k) => dLine(a, lid[(k + 1) % 4], '#6f9fbf'))
      const st = rot
        ? [dP(x0 + 0.45, (y0 + y1) / 2, 17), dP(x0 + 0.45, (y0 + y1) / 2, 27)]
        : [dP((x0 + x1) / 2, y0 + 0.45, 17), dP((x0 + x1) / 2, y0 + 0.45, 27)]
      dLine(st[0], st[1], '#6f9fbf')
      for (let k = 0; k < 6; k++) {
        const p = dP(
          x0 + dhs(k, 1) * (x1 - x0),
          y0 + dhs(1, k) * (y1 - y0),
          18 + dhs(k, k) * 6,
        )
        dpx(Math.round(p[0]), Math.round(p[1]), '#ffffff')
      }
      break
    }
    case 'xm_tree': {
      // 성야제: 작은 별 트리
      dBox(
        cx - 0.24,
        cy - 0.24,
        0,
        cx + 0.24,
        cy + 0.24,
        5,
        '#b8443a',
        '#9a372f',
        '#7a2c25',
      )
      dBox(
        cx - 0.05,
        cy - 0.05,
        5,
        cx + 0.05,
        cy + 0.05,
        9,
        '#7a5a3a',
        '#6b4c30',
        '#5a4026',
      )
      const base = dP(cx, cy, 9),
        bx = Math.round(base[0]),
        by = Math.round(base[1])
      for (let j = 0; j < 28; j++) {
        const tier = j < 10 ? j : j < 19 ? j - 6 : j - 11,
          w = Math.floor(tier * 0.55) + 1
        for (let i = -w; i <= w; i++) {
          const y = by - 28 + j
          dpx(
            bx + i,
            y,
            Math.abs(i) === w
              ? '#2c5a3a'
              : dhs(i, j) > 0.86
                ? '#7fc08a'
                : i < 0
                  ? '#4f9a60'
                  : '#3f8a52',
          )
        }
      }
      const bulbs = ['#ffd56b', '#ff8a8a', '#9ee6ff', '#f2f4ff']
      for (let k = 0; k < 9; k++) {
        const j = 6 + Math.floor(dhs(k, 9) * 20),
          tier = j < 10 ? j : j < 19 ? j - 6 : j - 11,
          w = Math.floor(tier * 0.55)
        dpx(bx + Math.round((dhs(9, k) * 2 - 1) * w), by - 28 + j, bulbs[k % 4])
      }
      dctx.fillStyle = 'rgba(255,230,150,0.18)'
      dctx.beginPath()
      dctx.arc(bx, by - 30, 6, 0, 7)
      dctx.fill()
      ;[
        [0, 0],
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [0, -2],
      ].forEach(([a, b]) =>
        dpx(bx + a, by - 30 + b, b === 0 && a === 0 ? '#fffbe0' : '#f5c542'),
      )
      break
    }
    case 'xm_sled': {
      // 성야제: 선물 썰매
      const run = (a) =>
        rot
          ? dLine(dP(x0 + a, y0 + 0.05, 1), dP(x0 + a, y1 + 0.05, 1), '#c9a03a')
          : dLine(dP(x0 + 0.05, y0 + a, 1), dP(x1 + 0.05, y0 + a, 1), '#c9a03a')
      run(0.2)
      run(0.75)
      dBox(
        cx - 0.36,
        cy - 0.28,
        2,
        cx + 0.36,
        cy + 0.28,
        7,
        '#c23a30',
        '#a32e26',
        '#86241e',
      )
      dBox(
        cx - 0.26,
        cy - 0.2,
        7,
        cx - 0.02,
        cy + 0.02,
        13,
        '#4f9a60',
        '#3c7a4a',
        '#2f6a3c',
      )
      dBox(
        cx + 0.02,
        cy - 0.18,
        7,
        cx + 0.26,
        cy + 0.14,
        11,
        '#f2f4ff',
        '#d8dcef',
        '#b9bfd8',
      )
      dBox(
        cx - 0.1,
        cy + 0.04,
        7,
        cx + 0.14,
        cy + 0.24,
        10,
        '#f5c542',
        '#d9a82a',
        '#b8862a',
      )
      const r1 = dP(cx - 0.14, cy - 0.09, 13)
      dpx(Math.round(r1[0]), Math.round(r1[1]), '#f5c542')
      dpx(Math.round(r1[0]), Math.round(r1[1]) - 1, '#f5c542')
      const r2 = dP(cx + 0.14, cy - 0.02, 11)
      dpx(Math.round(r2[0]), Math.round(r2[1]), '#d9463c')
      break
    }
    case 'trophy': {
      dBox(
        cx - 0.25,
        cy - 0.25,
        0,
        cx + 0.25,
        cy + 0.25,
        6,
        '#4a3d66',
        '#3b3052',
        '#2c2440',
      )
      dBox(
        cx - 0.06,
        cy - 0.06,
        6,
        cx + 0.06,
        cy + 0.06,
        10,
        '#d9b46a',
        '#c9a85a',
        '#a8893e',
      )
      dBox(
        cx - 0.22,
        cy - 0.22,
        10,
        cx + 0.22,
        cy + 0.22,
        18,
        '#ffe08a',
        '#f5c542',
        '#d9a82a',
      )
      break
    }
  }
}
function dormHull(it) {
  // 바닥 가구가 화면에서 차지하는 모양 (누르기 판정)
  const F = FURN[it.id],
    [w, d] = furnDims(it),
    h = F.h || 4,
    x0 = it.x,
    y0 = it.y,
    x1 = it.x + w,
    y1 = it.y + d
  return [
    dP(x0, y0, h),
    dP(x1, y0, h),
    dP(x1, y0, 0),
    dP(x1, y1, 0),
    dP(x0, y1, 0),
    dP(x0, y1, h),
  ]
}
// 바닥 가구를 뒤에서 앞 순서로: 한 가구가 다른 가구보다 x나 y 쪽으로 완전히 뒤에 있으면 먼저 그린다.
// (가운데 점 순서로만 정렬하면 긴 가구(침대·옷장·책상)와 그 옆 가구의 앞뒤가 뒤바뀌어 겹쳐 보인다)
function dormFloorOrder(items) {
  const L = (items || [])
    .filter((it) => FURN[it.id] && FURN[it.id].kind === 'floor')
    .map((it) => {
      const [w, d] = furnDims(it)
      return {
        it,
        x0: it.x,
        y0: it.y,
        x1: it.x + w,
        y1: it.y + d,
        c: it.x + w / 2 + it.y + d / 2,
      }
    })
  const behind = (a, b) =>
    (a.x1 <= b.x0 && a.y0 < b.y1 && b.y0 < a.y1) ||
    (a.y1 <= b.y0 && a.x0 < b.x1 && b.x0 < a.x1) ||
    (a.x1 <= b.x0 && a.y1 <= b.y0)
  const n = L.length,
    inn = new Array(n).fill(0),
    out = L.map(() => [])
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (i !== j && behind(L[i], L[j]) && !behind(L[j], L[i])) {
        out[i].push(j)
        inn[j]++
      }
  const done = new Array(n).fill(false),
    res = []
  for (let k = 0; k < n; k++) {
    let pick = -1
    for (let i = 0; i < n; i++)
      if (!done[i] && inn[i] === 0 && (pick < 0 || L[i].c < L[pick].c)) pick = i
    if (pick < 0) {
      for (let i = 0; i < n; i++)
        if (!done[i] && (pick < 0 || L[i].c < L[pick].c)) pick = i
    } // 혹시 순환이 생기면 가운데 점 순서로
    done[pick] = true
    res.push(L[pick].it)
    for (const j of out[pick]) inn[j]--
  }
  return res
}
function dormDraw() {
  const cv = document.getElementById('dorm-cv')
  if (!cv || !me) return
  dctx = cv.getContext('2d')
  dctx.clearRect(0, 0, cv.width, cv.height)
  const R = dorm.visit
    ? dorm.vdata && dorm.vdata.items
      ? { items: dorm.vdata.items.filter((it) => FURN[it.id]) }
      : { items: [] }
    : myRoom()
  const N = roomN(dorm.visit ? dorm.vdata : R)
  DROOM = {
    items: R.items,
    n: N,
    house: dorm.visit ? (dorm.vdata && dorm.vdata.house) || 'luna' : me.house,
    look: dorm.visit ? dorm.vdata && dorm.vdata.look : R.look,
  }
  if (cv.width !== dormCvW(N) || cv.height !== dormCvH(N)) {
    cv.width = dormCvW(N)
    cv.height = dormCvH(N)
    cv.style.width = dormCvW(N) * 3 + 'px'
    dctx = cv.getContext('2d')
  }
  DV.ox = dormCvW(N) / 2
  dormDrawRoom()
  R.items
    .filter((it) => FURN[it.id].kind === 'wall')
    .forEach((it) => {
      dWithColor(it, dormDrawWall)
      dormDrawTops(it)
    })
  R.items
    .filter((it) => FURN[it.id].kind === 'garland')
    .forEach(dormDrawGarland)
  dormFloorOrder(R.items).forEach((it) => {
    dWithColor(it, dormDrawFloor)
    dormDrawTops(it)
  })
  // 세트 5개를 모두 놓으면 방 안에 세트 빛깔의 반짝임 (첫눈은 눈송이)
  for (const k in DSETS)
    if (dormSetCount(k, R.items) >= 5) {
      const c = DSETS[k].c
      for (let n = 0; n < (k === 'snow' ? 40 : 18); n++) {
        const p = dP(
            0.4 + (DROOM.n - 0.6) * dhs(n, k.length),
            0.4 + (DROOM.n - 0.6) * dhs(k.length, n),
            8 + 44 * dhs(n * 3, 7),
          ),
          x = Math.round(p[0]),
          y = Math.round(p[1])
        dpx(x, y, c)
        if (k !== 'snow' && n % 3 === 0) {
          dpx(x - 1, y, c + '99')
          dpx(x + 1, y, c + '99')
          dpx(x, y - 1, c + '99')
          dpx(x, y + 1, c + '99')
        }
      }
    }
  // 고른 가구 표시
  const s = dorm.visit ? null : R.items.find((it) => it.u === dorm.sel)
  if (s) {
    const F = FURN[s.id]
    if (F.kind === 'floor' || F.kind === 'rug') {
      const [w, d] = furnDims(s)
      ;[
        [dP(s.x, s.y, 0), dP(s.x + w, s.y, 0)],
        [dP(s.x + w, s.y, 0), dP(s.x + w, s.y + d, 0)],
        [dP(s.x + w, s.y + d, 0), dP(s.x, s.y + d, 0)],
        [dP(s.x, s.y + d, 0), dP(s.x, s.y, 0)],
      ].forEach(([a, b]) => dLine(a, b, '#7ee0ff'))
    } else if (F.kind === 'wall')
      dWallFrame(s.side, s.s, s.s + F.s, F.z0 - 2, F.z1 + 2, '#7ee0ff')
    else {
      const p = dW(s.side, 3, DORM_WH - 3)
      dLine(
        dW(s.side, 0.2, DORM_WH - 2),
        dW(s.side, 5.8, DORM_WH - 2),
        '#7ee0ff',
      )
    }
  }
  // 채도를 조금 낮춰 차분한 톤으로
  const im = dctx.getImageData(0, 0, cv.width, cv.height),
    px = im.data,
    S = 0.32
  for (let k = 0; k < px.length; k += 4) {
    if (!px[k + 3]) continue
    const l = 0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]
    px[k] += (l - px[k]) * S
    px[k + 1] += (l - px[k + 1]) * S
    px[k + 2] += (l - px[k + 2]) * S
  }
  dctx.putImageData(im, 0, 0)
}

/* ---- 누르기: 캔버스 좌표 → 가구 / 바닥 칸 / 벽 칸 ---- */
function dormHit(i, j) {
  const R = DROOM || myRoom(),
    N = dN()
  const floors = dormFloorOrder(R.items).reverse() // 앞에 있는 가구부터 누르기 판정
  for (const it of floors) if (dIn(dormHull(it), i, j)) return { item: it }
  for (const it of R.items.filter((it) => FURN[it.id].kind === 'wall')) {
    const F = FURN[it.id]
    if (
      dIn(
        [
          dW(it.side, it.s, F.z0 - 2),
          dW(it.side, it.s + F.s, F.z0 - 2),
          dW(it.side, it.s + F.s, F.z1 + 2),
          dW(it.side, it.s, F.z1 + 2),
        ],
        i,
        j,
      )
    )
      return { item: it }
  }
  if (dIn([dP(0, 0, 0), dP(N, 0, 0), dP(N, N, 0), dP(0, N, 0)], i, j)) {
    const [x, y] = dTopUV(i, j, 0),
      tx = Math.floor(x),
      ty = Math.floor(y)
    const rug = R.items.find(
      (it) =>
        FURN[it.id].kind === 'rug' &&
        (() => {
          const [w, d] = furnDims(it)
          return tx >= it.x && ty >= it.y && tx < it.x + w && ty < it.y + d
        })(),
    )
    return {
      tile: [
        Math.max(0, Math.min(N - 1, tx)),
        Math.max(0, Math.min(N - 1, ty)),
      ],
      rug,
    }
  }
  for (const side of ['R', 'L']) {
    const poly =
      side === 'R'
        ? [dP(0, 0, 0), dP(N, 0, 0), dP(N, 0, DORM_WH), dP(0, 0, DORM_WH)]
        : [dP(0, 0, 0), dP(0, N, 0), dP(0, N, DORM_WH), dP(0, 0, DORM_WH)]
    if (dIn(poly, i, j)) {
      const [u, z] = dWU(side, i, j)
      const gar =
        z > DORM_WH - 10
          ? R.items.find(
              (it) => FURN[it.id].kind === 'garland' && it.side === side,
            )
          : null
      return gar
        ? { item: gar }
        : { wall: side, s: Math.max(0, Math.min(N - 1, Math.floor(u))) }
    }
  }
  return null
}
function dormTileAt(i, j) {
  const N = dN()
  if (!dIn([dP(0, 0, 0), dP(N, 0, 0), dP(N, N, 0), dP(0, N, 0)], i, j))
    return null
  const [x, y] = dTopUV(i, j, 0)
  return [
    Math.max(0, Math.min(N - 1, Math.floor(x))),
    Math.max(0, Math.min(N - 1, Math.floor(y))),
  ]
}
function dormWallAt(i, j) {
  const N = dN()
  for (const side of ['R', 'L']) {
    const poly =
      side === 'R'
        ? [dP(0, 0, 0), dP(N, 0, 0), dP(N, 0, DORM_WH), dP(0, 0, DORM_WH)]
        : [dP(0, 0, 0), dP(0, N, 0), dP(0, N, DORM_WH), dP(0, 0, DORM_WH)]
    if (dIn(poly, i, j)) {
      const [u] = dWU(side, i, j)
      return { side, s: Math.max(0, Math.min(N - 1, Math.floor(u))) }
    }
  }
  return null
}
function dormClickCanvas(ev) {
  const cv = ev.target,
    r = cv.getBoundingClientRect(),
    i = ((ev.clientX - r.left) / r.width) * cv.width,
    j = ((ev.clientY - r.top) / r.height) * cv.height
  const R = myRoom(),
    h = dormHit(i, j)
  if (dorm.visit || !dorm.edit) {
    if (h && h.item)
      toast(`${FURN[h.item.id].name} · 아늑함 +${FURN[h.item.id].pts}`)
    return
  }
  if (dorm.pick) {
    // 보관함에서 고른 가구(또는 옮기는 가구)를 놓는다
    const id = dorm.pick.id,
      F = FURN[id],
      moving = dorm.pick.move
        ? R.items.find((it) => it.u === dorm.pick.move)
        : null
    if (F.kind === 'prop') {
      const tgt = h && h.item
      if (!tgt) {
        toast('소품을 올릴 가구를 눌러 주세요.')
        return
      }
      if (propPut(tgt, id)) {
        dorm.sel = tgt.u
        dorm.pick = null
        dormRecord()
        save()
        render()
      }
      return
    }
    // 놓을 때는 가구에 가려진 곳이라도 누른 자리의 바닥 칸·벽 칸을 그대로 쓴다
    let it = null
    if (F.kind === 'floor' || F.kind === 'rug') {
      const t = dormTileAt(i, j)
      if (!t) {
        toast('바닥 칸을 눌러 주세요.')
        return
      }
      const [w, d] = furnDims({ id, r: dorm.pick.r || 0 })
      it = {
        id,
        x: Math.min(t[0], dN() - w),
        y: Math.min(t[1], dN() - d),
        r: dorm.pick.r || 0,
      }
    } else {
      const wl = dormWallAt(i, j)
      if (!wl) {
        toast('벽을 눌러 주세요.')
        return
      }
      it =
        F.kind === 'garland'
          ? { id, side: wl.side }
          : { id, side: wl.side, s: Math.min(wl.s, dN() - F.s) }
    }
    if (!dormFree(it, moving)) {
      toast('다른 가구와 겹쳐요. 빈 곳을 골라 주세요.')
      return
    }
    if (moving) {
      Object.assign(moving, it)
      dorm.sel = moving.u
    } else {
      R.inv[id]--
      if (R.inv[id] <= 0) delete R.inv[id]
      it.u = ++R.seq
      R.items.push(it)
      dorm.sel = it.u
    }
    dorm.pick = null
    dormRecord()
    save()
    render()
    return
  }
  dorm.sel = h && h.item ? h.item.u : h && h.rug ? h.rug.u : null
  dorm.ptop = null
  render()
}
function dormAction(a, id) {
  const R = myRoom(),
    sel = R.items.find((it) => it.u === dorm.sel)
  if (a === 'edit') {
    dorm.edit = !dorm.edit
    dorm.pick = null
    dorm.sel = null
  } else if (a === 'tab') {
    dorm.tab = id
  } else if (a === 'grid') {
    dorm.grid = !dorm.grid
  } else if (a === 'ptop' && sel) {
    if (propPut(sel, id)) {
      dormRecord()
      save()
    }
  } else if (a === 'pdown' && sel) {
    propDown(sel, +id)
    dormRecord()
    save()
  } else if (a === 'psel' && sel) {
    dorm.ptop = dorm.ptop === +id ? null : +id
  } else if (a === 'pfc' && sel) {
    const q = dTopsOf(sel)[dorm.ptop]
    if (!q || !DCLOTH[id]) return
    if (id === 'base') delete q.fc
    else q.fc = id
    save()
    dormPublishSoon()
  } else if ((a === 'wc' || a === 'fc') && sel) {
    const Rc = drecol(sel.id)
    if (!Rc || !(a === 'wc' ? Rc.wood && DWOOD[id] : Rc.cloth && DCLOTH[id]))
      return
    if (id === 'oak' || id === 'base') delete sel[a]
    else sel[a] = id
    save()
    dormPublishSoon()
  } else if (a === 'grow') {
    const N = roomN(R),
      next = N + 1,
      cost = DORM_GROW[next]
    if (!cost) return
    if (me.gold < cost) {
      toast('금화가 모자라요.')
      return
    }
    me.gold -= cost
    R.n = next
    pushLog(`개인실을 ${next}×${next}칸으로 넓혔다 (금화 ${cost})`)
    save()
    dormPublishSoon()
    toast(`📐 방이 ${next}×${next}칸으로 넓어졌어요!`)
  } else if (a === 'wallc' || a === 'wallp' || a === 'floor') {
    const L = roomLook(R.look),
      k = a === 'wallc' ? 'wc' : a === 'wallp' ? 'wp' : 'fl'
    if (!(a === 'wallc' ? DWALLC : a === 'wallp' ? DWALLP : DFLOOR)[id]) return
    L[k] = id
    R.look = L
    save()
    dormPublishSoon()
  } else if (a === 'pick') {
    if (!(R.inv[id] > 0)) return
    dorm.pick = { id, r: 0 }
    dorm.sel = null
  } else if (a === 'cancel') {
    dorm.pick = null
  } else if (a === 'rot' && dorm.pick) {
    dorm.pick.r = dorm.pick.r ? 0 : 1
  } else if (a === 'rot' && sel) {
    const F = FURN[sel.id]
    if (F.kind !== 'floor' && F.kind !== 'rug') return
    const t = { ...sel, r: sel.r ? 0 : 1 }
    const [w, d] = furnDims(t)
    t.x = Math.min(t.x, dN() - w)
    t.y = Math.min(t.y, dN() - d)
    if (!dormFree(t, sel)) {
      toast('돌리면 다른 가구와 겹쳐요.')
      return
    }
    Object.assign(sel, t)
    dormRecord()
    save()
  } else if (a === 'move' && sel) {
    dorm.pick = { id: sel.id, r: sel.r || 0, move: sel.u }
  } else if (a === 'store' && sel) {
    propsBack(sel)
    R.items = R.items.filter((it) => it !== sel)
    R.inv[sel.id] = (R.inv[sel.id] || 0) + 1
    dorm.sel = null
    dormRecord()
    save()
  } else if (a === 'make') {
    dormMake(id)
    return
  } else if (a === 'buy') {
    dormBuy(id)
    return
  } else if (a === 'crank') {
    dormCozyRankLoad(true)
    return
  } else if (a === 'fold') {
    dorm.fold = !dorm.fold
    if (dorm.fold) {
      dorm.edit = false
      dorm.pick = null
      dorm.sel = null
    }
    try {
      localStorage.setItem('asterion-dorm-fold', dorm.fold ? '1' : '0')
    } catch (e) {}
  }
  render()
}
function dormCost(F) {
  const parts = []
  for (const k in F.need || {}) parts.push(`${MATS[k].name} ${F.need[k]}`)
  for (const k in F.crops || {}) parts.push(`${SEEDS[k].name} ${F.crops[k]}`)
  if (F.gold) parts.push(`금화 ${F.gold}`)
  return parts.join(' · ')
}
function dormCanMake(F) {
  for (const k in F.need || {}) if (matCount(k) < F.need[k]) return false
  const crops = (me.farm && me.farm.crops) || {}
  for (const k in F.crops || {}) if ((crops[k] || 0) < F.crops[k]) return false
  return (me.gold || 0) >= (F.gold || 0)
}
function dormMake(id) {
  const F = FURN[id]
  if (!F || !dormCanMake(F)) {
    toast('재료나 금화가 모자라요.')
    return
  }
  for (const k in F.need || {}) me.mats[k] -= F.need[k]
  if (F.crops) {
    const c = farm().crops
    for (const k in F.crops) c[k] -= F.crops[k]
  }
  me.gold -= F.gold || 0
  furnGive(id)
  bump('furnMake')
  pushLog(`공방: ${F.name} 만들기`)
  save()
  render()
  toast(`🔨 ${F.name}을(를) 만들었어요. 보관함에 들어갔어요.`)
}

/* ---- 🛋️ 별빛 가구점: 토·일(한국 시간)에만 연다 ----
   주 번호(월요일 시작)로 진열을 정해서, 같은 주말에는 모두에게 같은 가구가 보인다 */
const DSHOP_N = 12,
  DSHOP_LIM = 2
function dshopWeek(t) {
  return (Math.floor(((t || Date.now()) + KST) / 86400000 + 3) / 7) | 0
}
function dshopOpen(t) {
  const d = new Date((t || Date.now()) + KST).getUTCDay()
  return d === 0 || d === 6
}
function dshopDaysToOpen() {
  const d = new Date(Date.now() + KST).getUTCDay()
  return d === 0 || d === 6 ? 0 : 6 - d
}
function dshopPick(list, n, seed) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(dhs(seed, i * 7 + 1) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}
function dshopStock() {
  const wk = dshopWeek(),
    mon = new Date(Date.now() + KST).getUTCMonth() + 1
  const regular = dshopPick(
    FURN_ORDER.filter((id) => FURN[id].src === 'shop' && !FURN[id].prop),
    DSHOP_N,
    wk,
  )
  const props = dshopPick(
    FURN_ORDER.filter((id) => FURN[id].src === 'shop' && FURN[id].prop),
    DPROP_SHOP_N,
    wk + 7,
  )
  const limPool = FURN_ORDER.filter(
    (id) =>
      FURN[id].src === 'limited' && !FURN[id].ball && (mon === 12 || mon === 1),
  ) // 첫눈 세트는 12~1월에만
  const extra = typeof ballShopExtra === 'function' ? ballShopExtra() : [] // 별빛 무도회 주간 한정
  return {
    wk,
    regular,
    props,
    limited: [...extra, ...dshopPick(limPool, DSHOP_LIM, wk + 99)],
  }
}
function dormBuy(id) {
  const F = FURN[id],
    st = dshopStock(),
    R = myRoom()
  if (!dshopOpen()) {
    toast('가구점은 토·일에만 열려요.')
    return
  }
  if (
    !st.regular.includes(id) &&
    !st.limited.includes(id) &&
    !st.props.includes(id)
  )
    return
  R.bought =
    R.bought && R.bought.wk === st.wk ? R.bought : { wk: st.wk, ids: {} }
  if (F.src === 'limited' && R.bought.ids[id]) {
    toast('한정 가구는 이번 주말에 하나만 살 수 있어요.')
    return
  }
  if ((me.gold || 0) < F.price) {
    toast('금화가 모자라요.')
    return
  }
  me.gold -= F.price
  R.bought.ids[id] = (R.bought.ids[id] || 0) + 1
  furnGive(id)
  bump('furnBuy')
  pushLog(`별빛 가구점: ${F.name} 구매`)
  save()
  render()
  toast(`🛋️ ${F.name}을(를) 샀어요. 보관함에 들어갔어요.`)
}
function dshopHtml() {
  const st = dshopStock(),
    open = dshopOpen(),
    R = myRoom(),
    bought = R.bought && R.bought.wk === st.wk ? R.bought.ids : {}
  const card = (id) => {
    const F = FURN[id],
      lim = F.src === 'limited',
      sold = lim && bought[id],
      ok = open && !sold && (me.gold || 0) >= F.price
    return `<div class="pick" style="cursor:default${lim ? ';border-color:var(--brass)' : ''}"><b style="font-weight:600">${F.name}</b>${lim ? ` <span class="chip staffchip">한정</span>` : ''}
      <div class="muted" style="font-size:12px;margin:2px 0 6px">${F.set ? `${DSETS[F.set].name} 세트 · ` : ''}아늑함 +${F.pts}${furnOwned(id) ? ` · 가진 것 ${furnOwned(id)}` : ''}</div>
      <button class="btn mini${ok ? ' primary' : ''}" data-dorm="buy" data-id="${id}" ${ok ? '' : 'disabled'}>${sold ? '이번 주 구매 완료' : `금화 ${F.price}`}</button></div>`
  }
  return `<div class="stack" style="gap:8px">
    <div class="notice" style="font-size:13px">${open ? `🛋️ <b style="color:var(--brass);font-weight:600">별빛 가구점</b>이 열렸어요! 진열은 다음 주말에 바뀌어요.` : `🛋️ 별빛 가구점은 <b style="color:var(--brass);font-weight:600">토·일</b>에만 열려요. ${dshopDaysToOpen() === 1 ? '내일' : `${dshopDaysToOpen()}일 뒤`} 문을 열어요. 아래는 이번 주말 진열 예고예요.`}</div>
    ${st.limited.length ? `<span class="label">이번 주 한정 · 한 사람당 하나</span><div class="dormgrid">${st.limited.map(card).join('')}</div>` : ''}
    <span class="label">이번 주 진열</span><div class="dormgrid">${st.regular.map(card).join('')}</div>
    ${st.props.length ? `<span class="label">🧸 이번 주 소품</span><div class="dormgrid">${st.props.map(card).join('')}</div>` : ''}</div>`
}
// 고른 가구의 색 바꾸기
function recolHtml(it) {
  const R = drecol(it.id)
  if (!R) return ''
  const sw = (a, id, name, c, on) =>
    `<button class="dsw dsw-s" data-dorm="${a}" data-id="${id}" aria-pressed="${on}" title="${name}"><i style="background:${c}"></i><span>${name}</span></button>`
  const wood = R.wood
    ? `<div class="label" style="margin-top:8px">원목 색</div><div class="dswgrid dswgrid-s">${Object.entries(
        DWOOD,
      )
        .map(([id, T]) =>
          sw(
            'wc',
            id,
            T.name,
            id === 'oak'
              ? 'linear-gradient(90deg,#b97a4c 50%,#8f5a3c 50%)'
              : `linear-gradient(90deg,${dWoodTo('#b97a4c', T)} 50%,${dWoodTo('#8f5a3c', T)} 50%)`,
            (it.wc || 'oak') === id,
          ),
        )
        .join('')}</div>`
    : ''
  const base = R.cloth ? (R.cloth(fpal(it.id)) || [])[0] : null
  const cloth = base
    ? `<div class="label" style="margin-top:8px">${R.cn || '천'} 색</div><div class="dswgrid dswgrid-s">${Object.entries(
        DCLOTH,
      )
        .map(([id, T]) =>
          sw(
            'fc',
            id,
            T.name,
            id === 'base' ? base : dClothTo(base, T),
            (it.fc || 'base') === id,
          ),
        )
        .join('')}</div>`
    : ''
  return wood + cloth
}
// 방 넓히기
function growHtml() {
  const R = myRoom(),
    N = roomN(R),
    next = N + 1,
    cost = DORM_GROW[next]
  const steps = Object.entries(DORM_GROW)
    .map(([n, g]) => {
      n = +n
      const done = N >= n
      return `<div class="row" style="justify-content:space-between;font-size:13px;gap:8px"><span>${done ? '✓' : '·'} ${n}×${n}칸</span><span class="num ${done ? 'muted' : ''}">금화 ${g.toLocaleString()}</span></div>`
    })
    .join('')
  return `<div class="stack" style="gap:8px">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>지금 방 크기 <b class="num" style="color:var(--brass)">${N}×${N}</b>칸</span>
      ${cost ? `<button class="btn${me.gold >= cost ? ' primary' : ''}" data-dorm="grow" ${me.gold >= cost ? '' : 'disabled'}>📐 ${next}×${next}칸으로 넓히기 · 금화 ${cost.toLocaleString()}</button>` : `<span class="chip" style="margin:0">가장 넓은 방이에요</span>`}</div>
    ${cost && me.gold < cost ? `<div class="muted" style="font-size:12.5px">금화가 ${(cost - me.gold).toLocaleString()} 모자라요.</div>` : ''}
    <div class="stack" style="gap:3px">${steps}</div>
    <div class="muted" style="font-size:12px">방은 앞쪽으로 넓어져요. 놓아 둔 가구는 자리 그대로 있고, 벽도 같이 길어져서 벽 가구를 더 걸 수 있어요.</div></div>`
}
// 벽지·바닥 고르기
function lookHtml() {
  const L = roomLook(myRoom().look),
    W = DORM_WALL[me.house] || DORM_WALL.luna
  const wc = Object.entries(DWALLC)
    .map(([id, d]) => {
      const c = d.c || W.R[0],
        c2 = d.c ? dShade(d.c, 0.86) : W.L[0]
      return `<button class="dsw" data-dorm="wallc" data-id="${id}" aria-pressed="${L.wc === id}" title="${d.name}"><i style="background:linear-gradient(90deg,${c2} 50%,${c} 50%)"></i><span>${d.name}</span></button>`
    })
    .join('')
  const wp = Object.entries(DWALLP)
    .map(
      ([id, n]) =>
        `<button class="pick" data-dorm="wallp" data-id="${id}" aria-pressed="${L.wp === id}">${n}</button>`,
    )
    .join('')
  const fl = Object.entries(DFLOOR)
    .map(([id, F]) => {
      const [a, b] = F.c,
        g = F.g || dShade(a, 0.8)
      const bg =
        F.t === 'checker'
          ? `conic-gradient(${a} 25%,${b} 0 50%,${a} 0 75%,${b} 0) 0 0/50% 50%`
          : F.t === 'plank' || F.t === 'herring'
            ? `repeating-linear-gradient(0deg,${a} 0 5px,${b} 5px 9px,${g} 9px 10px)`
            : F.t === 'tile'
              ? `linear-gradient(${g} 1px,transparent 1px) 0 0/9px 9px,linear-gradient(90deg,${g} 1px,${a} 1px) 0 0/9px 9px`
              : F.t === 'marble'
                ? `linear-gradient(120deg,${a} 40%,${g} 42%,${b} 44%,${a} 60%)`
                : `radial-gradient(${F.spark || b} 1px,${a} 1.5px) 0 0/5px 5px`
      return `<button class="dsw" data-dorm="floor" data-id="${id}" aria-pressed="${L.fl === id}" title="${F.name}"><i style="background:${bg}"></i><span>${F.name}</span></button>`
    })
    .join('')
  return `<div class="stack" style="gap:8px">
    <span class="label">벽지 색 · ${Object.keys(DWALLC).length}가지</span><div class="dswgrid">${wc}</div>
    <span class="label">벽지 무늬</span><div class="row" style="gap:6px;flex-wrap:wrap">${wp}</div>
    <span class="label">바닥 · ${Object.keys(DFLOOR).length}가지</span><div class="dswgrid">${fl}</div>
    <div class="muted" style="font-size:12px">벽지와 바닥은 언제든 무료로 바꿀 수 있어요. 아늑함에는 영향이 없어요.</div></div>`
}
function dexHtml() {
  const R = myRoom(),
    have = FURN_ORDER.filter((id) => R.seen[id]).length,
    pct = Math.round((have / FURN_ORDER.length) * 100)
  const how = (id) => {
    const F = FURN[id]
    return F.src === 'make'
      ? '가구 제작'
      : F.src === 'shop'
        ? '주말 가구점'
        : F.src === 'limited'
          ? `주말 가구점 · ${F.ball ? '별빛 무도회 주간' : DSETS.snow.theme}`
          : F.src === 'event'
            ? `이벤트 · ${F.ev}`
            : `기념품 · ${F.keep}`
  }
  const group = (title, ids) =>
    `<span class="label">${title}</span><div class="dormdex">${ids.map((id) => `<div class="dexcell${R.seen[id] ? ' on' : ''}"><b>${R.seen[id] ? FURN[id].name : '???'}</b><span>${how(id)}</span></div>`).join('')}</div>`
  return `<div class="stack" style="gap:8px">
    <div class="row" style="justify-content:space-between;font-size:12.5px"><span>가구 도감 <b class="num" style="color:var(--brass)">${have}</b> / ${FURN_ORDER.length}</span><span class="muted">${pct}%</span></div>
    <div class="gauge"><i style="width:${pct}%;background:var(--brass)"></i></div>
    <div class="dormsets">${Object.entries(DSETS)
      .map(([k, S]) => {
        const n = dormSetCount(k)
        return `<div class="dexcell${n >= 5 ? ' on' : ''}"><b><span style="color:${S.c}">✦</span> ${S.name} 세트</b><span>방에 ${n} / 5개 · ${n >= 5 ? '완성 +10' : n >= 3 ? '+5 (5개면 +10)' : '3개부터 +5'}</span></div>`
      })
      .join('')}</div>
    ${group(
      '만들 수 있는 가구',
      FURN_MAKE.filter((id) => !FURN[id].prop),
    )}
    ${Object.entries(DSETS)
      .map(([k, S]) =>
        group(
          `${S.name} 세트${S.theme ? ` · ${S.theme}` : ''}`,
          dormSetPieces(k),
        ),
      )
      .join('')}
    ${group(
      '가구점 특별 가구',
      FURN_ORDER.filter(
        (id) =>
          !FURN[id].set &&
          !FURN[id].prop &&
          (FURN[id].src === 'shop' || FURN[id].src === 'limited'),
      ),
    )}
    ${group(
      '🧸 소품',
      FURN_ORDER.filter((id) => FURN[id].prop),
    )}
    ${group(
      '기념품',
      FURN_ORDER.filter((id) => FURN[id].src === 'keep' && !FURN[id].prop),
    )}
    ${
      FURN_ORDER.some((id) => FURN[id].src === 'event')
        ? group(
            '이벤트 가구',
            FURN_ORDER.filter((id) => FURN[id].src === 'event'),
          )
        : ''
    }
  </div>`
}

/* ---- 화면 ---- */
// 내 방 칸 접기: 이 기기에만 기억한다
try {
  dorm.fold = localStorage.getItem('asterion-dorm-fold') === '1'
} catch (e) {}
function dormPanel() {
  dormKeepsakes()
  const R = myRoom(),
    cozy = roomCozy(),
    sel = R.items.find((it) => it.u === dorm.sel)
  if (online.db && (!R.pubAt || Date.now() - R.pubAt > 86400000))
    dormPublishSoon() // 하루에 한 번은 공개용 방 문서를 새로
  if (dorm.fold)
    return `<div class="panel" id="dorm-panel"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span class="row" style="gap:10px;align-items:center"><span class="label">🏠 내 방</span><span class="muted" style="font-size:12.5px">${roomN(R)}×${roomN(R)} · 아늑함 <b class="num" style="color:var(--brass)">${cozy}</b> · 꿈결 경험치 +${Math.round(roomCozyBonus() * 1000) / 10}%</span></span>
      <button class="btn mini" data-dorm="fold" aria-expanded="false">▼ 펼치기</button></div></div>`
  requestAnimationFrame(dormDraw)
  const tags = new Set(R.items.map((it) => FURN[it.id].tag).filter(Boolean)),
    basics = [
      ['bed', '침대'],
      ['light', '조명'],
      ['rug', '러그'],
    ]
  function dormGroupHtml(ids, btn) {
    const KN = {
        floor: '가구',
        rug: '러그',
        wall: '벽 장식',
        garland: '벽 장식',
        prop: '소품',
      },
      ORD = ['floor', 'rug', 'wall', 'garland', 'prop']
    const g = {}
    for (const id of ids) {
      const L = KN[FURN[id].kind] || '기타'
      ;(g[L] = g[L] || []).push(id)
    }
    const seen = []
    for (const k of ORD) {
      const L = KN[k]
      if (g[L] && !seen.includes(L)) seen.push(L)
    }
    return seen
      .map(
        (L) =>
          `<div class="label" style="margin-top:6px">${L}</div><div class="dormgrid">${g[L].map(btn).join('')}</div>`,
      )
      .join('')
  }
  const kindName = {
    floor: '가구',
    rug: '러그',
    wall: '벽 장식',
    garland: '벽 장식',
    prop: '소품',
  }
  let edit = ''
  if (dorm.edit) {
    const KIND_ORD = { floor: 0, rug: 1, wall: 2, garland: 2, prop: 3 }
    const inv = FURN_ORDER.filter((id) => R.inv[id] > 0).sort(
      (a, b) => (KIND_ORD[FURN[a].kind] ?? 9) - (KIND_ORD[FURN[b].kind] ?? 9),
    )
    edit = `<div class="stack" style="gap:8px">
      ${
        dorm.pick
          ? `<div class="notice" style="font-size:13px"><b style="color:var(--brass);font-weight:600">${FURN[dorm.pick.id].name}</b> · ${FURN[dorm.pick.id].kind === 'prop' ? '올릴 가구를 눌러 주세요 (책상·침대·원탁·수납 상자·옷장·책장·벽 선반)' : FURN[dorm.pick.id].kind === 'floor' || FURN[dorm.pick.id].kind === 'rug' ? '놓을 바닥 칸을 눌러 주세요' : '걸 벽을 눌러 주세요'}
        <div class="row" style="gap:6px;margin-top:6px">${FURN[dorm.pick.id].kind === 'floor' || FURN[dorm.pick.id].kind === 'rug' ? `<button class="btn mini" data-dorm="rot">↻ 돌리기 (${dorm.pick.r ? '가로' : '세로'})</button>` : ''}<button class="btn mini" data-dorm="cancel">그만두기</button></div></div>`
          : sel
            ? `<div class="notice" style="font-size:13px"><b style="color:var(--brass);font-weight:600">${FURN[sel.id].name}</b> <span class="muted">· 아늑함 +${FURN[sel.id].pts}</span>
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${FURN[sel.id].kind === 'floor' || FURN[sel.id].kind === 'rug' ? `<button class="btn mini" data-dorm="rot">↻ 돌리기</button>` : ''}<button class="btn mini" data-dorm="move">옮기기</button><button class="btn mini" data-dorm="store">보관함에 넣기</button></div>${recolHtml(sel)}${propSelHtml(sel)}</div>`
            : `<div class="muted" style="font-size:12.5px">방의 가구를 누르면 돌리거나 옮기거나, 원목·천 색을 바꿀 수 있어요. 보관함의 가구를 고르면 방에 놓을 수 있어요.</div>`
      }
      <div class="row" style="gap:6px"><button class="pick" data-dorm="tab" data-id="inv" aria-pressed="${dorm.tab === 'inv'}">📦 보관함${inv.length ? ` ${inv.reduce((a, id) => a + R.inv[id], 0)}` : ''}</button><button class="pick" data-dorm="tab" data-id="make" aria-pressed="${dorm.tab === 'make'}">🔨 가구 제작</button><button class="pick" data-dorm="tab" data-id="shop" aria-pressed="${dorm.tab === 'shop'}">🛋️ 가구점${dshopOpen() ? ` <span class="badge num">열림</span>` : ''}</button><button class="pick" data-dorm="tab" data-id="dex" aria-pressed="${dorm.tab === 'dex'}">📖 도감</button><button class="pick" data-dorm="tab" data-id="look" aria-pressed="${dorm.tab === 'look'}">🎨 벽지·바닥</button><button class="pick" data-dorm="tab" data-id="grow" aria-pressed="${dorm.tab === 'grow'}">📐 넓히기</button></div>
      ${
        dorm.tab === 'grow'
          ? growHtml()
          : dorm.tab === 'look'
            ? lookHtml()
            : dorm.tab === 'shop'
              ? dshopHtml()
              : dorm.tab === 'dex'
                ? dexHtml()
                : dorm.tab === 'inv'
                  ? inv.length
                    ? dormGroupHtml(
                        inv,
                        (id) =>
                          `<button class="pick" data-dorm="pick" data-id="${id}" aria-pressed="${dorm.pick && dorm.pick.id === id && !dorm.pick.move}"><b style="font-weight:600">${FURN[id].name}</b> <span class="muted">×${R.inv[id]}</span><br><span class="muted" style="font-size:12px">${kindName[FURN[id].kind]} · 아늑함 +${FURN[id].pts}${FURN[id].set ? ` · ${DSETS[FURN[id].set].name}` : ''}</span></button>`,
                      )
                    : `<div class="muted" style="font-size:12.5px">보관함이 비어 있어요. 「가구 제작」에서 만들거나, 방의 가구를 보관함에 넣을 수 있어요.</div>`
                  : dormGroupHtml(FURN_MAKE, (id) => {
                      const F = FURN[id],
                        ok = dormCanMake(F)
                      return `<div class="pick" style="cursor:default"><b style="font-weight:600">${F.name}</b> <span class="muted" style="font-size:12px">· ${kindName[F.kind]} · 아늑함 +${F.pts}${furnOwned(id) ? ` · 가진 것 ${furnOwned(id)}` : ''}</span>
            <div class="muted" style="font-size:12px;margin:2px 0 6px">${dormCost(F)}</div><button class="btn mini${ok ? ' primary' : ''}" data-dorm="make" data-id="${id}" ${ok ? '' : 'disabled'}>만들기</button></div>`
                    })
      }
    </div>`
  }
  return `<div class="panel stack" id="dorm-panel">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span class="label">🏠 내 방</span>
      <span class="row" style="gap:6px"><button class="btn mini${dorm.edit ? ' primary' : ''}" data-dorm="edit">${dorm.edit ? '꾸미기 끝내기' : '🛋️ 꾸미기'}</button>${dorm.edit ? (dorm.grid ? '<button class="btn mini primary" data-dorm="grid">⊞ 그리드</button>' : '<button class="btn mini" data-dorm="grid">⊞ 그리드</button>') : ''}<button class="btn mini" data-dorm="fold" aria-expanded="true" title="내 방 칸 접기">▲ 접기</button></span>
    </div>
    ${!dorm.edit && dshopOpen() ? `<div class="notice" style="font-size:12.5px">🛋️ 주말이라 <b style="color:var(--brass);font-weight:600">별빛 가구점</b>이 열렸어요. 「꾸미기 → 가구점」에서 이번 주 가구를 볼 수 있어요.</div>` : ''}
    <div class="dormview">${dormCanvas(roomN(R), '내 방 그림')}</div>
    <div class="stack" style="gap:4px">
    <div class="row" style="justify-content:space-between;font-size:12.5px"><span>아늑함 <b class="num" style="color:var(--brass)">${cozy}</b> / ${DORM_COZY_MAX}${roomCozyAll() > DORM_COZY_MAX ? ` <span class="muted">· 총점 <b class="num">${roomCozyAll()}</b></span>` : ''}</span><span class="muted">꿈결 경험치 +${Math.round(roomCozyBonus() * 1000) / 10}%</span></div>
    <div class="gauge"><i style="width:${cozy}%;background:var(--brass)"></i></div>
    <div class="muted" style="font-size:12px">기본 갖춤 ${basics.map(([t, n]) => `${tags.has(t) ? '✓' : '·'} ${n}`).join('  ')} ${basics.every(([t]) => tags.has(t)) ? '· 보너스 +5' : '· 셋 다 놓으면 +5'} · 같은 가구는 두 번째부터 절반만 쳐요 · 🧸 소품 +${propCozy(R.items)} / ${DPROP_COZY_MAX}</div>
  </div>
    ${edit}
    ${dorm.edit ? dormVisHtml() : dormSocialHtml(online.uid, true)}
  </div>`
}
document.addEventListener('click', (ev) => {
  if (!me) return
  if (ev.target && ev.target.id === 'dorm-cv') {
    dormClickCanvas(ev)
    return
  }
  const b = ev.target.closest && ev.target.closest('[data-dorm]')
  if (!b || b.disabled) return
  dormAction(b.dataset.dorm, b.dataset.id)
})

/* ---- 칭호 (기숙사) ---- */
TITLES.push(
  {
    id: 'dorm_dex25',
    group: '기숙사',
    name: '새내기 수집가',
    how: '가구 도감 25% 채우기',
    goal: 25,
    cur: () =>
      me.room && me.room.seen
        ? Math.floor(
            (FURN_ORDER.filter((id) => me.room.seen[id]).length /
              FURN_ORDER.length) *
              100,
          )
        : 0,
  },
  {
    id: 'dorm_dex50',
    group: '기숙사',
    name: '가구 애호가',
    how: '가구 도감 50% 채우기',
    goal: 50,
    cur: () =>
      me.room && me.room.seen
        ? Math.floor(
            (FURN_ORDER.filter((id) => me.room.seen[id]).length /
              FURN_ORDER.length) *
              100,
          )
        : 0,
  },
  {
    id: 'dorm_dex100',
    group: '기숙사',
    name: '아스테리온 인테리어 장인',
    how: '가구 도감 100% 채우기',
    goal: 100,
    cur: () =>
      me.room && me.room.seen
        ? Math.floor(
            (FURN_ORDER.filter((id) => me.room.seen[id]).length /
              FURN_ORDER.length) *
              100,
          )
        : 0,
  },
  {
    id: 'dorm_cozy',
    group: '기숙사',
    name: '더없이 아늑한 방',
    how: '아늑함 100점 만들기',
    goal: 100,
    cur: () => (me.room && me.room.cozyBest) || 0,
  },
  ...Object.entries(DSETS).map(([k, S]) => ({
    id: 'dorm_set_' + k,
    group: '기숙사',
    name: `${S.name}의 방`,
    how: `${S.name} 세트 5개를 모두 방에 놓기`,
    goal: 1,
    cur: () => (me.room && me.room.sets && me.room.sets[k] ? 1 : 0),
    ...(k === 'snow' ? { event: false } : {}),
  })),
)

/* ============ 3단계: 방 구경 · 방명록 · ★ · 이달의 방 ============
   dormrooms/{uid}            공개용 방 문서 { name, house, vis, items, cozy, at, starMonth, starN, prevMonth, prevN, lastStar }
   dormrooms/{uid}/stars/{날짜_보낸UID}   ★ (같은 방에 하루 하나, 하루 3개까지)
   dormrooms/{uid}/book/{날짜_쓴UID}      방명록 (같은 방에 하루 한 장)
   ★ 수는 보낸 사람이 '★ 문서 만들기 + 방 문서의 starN +1'을 한 번에 저장해야 규칙을 통과한다 */
const DORM_STAR_DAY = 3,
  DORM_BOOK_MAX = 100,
  DORM_PUB_GAP = 8000
const DVIS = { all: '모두에게 공개', friends: '친구에게만', none: '비공개' }
const dkDay = (t) =>
  new Date((t || Date.now()) + KST).toISOString().slice(0, 10)
const dkMonth = (t) => dkDay(t).slice(0, 7)
const dkPrevMonth = () => {
  const d = new Date(Date.now() + KST)
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - 1)
  return d.toISOString().slice(0, 7)
}
Object.assign(dorm, {
  visit: null,
  vdata: null,
  vbusy: false,
  book: {},
  bookAt: {},
  bookDraft: '',
  best: null,
  bestAt: 0,
  pubT: null,
})

// 공개용 방 문서 올리기 (배치를 바꾸면 몇 초 모았다가 한 번)
function dormPublishSoon() {
  clearTimeout(dorm.pubT)
  dorm.pubT = setTimeout(dormPublish, DORM_PUB_GAP)
}
function dormPublish() {
  if (!online.db || !online.uid || !me) return
  const R = myRoom(),
    vis = DVIS[R.vis] ? R.vis : 'all'
  const items =
    vis === 'none'
      ? []
      : R.items.map((it) => {
          const o = { id: it.id }
          for (const k of ['x', 'y', 'r', 'side', 's', 'wc', 'fc'])
            if (it[k] !== undefined) o[k] = it[k]
          const tp = dTopsOf(it)
          if (tp.length)
            o.top = tp.map((q) =>
              q.fc ? { id: q.id, fc: q.fc } : { id: q.id },
            )
          return o
        })
  online.db
    .doc(`dormrooms/${online.uid}`)
    .set(
      {
        name: me.name,
        house: me.house,
        vis,
        items,
        look: roomLook(R.look),
        n: roomN(R),
        cozy: roomCozy(),
        cozyAll: roomCozyAll(),
        at: Date.now(),
      },
      { merge: true },
    )
    .then(() => {
      R.pubAt = Date.now()
    })
    .catch((e) => console.warn('방 공개 문서:', e && e.code))
}
function isFriendOf(uid) {
  return (
    typeof accepted === 'function' && accepted().some((f) => otherOf(f) === uid)
  )
}

// 방 구경 가기
async function dormVisit(uid) {
  if (!uid || !online.db) return
  if (uid === online.uid) {
    dorm.visit = null
    tab = 'room'
    render()
    return
  }
  if (
    typeof closeProfile === 'function' &&
    typeof profileId !== 'undefined' &&
    profileId
  )
    closeProfile()
  Object.assign(dorm, {
    visit: uid,
    vdata: null,
    vbusy: true,
    edit: false,
    pick: null,
    sel: null,
  })
  tab = 'room'
  render()
  scrollTo(0, 0)
  try {
    const sn = await online.db.doc(`dormrooms/${uid}`).get()
    if (dorm.visit !== uid) return
    dorm.vdata = sn.exists ? sn.data() : { missing: true }
  } catch (e) {
    dorm.vdata = { err: (e && e.code) || '오류' }
  }
  dorm.vbusy = false
  render()
  dormBookLoad(uid)
}
function dormLeave() {
  dorm.visit = null
  dorm.vdata = null
  render()
}
function dormVisitView() {
  const v = dorm.vdata,
    uid = dorm.visit,
    st =
      typeof personOf === 'function'
        ? personOf(uid, v || {})
        : { name: (v && v.name) || '학생' },
    H = HOUSES[(v && v.house) || st.house] || HOUSES.luna
  const head = `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span class="label"><span class="sigil" style="--hc:${H.color}"></span>🏠 ${esc((v && v.name) || st.name || '학생')}의 방</span><button class="btn mini" data-dorm="leave">← 내 방으로</button></div>`
  let body
  if (dorm.vbusy || !v) body = `<p class="muted">방을 불러오는 중…</p>`
  else if (v.err)
    body = `<p class="muted">방을 불러오지 못했어요. (${esc(v.err)})</p>`
  else if (v.missing)
    body = `<p class="muted">아직 방을 꾸미지 않은 학생이에요.</p>`
  else if (
    v.vis === 'none' ||
    (v.vis === 'friends' && !isFriendOf(uid) && !notice.admin)
  )
    body = `<p class="muted">${v.vis === 'none' ? '방을 비공개로 해 둔 학생이에요.' : '친구에게만 방을 보여 주는 학생이에요.'}</p>`
  else {
    requestAnimationFrame(dormDraw)
    const stars = v.starMonth === dkMonth() ? v.starN || 0 : 0
    body = `<div class="dormview">${dormCanvas(roomN(v), '방 그림')}</div>
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px">
        <span>아늑함 <b class="num" style="color:var(--brass)">${v.cozy || 0}</b> · 이번 달 ★ <b class="num" style="color:var(--brass)">${stars}</b></span>
        ${dormStarBtn(uid)}</div>
      ${dormSocialHtml(uid, false)}`
  }
  return `<section class="stack"><div class="panel stack" id="dorm-panel">${head}${body}</div></section>`
}

// ★ 주기
function dormStarState() {
  const R = myRoom(),
    d = dkDay()
  if (!R.star || R.star.d !== d) R.star = { d, n: 0, to: {} }
  return R.star
}
function dormStarBtn(uid) {
  const S = dormStarState(),
    done = S.to[uid],
    left = DORM_STAR_DAY - S.n
  return `<button class="btn mini${!done && left > 0 ? ' primary' : ''}" data-dorm="star" ${done || left <= 0 ? 'disabled' : ''}>${done ? '★ 오늘 줬어요' : left > 0 ? `★ 주기 (오늘 ${left}번 남음)` : '오늘 ★를 다 줬어요'}</button>`
}
async function dormStar() {
  const uid = dorm.visit,
    v = dorm.vdata
  if (!uid || !v || v.missing || !online.db) return
  const S = dormStarState()
  if (S.to[uid] || S.n >= DORM_STAR_DAY) return
  const db = online.db,
    ref = db.doc(`dormrooms/${uid}`),
    sid = `${dkDay()}_${online.uid}`,
    m = dkMonth()
  const make = (d) => {
    if (!d) {
      const e = new Error('gone')
      e.code = 'gone'
      throw e
    }
    const same = d.starMonth === m,
      up = { starMonth: m, starN: same ? (d.starN || 0) + 1 : 1, lastStar: sid }
    if (!same && d.starMonth) {
      up.prevMonth = d.starMonth
      up.prevN = d.starN || 0
    }
    return up
  }
  const star = db.doc(`dormrooms/${uid}/stars/${sid}`),
    sdata = { by: online.uid, name: me.name, at: Date.now(), m }
  try {
    // ★ 문서와 방의 ★ 수를 한 번에 저장 (규칙이 둘을 함께 확인한다). 트랜잭션이 멈추면 일반 묶음 저장으로
    try {
      await duoTimeout(
        db.runTransaction(async (tx) => {
          const sn = await tx.get(ref)
          const up = make(sn.exists ? sn.data() : null)
          tx.update(ref, up)
          tx.set(star, sdata)
        }),
        8000,
      )
    } catch (e) {
      if (
        !e ||
        ![
          'timeout',
          'unavailable',
          'aborted',
          'internal',
          'failed-precondition',
          'deadline-exceeded',
        ].includes(e.code)
      )
        throw e
      const sn = await ref.get({ source: 'server' }).catch(() => ref.get())
      const up = make(sn.exists ? sn.data() : null),
        b = db.batch()
      b.update(ref, up)
      b.set(star, sdata)
      await b.commit()
    }
    S.n++
    S.to[uid] = 1
    v.starMonth = m
    v.starN = (v.starMonth === m ? v.starN || 0 : 0) + 1
    bump('dormStarGive')
    save()
    render()
    toast('★를 줬어요!')
  } catch (e) {
    toast(
      e && e.code === 'gone'
        ? '방을 찾을 수 없어요.'
        : `★를 주지 못했어요. (${(e && e.code) || '오류'})`,
    )
  }
}

// 방명록
function dormBookLoad(uid, force) {
  if (!online.db || (!force && Date.now() - (dorm.bookAt[uid] || 0) < 60000))
    return
  dorm.bookAt[uid] = Date.now()
  online.db
    .collection(`dormrooms/${uid}/book`)
    .orderBy('at', 'desc')
    .limit(20)
    .get()
    .then((qs) => {
      dorm.book[uid] = qs.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (tab === 'room') render()
    })
    .catch((e) => {
      dorm.book[uid] = []
      console.warn('방명록:', e && e.code)
    })
}
function dormSocialHtml(uid, mine) {
  if (!online.db) return ''
  const L = dorm.book[uid],
    today = `${dkDay()}_${online.uid}`,
    wrote = L && L.some((b) => b.id === today)
  if (mine && !L) dormBookLoad(uid)
  const list = !L
    ? `<p class="muted" style="font-size:12.5px">방명록을 불러오는 중…</p>`
    : !L.length
      ? `<p class="muted" style="font-size:12.5px">${mine ? '아직 방명록이 없어요. 다른 학생들이 놀러 오면 여기에 남겨요.' : '첫 방명록을 남겨 보세요.'}</p>`
      : `<div class="stack" style="gap:6px">${L.map((b) => `<div class="dbook"><div class="row" style="justify-content:space-between;gap:6px"><b class="plink"${typeof pAttr === 'function' ? pAttr(b.by) : ''}>${esc(b.name || '학생')}</b><span class="muted" style="font-size:11.5px">${typeof fmtTime === 'function' ? fmtTime(b.at || 0) : ''}${mine || b.by === online.uid || notice.admin ? ` · <button class="linkbtn" data-dorm="bookdel" data-id="${esc(b.id)}" style="font-size:11.5px">지우기</button>` : ''}</span></div><div style="white-space:pre-wrap;word-break:break-word">${esc(b.text || '')}</div></div>`).join('')}</div>`
  const form = mine
    ? ''
    : wrote
      ? `<p class="muted" style="font-size:12.5px">오늘은 이 방에 방명록을 남겼어요. 내일 또 남길 수 있어요.</p>`
      : `<div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="dorm-book" maxlength="${DORM_BOOK_MAX}" placeholder="방이 예뻐요! 다음에 또 놀러 올게요" value="${esc(dorm.bookDraft)}" style="flex:1;min-width:0"><button class="btn mini primary" data-dorm="bookadd">남기기</button></div>`
  return `<div class="stack" style="gap:8px;border-top:1px solid var(--ink-3);padding-top:10px">
    <span class="label">📒 방명록${mine ? ' · 내 방' : ''}</span>${form}${list}</div>
    ${mine ? dormBestHtml() + dormCozyRankHtml() : ''}`
}
async function dormBookAdd() {
  const uid = dorm.visit,
    inp = document.getElementById('dorm-book'),
    text = ((inp && inp.value) || '').trim().slice(0, DORM_BOOK_MAX)
  if (!uid || !online.db) return
  if (!text) {
    toast('방명록에 남길 말을 적어 주세요.')
    return
  }
  const id = `${dkDay()}_${online.uid}`
  try {
    await online.db.doc(`dormrooms/${uid}/book/${id}`).set({
      by: online.uid,
      name: me.name,
      house: me.house,
      text,
      at: Date.now(),
    })
    dorm.bookDraft = ''
    bump('dormBook')
    dormBookLoad(uid, true)
    toast('방명록을 남겼어요.')
  } catch (e) {
    toast(`방명록을 남기지 못했어요. (${(e && e.code) || '오류'})`)
  }
}
async function dormBookDel(id) {
  const uid = dorm.visit || online.uid
  if (!online.db) return
  try {
    await online.db.doc(`dormrooms/${uid}/book/${id}`).delete()
    dorm.book[uid] = (dorm.book[uid] || []).filter((b) => b.id !== id)
    render()
  } catch (e) {
    toast(`지우지 못했어요. (${(e && e.code) || '오류'})`)
  }
}

// 이달의 방: 탑마다 이번 달 ★가 가장 많은 방
function dormBestLoad(force) {
  if (
    !online.db ||
    dorm.bestBusy ||
    (!force && Date.now() - dorm.bestAt < 5 * 60000)
  )
    return
  dorm.bestBusy = true
  const col = online.db.collection('dormrooms')
  Promise.all([
    col.orderBy('starN', 'desc').limit(60).get(),
    col
      .orderBy('prevN', 'desc')
      .limit(60)
      .get()
      .catch(() => ({ docs: [] })),
  ])
    .then(([a, b]) => {
      const map = {}
      ;[...a.docs, ...b.docs].forEach((d) => {
        map[d.id] = { id: d.id, ...d.data() }
      })
      dorm.best = Object.values(map)
      dorm.bestAt = Date.now()
      if (tab === 'room') render()
    })
    .catch((e) => {
      console.warn('이달의 방:', e && e.code)
      dorm.best = []
    })
    .finally(() => {
      dorm.bestBusy = false
    })
}
function dormLeaders(month) {
  const score = (r) =>
      r.starMonth === month
        ? r.starN || 0
        : r.prevMonth === month
          ? r.prevN || 0
          : 0,
    out = {}
  for (const r of dorm.best || []) {
    const n = score(r)
    if (n <= 0 || r.vis === 'none') continue
    const h = r.house
    if (
      !out[h] ||
      n > out[h].n ||
      (n === out[h].n && (r.at || 0) < (out[h].at || 0))
    )
      out[h] = { ...r, n }
  }
  return out
}
function dormBestHtml() {
  if (!dorm.best) dormBestLoad()
  const cur = dormLeaders(dkMonth()),
    pm = dkPrevMonth(),
    prev = dormLeaders(pm),
    R = myRoom(),
    mineWon =
      prev[me.house] &&
      prev[me.house].id === online.uid &&
      !(R.won && R.won[pm])
  return `<div class="stack" style="gap:8px;border-top:1px solid var(--ink-3);padding-top:10px">
    <span class="label">🏆 이달의 방 · ${dkMonth().replace('-', '년 ')}월</span>
    ${mineWon ? `<div class="notice" style="font-size:13px">🎉 지난달 <b style="color:var(--brass);font-weight:600">${HOUSES[me.house].name}</b>의 이달의 방으로 뽑혔어요! <button class="btn mini primary" data-dorm="claim">보상 받기</button></div>` : ''}
    ${
      !dorm.best
        ? `<p class="muted" style="font-size:12.5px">불러오는 중…</p>`
        : `<div class="dormsets">${Object.keys(HOUSES)
            .map((h) => {
              const r = cur[h]
              return `<div class="dexcell${r ? ' on' : ''}"><b><span class="sigil" style="--hc:${HOUSES[h].color}"></span>${HOUSES[h].name}</b>${r ? `<span>${esc(r.name || '학생')} · ★ ${r.n}</span>${r.id !== online.uid ? `<button class="linkbtn" data-dorm-visit="${esc(r.id)}" style="font-size:12px;text-align:left">방 구경 가기</button>` : `<span>내 방이에요!</span>`}` : `<span>아직 ★를 받은 방이 없어요</span>`}</div>`
            })
            .join('')}</div>`
    }
    <p class="muted" style="font-size:12px">학생 명부나 프로필의 「방」 버튼으로 다른 학생의 방에 놀러 가서, 마음에 들면 ★를 주세요. 하루 ${DORM_STAR_DAY}번, 같은 방에는 하루 한 번 줄 수 있어요. 매달 탑마다 ★를 가장 많이 받은 방이 이달의 방이 돼요.</p>
  </div>`
}
// 아늑함 순위: 아늑함 총점이 높은 방 (비공개 방은 빼고)
function dormCozyRankLoad(force) {
  if (
    !online.db ||
    dorm.crBusy ||
    (!force && Date.now() - (dorm.crAt || 0) < 5 * 60000)
  )
    return
  dorm.crBusy = true
  online.db
    .collection('dormrooms')
    .orderBy('cozyAll', 'desc')
    .limit(30)
    .get()
    .then((qs) => {
      dorm.crank = qs.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((r) => r.vis !== 'none')
        .sort(
          (a, b) =>
            (b.cozyAll || 0) - (a.cozyAll || 0) || (a.at || 0) - (b.at || 0),
        )
      dorm.crAt = Date.now()
      if (tab === 'room') render()
    })
    .catch((e) => {
      console.warn('아늑함 순위:', e && e.code)
      dorm.crank = []
    })
    .finally(() => {
      dorm.crBusy = false
    })
}
function dormCozyRankHtml() {
  if (!dorm.crank) dormCozyRankLoad()
  const L = dorm.crank,
    mineAll = roomCozyAll(),
    k = L ? L.findIndex((r) => r.id === online.uid) : -1,
    medal = ['🥇', '🥈', '🥉']
  return `<div class="stack" style="gap:8px;border-top:1px solid var(--ink-3);padding-top:10px">
    <div class="row" style="justify-content:space-between;align-items:center"><span class="label">🛋️ 아늑함 순위</span><button class="btn mini" data-dorm="crank">새로 보기</button></div>
    <div class="notice" style="font-size:13px">내 아늑함 총점 <b class="num" style="color:var(--brass)">${mineAll}</b>${L ? ` · ${k >= 0 ? `<b class="num">${k + 1}위</b>` : '20위 밖'}` : ''}${myRoom().vis === 'none' ? ` · <span class="muted">비공개 방은 순위에 나오지 않아요</span>` : ''}</div>
    ${
      !L
        ? `<p class="muted" style="font-size:12.5px">불러오는 중…</p>`
        : !L.length
          ? `<p class="muted" style="font-size:12.5px">아직 순위에 오른 방이 없어요.</p>`
          : `<div class="stack" style="gap:4px">${L.slice(0, 20)
              .map(
                (
                  r,
                  i,
                ) => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13.5px;padding:2px 6px;border-radius:var(--r)${r.id === online.uid ? ';background:rgba(201,162,74,.12)' : ''}">
          <span class="row" style="gap:8px;align-items:center;min-width:0"><span class="num muted" style="width:20px">${medal[i] || i + 1}</span><span class="sigil" style="--hc:${(HOUSES[r.house] || {}).color || '#888'}"></span><span>${esc(r.name || '학생')}</span>${r.id !== online.uid ? `<button class="linkbtn" data-dorm-visit="${esc(r.id)}" style="font-size:12px">방 구경</button>` : ` <span class="chip" style="margin:0">나</span>`}</span>
          <span class="muted" style="font-size:12px">${roomN(r)}×${roomN(r)} · <b class="num" style="color:var(--vellum)">${r.cozyAll || 0}</b>점</span></div>`,
              )
              .join('')}</div>`
    }
    <p class="muted" style="font-size:12px">아늑함 총점은 100점을 넘어서도 계속 올라가요. 꿈결 경험치 보너스는 100점(+10%)까지예요. 방을 바꾸면 순위에는 조금 뒤에 반영돼요.</p>
  </div>`
}
function dormClaim() {
  const pm = dkPrevMonth(),
    prev = dormLeaders(pm),
    R = myRoom()
  if (
    !(prev[me.house] && prev[me.house].id === online.uid) ||
    (R.won && R.won[pm])
  )
    return
  R.won = R.won || {}
  R.won[pm] = 1
  R.wonN = (R.wonN || 0) + 1
  me.gold += 1000
  dormKeepsakes()
  pushLog(`이달의 방 보상 (${pm})`)
  save()
  render()
  toast('🏆 이달의 방 보상: 금화 1000 · 금빛 액자 · 칭호')
}
function dormVisHtml() {
  const R = myRoom(),
    cur = DVIS[R.vis] ? R.vis : 'all'
  return `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--ink-3);padding-top:10px"><span class="label" style="margin-right:4px">방 공개</span>
    ${Object.entries(DVIS)
      .map(
        ([k, n]) =>
          `<button class="pick" data-dorm="vis" data-id="${k}" aria-pressed="${cur === k}">${n}</button>`,
      )
      .join('')}</div>`
}
// 버튼들
document.addEventListener(
  'click',
  (ev) => {
    if (!me) return
    const v = ev.target.closest && ev.target.closest('[data-dorm-visit]')
    if (v) {
      dormVisit(v.dataset.dormVisit)
      return
    }
    const b = ev.target.closest && ev.target.closest('[data-dorm]')
    if (!b || b.disabled) return
    const a = b.dataset.dorm
    if (a === 'leave') dormLeave()
    else if (a === 'star') dormStar()
    else if (a === 'bookadd') dormBookAdd()
    else if (a === 'bookdel') dormBookDel(b.dataset.id)
    else if (a === 'claim') dormClaim()
    else if (a === 'vis') {
      const R = myRoom()
      R.vis = b.dataset.id
      save()
      dormPublish()
      render()
    }
  },
  true,
)
document.addEventListener('input', (ev) => {
  if (ev.target && ev.target.id === 'dorm-book')
    dorm.bookDraft = ev.target.value
})
TITLES.push({
  id: 'dorm_month',
  group: '기숙사',
  name: '이달의 방 주인',
  how: '이달의 방에 뽑히기',
  goal: 1,
  cur: () => (me.room && me.room.wonN) || 0,
})
// 다른 탭으로 가면 구경 중이던 방에서 나온다
document.addEventListener(
  'click',
  (ev) => {
    const t = ev.target.closest && ev.target.closest('[data-tab]')
    if (t && dorm.visit && t.dataset.tab !== 'room') {
      dorm.visit = null
      dorm.vdata = null
    }
  },
  true,
)
