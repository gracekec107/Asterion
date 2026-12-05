# 아스테리온 마법학원

한 파일이던 게임을 내용별로 나눈 버전이에요. **코드 내용과 실행 순서는 나누기 전과 똑같아요.**

## 폴더
- `index.html` — 화면 틀. 아래 파일들을 **정해진 순서대로** 불러와요 (순서를 바꾸면 안 돼요)
- `js/config.js` — 자주 바꾸는 설정: Firebase 연결 정보, 게임 버전(`GAME_VERSION`), 입학 추천 코드 켜기/끄기(`INVITE_ON`)
- `version.json` — 지금 게임 버전 한 줄. 학생 화면의 「새 버전이 나왔어요」 알림이 이 파일을 봐요
- `firestore.rules` — Firebase 콘솔에 게시하는 보안 규칙 (참고용 사본)

### `css/` — 디자인
- `first-paint.css`
- `late.css`
- `style.css`

### `js/data/` — 탑·주문·몬스터 같은 기본 데이터
- `game-data.js`

### `js/core/` — 저장·로그인·화면 그리기·탭·공지·업데이트 확인 같은 뼈대
- `actions.js`
- `alerts.js`
- `boot.js`
- `enrollment.js`
- `firebase-online.js`
- `invite-codes.js`
- `notices.js`
- `realtime.js`
- `render.js`
- `resume.js`
- `state-save.js`
- `tabs.js`
- `tutorial.js`
- `update-check.js`
- `utils.js`

### `js/systems/` — 클래스·각성·칭호·무기·로브
- `awakening.js`
- `robes-accessories.js`
- `titles.js`
- `weapons.js`
- `wizard-class.js`

### `js/battle/` — 턴제 전투 계산
- `battle.js`

### `js/me/` — 「나」 메뉴 (개인실·사역마·과제·도감)
- `dex.js`
- `pets.js`
- `profile-relations.js`
- `quests.js`
- `room.js`

### `js/campus/` — 「학원」 메뉴 (지도·수업·매점·공방·장터·정원·낚시)
- `dump-shop.js`
- `fishing.js`
- `garden-kitchen.js`
- `lecture.js`
- `map-activities.js`
- `market.js`
- `scenes.js`
- `shop-items.js`

### `js/challenge/` — 「도전」 메뉴 (레이드·미궁·탑·실험실·비행 경주·대항전)
- `contest.js`
- `duo-labyrinth.js`
- `flight-race.js`
- `lab.js`
- `party-raid.js`
- `raid.js`
- `star-tower.js`

### `js/people/` — 「사람들」 메뉴 (친구·클럽·채팅·게시판·선물·프로필)
- `board-setup.js`
- `board.js`
- `chat.js`
- `club-expedition.js`
- `club.js`
- `friends.js`
- `gifts.js`
- `profile-view.js`

### `js/events/` — 기간 한정 이벤트
- `longest-night.js`
- `semester-exam.js`
- `starfall-festival.js`

## 새 버전을 올릴 때
1. 고친 파일을 저장소에 올려요. Netlify가 자동으로 배포해요.
2. **게임 버전을 바꿀 때는 세 군데를 같이 바꿔요.** `js/config.js`의 `GAME_VERSION`, `version.json`, `index.html`의 파일 주소 뒤 `?v=번호`(브라우저가 옛 파일을 쓰지 않게 하는 번호)
