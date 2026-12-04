/* ================= real 3D models from Sketchfab (CC-BY, credited in Pause → Credits) ================= */
// Optimised glTF files in models/ (meshopt geometry, webp textures, real-world size, facing +z, wheels on y = 0).
// They replace the hand-built rickshaws, cars, trucks, trees and palms as soon as each one finishes loading, so
// the game starts at once and gets better-looking over the first few seconds.
const GLB = {};
const GLB_SPEC = {
  rick: { use: ['rick', 'rick2'] }, corolla: { use: ['corolla'], tint: /Default_Material_0/ }, city: { use: ['city'], tint: /^Body$/ },
  hiace: { use: ['hiace'] }, bolan: { use: ['bolan'], tint: /S_Boya/ }, cultus: { use: ['cultus'] }, ravi: { use: ['ravi'] },
  truckorange: { use: ['truck', 'truck2'] }, mehran: { use: ['mehran'], tint: /^Material_3$/ }, alto: { use: ['alto'] }, civic: { use: ['civic'], tint: /^Material\.001$/ },
  corolla2: { use: ['corolla2'], tint: /^main_paint/ }, lc100: { use: ['landcruiser'], tint: /^Color_04$/ }, fortuner: { use: ['fortuner'], tint: /^Exterior\.1$/ }, hilux: { use: ['hilux'] }, palm: { palm: 1 }, treeA: { tree: 0 }, treeB: { tree: 1 }, acunit: { prop: 'ac' }, stool: { prop: 'stool' },
};
const MODEL_CREDITS = [
  ['Autorikshaw - Indian Tuk Tuk', 'bhagathartworks'], ['Toyota Corola', 'danieljorge435'], ['Honda City 2017', 'dewa'], ['2005 Toyota Hiace', 'DisneyCars'],
  ['Suzuki Carry kei truck low poly', 'bean(alwayshasbean)'], ['Suzuki Carry Minivan', 'ProPolyModels'], ['Suzuki Cultus 3D Car Model', 'Saad Khalid'], ['Pakistani Truck', 'Sba Stuff'],
  ['Maruti 800 lowpoly', 'Titan Settan'], ['2017 Suzuki Alto Works', 'DisneyCars'], ['honda civic low poly', 'klebermanto2016'], ['2014 Toyota Corolla E180', 'Armored Wave'],
  ['Toyota Land Cruiser 100 series', 'mavogen1'], ['2015 Toyota Fortuner', 'BHP3D'], ['Toyota Hilux Low Poly', 'sebodeweb'], ['Coconut Tree Low poly', 'Nodeaxis Interactive'], ['Tree low poly lowpoly', '00amza'], ['Plastic chair', 'iperbole'], ['Lowpoly Air Conditioner Outdoor Unit', 'qb'],
];
// quantised (int16, normalised) attributes become plain floats so the geometry can be moved and dented
function floatGeometry(src, matrix) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const a = src.getAttribute(name); if (!a) continue; const n = a.count, s = a.itemSize, out = new Float32Array(n * s);
    for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) out[i * s + k] = k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i);
    g.setAttribute(name, new THREE.BufferAttribute(out, s));
  }
  if (src.index) g.setIndex(Array.from(src.index.array));
  if (matrix) g.applyMatrix4(matrix);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.computeBoundingSphere(); return g;
}
function glbMaterial(m, tint) {
  if (tint) { const p = new THREE.MeshPhysicalMaterial({ map: m.map || null, color: 0xffffff, roughness: .3, metalness: .35, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: curEnv ? curEnv.env * 1.2 : 1 }); p.name = m.name; STD.push(p); return p; }
  const mt = m.isMeshStandardMaterial ? m : new THREE.MeshStandardMaterial({ map: m.map || null, color: m.color || 0xffffff });
  if (mt.transparent || mt.alphaTest > 0) { mt.transparent = false; mt.alphaTest = Math.max(mt.alphaTest, .45); mt.depthWrite = true; mt.side = THREE.DoubleSide; }
  if (tint) mt.color.set(0xffffff);
  if (mt.map) mt.map.anisotropy = ANISO;
  mt.envMapIntensity = curEnv ? curEnv.env : .8; STD.push(mt); return mt;
}
function loadModels() {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  for (const name of Object.keys(GLB_SPEC)) {
    L.load('models/' + name + '.json', g => { try { prepGLB(name, g); } catch (e) { console.warn('model ' + name + ': ' + e.message); } }, undefined, () => {});
    if (GLB_SPEC[name].use && !/^(ravi|mehran)$/.test(name)) L.load('models/' + name + '_lod.json', g => { try { prepLOD(name, g); } catch (e) { console.warn('lod ' + name + ': ' + e.message); } }, undefined, () => {});
  }
}
function prepGLB(name, g) {
  const spec = GLB_SPEC[name], parts = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material]; const tint = !!(spec.tint && spec.tint.test(mats[0].name || '')); parts.push({ geo: floatGeometry(o.geometry, o.matrixWorld), mat: glbMaterial(mats[0], tint), tint, name: mats[0].name || '' }); });
  GLB[name] = { parts: spec.use ? mergeParts(parts) : parts };
  if (spec.use) for (const id of spec.use) attachGLB(id, name);
  if (spec.tree !== undefined || spec.palm) glbTrees(name, spec);
  if (spec.prop) { for (const ch of chunks.values()) chunkProps(ch); if (name === 'stool') eatsUseStoolModel(); }
}
// all untextured, unpainted parts of a model become one vertex-coloured mesh: a car is then 3-6 draw calls, not 30
function mergeParts(parts) {
  const flat = parts.filter(p => !p.tint && !p.mat.map), keep = parts.filter(p => p.tint || p.mat.map); if (flat.length < 2) return parts;
  let nv = 0, ni = 0; for (const p of flat) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni); let vo = 0, io = 0, rough = 0, metal = 0;
  for (const p of flat) {
    const g = p.geo, Pa = g.attributes.position, Na = g.attributes.normal, n = Pa.count, c = p.mat.color || new THREE.Color(1, 1, 1);
    pos.set(Pa.array, vo * 3); nor.set(Na.array, vo * 3); for (let i = 0; i < n; i++) { col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b; }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; else for (let i = 0; i < n; i++) idx[io++] = vo + i;
    rough += (p.mat.roughness ?? .5) * n; metal += (p.mat.metalness ?? 0) * n; vo += n;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: clamp(rough / nv, .25, .9), metalness: clamp(metal / nv, 0, .5), envMapIntensity: curEnv ? curEnv.env : .8 }); STD.push(mat);
  return [...keep, { geo: g, mat, tint: false, name: 'merged' }];
}
// light distance version of a car (about 2,500 triangles), drawn beyond 70 m
function prepLOD(name, g) {
  const spec = GLB_SPEC[name], parts = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => { if (!o.isMesh) return; const m0 = Array.isArray(o.material) ? o.material[0] : o.material, tint = !!(spec.tint && spec.tint.test(m0.name || '')); parts.push({ geo: floatGeometry(o.geometry, o.matrixWorld), mat: glbMaterial(m0, tint), tint, name: m0.name || '' }); });
  const lp = mergeParts(parts);
  for (const id of spec.use) { const m = MODELS[id]; if (!m) continue; m.lodMeshes = lp.map(p => { const im = new THREE.InstancedMesh(p.geo, p.mat, m.cap); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (p.tint) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.cap * 3).fill(1), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); } scene.add(im); return [p.tint ? 'paint' : 'glb', im]; }); }
}
// a traffic model drawn from the downloaded parts instead of the hand-built ones
function attachGLB(id, name) {
  const m = MODELS[id]; if (!m) return;
  if (m.built) for (const [, im] of m.meshes) { scene.remove(im); im.dispose(); }
  m.make = null; m.wstyle = null; m.glb = name; m.meshes = []; m.built = true;
  for (const p of GLB[name].parts) {
    const im = new THREE.InstancedMesh(p.geo, p.mat, m.cap); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (p.tint) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.cap * 3).fill(1), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    scene.add(im); m.meshes.push([p.tint ? 'paint' : 'glb', im]);
  }
}
// the player's own copy (its own geometry so it can be dented, its own paint)
function glbGroup(name, col) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  for (const p of GLB[name].parts) { let mt = p.mat; if (p.tint && col) { mt = p.mat.clone(); mt.color.copy(col); } const mesh = new THREE.Mesh(p.geo.clone(), mt); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); }
  return g;
}
// trees and palms: swap the leaf-card stand-ins for the real models
const GTREE = { on: false, ims: [], palm: false };
function glbTrees(name, spec) {
  const P = GLB[name].parts;
  if (spec.palm) { const trunk = P.find(p => !/leaf/i.test(p.name)) || P[0], leaf = P.find(p => /leaf/i.test(p.name)) || P[1] || P[0]; palmTrunks.geometry = trunk.geo; palmTrunks.material = trunk.mat; palmTops.geometry = leaf.geo; palmTops.material = leaf.mat; palmTops.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf.mat.map, alphaTest: .45 }); GTREE.palm = true; return; }
  const p = P[0], im = new THREE.InstancedMesh(p.geo, p.mat, treeCans.instanceMatrix.count); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
  im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: p.mat.map, alphaTest: .45 }); scene.add(im);
  GTREE.ims[spec.tree] = im;
  if (GTREE.ims[0] && GTREE.ims[1] && !GTREE.on) { GTREE.on = true; lifeDirty = true; lifeAt = -1e9; }
}
const greensGLB = ['#ffffff', '#eef6e6', '#f4f1e4', '#e4eedb', '#f8f8ee', '#e9f0e0'].map(h => new THREE.Color(h));
// per-chunk props from the downloaded models: AC units on the walls
function chunkProps(ch) {
  if (!ch.ac || !ch.ac.length || ch.props || !GLB.acunit) return;
  const p = GLB.acunit.parts[0], n = ch.ac.length / 4, im = new THREE.InstancedMesh(p.geo, p.mat, n);
  for (let i = 0; i < n; i++) { _m4.compose(_p.set(ch.ac[i * 4], ch.ac[i * 4 + 1], ch.ac[i * 4 + 2]), _q.setFromAxisAngle(_s.set(0, 1, 0), ch.ac[i * 4 + 3]), _s.set(1, 1, 1)); im.setMatrixAt(i, _m4); }
  im.castShadow = true; im.receiveShadow = true; im.matrixAutoUpdate = false; im.computeBoundingSphere(); scene.add(im); ch.props = [im];
}
