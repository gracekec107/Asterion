/* ============ 무기 ============ */
const WEAPON_MAX = 10;
const WEAPONS = {
  orb:   { name:"별빛 오브",   kind:"오브",   price:350, icon:"◉",
    desc:"수정구에 별빛을 가둔 보주. 주문의 힘을 키우고 마나를 넓혀요.",
    stats(L){ return { spell:8 + 3*L, mp:10 + 5*L }; },
    line(L){ const x = this.stats(L); return `주문 위력 +${x.spell}% · 최대 마나 +${x.mp}`; },
    max:"+10 효과: 주문 마나 소모 −20%" },
  staff: { name:"고목 스태프", kind:"스태프", price:300, icon:"⟊",
    desc:"고목 숲의 가지로 깎은 긴 지팡이. 몸을 단단히 지켜 줘요.",
    stats(L){ return { guard:5 + 2*L, hp:20 + 12*L }; },
    line(L){ const x = this.stats(L); return `받는 피해 −${x.guard}% · 최대 체력 +${x.hp}`; },
    max:"+10 효과: 방어 결계로 막는 피해 +15%p · 전투마다 한 번, 쓰러질 피해를 받으면 체력 15%로 버팀" },
  wand:  { name:"유성 완드",   kind:"완드",   price:280, icon:"✧",
    desc:"유성 조각을 박은 짧은 마법봉. 빠르고 날카로워요.",
    stats(L){ return { crit:4 + 1.5*L, agi:1 + L }; },
    line(L){ const x = this.stats(L); return `치명타 확률 +${x.crit}% · 민첩 +${x.agi}`; },
    max:"+10 효과: 치명타 피해 1.5배 → 2배" },
};
// 강화 비용과 성공률 (n = 올리려는 단계)
const ENH_RATE = [0, 100, 95, 90, 80, 70, 60, 50, 40, 30, 20];
function enhCost(n){ return { gold: 40 + 30*n*n, dust: n }; }
function weaponOf(id){ return (me.weapons && me.weapons[id]) || null; }
function equipped(){ const id = me && me.equip; const w = id && weaponOf(id); return w ? { id, lv:w.lv, def:WEAPONS[id] } : null; }
function weaponLabel(id, lv){ return `${lv ? `+${lv} ` : ""}${WEAPONS[id].name}`; }
function applyWeapon(f){
  const w = equipped(); if (!w) return;
  const x = w.def.stats(w.lv);
  f.weapon = weaponLabel(w.id, w.lv);
  if (w.id === "orb"){ f.spellPct = (f.spellPct||0) + x.spell/100; f.mmp += x.mp; f.mp = f.mmp; if (w.lv >= WEAPON_MAX) f.mpCost = .8; }
  if (w.id === "staff"){ f.dmgTaken = 1 - x.guard/100; f.mhp += x.hp; f.hp = f.mhp; if (w.lv >= WEAPON_MAX){ f.wardBonus = .15; f.lastStand = .15; } }
  if (w.id === "wand"){ f.critBonus = x.crit; f.stats.agi += x.agi; if (w.lv >= WEAPON_MAX) f.critMult = 2; }
}
function spCost(f, sp){ return Math.round((sp.mp || 0) * (f.mpCost || 1) * (1 - MAST_MP * (mastLvOf(f, sp) - 1))); }
/* ---- 주문 숙련도: 같은 주문을 쓸수록 위력·효과가 오르고 마나가 덜 든다 ---- */
const MAST_NEED = [0, 20, 60, 150, 300], MAST_MAX = MAST_NEED.length, MAST_POW = .04, MAST_MP = .04;
const MAST_NAMES = ["처음 배운", "익숙한", "손에 익은", "능숙한", "통달한"];
function mastLv(uses){ let L = 1; for (let i = 0; i < MAST_NEED.length; i++) if (uses >= MAST_NEED[i]) L = i + 1; return L; }
function mastUses(id){ return (me && me.mastery && Number(me.mastery[id])) || 0; }
function mastLvOf(f, sp){ return sp && f && f.mast && f.mast[sp.id] ? Math.min(MAST_MAX, Math.max(1, f.mast[sp.id])) : 1; }
function mastMul(f, sp){ return 1 + MAST_POW * (mastLvOf(f, sp) - 1); }
function mastMap(){ const m = {}; for (const k in (me.mastery || {})){ const L = mastLv(me.mastery[k]); if (L > 1) m[k] = L; } return m; }
function mastCount(min){ return Object.values(me.mastery || {}).filter(u => mastLv(u) >= min).length; }
function mastStars(L){ return "★".repeat(L - 1) + "☆".repeat(MAST_MAX - L); }
// 전투에서 주문을 쓰면 숙련도가 오른다 (물약·아이템 제외)
function mastGain(f, sp){
  if (!me || !f || !f.isPlayer || !sp || sp.id === "potion" || sp.id === "mpotion" || !f.spells.some(x => x.id === sp.id)) return;
  me.mastery = me.mastery || {};
  const before = mastLv(mastUses(sp.id)); me.mastery[sp.id] = mastUses(sp.id) + 1; const after = mastLv(me.mastery[sp.id]);
  if (after > before){ addLog(`✦ 「${sp.name}」 숙련도가 올랐다! ${MAST_NAMES[after - 1]} 단계 (위력·효과 +${Math.round(MAST_POW * (after - 1) * 100)}%, 마나 −${Math.round(MAST_MP * (after - 1) * 100)}%) ✦`, "s"); bump("mastUp"); }
}
// 하락 방지선: 이 단계에 있을 때 강화에 실패해도 내려가지 않는다 (무기·장비 공통)
const ENH_GUARD = [5, 8];
function enhDrops(lv){ return lv + 1 >= 6 && !ENH_GUARD.includes(lv); }
function enhRisk(lv){ return lv + 1 < 6 ? "" : ENH_GUARD.includes(lv) ? ` · <span style="color:var(--ok)">🛡 방지선 +${lv} · 실패해도 내려가지 않아요</span>` : ` · <span style="color:var(--hp)">실패하면 1단계 내려가요</span>`; }
const ENH_REFUND = .5;   // 강화 실패 시 돌려주는 금화 비율 (재료는 모두 돌려준다)
let enhResult = null; // { id, ok, from, to }
function weaponsHtml(){
  const ids = Object.keys(WEAPONS);
  return `<div class="panel stack">
    <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">무기</span>
      <span class="muted" style="font-size:12.5px">무기는 하나만 장착할 수 있어요. 강화는 최대 +${WEAPON_MAX}까지. 🛡 하락 방지선 ${ENH_GUARD.map(x => "+" + x).join("·")}</span></div>
    <div class="weapons">${ids.map(id => {
      const W = WEAPONS[id], own = weaponOf(id), lv = own ? own.lv : 0, on = me.equip === id;
      let foot;
      if (!own) foot = `<button class="btn primary" data-wbuy="${id}" ${me.gold >= W.price ? "" : "disabled"}>사기 · 금화 <span class="num">${W.price}</span></button>`;
      else {
        const n = lv + 1, cost = enhCost(n), canPay = me.gold >= cost.gold && matCount("dust") >= cost.dust;
        foot = `<div class="row" style="gap:6px">
            <button class="btn ${on ? "" : "primary"}" data-wequip="${id}" style="flex:1;text-align:center">${on ? "장착 해제" : "장착"}</button></div>
          ${lv < WEAPON_MAX ? `<div class="enh">
            <div class="row" style="justify-content:space-between;font-size:12.5px"><span>+${lv} → <b style="color:var(--brass)">+${n}</b></span><span class="muted">성공률 <b class="num" style="color:${ENH_RATE[n] >= 70 ? "var(--ok)" : ENH_RATE[n] >= 40 ? "var(--warn)" : "var(--hp)"}">${ENH_RATE[n]}%</b></span></div>
            <div class="muted" style="font-size:12px">강화 후: ${W.line(n)}</div>
            <div class="muted" style="font-size:12px">금화 <span class="num" style="color:${me.gold >= cost.gold ? "var(--vellum)" : "var(--hp)"}">${cost.gold.toLocaleString()}</span> · 별가루 <span class="num" style="color:${matCount("dust") >= cost.dust ? "var(--vellum)" : "var(--hp)"}">${matCount("dust")}/${cost.dust}</span>${enhRisk(lv)}</div>
            <button class="btn" data-wenh="${id}" ${canPay ? "" : "disabled"}>+${n} 강화하기</button></div>`
          : `<div class="enh max"><b style="color:var(--brass)">최대 강화 완료!</b><div class="muted" style="font-size:12px">${W.max}</div></div>`}`;
      }
      const res = enhResult && enhResult.id === id ? `<div class="enhres ${enhResult.ok ? "ok" : "bad"}">${enhResult.ok ? `강화 성공! +${enhResult.to}` : enhResult.to < enhResult.from ? `강화 실패… +${enhResult.from} → +${enhResult.to} · 재료와 금화 절반을 돌려받았어요` : `강화 실패… +${enhResult.from} 유지 · 재료와 금화 절반을 돌려받았어요`}</div>` : "";
      return `<div class="weapon${on ? " on" : ""}">
        <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
          <div class="row" style="gap:10px;align-items:center"><span class="wicon" aria-hidden="true">${W.icon}</span>
            <div><div class="muted" style="font-size:11.5px;letter-spacing:.08em">${W.kind}${on ? " · 장착 중" : ""}</div><b style="font-family:var(--f-display);font-size:17px">${own ? weaponLabel(id, lv) : W.name}</b></div></div>
          ${own ? `<span class="wlv num">+${lv}</span>` : ""}</div>
        <div class="muted" style="font-size:12.5px">${W.desc}</div>
        <div style="font-size:13px">${W.line(lv)}</div>
        <div class="wpips">${Array.from({length:WEAPON_MAX}, (_, i) => `<span class="${i < lv ? "on" : ""}"></span>`).join("")}</div>
        ${res}${foot}
      </div>`; }).join("")}</div>
  </div>`;
}
function weaponClick(d){
  if (d.wbuy){ const W = WEAPONS[d.wbuy]; if (!W || weaponOf(d.wbuy) || me.gold < W.price) return;
    me.gold -= W.price; bump("spent", W.price); me.weapons = me.weapons || {}; me.weapons[d.wbuy] = { lv:0 }; if (!me.equip) me.equip = d.wbuy;
    enhResult = null; save(); render(); toast(`${W.name}을(를) 샀어요.${me.equip === d.wbuy ? " 바로 장착했어요." : ""}`); return; }
  if (d.wequip){ if (!weaponOf(d.wequip)) return; me.equip = me.equip === d.wequip ? null : d.wequip; enhResult = null; if (equipped() && gearEq("robe") && gearEq("acc")) bump("fullEquip"); save(); render();
    toast(me.equip ? `${weaponLabel(me.equip, weaponOf(me.equip).lv)}을(를) 장착했어요.` : "무기를 장착 해제했어요."); return; }
  if (d.wenh){ const w = weaponOf(d.wenh); if (!w || w.lv >= WEAPON_MAX) return;
    const n = w.lv + 1, cost = enhCost(n); if (me.gold < cost.gold || matCount("dust") < cost.dust) return;
    me.gold -= cost.gold; me.mats.dust -= cost.dust; bump("enhance");
    const from = w.lv, ok = Math.random()*100 < ENH_RATE[n];
    if (ok){ w.lv = n; bump("enhOk"); if (n >= WEAPON_MAX) bump("enhMax"); }
    else { if (enhDrops(w.lv)) w.lv = Math.max(0, w.lv - 1); me.gold += Math.floor(cost.gold * ENH_REFUND); me.mats.dust = (me.mats.dust || 0) + cost.dust; } // 실패하면 별가루는 모두, 금화는 절반 돌려준다
    enhResult = { id:d.wenh, ok, from, to:w.lv, refund:ok ? null : cost };
    pushLog(ok ? `${WEAPONS[d.wenh].name} +${w.lv} 강화 성공` : `${WEAPONS[d.wenh].name} 강화 실패 (+${w.lv})`);
    save(); render(); toast(ok ? `강화 성공! ${weaponLabel(d.wenh, w.lv)}` : `강화에 실패했어요… 돌려받았어요: 금화 ${Math.floor(cost.gold * ENH_REFUND).toLocaleString()} (절반) · 별가루 ${cost.dust}`); return; }
}
