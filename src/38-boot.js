/* ================= boot ================= */
async function loadFonts() {
  try { await Promise.race([Promise.all([document.fonts.load(`700 40px "Noto Nastaliq Urdu"`, 'لاہور'), document.fonts.load('30px "Yatra One"', 'Lahore'), document.fonts.load('600 16px Hind'), document.fonts.load('600 16px "IBM Plex Mono"')]), new Promise(r => setTimeout(r, 3500))]); } catch (e) {}
}
async function loadMap(onProgress) {
  const res = await fetch('lahore-core.json'); if (!res.ok) throw new Error('The map file did not load (' + res.status + ').');
  const total = +res.headers.get('content-length') || 4.7e6;
  if (!res.body || !res.body.getReader) return res.json();
  const reader = res.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(1, got / total)); }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}
const prog = (f, label) => { $('loadFill').style.width = Math.round(f * 100) + '%'; if (label) $('startBtn').textContent = label; };
const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const BT = {}; let bt0 = performance.now(); const mark = k => { const t = performance.now(); BT[k] = Math.round(t - bt0); bt0 = t; };
async function boot(data) {
  syncChips(); prog(.02, 'Loading Lahore…');
  try {
    const [M] = await Promise.all([loadMap(f => prog(.02 + f * .4, `Loading streets… ${Math.round(f * 100)}%`)), loadFonts(), loadPhotos()]);
    mark('load'); prog(.44, 'Painting facades…'); await tick();
    setupMap(M); mark('decode'); makeMaterials(); buildDistricts(); districtGround(); mark('textures'); MAT.wire = new THREE.LineBasicMaterial({ color: 0x1b1714 });
    prog(.55, 'Building landmarks…'); await tick();
    setupSigns(); buildFleet(); buildVehicleFX(); buildFX(); buildBlood(); buildGroundAndLand(); mark('land'); buildLandmarks(); mark('landmarks'); buildPlayer(); buildMissionBits(); buildLifePools(); buildSkyLife(); buildMinimapLand(); setupDests(); initStations(); initEats(); loadModels(); mark('misc');
    makePeds(isTouch ? 70 : 140); initPlayerCharacter();
    fieldPool = { x: MAP.lm.gaddafi[0], z: MAP.lm.gaddafi[1] };
    setupQuality(); setTime(settings.time in TIMES ? settings.time : 'maghrib', true);
    buildSpawnChips(); { const el = $('modelCredits'); if (el) el.textContent = MODEL_CREDITS.map(([n, a]) => `${n} by ${a}`).join(', '); }
    state = 'intro'; renderer.setAnimationLoop(frame);
    await goSpawn(settings.spawn, (f, label) => prog(.6 + .38 * f, label));
    mark('chunks');
    if (data && typeof data.money === 'number') { money = data.money; rides = data.rides || 0; ratingSum = data.ratingSum || 0; }
    setSound(settings.sound); hudWallet();
    prog(1); $('loadbar').hidden = true;
    if (isTouch) $('introKeys').textContent = 'Steer with the arrow buttons on the left; gas and brake are on the right.';
    window.__lrr = { RAIN, noGov: () => { manualQ = true; }, VILLA_STATS, TILES, FX, RAGS, hitPedestrian, skip: () => skipCut(true), board: () => board(), dropOff: () => dropOff(), toggleVehicle, PL, get CUT() { return CUT; }, fxStep: (n, dt = .05) => { for (let i = 0; i < n; i++) updateDamage(dt); }, P, MS, keys, peds, HUM, newHuman, zoneAt, MODELS, removeVehicle, damagePlayer, repairPlayer, lockQ: () => { manualQ = true; },
      showroom: (ids, gap = 7, side = 5) => { for (let i = traffic.length - 1; i >= 0; i--) removeVehicle(traffic[i], i); const fx = Math.sin(P.h), fz = Math.cos(P.h), rx = fz, rz = -fx; (ids || Object.keys(MODELS)).forEach((id, k) => { const v = Object.assign(newFleetVehicle(id), { x: P.x + fx * (10 + k * gap) + rx * side, z: P.z + fz * (10 + k * gap) + rz * side, h: P.h + Math.PI / 2, speed: 0, parked: true, zone: 1, L: null, s: 0, phase: 0 }); traffic.push(v); }); return traffic.length; }, setTime, start, get state() { return state; }, traffic, chunks, BT, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, chunks: chunks.size }), placeOnRoad, MAP: () => MAP, cam: (m) => { camMode = m; }, streamAll: (x, z) => { for (const [c] of chunksAround(x, z, loadRadius())) if (!chunks.has(c)) buildChunk(c); refreshLife(x, z); refreshSigns(x, z); skyAnchor = { x, z }; }, mapOpen, areaAt, view: (x, y, z, lx, ly, lz) => { state = 'photo'; photo.pos.set(x, y, z); photo.look.set(lx, ly, lz); $('intro').hidden = true; }, lm: () => MAP.lm, walls: { insideBuilding, rayWalls, wallDist, collide, SAFE, chunks, keepCamOut, camPos }, camera, roads: () => ({ R, edgeAt, edgeFree }), stations: () => STN, refreshStations, DENS, districtAt, DSTAT, EATS, updateEats, BUMPS, sunDir: () => sunDir, scene, MATS: MAT, hideMarkers: () => { for (const b of [beamP, beamD]) if (b) b.visible = false; if (arrow) arrow.visible = false; MS.pick = null; MS.state = 'idle'; MS.wait = 1e9; if (waitPerson) waitPerson.vis = false; return 'markers hidden'; }, eatDbg: () => { const x = P.x, z = P.z; const out = []; for (const e of EATS.list) { const d = Math.hypot(e.x - x, e.z - z); if (d < 95) { const ch = chunks.get(chunkOf(e.x, e.z)); out.push([e.name, Math.round(d), !!ch, ch ? ch.needB : null, JSON.stringify(eatSpot(e))]); } } return { t: EATS.t, state, out: out.slice(0, 8) }; }, signals: () => SIG, tr: { lane, lanePos, newFleetVehicle, updateTraffic, laneSignals, sigState, allowed }, cutStep: (n, dt = .05) => { for (let i = 0; i < n && CUT.on; i++) { updateCut(dt); fitNear(); } return CUT.on; }, footStep: (n, dt = .05) => { for (let i = 0; i < n; i++) { updateFoot(dt); updateFootCamera(dt); fitNear(); } }, camStep: (n, dt = .05) => { for (let i = 0; i < n; i++) { updatePlayer(dt); updateCamera(dt); fitNear(); } }, newPickup: () => newPickup(), step: (n, dt = .05) => { for (let i = 0; i < n; i++) { updatePlayer(dt); updateMission(dt); } } };
  } catch (err) {
    console.error(err); $('loadErr').hidden = false; $('loadErr').textContent = 'Lahore could not load: ' + (err && err.message ? err.message : err) + ' Reload the page to try again.'; $('startBtn').textContent = 'Could not load';
  }
}
window.claude?.hot?.snapshot?.(() => ({ money, rides, ratingSum }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
