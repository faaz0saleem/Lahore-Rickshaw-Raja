/* ================= street dressing by district ================= */
// DHA, Gulberg and Model Town streets: every house sits behind its own boundary wall with a gate, pillars and a lamp,
// set back past the kerb and verge. Older and ordinary areas: electric poles with sagging bundles of cable, the odd
// transformer, and wires strung across the street to the houses. Walls and poles are solid; walls are closed thin
// boxes so the inside-a-building test keeps working.
const WALLCOL = ['#f3f1ec', '#ebe5da', '#dcd6cc', '#cdc8c0', '#b3aea6', '#a8543a', '#8f7d6a', '#d9cbb2', '#9da2a6'];
const GATECOL = ['#232325', '#2d2a28', '#4b3626', '#5a3d27', '#e6e4de', '#3b4a54'];
// boundary wall finishes from the facade atlas (tint, layer, metres per texture repeat): plaster in many shades,
// bare brick, stacked stone and granite. Walled empty plots are mostly bare brick or grey block.
const WK = (h, l, rep, band) => ({ t: tintOf(h, LAYER[l]), rep, band: band ? tintOf(band, LAYER[l]) : null, brick: l === 'redbrick' });
const WALLK = [WK('#ffffff', 'plaster', 13, '#b9b2a6'), WK('#f6efe2', 'plaster2', 13, '#b5ab9a'), WK('#ebe4d8', 'plaster', 13, '#a9a196'), WK('#d8d4cd', 'plaster', 13, '#99948c'),
  WK('#bdbab4', 'plaster', 13, '#8a8781'), WK('#a9abad', 'plaster', 13, '#828486'), WK('#ffffff', 'redbrick', 24), WK('#ffffff', 'stone', 3.2), WK('#efe2cc', 'plaster2', 13, '#ab9f8c'), WK('#d8d2c8', 'granite', 3.6)];
const EMPTYK = [WK('#ffffff', 'redbrick', 24), WK('#e6dcd4', 'redbrick', 24), WK('#c9c5bd', 'plaster', 13, '#97938c'), WK('#aaa69f', 'plaster', 13, '#85827c'), WK('#ece6da', 'plaster', 13, '#aaa398')];
const PILLARK = [WK('#ffffff', 'stone', 2.6), WK('#e8e0d2', 'stone', 2.6), WK('#ffffff', 'granite', 2.4), WK('#cfc8be', 'granite', 2.4)];
function tBox(wb, cx, y0, cz, w, h, d, ry, t, rep, top = true) { // boxY with the texture at its real size (rep metres per repeat)
  const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2, uo = ((cx * .37 + cz * .61) / rep) % 1;
  const P = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + a * c + b * s, cz - a * s + b * c]);
  if ((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]) < 0) P.reverse();
  for (let k = 0; k < 4; k++) { const A = P[k], Q2 = P[(k + 1) % 4], l = Math.hypot(Q2[0] - A[0], Q2[1] - A[1]); wb.wall(A[0], A[1], Q2[0], Q2[1], y0, y0 + h, uo, uo + l / rep, y0 / rep, (y0 + h) / rep, t); }
  if (top) wb.capPoly(P, y0 + h, t, 0);
}
function tWallBox(wb, cx, cz, l, H, th, ry, wk, capT) { // a boundary wall: grimy foot, textured body, coping on top
  if (wk.band) { tBox(wb, cx, 0, cz, l, .3, th, ry, wk.band, wk.rep, false); tBox(wb, cx, .3, cz, l, H - .3, th, ry, wk.t, wk.rep, false); }
  else tBox(wb, cx, 0, cz, l, H, th, ry, wk.t, wk.rep, false);
  wb.boxY(cx, H, cz, l + .04, .1, th + .08, ry, capT);
}
// a steel car gate in the wall line: 0 solid lower sheet with bars above, 1 full sheet with raised rails, 2 full-height slats
function houseGate(wb, x, z, ux, uz, gw, gh, kind, hex) {
  const ry = Math.atan2(ux, uz) + Math.PI / 2, F = T_FLAT(hex);
  if (kind === 2) { const t = hex === '#4b3626' || hex === '#5a3d27' ? tintOf('#ffffff', LAYER.wood) : tintOf('#6a6a6c', LAYER.wood); tBox(wb, x, .05, z, gw, gh - .05, .07, ry, t, 4); wb.boxY(x, .05, z, .04, gh - .05, .09, ry, F); return; }
  const ph = kind === 1 ? gh - .12 : gh * .5;
  wb.boxY(x, .05, z, gw, ph - .05, .06, ry, F);
  if (kind === 1) for (const yy of [ph * .36, ph * .64]) wb.boxY(x, yy, z, gw, .05, .085, ry, F);
  else { const nb = Math.max(4, Math.round(gw / .15)); for (let i = 0; i < nb; i++) { const s = -gw / 2 + (i + .5) * gw / nb; wb.boxY(x + ux * s, ph, z + uz * s, .026, gh - ph - .06, .026, ry, F, false); } wb.boxY(x, ph - .03, z, gw, .06, .075, ry, F); }
  wb.boxY(x, gh - .07, z, gw + .02, .07, .075, ry, F); wb.boxY(x, .05, z, .045, gh - .05, .085, ry, F); // top rail, and the stiles where the two leaves meet
}
const VINFO = new Map(); // house key -> where its car porch (or front door) is, filled by buildVilla
const DSTAT = { plots: 0, inside: 0, nohouse: 0, ends: 0, walls: 0, poles: 0, posh: 0, edges: 0 };
function* chunkDressingJob(c, segs, out) {
  // walls of this chunk's own buildings (they are not in the shared grid yet)
  const cell = 8, G = new Map();
  for (let i = 0; i < segs.length; i += 4) { const x0 = Math.min(segs[i], segs[i + 2]), x1 = Math.max(segs[i], segs[i + 2]), z0 = Math.min(segs[i + 1], segs[i + 3]), z1 = Math.max(segs[i + 1], segs[i + 3]); for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) for (let gz = Math.floor(z0 / cell); gz <= Math.floor(z1 / cell); gz++) { const k = gx * 100003 + gz; let a = G.get(k); if (!a) G.set(k, a = []); a.push(i); } }
  const insideLocal = (x, z) => { let n = 0; const seen = new Set(), gz = Math.floor(z / cell); for (let gx = Math.floor(x / cell); gx < Math.floor(x / cell) + 40; gx++) { const a = G.get(gx * 100003 + gz); if (a) for (const i of a) { if (seen.has(i)) continue; seen.add(i); const z0 = segs[i + 1], z1 = segs[i + 3]; if ((z0 > z) === (z1 > z)) continue; if (segs[i] + (z - z0) / (z1 - z0) * (segs[i + 2] - segs[i]) > x) n++; } } return (n & 1) === 1 || insideBuilding(x, z); };
  const rayLocal = (ax, az, bx, bz) => { // first wall along a→b (fraction), local buildings and neighbours
    let best = rayWalls(ax, az, bx, bz); const dx = bx - ax, dz = bz - az, seen = new Set(), n = Math.ceil(Math.hypot(dx, dz) / (cell * .7));
    for (let s = 0; s <= n; s++) { const px = ax + dx * s / n, pz = az + dz * s / n, a = G.get(Math.floor(px / cell) * 100003 + Math.floor(pz / cell)); if (!a) continue; for (const i of a) { if (seen.has(i)) continue; seen.add(i); const ex = segs[i + 2] - segs[i], ez = segs[i + 3] - segs[i + 1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const qx = segs[i] - ax, qz = segs[i + 1] - az, t = (qx * ez - qz * ex) / den, u = (qx * dz - qz * dx) / den; if (u >= 0 && u <= 1 && t >= 0 && t < best) best = t; } }
    return best;
  };
  const box4 = (x, z, dx, dz, len, th) => { const nx = dz, nz = -dx, P4 = [[-len / 2, -th / 2], [len / 2, -th / 2], [len / 2, th / 2], [-len / 2, th / 2]].map(([a, b]) => [x + dx * a + nx * b, z + dz * a + nz * b]); for (let k = 0; k < 4; k++) segs.push(P4[k][0], P4[k][1], P4[(k + 1) % 4][0], P4[(k + 1) % 4][1]); };
  let HS = null;
  const houses = () => { if (HS) return HS; HS = []; const [ccx, ccz] = chunkCenter(c);
    for (const [c2] of chunksAround(ccx, ccz, CH * .75)) { const T2 = tileOfChunk(c2); if (!T2 || T2.st !== 2 || !T2.B || !T2.B.count) continue; const B2 = T2.B;
      for (const id of inChunk(B2.bin, c2)) { if (B2.s[id] !== 12) continue; const o = B2.o[id], n = B2.n[id], Pp = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < n; k++) { const x = B2.xy[(o + k) * 2], z = B2.xy[(o + k) * 2 + 1]; Pp.push([x, z]); if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        HS.push({ P: Pp, x0, x1, z0, z1, key: id + (B2.seed || 0) }); } }
    return HS; };
  let kk = 0;
  for (const e of inChunk(R.bin, c)) {
    const code = R.ec[e]; if (code < 4 || code > 7) continue; if (++kk % 30 === 0) yield;
    const L = roadLook(e), w = R.ew[e], P0 = edgePts(e), ra = R.rad[R.ea[e]] + 3, rb = R.rad[R.eb[e]] + 3, P = trimPoly(P0, ra, rb); if (P.length < 2) continue;
    DSTAT.edges++; if (L.posh || L.gul) { DSTAT.posh++; // every real house facing this street gets its own plot: walls, gate, lawn, driveway
      for (const sd of [-1, 1]) {
        const ow = w / 2 + (L.kerb ? .26 : 0) + (L.verge || 0) + (L.foot || 0) + .2, Q = offsetPoly(P, sd * ow), qc = polyCum(Q), qn = qc[qc.length - 1];
        if (qn < 6) continue;
        let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (const [x, z] of Q) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
        const proj = (x, z) => { let best = 1e9, bs = 0, bd = 0; for (let i = 1; i < Q.length; i++) { const ax = Q[i - 1][0], az = Q[i - 1][1], ex = Q[i][0] - ax, ez = Q[i][1] - az, L2 = ex * ex + ez * ez || 1, t = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1), dd = Math.hypot(x - ax - ex * t, z - az - ez * t); if (dd < best) { best = dd; const l = Math.sqrt(L2); bs = qc[i - 1] + t * l; bd = ((x - ax) * ez - (z - az) * ex) / l * sd; } } return [bs, bd]; };
        // project every nearby footprint onto the wall line; nearer houses hide the ones behind them
        const cand = [];
        for (const hh of houses()) { if (hh.x1 < bx0 - 32 || hh.x0 > bx1 + 32 || hh.z1 < bz0 - 32 || hh.z0 > bz1 + 32) continue;
          let sA = 1e9, sB = -1e9, dmin = 1e9, dmax = -1e9;
          for (const [x, z] of hh.P) { const [s2, d2] = proj(x, z); sA = Math.min(sA, s2); sB = Math.max(sB, s2); dmin = Math.min(dmin, d2); dmax = Math.max(dmax, d2); }
          if (dmin < .8 || dmin > 30 || sB - sA < 3.5 || sB < 1 || sA > qn - 1) continue;
          cand.push({ hh, sA: Math.max(0, sA), sB: Math.min(qn, sB), dmin, dmax }); }
        cand.sort((a, b) => a.dmin - b.dmin);
        const cov = [], vis = [];
        for (const c2 of cand) {
          let free = [[c2.sA, c2.sB]];
          for (const [ca, cb] of cov) free = free.flatMap(([a, b]) => b <= ca || a >= cb ? [[a, b]] : [[a, Math.min(b, ca)], [Math.max(a, cb), b]].filter(q => q[1] - q[0] > .5));
          let bu = null; for (const q of free) if (!bu || q[1] - q[0] > bu[1] - bu[0]) bu = q;
          cov.push([c2.sA, c2.sB]);
          if (bu && bu[1] - bu[0] >= 3.5 && c2.dmin <= 14) vis.push({ ...c2, sA: bu[0], sB: bu[1] });   // a house much further back faces another street
        }
        vis.sort((a, b) => a.sA - b.sA);
        const plots = [];
        for (let i = 0; i < vis.length; i++) { const v = vis[i], pv = vis[i - 1], nv = vis[i + 1], shA = !!pv && v.sA - pv.sB <= 10, shB = !!nv && nv.sA - v.sB <= 10;
          plots.push({ v, pA: Math.max(.3, shA ? (pv.sB + v.sA) / 2 : v.sA - Math.min(3, pv ? (v.sA - pv.sB) / 2 : 3)), pB: Math.min(qn - .3, shB ? (v.sB + nv.sA) / 2 : v.sB + Math.min(3, nv ? (nv.sA - v.sB) / 2 : 3)), shA }); }
        const rect = (ib, sa, sb, d0, d1, y, col) => { if (sb - sa < .3 || d1 - d0 < .3) return; const [ax, az, adx, adz] = polyAt(Q, qc, sa), [bx, bz, bdx, bdz] = polyAt(Q, qc, sb), anx = adz * sd, anz = -adx * sd, bnx = bdz * sd, bnz = -bdx * sd;
          const q = [[ax + anx * d0, az + anz * d0], [bx + bnx * d0, bz + bnz * d0], [bx + bnx * d1, bz + bnz * d1], [ax + anx * d1, az + anz * d1]].map(([x, z]) => ib.v(x, y, z, x / 3, z / 3, col)); ib.tri(q[0], q[1], q[2]); ib.tri(q[0], q[2], q[3]); };
        const wallRun = (sa, sb, H, col, cap) => { if (sb - sa < .3) return; const [x0, z0] = polyAt(Q, qc, sa), [x1, z1] = polyAt(Q, qc, sb), l = Math.hypot(x1 - x0, z1 - z0); if (l < .25) return; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ux = (x1 - x0) / l, uz = (z1 - z0) / l, r2 = Math.atan2(ux, uz) + Math.PI / 2; tWallBox(out.wb, cx, cz, l, H, .22, r2, col, cap); box4(cx, cz, ux, uz, l, .22); };
        const sideWall = (s2, Dwant, H, col, cap) => { const [x, z, ddx, ddz] = polyAt(Q, qc, s2), snx = ddz * sd, snz = -ddx * sd; let D = Math.min(28, Dwant);
          const hit = .3 + rayLocal(x + snx * .3, z + snz * .3, x + snx * 30, z + snz * 30) * 29.7; if (hit < D + .2) D = hit - .25; if (D < 2) return 0;
          const cx = x + snx * (D / 2 + .12), cz = z + snz * (D / 2 + .12), r2 = Math.atan2(snx, snz) + Math.PI / 2; tWallBox(out.wb, cx, cz, D, H, .2, r2, col, cap); box4(cx, cz, snx, snz, D, .22); return D; };
        let lastB = 0;
        const emptyRun = (ga, gb) => { // open land between houses: now and then a walled empty plot (Phase 7 is full of them)
          for (let s0 = ga + .5, k = 0; s0 < gb - 8; k++) { const pl = Math.min(gb - .5 - s0, 10 + hash(e * 5 + (sd > 0 ? 1 : 0), 700 + k) * 10), s1 = s0 + pl, hq = q => hash(e * 11 + (sd > 0 ? 7 : 0), 720 + k * 17 + q);
            if (pl >= 8 && hq(0) < .11) { const [mx, mz, dx, dz] = polyAt(Q, qc, (s0 + s1) / 2), nx = dz * sd, nz = -dx * sd;
              if (!insideLocal(mx, mz) && !nearRoad(mx + nx * 4, mz + nz * 4) && !nearRoad(mx + nx * 12, mz + nz * 12)) { const H = 1.4 + hq(1) * 1.2, col = EMPTYK[Math.floor(hq(2) * EMPTYK.length)], cap = T_FLAT(col.brick ? '#8c4a36' : '#bcb7ae'), depth = 9 + hq(3) * 12, gate = hq(4) < .5, gw = 3.6;
                if (gate) { const gs = s0 + 1 + hq(5) * (pl - gw - 2); wallRun(s0, gs, H, col, cap); wallRun(gs + gw, s1, H, col, cap); const [gx, gz] = polyAt(Q, qc, gs + gw / 2); if (hq(7) < .6) houseGate(out.wb, gx + nx * .12, gz + nz * .12, dx, dz, gw, Math.max(1.6, H - .1), 1, ['#6d7277', '#3a3c3f', '#7a6a58'][Math.floor(hq(6) * 3)]); }
                else wallRun(s0, s1, H, col, cap);
                const dA = sideWall(s0, depth, H, col, cap), dB = sideWall(s1, depth, H, col, cap);
                if (dA > 6 && dB > 6 && Math.abs(dA - dB) < 1) { const D = Math.min(dA, dB), [ax, az, adx, adz] = polyAt(Q, qc, s0), [bx, bz, bdx, bdz] = polyAt(Q, qc, s1), x0 = ax + adz * sd * (D + .12), z0 = az - adx * sd * (D + .12), x1 = bx + bdz * sd * (D + .12), z1 = bz - bdx * sd * (D + .12), l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, r2 = Math.atan2(ux, uz) + Math.PI / 2;
                  tWallBox(out.wb, (x0 + x1) / 2, (z0 + z1) / 2, l, H, .22, r2, col, cap); box4((x0 + x1) / 2, (z0 + z1) / 2, ux, uz, l, .22); }
                DSTAT.emptyWalled = (DSTAT.emptyWalled || 0) + 1; } }
            else if (pl >= 11 && hq(0) < .17) { // a house going up: bare concrete frame, brick infill, rebar, a pile of bricks
              const [mx, mz, dx, dz] = polyAt(Q, qc, (s0 + s1) / 2), nx = dz * sd, nz = -dx * sd, Wf = Math.min(pl - 2, 14), sb = 3 + hq(8) * 2, Df = 10 + hq(9) * 6, nf = hq(10) < .45 ? 1 : hq(10) < .9 ? 2 : 3;
              const cx = mx + nx * (sb + Df / 2), cz = mz + nz * (sb + Df / 2), ry = Math.atan2(dx, dz) + Math.PI / 2, at = (a, b) => [cx + dx * a + nx * b, cz + dz * a + nz * b];
              if (!insideLocal(cx, cz) && !insideLocal(...at(-Wf / 2, -Df / 2)) && !insideLocal(...at(Wf / 2, Df / 2)) && !nearRoad(cx, cz) && !nearRoad(...at(0, Df / 2 + 2))) {
                const wb = out.wb, CON = T_FLAT('#9b9a95'), BRK = tintOf('#ffffff', LAYER.redbrick), RB = T_FLAT('#4a3a30'), nu = Math.max(2, Math.round(Wf / 3.8)), nv = Math.max(2, Math.round(Df / 3.8));
                wb.boxY(cx, 0, cz, Wf + .4, .5, Df + .4, ry, T_FLAT('#8a8984'));
                for (let f = 0; f < nf; f++) { const y0 = .5 + f * 3.2;
                  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [px, pz] = at(-Wf / 2 + i * Wf / nu, -Df / 2 + j * Df / nv); wb.boxY(px, y0, pz, .32, 3.0, .32, ry, CON, false);
                    if (f === nf - 1 && hq(20 + i * 7 + j) < .6) for (const o of [-.09, .09]) wb.boxY(px + dx * o, y0 + 3.2, pz + dz * o, .025, .75, .025, ry, RB, false); }
                  wb.boxY(cx, y0 + 3.0, cz, Wf + .3, .22, Df + .3, ry, CON);
                  if (f < nf - 1 || nf === 1 || hq(11) < .5) { const [bx, bz] = at(0, Df / 2); tBox(wb, bx, y0, bz, Wf, 3.0, .23, ry, BRK, 24, false);
                    for (const s of [-1, 1]) if (hq(12 + f * 2 + (s > 0 ? 1 : 0)) < .65) { const ln = Df * (.4 + hq(16 + f * 2 + (s > 0 ? 1 : 0)) * .6), [wx, wz] = at(s * Wf / 2, Df / 2 - ln / 2); tBox(wb, wx, y0, wz, .23, 3.0, ln, ry, BRK, 24, false); } }
                }
                const [bpx, bpz] = at(-Wf / 2 + 1.5 + hq(15) * (Wf - 3), -Df / 2 - 1.7); tBox(wb, bpx, 0, bpz, 2.2, 1.1, 1.1, ry, BRK, 24); box4(bpx, bpz, dx, dz, 2.2, 1.1);
                box4(cx, cz, dx, dz, Wf + .4, Df + .4); DSTAT.building = (DSTAT.building || 0) + 1; if ((DSTAT.sites || (DSTAT.sites = [])).length < 80) DSTAT.sites.push([cx, cz, nx, nz]); } }
            else if (hq(0) > .5) { // open land: a few kikar bushes
              const [, , dx, dz] = polyAt(Q, qc, s0), nx = dz * sd, nz = -dx * sd;
              for (let j = 0, nj = 1 + Math.floor(hq(30) * 3); j < nj; j++) { const [bx, bz] = polyAt(Q, qc, s0 + hq(31 + j) * pl), dd = 2.5 + hq(35 + j) * 16, x = bx + nx * dd, z = bz + nz * dd; if (!insideLocal(x, z) && !nearRoad(x, z)) out.trees.push(x, z, 2); } }
            s0 = s1; }
        };
        for (const pt of plots) {
          const { v, pA, pB } = pt, pl = pB - pA; if (pl < 5) continue;
          if (pA - lastB > 8) emptyRun(lastB, pA); lastB = pB;
          const key = v.hh.key, h = q => hash(key, 900 + q), [mx, mz, dx, dz] = polyAt(Q, qc, (pA + pB) / 2), nx = dz * sd, nz = -dx * sd;
          DSTAT.plots++;
          if (insideLocal(mx, mz) || insideLocal(mx - nx * .5, mz - nz * .5)) { DSTAT.inside++; continue; }
          if (nearRoad(mx + nx * 3, mz + nz * 3)) { DSTAT.nohouse++; continue; }
          DSTAT.walls++;
          const H = 2.2 + h(1) * .8, col = WALLK[Math.floor(h(2) * WALLK.length)], cap = T_FLAT(h(3) < .5 ? '#f4f2ee' : '#6e6a66'), pk = h(15) < .45 ? col : PILLARK[Math.floor(h(16) * PILLARK.length)], gw = Math.min(pl - 1.6, 3.6 + h(4) * 1.0), ry = Math.atan2(dx, dz) + Math.PI / 2;
          // the car gate: in front of the porch when the house has one, else at one end of its frontage
          const vi = VINFO.get(key); let gc = vi ? proj(vi[0], vi[1])[0] : (h(5) < .5 ? v.sA + gw / 2 + .5 : v.sB - gw / 2 - .5);
          gc = clamp(gc, pA + .7 + gw / 2, pB - .7 - gw / 2); const gs = gc - gw / 2;
          wallRun(pA, gs, H, col, cap); wallRun(gs + gw, pB, H, col, cap);
          const [gx, gz] = polyAt(Q, qc, gc); houseGate(out.wb, gx + nx * .12, gz + nz * .12, dx, dz, gw, 2.15 + h(6) * .4, h(14) < .55 ? 0 : h(14) < .8 ? 1 : 2, GATECOL[Math.floor(h(7) * GATECOL.length)]);
          for (const ps of [gs, gs + gw, pA, pB]) { const [px, pz] = polyAt(Q, qc, ps); tBox(out.wb, px, 0, pz, .48, H + .45, .48, ry, pk.t, pk.rep, false); out.wb.boxY(px, H + .45, pz, .56, .1, .56, ry, cap); if (ps === gs || ps === gs + gw) box(out.glow, px, H + .55, pz, .22, .3, .22, '#fff1d0', ry); box4(px, pz, dx, dz, .48, .48); }
          // side walls to the neighbours, back past the house (a shared one is built once)
          if (!pt.shA) sideWall(pA, v.dmax + 1.5, H, col, cap);
          sideWall(pB, v.dmax + 1.5, H, col, cap);
          // front yard: lawn either side of a paved drive, or paved all over; now and then a tree on the lawn
          const dF = Math.max(1, v.dmin - .1), paved = h(8) < .28, lawnCol = lin(['#ffffff', '#e4efc0', '#d6cf9c', '#f2f6dc'][Math.floor(h(9) * 4)]);
          if (paved) rect(out.drive, pA + .12, pB - .12, .12, dF, .045, lin(h(10) < .5 ? '#d8d2c8' : '#bdb6aa'));
          else { rect(out.lawn, pA + .12, gs, .12, dF, .04, lawnCol); rect(out.lawn, gs + gw, pB - .12, .12, dF, .04, lawnCol); rect(out.drive, gs + .05, gs + gw - .05, .05, dF, .045, lin(h(10) < .5 ? '#cfcac0' : '#b9b2a6')); }
          if (!paved && dF > 3.5 && h(11) < .5) { const ts = h(12) < .5 ? (pA + gs) / 2 : (gs + gw + pB) / 2; if (Math.abs(ts - gc) > gw / 2 + 1.2) { const [tx, tz, tdx, tdz] = polyAt(Q, qc, ts), tnx = tdz * sd, tnz = -tdx * sd, td = Math.min(2.3, dF / 2); out.trees.push(tx + tnx * td, tz + tnz * td, h(13) < .35 ? 1 : 0); } }
        }
        if (qn - lastB > 8) emptyRun(lastB, qn);
      }
    } else if (code <= 7) { // electric poles and cables
      const walled = L.old && districtAt(P[0][0], P[0][1]).walled > .5, sp = walled ? 15 + hash(e, 51) * 5 : L.old ? 19 + hash(e, 51) * 7 : 25 + hash(e, 51) * 9;
      const sd = hash(e, 52) < .5 ? -1 : 1, Q = offsetPoly(P, sd * (w / 2 + (L.drain ? .75 : .35))), qc = polyCum(Q), qn = qc[qc.length - 1], ncab = walled ? 5 : L.old ? 4 : 3;
      const poles = []; for (let s = hash(e, 53) * sp * .5; s < qn; s += sp) { const [x, z, dx, dz] = polyAt(Q, qc, s); if (insideLocal(x, z)) continue; poles.push([x, z, dx, dz]); }
      poles.forEach(([x, z, dx, dz], i) => {
        const steel = hash(e, 60 + i) < .35, pc = steel ? '#5f6367' : '#a09b92', ry = Math.atan2(dx, dz);
        box(out.poles, x, 0, z, .22, 8.6, .22, pc, ry); box(out.poles, x, 7.9, z, .1, .1, 1.7, steel ? '#4d5054' : '#7d786f', ry + Math.PI / 2);
        if (hash(e, 70 + i) < (L.old ? .22 : .12)) { box(out.poles, x + dz * sd * .55, 5.3, z - dx * sd * .55, 1.0, 1.25, .8, '#7b8a7e', ry); cyl(out.poles, x + dz * sd * .55, 6.55, z - dx * sd * .55, .08, .08, .35, 6, '#5a5d5f'); }
        box4(x, z, dx, dz, .22, .22);
        if (i > 0) { const [qx, qz, qdx, qdz] = poles[i - 1]; for (let k = 0; k < ncab; k++) { const o2 = (k - (ncab - 1) / 2) * .38, hgt = 7.95 - (k % 2) * .08; sag(out.wires, qx + qdz * o2, hgt, qz - qdx * o2, x + dz * o2, hgt, z - dx * o2, .35 + k * .1 + hash(e, 80 + i * 7 + k) * .35); }
          for (let k = 0; k < (L.old ? 3 : 1); k++) sag(out.wires, qx, 6.2 - k * .2, qz, x, 6.2 - k * .2, z, .6 + k * .25 + hash(e, 90 + i * 5 + k) * .4); }
        const nx = dz * sd, nz = -dx * sd; // across the street to the houses on the far side
        if (hash(e, 100 + i) < (walled ? .8 : L.old ? .55 : .3)) for (let k = 0; k < (walled ? 3 : 1 + (hash(e, 110 + i) < .4 ? 1 : 0)); k++) { const along = (hash(e, 120 + i * 3 + k) - .5) * 8; sag(out.wires, x, 7.6 - k * .3, z, x - nx * (w + 1.6) + dx * along, 5.6 + hash(e, 130 + i + k) * 1.4, z - nz * (w + 1.6) + dz * along, .5 + k * .2); }
      });
    }
  }
}
