/* ============ 일일 · 주간 과제 ============ */
// 과제 진행도 = 과제를 받은 순간부터 늘어난 기록(카운터)의 양
const WILD_PLACES = ["forest","lake","ruins","cliff"];
const QC = {
  actAny:  () => cnt("actAny"),
  win:     () => cnt("win"),
  deepWin: () => cnt("deepWin"),
  event:   () => cnt("event"),
  craft:   () => cnt("craft"),
  fish:    () => cnt("act:lake_fish"),
  observe: () => cnt("act:observe"),
  lecture: () => CLASS_IDS.reduce((a,k) => a + cnt("act:" + k), 0),
  wild:    () => cnt("wild"),
  chat:    () => cnt("chat"),
  enhance: () => cnt("enhance"),
  rest:    () => cnt("act:rest"),
  dailyAll:() => cnt("dailyAll"),
  season:  () => 0,
};
const DAILY_POOL = [
  { id:"d_act",    key:"actAny",  goal:3, text:"학원 지도에서 활동 3번 마치기",          rw:{ gold:60 } },
  { id:"d_win",    key:"win",     goal:2, text:"전투에서 2번 이기기",                    rw:{ gold:80, dust:1 } },
  { id:"d_event",  key:"event",   goal:2, text:"뜻밖의 일 2번 겪기",                     rw:{ exp:60 } },
  { id:"d_craft",  key:"craft",   goal:2, text:"공방에서 2번 만들기",                    rw:{ gold:50, mats:{ nectar:1 } } },
  { id:"d_fish",   key:"fish",    goal:1, text:"별빛 호수에서 낚시하기",                 rw:{ mats:{ nectar:2, water:1 } } },
  { id:"d_star",   key:"observe", goal:1, text:"천문대에서 별 관측하기",                 rw:{ dust:2 } },
  { id:"d_class",  key:"lecture", goal:1, text:"십자 회랑에서 수업 듣기",                rw:{ exp:50 } },
  { id:"d_wild",   key:"wild",    goal:2, text:"학원 밖(숲·호수·폐허·절벽)에서 활동 2번", rw:{ gold:70 } },
  { id:"d_chat",   key:"chat",    goal:1, text:"채팅으로 인사하기",                      rw:{ gold:30 } },
  { id:"d_rest",   key:"rest",    goal:1, text:"기숙사에서 푹 쉬기",                     rw:{ potion:1 } },
  { id:"d_enh",    key:"enhance", goal:1, text:"무기 강화 시도하기",                     rw:{ dust:2 }, avail:() => Object.keys(me.weapons||{}).length > 0 },
  { id:"d_deep",   key:"deepWin", goal:1, text:"지하 미궁 깊은 층에서 이기기",            rw:{ gold:120, dust:2 }, avail:() => me.level >= 5 },
];
const WEEKLY_POOL = [
  { id:"w_act",    key:"actAny",  goal:25,  text:"학원 지도에서 활동 25번 마치기",         rw:{ gold:400, dust:5 } },
  { id:"w_win",    key:"win",     goal:15,  text:"전투에서 15번 이기기",                   rw:{ gold:400, item:{ hipot:1 } } },
  { id:"w_event",  key:"event",   goal:12,  text:"뜻밖의 일 12번 겪기",                    rw:{ exp:400 } },
  { id:"w_craft",  key:"craft",   goal:10,  text:"공방에서 10번 만들기",                   rw:{ gold:300, item:{ hipot:1 } } },
  { id:"w_wild",   key:"wild",    goal:10,  text:"학원 밖에서 활동 10번",                  rw:{ item:{ elixir:1 } } },
  { id:"w_season", key:"season",  goal:300, text:"성렬제에서 300점 모으기",                rw:{ gold:500 } },
  { id:"w_deep",   key:"deepWin", goal:5,   text:"깊은 층에서 5번 이기기",                  rw:{ gold:600, dust:8 }, avail:() => me.level >= 5 },
  { id:"w_fish",   key:"fish",    goal:7,   text:"별빛 호수에서 7번 낚시하기",              rw:{ item:{ purify:2 }, gold:150 } },
];
const DAILY_FIXED = [], WEEKLY_FIXED = [{ id:"w_daily", key:"dailyAll", goal:5, text:"일일 과제를 5일 모두 완료하기", rw:{ gold:500, dust:10 } }];
const DAILY_BONUS = { gold:100, dust:3, pts:15 }, WEEKLY_BONUS = { gold:800, item:{ elixir:1 }, pts:100 };
function dayId(t){ const k = new Date((t||Date.now()) + KST); return `D${k.getUTCFullYear()}-${String(k.getUTCMonth()+1).padStart(2,"0")}-${String(k.getUTCDate()).padStart(2,"0")}`; }
function nextDayAt(){ const k = new Date(Date.now() + KST); return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1) - KST; }
function seeded(str){ let h = 2166136261; for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
function pickQuests(pool, n, seedStr){
  const r = seeded(seedStr), avail = pool.filter(q => !q.avail || q.avail()), out = [];
  const bag = avail.slice(); while (out.length < n && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  return out;
}
function qDef(id){ return [...DAILY_POOL, ...WEEKLY_POOL, ...DAILY_FIXED, ...WEEKLY_FIXED].find(q => q.id === id); }
function ensureQuests(){
  if (!me) return false;
  me.quests = me.quests || {};
  let changed = false;
  const did = dayId(), wid = curSeason(), uid = online.uid || me.name;
  if (!me.quests.day || me.quests.day.id !== did){
    me.quests.day = { id:did, list:[...DAILY_FIXED, ...pickQuests(DAILY_POOL, 3, uid + did)].map(q => ({ qid:q.id, base:QC[q.key]() })), claimed:[], bonus:false, told:[] };
    changed = true;
  }
  if (!me.quests.week || me.quests.week.id !== wid){
    me.quests.week = { id:wid, list:[...WEEKLY_FIXED, ...pickQuests(WEEKLY_POOL, 4, uid + wid)].map(q => ({ qid:q.id, base: q.key === "season" ? 0 : QC[q.key]() })), claimed:[], bonus:false, told:[] };
    changed = true;
  }
  return changed;
}
function qProgress(entry){ const q = qDef(entry.qid); if (!q) return { q:null, cur:0 };
  const v = q.key === "season" ? ptsOf(me, curSeason()) : QC[q.key]() - entry.base; return { q, cur:Math.max(0, Math.min(q.goal, v)) }; }
function rwText(rw){
  const p = [];
  if (rw.gold) p.push(`금화 ${rw.gold}`); if (rw.dust) p.push(`별가루 ${rw.dust}`); if (rw.exp) p.push(`경험치 ${rw.exp}`);
  if (rw.potion) p.push(`회복 물약 ${rw.potion}`);
  for (const k in rw.mats || {}) p.push(`${MATS[k].name} ${rw.mats[k]}`);
  for (const k in rw.item || {}) p.push(`${ITEMS[k].name} ${rw.item[k]}`);
  if (rw.pts) p.push(`성렬제 +${rw.pts}점`);
  return p.join(" · ");
}
function giveRw(rw){
  if (rw.gold) me.gold += rw.gold; if (rw.dust) addMats(Array(rw.dust).fill("dust")); if (rw.exp) gainExp(rw.exp);
  if (rw.potion) me.potions += rw.potion;
  for (const k in rw.mats || {}) addMats(Array(rw.mats[k]).fill(k));
  for (const k in rw.item || {}) addItem(k, rw.item[k]);
  if (rw.pts) addPts(rw.pts);
  levelCheck();
}
function claimable(){
  if (!me || !me.quests) return 0;
  let n = 0;
  for (const set of [me.quests.day, me.quests.week]){ if (!set) continue;
    const done = set.list.filter(e => { const { q, cur } = qProgress(e); return q && cur >= q.goal; });
    n += done.filter(e => !set.claimed.includes(e.qid)).length;
    if (!set.bonus && set.list.length && set.claimed.length === set.list.length) n++;
  }
  return n;
}
function checkQuests(){
  if (!me) return;
  ensureQuests();
  const fresh = [];
  for (const set of [me.quests.day, me.quests.week]){
    for (const e of set.list){ const { q, cur } = qProgress(e);
      if (q && cur >= q.goal && !set.claimed.includes(e.qid) && !(set.told||[]).includes(e.qid)){ (set.told = set.told || []).push(e.qid); fresh.push(q); } }
  }
  if (fresh.length) setTimeout(() => { toast(`과제 완료: ${fresh.map(q => q.text).join(", ")} · 과제 탭에서 보상을 받으세요.`); renderTabs(); }, 80);
}
function claimQuest(kind, qid){
  const set = me.quests[kind]; if (!set || set.claimed.includes(qid)) return;
  const e = set.list.find(x => x.qid === qid); if (!e) return;
  const { q, cur } = qProgress(e); if (!q || cur < q.goal) return;
  set.claimed.push(qid); giveRw(q.rw); bump("questDone");
  pushLog(`과제 완료: ${q.text}`);
  save(); render(); toast(`보상: ${rwText(q.rw)}`);
}
function claimBonus(kind){
  const set = me.quests[kind]; if (!set || set.bonus || set.claimed.length < set.list.length) return;
  set.bonus = true; const rw = kind === "day" ? DAILY_BONUS : WEEKLY_BONUS; giveRw(rw);
  if (kind === "day") bump("dailyAll");
  pushLog(kind === "day" ? "일일 과제 모두 완료!" : "주간 과제 모두 완료!");
  save(); render(); toast(`${kind === "day" ? "일일" : "주간"} 과제 완료 보상: ${rwText(rw)}`);
}
function questSetHtml(kind){
  const set = me.quests[kind], label = kind === "day" ? "일일 과제" : "주간 과제";
  const resetAt = kind === "day" ? nextDayAt() : seasonRange().end;
  const allClaimed = set.claimed.length === set.list.length, bonus = kind === "day" ? DAILY_BONUS : WEEKLY_BONUS;
  return `<div class="panel stack${kind === "week" ? " qweek" : ""}">
    <div class="row" style="justify-content:space-between;align-items:baseline">
      <span class="label">${label} · ${set.claimed.length} / ${set.list.length}</span>
      <span class="muted" style="font-size:12.5px">새 과제까지 ${fmtLeftLong(resetAt - Date.now())}</span></div>
    <div class="quests">${set.list.map(e => { const { q, cur } = qProgress(e); if (!q) return "";
      const got = set.claimed.includes(e.qid), done = cur >= q.goal;
      return `<div class="quest${got ? " got" : done ? " done" : ""}">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px">
          <span class="qtext">${got ? "✓ " : ""}${q.text}</span><span class="num muted" style="font-size:12px;white-space:nowrap">${cur.toLocaleString()} / ${q.goal.toLocaleString()}</span></div>
        <div class="gauge" style="height:5px"><i style="width:${cur / q.goal * 100}%;background:${done ? "var(--ok)" : "var(--brass-deep)"}"></i></div>
        <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
          <span class="muted" style="font-size:12px">보상 · ${rwText(q.rw)}</span>
          ${got ? `<span class="chip on">받음</span>` : done ? `<button class="btn mini primary" data-qclaim="${kind}:${e.qid}">보상 받기</button>` : ""}</div>
      </div>`; }).join("")}</div>
    <div class="qbonus${allClaimed && !set.bonus ? " ready" : ""}">
      <span><b>${label} 모두 완료 보너스</b> <span class="muted" style="font-size:12.5px">· ${rwText(bonus)}</span></span>
      ${set.bonus ? `<span class="chip on">받음</span>` : allClaimed ? `<button class="btn mini primary" data-qbonus="${kind}">보너스 받기</button>` : `<span class="muted num" style="font-size:12px">${set.claimed.length}/${set.list.length}</span>`}
    </div>
  </div>`;
}
function questView(){
  if (ensureQuests()) save();
  return `<section class="stack">
    <div class="panel"><div class="label">과제 게시판</div>
      <p class="muted" style="margin:4px 0 0">매일 한국 시간 자정에 일일 과제 3개가, 매주 월요일에 주간 과제 5개가 새로 붙어요. 과제를 받은 뒤에 한 일만 진행도에 들어가요.</p></div>
    ${questSetHtml("day")}
    ${questSetHtml("week")}
  </section>`;
}
