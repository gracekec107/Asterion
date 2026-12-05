/* ============ 클럽 원정 · 무너진 성채 (전투클럽 전용 파티 콘텐츠) ============
   같은 전투클럽 클럽원끼리 1~5명이 원정대를 꾸려 3단계를 돌파한다. 파티 레이드와 같은 방식으로 움직인다:
   민첩 순 행동, 적의 공격은 원정대 전원을 동시에 때림. 적 체력은 원정대 인원에 비례해서, 사람이 많다고 쉬워지지 않는다. */
const CX_NAME = "무너진 성채", CX_DAILY = 2, CX_FATIGUE = 15, CX_TURNS = 70;
const CX_STAGES = [
  { name:"무너진 성문",     foe:"성채의 문지기",     hp:0.7, pow:.45, lv:0 },
  { name:"피에 젖은 회랑",   foe:"망령 기사단장",     hp:0.8, pow:.5,  lv:0 },
  { name:"별이 꺼진 왕좌",   foe:"성채의 주인 · 바르도스", hp:0.9, pow:.55, lv:1, boss:true },
];
function cxRunsToday(){ return me && me.cxRuns && me.cxRuns.day === dayId() ? me.cxRuns.n || 0 : 0; }
function cxBlock(){
  if (!club.mine) return "전투클럽에 들어가야 원정을 떠날 수 있어요.";
  if (cxRunsToday() >= CX_DAILY) return `오늘은 원정을 다 다녀왔어요. (하루 ${CX_DAILY}번)`;
  if (me.fatigue > 100 - CX_FATIGUE) return "너무 지쳤어요. 조금 쉬었다가 가요.";
  return "";
}
// 단계별 적: 원정대 평균 레벨 + 단계 보정, 체력은 인원 수만큼 늘어난다
function cxBoss(stage, avgLv, n){
  const S = CX_STAGES[stage], houses = Object.keys(HOUSES), wk = Math.floor((weekStart(Date.now()) + KST) / WEEK);
  const house = houses[(wk + stage) % houses.length], L = Math.max(1, Math.round(avgLv) + S.lv);
  const f = makeFighter({ name:S.foe, house, level:L, stats:scaledStats(house, L), trait:"leo", cls:Math.min(8, 1 + Math.floor(L / 11)) }, false);
  if (!S.boss) f.spells = f.spells.filter(x => !x.once);
  // 체력이 원정대 인원만큼 커서, 최대 체력 비율로 회복하는 주문은 쓰지 않는다
  f.spells = f.spells.filter(x => !(!x.pow && [].concat(x.fx || []).some(k => ["heal", "bless", "cleanse"].includes(k))));
  const ease = Math.min(1, .7 + .03 * L);
  f.bhp = f.mhp; f.mhp = Math.round(f.mhp * S.hp * Math.max(1, n) * ease); f.hp = f.mhp; f.spellMult = S.pow * ease; f.drainMult = .5;
  return f;
}
function cxStageClear(){
  const b = battle;
  addLog(`${b.e.name}을(를) 쓰러뜨렸다!`, "s");
  if (b.stage >= CX_STAGES.length - 1){ b.over = true; b.result = true; addLog(`${CX_NAME} 원정 성공! 왕좌에 다시 별빛이 깃들었다.`, "s"); return true; }
  b.stage++;
  b.e = cxBoss(b.stage, b.lv || 1, b.order.length);
  for (const u of b.order){ const f = b.f[u]; if (f.left) continue;
    const down = f.hp <= 0; f.hp = Math.min(f.mhp, Math.max(0, f.hp) + Math.round(f.mhp * (down ? .3 : .4))); f.mp = Math.min(f.mmp, f.mp + Math.round(f.mmp * .4)); f.fx = {}; f.guard = false;
    if (down) addLog(`${f.name}이(가) 클럽원들의 손을 잡고 다시 일어섰다.`, "s"); }
  addLog(`— ${b.stage + 1}단계 · ${CX_STAGES[b.stage].name} · ${b.e.name} (LV ${b.e.level}) —`, "s");
  addLog("숨을 고르며 체력과 마나를 회복했다.", "s");
  b.ro = rpOrd(b); b.phase = b.ro.find(k => k === "boss" || (b.f[k].hp > 0 && !b.f[k].left)) || "boss";
  if (b.phase === "boss") rpTurnStart(b.e);
  return true;
}
function cxReward(stages, L, full){
  const rw = { exp:(100 + L * 30) * stages, gold:(80 + L * 15) * stages, dust:2 * stages, pts:20 * stages };
  if (full) rw.item = { elixir:1 };
  return rw;
}
async function cxFinish(b, early){
  const cleared = b.result ? CX_STAGES.length : b.stage, L = me.level, rw = cxReward(cleared, L, !!b.result), extra = [];
  if (cleared) giveRw(rw); else gainExp(20 + L * 5);
  if (b.result){ bump("cxClear"); if (Math.random() < .25){ addEgg("star"); extra.push("✨ 별빛 알"); } }
  { const lw = cleared ? lnGain(2) : 0; if (lw) extra.push(`✦ 별빛 심지 +${lw}`); }
  b.reward = `${b.result ? `${CX_NAME} 원정 성공!` : cleared ? `${cleared}단계까지 돌파` : "1단계를 넘지 못했어요"} · ${cleared ? rwText(rw) : `경험치 ${20 + L * 5}`}${extra.length ? " · " + extra.join(" · ") : ""}
    <div class="muted" style="font-size:13px;margin-top:4px">오늘 원정 ${cxRunsToday()} / ${CX_DAILY}</div>`;
  pushLog(`클럽 원정 ${CX_NAME}: ${b.result ? "성공" : `${cleared}단계까지`}`);
  levelCheck(); save();
  // 클럽 기록 (이번 주 성공 횟수·최고 단계): 원정을 떠난 클럽원 중 방장 자리의 한 사람만 기록
  if (online.db && club.mine && b.doc && b.doc.club === club.mine.id && b.doc.leader === online.uid){
    const ref = online.db.doc(`clubs/${club.mine.id}`), wk = seasonId(Date.now());
    try { await safeTx(ref, c => { if (!c) return null; const cur = c.cx && c.cx.wk === wk ? c.cx : { wk, clears:0, best:0 };
      return { cx:{ wk, clears:(cur.clears || 0) + (b.result ? 1 : 0), best:Math.max(cur.best || 0, cleared) } }; }); } catch(e){ console.warn("클럽 원정 기록을 남기지 못했어요:", e && e.code); }
  }
}
function cxWeek(c){ const wk = seasonId(Date.now()); return c && c.cx && c.cx.wk === wk ? c.cx : { clears:0, best:0 }; }
// 같은 클럽의 모집 중인 원정대
function cxLobbyWatch(on){
  const c = club.mine;
  if (on && c && online.db && rp.cxFor !== c.id){
    if (rp.cxUnsub) rp.cxUnsub(); rp.cxFor = c.id;
    rp.cxUnsub = online.db.collection("rparties").where("club", "==", c.id).onSnapshot(qs => {
      rp.cxLobbies = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
      if (tab === "club" && !battle) render();
    }, e => console.warn("원정대를 불러오지 못했어요:", e && e.code));
  } else if (!on && rp.cxUnsub){ rp.cxUnsub(); rp.cxUnsub = null; rp.cxFor = null; rp.cxLobbies = []; }
}
function cxPanel(){
  const c = club.mine; if (!c) return "";
  cxLobbyWatch(true);
  const why = cxBlock(), my = rpMyLobby("club"), wkr = cxWeek(c);
  const stageList = `<div class="cxstages">${CX_STAGES.map((S, i) => `<div class="cxstage${S.boss ? " boss" : ""}"><span class="muted" style="font-size:11.5px">${i + 1}단계 · ${S.name}</span><b>${S.foe}</b></div>`).join("")}</div>`;
  let body;
  if (my){
    const lead = my.leader === online.uid, n = my.members.length;
    body = `<div class="rpmembers">${my.members.map(u => { const p = personOf(u, { name:(my.names || {})[u] || "학생" }); return `<div class="row plink" style="gap:8px;align-items:center"${pAttr(u)}>${avatar(p, 30)}<div><b style="font-weight:600">${esc(p.name)}</b>${u === my.leader ? ` <span class="muted" style="font-size:11.5px">대장</span>` : ""}<div class="muted" style="font-size:12px">LV ${p.level || "?"}</div></div></div>`; }).join("")}
      ${Array.from({ length:Math.max(0, Math.min(CLUB_MAX, c.members.length) - n) }, () => `<div class="rpempty muted">빈자리</div>`).join("")}</div>
      <p class="muted" style="margin:0;font-size:12.5px">${lead ? "몇 명이든 바로 출발할 수 있어요." : "원정대장이 출발하면 자동으로 전투가 시작돼요."} 출발하면 모두 원정 기회 1번과 피로 +${CX_FATIGUE}을 써요.</p>
      <div class="row" style="gap:6px;justify-content:flex-end">${lead ? `<button class="btn" data-rp="leave" data-id="${my.id}">원정대 해산</button><button class="btn primary" data-rp="start" data-id="${my.id}" ${why || rp.busy ? "disabled" : ""}>${n}명으로 출발</button>` : `<button class="btn" data-rp="leave" data-id="${my.id}">원정대 나가기</button>`}</div>`;
  } else {
    const open = (rp.cxLobbies || []).filter(d => rpFresh(d, "club") && !(d.members || []).includes(online.uid));
    body = `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-rp="make" data-mode="club" ${why || rp.busy ? "disabled" : ""}>원정대 모으기</button><button class="btn" data-rp="solo" data-mode="club" ${why || rp.busy ? "disabled" : ""}>혼자 출발</button></div>
      ${why ? `<div class="muted" style="font-size:12.5px">${esc(why)}</div>` : ""}
      ${open.length ? `<div class="stack" style="gap:6px">${open.map(d => `<div class="fgoal"><div><b style="font-weight:600">${esc((d.names || {})[d.leader] || "학생")}의 원정대</b> <span class="muted num" style="font-size:12px">${d.members.length}명</span>
        <div class="muted" style="font-size:12px">${d.members.map(u => esc((d.names || {})[u] || "학생")).join(" · ")}</div></div>
        <button class="btn mini primary" data-rp="join" data-mode="club" data-id="${d.id}" ${why || rp.busy ? "disabled" : ""}>참가</button></div>`).join("")}</div>` : `<p class="muted" style="margin:0;font-size:13px">지금 모집 중인 원정대가 없어요.</p>`}`;
  }
  return `<div class="panel stack cxbox"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">⚔️ 클럽 원정 · ${CX_NAME}</span><span class="muted" style="font-size:12px">오늘 ${cxRunsToday()} / ${CX_DAILY}번</span></div>
    <p class="muted" style="margin:0;font-size:13px">우리 클럽원끼리만 갈 수 있는 원정이에요. 세 단계를 차례로 돌파하면 성공이고, 단계 사이에 체력과 마나를 40% 회복해요. 행동은 민첩 순이고 <b style="color:var(--vellum)">적의 공격은 원정대 전원을 동시에 때려요.</b> 적 체력은 원정대 인원만큼 늘어나요.</p>
    ${stageList}
    <div class="muted" style="font-size:12.5px">보상 · 단계마다 경험치·금화·별가루, 성공하면 별빛 영약 + 25% 확률로 별빛 알 · 이번 주 우리 클럽 성공 <b class="num" style="color:var(--brass)">${wkr.clears}</b>번 · 최고 ${wkr.best}단계</div>
    ${body}</div>`;
}
