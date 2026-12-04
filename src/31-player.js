/* ================= player ================= */
const P = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, steer: 0, roll: 0, pitch: 0, speed: 0, wheel: 0, crashT: 0 };
let rick, rickWheels = [], passengerMesh, headlight, arrow;
function buildPlayer() {
  rick = new THREE.Group(); rick.rotation.order = 'YXZ';
  const parts = rickshawParts('#1f8a5b', '#1a1a1a', '#f4c430', false, null); parts.artMat = MAT.rickart; rick.add(vehicleMesh(parts));
  const wg = new Batch(); wheelAt(wg, 0, 0, .24, .13); const wgeo = wg.geometry(); wgeo.translate(0, -.24, 0);
  for (const [x, z] of [[0, 1.04], [.62, -.78], [-.62, -.78]]) { const m = new THREE.Mesh(wgeo, MAT.vc); m.position.set(x, .24, z); m.castShadow = true; rick.add(m); rickWheels.push(m); }
  const pb = new Batch(); seatedPerson(pb, .25, .72, -.42, '#e2366f', '#c89270', null); seatedPerson(pb, -.25, .72, -.42, '#f2efe6', '#8c5a3c', null);
  passengerMesh = new THREE.Mesh(pb.geometry(), MAT.vc); passengerMesh.castShadow = true; passengerMesh.visible = false; rick.add(passengerMesh);
  headlight = new THREE.SpotLight(0xfff1d0, 0, 70, .55, .5, 1.6); headlight.position.set(0, 1, 1.2); headlight.target.position.set(0, 0, 14); rick.add(headlight, headlight.target);
  scene.add(rick);
  for (const w of rickWheels) w.userData.noDent = true; passengerMesh.userData.noDent = true;
  P.veh = rick; P.engineBack = true; P.engineZ = 1.45; P.engineY = .55; rememberShape(rick);
  const ag = new THREE.ConeGeometry(.42, 1.1, 14); ag.rotateX(Math.PI / 2);
  arrow = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: new THREE.Color('#f4a91c').multiplyScalar(1.1), fog: false })); arrow.visible = false; scene.add(arrow);
}
function placeOnRoad(x, z, aimX, aimZ) {
  const ne = nearestEdge(x, z, 5, 2) || nearestEdge(x, z, 8, 3); if (!ne) return;
  const e = ne.e; edgeAt(e, clamp(ne.s, 0, R.len[e]), _pe);
  let dx = _pe.dx, dz = _pe.dz; if (aimX !== undefined && (aimX - _pe.x) * dx + (aimZ - _pe.z) * dz < 0) { dx = -dx; dz = -dz; }
  const off = (R.ef[e] & 3) ? 0 : Math.min(R.ew[e] * .25, 3);
  P.x = _pe.x + dz * off; P.z = _pe.z - dx * off; P.h = Math.atan2(dx, dz); P.vx = P.vz = 0; P.steer = 0; P.r = 0; P.ax = 0; P.lift = 0; resetSafe();
  camPos.set(P.x - Math.sin(P.h) * 6.4, 2.8, P.z - Math.cos(P.h) * 6.4); camLook.set(P.x, 1.2, P.z);
}
const keys = { up: 0, down: 0, left: 0, right: 0, hand: 0 };
function collide(o, R2, onHit) {
  const tryS = (x0, z0, x1, z1, r) => {
    const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz; const t = l2 > 1e-9 ? clamp(((o.x - x0) * dx + (o.z - z0) * dz) / l2, 0, 1) : 0;
    const px = x0 + dx * t, pz = z0 + dz * t; let ex = o.x - px, ez = o.z - pz; const d2 = ex * ex + ez * ez, rr2 = R2 + r; if (d2 >= rr2 * rr2) return;
    let d = Math.sqrt(d2); if (d < 1e-5) { ex = -dz; ez = dx; d = Math.hypot(ex, ez) || 1; ex /= d; ez /= d; d = 0; o.x += ex * rr2; o.z += ez * rr2; onHit && onHit(ex, ez); return; }
    o.x += ex / d * (rr2 - d); o.z += ez / d * (rr2 - d); onHit && onHit(ex / d, ez / d);
  };
  for (let gx = Math.floor((o.x - R2 - 6) / SGC); gx <= Math.floor((o.x + R2 + 6) / SGC); gx++) for (let gz = Math.floor((o.z - R2 - 6) / SGC); gz <= Math.floor((o.z + R2 + 6) / SGC); gz++) { const a = SG.get(gx * 100003 + gz); if (a) for (const c of a) tryS(c[0], c[1], c[2], c[3], c[4]); }
  forWallCells(o.x - R2, o.z - R2, o.x + R2, o.z + R2, (S2, i) => tryS(S2[i], S2[i + 1], S2[i + 2], S2[i + 3], .05));
  for (let i = 0; i < nearCols.length; i += 3) { const x = nearCols[i], z = nearCols[i + 1]; if (Math.abs(x - o.x) < 3 && Math.abs(z - o.z) < 3) tryS(x, z, x, z, nearCols[i + 2]); }
  const ec = EATS.cols; for (let i = 0; i < ec.length; i += 3) { const x = ec[i], z = ec[i + 1]; if (Math.abs(x - o.x) < 3 && Math.abs(z - o.z) < 3) tryS(x, z, x, z, ec[i + 2]); }
}
// visit the building walls whose grid cells touch a box (from this chunk and its neighbours)
function forWallCells(ax, az, bx, bz, fn) {
  const c0 = chunkOf((ax + bx) / 2, (az + bz) / 2), ccx = c0 % GX, ccz = Math.floor(c0 / GX);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const X = ccx + dx, Z = ccz + dz; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue; const ch = chunks.get(Z * GX + X); if (!ch || !ch.grid) continue;
    const gnx = ch.gnx, gnz = ch.gnz; if (bx < ch.x0 || ax > ch.x0 + gnx * 16 || bz < ch.z0 || az > ch.z0 + gnz * 16) continue;
    const S2 = ch.segs;
    for (let gx = clamp(Math.floor((ax - ch.x0) / 16), 0, gnx - 1); gx <= clamp(Math.floor((bx - ch.x0) / 16), 0, gnx - 1); gx++)
      for (let gz = clamp(Math.floor((az - ch.z0) / 16), 0, gnz - 1); gz <= clamp(Math.floor((bz - ch.z0) / 16), 0, gnz - 1); gz++)
        for (const i of ch.grid[gz * gnx + gx]) fn(S2, i);
  }
}
// exact line of sight against walls: the fraction of a→b that is clear, backed off by `rad` metres
function rayWalls(ax, az, bx, bz, rad = 0) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-6; let best = 1;
  const test = (x0, z0, x1, z1, r) => {
    const ex = x1 - x0, ez = z1 - z0, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) return;
    const qx = x0 - ax, qz = z0 - az, t = (qx * ez - qz * ex) / den, u = (qx * dz - qz * dx) / den;
    if (u < -.02 || u > 1.02 || t < 0 || t > 1 + (r + rad) / L) return; const tt = Math.max(0, t - (r + rad) / L); if (tt < best) best = tt;
  };
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  for (let gx = Math.floor((x0 - 6) / SGC); gx <= Math.floor((x1 + 6) / SGC); gx++) for (let gz = Math.floor((z0 - 6) / SGC); gz <= Math.floor((z1 + 6) / SGC); gz++) { const a = SG.get(gx * 100003 + gz); if (a) for (const c of a) test(c[0], c[1], c[2], c[3], c[4]); }
  forWallCells(x0 - rad, z0 - rad, x1 + rad, z1 + rad, (S2, i) => test(S2[i], S2[i + 1], S2[i + 2], S2[i + 3], .05));
  return best;
}
// distance from a point to the nearest wall (capped at maxD)
function wallDist(x, z, maxD = 1.5) {
  let best = maxD;
  const seg = (x0, z0, x1, z1, r) => { const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz, t = l2 > 1e-9 ? clamp(((x - x0) * dx + (z - z0) * dz) / l2, 0, 1) : 0, d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - r; if (d < best) best = Math.max(0, d); };
  for (let gx = Math.floor((x - maxD - 6) / SGC); gx <= Math.floor((x + maxD + 6) / SGC); gx++) for (let gz = Math.floor((z - maxD - 6) / SGC); gz <= Math.floor((z + maxD + 6) / SGC); gz++) { const a = SG.get(gx * 100003 + gz); if (a) for (const c of a) seg(c[0], c[1], c[2], c[3], c[4]); }
  forWallCells(x - maxD, z - maxD, x + maxD, z + maxD, (S2, i) => seg(S2[i], S2[i + 1], S2[i + 2], S2[i + 3], .05));
  return best;
}
// is a point inside a building? (every building is a closed outline: count the walls a ray crosses)
let STAMP = 0;
function insideBuilding(x, z) {
  const c0 = chunkOf(x, z), ccx = c0 % GX, ccz = Math.floor(c0 / GX); let cross = 0; STAMP = (STAMP + 1) >>> 0 || 1;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const X = ccx + dx, Z = ccz + dz; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue; const ch = chunks.get(Z * GX + X); if (!ch || !ch.grid) continue;
    if (x > ch.x0 + ch.gnx * 16 || z < ch.z0 || z >= ch.z0 + ch.gnz * 16) continue;
    const S2 = ch.segs, stamp = ch.stamp || (ch.stamp = new Uint32Array(S2.length >> 2)), gz = Math.floor((z - ch.z0) / 16);
    for (let gx = Math.max(0, Math.floor((x - ch.x0) / 16)); gx < ch.gnx; gx++) for (const i of ch.grid[gz * ch.gnx + gx]) {
      if (stamp[i >> 2] === STAMP) continue; stamp[i >> 2] = STAMP;
      const z0 = S2[i + 1], z1 = S2[i + 3]; if ((z0 > z) === (z1 > z)) continue; if (S2[i] + (z - z0) / (z1 - z0) * (S2[i + 2] - S2[i]) > x) cross++;
    }
  }
  return (cross & 1) === 1;
}
/* vehicle dynamics: tyre slip model with load transfer, friction circle, power/drag curve, impulse collisions */
const PH = { m: 470, I: 410, a: 1.02, b: .8, h: .58, B: 7.2, F0: 2900, Pw: 13000, brake: 6200, cd: 1.05, crr: 70 };
Object.assign(P, { r: 0, ax: 0, ay: 0, mu: .95, rough: .006, rollV: 0, pitchV: 0, bounce: 0, bounceV: 0, slip: 0, surfT: 0, lift: 0 });
function surfaceAt() {
  const ne = nearestEdge(P.x, P.z, 8, 0);
  if (ne && ne.d < R.ew[ne.e] / 2 + .5) {
    const sf = (R.ef[ne.e] >> 4) & 7, code = R.ec[ne.e];
    if (sf === 3 || sf === 4) { P.mu = .66; P.rough = .03; } else if (sf === 2 || code === 8 || (code >= 5 && inWalled(P.x, P.z))) { P.mu = .86; P.rough = .016; }
    else { P.mu = code <= 3 ? .97 : .92; P.rough = code <= 3 ? .004 : .01; }
  } else { P.mu = .72; P.rough = .034; }
}
function stepVehicle(dt) {
  const thr = keys.up, brk = keys.down, st = keys.left - keys.right, hb = keys.hand, { m, I, a, b } = PH, g = 9.81, L = a + b;
  const fx = Math.sin(P.h), fz = Math.cos(P.h), lx = fz, lz = -fx;
  const u = P.vx * fx + P.vz * fz, w = P.vx * lx + P.vz * lz, spd = Math.hypot(u, w);
  const sMax = .6 / (1 + Math.max(0, Math.abs(u) - 3) * .06);
  P.steer += clamp(st * sMax + (P.pull || 0) * P.dmg * .07 * Math.min(1, Math.abs(u) / 6) - P.steer, -dt * 2.8, dt * 2.8);
  const d = P.steer, mu = P.mu * (1 - .2 * RAIN.wet); // wet roads: less grip
  let Fzf = Math.max(250, m * g * b / L - m * P.ax * PH.h / L), Fzr = Math.max(250, m * g * a / L + m * P.ax * PH.h / L);
  const capF = mu * Fzf, capR = mu * Fzr;
  let Fdrive = 0, Fbrake = 0;
  if (P.dmg > .7 && Math.random() < dt * 1.6) P.misfire = mr(.12, .35); P.misfire = Math.max(0, (P.misfire || 0) - dt);
  const pw = PH.Pw * (1 - .55 * P.dmg) * (P.dmg > .97 || P.misfire > 0 ? 0 : 1);
  if (thr) { if (u < -.6) Fbrake = PH.brake * .8; else Fdrive = Math.min(PH.F0 * (1 - .3 * P.dmg), pw / Math.max(1.2, Math.abs(u))); }
  if (brk) { if (u > .6) Fbrake = PH.brake; else Fdrive = u < -3.4 ? 0 : -Math.min(1500, 4200 / Math.max(1.2, Math.abs(u))); }
  if (!thr && !brk && Math.abs(u) > .3) Fbrake = 240 + Math.abs(u) * 12;
  const sgn = u >= 0 ? 1 : -1;
  let Fxr = Fdrive - sgn * Fbrake * .42, Fxf = -sgn * Fbrake * .58;
  if (hb) Fxr -= sgn * capR * (Math.abs(u) > .5 ? .75 : 0);
  Fxr = clamp(Fxr, -capR, capR); Fxf = clamp(Fxf, -capF, capF);
  const latR = Math.sqrt(Math.max(capR * capR * (hb ? .22 : 1) - Fxr * Fxr * .6, (capR * .18) ** 2)), latF = Math.sqrt(Math.max(capF * capF - Fxf * Fxf * .6, (capF * .2) ** 2));
  const us = Math.max(Math.abs(u), 1.6);
  const af = Math.atan2(w + a * P.r, us) - d * sgn, ar = Math.atan2(w - b * P.r, us);
  const Fyf = -latF * Math.tanh(PH.B * af), Fyr = -latR * Math.tanh(PH.B * ar);
  const drag = (Math.abs(u) > .05 ? sgn * (PH.cd * u * u + PH.crr) : 0);
  const Fu = Fxr + Fxf * Math.cos(d) - Fyf * Math.sin(d) - drag, Fw = Fyr + Fyf * Math.cos(d) + Fxf * Math.sin(d);
  let Mz = a * (Fyf * Math.cos(d) + Fxf * Math.sin(d)) - b * Fyr;
  P.vx += (Fu * fx + Fw * lx) / m * dt; P.vz += (Fu * fz + Fw * lz) / m * dt; P.r += Mz / I * dt;
  const kin = clamp(1 - spd / 2.2, 0, 1);
  if (kin > 0) { const rk = u * Math.tan(d) / L; P.r = lerp(P.r, rk, kin * Math.min(1, dt * 14)); const u2 = P.vx * fx + P.vz * fz, w2 = (P.vx * lx + P.vz * lz) * Math.exp(-dt * 9 * kin); P.vx = fx * u2 + lx * w2; P.vz = fz * u2 + lz * w2; }
  if (!thr && !brk && spd < .35) { P.vx *= Math.exp(-dt * 12); P.vz *= Math.exp(-dt * 12); P.r *= Math.exp(-dt * 12); }
  P.r *= Math.exp(-dt * .6);
  P.h += P.r * dt; P.x += P.vx * dt; P.z += P.vz * dt;
  P.ax = lerp(P.ax, Fu / m, Math.min(1, dt * 8)); P.ay = lerp(P.ay, Fw / m + u * P.r * 0, Math.min(1, dt * 8));
  P.lat = (Fw / m); P.slip = Math.max(Math.abs(ar), hb && Math.abs(u) > 3 ? .3 : 0) * Math.min(1, spd / 6);
}
function contact(offset, nx, nz, R0, other) {
  const fx = Math.sin(P.h), fz = Math.cos(P.h), dx = fx * offset - nx * R0, dz = fz * offset - nz * R0;
  let vcx = P.vx + P.r * dz, vcz = P.vz - P.r * dx;
  if (other) { vcx -= other.vx; vcz -= other.vz; }
  const vn = vcx * nx + vcz * nz; if (vn >= 0) return 0;
  const inv = 1 / PH.m + (other ? 1 / other.M : 0), rn = dz * nx - dx * nz, jn = -(1 + .18) * vn / (inv + rn * rn / PH.I);
  P.vx += jn * nx / PH.m; P.vz += jn * nz / PH.m; P.r += jn * rn / PH.I;
  const tx = -nz, tz = nx, vt = vcx * tx + vcz * tz, rt = dz * tx - dx * tz; let jt = -vt / (inv + rt * rt / PH.I); jt = clamp(jt, -.55 * jn, .55 * jn);
  P.vx += jt * tx / PH.m; P.vz += jt * tz / PH.m; P.r += jt * rt / PH.I;
  if (other) { other.kick(-(jn * nx + jt * tx) / other.M, -(jn * nz + jt * tz) / other.M, (Math.random() - .5) * jn / other.M * 1.6); }
  return -vn;
}
const VMASS = { car: 1150, rick: 480, bike: 260, truck: 6500 };
function updatePlayer(dt) {
  P.surfT -= dt; if (P.surfT <= 0) { P.surfT = .2; surfaceAt(); }
  const CR = P.crad || .8, CO = P.circ || [.72, -.72];
  const n = clamp(Math.ceil((Math.hypot(P.vx, P.vz) + Math.abs(P.r) * 2) * dt / Math.min(.25, CR * .4)), dt > .03 ? 4 : 3, 30);
  let fx, fz, impact = 0, hit = null;
  for (let k = 0; k < n; k++) {
    stepVehicle(dt / n); fx = Math.sin(P.h); fz = Math.cos(P.h);
    for (const off of CO) {
      const o = { x: P.x + fx * off, z: P.z + fz * off };
      collide(o, CR, (nx, nz) => { const im = contact(off, nx, nz, CR, null); if (im > impact) { impact = im; hit = [off, nx, nz]; } });
      P.x = o.x - fx * off; P.z = o.z - fz * off;
    }
  }
  fx = Math.sin(P.h); fz = Math.cos(P.h);
  rescueIfInside(dt, CO.map(off => [fx * off, fz * off])); bumpStep();
  for (const v of traffic) {
    const vx0 = v.x + (v.ox || 0), vz0 = v.z + (v.oz || 0), vh = v.h + (v.oh || 0);
    for (const c of v.T.circles) {
      const cx = vx0 + Math.sin(vh) * c, cz = vz0 + Math.cos(vh) * c;
      for (const off of CO) {
        const px = P.x + fx * off, pz = P.z + fz * off, dx = px - cx, dz = pz - cz, dd = Math.hypot(dx, dz), Rr = v.T.r + CR;
        if (dd >= Rr || dd < 1e-3) continue;
        const nx = dx / dd, nz = dz / dd, pen = Rr - dd, M = v.mass || VMASS[v.type] || 1000, share = M / (M + PH.m);
        P.x += nx * pen * share; P.z += nz * pen * share; v.ox = (v.ox || 0) - nx * pen * (1 - share); v.oz = (v.oz || 0) - nz * pen * (1 - share);
        const other = { M, vx: Math.sin(vh) * v.speed + (v.kx || 0), vz: Math.cos(vh) * v.speed + (v.kz || 0), kick: (kx, kz, kr) => { v.kx = (v.kx || 0) + kx; v.kz = (v.kz || 0) + kz; v.kr = (v.kr || 0) + kr; v.stun = 1.6; v.speed *= .35; } };
        const im = contact(off, nx, nz, CR, other); if (im > 2.5) damageTraffic(v, im); if (im > impact) { impact = im; hit = [off, nx, nz]; }
      }
    }
  }
  P.x = clamp(P.x, XMIN + 5, XMAX - 5); P.z = clamp(P.z, ZMIN + 5, ZMAX - 5);
  if (impact > 3) crash(impact);
  if (hit && impact > 2.4) damagePlayer(impact, hit[0], hit[1], hit[2]);
  fx = Math.sin(P.h); fz = Math.cos(P.h);
  P.speed = P.vx * fx + P.vz * fz;
  // suspension and body motion: springs driven by real accelerations and road roughness
  const lat = clamp(P.lat || 0, -14, 14), two = Math.max(0, Math.abs(lat) - 6.8);
  P.lift = lerp(P.lift, Math.min(.3, two * .07) * Math.sign(lat), Math.min(1, dt * 5));
  const rollT = clamp(lat * .016, -.16, .16) + P.lift, pitchT = clamp(-P.ax * .013, -.08, .08), wn = 11, z = .42;
  P.rollV += ((rollT - P.roll) * wn * wn - 2 * z * wn * P.rollV) * dt; P.roll += P.rollV * dt;
  P.pitchV += ((pitchT - P.pitch) * wn * wn - 2 * z * wn * P.pitchV) * dt; P.pitch += P.pitchV * dt;
  if (Math.random() < Math.abs(P.speed) * dt * 3) P.bounceV += (Math.random() - .5) * P.rough * Math.min(1, Math.abs(P.speed) / 8) * 60;
  P.bounceV += (-P.bounce * 160 - P.bounceV * 9) * dt; P.bounce += P.bounceV * dt;
  P.crashT = Math.max(0, P.crashT - dt);
  const VG = P.veh || rick, rec = P.vehRec;
  VG.position.set(P.x, (rec ? rec.y0 : .06) + P.bounce + Math.abs(P.lift) * .55, P.z);
  VG.rotation.set(P.pitch + P.bounce * .4, P.h, P.roll + (rec && rec.cat === 'bike' ? -P.steer * clamp(Math.abs(P.speed) / 10, 0, 1) * .5 : 0));
  if (rec) for (const w of rec.wheels) { w.spin = (w.spin || 0) + P.speed * dt / (w.r || .3); if (w.own) { w.mesh.rotation.x = w.spin; if (w.steer) w.mesh.rotation.y = P.steer; } else w.mesh.rotation.set(w.left ? -w.spin : w.spin, (w.left ? Math.PI : 0) + (w.steer ? P.steer : 0), 0); }
  placeAll();
  audio.skid(clamp((P.slip - .12) * 2.4, 0, 1) * (Math.abs(P.speed) > 3 ? 1 : 0) + (two > .5 ? .3 : 0));
}
// if anything ever leaves the player inside a building, put them back where they last stood outside
const SAFE = { x: 0, z: 0, h: 0, ok: false, t: 0, fails: 0 };
function resetSafe() { SAFE.ok = false; SAFE.t = 0; SAFE.fails = 0; }
function rescueIfInside(dt, offs) {
  SAFE.t -= dt; if (SAFE.t > 0) return; SAFE.t = .15;
  let inside = insideBuilding(P.x, P.z); if (!inside && offs) for (const [ox, oz] of offs) if (insideBuilding(P.x + ox, P.z + oz)) { inside = true; break; }
  if (!inside) { SAFE.x = P.x; SAFE.z = P.z; SAFE.h = P.h; SAFE.ok = true; SAFE.fails = 0; return; }
  if (++SAFE.fails > 6) { SAFE.fails = 0; SAFE.ok = false; const ne = nearestEdge(P.x, P.z, 60, 0); if (ne) { edgeAt(ne.e, clamp(ne.s, 0, R.len[ne.e]), _pe); P.x = _pe.x; P.z = _pe.z; } }
  else if (SAFE.ok) { P.x = SAFE.x; P.z = SAFE.z; P.h = SAFE.h; } else { const ne = nearestEdge(P.x, P.z, 60, 0); if (ne) { edgeAt(ne.e, clamp(ne.s, 0, R.len[ne.e]), _pe); P.x = _pe.x; P.z = _pe.z; } }
  P.vx = P.vz = 0; P.r = 0; P.speed = 0; if (typeof PL !== 'undefined') PL.spd = 0;
}
function crash(v) { if (P.crashT > 0) return; P.crashT = .8; shake = Math.min(1, v / 10); audio.crash(Math.min(1, v / 12)); if (MS.state === 'ride') { MS.crashes++; say(MS.who, ...mpick(CRASH_LINES)); } }

