/* ================= pedestrians, trees, lamps, sky life ================= */
const peds = [];
// how far from the road centre a pedestrian can walk on each side before a building, sampled every 3 m along
// the road (-1 = a building stands on the road there). Only cached once the buildings around it are loaded.
const freeCache = new Map(), freeWait = new Map(), FREE_STEP = 3;
function edgeFree(e, side) {
  const key = e * 2 + (side > 0 ? 1 : 0); let f = freeCache.get(key); if (f) return f;
  const now = performance.now(), wait = freeWait.get(e); if (wait && now < wait) return null;
  const L = R.len[e], n = Math.floor(L / FREE_STEP) + 1, w = R.ew[e], maxD = w / 2 + 3.2, st = {}; f = new Float32Array(n);
  for (let k = 0; k < n; k += 4) { edgeAt(e, Math.min(L, k * FREE_STEP), st); const ch = chunks.get(chunkOf(st.x, st.z)); if (!ch || ch.needB || !ch.grid) { freeWait.set(e, now + 1500); return null; } }
  edgeAt(e, L, st); { const ch = chunks.get(chunkOf(st.x, st.z)); if (!ch || ch.needB || !ch.grid) { freeWait.set(e, now + 1500); return null; } }
  freeWait.delete(e);
  for (let k = 0; k < n; k++) {
    edgeAt(e, Math.min(L, k * FREE_STEP), st);
    if (insideBuilding(st.x, st.z)) { f[k] = -1; continue; }
    const nx = st.dz * side, nz = -st.dx * side, t = rayWalls(st.x, st.z, st.x + nx * maxD, st.z + nz * maxD, .38); f[k] = t * maxD < .45 ? -1 : t * maxD;
  }
  if (freeCache.size > 30000) freeCache.clear(); freeCache.set(key, f); return f;
}
// free distance at a point along the road (the tightest of the nearby samples); undefined if not known yet
function freeAt(e, side, s) {
  const f = edgeFree(e, side); if (!f) return undefined; const k = Math.round(s / FREE_STEP); let m = 1e9;
  for (let j = Math.max(0, k - 1); j <= Math.min(f.length - 1, k + 1); j++) { if (f[j] < 0) return -1; m = Math.min(m, f[j]); } return m;
}
function makePeds(n) { buildHumans(); for (let i = 0; i < n; i++) peds.push({ e: -1, h: null }); }
function resetPeds() { for (const p of peds) { p.e = -1; if (p.h) p.h.vis = false; } }
function placePed(p) {
  const cands = chunksAround(P.x, P.z, 170);
  for (let t = 0; t < 10; t++) {
    const [c] = mpick(cands), n = R.bin.start[c + 1] - R.bin.start[c]; if (!n) continue;
    { const chk = chunks.get(c); if (chk && chk.nb >= 0 && Math.random() > clamp(chk.nb / 160, .04, 1)) continue; }
    const e = R.bin.ids[R.bin.start[c] + Math.floor(Math.random() * n)]; if (R.ec[e] === 10 || R.ec[e] <= 1 || R.len[e] < 8) continue;
    p.e = e; p.s = Math.random() * R.len[e]; p.dir = Math.random() < .5 ? 1 : -1; p.side = Math.random() < .5 ? 1 : -1; p.spd = mr(1.05, 1.55); p.ox = 0; p.oz = 0; p.sayT = 0; p.fear = 0; p.yaw = null;
    const w = R.ew[p.e], fa = freeAt(e, p.side, p.s); if (fa !== undefined && fa < 0) continue; p.off0 = w <= 7.5 ? w / 2 - .5 : w / 2 + 1.3; p.off = fa === undefined ? p.off0 : Math.min(p.off0, fa);
    edgeAt(p.e, p.s, _pe); const px = _pe.x + _pe.dz * p.off * p.side, pz = _pe.z - _pe.dx * p.off * p.side;
    if (Math.hypot(px - P.x, pz - P.z) < 24 && state === 'play') continue;
    const r = Math.random(); p.beh = r < .16 ? 'idle' : r < .24 ? 'talk' : 'walk'; p.bt = mr(6, 20);
    if (!p.h || p.h.dead_) p.h = newHuman(zoneAt(px, pz) === 2 && Math.random() < .45 ? (Math.random() < .5 ? 1 : 2) : undefined); if (!p.h) { p.e = -1; return false; }
    p.h.vis = true; p.h.M = null; p.h.q = null; p.h.y = 0; return true;
  }
  p.e = -1; return false;
}
function edgeAt(e, s, out) {
  let acc = 0; for (let i = R.eo[e] + 1; i < R.eo[e + 1]; i++) { const ax = R.pts[i * 2 - 2], az = R.pts[i * 2 - 1], bx = R.pts[i * 2], bz = R.pts[i * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (acc + L >= s || i === R.eo[e + 1] - 1) { const f = L ? clamp((s - acc) / L, 0, 1) : 0; out.x = lerp(ax, bx, f); out.z = lerp(az, bz, f); out.dx = L ? (bx - ax) / L : 1; out.dz = L ? (bz - az) / L : 0; return out; } acc += L; }
  out.x = R.pts[R.eo[e] * 2]; out.z = R.pts[R.eo[e] * 2 + 1]; out.dx = 1; out.dz = 0; return out;
}
const _pe = {};
// how built-up it is around a point: buildings per 256 m chunk, from the chunks already built
const DENS = { t: 0, traffic: 1, peds: 1, avg: 0 };
function densityAround(x, z, rad = 330) { let s = 0, n = 0; for (const [c] of chunksAround(x, z, rad)) { const ch = chunks.get(c); if (ch && ch.nb >= 0) { s += ch.nb; n++; } } return n ? s / n : -1; }
function updateDensity(dt) {
  DENS.t -= dt; if (DENS.t > 0) return; DENS.t = 1.5; const a = densityAround(P.x, P.z); if (a < 0) { DENS.t = .3; return; } DENS.avg = a;
  const night = curEnv ? curEnv.night : 0;
  DENS.traffic = clamp(a / 190, .1, 1.25) * (1 - night * .35); DENS.peds = clamp(a / 230, .06, 1.3) * (1 - night * .45);
}
function updatePeds(dt) {
  const pv = Math.hypot(P.vx || 0, P.vz || 0), active = Math.round(peds.length * Math.min(1, DENS.peds));
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (p.dead) continue;
    if (i >= active && !p.fear) { if (p.e >= 0 && p.h && Math.hypot(p.x - P.x, p.z - P.z) > 60) { p.e = -1; p.h.vis = false; } if (p.e < 0) continue; }
    if (p.e < 0 || Math.hypot(p.x - P.x, p.z - P.z) > 200) { if (!placePed(p)) continue; }
    const h = p.h; if (!h) continue;
    p.bt -= dt; if (p.bt <= 0) { p.bt = mr(6, 22); const r = Math.random(); if (p.beh === 'walk' && r < .25) p.beh = 'idle'; else if (p.beh !== 'walk' && r < .75) p.beh = 'walk'; }
    // fear: a fast vehicle heading at us
    if (state === 'play' && pv > 5) { const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz); if (d < 14 && (dx * P.vx + dz * P.vz) / (d * pv) > .55) { p.fear = 1.6; p.fx = dx / d; p.fz = dz / d; } }
    let spd = p.beh === 'walk' ? p.spd : 0, mode = p.beh === 'walk' ? 'walk' : p.beh;
    if (p.fear > 0) { p.fear -= dt; spd = 4.2; mode = 'run'; const sx = p.fz, sz = -p.fx, side = (sx * (P.vz) - sz * P.vx) > 0 ? 1 : -1; p.ox += sx * side * 4.2 * dt; p.oz += sz * side * 4.2 * dt; }
    p.s += spd * p.dir * dt * (p.fear > 0 ? .3 : 1); if (p.s < 0 || p.s > R.len[p.e]) { p.dir *= -1; p.s = clamp(p.s, 0, R.len[p.e]); }
    const fa = freeAt(p.e, p.side, p.s + p.dir * 1.5);
    if (fa !== undefined) { if (fa < 0) { p.dir *= -1; if (freeAt(p.e, p.side, p.s) < 0) { p.e = -1; h.vis = false; continue; } } else p.off = lerp(p.off, Math.min(p.off0 || p.off, fa), Math.min(1, dt * 4)); }
    edgeAt(p.e, p.s, _pe);
    const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
    if (d < 2.4 && state === 'play') { const push = (2.4 - d) * 1.2; p.ox += dx / (d || 1) * push; p.oz += dz / (d || 1) * push; if (Math.abs(P.speed) > 3 && p.sayT <= 0) { p.sayT = 6; if (Math.random() < .5) say('Pedestrian', ...mpick(PED_LINES)); } }
    p.sayT -= dt; p.ox *= Math.exp(-dt * .35); p.oz *= Math.exp(-dt * .35);
    let x = _pe.x + _pe.dz * p.off * p.side + p.ox, z = _pe.z - _pe.dx * p.off * p.side + p.oz;
    if (p.ox || p.oz) { const o2 = { x, z }; collide(o2, .3); x = o2.x; z = o2.z; }
    const mvx = x - (p.x ?? x), mvz = z - (p.z ?? z); p.x = x; p.z = z;
    let tyaw = mode === 'walk' || mode === 'run' ? (Math.hypot(mvx, mvz) > 1e-4 ? Math.atan2(mvx, mvz) : Math.atan2(_pe.dx * p.dir, _pe.dz * p.dir)) : Math.atan2(-_pe.dz * p.side, _pe.dx * p.side);
    if (p.yaw === null) p.yaw = tyaw; let dy = ((tyaw - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.yaw += dy * Math.min(1, dt * (mode === 'run' ? 10 : 5));
    h.x = x; h.z = z; h.y = 0; h.yaw = p.yaw; h.mode = mode;
    const v = mode === 'run' ? 4.2 : spd; h.ph += v * dt * Math.PI * 2 / (mode === 'run' ? 2.6 : 1.45 * h.scale); h.stride = v;
    if (state === 'play' && d < 25 && mode !== 'run') { const want = Math.atan2(P.x - x, P.z - z) - p.yaw; const w2 = ((want + Math.PI * 3) % (Math.PI * 2)) - Math.PI; h.look = Math.abs(w2) < 1.6 ? w2 * .6 : 0; } else h.look = 0;
  }
}
let treeTrunks, treeCans, palmTrunks, palmTops, lampPoles, lampHeads, pools; let lastLife = { x: 1e9, z: 1e9 }, lifeDirty = false, lifeAt = -9;
const nearCols = [];
function buildLifePools() {
  const trunkG = new THREE.CylinderGeometry(.16, .26, 4.4, 6); trunkG.translate(0, 2.2, 0);
  const bG = new THREE.CylinderGeometry(.07, .12, 2.4, 5); bG.translate(0, 1.2, 0);
  const trunk = new THREE.BufferGeometry().copy(trunkG);
  // leaf-card canopy
  const pos = [], nor = [], uv = [], cy = 5.6;
  for (let k = 0; k < 30; k++) {
    const a = rnd() * 6.283, el = (rnd() - .35) * 1.4, d = Math.sqrt(rnd()) * 2.2;
    const c = [Math.cos(a) * d * 1.1, cy + el * 1.4, Math.sin(a) * d * 1.1], s = rr(1.4, 2.3);
    const ang = rnd() * 6.283, tilt = rr(-.9, .9), ux = Math.cos(ang), uz = Math.sin(ang), vy = Math.cos(tilt), vh = Math.sin(tilt);
    const U = [ux * s, 0, uz * s], V = [-uz * vh * s, vy * s, ux * vh * s];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ids = [0, 1, 2, 0, 2, 3];
    for (const id of ids) { const [p, q] = corners[id]; const x = c[0] + U[0] * p / 2 + V[0] * q / 2, y = c[1] + U[1] * p / 2 + V[1] * q / 2, z = c[2] + U[2] * p / 2 + V[2] * q / 2; pos.push(x, y, z); const nx = x, ny = (y - cy) * .8 + .5, nz = z, nl = Math.hypot(nx, ny, nz) || 1; nor.push(nx / nl, ny / nl, nz / nl); uv.push((p + 1) / 2, (q + 1) / 2); }
  }
  const can = new THREE.BufferGeometry(); can.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); can.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); can.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const MAXT = HIGH() ? 3200 : 1500;
  treeTrunks = new THREE.InstancedMesh(trunk, MAT.trunk, MAXT); treeCans = new THREE.InstancedMesh(can, MAT.leaf, MAXT);
  treeCans.customDepthMaterial = MAT.leafDepth;
  // palms
  const pb = new Batch(); for (let k = 0; k < 4; k++) cyl(pb, Math.sin(k * .5) * .25, k * 2.6, 0, .16, .2, 2.7, 6, '#6e5a46');
  const pt = new Batch(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; for (let j = 0; j < 3; j++) { const r0 = j * 1.1, r1 = (j + 1) * 1.1, y0 = -j * j * .28, y1 = -(j + 1) * (j + 1) * .28, w = .55 - j * .12; const ca = Math.cos(a), sa = Math.sin(a), px = -sa * w, pz = ca * w; pt.quad([ca * r0 - px, y0, sa * r0 - pz], [ca * r0 + px, y0, sa * r0 + pz], [ca * r1 + px * .7, y1, sa * r1 + pz * .7], [ca * r1 - px * .7, y1, sa * r1 - pz * .7], [0, 0, 1, 0, 1, 1, 0, 1], j % 2 ? '#3f6b2a' : '#4f7d32'); } }
  const palmTopG = pt.geometry(); palmTopG.translate(0, 10.6, 0);
  palmTrunks = new THREE.InstancedMesh(pb.geometry(), MAT.vc, 500); palmTops = new THREE.InstancedMesh(palmTopG, MAT.marbleDSVC || (MAT.marbleDSVC = std({ vertexColors: true, roughness: .8, side: THREE.DoubleSide })), 500);
  // street lamps
  const lp = new Batch(); cyl(lp, 0, 0, 0, .08, .13, 7.6, 6, '#4b4f55'); box(lp, 0, 7.4, -.95, .12, .12, 2, '#4b4f55'); box(lp, 0, 7.2, -1.9, .55, .22, .55, '#33363a');
  const lh = new Batch(); box(lh, 0, 7.12, -1.9, .42, .08, .42, '#ffe2b0');
  lampPoles = new THREE.InstancedMesh(lp.geometry(), MAT.vc, 1400); lampHeads = new THREE.InstancedMesh(lh.geometry(), MAT.glow, 1400);
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); pools = new THREE.InstancedMesh(pg, MAT.pool, 1500);
  for (const m of [treeTrunks, treeCans, palmTrunks, palmTops, lampPoles, lampHeads, pools]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  for (const m of [treeTrunks, treeCans, palmTrunks, palmTops, lampPoles]) { m.castShadow = true; m.receiveShadow = true; }
}
const greens = ['#5f8a3c', '#6a9440', '#557f38', '#78a046', '#4d7a36', '#86a84e'].map(h => new THREE.Color(h));
function refreshLife(x, z) {
  lastLife = { x, z }; lifeDirty = false; lifeAt = performance.now(); lampXZ.length = 0;
  const RT = HIGH() ? 720 : 460; let nt = 0, np = 0, nl = 0, npool = 0; nearCols.length = 0; const gtn = [0, 0];
  for (const [c] of chunksAround(x, z, RT)) {
    const TL = tileOfChunk(c); if (!TL || TL.st !== 2) continue; const TRE = TL.TRE, LMP = TL.LMP, ts = TRE.seed || 0;
    for (const i of inChunk(TRE.bin, c)) {
      const tx = TRE.xy[i * 2], tz = TRE.xy[i * 2 + 1], d = Math.hypot(tx - x, tz - z); if (d > RT || inStation(tx, tz)) continue;
      const h1 = hash(i + ts, 7), s = .75 + hash(i + ts, 8) * .65, palm = TRE.k[i] !== 4 && h1 < .09 && !inWalled(tx, tz);
      _m4.compose(_p.set(tx, 0, tz), _q.setFromAxisAngle(_s.set(0, 1, 0), hash(i + ts, 9) * 6.28), _s.set(s, s * (.9 + hash(i + ts, 10) * .3), s));
      if (palm) { if (np < 500) { palmTrunks.setMatrixAt(np, _m4); palmTops.setMatrixAt(np, _m4); np++; } }
      else if (GTREE.on && d < (HIGH() ? 170 : 110)) { const k = hash(i + ts, 12) < .5 ? 0 : 1, im = GTREE.ims[k]; if (gtn[k] < im.instanceMatrix.count) { im.setMatrixAt(gtn[k], _m4); im.setColorAt(gtn[k], greensGLB[Math.floor(hash(i + ts, 11) * greensGLB.length)]); gtn[k]++; } }
      else if (nt < treeTrunks.instanceMatrix.count) { treeTrunks.setMatrixAt(nt, _m4); treeCans.setMatrixAt(nt, _m4); treeCans.setColorAt(nt, greens[Math.floor(hash(i + ts, 11) * greens.length)]); nt++; }
      if (d < 140) nearCols.push(tx, tz, .3 * s);
    }
    for (const i of inChunk(LMP.bin, c)) {
      const lx = LMP.xy[i * 2], lz = LMP.xy[i * 2 + 1], d = Math.hypot(lx - x, lz - z); if (d > RT * .9 || nl >= 1400 || inStation(lx, lz)) continue;
      if (isNaN(LMP.ang[i])) { const ne = nearestEdge(lx, lz, 7, 0); LMP.ang[i] = ne ? Math.atan2(ne.x - lx, ne.z - lz) + Math.PI : 0; }
      const a = LMP.ang[i]; _m4.compose(_p.set(lx, 0, lz), _q.setFromAxisAngle(_s.set(0, 1, 0), a), _s.set(1, 1, 1));
      lampPoles.setMatrixAt(nl, _m4); lampHeads.setMatrixAt(nl, _m4);
      const hx = lx - Math.sin(a) * 1.9, hz = lz - Math.cos(a) * 1.9; _m4.compose(_p.set(hx, .14, hz), _q.identity(), _s.set(14, 1, 14)); pools.setMatrixAt(npool++, _m4); nl++; lampXZ.push(hx, hz);
      if (d < 140) nearCols.push(lx, lz, .2);
    }
    const chk = chunks.get(c); // trees planted on medians
    if (chk && chk.trees) for (let i = 0; i < chk.trees.length; i += 3) {
      const tx = chk.trees[i], tz = chk.trees[i + 1], d = Math.hypot(tx - x, tz - z); if (d > RT) continue; const palm = chk.trees[i + 2] === 1, shrub = chk.trees[i + 2] === 2, s = shrub ? .28 + hash(i + c, 8) * .2 : .8 + hash(i + c, 8) * .5;
      _m4.compose(_p.set(tx, .17, tz), _q.setFromAxisAngle(_s.set(0, 1, 0), hash(i + c, 9) * 6.28), _s.set(s, s * (.9 + hash(i + c, 10) * .3), s));
      if (palm) { if (np < 500) { palmTrunks.setMatrixAt(np, _m4); palmTops.setMatrixAt(np, _m4); np++; } }
      else if (GTREE.on && d < (HIGH() ? 170 : 110)) { const k = hash(i + c, 12) < .5 ? 0 : 1, im = GTREE.ims[k]; if (gtn[k] < im.instanceMatrix.count) { im.setMatrixAt(gtn[k], _m4); im.setColorAt(gtn[k], greensGLB[Math.floor(hash(i + c, 11) * greensGLB.length)]); gtn[k]++; } }
      else if (nt < treeTrunks.instanceMatrix.count) { treeTrunks.setMatrixAt(nt, _m4); treeCans.setMatrixAt(nt, _m4); treeCans.setColorAt(nt, greens[Math.floor(hash(i + c, 11) * greens.length)]); nt++; }
      if (d < 140 && !shrub) nearCols.push(tx, tz, .3 * s);
    }
  }
  for (const s of STN.list) if (npool < 1490 && Math.hypot(s.x - x, s.z - z) < RT) { const [cx, cz] = stnLocal(s, 0, 9.5); _m4.compose(_p.set(cx, .14, cz), _q.setFromAxisAngle(_s.set(0, 1, 0), s.a), _s.set(26, 1, 15)); pools.setMatrixAt(npool++, _m4); }
  if (fieldPool && Math.hypot(fieldPool.x - x, fieldPool.z - z) < 1500) { _m4.compose(_p.set(fieldPool.x, .14, fieldPool.z), _q.identity(), _s.set(260, 1, 220)); pools.setMatrixAt(npool++, _m4); }
  treeTrunks.count = treeCans.count = nt; palmTrunks.count = palmTops.count = np; treeTrunks.visible = treeCans.visible = nt > 0;
  for (let k = 0; k < 2; k++) { const im = GTREE.ims[k]; if (!im) continue; im.count = GTREE.on ? gtn[k] : 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } lampPoles.count = lampHeads.count = nl; pools.count = npool;
  for (const m of [treeTrunks, treeCans, palmTrunks, palmTops, lampPoles, lampHeads, pools]) m.instanceMatrix.needsUpdate = true;
  if (treeCans.instanceColor) treeCans.instanceColor.needsUpdate = true;
}
let fieldPool = null;
let kites, kiteLines, birds; const kiteData = [], birdData = [];
function buildSkyLife() {
  const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute([0, .9, 0, -.65, 0, 0, 0, -.9, 0, 0, .9, 0, 0, -.9, 0, .65, 0, 0], 3)); kg.computeVertexNormals();
  kites = new THREE.InstancedMesh(kg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff }), 24);
  const kc = ['#ffd43b', '#e2366f', '#22a06b', '#3b82d6', '#ff7a1a', '#ffffff', '#8e3fa0'];
  for (let i = 0; i < 24; i++) { kiteData.push({ ox: rr(-500, 500), oz: rr(-500, 500), ay: rr(10, 22), y: rr(55, 110), ph: rr(0, 6), s: rr(1.4, 2.2), lx: rr(-60, 60), lz: rr(-60, 60) }); kites.setColorAt(i, new THREE.Color(pick(kc))); }
  kites.frustumCulled = false; scene.add(kites);
  kiteLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf2e6d0, transparent: true, opacity: .16 }));
  kiteLines.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 6), 3)); kiteLines.frustumCulled = false; scene.add(kiteLines);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .3, -1, .15, -.1, 0, 0, -.25, 0, 0, .3, 0, 0, -.25, 1, .15, -.1], 3)); bg.computeVertexNormals();
  birds = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x2a2220, side: THREE.DoubleSide }), 40);
  for (let i = 0; i < 40; i++) birdData.push({ cx: rr(-400, 400), cz: rr(-400, 400), r: rr(15, 45), y: rr(35, 90), w: rr(.25, .5) * (chance(.5) ? 1 : -1), ph: rr(0, 6), s: rr(.7, 1.1) });
  birds.frustumCulled = false; scene.add(birds);
}
let skyAnchor = { x: 0, z: 0 };
function updateSkyLife(t) {
  const ax = skyAnchor.x, az = skyAnchor.z, arr = kiteLines.geometry.attributes.position.array;
  kiteData.forEach((k, i) => {
    const bx = ax + k.ox, bz = az + k.oz, x = bx + Math.sin(t * .4 + k.ph) * 3, y = k.y + Math.sin(t * .9 + k.ph) * 2, z = bz + Math.cos(t * .35 + k.ph) * 3;
    _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(Math.sin(t + k.ph) * .25, Math.atan2(bx + k.lx - x, bz + k.lz - z), Math.sin(t * 1.3 + k.ph) * .4, 'YXZ')), _s.set(k.s, k.s, k.s));
    kites.setMatrixAt(i, _m4); arr.set([x, y - .9 * k.s, z, bx + k.lx, k.ay, bz + k.lz], i * 6);
  });
  kites.instanceMatrix.needsUpdate = true; kiteLines.geometry.attributes.position.needsUpdate = true;
  birdData.forEach((b, i) => {
    const a = t * b.w + b.ph, x = ax + b.cx + Math.cos(a) * b.r, z = az + b.cz + Math.sin(a) * b.r, flap = .6 + Math.sin(t * 6 + b.ph) * .5;
    _m4.compose(_p.set(x, b.y, z), _q.setFromEuler(_e.set(0, Math.atan2(-Math.sin(a) * Math.sign(b.w), Math.cos(a) * Math.sign(b.w)), Math.sign(b.w) * .3, 'YXZ')), _s.set(b.s, b.s * flap, b.s));
    birds.setMatrixAt(i, _m4);
  });
  birds.instanceMatrix.needsUpdate = true;
  for (const f of flags) { const pa = f.m.geometry.attributes.position, b = f.base; for (let i = 0; i < pa.count; i++) { const x = b[i * 3] + 3.75, y = b[i * 3 + 1]; pa.setZ(i, Math.sin(x * 1.0 - t * 5 + y * .3) * .4 * (x / 7.5)); } pa.needsUpdate = true; f.m.geometry.computeVertexNormals(); }
}

