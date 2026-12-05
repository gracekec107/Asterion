/* ============ 전투 ============ */
function makeFighter(src, isPlayer){
  const s = src.stats;
  const c = clsOf(src), mhp = Math.round(maxHP(s)*clsHp(c)), mmp = maxMP(src.level, c);
  return { name:src.name, house:src.house, level:src.level, cls:c, stats:clone(s),
    hp:mhp, mhp, mp:mmp, mmp,
    spells: spellsFor(src.house, src.level, clsOf(src)), trait: fixTrait(src.trait), awaken: awkOf(src), fx:{}, guard:false, isPlayer };
}
const _makeFighter = makeFighter;
makeFighter = function(src, isPlayer){ const f = _makeFighter(src, isPlayer); if (isPlayer && src === me){ applyWeapon(f); applyGear(f); applyPet(f); applyFood(f); f.mast = mastMap(); } return f; };
// 음식 효과 (정원과 부엌): 최대 체력 %, 매 턴 마나 회복, 주문 피해 %
function applyFood(f){ if (typeof foodOn !== "function" || !foodOn()) return;
  const hp = foodEff("hp"), mp = foodEff("mp"), dmg = foodEff("dmg");
  if (hp){ f.mhp = Math.round(f.mhp * (1 + hp)); f.hp = f.mhp; }
  if (mp) f.mpRegen = (f.mpRegen || 0) + mp;
  if (dmg) f.foodDmg = dmg; }
function monsterFor(level, poolId){
  const pool = (poolId && MONSTER_POOLS[poolId]) || MONSTERS;
  const m = pool[Math.floor(Math.random()*pool.length)];
  const lvl = Math.max(1, level + (Math.random()<.3 ? 1 : 0) - (Math.random()<.3 ? 1 : 0));
  const base = HOUSES[m.house].base, st = {};
  for (const k in base) st[k] = Math.round(base[k] + (lvl-1)*1.6 + rnd(-1,1.5));
  st.hp = Math.round(st.hp*0.85);
  return { name:m.name, house:m.house, level:lvl, stats:st };
}
function startBattle(kind, foe, pre){
  if (me) dexAdd("mon", foe.name);
  battle = { kind, foe:foe, p:makeFighter(me,true), e:makeFighter(foe,false), log:[], turn:1, over:false, result:null, phase:"wait" };
  addLog(`전투 시작! 상대는 ${foe.name} (LV ${foe.level}).`, "s");
  const {p, e} = battle;
  // pre: 첫 턴을 정하기 전에 능력치·효과를 덧입힐 때 (금지된 실험실의 축복·저주 등). 늦게 넣으면 첫 턴 속박·민첩 변화가 빠진다
  if (pre) pre(p, e);
  // 첫 턴은 양자리가 먼저 (둘 다 양자리면 민첩 순), 2턴부터는 언제나 민첩 순
  const aP = p.trait==="aries", aE = e.trait==="aries";
  const pFirst = aP !== aE ? aP : effAgi(p) === effAgi(e) ? Math.random()<.5 : effAgi(p) > effAgi(e);
  battle.first = pFirst ? "player" : "enemy";
  addLog(pFirst ? `${p.name}이(가) 더 빨랐다! 먼저 행동한다.` : `${e.name}이(가) 더 빨랐다! 상대가 먼저 움직인다.`, "s");
  render();
  startTurn(battle.first, true);
}
function addLog(text, cls){ battle.log.push({text, cls}); }
function scrollLog(){ const l = $(".log"); if (l) l.scrollTop = l.scrollHeight; }

function effAgi(f){ return f.stats.agi * (f.fx.slow ? 0.6 : 1); }
let supportTo = null;
const BURN_TURNS = 3, BURN_MAX = 5;
// 화상 위력: 주문과 같은 방식으로 건 사람의 마력에 비례. 매 턴 위력 20 × (1 + 마력 ÷ 8), ÷ (12 + 타는 쪽의 방어)
// 화상 피해 (운영자 지정): 화상 하나마다 매 턴 0.13 × 위력 30 × (1 + 건 사람의 마력 ÷ 8). 방어와 관계없다 (11/15: 위력 15 → 30, 피해 2배)
const BURN_POW = 30, BURN_K = 0.13;
// 화상 하나의 매 턴 피해 = 0.13 × 30 × (1 + 건 사람 마력 ÷ 8)  (방어와 관계없음 · 20:25 변경을 되돌림)
function burnRaw(mag, def){ return BURN_K * BURN_POW * (1 + Math.max(0, Number(mag) || 0) / 8); }
function burnDmg(mag, def){ return Math.max(1, Math.round(burnRaw(mag, def))); }
// 화상: 걸 때마다 따로 하나씩 붙고(최대 5개) 각자 3턴 뒤에 꺼진다. 이미 붙은 화상의 턴은 늘지 않는다. 피해는 스택마다
// 화상은 한 번 걸 때마다 따로따로 붙는다: 각 화상은 자기만의 3턴을 갖고, 끝나면 그 화상만 사라진다 (최대 5개)
// f.fx.burns = [{ t:남은 턴, mag:건 사람의 마력, by:가크룩스 이름 }]. f.fx.burn(가장 긴 남은 턴)·burnN(개수)는 화면·AI용 요약
function burnList(f){
  if (!f || !f.fx) return [];
  if (!Array.isArray(f.fx.burns)){   // 예전 방식(스택 하나로 묶인 화상)에서 넘어온 경우
    f.fx.burns = f.fx.burn > 0 ? Array.from({ length:Math.max(1, Math.min(BURN_MAX, f.fx.burnN || 1)) }, () => ({ t:f.fx.burn, mag:Number(f.fx.burnMag) || 0, by:f.fx.burnBy || null })) : [];
  }
  if (f.fx.burns.length > BURN_MAX) f.fx.burns = f.fx.burns.sort((x, y) => y.t - x.t).slice(0, BURN_MAX);   // 여러 개 붙던 예전 데이터는 가장 오래 남은 하나만
  return f.fx.burns;
}
function burnSync(f){
  const L = burnList(f).filter(b => b.t > 0); f.fx.burns = L;
  if (L.length){ f.fx.burn = Math.max(...L.map(b => b.t)); f.fx.burnN = L.length; f.fx.burnMag = Math.max(...L.map(b => b.mag || 0)); }
  else { delete f.fx.burn; delete f.fx.burnN; delete f.fx.burnMag; delete f.fx.burns; }
}
function burnStacks(f){ return burnList(f).filter(b => b.t > 0).length; }
function applyBurn(d, a, k){
  const L = burnList(d), mag = (a && a.stats && a.stats.mag) || 0, by = burnMark(a);
  for (let i = 0; i < Math.max(1, k || 1); i++){
    L.push({ t:BURN_TURNS, mag, by });
    if (L.length > BURN_MAX){ L.sort((x, y) => x.t - y.t); L.shift(); }   // 넘치면 가장 먼저 꺼질 화상을 밀어낸다
  }
  d.fx.burns = L;
  const pyra = L.slice().reverse().find(b => b.by); d.fx.burnBy = pyra ? pyra.by : null;
  burnSync(d);
  return L.length;
}
function burnTick(f){
  const L = burnList(f), n = L.length, def = Math.max(0, (f.stats && f.stats.def) || 0);
  const d = Math.max(1, Math.round(L.reduce((t, b) => t + burnRaw(b.mag, def), 0)));
  L.forEach(b => { b.t--; }); burnSync(f);
  return { d, n };
}
// 전투 중 버프·디버프 태그를 누르면 효과 설명
function fxTipText(tag){
  const t = tag.textContent.trim(), n = (t.match(/(\d+)\s*$/) || [])[1], left = n ? ` <span class="muted">(남은 ${n}턴)</span>` : "";
  const R = [
    [/^화상/, () => `<b>🔥 화상</b><br>매 턴 차례가 시작될 때 불에 타 ${(tag.title.match(/\d+/) || [""])[0] ? `<b>${tag.title.match(/\d+/)[0]}</b> ` : ""}피해를 받아요. 방어로 줄어들지 않고, 하나씩 따로 쌓여요(최대 ${BURN_MAX}개).${left}`],
    [/^정화/, () => `<b>💧 정화</b><br>정화의 물 기운이 감돌아요. 화상·중독·둔화·속박 같은 새 상태이상에 걸리지 않아요.${left}`],
    [/^둔화/, () => `<b>🐌 둔화</b><br>민첩이 40% 줄어요. 행동 순서가 밀리고 공격을 피하기 어려워져요.${left}`],
    [/^속박/, () => `<b>⛓ 속박</b><br>다음 차례에 아무 행동도 할 수 없어요. 한 번 차례를 넘기면 풀려요.`],
    [/^중독/, () => `<b>☠ 중독</b><br>매 턴 차례가 시작될 때 최대 체력의 5%만큼 피해를 받아요.${left}`],
    [/^(축전|강화)/, () => `<b>⚡ 축전</b><br>모아 둔 번개로 공격 주문의 피해가 30% 늘어요. 남은 공격 ${n || 1}번 동안 유지돼요.`],
    [/^장막/, () => `<b>🛡 장막</b><br>받는 피해가 절반으로 줄어요.${left}`],
    [/^쌍성 공명/, () => `<b>✧ 쌍성 공명</b><br>주문 피해가 ${Math.round((TWIN_POW - 1) * 100)}% 늘어요.${left}`],
    [/난기류/, () => `<b>난기류</b><br>다음 내 차례가 올 때까지 받는 피해가 ${Math.round(GALE_CUT * 100)}% 줄어요. 속박 주문이 적중했지만 속박이 걸리지 않았을 때 생겨요.`],
    [/^불꽃 외피/, () => `<b>❤️‍🔥 불꽃 외피</b><br>받는 피해가 ${Math.round(EMBER_WARD * 100)}% 줄어요.${left}`],
    [/^결계/, () => `<b>🔰 결계</b><br>다음에 받는 공격의 피해를 크게 줄여요(기본 60%, 천칭자리는 더). 내 차례가 다시 오면 사라져요.`],
    [/^쓰러짐/, () => `<b>💫 쓰러짐</b><br>쓰러져서 행동할 수 없어요.`],
  ];
  const hit = R.find(([re]) => re.test(t)); return hit ? hit[1]() : "";
}
function fxTipHide(){ const el = document.getElementById("fxtip"); if (el) el.hidden = true; }
document.addEventListener("click", ev => {
  const tag = battle && ev.target.closest(".tags .tag.bad, .tags .tag.good"), el = document.getElementById("fxtip");
  if (!el) return;
  const html = tag ? fxTipText(tag) : "";
  if (!html){ el.hidden = true; return; }
  el.innerHTML = html; el.hidden = false;
  const r = tag.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12), y = r.bottom + 8;
  if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 8);
  el.style.left = x + "px"; el.style.top = y + "px";
  clearTimeout(fxTipHide.t); fxTipHide.t = setTimeout(fxTipHide, 6000);
});
addEventListener("scroll", fxTipHide, { passive:true });
function burnTag(f){
  const L = burnList(f).filter(b => b.t > 0); if (!L.length) return "";
  return L.slice().sort((x, y) => y.t - x.t).map(b => `<span class="tag bad" title="매 턴 ${burnDmg(b.mag || 0, (f.stats && f.stats.def) || 0)} 피해">화상 ${b.t}</span>`).join("");
}
// 가크룩스탑 「잉걸불의 생명」: 내가 붙인 화상이 타오를 때마다 그 피해의 80%만큼 내 체력 회복
const EMBER_LIFE = .8, EMBER_WARD = .2;   // 작열하는 의지 「불꽃 외피」: 3턴 동안 받는 피해 −20%
function burnMark(a){ return a && a.house === "pyra" ? a.name : null; }
function emberHeal(f, dmg){
  const by = f.fx && f.fx.burnBy; if (!by || !battle) return;
  const src = [...(battle.f ? Object.values(battle.f) : [battle.p, battle.ally]), battle.e].find(x => x && x !== f && x.name === by && x.house === "pyra" && x.hp > 0);
  if (!src || src.hp >= src.mhp) return;
  const g = Math.max(1, Math.round(dmg * EMBER_LIFE)); src.hp = Math.min(src.mhp, src.hp + g);
  addLog(`🔥 잉걸불의 생명 · ${src.name}이(가) 타오르는 불길에서 체력 ${g} 회복.`, src.isPlayer ? "p" : "e");
}
const MB_CHANCE = .75;   // 이마이 마나 흡수: 공격이 적중하면 75% 확률로 발동
const GALE_CUT = .2;   // 미모사 「난기류」: 속박 주문이 적중했는데 속박이 걸리지 않으면(빗나가면 없음) 다음 내 차례까지 받는 피해 −20% (30% → 25% → 20%)
const TWIN_TURNS = 3, TWIN_POW = 1.3;   // 쌍성의 장막을 쓴 아크룩스 본인: 다음 내 차례 3번 동안 위력 +30%
const HEAL_CD = 2;         // 회복 주문(쌍성의 축복 등)을 쓴 뒤 다시 쓸 수 없는 내 차례 수
function spCd(f, sp){ return (f && f.cd && sp && f.cd[sp.id]) || 0; }
function cdTick(f){ if (f && f.cd) for (const k in f.cd){ if (f.cd[k] > 0) f.cd[k]--; if (!f.cd[k]) delete f.cd[k]; } }
// 회피 = clamp( 6 + 1.8 × √(내 민첩 − 0.5 × 상대 민첩) + 고정 보너스, 5, 70 )
// 고정 보너스 = 물고기자리 + 장비(그림자 망토·그리폰 깃털 귀걸이) 회피. √ 안이 0보다 작으면 0으로 본다.
// 회피율 (피하는 쪽 기준)
//  학생: 6 + 2.3 × √(내 민첩 − 0.5 × 상대 민첩) + 고정 보너스, 최소 5% · 최대 70%
//  적:   (내 민첩 − 공격하는 상대 민첩) × FOE_EVADE_K + 6% + 고정 보너스, 최소 3% · 최대 50%
const EVADE_LO = 5, EVADE_HI = 70, FOE_EVADE_LO = 3, FOE_EVADE_HI = 50, FOE_EVADE_K = 0.8;   // 적 회피 기울기 (예전 1.8)
function evadeChance(d, a){
  const fixed = (d.trait === "pisces" ? tv("pisces", d) : 0) + (d.evadeBonus || 0);
  if (!d.isPlayer) return clamp((effAgi(d) - effAgi(a)) * FOE_EVADE_K + 6 + fixed, FOE_EVADE_LO, FOE_EVADE_HI);
  const base = Math.max(0, effAgi(d) - .5 * effAgi(a));
  return clamp(6 + 2.3 * Math.sqrt(base) + fixed, EVADE_LO, EVADE_HI);
}
const TRUE_PIERCE = .5;   // '방어 무시' 주문이 무시하는 방어 비율 (100% → 70% → 50%)
const SUPPORT_FX = ["guard","focus","heal","buff","barrier","cleanse","bless"];
function isSupport(sp){ return !!sp && !sp.pow && [].concat(sp.fx || []).some(f => SUPPORT_FX.includes(f)); }
function useSpell(a, d, sp){
  const tag = a.isPlayer ? "p" : "e";
  const fxs = [].concat(sp.fx || []), has = f => fxs.includes(f);
  a.mp -= spCost(a, sp);
  if ([].concat(sp.fx || []).includes("heal")){ a.cd = a.cd || {}; a.cd[sp.id] = HEAL_CD + 1; }
  if (sp.once){ a.used = a.used || {}; a.used[sp.id] = true; addLog(`✦ ${a.name}의 궁극기 「${sp.name}」! ✦`, "s"); }
  // 인연의 미궁: 서포트 마법은 팀원에게도 쓸 수 있다 (supportTo가 대상)
  const t = supportTo && supportTo !== a && !sp.pow ? supportTo : a, to = t !== a ? `${t.name}에게 ` : "";
  if (t !== a){
    if (has("guard")){ t.guard = true; t.guardBoost = .025 * (mastLvOf(a, sp) - 1); addLog(`${a.name}이(가) ${t.name}에게 방어 결계를 펼쳐 주었다.`, tag); return; }
    if (has("focus")){ const g = Math.round(t.mmp*.35*mastMul(a, sp)); t.mp = Math.min(t.mmp, t.mp+g); addLog(`${a.name}이(가) ${t.name}에게 마력을 나누어 주었다. ${t.name}의 마나 ${g} 회복.`, tag); return; }
    if (has("heal")){ const g = Math.round(t.mhp*.32*mastMul(a, sp)); t.hp = Math.min(t.mhp, t.hp+g); if (sp.purge) ["burn","burnN","burnMag","burns","slow","stun","poison"].forEach(k => delete t.fx[k]); addLog(`${a.name}의 ${sp.name}! ${t.name}의 ${sp.purge ? "몸이 맑아지고 " : ""}체력 ${g} 회복.`, tag); return; }
    if (has("buff")){ t.fx.empower = 3; addLog(`${a.name}의 ${sp.name}! ${t.name}의 다음 공격 3번의 위력이 30% 오른다.`, tag); }
    if (sp.ward){ t.fx.ember = 3; addLog(`${t.name}의 몸을 불꽃 외피가 감싼다. 3턴 동안 받는 피해 −${Math.round(EMBER_WARD*100)}%.`, tag); }
    if (sp.burnAdd && !sp.pow && d && d !== a && d !== t && d.hp > 0 && !resisted(d)){ const n = applyBurn(d, a, sp.burnAdd); addLog(n > 1 ? `${d.name}에게 화상이 하나 더 붙었다! (지금 ${n}개${n >= BURN_MAX ? " · 최대" : ""})` : `${d.name}이(가) 화상을 입었다.`, tag); }
    if (has("barrier")){ t.fx.barrier = 3; addLog(`${a.name}이(가) ${t.name}에게 ${sp.name}을(를) 펼쳤다. 3턴 동안 받는 피해가 절반이 된다.`, tag); }
    if (sp.twin){ a.fx.twin = TWIN_TURNS + 1; addLog(`✦ 쌍성의 공명 · ${a.name}의 위력이 ${TWIN_TURNS}턴 동안 ${Math.round((TWIN_POW - 1) * 100)}% 오른다.`, tag); }
    if (has("cleanse")){ const g = Math.round(t.mhp*.35*mastMul(a, sp)); if (!sp.noPurge) ["burn","burnN","burnMag","burns","slow","stun","poison"].forEach(k => delete t.fx[k]); t.hp = Math.min(t.mhp, t.hp+g); addLog(sp.noPurge ? `${a.name}의 ${sp.name}! ${t.name}의 체력 ${g} 회복.` : `${a.name}의 ${sp.name}! ${t.name}의 몸이 맑아지고 체력 ${g} 회복.`, tag); }
    if (has("bless")){ const g = Math.round(t.mhp*.7*mastMul(a, sp)); t.hp = Math.min(t.mhp, t.hp+g); t.fx.barrier = 3; addLog(`${t.name}에게 별의 가호가 내린다. 체력 ${g} 회복, 3턴 동안 받는 피해 절반.`, tag); }
    return;
  }
  if (has("guard")){ a.guard = true; a.guardBoost = .025 * (mastLvOf(a, sp) - 1); addLog(`${a.name}이(가) 방어 결계를 펼쳤다.`, tag); return; }
  if (has("focus")){ const g = Math.round(a.mmp*.35*mastMul(a, sp)); a.mp = Math.min(a.mmp, a.mp+g); addLog(`${a.name}이(가) 명상으로 마나 ${g} 회복.`, tag); return; }
  if (has("heal")){ const g = Math.round(a.mhp*.32*mastMul(a, sp)*(a.labHeal || 1)); a.hp = Math.min(a.mhp, a.hp+g); if (sp.purge) ["burn","burnN","burnMag","burns","slow","stun","poison"].forEach(k => delete a.fx[k]); addLog(`${a.name}의 ${sp.name}! ${sp.purge ? "몸이 맑아지고 " : ""}체력 ${g} 회복.`, tag); return; }
  if (sp.id === "mpotion"){ const g = Math.round(a.mmp*.5); a.mp = Math.min(a.mmp, a.mp+g); addLog(`${a.name}이(가) 마나 물약을 마셨다. 마나 ${g} 회복.`, tag); return; }
  if (sp.id === "potion"){ const g = Math.round(a.mhp*.4); a.hp = Math.min(a.mhp, a.hp+g); addLog(`${a.name}이(가) 회복 물약을 마셨다. 체력 ${g} 회복.`, tag); return; }
  if (!sp.pow && sp.id !== "potion" && sp.id !== "mpotion"){
    if (has("buff")){ a.fx.empower = 3; addLog(`${a.name}의 ${sp.name}! 다음 공격 3번의 위력이 30% 오른다.`, tag); }
    if (sp.ward){ a.fx.ember = 3; addLog(`${a.name}의 몸을 불꽃 외피가 감싼다. 3턴 동안 받는 피해 −${Math.round(EMBER_WARD*100)}%.`, tag); }
    if (sp.burnAdd && !sp.pow && d && d !== a && d !== t && d.hp > 0 && !resisted(d)){ const n = applyBurn(d, a, sp.burnAdd); addLog(n > 1 ? `${d.name}에게 화상이 하나 더 붙었다! (지금 ${n}개${n >= BURN_MAX ? " · 최대" : ""})` : `${d.name}이(가) 화상을 입었다.`, tag); }
    if (has("barrier")){ a.fx.barrier = 3; addLog(`${a.name}이(가) ${sp.name}을(를) 펼쳤다. 3턴 동안 받는 피해가 절반이 된다.`, tag); }
    if (sp.twin){ a.fx.twin = TWIN_TURNS + 1; addLog(`✦ 쌍성의 공명 · ${a.name}의 위력이 ${TWIN_TURNS}턴 동안 ${Math.round((TWIN_POW - 1) * 100)}% 오른다.`, tag); }
    if (has("cleanse")){ const g = Math.round(a.mhp*.35*mastMul(a, sp)*(a.labHeal || 1)); if (!sp.noPurge) ["burn","burnN","burnMag","burns","slow","stun","poison"].forEach(k => delete a.fx[k]); a.hp = Math.min(a.mhp, a.hp+g); addLog(sp.noPurge ? `${a.name}의 ${sp.name}! 체력 ${g} 회복.` : `${a.name}의 ${sp.name}! 몸이 맑아지고 체력 ${g} 회복.`, tag); }
    if (has("bless")){ const g = Math.round(a.mhp*.7*mastMul(a, sp)); a.hp = Math.min(a.mhp, a.hp+g); a.fx.barrier = 3; addLog(`${a.name}에게 별의 가호가 내린다. 체력 ${g} 회복, 3턴 동안 받는 피해 절반.`, tag); }
    return;
  }
  let hits = (sp.hits || 1) + ((sp.hits || 1) > 1 && a.labHits ? a.labHits : 0); let total = 0, stunned = false, landed = 0, echoDmg = 0;
  // 쌍둥이자리 메아리: 마지막에 한 번 더 때리지만, 그 한 타는 피해만 준다 (디버프·흡수 같은 부가 효과에는 들어가지 않는다)
  const baseHits = hits;
  if (a.trait === "gemini" && Math.random() < tv("gemini", a)){ hits++; addLog(`쌍둥이자리의 메아리! ${sp.name}이(가) 한 번 더 울린다.`, tag); }
  for (let i=0;i<hits;i++){
    const evade = evadeChance(d, a);
    if (Math.random()*100 < evade){ addLog(`${d.name}이(가) ${sp.name}을(를) 피했다!`, tag); continue; }
    const def = has("true") ? d.stats.def * (1 - TRUE_PIERCE) : has("pierce") ? d.stats.def/2 : d.stats.def;
    let dmg = DMG_K * spPowVs(sp, d) * (a.spellMult||1) * (1 + dmgBonus(a, sp)) * (1 + a.stats.mag/8) * defRatio(a.stats.mag, def) * rnd(.9,1.1);
    // 치명타 확률이 100%를 넘으면, 넘친 1%마다 치명타 피해 +0.2%p (예: 확률 150% → 치명타 피해 +10%p)
    const critP = 5 + a.stats.agi*0.4 + (a.critBonus||0), critOver = Math.max(0, critP - 100);
    const crit = Math.random()*100 < critP;
    // 궁수자리: 치명타 피해 배율 +N%p (기본 150% → 160%, 각성마다 +2%p)
    if (crit) dmg *= (a.critMult || 1.5) + critOver * 0.002 + (a.trait==="sagittarius" ? tv("sagittarius", a) / 100 : 0);
    if (d.guard) dmg *= Math.max(.05, (d.trait==="libra" ? tv("libra", d) : .4) - (d.wardBonus||0) - (d.guardBoost||0));
    dmg *= d.dmgTaken || 1;
    if (d.fx.barrier) dmg *= .5;
    if (d.fx.ember) dmg *= 1 - EMBER_WARD;
    if (d.fx.gale) dmg *= 1 - GALE_CUT;
    if (has("execute") && d.hp <= d.mhp*.3) dmg *= 1.8;
    if (d.trait==="cancer" && d.hp <= d.mhp*.25) dmg *= tv("cancer", d);
    dmg = Math.max(1, Math.round(dmg));
    d.hp = Math.max(0, d.hp - dmg); total += dmg; if (i >= baseHits) echoDmg += dmg;
    // 고목 스태프 +10: 전투마다 한 번, 쓰러질 피해를 받으면 버틴다
    if (d.hp <= 0 && d.lastStand && !d.lastStandUsed){ d.lastStandUsed = true; d.hp = Math.max(1, Math.round(d.mhp * d.lastStand)); addLog(`⟊ 고목 스태프가 뿌리를 내렸다! ${d.name}이(가) 쓰러지지 않고 버텼다. (체력 ${d.hp})`, d.isPlayer ? "p" : "e"); }
    if (battle.raid && !d.isPlayer) battle.raid.dealt += dmg;
    addLog(`${a.name}의 ${sp.name}${hits>1?` (${i+1}타)`:""}! ${d.name}에게 ${dmg} 피해${crit?" · 치명타":""}${d.guard?" · 결계로 경감":""}.`, tag);
    battle.hitTarget = d.isPlayer ? "p" : "e"; landed++;
  }
  // 연타 주문: 모든 타격이 끝나면 총 피해량을 한 줄로 모아 보여 준다
  if (hits > 1 && total > 0) addLog(`${sp.name} 총 피해량 ${total} 피해.${landed < hits ? ` (${hits}타 중 ${landed}타 적중)` : ""}`, tag);
  const fxTotal = total - echoDmg;   // 부가 효과는 메아리 한 타를 뺀 피해로만 따진다
  if (a.labSteal && total > 0 && a.hp > 0){ const g = Math.max(1, Math.round(total * a.labSteal)); a.hp = Math.min(a.mhp, a.hp + g); addLog(`🩸 흡혈 결정: ${a.name}의 체력 ${g} 회복.`, tag); }
  if (fxTotal>0){
    if (has("burn") && !resisted(d)){ const k = Math.max(1, sp.burnAdd || 1) + (a.labBurn || 0), n = applyBurn(d, a, k); addLog(k > 1 ? `${d.name}에게 화상 ${k}개가 한꺼번에 붙었다! (지금 ${n}개${n >= BURN_MAX ? " · 최대" : ""})` : n > 1 ? `${d.name}에게 화상이 하나 더 붙었다! (지금 ${n}개${n >= BURN_MAX ? " · 최대" : ""})` : `${d.name}이(가) 화상을 입었다.`, tag); }
    if (has("slow") && !resisted(d)){ d.fx.slow = 3; addLog(`${d.name}의 움직임이 둔해졌다.`, tag); }
    if (has("stun") && (sp.stunSure || Math.random() < .4) && !resisted(d)){ d.fx.stun = 1; stunned = true; addLog(`${sp.name}이(가) ${d.name}을(를) 묶었다!`, tag); }
    if (has("mpburn") && (a.labMb || Math.random() < MB_CHANCE)){ const m = Math.min(d.mp, Math.round(d.mmp*(sp.mb || .35))); d.mp -= m;   // 상대 전체(최대) 마나의 % (남은 마나보다 많이 빼앗지는 못한다)
      if (sp.mb){ a.mp = Math.min(a.mmp, a.mp + m); addLog(`${d.name}의 마나 ${m}을(를) 그림자가 빼앗아 ${a.name}에게 옮겼다.`, tag); }
      else addLog(`${d.name}의 마나 ${m}이(가) 그림자에 빨려 들어갔다.`, tag); }
    if (has("bless")){ const g = Math.round(a.mhp*.4); a.hp = Math.min(a.mhp, a.hp+g); a.fx.barrier = 3; addLog(`별의 가호! ${a.name} 체력 ${g} 회복, 3턴 장막.`, tag); }
    if (a.trait === "scorpio" && Math.random() < tv("scorpio", a) && !resisted(d)){ d.fx.poison = 2; addLog(`전갈의 독침! ${d.name}이(가) 중독됐다.`, tag); }
    if (a.trait === "ophiuchus"){ const g = Math.max(1, Math.round(fxTotal*tv("ophiuchus", a))); a.hp = Math.min(a.mhp, a.hp+g); }
    if (has("drain") && !(a.aoeN > 0)){ const g = Math.round(fxTotal*(sp.dr || .5)*(a.drainMult || 1)); a.hp = Math.min(a.mhp, a.hp+g); addLog(`${a.name}이(가) 생명력 ${g} 흡수.`, tag); }
  }
  if (has("stun") && fxTotal > 0 && !stunned && a.house === "sylva" && a.hp > 0 && !(a.aoeN > 0)){ a.fx.gale = 1; addLog(`속박하지 못한 번개가 소용돌이친다. ${a.name}에게 난기류! 다음 차례까지 받는 피해 −${Math.round(GALE_CUT * 100)}%.`, tag); }
  if (a.fx.empower) a.fx.empower--;
  if (has("buff")){ a.fx.empower = 3; addLog(`⚡ ${a.name}에게 번개가 모인다. 축전! 다음 공격 3번의 위력 +30%.`, tag); }
  // 공격 주문에 붙은 불꽃 외피 (작열하는 의지): 맞히든 빗나가든 몸을 감싼다
  if (sp.ward){ a.fx.ember = 3; addLog(`${a.name}의 몸을 불꽃 외피가 감싼다. 3턴 동안 받는 피해 −${Math.round(EMBER_WARD*100)}%.`, tag); }
}
// 아크룩스탑(수호형) 적의 회복 제한: 전투 하나에서 회복 주문(쌍성의 축복·아크룩스의 가호·영원한 쌍성)을 3번까지,
// 성좌의 그림자·성좌의 탑 전투에서는 5번까지만 쓴다. 다 쓰면 회복 주문을 고르지 않는다.
const ENEMY_HEAL_LIMIT = 3, ENEMY_HEAL_LIMIT_STAR = 5;
const isHealSpell = s => { const f = [].concat(s && s.fx || []); return f.includes("heal") || f.includes("bless"); };
function enemyHealLimit(){ return battle && (battle.kind === "awaken" || battle.kind === "tower") ? ENEMY_HEAL_LIMIT_STAR : ENEMY_HEAL_LIMIT; }
function enemyChoice(e, p){
  const capped = e.house === "undine";
  e.noHeal = capped && (e.healN || 0) >= enemyHealLimit();
  const sp = enemyChoiceBase(e, p);
  if (capped && isHealSpell(sp)){
    e.healN = (e.healN || 0) + 1;
    const left = enemyHealLimit() - e.healN;
    if (left === 0) setTimeout(() => { if (battle && !battle.over) addLog(`${e.name}의 회복 기운이 다했다. 더는 회복하지 못한다.`, "s"); }, 0);
  }
  return sp;
}
function enemyChoiceBase(e, p){
  const usable = e.spells.filter(s => spCost(e, s) <= e.mp && !(s.once && e.used && e.used[s.id]) && !spCd(e, s) && !(e.noHeal && isHealSpell(s)));
  const hasFx = (s, f) => [].concat(s.fx || []).includes(f);
  const heal = usable.find(s => hasFx(s, "heal") || (hasFx(s, "bless") && !s.pow));
  if (heal && e.hp < e.mhp*.38 && Math.random()<.75) return heal;
  const cleanse = usable.find(s => (hasFx(s, "cleanse") && !s.noPurge) || s.purge);
  if (cleanse && (e.fx.burn || e.fx.poison || e.fx.slow) && e.hp < e.mhp*.6 && Math.random() < .5) return cleanse;
  const barrier = usable.find(s => hasFx(s, "barrier"));
  if (barrier && !e.fx.barrier && e.hp < e.mhp*.55 && Math.random() < .35) return barrier;
  const buff = usable.find(s => hasFx(s, "buff") && !s.pow);
  if (buff && !e.fx.empower && Math.random() < .2) return buff;
  if (e.mp < e.mmp*.2 && Math.random()<.45) return COMMON[2];
  if (Math.random()<.08) return COMMON[1];
  const atk = usable.filter(s => s.pow).sort((a,b)=>(b.pow*(b.hits||1))-(a.pow*(a.hits||1)));
  return (Math.random()<.7 ? atk[0] : atk[Math.floor(Math.random()*atk.length)]) || COMMON[0];
}
let TURN_DELAY = 850;
function shakeHit(){
  if (battle && battle.hitTarget){ const el = document.querySelector(`[data-f="${battle.hitTarget}"]`); if (el){ el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); } }
}
function checkEnd(){
  const {p, e} = battle;
  if (p.hp<=0 || e.hp<=0){ endBattle(p.hp>0); render(); return true; }
  return false;
}
// 한 쪽의 차례가 시작될 때: 결계 해제 → 화상·독 → 둔화 감소 → 마나 회복 → 속박이면 차례를 넘김
// 행동 순서는 언제나 민첩 순: 한 턴(두 사람이 한 번씩)이 끝날 때마다 그때의 민첩으로 다음 턴 순서를 다시 정한다
function soloFaster(){ const a = effAgi(battle.p), b = effAgi(battle.e); return a > b ? "player" : b > a ? "enemy" : battle.first; }
function soloNext(justActed){
  if (justActed !== battle.first){ battle.first = soloFaster(); return battle.first; }
  return justActed === "player" ? "enemy" : "player";
}
function startTurn(side, first){
  if (!battle || battle.over) return;
  if (!first && battle.pending && battle.pending !== side) return; // 이미 다른 차례로 넘어갔으면 무시
  battle.pending = null;
  const f = side === "player" ? battle.p : battle.e;
  if (battle.raid && side === battle.first && !first && battle.turn >= battle.raid.limit){ finishRaidFight(true); return; }
  if (side === battle.first && !first) battle.turn++;
  if (side === battle.first) addLog(`— ${battle.turn}턴 —`, "s");
  f.guard = false;
  if (f.fx.burn){ const { d, n } = burnTick(f, battle.raid && !f.isPlayer ? maxHP(f.stats) : f.mhp); f.hp = Math.max(0, f.hp-d); if (battle.raid && !f.isPlayer) battle.raid.dealt += d; addLog(`${f.name}이(가) 화상${n > 1 ? ` ${n}개` : ""}으로 ${d} 피해.`, f.isPlayer?"e":"p"); emberHeal(f, d); }
  if (f.fx.poison){ const d = Math.max(1, Math.round((battle.raid && !f.isPlayer ? maxHP(f.stats) : f.mhp)*.05)); f.hp = Math.max(0, f.hp-d); f.fx.poison--; if (battle.raid && !f.isPlayer) battle.raid.dealt += d; addLog(`${f.name}이(가) 독으로 ${d} 피해.`, f.isPlayer?"e":"p"); }
  // 금지된 실험실: 재생 배양액(매 턴 회복) · 불안정한 촉매/독성 증기(매 턴 체력 잃음)
  if (f.labRegen && !first){ const g = Math.max(1, Math.round(f.mhp * f.labRegen)); f.hp = Math.min(f.mhp, f.hp + g); addLog(`🧪 재생 배양액: ${f.name}의 체력 ${g} 회복.`, f.isPlayer ? "p" : "e"); }
  if (f.labBleed && !first){ const d = Math.max(1, Math.round(f.mhp * f.labBleed)); f.hp = Math.max(0, f.hp - d); addLog(`☢️ ${f.name}의 몸이 실험의 대가로 체력 ${d}을(를) 잃었다.`, f.isPlayer ? "p" : "e"); }
  if (checkEnd()) return;
  if (f.fx.slow) f.fx.slow--;
  if (f.fx.pure) f.fx.pure--;
  if (f.fx.barrier) f.fx.barrier--;
  if (f.fx.twin) f.fx.twin--;
  if (f.fx.gale) f.fx.gale--;
  if (f.fx.ember) f.fx.ember--;
  cdTick(f);
  if (!first) f.mp = Math.max(0, Math.min(f.mmp, f.mp + mpRegenOf(f)));
  const other = side === "player" ? "enemy" : "player";
  if (f.fx.stun){
    f.fx.stun = 0; addLog(`${f.name}은(는) 속박되어 움직일 수 없다.`, f.isPlayer?"p":"e");
    battle.phase = "wait"; render();
    const nx = soloNext(side); battle.pending = nx; persistLocal();
    setTimeout(() => startTurn(nx), TURN_DELAY); return;
  }
  battle.phase = side; render();
  if (side === "player") save();
  if (side === "enemy") setTimeout(enemyAct, TURN_DELAY);
}
function enemyAct(){
  if (!battle || battle.over || battle.phase !== "enemy") return;
  const {p, e} = battle;
  battle.hitTarget = null;
  useSpell(e, p, enemyChoice(e, p));
  if (checkEnd()){ shakeHit(); return; }
  battle.phase = "wait"; render(); shakeHit();
  { const nx = soloNext("enemy"); battle.pending = nx; persistLocal();
    setTimeout(() => startTurn(nx), TURN_DELAY * .6); }
}
function playerTurn(spId){
  if (battle && battle.kind === "duo"){ duoAct(spId); return; }
  if (battle && battle.kind === "rparty"){ rpAct(spId); return; }
  if (!battle || battle.over || battle.phase !== "player") return;
  const {p, e} = battle;
  if (battle.noItems && (spId.startsWith("item:") || spId === "potion" || spId === "mpotion")) return;
  if (spId.startsWith("item:")){
    const id = spId.slice(5), it = ITEMS[id]; if (!it || itemCount(id) <= 0) return;
    me.items[id]--; battle.hitTarget = null;
    addLog(`${p.name}이(가) ${it.name}을(를) 사용했다. ${it.use(p, e)}.`, "p");
    if (checkEnd()) return;
    battle.phase = "wait"; render();
    { const nx = soloNext("player"); battle.pending = nx; persistLocal();
      setTimeout(() => startTurn(nx), TURN_DELAY * .6); } return;
  }
  const sp = spId === "potion" ? {id:"potion", name:"회복 물약"} : spId === "mpotion" ? {id:"mpotion", name:"마나 물약"} : p.spells.find(s => s.id === spId);
  if (!sp || spCost(p, sp) > p.mp || (sp.once && p.used && p.used[sp.id]) || spCd(p, sp)) return;
  if (spId === "potion"){ if (me.potions<=0) return; me.potions--; }
  if (spId === "mpotion"){ if (!(me.manaPotions>0)) return; me.manaPotions--; }
  battle.hitTarget = null;
  useSpell(p, e, sp); mastGain(p, sp);
  petAssist(p, e, sp);
  if (checkEnd()){ shakeHit(); return; }
  battle.phase = "wait"; render(); shakeHit();
  { const nx = soloNext("player"); battle.pending = nx; persistLocal();
    setTimeout(() => startTurn(nx), TURN_DELAY * .6); }
}
// 전투 포기: 혼자 하는 전투에서만. 패배와 똑같이 처리된다 (레이드는 지금까지 준 피해로 도전 종료)
function forfeitBattle(){
  if (!battle || battle.over || battle.kind === "duo" || battle.kind === "rparty") return;
  battle.forfeitAsk = false; battle.pending = null; battle.phase = "wait"; battle.forfeited = true;
  addLog(`${battle.p.name}이(가) 전투를 포기했다.`, "s");
  endBattle(false); render();
}
function endBattle(win){
  if (battle.kind === "raid"){ finishRaidFight(false); return; }
  battle.over = true; battle.result = win;
  const foe = battle.foe;
  if (battle.kind === "train"){
    if (win){
      const mult = battle.deep ? 1.6 : (battle.mult || 1);
      const luck = 1 + (battle.p.luck || 0)/100;
      const tau = me.trait==="taurus" ? tv("taurus", me) : 1, exp = Math.round((35 + foe.level*12) * mult * luck * tau), gold = Math.round((15 + foe.level*6) * (me.trait==="taurus"?tv("taurus", me):1) * mult * luck);
      dexAdd("mon", foe.name, "kills"); petGain(15); gainExp(exp); me.gold += gold; addPts(battle.deep ? 25 : Math.round(10 * (battle.mult || 1)) + (battle.mult >= 1.8 ? 2 : 0)); bump("win"); if (battle.deep) bump("deepWin"); if (battle.mimic) bump("mimic");
      addLog(`승리! 경험치 ${exp}, 금화 ${gold} 획득.`, "s");
      let dn = (battle.deep ? 2 : 1) + Math.floor(Math.random()*2);
      const drops = rollMats(dn, {moss:2, dust:3, water:1});
      addMats(drops);
      battle.reward = `경험치 +${exp} · 금화 +${gold} · 재료: ${matSummary(drops)}`;
      { const fs = festGain(battle.deep ? 3 : 2); if (fs) battle.reward += ` · 🌠 조각 +${fs}`; }
      { const lw = lnGain(1); if (lw) battle.reward += ` · ✦ 심지 +${lw}`; }
      pushLog(`${foe.name} 토벌 성공`);
    } else {
      const exp = 10; gainExp(exp); bump("loss");
      addLog(`패배… 의무실로 옮겨졌다. 경험치 ${exp}.`, "s");
      battle.reward = `경험치 +${exp}`;
      pushLog(`${foe.name}에게 패배`);
    }
  } else if (battle.kind === "awaken"){
    finishAwaken(win);
  } else if (battle.kind === "tower"){
    finishTower(win);
  } else if (battle.kind === "lab"){
    finishLab(win);
  } else if (battle.kind === "trial"){
    const t = battle.trial, last = t.stage >= t.foes.length - 1;
    if (win) dexAdd("mon", foe.name, "kills");
    if (win && !last){
      battle.next = true;
      addLog(`${foe.name}을(를) 꺾었다! 하지만 시험은 끝나지 않았다.`, "s");
      battle.reward = `${t.stage+1} / ${t.foes.length} 통과 · 다음 상대: ${t.foes[t.stage+1].name}`;
    } else if (win){
      me.cls = t.to; me.trialCd = 0; addPts(50 * t.to);
      const exp = 120 * t.to * t.to; gainExp(exp);
      addLog(`승급 시험 합격! ${t.to}클래스 「${TIER_NAME[t.to]}」가 되었다.`, "s");
      const ult = SPELLS[me.house].find(x => x.cls === t.to);
      battle.reward = `${t.to}클래스 「${TIER_NAME[t.to]}」 승급 · 경험치 +${exp.toLocaleString()}${ult ? ` · 궁극기 「${ult.name}」 습득!` : ""}`;
      pushLog(`${t.to}클래스 승급!`);
      setTimeout(() => toast(`${t.to}클래스 「${TIER_NAME[t.to]}」가 되었어요!`), 60);
    } else {
      me.trialCd = Date.now() + TIERS[t.to].cd;
      addLog(`승급 시험 불합격… (${t.stage+1}번째 상대에게 패배)`, "s");
      battle.reward = `불합격 · ${fmtCd(TIERS[t.to].cd)} 뒤에 다시 응시할 수 있어요`;
      pushLog(`${t.to}클래스 승급 시험 불합격`);
      bump("loss");
    }
  } else {
    const diff = (foe.rating - me.rating);
    const delta = Math.round(clamp(20 + diff/25, 6, 36));
    const loss = Math.round(clamp(14 - diff/30, 4, 24));
    if (win){ const tau = me.trait==="taurus" ? tv("taurus", me) : 1, dx = Math.round((25 + foe.level*8) * tau), dg = Math.round(20 * tau);   // 황소자리: 경험치·금화 모두
      me.rating += delta; me.wins++; gainExp(dx); me.gold += dg;
      battle.reward = `평점 +${delta} · 경험치 +${dx} · 금화 +${dg}`; pushLog(`${foe.name}와(과)의 결투 승리`); }
    else { me.rating = Math.max(100, me.rating - loss); me.losses++; gainExp(10);
      battle.reward = `평점 −${loss} · 경험치 +10`; pushLog(`${foe.name}와(과)의 결투 패배`); }
    addLog(win ? "결투 승리!" : "결투 패배…", "s");
  }
  levelCheck();
  save();
}
function pushLog(text){ me.log = [{day:today(), text}, ...(me.log||[])].slice(0,12); }
// 처녀자리: 5·10·15…레벨에 닿을 때마다 보너스 1점을 더 받는다. 이미 지난 레벨 몫은 한 번에 채워 준다 (me.virgoPts = 지금까지 받은 수)
function virgoSync(){
  if (!me || me.trait !== "virgo") return 0;
  const owe = Math.floor(me.level / 5) - (me.virgoPts || 0); if (owe <= 0) return 0;
  me.points += owe; me.virgoPts = (me.virgoPts || 0) + owe; return owe;
}
function levelCheck(){
  let ups = 0;
  while (me.exp >= expNeed(me.level)){ me.exp -= expNeed(me.level); me.level++; me.points += 3; ups++;
    const hs = HOUSES[me.house].stat; me.stats[hs]++; }
  const vb = virgoSync();
  if (vb && !ups){ pushLog(`처녀자리의 총명한 눈: 보너스 ${vb}점`); setTimeout(() => toast(`♍ 처녀자리 보너스 ${vb}점을 받았어요. (5레벨마다 +1점)`), 60); }
  if (ups){
    const learned = SPELLS[me.house].filter(s => s.lv === me.level && !s.cls).map(s=>s.name);
    const lvMsg = `레벨 ${me.level} 달성! 보너스 ${3 * ups + vb}점${learned.length?` · 새 주문: ${learned.join(", ")}`:""}`;
    if (battle) battle.levelup = lvMsg; else setTimeout(() => toast(`✦ ${lvMsg}`), 80);
    pushLog(`레벨 ${me.level} 달성`);
  }
}
function raidFoeCard(e){
  const h = HOUSES[e.house], left = Math.max(0, raidLeft() - raidFightDmg()), mx = (raid.doc && raid.doc.maxHp) || 1;
  return `<div class="fighter${!battle.over && battle.phase==="enemy" ? " active" : ""}" data-f="e" style="border-top:2px solid ${h.color}">
    <div class="row" style="justify-content:space-between;align-items:baseline"><h3>${esc(e.name)}</h3><span class="lvl">LV ${e.level}</span></div>
    <div style="font-size:12px" class="muted"><span class="sigil" style="--hc:${h.color}"></span>레이드 보스 · 공유 체력</div>
    <div class="bars"><span>HP</span><div class="gauge"><i style="width:${left/mx*100}%;background:var(--hp)"></i></div><span class="num">${left.toLocaleString()}</span>
      <span>MP</span><div class="gauge"><i style="width:${e.mp/e.mmp*100}%;background:var(--mp)"></i></div><span class="num">${e.mp}/${e.mmp}</span></div>
    <div class="tags">${burnTag(e)}${e.fx.pure?`<span class="tag good">정화 ${e.fx.pure}</span>`:""}${e.fx.slow?`<span class="tag bad">둔화 ${e.fx.slow}</span>`:""}${e.fx.stun?`<span class="tag bad">속박</span>`:""}${e.fx.poison?`<span class="tag bad">중독 ${e.fx.poison}</span>`:""}${e.fx.barrier?`<span class="tag good">장막 ${e.fx.barrier}</span>`:""}${e.fx.twin?`<span class="tag good">쌍성 공명 ${Math.min(TWIN_TURNS, e.fx.twin)}</span>`:""}${e.fx.gale?`<span class="tag good">난기류</span>`:""}${e.fx.ember?`<span class="tag good">불꽃 외피 ${e.fx.ember}</span>`:""}</div>
  </div>`;
}
function battleView(){
  if (battle.kind === "duo") return duoBattleView();
  if (battle.kind === "rparty") return rpBattleView();
  const {p,e} = battle;
  const fighter = (f, key) => { const h = HOUSES[f.house]; return `
    <div class="fighter${!battle.over && ((key==="p" && battle.phase==="player") || (key==="e" && battle.phase==="enemy")) ? " active" : ""}" data-f="${key}" style="border-top:2px solid ${h.color}">
      <div class="row" style="justify-content:space-between;align-items:baseline"><h3>${esc(f.name)}</h3><span class="lvl">${f.cls>1 ? f.cls+"클래스 · " : ""}LV ${f.level}</span></div>
      <div style="font-size:12px" class="muted"><span class="sigil" style="--hc:${h.color}"></span>${h.name}${f.weapon ? ` · ${esc(f.weapon)}` : ""}${f.gearNames ? ` · ${f.gearNames.map(esc).join(" · ")}` : ""}${f.pet ? ` · ${PET_SP[f.pet.sp].icon} ${esc(f.pet.name)}` : ""}</div>
      <div class="bars">
        <span>HP</span><div class="gauge"><i style="width:${f.hp/f.mhp*100}%;background:var(--hp)"></i></div><span class="num">${f.hp}/${f.mhp}</span>
        <span>MP</span><div class="gauge"><i style="width:${f.mp/f.mmp*100}%;background:var(--mp)"></i></div><span class="num">${f.mp}/${f.mmp}</span>
      </div>
      <div class="tags">${burnTag(f)}${f.fx.pure?`<span class="tag good">정화 ${f.fx.pure}</span>`:""}${f.fx.slow?`<span class="tag bad">둔화 ${f.fx.slow}</span>`:""}${f.fx.stun?`<span class="tag bad">속박</span>`:""}${f.fx.poison?`<span class="tag bad">중독 ${f.fx.poison}</span>`:""}${f.fx.empower?`<span class="tag good">축전 ${f.fx.empower}</span>`:""}${f.fx.barrier?`<span class="tag good">장막 ${f.fx.barrier}</span>`:""}${f.fx.twin?`<span class="tag good">쌍성 공명 ${Math.min(TWIN_TURNS, f.fx.twin)}</span>`:""}${f.fx.gale?`<span class="tag good">난기류</span>`:""}${f.fx.ember?`<span class="tag good">불꽃 외피 ${f.fx.ember}</span>`:""}</div>
    </div>`; };
  return `<section class="stack bview">
    <div class="row" style="justify-content:space-between;align-items:center">
      <span class="label">${battle.tower ? `✦ 성좌의 탑 · ${battle.tower.floor}층${towerBoss(battle.tower.floor) ? " · 수호 성좌" : ""} · ${battle.turn}턴` : battle.awaken ? `🌟 성좌 각성의 시련 · ${battle.awaken.to}단계 · ${battle.turn}턴` : battle.raid ? `협동 레이드 · ${battle.turn} / ${battle.raid.limit}턴 · 이번 피해 ${Math.round(raidFightDmg()).toLocaleString()}` : battle.trial ? `${battle.trial.to}클래스 승급 시험 · ${battle.trial.stage+1}/${battle.trial.foes.length} · ${battle.turn}턴` : `지하 미궁 · ${battle.turn}턴`}</span>
      ${battle.over ? "" : `<span class="turnflag ${battle.phase==="player"?"mine":""}">${battle.phase==="player" ? "내 차례" : battle.phase==="enemy" ? "상대의 차례…" : "…"}</span>`}
    </div>
    <div class="arena">${fighter(p,"p")}${battle.raid ? raidFoeCard(e) : fighter(e,"e")}</div>
    <div class="log" aria-live="polite">${battle.log.map(l=>`<div class="${l.cls}">${esc(l.text)}</div>`).join("")}</div>
    ${battle.over ? `<div class="panel stack" style="text-align:center">
        <h2 style="font-size:24px;color:${battle.result?"var(--brass)":"var(--hp)"}">${battle.raid ? "도전 종료" : battle.trial ? (battle.next ? "통과" : battle.result ? "합격" : "불합격") : battle.result?"승리":"패배"}</h2>
        <div>${battle.reward||""}</div>${battle.levelup?`<div style="color:var(--brass)">${battle.levelup}</div>`:""}
        ${battle.next ? `<button class="btn primary" id="next-foe">다음 상대와 싸우기</button>` : `<button class="btn primary" id="leave">돌아가기</button>`}</div>`
    : `<div class="actions">${p.spells.map(s=>`<button class="btn${s.once ? " ult" : ""}${mastLvOf(p, s) > 1 ? " mast" : ""}" data-mast="${mastLvOf(p, s) > 1 ? "★".repeat(mastLvOf(p, s) - 1) : ""}" data-spell="${s.id}" ${spCost(p,s)>p.mp || battle.phase!=="player" || (s.once && p.used && p.used[s.id]) || spCd(p, s)?"disabled":""}>
        <span class="t">${s.once ? "✦ " : ""}${s.name}</span><span class="d">${s.once && p.used && p.used[s.id] ? "이번 전투에서 사용함" : spCd(p, s) ? `쿨타임 · ${spCd(p, s)}턴 뒤에 다시 쓸 수 있어요` : `${s.mp?`마나 ${spCost(p,s)}`:"마나 0"}${s.pow?` · 위력 ${s.pow}${s.hits?`×${s.hits}`:""}`:` · ${spShort(s)}`}`}</span>${spTags(s, p)}</button>`).join("")}
        ${battle.noItems ? `<p class="muted" style="grid-column:1/-1;margin:0;font-size:12.5px">이 시험에서는 물약과 아이템을 쓸 수 없어요.</p>` : `<button class="btn" data-spell="potion" ${me.potions<=0 || battle.phase!=="player"?"disabled":""}><span class="t">회복 물약</span><span class="d">${me.potions}개 · 체력 40%</span></button>
        <button class="btn" data-spell="mpotion" ${!(me.manaPotions>0) || battle.phase!=="player"?"disabled":""}><span class="t">마나 물약</span><span class="d">${me.manaPotions||0}개 · 마나 50%</span></button>
        ${Object.entries(ITEMS).filter(([id]) => itemCount(id) > 0).map(([id,it]) => `<button class="btn" data-spell="item:${id}" ${battle.phase!=="player"?"disabled":""}><span class="t">${it.name}</span><span class="d">${itemCount(id)}개 · ${it.short}</span></button>`).join("")}`}
      </div>
      <div class="row" style="justify-content:flex-end;gap:8px;align-items:center;font-size:12.5px">${battle.forfeitAsk
        ? `<span class="muted">${battle.raid ? "지금까지 준 피해로 도전을 끝낼까요?" : battle.trial ? "포기하면 불합격으로 처리돼요. 정말 포기할까요?" : "포기하면 패배로 처리돼요. 정말 포기할까요?"}</span><button class="btn mini" data-bf="no">아니요</button><button class="btn mini danger" data-bf="yes">포기</button>`
        : `<button class="linkbtn" data-bf="ask" style="font-size:12px;color:var(--hp)">🏳 전투 포기</button>`}</div>`}
  </section>`;
}
