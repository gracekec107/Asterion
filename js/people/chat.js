/* ============ 채팅 ============ */
const MSG_MAX = 500, GROUP_MAX = 30;
/* ===== 운영진 문의 (가상 계정 "staff") =====
   - 운영진은 실제 로그인 계정이 아니라 고정 ID "staff"를 쓰는 가상 계정이에요. students·roster·축제 기록에 문서가 없어서 순위·탑·대항전·기숙사 점수에 잡히지 않아요.
   - 학생마다 문의방 하나: staffrooms/{학생 UID} (+ messages). 학생 본인과 운영자만 읽고 쓸 수 있어요.
   - 운영자가 '운영진' 이름으로 답하면, 실제로 답한 운영자를 stafflog/{메시지 ID}에 함께 남겨요 (운영자만 읽을 수 있음).
   - 안 읽음: 학생은 내 기기 기준, 운영자는 방의 staffSeen(운영자 모두가 함께 쓰는 '운영진이 읽은 시각') 기준. */
const STAFF_ID = "staff", STAFF_NAME = "운영진";
const STAFF_PERSON = { id:STAFF_ID, name:STAFF_NAME, house:"pyra", level:1, cls:1, staff:true };
const staff = { mine:null, mineUnsub:null, inbox:[], inboxUnsub:null, log:{}, logUnsub:null, logRoom:"" };
function isStaffInbox(o){ o = o || chat.open; return !!(o && o.kind === "staff" && o.id !== online.uid && notice.admin); }
/* ---- 새 메시지 알림 소리 ----
   방별로 마지막 메시지 시각(lastAt)이 새로 커졌고, 상대가 보낸 것이고, 지금 보고 있는 방이 아니면 울린다.
   대상: 1:1·단체 대화, 운영진 문의(학생: 운영진의 답장 · 운영진: 학생의 새 문의). 광장·오픈 채팅·클럽은 울리지 않는다.
   처음 목록을 받을 때 쌓여 있던 메시지에는 울리지 않고, 연달아 와도 몇 초에 한 번만 울린다. 소리 켜기/끄기 설정을 따른다. */
const chatPing = { seen:{}, base:{}, at:0 };
function chatPingCheck(group, list, fromOther, openKind){
  const first = !(group in chatPing.base); if (first) chatPing.base[group] = Date.now();
  let ring = false;
  for (const r of list){ if (!r) continue;
    const k = group + ":" + r.id, at = r.lastAt || 0, prev = chatPing.seen[k];
    chatPing.seen[k] = Math.max(prev || 0, at);
    if (first || at <= (prev !== undefined ? prev : chatPing.base[group]) || !fromOther(r)) continue;
    const viewing = tab === "chat" && chat.open && chat.open.kind === openKind && chat.open.id === r.id && document.visibilityState === "visible";
    if (!viewing) ring = true;
  }
  if (ring && Date.now() - chatPing.at > 3500){ chatPing.at = Date.now(); playSound("chat"); }
}
function staffStart(db, uid){
  staffStop();
  staff.mineUnsub = db.doc(`staffrooms/${uid}`).onSnapshot(sn => { const before = chatUnreadCount(); staff.mine = sn.exists ? { id:uid, ...sn.data() } : null;
    chatPingCheck("staffMine", [staff.mine], r => r.lastBy === STAFF_ID, "staff"); afterChatChange(chatUnreadCount() > before); },
    e => console.warn("운영진 문의방:", e && e.code));
}
function staffInboxStart(){
  if (staff.inboxUnsub || !notice.admin || !online.db) return;
  staff.inboxUnsub = online.db.collection("staffrooms").orderBy("lastAt", "desc").limit(100).onSnapshot(qs => {
    const before = chatUnreadCount();
    staff.inbox = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).filter(r => r.id !== online.uid);
    chatPingCheck("staffInbox", staff.inbox, r => r.lastBy && r.lastBy !== STAFF_ID, "staff");
    afterChatChange(chatUnreadCount() > before);
  }, e => console.warn("운영진 문의함:", e && e.code));
}
function staffStop(){
  ["mineUnsub", "inboxUnsub", "logUnsub"].forEach(k => { if (staff[k]){ staff[k](); staff[k] = null; } });
  Object.assign(staff, { mine:null, inbox:[], log:{}, logRoom:"" });
}
function staffMineUnread(){ const r = staff.mine; return !!(r && r.lastBy === STAFF_ID && (r.lastAt || 0) > (readMap()["staff:" + online.uid] || 0)); }
function staffInboxUnread(){ return notice.admin ? staff.inbox.filter(r => r.lastBy && r.lastBy !== STAFF_ID && (r.lastAt || 0) > (r.staffSeen || 0)) : []; }
// 운영자가 문의를 보면 '운영진이 읽음'을 방에 남겨서, 다른 운영자 문의함에서도 안 읽음 표시가 꺼진다
function staffSeen(id, at){
  const r = staff.inbox.find(x => x.id === id); if (!r || !online.db || !notice.admin) return;
  at = Math.max(at || 0, r.lastAt || 0); if ((r.staffSeen || 0) >= at) return;
  r.staffSeen = at; online.db.doc(`staffrooms/${id}`).update({ staffSeen:at }).catch(() => {});
}
// 문의방의 '실제로 답한 운영자' 기록 (운영자 화면에만 보인다)
function staffLogWatch(id){
  if (staff.logRoom === id || !online.db) return;
  if (staff.logUnsub) staff.logUnsub();
  staff.log = {}; staff.logRoom = id;
  staff.logUnsub = online.db.collection("stafflog").where("room", "==", id).limit(500).onSnapshot(qs => {
    staff.log = {}; qs.docs.forEach(d => { if (d.exists) staff.log[d.id] = d.data(); });
    const box = document.getElementById("chat-msgs"); if (box && isStaffInbox()){ box._ids = null; renderMsgs(); }
  }, e => console.warn("운영진 답장 기록:", e && e.code));
}
async function staffSend(id, text, at){
  const db = online.db, room = db.doc(`staffrooms/${id}`);
  if (id === online.uid){   // 학생 → 운영진
    await db.collection(`staffrooms/${id}/messages`).add({ by:online.uid, name:me.name, house:me.house, text, at });
    await room.set({ user:online.uid, name:me.name, house:me.house, lastAt:at, lastText:text, lastBy:online.uid }, { merge:true });
    return;
  }
  if (!notice.admin) throw { code:"permission-denied" };
  // 운영자 → 학생: '운영진' 이름으로 보내고, 실제로 답한 운영자는 운영자 전용 기록에 남긴다 (한 번에 함께 저장)
  const msg = db.collection(`staffrooms/${id}/messages`).doc(), b = db.batch();
  b.set(msg, { by:STAFF_ID, name:STAFF_NAME, text, at, staff:true });
  b.set(db.doc(`stafflog/${msg.id}`), { room:id, by:online.uid, name:me.name, at });
  b.update(room, { lastAt:at, lastText:text, lastBy:STAFF_ID, staffSeen:at });
  await b.commit();
}
const chat = { open:null, rooms:[], openRooms:[], openUnsub:null, openDesc:"", delAsk:false, msgs:[], roomsUnsub:null, msgsUnsub:null, chUnsubs:[], chWatched:"", chLatest:{},
  mode:null, query:"", picks:[], groupName:"", showMembers:false, stick:true, lastSend:0, err:"" };
function chName(id){ return id === "plaza" ? "학원 광장" : id.startsWith("house_") && HOUSES[id.slice(6)] ? `${HOUSES[id.slice(6)].name} 휴게실` : id; }
function myChannels(){ return ["plaza", "house_" + me.house]; }
function readMap(){ try { return JSON.parse(localStorage.getItem("asterion-read:" + online.uid)) || {}; } catch(e){ return {}; } }
function markRead(key, at){ const m = readMap(); if ((m[key]||0) >= at) return; m[key] = at; try { localStorage.setItem("asterion-read:" + online.uid, JSON.stringify(m)); } catch(e){} }
function convKey(kind, id){ return kind === "staff" ? "staff:" + id : kind === "ch" ? "ch:" + id : kind === "open" ? "open:" + id : kind === "club" ? "club:" + id : id; }
const CLUB_ROOM = "전투클럽 부실";
function chatPath(kind, id){ return kind === "staff" ? `staffrooms/${id}/messages` : kind === "ch" ? `channels/${id}/messages` : kind === "open" ? `openrooms/${id}/messages` : kind === "club" ? `clubs/${id}/messages` : `rooms/${id}/messages`; }
function personOf(id, fallback){
  if (id === STAFF_ID) return STAFF_PERSON;
  if (id === online.uid) return { ...me, id };
  const o = opponents().find(o => o.id === id); if (o) return o; needStudent(id);
  return { id, name:(fallback && fallback.name) || (rosterGone.has(id) ? "(떠난 학생)" : "(불러오는 중…)"), house:(fallback && HOUSES[fallback.house]) ? fallback.house : "pyra", level:1 };
}
function dmOther(r){ return (r.members||[]).find(u => u !== online.uid) || String(r.id || "").slice(3).split("_").find(u => u && u !== online.uid); }
function roomTitle(r){
  if (r.type === "dm") return personOf(dmOther(r)).name;
  return r.name || "단체방";
}
// 목록에 보이는 1:1 대화방: 내가 들어 있고, 상대도 아직 나가지 않은 방만 (누구든 나간 방은 숨긴다)
function dmVisible(r){ if (!r || r.type !== "dm") return false; const ms = r.members || []; return ms.includes(online.uid) && ms.includes(dmOther(r)); }
function unreadRooms(){
  const m = readMap();
  return chat.rooms.filter(r => dmVisible(r) && (r.lastAt||0) > (m[r.id]||0) && r.lastBy && r.lastBy !== online.uid);
}
function unreadChannels(){
  if (!me) return [];
  const m = readMap();
  return myChannels().filter(c => { const l = chat.chLatest[c]; return l && l.at > (m["ch:"+c]||0) && l.by !== online.uid; });
}
function unreadOpen(){
  const m = readMap();
  return chat.openRooms.filter(r => m["open:" + r.id] && (r.lastAt||0) > m["open:" + r.id] && r.lastBy && r.lastBy !== online.uid);
}
function unreadClub(){
  const c = typeof club !== "undefined" && club.mine, l = c && chat.clubLatest; if (!c || !l || l.cid !== c.id) return 0;
  return l.at > (readMap()["club:" + c.id] || 0) && l.by !== online.uid ? 1 : 0;
}
function chatUnreadCount(){ return unreadRooms().length + unreadChannels().length + unreadOpen().length + unreadClub() + (staffMineUnread() ? 1 : 0) + staffInboxUnread().length; }

function startChat(db, uid){
  stopChat(); staffStart(db, uid); if (notice.admin) staffInboxStart();
  chat.roomsUnsub = db.collection("rooms").where("members", "array-contains", uid).onSnapshot(qs => {
    const before = chatUnreadCount();
    chat.rooms = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).filter(r => r.type === "dm").sort((a,b) => (b.lastAt||0) - (a.lastAt||0));
    if (chat.open && chat.open.kind === "room" && !chat.rooms.find(r => r.id === chat.open.id)) closeConv();
    chatPingCheck("rooms", chat.rooms.filter(dmVisible), r => r.lastBy && r.lastBy !== online.uid, "room");
    afterChatChange(chatUnreadCount() > before);
  }, err => console.warn("대화 목록을 불러오지 못했어요:", err && err.code));
}
function watchChannels(){
  if (!me || !online.db) return;
  watchClubRoom();
  const want = myChannels().join(",");
  if (chat.chWatched === want) return;
  chat.chUnsubs.forEach(u => u()); chat.chUnsubs = []; chat.chWatched = want;
  for (const c of myChannels()){
    chat.chUnsubs.push(online.db.collection(`channels/${c}/messages`).orderBy("at", "desc").limit(1).onSnapshot(qs => {
      const d = qs.docs.find(x => x.exists); if (!d) return;
      const before = chatUnreadCount();
      chat.chLatest[c] = { at:d.data().at || 0, by:d.data().by };
      afterChatChange(chatUnreadCount() > before);
    }, err => console.warn("채널을 불러오지 못했어요:", err && err.code)));
  }
}
// 전투클럽 부실: 내 클럽의 최근 메시지 하나만 지켜본다 (읽지 않음 표시용)
function watchClubRoom(){
  const cid = typeof club !== "undefined" && club.mine ? club.mine.id : "";
  if (chat.clubWatched === cid) return;
  if (chat.clubUnsub) chat.clubUnsub(); chat.clubUnsub = null; chat.clubWatched = cid; chat.clubLatest = null;
  if (!cid || !online.db) return;
  chat.clubUnsub = online.db.collection(`clubs/${cid}/messages`).orderBy("at", "desc").limit(1).onSnapshot(qs => {
    const d = qs.docs.find(x => x.exists); if (!d) return;
    const before = chatUnreadCount();
    chat.clubLatest = { cid, at:d.data().at || 0, by:d.data().by, text:d.data().text || "" };
    afterChatChange(chatUnreadCount() > before);
  }, err => console.warn("전투클럽 부실을 불러오지 못했어요:", err && err.code));
}
function stopChat(){
  staffStop(); chatPing.seen = {}; chatPing.base = {};
  if (chat.roomsUnsub) chat.roomsUnsub(); if (chat.msgsUnsub) chat.msgsUnsub(); if (chat.openUnsub) chat.openUnsub();
  chat.chUnsubs.forEach(u => u());
  Object.assign(chat, { autoOpened:false, open:null, rooms:[], openRooms:[], openUnsub:null, msgs:[], roomsUnsub:null, msgsUnsub:null, chUnsubs:[], chWatched:"", chLatest:{}, mode:null, showMembers:false });
}
function afterChatChange(newUnread){
  if (tab === "chat"){ const l = document.getElementById("chat-list"); if (l) l.innerHTML = chatListHtml(); updateConvHead(); }
  renderTabs();
  if (newUnread && tab !== "chat") toast("새 메시지가 왔어요.");
}
const CHAT_PAGE = 50, CHAT_MAX_LOAD = 300;
function openConv(kind, id){
  if (chat.msgsUnsub) chat.msgsUnsub();
  chat.open = { kind, id }; chat.msgs = []; chat.ord = null; chat.mode = null; chat.showMembers = false; chat.stick = true; chat.err = ""; chat.delAsk = false; chat.leaveAsk = false;
  chat.lim = CHAT_PAGE; chat.more = false; chat.older = false; chat.newBelow = 0;
  if (kind === "open") markRead("open:" + id, Math.max(1, (readMap()["open:" + id] || 0)));
  if (isStaffInbox(chat.open)) staffLogWatch(id);
  chatListen();
  render();
  // 폰에서는 대화창이 화면을 꽉 채우도록 대화창 위쪽으로 스크롤
  if (window.innerWidth <= 700) setTimeout(() => { const m = document.querySelector(".cmain"); if (m && m.scrollIntoView) m.scrollIntoView({ block:"start" }); }, 0);
}
// 표시 순서를 '도착한 순서'로 고정한다.
// 메시지 시각(at)은 보낸 사람 기기 시계 기준이라, 시계가 늦은 학생의 새 메시지가 중간에 끼어드는 일이 있었다.
// 처음 불러온 메시지는 시각 순서로, 그 뒤에 새로 도착한 메시지는 시각과 상관없이 맨 아래에 붙인다. ('더 보기'로 불러온 예전 메시지는 맨 위)
function chatOrder(list){
  const ord = chat.ord || (chat.ord = new Map()), known = list.filter(m => ord.has(m.id));
  if (!ord.size){ list.forEach((m, i) => ord.set(m.id, i)); }
  else {
    let hi = Math.max(...ord.values()), lo = Math.min(...ord.values());
    const knownAt = known.map(m => m.at || 0), minAt = knownAt.length ? Math.min(...knownAt) : Infinity;
    const fresh = list.filter(m => !ord.has(m.id));
    // 예전 메시지(더 보기): 아는 것 중 가장 오래된 것보다 오래됐으면 위에, 오래된 것부터 차례로
    fresh.filter(m => (m.at || 0) < minAt && chat.older).sort((a, b) => (b.at || 0) - (a.at || 0)).forEach(m => ord.set(m.id, --lo));
    // 나머지 새 메시지: 도착한 순서대로 맨 아래
    fresh.filter(m => !ord.has(m.id)).forEach(m => ord.set(m.id, ++hi));
  }
  return list.slice().sort((a, b) => ord.get(a.id) - ord.get(b.id));
}
// 최근 메시지부터 chat.lim개만 받는다 (이전 대화는 '더 보기'로 조금씩)
function chatListen(){
  const o = chat.open; if (!o || !online.db) return;
  if (chat.msgsUnsub) chat.msgsUnsub();
  const { kind, id } = o, lim = kind === "ch" ? CH_KEEP : chat.lim;
  const path = chatPath(kind, id);
  chat.msgsUnsub = online.db.collection(path).orderBy("at", "desc").limit(lim).onSnapshot(qs => {
    if (!chat.open || chat.open.kind !== kind || chat.open.id !== id) return;
    const before = chat.msgs.length ? chat.msgs[chat.msgs.length - 1].at || 0 : 0;
    const rr = kind === "room" ? chat.rooms.find(x => x.id === id) : null, since = rr && rr.since && Number(rr.since[online.uid]) || 0;
    const list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).filter(m => !since || (m.at || 0) >= since).sort((a,b) => (a.at||0) - (b.at||0));
    chat.msgs = chatOrder(list);
    chat.more = kind !== "ch" && qs.docs.length >= lim && lim < CHAT_MAX_LOAD;
    chat.chCut = kind === "ch" && list.length >= CH_KEEP ? Math.min(...list.map(m => Number(m.at) || 0)) : 0;   // 서버 기준 최근 30개 중 가장 오래된 시각 (정리 기준)
    const last = chat.msgs[chat.msgs.length - 1];
    if (last && !chat.stick && before && (last.at || 0) > before && last.by !== online.uid) chat.newBelow += chat.msgs.filter(m => (m.at || 0) > before && m.by !== online.uid).length;
    if (last && tab === "chat") markRead(convKey(kind, id), last.at || 0);
    if (tab === "chat" && isStaffInbox(chat.open)) staffSeen(id, last ? last.at || 0 : 0);
    renderMsgs(); renderTabs();
    const l = document.getElementById("chat-list"); if (l) l.innerHTML = chatListHtml();
  }, err => { chat.err = err && err.code === "permission-denied" ? "채팅을 불러올 권한이 없어요. Firestore 규칙이 제대로 게시됐는지 확인해 주세요." : "대화를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."; renderMsgs(); });
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-chat-older]")){ chatLoadOlder(); const b = ev.target.closest("[data-chat-older]"); b.disabled = true; b.textContent = "불러오는 중…"; return; }
  if (ev.target.closest("#chat-newpill")){ const box = document.getElementById("chat-msgs"); if (box){ box.scrollTop = box.scrollHeight; } chat.stick = true; chat.newBelow = 0; renderNewPill(); }
});
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-chat-pdf]"); if (b) exportDmPdf(b); });
/* ---- 1:1 대화를 PDF로 저장: 대화 전체를 깔끔한 인쇄용 문서로 만들어 인쇄 창을 연다 (인쇄 창에서 'PDF로 저장'을 고르면 돼요) ---- */
const DM_PDF_MAX = 1000;
async function exportDmPdf(btn){
  const r = curRoom(); if (!r || r.type !== "dm" || !online.db) return;
  if (btn){ btn.disabled = true; btn.textContent = "준비 중…"; }
  const done = () => { if (btn){ btn.disabled = false; btn.textContent = "PDF로 저장"; } };
  try {
    const qs = await online.db.collection(chatPath("room", r.id)).orderBy("at", "desc").limit(DM_PDF_MAX).get();
    const since = r.since && Number(r.since[online.uid]) || 0;
    const list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).filter(m => !since || (m.at || 0) >= since).sort((a, b) => (a.at || 0) - (b.at || 0));
    if (!list.length){ toast("저장할 대화가 아직 없어요."); done(); return; }
    const oid = (r.members||[]).find(u => u !== online.uid) || r.id.slice(3).split("_").find(u => u !== online.uid), other = personOf(oid);
    const nameOf = m => m.by === online.uid ? me.name : personOf(m.by, m).name;
    const pad = n => String(n).padStart(2, "0"), now = new Date();
    const stamp = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
    const hm = t => { const d = new Date(t || 0); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    let body = "", prevDay = "";
    for (const m of list){
      const day = dayLabel(m.at || 0);
      if (day !== prevDay){ body += `<h2>${esc(day)}</h2>`; prevDay = day; }
      if (m.sys){ body += `<p class="sys">${esc(m.text)}</p>`; continue; }
      body += `<div class="m${m.by === online.uid ? " me" : ""}"><div class="h"><b>${esc(nameOf(m))}</b><span>${hm(m.at)}</span></div><div class="t">${esc(m.text)}</div></div>`;
    }
    const first = list[0].at || 0, last = list[list.length - 1].at || 0;
    const title = `아스테리온 1:1 대화 - ${other.name} - ${stamp}`;
    const doc = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
      @page{size:A4;margin:16mm 14mm}
      *{box-sizing:border-box}
      body{margin:0;font-family:"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;font-size:11pt;line-height:1.55;color:#1d1d1f;background:#fff}
      header{border-bottom:2px solid #8d6f2a;padding-bottom:8px;margin-bottom:6px}
      header h1{font-size:16pt;margin:0 0 2px;font-family:"Nanum Myeongjo","AppleMyungjo",serif}
      header p{margin:0;color:#666;font-size:9.5pt}
      h2{font-size:9.5pt;font-weight:600;color:#8d6f2a;margin:14px 0 6px;padding-bottom:2px;border-bottom:1px solid #e6dcc4}
      .m{margin:0 0 7px;break-inside:avoid;page-break-inside:avoid}
      .h{display:flex;gap:8px;align-items:baseline;font-size:9.5pt}
      .h b{font-weight:700}
      .h span{color:#888;font-size:8.5pt}
      .me .h b{color:#8d6f2a}
      .t{white-space:pre-wrap;word-break:break-word;padding-left:2px}
      .sys{text-align:center;color:#888;font-size:9pt;margin:6px 0}
      footer{margin-top:16px;color:#999;font-size:8.5pt;text-align:center}
    </style></head><body>
      <header><h1>${esc(me.name)} · ${esc(other.name)}</h1>
      <p>아스테리온 마법학원 1:1 대화 · ${esc(dayLabel(first))} ~ ${esc(dayLabel(last))} · 메시지 ${list.length.toLocaleString()}개 · ${esc(stamp)} 저장</p></header>
      ${body}
      ${qs.docs.length >= DM_PDF_MAX ? `<footer>최근 ${DM_PDF_MAX.toLocaleString()}개까지만 담았어요.</footer>` : ""}
    </body></html>`;
    const old = document.getElementById("dm-pdf-frame"); if (old) old.remove();
    const fr = document.createElement("iframe");
    fr.id = "dm-pdf-frame"; fr.setAttribute("aria-hidden", "true");
    fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(fr);
    const w = fr.contentWindow, d = w.document; d.open(); d.write(doc); d.close();
    const go = () => { try { w.focus(); w.print(); } catch(e){ toast("인쇄 창을 열지 못했어요. 다른 브라우저에서 다시 시도해 주세요."); } done(); setTimeout(() => fr.remove(), 60000); };
    if (d.readyState === "complete") setTimeout(go, 150); else fr.onload = () => setTimeout(go, 150);
    toast("인쇄 창에서 대상을 'PDF로 저장'으로 고르면 PDF 파일로 저장돼요.");
  } catch(e){ toast("대화를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."); done(); }
}
function chatLoadOlder(){
  if (!chat.open || !chat.more || chat.older) return;
  chat.older = true; chat.lim = Math.min(CHAT_MAX_LOAD, chat.lim + CHAT_PAGE); chat.stick = false; chatListen();
}
/* ---- 단체 채팅(광장·탑 채팅)은 최근 30개만 남기고 이전 메시지는 지운다 ---- */
const CH_KEEP = 30, chClean = {};
async function cleanChannel(ch, force, knownCut){
  if (!online.db) return;
  const now = Date.now(); if (!force && now - (chClean[ch] || 0) < 60000) return; // 채널마다 1분에 한 번까지
  chClean[ch] = now;
  try {
    const col = online.db.collection(`channels/${ch}/messages`);
    // 최근 CH_KEEP개 중 가장 오래된 시각보다 더 오래된 메시지만 지운다.
    // 보통은 채팅 화면이 서버에서 받아 둔 최근 30개로 기준(knownCut)을 정하고, 운영자 일괄 정리 때만 서버에서 다시 센다.
    let cut = knownCut || 0;
    if (!cut){
      const top = await col.orderBy("at", "desc").limit(CH_KEEP).get({ source:"server" }).catch(() => null);
      if (!top || top.docs.length < CH_KEEP) return;
      cut = Math.min(...top.docs.map(d => Number(d.data().at) || 0));
    }
    if (!cut) return;
    const old = await col.where("at", "<", cut).limit(200).get();
    let n = 0; for (const d of old.docs){ try { await (d.ref || col.doc(d.id)).delete(); n++; } catch(e){} }
    if (n && force) console.info(`${ch} 채팅에서 지난 메시지 ${n}개를 정리했어요.`);
  } catch(e){ console.warn("채팅 정리 실패:", e && e.code); }
}
// 운영자가 접속하면 모든 단체 채팅을 한 번 정리한다
let chAdminCleaned = false;
function adminCleanChannels(){ if (chAdminCleaned || !notice.admin || !online.db) return; chAdminCleaned = true; for (const c of ["plaza", ...Object.keys(HOUSES).map(h => "house_" + h)]) cleanChannel(c, true); }
function closeConv(){ if (chat.msgsUnsub) chat.msgsUnsub(); chat.msgsUnsub = null; chat.open = null; chat.msgs = []; chat.showMembers = false; }
function curOpen(){ return chat.open && chat.open.kind === "open" ? chat.openRooms.find(r => r.id === chat.open.id) : null; }
function curRoom(){ return chat.open && chat.open.kind === "room" ? chat.rooms.find(r => r.id === chat.open.id) : null; }
function fmtTime(t){
  const d = new Date(t), now = new Date();
  const hm = `${d.getHours() < 12 ? "오전" : "오후"} ${((d.getHours()+11)%12)+1}:${String(d.getMinutes()).padStart(2,"0")}`;
  return d.toDateString() === now.toDateString() ? hm : `${d.getMonth()+1}/${d.getDate()} ${hm}`;
}
function dayLabel(t){ const d = new Date(t); return `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일`; }

function chatListHtml(){
  const m = readMap(), o = chat.open;
  const item = (kind, id, title, sub, unread, pic) => `<button class="citem${o && o.kind===kind && o.id===id ? " on" : ""}" data-chat-open="${kind}:${esc(id)}">
      ${pic}<span class="cmeta"><span class="ct">${esc(title)}</span><span class="cs">${sub}</span></span>${unread ? `<span class="cdot" aria-label="읽지 않음"></span>` : ""}</button>`;
  const chIcon = c => `<span class="avatar ph" aria-hidden="true" style="--hc:${c==="plaza" ? "var(--brass)" : HOUSES[me.house].color};width:34px;height:34px;font-size:15px">${c==="plaza" ? "✦" : "◆"}</span>`;
  const chans = myChannels().map(c => { const l = chat.chLatest[c];
    return item("ch", c, chName(c), c === "plaza" ? "학원의 모든 학생이 함께하는 단체 채팅" : "같은 탑 학생만", l && l.at > (m["ch:"+c]||0) && l.by !== online.uid, chIcon(c)); }).join("");
  const dms = chat.rooms.filter(dmVisible);
  const openItem = r => { const joined = !!m["open:" + r.id];
    const pic = `<span class="avatar ph" aria-hidden="true" style="--hc:var(--brass-deep);width:34px;height:34px;font-size:15px">#</span>`;
    const sub = r.lastText ? `${esc(r.lastText.slice(0, 26))}${r.lastText.length > 26 ? "…" : ""}` : esc(r.desc || "누구나 들어올 수 있어요");
    return item("open", r.id, r.name || "채팅방", sub, joined && (r.lastAt||0) > m["open:" + r.id] && r.lastBy && r.lastBy !== online.uid, pic); };
  const roomItem = r => { const other = r.type === "dm" ? personOf(dmOther(r)) : null;
    const pic = other ? avatar(other, 34) : `<span class="avatar ph" aria-hidden="true" style="--hc:var(--vellum-dim);width:34px;height:34px;font-size:13px">${(r.members||[]).length}</span>`;
    const sub = r.lastText ? `${esc(r.lastText.slice(0, 26))}${r.lastText.length > 26 ? "…" : ""}` : (r.type === "dm" ? "대화를 시작해 보세요" : `${(r.members||[]).length}명`);
    return item("room", r.id, roomTitle(r), sub, (r.lastAt||0) > (m[r.id]||0) && r.lastBy && r.lastBy !== online.uid, pic); };
  const cm = typeof club !== "undefined" && club.mine;
  const clubItem = cm ? item("club", cm.id, CLUB_ROOM, chat.clubLatest && chat.clubLatest.cid === cm.id && chat.clubLatest.text ? esc(chat.clubLatest.text.slice(0, 26)) + (chat.clubLatest.text.length > 26 ? "…" : "") : `${esc(cm.emblem || "⚔️")} ${esc(cm.name)} 클럽원 ${cm.members.length}명`,
    !!unreadClub(), `<span class="avatar ph" aria-hidden="true" style="--hc:var(--hp);width:34px;height:34px;font-size:15px">${esc(cm.emblem || "⚔️")}</span>`) : "";
  return `<div class="csec"><span class="label">단체 채팅</span></div>${chans}${clubItem}
    <div class="csec"><span class="label">1:1 대화</span><button class="linkbtn" data-chat-mode="newdm" style="font-size:12px">+ 새 대화</button></div>
    ${dms.length ? dms.map(roomItem).join("") : `<p class="muted cempty">아직 1:1 대화가 없어요.</p>`}
    ${staffListHtml(item)}`;
}
function staffListHtml(item){
  const cut = t => t ? `${esc(t.slice(0, 26))}${t.length > 26 ? "…" : ""}` : "";
  const r = staff.mine;
  let out = `<div class="csec"><span class="label">운영진 문의</span></div>`
    + item("staff", online.uid, STAFF_NAME, r && r.lastText ? (r.lastBy === STAFF_ID ? "운영진: " : "") + cut(r.lastText) : "궁금한 점 · 오류 · 롤백을 알려 주세요", staffMineUnread(), avatar(STAFF_PERSON, 34));
  if (notice.admin){
    const un = staffInboxUnread().length;
    out += `<div class="csec"><span class="label">⚜ 운영진 문의함${un ? ` <span class="staffcnt num">${un}</span>` : ""}</span></div>`;
    out += staff.inbox.length ? staff.inbox.map(x => { const st = personOf(x.id, { name:x.name, house:x.house });
      return item("staff", x.id, st.name, (x.lastBy === STAFF_ID ? "운영진: " : "") + cut(x.lastText || ""), x.lastBy && x.lastBy !== STAFF_ID && (x.lastAt || 0) > (x.staffSeen || 0), avatar(st, 34)); }).join("")
      : `<p class="muted cempty">아직 들어온 문의가 없어요.</p>`;
  }
  return out;
}
// 메시지 한 개의 HTML (앞 메시지 m0과 이어지는지, 날짜가 바뀌는지를 보고 만든다)
function msgOneHtml(m, prev, prevDay){ return `<div class="cgrp" data-mid="${esc(m.id || "")}">${msgOneInner(m, prev, prevDay)}</div>`; }
function msgOneInner(m, prev, prevDay){
  let out = "";
  const day = dayLabel(m.at || 0);
  if (day !== prevDay){ out += `<div class="cday"><span>${day}</span></div>`; prev = null; }
  if (m.sys) return out + `<div class="csys">${esc(m.text)}</div>`;
  const inbox = isStaffInbox(), mine = m.by === online.uid || (inbox && m.by === STAFF_ID), cont = prev && !prev.sys && prev.by === m.by && (m.at - prev.at) < 5*60000;
  const p = personOf(m.by, m), pa = m.by === STAFF_ID ? "" : pAttr(m.by);
  const who = inbox && m.by === STAFF_ID ? `<div class="cstaffby">답장 · ${esc((staff.log[m.id] && staff.log[m.id].name) || "확인 중…")}</div>` : "";
  return out + `<div class="cmsg${mine ? " mine" : ""}${cont ? " cont" : ""}">
      ${mine ? "" : `<div class="cav plink"${cont ? "" : pa}>${cont ? "" : avatar(p, 30)}</div>`}
      <div class="cbody">${cont || mine ? "" : `<div class="cwho plink"${pa}>${p.title && titleById(p.title) ? `<span class="worn" style="font-size:11px">「${titleLabel(p.title, p.house)}」</span> ` : ""}${esc(p.name)} ${p.staff ? `<span class="chip staffchip">공식</span>` : `<span class="muted" style="font-weight:400;font-size:11px">${clsOf(p)}클래스</span>`}</div>`}
        <div class="crow"><div class="cbub">${esc(m.text)}</div><span class="ctime">${fmtTime(m.at || 0)}</span></div>${who}</div>
    </div>`;
}
function msgsHeadKey(){ return [chat.err || "", chat.more ? 1 : 0, chat.older ? 1 : 0, chat.open ? chat.open.kind + ":" + chat.open.id : ""].join("|"); }
function msgsHtml(){
  if (chat.err) return `<p class="lerr" style="margin:12px">${esc(chat.err)}</p>`;
  if (!chat.msgs.length) return `<p class="muted" style="text-align:center;margin:40px 12px">아직 메시지가 없어요. 첫 인사를 건네 보세요.</p>`;
  let out = chat.more ? `<div class="cmore"><button class="btn mini" data-chat-older="1">${chat.older ? "불러오는 중…" : "이전 대화 더 보기"}</button></div>` : "";
  if (!chat.more && chat.open && chat.open.kind !== "ch" && chat.msgs.length >= CHAT_MAX_LOAD) out = `<div class="csys">최근 ${CHAT_MAX_LOAD}개까지만 보여요.</div>`;
  if (chat.open && chat.open.kind === "ch" && chat.msgs.length) out = `<div class="csys">단체 채팅은 최근 ${CH_KEEP}개만 남아요.</div>`;
  let prev = null, prevDay = "";
  for (const m of chat.msgs){ out += msgOneHtml(m, prev, prevDay); prevDay = dayLabel(m.at || 0); prev = m; }
  return out;
}
function renderMsgs(){
  const box = document.getElementById("chat-msgs"); if (!box) return;
  const fromBottom = box.scrollHeight - box.scrollTop; let top = box.scrollTop;
  // 새 메시지가 끝에만 붙은 경우에는 전체를 다시 그리지 않고 새 것만 덧붙인다 (사진·말풍선을 매번 다시 그리지 않아서 훨씬 가볍다)
  const ids = chat.msgs.map(m => m.id), old = box._ids || null, head = msgsHeadKey();
  // 앞에서 k개가 빠지고(단체 채팅은 최근 30개만 유지) 뒤에 새 메시지가 붙은 경우를 찾는다
  let k = -1;
  if (old && old.length && ids.length && !chat.err && box._head === head){
    for (let c = 0; c < old.length; c++){ const rest = old.length - c; if (rest <= ids.length && old.slice(c).every((id, i) => ids[i] === id)){ k = c; break; } }
  }
  if (k >= 0){
    if (k > 0){
      // 위쪽 오래된 메시지를 지워도 읽던 자리가 튀지 않도록, 남는 첫 메시지의 위치 변화만큼 보정한다
      const grps = box.querySelectorAll(":scope > .cgrp"), anchor = grps[k] && grps[k].firstElementChild, y0 = anchor ? anchor.offsetTop : 0;
      for (let i = 0; i < k && i < grps.length; i++) grps[i].remove();
      if (anchor) top = Math.max(0, top + (anchor.offsetTop - y0));
      const first = box.querySelector(":scope > .cgrp"); if (first && chat.msgs[0]) first.outerHTML = msgOneHtml(chat.msgs[0], null, "");
    }
    const keep = old.length - k;
    if (ids.length > keep){
      let html = "";
      for (let i = keep; i < chat.msgs.length; i++){ const pv = chat.msgs[i - 1]; html += msgOneHtml(chat.msgs[i], pv || null, pv ? dayLabel(pv.at || 0) : ""); }
      box.insertAdjacentHTML("beforeend", html);
    }
  } else box.innerHTML = msgsHtml();
  box._ids = ids; box._head = head;
  if (chat.stick){ chatStickBottom(box); chat.newBelow = 0; }
  else if (chat.older){ box.scrollTop = box.scrollHeight - fromBottom; chat.older = false; }
  else box.scrollTop = top;
  renderNewPill();
}
// 맨 아래를 보고 있었다면, 사진이 늦게 뜨거나 키보드가 올라와 높이가 바뀌어도 계속 맨 아래에 붙어 있게 한다
function chatStickBottom(box){
  box = box || document.getElementById("chat-msgs"); if (!box) return;
  chat.stickLock = Date.now(); box.scrollTop = box.scrollHeight;
  requestAnimationFrame(() => { if (chat.stick) box.scrollTop = box.scrollHeight; });
  setTimeout(() => { if (chat.stick) box.scrollTop = box.scrollHeight; }, 180);
}
["wheel", "touchmove", "pointerdown", "keydown"].forEach(t => addEventListener(t, ev => { if (ev.target && ev.target.closest && ev.target.closest("#chat-msgs")) chat.userScrollAt = Date.now(); }, { passive:true, capture:true }));
if (window.visualViewport) visualViewport.addEventListener("resize", () => { if (tab === "chat" && chat.stick) chatStickBottom(); });
addEventListener("resize", () => { if (tab === "chat" && chat.stick) chatStickBottom(); });
document.addEventListener("focusin", ev => { if (ev.target && ev.target.id === "chat-input" && chat.stick) setTimeout(() => chatStickBottom(), 250); });
function renderNewPill(){
  const el = document.getElementById("chat-newpill"); if (!el) return;
  el.hidden = !(chat.newBelow > 0 && !chat.stick);
  el.textContent = `새 메시지 ${chat.newBelow}개 ↓`;
}
function convHeadHtml(){
  const o = chat.open; if (!o) return "";
  if (o.kind === "ch") return `<div><div class="ctitle2">${esc(chName(o.id))}</div><div class="muted" style="font-size:12px">${o.id === "plaza" ? "학원의 모든 학생이 함께 쓰는 채널" : `${HOUSES[me.house].name} 학생들만 들어올 수 있어요`}</div></div>`;
  if (o.kind === "club"){ const c = club.mine; return `<div><div class="ctitle2">${CLUB_ROOM}</div><div class="muted" style="font-size:12px">${c && c.id === o.id ? `${esc(c.emblem || "⚔️")} ${esc(c.name)} · 클럽원 ${c.members.length}명만 들어올 수 있어요` : "전투클럽 클럽원만 들어올 수 있어요"}</div></div>`; }
  if (o.kind === "staff"){
    if (isStaffInbox(o)){ const r = staff.inbox.find(x => x.id === o.id) || {}, st = personOf(o.id, { name:r.name, house:r.house });
      return `<div class="row" style="gap:10px;align-items:center;flex-wrap:nowrap;min-width:0">${avatar(st, 34)}<div style="min-width:0"><div class="ctitle2">${esc(st.name)} 님의 문의</div>
        <div class="muted" style="font-size:12px">운영진 문의함 · 답장은 '운영진' 이름으로 가요 · 실제로 답한 운영자는 운영자에게만 보여요</div></div></div>`; }
    return `<div class="row" style="gap:10px;align-items:center;flex-wrap:nowrap;min-width:0">${avatar(STAFF_PERSON, 34)}<div style="min-width:0"><div class="ctitle2">${STAFF_NAME} <span class="chip staffchip">공식</span></div>
      <div class="muted" style="font-size:12px">아스테리온 운영진에게 보내는 1:1 문의 · 운영자가 확인하고 답해 드려요 · 게임 밖 문의: <a href="${STAFF_LINK}" target="_blank" rel="noopener" style="color:var(--brass)">${STAFF_LINK.replace(/^https?:\/\//, "")}</a></div></div></div>`;
  }
  if (o.kind === "open"){ const r = curOpen(); if (!r) return "";
    const mine = r.createdBy === online.uid, maker = personOf(r.createdBy, { name:r.creatorName, house:r.creatorHouse });
    return `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div style="min-width:0"><div class="ctitle2"># ${esc(r.name || "채팅방")}</div>
      <div class="muted" style="font-size:12px">${r.desc ? esc(r.desc) + " · " : ""}만든 학생 ${esc(maker.name)}</div></div>
      ${mine ? (chat.delAsk ? `<span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn mini" data-chat-del="no">취소</button><button class="btn mini" data-chat-del="yes">방 삭제</button></span>`
        : `<button class="linkbtn" data-chat-del="ask" style="font-size:12px;flex:none">방 삭제</button>`) : ""}</div>`; }
  const r = curRoom(); if (!r) return "";
  if (r.type === "dm"){ const oid = (r.members||[]).find(u => u !== online.uid) || r.id.slice(3).split("_").find(u => u !== online.uid), other = personOf(oid), gone = !(r.members||[]).includes(oid);
    return `<div class="row" style="gap:10px;align-items:center;flex-wrap:nowrap;min-width:0;justify-content:space-between">
      <div class="row" style="gap:10px;align-items:center;flex-wrap:nowrap;min-width:0">${avatar(other, 34)}<div style="min-width:0"><div class="ctitle2">${esc(other.name)}</div>
      <div class="muted" style="font-size:12px">${gone ? "상대가 대화방을 나갔어요 · 메시지를 보내면 다시 초대돼요" : `${HOUSES[other.house] ? HOUSES[other.house].name : ""} · ${clsOf(other)}클래스`}</div></div></div>
      ${chat.leaveAsk ? `<span class="row" style="gap:4px;flex-wrap:nowrap;flex:none;align-items:center"><span class="muted" style="font-size:11.5px">지난 대화가 사라져요</span><button class="btn mini" data-chat-leave="no">취소</button><button class="btn mini danger" data-chat-leave="yes">나가기</button></span>`
        : `<span class="row" style="gap:10px;flex-wrap:nowrap;flex:none;align-items:center"><button class="linkbtn" data-chat-pdf="1" style="font-size:12px;flex:none">PDF로 저장</button><button class="linkbtn" data-chat-leave="ask" style="font-size:12px;flex:none">나가기</button></span>`}</div>`; }
  return `<div><div class="ctitle2">${esc(r.name || "단체방")}</div><button class="linkbtn" data-chat-members="1" style="font-size:12px">멤버 ${(r.members||[]).length}명 ${chat.showMembers ? "접기" : "보기"}</button></div>`;
}
function updateConvHead(){ const h = document.getElementById("chat-head"); if (h) h.innerHTML = convHeadHtml(); }
function pickerHtml(excludeIds, multi){
  const q = chat.query.trim().toLowerCase(); rosterLoad();
  const all = opponents().filter(o => !excludeIds.includes(o.id)).sort((a,b) => a.name.localeCompare(b.name, "ko"));
  const hits = (q ? all.filter(o => (o.name||"").toLowerCase().includes(q)) : all).slice(0, 10);
  if (!hits.length) return `<p class="muted" style="margin:4px 2px;font-size:13px">${q ? "그 이름의 학생이 없어요." : "초대할 수 있는 학생이 없어요."}</p>`;
  return hits.map(o => { const on = chat.picks.includes(o.id);
    return `<button type="button" class="rhit${on ? " picked" : ""}" data-chat-pick="${esc(o.id)}" aria-pressed="${on}">${avatar(o, 28)}<span class="nm">${esc(o.name)}</span>
      <span class="muted" style="font-size:12px">${HOUSES[o.house].name} · ${clsOf(o)}클래스</span>${multi ? `<span class="ccheck">${on ? "✓" : ""}</span>` : ""}</button>`; }).join("");
}
function modeHtml(){
  if (chat.mode === "newdm") return `<div class="cpane stack">
      <div class="row" style="gap:8px;align-items:center"><button class="btn mini cback" data-chat-back="1">← 목록</button><span class="ctitle2">새 1:1 대화</span></div>
      <input type="search" id="chat-q" placeholder="대화할 학생 이름 검색" value="${esc(chat.query)}" autocomplete="off" style="max-width:none">
      <div id="chat-pick" class="rresults">${pickerHtml([], false)}</div></div>`;
  if (chat.mode === "newopen") return `<div class="cpane stack">
      <div class="row" style="gap:8px;align-items:center"><button class="btn mini cback" data-chat-back="1">← 목록</button><span class="ctitle2">공개 채팅방 만들기</span></div>
      <p class="muted" style="margin:0;font-size:13px">공개 채팅방은 학원의 모든 학생이 목록에서 보고 자유롭게 들어올 수 있어요.</p>
      <label class="stack" style="gap:4px"><span class="label">방 이름</span><input type="text" id="chat-gname" maxlength="20" placeholder="예: 별빛 호수 낚시 모임" value="${esc(chat.groupName)}" style="max-width:none"></label>
      <label class="stack" style="gap:4px"><span class="label">한 줄 소개 (선택)</span><input type="text" id="chat-gdesc" maxlength="60" placeholder="예: 황금 잉어를 낚은 사람 자랑하는 곳" value="${esc(chat.openDesc)}" style="max-width:none"></label>
      ${chat.err ? `<div class="lerr">${esc(chat.err)}</div>` : ""}
      <button class="btn primary" data-chat-create-open="1">채팅방 만들기</button></div>`;
  if (chat.mode === "newgroup") return `<div class="cpane stack">
      <div class="row" style="gap:8px;align-items:center"><button class="btn mini cback" data-chat-back="1">← 목록</button><span class="ctitle2">단체방 만들기</span></div>
      <label class="stack" style="gap:4px"><span class="label">방 이름</span><input type="text" id="chat-gname" maxlength="20" placeholder="예: 별빛 호수 낚시 모임" value="${esc(chat.groupName)}" style="max-width:none"></label>
      <div class="stack" style="gap:6px"><span class="label">초대할 학생 · <span class="num">${chat.picks.length}</span>명 선택</span>
        <input type="search" id="chat-q" placeholder="이름으로 검색" value="${esc(chat.query)}" autocomplete="off" style="max-width:none">
        <div id="chat-pick" class="rresults">${pickerHtml([], true)}</div></div>
      ${chat.err ? `<div class="lerr">${esc(chat.err)}</div>` : ""}
      <button class="btn primary" data-chat-create="1">단체방 만들기</button></div>`;
  return "";
}
function membersHtml(){
  const r = curRoom(); if (!r || r.type !== "group" || !chat.showMembers) return "";
  return `<div class="cmembers stack">
    <div class="flist">${(r.members||[]).map(id => { const p = personOf(id); return `<div class="fcard" style="padding:6px 10px">${personLine(p, 28)}${id === r.createdBy ? `<span class="chip">방장</span>` : ""}</div>`; }).join("")}</div>
    ${(r.members||[]).length < GROUP_MAX ? `<details class="biobox"${chat.query ? " open" : ""}><summary>학생 초대하기</summary>
      <div class="stack" style="gap:6px;margin-top:6px"><input type="search" id="chat-q" placeholder="이름으로 검색" value="${esc(chat.query)}" autocomplete="off" style="max-width:none">
      <div id="chat-pick" class="rresults">${pickerHtml(r.members||[], true)}</div>
      <button class="btn mini primary" data-chat-invite="1" ${chat.picks.length ? "" : "disabled"} style="align-self:flex-end">${chat.picks.length}명 초대</button></div></details>` : ""}
    <div class="row" style="justify-content:flex-end">${chat.leaveAsk ? `<span class="muted" style="font-size:13px;align-self:center">정말 나갈까요?</span><button class="btn mini" data-chat-leave="no">아니요</button><button class="btn mini" data-chat-leave="yes">나가기</button>`
      : `<button class="linkbtn" data-chat-leave="ask" style="font-size:12px">단체방 나가기</button>`}</div>
  </div>`;
}
function chatView(){
  watchChannels();
  if (!chat.open && !chat.mode && !chat.autoOpened && online.db){ chat.autoOpened = true; setTimeout(() => { if (tab === "chat" && !chat.open && !chat.mode) openConv("ch", "plaza"); }, 0); }
  if (chat.open && chat.msgs.length) markRead(convKey(chat.open.kind, chat.open.id), chat.msgs[chat.msgs.length-1].at || 0);
  if (chat.open && isStaffInbox(chat.open)) staffSeen(chat.open.id, chat.msgs.length ? chat.msgs[chat.msgs.length-1].at || 0 : 0);
  const hasMain = !!(chat.open || chat.mode);
  const main = chat.mode ? modeHtml() : chat.open ? `<div class="cconv">
      <div class="chead"><button class="btn mini cback" data-chat-back="1">←</button><div id="chat-head" style="min-width:0;flex:1">${convHeadHtml()}</div></div>
      ${membersHtml()}
      <div class="cmsgwrap"><div id="chat-msgs" class="cmsgs">${msgsHtml()}</div>
        <button type="button" id="chat-newpill" class="cnewpill" hidden>새 메시지 ↓</button></div>
      <form id="chat-form" class="cform"><textarea id="chat-input" rows="1" maxlength="${MSG_MAX}" placeholder="메시지 보내기 (Enter 전송 · Shift+Enter 줄바꿈)">${esc(chat.draft||"")}</textarea>
        <button class="btn primary" type="submit">보내기</button></form>
    </div>` : `<div class="cpane cempty-main"><p class="muted">왼쪽에서 대화를 고르거나 새 대화를 시작해 보세요.</p></div>`;
  return `<section class="chat">
    <aside id="chat-list" class="clist${hasMain ? " hide-m" : ""}">${chatListHtml()}</aside>
    <div class="cmain${hasMain ? "" : " hide-m"}">${main}</div>
  </section>`;
}
async function sendMsg(){
  const t = (chat.draft || "").trim();
  if (!t || !chat.open || !online.db) return;
  if (Date.now() - chat.lastSend < 400) return;
  chat.lastSend = Date.now();
  // 내 메시지는 지금 보이는 마지막 메시지보다 늘 뒤에 오도록 (상대 기기 시계가 빨라도 순서가 꼬이지 않게)
  const lastAt = chat.msgs.reduce((m, x) => Math.max(m, x.at || 0), 0);
  const text = t.slice(0, MSG_MAX), at = Math.max(srvNow(), lastAt + 1);
  const o = chat.open, path = chatPath(o.kind, o.id);
  chat.draft = ""; const inp = document.getElementById("chat-input"); if (inp){ inp.value = ""; autoGrow(inp); }
  chat.stick = true;
  try {
    if (o.kind === "staff"){ await staffSend(o.id, text, at); bump("chat"); save(); return; }
    await online.db.collection(path).add({ by:online.uid, name:me.name, house:me.house, text, at });
    bump("chat"); save();
    // 광장·휴게실 정리는 방금 메시지를 보낸 사람 한 명만 한다 (모두가 10분마다 하면 그만큼 읽기가 늘어난다)
    if (o.kind === "ch" && chat.chCut) cleanChannel(o.id, false, chat.chCut);
    if (o.kind === "room"){
      const r = chat.rooms.find(x => x.id === o.id), up = { lastAt:at, lastText:text, lastBy:online.uid };
      // 1:1에서 상대가 나가 있었다면, 이 메시지부터 다시 보이도록 상대를 대화방에 되돌린다
      if (o.id.startsWith("dm_")){ const other = o.id.slice(3).split("_").find(u => u !== online.uid);
        if (other && !(r && (r.members || []).includes(other))){ up.members = firebase.firestore.FieldValue.arrayUnion(other); if (r && (r.lastAt || 0) > 0) up[`since.${other}`] = at - 1; } } // 예전 대화가 있던 방이면 상대에게는 지금부터 보이게
      await online.db.doc(`rooms/${o.id}`).update(up);
    }
    if (o.kind === "open") await online.db.doc(`openrooms/${o.id}`).update({ lastAt:at, lastText:text, lastBy:online.uid });
  } catch(e){
    chat.draft = text; if (inp) inp.value = text;
    toast(e && e.code === "permission-denied" ? "메시지를 보낼 권한이 없어요. Firestore 규칙을 확인해 주세요." : "메시지를 보내지 못했어요. 다시 시도해 주세요.");
  }
}
async function sysMsg(roomId, text){
  const at = srvNow();
  await online.db.collection(`rooms/${roomId}/messages`).add({ by:online.uid, name:me.name, house:me.house, text, at, sys:true });
  await online.db.doc(`rooms/${roomId}`).update({ lastAt:at, lastText:text, lastBy:online.uid });
}
async function openDm(otherId){
  if (otherId === STAFF_ID){ tab = "chat"; chat.mode = null; chat.query = ""; openConv("staff", online.uid); return; }
  const ids = [online.uid, otherId].sort(), id = "dm_" + ids.join("_");
  tab = "chat"; chat.mode = null; chat.query = "";
  if (!chat.rooms.find(r => r.id === id)){
    // 처음 열거나, 예전에 나갔던 대화방에 다시 들어온다 (나간 뒤의 대화부터 보인다)
    const F = firebase.firestore.FieldValue, now = Date.now(), ref = online.db.doc(`rooms/${id}`);
    let state = "new";
    try { const sn = await ref.get(); if (sn.exists) state = (sn.data().members || []).includes(online.uid) ? "member" : "left"; }
    catch(e){ state = "left"; } // 읽을 수 없으면 내가 나갔던 방
    try {
      if (state === "new") await ref.set({ type:"dm", members:[online.uid], createdBy:online.uid, createdAt:now, lastAt:0, lastText:"", lastBy:"" });
      else if (state === "left") await ref.set({ type:"dm", members:F.arrayUnion(online.uid), createdBy:online.uid, since:{ [online.uid]:now } }, { merge:true }); // 아직 없는 방이어도 이 한 번으로 만들어진다
    } catch(e){ toast("대화방을 열지 못했어요. Firestore 규칙을 확인해 주세요."); render(); return; }
  }
  openConv("room", id);
}
async function createOpenRoom(){
  const name = chat.groupName.trim(), desc = chat.openDesc.trim();
  if (!name){ chat.err = "방 이름을 적어 주세요."; render(); return; }
  if (chat.openRooms.some(r => (r.name||"").trim() === name)){ chat.err = "같은 이름의 채팅방이 이미 있어요."; render(); return; }
  const at = Date.now();
  try {
    const ref = await online.db.collection("openrooms").add({ name:name.slice(0,20), desc:desc.slice(0,60), createdBy:online.uid, creatorName:me.name, creatorHouse:me.house, createdAt:at, lastAt:at, lastText:`${me.name}님이 채팅방을 열었어요`, lastBy:online.uid });
    await online.db.collection(`openrooms/${ref.id}/messages`).add({ by:online.uid, name:me.name, house:me.house, text:`${me.name}님이 채팅방을 열었어요.`, at, sys:true });
    chat.groupName = ""; chat.openDesc = ""; chat.err = "";
    if (!chat.openRooms.find(r => r.id === ref.id)) chat.openRooms.unshift({ id:ref.id, name, desc, createdBy:online.uid, lastAt:at });
    openConv("open", ref.id);
  } catch(e){ chat.err = "채팅방을 만들지 못했어요. Firestore 규칙을 확인해 주세요."; render(); }
}
async function deleteOpenRoom(){
  const r = curOpen(); if (!r || r.createdBy !== online.uid) return;
  try { await online.db.doc(`openrooms/${r.id}`).delete(); closeConv(); chat.delAsk = false; toast("채팅방을 삭제했어요."); render(); }
  catch(e){ toast("삭제하지 못했어요. 다시 시도해 주세요."); }
}
async function createGroup(){
  const name = chat.groupName.trim();
  if (!name){ chat.err = "방 이름을 적어 주세요."; render(); return; }
  if (!chat.picks.length){ chat.err = "초대할 학생을 한 명 이상 골라 주세요."; render(); return; }
  const members = [online.uid, ...chat.picks].slice(0, GROUP_MAX), at = Date.now();
  try {
    const ref = await online.db.collection("rooms").add({ type:"group", name:name.slice(0,20), members, createdBy:online.uid, createdAt:at, lastAt:at, lastText:`${me.name}님이 단체방을 만들었어요`, lastBy:online.uid });
    await online.db.collection(`rooms/${ref.id}/messages`).add({ by:online.uid, name:me.name, house:me.house, text:`${me.name}님이 단체방을 만들었어요.`, at, sys:true });
    chat.groupName = ""; chat.picks = []; chat.query = ""; chat.err = "";
    if (!chat.rooms.find(r => r.id === ref.id)) chat.rooms.unshift({ id:ref.id, type:"group", name, members, createdBy:online.uid, lastAt:at });
    openConv("room", ref.id);
  } catch(e){ chat.err = "단체방을 만들지 못했어요. Firestore 규칙을 확인해 주세요."; render(); }
}
async function inviteMembers(){
  const r = curRoom(); if (!r || !chat.picks.length) return;
  const add = chat.picks.filter(id => !(r.members||[]).includes(id));
  const members = [...(r.members||[]), ...add].slice(0, GROUP_MAX);
  try {
    await online.db.doc(`rooms/${r.id}`).update({ members });
    await sysMsg(r.id, `${me.name}님이 ${add.map(id => personOf(id).name).join(", ")}님을 초대했어요.`);
    chat.picks = []; chat.query = ""; toast("초대했어요."); render();
  } catch(e){ toast("초대하지 못했어요."); }
}
async function leaveRoom(){
  const r = curRoom(); if (!r) return;
  const dm = r.type === "dm";
  try {
    await sysMsg(r.id, dm ? `${me.name}님이 대화방을 나갔어요.` : `${me.name}님이 단체방을 나갔어요.`);
    await online.db.doc(`rooms/${r.id}`).update({ members:(r.members||[]).filter(u => u !== online.uid) });
    chat.leaveAsk = false; chat.rooms = chat.rooms.filter(x => x.id !== r.id); closeConv(); toast(dm ? "1:1 대화방에서 나갔어요. 지난 대화는 더 이상 보이지 않아요." : "단체방에서 나갔어요."); render();
  } catch(e){ toast("나가지 못했어요. 다시 시도해 주세요."); }
}
function autoGrow(el){ el.style.height = "auto"; el.style.height = Math.min(140, el.scrollHeight) + "px"; }
function chatClick(d){
  if (d.chatOpen){ const i = d.chatOpen.indexOf(":"), k = d.chatOpen.slice(0,i); chat.query = ""; chat.picks = []; openConv(k === "ch" ? "ch" : k === "open" ? "open" : k === "club" ? "club" : k === "staff" ? "staff" : "room", d.chatOpen.slice(i+1)); return true; }
  if (d.chatCreateOpen){ createOpenRoom(); return true; }
  if (d.chatDel){ if (d.chatDel === "yes"){ deleteOpenRoom(); return true; } chat.delAsk = d.chatDel === "ask"; updateConvHead(); return true; }
  if (d.chatMode){ closeConv(); chat.mode = d.chatMode; chat.query = ""; chat.picks = []; chat.err = ""; render(); const q = $(d.chatMode === "newopen" ? "#chat-gname" : "#chat-q"); if (q) q.focus(); return true; }
  if (d.chatBack){ closeConv(); chat.mode = null; render(); return true; }
  if (d.chatPick){
    if (chat.mode === "newdm"){ openDm(d.chatPick); return true; }
    chat.picks = chat.picks.includes(d.chatPick) ? chat.picks.filter(x => x !== d.chatPick) : [...chat.picks, d.chatPick];
    const box = $("#chat-pick"); if (box) box.innerHTML = pickerHtml(chat.mode === "newgroup" ? [] : (curRoom()?.members || []), true);
    if (chat.mode === "newgroup"){ const lab = document.querySelector(".cpane .label .num"); if (lab) lab.textContent = chat.picks.length; }
    else { const b = document.querySelector("[data-chat-invite]"); if (b){ b.disabled = !chat.picks.length; b.textContent = `${chat.picks.length}명 초대`; } }
    return true;
  }
  if (d.chatCreate){ createGroup(); return true; }
  if (d.chatMembers){ chat.showMembers = !chat.showMembers; chat.picks = []; chat.query = ""; chat.leaveAsk = false; render(); return true; }
  if (d.chatInvite){ inviteMembers(); return true; }
  if (d.chatLeave){ if (d.chatLeave === "ask") chat.leaveAsk = true; else if (d.chatLeave === "no") chat.leaveAsk = false; else { leaveRoom(); return true; } render(); return true; }
  if (d.chatDm){ openDm(d.chatDm); return true; }
  return false;
}
document.addEventListener("input", ev => {
  const id = ev.target.id;
  if (id === "chat-input"){ chat.draft = ev.target.value.slice(0, MSG_MAX); autoGrow(ev.target); return; }
  if (id === "chat-gname"){ chat.groupName = ev.target.value; return; }
  if (id === "chat-gdesc"){ chat.openDesc = ev.target.value; return; }
  if (id === "chat-q"){ chat.query = ev.target.value; const box = $("#chat-pick");
    if (box) box.innerHTML = pickerHtml(chat.mode === "newgroup" || chat.mode === "newdm" ? [] : (curRoom()?.members || []), chat.mode !== "newdm"); }
});
document.addEventListener("keydown", ev => {
  if (ev.target.id === "chat-input" && ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && ev.keyCode !== 229){ ev.preventDefault(); sendMsg(); }
  if (ev.target.id === "me-rename" && !ev.isComposing && ev.keyCode !== 229){
    if (ev.key === "Enter"){ ev.preventDefault(); renameMe(); }
    else if (ev.key === "Escape"){ nameEdit = null; nameErr = ""; render(); }
  }
});
document.addEventListener("submit", ev => { if (ev.target.id === "chat-form"){ ev.preventDefault(); sendMsg(); } });
document.addEventListener("scroll", ev => {
  if (ev.target.id === "chat-msgs"){ const b = ev.target; if (chat.stick && Date.now() - (chat.stickLock || 0) < 400 && Date.now() - (chat.userScrollAt || 0) > 400) return; /* 내가 직접 굴린 게 아니면(사진 로딩·높이 변화) 맨 아래 붙음을 풀지 않는다 */ chat.stick = b.scrollHeight - b.scrollTop - b.clientHeight < 60; if (chat.stick && chat.newBelow){ chat.newBelow = 0; renderNewPill(); } }
}, true);
