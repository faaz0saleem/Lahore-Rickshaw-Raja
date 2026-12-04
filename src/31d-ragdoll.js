/* ================= ragdolls and blood ================= */
// A person hit hard enough becomes a 15-point verlet ragdoll seeded from their exact pose and the car's velocity;
// they are scooped onto the bonnet, tumble, and settle. Blood flies as droplets, splats where it lands, and pools.
const RAGS = [];
const RJ = { PEL: 0, CHS: 1, HED: 2, LSH: 3, LEL: 4, LHA: 5, RSH: 6, REL: 7, RHA: 8, LHP: 9, LKN: 10, LFT: 11, RHP: 12, RKN: 13, RFT: 14 };
// rest-pose sample points and the bone that carries each one
const RPTS = [[[0, .95, 0], HB.PEL], [[0, 1.3, -.02], HB.CHS], [[0, 1.6, .01], HB.HED], [HPIV[HB.LUA], HB.LUA], [HPIV[HB.LFA], HB.LFA], [[.214, .79, -.02], HB.LFA], [HPIV[HB.RUA], HB.RUA], [HPIV[HB.RFA], HB.RFA], [[-.214, .79, -.02], HB.RFA],
  [HPIV[HB.LTH], HB.LTH], [HPIV[HB.LSH], HB.LSH], [HPIV[HB.LFT], HB.LFT], [HPIV[HB.RTH], HB.RTH], [HPIV[HB.RSH], HB.RSH], [HPIV[HB.RFT], HB.RFT]];
const RCON = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [1, 6], [6, 7], [7, 8], [3, 6], [0, 9], [0, 12], [9, 12], [9, 10], [10, 11], [12, 13], [13, 14], [3, 9], [6, 12], [3, 12], [6, 9], [2, 3], [2, 6]];
const RRAD = [.12, .13, .11, .07, .05, .05, .07, .05, .05, .08, .06, .06, .08, .06, .06];
// bones driven by particle frames: [bone, reference particle, axis from, axis to, side from, side to]
const RBONES = [[HB.PEL, 0, 0, 1, 9, 12], [HB.SPN, 0, 0, 1, 9, 12], [HB.CHS, 1, 0, 1, 3, 6], [HB.HED, 2, 1, 2, 3, 6],
  [HB.LUA, 3, 3, 4, 3, 6], [HB.LFA, 4, 4, 5, 3, 6], [HB.RUA, 6, 6, 7, 3, 6], [HB.RFA, 7, 7, 8, 3, 6],
  [HB.LTH, 9, 9, 10, 9, 12], [HB.LSH, 10, 10, 11, 9, 12], [HB.LFT, 11, 10, 11, 9, 12], [HB.RTH, 12, 12, 13, 9, 12], [HB.RSH, 13, 13, 14, 9, 12], [HB.RFT, 14, 13, 14, 9, 12]];
const RREST = RPTS.map(r => r[0]);
const _rm = new THREE.Matrix4(), _rv = new THREE.Vector3(), _rq = new THREE.Quaternion(), _rs = new THREE.Vector3();
function jointWorld(h) {
  // world positions of the sample points from the person's current bone matrices
  _rq.setFromAxisAngle(_hup, h.yaw); _rm.compose(_rv.set(h.x, h.y, h.z), _rq, _rs.set(h.scale, h.scale, h.scale));
  const off = h.row * NB * 12, out = [];
  for (const [p, b] of RPTS) {
    const o = off + b * 12, x = p[0], y = p[1], z = p[2];
    const lx = boneArr[o] * x + boneArr[o + 1] * y + boneArr[o + 2] * z + boneArr[o + 3], ly = boneArr[o + 4] * x + boneArr[o + 5] * y + boneArr[o + 6] * z + boneArr[o + 7], lz = boneArr[o + 8] * x + boneArr[o + 9] * y + boneArr[o + 10] * z + boneArr[o + 11];
    _v.set(lx, ly, lz).applyMatrix4(_rm); out.push([_v.x, _v.y, _v.z]);
  }
  return out;
}
function frameOf(ax, ay, az, sx, sy, sz, M, o) { // orthonormal basis: X = side, Y = axis
  let l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
  const d = sx * ax + sy * ay + sz * az; sx -= ax * d; sy -= ay * d; sz -= az * d; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
  const zx = sy * az - sz * ay, zy = sz * ax - sx * az, zz = sx * ay - sy * ax;
  M[o] = sx; M[o + 1] = ax; M[o + 2] = zx; M[o + 3] = sy; M[o + 4] = ay; M[o + 5] = zy; M[o + 6] = sz; M[o + 7] = az; M[o + 8] = zz; // columns: side, axis, z
}
const _fr = new Float32Array(9), _fr0 = new Float32Array(9);
function ragToMats(r) {
  const p = r.p, s = r.s, M = r.h.M || (r.h.M = new Float32Array(NB * 12));
  for (const [b, ref, a0, a1, s0, s1] of RBONES) {
    // rest frame (from rest points, the axis direction may be "down" for limbs)
    const R0 = RREST, P0 = R0[a0], P1 = R0[a1], S0 = R0[s0], S1 = R0[s1];
    frameOf(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2], S1[0] - S0[0], S1[1] - S0[1], S1[2] - S0[2], _fr0, 0);
    frameOf(p[a1 * 3] - p[a0 * 3], p[a1 * 3 + 1] - p[a0 * 3 + 1], p[a1 * 3 + 2] - p[a0 * 3 + 2], p[s1 * 3] - p[s0 * 3], p[s1 * 3 + 1] - p[s0 * 3 + 1], p[s1 * 3 + 2] - p[s0 * 3 + 2], _fr, 0);
    // R = F * F0^T  (both column-major 3x3 stored as columns side, axis, z in rows of 3)
    const o = b * 12;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      let v = 0; for (let k = 0; k < 3; k++) v += _fr[i * 3 + k] * _fr0[j * 3 + k];
      M[o + i * 4 + j] = v * s;
    }
    const rr = R0[ref]; // translation: maps the rest reference point to the particle
    for (let i = 0; i < 3; i++) M[o + i * 4 + 3] = p[ref * 3 + i] - (M[o + i * 4] * rr[0] + M[o + i * 4 + 1] * rr[1] + M[o + i * 4 + 2] * rr[2]);
  }
}
function makeRagdoll(h, vx, vz, hitBy) {
  const pts = jointWorld(h), n = pts.length, p = new Float32Array(n * 3), q = new Float32Array(n * 3);
  const sp = Math.hypot(vx, vz), up = Math.min(5, sp * .35 + 1.5);
  for (let i = 0; i < n; i++) {
    p[i * 3] = pts[i][0]; p[i * 3 + 1] = pts[i][1]; p[i * 3 + 2] = pts[i][2];
    const low = 1 - clamp(pts[i][1] / 1.6, 0, 1); // legs are swept faster than the head: the body tips over the bonnet
    const k = .45 + low * .5, dt = 1 / 60;
    q[i * 3] = p[i * 3] - vx * k * dt; q[i * 3 + 1] = p[i * 3 + 1] - up * (.6 + low * .5) * dt; q[i * 3 + 2] = p[i * 3 + 2] - vz * k * dt;
  }
  const rest = RCON.map(([a, b]) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]));
  const s0 = h.scale; h.scale = 1; h.yaw = 0; h.ragdoll = true; h.mode = 'rag'; h.vis = true; h.x = p[0]; h.z = p[2];
  const r = { h, p, q, rest, s: s0, t: 0, still: 0, hitBy, pool: null, bleed: settings.blood !== false };
  RAGS.push(r); ragToMats(r); return r;
}
function stepRagdoll(r, dt) {
  const p = r.p, q = r.q, n = p.length / 3, g = 9.81 * dt * dt;
  let moving = 0;
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], rad = RRAD[i] * r.s;
    let vx = x - q[i * 3], vy = y - q[i * 3 + 1], vz = z - q[i * 3 + 2];
    const onGround = y <= rad + .002; if (onGround) { vx *= .82; vz *= .82; }
    vx *= .998; vy *= .998; vz *= .998;
    q[i * 3] = x; q[i * 3 + 1] = y; q[i * 3 + 2] = z;
    p[i * 3] = x + vx; p[i * 3 + 1] = y + vy - g; p[i * 3 + 2] = z + vz;
    moving += Math.abs(vx) + Math.abs(vy) + Math.abs(vz);
  }
  // the car that hit them: an oriented box with a bonnet and a roof
  const hb = r.hitBy;
  if (hb && r.t < 2.5) {
    const cs = Math.cos(hb.h()), sn = Math.sin(hb.h()), cx = hb.x(), cz = hb.z(), L2 = hb.L / 2, W2 = hb.W / 2, vel = hb.vel();
    for (let i = 0; i < n; i++) {
      const dx = p[i * 3] - cx, dz = p[i * 3 + 2] - cz, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, y = p[i * 3 + 1];
      if (Math.abs(lx) > W2 + .05 || Math.abs(lz) > L2 + .05) continue;
      const top = lz > L2 - hb.hoodLen ? hb.hood : hb.roof;
      if (y > top + .05) continue;
      const penTop = top + .05 - y, penFront = L2 + .05 - lz, penSide = W2 + .05 - Math.abs(lx);
      if (penTop < penFront && penTop < penSide) { p[i * 3 + 1] = top + .05; q[i * 3] = p[i * 3] - vel[0] / 60 * .85; q[i * 3 + 2] = p[i * 3 + 2] - vel[1] / 60 * .85; q[i * 3 + 1] = p[i * 3 + 1] - .02; }
      else if (penFront < penSide) { const fx = Math.sin(hb.h()), fz = Math.cos(hb.h()); p[i * 3] += fx * penFront; p[i * 3 + 2] += fz * penFront; q[i * 3] = p[i * 3] - vel[0] / 60 * 1.05; q[i * 3 + 2] = p[i * 3 + 2] - vel[1] / 60 * 1.05; }
      else { const sx = Math.sign(lx) || 1, ox = cs * sx, oz = -sn * sx; p[i * 3] += ox * penSide; p[i * 3 + 2] += oz * penSide; }
    }
  }
  // constraints, ground and walls
  for (let it = 0; it < 7; it++) {
    for (let c = 0; c < RCON.length; c++) {
      const a = RCON[c][0] * 3, b = RCON[c][1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, f = (d - r.rest[c]) / d * .5;
      p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
    }
    for (let i = 0; i < n; i++) { const rad = RRAD[i] * r.s; if (p[i * 3 + 1] < rad) p[i * 3 + 1] = rad; }
  }
  if (r.t < 4) for (let i = 0; i < n; i += 2) { const o = { x: p[i * 3], z: p[i * 3 + 2] }; collide(o, RRAD[i]); p[i * 3] = o.x; p[i * 3 + 2] = o.z; }
  return moving;
}
function updateRagdolls(dt) {
  const steps = Math.max(1, Math.round(dt * 60));
  for (let k = RAGS.length - 1; k >= 0; k--) {
    const r = RAGS[k]; r.t += dt;
    let mv = 0; for (let s = 0; s < steps; s++) mv = stepRagdoll(r, Math.min(dt / steps, 1 / 45));
    ragToMats(r); r.h.x = r.p[0]; r.h.z = r.p[2]; if (r.player) { P.x = r.p[0]; P.z = r.p[2]; }
    if (mv < .02 * steps) r.still += dt; else r.still = 0;
    if (r.bleed && r.still > .6 && !r.pool) r.pool = addSplat(r.p[3], r.p[5] - 0, .05, true);
    if (r.pool) growPool(r.pool, dt);
    if (r.player && r.t > 2.6) { endPlayerRagdoll(r); RAGS.splice(k, 1); continue; }
    if (r.t > 45 || Math.hypot(r.p[0] - P.x, r.p[2] - P.z) > 260) { if (!r.player) { r.h.ragdoll = false; r.h.M = null; freeHuman(r.h); if (r.ped) { r.ped.dead = false; r.ped.h = null; r.ped.e = -1; } } RAGS.splice(k, 1); }
  }
  updateBlood(dt);
}
/* ---- blood ---- */
const DROPS = []; let splatMesh = null, splatN = 0; const SPLATS = [];
function splatTex() {
  const S = 256, [c, x] = cnv(S, S);
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 128 + 64, oy = Math.floor(k / 2) * 128 + 64;
    for (let i = 0; i < (k === 3 ? 1 : 7); i++) {
      const r = k === 3 ? 52 : rr(6, 24), a = rr(0, 6.28), d = k === 3 ? 0 : rr(0, 34), cx2 = ox + Math.cos(a) * d, cy2 = oy + Math.sin(a) * d;
      const g = x.createRadialGradient(cx2, cy2, 0, cx2, cy2, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.7, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); for (let t = 0; t <= 6.3; t += .3) { const rr2 = r * (.78 + rnd() * .3); x.lineTo(cx2 + Math.cos(t) * rr2, cy2 + Math.sin(t) * rr2); } x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); return t;
}
function buildBlood() {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const uvo = new THREE.InstancedBufferAttribute(new Float32Array(400 * 2), 2); g.setAttribute('uvo', uvo);
  const mat = new THREE.MeshStandardMaterial({ alphaMap: splatTex(), color: new THREE.Color('#3a0303'), roughness: .18, metalness: .1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uvo;').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_ALPHAMAP\nvAlphaMapUv = vAlphaMapUv * 0.5 + uvo;\n#endif'); };
  splatMesh = new THREE.InstancedMesh(g, mat, 400); splatMesh.count = 0; splatMesh.frustumCulled = false; splatMesh.receiveShadow = true; splatMesh.userData.noAO = true; scene.add(splatMesh);
}
function addSplat(x, z, size, pool) {
  if (!splatMesh || settings.blood === false) return null;
  const i = splatN % 400; splatN++;
  const s = { i, x, z, size, target: pool ? mr(.75, 1.05) : size, rot: Math.random() * 6.28, pool, t: 0 };
  SPLATS[i] = s; splatMesh.geometry.attributes.uvo.setXY(i, pool ? .5 : (Math.random() < .5 ? 0 : .5), pool ? .5 : (Math.random() < .5 ? 0 : .5)); splatMesh.geometry.attributes.uvo.needsUpdate = true;
  setSplat(s); splatMesh.count = Math.min(400, splatN); return s;
}
function setSplat(s) { _m4.compose(_p.set(s.x, .018 + (s.i % 7) * .0012, s.z), _q.setFromAxisAngle(_s.set(0, 1, 0), s.rot), _s.set(s.size, 1, s.size)); splatMesh.setMatrixAt(s.i, _m4); splatMesh.instanceMatrix.needsUpdate = true; }
function growPool(s, dt) { if (s.size >= s.target) return; s.size = Math.min(s.target, s.size + dt * .09 * (1.2 - s.size / s.target)); setSplat(s); }
function bloodBurst(x, y, z, vx, vz, n) {
  if (settings.blood === false) return;
  for (let k = 0; k < n; k++) DROPS.push({ x, y, z, vx: vx * mr(.2, .55) + mr(-1.6, 1.6), vy: mr(.6, 3.4), vz: vz * mr(.2, .55) + mr(-1.6, 1.6), s: mr(.02, .05) });
}
function updateBlood(dt) {
  for (let k = DROPS.length - 1; k >= 0; k--) {
    const d = DROPS[k]; d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    if (d.y <= .02) { addSplat(d.x, d.z, d.s * mr(2.5, 6), false); DROPS.splice(k, 1); continue; }
    emitFX(d.x, d.y, d.z, 0, 0, 0, .05, d.s * 1.6, d.s * 1.6, .16, .005, .005, 1);
  }
}
// hits: called from the player's vehicle loop
function hitPedestrian(p, relSpeed, vx, vz) {
  const h = p.h; if (!h || h.ragdoll) return;
  const cs = Math.cos(P.h), sn = Math.sin(P.h), rec = P.vehRec || {}, S = rec.id && MODELS[rec.id] ? MODELS[rec.id].spec : null;
  const hb = { x: () => P.x, z: () => P.z, h: () => P.h, vel: () => [P.vx, P.vz], L: rec.L || 2.7, W: rec.W || 1.3, hood: S ? S.hood : .95, roof: S ? S.H : 1.9, hoodLen: S ? S.L * (1 - S.a0) + .3 : .9 };
  const r = makeRagdoll(h, vx, vz, hb); r.ped = p; p.dead = true;
  bloodBurst(h.M ? r.p[3] : P.x, 1.1, h.M ? r.p[5] : P.z, vx, vz, Math.round(18 + relSpeed * 4));
  audio.crash(Math.min(1, relSpeed / 14)); shake = Math.min(1, shake + relSpeed / 20);
  for (const o of peds) if (o !== p && !o.dead && o.h && Math.hypot(o.x - p.x, o.z - p.z) < 30) { o.fear = 3.5; o.fx = (o.x - p.x) / (Math.hypot(o.x - p.x, o.z - p.z) || 1); o.fz = (o.z - p.z) / (Math.hypot(o.x - p.x, o.z - p.z) || 1); }
  if (MS.state === 'ride') { MS.crashes += 2; say(MS.who, 'Ya Allah! Aap ne kya kar diya!', 'Your passenger is horrified.'); }
  else if (Math.random() < .6) say('Bystander', 'Rok! Rok gaari!', 'People are shouting at you to stop.');
}
function checkPedHits() {
  if (P.mode !== 'drive') return;
  const sp = Math.hypot(P.vx, P.vz); if (sp < 2.2) return;
  const fx = Math.sin(P.h), fz = Math.cos(P.h), rec = P.vehRec || {}, L2 = (rec.L || 2.7) / 2 + .25, W2 = (rec.W || 1.3) / 2 + .25;
  for (const p of peds) {
    if (p.dead || p.e < 0 || !p.h) continue;
    const dx = p.x - P.x, dz = p.z - P.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
    const lz = dx * fx + dz * fz, lx = dx * fz - dz * fx; if (Math.abs(lz) > L2 || Math.abs(lx) > W2) continue;
    if (sp > 4) hitPedestrian(p, sp, P.vx, P.vz);
  }
}
// the player on foot can be knocked down too (and gets up again)
function knockPlayer(v) {
  const h = PL.h; if (!h || h.ragdoll || P.mode !== 'foot') return;
  const sp = v.speed, vx = Math.sin(v.h) * sp, vz = Math.cos(v.h) * sp;
  const hb = { x: () => v.x, z: () => v.z, h: () => v.h, vel: () => [Math.sin(v.h) * v.speed, Math.cos(v.h) * v.speed], L: v.T.len, W: v.T.r * 2, hood: 1, roof: 1.5, hoodLen: 1 };
  const r = makeRagdoll(h, vx, vz, hb); r.player = true; r.bleed = false; P.mode = 'down';
  say('Raja', 'Uff! Dekh ke chalao!', 'You were knocked down.');
}
function endPlayerRagdoll(r) {
  const h = r.h; h.ragdoll = false; h.M = null; h.scale = r.s; P.x = r.p[0]; P.z = r.p[2]; SAFE.t = 0; rescueIfInside(0); P.mode = 'foot'; PL.spd = 0; h.vis = true;
}
