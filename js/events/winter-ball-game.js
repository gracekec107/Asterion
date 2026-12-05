/* ============ ❄️ 겨울 별빛 무도회 · 춤 (리듬 게임) ============
   별 음표가 네 줄로 떨어지고, 판정선에 닿을 때 그 줄을 누른다. (키보드 D F J K · 1 2 3 4 · 화면 터치)
   악보는 곡마다 정해진 씨앗으로 만들어서 모두가 같은 악보로 겨룬다.
   음악은 Web Audio로 직접 연주한다. 소리를 끄면 화면 시계로만 진행한다. */
const BG_PERFECT = .085, BG_GOOD = .17, BG_LEAD = 2.2, BG_TAIL = 1.4;
const BG_LANE_C = ["#ff9eb5", "#ffd56b", "#9ee6ff", "#b9f5a0"];
const BG_KEYS = { d:0, f:1, j:2, k:3, "1":0, "2":1, "3":2, "4":3 };
// sub: 한 박을 몇으로 나눌지 · pOn: 박마다 음표가 나올 확률 · pOff: 박 사이(반박) 확률 · pDbl: 두 줄 동시 확률
// prog: 마디마다 화음 뿌리음(반음) · minor: 단조 화음
const BALL_SONGS = {
  w:{ name:"눈송이 왈츠",    lv:"쉬움",   bpm:100, meter:3, len:52, travel:1.85, sub:1, pOn:.8,  pOff:0,   pDbl:0,   root:62, scale:[0,2,4,7,9],        prog:[0,9,5,7], seed:101, wave:"triangle" },
  p:{ name:"촛불 폴카",      lv:"보통",   bpm:132, meter:2, len:52, travel:1.55, sub:2, pOn:.9,  pOff:.4,  pDbl:.06, root:65, scale:[0,2,4,5,7,9,11],   prog:[0,7,5,7], seed:202, wave:"triangle" },
  s:{ name:"별빛 세레나데",  lv:"어려움", bpm:120, meter:4, len:56, travel:1.32, sub:2, pOn:.95, pOff:.66, pDbl:.14, root:57, scale:[0,2,3,5,7,8,10],   prog:[0,8,3,10], minor:true, seed:303, wave:"triangle" },
  n:{ name:"일곱째 밤 왈츠", lv:"특별",   bpm:92,  meter:3, len:50, travel:1.7,  sub:2, pOn:.9,  pOff:.28, pDbl:.08, root:60, scale:[0,2,4,7,9,11],     prog:[0,5,9,7], seed:707, wave:"sine", special:true },
};
const BALL_RANKED = ["w", "p", "s"];
const bg = { on:false, k:null, S:null, notes:[], music:[], mi:0, ac:null, out:null, t0:0, p0:0, score:0, combo:0, maxCombo:0, per:0, good:0, miss:0, fx:[], press:[0,0,0,0], done:null, raf:0, quitAsk:false, snow:[], W:0, H:0, dpr:1, ctx:null, end:0 };

function bgRng(seed){ let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const bgMidi = (S, idx) => S.root + 12 * Math.floor(idx / S.scale.length) + S.scale[((idx % S.scale.length) + S.scale.length) % S.scale.length];
// 악보와 반주 만들기
function bgChart(k){
  const S = BALL_SONGS[k], r = bgRng(S.seed), beat = 60 / S.bpm, notes = [], music = [];
  const beats = Math.floor(S.len / beat), intro = S.meter * 2;
  let lane = 1, last = -1;
  for (let b = 0; b < beats; b++){
    const bar = Math.floor(b / S.meter), inBar = b % S.meter, off = S.prog[bar % S.prog.length], t = b * beat;
    // 반주: 마디 첫 박은 베이스, 나머지 박은 화음 (4박자는 3박째도 베이스)
    const third = S.minor && off !== 3 && off !== 10 ? 3 : 4;
    if (inBar === 0 || (S.meter === 4 && inBar === 2)) music.push({ t, m:S.root - 12 + off, d:beat * .95, v:.11, w:"sine" });
    else [third, 7].forEach(iv => music.push({ t, m:S.root + off + iv, d:beat * .5, v:.035, w:"triangle" }));
    if (b < intro || b >= beats - 1) continue;
    for (let q = 0; q < S.sub; q++){
      const nt = t + q * beat / S.sub;
      if (bar % 4 === 3 && inBar === S.meter - 1) continue;          // 네 마디마다 한 박 쉼
      const p = q ? S.pOff : inBar === 0 ? 1 : S.pOn;
      if (r() > p) continue;
      // 줄은 한 칸씩 걷듯이 (같은 줄 연타는 드물게)
      const step = r() < .12 ? 0 : (r() < .5 ? -1 : 1) * (r() < .25 ? 2 : 1);
      lane = Math.max(0, Math.min(3, lane + step)); if (lane === last && r() < .6) lane = (lane + (lane < 2 ? 1 : -1) + 4) % 4; last = lane;
      const idx = 3 + lane + (bar % 4 < 2 ? 0 : 2) + (Math.floor(bar / 8) % 2);
      notes.push({ t:nt, lane, m:bgMidi(S, idx) });
      if (q === 0 && r() < S.pDbl){ const l2 = lane < 2 ? lane + 2 : lane - 2; notes.push({ t:nt, lane:l2, m:bgMidi(S, idx - 2), dbl:1 }); }
    }
  }
  // 음표 자체가 멜로디가 된다 (누르지 않아도 연주)
  for (const n of notes) music.push({ t:n.t, m:n.m + 12, d:Math.min(.6, beat * .9), v:n.dbl ? .05 : .085, w:S.wave });
  music.sort((a, b) => a.t - b.t); notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
  return { notes, music };
}
function bgMaxScore(k){ const n = bgChart(k).notes.length; let s = 0; for (let c = 1; c <= n; c++) s += Math.round(1000 * (1 + Math.min(c, 100) / 200)); return s; }

function bgMuted(){ try { return localStorage.getItem("asterion-ball-mute") === "1"; } catch(e){ return false; } }
function bgNow(){ return bg.ac ? bg.ac.currentTime - bg.t0 : (performance.now() - bg.p0) / 1000; }
function bgTone(e){
  const ac = bg.ac; if (!ac) return; const at = bg.t0 + e.t; if (at < ac.currentTime - .02) return;
  const o = ac.createOscillator(), g = ac.createGain(); o.type = e.w; o.frequency.value = 440 * Math.pow(2, (e.m - 69) / 12);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(e.v, at + .012); g.gain.exponentialRampToValueAtTime(.0006, at + e.d);
  o.connect(g); g.connect(bg.out); o.start(at); o.stop(at + e.d + .05);
}

// 춤 시작: k = 곡, done(result) = 끝났을 때 (그만두면 null)
function bgStart(k, done){
  if (bg.on) return;
  const S = BALL_SONGS[k], ch = bgChart(k);
  Object.assign(bg, { on:true, k, S, notes:ch.notes.map(n => ({ ...n, j:null })), music:ch.music, mi:0, score:0, combo:0, maxCombo:0, per:0, good:0, miss:0, fx:[], press:[0,0,0,0], done, quitAsk:false });
  bg.end = (bg.notes.length ? bg.notes[bg.notes.length - 1].t : 10) + BG_TAIL;
  const wrap = document.createElement("div"); wrap.id = "bgwrap"; wrap.className = "bgwrap"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-label", `${S.name} 춤추기`);
  wrap.innerHTML = `<div class="bghead"><div><b>${S.name}</b> <span class="muted" style="font-size:12px">${S.lv}</span></div>
      <div class="num bgscore" id="bgscore">0</div>
      <div class="row" style="gap:6px"><button class="btn mini" data-bg="mute" aria-label="소리">${bgMuted() ? "🔇" : "🔊"}</button><button class="btn mini" data-bg="quit">그만두기</button></div></div>
    <canvas id="bgcv"></canvas>
    <div class="bgfoot muted">키보드 <b>D F J K</b> · 화면의 줄을 눌러도 돼요</div>`;
  document.body.appendChild(wrap); document.body.classList.add("bglock");
  const cv = wrap.querySelector("#bgcv"), W = Math.min(440, window.innerWidth - 16), H = Math.max(360, Math.min(640, window.innerHeight - 120)), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
  Object.assign(bg, { W, H, dpr, ctx:cv.getContext("2d") });
  const sr = bgRng(9); bg.snow = Array.from({ length:40 }, () => ({ x:sr() * W, y:sr() * H, s:.3 + sr() * .9, r:sr() < .2 ? 2 : 1 }));
  cv.addEventListener("pointerdown", ev => { ev.preventDefault(); const rc = cv.getBoundingClientRect(); bgHit(Math.max(0, Math.min(3, Math.floor((ev.clientX - rc.left) / (rc.width / 4))))); });
  wrap.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-bg]"); if (!b) return; bgAction(b.dataset.bg, b); });
  // 시계: 소리를 켜면 오디오 시계를 기준으로
  bg.ac = null;
  if (!bgMuted()){ try { const AC = window.AudioContext || window.webkitAudioContext; if (AC){ bg.ac = new AC(); bg.out = bg.ac.createGain(); bg.out.gain.value = .9; bg.out.connect(bg.ac.destination); if (bg.ac.resume) bg.ac.resume(); } } catch(e){ bg.ac = null; } }
  bg.t0 = bg.ac ? bg.ac.currentTime + BG_LEAD : 0; bg.p0 = performance.now() + BG_LEAD * 1000;
  window.addEventListener("keydown", bgKey, true);
  bg.raf = requestAnimationFrame(bgFrame);
}
function bgKey(ev){
  if (!bg.on) return;
  if (ev.key === "Escape"){ ev.preventDefault(); bgAction("quit", document.querySelector('#bgwrap [data-bg="quit"]')); return; }
  const l = BG_KEYS[(ev.key || "").toLowerCase()]; if (l === undefined) return;
  ev.preventDefault(); ev.stopPropagation(); if (ev.repeat) return; bgHit(l);
}
function bgAction(a, btn){
  if (a === "mute"){ const m = !bgMuted(); try { localStorage.setItem("asterion-ball-mute", m ? "1" : "0"); } catch(e){}
    if (btn) btn.textContent = m ? "🔇" : "🔊"; if (bg.out) bg.out.gain.value = m ? 0 : .9; return; }
  if (a === "quit"){ if (!bg.quitAsk){ bg.quitAsk = true; if (btn) btn.textContent = "한 번 더 누르면 그만둬요"; setTimeout(() => { bg.quitAsk = false; if (btn && document.body.contains(btn)) btn.textContent = "그만두기"; }, 2500); return; }
    bgClose(null); return; }
  if (a === "close"){ bgTeardown(); if (typeof render === "function") render(); }
}
function bgHit(l){
  const t = bgNow(); bg.press[l] = t;
  let best = null; for (const n of bg.notes){ if (n.j || n.lane !== l) continue; const dt = t - n.t; if (dt < -BG_GOOD) break; if (Math.abs(dt) <= BG_GOOD){ best = n; break; } }
  if (!best) return;
  const dt = Math.abs(t - best.t), kind = dt <= BG_PERFECT ? "per" : "good";
  best.j = kind; bg.combo++; bg.maxCombo = Math.max(bg.maxCombo, bg.combo); bg[kind]++;
  bg.score += Math.round((kind === "per" ? 1000 : 500) * (1 + Math.min(bg.combo, 100) / 200));
  bg.fx.push({ lane:l, t, kind });
  const el = document.getElementById("bgscore"); if (el) el.textContent = bg.score.toLocaleString();
}
function bgStar(c, x, y, r, col){ c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++){ const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * .42 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
function bgFrame(){
  if (!bg.on) return;
  const t = bgNow(), c = bg.ctx, W = bg.W, H = bg.H, S = bg.S, lw = W / 4, jy = H * .84, spd = jy / S.travel;
  // 음악 예약 (0.3초 앞까지)
  if (bg.ac) while (bg.mi < bg.music.length && bg.music[bg.mi].t < t + .3){ bgTone(bg.music[bg.mi]); bg.mi++; }
  // 놓친 음표
  for (const n of bg.notes){ if (n.t > t - BG_GOOD) break; if (!n.j){ n.j = "miss"; bg.miss++; bg.combo = 0; bg.fx.push({ lane:n.lane, t, kind:"miss" }); } }
  c.setTransform(bg.dpr, 0, 0, bg.dpr, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0d0b24"); g.addColorStop(1, "#231a45"); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = "rgba(255,255,255,0.55)"; for (const s of bg.snow){ const y = (s.y + t * 18 * s.s) % H; c.fillRect(s.x, y, s.r, s.r); }
  for (let l = 0; l < 4; l++){ const hot = t - bg.press[l] < .12;
    c.fillStyle = hot ? BG_LANE_C[l] + "22" : l % 2 ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.045)"; c.fillRect(l * lw, 0, lw, H);
    c.strokeStyle = BG_LANE_C[l] + (hot ? "ff" : "88"); c.lineWidth = hot ? 3 : 2; c.beginPath(); c.arc(l * lw + lw / 2, jy, lw * .26, 0, 7); c.stroke(); }
  c.fillStyle = "rgba(255,240,200,0.35)"; c.fillRect(0, jy - 1, W, 2);
  // 진행 막대
  c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(0, 0, W, 3); c.fillStyle = "#f5c542"; c.fillRect(0, 0, W * Math.max(0, Math.min(1, t / bg.end)), 3);
  // 음표
  for (const n of bg.notes){ if (n.j) continue; const y = jy - (n.t - t) * spd; if (y < -30) break; if (y > H + 30) continue;
    const x = n.lane * lw + lw / 2; c.fillStyle = BG_LANE_C[n.lane] + "33"; c.beginPath(); c.arc(x, y, lw * .3, 0, 7); c.fill();
    bgStar(c, x, y, lw * .24, BG_LANE_C[n.lane]); bgStar(c, x, y, lw * .1, "#ffffff"); }
  // 판정 효과
  bg.fx = bg.fx.filter(f => t - f.t < .5);
  for (const f of bg.fx){ const a = 1 - (t - f.t) / .5, x = f.lane * lw + lw / 2;
    if (f.kind !== "miss"){ c.strokeStyle = `rgba(255,240,200,${a})`; c.lineWidth = 2; c.beginPath(); c.arc(x, jy, lw * (.26 + (1 - a) * .3), 0, 7); c.stroke(); }
    c.fillStyle = f.kind === "per" ? `rgba(255,224,120,${a})` : f.kind === "good" ? `rgba(160,220,255,${a})` : `rgba(255,120,130,${a})`;
    c.font = "600 13px sans-serif"; c.textAlign = "center"; c.fillText(f.kind === "per" ? "퍼펙트" : f.kind === "good" ? "굿" : "미스", x, jy - lw * .42 - (1 - a) * 10); }
  if (bg.combo >= 5){ c.fillStyle = "rgba(255,255,255,0.85)"; c.font = "700 30px sans-serif"; c.textAlign = "center"; c.fillText(bg.combo, W / 2, H * .36); c.font = "12px sans-serif"; c.fillStyle = "rgba(255,255,255,0.55)"; c.fillText("콤보", W / 2, H * .36 + 18); }
  if (t < 0){ c.fillStyle = "rgba(255,255,255,0.9)"; c.font = "700 40px sans-serif"; c.textAlign = "center"; c.fillText(Math.ceil(-t), W / 2, H * .5); c.font = "13px sans-serif"; c.fillText("음표가 동그라미에 닿을 때 눌러요", W / 2, H * .5 + 28); }
  if (t > bg.end){ bgClose({ k:bg.k, score:bg.score, per:bg.per, good:bg.good, miss:bg.miss, maxCombo:bg.maxCombo, notes:bg.notes.length, fc:bg.miss === 0 }); return; }
  bg.raf = requestAnimationFrame(bgFrame);
}
// 끝: done(결과)으로 기록하고 결과 화면을 보여 준다 (그만두면 done(null))
function bgClose(res){
  bg.on = false; cancelAnimationFrame(bg.raf); window.removeEventListener("keydown", bgKey, true);
  if (bg.ac){ const ac = bg.ac; bg.ac = null; try { ac.close(); } catch(e){} }
  const done = bg.done; bg.done = null;
  if (!res){ bgTeardown(); if (done) done(null); return; }
  let extra = ""; try { extra = done ? (done(res) || "") : ""; } catch(e){ console.warn("춤 기록:", e); }
  const wrap = document.getElementById("bgwrap"); if (!wrap) return;
  const rate = res.notes ? Math.round((res.per + res.good * .5) / res.notes * 1000) / 10 : 0;
  const grade = res.fc && res.per === res.notes ? "S+" : res.fc ? "S" : rate >= 90 ? "A" : rate >= 75 ? "B" : rate >= 55 ? "C" : "D";
  wrap.innerHTML = `<div class="bgres panel stack">
    <div class="label">${BALL_SONGS[res.k].name}</div>
    <div class="row" style="justify-content:space-between;align-items:baseline"><span class="bggrade">${grade}</span><span class="num" style="font-size:26px;color:var(--brass)">${res.score.toLocaleString()}</span></div>
    ${res.fc ? `<div class="notice" style="font-size:13px">✨ 미스 없이 끝까지 췄어요!</div>` : ""}
    <div class="row num" style="gap:14px;flex-wrap:wrap;font-size:13.5px"><span>퍼펙트 <b>${res.per}</b></span><span>굿 <b>${res.good}</b></span><span>미스 <b>${res.miss}</b></span><span>최대 콤보 <b>${res.maxCombo}</b></span><span>정확도 <b>${rate}%</b></span></div>
    ${extra}
    <button class="btn primary" data-bg="close">무도회장으로 돌아가기</button></div>`;
}
function bgTeardown(){ const w = document.getElementById("bgwrap"); if (w) w.remove(); document.body.classList.remove("bglock"); }
