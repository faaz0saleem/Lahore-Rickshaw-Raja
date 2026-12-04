/* ================= damage, smoke and fire ================= */
// Hard hits dent the body where they land, break lamps, cost engine power and pull the steering; a hurt engine
// smokes (grey, then black) and finally dies in flames. Traffic cars take damage too and limp or stop.
const FX = { max: 700, n: 0, parts: [] };
function smokeTex() {
  const [c, x] = cnv(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const id = x.getImageData(0, 0, 64, 64); for (let i = 3; i < id.data.length; i += 4) id.data[i] *= .75 + Math.random() * .25; x.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); return t;
}
function buildFX() {
  const g = new THREE.BufferGeometry(), N = FX.max;
  FX.pos = new Float32Array(N * 3); FX.siz = new Float32Array(N); FX.alp = new Float32Array(N); FX.col = new Float32Array(N * 3); FX.add = new Float32Array(N);
  g.setAttribute('position', new THREE.BufferAttribute(FX.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('size', new THREE.BufferAttribute(FX.siz, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('alpha', new THREE.BufferAttribute(FX.alp, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(FX.col, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('glow', new THREE.BufferAttribute(FX.add, 1).setUsage(THREE.DynamicDrawUsage));
  FX.mat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: smokeTex() }, uScale: { value: 400 } },
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 col; attribute float glow; varying float vA; varying vec3 vC; varying float vG; uniform float uScale;\nvoid main() { vA = alpha; vC = col; vG = glow; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D tex; varying float vA; varying vec3 vC; varying float vG;\nvoid main() { float a = texture2D(tex, gl_PointCoord).a * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * (1.0 + vG * 3.0), a); }',
    transparent: true, depthWrite: false,
  });
  FX.pts = new THREE.Points(g, FX.mat); FX.pts.frustumCulled = false; FX.pts.renderOrder = 5; scene.add(FX.pts);
}
function emitFX(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a0, glow = 0) {
  if (FX.parts.length >= FX.max) FX.parts.shift();
  FX.parts.push({ x, y, z, vx, vy, vz, age: 0, life, s0, s1, r, g, b, a0, glow });
}
function updateFX(dt) {
  if (!FX.pts) return;
  FX.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  const ps = FX.parts; let w = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]; p.age += dt; if (p.age >= p.life) continue;
    p.vy += (p.glow ? 1.6 : .22) * dt; const drag = Math.exp(-dt * .8); p.vx *= drag; p.vz *= drag; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    ps[w++] = p;
  }
  ps.length = w;
  for (let i = 0; i < w; i++) {
    const p = ps[i], f = p.age / p.life;
    FX.pos[i * 3] = p.x; FX.pos[i * 3 + 1] = p.y; FX.pos[i * 3 + 2] = p.z; FX.siz[i] = lerp(p.s0, p.s1, Math.sqrt(f));
    FX.alp[i] = p.a0 * (f < .15 ? f / .15 : 1 - (f - .15) / .85); FX.col[i * 3] = p.r; FX.col[i * 3 + 1] = p.g; FX.col[i * 3 + 2] = p.b; FX.add[i] = p.glow * (1 - f);
  }
  const g = FX.pts.geometry; g.setDrawRange(0, w); for (const k of ['position', 'size', 'alpha', 'col', 'glow']) g.attributes[k].needsUpdate = true;
}
// engine smoke for any damaged vehicle at (x, y, z)
function smokeFrom(x, y, z, dmg, dt, wind = .4) {
  if (dmg < .38) return;
  const rate = (dmg - .3) * 26, dark = clamp((dmg - .45) / .45, 0, 1);
  let k = rate * dt; while (k > 0) { if (Math.random() < k) { const c = lerp(.62, .05, dark) + Math.random() * .05; emitFX(x + mr(-.15, .15), y, z + mr(-.15, .15), mr(-.35, .35) + wind * .5, mr(.25, .7), mr(-.35, .35), mr(2.4, 3.8), .45, mr(2.2, 3.6), c, c * .98, c * .95, lerp(.45, .85, dark)); } k -= 1; }
  if (dmg > .95) { let f = 18 * dt; while (f > 0) { if (Math.random() < f) emitFX(x + mr(-.25, .25), y - .05, z + mr(-.25, .25), mr(-.2, .2), mr(1.2, 2.4), mr(-.2, .2), mr(.35, .7), .5, .15, 1, mr(.35, .55), .08, .9, 1); f -= 1; } }
}
/* ---- the player's vehicle takes dents ---- */
P.dmg = 0; P.pull = 0; P.lampsOut = false;
function rememberShape(group) {
  group.traverse(o => { if (o.isMesh && !o.userData.orig && o.geometry.attributes.position) { o.userData.orig = o.geometry.attributes.position.array.slice(); if (o.geometry.attributes.color) o.userData.origCol = o.geometry.attributes.color.array.slice(); } });
}
function restoreShape(group) {
  group.traverse(o => { if (o.isMesh && o.userData.orig) { o.geometry.attributes.position.array.set(o.userData.orig); o.geometry.attributes.position.needsUpdate = true; if (o.userData.origCol) { o.geometry.attributes.color.array.set(o.userData.origCol); o.geometry.attributes.color.needsUpdate = true; } o.geometry.computeVertexNormals(); } });
}
const _dv = new THREE.Vector3(), _dl = new THREE.Vector3(), _dinv = new THREE.Matrix4();
function dentGroup(group, worldPt, worldDir, amount, radius = .7) {
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || !o.userData.orig || o.userData.noDent) return;
    _dinv.copy(o.matrixWorld).invert(); _dl.copy(worldPt).applyMatrix4(_dinv);
    const dir = _dv.copy(worldDir).transformDirection(_dinv), pos = o.geometry.attributes.position, A = pos.array, O = o.userData.orig;
    const col = o.geometry.attributes.color, glowMesh = o.material === MAT.glow; let hit = false;
    for (let i = 0; i < A.length; i += 3) {
      const dx = A[i] - _dl.x, dy = A[i + 1] - _dl.y, dz = A[i + 2] - _dl.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > radius) continue;
      const f = Math.pow(1 - d / radius, 1.6) * amount * (.75 + Math.random() * .5);
      A[i] += dir.x * f; A[i + 1] += dir.y * f * .4; A[i + 2] += dir.z * f;
      const ox = A[i] - O[i], oy = A[i + 1] - O[i + 1], oz = A[i + 2] - O[i + 2], ol = Math.hypot(ox, oy, oz); if (ol > .24) { A[i] = O[i] + ox / ol * .24; A[i + 1] = O[i + 1] + oy / ol * .24; A[i + 2] = O[i + 2] + oz / ol * .24; }
      if (glowMesh && col && d < radius * .8) { col.array[i] *= .15; col.array[i + 1] *= .15; col.array[i + 2] *= .15; }
      hit = true;
    }
    if (hit) { pos.needsUpdate = true; o.geometry.computeVertexNormals(); if (glowMesh && col) col.needsUpdate = true; }
  });
}
function damagePlayer(impact, off, nx, nz) {
  if (impact < 2.4) return;
  const add = Math.min(.45, (impact - 2.2) * .028);
  P.dmg = Math.min(1, P.dmg + add);
  if (P.dmg > .3 && !P.pull) P.pull = (Math.random() < .5 ? -1 : 1);
  const fx = Math.sin(P.h), fz = Math.cos(P.h), R0 = .8;
  const wp = new THREE.Vector3(P.x + fx * off - nx * R0 * .7, .75, P.z + fz * off - nz * R0 * .7), wd = new THREE.Vector3(nx, 0, nz);
  if (P.veh) dentGroup(P.veh, wp, wd, Math.min(.2, impact * .016), .75);
  if (off > 0 && impact > 6.5) P.lampsOut = true;
  if (P.dmg > .6 && Math.random() < .5) say('Raja', P.dmg > .9 ? 'Engine gaya! Bahar niklo.' : 'Gaari ka bura haal hai.', P.dmg > .9 ? 'The engine is dying. Get it repaired.' : 'She is badly damaged. Repair her in Pause.');
  updateDamageHud();
}
function repairPlayer() {
  if (P.veh) restoreShape(P.veh); P.dmg = 0; P.pull = 0; P.lampsOut = false; updateDamageHud();
}
function damageTraffic(v, impact) {
  v.dmg = Math.min(1, (v.dmg || 0) + Math.max(0, impact - 2) * .05);
  if (impact > 4) v.col.multiplyScalar(.9);
  if (v.dmg > .8) { v.parked = true; v.speed = 0; }
  else if (v.dmg > .45) v.target = Math.min(v.target, 4);
}
function updateDamage(dt) {
  if ((state === 'play' || state === 'photo') && P.veh) {
    const fx = Math.sin(P.h), fz = Math.cos(P.h), back = P.engineBack ? -1 : 1;
    smokeFrom(P.x + fx * back * (P.engineZ || .9), P.engineY || .9, P.z + fz * back * (P.engineZ || .9), P.dmg, dt);
  }
  for (const v of traffic) if (v.dmg > .38 && Math.hypot(v.x - P.x, v.z - P.z) < 160) smokeFrom(v.x + Math.sin(v.h) * v.T.len * .38, 1.0, v.z + Math.cos(v.h) * v.T.len * .38, v.dmg, dt);
  updateFX(dt);
}
function updateDamageHud() {
  const el = $('dmgBar'); if (!el) return; const pct = Math.round(P.dmg * 100);
  el.hidden = pct < 3; el.querySelector('i').style.width = pct + '%'; el.querySelector('i').style.background = P.dmg > .7 ? 'var(--rose)' : P.dmg > .4 ? 'var(--marigold)' : 'var(--leaf)';
  el.querySelector('b').textContent = pct + '%';
  const rb = $('repairBtn'); if (rb) { rb.hidden = pct < 3; rb.textContent = `Repair for Rs ${repairCost()}`; rb.disabled = money < repairCost(); }
}
const repairCost = () => Math.max(100, Math.round(P.dmg * 900 / 50) * 50);
