/* ================= on foot, getting in and out, cutscenes ================= */
// P is always "where the player is". P.mode: 'drive' (P.veh is the vehicle), 'foot' (P is the walker), 'cut' (a cutscene owns camera and controls).
const PL = { h: null, yaw: 0, spd: 0, near: null, flee: [] };
P.mode = 'drive';
const VNAME = { mehran: 'Suzuki Mehran', alto: 'Suzuki Alto', cultus: 'Suzuki Cultus', corolla: 'Toyota Corolla', city: 'Honda City', civic: 'Honda Civic', bmw: 'Luxury sedan', landcruiser: 'Land Cruiser', fortuner: 'Fortuner', sportage: 'Sportage', hilux: 'Hilux', bolan: 'Suzuki Bolan', hiace: 'Hiace wagon', rick: 'Rickshaw', rick2: 'Rickshaw', bike: 'CD-70 motorbike', qingqi: 'Qingqi', loader: 'Loader rickshaw', truck: 'Bedford truck', truck2: 'Bedford truck', own: 'your rickshaw' };
const RICK_PH = { m: 470, I: 410, a: 1.02, b: .8, h: .58, B: 7.2, F0: 2900, Pw: 13000, brake: 6200, cd: 1.05, crr: 70 };
function physFor(m) {
  if (m.cat === 'rick') return { ...RICK_PH, m: m.id === 'qingqi' || m.id === 'loader' ? 560 : 480, Pw: m.id === 'qingqi' || m.id === 'loader' ? 9000 : 13000 };
  if (m.cat === 'bike') return { m: 230, I: 140, a: .62, b: .62, h: .6, B: 7.5, F0: 2300, Pw: 6500, brake: 2800, cd: .55, crr: 35 };
  if (m.cat === 'truck') return { m: 6500, I: 26000, a: 2.6, b: 1.8, h: 1.2, B: 6, F0: 34000, Pw: 105000, brake: 50000, cd: 4.2, crr: 650 };
  const S = m.spec, wb = S.L - S.ohF - S.ohR, mass = m.mass + 80;
  const pw = { mehran: 28e3, alto: 36e3, cultus: 50e3, bolan: 28e3, corolla: 90e3, city: 85e3, civic: 130e3, bmw: 190e3, landcruiser: 230e3, fortuner: 120e3, sportage: 115e3, hilux: 110e3, hiace: 110e3 }[m.id] || 80e3;
  return { m: mass, I: mass * (S.L * S.L + S.W * S.W) / 12 * .9, a: wb * .48, b: wb * .52, h: S.sill + .32, B: 8.5, F0: mass * 9.81 * .95, Pw: pw, brake: mass * 9.81 * 1.05, cd: .42 * S.W * S.H, crr: mass * .012 };
}
// the player's own rickshaw, as a vehicle record
function ownRickRec() {
  return { id: 'own', group: rick, wheels: rickWheels.map((w, i) => ({ mesh: w, r: .24, front: i === 0, left: false, steer: i === 0, own: true })), seat: [0, .14, .42], circ: [.72, -.72], crad: .8, ph: RICK_PH, L: 2.7, W: 1.36, H: 1.9, cat: 'rick', engineBack: true, engineZ: 1.45, engineY: .55, door: null, mass: 480, col: null, mode: 'drive', y0: .06 };
}
function playerVehicleFrom(v) {
  const m = MODELS[v.model], parts = m.make ? m.make() : null, g = m.glb ? glbGroup(m.glb, v.col) : new THREE.Group(); g.rotation.order = 'YXZ';
  if (parts) for (const [k, mat] of [['paint', null], ['trim', MAT.vc], ['glass', MAT.glass], ['glow', MAT.glow], ['art', m.artMat ? m.artMat() : null]]) {
    if (!parts[k] || !parts[k].attributes.position.count) continue;
    let mt = mat; if (k === 'paint') { mt = MAT.paint.clone(); mt.color.copy(v.col); }
    if (!mt) continue; const mesh = new THREE.Mesh(parts[k], mt); mesh.castShadow = k !== 'glow'; mesh.receiveShadow = k !== 'glow'; g.add(mesh);
  }
  const wheels = [];
  if (m.wheels && m.wstyle === 'car') { const wg = WHEELS.car.im.geometry; for (const [wx, wz, wr, ww] of m.wheels) { const mesh = new THREE.Mesh(wg, MAT.vc); mesh.position.set(wx, wr, wz); mesh.scale.set(ww, wr, wr); mesh.rotation.order = 'YXZ'; mesh.userData.noDent = true; mesh.castShadow = true; g.add(mesh); wheels.push({ mesh, r: wr, front: wz > 0, left: wx > 0, steer: wz > 0 }); } }
  scene.add(g); rememberShape(g);
  const S = m.spec, T = m.T, seat = (m.seats[0] || [0, .2, 0]).slice(0, 3), isBike = m.cat === 'bike';
  let door = null;
  if (S && m.cat === 'car') { // a door panel that swings open in the cutscenes
    const dg = new THREE.BoxGeometry(.05, (S.belt - S.sill) * .92 + (S.H - S.belt) * .8, S.L * .26), dm = new THREE.Mesh(dg, g.children[0].material); dg.translate(0, 0, -S.L * .13);
    const piv = new THREE.Group(); piv.position.set(-(S.W / 2 + .01), S.sill + ((S.belt - S.sill) * .92 + (S.H - S.belt) * .8) / 2 + .02, seat[2] + S.L * .16); piv.add(dm); piv.visible = false; g.add(piv); door = piv; dm.userData.noDent = true;
  }
  return { id: v.model, group: g, wheels, seat, circ: T.circles, crad: T.r, ph: physFor(m), L: T.len, W: S ? S.W : 1.2, H: S ? S.H : 1.6, cat: m.cat, engineBack: m.cat === 'rick', engineZ: m.cat === 'rick' ? 1.45 : T.len * .38, engineY: S ? S.hood + .05 : .8, door, mass: m.mass, col: v.col, mode: isBike ? 'ride' : (m.seats[0] && m.seats[0][4]) || 'drive', y0: 0, model: v.model };
}
function useVehicle(rec) {
  P.vehRec = rec; P.veh = rec.group; rec.group.add(headlight, headlight.target); headlight.position.set(0, Math.min(1.1, (rec.H || 1.5) * .6), rec.L / 2); headlight.target.position.set(0, 0, rec.L / 2 + 14);
  if (passengerMesh) passengerMesh.visible = rec.id === 'own' && MS.state === 'ride' && !MS.passH; Object.assign(PH, rec.ph); P.circ = rec.circ; P.crad = rec.crad;
  P.engineBack = rec.engineBack; P.engineZ = rec.engineZ; P.engineY = rec.engineY; P.dmg = rec.dmg || 0; P.pull = 0; P.lampsOut = !!rec.lampsOut;
  updateDamageHud();
}
// park the current vehicle in the world (it keeps its dents and can be taken again)
function parkCurrent() {
  const rec = P.vehRec; rec.dmg = P.dmg; rec.lampsOut = P.lampsOut;
  const v = { custom: rec, model: rec.model || 'rick', T: { circles: rec.circ, r: rec.crad, len: rec.L, spd: [0, 0], maxc: 9 }, type: rec.cat, mass: rec.mass, x: P.x, z: P.z, h: P.h, speed: 0, parked: true, occ: null, col: rec.col || new THREE.Color('#1f8a5b'), dmg: P.dmg };
  traffic.push(v); return v;
}
function initPlayerCharacter() {
  PL.h = newHuman(0, { skin: new THREE.Color('#b7805c'), hair: new THREE.Color('#15100c'), top: new THREE.Color('#f2efe6'), bot: new THREE.Color('#f2efe6'), acc: new THREE.Color('#3a2a1c'), opt: 1 | 16, scale: 1, seed: 7, player: true });
  if (PL.h) PL.h.mode = 'drive';
  P.vehRec = ownRickRec();
}
const _sw = new THREE.Vector3();
function placeDriver() {
  const h = PL.h; if (!h || P.mode !== 'drive') return;
  const rec = P.vehRec; _sw.set(rec.seat[0], rec.seat[1] + (rec.y0 || 0), rec.seat[2]); rec.group.localToWorld(_sw);
  h.x = _sw.x; h.y = _sw.y - P.bounce * .5; h.z = _sw.z; h.yaw = P.h; h.mode = rec.mode; h.q = null; h.vis = camMode !== 2;
  h.extra = rec.mode === 'drive' ? (A) => { A[HB.HED * 3 + 1] += -P.steer * .5; } : null;
}
function placeAll() { placeDriver(); if (typeof placePassenger === 'function') placePassenger(); }
/* ---- walking ---- */
function nearestEnterable(x, z) {
  let best = null, bd = 3.4;
  for (const v of traffic) {
    const m = MODELS[v.model]; if (!v.custom && (!m || m.cat === 'cart' || !m.make)) continue;
    const d = Math.hypot(v.x - x, v.z - z) - (v.T.len || 3) * .35; if (d < bd) { bd = d; best = v; }
  }
  return best;
}
function updateFoot(dt) {
  const turn = keys.left - keys.right, fwd = keys.up - keys.down, run = keys.hand;
  PL.yaw += turn * dt * (run ? 2.4 : 3.0);
  const target = fwd > 0 ? (run ? 5.8 : 1.75) : fwd < 0 ? -1.1 : 0;
  PL.spd = lerp(PL.spd, target, 1 - Math.exp(-dt * 7));
  const ns = Math.max(1, Math.ceil(Math.abs(PL.spd) * dt / .12));
  for (let k = 0; k < ns; k++) { P.x += Math.sin(PL.yaw) * PL.spd * dt / ns; P.z += Math.cos(PL.yaw) * PL.spd * dt / ns; const o = { x: P.x, z: P.z }; collide(o, .32); P.x = o.x; P.z = o.z; }
  for (const v of traffic) { // vehicles are solid; moving ones knock you over
    const cs = Math.sin(v.h), cc = Math.cos(v.h);
    for (const c of v.T.circles) { const cx = v.x + cs * c, cz = v.z + cc * c, dx = P.x - cx, dz = P.z - cz, d = Math.hypot(dx, dz), rr = v.T.r + .3; if (d < rr && d > 1e-3) { P.x = cx + dx / d * rr; P.z = cz + dz / d * rr; if (v.speed > 4 && typeof knockPlayer === 'function') knockPlayer(v); } }
  }
  P.x = clamp(P.x, XMIN + 5, XMAX - 5); P.z = clamp(P.z, ZMIN + 5, ZMAX - 5);
  P.h = PL.yaw; rescueIfInside(dt); P.h = PL.yaw; P.speed = PL.spd; P.vx = Math.sin(PL.yaw) * PL.spd; P.vz = Math.cos(PL.yaw) * PL.spd;
  const h = PL.h; if (h && !h.ragdoll) {
    h.x = P.x; h.z = P.z; h.y = 0; h.yaw = PL.yaw; h.q = null; h.vis = true; h.extra = null;
    const s = Math.abs(PL.spd); h.mode = s > 3.2 ? 'run' : s > .12 ? 'walk' : 'idle'; h.ph += s * dt * Math.PI * 2 / (h.mode === 'run' ? 2.6 : 1.45) * Math.sign(PL.spd || 1); h.stride = s;
  }
  PL.near = nearestEnterable(P.x, P.z);
  showHint(PL.near ? (isTouch ? 'Tap ENTER to get in' : 'Press F to get in') + ' · ' + (VNAME[PL.near.custom ? (PL.near.custom.id === 'own' ? 'own' : PL.near.custom.id) : PL.near.model] || 'vehicle') : '');
}
function updateFootCamera(dt) {
  const fx = Math.sin(P.h), fz = Math.cos(P.h), back = 3.4, up = 1.85;
  let tx = P.x - fx * back, tz = P.z - fz * back; const t = Math.max(.1, rayWalls(P.x, P.z, tx, tz, .4)); tx = P.x + (tx - P.x) * t; tz = P.z + (tz - P.z) * t;
  camPos.lerp(_p.set(tx, up + (1 - t) * .5, tz), 1 - Math.exp(-dt * 7)); keepCamOut(P.x, P.z); camera.position.copy(camPos);
  camLook.lerp(_s.set(P.x + fx * 1.2, 1.35, P.z + fz * 1.2), 1 - Math.exp(-dt * 10)); camera.lookAt(camLook);
  const fov = 62 + Math.abs(PL.spd) * .8; if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
}
let hintShown = '';
function showHint(t) { if (t === hintShown) return; hintShown = t; const el = $('actHint'); if (!el) return; el.textContent = t; el.hidden = !t; if (isTouch) $('tEnter').hidden = !(t || P.mode === 'drive'); }

// is the straight line between two points free of building walls?
function losClear(ax, az, bx, bz, room = .3) {
  return rayWalls(ax, az, bx, bz, room) >= 1 && wallDist(bx, bz, room + .05) > room;
}
// pick the first cutscene camera spot that can actually see the target
function safeCamPair(tx, tz, pairs) {
  for (const [a, b] of pairs) if (losClear(tx, tz, a.x, a.z, .55) && losClear(tx, tz, b.x, b.z, .55) && rayWalls(a.x, a.z, b.x, b.z, .3) >= 1) return [a, b];
  for (const [a] of pairs) if (losClear(tx, tz, a.x, a.z, .55)) return [a, a];
  const top = { x: tx + .01, z: tz + .01, high: true }; return [top, top];
}
/* ---- cutscenes ---- */
const CUT = { on: false, t: 0, dur: 1, update: null, end: null };
function letterbox(on) { document.body.classList.toggle('cine', on); }
function startCut(dur, update, end) { CUT.on = true; CUT.t = 0; CUT.dur = dur; CUT.update = update; CUT.end = end; P.mode = 'cut'; letterbox(true); for (const k in keys) keys[k] = 0; if (bokehPass) bokehPass.enabled = HIGH(); showHint(''); }
function updateCut(dt) {
  CUT.t += dt; const f = clamp(CUT.t / CUT.dur, 0, 1);
  CUT.update(f, dt);
  if (CUT.t >= CUT.dur) { CUT.on = false; letterbox(false); if (bokehPass) bokehPass.enabled = false; const e = CUT.end; CUT.end = null; e && e(); }
}
function skipCut(force) { if (CUT.on && (force || CUT.t > .25)) CUT.t = CUT.dur - .001; }
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const seg01 = (f, a, b) => clamp((f - a) / (b - a), 0, 1);
function lerpAng(a, b, t) { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; }
// pose helpers for keyframed moments: blend stand -> duck -> sit
function seatBlend(A, RO, w, duck) {
  // w: 0 standing .. 1 seated; duck adds a forward bend for squeezing through a door
  const s = ease(w);
  A[HB.LTH * 3] = A[HB.RTH * 3] = -1.5 * s; A[HB.LSH * 3] = A[HB.RSH * 3] = 1.45 * s + duck * .5; A[HB.PEL * 3] = .6 * duck - .05 * s;
  A[HB.SPN * 3] = .35 * duck; A[HB.HED * 3] = -.3 * duck; A[HB.LUA * 3] = A[HB.RUA * 3] = -.35 * s - .6 * duck; A[HB.LFA * 3] = A[HB.RFA * 3] = -.9 * s - .3 * duck;
  RO[1] = -.42 * s - .15 * duck; RO[2] = .1 * s;
}
function camLookAt(px, py, pz, lx, ly, lz) { camera.position.set(px, py, pz); camera.lookAt(lx, ly, lz); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); } if (bokehPass) { bokehPass.uniforms.focus.value = Math.hypot(px - lx, py - ly, pz - lz); } }
function vehLocal(v, lx, lz, out = {}) { const cs = Math.cos(v.h), sn = Math.sin(v.h); out.x = v.x + lx * cs + lz * sn; out.z = v.z - lx * sn + lz * cs; return out; }
function enterVehicle(v) {
  const isCustom = !!v.custom, rec0 = isCustom ? v.custom : null, m = MODELS[v.model];
  const S = m && m.spec, W = rec0 ? rec0.W : S ? S.W : 1.3, seat = rec0 ? rec0.seat : (m.seats[0] || [0, .2, 0]);
  const side = seat[0] < -.1 ? -1 : seat[0] > .1 ? 1 : -1, doorLX = side * (W / 2 + .55), doorLZ = seat[2];
  const npcs = []; if (!isCustom && v.occ) for (const o of v.occ) if (!o.animal) npcs.push(o.h);
  const animalsOcc = v.occ ? v.occ.filter(o => o.animal) : [];
  if (animalsOcc.length) return; // carts and riders aren't drivable
  // freeze the vehicle where it is and build the player's copy
  const idx = traffic.indexOf(v); if (idx >= 0) traffic.splice(idx, 1);
  if (v.occ) v.occ = null;
  const rec = isCustom ? rec0 : playerVehicleFrom(v); rec.group.position.set(v.x, rec.y0 || 0, v.z); rec.group.rotation.set(0, v.h, 0); rec.group.visible = true;
  if (!isCustom) rec.dmg = v.dmg || 0;
  const start = { x: P.x, z: P.z, yaw: PL.yaw }, door = vehLocal(v, doorLX, doorLZ), seatW = vehLocal(v, seat[0], seat[2]);
  const hasNpc = npcs.length > 0, dur = hasNpc ? 3.4 : 2.5, h = PL.h;
  const [camSide, camEnd] = safeCamPair(door.x, door.z, [[vehLocal(v, side * (W / 2 + 3.6), seat[2] + 2.6), vehLocal(v, side * (W / 2 + 2.4), seat[2] - 1.6)], [vehLocal(v, side * (W / 2 + 2.2), seat[2] + 3.4), vehLocal(v, side * (W / 2 + 1.6), seat[2] + 1.2)],
    [vehLocal(v, side * (W / 2 + 1.4), seat[2] + 5.5), vehLocal(v, side * (W / 2 + 1.2), seat[2] + 3.6)], [vehLocal(v, -side * (W / 2 + 3.2), seat[2] + 3.2), vehLocal(v, -side * (W / 2 + 2.4), seat[2] + 1.2)], [vehLocal(v, 0, seat[2] + 6.5), vehLocal(v, side * .4, seat[2] + 4.8)]]);
  const npcOut = vehLocal(v, side * (W / 2 + 1.2), seat[2] - .4);
  audio.door && audio.door(.5);
  startCut(dur, (f, dt) => {
    const walkEnd = hasNpc ? .32 : .42, npcEnd = hasNpc ? .55 : walkEnd, inEnd = hasNpc ? .86 : .82;
    // camera: low cinematic arc on the door side
    const cf = ease(f), cx = lerp(camSide.x, camEnd.x, cf), cz = lerp(camSide.z, camEnd.z, cf);
    camLookAt(cx, camSide.high ? 6 : lerp(1.25, 1.75, cf), cz, lerp(door.x, seatW.x, cf * .6), 1.05, lerp(door.z, seatW.z, cf * .6));
    if (rec.door) { const op = f < npcEnd ? ease(seg01(f, walkEnd - .1, walkEnd + .04)) : 1 - ease(seg01(f, inEnd - .02, inEnd + .1)); rec.door.visible = op > .01; rec.door.rotation.y = -side * op * 1.15; }
    if (f < walkEnd) { // walk to the door
      const w = ease(seg01(f, 0, walkEnd)); h.mode = 'walk'; h.x = lerp(start.x, door.x, w); h.z = lerp(start.z, door.z, w);
      h.yaw = Math.atan2(door.x - start.x, door.z - start.z); h.ph += dt * 7; h.y = 0;
    } else if (f < npcEnd) { // the driver is pulled out and runs off
      h.mode = 'idle'; h.yaw = lerpAng(h.yaw, v.h - side * Math.PI / 2, .2);
      const w = seg01(f, walkEnd, npcEnd);
      npcs.forEach((n, k) => { n.mode = 'keys'; n.anim = (A, RO) => { A.fill(0); RO.fill(0); seatBlend(A, RO, 1 - w, Math.sin(w * Math.PI) * .8); }; n.x = lerp(seatW.x, npcOut.x, ease(w)) + k * .4; n.z = lerp(seatW.z, npcOut.z, ease(w)); n.y = lerp(n.y, 0, w); });
    } else { // duck in and sit down
      const w = seg01(f, npcEnd, inEnd); h.mode = 'keys'; h.anim = (A, RO) => { A.fill(0); RO.fill(0); seatBlend(A, RO, w, Math.sin(w * Math.PI)); };
      h.x = lerp(door.x, seatW.x, ease(w)); h.z = lerp(door.z, seatW.z, ease(w)); h.y = lerp(0, seat[1] + (rec.y0 || 0), ease(w)); h.yaw = lerpAng(h.yaw, v.h, Math.min(1, dt * 6));
      if (hasNpc && w > 0) npcs.forEach(n => { if (!n.fled) { n.fled = true; PL.flee.push({ h: n, t: 7, dx: Math.sin(v.h - side * Math.PI / 2), dz: Math.cos(v.h - side * Math.PI / 2) }); } });
    }
  }, () => {
    if (P.vehRec && P.vehRec !== rec && P.mode !== 'drive') {} // previous vehicle stays parked where it was
    P.x = v.x; P.z = v.z; P.h = v.h; P.vx = P.vz = 0; P.r = 0; P.steer = 0; P.speed = 0; P.mode = 'drive';
    useVehicle(rec); if (rec.door) rec.door.visible = false; audio.start && audio.start();
    snapChaseCam();
    say('Raja', npcs.length ? 'Maaf karna bhai, emergency hai!' : 'Chalo!', `You're driving the ${VNAME[rec.id] || 'vehicle'}. F to get out.`);
  });
}
function exitVehicle() {
  if (P.mode !== 'drive' || Math.hypot(P.vx, P.vz) > 2.2) { if (P.mode === 'drive') say('Raja', 'Pehle rukna to hai!', 'Slow down to get out.'); return; }
  const rec = P.vehRec, v = parkCurrent(), side = rec.seat[0] < -.1 ? -1 : rec.seat[0] > .1 ? 1 : -1, W = rec.W;
  const seatW = vehLocal(v, rec.seat[0], rec.seat[2]); let door = vehLocal(v, side * (W / 2 + .6), rec.seat[2]), stand = vehLocal(v, side * (W / 2 + 1.1), rec.seat[2] - .8);
  if (!losClear(seatW.x, seatW.z, stand.x, stand.z)) { door = vehLocal(v, side * (W / 2 + .45), rec.seat[2] - 1.2); stand = vehLocal(v, rec.seat[0], -(rec.L / 2 + 1.1)); }
  const [camA, camB] = safeCamPair(door.x, door.z, [[vehLocal(v, side * (W / 2 + 4.2), rec.seat[2] + 1.6), vehLocal(v, side * (W / 2 + 3.2), rec.seat[2] - 2.6)], [vehLocal(v, side * (W / 2 + 2.2), rec.seat[2] + 3.2), vehLocal(v, side * (W / 2 + 1.8), rec.seat[2] - 2.2)],
    [vehLocal(v, side * (W / 2 + 1.2), rec.seat[2] + 5.4), vehLocal(v, side * (W / 2 + 1.2), rec.seat[2] - 4.4)], [vehLocal(v, -side * (W / 2 + 3), rec.seat[2] + 2.6), vehLocal(v, -side * (W / 2 + 2.4), rec.seat[2] - 2)], [vehLocal(v, 0, rec.seat[2] + 6.4), vehLocal(v, 0, rec.seat[2] - 5.6)]]), h = PL.h;
  startCut(1.9, (f, dt) => {
    const cf = ease(f); camLookAt(lerp(camA.x, camB.x, cf), camA.high ? 6 : lerp(1.5, 1.8, cf), lerp(camA.z, camB.z, cf), lerp(seatW.x, stand.x, cf), 1.15, lerp(seatW.z, stand.z, cf));
    if (rec.door) { const op = f < .62 ? ease(seg01(f, 0, .2)) : 1 - ease(seg01(f, .62, .85)); rec.door.visible = op > .01; rec.door.rotation.y = -side * op * 1.15; }
    if (f < .6) { const w = seg01(f, .12, .6); h.mode = 'keys'; h.anim = (A, RO) => { A.fill(0); RO.fill(0); seatBlend(A, RO, 1 - w, Math.sin(w * Math.PI)); }; h.x = lerp(seatW.x, door.x, ease(w)); h.z = lerp(seatW.z, door.z, ease(w)); h.y = lerp(rec.seat[1] + (rec.y0 || 0), 0, ease(w)); h.yaw = v.h; }
    else { const w = ease(seg01(f, .6, 1)); h.mode = 'walk'; h.ph += dt * 6; h.x = lerp(door.x, stand.x, w); h.z = lerp(door.z, stand.z, w); h.y = 0; h.yaw = Math.atan2(stand.x - door.x, stand.z - door.z); }
  }, () => {
    if (rec.door) rec.door.visible = false;
    P.mode = 'foot'; P.x = stand.x; P.z = stand.z; PL.yaw = Math.atan2(stand.x - door.x, stand.z - door.z); PL.spd = 0; P.h = PL.yaw;
    camPos.set(P.x - Math.sin(PL.yaw) * 3.4, 1.85, P.z - Math.cos(PL.yaw) * 3.4); camLook.set(P.x, 1.35, P.z);
    P.dmgSaved = P.dmg; P.dmg = 0; updateDamageHud(); headlight.intensity = 0;
  });
}
function snapChaseCam() { const rec = P.vehRec, k = rec ? Math.max(1, rec.L / 3.1) : 1; camPos.set(P.x - Math.sin(P.h) * 6.4 * k, 2.75 * Math.max(1, (rec ? rec.H : 1.9) / 1.9), P.z - Math.cos(P.h) * 6.4 * k); camLook.set(P.x, 1.2, P.z); }
function toggleVehicle() { if (CUT.on) { skipCut(); return; } if (P.mode === 'drive') exitVehicle(); else if (P.mode === 'foot' && PL.near) enterVehicle(PL.near); }
function updateFleeing(dt) {
  for (let i = PL.flee.length - 1; i >= 0; i--) {
    const f = PL.flee[i], h = f.h; f.t -= dt; if (f.t <= 0 || h.dead_) { freeHuman(h); PL.flee.splice(i, 1); continue; }
    const sp = f.walk ? 1.4 : 4.6; h.mode = f.walk ? 'walk' : 'run'; h.anim = null; h.y = 0; const l = Math.hypot(f.dx, f.dz) || 1; h.x += f.dx / l * sp * dt; h.z += f.dz / l * sp * dt; const o = { x: h.x, z: h.z }; collide(o, .3, (nx, nz) => { const d = f.dx * nx + f.dz * nz; if (d < 0) { f.dx -= nx * d * 1.2; f.dz -= nz * d * 1.2; } }); h.x = o.x; h.z = o.z; h.yaw = Math.atan2(f.dx, f.dz); h.ph += sp * dt * Math.PI * 2 / (f.walk ? 1.45 : 2.6);
  }
}
