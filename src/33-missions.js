/* ================= missions ================= */
const DESTS = [
  ['minar', 'Minar-e-Pakistan', 'مینارِ پاکستان'], ['badshahi', 'Badshahi Masjid', 'بادشاہی مسجد'], ['alamgiri', 'Shahi Qila', 'شاہی قلعہ'], ['foodstreet', 'Fort Road Food Street', 'فورٹ روڈ فوڈ اسٹریٹ'],
  ['datadarbar', 'Data Darbar', 'داتا دربار'], ['wazirkhan', 'Masjid Wazir Khan', 'مسجد وزیر خان'], ['delhigate', 'Delhi Gate', 'دہلی دروازہ'], ['station', 'Lahore Railway Station', 'ریلوے اسٹیشن'],
  ['anarkali', 'Anarkali Bazaar', 'انارکلی بازار'], ['gpo', 'GPO, Mall Road', 'جی پی او، مال روڈ'], ['museum', 'Lahore Museum', 'لاہور عجائب گھر'], ['lakshmi', 'Lakshmi Chowk', 'لکشمی چوک'],
  ['assembly', 'Punjab Assembly', 'پنجاب اسمبلی'], ['bagh', 'Bagh-e-Jinnah', 'باغِ جناح'], ['zoo', 'Lahore Zoo', 'لاہور چڑیا گھر'], ['chauburji', 'Chauburji', 'چوبرجی'],
  ['gaddafi', 'Gaddafi Stadium', 'قذافی اسٹیڈیم'], ['liberty', 'Liberty Market', 'لبرٹی مارکیٹ'], ['canal', 'Canal Road', 'نہر کنارے'], ['gawalmandi', 'Gawalmandi', 'گوالمنڈی'],
  ['hafeez', 'Hafeez Centre', 'حفیظ سینٹر'], ['mmalam', 'M.M. Alam Road', 'ایم ایم عالم روڈ'], ['kalma', 'Kalma Chowk', 'کلمہ چوک'], ['packages', 'Packages Mall', 'پیکجز مال'],
  ['dolmen', 'Dolmen Mall, DHA', 'ڈولمن مال'], ['yblock', 'Y Block Market, DHA', 'وائی بلاک مارکیٹ'], ['dha5', 'DHA Phase 5', 'ڈیفنس فیز 5'], ['askaripark', 'Askari Park, DHA', 'عسکری پارک'],
  ['airport', 'Allama Iqbal Airport', 'علامہ اقبال ایئرپورٹ'], ['fortress', 'Fortress Stadium', 'فورٹریس اسٹیڈیم'], ['cantt', 'Lahore Cantt Station', 'لاہور کینٹ اسٹیشن'], ['gymkhana', 'Lahore Gymkhana', 'لاہور جمخانہ'],
  ['racecourse', 'Race Course Park', 'ریس کورس پارک'], ['shalimar', 'Shalimar Gardens', 'شالامار باغ'], ['modeltown', 'Model Town', 'ماڈل ٹاؤن'], ['gardentown', 'Garden Town', 'گارڈن ٹاؤن'],
  ['ichhra', 'Ichhra Bazaar', 'اچھرہ بازار'], ['cavalry', 'Cavalry Ground', 'کیولری گراؤنڈ'],
  ['dha6', 'DHA Phase 6', 'ڈیفنس فیز 6'], ['dha7', 'DHA Phase 7', 'ڈیفنس فیز 7'], ['raya', 'Defence Raya Golf Club', 'ڈیفنس رایا گالف کلب'], ['dha8', 'DHA Phase 8', 'ڈیفنس فیز 8'],
];
let DEST = [];
function setupDests() {
  DEST = [];
  for (const [k, n, ur] of DESTS) { const p = MAP.lm[k]; if (!p) continue; const ne = nearestEdge(p[0], p[1], 6, 2) || nearestEdge(p[0], p[1], 8, 4); if (!ne) continue; DEST.push({ k, n, ur, x: ne.x, z: ne.z }); }
}
const FEMALE = new Set(['Ayesha', 'Sana', 'Zainab', 'Mehwish', 'Hira', 'Rabia', 'Nimra', 'Fatima', 'Aunty Shazia', 'Baji Saima']);
const NAMES = ['Ayesha', 'Bilal', 'Hamza', 'Sana', 'Usman', 'Zainab', 'Faisal', 'Mehwish', 'Ali', 'Hira', 'Danish', 'Rabia', 'Kashif', 'Nimra', 'Umar', 'Fatima', 'Chacha Rafiq', 'Aunty Shazia', 'Professor Sahab', 'Baji Saima'];
const PICK_LINES = [['Bhai, {d} chalo. Jaldi!', 'Brother, to {d} please. Quickly!'], ['{d} jana hai. Kitne paise?', 'I need to get to {d}. How much?'], ['{d}! Ammi intezar kar rahi hain.', 'To {d}! Mum is waiting.'], ['Aram se chalana, {d} tak.', 'Drive gently, all the way to {d}.'], ['Oye Raja! {d}, shortcut se!', 'Hey Raja! {d}, take a shortcut!'], ['{d} pe dost mil rahe hain. Late na karna!', 'Meeting friends at {d}. Don\'t make me late!']];
const DROP_LINES = [['Shukriya bhai, Allah Hafiz!', 'Thanks, brother. Goodbye!'], ['Wah! Zabardast driving.', 'Wow, superb driving.'], ['Ye lo, baqi rakh lo.', 'Here you go, keep the change.'], ['Jeetay raho!', 'Bless you!']];
const LATE_LINES = [['Bas karo, main khud chala jaunga!', 'Forget it, I\'ll walk from here!'], ['Itni der? Rehne do!', 'This late? Never mind!']];
const CRASH_LINES = [['Aram se bhai!', 'Easy, brother!'], ['Oye! Dekh ke chalao!', 'Hey! Watch where you\'re going!'], ['Meri chai gir gayi!', 'My chai spilled!']];
const PED_LINES = [['Oye hoye!', 'Whoa!'], ['Bhai sahab, footpath hai!', 'Mister, this is the footpath!']];
const MS = { state: 'idle', pick: null, dest: null, timer: 0, total: 0, fare: 0, crashes: 0, who: '', route: null, routeT: 0, wait: 1.2 };
let money = 0, rides = 0, ratingSum = 0, beamP, beamD, waitPerson;
function buildMissionBits() {
  const g = new THREE.CylinderGeometry(2.4, 2.4, 160, 24, 1, true); g.translate(0, 80, 0);
  const mk = col => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: TX.beam, color: new THREE.Color(col).multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; scene.add(m); return m; };
  beamP = mk('#f4a91c'); beamD = mk('#ff4f8b');
  waitPerson = null;
}
function nearestNode(x, z) {
  let best = -1, bd = 1e9; for (const [c] of chunksAround(x, z, 200)) for (const n of inChunk(R.nbin, c)) { let ok = false; for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) if (R.ec[R.adj[k]] <= 8) { ok = true; break; } if (!ok) continue; const d = Math.hypot(R.nx[n * 2] - x, R.nx[n * 2 + 1] - z); if (d < bd) { bd = d; best = n; } }
  return best;
}
function dijkstra(a, b) {
  if (a < 0 || b < 0) return null;
  const dist = new Float32Array(R.nn).fill(Infinity), prev = new Int32Array(R.nn).fill(-1), prevE = new Int32Array(R.nn).fill(-1); dist[a] = 0;
  const heap = [[0, a]]; const push = (d, n) => { heap.push([d, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  let seen = 0;
  while (heap.length) {
    const [d, n] = pop(); if (d > dist[n]) continue; if (n === b) break; if (++seen > 60000) break;
    for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) { const e = R.adj[k], c = R.ec[e]; if (c > 8) continue; const m = R.ea[e] === n ? R.eb[e] : R.ea[e], w = R.len[e] * (c <= 3 ? .8 : c >= 6 ? 1.3 : 1); if (d + w < dist[m]) { dist[m] = d + w; prev[m] = n; prevE[m] = e; push(d + w, m); } }
  }
  if (!isFinite(dist[b])) return null;
  const pts = []; let n = b; let len = 0;
  while (n !== a && n >= 0) { const e = prevE[n]; const E = edgePts(e); if (R.ea[e] === n) E.reverse(); for (let i = E.length - 1; i >= 0; i--) pts.push(E[i]); len += R.len[e]; n = prev[n]; }
  pts.reverse(); return { pts, len };
}
function newPickup() {
  for (let tries = 0; tries < 60; tries++) {
    const cands = chunksAround(P.x, P.z, 380), [c] = mpick(cands), n = R.bin.start[c + 1] - R.bin.start[c]; if (!n) continue;
    const e = R.bin.ids[R.bin.start[c] + Math.floor(Math.random() * n)]; if (R.ec[e] > 6 || R.len[e] < 20) continue;
    const ps = R.len[e] * mr(.3, .7); edgeAt(e, ps, _pe); const side = Math.random() < .5 ? 1 : -1, w = R.ew[e];
    const x = _pe.x + _pe.dz * side * (w / 2 - 1), z = _pe.z - _pe.dx * side * (w / 2 - 1), d = Math.hypot(x - P.x, z - P.z);
    if (d < 90 || d > 380) continue;
    const fa = freeAt(e, side, ps); if (fa !== undefined && fa < .3) continue; const pOff = Math.min(w / 2 + .9, fa === undefined ? w / 2 + .9 : fa); MS.pick = { x, z, px: _pe.x + _pe.dz * side * pOff, pz: _pe.z - _pe.dx * side * pOff }; MS.state = 'seek'; MS.who = mpick(NAMES); MS.routeT = 0;
    beamP.position.set(x, 0, z); beamP.visible = true;
    if (waitPerson) freeHuman(waitPerson); waitPerson = newHuman(FEMALE.has(MS.who) ? 2 : Math.random() < .55 ? 0 : 1);
    if (waitPerson) { waitPerson.x = MS.pick.px; waitPerson.z = MS.pick.pz; waitPerson.y = 0; waitPerson.mode = 'idle'; waitPerson.vis = true; }
    hudMission(); return;
  }
  MS.wait = 1;
}
function finishBoard() {
  const opts = DEST.filter(d => { const dd = Math.hypot(d.x - P.x, d.z - P.z); return dd > 500 && dd < 3600; });
  MS.dest = mpick(opts.length ? opts : DEST);
  const r = dijkstra(nearestNode(P.x, P.z), nearestNode(MS.dest.x, MS.dest.z)); const len = r ? r.len : Math.hypot(MS.dest.x - P.x, MS.dest.z - P.z) * 1.4;
  MS.total = MS.timer = Math.round(25 + len / 8.6); MS.fare = Math.round((80 + len * .09) / 10) * 10; MS.crashes = 0; MS.state = 'ride'; MS.route = r; MS.routeT = 2;
  beamP.visible = false; passengerMesh.visible = false; beamD.position.set(MS.dest.x, 0, MS.dest.z); beamD.visible = true;
  const [l, en] = mpick(PICK_LINES); say(MS.who, l.replace('{d}', MS.dest.n), en.replace('{d}', MS.dest.n) + ` About ${(len / 1000).toFixed(1)} km.`);
  audio.ding(.5); hudMission();
}
function passSeat(rec) {
  if (!rec || rec.id === 'own') return [.25, .22, -.42, 0, 'sit'];
  const m = MODELS[rec.id]; if (!m) return [.3, .2, -.5, 0, 'sit'];
  if (m.cat === 'bike') return [0, .33, -.32, 0, 'ride'];
  if (m.cat === 'rick') return m.seats[1] ? m.seats[1].slice(0, 5) : [.25, .22, -.42, 0, 'sit'];
  if (m.cat === 'truck') return [.6, .9, 2.3, 0, 'sit'];
  return [.36, m.seats[0][1], -Math.min(.75, m.spec.L * .12), 0, 'sit'];
}
function board() {
  const h = waitPerson, rec = P.vehRec; waitPerson = null;
  P.vx = P.vz = 0; P.r = 0; P.speed = 0;
  if (!h || !rec) { finishBoard(); return; }
  const ps = passSeat(rec), W = rec.W || 1.3, v = { x: P.x, z: P.z, h: P.h }, side = ps[0] >= 0 ? 1 : -1;
  const door = vehLocal(v, side * (W / 2 + .55), ps[2]), seatW = vehLocal(v, ps[0], ps[2]), start = { x: h.x, z: h.z };
  const [camA, camB] = safeCamPair(door.x, door.z, [[vehLocal(v, side * (W / 2 + 4.6), ps[2] + 3.2), vehLocal(v, side * (W / 2 + 3.1), ps[2] - 1.4)], [vehLocal(v, side * (W / 2 + 2.2), ps[2] + 4), vehLocal(v, side * (W / 2 + 1.8), ps[2] + 1.6)],
    [vehLocal(v, side * (W / 2 + 1.2), ps[2] + 6), vehLocal(v, side * (W / 2 + 1.2), ps[2] + 3.6)], [vehLocal(v, -side * (W / 2 + 3), ps[2] + 3), vehLocal(v, -side * (W / 2 + 2.2), ps[2] + .8)], [vehLocal(v, 0, ps[2] + 7), vehLocal(v, 0, ps[2] + 5)]]);
  MS.passH = h; MS.passRec = rec; MS.passSeat = ps; h.vis = true; beamP.visible = false;
  startCut(2.7, (f, dt) => {
    const cf = ease(f); camLookAt(lerp(camA.x, camB.x, cf), camA.high ? 6 : lerp(1.35, 1.6, cf), lerp(camA.z, camB.z, cf), lerp(door.x, seatW.x, cf * .5), 1.0, lerp(door.z, seatW.z, cf * .5));
    if (f < .55) { const w = ease(seg01(f, 0, .55)); h.mode = 'walk'; h.anim = null; h.x = lerp(start.x, door.x, w); h.z = lerp(start.z, door.z, w); h.y = 0; h.yaw = Math.atan2(door.x - start.x, door.z - start.z); h.ph += dt * 7; }
    else { const w = seg01(f, .55, .92); h.mode = 'keys'; h.anim = (A, RO) => { A.fill(0); RO.fill(0); seatBlend(A, RO, w, Math.sin(w * Math.PI) * .9); if (ps[4] === 'ride') { A[HB.LTH * 3 + 2] = .22 * w; A[HB.RTH * 3 + 2] = -.22 * w; } };
      h.x = lerp(door.x, seatW.x, ease(w)); h.z = lerp(door.z, seatW.z, ease(w)); h.y = lerp(0, ps[1] + (rec.y0 || 0), ease(w)); h.yaw = lerpAng(h.yaw, P.h + (ps[3] || 0), Math.min(1, dt * 5)); }
  }, () => { P.mode = 'drive'; h.mode = ps[4]; h.anim = null; snapChaseCam(); finishBoard(); });
}
function placePassenger() {
  const h = MS.passH, rec = MS.passRec; if (!h || !rec || CUT.on) return;
  const ps = MS.passSeat; _sw.set(ps[0], ps[1] + (rec.y0 || 0), ps[2]); rec.group.localToWorld(_sw);
  h.x = _sw.x; h.y = _sw.y; h.z = _sw.z; h.yaw = rec.group.rotation.y + (ps[3] || 0); h.mode = ps[4]; h.vis = !(camMode === 2 && P.vehRec === rec);
}
function releasePassenger(walk = true) {
  const h = MS.passH; if (!h) return; MS.passH = null; MS.passRec = null;
  if (walk) { const a = P.h + Math.PI / 2; h.y = 0; h.anim = null; PL.flee.push({ h, t: 6, dx: Math.sin(a) * .35, dz: Math.cos(a) * .35, walk: true }); } else freeHuman(h);
}
function dropOff() {
  const frac = MS.timer / MS.total, tip = Math.round((frac * .45 * MS.fare + (MS.crashes ? 0 : 40)) / 10) * 10, earned = MS.fare + tip, r = clamp(5 - MS.crashes * .8 - (frac < .15 ? .5 : 0), 1, 5);
  money += earned; rides++; ratingSum += r; settings.best = Math.max(settings.best, money); saveSettings();
  const [l, en] = mpick(DROP_LINES), h = MS.passH, rec = MS.passRec, ps = MS.passSeat;
  const finish = () => { say(MS.who, l, `${en} Fare Rs ${earned.toLocaleString('en-US')}${tip ? `, incl. Rs ${tip} tip` : ''}.`); audio.ding(1); endRide(); };
  if (!h || !rec) { finish(); return; }
  P.vx = P.vz = 0; P.r = 0; P.speed = 0;
  const W = rec.W || 1.3, v = { x: P.x, z: P.z, h: P.h }, side = ps[0] >= 0 ? 1 : -1, seatW = vehLocal(v, ps[0], ps[2]), door = vehLocal(v, side * (W / 2 + .55), ps[2]), front = vehLocal(v, side * (W / 2 + .7), (rec.seat ? rec.seat[2] : .4) + .2);
  let away = vehLocal(v, side * (W / 2 + 4.5), ps[2] - 1.5); if (!losClear(door.x, door.z, away.x, away.z)) away = vehLocal(v, side * (W / 2 + .8), ps[2] - 5);
  const [camA, camB] = safeCamPair(door.x, door.z, [[vehLocal(v, side * (W / 2 + 4.2), ps[2] - 2.6), vehLocal(v, side * (W / 2 + 3.4), ps[2] + 2.4)], [vehLocal(v, side * (W / 2 + 2), ps[2] - 3.6), vehLocal(v, side * (W / 2 + 1.8), ps[2] + 3.2)],
    [vehLocal(v, side * (W / 2 + 1.2), ps[2] - 5.6), vehLocal(v, side * (W / 2 + 1.2), ps[2] + 5)], [vehLocal(v, -side * (W / 2 + 3), ps[2] - 2.6), vehLocal(v, -side * (W / 2 + 2.6), ps[2] + 2.4)], [vehLocal(v, 0, ps[2] - 7), vehLocal(v, 0, ps[2] + 6.5)]]);
  beamD.visible = false;
  startCut(3.4, (f, dt) => {
    const cf = ease(f); camLookAt(lerp(camA.x, camB.x, cf), camA.high ? 6 : lerp(1.4, 1.65, cf), lerp(camA.z, camB.z, cf), lerp(door.x, front.x, cf), 1.05, lerp(door.z, front.z, cf));
    if (f < .35) { const w = seg01(f, 0, .35); h.mode = 'keys'; h.anim = (A, RO) => { A.fill(0); RO.fill(0); seatBlend(A, RO, 1 - w, Math.sin(w * Math.PI) * .9); }; h.x = lerp(seatW.x, door.x, ease(w)); h.z = lerp(seatW.z, door.z, ease(w)); h.y = lerp(ps[1] + (rec.y0 || 0), 0, ease(w)); }
    else if (f < .62) { const w = seg01(f, .35, .62); h.mode = 'keys'; h.x = lerp(door.x, front.x, ease(Math.min(1, w * 2))); h.z = lerp(door.z, front.z, ease(Math.min(1, w * 2))); h.y = 0; h.yaw = P.h - side * Math.PI / 2 * .8;
      h.anim = (A, RO) => { A.fill(0); RO.fill(0); A[HB.RUA * 3] = -1.2 * Math.sin(w * Math.PI); A[HB.RFA * 3] = -.4; A[HB.LUA * 3 + 2] = .08; A[HB.LFA * 3] = -.2; A[HB.HED * 3] = .08; }; }
    else { const w = ease(seg01(f, .62, 1)); h.mode = 'walk'; h.anim = null; h.ph += dt * 6; h.x = lerp(front.x, away.x, w); h.z = lerp(front.z, away.z, w); h.y = 0; h.yaw = Math.atan2(away.x - front.x, away.z - front.z); }
  }, () => { P.mode = 'drive'; MS.passH = null; MS.passRec = null; h.anim = null; snapChaseCam(); PL.flee.push({ h, t: 5, dx: Math.sin(Math.atan2(away.x - front.x, away.z - front.z)) * .35, dz: Math.cos(Math.atan2(away.x - front.x, away.z - front.z)) * .35, walk: true }); finish(); });
}
function failRide() { const [l, en] = mpick(LATE_LINES); say(MS.who, l, en + ' No fare this time.'); releasePassenger(true); endRide(); }
function endRide() { MS.state = 'idle'; MS.wait = 2.2; MS.dest = null; MS.route = null; beamD.visible = false; passengerMesh.visible = false; hudMission(); hudWallet(); }
function updateMission(dt) {
  if (MS.state === 'idle') { MS.wait -= dt; if (MS.wait <= 0) newPickup(); return; }
  if (P.mode !== 'drive' && MS.state === 'seek') return;
  const tgt = MS.state === 'seek' ? MS.pick : MS.dest;
  if (MS.state === 'seek') { if (waitPerson) { waitPerson.yaw = Math.atan2(P.x - waitPerson.x, P.z - waitPerson.z); waitPerson.mode = Math.hypot(P.x - waitPerson.x, P.z - waitPerson.z) < 40 ? 'wave' : 'idle'; } if (Math.hypot(P.x - tgt.x, P.z - tgt.z) < 7 && Math.abs(P.speed) < 5) board(); }
  else { MS.timer -= dt; if (Math.hypot(P.x - tgt.x, P.z - tgt.z) < 10 && Math.abs(P.speed) < 6 && P.mode === 'drive' && P.vehRec === MS.passRec) dropOff(); else if (MS.timer <= 0) failRide(); }
  MS.routeT -= dt; if (MS.routeT <= 0 && tgt) { MS.routeT = 1.5; MS.route = dijkstra(nearestNode(P.x, P.z), nearestNode(tgt.x, tgt.z)); }
}

