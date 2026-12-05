/* ============ 🏠 기숙사 방 꾸미기 (1단계) ============
   개인실의 「내 방」: 쿼터뷰 도트 방(바닥 6×6칸 + 벽 두 면)에 가구를 놓고 꾸민다.
   - me.room = { inv:{ 가구ID: 개수 }, items:[{ u, id, x, y, r, side, s }], seq }
       바닥 가구: x, y(칸) · r(0/1 회전)   벽 장식: side("R" 오른쪽 벽 / "L" 왼쪽 벽) · s(칸)
   - 아늑함 점수(0~100) → 꿈결(수업 복습·꿈속 탐사) 경험치 최대 +10%
   그림은 캔버스(210×165)에 한 점씩 찍어서 그리고, 화면에는 3배로 키워 보여 준다. */
const DORM_N = 6, DORM_WH = 56, DORM_COZY_MAX = 100, DORM_COZY_EXP = .10;
// kind: floor(바닥 가구) · rug(러그, 가구 밑에 깔림) · wall(벽 장식, s칸 차지) · garland(줄전구, 벽 한 면 전체)
// w×d: 바닥 칸 (회전하면 바뀜) · h: 높이(누르기 판정용) · pts: 아늑함 · tag: 기본 갖춤(bed/light/rug)
const FURN = {
  bed:      { name:"포근한 침대",   kind:"floor", w:2, d:3, h:20, pts:6, tag:"bed",   need:{ moss:5, water:2 }, gold:200 },
  desk:     { name:"공부 책상",     kind:"floor", w:1, d:2, h:20, pts:3, need:{ moss:3, dust:1 }, gold:80 },
  chair:    { name:"나무 의자",     kind:"floor", w:1, d:1, h:19, pts:2, need:{ moss:2 }, gold:40 },
  shelf:    { name:"책장",          kind:"floor", w:1, d:2, h:40, pts:4, need:{ moss:4, dust:2 }, gold:120 },
  wardrobe: { name:"옷장",          kind:"floor", w:1, d:2, h:38, pts:4, need:{ moss:4, water:2 }, gold:150 },
  lamp:     { name:"스탠드 조명",   kind:"floor", w:1, d:1, h:30, pts:3, tag:"light", need:{ dust:3, nectar:1 }, gold:100 },
  table:    { name:"작은 원탁",     kind:"floor", w:1, d:1, h:12, pts:2, need:{ moss:3 }, gold:70 },
  chest:    { name:"수납 상자",     kind:"floor", w:1, d:1, h:10, pts:2, need:{ moss:2, dust:1 }, gold:60 },
  cushion:  { name:"폭신한 방석",   kind:"floor", w:1, d:1, h:4,  pts:1, need:{ nectar:1 }, crops:{ wheat:2 }, gold:30 },
  plant:    { name:"화분",          kind:"floor", w:1, d:1, h:22, pts:2, need:{ water:2, moss:1 }, crops:{ wheat:1 }, gold:30 },
  cauldron: { name:"작은 가마솥",   kind:"floor", w:1, d:1, h:12, pts:3, need:{ dust:3, water:2 }, gold:150 },
  petbed:   { name:"사역마 쿠션",   kind:"floor", w:1, d:1, h:5,  pts:3, need:{ nectar:2, moss:2 }, gold:80 },
  rug_round:{ name:"둥근 러그",     kind:"rug",   w:2, d:2, pts:3, tag:"rug", need:{ nectar:2, water:1 }, gold:60 },
  rug_long: { name:"줄무늬 러그",   kind:"rug",   w:2, d:3, pts:3, tag:"rug", need:{ nectar:3, water:2 }, gold:90 },
  window:   { name:"별이 보이는 창", kind:"wall", s:2, z0:20, z1:44, pts:4, need:{ water:3, dust:2 }, gold:200 },
  frame:    { name:"별자리 액자",   kind:"wall",  s:1, z0:24, z1:42, pts:2, need:{ dust:2 }, gold:80 },
  wshelf:   { name:"벽 선반",       kind:"wall",  s:1, z0:28, z1:34, pts:2, need:{ moss:2 }, gold:50 },
  clock:    { name:"벽시계",        kind:"wall",  s:1, z0:30, z1:42, pts:2, need:{ dust:2, water:1 }, gold:90 },
  flag:     { name:"탑 깃발",       kind:"wall",  s:1, z0:22, z1:42, pts:2, need:{ dust:1, nectar:1 }, gold:50 },
  lights:   { name:"줄전구",        kind:"garland", pts:3, tag:"light", need:{ dust:4, nectar:2 }, gold:150 },
};
const FURN_ORDER = ["bed","desk","chair","shelf","wardrobe","lamp","table","chest","cushion","plant","cauldron","petbed","rug_round","rug_long","window","frame","wshelf","clock","flag","lights"];
// 탑마다 벽지와 깃발 색 (채도를 낮춘 톤)
const DORM_WALL = {
  pyra:  { R:["#dcb3a9","#d4aaa0","#f2e0d9"], L:["#c3988e","#bc9087","#e6cfc8"], flag:"#c24a43", mark:"#f5c542" },
  undine:{ R:["#c9d2e6","#c1cadf","#eef2fa"], L:["#aab4cc","#a3adc6","#dde3f0"], flag:"#eef1f7", mark:"#d9b44a" },
  sylva: { R:["#b3cfe0","#aac7d9","#e3f0f7"], L:["#97b5c8","#90aec1","#d3e3ec"], flag:"#3f7fbf", mark:"#e9f0ff" },
  luna:  { R:["#b3a9e2","#aaa0db","#e2dcf8"], L:["#968bcc","#8f84c5","#cfc7f0"], flag:"#3a2f5c", mark:"#e6e0ff" },
};
const dorm = { edit:false, pick:null, sel:null, tab:"inv", err:"" };

function myRoom(){
  if (!me.room || typeof me.room !== "object") me.room = { inv:{}, items:[], seq:0 };
  const R = me.room; R.inv = R.inv || {}; R.items = Array.isArray(R.items) ? R.items.filter(it => FURN[it.id]) : []; R.seq = R.seq || 0;
  if (!R.started){   // 처음 들어온 학생에게 기본 가구 (침대·러그·탑 깃발)를 놓아 준다
    R.started = 1;
    R.items.push({ u:++R.seq, id:"bed", x:4, y:0, r:0 }, { u:++R.seq, id:"rug_round", x:2, y:3, r:0 }, { u:++R.seq, id:"flag", side:"R", s:0 });
  }
  return R;
}
function furnDims(it){ const F = FURN[it.id]; return it.r ? [F.d, F.w] : [F.w, F.d]; }
function furnOwned(id){ const R = myRoom(); return (R.inv[id] || 0) + R.items.filter(it => it.id === id).length; }

/* ---- 아늑함 ---- */
function roomCozy(){
  if (!me || !me.room) return 0;
  const R = me.room, seen = {}; let s = 0;
  for (const it of R.items || []){ const F = FURN[it.id]; if (!F) continue; seen[it.id] = (seen[it.id] || 0) + 1; s += seen[it.id] === 1 ? F.pts : F.pts / 2; }   // 같은 가구는 두 번째부터 절반
  const tags = new Set((R.items || []).map(it => FURN[it.id] && FURN[it.id].tag).filter(Boolean));
  if (tags.has("bed") && tags.has("light") && tags.has("rug")) s += 5;   // 기본 갖춤: 침대 · 조명 · 러그
  return Math.min(DORM_COZY_MAX, Math.round(s));
}
function roomCozyBonus(){ return roomCozy() / DORM_COZY_MAX * DORM_COZY_EXP; }   // 100점이면 +10%

/* ---- 놓을 수 있는지 ---- */
function dormFree(it, ignore){
  const R = myRoom(), F = FURN[it.id];
  if (F.kind === "garland") return !R.items.some(o => o !== ignore && FURN[o.id].kind === "garland" && o.side === it.side);
  if (F.kind === "wall"){
    if (it.s < 0 || it.s + F.s > DORM_N) return false;
    return !R.items.some(o => o !== ignore && FURN[o.id].kind === "wall" && o.side === it.side && it.s < o.s + FURN[o.id].s && o.s < it.s + F.s);
  }
  const [w, d] = furnDims(it); if (it.x < 0 || it.y < 0 || it.x + w > DORM_N || it.y + d > DORM_N) return false;
  return !R.items.some(o => { if (o === ignore) return false; const G = FURN[o.id]; if (G.kind !== F.kind) return false;   // 러그는 러그끼리만, 가구는 가구끼리만 겹치면 안 된다
    const [ow, od] = furnDims(o); return it.x < o.x + ow && o.x < it.x + w && it.y < o.y + od && o.y < it.y + d; });
}

/* ---- 그리기 (도트) ---- */
const DV = { ox:105, oy:64, OL:"#2b2140" };
let dctx = null;
const dP = (x, y, z) => [DV.ox + (x - y) * 12, DV.oy + (x + y) * 6 - z];
const dfr = v => v - Math.floor(v);
const dhs = (a, b) => dfr(Math.sin(a * 127.1 + b * 311.7) * 43758.5);
function dpx(i, j, c){ dctx.fillStyle = c; dctx.fillRect(i, j, 1, 1); }
function dIn(p, x, y){ let r = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++){ const [xi, yi] = p[a], [xj, yj] = p[b]; if (((yi > y) != (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) r = !r; } return r; }
function dFill(p, fn){
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; p.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  for (let j = Math.floor(y0); j <= Math.ceil(y1); j++) for (let i = Math.floor(x0); i <= Math.ceil(x1); i++)
    if (dIn(p, i + .5, j + .5)){ const c = typeof fn === "string" ? fn : fn(i + .5, j + .5); if (c) dpx(i, j, c); }
}
function dLine(a, b, c){ let [x0, y0] = a.map(Math.round), [x1, y1] = b.map(Math.round); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 500; n++){ dpx(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy){ e += dy; x0 += sx; } if (e2 <= dx){ e += dx; y0 += sy; } } }
function dBox(x0, y0, z0, x1, y1, z1, top, left, right, ol){
  const T = [dP(x0,y0,z1), dP(x1,y0,z1), dP(x1,y1,z1), dP(x0,y1,z1)], L = [dP(x0,y1,z0), dP(x1,y1,z0), dP(x1,y1,z1), dP(x0,y1,z1)], Rr = [dP(x1,y0,z0), dP(x1,y1,z0), dP(x1,y1,z1), dP(x1,y0,z1)];
  dFill(L, left); dFill(Rr, right); dFill(T, top);
  if (ol !== false){ const o = ol || DV.OL; [[dP(x0,y1,z0),dP(x1,y1,z0)],[dP(x1,y1,z0),dP(x1,y0,z0)],[dP(x0,y1,z0),dP(x0,y1,z1)],[dP(x1,y0,z0),dP(x1,y0,z1)],[dP(x0,y0,z1),dP(x1,y0,z1)],[dP(x1,y0,z1),dP(x1,y1,z1)],[dP(x1,y1,z1),dP(x0,y1,z1)],[dP(x0,y1,z1),dP(x0,y0,z1)]].forEach(([a, b]) => dLine(a, b, o)); }
}
const dTopUV = (i, j, z) => { const a = (i - DV.ox) / 12, b = (j - DV.oy + z) / 6; return [(a + b) / 2, (b - a) / 2]; };
// 벽 위의 한 점: 오른쪽 벽은 (u, 0, z), 왼쪽 벽은 (0, u, z)
const dW = (side, u, z) => side === "R" ? dP(u, 0, z) : dP(0, u, z);
const dWU = (side, i, j) => side === "R" ? [(i - DV.ox) / 12, DV.oy + 6 * ((i - DV.ox) / 12) - j] : [-(i - DV.ox) / 12, DV.oy + 6 * (-(i - DV.ox) / 12) - j];
function dWallQuad(side, u0, u1, z0, z1, fn){ dFill([dW(side,u0,z0), dW(side,u1,z0), dW(side,u1,z1), dW(side,u0,z1)], typeof fn === "string" ? fn : (i, j) => { const [u, z] = dWU(side, i, j); return fn(u, z); }); }
function dWallFrame(side, u0, u1, z0, z1, c){ [[dW(side,u0,z0),dW(side,u1,z0)],[dW(side,u1,z0),dW(side,u1,z1)],[dW(side,u1,z1),dW(side,u0,z1)],[dW(side,u0,z1),dW(side,u0,z0)]].forEach(([a, b]) => dLine(a, b, c)); }

function dormDrawRoom(){
  const W = DORM_WALL[me.house] || DORM_WALL.luna, H = DORM_WH;
  const wall = side => (i, j) => { const [u, z] = dWU(side, i, j), C = W[side];
    if (z < 14){ if (z > 12) return side === "R" ? "#f2d6a2" : "#e3c38f"; return dfr(u * 2) < .07 ? (side === "R" ? "#5e3a2a" : "#4f3023") : (z < 2 ? (side === "R" ? "#6b4232" : "#5a372a") : (side === "R" ? "#8a5a44" : "#774a38")); }
    if (z > H - 2) return side === "R" ? "#f2d6a2" : "#e3c38f";
    const a = dfr(u * 6), b = dfr(z / 8); if ((Math.floor(u * 6) + Math.floor(z / 8)) % 2 === (side === "R" ? 0 : 1) && Math.abs(a - .5) < .1 && Math.abs(b - .5) < .13) return C[2];
    return dfr(u * 4) < .5 ? C[0] : C[1]; };
  dFill([dP(0,6,-6), dP(6,6,-6), dP(6,6,0), dP(0,6,0)], "#7a4a2c");
  dFill([dP(6,0,-6), dP(6,6,-6), dP(6,6,0), dP(6,0,0)], "#5e381f");
  dFill([dP(0,0,0), dP(6,0,0), dP(6,0,H), dP(0,0,H)], wall("R"));
  dFill([dP(0,0,0), dP(0,6,0), dP(0,6,H), dP(0,0,H)], wall("L"));
  const rugs = myRoom().items.filter(it => FURN[it.id].kind === "rug");
  dFill([dP(0,0,0), dP(6,0,0), dP(6,6,0), dP(0,6,0)], (i, j) => {
    const [x, y] = dTopUV(i, j, 0);
    for (const it of rugs){ const c = dRugColor(it, x, y); if (c) return c; }
    const row = Math.floor(y * 3); if (dfr(y * 3) < .09 || dfr(x * 1.1 + row * .43) < .04) return "#9a5f36";
    return x < .22 || y < .22 ? (row % 2 ? "#bf8450" : "#b47a48") : (row % 2 ? "#dba26a" : "#cf955c");
  });
  [[dP(0,0,H),dP(6,0,H)],[dP(0,0,H),dP(0,6,H)],[dP(0,0,0),dP(0,0,H)],[dP(6,0,0),dP(6,0,H)],[dP(0,6,0),dP(0,6,H)],[dP(6,0,-6),dP(6,6,-6)],[dP(0,6,-6),dP(6,6,-6)],[dP(6,6,-6),dP(6,6,0)],[dP(6,0,0),dP(6,0,-6)],[dP(0,6,0),dP(0,6,-6)]].forEach(([a, b]) => dLine(a, b, DV.OL));
}
function dRugColor(it, x, y){
  const [w, d] = furnDims(it); if (x < it.x || y < it.y || x > it.x + w || y > it.y + d) return null;
  if (it.id === "rug_round"){ const cx = it.x + w / 2, cy = it.y + d / 2, r = Math.hypot((x - cx) / (w / 2 - .05), (y - cy) / (d / 2 - .05)); if (r > 1) return null;
    if (r > .9) return "#8e2f55"; if (r > .8) return "#fff1d6"; if (r > .62) return "#c9557d"; return dfr((Math.abs(x - cx) + Math.abs(y - cy)) * 3) < .18 ? "#fff1d6" : "#e889a6"; }
  const ex = Math.min(x - it.x, it.x + w - x), ey = Math.min(y - it.y, it.y + d - y); if (ex < .08 || ey < .08) return null;
  if (ex < .2 || ey < .2) return "#4a6b8a"; const along = it.r ? x - it.x : y - it.y; return dfr(along * 2) < .5 ? "#9fbfd6" : "#e8ddc4";
}
function dormDrawWall(it){
  const F = FURN[it.id], side = it.side, u0 = it.s + .1, u1 = it.s + F.s - .1, W = DORM_WALL[me.house] || DORM_WALL.luna;
  if (it.id === "window"){
    dWallQuad(side, u0, u1, F.z0, F.z1, (u, z) => { const mid = (u0 + u1) / 2; if (Math.abs(u - mid) * 12 < .7 || Math.abs(z - 32) < .8) return "#f7e7c4";
      const dm = Math.hypot((u - (u1 - .4)) * 12, z - 38.5); if (dm < 3.3) return dm < 2.2 ? "#fff3c4" : "#ffe08a";
      if (dhs(Math.round(u * 12), Math.round(z)) > .93) return "#fff6c8"; return z > 32 ? "#22306a" : "#1c2758"; });
    dWallFrame(side, u0, u1, F.z0, F.z1, "#f7e7c4");
    dWallQuad(side, u0 - .28, u0 + .02, F.z0 - 4, F.z1 + 2, (u, z) => dfr(u * 4) < .34 ? "#d9758f" : "#f39ab0");
    dWallQuad(side, u1 - .02, u1 + .28, F.z0 - 4, F.z1 + 2, (u, z) => dfr(u * 4) < .34 ? "#d9758f" : "#f39ab0");
    dLine(dW(side, u0 - .4, F.z1 + 3), dW(side, u1 + .4, F.z1 + 3), "#f2d6a2");
  } else if (it.id === "frame"){
    const pts = [[.2,.8],[.45,.55],[.7,.7],[.8,.3],[.35,.25]].map(([a, b]) => [u0 + a * (u1 - u0), F.z0 + b * (F.z1 - F.z0)]);
    dWallQuad(side, u0 + .05, u1 - .05, F.z0, F.z1, (u, z) => { for (const [a, b] of pts) if (Math.hypot((u - a) * 12, z - b) < 1.1) return "#ffe08a";
      for (let k = 0; k < pts.length - 1; k++){ const [a1, b1] = pts[k], [a2, b2] = pts[k + 1], ax = a1 * 12, bx = a2 * 12, uu = u * 12;
        const t = Math.max(0, Math.min(1, ((uu - ax) * (bx - ax) + (z - b1) * (b2 - b1)) / ((bx - ax) ** 2 + (b2 - b1) ** 2))); if (Math.hypot(uu - (ax + t * (bx - ax)), z - (b1 + t * (b2 - b1))) < .45) return "#c9a85a"; }
      return "#243066"; });
    dWallFrame(side, u0 + .05, u1 - .05, F.z0, F.z1, "#e3c38f");
  } else if (it.id === "wshelf"){
    dWallQuad(side, u0, u1, F.z0, F.z0 + 2, "#8f5a3c"); dLine(dW(side, u0, F.z0), dW(side, u1, F.z0), DV.OL);
    [["#e05a5a", .1, 7], ["#5aa0e0", .25, 6], ["#f0c050", .4, 8], ["#6cc28a", .62, 5]].forEach(([c, a, hgt]) => dWallQuad(side, u0 + a * (u1 - u0), u0 + (a + .12) * (u1 - u0), F.z0 + 2, F.z0 + 2 + hgt, c));
    const pu = u0 + .82 * (u1 - u0); dWallQuad(side, pu - .06, pu + .06, F.z0 + 2, F.z0 + 5, "#c8643c"); dpx(Math.round(dW(side, pu, F.z0 + 7)[0]), Math.round(dW(side, pu, F.z0 + 7)[1]), "#5fbf6a");
  } else if (it.id === "clock"){
    const cu = (u0 + u1) / 2, cz = (F.z0 + F.z1) / 2;
    dWallQuad(side, u0 + .1, u1 - .1, F.z0, F.z1, (u, z) => { const r = Math.hypot((u - cu) * 12, z - cz); if (r > 5.5) return null; if (r > 4.6) return "#8f5a3c";
      if ((Math.abs((u - cu) * 12) < .6 && z > cz && z < cz + 3.6) || (Math.abs(z - cz) < .6 && (u - cu) * 12 > 0 && (u - cu) * 12 < 2.6)) return DV.OL; return "#fff4e0"; });
  } else if (it.id === "flag"){
    const cu = (u0 + u1) / 2;
    dWallQuad(side, u0 + .1, u1 - .1, F.z0, F.z1, (u, z) => { const du = Math.abs((u - cu) * 12); if (z < F.z0 + 2.5 && du > z - F.z0 - .5) return null;
      const d = du + Math.abs(z - (F.z0 + F.z1) / 2 - 1); if (d < 3.2) return d < 1.6 ? "#fff3b0" : W.mark; return W.flag; });
    dLine(dW(side, u0, F.z1 + .5), dW(side, u1, F.z1 + .5), "#f2d6a2");
  }
}
function dormDrawGarland(it){
  const bulbs = ["#ffd56b","#ff9eb5","#9ee6ff","#b9f5a0"]; let prev = null, k = 0;
  for (let t = .2; t <= 5.9; t += .15){ const z = DORM_WH - 6 - 3 * Math.sin(Math.PI * dfr(t / 1.4)), p = dW(it.side, t, z); if (prev) dLine(prev, p, "#3b2f5c"); prev = p;
    if (dfr(t / .45) < .1 || dfr(t / .45) > .9){ const c = bulbs[k++ % 4]; dctx.fillStyle = c + "55"; dctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]), 3, 3); dpx(Math.round(p[0]), Math.round(p[1]) + 1, c); } }
}
// 바닥 가구: (x0,y0)~(x1,y1) 칸 안에 그린다. 뒤쪽(벽 쪽)은 r=0이면 y0, r=1이면 x0
function dormDrawFloor(it){
  const [w, d] = furnDims(it), x0 = it.x + .05, y0 = it.y + .05, x1 = it.x + w - .05, y1 = it.y + d - .05, rot = !!it.r;
  const back = (t) => rot ? [x0, y0, x0 + t, y1] : [x0, y0, x1, y0 + t];     // 뒤쪽 띠
  const front = (t) => rot ? [x0 + t, y0, x1, y1] : [x0, y0 + t, x1, y1];    // 앞쪽 부분
  const B = (b, z0, z1, c1, c2, c3, ol) => dBox(b[0], b[1], z0, b[2], b[3], z1, c1, c2, c3, ol);
  switch (it.id){
    case "bed": {
      B(back(.25), 0, 20, "#b97a4c", "#9a6038", "#7f4c2c");
      B(front(.25), 0, 7, "#9a6038", "#8f5a3c", "#6b3f24");
      const mat = front(.3); B(mat, 7, 10, "#fff4e0", "#ecdcc2", "#d8c5a8");
      const pl = rot ? [x0 + .35, y0 + .25, x0 + .85, y1 - .25] : [x0 + .25, y0 + .35, x1 - .25, y0 + .85]; B(pl, 10, 13, "#ffffff", "#ece4d8", "#d6cbbb");
      const bl = front(1.1); dBox(bl[0] - .02, bl[1] - .02, 7, bl[2] + .02, bl[3] + .02, 11.5, (i, j) => { const [x, y] = dTopUV(i, j, 11.5); return (Math.floor(x * 5) + Math.floor(y * 5)) % 2 ? "#8cc3ee" : "#a9d4f5"; }, "#6fa6d8", "#5a8fc4");
      break; }
    case "desk": {
      [[x0 + .05, y0 + .05], [x1 - .2, y0 + .05], [x0 + .05, y1 - .2], [x1 - .2, y1 - .2]].forEach(([a, b]) => dBox(a, b, 0, a + .15, b + .15, 15, "#7f4c2c", "#7f4c2c", "#6b3f24", false));
      B(rot ? [x1 - .8, y0 + .05, x1 - .05, y1 - .05] : [x0 + .05, y1 - .8, x1 - .05, y1 - .05], 9, 15, "#b97a4c", "#a86a44", "#8f5a3c");
      dBox(x0, y0, 15, x1, y1, 17, "#c98a5a", "#a86a44", "#8f5a3c");
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      dBox(cx - .2, cy - .2, 17, cx + .2, cy + .2, 19, "#e05a5a", "#c24646", "#a33838"); dBox(cx - .18, cy - .16, 19, cx + .18, cy + .16, 20.5, "#5aa0e0", "#4688c8", "#3a72aa");
      break; }
    case "chair": {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      [[cx - .25, cy - .25], [cx + .17, cy + .17]].forEach(([a, b]) => dBox(a, b, 0, a + .08, b + .08, 9, "#8f5a3c", "#8f5a3c", "#6b3f24", false));
      dBox(cx - .28, cy - .28, 9, cx + .28, cy + .28, 10.5, "#e0946c", "#c97f5a", "#a8653f");
      if (rot) dBox(cx - .3, cy - .28, 10.5, cx - .2, cy + .28, 19, "#e0946c", "#c97f5a", "#a8653f"); else dBox(cx - .28, cy - .3, 10.5, cx + .28, cy - .2, 19, "#e0946c", "#c97f5a", "#a8653f");
      break; }
    case "shelf": {
      dBox(x0, y0, 0, x1, y1, 40, "#a86a44", "#8f5a3c", "#7a4a2c");
      const books = (i, j, fx) => { const [u, z] = fx(i, j), s = z % 10; if (s < 1.4) return "#6b3f24"; const b = Math.floor(u * 9), hgt = 6.5 + dhs(b, Math.floor(z / 10)) * 2.5; if (s > hgt) return "#3d2618";
        return ["#e05a5a","#5aa0e0","#6cc28a","#f0c050","#b080e0","#f08a5a"][(b + Math.floor(z / 10)) % 6]; };
      if (!rot) dFill([dP(x1, y0 + .05, 1), dP(x1, y1 - .05, 1), dP(x1, y1 - .05, 39), dP(x1, y0 + .05, 39)], (i, j) => books(i, j, (i, j) => { const y = x1 - (i - DV.ox) / 12; return [y, DV.oy + (x1 + y) * 6 - j]; }));
      else dFill([dP(x0 + .05, y1, 1), dP(x1 - .05, y1, 1), dP(x1 - .05, y1, 39), dP(x0 + .05, y1, 39)], (i, j) => books(i, j, (i, j) => { const x = (i - DV.ox) / 12 + y1; return [x, DV.oy + (x + y1) * 6 - j]; }));
      break; }
    case "wardrobe": {
      dBox(x0, y0, 0, x1, y1, 38, "#9a6038", "#8f5a3c", "#7a4a2c");
      if (!rot){ const m = (y0 + y1) / 2; dLine(dP(x1, m, 2), dP(x1, m, 36), "#5a3420"); [m - .12, m + .12].forEach(y => dpx(Math.round(dP(x1, y, 20)[0]), Math.round(dP(x1, y, 20)[1]), "#f5c542")); }
      else { const m = (x0 + x1) / 2; dLine(dP(m, y1, 2), dP(m, y1, 36), "#5a3420"); [m - .12, m + .12].forEach(x => dpx(Math.round(dP(x, y1, 20)[0]), Math.round(dP(x, y1, 20)[1]), "#f5c542")); }
      dBox(x0 - .03, y0 - .03, 38, x1 + .03, y1 + .03, 40, "#b97a4c", "#a86a44", "#8f5a3c");
      break; }
    case "lamp": {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, c = dP(cx, cy, 24);
      dctx.fillStyle = "rgba(255,224,120,0.16)"; dctx.beginPath(); dctx.arc(c[0], c[1] + 6, 12, 0, 7); dctx.fill();
      dBox(cx - .18, cy - .18, 0, cx + .18, cy + .18, 2, "#8a6a48", "#6b5238", "#5a4430");
      dLine(dP(cx, cy, 2), dP(cx, cy, 24), "#5a4430");
      dBox(cx - .25, cy - .25, 24, cx + .25, cy + .25, 30, "#ffe08a", "#ffd56b", "#f0b840");
      break; }
    case "table": {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      dBox(cx - .06, cy - .06, 0, cx + .06, cy + .06, 10, "#7f4c2c", "#7f4c2c", "#6b3f24", false);
      dBox(cx - .38, cy - .38, 10, cx + .38, cy + .38, 12, "#c98a5a", "#a86a44", "#8f5a3c");
      dBox(cx - .08, cy - .08, 12, cx + .08, cy + .08, 14, "#fff4e0", "#ecdcc2", "#d8c5a8");
      break; }
    case "chest": {
      dBox(x0 + .1, y0 + .15, 0, x1 - .1, y1 - .15, 8, "#a86a44", "#8f5a3c", "#7a4a2c");
      dBox(x0 + .08, y0 + .13, 8, x1 - .08, y1 - .13, 10, "#b97a4c", "#a86a44", "#8f5a3c");
      const p = dP(x1 - .1, (y0 + y1) / 2, 7); dpx(Math.round(p[0]), Math.round(p[1]), "#f5c542");
      break; }
    case "cushion": dBox(x0 + .12, y0 + .12, 0, x1 - .12, y1 - .12, 3.5, "#e8a0b4", "#d9889e", "#c27389"); break;
    case "petbed": {
      dBox(x0 + .08, y0 + .08, 0, x1 - .08, y1 - .08, 4.5, "#c9b6e8", "#b39fd6", "#9c88c0");
      dBox(x0 + .22, y0 + .22, 4.5, x1 - .22, y1 - .22, 5, "#fff1d6", "#ecdcc2", "#d8c5a8", false);
      break; }
    case "plant": {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      dBox(cx - .25, cy - .25, 0, cx + .25, cy + .25, 7, "#a24f2e", "#c8643c", "#a24f2e");
      const pb = dP(cx, cy, 8); [[-7,-2],[-4,-7],[0,-10],[4,-6],[6,-1],[-1,-4],[2,-13],[-6,-10],[3,-2]].forEach(([dx, dy], k) => { const x = Math.round(pb[0]) + dx, y = Math.round(pb[1]) + dy;
        dctx.fillStyle = DV.OL; dctx.fillRect(x - 1, y - 1, 5, 4); dctx.fillStyle = k % 2 ? "#3f9a50" : "#5fbf6a"; dctx.fillRect(x, y, 3, 2); dpx(x + 1, y, "#8fdc84"); });
      break; }
    case "cauldron": {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      dBox(cx - .32, cy - .32, 2, cx + .32, cy + .32, 10, "#4a4458", "#3b3548", "#2f2a3b");
      dBox(cx - .26, cy - .26, 10, cx + .26, cy + .26, 10.5, "#7fd18a", "#6cc28a", "#5aa877", false);
      const b = dP(cx, cy, 13); dpx(Math.round(b[0]) - 2, Math.round(b[1]), "#b9f5a0"); dpx(Math.round(b[0]) + 2, Math.round(b[1]) - 2, "#b9f5a0");
      [[-.25, -.25], [.17, .17]].forEach(([a, c]) => dBox(cx + a, cy + c, 0, cx + a + .08, cy + c + .08, 2, "#2f2a3b", "#2f2a3b", "#2f2a3b", false));
      break; }
  }
}
function dormHull(it){   // 바닥 가구가 화면에서 차지하는 모양 (누르기 판정)
  const F = FURN[it.id], [w, d] = furnDims(it), h = F.h || 4, x0 = it.x, y0 = it.y, x1 = it.x + w, y1 = it.y + d;
  return [dP(x0, y0, h), dP(x1, y0, h), dP(x1, y0, 0), dP(x1, y1, 0), dP(x0, y1, 0), dP(x0, y1, h)];
}
function dormDraw(){
  const cv = document.getElementById("dorm-cv"); if (!cv || !me) return;
  dctx = cv.getContext("2d"); dctx.clearRect(0, 0, cv.width, cv.height);
  const R = myRoom();
  dormDrawRoom();
  R.items.filter(it => FURN[it.id].kind === "wall").forEach(dormDrawWall);
  R.items.filter(it => FURN[it.id].kind === "garland").forEach(dormDrawGarland);
  R.items.filter(it => FURN[it.id].kind === "floor").sort((a, b) => { const [aw, ad] = furnDims(a), [bw, bd] = furnDims(b); return (a.x + aw / 2 + a.y + ad / 2) - (b.x + bw / 2 + b.y + bd / 2); }).forEach(dormDrawFloor);
  // 고른 가구 표시
  const s = R.items.find(it => it.u === dorm.sel);
  if (s){ const F = FURN[s.id];
    if (F.kind === "floor" || F.kind === "rug"){ const [w, d] = furnDims(s); [[dP(s.x,s.y,0),dP(s.x+w,s.y,0)],[dP(s.x+w,s.y,0),dP(s.x+w,s.y+d,0)],[dP(s.x+w,s.y+d,0),dP(s.x,s.y+d,0)],[dP(s.x,s.y+d,0),dP(s.x,s.y,0)]].forEach(([a, b]) => dLine(a, b, "#7ee0ff")); }
    else if (F.kind === "wall") dWallFrame(s.side, s.s, s.s + F.s, F.z0 - 2, F.z1 + 2, "#7ee0ff");
    else { const p = dW(s.side, 3, DORM_WH - 3); dLine(dW(s.side, .2, DORM_WH - 2), dW(s.side, 5.8, DORM_WH - 2), "#7ee0ff"); } }
  // 채도를 조금 낮춰 차분한 톤으로
  const im = dctx.getImageData(0, 0, cv.width, cv.height), px = im.data, S = .32;
  for (let k = 0; k < px.length; k += 4){ if (!px[k + 3]) continue; const l = .3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2]; px[k] += (l - px[k]) * S; px[k + 1] += (l - px[k + 1]) * S; px[k + 2] += (l - px[k + 2]) * S; }
  dctx.putImageData(im, 0, 0);
}

/* ---- 누르기: 캔버스 좌표 → 가구 / 바닥 칸 / 벽 칸 ---- */
function dormHit(i, j){
  const R = myRoom();
  const floors = R.items.filter(it => FURN[it.id].kind === "floor").sort((a, b) => { const [aw, ad] = furnDims(a), [bw, bd] = furnDims(b); return (b.x + bw / 2 + b.y + bd / 2) - (a.x + aw / 2 + a.y + ad / 2); });
  for (const it of floors) if (dIn(dormHull(it), i, j)) return { item:it };
  for (const it of R.items.filter(it => FURN[it.id].kind === "wall")){ const F = FURN[it.id]; if (dIn([dW(it.side,it.s,F.z0-2), dW(it.side,it.s+F.s,F.z0-2), dW(it.side,it.s+F.s,F.z1+2), dW(it.side,it.s,F.z1+2)], i, j)) return { item:it }; }
  if (dIn([dP(0,0,0), dP(6,0,0), dP(6,6,0), dP(0,6,0)], i, j)){ const [x, y] = dTopUV(i, j, 0), tx = Math.floor(x), ty = Math.floor(y);
    const rug = R.items.find(it => FURN[it.id].kind === "rug" && (() => { const [w, d] = furnDims(it); return tx >= it.x && ty >= it.y && tx < it.x + w && ty < it.y + d; })());
    return { tile:[Math.max(0, Math.min(5, tx)), Math.max(0, Math.min(5, ty))], rug }; }
  for (const side of ["R", "L"]){ const poly = side === "R" ? [dP(0,0,0), dP(6,0,0), dP(6,0,DORM_WH), dP(0,0,DORM_WH)] : [dP(0,0,0), dP(0,6,0), dP(0,6,DORM_WH), dP(0,0,DORM_WH)];
    if (dIn(poly, i, j)){ const [u, z] = dWU(side, i, j); const gar = z > DORM_WH - 10 ? R.items.find(it => FURN[it.id].kind === "garland" && it.side === side) : null; return gar ? { item:gar } : { wall:side, s:Math.max(0, Math.min(5, Math.floor(u))) }; } }
  return null;
}
function dormTileAt(i, j){ if (!dIn([dP(0,0,0), dP(6,0,0), dP(6,6,0), dP(0,6,0)], i, j)) return null; const [x, y] = dTopUV(i, j, 0); return [Math.max(0, Math.min(5, Math.floor(x))), Math.max(0, Math.min(5, Math.floor(y)))]; }
function dormWallAt(i, j){ for (const side of ["R", "L"]){ const poly = side === "R" ? [dP(0,0,0), dP(6,0,0), dP(6,0,DORM_WH), dP(0,0,DORM_WH)] : [dP(0,0,0), dP(0,6,0), dP(0,6,DORM_WH), dP(0,0,DORM_WH)];
  if (dIn(poly, i, j)){ const [u] = dWU(side, i, j); return { side, s:Math.max(0, Math.min(5, Math.floor(u))) }; } } return null; }
function dormClickCanvas(ev){
  const cv = ev.target, r = cv.getBoundingClientRect(), i = (ev.clientX - r.left) / r.width * cv.width, j = (ev.clientY - r.top) / r.height * cv.height;
  const R = myRoom(), h = dormHit(i, j);
  if (!dorm.edit){ if (h && h.item) toast(`${FURN[h.item.id].name} · 아늑함 +${FURN[h.item.id].pts}`); return; }
  if (dorm.pick){   // 보관함에서 고른 가구(또는 옮기는 가구)를 놓는다
    const id = dorm.pick.id, F = FURN[id], moving = dorm.pick.move ? R.items.find(it => it.u === dorm.pick.move) : null;
    // 놓을 때는 가구에 가려진 곳이라도 누른 자리의 바닥 칸·벽 칸을 그대로 쓴다
    let it = null;
    if (F.kind === "floor" || F.kind === "rug"){ const t = dormTileAt(i, j); if (!t){ toast("바닥 칸을 눌러 주세요."); return; }
      const [w, d] = furnDims({ id, r:dorm.pick.r || 0 }); it = { id, x:Math.min(t[0], DORM_N - w), y:Math.min(t[1], DORM_N - d), r:dorm.pick.r || 0 }; }
    else { const wl = dormWallAt(i, j); if (!wl){ toast("벽을 눌러 주세요."); return; } it = F.kind === "garland" ? { id, side:wl.side } : { id, side:wl.side, s:Math.min(wl.s, DORM_N - F.s) }; }
    if (!dormFree(it, moving)){ toast("다른 가구와 겹쳐요. 빈 곳을 골라 주세요."); return; }
    if (moving){ Object.assign(moving, it); dorm.sel = moving.u; }
    else { R.inv[id]--; if (R.inv[id] <= 0) delete R.inv[id]; it.u = ++R.seq; R.items.push(it); dorm.sel = it.u; }
    dorm.pick = null; save(); render(); return;
  }
  dorm.sel = h && h.item ? h.item.u : (h && h.rug ? h.rug.u : null); render();
}
function dormAction(a, id){
  const R = myRoom(), sel = R.items.find(it => it.u === dorm.sel);
  if (a === "edit"){ dorm.edit = !dorm.edit; dorm.pick = null; dorm.sel = null; }
  else if (a === "tab"){ dorm.tab = id; }
  else if (a === "pick"){ if (!(R.inv[id] > 0)) return; dorm.pick = { id, r:0 }; dorm.sel = null; }
  else if (a === "cancel"){ dorm.pick = null; }
  else if (a === "rot" && dorm.pick){ dorm.pick.r = dorm.pick.r ? 0 : 1; }
  else if (a === "rot" && sel){ const F = FURN[sel.id]; if (F.kind !== "floor" && F.kind !== "rug") return; const t = { ...sel, r:sel.r ? 0 : 1 }; const [w, d] = furnDims(t); t.x = Math.min(t.x, DORM_N - w); t.y = Math.min(t.y, DORM_N - d);
    if (!dormFree(t, sel)){ toast("돌리면 다른 가구와 겹쳐요."); return; } Object.assign(sel, t); save(); }
  else if (a === "move" && sel){ dorm.pick = { id:sel.id, r:sel.r || 0, move:sel.u }; }
  else if (a === "store" && sel){ R.items = R.items.filter(it => it !== sel); R.inv[sel.id] = (R.inv[sel.id] || 0) + 1; dorm.sel = null; save(); }
  else if (a === "make"){ dormMake(id); return; }
  render();
}
function dormCost(F){ const parts = []; for (const k in F.need || {}) parts.push(`${MATS[k].name} ${F.need[k]}`); for (const k in F.crops || {}) parts.push(`${SEEDS[k].name} ${F.crops[k]}`); if (F.gold) parts.push(`금화 ${F.gold}`); return parts.join(" · "); }
function dormCanMake(F){
  for (const k in F.need || {}) if (matCount(k) < F.need[k]) return false;
  const crops = (me.farm && me.farm.crops) || {}; for (const k in F.crops || {}) if ((crops[k] || 0) < F.crops[k]) return false;
  return (me.gold || 0) >= (F.gold || 0);
}
function dormMake(id){
  const F = FURN[id]; if (!F || !dormCanMake(F)){ toast("재료나 금화가 모자라요."); return; }
  for (const k in F.need || {}) me.mats[k] -= F.need[k];
  if (F.crops){ const c = farm().crops; for (const k in F.crops) c[k] -= F.crops[k]; }
  me.gold -= F.gold || 0;
  const R = myRoom(); R.inv[id] = (R.inv[id] || 0) + 1; bump("furnMake");
  pushLog(`공방: ${F.name} 만들기`); save(); render(); toast(`🔨 ${F.name}을(를) 만들었어요. 보관함에 들어갔어요.`);
}

/* ---- 화면 ---- */
function dormPanel(){
  const R = myRoom(), cozy = roomCozy(), sel = R.items.find(it => it.u === dorm.sel);
  requestAnimationFrame(dormDraw);
  const tags = new Set(R.items.map(it => FURN[it.id].tag).filter(Boolean)), basics = [["bed","침대"],["light","조명"],["rug","러그"]];
  const kindName = { floor:"가구", rug:"러그", wall:"벽 장식", garland:"벽 장식" };
  let edit = "";
  if (dorm.edit){
    const inv = FURN_ORDER.filter(id => R.inv[id] > 0);
    edit = `<div class="stack" style="gap:8px">
      ${dorm.pick ? `<div class="notice" style="font-size:13px"><b style="color:var(--brass);font-weight:600">${FURN[dorm.pick.id].name}</b> · ${FURN[dorm.pick.id].kind === "floor" || FURN[dorm.pick.id].kind === "rug" ? "놓을 바닥 칸을 눌러 주세요" : "걸 벽을 눌러 주세요"}
        <div class="row" style="gap:6px;margin-top:6px">${FURN[dorm.pick.id].kind === "floor" || FURN[dorm.pick.id].kind === "rug" ? `<button class="btn mini" data-dorm="rot">↻ 돌리기 (${dorm.pick.r ? "가로" : "세로"})</button>` : ""}<button class="btn mini" data-dorm="cancel">그만두기</button></div></div>`
      : sel ? `<div class="notice" style="font-size:13px"><b style="color:var(--brass);font-weight:600">${FURN[sel.id].name}</b> <span class="muted">· 아늑함 +${FURN[sel.id].pts}</span>
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${FURN[sel.id].kind === "floor" || FURN[sel.id].kind === "rug" ? `<button class="btn mini" data-dorm="rot">↻ 돌리기</button>` : ""}<button class="btn mini" data-dorm="move">옮기기</button><button class="btn mini" data-dorm="store">보관함에 넣기</button></div></div>`
      : `<div class="muted" style="font-size:12.5px">방의 가구를 누르면 돌리거나 옮길 수 있어요. 보관함의 가구를 고르면 방에 놓을 수 있어요.</div>`}
      <div class="row" style="gap:6px"><button class="pick" data-dorm="tab" data-id="inv" aria-pressed="${dorm.tab === "inv"}">📦 보관함${inv.length ? ` ${inv.reduce((a, id) => a + R.inv[id], 0)}` : ""}</button><button class="pick" data-dorm="tab" data-id="make" aria-pressed="${dorm.tab === "make"}">🔨 가구 만들기</button></div>
      ${dorm.tab === "inv"
        ? (inv.length ? `<div class="dormgrid">${inv.map(id => `<button class="pick" data-dorm="pick" data-id="${id}" aria-pressed="${dorm.pick && dorm.pick.id === id && !dorm.pick.move}"><b style="font-weight:600">${FURN[id].name}</b> <span class="muted">×${R.inv[id]}</span><br><span class="muted" style="font-size:12px">${kindName[FURN[id].kind]} · 아늑함 +${FURN[id].pts}</span></button>`).join("")}</div>`
          : `<div class="muted" style="font-size:12.5px">보관함이 비어 있어요. 「가구 만들기」에서 만들거나, 방의 가구를 보관함에 넣을 수 있어요.</div>`)
        : `<div class="dormgrid">${FURN_ORDER.map(id => { const F = FURN[id], ok = dormCanMake(F); return `<div class="pick" style="cursor:default"><b style="font-weight:600">${F.name}</b> <span class="muted" style="font-size:12px">· ${kindName[F.kind]} · 아늑함 +${F.pts}${furnOwned(id) ? ` · 가진 것 ${furnOwned(id)}` : ""}</span>
            <div class="muted" style="font-size:12px;margin:2px 0 6px">${dormCost(F)}</div><button class="btn mini${ok ? " primary" : ""}" data-dorm="make" data-id="${id}" ${ok ? "" : "disabled"}>만들기</button></div>`; }).join("")}</div>`}
    </div>`;
  }
  return `<div class="panel stack" id="dorm-panel">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span class="label">🏠 내 방</span>
      <button class="btn mini${dorm.edit ? " primary" : ""}" data-dorm="edit">${dorm.edit ? "꾸미기 끝내기" : "🛋️ 꾸미기"}</button>
    </div>
    <div class="dormview"><canvas id="dorm-cv" width="210" height="165" aria-label="내 방 그림"></canvas></div>
    <div class="stack" style="gap:4px">
      <div class="row" style="justify-content:space-between;font-size:12.5px"><span>아늑함 <b class="num" style="color:var(--brass)">${cozy}</b> / ${DORM_COZY_MAX}</span><span class="muted">꿈결 경험치 +${Math.round(roomCozyBonus() * 1000) / 10}%</span></div>
      <div class="gauge"><i style="width:${cozy}%;background:var(--brass)"></i></div>
      <div class="muted" style="font-size:12px">기본 갖춤 ${basics.map(([t, n]) => `${tags.has(t) ? "✓" : "·"} ${n}`).join("  ")} ${basics.every(([t]) => tags.has(t)) ? "· 보너스 +5" : "· 셋 다 놓으면 +5"} · 같은 가구는 두 번째부터 절반만 쳐요</div>
    </div>
    ${edit}
  </div>`;
}
document.addEventListener("click", ev => {
  if (!me) return;
  if (ev.target && ev.target.id === "dorm-cv"){ dormClickCanvas(ev); return; }
  const b = ev.target.closest && ev.target.closest("[data-dorm]"); if (!b || b.disabled) return;
  dormAction(b.dataset.dorm, b.dataset.id);
});
