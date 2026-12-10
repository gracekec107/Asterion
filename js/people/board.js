/* ===== 게시판 알림: 내 글에 댓글, 내 댓글에 답글이 달리면 팝업 =====
   - 내가 쓴 글(최근 30개)과 내가 댓글을 단 글(최근 20개)을 지켜보다가, 댓글 수가 늘면 새 댓글만 읽어 온다
   - 어디까지 봤는지는 me.boardSeen { 글id: 시각 }에 남겨서, 접속하지 않은 사이에 달린 댓글도 다음 접속 때 알려 준다 */
const BN_MINE = 60, BN_WATCH = 20, BN_POP_MAX = 3;
const bn = { db:null, uid:null, mineUnsub:null, docs:{}, cnt:{}, pops:[], busy:{} };
function bnSeen(){ me.boardSeen = me.boardSeen && typeof me.boardSeen === "object" ? me.boardSeen : {}; return me.boardSeen; }
function bnStart(db, uid){
  bnStop(); bn.db = db; bn.uid = uid;
  bn.mineUnsub = db.collection("posts").where("by", "==", uid).limit(BN_MINE).onSnapshot(qs => {
    qs.docs.forEach(d => { if (d.exists) bnCheck(d.id, { id:d.id, ...d.data() }, true); });
  }, e => console.warn("게시판 알림(내 글):", e && e.code));
  (Array.isArray(me && me.boardWatch) ? me.boardWatch : []).forEach(pid => bnListen(pid));
}
function bnStop(){
  if (bn.mineUnsub){ bn.mineUnsub(); bn.mineUnsub = null; }
  Object.values(bn.docs).forEach(u => u()); bn.docs = {}; bn.cnt = {}; bn.pops = []; bnRender();
}
function bnListen(pid){
  if (!bn.db || bn.docs[pid]) return;
  bn.docs[pid] = bn.db.collection("posts").doc(pid).onSnapshot(sn => { if (sn.exists) bnCheck(pid, { id:pid, ...sn.data() }, sn.data().by === bn.uid); }, () => {});
}
function bnWatchPost(pid){
  if (!me) return;
  const w = (Array.isArray(me.boardWatch) ? me.boardWatch : []).filter(x => x !== pid); w.push(pid);
  me.boardWatch = w.slice(-BN_WATCH);
  bnListen(pid);
}
// 시계 차이에 흔들리지 않도록 '댓글 수'로 새 댓글을 알아챈다: 지난번 본 수보다 늘었으면 늘어난 만큼 최신 댓글을 읽는다
async function bnCheck(pid, post, mine){
  if (!me || !bn.db) return;
  const cnt = bnCnt(), n = Number(post.cmt) || 0;
  if (cnt[pid] === undefined){ cnt[pid] = n; save(); return; }   // 처음 보는 글은 지금 댓글 수부터 센다
  if (n < cnt[pid]){ cnt[pid] = n; save(); return; }             // 댓글이 지워져 줄었으면 기준만 낮춘다
  if (n === cnt[pid] || bn.busy[pid]) return;
  const diff = Math.min(10, n - cnt[pid]); bn.busy[pid] = true;
  try {
    const qs = await bn.db.collection("posts").doc(pid).collection("comments").orderBy("at", "desc").limit(diff).get();
    cnt[pid] = n; save();
    const myName = me.name;
    const news = qs.docs.map(d => ({ id:d.id, ...d.data() }))
      .filter(c => c.by !== bn.uid && (mine || c.toBy === bn.uid || (!c.toBy && c.parent && c.toName && c.toName === myName)))
      .sort((a, b) => (a.at || 0) - (b.at || 0));
    const viewing = tab === "board" && board.open === pid && !document.hidden;
    if (news.length && !viewing) bnPop(post, news, mine);
  } catch(e){ console.warn("게시판 알림:", e && (e.code || e.message)); }
  bn.busy[pid] = false;
}
function bnCnt(){ me.boardCnt = me.boardCnt && typeof me.boardCnt === "object" ? me.boardCnt : {}; return me.boardCnt; }
function bnPop(post, news, mine){
  const c = news[news.length - 1], toMe = c.toBy === bn.uid;
  const msg = news.length > 1 ? `댓글 ${news.length}개가 새로 달렸어요` : toMe ? `${c.name || "누군가"}님이 내 댓글에 답글을 달았어요` : `${c.name || "누군가"}님이 댓글을 달았어요`;
  bn.pops = bn.pops.filter(x => x.pid !== post.id);
  bn.pops.push({ pid:post.id, title:post.title || "", msg, text:c.text || "", at:Date.now() });
  bn.pops = bn.pops.slice(-BN_POP_MAX); bnRender();
  if (!notify(`cmt:${post.id}:${c.id || c.at}`, "💬", msg, `「${post.title || ""}」 ${c.text || ""}`, { tab:"board", post:post.id }, "board")) playSound("board");
  setTimeout(() => { bn.pops = bn.pops.filter(x => Date.now() - x.at < 11000); bnRender(); }, 12000);
}
function bnRender(){
  let box = document.getElementById("bnpop");
  if (!box){ box = document.createElement("div"); box.id = "bnpop"; box.className = "bnpop"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  box.innerHTML = bn.pops.map(p => `<div class="bnitem" role="status">
    <button class="bnmain" data-bn-open="${esc(p.pid)}"><span class="bnhead">💬 ${esc(p.msg)}</span><span class="bntitle">「${esc(p.title)}」</span><span class="bntext">${esc(p.text.length > 60 ? p.text.slice(0, 60) + "…" : p.text)}</span></button>
    <button class="bnx" data-bn-x="${esc(p.pid)}" aria-label="알림 닫기">✕</button></div>`).join("");
}
document.addEventListener("click", ev => {
  const o = ev.target.closest("[data-bn-open]"), x = ev.target.closest("[data-bn-x]");
  if (x){ bn.pops = bn.pops.filter(p => p.pid !== x.dataset.bnX); bnRender(); return; }
  if (o && me){ const pid = o.dataset.bnOpen; bn.pops = bn.pops.filter(p => p.pid !== pid); bnRender(); if (battle && !battle.over){ toast("전투가 끝난 뒤에 열어 주세요."); return; } tab = "board"; boardOpenPost(pid); }
});
function boardOpenPost(id){
  boardClosePost(); board.open = id; board.cmtDraft = ""; board.delAsk = null;
  if (me){ bn.pops = bn.pops.filter(p => p.pid !== id); bnRender(); }
  const ref = online.db.collection("posts").doc(id);
  board.postUnsub = ref.onSnapshot(sn => { board.post = sn.exists ? { id:sn.id, ...sn.data() } : null; if (me && board.post && bnCnt()[id] !== undefined) bnCnt()[id] = Number(board.post.cmt) || 0; if (!sn.exists && board.open === id){ board.open = null; toast("지워진 글이에요."); } boardRefresh(); }, () => {});
  board.cmtUnsub = ref.collection("comments").orderBy("at", "asc").limit(200).onSnapshot(qs => { board.cmts = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); boardRefresh(); }, () => {});
  render(); window.scrollTo(0, 0);
}
function boardClosePost(){
  if (board.postUnsub){ board.postUnsub(); board.postUnsub = null; }
  if (board.cmtUnsub){ board.cmtUnsub(); board.cmtUnsub = null; }
  board.open = null; board.post = null; board.cmts = []; board.replyTo = null; board.replyAt = null; board.replyDraft = "";
}
function boardRefresh(){ if (tab === "board" && !battle && !imeComposing) render(); }
function canEditPost(p){ return p && (p.by === online.uid); }
function canDelPost(p){ return p && (p.by === online.uid || notice.admin); }
function readBoardForm(){ const w = board.write; if (!w) return; const t = $("#bw-title"), b = $("#bw-body"); if (t) w.title = t.value; if (b) w.body = b.value; }
async function boardSubmit(){
  readBoardForm(); const w = board.write; if (!w || board.busy || !online.db) return;
  const title = w.title.trim(), body = w.body.trim();
  if (!title){ w.err = "제목을 적어 주세요."; render(); return; }
  if (!body){ w.err = "내용을 적어 주세요."; render(); return; }
  if (!w.id && Date.now() - board.lastPostAt < POST_GAP){ w.err = "글은 30초에 하나씩 쓸 수 있어요."; render(); return; }
  board.busy = true; w.err = ""; render();
  try {
    if (w.id){
      await online.db.collection("posts").doc(w.id).update({ title:title.slice(0, POST_TITLE_MAX), body:body.slice(0, POST_BODY_MAX), cat:w.cat, editedAt:Date.now() });
      toast("글을 고쳤어요."); const id = w.id; board.write = null; board.busy = false; if (board.open !== id) boardOpenPost(id); else render(); return;
    }
    const ref = await online.db.collection("posts").add({ by:online.uid, name:me.name, house:me.house, cat:w.cat, title:title.slice(0, POST_TITLE_MAX), body:body.slice(0, POST_BODY_MAX),
      at:Date.now(), lastAt:Date.now(), cmt:0, likes:[], pinned:false });
    board.lastPostAt = Date.now(); bump("post"); save();
    board.write = null; board.busy = false; toast("글을 올렸어요."); boardOpenPost(ref.id); return;
  } catch(e){ w.err = `글을 올리지 못했어요. (${(e && e.code) || "오류"})`; }
  board.busy = false; render();
}
// 댓글 수는 서버에서 직접 1씩 더하고 뺀다 (여러 명이 동시에 달아도 어긋나지 않게)
function cmtDelta(n){ const F = window.firebase && firebase.firestore && firebase.firestore.FieldValue; return F && F.increment ? F.increment(n) : Math.max(0, (Number(board.post && board.post.cmt) || 0) + n); }
async function boardComment(parent){
  const el = $(parent ? "#br-text" : "#bc-text"); if (el){ if (parent) board.replyDraft = el.value; else board.cmtDraft = el.value; }
  const text = (parent ? board.replyDraft : board.cmtDraft).trim(), p = board.post; if (!text || !p || board.busy) return;
  board.busy = true; render();
  try {
    const ref = online.db.collection("posts").doc(p.id), data = { by:online.uid, name:me.name, house:me.house, text:text.slice(0, CMT_MAX), at:Date.now() };
    // 답글의 답글도 같은 줄기(맨 위 댓글) 아래에 달고, 누구에게 단 답글인지 @이름으로 남긴다
    if (parent){ data.parent = parent; const pc = board.cmts.find(x => x.id === (board.replyAt || parent)); if (pc){ data.toName = pc.name || ""; if (pc.by) data.toBy = pc.by; } if (board.replyAt && board.replyAt !== parent) data.replyOf = board.replyAt; }
    await ref.collection("comments").add(data);
    await ref.update({ cmt:cmtDelta(1), lastAt:Date.now() }).catch(() => {});
    if (parent){ board.replyDraft = ""; board.replyTo = null; board.replyAt = null; } else board.cmtDraft = "";
    bump("comment"); bnWatchPost(p.id); save();
  } catch(e){ toast(`댓글을 달지 못했어요. (${(e && e.code) || "오류"})`); }
  board.busy = false; render();
}
async function boardDelComment(cid){
  const p = board.post, c = board.cmts.find(x => x.id === cid); if (!p || !c || (c.by !== online.uid && !notice.admin)) return;
  try { const ref = online.db.collection("posts").doc(p.id); await ref.collection("comments").doc(cid).delete(); await ref.update({ cmt:cmtDelta(-1) }).catch(() => {}); toast("댓글을 지웠어요."); }
  catch(e){ toast(`지우지 못했어요. (${(e && e.code) || "오류"})`); }
}
async function boardDelPost(id){
  const p = board.post && board.post.id === id ? board.post : board.list.find(x => x.id === id); if (!canDelPost(p)) return;
  try { await online.db.collection("posts").doc(id).delete(); board.delAsk = null; boardClosePost(); render(); toast("글을 지웠어요."); }
  catch(e){ toast(`지우지 못했어요. (${(e && e.code) || "오류"})`); }
}
async function boardLike(){
  const p = board.post; if (!p || board.busy) return;
  const likes = Array.isArray(p.likes) ? p.likes : [], on = likes.includes(online.uid);
  const F = firebase.firestore.FieldValue;
  try { await online.db.collection("posts").doc(p.id).update({ likes: F ? (on ? F.arrayRemove(online.uid) : F.arrayUnion(online.uid)) : (on ? likes.filter(x => x !== online.uid) : [...likes, online.uid]) }); }
  catch(e){ toast(`누르지 못했어요. (${(e && e.code) || "오류"})`); }
}
async function boardPin(){
  const p = board.post; if (!p || !notice.admin) return;
  try { await online.db.collection("posts").doc(p.id).update({ pinned:!p.pinned }); toast(p.pinned ? "고정을 풀었어요." : "게시판 맨 위에 고정했어요."); }
  catch(e){ toast(`고정하지 못했어요. (${(e && e.code) || "오류"})`); }
}
function postAuthor(p){ const per = personOf(p.by, { name:p.name, house:p.house }); return `<span class="row plink" style="gap:6px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(p.by)}>${avatar(per, 22)}<span style="font-size:13px">${esc(per.name)}</span></span>`; }
function catTag(k){ const C = BOARD_CATS[k] || BOARD_CATS.free; return `<span class="bcat" style="--bc:${C.c}">${C.label}</span>`; }
// 댓글 → 그 아래에 대댓글 (한 단계까지). 원댓글이 지워져도 대댓글은 남는다.
function cmtOneHtml(c, reply, top){
  const mine = c.by === online.uid || notice.admin;
  return `<div class="bcmt${reply ? " reply" : ""}"><div class="row" style="justify-content:space-between;align-items:center;gap:8px">${postAuthor(c)}<span class="row" style="gap:8px;align-items:center"><span class="muted" style="font-size:11.5px">${fmtTime(c.at || 0)}</span>
      <button class="linkbtn" data-breply="${reply ? top : c.id}" data-brto="${c.id}" style="font-size:11.5px">답글</button>${mine ? `<button class="linkbtn" data-bcmt-del="${c.id}" style="font-size:11.5px">지우기</button>` : ""}</span></div>
    <div class="biotext" style="font-size:13.5px;margin-top:2px">${reply && c.toName ? `<span style="color:var(--brass)">@${esc(c.toName)}</span> ` : ""}${esc(c.text)}</div></div>`;
}
function cmtTreeHtml(){
  const tops = board.cmts.filter(c => !c.parent), ids = new Set(tops.map(c => c.id));
  const kids = id => board.cmts.filter(c => c.parent === id);
  const orphanParents = [...new Set(board.cmts.filter(c => c.parent && !ids.has(c.parent)).map(c => c.parent))];
  const rows = [...tops.map(c => ({ c, at:c.at || 0 })), ...orphanParents.map(pid => ({ c:null, pid, at:Math.min(...kids(pid).map(k => k.at || 0)) }))].sort((a, b) => a.at - b.at);
  return rows.map(r => {
    const id = r.c ? r.c.id : r.pid, ch = kids(id);
    return `<div class="bthread">${r.c ? cmtOneHtml(r.c, false) : `<div class="bcmt gone"><span class="muted" style="font-size:12.5px">지워진 댓글이에요.</span></div>`}
      ${ch.length || board.replyTo === id ? `<div class="breplies">${ch.map(k => cmtOneHtml(k, true, id)).join("")}
        ${board.replyTo === id && (r.c || board.replyAt) ? `<div class="row" style="gap:6px;align-items:flex-end;flex-wrap:nowrap"><textarea id="br-text" maxlength="${CMT_MAX}" rows="2" placeholder="@${esc((board.cmts.find(x => x.id === (board.replyAt || id)) || r.c || {}).name || "")}에게 답글" class="btext" style="min-height:0;flex:1">${esc(board.replyDraft || "")}</textarea>
          <span class="stack" style="gap:4px"><button class="btn mini primary" data-board="reply" ${board.busy ? "disabled" : ""}>달기</button><button class="btn mini" data-board="replyno">취소</button></span></div>` : ""}</div>` : ""}</div>`;
  }).join("");
}
function boardWriteHtml(){
  const w = board.write;
  return `<section class="stack"><div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:center"><span class="label">${w.id ? "글 고치기" : "새 글 쓰기"}</span><button class="linkbtn" data-board="cancel" style="font-size:12px">취소</button></div>
    <div class="chips">${Object.entries(BOARD_CATS).map(([k, C]) => `<button class="pick" data-bcat-w="${k}" aria-pressed="${w.cat === k}" style="padding:4px 12px"><span class="t">${C.label}</span></button>`).join("")}</div>
    ${w.cat === "rollback" ? `<div class="muted" style="font-size:12.5px;line-height:1.6;border-left:3px solid var(--hp);padding-left:10px">저장 기록이 예전 상태로 되돌아갔다면 알려 주세요. 언제, 무엇이 얼마나 되돌아갔는지 자세히 적어 주실수록 운영자가 확인하고 복구하기 쉬워요.</div>` : ""}
    <input type="text" id="bw-title" maxlength="${POST_TITLE_MAX}" placeholder="제목" value="${esc(w.title)}" style="max-width:none">
    <textarea id="bw-body" maxlength="${POST_BODY_MAX}" rows="10" placeholder="내용을 적어 주세요. 다른 학생을 아프게 하는 말은 지워질 수 있어요." class="btext">${esc(w.body)}</textarea>
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="muted num" id="bw-count" style="font-size:12px">${w.body.length} / ${POST_BODY_MAX}</span>
      <button class="btn primary" data-board="submit" ${board.busy ? "disabled" : ""}>${board.busy ? "올리는 중…" : w.id ? "고치기" : "올리기"}</button></div>
    ${w.err ? `<div style="font-size:13px;color:var(--warn)">${esc(w.err)}</div>` : ""}
  </div></section>`;
}
function boardPostHtml(){
  const p = board.post;
  if (!p) return `<section class="stack"><div class="panel"><button class="linkbtn" data-board="back">← 목록으로</button><p class="muted" style="margin:8px 0 0">글을 불러오는 중…</p></div></section>`;
  const likes = Array.isArray(p.likes) ? p.likes : [], liked = likes.includes(online.uid);
  return `<section class="stack">
    <div class="panel stack bpost">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><button class="linkbtn" data-board="back">← 목록으로</button>
        <span class="row" style="gap:8px">${canEditPost(p) ? `<button class="linkbtn" data-board="edit" style="font-size:12px">고치기</button>` : ""}${notice.admin ? `<button class="linkbtn" data-board="pin" style="font-size:12px">${p.pinned ? "고정 풀기" : "📌 고정"}</button>` : ""}${canDelPost(p) ? `<button class="linkbtn" data-board="delask" style="font-size:12px;color:var(--hp)">지우기</button>` : ""}</span></div>
      ${board.delAsk === p.id ? `<div class="delbox"><b style="color:var(--hp)">이 글을 지울까요?</b><div class="row" style="gap:6px;justify-content:flex-end"><button class="btn mini" data-board="delno">아니요</button><button class="btn mini danger" data-board="delgo">지우기</button></div></div>` : ""}
      <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap">${p.pinned ? `<span class="chip" style="margin:0">📌 고정</span>` : ""}${catTag(p.cat)}<h2 style="font-size:20px;margin:0;word-break:break-word">${esc(p.title)}</h2></div>
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">${postAuthor(p)}<span class="muted" style="font-size:12px">${fmtTime(p.at || 0)}${p.editedAt ? " · 고침" : ""}</span></div>
      <div class="biotext" style="font-size:14.5px">${esc(p.body)}</div>
      <div><button class="btn mini${liked ? " primary" : ""}" data-board="like">♥ 좋아요 ${likes.length}</button></div>
    </div>
    <div class="panel stack">
      <span class="label">댓글 · ${board.cmts.length}</span>
      ${board.cmts.length ? `<div class="stack" style="gap:8px">${cmtTreeHtml()}</div>` : `<p class="muted" style="margin:0;font-size:13px">아직 댓글이 없어요. 첫 댓글을 달아 보세요.</p>`}
      <div class="row" style="gap:6px;align-items:flex-end;flex-wrap:nowrap"><textarea id="bc-text" maxlength="${CMT_MAX}" rows="2" placeholder="댓글 달기" class="btext" style="min-height:0;flex:1">${esc(board.cmtDraft)}</textarea>
        <button class="btn primary" data-board="comment" ${board.busy ? "disabled" : ""}>달기</button></div>
    </div>
  </section>`;
}
function boardView(){
  boardStart();
  if (board.write) return boardWriteHtml();
  if (board.open) return boardPostHtml();
  const pinIds = new Set(board.pins.map(p => p.id));
  const all = [...board.pins, ...board.list.filter(p => !pinIds.has(p.id) && !p.pinned)];
  const list = all.filter(p => board.cat === "all" || p.cat === board.cat);
  const items = [...list.filter(p => p.pinned), ...list.filter(p => !p.pinned)];
  return `<section class="stack">
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div><div class="label">학원 게시판</div><p class="muted" style="margin:4px 0 0;font-size:13px">질문, 공략, 미궁 짝 구하기, 아무 이야기나 남겨요.</p></div>
        <button class="btn primary" data-board="write">글쓰기</button></div>
      <div class="chips"><button class="pick" data-bcat="all" aria-pressed="${board.cat === "all"}" style="padding:4px 12px"><span class="t">전체</span></button>${Object.entries(BOARD_CATS).map(([k, C]) => `<button class="pick" data-bcat="${k}" aria-pressed="${board.cat === k}" style="padding:4px 12px"><span class="t">${C.label}</span></button>`).join("")}</div>
      ${board.err ? `<div class="notice" style="color:var(--warn);font-size:12.5px">게시판을 불러오지 못했어요. (${esc(board.err)})${board.err === "permission-denied" ? " Firestore 규칙에 게시판(posts) 부분이 필요해요." : ""}</div>` : ""}
    </div>
    <div class="panel stack" style="gap:0;padding:6px 0">
      ${items.length ? items.map(p => `<button type="button" class="bitem" data-bopen="${p.id}">
          <span class="row" style="gap:6px;align-items:center;min-width:0;flex-wrap:nowrap">${p.pinned ? "📌" : ""}${catTag(p.cat)}<b class="btitle">${esc(p.title)}</b>${p.cmt ? `<span class="num" style="color:var(--brass);font-size:12px;flex:none">[${p.cmt}]</span>` : ""}</span>
          <span class="muted" style="font-size:12px">${esc(p.name || "")} · ${fmtTime(p.at || 0)}${(p.likes || []).length ? ` · ♥ ${(p.likes || []).length}` : ""}</span></button>`).join("")
      : `<p class="muted" style="margin:10px 16px">아직 글이 없어요. 첫 글을 남겨 보세요!</p>`}
      ${board.list.length >= board.limit ? `<div style="padding:8px 16px"><button class="btn mini" data-board="more">더 보기</button></div>` : ""}
    </div>
  </section>`;
}
function boardClick(d){
  if (d.bopen){ boardOpenPost(d.bopen); return; }
  if (d.bcat){ board.cat = d.bcat; render(); return; }
  if (d.bcatW && board.write){ readBoardForm(); board.write.cat = d.bcatW; if (d.bcatW === "rollback" && !board.write.body.trim()) board.write.body = ROLLBACK_FORM; render(); return; }
  if (d.bcmtDel){ boardDelComment(d.bcmtDel); return; }
  if (d.breply){ const at = d.brto || d.breply, same = board.replyTo === d.breply && (board.replyAt || board.replyTo) === at;
    board.replyTo = same ? null : d.breply; board.replyAt = same ? null : at; board.replyDraft = ""; render(); setTimeout(() => { const t = $("#br-text"); if (t) t.focus(); }, 0); return; }
  const a = d.board;
  if (a === "write"){ board.write = { cat:board.cat !== "all" ? board.cat : "free", title:"", body:board.cat === "rollback" ? ROLLBACK_FORM : "", err:"" }; render(); setTimeout(() => { const t = $("#bw-title"); if (t) t.focus(); }, 0); return; }
  if (a === "cancel"){ board.write = null; render(); return; }
  if (a === "submit"){ boardSubmit(); return; }
  if (a === "back"){ boardClosePost(); render(); return; }
  if (a === "edit" && canEditPost(board.post)){ const p = board.post; board.write = { id:p.id, cat:p.cat, title:p.title, body:p.body, err:"" }; render(); return; }
  if (a === "delask"){ board.delAsk = board.post && board.post.id; render(); return; }
  if (a === "delno"){ board.delAsk = null; render(); return; }
  if (a === "delgo" && board.post){ boardDelPost(board.post.id); return; }
  if (a === "like"){ boardLike(); return; }
  if (a === "pin"){ boardPin(); return; }
  if (a === "comment"){ boardComment(); return; }
  if (a === "reply" && board.replyTo){ boardComment(board.replyTo); return; }
  if (a === "replyno"){ board.replyTo = null; board.replyAt = null; board.replyDraft = ""; render(); return; }
  if (a === "more"){ board.limit += 30; if (board.unsub){ board.unsub(); board.unsub = null; } boardStart(); return; }
}
document.addEventListener("input", ev => {
  const id = ev.target.id;
  if (id === "bw-title" && board.write) board.write.title = ev.target.value;
  if (id === "bw-body" && board.write){ board.write.body = ev.target.value; const c = document.getElementById("bw-count"); if (c) c.textContent = `${ev.target.value.length} / ${POST_BODY_MAX}`; }
  if (id === "bc-text") board.cmtDraft = ev.target.value;
  if (id === "br-text") board.replyDraft = ev.target.value;
});

/* ---- 명부 ---- */
function rosterView(){
  const all = [{...me, id:online.uid||"me", self:true}, ...opponents()].sort(byLevel);
  return `<section class="stack">
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div class="label">학생 명부 · 클래스·레벨순</div>
        <span class="row" style="gap:8px;align-items:center"><span class="muted" style="font-size:12px">${rosterBusy ? "불러오는 중…" : rosterAt ? `${Math.max(0, Math.floor((Date.now() - rosterAt) / 60000))}분 전에 받은 명부` : ""}</span><button class="btn mini" data-roster-reload ${rosterBusy ? "disabled" : ""}>새로 보기</button></span></div>
      ${all.length <= 1 ? `<div class="notice">아직 다른 학생이 없어요. 친구에게 게임 주소를 알려 주세요.</div>` : ""}
      ${rosterFallback && notice.admin ? `<div class="notice" style="color:var(--warn)">운영자 안내: Firestore 규칙에 <b>roster</b> 부분이 없어서 예전 방식(사용량이 많은 방식)으로 명부를 불러오고 있어요. 새 firestore-rules.txt를 게시해 주세요.</div>` : ""}
      <div class="tbl"><table><thead><tr><th>순위</th><th>이름</th><th>탑</th><th>운명의 성좌</th><th style="text-align:right">클래스 · 레벨</th><th></th></tr></thead><tbody>
      ${all.map((s,i)=>{ const h=HOUSES[s.house]; return `<tr class="${s.self?"me":""}">
        <td class="num">${i+1}</td>
        <td><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap"${pAttr(s.self ? online.uid : s.id)}>${avatar(s, 28)}<span>${s.title && titleById(s.title) ? `<span class="worn sm">「${titleLabel(s.title, s.house)}」</span>` : ""}${esc(s.name)}${s.self?'<span class="chip">나</span>':""}${!s.self && relOf(s.id) && relOf(s.id).status==="accepted" ? '<span class="chip fr">친구</span>' : ""}</span></span></td>
        <td><span class="sigil" style="--hc:${h.color}"></span>${h.name}</td>
        <td>${TRAITS[fixTrait(s.trait)] ? TRAITS[fixTrait(s.trait)].sym + " " + TRAITS[fixTrait(s.trait)].name : "—"}</td>
        <td class="num" style="text-align:right;white-space:nowrap"><span class="clschip c${clsOf(s)}">${clsOf(s)}클래스</span> ${s.level}</td>
        <td style="text-align:right"><span class="row" style="gap:4px;justify-content:flex-end;flex-wrap:nowrap">${s.self ? "" : `<button class="btn mini" data-dorm-visit="${s.id}" title="방 구경 가기">🏠</button>${relButton(s.id)}`}</span></td></tr>`; }).join("")}
      <tr class="staffrow"><td class="num muted">—</td>
        <td><span class="row" style="gap:8px;align-items:center;flex-wrap:nowrap">${avatar(STAFF_PERSON, 28)}<span>${STAFF_NAME}<span class="chip staffchip">공식</span></span></span></td>
        <td colspan="3" class="muted" style="font-size:12.5px">게임 이용 중 궁금한 점 · 오류 · 롤백 문의</td>
        <td style="text-align:right"><button class="btn mini" data-chat-dm="${STAFF_ID}" ${online.db ? "" : "disabled"}>1:1 문의</button></td></tr>
      </tbody></table></div>
    </div>
  </section>`;
}
document.addEventListener("click", ev => { if (ev.target.closest && ev.target.closest("[data-roster-reload]")){ rosterLoad(true); render(); } });
