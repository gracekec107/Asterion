/* ============ 파티 레이드 (1~4명) ============
   - 파티를 모아 함께 레이드 보스에 도전한다. 혼자(1명)부터 4명까지 언제든 출발할 수 있다.
   - 보스의 공격은 언제나 파티 전원을 동시에 때린다 (한 사람만 노려서 다른 사람이 편해지는 일이 없도록).
   - 각자 자기가 준 피해만큼 레이드 기록이 쌓이고, 도전 횟수·피로도 각자 1번씩 쓴다.
   - 상태는 rparties/{id} 문서 하나에 모으고, seq 번호로 순서를 맞춘다 (인연의 미궁과 같은 방식). */
const RP_MAX = 4, RP_LOBBY_MS = 30*60000, RP_IDLE_MS = 60000;
const rp = { mine:[], lobbies:[], unsub:null, lobUnsub:null, busy:false, err:"", timer:null, bossTimer:null, quitAsk:false, told:new Set() };
function startRp(db, uid){
  stopRp();
  rp.unsub = db.collection("rparties").where("members", "array-contains", uid).onSnapshot(qs => {
    rp.mine = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    const now = Date.now();
    // 오래된 내 파티 정리 (방장만)
    for (const d of rp.mine) if (d.leader === uid && now - (d.createdAt || 0) > 6*3600000) db.collection("rparties").doc(d.id).delete().catch(() => {});
    rpSync();
  }, e => console.warn("레이드 파티 정보를 불러오지 못했어요:", e && e.code));
  rp.timer = setInterval(rpTick, 1000);
}
function stopRp(){ if (rp.unsub) rp.unsub(); rp.unsub = null; rpLobbyWatch(false); rp.mine = []; if (rp.timer) clearInterval(rp.timer); rp.timer = null; clearTimeout(rp.bossTimer); }
function rpLobbyWatch(on){
  if (on && !rp.lobUnsub && online.db && raid.id){
    rp.lobUnsub = online.db.collection("rparties").where("raid", "==", raid.id).onSnapshot(qs => {
      rp.lobbies = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
      if (tab === "raid" && !battle) render();
    }, e => console.warn("모집 중인 파티를 불러오지 못했어요:", e && e.code));
  } else if (!on && rp.lobUnsub){ rp.lobUnsub(); rp.lobUnsub = null; rp.lobbies = []; }
}
function rpFresh(d, mode){
  if (d.status !== "lobby" || Date.now() - (d.createdAt || 0) >= RP_LOBBY_MS) return false;
  if ((mode || "raid") === "club") return d.kind === "club" && !!club.mine && d.club === club.mine.id;
  return d.kind !== "club" && d.raid === raid.id;
}
function rpMyLobby(mode){ return rp.mine.find(d => rpFresh(d, mode)) || null; }
function rpAnyLobby(){ return rp.mine.find(d => d.status === "lobby" && Date.now() - (d.createdAt || 0) < RP_LOBBY_MS) || null; }
function rpActiveDoc(){
  if (!me) return null;
  const done = me.rpDone || [];
  return rp.mine.find(d => (d.status === "active" || d.status === "done") && d.st && (d.st.order || []).includes(online.uid) && !done.includes(d.id) && !(d.st.over && (me.rpPaid || []).includes(d.id))) || null;
}
function rpMark(id){ me.rpDone = [id, ...(me.rpDone || []).filter(x => x !== id)].slice(0, 40); }
function rpBlock(mode){
  if (battle) return "진행 중인 전투를 먼저 끝내 주세요.";
  if (pendingEvent) return "진행 중인 일을 먼저 마무리해 주세요.";
  if (mode === "club") return cxBlock();
  if (!raid.doc) return "레이드 보스를 불러오는 중이에요.";
  if (raidLeft() <= 0) return "이번 주 보스는 이미 쓰러졌어요.";
  if (triesLeft() <= 0) return `오늘 도전 기회를 다 썼어요. (하루 ${RAID_TRIES}번)`;
  if (me.fatigue >= 90) return "너무 지쳤어요. 조금 쉬었다가 가요.";
  return "";
}
function rpMeSnap(){ return serFighter(makeFighter(me, true)); }

/* ---- 모집 ---- */
async function rpCreate(solo, mode){
  if (!online.db || rpBusy()) return;
  const why = rpBlock(mode); if (why){ toast(why); return; }
  if (rpAnyLobby()){ toast("이미 모집 중인 파티에 들어가 있어요."); return; }
  rp.busy = true; rp.busyAt = Date.now(); render();
  try {
    const base = { leader:online.uid, members:[online.uid], names:{ [online.uid]:me.name }, fs:{ [online.uid]:rpMeSnap() }, status:"lobby", createdAt:Date.now(), seq:0 };
    const ref = await online.db.collection("rparties").add(mode === "club" ? { ...base, kind:"club", club:club.mine.id } : { ...base, raid:raid.id });
    if (solo){ rp.busy = false; await rpStart(ref.id, mode === "club" ? "club" : "raid"); return; }
    toast(mode === "club" ? "원정대를 모았어요. 클럽원들이 전투클럽 탭에서 참가할 수 있어요." : "파티를 만들었어요. 다른 학생들이 레이드 탭에서 참가할 수 있어요.");
  } catch(e){ toast(`파티를 만들지 못했어요. (${(e && e.code) || "오류"})`); }
  rp.busy = false; render();
}
async function rpJoin(id, mode){
  if (!online.db || rpBusy()) return;
  const why = rpBlock(mode); if (why){ toast(why); return; }
  if (rpAnyLobby()){ toast("이미 다른 파티에 들어가 있어요. 먼저 나와 주세요."); return; }
  rp.busy = true; rp.busyAt = Date.now(); render();
  const ref = online.db.collection("rparties").doc(id);
  try {
    await safeTx(ref, d => {
      if (!d || !rpFresh(d, d.kind === "club" ? "club" : "raid")){ const e = new Error("gone"); e.code = "gone"; throw e; }
      if ((d.members || []).includes(online.uid)) return null;
      if ((d.members || []).length >= (d.kind === "club" ? CLUB_MAX : RP_MAX)){ const e = new Error("full"); e.code = "full"; throw e; }
      return { members:[...d.members, online.uid], names:{ ...(d.names || {}), [online.uid]:me.name }, fs:{ ...(d.fs || {}), [online.uid]:rpMeSnap() } };
    });
    toast("파티에 들어갔어요! 방장이 출발하면 함께 싸워요.");
  } catch(e){ toast(e && e.code === "full" ? "파티가 꽉 찼어요." : e && e.code === "gone" ? "이미 출발했거나 사라진 파티예요." : `참가하지 못했어요. (${(e && e.code) || "오류"})`); }
  rp.busy = false; render();
}
async function rpLeaveLobby(id){
  const ref = online.db.collection("rparties").doc(id);
  try {
    await safeTx(ref, d => {
      if (!d || d.status !== "lobby") return null;
      if (d.leader === online.uid) return { status:"closed" };
      const names = { ...(d.names || {}) }, fs = { ...(d.fs || {}) }; delete names[online.uid]; delete fs[online.uid];
      return { members:d.members.filter(x => x !== online.uid), names, fs };
    });
  } catch(e){ toast("나가지 못했어요. 잠시 뒤에 다시 해 주세요."); }
  render();
}
function rpBusy(){ if (rp.busy && Date.now() - (rp.busyAt || 0) > 20000) rp.busy = false; return rp.busy; }
function rpBossFighter(){
  const B = raidBossObj(), lv = raid.doc.lv || 10;
  const st = scaledStats(B.house, lv); for (const k in st) st[k] = Math.round(st[k] * 0.85);
  const f = makeFighter({ name:B.name, house:B.house, level:lv, stats:st, trait:"leo", cls:1 }, false);
  f.spells = f.spells.filter(x => !x.once); f.hp = f.mhp = 1e9; f.bhp = maxHP(st);
  return f;
}
async function rpStart(id, modeHint){
  if (!online.db || rpBusy()) return;
  const pd = rp.mine.find(x => x.id === id), mode = pd ? (pd.kind === "club" ? "club" : "raid") : (modeHint || "raid");
  const why = rpBlock(mode); if (why){ toast(why); return; }
  rp.busy = true; rp.busyAt = Date.now(); render();
  const ref = online.db.collection("rparties").doc(id);
  try {
    const n0 = pd ? pd.members.length : 1, lv0 = pd ? Math.round(pd.members.reduce((a, u) => a + ((pd.fs && pd.fs[u] && pd.fs[u].level) || 1), 0) / pd.members.length) : me.level;
    const boss = serFighter(mode === "club" ? cxBoss(0, lv0, n0) : rpBossFighter());
    await safeTx(ref, d => {
      if (!d || d.status !== "lobby" || d.leader !== online.uid){ const e = new Error("gone"); e.code = "gone"; throw e; }
      const order = d.members.slice(0, d.kind === "club" ? CLUB_MAX : RP_MAX), f = {}; // 원정대는 5명까지 (레이드 파티는 4명)
      for (const u of order) if (d.fs && d.fs[u]) f[u] = d.fs[u];
      const st = { f, order:order.filter(u => f[u]), e:boss, turn:1, phase:null, log:[], over:false, dealt:{}, limit:mode === "club" ? CX_TURNS : RAID_TURNS, n:order.length, mode, stage:0, lv:lv0, result:false };
      return { status:"active", st, seq:1, startedAt:Date.now() };
    });
  } catch(e){ toast(e && e.code === "gone" ? "파티를 찾지 못했어요." : `출발하지 못했어요. (${(e && e.code) || "오류"})`); }
  rp.busy = false; render();
}

/* ---- 전투 상태 ---- */
function rpEnter(d){
  if (me.rpSeen !== d.id && !(d.st && d.st.over)){
    me.rpSeen = d.id;
    if (d.kind === "club"){ me.cxRuns = { day:dayId(), n:cxRunsToday() + 1 }; addFatigue(CX_FATIGUE); bump("cxRun"); }
    else { me.raidTries = { id:triesKey(), n:(me.raidTries && me.raidTries.id === triesKey() ? me.raidTries.n : 0) + 1 }; addFatigue(RAID_FATIGUE); bump("raidParty"); }
    save();
    // 들어가는 순간 다른 모집 중인 파티에서는 빠진다
    for (const x of rp.mine) if (x.id !== d.id && x.status === "lobby") setTimeout(() => rpLeaveLobby(x.id), 0);
  }
  rp.quitAsk = false;
  battle = { kind:"rparty", pid:d.id, seq:-1 };
  try { rpLoad(d); }
  catch(e){ console.warn("레이드 파티에 들어가지 못했어요:", e); battle = null; rpMark(d.id); save(); toast("레이드 파티에 들어가지 못했어요."); tab = "raid"; render(); }
}
function rpLoad(d){
  const st = d.st, prev = battle && battle.pid === d.id ? battle : null, f = {};
  for (const u of st.order) f[u] = deserFighter(st.f[u]);
  battle = { kind:"rparty", pid:d.id, seq:d.seq || 0, doc:d, order:st.order.slice(), f, e:deserFighter(st.e),
    log:(st.log || []).slice(), turn:st.turn || 1, phase:st.phase, ro:Array.isArray(st.ro) ? st.ro.slice() : null, over:!!st.over, result:st.mode === "club" ? !!st.result : true,
    mode:st.mode || "raid", stage:st.stage || 0, lv:st.lv || 1, dealt:{ ...(st.dealt || {}) }, limit:st.limit || RAID_TURNS,
    hitTarget:null, reward:prev ? prev.reward : null, levelup:prev ? prev.levelup : null,
    supportPick:prev && prev.seq === (d.seq || 0) ? prev.supportPick || null : null,
    seenAt:prev && prev.seq === (d.seq || 0) && prev.seenAt ? prev.seenAt : Date.now() };
  battle.p = battle.f[online.uid] || null;
  if (!battle.phase && !battle.over && rpIsDriver()){ rpAdvance(true); if (battle.over) rpFinish(); render(); rpCommit(); rpSchedule(); return; }
  if (battle.over) rpFinish();
  render(); rpSchedule();
}
function rpSer(){
  const b = battle, f = {};
  for (const u of b.order) f[u] = serFighter(b.f[u]);
  return { f, order:b.order, ro:b.ro || null, e:serFighter(b.e), turn:b.turn, phase:b.phase, log:b.log.slice(-50), over:b.over, dealt:b.dealt, limit:b.limit, n:b.order.length, mode:b.mode || "raid", stage:b.stage || 0, lv:b.lv || 1, result:!!b.result, at:Date.now() };
}
async function rpCommit(){
  const b = battle; if (!b || b.kind !== "rparty" || !online.db) return;
  const ref = online.db.collection("rparties").doc(b.pid), expect = b.seq, data = { st:rpSer(), seq:expect + 1 };
  if (b.over) data.status = "done";
  b.seq = expect + 1; b.doc = { ...b.doc, st:data.st, seq:data.seq }; b.seenAt = Date.now();
  try {
    await duoTimeout(online.db.runTransaction(async tx => {
      const sn = await tx.get(ref);
      if (!sn.exists || (sn.data().seq || 0) !== expect){ const e = new Error("stale"); e.code = "stale"; throw e; }
      tx.update(ref, data);
    }), 10000);
  } catch(e){
    const cur = rp.mine.find(x => x.id === b.pid);
    if (cur && battle && battle.pid === cur.id) rpLoad(cur);
  }
}
function rpSync(){
  if (!me) return;
  if (battle && battle.kind === "rparty"){
    const cur = rp.mine.find(x => x.id === battle.pid);
    if (!cur){ battle = null; render(); return; }
    if ((cur.seq || 0) > battle.seq) rpLoad(cur); else renderTabs();
    return;
  }
  const a = rpActiveDoc();
  if (a && !battle && !pendingEvent){ rpEnter(a); return; }
  for (const d of rp.mine) if (d.status === "closed" && d.leader !== online.uid && !rp.told.has(d.id)){ rp.told.add(d.id); toast("방장이 파티를 해산했어요."); }
  if (tab === "raid" && !battle) render(); else renderTabs();
}
// 보스 차례를 진행하는 사람: 순서상 가장 앞의, 떠나지 않은 학생 (보통 방장)
function rpDriverId(b){ b = b || battle; return b.order.find(u => !b.f[u].left) || null; }
function rpIsDriver(){ return battle && rpDriverId() === online.uid; }
function rpTurnStart(f){
  f.guard = false;
  const base = f.bhp || f.mhp, credit = (dmg, by) => { if (!f.isPlayer){ const u = by ? battle.order.find(x => battle.f[x].name === by) : null;
      if (u) battle.dealt[u] = (battle.dealt[u] || 0) + dmg; else { const al = battle.order.filter(x => !battle.f[x].left); for (const x of al) battle.dealt[x] = (battle.dealt[x] || 0) + dmg / al.length; } } };
  const hurt = f.isPlayer || battle.mode === "club";
  if (f.fx.burn){ const by = f.fx.burnBy, { d, n } = burnTick(f, base); if (hurt) f.hp = Math.max(0, f.hp - d); credit(d, by); addLog(`${f.name}이(가) 화상${n > 1 ? ` ${n}개` : ""}으로 ${d} 피해.`, f.isPlayer ? "e" : "p"); emberHeal(f, d); }
  if (f.fx.poison){ const d = Math.max(1, Math.round(base * .05)); if (hurt) f.hp = Math.max(0, f.hp - d); credit(d, null); f.fx.poison--; addLog(`${f.name}이(가) 독으로 ${d} 피해.`, f.isPlayer ? "e" : "p"); }
  if (f.hp <= 0){ addLog(`${f.name}이(가) 쓰러졌다!`, "e"); return false; }
  if (f.fx.slow) f.fx.slow--;
  if (f.fx.pure) f.fx.pure--;
  if (f.fx.barrier) f.fx.barrier--;
  if (f.fx.twin) f.fx.twin--;
  if (f.fx.gale) f.fx.gale--;
  if (f.fx.ember) f.fx.ember--;
  cdTick(f);
  f.mp = Math.min(f.mmp, f.mp + mpRegenOf(f));
  if (f.fx.stun){ f.fx.stun = 0; addLog(`${f.name}은(는) 속박되어 움직일 수 없다.`, f.isPlayer ? "p" : "e"); return false; }
  return true;
}
function rpAlive(b){ b = b || battle; return b.order.filter(u => b.f[u].hp > 0 && !b.f[u].left); }
function rpEndCheck(){
  const b = battle;
  if (b.mode === "club" && b.e.hp <= 0) return cxStageClear();
  if (!rpAlive().length){ b.over = true; if (b.mode === "club") b.result = false; addLog(b.mode === "club" ? "원정대 전원이 쓰러졌다… 성채 밖으로 물러났다." : "파티 전원이 쓰러졌다… 보스의 기운에 밀려 레이드장 밖으로 물러났다.", "s"); return true; }
  return false;
}
// 한 턴의 순서: 파티원과 보스를 그 턴이 시작될 때의 민첩 순으로 (같으면 파티 순서 → 보스)
function rpOrd(b){ const first = (b.turn || 1) === 1; return [...b.order, "boss"].map((k, i) => { const f = k === "boss" ? b.e : b.f[k]; return { k, i, a:effAgi(f), r:first && f.trait === "aries" ? 1 : 0 }; }).sort((x, y) => y.r - x.r || y.a - x.a || x.i - y.i).map(x => x.k); }
function rpAdvance(fresh){
  const b = battle;
  if (fresh || !Array.isArray(b.ro) || b.ro.length !== b.order.length + 1) b.ro = rpOrd(b);
  let seq = b.ro;
  if (fresh){ b.turn = 1; addLog(b.mode === "club" ? `전투클럽 원정대 ${b.order.length}명이 ${CX_NAME}에 들어섰다! ${CX_STAGES.length}단계를 모두 돌파하면 성공이에요. 적의 공격은 원정대 전원을 동시에 때려요.`
    : `레이드 파티 ${b.order.length}명이 ${b.e.name}에게 도전! ${b.limit}턴 동안 최대한 많은 피해를 주세요. 보스의 공격은 파티 전원을 동시에 때려요. 행동 순서는 민첩 순이에요.`, "s");
  if (fresh && b.mode === "club") addLog(`— 1단계 · ${CX_STAGES[0].name} · ${b.e.name} —`, "s"); addLog("— 1턴 —", "s"); }
  let i = fresh ? -1 : seq.indexOf(b.phase);
  for (let g = 0; g < 20; g++){
    if (rpEndCheck()) return;
    i = (i + 1) % seq.length;
    if (i === 0 && !(fresh && g === 0)){ b.turn++; if (b.turn > b.limit){ b.over = true; b.result = b.mode === "club" ? false : true; addLog(b.mode === "club" ? `${b.limit}턴이 지나 성채의 문이 닫혔다. 원정 실패…` : `${b.limit}턴이 지났다. 레이드 도전 종료!`, "s"); return; } addLog(`— ${b.turn}턴 —`, "s"); b.ro = seq = rpOrd(b); }
    const k = seq[i];
    if (k === "boss"){ b.phase = "boss"; if (rpTurnStart(b.e)) return; continue; }
    const f = b.f[k]; if (f.hp <= 0 || f.left) continue;
    b.phase = k; if (rpTurnStart(f)) return;
  }
}
function rpAct(spId, target){
  const b = battle; if (!b || b.over || b.phase !== online.uid || !b.p || b.p.hp <= 0) return;
  const p = b.p, e = b.e, spDef = p.spells.find(x => x.id === spId);
  if (isSupport(spDef) && !target && rpAlive().length > 1){
    if (spCost(p, spDef) > p.mp || (spDef.once && p.used && p.used[spDef.id]) || spCd(p, spDef)) return;
    b.supportPick = spId; render(); return;
  }
  b.supportPick = null; b.hitTarget = null; b.raid = { dealt:0, limit:b.limit };
  if (spId.startsWith("item:")){
    const id = spId.slice(5), it = ITEMS[id]; if (!it || itemCount(id) <= 0){ b.raid = null; return; }
    me.items[id]--; addLog(`${p.name}이(가) ${it.name}을(를) 사용했다. ${it.use(p, e)}.`, "p");
  } else {
    const sp = spId === "potion" ? {id:"potion", name:"회복 물약"} : spId === "mpotion" ? {id:"mpotion", name:"마나 물약"} : p.spells.find(x => x.id === spId);
    if (!sp || spCost(p, sp) > p.mp || (sp.once && p.used && p.used[sp.id]) || spCd(p, sp)){ b.raid = null; return; }
    if (spId === "potion"){ if (me.potions <= 0){ b.raid = null; return; } me.potions--; }
    if (spId === "mpotion"){ if (!(me.manaPotions > 0)){ b.raid = null; return; } me.manaPotions--; }
    const tf = target && target !== online.uid ? b.f[target] : null;
    supportTo = tf && tf.hp > 0 && isSupport(sp) ? tf : null;
    try { useSpell(p, e, sp); mastGain(p, sp); } finally { supportTo = null; }
    petAssist(p, e, sp);
  }
  b.dealt[online.uid] = (b.dealt[online.uid] || 0) + b.raid.dealt; b.raid = null;
  rp.quitAsk = false;
  rpAdvance(); if (b.over) rpFinish(); render(); shakeHit(); save(); rpCommit(); rpSchedule();
}
// 보스의 공격: 고른 마법을 살아 있는 파티원 전원에게 똑같이 쓴다
function rpBossAct(){
  const b = battle; if (!b || b.over || b.phase !== "boss") return;
  const e = b.e, alive = rpAlive();
  if (alive.length){
    const sp = enemyChoice(e, b.f[alive[0]]), fx = [].concat(sp.fx || []);
    b.hitTarget = null;
    if (sp.pow){
      const mp0 = e.mp, emp = e.fx.empower || 0;
      addLog(`✦ ${e.name}의 「${sp.name}」이(가) 파티 전원을 덮친다!`, "e");
      // 흡수는 첫 대상 한 번만 (광역이라 여러 번 회복하지 않도록)
      alive.forEach((u, i) => { e.mp = mp0; e.fx.empower = emp; e.aoeN = i; useSpell(e, b.f[u], sp); if (b.f[u].hp <= 0) addLog(`${b.f[u].name}이(가) 쓰러졌다!`, "e"); });
      e.aoeN = 0;
      e.mp = Math.max(0, mp0 - spCost(e, sp)); e.fx.empower = fx.includes("buff") ? 3 : Math.max(0, emp - 1);
    } else useSpell(e, b.f[alive[0]], sp);
  }
  rpAdvance(); if (b.over) rpFinish(); render(); shakeHit(); rpCommit(); rpSchedule();
}
function rpSchedule(){
  const b = battle; clearTimeout(rp.bossTimer);
  if (!b || b.kind !== "rparty" || b.over || b.phase !== "boss") return;
  const seq = b.seq, rank = b.order.filter(u => !b.f[u].left).indexOf(online.uid); if (rank < 0) return;
  const wait = TURN_DELAY + rank * 6000; // 보스를 움직이는 사람이 끊기면 다음 사람이 대신 진행
  rp.bossTimer = setTimeout(() => { if (battle && battle.kind === "rparty" && battle.seq === seq && battle.phase === "boss" && !battle.over) rpBossAct(); }, wait);
}
function rpSkip(){
  const b = battle; if (!b || b.over || !b.phase || b.phase === "boss" || b.phase === online.uid || Date.now() - (b.seenAt || 0) < RP_IDLE_MS) return;
  const f = b.f[b.phase]; f.guard = true; addLog(`${f.name}의 대답이 없어, 방어 결계를 펼친 채 차례를 넘겼다.`, "s");
  rpAdvance(); if (b.over) rpFinish(); render(); rpCommit(); rpSchedule();
}
function rpQuit(){
  const b = battle; if (!b || b.over || !b.p) return;
  b.p.left = true; b.p.hp = 0; rp.quitAsk = false;
  addLog(`${b.p.name}이(가) 레이드에서 물러났다.`, "s");
  if (b.phase === online.uid || !rpAlive().length) rpAdvance();
  rpFinish(true); render(); rpCommit();
}
// 내 몫의 결과를 기록 (전투가 끝났거나 내가 먼저 물러났을 때 한 번)
async function rpFinish(early){
  const b = battle; if (!b) return;
  me.rpPaid = me.rpPaid || [];
  if (me.rpPaid.includes(b.pid)){ if (!b.reward) b.reward = "이 도전의 결과는 이미 기록했어요."; return; }
  me.rpPaid = [b.pid, ...me.rpPaid].slice(0, 40);
  if (b.mode === "club"){ cxFinish(b, early); return; }
  const dmg = Math.round(b.dealt[online.uid] || 0), id = b.doc && b.doc.raid || raid.id, party = Math.round(Object.values(b.dealt).reduce((a, x) => a + x, 0));
  const killed = raid.id === id && raidLeft() > 0 && raidLeft() - party <= 0;
  const exp = 40 + me.level * 10, gold = 30 + me.level * 5;
  gainExp(exp); me.gold += gold; addPts(15); bump("raidTry");
  b.reward = `내가 준 피해 ${dmg.toLocaleString()}${b.order.length > 1 ? ` · 파티 전체 ${party.toLocaleString()}` : ""} · 경험치 +${exp} · 금화 +${gold}${killed ? " · ✦ 보스 토벌! 레이드 탭에서 보상을 받으세요" : ""}`;
  { const fs = festGain(3); if (fs) b.reward += ` · 🌠 조각 +${fs}`; }
  { const lw = lnGain(2); if (lw) b.reward += ` · ✦ 심지 +${lw}`; }
  pushLog(`레이드 ${b.order.length > 1 ? `파티(${b.order.length}명) ` : ""}도전: 피해 ${dmg.toLocaleString()}`);
  levelCheck(); save();
  try {
    const ref = online.db.doc(`raids/${id}/hits/${online.uid}`); let cur = raid.id === id && raid.hitsLive ? myHit() : null;
    if (!cur){ const sn = await ref.get().catch(() => null); cur = sn && sn.exists ? sn.data() : null; }
    await ref.set({ dmg:((cur && cur.dmg) || 0) + dmg, tries:((cur && cur.tries) || 0) + 1, name:me.name, house:me.house, at:Date.now() });
  } catch(e){ toast("레이드 기록을 저장하지 못했어요. Firestore 규칙을 확인해 주세요."); }
}
function rpTick(){
  const b = battle;
  if (b && b.kind === "rparty" && !b.over && b.phase && b.phase !== "boss" && b.phase !== online.uid){
    const idle = Date.now() - (b.seenAt || 0), el = document.getElementById("rp-wait");
    if (el) el.textContent = `${esc(b.f[b.phase].name)}의 선택을 기다리는 중… ${Math.floor(idle / 1000)}초`;
    if (idle >= RP_IDLE_MS && !document.querySelector('[data-rp="skip"]')) render();
  }
}
function rpClick(d){
  const a = d.rp;
  if (a === "solo"){ rpCreate(true, d.mode); return; }
  if (a === "make"){ rpCreate(false, d.mode); return; }
  if (a === "join"){ rpJoin(d.id, d.mode); return; }
  if (a === "leave"){ rpLeaveLobby(d.id); return; }
  if (a === "start"){ rpStart(d.id); return; }
  if (a === "support"){ if (battle && battle.kind === "rparty" && battle.supportPick) rpAct(battle.supportPick, d.to || online.uid); return; }
  if (a === "supportcancel"){ if (battle) battle.supportPick = null; render(); return; }
  if (a === "skip"){ rpSkip(); return; }
  if (a === "quitask"){ rp.quitAsk = true; render(); return; }
  if (a === "quitno"){ rp.quitAsk = false; render(); return; }
  if (a === "quit"){ rpQuit(); return; }
  if (a === "out"){ if (!battle || battle.kind !== "rparty") return; const md = battle.mode; rpMark(battle.pid); battle = null; tab = md === "club" ? "club" : "raid"; clearTimeout(rp.bossTimer); save(); render(); return; }
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-rp]"); if (b && !b.disabled && me) rpClick(b.dataset); });

/* ---- 화면 ---- */
function rpPanel(){
  rpLobbyWatch(true);
  const why = rpBlock("raid"), my = rpMyLobby("raid");
  if (my){
    const lead = my.leader === online.uid, n = my.members.length;
    return `<div class="panel stack rpbox"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">내 레이드 파티 · ${n} / ${RP_MAX}명</span>${lead ? `<span class="chip on" style="margin:0">방장</span>` : ""}</div>
      <div class="rpmembers">${my.members.map(u => { const p = personOf(u, { name:(my.names || {})[u] || "학생" }); return `<div class="row plink" style="gap:8px;align-items:center"${pAttr(u)}>${avatar(p, 30)}<div><b style="font-weight:600">${esc(p.name)}</b>${u === my.leader ? ` <span class="muted" style="font-size:11.5px">방장</span>` : ""}<div class="muted" style="font-size:12px">${HOUSES[p.house] ? HOUSES[p.house].name : ""} · LV ${p.level || "?"}</div></div></div>`; }).join("")}
        ${Array.from({ length:RP_MAX - n }, () => `<div class="rpempty muted">빈자리</div>`).join("")}</div>
      <p class="muted" style="margin:0;font-size:12.5px">${lead ? `몇 명이든 바로 출발할 수 있어요. 기다리지 않고 지금 인원으로 출발해도 돼요.` : "방장이 출발하면 자동으로 전투가 시작돼요."} 출발하면 파티원 모두 도전 기회 1번과 피로 +${RAID_FATIGUE}을 써요.</p>
      <div class="row" style="gap:6px;justify-content:flex-end">${lead ? `<button class="btn" data-rp="leave" data-id="${my.id}">파티 해산</button><button class="btn primary" data-rp="start" data-id="${my.id}" ${why || rp.busy ? "disabled" : ""}>${n}명으로 출발</button>` : `<button class="btn" data-rp="leave" data-id="${my.id}">파티 나가기</button>`}</div></div>`;
  }
  const open = rp.lobbies.filter(d => rpFresh(d, "raid") && !(d.members || []).includes(online.uid)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return `<div class="panel stack rpbox"><span class="label">레이드 출발</span>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-rp="solo" ${why || rp.busy ? "disabled" : ""}>혼자 출발</button><button class="btn" data-rp="make" ${why || rp.busy ? "disabled" : ""}>파티 모집하기 (최대 ${RP_MAX}명)</button></div>
    ${why ? `<div class="muted" style="font-size:12.5px">${esc(why)}</div>` : ""}
    <span class="label" style="margin-top:4px">모집 중인 파티 · ${open.length}</span>
    ${open.length ? `<div class="stack" style="gap:6px">${open.map(d => { const L = personOf(d.leader, { name:(d.names || {})[d.leader] || "학생" });
      return `<div class="fgoal"><div class="row" style="gap:8px;align-items:center;min-width:0">${avatar(L, 28)}<div style="min-width:0"><b style="font-weight:600">${esc(L.name)}의 파티</b> <span class="muted num" style="font-size:12px">${d.members.length} / ${RP_MAX}명</span>
        <div class="muted" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${d.members.map(u => esc((d.names || {})[u] || "학생")).join(" · ")}</div></div></div>
        <button class="btn mini primary" data-rp="join" data-id="${d.id}" ${why || rp.busy || d.members.length >= RP_MAX ? "disabled" : ""}>${d.members.length >= RP_MAX ? "꽉 참" : "참가"}</button></div>`; }).join("")}</div>`
      : `<p class="muted" style="margin:0;font-size:13px">지금 모집 중인 파티가 없어요. 직접 모집하거나 혼자 출발해 보세요.</p>`}
  </div>`;
}
function rpFoeCard(e){
  if (battle.mode === "club") return duoCard(e, "e", !battle.over && battle.phase === "boss", `원정 ${battle.stage + 1} / ${CX_STAGES.length}단계 · ${CX_STAGES[battle.stage].name} · 공격은 원정대 전원에게`);
  const b = battle, h = HOUSES[e.house], party = Object.values(b.dealt).reduce((a, x) => a + x, 0), left = Math.max(0, raidLeft() - party), mx = (raid.doc && raid.doc.maxHp) || 1;
  return `<div class="fighter${!b.over && b.phase === "boss" ? " active" : ""}" data-f="e" style="border-top:2px solid ${h.color}">
    <div class="row" style="justify-content:space-between;align-items:baseline"><h3>${esc(e.name)}</h3><span class="lvl">LV ${e.level}</span></div>
    <div style="font-size:12px" class="muted"><span class="sigil" style="--hc:${h.color}"></span>레이드 보스 · 공격은 파티 전원에게</div>
    <div class="bars"><span>HP</span><div class="gauge"><i style="width:${left/mx*100}%;background:var(--hp)"></i></div><span class="num">${Math.round(left).toLocaleString()}</span>
      <span>MP</span><div class="gauge"><i style="width:${e.mp/e.mmp*100}%;background:var(--mp)"></i></div><span class="num">${e.mp}/${e.mmp}</span></div>
    <div class="tags">${fxTags(e)}</div></div>`;
}
function rpBattleView(){
  const b = battle, p = b.p, mine = !b.over && b.phase === online.uid && p && p.hp > 0, dis = !mine;
  const who = b.phase === "boss" ? `${b.e.name}의 차례…` : b.phase === online.uid ? "내 차례" : b.phase ? `${b.f[b.phase].name}의 차례…` : "";
  const idle = !b.over && b.phase && b.phase !== "boss" && b.phase !== online.uid ? Date.now() - (b.seenAt || 0) : 0;
  const party = Math.round(Object.values(b.dealt).reduce((a, x) => a + x, 0));
  const alive = rpAlive();
  return `<section class="stack bview">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
      <span class="label">${b.mode === "club" ? `⚔️ 클럽 원정 · ${esc(CX_NAME)} · ${b.stage + 1} / ${CX_STAGES.length}단계 · ${Math.min(b.turn, b.limit)} / ${b.limit}턴` : `레이드 ${b.order.length > 1 ? `파티 ${b.order.length}명` : "혼자"} · ${Math.min(b.turn, b.limit)} / ${b.limit}턴 · 파티 피해 ${party.toLocaleString()}`}</span>
      ${b.over ? "" : `<span class="turnflag ${mine ? "mine" : ""}">${esc(who)}</span>`}</div>
    <div class="arena duoarena">
      <div class="duoside rpside${b.order.length >= 3 ? " many" : ""}">${b.order.map(u => { const f = b.f[u]; return duoCard(f, u === online.uid ? "p" : "m" + u, !b.over && b.phase === u, `${u === online.uid ? "나" : "파티원"} · ${HOUSES[f.house].name} · 피해 ${Math.round(b.dealt[u] || 0).toLocaleString()}${f.left ? " · 물러남" : ""}`); }).join("")}</div>
      ${rpFoeCard(b.e)}
    </div>
    <div class="log" aria-live="polite">${b.log.map(l => `<div class="${l.cls}">${esc(l.text)}</div>`).join("")}</div>
    ${b.over || (p && p.left) ? `<div class="panel stack" style="text-align:center">
        <h2 style="font-size:24px;color:${b.mode === "club" && b.over && !b.result ? "var(--hp)" : "var(--brass)"}">${b.mode === "club" ? (b.over ? (b.result ? "원정 성공!" : "원정 실패") : "원정에서 물러났어요") : b.over ? "도전 종료" : "레이드에서 물러났어요"}</h2>
        <div>${b.reward || ""}</div>${b.levelup ? `<div style="color:var(--brass)">${b.levelup}</div>` : ""}
        ${b.over && b.order.length > 1 ? `<div class="stack" style="gap:3px;font-size:13px;max-width:360px;margin:0 auto">${b.order.slice().sort((x, y) => (b.dealt[y] || 0) - (b.dealt[x] || 0)).map(u => `<div class="row" style="justify-content:space-between"><span>${esc(b.f[u].name)}${u === online.uid ? " (나)" : ""}</span><span class="num">${Math.round(b.dealt[u] || 0).toLocaleString()}</span></div>`).join("")}</div>` : ""}
        <div><button class="btn primary" data-rp="out">돌아가기</button></div></div>`
    : b.supportPick && !dis ? (() => { const sp = p.spells.find(x => x.id === b.supportPick);
        return `<div class="stack" style="gap:8px"><div class="label">「${esc(sp ? sp.name : "")}」을(를) 누구에게 쓸까요?</div>
        <div class="actions">${b.order.map(u => { const f = b.f[u]; return `<button class="btn" data-rp="support" data-to="${u}" ${f.hp <= 0 || f.left ? "disabled" : ""}><span class="t">${u === online.uid ? "나에게" : "파티원에게"} · ${esc(f.name)}</span><span class="d">${f.hp <= 0 ? "쓰러져 있어요" : `체력 ${Math.round(f.hp)}/${f.mhp} · 마나 ${Math.round(f.mp)}/${f.mmp}`}</span></button>`; }).join("")}
          <button class="btn" data-rp="supportcancel"><span class="t">취소</span><span class="d">다른 마법 고르기</span></button></div></div>`; })()
    : `<div class="actions">${!p || p.hp <= 0 ? `<p class="muted" style="grid-column:1/-1;margin:0">쓰러져 있어요. 파티원들이 끝까지 싸우는 동안 기다려 주세요. 내가 준 피해는 그대로 기록돼요.</p>` : `${p.spells.map(x => `<button class="btn${x.once ? " ult" : ""}${mastLvOf(p, x) > 1 ? " mast" : ""}" data-mast="${mastLvOf(p, x) > 1 ? "★".repeat(mastLvOf(p, x) - 1) : ""}" data-spell="${x.id}" ${spCost(p, x) > p.mp || dis || (x.once && p.used && p.used[x.id]) || spCd(p, x) ? "disabled" : ""}>
        <span class="t">${x.once ? "✦ " : ""}${x.name}</span><span class="d">${x.once && p.used && p.used[x.id] ? "이번 전투에서 사용함" : spCd(p, x) ? `쿨타임 · ${spCd(p, x)}턴 뒤에 다시 쓸 수 있어요` : `${x.mp ? `마나 ${spCost(p, x)}` : "마나 0"}${x.pow ? ` · 위력 ${x.pow}${x.hits ? `×${x.hits}` : ""}` : ` · ${spShort(x)}`}`}</span>${spTags(x, p)}</button>`).join("")}
        <button class="btn" data-spell="potion" ${me.potions <= 0 || dis ? "disabled" : ""}><span class="t">회복 물약</span><span class="d">${me.potions}개 · 체력 40%</span></button>
        <button class="btn" data-spell="mpotion" ${!(me.manaPotions > 0) || dis ? "disabled" : ""}><span class="t">마나 물약</span><span class="d">${me.manaPotions || 0}개 · 마나 50%</span></button>
        ${Object.entries(ITEMS).filter(([id]) => itemCount(id) > 0).map(([id, it]) => `<button class="btn" data-spell="item:${id}" ${dis ? "disabled" : ""}><span class="t">${it.name}</span><span class="d">${itemCount(id)}개 · ${it.short}</span></button>`).join("")}`}
      </div>
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13px">
        <span class="muted" id="rp-wait">${idle ? `${esc(b.f[b.phase].name)}의 선택을 기다리는 중… ${Math.floor(idle / 1000)}초` : ""}</span>
        <span class="row" style="gap:6px;align-items:center">${idle >= RP_IDLE_MS ? `<button class="btn mini" data-rp="skip">대신 방어하고 넘기기</button>` : ""}
          ${rp.quitAsk ? `<span class="muted">정말 물러날까요? 지금까지 준 피해는 기록돼요.</span><button class="btn mini" data-rp="quitno">아니요</button><button class="btn mini" data-rp="quit">물러나기</button>`
            : `<button class="linkbtn" data-rp="quitask" style="font-size:12px">${b.mode === "club" ? "원정에서 물러나기" : "레이드에서 물러나기"}</button>`}</span></div>`}
  </section>`;
}
