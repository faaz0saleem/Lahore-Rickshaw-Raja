/* ================= vehicle FX: soft shadows under every vehicle, headlights and tail-lights at night, sun glare ================= */
// A dark soft patch under each car grounds it the way ambient occlusion does in GTA. After dark every vehicle near
// the player shows its headlights and red tail-lights and throws a pool of light on the road ahead.
const VFX = { sh: null, head: null, tail: null, beam: null, ns: 0, nh: 0, nt: 0, nb: 0, night: 0 };
function buildVehicleFX() {
  const grad = (stops, w = 128, h = 128) => { const [c, x] = cnv(w, h), g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); for (const [o, s] of stops) g.addColorStop(o, s); x.fillStyle = g; x.fillRect(0, 0, w, h); return new THREE.CanvasTexture(c); };
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  const mk = (g, mat, cap) => { const im = new THREE.InstancedMesh(g, mat, cap); im.count = 0; im.frustumCulled = false; im.userData.noAO = true; scene.add(im); return im; };
  VFX.sh = mk(pg, new THREE.MeshBasicMaterial({ map: grad([[0, 'rgba(0,0,0,.9)'], [.5, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: .62 }), 420);
  VFX.sh.renderOrder = 1;
  const disc = new THREE.CircleGeometry(.1, 12);
  VFX.head = mk(disc, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.9, 3.2), toneMapped: false, fog: false }), 900);
  VFX.tail = mk(disc, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .12, .06), toneMapped: false, fog: false }), 900);
  // a long pool of light on the road in front of each vehicle
  const [bc, bx] = cnv(64, 256), bg = bx.createLinearGradient(0, 256, 0, 0); bg.addColorStop(0, 'rgba(255,240,210,1)'); bg.addColorStop(.35, 'rgba(255,236,200,.55)'); bg.addColorStop(1, 'rgba(255,230,190,0)');
  bx.fillStyle = bg; bx.fillRect(0, 0, 64, 256); const sg = bx.createLinearGradient(0, 0, 64, 0); sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(.3, 'rgba(0,0,0,0)'); sg.addColorStop(.7, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,1)');
  bx.globalCompositeOperation = 'destination-out'; bx.fillStyle = sg; bx.fillRect(0, 0, 64, 256);
  VFX.beam = mk(pg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), color: 0xffe0b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, opacity: .5, fog: false }), 300);
  VFX.beam.renderOrder = 2;
  buildSunGlare();
}
const _vq = new THREE.Quaternion(), _vm = new THREE.Matrix4(), _vp = new THREE.Vector3(), _vs = new THREE.Vector3(), _vup = new THREE.Vector3(0, 1, 0);
function vfxBegin() { VFX.ns = VFX.nh = VFX.nt = VFX.nb = 0; VFX.night = curEnv ? clamp((curEnv.night - .3) / .45, 0, 1) : 0; }
// one vehicle: x, z, heading, width, length, light height, category, distance to camera
function vfxVehicle(x, z, h, W, L, hy, cat, d) {
  if (!VFX.sh) return; const cs = Math.cos(h), sn = Math.sin(h);
  if (d < 170 && VFX.ns < 420) { _vq.setFromAxisAngle(_vup, h); _vm.compose(_vp.set(x, .045, z), _vq, _vs.set(W * 1.45, 1, L * 1.18)); VFX.sh.setMatrixAt(VFX.ns++, _vm); }
  if (VFX.night <= 0 || d > 260) return;
  if (RAIN.wet > .05 && d < 110 && cat !== 'cart' && RAIN.carN < 40) { const C = RAIN.cars, o = RAIN.carN++ * 6, tx = camera.position.x - x, tz = camera.position.z - z, tl = Math.hypot(tx, tz) || 1; // for the wet-road reflections
    C[o] = x; C[o + 1] = z; C[o + 2] = (sn * tx + cs * tz) / tl; C[o + 3] = L; C[o + 4] = W; C[o + 5] = h; }
  const lamp = (im, lx, ly, lz, face) => { const k = im === VFX.head ? VFX.nh : VFX.nt; if (k >= 900) return; _vq.setFromAxisAngle(_vup, h + face); _vm.compose(_vp.set(x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs), _vq, _vs.set(1, 1, 1)); im.setMatrixAt(k, _vm); if (im === VFX.head) VFX.nh++; else VFX.nt++; };
  if (cat === 'rick' || cat === 'bike') lamp(VFX.head, 0, hy, L / 2 + .04, 0);
  else if (cat !== 'cart') for (const s of [-1, 1]) lamp(VFX.head, s * W * .34, hy, L / 2 + .03, 0);
  if (cat !== 'cart') for (const s of (cat === 'bike' ? [0] : [-1, 1])) lamp(VFX.tail, s * W * .37, hy + .08, -L / 2 - .03, Math.PI);
  if (cat !== 'cart' && d < 140 && VFX.nb < 300) { const ahead = L / 2 + 6.8; _vq.setFromAxisAngle(_vup, h); _vm.compose(_vp.set(x + ahead * sn, .08, z + ahead * cs), _vq, _vs.set(W * 1.9, 1, 12.5)); VFX.beam.setMatrixAt(VFX.nb++, _vm); }
}
function vfxEnd() {
  if (!VFX.sh) return;
  for (const [im, n] of [[VFX.sh, VFX.ns], [VFX.head, VFX.nh], [VFX.tail, VFX.nt], [VFX.beam, VFX.nb]]) { im.count = n; if (n) im.instanceMatrix.needsUpdate = true; }
  VFX.beam.material.opacity = .42 * VFX.night; updateSunGlare();
}
/* ---- sun glare: a soft halo and a few lens ghosts when you look towards the sun ---- */
let glare = null;
function buildSunGlare() {
  const tex = (inner, outer, size = 128) => { const [c, x] = cnv(size, size), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); g.addColorStop(0, inner); g.addColorStop(.4, outer); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, size, size); return new THREE.CanvasTexture(c); };
  const halo = tex('rgba(255,244,220,1)', 'rgba(255,190,120,.22)', 256), ring = tex('rgba(140,200,255,.0)', 'rgba(170,210,255,.28)'), dot = tex('rgba(255,220,170,.5)', 'rgba(255,170,110,.12)');
  glare = new Lensflare();
  glare.addElement(new LensflareElement(halo, 520, 0, new THREE.Color(1, .92, .78)));
  glare.addElement(new LensflareElement(dot, 70, .35, new THREE.Color(1, .8, .6)));
  glare.addElement(new LensflareElement(ring, 120, .6, new THREE.Color(.7, .85, 1)));
  glare.addElement(new LensflareElement(dot, 50, .8));
  glare.addElement(new LensflareElement(ring, 180, 1.05, new THREE.Color(.8, .9, 1)));
  glare.frustumCulled = false; glare.userData.noAO = true; scene.add(glare);
}
function updateSunGlare() {
  if (!glare) return; const up = sunDir.y > -.02 && (!curEnv || curEnv.night < .55) && state !== 'intro';
  glare.visible = up; if (up) glare.position.copy(camera.position).addScaledVector(sunDir, 1500);
}
