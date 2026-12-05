/* ============ 업데이트 알림 ============ */
// 올려 둔 index.html이 바뀌었는지 몇 분마다 확인하고, 바뀌면 새로고침 안내를 띄운다.
const UPDATE_EVERY = 3*60000;
let pageHash = null, updDismissedHash = null, updPendingHash = null;
function hashText(t){ let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return h; }
// 1MB 남짓한 게임 파일을 매번 내려받지 않고, 머리글(ETag·수정 시각·크기)만 물어본다. 머리글이 없는 서버에서만 파일을 받는다.
async function fetchPageHash(){
  if (!/^https?:/.test(location.protocol)) return null;
  // 파일을 나눈 뒤로는 version.json(게임 버전 한 줄)이 바뀌었는지로 새 버전을 알아챈다
  try { const v = await fetch(new URL("version.json", location.href).href, { cache:"no-store" }); if (v.ok){ const t = await v.text(); if (/version/.test(t)) return hashText(t.trim()); } } catch(e){}
  const url = location.href.split("#")[0];
  try {
    const h = await fetch(url, { method:"HEAD", cache:"no-store" });
    if (h.ok){ const tag = h.headers.get("etag") || h.headers.get("last-modified"); if (tag) return hashText(tag + "|" + (h.headers.get("content-length") || "")); }
  } catch(e){}
  try { const r = await fetch(url, { cache:"no-store" }); if (!r.ok) return null; return hashText(await r.text()); }
  catch(e){ return null; }
}
function showUpdate(){
  const bar = document.getElementById("updbar"); if (!bar) return;
  const sub = document.getElementById("upd-sub"), now = document.getElementById("upd-now");
  if (battle && !battle.over){ sub.textContent = "전투가 끝난 뒤에 새로고침해 주세요. 진행 중인 전투는 새로고침하면 사라져요."; now.textContent = "그래도 새로고침"; }
  else { sub.textContent = "새로고침하면 새 버전으로 바뀌어요. 진행 상황은 그대로 남아 있어요."; now.textContent = "새로고침"; }
  bar.hidden = false;
}
async function checkUpdate(){
  if (document.hidden && pageHash !== null) return;   // 안 보고 있는 탭은 확인하지 않는다
  const h = await fetchPageHash(); if (h === null) return;
  if (pageHash === null){ pageHash = h; return; }
  if (h !== pageHash && h !== updDismissedHash){ updPendingHash = h; showUpdate(); }
}
document.addEventListener("click", ev => {
  if (ev.target.id === "upd-now"){ try { if (me){ save(); flushSave(); } } catch(e){} setTimeout(() => location.reload(), 800); }
  if (ev.target.id === "upd-later"){ updDismissedHash = updPendingHash; document.getElementById("updbar").hidden = true; }
});
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(); });
// 4. 창을 내려놓으면 저장을 바로 하고, 1분 넘게 안 보면 명부·레이드·축제 실시간 받기를 잠시 멈춘다
let bgTimer = null, bgPaused = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden){
    if (me && me._dirty) flushSave();
    clearTimeout(bgTimer);
    bgTimer = setTimeout(() => { if (!document.hidden || !online.db || bgPaused || (battle && !battle.over)) return; bgPaused = true; stopRoster(); stopRaid(); stopFest(); }, 60000);
  } else {
    clearTimeout(bgTimer);
    if (bgPaused && online.db){ bgPaused = false; startRoster(online.db); startRaid(online.db); startFest(online.db); }
  }
});
checkUpdate();
setInterval(checkUpdate, UPDATE_EVERY);
