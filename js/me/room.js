/* ---- 개인실 ---- */
function roomView(){
  if (typeof dorm !== "undefined" && dorm.visit) return dormVisitView();   // 다른 학생 방 구경 중
  const h = HOUSES[me.house];
  const need = expNeed(me.level);
  return `<section class="stack">
    <div class="panel stack" style="border-top:2px solid ${h.color}">
      <div class="row" style="justify-content:space-between;align-items:flex-end">
        <div class="row" style="gap:16px;align-items:center;min-width:0">
        <div class="avatar-box">
          ${me.photo ? `<button type="button" class="avzoom" data-photo-zoom="me" aria-label="내 사진 크게 보기" title="크게 보기">${avatar(me, 84)}</button>` : avatar(me, 84)}
          <label class="avbtn" for="f-photo">${me.photo ? "사진 바꾸기" : "사진 넣기"}</label>
          <input type="file" id="f-photo" accept="image/*" hidden>
          ${me.photo ? `<button class="linkbtn" data-photo-del="1" style="font-size:12px;align-self:center">지우기</button>` : ""}
        </div>
        <div style="min-width:0"><div class="label"><span class="sigil" style="--hc:${h.color}"></span>${h.name} · ${h.en}</div>
          ${me.title && titleById(me.title) ? `<div class="worn">「${titleLabel(me.title)}」</div>` : ""}
          ${nameEdit !== null ? `<div class="stack" style="gap:4px;margin-top:4px">
            <div class="row" style="gap:4px;flex-wrap:nowrap"><input type="text" id="me-rename" maxlength="${NAME_MAX}" value="${esc(nameEdit)}" placeholder="새 이름" style="max-width:220px;padding:5px 8px" autocomplete="off">
            <button class="btn mini primary" data-rename="save">저장</button><button class="btn mini" data-rename="cancel">취소</button></div>
            ${nameErr ? `<div style="font-size:12px;color:var(--warn)">${esc(nameErr)}</div>` : `<div class="muted" style="font-size:12px">${NAME_MAX}자까지 쓸 수 있어요</div>`}</div>`
          : `<div class="row" style="gap:8px;align-items:baseline;flex-wrap:nowrap"><h2 style="font-size:26px;margin-top:2px">${esc(me.name)}</h2><button class="linkbtn" data-rename="edit" style="font-size:12px;flex:none">이름 바꾸기</button></div>`}
          ${bgOf(me.profile?.background)?`<div class="muted" style="font-size:13px">${bgOf(me.profile.background).name} 출신</div>`:""}
          ${activePet() ? `<div style="font-size:13px;margin-top:2px">${PET_SP[activePet().sp].icon} <b>${esc(activePet().name)}</b> <span class="muted">· ${PET_SP[activePet().sp].name} LV ${activePet().lv}</span></div>` : ""}</div>
        </div>
        <div style="text-align:right"><div class="lvl">${clsOf(me)}클래스 · LV ${me.level}</div><div class="muted" style="font-size:13px">입학 ${today()}일차</div></div>
      </div>
      ${me.trait&&TRAITS[me.trait]?`<div class="notice" style="color:var(--vellum)"><b style="color:var(--brass);font-weight:600">${traitLabel(me.trait)}</b>${awkOf(me) ? ` <span class="awkstar">${"★".repeat(awkOf(me))}</span>` : ""} <span class="muted">· ${traitDesc(me.trait, awkOf(me))}</span></div>`:""}
      <div>
        <div class="row" style="justify-content:space-between;font-size:12px"><span class="muted">경험치</span><span class="num">${me.exp} / ${need}</span></div>
        <div class="gauge"><i style="width:${me.exp/need*100}%;background:var(--brass)"></i></div>
      </div>
      <div>
        <div class="row" style="justify-content:space-between;font-size:12px"><span class="muted">피로도</span><span class="num">${me.fatigue} / 100</span></div>
        <div class="gauge"><i style="width:${me.fatigue}%;background:${me.fatigue>=70?"var(--hp)":"var(--warn)"}"></i></div>
      </div>
    </div>
    ${dormPanel()}
    ${bioPanel()}
    ${relPanel()}
    ${tierPanel()}
    ${awakenPanel()}
    ${titlesPanel()}
    <div class="grid2">
      <div class="panel stack">
        <div class="label">능력치</div>
        <div class="stats">${Object.keys(STATS).map(k => `
          <span>${STATS[k]}</span><div class="bar"><i style="width:${Math.min(100, me.stats[k]/500*100)}%"></i></div><span class="num">${me.stats[k]}</span>`).join("")}</div>
        ${statInfo()}
        ${me.points>0 ? `<div class="notice">레벨업 보너스 ${me.points}점이 남았어요.</div>
          <div class="row" style="gap:6px">${Object.keys(STATS).map(k=>`<button class="btn" data-spend="${k}">${STATS[k]} +1</button>`).join("")}</div>` : ""}
      </div>
      <div class="panel stack">
        ${(() => { const all = [...COMMON, ...SPELLS[me.house]], known = all.filter(s => !(s.lv > me.level || (s.cls && clsOf(me) < s.cls)));
          return `<div class="row" style="justify-content:space-between;align-items:center;gap:8px">
            <span class="label">주문서 · <span class="num" style="letter-spacing:0">${known.length} / ${all.length}</span></span>
            <button class="btn mini" data-spellbook="1" aria-expanded="${spellOpen}">${spellOpen ? "접기 ▲" : "펼치기 ▼"}</button></div>
          ${spellOpen ? "" : `<div class="chips">${known.map(s => { const L = mastLv(mastUses(s.id)); return `<span class="tag${s.once ? " good" : ""}" style="font-size:12px">${s.once ? "✦ " : ""}${s.name}${L > 1 ? ` <span class="mstar">${"★".repeat(L - 1)}</span>` : ""}</span>`; }).join("")}</div>
          <p class="muted" style="margin:0;font-size:12px">주문을 쓸수록 숙련도가 올라요. 단계마다 위력·효과 +${Math.round(MAST_POW*100)}%, 마나 −${Math.round(MAST_MP*100)}%</p>`}`; })()}
        ${spellOpen && me.house === "sylva" ? `<div class="notice" style="font-size:12.5px;line-height:1.6"><b>난기류</b> · 속박 주문이 적중했는데 속박이 걸리지 않으면 다음 내 차례까지 받는 피해가 ${Math.round(GALE_CUT * 100)}% 줄어요.</div>` : ""}
        ${spellOpen && me.house === "pyra" ? `<div class="notice" style="font-size:12.5px;line-height:1.6">🔥 <b>화상</b> · 붙을 때마다 하나씩 따로 쌓이고(최대 ${BURN_MAX}개), 각자 ${BURN_TURNS}턴 동안 매 턴 내 마력에 비례한 피해를 줘요. 방어로 줄어들지 않아요. 지금 내 마력이면 화상 하나당 매 턴 <b class="num">${burnDmg(me.stats.mag)}</b>.<br>❤️‍🔥 <b>잉걸불의 생명</b> · 내가 붙인 화상이 탈 때마다 그 피해의 ${Math.round(EMBER_LIFE * 100)}%만큼 체력을 회복해요.</div>` : ""}
        ${!spellOpen ? "" : [...COMMON, ...SPELLS[me.house]].map(s => {
          const locked = s.lv > me.level || (s.cls && clsOf(me) < s.cls);
          return `<div class="spell${s.once ? " ult" : ""}" style="opacity:${locked?.45:1}"><div class="row" style="justify-content:space-between;gap:6px">
            <b style="font-weight:600">${s.once ? "✦ " : ""}${s.name}</b><span class="num muted" style="font-size:12px;white-space:nowrap">${locked ? (s.cls ? `${s.cls}클래스 승급 시 습득` : `LV ${s.lv}에 습득`) : (s.mp?`마나 ${s.mp}`:"마나 0")}${s.pow ? ` · 위력 ${s.pow}${s.hits?`×${s.hits}`:""}` : ""}</span></div>
            <div class="muted" style="font-size:12.5px">${s.desc}${s.once ? " · 전투마다 1번" : ""}</div>
            ${locked ? "" : (() => { const u = mastUses(s.id), L = mastLv(u), nx = MAST_NEED[L];
              return `<div class="row" style="justify-content:space-between;align-items:center;gap:6px;font-size:12px;margin-top:2px"><span><span class="mstar">${mastStars(L)}</span> <span class="muted">숙련 「${MAST_NAMES[L - 1]}」${L > 1 ? ` · 위력·효과 +${Math.round(MAST_POW * (L - 1) * 100)}% · 마나 −${Math.round(MAST_MP * (L - 1) * 100)}%` : ""}</span></span><span class="num muted">${nx ? `${u} / ${nx}회` : `${u}회 · 최고 단계`}</span></div>
              ${nx ? `<div class="gauge" style="height:3px;margin-top:3px"><i style="width:${Math.min(100, (u - MAST_NEED[L - 1]) / (nx - MAST_NEED[L - 1]) * 100)}%;background:var(--brass)"></i></div>` : ""}`; })()}</div>`; }).join("")}
      </div>
    </div>
    ${myInvitePanel()}
    ${me.log && me.log.length ? `<div class="panel stack"><div class="label">최근 기록</div>
      ${me.log.slice(0,6).map(l=>`<div style="font-size:13.5px"><span class="muted num">${l.day}일</span> ${esc(l.text)}</div>`).join("")}</div>`:""}
    <p class="muted" style="font-size:12px;margin:0">진행 상황은 학원 서버에 저장되고, 다른 학생의 명부에 내 학생이 보여요.</p>
    <details class="biobox"><summary>내 계정 정보</summary><div class="row" style="gap:8px;align-items:center;margin-top:6px;font-size:12.5px">
      <span class="muted">계정 ID</span><code id="my-uid" style="user-select:all;word-break:break-all">${esc(online.uid || "")}</code><button class="btn mini" data-copy-uid="1">복사</button></div>
      <div class="muted" style="font-size:12px;margin-top:6px">게임 버전 ${GAME_VERSION} · 마지막 서버 저장 ${saveStat.at ? fmtTime(saveStat.at) : "아직 없음"}${me._dirty ? " · 저장 대기 중" : ""}${saveStat.err ? ` · <span style="color:var(--warn)">저장 오류: ${esc(saveStat.err)}${saveFails ? ` · ${saveFails}번 실패, ${saveStat.retryAt > Date.now() ? `${Math.ceil((saveStat.retryAt - Date.now()) / 1000)}초 뒤 다시 시도` : "다시 시도 중"}` : ""}</span>` : ""}</div></details>
  </section>`;
}
let confirmReset = false;
