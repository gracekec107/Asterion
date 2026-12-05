/* ============ 인연의 미궁 (친구와 둘이 함께하는 협동 미궁) ============ */
const DUO_FLOORS = [
  { name:"얽힌 실의 회랑",   hp:1.6, pow:.9 },
  { name:"갈림길의 거울방",  hp:1.9, pow:.95 },
  { name:"끊어진 맹세의 방", hp:2.3, pow:1.0, boss:true },
];
const DUO_BOSSES = [
  { name:"실을 끊는 자 · 아트로포스", house:"luna" },
  { name:"거울 속의 또 다른 나",     house:"undine" },
  { name:"잊힌 맹세의 기사",         house:"sylva" },
  { name:"재가 된 약속",             house:"pyra" },
];
const DUO_ORDER = ["host", "guest", "enemy"];
const DUO_HEAL = .5, DUO_FATIGUE = 15, DUO_DAILY = 5, DUO_INVITE_MS = 3*60000, DUO_IDLE_MS = 60000;
const DUO_FLOOR_TURNS = 30;   // 한 층에서 이 턴을 넘기면 탐험 실패 (혼자 남아 끝없이 이어지는 걸 막는다)
var duo = { list:[], unsub:null, busy:false, firstSeen:{}, err:"", seen:new Set(), told:new Set(), quitAsk:false, timer:null, enemyTimer:null };

function startDuo(db, uid){
  stopDuo();
  duo.unsub = db.collection("duos").where("users", "array-contains", uid).onSnapshot(qs => {
    const before = new Set(duoIncoming().map(d => d.id));
    duo.list = qs.docs.map(d => ({ id:d.id, ...d.data() })); duo.err = "";
    for (const d of duo.list) if (d.guest === uid && d.status === "invite") duoStart(d);
    const now = Date.now();
    for (const d of duo.list) if (d.host === uid && now - (d.createdAt || 0) > 6*3600000) db.collection("duos").doc(d.id).delete().catch(() => {});
    const fresh = duoIncoming().filter(d => !before.has(d.id) && !duo.seen.has(d.id));
    fresh.forEach(d => { duo.seen.add(d.id); toast(`💌 ${d.hostName}님이 인연의 미궁에 함께 가자고 해요!`); });
    for (const d of duo.list) if (d.host === uid && d.status === "declined" && duoFresh(d) && !duo.told.has(d.id)){ duo.told.add(d.id); toast(`${d.guestName}님이 다음에 함께 가자고 했어요.`); }
    duoSync(fresh.length > 0);
  }, e => { console.warn("인연의 미궁 정보를 불러오지 못했어요:", e); duo.err = e && e.code || "error"; if (tab === "duo") render(); });
  duo.timer = setInterval(duoTick, 1000);
}
function stopDuo(){ if (duo.unsub) duo.unsub(); duo.unsub = null; duo.list = []; if (duo.timer) clearInterval(duo.timer); duo.timer = null; clearTimeout(duo.enemyTimer); }
// 기기마다 시계가 조금씩 달라서, 초대 시간은 '내 기기에서 처음 본 때'를 기준으로 잰다
function duoStart(d){
  if (d.host === online.uid) return d.createdAt || 0;
  if (!duo.firstSeen[d.id]) duo.firstSeen[d.id] = Date.now();
  return duo.firstSeen[d.id];
}
function duoFresh(d){
  if (d.host !== online.uid && Math.abs(Date.now() - (d.createdAt || 0)) > 12*3600000) return false; // 아주 오래된 초대
  return Date.now() - duoStart(d) < DUO_INVITE_MS;
}
function duoIncoming(){ return duo.list.filter(d => d.status === "invite" && d.guest === online.uid && duoFresh(d)); }
function duoOutgoing(){ return duo.list.find(d => d.status === "invite" && d.host === online.uid && duoFresh(d)) || null; }
// 진행 중인 탐험: 아직 안 끝난 것 중 가장 먼저 시작된 하나만 (서로 동시에 수락해 둘이 생기면 나머지는 무효)
function duoLive(){
  if (!me) return [];
  const done = me.duoDone || [];
  return duo.list.filter(d => d.status === "active" && d.st && !d.st.over && !done.includes(d.id))
    .sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0) || (a.id < b.id ? -1 : 1));
}
function duoActive(){
  if (!me) return null;
  const live = duoLive(); if (live.length) return live[0];
  // 끝난 탐험은 보상을 아직 못 받은 경우에만 결과 화면을 한 번 보여 준다
  const done = me.duoDone || [], paid = me.duoPaid || [];
  return duo.list.find(d => d.status === "active" && d.st && d.st.over && !done.includes(d.id) && !paid.includes(d.id)) || null;
}
function duoMarkDone(id){ me.duoDone = [id, ...(me.duoDone || []).filter(x => x !== id)].slice(0, 60); }
// 무효가 된 탐험: 들어가며 쓴 횟수와 피로를 돌려준다
function duoRefund(id){
  if (me.duoSeen === id && me.duoRuns && me.duoRuns.id === dayId() && !(me.duoRefunded || []).includes(id)){
    me.duoRuns = { id:dayId(), n:Math.max(0, (me.duoRuns.n || 0) - 1) }; me.fatigue = Math.max(0, (me.fatigue || 0) - DUO_FATIGUE);
    me.duoRefunded = [id, ...(me.duoRefunded || [])].slice(0, 20);
  }
}
function duoRole(d){ return d.host === online.uid ? "host" : "guest"; }
function duoRunsOf(st){ return st && st.duoRuns && st.duoRuns.id === dayId() ? st.duoRuns.n || 0 : 0; }
function duoTodayN(){ return duoRunsOf(me); }
function duoBlock(){
  if (battle) return "진행 중인 전투를 먼저 끝내 주세요.";
  if (pendingEvent) return "진행 중인 일을 먼저 마무리해 주세요.";
  if (duoActive()) return "이미 인연의 미궁을 탐험하고 있어요.";
  if (me.fatigue > 100 - DUO_FATIGUE) return "너무 지쳤어요. 조금 쉬었다가 가요.";
  if (duoTodayN() >= DUO_DAILY) return `오늘은 인연의 미궁에 더 들어갈 수 없어요. (하루 ${DUO_DAILY}번)`;
  return "";
}
function duoSync(freshInvite){
  if (!me) return;
  // 같은 사람과 동시에 두 탐험이 열리면, 먼저 시작된 하나만 남기고 나머지는 무효로 돌린다 (두 기기 모두 같은 걸 고름)
  const live = duoLive(); for (const x of live.slice(1)) if (!duo.told.has("v" + x.id)){ duo.told.add("v" + x.id); duoSetStatus(x.id, "void"); }
  // 이미 보상을 받은 끝난 탐험은 조용히 정리 (다시 결과 화면이 뜨지 않게)
  { const paid = me.duoPaid || [], done = me.duoDone || []; let ch = false;
    for (const x of duo.list) if (x.st && x.st.over && paid.includes(x.id) && !done.includes(x.id) && !(battle && battle.duoId === x.id)){ duoMarkDone(x.id); ch = true; }
    for (const x of duo.list) if (x.status === "void" && !done.includes(x.id) && !(battle && battle.duoId === x.id)){ duoRefund(x.id); duoMarkDone(x.id); ch = true; }
    if (ch) save(); }
  if (battle && battle.kind === "duo"){
    const cur = duo.list.find(x => x.id === battle.duoId);
    if (!cur){ battle = null; render(); return; }
    if (cur.status === "void" && !battle.over){
      duoRefund(cur.id); duoMarkDone(cur.id); clearTimeout(duo.enemyTimer); battle = null; tab = "duo"; save();
      toast("동시에 열린 탐험이라 하나로 합쳤어요. 이 탐험의 입장 횟수는 돌려받았어요."); render(); return;
    }
    if ((cur.seq || 0) > battle.seq) loadDuo(cur); else renderTabs();
    return;
  }
  const da = duoActive();
  if (da && !battle && !pendingEvent){ enterDuo(da); return; }
  if (!battle && (tab === "duo" || freshInvite)) render(); else renderTabs();
}

/* ---- 전투 상태 ---- */
function serFighter(f){ return JSON.parse(JSON.stringify(f, (k, v) => k === "spells" && Array.isArray(v) ? v.map(x => x && x.id) : v)); }
function deserFighter(f){ const pool = allSpells(), o = clone(f); o.spells = (o.spells || []).map(id => pool.find(x => x.id === id)).filter(Boolean); o.fx = o.fx || {}; return o; }
function duoEnemy(L, C, floor, bossIdx){
  const fl = DUO_FLOORS[floor];
  let foe;
  if (fl.boss){
    const B = DUO_BOSSES[bossIdx % DUO_BOSSES.length], st = scaledStats(B.house, L);
    foe = { name:B.name, house:B.house, level:L, stats:st, cls:C };
  } else { foe = monsterFor(L, floor === 0 ? null : "ruins"); foe.cls = C; }
  const e = makeFighter(foe, false);
  e.spells = e.spells.filter(x => !x.once || fl.boss);
  const ease = Math.min(1, .7 + .03 * L); // 낮은 레벨에서는 조금 순하게
  e.bhp = e.mhp; e.mhp = Math.round(e.mhp * fl.hp * ease); e.hp = e.mhp; e.spellMult = fl.pow * ease;
  return e;
}

/* ---- 인연도: 같은 친구와 인연의 미궁을 함께할수록 쌓인다 ---- */
const BOND = [
  { need:0,    name:"스친 인연" },
  { need:20,   name:"아는 사이" },
  { need:50,   name:"마음이 맞는 사이" },
  { need:100,  name:"믿음직한 동료" },
  { need:180,  name:"손발이 맞는 짝" },
  { need:300,  name:"서로의 등을 맡기는 사이" },
  { need:450,  name:"별이 이어 준 인연" },
  { need:650,  name:"운명의 실" },
  { need:900,  name:"영원한 맹약" },
  { need:1200, name:"하나의 별자리" },
];
const BOND_MAX = BOND.length, BOND_WIN = 10, BOND_FLOOR = 2;
const BOND_PERKS = [
  { lv:2,  text:"미궁 보상(금화·경험치) +5%, 이후 레벨마다 +5%씩" },
  { lv:3,  text:"층을 넘어갈 때 체력·마나 회복 +10%" },
  { lv:5,  text:"층마다 시작할 때 둘 다 '인연의 장막'(받는 피해 절반)을 두른 채 시작" },
  { lv:7,  text:"'인연의 끈': 쓰러질 피해를 받으면 체력 1로 한 번 버팀 (탐험마다 한 사람당 1번)" },
  { lv:10, text:"칭호 「하나의 별자리」 · 미궁 보상 +45%" },
];
function bondMap(src){ src = src || me; if (!src) return {}; if (src.bond && typeof src.bond === "object") return src.bond;
  const m = {}; for (const k in (src.duoWith || {})) m[k] = (Number(src.duoWith[k]) || 0) * BOND_WIN; return m; }
function bondPts(id, src){ return Math.max(0, Number(bondMap(src)[id]) || 0); }
function bondLvOf(pts){ let lv = 1; for (let i = 0; i < BOND.length; i++) if (pts >= BOND[i].need) lv = i + 1; return lv; }
function bondLv(id, src){ return bondLvOf(bondPts(id, src)); }
function bondName(lv){ return BOND[Math.min(BOND_MAX, Math.max(1, lv)) - 1].name; }
function bondProg(pts){ const lv = bondLvOf(pts); if (lv >= BOND_MAX) return { lv, cur:1, need:1, max:true };
  const a = BOND[lv - 1].need, b2 = BOND[lv].need; return { lv, cur:pts - a, need:b2 - a, max:false }; }
function bondMaxLv(){ const m = bondMap(); return Object.keys(m).reduce((a, k) => Math.max(a, bondLvOf(m[k])), 0); }
function bondChip(id, src){ const lv = bondLv(id, src); return `<span class="chip bondchip" style="margin:0" title="인연도 ${bondPts(id, src)}점">🔗 인연 Lv ${lv} · ${bondName(lv)}</span>`; }
function bondAdd(id, n){
  if (!me.bond) me.bond = { ...bondMap() };
  const before = bondLv(id); me.bond[id] = bondPts(id) + n; const after = bondLv(id);
  return after > before ? after : 0;
}
// 두 사람이 알고 있는 인연도 중 낮은 쪽을 그 탐험의 인연 레벨로 쓴다
function duoBondLvFor(hostId){
  const mine = bondLv(hostId), raw = (online.roster || []).find(r => r.id === hostId);
  const theirs = raw ? bondLv(online.uid, raw) : mine;
  return Math.max(1, Math.min(mine, theirs));
}
function duoInitState(hostF, guestF, bondLvl){
  const L = Math.max(1, Math.round(((hostF.level || 1) + (guestF.level || 1)) / 2)), C = Math.min(hostF.cls || 1, guestF.cls || 1);
  const boss = Math.floor(Math.random() * DUO_BOSSES.length), e = duoEnemy(L, C, 0, boss);
  const bl = Math.max(1, Math.min(BOND_MAX, Number(bondLvl) || 1));
  if (bl >= 5) for (const f of [hostF, guestF]){ f.fx = f.fx || {}; f.fx.barrier = 2; }
  const ag = { host:(hostF.stats || {}).agi || 0, guest:(guestF.stats || {}).agi || 0, enemy:(e.stats || {}).agi || 0 };
  const ar = { host:hostF.trait === "aries" ? 1 : 0, guest:guestF.trait === "aries" ? 1 : 0, enemy:e.trait === "aries" ? 1 : 0 }; // 첫 턴은 양자리 먼저
  const ord = ["host", "guest", "enemy"].sort((x, y) => ar[y] - ar[x] || ag[y] - ag[x] || ["host", "guest", "enemy"].indexOf(x) - ["host", "guest", "enemy"].indexOf(y));
  return { L, C, boss, bond:bl, floor:0, turn:1, phase:ord[0], ord, f:{ host:hostF, guest:guestF }, e:serFighter(e), over:false, result:false, at:Date.now(),
    log:[ { text:`${hostF.name}와(과) ${guestF.name}이(가) 손을 맞잡자, 굳게 닫혀 있던 인연의 미궁 문이 열렸다.`, cls:"s" },
          { text:`— 1층 · ${DUO_FLOORS[0].name} —`, cls:"s" },
          { text:`앞을 가로막는 것은 ${e.name} (LV ${e.level}).`, cls:"s" },
          { text:"— 1턴 —", cls:"s" } ] };
}
function enterDuo(d){
  if (me.duoSeen !== d.id && !(d.st && d.st.over)){
    if (duoTodayN() >= DUO_DAILY){
      duoMarkDone(d.id); setTimeout(() => duoSetStatus(d.id, "void"), 0); save();
      toast(`오늘은 인연의 미궁에 더 들어갈 수 없어요. (하루 ${DUO_DAILY}번) 이번 탐험은 취소됐어요.`); tab = "duo"; render(); return;
    }
    me.duoSeen = d.id; me.duoRuns = { id:dayId(), n:duoTodayN() + 1 }; addFatigue(DUO_FATIGUE); bump("duoRun"); save();
    // 들어가는 순간, 내가 보내 둔 다른 초대는 모두 취소 (서로 초대해 두고 번갈아 들어가는 것 방지)
    const mine = duo.list.filter(x => x.id !== d.id && x.host === online.uid && x.status === "invite").map(x => x.id);
    setTimeout(() => mine.forEach(id => duoSetStatus(id, "cancelled")), 0);
  }
  duo.quitAsk = false;
  battle = { kind:"duo", duoId:d.id, seq:-1 };
  try { loadDuo(d); }
  catch(e){
    console.warn("인연의 미궁에 들어가지 못했어요:", e); battle = null;
    duoMarkDone(d.id); duo.acceptErr = "입장 오류: " + ((e && e.message) || "error");
    save(); toast("인연의 미궁에 들어가지 못했어요. 친구에게 다시 초대해 달라고 해 주세요."); tab = "duo"; render();
  }
}
function loadDuo(d){
  const st = d.st, role = duoRole(d), other = role === "host" ? "guest" : "host", prev = battle && battle.duoId === d.id ? battle : null;
  battle = { kind:"duo", duoId:d.id, role, other, seq:d.seq || 0, doc:d,
    p:deserFighter(st.f[role]), ally:deserFighter(st.f[other]), e:deserFighter(st.e), log:(st.log || []).slice(),
    turn:st.turn || 1, floor:st.floor || 0, phase:st.phase, ord:Array.isArray(st.ord) ? st.ord.slice() : DUO_ORDER.slice(), over:!!st.over, result:!!st.result, hitTarget:null,
    reward:prev ? prev.reward : null, levelup:prev ? prev.levelup : null,
    supportPick:prev && prev.seq === (d.seq || 0) && prev.phase === st.phase ? prev.supportPick || null : null,
    seenAt:prev && prev.seq === (d.seq || 0) && prev.seenAt ? prev.seenAt : Date.now() };
  if (battle.over) duoFinish();
  render(); duoSchedule();
}
function duoState(){
  const b = battle, f = {}, old = b.doc.st;
  f[b.role] = serFighter(b.p); f[b.other] = serFighter(b.ally);
  return { L:old.L, C:old.C, boss:old.boss, bond:old.bond || 1, floor:b.floor, turn:b.turn, phase:b.phase, ord:b.ord || DUO_ORDER.slice(), f, e:serFighter(b.e), log:b.log.slice(-40), over:b.over, result:b.result, at:Date.now() };
}
async function duoCommit(){
  const b = battle; if (!b || b.kind !== "duo" || !online.db) return;
  const ref = online.db.collection("duos").doc(b.duoId), expect = b.seq, data = { st:duoState(), seq:expect + 1 };
  b.seq = expect + 1; b.doc = { ...b.doc, st:data.st, seq:data.seq }; b.seenAt = Date.now();
  try {
    let done = false;
    if (online.db.runTransaction && !duo.noTx){
      try {
        await duoTimeout(online.db.runTransaction(async tx => {
          const sn = await tx.get(ref);
          if (!sn.exists || (sn.data().seq || 0) !== expect){ const e = new Error("stale"); e.code = "stale"; throw e; }
          tx.update(ref, data);
        }), 10000);
        done = true;
      } catch(e){ if (e && e.code === "stale") throw e; duo.noTx = true; console.warn("트랜잭션 실패, 일반 저장으로 바꿔요:", e); }
    }
    if (!done){
      const sn = await duoTimeout(ref.get(), 8000);
      if (!sn.exists || (sn.data().seq || 0) !== expect){ const e = new Error("stale"); e.code = "stale"; throw e; }
      await duoTimeout(ref.update(data), 10000);
    }
  } catch(e){
    const cur = duo.list.find(x => x.id === b.duoId);
    if (cur && battle && battle.duoId === cur.id) loadDuo(cur);
  }
}
function duoSchedule(){
  const b = battle; clearTimeout(duo.enemyTimer);
  if (!b || b.kind !== "duo" || b.over || b.phase !== "enemy") return;
  const seq = b.seq, wait = b.role === "host" || b.ally.left ? TURN_DELAY : TURN_DELAY + 5000; // 초대한 사람이 끊기면 친구가 대신 진행 (먼저 나갔으면 바로)
  duo.enemyTimer = setTimeout(() => { if (battle && battle.kind === "duo" && battle.seq === seq && battle.phase === "enemy" && !battle.over) duoEnemyAct(); }, wait);
}
// 미궁의 한 턴 순서: 세 명(두 학생 + 마물)을 그 턴이 시작될 때의 민첩 순으로 (같으면 방장 → 친구 → 마물)
function duoOrd(b){ const first = b.turn === 1; return ["host", "guest", "enemy"].map((k, i) => { const f = duoFighter(k, b); return { k, i, a:effAgi(f), r:first && f.trait === "aries" ? 1 : 0 }; }).sort((x, y) => y.r - x.r || y.a - x.a || x.i - y.i).map(x => x.k); }
function duoFighter(side, bb){ const b = bb || battle; return side === "enemy" ? b.e : side === b.role ? b.p : b.ally; }
// 차례가 시작될 때: 결계 해제 → 화상·독 → 둔화·장막 감소 → 마나 회복 → 속박이면 넘김
function duoTurnStart(f){
  f.guard = false;
  const base = f.bhp || f.mhp;
  if (f.fx.burn){ const { d, n } = burnTick(f, base); f.hp = Math.max(0, f.hp - d); addLog(`${f.name}이(가) 화상${n > 1 ? ` ${n}개` : ""}으로 ${d} 피해.`, f.isPlayer ? "e" : "p"); emberHeal(f, d); }
  if (f.fx.poison){ const d = Math.max(1, Math.round(base * .05)); f.hp = Math.max(0, f.hp - d); f.fx.poison--; addLog(`${f.name}이(가) 독으로 ${d} 피해.`, f.isPlayer ? "e" : "p"); }
  if (f.hp <= 0){ if (f.isPlayer) addLog(`${f.name}이(가) 쓰러졌다!`, "e"); return false; }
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
function duoCheck(){
  const b = battle;
  if (b.p.hp <= 0 && b.ally.hp <= 0){ b.over = true; b.result = false; addLog("두 사람 모두 쓰러졌다… 미궁의 실이 끊어지고, 정신을 차려 보니 미궁 입구였다.", "s"); return true; }
  if (b.e.hp > 0) return false;
  addLog(`${b.e.name}을(를) 쓰러뜨렸다!`, "s");
  if (b.floor >= DUO_FLOORS.length - 1){ b.over = true; b.result = true; addLog("인연의 미궁 돌파! 맞잡은 손 사이로 따스한 빛의 실이 이어졌다.", "s"); return true; }
  b.floor++;
  const st = b.doc.st; b.e = duoEnemy(st.L, st.C, b.floor, st.boss);
  const bl = st.bond || 1, heal = DUO_HEAL + (bl >= 3 ? .1 : 0);
  for (const f of [b.p, b.ally]){
    if (f.left) continue;
    const down = f.hp <= 0;
    f.hp = Math.min(f.mhp, Math.max(0, f.hp) + Math.round(f.mhp * (down ? heal + .1 : heal)));
    f.mp = Math.min(f.mmp, f.mp + Math.round(f.mmp * heal)); f.fx = {}; f.guard = false;
    if (bl >= 5) f.fx.barrier = 2;
    if (down) addLog(`${f.name}이(가) 친구의 손을 잡고 다시 일어섰다.`, "s");
  }
  if (bl >= 5) addLog(`🔗 두 사람을 잇는 인연의 장막이 펼쳐졌다.`, "s");
  addLog(`— ${b.floor + 1}층 · ${DUO_FLOORS[b.floor].name} —`, "s");
  addLog(`숨을 고르며 체력과 마나를 회복했다. ${DUO_FLOORS[b.floor].boss ? "미궁의 수호자" : "앞을 가로막는 것"}는 ${b.e.name} (LV ${b.e.level}).`, "s");
  b.turn = 1; b.ord = duoOrd(b); addLog("— 1턴 —", "s");
  b.phase = b.ord.find(k => duoFighter(k).hp > 0) || "host";
  return true;
}
function duoAdvance(){
  const b = battle;
  for (let g = 0; g < 12; g++){
    if (duoCheck()) return;
    if (!Array.isArray(b.ord) || b.ord.length !== 3) b.ord = DUO_ORDER.slice();
    let i = b.ord.indexOf(b.phase), next = null;
    for (let k = 0; k < 3; k++){
      i++;
      if (i >= 3){ i = 0; b.turn++;
        if (b.turn > DUO_FLOOR_TURNS){ b.over = true; b.result = false; addLog(`${DUO_FLOOR_TURNS}턴이 지나도록 길을 찾지 못했다… 미궁의 실이 희미해져 입구로 돌아왔다.`, "s"); return; }
        b.ord = duoOrd(b); addLog(`— ${b.turn}턴 —`, "s"); }
      if (duoFighter(b.ord[i]).hp > 0){ next = b.ord[i]; break; }
    }
    if (!next) { duoCheck(); return; }
    b.phase = next;
    if (duoTurnStart(duoFighter(next))) return;
  }
}
function duoAct(spId, target){
  const b = battle; if (!b || b.over || b.phase !== b.role || b.p.hp <= 0) return;
  const spDef = b.p.spells.find(x => x.id === spId);
  if (isSupport(spDef) && !target){
    if (spCost(b.p, spDef) > b.p.mp || (spDef.once && b.p.used && b.p.used[spDef.id]) || spCd(b.p, spDef)) return;
    b.supportPick = spId; render(); return; // 누구에게 쓸지 고른다
  }
  b.supportPick = null;
  const p = b.p, e = b.e; b.hitTarget = null;
  if (spId.startsWith("item:")){
    const id = spId.slice(5), it = ITEMS[id]; if (!it || itemCount(id) <= 0) return;
    me.items[id]--; addLog(`${p.name}이(가) ${it.name}을(를) 사용했다. ${it.use(p, e)}.`, "p");
  } else {
    const sp = spId === "potion" ? {id:"potion", name:"회복 물약"} : spId === "mpotion" ? {id:"mpotion", name:"마나 물약"} : p.spells.find(x => x.id === spId);
    if (!sp || spCost(p, sp) > p.mp || (sp.once && p.used && p.used[sp.id]) || spCd(p, sp)) return;
    if (spId === "potion"){ if (me.potions <= 0) return; me.potions--; }
    if (spId === "mpotion"){ if (!(me.manaPotions > 0)) return; me.manaPotions--; }
    supportTo = target === "ally" && b.ally.hp > 0 && isSupport(sp) ? b.ally : null;
    try { useSpell(p, e, sp); mastGain(p, sp); } finally { supportTo = null; }
    petAssist(p, e, sp);
  }
  duo.quitAsk = false;
  duoAdvance(); if (b.over) duoFinish(); render(); shakeHit(); save(); duoCommit(); duoSchedule();
}
function duoEnemyAct(){
  const b = battle; if (!b || b.over || b.phase !== "enemy") return;
  const alive = [b.p, b.ally].filter(f => f.hp > 0);
  if (alive.length){
    const t = Math.random() < .55 ? alive.slice().sort((x, y) => x.hp/x.mhp - y.hp/y.mhp)[0] : alive[Math.floor(Math.random() * alive.length)];
    b.hitTarget = null;
    useSpell(b.e, t, enemyChoice(b.e, t));
    if (b.hitTarget === "p" && t === b.ally) b.hitTarget = "a";
    if (t.hp <= 0 && (b.doc.st.bond || 1) >= 7 && !t.bondSaved){ t.hp = 1; t.bondSaved = true; addLog(`🔗 인연의 끈! ${t.name}이(가) 친구의 목소리를 듣고 체력 1로 버텼다.`, "s"); }
    if (t.hp <= 0) addLog(`${t.name}이(가) 쓰러졌다!`, "e");
  }
  duoAdvance(); if (b.over) duoFinish(); render(); shakeHit(); duoCommit(); duoSchedule();
}
function duoSkip(){
  const b = battle; if (!b || b.over || b.phase !== b.other || Date.now() - (b.seenAt || 0) < DUO_IDLE_MS) return;
  b.ally.guard = true; addLog(`${b.ally.name}의 대답이 없어, ${b.p.name}이(가) 대신 방어 결계를 펼쳐 주었다.`, "s");
  duoAdvance(); if (b.over) duoFinish(); render(); duoCommit(); duoSchedule();
}
// 쓰러진 사람은 친구의 탐험을 끝내지 않고 먼저 나갈 수 있다 (지금까지 돌파한 층만큼 보상)
function duoLeaveDown(){
  const b = battle; if (!b || b.kind !== "duo" || b.over || b.p.hp > 0) return;
  b.p.left = true; b.p.hp = 0;
  addLog(`${b.p.name}이(가) 먼저 미궁 밖으로 나갔다. ${b.ally.name}은(는) 혼자 탐험을 이어 간다.`, "s");
  if (b.ally.hp <= 0){ b.over = true; b.result = false; addLog("두 사람 모두 쓰러졌다… 미궁의 실이 끊어지고, 정신을 차려 보니 미궁 입구였다.", "s"); }
  const id = b.duoId;
  if (!b.over && b.phase === b.role) duoAdvance();   // 내 차례에 나가면 차례를 넘겨 준다
  const keepOver = b.over, keepRes = b.result; b.result = false;
  duoFinish(); b.over = keepOver; b.result = keepRes; duoCommit();
  const msg = b.reward;
  duoMarkDone(id); clearTimeout(duo.enemyTimer); battle = null; tab = "duo"; save(); render();
  toast(`먼저 나왔어요. ${String(msg || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
}
function duoQuit(){
  const b = battle; if (!b || b.over) return;
  b.over = true; b.result = false; duo.quitAsk = false;
  addLog(`${b.p.name}이(가) 탐험을 포기했다. 두 사람은 미궁 밖으로 돌아왔다.`, "s");
  duoFinish(); render(); duoCommit();
}
function bondRewardHtml(pid, pn, n){
  const up = bondAdd(pid, n), pr = bondProg(bondPts(pid));
  if (up){ pushLog(`${pn}와(과)의 인연이 깊어짐 · Lv ${up} ${bondName(up)}`); bump("bondUp"); }
  return `<div class="bondline">🔗 ${esc(pn)}와(과)의 인연도 +${n} · <b>Lv ${pr.lv} ${bondName(pr.lv)}</b> ${pr.max ? "(최고 단계)" : `<span class="muted num">${pr.cur}/${pr.need}</span>`}
    ${up ? `<div style="color:var(--brass);margin-top:2px">✨ 인연이 깊어졌어요! 이제 「${bondName(up)}」${BOND_PERKS.filter(x => x.lv === up).map(x => ` · ${x.text}`).join("")}</div>` : ""}</div>`;
}
function duoFinish(){
  const b = battle; me.duoPaid = me.duoPaid || [];
  if (me.duoPaid.includes(b.duoId)){ if (!b.reward) b.reward = "이 탐험의 보상은 이미 받았어요."; return; }
  me.duoPaid = [b.duoId, ...me.duoPaid].slice(0, 30);
  const L = b.doc.st.L, partnerId = b.role === "host" ? b.doc.guest : b.doc.host, pn = b.ally.name;
  if (b.result){
    {
      const bm = 1 + .05 * ((b.doc.st.bond || 1) - 1);
      const rw = { exp:Math.round((150 + L*50) * bm), gold:Math.round((100 + L*20) * bm), dust:3, pts:40 };
      giveRw(rw);
      const mats = rollMats(3, {moss:2, water:2, nectar:1}); addMats(mats);
      const extra = [matSummary(mats)];
      if (Math.random() < .3){ addItem("elixir", 1); extra.push("별빛 영약 1"); }
      if (Math.random() < .15){ addEgg("star"); extra.push("✨ 별빛 알"); }
      b.reward = `${rwText(rw)} · ${extra.join(" · ")}<div class="muted" style="font-size:13px;margin-top:4px">오늘 들어간 횟수 ${duoTodayN()} / ${DUO_DAILY}</div>`;
    }
    const bondHtml = bondRewardHtml(partnerId, pn, BOND_WIN); // 함께 돌파 횟수를 올리기 전에 (예전 기록을 인연도로 옮길 때 두 번 세지 않도록)
    bump("duoWin"); me.duoWith = me.duoWith || {}; me.duoWith[partnerId] = (me.duoWith[partnerId] || 0) + 1;
    b.reward += `<div style="font-size:13px;margin-top:4px;color:var(--brass)">${esc(pn)}와(과) 함께 돌파한 횟수 ${me.duoWith[partnerId]}번</div>` + bondHtml;
    { const fs = festGain(6); if (fs) b.reward += `<div style="font-size:13px;margin-top:4px">🌠 별똥별 조각 +${fs}</div>`; }
    { const lw = lnGain(3); if (lw) b.reward += `<div style="font-size:13px;margin-top:4px">✦ 별빛 심지 +${lw}</div>`; }
    pushLog(`${pn}와(과) 인연의 미궁 돌파`);
  } else {
    const exp = 20 + b.floor * (15 + L*6); gainExp(exp); levelCheck();
    b.reward = `${b.floor ? `${b.floor}층까지 돌파` : "1층을 넘지 못했어요"} · 경험치 ${exp}`;
    if (b.floor > 0) b.reward += bondRewardHtml(partnerId, pn, b.floor * BOND_FLOOR);
    { const fs = festGain(b.floor); if (fs) b.reward += `<div style="font-size:13px;margin-top:4px">🌠 별똥별 조각 +${fs}</div>`; }
    { const lw = lnGain(b.floor); if (lw) b.reward += `<div style="font-size:13px;margin-top:4px">✦ 별빛 심지 +${lw}</div>`; }
    pushLog(`${pn}와(과) 인연의 미궁 ${b.floor + 1}층에서 후퇴`);
  }
  save();
}

/* ---- 초대 ---- */
async function duoInvite(fid){
  if (!online.db || duo.busy) return;
  const why = duoBlock(); if (why){ toast(why); return; }
  if (duoOutgoing()){ toast("이미 보낸 초대가 있어요. 대답을 기다리거나 취소해 주세요."); tab = "duo"; render(); return; }
  const st = studentOf(fid);
  if (duoRunsOf(st) >= DUO_DAILY){ toast(`${st.name}님은 오늘 인연의 미궁을 다 다녀왔어요.`); return; }
  duo.busy = true; tab = "duo"; render();
  try {
    await online.db.collection("duos").add({ users:[online.uid, fid], host:online.uid, guest:fid, hostName:me.name, guestName:st.name,
      status:"invite", createdAt:Date.now(), seq:0, hostF:serFighter(makeFighter(me, true)) });
    toast(`${st.name}님에게 인연의 미궁 초대를 보냈어요.`);
  } catch(e){ console.warn(e); duo.sendErr = (e && e.code) || "error"; toast(`초대를 보내지 못했어요. (${duo.sendErr})`); }
  duo.busy = false; render();
}
/* 트랜잭션이 끝나지 않고 멈춰 버리는 환경이 있어요 (오프라인 캐시 + 여러 탭). 그러면 버튼이 '처리 중'에 갇혀 아무것도 안 됐다.
   safeTx(ref, fn): fn(현재 데이터 또는 null) → 바꿀 내용(없으면 null). 조건이 안 맞으면 code 붙은 오류를 throw.
   8초 안에 트랜잭션이 안 끝나면, 서버에서 다시 읽어 같은 판단으로 일반 저장을 한다. */
let txStuck = false;
const TX_RETRY = ["timeout", "unavailable", "deadline-exceeded", "aborted", "internal", "failed-precondition"];
async function safeTx(ref, fn){
  if (online.db.runTransaction && !txStuck){
    try {
      let out = null;
      await duoTimeout(online.db.runTransaction(async tx => { const sn = await tx.get(ref); out = fn(sn.exists ? sn.data() : null); if (out) tx.update(ref, out); }), 8000);
      return out;
    } catch(e){
      if (!e || !TX_RETRY.includes(e.code)) throw e;
      if (e.code === "timeout") txStuck = true;
      console.warn("트랜잭션이 끝나지 않아 일반 저장으로 바꿔요:", e.code);
    }
  }
  const sn = await duoTimeout(ref.get({ source:"server" }).catch(() => ref.get()), 8000);
  const out = fn(sn.exists ? sn.data() : null);
  if (out) await duoTimeout(ref.update(out), 10000);
  return out;
}
function duoTimeout(p, ms){ return Promise.race([p, new Promise((_, rej) => setTimeout(() => { const e = new Error("timeout"); e.code = "timeout"; rej(e); }, ms))]); }
async function duoAccept(id){
  const d = duo.list.find(x => x.id === id);
  if (!d){ toast("초대를 찾지 못했어요. 새로고침해 주세요."); return; }
  if (duo.busy && Date.now() - (duo.busyAt || 0) < 15000){ toast("처리하는 중이에요. 잠시만 기다려 주세요."); return; }
  const why = duoBlock(); if (why){ duo.acceptErr = why; toast(why); render(); return; }
  if (d.status !== "invite" || !duoFresh(d)){ duo.acceptErr = "초대 만료"; toast("초대가 만료됐어요. 친구에게 다시 초대해 달라고 해 주세요."); render(); return; }
  duo.busy = true; duo.busyAt = Date.now(); duo.acceptErr = ""; render();
  try {
    const st = duoInitState(d.hostF, serFighter(makeFighter(me, true)), duoBondLvFor(d.host));
    const ref = online.db.collection("duos").doc(id), data = { status:"active", st, seq:1, startedAt:Date.now() };
    let done = false;
    if (online.db.runTransaction){
      try {
        await duoTimeout(online.db.runTransaction(async tx => {
          const sn = await tx.get(ref);
          if (!sn.exists || sn.data().status !== "invite"){ const e = new Error("gone"); e.code = "gone"; throw e; }
          tx.update(ref, data);
        }), 10000);
        done = true;
      } catch(e){ if (e && e.code === "gone") throw e; console.warn("트랜잭션 실패, 일반 저장으로 다시 시도:", e); }
    }
    if (!done){
      const sn = await duoTimeout(ref.get(), 8000);
      if (!sn.exists || sn.data().status !== "invite"){ const e = new Error("gone"); e.code = "gone"; throw e; }
      await duoTimeout(ref.update(data), 10000);
    }
  } catch(e){
    console.warn(e); const code = (e && e.code) || (e && e.message) || "error"; duo.acceptErr = code;
    toast(code === "gone" ? "초대가 취소됐거나 이미 시작된 초대예요." : code === "permission-denied" ? "함께 가지 못했어요. (권한 오류 · Firestore 규칙의 duos 부분을 확인해 주세요)" : `함께 가지 못했어요. (${code})`);
  }
  duo.busy = false; render();
}
async function duoSetStatus(id, status){ try { await online.db.collection("duos").doc(id).update({ status }); } catch(e){ console.warn(e); } }
function duoClick(d){
  const a = d.duo;
  if (a === "invite"){ duoInvite(d.id); return; }
  if (a === "accept"){ duoAccept(d.id); return; }
  if (a === "decline"){ duoSetStatus(d.id, "declined"); return; }
  if (a === "cancel"){ duoSetStatus(d.id, "cancelled"); return; }
  if (a === "skip"){ duoSkip(); return; }
  if (a === "support"){ if (battle && battle.kind === "duo" && battle.supportPick) duoAct(battle.supportPick, d.to === "ally" ? "ally" : "self"); return; }
  if (a === "supportcancel"){ if (battle) battle.supportPick = null; render(); return; }
  if (a === "quitask"){ duo.quitAsk = true; render(); return; }
  if (a === "quitno"){ duo.quitAsk = false; render(); return; }
  if (a === "quit"){ duoQuit(); return; }
  if (a === "leavedown"){ duoLeaveDown(); return; }
  if (a === "leave"){
    if (!battle || battle.kind !== "duo") return;
    duoMarkDone(battle.duoId);
    battle = null; tab = "duo"; clearTimeout(duo.enemyTimer); save(); render(); return;
  }
}
// 쓰러진 사람의 차례에 멈춰 있으면 다음 사람에게 넘긴다 (쓰러진 쪽이 바로, 친구는 3초 뒤에)
function duoUnstick(){
  const b = battle; if (!b || b.kind !== "duo" || b.over || b.phase === "enemy") return false;
  const f = duoFighter(b.phase); if (!f || f.hp > 0) return false;
  if (b.phase !== b.role && Date.now() - (b.seenAt || 0) < 3000) return false;
  duoAdvance(); if (b.over) duoFinish(); render(); duoCommit(); duoSchedule(); return true;
}
function duoTick(){
  if (duoUnstick()) return;
  let expired = false;
  for (const d of duo.list) if (d.host === online.uid && d.status === "invite" && !duoFresh(d) && !duo.told.has("x" + d.id)){ duo.told.add("x" + d.id); duoSetStatus(d.id, "expired"); }
  document.querySelectorAll("[data-duo-left]").forEach(el => { const left = DUO_INVITE_MS - (Date.now() - Number(el.dataset.duoLeft)); if (left <= 0) expired = true; el.textContent = left > 0 ? fmtLeft(left) : "만료"; });
  const b = battle;
  if (b && b.kind === "duo" && !b.over && b.phase === b.other){
    const idle = Date.now() - (b.seenAt || 0), el = document.getElementById("duo-wait");
    if (el) el.textContent = duoWaitText(idle);
    if (idle >= DUO_IDLE_MS && !document.querySelector('[data-duo="skip"]')) render();
  } else if (expired && !battle) render();
}
function duoWaitText(ms){ return `${battle.ally.name}의 선택을 기다리는 중… ${Math.max(0, Math.floor(ms/1000))}초`; }

/* ---- 화면 ---- */
function duoBanner(){
  if (!me || battle) return "";
  const inc = duoIncoming(); if (!inc.length) return "";
  const d = inc[0];
  return `<div class="duobanner"><span>💌 <b>${esc(d.hostName)}</b>님이 <b>인연의 미궁</b>에 함께 가자고 해요 <span class="muted num" data-duo-left="${duoStart(d)}">${fmtLeft(DUO_INVITE_MS - (Date.now() - duoStart(d)))}</span></span>
    <span class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn mini primary" data-duo="accept" data-id="${d.id}">${duo.busy ? "들어가는 중…" : "함께 가기"}</button><button class="btn mini" data-duo="decline" data-id="${d.id}">다음에</button></span></div>`;
}
function duoDiagHtml(){
  const mine = duo.list.filter(d => d.guest === online.uid), sentL = duo.list.filter(d => d.host === online.uid);
  const st = d => `${esc(d.status || "?")}${d.status === "invite" ? (duoFresh(d) ? " · 유효" : " · 만료") : ""}`;
  return `<details class="biobox"><summary>초대가 안 올 때 확인하기</summary><div class="stack" style="gap:4px;font-size:12.5px;margin-top:6px">
    <div><span class="muted">게임 버전</span> · ${GAME_VERSION} <span class="muted">(두 사람 모두 같아야 해요)</span></div>
    <div><span class="muted">미궁 기록 연결</span> · ${duo.unsub ? (duo.err ? `<span style="color:var(--warn)">오류 ${esc(duo.err)}</span>` : `<span style="color:var(--ok)">정상</span>`) : "연결 안 됨"} · 불러온 기록 ${duo.list.length}개</div>
    <div><span class="muted">받은 초대</span> · ${mine.length ? mine.slice(0, 5).map(d => `${esc(d.hostName || "?")} (${st(d)})`).join(", ") : "없음"}</div>
    <div><span class="muted">보낸 초대</span> · ${sentL.length ? sentL.slice(0, 5).map(d => `${esc(d.guestName || "?")} (${st(d)})`).join(", ") : "없음"}${duo.sendErr ? ` · <span style="color:var(--warn)">마지막 전송 오류 ${esc(duo.sendErr)}</span>` : ""}</div>
    ${duo.acceptErr ? `<div><span class="muted">마지막 함께 가기 오류</span> · <span style="color:var(--warn)">${esc(duo.acceptErr)}</span></div>` : ""}
    <div class="muted">이 화면을 캡처해서 보내 주시면 원인을 찾기 쉬워요.</div>
  </div></details>`;
}
function duoView(){
  const inc = duoIncoming(), out = duoOutgoing(), n = duoTodayN();
  // 친구 초대 목록: 인연도가 높은 친구부터. 인연도가 같으면 접속 중인 친구가 먼저
  const fr = accepted().map(f => studentOf(otherOf(f))).sort((a, b) => bondPts(b.id) - bondPts(a.id) || (online.peers.has(b.id) ? 1 : 0) - (online.peers.has(a.id) ? 1 : 0));
  const left = d => fmtLeft(DUO_INVITE_MS - (Date.now() - duoStart(d)));
  return `<section class="stack">
    ${duo.err ? `<div class="notice" style="color:var(--warn)">${duo.err === "permission-denied" ? "인연의 미궁 정보를 읽을 권한이 없어요. 운영자에게 Firestore 규칙(duos)을 새 버전으로 바꿔 달라고 알려 주세요." : "인연의 미궁 정보를 불러오지 못했어요. 새로고침해 주세요."}</div>` : ""}
    <div class="panel stack duohero">
      <div class="label">학원 · 지하 미궁 가장 깊은 곳</div>
      <h2 class="ctitle" style="margin:0">인연의 미궁</h2>
      <p class="muted" style="margin:0;max-width:62ch">혼자서는 결코 열리지 않는 문이 있어요. 마음이 통하는 친구와 손을 맞잡아야만 들어갈 수 있는 미궁에서, 세 개의 층을 함께 돌파해 보세요.</p>
      <div class="duofloors">${DUO_FLOORS.map((f, i) => `<div><span class="num muted">${i + 1}층</span><b>${f.name}</b><span class="muted">${f.boss ? "미궁의 수호자" : "미궁의 마물"}</span></div>`).join("")}</div>
      <div class="muted" style="font-size:13px">한 번 들어갈 때 피로 +${DUO_FATIGUE} · 하루 ${DUO_DAILY}번까지 들어갈 수 있어요 · 오늘 들어간 횟수 <b class="num" style="color:var(--brass)">${n}</b> / ${DUO_DAILY}</div>
    </div>
    ${inc.length ? `<div class="panel stack"><span class="label">받은 초대</span><div class="flist">${inc.map(d => `<div class="fcard">
        <div>💌 <b>${esc(d.hostName)}</b>님이 함께 가자고 해요 <span class="muted num" style="font-size:12px" data-duo-left="${duoStart(d)}">${left(d)}</span></div>
        <div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn mini primary" data-duo="accept" data-id="${d.id}">${duo.busy ? "들어가는 중…" : "함께 가기"}</button><button class="btn mini" data-duo="decline" data-id="${d.id}">다음에</button></div></div>`).join("")}</div></div>` : ""}
    ${out ? `<div class="panel row" style="justify-content:space-between;align-items:center;gap:10px">
        <div><span class="label">초대 보냄</span><div style="margin-top:2px"><b>${esc(out.guestName)}</b>님의 대답을 기다리는 중… <span class="muted num" data-duo-left="${duoStart(out)}">${left(out)}</span></div></div>
        <button class="btn mini" data-duo="cancel" data-id="${out.id}">초대 취소</button></div>` : ""}
    <div class="panel stack"><span class="label">함께 갈 친구</span>
      ${fr.length ? `<div class="flist">${fr.map(st => { const on = online.peers.has(st.id), c = bondPts(st.id); return `<div class="fcard">${personLine(st)}
          <span class="row" style="gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">${c ? bondChip(st.id) : ""}<span class="chip ${on ? "on" : ""}" style="margin:0">${on ? "접속 중" : seenText(lastSeenOf(st))}</span>
          ${duoRunsOf(st) >= DUO_DAILY ? `<span class="muted" style="font-size:12px">오늘 다 다녀옴</span>` : ""}<button class="btn mini primary" data-duo="invite" data-id="${esc(st.id)}" ${out || duo.busy || n >= DUO_DAILY || duoRunsOf(st) >= DUO_DAILY ? "disabled" : ""}>초대</button></span></div>`; }).join("")}</div>
        <p class="muted" style="margin:0;font-size:12.5px">초대는 3분 동안 유효해요. 둘 다 접속해 있어야 함께 들어갈 수 있어요.</p>`
      : `<p class="muted" style="margin:0">아직 친구가 없어요. <button class="linkbtn" data-tab="friends">친구 찾으러 가기</button></p>`}
    </div>
    <div class="panel stack" style="font-size:13px"><span class="label">이렇게 진행돼요</span>
      <div>· 두 사람과 마물이 <b>민첩이 높은 순서</b>로 한 명씩 움직여요. 매 턴 시작할 때 순서를 다시 정해서, 둔화에 걸리면 뒤로 밀려요.</div>
      <div>· 마물은 둘 중 한 명을 노려요. 한 명이 쓰러져도 남은 사람이 그 층을 이기면 다음 층에서 다시 일어나요.</div>
      <div>· 층을 넘어갈 때마다 체력과 마나를 ${Math.round(DUO_HEAL*100)}%씩 회복해요.</div>
      <div>· 회복·방어·강화 같은 서포트 마법은 나와 팀원 중 누구에게 쓸지 고를 수 있어요.</div>
      <div>· 물약과 전투 물품은 각자 자기 가방에서 꺼내 써요.</div>
      <div>· 친구가 1분 넘게 대답이 없으면, 대신 방어 결계를 펼쳐 주고 차례를 넘길 수 있어요.</div>
    </div>
    <div class="panel stack" style="font-size:13px"><span class="label">🔗 인연도</span>
      <div class="muted">같은 친구와 미궁을 돌파하면 인연도 +${BOND_WIN}, 중간에 실패해도 넘은 층마다 +${BOND_FLOOR}씩 쌓여요. 인연이 깊어질수록 그 친구와 함께할 때 힘이 생겨요. 두 사람의 인연 레벨이 다르면 낮은 쪽이 적용돼요.</div>
      ${BOND_PERKS.map(x => `<div><b class="num" style="color:var(--brass)">Lv ${x.lv}</b> ${bondName(x.lv)} · <span class="muted">${x.text}</span></div>`).join("")}
    </div>
    ${duoDiagHtml()}
  </section>`;
}
function fxTags(f){
  return `${burnTag(f)}${f.fx.pure?`<span class="tag good">정화 ${f.fx.pure}</span>`:""}${f.fx.slow?`<span class="tag bad">둔화 ${f.fx.slow}</span>`:""}${f.fx.stun?`<span class="tag bad">속박</span>`:""}${f.fx.poison?`<span class="tag bad">중독 ${f.fx.poison}</span>`:""}${f.fx.empower?`<span class="tag good">축전 ${f.fx.empower}</span>`:""}${f.fx.barrier?`<span class="tag good">장막 ${f.fx.barrier}</span>`:""}${f.fx.twin?`<span class="tag good">쌍성 공명 ${Math.min(TWIN_TURNS, f.fx.twin)}</span>`:""}${f.fx.gale?`<span class="tag good">난기류</span>`:""}${f.fx.ember?`<span class="tag good">불꽃 외피 ${f.fx.ember}</span>`:""}${f.guard?`<span class="tag good">결계</span>`:""}`;
}
function duoCard(f, key, active, sub){
  const h = HOUSES[f.house], down = f.hp <= 0;
  return `<div class="fighter${active ? " active" : ""}${down ? " down" : ""}" data-f="${key}" style="border-top:2px solid ${h.color}">
    <div class="row" style="justify-content:space-between;align-items:baseline"><h3>${esc(f.name)}</h3><span class="lvl">${f.cls > 1 ? f.cls + "클래스 · " : ""}LV ${f.level}</span></div>
    <div style="font-size:12px" class="muted"><span class="sigil" style="--hc:${h.color}"></span>${sub}</div>
    <div class="bars"><span>HP</span><div class="gauge"><i style="width:${Math.max(0, f.hp)/f.mhp*100}%;background:var(--hp)"></i></div><span class="num">${Math.max(0, f.hp).toLocaleString()}/${f.mhp.toLocaleString()}</span>
      <span>MP</span><div class="gauge"><i style="width:${f.mp/f.mmp*100}%;background:var(--mp)"></i></div><span class="num">${f.mp}/${f.mmp}</span></div>
    <div class="tags">${down ? `<span class="tag bad">쓰러짐</span>` : ""}${fxTags(f)}</div></div>`;
}
function duoBattleView(){
  const b = battle, fl = DUO_FLOORS[b.floor], mine = !b.over && b.phase === b.role && b.p.hp > 0;
  const who = b.phase === "enemy" ? `${b.e.name}의 차례…` : b.phase === b.role ? "내 차례" : `${b.ally.name}의 차례…`;
  const idle = !b.over && b.phase === b.other ? Date.now() - (b.seenAt || 0) : 0;
  const p = b.p, dis = !mine;
  return `<section class="stack bview">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
      <span class="label">인연의 미궁 · ${b.floor + 1}/${DUO_FLOORS.length}층 ${esc(fl.name)} · ${b.turn}턴 · 🔗 인연 Lv ${b.doc && b.doc.st && b.doc.st.bond || 1}</span>
      ${b.over ? "" : `<span class="turnflag ${mine ? "mine" : ""}">${esc(who)}</span>`}</div>
    ${!b.over && b.ally.left ? `<div class="notice" style="font-size:13px">${esc(b.ally.name)}은(는) 먼저 미궁 밖으로 나갔어요. 혼자 끝까지 가 보세요! (한 층에 ${DUO_FLOOR_TURNS}턴까지)</div>` : ""}
    <div class="duobar">${DUO_FLOORS.map((f, i) => `<i class="${i < b.floor || (b.over && b.result) ? "ok" : i === b.floor ? "cur" : ""}" title="${i + 1}층 ${f.name}"></i>`).join("")}</div>
    <div class="arena duoarena">
      <div class="duoside">${duoCard(p, "p", !b.over && b.phase === b.role, `나 · ${HOUSES[p.house].name}${p.pet ? ` · ${PET_SP[p.pet.sp].icon} ${esc(p.pet.name)}` : ""}`)}
        ${duoCard(b.ally, "a", !b.over && b.phase === b.other, `함께하는 친구 · ${HOUSES[b.ally.house].name}${b.ally.pet ? ` · ${PET_SP[b.ally.pet.sp].icon} ${esc(b.ally.pet.name)}` : ""}`)}</div>
      ${duoCard(b.e, "e", !b.over && b.phase === "enemy", `${fl.boss ? "미궁의 수호자" : "미궁의 마물"} · ${HOUSES[b.e.house].name}`)}
    </div>
    <div class="log" aria-live="polite">${b.log.map(l => `<div class="${l.cls}">${esc(l.text)}</div>`).join("")}</div>
    ${b.over ? `<div class="panel stack" style="text-align:center">
        <h2 style="font-size:24px;color:${b.result ? "var(--brass)" : "var(--hp)"}">${b.result ? "인연의 미궁 돌파!" : "탐험 실패"}</h2>
        <div>${b.reward || ""}</div>${b.levelup ? `<div style="color:var(--brass)">${b.levelup}</div>` : ""}
        <button class="btn primary" data-duo="leave">돌아가기</button></div>`
    : b.supportPick && !dis && p.hp > 0 ? (() => { const sp = p.spells.find(x => x.id === b.supportPick), al = b.ally;
        return `<div class="stack" style="gap:8px"><div class="label">「${esc(sp ? sp.name : "")}」을(를) 누구에게 쓸까요?</div>
        <div class="actions">
          <button class="btn" data-duo="support" data-to="self"><span class="t">나에게 · ${esc(p.name)}</span><span class="d">체력 ${Math.max(0, Math.round(p.hp))}/${p.mhp} · 마나 ${Math.round(p.mp)}/${p.mmp}</span></button>
          <button class="btn" data-duo="support" data-to="ally" ${al.hp <= 0 ? "disabled" : ""}><span class="t">팀원에게 · ${esc(al.name)}</span><span class="d">${al.hp <= 0 ? "쓰러져 있어요" : `체력 ${Math.round(al.hp)}/${al.mhp} · 마나 ${Math.round(al.mp)}/${al.mmp}`}</span></button>
          <button class="btn" data-duo="supportcancel"><span class="t">취소</span><span class="d">다른 마법 고르기</span></button>
        </div></div>`; })()
    : `<div class="actions">${p.hp <= 0 ? `<div class="stack" style="grid-column:1/-1;gap:6px"><p class="muted" style="margin:0">쓰러져 있어요. ${esc(b.ally.name)}이(가) 이 층을 이기면 다음 층에서 다시 일어나요.</p>
        <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" data-duo="leavedown">먼저 미궁 나가기</button><span class="muted" style="font-size:12.5px">${esc(b.ally.name)}은(는) 혼자 계속 탐험해요. 나는 지금까지 돌파한 층만큼 보상을 받아요.</span></div></div>` : `${p.spells.map(x => `<button class="btn${x.once ? " ult" : ""}${mastLvOf(p, x) > 1 ? " mast" : ""}" data-mast="${mastLvOf(p, x) > 1 ? "★".repeat(mastLvOf(p, x) - 1) : ""}" data-spell="${x.id}" ${spCost(p, x) > p.mp || dis || (x.once && p.used && p.used[x.id]) || spCd(p, x) ? "disabled" : ""}>
        <span class="t">${x.once ? "✦ " : ""}${x.name}</span><span class="d">${x.once && p.used && p.used[x.id] ? "이번 전투에서 사용함" : spCd(p, x) ? `쿨타임 · ${spCd(p, x)}턴 뒤에 다시 쓸 수 있어요` : `${x.mp ? `마나 ${spCost(p, x)}` : "마나 0"}${x.pow ? ` · 위력 ${x.pow}${x.hits ? `×${x.hits}` : ""}` : ` · ${spShort(x)}`}`}</span>${spTags(x, p)}</button>`).join("")}
        <button class="btn" data-spell="potion" ${me.potions <= 0 || dis ? "disabled" : ""}><span class="t">회복 물약</span><span class="d">${me.potions}개 · 체력 40%</span></button>
        <button class="btn" data-spell="mpotion" ${!(me.manaPotions > 0) || dis ? "disabled" : ""}><span class="t">마나 물약</span><span class="d">${me.manaPotions || 0}개 · 마나 50%</span></button>
        ${Object.entries(ITEMS).filter(([id]) => itemCount(id) > 0).map(([id, it]) => `<button class="btn" data-spell="item:${id}" ${dis ? "disabled" : ""}><span class="t">${it.name}</span><span class="d">${itemCount(id)}개 · ${it.short}</span></button>`).join("")}`}
      </div>
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13px">
        <span class="muted" id="duo-wait">${b.phase === b.other ? duoWaitText(idle) : ""}</span>
        <span class="row" style="gap:6px;align-items:center">${idle >= DUO_IDLE_MS ? `<button class="btn mini" data-duo="skip">대신 방어하고 넘기기</button>` : ""}
          ${duo.quitAsk ? `<span class="muted">정말 포기할까요? 둘 다 미궁 밖으로 나가요.</span><button class="btn mini" data-duo="quitno">아니요</button><button class="btn mini" data-duo="quit">포기</button>`
            : `<button class="linkbtn" data-duo="quitask" style="font-size:12px">탐험 포기</button>`}</span></div>`}
  </section>`;
}
