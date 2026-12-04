/* ================= petrol pumps, bus stops and traffic lights at their real places ================= */
// Positions come from the map data: fuel stations with their brand and name, bus stops and traffic signals.
// A station sits on the kerb facing its road (local +x runs along the road, +z goes away from it), with a
// 30 x 22 m forecourt that the map pipeline already cleared of buildings. Each one is built when the player
// comes near and freed again when they leave; its pillars, islands and shop are solid from the start.
const BRANDS = {
  Shell: { fascia: '#d8281f', band: '#f6c917', col: '#d8281f', pump: '#d8281f', top: '#f6c917', word: 'Shell', ink: '#d8281f', bg: '#f6c917' },
  Total: { fascia: '#f4f2ee', band: '#e0261b', band2: '#1f57b0', col: '#e0261b', pump: '#f4f2ee', top: '#e0261b', word: 'TOTAL', ink: '#e0261b', bg: '#f4f2ee' },
  PSO: { fascia: '#0b6b37', band: '#f2b705', col: '#0b6b37', pump: '#0b6b37', top: '#f2b705', word: 'PSO', ink: '#ffffff', bg: '#0b6b37' },
  Caltex: { fascia: '#d71920', band: '#ffffff', col: '#d71920', pump: '#d71920', top: '#ffffff', word: 'Caltex', ink: '#ffffff', bg: '#d71920' },
  Attock: { fascia: '#1c4b9b', band: '#e0261b', col: '#1c4b9b', pump: '#1c4b9b', top: '#e0261b', word: 'Attock', ink: '#ffffff', bg: '#1c4b9b' },
  CNG: { fascia: '#13824a', band: '#ffffff', col: '#13824a', pump: '#13824a', top: '#ffffff', word: 'CNG', ink: '#ffffff', bg: '#13824a' },
  Petrol: { fascia: '#f1eee8', band: '#1d5fae', col: '#1d5fae', pump: '#1d5fae', top: '#e0b32a', word: 'PETROL', ink: '#1d5fae', bg: '#f1eee8' },
};
const STN = { list: [], grid: new Map(), built: new Map(), bus: [], busBuilt: new Map(), mats: [], last: { x: 1e9, z: 1e9 } };
const stnKey = (x, z) => Math.floor(x / 64) * 100003 + Math.floor(z / 64);
// world matrix of a station / stop: local x along the road, local z away from it
const stnMat = s => TM(s.x, 0, s.z, s.a);
function stnLocal(s, lx, lz) { const c = Math.cos(s.a), n = Math.sin(s.a); return [s.x + lx * c + lz * n, s.z - lx * n + lz * c]; }
function inStation(x, z) {
  const a = STN.grid.get(stnKey(x, z)); if (!a) return false;
  for (const s of a) { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.a), n = Math.sin(s.a), lx = dx * c - dz * n, lz = dx * n + dz * c; if (Math.abs(lx) < 15.5 && lz > -.5 && lz < 22.5) return true; }
  return false;
}
function initStations() {
  STN.list = (MAP.fuel || []).map(([x, z, a, brand, name], i) => ({ i, x, z, a, brand: BRANDS[brand] ? brand : 'Petrol', name: name || '', cng: brand === 'CNG' || /\bCNG\b/i.test(name || '') }));
  for (const s of STN.list) {
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) { const k = stnKey(s.x + gx * 30, s.z + gz * 30); let a = STN.grid.get(k); if (!a) STN.grid.set(k, a = []); if (!a.includes(s)) a.push(s); }
    // solid parts: canopy pillars, pump islands, shop, price board, air stand
    for (const [lx, lz] of [[-6, 6.5], [6, 6.5], [-6, 12.5], [6, 12.5]]) { const [x, z] = stnLocal(s, lx, lz); sCirc(x, z, .32); }
    for (const lz of [6.5, 12.5]) for (const cx of [-3.2, 3.2]) { const [x0, z0] = stnLocal(s, cx - 2.3, lz), [x1, z1] = stnLocal(s, cx + 2.3, lz); sAdd(x0, z0, x1, z1, .62); }
    sPoly([[-9, 16.5], [8.4, 16.5], [8.4, 21.2], [-9, 21.2]].map(([lx, lz]) => stnLocal(s, lx, lz)), .12);
    { const [x, z] = stnLocal(s, 12.8, 1.3); sCirc(x, z, .45); } { const [x, z] = stnLocal(s, -12.6, 15); sCirc(x, z, .35); }
  }
  STN.bus = (MAP.bus || []).map(([x, z, a, name], i) => ({ i, x, z, a, name: name || '' }));
  for (const b of STN.bus) { const [x0, z0] = stnLocal(b, -2, .9), [x1, z1] = stnLocal(b, 2, .9); sAdd(x0, z0, x1, z1, .12); for (const sx of [-2, 2]) { const [a0, b0] = stnLocal(b, sx, -.1); sAdd(a0, b0, ...stnLocal(b, sx, .9), .1); } { const [x, z] = stnLocal(b, 2.6, -.25); sCirc(x, z, .12); } }
  buildSignals();
}
/* ---- station signs: one canvas per station (fascia, price board, shop boards) ---- */
function stationCanvas(s) {
  const B = BRANDS[s.brand], [c, x] = cnv(1024, 512);
  const word = (t, X, Y, W, H, ink, font = 'Hind', weight = 700) => { let fs = H; x.font = `${weight} ${fs}px "${font}", "Noto Nastaliq Urdu", sans-serif`; while (x.measureText(t).width > W && fs > 10) { fs -= 2; x.font = `${weight} ${fs}px "${font}", "Noto Nastaliq Urdu", sans-serif`; } x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y); };
  // A: canopy fascia 1024x128
  x.fillStyle = B.fascia; x.fillRect(0, 0, 1024, 128); x.fillStyle = B.band; x.fillRect(0, 100, 1024, 28); if (B.band2) { x.fillStyle = B.band2; x.fillRect(0, 88, 1024, 12); }
  const own = s.name && !new RegExp('^' + B.word + '$', 'i').test(s.name.trim()) ? s.name : '';
  if (s.brand === 'Shell') { x.fillStyle = B.bg; x.beginPath(); x.arc(512, 50, 40, Math.PI, 0); x.lineTo(552, 82); x.lineTo(472, 82); x.closePath(); x.fill(); word('Shell', 512, 54, 90, 30, B.ink); }
  else word(own && (s.brand === 'Petrol' || s.brand === 'CNG') ? own.toUpperCase() : B.word, 512, 52, 900, 70, s.brand === 'Total' || s.brand === 'Petrol' ? B.ink : '#ffffff', 'Yatra One', 400);
  // B: price board 256x384 at (0,128)
  x.fillStyle = '#16181b'; x.fillRect(0, 128, 256, 384); x.fillStyle = B.bg; x.fillRect(0, 128, 256, 96); x.fillStyle = B.band; x.fillRect(0, 218, 256, 8);
  word(s.brand === 'Petrol' ? 'PETROL' : B.word, 128, 176, 230, 58, B.ink, 'Yatra One', 400);
  const rows = s.cng ? [['CNG /kg', '185.00'], ['Super', '258.43'], ['Diesel', '262.59']] : [['Super', '258.43'], ['Hi-Octane', '289.00'], ['Diesel', '262.59']];
  rows.forEach(([k, v], j) => { const y = 270 + j * 84; x.fillStyle = '#2a2d31'; x.fillRect(10, y - 34, 236, 74); x.font = '600 22px "Hind", sans-serif'; x.fillStyle = '#f1efe9'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k, 128, y - 14); x.font = '600 32px "IBM Plex Mono", monospace'; x.fillStyle = '#ff9a1f'; x.fillText(v, 128, y + 18); });
  // C: shop board 768x128 at (256,128)
  x.fillStyle = B.fascia; x.fillRect(256, 128, 768, 128); x.fillStyle = B.band; x.fillRect(256, 238, 768, 18);
  word(own ? own : 'Tuck Shop', 640, 184, 720, 70, s.brand === 'Total' || s.brand === 'Petrol' ? B.ink : '#ffffff', 'Hind', 700);
  // D: tyre bay board 512x128 at (256,256)
  x.fillStyle = '#f2c230'; x.fillRect(256, 256, 512, 128); word('Tyre · Puncture · Oil', 512, 320, 480, 50, '#1b1b1b', 'Hind', 700);
  // E: air sign 256x128 at (768,256); F: no smoking 512x128 at (256,384)
  x.fillStyle = '#1d5fae'; x.fillRect(768, 256, 256, 128); word('AIR', 896, 320, 200, 70, '#ffffff', 'Hind', 700);
  x.fillStyle = '#e0261b'; x.fillRect(256, 384, 512, 128); word('No Smoking', 512, 448, 470, 64, '#ffffff', 'Hind', 700);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
// a vertical sign quad showing canvas region [x0,y0,x1,y1] (pixels of a 1024x512 canvas), facing direction ry
function signQuad(b, cx, cy, cz, w, h, ry, x0, y0, x1, y1, W = 1024, H = 512) {
  const rx = Math.cos(ry), rz = -Math.sin(ry), u0 = x0 / W, u1 = x1 / W, v0 = 1 - y0 / H, v1 = 1 - y1 / H;
  b.quad([cx - rx * w / 2, cy - h / 2, cz - rz * w / 2], [cx + rx * w / 2, cy - h / 2, cz + rz * w / 2], [cx + rx * w / 2, cy + h / 2, cz + rz * w / 2], [cx - rx * w / 2, cy + h / 2, cz - rz * w / 2], [u0, v1, u1, v1, u1, v0, u0, v0], '#ffffff');
}
function buildStation(s) {
  const B = BRANDS[s.brand], vc = new Batch(), glow = new Batch(), glass = new Batch(), sign = new Batch();
  const CON = '#b7b2a8', DARK = '#3a3d42';
  // forecourt slab and kerbs (open to the road)
  box(vc, 0, 0, 10.9, 29, .07, 21.2, CON); box(vc, 0, 0, 21.6, 30, .18, .4, '#9a958c');
  for (const sx of [-1, 1]) box(vc, sx * 14.8, 0, 10.9, .4, .18, 21.6, '#9a958c');
  for (let k = 0; k < 6; k++) box(vc, -12 + k * 4.8, .07, 9.5, .12, .006, 7, '#d8d3c8'); // lane lines
  // canopy: deck, fascia, soffit lights, pillars
  const CY = 5.4, CW = 20, CD = 10, CZ = 9.5;
  box(vc, 0, CY + .05, CZ, CW - .2, .5, CD - .2, '#dcdad4');
  for (const [w, d, x, z, ry] of [[CW, .25, 0, CZ - CD / 2, 0], [CW, .25, 0, CZ + CD / 2, 0], [CD, .25, -CW / 2, CZ, Math.PI / 2], [CD, .25, CW / 2, CZ, Math.PI / 2]]) box(vc, x, CY - .1, z, w, 1.05, d, B.fascia, ry);
  signQuad(sign, 0, CY + .42, CZ - CD / 2 - .14, CW * .98, 1.0, Math.PI, 0, 0, 1024, 128); signQuad(sign, 0, CY + .42, CZ + CD / 2 + .14, CW * .98, 1.0, 0, 0, 0, 1024, 128);
  signQuad(sign, -CW / 2 - .14, CY + .42, CZ, CD * .98, 1.0, -Math.PI / 2, 0, 0, 1024, 128); signQuad(sign, CW / 2 + .14, CY + .42, CZ, CD * .98, 1.0, Math.PI / 2, 0, 0, 1024, 128);
  box(vc, 0, CY - .13, CZ, CW, .05, CD, '#eeece6');
  for (let i = -3; i <= 3; i++) for (const z of [CZ - 2.6, CZ, CZ + 2.6]) box(glow, i * 2.6, CY - .17, z, 1.2, .04, .5, '#fff6e2');
  for (const [lx, lz] of [[-6, 6.5], [6, 6.5], [-6, 12.5], [6, 12.5]]) { box(vc, lx, 0, lz, .46, CY - .1, .46, '#e6e3dc'); box(vc, lx, .25, lz, .5, 1.3, .5, B.col); box(vc, lx, 1.55, lz, .5, .12, .5, B.top); }
  // pump islands with two dispensers each
  for (const lz of [6.5, 12.5]) for (const cx of [-3.2, 3.2]) {
    box(vc, cx, 0, lz, 4.6, .22, 1.1, '#cfc9bd'); box(vc, cx, .22, lz, 4.5, .02, 1.0, '#e9e5dc');
    for (const ex of [-2.15, 2.15]) { box(vc, cx + ex, .22, lz, .14, .9, .14, '#f2c230'); box(vc, cx + ex, .55, lz, .15, .12, .15, '#1b1b1b'); }
    for (const dx of [-1.1, 1.1]) {
      const px = cx + dx; box(vc, px, .22, lz, .95, 1.55, .5, '#eeeeea'); box(vc, px, 1.77, lz, .95, .32, .52, B.pump); box(vc, px, .22, lz, .97, .3, .52, DARK);
      for (const sz of [-1, 1]) { box(glow, px, 1.28, lz + sz * .256, .55, .24, .01, '#7fe08a'); box(vc, px - .3, .78, lz + sz * .27, .1, .28, .06, '#16181b'); box(vc, px + .3, .78, lz + sz * .27, .1, .28, .06, '#16181b'); }
      cyl(vc, px - .38, .35, lz + .3, .025, .025, .8, 5, '#111111'); cyl(vc, px + .38, .35, lz - .3, .025, .025, .8, 5, '#111111');
    }
  }
  // shop with glass front and a tyre bay
  box(vc, -2.7, 0, 18.85, 12.6, 3.7, 4.7, '#ece8df'); box(vc, 6.1, 0, 19.25, 4.6, 3.7, 3.9, '#e4e0d6');
  box(vc, -.3, 3.55, 18.85, 17.6, .9, 5.0, B.fascia); box(vc, -.3, 3.5, 18.85, 17.7, .08, 5.1, B.band);
  box(glass, -4.2, .25, 16.48, 8.6, 2.9, .06, '#ffffff'); for (let i = 0; i <= 4; i++) box(vc, -8.5 + i * 2.15, .2, 16.45, .08, 3.0, .1, '#4a4f55');
  box(glow, -4.2, 2.95, 16.42, 8.4, .06, .04, '#fff1d6'); box(vc, 1.6, 0, 16.47, 1.1, 2.4, .05, '#5b4636');
  signQuad(sign, -2.7, 4.0, 16.33, 4.8, .8, Math.PI, 256, 128, 1024, 256);
  box(vc, 6.1, .02, 17.29, 4.0, 3.0, .02, '#151617'); signQuad(sign, 6.1, 4.0, 16.33, 2.8, .7, Math.PI, 256, 256, 768, 384);
  for (let k = 0; k < 4; k++) cyl(vc, 8.9, .22 * k, 16.0, .34, .34, .2, 12, '#1c1c1c');
  // price totem at the road edge
  for (const sx of [-.45, .45]) box(vc, 12.8 + sx, 0, 1.3, .16, 2.2, .16, '#d9d6cf');
  box(vc, 12.8, 2.2, 1.3, 1.7, 3.4, .32, B.fascia); signQuad(sign, 12.8, 4.3, 1.3 - .17, 1.5, 2.25, Math.PI, 0, 128, 256, 512); signQuad(sign, 12.8, 4.3, 1.3 + .17, 1.5, 2.25, 0, 0, 128, 256, 512);
  // air and water stand, no-smoking sign, a bin
  box(vc, -12.6, 0, 15, .5, 1.3, .4, '#1d5fae'); box(vc, -12.6, 1.3, 15, .06, .55, .06, '#888888'); signQuad(sign, -12.6, 1.9, 15 - .04, .9, .45, Math.PI, 768, 256, 1024, 384);
  box(vc, -11.2, 0, 21.0, .05, 2.2, .05, '#888888'); signQuad(sign, -11.2, 2.0, 20.97, 1.6, .4, Math.PI, 256, 384, 768, 512);
  cyl(vc, -10.6, 0, 15.2, .25, .25, .8, 8, '#2e6b3a');
  if (s.cng) { box(vc, 11.5, 0, 19.5, 3.4, 2.2, 2.4, '#e9e7e1'); for (let k = 0; k < 3; k++) cyl(vc, 10.5 + k, 2.2, 19.5, .35, .35, .6, 10, '#bfbfbf'); }
  const g = new THREE.Group(), m = stnMat(s), tex = stationCanvas(s);
  const smat = std({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .05, roughness: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  STN.mats.push(smat);
  for (const [b, mat, cast] of [[vc, MAT.vc, true], [glow, MAT.glow, false], [glass, MAT.glass, false], [sign, smat, false]]) { if (b.empty) continue; b.bake(m); const mesh = new THREE.Mesh(b.geometry(), mat); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; g.add(mesh); }
  g.userData.tex = tex; g.userData.smat = smat; scene.add(g); return g;
}
/* ---- bus shelters ---- */
function busCanvas(b) {
  const [c, x] = cnv(512, 128); x.fillStyle = '#0f6c5a'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#f2c230'; x.fillRect(0, 108, 512, 20);
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 54, 40, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0f6c5a'; x.font = '700 30px "Hind", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BUS', 64, 56);
  let fs = 46; const t = b.name || 'Bus Stop'; x.font = `700 ${fs}px "Hind", "Noto Nastaliq Urdu", sans-serif`; while (x.measureText(t).width > 400 && fs > 14) { fs -= 2; x.font = `700 ${fs}px "Hind", "Noto Nastaliq Urdu", sans-serif`; }
  x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.fillText(t, 120, 56);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = ANISO; return tx;
}
function buildBusStop(b) {
  const vc = new Batch(), glass = new Batch(), sign = new Batch(), glow = new Batch(), TEAL = '#0f6c5a';
  box(vc, 0, 0, .35, 4.6, .12, 1.9, '#a9a49a');
  for (const sx of [-2, 2]) { box(vc, sx, .12, -.1, .1, 2.35, .1, '#2f3236'); box(vc, sx, .12, .9, .1, 2.35, .1, '#2f3236'); box(glass, sx, .5, .4, .04, 1.7, .95, '#ffffff'); }
  box(glass, 0, .5, .9, 3.9, 1.7, .04, '#ffffff'); box(vc, 0, .12, .92, 4.1, .38, .06, TEAL);
  box(vc, 0, 2.47, .35, 4.5, .12, 1.7, TEAL); box(vc, 0, 2.42, .35, 4.3, .04, 1.5, '#dcdcd6'); box(glow, 0, 2.39, .35, 3.4, .03, .2, '#fff3dc');
  box(vc, 0, .44, .55, 3.2, .06, .42, '#8a5a32'); for (const sx of [-1.4, 1.4]) box(vc, sx, .12, .55, .06, .32, .3, '#2f3236');
  box(vc, 0, 2.59, -.48, 4.5, .5, .06, TEAL); signQuad(sign, 0, 2.84, -.52, 4.3, 1.05, Math.PI, 0, 0, 512, 128, 512, 128);
  box(vc, 2.6, 0, -.25, .08, 2.7, .08, '#9aa0a6'); box(vc, 2.6, 2.7, -.25, .5, .5, .05, TEAL);
  const g = new THREE.Group(), m = stnMat(b), tex = busCanvas(b);
  const smat = std({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .05, roughness: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); STN.mats.push(smat);
  for (const [bb, mat, cast] of [[vc, MAT.vc, true], [glass, MAT.glass, false], [sign, smat, false], [glow, MAT.glow, false]]) { if (bb.empty) continue; bb.bake(m); const mesh = new THREE.Mesh(bb.geometry(), mat); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; g.add(mesh); }
  g.userData.tex = tex; g.userData.smat = smat; scene.add(g); return g;
}
function freeGroup(g) { scene.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); if (g.userData.tex) g.userData.tex.dispose(); const i = STN.mats.indexOf(g.userData.smat); if (i >= 0) STN.mats.splice(i, 1); if (g.userData.smat) g.userData.smat.dispose(); }
// build what is near, free what is far (called as the player moves)
function refreshStations(x, z) {
  STN.last = { x, z }; const R1 = HIGH() ? 700 : 450, R2 = R1 + 150;
  for (const s of STN.list) { const d = Math.hypot(s.x - x, s.z - z), g = STN.built.get(s.i); if (d < R1 && !g) STN.built.set(s.i, buildStation(s)); else if (d > R2 && g) { freeGroup(g); STN.built.delete(s.i); } }
  const B1 = R1 * .7, B2 = B1 + 120;
  for (const b of STN.bus) { const d = Math.hypot(b.x - x, b.z - z), g = STN.busBuilt.get(b.i); if (d < B1 && !g) STN.busBuilt.set(b.i, buildBusStop(b)); else if (d > B2 && g) { freeGroup(g); STN.busBuilt.delete(b.i); } }
}
/* ---- traffic lights at the real signals: poles beside the road, lamps that cycle ---- */
const SIG = { heads: [], mesh: null, t: 0, byEdge: new Map() };
function buildSignals() {
  const raw = MAP.signals ? dec(MAP.signals, Int32Array) : new Int32Array(0); if (!raw.length) return;
  const vc = new Batch(), heads = [];
  for (let i = 0; i < raw.length; i += 2) {
    const x = raw[i] * MAP.qc, z = raw[i + 1] * MAP.qc, ne = nearestEdge(x, z, 30, 0); if (!ne) continue;
    edgeAt(ne.e, clamp(ne.s, 0, R.len[ne.e]), _pe); const w = R.ew[ne.e], ph = hash(i, 41) * 30;
    { let a = SIG.byEdge.get(ne.e); if (!a) SIG.byEdge.set(ne.e, a = []); a.push({ x: _pe.x, z: _pe.z, ph }); }
    for (const side of [-1, 1]) {
      const off = w / 2 + .7, px = _pe.x + _pe.dz * side * off, pz = _pe.z - _pe.dx * side * off, ry = Math.atan2(_pe.dx, _pe.dz);
      const arm = Math.min(3.2, w / 2 - .6) * -side;  // the arm reaches out over the lane
      const ax = px - _pe.dz * side * (Math.abs(arm)), az = pz + _pe.dx * side * (Math.abs(arm));
      cyl(vc, px, 0, pz, .09, .11, 5.4, 8, '#2b2e31'); box(vc, (px + ax) / 2, 5.2, (pz + az) / 2, Math.abs(arm) + .1, .1, .1, '#2b2e31', ry);
      box(vc, ax, 4.15, az, .38, 1.15, .3, '#16181a', ry); box(vc, px, 2.0, pz, .32, .9, .26, '#16181a', ry);
      for (const [hx, hz, hy] of [[ax, az, 4.725], [px, pz, 2.45]]) for (const f of [-1, 1]) heads.push({ x: hx + Math.sin(ry) * .16 * f, y: hy, z: hz + Math.cos(ry) * .16 * f, ry: ry + (f < 0 ? Math.PI : 0), ph, s: hy > 3 ? 1 : .78 });
      sCirc(px, pz, .18);
    }
  }
  const pole = new THREE.Mesh(vc.geometry(), MAT.vc); pole.castShadow = true; pole.matrixAutoUpdate = false; scene.add(pole);
  const lg = new THREE.CircleGeometry(.12, 14); const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  SIG.mesh = new THREE.InstancedMesh(lg, mat, heads.length * 3); SIG.mesh.frustumCulled = false; SIG.heads = heads;
  heads.forEach((h, k) => { for (let j = 0; j < 3; j++) { _m4.compose(_p.set(h.x, h.y + (1 - j) * .34 * h.s, h.z), _q.setFromEuler(_e.set(0, h.ry, 0)), _s.set(h.s, h.s, h.s)); SIG.mesh.setMatrixAt(k * 3 + j, _m4); } });
  scene.add(SIG.mesh); updateSignals(0, true);
}
const SIGC = [new THREE.Color(3.2, .16, .1), new THREE.Color(3.0, 1.5, .1), new THREE.Color(.15, 2.8, .7)], SIGOFF = [new THREE.Color(.16, .03, .03), new THREE.Color(.16, .1, .02), new THREE.Color(.02, .12, .05)];
function updateSignals(dt, force) {
  if (!SIG.mesh) return; SIG.t += dt; if (!force && Math.floor(SIG.t * 4) === Math.floor((SIG.t - dt) * 4)) return;
  SIG.heads.forEach((h, k) => { const c = (SIG.t + h.ph) % 30, lit = c < 12 ? 2 : c < 15 ? 1 : 0; for (let j = 0; j < 3; j++) SIG.mesh.setColorAt(k * 3 + j, j === lit ? SIGC[j] : SIGOFF[j]); });
  SIG.mesh.instanceColor.needsUpdate = true;
}
// petrol pump marker for the maps: brand-coloured tile with a pump
function drawFuelIcon(x, X, Z, r, col) {
  x.fillStyle = col; x.strokeStyle = '#130e22'; x.lineWidth = Math.max(1.5, r * .24);
  x.beginPath(); if (x.roundRect) x.roundRect(X - r, Z - r, 2 * r, 2 * r, r * .35); else x.rect(X - r, Z - r, 2 * r, 2 * r); x.fill(); x.stroke();
  x.fillStyle = '#ffffff'; x.fillRect(X - r * .55, Z - r * .55, r * .64, r * 1.1); x.fillStyle = col; x.fillRect(X - r * .43, Z - r * .43, r * .4, r * .3);
  x.strokeStyle = '#ffffff'; x.lineWidth = Math.max(1, r * .15); x.beginPath(); x.moveTo(X + r * .09, Z - r * .32); x.lineTo(X + r * .48, Z - r * .08); x.lineTo(X + r * .48, Z + r * .4); x.stroke();
}
// 0 red, 1 amber, 2 green for a signal with phase ph (the same cycle the lamps show)
const sigState = ph => { const c = (SIG.t + ph) % 30; return c < 12 ? 2 : c < 15 ? 1 : 0; };
// distance along lane L to each signal on its road (cached on the lane)
function laneSignals(L) {
  if (L.sig !== undefined) return L.sig; const list = SIG.byEdge.get(L.e); if (!list) return (L.sig = null);
  L.sig = list.map(g => { let best = 1e9, bs = 0; for (let i = 1; i < L.pts.length; i++) { const a = L.pts[i - 1], b = L.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((g.x - a[0]) * dx + (g.z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(a[0] + dx * t - g.x, a[1] + dz * t - g.z); if (d < best) { best = d; bs = L.cum[i - 1] + Math.sqrt(l2) * t; } } return { s: bs, ph: g.ph }; });
  return L.sig;
}
function updateStationLights() { const n = curEnv ? curEnv.night : 0, e = Math.pow(n, 1.4) * .95 + .04; for (const m of STN.mats) m.emissiveIntensity = e; }
