/* ============ 유틸 ============ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rnd = (a,b) => a + Math.random()*(b-a);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const clone = o => JSON.parse(JSON.stringify(o));
let toastTimer;
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.hidden=true, 2600); }

const HP_K = 36;   // 체력 1당 최대 체력 (예전 12)
function maxHP(s){ return 60 + s.hp*HP_K; }
// 최대 마나 = (50 + 레벨 × 3) × (1 + 클래스가 오를 때마다 8%)
const MP_BASE = 50, MP_PER_LV = 3;
function maxMP(lv, c){ lv = Math.max(1, Number(lv) || 1); c = Math.max(1, Number(c) || 1); return Math.round((MP_BASE + lv * MP_PER_LV) * (1 + 0.08 * (c - 1))); }
// 매 턴 마나 회복: 기본 2 + 학생은 클래스마다 +1 (적은 기본 2) + 물병자리(최대 마나의 %)·젤리 사역마·장비 보너스
const MP_REGEN_BASE = 2;
function clsRegen(c){ return Math.max(1, Number(c) || 1); }
function mpRegenOf(f){
  return MP_REGEN_BASE + (f.isPlayer ? clsRegen(f.cls) : 0) + (f.trait === "aquarius" ? Math.max(1, Math.round((f.mmp || 0) * tv("aquarius", f))) : 0)
    + (f.pet && f.pet.sp === "jelly" ? 2 + f.pet.lv : 0) + (f.mpRegen || 0);
}
function spellsFor(house, level, cls){ return [...COMMON, ...SPELLS[house].filter(x => x.lv <= level && (!x.cls || (cls||1) >= x.cls))]; }
function expNeed(level){ const n = level - 1; return 100 + 60*n + 25*n*n; } // LV1 100 · LV2 185 · LV3 320 · LV5 740 · LV10 2665
