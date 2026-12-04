/* ================= traffic on the real road graph ================= */
const VT = { car: { spd: [9.5, 13.5], circles: [1.05, -1.05], r: 1.05, len: 3.5, maxc: 5 }, rick: { spd: [7.5, 10], circles: [.55, -.55], r: .85, len: 2.7, maxc: 7 }, bike: { spd: [9.5, 13], circles: [0], r: .55, len: 1.6, maxc: 7 }, truck: { spd: [6.5, 9], circles: [2.6, .6, -1.6, -3.2], r: 1.25, len: 7.6, maxc: 4 } };
const laneCache = new Map();
function lane(e, dir) {
  const key = e * 2 + (dir > 0 ? 1 : 0); let L = laneCache.get(key); if (L) return L;
  const P = edgePts(e); if (dir < 0) P.reverse();
  const w = R.ew[e], one = R.ef[e] & 3, off = one ? Math.min(w * .15, 1.5) : clamp(w * .25, 1.2, 3.4);
  const Q = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [p[0] + dz / l * off, p[1] - dx / l * off]; });
  const n0 = dir > 0 ? R.ea[e] : R.eb[e], n1 = dir > 0 ? R.eb[e] : R.ea[e];
  let r0 = R.rad[n0] > 1 ? R.rad[n0] : 0, r1 = R.rad[n1] > 1 ? R.rad[n1] : 0; const tot = R.len[e];
  if (tot - r0 - r1 < 2) { const k = Math.max(0, (tot - 2) / Math.max(.01, r0 + r1)); r0 *= k; r1 *= k; }
  const T2 = trimPoly(Q, r0, r1); const pts = T2.length >= 2 ? T2 : Q; const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  L = { pts, cum, len: Math.max(.1, cum[cum.length - 1]), n0, n1, e, dir }; laneCache.set(key, L); if (laneCache.size > 20000) laneCache.clear(); return L;
}
function lanePos(L, s, out) {
  let i = 1; while (i < L.pts.length - 1 && L.cum[i] < s) i++;
  const a = L.pts[i - 1], b = L.pts[i], seg = (L.cum[i] - L.cum[i - 1]) || 1, f = clamp((s - L.cum[i - 1]) / seg, 0, 1);
  out.x = lerp(a[0], b[0], f); out.z = lerp(a[1], b[1], f); out.h = Math.atan2(b[0] - a[0], b[1] - a[1]); return out;
}
function allowed(e, n, maxc) { // can a vehicle leave node n along edge e?
  const c = R.ec[e]; if (c > maxc || c === 8) return 0;
  const dir = R.ea[e] === n ? 1 : -1, one = R.ef[e] & 3; if (one === 1 && dir < 0) return 0; if (one === 2 && dir > 0) return 0; return dir;
}
const traffic = [];
function chooseNext(v) {
  const n = v.L.n1, cands = [];
  const hx = Math.sin(v.h), hz = Math.cos(v.h);
  for (let k = R.adjS[n]; k < R.adjS[n + 1]; k++) {
    const e = R.adj[k]; if (e === v.L.e) continue; const dir = allowed(e, n, v.T.maxc); if (!dir) continue;
    const L2 = lane(e, dir), a = L2.pts[0], b = L2.pts[Math.min(1, L2.pts.length - 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const cs = (dx * hx + dz * hz) / l; cands.push([L2, 1 + Math.max(0, cs) * 3 + (R.ec[e] <= 3 ? 1 : 0)]);
  }
  if (!cands.length) { const dir = -v.L.dir; return lane(v.L.e, dir); }
  let tot = cands.reduce((s, c) => s + c[1], 0), r = Math.random() * tot; for (const [L2, w] of cands) { if ((r -= w) <= 0) return L2; } return cands[0][0];
}
const _o = {};
function startTurn(v) {
  const L2 = chooseNext(v), p0 = v.L.pts[v.L.pts.length - 1], p3 = L2.pts[0];
  const t0x = Math.sin(v.h), t0z = Math.cos(v.h), b1 = L2.pts[Math.min(1, L2.pts.length - 1)], tl = Math.hypot(b1[0] - p3[0], b1[1] - p3[1]) || 1, t1x = (b1[0] - p3[0]) / tl, t1z = (b1[1] - p3[1]) / tl;
  const d = Math.max(2, Math.hypot(p3[0] - p0[0], p3[1] - p0[1])) / 2.6;
  v.bz = [p0[0], p0[1], p0[0] + t0x * d, p0[1] + t0z * d, p3[0] - t1x * d, p3[1] - t1z * d, p3[0], p3[1]];
  let L = 0, px = p0[0], pz = p0[1]; for (let i = 1; i <= 8; i++) { const q = bez(v.bz, i / 8); L += Math.hypot(q[0] - px, q[1] - pz); px = q[0]; pz = q[1]; }
  v.blen = Math.max(.5, L); v.t = 0; v.phase = 1; v.next = L2; v.sharp = 1 - Math.max(0, t0x * t1x + t0z * t1z);
}
function bez(b, t) { const u = 1 - t; return [u * u * u * b[0] + 3 * u * u * t * b[2] + 3 * u * t * t * b[4] + t * t * t * b[6], u * u * u * b[1] + 3 * u * u * t * b[3] + 3 * u * t * t * b[5] + t * t * t * b[7]]; }
const trafficTarget = () => settings.quality === 'ultra' ? 170 : settings.quality === 'high' ? 110 : 50;
function trySpawnVehicle(nearOnly) {
  const cands = chunksAround(P.x, P.z, 330);
  for (let tries = 0; tries < 14; tries++) {
    const [c] = mpick(cands), bin = R.bin, n = bin.start[c + 1] - bin.start[c]; if (!n) continue;
    { const chk = chunks.get(c); if (chk && chk.nb >= 0 && Math.random() > clamp(chk.nb / 140, .05, 1)) continue; }
    const e = bin.ids[bin.start[c] + Math.floor(Math.random() * n)];
    if (R.ec[e] >= 5 && Math.random() < .55) continue; // main roads carry most of the traffic
    const [cx0, cz0] = chunkCenter(c), zone = zoneAt(cx0, cz0), id = pickModel(zone), M = MODELS[id], T = M.T;
    const dirA = allowed(e, R.ea[e], T.maxc), dirB = allowed(e, R.eb[e], T.maxc); const dir = dirA && dirB ? (Math.random() < .5 ? 1 : -1) : dirA || dirB; if (!dir) continue;
    const L = lane(e, dir), s = Math.random() * L.len; lanePos(L, s, _o);
    const d = Math.hypot(_o.x - P.x, _o.z - P.z); if (d < 55 || d > 330) continue;
    if (state === 'play' && !nearOnly) { const vx = _o.x - camera.position.x, vz = _o.z - camera.position.z, fx = Math.sin(P.h), fz = Math.cos(P.h); if (vx * fx + vz * fz > 0 && d < 170) continue; }
    if (traffic.some(o => Math.hypot(o.x - _o.x, o.z - _o.z) < Math.max(10, T.len + 3))) continue;
    const v = Object.assign(newFleetVehicle(id), { L, s, x: _o.x, z: _o.z, h: _o.h, speed: mr(2, 6), target: mr(...T.spd) * (R.ec[e] <= 3 ? 1 : .8), phase: 0, stuck: 0, ghost: 0, honkT: 0, zone });
    traffic.push(v); return true;
  }
  return false;
}
function updateTraffic(dt) {
  for (let i = traffic.length - 1; i >= 0; i--) { const v = traffic[i]; if (Math.hypot(v.x - P.x, v.z - P.z) > (v.custom ? 650 : 400)) removeVehicle(v, i); }
  updateDensity(dt);
  let spawns = 0; while (traffic.filter(v => !v.parked).length < trafficTarget() * DENS.traffic && spawns++ < 4) if (!trySpawnVehicle(false)) break;
  for (const v of traffic) {
    if (v.parked) { v.speed = 0; knockStep(v, dt); continue; }
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    let want = v.target * (v.phase === 1 ? lerp(1, .45, clamp(v.sharp, 0, 1)) : 1), byPlayer = false, blocker = null; v.atLight = false;
    if (v.phase === 0) { const sg = laneSignals(v.L); if (sg) for (const g of sg) { const dist = g.s - v.s - v.T.len / 2; if (dist < -.5 || dist > 40) continue; const st = sigState(g.ph); if (st === 0 || (st === 1 && dist > 7)) { const w2 = Math.max(0, (dist - 2) * 1.1); if (w2 < want) { want = w2; v.atLight = true; } } } }
    if (v.ghost <= 0) for (const o of traffic) {
      if (o === v) continue; const rx = o.x - v.x, rz = o.z - v.z, ahead = rx * fx + rz * fz; if (ahead <= 0 || ahead > 14) continue; if (Math.abs(rx * fz - rz * fx) > 2.1) continue;
      const w2 = Math.max(0, (ahead - v.T.len / 2 - o.T.len / 2 - 1.5) * 1.6); if (w2 < want) { want = w2; blocker = o; }
    }
    v.queued = v.atLight || (!!blocker && !!blocker.queued);
    if (v.phase === 0) for (const q of [0, 8, 16]) { const a = BUMPS.get(bumpKey(v.x + fx * q, v.z + fz * q)); if (a) for (const b of a) { const rx = b.x - v.x, rz = b.z - v.z, along = rx * fx + rz * fz; if (along < -1.5 || along > 18 || Math.abs(rx * fz - rz * fx) > b.hw + .6) continue; const lim = b.h > .05 ? 2.4 + Math.max(0, along - 2.5) * .5 : 6.5 + along * .3; if (lim < want) want = lim; } }
    { const rx = P.x - v.x, rz = P.z - v.z, ahead = rx * fx + rz * fz; if (ahead > 0 && ahead < 15 && Math.abs(rx * fz - rz * fx) < 2.4) { const w2 = Math.max(0, (ahead - v.T.len / 2 - 2.6) * 1.6); if (w2 < want) { want = w2; byPlayer = true; } } }
    v.speed += clamp(want - v.speed, -14 * dt, 4.5 * dt);
    if (v.speed < .3 && want < .3 && !v.queued) v.stuck += dt; else v.stuck = Math.max(0, v.stuck - dt);
    if (v.stuck > 4 && !byPlayer) { v.ghost = 2.5; v.stuck = 0; } v.ghost -= dt;
    if (byPlayer && v.speed < 1) { v.honkT -= dt; if (v.honkT <= 0) { v.honkT = mr(1.6, 3.5); if (state === 'play') audio.horn(.5 / (1 + Math.hypot(P.x - v.x, P.z - v.z) * .05), mr(.8, 1.2)); } }
    if (v.phase === 0) {
      v.s += v.speed * dt;
      if (v.s >= v.L.len) { const over = v.s - v.L.len; startTurn(v); v.t = over / v.blen; }
      else { lanePos(v.L, v.s, _o); v.x = _o.x; v.z = _o.z; v.h = _o.h; }
    }
    if (v.phase === 1) {
      v.t += v.speed * dt / v.blen;
      if (v.t >= 1) { v.L = v.next; v.s = (v.t - 1) * v.blen; v.phase = 0; lanePos(v.L, v.s, _o); v.x = _o.x; v.z = _o.z; v.h = _o.h; }
      else { const q = bez(v.bz, v.t), q2 = bez(v.bz, Math.min(1, v.t + .02)); v.x = q[0]; v.z = q[1]; if (Math.hypot(q2[0] - q[0], q2[1] - q[1]) > 1e-4) v.h = Math.atan2(q2[0] - q[0], q2[1] - q[1]); }
    }
    knockStep(v, dt);
  }
}


function knockStep(v, dt) {
    if (v.stun > 0 || v.kx || v.kz) {
    v.stun = (v.stun || 0) - dt; const dk = Math.exp(-dt * 2.2);
    v.ox = (v.ox || 0) + (v.kx || 0) * dt; v.oz = (v.oz || 0) + (v.kz || 0) * dt; v.oh = (v.oh || 0) + (v.kr || 0) * dt;
    v.kx = (v.kx || 0) * dk; v.kz = (v.kz || 0) * dk; v.kr = (v.kr || 0) * dk; if (Math.abs(v.kx) + Math.abs(v.kz) < .05) v.kx = v.kz = 0;
    if (v.stun > 0) v.speed *= Math.exp(-dt * 3);
  }
  if (!(v.stun > 0) && (v.ox || v.oz || v.oh)) { const dk = Math.exp(-dt * .7); v.ox *= dk; v.oz *= dk; v.oh *= dk; if (Math.abs(v.ox) + Math.abs(v.oz) < .02) v.ox = v.oz = v.oh = 0; }
}
