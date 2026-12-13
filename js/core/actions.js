/* ============ 행동 ============ */
function nextDay(){ me.day++; }
function gainExp(n){ const pt = activePet(); const pb = pt ? (pt.sp === "owl" ? (5 + pt.lv)/100 : pt.sp === "dragon" ? .15 : 0) : 0; me.exp += Math.round(n * ((me.profile?.background==="scholar" ? 1.1 : 1) + pb + (buffOn("exp") ? .2 : 0) + (typeof foodEff === "function" ? foodEff("exp") : 0))); levelCheck(); }
function addFatigue(n){ me.fatigue = Math.min(100, me.fatigue + Math.round(n * (me.trait==="capricorn" ? tv("capricorn", me) : 1))); }
document.addEventListener("click", ev => {
  const b = ev.target.closest("button, [data-place]"); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.lmode){ login.mode = d.lmode; login.error = ""; login.info = ""; render(); return; }
  if (d.resetPw){ doResetPw(); return; }
  if (d.logout){ if (window.firebase && authUser){ stopPresence(true); const fl = me && me._dirty ? flushSave() : null; Promise.resolve(fl).finally(() => { me = null; setTimeout(() => firebase.auth().signOut(), 150); }); } return; }
  if (d.group){ const g = TAB_GROUPS.find(x => x.id === d.group); if (!g) return; bioEdit = false; relEdit = null; enhResult = null; tab = lastTabOf[g.id] || g.tabs[0][0]; render(); return; }
  if (d.tab){ gearRes = null; if (d.tab !== "friends") gift = null; if (d.tab !== "notice"){ notice.draft = null; notice.editId = null; } bioEdit = false; relEdit = null; enhResult = null; tab = d.tab; confirmReset = false; render(); return; }
  if (!me && draft){ createClick(b, d); return; }
  if (d.photoDel){ delete me.photo; delete me.thumb; delete me.thumbOf; save(); flushSave(); render(); toast("프로필 사진을 지웠어요."); return; }
  if (d.giftTo || d.giftClose || d.gq || d.giftSend || d.giftTake){ giftClick(d); return; }
  if (d.chatOpen || d.chatCreateOpen || d.chatDel || d.chatMode || d.chatBack || d.chatPick || d.chatCreate || d.chatMembers || d.chatInvite || d.chatLeave || d.chatDm){ chatClick(d); return; }
  if (d.wbuy || d.wequip || d.wenh){ weaponClick(d); return; }
  if (d.gbuy || d.gequip || d.genh){ gearClick(d); return; }
  if ((d.notice || d.noticeHide || d.ntype || d.noticeEdit || d.noticeAsk || d.noticeDel) && noticeClick(d)) return;
  if (d.copyUid){ const t = online.uid || ""; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast("계정 ID를 복사했어요.")).catch(() => { const el = $("#my-uid"); if (el){ const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } toast("계정 ID를 선택했어요. Ctrl+C로 복사하세요."); }); return; }
  if (d.pet || d.petIncubate || d.petPick || d.petFeed || d.petEdit || d.petRename || d.petFree || d.petFreeOk || d.petFreeNo){ petClick(d); return; }
  if (d.spellbook){ spellOpen = !spellOpen; try { localStorage.setItem("asterion-spellbook", spellOpen ? "open" : "closed"); } catch(e){} render(); return; }
  if (d.tut){ tutClick(d); return; }
  if (d.duo){ duoClick(d); return; }
  if (d.tower === "fight"){ startTowerFight(); return; }
  if (d.fishClaim){ claimFishPrize(); return; }
  if (d.tower === "skipAsk"){ towerSkipAsk = true; render(); return; }
  if (d.tower === "skipNo"){ towerSkipAsk = false; render(); return; }
  if (d.tower === "skip"){ towerSkip(); return; }
  if (d.board || d.bopen || d.bcat || d.bcatW || d.bcmtDel || d.breply){ boardClick(d); return; }
  if (d.mktItem){ market.sel.item = d.mktItem; market.sel.n = 1; render(); return; }
  if (d.mktN){ market.sel.n = Math.max(1, (market.sel.n || 1) + Number(d.mktN)); render(); return; }
  if (d.mktList){ listItem(); return; }
  if (d.mktCancel){ cancelListing(d.mktCancel); return; }
  if (d.mktBuy){ buyListing(d.mktBuy); return; }
  if (d.tripPet){ tripSel.pid = d.tripPet; render(); return; }
  if (d.tripDest){ if (TRIP_DEST[d.tripDest]) tripSel.dest = d.tripDest; render(); return; }
  if (d.tripH){ tripSel.h = Number(d.tripH) || 4; render(); return; }
  if (d.tripGo){ startTrip(); return; }
  if (d.tripClaim){ claimTrip(d.tripClaim); return; }
  if (d.tripQuitAsk){ tripQuitAsk = d.tripQuitAsk; render(); return; }
  if (d.tripQuit){ if (d.tripQuit === "no"){ tripQuitAsk = null; render(); } else quitTrip(d.tripQuit); return; }
  if (d.festBuy){ festBuy(d.festBuy); return; }
  if (d.festClaim !== undefined){ festClaim(d.src === "prev" ? "prev" : "cur", Number(d.festClaim)); return; }
  if (d.rename){
    if (d.rename === "edit"){ nameEdit = me.name; nameErr = ""; render(); const el = $("#me-rename"); if (el){ el.focus(); el.select(); } return; }
    if (d.rename === "cancel"){ nameEdit = null; nameErr = ""; render(); return; }
    if (d.rename === "save"){ renameMe(); return; }
  }
  if (d.claim){ claimReward(); return; }
  if (d.raid === "fight"){ startRaidFight(); return; }
  if (d.raidClaim){ claimRaid(d.raidClaim); return; }
  if (d.qclaim){ const [k, q] = d.qclaim.split(":"); claimQuest(k, q); return; }
  if (d.qbonus){ claimBonus(d.qbonus); return; }
  if (d.dex){ dexTab = d.dex; render(); return; }
  if (d.dexrw){ const [c, p] = d.dexrw.split(":"); claimDex(c, Number(p)); return; }
  if (d.rel){ relClick(d); return; }
  if (d.bio){
    if (d.bio === "edit"){ bioEdit = true; bioDraft = me.bio || ""; render(); const t = $("#f-bio"); if (t){ t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
    if (d.bio === "cancel"){ bioEdit = false; render(); return; }
    if (d.bio === "save"){ me.bio = bioDraft.trim().slice(0, BIO_MAX); bioEdit = false; save(); render(); toast("캐릭터 설정을 저장했어요."); return; }
  }
  if (d.titles){ titleOpen = !titleOpen; render(); return; }
  if (d.title){ if ((me.titles||[]).includes(d.title)){ me.title = me.title === d.title ? null : d.title; save(); render(); toast(me.title ? `「${titleLabel(me.title)}」 칭호를 달았어요.` : "칭호를 뗐어요."); } return; }
  if (d.spend){ if (me.points>0){ me.stats[d.spend]++; me.points--; bump("spend"); save(); render(); } return; }
  if (d.buy){ const i = SHOP.find(x => x.id === d.buy); if (!i || me.gold < i.price || (i.can && !i.can())) return;
    lastBuyMsg = null; me.gold -= i.price; bump("spent", i.price); i.buy(); save(); render(); toast(lastBuyMsg || i.done || `${i.name}을(를) 샀어요.`); return; }
  if (d.fr){
    if (d.fr === "ask"){ unfriendAsk = d.who; render(); return; }
    if (d.fr === "keep"){ unfriendAsk = null; render(); return; }
    friendAction(d.fr, d.who); return;
  }
  if (d.place){ mapSel = d.place; render(); return; }
  if (d.do){ doActivity(d.do); return; }
  if (d.dreamMode){ if (DREAM_MODES[d.dreamMode]) dreamSel.mode = d.dreamMode; render(); return; }
  if (d.dreamH){ dreamSel.h = dreamHours({ h:d.dreamH }); render(); return; }
  if (d.dream === "start"){ startDream(); return; }
  if (d.finish){ finishTask(); return; }
  if (d.cancel){ if (d.cancel === "ask") cancelAsk = true; else if (d.cancel === "yes"){ pushLog(`${ACTS[me.task.id].name} 취소`); const wasTt = me.task.tt; me.task = null; cancelAsk = false; if (wasTt && me.tt){ me.tt.res.push({ note:1, res:"시간표를 중간에 그만뒀어요." }); me.tt.q = []; ttEnd("cancel"); } save(); } else cancelAsk = false; render(); return; }
  if (d.choice && pendingEvent && !pendingEvent.result){
    const c = pendingEvent.ev.choices[Number(d.choice)]; if (c.need && !c.need()) return;
    dexAdd("ev", pendingEvent.ev.title); pendingEvent.result = c.go(); bump("event"); addPts(3); pushLog(`뜻밖의 일: ${pendingEvent.ev.title}`); levelCheck(); save(); render(); return; }
  if (d.evdone){
    const pe = pendingEvent;
    if (pe && pe.next){ pendingEvent = { ev:pe.next, result:null, place:pe.place }; save(); render(); return; }
    if (pe && pe.battle){ pendingEvent = null; startBattle("train", pe.battle); if (pe.deep) battle.deep = true; battle.mult = pe.mult || 1; save(); return; }
    pendingEvent = null; if (pendingBattle){ const f = pendingBattle; pendingBattle = null; startBattle("train", f); battle.mimic = /미믹/.test(f.name); save(); return; } save(); render(); return; }
  if (d.craft){ const r = RECIPES.find(x => x.id === d.craft); if (!r) return; doCraft(r.id, d.n === "all" ? maxCraft(r) : Number(d.n) || 1); return; }
  if (d.spell){ playerTurn(d.spell); return; }
  if (d.bf){ if (!battle || battle.over) return; if (d.bf === "yes") forfeitBattle(); else { battle.forfeitAsk = d.bf === "ask"; render(); } return; }
  if (b.id === "next-foe"){ continueTrial(); return; }
  if (b.id === "leave"){ const k = battle.kind; battle = null; save(); tab = k === "trial" || k === "awaken" ? "room" : k === "raid" ? "raid" : k === "tower" ? "tower" : k === "escape" ? "escape" : k === "lab" ? "lab" : "day"; render(); return; }
  if (d.trial){ startTrial(); return; }
  if (d.awaken){ startAwaken(); return; }
});

document.addEventListener("keydown", ev => {
  const n = ev.target.closest && ev.target.closest(".node[data-place]");
  if (n && (ev.key === "Enter" || ev.key === " ")){ ev.preventDefault(); n.dispatchEvent(new MouseEvent("click", {bubbles:true})); setTimeout(()=>{ const m = document.querySelector(`.node[data-place="${n.dataset.place}"]`); if (m) m.focus(); }, 0); }
});
