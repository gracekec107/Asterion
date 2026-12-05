/* ============ 성좌 각성 ============ */
// 운명의 성좌를 5단계까지 깨운다. 단계마다 성좌의 힘이 강해지고 모든 능력치 +2.
const AWAKEN_MAX = 5, AWAKEN_STAT = 2, AWAKEN_FATIGUE = 20, AWAKEN_CD = 30*60000;
const AWAKEN_NAMES = ["잠든 성좌", "첫 번째 빛", "두 번째 빛", "세 번째 빛", "네 번째 빛", "완전한 각성"];
const AWAKEN = [
  { lv:5,  gold:500,   mats:{ dust:5 },              items:{} },
  { lv:12, gold:1500,  mats:{ dust:10, nectar:5 },   items:{ elixir:1 } },
  { lv:20, gold:4000,  mats:{ dust:20, moss:10 },    items:{ elixir:2 } },
  { lv:30, gold:8000,  mats:{ dust:35, water:15 },   items:{ elixir:3 } },
  { lv:40, gold:15000, mats:{ dust:50, nectar:20 },  items:{ elixir:5 } },
];
function awkOf(f){ return Math.max(0, Math.min(AWAKEN_MAX, Math.round(Number(f && f.awaken) || 0))); }
// 성좌 효과 수치 (L = 각성 단계)
const TV = {
  aries:L => 1.4 + .08*L,  taurus:L => 1.4 + .08*L,  gemini:L => .2 + .03*L,  cancer:L => .7 - .04*L,
  leo:L => 1.15 + .03*L,   virgo:L => .35 + .05*L,   libra:L => .25 - .02*L,  scorpio:L => .25 + .05*L,
  ophiuchus:L => .1 + .02*L, sagittarius:L => 10 + 2*L, capricorn:L => .6 - .05*L, aquarius:L => .03 + .01*L, pisces:L => 6 + 1.2*L,
};
function tv(t, f){ return TV[t](awkOf(f)); }
const pct = x => Math.round(x * 100);
const TRAIT_AWK = {
  aries:L => `전투 첫 턴에 반드시 먼저 행동하고, 그 턴 주는 피해 +${pct(TV.aries(L) - 1)}%`,
  taurus:L => `전투에서 얻는 경험치·금화 +${pct(TV.taurus(L) - 1)}%`,
  gemini:L => `공격 주문이 ${pct(TV.gemini(L))}% 확률로 한 번 더 적중`,
  cancer:L => `체력 25% 이하일 때 받는 피해 ${pct(1 - TV.cancer(L))}% 감소`,
  leo:L => `소속 탑 주문 위력 +${pct(TV.leo(L) - 1)}%`,
  virgo:L => `수업에서 추가 성장할 확률 12% → ${pct(TV.virgo(L))}% · 5레벨마다 레벨업 보너스 +1점`,
  libra:L => `방어 결계 피해 감소 60% → ${pct(1 - TV.libra(L))}%`,
  scorpio:L => `공격이 적중하면 ${pct(TV.scorpio(L))}% 확률로 상대를 2턴간 중독`,
  ophiuchus:L => `공격으로 준 피해의 ${pct(TV.ophiuchus(L))}% 회복`,
  sagittarius:L => `치명타 피해 +${TV.sagittarius(L)}%`,
  capricorn:L => `피로가 ${pct(1 - TV.capricorn(L))}% 덜 쌓이고, 저절로 1.5배 빨리 풀림 (4분마다 1)`,
  aquarius:L => `전투 중 매 턴 최대 마나의 ${pct(TV.aquarius(L))}%만큼 마나 회복`,
  pisces:L => `회피율 +${+TV.pisces(L).toFixed(1)}%`,
};
function traitDesc(t, L){ return TRAIT_AWK[t] ? TRAIT_AWK[t](L || 0) : (TRAITS[t] ? TRAITS[t].desc : ""); }
function awkCdLeft(){ return Math.max(0, (me.awkCd || 0) - Date.now()); }
function awkReqs(step){
  const A = AWAKEN[step - 1], r = [];
  r.push({ label:`레벨 ${A.lv} 이상`, ok:me.level >= A.lv });
  r.push({ label:`금화 ${A.gold.toLocaleString()}`, ok:me.gold >= A.gold });
  for (const k in A.mats) r.push({ label:`${MATS[k].name} ${A.mats[k]}`, ok:matCount(k) >= A.mats[k] });
  for (const k in A.items) r.push({ label:`${ITEMS[k].name} ${A.items[k]}`, ok:itemCount(k) >= A.items[k] });
  return r;
}
function awakenPanel(){
  const t = fixTrait(me.trait), T = TRAITS[t]; if (!T) return "";
  const L = awkOf(me), next = L + 1, maxed = L >= AWAKEN_MAX;
  const pips = Array.from({ length:AWAKEN_MAX }, (_, i) => `<span class="awkpip${i < L ? " on" : ""}">${i < L ? "★" : "☆"}</span>`).join("");
  const reqs = maxed ? [] : awkReqs(next), ok = reqs.every(x => x.ok), cd = awkCdLeft();
  return `<div class="panel stack awkpanel">
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span class="label">성좌 각성 · ${T.sym} ${T.name}</span><span class="awkpips">${pips}</span></div>
    <div><b style="font-family:var(--f-display);font-size:17px;color:var(--brass)">${AWAKEN_NAMES[L]}</b> <span class="muted" style="font-size:13px">· ${L}/${AWAKEN_MAX}단계</span></div>
    <div class="notice" style="color:var(--vellum)"><b style="color:var(--brass);font-weight:600">${T.title}</b> <span class="muted">· 지금</span> ${traitDesc(t, L)}</div>
    ${maxed ? `<p style="margin:0;color:var(--brass)">성좌가 완전히 깨어났어요. 별자리의 힘이 온전히 당신의 것이에요.</p>` : `
      <div style="font-size:13.5px"><span class="muted">${next}단계 「${AWAKEN_NAMES[next]}」가 되면</span> → ${traitDesc(t, next)} <span class="muted">· 모든 능력치 +${AWAKEN_STAT}</span></div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${reqs.map(x => `<span class="tag${x.ok ? " good" : ""}" style="font-size:12px">${x.ok ? "✓" : "·"} ${x.label}</span>`).join("")}</div>
      <p class="muted" style="margin:0;font-size:12.5px">각성하려면 내 성좌가 비추는 <b style="color:var(--vellum)">'성좌의 그림자'</b>를 이겨야 해요. 나와 똑같은 주문과 성좌를 쓰는 강한 그림자예요. 이기면 재료가 쓰이고 각성해요. 지면 재료는 그대로지만 피로가 쌓이고 ${AWAKEN_CD/60000}분 동안 다시 도전할 수 없어요.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-awaken="1" ${!ok || cd || battle || pendingEvent || me.fatigue > 100 - AWAKEN_FATIGUE ? "disabled" : ""}>${cd ? `${fmtCd(cd)} 뒤에 다시 도전` : me.fatigue > 100 - AWAKEN_FATIGUE ? "너무 지쳤어요" : `각성의 시련 도전 (피로 +${AWAKEN_FATIGUE})`}</button></div>`}
  </div>`;
}
function startAwaken(){
  const L = awkOf(me), next = L + 1; if (next > AWAKEN_MAX || battle || pendingEvent) return;
  if (!awkReqs(next).every(x => x.ok) || awkCdLeft() || me.fatigue > 100 - AWAKEN_FATIGUE) return;
  addFatigue(AWAKEN_FATIGUE);
  const t = fixTrait(me.trait), m = .92 + .02 * next, st = {};
  for (const k in me.stats) st[k] = Math.round(me.stats[k] * m);
  const foe = { name:`${TRAITS[t].name}의 그림자`, house:me.house, level:me.level, stats:st, trait:t, cls:clsOf(me), awaken:next };
  startBattle("awaken", foe);
  battle.awaken = { to:next };
  addLog(`별빛 아래에서 ${TRAITS[t].name}이(가) 그림자를 드리웠다. 나 자신을 넘어서야 성좌가 깨어난다.`, "s");
  save(); render();
}
function finishAwaken(win){
  const to = battle.awaken.to, t = fixTrait(me.trait);
  if (win){
    const A = AWAKEN[to - 1];
    if (!awkReqs(to).every(x => x.ok)){ battle.reward = "재료가 모자라 각성하지 못했어요."; return; }
    me.gold -= A.gold; for (const k in A.mats) me.mats[k] -= A.mats[k]; for (const k in A.items) me.items[k] -= A.items[k];
    me.awaken = to; for (const k in me.stats) me.stats[k] += AWAKEN_STAT; me.awkCd = 0; bump("awaken");
    addLog(`✦ ${TRAITS[t].name}이(가) 깨어났다! 「${AWAKEN_NAMES[to]}」 ✦`, "s");
    battle.reward = `성좌 각성 ${to}단계 「${AWAKEN_NAMES[to]}」 · 모든 능력치 +${AWAKEN_STAT}<div class="muted" style="font-size:13px;margin-top:4px">${TRAITS[t].title} · ${traitDesc(t, to)}</div>`;
    pushLog(`성좌 각성 ${to}단계 「${AWAKEN_NAMES[to]}」`);
    setTimeout(() => toast(`${TRAITS[t].name}이(가) ${to}단계로 깨어났어요!`), 60);
  } else {
    me.awkCd = Date.now() + AWAKEN_CD; bump("loss");
    addLog("그림자에게 졌다… 성좌의 빛이 다시 잠들었다.", "s");
    battle.reward = `각성 실패 · ${fmtCd(AWAKEN_CD)} 뒤에 다시 도전할 수 있어요 (재료는 그대로예요)`;
    pushLog(`성좌 각성 ${to}단계 도전 실패`);
  }
}

function tierPanel(){
  const c = clsOf(me), next = c + 1, T = TIERS[next];
  const pips = Array.from({length:8}, (_, i) => `<span class="pip ${i < c ? "on" : ""}${i === 7 ? " last" : ""}" title="${i+1}클래스"></span>`).join("");
  let body = "";
  if (!T) body = `<p style="margin:0;color:var(--brass);font-family:var(--f-display);font-size:16px">별에 닿았어요. 더 오를 곳이 없는 마법사의 끝이에요.</p>`;
  else {
    const reqs = tierReqs(next), all = reqs.every(x => x.ok), cd = trialCdLeft();
    body = `<div class="stack" style="gap:8px">
      <div class="label">${next}클래스 「${TIER_NAME[next]}」 승급 조건</div>
      <div class="reqs">${reqs.map(x => `<div class="req ${x.ok?"ok":""}"><span>${x.ok ? "✓" : "·"} ${x.label}</span><span class="num">${Math.min(x.cur, x.goal).toLocaleString()} / ${x.goal.toLocaleString()}</span>
        <div class="gauge" style="height:3px"><i style="width:${Math.min(100, x.cur/x.goal*100)}%;background:${x.ok?"var(--ok)":"var(--brass-deep)"}"></i></div></div>`).join("")}</div>
      <div class="notice" style="color:var(--vellum)"><b style="color:var(--brass);font-weight:600">승급 시험</b> <span class="muted">· ${trialDesc(next)} 떨어지면 ${fmtCd(TIERS[next].cd)} 뒤에 다시 볼 수 있어요.</span></div>
      <div class="row" style="align-items:center;gap:10px">
        <button class="btn primary" data-trial="1" ${all && !cd ? "" : "disabled"}>${next}클래스 승급 시험 응시</button>
        <span class="muted" style="font-size:13px">${cd ? `다시 응시까지 ${fmtCd(cd)}` : all ? "모든 조건을 채웠어요." : `조건 ${reqs.filter(x=>x.ok).length} / ${reqs.length}`}</span>
      </div></div>`;
  }
  return `<div class="panel stack tier">
    <div class="row" style="justify-content:space-between;align-items:flex-end;gap:10px">
      <div><div class="label">마법사 클래스</div>
        <div style="margin-top:2px"><span class="clsbig">${c}</span><span class="clsunit">클래스</span> <span style="font-family:var(--f-display);font-size:17px">「${TIER_NAME[c]}」</span></div></div>
      <div class="muted" style="font-size:12.5px;text-align:right">전투 피해 +${Math.round((clsDmg(c)-1)*100)}% · 체력 +${Math.round((clsHp(c)-1)*100)}%</div>
    </div>
    <div class="pips">${pips}</div>
    ${body}
  </div>`;
}
function startTrial(){
  const next = clsOf(me) + 1, T = TIERS[next];
  if (!T || !tierReqs(next).every(x => x.ok) || trialCdLeft() || battle) return;
  const foes = trialFoes(next);
  startBattle("trial", foes[0]);
  battle.trial = { to:next, stage:0, foes };
  battle.noItems = !!T.trial.noItems;
  addLog(`${next}클래스 승급 시험이 시작됐다. ${foes.length > 1 ? `상대는 모두 ${foes.length}명.` : ""}`, "s");
  pushLog(`${next}클래스 승급 시험 응시`);
  save(); render();
}
function continueTrial(){
  if (!battle || !battle.trial || !battle.next) return;
  const t = battle.trial; t.stage++;
  const foe = t.foes[t.stage];
  battle.foe = foe; battle.e = makeFighter(foe, false); dexAdd("mon", foe.name);
  battle.p.fx = {}; battle.p.guard = false;
  battle.over = false; battle.result = null; battle.next = false; battle.reward = null; battle.turn = 1; battle.phase = "wait";
  addLog(`— 다음 상대: ${foe.name} (LV ${foe.level}) —`, "s");
  const {p, e} = battle;
  // 첫 턴은 양자리가 먼저 (둘 다 양자리면 민첩 순), 2턴부터는 언제나 민첩 순
  const aP = p.trait==="aries", aE = e.trait==="aries";
  const pFirst = aP !== aE ? aP : effAgi(p) === effAgi(e) ? Math.random()<.5 : effAgi(p) > effAgi(e);
  battle.first = pFirst ? "player" : "enemy";
  render(); startTurn(battle.first, true); save();
}
