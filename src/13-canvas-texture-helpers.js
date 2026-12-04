/* ================= canvas texture helpers ================= */
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
function tex(c, srgb = true, repeat = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; return t; }
function grain(x, w, h, amt) { const id = x.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (rnd() - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(id, 0, 0); }
function blob(x, cx, cy, r) { x.beginPath(); for (let a = 0; a <= 6.3; a += .5) { const r2 = r * (0.7 + rnd() * .5); x.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); } x.fill(); }
const URDU = '"Noto Nastaliq Urdu","Noto Naskh Arabic","Geeza Pro",serif';
const DISP = '"Yatra One","Hind",sans-serif';
function fitText(x, txt, maxW, size, fam, weight = '') { let s = size; do { x.font = `${weight} ${s}px ${fam}`; s -= 2; } while (x.measureText(txt).width > maxW && s > 10); }
function winPath(x, wx, wy, ww, wh, arch, ins = 0) {
  x.beginPath(); const x0 = wx + ins, x1 = wx + ww - ins, y1 = wy + wh - ins;
  if (arch) { const r = ww / 2 - ins, cy = wy + ww / 2; x.moveTo(x0, y1); x.lineTo(x0, cy); x.arc(wx + ww / 2, cy, Math.max(1, r), Math.PI, 0); x.lineTo(x1, y1); x.closePath(); }
  else x.rect(x0, wy + ins, x1 - x0, y1 - wy - ins);
}
const warmC = () => pick(['#ffcf86', '#ffc06a', '#ffe0ae', '#fff0cc']), coolC = () => pick(['#eaf4ff', '#d7e9ff', '#f5f9ff']);

/* ---- world texture layers (drawn in a 512 design space, scaled to the layer size) ---- */
const LAYER = { old: 0, haveli: 1, plaster: 2, plaster2: 3, colonial: 4, modern: 5, shops: 6, signs: 7, roof: 8, redbrick: 9, mughal: 10, marble: 11, flat: 12, gates: 13, bill: 14, villa: 15, stone: 16, wood: 17, granite: 18 };

/* ---- photo-scanned CC0 materials (Poly Haven), loaded from tex/ ---- */
const PHOTO = {}, PHOTO_LIST = ['brick_old', 'brick_red', 'plaster_clean', 'plaster_stain', 'plaster_peel', 'plaster_beige', 'stone_clad', 'stone_block', 'wood_slat', 'marble', 'concrete', 'roof', 'asphalt', 'asphalt_n', 'dirt', 'grass', 'sand', 'tiles'];
function loadPhotos(timeout = 15000) {
  return Promise.race([Promise.all(PHOTO_LIST.map(n => new Promise(res => { const im = new Image(); im.onload = () => { PHOTO[n] = im; res(); }; im.onerror = () => res(); im.src = 'tex/' + n + '.jpg'; }))), new Promise(r => setTimeout(r, timeout))]);
}
const _patCache = new Map();
function photoPat(ctx, name, tile, ox = 0, oy = 0) {
  const im = PHOTO[name]; if (!im) return null;
  const m = ctx.getTransform(), s = Math.hypot(m.a, m.b) || 1, px = Math.max(8, Math.round(tile * s)), key = name + ':' + px;
  let cv = _patCache.get(key);
  if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, px, px); _patCache.set(key, cv); }
  const p = ctx.createPattern(cv, 'repeat'); p.setTransform(new DOMMatrix([1 / s, 0, 0, 1 / s, ox, oy])); return p;
}
function photoFill(ctx, name, x, y, w, h, tile, alpha = 1, op = 'source-over') {
  const p = photoPat(ctx, name, tile, rr(0, tile), rr(0, tile)); if (!p) return false;
  ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = op; ctx.fillStyle = p; ctx.fillRect(x, y, w, h); ctx.restore(); return true;
}
// tangent-space normals from luminance (Sobel), written at es x es into out at byte offset off
function normalsFromColor(src, size, out, off, es, str) {
  const f = size / es, L = new Float32Array(es * es);
  for (let y = 0; y < es; y++) for (let x = 0; x < es; x++) { let s2 = 0; for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) { const i = ((y * f + dy) * size + x * f + dx) * 4; s2 += src[i] * .3 + src[i + 1] * .59 + src[i + 2] * .11; } L[y * es + x] = s2 / (f * f * 255); }
  for (let y = 0; y < es; y++) {
    const ym = ((y - 1 + es) % es) * es, y0 = y * es, yp = ((y + 1) % es) * es;
    for (let x = 0; x < es; x++) {
      const xm = (x - 1 + es) % es, xp = (x + 1) % es;
      const gx = (L[y0 + xp] - L[y0 + xm]) * 2 + L[ym + xp] - L[ym + xm] + L[yp + xp] - L[yp + xm];
      const gy = (L[yp + x] - L[ym + x]) * 2 + L[yp + xp] - L[ym + xp] + L[yp + xm] - L[ym + xm];
      const nx = -gx * str, ny = -gy * str, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), o = off + (y0 + x) * 4;
      out[o] = (nx * il * .5 + .5) * 255; out[o + 1] = (ny * il * .5 + .5) * 255; out[o + 2] = (il * .5 + .5) * 255; out[o + 3] = 255;
    }
  }
}
function weather(c, k) {
  for (const [n, a] of [[8, .22], [24, .16], [64, .1]]) {
    const [nc, nx] = cnv(n, n); const id = nx.createImageData(n, n);
    for (let i = 0; i < id.data.length; i += 4) { const v = 150 + rnd() * 105; id.data[i] = v; id.data[i + 1] = v * .97; id.data[i + 2] = v * .92; id.data[i + 3] = 255; }
    nx.putImageData(id, 0, 0); c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = a * k; c.imageSmoothingEnabled = true; c.drawImage(nc, 0, 0, 512, 512); c.restore();
  }
  c.save(); c.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 70 * k; i++) { const x = rr(0, 512), y = rr(0, 400), w = rr(1, 5), h = rr(40, 200), g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(70,58,46,${rr(.12, .3) * k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); }
  const g2 = c.createLinearGradient(0, 380, 0, 512); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, `rgba(120,96,70,${.35 * k})`); c.fillStyle = g2; c.fillRect(0, 380, 512, 132);
  c.restore();
}
function drawFacade(kind, c, e, r) {
  const S = 512, C = 128;
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S); r.fillStyle = '#e8e8e8'; r.fillRect(0, 0, S, S);
  if (kind === 'old') {
    c.fillStyle = '#ad7656'; c.fillRect(0, 0, S, S);
    if (!photoFill(c, 'brick_old', 0, 0, S, S, 42)) for (let y = 0; y < S; y += 6) { const off = (y / 6) % 2 ? 6 : 0; for (let px = -off; px < S; px += 12) { c.fillStyle = `hsl(${16 + rr(-5, 5)},${36 + rr(-8, 8)}%,${42 + rr(-8, 7)}%)`; c.fillRect(px + .7, y + .7, 10.6, 4.6); } }
    const pp = photoPat(c, 'plaster_peel', 150);
    for (let i = 0; i < 9; i++) { c.globalAlpha = pp ? rr(.7, .95) : 1; c.fillStyle = pp || `rgba(228,212,186,${rr(.4, .78)})`; blob(c, rr(0, S), rr(0, S), rr(24, 80)); c.globalAlpha = 1; }
  } else if (kind === 'haveli') { c.fillStyle = '#efe4cf'; c.fillRect(0, 0, S, S); photoFill(c, 'plaster_peel', 0, 0, S, S, 170, .5, 'multiply'); photoFill(c, 'plaster_stain', 0, 0, S, S, 210, .35, 'multiply'); for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(150,120,90,${rr(.04, .1)})`; blob(c, rr(0, S), rr(0, S), rr(20, 90)); } }
  else if (kind === 'plaster') { c.fillStyle = '#efe9de'; c.fillRect(0, 0, S, S); photoFill(c, 'plaster_clean', 0, 0, S, S, 120, .75, 'multiply'); photoFill(c, 'plaster_stain', 0, 0, S, S, 220, .32, 'multiply'); }
  else if (kind === 'plaster2') { c.fillStyle = '#ebe4d8'; c.fillRect(0, 0, S, S); photoFill(c, 'plaster_beige', 0, 0, S, S, 120, .65, 'multiply'); photoFill(c, 'plaster_stain', 0, 0, S, S, 240, .28, 'multiply'); }
  else if (kind === 'colonial') { c.fillStyle = '#ece0c6'; c.fillRect(0, 0, S, S); photoFill(c, 'plaster_beige', 0, 0, S, S, 140, .6, 'multiply'); }
  else if (kind === 'modern') {
    const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#6f94a6'); g.addColorStop(.5, '#365d6e'); g.addColorStop(1, '#4d7486');
    c.fillStyle = g; c.fillRect(0, 0, S, S); r.fillStyle = '#242424'; r.fillRect(0, 0, S, S);
  } else if (kind === 'redbrick') {
    c.fillStyle = '#9a4a32'; c.fillRect(0, 0, S, S);
    if (!photoFill(c, 'brick_red', 0, 0, S, S, 54)) for (let y = 0; y < S; y += 5) { const off = (y / 5) % 2 ? 5 : 0; for (let px = -off; px < S; px += 10) { c.fillStyle = `hsl(${12 + rr(-4, 4)},${48 + rr(-8, 8)}%,${36 + rr(-5, 6)}%)`; c.fillRect(px + .6, y + .6, 8.8, 3.8); } }
  }
  const bare = ['old', 'haveli', 'plaster', 'plaster2', 'colonial', 'redbrick'].includes(kind); // windows are drawn per building in the shader
  for (let row = 0; row < 4 && !bare; row++) for (let col = 0; col < 4; col++) {
    const x = col * C, y = row * C;
    if (kind === 'modern') {
      c.fillStyle = '#56626a'; c.fillRect(x, y + C - 24, C, 24); r.fillStyle = '#b8b8b8'; r.fillRect(x, y + C - 24, C, 24);
      if (chance(.38)) { e.fillStyle = coolC(); e.globalAlpha = rr(.35, .8); e.fillRect(x + 1, y + 2, C - 2, C - 28); e.globalAlpha = 1; }
      c.fillStyle = '#aeb8be'; r.fillStyle = '#8c8c8c'; e.fillStyle = 'rgba(0,0,0,.6)';
      for (let k = 0; k <= 4; k++) { c.fillRect(x + k * 32 - 1, y, 2.5, C - 24); r.fillRect(x + k * 32 - 1, y, 2.5, C - 24); e.fillRect(x + k * 32 - 1, y, 2.5, C - 24); }
      continue;
    }
    if (kind === 'redbrick') {
      c.fillStyle = '#e6dccb'; c.fillRect(x, y + C - 10, C, 6); c.fillRect(x, y + 4, C, 3);
      for (const wx of [x + 22, x + 72]) {
        c.fillStyle = '#e6dccb'; winPath(c, wx - 4, y + 26, 42, 84, true); c.fill();
        c.fillStyle = '#1e2328'; winPath(c, wx, y + 30, 34, 76, true); c.fill(); r.fillStyle = '#404040'; winPath(r, wx, y + 30, 34, 76, true); r.fill();
        if (chance(.4)) { e.fillStyle = warmC(); winPath(e, wx, y + 30, 34, 76, true); e.fill(); }
        c.strokeStyle = '#e6dccb'; c.lineWidth = 2; c.beginPath(); c.moveTo(wx + 17, y + 30); c.lineTo(wx + 17, y + 106); c.stroke();
      }
      continue;
    }
    let wx, wy, ww, wh, arch, frame;
    if (kind === 'old') { wx = x + 38; wy = y + 40; ww = 52; wh = 66; arch = true; frame = '#e6d6bb'; }
    else if (kind === 'haveli') { wx = x + 34; wy = y + 30; ww = 60; wh = 78; arch = true; frame = '#8a5a34'; }
    else if (kind === 'plaster') { wx = x + 30; wy = y + 34; ww = 68; wh = 60; arch = false; frame = '#c9c0b2'; }
    else if (kind === 'plaster2') { wx = x + 18; wy = y + 30; ww = 92; wh = 62; arch = false; frame = '#d9d2c6'; }
    else { wx = x + 40; wy = y + 26; ww = 48; wh = 82; arch = true; frame = '#fbf6ea'; }
    if (kind === 'colonial') { c.fillStyle = '#f6eedd'; c.fillRect(x, y, 13, C); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x + 13, y, 3, C); }
    if (kind === 'plaster2') { c.fillStyle = pick(['#8c3b2e', '#6b5a4a', '#a5826a', '#4f6d7a']); c.fillRect(x, y + 104, C, 18); c.fillStyle = 'rgba(255,255,255,.15)'; for (let k = 0; k < C; k += 8) c.fillRect(x + k, y + 104, 1, 18); }
    c.fillStyle = frame; winPath(c, wx - 5, wy - 5, ww + 10, wh + 10, arch); c.fill();
    if (kind === 'haveli') { c.fillStyle = '#6b4428'; c.fillRect(wx - 10, wy + wh - 6, ww + 20, 14); for (let k = wx - 8; k < wx + ww + 8; k += 7) c.fillRect(k, wy + wh - 22, 3, 16); c.fillStyle = '#5a3a22'; c.beginPath(); c.moveTo(wx - 12, wy - 6); c.quadraticCurveTo(wx + ww / 2, wy - 30, wx + ww + 12, wy - 6); c.lineTo(wx + ww + 12, wy - 2); c.lineTo(wx - 12, wy - 2); c.fill(); }
    const shut = chance(kind === 'old' || kind === 'haveli' ? .35 : .16);
    if (shut) {
      c.fillStyle = (kind === 'old' || kind === 'haveli') ? pick(['#2f6b57', '#35557d', '#6b3f2a', '#2c6e74', '#7a2f3a']) : kind === 'colonial' ? '#4e6a3c' : pick(['#5b6e7a', '#7a5b4a', '#4f6d5b']);
      winPath(c, wx, wy, ww, wh, arch); c.fill();
      c.fillStyle = 'rgba(0,0,0,.18)'; for (let k = wy + 4; k < wy + wh; k += 6) c.fillRect(wx + 2, k, ww - 4, 2);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(wx + ww / 2 - 1, wy + (arch ? ww / 2 : 0), 2, wh - (arch ? ww / 2 : 0));
      r.fillStyle = '#c8c8c8'; winPath(r, wx, wy, ww, wh, arch); r.fill();
    } else {
      c.fillStyle = kind === 'plaster2' ? '#23343d' : '#1d242a'; winPath(c, wx, wy, ww, wh, arch); c.fill();
      const g = c.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, 'rgba(150,175,195,.3)'); g.addColorStop(1, 'rgba(150,175,195,0)');
      c.fillStyle = g; winPath(c, wx, wy, ww, wh, arch); c.fill();
      r.fillStyle = '#383838'; winPath(r, wx, wy, ww, wh, arch); r.fill();
      if (chance(.42)) {
        e.fillStyle = chance(.55) ? warmC() : coolC(); e.globalAlpha = rr(.65, 1); winPath(e, wx, wy, ww, wh, arch); e.fill(); e.globalAlpha = 1;
        e.fillStyle = 'rgba(0,0,0,.5)'; e.fillRect(wx, wy, ww * rr(.12, .35), wh); if (chance(.4)) e.fillRect(wx + ww * rr(.6, .85), wy, ww, wh);
      }
      if (kind !== 'colonial') {
        c.strokeStyle = 'rgba(25,25,25,.85)'; e.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = e.lineWidth = 2;
        for (let k = wx + 9; k < wx + ww - 4; k += 10) { c.beginPath(); c.moveTo(k, wy + (arch ? 8 : 2)); c.lineTo(k, wy + wh); c.stroke(); e.beginPath(); e.moveTo(k, wy + (arch ? 8 : 2)); e.lineTo(k, wy + wh); e.stroke(); }
      }
    }
    c.fillStyle = frame; c.fillRect(wx - 7, wy + wh + 2, ww + 14, 5);
    if (kind !== 'colonial') { const g = c.createLinearGradient(0, wy + wh + 7, 0, wy + wh + 48); g.addColorStop(0, 'rgba(60,45,30,.24)'); g.addColorStop(1, 'rgba(60,45,30,0)'); c.fillStyle = g; c.fillRect(wx, wy + wh + 7, ww, 41); }
    if ((kind === 'plaster' || kind === 'plaster2') && chance(.28)) { c.fillStyle = '#dcdcd6'; c.fillRect(wx + ww - 34, wy + wh + 10, 34, 18); c.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 5; k++) c.fillRect(wx + ww - 32, wy + wh + 12 + k * 3, 30, 1); }
    if (kind === 'colonial') { c.fillStyle = '#d6c7a8'; c.fillRect(x, y, C, 9); c.fillStyle = '#f7f0e2'; for (let k = 0; k < C; k += 8) c.fillRect(x + k, y + 9, 4, 4); }
    else { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x, y + C - 5, C, 5); }
  }
  weather(c, kind === 'modern' ? .45 : 1);
  for (let i = 0; i < 46; i++) { const px = rr(0, S), g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(40,30,20,0)'); g.addColorStop(rr(.2, .9), `rgba(40,30,20,${rr(.03, .1)})`); g.addColorStop(1, 'rgba(40,30,20,0)'); c.fillStyle = g; c.fillRect(px, 0, rr(2, 10), S); }
}

function drawVilla(c, e, r) {
  // clean modern plaster for DHA / Gulberg houses: smooth render with faint panel joints; the windows are drawn
  // per building by the facade shader, so nothing is baked in here
  const S = 512;
  c.fillStyle = '#f3f1ec'; c.fillRect(0, 0, S, S); photoFill(c, 'plaster_clean', 0, 0, S, S, 170, .42, 'multiply');
  c.strokeStyle = 'rgba(120,115,108,.14)'; c.lineWidth = 1.5;
  for (let y = 0; y <= S; y += S / 4) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(S, y + .5); c.stroke(); }
  c.strokeStyle = 'rgba(120,115,108,.07)'; for (let x = 0; x <= S; x += S / 8) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, S); c.stroke(); }
  const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.92, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,84,76,.18)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S); r.fillStyle = '#d4d4d4'; r.fillRect(0, 0, S, S);
}
function drawArcade(kind, c, e, r) {
  const S = 512; const base = { mughal: '#a1452e', marble: '#efebe2' }[kind], trim = { mughal: '#f3ede0', marble: '#2f7a4d' }[kind];
  c.fillStyle = base; c.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S); r.fillStyle = kind === 'marble' ? '#606060' : '#d0d0d0'; r.fillRect(0, 0, S, S);
  if (kind === 'mughal') photoFill(c, 'stone_block', 0, 0, S, S, 96, .7, 'multiply'); else photoFill(c, 'marble', 0, 0, S, S, 150, .55, 'multiply');
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    const x = col * 128, y = row * 128;
    const arch = ins => { c.beginPath(); c.moveTo(x + 22 + ins, y + 128); c.lineTo(x + 22 + ins, y + 64); c.quadraticCurveTo(x + 22 + ins, y + 30 + ins, x + 64, y + 20 + ins); c.quadraticCurveTo(x + 106 - ins, y + 30 + ins, x + 106 - ins, y + 64); c.lineTo(x + 106 - ins, y + 128); c.closePath(); };
    c.fillStyle = trim; arch(-5); c.fill();
    const g = c.createLinearGradient(0, y + 20, 0, y + 128); g.addColorStop(0, kind === 'marble' ? '#c9c2b2' : '#4a1d12'); g.addColorStop(1, kind === 'marble' ? '#e2dccf' : '#6a2b1a');
    c.fillStyle = g; arch(0); c.fill();
    if (chance(.35)) { e.fillStyle = 'rgba(255,214,150,.75)'; e.beginPath(); e.moveTo(x + 22, y + 128); e.lineTo(x + 22, y + 64); e.quadraticCurveTo(x + 22, y + 30, x + 64, y + 20); e.quadraticCurveTo(x + 106, y + 30, x + 106, y + 64); e.lineTo(x + 106, y + 128); e.fill(); }
    c.strokeStyle = kind === 'marble' ? '#c9a23a' : trim; c.lineWidth = 2; arch(8); c.stroke();
    c.fillStyle = trim; c.fillRect(x, y, 128, 5); c.fillRect(x, y, 5, 128);
    for (const [px, py] of [[x + 11, y + 18], [x + 117, y + 18]]) { c.beginPath(); c.arc(px, py, 4, 0, 7); c.fill(); }
  }
}
function drawStrips(kind, c, e, r) {
  const S = 512; c.fillStyle = '#857c70'; c.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S); r.fillStyle = '#dcdcdc'; r.fillRect(0, 0, S, S);
  const fas = ['#c0392b', '#1f8a5b', '#2563a8', '#e0a019', '#8e3fa0', '#d35400', '#0f766e'];
  for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) {
    const y0 = s * 128, x = k * 128 + 6, w = 116;
    if (kind === 'shops') {
      const f = pick(fas); c.fillStyle = f; c.fillRect(x, y0 + 6, w, 22); e.globalAlpha = .5; e.fillStyle = f; e.fillRect(x, y0 + 6, w, 22); e.globalAlpha = 1;
      if (chance(.6)) {
        const g = c.createLinearGradient(0, y0 + 32, 0, y0 + 128); g.addColorStop(0, '#5c4a38'); g.addColorStop(1, '#2a221c'); c.fillStyle = g; c.fillRect(x, y0 + 32, w, 96);
        const lit = chance(.5) ? '#ffe2b0' : '#e6f0ff'; const ig = e.createLinearGradient(0, y0 + 32, 0, y0 + 128); ig.addColorStop(0, lit); ig.addColorStop(1, 'rgba(60,50,40,1)'); e.fillStyle = ig; e.globalAlpha = .55; e.fillRect(x, y0 + 32, w, 96); e.globalAlpha = 1;
        const kindS = rnd();
        for (let sh = 0; sh < 4; sh++) {
          const sy = y0 + 40 + sh * 19; c.fillStyle = '#5a4330'; c.fillRect(x + 2, sy + 15, w - 4, 2.5);
          for (let gx = x + 3; gx < x + w - 4;) {
            const iw = kindS < .3 ? rr(2.5, 5) : rr(3, 8), ih = kindS < .3 ? rr(10, 15) : rr(5, 13), col = `hsl(${rr(0, 360)},${rr(12, 42)}%,${rr(30, 62)}%)`;
            c.fillStyle = col; c.fillRect(gx, sy + 15 - ih, iw, ih); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(gx, sy + 15 - ih, iw * .35, ih); gx += iw + rr(.5, 2);
          }
        }
        if (kindS > .7) for (let k = 0; k < 5; k++) { c.fillStyle = `hsl(${rr(0, 360)},${rr(25, 55)}%,${rr(35, 60)}%)`; const hx = x + 10 + k * 21; c.beginPath(); c.moveTo(hx, y0 + 38); c.lineTo(hx + 16, y0 + 38); c.lineTo(hx + 19, y0 + 52); c.lineTo(hx + 15, y0 + 52); c.lineTo(hx + 15, y0 + 74); c.lineTo(hx + 1, y0 + 74); c.lineTo(hx + 1, y0 + 52); c.lineTo(hx - 3, y0 + 52); c.closePath(); c.fill(); }
        e.fillStyle = '#ffffff'; e.fillRect(x + 20, y0 + 34, w - 40, 2.5);
        c.fillStyle = '#6b4b2e'; c.fillRect(x + 6, y0 + 110, w - 12, 18); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x + 6, y0 + 110, w - 12, 2); e.fillStyle = 'rgba(0,0,0,.7)'; e.fillRect(x + 6, y0 + 110, w - 12, 18); r.fillStyle = '#a0a0a0'; r.fillRect(x, y0 + 32, w, 96);
      } else {
        c.fillStyle = pick(['#9aa0a6', '#7d8790', '#6f8a9c', '#4f7a5a', '#9c6b4f', '#8f969c']); c.fillRect(x, y0 + 32, w, 96);
        c.fillStyle = 'rgba(0,0,0,.2)'; for (let yy = y0 + 34; yy < y0 + 128; yy += 5) c.fillRect(x, yy, w, 1.5);
        c.fillStyle = '#333'; c.fillRect(x + w / 2 - 6, y0 + 118, 12, 6); r.fillStyle = '#7a7a7a'; r.fillRect(x, y0 + 32, w, 96);
      }
    } else {
      const wallC = pick(['#d8cfc0', '#cfc3ae', '#e2d8c6', '#bfae96', '#d6c8b4']);
      c.fillStyle = wallC; c.fillRect(k * 128, y0, 128, 128);
      if (s < 2) {
        const gc = pick(['#1f4d3a', '#2a2a2a', '#5a1e22', '#1e3a5a', '#4a4a4a', '#6b4a2a']);
        c.fillStyle = gc; c.fillRect(x + 8, y0 + 40, 74, 88); c.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 6; i++) c.fillRect(x + 12 + i * 12, y0 + 44, 3, 80); c.fillRect(x + 8, y0 + 82, 74, 3);
        c.fillStyle = '#efe7d8'; c.fillRect(x + 4, y0 + 34, 82, 6); e.fillStyle = '#ffd9a0'; e.beginPath(); e.arc(x + 45, y0 + 30, 5, 0, 7); e.fill();
        c.fillStyle = '#3f6b2a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + 94 + i * 6, y0 + 50 - i * 4, 9, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 90, y0 + 20, 26, 8);
      } else if (s === 2) {
        c.fillStyle = pick(['#6f7a84', '#7b6a58', '#5c6f62']); c.fillRect(x + 6, y0 + 40, 104, 88); c.fillStyle = 'rgba(0,0,0,.2)'; for (let yy = y0 + 42; yy < y0 + 128; yy += 5) c.fillRect(x + 6, yy, 104, 1.5);
        e.fillStyle = 'rgba(255,230,180,.5)'; e.fillRect(x + 6, y0 + 36, 104, 4);
      } else {
        c.fillStyle = '#4a3a2a'; c.fillRect(x + 40, y0 + 52, 30, 76); c.fillStyle = '#efe7d8'; c.fillRect(x + 36, y0 + 48, 38, 4);
        c.fillStyle = '#9aa0a6'; c.fillRect(x + 86, y0 + 70, 16, 22); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 8, y0 + 30, 18, 10);
      }
      c.fillStyle = 'rgba(60,45,30,.18)'; c.fillRect(k * 128, y0 + 110, 128, 18);
    }
  }
}
const SIGNS = [
  ['Bismillah Tikka House', 'بسم اللہ تکہ ہاؤس'], ['Lahori Chargha Centre', 'لاہوری چرغہ سنٹر'], ['Noor Cloth House', 'نور کلاتھ ہاؤس'], ['Al-Madina Mobiles', 'المدینہ موبائلز'],
  ['Chaudhry Electronics', 'چوہدری الیکٹرانکس'], ['Shan-e-Punjab Sweets', 'شانِ پنجاب سویٹس'], ['Gawalmandi Halwa Puri', 'گوالمنڈی حلوہ پوری'], ['Rehmat Bakers', 'رحمت بیکرز'],
  ['Sheikh Pharmacy', 'شیخ فارمیسی'], ['Kashmir Shawl Palace', 'کشمیر شال پیلس'], ['Malik Lassi Corner', 'ملک لسی کارنر'], ['Zafar Tailors', 'ظفر ٹیلرز'],
  ['Haji Nihari', 'حاجی نہاری'], ['Raja Auto Parts', 'راجہ آٹو پارٹس'], ['Rang Mahal Bangles', 'رنگ محل چوڑیاں'], ['Chai Khana', 'چائے خانہ']
];
function drawSigns(c) {
  const pals = [['#c0392b', '#fff7e0', '#f4c430'], ['#f4c430', '#2b1600', '#c0392b'], ['#1f7a4d', '#fffbe8', '#f4c430'], ['#1d4e89', '#ffffff', '#e2366f'], ['#fbf6ea', '#9b1c1c', '#1f7a4d'], ['#111111', '#ffd43b', '#e2366f'], ['#e2366f', '#fff', '#ffd43b'], ['#0f766e', '#fff', '#f4a91c']];
  c.fillStyle = '#222'; c.fillRect(0, 0, 512, 512);
  SIGNS.forEach(([en, ur], i) => {
    const x = (i % 2) * 256, y = (i >> 1) * 64, p = pals[i % pals.length];
    c.fillStyle = p[0]; c.fillRect(x + 1.5, y + 1.5, 253, 61); c.strokeStyle = p[2]; c.lineWidth = 2.5; c.strokeRect(x + 5, y + 5, 246, 54);
    c.fillStyle = p[1]; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.direction = 'rtl'; fitText(c, ur, 230, 20, URDU, '700'); c.fillText(ur, x + 128, y + 33);
    c.direction = 'ltr'; fitText(c, en.toUpperCase(), 225, 11, DISP); c.fillText(en.toUpperCase(), x + 128, y + 54);
  });
}
function drawBillboards(c) {
  const draw = (i, f) => { const x = (i % 2) * 256, y = (i >> 1) * 256; c.save(); c.translate(x, y); c.scale(.5, 1); c.beginPath(); c.rect(0, 0, 512, 256); c.clip(); f(); c.restore(); };
  draw(0, () => { const g = c.createLinearGradient(0, 0, 512, 256); g.addColorStop(0, '#5a2d0c'); g.addColorStop(1, '#c46a1c'); c.fillStyle = g; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(330, 90); c.lineTo(460, 90); c.lineTo(440, 220); c.lineTo(350, 220); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 10; c.beginPath(); c.arc(462, 150, 26, -1.2, 1.2); c.stroke();
    c.fillStyle = '#ffe9c2'; c.textAlign = 'left'; c.direction = 'ltr'; c.font = `64px ${DISP}`; c.fillText('Garam Chai', 26, 110); c.font = `30px ${DISP}`; c.fillText('Only Rs 50 a cup', 30, 160);
    c.direction = 'rtl'; c.font = `700 36px ${URDU}`; c.fillText('گرم چائے', 190, 228); });
  draw(1, () => { c.fillStyle = '#f7d6e0'; c.fillRect(0, 0, 512, 256); for (let k = 0; k < 9; k++) { c.fillStyle = `hsl(${330 + k * 9},70%,${60 + k % 3 * 6}%)`; c.beginPath(); c.arc(rr(260, 500), rr(0, 256), rr(20, 60), 0, 7); c.fill(); }
    c.fillStyle = '#7a0f3a'; c.textAlign = 'left'; c.direction = 'ltr'; c.font = `78px ${DISP}`; c.fillText('LAWN', 28, 104); c.font = `56px ${DISP}`; c.fillText('SALE 50%', 28, 168);
    c.direction = 'rtl'; c.font = `700 34px ${URDU}`; c.fillText('لان سیل', 148, 232); });
  draw(2, () => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2f7fd6'); g.addColorStop(1, '#a8dcff'); c.fillStyle = g; c.fillRect(0, 0, 512, 256);
    const kite = (kx, ky, s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(kx, ky - s); c.lineTo(kx + s * .8, ky); c.lineTo(kx, ky + s); c.lineTo(kx - s * .8, ky); c.fill(); };
    kite(400, 70, 40, '#ffd43b'); kite(460, 130, 28, '#e2366f'); kite(340, 140, 24, '#22a06b');
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.direction = 'ltr'; c.font = `62px ${DISP}`; c.fillText('Basant', 26, 100); c.font = `34px ${DISP}`; c.fillText('Mubarak, Lahore', 28, 150);
    c.direction = 'rtl'; c.font = `700 36px ${URDU}`; c.fillText('بسنت مبارک', 228, 226); });
  draw(3, () => { c.fillStyle = '#0b3d2a'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#16794e'; c.beginPath(); c.ellipse(400, 200, 160, 90, 0, 0, 7); c.fill();
    c.fillStyle = '#c9a46a'; c.fillRect(392, 150, 16, 90); c.fillStyle = '#fff'; c.beginPath(); c.arc(330, 90, 22, 0, 7); c.fill();
    c.fillStyle = '#ffd43b'; c.textAlign = 'left'; c.direction = 'ltr'; c.font = `58px ${DISP}`; c.fillText('Cricket Night', 24, 96); c.fillStyle = '#fff'; c.font = `30px ${DISP}`; c.fillText('Lahore vs Karachi, 8 pm', 26, 146);
    c.direction = 'rtl'; c.font = `700 34px ${URDU}`; c.fillText('کرکٹ نائٹ', 196, 226); });
}
function makeLayer(kind, size) {
  const [cc, c] = cnv(size, size), [ec, e] = cnv(size, size), [rc, r] = cnv(size, size);
  for (const x of [c, e, r]) { x.setTransform(size / 512, 0, 0, size / 512, 0, 0); }
  if (['old', 'haveli', 'plaster', 'plaster2', 'colonial', 'modern', 'redbrick'].includes(kind)) drawFacade(kind, c, e, r);
  else if (kind === 'villa') drawVilla(c, e, r);
  else if (kind === 'stone' || kind === 'wood' || kind === 'granite') { // DHA cladding: stacked stone, timber slats, grey granite tiles
    const [ph, base, tile, ro] = kind === 'stone' ? ['stone_clad', '#b9ad9a', 256, '#d6d6d6'] : kind === 'wood' ? ['wood_slat', '#7a5236', 256, '#a4a4a4'] : ['tiles', '#8d8f90', 256, '#a0a0a0'];
    c.fillStyle = base; c.fillRect(0, 0, 512, 512); photoFill(c, ph, 0, 0, 512, 512, tile); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512); r.fillStyle = ro; r.fillRect(0, 0, 512, 512);
  }
  else if (kind === 'mughal' || kind === 'marble') drawArcade(kind, c, e, r);
  else if (kind === 'shops' || kind === 'gates') drawStrips(kind, c, e, r);
  else if (kind === 'signs') { drawSigns(c); r.fillStyle = '#909090'; r.fillRect(0, 0, 512, 512); e.setTransform(1, 0, 0, 1, 0, 0); e.drawImage(cc, 0, 0); }
  else if (kind === 'bill') { drawBillboards(c); r.fillStyle = '#909090'; r.fillRect(0, 0, 512, 512); e.setTransform(1, 0, 0, 1, 0, 0); e.drawImage(cc, 0, 0); }
  else if (kind === 'roof') {
    c.fillStyle = '#b3aa9d'; c.fillRect(0, 0, 512, 512); photoFill(c, 'roof', 0, 0, 512, 512, 170, .9, 'multiply'); r.fillStyle = '#f0f0f0'; r.fillRect(0, 0, 512, 512); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${chance(.5) ? '60,55,50' : '170,165,155'},${rr(.08, .22)})`; blob(c, rr(0, 512), rr(0, 512), rr(20, 90)); }
    c.strokeStyle = 'rgba(40,36,32,.35)'; c.lineWidth = 1; for (let i = 0; i < 12; i++) { let px = rr(0, 512), py = rr(0, 512); c.beginPath(); c.moveTo(px, py); for (let k = 0; k < 12; k++) { px += rr(-14, 14); py += rr(-14, 14); c.lineTo(px, py); } c.stroke(); }
  } else { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, 512, 512); r.fillStyle = '#d8d8d8'; r.fillRect(0, 0, 512, 512); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (kind !== 'signs' && kind !== 'bill') grain(c, size, size, kind === 'modern' || kind === 'flat' || kind === 'villa' ? 6 : 15);
  return { c: c.getImageData(0, 0, size, size).data, r: r.getImageData(0, 0, size, size).data, ec };
}
function makeArrayTextures(size, withNormals) {
  const kinds = Object.keys(LAYER), n = kinds.length, es = size >> 1;
  const col = new Uint8Array(size * size * 4 * n), em = new Uint8Array(es * es * 4 * n), nrm = withNormals ? new Uint8Array(es * es * 4 * n) : null;
  const [sc, sx] = cnv(es, es);
  kinds.forEach((k, i) => {
    const L = makeLayer(k, size), off = i * size * size * 4;
    for (let p = 0; p < size * size * 4; p += 4) { col[off + p] = L.c[p]; col[off + p + 1] = L.c[p + 1]; col[off + p + 2] = L.c[p + 2]; col[off + p + 3] = L.r[p]; }
    sx.clearRect(0, 0, es, es); sx.drawImage(L.ec, 0, 0, es, es); em.set(sx.getImageData(0, 0, es, es).data, i * es * es * 4);
    if (nrm) { if (k === 'signs' || k === 'bill' || k === 'flat') { for (let p = 0; p < es * es; p++) { const o = i * es * es * 4 + p * 4; nrm[o] = 128; nrm[o + 1] = 128; nrm[o + 2] = 255; nrm[o + 3] = 255; } } else normalsFromColor(L.c, size, nrm, i * es * es * 4, es, k === 'old' || k === 'redbrick' ? 2.2 : k === 'roof' ? 1.4 : 1.7); }
  });
  const mk = (data, s, srgb) => { const t = new THREE.DataArrayTexture(data, s, s, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = ANISO; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t; };
  return { col: mk(col, size, true), em: mk(em, es, true), nrm: nrm ? mk(nrm, es, false) : null };
}

/* ---- classic textures ---- */
function roadNormalTex() {
  if (!PHOTO.asphalt_n) return null;
  const S = 1024, [c, x] = cnv(S, S); const p = x.createPattern((() => { const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(S / 6); cv.getContext('2d').drawImage(PHOTO.asphalt_n, 0, 0, cv.width, cv.height); return cv; })(), 'repeat');
  x.fillStyle = p; x.fillRect(0, 0, S, S); return tex(c, false);
}
function asphaltTex() {
  const S = 1024, [c, x] = cnv(S, S);
  x.fillStyle = '#4a4a4e'; x.fillRect(0, 0, S, S); grain(x, S, S, 34);
  for (let i = 0; i < 22; i++) { x.fillStyle = `rgba(${chance(.5) ? '28,28,32' : '96,94,90'},${rr(.1, .28)})`; x.fillRect(rr(60, S - 300), rr(60, S - 260), rr(50, 260), rr(30, 220)); }
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(14,14,18,${rr(.08, .25)})`; x.beginPath(); x.ellipse(rr(30, S - 30), rr(30, S - 30), rr(4, 26), rr(4, 16), rr(0, 3), 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(20,20,22,.5)'; x.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) { let px = rr(0, S), py = rr(0, S); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 12; k++) { px += rr(-18, 18); py += rr(-18, 18); x.lineTo(px, py); } x.stroke(); }
  return tex(c);
}
function roadTex(kind) {
  const S = 1024, [c, x] = cnv(S, S);
  const base = kind === 'clean' ? '#3e3e42' : kind === 'dirt' ? '#8a7558' : '#57554f';
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  if (kind === 'dirt' ? photoFill(x, 'dirt', 0, 0, S, S, S / 5) : photoFill(x, 'asphalt', 0, 0, S, S, S / 6)) { if (kind === 'clean') { x.fillStyle = 'rgba(40,40,46,.38)'; x.fillRect(0, 0, S, S); } else if (kind === 'worn') { x.fillStyle = 'rgba(128,124,116,.2)'; x.fillRect(0, 0, S, S); } }
  else grain(x, S, S, kind === 'dirt' ? 40 : 30);
  if (kind === 'dirt') {
    for (let i = 0; i < 2600; i++) { x.fillStyle = `hsl(${30 + rr(-8, 8)},${20 + rr(-8, 10)}%,${30 + rr(-12, 22)}%)`; x.beginPath(); x.arc(rr(0, S), rr(0, S), rr(1, 4), 0, 7); x.fill(); }
    for (let k = 0; k < 4; k++) { x.strokeStyle = 'rgba(70,55,38,.35)'; x.lineWidth = rr(14, 26); x.beginPath(); const y = S * (k + .5) / 4 + rr(-30, 30); x.moveTo(0, y); x.bezierCurveTo(S * .3, y + rr(-40, 40), S * .7, y + rr(-40, 40), S, y); x.stroke(); }
  } else {
    const n = kind === 'clean' ? 10 : 46;
    for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${chance(.5) ? '30,30,34' : '110,106,98'},${rr(.12, .32)})`; x.fillRect(rr(40, S - 260), rr(40, S - 220), rr(40, 240), rr(30, 200)); }
    for (let i = 0; i < (kind === 'clean' ? 20 : 90); i++) { x.fillStyle = `rgba(14,14,18,${rr(.08, .22)})`; x.beginPath(); x.ellipse(rr(30, S - 30), rr(30, S - 30), rr(4, 26), rr(4, 16), rr(0, 3), 0, 7); x.fill(); }
    if (kind !== 'clean') {
      for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(140,126,104,${rr(.08, .2)})`; blob(x, rr(0, S), rr(0, S), rr(20, 60)); }
      for (let i = 0; i < 2; i++) { const px = rr(80, S - 80), py = rr(80, S - 80), r = rr(8, 15); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(26,24,22,.6)'); g.addColorStop(.7, 'rgba(48,44,40,.4)'); g.addColorStop(1, 'rgba(90,84,76,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, r, r * .7, rr(0, 3), 0, 7); x.fill(); }
    }
    x.strokeStyle = `rgba(20,20,22,${kind === 'clean' ? .25 : .55})`; x.lineWidth = 1.4;
    for (let i = 0; i < (kind === 'clean' ? 6 : 26); i++) { let px = rr(0, S), py = rr(0, S); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 14; k++) { px += rr(-18, 18); py += rr(-18, 18); x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = 'rgba(40,40,44,.55)'; x.beginPath(); x.arc(rr(200, 800), rr(200, 800), 18, 0, 7); x.fill(); x.strokeStyle = 'rgba(160,160,160,.3)'; x.lineWidth = 2; x.stroke();
  }
  return tex(c);
}
function pavingTex() {
  const S = 512, [c, x] = cnv(S, S), T = 32;
  x.fillStyle = '#6d665e'; x.fillRect(0, 0, S, S);
  if (!photoFill(x, 'tiles', 0, 0, S, S, S / 3)) { for (let j = 0; j < S / T; j++) for (let i = 0; i < S / T * 2; i++) { const off = j % 2 ? T / 2 : 0; x.fillStyle = `hsl(${14 + rr(-5, 5)},${26 + rr(-6, 6)}%,${44 + rr(-6, 5)}%)`; x.fillRect(i * T / 2 * 2 - off + 1, j * T / 2 + 1, T - 2, T / 2 - 2); } grain(x, S, S, 22); }
  else { x.fillStyle = 'rgba(150,120,90,.18)'; x.fillRect(0, 0, S, S); }
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(40,30,20,${rr(.05, .16)})`; blob(x, rr(0, S), rr(0, S), rr(10, 40)); }
  return tex(c);
}
function groundTex() {
  const S = 1024, [c, x] = cnv(S, S);
  x.fillStyle = '#7d7062'; x.fillRect(0, 0, S, S);
  if (photoFill(x, 'dirt', 0, 0, S, S, S / 8)) photoFill(x, 'sand', 0, 0, S, S, S / 3, .35, 'soft-light');
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${chance(.5) ? '96,84,70' : '150,138,120'},${rr(.05, .18)})`; blob(x, rr(0, S), rr(0, S), rr(10, 70)); }
  for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(80,96,52,${rr(.08, .22)})`; blob(x, rr(0, S), rr(0, S), rr(6, 30)); }
  grain(x, S, S, 26);
  return tex(c);
}
function grassTex() {
  const S = 512, [c, x] = cnv(S, S);
  x.fillStyle = '#4c6a2c'; x.fillRect(0, 0, S, S);
  if (photoFill(x, 'grass', 0, 0, S, S, S / 3)) { x.fillStyle = 'rgba(70,110,40,.25)'; x.fillRect(0, 0, S, S); }
  else for (let i = 0; i < 9000; i++) { x.strokeStyle = `hsl(${80 + rr(-14, 18)},${38 + rr(-10, 12)}%,${26 + rr(-8, 14)}%)`; x.lineWidth = 1; const px = rr(0, S), py = rr(0, S); x.beginPath(); x.moveTo(px, py); x.lineTo(px + rr(-2, 2), py - rr(2, 6)); x.stroke(); }
  for (let i = 0; i < 10; i++) { x.fillStyle = `rgba(120,100,60,${rr(.08, .18)})`; blob(x, rr(30, S - 30), rr(30, S - 30), rr(10, 36)); }
  grain(x, S, S, 14); return tex(c);
}
function waterNormalTex() {
  const S = 256, [c, x] = cnv(S, S), id = x.createImageData(S, S), d = id.data;
  const waves = []; for (let i = 0; i < 7; i++) waves.push([ri(1, 6) * (chance(.5) ? 1 : -1), ri(1, 6), rr(0, 6.28), rr(.4, 1)]);
  const h = (px, py) => { let v = 0; for (const [a, b, p, amp] of waves) v += Math.sin((a * px + b * py) / S * 6.283 + p) * amp; return v; };
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const dx = h(px + 1, py) - h(px - 1, py), dy = h(px, py + 1) - h(px, py - 1); let nx = -dx, ny = -dy, nz = 6; const l = Math.hypot(nx, ny, nz); const i = (py * S + px) * 4; d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (nz / l * .5 + .5) * 255; d[i + 3] = 255; }
  x.putImageData(id, 0, 0); return tex(c, false);
}
function radialTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,.35)') { const S = 128, [c, x] = cnv(S, S), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(.35, mid); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); return tex(c, true, false); }
function beamTex() { const [c, x] = cnv(8, 256), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 8, 256); return tex(c, true, false); }
function flagTex() {
  const [c, x] = cnv(300, 200);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 75, 200); x.fillStyle = '#01411c'; x.fillRect(75, 0, 225, 200);
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(190, 104, 58, 0, 7); x.fill(); x.fillStyle = '#01411c'; x.beginPath(); x.arc(208, 88, 52, 0, 7); x.fill();
  x.fillStyle = '#ffffff'; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 17, a = -Math.PI / 2 + k * Math.PI / 5 + .5; x.lineTo(226 + Math.cos(a) * r, 70 + Math.sin(a) * r); } x.fill();
  return tex(c, true, false);
}
function leafTex() {
  const S = 256, [c, x] = cnv(S, S); x.clearRect(0, 0, S, S);
  for (let i = 0; i < 520; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 112, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
    x.fillStyle = `hsl(${88 + rr(-18, 20)},${44 + rr(-14, 14)}%,${30 + rr(-8, 20)}%)`;
    x.beginPath(); x.ellipse(px, py, rr(5, 10), rr(2.5, 4.5), rr(0, 6.28), 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(70,50,30,.9)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + rr(-90, 90), 128 + rr(-90, 90)); x.stroke(); }
  const t = tex(c, true, false); return t;
}
function arcadeTex(kind) {
  const S = 512, [cc, c] = cnv(S, S);
  const base = { red: '#a1452e', brick: '#93533a', marble: '#efebe2' }[kind];
  c.fillStyle = base; c.fillRect(0, 0, S, S);
  if (kind === 'brick') for (let y = 0; y < S; y += 8) { const off = (y / 8) % 2 ? 9 : 0; for (let px = -off; px < S; px += 18) { c.fillStyle = `hsl(${17 + rr(-4, 4)},${40 + rr(-8, 8)}%,${38 + rr(-6, 6)}%)`; c.fillRect(px + 1, y + 1, 16, 6); } }
  c.setTransform(2, 0, 0, 2, 0, 0);
  const arch = (ins) => { c.beginPath(); c.moveTo(44 + ins, 256); c.lineTo(44 + ins, 128); c.quadraticCurveTo(44 + ins, 62 + ins, 128, 44 + ins * 1.3); c.quadraticCurveTo(212 - ins, 62 + ins, 212 - ins, 128); c.lineTo(212 - ins, 256); c.closePath(); };
  const trim = { red: '#f3ede0', brick: '#c98b62', marble: '#2f7a4d' }[kind];
  c.fillStyle = trim; arch(-8); c.fill();
  const g = c.createLinearGradient(0, 50, 0, 256); g.addColorStop(0, kind === 'marble' ? '#cfc8b8' : '#4a1d12'); g.addColorStop(1, kind === 'marble' ? '#e5dfd2' : '#6a2b1a');
  c.fillStyle = g; arch(0); c.fill();
  c.strokeStyle = kind === 'marble' ? '#c9a23a' : trim; c.lineWidth = 2.5; arch(14); c.stroke();
  c.fillStyle = trim; c.fillRect(0, 0, 256, 9); c.fillRect(0, 0, 9, 256); c.fillRect(247, 0, 9, 256);
  for (const [px, py] of [[24, 34], [232, 34]]) { for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(px + Math.cos(k) * 7, py + Math.sin(k) * 7, 4, 2, k, 0, 7); c.fill(); } }
  c.setTransform(1, 0, 0, 1, 0, 0); grain(c, S, S, kind === 'marble' ? 8 : 16);
  return tex(cc);
}
function kashiTex() {
  const S = 512, [cc, c] = cnv(S, S);
  c.fillStyle = '#b5683f'; c.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 6) for (let x = (y / 6) % 2 ? -6 : 0; x < S; x += 12) { c.fillStyle = `hsl(${18 + rr(-4, 4)},${44 + rr(-6, 6)}%,${44 + rr(-5, 5)}%)`; c.fillRect(x + .7, y + .7, 10.6, 4.6); }
  for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
    const x = col * 256, y = row * 256;
    c.fillStyle = '#f2ead8'; c.fillRect(x + 22, y + 22, 212, 212);
    c.fillStyle = '#1f6f8b'; c.fillRect(x + 30, y + 30, 196, 196);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; c.fillStyle = k % 2 ? '#f2c14e' : '#ffffff'; c.beginPath(); c.ellipse(x + 128 + Math.cos(a) * 52, y + 128 + Math.sin(a) * 52, 18, 7, a, 0, 7); c.fill(); }
    c.fillStyle = '#2aa5a0'; c.beginPath(); c.arc(x + 128, y + 128, 34, 0, 7); c.fill(); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(x + 128, y + 128, 14, 0, 7); c.fill();
    for (let k = 0; k < 4; k++) { c.fillStyle = ['#c0392b', '#2aa5a0', '#f2c14e', '#ffffff'][k]; c.beginPath(); c.arc(x + 48 + (k % 2) * 160, y + 48 + (k >> 1) * 160, 12, 0, 7); c.fill(); }
  }
  grain(c, S, S, 10); return tex(cc);
}
function truckArtTex() {
  const [cc, c] = cnv(512, 256);
  c.fillStyle = '#f5c400'; c.fillRect(0, 0, 512, 256);
  const band = (y, up) => { const cols = ['#d7263d', '#1b998b', '#2e86de', '#ff7f11', '#7b2cbf']; for (let x = 0, k = 0; x < 512; x += 16, k++) { c.fillStyle = cols[k % 5]; c.beginPath(); if (up) { c.moveTo(x, y + 18); c.lineTo(x + 8, y); c.lineTo(x + 16, y + 18); } else { c.moveTo(x, y); c.lineTo(x + 8, y + 18); c.lineTo(x + 16, y); } c.fill(); } };
  band(0, false); band(238, true);
  const panel = (x, w, f) => { c.save(); c.fillStyle = '#123c69'; c.beginPath(); c.roundRect(x, 38, w, 180, 26); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.roundRect(x + 6, 44, w - 12, 168, 22); c.clip(); f(x, w); c.restore(); };
  panel(14, 150, (x, w) => { const g = c.createLinearGradient(0, 44, 0, 212); g.addColorStop(0, '#ff9f43'); g.addColorStop(1, '#ffd6a5'); c.fillStyle = g; c.fillRect(x, 44, w, 170); c.fillStyle = '#1b6f4a'; c.beginPath(); c.moveTo(x, 212); c.lineTo(x + 50, 130); c.lineTo(x + 90, 180); c.lineTo(x + 130, 120); c.lineTo(x + w, 212); c.fill(); });
  panel(176, 160, (x, w) => { c.fillStyle = '#e2366f'; c.fillRect(x, 44, w, 170); for (let k = 0; k < 12; k++) { c.fillStyle = k % 2 ? '#ffd43b' : '#ffffff'; c.save(); c.translate(x + w / 2, 128); c.rotate(k * Math.PI / 6); c.beginPath(); c.ellipse(0, -40, 13, 34, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#1b998b'; c.beginPath(); c.arc(x + w / 2, 128, 22, 0, 7); c.fill(); });
  panel(348, 150, (x, w) => { c.fillStyle = '#fff8e1'; c.fillRect(x, 44, w, 170); c.fillStyle = '#d7263d'; c.textAlign = 'center'; c.direction = 'rtl'; fitText(c, 'دیکھ مگر', 130, 40, URDU, '700'); c.fillText('دیکھ مگر', x + w / 2, 112); fitText(c, 'پیار سے', 130, 40, URDU, '700'); c.fillStyle = '#123c69'; c.fillText('پیار سے', x + w / 2, 176); c.direction = 'ltr'; });
  return tex(cc, true, false);
}
function rickArtTex() {
  const [cc, c] = cnv(256, 128);
  c.fillStyle = '#121212'; c.fillRect(0, 0, 256, 128);
  for (let x = 6; x < 256; x += 12) { c.fillStyle = ['#e2366f', '#f4a91c', '#22a06b', '#3b82d6'][(x / 12 | 0) % 4]; c.beginPath(); c.arc(x, 8, 4, 0, 7); c.fill(); c.beginPath(); c.arc(x, 120, 4, 0, 7); c.fill(); }
  c.fillStyle = '#ffd43b'; c.textAlign = 'center'; c.direction = 'rtl'; fitText(c, 'ماں کی دعا جنت کی ہوا', 232, 30, URDU, '700'); c.fillText('ماں کی دعا جنت کی ہوا', 128, 72);
  c.direction = 'ltr'; c.fillStyle = '#fbf1dc'; c.font = `15px ${DISP}`; c.fillText('RAJA · LHR 786', 128, 104);
  return tex(cc, true, false);
}

