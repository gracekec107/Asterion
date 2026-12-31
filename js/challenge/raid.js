/* ============ 협동 보스 레이드 ============ */
// 한국 시간 하루에 보스 한 마리. 모두가 준 피해의 합으로 공유 체력이 깎인다.
const RAID_TRIES = 3,
  RAID_TURNS = 10,
  RAID_FATIGUE = 10
const RAID_BOSSES = [
  {
    key: 'novark',
    name: '별을 삼킨 고룡 · 노바르크',
    house: 'pyra',
    lair: '지하 미궁 최심층',
    d: '떨어진 별을 삼키며 수천 년을 잠들어 있던 고룡. 숨결에 별의 불꽃이 섞여 있어요.',
  },
  {
    key: 'mistea',
    name: '안개의 여왕 · 미스테아',
    house: 'undine',
    lair: '별빛 호수 깊은 곳',
    d: '호수의 안개를 옷처럼 두른 여왕. 상처를 물안개로 메워 버려요.',
  },
  {
    key: 'kaerun',
    name: '폭풍 그리폰 왕 · 카에룬',
    house: 'sylva',
    lair: '바람의 절벽 꼭대기',
    d: '절벽의 그리폰들을 다스리는 왕. 날갯짓 한 번에 번개가 일어요.',
  },
  {
    key: 'quintus',
    name: '다섯 번째 탑의 망령 · 퀸투스',
    house: 'luna',
    lair: '무너진 옛 탑',
    d: '무너진 다섯 번째 탑의 마지막 탑주. 그림자가 되어서도 탑을 지키고 있어요.',
  },
]
const RAID_CLEAR_RW = { gold: 1000, dust: 15, item: { elixir: 2 }, pts: 150 }
const RAID_DAYS = 7 // 보스 한 마리가 머무는 기간(일)
const RAID_HP_MULT = 25 // 레이드 공유 체력 배율 (예전 1배 → 5배 → 25배, 2026-12-26)
const raid = {
  id: null,
  doc: null,
  hits: [],
  unsubs: [],
  prev: null,
  prevHits: [],
  loading: false,
  timer: null,
}
function raidIdFor(t) {
  return 'RW' + seasonId(t || Date.now()).slice(1)
}
function raidBossFor(t) {
  const wk = Math.floor((weekStart(t || Date.now()) + KST) / WEEK)
  return RAID_BOSSES[((wk % 4) + 4) % 4]
}
// 레벨별 한 번 도전에서 기대되는 피해량 (시뮬레이션으로 맞춘 값)
function raidExpected(lv) {
  return Math.round(30 * Math.pow(Math.max(1, lv), 1.2))
}
function raidHpFor(students) {
  const share = students.reduce(
    (a, st) => a + raidExpected(st.level || 1) * RAID_TRIES * 0.7,
    0,
  )
  return Math.max(Math.round(share), raidExpected(5) * RAID_TRIES * 2)
}
function raidTotal(hits) {
  return hits.reduce((a, h) => a + (Number(h.dmg) || 0), 0)
}
function raidLeft() {
  return raid.doc ? Math.max(0, raid.doc.maxHp - raidTotal(raid.hits)) : 0
}
function myHit(hits) {
  return (hits || raid.hits).find((h) => h.id === online.uid) || null
}
function triesKey() {
  return raid.id + ':' + dayId()
}
function triesLeft() {
  return me.raidTries && me.raidTries.id === triesKey()
    ? Math.max(0, RAID_TRIES - me.raidTries.n)
    : RAID_TRIES
}
// 이번 주 레이드: raids/{주 id}에서 시작해, 운영자가 보스를 더 부르면 next를 따라 다음 보스로 넘어간다
function startRaid(db, chainId) {
  const base = raidIdFor()
  if (!chainId) {
    stopRaid()
    raid.base = base
    raid.chainPrev = null
  } else {
    raid.unsubs.forEach((u) => u())
    raid.unsubs = []
    if (typeof rp !== 'undefined' && rp.lobUnsub) rpLobbyWatch(false)
  }
  const id = chainId || base
  raid.id = id
  raid.doc = null
  raid.hits = []
  const ref = db.doc(`raids/${id}`)
  raid.unsubs.push(
    ref.onSnapshot(
      (snap) => {
        if (raid.id !== id) return
        raid.doc = snap.exists ? snap.data() : null
        if (!snap.exists && !chainId && !raid.loading) ensureRaidDoc(db, id)
        if (raid.doc && raid.doc.next && raid.doc.next !== id) {
          const cp = (raid.chainPrev = {
            id,
            doc: raid.doc,
            hits: raid.hits.slice(),
          })
          db.collection(`raids/${id}/hits`)
            .get()
            .then((qs) => {
              cp.hits = qs.docs
                .filter((d) => d.exists)
                .map((d) => ({ id: d.id, ...d.data() }))
              raidRefresh()
            })
            .catch(() => {})
          startRaid(db, raid.doc.next)
          raidRefresh()
          return
        }
        raidRefresh()
      },
      (err) => console.warn('레이드를 불러오지 못했어요:', err && err.code),
    ),
  )
  raidHitsWatch(raidHitsWanted(), true)
  if (chainId)
    return // 지난주 레이드 (보상 받기용) · 지난주에 보스를 더 불렀다면 마지막 보스까지 따라간다
  ;(async () => {
    try {
      let pid = raidIdFor(weekStart(Date.now()) - 1000),
        sn = await db.doc(`raids/${pid}`).get()
      for (let i = 0; i < 6 && sn && sn.exists && sn.data().next; i++) {
        pid = sn.data().next
        sn = await db.doc(`raids/${pid}`).get()
      }
      raid.prev = sn && sn.exists ? { id: pid, ...sn.data() } : null
      raidRefresh()
      raid.unsubs.push(
        db.collection(`raids/${pid}/hits`).onSnapshot(
          (qs) => {
            raid.prevHits = qs.docs
              .filter((d) => d.exists)
              .map((d) => ({ id: d.id, ...d.data() }))
            raidRefresh()
          },
          () => {},
        ),
      )
    } catch (e) {}
  })()
  raid.timer = setInterval(() => {
    if (raidIdFor() !== raid.base && online.db) startRaid(online.db)
  }, 60000)
}
/* 이번 주 레이드 기록(hits)은 누가 칠 때마다 바뀐다. 모두가 늘 지켜보면 한 번 칠 때마다 접속자 수만큼 읽기가 생겨서,
   레이드·클럽 화면을 보거나 레이드 전투 중일 때만 실시간으로 받고, 그 밖에는 마지막으로 받은 기록을 그대로 둔다. */
function raidHitsWanted() {
  return (
    tab === 'raid' ||
    tab === 'club' ||
    !!(battle && /raid|rparty/.test(battle.kind || ''))
  )
}
function raidHitsWatch(on, reset) {
  const db = online.db
  if (!db || !raid.id) return
  if (reset && raid.hitsUnsub) {
    raid.hitsUnsub()
    raid.hitsUnsub = null
  }
  if (on && (!raid.hitsUnsub || raid.hitsId !== raid.id)) {
    if (raid.hitsUnsub) raid.hitsUnsub()
    const id = (raid.hitsId = raid.id)
    let un = null
    raid.hitsUnsub = () => {
      if (un) un()
    } // 먼저 자리를 잡아 두어 같은 구독이 겹치지 않게
    un = db.collection(`raids/${id}/hits`).onSnapshot(
      (qs) => {
        if (raid.id !== id) return
        raid.hits = qs.docs
          .filter((d) => d.exists)
          .map((d) => ({ id: d.id, ...d.data() }))
        raid.hitsLive = true
        raidRefresh()
      },
      (err) =>
        console.warn('레이드 기록을 불러오지 못했어요:', err && err.code),
    )
  } else if (!on && raid.hitsUnsub) {
    raid.hitsUnsub()
    raid.hitsUnsub = null
    raid.hitsLive = false
  }
}
function stopRaid() {
  raid.unsubs.forEach((u) => u())
  raid.unsubs = []
  if (raid.hitsUnsub) {
    raid.hitsUnsub()
    raid.hitsUnsub = null
  }
  raid.hitsLive = false
  if (raid.timer) clearInterval(raid.timer)
  Object.assign(raid, {
    id: null,
    base: null,
    doc: null,
    hits: [],
    prev: null,
    prevHits: [],
    chainPrev: null,
    timer: null,
  })
}
function raidDocFor(bossKey, n) {
  const now = Date.now(),
    active = [
      { ...me },
      ...opponents().filter((o) => now - lastSeenOf(o) < 7 * 86400000),
    ]
  const avgLv = Math.round(
    active.reduce((a, x) => a + (x.level || 1), 0) / active.length,
  )
  return {
    boss: bossKey,
    maxHp: raidHpFor(active) * RAID_DAYS * RAID_HP_MULT,
    hpMult: RAID_HP_MULT,
    lv: Math.max(3, avgLv + 3),
    players: active.length,
    createdAt: now,
    createdBy: online.uid,
    n: n || 1,
  }
}
// 운영자: 이번 주에 보스를 한 마리 더 부른다 (지금 보스 다음 차례의 보스)
async function raidSummonNext() {
  if (!notice.admin || !online.db || !raid.doc || raid.summoning) return
  raid.summoning = true
  raid.summonAsk = false
  render()
  try {
    const cur = raidBossObj(),
      i = RAID_BOSSES.findIndex((b) => b.key === cur.key),
      nb = RAID_BOSSES[(i + 1) % RAID_BOSSES.length]
    const n = (raid.doc.n || 1) + 1,
      nid = `${raid.base}-${n}`
    await rosterReady()
    await online.db.doc(`raids/${nid}`).set(raidDocFor(nb.key, n))
    await online.db.doc(`raids/${raid.id}`).update({ next: nid })
    toast(`✦ ${nb.name}을(를) 불러냈어요! 학생들이 새로 도전할 수 있어요.`)
  } catch (e) {
    toast(
      `보스를 부르지 못했어요. (${(e && e.code) || '오류'} · Firestore 규칙을 확인해 주세요)`,
    )
  }
  raid.summoning = false
  render()
}
async function ensureRaidDoc(db, id) {
  raid.loading = true
  try {
    const snap = await db.doc(`raids/${id}`).get()
    if (!snap.exists) {
      await rosterReady()
      await db.doc(`raids/${id}`).set(raidDocFor(raidBossFor().key, 1))
    }
  } catch (e) {
    console.warn('레이드를 열지 못했어요:', e && e.code)
  }
  raid.loading = false
}
// 운영자 기기: 이미 열린 이번 주 보스도 새 배율로 맞춘다 (아직 쓰러지지 않았을 때 한 번)
function raidFixMult() {
  const d = raid.doc
  if (
    !d ||
    !notice.admin ||
    !online.db ||
    raid.fixing ||
    (d.hpMult || 1) === RAID_HP_MULT ||
    raidTotal(raid.hits) >= d.maxHp
  )
    return
  raid.fixing = true
  const m = RAID_HP_MULT / (d.hpMult || 1)
  online.db
    .doc(`raids/${raid.id}`)
    .update({ maxHp: Math.round(d.maxHp * m), hpMult: RAID_HP_MULT })
    .then(() =>
      toast(`이번 주 레이드 보스 체력을 ${RAID_HP_MULT}배로 맞췄어요.`),
    )
    .catch((e) => {
      console.warn('레이드 체력을 바꾸지 못했어요:', e && e.code)
      raid.fixFail = true
    })
    .finally(() => {
      if (!raid.fixFail) raid.fixing = false
    })
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-raid-summon]')
  if (!b || b.disabled || !notice.admin) return
  const k = b.dataset.raidSummon
  if (k === 'ask') {
    raid.summonAsk = true
    render()
  } else if (k === 'no') {
    raid.summonAsk = false
    render()
  } else if (k === 'go') raidSummonNext()
})
function raidRefresh() {
  raidFixMult()
  if (tab === 'raid' && !battle) render()
  else renderTabs()
}
function raidBossObj() {
  return (
    RAID_BOSSES.find((b) => b.key === (raid.doc && raid.doc.boss)) ||
    raidBossFor()
  )
}
function raidClaimable() {
  const out = []
  for (const [id, doc, hits] of [
    [raid.id, raid.doc, raid.hits],
    [
      raid.chainPrev && raid.chainPrev.id,
      raid.chainPrev && raid.chainPrev.doc,
      raid.chainPrev ? raid.chainPrev.hits : [],
    ],
    [raid.prev && raid.prev.id, raid.prev, raid.prevHits],
  ]) {
    if (!id || !doc) continue
    const mine = myHit(hits)
    if (
      mine &&
      mine.dmg > 0 &&
      raidTotal(hits) >= doc.maxHp &&
      !(me.raidClaimed && me.raidClaimed[id])
    )
      out.push(id)
  }
  return out
}
function claimRaid(id) {
  if (!raidClaimable().includes(id)) return
  me.raidClaimed = me.raidClaimed || {}
  me.raidClaimed[id] = true
  const keys = Object.keys(me.raidClaimed).sort()
  while (keys.length > 10) delete me.raidClaimed[keys.shift()]
  giveRw(RAID_CLEAR_RW)
  bump('raidClear')
  if (Math.random() < 0.35) {
    const nm = giveGear('robe', 'master')
    setTimeout(() => toast(`✦ 보스가 남긴 ${nm}을(를) 얻었어요!`), 500)
  }
  if (Math.random() < 0.6) {
    addEgg('star')
    setTimeout(() => toast('✨ 보스가 남긴 별빛 알을 얻었어요!'), 300)
  }
  pushLog('협동 레이드 토벌 보상')
  save()
  render()
  toast(`레이드 토벌 보상: ${rwText(RAID_CLEAR_RW)}`)
}
function startRaidFight() {
  if (
    !raid.doc ||
    !raid.hitsLive ||
    battle ||
    triesLeft() <= 0 ||
    raidLeft() <= 0 ||
    me.fatigue >= 90
  )
    return
  const B = raidBossObj(),
    lv = raid.doc.lv || 10
  const st = scaledStats(B.house, lv)
  for (const k in st) st[k] = Math.round(st[k] * 0.85)
  me.raidTries = {
    id: triesKey(),
    n:
      (me.raidTries && me.raidTries.id === triesKey() ? me.raidTries.n : 0) + 1,
  }
  addFatigue(RAID_FATIGUE)
  startBattle('raid', {
    name: B.name,
    house: B.house,
    level: lv,
    stats: st,
    trait: 'leo',
    cls: 1,
  })
  battle.e.spells = battle.e.spells.filter((x) => !x.once)
  battle.raid = { id: raid.id, limit: RAID_TURNS, dealt: 0 }
  battle.e.hp = battle.e.mhp = 1e9
  addLog(
    `공유 체력 ${raidLeft().toLocaleString()} 남은 ${B.name}에게 도전! ${RAID_TURNS}턴 동안 최대한 많은 피해를 주세요.`,
    's',
  )
  save()
  render()
}
function raidFightDmg() {
  return battle && battle.raid ? battle.raid.dealt : 0
}
async function finishRaidFight(byTime) {
  if (!battle || !battle.raid || battle.over) return
  battle.over = true
  battle.result = true
  const dmg = Math.round(raidFightDmg()),
    id = battle.raid.id
  const prevDmg = (myHit() && myHit().dmg) || 0,
    killed = raidLeft() > 0 && raidLeft() - dmg <= 0
  const exp = 40 + me.level * 10,
    gold = 30 + me.level * 5
  gainExp(exp)
  me.gold += gold
  addPts(15)
  bump('raidTry')
  addLog(
    byTime
      ? `${RAID_TURNS}턴이 지났다. 이번 도전에서 ${dmg.toLocaleString()} 피해!`
      : `쓰러졌지만 ${dmg.toLocaleString()} 피해를 남겼다.`,
    's',
  )
  battle.reward = `레이드 피해 ${dmg.toLocaleString()} · 경험치 +${exp} · 금화 +${gold}${killed ? ' · ✦ 보스 토벌! 레이드 탭에서 보상을 받으세요' : ''}`
  {
    const fs = festGain(3)
    if (fs) battle.reward += ` · 🌠 조각 +${fs}`
  }
  pushLog(`레이드 도전: 피해 ${dmg.toLocaleString()}`)
  levelCheck()
  save()
  render()
  try {
    const ref = online.db.doc(`raids/${id}/hits/${online.uid}`)
    let cur = raid.hitsLive ? myHit() : null
    if (!cur || raid.id !== id) {
      const sn = await ref.get().catch(() => null)
      cur = sn && sn.exists ? sn.data() : null
    }
    await ref.set({
      dmg: ((cur && cur.dmg) || 0) + dmg,
      tries: ((cur && cur.tries) || 0) + 1,
      name: me.name,
      house: me.house,
      at: Date.now(),
    })
  } catch (e) {
    toast('레이드 기록을 저장하지 못했어요. Firestore 규칙을 확인해 주세요.')
  }
}
function raidView() {
  const B = raidBossObj(),
    doc = raid.doc
  if (!doc)
    return `<section class="panel stack"><div class="label">협동 레이드</div><p class="muted" style="margin:0">이번 주 보스를 불러오는 중이에요…</p></section>`
  const total = raidTotal(raid.hits),
    left = Math.max(0, doc.maxHp - total),
    dead = left <= 0,
    pct = Math.min(100, (total / doc.maxHp) * 100)
  const ranks = raid.hits
      .filter((h) => h.dmg > 0)
      .sort((a, b) => b.dmg - a.dmg),
    mine = myHit(),
    myRank = ranks.findIndex((h) => h.id === online.uid) + 1
  const h = HOUSES[B.house],
    tl = triesLeft(),
    claims = raidClaimable()
  const endAt = seasonRange().end
  return `<section class="stack">
    <div class="panel stack boss" style="--hc:${h.color}">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">
        <div class="row" style="gap:14px;align-items:center;min-width:0">
          <div class="bosspic${dead ? ' dead' : ''}" aria-hidden="true">${dead ? '✕' : '♛'}</div>
          <div style="min-width:0"><div class="label">이번 주 ${(doc.n || 1) > 1 ? `${doc.n}번째 ` : ''}레이드 보스 · ${B.lair}</div>
            <h2 style="font-size:24px;margin-top:2px">${B.name}</h2>
            <div class="muted" style="font-size:13px">LV ${doc.lv} · <span class="sigil" style="--hc:${h.color}"></span>${h.name} 계열 · ${B.d}</div></div></div>
        <div style="text-align:right;flex:none"><div class="muted" style="font-size:12px">사라지기까지</div><div class="num" style="font-size:18px;color:var(--brass)">${fmtLeftLong(endAt - Date.now())}</div></div>
      </div>
      <div>
        <div class="row" style="justify-content:space-between;font-size:13px"><span>${dead ? "<b style='color:var(--ok)'>토벌 완료!</b>" : '공유 체력'}</span>
          <span class="num">${left.toLocaleString()} / ${doc.maxHp.toLocaleString()}</span></div>
        <div class="bossbar"><i style="width:${100 - pct}%"></i></div>
        <div class="muted" style="font-size:12px;margin-top:3px">참여 ${ranks.length}명 · 누적 피해 ${total.toLocaleString()} (${pct.toFixed(1)}%)</div>
      </div>
      <div class="muted" style="font-size:13px">한 번 도전에 ${RAID_TURNS}턴 · 피로 +${RAID_FATIGUE} · 오늘 남은 도전 <b class="num" style="color:var(--brass)">${tl}</b> / ${RAID_TRIES} · 혼자 또는 최대 ${RP_MAX}명 파티로 도전</div>
    </div>
    ${rpPanel()}
    ${
      notice.admin
        ? `<div class="panel stack agift"><span class="label">운영자 · 보스 한 마리 더 부르기</span>
      <p class="muted" style="margin:0;font-size:13px">이번 주에 레이드 보스를 한 마리 더 불러요. 지금 보스 다음 차례의 보스(<b style="color:var(--vellum)">${esc(RAID_BOSSES[(RAID_BOSSES.findIndex((b) => b.key === B.key) + 1) % RAID_BOSSES.length].name)}</b>)가 새 공유 체력으로 나타나고, 학생들은 오늘 도전 기회를 새로 ${RAID_TRIES}번 받아요. ${dead ? '' : "<b style='color:var(--warn)'>지금 보스가 아직 살아 있어서, 부르면 지금 보스는 쓰러뜨리지 못한 채 넘어가요.</b>"}</p>
      <div class="row" style="gap:6px;justify-content:flex-end">${
        raid.summonAsk
          ? `<span class="muted" style="font-size:13px;align-self:center">정말 부를까요?</span><button class="btn mini" data-raid-summon="no">취소</button><button class="btn mini primary" data-raid-summon="go" ${raid.summoning ? 'disabled' : ''}>부르기</button>`
          : `<button class="btn" data-raid-summon="ask">보스 한 마리 더 부르기</button>`
      }</div></div>`
        : ''
    }
    ${claims
      .map(
        (
          id,
        ) => `<div class="panel row reward" style="justify-content:space-between;align-items:center;gap:10px">
      <div><div class="label">${id === raid.id ? '이번 주' : raid.chainPrev && id === raid.chainPrev.id ? '앞서 쓰러뜨린 보스' : '지난 주'} 레이드 토벌 보상</div><div style="margin-top:2px">${rwText(RAID_CLEAR_RW)}</div></div>
      <button class="btn primary" data-raid-claim="${id}">보상 받기</button></div>`,
      )
      .join('')}
    <div class="grid2">
      <div class="panel stack">
        <span class="label">피해 순위</span>
        ${
          ranks.length
            ? `<div class="stack" style="gap:4px">${ranks
                .slice(0, 10)
                .map((r, i) => {
                  const p = personOf(r.id, r)
                  return `<div class="row" style="justify-content:space-between;align-items:center;font-size:13.5px;gap:8px"><span class="row" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"><span class="num muted" style="width:18px">${i + 1}</span><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap"${pAttr(r.id)}>${avatar(p, 24)}<span>${esc(p.name)}</span></span>${r.id === online.uid ? '<span class="chip">나</span>' : ''}</span><span class="num">${Math.round(r.dmg).toLocaleString()}</span></div>`
                })
                .join('')}</div>`
            : `<p class="muted" style="margin:0">아직 아무도 도전하지 않았어요. 첫 일격을 날려 보세요!</p>`
        }
        ${mine && myRank > 10 ? `<div class="muted" style="font-size:12.5px">내 순위 ${myRank}위 · ${Math.round(mine.dmg).toLocaleString()}</div>` : ''}
      </div>
      <div class="panel stack">
        <span class="label">레이드 안내</span>
        <div class="stack" style="gap:5px;font-size:13px">
          <div>· 보스는 <b>매주 월요일 0시</b>(한국 시간)에 바뀌어요. 일주일 안에 모두 함께 쓰러뜨려야 해요.</div>
          <div>· 도전 기회는 <b>매일 ${RAID_TRIES}번</b>씩 새로 생겨요. 보스 체력은 최근 일주일 동안 접속한 학생 수와 레벨에 맞춰 정해져서, 다 같이 매일 꾸준히 도전하면 일주일 안에 쓰러뜨릴 수 있어요.</div>
          <div>· <b>혼자 출발</b>하거나 <b>최대 ${RP_MAX}명 파티</b>를 모아 함께 도전할 수 있어요. 인원이 모자라도 지금 모인 인원으로 언제든 출발할 수 있어요.</div>
          <div>· 파티에서는 보스까지 포함해 <b>민첩이 높은 순서</b>로 한 명씩 행동하고, <b>보스의 공격은 언제나 파티 전원을 동시에 때려요.</b> 회복·장막 같은 서포트 마법은 파티원에게도 쓸 수 있어요.</div>
          <div>· 각자 자기가 준 피해만큼 기록되고, 도전 기회와 피로도 각자 써요.</div>
          <div>· 도전할 때마다 경험치·금화와 성렬제 +15점을 받아요.</div>
          <div>· 쓰러뜨리면 피해를 준 모든 학생이 <b>${rwText(RAID_CLEAR_RW)}</b>를 받아요. 지난 주 보상도 일주일 동안 받을 수 있어요.</div>
        </div>
      </div>
    </div>
  </section>`
}
