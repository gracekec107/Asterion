/* ---- 캐릭터 설정 ---- */
// 개인실의 캐릭터 설정·관계 칸은 접어 둘 수 있다 (이 기기에 기억)
const roomFold = { bio:false, rel:false };
try { const v = JSON.parse(localStorage.getItem("asterion-room-fold") || "{}"); roomFold.bio = !!v.bio; roomFold.rel = !!v.rel; } catch(e){}
function roomFoldBtn(k){ return `<button class="btn mini" data-room-fold="${k}" aria-expanded="${!roomFold[k]}">${roomFold[k] ? "펼치기 ▼" : "접기 ▲"}</button>`; }
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-room-fold]"); if (!b) return;
  const k = b.dataset.roomFold; roomFold[k] = !roomFold[k];
  try { localStorage.setItem("asterion-room-fold", JSON.stringify(roomFold)); } catch(e){}
  render();
});
const BIO_MAX = 1500;
let bioEdit = false, bioDraft = "";
function bioPanel(){
  if (bioEdit) return `<div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">캐릭터 설정</span><span class="muted num" id="bio-count" style="font-size:12px">${bioDraft.length} / ${BIO_MAX}</span></div>
    <textarea id="f-bio" maxlength="${BIO_MAX}" rows="8" placeholder="외모, 성격, 출신, 과거, 입학한 이유, 목표처럼 내 캐릭터의 이야기를 자유롭게 적어 보세요.">${esc(bioDraft)}</textarea>
    <div class="row" style="justify-content:flex-end;gap:6px"><button class="btn" data-bio="cancel">취소</button><button class="btn primary" data-bio="save">저장</button></div>
  </div>`;
  if (roomFold.bio) return `<div class="panel row" style="justify-content:space-between;align-items:center;gap:8px">
    <span class="label">캐릭터 설정 <span class="muted" style="letter-spacing:0;text-transform:none">· ${me.bio ? `${me.bio.length.toLocaleString()}자` : "아직 없음"}</span></span>${roomFoldBtn("bio")}</div>`;
  return `<div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:center"><span class="label">캐릭터 설정</span>
      <span class="row" style="gap:6px;align-items:center"><button class="btn mini" data-bio="edit">${me.bio ? "수정" : "설정 쓰기"}</button>${roomFoldBtn("bio")}</span></div>
    ${me.bio ? `<div class="biotext">${esc(me.bio)}</div>`
      : `<p class="muted" style="margin:0">아직 적은 설정이 없어요. 외모, 성격, 과거, 목표처럼 캐릭터의 이야기를 적어 두면 친구들도 볼 수 있어요.</p>`}
  </div>`;
}
document.addEventListener("input", ev => {
  if (ev.target.id !== "f-bio") return;
  bioDraft = ev.target.value.slice(0, BIO_MAX);
  const c = document.getElementById("bio-count"); if (c) c.textContent = `${bioDraft.length} / ${BIO_MAX}`;
});

/* ---- 관계 ---- */
const REL_MAX = 20, REL_NOTE_MAX = 300;
const REL_PRESETS = ["친구","절친","라이벌","소꿉친구","선배","후배","룸메이트","짝사랑","연인","가족","앙숙","스승","제자","은인","원수"];
let relEdit = null; // { idx, target, name, label, note }
function relTargetName(r){
  if (r.id){ if (r.id === online.uid) return me.name; const st = opponents().find(o => o.id === r.id); if (st) return st.name; }
  return typeof r.name === "string" ? r.name : "";
}
function relCard(r, editable, ownerId, idx){
  const st = r.id ? (r.id === online.uid ? {...me, id:online.uid} : opponents().find(o => o.id === r.id)) : null;
  const nm = relTargetName(r) || "(이름 없음)";
  const pic = st ? avatar(st, 34) : `<span class="avatar ph" aria-hidden="true" style="--hc:var(--vellum-dim);width:34px;height:34px;font-size:14px">${esc(nm.charAt(0))}</span>`;
  return `<div class="relcard">
    <div class="row" style="gap:10px;align-items:center;flex-wrap:nowrap;min-width:0">${pic}
      <div style="min-width:0;flex:1"><div class="row" style="gap:6px;align-items:baseline"><b style="font-weight:600">${esc(nm)}</b>${r.label ? `<span class="relchip">${esc(r.label)}</span>` : ""}${st ? "" : `<span class="muted" style="font-size:11px">학원 밖 인물</span>`}</div>
      ${r.note ? `<div class="muted" style="font-size:13px;white-space:pre-wrap;word-break:break-word">${esc(r.note)}</div>` : ""}</div></div>
    ${editable ? `<div class="row" style="gap:4px;justify-content:flex-end"><button class="linkbtn" data-rel="edit" data-i="${idx}" style="font-size:12px">수정</button><button class="linkbtn" data-rel="del" data-i="${idx}" style="font-size:12px">삭제</button></div>` : ""}
  </div>`;
}
function relPanel(){
  const list = me.relations || [];
  let form = "";
  if (relEdit){
    const custom = relEdit.target === "__custom";
    const picked = relEdit.target && !custom ? opponents().find(o => o.id === relEdit.target) || { id:relEdit.target, name:relTargetName({id:relEdit.target, name:relEdit.pickedName}) || "(떠난 학생)", house:"pyra", level:1 } : null;
    form = `<div class="relform stack" style="gap:10px">
      <span class="label">${relEdit.idx >= 0 ? "관계 수정" : "새 관계"}</span>
      <div class="stack" style="gap:6px"><span class="muted" style="font-size:12.5px">누구와의 관계인가요?</span>
        ${picked ? `<div class="pickedrow">${personLine(picked, 34)}<button class="btn mini" data-rel="clear">다른 사람 고르기</button></div>`
        : custom ? `<div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="r-name" maxlength="20" placeholder="학원 밖 인물의 이름 (예: 고향의 언니)" value="${esc(relEdit.name)}" style="max-width:none;flex:1"><button class="btn mini" data-rel="clear">학생 검색</button></div>`
        : `<input type="search" id="r-search" placeholder="캐릭터 이름으로 검색" value="${esc(relEdit.query||"")}" autocomplete="off" style="max-width:none">
           <div id="r-results" class="rresults">${relResultsHtml()}</div>`}
      </div>
      <label class="stack" style="gap:4px"><span class="muted" style="font-size:12.5px">관계</span>
        <input type="text" id="r-label" maxlength="12" placeholder="예: 라이벌" value="${esc(relEdit.label)}" style="max-width:none"></label>
      <div class="chips">${REL_PRESETS.map(t => `<button class="pick" data-rel="preset" data-v="${t}" aria-pressed="${relEdit.label===t}" style="padding:3px 10px"><span class="t" style="font-size:12.5px">${t}</span></button>`).join("")}</div>
      <label class="stack" style="gap:4px"><span class="row" style="justify-content:space-between"><span class="muted" style="font-size:12.5px">설명 (선택)</span><span class="muted num" id="r-count" style="font-size:12px">${relEdit.note.length} / ${REL_NOTE_MAX}</span></span>
        <textarea id="r-note" maxlength="${REL_NOTE_MAX}" rows="3" placeholder="두 사람 사이에 있었던 일, 서로를 어떻게 생각하는지 등">${esc(relEdit.note)}</textarea></label>
      ${relEdit.err ? `<div class="lerr">${esc(relEdit.err)}</div>` : ""}
      <div class="row" style="justify-content:flex-end;gap:6px"><button class="btn" data-rel="cancel">취소</button><button class="btn primary" data-rel="save">저장</button></div>
    </div>`;
  }
  if (roomFold.rel && !relEdit) return `<div class="panel row" style="justify-content:space-between;align-items:center;gap:8px">
    <span class="label">관계 <span class="num" style="letter-spacing:0">${list.length} / ${REL_MAX}</span></span>${roomFoldBtn("rel")}</div>`;
  return `<div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:center">
      <span class="label">관계 <span class="num" style="letter-spacing:0">${list.length} / ${REL_MAX}</span></span>
      <span class="row" style="gap:6px;align-items:center">${relEdit ? "" : `<button class="btn mini" data-rel="add" ${list.length >= REL_MAX ? "disabled" : ""}>관계 추가</button>${roomFoldBtn("rel")}`}</span></div>
    ${list.length ? `<div class="rels">${list.map((r,i) => relCard(r, !relEdit, online.uid, i)).join("")}</div>`
      : relEdit ? "" : `<p class="muted" style="margin:0">아직 적은 관계가 없어요. 다른 학생이나 학원 밖 인물과의 관계를 적어 보세요.</p>`}
    ${form}
  </div>`;
}
function relResultsHtml(){
  const q = (relEdit && relEdit.query || "").trim().toLowerCase();
  rosterLoad(); const all = opponents().slice().sort((a,b) => a.name.localeCompare(b.name, "ko"));
  const hits = (q ? all.filter(o => (o.name||"").toLowerCase().includes(q)) : all).slice(0, 8);
  const more = (q ? all.filter(o => (o.name||"").toLowerCase().includes(q)).length : all.length) - hits.length;
  return `${hits.length ? hits.map(o => `<button type="button" class="rhit" data-rel="pick" data-v="${esc(o.id)}">${avatar(o, 28)}<span class="nm">${esc(o.name)}</span><span class="muted" style="font-size:12px"><span class="sigil" style="--hc:${HOUSES[o.house].color}"></span>${HOUSES[o.house].name} · ${clsOf(o)}클래스</span></button>`).join("")
      : `<p class="muted" style="margin:4px 2px;font-size:13px">${q ? `‘${esc(relEdit.query.trim())}’ 이름의 학생이 없어요.` : "아직 다른 학생이 없어요."}</p>`}
    ${more > 0 ? `<p class="muted" style="margin:2px;font-size:12px">${more}명 더 있어요. 이름을 더 입력해 보세요.</p>` : ""}
    <button type="button" class="rhit custom" data-rel="custom"><span class="nm">학원 밖 인물 · 직접 입력</span></button>`;
}
function readRelForm(){
  if (!relEdit) return;
  const g = id => document.getElementById(id);
  if (g("r-name")) relEdit.name = g("r-name").value;
  if (g("r-label")) relEdit.label = g("r-label").value;
  if (g("r-note")) relEdit.note = g("r-note").value.slice(0, REL_NOTE_MAX);
}
document.addEventListener("input", ev => {
  if (relEdit && ev.target.id === "r-search"){ relEdit.query = ev.target.value; const box = document.getElementById("r-results"); if (box) box.innerHTML = relResultsHtml(); return; }
  if (!relEdit || !["r-name","r-label","r-note"].includes(ev.target.id)) return;
  readRelForm();
  if (ev.target.id === "r-note"){ const c = document.getElementById("r-count"); if (c) c.textContent = `${relEdit.note.length} / ${REL_NOTE_MAX}`; }
});
function relClick(d){
  const list = me.relations = me.relations || [];
  if (d.rel === "add"){ relEdit = { idx:-1, target:"", name:"", label:"", note:"", err:"", query:"" }; render(); const q = $("#r-search"); if (q) q.focus(); return; }
  if (d.rel === "pick"){ readRelForm(); relEdit.target = d.v; relEdit.pickedName = relTargetName({id:d.v}); relEdit.err = ""; render(); return; }
  if (d.rel === "custom"){ readRelForm(); relEdit.target = "__custom"; relEdit.err = ""; render(); const n = $("#r-name"); if (n) n.focus(); return; }
  if (d.rel === "clear"){ readRelForm(); relEdit.target = ""; relEdit.err = ""; render(); const q = $("#r-search"); if (q) q.focus(); return; }
  if (d.rel === "edit"){ const r = list[Number(d.i)]; if (!r) return;
    relEdit = { idx:Number(d.i), target: r.id || "__custom", pickedName: r.name||"", name: r.id ? "" : (r.name||""), label: r.label||"", note: r.note||"", err:"", query:"" }; render(); return; }
  if (d.rel === "del"){ list.splice(Number(d.i), 1); save(); render(); toast("관계를 지웠어요."); return; }
  if (d.rel === "cancel"){ relEdit = null; render(); return; }
  if (d.rel === "preset"){ readRelForm(); relEdit.label = d.v; render(); return; }
  if (d.rel === "save"){
    readRelForm();
    const e = relEdit, custom = e.target === "__custom";
    if (!e.target){ e.err = "관계를 맺을 사람을 검색해서 골라 주세요."; render(); return; }
    if (custom && !e.name.trim()){ e.err = "학원 밖 인물의 이름을 적어 주세요."; render(); return; }
    if (!e.label.trim()){ e.err = "어떤 관계인지 적어 주세요."; render(); return; }
    const item = custom ? { name:e.name.trim().slice(0,20), label:e.label.trim().slice(0,12), note:e.note.trim().slice(0,REL_NOTE_MAX) }
      : { id:e.target, name:(relTargetName({id:e.target}) || e.pickedName || "").slice(0,20), label:e.label.trim().slice(0,12), note:e.note.trim().slice(0,REL_NOTE_MAX) };
    if (e.idx >= 0) list[e.idx] = item; else list.push(item);
    relEdit = null; save(); render(); toast("관계를 저장했어요."); return;
  }
}

let spellOpen = (() => { try { return localStorage.getItem("asterion-spellbook") === "open"; } catch(e){ return false; } })();
