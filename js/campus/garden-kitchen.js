/* ============ 정원과 부엌 (농사·요리) ============
   정원: 씨앗을 심으면 실제 시간이 지나 자란다. 맑은 샘물로 물을 주면 남은 시간이 1/4 줄어든다(작물마다 한 번).
   부엌: 거둔 작물과 재료로 요리를 만들고, 먹으면 1시간 동안 음식 효과(한 번에 하나)를 받는다. */
const FARM_PLOTS = 4, FARM_PLOT_MAX = 6, FARM_PLOT_PRICE = [2000, 5000], FOOD_MS = 3600000;
const SEEDS = {
  wheat: { name:"별빛 밀",     ic:"🌾", price:30,  min:30,  yield:[2,3], d:"가장 빨리 자라는 기본 작물" },
  berry: { name:"달빛 베리",   ic:"🫐", price:50,  min:60,  yield:[2,3], d:"달빛을 머금은 새콤한 열매" },
  pepper:{ name:"화염 고추",   ic:"🌶️", price:70,  min:90,  yield:[1,2], d:"가크룩스탑 온실에서 온 매운 고추" },
  shroom:{ name:"안개 버섯",   ic:"🍄", price:80,  min:120, yield:[1,2], d:"이마이탑 지하에서 자라는 버섯" },
  lily:  { name:"별꽃 연꽃",   ic:"🪷", price:150, min:240, yield:[1,1], d:"별빛 호수의 귀한 꽃 · 가끔 꽃꿀도 나와요", bonus:"nectar" },
};
// 음식 효과 키: exp(경험치 %) dmg(주문 피해 %) hp(최대 체력 %) mp(매 턴 마나 회복) fat(먹자마자 피로 회복)
const DISHES = {
  bread: { name:"별빛 빵",        ic:"🍞", need:{ wheat:3 },                                  eff:{ fat:20 },                     d:"먹자마자 피로 20 회복" },
  pie:   { name:"달빛 베리 파이", ic:"🥧", need:{ berry:2, wheat:2 },                         eff:{ exp:.1 },                     d:"1시간 동안 얻는 경험치 +10%" },
  stew:  { name:"화염 고추 스튜", ic:"🍲", need:{ pepper:2, shroom:1 }, mats:{ water:1 },    eff:{ dmg:.08 },                    d:"1시간 동안 주문 피해 +8%" },
  soup:  { name:"안개 버섯 수프", ic:"🥣", need:{ shroom:2 }, mats:{ moss:1 },               eff:{ hp:.1 },                      d:"1시간 동안 최대 체력 +10%" },
  tea:   { name:"별꽃 차",        ic:"🍵", need:{ lily:1 }, mats:{ nectar:1 },               eff:{ mp:2 },                       d:"1시간 동안 매 턴 마나 회복 +2" },
  feast: { name:"남십자 정식",    ic:"🍱", need:{ wheat:1, berry:1, pepper:1, shroom:1, lily:1 }, eff:{ exp:.05, dmg:.05, hp:.05, mp:1 }, d:"1시간 동안 경험치 +5% · 주문 피해 +5% · 최대 체력 +5% · 마나 회복 +1" },
};
function farm(){
  if (!me.farm || typeof me.farm !== "object") me.farm = { plots:[], n:FARM_PLOTS, crops:{}, dishes:{}, food:null };
  const F = me.farm; F.n = Math.max(FARM_PLOTS, Math.min(FARM_PLOT_MAX, F.n || FARM_PLOTS)); F.crops = F.crops || {}; F.dishes = F.dishes || {};
  F.plots = Array.from({ length:F.n }, (_, i) => (F.plots || [])[i] || null);
  return F;
}
function foodOn(){ const f = me && me.farm && me.farm.food; return f && f.until > Date.now() ? f : null; }
function foodEff(k){ const f = foodOn(); return (f && DISHES[f.id] ? (DISHES[f.id].eff[k] || 0) : 0) + (typeof ballBuffEff === "function" ? ballBuffEff(k) : 0); }
function farmReady(){ if (!me || !me.farm) return 0; const now = Date.now(); return (me.farm.plots || []).filter(p => p && p.end <= now).length; }
function farmPlant(i, k){
  const F = farm(), S = SEEDS[k]; if (!S || F.plots[i]) return;
  if (me.gold < S.price){ toast(`금화가 모자라요. (${S.name} 씨앗 ${S.price})`); return; }
  me.gold -= S.price; const now = Date.now();
  F.plots[i] = { k, start:now, end:now + S.min * 60000, water:false };
  farmPick = null; save(); render();
}
function farmWater(i){
  const F = farm(), p = F.plots[i]; if (!p || p.water || p.end <= Date.now()) return;
  if (matCount("water") < 1){ toast("맑은 샘물이 없어요. 별빛 호수에서 길어 올 수 있어요."); return; }
  me.mats.water--; p.water = true; p.end = Date.now() + Math.round((p.end - Date.now()) * .75);
  toast("물을 줬어요. 남은 시간이 1/4 줄었어요."); save(); render();
}
function farmHarvest(i){
  const F = farm(), p = F.plots[i]; if (!p || p.end > Date.now()) return;
  const S = SEEDS[p.k], [lo, hi] = S.yield, n = lo + Math.floor(Math.random() * (hi - lo + 1)) + (p.water && Math.random() < .3 ? 1 : 0);
  F.crops[p.k] = (F.crops[p.k] || 0) + n; F.plots[i] = null;
  const extra = []; if (S.bonus && Math.random() < .4){ addMats([S.bonus]); extra.push(`${MATS[S.bonus].name} 1`); }
  gainExp(5); bump("harvest"); pushLog(`정원에서 ${S.name} ${n}개를 거뒀다`);
  toast(`${S.ic} ${S.name} ${n}개를 거뒀어요${extra.length ? " · " + extra.join(", ") : ""}.`); save(); render();
}
function farmHarvestAll(){ const F = farm(), now = Date.now(); let n = 0; F.plots.forEach((p, i) => { if (p && p.end <= now){ farmHarvest(i); n++; } }); if (!n) toast("거둘 작물이 없어요."); }
function farmBuyPlot(){
  const F = farm(), idx = F.n - FARM_PLOTS, price = FARM_PLOT_PRICE[idx]; if (price == null) return;
  if (me.gold < price){ toast(`금화가 모자라요. (텃밭 넓히기 ${price})`); return; }
  me.gold -= price; F.n++; save(); render(); toast("텃밭이 한 칸 넓어졌어요.");
}
function dishCan(id){
  const D = DISHES[id], F = farm(); if (!D) return false;
  return Object.entries(D.need).every(([k, n]) => (F.crops[k] || 0) >= n) && Object.entries(D.mats || {}).every(([k, n]) => matCount(k) >= n);
}
function cook(id){
  const D = DISHES[id], F = farm(); if (!D || !dishCan(id)) return;
  for (const [k, n] of Object.entries(D.need)) F.crops[k] -= n;
  for (const [k, n] of Object.entries(D.mats || {})) me.mats[k] -= n;
  F.dishes[id] = (F.dishes[id] || 0) + 1; gainExp(8); bump("cook"); pushLog(`부엌에서 ${D.name}을(를) 만들었다`);
  toast(`${D.ic} ${D.name}을(를) 만들었어요.`); save(); render();
}
function eat(id){
  const D = DISHES[id], F = farm(); if (!D || !(F.dishes[id] > 0)) return;
  if (battle && !battle.over){ toast("전투가 끝난 뒤에 먹어 주세요."); return; }
  F.dishes[id]--;
  if (D.eff.fat){ me.fatigue = Math.max(0, (me.fatigue || 0) - D.eff.fat); }
  const lasting = Object.keys(D.eff).some(k => k !== "fat");
  if (lasting){ const prev = foodOn(); F.food = { id, until:Date.now() + FOOD_MS }; toast(`${D.ic} ${D.name}을(를) 먹었어요. ${D.d}${prev && prev.id !== id ? ` (먹던 ${DISHES[prev.id].name} 효과는 사라져요)` : ""}`); }
  else toast(`${D.ic} ${D.name}을(를) 먹었어요. ${D.d}`);
  bump("eat"); save(); render();
}
let farmPick = null;
function farmLeft(ms){ ms = Math.max(0, ms); const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`; }
function farmView(){
  const F = farm(), now = Date.now(), food = foodOn(), ready = farmReady();
  const plot = (p, i) => {
    if (!p) return `<div class="fplot empty${farmPick === i ? " picking" : ""}"><button class="fplus" data-farm="pick" data-i="${farmPick === i ? -1 : i}">${farmPick === i ? `🌱<small>씨앗 고르는 중</small>` : `＋<small>씨앗 심기</small>`}</button></div>`;
    const S = SEEDS[p.k], done = p.end <= now, pct = Math.min(100, Math.round((now - p.start) / Math.max(1, p.end - p.start) * 100));
    return `<div class="fplot${done ? " ready" : ""}"><span class="fic">${done ? S.ic : pct < 40 ? "🌱" : "🌿"}</span><b style="font-size:13px">${S.name}</b>
      ${done ? `<button class="btn mini primary" data-farm="harvest" data-i="${i}">거두기</button>`
        : `<div class="gauge" style="height:5px;width:100%"><i style="width:${pct}%;background:var(--ok)"></i></div><span class="muted num" style="font-size:11.5px" data-farm-left="${p.end}">${farmLeft(p.end - now)} 남음</span>
           ${p.water ? `<span class="muted" style="font-size:11px">💧 물 줌</span>` : `<button class="btn mini" data-farm="water" data-i="${i}" ${matCount("water") < 1 ? "disabled" : ""}>💧 물 주기</button>`}`}</div>`; };
  const cropRow = Object.entries(SEEDS).map(([k, S]) => `<span class="fcrop">${S.ic} ${S.name} <b class="num">${F.crops[k] || 0}</b></span>`).join("");
  const nextPlot = FARM_PLOT_PRICE[F.n - FARM_PLOTS];
  return `<section class="stack">
    <div class="panel stack farmhero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
        <div><div class="label">학원 · 온실 옆 텃밭과 기숙사 부엌</div><h2 class="ctitle" style="margin:2px 0 0">🌱 정원과 부엌</h2></div>
        ${food ? `<div class="fbuff">${DISHES[food.id].ic} <b>${DISHES[food.id].name}</b> 효과 중 · <span class="num">${fmtLeftLong(food.until - now)}</span><div class="muted" style="font-size:11.5px">${DISHES[food.id].d}</div></div>` : `<div class="muted" style="font-size:12.5px">지금 받는 음식 효과 없음</div>`}</div>
      <p class="muted" style="margin:0">씨앗을 심고 시간이 지나면 작물을 거둬요. 맑은 샘물로 물을 주면 남은 시간이 1/4 줄어요. 거둔 작물로 요리를 만들어 먹으면 1시간 동안 음식 효과를 받아요. 음식 효과는 한 번에 하나만 받아요.</p>
    </div>
    <div class="panel stack"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="label" style="margin:0">🌾 텃밭 · ${F.n}칸</span>
        <div class="row" style="gap:6px">${ready ? `<button class="btn mini primary" data-farm="all">모두 거두기 (${ready})</button>` : ""}${nextPlot != null ? `<button class="btn mini" data-farm="plot" ${me.gold < nextPlot ? "disabled" : ""}>텃밭 넓히기 · ${nextPlot.toLocaleString()}금</button>` : ""}</div></div>
      <div class="fgrid">${F.plots.map(plot).join("")}</div>
      ${farmPick != null && !F.plots[farmPick] ? `<div class="fseeds"><div class="row" style="justify-content:space-between;align-items:center"><b style="font-size:13px">${farmPick + 1}번 칸에 심을 씨앗</b><button class="linkbtn" data-farm="pick" data-i="-1" style="font-size:12px">취소</button></div>
        ${Object.entries(SEEDS).map(([k, S]) => `<button class="fseed" data-farm="plant" data-i="${farmPick}" data-k="${k}" ${me.gold < S.price ? "disabled" : ""}>
          <span class="fic">${S.ic}</span><span class="fsn"><b>${S.name}</b><small class="muted">${S.d}</small></span>
          <span class="fsp num"><b style="color:var(--brass)">${S.price}금</b><small class="muted">${farmLeft(S.min * 60000)} · ${S.yield[0] === S.yield[1] ? S.yield[0] : S.yield.join("~")}개</small></span></button>`).join("")}</div>` : ""}
      <div class="row" style="gap:6px 12px;flex-wrap:wrap;font-size:12.5px">${cropRow}<span class="fcrop">💧 맑은 샘물 <b class="num">${matCount("water")}</b></span></div></div>
    <div class="panel stack"><span class="label">🍳 부엌 · 요리</span>
      <div class="stack" style="gap:8px">${Object.entries(DISHES).map(([id, D]) => { const can = dishCan(id), have = F.dishes[id] || 0;
        const need = [...Object.entries(D.need).map(([k, n]) => `<span style="color:${(F.crops[k] || 0) >= n ? "var(--vellum)" : "var(--hp)"}">${SEEDS[k].ic}${SEEDS[k].name} ${F.crops[k] || 0}/${n}</span>`),
          ...Object.entries(D.mats || {}).map(([k, n]) => `<span style="color:${matCount(k) >= n ? "var(--vellum)" : "var(--hp)"}">${MATS[k].name} ${matCount(k)}/${n}</span>`)].join(" · ");
        return `<div class="fdish"><span class="fic">${D.ic}</span><div style="min-width:0;flex:1"><b>${D.name}</b>${have ? ` <span class="chip on" style="margin:0;font-size:11px">${have}개</span>` : ""}
          <div style="font-size:12.5px">${D.d}</div><div class="muted" style="font-size:12px">${need}</div></div>
          <div class="stack" style="gap:4px;flex:none"><button class="btn mini" data-farm="cook" data-id="${id}" ${can ? "" : "disabled"}>만들기</button>${have ? `<button class="btn mini primary" data-farm="eat" data-id="${id}">먹기</button>` : ""}</div></div>`; }).join("")}</div></div>
  </section>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-farm]"); if (!b || b.disabled || !me) return;
  const k = b.dataset.farm, i = Number(b.dataset.i);
  if (k === "pick"){ farmPick = i >= 0 ? i : null; render(); return; }
  if (k === "plant"){ farmPlant(i, b.dataset.k); return; }
  if (k === "water"){ farmWater(i); return; }
  if (k === "harvest"){ farmHarvest(i); return; }
  if (k === "all"){ farmHarvestAll(); return; }
  if (k === "plot"){ farmBuyPlot(); return; }
  if (k === "cook"){ cook(b.dataset.id); return; }
  if (k === "eat"){ eat(b.dataset.id); return; }
});
// 남은 시간 글자만 매초 고치고, 다 자라면 알림을 보낸다
setInterval(() => {
  if (!me || !me.farm) return;
  const now = Date.now();
  document.querySelectorAll("[data-farm-left]").forEach(el => { const end = Number(el.dataset.farmLeft); if (end <= now){ if (tab === "garden" && !battle) render(); } else el.textContent = farmLeft(end - now) + " 남음"; });
  (me.farm.plots || []).forEach(p => { if (p && p.end <= now && !p.told){ p.told = true; notify(`farm:${p.start}`, SEEDS[p.k].ic, `${SEEDS[p.k].name}이(가) 다 자랐어요`, "정원과 부엌에서 거둬 주세요.", { tab:"garden" }, now - p.end < 5000 ? "task" : null); renderTabs(); } });
}, 1000);
