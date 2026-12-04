/* ================= HUD ================= */
const fmtRs = v => 'Rs ' + Math.round(v).toLocaleString('en-US');
function hudWallet() { $('money').textContent = fmtRs(money); $('rides').textContent = rides; $('rating').textContent = rides ? (ratingSum / rides).toFixed(1) : '5.0'; $('pMoney').textContent = fmtRs(money); $('pBest').textContent = fmtRs(settings.best); }
function hudMission() {
  const who = $('mWho'), dest = $('mDest'), ur = $('mUr'), tm = $('mTimer');
  if (MS.state === 'seek') { who.textContent = `${MS.who} is waiting`; dest.textContent = 'Pick up at the marigold beam'; ur.textContent = 'سواری انتظار کر رہی ہے'; tm.innerHTML = ''; }
  else if (MS.state === 'ride') { who.textContent = `${MS.who} · fare ${fmtRs(MS.fare)}`; dest.textContent = MS.dest.n; ur.textContent = MS.dest.ur; }
  else { who.textContent = 'Between sawaris'; dest.textContent = 'Cruise for a minute'; ur.textContent = 'اگلی سواری آ رہی ہے'; tm.innerHTML = ''; }
}
let toastT = 0;
function say(who, line, en) { $('tWho').textContent = who; $('tLine').textContent = line; $('tEn').textContent = en || ''; $('toast').classList.add('show'); toastT = 4.6; }
const mm = $('minimap'), mmx = mm.getContext('2d');
const MMCOL = { 1: '#f0d79a', 2: '#efd9a8', 3: '#e9dcc0', 4: '#dccfb8', 5: '#b9ad9c', 6: '#a69c8f', 7: '#958c82', 8: '#c9b89c', 9: '#6f8a5a', 10: '#8a5a5a' };
function drawMinimap(t) {
  const S = 368, sc = S / 620, cx = P.x, cz = P.z;
  mmx.save(); mmx.clearRect(0, 0, S, S); mmx.beginPath(); mmx.arc(S / 2, S / 2, S / 2, 0, 7); mmx.clip();
  mmx.fillStyle = '#211a33'; mmx.fillRect(0, 0, S, S);
  const T = (x, z) => [(x - cx) * sc + S / 2, (z - cz) * sc + S / 2];
  for (const lm of mmLand) { if (Math.abs(lm.cx - cx) > lm.r + 400 || Math.abs(lm.cz - cz) > lm.r + 400) continue; mmx.fillStyle = lm.t === 4 ? '#2f6f9a' : lm.t === 5 ? '#3b3350' : '#2f5a3e'; mmx.beginPath(); for (const [x, z] of lm.pts) { const [X, Z] = T(x, z); mmx.lineTo(X, Z); } mmx.fill(); }
  mmx.lineCap = 'round'; mmx.lineJoin = 'round';
  const cands = chunksAround(cx, cz, 440);
  for (const pass of [0, 1]) for (const [c] of cands) for (const e of inChunk(R.bin, c)) {
    const code = R.ec[e]; if (code >= 9 && code !== 10) continue; if ((pass === 1) !== (code <= 4)) continue;
    mmx.strokeStyle = MMCOL[code] || '#999'; mmx.lineWidth = Math.max(1.4, R.ew[e] * sc * (code <= 4 ? 1.1 : .9)); mmx.beginPath();
    for (let i = R.eo[e]; i < R.eo[e + 1]; i++) { const [X, Z] = T(R.pts[i * 2], R.pts[i * 2 + 1]); if (i === R.eo[e]) mmx.moveTo(X, Z); else mmx.lineTo(X, Z); } mmx.stroke();
  }
  for (const s of STN.list) { if (Math.abs(s.x - cx) > 330 || Math.abs(s.z - cz) > 330) continue; const [X, Z] = T(s.x, s.z); drawFuelIcon(mmx, X, Z, 10, BRANDS[s.brand].col); }
  const tgt = MS.state === 'seek' ? MS.pick : MS.state === 'ride' ? MS.dest : null;
  if (tgt) {
    const col = MS.state === 'seek' ? '#f4a91c' : '#ff4f8b';
    if (MS.route && MS.route.pts.length) { mmx.strokeStyle = col; mmx.lineWidth = 6; mmx.setLineDash([10, 7]); mmx.beginPath(); const [X0, Z0] = T(P.x, P.z); mmx.moveTo(X0, Z0); for (const [x, z] of MS.route.pts) { const [X, Z] = T(x, z); mmx.lineTo(X, Z); } const [X1, Z1] = T(tgt.x, tgt.z); mmx.lineTo(X1, Z1); mmx.stroke(); mmx.setLineDash([]); }
    let [X, Z] = T(tgt.x, tgt.z); const dx = X - S / 2, dz = Z - S / 2, d = Math.hypot(dx, dz); if (d > S / 2 - 14) { X = S / 2 + dx / d * (S / 2 - 14); Z = S / 2 + dz / d * (S / 2 - 14); }
    mmx.fillStyle = col; mmx.beginPath(); mmx.arc(X, Z, 9 + Math.sin(t * 5) * 2, 0, 7); mmx.fill(); mmx.strokeStyle = '#130e22'; mmx.lineWidth = 3; mmx.stroke();
  }
  mmx.save(); mmx.translate(S / 2, S / 2); mmx.rotate(-P.h + Math.PI); mmx.fillStyle = '#fbf1dc'; mmx.strokeStyle = '#130e22'; mmx.lineWidth = 3;
  mmx.beginPath(); mmx.moveTo(0, -13); mmx.lineTo(9, 10); mmx.lineTo(0, 5); mmx.lineTo(-9, 10); mmx.closePath(); mmx.stroke(); mmx.fill(); mmx.restore();
  mmx.fillStyle = 'rgba(251,241,220,.85)'; mmx.font = '700 22px Hind, sans-serif'; mmx.textAlign = 'center'; mmx.fillText('N', S / 2, 26);
  mmx.restore();
}
let mmLand = [];
function buildMinimapLand() {
  let o = 0, r = 0;
  for (let i = 0; i < LND.t.length; i++) {
    const t = LND.t[i]; let ring0 = null;
    for (let j = 0; j < LND.k[i]; j++) { const n = LND.rk[r++]; if (j === 0) { ring0 = []; for (let k = 0; k < n; k++) ring0.push([LND.xy[(o + k) * 2], LND.xy[(o + k) * 2 + 1]]); } o += n; }
    if (!ring0 || t === 3) continue; let mx = 0, mz = 0, rad = 0; for (const [x, z] of ring0) { mx += x; mz += z; } mx /= ring0.length; mz /= ring0.length; for (const [x, z] of ring0) rad = Math.max(rad, Math.hypot(x - mx, z - mz));
    mmLand.push({ t, pts: ring0, cx: mx, cz: mz, r: rad });
  }
}
const sp = $('speedo'), spx = sp.getContext('2d');
function drawSpeedo(kmh) {
  const S = 276, c = S / 2, r = 104; spx.clearRect(0, 0, S, S); const a0 = Math.PI * .75, a1 = Math.PI * 2.25, f = clamp(kmh / 80, 0, 1);
  spx.lineCap = 'round'; spx.lineWidth = 14; spx.strokeStyle = 'rgba(251,241,220,.14)'; spx.beginPath(); spx.arc(c, c, r, a0, a1); spx.stroke();
  const g = spx.createLinearGradient(0, S, S, 0); g.addColorStop(0, '#22a06b'); g.addColorStop(.6, '#f4a91c'); g.addColorStop(1, '#e2366f'); spx.strokeStyle = g; spx.beginPath(); spx.arc(c, c, r, a0, a0 + (a1 - a0) * f); spx.stroke();
  spx.fillStyle = 'rgba(251,241,220,.5)'; for (let k = 0; k <= 8; k++) { const a = a0 + (a1 - a0) * k / 8; spx.fillRect(c + Math.cos(a) * (r - 24) - 2, c + Math.sin(a) * (r - 24) - 2, 4, 4); }
  spx.fillStyle = '#fbf1dc'; spx.textAlign = 'center'; spx.font = '600 64px "IBM Plex Mono", monospace'; spx.fillText(String(Math.round(kmh)), c, c + 16);
  spx.fillStyle = 'rgba(195,184,212,.9)'; spx.font = '600 20px Hind, sans-serif'; spx.fillText('KM/H', c, c + 52);
}
let roadNameShown = '';
function updateRoadName() {
  const ne = nearestEdge(P.x, P.z, 8, 0); let name = '';
  if (ne && ne.d < R.ew[ne.e] / 2 + 4 && R.en[ne.e] !== 65535) name = R.names[R.en[ne.e]] || '';
  const kmh = isTouch ? Math.round(Math.abs(P.speed) * 3.6) + ' km/h' : '', key = name + '|' + kmh;
  if (key === roadNameShown) return; roadNameShown = key; const el = $('roadName');
  if (!name && !kmh) { el.hidden = true; return; }
  el.hidden = false; el.innerHTML = '';
  if (kmh) { const k = document.createElement('b'); k.textContent = kmh + (name ? ' · ' : ''); k.style.fontVariantNumeric = 'tabular-nums'; el.appendChild(k); }
  if (name) { const isUr = /[\u0600-\u06FF]/.test(name); const sp2 = document.createElement('span'); if (isUr) { sp2.className = 'u'; sp2.lang = 'ur'; sp2.dir = 'rtl'; } sp2.textContent = name; el.appendChild(sp2); }
}

