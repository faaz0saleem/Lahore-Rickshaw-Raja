/* ================= classic geometry batching (landmarks, vehicles, props) ================= */
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _m4 = new THREE.Matrix4();
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  add(g, m, col) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null;
    _nm.getNormalMatrix(m); const c = _c.set(col); const cr = c.r, cg = c.g, cb = c.b;
    for (let i = 0, n = P.length / 3; i < n; i++) {
      _v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(_nm).normalize(); this.n.push(_n.x, _n.y, _n.z);
      if (U) this.u.push(U[i * 2], U[i * 2 + 1]); else this.u.push(0, 0);
      this.c.push(cr, cg, cb);
    }
  }
  quad(A, B, C, D, uv, col) {
    const c = _c.set(col);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const vs = [A, B, C, A, C, D], us = [0, 1, 2, 0, 2, 3];
    for (let k = 0; k < 6; k++) { const V = vs[k]; this.p.push(V[0], V[1], V[2]); this.n.push(nx, ny, nz); this.u.push(uv[us[k] * 2], uv[us[k] * 2 + 1]); this.c.push(c.r, c.g, c.b); }
  }
  bake(m) { _nm.getNormalMatrix(m); for (let i = 0; i < this.p.length; i += 3) { _v.set(this.p[i], this.p[i + 1], this.p[i + 2]).applyMatrix4(m); this.p[i] = _v.x; this.p[i + 1] = _v.y; this.p[i + 2] = _v.z; _n.set(this.n[i], this.n[i + 1], this.n[i + 2]).applyMatrix3(_nm).normalize(); this.n[i] = _n.x; this.n[i + 1] = _n.y; this.n[i + 2] = _n.z; } }
  get empty() { return this.p.length === 0; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); return g;
  }
}
function TM(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); }
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  sph: new THREE.SphereGeometry(1, 14, 10).toNonIndexed(),
  halfCyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).toNonIndexed(),
};
const _cyl = new Map();
function cylG(seg, rt = 1, rb = 1, open = false) { const k = seg + '|' + rt.toFixed(3) + '|' + rb.toFixed(3) + open; let g = _cyl.get(k); if (!g) { g = new THREE.CylinderGeometry(rt, rb, 1, seg, 1, open).toNonIndexed(); _cyl.set(k, g); } return g; }
GEO.dome = new THREE.LatheGeometry([[1, 0], [1.06, .12], [1.12, .3], [1.12, .48], [1.04, .66], [.86, .86], [.62, 1.04], [.38, 1.2], [.18, 1.34], [.06, 1.46], [0, 1.5]].map(([r, y]) => new THREE.Vector2(r, y)), 24).toNonIndexed();
GEO.hemi = new THREE.LatheGeometry([[1, 0], [.98, .2], [.92, .4], [.8, .6], [.6, .8], [.32, .95], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 20).toNonIndexed();
const box = (b, x, y, z, w, h, d, col, ry = 0) => b.add(GEO.box, TM(x, y + h / 2, z, ry, w, h, d), col);
const boxR = (b, x, y, z, w, h, d, col, ry = 0, rx = 0, rz = 0) => b.add(GEO.box, TM(x, y, z, ry, w, h, d, rx, rz), col);
function cyl(b, x, y, z, rt, rb, h, seg, col, ry = 0) { const r = Math.max(rt, rb, 1e-4); b.add(cylG(seg, rt / r, rb / r), TM(x, y + h / 2, z, ry, r, h, r), col); }
const sph = (b, x, y, z, r, col, sy = 1) => b.add(GEO.sph, TM(x, y, z, 0, r, r * sy, r), col);
const dome = (b, x, y, z, r, col, sy = 1) => b.add(GEO.dome, TM(x, y, z, 0, r, r * sy, r), col);
const hemiDome = (b, x, y, z, r, col, sy = 1) => b.add(GEO.hemi, TM(x, y, z, 0, r, r * sy, r), col);
function wall(b, x0, z0, x1, z1, y0, y1, tw, th, col = '#fff', u0 = 0, v0 = 0) {
  const len = Math.hypot(x1 - x0, z1 - z0), ua = u0, ub = u0 + len / tw, va = v0, vb = v0 + (y1 - y0) / th;
  b.quad([x1, y0, z1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [ua, va, ub, va, ub, vb, ua, vb], col);
}
function roof(b, x0, z0, x1, z1, y, col, ts = 4) { b.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0 / ts, -z0 / ts, x0 / ts, -z1 / ts, x1 / ts, -z1 / ts, x1 / ts, -z0 / ts], col); }
function texBox(bt, btop, x0, z0, x1, z1, y0, y1, tw, th, col = '#fff', topCol = '#888', u0 = 0) {
  wall(bt, x0, z0, x1, z0, y0, y1, tw, th, col, u0); wall(bt, x1, z0, x1, z1, y0, y1, tw, th, col, u0); wall(bt, x1, z1, x0, z1, y0, y1, tw, th, col, u0); wall(bt, x0, z1, x0, z0, y0, y1, tw, th, col, u0);
  if (btop) roof(btop, x0, z0, x1, z1, y1, topCol);
}

