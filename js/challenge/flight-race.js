/* ============ 🧹 별빛 비행 경주: 매주 바뀌는 코스에서 기록을 겨룬다 ============ */
// 화면 세로 0~100을 '하늘 높이'로 쓰고, 가로도 같은 단위로 그린다 (휴대폰·컴퓨터 모두 같은 코스, 같은 속도)
// 순위: festivals/RACE-<주>/c/<uid>  { n:기록(0.1초 단위), t:기록(ms), name, house, at, rings, hits }
// 고스트: festivals/RACEG-<주>/c/<uid> { n, t, g:[x0,y0,x1,y1,…] } (0.1초마다 위치) — 순위표를 가볍게 하려고 따로 둔다
const RACE_V0 = 70, RACE_LEN = 3300, RACE_VY = 75, RACE_FAT = 5, RACE_DAILY = 3, RACE_SAMPLE = .1;
// 중력: 아무것도 누르지 않으면 빗자루가 점점 빨리 떨어진다 (가속 RACE_G, 최대 RACE_FALL)
const RACE_G = 110, RACE_FALL = 70;
const RACE_RING_R = 6.5, RACE_P_R = 2.4, RACE_STUN = 1.2, RACE_INV = 1.2;
const RACE_VER = "v2";   // 난이도를 바꾸면 올린다 (코스·순위·내 기록이 새로 시작된다)
const RACE_NAMES = ["바람의 절벽 회랑", "고목 숲 상공", "별빛 호수 위 항로", "네 탑 순환로", "번개 구름 협곡", "달빛 지붕 길", "유성우 활주로", "그림자 첨탑 숲"];
const RACE_ZONES = [
  { nm:"학원 지붕 위", top:"#0a0f24", mid:"#1d2a55", bot:"#3a2f55", hill:"#141a33", hill2:"#0f1428" },
  { nm:"고목 숲 위",   top:"#08141a", mid:"#173a3a", bot:"#2b4a35", hill:"#10261f", hill2:"#0b1a16" },
  { nm:"바람의 절벽", top:"#140c22", mid:"#3b2350", bot:"#6a3a4a", hill:"#25182f", hill2:"#1a1123" },
];
// 탑 마법: 한 판에 2번, 한 번 쓰면 8초 뒤에 다시 쓸 수 있다
const RACE_MG_N = 2, RACE_MG_CD = 8;
const RACE_MAGIC = {
  pyra:  { ic:"🔥", nm:"불꽃 분사",   c:"255,140,70",  dur:2.5, d:"2.5초 동안 속도 1.6배 · 쓰는 순간 감전·충돌에서 바로 풀려나요" },
  undine:{ ic:"✨", nm:"별빛 보호막", c:"255,247,214", dur:15,  d:"15초 동안 충돌을 2번까지 막아 줘요" },
  sylva: { ic:"⚡", nm:"번개 길",     c:"120,190,255", dur:5,   d:"5초 동안 빗자루가 고리로 저절로 날아가고 속도 1.25배 · 그동안 지나는 고리마다 질주 게이지가 더 차요" },
  luna:  { ic:"🌑", nm:"그림자 통과", c:"180,150,240", dur:4,   d:"4초 동안 장애물을 그대로 지나가고 속도 1.2배" },
};
const RACE_MEDAL = ["", "🥉 동", "🥈 은", "🥇 금"];
const RACE_MEDAL_RW = [null, { gold:100 }, { mats:{ nectar:3 } }, { dust:5 }];
const RACE_RANK_RW = r => r === 1 ? { gold:800, dust:10, mats:{ nectar:5 } } : r <= 3 ? { gold:500, dust:8, mats:{ nectar:3 } } : r <= 10 ? { gold:250, dust:4 } : null;
const rc = { wid:null, course:null, list:[], unsub:null, prev:null, prevLoading:false, ghostSel:"top", ghosts:{}, run:null, scope:"all", raf:0 };

function raceWid(){ return seasonId(Date.now()) + RACE_VER; }
function racePrevWid(){ return prevSeason() + RACE_VER; }
function myRace(){
  const w = raceWid(); me.race = me.race || {};
  const R = me.race; if (R.wid !== w){ R.wid = w; R.best = 0; R.medal = 0; R.ghost = null; R.rings = 0; R.hits = 0; }
  return R;
}
function raceDay(){ return Math.floor((Date.now() + 9*3600000) / 86400000); }
function raceRunsToday(){ const R = me.race || {}; return R.day && R.day.d === raceDay() ? R.day.n : 0; }
function raceFmt(ms){ if (!(ms > 0)) return "—"; const s = ms / 1000, m = Math.floor(s / 60); return `${m}:${(s - m*60).toFixed(2).padStart(5, "0")}`; }

/* ----- 코스 만들기: 주마다 같은 씨앗 → 모두 같은 코스 ----- */
function raceCourse(wid){
  if (rc.course && rc.course.wid === wid) return rc.course;
  const r = seeded("RACE:" + wid), rings = [], obs = [];
  let y = 50, x = 260;
  while (x < RACE_LEN - 160){ y = Math.max(12, Math.min(88, y + (r()*2 - 1) * 30)); rings.push({ x, y }); x += 70 + r() * 32; }
  const pathY = px => { let a = rings[0]; for (const b of rings){ if (b.x >= px) return a === b ? b.y : a.y + (b.y - a.y) * (px - a.x) / (b.x - a.x); a = b; } return a.y; };
  for (let i = 0; i < rings.length - 1; i++){
    const a = rings[i], b = rings[i + 1], mx = (a.x + b.x) / 2, py = pathY(mx), z = mx < RACE_LEN/3 ? 0 : mx < RACE_LEN*2/3 ? 1 : 2;
    if (r() > [.75, .9, 1][z]) continue;
    // 한 틈에 장애물 하나, 숲·절벽에서는 가끔 두 개 (길 바로 옆까지 바짝 붙는다)
    const n = z && r() < [0, .4, .6][z] ? 2 : 1;
    for (let j = 0; j < n; j++){
      const ox = n === 2 ? mx + (j ? 17 : -17) : mx, oy = pathY(ox), t = r(), side = oy > 50 ? -1 : 1;
      if (t < .3) obs.push({ k:"cloud", x:ox, y:Math.max(8, Math.min(92, oy + side * (11 + r() * 6))), r:7, ph:r() * 6.28 });
      else if (t < .55) obs.push(oy > 50 ? { k:"spire", x:ox, w:6, from:"top", to:oy - 9.5 } : { k:"spire", x:ox, w:6, from:"bot", to:oy + 9.5 });
      else if (t < .8) obs.push({ k:"birds", x:ox, y:Math.max(10, Math.min(90, oy + side * (10 + r() * 4))), amp:8, ph:r() * 6.28 });
      else if (j === 0) obs.push({ k:"gust", x:ox - 18, w:36, push:(r() < .5 ? -1 : 1) * 38 });
    }
  }
  const C = { wid, name:RACE_NAMES[Math.floor(seeded("RN:" + wid)() * RACE_NAMES.length)], rings, obs, len:RACE_LEN, pathY };
  C.counts = { rings:rings.length, cloud:obs.filter(o => o.k === "cloud").length, spire:obs.filter(o => o.k === "spire").length, birds:obs.filter(o => o.k === "birds").length, gust:obs.filter(o => o.k === "gust").length };
  // 메달 기준: 길을 그대로 따라가며 고리를 모두 지나고 질주를 아끼지 않는 '모범 비행'의 기록으로 정한다
  const bot = raceSim(C, null);
  C.bot = bot; C.medals = [0, Math.round(bot * 1.22), Math.round(bot * 1.1), Math.round(bot * 1.03)]; C.min = Math.round(bot * .8);
  rc.course = C; return C;
}
function raceStatsFx(){
  const f = me ? (() => { try { return makeFighter(me, true); } catch(e){ return null; } })() : null, st = f ? f.stats : (me ? me.stats : { agi:0, hp:0 });
  return { spd:1 + Math.min(.06, (st.agi || 0) * .0006), vy:RACE_VY * (1 + Math.min(.1, (st.agi || 0) * .001)), gmax:100 + Math.min(30, Math.round(((me && me.level) || 1) * .5)), stun:RACE_STUN * (1 - Math.min(.3, (st.hp || 0) * .003)) };
}
// 한 틱 진행 (봇 시뮬레이션과 실제 경주가 같은 물리를 쓴다)
function raceNew(C, fx){ return { x:0, y:50, ty:50, t:0, v:RACE_V0, boost:0, g:60, gmax:fx.gmax, combo:0, best:0, rings:0, hits:0, stun:0, inv:0, shield:0, fire:0, magnet:0, ghostT:0, next:0, done:false, dash:false, up:false, dn:false, aim:null, samp:[], sampT:0, fx, mgUsed:false, mgLeft:RACE_MG_N, mgCd:0, mgOn:0, mgMax:1, mgPulse:0, shieldN:0, flash:"", flashT:0, passed:new Set() }; }
function raceStep(C, s, dt){
  const fx = s.fx; s.t += dt;
  // 위아래: 손가락·마우스가 가리키는 높이로, 키보드는 누르는 동안 움직인다
  let vy = 0, ctl = true;
  const mag = s.magnet > 0 && C.rings[s.next];
  if ((s.up || s.dn) && !mag) vy = ((s.dn ? 1 : 0) - (s.up ? 1 : 0)) * fx.vy;
  else if (mag || s.aim != null){ const d = (mag ? C.rings[s.next].y : s.aim) - s.y; vy = Math.max(-fx.vy, Math.min(fx.vy, d * 9)); }
  else ctl = false;
  // 손을 떼면 중력으로 떨어진다. 조종하는 동안에는 떨어지던 힘이 사라진다
  if (ctl) s.fall = 0; else { s.fall = Math.min(RACE_FALL, (s.fall || 0) + RACE_G * dt); vy = s.fall; }
  for (const o of C.obs) if (o.k === "gust" && s.x > o.x && s.x < o.x + o.w) vy += o.push;
  s.y = Math.max(3, Math.min(97, s.y + vy * dt));
  // 속도
  s.boost = Math.max(0, s.boost - .12 * dt);
  const dashing = s.dash && s.g > 0 && s.stun <= 0;
  if (dashing) s.g = Math.max(0, s.g - 55 * dt); else s.g = Math.min(s.gmax, s.g + 2 * dt);
  s.stun = Math.max(0, s.stun - dt); s.inv = Math.max(0, s.inv - dt); s.fire = Math.max(0, s.fire - dt); s.magnet = Math.max(0, s.magnet - dt); s.shield = Math.max(0, s.shield - dt); s.ghostT = Math.max(0, s.ghostT - dt);
  s.mgCd = Math.max(0, (s.mgCd || 0) - dt); s.mgOn = Math.max(0, (s.mgOn || 0) - dt); s.mgPulse = Math.max(0, (s.mgPulse || 0) - dt);
  s.v = RACE_V0 * fx.spd * (1 + Math.min(.35, s.boost)) * (dashing ? 1.35 : 1) * (s.fire > 0 ? 1.6 : 1) * (s.magnet > 0 ? 1.25 : 1) * (s.ghostT > 0 ? 1.2 : 1) * (s.stun > 0 ? .25 : 1);
  const x0 = s.x; s.x += s.v * dt;
  // 고리
  while (C.rings[s.next] && C.rings[s.next].x <= s.x){
    const R = C.rings[s.next];
    if (Math.abs(s.y - R.y) <= RACE_RING_R){ s.rings++; s.combo++; s.best = Math.max(s.best, s.combo); s.boost = Math.min(.35, s.boost + .1); s.g = Math.min(s.gmax, s.g + (s.magnet > 0 ? 15 : 10)); s.passed.add(s.next); if (s.combo >= 3){ s.flash = `✨ ${s.combo}연속 고리!`; s.flashT = 1; } }
    else { s.combo = 0; s.boost = 0; }   // 고리를 놓치면 쌓인 속도 보너스가 사라진다
    s.next++;
  }
  s.flashT = Math.max(0, s.flashT - dt);
  // 장애물
  if (s.inv <= 0 && s.ghostT <= 0 && !s.god){
    for (const o of C.obs){
      if (o.k === "gust" || Math.abs(o.x - s.x) > 12) continue;
      let hit = false;
      if (o.k === "cloud") hit = Math.hypot(o.x - s.x, raceCloudY(o, s.t) - s.y) < o.r + RACE_P_R;
      else if (o.k === "spire") hit = Math.abs(o.x - s.x) < o.w / 2 + RACE_P_R && (o.from === "bot" ? s.y + RACE_P_R > o.to : s.y - RACE_P_R < o.to);
      else if (o.k === "birds"){ const by = o.y + Math.sin(s.t * 3.1 + o.ph) * o.amp; hit = Math.hypot(o.x - s.x, by - s.y) < 2.6 + RACE_P_R || Math.hypot(o.x + 6 - s.x, by + 3 - s.y) < 2.2 + RACE_P_R; }
      if (hit){
        if (s.shield > 0){ s.shieldN = (s.shieldN || 1) - 1; if (s.shieldN <= 0){ s.shield = 0; s.mgOn = 0; } s.inv = .6; s.flash = s.shieldN > 0 ? "✨ 보호막이 막아 줬어요! (1번 더)" : "✨ 보호막이 막아 줬어요!"; s.flashT = 1; }
        else { s.hits++; s.stun = fx.stun; s.inv = RACE_INV; s.combo = 0; s.boost = 0; s.g = Math.max(0, s.g - 15); s.flash = o.k === "cloud" ? "⚡ 감전!" : o.k === "birds" ? "🐦 새 떼와 부딪혔어요" : "🗼 첨탑에 부딪혔어요"; s.flashT = 1; }
        break;
      }
    }
  }
  // 고스트용 기록
  s.sampT += dt; while (s.sampT >= RACE_SAMPLE){ s.sampT -= RACE_SAMPLE; s.samp.push(Math.round(s.x), Math.round(s.y)); }
  if (s.x >= C.len && !s.done){ s.done = true; s.t -= (s.x - C.len) / Math.max(1, s.v); }
  return x0;
}
function raceCloudY(o, t){ return o.y + Math.sin(t * 1.3 + (o.ph || 0)) * 4; }   // 번개 구름은 천천히 오르내린다
// 메달 기준용 '모범 비행': 길을 따라 고리를 모두 지나고, 부딪히지 않는다고 친다
function raceSim(C){
  const s = raceNew(C, { spd:1, vy:RACE_VY, gmax:100, stun:RACE_STUN }), dt = 1/60; s.god = true;
  for (let i = 0; i < 60*240 && !s.done; i++){ s.aim = C.pathY(s.x + 8); s.dash = s.g > 25; raceStep(C, s, dt); }
  return Math.round(s.t * 1000);
}
function raceMedalOf(C, ms){ return ms > 0 ? (ms <= C.medals[3] ? 3 : ms <= C.medals[2] ? 2 : ms <= C.medals[1] ? 1 : 0) : 0; }

/* ----- 순위·고스트 ----- */
function raceWatch(on){
  const db = online.db; if (!db) return;
  const w = raceWid();
  if (on && (!rc.unsub || rc.wid !== w)){
    if (rc.unsub) rc.unsub(); rc.wid = w;
    rc.unsub = db.collection(`festivals/RACE-${w}/c`).onSnapshot(qs => { rc.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); rc.listW = w; raceSync(); if (tab === "race" && !battle && !rc.run) render(); }, e => console.warn("경주 순위를 불러오지 못했어요:", e && e.code));
    if (!rc.prev && !rc.prevLoading){ rc.prevLoading = true;
      Promise.resolve().then(() => db.collection(`festivals/RACE-${racePrevWid()}/c`).get()).then(qs => { rc.prev = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); rc.prevLoading = false; if (tab === "race" && !rc.run) render(); }).catch(() => { rc.prevLoading = false; rc.prev = []; }); }
  } else if (!on && rc.unsub){ rc.unsub(); rc.unsub = null; }
}
// 내 최고 기록이 순위표에 없거나 더 느린 기록으로 올라가 있으면 다시 올린다
// (기록을 올리는 순간 인터넷이 끊겼거나, 예전 속도 검사에 걸려 올라가지 못한 기록을 되살린다)
function raceSync(){
  if (!online.db || !online.uid || !me || rc.run) return;
  const R = myRace(), w = raceWid(); if (rc.listW !== w) return;
  if (!(R.best > 0)){ const m = rc.list.find(x => x.id === online.uid); if (m && m.t > 0){ R.best = m.t; R.ghost = null; } return; }
  const mine = rc.list.find(x => x.id === online.uid);
  if (mine && mine.t > 0 && mine.t < R.best){ R.best = mine.t; R.ghost = null; return; }   // 다른 기기에서 세운 더 빠른 기록으로 맞춘다
  if (mine && mine.t > 0 && mine.t <= R.best) return;
  if (Date.now() - (rc.syncAt || 0) < 30000) return;
  racePush(R.best, { rings:R.rings || 0, hits:R.hits || 0, samp:R.ghost || [] });
}
setInterval(() => { if (rc.pushErr) raceSync(); }, 60000);
function raceSorted(list){ return (list || []).filter(x => x.t > 0).sort((a, b) => a.t - b.t || (a.at || 0) - (b.at || 0)); }
function raceFriends(){ return new Set(accepted().map(f => otherOf(f))); }
function raceScoped(){
  const all = raceSorted(rc.list);
  if (rc.scope === "house") return all.filter(x => x.house === me.house);
  if (rc.scope === "friend"){ const fr = raceFriends(); return all.filter(x => fr.has(x.id) || x.id === online.uid); }
  return all;
}
async function raceGhostLoad(uid){
  if (!uid) return null; const w = raceWid(), k = `${w}:${uid}`;
  if (rc.ghosts[k] !== undefined) return rc.ghosts[k];
  try { const sn = await online.db.doc(`festivals/RACEG-${w}/c/${uid}`).get(); rc.ghosts[k] = sn.exists ? sn.data() : null; } catch(e){ rc.ghosts[k] = null; }
  return rc.ghosts[k];
}
function raceGhostChoices(){
  const all = raceSorted(rc.list), out = [], R = myRace();
  const top = all.find(x => x.id !== online.uid); if (top) out.push({ k:"top", uid:top.id, label:`🏆 ${all.indexOf(top) + 1}위 ${top.name || "학생"} ${raceFmt(top.t)}` });
  const fr = raceFriends(), f = all.find(x => fr.has(x.id)); if (f) out.push({ k:"friend", uid:f.id, label:`친구 ${f.name || "학생"} ${raceFmt(f.t)}` });
  if (R.best && R.ghost) out.push({ k:"me", uid:null, label:`내 최고 기록 ${raceFmt(R.best)}` });
  out.push({ k:"none", uid:null, label:"고스트 없이" });
  return out;
}

/* ----- 경주 화면 (화면 전체를 덮는 창: 지도 화면이 다시 그려져도 경주가 끊기지 않는다) ----- */
async function raceStart(){
  if (!me || rc.run || battle || pendingEvent) return;
  const EXM = rc.examMode, C = EXM ? examFlyCourse() : raceCourse(raceWid()), fx = EXM ? { ...raceStatsFx(), gmax:100 } : raceStatsFx(), s = raceNew(C, fx);
  // 고스트 준비
  const ch = EXM ? [] : raceGhostChoices(), sel = ch.find(c => c.k === rc.ghostSel) || ch[0]; let ghost = null;
  if (sel && sel.k === "me"){ const R = myRace(); ghost = R.ghost ? { name:"내 최고", g:R.ghost, t:R.best } : null; }
  else if (sel && sel.uid){ const gd = await raceGhostLoad(sel.uid); if (gd && Array.isArray(gd.g)) ghost = { name:(rc.list.find(x => x.id === sel.uid) || {}).name || "고스트", g:gd.g, t:gd.t }; }
  const rewarded = !EXM && raceRunsToday() < RACE_DAILY && me.fatigue <= 100 - RACE_FAT;
  rc.run = { C, s, ghost, rewarded, exam:!!EXM, phase:"count", cd:3, paused:false, last:0, res:null };
  raceOverlay(); rc.last = performance.now(); cancelAnimationFrame(rc.raf); rc.raf = requestAnimationFrame(raceLoop);
  if (EXM){ const kk = document.querySelector("#race-ov .racekeys"); if (kk) kk.innerHTML = kk.innerHTML.replace(/<kbd>R<\/kbd>[^·<]*·\s*/, ""); }
}
function raceOverlay(){
  let ov = document.getElementById("race-ov"); if (ov) ov.remove();
  const mg = RACE_MAGIC[me.house] || RACE_MAGIC.pyra, wide = innerWidth >= 900;
  ov = document.createElement("div"); ov.id = "race-ov"; ov.className = "raceov" + (wide ? " wide" : "");
  ov.innerHTML = `
    <div class="racehud"><div><div class="racetime num" id="rh-time">0:00.00</div><div class="raceghost" id="rh-ghost"></div></div>
      <div style="text-align:right"><div id="rh-rings">⭕ 0 / 0</div><div id="rh-speed" style="font-size:12.5px;color:#ffe08a">💨 속도 100%</div></div></div>
    <div class="raceprog"><i id="rh-prog"></i><span id="rh-me">🧙</span><span id="rh-gp" hidden>👻</span></div>
    <div class="racemain"><div class="racestage"><canvas id="race-cv"></canvas><div class="raceflash" id="rh-flash"></div><div class="racecount" id="rh-count">3</div>
        <div class="racetip" id="rh-tip">${wide ? "↑ 키(W)를 누르면 떠오르고, 떼면 떨어져요 · 마우스는 누른 채 위아래로" : "⇅ 화면을 누른 채 위아래로 · 손을 떼면 떨어져요"}</div></div>
      ${wide ? `<aside class="raceside"><div class="label">실시간 순위표 <span class="muted" style="letter-spacing:0;text-transform:none">· 지금 페이스라면</span></div><div id="rh-live"></div>
        <div class="label" style="margin-top:14px">조작</div><div class="racekeys"><kbd>↑</kbd> 떠오르기 · <kbd>↓</kbd> 급강하 · <kbd>Space</kbd> 질주<br><span class="muted">아무것도 안 누르면 떨어져요</span><br><kbd>E</kbd> ${mg.nm} · <kbd>R</kbd> 다시 출발 · <kbd>Esc</kbd> 멈춤</div></aside>` : ""}</div>
    <div class="racectl">
      <button class="racebtn mg" id="rh-mg" style="--hc:${HOUSES[me.house].color}">${mg.ic}<small>${mg.nm}${wide ? " · E" : ""}</small></button>
      <div class="racegauge"><div>질주 게이지</div><div class="bar"><i id="rh-g"></i></div>${wide ? `<div class="muted" style="font-size:11px;margin-top:4px">Space를 누르는 동안 질주</div>` : ""}</div>
      <button class="racebtn ds" id="rh-ds">💨<small>질주</small></button>
    </div>
    <button class="racepause" id="rh-pause" aria-label="멈춤">⏸</button>
    <div class="raceres" id="rh-res" hidden></div>`;
  document.body.appendChild(ov); document.body.classList.add("racing");
  const cv = ov.querySelector("#race-cv");
  const aim = ev => { const r = cv.getBoundingClientRect(); if (rc.run) rc.run.s.aim = Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100)); };
  cv.addEventListener("pointerdown", ev => { cv.setPointerCapture(ev.pointerId); rc.drag = true; aim(ev); });
  cv.addEventListener("pointermove", ev => { if (rc.drag) aim(ev); });
  const release = () => { rc.drag = false; if (rc.run) rc.run.s.aim = null; };   // 손을 떼면 다시 떨어지기 시작한다
  cv.addEventListener("pointerup", release); cv.addEventListener("pointercancel", release);
  const ds = ov.querySelector("#rh-ds"), setDash = v => { if (rc.run) rc.run.s.dash = v; ds.classList.toggle("on", v); };
  ds.addEventListener("pointerdown", ev => { ev.preventDefault(); setDash(true); }); ["pointerup", "pointerleave", "pointercancel"].forEach(t => ds.addEventListener(t, () => setDash(false)));
  ov.querySelector("#rh-mg").addEventListener("click", raceMagic);
  ov.querySelector("#rh-pause").addEventListener("click", () => racePause(true));
  raceResize(); raceGauges();
}
function raceResize(){
  const cv = document.getElementById("race-cv"); if (!cv) return;
  const box = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.height * dpr); cv.style.width = box.width + "px"; cv.style.height = box.height + "px";
}
addEventListener("resize", () => { if (rc.run) raceResize(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && rc.run && rc.run.phase === "go") racePause(true); });
function raceMagic(){
  const run = rc.run; if (!run || run.phase !== "go" || run.paused) return;
  const s = run.s; if (s.mgLeft <= 0 || s.mgCd > 0) return;
  s.mgLeft--; s.mgCd = RACE_MG_CD; s.mgUsed = true;
  const h = me.house, M = RACE_MAGIC[h] || RACE_MAGIC.pyra; s.mgOn = M.dur; s.mgMax = M.dur;
  if (h === "pyra"){ s.fire = M.dur; s.stun = 0; }
  else if (h === "undine"){ s.shield = M.dur; s.shieldN = 2; }
  else if (h === "sylva") s.magnet = M.dur;
  else s.ghostT = M.dur;
  s.flash = `${M.ic} ${M.nm}!`; s.flashT = 1.4; s.mgPulse = .5;
}
function racePause(on){
  const run = rc.run; if (!run || run.phase === "done") return;
  run.paused = on; const res = document.getElementById("rh-res");
  if (on){ res.hidden = false; res.innerHTML = `<div class="racecard"><h3 style="margin:0">⏸ 잠시 멈춤</h3><p class="muted" style="margin:6px 0 12px">경주 시간도 멈춰 있어요.</p>
      <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn primary" data-race="resume">계속 달리기</button><button class="btn" data-race="retry">처음부터</button><button class="btn" data-race="quit">그만두기</button></div></div>`; }
  else { res.hidden = true; rc.last = performance.now(); }
}
function raceClose(){
  cancelAnimationFrame(rc.raf); rc.run = null; rc.drag = false;
  const ov = document.getElementById("race-ov"); if (ov) ov.remove(); document.body.classList.remove("racing");
  render();
}
function raceLoop(now){
  const run = rc.run; if (!run) return;
  let dt = Math.min(1/30, Math.max(0, (now - rc.last) / 1000)); rc.last = now;
  if (!run.paused){
    if (run.phase === "count"){ run.cd -= dt; const el = document.getElementById("rh-count"); if (el){ el.textContent = run.cd > 0 ? Math.ceil(run.cd) : "출발!"; el.hidden = run.cd < -.6; } if (run.cd <= 0) run.phase = "go"; }
    else if (run.phase === "go"){ raceStep(run.C, run.s, dt); if (run.s.done) raceFinish();
      if (run.s.t > .7){ const el = document.getElementById("rh-count"); if (el && !el.hidden) el.hidden = true; } }
  }
  raceDraw(); if (rc.run && rc.run.phase !== "done") raceHud();
  if (rc.run) rc.raf = requestAnimationFrame(raceLoop);
}
function raceGhostAt(G, t){
  if (!G || !G.g || !G.g.length) return null; const i = t / RACE_SAMPLE, k = Math.floor(i), n = G.g.length / 2;
  if (k >= n - 1) return { x:G.g[(n-1)*2], y:G.g[(n-1)*2+1], end:true };
  const f = i - k; return { x:G.g[k*2] + (G.g[k*2+2] - G.g[k*2]) * f, y:G.g[k*2+1] + (G.g[k*2+3] - G.g[k*2+1]) * f };
}
function raceHud(){
  const run = rc.run, s = run.s, C = run.C, $i = id => document.getElementById(id);
  const tEl = $i("rh-time"); if (!tEl) return;
  tEl.textContent = raceFmt(Math.round(s.t * 1000) || 0).replace("—", "0:00.00");
  $i("rh-rings").textContent = `⭕ ${s.rings} / ${C.rings.length}`;
  $i("rh-speed").textContent = `💨 속도 ${Math.round(s.v / RACE_V0 * 100)}%`;
  $i("rh-prog").style.width = Math.min(100, s.x / C.len * 100) + "%"; $i("rh-me").style.left = `calc(${Math.min(100, s.x / C.len * 100)}% - 8px)`;
  const gp = run.ghost && raceGhostAt(run.ghost, s.t), gEl = $i("rh-gp"), gt = $i("rh-ghost");
  if (gp){ gEl.hidden = false; gEl.style.left = `calc(${Math.min(100, gp.x / C.len * 100)}% - 7px)`;
    // 고스트와의 차이: 고스트가 지금 내 위치를 지난 시각과 비교
    let gtAt = null; const n = run.ghost.g.length / 2; for (let k = 0; k < n; k++) if (run.ghost.g[k*2] >= s.x){ gtAt = k * RACE_SAMPLE; break; }
    const diff = gtAt == null ? null : s.t - gtAt; gt.innerHTML = diff == null ? `👻 ${esc(run.ghost.name)}` : `👻 ${esc(run.ghost.name)}보다 <b style="color:${diff > 0 ? "#ff9a8a" : "#8fe0a8"}">${diff > 0 ? "+" : "−"}${Math.abs(diff).toFixed(1)}초</b>`;
  } else { gEl.hidden = true; gt.textContent = run.exam ? "📝 비행 수업 실기" : run.rewarded ? `오늘 보상 ${raceRunsToday() + 1} / ${RACE_DAILY}판째` : "연습 경주 (보상 없음)"; }
  raceGauges();
  { const b = $i("rh-mg"), M = RACE_MAGIC[me.house] || RACE_MAGIC.pyra; if (b){
      const st = s.mgOn > 0 ? `${s.mgOn.toFixed(1)}초` : s.mgLeft <= 0 ? "다 썼어요" : s.mgCd > 0 ? `${Math.ceil(s.mgCd)}초 뒤` : `${M.nm}${innerWidth >= 900 ? " · E" : ""}`;
      const html = `${M.ic}<small>${st}</small><b class="mgn">×${s.mgLeft}</b>`; if (b._h !== html){ b._h = html; b.innerHTML = html; }
      b.disabled = s.mgLeft <= 0 || s.mgCd > 0; b.classList.toggle("on", s.mgOn > 0);
      b.style.setProperty("--cd", s.mgCd > 0 && s.mgLeft > 0 ? `${(1 - s.mgCd / RACE_MG_CD) * 360}deg` : "360deg"); } }
  const fl = $i("rh-flash"); if (fl){ fl.textContent = s.flashT > 0 ? s.flash : ""; fl.style.opacity = Math.min(1, s.flashT * 2); }
  const tip = $i("rh-tip"); if (tip) tip.style.opacity = s.t < 4 ? 1 : 0;
  const live = $i("rh-live");
  if (live && run.exam){ if (!run.liveAt){ run.liveAt = 1; live.innerHTML = `<div class="muted" style="font-size:12.5px">시험 중이라 순위표는 끝난 뒤에 보여요.</div>`; } }
  else if (live && (!run.liveAt || s.t - run.liveAt > .5)){ run.liveAt = s.t;
    const est = s.x > 60 ? s.t / s.x * C.len * 1000 : 0, top = raceSorted(rc.list).filter(x => x.id !== online.uid).slice(0, 6);
    const rows = top.map(x => ({ nm:x.name, h:x.house, t:x.t })); if (est) rows.push({ me:1, nm:me.name, t:est }); rows.sort((a, b) => a.t - b.t);
    live.innerHTML = rows.slice(0, 7).map((x, i) => `<div class="rk${x.me ? " me" : ""}"><span>${x.me ? "▶" : i + 1} · ${esc(x.nm || "학생")}${x.me ? " (나)" : ""}</span><b class="num">${x.me ? "예상 " : ""}${raceFmt(x.t)}</b></div>`).join("") || `<div class="muted" style="font-size:12.5px">아직 이번 주 기록이 없어요. 첫 기록의 주인공이 되어 보세요!</div>`;
  }
}
function raceGauges(){ const run = rc.run; if (!run) return; const g = document.getElementById("rh-g"); if (g) g.style.width = (run.s.g / run.s.gmax * 100) + "%"; }
function raceDraw(){
  const run = rc.run, cv = document.getElementById("race-cv"); if (!run || !cv) return;
  const ctx = cv.getContext("2d"), W = cv.width, H = cv.height, k = H / 100, s = run.s, C = run.C;
  const camX = s.x - (W / k) * .22, sx = x => (x - camX) * k, sy = y => y * k, viewW = W / k;
  const zi = s.x < C.len/3 ? 0 : s.x < C.len*2/3 ? 1 : 2, Z = RACE_ZONES[zi];
  const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, Z.top); gr.addColorStop(.62, Z.mid); gr.addColorStop(1, Z.bot); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  // 별 (먼 배경)
  ctx.fillStyle = "rgba(255,255,255,.7)";
  for (let i = 0; i < 40; i++){ const px = ((i * 97.3 - camX * .15) % (viewW + 20) + viewW + 20) % (viewW + 20) - 10, py = (i * 37.7) % 55; ctx.fillRect(px * k, py * k, Math.max(1, k * .25), Math.max(1, k * .25)); }
  // 산 (가운데 배경)
  const hills = (par, base, amp, col, seedK) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
    for (let px = -20; px <= viewW + 20; px += 6){ const wx = px + camX * par, h = base - (Math.sin(wx * .045 + seedK) * .5 + Math.sin(wx * .017 + seedK * 2) * .5 + 1) * amp; ctx.lineTo(px * k, h * k); }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); };
  hills(.35, 92, 14, Z.hill, 1); hills(.6, 100, 10, Z.hill2, 4);
  // 돌풍
  for (const o of C.obs){ if (o.k !== "gust" || o.x + o.w < camX - 10 || o.x > camX + viewW + 10) continue;
    ctx.strokeStyle = "rgba(159,227,255,.45)"; ctx.lineWidth = Math.max(1, k * .35);
    for (let j = 0; j < 4; j++){ const yy = 20 + j * 18 + ((s.t * o.push * .6) % 18 + 18) % 18 * Math.sign(o.push); ctx.beginPath();
      for (let px = 0; px <= o.w; px += 3){ const X = sx(o.x + px), Y = sy(yy + Math.sin(px * .4 + s.t * 4) * 1.5); px ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); }
    ctx.fillStyle = "rgba(159,227,255,.85)"; ctx.font = `${Math.round(k * 3)}px sans-serif`; ctx.fillText(o.push < 0 ? "돌풍 ↑" : "돌풍 ↓", sx(o.x + 4), sy(o.push < 0 ? 95 : 8)); }
  // 고리
  C.rings.forEach((R, i) => { if (R.x < camX - 10 || R.x > camX + viewW + 10) return;
    const got = s.passed.has(i), miss = i < s.next && !got;
    ctx.lineWidth = k * 1.1; ctx.strokeStyle = got ? "rgba(143,224,168,.55)" : miss ? "rgba(255,255,255,.18)" : "#ffe08a";
    if (!got && !miss){ ctx.save(); ctx.shadowColor = "#c9a24a"; ctx.shadowBlur = k * 3; }
    ctx.beginPath(); ctx.ellipse(sx(R.x), sy(R.y), k * 2.6, k * RACE_RING_R, 0, 0, Math.PI * 2); ctx.stroke(); if (!got && !miss) ctx.restore(); });
  // 장애물 (그림자 통과 중에는 흐릿하게)
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (s.ghostT > 0) ctx.globalAlpha = .28;
  for (const o of C.obs){ if (o.k === "gust" || o.x < camX - 15 || o.x > camX + viewW + 15) continue;
    if (o.k === "cloud"){ const cy = raceCloudY(o, s.t); ctx.fillStyle = "#3b4566"; [[0,0,1],[-.6,.25,.7],[.6,.25,.7]].forEach(([dx, dy, m]) => { ctx.beginPath(); ctx.ellipse(sx(o.x + dx * o.r), sy(cy + dy * o.r), k * o.r * m, k * o.r * .62 * m, 0, 0, 7); ctx.fill(); });
      ctx.strokeStyle = "#ffe86b"; ctx.lineWidth = k * .6; ctx.beginPath(); const lx = sx(o.x), ly = sy(cy + o.r * .45); ctx.moveTo(lx, ly); ctx.lineTo(lx - k * 1.5, ly + k * 3); ctx.lineTo(lx + k * .3, ly + k * 2.8); ctx.lineTo(lx - k, ly + k * 5.5); if (Math.sin(s.t * 9 + o.x) > .2) ctx.stroke(); }
    else if (o.k === "spire"){ ctx.fillStyle = "#2a2440"; ctx.strokeStyle = "#5a4f7a"; ctx.lineWidth = k * .3;
      const x0 = sx(o.x - o.w / 2), w = o.w * k;
      if (o.from === "bot"){ ctx.fillRect(x0, sy(o.to + 3), w, H); ctx.beginPath(); ctx.moveTo(x0 - k * .5, sy(o.to + 3)); ctx.lineTo(sx(o.x), sy(o.to)); ctx.lineTo(x0 + w + k * .5, sy(o.to + 3)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { ctx.fillRect(x0, 0, w, sy(o.to - 3)); ctx.beginPath(); ctx.moveTo(x0 - k * .5, sy(o.to - 3)); ctx.lineTo(sx(o.x), sy(o.to)); ctx.lineTo(x0 + w + k * .5, sy(o.to - 3)); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    else if (o.k === "birds"){ const by = o.y + Math.sin(s.t * 3.1 + o.ph) * o.amp; ctx.font = `${Math.round(k * 5.5)}px sans-serif`; ctx.fillText("🐦", sx(o.x), sy(by)); ctx.font = `${Math.round(k * 4.4)}px sans-serif`; ctx.fillText("🐦", sx(o.x + 6), sy(by + 3)); } }
  ctx.globalAlpha = 1;
  // 번개 길: 다음 고리까지 번개가 이어진다
  if (s.magnet > 0 && C.rings[s.next]){ const R = C.rings[s.next], x1 = sx(s.x), y1 = sy(s.y), x2 = sx(R.x), y2 = sy(R.y);
    ctx.strokeStyle = "rgba(150,210,255,.9)"; ctx.lineWidth = k * .7; ctx.shadowColor = "#7fc0ff"; ctx.shadowBlur = k * 3; ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let j = 1; j < 7; j++){ const f = j / 7; ctx.lineTo(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f + Math.sin(s.t * 40 + j * 2) * k * 2.2); }
    ctx.lineTo(x2, y2); ctx.stroke(); ctx.lineWidth = k * 1.4; ctx.strokeStyle = "rgba(120,190,255,.95)"; ctx.beginPath(); ctx.ellipse(x2, y2, k * 3.2, k * (RACE_RING_R + 1), 0, 0, 7); ctx.stroke(); ctx.shadowBlur = 0; }
  // 결승선
  if (C.len < camX + viewW + 5){ const fx0 = sx(C.len); for (let j = 0; j < 20; j++){ ctx.fillStyle = j % 2 ? "#fff" : "#222"; ctx.fillRect(fx0, j * H / 20, k * 1.6, H / 20); } }
  // 고스트
  const gp = run.ghost && raceGhostAt(run.ghost, s.t);
  if (gp && gp.x > camX - 10 && gp.x < camX + viewW + 10){ ctx.globalAlpha = .42; ctx.font = `${Math.round(k * 7)}px sans-serif`; ctx.fillText("🧹", sx(gp.x), sy(gp.y + 2)); ctx.font = `${Math.round(k * 4.5)}px sans-serif`; ctx.fillText("👻", sx(gp.x + .5), sy(gp.y - 3));
    ctx.font = `${Math.round(k * 2.6)}px sans-serif`; ctx.fillStyle = "#cfd6ff"; ctx.fillText(run.ghost.name, sx(gp.x), sy(gp.y - 8)); ctx.globalAlpha = 1; }
  // 나
  const px = sx(s.x), py = sy(s.y);
  if (s.fire > 0){   // 불꽃 분사: 길게 타오르는 꼬리와 불똥
    const tl = k * (30 + Math.sin(s.t * 30) * 4), g2 = ctx.createLinearGradient(px - tl, 0, px, 0); g2.addColorStop(0, "rgba(255,80,40,0)"); g2.addColorStop(.6, "rgba(255,140,60,.75)"); g2.addColorStop(1, "rgba(255,230,140,.95)");
    ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(px - k * 3, py + k * .2); ctx.quadraticCurveTo(px - tl * .6, py - k * 4, px - tl, py + k * 1.5); ctx.quadraticCurveTo(px - tl * .6, py + k * 7, px - k * 3, py + k * 3); ctx.fill();
    ctx.fillStyle = "#ffd27a"; for (let j = 0; j < 8; j++){ const a = (s.t * 7 + j * 1.7) % 1; ctx.fillRect(px - k * (6 + a * 26), py + k * (1.5 + Math.sin(j * 9 + s.t * 20) * 4 * a), k * .7, k * .7); } }
  if (s.ghostT > 0){ ctx.fillStyle = "rgba(160,120,240,.25)"; ctx.beginPath(); ctx.arc(px, py, k * (7 + Math.sin(s.t * 8)), 0, 7); ctx.fill(); }
  ctx.strokeStyle = s.fire > 0 ? "rgba(255,140,80,.7)" : s.dash && s.g > 0 ? "rgba(255,224,138,.65)" : "rgba(95,168,232,.5)"; ctx.lineWidth = k * 1.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(px - k * 4, py + k * 1.5); ctx.lineTo(px - k * (14 + (s.v / RACE_V0 - 1) * 20), py + k * 1.5); ctx.stroke();
  if (s.shield > 0){ ctx.save(); ctx.shadowColor = "#fff3c4"; ctx.shadowBlur = k * 4; ctx.strokeStyle = "rgba(255,247,214,.95)"; ctx.lineWidth = k * .8; ctx.fillStyle = "rgba(255,247,214,.12)";
    ctx.beginPath(); ctx.arc(px, py, k * (7 + Math.sin(s.t * 6) * .5), 0, 7); ctx.fill(); ctx.stroke(); if ((s.shieldN || 0) > 1){ ctx.beginPath(); ctx.arc(px, py, k * 8.6, 0, 7); ctx.stroke(); } ctx.restore(); }
  ctx.globalAlpha = s.ghostT > 0 ? .45 : (s.inv > 0 && Math.floor(s.t * 12) % 2 ? .4 : 1);
  ctx.font = `${Math.round(k * 7.5)}px sans-serif`; ctx.fillText("🧹", px - k * .5, py + k * 2.2); ctx.font = `${Math.round(k * 6.2)}px sans-serif`; ctx.fillText("🧙", px + k * .8, py - k * 2.2);
  ctx.globalAlpha = 1;
  if (s.stun > 0){ ctx.font = `${Math.round(k * 3.5)}px sans-serif`; ctx.fillText("💫", px, py - k * 7.5); }
  // 마법이 켜져 있는 동안 화면 테두리가 탑 색으로 빛난다 (켜는 순간 번쩍)
  const M = RACE_MAGIC[me.house] || RACE_MAGIC.pyra;
  if (s.mgOn > 0 || s.mgPulse > 0){ const a = Math.min(.55, .25 + (s.mgPulse || 0) * .9), bw = k * 6;
    [[0, 0, W, bw, 0, 0, 0, bw], [0, H - bw, W, bw, 0, H, 0, H - bw], [0, 0, bw, H, 0, 0, bw, 0], [W - bw, 0, bw, H, W, 0, W - bw, 0]].forEach(([x, y, w, h, gx0, gy0, gx1, gy1]) => {
      const g3 = ctx.createLinearGradient(gx0, gy0, gx1, gy1); g3.addColorStop(0, `rgba(${M.c},${a})`); g3.addColorStop(1, `rgba(${M.c},0)`); ctx.fillStyle = g3; ctx.fillRect(x, y, w, h); });
    if (s.mgPulse > 0){ ctx.fillStyle = `rgba(${M.c},${s.mgPulse * .35})`; ctx.fillRect(0, 0, W, H); } }
  ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
}
function raceFinish(){
  const run = rc.run, s = run.s, C = run.C, R = myRace(), ms = Math.round(s.t * 1000);
  run.phase = "done";
  if (run.exam){ examFlyFinish(run); return; }
  const lines = [], prevBest = R.best, newBest = !prevBest || ms < prevBest, medal = raceMedalOf(C, ms), legit = true;   // 속도 제한으로 기록을 거르지 않는다 (운영자 요청)
  bump("raceRun");
  if (run.rewarded){
    R.day = R.day && R.day.d === raceDay() ? { d:R.day.d, n:R.day.n + 1 } : { d:raceDay(), n:1 };
    const rw = { gold:60 + medal * 30, exp:40 + me.level * 2 }; giveRw(rw); addFatigue(RACE_FAT); lines.push(rwText(rw));
  }
  if (legit && medal > (R.medal || 0)){
    for (let m = (R.medal || 0) + 1; m <= medal; m++){ giveRw(RACE_MEDAL_RW[m]); lines.push(`${RACE_MEDAL[m]}메달 첫 달성: ${rwText(RACE_MEDAL_RW[m])}`); if (m === 3) bump("raceGold"); }
    R.medal = medal;
  }
  if (legit && newBest){ R.best = ms; R.ghost = s.samp.slice(); R.rings = s.rings; R.hits = s.hits; racePush(ms, s); }
  pushLog(`비행 경주 ${C.name}: ${raceFmt(ms)}${medal ? ` (${RACE_MEDAL[medal]})` : ""}${newBest && legit ? " · 최고 기록" : ""}`);
  save();
  const all = raceSorted(rc.list.filter(x => x.id !== online.uid).concat(legit && newBest ? [{ id:online.uid, t:ms }] : (R.best ? [{ id:online.uid, t:R.best }] : []))), rank = all.findIndex(x => x.id === online.uid) + 1;
  const res = document.getElementById("rh-res"); if (!res) return;
  res.hidden = false;
  res.innerHTML = `<div class="racecard">
    <div class="label">🏁 결승선 통과 · ${esc(C.name)}</div>
    <div class="racebig num">${raceFmt(ms)}</div>
    <div style="font-weight:700;color:#ffe08a">${medal ? `${RACE_MEDAL[medal]}메달` : "메달 기준까지 조금 더!"}${newBest && legit ? ` · ${prevBest ? `내 최고 기록 −${((prevBest - ms) / 1000).toFixed(2)}초` : "첫 기록!"}` : prevBest ? ` · 내 최고 ${raceFmt(prevBest)}` : ""}</div>
    <div class="row" style="justify-content:center;gap:14px;margin:8px 0;font-size:12.5px;color:var(--vellum-dim);flex-wrap:wrap"><span>⭕ ${s.rings} / ${C.rings.length}</span><span>✨ 최고 ${s.best}연속</span><span>💥 충돌 ${s.hits}번</span>${rank ? `<span>🏆 이번 주 ${rank}위</span>` : ""}</div>
    ${lines.length ? `<div style="font-size:13px">보상: ${lines.join(" · ")}</div>` : `<div class="muted" style="font-size:12.5px">${run.rewarded ? "" : `오늘 보상 경주(${RACE_DAILY}판)를 다 달렸어요. 연습 기록도 순위에는 들어가요.`}</div>`}
    <div class="row" style="gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap"><button class="btn" data-race="quit">나가기</button><button class="btn primary" data-race="retry">다시 달리기${innerWidth >= 900 ? " (R)" : ""}</button></div></div>`;
}
function racePush(ms, s){
  if (!online.db || !online.uid || !me) return;
  const w = raceWid(), base = { n:Math.min(5000, Math.round(ms / 100)), t:ms, name:me.name, house:me.house, at:Date.now() };
  rc.syncAt = Date.now();
  // 다른 기기(또는 다른 창)에서 올린 더 빠른 기록을 덮어쓰지 않도록, 서버 기록을 먼저 확인한다
  const ref = online.db.doc(`festivals/RACE-${w}/c/${online.uid}`);
  Promise.resolve().then(() => ref.get()).then(sn => {
    const cur = sn && sn.exists ? sn.data() : null;
    if (cur && cur.t > 0 && cur.t <= ms){ const R = me.race; if (R && R.wid === w && (!R.best || cur.t < R.best)){ R.best = cur.t; R.ghost = null; } return "skip"; }
    return ref.set({ ...base, rings:s.rings || 0, hits:s.hits || 0 }).then(() => {
      online.db.doc(`festivals/RACEG-${w}/c/${online.uid}`).set({ ...base, g:(s.samp || []).slice(0, 6000) }).then(() => { rc.ghosts[`${w}:${online.uid}`] = { ...base, g:(s.samp || []).slice() }; }).catch(() => {}); });
  })
    .then(() => { rc.pushErr = ""; })
    .catch(e => { rc.pushErr = (e && e.code) || "오류"; console.warn("경주 기록을 올리지 못했어요:", rc.pushErr); toast(`🏁 경주 기록을 순위표에 올리지 못했어요. (${rc.pushErr}) 잠시 뒤 다시 올려 볼게요.`); });
}
function raceRankClaim(){
  const pw = racePrevWid(), R = me.race || {}; if (!rc.prev || R.rkClaim === pw) return null;
  const all = raceSorted(rc.prev), rank = all.findIndex(x => x.id === online.uid) + 1, rw = rank ? RACE_RANK_RW(rank) : null;
  return rw ? { pw, rank, rw } : null;
}
function raceClaimRank(){
  const c = raceRankClaim(); if (!c) return;
  me.race = me.race || {}; me.race.rkClaim = c.pw; giveRw(c.rw); if (c.rank === 1) bump("raceWin"); if (c.rank <= 3) bump("raceTop3");
  pushLog(`비행 경주 지난주 ${c.rank}위 보상`); save(); render(); toast(`🏆 지난주 ${c.rank}위 보상: ${rwText(c.rw)}`);
}
function raceBadge(){ return me && typeof rc !== "undefined" && raceRankClaim() ? 1 : 0; }
document.addEventListener("keydown", ev => {
  const run = rc.run; if (!run) return;
  const k = ev.key, low = k.length === 1 ? k.toLowerCase() : k;
  if (["ArrowUp", "ArrowDown", " ", "w", "s"].includes(low)) ev.preventDefault();
  if (run.phase === "done"){ if (run.exam){ if (k === "Escape"){ raceClose(); rc.examMode = null; } return; } if (low === "r") { raceClose(); raceStart(); } if (k === "Escape") raceClose(); return; }
  if (k === "Escape"){ racePause(!run.paused); return; }
  if (low === "r" && !ev.repeat){ if (run.exam) return; raceClose(); raceStart(); return; }
  if (k === "ArrowUp" || low === "w") run.s.up = true;
  if (k === "ArrowDown" || low === "s") run.s.dn = true;
  if (k === " "){ run.s.dash = true; const b = document.getElementById("rh-ds"); if (b) b.classList.add("on"); }
  if (low === "e" && !ev.repeat) raceMagic();
});
document.addEventListener("keyup", ev => {
  const run = rc.run; if (!run) return; const k = ev.key, low = k.length === 1 ? k.toLowerCase() : k;
  if (k === "ArrowUp" || low === "w"){ run.s.up = false; run.s.aim = null; }
  if (k === "ArrowDown" || low === "s"){ run.s.dn = false; run.s.aim = null; }
  if (k === " "){ run.s.dash = false; const b = document.getElementById("rh-ds"); if (b) b.classList.remove("on"); }
});

/* ----- 경주 탭 ----- */
function raceMiniMap(C){
  const W = 340, Hh = 90, X = x => 8 + x / C.len * (W - 16), Y = y => 6 + y / 100 * (Hh - 12);
  const path = C.rings.map((R, i) => `${i ? "L" : "M"}${X(R.x).toFixed(1)} ${Y(R.y).toFixed(1)}`).join(" ");
  const ic = { cloud:"⛈️", spire:"🗼", birds:"🐦" }, step = Math.max(1, Math.floor(C.obs.length / 7));
  return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="display:block" aria-hidden="true"><rect width="${W}" height="${Hh}" rx="8" fill="#0b0f1c"/>
    <path d="${path}" stroke="#c9a24a" stroke-width="2" fill="none" stroke-dasharray="4 4"/>
    ${C.rings.filter((_, i) => i % 5 === 0).map(R => `<circle cx="${X(R.x)}" cy="${Y(R.y)}" r="4.5" fill="none" stroke="#ffe08a" stroke-width="1.6"/>`).join("")}
    ${C.obs.filter((o, i) => o.k !== "gust" && i % step === 0).map(o => `<text x="${X(o.x)}" y="${Y(o.k === "spire" ? (o.from === "bot" ? 90 : 12) : o.y) + 4}" font-size="11" text-anchor="middle">${ic[o.k]}</text>`).join("")}
    <text x="${W - 12}" y="${Hh / 2 + 4}" font-size="13" text-anchor="middle">🏁</text></svg>`;
}
function raceView(){
  raceWatch(true);
  const C = raceCourse(raceWid()), R = myRace(), M = RACE_MAGIC[me.house] || RACE_MAGIC.pyra, left = Math.max(0, RACE_DAILY - raceRunsToday());
  const ranks = raceScoped(), myRank = raceSorted(rc.list).findIndex(x => x.id === online.uid) + 1, ch = raceGhostChoices(), claim = raceRankClaim();
  const gsel = ch.some(c => c.k === rc.ghostSel) ? rc.ghostSel : ch[0].k;   // 고른 고스트가 아직 없으면 화면에서만 첫 칸을 보여 준다 (고른 값은 그대로 둔다)
  const tired = me.fatigue > 100 - RACE_FAT;
  return `<section class="stack">
    ${claim ? `<div class="notice festnote" style="border-color:var(--brass)">🏆 지난주 비행 경주 <b>${claim.rank}위</b>! 보상: ${rwText(claim.rw)} <button class="btn mini primary" data-race="claim">받기</button></div>` : ""}
    <div class="racegrid">
      <div class="stack">
        <div class="panel stack" style="background:linear-gradient(160deg,#1d2747,var(--ink-2) 60%)">
          <div class="label">이번 주 코스 · ${seasonRange().label}</div><h2 class="ctitle" style="margin:0">🧹 ${esc(C.name)}</h2>
          ${raceMiniMap(C)}
          <div class="row" style="gap:6px;flex-wrap:wrap"><span class="chip" style="margin:0">고리 ${C.counts.rings}개</span><span class="chip" style="margin:0">⛈️ 번개 구름 ${C.counts.cloud}</span><span class="chip" style="margin:0">🗼 첨탑 ${C.counts.spire}</span><span class="chip" style="margin:0">🐦 새 떼 ${C.counts.birds}</span><span class="chip" style="margin:0">🌪️ 돌풍 ${C.counts.gust}</span></div>
          <div class="muted" style="font-size:12.5px">학원 지붕 위 → 고목 숲 위 → 바람의 절벽 순서로 날아가요. 코스는 매주 월요일에 바뀌어요.</div>
        </div>
        <div class="panel stack">
          <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">내 기록</span>${myRank ? `<span class="muted" style="font-size:12.5px">이번 주 ${myRank}위</span>` : ""}</div>
          <div class="row" style="justify-content:space-between;align-items:center"><span class="num" style="font-size:24px;font-weight:700">${raceFmt(R.best)}</span>${R.medal ? `<span class="chip on" style="margin:0">${RACE_MEDAL[R.medal]}메달</span>` : ""}</div>
          ${[3, 2, 1].map(m => `<div class="racemedal${R.medal >= m ? " got" : ""}"><span>${RACE_MEDAL[m]}</span><span class="muted">${raceFmt(C.medals[m])} 안 · 처음 따면 ${rwText(RACE_MEDAL_RW[m])}</span></div>`).join("")}
        </div>
        <div class="panel stack">
          <span class="label">함께 달릴 고스트 👻</span>
          <div class="row" style="gap:6px;flex-wrap:wrap">${ch.map(c => `<button class="pick" data-race="ghost" data-k="${c.k}" aria-pressed="${gsel === c.k}" style="padding:4px 10px"><span class="t" style="font-size:12.5px">${esc(c.label)}</span></button>`).join("")}</div>
          <div class="muted" style="font-size:12px">고스트는 그 학생의 최고 기록을 반투명하게 따라 날아요. 부딪히지 않아요.</div>
        </div>
        <div class="panel stack">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span class="muted" style="font-size:13px">✦ ${HOUSES[me.house].name}의 마법 · <b style="color:var(--vellum)">${M.ic} ${M.nm}</b> — ${M.d} (한 판에 ${RACE_MG_N}번 · 다시 쓰려면 ${RACE_MG_CD}초)</span></div>
          <div class="muted" style="font-size:12.5px">${left ? `오늘 보상 경주 ${left}판 남음 · 한 판에 피로 +${RACE_FAT}` : "오늘 보상 경주를 모두 달렸어요. 지금부터는 연습이에요 (피로 없음 · 기록은 순위에 들어가요)"}${left && tired ? " · 지금은 너무 지쳐서 연습으로 달려요" : ""}</div>
          <button class="btn primary" data-race="go" style="font-size:17px;padding:13px 0" ${battle || pendingEvent ? "disabled" : ""}>출발!${left && !tired ? ` (피로 +${RACE_FAT})` : " (연습)"}</button>
          <div class="muted" style="font-size:12px">아무것도 누르지 않으면 빗자루가 점점 빨리 떨어져요. 휴대폰: 화면을 누른 채 위아래로 · 컴퓨터: ↑(W) 떠오르기 · ↓(S) 급강하 · 마우스는 누른 채 위아래로 · 질주 Space · 마법 E · 다시 출발 R</div>
        </div>
      </div>
      <div class="stack">
        <div class="panel stack">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🏆 이번 주 순위</span>
            <span class="row" style="gap:4px">${[["all","전체"],["house","우리 탑"],["friend","친구"]].map(([k, l]) => `<button class="pick" data-race="scope" data-k="${k}" aria-pressed="${rc.scope === k}" style="padding:2px 9px"><span class="t" style="font-size:12px">${l}</span></button>`).join("")}</span></div>
          ${ranks.length ? `<div class="stack" style="gap:2px">${ranks.slice(0, 15).map((r, i) => { const p = personOf(r.id, r), mine = r.id === online.uid;
            return `<div class="racerk${mine ? " me" : ""}"><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:20px">${i + 1}</span>${avatar(p, 22)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name || r.name || "학생")}</span><span class="muted" style="font-size:11.5px">${HOUSES[r.house] ? HOUSES[r.house].name.replace("탑", "") : ""}</span></span><b class="num">${raceFmt(r.t)}</b></div>`; }).join("")}</div>`
            : `<p class="muted" style="margin:0;font-size:13px">아직 기록이 없어요. 이번 주 첫 기록의 주인공이 되어 보세요!</p>`}
        </div>
        <div class="panel stack" style="font-size:13px"><span class="label">🎁 보상</span>
          <div>매일 첫 ${RACE_DAILY}판: 금화·경험치 (메달이 좋을수록 금화 더)</div>
          <div>이번 주 코스 메달 처음 달성: 🥉 금화 100 · 🥈 꽃꿀 3 · 🥇 별가루 5</div>
          <div>주간 순위 (다음 주에 받기): 1위 ${rwText(RACE_RANK_RW(1))} · 2~3위 ${rwText(RACE_RANK_RW(2))} · 4~10위 ${rwText(RACE_RANK_RW(4))}</div>
          <div class="muted" style="font-size:12px">칭호: 「하늘의 견습생」 첫 완주 · 「금빛 비행사」 주간 금메달 10번 · 「바람보다 빠른」 주간 1위</div></div>
      </div>
    </div>
  </section>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-race]"); if (!b || b.disabled || !me) return;
  const k = b.dataset.race;
  if (k === "go"){ rc.examMode = null; raceStart(); }
  else if (k === "examagain"){ const pv = rc.examMode && rc.examMode.preview; raceClose(); rc.examMode = null; examStart("wed", !!pv); }
  else if (k === "ghost"){ rc.ghostSel = b.dataset.k; render(); }
  else if (k === "scope"){ rc.scope = b.dataset.k; render(); }
  else if (k === "claim") raceClaimRank();
  else if (k === "resume") racePause(false);
  else if (k === "retry"){ if (rc.run && rc.run.exam){ const pv = rc.examMode && rc.examMode.preview, done = rc.run.phase === "done"; raceClose(); rc.examMode = null; if (!done && !pv) examFinish("wed", 0, { quit:true }); if (pv || examTriesLeft("wed") > 0) examStart("wed", !!pv); } else { raceClose(); raceStart(); } }
  else if (k === "quit"){ const ex = rc.run && rc.run.exam && rc.run.phase !== "done" && !(rc.examMode && rc.examMode.preview); raceClose(); rc.examMode = null; if (ex) examFinish("wed", 0, { quit:true }); }
});
