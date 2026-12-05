/* ---- 입학 절차 (캐릭터 생성) ---- */
const BACKGROUNDS = [
  {id:"noble",    name:"마법 명문가",   desc:"마력 +1 · 금화 +50",            stats:{mag:1}, gold:50},
  {id:"scholar",  name:"평민 장학생",   desc:"마력 +1 · 얻는 경험치 +10%",     stats:{mag:1}},
  {id:"frontier", name:"변방 마을",     desc:"체력 +1 · 회복 물약 +1",         stats:{hp:1}, potions:1},
  {id:"knight",   name:"기사 가문",     desc:"방어 +1 · 금화 +20",             stats:{def:1}, gold:20},
  {id:"merchant", name:"상인 가문",     desc:"금화 +120",                      stats:{}, gold:120},
  {id:"wanderer", name:"떠돌이",        desc:"민첩 +1 · 휴식 때 피로 10 더 회복", stats:{agi:1}},
];
const QUIZ = [
  {q:"별 하나 없는 밤, 길을 잃었다. 당신은?", a:[
    ["직접 불을 피워 길을 밝힌다","pyra"],["일행을 모아 함께 길을 찾는다","undine"],
    ["누구보다 먼저 앞으로 달려 나간다","sylva"],["어둠에 눈이 익을 때까지 조용히 기다린다","luna"]]},
  {q:"남십자성을 올려다봤을 때 가장 먼저 눈이 가는 별은?", a:[
    ["꼭대기에서 홀로 붉은 별","pyra"],["맨 아래 가장 밝은 별","undine"],
    ["동쪽에서 푸르게 빛나는 별","sylva"],["서쪽 끝의 잘 보이지 않는 별","luna"]]},
  {q:"친구가 억울한 누명을 썼다.", a:[
    ["당장 나서서 따진다","pyra"],["곁을 지키며 끝까지 편이 되어 준다","undine"],
    ["재빨리 뛰어다니며 증거를 모은다","sylva"],["진짜 범인을 조용히 뒤쫓는다","luna"]]},
  {q:"당신에게 가장 소중한 것은?", a:[
    ["누구에게도 지지 않는 자존심","pyra"],["함께하는 동료","undine"],
    ["어디로든 갈 수 있는 자유","sylva"],["나만 아는 비밀","luna"]]},
  {q:"처음 마법을 썼을 때 눈앞에 번진 빛은?", a:[
    ["타오르는 붉은빛","pyra"],["따스한 흰 별빛","undine"],
    ["번쩍이는 청백색 섬광","sylva"],["빛을 삼키는 보랏빛 그림자","luna"]]},
];
const TRAITS = {
  aries:      {sym:"♈", name:"양자리",     title:"선봉의 뿔",   desc:"전투 첫 턴에 반드시 먼저 행동하고, 그 턴 주는 피해 +40%"},
  taurus:     {sym:"♉", name:"황소자리",   title:"풍요의 황금", desc:"전투에서 얻는 경험치·금화 +40%"},
  gemini:     {sym:"♊", name:"쌍둥이자리", title:"메아리 주문", desc:"공격 주문이 20% 확률로 한 번 더 적중"},
  cancer:     {sym:"♋", name:"게자리",     title:"단단한 껍질", desc:"체력 25% 이하일 때 받는 피해 30% 감소"},
  leo:        {sym:"♌", name:"사자자리",   title:"왕의 위엄",   desc:"소속 탑 주문 위력 +15%"},
  virgo:      {sym:"♍", name:"처녀자리",   title:"총명한 눈",   desc:"수업에서 추가 성장할 확률 12% → 35% · 5레벨마다 레벨업 보너스 +1점"},
  libra:      {sym:"♎", name:"천칭자리",   title:"균형의 결계", desc:"방어 결계 피해 감소 60% → 75%"},
  scorpio:    {sym:"♏", name:"전갈자리",   title:"독침",        desc:"공격이 적중하면 25% 확률로 상대를 2턴간 중독"},
  ophiuchus:  {sym:"⛎", name:"뱀주인자리", title:"치유자의 지팡이", desc:"공격으로 준 피해의 10% 회복"},
  sagittarius:{sym:"♐", name:"궁수자리",   title:"필중의 화살", desc:"치명타 피해 +10% (치명타 150% → 160%)"},
  capricorn:  {sym:"♑", name:"염소자리",   title:"끈기",        desc:"피로가 40% 덜 쌓이고, 저절로 1.5배 빨리 풀림"},
  aquarius:   {sym:"♒", name:"물병자리",   title:"마르지 않는 샘", desc:"전투 중 매 턴 최대 마나의 3%만큼 마나 회복"},
  pisces:     {sym:"♓", name:"물고기자리", title:"유영",        desc:"회피율 +6%"},
};
const OLD_TRAITS = {indom:"cancer",spring:"aquarius",foresight:"pisces",genius:"virgo",will:"libra",lucky:"sagittarius",grit:"capricorn",vamp:"ophiuchus",ward:"libra",affinity:"leo"};
function fixTrait(t){ return TRAITS[t] ? t : (OLD_TRAITS[t] || null); }
function traitLabel(t){ const x = TRAITS[t]; return x ? `${x.sym} ${x.name} · ${x.title}` : ""; }
const STEPS = ["프로필","배정 의식","운명의 성좌","능력치","입학 허가서"];
const FREE = 3;

function drawTraits(exclude=[]){
  const pool = Object.keys(TRAITS).filter(k => !exclude.includes(k));
  const out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  return out;
}
/* 탑(기숙사)별 지금 인원: 입학 의식 결과와 재배정 화면에 보여 준다.
   서버의 '개수 세기'(한 탑당 읽기 1건)를 쓰고, 안 되면 이미 받아 둔 학생 명부로 센다. */
const houseCnt = { n:null, at:0, busy:false, exact:false };
function houseCountsLoad(){
  try { houseCountsLoad0(); } catch(e){ console.warn("탑 인원 세기 실패:", e); houseCnt.busy = false; houseCnt.exact = false; houseCnt.at = Date.now(); }
}
function houseCountsLoad0(){
  if (!online.db || houseCnt.busy || Date.now() - houseCnt.at < 60000) return;
  houseCnt.busy = true;
  const col = online.db.collection("roster");
  Promise.all(Object.keys(HOUSES).map(k => { try { const q = col.where("house", "==", k); return typeof q.count === "function" ? Promise.resolve(q.count().get()).then(sn => [k, Number(sn.data().count) || 0]) : Promise.reject({ code:"no-count" }); } catch(e){ return Promise.reject(e); } }))
    .then(rows => { houseCnt.n = Object.fromEntries(rows); houseCnt.exact = true; })
    .catch(() => { houseCnt.n = null; houseCnt.exact = false; })
    .finally(() => { houseCnt.busy = false; houseCnt.at = Date.now(); if (draft && draft.step === 1 && !battle) render(); });
}
function houseCount(k){
  if (houseCnt.exact && houseCnt.n) return houseCnt.n[k] || 0;
  if (!online.roster || !online.roster.length) return null;
  return online.roster.filter(r => r.house === k && r.id !== STAFF_ID).length;
}
function houseCountTag(k){ let n = null; try { n = houseCount(k); } catch(e){} return n === null ? `<span class="muted" style="font-size:12px">인원 확인 중…</span>` : `<span class="hcount">현재 <b class="num">${n.toLocaleString()}</b>명</span>`; }
function rollStats(){ const r={}; for (const k in STATS) r[k] = Math.floor(Math.random()*4); return r; }
function startDraft(){
  draft = { step:0, name:"", background:null,
    answers:[], house:null, quizResult:null, retake:1, picking:false,
    traitChoices:drawTraits(), traitRedraw:1, trait:null,
    roll:null, rerolls:3, extra:{mag:0,hp:0,def:0,agi:0} };
}
function bgOf(id){ return BACKGROUNDS.find(b => b.id === id); }
function draftStats(){
  const base = HOUSES[draft.house].base, bg = bgOf(draft.background).stats, o = {};
  for (const k in STATS) o[k] = base[k] + (bg[k]||0) + (draft.roll?.[k]||0) + draft.extra[k];
  return o;
}
function canNext(){
  const d = draft;
  if (d.step === 0) return d.name.trim() && d.background;
  if (d.step === 1) return !!d.house;
  if (d.step === 2) return !!d.trait;
  if (d.step === 3) return Object.values(d.extra).reduce((a,b)=>a+b,0) === FREE;
  return true;
}
function stepper(){
  return `<ol class="steps">${STEPS.map((s,i)=>`<li class="${i===draft.step?"cur":i<draft.step?"done":""}"><span class="num">${i+1}</span>${s}</li>`).join("")}</ol>`;
}
function chipGroup(name, items, sel){
  return `<div class="chips">${items.map(([v,label,sub])=>`<button class="pick" data-pick="${name}" data-v="${esc(v)}" aria-pressed="${String(sel)===String(v)}">
    <span class="t">${esc(label)}</span>${sub?`<span class="d">${esc(sub)}</span>`:""}</button>`).join("")}</div>`;
}
function createView(){
  if (!draft) startDraft();
  const d = draft;
  let body = "";
  if (d.step === 0){
    body = `<div class="panel stack">
      <div><div class="label">입학 원서</div><h2 class="ctitle">아스테리온에 온 걸 환영해요</h2>
      <p class="muted lead">별자리 거울 앞에 서기 전에, 당신이 어떤 학생인지 적어 주세요.</p></div>
      <label class="stack" style="gap:6px"><span class="label">이름</span>
        <input type="text" id="f-name" maxlength="12" placeholder="예: 엘린 하르트" value="${esc(d.name)}"></label>
      <div class="stack" style="gap:6px"><span class="label">출신 배경</span>
        <div class="chips wide">${BACKGROUNDS.map(b=>`<button class="pick" data-pick="background" data-v="${b.id}" aria-pressed="${d.background===b.id}">
          <span class="t">${b.name}</span><span class="d">${b.desc}</span></button>`).join("")}</div></div>
    </div>`;
  }
  else if (d.step === 1){
    houseCountsLoad();
    if (d.picking){
      body = `<div class="panel stack"><div><div class="label">재배정 요청</div><h2 class="ctitle">거울이 당신의 선택을 허락했어요</h2>
        <p class="muted lead">머물고 싶은 탑을 직접 고르세요. 재배정은 한 번뿐이에요.</p></div>
        <div class="houses">${Object.entries(HOUSES).map(([k,h])=>`<button class="house" style="--hc:${h.color}" aria-pressed="${d.house===k}" data-house="${k}">
          <span class="label"><span class="sigil"></span>${h.en}</span><h3>${h.name}</h3>${houseCountTag(k)}<p>${h.star}</p><p>${h.desc}</p></button>`).join("")}</div></div>`;
    } else if (d.answers.length < QUIZ.length){
      const i = d.answers.length, q = QUIZ[i];
      body = `<div class="panel stack mirror">
        <div><div class="label">별자리 거울의 물음 <span class="num">${i+1} / ${QUIZ.length}</span></div>
        <h2 class="ctitle">${q.q}</h2></div>
        <div class="stack" style="gap:8px">${q.a.map(([t],j)=>`<button class="btn answer" data-answer="${j}">${t}</button>`).join("")}</div>
        ${i>0?`<button class="linkbtn" data-undo="1">이전 질문으로</button>`:""}
      </div>`;
    } else {
      const h = HOUSES[d.house];
      const score = {}; d.answers.forEach((j,i)=>{ const k=QUIZ[i].a[j][1]; score[k]=(score[k]||0)+1; });
      body = `<div class="panel stack mirror reveal" style="--hc:${h.color};text-align:center">
        <div class="label">배정 결과</div>
        <div class="bigsigil" aria-hidden="true"></div>
        <p class="muted" style="margin:0">거울 속 남십자성의 별 하나가 밝게 빛납니다.</p>
        <h2 style="font-size:32px;color:${h.color}">${h.name}</h2>
        <p class="muted" style="margin:0;font-size:13px">${h.star}</p>
        <p style="margin:0;font-family:var(--f-display);font-size:17px">“${h.motto}”</p>
        <p style="margin:0">${h.desc}</p>
        <div class="row" style="justify-content:center;gap:14px;font-size:13px">${Object.entries(HOUSES).map(([k,x])=>`<span><span class="sigil" style="--hc:${x.color}"></span>${x.name} <span class="num">${score[k]||0}</span></span>`).join("")}</div>
        <div class="stack" style="gap:6px;margin-top:4px"><span class="label">탑별 현재 인원</span>
          <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">${Object.entries(HOUSES).map(([k,x])=>`<span class="hcbox${k === d.house ? " on" : ""}" style="--hc:${x.color}"><span class="sigil"></span>${x.name} ${houseCountTag(k)}</span>`).join("")}</div></div>
        ${d.quizResult===d.house && d.retake>0 ? `<div class="row" style="justify-content:center;gap:8px">
          <button class="btn" data-retake="1">재배정 요청 (1회)</button><button class="btn" data-redo="1">의식 다시 치르기</button></div>` :
          d.quizResult!==d.house ? `<p class="muted" style="margin:0;font-size:13px">재배정으로 ${h.name}을(를) 선택했어요.</p>` : ""}
      </div>`;
    }
  }
  else if (d.step === 2){
    body = `<div class="panel stack"><div><div class="label">운명의 성좌</div><h2 class="ctitle">당신을 비추는 별자리</h2>
      <p class="muted lead">열세 성좌 중 세 별자리가 당신을 비추고 있어요. 하나를 골라 그 가호를 받으세요. 전투와 성장에 계속 영향을 줍니다.</p></div>
      <div class="traits">${d.traitChoices.map(t=>`<button class="trait" data-trait="${t}" aria-pressed="${d.trait===t}">
        <span class="sym" aria-hidden="true">${TRAITS[t].sym}</span><span class="t">${TRAITS[t].name}</span><span class="tt">${TRAITS[t].title}</span><span class="d">${TRAITS[t].desc}</span></button>`).join("")}</div>
      <div><button class="btn" data-redraw="1" ${d.traitRedraw<=0?"disabled":""}>다른 별자리 보기 (${d.traitRedraw}회 남음)</button></div>
    </div>`;
  }
  else if (d.step === 3){
    if (!d.roll) d.roll = rollStats();
    const used = Object.values(d.extra).reduce((a,b)=>a+b,0);
    const base = HOUSES[d.house].base, bg = bgOf(d.background).stats, tot = draftStats();
    body = `<div class="panel stack"><div><div class="label">능력치</div><h2 class="ctitle">운명의 주사위</h2>
      <p class="muted lead">탑 기본값과 출신 보너스에 주사위 운이 더해져요. 마지막으로 노력 점수 ${FREE}점을 직접 나눠 주세요.</p></div>
      <div class="row" style="justify-content:space-between;align-items:center">
        <button class="btn" data-reroll="1" ${d.rerolls<=0?"disabled":""}>주사위 다시 굴리기 (${d.rerolls}회 남음)</button>
        <span>노력 점수 <b class="num" style="color:var(--brass)">${FREE-used}</b> 남음</span></div>
      <div class="tbl"><table class="stattbl"><thead><tr><th>능력</th><th>탑</th><th>출신</th><th>주사위</th><th>노력</th><th>합계</th></tr></thead><tbody>
      ${Object.keys(STATS).map(k=>`<tr><td>${STATS[k]}</td><td class="num">${base[k]}</td><td class="num">${bg[k]?"+"+bg[k]:"—"}</td>
        <td class="num die">+${d.roll[k]}</td>
        <td><span class="pm"><button data-dec="${k}" ${d.extra[k]<=0?"disabled":""} aria-label="${STATS[k]} 내리기">−</button><span class="num" style="width:18px;text-align:center;display:inline-block">${d.extra[k]}</span><button data-inc="${k}" ${used>=FREE?"disabled":""} aria-label="${STATS[k]} 올리기">+</button></span></td>
        <td class="num" style="color:var(--brass)">${tot[k]}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="muted" style="margin:0;font-size:13px">최대 체력 ${maxHP(tot)} · 최대 마나 ${maxMP(1, 1)}</p>
    </div>`;
  }
  else {
    const h = HOUSES[d.house], tot = draftStats(), bg = bgOf(d.background);
    body = `<div class="panel stack letter" style="--hc:${h.color}">
      <div class="label">입학 허가서</div>
      <p style="margin:0" class="muted">아스테리온 마법학원은 아래 학생의 입학을 허가합니다.</p>
      <h2 style="font-size:28px">${esc(d.name)}</h2>
      <dl class="facts">
        <dt>소속</dt><dd><span class="sigil" style="--hc:${h.color}"></span>${h.name}</dd>
        <dt>출신</dt><dd>${bg.name}</dd>
        <dt>운명의 성좌</dt><dd>${traitLabel(d.trait)} <span class="muted">— ${TRAITS[d.trait].desc}</span></dd>
        <dt>능력치</dt><dd class="num">${Object.keys(STATS).map(k=>`${STATS[k]} ${tot[k]}`).join(" · ")}</dd>
      </dl>
      ${notice.admin || !INVITE_ON ? "" : `<label class="stack" style="gap:4px;max-width:320px"><span class="label">입학 추천 코드</span>
        <input type="text" id="f-invite" autocomplete="off" placeholder="예: AST-7K2QPM" value="${esc(d.invite ?? savedInvite())}" style="text-transform:uppercase"></label>`}
      ${d.enrollErr ? `<div class="lerr" role="alert">${esc(d.enrollErr)}</div>` : ""}
      <button class="btn primary" id="enroll" ${d.enrolling ? "disabled" : ""}>${d.enrolling ? "입학 처리 중…" : "입학하기"}</button>
    </div>`;
  }
  const nav = d.step < 4 ? `<div class="row" style="justify-content:space-between">
      <button class="btn" data-step="-1" ${d.step===0?"disabled":""}>이전</button>
      <button class="btn primary" data-step="1" ${canNext()?"":"disabled"} style="min-width:120px">다음</button></div>`
    : `<div><button class="btn" data-step="-1">이전</button></div>`;
  return `<section class="stack">${stepper()}${body}${nav}</section>`;
}
function finishQuiz(){
  const score = {}; draft.answers.forEach((j,i)=>{ const k=QUIZ[i].a[j][1]; score[k]=(score[k]||0)+1; });
  const top = Math.max(...Object.values(score));
  const best = Object.keys(score).filter(k => score[k] === top);
  draft.house = best[Math.floor(Math.random()*best.length)];
  draft.quizResult = draft.house;
}
function createClick(b, d){
  if (d.pick){ draft[d.pick] = d.v; render(); return true; }
  if (d.step){ const n = draft.step + Number(d.step); if (Number(d.step) > 0 && !canNext()) return true; draft.step = clamp(n,0,4); render(); window.scrollTo(0,0); return true; }
  if (d.answer){ draft.answers.push(Number(d.answer)); if (draft.answers.length === QUIZ.length) finishQuiz(); render(); return true; }
  if (d.undo){ draft.answers.pop(); render(); return true; }
  if (d.redo){ draft.answers = []; draft.house = null; draft.quizResult = null; render(); return true; }
  if (d.retake){ draft.retake = 0; draft.picking = true; render(); return true; }
  if (d.house){ draft.house = d.house; draft.picking = false; render(); return true; }
  if (d.trait){ draft.trait = d.trait; render(); return true; }
  if (d.redraw){ draft.traitRedraw--; draft.traitChoices = drawTraits(draft.traitChoices); draft.trait = null; render(); return true; }
  if (d.reroll){ draft.rerolls--; draft.roll = rollStats(); render(); return true; }
  if (d.inc){ draft.extra[d.inc]++; render(); return true; }
  if (d.dec){ draft.extra[d.dec]--; render(); return true; }
  if (b.id === "enroll"){
    if (draft.enrolling) return true;
    const bg = bgOf(draft.background);
    const st = { name:draft.name.trim(), house:draft.house, level:1, exp:0, points:0,
      gold:50 + (bg.gold||0), potions:1 + (bg.potions||0), manaPotions:0, mats:{moss:2, water:1, dust:1, nectar:0}, day:1, fatigue:0,
      enrolledAt:Date.now(), fatigueAt:Date.now(), task:null, counts:{}, titles:[], title:null, cls:1, tut:{ welcome:true, got:[], v:{}, min:false, done:false }, eggs:{ normal:1 }, stats:draftStats(), wins:0, losses:0, rating:1000, log:[],
      trait:draft.trait, profile:{ background:draft.background } };
    st.log = [{ day:1, text:`${HOUSES[st.house].name}에 입학` }];
    const fi = $("#f-invite"); if (fi) draft.invite = fi.value;
    draft.enrolling = true; draft.enrollErr = ""; render();
    (online.db ? enrollWithInvite(st) : Promise.resolve()).then(() => {
      me = st; draft = null; tab = "room"; save(); announce(); render(); window.scrollTo(0,0);
      toast(`${HOUSES[me.house].name}에 오신 걸 환영해요!`);
    }).catch(e => {
      if (!draft) return; draft.enrolling = false;
      console.warn("입학 실패:", e);
      draft.enrollErr = e && e.friendly ? e.friendly : e && e.code === "permission-denied" ? (INVITE_ON ? "입학 추천 코드를 확인하지 못했어요. 코드가 맞는지, 이미 쓰인 코드는 아닌지 확인해 주세요. (permission-denied)" : "입학 정보를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요. (permission-denied)") : `입학하지 못했어요. (${(e && (e.code || e.message)) || "오류"})`;
      render();
    });
    return true;
  }
  return false;
}
document.addEventListener("input", ev => {
  if (!draft) return;
  if (ev.target.id === "f-invite"){ draft.invite = ev.target.value; return; }
  if (ev.target.id === "f-name"){ draft.name = ev.target.value; const nb = document.querySelector('[data-step="1"]'); if (nb) nb.disabled = !canNext(); }
});

function addStats(a,b){ const o={}; for (const k in a) o[k]=a[k]+(b[k]||0); return o; }

/* ---- 프로필 사진 ---- */
function safePhoto(v){ return typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null; }
function avatar(st, size){
  if (st && st.staff) return `<span class="avatar ph staffav" aria-hidden="true" style="--hc:var(--brass);width:${size}px;height:${size}px;font-size:${Math.round(size*.46)}px">⚜</span>`;
  const h = HOUSES[st.house] || HOUSES.pyra, ph = safePhoto(st.photo);
  const init = esc((st.name || "?").trim().charAt(0));
  return ph ? `<img class="avatar" src="${ph}" alt="" width="${size}" height="${size}" style="--hc:${h.color};width:${size}px;height:${size}px">`
    : `<span class="avatar ph" aria-hidden="true" style="--hc:${h.color};width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px">${init}</span>`;
}
// 명부용 작은 사진(썸네일): 64px · 몇 KB. 큰 사진은 학생 문서에만 두고 프로필을 열 때 읽는다.
const THUMB_PX = 64;
function makeThumb(dataUrl){
  return new Promise(resolve => {
    if (!safePhoto(dataUrl)) return resolve(null);
    const img = new Image();
    img.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = THUMB_PX; c.getContext("2d").drawImage(img, 0, 0, THUMB_PX, THUMB_PX); resolve(c.toDataURL("image/jpeg", .72)); } catch(e){ resolve(null); } };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
async function ensureThumb(){
  if (!me) return;
  if (!me.photo){ if (me.thumb){ delete me.thumb; save(); } return; }
  if (me.thumb && me.thumbOf === me.photo.length) return;
  const t = await makeThumb(me.photo); if (!t || !me) return;
  me.thumb = t; me.thumbOf = me.photo.length; save(); pushRoster(true);
}
function readPhoto(file){
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error("type"));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const S = 480, c = document.createElement("canvas"); c.width = c.height = S; // 크게 보기에도 선명하도록 480px (명부에는 64px 썸네일만 올라감)
      const g = c.getContext("2d"), m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width-m)/2, (img.height-m)/2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(url); resolve(c.toDataURL("image/jpeg", .85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("load")); };
    img.src = url;
  });
}
document.addEventListener("change", async ev => {
  if (ev.target.id !== "f-photo" || !me) return;
  const f = ev.target.files && ev.target.files[0]; if (!f) return;
  try { me.photo = await readPhoto(f); me.thumb = await makeThumb(me.photo); me.thumbOf = me.photo.length; save(); flushSave(); render(); toast("프로필 사진을 바꿨어요."); }
  catch(e){ toast("이 파일은 사진으로 쓸 수 없어요. JPG나 PNG 이미지를 골라 주세요."); }
});
