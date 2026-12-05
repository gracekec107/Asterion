/* ============ 탑 대항전 · 성렬제 ============ */
// 한 주(한국 시간 월요일 0시 ~ 일요일 24시)가 한 시즌. 학생마다 seasons[시즌id] = 점수.
const KST = 9*3600000, WEEK = 7*86400000;
const RANK_REWARD = [ { gold:300, dust:5 }, { gold:150, dust:3 }, { gold:80, dust:2 }, { gold:40, dust:1 } ];
const PTS_GUIDE = [
  ["지도에서 활동 하나 마치기", 5], ["뜻밖의 일 겪기", 3], ["공방에서 제작", 2],
  ["미궁·숲 전투 승리", "10~12"], ["깊은 층 승리", 25], ["폐허의 수호자 승리", 20],
  ["칭호 얻기", 20], ["클래스 승급", "50×클래스"],
];
function weekStart(t){ const k = new Date(t + KST); const day = (k.getUTCDay() + 6) % 7;
  return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - day) - KST; }
function seasonId(t){ const k = new Date(weekStart(t) + KST); return `S${k.getUTCFullYear()}-${String(k.getUTCMonth()+1).padStart(2,"0")}-${String(k.getUTCDate()).padStart(2,"0")}`; }
function curSeason(){ return seasonId(Date.now()); }
function prevSeason(){ return seasonId(weekStart(Date.now()) - 1000); }
function seasonRange(){ const a = weekStart(Date.now()), fmt = t => { const k = new Date(t + KST); return `${k.getUTCMonth()+1}/${k.getUTCDate()}`; };
  return { start:a, end:a + WEEK, label:`${fmt(a)} ~ ${fmt(a + WEEK - 1000)}` }; }
function addPts(n){
  if (!me || !n) return;
  const id = curSeason(); me.seasons = me.seasons || {};
  me.seasons[id] = (me.seasons[id] || 0) + n;
  const keys = Object.keys(me.seasons).sort(); while (keys.length > 8) delete me.seasons[keys.shift()];
}
function ptsOf(st, sid){ const v = st && st.seasons && st.seasons[sid]; return typeof v === "number" && isFinite(v) ? Math.max(0, v) : 0; }
// 탑 점수 = 총점 ÷ 점수를 낸 학생 수 (참여 인원 평균). 인원이 많은 탑과 적은 탑의 차이를 줄인다.
// 이 방식은 아래 시즌부터 적용하고, 그 전 시즌(지난 결과·보상)은 예전처럼 총점으로 겨룬다.
const CONTEST_AVG_FROM = "S2026-11-23";
function contestAvg(sid){ return String(sid) >= CONTEST_AVG_FROM; }
function standings(sid){
  const people = [{ ...me, id:online.uid, self:true }, ...opponents()], avg = contestAvg(sid);
  const rows = Object.keys(HOUSES).map(h => {
    const ms = people.filter(p => p.house === h);
    const contrib = ms.map(p => ({ p, pts:ptsOf(p, sid) })).filter(x => x.pts > 0).sort((a,b) => b.pts - a.pts);
    const total = contrib.reduce((a,x) => a + x.pts, 0), active = contrib.length;
    return { house:h, total, score:avg ? (active ? Math.round(total / active) : 0) : total, avg, members:ms.length, active, mvp:contrib[0] || null, contrib };
  }).sort((a,b) => b.score - a.score || b.total - a.total);   // 평균이 같으면 총점이 높은 탑이 앞
  let rank = 0, prev = null;
  rows.forEach((r, i) => { const key = r.score + ":" + r.total; if (key !== prev){ rank = i + 1; prev = key; } r.rank = rank; });
  return rows;
}
function leaderHouse(){ const s = standings(curSeason()); return s[0] && s[0].score > 0 && (!s[1] || s[1].rank > s[0].rank) ? s[0].house : null; }
function pendingReward(){
  const sid = prevSeason();
  if (!me || ptsOf(me, sid) <= 0 || (me.claimed && me.claimed[sid])) return null;
  const st = standings(sid), mine = st.find(r => r.house === me.house);
  if (!mine || !mine.score) return null;
  return { sid, rank:mine.rank, ...RANK_REWARD[Math.min(3, mine.rank - 1)] };
}
function claimReward(){
  const r = pendingReward(); if (!r) return;
  me.claimed = me.claimed || {}; me.claimed[r.sid] = true;
  me.gold += r.gold; addMats(Array(r.dust).fill("dust"));
  if (r.rank === 1) bump("seasonWin");
  pushLog(`성렬제 ${r.rank}위 보상 (금화 ${r.gold}, 별가루 ${r.dust})`);
  save(); render(); toast(`성렬제 ${r.rank}위 보상을 받았어요! 금화 +${r.gold}, 별가루 +${r.dust}`);
}
function fmtLeftLong(ms){ const m = Math.max(0, Math.floor(ms/60000)), d = Math.floor(m/1440), h = Math.floor(m%1440/60), mi = m%60;
  return d ? `${d}일 ${h}시간` : h ? `${h}시간 ${mi}분` : `${mi}분`; }
function contestView(){
  const sid = curSeason(), rows = standings(sid), rg = seasonRange(), top = Math.max(1, rows[0].score);
  const mine = rows.find(r => r.house === me.house), myPts = ptsOf(me, sid);
  const myRankIn = mine.contrib.findIndex(x => x.p.self) + 1;
  const last = standings(prevSeason()), lastHas = last.some(r => r.total > 0), rew = pendingReward();
  const medal = r => r === 1 ? "1위" : r === 2 ? "2위" : r === 3 ? "3위" : "4위";
  return `<section class="stack">
    <div class="panel stack contest-head">
      <div class="row" style="justify-content:space-between;align-items:flex-end;gap:10px">
        <div><div class="label">탑 대항전</div><h2 style="font-size:26px;margin-top:2px">성렬제 <span class="muted" style="font-size:14px;font-family:var(--f-body);font-weight:400">${rg.label}</span></h2>
          <p class="muted" style="margin:4px 0 0;max-width:60ch">네 별이 일렬로 서는 한 주 동안, 네 탑이 학원의 영광을 겨뤄요. 탑 점수는 <b style="color:var(--vellum);font-weight:600">점수를 낸 학생들의 평균</b>(총점 ÷ 참여 인원)이라, 인원이 적은 탑도 한 사람 한 사람의 활약으로 겨룰 수 있어요.</p></div>
        <div style="text-align:right"><div class="muted" style="font-size:12px">시즌 종료까지</div><div class="num" style="font-size:20px;color:var(--brass)">${fmtLeftLong(rg.end - Date.now())}</div></div>
      </div>
    </div>
    ${rew ? `<div class="panel row reward" style="justify-content:space-between;align-items:center;gap:10px">
      <div><div class="label">지난 성렬제 보상</div><div style="margin-top:2px">${HOUSES[me.house].name}이(가) <b style="color:var(--brass)">${medal(rew.rank)}</b>를 했어요! 금화 ${rew.gold}, 별가루 ${rew.dust}</div></div>
      <button class="btn primary" data-claim="1">보상 받기</button></div>` : ""}
    <div class="panel stack">
      <span class="label">이번 주 순위</span>
      <div class="stand">${rows.map(r => { const h = HOUSES[r.house], me_ = r.house === me.house; return `
        <div class="srow${me_ ? " mine" : ""}" style="--hc:${h.color}">
          <div class="srank num">${r.score ? r.rank : "–"}</div>
          <div class="sbody">
            <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px">
              <span><span class="sigil"></span><b style="font-family:var(--f-display);font-size:16px">${h.name}</b>${me_ ? ` <span class="chip">우리 탑</span>` : ""}</span>
              <span class="num" style="font-size:18px;color:var(--hc)">${r.score.toLocaleString()}<span class="muted" style="font-size:12px"> 점${r.avg ? " (평균)" : ""}</span></span></div>
            <div class="sbar"><i style="width:${r.score / top * 100}%"></i></div>
            <div class="muted" style="font-size:12px">${r.avg ? `총점 ${r.total.toLocaleString()} ÷ ` : ""}참여 ${r.active} / ${r.members}명${r.mvp ? ` · MVP ${esc(r.mvp.p.name)} (${r.mvp.pts.toLocaleString()}점)` : ""}</div>
          </div></div>`; }).join("")}</div>
    </div>
    <div class="grid2">
      <div class="panel stack">
        <span class="label">나의 기여</span>
        <div><span class="num" style="font-size:30px;color:var(--brass);font-family:var(--f-display)">${myPts.toLocaleString()}</span> <span class="muted">점</span></div>
        <div class="muted" style="font-size:13px">${myPts ? `${HOUSES[me.house].name}에서 ${myRankIn}위 · 우리 탑 점수의 ${Math.round(myPts / Math.max(1, mine.total) * 100)}%` : "아직 이번 주 점수가 없어요. 학원 지도에서 활동을 시작해 보세요."}</div>
        ${mine.contrib.length ? `<div class="stack" style="gap:4px;margin-top:4px">${mine.contrib.slice(0, 5).map((x, i) => `<div class="row" style="justify-content:space-between;font-size:13px"><span><span class="num muted">${i+1}</span> ${esc(x.p.name)}${x.p.self ? ' <span class="chip">나</span>' : ""}</span><span class="num">${x.pts.toLocaleString()}</span></div>`).join("")}</div>` : ""}
      </div>
      <div class="panel stack">
        <span class="label">점수 얻는 법</span>
        <div class="stack" style="gap:4px">${PTS_GUIDE.map(([a,b]) => `<div class="row" style="justify-content:space-between;font-size:13px"><span>${a}</span><span class="num" style="color:var(--brass)">+${b}</span></div>`).join("")}</div>
        <div class="muted" style="font-size:12px">시즌이 끝나면 점수를 낸 학생 모두가 탑 순위에 따라 보상을 받아요. 1위 금화 300·별가루 5, 2위 150·3, 3위 80·2, 4위 40·1.</div>
      </div>
    </div>
    ${lastHas ? `<div class="panel stack"><span class="label">지난 주 결과</span>
      <div class="row" style="gap:14px;flex-wrap:wrap">${last.map(r => `<span><span class="num muted">${r.score ? r.rank : "–"}위</span> <span class="sigil" style="--hc:${HOUSES[r.house].color}"></span>${HOUSES[r.house].name} <span class="num">${r.score.toLocaleString()}</span>${r.avg ? `<span class="muted" style="font-size:12px"> (평균)</span>` : ""}</span>`).join("")}</div></div>` : ""}
  </section>`;
}
