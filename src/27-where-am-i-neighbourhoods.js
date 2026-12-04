/* ================= where am I: neighbourhoods ================= */
let areaShown = '', areaT = 0, areaHold = 0;
function areaAt(x, z) {
  let sub = null, main = null;
  for (const a of AREAS) { if (x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1 || !pointInPoly(x, z, a.p)) continue; if (a.k === 1) { if (!main || a.a < main.a) main = a; } else if (!sub || a.a < sub.a) sub = a; }
  if (!main && !sub) { let bd = 650; for (const q of AREA_PTS) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; sub = q; } } }
  if (!main) { main = sub; sub = null; }
  return { main, sub };
}
const areaLabel = a => a ? (a.en || a.ur) : '';
function updateArea(force) {
  const { main, sub } = areaAt(P.x, P.z), key = areaLabel(main) + '|' + areaLabel(sub);
  const tag = $('areaTag'); if (main) { tag.hidden = false; tag.textContent = areaLabel(sub) && areaLabel(sub) !== areaLabel(main) ? areaLabel(main) + ' · ' + areaLabel(sub) : areaLabel(main); } else tag.hidden = true;
  if (areaHold > 0 && !force) return;
  if (key === areaShown && !force) return; const first = !areaShown; areaShown = key; if (!main) return;
  $('apSub').textContent = sub && areaLabel(sub) !== areaLabel(main) ? areaLabel(sub) : 'Lahore';
  $('apEn').textContent = areaLabel(main); $('apUr').textContent = main.ur && main.en ? main.ur : '';
  $('areaPop').classList.add('show'); areaT = first ? 5 : 4;
}

