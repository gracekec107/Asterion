/* ============ 🎄 성야제 (2026-12-22 화 0시 ~ 12-26 토 23:59, 한국 시간) ============
   - 12/22 0시에 모두에게 금빛 봉투가 도착하고, 열면 성야제가 시작된다. 보상은 1/2까지 받을 수 있다.
   - ① 십자 회랑의 별 트리: 하루 장식 3개 (1개 무료 · 2개는 재료). 트리 그림에서 자리를 골라 건다. 건 장식에는 이름이 남는다.
        학원 전체 장식 수가 단계 목표를 넘을 때마다 불이 하나씩 켜진다 (5단계). 목표 = 학생 수 × 하루 3개 × 3일(22~24일).
        다 채우면 25일 0시에 꼭대기 별이 켜진다 (25일 뒤에 채우면 그 자리에서). 장식을 하나라도 건 학생은 단계마다 보상.
   - ② 선물 교환 상자 (익명): 22~24일에 선물 하나와 쪽지를 넣는다. 25일 0시부터 상자를 열면 넣은 학생끼리 무작위로
        정확히 하나씩, 내 것이 아닌 선물을 받는다 (원 모양으로 이어 배정). 보낸 사람 이름은 보이지 않는다.
   - ③ 잃어버린 선물: 학생마다 다른 탭 구석에 🎁 12개가 숨는다. 하루 3개씩 (22~25일). 그날의 힌트를 보여 준다.
   - ④ 한정 가구·소품 6종.
   Firestore (xmas/{이벤트 ID} 아래):
     xmas/{eid}               { N }                                학생 수 (운영자가 정하면 목표가 고정된다. 없으면 학생 명부 수)
     xmas/{eid}/tree/{uid}    { name, house, o:[{ k, x, y, d }], at }   내가 건 장식 (최대 15개)
     xmas/{eid}/gift/{uid}    { g, m, i, note, at }              교환 선물 (이름 없음) · 25일 0시 전에는 나만 읽는다
   주소 끝에 ?xmastest 를 붙이면 테스트용 성야제(xmas2026test)가 지금 열린 것처럼 보인다. (보상은 주지 않아요)
   ?xmastest=open 은 25일 0시가 지난 뒤(선물 상자 열기) 화면, ?xmastest=end 는 끝난 뒤 화면. */
const XM_TEST = (() => { const m = /[?&]xmastest(?:=(\w+))?/.exec(location.search); return m ? (m[1] || "on") : null; })();
const XM = (() => {
  if (XM_TEST){ const now = Date.now(), D = 86400000;
    if (XM_TEST === "open") return { id:"xmas2026test", start:now - 3 * D, gift:now - 60000, end:now + 2 * D, claimEnd:now + 9 * D };
    if (XM_TEST === "end") return { id:"xmas2026test", start:now - 5 * D, gift:now - 2 * D, end:now - 60000, claimEnd:now + 7 * D };
    return { id:"xmas2026test", start:now - 3600000, gift:now + 3 * D, end:now + 5 * D, claimEnd:now + 12 * D }; }
  return { id:"xmas2026", start:Date.UTC(2026, 11, 21, 15), gift:Date.UTC(2026, 11, 24, 15), end:Date.UTC(2026, 11, 26, 15), claimEnd:Date.UTC(2027, 0, 2, 15) };
})();
const XM_DAY = 3, XM_MAX = 15, XM_DAYS_GOAL = 3, XM_CRAFT = { dust:2, nectar:1 }, XM_LOST_N = 12, XM_LOST_DAY = 3;
const XM_ORN = {
  ball:  { name:"유리 구슬",    ic:"🔴" },
  bell:  { name:"종",          ic:"🔔" },
  ribbon:{ name:"리본",        ic:"🎀" },
  candle:{ name:"촛불",        ic:"🕯️" },
  star:  { name:"작은 별",     ic:"⭐" },
  crest: { name:"탑 문장 장식", ic:"🛡️" },
};
const XM_HOUSE_C = { pyra:["#e0503a", "#9a2a20"], undine:["#dfe9ff", "#8fa3cc"], sylva:["#5fb0ff", "#2f6aa8"], luna:["#a98ae6", "#5a3f9a"] };
// 단계 보상 (5단계 = 꼭대기 별)
const XM_STAGE_RW = [
  { gold:200, mats:{ dust:2, nectar:1 } },
  { gold:300, furn:"xm_star" },
  { gold:400, mats:{ moss:2, water:2, dust:1 } },
  { gold:500, furn:"xm_sled" },
  { gold:1000, furn:"xm_tree", title:"성야의 별을 밝힌 자" },
];
// 잃어버린 선물이 숨는 곳: [탭, 힌트]
const XM_SPOTS = [
  ["room",    "포근한 내 방 어딘가…"],              ["pet",     "털 냄새가 나는 둥지 근처에서 반짝였어요."],
  ["quest",   "해야 할 일 목록 사이에 끼어 있대요."], ["bag",     "가방 속을 한번 뒤져 볼까요?"],
  ["dex",     "도감 책장 사이에 떨어졌대요."],         ["day",     "학원 지도를 펼치면 보일지도."],
  ["lecture", "강의실 맨 뒷자리 근처…"],             ["garden",  "흙냄새 나는 곳, 화분 옆이래요."],
  ["shop",    "매점 진열대 뒤쪽을 보세요."],           ["craft",   "공방 작업대 아래로 굴러갔대요."],
  ["raid",    "용감한 학생들이 모이는 곳."],           ["tower",   "별을 향해 오르는 계단 근처."],
  ["lab",     "아무도 오지 않는 실험실 구석…"],         ["ward",    "결계가 흔들리는 곳에서 봤대요."],
  ["race",    "빗자루 보관대 옆이래요."],              ["contest", "탑의 깃발 아래에 놓였대요."],
  ["friends", "친구들이 모이는 곳."],                 ["board",   "게시판에 꽂혀 있었다는 소문이…"],
  ["roster",  "학생 명부를 넘기다 보면…"],            ["club",    "전투클럽 사물함 근처."],
];
const XM_LOST_RW = { gold:120 };
const xm = { unsub:null, list:null, root:null, place:null, tip:"", envOpen:false, busy:false, gf:{ t:"gold", k:"", n:200, note:"" }, opened:null };

const xmOn = t => { t = t || Date.now(); return t >= XM.start && t < XM.end; };
const xmVisible = () => { const t = Date.now(); return t >= XM.start && t < XM.claimEnd; };
const xmGiftPut = () => xmOn() && Date.now() < XM.gift;          // 선물 넣는 기간
const xmGiftOpen = () => Date.now() >= XM.gift && Date.now() < XM.claimEnd;
const xmDayIdx = () => Math.floor((Date.now() - XM.start) / 86400000);
const xmRef = p => online.db.doc(`xmas/${XM.id}${p ? "/" + p : ""}`);
const xmCol = p => online.db.collection(`xmas/${XM.id}/${p}`);
function xmGive(fn){ if (XM_TEST){ toast("(테스트 성야제라 보상은 주지 않아요)"); return false; } fn(); return true; }

function myXm(){
  me.xmas = me.xmas && typeof me.xmas === "object" ? me.xmas : {};
  const B = me.xmas[XM.id] = me.xmas[XM.id] || {};
  B.orn = Array.isArray(B.orn) ? B.orn : []; B.got = B.got || {}; B.f = Array.isArray(B.f) ? B.f : [];
  return B;
}
// 칭호는 진짜 성야제 기록만 본다
function xmReal(){ return (me && me.xmas && me.xmas.xmas2026) || {}; }

/* ---- 트리: 목표·합계 ---- */
function xmStudents(){
  const r = xm.root && Number(xm.root.N); if (r > 0) return r;
  const n = (online.roster || []).filter(s => s.id !== "staff").length; return Math.max(n, 10);
}
function xmTargets(){ const fin = xmStudents() * XM_DAY * XM_DAYS_GOAL; return [.2, .4, .6, .8, 1].map(f => Math.max(1, Math.ceil(fin * f))); }
function xmTotal(){ return (xm.list || []).reduce((a, d) => a + (Array.isArray(d.o) ? d.o.length : 0), 0); }
function xmStage(){ const T = xmTargets(), n = xmTotal(); return T.filter(t => n >= t).length; }
// 꼭대기 별: 목표를 채우고 25일 0시가 지났을 때
const xmStarLit = () => xmStage() >= 5 && Date.now() >= XM.gift;
function xmStageReady(k){ return k < 4 ? xmStage() > k : xmStarLit(); }

function xmTodayN(){ const B = myXm(), d = dkDay(); return B.od && B.od.d === d ? B.od.n : 0; }
function xmCanHang(){ return xmOn() && xmTodayN() < XM_DAY && myXm().orn.length < XM_MAX; }
const xmNeedMats = () => xmTodayN() >= 1;

/* ---- 단계 보상: 장식을 하나라도 건 학생 ---- */
function xmRwText(rw){
  const p = []; if (rw.gold) p.push(`금화 ${rw.gold}`); for (const k in rw.mats || {}) p.push(`${MATS[k].name} ${rw.mats[k]}`);
  if (rw.furn) p.push(`가구 「${FURN[rw.furn].name}」`); if (rw.title) p.push(`칭호 [${rw.title}]`); return p.join(" · ");
}
function xmSync(){
  if (!me || !xm.list || !xmVisible()) return;
  const B = myXm(); if (!B.orn.length) return; const got = [];
  XM_STAGE_RW.forEach((rw, k) => { const key = "s" + (k + 1); if (B.got[key] || !xmStageReady(k)) return;
    B.got[key] = 1; if (xmGive(() => { if (rw.gold) me.gold += rw.gold; for (const m in rw.mats || {}) addMats(Array(rw.mats[m]).fill(m)); if (rw.furn) furnGive(rw.furn); })) got.push(`${k < 4 ? `${k + 1}단계` : "⭐ 꼭대기 별"} 보상: ${xmRwText(rw)}`); });
  if (got.length){ pushLog("성야제 · " + got.join(" / ")); save(); setTimeout(() => toast("🎄 " + got.join(" · ")), 60); }
}

/* ---- 감시 (탭에 있을 때만) ---- */
function xmWatch(on){
  if (!on){ if (xm.unsub){ xm.unsub(); xm.unsub = null; } if (xm.unsubR){ xm.unsubR(); xm.unsubR = null; } return; }
  if (xm.unsub || !online.db) return;
  if (!online.roster) rosterLoad();
  xm.unsub = xmCol("tree").onSnapshot(qs => { xm.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); xmSync(); if (tab === "xmas" && !battle) render(); else renderTabs(); },
    () => { xm.list = xm.list || []; });
  xm.unsubR = xmRef().onSnapshot(sn => { xm.root = sn.exists ? sn.data() : null; if (tab === "xmas" && !battle) render(); }, () => {});
}

/* ---- 트리 그림 (논리 크기 120 × 150, 3배) ---- */
const XM_W = 120, XM_H = 150, XM_SC = 3;
const xmHalf = y => y < 14 ? 0 : (y - 14) * 50 / 114 * (1 - .14 * (((y - 14) % 38) / 38));
function xmInside(x, y){ return y >= 24 && y <= 124 && Math.abs(x - 60) <= xmHalf(y) - 4; }
function xmOrnColor(o, uid){ const h = seeded((uid || "") + o.x + "_" + o.y)(); return ["#e0503a", "#f5c542", "#5fa8e6", "#d8dcef", "#e05a9a"][Math.floor(h * 5)]; }
function xmDrawOrn(ctx, o, d){
  const px = (i, j, c) => { ctx.fillStyle = c; ctx.fillRect((o.x + i) * XM_SC, (o.y + j) * XM_SC, XM_SC, XM_SC); };
  const OL = "#1d1630";
  switch (o.k){
    case "ball": { const c = xmOrnColor(o, d.id); px(0, -2, "#c9a03a");
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) px(i, j, c); px(-2, 0, OL); px(2, 0, OL); px(0, 2, OL); px(-1, -1, "#ffffff"); break; }
    case "bell": px(0, -2, "#c23a30"); [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1]].forEach(([i, j]) => px(i, j, i < 0 && j < 1 ? "#ffe9a0" : "#f5c542")); px(0, 2, "#b8862a"); break;
    case "ribbon": [[-2, -1], [-1, 0], [-2, 1], [2, -1], [1, 0], [2, 1], [0, 0]].forEach(([i, j]) => px(i, j, "#e0506e")); px(-1, 2, "#c23a5a"); px(1, 2, "#c23a5a"); break;
    case "candle": px(0, -3, "#ffd56b"); px(0, -2, "#ff9a3c"); [[0, -1], [0, 0], [0, 1]].forEach(([i, j]) => px(i, j, "#f6efe0")); px(-1, 2, "#c23a30"); px(0, 2, "#c23a30"); px(1, 2, "#c23a30"); break;
    case "star": [[0, -2], [-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [1, 1]].forEach(([i, j]) => px(i, j, j < 0 ? "#fff3b0" : "#f5c542")); break;
    case "crest": { const [c1, c2] = XM_HOUSE_C[d.house] || XM_HOUSE_C.luna;
      [[-1, -2], [0, -2], [1, -2], [-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [0, 1]].forEach(([i, j]) => px(i, j, c1)); px(0, -1, "#fff3b0"); [[-2, -2], [2, -2], [-2, -1], [2, -1], [-1, 1], [1, 1], [0, 2]].forEach(([i, j]) => px(i, j, c2)); break; }
  }
}
function xmDrawTree(){
  const cv = document.getElementById("xm-tree"); if (!cv) return; const ctx = cv.getContext("2d");
  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x * XM_SC, y * XM_SC, XM_SC, XM_SC); };
  ctx.fillStyle = "#141b33"; ctx.fillRect(0, 0, cv.width, cv.height);
  for (let k = 0; k < 40; k++){ const r = seeded("sky" + k); px(Math.floor(r() * XM_W), Math.floor(r() * 40), r() > .7 ? "#fff3c4" : "#8f9ad0"); }
  // 회랑 바닥
  for (let y = 128; y < XM_H; y++) for (let x = 0; x < XM_W; x++) px(x, y, (Math.floor(x / 8) + Math.floor(y / 4)) % 2 ? "#3b3552" : "#332e48");
  // 화분과 줄기
  for (let y = 124; y < 138; y++) for (let x = 52; x < 68; x++) px(x, y, y < 127 ? "#d9b46a" : x < 56 ? "#b8443a" : x > 64 ? "#86241e" : "#9a372f");
  // 나무
  for (let y = 14; y <= 126; y++){ const h = xmHalf(y); for (let x = Math.ceil(60 - h); x <= Math.floor(60 + h); x++){
    const edge = x <= Math.ceil(60 - h) || x >= Math.floor(60 + h), s = seeded("t" + x + "_" + y)();
    px(x, y, edge ? "#1f4a30" : s > .9 ? "#6fb07a" : x < 60 ? (s > .5 ? "#3f8a52" : "#4f9a60") : (s > .5 ? "#2f7a46" : "#3c7a4a")); } }
  // 불빛 줄 (단계마다 하나씩 켜진다)
  const st = xmStage(), bulbs = ["#ffd56b", "#ff8a8a", "#9ee6ff", "#b9f5a0", "#f2b3ff"];
  [40, 58, 76, 94, 112].forEach((yy, k) => { const lit = st > k, h = xmHalf(yy);
    for (let x = Math.ceil(60 - h) + 1; x < 60 + h - 1; x++){ const y = yy + Math.round(3 * Math.sin((x - 60 + h) / (2 * h) * Math.PI)); px(x, y, lit ? "#6b5a3a" : "#2a2a36");
      if ((x + k) % 5 === 0){ const c = lit ? bulbs[(x + k) % 5] : "#4a4a5a"; if (lit){ ctx.fillStyle = c + "33"; ctx.fillRect((x - 1) * XM_SC, (y) * XM_SC, XM_SC * 3, XM_SC * 3); } px(x, y + 1, c); } } });
  // 장식
  for (const d of xm.list || []) for (const o of d.o || []) xmDrawOrn(ctx, o, d);
  // 꼭대기 별
  const lit = xmStarLit(), sc = lit ? "#ffe066" : "#6a6680", sh = lit ? "#fffbe0" : "#8a87a0";
  if (lit){ const g = ctx.createRadialGradient(60 * XM_SC, 12 * XM_SC, 2, 60 * XM_SC, 12 * XM_SC, 40); g.addColorStop(0, "rgba(255,240,170,0.55)"); g.addColorStop(1, "rgba(255,240,170,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, 30 * XM_SC); }
  for (let j = -5; j <= 4; j++) for (let i = -5; i <= 5; i++){ const a = Math.atan2(j, i), r = Math.hypot(i, j), R = 2 + 3.4 * Math.pow(Math.abs(Math.cos((a + Math.PI / 2) * 2.5)), 3); if (r <= R) px(60 + i, 11 + j, r < 1.6 ? sh : sc); }
  // 걸 자리 미리 보기
  if (xm.place && xm.hover && xmInside(xm.hover.x, xm.hover.y)) { ctx.globalAlpha = .6; xmDrawOrn(ctx, { k:xm.place, x:xm.hover.x, y:xm.hover.y }, { id:online.uid, house:me.house }); ctx.globalAlpha = 1; }
}
function xmCanvasPos(ev){ const cv = ev.target, r = cv.getBoundingClientRect(); return { x:Math.round((ev.clientX - r.left) / r.width * XM_W), y:Math.round((ev.clientY - r.top) / r.height * XM_H) }; }
function xmNearest(p){
  let best = null, bd = 4.5;
  for (const d of xm.list || []) for (const o of d.o || []){ const dd = Math.hypot(o.x - p.x, o.y - p.y); if (dd < bd){ bd = dd; best = { d, o }; } }
  return best;
}

/* ---- 장식 걸기 ---- */
async function xmHang(p){
  const k = xm.place; if (!k || !XM_ORN[k] || xm.busy) return;
  if (!xmCanHang()){ toast(xmTodayN() >= XM_DAY ? "오늘은 장식을 다 걸었어요. 내일 0시에 다시 걸 수 있어요." : "더 걸 수 없어요."); return; }
  if (!xmInside(p.x, p.y)){ toast("트리 안쪽을 눌러 주세요."); return; }
  if (xmNearest(p) && Math.hypot(xmNearest(p).o.x - p.x, xmNearest(p).o.y - p.y) < 3.5){ toast("바로 옆에 다른 장식이 있어요. 조금 떨어진 곳을 골라 주세요."); return; }
  const paid = xmNeedMats(); if (paid && !Object.entries(XM_CRAFT).every(([m, n]) => matCount(m) >= n)){ toast(`장식 재료가 모자라요 (${Object.entries(XM_CRAFT).map(([m, n]) => `${MATS[m].name} ${n}`).join(", ")}).`); return; }
  const B = myXm(), d = dkDay(), o = { k, x:p.x, y:p.y, d }, orn = B.orn.concat(o);
  xm.busy = true;
  try { await xmRef(`tree/${online.uid}`).set({ name:me.name, house:me.house, o:orn, at:Date.now() }); }
  catch(e){ xm.busy = false; toast("장식을 걸지 못했어요. 잠시 뒤에 다시 해 주세요."); return; }
  xm.busy = false;
  if (paid) for (const [m, n] of Object.entries(XM_CRAFT)) me.mats[m] -= n;
  B.orn = orn; B.od = { d, n:xmTodayN() + 1 };
  const mine = xm.list && xm.list.find(x => x.id === online.uid); if (mine) mine.o = orn; else if (xm.list) xm.list.push({ id:online.uid, name:me.name, house:me.house, o:orn });
  let note = `🎄 ${XM_ORN[k].name}을(를) 걸었어요. (오늘 ${B.od.n} / ${XM_DAY})`;
  if (B.orn.length >= 10 && !B.got.ginger){ B.got.ginger = 1; if (xmGive(() => furnGive("xm_ginger"))) note += " · 🎁 소품 「진저브레드 하우스」 (내 방 보관함)"; }
  if (xmTodayN() >= XM_DAY || B.orn.length >= XM_MAX) xm.place = null;
  xmSync(); save(); toast(note); render();
}

/* ---- 선물 교환 ---- */
function xmGiftText(G){
  const p = []; if (G.g) p.push(`금화 ${G.g}`); for (const k in G.m || {}) p.push(`${MATS[k] ? MATS[k].name : k} ${G.m[k]}`); for (const k in G.i || {}) p.push(`${ITEMS[k] ? ITEMS[k].name : k} ${G.i[k]}`);
  return p.join(" · ") || "빈 상자";
}
function xmGiftHave(t, k){ return t === "gold" ? me.gold : t === "mat" ? matCount(k) : itemCount(k); }
async function xmGiftSubmit(){
  if (!xmGiftPut() || xm.busy) return; const B = myXm(); if (B.gp){ toast("이미 선물을 넣었어요."); return; }
  const F = xm.gf, n = Math.floor(Number(F.n) || 0), note = String(F.note || "").trim().slice(0, 80);
  const G = { note, at:Date.now() };
  if (F.t === "gold"){ if (n < 100 || n > 5000){ toast("금화는 100 ~ 5000 사이로 넣어 주세요."); return; } G.g = n; }
  else if (F.t === "mat"){ if (!MATS[F.k]){ toast("재료를 골라 주세요."); return; } if (n < 1 || n > 20){ toast("재료는 1 ~ 20개로 넣어 주세요."); return; } G.m = { [F.k]:n }; }
  else { if (!ITEMS[F.k]){ toast("아이템을 골라 주세요."); return; } if (n < 1 || n > 10){ toast("아이템은 1 ~ 10개로 넣어 주세요."); return; } G.i = { [F.k]:n }; }
  if (xmGiftHave(F.t, F.k) < n){ toast("가진 것보다 많이 넣을 수 없어요."); return; }
  xm.busy = true;
  try { await xmRef(`gift/${online.uid}`).set(G); } catch(e){ xm.busy = false; toast("선물을 넣지 못했어요. 잠시 뒤에 다시 해 주세요."); return; }
  xm.busy = false;
  if (G.g) me.gold -= G.g; for (const k in G.m || {}) me.mats[k] -= G.m[k]; for (const k in G.i || {}) me.items[k] -= G.i[k];
  B.gp = G; let t = "🎁 선물을 상자에 넣었어요. 25일 0시에 누군가에게 전해져요.";
  if (!B.got.gift){ B.got.gift = 1; if (xmGive(() => furnGive("xm_gifts"))) t += " · 참여 선물: 소품 「선물 상자 더미」"; }
  save(); toast(t); render();
}
async function xmGiftBack(){
  if (!xmGiftPut() || xm.busy) return; const B = myXm(), G = B.gp; if (!G) return;
  if (!confirm("넣은 선물을 다시 꺼낼까요?")) return;
  xm.busy = true;
  try { await xmRef(`gift/${online.uid}`).delete(); } catch(e){ xm.busy = false; toast("꺼내지 못했어요. 잠시 뒤에 다시 해 주세요."); return; }
  xm.busy = false;
  if (G.g) me.gold += G.g; for (const k in G.m || {}) addMats(Array(G.m[k]).fill(k)); for (const k in G.i || {}) addItem(k, G.i[k]);
  delete B.gp; save(); toast("선물을 다시 꺼냈어요."); render();
}
// 넣은 학생을 정해진 순서로 섞어 원으로 잇고, 내 바로 앞 학생의 선물을 받는다
function xmGiverOf(ids, me_){
  const order = ids.slice().sort(), r = seeded(XM.id + "-ring");
  for (let i = order.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const i = order.indexOf(me_); if (i < 0) return null; return order[(i - 1 + order.length) % order.length];
}
async function xmGiftOpenBox(){
  if (!xmGiftOpen() || xm.busy) return; const B = myXm(); if (!B.gp || B.gr) return;
  xm.busy = true; let docs;
  try { const qs = await xmCol("gift").get(); docs = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); }
  catch(e){ xm.busy = false; toast("상자를 열지 못했어요. 잠시 뒤에 다시 해 주세요."); return; }
  xm.busy = false;
  if (!docs.some(d => d.id === online.uid)) docs.push({ id:online.uid, ...B.gp });
  const from = xmGiverOf(docs.map(d => d.id), online.uid), G = docs.find(d => d.id === from) || B.gp, self = from === online.uid;
  const got = { g:Math.min(5000, G.g || 0), m:G.m || {}, i:G.i || {}, note:String(G.note || "").slice(0, 80), self };
  B.gr = got;
  xmGive(() => { if (got.g) me.gold += got.g; for (const k in got.m) if (MATS[k]) addMats(Array(Math.min(20, got.m[k])).fill(k)); for (const k in got.i) if (ITEMS[k]) addItem(k, Math.min(10, got.i[k])); });
  xm.opened = Date.now(); save(); playSound("task"); render();
}

/* ---- 잃어버린 선물 ---- */
function xmLostSpots(){
  const r = seeded(XM.id + "-lost-" + (online.uid || "")), L = XM_SPOTS.map((s, i) => i);
  for (let i = L.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  return L.slice(0, XM_LOST_N).map((si, n) => ({ n, tab:XM_SPOTS[si][0], hint:XM_SPOTS[si][1], day:Math.floor(n / XM_LOST_DAY), pos:Math.floor(r() * 4) }));
}
function xmLostOpen(){ if (!me || !online.uid || !xmOn()) return []; const B = myXm(), di = xmDayIdx(); return xmLostSpots().filter(s => s.day <= di && !B.f.includes(s.n)); }
function xmLostPaint(v){
  if (!v || battle || tab === "xmas") return;
  const S = xmLostOpen().find(s => s.tab === tab); if (!S) return;
  const pos = [["right:4px", "top:120px"], ["left:4px", "bottom:16px"], ["right:4px", "bottom:16px"], ["left:4px", "top:180px"]][S.pos];
  v.style.position = "relative";
  const b = document.createElement("button"); b.className = "xmlost"; b.dataset.xm = "lost"; b.dataset.i = S.n; b.title = "누군가 떨어뜨린 선물 상자"; b.setAttribute("aria-label", "잃어버린 선물 상자");
  b.textContent = "🎁"; b.style.cssText = pos.join(";"); v.appendChild(b);
}
function xmLostFind(n){
  const B = myXm(), S = xmLostOpen().find(s => s.n === n); if (!S) return;
  B.f.push(n); const mat = ["moss", "water", "dust", "nectar"][n % 4];
  let t = `🎁 잃어버린 선물을 찾았어요! (${B.f.length} / ${XM_LOST_N})`;
  if (xmGive(() => { me.gold += XM_LOST_RW.gold; addMats([mat, mat]); })) t += ` 금화 ${XM_LOST_RW.gold} · ${MATS[mat].name} 2`;
  if (B.f.length >= XM_LOST_N && !B.got.finder){ B.got.finder = 1; if (xmGive(() => furnGive("xm_stocking"))) t += " · 🧦 가구 「양말 걸이」 · 칭호 [별 배달부의 조수]"; }
  save(); toast(t); render();
}

/* ---- 봉투 ---- */
function xmEnvBanner(){
  if (!me || !online.uid || !xmOn() || myXm().env || tab === "xmas") return "";
  return `<div class="notice ballenvbar row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><span>💌 <b style="color:var(--brass);font-weight:600">성야제 초대장</b>이 도착했어요!</span><button class="btn mini primary" data-xm="env">열어 보기</button></div>`;
}
function xmEnvHtml(){
  return `<div class="ballletter stack">
    <div class="label" style="text-align:center">아스테리온 마법학원 · 초대장</div>
    <h2 class="ctitle" style="text-align:center;margin:0">🎄 성야제(星夜祭)</h2>
    <p style="margin:0">아스테리온의 모든 학생에게.</p>
    <p style="margin:0">올해도 십자 회랑 한가운데에 커다란 별 트리를 세웠어요. 아직은 아무 장식도 없는 맨 나무예요.</p>
    <p style="margin:0">하루에 장식 세 개씩, 여러분의 손으로 트리를 채워 주세요. 장식이 모일수록 불빛이 하나씩 켜지고, 모두 모이면 성야의 밤에 꼭대기 별이 빛날 거예요.</p>
    <p style="margin:0">이름 없는 선물 상자에 작은 마음을 넣어 두는 것도 잊지 마세요. 그리고 오늘 밤 별 배달부가 서두르다 선물 몇 개를 학원 곳곳에 흘렸다고 하니, 눈에 띄면 주워 주세요.</p>
    <p class="muted" style="margin:0;text-align:right">— 성야제 준비 위원회</p>
    <div class="muted num" style="font-size:12px;text-align:center">12월 22일(화) 0시 ~ 12월 26일(토) 23시 59분</div>
    <button class="btn primary" data-xm="enter">십자 회랑으로</button></div>`;
}

/* ---- 화면 ---- */
function xmFmt(t){ const d = new Date(t + 9 * 3600000); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${d.getUTCHours()}시`; }
function xmView(){
  if (!xmVisible()) return `<section class="panel"><p class="muted" style="margin:0">지금은 성야제 기간이 아니에요.</p></section>`;
  const B = myXm(), on = xmOn();
  if (!B.env && on) return `<section class="stack"><div class="panel stack ballenv">${xm.envOpen ? xmEnvHtml() : `<div class="ballenvelope" data-xm="open" role="button" tabindex="0" aria-label="봉투 열기"><span>💌</span></div>
    <p style="text-align:center;margin:0">성야제 초대장이 도착했어요.</p><div style="text-align:center"><button class="btn primary" data-xm="open">봉투 열기</button></div>`}</div></section>`;
  xmWatch(true); xmSync();
  const T = xmTargets(), total = xmTotal(), st = xmStage(), today = xmTodayN(), lit = xmStarLit(), now = Date.now();
  const left = on ? `닫히기까지 ${fmtLeft(XM.end - now)}` : "성야제가 끝났어요 · 보상은 1월 2일까지";
  const head = `<div class="panel stack xmhero"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><div><div class="label">이벤트 · 12월 22일 ~ 12월 26일</div>
      <h2 class="ctitle" style="margin:2px 0 0">🎄 성야제</h2></div><span class="muted num" style="font-size:12.5px">${left}</span></div>
    <p class="muted" style="margin:0">십자 회랑의 별 트리를 함께 꾸미고, 이름 없는 선물을 주고받아요. 학원 곳곳에 흘린 선물도 찾아 주세요.</p>${XM_TEST ? `<div class="notice" style="margin:0">🧪 테스트 성야제예요 (${esc(XM_TEST)}). 기록은 따로 남고, 보상은 주지 않아요.</div>` : ""}</div>`;

  // ① 트리
  const nextT = T.find(t => total < t), placing = xm.place;
  const ornBtns = Object.entries(XM_ORN).map(([k, O]) => `<button class="pick" data-xm="pick" data-k="${k}" aria-pressed="${placing === k}" ${xmCanHang() ? "" : "disabled"}>${O.ic} ${O.name}</button>`).join("");
  const cost = xmNeedMats() ? `다음 장식은 재료가 들어요: ${Object.entries(XM_CRAFT).map(([m, n]) => `${MATS[m].name} ${n} (가진 것 ${matCount(m)})`).join(", ")}` : "오늘 첫 장식은 무료예요.";
  const stageRow = T.map((t, k) => `<span class="xmstage${st > k ? " on" : ""}" title="${xmRwText(XM_STAGE_RW[k])}">${k < 4 ? `💡 ${k + 1}단계` : "⭐ 별"}<b class="num">${t.toLocaleString()}</b></span>`).join("");
  const houseN = {}; for (const d of xm.list || []) houseN[d.house] = (houseN[d.house] || 0) + (d.o || []).length;
  const tree = `<div class="panel stack"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="label">🌟 십자 회랑의 별 트리</span><span class="muted num" style="font-size:12.5px">학원 전체 장식 ${xm.list ? total.toLocaleString() : "…"}개</span></div>
    <div class="xmtreewrap"><canvas id="xm-tree" class="xmtree${placing ? " placing" : ""}" width="${XM_W * XM_SC}" height="${XM_H * XM_SC}" aria-label="별 트리"></canvas></div>
    <div class="muted" id="xm-tip" style="font-size:12.5px;min-height:18px;text-align:center">${esc(xm.tip || (placing ? `트리 위 걸고 싶은 자리를 눌러 주세요. (${XM_ORN[placing].ic} ${XM_ORN[placing].name})` : "장식을 누르면 누가 걸었는지 보여요."))}</div>
    <div class="xmstages">${stageRow}</div>
    <div class="muted" style="font-size:12.5px">${lit ? "⭐ 꼭대기 별이 켜졌어요! 메리 성야제." : st >= 5 ? "🎉 목표를 모두 채웠어요! 12월 25일 0시에 꼭대기 별이 켜져요." : `다음 불빛까지 ${(nextT - total).toLocaleString()}개 · 목표는 학생 ${xmStudents()}명이 하루 ${XM_DAY}개씩 ${XM_DAYS_GOAL}일 건 만큼이에요.`}</div>
    <div class="muted" style="font-size:12px">${Object.keys(HOUSES).map(h => `${HOUSES[h].name} ${houseN[h] || 0}`).join(" · ")}</div>
    ${on ? `<div class="label" style="margin-top:4px">내 장식 · 오늘 ${today} / ${XM_DAY} · 모두 ${B.orn.length} / ${XM_MAX}</div>
    ${xmCanHang() ? `<div class="row" style="gap:6px;flex-wrap:wrap">${ornBtns}</div><div class="muted" style="font-size:12px">${cost}${placing ? ` · <button class="btn mini" data-xm="cancel">그만 걸기</button>` : ""}</div>`
      : `<div class="muted" style="font-size:12.5px">${B.orn.length >= XM_MAX ? "장식을 모두 걸었어요. 고마워요!" : "오늘은 다 걸었어요. 내일 0시에 다시 걸 수 있어요."}</div>`}` : ""}
    ${B.orn.length ? "" : `<div class="muted" style="font-size:12px">장식을 하나라도 걸면 트리 단계 보상을 받을 수 있어요.</div>`}</div>`;

  // ② 선물 교환
  let gift;
  if (B.gr){ const g = B.gr;
    gift = `<div class="stack"><div class="xmgift"><div style="font-size:30px">🎁</div><div class="stack" style="gap:4px"><b>${g.self ? "상자에 넣은 학생이 나뿐이라 내 선물이 돌아왔어요." : "누군가 보낸 선물이 도착했어요!"}</b>
      <span>${esc(xmGiftText(g))}</span>${g.note ? `<span class="muted">“${esc(g.note)}”</span>` : ""}</div></div></div>`; }
  else if (xmGiftOpen()){
    gift = B.gp ? `<p style="margin:0">선물 상자가 열렸어요. 누군가의 선물이 나를 기다리고 있어요.</p><div><button class="btn primary" data-xm="giftopen" ${xm.busy ? "disabled" : ""}>상자 열기</button></div>`
      : `<p class="muted" style="margin:0">선물을 넣지 않아 받을 선물이 없어요. 다음 성야제에 함께해요.</p>`; }
  else if (B.gp){
    gift = `<p style="margin:0">넣은 선물: <b>${esc(xmGiftText(B.gp))}</b>${B.gp.note ? ` · <span class="muted">“${esc(B.gp.note)}”</span>` : ""}</p>
      <p class="muted" style="margin:0;font-size:12.5px">12월 25일 0시에 상자가 열리면, 넣은 학생 중 한 명에게 이름 없이 전해져요.</p><div><button class="btn mini" data-xm="giftback">다시 꺼내기</button></div>`; }
  else if (on){
    const F = xm.gf, opts = F.t === "mat" ? Object.entries(MATS).map(([k, M]) => `<option value="${k}" ${F.k === k ? "selected" : ""}>${M.name} (${matCount(k)})</option>`).join("")
      : F.t === "item" ? Object.entries(ITEMS).map(([k, I]) => `<option value="${k}" ${F.k === k ? "selected" : ""}>${I.name} (${itemCount(k)})</option>`).join("") : "";
    gift = `<div class="row" style="gap:6px;flex-wrap:wrap">${[["gold", "💰 금화"], ["mat", "🌿 재료"], ["item", "🧪 아이템"]].map(([t, l]) => `<button class="pick" data-xm="gt" data-k="${t}" aria-pressed="${F.t === t}">${l}</button>`).join("")}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${opts ? `<select id="xm-gk" class="input" style="max-width:220px"><option value="">고르기</option>${opts}</select>` : ""}
        <input id="xm-gn" class="input num" type="number" style="width:110px" value="${esc(F.n)}" min="1" aria-label="수량"><span class="muted" style="font-size:12px">${F.t === "gold" ? `100 ~ 5000 · 가진 금화 ${me.gold}` : F.t === "mat" ? "1 ~ 20개" : "1 ~ 10개"}</span></div>
      <input id="xm-gnote" class="input" maxlength="80" placeholder="쪽지 한 줄 (이름은 보이지 않아요)" value="${esc(F.note)}">
      <div><button class="btn primary" data-xm="giftput" ${xm.busy ? "disabled" : ""}>상자에 넣기</button></div>
      <p class="muted" style="margin:0;font-size:12px">넣으면 가방에서 빠지고, 24일 23시 59분까지 다시 꺼낼 수 있어요. 25일 0시에 넣은 학생끼리 무작위로 하나씩 주고받아요. 누가 보냈는지는 보이지 않아요.</p>`; }
  else gift = `<p class="muted" style="margin:0">선물 교환이 끝났어요.</p>`;
  const giftP = `<div class="panel stack"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="label">🎁 이름 없는 선물 교환</span><span class="muted" style="font-size:12.5px">${xmGiftPut() ? `상자가 열리기까지 ${fmtLeft(XM.gift - now)}` : "상자가 열렸어요"}</span></div>${gift}</div>`;

  // ③ 잃어버린 선물
  const spots = xmLostSpots(), di = xmDayIdx(), open = spots.filter(s => s.day <= di && !B.f.includes(s.n));
  const lost = `<div class="panel stack"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="label">🛷 별 배달부의 잃어버린 선물</span><span class="muted num" style="font-size:12.5px">찾은 선물 ${B.f.length} / ${XM_LOST_N}</span></div>
    <p class="muted" style="margin:0;font-size:12.5px">별 배달부가 학원 곳곳에 선물을 흘렸어요. 하루에 ${XM_LOST_DAY}개씩 새로 나타나고, 숨은 자리는 학생마다 달라요. 탭 구석의 🎁를 눌러 주우면 금화 ${XM_LOST_RW.gold}와 재료 2개, 모두 찾으면 가구 「양말 걸이」와 칭호 [별 배달부의 조수]를 받아요.</p>
    ${on ? (open.length ? `<ul class="xmhints">${open.map(s => `<li>🎁 ${esc(s.hint)}</li>`).join("")}</ul>` : `<div class="muted" style="font-size:12.5px">${B.f.length >= XM_LOST_N ? "선물을 모두 찾았어요. 별 배달부가 고마워해요!" : "오늘 나타난 선물은 모두 찾았어요. 내일 0시에 또 나타나요."}</div>`) : ""}</div>`;

  // 보상 안내
  const rw = `<div class="panel stack"><span class="label">🎀 보상</span><div class="muted" style="font-size:12.5px;line-height:1.7">
    ${XM_STAGE_RW.map((r, k) => `${k < 4 ? `트리 ${k + 1}단계` : "꼭대기 별"}: ${xmRwText(r)}`).join("<br>")}<br>
    장식 10개 걸기: 소품 「진저브레드 하우스」 · 선물 교환 참여: 소품 「선물 상자 더미」<br>잃어버린 선물 12개: 가구 「양말 걸이」 · 칭호 [별 배달부의 조수]</div></div>`;
  const adm = notice.admin ? `<div class="panel stack"><span class="label">운영자 · 트리 목표</span>
    <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><span style="font-size:13px">학생 수</span><input id="xm-adm-n" class="input num" type="number" style="width:100px" value="${xm.root && xm.root.N ? xm.root.N : ""}" placeholder="${(online.roster || []).filter(s => s.id !== "staff").length}">
      <button class="btn mini primary" data-xm="admn">이 수로 고정</button><button class="btn mini" data-xm="admclear">명부 수로 되돌리기</button></div>
    <p class="muted" style="margin:0;font-size:12px">목표 = 학생 수 × ${XM_DAY}개 × ${XM_DAYS_GOAL}일 (지금 ${T[4].toLocaleString()}개). 비워 두면 학생 명부의 학생 수를 써요. 행사 중에 명부가 늘면 목표도 함께 늘어나니, 시작할 때 고정해 두는 걸 추천해요.</p></div>` : "";
  setTimeout(xmDrawTree, 0);
  return `<section class="stack">${head}${tree}${giftP}${lost}${rw}${adm}</section>`;
}

/* ---- 배지 ---- */
function xmBadge(){
  if (!me || !xmVisible()) return 0; const B = myXm();
  return (xmOn() && !B.env ? 1 : 0) + (xmOn() && B.env && xmTodayN() < 1 && B.orn.length < XM_MAX ? 1 : 0) + (xmGiftOpen() && B.gp && !B.gr ? 1 : 0);
}

/* ---- 클릭 ---- */
document.addEventListener("click", ev => {
  const cv = ev.target.closest && ev.target.closest("#xm-tree");
  if (cv && me){ const p = xmCanvasPos(ev);
    if (xm.place){ xmHang(p); return; }
    const n = xmNearest(p), el = document.getElementById("xm-tip");
    xm.tip = n ? `${XM_ORN[n.o.k] ? XM_ORN[n.o.k].ic : ""} ${n.d.name || "학생"}${HOUSES[n.d.house] ? ` (${HOUSES[n.d.house].name})` : ""}의 ${XM_ORN[n.o.k] ? XM_ORN[n.o.k].name : "장식"}` : "";
    if (el) el.textContent = xm.tip || "장식을 누르면 누가 걸었는지 보여요."; return; }
  const b = ev.target.closest("[data-xm]"); if (!b || b.disabled || !me) return;
  const a = b.dataset.xm, B = myXm();
  if (a === "env"){ tab = "xmas"; xm.envOpen = true; render(); scrollTo(0, 0); }
  else if (a === "open"){ xm.envOpen = true; render(); }
  else if (a === "enter"){ B.env = 1; xm.envOpen = false; save(); render(); scrollTo(0, 0); }
  else if (a === "pick"){ xm.place = xm.place === b.dataset.k ? null : b.dataset.k; xm.tip = ""; render(); }
  else if (a === "cancel"){ xm.place = null; xm.tip = ""; render(); }
  else if (a === "gt"){ xm.gf.t = b.dataset.k; xm.gf.k = ""; xm.gf.n = b.dataset.k === "gold" ? 200 : 1; render(); }
  else if (a === "giftput") xmGiftSubmit();
  else if (a === "giftback") xmGiftBack();
  else if (a === "giftopen") xmGiftOpenBox();
  else if (a === "lost") xmLostFind(Number(b.dataset.i));
  else if (a === "admn"){ const n = Math.floor(Number((document.getElementById("xm-adm-n") || {}).value) || 0); if (n < 1){ toast("학생 수를 적어 주세요."); return; }
    xmRef().set({ N:n }, { merge:true }).then(() => { xm.root = { ...(xm.root || {}), N:n }; toast(`트리 목표를 학생 ${n}명 기준으로 고정했어요.`); render(); }).catch(() => toast("정하지 못했어요. Firestore 규칙을 다시 게시했는지 확인해 주세요.")); }
  else if (a === "admclear"){ xmRef().set({ N:0 }, { merge:true }).then(() => { xm.root = { ...(xm.root || {}), N:0 }; toast("학생 명부 수를 쓰도록 되돌렸어요."); render(); }).catch(() => toast("바꾸지 못했어요.")); }
});
document.addEventListener("mousemove", ev => {
  if (!xm.place || !ev.target || ev.target.id !== "xm-tree") return;
  const p = xmCanvasPos(ev); if (xm.hover && xm.hover.x === p.x && xm.hover.y === p.y) return; xm.hover = p; xmDrawTree();
});
document.addEventListener("input", ev => {
  const t = ev.target; if (!t || !t.id) return;
  if (t.id === "xm-gn") xm.gf.n = t.value; else if (t.id === "xm-gnote") xm.gf.note = t.value;
});
document.addEventListener("change", ev => { const t = ev.target; if (t && t.id === "xm-gk") xm.gf.k = t.value; });

/* ---- 가구·소품 (방 꾸미기) ---- */
Object.assign(FURN, {
  xm_tree:     { name:"작은 별 트리",   kind:"floor", w:1, d:1, h:40, pts:6, tag:"light", src:"event", ev:"성야제 · 꼭대기 별 밝히기" },
  xm_sled:     { name:"선물 썰매",      kind:"floor", w:1, d:1, h:14, pts:4, src:"event", ev:"성야제 · 트리 4단계" },
  xm_star:     { name:"겨울 별 장식",   kind:"wall",  s:1, z0:24, z1:44, pts:3, src:"event", ev:"성야제 · 트리 2단계" },
  xm_stocking: { name:"양말 걸이",      kind:"wall",  s:1, z0:22, z1:38, pts:4, src:"event", ev:"성야제 · 잃어버린 선물 12개 찾기" },
});
Object.assign(DPROPS, {
  xm_gifts:  { name:"선물 상자 더미",     cloth:"a", pal:{ a:"#d9463c", b:"#f5c542", g:"#4f9a60", w:"#f2f4ff" },
    px:["..b....", ".aba...", ".aba.w.", "gggawgw", "gbgawgw", "gggawww"] },
  xm_ginger: { name:"진저브레드 하우스", cloth:"c", pal:{ c:"#c8864a", w:"#ffffff", r:"#e0503a", g:"#4f9a60", k:"#6b3f24" },
    px:["...w...", "..www..", ".wcccw.", "wcrcgcw", ".ccccc.", ".cckcc.", ".cckcc."] },
});
for (const id of ["xm_gifts", "xm_ginger"]) FURN[id] = { name:DPROPS[id].name, kind:"prop", pts:1, prop:true, src:"event", ev:id === "xm_gifts" ? "성야제 · 선물 교환 참여" : "성야제 · 장식 10개 걸기" };
FURN_ORDER.push("xm_tree", "xm_sled", "xm_star", "xm_stocking", "xm_gifts", "xm_ginger");

/* ---- 칭호 ---- */
const XM_EV = "성야제";
TITLES.push(
  { id:"xm_star",   event:true, group:"이벤트", evName:XM_EV, name:"성야의 별을 밝힌 자", how:"성야제 별 트리에 장식을 걸고, 꼭대기 별이 켜지기", goal:1, cur:() => (xmReal().got || {}).s5 ? 1 : 0 },
  { id:"xm_finder", event:true, group:"이벤트", evName:XM_EV, name:"별 배달부의 조수",     how:"성야제에서 잃어버린 선물 12개 모두 찾기",         goal:12, cur:() => (xmReal().f || []).length },
);
