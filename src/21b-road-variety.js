/* ================= every road its own ================= */
// Each road gets a look from where it is and its own seed: how old the asphalt is (fresh black to faded grey),
// repair patches, manholes and potholes, kerbs (painted yellow-black on main roads, black-white in the cantonment),
// tiled footpaths, grass verges in the posh areas, open drains along older streets, speed breakers on residential
// streets, medians on wide two-way roads, and markings that are crisp, faded or missing depending on the area.
const LOOKS = new Map();
function roadLook(e) {
  let L = LOOKS.get(e); if (L) return L;
  const code = R.ec[e], w = R.ew[e], o = R.eo[e], k = R.ek[e], mi = o + (k >> 1), mx = R.pts[mi * 2], mz = R.pts[mi * 2 + 1];
  const d = districtAt(mx, mz), posh = d.posh > .5 && d.old < .5, old = d.old > .5 || d.walled > .5, r = q => hash(e, 700 + q), one = !!(R.ef[e] & 3);
  let age = posh ? r(1) * .45 : old ? .42 + r(1) * .58 : .15 + r(1) * .7; if (code <= 3) age *= .72;
  const tone = lerp(.8, 1.62, age), warm = age * .07 + (old ? .05 : 0);
  const col = [tone * (1 + warm), tone * (1 + warm * .45), tone * (1 - warm * .5)];
  const gul = d.gulberg > .5, cantt = d.cantt > .5;
  L = {
    posh, old, age, col, cantt, gul, one,
    dust: old ? lin('#e6d0aa') : posh ? [tone * .95, tone * .94, tone * .9] : lin('#d8c3a0'), dustFrac: posh ? .03 : old ? .28 : .16,
    kerb: (posh && code <= 7) || (gul && code <= 6) || (!old && code <= 3 && w >= 8),
    paint: code <= 3 || cantt ? (cantt ? 'bw' : 'by') : null,
    foot: ((posh || gul) && code <= 4) || (!old && code <= 3) ? (code <= 3 ? 2.4 + r(6) : 1.6 + r(6) * .6) : 0,
    verge: posh && code >= 4 && code <= 7 ? 1.4 + r(2) * 2.2 : 0,
    drain: !posh && !gul && code >= 4 && code <= 7 && r(3) < (old ? .65 : .5) ? (r(7) < .5 ? -1 : r(7) < .8 ? 1 : 2) : 0,
    breakers: code >= 5 && code <= 7 && R.len[e] > 40 && r(4) < (posh ? .62 : old ? .42 : .55) ? 'hump' : code === 4 && R.len[e] > 60 && r(4) < .3 ? 'hump' : code <= 3 && R.len[e] > 90 && r(4) < .4 ? 'rumble' : null,
    bpaint: r(9) < (posh ? .75 : old ? .15 : .45) ? (r(10) < .7 ? 'by' : 'bw') : null,
    median: code <= 3 && !one && w >= 13,
    marks: posh || gul ? 'crisp' : old ? (code <= 3 ? 'faded' : 'none') : (code <= 4 ? 'faded' : 'none'),
  };
  LOOKS.set(e, L); if (LOOKS.size > 60000) LOOKS.clear(); return L;
}
function offsetPoly(P, o) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const nx = tz, nz = -tx; let sc = 1;
    if (i > 0 && i < P.length - 1) { const d1x = P[i][0] - P[i - 1][0], d1z = P[i][1] - P[i - 1][1], l1 = Math.hypot(d1x, d1z) || 1; sc = 1 / Math.max(.4, (d1z / l1) * nx - (d1x / l1) * nz); }
    out.push([P[i][0] + nx * o * Math.min(sc, 2.5), P[i][1] + nz * o * Math.min(sc, 2.5)]);
  }
  return out;
}
function polyCum(P) { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; }
function polyAt(P, cum, s) { let i = 1; while (i < P.length - 1 && cum[i] < s) i++; const a = P[i - 1], b = P[i], L = (cum[i] - cum[i - 1]) || 1, f = clamp((s - cum[i - 1]) / L, 0, 1); return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), (b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
// a quad with its normal turned the way we want (wnx, wny, wnz)
function quadTo(b, A, B, C, D, uv, col, wnx, wny, wnz) {
  const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * wnx + ny * wny + nz * wnz >= 0) b.quad(A, B, C, D, uv, col); else b.quad(A, D, C, B, [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]], col);
}
// a raised strip between two offset lines: top plus the face looking at the road (and the outer face if asked)
function kerbStrip(b, P, side, o0, o1, y, h, col, faceIn = true, faceOut = false, uScale = 1) {
  const A = offsetPoly(P, side * o0), Bq = offsetPoly(P, side * o1); let u = 0;
  for (let i = 1; i < P.length; i++) {
    const a0 = A[i - 1], a1 = A[i], b0 = Bq[i - 1], b1 = Bq[i], l = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]); if (l < .02) continue; const u2 = u + l * uScale;
    quadTo(b, [a0[0], y + h, a0[1]], [a1[0], y + h, a1[1]], [b1[0], y + h, b1[1]], [b0[0], y + h, b0[1]], [u, 0, u2, 0, u2, 1, u, 1], col, 0, 1, 0);
    const cx = (a0[0] + a1[0]) / 2 - (b0[0] + b1[0]) / 2, cz = (a0[1] + a1[1]) / 2 - (b0[1] + b1[1]) / 2; // points from outer to inner line
    if (faceIn) quadTo(b, [a0[0], y, a0[1]], [a1[0], y, a1[1]], [a1[0], y + h, a1[1]], [a0[0], y + h, a0[1]], [u, 0, u2, 0, u2, 1, u, 1], col, cx, 0, cz);
    if (faceOut) quadTo(b, [b0[0], y - .06, b0[1]], [b1[0], y - .06, b1[1]], [b1[0], y + h, b1[1]], [b0[0], y + h, b0[1]], [u, 0, u2, 0, u2, 1, u, 1], col, -cx, 0, -cz);
    u = u2;
  }
}
// small flat decals (manholes, potholes, patches) on the road surface
function discDecal(ib, x, y, z, r, col, seg = 10, jitter = 0, seed = 0) {
  const c0 = ib.v(x, y, z, x / 3, z / 3, col), first = ib.n;
  for (let k = 0; k < seg; k++) { const a = k / seg * 6.283, rr2 = r * (1 + (hash(seed, k) - .5) * jitter); ib.v(x + Math.cos(a) * rr2, y, z + Math.sin(a) * rr2, (x + Math.cos(a) * rr2) / 3, (z + Math.sin(a) * rr2) / 3, col); }
  for (let k = 0; k < seg; k++) ib.tri(c0, first + k, first + (k + 1) % seg);
}
function rectDecal(ib, x, y, z, dx, dz, len, wid, col, uvs = 3) {
  const nx = dz, nz = -dx, pts = [[-len / 2, -wid / 2], [len / 2, -wid / 2], [len / 2, wid / 2], [-len / 2, wid / 2]].map(([a, b]) => [x + dx * a + nx * b, z + dz * a + nz * b]);
  const q = pts.map(p => ib.v(p[0], y, p[1], p[0] / uvs, p[1] / uvs, col)); ib.tri(q[0], q[1], q[2]); ib.tri(q[0], q[2], q[3]);
}
// speed breakers the car really bumps over
const BUMPS = new Map(); const bumpKey = (x, z) => Math.floor(x / 32) * 100003 + Math.floor(z / 32);
function addBump(x, z, dx, dz, hw, h = .08) { const k = bumpKey(x, z); let a = BUMPS.get(k); if (!a) BUMPS.set(k, a = []); if (!a.some(b => Math.abs(b.x - x) < .3 && Math.abs(b.z - z) < .3)) a.push({ x, z, dx, dz, hw, h }); }
function bumpStep() {
  if (Math.abs(P.speed) < 1.5) return;
  const a = BUMPS.get(bumpKey(P.x, P.z)); if (!a) return;
  for (const b of a) {
    const rx = P.x - b.x, rz = P.z - b.z, along = rx * b.dx + rz * b.dz, lat = Math.abs(rx * b.dz - rz * b.dx);
    if (lat > b.hw || Math.abs(along) > 2.2) { b.side = undefined; continue; }
    const sd = Math.sign(along); if (b.side !== undefined && sd !== b.side) { // crossed it: jolt, pitch and a thud, harder the faster you go
      const sp = Math.abs(P.speed), k = b.h / .1;
      P.bounceV += clamp(sp * .2 * k, .25, 4); P.pitchV += clamp(sp * .07 * k, .05, 1.4) * (Math.random() < .5 ? 1 : -1); shake = Math.max(shake, Math.min(.5, sp * .025 * k));
      if (b.h > .05) { if (sp > 9) { P.vx *= .9; P.vz *= .9; } if (typeof audio !== 'undefined' && audio.crash && sp > 5) audio.crash(Math.min(.3, sp * .012)); if (sp > 16 && typeof damagePlayer === 'function') damagePlayer(2.6 + (sp - 16) * .12, 1, 0, 0); } }
    b.side = sd;
  }
}
// everything beside and on the road surface for one edge
function roadExtras(e, P, w, y, code, L, B) {
  const len = R.len[e], cum = polyCum(P), r = q => hash(e, 800 + q), ra = R.rad[R.ea[e]] + 1, rb = R.rad[R.eb[e]] + 1;
  // repair patches, lighter or darker than the road around them
  if (L.age > .28) { const n = Math.floor(len / 16 * (L.age - .15) * (.5 + r(1))); for (let k = 0; k < n; k++) { const s = ra + 2 + hash(e, 900 + k) * Math.max(0, len - ra - rb - 4); const [x, z, dx, dz] = polyAt(P, cum, s), off = (hash(e, 950 + k) - .5) * Math.max(0, w - 2.2), dark = hash(e, 990 + k) < .55, t = dark ? .72 : 1.18; rectDecal(B.patch, x + dz * off, y + .004, z - dx * off, dx, dz, 1.2 + hash(e, 1010 + k) * 3.6, .8 + hash(e, 1030 + k) * 1.8, [L.col[0] * t, L.col[1] * t, L.col[2] * t * (dark ? 1 : .97)], 4); } }
  // manholes and potholes
  { const n = Math.floor(len / (L.posh ? 110 : 60) * (.4 + r(2))); for (let k = 0; k < n; k++) { const s = 6 + hash(e, 1100 + k) * Math.max(0, len - 12); const [x, z, dx, dz] = polyAt(P, cum, s), off = (hash(e, 1150 + k) - .5) * Math.max(0, w - 2.4); discDecal(B.mk, x + dz * off, y + .009, z - dx * off, .34, lin('#3b3a38'), 12); discDecal(B.mk, x + dz * off, y + .0095, z - dx * off, .27, lin('#55534f'), 12); } }
  if (L.age > .62) { const n = Math.floor(len / 30 * (L.age - .5) * 2 * r(3)); for (let k = 0; k < n; k++) { const s = 4 + hash(e, 1200 + k) * Math.max(0, len - 8); const [x, z, dx, dz] = polyAt(P, cum, s), off = (hash(e, 1250 + k) - .5) * Math.max(0, w - 1.6); discDecal(B.mk, x + dz * off, y + .008, z - dx * off, .25 + hash(e, 1270 + k) * .45, lin('#2b2622'), 9, .7, e * 31 + k); } }
  // kerbs, footpaths, verges
  const sides = [-1, 1];
  if (L.kerb) for (const sd of sides) {
    const style = L.paint, b = style ? B.kerbS : B.kerbP, col = style === 'by' ? '#f2c21b' : style === 'bw' ? '#f1efe8' : '#c8c3b8', kh = .17;
    const Q = trimPoly(P, Math.max(0, ra - .5), Math.max(0, rb - .5)); if (Q.length < 2) continue;
    kerbStrip(b, Q, sd, w / 2, w / 2 + .26, y - .02, kh, col, true, !L.foot && !L.verge, style ? .9 : .25);
    if (L.foot) { const o0 = w / 2 + .26, o1 = o0 + L.foot; ribbon(B.foot, offsetPoly(Q, sd * (o0 + o1) / 2), L.foot / 2, y + kh - .02, L.gul ? lin('#e7e1d6') : lin('#d9d3c8'), 1.6); kerbStrip(B.kerbP, Q, sd, o1, o1 + .12, y - .02, kh, '#b8b2a6', false, true, .25); }
    else if (L.verge) ribbon(B.verge, offsetPoly(Q, sd * (w / 2 + .26 + L.verge / 2)), L.verge / 2, y + .02, lin('#ffffff'), 6);
  }
  // open drains (nali) with the odd slab across them
  if (L.drain) for (const sd of (L.drain === 2 ? sides : [L.drain])) {
    const Q = trimPoly(P, ra, rb); if (Q.length < 2) continue;
    ribbon(B.mk, offsetPoly(Q, sd * (w / 2 + .3)), .2, y + .006, lin('#272a22'), 3); ribbon(B.mk, offsetPoly(Q, sd * (w / 2 + .53)), .035, y + .007, lin('#9b958a'), 3); ribbon(B.mk, offsetPoly(Q, sd * (w / 2 + .07)), .035, y + .007, lin('#9b958a'), 3);
    const qc = polyCum(Q), qn = qc[qc.length - 1]; for (let s = 3 + r(5) * 5; s < qn - 2; s += 5 + hash(e, 1300 + Math.floor(s)) * 9) { const [x, z, dx, dz] = polyAt(Q, qc, s); rectDecal(B.mk, x + dz * sd * (w / 2 + .3), y + .0075, z - dx * sd * (w / 2 + .3), dx, dz, .7, .55, lin('#a9a397')); }
  }
  // speed breakers: rounded humps, painted yellow-black or white, or just a lump of asphalt; rumble strips before junctions on main roads
  if (L.breakers === 'hump') {
    const n = Math.max(1, Math.floor(len / (45 + r(8) * 65))), H2 = L.posh ? .085 : L.old ? .12 : .1, D = L.bpaint ? .75 + r(11) * .25 : 1.1 + r(11) * .6, K = 6, hw = w / 2 - .12;
    for (let k = 0; k < n; k++) {
      const s = (k + .5) / n * len + (hash(e, 1400 + k) - .5) * 12; if (s < ra + 7 || s > len - rb - 7) continue;
      const [x, z, dx, dz] = polyAt(P, cum, s), nx = dz, nz = -dx, pt = (a, b2, h) => [x + dx * a + nx * b2, y + h, z + dz * a + nz * b2], hh = t => H2 * Math.pow(Math.sin(Math.PI * t), .8), ul = hw * 2 / .55;
      for (let j = 0; j < K; j++) {
        const t0 = j / K, t1 = (j + 1) / K, a0 = -D / 2 + D * t0, a1 = -D / 2 + D * t1, A = pt(a0, -hw, hh(t0)), Bp = pt(a0, hw, hh(t0)), C = pt(a1, hw, hh(t1)), Dd = pt(a1, -hw, hh(t1));
        if (L.bpaint) quadTo(B.kerbS, A, Bp, C, Dd, [0, t0, ul, t0, ul, t1, 0, t1], L.bpaint === 'by' ? '#f2c21b' : '#f1efe8', 0, 1, 0);
        else quadTo(B.hump, A, Bp, C, Dd, [A[0] / 18, A[2] / 18, Bp[0] / 18, Bp[2] / 18, C[0] / 18, C[2] / 18, Dd[0] / 18, Dd[2] / 18], '#ffffff', 0, 1, 0);
      }
      if (!L.bpaint) for (const sa of [-D / 2 - .06, D / 2 + .06]) rectDecal(B.mk, x + dx * sa, y + .012, z + dz * sa, dx, dz, .11, hw * 2 - .2, hash(e, 1450 + k) < .5 ? lin('#e9e6dc') : lin('#e3c23a')); // painted edge lines
      addBump(x, z, dx, dz, hw, H2);
    }
  } else if (L.breakers === 'rumble') {
    for (const s0 of [ra + 22, len - rb - 22]) { if (s0 < ra + 10 || s0 > len - rb - 10) continue;
      for (let k = 0; k < 4; k++) { const [x, z, dx, dz] = polyAt(P, cum, s0 + (k - 1.5) * .75), nx = dz, nz = -dx, hw = w / 2 - .2, pt = (a, b2, h) => [x + dx * a + nx * b2, y + h, z + dz * a + nz * b2], ul = hw * 2 / .55;
        quadTo(B.kerbS, pt(-.09, -hw, .022), pt(-.09, hw, .022), pt(.09, hw, .022), pt(.09, -hw, .022), [0, 0, ul, 0, ul, 1, 0, 1], r(12) < .5 ? '#f2c21b' : '#f1efe8', 0, 1, 0);
        addBump(x, z, dx, dz, hw, .022); } }
  }
  // a planted median down the middle of wide two-way roads
  if (L.median) { const mw = clamp(w * .1, 1.3, 2.6), Q = trimPoly(P, ra + 2, rb + 2); if (Q.length >= 2) { for (const sd of sides) kerbStrip(L.paint ? B.kerbS : B.kerbP, Q, sd, mw / 2 - .26, mw / 2, y - .02, .2, L.paint === 'by' ? '#f2c21b' : '#f1efe8', false, true, .9); ribbon(L.posh || L.gul ? B.verge : B.foot, Q, mw / 2 - .2, y + .17, L.posh || L.gul ? lin('#ffffff') : lin('#cfc8bb'), 4); if (L.posh || L.gul) { const qc = polyCum(Q), qn = qc[qc.length - 1]; for (let s = 4; s < qn - 3; s += 11 + hash(e, 1500 + Math.floor(s)) * 5) { const [x, z] = polyAt(Q, qc, s); B.trees.push(x, z, hash(e, 1600 + Math.floor(s)) < .5 ? 1 : 0); } } } }
  // markings by area: crisp in DHA and Gulberg, faded in ordinary areas, none in the old lanes
  if (L.marks !== 'none' && R.len[e] > 14) {
    const my = y + .012, faded = L.marks === 'faded', wc = faded ? lin('#b9b3a4') : lin('#f2efe6');
    if (!L.median && (!L.one || w > 9) && (code <= 4 || (L.marks === 'crisp' && code <= 6 && w >= 6))) dashes(B.mk, P, 0, my, 3, faded ? 7 : 5, faded ? .07 : .09, code <= 2 && !faded ? lin('#f0e6b0') : wc, ra + 1, rb + 1);
    if (L.median) for (const sd of sides) dashes(B.mk, P, sd * (clamp(w * .1, 1.3, 2.6) / 2 + .35), my, 1e6, 1, .07, lin('#f0e6b0'), ra + 2, rb + 2);
    if (L.marks === 'crisp' && code <= 4 && w >= 7) for (const sd of sides) dashes(B.mk, P, sd * (w / 2 - .4), my, 1e6, 1, .07, wc, ra + 1, rb + 1);
    if (!L.kerb && code <= 3) for (const sd of sides) { dashes(B.mk, P, sd * (w / 2 - .14), my + .002, 1.1, 1.1, .14, lin('#f2c21b'), ra, rb); dashes(B.mk, P, sd * (w / 2 - .14), my + .002, 1.1, 1.1, .14, lin('#1c1c1c'), ra + 1.1, rb); }
  }
}
// white-and-black stripes for kerbs and breakers (the vertex colour turns white into yellow)
function stripeTex() {
  const [c, x] = cnv(128, 32); x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 64, 32); x.fillStyle = '#1b1b1b'; x.fillRect(64, 0, 64, 32);
  x.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 40; i++) x.fillRect(Math.random() * 128, Math.random() * 32, 2 + Math.random() * 6, 1 + Math.random() * 3);
  return tex(c);
}
