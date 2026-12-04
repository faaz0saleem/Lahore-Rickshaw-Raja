// normalise + optimise a downloaded model for the game:
// node prep.mjs in.glb out.glb lengthAxisTarget(m) simplifyRatio texSize [rotY(deg)] [mode=len|height|width]
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, flatten, join, weld, simplify, textureCompress, meshopt, resample, metalRough, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [,, IN, OUT, TARGET, RATIO = '1', TEX = '1024', ROT = '0', MODE = 'len'] = process.argv;
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(IN), root = doc.getRoot(), scene = root.listScenes()[0];
await doc.transform(metalRough(), flatten());
// optional clean-up: DROP / KEEP name patterns, OUTLIER (drop parts far from the main body), PRE_ROT (deg, before measuring)
if (process.env.DROP) for (const n of root.listNodes()) if (n.getMesh() && new RegExp(process.env.DROP, 'i').test(n.getName())) n.dispose();
if (process.env.KEEP) for (const n of root.listNodes()) if (n.getMesh() && !new RegExp(process.env.KEEP, 'i').test(n.getName())) n.dispose();
if (process.env.OUTLIER) { const ps = root.listNodes().filter(n => n.getMesh()).map(n => { const q = getBounds(n); return { n, c: [(q.min[0] + q.max[0]) / 2, (q.min[2] + q.max[2]) / 2], t: n.getMesh().listPrimitives().reduce((a, p) => a + (p.getIndices() ? p.getIndices().getCount() : 0), 0) }; });
  ps.sort((a, b) => b.t - a.t); const big = ps.slice(0, Math.max(1, Math.ceil(ps.length * .15))), cx0 = big.reduce((a, o) => a + o.c[0], 0) / big.length, cz0 = big.reduce((a, o) => a + o.c[1], 0) / big.length;
  for (const o of ps) if (Math.hypot(o.c[0] - cx0, o.c[1] - cz0) > +process.env.OUTLIER) { console.log('dropping outlier', o.n.getName()); o.n.dispose(); } }
if (process.env.PRE_ROT) { const r = +process.env.PRE_ROT * Math.PI / 180, q = [0, Math.sin(r / 2), 0, Math.cos(r / 2)], w0 = doc.createNode('pre'); for (const n of scene.listChildren()) { scene.removeChild(n); w0.addChild(n); } w0.setRotation(q); scene.addChild(w0); await doc.transform(flatten()); }
// drop ground planes / showroom floors: very flat and much bigger than the rest
const nodes = root.listNodes().filter(n => n.getMesh());
const nb = nodes.map(n => { const b = getBounds(n); const d = b.max.map((v, i) => v - b.min[i]); return { n, d, b }; });
const big = Math.max(...nb.map(o => Math.max(...o.d)));
for (const o of nb) { const [dx, dy, dz] = o.d; if (dy < Math.max(dx, dz) * .02 && Math.max(dx, dz) > big * .5 && nb.length > 1) { console.log('removing floor', o.n.getName(), o.d.map(v => v.toFixed(1))); o.n.dispose(); } }
let b = getBounds(scene); let d = b.max.map((v, i) => v - b.min[i]);
// lay the long axis along z
let rot = (+ROT) * Math.PI / 180; if (MODE === 'len' && d[0] > d[2] * 1.15) rot += Math.PI / 2;
const cy = Math.cos(rot), sy = Math.sin(rot);
const L = MODE === 'height' ? d[1] : MODE === 'width' ? Math.max(d[0], d[2]) : Math.max(d[0], d[2]);
const s = (+TARGET) / L, cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
const wrap = doc.createNode('root');
for (const n of scene.listChildren()) { scene.removeChild(n); wrap.addChild(n); }
scene.addChild(wrap);
// x' = s*R*(x - c) with the ground at y = 0
wrap.setScale([s * (+(process.env.SX || 1)), s, s]); wrap.setRotation([0, Math.sin(rot / 2), 0, Math.cos(rot / 2)]);
const tx = -(cx * cy + cz * sy) * s, tz = -(-cx * sy + cz * cy) * s; wrap.setTranslation([tx, -b.min[1] * s, tz]);
// SLOPPY=1: vertex-clustering simplification that ignores topology (for meshes built from loose triangles)
if (process.env.SLOPPY && +RATIO < 1) {
  await doc.transform(flatten(), dedup(), weld());
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), idx = prim.getIndices(); if (!pos || !idx) continue;
    const n = pos.getCount(), P3 = new Float32Array(n * 3), t = [0, 0, 0]; for (let i = 0; i < n; i++) { pos.getElement(i, t); P3[i * 3] = t[0]; P3[i * 3 + 1] = t[1]; P3[i * 3 + 2] = t[2]; }
    const I = Uint32Array.from(idx.getArray()); if (I.length < +(process.env.MINIDX || 600)) continue;
    const target = Math.max(60, Math.floor(I.length * +RATIO / 3) * 3);
    const [res] = MeshoptSimplifier.simplifySloppy(I, P3, 3, null, target, +(process.env.ERR || .01));
    if (res.length >= 3) { idx.setArray(new Uint32Array(res)); compactPrimitive(prim); }
  }
}
// RENORM=deg: untextured parts forget their stored normals and UVs, so a mesh made of loose triangles welds into one
// surface and the shape-preserving simplifier can work on it; normals are rebuilt afterwards, edges sharper than deg kept sharp
const texd = mt => mt && (mt.getBaseColorTexture() || mt.getNormalTexture() || mt.getMetallicRoughnessTexture() || mt.getEmissiveTexture() || mt.getOcclusionTexture());
if (process.env.RENORM) for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) { if (texd(prim.getMaterial())) continue; for (const sem of prim.listSemantics()) if (sem !== 'POSITION' && sem !== 'COLOR_0') prim.setAttribute(sem, null); }
await doc.transform(flatten(), dedup(), weld(), ...(+RATIO < 1 && !process.env.SLOPPY ? [simplify({ simplifier: MeshoptSimplifier, ratio: +RATIO, error: +(process.env.ERR || .002), lockBorder: false })] : []));
function creaseNormals(prim, deg) {
  const pos = prim.getAttribute('POSITION'), idx = prim.getIndices(); if (!pos) return;
  const n = pos.getCount(), I = idx ? idx.getArray() : Uint32Array.from({ length: n }, (_, i) => i), P = new Float32Array(n * 3), t = [0, 0, 0];
  for (let i = 0; i < n; i++) { pos.getElement(i, t); P[i * 3] = t[0]; P[i * 3 + 1] = t[1]; P[i * 3 + 2] = t[2]; }
  const F = I.length / 3, FN = new Float32Array(F * 3), FU = new Float32Array(F * 3);
  for (let f = 0; f < F; f++) { const a = I[f * 3] * 3, b = I[f * 3 + 1] * 3, c = I[f * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    FN[f * 3] = x; FN[f * 3 + 1] = y; FN[f * 3 + 2] = z; FU[f * 3] = x / l; FU[f * 3 + 1] = y / l; FU[f * 3 + 2] = z / l; }
  const st = new Uint32Array(n + 1); for (const v of I) st[v + 1]++; for (let i = 0; i < n; i++) st[i + 1] += st[i];
  const VF = new Uint32Array(I.length), fp = st.slice(0, n); for (let k = 0; k < I.length; k++) VF[fp[I[k]]++] = (k / 3) | 0;
  const ct = Math.cos(deg * Math.PI / 180), N = new Float32Array(I.length * 3);
  for (let k = 0; k < I.length; k++) { const v = I[k], f = (k / 3) | 0; let sx = 0, sy = 0, sz = 0;
    for (let j = st[v]; j < st[v + 1]; j++) { const g = VF[j]; if (FU[g * 3] * FU[f * 3] + FU[g * 3 + 1] * FU[f * 3 + 1] + FU[g * 3 + 2] * FU[f * 3 + 2] >= ct) { sx += FN[g * 3]; sy += FN[g * 3 + 1]; sz += FN[g * 3 + 2]; } }
    const l = Math.hypot(sx, sy, sz) || 1; N[k * 3] = sx / l; N[k * 3 + 1] = sy / l; N[k * 3 + 2] = sz / l; }
  // every corner gets its own copy of each attribute, so it can carry its own normal; weld() merges identical corners again
  for (const sem of prim.listSemantics()) { const a = prim.getAttribute(sem), es = a.getElementSize(), src = [], out = new Float32Array(I.length * es);
    for (let k = 0; k < I.length; k++) { a.getElement(I[k], src); for (let q = 0; q < es; q++) out[k * es + q] = src[q]; }
    prim.setAttribute(sem, doc.createAccessor().setType(a.getType()).setArray(out).setBuffer(a.getBuffer())); }
  prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(prim.getAttribute('POSITION').getBuffer()));
  prim.setIndices(null);
}
if (process.env.RENORM) { for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) if (!prim.getAttribute('NORMAL')) creaseNormals(prim, +process.env.RENORM); await doc.transform(weld()); }
await doc.transform(join(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+TEX, +TEX] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(OUT, doc);
b = getBounds(root.listScenes()[0]); d = b.max.map((v, i) => +(v - b.min[i]).toFixed(2));
let tris = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const i = p.getIndices(); tris += i ? i.getCount() / 3 : p.getAttribute('POSITION').getCount() / 3; }
console.log(OUT.split('/').pop(), 'tris', Math.round(tris), 'meshes', root.listMeshes().length, 'dims', JSON.stringify(d));
