/* ============ 학생 프로필 보기 ============ */
let profileId = null,
  pBioOpen = false
function profileData(id) {
  if (!id) return null
  if (me && (id === online.uid || id === 'me'))
    return {
      self: true,
      id: online.uid,
      raw: me,
      st: { ...me, id: online.uid },
    }
  const st = opponents().find((o) => o.id === id)
  if (!st) {
    needStudent(id)
    return null
  }
  const sum = (online.roster || []).find((r) => r.id === id) || {}
  loadFull(id)
  const full = fullCache[id] && fullCache[id].data
  const raw = full ? { ...full, bond: sum.bond || bondMap(full) } : sum
  // 칭호·관계·소개·활동은 명부(가끔만 갱신)가 아니라 방금 읽은 학생 문서 것으로
  const st2 = full
    ? {
        ...st,
        title: typeof full.title === 'string' ? full.title : null,
        relations: Array.isArray(full.relations)
          ? full.relations.slice(0, REL_MAX)
          : [],
        bio: typeof full.bio === 'string' ? full.bio : st.bio,
        task: full.task && full.task.id ? full.task : null,
      }
    : st
  return { self: false, id, raw, st: st2, loading: !full }
}
function profileHtml(P) {
  const { st, raw, self } = P,
    h = HOUSES[st.house] || HOUSES.pyra,
    c = clsOf(st)
  const num = (v) => Math.max(0, Math.round(Number(v) || 0))
  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : null
  const bg = bgOf(raw.profile && raw.profile.background),
    tr = TRAITS[fixTrait(st.trait)]
  const pet = self ? activePet() : st.pet
  const wid =
      typeof raw.equip === 'string' && WEAPONS[raw.equip] ? raw.equip : null,
    wlv = wid && raw.weapons && raw.weapons[wid] ? num(raw.weapons[wid].lv) : 0
  const gearRow = (sl) => {
    const id = raw.gearEq && raw.gearEq[sl],
      G = id && GEAR[sl] && GEAR[sl][id]
    if (!G) return ''
    const lv =
      raw.gear && raw.gear[sl] && raw.gear[sl][id]
        ? num(raw.gear[sl][id].lv)
        : 0
    return `<div><span class="muted">${SLOT_NAME[sl]}</span> · ${esc(gearLabel(sl, id, lv))}</div>`
  }
  const robeHtml = gearRow('robe'),
    accHtml = gearRow('acc')
  const counts = raw.counts && typeof raw.counts === 'object' ? raw.counts : {}
  const nTitles = Array.isArray(raw.titles)
    ? raw.titles.filter((t) => titleById(t)).length
    : 0
  const on = self || online.peers.has(st.id),
    doing = self ? '' : doingText(st)
  const days = raw.enrolledAt ? schoolDay(raw.enrolledAt) : 0
  const fr = !self && relOf(st.id),
    friend = fr && fr.status === 'accepted'
  const together = !self && me && me.duoWith ? num(me.duoWith[st.id]) : 0
  const bio = self ? me.bio : st.bio,
    rels = self ? me.relations || [] : st.relations || []
  const recs = [
    ['전투 승리', counts.win],
    ['레이드 토벌', counts.raidClear],
    ['인연의 미궁 돌파', counts.duoWin],
    ['얻은 칭호', nTitles],
  ].filter((x) => num(x[1]) > 0)
  return `<div class="pcard panel stack" role="dialog" aria-modal="true" aria-label="${esc(st.name)}의 프로필">
    <button class="pclose" data-pclose="1" aria-label="닫기">✕</button>
    <div class="row" style="gap:16px;align-items:center;flex-wrap:nowrap;min-width:0">
      ${(() => {
        const big = safePhoto((self ? me.photo : raw.photo) || st.photo),
          av = avatar({ ...st, photo: big }, 84)
        return big
          ? `<button type="button" class="avzoom" data-photo-zoom="${self ? 'me' : esc(st.id)}" aria-label="${esc(st.name)}의 사진 크게 보기" title="크게 보기">${av}</button>`
          : av
      })()}
      <div style="min-width:0">
        <div class="label"><span class="sigil" style="--hc:${h.color}"></span>${h.name} · ${h.en}</div>
        ${st.title && titleById(st.title) ? `<div class="worn">「${titleLabel(st.title, st.house)}」</div>` : ''}
        <h2 style="font-size:24px;margin:2px 0 0;word-break:break-all">${esc(st.name)}${self ? ' <span class="chip">나</span>' : ''}</h2>
        <div class="lvl" style="margin-top:2px">${c}클래스 · LV ${num(st.level) || 1}</div>
        ${bg ? `<div class="muted" style="font-size:13px">${bg.name} 출신${days ? ` · 입학 ${days}일차` : ''}</div>` : days ? `<div class="muted" style="font-size:13px">입학 ${days}일차</div>` : ''}
      </div>
    </div>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
      ${friend ? `<span class="chip" style="margin:0">친구</span>` : ''}
      ${(() => {
        const cl = self ? me.club : st.club
        return cl && cl.name
          ? `<span class="chip clubchip" style="margin:0">${esc(cl.emblem || '⚔️')} ${esc(cl.name)}</span>`
          : ''
      })()}
      ${!self && bondPts(st.id) ? bondChip(st.id) : ''}
      ${together ? `<span class="chip" style="margin:0">함께 돌파 ${together}번</span>` : ''}
      ${typeof ballProfileChip === 'function' ? ballProfileChip(self ? online.uid : st.id) : ''}
    </div>
    ${doing ? `<div class="muted" style="font-size:13px">${doing}</div>` : ''}
    ${tr ? `<div class="notice" style="color:var(--vellum)"><b style="color:var(--brass);font-weight:600">${traitLabel(fixTrait(st.trait))}</b>${awkOf(raw) ? ` <span class="awkstar">${'★'.repeat(awkOf(raw))}</span> <span class="muted" style="font-size:12px">${AWAKEN_NAMES[awkOf(raw)]}</span>` : ''} <span class="muted">· ${traitDesc(fixTrait(st.trait), awkOf(raw))}</span></div>` : ''}
     ${
       pet || wid || robeHtml || accHtml
         ? `<div class="stack" style="gap:2px;font-size:13.5px">
      ${pet && PET_SP[pet.sp] ? `<div><span class="muted">사역마</span> · ${PET_SP[pet.sp].icon} <b>${esc(String(pet.name).slice(0, 12))}</b> <span class="muted">(${PET_SP[pet.sp].name} LV ${num(pet.lv) || 1})</span></div>` : ''}
      ${wid ? `<div><span class="muted">무기</span> · ${esc(weaponLabel(wid, wlv))}</div>` : ''}${robeHtml}${accHtml}</div>`
         : ''
     }
    ${!stats && P.loading ? `<p class="muted" style="margin:0;font-size:13px">자세한 정보를 불러오는 중…</p>` : ''}
    ${
      stats
        ? `<div class="stack" style="gap:6px"><span class="label">능력치</span>
      <div class="stats">${Object.keys(STATS)
        .map(
          (k) =>
            `<span>${STATS[k]}</span><div class="bar"><i style="width:${Math.min(100, (num(stats[k]) / 500) * 100)}%"></i></div><span class="num">${num(stats[k])}</span>`,
        )
        .join('')}</div>
      <div class="muted" style="font-size:12.5px">최대 체력 ${Math.round(maxHP(stats) * clsHp(clsOf(self ? me : st)))} · 최대 마나 ${maxMP(self ? me.level : num(st.level) || 1, clsOf(self ? me : st))} <span style="font-size:11.5px">(무기·장비 제외)</span></div></div>`
        : ''
    }
    ${recs.length ? `<div class="stack" style="gap:4px"><span class="label">기록</span><div class="row" style="gap:6px;flex-wrap:wrap">${recs.map(([k, v]) => `<span class="tag" style="font-size:12.5px">${k} <b class="num">${num(v).toLocaleString()}</b></span>`).join('')}</div></div>` : ''}
    <div class="stack" style="gap:4px"><span class="label">캐릭터 설정</span>
      ${
        bio
          ? (() => {
              const long = bio.length > 320 || bio.split('\n').length > 8
              return `<div class="biotext${long && !pBioOpen ? ' clamp' : ''}">${esc(bio)}</div>${long ? `<div><button class="linkbtn" data-pbio="1" style="font-size:12.5px">${pBioOpen ? '접기 ▲' : `전체 보기 ▼ <span class="muted">(${bio.length.toLocaleString()}자)</span>`}</button></div>` : ''}`
            })()
          : `<p class="muted" style="margin:0;font-size:13px">아직 적은 설정이 없어요.</p>`
      }</div>
    ${(() => {
      const m = bondMap(self ? me : raw),
        top = Object.keys(m)
          .filter((k) => bondLvOf(m[k]) >= 2)
          .sort((x, y) => m[y] - m[x])
          .slice(0, 3)
      return top.length
        ? `<div class="stack" style="gap:4px"><span class="label">인연이 깊은 친구</span><div class="row" style="gap:6px;flex-wrap:wrap">${top
            .map((k) => {
              const o =
                k === online.uid
                  ? { ...me, id: online.uid }
                  : opponents().find((x) => x.id === k)
              const lv = bondLvOf(m[k])
              return `<span class="tag plink" style="font-size:12.5px"${pAttr(k)}>🔗 ${esc(o ? o.name : '떠난 학생')} · Lv ${lv} ${bondName(lv)}</span>`
            })
            .join('')}</div></div>`
        : ''
    })()}
    ${rels.length ? `<div class="stack" style="gap:4px"><span class="label">관계 · ${rels.length}</span><div class="rels">${rels.map((r) => relCard(r, false, st.id)).join('')}</div></div>` : ''}
    ${
      notice.admin && st.id
        ? `<div class="adminuid"><span class="label" style="color:var(--brass)">운영자 · 계정 UID</span>
      <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><code class="uidcode" style="user-select:all">${esc(st.id)}</code>
        <button class="btn mini" data-uid-copy="${esc(st.id)}">복사</button>${self ? '' : `<button class="btn mini" data-uid-gift="${esc(st.id)}">운영자 선물 보내기</button>`}</div>
      ${
        self
          ? ''
          : delAsk === st.id
            ? `<div class="delbox"><b style="color:var(--hp)">${esc(st.name)} 학생을 정말 삭제할까요?</b>
          <div class="muted" style="font-size:12.5px">학생 정보, 명부, 친구 관계, 주고받은 선물, 장터 물건, 인연의 미궁, 이번·지난주 레이드와 축제 기록이 모두 지워져요. <b style="color:var(--vellum)">되돌릴 수 없어요.</b> 로그인 계정은 Firebase 콘솔의 Authentication에서 따로 지워 주세요.</div>
          <div class="row" style="gap:6px;justify-content:flex-end"><button class="btn mini" data-del-cancel="1" ${delBusy ? 'disabled' : ''}>취소</button><button class="btn mini danger" data-del-go="${esc(st.id)}" ${delBusy ? 'disabled' : ''}>${delBusy ? '지우는 중…' : '삭제하기'}</button></div></div>`
            : `<div class="row" style="justify-content:flex-end"><button class="linkbtn" data-del-ask="${esc(st.id)}" style="font-size:12px;color:var(--hp)">이 학생 삭제…</button></div>`
      }</div>`
        : ''
    }
    ${
      self
        ? `<div class="row" style="justify-content:flex-end"><button class="btn mini" data-pgo="room">개인실로 가기</button></div>`
        : `<div class="row" style="gap:6px;justify-content:flex-end;flex-wrap:wrap">
        ${relButton(st.id)}
        <button class="btn mini" data-dorm-visit="${esc(st.id)}">🏠 방 구경</button>
        <button class="btn mini" data-chat-dm="${esc(st.id)}">대화</button>
        ${friend ? `<button class="btn mini" data-gift-to="${esc(st.id)}">선물</button><button class="btn mini" data-duo="invite" data-id="${esc(st.id)}">인연의 미궁 초대</button>` : ''}
      </div>`
    }
  </div>`
}
// 프로필 사진 크게 보기 (사진 위를 누르거나 Esc로 닫기)
function openPhotoZoom(who) {
  let src = '',
    name = ''
  if (who === 'me') {
    src = safePhoto(me.photo)
    name = me.name
  } else {
    const P = profileId === who ? profileData(who) : null,
      raw = P && P.raw ? P.raw : null,
      st = personOf(who)
    src = safePhoto((raw && raw.photo) || st.photo)
    name = st.name
  }
  if (!src) return
  closePhotoZoom()
  const box = document.createElement('div')
  box.id = 'photozoom'
  box.className = 'photozoom'
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-label', `${name}의 사진`)
  box.innerHTML = `<figure><img src="${src}" alt="${esc(name)}의 사진"><figcaption>${esc(name)}</figcaption></figure><button type="button" class="pzclose" aria-label="닫기">✕</button>`
  box.addEventListener('click', (ev) => {
    ev.stopPropagation()
    closePhotoZoom()
  })
  document.body.appendChild(box)
  document.body.classList.add('pmodal-open')
}
function closePhotoZoom() {
  const b = document.getElementById('photozoom')
  if (b) b.remove()
  if (!document.getElementById('pmodal'))
    document.body.classList.remove('pmodal-open')
}
document.addEventListener(
  'click',
  (ev) => {
    const z = ev.target.closest('[data-photo-zoom]')
    if (z) {
      ev.preventDefault()
      ev.stopPropagation()
      openPhotoZoom(z.dataset.photoZoom)
    }
  },
  true,
)
function renderProfile() {
  let box = document.getElementById('pmodal')
  const P = profileId && me ? profileData(profileId) : null
  // 명부를 받아 오지 않은 학생이면 한 명만 읽어 온 뒤 다시 연다
  if (
    !P &&
    profileId &&
    me &&
    typeof rosterPending !== 'undefined' &&
    rosterPending.has(profileId)
  ) {
    const id = profileId
    setTimeout(() => {
      if (profileId === id) renderProfile()
    }, 400)
    return
  }
  if (!P) {
    if (box) box.remove()
    profileId = null
    document.body.classList.remove('pmodal-open')
    return
  }
  if (!box) {
    box = document.createElement('div')
    box.id = 'pmodal'
    box.className = 'pmodal'
    document.body.appendChild(box)
  }
  const sc = box.querySelector('.pcard')
    ? box.querySelector('.pcard').scrollTop
    : 0
  box.innerHTML = profileHtml(P)
  const card = box.querySelector('.pcard')
  if (card) card.scrollTop = sc
  document.body.classList.add('pmodal-open')
}
const _renderNoProfile = render
render = function () {
  const r = _renderNoProfile.apply(this, arguments)
  if (profileId || document.getElementById('pmodal')) renderProfile()
  return r
}
/* ---- 운영자: 학생 삭제 ---- */
let delAsk = null,
  delBusy = false
async function adminDeleteStudent(uid) {
  if (
    !notice.admin ||
    !online.db ||
    !uid ||
    uid === online.uid ||
    ADMIN_UIDS.includes(uid) ||
    delBusy
  )
    return
  delBusy = true
  renderProfile()
  const db = online.db,
    name = (opponents().find((o) => o.id === uid) || {}).name || uid
  let n = 0
  const fails = []
  const del = async (ref) => {
    try {
      await ref.delete()
      n++
    } catch (e) {
      fails.push((e && e.code) || '오류')
    }
  }
  const each = async (c, f, op) => {
    try {
      const qs = await db.collection(c).where(f, op, uid).get()
      for (const d of qs.docs) await del(d.ref || db.collection(c).doc(d.id))
    } catch (e) {
      fails.push((e && e.code) || '오류')
    }
  }
  await each('friends', 'users', 'array-contains')
  await each('gifts', 'to', '==')
  await each('gifts', 'from', '==')
  await each('market', 'seller', '==')
  await each('duos', 'users', 'array-contains')
  await each('posts', 'by', '==')
  await del(db.doc(`towers/${seasonId(Date.now())}/r/${uid}`))
  await del(db.doc(`fishing/${seasonId(Date.now())}/r/${uid}`))
  for (const rid of [raidIdFor(), raidIdFor(weekStart(Date.now()) - 1000)])
    await del(db.doc(`raids/${rid}/hits/${uid}`))
  for (const fid of [
    festIdFor(),
    festPrevId(),
    'LONGNIGHT-2026',
    'ESCAPE-2026',
  ])
    await del(db.doc(`festivals/${fid}/c/${uid}`))
  // 같은 계정으로 다시 만들지 못하게 표시를 남긴다 (Firestore의 removed 문서를 지우면 다시 허용)
  try {
    await db.doc('removed/' + uid).set({ at: Date.now(), by: online.uid, name })
  } catch (e) {
    fails.push((e && e.code) || '오류')
  }
  await del(db.doc('roster/' + uid))
  await del(db.doc('students/' + uid))
  delBusy = false
  delAsk = null
  delete rosterExtra[uid]
  rosterGone.add(uid)
  delete fullCache[uid]
  online.roster = (online.roster || []).filter((r) => r.id !== uid)
  pushLog(`운영자: ${name} 학생 삭제`)
  const uniq = [...new Set(fails)].filter((c) => c !== 'not-found')
  closeProfile()
  render()
  toast(
    uniq.length
      ? `${name} 학생을 지웠지만 일부는 지우지 못했어요. (${uniq.join(', ')} · Firestore 규칙을 새 버전으로 게시했는지 확인해 주세요)`
      : `${name} 학생을 삭제했어요. 로그인 계정은 콘솔의 Authentication에서 지워 주세요.`,
  )
}
function copyText(t, msg) {
  const ok = () => toast(msg || '복사했어요.')
  const fb = () => {
    const ta = document.createElement('textarea')
    ta.value = t
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      ok()
    } catch (e) {
      toast('복사하지 못했어요. 길게 눌러 직접 복사해 주세요.')
    }
    ta.remove()
  }
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(t).then(ok).catch(fb)
  else fb()
}
function openProfile(id) {
  if (profileId !== id) pBioOpen = false
  if (id && id !== online.uid && fullCache[id] && !fullCache[id].loading)
    fullCache[id].at = 0
  /* 열 때마다 새로 읽기 */ profileId = id
  if (tutOn() && !me.tut.v.profile && id !== online.uid) {
    me.tut.v.profile = true
    checkTut()
    save()
    renderMeta()
    renderTabs()
  }
  renderProfile()
  const b = document.querySelector('#pmodal .pclose')
  if (b) b.focus()
}
function closeProfile() {
  profileId = null
  delAsk = null
  pBioOpen = false
  renderProfile()
}
document.addEventListener('click', (ev) => {
  const box = ev.target.closest('#pmodal')
  if (box) {
    if (ev.target === box || ev.target.closest('[data-pclose]')) {
      closeProfile()
      return
    }
    if (ev.target.closest('[data-pbio]')) {
      pBioOpen = !pBioOpen
      renderProfile()
      return
    }
    const pg = ev.target.closest('[data-pgo]')
    if (pg) {
      closeProfile()
      tab = pg.dataset.pgo
      render()
      window.scrollTo(0, 0)
      return
    }
    const uc = ev.target.closest('[data-uid-copy]')
    if (uc) {
      copyText(uc.dataset.uidCopy, 'UID를 복사했어요.')
      return
    }
    const da = ev.target.closest('[data-del-ask]')
    if (da && notice.admin) {
      delAsk = da.dataset.delAsk
      renderProfile()
      return
    }
    if (ev.target.closest('[data-del-cancel]')) {
      delAsk = null
      renderProfile()
      return
    }
    const dg = ev.target.closest('[data-del-go]')
    if (dg && notice.admin && delAsk === dg.dataset.delGo) {
      adminDeleteStudent(dg.dataset.delGo)
      return
    }
    const ug = ev.target.closest('[data-uid-gift]')
    if (ug && notice.admin) {
      adminGift.v = { 'ag-to': ug.dataset.uidGift }
      adminGift.open = true
      adminGift.err = ''
      adminGift.ok = ''
      closeProfile()
      tab = 'notice'
      render()
      setTimeout(() => {
        const el = document.querySelector('.agift')
        if (el) {
          el.open = true
          if (el.scrollIntoView)
            el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        }
        agWho()
      }, 60)
      return
    }
    const b = ev.target.closest('button')
    if (b && !b.disabled) {
      if (b.dataset.chatDm || b.dataset.giftTo || b.dataset.duo)
        setTimeout(closeProfile, 0) // 다른 화면으로 넘어가는 버튼
      else setTimeout(renderProfile, 50) // 친구 신청 같은 버튼은 결과를 반영해 다시 그린다
    }
    return
  }
  const t = ev.target.closest('[data-profile]')
  if (t && me && !ev.target.closest('button, a, input, textarea, select')) {
    ev.preventDefault()
    openProfile(t.dataset.profile)
  }
})
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && document.getElementById('photozoom')) {
    closePhotoZoom()
    return
  }
  if (profileId && ev.key === 'Escape') {
    closeProfile()
    return
  }
  const t = ev.target.closest && ev.target.closest('[data-profile]')
  if (t && (ev.key === 'Enter' || ev.key === ' ') && me) {
    ev.preventDefault()
    openProfile(t.dataset.profile)
  }
})
