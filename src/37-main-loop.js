/* ================= main loop ================= */
const clock = new THREE.Clock(); let T = 0, hudT = 0, streamT = 0, roadT = 0, manualQ = false; const GOV = { t: 0, n: 0, acc: 0, playT: 0 };
const _sv = new THREE.Vector3();
function frame() {
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, .05); T += dt;
  if (state === 'play' && !manualQ) {
    GOV.playT += rawDt; if (GOV.playT > 3) { GOV.acc += rawDt; GOV.n++; }
    if (GOV.acc > 4) { const fps = GOV.n / GOV.acc; GOV.acc = 0; GOV.n = 0;
      if (fps < 27 && settings.quality !== 'low') { settings.quality = settings.quality === 'ultra' ? 'high' : 'low'; saveSettings(); setupQuality(); syncChips(); say('Raja', settings.quality === 'high' ? 'Graphics set to High for smoother driving.' : 'Graphics set to Fast for smoother driving.', 'Your device was dropping frames. You can change this in Pause.'); } } }
  if (state === 'map') { if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); } return; }
  if (state === 'play') {
    if (P.mode === 'cut') updateCut(dt);
    else if (P.mode === 'foot') { updateFoot(dt); updateFootCamera(dt); }
    else if (P.mode === 'down') updateFootCamera(dt);
    else { updatePlayer(dt); checkPedHits(); updateCamera(dt); }
    if (P.mode !== 'cut') updateMission(dt);
  }
  else if (state === 'intro') cinematic(T);
  else if (state === 'photo') { camera.position.copy(photo.pos); camera.lookAt(photo.look); }
  const fx = state === 'play' || state === 'pause' ? P.x : state === 'photo' ? photo.look.x : cineCenter[0], fz = state === 'play' || state === 'pause' ? P.z : state === 'photo' ? photo.look.z : cineCenter[1];
  if (state !== 'pause') { updateTraffic(dt); updatePeds(dt); updateEats(dt); }
  renderFleet(state === 'pause' ? 0 : dt); if (state !== 'pause') updateFleeing(dt); if (P.mode !== 'drive' && typeof placePassenger === 'function') placePassenger(); updateHumans(T);
  if (state !== 'pause' && state !== 'map') { updateRagdolls(dt); updateDamage(dt); }
  if (P.lampsOut && headlight) headlight.intensity = 0;
  streamT -= dt; if (streamT <= 0) { streamT = .25; planChunks(fx, fz); }
  pumpChunks(state === 'play' ? 4 : 10);
  if (Math.hypot(fx - lastLife.x, fz - lastLife.z) > 45 || (lifeDirty && performance.now() - lifeAt > 1200)) refreshLife(fx, fz);
  if (Math.hypot(fx - lastSign.x, fz - lastSign.z) > 22) refreshSigns(fx, fz);
  if (Math.hypot(fx - STN.last.x, fz - STN.last.z) > 30) refreshStations(fx, fz);
  updateSignals(state === 'pause' ? 0 : dt); updateStationLights();
  if (Math.hypot(fx - skyAnchor.x, fz - skyAnchor.z) > 400) skyAnchor = { x: fx, z: fz };
  updateSkyLife(T); stepEnv(dt); updateRain(dt);
  if (MAT.water.normalMap) { MAT.water.normalMap.offset.x = T * .012; MAT.water.normalMap.offset.y = T * .007; }
  for (const b of [beamP, beamD]) if (b && b.visible) { b.rotation.y = T * .6; b.material.opacity = .7 + Math.sin(T * 4) * .2; }
  if (arrow) { const tgt = state === 'play' ? (MS.state === 'seek' ? MS.pick : MS.state === 'ride' ? MS.dest : null) : null; arrow.visible = !!tgt && camMode !== 2; if (tgt) { arrow.position.set(P.x, 3.2 + Math.sin(T * 3) * .12, P.z); arrow.rotation.y = Math.atan2(tgt.x - P.x, tgt.z - P.z); } }
  const sx = Math.round(fx / 4) * 4, sz = Math.round(fz / 4) * 4;
  sun.target.position.set(sx, 0, sz); sun.position.set(sx + lightDir.x * 450, lightDir.y * 450, sz + lightDir.z * 450);
  moon.position.copy(camera.position).addScaledVector(_s.set(-.55, .62, -.55).normalize(), 1500); stars.position.copy(camera.position); sky.position.copy(camera.position); clouds.position.copy(camera.position); cloudMat.uniforms.uTime.value = T; cloudMat.uniforms.uCam.value.set(camera.position.x, camera.position.z);
  audio.engine(state === 'play' && P.mode === 'drive' ? P.speed : 0, state === 'play' && P.mode === 'drive' ? keys.up : 0);
  hudT -= dt;
  if (state === 'play' && hudT <= 0) {
    hudT = .1; drawSpeedo(Math.abs(P.speed) * 3.6); drawMinimap(T);
    if (MS.state === 'ride') { const s = Math.max(0, Math.ceil(MS.timer)); $('mTimer').innerHTML = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}<small>time left</small>`; $('mTimer').classList.toggle('low', s <= 15); }
    roadT -= .1; if (roadT <= 0) { roadT = isTouch ? .3 : .6; updateRoadName(); updateArea(); }
    if (areaT > 0) { areaT -= .1; if (areaT <= 0) $('areaPop').classList.remove('show'); }
  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
  renderer.info.reset();
  if (state === 'play') fitNear(); else if (camera.near !== .5) { camera.near = .5; camera.updateProjectionMatrix(); }
  if (gradePass) gradePass.uniforms.uTime.value = T;
  if (composer && HIGH()) composer.render(); else renderer.render(scene, camera);
}

