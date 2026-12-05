/* ============ 신입생 안내 ============ */
const TUT_STEPS = [
  // ── 1단계 · 기초 ──
  { id:"map",   stage:1, title:"학원 지도 펼쳐 보기",     desc:"학원 메뉴의 '학원 지도'에서 갈 수 있는 장소를 둘러봐요.", done:() => me.tut.v.day, go:() => { tab = "day"; } },
  { id:"act",   stage:1, title:"첫 활동 시작하기",        desc:"별빛 정원의 '산책'은 10분이면 끝나요. 활동은 실제 시간이 걸리고, 창을 닫아도 계속 진행돼요.", done:() => !!me.task || cnt("actAny") > 0, go:() => { tab = "day"; mapSel = "garden"; }, hl:'[data-do="walk"]' },
  { id:"res",   stage:1, title:"활동 결과 확인하기",      desc:"시간이 다 되면 학원 지도에서 '결과 확인'을 눌러요. 가끔 뜻밖의 일이 이어져요.", done:() => cnt("actAny") > 0, go:() => { tab = "day"; }, hl:'[data-finish]' },
  { id:"win",   stage:1, title:"첫 전투에서 이기기",      desc:"지하 미궁의 '실전 훈련'(15분)으로 마물과 턴제 전투를 해 봐요. 매 턴 민첩이 높은 쪽이 먼저 움직이고, 양자리는 첫 턴에 언제나 먼저 움직여요. 어떤 주문을 쓸지 고민될 땐 개인실 '주문서'에서 효과를 미리 볼 수 있어요.", done:() => cnt("win") > 0, go:() => { tab = "day"; mapSel = "dungeon"; }, hl:'[data-do="train"]' },
  { id:"points",stage:1, title:"레벨업 보너스 점수 쓰기", desc:"레벨이 오르면 능력치 점수 3점이 생겨요. 개인실의 '능력치' 칸에서 나눠 주세요. 마력은 주문 위력, 체력은 최대 체력, 방어는 받는 피해, 민첩은 행동 순서와 회피율을 올려요. 마나는 레벨과 클래스가 오르면 늘어나요. 점수를 쌓아만 두면 강해지지 않아요.", done:() => cnt("spend") > 0, go:() => { tab = "room"; }, hl:'[data-spend]' },
  { id:"craft", stage:1, title:"공방에서 물약 만들기",    desc:"입학할 때 받은 재료로 회복 물약을 만들 수 있어요. 만들수록 '공방 숙련'이 올라 새 조합법이 열려요.", done:() => cnt("craft") > 0, go:() => { tab = "craft"; }, hl:'[data-craft="r_hpot"]' },
  { id:"shop",  stage:1, title:"매점 구경하기",           desc:"물약, 전투 아이템, 강화할 수 있는 무기, 경험치를 늘려 주는 향초 같은 걸 팔아요.", done:() => me.tut.v.shop, go:() => { tab = "shop"; } },
  { id:"quest", stage:1, title:"오늘의 과제 확인하기",    desc:"매일 바뀌는 일일 과제와 매주 바뀌는 주간 과제가 있어요.", done:() => me.tut.v.quest, go:() => { tab = "quest"; } },
  { id:"hello", stage:1, title:"학원 광장에서 인사하기",  desc:"사람들 메뉴의 '채팅'에서 다른 학생들에게 첫인사를 건네 봐요. 채팅에는 모두가 보는 광장 말고도 1:1 대화방과 단체방이 있고, 필요 없어진 1:1 대화방은 나갈 수 있어요.", done:() => cnt("chat") > 0, go:() => { tab = "chat"; }, hl:"#chat-input" },
  // ── 2단계 · 성장 / 3단계 · 함께 ──
  { id:"friend",stage:3, title:"친구 신청 보내기",        desc:"친구가 되면 선물을 주고받고, 둘이서만 가는 '인연의 미궁'에 함께 들어갈 수 있어요. 친구 탭에서 이름으로 찾거나 학생 명부에서 신청해요.", done:() => (online.friends || []).length > 0, go:() => { tab = "roster"; }, hl:"[data-rel], [data-fr]" },
  { id:"profile",stage:3, title:"다른 학생 프로필 보기",  desc:"학생 명부나 채팅에서 학생의 사진이나 이름을 누르면 프로필이 열려요. 능력치, 캐릭터 설정, 관계를 볼 수 있어요.", done:() => me.tut.v.profile, go:() => { tab = "roster"; }, hl:"[data-profile]" },
  { id:"dream", stage:2, title:"기숙사에서 꿈결 알아보기", desc:"학원 지도의 기숙사에는 6~10시간 동안 잠든 채로 하는 '꿈결'이 있어요. 경험치와 무작위 능력치(잠든 시간 + 1)를 얻는 수업 복습이나 재료를 얻는 꿈속 탐사를 골라, 자기 전에 걸어 두면 일어나서 결과를 받아요.", done:() => me.tut.v.dream || cnt("act:dream_review") + cnt("act:dream_explore") > 0, go:() => { tab = "day"; mapSel = "dorm"; }, hl:".dreambox" },
  { id:"pet",   stage:2, title:"사역마와 원정 알아보기",  desc:"사역마는 알을 품어 부화시켜요. 데리고 다니면 전투를 돕고, 학원 밖으로 원정을 보내면 몇 시간 뒤에 재료와 금화를 물어 와요. 정이 든 사역마를 자연으로 풀어 줄 수도 있고, 남는 알은 친구에게 선물할 수 있어요.", done:() => me.tut.v.pet || cnt("trip") > 0, go:() => { tab = "pet"; }, hl:".trippanel, .eggbox" },
  { id:"raid",  stage:3, title:"이번 주 레이드 보스 보기", desc:"도전 메뉴의 '레이드'에는 일주일 동안 모든 학생이 함께 쓰러뜨리는 아주 강한 보스가 있어요. 혼자 또는 최대 4명 파티로 하루 3번 도전해서 공유 체력을 깎아요. 보스의 공격은 파티 전원을 동시에 때려서, 사람이 많다고 무조건 쉬워지지는 않아요.", done:() => me.tut.v.raid, go:() => { tab = "raid"; }, hl:'[data-rp="solo"]' },
  { id:"duo",   stage:3, title:"인연의 미궁 둘러보기",    desc:"친구와 둘이서만 들어가는 협동 미궁이에요. 같은 친구와 자주 갈수록 '인연도'가 쌓여 함께할 때 강해져요. 하루에 들어갈 수 있는 횟수가 정해져 있어요.", done:() => me.tut.v.duo || cnt("duoRun") > 0, go:() => { tab = "duo"; }, hl:'[data-duo="invite"]' },
  { id:"fest",  stage:3, title:"별똥별 축제 알아보기",    desc:"매주 토·일요일에 열리는 축제예요. 무엇을 하든 별똥별 조각을 주워서, 모두의 목표 보상과 축제 매점 물건을 받을 수 있어요.", done:() => me.tut.v.fest, go:() => { tab = "fest"; }, hl:".festhero" },
  { id:"grow",  stage:2, title:"성장하는 길 확인하기",    desc:"개인실의 '승급 시험'으로 클래스를 올리고, '성좌 각성'으로 내 별자리의 힘을 깨울 수 있어요. 어떤 조건이 필요한지 미리 봐 두세요.", done:() => me.tut.v.grow, go:() => { tab = "room"; me.tut.v.grow = true; }, hl:".awkpanel", scroll:".awkpanel" },
  { id:"mastery",stage:2, title:"주문 숙련도 알아보기",  desc:"같은 주문을 전투에서 쓸수록 숙련도가 올라 위력이 세지고 마나가 덜 들어요. 개인실의 '주문서'를 펼치면 주문마다 숙련도가 보여요.", done:() => me.tut.v.mastery || cnt("mastUp") > 0, go:() => { tab = "room"; spellOpen = true; me.tut.v.mastery = true; }, hl:".spell", scroll:".spell" },
  { id:"tower", stage:2, title:"성좌의 탑 올라 보기",     desc:"도전 메뉴의 '성좌의 탑'은 한 층씩 끝없이 오르는 탑이에요. 처음 오른 층마다 보상이 있고, 이번 주 기록으로 순위를 겨뤄요.", done:() => me.tut.v.tower || cnt("towerWin") > 0, go:() => { tab = "tower"; }, hl:'[data-tower="fight"]' },
  { id:"fish",  stage:2, title:"낚시 대회 알아보기",      desc:"별빛 호수에서 '별빛 낚시'를 하면 대회용 물고기가 함께 낚여요. 이번 주에 낚은 가장 큰 물고기로 순위를 겨루고, 다음 주에 보상을 받아요.", done:() => me.tut.v.fish || cnt("tFish") > 0, go:() => { tab = "day"; mapSel = "lake"; }, hl:".fishbox" },
  { id:"forge", stage:2, title:"무기 강화 알아보기",      desc:"매점에서 산 무기는 금화와 별가루로 +10까지 강화해요. 강화에 실패하면 재료는 모두, 금화는 절반을 돌려받아요. +6 강화부터는 실패하면 한 단계 떨어져요. +10이 되면 무기마다 특별한 효과가 생겨요.", done:() => me.tut.v.forge || cnt("enhance") > 0, go:() => { tab = "shop"; me.tut.v.forge = true; }, hl:".weapons", scroll:".weapons" },
  { id:"club",  stage:3, title:"전투클럽 알아보기",       desc:"사람들 메뉴의 '전투클럽'은 최대 5명이 모이는 길드예요. 직접 만들거나 다른 클럽에 가입할 수 있고, 클럽원끼리만 쓰는 '전투클럽 부실' 채팅방과 하루 2번 떠나는 클럽 원정 「무너진 성채」가 있어요.", done:() => me.tut.v.club || !!(club && club.mine) || cnt("clubMake") + cnt("clubJoin") > 0, go:() => { tab = "club"; me.tut.v.club = true; }, hl:".clubhero" },
  { id:"market",stage:3, title:"학생 장터 둘러보기",      desc:"공방에서 만든 물건을 장터에 올리면 다른 학생이 매점보다 싸게 사 가요. 매점 맨 위에서 다른 학생들의 물건을 살 수 있어요.", done:() => me.tut.v.market || cnt("marketBuy") + cnt("marketList") > 0, go:() => { tab = "shop"; me.tut.v.market = true; }, hl:".mktpanel" },
  { id:"board", stage:3, title:"게시판 둘러보기",         desc:"사람들 메뉴의 '게시판'에 질문, 공략, 미궁 짝 구하기 글을 남길 수 있어요. 댓글과 답글로 이야기를 나눠요.", done:() => me.tut.v.board || cnt("post") + cnt("comment") > 0, go:() => { tab = "board"; }, hl:'[data-board="write"]' },
];
// 스텝 순서: 단계별로 정렬
{ const ORD = ["map","act","res","win","points","craft","shop","quest","hello", "dream","pet","mastery","fish","tower","forge","grow", "friend","profile","club","raid","duo","fest","market","board"];
  TUT_STEPS.sort((a, b) => (a.stage - b.stage) || (ORD.indexOf(a.id) - ORD.indexOf(b.id))); }
const TUT_STAGES = { 1:"기초", 2:"성장", 3:"함께" }, TUT_LAST = 3;
const TUT_STAGE_RW = { 1:{ gold:100, potion:1 }, 2:{ gold:200, dust:3 } };
const TUT_STEP_RW = { gold:20 }, TUT_DONE_RW = { gold:200, dust:3, potion:2 };
function tutOn(){ return me && me.tut && !me.tut.done; }
function tutClaimed(){ return Number(me.tut.stg) || (me.tut.mid ? 1 : 0); }
function tutStageDone(sg){ return TUT_STEPS.filter(st => st.stage === sg).every(st => me.tut.got.includes(st.id)); }
function tutStage(){ for (let sg = 1; sg <= TUT_LAST; sg++) if (!tutStageDone(sg) || (sg < TUT_LAST && tutClaimed() < sg)) return sg; return TUT_LAST; }
function tutNext(){ const sg = tutStage(); return TUT_STEPS.find(st => st.stage === sg && !me.tut.got.includes(st.id)) || (sg === TUT_LAST ? TUT_STEPS.find(st => !me.tut.got.includes(st.id)) : null); }
function tutMidReady(){ const sg = tutStage(); return sg < TUT_LAST && tutStageDone(sg) && tutClaimed() < sg; }
function checkTut(){
  if (!tutOn()) return;
  const fresh = TUT_STEPS.filter(st => !me.tut.got.includes(st.id) && (st.stage <= tutClaimed() || st.done()));
  if (!fresh.length) return;
  for (const st of fresh){ me.tut.got.push(st.id); giveRw(TUT_STEP_RW); }
  setTimeout(() => toast(`안내 완료: ${fresh.map(x => x.title).join(", ")} · 금화 +${TUT_STEP_RW.gold * fresh.length}`), 60);
}
function tutVisit(t){
  if (!tutOn()) return;
  let k = t;
  if (t === "day" && mapSel === "dorm" && !pendingEvent && me.tut.v.day) k = "dream";
  if (t === "day" && mapSel === "lake" && !pendingEvent && me.tut.v.day) k = "fish";
  if (me.tut.v[k] || !["day","shop","quest","raid","duo","dream","pet","fest","tower","fish","board","club"].includes(k)) return;
  me.tut.v[k] = true; checkTut(); setTimeout(() => save(), 0);
}
function tutBar(){
  if (!tutOn()) return "";
  const sg = tutStage(), list = TUT_STEPS.filter(st => st.stage === sg), got = list.filter(st => me.tut.got.includes(st.id)).length, total = list.length, nx = tutNext();
  if (tutMidReady()) return `<div class="panel row tutbar done" style="justify-content:space-between;align-items:center;gap:10px">
      <div><div class="label">신입생 안내 · ${sg}단계 「${TUT_STAGES[sg]}」 완료!</div><div style="margin-top:2px">단계 선물: ${rwText(TUT_STAGE_RW[sg])} <span class="muted" style="font-size:13px">· 이어서 ${sg + 1}단계 「${TUT_STAGES[sg + 1]}」 ${TUT_STEPS.filter(st => st.stage === sg + 1).length}가지가 기다려요</span></div></div>
      <button class="btn primary" data-tut="mid">선물 받고 계속</button></div>`;
  if (me.tut.welcome) return `<div class="panel stack tutwel">
      <div class="label">신입생 안내</div>
      <h2 class="ctitle" style="margin:0">아스테리온에 온 걸 환영해요, ${esc(me.name)}!</h2>
      <p style="margin:0;max-width:62ch">위쪽 메뉴는 다섯 묶음이에요.</p>
      <div class="tutgroups">
        <div><b>✦ 나</b><span class="muted">개인실 · 사역마 · 과제 · 가방 · 도감. 내 캐릭터와 물건, 기록을 보는 곳</span></div>
        <div><b>◆ 학원</b><span class="muted">학원 지도 · 매점 · 공방. 활동하고, 사고, 만드는 곳</span></div>
        <div><b>✧ 도전</b><span class="muted">${TAB_GROUPS.find(g => g.id === "challenge").tabs.map(t => t[1].replace(/^\S+\s(?=가장 긴 밤)/, "")).join(" · ")}. 다 함께 겨루고 힘을 합치는 곳</span></div>
        <div><b>✺ 이벤트</b><span class="muted">${TAB_GROUPS.find(g => g.id === "event").tabs.map(t => t[1].replace(/^[^가-힣A-Za-z0-9]+\s/, "")).join(" · ")}. 기간 한정 이벤트와 가볍게 즐기는 놀이</span></div>
        <div><b>❖ 사람들</b><span class="muted">친구 · 전투클럽 · 채팅 · 게시판 · 학생 명부. 다른 학생들과 어울리는 곳. 이름이나 사진을 누르면 프로필을 볼 수 있고, 프로필 사진을 누르면 크게 볼 수 있어요</span></div>
      </div>
      <p class="muted" style="margin:0;font-size:13px">처음 할 일을 세 단계로 나눠 알려 드릴게요. 1단계 「기초」 ${TUT_STEPS.filter(st => st.stage === 1).length}가지, 2단계 「성장」 ${TUT_STEPS.filter(st => st.stage === 2).length}가지, 3단계 「함께」 ${TUT_STEPS.filter(st => st.stage === 3).length}가지예요. 단계마다 선물이 있고, 모두 끝내면 졸업 선물을 받아요. 하나씩 끝낼 때마다 금화도 받아요.</p>
      <div class="row" style="gap:6px;justify-content:flex-end"><button class="btn" data-tut="skip">안내 끄기</button><button class="btn primary" data-tut="start">안내 시작</button></div>
    </div>`;
  if (!nx) return `<div class="panel row tutbar done" style="justify-content:space-between;align-items:center;gap:10px">
      <div><div class="label">신입생 안내 완료!</div><div style="margin-top:2px">졸업 선물: ${rwText(TUT_DONE_RW)}</div></div>
      <button class="btn primary" data-tut="finish">선물 받기</button></div>`;
  if (me.tut.min) return `<div class="tutmini"><span>📜 신입생 안내 ${sg}단계 <span class="num">${got}/${total}</span> · 다음: <b>${nx.title}</b></span>
      <span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn mini primary" data-tut="go">바로 가기</button><button class="btn mini" data-tut="max">펼치기</button></span></div>`;
  return `<div class="panel stack tutbar">
    <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px">
      <span class="label">신입생 안내 · ${sg}단계 「${TUT_STAGES[sg]}」 · <span class="num">${got} / ${total}</span></span>
      <span class="row" style="gap:6px"><button class="linkbtn" data-tut="min" style="font-size:12px">접기</button><button class="linkbtn" data-tut="skip" style="font-size:12px">안내 끄기</button></span></div>
    <div class="gauge" style="height:5px"><i style="width:${got/total*100}%;background:var(--brass)"></i></div>
    <div class="tutnext"><div><div class="muted" style="font-size:12px">다음 할 일</div><b style="font-size:15px">${nx.title}</b>
      <div class="muted" style="font-size:13px;margin-top:2px">${nx.desc}</div></div>
      <button class="btn primary" data-tut="go" style="flex:none">바로 가기</button></div>
    <div class="tutsteps">${list.map(st => { const ok = me.tut.got.includes(st.id); return `<span class="tstep${ok ? " ok" : st === nx ? " cur" : ""}">${ok ? "✓" : "·"} ${st.title}</span>`; }).join("")}</div>
  </div>`;
}
// 바로 가기를 누르면 눌러야 할 곳을 잠깐 반짝여 준다
function tutHighlight(st){
  setTimeout(() => {
    const el = st.hl ? document.querySelector(st.hl) : null;
    const sc = st.scroll ? document.querySelector(st.scroll) : el;
    if (sc && sc.scrollIntoView && sc.getBoundingClientRect().top > window.innerHeight * .6) sc.scrollIntoView({ block:"center", behavior:"smooth" });
    if (!el) return;
    el.classList.add("tuthl"); setTimeout(() => el.classList.remove("tuthl"), 3200);
  }, 80);
}
function tutClick(d){
  const t = me.tut; if (!t) return;
  if (d.tut === "start"){ t.welcome = false; save(); render(); return; }
  if (d.tut === "skip"){ t.done = true; save(); render(); toast("신입생 안내를 껐어요."); return; }
  if (d.tut === "min"){ t.min = true; save(); render(); return; }
  if (d.tut === "max"){ t.min = false; save(); render(); return; }
  if (d.tut === "go"){ const nx = tutNext(); if (nx){ nx.go(); checkTut(); save(); render(); window.scrollTo(0, 0); tutHighlight(nx); } return; }
  if (d.tut === "mid"){ if (!tutMidReady()) return; const sg = tutStage(); t.stg = sg; t.mid = true; giveRw(TUT_STAGE_RW[sg]); pushLog(`신입생 안내 ${sg}단계 「${TUT_STAGES[sg]}」 완료`); save(); render(); toast(`단계 선물: ${rwText(TUT_STAGE_RW[sg])} · 이제 ${sg + 1}단계 「${TUT_STAGES[sg + 1]}」예요!`); return; }
  if (d.tut === "finish"){ if (tutNext()) return; t.done = true; giveRw(TUT_DONE_RW); bump("tutDone"); pushLog("신입생 안내 졸업"); save(); render(); toast(`졸업 선물: ${rwText(TUT_DONE_RW)}`); return; }
}
