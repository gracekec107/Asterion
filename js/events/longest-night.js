/* ============ 가장 긴 밤 (학원 공동 이벤트 · 11월 9일 ~ 15일) ============
   1년 중 밤이 가장 길게 느껴지는 일주일. 학생 모두가 별빛 등불을 밝혀 학원을 지킨다.
   - 오늘의 등불: 하루 한 번 무료로 밝히고, 한 줄 소원을 남길 수 있다 (소원의 벽에 이름 없이 뜬다).
   - 별빛 심지: 활동·전투에서 줍는다. 밤(18시~6시)에는 두 배. 심지 3개로 등불 하나를 더 밝힌다.
   - 학원 전체 등불이 목표의 30% · 60% · 100%에 닿을 때마다 모두에게 보상 (등불을 3개 이상 밝힌 학생). */
const LN_ID = "LONGNIGHT-2026";
const LN_TXT = "1년 중 밤이 가장 길게 드리우는 일주일이에요. 별빛이 가장 오래 머무는 이 밤, 학생 모두가 별빛 등불을 밝혀 아스테리온을 지켜요.";
const LN_WICK = 3, LN_WISH_LEN = 40, LN_MIN_CLAIM = 3;
const LN_DAILY_RW = { gold:50 };
// 모두의 목표 5단계. 받은 기록은 id로 남긴다 (예전 3단계 기록은 숫자 0·1·2로 남아 있어 새 단계와 겹치지 않는다)
const LN_GOALS = [
  { id:"n20",  p:.2, name:"첫 번째 등불",      rw:{ gold:300, dust:5 } },
  { id:"n40",  p:.4, name:"작은 불빛들",       rw:{ gold:400, item:{ elixir:1 } } },
  { id:"n60",  p:.6, name:"밤을 건너는 빛",    rw:{ gold:600, dust:10 } },
  { id:"n80",  p:.8, name:"새벽을 기다리며",   rw:{ gold:800, item:{ elixir:2 } } },
  { id:"n100", p:1,  name:"가장 긴 밤의 새벽", rw:{ gold:1200, mats:{ nectar:15 } }, egg:"star", title:true },
];
const LN_OLD_TOP = 2;   // 예전 100% 보상(별빛 알 포함)을 이미 받았으면 새 100%에서는 알을 또 주지 않는다
function lnOn(t){ t = t || Date.now(); return t >= LN.start && t < LN.end; }
function lnShown(t){ t = t || Date.now(); return t < LN.end + 3*86400000; }
function lnDay(t){ return Math.floor(((t || Date.now()) + 9*3600000) / 86400000); }
function lnNight(t){ const h = new Date((t || Date.now()) + 9*3600000).getUTCHours(); return h >= 18 || h < 6; }
function lnKst(t){ const d = new Date(t + 9*3600000); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; }
function myLn(){ if (!me.ln || me.ln.id !== LN_ID) me.ln = { id:LN_ID, wick:0, total:0, lit:0, nights:[], claimed:[], wish:"", wishAt:0 }; return me.ln; }
const ln = { gauge:null, glist:[], gunsubs:[], pushedN:"", pushedAt:0, pushTimer:null, wish:"", newWish:false };

// 별빛 심지 줍기 (활동·전투 보상에 붙는다). 밤에는 두 배
function lnGain(n){
  if (!me || !lnOn() || !(n > 0)) return 0;
  const L = myLn(); n = Math.round(n) * (lnNight() ? 2 : 1); L.wick += n; L.total += n; bump("lnWick", n); return n;
}
function lnLitToday(){ return !!(me && me.ln && me.ln.id === LN_ID && me.ln.nights.includes(lnDay())); }
function lnLight(){
  if (!lnOn() || lnLitToday()) return;
  const L = myLn(), wish = String(ln.wish || "").trim().slice(0, LN_WISH_LEN);
  L.nights = [...L.nights, lnDay()]; L.lit += 1; if (wish){ L.wish = wish; L.wishAt = Date.now(); ln.newWish = true; }
  giveRw(LN_DAILY_RW); bump("lnNights"); ln.wish = "";
  pushLog("가장 긴 밤: 오늘의 등불을 밝힘");
  lnPush(true); save(); render(); toast(`🕯️ 오늘의 등불을 밝혔어요. ${rwText(LN_DAILY_RW)}${wish ? " · 소원이 소원의 벽에 걸렸어요" : ""}`);
}
function lnBurn(k){
  const L = myLn(), can = Math.floor(L.wick / LN_WICK); k = Math.min(can, Math.max(1, Math.round(k) || 1));
  if (!lnOn() || !can || !k) return;
  L.wick -= k * LN_WICK; L.lit += k; bump("lnLit", k);
  pushLog(`가장 긴 밤: 별빛 심지로 등불 ${k}개를 밝힘`);
  lnPush(); save(); render(); toast(`🕯️ 등불 ${k}개를 더 밝혔어요.`);
}
function lnPush(force){
  if (!online.db || !online.uid || !me || !lnOn()) return;
  const L = myLn(), sig = `${L.lit}|${L.wishAt}`; if (sig === ln.pushedN || !L.lit) return;
  const wait = 20000 - (Date.now() - ln.pushedAt);
  if (!force && wait > 0){ if (!ln.pushTimer) ln.pushTimer = setTimeout(() => { ln.pushTimer = null; lnPush(true); }, wait); return; }
  ln.pushedAt = Date.now(); ln.pushedN = sig;
  const doc = { n:Math.min(5000, L.lit), name:me.name, house:me.house, at:Date.now(), wish:L.wish || "", wishAt:L.wishAt || 0 };
  if (ln.newWish){ doc.wishHidden = false; ln.newWish = false; }   // 새 소원을 걸 때만 다시 보이게
  online.db.doc(`festivals/${LN_ID}/c/${online.uid}`).set(doc, { merge:true })
    .catch(e => { ln.pushedN = ""; console.warn("등불 기록을 저장하지 못했어요:", e && e.code); });
}
function lnWatch(on){
  const db = online.db; if (!db) return;
  if (on && !ln.gunsubs.length && lnShown() && Date.now() >= LN.start){
    ln.gunsubs.push(db.doc(`festivals/${LN_ID}`).onSnapshot(sn => { ln.gauge = sn.exists ? sn.data() : null; if (!sn.exists && lnOn()) lnEnsure(); lnRefresh(); }, e => console.warn("등불 현황을 불러오지 못했어요:", e && e.code)));
    ln.gunsubs.push(db.collection(`festivals/${LN_ID}/c`).onSnapshot(qs => { ln.glist = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); lnRefresh(); }, e => console.warn("등불 기록을 불러오지 못했어요:", e && e.code)));
    if (me && lnOn()) lnPush(true);
  } else if (!on && ln.gunsubs.length){ ln.gunsubs.forEach(u => u()); ln.gunsubs = []; }
}
let lnEnsuring = false;
async function lnEnsure(){
  if (lnEnsuring) return; lnEnsuring = true;
  try { const ref = online.db.doc(`festivals/${LN_ID}`), sn = await ref.get();
    if (!sn.exists){ const now = Date.now(), active = 1 + opponents().filter(o => now - lastSeenOf(o) < 7*86400000).length;
      await ref.set({ target:Math.max(LN_TARGET_MIN, active * LN_PER), players:active, createdAt:now, createdBy:online.uid }); } }
  catch(e){ console.warn("등불 목표를 열지 못했어요:", e && e.code); }
  lnEnsuring = false;
}
// 모두의 목표: 운영자가 정한 값이 있으면 그것, 없으면 이벤트를 열 때 센 학생 수 × LN_PER (최소 LN_TARGET_MIN)
const LN_PER = 80, LN_TARGET_MIN = 800;
function lnTarget(){
  const g = ln.gauge || {}, a = Number(g.adminTarget);
  if (a > 0) return Math.round(a);
  return Math.max(LN_TARGET_MIN, Math.round((Number(g.players) || 1) * LN_PER));
}
async function lnSetTarget(){
  if (!notice.admin || !online.db) return;
  const v = Math.round(Number((document.getElementById("ln-target") || {}).value));
  if (!(v > 0 && v <= 1000000)){ toast("1 이상의 숫자를 넣어 주세요."); return; }
  try { await online.db.doc(`festivals/${LN_ID}`).update({ adminTarget:v }); if (ln.gauge) ln.gauge.adminTarget = v; toast(`모두의 목표를 등불 ${v.toLocaleString()}개로 바꿨어요.`); lnRefresh(); }
  catch(e){ toast("바꾸지 못했어요. Firestore 규칙을 다시 게시했는지 확인해 주세요."); }
}
function lnGoalClaims(){
  if (!me || !me.ln || me.ln.id !== LN_ID || !ln.gauge) return [];
  const L = me.ln, tot = festSum(ln.glist), T = lnTarget(), out = [];
  LN_GOALS.forEach((g, i) => { if (tot >= T * g.p && L.lit >= LN_MIN_CLAIM && !L.claimed.includes(g.id)) out.push(i); });
  return out;
}
function lnGoalClaim(i){
  if (!lnGoalClaims().includes(i)) return;
  const g = LN_GOALS[i], L = myLn(); L.claimed = [...L.claimed, g.id];
  giveRw(g.rw); const extra = [];
  if (g.egg && !L.claimed.includes(LN_OLD_TOP)){ addEgg(g.egg); extra.push(EGGS[g.egg].name + " 1"); }
  if (g.title) bump("lnGoal");
  pushLog(`가장 긴 밤 「${g.name}」 보상`);
  save(); render(); toast(`가장 긴 밤 보상: ${rwText(g.rw)}${extra.length ? " · " + extra.join(" · ") : ""}`);
}
function lnRefresh(){ if (tab === "night" && !battle) render(); else renderTabs(); }
function lnBadge(){ return me && lnShown() ? (lnOn() && !lnLitToday() ? 1 : 0) + lnGoalClaims().length + (typeof lnUnreadReplies === "function" ? lnUnreadReplies() : 0) : 0; }
function lnAgo(t){ const m = Math.max(0, Math.floor((Date.now() - t) / 60000)); return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; }
async function lnHideWish(uid){
  if (!notice.admin || !online.db) return;
  try { await online.db.doc(`festivals/${LN_ID}/c/${uid}`).update({ wishHidden:true }); toast("소원을 가렸어요."); }
  catch(e){ toast("가리지 못했어요. Firestore 규칙을 다시 게시했는지 확인해 주세요."); }
}
async function lnUnhideWish(uid){
  if (!notice.admin || !online.db) return;
  const x = ln.glist.find(g => g.id === uid); if (x) x.wishHidden = false;
  try { await online.db.doc(`festivals/${LN_ID}/c/${uid}`).update({ wishHidden:false }); toast("소원을 다시 걸었어요."); lnRefresh(); }
  catch(e){ if (x) x.wishHidden = true; toast("되돌리지 못했어요. Firestore 규칙을 다시 게시했는지 확인해 주세요."); lnRefresh(); }
}

/* ---- 소원 쪽지: 소원의 벽에서 쪽지 하나를 뜯어 답 쪽지를 보낸다 (쪽지 하나에 한 사람만) ----
   lnreplies/{소원 주인 uid}_{소원 시각} 문서 하나 = 답 쪽지 하나. 문서는 처음 만든 사람만 만들 수 있다 (규칙: create만 허용). */
const LN_REPLY_LEN = 80, LN_REPLY_DAILY = 3, LN_REPLY_RW = { gold:30 };
function lnKey(uid, wishAt){ return `${uid}_${Math.round(Number(wishAt) || 0)}`; }
function lnRepliesTo(){ return (ln.replies || []).filter(r => r.to === online.uid).sort((a, b) => (b.at || 0) - (a.at || 0)); }
function lnRepliesFrom(){ return (ln.replies || []).filter(r => r.from === online.uid).sort((a, b) => (b.at || 0) - (a.at || 0)); }
function lnUnreadReplies(){ return lnRepliesTo().filter(r => !r.read).length; }
function lnRepliedToday(){ const L = me && me.ln && me.ln.id === LN_ID ? me.ln : null; return L && L.rep && L.rep.day === lnDay() ? L.rep.n : 0; }
function lnReplyWatch(on){
  const db = online.db; if (!db || !online.uid) return;
  if (on && !ln.rUnsubs){
    const put = (side) => qs => { ln.rmap = ln.rmap || {}; const first = !ln.rmap[side]; ln.rmap[side] = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
      if (side === "to") ln.rmap.to.filter(r => !r.read).forEach(r => notify(`lnr:${r.id}`, "📜", "소원에 답 쪽지가 도착했어요", r.text || "", { tab:"night" }, first ? null : "board"));
      const seen = new Map(); [...(ln.rmap.to || []), ...(ln.rmap.from || [])].forEach(r => seen.set(r.id, r)); ln.replies = [...seen.values()]; lnRefresh(); };
    ln.rUnsubs = [
      db.collection("lnreplies").where("to", "==", online.uid).onSnapshot(put("to"), e => console.warn("답 쪽지를 불러오지 못했어요:", e && e.code)),
      db.collection("lnreplies").where("from", "==", online.uid).onSnapshot(put("from"), e => console.warn("보낸 쪽지를 불러오지 못했어요:", e && e.code)),
    ];
  }
}
function lnTornWatch(on){   // 소원의 벽에서 어떤 쪽지가 이미 뜯겼는지 (소원 탭을 볼 때만)
  const db = online.db; if (!db) return;
  if (on && !ln.tUnsub) ln.tUnsub = db.collection("lnreplies").onSnapshot(qs => { ln.torn = new Set(qs.docs.filter(d => d.exists).map(d => d.id)); lnRefresh(); }, e => console.warn("쪽지 현황을 불러오지 못했어요:", e && e.code));
  else if (!on && ln.tUnsub){ ln.tUnsub(); ln.tUnsub = null; }
}
async function lnSendReply(){
  const w = ln.tear; if (!w || !online.db || ln.rBusy) return;
  const text = String(ln.reply || "").trim().slice(0, LN_REPLY_LEN);
  if (!text){ ln.rErr = "답 쪽지에 한마디를 적어 주세요."; render(); return; }
  if (lnRepliedToday() >= LN_REPLY_DAILY){ ln.rErr = `답 쪽지는 하루에 ${LN_REPLY_DAILY}장까지 보낼 수 있어요.`; render(); return; }
  ln.rBusy = true; ln.rErr = ""; render();
  const key = lnKey(w.id, w.wishAt), ref = online.db.doc(`lnreplies/${key}`);
  try {
    await online.db.runTransaction(async tx => {
      const sn = await tx.get(ref); if (sn.exists) throw Object.assign(new Error("taken"), { code:"taken" });
      tx.set(ref, { to:w.id, from:online.uid, fromHouse:me.house, wish:String(w.wish || "").slice(0, LN_WISH_LEN), wishAt:Math.round(Number(w.wishAt) || 0), text, at:Date.now(), read:false, thanks:false });
    });
    const L = myLn(); L.rep = L.rep && L.rep.day === lnDay() ? { day:L.rep.day, n:L.rep.n + 1 } : { day:lnDay(), n:1 };
    giveRw(LN_REPLY_RW); bump("lnReply"); pushLog("가장 긴 밤: 소원 쪽지에 답장을 보냄");
    ln.tear = null; ln.reply = ""; save(); toast(`📜 답 쪽지를 보냈어요. ${rwText(LN_REPLY_RW)}`);
  } catch(e){
    ln.rErr = e && (e.code === "taken" || e.code === "permission-denied") ? "앗, 다른 학생이 먼저 이 쪽지를 뜯어 갔어요." : "보내지 못했어요. 잠시 뒤에 다시 해 주세요.";
    if (e && e.code === "taken") ln.tear = null;
  }
  ln.rBusy = false; render();
}
async function lnMarkRead(){
  const db = online.db; if (!db) return;
  for (const r of lnRepliesTo().filter(r => !r.read)) db.doc(`lnreplies/${r.id}`).update({ read:true }).catch(() => {});
}
async function lnThank(id){
  const r = lnRepliesTo().find(x => x.id === id); if (!r || r.thanks || !online.db) return;
  try { await online.db.doc(`lnreplies/${id}`).update({ thanks:true, read:true }); toast("♡ 고마운 마음을 전했어요."); } catch(e){ toast("전하지 못했어요."); }
}
function lnReplyPanel(){
  const to = lnRepliesTo(), from = lnRepliesFrom(); if (!to.length && !from.length) return "";
  if (to.some(r => !r.read)) setTimeout(lnMarkRead, 1500);
  return `<div class="panel stack"><span class="label">📬 소원 쪽지</span>
    ${to.length ? `<div class="stack" style="gap:6px"><span class="muted" style="font-size:12.5px">내 소원에 온 답 쪽지 · 누가 보냈는지는 비밀이에요</span>${to.map(r => `<div class="lnwish">
      <span class="muted" style="font-size:11.5px">내 소원 「${esc(r.wish || "")}」에</span><span>${esc(r.text)}</span>
      <span class="row" style="gap:8px;align-items:center;font-size:11.5px"><span class="muted">${lnAgo(r.at || Date.now())}${r.read ? "" : " · <b style='color:var(--brass)'>새 쪽지</b>"}</span>${r.thanks ? `<span class="muted">♡ 고마움을 전했어요</span>` : `<button class="linkbtn" data-ln="thank" data-id="${esc(r.id)}">♡ 고마워요</button>`}</span></div>`).join("")}</div>` : ""}
    ${from.length ? `<div class="stack" style="gap:6px"><span class="muted" style="font-size:12.5px">내가 보낸 답 쪽지</span>${from.map(r => `<div class="lnwish">
      <span class="muted" style="font-size:11.5px">소원 「${esc(r.wish || "")}」에</span><span>${esc(r.text)}</span>
      <span class="muted" style="font-size:11.5px">${lnAgo(r.at || Date.now())}${r.thanks ? " · <b style='color:var(--brass)'>♡ 고맙다는 답이 왔어요</b>" : ""}</span></div>`).join("")}</div>` : ""}
  </div>`;
}
function lnWishCard(w, now){
  const key = lnKey(w.id, w.wishAt), mine = w.id === online.uid, torn = ln.torn && ln.torn.has(key), open = ln.tear && lnKey(ln.tear.id, ln.tear.wishAt) === key;
  const canTear = lnOn() && !mine && !torn && !ln.tear && lnRepliedToday() < LN_REPLY_DAILY;
  return `<div class="lnwish${torn && !mine ? " torn" : ""}${open ? " open" : ""}"><span>${esc(w.wish)}</span>
    <span class="row" style="gap:8px;align-items:center;font-size:11px"><span class="muted">${lnAgo(w.wishAt || w.at || now)}</span>
      ${mine ? `<span class="muted">내 소원${torn ? " · 누군가 답 쪽지를 보냈어요" : ""}</span>` : torn ? `<span class="muted">📜 이미 뜯겨 나간 쪽지</span>` : canTear ? `<button class="linkbtn" data-ln="tear" data-uid="${esc(w.id)}">쪽지 뜯기</button>` : ""}
      ${notice.admin ? `<button class="linkbtn" data-ln="hide" data-uid="${esc(w.id)}">가리기</button>` : ""}</span>
    ${open ? `<div class="stack" style="gap:6px;margin-top:4px"><textarea id="ln-reply" maxlength="${LN_REPLY_LEN}" rows="2" placeholder="이 소원에 건네고 싶은 한마디 (${LN_REPLY_LEN}자 · 이름 없이 전해져요)" style="width:100%">${esc(ln.reply || "")}</textarea>
      ${ln.rErr ? `<div class="muted" style="font-size:12px;color:var(--bad)">${esc(ln.rErr)}</div>` : ""}
      <div class="row" style="gap:6px;justify-content:flex-end"><button class="btn mini" data-ln="untear">다시 붙이기</button><button class="btn mini primary" data-ln="reply" ${ln.rBusy ? "disabled" : ""}>답 쪽지 보내기</button></div></div>` : ""}
  </div>`;
}

function lnView(){
  lnWatch(true); lnReplyWatch(true); lnTornWatch(true);
  const now = Date.now(), on = lnOn(), L = me.ln && me.ln.id === LN_ID ? me.ln : (on ? myLn() : null);
  const tot = festSum(ln.glist), T = lnTarget(), cl = lnGoalClaims(), night = lnNight();
  const days = Array.from({ length:Math.round((LN.end - LN.start) / 86400000) }, (_, i) => lnDay(LN.start) + i);
  const ranks = ln.glist.slice().sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 10);
  const hiddenWishes = notice.admin ? ln.glist.filter(x => x.wish && x.wishHidden).sort((a, b) => (b.wishAt || 0) - (a.wishAt || 0)) : [];
  const wishes = ln.glist.filter(x => x.wish && !x.wishHidden).sort((a, b) => (b.wishAt || 0) - (a.wishAt || 0)).slice(0, 40);
  const goalRow = (g, i) => { const reached = ln.gauge && tot >= T * g.p, got = L && L.claimed.includes(g.id), can = cl.includes(i);
    return `<div class="fgoal${reached ? " ok" : ""}"><div><b>${g.name}</b> <span class="muted num" style="font-size:12px">등불 ${Math.round(T * g.p).toLocaleString()}개</span>
      <div class="muted" style="font-size:12.5px">${rwText(g.rw)}${g.egg ? ` · ${EGGS[g.egg].name}` : ""}${g.title ? " · 칭호 「가장 긴 밤의 새벽」" : ""}</div></div>
      ${got ? `<span class="chip on" style="margin:0">받음</span>` : can ? `<button class="btn mini primary" data-ln="goal" data-i="${i}">보상 받기</button>` : `<span class="muted" style="font-size:12px;white-space:nowrap">${reached ? `등불 ${LN_MIN_CLAIM}개부터` : "아직"}</span>`}</div>`; };
  const when = now < LN.start ? `시작까지 ${fmtLeftLong(LN.start - now)}` : on ? `새벽까지 ${fmtLeftLong(LN.end - now)}` : "밤이 지나갔어요";
  return `<section class="stack">
    <div class="panel stack festhero lnhero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
        <div><div class="label">학원 · ${lnKst(LN.start)} ~ ${lnKst(LN.end - 1)}</div><h2 class="ctitle" style="margin:2px 0 0">🕯️ 가장 긴 밤</h2></div>
        <div style="text-align:right;flex:none"><div class="num" style="font-size:15px;color:var(--brass)">${when}</div>${on ? `<div class="muted" style="font-size:12px">${night ? "🌙 지금은 밤 · 심지 2배" : "☀️ 낮 · 18시부터 밤"}</div>` : ""}</div></div>
      <p class="muted" style="margin:0;max-width:64ch">${LN_TXT}</p>
      ${L ? `<div class="row" style="gap:16px;flex-wrap:wrap">
        <div><div class="muted" style="font-size:12px">가진 별빛 심지</div><div class="num" style="font-size:22px;color:var(--brass)">✦ ${L.wick}</div></div>
        <div><div class="muted" style="font-size:12px">내가 밝힌 등불</div><div class="num" style="font-size:22px">🕯️ ${L.lit}</div></div>
        <div><div class="muted" style="font-size:12px">등불을 밝힌 밤</div><div class="lnnights">${days.map(d => `<i class="${L.nights.includes(d) ? "on" : ""}${d === lnDay() ? " today" : ""}" title="${lnKst((d * 86400000) - 9*3600000)}"></i>`).join("")}</div></div></div>` : ""}
    </div>
    ${on && L ? `<div class="panel stack"><span class="label">🕯️ 오늘의 등불</span>
      ${lnLitToday() ? `<p style="margin:0">오늘 밤의 등불을 밝혔어요. 내일 밤에 또 만나요.${L.wish ? ` <span class="muted">· 내 소원: 「${esc(L.wish)}」</span>` : ""}</p>`
        : `<p class="muted" style="margin:0;font-size:13px">하루 한 번 무료로 등불을 밝힐 수 있어요. 한 줄 소원을 남기면 이름 없이 소원의 벽에 걸려요. (밝히면 ${rwText(LN_DAILY_RW)})</p>
        <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">소원 (선택 · ${LN_WISH_LEN}자)</span><input type="text" id="ln-wish" maxlength="${LN_WISH_LEN}" placeholder="예: 다음 시험도 무사히 지나가기를" value="${esc(ln.wish)}" style="max-width:none"></label>
        <div><button class="btn primary" data-ln="light">등불 밝히기</button></div>`}
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--ink-3);padding-top:8px">
        <span style="font-size:13px">별빛 심지 ${LN_WICK}개로 등불 하나 더</span>
        <button class="btn mini" data-ln="burn" data-n="1" ${L.wick < LN_WICK ? "disabled" : ""}>1개</button>
        <button class="btn mini primary" data-ln="burn" data-n="${Math.floor(L.wick / LN_WICK)}" ${L.wick < LN_WICK ? "disabled" : ""}>모두 (${Math.floor(L.wick / LN_WICK)}개)</button></div>
      <div class="muted" style="font-size:12.5px">심지 줍는 법 · 활동 15분마다 1개 (한 번에 최대 8개) · 전투 승리 1개 · 레이드·클럽 원정 2개 · 인연의 미궁 돌파 3개 · 성좌의 탑 1층마다 1개 · <b style="color:var(--vellum)">밤 18시~새벽 6시에는 두 배</b></div>
    </div>` : ""}
    ${now >= LN.start ? `<div class="panel stack"><span class="label">✨ 학원의 등불 · 모두의 목표</span>
      ${ln.gauge ? `<div class="row" style="justify-content:space-between;align-items:baseline"><span class="muted" style="font-size:12.5px">학원 모두가 밝힌 등불</span><span class="num">${tot.toLocaleString()} / ${T.toLocaleString()}</span></div>
        <div class="gauge festgauge" style="height:10px"><i style="width:${Math.min(100, tot / T * 100)}%;background:linear-gradient(90deg,#3d4a8a,var(--brass))"></i>${LN_GOALS.map(g => `<b style="left:${g.p * 100}%"></b>`).join("")}</div>
        <div class="stack" style="gap:6px">${LN_GOALS.map(goalRow).join("")}</div>
        <div class="muted" style="font-size:12px">목표에 닿으면 등불을 ${LN_MIN_CLAIM}개 이상 밝힌 학생 모두가 보상을 받아요. 이벤트가 끝난 뒤 3일 동안 받을 수 있어요.</div>
        ${notice.admin ? `<div class="row" style="gap:6px;align-items:center;font-size:12.5px"><span class="muted">운영자 · 목표 등불 수</span><input type="number" id="ln-target" min="1" value="${T}" style="width:110px"><button class="btn mini" data-ln="target">바꾸기</button><span class="muted">(학생 ${Number(ln.gauge.players) || 1}명 기준 기본값 ${Math.max(LN_TARGET_MIN, (Number(ln.gauge.players) || 1) * LN_PER).toLocaleString()})</span></div>` : ""}` : `<p class="muted" style="margin:0">등불을 준비하는 중이에요…</p>`}
    </div>` : ""}
    ${wishes.length ? `<div class="panel stack"><span class="label">🌌 소원의 벽 <span class="muted" style="letter-spacing:0;text-transform:none">· 이름 없이 걸린 소원들</span></span>
      <p class="muted" style="margin:0;font-size:12.5px">마음에 닿는 소원이 있으면 쪽지를 뜯어 답 쪽지를 보내 보세요. 쪽지 하나에는 <b style="color:var(--vellum)">단 한 사람</b>만 답할 수 있어요. (하루 ${LN_REPLY_DAILY}장 · 보내면 ${rwText(LN_REPLY_RW)})</p>
      <div class="lnwall">${wishes.map(w => lnWishCard(w, now)).join("")}</div></div>` : ""}
    ${hiddenWishes.length ? `<div class="panel stack"><span class="label">🙈 가린 소원 <span class="muted" style="letter-spacing:0;text-transform:none">· 관리자에게만 보여요</span></span>
      <div class="lnwall">${hiddenWishes.map(w => `<div class="lnwish torn"><span>${esc(w.wish)}</span><span class="row" style="gap:8px;align-items:center;font-size:11px"><span class="muted">${esc(w.name || "")} · ${lnAgo(w.wishAt || w.at || now)}</span><button class="linkbtn" data-ln="unhide" data-uid="${esc(w.id)}">가리기 풀기</button></span></div>`).join("")}</div></div>` : ""}
    ${lnReplyPanel()}
    ${ranks.length ? `<div class="panel stack"><span class="label">등불을 많이 밝힌 학생</span><div class="stack" style="gap:4px">${ranks.map((r, i) => { const p = personOf(r.id, r);
      return `<div class="row" style="justify-content:space-between;align-items:center;font-size:13.5px;gap:8px"><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:18px">${i + 1}</span>${avatar(p, 24)}<span>${esc(p.name || r.name || "학생")}</span></span><span class="num">🕯️ ${r.n || 0}</span></div>`; }).join("")}</div></div>` : ""}
  </section>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-ln]"); if (!b || b.disabled || !me) return;
  const k = b.dataset.ln;
  if (k === "light") lnLight();
  if (k === "target") lnSetTarget();
  if (k === "burn") lnBurn(Number(b.dataset.n) || 1);
  if (k === "goal") lnGoalClaim(Number(b.dataset.i));
  if (k === "hide") lnHideWish(b.dataset.uid);
  if (k === "unhide") lnUnhideWish(b.dataset.uid);
  if (k === "tear"){ const w = ln.glist.find(x => x.id === b.dataset.uid); if (w){ ln.tear = { id:w.id, wish:w.wish, wishAt:w.wishAt || 0 }; ln.reply = ""; ln.rErr = ""; render(); setTimeout(() => { const t = document.getElementById("ln-reply"); if (t) t.focus(); }, 0); } }
  if (k === "untear"){ ln.tear = null; ln.reply = ""; ln.rErr = ""; render(); }
  if (k === "reply") lnSendReply();
  if (k === "thank") lnThank(b.dataset.id);
});
document.addEventListener("input", ev => { if (ev.target.id === "ln-wish") ln.wish = ev.target.value; if (ev.target.id === "ln-reply") ln.reply = ev.target.value; });
