/* ================= vehicles ================= */
const glassC = '#17222a', tireC = '#151515', chromeC = '#c9ccd1', darkC = '#26272a';
const SKINS = ['#c89270', '#a8714f', '#8c5a3c', '#d8a882', '#b7805c'];
const CLOTHES = ['#f2efe6', '#d9d2c0', '#3b5b8a', '#7a1f2b', '#2f6b57', '#e0a019', '#5a4a7a', '#c96f4a', '#8a8f96', '#1d2a3a', '#e2366f', '#6b8e23'];
function wheelAt(b, x, z, r, w) { b.add(cylG(12), TM(x, r, z, 0, r, w, r, 0, Math.PI / 2), tireC); b.add(cylG(8), TM(x, r, z, 0, r * .5, w * 1.04, r * .5, 0, Math.PI / 2), '#9a9ea3'); }
function seatedPerson(b, x, y, z, cl, sk, cap) {
  box(b, x - .1, y, z + .18, .15, .15, .42, cl); box(b, x + .1, y, z + .18, .15, .15, .42, cl);
  box(b, x - .1, y - .45, z + .37, .13, .5, .13, cl); box(b, x + .1, y - .45, z + .37, .13, .5, .13, cl);
  cyl(b, x, y, z, .17, .2, .62, 8, cl);
  box(b, x - .24, y + .3, z + .18, .1, .1, .46, cl); box(b, x + .24, y + .3, z + .18, .1, .1, .46, cl);
  sph(b, x, y + .8, z, .12, sk); sph(b, x, y + .84, z - .025, .122, '#22180f', .78);
  if (cap) cyl(b, x, y + .86, z, .11, .125, .1, 10, cap);
}
function rickshawParts(body, canopy, trim, wheelsIn, driver = '#f2efe6', skin = '#a8714f') {
  const p = new Batch(), v = new Batch(), g = new Batch(), a = new Batch();
  box(v, 0, .24, -.15, 1.2, .1, 2.3, darkC);
  box(p, 0, .3, -.82, 1.36, .72, .95, body); box(p, 0, .34, 1.0, .92, .8, .32, body);
  box(p, 0, 1.14, .98, 1.2, .07, .34, trim); box(p, 0, 1.21, 1.06, 1.16, .5, .035, glassC);
  for (const s of [-1, 1]) { box(p, s * .66, .34, .25, .05, .34, 1.1, body); box(v, s * .69, .6, -.82, .02, .05, .95, chromeC); box(v, s * .69, .45, .25, .02, .04, 1.1, trim); }
  v.add(GEO.halfCyl, TM(0, 1.72, -.2, 0, .72, .36, 2.5), canopy);
  box(p, 0, 1.66, -.2, 1.46, .08, 2.5, trim);
  box(v, 0, 1.0, -1.27, 1.36, .68, .04, canopy);
  for (const s of [-.6, .6]) { cyl(v, s, 1.14, .98, .025, .025, .55, 6, chromeC); cyl(v, s, 1.0, -1.25, .025, .025, .68, 6, chromeC); }
  box(v, 0, .62, .45, .48, .14, .42, '#7a1f2b'); box(v, 0, .62, -.38, 1.18, .16, .5, '#7a1f2b'); box(v, 0, .78, -.66, 1.18, .5, .1, '#7a1f2b');
  v.add(cylG(6), TM(0, 1.12, .74, 0, .025, .72, .025, 0, Math.PI / 2), chromeC);
  box(v, 0, .3, 1.16, .07, .5, .07, chromeC); box(p, 0, .48, 1.14, .24, .05, .5, body); box(v, 0, .34, -1.36, 1.42, .07, .07, chromeC);
  for (const s of [-1, 1]) { box(v, s * .66, 1.2, 1.0, .02, .25, .02, chromeC); sph(v, s * .7, 1.36, 1.0, .07, chromeC); }
  const tc = ['#e2366f', '#f4a91c', '#22a06b', '#3b82d6', '#ff6b2b'];
  for (let k = 0; k < 9; k++) cyl(v, -.64 + k * .16, 1.5, 1.07, .035, 0, .16, 5, tc[k % 5]);
  for (let k = 0; k < 9; k++) cyl(v, -.64 + k * .16, 1.5, -1.46, .035, 0, .16, 5, tc[(k + 2) % 5]);
  a.quad([.56, .4, -1.302], [-.56, .4, -1.302], [-.56, .95, -1.302], [.56, .95, -1.302], [0, 0, 1, 0, 1, 1, 0, 1], '#ffffff');
  a.quad([.6, 1.05, -1.296], [-.6, 1.05, -1.296], [-.6, 1.62, -1.296], [.6, 1.62, -1.296], [0, 0, 1, 0, 1, 1, 0, 1], '#ffffff');
  g.add(cylG(12), TM(0, .98, 1.17, 0, .11, .04, .11, Math.PI / 2), '#fff4d6');
  for (const s of [-1, 1]) { box(g, s * .5, .62, -1.31, .14, .1, .03, '#ff2a1a'); box(g, s * .4, 1.06, 1.17, .08, .05, .02, '#ffae00'); }
  for (let k = 0; k < 7; k++) box(g, -.45 + k * .15, .36, -1.37, .06, .06, .02, ['#ff2a1a', '#ffae00', '#2ee06f', '#3ba7ff'][k % 4]);
  if (wheelsIn) { wheelAt(v, 0, 1.04, .24, .13); wheelAt(v, .62, -.78, .24, .13); wheelAt(v, -.62, -.78, .24, .13); }
  if (driver) seatedPerson(v, 0, .69, .42, driver, skin, '#f2efe6');
  return { paint: p.geometry(), vc: v.geometry(), glow: g.geometry(), art: a.geometry() };
}
function extrudeSide(b, prof, wid, col, bev = .06) {
  const sh = new THREE.Shape(); prof.forEach(([zz, yy], i) => i ? sh.lineTo(zz, yy) : sh.moveTo(zz, yy));
  const g = new THREE.ExtrudeGeometry(sh, { depth: wid - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 });
  g.rotateY(-Math.PI / 2); g.translate((wid - 2 * bev) / 2, 0, 0); b.add(g.index ? g.toNonIndexed() : g, new THREE.Matrix4(), col);
}
const CAR_SHAPES = {
  sedan: { L: 4.45, W: 1.72, low: [[-2.2, .3], [-2.22, .78], [-1.58, .95], [1.02, .95], [2.12, .84], [2.24, .58], [2.22, .3]], glass: [[-1.52, .93], [-.92, 1.38], [.36, 1.4], [1.0, .93]], roof: [[-.95, 1.35], [-.88, 1.43], [.34, 1.45], [.42, 1.36]], wz: 1.42, wr: .31 },
  hatch: { L: 3.55, W: 1.5, low: [[-1.75, .3], [-1.78, .92], [1.02, .92], [1.68, .82], [1.78, .58], [1.76, .3]], glass: [[-1.72, .9], [-1.62, 1.36], [.3, 1.4], [.98, .9]], roof: [[-1.66, 1.33], [-1.6, 1.42], [.28, 1.45], [.36, 1.36]], wz: 1.13, wr: .28 },
  van: { L: 3.3, W: 1.42, low: [[-1.64, .32], [-1.66, 1.0], [1.62, 1.0], [1.66, .62], [1.64, .32]], glass: [[-1.6, .98], [-1.6, 1.62], [1.2, 1.64], [1.6, 1.08], [1.6, .98]], roof: [[-1.62, 1.6], [-1.6, 1.78], [1.22, 1.8], [1.3, 1.6]], wz: 1.05, wr: .26 },
};
function carParts(col, kind = 'sedan') {
  const C = CAR_SHAPES[kind] || CAR_SHAPES.sedan, p = new Batch(), v = new Batch(), g = new Batch();
  const low = C.low.map(([zz, yy]) => [zz, yy < .4 ? .56 : yy]); extrudeSide(p, low, C.W, col, .07); extrudeSide(p, C.glass, C.W - .12, glassC, .03); extrudeSide(p, C.roof, C.W - .08, col, .03);
  const ar = C.wr + .07; box(p, 0, .3, 0, C.W - .02, .28, 2 * (C.wz - ar), col);
  for (const sgn of [-1, 1]) { const z0 = sgn * (C.wz + ar), z1 = sgn * (C.L / 2 - .06), mid = (z0 + z1) / 2, len = Math.abs(z1 - z0); if (len > .05) box(p, 0, .3, mid, C.W - .02, .28, len, col); }
  box(v, 0, .2, C.L / 2 - .02, C.W + .04, .22, .14, darkC); box(v, 0, .2, -C.L / 2 + .02, C.W + .04, .22, .14, darkC);
  box(v, 0, .36, C.L / 2 + .06, .46, .13, .02, '#f2f2f2'); box(v, 0, .36, -C.L / 2 - .06, .46, .13, .02, '#f2f2f2');
  for (const sx of [-1, 1]) { box(v, sx * (C.W / 2 + .02), .98, C.wz * .35, .08, .07, .16, darkC); for (const sz of [-C.wz, C.wz]) { wheelAt(v, sx * (C.W / 2 - .13), sz, C.wr, .22); box(v, sx * (C.W / 2 - .13), C.wr + .02, sz, .2, .5, C.wr * 2.3, '#0d0d0f'); } }
  for (const s of [-1, 1]) { box(g, s * (C.W / 2 - .28), .66, C.L / 2 + .02, .34, .14, .05, '#fff6dc'); box(g, s * (C.W / 2 - .22), .7, -C.L / 2 - .02, .28, .16, .05, '#ff2010'); }
  return { paint: p.geometry(), vc: v.geometry(), glow: g.geometry() };
}
function carPartsOld(col) {
  const p = new Batch(), v = new Batch(), g = new Batch();
  box(p, 0, .3, 0, 1.52, .52, 3.45, col); box(p, 0, .82, 1.18, 1.46, .1, 1.05, col);
  box(p, 0, .82, -.25, 1.42, .5, 1.95, glassC); box(p, 0, 1.32, -.3, 1.36, .07, 1.7, col);
  for (const sx of [-.69, .69]) for (const pz of [.68, -1.18]) box(p, sx, .82, pz, .06, .5, .1, col);
  box(v, 0, .22, 1.74, 1.56, .2, .12, darkC); box(v, 0, .22, -1.74, 1.56, .2, .12, darkC);
  box(v, 0, .38, 1.81, .42, .12, .02, '#f2f2f2'); box(v, 0, .38, -1.81, .42, .12, .02, '#f2f2f2');
  for (const sx of [-.68, .68]) for (const sz of [-1.1, 1.1]) wheelAt(v, sx, sz, .3, .2);
  for (const s of [-1, 1]) { box(g, s * .55, .62, 1.73, .3, .14, .04, '#fff6dc'); box(g, s * .6, .62, -1.73, .26, .14, .04, '#ff2010'); }
  return { paint: p.geometry(), vc: v.geometry(), glow: g.geometry() };
}
function truckParts(cab) {
  const p = new Batch(), v = new Batch(), g = new Batch(), a = new Batch();
  box(v, 0, .5, 0, 2.0, .3, 7.0, darkC);
  for (const z of [2.55, -1.7, -2.75]) for (const sx of [-1.02, 1.02]) wheelAt(v, sx, z, .5, .34);
  box(p, 0, .8, 2.45, 2.3, 1.55, 1.7, cab); box(p, 0, .8, 3.65, 1.8, .95, .75, cab);
  box(p, 0, 1.65, 3.31, 2.1, .6, .04, glassC); for (const s of [-1, 1]) box(p, s * 1.16, 1.65, 2.6, .04, .55, .9, glassC);
  const tc = ['#d7263d', '#f5c400', '#1b998b', '#2e86de'];
  box(p, 0, 2.35, 3.22, 2.4, .55, .2, tc[0]); box(p, 0, 2.9, 3.17, 2.0, .45, .18, tc[1]); box(p, 0, 3.35, 3.12, 1.3, .38, .16, tc[2]); box(p, 0, 3.73, 3.07, .6, .3, .14, tc[3]);
  for (let k = 0; k < 7; k++) sph(v, -.9 + k * .3, 2.62, 3.34, .07, chromeC);
  const z0 = -3.5, z1 = 1.5, y0 = .8, y1 = 2.9, hx = 1.2;
  wall(a, hx, z0, hx, z1, y0, y1, z1 - z0, y1 - y0); wall(a, -hx, z1, -hx, z0, y0, y1, z1 - z0, y1 - y0); wall(a, -hx, z0, hx, z0, y0, y1, 2 * hx, y1 - y0);
  box(v, 0, y0, 1.52, 2.4, 2.1, .06, '#6b4a2a'); box(v, 0, y1, -1, 2.3, .6, 4.9, '#8c7b55');
  box(v, 0, .55, 4.05, 2.2, .18, .12, chromeC); for (let k = 0; k < 8; k++) box(v, -.9 + k * .26, .35, 4.1, .05, .3, .05, chromeC);
  for (const s of [-1, 1]) { box(g, s * .6, 1.25, 4.03, .28, .2, .04, '#fff6dc'); box(g, s * .9, .95, -3.52, .2, .15, .04, '#ff2010'); box(v, s * .95, .2, -3.55, .5, .6, .03, '#c0392b'); }
  return { paint: p.geometry(), vc: v.geometry(), glow: g.geometry(), art: a.geometry() };
}
function bikeParts(tank, riders) {
  const p = new Batch(), v = new Batch(), g = new Batch();
  wheelAt(v, 0, .62, .3, .1); wheelAt(v, 0, -.62, .3, .1);
  box(v, 0, .38, 0, .12, .22, 1.0, darkC); box(p, 0, .66, .22, .3, .2, .45, tank); box(v, 0, .74, -.25, .28, .1, .6, '#141414');
  box(v, 0, .3, .05, .25, .25, .4, '#55585c'); box(v, 0, .45, .58, .06, .6, .06, chromeC); box(v, 0, 1.0, .52, .7, .04, .04, chromeC);
  box(g, 0, .9, .64, .16, .14, .05, '#fff6dc'); box(g, 0, .72, -.62, .12, .06, .03, '#ff2010');
  riders.forEach((cl, k) => seatedPerson(v, 0, .84, .02 - k * .34, cl, mpick(SKINS), k === 0 && Math.random() < .4 ? '#2a2a2a' : null));
  return { paint: p.geometry(), vc: v.geometry(), glow: g.geometry() };
}
function vehicleMesh(parts) {
  const grp = new THREE.Group();
  for (const [k, mat] of [['paint', MAT.paint], ['vc', MAT.vc], ['glow', MAT.glow], ['art', null]]) { if (!parts[k]) continue; const m = new THREE.Mesh(parts[k], mat || parts.artMat); m.castShadow = k !== 'glow'; m.receiveShadow = k !== 'glow'; grp.add(m); }
  return grp;
}

