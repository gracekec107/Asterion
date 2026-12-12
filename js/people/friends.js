/* ============ 친구 ============ */
function pairId(a, b){ return [a, b].sort().join("_"); }
function startFriends(db, uid){
  if (friendsUnsub) friendsUnsub();
  friendsUnsub = db.collection("friends").where("users", "array-contains", uid).onSnapshot(qs => {
    const before = incoming().length;
    online.friends = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    const now = incoming().length;
    if (now > before && me) toast("새 친구 신청이 왔어요.");
    if (tab === "friends" || tab === "roster") render(); else renderTabs();
  }, err => { console.warn("친구 목록을 불러오지 못했어요:", err && err.code); });
}
function otherOf(f){ return (f.users || []).find(u => u !== online.uid); }
function relOf(id){ return online.friends.find(f => otherOf(f) === id) || null; }
function incoming(){ return online.friends.filter(f => f.status === "pending" && f.from !== online.uid); }
function outgoing(){ return online.friends.filter(f => f.status === "pending" && f.from === online.uid); }
function accepted(){ return online.friends.filter(f => f.status === "accepted"); }
function studentOf(id){ const o = opponents().find(o => o.id === id); if (o) return o; needStudent(id); return { id, name:rosterGone.has(id) ? "(떠난 학생)" : "(불러오는 중…)", house:"pyra", level:1 }; }
function seenText(t){
  if (!t) return "접속 기록 없음";
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 3) return "방금 전 접속";
  if (m < 60) return `${m}분 전 접속`;
  if (m < 1440) return `${Math.floor(m/60)}시간 전 접속`;
  return `${Math.floor(m/1440)}일 전 접속`;
}
function doingText(st){
  const t = (st && presence.task[st.id]) || st.task;   // Realtime Database의 실시간 활동 → 없으면 프로필에서 읽은 학생 문서
  if (!t || !ACTS[t.id] || !PLACES[t.place]) return "";
  if (Date.now() >= t.end) return `${PLACES[t.place].name}에서 ${ACTS[t.id].name}을(를) 마쳤어요`;
  return `${PLACES[t.place].name}에서 ${ACTS[t.id].name} 중 · ${fmtLeft(t.end - Date.now())} 남음`;
}
let friendBusy = false, unfriendAsk = null, friendQuery = "";
async function friendAction(kind, otherId){
  if (!online.db || !online.uid || friendBusy) return;
  const ref = online.db.collection("friends").doc(pairId(online.uid, otherId));
  const who = studentOf(otherId).name;
  friendBusy = true;
  try {
    if (kind === "send"){
      const rel = relOf(otherId);
      if (rel && rel.status === "pending" && rel.from !== online.uid){ await ref.update({ status:"accepted", acceptedAt:Date.now() }); toast(`${who}와(과) 친구가 됐어요!`); }
      else if (!rel){ await ref.set({ users:[online.uid, otherId].sort(), from:online.uid, status:"pending", createdAt:Date.now() }); toast(`${who}에게 친구 신청을 보냈어요.`); }
    }
    if (kind === "accept"){ await ref.update({ status:"accepted", acceptedAt:Date.now() }); toast(`${who}와(과) 친구가 됐어요!`); }
    if (kind === "decline"){ await ref.delete(); toast("친구 신청을 거절했어요."); }
    if (kind === "cancel"){ await ref.delete(); toast("친구 신청을 취소했어요."); }
    if (kind === "remove"){ await ref.delete(); unfriendAsk = null; toast(`${who}와(과) 친구를 끊었어요.`); }
  } catch(e){
    toast(e && e.code === "permission-denied" ? "친구 기능을 쓰려면 Firestore 규칙에 friends 규칙을 추가해야 해요." : "잠시 뒤에 다시 시도해 주세요.");
  } finally { friendBusy = false; render(); }
}
function relButton(id){
  const rel = relOf(id);
  if (!rel) return `<button class="btn mini" data-fr="send" data-who="${esc(id)}">친구 신청</button>`;
  if (rel.status === "accepted") return `<span class="chip on">친구</span>`;
  if (rel.from === online.uid) return `<span class="chip">신청 보냄</span>`;
  return `<button class="btn mini primary" data-fr="accept" data-who="${esc(id)}">수락</button>`;
}
function pAttr(id){ return id ? ` data-profile="${esc(id)}" role="button" tabindex="0" title="프로필 보기"` : ""; }
function personLine(st, size=40){
  return `<div class="row plink" style="gap:10px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(st && st.id)}>
    ${avatar(st, size)}
    <div style="min-width:0">
      ${st.title && titleById(st.title) ? `<div class="worn sm">「${titleLabel(st.title, st.house)}」</div>` : ""}
      <b style="font-weight:600">${esc(st.name)}</b> <span class="lvl">${clsOf(st)}클래스 · LV ${st.level}</span>
      <div class="muted" style="font-size:12.5px"><span class="sigil" style="--hc:${HOUSES[st.house].color}"></span>${HOUSES[st.house].name}</div>
    </div></div>`;
}
function friendResultsHtml(){
  const q = friendQuery.trim().toLowerCase();
  if (!q) return "";
  rosterLoad();   // 이름으로 찾으려면 명부가 필요하다
  const found = opponents().filter(o => o.name && o.name.toLowerCase().includes(q)).slice(0, 12);
  return found.length ? `<div class="flist">${found.map(o => `<div class="fcard">${personLine(o, 34)}<div>${relButton(o.id)}</div></div>`).join("")}</div>`
    : `<p class="muted" style="margin:0;font-size:13px">‘${esc(friendQuery.trim())}’ 이름의 학생이 없어요.</p>`;
}
function friendsView(){
  const inc = incoming(), out = outgoing(), acc = accepted();
  return `<section class="stack">
    ${gift ? giftComposer() : ""}
    ${giftInbox()}
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:baseline">
        <span class="label">친구 찾기</span><span class="muted" style="font-size:13px">친구 <b class="num" style="color:var(--brass)">${acc.length}</b>명</span></div>
      <input type="text" id="f-search" placeholder="학생 이름으로 찾기" value="${esc(friendQuery)}" style="max-width:none" autocomplete="off">
      <div id="f-results">${friendResultsHtml()}</div>
    </div>

    ${inc.length ? `<div class="panel stack" style="border-top:2px solid var(--brass)">
      <span class="label">받은 친구 신청 · ${inc.length}</span>
      <div class="flist">${inc.map(f => { const st = studentOf(otherOf(f)); return `<div class="fcard">${personLine(st)}
        <div class="row" style="gap:6px"><button class="btn mini primary" data-fr="accept" data-who="${esc(st.id)}">수락</button><button class="btn mini" data-fr="decline" data-who="${esc(st.id)}">거절</button></div></div>`; }).join("")}</div>
    </div>` : ""}

    <div class="panel stack">
      <span class="label">내 친구</span>
      ${acc.length ? `<div class="flist">${acc.map(f => { const st = studentOf(otherOf(f)), on = online.peers.has(st.id), doing = doingText(st); return `
        <div class="fcard col">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px">${personLine(st)}
            <span class="row" style="gap:6px;align-items:center;flex-wrap:nowrap">${bondPts(st.id) ? bondChip(st.id) : ""}<button class="btn mini" data-chat-dm="${esc(st.id)}">대화</button><button class="btn mini" data-gift-to="${esc(st.id)}">선물</button><button class="btn mini" data-duo="invite" data-id="${esc(st.id)}" title="인연의 미궁에 초대">미궁</button></span></div>
          ${doing ? `<div class="muted" style="font-size:12.5px">${doing}</div>` : ""}
          ${st.pet ? `<div class="muted" style="font-size:12.5px">사역마 · ${PET_SP[st.pet.sp].icon} ${esc(String(st.pet.name).slice(0,12))} (${PET_SP[st.pet.sp].name} LV ${Number(st.pet.lv)||1})</div>` : ""}
          ${TRAITS[fixTrait(st.trait)] ? `<div class="muted" style="font-size:12.5px">운명의 성좌 · ${traitLabel(fixTrait(st.trait))}</div>` : ""}
          ${st.bio ? `<details class="biobox"><summary>캐릭터 설정 보기</summary><div class="biotext">${esc(st.bio)}</div></details>` : ""}
          ${st.relations && st.relations.length ? `<details class="biobox"><summary>관계 보기 · ${st.relations.length}</summary><div class="rels" style="margin-top:6px">${st.relations.map(r => relCard(r, false, st.id)).join("")}</div></details>` : ""}
          <div class="row" style="justify-content:flex-end;gap:6px">
            ${unfriendAsk === st.id ? `<span class="muted" style="font-size:13px;align-self:center">친구를 끊을까요?</span><button class="btn mini" data-fr="keep">아니요</button><button class="btn mini" data-fr="remove" data-who="${esc(st.id)}">끊기</button>`
              : `<button class="linkbtn" data-fr="ask" data-who="${esc(st.id)}" style="font-size:12px">친구 끊기</button>`}
          </div>
        </div>`; }).join("")}</div>`
      : `<p class="muted" style="margin:0">아직 친구가 없어요. 위에서 이름으로 찾거나 학생 명부에서 친구 신청을 보내 보세요.</p>`}
    </div>

    ${out.length ? `<div class="panel stack">
      <span class="label">보낸 친구 신청 · ${out.length}</span>
      <div class="flist">${out.map(f => { const st = studentOf(otherOf(f)); return `<div class="fcard">${personLine(st, 34)}
        <button class="btn mini" data-fr="cancel" data-who="${esc(st.id)}">신청 취소</button></div>`; }).join("")}</div>
    </div>` : ""}
  </section>`;
}
document.addEventListener("input", ev => {
  if (ev.target.id !== "f-search") return;
  // 입력칸은 그대로 두고 결과만 바꿔야 한글 조합이 끊기지 않는다
  friendQuery = ev.target.value; const box = document.getElementById("f-results"); if (box) box.innerHTML = friendResultsHtml();
});
