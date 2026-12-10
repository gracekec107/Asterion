/* ============ 별똥별 축제 (매주 토·일, 한국 시간) ============ */
const FEST_CAP = 12, FEST_MIN_CLAIM = 5;
const FEST_GOALS = [
  { p:.3, name:"첫 별똥별", rw:{ gold:300, dust:5 } },
  { p:.6, name:"별빛 소나기", rw:{ gold:500, item:{ elixir:2 } } },
  { p:1,  name:"별똥별이 쏟아진 밤", rw:{ gold:800, dust:10 }, egg:"star", title:true },
];
const FEST_SHOP = [
  { id:"potion3", name:"회복 물약 3개",   d:"전투 중 체력 40% 회복 ×3", cost:4,  lim:5, give(){ me.potions += 3; } },
  { id:"hipot",   name:"고급 회복 물약",   d:ITEMS.hipot.short,          cost:8,  lim:5, give(){ addItem("hipot", 1); } },
  { id:"elixir",  name:"별빛 영약",        d:ITEMS.elixir.short,         cost:15, lim:3, give(){ addItem("elixir", 1); } },
  { id:"dust3",   name:"별가루 3개",       d:"강화와 공방에 쓰는 재료",  cost:6,  lim:5, give(){ addMats(["dust","dust","dust"]); } },
  { id:"nectar3", name:"꽃꿀 3개",         d:"사역마 먹이 · 공방 재료",  cost:5,  lim:5, give(){ addMats(["nectar","nectar","nectar"]); } },
  { id:"egg",     name:"사역마의 알",      d:"어떤 사역마가 나올지 몰라요", cost:25, lim:2, give(){ addEgg("normal"); } },
  { id:"star",    name:"별빛 알",          d:"귀한 사역마가 잘 나와요",  cost:60, lim:1, give(){ addEgg("star"); } },
  { id:"title",   name:"칭호 「축제의 별」", d:"축제 매점에서만 얻는 칭호", cost:30, lim:1, give(){ bump("festTitle"); } },
];
const fest = { id:null, doc:null, list:[], unsubs:[], loading:false, pushedAt:0, pushedN:-1, pushTimer:null, timer:null, on:false, prev:null, prevList:[], prevLoaded:false };
function festIdFor(t){ return "F" + seasonId(t || Date.now()).slice(1); }
function festStart(t){ return weekStart(t || Date.now()) + 5*86400000; }
function festEnd(t){ return weekStart(t || Date.now()) + WEEK; }
function festOn(t){ t = t || Date.now(); return t >= festStart(t) && t < festEnd(t); }
function festNext(){ const now = Date.now(); return now < festStart(now) ? festStart(now) : festStart(now + WEEK); }
function festPrevId(){ return festIdFor(weekStart(Date.now()) - 1000); }
function myFest(){
  const id = festIdFor();
  if (!me.fest || (me.fest.id !== id && festOn())){
    if (me.fest && me.fest.id !== id) me.festPrev = { id:me.fest.id, total:me.fest.total || 0, claimed:me.fest.claimed || [] };
    me.fest = { id, shards:0, total:0, bought:{}, claimed:[] };
  }
  return me.fest;
}
function festSum(list){ return (list || []).reduce((a, x) => a + Math.max(0, Number(x.n) || 0), 0); }
function festTarget(doc){ return Math.max(1, Number(doc && doc.target) || 300); }
function festGain(n){
  if (!me || !festOn() || !(n > 0)) return 0;
  const f = myFest(); n = Math.round(n); f.shards += n; f.total += n; bump("festShard", n);
  festPush(); return n;
}
function festPush(force){
  if (!online.db || !online.uid || !me || !festOn()) return;
  const f = myFest(); if (f.total === fest.pushedN) return;
  const wait = 45000 - (Date.now() - fest.pushedAt);
  if (!force && wait > 0){ if (!fest.pushTimer) fest.pushTimer = setTimeout(() => { fest.pushTimer = null; festPush(true); }, wait); return; }
  fest.pushedAt = Date.now(); fest.pushedN = f.total;
  online.db.doc(`festivals/${f.id}/c/${online.uid}`).set({ n:Math.min(5000, f.total), name:me.name, house:me.house, at:Date.now() })
    .catch(e => { fest.pushedN = -1; console.warn("축제 기록을 저장하지 못했어요:", e && e.code); });
}
function startFest(db){
  stopFest();
  const tick = () => {
    const on = festOn(), id = festIdFor();
    if (on && (fest.id !== id || !fest.on)){
      fest.unsubs.forEach(u => u()); fest.unsubs = []; fest.id = id; fest.on = true; fest.doc = null; fest.list = [];
      fest.unsubs.push(db.doc(`festivals/${id}`).onSnapshot(sn => { fest.doc = sn.exists ? sn.data() : null; if (!sn.exists && !fest.loading) ensureFestDoc(db, id); festRefresh(); }, e => console.warn("축제를 불러오지 못했어요:", e && e.code)));
      fest.unsubs.push(db.collection(`festivals/${id}/c`).onSnapshot(qs => { fest.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })); festRefresh(); }, e => console.warn("축제 기록을 불러오지 못했어요:", e && e.code)));
      if (me) { myFest(); festPush(true); }
      renderTabs();
    } else if (!on && fest.on){ fest.unsubs.forEach(u => u()); fest.unsubs = []; fest.on = false; fest.prevLoaded = false; festRefresh(); }
  };
  tick(); fest.timer = setInterval(tick, 60000);
}
function stopFest(){ fest.unsubs.forEach(u => u()); fest.unsubs = []; if (fest.timer) clearInterval(fest.timer); if (fest.pushTimer) clearTimeout(fest.pushTimer); Object.assign(fest, { id:null, doc:null, list:[], timer:null, pushTimer:null, on:false, pushedN:-1, prev:null, prevList:[], prevLoaded:false }); }
async function ensureFestDoc(db, id){
  fest.loading = true;
  try {
    const sn = await db.doc(`festivals/${id}`).get();
    if (!sn.exists){
      await rosterReady();
      const now = Date.now(), active = 1 + opponents().filter(o => now - lastSeenOf(o) < 7*86400000).length;
      await db.doc(`festivals/${id}`).set({ target:Math.max(300, active * 60), players:active, createdAt:now, createdBy:online.uid });
    }
  } catch(e){ console.warn("축제를 열지 못했어요:", e && e.code); }
  fest.loading = false;
}
// 축제가 끝난 뒤 일주일 동안은 지난 축제의 목표 보상을 받을 수 있다
function loadFestPrev(){
  if (fest.prevLoaded || !online.db || festOn()) return; fest.prevLoaded = true;
  const pid = festPrevId(), db = online.db;
  db.doc(`festivals/${pid}`).get().then(sn => { fest.prev = sn && sn.exists ? { id:pid, ...sn.data() } : null; return db.collection(`festivals/${pid}/c`).get(); })
    .then(qs => { fest.prevList = qs ? qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })) : []; festRefresh(); }).catch(() => {});
}
function festRefresh(){ if (tab === "fest" && !battle) render(); else renderTabs(); }
// 지금 받을 수 있는 목표 보상: [{ src:"cur"|"prev", i }]
function festClaimables(){
  if (!me) return [];
  const out = [];
  if (festOn() && fest.doc){ const f = myFest(), tot = festSum(fest.list), T = festTarget(fest.doc);
    FEST_GOALS.forEach((g, i) => { if (tot >= T * g.p && f.total >= FEST_MIN_CLAIM && !f.claimed.includes(i)) out.push({ src:"cur", i }); }); }
  else if (!festOn() && fest.prev){ const P = me.fest && me.fest.id === fest.prev.id ? me.fest : me.festPrev && me.festPrev.id === fest.prev.id ? me.festPrev : null;
    if (P){ const tot = festSum(fest.prevList), T = festTarget(fest.prev);
      FEST_GOALS.forEach((g, i) => { if (tot >= T * g.p && (P.total || 0) >= FEST_MIN_CLAIM && !(P.claimed || []).includes(i)) out.push({ src:"prev", i }); }); } }
  return out;
}
function festClaim(src, i){
  const c = festClaimables().find(x => x.src === src && x.i === i); if (!c) return;
  const g = FEST_GOALS[i], P = src === "cur" ? myFest() : (me.fest && fest.prev && me.fest.id === fest.prev.id ? me.fest : me.festPrev);
  P.claimed = [...(P.claimed || []), i];
  giveRw(g.rw); const extra = [];
  if (g.egg){ addEgg(g.egg); extra.push(EGGS[g.egg].name + " 1"); }
  if (g.title){ bump("festGoal"); }
  pushLog(`별똥별 축제 목표 「${g.name}」 보상`);
  save(); render(); toast(`축제 보상: ${rwText(g.rw)}${extra.length ? " · " + extra.join(" · ") : ""}`);
}
function festBuy(id){
  if (!festOn()) return;
  const it = FEST_SHOP.find(x => x.id === id), f = myFest(); if (!it) return;
  const n = f.bought[id] || 0;
  if (n >= it.lim){ toast("이번 축제에서는 더 살 수 없어요."); return; }
  if (f.shards < it.cost){ toast("별똥별 조각이 모자라요."); return; }
  f.shards -= it.cost; f.bought[id] = n + 1; it.give(); bump("festBuy");
  save(); render(); toast(`${it.name}을(를) 샀어요. 별똥별 조각 −${it.cost}`);
}
function festView(){
  const on = festOn(); if (!on) loadFestPrev();
  const f = on ? myFest() : null, cl = festClaimables();
  const doc = on ? fest.doc : fest.prev, list = on ? fest.list : fest.prevList, tot = festSum(list), T = festTarget(doc);
  const ranks = list.slice().sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 10);
  const goalRow = (g, i, src) => { const reached = doc && tot >= T * g.p, P = src === "cur" ? f : (me.fest && doc && me.fest.id === doc.id ? me.fest : me.festPrev), got = P && (P.claimed || []).includes(i), can = cl.some(x => x.src === src && x.i === i);
    return `<div class="fgoal${reached ? " ok" : ""}"><div><b>${g.name}</b> <span class="muted num" style="font-size:12px">${Math.round(T * g.p).toLocaleString()}개</span>
      <div class="muted" style="font-size:12.5px">${rwText(g.rw)}${g.egg ? ` · ${EGGS[g.egg].name}` : ""}${g.title ? " · 칭호 「별똥별이 쏟아진 밤」" : ""}</div></div>
      ${got ? `<span class="chip on" style="margin:0">받음</span>` : can ? `<button class="btn mini primary" data-fest-claim="${i}" data-src="${src}">보상 받기</button>` : `<span class="muted" style="font-size:12px">${reached ? `조각 ${FEST_MIN_CLAIM}개 이상 모은 학생만` : "아직"}</span>`}</div>`; };
  return `<section class="stack">
    <div class="panel stack festhero">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
        <div><div class="label">학원 · 매주 토·일요일</div><h2 class="ctitle" style="margin:2px 0 0">🌠 별똥별 축제</h2></div>
        <div style="text-align:right;flex:none"><div class="muted" style="font-size:12px">${on ? "축제가 끝나기까지" : "다음 축제까지"}</div><div class="num" style="font-size:18px;color:var(--brass)">${fmtLeftLong((on ? festEnd() : festNext()) - Date.now())}</div></div></div>
      <p class="muted" style="margin:0;max-width:64ch">주말 밤마다 아스테리온 하늘에 별똥별이 쏟아져요. 무엇을 하든 떨어진 <b style="color:var(--vellum)">별똥별 조각</b>을 주울 수 있어요. 모든 학생이 모은 조각이 목표에 닿으면 다 함께 보상을 받고, 내 조각으로는 축제 매점에서 물건을 살 수 있어요.</p>
      ${on ? `<div class="row" style="gap:16px;flex-wrap:wrap">
        <div><div class="muted" style="font-size:12px">쓸 수 있는 조각</div><div class="num" style="font-size:22px;color:var(--brass)">🌠 ${f.shards}</div></div>
        <div><div class="muted" style="font-size:12px">이번 축제에 모은 조각</div><div class="num" style="font-size:22px">${f.total}</div></div></div>` : `<div class="notice">지금은 축제 기간이 아니에요. 토요일 0시(한국 시간)에 다시 열려요. 남은 조각은 다음 축제가 시작될 때 사라져요.</div>`}
    </div>
    ${doc ? `<div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">${on ? "모두의 목표" : "지난 축제 목표 · 다음 축제 전까지 보상을 받을 수 있어요"}</span><span class="num">${tot.toLocaleString()} / ${T.toLocaleString()}</span></div>
      <div class="gauge festgauge" style="height:10px"><i style="width:${Math.min(100, tot / T * 100)}%;background:linear-gradient(90deg,var(--luna),var(--brass))"></i>${FEST_GOALS.map(g => `<b style="left:${g.p * 100}%"></b>`).join("")}</div>
      <div class="stack" style="gap:6px">${FEST_GOALS.map((g, i) => goalRow(g, i, on ? "cur" : "prev")).join("")}</div>
    </div>` : on ? `<div class="panel"><p class="muted" style="margin:0">축제를 준비하는 중이에요…</p></div>` : ""}
    ${on ? `<div class="panel stack"><span class="label">조각 줍는 법</span><div class="stack" style="gap:3px;font-size:13.5px">
      <div>· 학원 지도의 활동을 마치면 <b>15분마다 1개</b> (한 번에 최대 ${FEST_CAP}개 · 꿈결도 포함)</div>
      <div>· 전투에서 이기면 <b>2개</b>, 깊은 층에서 이기면 <b>3개</b></div>
      <div>· 레이드에 도전하면 <b>3개</b></div>
      <div>· 인연의 미궁을 돌파하면 <b>6개</b>, 실패해도 넘은 층마다 1개</div></div></div>
    <div class="panel stack"><span class="label">축제 매점 · 조각으로 사요</span>
      <div class="festshop">${FEST_SHOP.map(it => { const n = f.bought[it.id] || 0, sold = n >= it.lim;
        return `<div class="fitem"><div><b>${it.name}</b><div class="muted" style="font-size:12px">${it.d}</div><div class="muted num" style="font-size:11.5px">${n} / ${it.lim}</div></div>
          <button class="btn mini${f.shards >= it.cost && !sold ? " primary" : ""}" data-fest-buy="${it.id}" ${sold || f.shards < it.cost ? "disabled" : ""}>${sold ? "다 샀어요" : `🌠 ${it.cost}`}</button></div>`; }).join("")}</div></div>` : ""}
    ${ranks.length ? `<div class="panel stack"><span class="label">많이 모은 학생</span><div class="stack" style="gap:4px">${ranks.map((r, i) => { const p = personOf(r.id, r);
      return `<div class="row" style="justify-content:space-between;align-items:center;font-size:13.5px;gap:8px"><span class="row plink" style="gap:8px;align-items:center;flex-wrap:nowrap;min-width:0"${pAttr(r.id)}><span class="num muted" style="width:18px">${i + 1}</span>${avatar(p, 24)}<span>${esc(p.name)}</span>${r.id === online.uid ? '<span class="chip">나</span>' : ""}</span><span class="num">🌠 ${Math.round(r.n || 0).toLocaleString()}</span></div>`; }).join("")}</div>
      <p class="muted" style="margin:0;font-size:12px">모은 조각은 잠시 뒤에 모두의 목표에 반영돼요.</p></div>` : ""}
  </section>`;
}
