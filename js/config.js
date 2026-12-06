/* 아스테리온 마법학원 · 설정 파일
   게임 버전, 운영 스위치처럼 자주 바꾸는 값만 모아 둔 곳이에요. */

/* ============ Firebase 설정 ============
   Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)에서 firebaseConfig 값을 복사해 아래에 붙여 넣으세요.
   설정이 비어 있으면 게임이 시작되지 않고 설정 안내가 나와요. */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDuKZmnD3HWkRyEypsx8DRN94ZB87d-3_k",
  authDomain: "new-asterion.firebaseapp.com",
  // databaseURL: Realtime Database를 만들면 그 주소를 여기에 넣어 주세요 (없으면 '접속 중' 표시만 꺼져요)
  projectId: "new-asterion",
  storageBucket: "new-asterion.firebasestorage.app",
  messagingSenderId: "231778741053",
  appId: "1:231778741053:web:93b7c43ef0c31aee6ef354",
  measurementId: "G-CWX6EESWNM"
};

/* ============ 운영 설정 ============ */
// INVITE_ON: 입학 추천 코드가 있어야 입학할 수 있어요. 코드는 운영자만 발급해요 (공지 탭 → 입학 추천 코드 · 운영자).
// 서버(Firestore 규칙)도 학생 문서를 처음 만들 때 '아직 안 쓴 코드를 같은 저장에서 내 것으로 쓰는지' 확인해요.
const INVITE_ON = true;
const ADMIN_UIDS = []; // 운영자는 Firestore의 admins 컬렉션에 UID 이름의 문서를 만들어 지정해요 (실제 권한도 Firestore 규칙이 지켜요)
const GAME_VERSION = "2026-12-06 · 20:50";
// 게임 밖에서 운영진에게 연락하는 곳 (로그인 화면 · 운영진 문의 설명에 나와요)
const STAFF_LINK = "https://tobe.aladin.co.kr/t/743445304";
