/* ================= map data ================= */
// The city ships as one core file (roads, land, neighbourhoods, spawn points) plus 2 km tiles of buildings,
// trees, lamps and shop signs that stream in as you move. B / TRE / LMP / SGN point at one tile at a time.
let MAP = null;
const R = {}, LND = {};
let B = {}, TRE = {}, LMP = {}, SGN = {};
let GX = 0, GZ = 0, NCH = 0, XMIN = 0, ZMIN = 0, XMAX = 0, ZMAX = 0, TSZ = 2048, TPC = 8;
const CH = 256;
function dec(s, T) { if (!s) return new T(0); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }
const chunkOf = (x, z) => clamp(Math.floor((z - ZMIN) / CH), 0, GZ - 1) * GX + clamp(Math.floor((x - XMIN) / CH), 0, GX - 1);
function binItems(count, gx, gz) {
  const cnt = new Uint32Array(NCH + 1), cid = new Uint32Array(count);
  for (let i = 0; i < count; i++) { const c = chunkOf(gx(i), gz(i)); cid[i] = c; cnt[c + 1]++; }
  for (let c = 0; c < NCH; c++) cnt[c + 1] += cnt[c];
  const pos = cnt.slice(0, NCH), ids = new Uint32Array(count);
  for (let i = 0; i < count; i++) ids[pos[cid[i]]++] = i;
  return { start: cnt, ids };
}
// tile-local bins: 8x8 chunks
function binTile(count, gx, gz, tx, tz) {
  const N = TPC * TPC, cnt = new Uint32Array(N + 1), cid = new Uint16Array(count), cx0 = tx * TPC, cz0 = tz * TPC;
  for (let i = 0; i < count; i++) { const c = chunkOf(gx(i), gz(i)), lx = clamp(c % GX - cx0, 0, TPC - 1), lz = clamp(Math.floor(c / GX) - cz0, 0, TPC - 1), l = lz * TPC + lx; cid[i] = l; cnt[l + 1]++; }
  for (let c = 0; c < N; c++) cnt[c + 1] += cnt[c];
  const pos = cnt.slice(0, N), ids = new Uint32Array(count);
  for (let i = 0; i < count; i++) ids[pos[cid[i]]++] = i;
  return { start: cnt, ids, cx0, cz0 };
}
function* inChunk(bin, c) {
  if (!bin) return;
  if (bin.cx0 !== undefined) { const lx = c % GX - bin.cx0, lz = Math.floor(c / GX) - bin.cz0; if (lx < 0 || lz < 0 || lx >= TPC || lz >= TPC) return; c = lz * TPC + lx; }
  for (let k = bin.start[c]; k < bin.start[c + 1]; k++) yield bin.ids[k];
}
function pointInPoly(x, z, poly) { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; }
let WALLED = [], AREAS = [], AREA_PTS = [], ZONES = [], SPAWNS = [], TILE_SET = new Set();
function setupMap(M) {
  MAP = M; const QC = M.qc; [XMIN, ZMIN, XMAX, ZMAX] = M.bounds; GX = Math.ceil((XMAX - XMIN) / CH); GZ = Math.ceil((ZMAX - ZMIN) / CH); NCH = GX * GZ;
  TSZ = M.ts || 2048; TPC = TSZ / CH; TILE_SET = new Set(M.tiles || []);
  WALLED = M.walled;
  const nq = dec(M.nodes, Int32Array); R.nn = nq.length / 2; R.nx = Float32Array.from(nq, v => v * QC);
  R.ea = dec(M.e_a, Uint32Array); R.eb = dec(M.e_b, Uint32Array); R.ec = dec(M.e_c, Uint8Array); R.ef = dec(M.e_f, Uint8Array); R.en = dec(M.e_n, Uint16Array);
  R.ew = Float32Array.from(dec(M.e_w, Uint8Array), v => v / 4); R.ek = dec(M.e_k, Uint16Array);
  R.ne = R.ea.length; R.eo = new Uint32Array(R.ne + 1); for (let e = 0; e < R.ne; e++) R.eo[e + 1] = R.eo[e] + R.ek[e];
  const dd = dec(M.e_d, Int16Array); R.pts = new Float32Array(dd.length);
  for (let e = 0; e < R.ne; e++) { let ax = nq[R.ea[e] * 2], az = nq[R.ea[e] * 2 + 1]; for (let i = R.eo[e]; i < R.eo[e + 1]; i++) { ax += dd[i * 2]; az += dd[i * 2 + 1]; R.pts[i * 2] = ax * QC; R.pts[i * 2 + 1] = az * QC; } }
  R.len = new Float32Array(R.ne);
  for (let e = 0; e < R.ne; e++) { let L = 0; for (let i = R.eo[e] + 1; i < R.eo[e + 1]; i++) L += Math.hypot(R.pts[i * 2] - R.pts[i * 2 - 2], R.pts[i * 2 + 1] - R.pts[i * 2 - 1]); R.len[e] = L; }
  R.names = M.road_names;
  const deg = new Uint32Array(R.nn + 1); for (let e = 0; e < R.ne; e++) { deg[R.ea[e] + 1]++; deg[R.eb[e] + 1]++; }
  for (let i = 0; i < R.nn; i++) deg[i + 1] += deg[i];
  R.adjS = deg; R.adj = new Uint32Array(R.ne * 2); const fill = deg.slice(0, R.nn);
  for (let e = 0; e < R.ne; e++) { R.adj[fill[R.ea[e]]++] = e; R.adj[fill[R.eb[e]]++] = e; }
  R.rad = new Float32Array(R.nn); R.ny = new Float32Array(R.nn);
  for (let n = 0; n < R.nn; n++) {
    let mw = 0, cnt = 0, y = 0;
    for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) { const e = R.adj[k], c = R.ec[e]; if (c >= 9) continue; cnt++; mw = Math.max(mw, R.ew[e]); y = Math.max(y, roadY(c)); }
    R.rad[n] = cnt >= 3 ? clamp(mw / 2 + 1.2, 3, 14) : cnt === 2 ? 0.6 : 0; R.ny[n] = y;
  }
  const mid = e => { const o = R.eo[e], k = R.ek[e], i = o + (k >> 1); return i; };
  R.bin = binItems(R.ne, e => R.pts[mid(e) * 2], e => R.pts[mid(e) * 2 + 1]);
  R.nbin = binItems(R.nn, n => R.nx[n * 2], n => R.nx[n * 2 + 1]);
  LND.t = dec(M.l_t, Uint8Array); LND.k = dec(M.l_k, Uint8Array); LND.rk = dec(M.l_rk, Uint32Array); LND.xy = Float32Array.from(dec(M.l_xy, Int32Array), v => v * QC);
  AREAS = (M.areas || []).map(a => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, cx = 0, cz = 0; for (const [x, z] of a.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); cx += x; cz += z; } return { ...a, x0, z0, x1, z1, cx: cx / a.p.length, cz: cz / a.p.length }; });
  AREA_PTS = M.area_pts || [];
  ZONES = (M.zones || []).map(zn => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of zn.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { ...zn, x0, z0, x1, z1 }; });
  SPAWNS = M.spawns || [];
}
function roadY(c) { return [0, .115, .11, .105, .1, .095, .09, .085, .085, .075, .09][c] || .09; }
// 0 = old city (carts, tangas, old cars), 1 = ordinary, 2 = posh (DHA, Gulberg, Cantt, Model Town)
function zoneAt(x, z) {
  let z2 = 1;
  for (const zn of ZONES) { if (x < zn.x0 || x > zn.x1 || z < zn.z0 || z > zn.z1) continue; if (pointInPoly(x, z, zn.p)) { if (zn.z === 0) return 0; z2 = 2; } }
  return z2;
}

/* ---- tiles ---- */
const TILES = new Map(); let tilesLoading = 0;
const tileKeyOfChunk = c => Math.floor((c % GX) / TPC) + '_' + Math.floor(Math.floor(c / GX) / TPC);
const tileOfChunk = c => TILES.get(tileKeyOfChunk(c));
const tileReady = c => { const T = TILES.get(tileKeyOfChunk(c)); return !!T && T.st === 2; };
// a tile that failed or is taking too long: build roads now, buildings later
const tileStale = c => { const T = TILES.get(tileKeyOfChunk(c)); return !T || T.st === 3 || (T.st === 1 && performance.now() - T.t0 > 4000); };
const EMPTY_TILE = () => ({ st: 2, B: { count: 0, bin: null }, TRE: { n: 0, bin: null }, LMP: { n: 0, bin: null }, SGN: { n: 0, bin: null } });
function requestTile(key) {
  if (TILES.has(key)) return TILES.get(key);
  if (!TILE_SET.has(key)) { const T = EMPTY_TILE(); TILES.set(key, T); return T; }
  const T = { st: 1, key, t0: performance.now() }; TILES.set(key, T); tilesLoading++;
  T.promise = fetch('tiles/t_' + key + '.json').then(r => { if (!r.ok) throw new Error('tile ' + key + ' ' + r.status); return r.json(); })
    .then(M => { decodeTile(T, M); T.st = 2; })
    .catch(err => { console.warn(err); T.st = 3; setTimeout(() => { if (TILES.get(key) === T) TILES.delete(key); }, 5000); })
    .finally(() => { tilesLoading--; });
  return T;
}
function requestTilesAround(x, z, rad) { for (const [c] of chunksAround(x, z, rad)) requestTile(tileKeyOfChunk(c)); }
async function awaitTilesAround(x, z, rad) { requestTilesAround(x, z, rad); const ps = []; for (const T of TILES.values()) if (T.st === 1 && T.promise) ps.push(T.promise); await Promise.all(ps); }
function decodeTile(T, M) {
  const q = M.q, ox = M.o[0], oz = M.o[1], [tx, tz] = M.t, seed = (tz * 64 + tx) * 1000003;
  const loc = s => { const a = dec(s, Int16Array), f = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { f[i] = ox + a[i] * q; f[i + 1] = oz + a[i + 1] * q; } return f; };
  const b = { count: 0, bin: null, seed };
  if (M.b_n) {
    b.n = dec(M.b_n, Uint8Array); b.count = b.n.length; b.o = new Uint32Array(b.count + 1); for (let i = 0; i < b.count; i++) b.o[i + 1] = b.o[i] + b.n[i];
    b.xy = loc(M.b_xy);
    const frp = dec(M.b_fr, Uint8Array); b.fr = new Uint8Array(b.o[b.count]); for (let i = 0; i < b.fr.length; i++) b.fr[i] = (frp[i >> 2] >> ((i & 3) * 2)) & 3;
    b.h = dec(M.b_h, Uint8Array); b.s = dec(M.b_s, Uint8Array); b.hm = M.b_hm ? dec(M.b_hm, Uint8Array) : null; b.named = M.b_named || [];
    b.mz = null; // measured massing of DHA houses (sparse): low height x2, direction low->high, share that is high
    if (M.b_mzi) { const mi = dec(M.b_mzi, Uint32Array), mv = dec(M.b_mzv, Uint8Array); b.mz = new Uint8Array(b.count * 3); for (let i = 0; i < mi.length; i++) for (let q = 0; q < 3; q++) b.mz[mi[i] * 3 + q] = mv[i * 3 + q]; }
    b.bin = binTile(b.count, i => b.xy[b.o[i] * 2], i => b.xy[b.o[i] * 2 + 1], tx, tz);
  }
  const t = { n: 0, bin: null, seed };
  if (M.t_xy) { t.xy = loc(M.t_xy); t.k = dec(M.t_k, Uint8Array); t.n = t.k.length; t.bin = binTile(t.n, i => t.xy[i * 2], i => t.xy[i * 2 + 1], tx, tz); }
  const l = { n: 0, bin: null, seed };
  if (M.lamps) { l.xy = loc(M.lamps); l.n = l.xy.length / 2; l.ang = M.lamp_a ? Float32Array.from(dec(M.lamp_a, Uint8Array), v => v / 256 * Math.PI * 2 + Math.PI) : new Float32Array(l.n).fill(NaN); l.bin = binTile(l.n, i => l.xy[i * 2], i => l.xy[i * 2 + 1], tx, tz); }
  const s = { n: 0, bin: null, seed, key: M.t.join('_') };
  if (M.s_xy) {
    s.xy = loc(M.s_xy); s.n = s.xy.length / 2;
    s.a = Float32Array.from(dec(M.s_a, Uint16Array), v => v / 65536 * Math.PI * 2); s.w = Float32Array.from(dec(M.s_w, Uint8Array), v => v / 10);
    s.y = Float32Array.from(dec(M.s_y, Uint16Array), v => v / 10); s.h = Float32Array.from(dec(M.s_h, Uint8Array), v => v / 10);
    s.name = dec(M.s_n, Uint16Array); s.k = dec(M.s_k, Uint8Array); s.names = M.s_names;
    s.bin = binTile(s.n, i => s.xy[i * 2], i => s.xy[i * 2 + 1], tx, tz);
  }
  T.B = b; T.TRE = t; T.LMP = l; T.SGN = s;
}
