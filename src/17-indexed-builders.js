/* ================= indexed builders ================= */
class WB { // compact world batch: position f32, normal i8, wuv f32, tint u8x4 (rgb + layer)
  constructor(cap = 2048) { this.n = 0; this.ni = 0; this.seed = 0; this.alloc(cap, cap * 2); } // seed: which building these vertices belong to (0 = none)
  alloc(cv, ci) {
    const P = new Float32Array(cv * 3), N = new Int8Array(cv * 3), U = new Float32Array(cv * 2), T = new Uint8Array(cv * 4), D = new Uint8Array(cv * 4), Sd = new Uint16Array(cv), I = new Uint32Array(ci);
    if (this.P) { P.set(this.P.subarray(0, this.n * 3)); N.set(this.N.subarray(0, this.n * 3)); U.set(this.U.subarray(0, this.n * 2)); T.set(this.T.subarray(0, this.n * 4)); D.set(this.D.subarray(0, this.n * 4)); Sd.set(this.Sd.subarray(0, this.n)); I.set(this.I.subarray(0, this.ni)); }
    this.P = P; this.N = N; this.U = U; this.T = T; this.D = D; this.Sd = Sd; this.I = I; this.cv = cv; this.ci = ci;
  }
  ensure(nv, ni) { if (this.n + nv > this.cv || this.ni + ni > this.ci) this.alloc(Math.max(this.cv * 2, this.n + nv + 64), Math.max(this.ci * 2, this.ni + ni + 128)); }
  v(x, y, z, nx, ny, nz, u, w, t, d) {
    const i = this.n++, P = this.P, N = this.N; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    N[i * 3] = nx * 127; N[i * 3 + 1] = ny * 127; N[i * 3 + 2] = nz * 127; this.U[i * 2] = u; this.U[i * 2 + 1] = w;
    this.T[i * 4] = t[0]; this.T[i * 4 + 1] = t[1]; this.T[i * 4 + 2] = t[2]; this.T[i * 4 + 3] = t[3];
    if (d) { this.D[i * 4] = d[0]; this.D[i * 4 + 1] = d[1]; this.D[i * 4 + 2] = d[2]; this.D[i * 4 + 3] = d[3]; } else { this.D[i * 4] = this.D[i * 4 + 1] = this.D[i * 4 + 2] = this.D[i * 4 + 3] = 0; }
    this.Sd[i] = this.seed; return i;
  }
  quadIdx(a, b, c, d) { const I = this.I; let k = this.ni; I[k++] = a; I[k++] = b; I[k++] = c; I[k++] = a; I[k++] = c; I[k++] = d; this.ni = k; }
  // vertical wall quad, outward normal (dz,-dx)
  wall(x0, z0, x1, z1, y0, y1, u0, u1, v0, v1, t, off = 0, dsg) {
    this.ensure(4, 6); const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L, ox = nx * off, oz = nz * off;
    const a = this.v(x1 + ox, y0, z1 + oz, nx, 0, nz, u0, v0, t, dsg), b = this.v(x0 + ox, y0, z0 + oz, nx, 0, nz, u1, v0, t, dsg), c = this.v(x0 + ox, y1, z0 + oz, nx, 0, nz, u1, v1, t, dsg), d = this.v(x1 + ox, y1, z1 + oz, nx, 0, nz, u0, v1, t, dsg);
    this.quadIdx(a, b, c, d);
  }
  boxY(cx, y0, cz, w, h, d, ry, t, top = true) { // axis box rotated about y, faces outward
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2;
    const P = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + a * c + b * s, cz - a * s + b * c]);
    const ar = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
    if (ar < 0) P.reverse();
    for (let k = 0; k < 4; k++) { const A = P[k], Bq = P[(k + 1) % 4]; this.wall(A[0], A[1], Bq[0], Bq[1], y0, y0 + h, 0, .02, 0, .02, t); }
    if (top) this.capPoly(P, y0 + h, t, 0);
  }
  capPoly(P, y, t, uvs = 7) { // convex polygon cap facing up (P in positive-area x-z order)
    this.ensure(P.length, (P.length - 2) * 3); const base = this.n;
    for (const [x, z] of P) this.v(x, y, z, 0, 1, 0, uvs ? x / uvs : 0, uvs ? z / uvs : 0, t);
    for (let k = 1; k < P.length - 1; k++) { this.I[this.ni++] = base; this.I[this.ni++] = base + k + 1; this.I[this.ni++] = base + k; }
  }
  prism(cx, y0, cz, r, h, seg, t) { const P = []; for (let k = 0; k < seg; k++) { const a = k / seg * 6.283; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } for (let k = 0; k < seg; k++) { const A = P[k], Bq = P[(k + 1) % seg]; this.wall(A[0], A[1], Bq[0], Bq[1], y0, y0 + h, 0, .02, 0, .02, t); } this.capPoly(P, y0 + h, t, 0); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, this.n * 3), 3, true));
    g.setAttribute('wuv', new THREE.BufferAttribute(this.U.slice(0, this.n * 2), 2));
    g.setAttribute('tint', new THREE.BufferAttribute(this.T.slice(0, this.n * 4), 4, true));
    g.setAttribute('design', new THREE.BufferAttribute(this.D.slice(0, this.n * 4), 4, false));
    g.setAttribute('bseed', new THREE.BufferAttribute(this.Sd.slice(0, this.n), 1, false));
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1)); g.computeBoundingSphere(); return g;
  }
}
class IB { // simple indexed builder for flat-ish surfaces: position, normal(up), uv, color
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; this.n = 0; }
  v(x, y, z, u, w, col) { this.p.push(x, y, z); this.u.push(u, w); this.c.push(col[0], col[1], col[2]); return this.n++; }
  tri(a, b, c) { // orient upward
    const P = this.p, ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3], bz = P[b * 3 + 2], cx = P[c * 3], cz = P[c * 3 + 2];
    if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  get empty() { return this.n === 0; }
  geometry() {
    const g = new THREE.BufferGeometry(), N = new Float32Array(this.n * 3); for (let k = 1; k < N.length; k += 3) N[k] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const tintOf = (h, layer) => { const c = new THREE.Color(h); return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), layer]; };

