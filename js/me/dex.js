/* ============ 도감 ============ */
const DEX_MON = [
  // 지하 미궁
  { n:"떠도는 잉크 정령", where:"지하 미궁", d:"엎질러진 잉크에 마력이 깃들어 생겨났어요. 지나간 자리에 글자가 남아요." },
  { n:"서고의 박쥐 떼", where:"지하 미궁", d:"금서 구역에서 흘러 들어온 박쥐들. 책장 넘기는 소리를 싫어해요." },
  { n:"빈 갑옷 기사", where:"지하 미궁", d:"주인 없는 갑옷이 아직도 순찰을 돌아요. 투구 안은 텅 비어 있어요." },
  { n:"불씨 도마뱀", where:"지하 미궁", d:"꼬리에 꺼지지 않는 불씨를 단 도마뱀. 따뜻해서 겨울엔 인기가 많아요." },
  { n:"석상 가고일", where:"지하 미궁", d:"낮에는 장식, 밤에는 파수꾼. 눈이 마주치면 한쪽 날개를 펴요." },
  { n:"안개 늑대", where:"지하 미궁", d:"안개로 몸을 숨기는 늑대. 울음소리만 들리고 모습은 잘 안 보여요." },
  { n:"미믹 마도서", where:"지하 미궁 · 보물상자", d:"보물상자나 책인 척하는 마물. 혀가 책갈피처럼 생겼어요." },
  { n:"호수의 물귀신", where:"지하 미궁", d:"호수와 이어진 지하수로에 사는 물귀신. 발목을 잡아당겨요." },
  // 고목 숲
  { n:"이끼 골렘", where:"고목 숲", d:"수백 년 동안 이끼가 쌓여 걷기 시작한 돌덩이. 움직임은 느리지만 단단해요." },
  { n:"고목의 성난 정령", where:"고목 숲", d:"나무를 함부로 대한 학생 앞에 나타난다는 정령. 화나면 가지가 채찍이 돼요." },
  { n:"독버섯 무리", where:"고목 숲", d:"서로 포자로 대화하는 버섯들. 가까이 가면 어지러워요." },
  { n:"숲 늑대 떼", where:"고목 숲", d:"고목 숲을 지키는 늑대들. 무리를 지어 사냥해요." },
  { n:"가시덩굴 괴수", where:"고목 숲", d:"불에 타고도 다시 자라난 덩굴. 가시 끝이 붉게 달아올라 있어요." },
  // 무너진 옛 탑
  { n:"폐허의 수호 기사", where:"무너진 옛 탑", d:"다섯 번째 탑을 끝까지 지키던 기사. 탑이 무너진 줄 모르는 것 같아요." },
  { n:"깨어난 폐허의 수호 기사", where:"무너진 옛 탑 · 봉인된 석판", d:"석판의 봉인에서 깨어난 수호 기사. 보통 수호 기사보다 훨씬 강해요." },
  { n:"저주받은 석상", where:"무너진 옛 탑", d:"마지막 학생들을 본떠 만든 석상. 밤마다 자리가 조금씩 바뀌어 있어요." },
  { n:"잿불 망령", where:"무너진 옛 탑", d:"탑이 무너지던 밤의 불길이 망령이 되었어요. 손이 닿으면 따끔해요." },
  { n:"옛 탑의 골렘", where:"무너진 옛 탑", d:"다섯 번째 탑이 만든 마지막 골렘. 아직도 명령을 기다려요." },
];
const DEX_BOSS = [
  ...EXAMINERS.map(n => ({ n, where:"승급 시험", d:"학원의 승급 심사관. 응시자의 실력을 냉정하게 시험해요." })),
  { n:TOWER_MASTERS[0].name, where:"8클래스 승급 시험", d:"가크룩스탑의 탑주. 한 번 타오르면 아무도 끌 수 없다는 불꽃의 주인." },
  { n:TOWER_MASTERS[1].name, where:"8클래스 승급 시험", d:"아크룩스탑의 탑주. 쌍성처럼 두 개의 주문을 동시에 엮어요." },
  { n:TOWER_MASTERS[2].name, where:"8클래스 승급 시험", d:"미모사탑의 탑주. 천둥보다 먼저 도착한다는 마법사." },
  { n:TOWER_MASTERS[3].name, where:"8클래스 승급 시험", d:"이마이탑의 탑주. 그림자조차 남기지 않는다고 해요." },
];
const DEX_FISH = [
  { k:"silver",   n:"반짝이는 은화 주머니", d:"누군가 소원을 빌며 던진 동전들이 모였어요.", r:"흔함" },
  { k:"bundle",   n:"물에 젖은 꾸러미",     d:"떠내려온 재료 꾸러미. 아직 쓸 만해요.", r:"흔함" },
  { k:"letter",   n:"병에 담긴 물약",       d:"편지인 줄 알았는데 회복 물약이었어요.", r:"보통" },
  { k:"bluefish", n:"푸르게 빛나는 물고기", d:"비늘에서 마나가 흘러나오는 물고기.", r:"보통" },
  { k:"weed",     n:"물풀에 감긴 병",       d:"호수 바닥의 맑은 물을 담은 오래된 병.", r:"드묾" },
  { k:"lord",     n:"호수의 주인",          d:"한 번도 잡힌 적 없는 거대한 물고기. 낚싯줄을 끊고 사라져요.", r:"아주 드묾" },
  { k:"koi",      n:"별을 삼킨 황금 잉어",  d:"호수에 떨어진 별을 삼켰다는 전설의 잉어.", r:"전설" },
];
const DEX_TABS = [ ["mon","마물"], ["boss","강적"], ["fish","낚시"], ["ev","이야기"] ];
const DEX_MILE = [ { p:25, rw:{ gold:100 } }, { p:50, rw:{ gold:200, dust:3 } }, { p:75, rw:{ gold:400, dust:6 } }, { p:100, rw:{ gold:800, item:{ elixir:1 } } } ];
let dexTab = "mon";
function dexAdd(cat, key, field){ me.dex = me.dex || {}; const c = me.dex[cat] = me.dex[cat] || {}; const e = c[key] = c[key] || { seen:0, kills:0 }; e[field || "seen"]++; }
function dexHas(cat, key){ return !!(me.dex && me.dex[cat] && me.dex[cat][key]); }
function dexEntries(cat){
  if (cat === "mon") return DEX_MON.map(m => ({ key:m.n, ...m }));
  if (cat === "boss") return DEX_BOSS.map(m => ({ key:m.n, ...m }));
  if (cat === "fish") return DEX_FISH.map(f => ({ key:f.k, ...f }));
  return EVENTS.map(e => ({ key:e.title, n:e.title, where: e.where ? e.where.map(w => w === "dream" ? "꿈결 (기숙사)" : PLACES[w] ? PLACES[w].name : w).join(" · ") : "어디서나", d:e.text }));
}
function dexStat(cat){ const all = dexEntries(cat), have = all.filter(e => dexHas(cat === "boss" ? "mon" : cat, e.key)).length; return { have, total:all.length, pct: all.length ? Math.floor(have / all.length * 100) : 0 }; }
function dexPending(){
  if (!me) return 0;
  let n = 0;
  for (const [cat] of DEX_TABS){ const st = dexStat(cat), got = (me.dexRw && me.dexRw[cat]) || [];
    n += DEX_MILE.filter(m => st.pct >= m.p && !got.includes(m.p)).length; }
  return n;
}
function claimDex(cat, p){
  const st = dexStat(cat), m = DEX_MILE.find(x => x.p === p); if (!m || st.pct < p) return;
  me.dexRw = me.dexRw || {}; const got = me.dexRw[cat] = me.dexRw[cat] || []; if (got.includes(p)) return;
  got.push(p); giveRw(m.rw); if (p === 100) bump("dexDone:" + cat);
  save(); render(); toast(`도감 ${p}% 보상: ${rwText(m.rw)}`);
}
function dexView(){
  const cat = dexTab, st = dexStat(cat), got = (me.dexRw && me.dexRw[cat]) || [], store = cat === "boss" ? "mon" : cat;
  const entries = dexEntries(cat);
  const card = e => {
    const rec = me.dex && me.dex[store] && me.dex[store][e.key];
    if (!rec) return `<div class="dexcard unk"><div class="dexpic">?</div><div class="stack" style="gap:2px;min-width:0"><b>???</b>
      <span class="muted" style="font-size:12px">${cat === "fish" ? `희귀도 · ${e.r}` : cat === "ev" ? `장소 · ${e.where}` : `출몰 · ${e.where}`}</span></div></div>`;
    const sub = cat === "fish" ? `${e.r} · ${rec.seen}번 낚음` : cat === "ev" ? `${e.where} · ${rec.seen}번 겪음` : `${e.where} · 만남 ${rec.seen} · 처치 ${rec.kills}`;
    return `<div class="dexcard"><div class="dexpic">${cat === "fish" ? "≋" : cat === "ev" ? "✦" : cat === "boss" ? "♛" : "◆"}</div>
      <div class="stack" style="gap:3px;min-width:0"><b>${esc(e.n)}</b><span class="muted" style="font-size:12px">${sub}</span>
      <span style="font-size:12.5px;line-height:1.5">${esc(e.d)}</span></div></div>`;
  };
  return `<section class="stack">
    <div class="panel stack">
      <div class="row" style="justify-content:space-between;align-items:baseline"><span class="label">아스테리온 도감</span>
        <span class="muted" style="font-size:12.5px">만난 것은 저절로 기록돼요</span></div>
      <div class="seg dexseg" role="tablist">${DEX_TABS.map(([k, l]) => { const x = dexStat(k); return `<button type="button" role="tab" aria-selected="${dexTab === k}" data-dex="${k}">${l} <span class="num" style="font-size:11.5px;opacity:.8">${x.have}/${x.total}</span></button>`; }).join("")}</div>
      <div class="row" style="justify-content:space-between;align-items:center;gap:10px">
        <div style="flex:1;min-width:160px"><div class="row" style="justify-content:space-between;font-size:13px"><span>수집률</span><span class="num" style="color:var(--brass)">${st.pct}%</span></div>
          <div class="gauge" style="height:7px"><i style="width:${st.pct}%;background:var(--brass)"></i></div></div>
      </div>
      <div class="dexmile">${DEX_MILE.map(m => { const ok = st.pct >= m.p, has = got.includes(m.p);
        return `<div class="mile${has ? " got" : ok ? " ready" : ""}"><b class="num">${m.p}%</b><span class="muted" style="font-size:11.5px">${rwText(m.rw)}${m.p === 100 ? " · 칭호" : ""}</span>
          ${has ? `<span class="chip on">받음</span>` : ok ? `<button class="btn mini primary" data-dexrw="${cat}:${m.p}">받기</button>` : ""}</div>`; }).join("")}</div>
    </div>
    <div class="dexgrid">${entries.map(card).join("")}</div>
  </section>`;
}
