/* ============ 학생 장터: 공방에서 만든 물건을 다른 학생에게 판다 ============ */
// 값은 매점가의 90%로 정해져 있어요. 금화는 학생끼리만 오가요.
const MARKET_RATE = .9, MARKET_MAX_OPEN = 5, MARKET_MAX_N = 10;
const shopPrice = id => (SHOP.find(x => x.id === id) || {}).price || 0;
const MARKET_ITEMS = {
  potion: { name:"회복 물약",       shop:() => shopPrice("hpot"),  have:() => me.potions || 0,      take(n){ me.potions -= n; },  give(n){ me.potions = (me.potions || 0) + n; } },
  mpot:   { name:"마나 물약",       shop:() => shopPrice("mpot"),  have:() => me.manaPotions || 0,  take(n){ me.manaPotions -= n; }, give(n){ me.manaPotions = (me.manaPotions || 0) + n; } },
  purify: { name:"정화의 물",       shop:() => shopPrice("purify") },
  hipot:  { name:"고급 회복 물약",  shop:() => shopPrice("hipot") },
  flash:  { name:"섬광 구슬",       shop:() => shopPrice("flash") },
  elixir: { name:"별빛 영약",       shop:() => shopPrice("elixir") },
  egg:    { name:"사역마의 알",     shop:() => shopPrice("egg"),   have:() => eggCount("normal"),   take(n){ me.eggs.normal -= n; }, give(n){ addEgg("normal", n); } },
};
for (const k of ["purify","hipot","flash","elixir"]) Object.assign(MARKET_ITEMS[k], { have:() => itemCount(k), take(n){ me.items[k] -= n; }, give(n){ addItem(k, n); } });
function mPrice(k){ return Math.max(1, Math.floor(MARKET_ITEMS[k].shop() * MARKET_RATE)); }
const market = { mine:[], open:[], mineUnsub:null, openUnsub:null, busy:false, sel:{ item:"hipot", n:1 }, paid:new Set(), err:"" };
function mktErr(where, e){ const code = (e && e.code) || (e && e.message) || "오류"; if (code === "resource-exhausted") quotaHit(); market.err = `${where}: ${code}`; console.warn("장터", where, e); return code; }
function mktErrHtml(){
  if (!market.err) return "";
  const perm = /permission-denied/.test(market.err);
  return `<div class="notice" style="font-size:12.5px;color:var(--warn)">장터 오류 · ${esc(market.err)}${perm ? "<br>Firestore 규칙에 장터(market) 부분이 없어요. 운영자에게 새 규칙을 게시해 달라고 알려 주세요." : ""}</div>`;
}
function startMarket(db, uid){
  stopMarket();
  market.mineUnsub = db.collection("market").where("seller", "==", uid).onSnapshot(qs => {
    market.mine = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    for (const l of market.mine) if (l.status === "sold") collectSale(l);
    if ((tab === "craft" || tab === "shop") && !battle) render(); else renderTabs();
  }, e => { mktErr("내 물건 불러오기", e); if (tab === "craft" || tab === "shop") render(); });
}
function stopMarket(){ if (market.mineUnsub) market.mineUnsub(); if (market.openUnsub) market.openUnsub(); Object.assign(market, { mine:[], open:[], mineUnsub:null, openUnsub:null }); }
// 매점 탭을 볼 때만 장터 목록을 실시간으로 받는다
function watchMarket(on){
  if (on && !market.openUnsub && online.db){
    market.openUnsub = online.db.collection("market").where("status", "==", "open").limit(60).onSnapshot(qs => {
      market.open = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).filter(l => MARKET_ITEMS[l.item]).sort((a, b) => (b.at || 0) - (a.at || 0));
      if (tab === "shop" && !battle) render();
    }, e => { mktErr("장터 목록 불러오기", e); if (tab === "shop") render(); });
  } else if (!on && market.openUnsub){ market.openUnsub(); market.openUnsub = null; }
}
// 내 물건이 팔리면 금화를 받는다 (한 번만)
async function collectSale(l){
  me.marketPaid = me.marketPaid || [];
  if (market.paid.has(l.id) || me.marketPaid.includes(l.id)){ online.db.collection("market").doc(l.id).delete().catch(() => {}); return; }
  market.paid.add(l.id);
  const total = (Number(l.price) || 0) * (Number(l.n) || 1);
  me.gold += total; me.marketPaid = [l.id, ...me.marketPaid].slice(0, 50); bump("marketSold", l.n || 1); bump("marketGold", total);
  pushLog(`장터에서 ${MARKET_ITEMS[l.item] ? MARKET_ITEMS[l.item].name : "물건"} ${l.n}개가 팔림 (+${total} 금화)`);
  save(); toast(`🛒 ${l.buyerName || "누군가"}님이 ${MARKET_ITEMS[l.item] ? MARKET_ITEMS[l.item].name : "물건"} ${l.n}개를 샀어요. 금화 +${total}`);
  online.db.collection("market").doc(l.id).delete().catch(() => {});
}
async function listItem(){
  const k = market.sel.item, M = MARKET_ITEMS[k]; if (!M || !online.db || market.busy) return;
  const n = Math.max(1, Math.min(MARKET_MAX_N, Math.round(Number(market.sel.n) || 1)));
  if (M.have() < n){ toast("가진 개수보다 많이 올릴 수 없어요."); return; }
  if (market.mine.filter(l => l.status === "open").length >= MARKET_MAX_OPEN){ toast(`장터에는 한 번에 ${MARKET_MAX_OPEN}개 묶음까지 올릴 수 있어요.`); return; }
  market.busy = true; M.take(n); save(); render();
  try {
    await online.db.collection("market").add({ seller:online.uid, sellerName:me.name, sellerHouse:me.house, item:k, n, price:mPrice(k), status:"open", at:Date.now() });
    bump("marketList"); toast(`${M.name} ${n}개를 장터에 올렸어요. 개당 금화 ${mPrice(k)}`);
  } catch(e){ M.give(n); toast(`장터에 올리지 못했어요. (${mktErr("올리기", e)})`); }
  market.busy = false; save(); render();
}
async function cancelListing(id){
  const l = market.mine.find(x => x.id === id); if (!l || l.status !== "open" || market.busy || !online.db) return;
  market.busy = true;
  const ref = online.db.collection("market").doc(id);
  try {
    // 그 사이에 팔렸는지 확인하고 내린다
    const sn = await ref.get(); const cur = sn && sn.exists ? sn.data() : null;
    if (!cur){ toast("이미 정리된 물건이에요."); }
    else if (cur.status !== "open"){ toast("방금 팔렸어요!"); }
    else { await ref.delete(); MARKET_ITEMS[l.item].give(l.n); save(); toast(`${MARKET_ITEMS[l.item].name} ${l.n}개를 장터에서 내렸어요.`); }
  } catch(e){ toast(`내리지 못했어요. (${mktErr("내리기", e)})`); }
  market.busy = false; render();
}
async function buyListing(id){
  const l = market.open.find(x => x.id === id); if (!l || !online.db || market.busy) return;
  if (l.seller === online.uid){ toast("내가 올린 물건이에요."); return; }
  const M = MARKET_ITEMS[l.item], total = l.price * l.n; if (!M) return;
  if (me.gold < total){ toast("금화가 모자라요."); return; }
  market.busy = true; render();
  const ref = online.db.collection("market").doc(id);
  try {
    const upd = { status:"sold", buyer:online.uid, buyerName:me.name, soldAt:Date.now() };
    if (online.db.runTransaction) await online.db.runTransaction(async tx => {
      const sn = await tx.get(ref); if (!sn.exists || sn.data().status !== "open"){ const e = new Error("gone"); e.code = "gone"; throw e; }
      tx.update(ref, upd);
    });
    else await ref.update(upd);
    me.gold -= total; M.give(l.n); bump("marketBuy", l.n);
    pushLog(`장터에서 ${l.sellerName || "학생"}의 ${M.name} ${l.n}개를 삼 (−${total} 금화)`);
    save(); toast(`${M.name} ${l.n}개를 샀어요. 금화 −${total}`);
  } catch(e){ toast(e && e.code === "gone" ? "아쉽게도 방금 다른 학생이 샀어요." : `사지 못했어요. (${mktErr("사기", e)})`); }
  market.busy = false; render();
}
// 장터 칸 접기/펼치기 (이 기기에만 기억)
const mktFold = { buy:false, sell:false };
try { const v = JSON.parse(localStorage.getItem("asterion-mkt-fold") || "{}"); mktFold.buy = !!v.buy; mktFold.sell = !!v.sell; } catch(e){}
function mktFoldBtn(k){ return `<button class="btn mini" data-mkt-fold="${k}" aria-expanded="${!mktFold[k]}">${mktFold[k] ? "펼치기 ▼" : "접기 ▲"}</button>`; }
document.addEventListener("click", ev => { const b = ev.target.closest("[data-mkt-fold]"); if (!b) return; const k = b.dataset.mktFold; mktFold[k] = !mktFold[k];
  try { localStorage.setItem("asterion-mkt-fold", JSON.stringify(mktFold)); } catch(e){}
  if (k === "buy" && mktFold.buy) watchMarket(false); render(); });
function marketSellPanel(){
  if (mktFold.sell) return `<div class="panel row mktpanel" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🛒 학생 장터에 팔기</span>${mktFoldBtn("sell")}</div>`;
  const owned = Object.keys(MARKET_ITEMS).filter(k => MARKET_ITEMS[k].have() > 0);
  if (!owned.includes(market.sel.item)) market.sel.item = owned[0] || "hipot";
  const k = market.sel.item, M = MARKET_ITEMS[k], have = M.have(), n = Math.max(1, Math.min(have || 1, MARKET_MAX_N, market.sel.n || 1));
  const open = market.mine.filter(l => l.status === "open");
  return `<div class="panel stack mktpanel">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🛒 학생 장터에 팔기</span><span class="row" style="gap:8px;align-items:center"><span class="muted" style="font-size:12.5px">올린 묶음 ${open.length} / ${MARKET_MAX_OPEN}</span>${mktFoldBtn("sell")}</span></div>
    ${mktErrHtml()}
    <p class="muted" style="margin:0;font-size:13px">만든 물건을 장터에 올리면 다른 학생이 <b style="color:var(--vellum)">매점가의 ${Math.round(MARKET_RATE * 100)}%</b>에 사 가요. 팔리면 금화가 바로 들어오고, 안 팔린 물건은 언제든 내릴 수 있어요.</p>
    ${owned.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${owned.map(x => `<button class="pick" data-mkt-item="${x}" aria-pressed="${k === x}" style="padding:4px 10px"><span class="t">${MARKET_ITEMS[x].name} <span class="muted num" style="font-size:11.5px">${MARKET_ITEMS[x].have()}개</span></span></button>`).join("")}</div>
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:13px">개수</span>
        <button class="btn mini" data-mkt-n="-1" ${n <= 1 ? "disabled" : ""}>−</button><input type="number" inputmode="numeric" id="mkt-n" min="1" max="${Math.max(1, Math.min(have, MARKET_MAX_N))}" value="${n}" class="gnum" aria-label="올릴 개수"><button class="btn mini" data-mkt-n="1" ${n >= Math.min(have, MARKET_MAX_N) ? "disabled" : ""}>＋</button>
        <span class="muted" style="font-size:13px">· 개당 <b class="num" style="color:var(--brass)">${mPrice(k)}</b> (매점 ${M.shop()}) · 모두 <b class="num" style="color:var(--brass)">${mPrice(k) * n}</b></span></div>
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-mkt-list="1" ${market.busy || open.length >= MARKET_MAX_OPEN ? "disabled" : ""}>장터에 올리기</button></div>`
      : `<p class="muted" style="margin:0;font-size:13px">팔 수 있는 물건이 없어요. 공방에서 물약이나 구슬을 만들어 보세요.</p>`}
    ${open.length ? `<div class="stack" style="gap:4px"><span class="muted" style="font-size:12.5px">내가 올린 물건</span>${open.map(l => `<div class="mktline"><span>${MARKET_ITEMS[l.item].name} ×${l.n} <span class="muted num">· 개당 ${l.price}</span></span><button class="btn mini" data-mkt-cancel="${l.id}" ${market.busy ? "disabled" : ""}>내리기</button></div>`).join("")}</div>` : ""}
  </div>`;
}
function marketBuyPanel(){
  if (mktFold.buy) return `<div class="panel row mktpanel" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🛒 학생 장터</span>${mktFoldBtn("buy")}</div>`;
  watchMarket(true);
  const list = market.open;
  return `<div class="panel stack mktpanel">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px"><span class="label">🛒 학생 장터</span><span class="row" style="gap:8px;align-items:center"><span class="muted" style="font-size:12.5px">학생들이 공방에서 만든 물건 · 매점가의 ${Math.round(MARKET_RATE * 100)}%</span>${mktFoldBtn("buy")}</span></div>
    ${mktErrHtml()}
    ${list.length ? `<div class="stack" style="gap:6px">${list.map(l => { const M = MARKET_ITEMS[l.item], mine = l.seller === online.uid, total = l.price * l.n, p = personOf(l.seller, { name:l.sellerName, house:l.sellerHouse });
      return `<div class="mktline"><span class="row" style="gap:8px;align-items:center;min-width:0;flex-wrap:wrap"><b>${M.name} ×${l.n}</b><span class="muted" style="font-size:12.5px">개당 <span class="num">${l.price}</span> <s class="num" style="opacity:.6">${M.shop()}</s></span><span class="muted plink" style="font-size:12px"${pAttr(l.seller)}>· ${esc(p.name)}</span></span>
        ${mine ? `<span class="chip" style="margin:0" title="내가 올린 물건은 살 수 없어요. 공방 탭에서 내릴 수 있어요.">내 물건 · 공방에서 내리기</span>` : `<button class="btn mini primary" data-mkt-buy="${l.id}" ${market.busy || me.gold < total ? "disabled" : ""}>금화 ${total}에 사기</button>`}</div>`; }).join("")}</div>`
      : `<p class="muted" style="margin:0;font-size:13px">지금 장터에 올라온 물건이 없어요. 공방에서 만든 물건을 올려 보세요.</p>`}
  </div>`;
}

function shopView(){
  const groups = ["전투용","즉시 사용"];
  return `<section class="stack">
    <div class="panel row" style="justify-content:space-between;align-items:center">
      <div><div class="label">십자 회랑 매점</div><p class="muted" style="margin:4px 0 0">무기를 사고 강화할 수 있어요. 전투용 물품은 가방에 들어가고, 즉시 사용 물품은 사자마자 효과가 나타나요.</p></div>
      <div style="font-size:15px">금화 <b class="num" style="color:var(--brass);font-size:20px">${me.gold}</b></div>
    </div>
    ${marketBuyPanel()}
    ${weaponsHtml()}
    ${gearHtml("robe")}
    ${gearHtml("acc")}
    ${groups.map(g=>`<div class="panel stack"><div class="label">${g}</div>
      <div class="shop">${SHOP.filter(i=>i.kind===g).map(i=>{ const ok = me.gold>=i.price && (!i.can || i.can()); return `
        <div class="item">
          <div class="row" style="justify-content:space-between;align-items:baseline;gap:6px"><b style="font-weight:600">${i.name}</b>${i.have?`<span class="muted" style="font-size:12px">보유 <span class="num">${i.have()}</span></span>`:""}</div>
          <div class="muted" style="font-size:13px">${i.desc}</div>
          ${i.why && i.why() ? `<div style="font-size:12px;color:var(--hp)">${i.why()}</div>` : ""}
          <button class="btn" data-buy="${i.id}" ${ok?"":"disabled"}>사기 · 금화 <span class="num">${i.price}</span></button>
        </div>`; }).join("")}</div></div>`).join("")}
    ${dumpPanel()}
  </section>`;
}
