/* ============ 📝 두근두근 신학기 테스트 (2026-11-23 월 ~ 11-29 일, 한국 시간) ============
   요일마다 다른 시험: 월 원소 방패 깨기 · 화 결계 금 막기 · 수 비행 시험 코스 · 목 점성술 필기 · 금 비밀 조합 추리 · 토 사역마 돌봄 실기 · 일 성적표 발표
   개인전. 시험마다 하루 3번, 가장 좋은 점수가 남고 등급 보상은 가장 좋은 등급 기준으로 한 번만(오르면 차이만큼 더) 준다.
   순위: festivals/EXAM26-<과목>/c/<uid> { n:점수, g:등급, name, house, at } · festivals/EXAM26-total/c/<uid> { n:총점, g:{과목:등급}, name, house, at }
   운영자는 이벤트 기간 밖에서도 탭을 볼 수 있고, 아무 과목이나 '미리보기'로 풀어 볼 수 있다 (기록·보상·횟수 없음). */
const EXAM_ID = "EXAM26", EXAM_TRIES = 3;
const EXAM_START = Date.UTC(2026, 10, 23) - 9 * 3600000;   // 11월 23일 0시 (한국 시간)
const EXAM_DAYS = ["mon","tue","wed","thu","fri","sat","sun"];
const EXAM_SUBJ = {
  mon:{ date:"11월 23일(월)", name:"원소 마법학 실기", sub:"원소 방패 깨기", icon:"🔥", title:"원소의 지휘자", cut:[700, 1100, 1500],
        how:"시험관이 펼치는 원소 방패를 깨는 원소로 10턴 동안 맞혀요. 빨리, 연달아 맞힐수록 점수가 높아요." },
  tue:{ date:"11월 24일(화)", name:"결계학 실기", sub:"결계 금 막기", icon:"🛡️", title:"빈틈없는 결계사", cut:[650, 1000, 1300],
        how:"45초 동안 결계에 생기는 금을 눌러 메워요. 큰 금·번지는 금·가짜 금을 구분하고 내구도를 지켜요." },
  wed:{ date:"11월 25일(수)", name:"비행 수업 실기", sub:"시험 코스 기록 재기", icon:"🧹", title:"바람을 가르는 자", cut:null,
        how:"시험 전용 코스를 날아 기록을 재요. 질주 게이지는 모두 100으로 같고, 탑 마법은 그대로 써요." },
  thu:{ date:"11월 26일(목)", name:"점성술 필기", sub:"세계관 문제 10개", icon:"📜", title:"별을 읽는 자", cut:null,
        how:"30문제 중 10문제가 무작위로 나와요. 한 문제에 20초, 빨리 맞힐수록 점수가 조금 더 붙어요." },
  fri:{ date:"11월 27일(금)", name:"연금술 실기", sub:"비밀 조합 추리", icon:"⚗️", title:"비밀을 푼 연금술사", cut:[450, 750, 1000],
        how:"재료 네 칸의 비밀 조합을 플라스크의 거품 힌트로 추리해요. 세 판, 한 판에 8번까지 확인할 수 있어요." },
  sat:{ date:"11월 28일(토)", name:"사역마 돌봄 실기", sub:"60초 돌봄", icon:"🐾", title:"다정한 돌봄이", cut:[400, 600, 800],
        how:"빌린 아기 사역마의 행동을 보고 먹이·놀이·재우기·씻기기를 골라 60초 동안 돌봐요." },
  sun:{ date:"11월 29일(일)", name:"성적표 발표", sub:"주간 순위 확정", icon:"🏅", title:null, cut:null, how:"시험은 없어요. 한 주 성적표와 주간 순위를 확인하고 순위 보상을 받아요." },
};
const EXAM_GRADES = ["C","B","A","S"];
const EXAM_RW = { C:{ x:10 }, B:{ x:20, mats:3 }, A:{ x:30, dust:3 }, S:{ x:40, dust:5 } };
const EXAM_RANK_RW = r => r === 1 ? { gold:800, dust:10 } : r <= 3 ? { gold:500, dust:8 } : r <= 10 ? { gold:250, dust:4 } : null;
const isExamAdmin = () => !!(online && online.uid && ((typeof ADMIN_UIDS !== "undefined" && ADMIN_UIDS.includes(online.uid)) || (typeof notice !== "undefined" && notice.admin)));
function examDayIdx(t){ return Math.floor(((t || Date.now()) - EXAM_START) / 86400000); }
function examActive(){ const i = examDayIdx(); return i >= 0 && i <= 6; }
function examVisible(){ return examActive() || isExamAdmin(); }
function examToday(){ const i = examDayIdx(); return i >= 0 && i <= 6 ? EXAM_DAYS[i] : null; }
function examMe(){
  if (!me.exam || me.exam.v !== EXAM_ID) me.exam = { v:EXAM_ID, t:{}, b:{}, g:{}, rw:{}, d:{}, rk:null };
  return me.exam;
}
function examGradeOf(k, score, det){
  if (k === "thu"){ const c = det && det.correct || 0; return c >= 9 ? "S" : c >= 7 ? "A" : c >= 5 ? "B" : "C"; }
  const cut = k === "wed" ? examFlyCut() : EXAM_SUBJ[k].cut;
  return score >= cut[2] ? "S" : score >= cut[1] ? "A" : score >= cut[0] ? "B" : "C";
}
const exb = { boards:{}, at:{}, busy:{} };   // 순위표 캐시
function examBoardLoad(k, force){
  if (!online.db || exb.busy[k]) return;
  if (!force && exb.at[k] && Date.now() - exb.at[k] < 60000) return;
  exb.busy[k] = true;
  Promise.resolve().then(() => online.db.collection(`festivals/${EXAM_ID}-${k}/c`).get()).then(qs => {
    exb.boards[k] = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).filter(x => x.n > 0).sort((a, b) => b.n - a.n || (a.at || 0) - (b.at || 0));
    if (me && me.exam){ const E = examMe(), mine = exb.boards[k].find(x => x.id === online.uid), srv = mine ? Number(mine.n) || 0 : 0;
      E.p = E.p || {}; E.p[k] = srv;   // 서버에 실제로 있는 값으로 맞춘다
      const want = k === "total" ? examTotal(E) : Number(E.b[k]) || 0;
      if (want > srv && !(exb.fix && Date.now() - (exb.fix[k] || 0) < 120000)){ exb.fix = exb.fix || {}; exb.fix[k] = Date.now(); if (k === "total") examPushTotal(); else examPush(k, E.b[k], E.g[k], true); } }
    exb.at[k] = Date.now(); exb.busy[k] = false; if (tab === "exam" && !exr.on && !battle) render();
  }).catch(e => { exb.busy[k] = false; exb.at[k] = Date.now(); console.warn("시험 순위를 불러오지 못했어요:", e && e.code); });
}
/* 순위표 올리기. 예전에는 '최고 점수를 낸 그 순간'에 한 번만 올려서, 그때 저장이 실패하면(서버 한도·연결 끊김 등)
   다시는 올라가지 않았다. 이제는 서버에 올라간 점수(E.p)를 따로 기억해 두고, 내 최고 점수가 더 높으면 다시 올린다. */
function examTotal(E){ return EXAM_DAYS.slice(0, 6).reduce((a, d) => a + (Number(E.b[d]) || 0), 0); }
function examClean(o){ const g = {}; for (const d of EXAM_DAYS) if (o && typeof o[d] === "string") g[d] = o[d]; return g; }
function examPush(k, score, grade, quiet){
  if (!online.db || !online.uid || !me) return;
  const E = examMe(); E.p = E.p && typeof E.p === "object" ? E.p : {};
  const base = { name:me.name, house:me.house, at:Date.now() };
  score = Math.max(0, Math.round(Number(score) || 0));
  online.db.doc(`festivals/${EXAM_ID}-${k}/c/${online.uid}`).set({ ...base, n:score, g:grade || "C" })
    .then(() => { E.p[k] = Math.max(E.p[k] || 0, score); exb.at[k] = 0; save(); if (tab === "exam" && !exr.on && !battle) render(); })
    .catch(e => { console.warn("시험 점수 올리기 실패:", e && e.code); if (!quiet) toast(`📝 시험 점수를 순위표에 올리지 못했어요. 다음에 시험 탭을 열 때 다시 올려요. (${(e && e.code) || "오류"})`); });
  examPushTotal();
}
function examPushTotal(){
  if (!online.db || !online.uid || !me) return;
  const E = examMe(), total = examTotal(E); E.p = E.p || {};
  if (total <= 0) return;
  online.db.doc(`festivals/${EXAM_ID}-total/c/${online.uid}`).set({ name:me.name, house:me.house, at:Date.now(), n:total, g:examClean(E.g) })
    .then(() => { E.p.total = Math.max(E.p.total || 0, total); exb.at.total = 0; save(); })
    .catch(e => console.warn("시험 총점 올리기 실패:", e && e.code));
}
// 시험 탭을 열 때: 아직 순위표에 반영되지 않은 최고 점수가 있으면 다시 올린다 (2분에 한 번까지)
let examSyncAt = 0;
function examSync(){
  if (!online.db || !online.uid || !me || !me.exam || Date.now() - examSyncAt < 120000) return;
  examSyncAt = Date.now();
  const E = examMe(); E.p = E.p && typeof E.p === "object" ? E.p : {};
  let any = false;
  for (const d of EXAM_DAYS.slice(0, 6)) if ((Number(E.b[d]) || 0) > (E.p[d] || 0)){ examPush(d, E.b[d], E.g[d], true); any = true; }
  if (!any && examTotal(E) > (E.p.total || 0)) examPushTotal();
}
function examRank(k){ const L = exb.boards[k]; if (!L) return 0; return L.findIndex(x => x.id === online.uid) + 1; }
// 시험 하나가 끝났을 때: 기록·등급 보상·칭호·순위표
function examFinish(k, score, det, preview){
  score = Math.max(0, Math.round(score));
  const grade = examGradeOf(k, score, det), lines = [];
  if (preview) return { score, grade, lines:["미리보기라 기록과 보상은 남지 않아요."], best:false };
  if (det && det.quit){ bump("examRun"); save(); return { score:0, grade:"C", lines:[], best:false }; }   // 그만둔 응시: 횟수만 쓰고 기록·보상은 없다
  const E = examMe(), prev = E.b[k] || 0, best = score > prev;
  if (best){ E.b[k] = score; E.g[k] = grade; E.d[k] = det || null; }
  const bestG = E.g[k] || grade, had = E.rw[k];
  if (!had || EXAM_GRADES.indexOf(bestG) > EXAM_GRADES.indexOf(had)){
    const nw = EXAM_RW[bestG], od = had ? EXAM_RW[had] : { x:0 }, rw = {};
    const dx = (nw.x - od.x) * (me.level || 1); if (dx > 0) rw.exp = dx;
    if ((nw.dust || 0) > (od.dust || 0)) rw.dust = nw.dust - (od.dust || 0);
    if (nw.mats && !had) rw.mats = (() => { const m = {}; for (const x of rollMats(nw.mats, { moss:1, water:1, nectar:1 })) m[x] = (m[x] || 0) + 1; return m; })();
    giveRw(rw); E.rw[k] = bestG; lines.push(`${bestG}등급 보상: ${rwText(rw)}`);
  }
  if (grade === "S"){ bump("exS_" + k); }
  if (EXAM_DAYS.slice(0, 6).every(d => E.g[d] === "S")) bump("exS_all", cnt("exS_all") ? 0 : 1);
  bump("examRun");
  pushLog(`신학기 테스트 ${EXAM_SUBJ[k].name}: ${score.toLocaleString()}점 (${grade})${best ? " · 최고 점수" : ""}`);
  checkTitles(); save();
  if (best) examPush(k, score, grade);
  return { score, grade, lines, best, prev };
}
function examTriesLeft(k){ const E = examMe(); return Math.max(0, EXAM_TRIES - (E.t[k] || 0)); }
// 시험 시작: 오늘 과목이고 횟수가 남아 있어야 한다 (운영자 미리보기는 언제든, 기록 없음)
function examStart(k, preview){
  if (!me || exr.on || battle || pendingEvent || (typeof rc !== "undefined" && rc.run)) return;
  if (!preview){
    if (examToday() !== k || examTriesLeft(k) <= 0) return;
    examMe().t[k] = (examMe().t[k] || 0) + 1; save();
  }
  if (k === "wed"){ rc.examMode = { preview:!!preview }; raceStart(); return; }
  const G = EXAM_GAMES[k]; if (!G) return;
  exr.on = true; exr.k = k; exr.preview = !!preview; exr.opt = {};
  examOverlay(k);
  G.intro();
}

/* ---------- 공용 시험 화면 (전체 화면 덮개) ---------- */
const exr = { on:false, k:null, preview:false, timers:[], st:null, opt:{} };
function examOverlay(k){
  let ov = document.getElementById("exam-ov"); if (ov) ov.remove();
  const S = EXAM_SUBJ[k];
  ov = document.createElement("div"); ov.id = "exam-ov"; ov.className = "exov";
  ov.innerHTML = `<div class="exbox"><div class="exhead"><div><div class="label">두근두근 신학기 테스트${exr.preview ? " · 미리보기" : ""}</div><b class="exttl">${S.icon} ${S.name} · ${S.sub}</b></div>
      <div class="exhud"><span id="ex-time" class="num"></span><span id="ex-score" class="num"></span><button class="btn mini" id="ex-quit">그만두기</button></div></div>
    <div class="exbody" id="ex-body"></div></div>`;
  document.body.appendChild(ov); document.body.classList.add("examing");
  ov.querySelector("#ex-quit").addEventListener("click", () => {
    const b = ov.querySelector("#ex-quit");
    if (!exr.st || exr.st.done){ examClose(); return; }
    if (b.dataset.arm){ examAbort(); return; }
    b.dataset.arm = "1"; b.textContent = "정말 그만두기 · 0점"; b.classList.add("danger");
    setTimeout(() => { if (b.isConnected){ delete b.dataset.arm; b.textContent = "그만두기"; b.classList.remove("danger"); } }, 3000);
  });
}
function exBody(){ return document.getElementById("ex-body"); }
function exHud(time, score){ const t = document.getElementById("ex-time"), s = document.getElementById("ex-score"); if (t) t.textContent = time || ""; if (s) s.textContent = score == null ? "" : `${Math.round(score).toLocaleString()}점`; }
function exClear(){ for (const t of exr.timers) { clearInterval(t); clearTimeout(t); } exr.timers = []; cancelAnimationFrame(exr.raf); }
function examClose(){
  exClear(); exr.on = false; exr.st = null;
  const ov = document.getElementById("exam-ov"); if (ov) ov.remove(); document.body.classList.remove("examing");
  render();
}
function examAbort(){
  if (exr.st) exr.st.done = true; exClear();
  if (!exr.preview){ const r = examFinish(exr.k, 0, { quit:true }); }
  examResult({ score:0, grade:"C", lines:["중간에 그만둬서 0점으로 끝났어요."], best:false }, "");
}
// 결과 카드
function examResult(r, detailHtml){
  exClear(); if (exr.st) exr.st.done = true;
  const k = exr.k, S = EXAM_SUBJ[k], left = exr.preview ? 0 : examTriesLeft(k), E = examMe();
  exHud("", null);
  const q = document.getElementById("ex-quit"); if (q){ q.textContent = "나가기"; q.classList.remove("danger"); delete q.dataset.arm; }
  exBody().innerHTML = `<div class="exres">
    <div class="label">${S.icon} ${S.name} 결과</div>
    <div class="exgrade g${r.grade}">${r.grade}</div>
    <div class="exbig num">${r.score.toLocaleString()}점</div>
    ${exr.preview ? "" : `<div class="muted" style="font-size:13px">${r.best ? (r.prev ? `최고 점수 갱신! (이전 ${r.prev.toLocaleString()}점)` : "첫 기록!") : `오늘 최고 ${(E.b[k] || 0).toLocaleString()}점 (${E.g[k] || "—"})`}</div>`}
    ${detailHtml || ""}
    ${r.lines.length ? `<div style="font-size:13px;margin-top:6px">${r.lines.map(esc).join("<br>")}</div>` : ""}
    <div class="row" style="gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap">
      <button class="btn" data-exr="close">나가기</button>
      ${exr.preview ? `<button class="btn primary" data-exr="again">다시 미리보기</button>` : left > 0 ? `<button class="btn primary" data-exr="again">다시 응시 (남은 ${left}번)</button>` : `<span class="muted" style="font-size:12.5px;align-self:center">오늘 응시 기회를 모두 썼어요.</span>`}
    </div></div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-exr]"); if (!b) return;
  const k = exr.k, pv = exr.preview;
  if (b.dataset.exr === "close") examClose();
  else if (b.dataset.exr === "again"){ examClose(); examStart(k, pv); }
});
// 시작 전 안내 화면 (공용)
function exIntro(html, startLabel, onStart){
  const left = exr.preview ? "미리보기" : `오늘 ${examTriesLeft(exr.k) + 1}번째 응시`;
  exBody().innerHTML = `<div class="exintro">${html}<div class="row" style="justify-content:center;gap:8px;margin-top:14px;flex-wrap:wrap">
    <button class="btn primary" id="ex-go" style="min-width:180px">${startLabel || "시험 시작"}</button></div>
    <div class="muted" style="text-align:center;font-size:12px;margin-top:6px">${left} · 시작한 응시는 그만둬도 1번으로 세요</div></div>`;
  exBody().querySelector("#ex-go").addEventListener("click", onStart);
}
const exShuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 월: 원소 방패 깨기 ---------- */
const EL = {
  fire:  { nm:"불",    ic:"🔥", sh:"불꽃 방패" },
  star:  { nm:"별빛",  ic:"✦",  sh:"별빛 방패" },
  bolt:  { nm:"번개",  ic:"⚡", sh:"번개 방패" },
  shadow:{ nm:"그림자", ic:"☾", sh:"그림자 방패" },
};
const EL_ORDER = ["fire","star","bolt","shadow"];
const EL_BREAK = { shadow:"fire", star:"shadow", bolt:"star", fire:"bolt" };   // 방패 → 깨는 원소
const elAnswer = sh => sh.mirror ? EL_ORDER.find(e => EL_BREAK[e] === sh.el) : EL_BREAK[sh.el];   // 거울 방패는 관계가 거꾸로
const ELEM_TURNS = 10, ELEM_SEC = 8;
function elemBoard(){ return `<div class="elboard"><div class="label" style="font-size:11px">원소 고리 · 방패를 깨는 원소</div>
  ${["shadow","star","bolt","fire"].map(s => `<div>${EL[s].ic} ${EL[s].sh} ← <b>${EL[EL_BREAK[s]].ic} ${EL[EL_BREAK[s]].nm}</b></div>`).join("")}
  <div class="muted" style="font-size:11.5px;margin-top:4px">🪞 거울 방패는 거꾸로: 그 방패가 깨는 원소로 깨요</div></div>`; }
const EXAM_GAMES = {};
EXAM_GAMES.mon = {
  intro(){
    exIntro(`<h3>🔥 원소 방패 깨기</h3><p>시험관이 매 턴 원소 방패를 펼쳐요. <b>그 방패를 깨는 원소</b>를 ${ELEM_SEC}초 안에 골라요. 10턴이에요.</p>
      ${elemBoard()}
      <ul class="exul"><li>5~7턴: <b>이중 방패</b> — 원소 두 개를 순서대로 골라요.</li><li>8~10턴: <b>거울 방패</b>가 섞여 나와요.</li>
      <li>정답 100점 · 연속 보너스 +20씩(최대 +100) · 남은 초 × 5점</li></ul>
      <label class="row" style="gap:8px;justify-content:center;align-items:center;margin-top:8px"><input type="checkbox" id="ex-hide"> 안내판 없이 보기 (최종 점수 ×1.2)</label>`, "시험 시작", () => {
        exr.opt.hide = !!exBody().querySelector("#ex-hide").checked; this.start(); });
  },
  start(){
    const shields = [];
    for (let i = 0; i < ELEM_TURNS; i++){
      const pick = () => EL_ORDER[Math.floor(Math.random() * 4)];
      if (i < 4) shields.push([{ el:pick() }]);
      else if (i < 7){ const a = pick(); let b = pick(); if (b === a) b = EL_ORDER[(EL_ORDER.indexOf(a) + 1 + Math.floor(Math.random() * 3)) % 4]; shields.push([{ el:a }, { el:b }]); }
      else shields.push([{ el:pick(), mirror:Math.random() < .6 }]);
    }
    exr.st = { turn:-1, shields, picks:[], combo:0, best:0, score:0, ok:0, lock:false, left:ELEM_SEC, done:false };
    this.next();
    const key = ev => { if (!exr.on || exr.k !== "mon" || !exr.st || exr.st.done) { document.removeEventListener("keydown", key); return; } const n = "1234".indexOf(ev.key); if (n >= 0) this.pick(EL_ORDER[n]); };
    document.addEventListener("keydown", key);
  },
  next(){
    const s = exr.st; s.turn++; s.picks = []; s.lock = false; s.left = ELEM_SEC;
    if (s.turn >= ELEM_TURNS){ this.end(); return; }
    this.draw(); clearInterval(s.iv);
    s.iv = setInterval(() => { if (s.done || s.lock) return; s.left = Math.max(0, s.left - .1); this.hud(); if (s.left <= 0) this.judge(false, "시간 초과"); }, 100); exr.timers.push(s.iv);
  },
  hud(){ const s = exr.st; exHud(`${s.turn + 1}/${ELEM_TURNS}턴 · ${s.left.toFixed(1)}초`, s.score); const bar = document.getElementById("el-bar"); if (bar) bar.style.width = (s.left / ELEM_SEC * 100) + "%"; },
  draw(){
    const s = exr.st, sh = s.shields[s.turn];
    exBody().innerHTML = `<div class="elwrap">
      <div class="elstage"><div class="muted" style="font-size:12.5px">${sh.length > 1 ? "이중 방패 · 바깥 방패부터 차례로" : sh[0].mirror ? "🪞 거울 방패 · 관계가 거꾸로예요" : "원소 방패"}</div>
        <div class="elshields">${sh.map((x, i) => `<div class="elsh el-${x.el}${x.mirror ? " mirror" : ""}${i < s.picks.length ? " broke" : ""}"><span class="ic">${EL[x.el].ic}</span><span>${x.mirror ? "거울 " : ""}${EL[x.el].sh}</span>${sh.length > 1 ? `<small>${i + 1}번째</small>` : ""}</div>`).join("")}</div>
        <div class="exbar"><i id="el-bar"></i></div>
        <div id="el-fb" class="elfb">${s.combo > 1 ? `✨ ${s.combo}연속!` : "&nbsp;"}</div></div>
      <div class="elbtns">${EL_ORDER.map((e, i) => `<button class="elbtn el-${e}" data-el="${e}"><span class="ic">${EL[e].ic}</span><b>${EL[e].nm}</b><small>${i + 1}</small></button>`).join("")}</div>
      ${exr.opt.hide ? "" : elemBoard()}</div>`;
    exBody().querySelectorAll("[data-el]").forEach(b => b.addEventListener("click", () => this.pick(b.dataset.el)));
    this.hud();
  },
  pick(e){
    const s = exr.st; if (!s || s.done || s.lock) return;
    const sh = s.shields[s.turn], want = elAnswer(sh[s.picks.length]);
    if (e !== want){ this.judge(false, `${EL[e].nm}(으)로는 ${sh[s.picks.length].mirror ? "거울 " : ""}${EL[sh[s.picks.length].el].sh}을 못 깨요 · 정답 ${EL[want].nm}`); return; }
    s.picks.push(e);
    if (s.picks.length < sh.length){ this.draw(); return; }
    this.judge(true);
  },
  judge(ok, why){
    const s = exr.st; s.lock = true; clearInterval(s.iv);
    let msg;
    if (ok){ s.combo++; s.best = Math.max(s.best, s.combo); s.ok++;
      const pts = 100 + Math.min(100, 20 * (s.combo - 1)) + Math.floor(s.left) * 5; s.score += pts; msg = `💥 방패를 깼어요! +${pts}`; }
    else { s.combo = 0; msg = `✖ ${why || "틀렸어요"}`; }
    const fb = document.getElementById("el-fb"); if (fb){ fb.textContent = msg; fb.className = "elfb " + (ok ? "ok" : "bad"); }
    this.hud();
    exr.timers.push(setTimeout(() => { if (!s.done) this.next(); }, ok ? 650 : 1300));
  },
  end(){
    const s = exr.st; s.done = true; clearInterval(s.iv);
    const raw = s.score, score = Math.round(raw * (exr.opt.hide ? 1.2 : 1));
    const r = examFinish("mon", score, { ok:s.ok, best:s.best, hide:!!exr.opt.hide }, exr.preview);
    examResult(r, `<div class="exdet"><span>💥 깬 방패 ${s.ok}/${ELEM_TURNS}턴</span><span>✨ 최고 ${s.best}연속</span>${exr.opt.hide ? `<span>🙈 안내판 없이 ×1.2</span>` : ""}</div>`);
  },
};

/* ---------- 화: 결계 금 막기 ---------- */
const WARD_SEC = 45;
EXAM_GAMES.tue = {
  intro(){
    exIntro(`<h3>🛡️ 결계 금 막기</h3><p>${WARD_SEC}초 동안 둥근 결계에 생기는 금을 눌러 메워요. 금을 4초 넘게 놔두면 터져서 <b>결계 내구도</b>가 줄고, 내구도가 0이 되면 시험이 끝나요.</p>
      <div class="wdlegend"><div><span class="wdc s">╱</span> <b>작은 금</b> · 한 번 눌러요 · 10점</div><div><span class="wdc b">✕<small>3</small></span> <b>큰 금</b> · 세 번 눌러요 · 30점 (20초부터)</div>
        <div><span class="wdc p">⟋</span> <b>번지는 금</b> · 3초 지나면 작은 금 두 개로 갈라져요 (10초부터)</div><div><span class="wdc f">✦</span> <b>가짜 금</b> · 별빛 반사예요. 누르면 −20점 (30초부터)</div></div>
      <ul class="exul"><li>생기고 1초 안에 막으면 +10점</li><li>터진 금: 작은 금 −5, 큰 금 −15 내구도</li><li>끝났을 때 남은 내구도 × 5점</li></ul>`, "시험 시작", () => this.start());
  },
  start(){
    exBody().innerHTML = `<div class="wdwrap"><div class="row" style="justify-content:space-between;gap:8px;font-size:13px"><span>결계 내구도</span><b class="num" id="wd-hp">100</b></div>
      <div class="exbar hp"><i id="wd-hpbar" style="width:100%"></i></div>
      <div class="wdarena" id="wd-ar"><div class="wdring"></div><div class="wdcore">결계</div></div><div id="wd-fb" class="elfb">&nbsp;</div></div>`;
    exr.st = { t:0, hp:100, score:0, cracks:[], nextAt:.6, id:0, closed:0, burst:0, fakeHit:0, done:false, last:performance.now() };
    const loop = now => { const s = exr.st; if (!s || s.done || !exr.on) return; const dt = Math.min(.1, (now - s.last) / 1000); s.last = now; this.step(dt); if (!s.done) exr.raf = requestAnimationFrame(loop); };
    exr.raf = requestAnimationFrame(loop);
    document.getElementById("wd-ar").addEventListener("pointerdown", ev => { const b = ev.target.closest("[data-cr]"); if (b){ ev.preventDefault(); this.tap(+b.dataset.cr); } });
  },
  gap(){ const t = exr.st.t; return t < 15 ? 1.2 : t < 30 ? .9 : .6; },
  spawn(type, ang){
    const s = exr.st, ar = document.getElementById("wd-ar"); if (!ar) return;
    if (ang == null){ for (let i = 0; i < 12; i++){ const a = Math.random() * Math.PI * 2; if (s.cracks.every(c => Math.abs(Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a))) > .55)){ ang = a; break; } } if (ang == null) ang = Math.random() * Math.PI * 2; }
    if (!type){ const t = s.t, r = Math.random(); type = t > 30 && r < .15 ? "f" : t > 20 && r < .35 ? "b" : t > 10 && r < .55 ? "p" : "s"; }
    const c = { id:++s.id, k:type, a:ang, born:s.t, hp:type === "b" ? 3 : 1 };
    const el = document.createElement("button"); el.type = "button"; el.className = `wdc ${type}`; el.dataset.cr = c.id;
    el.setAttribute("aria-label", { s:"작은 금", b:"큰 금", p:"번지는 금", f:"가짜 금" }[type]);
    el.innerHTML = type === "b" ? `✕<small>3</small>` : type === "p" ? "⟋" : type === "f" ? "✦" : "╱";
    el.style.left = `calc(50% + ${Math.cos(ang) * 40}% - 26px)`; el.style.top = `calc(50% + ${Math.sin(ang) * 40}% - 26px)`;
    ar.appendChild(el); c.el = el; s.cracks.push(c);
  },
  remove(c){ const s = exr.st; s.cracks = s.cracks.filter(x => x !== c); if (c.el) c.el.remove(); },
  fb(msg, ok){ const f = document.getElementById("wd-fb"); if (f){ f.textContent = msg; f.className = "elfb " + (ok ? "ok" : "bad"); } },
  step(dt){
    const s = exr.st; s.t += dt;
    if (s.t >= s.nextAt){ this.spawn(); s.nextAt = s.t + this.gap() * (.85 + Math.random() * .3); }
    for (const c of s.cracks.slice()){
      const age = s.t - c.born;
      if (c.el) c.el.style.setProperty("--age", Math.min(1, age / (c.k === "p" ? 3 : 4)));
      if (c.k === "f" && age >= 2.5) this.remove(c);
      else if (c.k === "p" && age >= 3){ this.remove(c); this.spawn("s", c.a - .3); this.spawn("s", c.a + .3); this.fb("⟋ 금이 번졌어요!", false); }
      else if ((c.k === "s" || c.k === "b") && age >= 4){ this.remove(c); s.burst++; s.hp = Math.max(0, s.hp - (c.k === "b" ? 15 : 5)); this.fb(`💥 금이 터졌어요 · 내구도 −${c.k === "b" ? 15 : 5}`, false); }
    }
    const hp = document.getElementById("wd-hp"), hb = document.getElementById("wd-hpbar"); if (hp) hp.textContent = s.hp; if (hb) hb.style.width = s.hp + "%";
    exHud(`${Math.max(0, WARD_SEC - s.t).toFixed(1)}초`, s.score);
    if (s.hp <= 0 || s.t >= WARD_SEC) this.end();
  },
  tap(id){
    const s = exr.st; if (!s || s.done) return; const c = s.cracks.find(x => x.id === id); if (!c) return;
    const age = s.t - c.born;
    if (c.k === "f"){ s.score = Math.max(0, s.score - 20); s.fakeHit++; this.remove(c); this.fb("✦ 가짜 금이었어요 · −20", false); return; }
    c.hp--; if (c.hp > 0){ c.el.innerHTML = `✕<small>${c.hp}</small>`; return; }
    const base = c.k === "b" ? 30 : 10, fast = age < (c.k === "b" ? 1.5 : 1) ? 10 : 0;
    s.score += base + fast; s.closed++; this.remove(c); this.fb(`✔ 메웠어요 +${base + fast}`, true);
  },
  end(){
    const s = exr.st; if (s.done) return; s.done = true; cancelAnimationFrame(exr.raf);
    const bonus = s.hp * 5, score = s.score + bonus;
    const r = examFinish("tue", score, { closed:s.closed, burst:s.burst, hp:s.hp }, exr.preview);
    examResult(r, `<div class="exdet"><span>✔ 메운 금 ${s.closed}개</span><span>💥 터진 금 ${s.burst}개</span><span>✦ 가짜 금 ${s.fakeHit}번</span><span>🛡️ 남은 내구도 ${s.hp} (+${bonus})</span>${s.hp <= 0 ? "<span>결계가 무너져 일찍 끝났어요</span>" : ""}</div>`);
  },
};

/* ---------- 수: 비행 시험 코스 (비행 경주 엔진을 그대로 쓴다) ---------- */
const EXAM_FLY_WID = "EXAM26-wed";
function examFlyCourse(){ return raceCourse(EXAM_FLY_WID); }
// 점수 = (기준 시간 − 기록)초 × 40 + 지난 고리 × 10 − 충돌 × 20 · 기준 시간 = 모범 비행 × 1.4
function examFlyScore(C, ms, rings, hits){ return Math.max(0, Math.round(Math.max(0, C.bot * 1.4 - ms) / 1000 * 40 + rings * 10 - hits * 20)); }
function examFlyCut(){
  const C = examFlyCourse(), n = C.rings.length;
  return [examFlyScore(C, C.bot * 1.22, Math.round(n * .7), 2), examFlyScore(C, C.bot * 1.1, Math.round(n * .85), 1), examFlyScore(C, C.bot * 1.03, n, 0)];
}
function examFlyFinish(run){
  const s = run.s, C = run.C, ms = Math.round(s.t * 1000), score = examFlyScore(C, ms, s.rings, s.hits), pv = !!(rc.examMode && rc.examMode.preview);
  addFatigue(RACE_FAT);
  const r = examFinish("wed", score, { ms, rings:s.rings, hits:s.hits }, pv);
  const left = pv ? 0 : examTriesLeft("wed");
  const res = document.getElementById("rh-res"); if (!res) return;
  res.hidden = false;
  res.innerHTML = `<div class="racecard"><div class="label">📝 비행 수업 실기${pv ? " · 미리보기" : ""}</div>
    <div class="exgrade g${r.grade}" style="margin:4px auto">${r.grade}</div><div class="racebig num">${score.toLocaleString()}점</div>
    <div class="row" style="justify-content:center;gap:14px;margin:8px 0;font-size:12.5px;color:var(--vellum-dim);flex-wrap:wrap"><span>⏱ ${raceFmt(ms)}</span><span>⭕ ${s.rings} / ${C.rings.length}</span><span>💥 충돌 ${s.hits}번</span></div>
    ${r.lines.length ? `<div style="font-size:13px">${r.lines.map(esc).join("<br>")}</div>` : ""}
    <div class="row" style="gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap"><button class="btn" data-race="quit">나가기</button>
      ${pv ? `<button class="btn primary" data-race="examagain">다시 미리보기</button>` : left > 0 ? `<button class="btn primary" data-race="examagain">다시 응시 (남은 ${left}번)</button>` : ""}</div></div>`;
}

/* ---------- 목: 점성술 필기 ---------- */
const EXQ = [
  // [분야, 문제, 정답, 오답1, 오답2, 오답3]
  [0, "학원을 내려다보며, 네 탑의 이름이 된 별자리는?", "남십자성", "오리온자리", "북두칠성", "카시오페이아자리"],
  [0, "「홀로 붉게, 가장 뜨겁게」는 어느 탑의 말일까?", "가크룩스탑", "아크룩스탑", "미모사탑", "이마이탑"],
  [0, "「함께일 때 가장 밝다」는 어느 탑의 말일까?", "아크룩스탑", "이마이탑", "미모사탑", "가크룩스탑"],
  [0, "「누구보다 먼저 닿는다」는 어느 탑의 말일까?", "미모사탑", "아크룩스탑", "가크룩스탑", "이마이탑"],
  [0, "「보이지 않는 자가 끝까지 남는다」는 어느 탑의 말일까?", "이마이탑", "미모사탑", "가크룩스탑", "아크룩스탑"],
  [0, "남십자성에서 ‘가장 희미한 별’을 상징으로 삼는 탑은?", "이마이탑", "아크룩스탑", "미모사탑", "가크룩스탑"],
  [0, "십자의 발에 서 있고, ‘가장 밝은 쌍성’을 상징으로 삼는 탑은?", "아크룩스탑", "가크룩스탑", "미모사탑", "이마이탑"],
  [0, "번개와 바람의 학파로, 빠른 연타와 속박을 쓰는 탑은?", "미모사탑", "아크룩스탑", "이마이탑", "가크룩스탑"],
  [0, "그림자의 학파로, 상대의 체력과 마나를 빼앗아 버티는 전략형 탑은?", "이마이탑", "아크룩스탑", "가크룩스탑", "미모사탑"],
  [0, "레벨이 오를 때 가크룩스탑 학생에게 덤으로 1씩 더 오르는 능력치는?", "마력", "체력", "민첩", "방어"],
  [1, "네 탑을 잇는 본관으로, 강의실이 모여 있는 곳은?", "십자 회랑", "대도서관", "천문대", "별빛 정원"],
  [1, "학원보다 오래 살았다는 나무들이 빽빽한 서쪽 숲의 이름은?", "고목 숲", "안개 숲", "속삭임의 숲", "별빛 숲"],
  [1, "학원 북동쪽 끝, 늘 거센 바람이 불고 그리폰이 둥지를 튼다는 곳은?", "바람의 절벽", "별빛 언덕", "별똥별 들판", "무너진 옛 탑"],
  [1, "떨어진 별을 삼키며 수천 년을 잠들어 있던 고룡은?", "노바르크", "카에룬", "미스테아", "잿불 망령"],
  [1, "별빛 호수 깊은 곳에서 호수의 안개를 옷처럼 두르고 사는 여왕은?", "미스테아", "노바르크", "카에룬", "오필리아"],
  [1, "바람의 절벽 꼭대기에서 그리폰들을 다스리는 폭풍 그리폰 왕은?", "카에룬", "이끼 골렘", "노바르크", "미스테아"],
  [1, "십자의 발 아래로 끝없이 이어진다는 곳은?", "지하 미궁", "대도서관", "별빛 호수", "무너진 옛 탑"],
  [1, "천문대 망원경 옆에서 남십자성 이야기를 들려주는 사람은?", "하얀 수염의 늙은 천문학자", "매점 주인", "심사관 로웰", "심사관 하이델"],
  [1, "별빛 호수에 산다는 전설의 물고기는?", "별을 삼킨 황금 잉어", "달을 문 은빛 메기", "안개 장어", "번개 비늘 연어"],
  [1, "십자 회랑의 동쪽 끝에 있는 곳은?", "공방", "매점", "기숙사", "대도서관"],
  [2, "입학할 때 물음을 던져 소속 탑을 정해 주는 것은?", "별자리 거울", "탑주 회의", "운명의 주사위", "늙은 천문학자"],
  [2, "열두 별자리에 더해 ‘운명의 성좌’가 될 수 있는 13번째 별자리는?", "뱀주인자리", "고래자리", "백조자리", "용자리"],
  [2, "뱀주인자리가 주는 재능의 이름은?", "치유자의 지팡이", "선봉의 뿔", "독침", "유영"],
  [2, "마법사 클래스의 첫 단계(1클래스) 이름은?", "견습 마법사", "초급 마법사", "정식 마법사", "수습 마법사"],
  [2, "마법사 클래스의 마지막 단계(8클래스) 이름은?", "성좌의 마법사", "대마법사", "고위 마법사", "별의 현자"],
  [2, "네 탑이 점수를 겨루는 탑 대항전의 이름은?", "성렬제", "별똥별 축제", "수확제", "성좌제"],
  [2, "수확제 동안 정체를 숨긴 채 교류하다가 무도회에서 만나는 짝을 부르는 말은?", "비히텔른", "그림자 친구", "별의 짝", "가면 손님"],
  [2, "잠든 동안 꿈의 세계에서 복습하거나 탐사하는 일을 무엇이라 부를까?", "꿈결", "별잠", "몽유", "꿈길"],
  [2, "바람의 절벽 둥지에서 찾을 수 있는 알은?", "그리폰의 알", "별빛 알", "도마뱀의 알", "사역마의 알"],
  [2, "무너진 옛 탑 폐허에서 가끔 발견되는, 탑이 무너진 밤의 이야기가 적힌 책은?", "다섯 번째 탑의 일기", "남십자성 관측 일지", "남십자 연대기", "잿불의 편지"],
];
const EXQ_N = 10, EXQ_SEC = 20;
function quizPick(){
  const by = [0, 1, 2].map(f => exShuffle(EXQ.filter(q => q[0] === f))), four = Math.floor(Math.random() * 3), out = [];
  by.forEach((L, f) => out.push(...L.slice(0, f === four ? 4 : 3)));
  return exShuffle(out).map(q => ({ q:q[1], a:q[2], opts:exShuffle(q.slice(2)) }));
}
EXAM_GAMES.thu = {
  intro(){
    exIntro(`<h3>📜 점성술 필기</h3><p>아스테리온과 남십자성에 관한 문제 ${EXQ_N}개가 나와요. 문제마다 ${EXQ_SEC}초 안에 보기 네 개 중 하나를 골라요.</p>
      <ul class="exul"><li>정답 100점 · 남은 초 × 2점</li><li>등급은 맞힌 개수로 정해요: S 9개 이상 · A 7~8개 · B 5~6개</li><li>문제는 30문제 가운데 분야마다 고르게 뽑혀요</li></ul>`, "시험 시작", () => this.start());
  },
  start(){
    exr.st = { list:quizPick(), i:-1, score:0, correct:0, left:EXQ_SEC, lock:false, done:false, wrong:[] };
    this.next();
    const key = ev => { if (!exr.on || exr.k !== "thu" || !exr.st || exr.st.done){ document.removeEventListener("keydown", key); return; } const n = "1234".indexOf(ev.key); if (n >= 0) this.pick(n); };
    document.addEventListener("keydown", key);
  },
  next(){
    const s = exr.st; s.i++; s.lock = false; s.left = EXQ_SEC; clearInterval(s.iv);
    if (s.i >= s.list.length){ this.end(); return; }
    const Q = s.list[s.i];
    exBody().innerHTML = `<div class="qzwrap"><div class="muted" style="font-size:12.5px">${s.i + 1} / ${s.list.length}번 문제</div>
      <div class="qzq">${esc(Q.q)}</div><div class="exbar"><i id="qz-bar" style="width:100%"></i></div>
      <div class="qzopts">${Q.opts.map((o, i) => `<button class="qzopt" data-qz="${i}"><b>${"①②③④"[i]}</b> ${esc(o)}</button>`).join("")}</div><div id="qz-fb" class="elfb">&nbsp;</div></div>`;
    exBody().querySelectorAll("[data-qz]").forEach(b => b.addEventListener("click", () => this.pick(+b.dataset.qz)));
    s.iv = setInterval(() => { if (s.done || s.lock) return; s.left = Math.max(0, s.left - .1); const bar = document.getElementById("qz-bar"); if (bar) bar.style.width = (s.left / EXQ_SEC * 100) + "%"; exHud(`${s.left.toFixed(1)}초`, s.score); if (s.left <= 0) this.pick(-1); }, 100);
    exr.timers.push(s.iv); exHud(`${EXQ_SEC}.0초`, s.score);
  },
  pick(i){
    const s = exr.st; if (!s || s.done || s.lock) return; s.lock = true; clearInterval(s.iv);
    const Q = s.list[s.i], ok = i >= 0 && Q.opts[i] === Q.a, ai = Q.opts.indexOf(Q.a);
    exBody().querySelectorAll("[data-qz]").forEach((b, j) => { b.disabled = true; if (j === ai) b.classList.add("ok"); else if (j === i) b.classList.add("bad"); });
    if (ok){ const pts = 100 + Math.floor(s.left) * 2; s.score += pts; s.correct++; }
    else s.wrong.push(Q);
    const fb = document.getElementById("qz-fb"); if (fb){ fb.textContent = ok ? "✔ 정답!" : i < 0 ? `⏰ 시간 초과 · 정답: ${Q.a}` : `✖ 정답: ${Q.a}`; fb.className = "elfb " + (ok ? "ok" : "bad"); }
    exHud("", s.score);
    exr.timers.push(setTimeout(() => { if (!s.done) this.next(); }, ok ? 800 : 1600));
  },
  end(){
    const s = exr.st; s.done = true; clearInterval(s.iv);
    const r = examFinish("thu", s.score, { correct:s.correct }, exr.preview);
    examResult(r, `<div class="exdet"><span>✔ 맞힌 문제 ${s.correct} / ${s.list.length}</span></div>
      ${s.wrong.length ? `<div class="qzwrong"><div class="label" style="font-size:11px">틀린 문제 다시 보기</div>${s.wrong.map(q => `<div>· ${esc(q.q)} <b>→ ${esc(q.a)}</b></div>`).join("")}</div>` : ""}`);
  },
};

/* ---------- 금: 비밀 조합 추리 ---------- */
const MM_MATS = [
  { k:"moss",  nm:"달빛 이끼", ic:"🌿" }, { k:"water", nm:"맑은 샘물", ic:"💧" }, { k:"dust", nm:"별가루", ic:"✨" },
  { k:"nectar",nm:"꽃꿀",     ic:"🍯" }, { k:"wheat", nm:"별빛 밀", ic:"🌾" },  { k:"berry", nm:"달빛 베리", ic:"🫐" },
];
const MM_ROUNDS = [{ dup:false, sec:180, mul:1 }, { dup:true, sec:180, mul:1 }, { dup:true, sec:240, mul:1.5, spoil:true }];
const MM_TRIES = 8;
function mmFeedback(secret, guess, spoil){
  let gold = 0, silver = 0; const cs = {}, cg = {};
  for (let i = 0; i < 4; i++){
    if (guess[i] === secret[i]){ if (spoil != null && guess[i] === spoil) silver++; else gold++; }
    else { cs[secret[i]] = (cs[secret[i]] || 0) + 1; cg[guess[i]] = (cg[guess[i]] || 0) + 1; }
  }
  for (const k in cg) silver += Math.min(cg[k], cs[k] || 0);
  return { gold, silver };
}
EXAM_GAMES.fri = {
  intro(){
    exIntro(`<h3>⚗️ 비밀 조합 추리</h3><p>시험관이 재료 네 칸의 비밀 조합을 정해 뒀어요. 조합을 넣고 「반응 확인」을 누르면 플라스크가 거품으로 알려 줘요.</p>
      <div class="wdlegend"><div><span class="mmb g">●</span> <b>금빛 거품</b> · 재료도 자리도 맞아요</div><div><span class="mmb s">●</span> <b>은빛 거품</b> · 들어가는 재료지만 자리가 틀려요</div></div>
      <ul class="exul"><li>1판: 같은 재료가 두 번 들어가지 않아요 (3분)</li><li>2판: 같은 재료가 두 번 들어갈 수 있어요 (3분)</li><li>3판: 중복 가능 + <b>변질 재료</b> 하나 — 그 재료는 맞는 자리여도 은빛으로 보여요 (4분, 점수 ×1.5)</li>
      <li>한 판에 ${MM_TRIES}번까지 · 맞히면 100점 + 남은 확인 × 40점 + 남은 시간 2초당 1점</li></ul>
      <p class="muted" style="font-size:12.5px">재료를 실제로 쓰지는 않아요.</p>`, "시험 시작", () => this.start());
  },
  start(){ exr.st = { r:-1, score:0, solved:0, done:false, rounds:[] }; this.round(); },
  round(){
    const s = exr.st; s.r++; clearInterval(s.iv);
    if (s.r >= MM_ROUNDS.length){ this.end(); return; }
    const R = MM_ROUNDS[s.r], ks = MM_MATS.map(m => m.k);
    const secret = R.dup ? Array.from({ length:4 }, () => ks[Math.floor(Math.random() * 6)]) : exShuffle(ks).slice(0, 4);
    s.cur = { R, secret, spoil:R.spoil ? ks[Math.floor(Math.random() * 6)] : null, guess:[], notes:[], left:R.sec, over:false };
    this.draw();
    s.iv = setInterval(() => { const c = s.cur; if (s.done || c.over) return; c.left = Math.max(0, c.left - .1); this.hud(); if (c.left <= 0) this.fail("시간이 다 됐어요"); }, 100); exr.timers.push(s.iv);
  },
  hud(){ const s = exr.st, c = s.cur; const m = Math.floor(c.left / 60), sec = Math.floor(c.left % 60); exHud(`${s.r + 1}/3판 · ${m}:${String(sec).padStart(2, "0")}`, s.score); },
  draw(){
    const s = exr.st, c = s.cur, R = c.R, mat = k => MM_MATS.find(m => m.k === k);
    exBody().innerHTML = `<div class="mmwrap">
      <div class="muted" style="font-size:12.5px">${s.r + 1}판 · ${R.dup ? "같은 재료 중복 가능" : "같은 재료 중복 없음"}${R.spoil ? " · ⚠ 변질 재료가 하나 섞여 있어요" : ""} · 남은 확인 <b>${MM_TRIES - c.notes.length}</b>번</div>
      <div class="mmslots">${[0, 1, 2, 3].map(i => { const k = c.guess[i]; return `<button class="mmslot${k ? " on" : ""}" data-mms="${i}" aria-label="${i + 1}번 칸${k ? " · " + mat(k).nm : " · 비어 있음"}">${k ? `<span class="ic">${mat(k).ic}</span><small>${mat(k).nm}</small>` : `<small>${i + 1}</small>`}</button>`; }).join("")}</div>
      <div class="mmpal">${MM_MATS.map(m => `<button class="mmmat" data-mmm="${m.k}" ${(!R.dup && c.guess.includes(m.k)) || c.guess.length >= 4 ? "disabled" : ""}><span class="ic">${m.ic}</span><small>${m.nm}</small></button>`).join("")}</div>
      <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" data-mmx="clear" ${c.guess.length ? "" : "disabled"}>비우기</button><button class="btn primary" data-mmx="check" ${c.guess.length === 4 ? "" : "disabled"} style="min-width:140px">⚗️ 반응 확인</button></div>
      <div id="mm-fb" class="elfb">&nbsp;</div>
      <div class="mmnotes"><div class="label" style="font-size:11px">실험 노트</div>${c.notes.length ? c.notes.map((n, i) => `<div class="mmnote"><span class="muted num">${i + 1}</span><span>${n.g.map(k => mat(k).ic).join(" ")}</span><span class="mmbub">${"<span class=\"mmb g\">●</span>".repeat(n.gold)}${"<span class=\"mmb s\">●</span>".repeat(n.silver)}${n.gold + n.silver ? "" : "<span class=\"muted\">반응 없음</span>"}</span><span class="muted" style="font-size:12px">맞음 ${n.gold} · 자리 틀림 ${n.silver}</span></div>`).join("") : `<div class="muted" style="font-size:12.5px">아직 확인한 조합이 없어요.</div>`}</div></div>`;
    const B = exBody();
    B.querySelectorAll("[data-mmm]").forEach(b => b.addEventListener("click", () => { if (c.over || c.guess.length >= 4) return; if (!R.dup && c.guess.includes(b.dataset.mmm)) return; c.guess.push(b.dataset.mmm); this.draw(); }));
    B.querySelectorAll("[data-mms]").forEach(b => b.addEventListener("click", () => { if (c.over) return; const i = +b.dataset.mms; if (c.guess[i]){ c.guess.splice(i, 1); this.draw(); } }));
    B.querySelector("[data-mmx=clear]").addEventListener("click", () => { if (c.over) return; c.guess = []; this.draw(); });
    B.querySelector("[data-mmx=check]").addEventListener("click", () => this.check());
    this.hud();
  },
  check(){
    const s = exr.st, c = s.cur; if (c.over || c.guess.length !== 4) return;
    const g = c.guess.slice(), fb = mmFeedback(c.secret, g, c.spoil);
    c.notes.push({ g, ...fb }); c.guess = [];
    if (g.every((k, i) => k === c.secret[i])){
      c.over = true; clearInterval(s.iv);
      const pts = Math.round((100 + (MM_TRIES - c.notes.length) * 40 + Math.floor(c.left / 2)) * c.R.mul);
      s.score += pts; s.solved++; s.rounds.push({ ok:true, n:c.notes.length, pts });
      this.draw(); const f = document.getElementById("mm-fb"); if (f){ f.textContent = `🎉 비밀 조합을 맞혔어요! +${pts}${c.spoil ? ` · 변질 재료는 ${MM_MATS.find(m => m.k === c.spoil).nm}였어요` : ""}`; f.className = "elfb ok"; }
      exr.timers.push(setTimeout(() => { if (!s.done) this.round(); }, 1800)); return;
    }
    if (c.notes.length >= MM_TRIES){ this.fail("확인 기회를 다 썼어요"); return; }
    this.draw();
  },
  fail(why){
    const s = exr.st, c = s.cur; if (c.over) return; c.over = true; clearInterval(s.iv); s.rounds.push({ ok:false, n:c.notes.length, pts:0 });
    this.draw(); const mat = k => MM_MATS.find(m => m.k === k), f = document.getElementById("mm-fb");
    if (f){ f.innerHTML = `✖ ${why} · 정답: ${c.secret.map(k => mat(k).ic + " " + mat(k).nm).join(" · ")}${c.spoil ? ` (변질 재료: ${mat(c.spoil).nm})` : ""}`; f.className = "elfb bad"; }
    exr.timers.push(setTimeout(() => { if (!s.done) this.round(); }, 3000));
  },
  end(){
    const s = exr.st; s.done = true; clearInterval(s.iv);
    const r = examFinish("fri", s.score, { solved:s.solved }, exr.preview);
    examResult(r, `<div class="exdet">${s.rounds.map((x, i) => `<span>${i + 1}판 ${x.ok ? `✔ ${x.n}번 만에 +${x.pts}` : "✖ 실패"}</span>`).join("")}</div>`);
  },
};

/* ---------- 토: 사역마 돌봄 실기 ---------- */
const CARE_SEC = 60, CARE_CD = 1.5;
const CARE_ST = [
  { k:"hun", nm:"배고픔", act:"feed",  an:"먹이 주기", ic:"🍖", cue:"배를 문지르며 밥그릇을 쳐다봐요", base:1.7 },
  { k:"joy", nm:"기분",   act:"play",  an:"놀아 주기", ic:"🧶", cue:"꼬리를 축 늘어뜨리고 구석으로 가요", base:1.5 },
  { k:"slp", nm:"졸림",   act:"sleep", an:"재우기",   ic:"🌙", cue:"하품을 하며 눈을 비벼요", base:1.3 },
  { k:"cln", nm:"깨끗함", act:"wash",  an:"씻기기",   ic:"🫧", cue:"몸에 흙과 먼지가 묻어 있어요", base:1.2 },
];
// dec: 상태별 줄어드는 속도 배율 · eff: 돌봄 효과 배율 · 그 밖의 특별 규칙은 care.act()에서
const CARE_PETS = {
  cat:     { dec:{ slp:1.5 }, tip:["졸림이 빨리 줄어요", "씻기기를 싫어해요 (씻기면 기분 −10)"] },
  owl:     { dec:{ hun:.6 }, eff:{ sleep:.5 }, tip:["밤새 깨어 있는 새라 재우기 효과가 절반이에요", "배고픔이 천천히 줄어요"] },
  squirrel:{ dec:{ hun:1.5 }, eff:{ play:2 }, tip:["반짝이는 걸 좋아해서 놀아 주기 효과가 2배예요", "배고픔이 빨리 줄어요"] },
  lizard:  { dec:{ cln:.6 }, tip:["씻기기를 싫어해요 (씻기면 기분 −15)", "깨끗함이 천천히 줄어요"] },
  jelly:   { eff:{ wash:2 }, tip:["물을 좋아해서 씻기기 효과가 2배예요", "놀아 주면 졸림도 10 줄어요"] },
  griffon: { dec:{ joy:1.5 }, eff:{ play:1.5 }, tip:["활발해서 기분이 빨리 줄어요", "놀아 주기 효과가 1.5배예요"] },
  fox:     { dec:{ cln:.6 }, tip:["예민해서 틀린 돌봄의 감점이 2배예요", "깨끗함이 천천히 줄어요"] },
  dragon:  { dec:{ hun:1.4, joy:1.4, slp:1.4, cln:1.4 }, mul:1.3, tip:["네 상태가 모두 빨리 줄어요", "최종 점수 ×1.3 · 행운의 시험!"] },
};
function carePickPet(){ if (Math.random() < .05) return "dragon"; const L = ["cat","owl","squirrel","lizard","jelly","griffon","fox"]; return L[Math.floor(Math.random() * L.length)]; }
EXAM_GAMES.sat = {
  intro(){
    const sp = carePickPet(); exr.opt.sp = sp; const P = PET_SP[sp], C = CARE_PETS[sp], mine = activePet();
    exIntro(`<h3>🐾 사역마 돌봄 실기</h3><p>오늘 돌볼 아기 사역마는 <b>${P.icon} ${P.name}</b>예요. ${CARE_SEC}초 동안 행동을 보고 알맞게 돌봐 주세요.</p>
      <div class="carenote"><div class="label" style="font-size:11px">📋 사역마 안내 쪽지</div>${C.tip.map(t => `<div>· ${t}</div>`).join("")}</div>
      <div class="wdlegend">${CARE_ST.map(x => `<div>${x.ic} <b>${x.an}</b> · 「${x.cue}」일 때</div>`).join("")}</div>
      <ul class="exul"><li>상태 막대는 보이지 않아요. 행동과 말풍선을 보고 판단해요.</li><li>괜찮은 상태에 돌봄을 하면 기분 −10, 신뢰가 0으로 돌아가요. 배부를 때 먹이를 주면 3초 동안 돌봄이 안 먹혀요.</li>
      <li>매초 「네 상태 평균 ÷ 10」 + 신뢰 단계만큼 점수 · 끝날 때 모두 60 이상이면 +100</li></ul>
      ${mine ? `<p class="muted" style="font-size:12.5px">${PET_SP[mine.sp] ? PET_SP[mine.sp].icon : "🐾"} ${esc(mine.name || "내 사역마")}가 옆에서 구경해요. 끝나면 등급에 따라 성장 경험치를 받아요.</p>` : ""}`, "돌봄 시작", () => this.start());
  },
  start(){
    const sp = exr.opt.sp, P = PET_SP[sp];
    exr.st = { sp, v:{ hun:70, joy:70, slp:70, cln:70 }, t:0, score:0, trust:0, cd:0, full:0, hist:[], done:false, wrong:0, good:0, last:performance.now(), acc:0 };
    exBody().innerHTML = `<div class="carewrap"><div class="carestage"><div class="carepet" id="cr-pet">${P.icon}</div><div class="carebub" id="cr-bub">기분 좋게 놀고 있어요</div></div>
      <div class="row" style="justify-content:center;gap:6px;align-items:center;font-size:13px"><span>신뢰</span><span id="cr-tr" class="caretr"></span></div>
      <div class="carebtns">${CARE_ST.map(x => `<button class="carebtn" data-care="${x.act}"><span class="ic">${x.ic}</span><b>${x.an}</b></button>`).join("")}</div>
      <div class="exbar"><i id="cr-cd" style="width:0%"></i></div><div id="cr-fb" class="elfb">&nbsp;</div></div>`;
    exBody().querySelectorAll("[data-care]").forEach(b => b.addEventListener("click", () => this.act(b.dataset.care)));
    const loop = now => { const s = exr.st; if (!s || s.done || !exr.on) return; const dt = Math.min(.1, (now - s.last) / 1000); s.last = now; this.step(dt); if (!s.done) exr.raf = requestAnimationFrame(loop); };
    exr.raf = requestAnimationFrame(loop); this.view();
  },
  step(dt){
    const s = exr.st, C = CARE_PETS[s.sp];
    s.t += dt; s.cd = Math.max(0, s.cd - dt); s.full = Math.max(0, s.full - dt);
    for (const x of CARE_ST){ const d = x.base * ((C.dec || {})[x.k] || 1) * (1 - .1 * s.trust) * (.8 + Math.random() * .4); s.v[x.k] = Math.max(0, s.v[x.k] - d * dt); }
    s.acc += dt;
    while (s.acc >= 1){ s.acc -= 1; const avg = CARE_ST.reduce((a, x) => a + s.v[x.k], 0) / 4; s.score += avg / 10 + s.trust; s.hist.push({ ...s.v }); }
    const cd = document.getElementById("cr-cd"); if (cd) cd.style.width = (s.full > 0 ? 100 : s.cd / CARE_CD * 100) + "%";
    if (Math.floor(s.t * 4) !== s.vt){ s.vt = Math.floor(s.t * 4); this.view(); }
    exHud(`${Math.max(0, CARE_SEC - s.t).toFixed(1)}초`, s.score);
    if (s.t >= CARE_SEC) this.end();
  },
  view(){
    const s = exr.st, low = CARE_ST.filter(x => s.v[x.k] < 45).sort((a, b) => s.v[a.k] - s.v[b.k]).slice(0, 2);
    const bub = document.getElementById("cr-bub"), pet = document.getElementById("cr-pet"), tr = document.getElementById("cr-tr");
    if (bub) bub.innerHTML = s.full > 0 ? "😵 너무 배불러요…" : low.length ? low.map(x => `${s.v[x.k] < 25 ? "‼ " : ""}${x.cue}`).join("<br>") : "😊 기분 좋게 놀고 있어요";
    if (pet) pet.className = "carepet" + (low.length && s.v[low[0].k] < 25 ? " sad" : low.length ? " meh" : " happy");
    if (tr) tr.textContent = "♥".repeat(s.trust) + "♡".repeat(5 - s.trust);
  },
  act(a){
    const s = exr.st; if (!s || s.done || s.cd > 0 || s.full > 0) return;
    const x = CARE_ST.find(y => y.act === a), C = CARE_PETS[s.sp], fbEl = document.getElementById("cr-fb");
    const fb = (m, ok) => { if (fbEl){ fbEl.textContent = m; fbEl.className = "elfb " + (ok ? "ok" : "bad"); } };
    s.cd = CARE_CD;
    if (s.v[x.k] >= 70){
      const pen = 10 * (s.sp === "fox" ? 2 : 1); s.v.joy = Math.max(0, s.v.joy - pen); s.trust = 0; s.wrong++;
      if (a === "feed"){ s.full = 3; fb(`😵 너무 배불러요 · 3초 동안 돌봄이 안 먹혀요 · 기분 −${pen}`, false); } else fb(`🙅 지금은 필요 없어요 · 기분 −${pen}`, false);
      this.view(); return;
    }
    s.v[x.k] = Math.min(100, s.v[x.k] + 30 * ((C.eff || {})[a] || 1)); s.good++; s.trust = Math.min(5, s.trust + 1);
    let extra = "";
    if (a === "wash" && s.sp === "cat"){ s.v.joy = Math.max(0, s.v.joy - 10); extra = " · 고양이가 씻기를 싫어해요 (기분 −10)"; }
    if (a === "wash" && s.sp === "lizard"){ s.v.joy = Math.max(0, s.v.joy - 15); extra = " · 도마뱀이 불을 뱉었어요 (기분 −15)"; }
    if (a === "play" && s.sp === "jelly"){ s.v.slp = Math.max(0, s.v.slp - 10); extra = " · 신나서 졸음이 달아났어요 (졸림 −10)"; }
    fb(`${x.ic} ${x.an}! ${x.nm} 좋아졌어요${extra}`, true); this.view();
  },
  end(){
    const s = exr.st; if (s.done) return; s.done = true; cancelAnimationFrame(exr.raf);
    const C = CARE_PETS[s.sp], all60 = CARE_ST.every(x => s.v[x.k] >= 60), score = Math.round((s.score + (all60 ? 100 : 0)) * (C.mul || 1));
    const r = examFinish("sat", score, { sp:s.sp, good:s.good, wrong:s.wrong }, exr.preview);
    let petLine = "";
    if (!exr.preview){ const pt = activePet(); if (pt && pt.lv < PET_MAX_LV){ const g = 20 + 10 * EXAM_GRADES.indexOf(r.grade); pt.exp += g; while (pt.lv < PET_MAX_LV && pt.exp >= petNeed(pt.lv)){ pt.exp -= petNeed(pt.lv); pt.lv++; } if (pt.lv >= PET_MAX_LV) pt.exp = 0; save(); petLine = `<span>🐾 ${esc(pt.name || "내 사역마")} 성장 +${g}</span>`; } }
    // 60초 동안의 상태 그래프
    const W = 300, H = 90, cols = { hun:"var(--pyra)", joy:"var(--brass)", slp:"var(--luna)", cln:"var(--undine)" }, n = Math.max(1, s.hist.length - 1);
    const lines = CARE_ST.map(x => `<polyline fill="none" stroke="${cols[x.k]}" stroke-width="2" points="${s.hist.map((h, i) => `${(i / n * W).toFixed(1)},${(H - h[x.k] / 100 * H).toFixed(1)}`).join(" ")}"/>`).join("");
    examResult(r, `<div class="exdet"><span>${PET_SP[s.sp].icon} ${PET_SP[s.sp].name}</span><span>✔ 맞는 돌봄 ${s.good}번</span><span>✖ 틀린 돌봄 ${s.wrong}번</span>${all60 ? "<span>🌟 모두 60 이상 +100</span>" : ""}${C.mul ? "<span>🐉 ×1.3</span>" : ""}${petLine}</div>
      <svg viewBox="0 0 ${W} ${H}" class="caregraph" role="img" aria-label="60초 동안 네 상태의 변화"><line x1="0" x2="${W}" y1="${H * .4}" y2="${H * .4}" stroke="var(--ink-3)" stroke-dasharray="3 3"/>${lines}</svg>
      <div class="row" style="gap:10px;justify-content:center;font-size:11.5px;flex-wrap:wrap">${CARE_ST.map(x => `<span><span style="color:${cols[x.k]}">━</span> ${x.nm}</span>`).join("")}</div>`);
  },
};

/* ---------- 탭 화면 ---------- */
function examBadge(){ if (!me || !examActive()) return 0; const k = examToday(); if (k === "sun") return examRankClaim() ? 1 : 0; return k && examTriesLeft(k) > 0 && !(examMe().b[k] > 0) ? 1 : 0; }
function examRankClaim(){
  if (examToday() !== "sun" || examMe().rk) return null;
  const L = exb.boards.total; if (!L) return null; const rank = L.findIndex(x => x.id === online.uid) + 1, rw = rank ? EXAM_RANK_RW(rank) : null;
  return rw ? { rank, rw } : null;
}
function examClaimRank(){
  const c = examRankClaim(); if (!c) return;
  examMe().rk = c.rank; giveRw(c.rw); bump("examRank" + (c.rank === 1 ? "1" : c.rank <= 3 ? "3" : "10"));
  pushLog(`신학기 테스트 주간 ${c.rank}위 보상`); save(); render(); toast(`🏅 신학기 테스트 주간 ${c.rank}위 보상: ${rwText(c.rw)}`);
}
let examSel = null, examPvDay = null;
function examBoardHtml(k, title){
  const L = exb.boards[k]; if (!L) return `<div class="muted" style="font-size:12.5px">${online.db ? "순위를 불러오는 중…" : "순위표는 학원 서버에 연결해야 볼 수 있어요."}</div>`;
  if (!L.length) return `<div class="muted" style="font-size:12.5px">아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요!</div>`;
  const mi = L.findIndex(x => x.id === online.uid), rows = L.slice(0, 10).map((x, i) => ({ x, i }));
  if (mi >= 10) rows.push({ x:L[mi], i:mi });
  return `<div class="exboard">${rows.map(({ x, i }) => `<div class="rk${x.id === online.uid ? " me" : ""}"><span><b class="num">${i + 1}</b> · ${esc(x.name || "학생")} <span class="muted" style="font-size:11.5px">${HOUSES[x.house] ? HOUSES[x.house].name : ""}</span></span><b class="num">${(x.n || 0).toLocaleString()}${k !== "total" && x.g ? ` <span class="exg g${x.g}">${x.g}</span>` : ""}</b></div>`).join("")}</div>`;
}
function examView(){
  const E = examMe(), today = examToday(), adm = isExamAdmin(), idx = examDayIdx();
  const sel = examSel && EXAM_SUBJ[examSel] ? examSel : (today || "mon"), S = EXAM_SUBJ[sel], selIdx = EXAM_DAYS.indexOf(sel);
  examSync(); examBoardLoad(sel === "sun" ? "total" : sel); examBoardLoad("total");
  const total = EXAM_DAYS.slice(0, 6).reduce((a, d) => a + (E.b[d] || 0), 0), allS = EXAM_DAYS.slice(0, 6).every(d => E.g[d] === "S");
  const status = d => { const i = EXAM_DAYS.indexOf(d); return idx < i ? "soon" : idx === i ? "now" : "past"; };
  const strip = EXAM_DAYS.map(d => { const st = status(d), Sd = EXAM_SUBJ[d]; return `<button class="exday ${st}${d === sel ? " sel" : ""}" data-exsel="${d}">
      <small>${Sd.date.replace(/^11월 /, "")}</small><span class="ic">${Sd.icon}</span><b>${Sd.name.replace(" 실기", "")}</b>
      <span class="exg${E.g[d] ? " g" + E.g[d] : ""}">${d === "sun" ? (allS ? "S" : "—") : E.g[d] || (st === "past" ? "미응시" : st === "now" ? "오늘" : "")}</span></button>`; }).join("");
  const claim = examRankClaim();
  let main;
  if (sel === "sun"){
    main = `<div class="panel stack"><div class="label">🏅 한 주 성적표</div>
      <table class="extable"><thead><tr><th>과목</th><th>최고 점수</th><th>등급</th></tr></thead><tbody>${EXAM_DAYS.slice(0, 6).map(d => `<tr><td>${EXAM_SUBJ[d].icon} ${EXAM_SUBJ[d].name}</td><td class="num">${E.b[d] ? E.b[d].toLocaleString() : "—"}</td><td>${E.g[d] ? `<span class="exg g${E.g[d]}">${E.g[d]}</span>` : "—"}</td></tr>`).join("")}
        <tr class="tot"><td>총점</td><td class="num">${total.toLocaleString()}</td><td>${allS ? `<span class="exg gS">전 과목 S</span>` : ""}</td></tr></tbody></table>
      ${today === "sun" ? (claim ? `<div class="notice" style="border-color:var(--brass)">🏆 주간 <b>${claim.rank}위</b>! 보상: ${rwText(claim.rw)} <button class="btn mini primary" data-examclaim="1">받기</button></div>` : E.rk ? `<div class="muted" style="font-size:12.5px">주간 ${E.rk}위 보상을 받았어요.</div>` : `<div class="muted" style="font-size:12.5px">주간 순위 1위·2~3위·4~10위에게 보상이 있어요.</div>`)
        : `<div class="muted" style="font-size:12.5px">29일(일)에 주간 순위가 확정되고 순위 보상을 받을 수 있어요.</div>`}</div>`;
  } else {
    const st = status(sel), left = examTriesLeft(sel), cut = sel === "thu" ? null : sel === "wed" ? examFlyCut() : S.cut;
    main = `<div class="panel stack"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
        <div><div class="label">${S.date}</div><h2 style="font-size:23px;margin-top:2px">${S.icon} ${S.name}</h2><div class="muted" style="font-size:13px">${S.sub}</div></div>
        <div style="text-align:right">${E.b[sel] ? `<div class="muted" style="font-size:12px">내 최고</div><div class="num" style="font-size:22px;color:var(--brass)">${E.b[sel].toLocaleString()}점 <span class="exg g${E.g[sel]}">${E.g[sel]}</span></div>` : ""}
          ${st === "now" ? `<div class="muted" style="font-size:12px">오늘 남은 응시 ${left} / ${EXAM_TRIES}번</div>` : ""}</div></div>
      <p style="margin:0;font-size:14px">${S.how}</p>
      <div class="muted" style="font-size:12.5px">등급: ${sel === "thu" ? "S 9개 이상 · A 7~8개 · B 5~6개 맞힘" : `S ${cut[2].toLocaleString()} · A ${cut[1].toLocaleString()} · B ${cut[0].toLocaleString()}점 이상`} · 첫 S 칭호 「${S.title}」 · 보상은 가장 좋은 등급 기준</div>
      ${st === "now" ? `<button class="btn primary" data-exstart="${sel}" ${left <= 0 || battle || pendingEvent ? "disabled" : ""} style="font-size:16px;padding:12px 0">${left <= 0 ? "오늘 응시 기회를 모두 썼어요" : E.t[sel] ? `다시 응시하기 (남은 ${left}번)` : "시험 보기"}</button>`
        : st === "soon" ? `<div class="notice">${S.date}에 열려요.</div>` : `<div class="muted" style="font-size:12.5px">시험이 끝났어요.</div>`}
      ${adm ? `<button class="btn" data-expv="${sel}">🔧 운영자 미리보기 (기록·보상 없음)</button>` : ""}</div>`;
  }
  return `<section class="stack">
    <div class="panel exbanner"><div><div class="label">이벤트 · 11월 23일(월) ~ 29일(일)</div><h2 style="font-size:24px;margin-top:2px">📝 두근두근 신학기 테스트</h2>
      <p class="muted" style="margin:4px 0 0;font-size:13px">요일마다 다른 시험이 열려요. 시험마다 하루 ${EXAM_TRIES}번까지, 가장 좋은 점수가 남아요. 능력치·레벨과 상관없이 실력으로 겨뤄요.</p></div>
      <div style="text-align:right"><div class="muted" style="font-size:12px">내 총점</div><div class="num" style="font-size:22px;color:var(--brass)">${total.toLocaleString()}</div></div></div>
    ${!examActive() && adm ? `<div class="notice">🔧 운영자에게만 보이는 화면이에요. 학생들에게는 11월 23일 0시(한국 시간)부터 이 탭이 열려요.</div>` : ""}
    <div class="exstrip">${strip}</div>
    ${main}
    <div class="panel stack"><div class="label">${sel === "sun" ? "주간 총점 순위" : `${S.name} 순위`}</div>${examBoardHtml(sel === "sun" ? "total" : sel)}</div>
    ${sel !== "sun" ? `<div class="panel stack"><div class="label">주간 총점 순위</div>${examBoardHtml("total")}</div>` : ""}
  </section>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-exsel],[data-exstart],[data-expv],[data-examclaim]"); if (!b || b.disabled || !me) return;
  if (b.dataset.exsel){ examSel = b.dataset.exsel; render(); }
  else if (b.dataset.exstart) examStart(b.dataset.exstart, false);
  else if (b.dataset.expv) examStart(b.dataset.expv, true);
  else if (b.dataset.examclaim) examClaimRank();
});
