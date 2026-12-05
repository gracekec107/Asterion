/* ============ 실시간 ============ */
const DAY_MS = 86400000, REGEN_MS = 6*60000; // 실제 6분마다 피로 1 회복
// 입학 일차: 한국 시간 자정마다 하루씩 늘어난다 (입학한 날이 1일차)
function kstDayNo(t){ return Math.floor((t + KST) / DAY_MS); }
function schoolDay(enrolledAt){ return enrolledAt ? Math.max(1, kstDayNo(Date.now()) - kstDayNo(enrolledAt) + 1) : 1; }
function today(){ return me && me.enrolledAt ? schoolDay(me.enrolledAt) : (me?.day || 1); }
function fmtLeft(ms){ ms = Math.max(0, ms); const t = Math.ceil(ms/1000), h = Math.floor(t/3600), m = Math.floor(t%3600/60), sec = t%60;
  return h ? `${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}` : `${m}:${String(sec).padStart(2,"0")}`; }
function fmtMin(min){ if (min < 60) return `${min}분`; const h = Math.floor(min / 60), m = min % 60; return m ? `${h}시간 ${m}분` : `${h}시간`; }
function applyRegen(){
  if (!me) return false;
  const now = Date.now();
  if (!me.fatigueAt){ me.fatigueAt = now; return false; }
  const RM = me.trait === "capricorn" ? REGEN_MS / 1.5 : REGEN_MS;   // 염소자리: 피로가 1.5배 빨리 풀린다 (6분 → 4분마다 1)
  const n = Math.floor((now - me.fatigueAt) / RM);
  if (n <= 0) return false;
  me.fatigueAt += n * RM;
  if (me.fatigue <= 0) return false;
  me.fatigue = Math.max(0, me.fatigue - n); return true;
}
function taskDone(){ return me?.task && Date.now() >= me.task.end; }
let notifiedTask = null;
setInterval(() => {
  if (!me) return;
  if (me.lec){ const ll = me.lec.end - Date.now(), le = document.getElementById("lecleft"), lb = document.getElementById("lecbar"), lm = document.getElementById("mlec");
    if (le) le.textContent = fmtLeft(ll); if (lm) lm.textContent = fmtLeft(ll); if (lb) lb.style.width = Math.min(100, (Date.now() - me.lec.start) / (me.lec.end - me.lec.start) * 100) + "%"; }
  if (lecTick()){ if (!battle && !pendingEvent && !bioEdit && !relEdit && tab !== "chat") render(); else renderMeta(); return; }
  if (me.tt && ttTick()){ if (!battle && !pendingEvent && !bioEdit && !relEdit && tab !== "chat") render(); else renderMeta(); return; }
  if (applyRegen()){ save(); if (!battle && !pendingEvent && !bioEdit && !relEdit && tab !== "chat") render(); else renderMeta(); return; }
  const t = me.task; if (!t) return;
  const left = t.end - Date.now();
  const el = document.getElementById("tleft"); if (el) el.textContent = fmtLeft(left);
  const bar = document.getElementById("tbar"); if (bar) bar.style.width = Math.min(100, (Date.now()-t.start)/(t.end-t.start)*100) + "%";
  const hm = document.getElementById("mtask"); if (hm) hm.textContent = left > 0 ? fmtLeft(left) : "완료";
  if (left <= 0 && notifiedTask !== t.start){ notifiedTask = t.start; notify(`task:${t.start}`, "✅", `${ACTS[t.id].name}이(가) 끝났어요`, "학원 지도에서 결과를 확인하세요.", { tab:"day" }, left > -5000 ? "task" : null); toast(`${ACTS[t.id].name}이(가) 끝났어요. 학원 지도에서 결과를 확인하세요.`); if (!battle && !pendingEvent) render(); }
}, 1000);
