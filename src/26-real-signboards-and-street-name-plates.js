/* ================= real signboards and street-name plates ================= */
const SLOT_W = 256, SLOT_H = 64;
let signCanvas, signCtx, signTex, signMat, signMesh = null, slotKey, slotSeen, atlasCols, atlasRows, lastSign = { x: 1e9, z: 1e9 };
const keySlot = new Map();
const SIGN_PALS = [['#c0392b', '#fff7e0', '#f4c430'], ['#f4c430', '#2b1600', '#c0392b'], ['#1f7a4d', '#fffbe8', '#f4c430'], ['#1d4e89', '#ffffff', '#e2366f'], ['#fbf6ea', '#9b1c1c', '#1f7a4d'],
  ['#111111', '#ffd43b', '#e2366f'], ['#e2366f', '#ffffff', '#ffd43b'], ['#0f766e', '#ffffff', '#f4a91c'], ['#ffffff', '#1d4e89', '#c0392b'], ['#5a1e22', '#fbe9c8', '#e0a019'], ['#f2f2ee', '#111111', '#2563a8']];
function strHash(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function setupSigns() {
  const W = 2048, H = HIGH() ? 2048 : 1024; [signCanvas, signCtx] = cnv(W, H);
  atlasCols = W / SLOT_W; atlasRows = H / SLOT_H; slotKey = new Array(atlasCols * atlasRows).fill(null); slotSeen = new Float64Array(atlasCols * atlasRows);
  signCtx.fillStyle = '#222326'; signCtx.fillRect(0, 0, SLOT_W, SLOT_H); signCtx.fillStyle = '#8a8d92'; signCtx.fillRect(SLOT_W / 2, 0, SLOT_W / 2, SLOT_H); slotKey[0] = '#reserved';
  signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = ANISO;
  signMat = std({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
function drawSlot(slot, wide, text, kind) {
  const col = slot % atlasCols, row = Math.floor(slot / atlasCols), x = col * SLOT_W, y = row * SLOT_H, w = SLOT_W * (wide ? 2 : 1), h = SLOT_H, c = signCtx;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const ur = /[؀-ۿ]/.test(text);
  let bg, fg, ac;
  if (kind === 'road') { bg = '#17633f'; fg = '#ffffff'; ac = '#ffffff'; }
  else { [bg, fg, ac] = SIGN_PALS[strHash(text) % SIGN_PALS.length]; }
  c.fillStyle = bg; c.fillRect(x, y, w, h);
  if (kind === 'road') { c.strokeStyle = ac; c.lineWidth = 3; c.strokeRect(x + 4, y + 4, w - 8, h - 8); }
  else { c.fillStyle = ac; c.fillRect(x, y + h - 7, w, 7); c.fillRect(x, y, w, 3); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  if (ur) { c.direction = 'rtl'; fitText(c, text, w - 26, 34, URDU, '700'); c.fillText(text, x + w / 2, y + 43); }
  else { c.direction = 'ltr'; const t2 = kind === 'road' ? text : text.toUpperCase(); fitText(c, t2, w - 22, 34, '"Hind", "Segoe UI", sans-serif', '700'); c.fillText(t2, x + w / 2, y + 45); }
  c.restore();
}
function allocSlot(key, wide, now) {
  const N = slotKey.length; let s = -1;
  for (let i = 1; i < N && s < 0; i++) { if (wide && ((i % atlasCols) % 2 || i % atlasCols === atlasCols - 1)) continue; if (slotKey[i] === null && (!wide || slotKey[i + 1] === null)) s = i; }
  if (s < 0) { let bt = now, best = -1; for (let i = 1; i < N; i++) { if (wide && ((i % atlasCols) % 2 || i % atlasCols === atlasCols - 1)) continue; if (slotKey[i] === '#reserved' || (wide && slotKey[i + 1] === '#reserved')) continue; const t = Math.max(slotSeen[i], wide ? slotSeen[i + 1] : 0); if (t < bt) { bt = t; best = i; } } s = best; }
  if (s < 0) return -1;
  for (const j of wide ? [s, s + 1] : [s]) { const k = slotKey[j]; if (k && k !== '#reserved') { const e = keySlot.get(k.replace(/^~/, '')); if (e) { keySlot.delete(k.replace(/^~/, '')); for (const q of e.wide ? [e.s, e.s + 1] : [e.s]) slotKey[q] = null; } } }
  slotKey[s] = key; if (wide) slotKey[s + 1] = '~' + key; keySlot.set(key, { s, wide }); return s;
}
const _sg = { p: [], n: [], u: [], i: [] };
function sgQuad(A, Bv, C, D, uv, nrm) { const b = _sg.p.length / 3; for (const V of [A, Bv, C, D]) _sg.p.push(V[0], V[1], V[2]); for (let k = 0; k < 4; k++) _sg.n.push(nrm[0], nrm[1], nrm[2]); _sg.u.push(...uv); _sg.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
function slotUV(sl, wide) { const col = sl % atlasCols, row = Math.floor(sl / atlasCols), u0 = col / atlasCols + .5 / 2048, u1 = (col + (wide ? 2 : 1)) / atlasCols - .5 / 2048, v1 = 1 - row / atlasRows - .5 / 2048, v0 = 1 - (row + 1) / atlasRows + .5 / 2048; return [u0, v0, u1, v1]; }
const DARK_UV = [.25 / 8, 1 - .5 / 32, .25 / 8, 1 - .5 / 32], POLE_UV = [.75 / 8, 1 - .5 / 32, .75 / 8, 1 - .5 / 32];
function signBoard(cx, cy, cz, a, w, h, sl, wide, depth = .09, twoSided = false) {
  const nx = Math.sin(a), nz = Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a), hw = w / 2;
  const [u0, v0, u1, v1] = slotUV(sl, wide);
  const P = (s2, t, d) => [cx + rx * s2 + nx * d, cy + t, cz + rz * s2 + nz * d];
  sgQuad(P(-hw, 0, 0), P(hw, 0, 0), P(hw, h, 0), P(-hw, h, 0), [u0, v0, u1, v0, u1, v1, u0, v1], [nx, 0, nz]);
  if (twoSided) sgQuad(P(hw, 0, -depth), P(-hw, 0, -depth), P(-hw, h, -depth), P(hw, h, -depth), [u0, v0, u1, v0, u1, v1, u0, v1], [-nx, 0, -nz]);
  const d = DARK_UV;
  sgQuad(P(-hw, h, 0), P(hw, h, 0), P(hw, h, -depth), P(-hw, h, -depth), [d[0], d[1], d[0], d[1], d[0], d[1], d[0], d[1]], [0, 1, 0]);
  sgQuad(P(hw, 0, -depth), P(hw, 0, 0), P(-hw, 0, 0), P(-hw, 0, -depth), [d[0], d[1], d[0], d[1], d[0], d[1], d[0], d[1]], [0, -1, 0]);
  sgQuad(P(hw, 0, 0), P(hw, 0, -depth), P(hw, h, -depth), P(hw, h, 0), [d[0], d[1], d[0], d[1], d[0], d[1], d[0], d[1]], [rx, 0, rz]);
  sgQuad(P(-hw, 0, -depth), P(-hw, 0, 0), P(-hw, h, 0), P(-hw, h, -depth), [d[0], d[1], d[0], d[1], d[0], d[1], d[0], d[1]], [-rx, 0, -rz]);
}
function pole(x, z, h, r = .06) { const q = POLE_UV; for (let k = 0; k < 4; k++) { const a0 = k * Math.PI / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2, x0 = x + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r, x1 = x + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r, mx = Math.cos(a0 + Math.PI / 4), mz = Math.sin(a0 + Math.PI / 4); sgQuad([x1, 0, z1], [x0, 0, z0], [x0, h, z0], [x1, h, z1], [q[0], q[1], q[0], q[1], q[0], q[1], q[0], q[1]], [mx, 0, mz]); } }
function refreshSigns(x, z) {
  if (!signTex) return;
  lastSign = { x, z }; const now = performance.now(), RS = HIGH() ? 250 : 170, list = [];
  for (const [c] of chunksAround(x, z, RS)) {
    const TL = tileOfChunk(c), SG = TL && TL.st === 2 ? TL.SGN : null;
    if (SG && SG.bin) for (const i of inChunk(SG.bin, c)) { const d = Math.hypot(SG.xy[i * 2] - x, SG.xy[i * 2 + 1] - z); if (d < RS) list.push([d, 'S' + SG.key + ':' + i, i, SG]); }
    for (const n of inChunk(R.nbin, c)) {
      if (R.adjS[n + 1] - R.adjS[n] < 3) continue; const nx0 = R.nx[n * 2], nz0 = R.nx[n * 2 + 1], d = Math.hypot(nx0 - x, nz0 - z); if (d > RS * .8) continue;
      const seen = new Set(); let cnt = 0;
      for (let k = R.adjS[n]; k < R.adjS[n + 1] && cnt < 2; k++) { const e = R.adj[k]; if (R.ec[e] > 6 || R.en[e] === 65535) continue; const nm = R.names[R.en[e]]; if (!nm || seen.has(nm)) continue; seen.add(nm); cnt++; list.push([d + 1, 'R' + n + '_' + e, -1, n, e, nm]); }
    }
  }
  list.sort((a, b) => a[0] - b[0]); const cap = Math.floor(slotKey.length * .8); if (list.length > cap) list.length = cap;
  _sg.p = []; _sg.n = []; _sg.u = []; _sg.i = []; let dirty = false;
  for (const it of list) {
    const key = it[1], isShop = it[2] >= 0, SGN = isShop ? it[3] : null, wide = isShop ? SGN.k[it[2]] === 1 : false;
    let e = keySlot.get(key);
    if (!e) { const text = isShop ? SGN.names[SGN.name[it[2]]] : it[5]; const sl = allocSlot(key, wide, now); if (sl < 0) continue; drawSlot(sl, wide, text, isShop ? 'shop' : 'road'); dirty = true; e = keySlot.get(key); }
    slotSeen[e.s] = now; if (e.wide) slotSeen[e.s + 1] = now;
    if (isShop) { const i = it[2]; signBoard(SGN.xy[i * 2], SGN.y[i], SGN.xy[i * 2 + 1], SGN.a[i], SGN.w[i], SGN.h[i], e.s, e.wide); }
    else {
      const n = it[3], ed = it[4], P2 = edgePts(ed); if (R.eb[ed] === n) P2.reverse(); if (P2.length < 2) continue;
      let dx = P2[1][0] - P2[0][0], dz = P2[1][1] - P2[0][1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const w = R.ew[ed], off = R.rad[n] + 1.2, px = R.nx[n * 2] + dx * off + dz * (w / 2 + 1.1), pz = R.nx[n * 2 + 1] + dz * off - dx * (w / 2 + 1.1);
      pole(px, pz, 3.35); signBoard(px, 2.75, pz, Math.atan2(dz, -dx), 2.6, .62, e.s, false, .04, true);
    }
  }
  if (dirty) signTex.needsUpdate = true;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(_sg.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(_sg.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(_sg.u, 2)); g.setIndex(_sg.i); g.computeBoundingSphere();
  if (signMesh) { signMesh.geometry.dispose(); signMesh.geometry = g; } else { signMesh = new THREE.Mesh(g, signMat); signMesh.castShadow = true; signMesh.receiveShadow = true; scene.add(signMesh); }
}

