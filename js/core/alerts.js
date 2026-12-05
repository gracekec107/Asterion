/* ===== 알림창: 댓글·답글, 선물, 활동 끝, 답 쪽지, 새 공지를 한곳에 모은다 =====
   me.notifs = [{ k:중복막기 키, ic, t:제목, sub:내용, at, read, go:{ tab, post } }] · 최근 40개, 기기 사이에도 같이 저장 */
const NT_MAX = 40;
let ntOpen = false;
function ntList(){ return Array.isArray(me && me.notifs) ? me.notifs : []; }
function ntUnread(){ return ntList().filter(n => !n.read).length; }
function notify(k, ic, t, sub, go, sound){
  if (!me) return false;
  const L = ntList(); if (L.some(n => n.k === k) || (Array.isArray(me.ntGone) && me.ntGone.includes(k))) return false;
  me.notifs = [{ k, ic, t:String(t || "").slice(0, 80), sub:String(sub || "").slice(0, 120), at:Date.now(), read:false, go:go || null }, ...L].slice(0, NT_MAX);
  if (sound) playSound(sound);
  save(); renderMeta(); if (ntOpen) ntRender();
  return true;
}
function ntAgo(t){ const m = Math.max(0, Math.floor((Date.now() - t) / 60000)); return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; }
function ntRender(){
  let box = document.getElementById("ntbox");
  if (!ntOpen || !me){ if (box) box.remove(); return; }
  if (!box){ box = document.createElement("div"); box.id = "ntbox"; box.className = "pmodal"; document.body.appendChild(box); }
  const L = ntList();
  box.innerHTML = `<div class="pcard panel stack" role="dialog" aria-modal="true" aria-label="알림" style="max-width:440px;gap:10px">
    <div class="row" style="justify-content:space-between;align-items:center"><span class="label" style="margin:0">🔔 알림${ntUnread() ? ` · 안 읽음 ${ntUnread()}` : ""}</span><button class="linkbtn" data-nt-close="1" style="font-size:13px">닫기 ✕</button></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;font-size:12.5px">
      <button class="btn mini" data-sound-toggle="1">${snd.on ? "🔔 소리 켜짐" : "🔕 소리 꺼짐"}</button>
      ${L.some(n => !n.read) ? `<button class="btn mini" data-nt-readall="1">모두 읽음</button>` : ""}
      ${L.length ? `<button class="btn mini" data-nt-clear="1">모두 지우기</button>` : ""}</div>
    ${L.length ? `<div class="stack" style="gap:6px">${L.map((n, i) => `<button class="ntitem${n.read ? "" : " new"}" data-nt-go="${i}">
      <span class="ntic">${esc(n.ic || "🔔")}</span><span class="ntbody"><span class="ntt">${esc(n.t)}</span>${n.sub ? `<span class="nts">${esc(n.sub)}</span>` : ""}<span class="nta">${ntAgo(n.at)}</span></span></button>`).join("")}</div>`
      : `<p class="muted" style="margin:6px 0;font-size:13px;text-align:center">아직 알림이 없어요.</p>`}
  </div>`;
}
function ntSetOpen(on){ ntOpen = on; ntRender(); }
function ntGo(i){
  const n = ntList()[i]; if (!n) return;
  n.read = true; save(); ntSetOpen(false); renderMeta();
  const g = n.go || {}; if (!g.tab) return;
  if (battle && !battle.over){ toast("전투가 끝난 뒤에 열어 주세요."); return; }
  tab = g.tab;
  if (g.tab === "board" && g.post) boardOpenPost(g.post); else render();
  window.scrollTo(0, 0);
}
document.addEventListener("click", ev => {
  const t = ev.target;
  if (t.closest("[data-nt-open]")){ ntSetOpen(true); return; }
  if (!ntOpen) return;
  if (t.closest("[data-nt-close]") || t.id === "ntbox"){ ntSetOpen(false); return; }
  const go = t.closest("[data-nt-go]"); if (go){ ntGo(Number(go.dataset.ntGo)); return; }
  if (t.closest("[data-nt-readall]")){ ntList().forEach(n => n.read = true); save(); renderMeta(); ntRender(); return; }
  if (t.closest("[data-nt-clear]")){ me.ntGone = [...(Array.isArray(me.ntGone) ? me.ntGone : []), ...ntList().map(n => n.k)].slice(-150); me.notifs = []; save(); renderMeta(); ntRender(); return; }
  if (t.closest("[data-sound-toggle]")) setTimeout(ntRender, 0);
});
addEventListener("keydown", ev => { if (ntOpen && ev.key === "Escape") ntSetOpen(false); });
// 화면 밝기: 어두운(기본) / 밝은. 이 기기에만 기억한다
function isLight(){ return document.documentElement.dataset.theme === "light"; }
function setTheme(light){
  if (light) document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem("asterion-theme", light ? "light" : "dark"); } catch(e){}
  renderMeta();
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-theme-toggle]")) setTheme(!isLight()); });
// 개인실 능력치 아래 설명: 지금 전투에 들어가면 실제로 쓰이는 수치 (클래스·성좌·무기·장비·사역마 포함)
function statInfo(){
  let f = null; try { f = makeFighter(me, true); } catch(e){}
  const st = f ? f.stats : me.stats, c = clsOf(me);
  const critRaw = 5 + st.agi * 0.4 + ((f && f.critBonus) || 0), crit = Math.round(critRaw);
  const critDmg = Math.round(((f && f.critMult) || 1.5) * 100 + Math.max(0, critRaw - 100) * 0.2 + (f && f.trait === "sagittarius" ? tv("sagittarius", f) : 0));   // 넘친 치명타 확률 1%당 +0.2%p
  const regen = f ? mpRegenOf(f) : MP_REGEN_BASE + clsRegen(c);
  const row = (k, t) => `<div><b style="font-weight:600;color:var(--vellum)">${STATS[k]}</b> · ${t}</div>`;
  // 위 막대(마력·체력·방어·민첩)는 기본 수치, 아래 한 줄만 전투에 들어갔을 때의 값이라 둘을 나눠 적는다
  return `<p class="muted" style="margin:0;font-size:11.5px">위 능력치 숫자는 <b style="color:var(--vellum)">기본 수치</b>예요. 무기·장비·사역마 같은 효과는 더해지지 않았어요.</p>
    <div class="muted" style="font-size:11.5px;margin-top:2px">⚔️ 전투에 들어가면 · 클래스·성좌·무기·장비·사역마 효과를 모두 더한 값</div>
    <div class="row" style="gap:6px 14px;flex-wrap:wrap;font-size:13px"><span>최대 체력 <b class="num">${f ? f.mhp : maxHP(st)}</b></span><span>최대 마나 <b class="num">${f ? f.mmp : maxMP(me.level, c)}</b></span><span>매 턴 마나 회복 <b class="num">+${regen}</b></span><span>치명타 확률 <b class="num">${Math.min(100, crit)}%</b></span><span>치명타 피해 <b class="num">${critDmg}%</b></span></div>
    <div class="muted stack" style="gap:3px;font-size:12px;line-height:1.55;border-top:1px solid var(--ink-3);padding-top:8px">
      ${row("mag", `주문과 화상의 피해가 (1 + 마력 ÷ 8)배가 돼요. 전투에서는 지금 <b class="num">×${(1 + st.mag / 8).toFixed(2)}</b>`)}
      ${row("hp", `최대 체력 = 60 + 체력 × ${HP_K}, 클래스가 오를 때마다 +15%`)}
      ${row("def", `상대 주문의 피해가 [상대 마력 ÷ (상대 마력 + 2 × 방어)]배로 줄어요. 방어가 상대 마력의 절반이면 절반만 받아요. 화상 피해는 방어와 관계없어요.`)}
      ${row("agi", `행동 순서가 빨라지고, 회피율(6% + 2.3 × √(민첩 − 상대 민첩 ÷ 2), ${EVADE_LO}~${EVADE_HI}%)과 치명타 확률(5% + 민첩 × 0.4%)이 올라요.`)}
      <div><b style="font-weight:600;color:var(--vellum)">마나</b> · 최대 마나 = ${MP_BASE} + 레벨 × ${MP_PER_LV}, 클래스가 오를 때마다 +8% · 매 턴 마나 회복 = ${MP_REGEN_BASE} + 클래스</div>
    </div>`;
}
// 배너 제목: 버튼이 늘어 자리가 좁아지면 줄을 바꾸지 않고 글자를 줄인다 (22px → 최소 13px)
// 배너 높이는 늘 같게 둔다: 버튼 줄은 한 줄 고정(넘치면 옆으로 밀어서 보기), 제목은 자리가 모자라면 글자만 줄인다
function fitTitle(){
  const h = document.getElementById("crest-title"); if (!h) return;
  let fs = 22; h.style.fontSize = fs + "px";
  while (fs > 15 && h.scrollWidth > h.clientWidth + 1){ fs -= 1; h.style.fontSize = fs + "px"; }
}
addEventListener("resize", () => { clearTimeout(fitTitle.t); fitTitle.t = setTimeout(fitTitle, 80); });
// 글꼴이 늦게 내려받아지거나 배너 크기가 바뀌면 다시 맞춘다
// 배너 높이가 바뀌어도(정보가 늘어 줄이 바뀌는 등) 아래 화면이 밀리지 않게, 스크롤을 그만큼 보정한다 (사파리는 자동 보정이 없다)
try { let crestH = 0; const ro2 = new ResizeObserver(ents => { const h = Math.round(ents[0].borderBoxSize ? ents[0].borderBoxSize[0].blockSize : ents[0].target.offsetHeight);
    if (crestH && h !== crestH && window.scrollY > 0) window.scrollBy(0, h - crestH); crestH = h; });
  const c1 = document.querySelector(".crest"); if (c1) ro2.observe(c1); } catch(e){}
// 배너의 '너비'가 바뀔 때만 다시 맞춘다 (높이 변화에 반응하면 맞춤 → 높이 변화 → 다시 맞춤이 반복되며 화면이 흔들렸다)
try { let roW = 0; const ro = new ResizeObserver(ents => { const w = Math.round(ents[0].contentRect.width); if (w === roW) return; roW = w; cancelAnimationFrame(fitTitle.f); fitTitle.f = requestAnimationFrame(fitTitle); });
  addEventListener("DOMContentLoaded", () => { const c = document.querySelector(".crest"); if (c) ro.observe(c); });
  const c0 = document.querySelector(".crest"); if (c0) ro.observe(c0); } catch(e){}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle).catch(() => {});
function renderMeta(){
  const m = $("#meta");
  let html = "";   // (윗줄의 '접속 N명' 표시는 운영 요청으로 뺐어요)
  if (me && me.lec && ACTS[me.lec.id]) html += `<span>${ACTS[me.lec.id].name} 수업 <b class="num" id="mlec">${fmtLeft(me.lec.end - Date.now())}</b></span>`;
  if (me && me.task) html += `<span>${ACTS[me.task.id].name} <b class="num" id="mtask">${taskDone()?"완료":fmtLeft(me.task.end-Date.now())}</b></span>`;
  if (me) html += `<span>${today()}일차</span><span>금화 <b class="num">${me.gold}</b></span>`;
  if (me && typeof foodOn === "function" && foodOn()){ const fo = foodOn(), D = DISHES[fo.id]; if (D) html += `<span class="buffchip" title="${D.name} · ${D.d}">${D.ic} <b class="num">${fmtLeftLong(fo.until - Date.now())}</b></span>`; }
  if (me && typeof ballBuff === "function" && ballBuff()){ const bb = ballBuff(); html += `<span class="buffchip" title="연회 요리 · ${bb.t}">${bb.ic || "🍽️"} <b class="num">${fmtLeftLong(bb.until - Date.now())}</b></span>`; }
  if (me) for (const k in BUFFS) if (buffOn(k)) html += `<span class="buffchip" title="${BUFFS[k].name} · ${BUFFS[k].eff}">${BUFFS[k].icon} <b class="num">${fmtLeftLong(buffLeft(k))}</b></span>`;
  html = `<div class="minfo">${html}</div><div class="mbtns">`;
  if (me && online.uid) html += `<button class="nbell" data-notice="open" aria-label="공지">📢 공지${unreadNotices().length ? `<span class="badge num">${unreadNotices().length}</span>` : ""}</button>`;
  if (notice.admin) html += `<span class="chip on" style="margin:0">운영자</span>`;
  if (me){ const un = ntUnread(); html += `<button class="themebtn ntbtn" data-nt-open="1" aria-label="알림창 열기${un ? ` · 안 읽은 알림 ${un}개` : ""}" title="알림">${snd.on ? "🔔" : "🔕"}${un ? `<span class="ntdot">${un > 9 ? "9+" : un}</span>` : ""}</button>`; }
  html += `<button class="themebtn" data-theme-toggle="1" aria-label="${isLight() ? "어두운 화면으로" : "밝은 화면으로"}" title="${isLight() ? "어두운 화면으로" : "밝은 화면으로"}">${isLight() ? "☾ 밤" : "☀ 낮"}</button>`;
  if (FB_ON && authUser) html += `<button class="linkbtn" data-logout="1">로그아웃</button>`;
  html += `</div>`;
  // 접속 표시처럼 자주 들어오는 갱신은 내용이 같으면 건너뛴다 (채팅 중 버벅임 방지)
  if (m._html === html) return;
  m._html = html; m.innerHTML = html;
  cancelAnimationFrame(fitTitle.f); fitTitle.f = requestAnimationFrame(fitTitle);
}
