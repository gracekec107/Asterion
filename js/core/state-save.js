/* ============ 상태 & 저장 ============ */
let me = null;          // 내 학생
let tab = "room";
let online = { db:null, uid:null, room:null, ready:false, peers:new Set(), roster:[], friends:[] };
let friendsUnsub = null;
let battle = null;
let draft = null;       // 학생 만들기 중

const LS_BASE = "asterion-student-v1";
function lsKey(){ return online.uid ? LS_BASE + ":" + online.uid : LS_BASE; }
let LS_KEY = LS_BASE;
function lsGet(){ try { return JSON.parse(localStorage.getItem(lsKey())); } catch(e){ return null; } }
function lsSet(v){ try { if (v){ v._localAt = Date.now(); v._base = srvRev; } localStorage.setItem(lsKey(), JSON.stringify(v)); } catch(e){} }

// 저장 묶기: 이 기기(localStorage)에는 바로 저장하고, 서버에는 몇 초 모았다가 한 번에 저장한다.
// 전투 중에는 30초마다, 창을 내리거나 닫을 때는 바로 서버에 저장한다.
let saving = false, saveAgain = false, saveTimer = null, saveFirstAt = 0, saveSeq = 0, saveStat = { at:0, err:"" };
const SAVE_DELAY = 2500, SAVE_MAXWAIT = 10000, SAVE_BATTLE = 30000;
// 바뀐 칸만 올리기: 서버에 마지막으로 올라간 모습을 칸별로 기억해 두고, 달라진 칸만 update로 보낸다.
// (프로필 사진처럼 큰 칸을 매번 다시 올리지 않아서 모바일에서 훨씬 빨라진다)
let srvSnap = null, saveHold = false, loadedAt = 0;
// 저장 번호(rev): 서버에 저장할 때마다 1씩 오른다. 규칙이 "지금 서버 번호보다 큰 번호"만 받아 주므로,
// 다른 기기에서 이미 더 새로 저장했는데 오래된 화면(오래된 번호)이 저장하려 하면 서버가 거절한다 → 그때는 서버의 최신본을 받아 온다.
let srvRev = 0;
// 저장 실패 시 다시 시도: 5초 → 10초 → 20초 → 40초 → 이후 60초마다 (서버 사용량 초과는 5분마다).
// 인터넷이 다시 연결되거나 창으로 돌아오면 바로 다시 시도한다. 그동안 진행은 이 기기에 남아 있다.
// 응답만 못 받고 실제로는 저장된 경우를 대비해, 다시 보낼 때는 지난번에 보낸 번호보다 큰 번호를 쓴다.
let saveTryRev = 0, saveFails = 0, saveRetryTimer = null, saveFailToast = false;
const SAVE_RETRY = [5000, 10000, 20000, 40000, 60000], SAVE_HARD = new Set(["permission-denied", "invalid-argument", "failed-precondition", "unauthenticated"]);
function saveRetryLater(code){
  clearTimeout(saveRetryTimer);
  if (SAVE_HARD.has(code) && saveFails > 3) return;   // 규칙·권한 문제는 몇 번만 다시 해 보고 멈춘다 (운영자 확인 필요)
  const wait = code === "resource-exhausted" ? 300000 : SAVE_RETRY[Math.min(saveFails - 1, SAVE_RETRY.length - 1)];
  saveStat.retryAt = Date.now() + wait;
  saveRetryTimer = setTimeout(() => { saveRetryTimer = null; if (me && me._dirty) flushSave(); }, wait);
}
function saveRetryNow(){ if (saveFails && me && me._dirty && !saving){ clearTimeout(saveRetryTimer); saveRetryTimer = null; flushSave(); } }
window.addEventListener("online", saveRetryNow);
document.addEventListener("visibilitychange", () => { if (!document.hidden) saveRetryNow(); });
const SNAP_SKIP = new Set(["updatedAt", "lastSeen", "_dirty", "_localAt", "_base", "rev"]);
function revOf(d){ return Math.max(0, Math.round(Number(d && d.rev) || 0)); }
// 서버의 최신본으로 바꿔 끼운다 (이 화면에서 아직 못 올린 진행은 버린다)
function adoptServer(d, msg){
  srvSnap = snapOf(d); srvRev = revOf(d); saveTryRev = srvRev; loadedAt = d.updatedAt || 0;
  me = d; delete me.updatedAt; delete me.lastSeen; delete me.rev; delete me._base; delete me._dirty;
  if (me.trait) me.trait = fixTrait(me.trait); migrateTime(); lsSet(me); restoreSession();
  if (battle && !(battle.kind === "duo" || battle.kind === "rparty")) battle = null;
  if (msg) toast(msg); render();
}
function snapOf(d){ const o = {}; for (const k in d) if (!SNAP_SKIP.has(k)) o[k] = JSON.stringify(d[k]); return o; }
async function save(){
  if (!me || sess.lost) return; // 다른 곳에서 접속해 멈춘 창은 저장하지 않는다
  checkTitles();
  checkQuests();
  checkTut();
  packSession();
  saveSeq++; me._dirty = true;
  lsSet(me);
  if (!online.db || !online.uid) return;
  const now = Date.now(); if (!saveFirstAt) saveFirstAt = now;
  const fighting = battle && !battle.over && battle.kind !== "duo";
  const wait = fighting ? SAVE_BATTLE : Math.min(SAVE_DELAY, Math.max(0, saveFirstAt + SAVE_MAXWAIT - now));
  clearTimeout(saveTimer); saveTimer = setTimeout(flushSave, wait);
}
async function flushSave(){
  clearTimeout(saveTimer); saveTimer = null; saveFirstAt = 0;
  if (!me || sess.lost || !online.db || !online.uid) return;
  if (saveHold){ clearTimeout(saveTimer); saveTimer = setTimeout(flushSave, 1000); return; }   // 접속 확인이 끝나면 저장
  if (saving){ saveAgain = true; return; }
  saving = true; const seq = saveSeq;
  try {
    if (typeof wardFix === "function") wardFix(me);   // 결계 퍼즐 예전 판: 배열 안의 배열은 저장되지 않는다
    const data = clone(me); delete data._dirty; delete data._localAt; delete data._base; delete data.rev;
    const ref = online.db.doc("students/" + online.uid), cur = snapOf(data), now = Date.now(), rev = Math.max(srvRev, saveTryRev) + 1;
    saveTryRev = rev;
    let sent = false;
    if (srvSnap){
      const up = {}, F = firebase.firestore.FieldValue; let n = 0;
      for (const k in cur) if (cur[k] !== srvSnap[k]){ up[k] = data[k]; n++; }
      for (const k in srvSnap) if (!(k in cur) && F && F.delete){ up[k] = F.delete(); n++; }
      up.updatedAt = now; up.lastSeen = now; up.rev = rev;
      try { await ref.update(up); sent = true; }
      catch(e){ if (!e || e.code !== "not-found") throw e; }   // 문서가 없으면 아래에서 통째로 저장
    }
    if (!sent) await ref.set({ ...data, updatedAt:now, lastSeen:now, rev });
    srvSnap = cur; srvRev = rev;
    if (seq === saveSeq && me){ me._dirty = false; lsSet(me); }
    saveStat = { at:Date.now(), err:"" };
    if (saveFails){ clearTimeout(saveRetryTimer); saveRetryTimer = null; if (saveFailToast) toast("✅ 다시 연결돼서 진행을 학원 서버에 저장했어요."); }
    saveFails = 0; saveFailToast = false;
    pushRoster(); if (typeof pushStatus === "function") pushStatus();
  } catch(e){
    saveFails++;
    saveStat = { at:saveStat.at, err:(e && (e.code || e.message)) || "오류", errAt:Date.now(), fails:saveFails };
    console.warn("저장 실패:", e);
    let stale = false;
    if (e && e.code === "permission-denied"){
      // 거절된 까닭이 "서버에 더 새 저장본이 있어서"인지 확인하고, 그렇다면 최신본을 받아 온다
      try { const fr = await online.db.doc("students/" + online.uid).get({ source:"server" });
        if (fr && fr.exists && revOf(fr.data()) > Math.max(srvRev, saveTryRev)){ stale = true; saveFails = 0; saveFailToast = false;
          adoptServer(clone(fr.data()), "다른 기기(또는 다른 창)에서 저장한 더 새로운 진행이 있어서 그걸로 바꿨어요."); saveStat = { at:Date.now(), err:"" }; } } catch(e2){}
    }
    if (!stale){
      const code = e && e.code;
      if (SAVE_HARD.has(code) && saveFails > 3){ toast(`학원 서버에 저장하지 못했어요. (${code}) 진행은 이 기기에 남아 있어요. 운영자에게 알려 주세요.`); }
      else if (saveFails === 2 && !saveFailToast && code !== "resource-exhausted"){ saveFailToast = true; toast("⚠️ 학원 서버에 저장하지 못해서 다시 시도하고 있어요. 진행은 이 기기에 남아 있으니 창을 닫지 말아 주세요."); }
      saveRetryLater(code);
    }
    if (e && e.code === "resource-exhausted") quotaHit();
  } finally {
    saving = false;
    if (saveAgain){ saveAgain = false; flushSave(); }
  }
}
window.addEventListener("pagehide", () => { if (me && me._dirty) flushSave(); });
window.addEventListener("beforeunload", ev => { if (me && me._dirty && saveFails){ ev.preventDefault(); ev.returnValue = ""; } });   // 저장이 계속 실패하는 중에 닫으려 하면 한 번 묻는다
// 서버 하루 사용량(무료 한도)을 다 쓰면 알려 준다. 진행은 이 기기에 남아 있다가 한도가 풀리면 다시 올라간다.
let quotaShown = false;
function quotaHit(){
  if (quotaShown) return; quotaShown = true;
  let bar = document.getElementById("quotabar");
  if (!bar){ bar = document.createElement("div"); bar.id = "quotabar"; bar.className = "quotabar"; document.body.appendChild(bar); }
  bar.innerHTML = `<b>학원 서버가 오늘 쓸 수 있는 양을 다 썼어요.</b> 지금은 저장·장터·채팅이 잘 안 될 수 있어요. 진행은 이 기기에 저장되어 있다가, 한도가 풀리면(한국 시간 오후 4~5시쯤) 다시 접속할 때 서버에 올라가요. <button class="linkbtn" id="quota-x">닫기</button>`;
}
document.addEventListener("click", ev => { if (ev.target.id === "quota-x"){ const b = document.getElementById("quotabar"); if (b) b.remove(); } });

/* ---- 1. 학생 명부: 가벼운 요약 문서 (roster/{uid}) ---- */
// 남에게 보이는 정보만 담고, 바뀌었을 때만 최대 30초에 한 번 저장한다.
const rosterSync = { last:"", at:0, timer:null, seenAt:0 };
function summaryFrom(src){
  const pets = Array.isArray(src.pets) ? src.pets : [], pet = pets.find(x => x && x.id === src.petActive && !x.trip) || null;
  const seasons = {}; for (const k of [curSeason(), prevSeason()]) if (src.seasons && typeof src.seasons[k] === "number") seasons[k] = src.seasons[k];
  const bond = {}; const bm = bondMap(src); for (const k in bm) if (bm[k] > 0) bond[k] = bm[k];
  return { v:1, name:String(src.name || "").slice(0, 24), house:src.house || null, level:src.level || 1, exp:src.exp || 0, cls:Math.min(8, Math.max(1, Number(src.cls) || 1)),
    trait:src.trait || null, photo:src.thumb || null, title:typeof src.title === "string" ? src.title : null,
    pet:pet ? { id:pet.id, sp:pet.sp, name:String(pet.name || "").slice(0, 12), lv:pet.lv || 1 } : null,
    bio:typeof src.bio === "string" ? src.bio.slice(0, BIO_MAX) : "", relations:Array.isArray(src.relations) ? src.relations.slice(0, REL_MAX) : [],
    seasons, awaken:awkOf(src), bond, duoRuns:src.duoRuns || null,
    club:src.club && src.club.id ? { id:String(src.club.id), name:String(src.club.name || "").slice(0, CLUB_NAME_MAX), emblem:String(src.club.emblem || "").slice(0, 4) } : null };
}
function pushRoster(force){
  if (!online.db || !online.uid || !me || sess.lost || !me.house) return;
  // 경험치는 활동·수업·전투마다 바뀌어서, 그것만으로 다시 저장하면 접속한 모든 학생이 그때마다 명부를 다시 읽게 된다.
  // 그래서 '바뀌었는지' 비교에서는 경험치를 빼고, 다른 것이 바뀌거나 30분이 지나 다시 저장할 때 함께 올린다.
  // 칭호·관계·소개는 프로필을 열 때 학생 문서에서 새로 읽으니, 그것만 바뀐 것으로는 명부를 다시 쓰지 않는다 (다른 것을 쓸 때 함께 올라간다)
  const sum = summaryFrom(me), { exp:_e, title:_t, relations:_r, bio:_b, ...cmp } = sum, key = JSON.stringify(cmp), now = Date.now();
  const stale = now - rosterSync.seenAt > 30*60000; // 30분마다 한 번은 접속 시간과 경험치도 새로 남긴다
  if (key === rosterSync.last && !stale) return;
  const wait = 30000 - (now - rosterSync.at);
  if (!force && wait > 0){ if (!rosterSync.timer) rosterSync.timer = setTimeout(() => { rosterSync.timer = null; pushRoster(true); }, wait); return; }
  clearTimeout(rosterSync.timer); rosterSync.timer = null;
  rosterSync.at = now; rosterSync.last = key; rosterSync.seenAt = now;
  online.db.doc("roster/" + online.uid).set({ ...sum, lastSeen:now }).catch(e => { rosterSync.last = ""; console.warn("명부를 저장하지 못했어요:", e && e.code); });
}
// 운영자: 아직 명부 문서가 없는 학생들의 요약을 한 번에 만든다 (새 버전으로 바꾼 뒤 한 번)
async function backfillRoster(manual){
  if (!online.db || !notice.admin) return;
  try {
    const have = new Set((online.roster || []).map(r => r.id));
    const qs = await online.db.collection("students").limit(500).get();
    let n = 0;
    for (const d of qs.docs){ const x = d.exists ? d.data() : null; if (!x || !x.house) continue;
      const cur = (online.roster || []).find(r => r.id === d.id);
      // 명부에 큰 사진이 들어 있던 예전 문서도 썸네일로 바꿔 준다
      const heavy = cur && typeof cur.photo === "string" && cur.photo.length > 12000;
      if (have.has(d.id) && !manual && !heavy) continue;
      const sum = summaryFrom(x); if (!x.thumb && x.photo) sum.photo = await makeThumb(x.photo);
      await online.db.doc("roster/" + d.id).set({ ...sum, lastSeen:x.lastSeen || x.updatedAt || 0 }); n++; }
    try { localStorage.setItem("asterion-roster-backfill-v2", String(Date.now())); } catch(e){}
    if (manual) toast(`명부를 다시 만들었어요. (${n}명)`); else if (n) console.info(`명부 요약 ${n}개를 만들었어요.`);
  } catch(e){ console.warn("명부를 다시 만들지 못했어요:", e && e.code); if (manual) toast(`명부를 다시 만들지 못했어요. (${(e && e.code) || "오류"})`); }
}
// 다른 학생의 자세한 정보(능력치 등)는 프로필을 열 때만 읽는다
const fullCache = {};
function loadFull(id){
  const c = fullCache[id]; if (!online.db || (c && (c.loading || Date.now() - c.at < 5*60000))) return;
  fullCache[id] = { ...(c || {}), loading:true, at:Date.now() };
  online.db.doc("students/" + id).get().then(sn => { fullCache[id] = { data:sn && sn.exists ? sn.data() : null, at:Date.now(), loading:false }; renderProfile(); })
    .catch(() => { fullCache[id] = { data:null, at:Date.now(), loading:false }; });
}
