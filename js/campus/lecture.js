/* ---- 📅 시간표: 고른 수업을 차례로 이어 듣는다 ----
   me.tt = { all:[수업 id], q:[남은 수업], res:[결과 줄] } · 지금 듣는 수업은 me.task (tt:true)
   앞 수업이 끝난 시각에 다음 수업이 바로 시작돼서, 창을 닫아 두어도 이어서 진행된다.
   시간표 수업은 우연한 일(이벤트) 없이 결과만 쌓이고, 다 끝나면 한꺼번에 보여 준다. */
const TT_MAX = 4, TT_TIRED = 90;
let ttDraft = [];
function ttStart(){
  if (!me || me.task || battle || pendingEvent) return;
  const ids = ttDraft.filter(id => ACTS[id] && CLASS_IDS.includes(id)).slice(0, TT_MAX); if (!ids.length) return;
  if (me.fatigue >= TT_TIRED){ toast("너무 지쳐서 시간표를 시작할 수 없어요. 먼저 쉬어 주세요."); return; }
  const now = Date.now(), first = ids[0];
  me.tt = { all:ids, q:ids.slice(1), res:[] };
  me.task = { id:first, place:"hall", start:now, end:now + ACTS[first].min*60000, tt:true };
  ttDraft = []; me.ttReport = null; cancelAsk = false;
  pushLog(`십자 회랑: 시간표 시작 (${ids.map(id => ACTS[id].name).join(" → ")})`);
  save(); render(); toast(`📅 시간표 시작 · 수업 ${ids.length}개, ${fmtMin(ids.reduce((a, id) => a + ACTS[id].min, 0))} 동안 이어서 들어요`);
}
function ttEnd(reason){
  const tt = me.tt; me.tt = null; if (!tt) return;
  me.ttReport = { res:tt.res.slice(), n:tt.res.filter(x => !x.note).length, total:tt.all.length, reason:reason || "", at:Date.now() };
  if (me.ttReport.n) notify(`tt:${me.ttReport.at}`, "📅", "시간표를 마쳤어요", `수업 ${me.ttReport.n}개를 연달아 들었어요. 학원 지도에서 결과를 확인하세요.`, { tab:"day" }, "task");
}
function ttTick(){
  if (!me || !me.tt) return false;
  let changed = false;
  while (me.task && me.task.tt && Date.now() >= me.task.end){
    const t = me.task, A = ACTS[t.id]; me.task = null; changed = true;
    bump("act:" + t.id); bump("actAny"); addPts(5);
    let res = A.run(t);
    { const fs = festGain(Math.min(FEST_CAP, Math.ceil(A.min / 15))); if (fs) res += `, 🌠 별똥별 조각 +${fs}`; }
    { const lw = lnGain(Math.min(8, Math.ceil(A.min / 15))); if (lw) res += `, ✦ 별빛 심지 +${lw}`; }
    const pm = petOnActivity(t.id); if (pm) res += `, ${pm}`;
    pushLog(`십자 회랑: ${A.name} (${res}) · 시간표`);
    levelCheck();
    me.tt.res.push({ name:A.name, res });
    const next = me.tt.q.shift();
    if (next && me.fatigue >= TT_TIRED){ me.tt.res.push({ note:1, res:`피로가 ${me.fatigue}까지 쌓여 남은 수업 ${me.tt.q.length + 1}개는 쉬었어요.` }); me.tt.q = []; ttEnd("tired"); break; }
    if (next){ me.task = { id:next, place:t.place, start:t.end, end:t.end + ACTS[next].min*60000, tt:true }; continue; }
    ttEnd("done");
  }
  if (me.tt && (!me.task || !me.task.tt)) ttEnd("stop");   // 시간표 수업이 아닌데 시간표가 남아 있으면 정리
  if (changed) save();
  return changed;
}
function ttPanel(){
  const sum = ttDraft.reduce((a, id) => a + ACTS[id].min, 0), busy = !!me.task;
  return `<div class="panel stack ttpanel" style="padding:12px">
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">📅 시간표</span><span class="muted" style="font-size:12px">수업을 최대 ${TT_MAX}개까지 골라 이어서 들어요</span></div>
    <div class="ttslots">${Array.from({ length:TT_MAX }, (_, i) => { const id = ttDraft[i];
      return id ? `<button class="ttslot on" data-tt="del" data-i="${i}" title="빼기"><span class="num">${i + 1}교시</span><b>${ACTS[id].name}</b><small>✕ 빼기</small></button>`
        : `<span class="ttslot"><span class="num">${i + 1}교시</span><span class="muted">비어 있음</span></span>`; }).join("")}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${CLASSES.map(c => `<button class="btn mini" data-tt="add" data-id="${c.id}" ${ttDraft.length >= TT_MAX ? "disabled" : ""}>＋ ${c.name}</button>`).join("")}</div>
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span class="muted" style="font-size:12.5px">${ttDraft.length ? `모두 ${fmtMin(sum)} · 피로 약 +${ttDraft.length * 15}` : "위에서 수업을 눌러 시간표에 넣어 주세요."} · 우연한 일 없이 결과만 모아서 보여 줘요</span>
      <span class="row" style="gap:6px">${ttDraft.length ? `<button class="btn mini" data-tt="clear">비우기</button>` : ""}<button class="btn primary" data-tt="go" ${!ttDraft.length || busy ? "disabled" : ""}>${busy ? "다른 활동 중" : "시간표대로 듣기"}</button></span></div>
    <div class="muted" style="font-size:12px">피로가 ${TT_TIRED} 이상 쌓이면 남은 수업은 쉬어요. 피로 80부터는 수업 효과가 절반이에요.</div>
  </div>`;
}
function ttReportHtml(){
  const R = me.ttReport; if (!R) return "";
  return `<div class="panel stack ttreport"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">📅 시간표 결과 · 수업 ${R.n} / ${R.total}</span><button class="btn mini" data-tt="ok">확인</button></div>
    <div class="stack" style="gap:3px;font-size:13px">${R.res.map((x, i) => x.note ? `<div class="muted">· ${esc(x.res)}</div>` : `<div><b style="font-weight:600">${i + 1}교시 ${esc(x.name)}</b> <span class="muted">· ${esc(x.res)}</span></div>`).join("")}</div></div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-tt]"); if (!b || b.disabled || !me) return;
  const k = b.dataset.tt;
  if (k === "add" && ttDraft.length < TT_MAX && CLASS_IDS.includes(b.dataset.id)) ttDraft.push(b.dataset.id);
  else if (k === "del") ttDraft.splice(Number(b.dataset.i), 1);
  else if (k === "clear") ttDraft = [];
  else if (k === "go"){ ttStart(); return; }
  else if (k === "ok"){ me.ttReport = null; save(); }
  else if (k === "stop" && me.tt){ const n = me.tt.q.length; me.tt.q = []; save(); toast(`남은 수업 ${n}개를 뺐어요. 지금 듣는 수업까지만 들어요.`); }
  render();
});

/* ---- 📖 수업 탭: 한 교시는 1시간, 끝나면 바로 다음 교시. 탐사(me.task)와 따로 진행되고 피로를 쓰지 않는다.
   me.lec = { id, start, end } 지금 듣는 수업 · me.lecLog = { d:"YYYY-MM-DD", list:[{ at, id, res }] } 오늘 들은 수업 ---- */
const LEC_MIN = 60;
const LEC_INFO = {
  c_mag:{ color:"var(--pyra)",   about:"불·별빛·번개·그림자, 네 학파 주문의 기초를 다져요." },
  c_hp: { color:"var(--ok)",     about:"주문을 버티는 몸을 만들어요. 오래달리기와 낙법도 배워요." },
  c_def:{ color:"var(--undine)", about:"결계 문양을 짜는 법을 배워요. 상대 주문을 덜 받아요." },
  c_agi:{ color:"var(--sylva)",  about:"빗자루를 타고 회랑 위를 날아요. 몸이 가벼워져요." },
  c_spi:{ color:"var(--luna)",   about:"천문대에서 별자리를 읽고 마음을 가라앉혀요." },
};
function lecDay(t){ const d = new Date(t || Date.now()); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function lecLog(){ const k = lecDay(); if (!me.lecLog || me.lecLog.d !== k) me.lecLog = { d:k, list:[] }; return me.lecLog.list; }
function lecStart(id){
  if (!me || me.lec || !CLASS_IDS.includes(id) || battle) return;
  if (lecDreamBlock()){ toast("꿈결 중에는 수업을 들을 수 없어요. 깨어난 뒤에 들어 주세요."); return; }
  const now = Date.now(), c = CLASSES.find(x => x.id === id);
  me.lec = { id, start:now, end:now + LEC_MIN*60000 };
  pushLog(`십자 회랑: ${c.name} 수업 시작`);
  save(); render(); toast(`📖 ${c.name} 수업 시작 · ${fmtMin(LEC_MIN)} 뒤에 끝나요`);
}
// 수업 중단: 듣던 교시를 그만둬요. 보상과 '들은 수업' 기록은 없고, 바로 다른 수업을 들을 수 있어요.
let lecStopAsk = false;
function lecStop(){
  if (!me || !me.lec) return;
  const c = CLASSES.find(x => x.id === me.lec.id); me.lec = null; lecStopAsk = false;
  pushLog(`십자 회랑: ${c ? c.name : "수업"} 수업 중단`);
  save(); render(); toast(`📕 ${c ? c.name + " " : ""}수업을 그만뒀어요. 바로 다른 수업을 들을 수 있어요.`);
}
function lecTick(){
  if (!me || !me.lec || Date.now() < me.lec.end) return false;
  const L = me.lec, c = CLASSES.find(x => x.id === L.id); me.lec = null;
  if (!c){ save(); return true; }
  bump("act:" + c.id); bump("actAny"); addPts(5);
  const res = classGain(c), d = new Date(L.end);
  const k = lecDay(L.end); if (!me.lecLog || me.lecLog.d !== k) me.lecLog = { d:k, list:[] };
  me.lecLog.list.push({ at:`${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`, id:c.id, res });
  me.lecLast = { name:c.name, res, at:L.end };
  pushLog(`십자 회랑: ${c.name} 수업 (${res})`);
  levelCheck();
  notify(`lec:${L.start}`, "📖", `${c.name} 수업이 끝났어요`, `${res} · 바로 다음 수업을 들을 수 있어요.`, { tab:"lecture" }, Date.now() - L.end < 5000 ? "task" : null);
  save(); return true;
}
// 꿈결(수업 복습·꿈속 탐사)은 잠든 채로 하는 일이라 수업과 함께 할 수 없다 (일반 탐사와는 함께 가능)
function lecDreamBlock(){ return !!(me && me.task && ACTS[me.task.id] && ACTS[me.task.id].dream && !taskDone()); }
function lecLinkHtml(){
  const L = me.lec, c = L && CLASSES.find(x => x.id === L.id);
  return `<div class="panel stack" style="padding:14px;border-color:var(--brass-deep)">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><b style="font-family:var(--f-display);font-size:17px">강의실</b>
      ${c ? `<span class="muted" style="font-size:12.5px">${c.name} 수업 중 · <span class="num">${fmtLeft(L.end - Date.now())}</span></span>` : `<span style="font-size:12.5px;color:var(--ok);font-weight:600">지금 수업 들을 수 있어요</span>`}</div>
    <p class="muted" style="margin:0;font-size:13px">한 교시는 1시간이고, 끝나면 바로 다음 교시를 들을 수 있어요. 탐사 중에도 들을 수 있지만, 꿈결 중에는 들을 수 없어요.</p>
    <button class="btn primary" data-tab="lecture">수업 탭으로 가기</button></div>`;
}
function lectureView(){
  lecTick();
  const L = me.lec, cur = L && CLASSES.find(x => x.id === L.id), log = lecLog();
  const pct = L ? Math.min(100, (Date.now() - L.start) / (L.end - L.start) * 100) : 0;
  const extra = Math.round((me.trait === "virgo" ? tv("virgo", me) : .12) * 100);
  const last = me.lecLast && Date.now() - me.lecLast.at < 3*3600000 ? me.lecLast : null, dreamBlk = !L && lecDreamBlock();
  return `<section class="stack">
    ${dreamBlk ? `<div class="notice">꿈결에 빠져 있어서 지금은 수업을 들을 수 없어요. 꿈결이 끝나고 결과를 받으면 다시 들을 수 있어요.</div>` : ""}
    ${me.task ? `<div class="panel row" style="padding:10px 14px;font-size:13px;justify-content:space-between;gap:8px;flex-wrap:wrap"><span><b style="font-weight:600">${placeName(me.task.place)}</b>에서 ${ACTS[me.task.id].name} ${taskDone() ? "완료" : "중"}</span><span class="muted">탐사하는 동안에도 수업을 들을 수 있어요</span></div>` : ""}
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><div class="label">십자 회랑 · 강의실</div><h2 style="font-size:24px;margin-top:2px">강의실</h2>
          <p class="muted" style="margin:4px 0 0;font-size:13px">한 교시는 1시간이에요. 끝나면 바로 다음 교시를 들을 수 있어요. 수업은 피로가 쌓이지 않아요.</p></div>
        <div style="text-align:right">${cur
          ? `<div class="muted" style="font-size:13px">「${cur.name}」 수업 중 · 끝나기까지</div><div class="num" id="lecleft" style="font-size:24px;color:var(--brass);line-height:1.2">${fmtLeft(L.end - Date.now())}</div>`
          : `<div class="muted" style="font-size:13px">지금</div><div style="font-family:var(--f-display);font-size:20px;font-weight:700;color:var(--ok)">수업 들을 수 있어요</div>`}</div>
      </div>
      <div class="stack" style="gap:4px"><div class="row muted" style="justify-content:space-between;font-size:12px"><span>${cur ? "지금 교시" : "다음 교시"}</span><span>${cur ? "" : "수업을 고르면 시작해요"}</span></div>
        <div style="height:8px;background:var(--ink-3);border-radius:4px;overflow:hidden"><div id="lecbar" style="height:100%;width:${pct}%;background:var(--brass)"></div></div>
        ${cur ? (lecStopAsk
          ? `<div class="row" style="gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap;margin-top:4px"><span class="muted" style="font-size:12.5px">그만두면 이번 교시 보상은 받지 못해요. 그만둘까요?</span>
              <button class="btn mini" data-lecstop="no">계속 듣기</button><button class="btn mini" data-lecstop="yes" style="border-color:var(--hp);color:var(--hp)">수업 그만두기</button></div>`
          : `<div class="row" style="justify-content:flex-end;margin-top:4px"><button class="btn mini" data-lecstop="ask">수업 중단</button></div>`) : ""}</div>
      ${last ? `<div class="notice" style="color:var(--vellum)">「${esc(last.name)}」 수업이 끝났어요. ${esc(last.res)}</div>` : ""}
      <div class="stack" style="gap:6px"><div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">오늘 들은 수업</span><span class="muted" style="font-size:12.5px"><b class="num" style="color:var(--vellum)">${log.length}</b>교시</span></div>
        ${log.length ? `<div class="row" style="gap:8px;flex-wrap:wrap">${log.map((x, i) => { const c = CLASSES.find(y => y.id === x.id); return `<div style="background:var(--ink-3);border-radius:var(--r);padding:8px 12px;min-width:130px"><div class="muted" style="font-size:11.5px"><span class="num">${esc(x.at)}</span> · ${i + 1}교시</div><div style="font-family:var(--f-display);font-weight:700">${c ? c.name : ""}</div><div style="font-size:12px;color:var(--ok)">${esc(x.res)}</div></div>`; }).join("")}</div>`
          : `<p class="muted" style="margin:0;font-size:13px">아직 들은 수업이 없어요.</p>`}</div>
    </div>
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><h3 style="font-size:19px">수업 고르기</h3><span class="muted" style="font-size:12.5px">수업마다 ${extra}% 확률로 능력치가 1 더 올라요</span></div>
    <div class="lecgrid">${CLASSES.map(c => { const I = LEC_INFO[c.id] || {}; return `<div class="panel stack" style="padding:14px;gap:8px">
        <div class="row" style="gap:10px;align-items:center"><span aria-hidden="true" style="width:10px;height:10px;border-radius:50%;flex:none;background:${I.color || "var(--brass)"}"></span><b style="font-family:var(--f-display);font-size:17px">${c.name}</b></div>
        <div class="muted" style="font-size:13px;min-height:40px">${I.about || ""}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${c.desc.split(", ").map(g => `<span class="chip" style="margin:0;color:var(--vellum)">${g}</span>`).join("")}<span class="muted" style="font-size:12px">들은 횟수 ${cnt("act:" + c.id)}</span></div>
        <button class="btn ${L || dreamBlk ? "" : "primary"}" data-lec="${c.id}" ${L || battle || dreamBlk ? "disabled" : ""} style="margin-top:auto">${L ? (L.id === c.id ? "듣는 중" : "수업 중") : dreamBlk ? "꿈결 중" : "수업 듣기"}</button>
      </div>`; }).join("")}</div>
  </section>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-lec]"); if (b && !b.disabled) lecStart(b.dataset.lec); });
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-lecstop]"); if (!b || b.disabled || !me) return;
  const a = b.dataset.lecstop; if (a === "ask"){ lecStopAsk = true; render(); } else if (a === "no"){ lecStopAsk = false; render(); } else if (a === "yes") lecStop(); });
function finishTask(){
  if (!taskDone()) return;
  if (me.task.tt){ ttTick(); render(); return; }
  const t = me.task, { id, place } = t; me.task = null;
  resolveActivity(id, place, t);
}
function resolveActivity(id, place, task){
  const A = ACTS[id], sc = pickScene(id);
  if (A.battle){
    addFatigue(id==="deep" || id==="ruin_guard" ? 25 : 20);
    bump("act:" + id); bump("actAny"); if (WILD_PLACES.includes(place)) bump("wild");
    petOnActivity(id);
    const foe = monsterFor(me.level + (id==="deep" ? 2 : 0) + (A.lvAdd||0), A.pool);
    pendingEvent = { ev:{title:A.name, text:sc.t}, result:`${foe.name} (LV ${foe.level})이(가) 나타났어요!`, place, scene:true, battle:foe, deep:id==="deep", mult:A.mult||1 };
    save(); render(); return;
  }
  bump("act:" + id); bump("actAny"); if (WILD_PLACES.includes(place)) bump("wild");
  addPts(5);
  let res = A.run(task) || "";
  if (!CLASS_IDS.includes(id)){ const ex = actExp(A, task); if (ex){ gainExp(ex); res = res ? `${res}, 경험치 +${ex}` : `경험치 +${ex}`; } }
  { const fs = festGain(Math.min(FEST_CAP, Math.ceil(((task && task.h) ? task.h * 60 : A.min) / 15))); if (fs) res += `, 🌠 별똥별 조각 +${fs}`; }
  { const lw = lnGain(Math.min(8, Math.ceil(((task && task.h) ? task.h * 60 : A.min) / 15))); if (lw) res += `, ✦ 별빛 심지 +${lw}`; }
  if (sc.bonus) res += `, ${sc.bonus()}`;
  const petMsg = petOnActivity(id); if (petMsg) res += `, ${petMsg}`;
  pushLog(`${placeName(place)}: ${A.name} (${res})`);
  levelCheck();
  let next = null;
  if (Math.random() < A.ev){
    const wh = A.evWhere || place;
    const pool = EVENTS.filter(e => A.evWhere ? (e.where || []).includes(wh) : (!e.where || e.where.includes(place)));
    next = pool[Math.floor(Math.random()*pool.length)];
  }
  pendingEvent = { ev:{title:A.name, text:sc.t}, result:res, place, scene:true, next };
  save(); render();
}
