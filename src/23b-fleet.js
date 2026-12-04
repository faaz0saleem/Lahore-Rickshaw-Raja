/* ================= fleet: Lahore's vehicles, GPU-instanced ================= */
// Cars are lofted from real body dimensions (length, width, height, hood/roof/glass lines); rickshaws, Qingqis,
// loaders, trucks, tangas and animal carts are hand-built. Every model draws as a few instanced meshes, wheels spin,
// and drivers, passengers and animals are the same skinned people/animals used on the pavements.
const sm01 = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
function pushTris(bt, col, verts) { _c.set(col); for (const [p, n] of verts) { bt.p.push(p[0], p[1], p[2]); bt.n.push(n[0], n[1], n[2]); bt.u.push(0, 0); bt.c.push(_c.r, _c.g, _c.b); } }
function loftCar(S) {
  const paint = new Batch(), trim = new Batch(), glass = new Batch(), glow = new Batch();
  const L = S.L, W = S.W, NS = 36, RN = 18;
  const belt = t => {
    if (t <= S.c0) return lerp(S.deck - .1 * S.tail, S.deck, sm01(0, .07, t));
    if (t >= S.a0) return lerp(S.hood, S.hood - .12 * S.nose, sm01(Math.max(S.a0, .92), 1, t));
    const m0 = (S.c0 + S.c1) / 2, m1 = (S.a1 + S.a0) / 2;
    if (t < m0) return lerp(S.deck, S.belt, sm01(S.c0, m0, t));
    if (t > m1) return lerp(S.belt, S.hood, sm01(m1, S.a0, t));
    return S.belt;
  };
  const roofAt = t => {
    if (t <= S.c0 || t >= S.a0) return 0;
    if (t < S.c1) { const u = (t - S.c0) / (S.c1 - S.c0); return lerp(belt(S.c0), S.H, Math.sqrt(u) * .4 + u * .6); }
    if (t <= S.a1) return S.H + S.crown * Math.sin((t - S.c1) / Math.max(.01, S.a1 - S.c1) * Math.PI);
    const u = (t - S.a1) / (S.a0 - S.a1); return lerp(S.H, belt(S.a0), Math.pow(u, 1.15));
  };
  const hw = t => W / 2 * (1 - .07 * S.tail * (1 - sm01(0, .1, t)) - .09 * S.nose * (1 - sm01(0, .1, 1 - t)));
  const sill = t => S.sill + .07 * (1 - sm01(0, .08, t)) + .09 * (1 - sm01(0, .08, 1 - t));
  const st = [];
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, t = .5 - .5 * Math.cos(u * Math.PI), z = -L / 2 + t * L, yb = belt(t), ys = sill(t), w = hw(t);
    const g = Math.max(0, roofAt(t) - yb), gb = sm01(0, .1, g), gw = w * S.gw;
    const deck = [[w * .86, yb + .012], [w * .62, yb + .022], [w * .34, yb + .028], [0, yb + .03]];
    const gh = [[w * .93, yb + g * .05], [gw * .985, yb + g * .8], [gw * .84, yb + g], [0, yb + g + .01]];
    const up = deck.map((d, k) => [lerp(d[0], gh[k][0], gb), lerp(d[1], gh[k][1], gb)]);
    const R = [[0, ys], [w * .84, ys], [w * .975, ys + .07], [w, ys + (yb - ys) * .45], [w * .985, yb - .06], [w * .95, yb], ...up];
    const pts = []; for (let k = 0; k <= 9; k++) pts.push([R[k][0], R[k][1], z]); for (let k = 8; k >= 1; k--) pts.push([-R[k][0], R[k][1], z]);
    st.push({ t, z, pts, g });
  }
  const nrm = (i, k) => {
    const a = st[Math.max(0, i - 1)].pts[k], b = st[Math.min(NS, i + 1)].pts[k], c = st[i].pts[(k + 1) % RN], d = st[i].pts[(k + RN - 1) % RN];
    const zx = b[0] - a[0], zy = b[1] - a[1], zz = b[2] - a[2], rx = c[0] - d[0], ry = c[1] - d[1], rz = c[2] - d[2];
    const nx = ry * zz - rz * zy, ny = rz * zx - rx * zz, nz = rx * zy - ry * zx, l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l];
  };
  const sideGlass = t => t > S.c1 - .035 && t < S.a1 + .045 && Math.abs(t - S.bp) > .013;
  const winGlass = t => (t > S.a1 + .004 && t < S.a0 - .004) || (t > S.c0 + .004 && t < S.c1 - .004);
  for (let i = 0; i < NS; i++) {
    const s0 = st[i], s1 = st[i + 1], tm = (s0.t + s1.t) / 2, gm = (s0.g + s1.g) / 2;
    for (let k = 0; k < RN; k++) {
      const k2 = (k + 1) % RN, seg = k <= 8 ? k : 17 - k;
      let bt = paint, col = '#ffffff';
      if (seg === 0) { bt = trim; col = '#111214'; }
      else if ((seg === 2 || seg === 3) && (tm < .055 || tm > .945) && S.bumper !== 'paint') { bt = trim; col = S.bumper; }
      else if (seg === 6 && gm > .14 && sideGlass(tm)) { bt = glass; }
      else if (seg === 8 && gm > .05 && winGlass(tm)) { bt = glass; }
      else if (S.clad && (seg === 1 || seg === 2) && tm > .06 && tm < .94) { bt = trim; col = S.clad; }
      const A = s0.pts[k], B = s0.pts[k2], C = s1.pts[k2], D = s1.pts[k];
      pushTris(bt, col, [[A, nrm(i, k)], [B, nrm(i, k2)], [C, nrm(i + 1, k2)], [A, nrm(i, k)], [C, nrm(i + 1, k2)], [D, nrm(i + 1, k)]]);
    }
  }
  for (const [s, front] of [[st[0], false], [st[NS], true]]) {
    let cy = 0; for (const p of s.pts) cy += p[1]; const C = [0, cy / RN, s.z], n = [0, 0, front ? 1 : -1];
    for (let k = 0; k < RN; k++) { const A = s.pts[k], B = s.pts[(k + 1) % RN]; pushTris(paint, '#ffffff', front ? [[C, n], [A, n], [B, n]] : [[C, n], [B, n], [A, n]]); }
  }
  // lights, grille, bumpers, plates, mirrors
  const zf = L / 2, zr = -L / 2, wf = hw(.97), wr2 = hw(.03), yh = S.hood - .14 * S.nose - .06, yt = S.deck - .1 * S.tail - .08;
  const bumperB = S.bumper === 'paint' ? paint : trim, bumperC = S.bumper === 'paint' ? '#ffffff' : S.bumper;
  box(trim, 0, yh - .17, zf - .045, wf * 1.0, .13, .06, S.grille || '#141518');
  for (const s of [-1, 1]) {
    box(glow, s * wf * .66, yh - .07, zf - .05, S.hlw || .3, S.hlh || .09, .07, '#fff4dc');
    box(glow, s * wf * .9, yh - .14, zf - .06, .07, .05, .05, '#ffb030');
    box(glow, s * wr2 * .72, yt - .05, zr + .05, S.tlw || .3, S.tlh || .1, .07, '#ff2416');
    box(paint, s * (hw(S.a0) + .06), S.belt + .05, -L / 2 + S.a0 * L - .05, .1, .08, .13, '#ffffff');
  }
  box(bumperB, 0, sill(.99) - .04, zf - .07, wf * 1.94, .17, .14, bumperC); box(bumperB, 0, sill(.01) - .04, zr + .07, wr2 * 1.94, .17, .14, bumperC);
  box(trim, 0, sill(.99) + .03, zf + .003, .5, .11, .02, '#efefe8'); box(trim, 0, yt - .2, zr - .003, .5, .11, .02, '#efefe8');
  if (S.rails) for (const s of [-1, 1]) box(trim, s * hw(.4) * S.gw * .78, S.H + .01, -L / 2 + (S.c1 + S.a1) / 2 * L, .05, .05, (S.a1 - S.c1) * L * .9, '#2a2b2e');
  if (S.bed) { const b0 = .025, b1 = S.c0 - .015; box(trim, 0, S.deck - .03, -L / 2 + (b0 + b1) / 2 * L, hw(.2) * 1.72, .05, (b1 - b0) * L, '#26272a'); }
  // wheel arches
  for (const az of [zf - S.ohF, zr + S.ohR]) for (const s of [-1, 1]) {
    const t = (az + L / 2) / L, x = s * (hw(t) + .004), ra = S.wr + .055, n = 10;
    for (let k = 0; k < n; k++) {
      const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n, P = (a, r) => [x, S.wr + Math.sin(a) * r, az + Math.cos(a) * r];
      const A = P(a0, ra), B = P(a1, ra), C = P(a1, ra + .045), D = P(a0, ra + .045), nn = [s, 0, 0];
      pushTris(trim, '#141416', s > 0 ? [[A, nn], [D, nn], [C, nn], [A, nn], [C, nn], [B, nn]] : [[A, nn], [B, nn], [C, nn], [A, nn], [C, nn], [D, nn]]);
    }
  }
  return { paint: paint.geometry(), trim: trim.geometry(), glass: glass.geometry(), glow: glow.geometry() };
}
const CARSPEC = {
  mehran: { L: 3.30, W: 1.40, H: 1.40, sill: .26, hood: .80, deck: .83, belt: .86, a0: .69, a1: .55, c1: .27, c0: .18, bp: .42, nose: .55, tail: .45, crown: .012, gw: .86, wr: .27, ohF: .52, ohR: .55, bumper: '#3d3e41' },
  alto: { L: 3.45, W: 1.49, H: 1.48, sill: .26, hood: .80, deck: .92, belt: .90, a0: .70, a1: .54, c1: .07, c0: .02, bp: .44, nose: .7, tail: .25, crown: .015, gw: .86, wr: .28, ohF: .58, ohR: .45, bumper: 'paint' },
  cultus: { L: 3.62, W: 1.60, H: 1.43, sill: .27, hood: .80, deck: .90, belt: .90, a0: .70, a1: .53, c1: .10, c0: .03, bp: .44, nose: .8, tail: .35, crown: .02, gw: .84, wr: .29, ohF: .62, ohR: .5, bumper: 'paint' },
  corolla: { L: 4.54, W: 1.76, H: 1.47, sill: .30, hood: .86, deck: .96, belt: .97, a0: .69, a1: .51, c1: .30, c0: .19, bp: .41, nose: .75, tail: .55, crown: .02, gw: .83, wr: .31, ohF: .9, ohR: 1.0, bumper: 'paint' },
  city: { L: 4.44, W: 1.69, H: 1.48, sill: .30, hood: .86, deck: .95, belt: .96, a0: .69, a1: .52, c1: .31, c0: .19, bp: .42, nose: .75, tail: .55, crown: .02, gw: .83, wr: .30, ohF: .88, ohR: .95, bumper: 'paint' },
  civic: { L: 4.66, W: 1.80, H: 1.42, sill: .28, hood: .84, deck: .93, belt: .95, a0: .70, a1: .50, c1: .33, c0: .13, bp: .42, nose: .85, tail: .6, crown: .025, gw: .82, wr: .33, ohF: .95, ohR: 1.0, bumper: 'paint', hlw: .36, hlh: .07 },
  bmw: { L: 4.94, W: 1.87, H: 1.47, sill: .30, hood: .88, deck: .98, belt: 1.0, a0: .65, a1: .49, c1: .31, c0: .2, bp: .4, nose: .7, tail: .55, crown: .02, gw: .82, wr: .34, ohF: .85, ohR: 1.1, bumper: 'paint', hlw: .34, hlh: .08, grille: '#0e0f11' },
  landcruiser: { L: 4.95, W: 1.98, H: 1.92, sill: .42, hood: 1.17, deck: 1.26, belt: 1.26, a0: .77, a1: .68, c1: .035, c0: .008, bp: .5, nose: .35, tail: .2, crown: .015, gw: .91, wr: .40, ohF: .9, ohR: 1.05, bumper: '#2b2c2f', rails: 1, clad: '#2b2c2f', hlw: .38, hlh: .12 },
  fortuner: { L: 4.80, W: 1.86, H: 1.84, sill: .40, hood: 1.10, deck: 1.20, belt: 1.18, a0: .76, a1: .64, c1: .05, c0: .012, bp: .5, nose: .5, tail: .3, crown: .015, gw: .88, wr: .38, ohF: .9, ohR: 1.0, bumper: 'paint', rails: 1, clad: '#2b2c2f', hlw: .36, hlh: .1 },
  sportage: { L: 4.50, W: 1.86, H: 1.65, sill: .35, hood: 1.0, deck: 1.07, belt: 1.06, a0: .74, a1: .6, c1: .09, c0: .02, bp: .48, nose: .7, tail: .45, crown: .02, gw: .84, wr: .36, ohF: .85, ohR: .95, bumper: 'paint', clad: '#2b2c2f' },
  hilux: { L: 5.30, W: 1.85, H: 1.82, sill: .42, hood: 1.12, deck: 1.08, belt: 1.15, a0: .76, a1: .66, c1: .455, c0: .44, bp: .6, nose: .45, tail: .1, crown: .015, gw: .88, wr: .38, ohF: .95, ohR: 1.3, bumper: '#2b2c2f', bed: 1, hlw: .34, hlh: .1 },
  bolan: { L: 3.25, W: 1.40, H: 1.86, sill: .28, hood: .98, deck: .98, belt: .98, a0: .985, a1: .9, c1: .025, c0: .006, bp: .55, nose: .1, tail: .1, crown: .01, gw: .94, wr: .27, ohF: .3, ohR: .55, bumper: '#3d3e41', hlw: .2, hlh: .12 },
  hiace: { L: 4.84, W: 1.88, H: 2.10, sill: .32, hood: 1.0, deck: 1.05, belt: 1.05, a0: .975, a1: .9, c1: .02, c0: .005, bp: .7, nose: .2, tail: .1, crown: .01, gw: .94, wr: .33, ohF: .55, ohR: .95, bumper: 'paint', hlw: .26, hlh: .13 },
};
function cartWheel(b, x, z, r, wood, iron) {
  const n = 18;
  for (let k = 0; k < n; k++) { const a = (k + .5) / n * Math.PI * 2, len = 2 * Math.PI * r / n * 1.04; boxR(b, x, r + Math.cos(a) * r * .95, z + Math.sin(a) * r * .95, .075, .07, len, wood, 0, a, 0); boxR(b, x, r + Math.cos(a) * r, z + Math.sin(a) * r, .085, .025, len, iron, 0, a, 0); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; boxR(b, x, r + Math.cos(a) * r * .48, z + Math.sin(a) * r * .48, .04, r * .9, .045, wood, 0, a, 0); }
  b.add(cylG(10), TM(x, r, z, 0, .13, .2, .13, 0, Math.PI / 2), iron);
}
function bikeFront(p, v, g, z0) {
  wheelAt(v, 0, z0 + .42, .3, .1); box(v, 0, .38, z0, .12, .22, .9, darkC); box(p, 0, .66, z0 + .16, .3, .2, .42, '#ffffff'); box(v, 0, .72, z0 - .14, .3, .1, .5, '#141414');
  box(v, 0, .3, z0 + .05, .25, .25, .4, '#55585c'); box(v, 0, .45, z0 + .45, .06, .6, .06, chromeC); box(v, 0, 1.0, z0 + .4, .72, .04, .04, chromeC); box(g, 0, .92, z0 + .52, .16, .14, .05, '#fff6dc');
}
function qingqiParts() {
  const p = new Batch(), v = new Batch(), g = new Batch();
  bikeFront(p, v, g, .85);
  box(v, 0, .4, -.6, 1.3, .08, 1.7, darkC); box(p, 0, .48, -.6, 1.36, .3, 1.76, '#ffffff');
  for (const sx of [-1, 1]) { box(v, sx * .45, .7, -.6, .32, .1, 1.45, '#7a2030'); box(v, sx * .63, .8, -.6, .06, .4, 1.45, '#7a2030'); }
  for (const [sx, sz] of [[-.64, .24], [.64, .24], [-.64, -1.44], [.64, -1.44]]) box(v, sx, .5, sz, .04, 1.45, .04, chromeC);
  box(v, 0, 1.95, -.6, 1.44, .06, 1.84, '#1f6f4a'); box(v, 0, 1.75, .3, 1.44, .2, .02, '#1f6f4a');
  for (let k = 0; k < 12; k++) box(v, -.66 + k * .12, 1.66, .33, .07, .1, .02, ['#e2366f', '#f4c430', '#22a06b'][k % 3]);
  wheelAt(v, .72, -.9, .28, .14); wheelAt(v, -.72, -.9, .28, .14);
  for (const s of [-1, 1]) box(g, s * .55, .5, -1.5, .12, .08, .03, '#ff2010');
  return { paint: p.geometry(), trim: v.geometry(), glow: g.geometry() };
}
function loaderParts() {
  const p = new Batch(), v = new Batch(), g = new Batch();
  bikeFront(p, v, g, .9);
  box(p, 0, .5, -.7, 1.34, .08, 1.95, '#ffffff'); for (const s of [-1, 1]) box(v, s * .65, .58, -.7, .04, .32, 1.95, '#2a3a55'); box(v, 0, .58, -1.66, 1.34, .32, .04, '#2a3a55');
  const goods = ['#c9a46a', '#8a6a3c', '#d8d2c0', '#6b8e23', '#b03a2e', '#e0a019'];
  for (let k = 0; k < 7; k++) box(v, -.4 + (k % 3) * .4, .58 + Math.floor(k / 3) * .3, -.25 - (k % 2) * .55 - Math.floor(k / 5) * .55, .36, .28, .42, goods[k % goods.length]);
  wheelAt(v, .7, -1.0, .28, .14); wheelAt(v, -.7, -1.0, .28, .14);
  return { paint: p.geometry(), trim: v.geometry(), glow: g.geometry() };
}
function tangaParts() {
  const p = new Batch(), v = new Batch(), g = new Batch(), wood = '#6b4423', iron = '#2a2420';
  for (const sx of [-1, 1]) cartWheel(v, sx * .76, 0, .68, wood, iron);
  box(v, 0, .66, 0, 1.4, .07, .1, '#3a3a3a');
  box(p, 0, .74, .1, 1.18, .1, 1.7, '#ffffff'); box(p, 0, .84, .95, 1.1, .2, .08, '#ffffff');
  box(v, 0, .98, .52, 1.02, .12, .42, '#7a2a1f'); box(v, 0, 1.1, .3, 1.02, .5, .07, '#7a2a1f'); box(v, 0, .98, .02, 1.02, .12, .42, '#7a2a1f');
  for (const [sx, sz] of [[-.56, .8], [.56, .8], [-.56, -.55], [.56, -.55]]) box(v, sx, .84, sz, .035, 1.0, .035, '#2a2a2a');
  box(v, 0, 1.84, .12, 1.26, .05, 1.5, '#ede6d6'); for (const s of [-1, 1]) box(v, s * .62, 1.68, .12, .02, .32, 1.5, '#ede6d6');
  for (const sx of [-1, 1]) boxR(v, sx * .33, .98, 1.75, .055, .055, 2.0, wood, 0, -.09, 0);
  for (const sx of [-1, 1]) { cyl(v, sx * .62, 1.02, .98, .055, .055, .15, 8, '#c8a040'); box(g, sx * .62, 1.08, 1.03, .08, .08, .02, '#ffe2a0'); }
  return { paint: p.geometry(), trim: v.geometry(), glow: g.geometry() };
}
function donkeyCartParts() {
  const p = new Batch(), v = new Batch(), wood = '#7a5a36';
  box(p, 0, .58, 0, 1.15, .07, 2.1, '#ffffff'); for (const s of [-1, 1]) box(v, s * .56, .64, 0, .05, .1, 2.1, wood);
  wheelAt(v, .64, -.15, .3, .16); wheelAt(v, -.64, -.15, .3, .16); box(v, 0, .3, -.15, 1.3, .06, .08, '#333');
  for (const sx of [-1, 1]) boxR(v, sx * .26, .66, 1.55, .05, .05, 1.4, wood, 0, -.12, 0);
  const prod = ['#d8462b', '#f0a020', '#6b8e23', '#e8d070', '#8a3a6a', '#c9a46a'];
  for (let k = 0; k < 9; k++) sph(v, -.32 + (k % 3) * .32, .78 + Math.floor(k / 3) * .05, -.6 + Math.floor(k / 3) * .55, .2, prod[(k * 7) % prod.length], .7);
  return { paint: p.geometry(), trim: v.geometry() };
}
function bullockCartParts() {
  const p = new Batch(), v = new Batch(), wood = '#6b4c2e', iron = '#2a2420';
  for (const sx of [-1, 1]) cartWheel(v, sx * .84, 0, .74, wood, iron);
  box(v, 0, .72, 0, 1.6, .08, .12, '#3a3a3a'); box(p, 0, .95, -.1, 1.36, .08, 2.3, '#ffffff');
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) box(v, s * .66, 1.0, -1.15 + k * .35, .04, .5, .04, wood);
  boxR(v, 0, .95, 1.9, .08, .08, 2.6, wood, 0, -.06, 0); box(v, 0, 1.18, 3.05, 1.3, .09, .09, wood);
  sph(v, 0, 1.25, -.4, .58, '#d8c070', .55); sph(v, 0, 1.2, .4, .5, '#c8b060', .5);
  return { paint: p.geometry(), trim: v.geometry() };
}
function carWheelGeo() {
  const b = new Batch();
  cyl(b, 0, -.5, 0, 1, 1, 1, 18, '#141414'); cyl(b, 0, .44, 0, .64, .64, .08, 18, '#8f9499');
  for (let k = 0; k < 5; k++) box(b, 0, .5, 0, .15, .04, 1.16, '#c4c8cc', k * Math.PI / 5);
  cyl(b, 0, .5, 0, .15, .15, .07, 10, '#5c6066');
  const g = b.geometry(); g.rotateZ(Math.PI / 2); return g;
}
const VPAL = {
  mehran: ['#f2f2ee', '#f2f2ee', '#c8ccd0', '#7a1f2b', '#2c4a7a', '#e8e2d0', '#5a5d62', '#a01e22'], alto: ['#f2f2ee', '#c8ccd0', '#a01e22', '#2c4a7a', '#5a5d62', '#7a1f2b', '#f2f2ee'],
  cultus: ['#c8ccd0', '#f2f2ee', '#5a5d62', '#2c4a7a', '#a01e22'], corolla: ['#f2f2ee', '#f2f2ee', '#f2f2ee', '#c8ccd0', '#1a1b1e', '#5a5d62', '#c9b99a'],
  city: ['#f2f2ee', '#c8ccd0', '#1a1b1e', '#5a5d62', '#4a5d6e'], civic: ['#f2f2ee', '#1a1b1e', '#5a5d62', '#1d3a6e', '#7a1018', '#c8ccd0'],
  bmw: ['#141518', '#f2f2ee', '#1a2a44', '#5a5d62', '#c8ccd0'], landcruiser: ['#f2f2ee', '#f2f2ee', '#f2f2ee', '#141518', '#141518', '#3a3d40'],
  fortuner: ['#f2f2ee', '#141518', '#5a5d62', '#8a8a84'], sportage: ['#f2f2ee', '#5a5d62', '#7a1f2b', '#141518'], hilux: ['#f2f2ee', '#f2f2ee', '#c8ccd0', '#141518', '#5a5d62'],
  bolan: ['#f2f2ee', '#f2f2ee', '#f2f2ee', '#f2f2ee', '#d8d2c0', '#9a1c1c'], hiace: ['#f2f2ee', '#f2f2ee', '#f2f2ee', '#f2f2ee', '#c8ccd0'],
  rick: ['#1f8a5b', '#1f8a5b', '#1f8a5b', '#2563a8', '#e0a019', '#c0392b'], bike: ['#b71c1c', '#b71c1c', '#b71c1c', '#1c1c1c', '#1565c0'], qingqi: ['#c0392b', '#2563a8', '#1f8a5b', '#e0a019'],
  loader: ['#2563a8', '#1f8a5b', '#c0392b'], tanga: ['#2f6b57', '#1d3a6e', '#7a1f2b', '#c9a46a'], cart: ['#9a7a50', '#8a6a40', '#a8885c'], plain: ['#ffffff'],
};
// seats: [x, y, z, yaw, mode, chance]; y is the person's origin (hips sit 0.5 m above it, riders 0.54)
const CAR_SEATS = (S, suv) => [[-.36, S.sill + (suv ? .3 : .26) - .5, S.L * .03, 0, 'drive', 1], [.36, S.sill + (suv ? .3 : .26) - .5, S.L * .03, 0, 'sit', .35]];
const MODELS = {};
function defModel(id, o) { MODELS[id] = Object.assign({ id, cap: 60, mass: 1150, seats: [], animals: [], pal: VPAL.plain, built: false, n: 0 }, o); }
function defineFleet() {
  const carT = (S, spd, maxc) => ({ spd, circles: S.L > 4.2 ? [S.L * .27, -S.L * .27] : [S.L * .22, -S.L * .22], r: S.W / 2 + .05, len: S.L, maxc });
  for (const [id, S] of Object.entries(CARSPEC)) {
    const suv = S.H > 1.6, mass = { mehran: 650, alto: 700, cultus: 820, bolan: 800, hiace: 1900, landcruiser: 2600, fortuner: 2100, hilux: 1900, sportage: 1600, bmw: 1700 }[id] || 1250;
    defModel(id, { cat: 'car', make: () => loftCar(S), wstyle: 'car', wheels: [[S.W / 2 - .13, S.L / 2 - S.ohF, S.wr, .21], [-(S.W / 2 - .13), S.L / 2 - S.ohF, S.wr, .21], [S.W / 2 - .13, -S.L / 2 + S.ohR, S.wr, .21], [-(S.W / 2 - .13), -S.L / 2 + S.ohR, S.wr, .21]],
      T: carT(S, ['bmw', 'civic', 'landcruiser', 'fortuner', 'sportage'].includes(id) ? [10.5, 15] : id === 'mehran' || id === 'bolan' ? [8, 11.5] : [9.5, 13.5], suv ? 5 : 6), mass, seats: CAR_SEATS(S, suv), pal: VPAL[id], spec: S });
  }
  defModel('rick', { cat: 'rick', make: () => { const q = rickshawParts('#ffffff', '#151515', '#f4c430', true, null); return { paint: q.paint, trim: q.vc, glow: q.glow, art: q.art }; }, artMat: () => MAT.rickart, T: { spd: [7.5, 10], circles: [.55, -.55], r: .85, len: 2.7, maxc: 7 }, mass: 480, pal: VPAL.rick,
    seats: [[0, .14, .42, 0, 'drive', 1], [.25, .22, -.42, 0, 'sit', .55], [-.25, .22, -.42, 0, 'sit', .45]] });
  defModel('rick2', { cat: 'rick', make: () => { const q = rickshawParts('#ffffff', '#f4c430', '#151515', true, null); return { paint: q.paint, trim: q.vc, glow: q.glow, art: q.art }; }, artMat: () => MAT.rickart, T: { spd: [7.5, 10], circles: [.55, -.55], r: .85, len: 2.7, maxc: 7 }, mass: 480, pal: VPAL.rick,
    seats: [[0, .14, .42, 0, 'drive', 1], [.25, .22, -.42, 0, 'sit', .55], [-.25, .22, -.42, 0, 'sit', .45]], cap: 40 });
  defModel('bike', { cat: 'bike', make: () => { const q = bikeParts('#ffffff', []); return { paint: q.paint, trim: q.vc, glow: q.glow }; }, T: { spd: [9.5, 13], circles: [0], r: .55, len: 1.6, maxc: 7 }, mass: 260, pal: VPAL.bike, cap: 90,
    seats: [[0, .3, .02, 0, 'ride', 1], [0, .33, -.32, 0, 'ride', .5], [0, .36, -.6, 0, 'ride', .12]] });
  defModel('qingqi', { cat: 'rick', make: qingqiParts, T: { spd: [6.5, 9], circles: [.6, -.8], r: .9, len: 3.3, maxc: 7 }, mass: 520, pal: VPAL.qingqi, cap: 40,
    seats: [[0, .26, .72, 0, 'ride', 1], [.42, .22, -.25, -Math.PI / 2, 'sit', .7], [.42, .22, -.95, -Math.PI / 2, 'sit', .5], [-.42, .22, -.25, Math.PI / 2, 'sit', .65], [-.42, .22, -.95, Math.PI / 2, 'sit', .45]] });
  { const S = CARSPEC.corolla; defModel('corolla2', { cat: 'car', make: null, wstyle: null, T: carT(S, [9.5, 13.5], 6), mass: 1300, seats: CAR_SEATS(S, false), pal: VPAL.corolla, spec: S }); }
  defModel('ravi', { cat: 'car', make: null, T: { spd: [8, 11.5], circles: [.78, -.78], r: .92, len: 3.4, maxc: 6 }, mass: 800, seats: CAR_SEATS(CARSPEC.bolan, false), pal: ['#f4f4f2', '#e9e9e6', '#ffffff'], spec: CARSPEC.bolan, cap: 50 });
  defModel('loader', { cat: 'rick', make: loaderParts, T: { spd: [6, 8.5], circles: [.6, -.9], r: .85, len: 3.4, maxc: 7 }, mass: 600, pal: VPAL.loader, cap: 30, seats: [[0, .26, .78, 0, 'ride', 1]] });
  defModel('truck', { cat: 'truck', make: () => { const q = truckParts('#d7263d'); return { paint: q.paint, trim: q.vc, glow: q.glow, art: q.art }; }, artMat: () => MAT.truckart, T: { spd: [6.5, 9], circles: [2.6, .6, -1.6, -3.2], r: 1.25, len: 7.6, maxc: 4 }, mass: 6500, cap: 20 });
  defModel('truck2', { cat: 'truck', make: () => { const q = truckParts('#1b6fb8'); return { paint: q.paint, trim: q.vc, glow: q.glow, art: q.art }; }, artMat: () => MAT.truckart, T: { spd: [6.5, 9], circles: [2.6, .6, -1.6, -3.2], r: 1.25, len: 7.6, maxc: 4 }, mass: 6500, cap: 20 });
  defModel('tanga', { cat: 'cart', make: tangaParts, T: { spd: [3.4, 4.8], circles: [-.2, 1.1, 2.3], r: .78, len: 4.8, maxc: 7 }, mass: 700, pal: VPAL.tanga, cap: 30,
    animals: [[3, 0, 2.1, 2.9, true]], seats: [[0, .5, .6, 0, 'sit', 1], [.24, .5, -.02, Math.PI, 'sit', .7], [-.24, .5, -.02, Math.PI, 'sit', .55], [.24, .5, .55, 0, 'sit', .3]] });
  defModel('donkeycart', { cat: 'cart', make: donkeyCartParts, T: { spd: [1.6, 2.5], circles: [-.4, .8, 1.9], r: .7, len: 4.0, maxc: 7 }, mass: 400, pal: VPAL.cart, cap: 30, animals: [[4, 0, 1.85, 1.6, true]], seats: [[0, .16, .82, 0, 'sit', 1]] });
  defModel('bullockcart', { cat: 'cart', make: bullockCartParts, T: { spd: [1.1, 1.7], circles: [-.3, 1.2, 3.1], r: .9, len: 5.6, maxc: 7 }, mass: 900, pal: VPAL.cart, cap: 12, animals: [[5, -.42, 3.3, 1.9, false], [5, .42, 3.3, 1.9, false]], seats: [[0, .5, .95, 0, 'sit', 1]] });
  defModel('horserider', { cat: 'cart', make: null, T: { spd: [2.6, 4.2], circles: [.5, -.5], r: .55, len: 2.6, maxc: 7 }, mass: 500, cap: 20, animals: [[3, 0, 0, 2.9, false]], seats: [[0, .9, -.05, 0, 'ride', 1]] });
  defModel('donkeyrider', { cat: 'cart', make: null, T: { spd: [1.4, 2.3], circles: [.3, -.3], r: .45, len: 1.8, maxc: 7 }, mass: 250, cap: 20, animals: [[4, 0, 0, 1.6, false]], seats: [[0, .5, -.1, 0, 'ride', 1]] });
}
// what drives where: 0 old city, 1 ordinary, 2 posh
const ZMIX = {
  0: [['corolla2', 2], ['ravi', 4], ['mehran', 12], ['alto', 7], ['cultus', 4], ['bolan', 6], ['corolla', 4], ['city', 2], ['rick', 13], ['rick2', 4], ['qingqi', 9], ['bike', 22], ['loader', 4], ['tanga', 4.5], ['donkeycart', 5], ['bullockcart', 1.2], ['horserider', 1.6], ['donkeyrider', 1.6], ['hiace', 2], ['truck', .6]],
  1: [['corolla2', 9], ['ravi', 4], ['mehran', 8], ['alto', 10], ['cultus', 6], ['corolla', 5], ['city', 9], ['civic', 5], ['bolan', 4], ['hiace', 4], ['rick', 8], ['rick2', 2], ['qingqi', 3], ['bike', 20], ['loader', 2], ['truck', 1.5], ['truck2', 1.5], ['hilux', 2], ['fortuner', 2], ['tanga', 1], ['donkeycart', 1.5], ['landcruiser', 1]],
  2: [['civic', 13], ['city', 9], ['corolla2', 11], ['corolla', 2], ['landcruiser', 9], ['fortuner', 10], ['hilux', 5], ['alto', 4], ['cultus', 2], ['mehran', 1], ['bike', 10], ['rick', 4], ['hiace', 2], ['bolan', 1]],
};
const modelReady = id => { const m = MODELS[id]; return !!m && (m.make !== null || !!m.glb || m.cat === 'cart'); };
function pickModel(zone) { const arr = (ZMIX[zone] || ZMIX[1]).filter(([id]) => modelReady(id)); let tot = 0; for (const [, w] of arr) tot += w; let r = Math.random() * tot; for (const [id, w] of arr) if ((r -= w) <= 0) return id; return arr[0][0]; }
const WHEELS = {};
function buildFleet() {
  defineFleet();
  MAT.glass = std({ vertexColors: true, color: 0x0c1319, roughness: .05, metalness: .9 });
  const g = carWheelGeo(), cap = 600, im = new THREE.InstancedMesh(g, MAT.vc, cap);
  im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  WHEELS.car = { im, n: 0, cap };
}
function buildModel(m) {
  m.meshes = []; m.built = true; if (!m.make) return;
  const parts = m.make();
  for (const [k, mat] of [['paint', MAT.paint], ['trim', MAT.vc], ['glass', MAT.glass], ['glow', MAT.glow], ['art', m.artMat ? m.artMat() : null]]) {
    if (!parts[k] || !mat || !parts[k].attributes.position.count) continue;
    const im = new THREE.InstancedMesh(parts[k], mat, m.cap); im.count = 0; im.frustumCulled = false; im.castShadow = k !== 'glow'; im.receiveShadow = k !== 'glow';
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (k === 'paint') { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.cap * 3).fill(1), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    scene.add(im); m.meshes.push([k, im]);
  }
}
function newFleetVehicle(id) {
  const m = MODELS[id]; if (!m.built) buildModel(m);
  return { model: id, T: m.T, type: m.cat, mass: m.mass, col: new THREE.Color(mpick(m.pal)), spin: 0, occ: null };
}
function attachOcc(v) {
  const m = MODELS[v.model], occ = [];
  for (const a of m.animals) { const h = newAnimal(a[0], { harness: a[4] }); if (!h) break; occ.push({ h, seat: [a[1], 0, a[2], 0], animal: true, stride: a[3] }); }
  const zone = v.zone ?? 1;
  m.seats.forEach((s, i) => {
    if (Math.random() > s[5]) return;
    const kind = i === 0 ? (Math.random() < (zone === 2 && m.cat === 'car' ? .14 : .03) ? 2 : Math.random() < (zone === 2 ? .55 : .25) ? 1 : 0) : undefined;
    const h = newHuman(kind); if (!h) return; h.mode = s[4]; occ.push({ h, seat: s });
  });
  v.occ = occ;
}
function detachOcc(v) { if (!v.occ) return; for (const o of v.occ) freeHuman(o.h); v.occ = null; }
function removeVehicle(v, i) {
  if (v.custom && v.custom.id === 'own') return;
  detachOcc(v); if (i === undefined) i = traffic.indexOf(v); if (i >= 0) traffic.splice(i, 1);
  if (v.custom) { scene.remove(v.custom.group); v.custom.group.traverse(o => { if (o.isMesh && o.geometry !== WHEELS.car.im.geometry) o.geometry.dispose(); }); }
}
const _fq = new THREE.Quaternion(), _fq2 = new THREE.Quaternion(), _fm = new THREE.Matrix4(), _fp = new THREE.Vector3(), _fs = new THREE.Vector3(), _fup = new THREE.Vector3(0, 1, 0), _fx = new THREE.Vector3(1, 0, 0), _fone = new THREE.Vector3(1, 1, 1);
function renderFleet(dt) {
  for (const id in MODELS) { MODELS[id].n = 0; MODELS[id].nl = 0; } vfxBegin();
  WHEELS.car.n = 0;
  const camx = camera.position.x, camz = camera.position.z;
  for (const v of traffic) {
    if (v.custom) { v.custom.group.position.set(v.x + (v.ox || 0), v.custom.y0 || 0, v.z + (v.oz || 0)); v.custom.group.rotation.set(0, v.h + (v.oh || 0), 0); vfxVehicle(v.x, v.z, v.h, v.custom.W || 1.4, v.custom.L || 2.7, .8, 'cart', Math.hypot(v.x - camera.position.x, v.z - camera.position.z)); continue; }
    const m = MODELS[v.model]; if (!m || !m.built) continue;
    const x = v.x + (v.ox || 0), z = v.z + (v.oz || 0), h = v.h + (v.oh || 0), cs = Math.cos(h), sn = Math.sin(h);
    const d = Math.hypot(x - camx, z - camz);
    const far = !!m.lodMeshes && d > (HIGH() ? 75 : 55);
    if (m.meshes.length && (far ? m.nl : m.n) < m.cap && d < (m.glb ? (HIGH() ? 340 : 240) : 420)) {
      const i = far ? m.nl++ : m.n++;
      _fq.setFromAxisAngle(_fup, h); _fm.compose(_fp.set(x, 0, z), _fq, _fone);
      vfxVehicle(x, z, h, m.spec ? m.spec.W : m.T.r * 1.7, m.T.len, m.spec ? Math.max(.62, m.spec.hood * .82) : m.cat === 'truck' ? 1.05 : m.cat === 'bike' ? .95 : .9, m.cat, d);
      for (const [k, im] of (far ? m.lodMeshes : m.meshes)) { im.setMatrixAt(i, _fm); if (k === 'paint') im.setColorAt(i, v.col); }
      if (m.wheels && m.wstyle === 'car' && d < 160) {
        v.spin += v.speed * dt / m.wheels[0][2]; const W = WHEELS.car;
        for (const [wx, wz, wr, ww] of m.wheels) {
          if (W.n >= W.cap) break;
          const left = wx > 0; _fq2.setFromAxisAngle(_fx, left ? -v.spin : v.spin);
          _fq.setFromAxisAngle(_fup, h + (left ? Math.PI : 0)).multiply(_fq2);
          _fm.compose(_fp.set(x + wx * cs + wz * sn, wr, z - wx * sn + wz * cs), _fq, _fs.set(ww, wr, wr)); W.im.setMatrixAt(W.n++, _fm);
        }
      }
    }
    // people and animals ride along
    if (!v.occ && d < 150 && (m.seats.length || m.animals.length)) attachOcc(v);
    else if (v.occ && d > 200) detachOcc(v);
    if (v.occ) for (const o of v.occ) {
      const [lx, ly, lz, ly2] = o.seat; o.h.x = x + lx * cs + lz * sn; o.h.z = z - lx * sn + lz * cs; o.h.y = ly; o.h.yaw = h + (ly2 || 0);
      if (o.animal) { const sp = v.speed; o.h.mode = sp > 3.1 ? 'trot' : sp > .25 ? 'walk' : 'idle'; o.h.ph += sp * dt * Math.PI * 2 / (o.stride || 2.6); }
    }
  }
  for (const id in MODELS) { const m = MODELS[id]; if (!m.built) continue; for (const [k, im] of m.meshes) { im.count = m.n; if (m.n) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
    if (m.lodMeshes) for (const [k, im] of m.lodMeshes) { im.count = m.nl; if (m.nl) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } } }
  const W = WHEELS.car; W.im.count = W.n; if (W.n) W.im.instanceMatrix.needsUpdate = true;
  if (state !== 'intro' && P.mode === 'drive' && P.vehRec) vfxVehicle(P.x, P.z, P.h, P.vehRec.W, P.vehRec.L, 0, 'cart', 0); // the player's own: shadow only (it has real headlights)
  vfxEnd();
}
