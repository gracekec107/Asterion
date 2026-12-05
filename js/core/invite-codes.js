/* ============ 입학 추천 코드 (운영자가 한 명씩 발급하는 1회용 코드) ============ */
const INV_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", INV_KEY = "asterion-invite";
function newInviteCode(){ let c = ""; const a = new Uint32Array(6); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 1e9);
  for (const x of a) c += INV_ABC[x % INV_ABC.length]; return "AST-" + c; }
function normInvite(v){ let t = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (t.startsWith("AST")) t = t.slice(3); return t.length === 6 ? "AST-" + t : ""; }
function savedInvite(){ try { return localStorage.getItem(INV_KEY) || ""; } catch(e){ return ""; } }
function keepInvite(c){ try { if (c) localStorage.setItem(INV_KEY, c); else localStorage.removeItem(INV_KEY); } catch(e){} }
// 코드가 있고 아직 안 쓰였는지 확인한다
async function checkInvite(code){
  if (!INVITE_ON) return "";
  if (!code) return "입학 추천 코드를 정확히 입력해 주세요. (예: AST-7K2QPM)";
  try {
    const sn = await firebase.firestore().doc("invites/" + code).get();
    if (!sn.exists) return "없는 입학 추천 코드예요. 운영자에게 받은 코드를 다시 확인해 주세요.";
    if (sn.data().used) return "이미 사용된 입학 추천 코드예요. 운영자에게 새 코드를 받아 주세요.";
    return "";
  } catch(e){
    // 가입 전(로그인 전)에는 규칙상 코드를 미리 볼 수 없을 수 있어요 → 입학할 때 서버가 다시 확인하므로 여기서는 통과
    if (e && e.code === "permission-denied" && !(firebase.auth && firebase.auth().currentUser)) return "";
    return `코드를 확인하지 못했어요. (${(e && e.code) || "오류"})`;
  }
}
// 학생 문서 만들기와 코드 사용 처리를 한 번에 (규칙이 둘을 함께 확인한다)
async function enrollWithInvite(student){
  const db = online.db, uid = online.uid, admin = notice.admin || !INVITE_ON;
  const code = normInvite(draft && draft.invite || savedInvite());
  if (!admin){ const why = await checkInvite(code); if (why) throw Object.assign(new Error(why), { friendly:why }); }
  const data = { ...clone(student), updatedAt:Date.now(), lastSeen:Date.now() };
  if (code && !admin){ data.invite = code; student.invite = code; }
  const b = db.batch();
  b.set(db.doc("students/" + uid), data);
  if (code && !admin) b.update(db.doc("invites/" + code), { used:true, usedBy:uid, usedName:student.name, usedAt:Date.now() });
  await b.commit();
  keepInvite("");
}
const inv = { list:[], unsub:null, n:1, memo:"", busy:false };
function invWatch(on){
  if (on && !inv.unsub && online.db && notice.admin){
    inv.unsub = online.db.collection("invites").orderBy("createdAt", "desc").limit(400).onSnapshot(qs => {
      inv.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); if (tab === "notice") render();
    }, e => console.warn("추천 코드를 불러오지 못했어요:", e && e.code));
  } else if (!on && inv.unsub){ inv.unsub(); inv.unsub = null; }
}
async function makeInvites(){
  if (!notice.admin || !online.db || inv.busy) return;
  const n = Math.max(1, Math.min(20, Math.round(Number($("#inv-n")?.value) || inv.n || 1))), memo = ($("#inv-memo")?.value || "").trim().slice(0, 30);
  inv.busy = true; render();
  const made = [];
  try {
    for (let i = 0; i < n; i++){ const code = newInviteCode(); await online.db.doc("invites/" + code).set({ createdAt:Date.now(), createdBy:online.uid, used:false, memo }); made.push(code); }
    inv.memo = ""; toast(`입학 추천 코드 ${made.length}개를 만들었어요.`);
    if (made.length === 1) copyText(made[0], `코드 ${made[0]}를 만들고 복사했어요.`);
  } catch(e){ toast(`코드를 만들지 못했어요. (${(e && e.code) || "오류"} · Firestore 규칙을 확인해 주세요)`); }
  inv.busy = false; render();
}
// 지금 입학해 있는 학생 모두에게 1장씩 (이미 받은 학생은 건너뜀 → 나중에 다시 눌러도 새 학생만 받음)
async function giveInvitesAll(){
  if (!notice.admin || !online.db || inv.busy) return;
  inv.busy = true; inv.giveMsg = "학생 명단을 확인하는 중…"; render();
  try {
    const [rs, is] = await Promise.all([online.db.collection("roster").get(), online.db.collection("invites").get()]);
    const has = new Set(is.docs.map(d => d.data() && d.data().owner).filter(Boolean));
    const todo = rs.docs.filter(d => d.exists && !has.has(d.id)).map(d => ({ id:d.id, name:(d.data() || {}).name || "" }));
    if (!todo.length){ inv.giveMsg = "모든 학생이 이미 추천 코드를 받았어요."; inv.busy = false; render(); return; }
    let done = 0;
    for (let i = 0; i < todo.length; i += 400){
      const b = online.db.batch();
      for (const t of todo.slice(i, i + 400)) b.set(online.db.doc("invites/" + newInviteCode()), { createdAt:Date.now(), createdBy:online.uid, used:false, owner:t.id, ownerName:t.name, memo:`${t.name}의 추천 코드` });
      await b.commit(); done += Math.min(400, todo.length - i);
    }
    inv.giveMsg = `학생 ${done}명에게 추천 코드를 1장씩 나눠줬어요. 각자 「내 방」에서 확인할 수 있어요.`;
  } catch(e){ inv.giveMsg = `나눠주지 못했어요. (${(e && e.code) || "오류"} · Firestore 규칙을 확인해 주세요)`; }
  inv.busy = false; render();
}
// 학생: 내가 받은 추천 코드
const myInv = { list:null, at:0, loading:false };
function loadMyInvites(force){
  if (!online.db || !online.uid || myInv.loading || (!force && Date.now() - myInv.at < 300000)) return;
  myInv.loading = true;
  online.db.collection("invites").where("owner", "==", online.uid).get().then(qs => {
    const first = myInv.list === null;
    myInv.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    myInv.at = Date.now(); myInv.loading = false;
    const fresh = myInv.list.filter(x => !x.used);
    let seen = ""; try { seen = localStorage.getItem("asterion-inv-seen-" + online.uid) || ""; } catch(e){}
    if (fresh.length && !fresh.some(x => seen.includes(x.id))){
      toast(`입학 추천 코드 ${fresh.length}장을 받았어요! 「내 방」에서 확인해 보세요.`);
      try { localStorage.setItem("asterion-inv-seen-" + online.uid, fresh.map(x => x.id).join(",")); } catch(e){}
    }
    if (first && tab === "room") render();
  }).catch(e => { myInv.loading = false; myInv.at = Date.now(); console.warn("추천 코드를 불러오지 못했어요:", e && e.code); });
}
/* 코드를 쓴 학생의 '지금' 이름: 코드에는 입학할 때 이름(usedName)이 고정돼 있어서, UID(usedBy)로 현재 이름을 찾는다.
   1) 이미 실시간으로 받고 있는 학생 명부에서 찾는다 (추가 읽기 0건)
   2) 명부에 없으면 그 학생의 명부 문서 하나만 읽고, 이 접속 동안 기억해 둔다 (학생당 1건, 한 번만)
   3) 그래도 없으면(탈퇴 등) 입학할 때 이름을 보여 준다 */
const invNames = {}, invNameBusy = {};
function inviteeName(x){
  const uid = x && x.usedBy; if (!uid) return (x && x.usedName) || "";
  if (uid === online.uid && me) return me.name;
  const r = (online.roster || []).find(y => y.id === uid); if (r && r.name) return r.name;
  if (uid in invNames) return invNames[uid] || x.usedName || "";
  if (online.db && !invNameBusy[uid]){
    invNameBusy[uid] = true;
    online.db.doc("roster/" + uid).get().then(sn => { invNames[uid] = sn.exists && sn.data().name ? String(sn.data().name) : ""; })
      .catch(() => { invNames[uid] = ""; }).finally(() => { if (invNames[uid] && !battle) render(); });
  }
  return x.usedName || "";
}
function myInvitePanel(){
  if (!INVITE_ON) return "";
  loadMyInvites(false);
  const L = myInv.list; if (!L || !L.length) return "";
  return `<div class="panel stack" style="gap:6px"><div class="label">내 입학 추천 코드</div>
    <p class="muted" style="margin:0;font-size:12.5px">함께하고 싶은 친구에게 코드를 알려 주세요. 친구가 회원가입할 때 이 코드를 넣으면 입학할 수 있어요. 한 장은 한 사람만 쓸 수 있어요.</p>
    ${L.map(x => `<div class="mktline"><span><code class="uidcode">${esc(x.id)}</code> ${x.used ? `<span class="muted" style="font-size:12.5px">· <b>${esc(inviteeName(x))}</b> 학생이 입학했어요</span>` : `<span class="tag good" style="font-size:11.5px">사용 가능</span>`}</span>
      ${x.used ? "" : `<button class="btn mini" data-inv-copy="${esc(x.id)}">복사</button>`}</div>`).join("")}</div>`;
}
async function delInvite(code){
  if (!notice.admin || !online.db) return;
  try { await online.db.doc("invites/" + code).delete(); toast(`코드 ${code}를 취소했어요.`); } catch(e){ toast(`취소하지 못했어요. (${(e && e.code) || "오류"})`); }
}
function invitePanel(){
  if (!INVITE_ON) return "";
  if (!notice.admin) return "";
  invWatch(true);
  const unused = inv.list.filter(x => !x.used && !x.owner), used = inv.list.filter(x => x.used), held = inv.list.filter(x => !x.used && x.owner);
  return `<details class="panel stack agift"${inv.open ? " open" : ""} data-inv-panel="1"><summary class="label" style="cursor:pointer">입학 추천 코드 · 운영자</summary>
    <p class="muted" style="margin:6px 0 0;font-size:13px">새 학생은 회원가입할 때 입학 추천 코드를 꼭 입력해야 해요. 코드는 한 번 쓰면 끝나는 1회용이라, 한 사람에게 하나씩 나눠 주세요.</p>
    <div class="row" style="gap:6px;align-items:flex-end;flex-wrap:wrap">
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">개수</span><input type="number" id="inv-n" min="1" max="20" value="${inv.n}" style="width:80px"></label>
      <label class="stack" style="gap:3px;font-size:12.5px;flex:1;min-width:160px"><span class="muted">메모 (누구에게 줄지, 선택)</span><input type="text" id="inv-memo" maxlength="30" placeholder="예: 반 친구 민지" value="${esc(inv.memo)}" style="max-width:none"></label>
      <button class="btn primary" data-inv="make" ${inv.busy ? "disabled" : ""}>${inv.busy ? "만드는 중…" : "코드 만들기"}</button></div>
    <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><button class="btn" data-inv="all" ${inv.busy ? "disabled" : ""}>가입한 학생 모두에게 1장씩 나눠주기</button>
      <span class="muted" style="font-size:12px">이미 받은 학생은 건너뛰어요. 새 학생이 생긴 뒤 다시 누르면 그 학생들만 받아요.</span></div>
    ${inv.giveMsg ? `<div class="muted" style="font-size:12.5px">${esc(inv.giveMsg)}</div>` : ""}
    ${held.length ? `<details class="biobox"><summary>학생이 갖고 있는 코드 · ${held.length}</summary><div class="stack" style="gap:3px;margin-top:6px;font-size:12.5px">${held.map(x => `<div class="mktline"><span><code class="uidcode">${esc(x.id)}</code> · ${esc(x.ownerName || "")}</span><button class="btn mini" data-inv-del="${esc(x.id)}">취소</button></div>`).join("")}</div></details>` : ""}
    <span class="muted" style="font-size:12.5px">운영자가 갖고 있는 안 쓴 코드 · ${unused.length}</span>
    ${unused.length ? `<div class="stack" style="gap:4px">${unused.map(x => `<div class="mktline"><span><code class="uidcode">${esc(x.id)}</code> <span class="muted" style="font-size:12px">${x.memo ? esc(x.memo) + " · " : ""}${fmtTime(x.createdAt || 0)}</span></span>
      <span class="row" style="gap:4px"><button class="btn mini" data-inv-copy="${esc(x.id)}">복사</button><button class="btn mini" data-inv-del="${esc(x.id)}">취소</button></span></div>`).join("")}</div>` : `<p class="muted" style="margin:0;font-size:12.5px">남은 코드가 없어요.</p>`}
    ${used.length ? `<details class="biobox"><summary>사용된 코드 · ${used.length}</summary><div class="stack" style="gap:3px;margin-top:6px;font-size:12.5px">${used.map(x => `<div><code class="uidcode">${esc(x.id)}</code> · <b>${esc(inviteeName(x))}</b> <span class="muted">${x.memo ? esc(x.memo) + " · " : ""}${fmtTime(x.usedAt || 0)} 입학${x.ownerName ? ` · ${esc(x.ownerName)}의 추천` : ""}</span></div>`).join("")}</div></details>` : ""}
  </details>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-inv], [data-inv-copy], [data-inv-del]"); if (!b || b.disabled) return;
  if (b.dataset.inv === "make") makeInvites();
  if (b.dataset.inv === "all") giveInvitesAll();
  if (b.dataset.invCopy) copyText(b.dataset.invCopy, `코드 ${b.dataset.invCopy}를 복사했어요.`);
  if (b.dataset.invDel) delInvite(b.dataset.invDel);
});
document.addEventListener("input", ev => { if (ev.target.id === "inv-n") inv.n = ev.target.value; if (ev.target.id === "inv-memo") inv.memo = ev.target.value; if (ev.target.id === "f-invite" && draft) draft.invite = ev.target.value; });
document.addEventListener("toggle", ev => { if (ev.target.dataset && ev.target.dataset.invPanel) inv.open = ev.target.open; }, true);

function loginView(){
  const su = login.mode === "signup";
  return `<section class="stack" style="max-width:420px;margin:12px auto 0">
    <div class="panel stack login">
      <div style="text-align:center"><div class="label">아스테리온 마법학원</div>
        <h2 class="ctitle">${su ? "입학 신청" : "다시 오신 걸 환영해요"}</h2>
        <p class="muted" style="margin:6px 0 0">${su ? "계정을 만들면 어느 기기에서든 같은 학생으로 이어서 할 수 있어요." : "로그인하고 학원으로 들어가세요."}</p></div>
      <div class="seg" role="tablist">
        <button type="button" role="tab" aria-selected="${!su}" data-lmode="login">로그인</button>
        <button type="button" role="tab" aria-selected="${su}" data-lmode="signup">회원가입</button>
      </div>
      <form id="login-form" class="stack" style="gap:10px" novalidate>
        <label class="stack" style="gap:4px"><span class="label">이메일</span>
          <input type="email" id="l-email" autocomplete="email" placeholder="you@example.com" style="max-width:none" required></label>
        <label class="stack" style="gap:4px"><span class="label">비밀번호</span>
          <input type="password" id="l-pw" autocomplete="${su?"new-password":"current-password"}" placeholder="${su?"6자 이상":""}" style="max-width:none" required></label>
        ${su ? `<label class="stack" style="gap:4px"><span class="label">비밀번호 확인</span>
          <input type="password" id="l-pw2" autocomplete="new-password" style="max-width:none" required></label>${INVITE_ON ? `
          <label class="stack" style="gap:4px"><span class="label">입학 추천 코드</span>
          <input type="text" id="l-invite" autocomplete="off" placeholder="예: AST-7K2QPM" value="${esc(savedInvite())}" style="max-width:none;text-transform:uppercase" required>
          <span class="muted" style="font-size:12px">운영자에게 받은 1회용 코드가 있어야 입학할 수 있어요.</span></label>` : ""}` : ""}
        ${login.error ? `<div class="lerr" role="alert">${esc(login.error)}</div>` : ""}
        ${login.info ? `<div class="notice" style="color:var(--vellum)">${esc(login.info)}</div>` : ""}
        <button class="btn primary" type="submit" ${login.busy?"disabled":""}>${login.busy ? "잠시만요…" : su ? "가입하고 입학하기" : "로그인"}</button>
      </form>
      ${!su ? `<button type="button" class="linkbtn" data-reset-pw="1" style="align-self:center">비밀번호를 잊었어요</button>` : ""}
      <p class="muted" style="margin:0;font-size:12.5px;text-align:center">로그인이나 입학에 문제가 있나요? <a href="${STAFF_LINK}" target="_blank" rel="noopener" style="color:var(--brass)">운영진에게 문의하기 ↗</a></p>
    </div>
  </section>`;
}
async function doLogin(){
  const email = ($("#l-email")?.value || "").trim(), pw = $("#l-pw")?.value || "", pw2 = $("#l-pw2")?.value;
  login.info = "";
  if (!email || !pw){ login.error = "이메일과 비밀번호를 모두 입력해 주세요."; render(); return; }
  if (login.mode === "signup" && pw !== pw2){ login.error = "비밀번호 확인이 일치하지 않아요."; render(); keepEmail(email); return; }
  const invCode = login.mode === "signup" ? normInvite($("#l-invite")?.value) : "";
  login.busy = true; login.error = ""; render(); keepEmail(email);
  if (login.mode === "signup"){
    const why = await checkInvite(invCode);
    if (why){ login.busy = false; login.error = why; render(); keepEmail(email); return; }
    keepInvite(invCode);
  }
  try {
    if (login.mode === "signup") await firebase.auth().createUserWithEmailAndPassword(email, pw);
    else await firebase.auth().signInWithEmailAndPassword(email, pw);
    login.busy = false;
  } catch(e){ login.busy = false; login.error = authErr(e); render(); keepEmail(email); }
}
function keepEmail(v){ const el = $("#l-email"); if (el) el.value = v; }
async function doGoogle(){
  login.busy = true; login.error = ""; login.info = ""; render();
  try { await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); login.busy = false; }
  catch(e){ login.busy = false; login.error = authErr(e); render(); }
}
async function doResetPw(){
  const email = ($("#l-email")?.value || "").trim();
  if (!email){ login.error = "비밀번호를 다시 정할 이메일을 먼저 입력해 주세요."; login.info = ""; render(); return; }
  try { await firebase.auth().sendPasswordResetEmail(email); login.error = ""; login.info = `${email}로 비밀번호 재설정 메일을 보냈어요.`; }
  catch(e){ login.error = authErr(e); login.info = ""; }
  render(); keepEmail(email);
}
document.addEventListener("submit", ev => { if (ev.target.id === "login-form"){ ev.preventDefault(); doLogin(); } });
function announce(){ if (online.db && online.uid && me) online.db.doc("students/" + online.uid).update({ lastSeen: Date.now() }).catch(() => {}); }
