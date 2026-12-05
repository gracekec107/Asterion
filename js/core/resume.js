/* ============ 진행 중인 전투·이벤트 저장 ============ */
// 새로고침하거나 다른 기기에서 열어도 전투와 '뜻밖의 일'이 이어지도록 저장한다.
function allSpells(){ return [...COMMON, ...Object.values(SPELLS).flat()]; }
function serBattle(){
  if (!battle || battle.kind === "duo" || battle.kind === "rparty") return null;
  return JSON.parse(JSON.stringify(battle, (k, v) => k === "spells" && Array.isArray(v) ? v.map(x => x && x.id) : v));
}
function deserBattle(b){
  if (!b || !b.p || !b.e) return null;
  const pool = allSpells();
  for (const f of [b.p, b.e]) f.spells = (f.spells || []).map(id => pool.find(x => x.id === id)).filter(Boolean);
  b.p.fx = b.p.fx || {}; b.e.fx = b.e.fx || {}; b.log = b.log || [];
  return b;
}
function serPending(){
  if (!pendingEvent && !pendingBattle) return null;
  let pe = null;
  if (pendingEvent){
    pe = { ...pendingEvent };
    if (pe.ev && pe.ev.choices) pe.ev = { evTitle:pe.ev.title };
    if (pe.next) pe.next = { evTitle:pe.next.title };
  }
  return JSON.parse(JSON.stringify({ pe, pb:pendingBattle || null }));
}
function deserPending(x){
  if (!x) return;
  const fix = e => e && e.evTitle ? EVENTS.find(v => v.title === e.evTitle) || null : e;
  if (x.pe){ const pe = x.pe; pe.ev = fix(pe.ev); pe.next = fix(pe.next); if (pe.ev) pendingEvent = pe; }
  pendingBattle = x.pb || null;
}
function sessKey(){ return "asterion-session:" + (online.uid || "local"); }
function persistLocal(){
  if (!me || !online.uid || sess.lost) return;
  try { localStorage.setItem(sessKey(), JSON.stringify({ at:Date.now(), b:serBattle(), p:serPending() })); } catch(e){}
}
function packSession(){ me.sess = { at:Date.now(), b:serBattle(), p:serPending() }; }
function restoreSession(){
  if (!me) return;
  let local = null; try { local = JSON.parse(localStorage.getItem(sessKey())); } catch(e){}
  const remote = me.sess || null;
  const src = local && (!remote || (local.at || 0) >= (remote.at || 0)) ? local : remote;
  battle = null; pendingEvent = null; pendingBattle = null;
  if (!src) return;
  try {
    battle = deserBattle(src.b);
    deserPending(src.p);
  } catch(e){ console.warn("진행 중이던 전투를 불러오지 못했어요:", e); battle = null; pendingEvent = null; pendingBattle = null; }
  if (battle && !battle.over){
    const wait = 400;
    if (battle.pending) setTimeout(() => { if (battle && !battle.over && battle.pending) startTurn(battle.pending); }, wait);
    else if (battle.phase === "enemy") setTimeout(() => { if (battle && !battle.over) enemyAct(); }, wait);
    else if (battle.phase !== "player") battle.phase = "player";
    setTimeout(() => toast("진행 중이던 전투를 이어서 할게요."), 200);
  }
}
