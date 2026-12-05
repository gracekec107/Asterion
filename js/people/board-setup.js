/* ============ 게시판 ============ */
const BOARD_CATS = { free:{ label:"자유", c:"var(--vellum-dim)" }, ask:{ label:"질문", c:"var(--mp)" }, tip:{ label:"공략", c:"var(--ok)" }, party:{ label:"모집", c:"var(--brass)" }, rollback:{ label:"롤백 제보", c:"var(--hp)" } };
// 롤백 제보 글을 쓸 때 본문이 비어 있으면 채워 주는 양식
const ROLLBACK_FORM = "언제: (예: 11월 22일 오후 3시쯤)\n무엇이 되돌아갔나요: (예: 레벨, 골드, 아이템, 수업 기록)\n되돌아가기 전 상태: \n지금 상태: \n그 직전에 한 일: (예: 탐사 완료, 상점 구매, 다른 기기에서 접속)\n접속 기기·브라우저: ";
const POST_TITLE_MAX = 40, POST_BODY_MAX = 2000, CMT_MAX = 300, POST_GAP = 30000;
const board = { list:[], pins:[], pinUnsub:null, unsub:null, limit:30, cat:"all", open:null, post:null, postUnsub:null, cmts:[], cmtUnsub:null,
  write:null, cmtDraft:"", busy:false, delAsk:null, lastPostAt:0, err:"" };
function boardStart(){
  if (board.unsub || !online.db) return;
  board.unsub = online.db.collection("posts").orderBy("at", "desc").limit(board.limit).onSnapshot(qs => {
    board.list = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() }));
    board.err = ""; boardRefresh();
  }, e => { board.err = (e && e.code) || "오류"; boardRefresh(); });
  // 고정 글은 오래돼도 늘 맨 위에 보이도록 따로 받는다
  if (!board.pinUnsub) board.pinUnsub = online.db.collection("posts").where("pinned", "==", true).limit(10).onSnapshot(qs => {
    board.pins = qs.docs.filter(d => d.exists).map(d => ({ id:d.id, ...d.data() })).sort((a, b) => (b.at || 0) - (a.at || 0)); boardRefresh();
  }, () => {});
}
function boardStop(){
  if (board.unsub){ board.unsub(); board.unsub = null; }
  if (board.pinUnsub){ board.pinUnsub(); board.pinUnsub = null; }
  boardClosePost();
}
