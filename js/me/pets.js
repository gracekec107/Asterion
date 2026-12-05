/* ============ 사역마 ============ */
const PET_MAX_LV = 10, PET_SLOTS = 6, EGG_NEED = 6;
const PET_SP = {
  cat:     { name:"별무늬 고양이", icon:"🐱", rare:"흔함", d:"도서관에서 졸던 그 고양이의 후손. 아플 때 곁에 와서 골골거려요.",
             eff:L => `전투 중 내 차례마다 ${15+L*2}% 확률로 체력 6% 회복` },
  owl:     { name:"은빛 부엉이",   icon:"🦉", rare:"흔함", d:"밤새 천문대를 지키는 부엉이. 공부할 때 옆에 앉아 있어요.",
             eff:L => `얻는 경험치 +${5+L}%` },
  squirrel:{ name:"이끼 다람쥐",   icon:"🐿️", rare:"흔함", d:"고목 숲에 사는 다람쥐. 반짝이는 건 일단 주워 와요.",
             eff:L => `재료를 얻는 활동에서 ${20+L*5}% 확률로 재료 +1~2` },
  lizard:  { name:"불씨 도마뱀",   icon:"🦎", rare:"보통", d:"꼬리에 작은 불씨가 붙은 도마뱀. 화가 나면 불을 뱉어요.",
             eff:L => `공격할 때 ${10+L*2}% 확률로 상대에게 화상` },
  jelly:   { name:"물안개 해파리", icon:"🪼", rare:"보통", d:"별빛 호수의 안개가 굳어 생긴 해파리. 몸에서 마나가 흘러나와요.",
             eff:L => `전투 중 매 턴 마나 +${2+L}` },
  griffon: { name:"아기 그리폰",   icon:"🦅", rare:"드묾", d:"바람의 절벽에서 온 아기 그리폰. 벌써 바람을 타요.",
             eff:L => `민첩 +${2+L}` },
  fox:     { name:"그림자 여우",   icon:"🦊", rare:"드묾", d:"무너진 옛 탑의 그림자에서 태어난 여우. 약점을 귀신같이 찾아내요.",
             eff:L => `치명타 확률 +${3+L}%` },
  dragon:  { name:"아기 성룡",     icon:"🐉", rare:"전설", d:"떨어진 별의 알에서 깨어난 작은 용. 언젠가 하늘을 덮을 거래요.",
             eff:L => `마력 +${2+L} · 체력 +${L} · 내 차례마다 ${35+L*4}% 확률로 별의 숨결(위력 ${40+L*12} · 방어에 덜 막힘 · 맞히면 내 마나 +5) · 경험치 +15%` },
};
const EGGS = {
  normal:  { name:"사역마의 알",  icon:"🥚", d:"어떤 사역마가 나올지 몰라요.", w:{ cat:25, owl:25, squirrel:20, lizard:12, jelly:10, fox:4, griffon:3, dragon:1 } },
  griffon: { name:"그리폰의 알",  icon:"🪺", d:"바람의 절벽 둥지에서 찾은 알. 아기 그리폰이 나와요.", w:{ griffon:1 } },
  star:    { name:"별빛 알",      icon:"✨", d:"레이드 보스가 남긴 빛나는 알. 귀한 사역마가 잘 나와요.", w:{ lizard:20, jelly:20, fox:25, griffon:20, dragon:15 } },
};
const RARE_COLOR = { "흔함":"var(--vellum-dim)", "보통":"var(--mp)", "드묾":"var(--luna)", "전설":"var(--brass)" };
const GATHER_ACTS = ["gather","forest_walk","lake_shore","cliff_nest","explore","ruin_dig"];
let petEdit = null, hatchReveal = null, petFree = null;
const petFarewell = pt => 20 * (pt.lv || 1);   // 풀어줄 때 남기는 작별 선물(금화)
// 도감은 한 번이라도 함께한 종을 기억한다 (풀어줘도 도감에서 사라지지 않게)
function petSeenSync(){ me.petSeen = Array.isArray(me.petSeen) ? me.petSeen : []; for (const p of me.pets || []) if (p && !me.petSeen.includes(p.sp)) me.petSeen.push(p.sp); }
/* ---- 이름 바꾸기 ---- */
const NAME_MAX = 12;
let nameEdit = null, nameErr = "";
function normName(n){ return String(n || "").replace(/\s+/g, " ").trim().toLowerCase(); }
async function renameMe(){
  const v = String($("#me-rename")?.value ?? nameEdit ?? "").replace(/\s+/g, " ").trim();
  nameEdit = v;
  if (!v){ nameErr = "이름을 적어 주세요."; render(); return; }
  if (v.length > NAME_MAX){ nameErr = `이름은 ${NAME_MAX}자까지 쓸 수 있어요.`; render(); return; }
  if (v === me.name){ nameEdit = null; nameErr = ""; render(); return; }
  const old = me.name;
  me.name = v; nameEdit = null; nameErr = "";
  pushLog(`이름을 ‘${old}’에서 ‘${v}’(으)로 바꿈`);
  save(); flushSave(); render(); toast(`이제부터 ‘${v}’(이)라고 불릴 거예요.`);
  // 이번 주 레이드 기록에 남은 이름도 맞춰 둔다
  try { if (online.db && online.uid && typeof raid !== "undefined" && raid.id && typeof myHit === "function" && myHit()) await online.db.doc(`raids/${raid.id}/hits/${online.uid}`).update({ name:v }); } catch(e){}
}
function eggCount(k){ return (me.eggs && me.eggs[k]) || 0; }
function addEgg(k, n=1){ me.eggs = me.eggs || {}; me.eggs[k] = eggCount(k) + n; }
function activePet(){ return (me.pets || []).find(x => x.id === me.petActive) || null; }
function petNeed(lv){ return 50 * lv; }
function petGain(n){
  const pet = activePet(); if (!pet || pet.lv >= PET_MAX_LV) return;
  pet.exp += n;
  while (pet.lv < PET_MAX_LV && pet.exp >= petNeed(pet.lv)){ pet.exp -= petNeed(pet.lv); pet.lv++; setTimeout(() => toast(`${PET_SP[pet.sp].icon} ${pet.name}이(가) LV ${pet.lv}이 되었어요!`), 120); }
  if (pet.lv >= PET_MAX_LV) pet.exp = 0;
}
function eggTick(){ if (me.egg && me.egg.prog < me.egg.need){ me.egg.prog++; if (me.egg.prog >= me.egg.need) setTimeout(() => toast("🥚 알이 흔들려요! 사역마 탭에서 부화시켜 주세요."), 150); } }
function petOnActivity(id){
  petGain(10); eggTick();
  const pet = activePet();
  if (pet && pet.sp === "squirrel" && GATHER_ACTS.includes(id) && Math.random()*100 < 20 + pet.lv*5){
    const g = rollMats(1 + Math.floor(Math.random()*2), { moss:1, water:1, dust:1, nectar:1 }); addMats(g);
    return `${pet.name}이(가) ${matSummary(g)}을(를) 물어 왔어요`;
  }
  return "";
}
function pickWeighted(w){ const tot = Object.values(w).reduce((a,b)=>a+b,0); let r = Math.random()*tot; for (const k in w){ r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; }
function applyPet(f){
  const pet = activePet(); if (!pet) return;
  f.pet = { sp:pet.sp, lv:pet.lv, name:pet.name };
  if (pet.sp === "griffon") f.stats.agi += 2 + pet.lv;
  if (pet.sp === "fox") f.critBonus = (f.critBonus || 0) + 3 + pet.lv;
  if (pet.sp === "dragon"){ f.stats.mag += 2 + pet.lv; const h0 = maxHP(f.stats); f.stats.hp += pet.lv; f.mhp += Math.round((maxHP(f.stats) - h0) * clsHp(f.cls)); f.hp = f.mhp; }   // 아기 성룡 2차 상향: 마력 +(2 + 레벨) · 체력 +레벨
}
function petAssist(p, e, sp){
  const pt = p.pet; if (!pt || p.hp <= 0 || e.hp <= 0) return;
  const L = pt.lv, ic = PET_SP[pt.sp].icon;
  if (pt.sp === "cat" && Math.random()*100 < 15 + L*2 && p.hp < p.mhp){ const g = Math.round(p.mhp*.06); p.hp = Math.min(p.mhp, p.hp + g); addLog(`${ic} ${pt.name}이(가) 골골거려 체력 ${g} 회복.`, "p"); }
  if (pt.sp === "lizard" && sp && sp.pow && Math.random()*100 < 10 + L*2){ const n = applyBurn(e, p); addLog(`${ic} ${pt.name}이(가) 불을 뱉었다! ${n > 1 ? `${e.name}에게 화상이 하나 더 붙었다! (지금 ${n}개${n >= BURN_MAX ? " · 최대" : ""})` : `${e.name}이(가) 화상을 입었다.`}`, "p"); }
  // 아기 성룡 상향: 발동 25+3L% → 30+4L%, 방어 감쇠 12/(12+방어) → 20/(20+방어)
  // 2차 상향: 발동 35+4L% · 위력 40+12L · 맞히면 마나 +5
  if (pt.sp === "dragon" && Math.random()*100 < 35 + L*4){
    let dmg = (40 + L*12) * (1 + p.stats.mag/8) * (20/(20 + Math.max(0, e.stats.def || 0))) * rnd(.9, 1.1); if (e.fx.barrier) dmg *= .5; if (e.fx.ember) dmg *= 1 - EMBER_WARD; if (e.fx.gale) dmg *= 1 - GALE_CUT; dmg = Math.max(1, Math.round(dmg));
    e.hp = Math.max(0, e.hp - dmg); if (battle.raid) battle.raid.dealt += dmg; battle.hitTarget = "e";
    p.mp = Math.min(p.mmp, p.mp + 5);
    addLog(`${ic} ${pt.name}의 별의 숨결! ${e.name}에게 ${dmg} 피해. (마나 +5)`, "p");
  }
}
/* ---- 사역마 원정 ---- */
const TRIP_HOURS = [1, 4, 8], TRIP_MAX = 3, TRIP_GOLD_RATE = .6, TRIP_MAT_RATE = .8; // 경제 균형: 원정 금화 ×0.6, 재료 ×0.8
const TRIP_DEST = {
  forest:{ name:"고목 숲",      icon:"🌲", d:"달빛 이끼와 꽃꿀을 잔뜩 물어 와요. 가끔 사역마의 알도", mats:{ moss:3, nectar:2, water:1 }, fav:["squirrel","cat"],
    special(h){ return Math.random() < h * .02 ? (addEgg("normal"), "사역마의 알 1") : ""; } },
  lake:  { name:"별빛 호수",    icon:"🌊", d:"맑은 샘물을 길어 오고, 물속의 별빛 영약을 건져 오기도 해요", mats:{ water:4, dust:1 }, fav:["jelly"],
    special(h){ return Math.random() < h * .04 ? (addItem("elixir", 1), "별빛 영약 1") : ""; } },
  cliff: { name:"바람의 절벽",  icon:"🏔️", d:"별가루를 모아 오고, 그리폰 둥지에서 알을 가져오기도 해요", mats:{ dust:2, moss:1 }, fav:["griffon","owl"],
    special(h){ return Math.random() < h * .015 ? (addEgg("griffon"), "그리폰의 알 1") : ""; } },
  ruins: { name:"무너진 옛 탑", icon:"🏚️", d:"금화를 많이 주워 오고, 잔해 속 전투 물품을 찾기도 해요", mats:{ dust:3, moss:1 }, fav:["fox","lizard","dragon"], gold:1.6,
    special(h){ if (Math.random() >= h * .05) return ""; const id = Math.random() < .5 ? "flash" : "purify"; if (!ITEMS[id]) return ""; addItem(id, 1); return `${ITEMS[id].name} 1`; } },
};
let tripSel = { pid:null, dest:"forest", h:4 }, tripResult = null, tripQuitAsk = null;
function tripOf(pt){ return pt && pt.trip && TRIP_DEST[pt.trip.dest] ? pt.trip : null; }
function tripDone(pt){ const t = tripOf(pt); return !!t && Date.now() >= t.end; }
function tripsOut(){ return (me.pets || []).filter(pt => tripOf(pt)); }
function tripFav(pt, dest){ return TRIP_DEST[dest].fav.includes(pt.sp); }
function tripEst(pt, dest, h){
  const D = TRIP_DEST[dest], f = tripFav(pt, dest) ? 1.3 : 1, lvB = 1 + .05 * (pt.lv - 1);
  return { mats:Math.max(1, Math.round(h * 1.5 * lvB * f * TRIP_MAT_RATE)), gold:Math.round(h * (10 + pt.lv * 3) * f * (D.gold || 1) * TRIP_GOLD_RATE), exp:h * 25, fav:f > 1 };
}
function startTrip(){
  const pt = (me.pets || []).find(x => x.id === tripSel.pid), D = TRIP_DEST[tripSel.dest], h = TRIP_HOURS.includes(tripSel.h) ? tripSel.h : 4;
  if (!pt || !D || tripOf(pt)) return;
  if (tripsOut().length >= TRIP_MAX){ toast(`원정은 한 번에 ${TRIP_MAX}마리까지 보낼 수 있어요.`); return; }
  const now = Date.now(); pt.trip = { dest:tripSel.dest, start:now, end:now + h*3600000, h };
  let note = "";
  if (me.petActive === pt.id){ me.petActive = null; note = " 데리고 다니던 사역마라 잠시 곁을 떠나요."; }
  pushLog(`${pt.name}을(를) ${D.name}으로 원정 보냄 (${h}시간)`);
  tripSel.pid = null; tripResult = null;
  save(); render(); toast(`${PET_SP[pt.sp].icon} ${pt.name}이(가) ${D.name}으로 떠났어요. ${h}시간 뒤에 돌아와요.${note}`);
}
// 원정 중도 포기: 사역마는 바로 돌아오지만 재료·금화·성장은 하나도 얻지 못한다
function quitTrip(pid){
  const pt = (me.pets || []).find(x => x.id === pid); if (!pt || !tripOf(pt) || tripDone(pt)) return;
  const D = TRIP_DEST[pt.trip.dest]; delete pt.trip; tripQuitAsk = null; tripResult = null;
  pushLog(`${pt.name}을(를) ${D.name} 원정에서 불러들임 (보상 없음)`);
  save(); render(); toast(`${PET_SP[pt.sp].icon} ${pt.name}을(를) 불러들였어요. 원정 보상은 없어요.`);
}
function claimTrip(pid){
  const pt = (me.pets || []).find(x => x.id === pid); if (!pt || !tripDone(pt)) return;
  const t = pt.trip, D = TRIP_DEST[t.dest], E = tripEst(pt, t.dest, t.h);
  const w = {}; for (const k in D.mats) w[k] = D.mats[k];
  const g = rollMats(E.mats, w); addMats(g);
  const gold = Math.round(E.gold * rnd(.85, 1.15)); me.gold += gold;
  const extra = []; const sp = D.special(t.h); if (sp) extra.push(sp);
  // 사역마 성장
  let up = false;
  if (pt.lv < PET_MAX_LV){ pt.exp += E.exp; while (pt.lv < PET_MAX_LV && pt.exp >= petNeed(pt.lv)){ pt.exp -= petNeed(pt.lv); pt.lv++; up = true; } if (pt.lv >= PET_MAX_LV) pt.exp = 0; }
  delete pt.trip; bump("trip"); bump("trip:" + t.dest);
  const fs = festGain(t.h);
  const lines = [matSummary(g), `금화 +${gold}`, ...extra, `${pt.name} 성장 +${E.exp}${up ? ` · LV ${pt.lv}!` : ""}`];
  if (fs) lines.push(`🌠 별똥별 조각 +${fs}`);
  tripResult = { name:pt.name, icon:PET_SP[pt.sp].icon, dest:D.name, text:lines.join(" · ") };
  pushLog(`${pt.name}이(가) ${D.name} 원정에서 돌아옴 (${lines.slice(0, 2).join(", ")})`);
  save(); render(); toast(`${PET_SP[pt.sp].icon} ${pt.name}이(가) 돌아왔어요!`);
}
function tripPanel(){
  const pets = me.pets || []; if (!pets.length) return "";
  const idle = pets.filter(pt => !tripOf(pt)), out = tripsOut();
  if (!tripSel.pid || !idle.some(p => p.id === tripSel.pid)) tripSel.pid = idle[0] ? idle[0].id : null;
  const pt = pets.find(p => p.id === tripSel.pid), D = TRIP_DEST[tripSel.dest], E = pt ? tripEst(pt, tripSel.dest, tripSel.h) : null, full = out.length >= TRIP_MAX;
  return `<div class="panel stack trippanel">
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">🧭 사역마 원정</span><span class="muted" style="font-size:12.5px">원정 중 ${out.length} / ${TRIP_MAX}마리</span></div>
    <p class="muted" style="margin:0;font-size:13px">사역마를 학원 밖으로 보내면 정해진 시간 뒤에 재료와 금화를 물어 와요. 원정 중인 사역마는 데리고 다닐 수 없지만, 다녀오면 그만큼 자라요. 잘 맞는 곳에 보내면 30% 더 많이 가져와요.</p>
    ${tripResult ? `<div class="notice" style="color:var(--vellum)">${tripResult.icon} <b>${esc(tripResult.name)}</b> · ${tripResult.dest}에서 돌아왔어요 <div class="muted" style="font-size:13px;margin-top:2px">${tripResult.text}</div></div>` : ""}
    ${out.length ? `<div class="stack" style="gap:6px">${out.map(p => { const t = p.trip, done = tripDone(p), Dd = TRIP_DEST[t.dest], pctv = Math.min(100, (Date.now() - t.start) / (t.end - t.start) * 100);
      return `<div class="tripline${done ? " done" : ""}"><span>${PET_SP[p.sp].icon} <b>${esc(p.name)}</b> <span class="muted">· ${Dd.icon} ${Dd.name} · ${t.h}시간</span></span>
        ${done ? `<button class="btn mini primary" data-trip-claim="${p.id}">돌아왔어요! 받기</button>` : tripQuitAsk === p.id
          ? `<span class="row" style="gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="muted" style="font-size:12px">지금 부르면 보상이 없어요.</span><button class="btn mini" data-trip-quit="no">계속 보내기</button><button class="btn mini danger" data-trip-quit="${p.id}">불러들이기</button></span>`
          : `<span class="row" style="gap:8px;align-items:center"><span class="muted num" style="font-size:12.5px">${fmtLeft(t.end - Date.now())} 남음</span><button class="linkbtn" data-trip-quit-ask="${p.id}" style="font-size:12px;color:var(--hp)">중도 포기</button></span>`}
        ${done ? "" : `<div class="gauge" style="height:4px;flex-basis:100%"><i style="width:${pctv}%;background:var(--luna)"></i></div>`}</div>`; }).join("")}</div>` : ""}
    ${idle.length ? `<div class="stack" style="gap:8px">
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><span class="muted" style="font-size:13px">보낼 사역마</span>
        ${idle.map(p => `<button class="pick" data-trip-pet="${p.id}" aria-pressed="${tripSel.pid === p.id}" style="padding:4px 10px"><span class="t">${PET_SP[p.sp].icon} ${esc(p.name)} <span class="muted num" style="font-size:11.5px">LV ${p.lv}</span></span></button>`).join("")}</div>
      <div class="chips wide">${Object.entries(TRIP_DEST).map(([k, Dx]) => `<button class="pick" data-trip-dest="${k}" aria-pressed="${tripSel.dest === k}"><span class="t">${Dx.icon} ${Dx.name}${pt && tripFav(pt, k) ? ` <span style="color:var(--brass);font-size:12px">★ 잘 맞아요</span>` : ""}</span><span class="d">${Dx.d} · 좋아하는 사역마: ${Dx.fav.map(s => PET_SP[s] ? PET_SP[s].icon : "").join(" ")}</span></button>`).join("")}</div>
      <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:13px">원정 시간</span>
        ${TRIP_HOURS.map(h => `<button class="pick" data-trip-h="${h}" aria-pressed="${tripSel.h === h}" style="padding:4px 12px"><span class="t num">${h}시간</span></button>`).join("")}</div>
      ${E ? `<div class="notice" style="font-size:13px">${D.icon} <b style="color:var(--brass);font-weight:600">${D.name} · ${tripSel.h}시간</b> <span class="muted">· 재료 약 ${E.mats}개 · 금화 약 ${E.gold} · 사역마 성장 +${E.exp}${E.fav ? " · ★ 잘 맞는 곳 (+30%)" : ""}</span></div>` : ""}
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-trip-go="1" ${!pt || full ? "disabled" : ""}>${full ? `한 번에 ${TRIP_MAX}마리까지` : pt ? `${esc(pt.name)} 보내기` : "보낼 사역마가 없어요"}</button></div>
    </div>` : `<p class="muted" style="margin:0;font-size:13px">모든 사역마가 원정을 떠났어요.</p>`}
  </div>`;
}
let tripNotified = new Set();
setInterval(() => {
  if (!me || !me.pets) return;
  for (const p of me.pets) if (tripDone(p) && !tripNotified.has(p.id + ":" + p.trip.end)){ tripNotified.add(p.id + ":" + p.trip.end); toast(`${PET_SP[p.sp].icon} ${p.name}이(가) ${TRIP_DEST[p.trip.dest].name}에서 돌아왔어요! 사역마 탭에서 받아 주세요.`); renderTabs(); if (tab === "pet" && !battle) render(); }
}, 15000);

function petView(){
  const pets = me.pets || [], act = activePet(), egg = me.egg;
  if (hatchReveal){ const P = PET_SP[hatchReveal.sp]; return `<section class="stack"><div class="panel stack hatch" style="text-align:center">
      <div class="label">부화</div><div class="hatchpic" aria-hidden="true">${P.icon}</div>
      <h2 style="font-size:26px">${P.name}</h2><div style="color:${RARE_COLOR[P.rare]};font-size:13px">${P.rare}</div>
      <p class="muted" style="margin:0 auto;max-width:46ch">${P.d}</p>
      <div style="font-size:13.5px">능력 · ${P.eff(1)}</div>
      <label class="stack" style="gap:4px;max-width:320px;margin:6px auto 0;text-align:left"><span class="label">이름을 지어 주세요</span>
        <input type="text" id="pet-name" maxlength="12" placeholder="예: 별이" value="${esc(hatchReveal.name)}" style="max-width:none"></label>
      <div><button class="btn primary" data-pet="welcome">함께하기</button></div>
    </div></section>`; }
  const eggRows = Object.keys(EGGS).filter(k => eggCount(k) > 0);
  return `<section class="stack">
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">사역마</span><span class="muted" style="font-size:12.5px">${pets.length} / ${PET_SLOTS}마리</span></div>
      <p class="muted" style="margin:0">함께하는 사역마는 활동할 때마다 같이 자라고, 전투와 탐험을 도와줘요. 한 번에 한 마리만 데리고 다닐 수 있어요.</p>
    </div>
    <div class="grid2">
      <div class="panel stack">
        <span class="label">부화장</span>
        ${egg ? `<div class="eggbox"><span class="eggpic${egg.prog >= egg.need ? " shake" : ""}" aria-hidden="true">${EGGS[egg.kind].icon}</span>
            <div style="flex:1;min-width:0"><b>${EGGS[egg.kind].name}</b><div class="muted" style="font-size:12.5px">${egg.prog >= egg.need ? "알이 흔들려요! 곧 깨어날 것 같아요." : `학원 지도에서 활동할 때마다 따뜻해져요 · ${egg.prog} / ${egg.need}`}</div>
            <div class="gauge" style="height:5px;margin-top:4px"><i style="width:${egg.prog/egg.need*100}%;background:var(--brass)"></i></div></div></div>
          ${egg.prog >= egg.need ? `<button class="btn primary" data-pet="hatch" ${pets.length >= PET_SLOTS ? "disabled" : ""}>${pets.length >= PET_SLOTS ? "사역마 자리가 꽉 찼어요" : "부화시키기"}</button>` : ""}`
        : `<p class="muted" style="margin:0;font-size:13px">품고 있는 알이 없어요.</p>`}
        <div class="stack" style="gap:6px"><span class="label">가진 알</span>
          ${eggRows.length ? eggRows.map(k => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;font-size:13.5px"><span>${EGGS[k].icon} ${EGGS[k].name} <span class="num muted">×${eggCount(k)}</span><br><span class="muted" style="font-size:12px">${EGGS[k].d}</span></span>
            <button class="btn mini" data-pet-incubate="${k}" ${egg ? "disabled" : ""}>품기</button></div>`).join("")
          : `<p class="muted" style="margin:0;font-size:12.5px">알은 매점(사역마의 알 · 금화 500)에서 사거나, 바람의 절벽 둥지·무너진 옛 탑 발굴에서 가끔 찾을 수 있어요. 레이드 토벌 보상으로 별빛 알이 나오기도 해요.</p>`}
        </div>
      </div>
      <div class="panel stack">
        <span class="label">함께하는 사역마</span>
        ${act ? `<div class="row" style="gap:12px;align-items:center"><span class="petpic big" aria-hidden="true">${PET_SP[act.sp].icon}</span>
            <div><b style="font-family:var(--f-display);font-size:18px">${esc(act.name)}</b> <span class="lvl">LV ${act.lv}</span>
            <div class="muted" style="font-size:12.5px">${PET_SP[act.sp].name} · <span style="color:${RARE_COLOR[PET_SP[act.sp].rare]}">${PET_SP[act.sp].rare}</span></div></div></div>
          <div style="font-size:13.5px">${PET_SP[act.sp].eff(act.lv)}</div>`
        : `<p class="muted" style="margin:0">아직 데리고 다니는 사역마가 없어요.</p>`}
      </div>
    </div>
    ${tripPanel()}
    ${pets.length ? `<div class="pets">${pets.map(pt => { const P = PET_SP[pt.sp], on = pt.id === me.petActive, max = pt.lv >= PET_MAX_LV, tr = tripOf(pt);
      return `<div class="petcard${on ? " on" : ""}">
        <div class="row" style="gap:10px;align-items:center"><span class="petpic" aria-hidden="true">${P.icon}</span>
          <div style="min-width:0;flex:1">${petEdit === pt.id ? `<div class="row" style="gap:4px;flex-wrap:nowrap"><input type="text" id="pet-rename" maxlength="12" value="${esc(pt.name)}" style="max-width:none;padding:4px 8px"><button class="btn mini primary" data-pet-rename="${pt.id}">저장</button></div>`
            : `<b>${esc(pt.name)}</b> <span class="lvl">LV ${pt.lv}</span>`}
            <div class="muted" style="font-size:12px">${P.name} · <span style="color:${RARE_COLOR[P.rare]}">${P.rare}</span></div></div></div>
        <div style="font-size:12.5px">${P.eff(pt.lv)}</div>
        <div><div class="row" style="justify-content:space-between;font-size:11.5px" class="muted"><span class="muted">성장</span><span class="num muted">${max ? "MAX" : `${pt.exp} / ${petNeed(pt.lv)}`}</span></div>
          <div class="gauge" style="height:4px"><i style="width:${max ? 100 : pt.exp/petNeed(pt.lv)*100}%;background:var(--brass)"></i></div></div>
        <div class="row" style="gap:4px;flex-wrap:wrap">
          ${tr ? `<span class="chip" style="margin:0">🧭 ${TRIP_DEST[tr.dest].name} ${tripDone(pt) ? "· 돌아왔어요" : "원정 중"}</span>` : `<button class="btn mini ${on ? "" : "primary"}" data-pet-pick="${pt.id}">${on ? "함께하는 중" : "데리고 다니기"}</button>`}
          <button class="btn mini" data-pet-feed="${pt.id}" ${matCount("nectar") > 0 && !max ? "" : "disabled"}>꽃꿀 주기 <span class="muted">(성장 +30)</span></button>
          ${petEdit === pt.id ? "" : `<button class="linkbtn" data-pet-edit="${pt.id}" style="font-size:12px">이름 바꾸기</button>`}
          ${tr || petFree === pt.id ? "" : `<button class="linkbtn" data-pet-free="${pt.id}" style="font-size:12px;color:var(--muted)">풀어주기</button>`}
        </div>
        ${petFree === pt.id ? `<div class="stack" style="gap:6px;padding:8px 10px;border:1px dashed var(--line);border-radius:10px;font-size:12.5px">
          <span>${esc(pt.name)}을(를) 자연으로 풀어줄까요? 풀어준 사역마는 <b>다시 돌아오지 않아요.</b> 성장(LV ${pt.lv})도 함께 사라져요.<br><span class="muted">떠나며 작별 선물로 금화 ${petFarewell(pt)}을(를) 남겨요. 도감 기록은 그대로 남아요.</span></span>
          <div class="row" style="gap:6px"><button class="btn mini danger" data-pet-free-ok="${pt.id}">풀어주기</button><button class="btn mini" data-pet-free-no="1">취소</button></div></div>` : ""}
      </div>`; }).join("")}</div>` : ""}
    <div class="panel stack"><span class="label">사역마 도감</span>
      <div class="petdex">${Object.entries(PET_SP).map(([k,P]) => { const has = (me.pets||[]).some(x => x.sp === k) || (me.petSeen || []).includes(k);
        return `<div class="pd${has ? "" : " unk"}"><span class="petpic" aria-hidden="true">${has ? P.icon : "?"}</span><div><b>${has ? P.name : "???"}</b><div style="font-size:11.5px;color:${RARE_COLOR[P.rare]}">${P.rare}</div></div></div>`; }).join("")}</div>
    </div>
  </section>`;
}
function petClick(d){
  if (d.petIncubate){ if (me.egg || eggCount(d.petIncubate) <= 0) return; me.eggs[d.petIncubate]--; me.egg = { kind:d.petIncubate, prog:0, need:EGG_NEED }; save(); render(); toast(`${EGGS[d.petIncubate].name}을(를) 품기 시작했어요. 활동 ${EGG_NEED}번이면 깨어나요.`); return; }
  if (d.pet === "hatch"){ const egg = me.egg; if (!egg || egg.prog < egg.need || (me.pets||[]).length >= PET_SLOTS) return;
    const sp = pickWeighted(EGGS[egg.kind].w); me.egg = null; hatchReveal = { sp, name:"" }; bump("hatch"); if (sp === "dragon") bump("hatchDragon"); save(); render(); return; }
  if (d.pet === "welcome" && hatchReveal){ const nm = ($("#pet-name")?.value || "").trim() || PET_SP[hatchReveal.sp].name;
    me.pets = me.pets || []; const id = "p" + Date.now().toString(36);
    me.pets.push({ id, sp:hatchReveal.sp, name:nm.slice(0,12), lv:1, exp:0, born:Date.now() });
    if (!me.petActive) me.petActive = id;
    pushLog(`사역마 ${PET_SP[hatchReveal.sp].name} '${nm}' 부화`); hatchReveal = null; save(); render(); toast(`${nm}와(과) 함께하게 됐어요!`); return; }
  if (d.petPick){ const pk = (me.pets || []).find(x => x.id === d.petPick); if (pk && tripOf(pk)){ toast("원정 중인 사역마는 데리고 다닐 수 없어요."); return; } me.petActive = me.petActive === d.petPick ? null : d.petPick; save(); render(); return; }
  if (d.petFeed){ const pt = (me.pets||[]).find(x => x.id === d.petFeed); if (!pt || matCount("nectar") <= 0 || pt.lv >= PET_MAX_LV) return;
    me.mats.nectar--; const keep = me.petActive; me.petActive = pt.id; petGain(30); me.petActive = keep; save(); render(); toast(`${pt.name}이(가) 꽃꿀을 맛있게 먹었어요.`); return; }
  if (d.petFree){ petFree = d.petFree; render(); return; }
  if (d.petFreeNo){ petFree = null; render(); return; }
  if (d.petFreeOk){ const i = (me.pets || []).findIndex(x => x.id === d.petFreeOk), pt = me.pets && me.pets[i]; petFree = null;
    if (!pt){ render(); return; }
    if (tripOf(pt)){ toast("원정 중인 사역마는 풀어줄 수 없어요. 돌아온 뒤에 다시 해 주세요."); render(); return; }
    petSeenSync(); me.pets.splice(i, 1);
    if (me.petActive === pt.id) me.petActive = null;
    const g = petFarewell(pt); me.gold += g;
    pushLog(`사역마 ${PET_SP[pt.sp].name} '${pt.name}'을(를) 자연으로 풀어줌`);
    save(); render(); toast(`${PET_SP[pt.sp].icon} ${pt.name}이(가) 고마웠다는 듯 돌아보고는 숲으로 떠났어요. (작별 선물 금화 +${g})`); return; }
  if (d.petEdit){ petEdit = d.petEdit; render(); const el = $("#pet-rename"); if (el){ el.focus(); el.select(); } return; }
  if (d.petRename){ const pt = (me.pets||[]).find(x => x.id === d.petRename); const v = ($("#pet-rename")?.value || "").trim(); if (pt && v) pt.name = v.slice(0,12); petEdit = null; save(); render(); return; }
}
