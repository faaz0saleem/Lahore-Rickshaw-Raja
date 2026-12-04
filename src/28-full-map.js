/* ================= full map ================= */
const BM = { cx: 0, cz: 0, s: .3, ptrs: new Map(), raf: 0, last: null };
function mapOpen(on) {
  if (on && state !== 'play') return; if (!on && state !== 'map') return;
  state = on ? 'map' : 'play'; $('mapView').hidden = !on; for (const k in keys) keys[k] = 0;
  if (on) { BM.cx = P.x; BM.cz = P.z; BM.s = .32; sizeBigMap(); drawBigMap(); const { main, sub } = areaAt(P.x, P.z); $('mapWhere').innerHTML = ''; const b = document.createElement('b'); b.textContent = main ? areaLabel(main) : 'Lahore'; $('mapWhere').append(b, document.createTextNode((sub ? areaLabel(sub) + ' · ' : '') + (roadNameShown.split('|')[0] || 'You are here'))); }
  else canvas.focus();
}
function sizeBigMap() { const cv = $('bigmap'), d = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); cv._dpr = d; }
function queueMap() { if (!BM.raf) BM.raf = requestAnimationFrame(() => { BM.raf = 0; drawBigMap(); }); }
const MAPROAD = { 1: ['#ffd27a', 1.5], 2: ['#f6d79a', 1.35], 3: ['#efdcb6', 1.2], 4: ['#e4d5bd', 1], 5: ['#b8ab98', .85], 6: ['#9d9386', .8], 7: ['#8c847a', .75], 8: ['#c9b89c', .8], 10: ['#a06a6a', .6] };
function drawBigMap() {
  const cv = $('bigmap'), x = cv.getContext('2d'), W = cv.width, H = cv.height, d = cv._dpr || 1, s = BM.s * d;
  const T = (wx, wz) => [(wx - BM.cx) * s + W / 2, (wz - BM.cz) * s + H / 2];
  x.fillStyle = '#1a1429'; x.fillRect(0, 0, W, H);
  const [bx0, bz0] = T(XMIN, ZMIN), [bx1, bz1] = T(XMAX, ZMAX); x.fillStyle = '#2a2240'; x.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0);
  const hw = W / 2 / s, hh = H / 2 / s, vx0 = BM.cx - hw, vx1 = BM.cx + hw, vz0 = BM.cz - hh, vz1 = BM.cz + hh;
  for (const lm of mmLand) { if (lm.cx + lm.r < vx0 || lm.cx - lm.r > vx1 || lm.cz + lm.r < vz0 || lm.cz - lm.r > vz1) continue; x.fillStyle = lm.t === 4 ? '#2f6f9a' : lm.t === 5 ? '#3a3150' : lm.t === 2 ? '#3f4a35' : '#2f5a3e'; x.beginPath(); for (const [px, pz] of lm.pts) { const [X, Z] = T(px, pz); x.lineTo(X, Z); } x.fill(); }
  const sc = BM.s, maxCode = sc < .09 ? 3 : sc < .16 ? 4 : sc < .35 ? 6 : 8;
  const cx0 = clamp(Math.floor((vx0 - XMIN) / CH), 0, GX - 1), cx1 = clamp(Math.floor((vx1 - XMIN) / CH), 0, GX - 1), cz0 = clamp(Math.floor((vz0 - ZMIN) / CH), 0, GZ - 1), cz1 = clamp(Math.floor((vz1 - ZMIN) / CH), 0, GZ - 1);
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const pass of [0, 1]) for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) for (const e of inChunk(R.bin, cz * GX + cx)) {
    const code = R.ec[e]; if (code === 9 || (code > maxCode && code !== 10)) continue; if ((pass === 1) !== (code <= 4)) continue;
    const st = MAPROAD[code] || MAPROAD[6]; x.strokeStyle = st[0]; x.lineWidth = Math.max(1.2 * d, R.ew[e] * s * st[1]); x.beginPath();
    for (let i = R.eo[e]; i < R.eo[e + 1]; i++) { const [X, Z] = T(R.pts[i * 2], R.pts[i * 2 + 1]); if (i === R.eo[e]) x.moveTo(X, Z); else x.lineTo(X, Z); } x.stroke();
  }
  const tgt = MS.state === 'seek' ? MS.pick : MS.state === 'ride' ? MS.dest : null;
  if (tgt && MS.route && MS.route.pts.length) { x.strokeStyle = MS.state === 'seek' ? '#f4a91c' : '#ff4f8b'; x.lineWidth = 5 * d; x.setLineDash([12 * d, 8 * d]); x.beginPath(); const [X0, Z0] = T(P.x, P.z); x.moveTo(X0, Z0); for (const [px, pz] of MS.route.pts) { const [X, Z] = T(px, pz); x.lineTo(X, Z); } const [X1, Z1] = T(tgt.x, tgt.z); x.lineTo(X1, Z1); x.stroke(); x.setLineDash([]); }
  const boxes = [], fits = (bx, bz, bw, bh) => { for (const q of boxes) if (bx < q[0] + q[2] && bx + bw > q[0] && bz < q[1] + q[3] && bz + bh > q[1]) return false; boxes.push([bx, bz, bw, bh]); return true; };
  const label = (txt, ur, X, Z, size, col, bold) => { x.font = `${bold ? 700 : 600} ${size * d}px Hind, sans-serif`; const w2 = x.measureText(txt).width; if (!fits(X - w2 / 2 - 4, Z - size * d, w2 + 8, size * d * (ur ? 2.3 : 1.3))) return; x.textAlign = 'center'; x.lineWidth = 4 * d; x.strokeStyle = 'rgba(20,14,34,.9)'; x.strokeText(txt, X, Z); x.fillStyle = col; x.fillText(txt, X, Z); if (ur) { x.font = `${(size - 2) * d}px ${URDU}`; x.direction = 'rtl'; x.strokeText(ur, X, Z + size * d * 1.15); x.fillText(ur, X, Z + size * d * 1.15); x.direction = 'ltr'; } };
  for (const dd of DEST) { const [X, Z] = T(dd.x, dd.z); if (X < -40 || Z < -40 || X > W + 40 || Z > H + 40) continue; x.fillStyle = '#7fd1ff'; x.strokeStyle = '#130e22'; x.lineWidth = 2.5 * d; x.beginPath(); x.arc(X, Z, 6 * d, 0, 7); x.fill(); x.stroke(); label(dd.n, sc > .12 ? dd.ur : '', X, Z - 12 * d, 14, '#bfe8ff', true); }
  for (const a of AREAS) { if (a.k !== 1 && sc < .4) continue; if (a.cx < vx0 || a.cx > vx1 || a.cz < vz0 || a.cz > vz1) continue; const [X, Z] = T(a.cx, a.cz); label((a.en || a.ur).toUpperCase(), a.en ? a.ur : '', X, Z, a.k === 1 ? 15 : 12, a.k === 1 ? '#fbf1dc' : '#d9cfe8', a.k === 1); }
  if (sc > .25) for (const q of AREA_PTS) { if (q.x < vx0 || q.x > vx1 || q.z < vz0 || q.z > vz1) continue; const [X, Z] = T(q.x, q.z); label(q.en || q.ur, '', X, Z, 11, '#b9adc9', false); }
  for (const st of STN.list) { const [X, Z] = T(st.x, st.z); if (X < -20 || Z < -20 || X > W + 20 || Z > H + 20) continue; drawFuelIcon(x, X, Z, (BM.s > .5 ? 8 : 5.5) * d, BRANDS[st.brand].col); }
  if (tgt) { const [X, Z] = T(tgt.x, tgt.z); x.fillStyle = MS.state === 'seek' ? '#f4a91c' : '#ff4f8b'; x.beginPath(); x.arc(X, Z, 10 * d, 0, 7); x.fill(); x.strokeStyle = '#130e22'; x.lineWidth = 3 * d; x.stroke(); }
  { const [X, Z] = T(P.x, P.z); x.save(); x.translate(X, Z); x.rotate(-P.h + Math.PI); x.fillStyle = '#fbf1dc'; x.strokeStyle = '#130e22'; x.lineWidth = 3 * d; x.beginPath(); x.moveTo(0, -16 * d); x.lineTo(11 * d, 13 * d); x.lineTo(0, 7 * d); x.lineTo(-11 * d, 13 * d); x.closePath(); x.stroke(); x.fill(); x.restore(); x.font = `700 ${12 * d}px Hind, sans-serif`; x.textAlign = 'center'; x.lineWidth = 4 * d; x.strokeStyle = 'rgba(20,14,34,.9)'; x.strokeText('YOU', X, Z + 30 * d); x.fillStyle = '#fbf1dc'; x.fillText('YOU', X, Z + 30 * d); }
  const bar = 1000 * s, [lx, lz] = [W - 24 * d - bar, H - 70 * d]; x.fillStyle = 'rgba(251,241,220,.8)'; x.fillRect(lx, lz, bar, 3 * d); x.font = `600 ${11 * d}px Hind, sans-serif`; x.textAlign = 'right'; x.fillText('1 km', W - 24 * d, lz - 6 * d);
}
function zoomMap(f, px, pz) { const cv = $('bigmap'), d = cv._dpr || 1, ns = clamp(BM.s * f, .045, 2.2); if (px !== undefined) { const wx = BM.cx + (px * d - cv.width / 2) / (BM.s * d), wz = BM.cz + (pz * d - cv.height / 2) / (BM.s * d); BM.cx = wx - (px * d - cv.width / 2) / (ns * d); BM.cz = wz - (pz * d - cv.height / 2) / (ns * d); } BM.s = ns; queueMap(); }
{
  const cv = $('bigmap');
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); BM.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', e => {
    const p0 = BM.ptrs.get(e.pointerId); if (!p0) return;
    if (BM.ptrs.size === 1) { BM.cx -= (e.clientX - p0.x) / BM.s; BM.cz -= (e.clientY - p0.y) / BM.s; queueMap(); }
    else if (BM.ptrs.size === 2) { const [a, b] = [...BM.ptrs.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y); BM.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); const [a2, b2] = [...BM.ptrs.values()]; const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y); if (d0 > 0) zoomMap(d1 / d0, (a2.x + b2.x) / 2, (a2.y + b2.y) / 2); return; }
    BM.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const up = e => { BM.ptrs.delete(e.pointerId); cv.style.cursor = 'grab'; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomMap(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY); }, { passive: false });
  $('mZoomIn').onclick = () => zoomMap(1.5); $('mZoomOut').onclick = () => zoomMap(1 / 1.5);
  $('mCentre').onclick = () => { BM.cx = P.x; BM.cz = P.z; queueMap(); }; $('mClose').onclick = () => mapOpen(false);
  addEventListener('resize', () => { if (state === 'map') { sizeBigMap(); drawBigMap(); } });
}

