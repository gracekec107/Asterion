const TAB_GROUPS = [
  {
    id: 'me',
    label: '나',
    icon: '✦',
    tabs: [
      ['room', '개인실'],
      ['pet', '사역마'],
      ['quest', '과제'],
      ['bag', '가방'],
      ['dex', '도감'],
    ],
  },
  {
    id: 'campus',
    label: '학원',
    icon: '◆',
    tabs: [
      ['day', '학원 지도'],
      ['lecture', '수업'],
      ['garden', '정원·부엌'],
      ['shop', '매점'],
      ['craft', '공방'],
    ],
  },
  {
    id: 'challenge',
    label: '도전',
    icon: '✧',
    tabs: [
      ['raid', '레이드'],
      ['duo', '인연의 미궁'],
      ['tower', '성좌의 탑'],
      ['lab', '금지된 실험실'],
      ['ward', '결계 퍼즐'],
      ['race', '비행 경주'],
      ['contest', '탑 대항전'],
    ],
  },
  {
    id: 'event',
    label: '이벤트',
    icon: '✺',
    tabs: [
      ['xmas', '🎄 성야제'],
      ['escape', '📚 봉인된 서고'],
      ['ball', '❄️ 별빛 무도회'],
      ['fest', '🌠 별똥별 축제'],
    ],
  },
  {
    id: 'people',
    label: '사람들',
    icon: '❖',
    tabs: [
      ['friends', '친구'],
      ['club', '전투클럽'],
      ['chat', '채팅'],
      ['board', '게시판'],
      ['roster', '학생 명부'],
    ],
  },
]
function tabShown(id) {
  if (id === 'xmas')
    return typeof xmVisible === 'function' && !!me && xmVisible()
  if (id === 'ball')
    return typeof ballVisible === 'function' && !!me && ballVisible()
  if (id === 'escape') return typeof escVisible === 'function' && escVisible()
  return true
}
const lastTabOf = {}
function groupOf(t) {
  return (
    TAB_GROUPS.find((g) => g.tabs.some(([id]) => id === t)) || TAB_GROUPS[0]
  )
}
function badgeOf(id) {
  if (!me) return 0
  if (id === 'friends') return incoming().length + giftState.inbox.length
  if (id === 'dex') return dexPending()
  if (id === 'quest') return claimable()
  if (id === 'contest') return pendingReward() ? 1 : 0
  if (id === 'raid') return raidClaimable().length
  if (id === 'duo') return duo ? duoIncoming().length : 0
  if (id === 'xmas') return typeof xmBadge === 'function' ? xmBadge() : 0
  if (id === 'escape') return typeof escx !== 'undefined' ? escBadge() : 0
  if (id === 'ward') return typeof wardBadge === 'function' ? wardBadge() : 0
  if (id === 'ball') return typeof ballBadge === 'function' ? ballBadge() : 0
  if (id === 'fest')
    return typeof fest !== 'undefined' ? festClaimables().length : 0
  if (id === 'club')
    return typeof club !== 'undefined' &&
      club.mine &&
      club.mine.leader === online.uid
      ? Object.keys(club.mine.reqs || {}).length
      : 0
  if (id === 'race') return typeof rc !== 'undefined' ? raceBadge() : 0
  if (id === 'pet')
    return (
      (me.egg && me.egg.prog >= me.egg.need ? 1 : 0) +
      (me.pets || []).filter((p) => tripDone(p)).length
    )
  if (id === 'chat') return online.uid ? chatUnreadCount() : 0
  if (id === 'garden') return typeof farmReady === 'function' ? farmReady() : 0
  if (id === 'lecture') return me.lec || lecDreamBlock() ? 0 : 1
  return 0
}
function renderTabs() {
  const cur = groupOf(tab),
    lock = !me || battle || pendingEvent
  if (cur.tabs.some(([id]) => id === tab)) lastTabOf[cur.id] = tab
  const badge = (n, bang) =>
    n ? `<span class="badge num">${bang ? '!' : n}</span>` : ''
  $('#tabs').innerHTML = `
    <div class="tgroups" role="tablist" aria-label="메뉴 묶음">${TAB_GROUPS.map(
      (g) => {
        const n = g.tabs
            .filter(([id]) => tabShown(id))
            .reduce((a, [id]) => a + badgeOf(id), 0),
          on = g.id === cur.id
        return `<button class="tgroup" role="tab" aria-selected="${on}" data-group="${g.id}" ${lock && !on ? 'disabled' : ''}><span class="gicon" aria-hidden="true">${g.icon}</span>${g.label}${n && !on ? `<span class="gdot" aria-label="새 소식"></span>` : ''}</button>`
      },
    ).join('')}</div>
    <div class="tsub" role="tablist">${cur.tabs
      .filter(([id]) => tabShown(id))
      .map(
        ([id, label]) =>
          `<button class="tab" role="tab" aria-selected="${tab === id}" data-tab="${id}" ${lock && id !== tab ? 'disabled' : ''}>${label}${badge(badgeOf(id), id === 'contest' || id === 'lecture')}</button>`,
      )
      .join('')}</div>`
}
// 한글을 조합하는 중에는 화면을 다시 그리지 않고, 조합이 끝난 뒤에 그린다 (글자가 ㅍㅓㄹ처럼 쪼개지지 않도록)
let imeComposing = false,
  imeRenderLater = false
document.addEventListener('compositionstart', () => {
  imeComposing = true
})
document.addEventListener('compositionend', () => {
  imeComposing = false
  if (imeRenderLater) {
    imeRenderLater = false
    setTimeout(render, 0)
  }
})
function render() {
  try {
    if (online.db) raidHitsWatch(raidHitsWanted())
  } catch (e) {}
  // 명부는 명부·대항전 탭에서만 받아 온다. 명부 탭은 다른 탭에서 들어올 때마다 새로 받고(같은 탭 안에서 화면만 다시 그릴 때는 그대로),
  // 대항전 탭은 3분 안에 받아 둔 명부가 있으면 그대로 쓴다.
  if (typeof rosterLoad === 'function') {
    if (tab === 'roster' && render._lastTab !== 'roster') rosterLoad(true)
    else if (tab === 'contest') rosterLoad()
  }
  render._lastTab = tab
  renderMeta()
  renderTabs()
  const v = $('#view')
  if (imeComposing && v && v.contains(document.activeElement)) {
    imeRenderLater = true
    return
  }
  if (!FB_ON) {
    v.innerHTML = `<section class="panel stack" style="max-width:520px;margin:12px auto 0">
      <div class="label">학원 서버 연결 필요</div><h2 class="ctitle">아직 학원 문이 닫혀 있어요</h2>
      <p class="muted" style="margin:0">이 게임은 모두가 함께 하는 온라인 게임이에요. 파일 위쪽의 <code>FIREBASE_CONFIG</code>에 Firebase 설정값을 넣으면 로그인 화면이 열려요.</p></section>`
    return
  }
  if (!authReady) {
    v.innerHTML = `<p class="muted" style="text-align:center;margin-top:40px">${esc(loadMsg || '학원 문을 여는 중…')}</p>`
    return
  }
  if (!authUser) {
    v.innerHTML = loginView()
    return
  }
  if (!me && online.removed) {
    v.innerHTML = `<section class="panel stack" style="max-width:520px;margin:12px auto 0;text-align:center">
      <div class="label">학원 서버</div><h2 class="ctitle" style="margin:0">정리된 계정이에요</h2>
      <p class="muted" style="margin:0">이 계정의 학생 정보는 운영자가 정리했어요. 다시 입학하려면 운영자에게 문의해 주세요.</p>
      <div><button class="btn" data-logout="1">로그아웃</button></div></section>`
    return
  }
  if (!me) {
    v.innerHTML = createView()
    return
  }
  if (online.uid) {
    watchChannels()
    if (typeof escCfgWatch === 'function') escCfgWatch()
  }
  if (!battle && !pendingEvent && online.uid && duo && duo.list.length) {
    const da = duoActive()
    if (da) {
      enterDuo(da)
      return
    }
  }
  if (
    !battle &&
    !pendingEvent &&
    online.uid &&
    typeof rp !== 'undefined' &&
    rp.mine.length
  ) {
    const ra = rpActiveDoc()
    if (ra) {
      rpEnter(ra)
      return
    }
  }
  if (battle) {
    v.innerHTML = battleView()
    scrollLog()
    persistLocal()
    return
  }
  const act = document.activeElement,
    keepId =
      act && act.id && v.contains(act) && /^(INPUT|TEXTAREA)$/.test(act.tagName)
        ? act.id
        : null
  const oldBox = tab === 'chat' ? document.getElementById('chat-msgs') : null,
    oldTop = oldBox ? oldBox.scrollTop : null,
    oldWinY = tab === 'chat' && oldBox ? window.scrollY : null
  const sel =
    keepId && 'selectionStart' in act
      ? [act.selectionStart, act.selectionEnd]
      : null
  tutVisit(tab)
  if (tab !== 'shop' && typeof market !== 'undefined') watchMarket(false)
  if (tab !== 'notice' && typeof inv !== 'undefined' && inv.unsub)
    invWatch(false)
  if (tab !== 'raid' && typeof rp !== 'undefined' && rp.lobUnsub)
    rpLobbyWatch(false)
  if (tab !== 'club' && typeof rp !== 'undefined' && rp.cxUnsub)
    cxLobbyWatch(false)
  if (tab !== 'tower' && typeof tw !== 'undefined' && tw.unsub)
    towerWatch(false)
  if (tab !== 'race' && typeof rc !== 'undefined' && rc.unsub && !rc.run)
    raceWatch(false)
  if (tab !== 'lab' && typeof lab !== 'undefined' && lab.unsub) labWatch(false)
  if (
    (tab !== 'day' || mapSel !== 'lake') &&
    typeof fishT !== 'undefined' &&
    fishT.unsub
  )
    fishWatch(false)
  if (tab !== 'ball' && typeof ball !== 'undefined' && ball.watching)
    ballWatch(false)
  if (tab !== 'escape' && typeof escx !== 'undefined' && escx.unsub)
    escWatch(false)
  if (tab !== 'xmas' && typeof xm !== 'undefined' && xm.unsub) xmWatch(false)
  if (
    tab !== 'board' &&
    typeof board !== 'undefined' &&
    (board.unsub || board.postUnsub)
  )
    boardStop()
  v.innerHTML =
    (tab === 'notice' || tab === 'duo' ? '' : duoBanner()) +
    (tab === 'notice' ? '' : noticeBanner()) +
    (typeof ballEnvBanner === 'function' ? ballEnvBanner() : '') +
    (typeof xmEnvBanner === 'function' ? xmEnvBanner() : '') +
    (tab === 'chat' || tab === 'notice' ? '' : tutBar()) +
    {
      notice: noticeView,
      pet: petView,
      room: roomView,
      quest: questView,
      bag: bagView,
      dex: dexView,
      day: dayView,
      lecture: lectureView,
      contest: contestView,
      raid: raidView,
      duo: duoView,
      fest: festView,
      ball: ballView,
      escape: escView,
      xmas: xmView,
      race: raceView,
      lab: labView,
      ward: wardView,
      club: clubView,
      tower: towerView,
      garden: farmView,
      shop: shopView,
      craft: craftView,
      friends: friendsView,
      chat: chatView,
      board: boardView,
      roster: rosterView,
    }[tab]()
  if (typeof xmLostPaint === 'function') xmLostPaint(v)
  persistLocal()
  if (tab === 'notice') renderMeta()
  if (tab === 'chat') {
    const box = document.getElementById('chat-msgs')
    if (box) {
      if (chat.stick) chatStickBottom(box)
      else if (oldTop !== null) box.scrollTop = oldTop
    }
    if (oldWinY !== null && Math.abs(window.scrollY - oldWinY) > 2)
      window.scrollTo(0, oldWinY) // 다시 그려도 페이지 전체가 위로 튀지 않게
    renderNewPill()
    const inp = document.getElementById('chat-input')
    if (inp) autoGrow(inp)
  }
  if (keepId) {
    const el = document.getElementById(keepId)
    if (el && el !== document.activeElement) {
      el.focus()
      if (sel)
        try {
          el.setSelectionRange(sel[0], sel[1])
        } catch (e) {}
    }
  }
}
