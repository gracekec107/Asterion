/* ============ 칭호 ============ */
function cnt(k) {
  return (me.counts && me.counts[k]) || 0
}
function bump(k, n = 1) {
  me.counts = me.counts || {}
  me.counts[k] = cnt(k) + n
}
const CLASS_IDS = ['c_mag', 'c_hp', 'c_def', 'c_agi', 'c_spi']
const HOUSE_TITLE = {
  pyra: '붉은 거성의 불꽃',
  undine: '쌍성의 수호자',
  sylva: '푸른 섬광',
  luna: '보이지 않는 그림자',
}
// 순서 = 분류별 진열 순서. cur()은 진행도, goal은 목표치
const TITLES = [
  {
    id: 'graduate',
    group: '학원 생활',
    name: '아스테리온의 새내기',
    how: '신입생 안내 끝까지 마치기',
    goal: 1,
    cur: () => cnt('tutDone'),
  },
  {
    id: 'freshman',
    group: '학원 생활',
    name: '갓 입학한 신입생',
    how: '입학하기',
    goal: 1,
    cur: () => 1,
  },
  {
    id: 'diligent',
    group: '학원 생활',
    name: '성실한 학생',
    how: '수업 탭에서 수업 30번 듣기',
    goal: 30,
    cur: () => CLASS_IDS.reduce((a, k) => a + cnt('act:' + k), 0),
  },
  {
    id: 'honor',
    group: '학원 생활',
    name: '우등생',
    how: '수업 탭에서 수업 100번 듣기',
    goal: 100,
    cur: () => CLASS_IDS.reduce((a, k) => a + cnt('act:' + k), 0),
  },
  {
    id: 'bookworm',
    group: '학원 생활',
    name: '책벌레',
    how: '대도서관에서 15번 공부하기 (마법서 자습·명상 독서)',
    goal: 15,
    cur: () => cnt('act:study_mag') + cnt('act:study_spi'),
  },
  {
    id: 'stargazer',
    group: '학원 생활',
    name: '별을 보는 자',
    how: '별 관측 10번',
    goal: 10,
    cur: () => cnt('act:observe'),
  },
  {
    id: 'gardener',
    group: '학원 생활',
    name: '정원의 친구',
    how: '재료 채집 15번',
    goal: 15,
    cur: () => cnt('act:gather'),
  },
  {
    id: 'stroller',
    group: '학원 생활',
    name: '밤 산책 애호가',
    how: '산책 10번',
    goal: 10,
    cur: () => cnt('act:walk'),
  },
  {
    id: 'sleepy',
    group: '학원 생활',
    name: '잠꾸러기',
    how: '휴식 15번',
    goal: 15,
    cur: () => cnt('act:rest'),
  },
  {
    id: 'veteran',
    group: '학원 생활',
    name: '오랜 재학생',
    how: '입학 30일차 맞이하기',
    goal: 30,
    cur: () => today(),
  },
  {
    id: 'angler',
    group: '탐험',
    name: '별빛 낚시꾼',
    how: '별빛 호수에서 15번 낚시하기',
    goal: 15,
    cur: () => cnt('act:lake_fish'),
  },
  {
    id: 'wanderer',
    group: '탐험',
    name: '학원 구석구석',
    how: '학원 지도에서 탐사할 수 있는 모든 장소(학원 밖 포함)에서 한 번 이상 활동하기',
    get goal() {
      return Object.values(PLACES).filter((p) => p.acts && p.acts.length).length
    },
    cur: () =>
      Object.values(PLACES).filter(
        (p) =>
          p.acts && p.acts.length && p.acts.some((a) => cnt('act:' + a) > 0),
      ).length,
  },
  {
    id: 'outsider',
    group: '탐험',
    name: '학원 밖 탐험가',
    how: '고목 숲·별빛 호수·무너진 옛 탑·바람의 절벽에서 활동 30번',
    goal: 30,
    cur: () =>
      ['forest', 'lake', 'ruins', 'cliff'].reduce(
        (a, k) =>
          a +
          ((PLACES[k] && PLACES[k].acts) || []).reduce(
            (b, x) => b + cnt('act:' + x),
            0,
          ),
        0,
      ),
  },
  {
    id: 'dreamer',
    group: '탐험',
    name: '꿈결 여행자',
    how: '기숙사에서 꿈결 10번 마치기',
    goal: 10,
    cur: () => cnt('act:dream_review') + cnt('act:dream_explore'),
  },
  {
    id: 'fest_star',
    group: '학원 생활',
    name: '축제의 별',
    how: '별똥별 축제 매점에서 얻기',
    goal: 1,
    cur: () => cnt('festTitle'),
  },
  {
    id: 'fest_rain',
    group: '학원 생활',
    name: '별똥별이 쏟아진 밤',
    how: '별똥별 축제의 마지막 목표 보상 받기',
    goal: 1,
    cur: () => cnt('festGoal'),
  },
  {
    id: 'lab10',
    group: '도전',
    name: '실험실 견습생',
    how: '금지된 실험실 10층 돌파',
    goal: 10,
    cur: () => cnt('labBest'),
  },
  {
    id: 'lab20',
    group: '도전',
    name: '금단의 연구자',
    how: '금지된 실험실 20층 돌파',
    goal: 20,
    cur: () => cnt('labBest'),
  },
  {
    id: 'lab30',
    group: '도전',
    name: '완성작을 잠재운 자',
    how: '금지된 실험실 30층 돌파',
    goal: 30,
    cur: () => cnt('labBest'),
  },
  {
    id: 'labdex',
    group: '도전',
    name: '실험 일지의 주인',
    how: '실험실의 축복(내 탑 전용 포함)과 저주를 모두 만나기',
    goal: 1,
    cur: () =>
      me.lab &&
      me.lab.seen &&
      labDexBless().every((k) => me.lab.seen.b[k]) &&
      Object.keys(LAB_CURSE).every((k) => me.lab.seen.c[k])
        ? 1
        : 0,
  },
  {
    id: 'race_go',
    group: '도전',
    name: '하늘의 견습생',
    how: '비행 경주 처음 완주하기',
    goal: 1,
    cur: () => cnt('raceRun'),
  },
  {
    id: 'race_gold',
    group: '도전',
    name: '금빛 비행사',
    how: '비행 경주 주간 금메달 10번 따기',
    goal: 10,
    cur: () => cnt('raceGold'),
  },
  {
    id: 'race_win',
    group: '도전',
    name: '바람보다 빠른',
    how: '비행 경주 주간 1위 하기',
    goal: 1,
    cur: () => cnt('raceWin'),
  },
  {
    id: 'ln_dawn',
    past: true,
    event: true,
    group: '학원 생활',
    name: '가장 긴 밤의 새벽',
    how: '가장 긴 밤 마지막 목표 보상 받기',
    goal: 1,
    cur: () => cnt('lnGoal'),
  },
  {
    id: 'ln_reply',
    past: true,
    event: true,
    group: '학원 생활',
    name: '밤의 우체부',
    how: '소원 쪽지에 답 쪽지 5장 보내기',
    goal: 5,
    cur: () => cnt('lnReply'),
  },
  {
    id: 'ln_keeper',
    past: true,
    event: true,
    group: '학원 생활',
    name: '밤을 지킨 자',
    how: '가장 긴 밤 7일 동안 매일 등불 밝히기',
    goal: 7,
    cur: () => cnt('lnNights'),
  },
  {
    id: 'hv_feast',
    past: true,
    event: true,
    group: '학원 생활',
    name: '풍요의 감사제',
    how: '수확제 감사의 제단 마지막 목표 보상 받기',
    goal: 1,
    cur: () => cnt('hvGoal'),
  },
  {
    id: 'exs_mon',
    past: true,
    event: true,
    group: '학원 생활',
    name: '원소의 지휘자',
    how: '신학기 테스트 · 원소 마법학 실기 S',
    goal: 1,
    cur: () => cnt('exS_mon'),
  },
  {
    id: 'exs_tue',
    past: true,
    event: true,
    group: '학원 생활',
    name: '빈틈없는 결계사',
    how: '신학기 테스트 · 결계학 실기 S',
    goal: 1,
    cur: () => cnt('exS_tue'),
  },
  {
    id: 'exs_wed',
    past: true,
    event: true,
    group: '학원 생활',
    name: '바람을 가르는 자',
    how: '신학기 테스트 · 비행 수업 실기 S',
    goal: 1,
    cur: () => cnt('exS_wed'),
  },
  {
    id: 'exs_thu',
    past: true,
    event: true,
    group: '학원 생활',
    name: '별을 읽는 자',
    how: '신학기 테스트 · 점성술 필기 S',
    goal: 1,
    cur: () => cnt('exS_thu'),
  },
  {
    id: 'exs_fri',
    past: true,
    event: true,
    group: '학원 생활',
    name: '비밀을 푼 연금술사',
    how: '신학기 테스트 · 연금술 실기 S',
    goal: 1,
    cur: () => cnt('exS_fri'),
  },
  {
    id: 'exs_sat',
    past: true,
    event: true,
    group: '학원 생활',
    name: '다정한 돌봄이',
    how: '신학기 테스트 · 사역마 돌봄 실기 S',
    goal: 1,
    cur: () => cnt('exS_sat'),
  },
  {
    id: 'exs_all',
    past: true,
    event: true,
    group: '학원 생활',
    name: '신학기 수석',
    how: '신학기 테스트 · 여섯 과목 모두 S',
    goal: 1,
    cur: () => cnt('exS_all'),
  },
  {
    id: 'hv_pair',
    past: true,
    event: true,
    group: '학원 생활',
    name: '비히텔른의 짝',
    how: '수확제 무도회에서 비히텔른 짝과 만나기',
    goal: 1,
    cur: () => cnt('hvPair'),
  },
  {
    id: 'hv_guess',
    past: true,
    event: true,
    group: '학원 생활',
    name: '눈치 백단',
    how: '비히텔른 짝의 정체 맞히기',
    goal: 1,
    cur: () => cnt('hvGuess'),
  },
  {
    id: 'hv_dance',
    past: true,
    event: true,
    group: '학원 생활',
    name: '수확제의 춤',
    how: '무도회 날 비히텔른 짝과 함께 춤추기',
    goal: 1,
    cur: () => cnt('hvDance'),
  },
  {
    id: 'hv_legend',
    past: true,
    event: true,
    group: '학원 생활',
    name: '비히텔른의 전설',
    how: '비히텔른 교류 점수 40 이상으로 무도회 맞이하기',
    goal: 1,
    cur: () => cnt('hvLegend'),
  },
  {
    id: 'fest_100',
    group: '학원 생활',
    name: '별똥별 수집가',
    how: '별똥별 조각 모두 500개 줍기',
    goal: 500,
    cur: () => cnt('festShard'),
  },
  {
    id: 'awaken1',
    group: '성장',
    name: '깨어나는 별',
    how: '성좌 각성 1단계',
    goal: 1,
    cur: () => awkOf(me),
  },
  {
    id: 'awaken5',
    group: '성장',
    name: '별자리의 화신',
    how: '성좌 각성 5단계 (완전한 각성)',
    goal: 5,
    cur: () => awkOf(me),
  },
  {
    id: 'trip1',
    group: '사역마',
    name: '첫 원정',
    how: '사역마 원정 1번 다녀오기',
    goal: 1,
    cur: () => cnt('trip'),
  },
  {
    id: 'trip30',
    group: '사역마',
    name: '원정대장',
    how: '사역마 원정 30번 다녀오기',
    goal: 30,
    cur: () => cnt('trip'),
  },
  {
    id: 'tower10',
    group: '도전',
    name: '탑을 오르는 자',
    how: '성좌의 탑 10층 돌파',
    goal: 10,
    cur: () => (me.tower && me.tower.best) || 0,
  },
  {
    id: 'tower25',
    group: '도전',
    name: '별을 향한 계단',
    how: '성좌의 탑 25층 돌파',
    goal: 25,
    cur: () => (me.tower && me.tower.best) || 0,
  },
  {
    id: 'tower50',
    group: '도전',
    name: '성좌의 정점',
    how: '성좌의 탑 50층 돌파',
    goal: 50,
    cur: () => (me.tower && me.tower.best) || 0,
  },
  {
    id: 'mast1',
    group: '성장',
    name: '주문 장인',
    how: '주문 하나를 숙련도 「통달한」 단계까지',
    goal: 1,
    cur: () => mastCount(5),
  },
  {
    id: 'mast5',
    group: '성장',
    name: '만능 마법사',
    how: '주문 다섯 개를 숙련도 「능숙한」 단계 이상으로',
    goal: 5,
    cur: () => mastCount(4),
  },
  {
    id: 'fish_king',
    group: '탐험',
    name: '이번 주의 강태공',
    how: '낚시 대회 1위 하기',
    goal: 1,
    cur: () => cnt('fishKing'),
  },
  {
    id: 'fish_100',
    group: '탐험',
    name: '100cm의 손맛',
    how: '대회용 물고기 100cm 이상 낚기',
    goal: 1,
    cur: () => cnt('fish100'),
  },
  {
    id: 'fish_dex',
    group: '탐험',
    name: '호수 박사',
    how: '대회용 물고기 8종 모두 낚기',
    goal: 8,
    cur: () =>
      me.fishing && me.fishing.sp ? Object.keys(me.fishing.sp).length : 0,
  },
  {
    id: 'curious',
    group: '탐험',
    name: '호기심 대장',
    how: '뜻밖의 일 20번 겪기',
    goal: 20,
    cur: () => cnt('event'),
  },
  {
    id: 'explorer',
    group: '탐험',
    name: '미궁 탐험가',
    how: '통로 탐색 10번',
    goal: 10,
    cur: () => cnt('act:explore'),
  },
  {
    id: 'hunter',
    group: '탐험',
    name: '마물 사냥꾼',
    how: '전투에서 10번 이기기',
    goal: 10,
    cur: () => cnt('win'),
  },
  {
    id: 'slayer',
    group: '탐험',
    name: '미궁의 정복자',
    how: '깊은 층에서 5번 이기기',
    goal: 5,
    cur: () => cnt('deepWin'),
  },
  {
    id: 'mimic',
    group: '탐험',
    name: '미믹 생존자',
    how: '보물상자 미믹 물리치기',
    goal: 1,
    cur: () => cnt('mimic'),
  },
  {
    id: 'stubborn',
    group: '탐험',
    name: '굴하지 않는 자',
    how: '전투에서 5번 지기',
    goal: 5,
    cur: () => cnt('loss'),
  },
  {
    id: 'smith',
    group: '공방과 매점',
    name: '강화의 달인',
    how: '무기를 +10까지 강화하기',
    goal: 1,
    cur: () => cnt('enhMax'),
  },
  {
    id: 'diligent2',
    group: '학원 생활',
    name: '과제의 달인',
    how: '과제 50개 완료하기',
    goal: 50,
    cur: () => cnt('questDone'),
  },
  {
    id: 'dexmon',
    group: '도감',
    name: '마물 학자',
    how: '마물 도감 100% 완성',
    goal: 1,
    cur: () => cnt('dexDone:mon'),
  },
  {
    id: 'dexfish',
    group: '도감',
    name: '호수의 낚시왕',
    how: '낚시 도감 100% 완성',
    goal: 1,
    cur: () => cnt('dexDone:fish'),
  },
  {
    id: 'dexev',
    group: '도감',
    name: '학원의 이야기꾼',
    how: '이야기 도감 100% 완성',
    goal: 1,
    cur: () => cnt('dexDone:ev'),
  },
  {
    id: 'giver',
    group: '학원 생활',
    name: '마음씨 고운 학생',
    how: '친구에게 선물 10번 보내기',
    goal: 10,
    cur: () => cnt('giftSent'),
  },
  {
    id: 'petfriend',
    group: '사역마',
    name: '사역마의 친구',
    how: '사역마 처음 부화시키기',
    goal: 1,
    cur: () => cnt('hatch'),
  },
  {
    id: 'petdragon',
    group: '사역마',
    name: '별을 품은 조련사',
    how: '아기 성룡 부화시키기',
    goal: 1,
    cur: () => cnt('hatchDragon'),
  },
  {
    id: 'dressed',
    group: '공방과 매점',
    name: '멋쟁이 마법사',
    how: '무기·로브·장신구를 모두 장착하기',
    goal: 1,
    cur: () => (equipped() && gearEq('robe') && gearEq('acc') ? 1 : 0),
  },
  {
    id: 'relics',
    group: '공방과 매점',
    name: '전설의 수집가',
    how: '희귀 장비 3종 모두 모으기',
    goal: 3,
    cur: () =>
      ['master', 'seal', 'feather'].filter((id) =>
        gearOf(id === 'master' ? 'robe' : 'acc', id),
      ).length,
  },
  {
    id: 'alchemist',
    group: '공방과 매점',
    name: '견습 연금술사',
    how: '공방에서 10번 만들기',
    goal: 10,
    cur: () => cnt('craft'),
  },
  {
    id: 'craft5',
    group: '공방과 매점',
    name: '공방 장인',
    how: '공방 숙련 Lv 5',
    goal: 5,
    cur: () => craftLv(),
  },
  {
    id: 'craft10',
    group: '공방과 매점',
    name: '별빛 연금술사',
    how: '공방 숙련 Lv 10',
    goal: 10,
    cur: () => craftLv(),
  },
  {
    id: 'master',
    group: '공방과 매점',
    name: '공방의 주인',
    how: '공방에서 50번 만들기',
    goal: 50,
    cur: () => cnt('craft'),
  },
  {
    id: 'bigspender',
    group: '공방과 매점',
    name: '매점의 큰손',
    how: '매점에서 금화 2,000 쓰기',
    goal: 2000,
    cur: () => cnt('spent'),
  },
  {
    id: 'lv5',
    group: '성장',
    name: '떠오르는 별',
    how: 'LV 5 달성',
    goal: 5,
    cur: () => me.level,
  },
  {
    id: 'lv10',
    group: '성장',
    name: '빛나는 별',
    how: 'LV 10 달성',
    goal: 10,
    cur: () => me.level,
  },
  {
    id: 'lv20',
    group: '성장',
    name: '아스테리온의 별',
    how: 'LV 20 달성',
    goal: 20,
    cur: () => me.level,
  },
  {
    id: 'cls4',
    group: '클래스',
    name: '숙련 마법사',
    how: '4클래스 도달',
    goal: 4,
    cur: () => clsOf(me),
  },
  {
    id: 'cls7',
    group: '클래스',
    name: '대마법사',
    how: '7클래스 도달',
    goal: 7,
    cur: () => clsOf(me),
  },
  {
    id: 'cls8',
    group: '클래스',
    name: '별에 닿은 자',
    how: '8클래스 도달',
    goal: 8,
    cur: () => clsOf(me),
  },
  {
    id: 'festa1',
    group: '탑 대항전',
    name: '성렬제의 별',
    how: '성렬제 우승 탑의 일원으로 보상 받기',
    goal: 1,
    cur: () => cnt('seasonWin'),
  },
  {
    id: 'festa3',
    group: '탑 대항전',
    name: '네 별의 지배자',
    how: '성렬제 우승 3번',
    goal: 3,
    cur: () => cnt('seasonWin'),
  },
  {
    id: 'raid1',
    group: '레이드',
    name: '보스 사냥꾼',
    how: '협동 레이드 토벌 보상 받기',
    goal: 1,
    cur: () => cnt('raidClear'),
  },
  {
    id: 'duo1',
    group: '인연의 미궁',
    name: '맞잡은 손',
    how: '인연의 미궁 처음 돌파',
    goal: 1,
    cur: () => cnt('duoWin'),
  },
  {
    id: 'duo10',
    group: '인연의 미궁',
    name: '끊어지지 않는 실',
    how: '인연의 미궁 10번 돌파',
    goal: 10,
    cur: () => cnt('duoWin'),
  },
  {
    id: 'bond5',
    group: '인연의 미궁',
    name: '손발이 맞는 짝',
    how: '한 친구와 인연도 Lv 5 되기',
    goal: 5,
    cur: () => bondMaxLv(),
  },
  {
    id: 'bond10',
    group: '인연의 미궁',
    name: '하나의 별자리',
    how: '한 친구와 인연도 Lv 10 되기',
    goal: 10,
    cur: () => bondMaxLv(),
  },
  {
    id: 'duo30',
    group: '인연의 미궁',
    name: '운명을 엮는 자',
    how: '인연의 미궁 30번 돌파',
    goal: 30,
    cur: () => cnt('duoWin'),
  },
  {
    id: 'raid10',
    group: '레이드',
    name: '별을 삼킨 자의 천적',
    how: '협동 레이드 토벌 10번',
    goal: 10,
    cur: () => cnt('raidClear'),
  },
  {
    id: 'house',
    group: '성장',
    name: null,
    how: 'LV 8 달성 (소속 탑마다 다른 칭호)',
    goal: 8,
    cur: () => me.level,
  },
]
function titleName(t, house) {
  return t.id === 'house' ? HOUSE_TITLE[house || me.house] : t.name
}
function titleById(id) {
  return TITLES.find((t) => t.id === id)
}
function titleLabel(id, house) {
  const t = titleById(id)
  return t ? titleName(t, house) : ''
}
function checkTitles() {
  if (!me) return
  me.titles = me.titles || []
  const fresh = TITLES.filter(
    (t) => !me.titles.includes(t.id) && t.cur() >= t.goal,
  )
  if (!fresh.length) return
  for (const t of fresh) {
    me.titles.push(t.id)
    addPts(20)
    me.log = [
      { day: today(), text: `칭호 획득: 「${titleName(t)}」` },
      ...(me.log || []),
    ].slice(0, 12)
  }
  if (!me.title) me.title = fresh[0].id
  setTimeout(
    () =>
      toast(
        `새 칭호를 얻었어요: 「${fresh.map((t) => titleName(t)).join('」, 「')}」`,
      ),
    50,
  )
}
// 이벤트 칭호는 '이벤트' 분류로 따로 모은다 (분류 안에서 이벤트별로 나눠 보여 준다)
const TITLE_EVENTS = [
  ['exs_', '두근두근 신학기 테스트'],
  ['hv_', '수확제'],
  ['ln_', '가장 긴 밤'],
  ['fest_', '별똥별 축제'],
]
for (const t of TITLES) {
  const ev = TITLE_EVENTS.find(([pre]) => t.id.startsWith(pre))
  if (t.event || ev) {
    t.group = '이벤트'
    t.evName = ev ? ev[1] : '기타 이벤트'
  }
}
let titleOpen = false
function titleCard(t, owned) {
  const has = owned.includes(t.id),
    on = me.title === t.id,
    cur = Math.min(t.cur(), t.goal)
  const nm = has ? titleName(t) : t.id === 'house' ? '???' : titleName(t)
  return has
    ? `<button class="ttl has" data-title="${t.id}" aria-pressed="${on}"><span class="t">「${nm}」</span><span class="d">${on ? '착용 중' : '눌러서 착용'} · ${t.how}</span></button>`
    : `<div class="ttl"><span class="t">「${nm}」</span><span class="d">${t.how}</span><div class="gauge" style="height:4px"><i style="width:${(cur / t.goal) * 100}%;background:var(--brass-deep)"></i></div><span class="d num">${cur.toLocaleString()} / ${t.goal.toLocaleString()}</span></div>`
}
function titlesPanel() {
  const owned = me.titles || []
  const shown = (t) => !t.past || owned.includes(t.id)
  const groups = [...new Set(TITLES.map((t) => t.group))].filter(
    (g) => g !== '이벤트' && TITLES.some((t) => t.group === g && shown(t)),
  )
  const evList = TITLES.filter((t) => t.group === '이벤트' && shown(t)),
    evNames = [...new Set(evList.map((t) => t.evName))]
  return `<div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:center">
      <div><div class="label">칭호</div><div style="margin-top:2px">모은 칭호 <b class="num" style="color:var(--brass)">${owned.length}</b> / ${TITLES.filter((t) => !t.past || owned.includes(t.id)).length}</div></div>
      <button class="btn" data-titles="1">${titleOpen ? '접기' : '칭호 보기'}</button>
    </div>
    ${
      titleOpen
        ? groups
            .map(
              (
                g,
              ) => `<div class="stack" style="gap:8px"><span class="label">${g}</span>
      <div class="titles">${TITLES.filter((t) => t.group === g && shown(t))
        .map((t) => titleCard(t, owned))
        .join('')}</div></div>`,
            )
            .join('') +
          (evList.length
            ? `<div class="stack ttlev" style="gap:10px"><span class="label">✺ 이벤트 칭호 <span class="muted" style="font-size:11px;letter-spacing:0">· 이벤트 기간에만 얻을 수 있어요</span></span>
                ${evNames
                  .map((n) => {
                    const L = evList.filter((t) => t.evName === n)
                    return `<div class="stack" style="gap:6px"><span class="label">${n}</span>
          <div class="titles">${L.map((t) => titleCard(t, owned)).join('')}</div></div>`
                  })
                  .join('')}</div>`
            : '')
        : ''
    }
  </div>`
}
