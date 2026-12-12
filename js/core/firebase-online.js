/* ============ 온라인 연결 (Firebase) ============ */
/* 접속 표시: Realtime Database의 status/{uid} (끊기면 서버가 자동으로 offline 처리)
   지금 하는 활동도 status/{uid}/task에 실시간으로 둔다 (Firestore 명부에는 넣지 않는다 → 활동이 바뀔 때마다 명부를 다시 쓰지 않는다) */
const presence = { on:{}, at:{}, task:{}, ref:null, unsubs:[], ok:false, myTask:undefined };
function refreshPeers(){
  online.peers = new Set(Object.keys(presence.on).filter(id => presence.on[id]));
  if (online.uid && me) online.peers.add(online.uid);
}
function lastSeenOf(st){ return Math.max(presence.at[st.id] || 0, st.lastSeen || 0); }
function startPresence(uid){
  stopPresence();
  if (!firebase.database || !FIREBASE_CONFIG.databaseURL) return;
  try {
    const rtdb = firebase.database(), ts = firebase.database.ServerValue.TIMESTAMP;
    const mine = rtdb.ref("status/" + uid), conn = rtdb.ref(".info/connected");
    presence.ref = mine;
    const onConn = snap => {
      if (snap.val() !== true) return;
      mine.onDisconnect().update({ state:"offline", at:ts }).then(() => sess.lost ? null : mine.update({ state:"online", at:ts })).then(() => { presence.ok = true; }).catch(err => console.warn("접속 표시를 저장하지 못했어요:", err && err.code));
    };
    conn.on("value", onConn); presence.unsubs.push(() => conn.off("value", onConn));
    const all = rtdb.ref("status");
    const put = snap => { const v = snap.val() || {}; presence.on[snap.key] = v.state === "online"; presence.at[snap.key] = Number(v.at) || 0; presence.task[snap.key] = v.task && v.task.id ? v.task : null; refreshPeers(); renderMeta(); if (["roster","friends","chat"].includes(tab) && !battle) render(); };
    const del = snap => { delete presence.on[snap.key]; delete presence.task[snap.key]; refreshPeers(); renderMeta(); };
    all.on("child_added", put); all.on("child_changed", put); all.on("child_removed", del);
    presence.unsubs.push(() => { all.off("child_added", put); all.off("child_changed", put); all.off("child_removed", del); });
  } catch(e){ console.warn("Realtime Database에 연결하지 못했어요:", e && e.message); }
}
// 내 활동을 status/{uid}/task에 올린다 (바뀌었을 때만 · Realtime Database가 없으면 아무것도 안 함)
function pushStatus(){
  if (!presence.ref || !me || sess.lost) return;
  const t = me.task && me.task.id ? { id:me.task.id, place:me.task.place || null, start:me.task.start || 0, end:me.task.end || 0 } : null, key = JSON.stringify(t);
  if (key === presence.myTask) return; presence.myTask = key;
  presence.ref.update({ task:t }).catch(e => { presence.myTask = undefined; console.warn("활동 표시를 저장하지 못했어요:", e && e.message); });
}
function stopPresence(goOffline){
  if (goOffline && presence.ref){ try { presence.ref.update({ state:"offline", at:firebase.database.ServerValue.TIMESTAMP }); } catch(e){} }
  presence.unsubs.forEach(u => { try { u(); } catch(e){} });
  Object.assign(presence, { on:{}, at:{}, task:{}, ref:null, unsubs:[], ok:false, myTask:undefined });
}

/* 한 계정은 한 곳에서만: 가장 나중에 들어온 창만 저장하고, 예전 창은 멈춘다.
   Realtime Database의 status/{uid}/sid에 지금 창의 표식을 적어 둔다. */
const sess = { sid: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), lost:false, off:null };
// 이 기기에서 직전에 쓰던 접속 표시: 새로고침이면 '다른 곳에서 접속 중'으로 보고 기다리지 않는다
const SID_KEY = "asterion-last-sid";
let lastSidHere = ""; try { lastSidHere = localStorage.getItem(SID_KEY) || ""; localStorage.setItem(SID_KEY, sess.sid); } catch(e){}
async function claimSession(uid){
  if (!firebase.database || !FIREBASE_CONFIG.databaseURL) return false;
  try {
    const ref = firebase.database().ref("status/" + uid), ts = firebase.database.ServerValue.TIMESTAMP;
    const prev = await Promise.race([ref.once("value").then(sn => sn.val()), new Promise(r => setTimeout(() => r(null), 3000))]);
    // 쓰기는 서버 응답을 기다리지 않는다 (이 창에는 바로 반영되고, 서버에는 뒤따라 올라간다)
    ref.update({ sid:sess.sid, sidAt:ts, state:"online", at:ts }).catch(e => console.warn("접속 표시를 남기지 못했어요:", e && e.message));
    const sidRef = ref.child("sid");
    const onSid = sn => { const v = sn.val(); if (v && v !== sess.sid) loseSession(); };
    sidRef.on("value", onSid); sess.off = () => sidRef.off("value", onSid);
    // 방금까지 다른 창이 켜져 있었다면, 그 창이 마지막 저장을 끝낼 시간을 잠깐 준다
    return !!(prev && prev.sid && prev.sid !== sess.sid && prev.sid !== lastSidHere && prev.state === "online");
  } catch(e){ console.warn("접속 확인을 하지 못했어요:", e && e.message); return false; }
}
function releaseSession(){ if (sess.off){ try { sess.off(); } catch(e){} sess.off = null; } }
function loseSession(){
  if (sess.lost) return;
  // 새 창이 불러오기 전에, 이 창에 아직 서버로 안 간 진행을 마지막으로 한 번 올린다
  try { if (me && me._dirty) flushSave(); } catch(e){}
  sess.lost = true; releaseSession();
  // 이 창이 닫혀도 새 창의 '접속 중' 표시를 지우지 않도록 끊김 예약을 취소한다
  try { if (presence.ref) presence.ref.onDisconnect().cancel(); } catch(e){}
  try { stopPresence(false); } catch(e){}
  try { if (duo && duo.enemyTimer) clearTimeout(duo.enemyTimer); } catch(e){}
  let box = document.getElementById("sesslost");
  if (!box){ box = document.createElement("div"); box.id = "sesslost"; box.className = "pmodal"; document.body.appendChild(box); }
  box.innerHTML = `<div class="pcard panel stack" role="alertdialog" aria-modal="true" style="max-width:440px;text-align:center">
    <div class="label">학원 서버</div>
    <h2 class="ctitle" style="margin:0">다른 곳에서 접속했어요</h2>
    <p class="muted" style="margin:0">같은 계정으로 다른 기기나 다른 창에서 아스테리온에 들어왔어요. 진행이 서로 덮어써지지 않도록 <b style="color:var(--vellum)">이 창은 멈췄고, 여기서는 더 이상 저장되지 않아요.</b></p>
    <p class="muted" style="margin:0;font-size:13px">이 창에서 계속하려면 아래 버튼을 눌러 주세요. 최신 진행을 다시 불러오고, 대신 다른 쪽 창이 멈춰요.</p>
    <div class="row" style="justify-content:center"><button class="btn primary" id="sess-retake">이 창에서 계속하기</button></div>
  </div>`;
  document.body.classList.add("pmodal-open");
}
document.addEventListener("click", ev => { if (ev.target.id === "sess-retake") location.reload(); });
const FB_ON = !!(window.firebase && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
let authUser = null, authReady = !FB_ON, rosterOn = false, rosterUnsub = null, beatOn = false;
let login = { mode:"login", error:"", busy:false, info:"" };
// 학생 명부: 실시간으로 계속 받지 않고, 「학생 명부」 탭을 열 때만 한 번 받아 온다.
// 3분 안에 다시 열면 받아 둔 것을 그대로 쓰고, 「새로 보기」로 바로 다시 받을 수 있다.
// 명부에 없는 학생의 이름·탑은 needStudent가 필요할 때 한 명씩 읽는다 (채팅·친구·선물 등).
const ROSTER_TTL = 3 * 60000;
let rosterAt = 0, rosterBusy = false, rosterDb = null;
function startRoster(db){ rosterDb = db; rosterOn = true; if (tab === "roster") rosterLoad(); }
let rosterP = null;
function rosterLoad(force){
  const db = rosterDb || online.db; if (!db) return Promise.resolve();
  if (rosterBusy) return rosterP || Promise.resolve();
  if (!force && rosterAt && Date.now() - rosterAt < ROSTER_TTL) return Promise.resolve();
  rosterBusy = true;
  const q = rosterFallback ? db.collection("students").orderBy("level","desc").limit(200) : db.collection("roster").orderBy("level","desc").limit(300);
  return rosterP = q.get().then(qs => {
    rosterBusy = false; rosterAt = Date.now();
    online.roster = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    refreshPeers();
    if (tab === "roster" || tab === "contest" || tab === "friends" || tab === "chat" || tab === "profile") render(); else { renderMeta(); renderTabs(); }
    if (!rosterLoaded){ rosterLoaded = true; setTimeout(maybeBackfill, 2000); }
  }).catch(err => {
    rosterBusy = false; console.warn("명부를 불러오지 못했어요:", err && err.code);
    // 명부 규칙이 아직 없어서 읽지 못하면, 예전 방식(학생 문서)으로 한 번 더
    if (err && err.code === "permission-denied" && !rosterFallback){ rosterFallback = true; console.warn("명부(roster)를 읽지 못해 예전 방식으로 불러와요. Firestore 규칙에 roster 부분을 넣어 주세요."); return rosterLoad(true); }
  });
}
// 학생 전체가 꼭 필요한 일(레이드·축제 목표 정하기)은 명부를 먼저 받아 온 뒤에
function rosterReady(){ return rosterAt ? Promise.resolve() : rosterLoad(); }
let rosterLoaded = false, backfillTried = false;
function maybeBackfill(){
  if (backfillTried || !rosterLoaded || !notice.admin) return;
  let last = 0; try { last = Number(localStorage.getItem("asterion-roster-backfill-v2")) || 0; } catch(e){}
  backfillTried = true; if (Date.now() - last > 7*86400000) backfillRoster(false);
}
// 명부(roster)에 아직 없는 학생은 학생 문서를 한 번만 읽어서 채운다 (친구·채팅·선물 등에 필요할 때)
const rosterExtra = {}, rosterGone = new Set(), rosterPending = new Set();
let rosterFallback = false, extraTimer = null;
function needStudent(id){
  if (!id || !online.db || id === online.uid || rosterExtra[id] || rosterGone.has(id) || rosterPending.has(id)) return;
  if ((online.roster || []).some(r => r.id === id)) return;
  rosterPending.add(id);
  online.db.doc("students/" + id).get().then(sn => {
    rosterPending.delete(id);
    if (sn && sn.exists && sn.data() && sn.data().house) rosterExtra[id] = { id, ...summaryFrom(sn.data()), lastSeen:sn.data().lastSeen || 0 };
    else rosterGone.add(id);
    clearTimeout(extraTimer); extraTimer = setTimeout(() => { refreshPeers(); if (!battle && !imeComposing) render(); else renderTabs(); }, 150);
  }).catch(() => { rosterPending.delete(id); });
}
function stopRoster(){ if (rosterUnsub){ try { rosterUnsub(); } catch(e){} } rosterUnsub = null; rosterOn = false; rosterFallback = false; rosterAt = 0; }
function startBeat(){
  if (beatOn) return; beatOn = true;
  setInterval(() => { refreshPeers(); renderMeta(); }, 60000);
}
// 서버 시각 보정: 기기 시계가 틀려도 채팅 순서가 뒤섞이지 않도록 Firebase 서버와의 시차를 받아 둔다
let srvSkew = 0;
function srvNow(){ return Date.now() + srvSkew; }
function watchSkew(){ try { if (firebase.database && FIREBASE_CONFIG.databaseURL) firebase.database().ref(".info/serverTimeOffset").on("value", sn => { const v = Number(sn.val()); if (isFinite(v) && Math.abs(v) < 7 * 86400000) srvSkew = v; }); } catch(e){} }
let loadMsg = "";
function loadStage(t){ loadMsg = t; if (!authReady) render(); }
async function connect(){
  if (!FB_ON){ online.ready = true; render(); return; }
  try {
    firebase.initializeApp(FIREBASE_CONFIG); watchSkew();
    const db = firebase.firestore();
    // 3. 오프라인 캐시: 새로고침해도 이미 받은 문서는 다시 읽지 않는다
    try { if (db.enablePersistence) db.enablePersistence({ synchronizeTabs:true }).catch(e => console.info("오프라인 캐시를 켜지 못했어요:", e && e.code)); } catch(e){}
    firebase.auth().onAuthStateChanged(async user => {
      authUser = user || null;
      if (!user){
        if (friendsUnsub){ friendsUnsub(); friendsUnsub = null; } online.friends = []; stopChat(); stopRaid(); stopFest(); stopDuo(); stopRoster(); stopMarket(); stopGifts(); bnStop(); ntSetOpen(false); stopNotices(); stopPresence(); releaseSession();
        online.db = null; online.uid = null; me = null; draft = null; battle = null; pendingEvent = null; srvSnap = null; srvRev = 0; saveTryRev = 0; saveFails = 0; clearTimeout(saveRetryTimer);
        login = { mode:"login", error:"", busy:false, info:"" };
        authReady = true; online.ready = true; render(); return;
      }
      online.db = db; online.uid = user.uid;
      me = null; srvSnap = null; srvRev = 0; saveTryRev = 0; saveFails = 0; clearTimeout(saveRetryTimer);
      if (sess.lost) return;
      // 학생 문서 불러오기와 접속 확인을 동시에 시작한다 (예전에는 하나씩 차례로 기다렸다)
      const loadMe = () => db.doc("students/" + user.uid).get({ source:"server" }).catch(() => db.doc("students/" + user.uid).get().catch(() => null));
      // 접속 확인(다른 기기에서 켜져 있었는지)은 기다리지 않고 화면부터 연다.
      // 확인이 끝날 때까지는 서버 저장만 잠시 미뤄 두고, 다른 기기에서 막 넘어온 거면 최신본을 다시 읽어 바꿔 끼운다.
      loadStage("학생 정보를 불러오는 중…");
      const snapP = loadMe();
      saveHold = true;
      claimSession(user.uid).then(async wasElsewhere => {
        if (wasElsewhere && me && online.uid === user.uid){
          await new Promise(r => setTimeout(r, 1500));
          const fresh = await db.doc("students/" + user.uid).get({ source:"server" }).catch(() => null);
          if (fresh && fresh.exists && (revOf(fresh.data()) > srvRev || (!revOf(fresh.data()) && (fresh.data().updatedAt || 0) > loadedAt)) && online.uid === user.uid){
            adoptServer(clone(fresh.data()), "다른 기기에서 막 저장한 최신 진행을 불러왔어요.");
          }
        }
      }).catch(() => {}).finally(() => { saveHold = false; if (me && me._dirty) save(); });
      const snap = await snapP;
      loadStage("");
      if (snap && snap.exists){
        const srv = clone(snap.data()), loc = lsGet(); srvSnap = snapOf(srv); loadedAt = srv.updatedAt || 0; srvRev = revOf(srv); saveTryRev = srvRev;
        // 서버에 올라가기 전에 창이 닫혔던 진행이 이 기기에 남아 있으면 그것을 쓴다.
        // 단, 그 진행이 '지금 서버본'을 바탕으로 한 것일 때만 (다른 기기에서 그사이 더 저장했으면 이 기기의 남은 진행은 오래된 것이라 버린다)
        const useLocal = loc && loc._dirty && loc.house && (srvRev ? Number(loc._base) === srvRev : (loc._localAt || 0) > (srv.updatedAt || 0));
        me = useLocal ? loc : srv; delete me.updatedAt; delete me.lastSeen; delete me.rev; delete me._base; if (me.trait) me.trait = fixTrait(me.trait); migrateTime(); lsSet(me); restoreSession();
        if (useLocal) setTimeout(() => save(), 500);
        setTimeout(() => { ensureThumb(); pushRoster(true); }, 1500);
      }
      else { me = null; draft = null;
        try { const rm = await db.doc("removed/" + user.uid).get(); online.removed = !!(rm && rm.exists); } catch(e){ online.removed = false; } }
      startRoster(db); startBeat(); startPresence(user.uid); startFriends(db, user.uid); startChat(db, user.uid); startRaid(db); startFest(db); startDuo(db, user.uid); startRp(db, user.uid); startClub(db, user.uid); startGifts(db, user.uid); bnStart(db, user.uid); startMarket(db, user.uid); startNotices(db, user.uid);
      authReady = true; online.ready = true; tab = pendingEvent ? "day" : "room";
      render();
    });
  } catch(e){
    console.warn("Firebase 연결 실패:", e && (e.code || e.message));
    online.db = null; online.uid = null; authReady = true;
    toast("온라인에 연결하지 못했어요. Firebase 설정을 확인해 주세요.");
    online.ready = true; render();
  }
}
const AUTH_MSG = {
  "auth/invalid-email":"이메일 주소 형식이 올바르지 않아요.",
  "auth/missing-password":"비밀번호를 입력해 주세요.",
  "auth/user-not-found":"가입되지 않은 이메일이에요. 먼저 회원가입을 해 주세요.",
  "auth/wrong-password":"비밀번호가 맞지 않아요.",
  "auth/invalid-credential":"이메일이나 비밀번호가 맞지 않아요.",
  "auth/invalid-login-credentials":"이메일이나 비밀번호가 맞지 않아요.",
  "auth/email-already-in-use":"이미 가입된 이메일이에요. 로그인해 주세요.",
  "auth/weak-password":"비밀번호는 6자 이상으로 정해 주세요.",
  "auth/too-many-requests":"시도가 너무 많았어요. 잠시 뒤에 다시 해 주세요.",
  "auth/network-request-failed":"인터넷 연결을 확인해 주세요.",
  "auth/popup-closed-by-user":"로그인 창이 닫혔어요. 다시 시도해 주세요.",
  "auth/popup-blocked":"팝업이 막혔어요. 브라우저에서 팝업을 허용해 주세요.",
  "auth/operation-not-allowed":"이 로그인 방법이 Firebase에서 꺼져 있어요. Authentication → 로그인 방법에서 켜 주세요.",
  "auth/unauthorized-domain":"이 주소는 로그인이 허용되지 않았어요. Authentication → 설정 → 승인된 도메인에 추가해 주세요.",
  "auth/operation-not-supported-in-this-environment":"파일을 직접 열면 로그인할 수 없어요. https 주소로 올려서 열어 주세요.",
};
function authErr(e){ return AUTH_MSG[e && e.code] || `로그인하지 못했어요. (${(e && e.code) || "알 수 없는 오류"})`; }
