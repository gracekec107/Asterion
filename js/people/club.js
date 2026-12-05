/* ============ 전투클럽 (길드) ============
   한 명이 만들고(클럽장), 다른 학생이 가입한다. 최대 5명. 한 학생은 한 클럽에만.
   가입 방식: 바로 가입 / 가입 신청 후 클럽장 승인. 클럽마다 클럽 대화방을 열 수 있다. */
const CLUB_MAX = 5, CLUB_NAME_MAX = 14, CLUB_DESC_MAX = 120;
const CLUB_EMBLEMS = ["⚔️", "🛡️", "🔥", "❄️", "⚡", "🌙", "⭐", "🐉", "🦅", "🐺", "🌹", "🗡️"];
const club = { mine:null, unsub:null, list:[], listAt:0, loading:false, busy:false, err:"", form:{ name:"", desc:"", emblem:"⚔️", open:true }, q:"", edit:false, kickAsk:null, leaveAsk:false, synced:"" };
function startClub(db, uid){
  stopClub();
  club.unsub = db.collection("clubs").where("members", "array-contains", uid).onSnapshot(qs => {
    const docs = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    club.mine = docs.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))[0] || null;
    clubSyncMe();
    if (chat.open && chat.open.kind === "club" && (!club.mine || club.mine.id !== chat.open.id)){ if (chat.msgsUnsub) chat.msgsUnsub(); chat.msgsUnsub = null; chat.open = null; chat.msgs = []; }
    if ((tab === "club" || tab === "chat") && !battle) render(); else renderTabs();
  }, e => console.warn("전투클럽 정보를 불러오지 못했어요:", e && e.code));
}
function stopClub(){ if (club.unsub) club.unsub(); club.unsub = null; club.mine = null; }
// 내 학생 정보에 클럽 표시를 맞춘다 (명부·프로필에 보이도록)
function clubSyncMe(){
  if (!me) return;
  const c = club.mine, want = c ? { id:c.id, name:c.name, emblem:c.emblem || "⚔️" } : null;
  if (JSON.stringify(me.club || null) !== JSON.stringify(want)){ me.club = want; save(); }
}
async function clubLoadList(force){
  if (!online.db || club.loading || (!force && Date.now() - club.listAt < 60000)) return;
  club.loading = true;
  try { const qs = await online.db.collection("clubs").orderBy("createdAt", "desc").limit(60).get();
    club.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); club.listAt = Date.now(); }
  catch(e){ club.err = `클럽 목록을 불러오지 못했어요. (${(e && e.code) || "오류"})`; club.listAt = Date.now(); }   // 실패해도 1분 뒤에 다시 (계속 다시 부르지 않게)
  club.loading = false; if (tab === "club") setTimeout(() => { if (tab === "club") render(); }, 0);
}
function clubLeader(c){ return c && c.leader === online.uid; }
function clubNameOf(c){ return `${c.emblem || "⚔️"} ${c.name}`; }

/* ---- 만들기 · 가입 · 탈퇴 ---- */
async function clubCreate(){
  if (!online.db || clubBusy() || club.mine) return;
  const f = club.form, name = (f.name || "").trim().slice(0, CLUB_NAME_MAX), desc = (f.desc || "").trim().slice(0, CLUB_DESC_MAX);
  if (!name){ club.err = "클럽 이름을 적어 주세요."; render(); return; }
  club.busy = true; club.busyAt = Date.now(); club.err = ""; render();
  try {
    await online.db.collection("clubs").add({ name, desc, emblem:CLUB_EMBLEMS.includes(f.emblem) ? f.emblem : "⚔️", open:!!f.open, leader:online.uid,
      members:[online.uid], names:{ [online.uid]:me.name }, reqs:{}, createdAt:Date.now() });
    bump("clubMake"); pushLog(`전투클럽 「${name}」을(를) 만듦`);
    club.form = { name:"", desc:"", emblem:"⚔️", open:true }; toast(`전투클럽 「${name}」을(를) 만들었어요!`);
  } catch(e){ club.err = `클럽을 만들지 못했어요. (${(e && e.code) || "오류"} · Firestore 규칙을 확인해 주세요)`; }
  club.busy = false; render();
}
async function clubJoin(id){
  if (!online.db || clubBusy() || club.mine) return;
  club.busy = true; club.busyAt = Date.now(); render();
  const ref = online.db.collection("clubs").doc(id);
  try {
    let joined = false;
    await safeTx(ref, c => {
      joined = false;
      if (!c){ const e = new Error("gone"); e.code = "gone"; throw e; }
      if ((c.members || []).includes(online.uid)) return null;
      if ((c.members || []).length >= CLUB_MAX){ const e = new Error("full"); e.code = "full"; throw e; }
      if (c.open){ joined = true; return { members:[...c.members, online.uid], names:{ ...(c.names || {}), [online.uid]:me.name } }; }
      return { reqs:{ ...(c.reqs || {}), [online.uid]:{ name:me.name, house:me.house, level:me.level, at:Date.now() } } };
    });
    if (joined){ bump("clubJoin"); toast("전투클럽에 가입했어요!"); } else toast("가입 신청을 보냈어요. 클럽장이 받아 주면 가입돼요.");
    clubLoadList(true);
  } catch(e){ toast(e && e.code === "full" ? "클럽이 꽉 찼어요. (최대 5명)" : e && e.code === "gone" ? "사라진 클럽이에요." : `가입하지 못했어요. (${(e && e.code) || "오류"})`); }
  club.busy = false; render();
}
async function clubCancelReq(id){
  const ref = online.db.collection("clubs").doc(id);
  try { await safeTx(ref, c => { if (!c) return null; const r = { ...(c.reqs || {}) }; delete r[online.uid]; return { reqs:r }; });
    toast("가입 신청을 취소했어요."); clubLoadList(true); }
  catch(e){ toast("취소하지 못했어요."); }
}
// 클럽장이 하는 일: 승인·거절·내보내기·넘기기·수정·해산
function clubBusy(){ if (club.busy && Date.now() - (club.busyAt || 0) > 20000) club.busy = false; return club.busy; }
async function clubLeaderOp(fn){
  const c = club.mine; if (!c || !clubLeader(c) || clubBusy()) return;
  club.busy = true; club.busyAt = Date.now(); render();
  const ref = online.db.collection("clubs").doc(c.id);
  try { await safeTx(ref, d => !d || d.leader !== online.uid ? null : fn(d)); }
  catch(e){ toast(`처리하지 못했어요. (${(e && e.code) || "오류"})`); }
  club.busy = false; render();
}
function clubAccept(uid){ clubLeaderOp(d => { const r = (d.reqs || {})[uid]; if (!r) return null; if ((d.members || []).length >= CLUB_MAX){ toast("클럽이 꽉 찼어요."); return null; }
  const reqs = { ...d.reqs }; delete reqs[uid]; return { members:[...d.members, uid], names:{ ...(d.names || {}), [uid]:r.name || "학생" }, reqs }; }); }
function clubDecline(uid){ clubLeaderOp(d => { const reqs = { ...(d.reqs || {}) }; delete reqs[uid]; return { reqs }; }); }
function clubKick(uid){ club.kickAsk = null; clubLeaderOp(d => { if (uid === d.leader) return null; const names = { ...(d.names || {}) }; delete names[uid];
  return { members:d.members.filter(x => x !== uid), names }; }); }
function clubPass(uid){ clubLeaderOp(d => (d.members || []).includes(uid) && uid !== d.leader ? { leader:uid } : null); }
function clubSaveEdit(){
  const f = club.form, desc = (f.desc || "").trim().slice(0, CLUB_DESC_MAX), name = (f.name || "").trim().slice(0, CLUB_NAME_MAX);
  if (!name){ club.err = "클럽 이름을 적어 주세요."; render(); return; }
  club.edit = false; club.err = "";
  clubLeaderOp(() => ({ name, desc, emblem:CLUB_EMBLEMS.includes(f.emblem) ? f.emblem : "⚔️", open:!!f.open }));
}
async function clubLeave(){
  const c = club.mine; if (!c || clubBusy()) return;
  club.leaveAsk = false; club.busy = true; club.busyAt = Date.now(); render();
  const ref = online.db.collection("clubs").doc(c.id);
  try {
    if (clubLeader(c) && (c.members || []).length <= 1){ await ref.delete(); toast("클럽을 해산했어요."); }
    else await safeTx(ref, d => {
      if (!d) return null; const names = { ...(d.names || {}) }; delete names[online.uid];
      const members = d.members.filter(x => x !== online.uid), up = { members, names };
      if (d.leader === online.uid) up.leader = members[0]; // 클럽장이 나가면 가장 먼저 들어온 학생이 클럽장
      return up;
    });
    pushLog(`전투클럽 「${c.name}」에서 나옴`);
  } catch(e){ toast(`나가지 못했어요. (${(e && e.code) || "오류"})`); }
  club.busy = false; render();
}
// 클럽 대화방 = 채팅의 '전투클럽 부실' (클럽원만 들어올 수 있음)
function clubChat(){ const c = club.mine; if (!c) return; tab = "chat"; openConv("club", c.id); }
/* ---- 화면 ---- */
function clubMemberInfo(u, c){ return u === online.uid ? { ...me, id:online.uid } : personOf(u, { name:(c.names || {})[u] || "학생" }); }
function clubRaidSum(c){ return (c.members || []).reduce((a, u) => { const h = (raid.hits || []).find(x => x.id === u); return a + (h ? Number(h.dmg) || 0 : 0); }, 0); }
function clubEmblemPick(){
  return `<div class="row" style="gap:4px;flex-wrap:wrap">${CLUB_EMBLEMS.map(e => `<button type="button" class="pick" data-club-emb="${e}" aria-pressed="${club.form.emblem === e}" style="padding:4px 8px;font-size:18px">${e}</button>`).join("")}</div>`;
}
function clubFormHtml(editing){
  const f = club.form;
  return `<div class="stack" style="gap:8px">
    <label class="stack" style="gap:4px"><span class="label">클럽 이름</span><input type="text" id="club-name" maxlength="${CLUB_NAME_MAX}" placeholder="예: 붉은 별의 기사단" value="${esc(f.name)}" style="max-width:none"></label>
    <label class="stack" style="gap:4px"><span class="label">한 줄 소개 (선택)</span><input type="text" id="club-desc" maxlength="${CLUB_DESC_MAX}" placeholder="예: 매일 레이드 함께 가요!" value="${esc(f.desc)}" style="max-width:none"></label>
    <div class="stack" style="gap:4px"><span class="label">클럽 문장</span>${clubEmblemPick()}</div>
    <div class="stack" style="gap:4px"><span class="label">가입 방식</span><div class="row" style="gap:6px">
      <button type="button" class="pick" data-club-open="1" aria-pressed="${!!f.open}" style="padding:6px 12px"><span class="t">바로 가입</span></button>
      <button type="button" class="pick" data-club-open="0" aria-pressed="${!f.open}" style="padding:6px 12px"><span class="t">신청 후 승인</span></button></div></div>
    ${club.err ? `<div class="lerr">${esc(club.err)}</div>` : ""}
    <div class="row" style="gap:6px;justify-content:flex-end">${editing ? `<button class="btn" data-club="editno">취소</button><button class="btn primary" data-club="editsave">저장</button>` : `<button class="btn primary" data-club="create" ${club.busy ? "disabled" : ""}>전투클럽 만들기</button>`}</div></div>`;
}
// 클럽 목록 (펼치면 클럽장·클럽원을 볼 수 있다). excludeId = 내 클럽 (목록에서 뺌)
function clubMembersHtml(x){
  const ord = [x.leader, ...(x.members || []).filter(u => u !== x.leader)].filter(u => (x.members || []).includes(u));
  return `<div class="clubmembers" style="margin-top:4px">${ord.map(u => { const p = clubMemberInfo(u, x), on = u === online.uid || online.peers.has(u);
    return `<div class="fcard plink" style="padding:6px 10px;gap:8px"${pAttr(u)}>${avatar(p, 28)}<div style="min-width:0;flex:1"><b style="font-weight:600">${esc(p.name)}</b>${u === x.leader ? ` <span class="chip on" style="margin:0">👑 클럽장</span>` : ""}${u === online.uid ? ` <span class="chip" style="margin:0">나</span>` : ""}
      <div class="muted" style="font-size:12px">${HOUSES[p.house] ? HOUSES[p.house].name : ""} · ${clsOf(p)}클래스 LV ${p.level || 1} · ${on ? "접속 중" : seenText(lastSeenOf(p))}</div></div></div>`; }).join("")}</div>`;
}
function clubBrowseHtml(excludeId){
  const q = club.q.trim(), list = club.list.filter(x => x.id !== excludeId && (!q || (x.name || "").includes(q))).sort((a, b) => (b.members || []).length - (a.members || []).length || (b.createdAt || 0) - (a.createdAt || 0));
  const total = club.list.filter(x => x.id !== excludeId).length, inClub = !!club.mine;
  return `<div class="panel stack"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">${excludeId ? "다른 전투클럽" : "클럽 둘러보기"} · ${total}</span>
      <input type="search" id="club-q" placeholder="클럽 이름 검색" value="${esc(club.q)}" style="max-width:200px"></div>
    ${club.loading && !club.list.length ? `<p class="muted" style="margin:0">불러오는 중…</p>` : list.length ? `<div class="clublist">${list.map(x => { const n = (x.members || []).length, full = n >= CLUB_MAX, req = x.reqs && x.reqs[online.uid], open = club.view === x.id;
      const sumLv = (x.members || []).reduce((a, u) => a + (clubMemberInfo(u, x).level || 1), 0);
      return `<div class="clubcard${open ? " open" : ""}"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><div style="min-width:0"><b style="font-size:16px">${esc(clubNameOf(x))}</b>
        <div class="muted" style="font-size:12px">클럽장 ${esc((x.names || {})[x.leader] || "학생")} · ${n} / ${CLUB_MAX}명 · ${x.open ? "바로 가입" : "신청 후 승인"}${cxWeek(x).clears ? ` · 이번 주 원정 성공 ${cxWeek(x).clears}번` : ""}</div></div>
        ${inClub ? "" : `<button class="btn mini${full || req ? "" : " primary"}" data-club-join="${x.id}" ${full || req || club.busy ? "disabled" : ""}>${full ? "꽉 참" : req ? "신청함" : x.open ? "가입" : "가입 신청"}</button>`}</div>
        ${x.desc ? `<div style="font-size:13px;overflow-wrap:anywhere">${esc(x.desc)}</div>` : ""}
        ${open ? `${clubMembersHtml(x)}<div class="muted" style="font-size:12px">레벨 합계 ${sumLv} · 이번 주 레이드 피해 ${Math.round(clubRaidSum(x)).toLocaleString()}</div>`
          : `<div class="muted" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${(x.members || []).map(u => esc((x.names || {})[u] || "학생")).join(" · ")}</div>`}
        <div><button class="linkbtn" data-club-view="${x.id}" style="font-size:12px">${open ? "접기 ▲" : `클럽장·클럽원 보기 ▼`}</button></div></div>`; }).join("")}</div>`
      : `<p class="muted" style="margin:0;font-size:13px">${q ? "그 이름의 클럽이 없어요." : excludeId ? "아직 다른 클럽이 없어요." : "아직 만들어진 클럽이 없어요. 첫 클럽을 만들어 보세요!"}</p>`}
    <div class="row" style="justify-content:flex-end"><button class="linkbtn" data-club="reload" style="font-size:12px">목록 새로고침</button></div></div>`;
}
function clubView(){
  const c = club.mine;
  if (!c){
    clubLoadList(false);
    const q = club.q.trim(), list = club.list.filter(x => !q || (x.name || "").includes(q)).sort((a, b) => (b.members || []).length - (a.members || []).length || (b.createdAt || 0) - (a.createdAt || 0));
    const myReq = club.list.filter(x => x.reqs && x.reqs[online.uid]);
    return `<section class="stack">
      <div class="panel stack clubhero"><div class="label">사람들 · 전투클럽</div><h2 class="ctitle" style="margin:0">⚔️ 전투클럽</h2>
        <p class="muted" style="margin:0;max-width:64ch">마음 맞는 학생끼리 모이는 작은 클럽이에요. 한 명이 만들면 다른 학생이 가입할 수 있고, <b style="color:var(--vellum)">최대 ${CLUB_MAX}명</b>까지 함께해요. 한 번에 한 클럽에만 들어갈 수 있어요.</p></div>
      ${myReq.length ? `<div class="panel stack"><span class="label">보낸 가입 신청</span>${myReq.map(x => `<div class="mktline"><span>${esc(clubNameOf(x))} <span class="muted" style="font-size:12px">· 클럽장의 대답을 기다리는 중</span></span><button class="btn mini" data-club-cancel="${x.id}">신청 취소</button></div>`).join("")}</div>` : ""}
      ${clubBrowseHtml(null)}
      <div class="panel stack"><span class="label">새 전투클럽 만들기</span>${clubFormHtml(false)}</div>
    </section>`;
  }
  const lead = clubLeader(c), reqs = Object.entries(c.reqs || {}), sumLv = c.members.reduce((a, u) => a + (clubMemberInfo(u, c).level || 1), 0), rsum = clubRaidSum(c);
  const ranks = club.list.length ? club.list.map(x => ({ x, s:clubRaidSum(x) })).sort((a, b) => b.s - a.s) : [];
  const myRank = ranks.findIndex(r => r.x.id === c.id) + 1;
  if (!club.list.length) clubLoadList(false);
  return `<section class="stack">
    <div class="panel stack clubhero"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
      <div style="min-width:0"><div class="label">내 전투클럽 · ${c.open ? "바로 가입" : "신청 후 승인"}</div><h2 class="ctitle" style="margin:2px 0 0;overflow-wrap:anywhere">${esc(clubNameOf(c))}</h2>
        ${c.desc ? `<div style="font-size:13.5px;margin-top:4px;overflow-wrap:anywhere">${esc(c.desc)}</div>` : ""}</div>
      ${lead && !club.edit ? `<button class="btn mini" data-club="edit">수정</button>` : ""}</div>
      ${club.edit ? clubFormHtml(true) : `<div class="row" style="gap:16px;flex-wrap:wrap">
        <div><div class="muted" style="font-size:12px">클럽원</div><div class="num" style="font-size:20px">${c.members.length} / ${CLUB_MAX}</div></div>
        <div><div class="muted" style="font-size:12px">레벨 합계</div><div class="num" style="font-size:20px">${sumLv}</div></div>
        <div><div class="muted" style="font-size:12px">이번 주 레이드 피해</div><div class="num" style="font-size:20px;color:var(--brass)">${Math.round(rsum).toLocaleString()}</div></div>
        <div><div class="muted" style="font-size:12px">이번 주 원정 성공</div><div class="num" style="font-size:20px">${cxWeek(c).clears}</div></div>
        ${myRank ? `<div><div class="muted" style="font-size:12px">레이드 클럽 순위</div><div class="num" style="font-size:20px">${myRank}위</div></div>` : ""}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn primary" data-club="chat">💬 ${CLUB_ROOM}</button><button class="btn" data-tab="raid">함께 레이드 가기</button></div>`}
    </div>
    ${cxPanel()}
    <div class="panel stack"><span class="label">클럽원</span><div class="clubmembers">${c.members.map(u => { const p = clubMemberInfo(u, c), on = u === online.uid || online.peers.has(u), h = (raid.hits || []).find(x => x.id === u);
      return `<div class="fcard" style="padding:8px 10px;flex-wrap:wrap;gap:8px"><div class="row plink" style="gap:8px;align-items:center;min-width:0;flex:1"${pAttr(u)}>${avatar(p, 32)}<div style="min-width:0"><b style="font-weight:600">${esc(p.name)}</b>${u === c.leader ? ` <span class="chip on" style="margin:0">👑 클럽장</span>` : ""}${u === online.uid ? ` <span class="chip" style="margin:0">나</span>` : ""}
        <div class="muted" style="font-size:12px">${HOUSES[p.house] ? HOUSES[p.house].name : ""} · LV ${p.level || 1} · ${on ? "접속 중" : seenText(lastSeenOf(p))}${h ? ` · 레이드 ${Math.round(h.dmg).toLocaleString()}` : ""}</div></div></div>
        ${lead && u !== online.uid ? (club.kickAsk === u ? `<span class="row" style="gap:4px"><button class="btn mini" data-club-kick="no">취소</button><button class="btn mini danger" data-club-kick="${esc(u)}">내보내기</button></span>`
          : `<span class="row" style="gap:4px"><button class="btn mini" data-club-pass="${esc(u)}">클럽장 넘기기</button><button class="btn mini" data-club-kickask="${esc(u)}">내보내기</button></span>`) : ""}</div>`; }).join("")}</div></div>
    ${lead && reqs.length ? `<div class="panel stack"><span class="label">가입 신청 · ${reqs.length}</span>${reqs.map(([u, r]) => `<div class="mktline"><span class="plink"${pAttr(u)}><b>${esc(r.name || "학생")}</b> <span class="muted" style="font-size:12px">${HOUSES[r.house] ? HOUSES[r.house].name : ""} · LV ${r.level || 1}</span></span>
      <span class="row" style="gap:4px"><button class="btn mini" data-club-decline="${esc(u)}">거절</button><button class="btn mini primary" data-club-accept="${esc(u)}" ${c.members.length >= CLUB_MAX ? "disabled" : ""}>받기</button></span></div>`).join("")}</div>` : ""}
    ${ranks.length > 1 ? `<div class="panel stack"><span class="label">이번 주 클럽 레이드 순위</span><div class="stack" style="gap:4px">${ranks.slice(0, 10).map((r, i) => `<div class="row" style="justify-content:space-between;font-size:13.5px;gap:8px"><span><span class="num muted" style="display:inline-block;width:20px">${i + 1}</span>${esc(clubNameOf(r.x))}${r.x.id === c.id ? ' <span class="chip">우리 클럽</span>' : ""}</span><span class="num">${Math.round(r.s).toLocaleString()}</span></div>`).join("")}</div>
      <p class="muted" style="margin:0;font-size:12px">클럽원들이 이번 주 레이드 보스에게 준 피해의 합이에요.</p></div>` : ""}
    ${clubBrowseHtml(c.id)}
    <div class="row" style="justify-content:flex-end">${club.leaveAsk ? `<span class="muted" style="font-size:13px;align-self:center">${lead && c.members.length <= 1 ? "혼자라서 나가면 클럽이 해산돼요. 정말 나갈까요?" : lead ? "나가면 가장 먼저 들어온 클럽원이 클럽장이 돼요. 정말 나갈까요?" : "정말 클럽에서 나갈까요?"}</span>
      <button class="btn mini" data-club="leaveno">아니요</button><button class="btn mini danger" data-club="leave">나가기</button>` : `<button class="linkbtn" data-club="leaveask" style="font-size:12px;color:var(--hp)">${lead && c.members.length <= 1 ? "클럽 해산" : "클럽 나가기"}</button>`}</div>
  </section>`;
}
document.addEventListener("click", ev => {
  if (!me) return;
  const t = ev.target.closest("[data-club], [data-club-view], [data-club-emb], [data-club-open], [data-club-join], [data-club-cancel], [data-club-accept], [data-club-decline], [data-club-kick], [data-club-kickask], [data-club-pass]");
  if (!t || t.disabled) return; const d = t.dataset;
  if (d.clubView){ club.view = club.view === d.clubView ? null : d.clubView; render(); return; }
  if (d.clubEmb){ club.form.emblem = d.clubEmb; render(); return; }
  if (d.clubOpen !== undefined){ club.form.open = d.clubOpen === "1"; render(); return; }
  if (d.clubJoin){ clubJoin(d.clubJoin); return; }
  if (d.clubCancel){ clubCancelReq(d.clubCancel); return; }
  if (d.clubAccept){ clubAccept(d.clubAccept); return; }
  if (d.clubDecline){ clubDecline(d.clubDecline); return; }
  if (d.clubKickask){ club.kickAsk = d.clubKickask; render(); return; }
  if (d.clubKick){ if (d.clubKick === "no"){ club.kickAsk = null; render(); } else clubKick(d.clubKick); return; }
  if (d.clubPass){ clubPass(d.clubPass); return; }
  const k = d.club;
  if (k === "create") clubCreate();
  if (k === "reload") clubLoadList(true);
  if (k === "edit"){ const c = club.mine; club.form = { name:c.name, desc:c.desc || "", emblem:c.emblem || "⚔️", open:!!c.open }; club.edit = true; club.err = ""; render(); }
  if (k === "editno"){ club.edit = false; club.err = ""; render(); }
  if (k === "editsave") clubSaveEdit();
  if (k === "chat") clubChat();
  if (k === "leaveask"){ club.leaveAsk = true; render(); }
  if (k === "leaveno"){ club.leaveAsk = false; render(); }
  if (k === "leave") clubLeave();
});
document.addEventListener("input", ev => {
  const id = ev.target.id;
  if (id === "club-name") club.form.name = ev.target.value;
  if (id === "club-desc") club.form.desc = ev.target.value;
  if (id === "club-q"){ club.q = ev.target.value; render(); }
});
