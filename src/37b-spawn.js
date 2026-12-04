/* ================= choose where to start ================= */
const SPAWN_GROUPS = [['Old Lahore', ['foodstreet', 'wazirkhan', 'datadarbar', 'anarkali', 'mallroad', 'station', 'shalimar']], ['Gulberg & Cantt', ['liberty', 'mmalam', 'gaddafi', 'fortress', 'airport']], ['Model Town & DHA', ['modeltown', 'yblock', 'dha5', 'dha6', 'dha7', 'packages']]];
let spawnBusy = false, spawnSeq = 0;
function buildSpawnChips() {
  const box = $('spawns'); box.innerHTML = '';
  for (const [title, keys2] of SPAWN_GROUPS) {
    const sps = keys2.map(k => SPAWNS.find(s => s.k === k)).filter(Boolean); if (!sps.length) continue;
    const h = document.createElement('div'); h.className = 'grp'; h.textContent = title; box.appendChild(h);
    const row = document.createElement('div'); row.className = 'row'; box.appendChild(row);
    for (const sp of sps) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'spawn'; b.dataset.k = sp.k;
      const en = document.createElement('span'); en.textContent = sp.en; const ur = document.createElement('span'); ur.className = 'u'; ur.lang = 'ur'; ur.textContent = sp.ur;
      b.append(en, ur); b.onclick = () => { if (state !== 'intro') return; setSpawnView(false); goSpawn(sp.k, (f, label) => prog(.02 + .96 * f, label)); };
      row.appendChild(b);
    }
  }
  syncSpawnChips();
}
function syncSpawnChips() {
  document.querySelectorAll('.spawn').forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === settings.spawn ? 'true' : 'false'); });
  const sp = SPAWNS.find(s => s.k === settings.spawn) || SPAWNS[0]; if (sp) $('chooseCur').textContent = sp.en;
}
function setSpawnView(on) { $('introMain').hidden = on; $('introSpawn').hidden = !on; if (on) { const cur = document.querySelector('.spawn[aria-pressed="true"]'); (cur || document.querySelector('.spawn'))?.focus(); } else $('chooseBtn').focus(); }
$('chooseBtn').onclick = () => { if (state === 'intro' || state === 'loading') setSpawnView(true); };
$('spawnBack').onclick = () => setSpawnView(false);
async function goSpawn(k, onProg) {
  const sp = SPAWNS.find(s => s.k === k) || SPAWNS[0]; if (!sp) return;
  const seq = ++spawnSeq; spawnBusy = true; settings.spawn = sp.k; saveSettings(); syncSpawnChips();
  const b = $('startBtn'); b.disabled = true; $('loadbar').hidden = false;
  onProg(0, `Going to ${sp.en}…`);
  placeOnRoad(sp.x, sp.z, sp.lx, sp.lz);
  cineCenter = [P.x, P.z]; rick.position.set(P.x, .06, P.z); rick.rotation.set(0, P.h, 0);
  await awaitTilesAround(P.x, P.z, Math.min(loadRadius(), 900) + 300); if (seq !== spawnSeq) return;
  onProg(.15, `Raising ${sp.en}…`);
  planChunks(P.x, P.z);
  const near = chunksAround(P.x, P.z, Math.min(loadRadius(), 760)).sort((a, b) => a[1] - b[1]); let n = 0;
  for (const [c] of near) {
    if (!chunks.has(c) && tileReady(c)) buildChunk(c);
    if (++n % 5 === 0) { onProg(.15 + .8 * n / near.length, `Raising ${sp.en}… ${Math.round(n / near.length * 100)}%`); await tick(); if (seq !== spawnSeq) return; }
  }
  refreshLife(P.x, P.z); refreshSigns(P.x, P.z); skyAnchor = { x: P.x, z: P.z };
  for (let i = traffic.length - 1; i >= 0; i--) removeVehicle(traffic[i], i);
  if (typeof resetPeds === 'function') resetPeds();
  if (MS.state !== 'idle' && typeof newPickup === 'function') newPickup();
  onProg(1); spawnBusy = false; b.disabled = false; b.textContent = "Start driving"; $("loadbar").hidden = true;
}
