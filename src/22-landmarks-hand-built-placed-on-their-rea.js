/* ================= landmarks (hand-built, placed on their real outlines) ================= */
const WHITE = '#efebe2', RED = '#9e4430', GOLDC = '#e0b24a';
function LMB() { return { vc: new Batch(), marble: new Batch(), gold: new Batch(), red: new Batch(), brick: new Batch(), marbleArc: new Batch(), kashi: new Batch(), glow: new Batch(), marbleDS: new Batch() }; }
const LMMAT = () => ({ vc: MAT.vc, marble: MAT.marble, gold: MAT.gold, red: MAT.redstone, brick: MAT.brick, marbleArc: MAT.marbleArc, kashi: MAT.kashi, glow: MAT.glow, marbleDS: MAT.marbleDS });
function finishLM(L, m) { const mats = LMMAT(); for (const k in L) { const b = L[k]; if (b.empty) continue; if (m) b.bake(m); const mesh = new THREE.Mesh(b.geometry(), mats[k]); mesh.castShadow = k !== 'glow'; mesh.receiveShadow = k !== 'glow'; scene.add(mesh); } }
function lmFrame(cx, cz, ax, az) { const l = Math.hypot(ax, az); ax /= l; az /= l; return new THREE.Matrix4().set(ax, 0, -az, cx, 0, 1, 0, 0, az, 0, ax, cz, 0, 0, 0, 1); }
const toWorld = (m, x, z) => { _v.set(x, 0, z).applyMatrix4(m); return [_v.x, _v.z]; };
function rectFrame(R4, westish = true) {
  const [a, b, c, d] = R4; const cx = (a[0] + b[0] + c[0] + d[0]) / 4, cz = (a[1] + b[1] + c[1] + d[1]) / 4;
  const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
  let ax, az, L, D; if (Math.abs(e1[0]) / l1 > Math.abs(e2[0]) / l2) { ax = e1[0] / l1; az = e1[1] / l1; L = l1; D = l2; } else { ax = e2[0] / l2; az = e2[1] / l2; L = l2; D = l1; }
  if (westish && ax > 0) { ax = -ax; az = -az; }
  return { cx, cz, ax, az, L, D, m: lmFrame(cx, cz, ax, az) };
}
function finial(b, x, y, z, h) { cyl(b, x, y, z, .06, .12, h, 6, GOLDC); sph(b, x, y + h * .45, z, h * .09, GOLDC); sph(b, x, y + h * .7, z, h * .07, GOLDC); }
function chhatri(L, x, y, z, s, stone = WHITE, domeCol = WHITE) {
  box(L.marble, x, y, z, s * 2.3, s * .18, s * 2.3, stone);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(L.marble, x + sx * s * .92, y + s * .18, z + sz * s * .92, s * .18, s * 1.25, s * .18, stone);
  box(L.marble, x, y + s * 1.43, z, s * 2.45, s * .2, s * 2.45, stone); dome(L.marble, x, y + s * 1.63, z, s * .95, domeCol, .95); finial(L.gold, x, y + s * 1.63 + s * 1.35, z, s * .9);
}
function minaret(L, x, z, y0, h, r, stone, band, bands = 3, tile = false) {
  cyl(L.vc, x, y0, z, r * 1.42, r * 1.5, h * .14, 8, stone, Math.PI / 8);
  cyl(L.marble, x, y0 + h * .14, z, r * 1.62, r * 1.62, .45, 8, band, Math.PI / 8);
  cyl(tile ? L.vc : L.vc, x, y0 + h * .14, z, r * .82, r, h * .72, 8, stone, Math.PI / 8);
  for (let k = 1; k <= bands; k++) {
    const y = y0 + h * .14 + h * .72 * k / (bands + .05), rk = r * (1 - .18 * k / bands);
    cyl(L.marble, x, y - .2, z, rk * 1.45, rk * 1.05, .6, 8, band, Math.PI / 8); cyl(L.marble, x, y + .4, z, rk * 1.5, rk * 1.5, .55, 8, band, Math.PI / 8);
    cyl(tile ? L.kashi : L.marble, x, y - 1.8, z, rk * 1.03, rk * 1.03, tile ? 1.4 : .35, 8, tile ? '#ffffff' : band, Math.PI / 8);
  }
  chhatri(L, x, y0 + h * .86, z, r * .78, band, band);
}
function buildBadshahi() {
  const F = rectFrame(MAP.rects.badshahi), L = LMB(), m = F.m;
  const HL = Math.min(F.L, F.D) * .46, HD = HL; // square-ish compound half sizes
  const hx = HL, hz = HD, py = 2.2; // +x = west (prayer hall), plinth height
  box(L.vc, 0, 0, 0, hx * 2, py, hz * 2, '#a85c44');
  for (let x = -hx + 14; x < hx - 30; x += 18) roof(L.vc, x, -hz + 8, x + .22, hz - 8, py + .01, '#d9c9b4');
  for (let z = -hz + 14; z < hz - 8; z += 18) roof(L.vc, -hx + 8, z, hx - 32, z + .22, py + .01, '#d9c9b4');
  const t = 6, wy = py + 7.5;
  texBox(L.red, L.vc, -hx, -hz, hx, -hz + t, 0, wy, 4.2, 4.6, '#ffffff', '#d9d2c4'); texBox(L.red, L.vc, -hx, hz - t, hx, hz, 0, wy, 4.2, 4.6, '#ffffff', '#d9d2c4');
  texBox(L.red, L.vc, -hx, -hz + t, -hx + t, hz - t, 0, wy, 4.2, 4.6, '#ffffff', '#d9d2c4');
  for (let x = -hx + 2; x < hx - 2; x += 2.4) { box(L.vc, x, wy, -hz + t / 2, 1, .7, t * .3, '#efe7da'); box(L.vc, x, wy, hz - t / 2, 1, .7, t * .3, '#efe7da'); }
  // ablution pool
  roof(L.vc, -14, -9, 4, 9, py + .02, '#efe7da'); const wp = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), MAT.water); wp.position.set(-5, py + .06, 0); wp.applyMatrix4(m); scene.add(wp);
  // prayer hall
  const h0 = hx - 30, h1 = hx - 2, hw = Math.min(43, hz - 6), hy = py + 16;
  texBox(L.red, L.vc, h0, -hw, h1, hw, 0, hy, 4.2, 4.4, '#ffffff', '#d9d2c4');
  box(L.marble, (h0 + h1) / 2, hy, -hw + .4, h1 - h0, .6, .8, WHITE); box(L.marble, (h0 + h1) / 2, hy, hw - .4, h1 - h0, .6, .8, WHITE); box(L.marble, h0 + .4, hy, 0, .8, .6, hw * 2, WHITE);
  texBox(L.red, L.vc, h0 - 3.5, -11.5, h0 + 1, 11.5, 0, py + 25, 23, 22.8, '#ffffff', '#d9d2c4');
  for (const s of [-1, 1]) { cyl(L.marble, h0 - 3, py + 25, s * 11, .55, .62, 4.6, 8, WHITE); dome(L.marble, h0 - 3, py + 29.6, s * 11, .8, WHITE); finial(L.gold, h0 - 3, py + 30.8, s * 11, 1.2); }
  for (const [px, pz] of [[h0 + .7, -hw + .7], [h0 + .7, hw - .7], [h1 - .7, -hw + .7], [h1 - .7, hw - .7]]) { cyl(L.vc, px, 0, pz, 1.4, 1.6, hy + 12, 8, RED, Math.PI / 8); cyl(L.marble, px, hy + 6, pz, 2, 1.5, .7, 8, WHITE, Math.PI / 8); chhatri(L, px, hy + 12, pz, 1.25); }
  const dx = (h0 + h1) / 2 + 1;
  cyl(L.marble, dx, hy, 0, 9.4, 9.8, 5, 28, WHITE); dome(L.marble, dx, hy + 5, 0, 10.4, WHITE); finial(L.gold, dx, hy + 5 + 15.4, 0, 3.6);
  for (const s of [-1, 1]) { cyl(L.marble, dx, hy, s * 23, 6.8, 7.1, 3.6, 24, WHITE); dome(L.marble, dx, hy + 3.6, s * 23, 7.4, WHITE); finial(L.gold, dx, hy + 3.6 + 11, s * 23, 2.6); }
  // gateway (east) on its stepped platform
  const g0 = -hx - 4, g1 = -hx + 14;
  texBox(L.red, L.vc, g0, -17, g1, 17, 0, py + 20, 34, 20, '#ffffff', '#d9d2c4');
  for (const s of [-1, 1]) for (const xx of [g0 + .8, g1 - .8]) { cyl(L.marble, xx, py + 20, s * 16.2, .7, .8, 5, 8, WHITE); dome(L.marble, xx, py + 25, s * 16.2, 1.1, WHITE); finial(L.gold, xx, py + 26.6, s * 16.2, 1.4); }
  dome(L.marble, (g0 + g1) / 2, py + 20, 0, 5.5, WHITE, .8);
  for (let k = 0; k < 10; k++) box(L.vc, g0 - 1 - k * .9, 0, 0, .9, py + .6 - k * .28, 26 - k * .4, '#b06450');
  for (const [mx, mz] of [[-hx + 4.4, -hz + 4.4], [-hx + 4.4, hz - 4.4], [hx - 4.4, -hz + 4.4], [hx - 4.4, hz - 4.4]]) minaret(L, mx, mz, 0, 58, 3.4, RED, WHITE, 3);
  finishLM(L, m);
  const C = [[-hx - 1, -hz - 1], [hx + 1, -hz - 1], [hx + 1, hz + 1], [-hx - 1, hz + 1]].map(([x, z]) => toWorld(m, x, z)); sPoly(C, .5);
  const G = [[g0 - 10, -14], [g0, -14], [g0, 14], [g0 - 10, 14]].map(([x, z]) => toWorld(m, x, z)); sPoly(G, .3);
  return F;
}
function buildWazirKhan() {
  const F = rectFrame(MAP.rects.wazirkhan), L = LMB(), m = F.m, hx = F.L / 2 - 1, hz = F.D / 2 - 1, py = 1.2;
  box(L.vc, 0, 0, 0, hx * 2, py, hz * 2, '#a85c44');
  const t = 4.5, wy = py + 8;
  texBox(L.kashi, L.vc, -hx, -hz, hx, -hz + t, 0, wy, 3, 3, '#ffffff', '#c9b9a0'); texBox(L.kashi, L.vc, -hx, hz - t, hx, hz, 0, wy, 3, 3, '#ffffff', '#c9b9a0');
  texBox(L.kashi, L.vc, -hx, -hz + t, -hx + t, hz - t, 0, wy, 3, 3, '#ffffff', '#c9b9a0');
  const h0 = hx - 17, h1 = hx - 1, hy = py + 13;
  texBox(L.kashi, L.vc, h0, -hz + 1, h1, hz - 1, 0, hy, 3, 3.2, '#ffffff', '#c9b9a0');
  texBox(L.kashi, L.vc, h0 - 2.5, -7, h0 + 1, 7, 0, py + 19, 14, 19, '#ffffff', '#c9b9a0');
  const dx = (h0 + h1) / 2;
  dome(L.marble, dx, hy, 0, 5.6, '#e9e2d2', .85); finial(L.gold, dx, hy + 7.4, 0, 1.6);
  for (const s of [-1, 1]) for (const zz of [9.5, 17]) { dome(L.marble, dx, hy, s * zz, zz > 10 ? 3 : 3.6, '#e9e2d2', .85); }
  texBox(L.kashi, L.vc, -hx - 1.5, -8, -hx + 6, 8, 0, py + 16, 16, 16, '#ffffff', '#c9b9a0');
  for (const s of [-1, 1]) { cyl(L.marble, -hx - 1, py + 16, s * 7.6, .5, .55, 3, 8, WHITE); dome(L.marble, -hx - 1, py + 19, s * 7.6, .7, WHITE); }
  for (const [mx, mz] of [[-hx + t + 1.5, -hz + t + 1.5], [-hx + t + 1.5, hz - t - 1.5], [h0 - 2.5, -hz + t + 1.5], [h0 - 2.5, hz - t - 1.5]]) minaret(L, mx, mz, 0, 33, 1.9, '#9a5232', WHITE, 2, true);
  finishLM(L, m);
  sPoly([[-hx - 2, -hz], [hx, -hz], [hx, hz], [-hx - 2, hz]].map(([x, z]) => toWorld(m, x, z)), .3);
}
function buildDataDarbar() {
  const F = rectFrame(MAP.rects.datadarbar), L = LMB(), m = F.m, hx = F.L / 2, hz = F.D / 2, py = 1.1;
  box(L.marble, 0, 0, 0, hx * 2, py, hz * 2, '#f1ede4');
  for (let x = -hx + 6; x < hx; x += 6) roof(L.vc, x, -hz + 2, x + .2, hz - 2, py + .01, '#cfc6b4');
  texBox(L.marbleArc, L.marble, -hx, -hz, hx, -hz + 4, 0, py + 6, 4, 4, '#ffffff', '#ece6da'); texBox(L.marbleArc, L.marble, -hx, hz - 4, hx, hz, 0, py + 6, 4, 4, '#ffffff', '#ece6da');
  const h0 = hx - 42, h1 = hx - 4, hw = Math.min(hz - 6, 40), hy = py + 15;
  texBox(L.marbleArc, L.marble, h0, -hw, h1, hw, 0, hy, 4.5, 4.5, '#ffffff', '#ece6da');
  texBox(L.marbleArc, L.marble, h0 - 3, -10, h0 + 1, 10, 0, py + 22, 20, 21, '#ffffff', '#ece6da');
  const dx = (h0 + h1) / 2;
  cyl(L.marble, dx, hy, 0, 10, 10.4, 4, 28, WHITE); dome(L.marble, dx, hy + 4, 0, 11, WHITE); finial(L.gold, dx, hy + 4 + 16.4, 0, 3.4);
  for (const s of [-1, 1]) { cyl(L.marble, dx, hy, s * 25, 6.6, 6.9, 3, 24, WHITE); dome(L.marble, dx, hy + 3, s * 25, 7, WHITE); finial(L.gold, dx, hy + 13.5, s * 25, 2.2); }
  for (const s of [-1, 1]) { const mx = h0 - 1, mz = s * (hw + .5); cyl(L.marble, mx, 0, mz, 1.6, 1.9, 52, 12, '#f4f1ea'); for (const yy of [18, 34, 46]) { cyl(L.marble, mx, yy, mz, 2.6, 1.8, .9, 12, '#e9e3d6'); box(L.glow, mx, yy + .95, mz, .2, .1, .2, '#38d17a'); } cyl(L.marble, mx, 52, mz, 1.2, 1.2, 3, 12, '#f4f1ea'); dome(L.gold, mx, 55, mz, 1.5, GOLDC); finial(L.gold, mx, 57.2, mz, 2); }
  // the shrine with its golden dome, at its real spot
  const sh = MAP.lm.datadarbar; const inv = m.clone().invert(); _v.set(sh[0], 0, sh[1]).applyMatrix4(inv); const sx = clamp(_v.x, -hx + 15, h0 - 16), sz = clamp(_v.z, -hz + 12, hz - 12);
  texBox(L.marbleArc, L.marble, sx - 9, sz - 9, sx + 9, sz + 9, 0, py + 10, 4.5, 5, '#ffffff', '#ece6da');
  cyl(L.marble, sx, py + 10, sz, 6.6, 6.9, 3, 24, '#f4f1ea'); dome(L.gold, sx, py + 13, sz, 7.1, GOLDC); finial(L.gold, sx, py + 23.6, sz, 2.6);
  for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cyl(L.marble, sx + qx * 8.4, py + 10, sz + qz * 8.4, .5, .55, 3.4, 8, '#f4f1ea'); dome(L.gold, sx + qx * 8.4, py + 13.4, sz + qz * 8.4, .75, GOLDC); }
  for (const s of [-1, 1]) { box(L.glow, sx, py + 10.05, sz + s * 9.05, 18.2, .12, .12, '#38d17a'); box(L.glow, sx + s * 9.05, py + 10.05, sz, .12, .12, 18.2, '#38d17a'); box(L.glow, dx, hy + .05, s * (hw + .05), h1 - h0, .12, .12, '#38d17a'); }
  finishLM(L, m);
  sPoly([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => toWorld(m, x, z)), .3);
}
function buildMinar() {
  const [cx, cz] = MAP.lm.minar, L = LMB();
  const C1 = '#d9d4c8', C2 = '#e8eae3';
  cyl(L.marble, cx, 0, cz, 17, 17.5, 1.1, 10, C1, Math.PI / 10); cyl(L.marble, cx, 1.1, cz, 14, 14.5, 1.1, 10, C1, Math.PI / 10);
  cyl(L.marble, cx, 2.2, cz, 11.5, 12, 1.1, 10, C2, Math.PI / 10); cyl(L.marble, cx, 3.3, cz, 9, 9.5, .9, 20, C2);
  const by = 4.2;
  for (let k = 0; k < 4; k++) { const g = new THREE.LatheGeometry([[4.6, 0], [5.8, 1.6], [7.4, 4.6], [8.6, 8.2], [9.2, 11.5]].map(([r, y]) => new THREE.Vector2(r, y)), 10, k * Math.PI / 2 + Math.PI / 4 + .14, Math.PI / 2 - .28).toNonIndexed(); L.marbleDS.add(g, TM(cx, by, cz), '#e2e4dc'); }
  const shaft = new THREE.LatheGeometry([[4.7, 0], [4.5, 6], [4.15, 14], [3.8, 22], [3.5, 30], [3.25, 36], [3.1, 40]].map(([r, y]) => new THREE.Vector2(r, y)), 64);
  const P = shaft.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 + .045 * Math.cos(a * 16); P.setX(i, x * k); P.setZ(i, z * k); }
  shaft.computeVertexNormals(); L.marble.add(shaft.toNonIndexed(), TM(cx, by, cz), C2);
  const y1 = by + 40;
  cyl(L.marble, cx, y1, cz, 4.3, 3.2, 1.2, 24, C2); cyl(L.marble, cx, y1 + 1.2, cz, 4.4, 4.4, .35, 24, C1); cyl(L.marble, cx, y1 + 1.55, cz, 4.3, 4.3, .8, 24, '#cfd3cb');
  cyl(L.marble, cx, y1 + 1.55, cz, 2.7, 2.95, 8.5, 16, C2);
  const y2 = y1 + 10.05;
  cyl(L.marble, cx, y2, cz, 3.5, 2.7, .9, 16, C2); cyl(L.marble, cx, y2 + .9, cz, 3.55, 3.55, .5, 16, C1); cyl(L.marble, cx, y2 + 1.4, cz, 2.35, 2.35, 2.2, 12, '#d6dad2');
  dome(L.marble, cx, y2 + 3.6, cz, 2.55, C2, .95); finial(L.gold, cx, y2 + 7.1, cz, 2.6);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .3; box(L.glow, cx + Math.cos(a) * 9.6, 4.3, cz + Math.sin(a) * 9.6, .3, .12, .3, '#dfffe8'); }
  finishLM(L, null); sCirc(cx, cz, 17.6);
  flagPole(cx + 30, cz + 22, 30);
}
const flags = [];
function flagPole(x, z, h) {
  const L = LMB(); cyl(L.vc, x, 0, z, .14, .2, h, 8, '#d9d9d9'); sph(L.gold, x, h, z, .28, GOLDC); finishLM(L, null); sCirc(x, z, .3);
  const g = new THREE.PlaneGeometry(7.5, 5, 18, 8); const m = new THREE.Mesh(g, MAT.flag); m.position.set(x + 3.85, h - 2.7, z); m.castShadow = true; scene.add(m);
  flags.push({ m, base: g.attributes.position.array.slice() });
}
function buildFort() {
  const L = LMB(), walls = MAP.fort_walls, H = 13.5, T = 3.2;
  const merl = [];
  for (const W0 of walls) {
    const P = W0; if (P.length < 2) continue;
    for (let i = 1; i < P.length; i++) {
      const [x0, z0] = P[i - 1], [x1, z1] = P[i], len = Math.hypot(x1 - x0, z1 - z0); if (len < .3) continue;
      const nx = (z1 - z0) / len * T / 2, nz = -(x1 - x0) / len * T / 2;
      wall(L.brick, x0 + nx, z0 + nz, x1 + nx, z1 + nz, 0, H, 8, 7, '#ffffff'); wall(L.brick, x1 - nx, z1 - nz, x0 - nx, z0 - nz, 0, H, 8, 7, '#ffffff');
      L.vc.quad([x0 + nx, H, z0 + nz], [x0 - nx, H, z0 - nz], [x1 - nx, H, z1 - nz], [x1 + nx, H, z1 + nz], [0, 0, 1, 0, 1, 1, 0, 1], '#7d5a40');
      for (let s = 1; s < len - .5; s += 2.5) { const f = s / len; box(L.vc, lerp(x0, x1, f) + nx * .8, H, lerp(z0, z1, f) + nz * .8, 1.1, 1.2, 1.1, '#8a5136', Math.atan2(x1 - x0, z1 - z0)); }
      sAdd(x0, z0, x1, z1, T / 2);
    }
    for (let i = 0; i < P.length; i++) {
      let turn = 1;
      if (i > 0 && i < P.length - 1) { const a = P[i - 1], b = P[i], c = P[i + 1]; const d1 = Math.atan2(b[1] - a[1], b[0] - a[0]), d2 = Math.atan2(c[1] - b[1], c[0] - b[0]); turn = Math.abs(((d2 - d1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI); }
      if (turn < .45) continue;
      const [bx, bz] = P[i], r = 4.2; cyl(L.brick, bx, 0, bz, r * .92, r, H + 1.5, 12, '#ffffff'); cyl(L.vc, bx, H + 1.5, bz, r + .25, r + .25, .45, 12, '#a56a4c');
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; box(L.vc, bx + Math.cos(a) * r * .9, H + 1.95, bz + Math.sin(a) * r * .9, 1, 1, 1, '#8a5136'); }
      sCirc(bx, bz, r);
    }
  }
  finishLM(L, null);
  // Alamgiri Gate in the gap of the west wall, facing Hazuri Bagh
  let best = null;
  for (let i = 0; i < walls.length; i++) for (let j = 0; j < walls.length; j++) if (i !== j) for (const a of [walls[i][0], walls[i][walls[i].length - 1]]) for (const b of [walls[j][0], walls[j][walls[j].length - 1]]) {
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 18 || d > 70) continue; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (!best || mx < best.mx) best = { a, b, mx, mz, d };
  }
  if (best) {
    const G = LMB(), dx = best.b[0] - best.a[0], dz = best.b[1] - best.a[1], l = Math.hypot(dx, dz); let ax = dz / l, az = -dx / l; if (ax > 0) { ax = -ax; az = -az; }
    const m = lmFrame(best.mx, best.mz, ax, az), w2 = best.d / 2;
    texBox(G.brick, G.vc, -3, -w2 + 4, 4, w2 - 4, 0, 17.5, (w2 - 4) * 2, 17.5, '#ffffff', '#7d5a40');
    for (const s of [-1, 1]) { const bz2 = s * (w2 - 2); cyl(G.vc, 1, 0, bz2, 6.4, 6.8, 18.5, 8, '#9a5a3c', Math.PI / 8); for (let k = 1; k < 4; k++) cyl(G.marble, 1, k * 4.6, bz2, 6.65 - k * .1, 6.65 - k * .1, .35, 8, '#e8dcc6', Math.PI / 8); cyl(G.vc, 1, 18.5, bz2, 7.1, 7.1, .6, 8, '#b07a5a', Math.PI / 8); chhatri(G, 1, 19.1, bz2, 2.3, '#efe6d6', WHITE); }
    finishLM(G, m);
    for (const s of [-1, 1]) { const [px, pz] = toWorld(m, 1, s * (w2 - 2)); sCirc(px, pz, 6.6); }
    const [p0x, p0z] = toWorld(m, 0, -w2 + 4), [p1x, p1z] = toWorld(m, 0, w2 - 4); sAdd(p0x, p0z, p1x, p1z, 3.5);
  }
}
function buildChauburji() {
  const [cx, cz] = MAP.lm.chauburji, L = LMB();
  texBox(L.kashi, L.vc, cx - 8, cz - 8, cx + 8, cz + 8, 0, 13, 16, 13, '#ffffff', '#b5683f');
  for (const [qx, qz, cut] of [[-1, -1, 0], [1, -1, 0], [-1, 1, 1], [1, 1, 0]]) { const x = cx + qx * 8, z = cz + qz * 8; cyl(L.kashi, x, 0, z, 1.7, 2, cut ? 15 : 19, 8, '#ffffff', Math.PI / 8); if (!cut) { cyl(L.marble, x, 19, z, 2.3, 1.7, .6, 8, '#e8dcc6', Math.PI / 8); dome(L.marble, x, 19.6, z, 1.5, '#f2ead8'); } }
  finishLM(L, null); sAdd(cx - 8, cz - 8, cx + 8, cz - 8, 2); sAdd(cx + 8, cz - 8, cx + 8, cz + 8, 2); sAdd(cx + 8, cz + 8, cx - 8, cz + 8, 2); sAdd(cx - 8, cz + 8, cx - 8, cz - 8, 2);
}
const stadiumLights = [];
function buildStadiumLights() {
  const [cx, cz] = MAP.lm.gaddafi, L = LMB();
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2, tx = cx + Math.cos(a) * 132, tz = cz + Math.sin(a) * 118;
    cyl(L.vc, tx, 0, tz, .5, 1.4, 52, 4, '#8b9096', Math.PI / 4);
    const ry = Math.atan2(cx - tx, cz - tz);
    L.vc.add(GEO.box, TM(tx, 53, tz, ry, 8, 5, .7, -.35), '#4a4e54');
    L.glow.add(GEO.box, TM(tx + Math.sin(ry) * .4, 52.9, tz + Math.cos(ry) * .4, ry, 7.4, 4.4, .1, -.35), '#ffffff');
    sCirc(tx, tz, 1.4); stadiumLights.push(new THREE.Vector3(tx, 53, tz));
  }
  finishLM(L, null);
}
function buildLandmarks() { buildBadshahi(); buildWazirKhan(); buildDataDarbar(); buildMinar(); buildFort(); buildChauburji(); buildStadiumLights(); }

