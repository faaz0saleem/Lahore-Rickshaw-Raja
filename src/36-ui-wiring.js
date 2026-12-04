/* ================= UI wiring ================= */
let state = 'loading';
function chipsFor(group) {
  if (group === 'time') return TIME_ORDER.map(k => ({ v: k, label: TIMES[k].label, ur: TIMES[k].ur, on: settings.time === k }));
  if (group === 'quality') return [{ v: 'ultra', label: 'Ultra', on: settings.quality === 'ultra' }, { v: 'high', label: 'High', on: settings.quality === 'high' }, { v: 'low', label: 'Fast', on: settings.quality === 'low' }];
  if (group === 'rain') { const r = settings.rain || 'auto'; return [{ v: 'auto', label: 'At night', ur: 'رات کو', on: r === 'auto' }, { v: 'on', label: 'Always', on: r === 'on' }, { v: 'off', label: 'Off', on: r === 'off' }]; }
  if (group === 'blood') return [{ v: 'on', label: 'On', on: settings.blood !== false }, { v: 'off', label: 'Off', on: settings.blood === false }];
  return [{ v: 'on', label: 'On', on: settings.sound }, { v: 'off', label: 'Off', on: !settings.sound }];
}
function syncChips() {
  document.querySelectorAll('.chips').forEach(el => {
    const g = el.dataset.group; el.innerHTML = '';
    for (const c of chipsFor(g)) {
      const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.setAttribute('aria-pressed', c.on ? 'true' : 'false');
      b.innerHTML = `<span>${c.label}</span>${c.ur ? `<span class="u" lang="ur">${c.ur}</span>` : ''}`;
      b.onclick = () => { if (g === 'time') { if (MAT.world) setTime(c.v); else { settings.time = c.v; saveSettings(); curEnv = envState(TIMES[c.v]); syncChips(); } } else if (g === 'quality') { settings.quality = c.v; manualQ = true; saveSettings(); if (MAT.world) setupQuality(); syncChips(); } else if (g === 'blood') { settings.blood = c.v === 'on'; saveSettings(); syncChips(); } else if (g === 'rain') { settings.rain = c.v; saveSettings(); syncChips(); } else setSound(c.v === 'on'); };
      el.appendChild(b);
    }
  });
}
function setSound(on) { settings.sound = on; saveSettings(); audio.setOn(on); syncChips(); $('bSound').textContent = on ? 'Sound' : 'Muted'; }
function start() {
  audio.init(); audio.resume(); state = 'play'; $('intro').hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch;
  camPos.set(P.x - Math.sin(P.h) * 6.4, 3, P.z - Math.cos(P.h) * 6.4); camLook.set(P.x, 1, P.z); canvas.focus();
  if (MS.state === 'idle') MS.wait = .6; hudWallet(); hudMission(); roadNameShown = '#'; updateRoadName();
  say('Raja', 'Chalo, kaam pe!', 'Off to work. Find your first sawari at the marigold beam. Press M for the map.');
  areaShown = ''; areaHold = 4.8; setTimeout(() => { areaHold = 0; areaShown = ''; updateArea(true); }, 4800);
}
function pause(on) { if (state !== 'play' && state !== 'pause') return; state = on ? 'pause' : 'play'; $('pause').hidden = !on; hudWallet(); updateDamageHud(); if (on) for (const k in keys) keys[k] = 0; else canvas.focus(); }
$('startBtn').onclick = start; $('resumeBtn').onclick = () => pause(false);
$('repairBtn').onclick = () => { const c = repairCost(); if (money < c) return; money -= c; repairPlayer(); hudWallet(); say('Mistri', 'Gaari bilkul theek ho gayi!', `Repaired for Rs ${c}. Good as new.`); };
$('bTime').onclick = () => setTime(TIME_ORDER[(TIME_ORDER.indexOf(settings.time) + 1) % 4]);
$('bCam').onclick = () => { camMode = (camMode + 1) % 3; };
$('bMap').onclick = () => mapOpen(true);
$('bSound').onclick = () => setSound(!settings.sound);
$('bPause').onclick = () => pause(true);
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand' };
addEventListener('keydown', e => {
  if (state === 'intro') { if (e.code === 'Enter' && !$('startBtn').disabled) start(); return; }
  if (CUT.on && state === 'play' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF')) { skipCut(); e.preventDefault(); return; }
  if (state === 'loading') return;
  const k = KEYMAP[e.code]; if (k) { if (state === 'play') keys[k] = 1; e.preventDefault(); return; }
  if (e.repeat) return;
  if (state === 'map') { if (e.code === 'Escape' || e.code === 'KeyM') mapOpen(false); return; }
  if (e.code === 'KeyM') { mapOpen(true); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') pause(state !== 'pause');
  else if (state !== 'play') return;
  else if (e.code === 'KeyH') audio.horn(1, 1);
  else if (e.code === 'KeyC') camMode = (camMode + 1) % 3;
  else if (e.code === 'KeyT') $('bTime').onclick();
  else if (e.code === 'KeyN') setSound(!settings.sound);
  else if (e.code === 'KeyF') toggleVehicle();
  else if (e.code === 'KeyR' && P.mode === 'drive') { placeOnRoad(P.x, P.z); say('Raja', 'Wapas sarak par.', 'Back on the road.'); }
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
for (const [id, k] of [['tLeft', 'left'], ['tRight', 'right'], ['tGas', 'up'], ['tBrake', 'down']]) {
  const el = $(id), on = e => { e.preventDefault(); keys[k] = 1; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} }, off = () => { keys[k] = 0; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
}
$('tHorn').addEventListener('pointerdown', e => { e.preventDefault(); audio.horn(1, 1); });
$('tEnter').addEventListener('pointerdown', e => { e.preventDefault(); toggleVehicle(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(true); });

