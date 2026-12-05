/* ============ ⚗️ 금지된 실험실: 들어갈 때마다 바뀌는 로그라이크 던전 ============ */
// 한 판: 층마다 문 2~3개 중 하나를 골라 내려간다. 5층마다 수호 실험체(보스). 체력은 판 내내 이어진다.
// 축복·저주는 그 판에서만, 실험 결정(💎)은 판이 끝나도 남아 「연구 노트」에서 영구 강화를 산다.
// 순위: festivals/LAB-<주>/c/<uid> { n:가장 깊은 층, t:그때까지 쓴 턴, name, house, at }
const LAB_FAT = 15, LAB_MAX_FAT = 85, LAB_ZONE_N = 10, LAB_GOAL = 30;
let LAB_K0 = .45, LAB_K1 = .022, LAB_HEAL = 1, LAB_REST = .2;   // LAB_HEAL: 실험실 안 회복 주문 효과 · LAB_REST: 전투 뒤 회복   // 실험체 능력치 = 내 능력치 합계 × (LAB_K0 + LAB_K1 × 층)
const LAB_ZONES = [
  { nm:"배양실", ic:"🧫", tx:"초록 약물이 흐르는 유리관 사이. 아직 덜 자란 실험체들이 깨어나고 있어요.", mons:["넘치는 슬라임", "변이 쥐", "유리관 거머리", "배양 촉수", "실험용 도롱뇽"] },
  { nm:"융합실", ic:"⚙️", tx:"생물과 마도구가 뒤엉킨 작업대. 두 탑의 힘이 섞인 키메라가 돌아다녀요.", mons:["태엽 늑대", "불꽃 깃 까마귀", "그림자 비늘 도마뱀", "번개 꼬리 고양이", "얼음 눈 박쥐"] },
  { nm:"핵심부", ic:"🌌", tx:"별빛이 새어 나오는 거대한 플라스크. 별의 힘을 받은 실험체가 잠들어 있어요.", mons:["별을 품은 골렘", "성운 해파리", "유성 갑충", "빛 먹는 망령", "쌍성 키메라"] },
];
const LAB_BOSS = { 5:"넘치는 배양조", 10:"쌍두 키메라", 15:"유리 골렘", 20:"별 먹는 거머리", 25:"거울 실험체", 30:"「완성작」" };
const LAB_BLESS = {
  pow:    { nm:"응축된 마력",   ic:"🔮", r:1, d:n => `주문 피해 +${15*n}%` },
  regen:  { nm:"재생 배양액",   ic:"🧪", r:1, d:n => `매 턴 체력 +${3*n}%` },
  crit:   { nm:"예리한 감각",   ic:"🎯", r:1, d:n => `치명타 확률 +${8*n}%` },
  evade:  { nm:"유리 같은 몸놀림", ic:"💨", r:1, d:n => `회피 +${6*n}%` },
  hp:     { nm:"강화 세포",     ic:"❤️", r:1, d:n => `최대 체력 +${12*n}%` },
  mp:     { nm:"마나 배양조",   ic:"💧", r:1, d:n => `매 턴 마나 +${4*n}` },
  shell:  { nm:"강화 유리 피부", ic:"🛡️", r:1, d:n => `받는 피해 −${Math.round((1 - Math.pow(.9, n)) * 100)}%` },
  resist: { nm:"해독제",        ic:"💊", r:1, d:n => `상태이상 막을 확률 +${20*n}%` },
  cheap:  { nm:"효율 회로",     ic:"⚙️", r:1, d:n => `주문 마나 −${Math.round((1 - Math.max(.4, Math.pow(.85, n))) * 100)}%` },
  steal:  { nm:"흡혈 결정",     ic:"🩸", r:2, d:n => `준 피해의 ${10*n}% 흡수` },
  chain:  { nm:"연쇄 반응",     ic:"⛓️", r:2, d:n => `이기면 다음 전투에서 축전 ${2*n}번 (공격 위력 +30%)` },
  open:   { nm:"선제 점화",     ic:"🔥", r:2, d:n => `전투 시작 때 상대에게 화상 ${2*n}개` },
  unstable:{ nm:"불안정한 촉매", ic:"☢️", r:3, d:n => `주문 피해 +${40*n}% · 매 턴 체력 −${3*n}%` },
  heart:  { nm:"두 번째 심장",  ic:"💗", r:3, d:() => "한 판에 한 번, 쓰러져도 체력 30%로 일어나요" },
  ampl:   { nm:"증폭기",        ic:"✴️", r:3, d:n => `모든 능력치 +${12*n}%` },
  t_pyra: { nm:"끓는 피",       ic:"🔥", r:2, h:"pyra",   d:n => `화상을 걸 때 ${n}개 더` },
  t_undine:{ nm:"맑은 순환",    ic:"✨", r:2, h:"undine", d:n => `회복 주문 효과 +${40*n}%` },
  t_sylva:{ nm:"과충전",        ic:"⚡", r:2, h:"sylva",  d:n => `연타 주문 타수 +${n}` },
  t_luna: { nm:"그림자 저장소", ic:"🌑", r:2, h:"luna",   d:() => "마나 흡수가 언제나 발동" },
};
const LAB_CURSE = {
  glass: { nm:"깨진 유리관",   ic:"🫙", d:n => `받는 피해 +${20*n}%` },
  cost:  { nm:"둔해진 손",     ic:"🖐️", d:n => `주문 마나 +${20*n}%` },
  toxic: { nm:"독성 증기",     ic:"☠️", d:n => `매 턴 체력 −${2*n}%` },
  eye:   { nm:"실험체의 눈",   ic:"👁️", d:n => `상대 민첩 +${30*n}%` },
  late:  { nm:"늦은 각성",     ic:"💤", d:() => "전투 첫 턴에 움직이지 못함" },
  ban:   { nm:"금단 증상",     ic:"🚫", d:() => "전투 중 물약·아이템을 쓸 수 없음" },
  weak:  { nm:"시든 세포",     ic:"🥀", d:n => `최대 체력 −${10*n}%` },
  dull:  { nm:"흐려진 초점",   ic:"🌫️", d:n => `주문 피해 −${15*n}%` },
  feral: { nm:"날뛰는 실험체", ic:"🐾", d:n => `상대 마력 +${20*n}%` },
  leak:  { nm:"새는 마나",     ic:"🕳️", d:n => `매 턴 마나 −${3*n}` },
};
const LAB_RES = {
  pick:  { nm:"시작 축복 선택지", d:"시작할 때 고르는 축복이 3개 → 4개", max:1, cost:() => 300 },
  hp:    { nm:"기초 체력",       d:"실험실 안에서 최대 체력 +5%", max:5, cost:L => 150 * (L + 1) },
  spring:{ nm:"정화 기술",       d:"정화의 샘 회복량 +10%p", max:3, cost:L => 120 * (L + 1) },
  ward:  { nm:"저주 내성",       d:"판마다 첫 저주 하나를 자동으로 막아요", max:1, cost:() => 400 },
  tower: { nm:"탑 전용 축복 해금", d:"내 탑의 전용 축복이 나오기 시작해요", max:1, cost:() => 250 },
  crys:  { nm:"결정 수집",       d:"얻는 실험 결정 +10%", max:3, cost:L => 200 * (L + 1) },
};
const LAB_DOOR = {
  fight: { ic:"⚔️", nm:"실험체",     d:"일반 전투 · 실험 결정" },
  elite: { ic:"💀", nm:"정예 실험체", d:"강한 전투 · 축복 3개 중 1개 + 결정 많이" },
  table: { ic:"🧪", nm:"실험대",     d:"저주 하나와 축복 하나를 함께 받거나 지나가요" },
  spring:{ ic:"⛲", nm:"정화의 샘",  d:"체력 회복 또는 저주 하나 지우기" },
  supply:{ ic:"📦", nm:"보급 상자",  d:"물약·실험 결정, 가끔 축복" },
  odd:   { ic:"❓", nm:"이상 현상",  d:"무슨 일이 벌어질지 몰라요" },
  boss:  { ic:"👁️", nm:"수호 실험체", d:"보스 · 이기면 축복 + 체력 30% 회복" },
};
const LAB_FIRST = [
  { f:10, rw:{ gold:1000, dust:10 }, txt:"칭호 「실험실 견습생」" },
  { f:20, rw:{ gold:2000, dust:20, mats:{ nectar:10 } }, txt:"칭호 「금단의 연구자」 · 장신구 「모르간의 단안경」", gear:"monocle" },
  { f:30, rw:{ gold:4000, dust:30, mats:{ nectar:20 } }, txt:"칭호 「완성작을 잠재운 자」 · 별빛 알", egg:"star" },
];
const lab = { list:[], unsub:null, wid:null };

function myLab(){ me.lab = me.lab || {}; const L = me.lab; L.crys = L.crys || 0; L.res = L.res || {}; L.best = L.best || 0; L.firsts = L.firsts || []; L.seen = L.seen || { b:{}, c:{}, m:{} }; return L; }
// 실험 일지에서 모아야 하는 축복: 공용 축복 + 내 탑 전용 축복 하나 (다른 탑 전용 축복은 나에게 나오지 않으니 빼고 센다)
function labDexBless(){ return Object.keys(LAB_BLESS).filter(k => !LAB_BLESS[k].h || (me && LAB_BLESS[k].h === me.house)); }
function labRes(k){ return (me.lab && me.lab.res && me.lab.res[k]) || 0; }
function labZone(f){ return LAB_ZONES[Math.min(LAB_ZONES.length - 1, Math.floor((f - 1) / LAB_ZONE_N))]; }
function labCnt(run, k){ return (run.bless && run.bless[k]) || 0; }
function labCur(run, k){ return (run.curse && run.curse[k]) || 0; }
const lr = () => Math.random();
function labPickW(w){ const t = Object.values(w).reduce((a, b) => a + b, 0); let x = Math.random() * t; for (const k in w){ x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; }

/* ----- 판 시작·문 ----- */
function labStart(){
  if (!me || (me.lab && me.lab.run) || battle || pendingEvent) return;
  if (me.fatigue > LAB_MAX_FAT){ toast("너무 지쳐서 실험실에 들어갈 수 없어요. 먼저 쉬어 주세요."); return; }
  const L = myLab(); addFatigue(LAB_FAT);
  L.run = { floor:1, hpPct:1, bless:{}, curse:{}, turns:0, crys:0, wardUsed:false, heartUsed:false, chain:0, ally:0, at:Date.now(), doors:[], pend:null, log:[] };
  L.run.pend = { k:"bless", opts:labBlessOpts(3 + labRes("pick"), 1), why:"시작 축복을 하나 골라 주세요", after:"stay" };
  bump("labRun"); pushLog("금지된 실험실 입장"); save(); render(); window.scrollTo({ top:0 });
}
function labBlessOpts(n, minR){
  const tw = labRes("tower") ? me.house : null, run = me.lab.run, pool = Object.keys(LAB_BLESS).filter(k => { const B = LAB_BLESS[k]; return (!B.h || B.h === tw) && !(k === "heart" && (labCnt(run, "heart") || run.heartUsed)) && !(k === "t_luna" && labCnt(run, k)); });
  const out = []; while (out.length < n && out.length < pool.length){
    const w = {}; pool.filter(k => !out.includes(k)).forEach(k => { const r = LAB_BLESS[k].r; w[k] = r === 1 ? 10 : r === 2 ? 5 + (minR > 1 ? 4 : 0) : 1.5 + (minR > 1 ? 2.5 : 0); });
    out.push(labPickW(w)); }
  out.forEach(k => { myLab().seen.b[k] = 1; }); return out;
}
function labCurseOne(){ const run = me.lab.run, pool = Object.keys(LAB_CURSE).filter(k => !((k === "late" || k === "ban") && labCur(run, k))); const k = pool[Math.floor(lr() * pool.length)]; myLab().seen.c[k] = 1; return k; }
function labGiveCurse(k){ const run = me.lab.run;
  if (labRes("ward") && !run.wardUsed){ run.wardUsed = true; return `🧿 저주 내성이 「${LAB_CURSE[k].nm}」을(를) 막아 냈어요.`; }
  run.curse[k] = (run.curse[k] || 0) + 1; return `💀 저주 「${LAB_CURSE[k].nm}」 (${LAB_CURSE[k].d(run.curse[k])})`; }
function labGiveBless(k){ const run = me.lab.run; run.bless[k] = (run.bless[k] || 0) + 1; return `🌟 축복 「${LAB_BLESS[k].nm}」 (${LAB_BLESS[k].d(run.bless[k])})`; }
function labDoors(){
  const run = me.lab.run, f = run.floor;
  if (f % 5 === 0) return run.doors = ["boss"];
  const n = lr() < .55 ? 3 : 2, out = [], w = { fight:45, elite:12, table:15, spring:10, supply:8, odd:10 };
  if (f <= 2){ w.elite = 0; } if (run.hpPct < .4) w.spring += 10;
  while (out.length < n){ const k = labPickW(w); if (!out.includes(k) || (k === "fight" && out.filter(x => x === "fight").length < 2)) out.push(k); }
  if (!out.some(k => k === "fight" || k === "elite")) out[0] = "fight";
  return run.doors = out;
}
/* 실험 결정: 기본 획득량을 전체적으로 30% 낮추고(LAB_CRYS_K), 한 판에 LAB_CRYS_SOFT개를 넘게 모으면
   넘은 부분은 LAB_CRYS_OVER배만 들어와요 (소프트캡). 연구 노트 '결정 수집'(+10%씩)은 캡 전에 곱해요. */
const LAB_CRYS_K = .7, LAB_CRYS_SOFT = 2000, LAB_CRYS_OVER = .35;
function labCrys(n){
  const run = me.lab.run, raw = n * LAB_CRYS_K * (1 + .1 * labRes("crys")), had = run.crys || 0;
  const under = Math.max(0, Math.min(raw, LAB_CRYS_SOFT - had)), over = raw - under;
  const g = Math.max(1, Math.round(under + over * LAB_CRYS_OVER));
  if (had < LAB_CRYS_SOFT && had + g >= LAB_CRYS_SOFT) run.capSaid = false;
  run.crys = had + g; me.lab.crys += g; return g;
}
/* ===== 재료 뽑기 (실험 결정 → 물약·재료) =====
   결정 LAB_GACHA_COST개로 1번 뽑으면 칸 3개가 나와요 (같은 것이 겹쳐도 돼요).
   칸마다: 물약 또는 재료 1~5개, 드물게 금화(최대 200). 하루(한국 시간) LAB_GACHA_DAY번까지. */
const LAB_GACHA_COST = 1500, LAB_GACHA_DAY = 10, LAB_GACHA_GOLD = .06;
const LAB_GACHA_POOL = [   // [종류, 이름, 가중치]
  ["moss", "달빛 이끼", 16], ["water", "맑은 샘물", 16], ["nectar", "꽃꿀", 14], ["dust", "별가루", 12],
  ["potion", "회복 물약", 14], ["mana", "마나 물약", 14], ["purify", "정화의 물", 6], ["hipot", "고급 회복 물약", 5], ["elixir", "별빛 영약", 3],
];
function labGachaLeft(){ const L = myLab(), g = L.gacha && L.gacha.d === dayId() ? L.gacha.n : 0; return Math.max(0, LAB_GACHA_DAY - g); }
function labGachaRoll(){
  if (Math.random() < LAB_GACHA_GOLD) return { k:"gold", nm:"금화", n:10 * (5 + Math.floor(Math.random() * 16)) };   // 50~200
  const sum = LAB_GACHA_POOL.reduce((a, x) => a + x[2], 0); let r = Math.random() * sum, pick = LAB_GACHA_POOL[0];
  for (const x of LAB_GACHA_POOL){ r -= x[2]; if (r < 0){ pick = x; break; } }
  return { k:pick[0], nm:pick[1], n:1 + Math.floor(Math.random() * 5) };   // 1~5개
}
function labGachaGive(x){
  if (x.k === "gold") me.gold += x.n;
  else if (x.k === "potion") me.potions = (me.potions || 0) + x.n;
  else if (x.k === "mana") me.manaPotions = (me.manaPotions || 0) + x.n;
  else if (MATS[x.k]) addMats(Array(x.n).fill(x.k));
  else addItem(x.k, x.n);
}
let labGachaLast = null;
function labGacha(){
  const L = myLab();
  if (L.run){ toast("실험이 끝난 뒤에 뽑을 수 있어요."); return; }
  if (labGachaLeft() <= 0){ toast(`오늘은 ${LAB_GACHA_DAY}번을 다 뽑았어요. 내일 다시 와 주세요.`); return; }
  if (L.crys < LAB_GACHA_COST){ toast("실험 결정이 모자라요."); return; }
  L.crys -= LAB_GACHA_COST;
  L.gacha = L.gacha && L.gacha.d === dayId() ? L.gacha : { d:dayId(), n:0 }; L.gacha.n++;
  const got = [labGachaRoll(), labGachaRoll(), labGachaRoll()]; got.forEach(labGachaGive);
  labGachaLast = { got, at:Date.now() }; bump("labGacha");
  const txt = got.map(x => `${x.nm} ${x.k === "gold" ? x.n + "개" : "×" + x.n}`).join(" · ");
  pushLog(`실험실 재료 뽑기: ${txt}`); save(); render(); toast(`⚗️ 재료 뽑기: ${txt}`);
}
function labGachaPanel(L){
  const left = labGachaLeft(), can = !L.run && left > 0 && L.crys >= LAB_GACHA_COST, last = labGachaLast && Date.now() - labGachaLast.at < 10*60000 ? labGachaLast : null;
  const ic = k => k === "gold" ? "🪙" : MATS[k] ? "🌿" : "🧪";
  return `<div class="panel stack"><div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">⚗️ 재료 뽑기</span><span class="muted" style="font-size:12px">오늘 남은 횟수 <b class="num" style="color:var(--vellum)">${left}</b> / ${LAB_GACHA_DAY}</span></div>
    <div class="muted" style="font-size:12.5px">남은 실험 결정으로 물약과 재료를 뽑아요. 한 번에 <b style="color:var(--vellum)">3칸</b>이 나오고, 칸마다 물약이나 재료 1~5개, 드물게 금화(최대 200)가 나와요. 같은 것이 겹쳐 나올 수 있어요.</div>
    ${last ? `<div class="row" style="gap:6px;flex-wrap:wrap">${last.got.map(x => `<span class="chip" style="margin:0;color:${x.k === "gold" ? "var(--brass)" : "var(--vellum)"}">${ic(x.k)} ${x.nm} ${x.k === "gold" ? x.n : "×" + x.n}</span>`).join("")}</div>` : ""}
    <button class="btn${can ? " primary" : ""}" data-lab="gacha" ${can ? "" : "disabled"}>${L.run ? "실험 중에는 뽑을 수 없어요" : left <= 0 ? "오늘은 다 뽑았어요" : `💎 ${LAB_GACHA_COST.toLocaleString()}로 뽑기`}</button></div>`;
}
function labCapped(run){ return (run && run.crys || 0) >= LAB_CRYS_SOFT; }
function labNext(msg){
  const run = me.lab.run; run.floor++; run.pend = null; if (msg) run.say = msg;
  const L = myLab(); if (run.floor - 1 > L.best) L.best = run.floor - 1;
  me.counts = me.counts || {}; me.counts.labBest = Math.max(cnt("labBest"), run.floor - 1);
  labFirstCheck(); labDoors(); labPush(); save(); render();
}
function labFirstCheck(){
  const L = myLab();
  for (const F of LAB_FIRST) if (L.best >= F.f && !L.firsts.includes(F.f)){
    L.firsts.push(F.f); giveRw(F.rw); let ex = "";
    if (F.gear) ex = ` · 장신구 「${giveGear("acc", F.gear)}」`; if (F.egg && typeof addEgg === "function"){ addEgg(F.egg); ex += ` · ${EGGS[F.egg].name}`; }
    pushLog(`금지된 실험실 ${F.f}층 첫 돌파`); setTimeout(() => toast(`⚗️ ${F.f}층 첫 돌파! ${rwText(F.rw)}${ex}`), 300);
  }
}
function labChoose(i){
  const L = myLab(), run = L.run; if (!run || run.pend || battle) return;
  const k = run.doors[i]; if (!k) return; run.say = "";
  if (k === "fight" || k === "elite" || k === "boss"){ labFight(k); return; }
  if (k === "table"){ run.pend = { k:"table", b:labBlessOpts(1, 1)[0], c:labCurseOne() }; }
  else if (k === "spring"){ run.pend = { k:"spring" }; }
  else if (k === "supply"){
    const g = labCrys(15 + run.floor), got = [`💎 실험 결정 +${g}`];
    if (lr() < .6){ me.potions = (me.potions || 0) + 1; got.push("회복 물약 1"); } else { me.manaPotions = (me.manaPotions || 0) + 1; got.push("마나 물약 1"); }
    if (lr() < .25){ run.pend = { k:"bless", opts:labBlessOpts(3, 1), why:`📦 ${got.join(" · ")} · 상자 바닥에서 축복이 반짝여요!` }; save(); render(); return; }
    labNext(`📦 보급 상자: ${got.join(" · ")}`); return;
  }
  else if (k === "odd"){ run.pend = { k:"odd", e:["vial", "caged", "diary", "mirror", "pile"][Math.floor(lr() * 5)] }; }
  save(); render();
}
const LAB_ODD = {
  vial:  { nm:"수상한 약병", tx:"선반 위에 무지갯빛으로 끓는 약병이 있어요. 마시면… 무슨 일이 생길까요?", a:["마신다 (50%: 전설 축복 · 50%: 저주 2개)", "그냥 둔다"] },
  caged: { nm:"갇힌 실험체", tx:"우리에 갇힌 작은 실험체가 낑낑거려요. 풀어 주면 도와줄지도 몰라요.", a:["풀어 준다 (다음 전투 상대 체력 −30%)", "우리를 부숴 결정만 챙긴다 (+50)"] },
  diary: { nm:"모르간의 일지", tx:"피로 얼룩진 연구 일지예요. 마지막 장을 읽으려면 대가가 필요해 보여요.", a:["체력 15%를 바쳐 읽는다 (축복 하나 고르기)", "덮는다"] },
  mirror:{ nm:"거울 플라스크", tx:"안을 들여다보면 내 모습이 둘로 갈라져 보여요.", a:["축복 하나를 복제한다 (대신 「깨진 유리관」 저주)", "물러난다"] },
  pile:  { nm:"결정 더미",   tx:"바닥에 실험 결정이 수북해요. 그런데 어딘가 불길하게 빛나요.", a:["쓸어 담는다 (+40 · 50% 확률로 저주)", "건드리지 않는다"] },
};
function labPend(a, v){
  const L = myLab(), run = L.run; if (!run || !run.pend) return; const P = run.pend;
  if (P.k === "bless"){ const k = P.opts[v]; if (!k) return; const msg = labGiveBless(k); const after = P.after; run.pend = null;
    if (after === "stay"){ run.say = msg; save(); render(); return; } labNext(msg); return; }
  if (P.k === "table"){ if (a === "take"){ const m1 = labGiveBless(P.b), m2 = labGiveCurse(P.c); labNext(`🧪 실험대: ${m1} · ${m2}`); } else labNext("🧪 실험대를 지나쳤어요."); return; }
  if (P.k === "spring"){
    if (a === "heal"){ const h = .4 + .1 * labRes("spring"); run.hpPct = Math.min(1, run.hpPct + h); labNext(`⛲ 정화의 샘: 체력 ${Math.round(h * 100)}% 회복`); return; }
    if (a === "purge" && run.curse[v]){ const nm = LAB_CURSE[v].nm; run.curse[v]--; if (!run.curse[v]) delete run.curse[v]; labNext(`⛲ 정화의 샘: 저주 「${nm}」을(를) 씻어 냈어요.`); }
    return; }
  if (P.k === "odd"){
    const e = P.e;
    if (a === "no"){ labNext(e === "caged" ? (() => `💎 우리를 부수고 결정 +${labCrys(50)}`)() : `❓ ${LAB_ODD[e].nm}: 그냥 지나갔어요.`); return; }
    if (e === "vial"){ if (lr() < .5){ const opts = Object.keys(LAB_BLESS).filter(k => LAB_BLESS[k].r === 3 && !(k === "heart" && (labCnt(run, "heart") || run.heartUsed))); const k = opts[Math.floor(lr() * opts.length)]; myLab().seen.b[k] = 1; labNext(`🍷 약병의 기적! ${labGiveBless(k)}`); }
      else labNext(`🍷 속이 뒤집혀요… ${labGiveCurse(labCurseOne())} · ${labGiveCurse(labCurseOne())}`); return; }
    if (e === "caged"){ run.ally = 1; labNext("🐾 풀려난 실험체가 꼬리를 흔들며 따라와요. 다음 전투에서 상대를 물어뜯어 줄 거예요!"); return; }
    if (e === "diary"){ run.hpPct = Math.max(.05, run.hpPct - .15); run.pend = { k:"bless", opts:labBlessOpts(3, 2), why:"📖 일지의 마지막 장에서 실험의 비밀을 읽었어요. 축복을 하나 고르세요." }; save(); render(); return; }
    if (e === "mirror"){ const has = Object.keys(run.bless); if (!has.length){ labNext("🪞 복제할 축복이 없어서 거울이 흐려졌어요."); return; } run.pend = { k:"dup", opts:has }; save(); render(); return; }
    if (e === "pile"){ const g = labCrys(40); labNext(`💎 결정 +${g}${lr() < .5 ? ` · ${labGiveCurse(labCurseOne())}` : " · 다행히 아무 일도 없었어요."}`); return; }
  }
  if (P.k === "dup"){ const k = P.opts[v]; if (!k || !run.bless[k]) return; labNext(`🪞 ${labGiveBless(k)} · ${labGiveCurse("glass")}`); return; }
}

/* ----- 전투 ----- */
function labFoe(f, kind){
  const z = labZone(f), houses = Object.keys(HOUSES), house = houses[Math.floor(lr() * houses.length)];
  // 실험체 세기는 레벨이 아니라 '지금 내 능력치 합계'(장비 포함)를 기준으로 정한다 → 어떤 학생이 들어와도 1층은 쉽고 30층은 버겁다
  const L = Math.max(1, me.level), mult = (LAB_K0 + LAB_K1 * f) * (f > LAB_GOAL ? Math.pow(1.06, f - LAB_GOAL) : 1) * (kind === "elite" ? 1.2 : kind === "boss" ? 1.3 : 1);
  const mine = makeFighter(me, true).stats, total = Object.values(mine).reduce((a, b) => a + (Number(b) || 0), 0), shape = HOUSES[house].base, sh = Object.values(shape).reduce((a, b) => a + b, 0) + (LEGACY_SPI[house] || 5), st = {};
  for (const k in shape) st[k] = Math.max(1, Math.round(total * mult * shape[k] / sh));
  if (kind !== "boss") st.hp = Math.round(st.hp * .85);
  const name = kind === "boss" ? `${f}층 수호 실험체 · ${LAB_BOSS[f] || "심연의 실험체"}` : `${kind === "elite" ? "정예 · " : ""}${z.mons[Math.floor(lr() * z.mons.length)]}`;
  myLab().seen.m[name.replace(/^정예 · /, "")] = 1;
  return { name, house, level:L + Math.floor(f / 3), stats:st, cls:Math.min(8, clsOf(me) + (kind === "boss" ? 1 : 0)), boss:kind === "boss", trait:kind === "boss" ? Object.keys(TRAITS)[(f / 5) % Object.keys(TRAITS).length] : undefined };
}
function labFight(kind){
  const run = me.lab.run, foe = labFoe(run.floor, kind);
  startBattle("lab", foe, (p, e) => {
    battle.lab = { kind, floor:run.floor };
    if (kind === "boss"){ e.mhp = Math.round(e.mhp * 1.6); e.hp = e.mhp; }
    labApply(run, p, e);
    if (run.ally){ e.hp = Math.round(e.hp * .7); run.ally = 0; addLog("🐾 따라온 실험체가 상대에게 달려들었다! 상대 체력 −30%.", "s"); }
    if (labCur(run, "late")) addLog("💤 늦은 각성: 몸이 아직 깨어나지 않았다. 첫 턴에 움직일 수 없다.", "p");
    if (labCur(run, "ban")) battle.noItems = true;
  });
  save(); render();
}
// 축복·저주를 전투 시작 때 덧입힌다 (전투 엔진의 lab* 필드는 실험실 전투에서만 쓰인다)
function labApply(run, p, e){
  const b = k => labCnt(run, k), c = k => labCur(run, k);
  if (b("ampl")) for (const k in p.stats) p.stats[k] = Math.round(p.stats[k] * (1 + .12 * b("ampl")));
  const hpMul = (1 + .12 * b("hp") + .05 * labRes("hp")) * (1 - .1 * c("weak"));
  p.mhp = Math.max(1, Math.round(p.mhp * hpMul)); p.hp = Math.max(1, Math.round(p.mhp * run.hpPct));
  p.spellMult = (p.spellMult || 1) * (1 + .15 * b("pow") + .4 * b("unstable")) * Math.max(.2, 1 - .15 * c("dull"));
  p.critBonus = (p.critBonus || 0) + 8 * b("crit"); p.evadeBonus = (p.evadeBonus || 0) + 6 * b("evade");
  p.mpRegen = (p.mpRegen || 0) + 4 * b("mp") - 3 * c("leak");
  p.dmgTaken = (p.dmgTaken || 1) * Math.pow(.9, b("shell")) * (1 + .2 * c("glass"));
  p.resist = (p.resist || 0) + 20 * b("resist");
  p.mpCost = (p.mpCost || 1) * Math.max(.4, Math.pow(.85, b("cheap"))) * (1 + .2 * c("cost"));
  p.labRegen = .03 * b("regen"); p.labBleed = .03 * b("unstable") + .02 * c("toxic");
  p.labSteal = .1 * b("steal"); p.labBurn = b("t_pyra"); p.labHeal = LAB_HEAL * (1 + .4 * b("t_undine")); p.labHits = b("t_sylva"); p.labMb = !!b("t_luna");
  if (run.chain){ p.fx.empower = run.chain; run.chain = 0; }
  if (c("late")) p.fx.stun = 1;
  if (c("eye")) e.stats.agi = Math.round(e.stats.agi * (1 + .3 * c("eye")));
  if (c("feral")) e.stats.mag = Math.round(e.stats.mag * (1 + .2 * c("feral")));
  if (b("open")){ applyBurn(e, p, 2 * b("open")); addLog(`🔥 선제 점화! ${e.name}에게 화상 ${2 * b("open")}개.`, "p"); }
}
function finishLab(win){
  const L = myLab(), run = L.run; if (!run) return;
  const B = battle.lab || {}, p = battle.p; run.turns += battle.turn || 0;
  if (win){
    run.hpPct = Math.min(1, Math.max(0, p.hp / p.mhp) + LAB_REST);
    const g = labCrys(B.kind === "boss" ? 40 + 3 * run.floor : B.kind === "elite" ? 20 + 2 * run.floor : 8 + run.floor);
    if (labCnt(run, "chain")) run.chain = 2 * labCnt(run, "chain");
    let msg = `⚔️ ${battle.foe.name}을(를) 쓰러뜨렸어요. 💎 결정 +${g}`;
    if (B.kind === "boss"){ run.hpPct = Math.min(1, run.hpPct + .3); msg += " · 체력 30% 회복"; bump("labBoss"); }
    if (B.kind === "elite" || B.kind === "boss"){ run.pend = { k:"bless", opts:labBlessOpts(3, B.kind === "boss" ? 2 : 1), why:`${msg} · 축복을 하나 고르세요.`, after:"next" }; run.pendNext = true; }
    else labNext(msg);
    battle.reward = `${B.floor}층 돌파 · 💎 실험 결정 +${g}`;
  } else if (labCnt(run, "heart") && !run.heartUsed){
    run.heartUsed = true; delete run.bless.heart; run.hpPct = .3; labDoors();
    run.say = "💗 두 번째 심장이 뛰었어요! 체력 30%로 일어나 이 층을 다시 골라요.";
    battle.reward = "💗 두 번째 심장이 뛰었어요! 체력 30%로 다시 일어나요.";
  } else { battle.reward = `${B.floor}층에서 쓰러졌어요. 실험실 입구로 돌아가 결과를 확인하세요.`; labEnd("dead"); }
  save();
}
function labEnd(why){
  const L = myLab(), run = L.run; if (!run) return;
  const f = Math.max(0, run.floor - 1), rw = { gold:50 * f, exp:25 * f + 10 * Math.floor(f / 5) * me.level };
  if (f >= 3) rw.dust = Math.floor(f / 3); if (f >= 20) rw.mats = { nectar:f - 15 }; if (f >= 25) rw.item = { elixir:1 };
  if (f) giveRw(rw);
  L.last = { f, why, crys:run.crys, turns:run.turns, bless:run.bless, curse:run.curse, rw:f ? rwText(rw) : "", at:Date.now() };
  L.run = null; pushLog(`금지된 실험실: ${f}층까지 (${why === "dead" ? "쓰러짐" : "포기"})`); labPush(true); save();
}
function labPush(){
  if (!online.db || !online.uid || !me || !me.lab) return;
  const w = seasonId(Date.now()), L = me.lab, run = L.run, f = run ? run.floor - 1 : (L.last ? L.last.f : 0), t = run ? run.turns : (L.last ? L.last.turns : 0);
  L.week = L.week && L.week.w === w ? L.week : { w, f:0, t:0 };
  if (f > L.week.f || (f === L.week.f && f && t < L.week.t)){ L.week.f = f; L.week.t = t;
    online.db.doc(`festivals/LAB-${w}/c/${online.uid}`).set({ n:Math.min(5000, f), t, name:me.name, house:me.house, at:Date.now() }).catch(e => console.warn("실험실 기록을 올리지 못했어요:", e && e.code)); }
}
function labWatch(on){
  const db = online.db; if (!db) return; const w = seasonId(Date.now());
  if (on && (!lab.unsub || lab.wid !== w)){ if (lab.unsub) lab.unsub(); lab.wid = w;
    lab.unsub = db.collection(`festivals/LAB-${w}/c`).onSnapshot(qs => { lab.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); if (tab === "lab" && !battle) render(); }, e => console.warn("실험실 순위를 불러오지 못했어요:", e && e.code)); }
  else if (!on && lab.unsub){ lab.unsub(); lab.unsub = null; }
}
function labBuy(k){
  const R = LAB_RES[k], L = myLab(), lv = labRes(k); if (!R || lv >= R.max) return; const c = R.cost(lv);
  if (L.crys < c){ toast("실험 결정이 모자라요."); return; }
  L.crys -= c; L.res[k] = lv + 1; pushLog(`연구 노트: ${R.nm} ${lv + 1}단계`); save(); render(); toast(`📘 ${R.nm} ${lv + 1}단계를 연구했어요.`);
}

/* ----- 화면 ----- */
function labChips(run){
  const b = Object.entries(run.bless || {}), c = Object.entries(run.curse || {});
  return `<div class="labchips">${b.map(([k, n]) => `<span class="labchip good" title="${esc(LAB_BLESS[k].d(n))}">${LAB_BLESS[k].ic} ${LAB_BLESS[k].nm}${n > 1 ? ` ×${n}` : ""}<small>${LAB_BLESS[k].d(n)}</small></span>`).join("")}
    ${c.map(([k, n]) => `<span class="labchip bad" title="${esc(LAB_CURSE[k].d(n))}">${LAB_CURSE[k].ic} ${LAB_CURSE[k].nm}${n > 1 ? ` ×${n}` : ""}<small>${LAB_CURSE[k].d(n)}</small></span>`).join("")}
    ${!b.length && !c.length ? `<span class="muted" style="font-size:12.5px">아직 축복도 저주도 없어요.</span>` : ""}</div>`;
}
function labBlessCard(k, i, act){ const B = LAB_BLESS[k], n = labCnt(me.lab.run, k) + 1, rr = ["", "일반", "희귀", "전설"][B.r];
  return `<button class="labcard r${B.r}" data-lab="${act}" data-i="${i}"><span class="ic">${B.ic}</span><b>${B.nm}</b><span class="rr">${B.h ? "탑 전용" : rr}${n > 1 ? ` · ${n}번째` : ""}</span><span class="d">${B.d(n)}</span></button>`; }
function labRunView(){
  const L = myLab(), run = L.run, f = run.floor, Z = labZone(f), P = run.pend;
  if (!run.doors.length && !P) labDoors();
  const hp = Math.round(run.hpPct * 100);
  let body = "";
  if (P && P.k === "bless") body = `<div class="panel stack"><span class="label">🌟 축복 고르기</span>${P.why ? `<p style="margin:0">${P.why}</p>` : ""}<div class="labcards">${P.opts.map((k, i) => labBlessCard(k, i, "bless")).join("")}</div></div>`;
  else if (P && P.k === "table") body = `<div class="panel stack"><span class="label">🧪 실험대</span><p style="margin:0">끓고 있는 플라스크 두 개. 하나는 힘을, 하나는 대가를 줘요. 둘 다 마시거나, 둘 다 두고 가야 해요.</p>
      <div class="labcards two">${labBlessCard(P.b, 0, "noop")}<div class="labcard bad"><span class="ic">${LAB_CURSE[P.c].ic}</span><b>${LAB_CURSE[P.c].nm}</b><span class="rr">저주</span><span class="d">${LAB_CURSE[P.c].d(labCur(run, P.c) + 1)}</span></div></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-lab="take">둘 다 마신다</button><button class="btn" data-lab="skip">지나간다</button></div>${labRes("ward") && !run.wardUsed ? `<div class="muted" style="font-size:12px">🧿 저주 내성이 이번 판 첫 저주를 막아 줘요.</div>` : ""}</div>`;
  else if (P && P.k === "spring") body = `<div class="panel stack"><span class="label">⛲ 정화의 샘</span><p style="margin:0">맑은 물이 고인 샘이에요. 한 번만 쓸 수 있어요.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-lab="heal">체력 ${40 + 10 * labRes("spring")}% 회복</button>${Object.keys(run.curse).map(k => `<button class="btn" data-lab="purge" data-k="${k}">${LAB_CURSE[k].ic} 「${LAB_CURSE[k].nm}」 씻기</button>`).join("")}</div></div>`;
  else if (P && P.k === "odd"){ const E = LAB_ODD[P.e]; body = `<div class="panel stack"><span class="label">❓ 이상 현상 · ${E.nm}</span><p style="margin:0">${E.tx}</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-lab="yes">${E.a[0]}</button><button class="btn" data-lab="no">${E.a[1]}</button></div></div>`; }
  else if (P && P.k === "dup") body = `<div class="panel stack"><span class="label">🪞 복제할 축복</span><div class="labcards">${P.opts.map((k, i) => labBlessCard(k, i, "dup")).join("")}</div></div>`;
  else body = `<div class="panel stack"><span class="label">🚪 ${f}층 · 어느 문으로 갈까요?</span>${run.say ? `<div class="labsay">${run.say}</div>` : ""}
      <div class="labdoors">${run.doors.map((k, i) => { const D = LAB_DOOR[k]; return `<button class="labdoor ${k}" data-lab="door" data-i="${i}"><span class="ic">${D.ic}</span><b>${k === "boss" ? `${LAB_BOSS[f] || "심연의 실험체"}` : D.nm}</b><span class="d">${D.d}</span></button>`; }).join("")}</div>
      ${run.ally ? `<div class="muted" style="font-size:12.5px">🐾 풀어 준 실험체가 따라오고 있어요. 다음 전투에서 상대 체력 −30%.</div>` : ""}${run.chain ? `<div class="muted" style="font-size:12.5px">⛓️ 연쇄 반응: 다음 전투에서 축전 ${run.chain}번</div>` : ""}</div>`;
  return `<section class="stack">
    <div class="panel stack labhero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
        <div><div class="label">${Z.ic} ${Z.nm}${f > LAB_GOAL ? " · 심연" : ""}</div><h2 class="ctitle" style="margin:2px 0 0">⚗️ ${f}층</h2></div>
        <div style="text-align:right"><div class="num" style="font-size:15px;color:var(--brass)">💎 이번 판 +${run.crys}</div>${labCapped(run) ? `<div class="muted" style="font-size:11.5px">${LAB_CRYS_SOFT.toLocaleString()}개를 넘어서 결정이 ${Math.round(LAB_CRYS_OVER*100)}%만 들어와요</div>` : ""}<div class="muted" style="font-size:12px">최고 기록 ${L.best}층 · 턴 ${run.turns}</div></div></div>
      <div><div class="row" style="justify-content:space-between;font-size:12.5px"><span>체력 (전투가 끝나도 이어져요)</span><b class="num">${hp}%</b></div><div class="labhp"><i style="width:${hp}%"></i></div></div>
      <div class="labprog">${Array.from({ length:10 }, (_, i) => { const n = Math.floor((f - 1) / 10) * 10 + i + 1; return `<span class="${n < f ? "done" : n === f ? "now" : ""}${n % 5 === 0 ? " boss" : ""}">${n % 5 === 0 ? "👁️" : n}</span>`; }).join("")}</div>
      ${labChips(run)}
    </div>
    ${body}
    <div class="row" style="justify-content:flex-end"><button class="linkbtn" data-lab="quit" style="font-size:12.5px">실험 포기 (지금까지 내려간 ${f - 1}층만큼 보상 받고 나가기)</button></div>
  </section>`;
}
function labView(){
  labWatch(true);
  const L = myLab();
  if (L.run) return labRunView();
  const ranks = lab.list.filter(x => (x.n || 0) > 0).sort((a, b) => b.n - a.n || (a.t || 0) - (b.t || 0)).slice(0, 10), last = L.last;
  const dexB = labDexBless(), seenB = dexB.filter(k => L.seen.b[k]).length, seenC = Object.keys(L.seen.c).length, seenM = Object.keys(L.seen.m).length;
  return `<section class="stack">
    ${last && !last.seen ? `<div class="panel stack labres"><div class="row" style="justify-content:space-between;align-items:center"><span class="label">🧾 지난 실험 결과</span><button class="btn mini" data-lab="ok">확인</button></div>
      <div class="num" style="font-size:26px;font-weight:700">${last.f}층까지 <span class="muted" style="font-size:14px">${last.why === "dead" ? "· 쓰러짐" : "· 스스로 나옴"}</span></div>
      <div style="font-size:13px">${last.rw ? `보상: ${last.rw} · ` : ""}💎 실험 결정 +${last.crys} · 턴 ${last.turns}</div>
      ${labChips(last)}</div>` : ""}
    <div class="panel stack labhero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px"><div><div class="label">도전 · 로그라이크 던전</div><h2 class="ctitle" style="margin:2px 0 0">⚗️ 금지된 실험실</h2></div>
        <div style="text-align:right"><div class="num" style="font-size:18px;color:var(--brass)">💎 ${L.crys}</div><div class="muted" style="font-size:12px">최고 기록 ${L.best}층</div></div></div>
      <p class="muted" style="margin:0;max-width:64ch">백 년 전 봉인된 연금술사 모르간 베일의 실험실이에요. 들어갈 때마다 구조가 바뀌어요. 층마다 문을 골라 내려가며 축복과 저주를 쌓고, 5층마다 나오는 수호 실험체를 넘어 30층의 「완성작」을 잠재워 주세요.</p>
      <div class="muted" style="font-size:12.5px">체력은 판 내내 이어져요 (전투 뒤 20%만 회복) · 한 판에 결정을 ${LAB_CRYS_SOFT.toLocaleString()}개 넘게 모으면 그 뒤로는 ${Math.round(LAB_CRYS_OVER*100)}%만 들어와요 · 가방의 물약을 쓸 수 있어요 · 쓰러지면 그 판은 끝, 내려간 층만큼 보상 · 실험 결정은 언제나 남아요</div>
      <button class="btn primary" data-lab="start" style="font-size:16px;padding:12px 0" ${battle || pendingEvent ? "disabled" : ""}>실험실에 들어가기 (피로 +${LAB_FAT})</button>
    </div>
    <div class="racegrid">
      <div class="panel stack"><div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">📘 연구 노트</span><span class="muted" style="font-size:12px">실험 결정으로 영구 강화</span></div>
        ${Object.entries(LAB_RES).map(([k, R]) => { const lv = labRes(k), mx = lv >= R.max, c = mx ? 0 : R.cost(lv);
          return `<div class="labres-row"><div style="min-width:0"><b style="font-size:13.5px">${R.nm}</b> <span class="muted num" style="font-size:12px">${lv} / ${R.max}</span><div class="muted" style="font-size:12px">${R.d}</div></div>
            <button class="btn mini${mx ? "" : " primary"}" data-lab="buy" data-k="${k}" ${mx || L.crys < c ? "disabled" : ""}>${mx ? "완료" : `💎 ${c}`}</button></div>`; }).join("")}</div>
      <div class="stack">
        ${labGachaPanel(L)}
        <div class="panel stack"><span class="label">🏆 이번 주 가장 깊이 내려간 학생</span>
          ${ranks.length ? ranks.map((r, i) => { const p = personOf(r.id, r); return `<div class="racerk${r.id === online.uid ? " me" : ""}"><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:20px">${i + 1}</span>${avatar(p, 22)}<span>${esc(p.name || r.name || "학생")}</span></span><b class="num">${r.n}층 <span class="muted" style="font-weight:400;font-size:11.5px">${r.t}턴</span></b></div>`; }).join("") : `<p class="muted" style="margin:0;font-size:13px">아직 이번 주 기록이 없어요.</p>`}</div>
        <div class="panel stack" style="font-size:13px"><span class="label">🎁 처음 돌파 보상</span>
          ${LAB_FIRST.map(F => `<div class="${L.firsts.includes(F.f) ? "" : "muted"}">${L.firsts.includes(F.f) ? "✓" : "·"} ${F.f}층: ${rwText(F.rw)} · ${F.txt}</div>`).join("")}
          <div class="muted" style="font-size:12px">판이 끝나면 내려간 층만큼 금화·경험치·별가루, 20층부터 꽃꿀, 25층부터 별빛 영약도 받아요.</div></div>
        <div class="panel stack" style="font-size:13px"><span class="label">📓 실험 일지</span>
          <div>축복 ${seenB} / ${dexB.length} · 저주 ${seenC} / ${Object.keys(LAB_CURSE).length} · 실험체 ${seenM}종</div>
          <div class="muted" style="font-size:12px">축복(내 탑 전용 축복 포함, 다른 탑 전용은 빼고)과 저주를 모두 만나면 칭호 「실험 일지의 주인」을 받아요. 내 탑 전용 축복은 연구 노트에서 「탑 전용 축복 해금」을 해야 나와요.</div></div>
      </div>
    </div>
  </section>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-lab]"); if (!b || b.disabled || !me) return;
  const k = b.dataset.lab, i = b.dataset.i != null ? Number(b.dataset.i) : null;
  if (k === "start") labStart();
  else if (k === "gacha") labGacha();
  else if (k === "door") labChoose(i);
  else if (k === "bless") labPend("pick", i);
  else if (k === "take") labPend("take");
  else if (k === "skip") labPend("skip");
  else if (k === "heal") labPend("heal");
  else if (k === "purge") labPend("purge", b.dataset.k);
  else if (k === "yes") labPend("yes");
  else if (k === "no") labPend("no");
  else if (k === "dup") labPend("pick", i);
  else if (k === "buy") labBuy(b.dataset.k);
  else if (k === "ok"){ if (me.lab && me.lab.last) me.lab.last.seen = true; save(); render(); }
  else if (k === "quit"){ if (!me.lab || !me.lab.run) return; if (!b.dataset.sure){ b.dataset.sure = "1"; b.textContent = "정말 그만둘까요? 한 번 더 누르면 지금 층까지 보상을 받고 나가요"; return; } labEnd("quit"); render(); }
});
