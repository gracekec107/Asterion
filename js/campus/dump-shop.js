/* ============ 🗑 아이템 처분소: 가진 물건은 무엇이든 1개에 금화 DUMP_PRICE로 판다 (되돌릴 수 없음) ============
   장착 중인 무기·로브·장신구, 품고 있는 알, 데리고 있는 사역마는 팔 수 없다. 장비는 두 번 눌러야 팔린다. */
const DUMP_PRICE = 1;
let dumpOpen = false, dumpArm = null;
function dumpList(){
  const L = [], F = me.farm || {}, add = (key, group, name, n, take, one) => { if (n > 0) L.push({ key, group, name, n, take, one:!!one }); };
  add("pot", "전투 물품", "회복 물약", me.potions || 0, k => { me.potions = Math.max(0, (me.potions || 0) - k); });
  add("mpot", "전투 물품", "마나 물약", me.manaPotions || 0, k => { me.manaPotions = Math.max(0, (me.manaPotions || 0) - k); });
  for (const id in ITEMS) add("item:" + id, "전투 물품", ITEMS[id].name, itemCount(id), k => { me.items[id] = Math.max(0, itemCount(id) - k); });
  for (const k in MATS) add("mat:" + k, "재료", MATS[k].name, matCount(k), n => { me.mats[k] = Math.max(0, matCount(k) - n); });
  for (const k in SEEDS) add("crop:" + k, "정원 작물", SEEDS[k].name, (F.crops && F.crops[k]) || 0, n => { F.crops[k] = Math.max(0, (F.crops[k] || 0) - n); });
  for (const k in DISHES) add("dish:" + k, "요리", DISHES[k].name, (F.dishes && F.dishes[k]) || 0, n => { F.dishes[k] = Math.max(0, (F.dishes[k] || 0) - n); });
  for (const k in EGGS) add("egg:" + k, "사역마의 알", EGGS[k].name, eggCount(k), n => { me.eggs[k] = Math.max(0, eggCount(k) - n); });
  for (const id in (me.weapons || {})) if (WEAPONS[id] && id !== me.equip) add("weapon:" + id, "장비", weaponLabel(id, me.weapons[id].lv), 1, () => { delete me.weapons[id]; }, true);
  for (const sl of ["robe","acc"]) for (const id in ((me.gear && me.gear[sl]) || {})) if (GEAR[sl][id] && !(me.gearEq && me.gearEq[sl] === id))
    add(`gear:${sl}:${id}`, "장비", `${SLOT_NAME[sl]} · ${gearLabel(sl, id, me.gear[sl][id].lv)}`, 1, () => { delete me.gear[sl][id]; }, true);
  return L;
}
function dumpPanel(){
  const L = dumpList(), total = L.reduce((a, x) => a + x.n, 0), groups = [...new Set(L.map(x => x.group))];
  const head = `<div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <div><div class="label">아이템 처분소</div><p class="muted" style="margin:4px 0 0;font-size:13px">가진 물건은 무엇이든 1개에 금화 ${DUMP_PRICE}로 사 줘요. 판 물건은 되돌릴 수 없어요. 장착 중인 장비는 팔 수 없어요.</p></div>
      <button class="btn mini" data-dump="toggle">${dumpOpen ? "접기" : `열기 · 팔 수 있는 물건 <span class="num">${total}</span>개`}</button></div>`;
  if (!dumpOpen) return `<div class="panel stack">${head}</div>`;
  return `<div class="panel stack">${head}
    ${L.length ? groups.map(g => `<div class="stack" style="gap:6px"><div class="label" style="font-size:11px">${g}</div><div class="shop">${L.filter(x => x.group === g).map(x => `
      <div class="item" style="gap:6px">
        <div class="row" style="justify-content:space-between;align-items:baseline;gap:6px"><b style="font-weight:600">${esc(x.name)}</b>${x.one ? "" : `<span class="muted" style="font-size:12px">보유 <span class="num">${x.n}</span></span>`}</div>
        ${x.one
          ? `<button class="btn${dumpArm === x.key ? " danger" : ""}" data-dump="sell" data-k="${x.key}" data-n="1">${dumpArm === x.key ? "정말 팔기 · 되돌릴 수 없어요" : `팔기 · 금화 ${DUMP_PRICE}`}</button>`
          : `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" data-dump="sell" data-k="${x.key}" data-n="1">1개 · 금화 ${DUMP_PRICE}</button>${x.n > 1 ? `<button class="btn" data-dump="sell" data-k="${x.key}" data-n="${x.n}">모두 · 금화 <span class="num">${x.n * DUMP_PRICE}</span></button>` : ""}</div>`}
      </div>`).join("")}</div></div>`).join("") : `<p class="muted" style="margin:0">팔 수 있는 물건이 없어요.</p>`}
  </div>`;
}
function dumpSell(key, n){
  const x = dumpList().find(y => y.key === key); if (!x) return;
  if (x.one && dumpArm !== key){ dumpArm = key; render(); return; }
  n = Math.max(1, Math.min(x.n, Math.floor(Number(n) || 1)));
  x.take(n); dumpArm = null;
  const g = n * DUMP_PRICE; me.gold += g; bump("dumpSold", n);
  pushLog(`아이템 처분소: ${x.name} ${n}개 → 금화 +${g}`);
  save(); render(); toast(`${x.name} ${n}개를 팔았어요 · 금화 +${g}`);
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-dump]"); if (!b || !me) return;
  if (b.dataset.dump === "toggle"){ dumpOpen = !dumpOpen; dumpArm = null; render(); return; }
  if (b.dataset.dump === "sell") dumpSell(b.dataset.k, b.dataset.n);
});
