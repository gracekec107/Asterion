/* ============ 성좌의 탑: 한 층씩 오르는 끝없는 도전 ============ */
// 매주 월요일 0시(한국 시간)에 이번 주 기록이 1층부터 다시 시작되고, 최고 기록과 첫 돌파 보상은 영원히 남는다.
const TOWER_FATIGUE = 10, TOWER_SKIP = .7, TOWER_STAT = .9, TOWER_LOSS_MAX = 3;
const TOWER_TITLES = [10, 25, 50];
const tw = { list:[], unsub:null, wid:null, pushedFloor:-1 };
function towerMe(){
  const wid = seasonId(Date.now());
  if (!me.tower) me.tower = { best:0 };
  if (!me.tower.week || me.tower.week.id !== wid) me.tower.week = { id:wid, floor:0 };
  return me.tower;
}
function towerBoss(n){ return n % 10 === 0; }
function towerMult(n){ return Math.min(TOWER_STAT, .72 + .018 * n); } // 아래층은 조금 순하게
function towerFoe(n){
  const L = 2 + n, houses = Object.keys(HOUSES), boss = towerBoss(n);
  const cls = Math.min(8, 1 + Math.floor(n / 11));
  if (boss){
    const tk = Object.keys(TRAITS)[(n / 10 - 1) % Object.keys(TRAITS).length], T = TRAITS[tk], house = houses[(n / 10) % houses.length];
    const st = scaledStats(house, L); for (const k in st) st[k] = Math.round(st[k] * towerMult(n) * 1.08);
    return { name:`${n}층의 수호 성좌 · ${T.name}`, house, level:L, stats:st, trait:tk, cls, awaken:Math.min(5, Math.floor(n / 20)), boss:true };
  }
  // 같은 주 같은 층에는 늘 같은 마물이 나온다 (미리 보기와 실제 상대가 같도록)
  const r = seeded(seasonId(Date.now()) + ":tower:" + n), pool = (n > 20 ? MONSTER_POOLS.ruins : n > 10 ? MONSTER_POOLS.forest : null) || MONSTERS;
  const m = pool[Math.floor(r() * pool.length)], base = HOUSES[m.house].base, st = {};
  for (const k in base) st[k] = Math.round((base[k] + (L - 1) * 1.6 + (r() * 2.5 - 1)) * towerMult(n));
  st.hp = Math.round(st.hp * .85);
  return { name:m.name, house:m.house, level:L, stats:st, cls };
}
function towerReward(n){
  const rw = { gold:20 + n * 10, exp:30 + n * 15 }, extra = [];
  if (n % 5 === 0) rw.dust = 3 + Math.floor(n / 5);
  if (n % 10 === 0) rw.item = { elixir:1 };
  if (n % 25 === 0) extra.push("star");
  return { rw, extra };
}
function towerRewardText(n){ const { rw, extra } = towerReward(n); return `${rwText(rw)}${extra.includes("star") ? " · ✨ 별빛 알" : ""}`; }
function startTowerFight(){
  if (battle || pendingEvent || me.fatigue > 100 - TOWER_FATIGUE) return;
  const T = towerMe(), n = T.week.floor + 1, foe = towerFoe(n);
  addFatigue(TOWER_FATIGUE);
  startBattle("tower", foe);
  battle.tower = { floor:n };
  if (foe.boss){ battle.e.mhp = Math.round(battle.e.mhp * 1.3); battle.e.hp = battle.e.mhp; }
  addLog(foe.boss ? `✦ ${n}층 · 별빛이 모여 수호 성좌가 모습을 드러냈다! ✦` : `성좌의 탑 ${n}층. 계단 위에서 ${foe.name}이(가) 기다리고 있다.`, "s");
  save(); render();
}
function finishTower(win){
  const T = towerMe(), n = battle.tower.floor;
  if (win){
    T.week.floor = Math.max(T.week.floor, n); bump("towerWin");
    let txt = `${n}층 돌파!`;
    if (n > (T.best || 0)){
      T.best = n; const { rw, extra } = towerReward(n); giveRw(rw);
      if (extra.includes("star")) addEgg("star");
      txt += ` · 첫 돌파 보상: ${towerRewardText(n)}`;
      pushLog(`성좌의 탑 ${n}층 첫 돌파`);
    } else {
      const g = 10 + n * 3; me.gold += g; gainExp(15 + n * 5); txt += ` · 금화 +${g} · 경험치 +${15 + n * 5}`;
    }
    { const fs = festGain(2); if (fs) txt += ` · 🌠 조각 +${fs}`; }
    battle.reward = txt;
    addLog(`${n}층을 돌파했다! 위층으로 이어지는 계단에 별빛이 켜진다.`, "s");
    towerPush();
  } else {
    bump("loss");
    // 실패 경험치는 하루(한국 시간 자정 기준) TOWER_LOSS_MAX번까지만 준다 → 일부러 지며 경험치를 버는 일을 막는다
    const day = lecDay(); if (!me.twLoss || me.twLoss.d !== day) me.twLoss = { d:day, n:0 };
    if (me.twLoss.n < TOWER_LOSS_MAX){
      me.twLoss.n++; const ex = 10 + n * 2; gainExp(ex);
      battle.reward = `${n}층에서 물러났어요 · 경험치 +${ex} (오늘 실패 보상 ${me.twLoss.n}/${TOWER_LOSS_MAX}) · 언제든 다시 도전할 수 있어요`;
    } else battle.reward = `${n}층에서 물러났어요 · 오늘은 실패 경험치를 다 받았어요 (하루 ${TOWER_LOSS_MAX}번) · 언제든 다시 도전할 수 있어요`;
    addLog("힘이 다해 탑 아래로 미끄러져 내려왔다…", "s");
  }
}
// 별빛 계단: 먼저 확인을 받고 오른다 (towerSkipAsk = 확인 창이 열려 있음)
let towerSkipAsk = false;
function towerSkip(){
  const T = towerMe(), to = Math.floor((T.best || 0) * TOWER_SKIP);
  towerSkipAsk = false;
  if (to <= T.week.floor){ render(); return; }
  T.week.floor = to; save(); towerPush(); render(); toast(`별빛 계단을 타고 ${to}층까지 단숨에 올라갔어요.`);
}
function towerPush(){
  if (!online.db || !online.uid || !me) return;
  const T = towerMe(); if (T.week.floor <= 0 || T.week.floor === tw.pushedFloor) return;
  tw.pushedFloor = T.week.floor;
  online.db.doc(`towers/${T.week.id}/r/${online.uid}`).set({ floor:T.week.floor, best:T.best || 0, name:me.name, house:me.house, at:Date.now() })
    .catch(e => { tw.pushedFloor = -1; console.warn("탑 기록을 저장하지 못했어요:", e && e.code);
      clearTimeout(tw.retry); tw.retry = setTimeout(() => towerPush(), 20000); });
}
// 순위표의 내 기록과 내 기록을 맞춘다: 저장이 실패했거나(순위가 낮게 보임), 다른 기기에서 더 올라간 경우
async function towerReconcile(docSnap){
  if (!me || !online.db || !online.uid) return;
  const T = towerMe(); let server = docSnap && docSnap.exists ? Number(docSnap.data().floor) || 0 : null;
  if (server === null && T.week.floor > 0 && tw.checkedFloor !== T.week.floor){ tw.checkedFloor = T.week.floor;
    try { const sn = await online.db.doc(`towers/${T.week.id}/r/${online.uid}`).get(); server = sn.exists ? Number(sn.data().floor) || 0 : 0; } catch(e){ return; }
  }
  if (server === null) return;
  if (server > T.week.floor){ T.week.floor = server; save(); if (tab === "tower" && !battle) render(); return; }   // 다른 기기에서 더 올라갔으면 따라간다
  if (server < T.week.floor){ tw.pushedFloor = -1; towerPush(); }                                                   // 순위표가 뒤처져 있으면 다시 올린다
}
function towerWatch(on){
  const wid = seasonId(Date.now());
  if (on && online.db && (!tw.unsub || tw.wid !== wid)){
    if (tw.unsub) tw.unsub(); tw.wid = wid;
    tw.unsub = online.db.collection(`towers/${wid}/r`).orderBy("floor", "desc").limit(30).onSnapshot(qs => {
      tw.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
      towerReconcile(qs.docs.find(d => d.id === online.uid));
      if (tab === "tower" && !battle) render();
    }, e => console.warn("탑 순위를 불러오지 못했어요:", e && e.code));
  } else if (!on && tw.unsub){ tw.unsub(); tw.unsub = null; tw.list = []; }
}
function towerView(){
  towerWatch(true);
  const T = towerMe(), n = T.week.floor + 1, boss = towerBoss(n), foe = towerFoe(n), skipTo = Math.floor((T.best || 0) * TOWER_SKIP);
  const nextBoss = Math.ceil(n / 10) * 10, tired = me.fatigue > 100 - TOWER_FATIGUE;
  const rk = tw.list.slice().sort((a, b) => (b.floor - a.floor) || ((a.at || 0) - (b.at || 0)));
  const myRank = rk.findIndex(r => r.id === online.uid) + 1;
  const wEnd = seasonRange().end;
  return `<section class="stack">
    <div class="panel stack towerhero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
        <div><div class="label">학원 · 별에 닿는 계단</div><h2 class="ctitle" style="margin:2px 0 0">✦ 성좌의 탑</h2></div>
        <div style="text-align:right;flex:none"><div class="muted" style="font-size:12px">이번 주 기록이 끝나기까지</div><div class="num" style="font-size:16px;color:var(--brass)">${fmtLeftLong(wEnd - Date.now())}</div></div></div>
      <p class="muted" style="margin:0;max-width:64ch">별자리가 하나씩 걸린 끝없는 탑이에요. 한 층에 한 번씩 싸워 이기면 위층으로 올라가요. 열 층마다 그 층을 지키는 <b style="color:var(--vellum)">수호 성좌</b>가 기다려요. 이번 주 기록은 매주 월요일에 1층부터 다시 시작하지만, 최고 기록과 첫 돌파 보상은 계속 남아요.</p>
      <div class="row" style="gap:18px;flex-wrap:wrap">
        <div><div class="muted" style="font-size:12px">이번 주</div><div class="num" style="font-size:24px;color:var(--brass)">${T.week.floor}층</div></div>
        <div><div class="muted" style="font-size:12px">최고 기록</div><div class="num" style="font-size:24px">${T.best || 0}층</div></div>
        ${myRank ? `<div><div class="muted" style="font-size:12px">이번 주 순위</div><div class="num" style="font-size:24px">${myRank}위</div></div>` : ""}</div>
    </div>
    <div class="panel stack${boss ? " towerboss" : ""}">
      <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">다음 층 · ${n}층${boss ? " · 수호 성좌" : ""}</span><span class="muted" style="font-size:12.5px">${boss ? "" : `수호 성좌까지 ${nextBoss - n}층`}</span></div>
      <div class="row" style="gap:10px;align-items:center"><span class="sigil" style="--hc:${HOUSES[foe.house].color}"></span><b style="font-size:16px">${esc(foe.name)}</b><span class="lvl">${foe.cls > 1 ? foe.cls + "클래스 · " : ""}LV ${foe.level}</span></div>
      ${boss && TRAITS[foe.trait] ? `<div class="muted" style="font-size:13px">${TRAITS[foe.trait].sym} ${TRAITS[foe.trait].title} · ${traitDesc(foe.trait, foe.awaken)} · 체력이 1.3배예요</div>` : ""}
      <div style="font-size:13px"><span class="muted">${n > (T.best || 0) ? "첫 돌파 보상" : "다시 돌파 보상"}</span> · ${n > (T.best || 0) ? towerRewardText(n) : `금화 +${10 + n * 3} · 경험치 +${15 + n * 5}`}</div>
      ${skipTo > T.week.floor && towerSkipAsk ? `<div class="notice stack" style="gap:8px;font-size:13.5px">
        <div>✨ <b>별빛 계단</b>으로 <b class="num" style="color:var(--brass)">${skipTo}층</b>까지 바로 올라갈까요?</div>
        <div class="muted" style="font-size:12.5px">· ${T.week.floor + 1}층부터 ${skipTo}층까지는 싸우지 않고 지나가서, 그 층들의 돌파 보상은 받지 않아요.<br>· 이번 주 탑 기록은 ${skipTo}층부터 이어지고, 한 번 오르면 되돌릴 수 없어요.</div>
        <div class="row" style="gap:6px;justify-content:flex-end"><button class="btn" data-tower="skipNo">그만두기</button><button class="btn primary" data-tower="skip">${skipTo}층까지 오르기</button></div></div>` : ""}
      <div class="row" style="gap:6px;justify-content:flex-end;flex-wrap:wrap">
        ${skipTo > T.week.floor && !towerSkipAsk ? `<button class="btn" data-tower="skipAsk" title="최고 기록의 70%까지 바로 올라가요 (보상 없음)">별빛 계단 · ${skipTo}층까지 바로 오르기</button>` : ""}
        <button class="btn primary" data-tower="fight" ${battle || pendingEvent || tired ? "disabled" : ""}>${tired ? "너무 지쳤어요" : `${n}층 도전 (피로 +${TOWER_FATIGUE})`}</button></div>
    </div>
    <div class="panel stack" style="font-size:13px"><span class="label">층마다 받는 보상</span>
      <div>· 처음 오른 층마다 금화와 경험치 · 5층마다 별가루 · 10층마다 별빛 영약 · 25층마다 ✨ 별빛 알</div>
      <div>· 이미 오른 층을 다시 오르면 작은 보상을 받아요. 지면 그 층에 다시 도전하면 돼요 (피로만 쌓여요).</div>
      <div>· 져도 경험치를 조금 받지만, 하루 ${TOWER_LOSS_MAX}번까지만이에요. 오늘 ${me.twLoss && me.twLoss.d === lecDay() ? me.twLoss.n : 0}/${TOWER_LOSS_MAX}번 받았어요.</div>
      <div>· 최고 기록이 있으면 '별빛 계단'으로 그 기록의 70%까지 단숨에 올라갈 수 있어요.</div>
      <div>· 칭호: ${TOWER_TITLES.map((f, i) => `${f}층 「${["탑을 오르는 자", "별을 향한 계단", "성좌의 정점"][i]}」`).join(" · ")}</div>
    </div>
    <div class="panel stack"><span class="label">이번 주 순위</span>
      ${rk.length ? `<div class="stack" style="gap:4px">${rk.slice(0, 20).map((r, i) => { const p = personOf(r.id, r);
        return `<div class="row" style="justify-content:space-between;align-items:center;font-size:13.5px;gap:8px"><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:20px">${i < 3 ? ["🥇","🥈","🥉"][i] : i + 1}</span>${avatar(p, 24)}<span>${esc(p.name)}</span>${r.id === online.uid ? '<span class="chip">나</span>' : ""}</span><span class="num">${r.floor}층</span></div>`; }).join("")}</div>`
        : `<p class="muted" style="margin:0;font-size:13px">이번 주에 탑을 오른 학생이 아직 없어요. 첫 기록을 남겨 보세요!</p>`}
    </div>
  </section>`;
}
