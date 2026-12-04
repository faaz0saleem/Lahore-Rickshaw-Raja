/* ================= building styles ================= */
const PAL = {
  old: ['#ffffff', '#f6ece2', '#efe1d2', '#fff4e6', '#f2e2cc'], haveli: ['#f6d7c3', '#e9e2c8', '#d9e8e0', '#f4e3b0', '#f2d0c8', '#e6dcf0', '#ffffff'],
  plaster: ['#f6d1c8', '#d6ecd9', '#cfe0f2', '#f5e7ad', '#f7d8b3', '#ffffff', '#e9d5f0', '#f2f2ea', '#bfe3e0', '#e8e8e8'], plaster2: ['#ffffff', '#f1ece4', '#e9e4dc', '#f3e6d6'],
  colonial: ['#ffffff', '#fff2df', '#f1c9a9', '#f4e6c8'], modern: ['#ffffff', '#e4f0ff', '#eefaf4', '#fff6e8'], red: ['#ffffff', '#f3e5df'], mughal: ['#ffffff', '#f0e6e0'], marble: ['#ffffff', '#f4f2ea', '#e8f4ec'], villa: ['#ffffff', '#fbf8f2', '#f3efe7', '#eef1f3', '#f7f1e6', '#e9e4da'],
};
//            data style codes: 0 old 1 haveli 2 plaster 3 plaster2 4 colonial 5 modern 6 mosque 7 tomb 8 stand 9 redbrick 10 mughal 11 marble
const ST = [
  { layer: LAYER.old, pal: PAL.old, band: 1, par: 1, roof: '#e6dccd' }, { layer: LAYER.haveli, pal: PAL.haveli, band: 1, par: 1, roof: '#efe6d8' },
  { layer: LAYER.plaster, pal: PAL.plaster, band: 1, par: 1, roof: '#ece6dc' }, { layer: LAYER.plaster2, pal: PAL.plaster2, band: 1, par: 1, roof: '#dcd8d2' },
  { layer: LAYER.colonial, pal: PAL.colonial, band: 1, par: 1, roof: '#e2dace' }, { layer: LAYER.modern, pal: PAL.modern, band: 1, par: 0, roof: '#c4c8cc' },
  { layer: LAYER.marble, pal: PAL.marble, band: 0, par: 1, roof: '#f4f0e8', dome: 1 }, { layer: LAYER.marble, pal: PAL.marble, band: 0, par: 1, roof: '#f4f0e8', dome: 2 },
  { layer: LAYER.redbrick, pal: PAL.red, band: 0, par: 0, roof: '#c8b8a6' }, { layer: LAYER.redbrick, pal: PAL.red, band: 0, par: 0, roof: '#c89c84', cren: 1 },
  { layer: LAYER.mughal, pal: PAL.mughal, band: 0, par: 1, roof: '#dcbca4' }, { layer: LAYER.marble, pal: PAL.marble, band: 0, par: 1, roof: '#f6f2ea' },
  { layer: LAYER.villa, pal: PAL.villa, band: 0, par: 1, roof: '#d9d5cd', villa: 1 },
];
const T_FLAT = (h) => tintOf(h, LAYER.flat);
// house paint by district: lime-washed and brick in the Walled City, bright paints and bare cement in ordinary
// areas, whites, greys and sandstone in DHA; glass tints for commercial blocks
const DPAL = {
  walled: { cols: ['#f1e6d4', '#e9d2b0', '#d9e3e6', '#e7c9bd', '#cfe0c8', '#f3eee6', '#e6d9c0', '#dcc7a2'], brick: .45 },
  old: { cols: ['#f3e9da', '#efd9b9', '#d7e5ef', '#efd0c6', '#d6e8d2', '#ffffff', '#e8e1f0', '#f2e3a8', '#d2cdc4'], brick: .3 },
  mid: { cols: ['#f6c6bd', '#c9e9d0', '#c6dcf4', '#f6e39c', '#f9d2a6', '#ffffff', '#e3cdf2', '#bfe6e0', '#f3b8c8', '#d6d4cf', '#c8c2b8', '#fbe9d0'], brick: .2 },
  posh: { cols: ['#ffffff', '#f6f3ec', '#ece6da', '#e4e6e8', '#efe2cc', '#d8cbb4', '#c9cdd1', '#b3b7bb', '#f3ead8'], brick: .1 },
};
const BRICKPAL = ['#ffffff', '#f3ddd2', '#e9cdbf', '#f6e7de', '#e2c6b6'], GLASS = ['#d6eef6', '#eadcc6', '#c4ccd4', '#f0f2f4', '#cfe8de', '#e3e3ea', '#bfd6e6'];
const AWN = ['#2f7d4f', '#2c5d9c', '#8a2f3a', '#d9822b', '#e3b23c', '#4e6b2f', '#7a3e8e', '#c43c2c', '#1f6f78'];
const _poly = [], _v2 = [];
// every building its own shade: a continuous nudge to the hue, saturation and lightness of its palette colour, so two
// buildings painted from the same palette entry still never match (tints are linear 0-255, alpha is the texture layer)
const _jc = new THREE.Color(), _jh = {};
function jitterTint(t, hid, k, amt = 1) {
  _jc.setRGB(t[0] / 255, t[1] / 255, t[2] / 255).getHSL(_jh);
  _jc.setHSL(_jh.h + (hash(hid, k) - .5) * .09 * amt, clamp(_jh.s + (hash(hid, k + 1) - .5) * .24 * amt, 0, 1), clamp(_jh.l + (hash(hid, k + 2) - .5) * .17 * amt, 0, 1));
  return [Math.round(_jc.r * 255), Math.round(_jc.g * 255), Math.round(_jc.b * 255), t[3]];
}
const WALLED_PAINT = ['#f1e6d4', '#dfe9e6', '#ead5cd', '#d9e4cf', '#efe3bd', '#e1dcee', '#f6efe4', '#d4e1ea', '#ecd8bd', '#e6efe9'];
const ROOFPAL = ['#e6dccd', '#d4cbbd', '#bfb6a8', '#dcc6ab', '#c9b49c', '#ece8e0', '#b9b3aa', '#d8d2c4'];
function polyArea(P) { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; }
function buildBuilding(id, wb, extra, segs) {
  const n = B.n[id], o = B.o[id], sty = B.s[id], S = ST[sty] || ST[2], hid = id + (B.seed || 0);
  const P = []; let cx = 0, cz = 0;
  for (let k = 0; k < n; k++) { const x = B.xy[(o + k) * 2], z = B.xy[(o + k) * 2 + 1]; P.push([x, z]); cx += x; cz += z; }
  cx /= n; cz /= n;
  const area = Math.abs(polyArea(P));
  let floors = B.h[id] || 2;
  const band = S.band ? 3.6 : 0, hm = B.hm ? B.hm[id] / 2 : 0;
  let H;
  if (hm > 0 && S.band) { floors = Math.max(0, Math.round((hm - 3.6) / 3.2)); H = 3.6 + floors * 3.2; }
  else if (hm > 0) H = Math.max(4.2, hm);
  else H = S.band ? (floors <= 1 && area < 45 ? 3.6 : band + floors * 3.2) : Math.max(4.2, floors * 3.2 + (sty === 6 || sty === 7 ? 1.2 : 0));
  const h1 = hash(hid, 1), h2 = hash(hid, 2), h3 = hash(hid, 3);
  wb.seed = 1 + Math.floor(hash(hid, 990) * 65534); // the shader's per-building identity (texture offset, weathering, shop fronts)
  const dk = districtKind(cx, cz), spanish = sty === 12 && hash(hid, 590) < .26; let pal = S.pal, layer = S.layer;
  if (sty <= 3 || sty === 12) { const dp = DPAL[sty <= 1 ? (dk === 'walled' ? 'walled' : 'old') : sty === 12 ? 'posh' : dk]; pal = dp.cols; if (sty !== 12 && hash(hid, 77) < dp.brick) { layer = LAYER.redbrick; pal = BRICKPAL; } }
  if (sty === 0 && layer === LAYER.old && dk === 'walled' && hash(hid, 79) < .4) { layer = hash(hid, 81) < .5 ? LAYER.haveli : LAYER.plaster; pal = WALLED_PAINT; } // lime-washed and painted houses among the bare brick
  const modern = sty === 12 || (dk === 'posh' && (sty === 2 || sty === 3) && H < 14); // DHA/Gulberg houses and small plazas
  if (modern && layer !== LAYER.redbrick) layer = LAYER.villa;
  if (spanish) pal = ['#f3e7cf', '#efdcbc', '#f6ead6', '#e9d5b5', '#f4e1c6', '#fbf3e4'];
  else if (sty === 5) pal = GLASS;
  const tint = jitterTint(tintOf(pal[Math.floor(h1 * pal.length)], layer), hid, 980, layer === LAYER.redbrick ? .7 : 1);
  const roofT = jitterTint(tintOf(sty <= 3 || sty === 12 ? ROOFPAL[Math.floor(hash(hid, 986) * ROOFPAL.length)] : S.roof, LAYER.roof), hid, 983, 1.4);
  const ub = Math.floor(h2 * 4) * .25, vb = Math.floor(h3 * 4) * .25;
  const par = S.par && H < 34 && HIGH() ? .55 + hash(hid, 991) * .8 : 0; // every roofline its own parapet height
  const shopsMajor = sty <= 1 || sty === 5 || (sty === 4 && h1 < .5) || sty === 2 || sty === 3;
  // every building gets its own facade design: bay width, floor height, window shape/size, frames, shutters, grilles, ledges
  const PROC = sty <= 4 && sty !== 5 || sty === 9 || sty === 12, SHUF = sty === 5;
  let bayW = 3.5, flH = 3.2, dsgBase = null;
  if (PROC) {
    const r = k => hash(hid, 300 + k);
    bayW = sty === 0 ? 2.5 + r(1) * 1.0 : sty === 1 ? 3.0 + r(1) * .9 : sty === 2 ? 2.7 + r(1) * 1.7 : sty === 3 ? 3.1 + r(1) * 1.6 : 3.1 + r(1) * 1.1;
    flH = 3.0 + r(2) * .5;
    const W = sty === 0 ? [[4, 5], [1, 3], [2, 2], [8, 1], [7, 1]] : sty === 1 ? [[4, 5], [2, 2], [7, 2]] : sty === 4 || sty === 9 ? [[4, 4], [2, 4], [7, 2]] : sty === 3 ? [[6, 4], [1, 4], [5, 2], [7, 1]] : [[1, 5], [5, 2], [3, 2], [6, 2], [2, 2], [7, 2]];
    let tw = r(3) * W.reduce((a, b) => a + b[1], 0), shape = W[0][0]; for (const [sp, pw] of W) { if ((tw -= pw) <= 0) { shape = sp; break; } }
    let misc = 0;
    if ((sty <= 1 || sty === 4) ? r(8) < .6 : r(8) < .16) misc |= 1;
    misc |= Math.floor(r(9) * 8) << 1;
    if ((sty === 2 || sty === 3) && r(10) < .5) misc |= 16;
    if ((sty === 4 || sty === 9) ? r(11) < .6 : r(11) < .14) misc |= 32;
    if (r(12) < .45) misc |= 64;
    dsgBase = [shape | (Math.floor(r(4) * 16) << 4), Math.floor(r(5) * 255), Math.floor(r(6) * 63) | (Math.floor(r(7) * 4) << 6), misc];
    if (modern) { // DHA villas: big glass, slim dark or aluminium frames; Spanish ones get arches and wooden frames
      bayW = 3.4 + r(1) * 1.3; flH = 3.3 + r(2) * .35;
      const VW = spanish ? [[4, 5], [7, 2], [5, 2]] : [[1, 4], [7, 3], [6, 2], [5, 2]], FR = spanish ? [3, 10, 15, 0] : [2, 12, 6, 7, 13, 1];
      let t2 = r(3) * VW.reduce((a, b) => a + b[1], 0), sh2 = VW[0][0]; for (const [sp, pw] of VW) { if ((t2 -= pw) <= 0) { sh2 = sp; break; } }
      dsgBase = [sh2 | (FR[Math.floor(r(4) * FR.length)] << 4), spanish ? 90 + Math.floor(r(5) * 90) : 150 + Math.floor(r(5) * 105), 36 + Math.floor(r(6) * 27) | (Math.floor(r(7) * 2) << 6), (spanish && r(12) < .6 ? 64 : 0) | (spanish && r(11) < .2 ? 32 : 0)];
    }
  } else if (SHUF) dsgBase = [15, Math.floor(hash(hid, 305) * 255), Math.floor(hash(hid, 306) * 255), 0];
  if (sty === 12 && dsgBase && area >= 55 && area <= 1600 && H < 15) { buildVilla(id, o, P, H, hid, tint, wb, extra, segs, dsgBase, bayW, ub, vb, spanish, area); return; }
  const floorsP = Math.max(1, Math.floor((H - band) / flH + .25)), fronts = [];
  for (let k = 0; k < n; k++) {
    const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % n], dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < .05) continue;
    segs.push(x0, z0, x1, z1);
    const fr = B.fr[o + k]; if (modern && fr && len > 3.5) fronts.push([x0, z0, x1, z1, len]);
    const bays = Math.max(len >= 2.2 ? 1 : 0, Math.floor(len / bayW)), uc = ub + (bays % 2 ? .125 : 0), u0 = uc - len / (8 * bayW), u1 = uc + len / (8 * bayW);
    const dsg = dsgBase ? [len < 1.6 && PROC ? 0 : dsgBase[0], dsgBase[1], dsgBase[2], dsgBase[3] | (fr ? 128 : 0)] : undefined;
    if (band) {
      let lay = LAYER.gates, strip = 3;
      if (fr) {
        const shop = sty <= 1 || (fr === 2 && shopsMajor) || (fr === 1 && (sty === 2 || sty === 3) && hash(hid, 9 + k) < .45);
        if (shop) { lay = LAYER.shops; strip = Math.floor(hash(hid, 20 + k) * 4); } else strip = Math.floor(hash(hid, 30 + k) * 3);
      }
      const t = jitterTint([255, 255, 255, lay], hid, 970 + k * 3, .7);
      wb.wall(x0, z0, x1, z1, 0, band, u0, u1, 1 - (strip + 1) / 4, 1 - strip / 4, t);
      if (lay === LAYER.shops && len > 2.6 && hash(hid, 400 + k) < (dk === 'posh' ? .25 : .62)) { // canvas awnings over the shops
        const nx = dz / len, nz = -dx / len, ry = Math.atan2(nx, nz), nb = Math.max(1, Math.round(len / 3.2)), bw = len / nb, dep = 1.1 + hash(hid, 410 + k) * .7;
        for (let q = 0; q < nb; q++) { if (hash(hid, 420 + k * 31 + q) > .78) continue; const tq = (q + .5) * bw, px = x0 + dx / len * tq, pz = z0 + dz / len * tq, ac = T_FLAT(AWN[Math.floor(hash(hid, 430 + k * 17 + q) * AWN.length)]);
          wb.boxY(px + nx * dep / 2, band - .45, pz + nz * dep / 2, bw - .12, .05, dep, ry, ac); wb.boxY(px + nx * (dep - .02), band - .78, pz + nz * (dep - .02), bw - .12, .33, .04, ry, ac); }
      }
    }
    wb.wall(x0, z0, x1, z1, band, H + par, u0, u1, vb, vb + (H + par - band) / (4 * flH), tint, 0, dsg);
    if (fr && S.band && floorsP >= 2 && len > 3) {
      const nx = dz / len, nz = -dx / len, ry = Math.atan2(nx, nz);
      for (let f = 0; f < floorsP; f++) for (let b2 = 0; b2 < bays; b2++) {
        const r = hash(hid, 100 + k * 61 + f * 7 + b2);
        const t = (len - bays * bayW) / 2 + (b2 + .5) * bayW, px = x0 + dx / len * t, pz = z0 + dz / len * t, fy = band + f * flH;
        if ((sty === 2 || sty === 3 || sty === 12 || sty === 5) && hash(hid, 500 + k * 37 + f * 11 + b2) < (dk === 'posh' ? .1 : dk === 'mid' ? .085 : .05)) extra.ac.push(px + dx / len * (bayW * .3) + nx * .2, fy + .55, pz + dz / len * (bayW * .3) + nz * .2, ry);
        if (r > .14 && (sty === 2 || sty === 3) && dk !== 'posh' && h3 < .7) { wb.boxY(px + nx * .3, fy + flH - .62, pz + nz * .3, Math.min(bayW * .78, 2.4), .07, .6, ry, tint); continue; }
        if (r > (sty <= 1 && dk === 'walled' ? .3 : .14)) continue;
        if (sty <= 1 && r < (dk === 'walled' ? .24 : .09)) {
          const wood = T_FLAT(['#6b4428', '#5a3a22', '#7a5233', '#4a5a3a'][Math.floor(r * 40) % 4]);
          wb.boxY(px + nx * .45, fy + .35, pz + nz * .45, 2.2, 1.8, .9, ry, wood); wb.boxY(px + nx * .55, fy + 2.15, pz + nz * .55, 2.6, .16, 1.2, ry, T_FLAT('#3d2616'));
        } else if (sty === 2 || sty === 3 || sty === 5) {
          if (r < .07) wb.boxY(px + nx * .25 + dx / len * .9, fy + .2, pz + nz * .25 + dz / len * .9, .85, .55, .45, ry, T_FLAT('#e3e3df'));
          else if (f > 0 && sty !== 5) { wb.boxY(px + nx * .65, fy - .05, pz + nz * .65, 3.2, .12, 1.3, ry, T_FLAT('#a9a39a')); wb.boxY(px + nx * 1.28, fy + .07, pz + nz * 1.28, 3.2, .85, .05, ry, T_FLAT('#3d3d3d')); }
        }
      }
    }
  }
  // roof
  const flatTop = H;
  const tris = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[1])), []);
  wb.ensure(n, tris.length * 3);
  const base = wb.n;
  for (const [x, z] of P) wb.v(x, flatTop, z, 0, 1, 0, x / 7, z / 7, roofT);
  for (const [a, b2, c2] of tris) {
    const ax = P[a][0], az = P[a][1], bx = P[b2][0], bz = P[b2][1], qx = P[c2][0], qz = P[c2][1];
    if ((bz - az) * (qx - ax) - (bx - ax) * (qz - az) > 0) { wb.I[wb.ni++] = base + a; wb.I[wb.ni++] = base + b2; wb.I[wb.ni++] = base + c2; }
    else { wb.I[wb.ni++] = base + a; wb.I[wb.ni++] = base + c2; wb.I[wb.ni++] = base + b2; }
  }
  if (par) { // inner face of parapet
    const pt = jitterTint(T_FLAT(sty <= 1 ? '#a77a5c' : '#cfc7ba'), hid, 993, 1.2);
    for (let k = 0; k < n; k++) {
      const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0); if (len < .4) continue;
      const nx = (z1 - z0) / len, nz = -(x1 - x0) / len;
      wb.wall(x1 - nx * .22, z1 - nz * .22, x0 - nx * .22, z0 - nz * .22, flatTop, flatTop + par, 0, .02, 0, .02, pt);
    }
  }
  if (modern && area > 60 && area < 900 && H < 14) villaExtras(P, H, par, hid, tint, wb, fronts, flH, floorsP, spanish);
  // rooftop life
  if ((sty <= 3 || sty === 12) && area > 30) {
    const nt = area > 90 ? 1 + Math.floor(h1 * 2.2) : (h2 < .5 ? 1 : 0);
    for (let t2 = 0; t2 < nt; t2++) {
      const ox = (hash(hid, 200 + t2) - .5) * Math.sqrt(area) * .45, oz = (hash(hid, 210 + t2) - .5) * Math.sqrt(area) * .45;
      if (!pointInPoly(cx + ox, cz + oz, P)) continue;
      wb.prism(cx + ox, flatTop, cz + oz, .5 + hash(hid, 225 + t2) * .25, .95 + hash(hid, 227 + t2) * .45, 7, T_FLAT(['#1b1c1e', '#1b1c1e', '#1b1c1e', '#232a2e', '#e8e2d0', '#2f5f8f', '#8a8d8f'][Math.floor(hash(hid, 220 + t2) * 7)]));
    }
    if (area > 70 && h3 < .38 && pointInPoly(cx, cz, P)) wb.boxY(cx, flatTop, cz, 3, 2.5, 3, Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]), tint);
  }
  if (sty === 5 && area > 200 && h3 < .5) for (let t2 = 0; t2 < 3; t2++) { const ox = (hash(hid, 230 + t2) - .5) * 8, oz = (hash(hid, 240 + t2) - .5) * 8; if (pointInPoly(cx + ox, cz + oz, P)) wb.boxY(cx + ox, flatTop, cz + oz, 1.6, 1.1, 1.6, 0, T_FLAT('#a6abaf')); }
  if (S.cren) {
    for (let k = 0; k < n; k++) {
      const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
      for (let s = 1.2; s < len - .6; s += 2.4) { const f = s / len, nx = (z1 - z0) / len, nz = -(x1 - x0) / len; wb.boxY(x0 + (x1 - x0) * f - nx * .3, flatTop, z0 + (z1 - z0) * f - nz * .3, 1.1, 1, .6, ry, tintOf('#ffffff', LAYER.redbrick)); }
      if (area > 1200 && k % 2 === 0) wb.prism(x0, 0, z0, 1.7, flatTop + 3.2, 8, tintOf('#ffffff', LAYER.redbrick));
    }
  }
  if (S.dome && area > 25) {
    const r = clamp(Math.sqrt(area) * .3, 1.6, 9), col = sty === 7 ? (h2 < .45 ? '#f4f2ea' : h2 < .75 ? '#5aa469' : '#d6a64a') : (h2 < .55 ? '#f4f2ea' : h2 < .85 ? '#4f9a62' : '#e0c88a');
    if (pointInPoly(cx, cz, P)) {
      cyl(extra.marble, cx, flatTop, cz, r * .92, r * .95, r * .45, 16, col); dome(extra.marble, cx, flatTop + r * .45, cz, r, col, .9);
      cyl(extra.gold, cx, flatTop + r * .45 + r * 1.32, cz, .05, r * .07, r * .5, 6, '#e0b24a');
    }
    if (sty === 6 && area > 260) {
      const [ax, az] = P[0], [bx, bz] = P[Math.floor(n / 2)];
      for (const [mx, mz] of [[ax, az], [bx, bz]]) {
        const ix = lerp(mx, cx, .08), iz = lerp(mz, cz, .08), hgt = flatTop + 9 + h1 * 6;
        cyl(extra.marble, ix, 0, iz, .75, .95, hgt, 8, '#f1eee6'); cyl(extra.marble, ix, hgt, iz, 1.25, .8, .5, 8, '#e6e0d2');
        cyl(extra.marble, ix, hgt + .5, iz, .6, .6, 1.8, 8, '#f1eee6'); dome(extra.marble, ix, hgt + 2.3, iz, .72, col);
      }
    }
  }
  if ((sty === 2 || sty === 3 || sty === 5) && h2 > .955 && H < 26 && area > 80) {
    for (let k = 0; k < n; k++) {
      if (B.fr[o + k] !== 2) continue;
      const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0); if (len < 8) continue;
      const nx = (z1 - z0) / len, nz = -(x1 - x0) / len, mx = (x0 + x1) / 2 - nx * 1.5, mz = (z0 + z1) / 2 - nz * 1.5, dx = (x1 - x0) / len, dz = (z1 - z0) / len;
      const w = Math.min(10, len - 1), y0 = flatTop + 2.2, hh = w * .5, idx = Math.floor(h1 * 4), su0 = (idx % 2) * .5, sv1 = 1 - (idx >> 1) * .5;
      for (const s of [-1, 1]) wb.boxY(mx + dx * s * w * .3, flatTop, mz + dz * s * w * .3, .3, 2.2 + hh, .3, 0, T_FLAT('#3a3d42'));
      wb.wall(mx - dx * w / 2, mz - dz * w / 2, mx + dx * w / 2, mz + dz * w / 2, y0, y0 + hh, su0, su0 + .5, sv1 - .5, sv1, [255, 255, 255, LAYER.bill], .02);
      wb.wall(mx + dx * w / 2, mz + dz * w / 2, mx - dx * w / 2, mz - dz * w / 2, y0, y0 + hh, 0, .02, 0, .02, T_FLAT('#2a2c30'), .02);
      break;
    }
  }
}


// DHA houses: modern boxes with a cantilevered roof slab, a floor band, a brick-tile or stone feature wall, a porch and
// a glass-railed balcony; about a quarter are 'Spanish', with sloped terracotta eaves (their windows are arched)
function villaExtras(P, H, par, hid, tint, wb, fronts, flH, floorsP, spanish) {
  const r = k => hash(hid, 600 + k), n = P.length, top = H + par;
  const off = o => P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const n1x = (p[1] - a[1]) / l1, n1z = -(p[0] - a[0]) / l1, n2x = (b[1] - p[1]) / l2, n2z = -(b[0] - p[0]) / l2; let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const cs = Math.max(.5, mx * n1x + mz * n1z); return [p[0] + mx * o / cs, p[1] + mz * o / cs]; });
  const cap = (Q, y, up, t) => { const tris = THREE.ShapeUtils.triangulateShape(Q.map(p => new THREE.Vector2(p[0], p[1])), []); wb.ensure(Q.length, tris.length * 3); const base = wb.n;
    for (const [x, z] of Q) wb.v(x, y, z, 0, up ? 1 : -1, 0, 0, 0, t);
    for (const [a, b, c] of tris) { const cr = (Q[b][1] - Q[a][1]) * (Q[c][0] - Q[a][0]) - (Q[b][0] - Q[a][0]) * (Q[c][1] - Q[a][1]); if ((cr > 0) === up) { wb.I[wb.ni++] = base + a; wb.I[wb.ni++] = base + b; wb.I[wb.ni++] = base + c; } else { wb.I[wb.ni++] = base + a; wb.I[wb.ni++] = base + c; wb.I[wb.ni++] = base + b; } } };
  const slabT = T_FLAT(r(2) < .55 ? '#f2f1ec' : r(2) < .8 ? '#3a3b3e' : '#7c5a3c');
  if (spanish) { // sloped tiled eaves all round
    const Q = off(.75), tile = T_FLAT(r(3) < .6 ? '#a24a2e' : '#8e3f2a');
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, [ax, az] = P[k], [bx, bz] = P[k2], [cx, cz] = Q[k2], [dx, dz] = Q[k], len = Math.hypot(bx - ax, bz - az); if (len < .3) continue;
      const nx = (bz - az) / len * .52, nz = -(bx - ax) / len * .52; wb.ensure(4, 6);
      const a = wb.v(ax, top + .05, az, nx, .85, nz, 0, 0, tile), b = wb.v(bx, top + .05, bz, nx, .85, nz, 0, 0, tile), c = wb.v(cx, top - .42, cz, nx, .85, nz, 0, 0, tile), d = wb.v(dx, top - .42, dz, nx, .85, nz, 0, 0, tile);
      wb.quadIdx(a, d, c, b); }
  } else if (r(1) < .7) { // a thin roof slab sailing out past the walls
    const ov = .55 + r(4) * .6, Q = off(ov);
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; if (Math.hypot(Q[k2][0] - Q[k][0], Q[k2][1] - Q[k][1]) < .2) continue; wb.wall(Q[k][0], Q[k][1], Q[k2][0], Q[k2][1], H - .04, H + .24, 0, .02, 0, .02, slabT); }
    cap(Q, H + .24, true, slabT); cap(Q, H - .04, false, slabT);
  }
  fronts.sort((a, b) => b[4] - a[4]);
  for (let fi = 0; fi < Math.min(2, fronts.length); fi++) {
    const [x0, z0, x1, z1, len] = fronts[fi], dx = (x1 - x0) / len, dz = (z1 - z0) / len, nx = dz, nz = -dx, ry = Math.atan2(nx, nz), at = t => [x0 + dx * t, z0 + dz * t];
    if (!spanish && floorsP >= 2 && r(10 + fi) < .6) { const [mx, mz] = at(len / 2); wb.boxY(mx + nx * .22, flH - .12, mz + nz * .22, len + .3, .18, .45, ry, slabT); }
    if (fi === 0 && len > 5 && r(20) < .58) { // feature wall in brick tiles, stone or charcoal
      const fw = Math.min(len * .4, 1.6 + r(21) * 1.8), t0 = r(22) < .5 ? .15 : len - fw - .15, kind = r(23), lay = kind < .5 ? tintOf('#ffffff', LAYER.redbrick) : kind < .8 ? tintOf('#ffffff', LAYER.stone) : T_FLAT('#3c3d40');
      const [ax, az] = at(t0), [bx, bz] = at(t0 + fw), o = .3, hh = top + .15, rp = kind < .5 ? 22 : 3, us = fw / rp, vs = hh / rp;
      wb.wall(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, 0, hh, 0, us, 0, vs, lay);
      wb.wall(ax, az, ax + nx * o, az + nz * o, 0, hh, 0, o / rp, 0, vs, lay); wb.wall(bx + nx * o, bz + nz * o, bx, bz, 0, hh, 0, o / rp, 0, vs, lay);
      wb.capPoly([[ax, az], [bx, bz], [bx + nx * o, bz + nz * o], [ax + nx * o, az + nz * o]], hh, lay, 0);
    }
    if (fi === 0 && len > 6.5 && r(30) < .45) { // porch canopy on two slim columns
      const t = len * (r(31) < .5 ? .3 : .7), [px, pz] = at(t), dep = 2.4 + r(32) * .8, w = 3.2 + r(33) * .9;
      wb.boxY(px + nx * dep / 2, 2.85, pz + nz * dep / 2, w, .2, dep, ry, slabT);
      for (const s of [-1, 1]) wb.boxY(px + nx * (dep - .2) + dx * s * (w / 2 - .2), 0, pz + nz * (dep - .2) + dz * s * (w / 2 - .2), .24, 2.85, .24, ry, T_FLAT(spanish ? '#efe4cf' : '#e9e8e4'));
    }
    if (floorsP >= 2 && len > 4.5 && r(40 + fi) < .42) { // first-floor balcony with a glass rail
      const t = len * (.25 + r(42 + fi) * .5), [bx, bz] = at(t), w = Math.min(len - 1, 2.6 + r(44) * 1.6);
      wb.boxY(bx + nx * .55, flH - .1, bz + nz * .55, w, .16, 1.1, ry, slabT);
      wb.boxY(bx + nx * 1.07, flH + .06, bz + nz * 1.07, w, 1.0, .04, ry, spanish ? T_FLAT('#2a2522') : T_FLAT('#9dbac6'));
    }
  }
}

// ================= DHA houses (style 12) =================
// Each house stands on its real footprint at its real measured height (Google Open Buildings 2.5D, 2023). Where
// that raster resolves a lower end inside the footprint (a porch, a one-storey wing, a terrace) the house is built
// that way; the rest get one of the common DHA forms: an upper floor over an open car porch, an upper floor set back
// behind a front terrace, or a full two-storey box. On the roof a stair room (mumty) with water tanks; parapets or
// glass rails on every roof edge; on the street side box frames, fins, timber slats, cladding and floor bands.
function clipHalf(P, dx, dz, s) { // the part of P where (x,z).(dx,dz) >= s
  const out = [], n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], ta = a[0] * dx + a[1] * dz - s, tb = b[0] * dx + b[1] * dz - s;
    if (ta >= 0) out.push(a);
    if ((ta >= 0) !== (tb >= 0)) { const f = ta / (ta - tb); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  }
  const Q = [];
  for (const p of out) { const q = Q[Q.length - 1]; if (!q || Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > .05) Q.push(p); }
  while (Q.length > 2 && Math.abs(Q[0][0] - Q[Q.length - 1][0]) + Math.abs(Q[0][1] - Q[Q.length - 1][1]) < .05) Q.pop();
  return Q.length >= 3 && polyArea(Q) > 1.5 ? Q : null;
}
function capShape(wb, Q, y, up, t, uvs = 0, holes = []) { // any simple polygon (with holes), facing up or down
  const V = [...Q, ...holes.flat()], tris = THREE.ShapeUtils.triangulateShape(Q.map(p => new THREE.Vector2(p[0], p[1])), holes.map(h => h.map(p => new THREE.Vector2(p[0], p[1]))));
  wb.ensure(V.length, tris.length * 3); const base = wb.n;
  for (const [x, z] of V) wb.v(x, y, z, 0, up ? 1 : -1, 0, uvs ? x / uvs : 0, uvs ? z / uvs : 0, t);
  for (const [a, b, c] of tris) { const cr = (V[b][1] - V[a][1]) * (V[c][0] - V[a][0]) - (V[b][0] - V[a][0]) * (V[c][1] - V[a][1]); if ((cr > 0) === up) { wb.I[wb.ni++] = base + a; wb.I[wb.ni++] = base + b; wb.I[wb.ni++] = base + c; } else { wb.I[wb.ni++] = base + a; wb.I[wb.ni++] = base + c; wb.I[wb.ni++] = base + b; } }
}
function offPoly(P, o) { // mitred outward offset
  const n = P.length; return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const n1x = (p[1] - a[1]) / l1, n1z = -(p[0] - a[0]) / l1, n2x = (b[1] - p[1]) / l2, n2z = -(b[0] - p[0]) / l2; let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const cs = Math.max(.5, mx * n1x + mz * n1z); return [p[0] + mx * o / cs, p[1] + mz * o / cs]; });
}
function box6(wb, cx, y0, cz, w, h, d, ry, t) { // boxY with a bottom face too, for things that hang in the air
  wb.boxY(cx, y0, cz, w, h, d, ry, t);
  const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2, P = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + a * c + b * s, cz - a * s + b * c]);
  wb.ensure(4, 6); const base = wb.n; for (const [x, z] of P) wb.v(x, y0, z, 0, -1, 0, 0, 0, t);
  const ar = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]), I = wb.I;
  if (ar < 0) { I[wb.ni++] = base; I[wb.ni++] = base + 2; I[wb.ni++] = base + 1; I[wb.ni++] = base; I[wb.ni++] = base + 3; I[wb.ni++] = base + 2; }
  else { I[wb.ni++] = base; I[wb.ni++] = base + 1; I[wb.ni++] = base + 2; I[wb.ni++] = base; I[wb.ni++] = base + 2; I[wb.ni++] = base + 3; }
}
function quad4(wb, A, Bq, C, D, nx, ny, nz, t) { // any quad A-B-C-D, made to face along (nx,ny,nz)
  const ux = Bq[0] - A[0], uy = Bq[1] - A[1], uz = Bq[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  wb.ensure(4, 6); const a = wb.v(A[0], A[1], A[2], nx, ny, nz, 0, 0, t), b = wb.v(Bq[0], Bq[1], Bq[2], nx, ny, nz, 0, 0, t), c = wb.v(C[0], C[1], C[2], nx, ny, nz, 0, 0, t), d = wb.v(D[0], D[1], D[2], nx, ny, nz, 0, 0, t);
  if (cx * nx + cy * ny + cz * nz > 0) wb.quadIdx(a, b, c, d); else wb.quadIdx(a, d, c, b);
}
const GLASS_T = [255, 255, 255, 15], GLASS_D = [10, 0, 0, 0]; // dark glossy glass panels (design 10 on the villa layer)
const VILLA_STATS = { measured: 0, step: 0, porch: 0, over: 0, block: 0 };
function buildVilla(id, o, P, H0, hid, tint, wb, extra, segs, dsgBase, bayW, ub, vb, spanish, area) {
  const r = k => hash(hid, 700 + k), n = P.length;
  for (let k = 0; k < n; k++) { const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % n]; if (Math.hypot(x1 - x0, z1 - z0) >= .05) segs.push(x0, z0, x1, z1); }
  // storeys from the measured height: a plinth a few steps up, then floors of 3.05 - 4.1 m
  const pl = .45 + r(1) * .4, nF = Math.max(1, Math.round((H0 - pl) / 3.55)), flH = clamp((H0 - pl) / nF, 3.05, 4.1), H = pl + nF * flH;
  // the house's own axes (its longest wall) and its street front (its longest wall on a road)
  let L0 = 0, ax = 1, az = 0, fL = 0, fnx = 0, fnz = 1;
  for (let k = 0; k < n; k++) { const [x0, z0] = P[k], [x1, z1] = P[(k + 1) % n], l = Math.hypot(x1 - x0, z1 - z0); if (l < .05) continue;
    if (l > L0) { L0 = l; ax = (x1 - x0) / l; az = (z1 - z0) / l; } if (B.fr[o + k] && l > fL) { fL = l; fnx = (z1 - z0) / l; fnz = -(x1 - x0) / l; } }
  if (!fL) { fnx = az; fnz = -ax; }
  const span = (Q, ux, uz) => { let a = 1e9, b = -1e9; for (const p of Q) { const t = p[0] * ux + p[1] * uz; if (t < a) a = t; if (t > b) b = t; } return [a, b]; };
  const M = B.mz, m0 = M ? M[id * 3] : 0, a0 = Math.atan2(az, ax), Q4 = Math.PI / 2;
  let dx = -fnx, dz = -fnz, kind = 'block', s = 0, lowTop = H;   // (dx,dz): from the low end towards the high end
  if (m0 > 0) { // measured: which end is low, how low, and how much of the house stays high
    const th = a0 + Math.round((M[id * 3 + 1] / 256 * 2 * Math.PI - a0) / Q4) * Q4, fh = clamp(M[id * 3 + 2] / 255, .3, .85);
    dx = Math.cos(th); dz = Math.sin(th);
    const nLow = clamp(Math.round((m0 / 2 - pl) / flH), 0, nF - 1);
    let [lo, hi] = span(P, dx, dz); for (let it = 0; it < 14; it++) { const mid = (lo + hi) / 2, q = clipHalf(P, dx, dz, mid); if ((q ? polyArea(q) : 0) > fh * area) lo = mid; else hi = mid; }
    s = (lo + hi) / 2; kind = nLow ? 'step' : 'porch'; lowTop = pl + Math.max(1, nLow) * flH; VILLA_STATS.measured++;
  } else if (nF >= 2) { // not resolved by the raster: one of the usual DHA forms
    const q = r(2); kind = q < .36 ? 'over' : q < .74 ? 'step' : 'block';
    s = span(P, dx, dz)[0] + (kind === 'over' ? 3 + r(3) * 1.5 : 2.4 + r(3) * 1.8); lowTop = kind === 'over' ? H : pl + (nF - 1) * flH;
  }
  let A = null, Lw = null;
  if (kind !== 'block') {
    const [t0, t1] = span(P, dx, dz);
    if (kind === 'porch' && s - t0 > 6.5) { kind = nF >= 2 ? 'step' : 'block'; lowTop = pl + flH; } // too deep for a porch: a one-storey wing
    if (kind !== 'block') { if (s - t0 < 1.8 || t1 - s < 4.5) kind = 'block'; else { A = clipHalf(P, dx, dz, s); Lw = clipHalf(P, -dx, -dz, -s); if (!A || !Lw) kind = 'block'; } }
  }
  VILLA_STATS[kind]++;
  const pcs = [], slabB = pl + flH - .26;
  if (kind === 'block') pcs.push({ Q: P, y0: 0, top: H });
  else {
    pcs.push({ Q: A, y0: 0, top: H });
    const toFront = -(dx * fnx + dz * fnz) > .7, ex = -dz, ez = dx;
    let porch = null, room = null;
    if (kind !== 'porch' && toFront && (kind === 'over' || r(4) < .45)) { // an open car porch on one side of the low end
      const [u0, u1] = span(Lw, ex, ez);
      if (u1 - u0 >= 8.5) { const pw = 3.4 + r(5) * 1.3, left = r(6) < .5;
        porch = left ? clipHalf(Lw, -ex, -ez, -(u0 + pw)) : clipHalf(Lw, ex, ez, u1 - pw); room = left ? clipHalf(Lw, ex, ez, u0 + pw) : clipHalf(Lw, -ex, -ez, -(u1 - pw)); }
    }
    if (porch && room) pcs.push({ Q: porch, y0: slabB, top: lowTop, open: true }, { Q: room, y0: 0, top: lowTop });
    else if (kind === 'porch' || kind === 'over') pcs.push({ Q: Lw, y0: slabB, top: kind === 'over' ? H : pl + flH, open: true });
    else pcs.push({ Q: Lw, y0: 0, top: lowTop });
    // T-junctions: split every edge where another piece's corner sits on it, so each edge has one neighbour
    for (const pc of pcs) { const Q = pc.Q, out = [];
      for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length], ex2 = b[0] - a[0], ez2 = b[1] - a[1], L2 = ex2 * ex2 + ez2 * ez2; out.push(a); if (L2 < 1e-4) continue;
        const ins = [];
        for (const o2 of pcs) if (o2 !== pc) for (const p of o2.Q) { const t = ((p[0] - a[0]) * ex2 + (p[1] - a[1]) * ez2) / L2; if (t <= .01 || t >= .99) continue; const qx = a[0] + ex2 * t - p[0], qz = a[1] + ez2 * t - p[1]; if (qx * qx + qz * qz < 1e-3) ins.push([t, p]); }
        ins.sort((u, v) => u[0] - v[0]); for (const q of ins) out.push([q[1][0], q[1][1]]); }
      pc.Q = out; }
  }
  // materials
  const roofT = T_FLAT(r(7) < .5 ? '#c9c4bb' : '#b9b3a9'), terT = T_FLAT(['#c4b49c', '#b3a593', '#d3ccc0', '#a39684'][Math.floor(r(8) * 4)]);
  const plT = r(9) < .55 ? tintOf(['#ffffff', '#e6ddd0', '#c9c4bd'][Math.floor(r(19) * 3)], LAYER.granite) : tintOf(['#ffffff', '#efe6d6'][Math.floor(r(19) * 2)], LAYER.stone), ceilT = T_FLAT('#ebe7df'), parT = T_FLAT('#d0c8bb');
  const sr = r(10), slabT = T_FLAT(sr < .5 ? '#f2f1ec' : sr < .78 ? '#3a3b3e' : '#7c5a3c'), edgeT = T_FLAT('#e9e7e1');
  const railT = T_FLAT('#2b2c2e'), glassRail = !spanish && r(12) < .55, parH = .95;
  const colT = spanish ? T_FLAT('#efe4cf') : T_FLAT(sr < .5 ? '#ecebe6' : '#3a3b3e'), tileT = T_FLAT(r(15) < .6 ? '#a24a2e' : '#8e3f2a'), tileU = T_FLAT('#5e3424');
  const dsgF = [dsgBase[0], dsgBase[1], dsgBase[2], dsgBase[3] | 128];
  const inPc = (x, z) => { for (let i = 0; i < pcs.length; i++) if (pointInPoly(x, z, pcs[i].Q)) return i; return -1; };
  const sub = (a0_, a1, b0, b1) => { const out = []; if (b0 > a0_ + .03) out.push([a0_, Math.min(a1, b0)]); if (b1 < a1 - .03) out.push([Math.max(a0_, b1), a1]); return out.filter(q => q[1] - q[0] > .03); };
  const uvU = len => { const bays = Math.max(len >= 2.2 ? 1 : 0, Math.floor(len / bayW)), uc = ub + (bays % 2 ? .125 : 0); return [uc - len / (8 * bayW), uc + len / (8 * bayW)]; };
  const vOf = y => vb + (y - pl) / (4 * flH);
  const facade = (x0, z0, x1, z1, len, ya, yb, front) => {
    if (ya < pl - .02) { const yt = Math.min(yb, pl); wb.wall(x0, z0, x1, z1, ya, yt, 0, len / 3.6, 0, (yt - ya) / 3.6, plT); ya = yt; }
    if (yb - ya < .04) return;
    const [u0, u1] = uvU(len);
    wb.wall(x0, z0, x1, z1, ya, yb, u0, u1, vOf(ya), vOf(yb), tint, 0, yb - ya < 1.4 || len < 1.6 ? undefined : front ? dsgF : dsgBase);
  };
  const parapet = (x0, z0, x1, z1, len, nx, nz, y, top) => {
    const ix0 = x0 - nx * .2, iz0 = z0 - nz * .2, ix1 = x1 - nx * .2, iz1 = z1 - nz * .2, [u0, u1] = uvU(len);
    if (!top && glassRail) { // terraces: a low kerb and a glass rail with a dark handrail
      wb.wall(x0, z0, x1, z1, y, y + .2, u0, u1, vOf(y), vOf(y + .2), tint); wb.wall(x1, z1, x0, z0, y, y + .2, 0, .02, 0, .02, parT);
      wb.wall(x0, z0, x1, z1, y + .2, y + 1.02, 0, len / 4.8, 0, .2, GLASS_T, 0, GLASS_D); wb.wall(x1, z1, x0, z0, y + .2, y + 1.02, 0, len / 4.8, 0, .2, GLASS_T, 0, GLASS_D);
      box6(wb, (x0 + x1) / 2, y + 1.0, (z0 + z1) / 2, len, .06, .07, Math.atan2(nx, nz), railT); return;
    }
    const h = spanish && top ? .45 : parH;
    wb.wall(x0, z0, x1, z1, y, y + h, u0, u1, vOf(y), vOf(y + h), tint); wb.wall(ix1, iz1, ix0, iz0, y, y + h, 0, .02, 0, .02, parT);
    quad4(wb, [x0, y + h, z0], [x1, y + h, z1], [ix1, y + h, iz1], [ix0, y + h, iz0], 0, 1, 0, parT);
  };
  const columns = pc => {
    const Q = pc.Q, m = Q.length, air = [];
    for (let k = 0; k < m; k++) { const [x0, z0] = Q[k], [x1, z1] = Q[(k + 1) % m], len = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / len, nz = -(x1 - x0) / len, j = inPc((x0 + x1) / 2 + nx * .12, (z0 + z1) / 2 + nz * .12); air.push(j < 0 || pcs[j].y0 > .01); }
    const col = (x, z) => spanish ? wb.prism(x, 0, z, .17, pc.y0, 10, colT) : wb.boxY(x, 0, z, .3, pc.y0, .3, Math.atan2(ax, az), colT, false);
    for (let k = 0; k < m; k++) {
      const a = Q[(k + m - 1) % m], p = Q[k], b = Q[(k + 1) % m];
      if (air[(k + m - 1) % m] && air[k]) { const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
        const mx = (p[1] - a[1]) / l1 + (b[1] - p[1]) / l2, mz = -(p[0] - a[0]) / l1 - (b[0] - p[0]) / l2; col(p[0] - mx * .25, p[1] - mz * .25); }
      if (air[k]) { const len = Math.hypot(b[0] - p[0], b[1] - p[1]); if (len > 7) { const nx = (b[1] - p[1]) / len, nz = -(b[0] - p[0]) / len; col((p[0] + b[0]) / 2 - nx * .25, (p[1] + b[1]) / 2 - nz * .25); } }
    }
  };
  // walls, parapets and roofs of every piece; a wall shows only where its neighbour across the edge does not cover it
  const faces = [];
  for (const pc of pcs) {
    const Q = pc.Q, m = Q.length, top = pc.top >= H - .01;
    for (let k = 0; k < m; k++) {
      const [x0, z0] = Q[k], [x1, z1] = Q[(k + 1) % m], len = Math.hypot(x1 - x0, z1 - z0); if (len < .08) continue;
      const nx = (z1 - z0) / len, nz = -(x1 - x0) / len, j = inPc((x0 + x1) / 2 + nx * .12, (z0 + z1) / 2 + nz * .12), nb = j >= 0 ? pcs[j] : null;
      const front = !!nb || nx * fnx + nz * fnz > .7;
      for (let [ya, yb] of (nb ? sub(pc.y0, pc.top, nb.y0, nb.top) : [[pc.y0, pc.top]])) {
        if (pc.open && ya < pl + flH - .05) { const yt = Math.min(yb, pl + flH); wb.wall(x0, z0, x1, z1, ya, yt, 0, len / 8, 0, (yt - ya) / 8, edgeT); ya = yt; }
        if (yb - ya > .04) { facade(x0, z0, x1, z1, len, ya, yb, front); faces.push({ x0, z0, x1, z1, len, nx, nz, ya, yb, pc, nb }); }
      }
      if (!nb || nb.top < pc.top - .3) parapet(x0, z0, x1, z1, len, nx, nz, pc.top, top);
    }
    capShape(wb, Q, pc.top, true, top ? roofT : terT, 7);
    if (pc.open) { capShape(wb, Q, pc.y0, false, ceilT); columns(pc); }
  }
  const tops = pcs.filter(pc => pc.top >= H - .01), topQ = tops.length > 1 ? P : tops[0].Q, ex = -dz, ez = dx;
  // roof edge: Spanish houses get sloped terracotta eaves, half the modern ones a thin slab sailing past the walls
  if (spanish) {
    const Qo = offPoly(topQ, .75), m = topQ.length;
    for (let k = 0; k < m; k++) { const k2 = (k + 1) % m, [x0, z0] = topQ[k], [x1, z1] = topQ[k2], len = Math.hypot(x1 - x0, z1 - z0); if (len < .3) continue;
      const nx = (z1 - z0) / len, nz = -(x1 - x0) / len, A2 = [x0, H + .05, z0], B2 = [x1, H + .05, z1], C2 = [Qo[k2][0], H - .42, Qo[k2][1]], D2 = [Qo[k][0], H - .42, Qo[k][1]];
      quad4(wb, A2, B2, C2, D2, nx * .52, .85, nz * .52, tileT); quad4(wb, A2, B2, C2, D2, -nx * .52, -.85, -nz * .52, tileU); }
  } else if (r(13) < .5) {
    const ov = .5 + r(14) * .55, Qo = offPoly(topQ, ov), m = Qo.length;
    for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; if (Math.hypot(Qo[k2][0] - Qo[k][0], Qo[k2][1] - Qo[k][1]) < .2) continue; wb.wall(Qo[k][0], Qo[k][1], Qo[k2][0], Qo[k2][1], H - .04, H + .24, 0, .02, 0, .02, slabT); }
    capShape(wb, Qo, H + .24, true, slabT, 0, [topQ]); capShape(wb, Qo, H - .04, false, slabT, 0, [topQ]);
  }
  // stair room (mumty) with the water tanks on it, at a back corner of the top roof
  const [t0, t1] = span(topQ, dx, dz), [u0, u1] = span(topQ, ex, ez), mw = 3.1, md = 4.2, mh = 2.75, ryM = Math.atan2(dx, dz);
  let mum = null;
  if (t1 - t0 > md + 1 && u1 - u0 > mw + 1) {
    const side = r(16) < .5, cand = [[t1 - md / 2 - .3, side ? u0 + mw / 2 + .3 : u1 - mw / 2 - .3], [t1 - md / 2 - .3, side ? u1 - mw / 2 - .3 : u0 + mw / 2 + .3], [(t0 + t1) / 2, (u0 + u1) / 2]];
    for (const [tc, uc] of cand) { const x = dx * tc + ex * uc, z = dz * tc + ez * uc;
      if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => pointInPoly(x + dx * a * md / 2 + ex * b * mw / 2, z + dz * a * md / 2 + ez * b * mw / 2, topQ))) { mum = [x, z]; break; } }
  }
  const tank = (x, y, z, k) => { const q = r(18 + k); wb.prism(x, y, z, .58 + q * .15, 1.05 + q * .3, 8, T_FLAT(q < .62 ? '#1b1c1e' : q < .86 ? '#e8e2d0' : '#2f5d8a')); };
  if (mum) {
    const [x, z] = mum, fx = x - dx * md / 2, fz = z - dz * md / 2;
    wb.boxY(x, H, z, mw, mh, md, ryM, tint);
    wb.wall(fx + ex * .45, fz + ez * .45, fx - ex * .45, fz - ez * .45, H, H + 2.1, 0, .02, 0, .02, T_FLAT('#5a3d28'), .03);
    box6(wb, x, H + mh, z, mw + .5, .14, md + .5, ryM, slabT);
    const nt = r(17) < .55 ? 2 : 1; for (let q = 0; q < nt; q++) { const tc = (q - (nt - 1) / 2) * 1.45; tank(x + dx * tc, H + mh + .14, z + dz * tc, q); }
  } else { let sx = 0, sz = 0; for (const p of topQ) { sx += p[0]; sz += p[1]; } sx /= topQ.length; sz /= topQ.length; if (pointInPoly(sx, sz, topQ)) tank(sx, H, sz, 0); }
  // solar panels, tilted south, on about a quarter of the roofs
  if (r(20) < .28) {
    const cands = [[dx, dz], [-dx, -dz], [ex, ez], [-ex, -ez]]; let g = cands[0]; for (const c of cands) if (c[1] > g[1]) g = c;
    const hx = -g[1], hz = g[0], [g0, g1] = span(topQ, g[0], g[1]), [h0, h1] = span(topQ, hx, hz), rowL = Math.min(h1 - h0 - 1.4, 7), hc = (h0 + h1) / 2;
    if (rowL > 2) for (let q = 0; q < 3; q++) {
      const gc = g0 + 1.3 + q * 2.1; if (gc > g1 - 1.3) break;
      const cx2 = g[0] * gc + hx * hc, cz2 = g[1] * gc + hz * hc;
      if (mum && Math.abs((cx2 - mum[0]) * dx + (cz2 - mum[1]) * dz) < md / 2 + 1 && Math.abs((cx2 - mum[0]) * ex + (cz2 - mum[1]) * ez) < mw / 2 + rowL / 2 + .3) continue;
      const pt = (a, b) => [cx2 + g[0] * a + hx * b, cz2 + g[1] * a + hz * b];
      if (![[-.6, -rowL / 2], [.6, -rowL / 2], [.6, rowL / 2], [-.6, rowL / 2]].every(([a, b]) => { const [x, z] = pt(a, b); return pointInPoly(x, z, topQ); })) continue;
      const [lAx, lAz] = pt(.5, -rowL / 2), [lBx, lBz] = pt(.5, rowL / 2), [hAx, hAz] = pt(-.5, -rowL / 2), [hBx, hBz] = pt(-.5, rowL / 2), yl = H + .3, yh = H + .68;
      quad4(wb, [lAx, yl, lAz], [lBx, yl, lBz], [hBx, yh, hBz], [hAx, yh, hAz], g[0] * .35, .94, g[1] * .35, T_FLAT('#1c2638'));
      quad4(wb, [lAx, yl, lAz], [lBx, yl, lBz], [hBx, yh, hBz], [hAx, yh, hAz], -g[0] * .35, -.94, -g[1] * .35, T_FLAT('#8c8f93'));
      wb.wall(hAx, hAz, hBx, hBz, H, yh, 0, .02, 0, .02, T_FLAT('#6d7074')); wb.wall(hBx, hBz, hAx, hAz, H, yh, 0, .02, 0, .02, T_FLAT('#6d7074'));
      wb.wall(lAx, lAz, lBx, lBz, H, yl, 0, .02, 0, .02, T_FLAT('#6d7074')); wb.wall(lBx, lBz, lAx, lAz, H, yl, 0, .02, 0, .02, T_FLAT('#6d7074'));
    }
  }
  // split AC units on the side and back walls
  let nac = Math.floor(r(21) * 3);
  for (const f of faces) { if (nac <= 0) break; if (f.nx * fnx + f.nz * fnz > .3 || f.len < 3) continue;
    const t = f.len * (.25 + r(22 + nac) * .5), y = f.yb > pl + flH + 1.6 ? pl + flH + .5 : pl + .5; if (y < f.ya + .1 || y > f.yb - 1) continue;
    extra.ac.push(f.x0 + (f.x1 - f.x0) / f.len * t + f.nx * .2, y, f.z0 + (f.z1 - f.z0) / f.len * t + f.nz * .2, Math.atan2(f.nx, f.nz)); nac--; }
  // the street side: floor bands, a box frame (often with fins), timber slats, a stone or brick feature wall, the front door
  const bandOn = r(25) < .65;
  for (const f of faces) { if (f.nx * fnx + f.nz * fnz < .7 || f.len < 3) continue;
    const ry = Math.atan2(f.nx, f.nz), mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2;
    for (let fl = 1; fl < nF; fl++) { const y = pl + fl * flH; if (f.ya > y - .3 || f.yb < y + .3) continue;
      if (spanish) { const ux = (f.x1 - f.x0) / f.len, uz = (f.z1 - f.z0) / f.len, e0 = [f.x0 - ux * .1, f.z0 - uz * .1], e1 = [f.x1 + ux * .1, f.z1 + uz * .1], A2 = [e0[0], y + .12, e0[1]], B2 = [e1[0], y + .12, e1[1]], C2 = [e1[0] + f.nx * .6, y - .2, e1[1] + f.nz * .6], D2 = [e0[0] + f.nx * .6, y - .2, e0[1] + f.nz * .6];
        quad4(wb, A2, B2, C2, D2, f.nx * .47, .88, f.nz * .47, tileT); quad4(wb, A2, B2, C2, D2, -f.nx * .47, -.88, -f.nz * .47, tileU); }
      else if (bandOn) box6(wb, mx + f.nx * .22, y - .15, mz + f.nz * .22, f.len + .2, .16, .45, ry, slabT);
    }
  }
  let show = null, best = 0;
  for (const f of faces) { const c = f.nx * fnx + f.nz * fnz; if (c < .7) continue; const sc = f.len * (f.yb - Math.max(f.ya, pl + flH * .9)); if (sc > best) { best = sc; show = f; } }
  let frameSide = 0;
  if (show && nF >= 2 && show.len > 4.5 && !spanish && r(26) < .55 && show.yb - Math.max(show.ya, pl + flH) > 2.4) { // a deep box frame round the upper floor
    const f = show, ux = (f.x1 - f.x0) / f.len, uz = (f.z1 - f.z0) / f.len, ry = Math.atan2(f.nx, f.nz), frT = T_FLAT(sr < .5 ? '#3a3b3e' : '#f2f1ec');
    const fw = Math.min(f.len - .8, 3.2 + r(27) * 2.6); frameSide = r(28) < .5 ? -1 : 1; const tc = f.len / 2 + frameSide * (f.len - fw) * .32;
    const yB = Math.max(f.ya, pl + flH) - .22, yT = f.pc.top + (f.pc.top >= H - .01 ? parH : .3), fd = .55 + r(29) * .4, th = .28;
    const at = (t, out) => [f.x0 + ux * (tc + t) + f.nx * out, f.z0 + uz * (tc + t) + f.nz * out];
    let [px, pz] = at(-fw / 2 + th / 2, fd / 2); box6(wb, px, yB, pz, th, yT - yB, fd, ry, frT);
    [px, pz] = at(fw / 2 - th / 2, fd / 2); box6(wb, px, yB, pz, th, yT - yB, fd, ry, frT);
    [px, pz] = at(0, fd / 2); box6(wb, px, yT - th, pz, fw - 2 * th, th, fd, ry, frT); box6(wb, px, yB, pz, fw - 2 * th, th, fd, ry, frT);
    if (r(30) < .45) { const finT = T_FLAT(r(31) < .5 ? '#7c5a3c' : '#2c2d30'), nfin = Math.floor((fw - 2 * th) / .42);
      for (let q = 0; q < nfin; q++) { [px, pz] = at(-fw / 2 + th + (q + .5) * (fw - 2 * th) / nfin, fd - .16); wb.boxY(px, yB + th, pz, .07, yT - yB - 2 * th, .26, ry, finT, false); } }
  }
  if (show && r(32) < .4) { // timber slats over part of the upper front (drawn by the facade shader, design 9)
    const f = show, ux = (f.x1 - f.x0) / f.len, uz = (f.z1 - f.z0) / f.len, sw = Math.min(f.len * .34, 1.3 + r(33) * 1.3), t0s = frameSide > 0 ? .25 : frameSide < 0 ? f.len - sw - .25 : (r(34) < .5 ? .25 : f.len - sw - .25);
    const y0s = Math.max(f.ya, pl + (nF >= 2 ? flH : 0) + .05), y1s = f.yb - .05;
    if (y1s - y0s > 1.5) wb.wall(f.x0 + ux * t0s, f.z0 + uz * t0s, f.x0 + ux * (t0s + sw), f.z0 + uz * (t0s + sw), y0s, y1s, 0, sw / 4, 0, (y1s - y0s) / 4, r(35) < .72 ? tintOf(['#ffffff', '#e8d2bc', '#c49a78'][Math.floor(r(36) * 3)], LAYER.wood) : tintOf('#4a4a4a', LAYER.wood), .05);
  }
  let door = null;
  for (const f of faces) { if (f.ya > .01 || f.yb < pl + 2.7 || f.len < 2.8 || f.pc.open) continue; const c = f.nx * fnx + f.nz * fnz, sc = (f.nb && f.nb.open ? 2 : 0) + c; if (c > .6 && (!door || sc > door.sc)) door = { f, sc }; }
  if (door && r(37) < .5 && !(door.f.nb && door.f.nb.open)) { // stone or brick feature wall rising past the roof line
    const f = door.f, ux = (f.x1 - f.x0) / f.len, uz = (f.z1 - f.z0) / f.len, fw = Math.min(f.len * .4, 1.5 + r(38) * 1.6), t0 = r(39) < .5 ? .15 : f.len - fw - .15, kind2 = r(40);
    const lay = kind2 < .3 ? tintOf('#ffffff', LAYER.redbrick) : kind2 < .8 ? tintOf(r(41) < .5 ? '#ffffff' : '#e4dccd', LAYER.stone) : kind2 < .9 ? tintOf('#ffffff', LAYER.wood) : T_FLAT('#3c3d40'), oo = .3, hh = Math.min(f.pc.top, H) + .15;
    const ax2 = f.x0 + ux * t0, az2 = f.z0 + uz * t0, bx2 = f.x0 + ux * (t0 + fw), bz2 = f.z0 + uz * (t0 + fw);
    const rp = kind2 < .3 ? 22 : 2.2;
    wb.wall(ax2 + f.nx * oo, az2 + f.nz * oo, bx2 + f.nx * oo, bz2 + f.nz * oo, 0, hh, 0, fw / rp, 0, hh / rp, lay);
    wb.wall(ax2, az2, ax2 + f.nx * oo, az2 + f.nz * oo, 0, hh, 0, oo / rp, 0, hh / rp, lay); wb.wall(bx2 + f.nx * oo, bz2 + f.nz * oo, bx2, bz2, 0, hh, 0, oo / rp, 0, hh / rp, lay);
    wb.capPoly([[ax2, az2], [bx2, bz2], [bx2 + f.nx * oo, bz2 + f.nz * oo], [ax2 + f.nx * oo, az2 + f.nz * oo]], hh, lay, 0);
  }
  { const op = pcs.find(pc => pc.open); let gx = null, gz = null; // tell the street dressing where the car gate belongs
    if (op) { gx = 0; gz = 0; for (const p of op.Q) { gx += p[0]; gz += p[1]; } gx /= op.Q.length; gz /= op.Q.length; }
    else if (door) { gx = (door.f.x0 + door.f.x1) / 2; gz = (door.f.z0 + door.f.z1) / 2; }
    if (gx !== null) { if (VINFO.size > 40000) VINFO.clear(); VINFO.set(hid, [gx, gz]); } }
  if (door) { // front door: a dark timber double door in a frame, two steps up to the plinth, a slab over it unless in a porch
    const f = door.f, ux = (f.x1 - f.x0) / f.len, uz = (f.z1 - f.z0) / f.len, inPorch = f.nb && f.nb.open, t = f.len * (inPorch ? .5 : r(42) < .5 ? .3 : .7), cx2 = f.x0 + ux * t, cz2 = f.z0 + uz * t, ry = Math.atan2(f.nx, f.nz), hw = .85;
    wb.wall(cx2 - ux * (hw + .16), cz2 - uz * (hw + .16), cx2 + ux * (hw + .16), cz2 + uz * (hw + .16), pl, pl + 2.76, 0, .02, 0, .02, T_FLAT('#2a2622'), .04);
    wb.wall(cx2 - ux * hw, cz2 - uz * hw, cx2 + ux * hw, cz2 + uz * hw, pl, pl + 2.6, 0, .02, 0, .02, T_FLAT(r(43) < .6 ? '#5a3a22' : '#3b2a1e'), .06);
    wb.boxY(cx2 + f.nx * .2, 0, cz2 + f.nz * .2, 2.5, pl, .4, ry, plT); wb.boxY(cx2 + f.nx * .55, 0, cz2 + f.nz * .55, 2.5, pl * .5, .5, ry, plT);
    if (!inPorch && f.yb > pl + 3.3) box6(wb, cx2 + f.nx * .6, pl + 2.95, cz2 + f.nz * .6, 2.9, .14, 1.2, ry, slabT);
  }
}
