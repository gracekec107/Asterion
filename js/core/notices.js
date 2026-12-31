/* ============ 관리자 공지 ============ */
// 운영자 판별: Firestore의 admins/{내 계정 ID} 문서가 있으면 운영자. (콘솔에서 직접 만든다)
const NOTICE_TYPES = {
  info: { label: '공지', c: 'var(--brass)' },
  event: { label: '이벤트', c: 'var(--ok)' },
  maint: { label: '점검', c: 'var(--hp)' },
}
const notice = {
  list: [],
  unsub: null,
  admin: false,
  seen: null,
  draft: null,
  editId: null,
  delAsk: null,
}
function noticeReadKey() {
  return 'asterion-notice:' + online.uid
}
function noticeRead() {
  try {
    return JSON.parse(localStorage.getItem(noticeReadKey())) || {}
  } catch (e) {
    return {}
  }
}
function noticeMark(patch) {
  const m = { ...noticeRead(), ...patch }
  try {
    localStorage.setItem(noticeReadKey(), JSON.stringify(m))
  } catch (e) {}
}
function startNotices(db, uid) {
  stopNotices()
  notice.admin = ADMIN_UIDS.includes(uid)
  setTimeout(maybeBackfill, 2500)
  setTimeout(adminCleanChannels, 4000)
  if (!notice.admin)
    db.doc(`admins/${uid}`)
      .get()
      .then((sn) => {
        notice.admin = !!(sn && sn.exists)
        staffInboxStart()
        maybeBackfill()
        adminCleanChannels()
        renderMeta()
        if (tab === 'notice') render()
      })
      .catch(() => {})
  notice.unsub = db
    .collection('notices')
    .orderBy('at', 'desc')
    .limit(30)
    .onSnapshot(
      (qs) => {
        const list = qs.docs
          .filter((d) => d.exists)
          .map((d) => ({ id: d.id, ...d.data() }))
        const prevIds = notice.seen
        notice.list = list.sort(
          (a, b) =>
            (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
            (b.at || 0) - (a.at || 0),
        )
        notice.seen = new Set(list.map((n) => n.id))
        if (prevIds && list.some((n) => !prevIds.has(n.id))) {
          const n = list.find((x) => !prevIds.has(x.id))
          toast(`📢 새 공지: ${n.title}`)
          notify(
            `notice:${n.id}`,
            '📢',
            `새 공지: ${n.title || ''}`,
            '',
            { tab: 'notice' },
            'board',
          )
        }
        renderMeta()
        if (!battle && tab !== 'chat') render()
        else renderTabs()
      },
      (err) => console.warn('공지를 불러오지 못했어요:', err && err.code),
    )
}
function stopNotices() {
  if (notice.unsub) notice.unsub()
  Object.assign(notice, {
    list: [],
    unsub: null,
    admin: false,
    seen: null,
    draft: null,
    editId: null,
    delAsk: null,
  })
}
function unreadNotices() {
  const r = noticeRead()
  return notice.list.filter((n) => (n.at || 0) > (r.last || 0))
}
function bannerNotice() {
  const r = noticeRead()
  return notice.list.find(
    (n) =>
      !(r.hide && r.hide.includes(n.id)) &&
      (n.pinned || Date.now() - (n.at || 0) < 3 * 86400000),
  )
}
function noticeBanner() {
  const n = bannerNotice()
  if (!n) return ''
  const T = NOTICE_TYPES[n.type] || NOTICE_TYPES.info
  return `<div class="nbanner" style="--nc:${T.c}">
    <span class="ntag">${T.label}</span>
    <span class="ntext"><b>${esc(n.title)}</b> <span class="muted">${esc((n.body || '').split('\n')[0].slice(0, 80))}</span></span>
    <span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn mini" data-notice="open">자세히</button><button class="btn mini" data-notice-hide="${esc(n.id)}" aria-label="공지 닫기">닫기</button></span>
  </div>`
}
function noticeView() {
  const list = notice.list
  if (list.length) noticeMark({ last: Math.max(...list.map((n) => n.at || 0)) })
  const d = notice.draft
  const form = notice.admin
    ? d
      ? `<div class="panel stack nform">
      <div class="label">${notice.editId ? '공지 고치기' : '새 공지 쓰기'} · 운영자</div>
      <div class="chips">${Object.entries(NOTICE_TYPES)
        .map(
          ([k, T]) =>
            `<button class="pick" data-ntype="${k}" aria-pressed="${d.type === k}" style="padding:4px 12px"><span class="t">${T.label}</span></button>`,
        )
        .join('')}</div>
      <input type="text" id="n-title" maxlength="40" placeholder="제목 (예: 10/27 저녁 9시 점검 안내)" value="${esc(d.title)}" style="max-width:none">
      <textarea id="n-body" maxlength="1000" rows="6" placeholder="내용을 적어 주세요.">${esc(d.body)}</textarea>
      <label class="row" style="gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="n-pin" ${d.pinned ? 'checked' : ''}> 맨 위에 고정하고 계속 띄우기</label>
      ${d.err ? `<div class="lerr">${esc(d.err)}</div>` : ''}
      <div class="row" style="justify-content:flex-end;gap:6px"><button class="btn" data-notice="cancel">취소</button><button class="btn primary" data-notice="post">${notice.editId ? '고치기' : '공지 올리기'}</button></div>
    </div>`
      : `<div class="row" style="justify-content:flex-end"><button class="btn primary" data-notice="new">✎ 새 공지 쓰기</button></div>`
    : ''
  return `<section class="stack">
    <div class="panel"><div class="label">학원 공지</div><p class="muted" style="margin:4px 0 0">운영자가 올리는 점검, 이벤트, 업데이트 소식이에요.</p></div>
    ${form}
    ${
      list.length
        ? list
            .map((n) => {
              const T = NOTICE_TYPES[n.type] || NOTICE_TYPES.info
              return `<div class="panel stack ncard" style="--nc:${T.c}">
      <div class="row" style="justify-content:space-between;align-items:baseline;gap:8px">
        <span><span class="ntag">${T.label}</span>${n.pinned ? ` <span class="chip">📌 고정</span>` : ''} <b style="font-family:var(--f-display);font-size:17px">${esc(n.title)}</b></span>
        <span class="muted" style="font-size:12px;white-space:nowrap">${fmtTime(n.at || 0)}</span></div>
      <div class="biotext" style="font-size:14px">${esc(n.body || '')}</div>
      ${
        notice.admin
          ? `<div class="row" style="justify-content:flex-end;gap:6px">${
              notice.delAsk === n.id
                ? `<span class="muted" style="font-size:13px;align-self:center">이 공지를 지울까요?</span><button class="btn mini" data-notice="keep">아니요</button><button class="btn mini" data-notice-del="${esc(n.id)}">지우기</button>`
                : `<button class="linkbtn" data-notice-edit="${esc(n.id)}" style="font-size:12px">고치기</button><button class="linkbtn" data-notice-ask="${esc(n.id)}" style="font-size:12px">지우기</button>`
            }</div>`
          : ''
      }
    </div>`
            })
            .join('')
        : `<div class="panel"><p class="muted" style="margin:0">아직 올라온 공지가 없어요.</p></div>`
    }
    ${adminGiftPanel()}
    ${invitePanel()}
  </section>`
}
/* ---- 운영자 선물 (운영자만) ---- */
let adminGift = { err: '', ok: '', busy: false, v: {} }
function adminGiftPanel() {
  if (!notice.admin) return ''
  const A = adminGift,
    V = (id) => esc(A.v[id] ?? ''),
    sel = (id, k) => ((A.v[id] || '') === k ? ' selected' : '')
  const num = (id, label, max) =>
    `<label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">${label}</span><input type="number" id="${id}" min="0" max="${max}" value="${esc(A.v[id] ?? '0')}" style="max-width:none"></label>`
  return `<details class="panel stack agift"${A.open ? ' open' : ''}><summary class="label" style="cursor:pointer">운영자 선물 보내기 · 운영자</summary>
    <p class="muted" style="margin:6px 0 0;font-size:13px">학생 UID를 넣고 보낼 것을 고르면, 그 학생의 친구 탭 '받은 선물'에 <b>아스테리온 학원</b> 이름으로 도착해요. 학생이 게임을 켜 둔 상태여도 안전하게 받을 수 있어요.</p>
    <label class="stack" style="gap:3px"><span class="muted" style="font-size:12.5px">받는 학생 UID</span>
      <input type="text" id="ag-to" placeholder="예: i2RT034KQmasiyeOZw1c9GPZ45k2" autocomplete="off" style="max-width:none" value="${V('ag-to')}"></label>
    <div id="ag-who" class="muted" style="font-size:12.5px">${agWhoHtml(A.v['ag-to'] || '')}</div>
    <div class="agrid">
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">사역마</span><select id="ag-pet"><option value="">보내지 않음</option>${Object.entries(
        PET_SP,
      )
        .map(
          ([k, P]) =>
            `<option value="${k}"${sel('ag-pet', k)}>${P.icon} ${P.name}</option>`,
        )
        .join('')}</select></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">사역마 이름 (비우면 종 이름)</span><input type="text" id="ag-pname" maxlength="12" style="max-width:none" value="${V('ag-pname')}"></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">사역마 레벨 (1~${PET_MAX_LV})</span><input type="number" id="ag-plv" min="1" max="${PET_MAX_LV}" value="${esc(A.v['ag-plv'] ?? '1')}" style="max-width:none"></label>
      ${num('ag-gold', '금화', 1000000)}${num('ag-potions', '회복 물약', 999)}${num('ag-mana', '마나 물약', 999)}${num('ag-dust', '별가루', 999)}
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">아이템</span><select id="ag-item"><option value="">보내지 않음</option>${Object.entries(
        ITEMS,
      )
        .map(
          ([k, it]) =>
            `<option value="${k}"${sel('ag-item', k)}>${it.name}</option>`,
        )
        .join('')}</select></label>
      ${num('ag-itemn', '아이템 개수', 999)}
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">사역마 알</span><select id="ag-egg"><option value="">보내지 않음</option>${Object.entries(
        EGGS,
      )
        .map(
          ([k, E]) =>
            `<option value="${k}"${sel('ag-egg', k)}>${E.icon} ${E.name}</option>`,
        )
        .join('')}</select></label>
      ${num('ag-eggn', '알 개수', 99)}
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">레벨 맞추기 (비우면 그대로)</span><input type="number" id="ag-level" min="1" max="200" placeholder="예: 10" value="${esc(A.v['ag-level'] ?? '')}" style="max-width:none"></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">클래스 맞추기 (비우면 그대로)</span><select id="ag-cls"><option value="">그대로</option>${TIER_NAME.map((t, c) => (c ? `<option value="${c}" ${String(A.v['ag-cls'] ?? '') === String(c) ? 'selected' : ''}>${c}클래스 · ${t}</option>` : '')).join('')}</select></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">성좌 각성 맞추기 (비우면 그대로)</span><select id="ag-awk"><option value="">그대로</option>${AWAKEN_NAMES.map((t, k) => `<option value="${k}" ${String(A.v['ag-awk'] ?? '') === String(k) ? 'selected' : ''}>${k}단계 · ${t}</option>`).join('')}</select></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">무기 주기 (비우면 안 줌)</span><select id="ag-wpn"><option value="">안 줌</option>${Object.entries(
        WEAPONS,
      )
        .map(
          ([id, W]) =>
            `<option value="${id}" ${(A.v['ag-wpn'] ?? '') === id ? 'selected' : ''}>${W.icon || ''} ${W.name}</option>`,
        )
        .join('')}</select></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">무기 강화 단계</span><select id="ag-wlv">${Array.from({ length: WEAPON_MAX + 1 }, (_, k) => `<option value="${k}" ${String(A.v['ag-wlv'] ?? '0') === String(k) ? 'selected' : ''}>+${k}</option>`).join('')}</select></label>
      ${['robe', 'acc']
        .map(
          (
            sl,
          ) => `<label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">${SLOT_NAME[sl]} 주기 (비우면 안 줌)</span><select id="ag-${sl}"><option value="">안 줌</option>${Object.entries(
            GEAR[sl],
          )
            .map(
              ([id, G]) =>
                `<option value="${id}" ${(A.v['ag-' + sl] ?? '') === id ? 'selected' : ''}>${G.icon || ''} ${G.name}</option>`,
            )
            .join('')}</select></label>
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">${SLOT_NAME[sl]} 강화 단계</span><select id="ag-${sl}lv">${Array.from({ length: GEAR_MAX + 1 }, (_, k) => `<option value="${k}" ${String(A.v['ag-' + sl + 'lv'] ?? '0') === String(k) ? 'selected' : ''}>+${k}</option>`).join('')}</select></label>`,
        )
        .join('')}
      <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">칭호 주기 (비우면 안 줌)</span><select id="ag-title"><option value="">안 줌</option>${TITLES.map((t) => `<option value="${t.id}" ${(A.v['ag-title'] ?? '') === t.id ? 'selected' : ''}>${esc(t.group)} · ${esc(titleName(t))}</option>`).join('')}</select></label>
    </div>
    <div class="stack" style="gap:4px"><span class="muted" style="font-size:12.5px">요리 재료 · 작물과 재료 (정원과 부엌)</span>
      <div class="agrid">${Object.entries(SEEDS)
        .map(([k, S]) => num('ag-crop-' + k, `${S.ic} ${S.name}`, 999))
        .join('')}
        ${['water', 'moss', 'nectar']
          .filter((k) => MATS[k])
          .map((k) => num('ag-mat-' + k, MATS[k].name, 999))
          .join('')}</div></div>
    <div class="stack" style="gap:4px"><span class="muted" style="font-size:12.5px">스탯 올리기 · 지금 스탯에 더해져요 (빼려면 −, 비우면 그대로)</span>
      <div class="agrid">${Object.entries(STATS)
        .map(
          ([k, nm]) =>
            `<label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">${nm}</span><input type="number" id="ag-st-${k}" min="-99" max="99" placeholder="+0" value="${esc(A.v['ag-st-' + k] ?? '')}" style="max-width:none"></label>`,
        )
        .join('')}
        <label class="stack" style="gap:3px;font-size:12.5px"><span class="muted">능력치 포인트 (직접 분배)</span><input type="number" id="ag-st-pts" min="-99" max="99" placeholder="+0" value="${esc(A.v['ag-st-pts'] ?? '')}" style="max-width:none"></label></div></div>
    <label class="stack" style="gap:3px"><span class="muted" style="font-size:12.5px">함께 보낼 말 (선택)</span><input type="text" id="ag-msg" maxlength="80" placeholder="예: 사라졌던 사역마를 돌려드려요." style="max-width:none" value="${V('ag-msg')}"></label>
    ${A.err ? `<div style="font-size:13px;color:var(--warn)">${esc(A.err)}</div>` : ''}${A.ok ? `<div style="font-size:13px;color:var(--ok)">${esc(A.ok)}</div>` : ''}
    <div class="row" style="justify-content:flex-end"><button class="btn primary" data-agift="send" ${A.busy ? 'disabled' : ''}>선물 보내기</button></div>
  </details>
  <details class="panel stack agift"><summary class="label" style="cursor:pointer">학생 명부 다시 만들기 · 운영자</summary>
    <p class="muted" style="margin:6px 0 0;font-size:13px">명부에 보이지 않는 학생이 있을 때 눌러요. 모든 학생의 정보를 한 번 읽어서 명부를 새로 만들어요. (학생 수만큼 읽기·쓰기가 한 번씩 쓰여요)</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-rbackfill="1">명부 다시 만들기</button></div>
  </details>`
}
function agWho() {
  const el = document.getElementById('ag-who')
  if (el) el.innerHTML = agWhoHtml($('#ag-to')?.value || '')
}
function agWhoHtml(v) {
  v = String(v).trim()
  if (!v) return ''
  const st =
    v === online.uid
      ? { ...me, id: online.uid }
      : opponents().find((o) => o.id === v)
  return st
    ? `받는 사람: <b style="color:var(--vellum)">${esc(st.name)}</b> · ${HOUSES[st.house] ? HOUSES[st.house].name : ''} · ${clsOf(st)}클래스 LV ${st.level || 1}${st.id === online.uid ? ' (나)' : ''}`
    : `<span style="color:var(--warn)">명부에서 찾을 수 없는 UID예요. 그래도 보낼 수는 있어요.</span>`
}
const agKeep = (ev) => {
  const id = ev.target.id
  if (id && id.startsWith('ag-')) {
    adminGift.v[id] = ev.target.value
    if (id === 'ag-to') agWho()
  }
}
document.addEventListener('input', agKeep)
document.addEventListener('change', agKeep)
document.addEventListener('input', (ev) => {
  const id = ev.target.id
  if (id === 'n-title' && notice.draft) notice.draft.title = ev.target.value
  else if (id === 'n-body' && notice.draft) notice.draft.body = ev.target.value
})
async function sendAdminGift() {
  const A = adminGift
  if (!notice.admin || !online.db || A.busy) return
  const val = (id) => ($('#' + id)?.value || '').trim(),
    n = (id, max) =>
      Math.max(0, Math.min(max, Math.round(Number(val(id)) || 0)))
  const to = val('ag-to'),
    sp = val('ag-pet'),
    item = val('ag-item')
  A.err = ''
  A.ok = ''
  A.open = true
  if (!/^[A-Za-z0-9]{10,40}$/.test(to)) {
    A.err = '받는 학생의 UID를 정확히 넣어 주세요.'
    render()
    return
  }
  const g = {
    from: online.uid,
    fromName: '아스테리온 학원',
    fromHouse: me.house,
    admin: true,
    to,
    gold: n('ag-gold', 1000000),
    mats: {},
    potions: n('ag-potions', 999),
    mana: n('ag-mana', 999),
    items: {},
    msg: val('ag-msg').slice(0, 80),
    at: Date.now(),
    pet: null,
  }
  const dust = n('ag-dust', 999)
  if (dust) g.mats.dust = dust
  ;['water', 'moss', 'nectar'].forEach((k) => {
    const c = n('ag-mat-' + k, 999)
    if (c && MATS[k]) g.mats[k] = c
  })
  const crops = {}
  Object.keys(SEEDS).forEach((k) => {
    const c = n('ag-crop-' + k, 999)
    if (c) crops[k] = c
  })
  if (Object.keys(crops).length) g.crops = crops
  if (item && ITEMS[item] && n('ag-itemn', 999))
    g.items[item] = n('ag-itemn', 999)
  const egg = val('ag-egg')
  if (egg && EGGS[egg] && n('ag-eggn', 99)) g.eggs = { [egg]: n('ag-eggn', 99) }
  if (sp && PET_SP[sp])
    g.pet = {
      sp,
      name: (val('ag-pname') || PET_SP[sp].name).slice(0, 12),
      lv: Math.min(PET_MAX_LV, Math.max(1, n('ag-plv', PET_MAX_LV) || 1)),
    }
  const lvSet = Math.round(Number(val('ag-level')) || 0)
  if (lvSet >= 1 && lvSet <= 200) g.fix = { level: lvSet }
  const clsSet = Math.round(Number(val('ag-cls')) || 0)
  if (clsSet >= 1 && clsSet <= 8) g.fix = { ...(g.fix || {}), cls: clsSet }
  const wpnId = val('ag-wpn')
  if (wpnId && WEAPONS[wpnId])
    g.fix = {
      ...(g.fix || {}),
      weapon: {
        id: wpnId,
        lv: Math.max(
          0,
          Math.min(WEAPON_MAX, Math.round(Number(val('ag-wlv')) || 0)),
        ),
      },
    }
  for (const sl of ['robe', 'acc']) {
    const gid = val('ag-' + sl)
    if (gid && GEAR[sl][gid])
      g.fix = {
        ...(g.fix || {}),
        [sl]: {
          id: gid,
          lv: Math.max(
            0,
            Math.min(GEAR_MAX, Math.round(Number(val('ag-' + sl + 'lv')) || 0)),
          ),
        },
      }
  }
  const tId = val('ag-title')
  if (tId && TITLES.some((t) => t.id === tId))
    g.fix = { ...(g.fix || {}), title: tId }
  const awkRaw = val('ag-awk')
  if (awkRaw !== '' && Number(awkRaw) >= 0 && Number(awkRaw) <= AWAKEN_MAX)
    g.fix = { ...(g.fix || {}), awaken: Math.round(Number(awkRaw)) }
  const sd = (id) =>
      Math.max(-99, Math.min(99, Math.round(Number(val(id)) || 0))),
    stats = {}
  for (const k in STATS) {
    const d = sd('ag-st-' + k)
    if (d) stats[k] = d
  }
  const pts = sd('ag-st-pts')
  if (Object.keys(stats).length || pts) {
    g.fix = { ...(g.fix || {}) }
    if (Object.keys(stats).length) g.fix.stats = stats
    if (pts) g.fix.points = pts
  }
  if (
    !g.gold &&
    !g.potions &&
    !g.mana &&
    !Object.keys(g.mats).length &&
    !g.crops &&
    !Object.keys(g.items).length &&
    !(g.eggs && Object.keys(g.eggs).length) &&
    !g.pet &&
    !g.fix
  ) {
    A.err = '보낼 것을 하나 이상 골라 주세요.'
    render()
    return
  }
  const who =
    to === online.uid
      ? me.name
      : (opponents().find((o) => o.id === to) || {}).name || to
  A.busy = true
  render()
  try {
    await online.db.collection('gifts').add(g)
    A.v = {}
    A.ok = `${who}에게 보냈어요: ${giftSummary(g).replace(/<[^>]+>/g, '')}`
  } catch (e) {
    console.warn(e)
    A.err =
      e && e.code === 'permission-denied'
        ? '보낼 권한이 없어요. Firestore 규칙을 새 버전으로 바꿨는지 확인해 주세요.'
        : '선물을 보내지 못했어요. 잠시 뒤에 다시 해 주세요.'
  }
  A.busy = false
  render()
}
document.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-rbackfill]')) backfillRoster(true)
})
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-agift]')
  if (b && !b.disabled && b.dataset.agift === 'send') sendAdminGift()
})
document.addEventListener(
  'toggle',
  (ev) => {
    if (ev.target.classList && ev.target.classList.contains('agift'))
      adminGift.open = ev.target.open
  },
  true,
)
function readNoticeForm() {
  const d = notice.draft
  if (!d) return
  const t = $('#n-title'),
    b = $('#n-body'),
    pn = $('#n-pin')
  if (t) d.title = t.value
  if (b) d.body = b.value
  if (pn) d.pinned = pn.checked
}
async function postNotice() {
  readNoticeForm()
  const d = notice.draft
  if (!d.title.trim()) {
    d.err = '제목을 적어 주세요.'
    render()
    return
  }
  if (!d.body.trim()) {
    d.err = '내용을 적어 주세요.'
    render()
    return
  }
  const data = {
    title: d.title.trim().slice(0, 40),
    body: d.body.trim().slice(0, 1000),
    type: d.type,
    pinned: !!d.pinned,
    by: online.uid,
  }
  try {
    if (notice.editId)
      await online.db
        .doc(`notices/${notice.editId}`)
        .update({ ...data, editedAt: Date.now() })
    else await online.db.collection('notices').add({ ...data, at: Date.now() })
    notice.draft = null
    notice.editId = null
    render()
    toast('공지를 올렸어요.')
  } catch (e) {
    d.err =
      e && e.code === 'permission-denied'
        ? '공지를 올릴 권한이 없어요. Firestore 규칙과 admins 문서를 확인해 주세요.'
        : '공지를 올리지 못했어요.'
    render()
  }
}
function noticeClick(d) {
  if (d.notice === 'open') {
    tab = 'notice'
    render()
    window.scrollTo(0, 0)
    return true
  }
  if (d.noticeHide) {
    const r = noticeRead()
    noticeMark({ hide: [...(r.hide || []), d.noticeHide].slice(-50) })
    render()
    return true
  }
  if (!notice.admin) return false
  if (d.notice === 'new') {
    notice.draft = { title: '', body: '', type: 'info', pinned: false, err: '' }
    notice.editId = null
    render()
    return true
  }
  if (d.notice === 'cancel') {
    notice.draft = null
    notice.editId = null
    render()
    return true
  }
  if (d.notice === 'post') {
    postNotice()
    return true
  }
  if (d.notice === 'keep') {
    notice.delAsk = null
    render()
    return true
  }
  if (d.ntype) {
    readNoticeForm()
    notice.draft.type = d.ntype
    render()
    return true
  }
  if (d.noticeEdit) {
    const n = notice.list.find((x) => x.id === d.noticeEdit)
    if (!n) return true
    notice.draft = {
      title: n.title || '',
      body: n.body || '',
      type: n.type || 'info',
      pinned: !!n.pinned,
      err: '',
    }
    notice.editId = n.id
    render()
    window.scrollTo(0, 0)
    return true
  }
  if (d.noticeAsk) {
    notice.delAsk = d.noticeAsk
    render()
    return true
  }
  if (d.noticeDel) {
    online.db
      .doc(`notices/${d.noticeDel}`)
      .delete()
      .then(() => {
        notice.delAsk = null
        toast('공지를 지웠어요.')
      })
      .catch(() => toast('지우지 못했어요.'))
    return true
  }
  return false
}
