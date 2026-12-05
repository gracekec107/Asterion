/* ============ 선물 ============ */
const GIFT_DAILY = 5, GIFT_GOLD_MAX = 5000, GIFT_MSG_MAX = 60;
const giftState = { inbox:[], sent:[], unsubs:[], seen:new Set() };
let gift = null; // 보내는 중인 선물 { to, gold, mats:{}, potions, mana, items:{}, msg, err }
function startGifts(db, uid){
  stopGifts();
  giftState.unsubs.push(db.collection("gifts").where("to", "==", uid).onSnapshot(qs => {
    const taken = giftTakenSet();
    const all = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    all.filter(g => taken.has(g.id)).forEach(g => giftDelete(g.id));   // 이미 받은 선물이 서버에 남아 있으면 다시 지운다
    const list = all.filter(g => !taken.has(g.id)).sort((a,b) => (b.at||0) - (a.at||0));
    const fresh = list.filter(g => !giftState.seen.has(g.id));
    if (giftState.seen.size && fresh.length) toast(`${fresh[0].fromName || "친구"}에게서 선물이 왔어요!`);
    const live = giftState.seen.size > 0;
    list.slice().reverse().forEach(g => notify(`gift:${g.id}`, "🎁", `${g.fromName || "친구"}에게서 선물이 왔어요`, String(giftSummary(g)).replace(/<[^>]+>/g, "") + (g.msg ? ` · “${g.msg}”` : ""), { tab:"friends" }, live && fresh.includes(g) ? "board" : null));
    list.forEach(g => giftState.seen.add(g.id)); if (!giftState.seen.size) giftState.seen.add("_");
    giftState.inbox = list;
    if (tab === "friends") render(); else renderTabs();
  }, err => console.warn("선물함을 불러오지 못했어요:", err && err.code)));
  giftState.unsubs.push(db.collection("gifts").where("from", "==", uid).onSnapshot(qs => {
    giftState.sent = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).sort((a,b) => (b.at||0) - (a.at||0));
    if (tab === "friends") render();
  }, () => {}));
}
function stopGifts(){ giftState.unsubs.forEach(u => u()); Object.assign(giftState, { inbox:[], sent:[], unsubs:[], seen:new Set() }); gift = null; }
function giftsSentToday(){ return me.giftSent && me.giftSent.day === dayId() ? me.giftSent.n : 0; }
function giftSummary(g){
  const p = [];
  if (g.gold) p.push(`금화 ${g.gold}`);
  for (const k in g.mats || {}) if (g.mats[k]) p.push(`${MATS[k].name} ${g.mats[k]}`);
  if (g.potions) p.push(`회복 물약 ${g.potions}`); if (g.mana) p.push(`마나 물약 ${g.mana}`);
  for (const k in g.items || {}) if (g.items[k] && ITEMS[k]) p.push(`${ITEMS[k].name} ${g.items[k]}`);
  for (const k in g.eggs || {}) if (g.eggs[k] && EGGS[k]) p.push(`${EGGS[k].icon} ${EGGS[k].name} ${g.eggs[k]}`);
  if (g.admin) for (const k in g.crops || {}) if (g.crops[k] && SEEDS[k]) p.push(`${SEEDS[k].ic} ${SEEDS[k].name} ${g.crops[k]}`);
  if (g.admin && g.wick) p.push(`🕯️ 별빛 심지 ${g.wick}`);
  if (g.admin && g.fix && g.fix.level) p.push(`레벨 ${Math.round(g.fix.level)}(으)로 맞춤`);
  if (g.admin && g.fix && g.fix.weapon && WEAPONS[g.fix.weapon.id]) p.push(`무기 「${WEAPONS[g.fix.weapon.id].name} +${Math.round(g.fix.weapon.lv || 0)}」`);
  for (const sl of ["robe", "acc"]) if (g.admin && g.fix && g.fix[sl] && GEAR[sl][g.fix[sl].id]) p.push(`${SLOT_NAME[sl]} 「${GEAR[sl][g.fix[sl].id].name} +${Math.round(g.fix[sl].lv || 0)}」`);
  if (g.admin && g.fix && typeof g.fix.awaken === "number"){ const k = Math.max(0, Math.min(AWAKEN_MAX, Math.round(g.fix.awaken))); p.push(`성좌 각성 ${k}단계 「${AWAKEN_NAMES[k]}」(으)로 맞춤`); }
  if (g.admin && g.fix && g.fix.cls) p.push(`${Math.round(g.fix.cls)}클래스 「${TIER_NAME[Math.max(1, Math.min(8, Math.round(g.fix.cls)))]}」(으)로 맞춤`);
  if (g.admin && g.fix && g.fix.stats) for (const k in g.fix.stats) if (STATS[k] && Number(g.fix.stats[k])) { const d = Math.round(Number(g.fix.stats[k])); p.push(`${STATS[k]} ${d > 0 ? "+" : ""}${d}`); }
  if (g.admin && g.fix && Number(g.fix.points)) { const d = Math.round(Number(g.fix.points)); p.push(`능력치 포인트 ${d > 0 ? "+" : ""}${d}`); }
  if (g.admin && g.fix && g.fix.title){ const t = TITLES.find(x => x.id === g.fix.title); if (t) p.push(`칭호 「${esc(titleName(t))}」`); }
  if (g.admin && g.pet && PET_SP[g.pet.sp]) p.push(`사역마 ${PET_SP[g.pet.sp].icon} ${esc(String(g.pet.name || PET_SP[g.pet.sp].name).slice(0, 12))} (LV ${Math.min(PET_MAX_LV, Math.max(1, Number(g.pet.lv) || 1))})`);
  return p.join(" · ") || "마음";
}
function giftOwned(kind, key){
  if (kind === "gold") return me.gold;
  if (kind === "mat") return matCount(key);
  if (kind === "potion") return me.potions || 0;
  if (kind === "mana") return me.manaPotions || 0;
  if (kind === "item") return itemCount(key);
  if (kind === "egg") return EGGS[key] ? eggCount(key) : 0;
  return 0;
}
function giftGet(kind, key){ return kind === "gold" ? gift.gold : kind === "mat" ? (gift.mats[key]||0) : kind === "potion" ? gift.potions : kind === "mana" ? gift.mana : kind === "egg" ? ((gift.eggs || {})[key]||0) : (gift.items[key]||0); }
function giftSet(kind, key, v){
  const max = kind === "gold" ? Math.min(GIFT_GOLD_MAX, me.gold) : giftOwned(kind, key);
  v = Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  if (kind === "gold") gift.gold = v; else if (kind === "mat") gift.mats[key] = v; else if (kind === "potion") gift.potions = v; else if (kind === "mana") gift.mana = v; else if (kind === "egg"){ gift.eggs = gift.eggs || {}; gift.eggs[key] = v; } else gift.items[key] = v;
}
function giftComposer(){
  const to = personOf(gift.to), left = GIFT_DAILY - giftsSentToday();
  const row = (kind, key, name) => { const own = giftOwned(kind, key); if (!own && kind !== "gold") return "";
    const v = giftGet(kind, key);
    return `<div class="grow"><span>${name} <span class="muted num" style="font-size:12px">보유 ${own.toLocaleString()}</span></span>
      <span class="pm"><button data-gq="${kind}:${key||""}:-1" aria-label="${name} 줄이기" ${v<=0?"disabled":""}>−</button>
      <input type="number" inputmode="numeric" ${kind === "gold" ? `id="g-gold"` : `id="g-q-${kind}-${key||""}"`} data-gqi="${kind}:${key||""}" min="0" max="${kind === "gold" ? Math.min(GIFT_GOLD_MAX, me.gold) : own}" step="${kind === "gold" ? 10 : 1}" value="${v}" class="gnum" aria-label="${name} 개수">
      <button data-gq="${kind}:${key||""}:${kind === "gold" ? 10 : 1}" aria-label="${name} 늘리기" ${v >= (kind === "gold" ? Math.min(GIFT_GOLD_MAX, me.gold) : own) ? "disabled" : ""}>+</button></span></div>`; };
  const rows = [row("gold", "", "금화"), ...Object.keys(MATS).map(k => row("mat", k, MATS[k].name)), row("potion", "", "회복 물약"), row("mana", "", "마나 물약"),
    ...Object.keys(ITEMS).map(k => row("item", k, ITEMS[k].name)), ...Object.keys(EGGS).map(k => row("egg", k, `${EGGS[k].icon} ${EGGS[k].name}`))].join("");
  const sum = giftSummary(gift);
  return `<div class="panel stack giftbox">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px">${personLine(to, 36)}<button class="btn mini" data-gift-close="1">닫기</button></div>
    <div class="label">보낼 선물 고르기</div>
    <div class="grows">${rows}</div>
    <label class="stack" style="gap:4px"><span class="label">한마디 (선택)</span>
      <input type="text" id="g-msg" maxlength="${GIFT_MSG_MAX}" placeholder="예: 레이드 같이 가자!" value="${esc(gift.msg)}" style="max-width:none"></label>
    ${gift.err ? `<div class="lerr">${esc(gift.err)}</div>` : ""}
    <div class="row" style="justify-content:space-between;align-items:center;gap:10px">
      <span class="muted" style="font-size:12.5px">${sum ? `보낼 것: ${sum}` : "아무것도 고르지 않았어요"} · 오늘 남은 선물 ${left} / ${GIFT_DAILY}</span>
      <button class="btn primary" data-gift-send="1" ${sum && left > 0 ? "" : "disabled"}>선물 보내기</button></div>
  </div>`;
}
function giftInbox(){
  const box = giftState.inbox, sent = giftState.sent;
  if (!box.length && !sent.length) return "";
  return `${box.length ? `<div class="panel stack" style="border-top:2px solid var(--brass)">
      <span class="label">받은 선물 · ${box.length}</span>
      <div class="flist">${box.map(g => { const p = personOf(g.from, { name:g.fromName, house:g.fromHouse }); return `<div class="fcard col">
        <div class="row" style="justify-content:space-between;align-items:center;gap:8px">${g.admin ? `<div class="row" style="gap:10px;align-items:center"><span class="avatar ph" aria-hidden="true" style="--hc:var(--brass);width:34px;height:34px;font-size:16px">✦</span><div><b style="font-weight:600">아스테리온 학원</b><div class="muted" style="font-size:12.5px">운영자가 보낸 선물</div></div></div>` : personLine(p, 34)}<span class="muted" style="font-size:11.5px">${fmtTime(g.at||0)}</span></div>
        <div style="font-size:13.5px">🎁 ${giftSummary(g)}</div>
        ${g.msg ? `<div class="muted" style="font-size:13px">“${esc(g.msg)}”</div>` : ""}
        <div class="row" style="justify-content:flex-end;gap:6px">${g.admin ? "" : `<button class="btn mini" data-chat-dm="${esc(g.from)}">답장하기</button>`}<button class="btn mini primary" data-gift-take="${esc(g.id)}">받기</button></div>
      </div>`; }).join("")}</div></div>` : ""}
    ${sent.length ? `<div class="panel stack"><span class="label">보낸 선물 · 아직 받지 않음</span>
      <div class="stack" style="gap:4px">${sent.slice(0, 8).map(g => `<div class="row" style="justify-content:space-between;font-size:13px;gap:8px"><span>${esc(personOf(g.to).name)}에게 · ${giftSummary(g)}</span><span class="muted" style="font-size:11.5px;white-space:nowrap">${fmtTime(g.at||0)}</span></div>`).join("")}</div></div>` : ""}`;
}
async function sendGift(){
  if (!gift || !online.db) return;
  const msgEl = document.getElementById("g-msg"); if (msgEl) gift.msg = msgEl.value;
  if (giftsSentToday() >= GIFT_DAILY){ gift.err = `선물은 하루에 ${GIFT_DAILY}번까지 보낼 수 있어요.`; render(); return; }
  if (!accepted().some(f => otherOf(f) === gift.to)){ gift.err = "친구에게만 선물을 보낼 수 있어요."; render(); return; }
  // 보유량 다시 확인
  const g = { gold:gift.gold, mats:{}, potions:gift.potions, mana:gift.mana, items:{}, eggs:{} };
  for (const k in gift.eggs || {}) if (EGGS[k] && gift.eggs[k] > 0) g.eggs[k] = Math.min(gift.eggs[k], eggCount(k));
  if (g.gold > me.gold) g.gold = me.gold;
  for (const k in gift.mats) if (gift.mats[k] > 0) g.mats[k] = Math.min(gift.mats[k], matCount(k));
  for (const k in gift.items) if (gift.items[k] > 0) g.items[k] = Math.min(gift.items[k], itemCount(k));
  g.potions = Math.min(g.potions, me.potions||0); g.mana = Math.min(g.mana, me.manaPotions||0);
  if (!giftSummary(g)){ gift.err = "보낼 것을 골라 주세요."; render(); return; }
  // 먼저 내 가방에서 빼고 저장
  me.gold -= g.gold; for (const k in g.mats) me.mats[k] -= g.mats[k]; for (const k in g.items) me.items[k] -= g.items[k];
  for (const k in g.eggs) me.eggs[k] -= g.eggs[k];
  me.potions -= g.potions; me.manaPotions = (me.manaPotions||0) - g.mana;
  me.giftSent = { day:dayId(), n:giftsSentToday() + 1 };
  try {
    await online.db.collection("gifts").add({ from:online.uid, fromName:me.name, fromHouse:me.house, to:gift.to, gold:g.gold, mats:g.mats, potions:g.potions, mana:g.mana, items:g.items, eggs:g.eggs, msg:(gift.msg||"").trim().slice(0, GIFT_MSG_MAX), at:Date.now() });
    bump("giftSent"); addPts(3);
    const who = personOf(gift.to).name; gift = null; save(); render(); toast(`${who}에게 선물을 보냈어요!`);
  } catch(e){
    me.gold += g.gold; for (const k in g.mats) me.mats[k] += g.mats[k]; for (const k in g.items) me.items[k] += g.items[k];
    for (const k in g.eggs) me.eggs[k] = eggCount(k) + g.eggs[k];
    me.potions += g.potions; me.manaPotions += g.mana; me.giftSent.n--;
    gift.err = e && e.code === "permission-denied" ? "선물을 보낼 권한이 없어요. Firestore 규칙을 확인해 주세요." : "선물을 보내지 못했어요. 다시 시도해 주세요.";
    render();
  }
}
// 받은 선물 기록: 가방에는 바로 넣고, 서버의 선물 문서는 뒤따라 지운다.
// 지우기가 늦거나 실패해도 이 기록 때문에 같은 선물을 두 번 받지 않는다.
function giftTakenSet(){ return new Set(Array.isArray(me && me.giftTaken) ? me.giftTaken : []); }
function giftDelete(id, tries = 0){
  if (!online.db) return;
  online.db.doc(`gifts/${id}`).delete().catch(e => {
    console.warn("받은 선물 문서를 지우지 못했어요:", e && e.code);
    if (tries < 3 && !(e && e.code === "permission-denied")) setTimeout(() => giftDelete(id, tries + 1), 5000 * (tries + 1));
  });
}
async function takeGift(id){
  const g = giftState.inbox.find(x => x.id === id); if (!g || !online.db) return;
  if (giftTakenSet().has(id)) return;
  const pet = g.admin && g.pet && PET_SP[g.pet.sp] ? g.pet : null;
  if (pet && (me.pets || []).length >= PET_SLOTS){ toast(`사역마 자리가 꽉 찼어요 (${PET_SLOTS}마리). 자리를 비운 뒤에 받아 주세요.`); return; }
  me.giftTaken = [...(Array.isArray(me.giftTaken) ? me.giftTaken : []), id].slice(-60);
  me.gold += Math.max(0, Number(g.gold)||0);
  for (const k in g.mats || {}) if (MATS[k]) addMats(Array(Math.max(0, Math.min(999, Number(g.mats[k])||0))).fill(k));
  for (const k in g.items || {}) if (ITEMS[k]) addItem(k, Math.max(0, Math.min(999, Number(g.items[k])||0)));
  for (const k in g.eggs || {}) if (EGGS[k]){ const n = Math.max(0, Math.min(99, Math.round(Number(g.eggs[k]) || 0))); if (n) addEgg(k, n); }
  me.potions += Math.max(0, Number(g.potions)||0); me.manaPotions = (me.manaPotions||0) + Math.max(0, Number(g.mana)||0);
  if (g.admin && g.crops){ const F = farm(); for (const k in g.crops) if (SEEDS[k]){ const c = Math.max(0, Math.min(999, Math.round(Number(g.crops[k]) || 0))); if (c) F.crops[k] = (F.crops[k] || 0) + c; } }
  if (g.admin && g.wick){ const c = Math.max(0, Math.min(9999, Math.round(Number(g.wick) || 0))); if (c){ myLn().wick += c; pushLog(`운영자 선물: 별빛 심지 ${c}`); } }
  if (g.admin && g.fix && g.fix.level){
    const lv = Math.max(1, Math.min(200, Math.round(Number(g.fix.level) || 1)));
    if (lv !== me.level){ me.level = lv; me.exp = 0; pushLog(`운영자 보정: 레벨 ${lv}`); }
  }
  if (g.admin && g.fix && g.fix.cls){
    const c = Math.max(1, Math.min(8, Math.round(Number(g.fix.cls) || 1)));
    if (c !== clsOf(me)){ me.cls = c; me.trialCd = 0; pushLog(`운영자 보정: ${c}클래스 「${TIER_NAME[c]}」`); }
  }
  // 성좌 각성: 단계마다 모든 능력치 +AWAKEN_STAT도 함께 맞춘다 (내리면 그만큼 뺀다)
  if (g.admin && g.fix && g.fix.weapon && WEAPONS[g.fix.weapon.id]){
    const id = g.fix.weapon.id, lv = Math.max(0, Math.min(WEAPON_MAX, Math.round(Number(g.fix.weapon.lv) || 0)));
    me.weapons = me.weapons || {}; const had = !!me.weapons[id];
    me.weapons[id] = { ...(me.weapons[id] || {}), lv }; if (!me.equip) me.equip = id;
    pushLog(`운영자 ${had ? "보정" : "선물"}: ${WEAPONS[id].name} +${lv}`);
  }
  // 로브·장신구: 없으면 주고, 있으면 강화 단계를 맞춘다 (착용 중인 게 없으면 바로 착용)
  for (const sl of ["robe", "acc"]){
    const fx = g.admin && g.fix && g.fix[sl]; if (!fx || !GEAR[sl][fx.id]) continue;
    const lv = Math.max(0, Math.min(GEAR_MAX, Math.round(Number(fx.lv) || 0)));
    me.gear = me.gear || {}; me.gear[sl] = me.gear[sl] || {}; const had = !!me.gear[sl][fx.id];
    me.gear[sl][fx.id] = { ...(me.gear[sl][fx.id] || {}), lv }; me.gearEq = me.gearEq || {}; if (!me.gearEq[sl]) me.gearEq[sl] = fx.id;
    if (!had) bump("gearGot");
    pushLog(`운영자 ${had ? "보정" : "선물"}: ${GEAR[sl][fx.id].name} +${lv}`);
  }
  if (g.admin && g.fix && typeof g.fix.awaken === "number"){
    const to = Math.max(0, Math.min(AWAKEN_MAX, Math.round(g.fix.awaken))), from = awkOf(me);
    if (to !== from){ me.stats = me.stats || {}; const d = (to - from) * AWAKEN_STAT;
      for (const k in STATS) me.stats[k] = Math.max(1, (Number(me.stats[k]) || 0) + d);
      me.awaken = to; me.awkCd = 0; pushLog(`운영자 보정: 성좌 각성 ${to}단계 「${AWAKEN_NAMES[to]}」 (모든 능력치 ${d > 0 ? "+" : ""}${d})`); }
  }
  // 운영자가 주는 칭호: 조건과 상관없이 바로 얻는다 (가장 긴 밤의 새벽은 보상 기록도 함께 맞춘다)
  if (g.admin && g.fix && g.fix.title){ const t = TITLES.find(x => x.id === g.fix.title);
    if (t){ me.titles = me.titles || []; if (t.id === "ln_dawn" && !cnt("lnGoal")) bump("lnGoal");
      if (!me.titles.includes(t.id)){ me.titles.push(t.id); pushLog(`운영자 선물: 칭호 「${titleName(t)}」`); } } }
  if (g.admin && g.fix && g.fix.stats){
    me.stats = me.stats || {}; const ch = [];
    for (const k in g.fix.stats){ if (!STATS[k]) continue; const d = Math.max(-99, Math.min(99, Math.round(Number(g.fix.stats[k]) || 0))); if (!d) continue;
      me.stats[k] = Math.max(1, (Number(me.stats[k]) || 0) + d); ch.push(`${STATS[k]} ${d > 0 ? "+" : ""}${d}`); }
    if (ch.length) pushLog(`운영자 보정: ${ch.join(", ")}`);
  }
  if (g.admin && g.fix && Number(g.fix.points)){
    const d = Math.max(-99, Math.min(99, Math.round(Number(g.fix.points)))); me.points = Math.max(0, (Number(me.points) || 0) + d); pushLog(`운영자 보정: 능력치 포인트 ${d > 0 ? "+" : ""}${d}`);
  }
  if (pet){
    me.pets = me.pets || []; const pid = "p" + Date.now().toString(36) + Math.floor(Math.random()*36).toString(36);
    me.pets.push({ id:pid, sp:pet.sp, name:String(pet.name || PET_SP[pet.sp].name).trim().slice(0, 12) || PET_SP[pet.sp].name, lv:Math.min(PET_MAX_LV, Math.max(1, Math.round(Number(pet.lv) || 1))), exp:0, born:Date.now() });
    if (!me.petActive) me.petActive = pid;
  }
  bump("giftGot"); giftState.inbox = giftState.inbox.filter(x => x.id !== id);
  pushLog(`${g.fromName || "친구"}의 선물을 받음 (${giftSummary(g)})`);
  save(); flushSave(); render(); toast(`선물을 받았어요: ${giftSummary(g).replace(/<[^>]+>/g, "")}`);
  giftDelete(id);
}
function giftClick(d){
  if (d.giftTo){ gift = { to:d.giftTo, gold:0, mats:{}, potions:0, mana:0, items:{}, eggs:{}, msg:"", err:"" }; render(); window.scrollTo(0, 0); return; }
  if (d.giftClose){ gift = null; render(); return; }
  if (d.gq && gift){ const [kind, key, step] = d.gq.split(":"); const m = document.getElementById("g-msg"); if (m) gift.msg = m.value; giftSet(kind, key, giftGet(kind, key) + Number(step)); gift.err = ""; render(); return; }
  if (d.giftSend){ sendGift(); return; }
  if (d.giftTake){ takeGift(d.giftTake); return; }
}
document.addEventListener("input", ev => {
  if (!gift) return;
  if (ev.target.id === "g-msg") gift.msg = ev.target.value;
});
document.addEventListener("change", ev => {
  if (ev.target.id !== "mkt-n" || typeof market === "undefined") return;
  const k = market.sel.item, M = MARKET_ITEMS[k], have = M ? M.have() : 1;
  market.sel.n = Math.max(1, Math.min(Math.max(1, Math.min(have, MARKET_MAX_N)), Math.floor(Number(ev.target.value) || 1))); render();
});
// 선물 수량: − + 버튼 말고도 칸에 숫자를 바로 넣을 수 있다 (가진 수를 넘으면 가진 만큼으로 맞춘다)
document.addEventListener("change", ev => {
  const q = ev.target.dataset && ev.target.dataset.gqi; if (!gift || !q) return;
  const [kind, key] = q.split(":"); const m = document.getElementById("g-msg"); if (m) gift.msg = m.value;
  giftSet(kind, key, ev.target.value); gift.err = ""; render();
});
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target.dataset && (ev.target.dataset.gqi || ev.target.id === "mkt-n")){ ev.preventDefault(); ev.target.blur(); } });
