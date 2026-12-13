/* ============ ❄️ 겨울 별빛 무도회 (2026-12-07 월 0시 ~ 12-13 일 23:59, 한국 시간) ============
   - 12/7 0시에 모두에게 금빛 봉투(초대장)가 도착하고, 열면 무도회가 시작된다. 보상은 12/20까지 받을 수 있다.
   - 춤: 곡 3개(쉬움·보통·어려움), 하루 10판, 곡마다 내 최고 점수만 기록.
     파트너 랭킹(둘의 곡별 최고 점수 합 · 같은 날 같은 곡을 추면 그 곡 +10%) / 파트너가 없으면 혼자 추기 랭킹.
   - 별꽃 코사지: 하루 한 번 친구에게 달아 주기. 받은 코사지는 프로필에 꽂힌다.
   - 연회 요리: 작물로 만든 요리를 연회 테이블에 올리고, 다른 학생이 하루 5번까지 집어 먹으면 (같은 요리는 하루 한 번) 랜덤 버프 3시간. 새로 먹으면 효과가 바뀐다.
   - 일곱째 밤 왈츠: 12/13 밤 9~11시에만 열리는 특별 곡. 춘 사람 수만큼 별비가 내린다.
   Firestore (balls/{무도회 ID} 아래):
     balls/{bid}                  { seventh }                       일곱째 밤 왈츠를 춘 학생 수
     balls/{bid}/p/{uid}          { name, house, best, dd, fc, partner, solo, cor, lastCor, at }
     balls/{bid}/req/{보낸 UID}   { to, name, house, at }           파트너 신청 (한 사람당 하나)
     balls/{bid}/pairs/{a_b}      { u:[a,b], n, h, m:{ uid:{ best, dd } }, total, at }
     balls/{bid}/cor/{날짜_보낸UID} { from, to, name, house, at }   코사지 (하루 하나)
     balls/{bid}/table/{id}       { by, name, house, dish, serv, eaten, lastEat, day, at }
     balls/{bid}/eat/{날짜_UID_n} { t, by, at }                     연회 요리 먹기 (하루 5번, n = 1~5)
     balls/{bid}/seventh/{uid}    { name, house, at }
   주소 끝에 ?balltest 를 붙이면 테스트용 무도회(ball2026test)가 지금 열린 것처럼 보인다. (보상은 주지 않아요)
   ?balltest=end 는 끝난 뒤(보상 받기) 화면. */
const BALL_TEST = (() => { const m = /[?&]balltest(?:=(\w+))?/.exec(location.search); return m ? (m[1] || "on") : null; })();
const BALL = (() => {
  if (BALL_TEST){ const now = Date.now(), end = BALL_TEST === "end" ? now - 60000 : now + 7 * 86400000;
    return { id:"ball2026test", start:now - 3600000, end, claimEnd:end + 7 * 86400000, w7s:BALL_TEST === "end" ? end - 7200000 : now - 60000, w7e:BALL_TEST === "end" ? end - 3600000 : end }; }
  return { id:"ball2026", start:Date.UTC(2026, 11, 6, 15), end:Date.UTC(2026, 11, 13, 15), claimEnd:Date.UTC(2026, 11, 20, 15), w7s:Date.UTC(2026, 11, 13, 12), w7e:Date.UTC(2026, 11, 13, 14) };
})();
const BALL_PLAYS = 10, BALL_EAT_DAY = 5, BALL_COOK_DAY = 2, BALL_BUFF_MS = 3 * 3600000, BALL_SYNC = .1;
const BALL_DISH = {
  cookie:{ name:"눈꽃 쿠키",        ic:"🍪", need:{ wheat:2, berry:1 },          serv:4 },
  punch: { name:"따뜻한 별빛 펀치", ic:"🍹", need:{ berry:2, pepper:1 },         serv:5 },
  cake:  { name:"별빛 케이크",      ic:"🎂", need:{ wheat:3, berry:2, lily:1 },  serv:8 },
};
// 연회 요리를 먹으면 하나가 무작위로 (3시간)
const BALL_BUFFS = [
  { k:"exp", v:.05, t:"경험치 +5%" }, { k:"dmg", v:.05, t:"주문 피해 +5%" }, { k:"hp", v:.05, t:"최대 체력 +5%" },
  { k:"mp", v:1, t:"매 턴 마나 회복 +1" }, { k:"fat", v:15, t:"피로 −15" },
];
const BALL_RW = { top3:{ gold:2000 }, top10:{ gold:800 } };
const ball = { unsubs:[], watching:false, pair:null, pairLoaded:false, reqIn:[], reqOut:null, root:null, top:{ pair:null, solo:null, at:0 }, cor:{ list:null, at:0 },
  table:{ list:null, at:0 }, mine:{ list:null, at:0 }, sub:"dance", rk:"pair", busy:false, pushT:null, fixT:null, pcor:{}, inAt:0, envOpen:false, rainRaf:0, tickOn:false, wasOn:null };

const ballOn = t => { t = t || Date.now(); return t >= BALL.start && t < BALL.end; };
const ballVisible = () => { const t = Date.now(); return t >= BALL.start && t < BALL.claimEnd; };
const ballEnded = () => Date.now() >= BALL.end;
const ball7Open = () => { const t = Date.now(); return ballOn(t) && t >= BALL.w7s && t < BALL.w7e; };
const ballDay = () => dkDay();
const pairIdOf = (a, b) => a < b ? `${a}_${b}` : `${b}_${a}`;
const ballRef = p => online.db.doc(`balls/${BALL.id}${p ? "/" + p : ""}`);
const ballCol = p => online.db.collection(`balls/${BALL.id}/${p}`);

function myBall(){
  me.balls = me.balls && typeof me.balls === "object" ? me.balls : {};
  const B = me.balls[BALL.id] = me.balls[BALL.id] || {};
  B.best = B.best || { w:0, p:0, s:0 }; B.dd = B.dd || { w:[], p:[], s:[] }; for (const k of BALL_RANKED){ B.best[k] = B.best[k] || 0; B.dd[k] = B.dd[k] || []; }
  B.partner = B.partner || ""; B.got = B.got || {};
  return B;
}
// 칭호는 진짜 무도회 기록만 본다 (테스트 기록은 칭호가 되지 않게)
function ballReal(){ return (me && me.balls && me.balls.ball2026) || {}; }
const ballSolo = B => BALL_RANKED.reduce((a, k) => a + (B.best[k] || 0), 0);
function ballPlaysLeft(){ const B = myBall(), d = ballDay(); return B.plays && B.plays.d === d ? Math.max(0, BALL_PLAYS - B.plays.n) : BALL_PLAYS; }
function ballPairTotal(P){
  if (!P || !P.u) return 0; const A = (P.m && P.m[P.u[0]]) || {}, Bm = (P.m && P.m[P.u[1]]) || {}; let t = 0;
  for (const k of BALL_RANKED){ const s = ((A.best && A.best[k]) || 0) + ((Bm.best && Bm.best[k]) || 0), da = (A.dd && A.dd[k]) || [], db = (Bm.dd && Bm.dd[k]) || [];
    t += Math.round(s * (da.some(d => db.includes(d)) ? 1 + BALL_SYNC : 1)); }
  return t;
}
const ballPartnerOf = P => P && P.u ? P.u.find(u => u !== online.uid) : null;
function ballGive(fn){ if (BALL_TEST){ toast("(테스트 무도회라 보상은 주지 않아요)"); return false; } fn(); return true; }

/* ---- 연회 버프: garden-kitchen의 foodEff에 더해진다 ---- */
function ballBuff(){ const b = me && me.ballBuff; return b && b.until > Date.now() ? b : null; }
function ballBuffEff(k){ const b = ballBuff(); return b && b.k === k ? b.v : 0; }

/* ---- 구독: 무도회 탭을 보고 있을 때만 ---- */
function ballWatch(on){
  if (!online.db || !online.uid) return;
  if (!on){ if (ball.watching){ ball.unsubs.forEach(u => { try { u(); } catch(e){} }); ball.unsubs = []; ball.watching = false; } return; }
  if (ball.watching) return; ball.watching = true;
  const uid = online.uid, re = () => { if (tab === "ball" && !battle) render(); else renderTabs(); };
  ball.unsubs.push(ballCol("pairs").where("u", "array-contains", uid).limit(1).onSnapshot(qs => { const d = qs.docs.find(x => x.exists); ball.pair = d ? { id:d.id, ...d.data() } : null; ball.pairLoaded = true; ballPairSeen(); re(); }, e => console.warn("무도회 파트너:", e && e.code)));
  ball.unsubs.push(ballCol("req").where("to", "==", uid).onSnapshot(qs => { ball.reqIn = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); ball.inAt = Date.now(); re(); }, e => console.warn("무도회 신청:", e && e.code)));
  ball.unsubs.push(ballRef(`req/${uid}`).onSnapshot(sn => { ball.reqOut = sn.exists ? sn.data() : null; re(); }, () => {}));
  ball.unsubs.push(ballRef().onSnapshot(sn => { ball.root = sn.exists ? sn.data() : {}; re(); }, () => {}));
}
// 짝이 생긴 것을 알았을 때: 내 기록에 파트너를 적고, 파트너 문서에 내 점수를 올린다
function ballPairSeen(){
  const P = ball.pair, B = myBall(); if (!P) return;
  const o = ballPartnerOf(P); if (!o) return;
  if (B.partner !== o){ B.partner = o; save(); ballPush(true); if (ball.reqOut) ballRef(`req/${online.uid}`).delete().catch(() => {}); }
  const mine = P.m && P.m[online.uid], same = mine && BALL_RANKED.every(k => ((mine.best || {})[k] || 0) === B.best[k] && ((mine.dd || {})[k] || []).length === B.dd[k].length);
  if (!same || P.total !== ballPairTotal(P)){ clearTimeout(ball.fixT); ball.fixT = setTimeout(ballPairPush, same ? 2500 : 300); }
}
function ballPairPush(){
  const P = ball.pair, B = myBall(); if (!P || !online.db || !ballOn()) return;
  const m = { ...(P.m || {}), [online.uid]:{ best:{ ...B.best }, dd:JSON.parse(JSON.stringify(B.dd)) } };
  const total = ballPairTotal({ ...P, m });
  ballRef(`pairs/${P.id}`).update({ [`m.${online.uid}`]:m[online.uid], total, at:Date.now() }).catch(e => console.warn("파트너 점수:", e && e.code));
}
// 내 무도회 문서 (점수·파트너)
function ballPush(now){
  clearTimeout(ball.pushT);
  if (!now){ ball.pushT = setTimeout(() => ballPush(true), 2500); return; }
  if (!online.db || !online.uid || !me || !ballOn()) return;
  const B = myBall(), solo = ballSolo(B), FV = firebase.firestore.FieldValue;
  const data = { name:me.name, house:me.house, best:{ ...B.best }, dd:JSON.parse(JSON.stringify(B.dd)), fc:!!B.fc, partner:B.partner || "", at:Date.now(), solo:!B.partner && solo > 0 ? solo : FV.delete() };
  ballRef(`p/${online.uid}`).set(data, { merge:true }).catch(e => console.warn("무도회 기록:", e && e.code));
}

/* ---- 춤 ---- */
function ballDance(k){
  const S = BALL_SONGS[k]; if (!S) return;
  if (!ballOn()){ toast("무도회가 끝났어요."); return; }
  if (S.special){ if (!ball7Open()){ toast("일곱째 밤 왈츠는 12월 13일 밤 9~11시에만 열려요."); return; } }
  else if (ballPlaysLeft() <= 0){ toast(`오늘은 다 췄어요. 내일 0시에 다시 ${BALL_PLAYS}판이 생겨요.`); return; }
  if (battle){ toast("전투가 끝난 뒤에 춤을 춰 주세요."); return; }
  const B = myBall();
  if (!S.special){ const d = ballDay(); B.plays = B.plays && B.plays.d === d ? B.plays : { d, n:0 }; B.plays.n++; save(); }
  bgStart(k, res => res ? ballDanced(k, res) : (render(), ""));
}
// 한 곡을 끝까지 췄을 때 (결과 화면 아래에 덧붙일 글을 돌려준다)
function ballDanced(k, res){
  const B = myBall(), S = BALL_SONGS[k], notes = [];
  B.n = (B.n || 0) + 1;
  if (res.fc){ B.fc = 1; }
  if (!B.got.guest){ B.got.guest = 1; if (ballGive(() => furnGive("ball_chandelier"))) notes.push("🎁 참여 선물: 가구 「별빛 샹들리에」 (내 방 보관함)"); }
  if (S.special){
    if (!B.seventh){ B.seventh = 1; ballSeventhSign(); notes.push("🌌 일곱째 밤 왈츠를 췄어요! 칭호 [일곱째 밤 왈츠]"); }
  } else {
    const d = ballDay(); if (!B.dd[k].includes(d)) B.dd[k].push(d);
    if (res.score > B.best[k]){ notes.push(B.best[k] ? `🏅 최고 점수 갱신! (${B.best[k].toLocaleString()} → ${res.score.toLocaleString()})` : "🏅 첫 기록이에요!"); B.best[k] = res.score; }
    else notes.push(`이 곡 최고 점수 ${B.best[k].toLocaleString()}`);
    ballPush(true); if (ball.pair) ballPairPush();
    if (ball.pair){ const P = ball.pair, o = ballPartnerOf(P), od = ((P.m && P.m[o] && P.m[o].dd) || {})[k] || []; if (od.includes(d)) notes.push("💞 오늘 파트너도 이 곡을 췄어요. 호흡 보너스 +10%!"); }
  }
  pushLog(`별빛 무도회에서 「${S.name}」을(를) 췄다 (${res.score.toLocaleString()}점)`);
  save();
  return notes.length ? `<div class="stack" style="gap:4px;font-size:13px">${notes.map(n => `<div>${n}</div>`).join("")}</div>` : "";
}
function ballSeventhSign(){
  if (!online.db || !online.uid) return;
  const b = online.db.batch();
  b.set(ballRef(`seventh/${online.uid}`), { name:me.name, house:me.house, at:Date.now() });
  b.set(ballRef(), { seventh:firebase.firestore.FieldValue.increment(1) }, { merge:true });
  b.commit().catch(e => console.warn("일곱째 밤 왈츠:", e && e.code));
}

/* ---- 파트너 ---- */
async function ballRequest(uid){
  const B = myBall(); if (!online.db || B.partner || ball.pair || ball.busy || !ballOn()) return;
  if (!isFriendOf(uid)){ toast("친구에게만 신청할 수 있어요."); return; }
  ball.busy = true; render();
  try {
    const sn = await ballRef(`p/${uid}`).get(); if (sn.exists && sn.data().partner){ toast(`${personOf(uid).name} 학생은 이미 파트너가 있어요.`); return; }
    await ballRef(`req/${online.uid}`).set({ to:uid, name:me.name, house:me.house, at:Date.now() });
    toast(`💌 ${personOf(uid).name} 학생에게 파트너 신청을 보냈어요.`);
  } catch(e){ toast(`신청하지 못했어요. (${(e && e.code) || "오류"})`); }
  finally { ball.busy = false; render(); }
}
function ballCancel(){ if (!online.db) return; ballRef(`req/${online.uid}`).delete().then(() => toast("신청을 거뒀어요.")).catch(e => toast(`거두지 못했어요. (${(e && e.code) || "오류"})`)); }
function ballDecline(from){ if (!online.db) return; ballRef(`req/${from}`).delete().then(() => toast("신청을 거절했어요.")).catch(e => toast(`거절하지 못했어요. (${(e && e.code) || "오류"})`)); }
async function ballAccept(from){
  const B = myBall(); if (!online.db || B.partner || ball.pair || ball.busy || !ballOn()) return;
  ball.busy = true; render();
  const uid = online.uid, pid = pairIdOf(uid, from), u = [uid, from].sort(), r = ball.reqIn.find(x => x.id === from) || {};
  try {
    const os = await ballRef(`p/${from}`).get(); if (os.exists && os.data().partner){ toast("상대가 이미 다른 파트너와 짝이 됐어요."); ballDecline(from); return; }
    const b = online.db.batch(), FV = firebase.firestore.FieldValue, mine = { best:{ ...B.best }, dd:JSON.parse(JSON.stringify(B.dd)) };
    const P = { u, n:{ [uid]:me.name, [from]:r.name || personOf(from).name }, h:{ [uid]:me.house, [from]:r.house || personOf(from).house }, m:{ [uid]:mine }, at:Date.now() };
    P.total = ballPairTotal(P);
    b.set(ballRef(`pairs/${pid}`), P);
    b.set(ballRef(`p/${uid}`), { name:me.name, house:me.house, best:{ ...B.best }, dd:mine.dd, fc:!!B.fc, partner:from, solo:FV.delete(), at:Date.now() }, { merge:true });
    b.delete(ballRef(`req/${from}`));
    if (ball.reqOut) b.delete(ballRef(`req/${uid}`));
    await b.commit();
    B.partner = from; save(); toast(`💞 ${P.n[from]} 학생과 파트너가 됐어요!`);
    ball.reqIn.filter(x => x.id !== from).forEach(x => ballDecline(x.id));
  } catch(e){ toast(`수락하지 못했어요. (${(e && e.code) || "오류"})`); }
  finally { ball.busy = false; render(); }
}

/* ---- 별꽃 코사지 ---- */
function ballCorState(){ const B = myBall(), d = ballDay(); if (!B.cor || B.cor.d !== d) B.cor = { d, to:null }; return B.cor; }
async function ballCorsage(uid){
  const C = ballCorState(); if (!online.db || C.to || ball.busy || !ballOn()) return;
  if (!isFriendOf(uid)){ toast("친구에게만 달아 줄 수 있어요."); return; }
  ball.busy = true; render();
  const cid = `${ballDay()}_${online.uid}`, b = online.db.batch();
  b.set(ballRef(`cor/${cid}`), { from:online.uid, to:uid, name:me.name, house:me.house, at:Date.now() });
  b.set(ballRef(`p/${uid}`), { cor:firebase.firestore.FieldValue.increment(1), lastCor:cid }, { merge:true });
  try { await b.commit(); C.to = uid; const B = myBall(); B.corN = (B.corN || 0) + 1; delete ball.pcor[uid]; save(); toast(`💐 ${personOf(uid).name} 학생에게 별꽃 코사지를 달아 줬어요.`); }
  catch(e){ toast(`코사지를 달아 주지 못했어요. (${(e && e.code) || "오류"})`); }
  finally { ball.busy = false; render(); }
}
function ballCorLoad(force){
  if (!online.db || (!force && Date.now() - ball.cor.at < 60000)) return; ball.cor.at = Date.now();
  ballCol("cor").where("to", "==", online.uid).limit(100).get().then(qs => {
    ball.cor.list = qs.docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => (b.at || 0) - (a.at || 0));
    const B = myBall(); B.corGot = Math.max(B.corGot || 0, ball.cor.list.length); save(); if (tab === "ball") render();
  }).catch(e => console.warn("코사지:", e && e.code));
}
// 프로필에 꽂히는 코사지 (무도회 기간에만, 한 번 읽어 두고 씀)
function ballProfileChip(uid){
  if (!uid || !online.db || !ballVisible()) return "";
  const c = ball.pcor[uid];
  if (c === undefined){ ball.pcor[uid] = null; ballRef(`p/${uid}`).get().then(sn => { ball.pcor[uid] = sn.exists ? (sn.data().cor || 0) : 0; if (typeof profileId !== "undefined" && profileId === uid) renderProfile(); }).catch(() => { ball.pcor[uid] = 0; }); return ""; }
  return c ? `<span class="tag ballcor" title="별빛 무도회에서 받은 별꽃 코사지">💐 코사지 <b class="num">${c}</b></span>` : "";
}

/* ---- 연회 테이블 ---- */
function ballCookState(){ const B = myBall(), d = ballDay(); if (!B.cook || B.cook.d !== d) B.cook = { d, n:0 }; return B.cook; }
function ballDishCan(id){ const D = BALL_DISH[id], F = farm(); return Object.entries(D.need).every(([k, n]) => (F.crops[k] || 0) >= n); }
async function ballServe(id){
  const D = BALL_DISH[id], C = ballCookState(); if (!D || !online.db || ball.busy || !ballOn()) return;
  if (C.n >= BALL_COOK_DAY){ toast(`요리는 하루 ${BALL_COOK_DAY}번까지 올릴 수 있어요.`); return; }
  if (!ballDishCan(id)){ toast("작물이 모자라요. 정원에서 길러 주세요."); return; }
  ball.busy = true; render();
  try {
    await ballCol("table").add({ by:online.uid, name:me.name, house:me.house, dish:id, serv:D.serv, eaten:0, day:ballDay(), at:Date.now() });
    const F = farm(); for (const [k, n] of Object.entries(D.need)) F.crops[k] -= n;
    C.n++; const B = myBall(); B.served = (B.served || 0) + 1; ball.table.at = 0; ball.mine.at = 0;
    pushLog(`별빛 무도회 연회 테이블에 ${D.name}을(를) 올렸다`); save(); toast(`${D.ic} ${D.name}을(를) 연회 테이블에 올렸어요. ${D.serv}명이 먹을 수 있어요.`);
    ballTableLoad(true);
  } catch(e){ toast(`올리지 못했어요. (${(e && e.code) || "오류"})`); }
  finally { ball.busy = false; render(); }
}
function ballTableLoad(force){
  if (!online.db || (!force && Date.now() - ball.table.at < 60000)) return; ball.table.at = Date.now();
  ballCol("table").orderBy("at", "desc").limit(40).get().then(qs => { ball.table.list = qs.docs.map(d => ({ id:d.id, ...d.data() })); if (tab === "ball") render(); }).catch(e => console.warn("연회 테이블:", e && e.code));
  if (force || Date.now() - ball.mine.at > 120000){ ball.mine.at = Date.now();
    ballCol("table").where("by", "==", online.uid).limit(50).get().then(qs => { ball.mine.list = qs.docs.map(d => d.data());
      const B = myBall(); B.eatenBy = Math.max(B.eatenBy || 0, ball.mine.list.reduce((a, x) => a + (x.eaten || 0), 0)); save(); if (tab === "ball") render(); }).catch(() => {}); }
}
// 오늘 먹은 연회 요리: { d, n, t:[먹은 테이블 요리] } (예전 기록 B.ate = 오늘이면 한 번 먹은 것으로)
function ballEatState(){ const B = myBall(), d = ballDay(); if (!B.eat || B.eat.d !== d) B.eat = { d, n:B.ate === d ? 1 : 0, t:[] }; return B.eat; }
async function ballEat(tid){
  const B = myBall(), d = ballDay(), T = (ball.table.list || []).find(x => x.id === tid);
  if (!T || !online.db || ball.busy || !ballOn()) return;
  const E = ballEatState();
  if (E.n >= BALL_EAT_DAY){ toast(`연회 요리는 하루 ${BALL_EAT_DAY}번까지 먹을 수 있어요.`); return; }
  if (E.t.includes(tid)){ toast("같은 요리는 하루에 한 번만 먹을 수 있어요."); return; }
  if (T.by === online.uid){ toast("내가 올린 요리는 다른 학생들을 위해 남겨 둬요."); return; }
  if ((T.eaten || 0) >= T.serv){ toast("벌써 다 먹었어요."); return; }
  ball.busy = true; render();
  const eid = `${d}_${online.uid}_${E.n + 1}`, b = online.db.batch();
  b.set(ballRef(`eat/${eid}`), { t:tid, by:online.uid, at:Date.now() });
  b.update(ballRef(`table/${tid}`), { eaten:firebase.firestore.FieldValue.increment(1), lastEat:eid });
  try {
    await b.commit(); E.n++; E.t.push(tid); T.eaten = (T.eaten || 0) + 1;
    const f = BALL_BUFFS[Math.floor(Math.random() * BALL_BUFFS.length)], D = BALL_DISH[T.dish] || { name:"요리", ic:"🍽️" };
    if (f.k === "fat") me.fatigue = Math.max(0, (me.fatigue || 0) - f.v);
    else me.ballBuff = { k:f.k, v:f.v, t:f.t, until:Date.now() + BALL_BUFF_MS, ic:D.ic };
    pushLog(`연회 테이블에서 ${T.name} 학생의 ${D.name}을(를) 먹었다`); save();
    toast(`${D.ic} ${T.name} 학생의 ${D.name}을(를) 먹었어요. ${f.t}${f.k === "fat" ? "" : " (3시간)"}`);
  } catch(e){ toast(e && e.code === "permission-denied" ? "오늘은 이미 먹었거나 요리가 다 떨어졌어요." : `먹지 못했어요. (${(e && e.code) || "오류"})`); ball.table.at = 0; ballTableLoad(true); }
  finally { ball.busy = false; render(); }
}

/* ---- 랭킹과 보상 ---- */
// 빽빽한 공동 순위: 같은 점수는 같은 순위이고, 다음 순위는 건너뛰지 않는다 (1, 1, 1, 1, 1, 2, 2, 3 …)
function ballRankUp(L, f){ L.sort((a, b) => (b[f] || 0) - (a[f] || 0) || (a.at || 0) - (b.at || 0));
  L.forEach((x, i) => { x.rank = !i ? 1 : Math.round(L[i - 1][f] || 0) === Math.round(x[f] || 0) ? L[i - 1].rank : L[i - 1].rank + 1; }); return L.filter(x => (x[f] || 0) > 0); }
function ballTopLoad(force){
  if (!online.db || (!force && Date.now() - ball.top.at < 60000)) return; ball.top.at = Date.now();
  ballCol("pairs").orderBy("total", "desc").limit(40).get().then(qs => { ball.top.pair = ballRankUp(qs.docs.map(d => ({ id:d.id, ...d.data() })), "total"); if (tab === "ball") render(); }).catch(e => console.warn("파트너 랭킹:", e && e.code));
  ballCol("p").orderBy("solo", "desc").limit(40).get().then(qs => { ball.top.solo = ballRankUp(qs.docs.map(d => ({ id:d.id, ...d.data() })).filter(x => !x.partner), "solo"); if (tab === "ball") render(); }).catch(e => console.warn("혼자 추기 랭킹:", e && e.code));
  if (ballEnded()) ballExactRank();
}
// 끝난 뒤 내 정확한 순위: 내 점수보다 높은 '서로 다른 점수'가 몇 가지인지 센다 (+1이 내 순위, 빽빽한 공동 순위)
// 높은 기록을 높은 점수부터 60개씩 읽다가, 서로 다른 점수가 10가지가 되면(=10위 밖) 멈춘다. 최대 300개까지
function ballExactRank(){
  if (!online.db || ball.exactBusy) return; const B = myBall(); ball.exactBusy = true;
  const pair = !!B.partner, ref = pair ? ballRef(`pairs/${pairIdOf(online.uid, B.partner)}`) : ballRef(`p/${online.uid}`), f = pair ? "total" : "solo";
  ref.get().then(sn => { const sc = sn.exists ? Math.round(sn.data()[f] || 0) : 0;
      if (!sc) return { kind:pair ? "pair" : "solo", rank:0, score:0 };
      const kind = pair ? "pair" : "solo", seen = new Set();
      const page = (after, n) => { let q = ballCol(pair ? "pairs" : "p").where(f, ">", sc).orderBy(f, "desc"); if (after != null) q = q.startAfter(after); return q.limit(60).get().then(qs => {
          const docs = qs.docs; for (const d of docs){ const v = Math.round(d.data()[f] || 0); if (v > sc && (pair || !d.data().partner)) seen.add(v); }
          if (seen.size >= 10) return { kind, rank:0, score:sc };
          if (docs.length < 60 || n >= 4) return { kind, rank:seen.size + 1, score:sc };
          return page(docs[docs.length - 1], n + 1); }); };
      return page(null, 0); })
    .then(r => { ball.exact = r; if (tab === "ball") render(); renderTabs(); })
    .catch(e => console.warn("내 무도회 순위:", e && e.code))
    .finally(() => { ball.exactBusy = false; });
}
// 내 순위: { kind:"pair"|"solo", rank(1부터, 없으면 0) }
function ballMyRank(){
  const B = myBall();
  if (ballEnded() && ball.exact) return { ...ball.exact, loaded:true, exact:true };
  if (B.partner){ const pid = pairIdOf(online.uid, B.partner), L = ball.top.pair; const x = L && L.find(y => y.id === pid); return { kind:"pair", rank:x ? x.rank : 0, loaded:!!L }; }
  const L = ball.top.solo, x = L && L.find(y => y.id === online.uid); return { kind:"solo", rank:x ? x.rank : 0, loaded:!!L };
}
function ballClaimable(){
  if (!me || !ballEnded() || !ballVisible()) return null;
  const B = myBall(); if (B.got.rank) return null;
  const r = ballMyRank(); return r.exact && r.rank >= 1 && r.rank <= 10 ? r : null;   // 보상은 정확한 순위로만
}
function ballClaim(){
  const r = ballClaimable(); if (!r) return; const B = myBall();
  B.got.rank = 1;
  const ok = ballGive(() => {
    const rw = r.rank <= 3 ? BALL_RW.top3 : BALL_RW.top10; giveRw(rw);
    if (r.rank <= 3) furnGive("ball_piano");
    B.rank = r.rank; B.rankKind = r.kind;
  });
  if (ok) pushLog(`별빛 무도회 ${r.kind === "pair" ? "파트너" : "혼자 추기"} 랭킹 ${r.rank}위 보상`);
  save(); render();
  if (ok) toast(`🏆 ${r.rank}위 보상: ${rwText(r.rank <= 3 ? BALL_RW.top3 : BALL_RW.top10)}${r.rank <= 3 ? " · 가구 「얼음 피아노」" : ""}`);
}
// 파트너와 세 곡을 모두 추면 무도회 액자
function ballFrameReady(){
  const P = ball.pair, B = myBall(); if (!P || B.got.frame) return false;
  return P.u.every(u => { const m = (P.m && P.m[u]) || {}; return BALL_RANKED.every(k => ((m.best || {})[k] || 0) > 0); });
}
function ballFrameClaim(){
  if (!ballFrameReady()) return; const B = myBall(); B.got.frame = 1;
  const ok = ballGive(() => furnGive("ball_frame")); save(); render(); if (ok) toast("📸 「무도회 액자」를 받았어요. 내 방 보관함에 들어갔어요.");
}

/* ---- 봉투 ---- */
function ballEnvBanner(){
  if (!me || !online.uid || !ballOn() || myBall().env || tab === "ball") return "";
  return `<div class="notice ballenvbar row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><span>💌 <b style="color:var(--brass);font-weight:600">금빛 봉투</b>가 도착했어요!</span><button class="btn mini primary" data-ball="env">열어 보기</button></div>`;
}
function ballEnvHtml(){
  return `<div class="ballletter stack">
    <div class="label" style="text-align:center">아스테리온 마법학원 · 초대장</div>
    <h2 class="ctitle" style="text-align:center;margin:0">❄️ 겨울 별빛 무도회</h2>
    <p style="margin:0">아스테리온의 모든 학생에게.</p>
    <p style="margin:0">첫눈이 내린 이번 주, 대연회장에서 <b>겨울 별빛 무도회</b>를 엽니다. 일곱 밤 동안 연회장의 촛불은 꺼지지 않을 거예요.</p>
    <p style="margin:0">마음이 맞는 친구와 손을 잡고 와도, 혼자 와서 별빛 아래 춤춰도 좋아요. 친구의 가슴에 별꽃 코사지를 달아 주고, 정원에서 거둔 것으로 연회 테이블을 채워 주세요.</p>
    <p style="margin:0">그리고 일곱째 밤, 마지막 왈츠가 끝나면 학원 하늘에 별비가 내릴 거예요.</p>
    <p class="muted" style="margin:0;text-align:right">— 무도회 준비 위원회</p>
    <div class="muted num" style="font-size:12px;text-align:center">12월 7일(월) 0시 ~ 12월 13일(일) 23시 59분</div>
    <button class="btn primary" data-ball="enter">무도회장으로</button></div>`;
}

/* ---- 화면 ---- */
const BALL_SUBS = [["dance", "💃 춤"], ["cor", "💐 코사지"], ["table", "🍰 연회 테이블"], ["rank", "🏆 랭킹"]];
function ballView(){
  if (!ballVisible()) return `<section class="panel"><p class="muted" style="margin:0">지금은 무도회 기간이 아니에요.</p></section>`;
  const B = myBall(), on = ballOn(), ended = ballEnded();
  if (!B.env && on) return `<section class="stack"><div class="panel stack ballenv">${ball.envOpen ? ballEnvHtml() : `<div class="ballenvelope" data-ball="open" role="button" tabindex="0" aria-label="봉투 열기"><span>💌</span></div>
    <p style="text-align:center;margin:0">금빛 봉투가 도착했어요.</p><div style="text-align:center"><button class="btn primary" data-ball="open">봉투 열기</button></div>`}</div></section>`;
  ballWatch(true);
  if (ended) ballTopLoad(); else if (ball.sub === "rank") ballTopLoad();
  if (ball.sub === "cor") ballCorLoad(); if (ball.sub === "table") ballTableLoad();
  const st = B.partner ? `💞 파트너 <b>${esc((ball.pair && ball.pair.n && ball.pair.n[B.partner]) || personOf(B.partner).name)}</b>` : "🕯️ 혼자 추기 (파트너 없음)";
  const hero = `<div class="panel stack ballhero">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
      <div><div class="label">이벤트 · 12월 7일 ~ 13일</div><h2 class="ctitle" style="margin:2px 0 0">❄️ 겨울 별빛 무도회</h2></div>
      <div style="text-align:right;flex:none"><div class="muted" style="font-size:12px">${on ? "무도회가 끝나기까지" : "보상을 받을 수 있는 시간"}</div><div class="num" style="font-size:18px;color:var(--brass)">${fmtLeftLong((on ? BALL.end : BALL.claimEnd) - Date.now())}</div></div></div>
    ${BALL_TEST ? `<div class="notice" style="font-size:12.5px">🧪 테스트 무도회예요. 기록은 따로 저장되고, 보상은 주지 않아요.</div>` : ""}
    <div class="row" style="gap:14px;flex-wrap:wrap;font-size:13.5px"><span>${st}</span>${on ? `<span>오늘 남은 춤 <b class="num" style="color:var(--brass)">${ballPlaysLeft()}</b> / ${BALL_PLAYS}</span>` : ""}${ballBuff() ? `<span>${ballBuff().ic || "🍽️"} ${ballBuff().t} <span class="muted num">${fmtLeftLong(ballBuff().until - Date.now())}</span></span>` : ""}</div>
  </div>`;
  const tabs = `<div class="row" style="gap:6px;flex-wrap:wrap">${BALL_SUBS.map(([k, n]) => `<button class="pick" data-ball="sub" data-id="${k}" aria-pressed="${ball.sub === k}">${n}${k === "dance" && ball.reqIn.length && !B.partner ? ` <span class="badge num">${ball.reqIn.length}</span>` : ""}</button>`).join("")}</div>`;
  const body = ball.sub === "cor" ? ballCorHtml() : ball.sub === "table" ? ballTableHtml() : ball.sub === "rank" ? ballRankHtml() : ballDanceHtml();
  requestAnimationFrame(ballRainStart);
  return `<section class="stack">${hero}${ended ? ballFinaleHtml() : ""}${tabs}${body}</section>`;
}
function ballSongCard(k){
  const S = BALL_SONGS[k], B = myBall(), P = ball.pair, o = ballPartnerOf(P), om = o && P.m && P.m[o] ? P.m[o] : null;
  const ob = om && om.best ? om.best[k] || 0 : 0, sync = om && (om.dd && om.dd[k] || []).some(d => B.dd[k].includes(d)), left = ballPlaysLeft(), on = ballOn();
  return `<div class="ballsong"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><b>${S.name}</b><span class="chip" style="margin:0">${S.lv}</span></div>
    <div class="muted" style="font-size:12.5px">${S.bpm} BPM · ${S.meter}박자</div>
    <div class="row" style="gap:12px;font-size:13px;flex-wrap:wrap"><span>내 최고 <b class="num">${(B.best[k] || 0).toLocaleString()}</b></span>${P ? `<span>파트너 <b class="num">${ob.toLocaleString()}</b></span><span class="${sync ? "" : "muted"}">${sync ? "💞 호흡 +10%" : "· 같은 날 추면 +10%"}</span>` : ""}</div>
    <button class="btn${on && left ? " primary" : ""}" data-ball="dance" data-id="${k}" ${on && left ? "" : "disabled"}>${!on ? "무도회가 끝났어요" : left ? "💃 춤추기" : "오늘은 다 췄어요"}</button></div>`;
}
function ballDanceHtml(){
  const B = myBall(), on = ballOn(), now = Date.now();
  // 일곱째 밤 왈츠
  let seventh = "";
  if (on){
    const n = (ball.root && ball.root.seventh) || 0;
    if (ball7Open()) seventh = `<div class="panel stack ball7"><span class="label">🌌 일곱째 밤 왈츠 · 오늘 밤 11시까지</span>
      <p class="muted" style="margin:0;font-size:13px">무도회의 마지막 밤에만 열리는 특별한 곡이에요. 지금까지 <b class="num" style="color:var(--brass)">${n}</b>명이 췄어요. 춘 사람이 많을수록 마지막에 별비가 많이 내려요. 하루 횟수를 쓰지 않아요.</p>
      <button class="btn${B.seventh ? "" : " primary"}" data-ball="dance" data-id="n">${B.seventh ? "🌌 한 번 더 추기" : "🌌 일곱째 밤 왈츠 추기"}</button>${B.seventh ? `<div class="muted" style="font-size:12px">칭호 [일곱째 밤 왈츠]를 받았어요.</div>` : ""}</div>`;
    else if (now < BALL.w7s) seventh = `<div class="notice" style="font-size:12.5px">🌌 <b>12월 13일(일) 밤 9~11시</b>에는 마지막 밤에만 열리는 「일곱째 밤 왈츠」를 출 수 있어요. 춘 학생은 한정 칭호 [일곱째 밤 왈츠]를 받아요.</div>`;
    else seventh = `<div class="panel stack"><span class="label">🌌 일곱째 밤 왈츠가 끝났어요</span><canvas id="ball-rain" width="420" height="140" class="ballrain" aria-label="별비"></canvas><div class="muted" style="font-size:12.5px"><b class="num">${n}</b>명이 마지막 왈츠를 췄어요.</div></div>`;
  }
  return `<div class="stack">${seventh}
    <div class="panel stack"><span class="label">곡 · 곡마다 내 최고 점수만 기록돼요</span>
      <div class="ballsongs">${BALL_RANKED.map(ballSongCard).join("")}</div>
      <div class="muted" style="font-size:12px">하루 ${BALL_PLAYS}판 · 시작하면 한 판이 줄어요 · 키보드 D F J K, 휴대폰은 화면의 줄을 눌러요</div></div>
    ${ballPartnerHtml()}</div>`;
}
function ballPartnerHtml(){
  const B = myBall(), on = ballOn(), P = ball.pair;
  if (B.partner || P){
    const o = B.partner || ballPartnerOf(P), name = (P && P.n && P.n[o]) || personOf(o).name, om = P && P.m && P.m[o] ? P.m[o] : {};
    return `<div class="panel stack"><span class="label">💞 내 파트너</span>
      <div class="row plink" style="gap:8px;align-items:center"${pAttr(o)}>${avatar(personOf(o, { name, house:P && P.h && P.h[o] }), 30)}<b>${esc(name)}</b></div>
      ${P ? `<div class="balltbl"><div class="muted">곡</div><div class="muted">나</div><div class="muted">파트너</div><div class="muted">호흡</div>
        ${BALL_RANKED.map(k => { const ob = (om.best || {})[k] || 0, sync = ((om.dd || {})[k] || []).some(d => B.dd[k].includes(d)); return `<div>${BALL_SONGS[k].name}</div><div class="num">${(B.best[k] || 0).toLocaleString()}</div><div class="num">${ob.toLocaleString()}</div><div>${sync ? "💞" : "·"}</div>`; }).join("")}</div>
      <div class="row" style="justify-content:space-between;font-size:14px"><span>둘의 점수</span><b class="num" style="color:var(--brass)">${ballPairTotal(P).toLocaleString()}</b></div>
      ${ballFrameReady() ? `<button class="btn primary" data-ball="frame">📸 「무도회 액자」 받기</button>` : myBall().got.frame ? `<div class="muted" style="font-size:12px">📸 무도회 액자를 받았어요.</div>` : `<div class="muted" style="font-size:12px">📸 둘 다 세 곡을 모두 추면 가구 「무도회 액자」를 받아요.</div>`}` : `<div class="muted" style="font-size:12.5px">파트너 기록을 불러오는 중…</div>`}
      <div class="muted" style="font-size:12px">짝은 무도회가 끝날 때까지 바꿀 수 없어요.</div></div>`;
  }
  const friends = typeof accepted === "function" ? accepted().map(otherOf).filter(Boolean) : [];
  const out = ball.reqOut;
  return `<div class="panel stack"><span class="label">💞 파트너 신청</span>
    <p class="muted" style="margin:0;font-size:12.5px">친구에게 파트너를 신청하고, 상대가 수락하면 짝이 돼요. 둘의 곡별 최고 점수를 더해 <b>파트너 랭킹</b>에 올라가요. 파트너가 없으면 <b>혼자 추기 랭킹</b>에 올라가고, 짝이 되면 그때까지의 점수도 파트너 점수로 이어져요. 한 번 짝이 되면 바꿀 수 없어요.</p>
    ${ball.reqIn.length ? `<span class="label">받은 신청</span>${ball.reqIn.map(r => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="row plink" style="gap:8px;align-items:center"${pAttr(r.id)}>${avatar(personOf(r.id, r), 26)}<b>${esc(r.name || personOf(r.id).name)}</b></span>
      <span class="row" style="gap:6px"><button class="btn mini primary" data-ball="accept" data-id="${esc(r.id)}" ${ball.busy || !on ? "disabled" : ""}>수락</button><button class="btn mini" data-ball="decline" data-id="${esc(r.id)}">거절</button></span></div>`).join("")}` : ""}
    ${out ? `<div class="notice row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13px"><span>💌 <b>${esc(personOf(out.to).name)}</b> 학생의 대답을 기다리는 중</span><button class="btn mini" data-ball="cancel">신청 거두기</button></div>` : ""}
    ${!out && on ? (friends.length ? `<span class="label">친구에게 신청하기</span><div class="ballfriends">${friends.map(u => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="row plink" style="gap:8px;align-items:center;min-width:0"${pAttr(u)}>${avatar(personOf(u), 24)}<span>${esc(personOf(u).name)}</span></span><button class="btn mini" data-ball="ask" data-id="${esc(u)}" ${ball.busy ? "disabled" : ""}>신청</button></div>`).join("")}</div>`
      : `<div class="muted" style="font-size:12.5px">아직 친구가 없어요. 사람들 → 친구에서 친구를 맺으면 파트너를 신청할 수 있어요.</div>`) : ""}</div>`;
}
function ballCorHtml(){
  const C = ballCorState(), on = ballOn(), B = myBall(), friends = typeof accepted === "function" ? accepted().map(otherOf).filter(Boolean) : [], L = ball.cor.list;
  return `<div class="stack">
    <div class="panel stack"><span class="label">💐 별꽃 코사지 · 하루 한 번</span>
      <p class="muted" style="margin:0;font-size:12.5px">친구의 가슴에 별꽃 코사지를 달아 주세요. 받은 코사지는 무도회 동안 프로필에 꽂혀요. 5개를 받으면 칭호 「무도회의 꽃」, 5번 달아 주면 칭호 「다정한 손길」을 받아요.</p>
      <div class="row" style="gap:14px;font-size:13.5px"><span>받은 코사지 <b class="num" style="color:var(--brass)">${L ? L.length : (B.corGot || 0)}</b></span><span>달아 준 코사지 <b class="num">${B.corN || 0}</b></span></div>
      ${C.to ? `<div class="notice" style="font-size:13px">오늘은 <b>${esc(personOf(C.to).name)}</b> 학생에게 코사지를 달아 줬어요. 내일 또 달아 줄 수 있어요.</div>` : ""}
      ${on && !C.to ? (friends.length ? `<div class="ballfriends">${friends.map(u => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="row plink" style="gap:8px;align-items:center;min-width:0"${pAttr(u)}>${avatar(personOf(u), 24)}<span>${esc(personOf(u).name)}</span></span><button class="btn mini" data-ball="cor" data-id="${esc(u)}" ${ball.busy ? "disabled" : ""}>💐 달아 주기</button></div>`).join("")}</div>`
        : `<div class="muted" style="font-size:12.5px">친구를 맺으면 코사지를 달아 줄 수 있어요.</div>`) : ""}</div>
    <div class="panel stack"><span class="label">내가 받은 코사지</span>
      ${L === null ? `<div class="muted" style="font-size:12.5px">불러오는 중…</div>` : L.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${L.map(c => `<span class="tag plink"${pAttr(c.from)}>💐 ${esc(c.name || personOf(c.from).name)} <span class="muted num">${esc((c.id || "").slice(5, 10).replace("-", "/"))}</span></span>`).join("")}</div>` : `<div class="muted" style="font-size:12.5px">아직 받은 코사지가 없어요.</div>`}</div></div>`;
}
function ballTableHtml(){
  const C = ballCookState(), B = myBall(), on = ballOn(), F = farm(), d = ballDay(), L = (ball.table.list || []).filter(x => (x.eaten || 0) < x.serv);
  const need = D => Object.entries(D.need).map(([k, n]) => `${SEEDS[k].ic} ${SEEDS[k].name} ${n} <span class="muted">(${F.crops[k] || 0})</span>`).join(" · ");
  return `<div class="stack">
    <div class="panel stack"><span class="label">🍰 연회 요리 만들기 · 하루 ${BALL_COOK_DAY}번</span>
      <p class="muted" style="margin:0;font-size:12.5px">정원에서 거둔 작물로 요리를 만들어 연회 테이블에 올려요. 다른 학생이 집어 먹으면 3시간 동안 랜덤 효과를 받아요. 내 요리가 10번 먹히면 칭호 「연회의 요리사」를 받아요.</p>
      <div class="row" style="gap:14px;font-size:13.5px"><span>오늘 올린 요리 <b class="num">${C.n}</b> / ${BALL_COOK_DAY}</span><span>내 요리를 먹은 학생 <b class="num" style="color:var(--brass)">${B.eatenBy || 0}</b>명</span></div>
      <div class="dormgrid">${Object.entries(BALL_DISH).map(([id, D]) => { const ok = on && C.n < BALL_COOK_DAY && ballDishCan(id) && !ball.busy;
        return `<div class="pick" style="cursor:default"><b style="font-weight:600">${D.ic} ${D.name}</b> <span class="muted" style="font-size:12px">· ${D.serv}명분</span><div style="font-size:12px;margin:3px 0 6px">${need(D)}</div><button class="btn mini${ok ? " primary" : ""}" data-ball="serve" data-id="${id}" ${ok ? "" : "disabled"}>만들어 올리기</button></div>`; }).join("")}</div></div>
    <div class="panel stack"><div class="row" style="justify-content:space-between;align-items:center"><span class="label">연회 테이블 · 하루 ${BALL_EAT_DAY}번 집어 먹기</span><button class="btn mini" data-ball="tableRe">새로 보기</button></div>
      <div class="muted" style="font-size:12.5px">오늘 먹은 요리 <b class="num">${ballEatState().n}</b> / ${BALL_EAT_DAY} · 같은 요리는 하루 한 번 · 새로 먹으면 효과가 새것으로 바뀌어요${ballEatState().n >= BALL_EAT_DAY ? " · 오늘은 다 먹었어요" : ""}</div>
      ${ball.table.list === null ? `<div class="muted" style="font-size:12.5px">불러오는 중…</div>` : L.length ? `<div class="stack" style="gap:6px">${L.map(T => { const D = BALL_DISH[T.dish] || { ic:"🍽️", name:"요리" }, mine = T.by === online.uid, ate = ballEatState().t.includes(T.id), ok = on && !mine && !ate && ballEatState().n < BALL_EAT_DAY && !ball.busy;
        return `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13.5px"><span class="row" style="gap:8px;align-items:center;min-width:0">${D.ic} <span><b>${D.name}</b> <span class="muted plink"${pAttr(T.by)}>· ${esc(T.name || "")}</span></span></span>
          <span class="row" style="gap:8px;align-items:center"><span class="muted num" style="font-size:12px">남은 ${T.serv - (T.eaten || 0)}</span>${mine ? `<span class="chip" style="margin:0">내 요리</span>` : `<button class="btn mini${ok ? " primary" : ""}" data-ball="eat" data-id="${esc(T.id)}" ${ok ? "" : "disabled"}>${ate ? "먹었어요" : "집어 먹기"}</button>`}</span></div>`; }).join("")}</div>`
      : `<div class="muted" style="font-size:12.5px">테이블이 비어 있어요. 첫 요리를 올려 주세요!</div>`}
      <div class="muted" style="font-size:12px">효과: ${BALL_BUFFS.map(b => b.t).join(" · ")} 중 하나</div></div></div>`;
}
function ballRankRows(kind){
  const L = kind === "pair" ? ball.top.pair : ball.top.solo; if (L === null) return `<div class="muted" style="font-size:12.5px">불러오는 중…</div>`;
  if (!L.length) return `<div class="muted" style="font-size:12.5px">아직 기록이 없어요.</div>`;
  const me2 = kind === "pair" ? (myBall().partner ? pairIdOf(online.uid, myBall().partner) : "") : online.uid;
  return `<div class="stack" style="gap:4px">${L.filter(r => r.rank <= 20).map(r => { const mine = r.id === me2, i = r.rank - 1;
    const who = kind === "pair" ? r.u.map(u => `<span class="plink"${pAttr(u)}>${esc((r.n && r.n[u]) || personOf(u).name)}</span>`).join(" <span class='muted'>&amp;</span> ") : `<span class="row plink" style="gap:6px;align-items:center"${pAttr(r.id)}>${avatar(personOf(r.id, r), 22)}${esc(r.name || personOf(r.id).name)}</span>`;
    return `<div class="row ballrank${mine ? " mine" : ""}" style="justify-content:space-between;align-items:center;gap:8px;font-size:13.5px"><span class="row" style="gap:8px;align-items:center;min-width:0"><span class="num muted" style="width:20px">${i < 3 ? ["🥇","🥈","🥉"][i] : i + 1}</span>${who}${mine ? ` <span class="chip" style="margin:0">나</span>` : ""}</span><b class="num">${Math.round((kind === "pair" ? r.total : r.solo) || 0).toLocaleString()}</b></div>`; }).join("")}</div>`;
}
function ballRankHtml(){
  const r = ballMyRank();
  return `<div class="panel stack">
    <div class="row" style="gap:6px"><button class="pick" data-ball="rk" data-id="pair" aria-pressed="${ball.rk === "pair"}">💞 파트너 랭킹</button><button class="pick" data-ball="rk" data-id="solo" aria-pressed="${ball.rk === "solo"}">🕯️ 혼자 추기 랭킹</button><button class="btn mini" data-ball="rankRe" style="margin-left:auto">새로 보기</button></div>
    ${r.loaded ? `<div class="notice" style="font-size:13px">나는 <b>${r.kind === "pair" ? "파트너" : "혼자 추기"} 랭킹</b>${r.rank ? ` <b style="color:var(--brass)" class="num">${r.rank}위</b>` : " 20위 밖"}이에요.</div>` : ""}
    ${ballRankRows(ball.rk)}
    <div class="stack" style="gap:3px;font-size:12.5px"><span class="label">보상 (두 랭킹 각각 · 12월 13일 자정에 확정 · 같은 점수는 같은 순위)</span>
      <div>· 1~3위: 금화 ${BALL_RW.top3.gold} · 가구 「얼음 피아노」 · 칭호 「별빛 무도회의 주인공」</div>
      <div>· 4~10위: 금화 ${BALL_RW.top10.gold} · 칭호 「우아한 한 쌍」(파트너) / 「빛나는 독무」(혼자 추기)</div>
      <div class="muted">· 한 곡이라도 추면 가구 「별빛 샹들리에」와 칭호 「무도회의 손님」 · 파트너 랭킹 보상은 두 사람이 각자 받아요</div></div></div>`;
}
function ballFinaleHtml(){
  const B = myBall(), r = ballMyRank(), cl = ballClaimable(), n = (ball.root && ball.root.seventh) || 0;
  return `<div class="panel stack ballfinale"><span class="label">🌠 무도회가 끝났어요</span>
    <canvas id="ball-rain" width="420" height="150" class="ballrain" aria-label="별비"></canvas>
    <p class="muted" style="margin:0;font-size:13px">일곱째 밤, <b class="num">${n}</b>명이 마지막 왈츠를 췄고 학원 하늘에 별비가 내렸어요. 함께해 줘서 고마워요!</p>
    ${!r.exact && !B.got.rank ? `<div class="muted" style="font-size:12.5px">최종 순위를 확인하는 중…</div>`
      : B.got.rank ? `<div class="notice" style="font-size:13px">🏆 순위 보상을 받았어요.</div>`
      : cl ? `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span>${cl.kind === "pair" ? "파트너" : "혼자 추기"} 랭킹 <b class="num" style="color:var(--brass)">${cl.rank}위</b></span><button class="btn primary" data-ball="claim">보상 받기</button></div>`
      : `<div class="muted" style="font-size:12.5px">${r.rank ? `${r.kind === "pair" ? "파트너" : "혼자 추기"} 랭킹 ${r.rank}위로 무도회를 마쳤어요.` : "다음 무도회에서 만나요."}</div>`}</div>`;
}
// 별비: 일곱째 밤 왈츠를 춘 학생 수만큼 많이
function ballRainStart(){
  cancelAnimationFrame(ball.rainRaf);
  const cv = document.getElementById("ball-rain"); if (!cv) return;
  const c = cv.getContext("2d"), W = cv.width, H = cv.height, n = Math.min(260, 12 + ((ball.root && ball.root.seventh) || 0) * 8), r = bgRng(77);
  const st = Array.from({ length:n }, () => ({ x:r() * W * 1.4, y:r() * H, v:.6 + r() * 1.6, l:4 + r() * 12, c:r() < .3 ? "#ffd56b" : r() < .5 ? "#cfe0ff" : "#ffffff" }));
  const loop = () => { if (!document.body.contains(cv)) return;
    c.fillStyle = "rgba(13,11,36,0.35)"; c.fillRect(0, 0, W, H);
    for (const s of st){ s.x -= s.v * .7; s.y += s.v; if (s.y > H + 10 || s.x < -10){ s.y = -10; s.x = r() * W * 1.4; }
      c.strokeStyle = s.c; c.globalAlpha = .7; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x + s.l * .7, s.y - s.l); c.stroke(); c.globalAlpha = 1; c.fillStyle = s.c; c.fillRect(s.x - .5, s.y - .5, 1.5, 1.5); }
    ball.rainRaf = requestAnimationFrame(loop); };
  c.fillStyle = "#0d0b24"; c.fillRect(0, 0, W, H); loop();
}

/* ---- 탭 배지 · 시계 ---- */
function ballBadge(){
  if (!me || !ballVisible()) return 0;
  const B = myBall(); return (ballOn() && !B.env ? 1 : 0) + (B.partner ? 0 : ball.reqIn.length) + (ballClaimable() ? 1 : 0) + (ballFrameReady() ? 1 : 0);
}
function ballTick(){
  if (!me || !online.uid || !online.db) return;
  const on = ballOn();
  if (ball.wasOn !== null && ball.wasOn !== on) render(); else if (ball.wasOn === null && on) renderTabs();
  ball.wasOn = on;
  // 무도회 탭 밖에서도 받은 신청을 가끔 확인 (배지용)
  if (on && !ball.watching && !myBall().partner && Date.now() - ball.inAt > 10 * 60000){ ball.inAt = Date.now();
    ballCol("req").where("to", "==", online.uid).get().then(qs => { ball.reqIn = qs.docs.map(d => ({ id:d.id, ...d.data() })); renderTabs(); }).catch(() => {}); }
  if (ballEnded() && ballVisible() && !myBall().got.rank && !ball.top.pair) ballTopLoad();
}
setInterval(ballTick, 30000); setTimeout(ballTick, 4000);

document.addEventListener("click", ev => {
  if (!me) return;
  const b = ev.target.closest && ev.target.closest("[data-ball]"); if (!b || b.disabled) return;
  const a = b.dataset.ball, id = b.dataset.id, B = myBall();
  if (a === "env"){ tab = "ball"; ball.envOpen = true; render(); scrollTo(0, 0); }
  else if (a === "open"){ ball.envOpen = true; render(); }
  else if (a === "enter"){ B.env = 1; ball.envOpen = false; save(); render(); scrollTo(0, 0); }
  else if (a === "sub"){ ball.sub = id; render(); }
  else if (a === "rk"){ ball.rk = id; render(); }
  else if (a === "rankRe"){ ballTopLoad(true); }
  else if (a === "tableRe"){ ballTableLoad(true); }
  else if (a === "dance") ballDance(id);
  else if (a === "ask") ballRequest(id);
  else if (a === "cancel") ballCancel();
  else if (a === "accept") ballAccept(id);
  else if (a === "decline") ballDecline(id);
  else if (a === "cor") ballCorsage(id);
  else if (a === "serve") ballServe(id);
  else if (a === "eat") ballEat(id);
  else if (a === "claim") ballClaim();
  else if (a === "frame") ballFrameClaim();
});

/* ---- 가구 (방 꾸미기) ---- */
Object.assign(FURN, {
  ball_chandelier:{ name:"별빛 샹들리에", kind:"floor", w:1, d:1, h:54, pts:5, tag:"light", src:"event", ev:"별빛 무도회 참여" },
  ball_frame:     V("frame", { name:"무도회 액자", pts:5, src:"event", ev:"별빛 무도회 · 파트너와 세 곡 완주", pal:{ bg:"#1a2550", star:"#f2f4ff", line:"#9fb3dc", rim:"#e3e8f5" } }),
  ball_piano:     { name:"얼음 피아노", kind:"floor", w:2, d:1, h:24, pts:7, src:"event", ev:"별빛 무도회 랭킹 1~3위" },
  ball_candle:    { name:"무도회 촛대", kind:"floor", w:1, d:1, h:30, pts:4, tag:"light", price:450, src:"limited", ball:true },
  ball_wreath:    { name:"눈꽃 리스",   kind:"wall",  s:1, z0:26, z1:42, pts:3, price:380, src:"limited", ball:true },
});
FURN_ORDER.push("ball_chandelier", "ball_frame", "ball_piano", "ball_candle", "ball_wreath");
// 무도회 주간 주말(12/12~13)에는 가구점에 무도회 한정 가구가 함께 진열된다
function ballShopExtra(){ const t = Date.now(); return (BALL_TEST ? ballOn(t) : t >= BALL.start && t < BALL.end) ? ["ball_candle", "ball_wreath"] : []; }

/* ---- 칭호 ---- */
const BALL_EV = "겨울 별빛 무도회";
TITLES.push(
  { id:"ball_guest",   event:true, group:"이벤트", evName:BALL_EV, name:"무도회의 손님",         how:"별빛 무도회에서 한 곡 추기",                     goal:1,  cur:() => ballReal().n ? 1 : 0 },
  { id:"ball_fc",      event:true, group:"이벤트", evName:BALL_EV, name:"흐트러짐 없는 스텝",    how:"무도회 곡 하나를 미스 없이 끝까지 추기",          goal:1,  cur:() => ballReal().fc ? 1 : 0 },
  { id:"ball_flower",  event:true, group:"이벤트", evName:BALL_EV, name:"무도회의 꽃",           how:"별꽃 코사지 5개 받기",                            goal:5,  cur:() => ballReal().corGot || 0 },
  { id:"ball_kind",    event:true, group:"이벤트", evName:BALL_EV, name:"다정한 손길",           how:"친구에게 별꽃 코사지 5번 달아 주기",               goal:5,  cur:() => ballReal().corN || 0 },
  { id:"ball_cook",    event:true, group:"이벤트", evName:BALL_EV, name:"연회의 요리사",         how:"내가 올린 연회 요리가 10번 먹히기",                goal:10, cur:() => ballReal().eatenBy || 0 },
  { id:"ball_seventh", event:true, group:"이벤트", evName:BALL_EV, name:"일곱째 밤 왈츠",        how:"12월 13일 밤 9~11시에 일곱째 밤 왈츠 추기",        goal:1,  cur:() => ballReal().seventh ? 1 : 0 },
  { id:"ball_star",    event:true, group:"이벤트", evName:BALL_EV, name:"별빛 무도회의 주인공",  how:"파트너 또는 혼자 추기 랭킹 1~3위",                 goal:1,  cur:() => ballReal().rank && ballReal().rank <= 3 ? 1 : 0 },
  { id:"ball_pair10",  event:true, group:"이벤트", evName:BALL_EV, name:"우아한 한 쌍",          how:"파트너 랭킹 10위 안",                              goal:1,  cur:() => ballReal().rankKind === "pair" && ballReal().rank <= 10 ? 1 : 0 },
  { id:"ball_solo10",  event:true, group:"이벤트", evName:BALL_EV, name:"빛나는 독무",           how:"혼자 추기 랭킹 10위 안",                           goal:1,  cur:() => ballReal().rankKind === "solo" && ballReal().rank <= 10 ? 1 : 0 },
);
