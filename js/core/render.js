/* ============ 렌더 ============ */
// 알림 소리: 파일 없이 Web Audio로 짧은 종소리를 만든다. 켜고 끄기는 이 기기에만 기억한다.
// 모바일은 화면을 한 번 누른 뒤에야 소리를 낼 수 있어서, 첫 터치 때 소리 장치를 깨워 둔다.
const snd = { ctx:null, on:true };
try { snd.on = localStorage.getItem("asterion-sound") !== "off"; } catch(e){}
function sndCtx(){
  if (!snd.ctx){ const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { snd.ctx = new AC(); } catch(e){ return null; } }
  if (snd.ctx.state === "suspended") snd.ctx.resume().catch(() => {});
  return snd.ctx;
}
["pointerdown", "keydown", "touchstart"].forEach(t => addEventListener(t, () => { if (snd.on) sndCtx(); }, { passive:true }));
const SND = {
  board: [[880, 0, .16], [1318.5, .11, .26]],                      // 댓글 알림: 띵-똥
  task:  [[784, 0, .18], [987.8, .12, .18], [1318.5, .24, .34]],   // 활동 끝: 도-미-솔 올라가는 종
  chat:  [[1174.7, 0, .12], [1568, .08, .22]],                     // 새 메시지: 짧은 톡-톡
};
function playSound(kind){
  if (!snd.on) return;
  const ctx = sndCtx(); if (!ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + .02, notes = SND[kind] || SND.board;
  notes.forEach(([f, at, len]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(.18, t0 + at + .015); g.gain.exponentialRampToValueAtTime(.0008, t0 + at + len);
    o.connect(g); g.connect(ctx.destination); o.start(t0 + at); o.stop(t0 + at + len + .05);
  });
}
function setSound(on){ snd.on = on; try { localStorage.setItem("asterion-sound", on ? "on" : "off"); } catch(e){} if (on){ sndCtx(); setTimeout(() => playSound("board"), 60); } renderMeta(); }
document.addEventListener("click", ev => { if (ev.target.closest("[data-sound-toggle]")) setSound(!snd.on); });
