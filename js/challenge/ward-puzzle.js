/* ============ 🔮 결계 퍼즐: 흐트러진 결계를 복구하라 ============
   - 판에 원소 문양을 채운다. 같은 가로줄·세로줄에는 같은 문양이 한 번씩만.
   - 결계 규칙: 상극(불–물 · 바람–땅 · 빛–어둠은 가로세로로 붙을 수 없음),
     금빛 점(두 칸의 마력 차이가 1), 부등호(벌어진 쪽의 마력이 더 셈), 봉인 구역(6×6: 2×3 구역 안에도 한 번씩)
   - 오늘의 결계: 학생마다 다른 판 (UID + 한국 날짜가 씨앗). 요일마다 어려워진다.
     월·화 4×4 고요한 결계 / 수·목 4×4 얽힌 결계 / 금 6×6 봉인 결계 / 토·일 6×6 주말 대결계
   - 답이 하나뿐인 판만 낸다 (만든 뒤 풀어서 확인). 틀린 칸은 따로 알려 주지 않는다.
   - 보상: 매일 처음 풀면 평일 금화 150 + 재료, 주말 금화 300 + 재료. 연속 복구 칭호.
   - 순위: 연속 복구 일수 · 이번 주 복구 수 (wards/{uid})
   - 연습 결계 · 튜토리얼 5판: 보상 없이 */
const WARD_EL = [   // p = 마력 (부등호·금빛 점에 쓴다)
  { n:"불",   ic:"🔥", p:4 }, { n:"물", ic:"💧", p:2 }, { n:"바람", ic:"🌪️", p:3 },
  { n:"땅",   ic:"🪨", p:1 }, { n:"빛", ic:"✨", p:6 }, { n:"어둠", ic:"🌑", p:5 },
];
const WARD_FOE = [[0, 1], [2, 3], [4, 5]];
const wardFoe = (a, b) => WARD_FOE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
const wardPw = v => WARD_EL[v].p;
// 판 종류: n 크기 · foe 상극 · dot 금빛 점 · arrow 부등호 · box 봉인 구역 · extra 다 지운 뒤 다시 보여 줄 칸 수
const WARD_LV = {
  easy:  { name:"고요한 결계", n:4, foe:true, extra:2 },
  mid:   { name:"얽힌 결계",   n:4, foe:true, dot:true, arrow:true, pDot:.35, pArr:.16, extra:3 },
  hard:  { name:"봉인 결계",   n:6, foe:true, box:true, extra:3 },
  grand: { name:"주말 대결계", n:6, foe:true, dot:true, arrow:true, box:true, pDot:.3, pArr:.14, extra:4 },
};
const WARD_TUT = [
  { name:"① 줄마다 하나씩", n:4, extra:4, seed:11, text:"가로줄과 세로줄마다 네 원소가 한 번씩 들어가요. 빈칸을 누르고 아래 문양을 골라 새겨 보세요." },
  { name:"② 상극",          n:4, foe:true, extra:3, seed:22, text:"불–물, 바람–땅은 서로 부딪혀요. 가로나 세로로 바로 붙어 있을 수 없어요." },
  { name:"③ 금빛 점",       n:4, foe:true, dot:true, extra:2, seed:33, text:"금빛 점 ● 으로 이어진 두 칸은 마력 차이가 꼭 1이에요. 마력: 🪨땅 1 · 💧물 2 · 🌪️바람 3 · 🔥불 4" },
  { name:"④ 부등호",        n:4, foe:true, arrow:true, extra:2, seed:44, text:"부등호 > 의 벌어진 쪽 칸이 마력이 더 세요. 예: 🔥 > 💧" },
  { name:"⑤ 봉인 구역",     n:6, box:true, extra:6, seed:55, text:"6×6 판에는 ✨빛(마력 6)과 🌑어둠(마력 5)이 더해져요. 색이 다른 2×3 구역 안에도 여섯 원소가 한 번씩 들어가요." },
];
const WARD_RW = { day:{ gold:150, mat:2 }, weekend:{ gold:300, mat:4 } };
const WARD_HINTS = 3, WARD_HINT_SEC = 30;
const ward = { mode:"day", sel:null, memo:false, undo:[], pr:null, msg:"", rk:"streak", top:null, topAt:0, topBusy:false };

function wardRng(seed){ let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function wardHash(str){ let h = 2166136261; for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const wardBox = (n, i) => n === 6 ? Math.floor(Math.floor(i / 6) / 2) * 2 + Math.floor((i % 6) / 3) : 0;
// 금빛 점·부등호는 [a, b, a, b, …] 한 줄로 저장한다 (Firestore는 배열 안의 배열을 저장하지 못해서, 겹친 배열이면 학생 저장 전체가 실패한다)
function wardPairs(L){ if (!Array.isArray(L)) return []; if (Array.isArray(L[0])) return L; const o = []; for (let i = 0; i + 1 < L.length; i += 2) o.push([L[i], L[i + 1]]); return o; }
function wardNb(n, i){ const r = Math.floor(i / n), c = i % n, o = []; if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); return o; }

// 풀이기: 답 개수를 limit까지 센다 (가장 후보가 적은 칸부터)
function wardSolve(P, grid, limit, rnd){
  const n = P.n, N = n * n, g = grid.slice(), E = {};
  for (const [a, b] of wardPairs(P.dots)){ (E[a] = E[a] || []).push({ o:b, t:"dot" }); (E[b] = E[b] || []).push({ o:a, t:"dot" }); }
  for (const [a, b] of wardPairs(P.arrows)){ (E[a] = E[a] || []).push({ o:b, t:"gt" }); (E[b] = E[b] || []).push({ o:a, t:"lt" }); }   // a가 더 세다
  const ok = (i, v) => {
    const r = Math.floor(i / n), c = i % n;
    for (let k = 0; k < n; k++){ if (g[r * n + k] === v || g[k * n + c] === v) return false; }
    if (P.box){ const b = wardBox(n, i); for (let j = 0; j < N; j++) if (g[j] === v && wardBox(n, j) === b) return false; }
    if (P.foe) for (const o of wardNb(n, i)) if (g[o] >= 0 && wardFoe(v, g[o])) return false;
    for (const e of E[i] || []){ const w = g[e.o]; if (w < 0) continue; const d = wardPw(v) - wardPw(w);
      if ((e.t === "dot" && Math.abs(d) !== 1) || (e.t === "gt" && d <= 0) || (e.t === "lt" && d >= 0)) return false; }
    return true;
  };
  let count = 0, first = null;
  const rec = () => {
    if (count >= limit) return;
    let best = -1, bc = null;
    for (let i = 0; i < N; i++){ if (g[i] >= 0) continue; const cs = []; for (let v = 0; v < n; v++) if (ok(i, v)) cs.push(v);
      if (!cs.length) return; if (best < 0 || cs.length < bc.length){ best = i; bc = cs; if (cs.length === 1) break; } }
    if (best < 0){ count++; if (!first) first = g.slice(); return; }
    if (rnd) for (let k = bc.length - 1; k > 0; k--){ const j = Math.floor(rnd() * (k + 1)); [bc[k], bc[j]] = [bc[j], bc[k]]; }
    for (const v of bc){ g[best] = v; rec(); g[best] = -1; if (count >= limit) return; }
  };
  rec(); return { count, first };
}
// 판 만들기: 무작위 완성판 → 표시(점·부등호) → 답이 하나로 남는 데까지 칸 지우기 → extra칸 다시 보여 주기
function wardMake(seed, L){
  const r = wardRng(seed), n = L.n, N = n * n, P = { n, foe:!!L.foe, box:!!L.box, dots:[], arrows:[] };
  const sol = wardSolve(P, new Array(N).fill(-1), 1, r).first;
  for (let i = 0; i < N; i++) for (const j of [i + 1, i + n]){ if (j >= N || (j === i + 1 && (i + 1) % n === 0)) continue;
    const d = wardPw(sol[i]) - wardPw(sol[j]);
    if (L.dot && Math.abs(d) === 1 && r() < (L.pDot || .5)) P.dots.push(i, j);
    else if (L.arrow && r() < (L.pArr || .26)) P.arrows.push(...(d > 0 ? [i, j] : [j, i])); }
  const giv = new Array(N).fill(1), order = [...Array(N).keys()];
  for (let k = N - 1; k > 0; k--){ const j = Math.floor(r() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  for (const i of order){ giv[i] = 0; const g = sol.map((v, k) => giv[k] ? v : -1); if (wardSolve(P, g, 2).count !== 1) giv[i] = 1; }
  const hidden = order.filter(i => !giv[i]); for (let k = 0; k < (L.extra || 0) && k < hidden.length - 1; k++) giv[hidden[k]] = 1;
  return { ...P, sol, giv };
}
const wardLvOf = d => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w === 1 || w === 2 ? "easy" : w === 3 || w === 4 ? "mid" : w === 5 ? "hard" : "grand"; };
const wardYesterday = d => new Date(Date.parse(d + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);

// 예전에 겹친 배열로 만들어 둔 판을 한 줄로 편다 (저장하기 직전에도 부른다)
function wardFix(m){ const P = m && m.ward && m.ward.P; if (!P) return; for (const k of ["dots", "arrows"]) if (Array.isArray(P[k]) && P[k].some(Array.isArray)) P[k] = P[k].flat(); }
function myWard(){
  me.ward = me.ward && typeof me.ward === "object" ? me.ward : {};
  const W = me.ward, d = dkDay();
  if (W.d !== d){   // 오늘 판 만들기
    const lv = wardLvOf(d), P = wardMake(wardHash(`${online.uid || me.name}|${d}|ward`), WARD_LV[lv]);
    Object.assign(W, { d, lv, P, g:P.sol.map((v, i) => P.giv[i] ? v : -1), m:new Array(P.n * P.n).fill(0), el:0, hint:0, hinted:[], done:0 });
    ward.undo = []; ward.sel = null; ward.msg = "";
  }
  wardFix(me);
  W.best = W.best || {}; return W;
}
// 지금 화면에서 푸는 판 (오늘의 결계 또는 연습)
const wardCur = () => ward.mode === "pr" && ward.pr ? ward.pr : myWard();
const wardStreakNow = W => W.last === dkDay() || W.last === wardYesterday(dkDay()) ? W.streak || 0 : 0;

/* ---- 새기기 ---- */
function wardSet(v){
  const S = wardCur(), i = ward.sel; if (i == null || S.done || S.P.giv[i] || (S.hinted || []).includes(i)) return;
  if (ward.memo && v >= 0){ ward.undo.push({ i, g:S.g[i], m:S.m[i] }); S.m[i] ^= 1 << v; S.g[i] = -1; }
  else { if (S.g[i] === v) return; ward.undo.push({ i, g:S.g[i], m:S.m[i] }); S.g[i] = v; if (v >= 0) S.m[i] = 0; }
  if (ward.undo.length > 200) ward.undo.shift();
  ward.msg = ""; wardCheck(S); if (ward.mode === "day") save(); render();
}
function wardUndo(){ const S = wardCur(), u = ward.undo.pop(); if (!u || S.done) return; S.g[u.i] = u.g; S.m[u.i] = u.m; ward.sel = u.i; ward.msg = ""; if (ward.mode === "day") save(); render(); }
function wardHint(){
  const S = wardCur(); if (S.done) return; if ((S.hint || 0) >= WARD_HINTS){ toast("힌트를 모두 썼어요."); return; }
  const cand = S.g.map((v, i) => i).filter(i => !S.P.giv[i] && S.g[i] !== S.P.sol[i]); if (!cand.length) return;
  const i = ward.sel != null && cand.includes(ward.sel) ? ward.sel : cand[Math.floor(Math.random() * cand.length)];
  S.g[i] = S.P.sol[i]; S.m[i] = 0; S.hint = (S.hint || 0) + 1; S.hinted = (S.hinted || []).concat(i); S.el = (S.el || 0) + WARD_HINT_SEC; ward.sel = i; ward.undo = ward.undo.filter(u => u.i !== i);
  wardCheck(S); if (ward.mode === "day") save(); render();
}
// 다 채웠을 때만 맞았는지 본다 (어느 칸이 틀렸는지는 알려 주지 않는다)
function wardCheck(S){
  if (S.g.some(v => v < 0)) return;
  if (S.g.every((v, i) => v === S.P.sol[i])){ S.done = 1; if (ward.mode === "day") wardSolved(S); else ward.msg = `✨ 결계를 복구했어요! ${wardTime(S.el || Math.round((Date.now() - (S.start || Date.now())) / 1000))}`; }
  else ward.msg = "결계가 아직 흔들려요. 어딘가 규칙이 어긋나 있어요.";
}
const wardTime = s => `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, "0")}초`;
function wardSolved(W){
  const d = W.d, weekend = W.lv === "grand", rw = weekend ? WARD_RW.weekend : WARD_RW.day, mats = {}, keys = Object.keys(MATS);
  for (let k = 0; k < rw.mat; k++){ const m = keys[Math.floor(Math.random() * keys.length)]; mats[m] = (mats[m] || 0) + 1; }
  const R = { gold:rw.gold, mats }; giveRw(R);
  W.streak = W.last === wardYesterday(d) ? (W.streak || 0) + 1 : W.last === d ? W.streak || 1 : 1; W.last = d; W.bestStreak = Math.max(W.bestStreak || 0, W.streak);
  const wk = dshopWeek(); if (W.wk !== wk){ W.wk = wk; W.wn = 0; } W.wn++; W.total = (W.total || 0) + 1;
  if (weekend && !W.hint) W.clean = (W.clean || 0) + 1;
  const n = W.P.n; W.best[n] = W.best[n] ? Math.min(W.best[n], W.el) : W.el;
  ward.msg = `✨ ${WARD_LV[W.lv].name} 복구 완료! ${wardTime(W.el)}${W.hint ? ` (힌트 ${W.hint}번)` : ""} · ${rwText(R)} · 🔥 ${W.streak}일 연속`;
  pushLog(`결계 퍼즐: ${WARD_LV[W.lv].name} 복구 (${wardTime(W.el)})`); save(); wardPush(); toast(`🔮 결계 복구! ${rwText(R)}`);
}
// 순위용 문서
function wardPush(){
  if (!online.db || !online.uid) return; const W = myWard(), wk = dshopWeek();
  online.db.doc(`wards/${online.uid}`).set({ name:me.name, house:me.house, streak:W.streak || 0, last:W.last || "", wk, wn:W.wk === wk ? W.wn || 0 : 0, total:W.total || 0, at:Date.now() }).catch(e => console.warn("결계 순위:", e && e.code));
  ward.topAt = 0;
}
function wardTopLoad(force){
  if (!online.db || ward.topBusy || (!force && Date.now() - ward.topAt < 5 * 60000)) return;
  ward.topBusy = true; const col = online.db.collection("wards"), wk = dshopWeek(), d = dkDay(), y = wardYesterday(d);
  Promise.all([col.orderBy("streak", "desc").limit(30).get(), col.orderBy("wn", "desc").limit(30).get()])
    .then(([a, b]) => { ward.top = { streak:a.docs.map(x => ({ id:x.id, ...x.data() })).filter(r => (r.last === d || r.last === y) && r.streak > 0).slice(0, 20),
      week:b.docs.map(x => ({ id:x.id, ...x.data() })).filter(r => r.wk === wk && r.wn > 0).slice(0, 20) }; ward.topAt = Date.now(); if (tab === "ward") render(); })
    .catch(e => { console.warn("결계 순위:", e && e.code); ward.top = { streak:[], week:[] }; })
    .finally(() => { ward.topBusy = false; });
}

/* ---- 연습 ---- */
function wardPractice(key){
  const L = key.startsWith("t") ? WARD_TUT[+key.slice(1)] : WARD_LV[key]; if (!L) return;
  const P = wardMake(key.startsWith("t") ? L.seed : Math.floor(Math.random() * 1e9), L);
  ward.pr = { key, L, P, g:P.sol.map((v, i) => P.giv[i] ? v : -1), m:new Array(P.n * P.n).fill(0), hint:0, hinted:[], done:0, start:Date.now() };
  ward.mode = "pr"; ward.sel = null; ward.undo = []; ward.msg = ""; render(); scrollTo(0, 0);
}

/* ---- 화면 ---- */
function wardBoardHtml(S){
  const P = S.P, n = P.n, cols = [], cell = n === 6 ? 40 : 50;
  for (let c = 0; c < n; c++){ cols.push(`${cell}px`); if (c < n - 1) cols.push("14px"); }
  const mark = (a, b) => { const dot = wardPairs(P.dots).some(([x, y]) => (x === a && y === b) || (x === b && y === a)); if (dot) return `<i class="wdot" title="마력 차이 1">●</i>`;
    const ar = wardPairs(P.arrows).find(([x, y]) => (x === a && y === b) || (x === b && y === a)); if (!ar) return "";
    const horiz = b === a + 1, bigFirst = ar[0] === a; return `<i class="warr" title="벌어진 쪽 마력이 더 세요">${horiz ? (bigFirst ? "&gt;" : "&lt;") : (bigFirst ? "∨" : "∧")}</i>`; };
  let html = "";
  for (let r = 0; r < n; r++){
    for (let c = 0; c < n; c++){ const i = r * n + c, v = S.g[i], giv = P.giv[i], hin = (S.hinted || []).includes(i), shade = P.box && (Math.floor(r / 2) + Math.floor(c / 3)) % 2;
      const memo = v < 0 && S.m[i] ? `<span class="wmemo" style="grid-template-columns:repeat(${n === 6 ? 3 : 2},1fr)">${[...Array(n).keys()].map(k => `<b>${S.m[i] & (1 << k) ? WARD_EL[k].ic : ""}</b>`).join("")}</span>` : "";
      html += `<button class="wcell${giv ? " given" : ""}${hin ? " hinted" : ""}${shade ? " shade" : ""}${ward.sel === i ? " sel" : ""}" data-ward="cell" data-id="${i}" style="grid-row:${r * 2 + 1};grid-column:${c * 2 + 1}" aria-label="${r + 1}행 ${c + 1}열 ${v >= 0 ? WARD_EL[v].n : "빈칸"}">${v >= 0 ? `<span class="wel">${WARD_EL[v].ic}</span>` : memo}</button>`;
      if (c < n - 1) html += `<span class="wmark" style="grid-row:${r * 2 + 1};grid-column:${c * 2 + 2}">${mark(i, i + 1)}</span>`;
      if (r < n - 1) html += `<span class="wmark" style="grid-row:${r * 2 + 2};grid-column:${c * 2 + 1}">${mark(i, i + n)}</span>`; }
  }
  return `<div class="wboard" style="grid-template-columns:${cols.join(" ")};grid-template-rows:${cols.join(" ")}">${html}</div>`;
}
function wardRulesHtml(P){
  const n = P.n, els = [...Array(n).keys()].sort((a, b) => wardPw(a) - wardPw(b));
  const r = [`가로줄·세로줄마다 ${n}원소가 한 번씩`];
  if (P.foe) r.push(`상극은 가로세로로 붙을 수 없어요: ${WARD_FOE.filter(([a, b]) => a < n && b < n).map(([a, b]) => `${WARD_EL[a].ic}–${WARD_EL[b].ic}`).join(" · ")}`);
  if (wardPairs(P.dots).length) r.push(`<span class="wdot">●</span> 금빛 점으로 이어진 두 칸은 마력 차이가 1`);
  if (wardPairs(P.arrows).length) r.push(`<b>&gt;</b> 부등호의 벌어진 쪽 칸이 마력이 더 세요`);
  if (P.box) r.push(`색이 다른 2×3 구역 안에도 한 번씩`);
  return `<div class="wrules"><div class="muted" style="font-size:12px">마력 ${els.map(v => `${WARD_EL[v].ic}${wardPw(v)}`).join(" · ")}</div>${r.map(x => `<div>· ${x}</div>`).join("")}</div>`;
}
function wardView(){
  const W = myWard(), S = wardCur(), pr = ward.mode === "pr", n = S.P.n, d = W.d;
  if (!ward.top) wardTopLoad();
  const head = pr ? `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🧪 연습 결계 · ${esc(S.L.name)}</span><button class="btn mini" data-ward="back">오늘의 결계로</button></div>${S.L.text ? `<div class="notice" style="font-size:13px">${S.L.text}</div>` : ""}`
    : `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
        <div><div class="label">오늘의 결계 · ${d.slice(5).replace("-", "월 ")}일</div><h2 class="ctitle" style="margin:2px 0 0">🔮 ${WARD_LV[W.lv].name}</h2><div class="muted" style="font-size:12px">${n}×${n} · 학생마다 다른 결계예요</div></div>
        <div style="text-align:right"><div class="num" id="ward-time" style="font-size:18px;color:var(--brass)">${wardTime(W.el || 0)}</div><div class="muted" style="font-size:12px">🔥 ${wardStreakNow(W)}일 연속 · 이번 주 ${W.wk === dshopWeek() ? W.wn || 0 : 0}번</div></div></div>`;
  const pal = `<div class="wpal">${[...Array(n).keys()].map(v => `<button class="btn" data-ward="set" data-id="${v}" title="${WARD_EL[v].n} (마력 ${wardPw(v)})">${WARD_EL[v].ic}<span class="muted" style="font-size:11px"> ${WARD_EL[v].n}</span></button>`).join("")}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">
      <button class="btn mini${ward.memo ? " primary" : ""}" data-ward="memo">✏️ 메모 ${ward.memo ? "켜짐" : "꺼짐"}</button><button class="btn mini" data-ward="set" data-id="-1">지우기</button>
      <button class="btn mini" data-ward="undo" ${ward.undo.length ? "" : "disabled"}>↶ 되돌리기</button><button class="btn mini" data-ward="hint" ${S.done || (S.hint || 0) >= WARD_HINTS ? "disabled" : ""}>💡 힌트 ${WARD_HINTS - (S.hint || 0)}${pr ? "" : ` (+${WARD_HINT_SEC}초)`}</button></div>`;
  const board = `<div class="panel stack wardpanel">${head}
    ${wardBoardHtml(S)}
    ${ward.msg ? `<div class="notice" style="font-size:13px;text-align:center">${ward.msg}</div>` : ""}
    ${S.done ? (pr ? `<div class="row" style="gap:6px;justify-content:center"><button class="btn primary" data-ward="pr" data-id="${S.key}">${S.key.startsWith("t") ? "다시 풀기" : "새 연습 결계"}</button>${S.key.startsWith("t") && +S.key.slice(1) < WARD_TUT.length - 1 ? `<button class="btn" data-ward="pr" data-id="t${+S.key.slice(1) + 1}">다음 튜토리얼</button>` : ""}</div>`
      : `<div class="muted" style="font-size:12.5px;text-align:center">오늘의 결계를 복구했어요. 내일 0시에 새 결계가 흐트러져요.</div>`) : pal}
    ${wardRulesHtml(S.P)}
    <div class="muted" style="font-size:11.5px">칸을 누르고 문양을 골라요 · 키보드: 숫자 1~${n}, 지우기 0·Backspace, 화살표로 이동, M으로 메모</div></div>`;
  const T = ward.top, L = T ? (ward.rk === "streak" ? T.streak : T.week) : null, medal = ["🥇", "🥈", "🥉"];
  const rank = `<div class="panel stack"><div class="row" style="gap:6px;align-items:center">
      <button class="pick" data-ward="rk" data-id="streak" aria-pressed="${ward.rk === "streak"}">🔥 연속 복구</button><button class="pick" data-ward="rk" data-id="week" aria-pressed="${ward.rk === "week"}">📅 이번 주 복구</button><button class="btn mini" data-ward="topRe" style="margin-left:auto">새로 보기</button></div>
    ${!L ? `<p class="muted" style="font-size:12.5px;margin:0">불러오는 중…</p>` : !L.length ? `<p class="muted" style="font-size:12.5px;margin:0">아직 기록이 없어요.</p>`
      : `<div class="stack" style="gap:4px">${L.map((r, i) => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13.5px;padding:2px 6px;border-radius:var(--r)${r.id === online.uid ? ";background:rgba(201,162,74,.12)" : ""}">
          <span class="row" style="gap:8px;align-items:center"><span class="num muted" style="width:20px">${medal[i] || i + 1}</span><span class="sigil" style="--hc:${(HOUSES[r.house] || {}).color || "#888"}"></span>${esc(r.name || "학생")}</span>
          <b class="num">${ward.rk === "streak" ? `${r.streak}일` : `${r.wn}번`}</b></div>`).join("")}</div>`}
    <div class="muted" style="font-size:12px">내 기록 · 최고 연속 ${W.bestStreak || 0}일 · 지금까지 ${W.total || 0}번 복구${W.best[4] ? ` · 4×4 최고 ${wardTime(W.best[4])}` : ""}${W.best[6] ? ` · 6×6 최고 ${wardTime(W.best[6])}` : ""}</div></div>`;
  const practice = `<div class="panel stack"><span class="label">🧪 연습 결계 · 보상 없이 마음껏</span>
    <div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(WARD_LV).map(([k, L]) => `<button class="btn mini" data-ward="pr" data-id="${k}">${L.name} ${L.n}×${L.n}</button>`).join("")}</div>
    <span class="label">튜토리얼</span><div class="row" style="gap:6px;flex-wrap:wrap">${WARD_TUT.map((t, i) => `<button class="btn mini" data-ward="pr" data-id="t${i}">${t.name}</button>`).join("")}</div>
    <div class="muted" style="font-size:12px">오늘의 결계 보상: 평일 금화 ${WARD_RW.day.gold} + 재료, 주말 대결계 금화 ${WARD_RW.weekend.gold} + 재료 · 7일 연속이면 소품 「결계석」</div></div>`;
  return `<section class="stack">${board}${pr ? "" : rank}${practice}</section>`;
}

/* ---- 입력 ---- */
document.addEventListener("click", ev => {
  if (!me || tab !== "ward") return;
  const b = ev.target.closest && ev.target.closest("[data-ward]"); if (!b || b.disabled) return;
  const a = b.dataset.ward, id = b.dataset.id;
  if (a === "cell"){ ward.sel = +id; render(); }
  else if (a === "set") wardSet(+id);
  else if (a === "memo"){ ward.memo = !ward.memo; render(); }
  else if (a === "undo") wardUndo();
  else if (a === "hint") wardHint();
  else if (a === "pr") wardPractice(id);
  else if (a === "back"){ ward.mode = "day"; ward.sel = null; ward.undo = []; ward.msg = ""; render(); }
  else if (a === "rk"){ ward.rk = id; render(); }
  else if (a === "topRe") wardTopLoad(true);
});
document.addEventListener("keydown", ev => {
  if (!me || tab !== "ward" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target && ev.target.tagName; if (t === "INPUT" || t === "TEXTAREA" || (ev.target && ev.target.isContentEditable)) return;
  if (document.getElementById("bgwrap")) return;
  const S = wardCur(), n = S.P.n, k = ev.key;
  if (/^[1-6]$/.test(k) && +k <= n){ ev.preventDefault(); if (ward.sel == null) ward.sel = 0; wardSet(+k - 1); }
  else if (k === "0" || k === "Backspace" || k === "Delete"){ ev.preventDefault(); wardSet(-1); }
  else if (k === "m" || k === "M"){ ward.memo = !ward.memo; render(); }
  else if (k.startsWith("Arrow")){ ev.preventDefault(); const i = ward.sel == null ? 0 : ward.sel, r = Math.floor(i / n), c = i % n;
    const nr = Math.max(0, Math.min(n - 1, r + (k === "ArrowDown") - (k === "ArrowUp"))), nc = Math.max(0, Math.min(n - 1, c + (k === "ArrowRight") - (k === "ArrowLeft"))); ward.sel = nr * n + nc; render(); }
  else if ((k === "z" || k === "Z") && !ev.shiftKey) wardUndo();
});
// 걸린 시간: 결계 탭을 보고 있을 때만 센다
setInterval(() => {
  if (!me || tab !== "ward" || ward.mode !== "day" || document.visibilityState !== "visible") return;
  const W = myWard(); if (W.done) return; W.el = (W.el || 0) + 1;
  const el = document.getElementById("ward-time"); if (el) el.textContent = wardTime(W.el);
}, 1000);
function wardBadge(){ if (!me || !online.uid) return 0; const W = me.ward; return W && W.d === dkDay() && W.done ? 0 : 1; }

/* ---- 칭호 ---- */
TITLES.push(
  { id:"ward_7",     group:"도전", name:"결계 견습생",       how:"결계 퍼즐 7일 연속 복구",              goal:7,  cur:() => (me.ward && me.ward.bestStreak) || 0 },
  { id:"ward_30",    group:"도전", name:"결계 수호자",       how:"결계 퍼즐 30일 연속 복구",             goal:30, cur:() => (me.ward && me.ward.bestStreak) || 0 },
  { id:"ward_clean", group:"도전", name:"흐트러짐 없는 손",  how:"주말 대결계를 힌트 없이 복구",          goal:1,  cur:() => (me.ward && me.ward.clean) || 0 },
  { id:"ward_50",    group:"도전", name:"결계학 우등생",     how:"오늘의 결계 50번 복구",                 goal:50, cur:() => (me.ward && me.ward.total) || 0 },
);
