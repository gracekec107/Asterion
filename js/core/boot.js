/* ============ 시작 ============ */
me = null;
if (me && (!me.stats || !HOUSES[me.house])) me = null;
if (me && me.trait) me.trait = fixTrait(me.trait);
function migrateTut(){ if (me && !me.tut && (me.level || 1) <= 3 && cnt("actAny") < 5) me.tut = { welcome:true, got:[], v:{}, min:false, done:false }; }
function migrateSpi(){ if (!me || !me.stats || !("spi" in me.stats)) return; const back = Math.max(0, Math.round((Number(me.stats.spi) || 0) - (LEGACY_SPI[me.house] || 5))); delete me.stats.spi; if (back){ me.points = (Number(me.points) || 0) + back; setTimeout(() => { if (me) save(); toast(`정신 능력치가 없어졌어요. 정신에 쌓였던 ${back}점을 능력치 포인트로 돌려드렸어요. 개인실에서 다시 나눠 주세요.`); }, 1800); } else setTimeout(() => { if (me) save(); }, 1800); }
const ESC_TITLE_IDS = ["esc_out","esco1","escotop1","escotop2","escotop3","esco5","esc_lib"];
function migrateNoCharms(){
  if (!me) return; let ch = false;
  if (me.items && me.items.ward){ delete me.items.ward; ch = true; }
  if (me.buffs && me.buffs.luck){ delete me.buffs.luck; ch = true; }
  if (ch) setTimeout(() => { if (me) save(); }, 2000);
}
function migrateNoEsc(){
  if (!me) return; let ch = false;
  if (me.esc){ delete me.esc; ch = true; }
  if (Array.isArray(me.titles) && me.titles.some(t => ESC_TITLE_IDS.includes(t))){ me.titles = me.titles.filter(t => !ESC_TITLE_IDS.includes(t)); ch = true; }
  if (ESC_TITLE_IDS.includes(me.title)){ me.title = null; ch = true; }
  if (me.gear && me.gear.acc && me.gear.acc.bookmark){ delete me.gear.acc.bookmark; ch = true; }
  if (me.gearEq && me.gearEq.acc === "bookmark"){ me.gearEq.acc = null; ch = true; }
  if (me.counts) for (const k of Object.keys(me.counts)) if (/^esc/.test(k)){ delete me.counts[k]; ch = true; }
  if (me.tab === "escape") me.tab = null;
  if (ch) setTimeout(() => { if (me) save(); }, 2000);
}
function migrateTime(){ if (!me) return; delete me.ln; delete me.exam;   /* 끝난 이벤트(가장 긴 밤·신학기 테스트) 진행 데이터 정리 · 칭호와 횟수 기록은 남는다 */
  if (typeof levelCheck === "function" && me.exp >= expNeed(me.level)){ const lv0 = me.level; levelCheck(); if (me.level > lv0) setTimeout(() => { if (me) save(); }, 1500); } migrateTut(); migrateSpi(); migrateNoEsc(); migrateNoCharms(); if (me.trait === "virgo" && typeof virgoSync === "function" && virgoSync()) setTimeout(() => { if (me) save(); toast("♍ 처녀자리 보너스가 생겼어요. 지난 5레벨마다 1점씩 받았어요."); }, 1500); if (!me.enrolledAt) me.enrolledAt = Date.now() - ((me.day||1)-1)*DAY_MS; if (!me.fatigueAt) me.fatigueAt = Date.now(); }
migrateTime();
render();
connect();
