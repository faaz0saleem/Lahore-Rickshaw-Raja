/* ================= people: skinned, GPU-instanced humans ================= */
// One procedural body per outfit (kameez shalwar, shirt + trousers, women's suit with dupatta), a 14-bone skeleton,
// poses computed on the CPU (walk / run / idle / sit / ride / keyframed / ragdoll) and uploaded as a bone texture,
// so a whole crowd draws in a handful of calls with proper shadows.
const HB = { PEL: 0, SPN: 1, CHS: 2, HED: 3, LUA: 4, LFA: 5, RUA: 6, RFA: 7, LTH: 8, LSH: 9, LFT: 10, RTH: 11, RSH: 12, RFT: 13 };
const HPAR = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12];
const HPIV = [[0, .97, 0], [0, 1.07, -.01], [0, 1.26, -.02], [0, 1.47, -.02], [.175, 1.41, -.02], [.205, 1.11, -.03], [-.175, 1.41, -.02], [-.205, 1.11, -.03],
  [.092, .92, 0], [.098, .5, .012], [.1, .085, -.02], [-.092, .92, 0], [-.098, .5, .012], [-.1, .085, -.02]];
const NB = 14, HROWS = 512;
// material slots: 0 skin 1 top 2 bottom 3 hair 4 shoes 5 accessory 6 eye white 7 dark detail 8 lips
// optional parts (per instance bit): 1 beard 2 cap 4 head-dupatta 8 long hair 16 moustache
function HGeo() { this.p = []; this.b = []; this.m = []; this.o = []; this.i = []; }
HGeo.prototype.vtx = function (x, y, z, bw, mat, opt) { this.p.push(x, y, z); this.b.push(bw[0], bw[1], bw[2]); this.m.push(mat); this.o.push(opt || 0); return this.p.length / 3 - 1; };
HGeo.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
// tube along y: rings [{y, x, z, rx, rz}], bw(px, py, pz) -> [b0, b1, w]
HGeo.prototype.tube = function (rings, seg, mat, bw, opt, cap0, cap1, phase = 0) {
  const base = this.p.length / 3;
  for (const r of rings) for (let k = 0; k < seg; k++) {
    const a = k / seg * Math.PI * 2 + phase, px = r.x + Math.sin(a) * r.rx * (r.sx ? (Math.sin(a) > 0 ? r.sx : 1) : 1), pz = r.z + Math.cos(a) * r.rz * (r.fz && Math.cos(a) > 0 ? r.fz : 1) * (r.bz && Math.cos(a) < 0 ? r.bz : 1);
    this.vtx(px, r.y, pz, bw(px, r.y, pz), mat, opt);
  }
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) {
    const a = base + j * seg + k, b = base + j * seg + (k + 1) % seg, c = a + seg, d = b + seg;
    if (rings[j].y > rings[j + 1].y) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); }
  }
  const capAt = (j, up) => { const r = rings[j], cv = this.vtx(r.x, r.y + (up ? .004 : -.004), r.z, bw(r.x, r.y, r.z), mat, opt); for (let k = 0; k < seg; k++) { const a = base + j * seg + k, b = base + j * seg + (k + 1) % seg; if (up) this.tri(a, b, cv); else this.tri(b, a, cv); } };
  const down = rings[0].y > rings[rings.length - 1].y;
  if (cap0) capAt(0, down); if (cap1) capAt(rings.length - 1, !down);
};
// ellipsoid / deformed sphere
HGeo.prototype.blob = function (cx, cy, cz, rx, ry, rz, mat, bw, opt, lat = 8, lon = 12, deform) {
  const base = this.p.length / 3;
  for (let i = 0; i <= lat; i++) {
    const th = i / lat * Math.PI;
    for (let k = 0; k < lon; k++) {
      const ph = k / lon * Math.PI * 2; let x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = Math.sin(th) * Math.cos(ph);
      let px = cx + x * rx, py = cy + y * ry, pz = cz + z * rz;
      if (deform) [px, py, pz] = deform(px, py, pz, x, y, z);
      this.vtx(px, py, pz, bw(px, py, pz), mat, opt);
    }
  }
  for (let i = 0; i < lat; i++) for (let k = 0; k < lon; k++) {
    const a = base + i * lon + k, b = base + i * lon + (k + 1) % lon, c = a + lon, d = b + lon;
    if (i > 0) this.tri(a, c, b); if (i < lat - 1) this.tri(b, c, d);
  }
};
HGeo.prototype.box = function (cx, cy, cz, sx, sy, sz, mat, bw, opt) {
  const base = this.p.length / 3, P = [];
  for (const [x, y, z] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) { const px = cx + x * sx / 2, py = cy + y * sy / 2, pz = cz + z * sz / 2; P.push(this.vtx(px, py, pz, bw(px, py, pz), mat, opt)); }
  for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]]) { this.tri(P[a], P[b], P[c]); this.tri(P[a], P[c], P[d]); }
};
HGeo.prototype.geometry = function () {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
  g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.b, 3));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 1));
  g.setAttribute('aOpt', new THREE.Float32BufferAttribute(this.o, 1));
  g.setIndex(this.i); g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2.5);
  return g;
};
const one = b => () => [b, b, 0];
const blend = (b0, b1, y0, y1) => (x, y) => { const t = clamp((y - y0) / (y1 - y0), 0, 1); return [b0, b1, t * t * (3 - 2 * t)]; };
// legs: L side is +x
function legBW(side) { const TH = side > 0 ? HB.LTH : HB.RTH, SH = side > 0 ? HB.LSH : HB.RSH, FT = side > 0 ? HB.LFT : HB.RFT; return (x, y) => y > .86 ? [HB.PEL, TH, clamp((.97 - y) / .11, 0, 1)] : y > .55 ? [TH, TH, 0] : y > .44 ? [TH, SH, (.55 - y) / .11] : y > .12 ? [SH, SH, 0] : [SH, FT, clamp((.12 - y) / .05, 0, 1)]; }
function armBW(side) { const UA = side > 0 ? HB.LUA : HB.RUA, FA = side > 0 ? HB.LFA : HB.RFA; return (x, y) => y > 1.34 ? [HB.CHS, UA, clamp((1.47 - y) / .13, 0, 1)] : y > 1.16 ? [UA, UA, 0] : y > 1.06 ? [UA, FA, (1.16 - y) / .1] : [FA, FA, 0]; }
const torsoBW = (x, y) => y < .97 ? [HB.PEL, HB.PEL, 0] : y < 1.1 ? [HB.PEL, HB.SPN, (y - .97) / .13] : y < 1.24 ? [HB.SPN, HB.CHS, (y - 1.1) / .14] : y < 1.45 ? [HB.CHS, HB.CHS, 0] : [HB.CHS, HB.HED, clamp((y - 1.45) / .05, 0, 1)];
// kameez skirt: front and back panels follow the leg on their side a little
const skirtBW = (x, y) => { const d = clamp((.95 - y) / .45, 0, 1); return [HB.PEL, x > 0 ? HB.LTH : HB.RTH, d * .55]; };
function buildHead(g, female) {
  const bw = one(HB.HED), hx = 0, hy = 1.585, hz = .005;
  g.blob(hx, hy, hz, .086, .112, .1, 0, bw, 0, 10, 16, (px, py, pz, x, y, z) => {
    const jaw = y < -.1 ? 1 - Math.min(.32, (-.1 - y) * .55) : 1; px = hx + (px - hx) * jaw * (female ? .94 : 1); pz = hz + (pz - hz) * (y < -.2 ? .92 : 1);
    if (z > .55 && Math.abs(x) < .3 && y > -.35 && y < .25) pz += .012 * (1 - Math.abs(x) / .3) * (y < 0 ? 1 : .4);
    return [px, py, pz];
  });
  g.box(0, 1.575, .108, .022, .05, .03, 0, bw, 0); // nose
  for (const s of [1, -1]) {
    g.blob(s * .089, 1.59, -.004, .012, .028, .018, 0, bw, 0, 4, 6); // ears
    g.blob(s * .032, 1.61, .091, .014, .008, .007, 6, bw, 0, 4, 6); // eye whites
    g.blob(s * .032, 1.61, .097, .006, .006, .003, 7, bw, 0, 3, 6); // irises
    g.box(s * .033, 1.635, .088, .03, .006, .008, 3, bw, 0); // brows
  }
  g.box(0, 1.535, .088, .034, .008, .01, 8, bw, 0); // lips
  // hair cap
  g.blob(0, 1.6, -.002, .091, .118, .104, 3, bw, 0, 8, 14, (px, py, pz, x, y, z) => [px, Math.max(py, 1.58 + (z > .4 ? .05 : -.02) + (Math.abs(x) > .85 ? .02 : 0)), pz - (z > .6 ? .004 : 0)]);
  if (!female) {
    g.blob(0, 1.548, .03, .089, .062, .085, 3, bw, 1, 6, 12, (px, py, pz, x, y, z) => [px, Math.min(py, 1.565), z < -.2 ? hz - .02 : pz]); // beard
    g.box(0, 1.553, .096, .05, .01, .012, 3, bw, 16); // moustache
    g.tube([{ y: 1.665, x: 0, z: 0, rx: .093, rz: .105 }, { y: 1.725, x: 0, z: -.005, rx: .087, rz: .098 }, { y: 1.728, x: 0, z: -.005, rx: .05, rz: .06 }], 14, 5, bw, 2, false, true); // prayer cap
  } else {
    g.blob(0, 1.4, -.1, .06, .16, .04, 3, (x, y) => y > 1.5 ? [HB.HED, HB.HED, 0] : [HB.HED, HB.CHS, .7], 8, 6, 8); // long hair / braid
    g.blob(0, 1.6, -.01, .102, .13, .118, 5, bw, 4, 8, 14, (px, py, pz, x, y, z) => z > .55 && y < .7 ? [px, py, pz - (z - .55) * .25] : [px, Math.max(py, 1.47), pz]); // dupatta over head
  }
  g.tube([{ y: 1.43, x: 0, z: -.015, rx: .052, rz: .05 }, { y: 1.52, x: 0, z: -.01, rx: .045, rz: .045 }], 10, 0, (x, y) => [HB.CHS, HB.HED, clamp((y - 1.43) / .09, 0, 1)], 0); // neck
}
function buildArm(g, side, sleeveTo, cuff) {
  const bw = armBW(side), x0 = side * .175;
  const R = (y, x, rx, rz) => ({ y, x: side * x, z: -.025, rx, rz });
  const sleeve = [R(1.45, .15, .058, .062), R(1.4, .19, .058, .056), R(1.3, .2, .05, .05), R(1.18, .202, .045, .045), R(1.1, .205, .044, .043)];
  if (sleeveTo < 1) sleeve.push(R(1.0, .207, .042, .04), R(.92, .21, .04, .038), R(.86, .212, .041, .039));
  g.tube(sleeve, 10, 1, bw, 0, false, false);
  if (sleeveTo >= 1) g.tube([R(1.12, .205, .036, .034), R(1.0, .207, .034, .032), R(.9, .21, .028, .026), R(.85, .212, .026, .024)], 8, 0, bw, 0, false, false); // forearm skin
  if (cuff) g.tube([R(.87, .212, .044, .042), R(.85, .212, .044, .042)], 10, 1, bw, 0, false, false);
  const hb = one(side > 0 ? HB.LFA : HB.RFA);
  g.blob(side * .214, .785, -.02, .028, .065, .043, 0, hb, 0, 6, 8, (px, py, pz, x, y, z) => [px, py, pz + (y < 0 ? y * .008 : 0)]); // hand
  g.blob(side * .2, .8, .012, .013, .032, .014, 0, hb, 0, 4, 6); // thumb
}
function buildLeg(g, side, loose, slim) {
  const bw = legBW(side), x = side * .095;
  const R = (y, rx, rz, xo = 0) => ({ y, x: x + side * xo, z: 0, rx, rz });
  const rings = loose ? [R(.98, .13, .12, -.02), R(.9, .125, .118), R(.75, .115, .11), R(.6, .105, .1), R(.5, .095, .092), R(.38, .088, .085), R(.24, .075, .073), R(.15, .055, .055), R(.1, .045, .046)]
    : [R(.98, .115, .1, -.02), R(.9, .095, .09), R(.75, .082, .08), R(.6, .07, .07), R(.5, .062, .062), R(.38, .058, .058), R(.24, .052, .052), R(.13, .05, .05), R(.1, .049, .049)];
  if (slim) for (const r of rings) { r.rx *= .92; r.rz *= .92; }
  g.tube(rings, 12, 2, bw, 0, false, true);
  const fb = one(side > 0 ? HB.LFT : HB.RFT);
  g.blob(side * .1, .045, .045, .048, .045, .125, 4, fb, 0, 6, 10, (px, py, pz, X, Y, Z) => [px, Math.max(py, .004), pz + (Z > 0 ? 0 : .01)]); // shoe
  if (loose) g.blob(side * .1, .075, .03, .035, .035, .06, 0, fb, 0, 4, 8); // ankle skin above chappal
}
function buildBody(kind) {
  // kind: 0 man in kameez shalwar, 1 man in shirt + trousers, 2 woman in suit with dupatta
  const g = new HGeo(), female = kind === 2;
  buildHead(g, female);
  const kam = kind !== 1, hem = female ? .42 : .56;
  const T = (y, rx, rz, z = -.02, fz, bz) => ({ y, x: 0, z, rx, rz, fz, bz });
  const torso = female ? [T(1.47, .07, .06), T(1.44, .155, .1), T(1.37, .175, .11, -.02, 1.12), T(1.26, .158, .108, -.02, 1.15), T(1.14, .14, .1), T(1.04, .148, .104), T(.96, .17, .115)]
    : [T(1.47, .075, .065), T(1.44, .17, .1), T(1.37, .195, .115), T(1.26, .182, .118, -.02, 1.05), T(1.14, .165, .112), T(1.04, .158, .108), T(.96, .165, .112)];
  if (kam) { const flare = female ? 1.18 : 1.1; torso.push(T(.86, .185 * flare, .125 * flare), T(.74, .2 * flare, .135 * flare), T(hem + .06, .215 * flare, .145 * flare), T(hem, .22 * flare, .148 * flare)); }
  else torso.push(T(.9, .17, .115), T(.87, .172, .116));
  g.tube(torso, 16, 1, (x, y, z) => y < .95 && kam ? skirtBW(x, y, z) : torsoBW(x, y, z), 0, true, false);
  if (kam) { // inner lining so the open hem never shows the void
    const inner = torso.filter(r => r.y <= .96).map(r => ({ ...r, rx: r.rx * .985, rz: r.rz * .985 }));
    g.tube(inner, 16, 1, skirtBW, 0, false, false, Math.PI / 16);
    g.i.splice(g.i.length - (inner.length - 1) * 16 * 6, (inner.length - 1) * 16 * 6, ...(() => { const out = [], s = g.i.slice(g.i.length - (inner.length - 1) * 16 * 6); for (let k = 0; k < s.length; k += 3) out.push(s[k], s[k + 2], s[k + 1]); return out; })());
  }
  if (kind === 1) g.box(0, 1.445, .065, .09, .03, .04, 1, torsoBW, 0); // collar
  else if (!female) g.tube([T(1.455, .062, .058), T(1.49, .058, .054)], 12, 1, torsoBW, 0, false, false); // kameez collar
  for (const s of [1, -1]) { buildArm(g, s, kind === 1 ? 1 : 0, kind !== 1); buildLeg(g, s, kind !== 1, female); }
  if (female) { // dupatta around the shoulders, hanging down the back
    g.tube([T(1.5, .08, .07), T(1.45, .18, .125), T(1.39, .205, .135)], 16, 5, torsoBW, 0, false, false);
    g.box(.1, 1.12, -.15, .1, .62, .012, 5, (x, y) => [HB.CHS, HB.SPN, clamp((1.3 - y) / .4, 0, 1)], 0);
    g.box(-.12, 1.05, .12, .09, .7, .012, 5, (x, y) => [HB.CHS, HB.SPN, clamp((1.3 - y) / .4, 0, 1)], 0);
  }
  return g.geometry();
}
// low-detail body for distant people
function buildBodyLow(kind) {
  const g = new HGeo(), female = kind === 2, kam = kind !== 1, hem = female ? .42 : .56;
  g.blob(0, 1.585, .005, .09, .115, .1, 0, one(HB.HED), 0, 5, 8);
  g.blob(0, 1.62, -.01, .094, .1, .104, 3, one(HB.HED), 0, 4, 8);
  const T = (y, rx, rz) => ({ y, x: 0, z: -.02, rx, rz });
  const torso = [T(1.48, .07, .06), T(1.42, .18, .11), T(1.2, .17, .115), T(1.0, .16, .11)];
  if (kam) torso.push(T(.8, .21, .14), T(hem, .23, .155)); else torso.push(T(.88, .17, .115));
  g.tube(torso, 8, 1, (x, y, z) => y < .95 && kam ? skirtBW(x, y, z) : torsoBW(x, y, z), 0, true, true);
  for (const s of [1, -1]) {
    g.tube([{ y: 1.43, x: s * .19, z: -.025, rx: .055, rz: .055 }, { y: 1.12, x: s * .205, z: -.025, rx: .045, rz: .045 }, { y: .86, x: s * .212, z: -.025, rx: .038, rz: .038 }], 6, kind === 1 ? 0 : 1, armBW(s), 0, false, true);
    g.blob(s * .214, .79, -.02, .03, .06, .04, 0, one(s > 0 ? HB.LFA : HB.RFA), 0, 3, 5);
    g.tube([{ y: .97, x: s * .09, z: 0, rx: kam ? .12 : .1, rz: .1 }, { y: .5, x: s * .095, z: 0, rx: kam ? .095 : .064, rz: .09 }, { y: .1, x: s * .1, z: 0, rx: .05, rz: .05 }], 6, 2, legBW(s), 0, false, true);
    g.box(s * .1, .04, .045, .09, .08, .24, 4, one(s > 0 ? HB.LFT : HB.RFT), 0);
  }
  if (female) g.tube([{ y: 1.5, x: 0, z: -.02, rx: .08, rz: .07 }, { y: 1.42, x: 0, z: -.02, rx: .2, rz: .13 }], 8, 5, torsoBW, 0, false, false);
  return g.geometry();
}

/* ---- material: skin by bone texture, colour by slot ---- */
let boneTex = null, boneArr = null;
function humanMaterials() {
  boneArr = new Float32Array(NB * 3 * 4 * HROWS);
  boneTex = new THREE.DataTexture(boneArr, NB * 3, HROWS, THREE.RGBAFormat, THREE.FloatType); boneTex.needsUpdate = true;
  const head = `
uniform sampler2D tBones; attribute vec3 aBone; attribute float aMat; attribute float aOpt;
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE;
varying vec3 vHCol; varying float vHRough;
mat4 hBone(float b) { int x = int(b) * 3, y = int(iA.w); vec4 r0 = texelFetch(tBones, ivec2(x, y), 0), r1 = texelFetch(tBones, ivec2(x + 1, y), 0), r2 = texelFetch(tBones, ivec2(x + 2, y), 0);
  return mat4(vec4(r0.x, r1.x, r2.x, 0.0), vec4(r0.y, r1.y, r2.y, 0.0), vec4(r0.z, r1.z, r2.z, 0.0), vec4(r0.w, r1.w, r2.w, 1.0)); }
bool hHas(float bits, float b) { return mod(floor(bits / b), 2.0) > 0.5; }
`;
  const skin = `
mat4 hB0 = hBone(aBone.x), hB1 = hBone(aBone.y); float hW = aBone.z;
bool hOff = aOpt > 0.5 && !hHas(iB.w, aOpt);
vec3 transformed = hOff ? vec3(0.0) : mix((hB0 * vec4(position, 1.0)).xyz, (hB1 * vec4(position, 1.0)).xyz, hW);
`;
  const onC = (shader, depth) => {
    shader.uniforms.tBones = { value: boneTex };
    shader.vertexShader = head + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `mat4 hN0 = hBone(aBone.x), hN1 = hBone(aBone.y); vec3 objectNormal = normalize(mix(mat3(hN0) * normal, mat3(hN1) * normal, aBone.z));
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif`)
      .replace('#include <begin_vertex>', skin + (depth ? '' : `
int m = int(aMat + 0.5);
vHCol = m == 0 ? iA.rgb : m == 1 ? iB.rgb : m == 2 ? iC.rgb : m == 3 ? iD.rgb : m == 4 ? vec3(0.045, 0.038, 0.034) : m == 5 ? iE.rgb : m == 6 ? vec3(0.78, 0.76, 0.72) : m == 7 ? vec3(0.03, 0.022, 0.018) : iA.rgb * vec3(0.72, 0.5, 0.48);
vHRough = m == 0 ? 0.62 : m == 3 ? 0.55 : m == 4 ? 0.45 : m == 6 ? 0.2 : m == 7 ? 0.25 : m == 8 ? 0.45 : (m == 5 ? 0.85 : 0.88);`));
    if (!depth) shader.fragmentShader = 'varying vec3 vHCol; varying float vHRough;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vHCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vHRough;');
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0 }); mat.onBeforeCompile = s => onC(s, false); mat.customProgramCacheKey = () => 'human1';
  const dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dmat.onBeforeCompile = s => onC(s, true); dmat.customProgramCacheKey = () => 'humand1';
  return { mat, dmat };
}

/* ---- pose maths: 3x4 row-major affine matrices ---- */
const _bl = new Float32Array(12), _bm = new Float32Array(12 * NB);
function boneLocal(out, px, py, pz, ax, ay, az) { // T(p) * Ry*Rx*Rz * T(-p)
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  const r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r02 = sy * cx, r10 = cx * sz, r11 = cx * cz, r12 = -sx, r20 = -sy * cz + cy * sx * sz, r21 = sy * sz + cy * sx * cz, r22 = cy * cx;
  out[0] = r00; out[1] = r01; out[2] = r02; out[3] = px - (r00 * px + r01 * py + r02 * pz);
  out[4] = r10; out[5] = r11; out[6] = r12; out[7] = py - (r10 * px + r11 * py + r12 * pz);
  out[8] = r20; out[9] = r21; out[10] = r22; out[11] = pz - (r20 * px + r21 * py + r22 * pz);
}
function mulAff(o, oo, a, ao, b) { // o[oo..] = a[ao..] * b
  for (let r = 0; r < 3; r++) {
    const a0 = a[ao + r * 4], a1 = a[ao + r * 4 + 1], a2 = a[ao + r * 4 + 2], a3 = a[ao + r * 4 + 3];
    o[oo + r * 4] = a0 * b[0] + a1 * b[4] + a2 * b[8]; o[oo + r * 4 + 1] = a0 * b[1] + a1 * b[5] + a2 * b[9];
    o[oo + r * 4 + 2] = a0 * b[2] + a1 * b[6] + a2 * b[10]; o[oo + r * 4 + 3] = a0 * b[3] + a1 * b[7] + a2 * b[11] + a3;
  }
}
// A: 14*3 angles (pitch x, yaw y, roll z) + root offset ro[3]; writes 14 matrices into dst at row
function poseToRow(A, ro, row, PIV = HPIV, PAR = HPAR) {
  for (let b = 0; b < NB; b++) {
    const p = PIV[b]; boneLocal(_bl, p[0], p[1], p[2], A[b * 3], A[b * 3 + 1], A[b * 3 + 2]);
    if (b === 0) { _bl[3] += ro[0]; _bl[7] += ro[1]; _bl[11] += ro[2]; for (let k = 0; k < 12; k++) _bm[k] = _bl[k]; }
    else mulAff(_bm, b * 12, _bm, PAR[b] * 12, _bl);
  }
  const off = row * NB * 12; for (let k = 0; k < NB * 12; k++) boneArr[off + k] = _bm[k];
}
function matsToRow(M, row) { const off = row * NB * 12; for (let k = 0; k < NB * 12; k++) boneArr[off + k] = M[k]; }
const HA = new Float32Array(NB * 3), HRO = new Float32Array(3);
function setA(b, x, y, z) { HA[b * 3] = x; HA[b * 3 + 1] = y || 0; HA[b * 3 + 2] = z || 0; }
// procedural poses. ph = gait phase (radians), t = seconds, k = blend 0..1 of walk vs run
function posePed(h, t) {
  HA.fill(0); HRO.fill(0);
  const ph = h.ph, sd = h.seed || 0;
  if (h.mode === 'walk' || h.mode === 'run') {
    const run = h.mode === 'run' ? 1 : 0, s = Math.sin(ph), c = Math.cos(ph);
    const th = run ? .78 : .4 + h.stride * .08, kn = run ? 1.45 : .72, arm = run ? .75 : .32;
    setA(HB.LTH, -th * s, 0, .02); setA(HB.RTH, th * s, 0, -.02);
    setA(HB.LSH, .07 + kn * Math.pow(Math.max(0, c), 1.4) + (run ? .35 : 0), 0, 0); setA(HB.RSH, .07 + kn * Math.pow(Math.max(0, -c), 1.4) + (run ? .35 : 0), 0, 0);
    setA(HB.LFT, -.12 * s - .16 * Math.max(0, c), 0, 0); setA(HB.RFT, .12 * s - .16 * Math.max(0, -c), 0, 0);
    setA(HB.LUA, arm * s, 0, .07); setA(HB.RUA, -arm * s, 0, -.07);
    setA(HB.LFA, -(run ? 1.5 : .22 + .25 * Math.max(0, -s)), 0, 0); setA(HB.RFA, -(run ? 1.5 : .22 + .25 * Math.max(0, s)), 0, 0);
    setA(HB.PEL, run ? .12 : .03, -.07 * s, .035 * c); setA(HB.SPN, run ? .1 : .02, .06 * s, 0); setA(HB.CHS, .02, .06 * s, -.02 * c); setA(HB.HED, -.04 - (run ? .1 : 0), -.05 * s + (h.look || 0), 0);
    HRO[1] = (run ? .05 : .028) * Math.cos(2 * ph) - (run ? .06 : .02);
  } else if (h.mode === 'idle' || h.mode === 'talk') {
    const b = Math.sin(t * 1.7 + sd), w = Math.sin(t * .37 + sd * 3);
    setA(HB.PEL, .01, .05 * w, .03 * w); setA(HB.SPN, .01 + .012 * b, 0, -.02 * w); setA(HB.CHS, .012 * b, 0, 0);
    setA(HB.LTH, 0, 0, .03 - .03 * w); setA(HB.RTH, 0, 0, -.03 - .03 * w); setA(HB.LSH, .04 + (w > 0 ? .08 * w : 0)); setA(HB.RSH, .04 + (w < 0 ? -.08 * w : 0));
    setA(HB.LUA, .03, 0, .08); setA(HB.RUA, .03, 0, -.08); setA(HB.LFA, -.2); setA(HB.RFA, -.2);
    setA(HB.HED, .04 * Math.sin(t * .5 + sd * 2), .45 * Math.sin(t * .21 + sd) + (h.look || 0), 0);
    HRO[0] = .015 * w;
    if (h.mode === 'talk') { const g = Math.sin(t * 2.3 + sd), g2 = Math.sin(t * 1.3 + sd * 2); setA(HB.RUA, -.35 - .25 * Math.max(0, g), .2, -.12); setA(HB.RFA, -1.1 - .4 * g2); setA(HB.LUA, -.1 * Math.max(0, -g), 0, .1); setA(HB.LFA, -.5 - .3 * Math.max(0, g2)); setA(HB.HED, .05 * g, .25 * Math.sin(t * .4 + sd), .04 * g2); }
  } else if (h.mode === 'wave') {
    const w = Math.sin(t * 7 + sd);
    setA(HB.PEL, .01); setA(HB.LTH, 0, 0, .04); setA(HB.RTH, 0, 0, -.04); setA(HB.LSH, .04); setA(HB.RSH, .04);
    setA(HB.RUA, -2.5, 0, -.35 - .18 * w); setA(HB.RFA, -.35 - .25 * w); setA(HB.LUA, .02, 0, .08); setA(HB.LFA, -.2); setA(HB.HED, -.06, (h.look || 0), 0);
  } else if (h.mode === 'sit' || h.mode === 'ride' || h.mode === 'drive') {
    const ride = h.mode === 'ride';
    setA(HB.PEL, ride ? .15 : -.05); setA(HB.SPN, ride ? .08 : .02); setA(HB.CHS, ride ? .05 : 0);
    setA(HB.LTH, ride ? -1.25 : -1.5, 0, ride ? .22 : .06); setA(HB.RTH, ride ? -1.25 : -1.5, 0, ride ? -.22 : -.06);
    setA(HB.LSH, ride ? 1.55 : 1.45); setA(HB.RSH, ride ? 1.55 : 1.45); setA(HB.LFT, ride ? -.25 : .05); setA(HB.RFT, ride ? -.25 : .05);
    if (ride || h.mode === 'drive') { setA(HB.LUA, -.95, 0, .12); setA(HB.RUA, -.95, 0, -.12); setA(HB.LFA, -.45); setA(HB.RFA, -.45); }
    else { setA(HB.LUA, -.3, 0, .08); setA(HB.RUA, -.3, 0, -.08); setA(HB.LFA, -.9); setA(HB.RFA, -.9); }
    setA(HB.HED, .03 * Math.sin(t * .6 + sd), .3 * Math.sin(t * .23 + sd) + (h.look || 0), 0);
    HRO[1] = -.42 + (ride ? .04 : 0); HRO[2] = ride ? -.05 : .1;
  } else if (h.mode === 'keys' && h.anim) h.anim(HA, HRO, t);
  if (h.extra) h.extra(HA, HRO, t);
}


/* ---- animals: horse, donkey, ox (same skinning system, their own skeleton) ---- */
const AB = { BODY: 0, NECK: 1, HEAD: 2, TAIL: 3, FLU: 4, FLL: 5, FRU: 6, FRL: 7, BLU: 8, BLL: 9, BRU: 10, BRL: 11 };
const AN_PAR = [-1, 0, 1, 0, 0, 4, 0, 6, 0, 8, 0, 10, 0, 0];
const AN = {};
function animalParams(k) {
  // k: 3 horse, 4 donkey, 5 ox (zebu)
  return k === 3 ? { s: 1, h: 1, bodyR: 1, neck: 1, ear: .11, hump: 0, horn: 0, legR: 1, head: 1 }
    : k === 4 ? { s: .68, h: .74, bodyR: 1.08, neck: .8, ear: .27, hump: 0, horn: 0, legR: 1.05, head: 1.12 }
    : { s: .98, h: .82, bodyR: 1.32, neck: .62, ear: .1, hump: .16, horn: .18, legR: 1.25, head: 1.05 };
}
function animalPivots(k) {
  const a = animalParams(k), s = a.s, h = a.h;
  const P = [[0, 1.2 * h, 0], [0, 1.4 * h, .7 * s], [0, (1.4 + .5 * a.neck) * h, (.7 + .35 * a.neck) * s], [0, 1.36 * h, -.84 * s],
    [.17 * s * a.bodyR, 1.05 * h, .6 * s], [.17 * s * a.bodyR, .55 * h, .64 * s], [-.17 * s * a.bodyR, 1.05 * h, .6 * s], [-.17 * s * a.bodyR, .55 * h, .64 * s],
    [.18 * s * a.bodyR, 1.1 * h, -.62 * s], [.18 * s * a.bodyR, .57 * h, -.74 * s], [-.18 * s * a.bodyR, 1.1 * h, -.62 * s], [-.18 * s * a.bodyR, .57 * h, -.74 * s], [0, 1.2 * h, 0], [0, 1.2 * h, 0]];
  return P;
}
HGeo.prototype.tubeP = function (C, Rr, seg, mat, bw, opt, cap0, cap1) {
  const base = this.p.length / 3, n = C.length;
  for (let i = 0; i < n; i++) {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let sx = 1 - tx * tx, sy = -tx * ty, sz = -tx * tz; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl; // side ~ +X
    const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
    for (let k = 0; k < seg; k++) { const an = k / seg * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), px = C[i][0] + sx * cs * Rr[i][0] + ux * sn * Rr[i][1], py = C[i][1] + sy * cs * Rr[i][0] + uy * sn * Rr[i][1], pz = C[i][2] + sz * cs * Rr[i][0] + uz * sn * Rr[i][1]; this.vtx(px, py, pz, bw(px, py, pz, i), mat, opt); }
  }
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) { const a = base + j * seg + k, b = base + j * seg + (k + 1) % seg, c = a + seg, d = b + seg; this.tri(a, b, c); this.tri(b, d, c); }
  const capAt = (j, end) => { const cv = this.vtx(C[j][0], C[j][1], C[j][2], bw(C[j][0], C[j][1], C[j][2], j), mat, opt); for (let k = 0; k < seg; k++) { const a = base + j * seg + k, b = base + j * seg + (k + 1) % seg; if (end) this.tri(a, b, cv); else this.tri(b, a, cv); } };
  if (cap0) capAt(0, false); if (cap1) capAt(n - 1, true);
};
function buildAnimal(k, lod) {
  const a = animalParams(k), s = a.s, h = a.h, R = a.bodyR, g = new HGeo(), piv = animalPivots(k), sg = lod ? 7 : 12;
  AN[k] = { piv, p: a };
  const B = AB, one2 = b => () => [b, b, 0];
  const body = [[-.92, 1.22, 0.11, .13], [-.84, 1.2, .2, .25], [-.62, 1.16, .245, .33], [-.3, 1.13, .25, .34], [.05, 1.14, .25, .35], [.38, 1.18, .245, .35], [.62, 1.24, .22, .33], [.8, 1.3, .16, .26], [.88, 1.33, .08, .14]];
  g.tubeP(body.map(([z, y]) => [0, y * h + (a.hump && z > .3 && z < .7 ? a.hump * Math.sin((z - .3) / .4 * Math.PI) : 0), z * s]), body.map(([, , rx, ry]) => [rx * s * R, ry * h * R * (k === 5 ? 1.05 : 1)]), sg + 2, 0,
    (x, y, z) => z > .55 * s ? [B.BODY, B.NECK, clamp((z - .55 * s) / (.3 * s), 0, .5)] : z < -.75 * s ? [B.BODY, B.TAIL, clamp((-.75 * s - z) / (.15 * s), 0, .3)] : [B.BODY, B.BODY, 0], 0, true, true);
  if (a.hump) g.blob(0, (1.42 + a.hump * .6) * h, .5 * s, .14 * s, a.hump * h * .9, .16 * s, 0, () => [B.BODY, B.NECK, .3], 0, 5, 8);
  // neck and head
  const n0 = [0, 1.32 * h, .72 * s], n1 = [0, (1.42 + .35 * a.neck) * h, (.82 + .25 * a.neck) * s], n2 = [0, (1.44 + .52 * a.neck) * h, (.9 + .34 * a.neck) * s];
  g.tubeP([n0, n1, n2], [[.15 * s * R, .2 * h * R], [.1 * s * R * (k === 5 ? 1.4 : 1), .14 * h * R], [.075 * s * R * (k === 5 ? 1.3 : 1), .1 * h]], sg, 0, (x, y, z, i) => i === 0 ? [B.NECK, B.NECK, 0] : [B.NECK, B.HEAD, i === 2 ? .6 : 0], 0, false, false);
  const hp = piv[B.HEAD], hl = .46 * s * a.head, hd = [0, -.62, .78];
  const H = [[hp[0], hp[1] + .02 * h, hp[2] - .03 * s], [hp[0], hp[1] + hd[1] * hl * .5, hp[2] + hd[2] * hl * .5], [hp[0], hp[1] + hd[1] * hl, hp[2] + hd[2] * hl]];
  g.tubeP(H, [[.085 * s * R, .1 * s * R], [.075 * s * (k === 5 ? 1.2 : 1), .085 * s], [.06 * s * (k === 5 ? 1.25 : 1), .07 * s]], sg, 0, one2(B.HEAD), 0, true, true);
  g.blob(H[2][0], H[2][1] - .01 * s, H[2][2] + .01 * s, .07 * s * (k === 5 ? 1.25 : 1), .06 * s, .05 * s, k === 3 ? 0 : 3, one2(B.HEAD), 0, 4, 8); // muzzle
  for (const sd of [1, -1]) {
    g.blob(hp[0] + sd * .05 * s, hp[1] + .08 * s, hp[2] - .02 * s, .025 * s, a.ear * s * (k === 4 ? 1 : 1.2), .02 * s, 0, one2(B.HEAD), 0, 4, 6, (px, py, pz, X, Y, Z) => [px + sd * Math.max(0, Y) * .02 * s, py, pz]); // ears
    g.blob(hp[0] + sd * .072 * s, hp[1] - .06 * s, hp[2] + .1 * s, .016 * s, .016 * s, .016 * s, 7, one2(B.HEAD), 0, 3, 6); // eyes
    if (a.horn) g.tubeP([[hp[0] + sd * .07 * s, hp[1] + .07 * s, hp[2] - .02 * s], [hp[0] + sd * .14 * s, hp[1] + .14 * s, hp[2] - .05 * s], [hp[0] + sd * .16 * s, hp[1] + .24 * s, hp[2] - .02 * s]], [[.025 * s, .025 * s], [.018 * s, .018 * s], [.006 * s, .006 * s]], 5, 3, one2(B.HEAD), 0, false, true);
  }
  if (k !== 5) g.tubeP([[0, n0[1] + .2 * h, n0[2] - .02 * s], [0, n1[1] + .12 * h, n1[2] - .03 * s], [0, n2[1] + .1 * h, n2[2] - .02 * s]], [[.02 * s, .05 * h], [.02 * s, .06 * h], [.02 * s, .05 * h]], 5, 3, (x, y, z, i) => i === 0 ? [B.NECK, B.NECK, 0] : [B.NECK, B.HEAD, i === 2 ? .6 : 0], 0, false, false); // mane
  else g.blob(0, 1.05 * h, .62 * s, .06 * s, .2 * h, .1 * s, 0, () => [B.BODY, B.NECK, .4], 0, 5, 8); // dewlap
  // tail
  const tp = piv[B.TAIL]; g.tubeP([[0, tp[1], tp[2]], [0, tp[1] - .3 * h, tp[2] - .1 * s], [0, tp[1] - .62 * h, tp[2] - .12 * s]], [[.04 * s, .05 * s], [.035 * s, .04 * s], [k === 5 ? .012 * s : .05 * s, k === 5 ? .012 * s : .06 * s]], 6, 3, (x, y, z, i) => [B.TAIL, B.TAIL, 0], 0, true, true);
  if (k === 5) g.blob(0, tp[1] - .66 * h, tp[2] - .12 * s, .04 * s, .07 * s, .04 * s, 3, one2(B.TAIL), 0, 4, 6);
  // legs
  const legs = [[B.FLU, B.FLL, 1, 1], [B.FRU, B.FRL, -1, 1], [B.BLU, B.BLL, 1, -1], [B.BRU, B.BRL, -1, -1]];
  for (const [U, Lb, sx, fz] of legs) {
    const pu = piv[U], pl = piv[Lb], L = a.legR, back = fz < 0;
    const C = back ? [[pu[0], pu[1] + .05 * h, pu[2]], [pu[0], (pu[1] + pl[1]) / 2, pu[2] - .1 * s], [pl[0], pl[1] + .02, pl[2]], [pl[0], .3 * h, pl[2] + .05 * s], [pl[0], .1 * h, pl[2] + .07 * s], [pl[0], .035, pl[2] + .09 * s]]
      : [[pu[0], pu[1] + .05 * h, pu[2]], [pu[0], (pu[1] + pl[1]) / 2, pu[2] + .02 * s], [pl[0], pl[1] + .02, pl[2]], [pl[0], .3 * h, pl[2] + .01 * s], [pl[0], .1 * h, pl[2] + .02 * s], [pl[0], .035, pl[2] + .04 * s]];
    const Rr = back ? [[.13 * s * L, .17 * s * L], [.085 * s * L, .1 * s * L], [.05 * s * L, .06 * s * L], [.038 * s * L, .045 * s * L], [.04 * s * L, .045 * s * L], [.05 * s * L, .055 * s * L]]
      : [[.1 * s * L, .13 * s * L], [.07 * s * L, .08 * s * L], [.048 * s * L, .055 * s * L], [.036 * s * L, .04 * s * L], [.04 * s * L, .045 * s * L], [.05 * s * L, .055 * s * L]];
    g.tubeP(C, Rr, lod ? 6 : 9, 0, (x, y, z, i) => i <= 1 ? [U, U, 0] : i === 2 ? [U, Lb, .5] : [Lb, Lb, 0], 0, false, false);
    g.tubeP([[pl[0], .07 * h, C[5][2]], [pl[0], 0.002, C[5][2] + .01 * s]], [[.055 * s * L, .06 * s * L], [.06 * s * L, .066 * s * L]], lod ? 6 : 9, 4, one2(Lb), 0, true, true); // hoof
  }
  if (k === 3 || k === 4) g.tubeP([[0, 1.2 * h, .55 * s], [0, 1.2 * h, .6 * s]], [[.28 * s * R, .4 * h * R], [.28 * s * R, .4 * h * R]], 12, 5, one2(B.BODY), 32, false, false); // harness band (optional bit 32)
  return g.geometry();
}
function poseAnimal(h, t) {
  HA.fill(0); HRO.fill(0);
  const ph = h.ph, walk = h.mode === 'walk' || h.mode === 'trot', trot = h.mode === 'trot', sd = h.seed || 0;
  const A = trot ? .42 : walk ? .3 : 0, flex = trot ? .9 : .55;
  // diagonal pairs move together in the trot; the walk is a four-beat lateral sequence
  const off = trot ? [0, Math.PI, Math.PI, 0] : [0, Math.PI, Math.PI * 1.5, Math.PI * .5];
  const L = [[AB.FLU, AB.FLL, 1], [AB.FRU, AB.FRL, 1], [AB.BLU, AB.BLL, -1], [AB.BRU, AB.BRL, -1]];
  L.forEach(([U, Lw, f], i) => {
    const q = ph + off[i], sw = Math.sin(q), lift = Math.max(0, Math.cos(q));
    setA(U, -A * sw, 0, 0);
    setA(Lw, f > 0 ? flex * lift * (A > 0 ? 1 : 0) : -flex * .8 * lift * (A > 0 ? 1 : 0), 0, 0);
  });
  if (A > 0) { HRO[1] = (trot ? .035 : .018) * Math.cos(2 * ph); setA(AB.BODY, .015 * Math.sin(2 * ph)); setA(AB.NECK, .06 * Math.sin(2 * ph + .5)); setA(AB.HEAD, -.05 * Math.sin(2 * ph + .5)); }
  else { setA(AB.NECK, .08 + .06 * Math.sin(t * .4 + sd), .15 * Math.sin(t * .3 + sd)); setA(AB.HEAD, .06 * Math.sin(t * .7 + sd)); }
  setA(AB.TAIL, .15 + .1 * Math.sin(t * 1.1 + sd), .35 * Math.sin(t * 1.7 + sd * 2), 0);
}
const COATS = { 3: ['#5a3a22', '#3b2416', '#8b5a2b', '#2a1e18', '#d8cfc2', '#a0724a', '#6b4a30'], 4: ['#8a8580', '#6f6a66', '#9c948a', '#5a5350'], 5: ['#e8e2d8', '#d8d0c4', '#9a9088', '#c8beb0', '#5a504a'] };
function newAnimal(kind, o = {}) {
  if (!HUM.ready || !HUM.free.length) return null;
  const row = HUM.free.pop(), c = new THREE.Color();
  const coat = c.set(mpick(COATS[kind])).clone(), dark = coat.clone().multiplyScalar(kind === 5 ? .4 : .35);
  const h = { row, kind, x: 0, y: 0, z: 0, yaw: 0, mode: 'idle', ph: Math.random() * 6.28, seed: Math.random() * 100, scale: 1, opt: o.harness ? 32 : 0, vis: true, M: null,
    skin: coat, top: coat, bot: coat, hair: dark, acc: new THREE.Color(o.harnessCol || '#3a2416'), animal: true };
  Object.assign(h, o); HUM.list.push(h); return h;
}

/* ---- the pool ---- */
const HUM = { kinds: 3, list: [], free: [], meshes: [], low: [], ready: false };
function buildHumans() {
  const { mat, dmat } = humanMaterials(); HUM.mat = mat; HUM.dmat = dmat;
  for (let k = 0; k < 6; k++) for (const lod of [0, 1]) {
    const geo = k >= 3 ? buildAnimal(k, lod) : lod ? buildBodyLow(k) : buildBody(k), cap = k >= 3 ? 64 : 200;
    const im = new THREE.InstancedMesh(geo, mat, cap); im.customDepthMaterial = dmat; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
    const at = {}; for (const n of ['iA', 'iB', 'iC', 'iD', 'iE']) { at[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); at[n].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, at[n]); }
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.at = at; im.userData.cap = cap; scene.add(im);
    (lod ? HUM.low : HUM.meshes)[k] = im;
  }
  for (let r = HROWS - 1; r >= 0; r--) HUM.free.push(r);
  HUM.ready = true;
}
const HSKIN = ['#d8a882', '#c89270', '#b7805c', '#a8714f', '#8c5a3c', '#e2b896', '#9a6646'].map(c => new THREE.Color(c));
const HHAIR = ['#120e0b', '#1a1410', '#241a12', '#0d0b0a', '#3a2a1c', '#8a8580', '#d0ccc4'].map(c => new THREE.Color(c));
const KAMEEZ = ['#f2efe6', '#e8e2d2', '#d9d2c0', '#c9c4b8', '#8a8f96', '#4a5a6a', '#2c3440', '#6b5a4a', '#a89a80', '#3b5b8a', '#1d2a3a', '#7a6a58', '#ffffff', '#5c6b5a', '#8a3a2a'];
const SHIRT = ['#f4f4f2', '#3b5b8a', '#9fb4c8', '#1d2a3a', '#7a1f2b', '#2f6b57', '#e0a019', '#5a4a7a', '#c96f4a', '#8a8f96', '#222', '#f0e6d2'];
const TROUSER = ['#1e2a3c', '#2b3a52', '#3a3530', '#4a4640', '#1a1a1a', '#6b6255', '#556070'];
const SUIT_F = ['#e2366f', '#c0392b', '#7a1f4b', '#f4a91c', '#22a06b', '#3b82d6', '#8e44ad', '#f39c9c', '#16a085', '#d35400', '#f6d7c3', '#2c3e50', '#b03060', '#e8c547', '#5dade2'];
const ACC_F = ['#ffffff', '#f4a91c', '#e2366f', '#1a1a1a', '#f6d7c3', '#c0392b', '#22a06b', '#efe6d0'];
function newHuman(kind, o = {}) {
  if (!HUM.ready || !HUM.free.length) return null;
  const row = HUM.free.pop(), r = Math.random;
  if (kind === undefined) kind = r() < .36 ? 2 : r() < .55 ? 0 : 1;
  const c = new THREE.Color(), col = arr => c.set(mpick(arr)).clone();
  const h = { row, kind, x: 0, y: 0, z: 0, yaw: 0, mode: 'idle', ph: r() * 6.28, stride: 0, seed: r() * 100, look: 0, scale: o.scale || (.94 + r() * .1) * (kind === 2 ? .95 : 1), opt: 0, vis: true, M: null };
  h.skin = HSKIN[Math.floor(r() * HSKIN.length)]; h.hair = HHAIR[Math.floor(Math.pow(r(), 2.2) * HHAIR.length)];
  if (kind === 0) { h.top = col(KAMEEZ); h.bot = r() < .7 ? h.top.clone() : col(KAMEEZ); h.acc = col(['#ffffff', '#f2efe6', '#2a2a2a', '#5a4a3a', '#8a2a2a']); h.opt = (r() < .55 ? 1 : 0) | (r() < .5 ? 16 : 0) | (r() < .22 ? 2 : 0); }
  else if (kind === 1) { h.top = col(SHIRT); h.bot = col(TROUSER); h.acc = col(['#2a2a2a']); h.opt = (r() < .3 ? 1 : 0) | (r() < .45 ? 16 : 0); }
  else { h.top = col(SUIT_F); h.bot = r() < .6 ? h.top.clone().multiplyScalar(.85) : col(['#f2efe6', '#1a1a1a', '#ffffff', '#f6d7c3']); h.acc = r() < .5 ? h.top.clone().lerp(new THREE.Color('#ffffff'), .4) : col(ACC_F); h.opt = (r() < .5 ? 4 : 8); }
  Object.assign(h, o); HUM.list.push(h); return h;
}
function freeHuman(h) { if (!h || h.dead_) return; h.dead_ = true; const i = HUM.list.indexOf(h); if (i >= 0) HUM.list.splice(i, 1); HUM.free.push(h.row); }
const _hq = new THREE.Quaternion(), _hv = new THREE.Vector3(), _hs = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hup = new THREE.Vector3(0, 1, 0);
function updateHumans(t) {
  if (!HUM.ready) return;
  const cx = camera.position.x, cz = camera.position.z, counts = new Array(12).fill(0);
  let maxRow = 0;
  for (const h of HUM.list) {
    if (!h.vis) continue;
    const d = Math.hypot(h.x - cx, h.z - cz); if (d > 240) continue;
    if (h.M) matsToRow(h.M, h.row); else { if (d > 60 && h.lastPose && (h.row + Math.floor(t * 30)) % 2) {} else { if (h.kind >= 3) { poseAnimal(h, t); poseToRow(HA, HRO, h.row, AN[h.kind].piv, AN_PAR); } else { posePed(h, t); poseToRow(HA, HRO, h.row); } h.lastPose = 1; } }
    const lod = d > 55 ? 1 : 0, im = (lod ? HUM.low : HUM.meshes)[h.kind], ci = h.kind + lod * 6, i = counts[ci]; if (i >= im.userData.cap) continue; counts[ci]++;
    if (h.ragdoll) _hm.identity(); else { _hq.setFromAxisAngle(_hup, h.yaw); if (h.q) _hq.premultiply(h.q); _hm.compose(_hv.set(h.x, h.y, h.z), _hq, _hs.set(h.scale, h.scale, h.scale)); }
    im.setMatrixAt(i, _hm);
    const at = im.userData.at;
    at.iA.setXYZW(i, h.skin.r, h.skin.g, h.skin.b, h.row); at.iB.setXYZW(i, h.top.r, h.top.g, h.top.b, h.opt); at.iC.setXYZW(i, h.bot.r, h.bot.g, h.bot.b, 0);
    at.iD.setXYZW(i, h.hair.r, h.hair.g, h.hair.b, 0); at.iE.setXYZW(i, h.acc.r, h.acc.g, h.acc.b, 0);
    maxRow = Math.max(maxRow, h.row);
  }
  for (let k = 0; k < 12; k++) {
    const im = (k >= 6 ? HUM.low : HUM.meshes)[k % 6]; im.count = counts[k];
    if (counts[k]) { im.instanceMatrix.needsUpdate = true; for (const a of Object.values(im.userData.at)) a.needsUpdate = true; }
  }
  boneTex.needsUpdate = true;
}
