/* ================= camera ================= */
let camMode = 0, shake = 0; const camLook = new THREE.Vector3(), camPos = new THREE.Vector3();
function updateCamera(dt) {
  let fx = Math.sin(P.h), fz = Math.cos(P.h);
  const rec = P.vehRec, vl = rec ? rec.L : 2.7, vh = rec ? rec.H : 1.9, ks = Math.max(1, vl / 3.1), ku = Math.max(1, vh / 1.9);
  const port = camera.aspect < 1, back = camMode === 0 ? (port ? 7.6 : 6.4) * ks : camMode === 1 ? 16 * Math.max(1, ks * .8) : .2, up = camMode === 0 ? (port ? 3.1 : 2.75) * ku : camMode === 1 ? 11 : 1.75;
  const vsp = Math.hypot(P.vx, P.vz); if (vsp > 4 && camMode !== 2) { const vh = Math.atan2(P.vx, P.vz); let dh = ((vh - P.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(dh) < 1.4 && P.speed > 0) { const bl = clamp(Math.abs(dh) * 1.4, 0, .55); fx = lerp(fx, Math.sin(vh), bl); fz = lerp(fz, Math.cos(vh), bl); } }
  let tx = P.x - fx * back, tz = P.z - fz * back, pulled = 0;
  if (camMode !== 2) { const t = Math.max(.12, rayWalls(P.x, P.z, tx, tz, .45)); if (t < 1) { pulled = 1 - t; tx = P.x + (tx - P.x) * t; tz = P.z + (tz - P.z) * t; } }
  if (camMode === 2) { const sx = rec ? rec.seat[0] : 0, sz = rec ? rec.seat[2] : .35, ey = rec ? rec.seat[1] + (rec.y0 || 0) + 1.28 : 1.68, cs = Math.cos(P.h), sn = Math.sin(P.h); camera.position.set(P.x + sx * cs + (sz + .05) * sn, ey, P.z - sx * sn + (sz + .05) * cs); camLook.set(P.x + fx * 10 + sx * cs, ey - .35, P.z + fz * 10 - sx * sn); }
  else { const pu = camMode === 0 ? pulled * pulled * (2.6 * ku) + pulled * .6 : 0; // squeezed against a wall: rise and look over the roof, like a GTA camera
    camPos.lerp(_p.set(tx, up + pu, tz), 1 - Math.exp(-dt * 6)); keepCamOut(P.x, P.z); camera.position.copy(camPos);
    camLook.lerp(_s.set(P.x + fx * (3 + pulled * 5), 1.2 + pulled * .3, P.z + fz * (3 + pulled * 5)), 1 - Math.exp(-dt * 10)); }
  if (shake > 0) { camera.position.x += (Math.random() - .5) * shake * .5; camera.position.y += (Math.random() - .5) * shake * .3; shake = Math.max(0, shake - dt * 2.5); }
  camera.lookAt(camLook);
  const fov = (camMode === 2 ? 72 : port ? 74 : 60) + clamp(Math.abs(P.speed) * .55, 0, 11);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
}
// the smoothed camera must never end up behind a wall: snap it to the clear side, and keep it off nearby walls
function keepCamOut(px, pz) {
  const t = rayWalls(px, pz, camPos.x, camPos.z, .4);
  if (t < 1) { const k = Math.max(.05, t); camPos.x = px + (camPos.x - px) * k; camPos.z = pz + (camPos.z - pz) * k; }
  const o = { x: camPos.x, z: camPos.z }; collide(o, .35);
  if ((o.x !== camPos.x || o.z !== camPos.z) && rayWalls(px, pz, o.x, o.z, .1) >= 1) { camPos.x = o.x; camPos.z = o.z; }
}
// a camera close to a wall gets a closer near plane, so the wall is not cut open in front of it
function fitNear() {
  const y = camera.position.y, d = y > 30 ? 9 : wallDist(camera.position.x, camera.position.z, 1.1), near = d >= 1.1 ? .5 : clamp(d * .48, .05, .5);
  if (Math.abs(camera.near - near) > .005) { camera.near = near; camera.updateProjectionMatrix(); }
}
let cineCenter = [0, 0]; const photo = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
function cinematic(t) {
  const a = t * .035 + 3.6, [cx, cz] = cineCenter;
  camera.position.set(cx + Math.cos(a) * 330, 120 + Math.sin(t * .08) * 14, cz + Math.sin(a) * 330);
  camera.lookAt(cx, 18, cz); if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
}

