/* ================= roads, land, ground ================= */
function inWalled(x, z) { return pointInPoly(x, z, WALLED); }
const ROADCOL = { 1: lin('#d0d0d4'), 2: lin('#d6d6da'), 3: lin('#dcdcdc'), 4: lin('#e4e2de'), 5: lin('#eeeae4'), 6: lin('#f2ede4'), 7: lin('#f4efe6'), 8: lin('#ffffff') };
function edgePts(e) { const o = R.eo[e], k = R.ek[e], a = []; for (let i = 0; i < k; i++) a.push([R.pts[(o + i) * 2], R.pts[(o + i) * 2 + 1]]); return a; }
function ribbonDust(ib, P, hw, y, col, dust, frac, uvs) {
  if (P.length < 2) return; let prev = -1;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    let nx = tz, nz = -tx, sc = 1;
    if (i > 0 && i < P.length - 1) { const d1 = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]], l1 = Math.hypot(...d1) || 1, n1 = [d1[1] / l1, -d1[0] / l1]; sc = 1 / Math.max(.4, n1[0] * nx + n1[1] * nz); }
    const [x, z] = P[i], w = hw * Math.min(sc, 2.5), wi = w * (1 - frac), V = (o, cc) => ib.v(x + nx * o, y, z + nz * o, (x + nx * o) / uvs, (z + nz * o) / uvs, cc);
    const q0 = V(w, dust), q1 = V(wi, col), q2 = V(-wi, col), q3 = V(-w, dust);
    if (prev >= 0) { for (let k = 0; k < 3; k++) { ib.tri(prev + k, prev + k + 1, q0 + k); ib.tri(prev + k + 1, q0 + k + 1, q0 + k); } }
    prev = q0;
  }
}
function ribbon(ib, P, hw, y, col, uvs, trim0 = 0, trim1 = 0) {
  if (trim0 || trim1) P = trimPoly(P, trim0, trim1); if (P.length < 2) return;
  let prev = -1;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    let nx = tz, nz = -tx, sc = 1;
    if (i > 0 && i < P.length - 1) { const d1 = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]], l1 = Math.hypot(...d1) || 1, n1 = [d1[1] / l1, -d1[0] / l1]; sc = 1 / Math.max(.4, n1[0] * nx + n1[1] * nz); }
    const [x, z] = P[i], w = hw * Math.min(sc, 2.5);
    const l = ib.v(x + nx * w, y, z + nz * w, (x + nx * w) / uvs, (z + nz * w) / uvs, col), r = ib.v(x - nx * w, y, z - nz * w, (x - nx * w) / uvs, (z - nz * w) / uvs, col);
    if (prev >= 0) { ib.tri(prev, prev + 1, l); ib.tri(prev + 1, r, l); }
    prev = l;
  }
}
function trimPoly(P, t0, t1) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = L[L.length - 1]; if (tot - t0 - t1 < .5) return [];
  const at = s => { for (let i = 1; i < P.length; i++) if (L[i] >= s) { const f = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [lerp(P[i - 1][0], P[i][0], f), lerp(P[i - 1][1], P[i][1], f)]; } return P[P.length - 1]; };
  const out = [at(t0)]; for (let i = 1; i < P.length - 1; i++) if (L[i] > t0 && L[i] < tot - t1) out.push(P[i]); out.push(at(tot - t1)); return out;
}
function dashes(ib, P, off, y, dash, gap, w, col, t0, t1) {
  P = trimPoly(P, t0, t1); if (P.length < 2) return;
  let s = 0, on = true, left = dash;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = dz, nz = -dx; let pos = 0;
    while (pos < L) {
      const step = Math.min(left, L - pos);
      if (on) { const x0 = a[0] + dx * pos + nx * off, z0 = a[1] + dz * pos + nz * off, x1 = x0 + dx * step, z1 = z0 + dz * step; const q0 = ib.v(x0 + nx * w, y, z0 + nz * w, 0, 0, col), q1 = ib.v(x0 - nx * w, y, z0 - nz * w, 0, 0, col), q2 = ib.v(x1 - nx * w, y, z1 - nz * w, 0, 0, col), q3 = ib.v(x1 + nx * w, y, z1 + nz * w, 0, 0, col); ib.tri(q0, q1, q2); ib.tri(q0, q2, q3); }
      pos += step; left -= step; if (left <= 1e-4) { on = !on; left = on ? dash : gap; }
    }
    s += L;
  }
}
function* chunkRoadsJob(c, ch, add) {
  const rb = new IB(), rc = new IB(), dirt = new IB(), pb = new IB(), mk = new IB(), rail = new IB(); let kk = 0;
  const X = { patch: new IB(), mk, kerbS: new Batch(), kerbP: ch.vc || new Batch(), hump: new Batch(), foot: new IB(), verge: new IB(), trees: [] };
  for (const e of inChunk(R.bin, c)) {
    if (++kk % 70 === 0) yield;
    const code = R.ec[e], w = R.ew[e], P = edgePts(e), a = R.ea[e], b = R.eb[e];
    const mid = P[P.length >> 1];
    if (code === 10) { ribbon(rail, P, 2.0, .05, lin('#6d665c'), 6); for (const s of [-.72, .72]) { const Q = P.map((p, i) => { const q = P[Math.min(P.length - 1, i + 1)], r = P[Math.max(0, i - 1)]; const dx = q[0] - r[0], dz = q[1] - r[1], l = Math.hypot(dx, dz) || 1; return [p[0] + dz / l * s, p[1] - dx / l * s]; }); ribbon(mk, Q, .06, .2, lin('#9aa0a6'), 1); } continue; }
    if (code === 9) { ribbon(pb, P, w / 2, .075, lin('#e8dccb'), 6); continue; }
    const sf = (R.ef[e] >> 4) & 7, isDirt = sf === 3 || sf === 4;
    const paved = !isDirt && (code === 8 || sf === 2 || (code >= 5 && inWalled(mid[0], mid[1])));
    const y = roadY(code);
    if (isDirt) ribbonDust(dirt, P, w / 2 + .4, y, lin('#ffffff'), lin('#e8dcc4'), .3, 9);
    else if (paved) ribbon(pb, P, w / 2, y, lin(code === 8 ? '#ffffff' : '#e9dccb'), 6);
    else { const L = roadLook(e); ribbonDust(L.age > .74 ? rb : rc, P, w / 2, y, L.col, L.dust, L.dustFrac, 18); roadExtras(e, P, w, y, code, L, X); }
  }
  for (const n of inChunk(R.nbin, c)) {
    if (R.rad[n] < 1) continue;
    const x = R.nx[n * 2], z = R.nx[n * 2 + 1], r = R.rad[n] - .6, y = R.ny[n] + .002;
    let allPaved = true, major = false;
    for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) { const e = R.adj[k], cd = R.ec[e]; if (cd >= 9) continue; if (!(cd === 8 || (cd >= 5 && inWalled(x, z)))) allPaved = false; if (cd <= 3) major = true; }
    let col = lin('#e9dccb'), ib = pb, uvs = 6;
    if (!allPaved) { let r0 = 0, g0 = 0, b0 = 0, nn = 0, ageMax = 0; for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) { const e2 = R.adj[k]; if (R.ec[e2] >= 8) continue; const L2 = roadLook(e2); r0 += L2.col[0]; g0 += L2.col[1]; b0 += L2.col[2]; nn++; ageMax = Math.max(ageMax, L2.age); } col = nn ? [r0 / nn, g0 / nn, b0 / nn] : ROADCOL[3]; ib = ageMax > .74 ? rb : rc; uvs = 18; }
    const ctr = ib.v(x, y, z, x / uvs, z / uvs, col), seg = 16, first = ib.n;
    for (let k = 0; k < seg; k++) { const a2 = k / seg * 6.283, px = x + Math.cos(a2) * r, pz = z + Math.sin(a2) * r; ib.v(px, y, pz, px / uvs, pz / uvs, col); }
    for (let k = 0; k < seg; k++) ib.tri(ctr, first + k, first + (k + 1) % seg);
    if (major && !allPaved) { // zebra crossings on the arms
      for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) {
        const e = R.adj[k], cd = R.ec[e]; if (cd > 4) continue;
        const P = edgePts(e); if (R.eb[e] === n) P.reverse(); if (P.length < 2) continue;
        let dx = P[1][0] - P[0][0], dz = P[1][1] - P[0][1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nx = dz, nz = -dx, w = R.ew[e];
        const d0 = R.rad[n] + .4, cx = x + dx * (d0 + 1.5), cz = z + dz * (d0 + 1.5);
        for (let s = -w / 2 + .9; s <= w / 2 - .9; s += 1.2) { const px = cx + nx * s, pz = cz + nz * s; const q0 = mk.v(px - dx * 1.5 + nx * .28, roadY(cd) + .013, pz - dz * 1.5 + nz * .28, 0, 0, lin('#ece7d6')), q1 = mk.v(px + dx * 1.5 + nx * .28, roadY(cd) + .013, pz + dz * 1.5 + nz * .28, 0, 0, lin('#ece7d6')), q2 = mk.v(px + dx * 1.5 - nx * .28, roadY(cd) + .013, pz + dz * 1.5 - nz * .28, 0, 0, lin('#ece7d6')), q3 = mk.v(px - dx * 1.5 - nx * .28, roadY(cd) + .013, pz - dz * 1.5 - nz * .28, 0, 0, lin('#ece7d6')); mk.tri(q0, q1, q2); mk.tri(q0, q2, q3); }
      }
    }
  }
  if (!rb.empty) add(rb.geometry(), MAT.road, false, true);
  if (!rc.empty) add(rc.geometry(), MAT.roadClean, false, true);
  if (!dirt.empty) add(dirt.geometry(), MAT.dirt, false, true);
  if (!pb.empty) add(pb.geometry(), MAT.pave, false, true);
  if (!X.patch.empty) add(X.patch.geometry(), MAT.roadPatch, false, true);
  if (!X.foot.empty) add(X.foot.geometry(), MAT.pave, false, true);
  if (!X.verge.empty) add(X.verge.geometry(), MAT.grass, false, true);
  if (!X.kerbS.empty) add(X.kerbS.geometry(), MAT.kerbStripe, false, true);
  if (!ch.vc && !X.kerbP.empty) add(X.kerbP.geometry(), MAT.vc, false, true);
  if (!X.hump.empty) add(X.hump.geometry(), MAT.roadClean, false, true);
  ch.trees = X.trees;
  if (!mk.empty) add(mk.geometry(), MAT.mark, false, true);
  if (!rail.empty) add(rail.geometry(), MAT.pave, false, true);
}
function sag(arr, x0, y0, z0, x1, y1, z1, d) { const n = 6; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; arr.push(lerp(x0, x1, t0), lerp(y0, y1, t0) - Math.sin(t0 * Math.PI) * d, lerp(z0, z1, t0), lerp(x0, x1, t1), lerp(y0, y1, t1) - Math.sin(t1 * Math.PI) * d, lerp(z0, z1, t1)); } }
function buildGroundAndLand() {
  // a grid of 160 m cells, not two giant triangles: depth across a huge triangle is too coarse, and the
  // ground then shows through roads and lawns a few centimetres above it when seen from far away
  const GW = XMAX - XMIN + 2400, GH = ZMAX - ZMIN + 2400, g = new THREE.PlaneGeometry(GW, GH, Math.ceil(GW / 160), Math.ceil(GH / 160)); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * GW / 26, uv.getY(i) * GH / 26);
  const gm = new THREE.Mesh(g, MAT.ground); gm.position.set((XMIN + XMAX) / 2, 0, (ZMIN + ZMAX) / 2); gm.receiveShadow = true; scene.add(gm);
  const ib = { 1: new IB(), 2: new IB(), 3: new IB(), 5: new IB() }, water = new IB();
  const col = { 1: lin('#ffffff'), 2: lin('#c9b48c'), 3: lin('#d8f0b0'), 5: lin('#efe4d4') };
  let o = 0, r = 0;
  for (let i = 0; i < LND.t.length; i++) {
    const t = LND.t[i], rings = [];
    for (let j = 0; j < LND.k[i]; j++) { const n = LND.rk[r++], ring = []; for (let k = 0; k < n; k++) ring.push(new THREE.Vector2(LND.xy[(o + k) * 2], LND.xy[(o + k) * 2 + 1])); o += n; rings.push(ring); }
    const target = t === 4 ? water : ib[t]; if (!target) continue;
    const tris = THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)), flat = rings.flat();
    const y = t === 4 ? .06 : t === 5 ? .06 : .05, base = target.n, uvs = t === 5 ? 6 : 9;
    for (const p of flat) target.v(p.x, y, p.y, p.x / uvs, p.y / uvs, col[t] || col[1]);
    for (const [a, b, c] of tris) target.tri(base + a, base + b, base + c);
    if (t === 4) { for (const ring of rings) { const P = ring.map(p => [p.x, p.y]); for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; if (!nearRoad((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) sAdd(a[0], a[1], b[0], b[1], .3); } } }
  }
  const mats = { 1: MAT.grass, 2: MAT.grass, 3: MAT.grass, 5: MAT.pave };
  for (const t of [1, 2, 3, 5]) if (!ib[t].empty) { const m = new THREE.Mesh(ib[t].geometry(), mats[t]); m.receiveShadow = true; scene.add(m); }
  if (!water.empty) { const m = new THREE.Mesh(water.geometry(), MAT.water); m.receiveShadow = true; scene.add(m); }
}
function nearRoad(x, z) { // is there a drivable road centre within its half-width + 2 m?
  const c = chunkOf(x, z), cx = c % GX, cz = Math.floor(c / GX);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const X = cx + dx, Z = cz + dz; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue;
    for (const e of inChunk(R.bin, Z * GX + X)) { if (R.ec[e] >= 9) continue; const o = R.eo[e]; if (Math.hypot(R.pts[o * 2] - x, R.pts[o * 2 + 1] - z) > R.len[e] + 30) continue; const d = distToEdge(e, x, z); if (d.d < R.ew[e] / 2 + 3) return true; }
  }
  return false;
}
function distToEdge(e, x, z) {
  let best = 1e9, bx = 0, bz = 0, bs = 0, acc = 0, seg = 0;
  for (let i = R.eo[e] + 1; i < R.eo[e + 1]; i++) {
    const ax = R.pts[i * 2 - 2], az = R.pts[i * 2 - 1], qx = R.pts[i * 2], qz = R.pts[i * 2 + 1], dx = qx - ax, dz = qz - az, l2 = dx * dx + dz * dz;
    const t = l2 > 1e-9 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0, px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; bx = px; bz = pz; bs = acc + Math.sqrt(l2) * t; seg = i; }
    acc += Math.sqrt(l2);
  }
  return { d: best, x: bx, z: bz, s: bs, seg };
}
function nearestEdge(x, z, maxCode = 8, rad = 1) {
  const c = chunkOf(x, z), cx = c % GX, cz = Math.floor(c / GX); let best = null;
  for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
    const X = cx + dx, Z = cz + dz; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue;
    for (const e of inChunk(R.bin, Z * GX + X)) { if (R.ec[e] > maxCode) continue; const d = distToEdge(e, x, z); if (!best || d.d < best.d) best = { ...d, e }; }
  }
  return best;
}

