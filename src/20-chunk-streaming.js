/* ================= chunk streaming ================= */
const chunks = new Map(); let buildQueue = [];
function chunkCenter(c) { const cx = c % GX, cz = Math.floor(c / GX); return [XMIN + (cx + .5) * CH, ZMIN + (cz + .5) * CH]; }
function buildChunk(c) { const it = chunkJob(c); let r; do { r = it.next(); } while (!r.done); return r.value; }
function* chunkJob(c) {
  const t0 = performance.now();
  const wb = new WB(4096), segs = [], extra = { marble: new Batch(), gold: new Batch(), ac: [] }; let kk = 0;
  const T0 = tileOfChunk(c), ready = !!T0 && T0.st === 2, T = ready ? T0 : EMPTY_TILE();
  for (const id of inChunk(T.B.bin, c)) { B = T.B; buildBuilding(id, wb, extra, segs); if (++kk % 40 === 0) yield; }
  wb.seed = 0; yield;
  const vcB = new Batch(), dress = { wall: vcB, glow: new Batch(), poles: vcB, wires: [], lawn: new IB(), drive: new IB(), trees: [], wb };
  if (ready) yield* chunkDressingJob(c, segs, dress);
  const [ccx, ccz] = chunkCenter(c);
  const ch = { id: c, meshes: [], segs: new Float32Array(segs), grid: null, t: performance.now() - t0, needB: !ready, nb: ready ? kk : -1 };
  const add = (geo, mat, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); ch.meshes.push(m); return m; };
  if (wb.n) add(wb.geometry(), MAT.world);
  if (!extra.marble.empty) add(extra.marble.geometry(), MAT.marble);
  if (!extra.gold.empty) add(extra.gold.geometry(), MAT.gold, false);
  ch.vc = vcB; yield* chunkRoadsJob(c, ch, add); ch.vc = null;
  if (!dress.lawn.empty) add(dress.lawn.geometry(), MAT.grass, false, true);
  if (!dress.drive.empty) add(dress.drive.geometry(), MAT.pave, false, true);
  if (dress.trees.length) ch.trees = (ch.trees || []).concat(dress.trees);
  if (!vcB.empty) add(vcB.geometry(), MAT.vc); // walls, gates, poles and plain kerbs in one mesh
  if (!dress.glow.empty) add(dress.glow.geometry(), MAT.glow, false, false);
  if (dress.wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dress.wires, 3)); const l = new THREE.LineSegments(g, MAT.wire); l.matrixAutoUpdate = false; scene.add(l); ch.meshes.push(l); }
  if (ch.trees && ch.trees.length) lifeDirty = true;
  ch.ac = new Float32Array(extra.ac); chunkProps(ch);
  // segment grid for collisions (16 m cells inside the chunk)
  // (the grid spans every wall of this chunk's buildings, also the parts that hang over into the next chunk)
  const G = 16, S2 = ch.segs; let x0 = ccx - CH / 2, z0 = ccz - CH / 2, x1 = x0 + CH, z1 = z0 + CH;
  for (let i = 0; i < S2.length; i += 2) { const x = S2[i], z = S2[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  x0 = Math.floor(x0 - 1); z0 = Math.floor(z0 - 1);
  const gnx = Math.ceil((x1 + 1 - x0) / G), gnz = Math.ceil((z1 + 1 - z0) / G), cells = Array.from({ length: gnx * gnz }, () => []);
  for (let i = 0; i < S2.length; i += 4) {
    const ax = Math.min(S2[i], S2[i + 2]), bx = Math.max(S2[i], S2[i + 2]), az = Math.min(S2[i + 1], S2[i + 3]), bz = Math.max(S2[i + 1], S2[i + 3]);
    for (let gx = clamp(Math.floor((ax - x0) / G), 0, gnx - 1); gx <= clamp(Math.floor((bx - x0) / G), 0, gnx - 1); gx++)
      for (let gz = clamp(Math.floor((az - z0) / G), 0, gnz - 1); gz <= clamp(Math.floor((bz - z0) / G), 0, gnz - 1); gz++) cells[gz * gnx + gx].push(i);
  }
  ch.grid = cells.map(a => Int32Array.from(a)); ch.x0 = x0; ch.z0 = z0; ch.gnx = gnx; ch.gnz = gnz;
  chunks.set(c, ch); ch.t = performance.now() - t0;
  return ch;
}
function disposeChunk(ch) { for (const m of ch.meshes) { scene.remove(m); m.geometry.dispose(); } if (ch.props) for (const im of ch.props) { scene.remove(im); im.dispose(); } chunks.delete(ch.id); }
function chunksAround(x, z, rad) { const out = []; const cx0 = Math.floor((x - rad - XMIN) / CH), cx1 = Math.floor((x + rad - XMIN) / CH), cz0 = Math.floor((z - rad - ZMIN) / CH), cz1 = Math.floor((z + rad - ZMIN) / CH);
  for (let cz = Math.max(0, cz0); cz <= Math.min(GZ - 1, cz1); cz++) for (let cx = Math.max(0, cx0); cx <= Math.min(GX - 1, cx1); cx++) { const [mx, mz] = [XMIN + (cx + .5) * CH, ZMIN + (cz + .5) * CH]; const d = Math.hypot(mx - x, mz - z); if (d < rad + CH * .71) out.push([cz * GX + cx, d]); }
  return out; }
const loadRadius = () => HIGH() ? 1200 : 850;
let wantList = [], job = null;
function planChunks(x, z) {
  wantList = chunksAround(x, z, loadRadius()).sort((a, b) => a[1] - b[1]).map(w => w[0]);
  requestTilesAround(x, z, loadRadius() + 500);
  for (const ch of [...chunks.values()]) if (ch.needB && tileReady(ch.id)) disposeChunk(ch);
  for (const ch of [...chunks.values()]) { const [mx, mz] = chunkCenter(ch.id); if (Math.hypot(mx - x, mz - z) > loadRadius() + 420) disposeChunk(ch); }
}
function pumpChunks(budget) {
  const t0 = performance.now();
  while (performance.now() - t0 < budget) {
    if (!job) { let c = wantList.find(c => !chunks.has(c) && tileReady(c)); if (c === undefined) c = wantList.find(c => !chunks.has(c) && tileStale(c)); if (c === undefined) return; job = { c, it: chunkJob(c) }; }
    if (job.it.next().done) job = null;
  }
}

