/* ============ 낚시 대회 (매주 월~일, 별빛 호수) ============ */
// 별빛 낚시를 할 때마다 대회용 물고기가 함께 낚여요. 이번 주에 낚은 가장 큰 물고기로 순위를 겨뤄요.
const FISH_SP = [
  { k:"minnow", n:"은빛 피라미",       min:8,  max:25,  w:30, r:"흔함" },
  { k:"crucian",n:"별무늬 붕어",       min:15, max:38,  w:24, r:"흔함" },
  { k:"trout",  n:"달빛 송어",         min:25, max:55,  w:16, r:"보통" },
  { k:"catfish",n:"안개 메기",         min:30, max:85,  w:11, r:"보통" },
  { k:"salmon", n:"푸른 수정 연어",    min:40, max:95,  w:8,  r:"드묾" },
  { k:"eel",    n:"유성 꼬리 장어",    min:50, max:150, w:5,  r:"드묾" },
  { k:"guard",  n:"호수 수호 잉어",    min:60, max:130, w:4,  r:"아주 드묾" },
  { k:"koi",    n:"별을 삼킨 황금 잉어", min:90, max:210, w:2,  r:"전설" },
];
const FISH_PRIZE = [
  { rank:1,  rw:{ gold:1500, item:{ elixir:2 } }, title:true },
  { rank:2,  rw:{ gold:1000, item:{ elixir:1 } } },
  { rank:3,  rw:{ gold:700,  item:{ elixir:1 } } },
  { rank:10, rw:{ gold:300, dust:5 } },
  { rank:Infinity, rw:{ gold:100 } },
];
const fishT = { list:[], unsub:null, wid:null, prev:null, prevLoaded:false, pushed:-1 };
function fishMe(){
  const wid = seasonId(Date.now());
  if (!me.fishing) me.fishing = { best:null, sp:{} };
  if (!me.fishing.week || me.fishing.week.id !== wid){ if (me.fishing.week && me.fishing.week.best) me.fishing.last = me.fishing.week; me.fishing.week = { id:wid, best:null, n:0 }; }
  return me.fishing;
}
function fishSpOf(k){ return FISH_SP.find(f => f.k === k) || FISH_SP[0]; }
// 대회용 물고기 한 마리 (큰 물고기일수록 드물게)
function catchFish(){
  const F = fishMe(), tot = FISH_SP.reduce((a, f) => a + f.w, 0);
  let r = Math.random() * tot, sp = FISH_SP[0]; for (const f of FISH_SP){ if ((r -= f.w) < 0){ sp = f; break; } }
  const pet = activePet(), bonus = pet && pet.sp === "jelly" ? 1.05 : 1;
  const size = Math.round((sp.min + (sp.max - sp.min) * Math.pow(Math.random(), 1.6)) * bonus * 10) / 10;
  F.week.n++; bump("tFish");
  const prevSp = F.sp[sp.k] || 0; if (size > prevSp) F.sp[sp.k] = size;
  const wk = !F.week.best || size > F.week.best.size, all = !F.best || size > F.best.size;
  if (wk) F.week.best = { k:sp.k, size, at:Date.now() };
  if (all) F.best = { k:sp.k, size };
  if (size >= 100) bump("fish100");
  if (wk) fishPush();
  return `🎣 대회 기록: ${sp.n} ${size}cm${all ? " · ✨ 내 최고 기록!" : wk ? " · 이번 주 최고!" : ""}`;
}
function fishPush(){
  if (!online.db || !online.uid || !me) return;
  const F = fishMe(), b = F.week.best; if (!b || b.size === fishT.pushed) return;
  fishT.pushed = b.size;
  online.db.doc(`fishing/${F.week.id}/r/${online.uid}`).set({ size:b.size, k:b.k, n:F.week.n, name:me.name, house:me.house, at:b.at || Date.now() })
    .catch(e => { fishT.pushed = -1; console.warn("낚시 기록을 저장하지 못했어요:", e && e.code); });
}
function fishWatch(on){
  const wid = seasonId(Date.now());
  if (on && online.db && (!fishT.unsub || fishT.wid !== wid)){
    if (fishT.unsub) fishT.unsub(); fishT.wid = wid;
    fishT.unsub = online.db.collection(`fishing/${wid}/r`).orderBy("size", "desc").limit(20).onSnapshot(qs => {
      fishT.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); if (tab === "day" && mapSel === "lake" && !pendingEvent && !battle) render();
    }, e => console.warn("낚시 순위를 불러오지 못했어요:", e && e.code));
    if (!fishT.prevLoaded){ fishT.prevLoaded = true; const pid = prevSeason();
      try { online.db.collection(`fishing/${pid}/r`).orderBy("size", "desc").limit(50).get().then(qs => { fishT.prev = { id:pid, list:qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })) }; renderTabs(); if (tab === "day" && mapSel === "lake") render(); }).catch(() => {}); } catch(e){ console.warn("지난주 낚시 기록을 불러오지 못했어요:", e); } }
  } else if (!on && fishT.unsub){ fishT.unsub(); fishT.unsub = null; }
}
function fishPrize(rank){ return FISH_PRIZE.find(p => rank <= p.rank); }
function fishPrevMine(){
  if (!fishT.prev || !me) return null;
  const list = fishT.prev.list.slice().sort((a, b) => (b.size - a.size) || ((a.at || 0) - (b.at || 0)));
  const i = list.findIndex(r => r.id === online.uid); if (i < 0) return null;
  return { rank:i + 1, rec:list[i], prize:fishPrize(i + 1), claimed:(me.fishClaimed || []).includes(fishT.prev.id) };
}
function claimFishPrize(){
  const m = fishPrevMine(); if (!m || m.claimed) return;
  me.fishClaimed = [fishT.prev.id, ...(me.fishClaimed || [])].slice(0, 10);
  giveRw(m.prize.rw); if (m.prize.title) bump("fishKing");
  pushLog(`낚시 대회 ${m.rank}위 보상`); save(); render(); toast(`낚시 대회 ${m.rank}위 보상: ${rwText(m.prize.rw)}${m.prize.title ? " · 칭호 「이번 주의 강태공」" : ""}`);
}
function fishPanel(){
  fishWatch(true);
  const F = fishMe(), wb = F.week.best, ab = F.best, rk = fishT.list.slice().sort((a, b) => (b.size - a.size) || ((a.at || 0) - (b.at || 0)));
  const myRank = rk.findIndex(r => r.id === online.uid) + 1, pm = fishPrevMine(), got = FISH_SP.filter(f => F.sp[f.k]).length;
  return `<div class="fishbox stack">
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">🎣 이번 주 낚시 대회</span><span class="muted" style="font-size:12px">끝나기까지 ${fmtLeftLong(seasonRange().end - Date.now())}</span></div>
    <p class="muted" style="margin:0;font-size:13px">'별빛 낚시'를 할 때마다 대회용 물고기가 함께 낚여요. 이번 주에 낚은 <b style="color:var(--vellum)">가장 큰 물고기</b>로 순위를 겨루고, 다음 주에 순위 보상을 받아요.</p>
    ${pm && !pm.claimed ? `<div class="notice" style="color:var(--vellum)">지난주 대회 <b style="color:var(--brass)">${pm.rank}위</b> · ${esc(fishSpOf(pm.rec.k).n)} ${pm.rec.size}cm <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-top:4px"><span class="muted" style="font-size:12.5px">${rwText(pm.prize.rw)}${pm.prize.title ? " · 칭호 「이번 주의 강태공」" : ""}</span><button class="btn mini primary" data-fish-claim="1">보상 받기</button></div></div>` : ""}
    <div class="row" style="gap:16px;flex-wrap:wrap">
      <div><div class="muted" style="font-size:12px">이번 주 최고</div><div style="font-size:15px">${wb ? `<b>${esc(fishSpOf(wb.k).n)}</b> <span class="num" style="color:var(--brass)">${wb.size}cm</span>` : `<span class="muted">아직 없어요</span>`}</div></div>
      <div><div class="muted" style="font-size:12px">내 최고 기록</div><div style="font-size:15px">${ab ? `${esc(fishSpOf(ab.k).n)} <span class="num">${ab.size}cm</span>` : `<span class="muted">—</span>`}</div></div>
      ${myRank ? `<div><div class="muted" style="font-size:12px">이번 주 순위</div><div class="num" style="font-size:15px">${myRank}위</div></div>` : ""}
      <div><div class="muted" style="font-size:12px">물고기 도감</div><div class="num" style="font-size:15px">${got} / ${FISH_SP.length}</div></div></div>
    ${rk.length ? `<div class="stack" style="gap:3px">${rk.slice(0, 5).map((r, i) => { const p = personOf(r.id, r);
      return `<div class="row" style="justify-content:space-between;align-items:center;font-size:13px;gap:8px"><span class="row plink" style="gap:6px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:20px">${i < 3 ? ["🥇","🥈","🥉"][i] : i + 1}</span>${avatar(p, 20)}<span>${esc(p.name)}</span></span><span class="muted" style="font-size:12px">${esc(fishSpOf(r.k).n)} <b class="num" style="color:var(--vellum)">${r.size}cm</b></span></div>`; }).join("")}</div>` : `<p class="muted" style="margin:0;font-size:12.5px">이번 주에 대회에 나선 학생이 아직 없어요.</p>`}
    <details class="biobox"><summary>순위 보상과 물고기 도감</summary><div class="stack" style="gap:3px;font-size:12.5px;margin-top:6px">
      <div>🥇 1위 · ${rwText(FISH_PRIZE[0].rw)} · 칭호 「이번 주의 강태공」</div><div>🥈 2위 · ${rwText(FISH_PRIZE[1].rw)}</div><div>🥉 3위 · ${rwText(FISH_PRIZE[2].rw)}</div><div>4~10위 · ${rwText(FISH_PRIZE[3].rw)} · 참가한 모두 · ${rwText(FISH_PRIZE[4].rw)}</div>
      <div class="fishdex">${FISH_SP.map(f => `<span class="tag${F.sp[f.k] ? "" : " unk"}" style="font-size:12px">${F.sp[f.k] ? `${f.n} <span class="num muted">${F.sp[f.k]}cm</span>` : "???"} <span style="color:${RARE_COLOR[f.r] || "var(--vellum-dim)"};font-size:11px">${f.r}</span></span>`).join("")}</div></div></details>
  </div>`;
}
