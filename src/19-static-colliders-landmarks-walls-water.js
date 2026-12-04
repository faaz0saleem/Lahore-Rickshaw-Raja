/* ================= static colliders (landmarks, walls, water) ================= */
const SG = new Map(), SGC = 16;
function sAdd(x0, z0, x1, z1, r) {
  const c = [x0, z0, x1, z1, r];
  for (let gx = Math.floor((Math.min(x0, x1) - r) / SGC); gx <= Math.floor((Math.max(x0, x1) + r) / SGC); gx++)
    for (let gz = Math.floor((Math.min(z0, z1) - r) / SGC); gz <= Math.floor((Math.max(z0, z1) + r) / SGC); gz++) { const k = gx * 100003 + gz; let a = SG.get(k); if (!a) SG.set(k, a = []); a.push(c); }
}
const sCirc = (x, z, r) => sAdd(x, z, x, z, r);
function sPoly(P, r = .2) { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; sAdd(a[0], a[1], b[0], b[1], r); } }

