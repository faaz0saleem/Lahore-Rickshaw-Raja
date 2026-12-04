/* ================= restaurants: real places from the map, with tables, stools and people eating ================= */
// 2,700 real restaurants, cafes, fast-food places, juice bars and dhabas (Overture places, with their names on the
// signboards). Near the player each one sets out tables and plastic stools on the pavement in front, with people
// sitting and eating, fairy lights that come on at night, and smoke rising from the grill at the dhabas.
const EATS = { list: [], grid: new Map(), active: new Map(), t: 0, cols: [], ims: null, dirty: false };
const eatKey = (x, z) => Math.floor(x / 64) * 100003 + Math.floor(z / 64);
function initEats() {
  EATS.list = (MAP.eats || []).map(([x, z, name, kind], i) => ({ i, x, z, name, kind }));
  for (const e of EATS.list) { const k = eatKey(e.x, e.z); let a = EATS.grid.get(k); if (!a) EATS.grid.set(k, a = []); a.push(e); }
  const tb = new Batch(); box(tb, 0, .7, 0, .86, .04, .86, '#f3f3ef'); for (const [sx, sz] of [[-.36, -.36], [.36, -.36], [-.36, .36], [.36, .36]]) box(tb, sx, 0, sz, .05, .7, .05, '#e8e8e4');
  const st = new Batch(); cyl(st, 0, 0, 0, .17, .2, .44, 10, '#ffffff'); cyl(st, 0, .44, 0, .2, .2, .03, 10, '#ffffff');
  const pole = new THREE.CylinderGeometry(.03, .035, 2.8, 6); pole.translate(0, 1.4, 0);
  const bulbG = new THREE.SphereGeometry(.05, 6, 4), bc = new Float32Array(bulbG.attributes.position.count * 3).fill(1); bulbG.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const grill = new Batch(); box(grill, 0, 0, 0, .9, .8, .5, '#3a3633'); box(grill, 0, .8, 0, .95, .06, .55, '#1d1b1a'); cyl(grill, .7, 0, 0, .32, .26, .9, 12, '#b8a58a');
  const mk = (g, mat, cap, col) => { const im = new THREE.InstancedMesh(g, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; if (col) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); } scene.add(im); return im; };
  EATS.ims = { table: mk(tb.geometry(), MAT.vc, 500), stool: mk(st.geometry(), MAT.vc, 2000, true), pole: mk(pole, MAT.vc, 400), bulb: mk(bulbG, MAT.glow, 4000), grill: mk(grill.geometry(), MAT.vc, 120) };
  EATS.ims.bulb.castShadow = false;
}
// where its tables go: on the pavement between the road and the place, if there is room
function eatSpot(e) {
  if (e.spot !== undefined) return e.spot;
  const ne = nearestEdge(e.x, e.z, 7, 1); if (!ne || ne.d > 45) return (e.spot = null);
  const w = R.ew[ne.e], ex = e.x - ne.x, ez = e.z - ne.z, el = Math.hypot(ex, ez) || 1, nx = ex / el, nz = ez / el;
  edgeAt(ne.e, clamp(ne.s, 0, R.len[ne.e]), _pe); const tx = _pe.dx, tz = _pe.dz, L = roadLook(ne.e);
  const off = w / 2 + (L.kerb ? .35 : .25) + 1.15, cx = ne.x + nx * off, cz = ne.z + nz * off;
  if (insideBuilding(cx, cz) || wallDist(cx, cz, 1.3) < 1.1) return (e.spot = null);
  return (e.spot = { x: cx, z: cz, tx, tz, nx, nz });
}
const STOOLCOL = ['#c8302c', '#2f62b8', '#2c8a4a', '#f4f4f0', '#e2b21f', '#c8302c', '#c8302c'].map(h => new THREE.Color(h));
function setupEat(e) {
  const sp = eatSpot(e); if (!sp) return null;
  const nTab = e.kind === 2 || e.kind === 3 ? 1 + (hash(e.i, 1) < .5 ? 1 : 0) : 2 + (hash(e.i, 1) < .45 ? 1 : 0), set = { tables: [], stools: [], people: [], poles: [], bulbs: [], grill: null };
  for (let k = 0; k < nTab; k++) {
    const a = (k - (nTab - 1) / 2) * 2.1, tx = sp.x + sp.tx * a, tz = sp.z + sp.tz * a;
    if (insideBuilding(tx, tz) || wallDist(tx, tz, 1) < .8) continue;
    set.tables.push([tx, tz, Math.atan2(sp.tx, sp.tz)]);
    for (const [u, v] of [[-.68, 0], [.68, 0], [0, -.68], [0, .68]]) {
      if (hash(e.i, 10 + k * 5 + set.stools.length) < .2) continue; const sx = tx + sp.tx * u + sp.nx * v, sz = tz + sp.tz * u + sp.nz * v;
      set.stools.push([sx, sz, STOOLCOL[Math.floor(hash(e.i, 40 + set.stools.length) * STOOLCOL.length)]]);
      if (hash(e.i, 70 + set.stools.length) < .62) set.people.push([sx, sz, Math.atan2(tx - sx, tz - sz)]);
    }
  }
  if (!set.tables.length) return null;
  const t0 = set.tables[0], t1 = set.tables[set.tables.length - 1], ext = 1.6;
  if (e.kind !== 4 || hash(e.i, 5) < .5) { // fairy lights strung on two poles over the tables
    const p0 = [t0[0] - sp.tx * ext + sp.nx * .9, t0[1] - sp.tz * ext + sp.nz * .9], p1 = [t1[0] + sp.tx * ext + sp.nx * .9, t1[1] + sp.tz * ext + sp.nz * .9]; set.poles.push(p0, p1);
    const n = Math.max(6, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / .45)); for (let i = 0; i <= n; i++) { const f = i / n; set.bulbs.push([lerp(p0[0], p1[0], f), 2.7 - Math.sin(f * Math.PI) * .45, lerp(p0[1], p1[1], f)]); }
  }
  if (e.kind === 4 || /tikka|bbq|karahi|grill|kabab|kebab|sajji|tandoor/i.test(e.name)) set.grill = [t0[0] - sp.tx * 2.2, t0[1] - sp.tz * 2.2, Math.atan2(sp.tx, sp.tz)];
  for (const p of set.people) { const h = newHuman(hash(e.i, p[0] | 0) < .2 ? 2 : undefined); if (!h) break; h.mode = 'sit'; h.x = p[0]; h.z = p[1]; h.y = -.06; h.yaw = p[2]; h.vis = true; h.M = null; h.q = null; p.h = h; }
  if (set.grill) { const h = newHuman(0); if (h) { h.mode = 'idle'; h.x = set.grill[0] - Math.sin(set.grill[2]) * .8; h.z = set.grill[1] - Math.cos(set.grill[2]) * .8; h.y = 0; h.yaw = set.grill[2] + Math.PI / 2; h.vis = true; set.cook = h; } }
  return set;
}
function freeEat(set) { for (const p of set.people) if (p.h) freeHuman(p.h); if (set.cook) freeHuman(set.cook); }
function updateEats(dt) {
  if (!EATS.ims) return;
  EATS.t -= dt;
  if (EATS.t <= 0) {
    EATS.t = .6; const x = state === 'play' ? P.x : camera.position.x, z = state === 'play' ? P.z : camera.position.z, near = new Set();
    for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) { const a = EATS.grid.get(eatKey(x + gx * 64, z + gz * 64)); if (a) for (const e of a) if (Math.hypot(e.x - x, e.z - z) < 95) near.add(e); }
    for (const [e, set] of EATS.active) if (!near.has(e) && Math.hypot(e.x - x, e.z - z) > 125) { if (set) freeEat(set); EATS.active.delete(e); EATS.dirty = true; }
    for (const e of near) if (!EATS.active.has(e)) { const ch = chunks.get(chunkOf(e.x, e.z)); if (!ch || ch.needB) continue; EATS.active.set(e, setupEat(e)); EATS.dirty = true; }
    if (EATS.dirty) rebuildEats();
  }
  // grill smoke
  for (const set of EATS.active.values()) if (set && set.grill && Math.random() < dt * 7) emitFX(set.grill[0] + mr(-.3, .3), 1.0, set.grill[1] + mr(-.3, .3), mr(-.2, .2), mr(.4, .9), mr(-.2, .2), mr(2.5, 4), .35, mr(1.6, 2.6), .78, .76, .74, .32);
}
function rebuildEats() {
  EATS.dirty = false; const I = EATS.ims, n = { table: 0, stool: 0, pole: 0, bulb: 0, grill: 0 }; EATS.cols.length = 0;
  const put = (im, k, x, y, z, ry) => { if (n[k] >= im.instanceMatrix.count) return -1; _m4.compose(_p.set(x, y, z), _q.setFromAxisAngle(_s.set(0, 1, 0), ry || 0), _s.set(1, 1, 1)); im.setMatrixAt(n[k], _m4); return n[k]++; };
  for (const set of EATS.active.values()) {
    if (!set) continue;
    for (const [x, z, ry] of set.tables) { put(I.table, 'table', x, 0, z, ry); EATS.cols.push(x, z, .55); }
    for (const [x, z, c] of set.stools) { const i = put(I.stool, 'stool', x, 0, z, 0); if (i >= 0) I.stool.setColorAt(i, c); }
    for (const [x, z] of set.poles) { put(I.pole, 'pole', x, 0, z, 0); EATS.cols.push(x, z, .1); }
    for (const [x, y, z] of set.bulbs) put(I.bulb, 'bulb', x, y, z, 0);
    if (set.grill) { put(I.grill, 'grill', set.grill[0], 0, set.grill[1], set.grill[2]); EATS.cols.push(set.grill[0], set.grill[1], .6); }
  }
  for (const k in n) { I[k].count = n[k]; I[k].instanceMatrix.needsUpdate = true; if (I[k].instanceColor) I[k].instanceColor.needsUpdate = true; }
}
// the downloaded plastic stool replaces the stand-in once it has loaded
function eatsUseStoolModel() { if (!EATS.ims || !GLB.stool) return; const p = GLB.stool.parts[0]; p.mat.color.set(0xffffff); EATS.ims.stool.geometry = p.geo; EATS.ims.stool.material = p.mat; }
