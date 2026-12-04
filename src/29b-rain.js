/* ================= rain ================= */
// Rain at night (the menu has: at night / always / off). Streaks fall around the camera and catch the light of the
// nearest street lamps; drops splash on the ground; roads turn dark and glossy, with mirror-flat puddles and long
// lamp reflections; lightning now and then, with thunder a few seconds later; the hiss of rain. Tyres grip less.
const RAIN = { k: 0, wet: 0, snap: 0, built: false, flashT: 9, nextBolt: 7, camPrev: null, camV: new THREE.Vector3(), near: [], nearT: 0, wasOn: false, told: false, cars: new Float32Array(40 * 6), carN: 0 };
const lampXZ = []; // street lamp heads near the player, filled by refreshLife
const _rnv = new THREE.Vector3(), _rnc = new THREE.Color(), _rnf = new THREE.Color(), RAIN_FOG_N = new THREE.Color('#262d3a'), RAIN_FOG_D = new THREE.Color('#a9b0b5');
function rainTarget() { const m = settings.rain || 'auto'; return m === 'off' ? 0 : m === 'on' ? 1 : clamp((curEnv.night - .6) / .3, 0, 1); }
const RAIN_NOISE = `float wh12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh12(i), wh12(i + vec2(1., 0.)), f.x), mix(wh12(i + vec2(0., 1.)), wh12(i + vec2(1., 1.)), f.x), f.y); }`;
// dark glossy asphalt when wet, with mirror-flat puddles in the dips
function wetRoad(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uWet = uWet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWetP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWetP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet; varying vec3 vWetP;\n' + RAIN_NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
float wPud = 0.;
if (uWet > .001) { float pn = wvn(vWetP.xz * .085) * .62 + wvn(vWetP.xz * .37 + 3.1) * .38; wPud = smoothstep(.57, .67, pn) * smoothstep(.35, .95, uWet);
  diffuseColor.rgb *= mix(1., .55, uWet) * (1. - wPud * .3); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, roughnessFactor * .38, uWet); roughnessFactor = mix(roughnessFactor, .04, wPud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), wPud));`);
  };
  m.customProgramCacheKey = () => 'wet-road-1'; m.needsUpdate = true;
}
function buildRain() {
  RAIN.built = true;
  for (const m of [MAT.road, MAT.roadClean, MAT.roadPatch, MAT.dirt, MAT.pave, MAT.mark, MAT.kerbStripe]) if (m) wetRoad(m);
  // streaks: one camera-facing quad per drop, stretched along its fall (and along our own motion when driving)
  const N = HIGH() ? 9000 : 4000, sd = new Float32Array(N * 16), co = new Float32Array(N * 8), ix = new Uint32Array(N * 6);
  for (let i = 0; i < N; i++) {
    const a = Math.random(), b = Math.random(), c = Math.random(), e = Math.random();
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; sd[o * 4] = a; sd[o * 4 + 1] = b; sd[o * 4 + 2] = c; sd[o * 4 + 3] = e; co[o * 2] = k === 0 || k === 3 ? -1 : 1; co[o * 2 + 1] = k < 2 ? 0 : 1; }
    ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4)); g.setAttribute('aCorner', new THREE.BufferAttribute(co, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  const lamps = []; for (let i = 0; i < 12; i++) lamps.push(new THREE.Vector4(0, -999, 0, 0));
  RAIN.su = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uCamV: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(46, 26, 46) }, uFall: { value: new THREE.Vector3(1.1, -8.6, .5) }, uCol: { value: new THREE.Color() }, uLampCol: { value: new THREE.Color(1, .78, .5) }, uAlpha: { value: 0 }, uLamps: { value: lamps } };
  RAIN.streaks = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: RAIN.su, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec4 aSeed; attribute vec2 aCorner; uniform float uTime; uniform vec3 uCam, uCamV, uBox, uFall; uniform vec4 uLamps[12]; varying float vA, vLit; varying vec2 vC;
void main() {
  vec3 v = uFall * (.82 + aSeed.w * .36);
  vec3 rel = mod(aSeed.xyz * uBox + v * uTime - uCam + uBox * .5, uBox) - uBox * .5;
  vec3 p = uCam + rel, rv = v - uCamV, dir = normalize(rv);
  float d = length(rel), len = clamp(length(rv) * .075, .35, 1.6);
  vec3 a = p + dir * len * (aCorner.y - .5), side = normalize(cross(dir, normalize(cameraPosition - a))) * max(.011, d * .0014);
  vec3 wp = a + side * aCorner.x;
  float lit = 0.; for (int i = 0; i < 12; i++) { vec3 dl = p - uLamps[i].xyz; dl.y *= .5; lit += uLamps[i].w * exp(-dot(dl, dl) * .04); }
  vLit = lit; vA = smoothstep(uBox.x * .5, uBox.x * .28, length(rel.xz)) * smoothstep(.6, 2.4, d) * step(.05, wp.y); vC = aCorner;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`,
    fragmentShader: `uniform vec3 uCol, uLampCol; uniform float uAlpha; varying float vA, vLit; varying vec2 vC;
void main() {
  float s = 1. - abs(vC.x), e = sin(vC.y * 3.14159), l = min(vLit, 2.5);
  float a = uAlpha * vA * s * e * (.5 + l * .45); if (a < .004) discard;
  gl_FragColor = vec4(uCol + uLampCol * l * .9, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
  // splashes: each one lands somewhere new around us every half second, rings out and fades
  const NS = HIGH() ? 1400 : 600, ss = new Float32Array(NS * 4); for (let i = 0; i < ss.length; i++) ss[i] = Math.random();
  const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); gs.setAttribute('aSeed', new THREE.BufferAttribute(ss, 4));
  RAIN.pu = { uTime: RAIN.su.uTime, uCam: RAIN.su.uCam, uR: { value: 20 }, uCol: { value: new THREE.Color() }, uAlpha: { value: 0 }, uScale: { value: 600 } };
  RAIN.splash = new THREE.Points(gs, new THREE.ShaderMaterial({ uniforms: RAIN.pu, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uR, uScale; uniform vec3 uCam; varying float vT, vA;
float h1(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float per = .38 + aSeed.w * .3, t = uTime / per + aSeed.z * 17., cyc = floor(t); vT = fract(t);
  float an = h1(cyc * 12.9898 + aSeed.x * 78.233) * 6.2831, r = sqrt(h1(cyc * 4.1414 + aSeed.y * 31.71)) * uR;
  vec3 p = vec3(uCam.x + cos(an) * r, .09, uCam.z + sin(an) * r);
  vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * .22 / -mv.z, 1.5, 56.) * (.35 + vT * .8); vA = smoothstep(uR, uR * .45, r);
}`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; varying float vT, vA;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; q.y *= 2.6; float d = length(q);
  float ring = smoothstep(.16, 0., abs(d - (.25 + vT * .7))), core = smoothstep(.5, 0., d) * (1. - smoothstep(0., .3, vT));
  float a = (ring * .8 + core) * (1. - vT) * vA * uAlpha; if (a < .01) discard;
  gl_FragColor = vec4(uCol, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
  // lamp reflections on the wet road: a long soft streak from under each lamp towards the eye, broken by ripples
  const rc = document.createElement('canvas'); rc.width = 64; rc.height = 256; const rx = rc.getContext('2d'), id = rx.createImageData(64, 256);
  const nz = []; for (let i = 0; i <= 48; i++) nz.push(Math.random());
  const vn1 = t => { const f = clamp(t, 0, 1) * 48, i = Math.min(47, Math.floor(f)), r = f - i, s = r * r * (3 - 2 * r); return nz[i] * (1 - s) + nz[i + 1] * s; }, sst = (a, b, t) => { const q = clamp((t - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { // a soft column, wavering sideways and broken into ripples along its length
    const v = 1 - (y + .5) / 256, u = (x + .5) / 64 - .5 - (vn1(v) - .5) * .14, a = Math.exp(-u * u * 30) * sst(0, .1, v) * (1 - sst(.55, 1, v)) * (.5 + .5 * vn1((v * 3.7) % 1));
    const o = (y * 64 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = Math.round(255 * clamp(a, 0, 1)); id.data[o + 3] = 255;
  }
  rx.putImageData(id, 0, 0); const rt = new THREE.CanvasTexture(rc); rt.colorSpace = THREE.SRGBColorSpace;
  const qg = new THREE.BufferGeometry(); qg.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 0, 1, -.5, 0, 1], 3)); qg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); qg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); qg.setIndex([0, 2, 1, 0, 3, 2]);
  const rmat = new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false });
  rmat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTaper;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x *= mix(1.0, aTaper, uv.y);'); };
  RAIN.taper = new THREE.InstancedBufferAttribute(new Float32Array(112).fill(1), 1); qg.setAttribute('aTaper', RAIN.taper); // narrower towards the eye, so it keeps its width on screen
  RAIN.refl = new THREE.InstancedMesh(qg, rmat, 112);
  for (let i = 0; i < 112; i++) RAIN.refl.setColorAt(i, _rnc.setRGB(0, 0, 0));
  for (const o of [RAIN.streaks, RAIN.splash, RAIN.refl]) { o.frustumCulled = false; o.userData.noAO = true; o.visible = false; scene.add(o); }
  RAIN.streaks.renderOrder = 5; RAIN.splash.renderOrder = 4; RAIN.refl.renderOrder = 3; RAIN.refl.count = 0;
}
function updateRain(dt) {
  if (!MAT.world) return;
  if (!RAIN.built) buildRain();
  const tgt = rainTarget();
  if (RAIN.snap) { RAIN.k = tgt; RAIN.wet = tgt; RAIN.snap = 0; }
  RAIN.k += clamp(tgt - RAIN.k, -dt * .12, dt * .12);
  RAIN.wet += clamp(RAIN.k - RAIN.wet, -dt * .015, dt * .08);
  uWet.value = RAIN.wet;
  const k = RAIN.k, on = k > .01, cam = camera.position, e = curEnv, n = e.night;
  if (RAIN.camPrev && dt > 0) { _rnv.copy(cam).sub(RAIN.camPrev).divideScalar(Math.max(dt, 1e-3)); if (_rnv.lengthSq() > 1600) _rnv.set(0, 0, 0); RAIN.camV.lerp(_rnv, Math.min(1, dt * 6)); }
  RAIN.camPrev = (RAIN.camPrev || new THREE.Vector3()).copy(cam);
  if (k > .5 && !RAIN.told && state === 'play') { RAIN.told = true; say('Raja', 'Baarish! The roads are slippery tonight.', 'Brake early in the rain.'); }
  if (k < .1) RAIN.told = false;
  // lightning: a double flicker that lights the sky and the street, thunder rolling in after it
  RAIN.flashT += dt;
  if (k > .6 && state !== 'pause') { RAIN.nextBolt -= dt; if (RAIN.nextBolt <= 0) { RAIN.flashT = 0; RAIN.nextBolt = 9 + Math.random() * 22; const far = Math.random(); audio.thunder(1 - far * .6, .4 + far * 3.6); } }
  const ft = RAIN.flashT, fl = ft < 1.2 ? (Math.exp(-ft * 10) + .75 * Math.exp(-Math.pow((ft - .2) * 22, 2)) + .4 * Math.exp(-Math.pow((ft - .42) * 26, 2))) * k : 0;
  // the sky closes in: heavier cloud, thicker haze, no stars, dimmer moon; lightning on top
  if (k > .001 || RAIN.wasOn) {
    RAIN.wasOn = k > .001;
    hemi.intensity = e.hi * (1 - .12 * k) + fl * 2.4; sun.intensity = e.sunI * (1 - .35 * k) + fl * 1.2;
    scene.fog.density = e.fogD * (HIGH() ? 1 : 1.2) * (1 + 1.5 * k);
    _rnf.copy(RAIN_FOG_D).lerp(RAIN_FOG_N, n); _rnf.lerpColors(e.fog, _rnf, k * .55); _rnf.r += fl * .25; _rnf.g += fl * .27; _rnf.b += fl * .32;
    scene.fog.color.copy(_rnf); U.uFog.value.copy(_rnf); cloudMat.uniforms.uFog.value.copy(_rnf);
    cloudMat.uniforms.uCover.value = lerp(n > .8 ? .62 : .5, .2, k); cloudMat.uniforms.uShade.value.copy(e.hs).multiplyScalar(.75 * (1 - .4 * k) + fl * 5);
    stars.material.opacity = moon.material.opacity = clamp((n - .6) * 2.5, 0, 1) * (1 - k);
    renderer.toneMappingExposure = e.exp * (1 + .1 * k + fl * .9);
    if (bloomPass) bloomPass.strength = e.bloom * (1 + .3 * k);
  }
  // wet ground, grass and walls darken; the road materials do theirs in the shader
  const w = RAIN.wet;
  MAT.ground.roughness = 1 - .45 * w; MAT.ground.color.setScalar(1 - .3 * w); MAT.grass.roughness = 1 - .35 * w; MAT.grass.color.setScalar(1 - .22 * w); MAT.vc.color.setScalar(1 - .12 * w);
  RAIN.streaks.visible = RAIN.splash.visible = on;
  RAIN.nearT -= dt;
  if (RAIN.nearT <= 0) { RAIN.nearT = .25; const L = []; for (let i = 0; i < lampXZ.length; i += 2) { const dx = lampXZ[i] - cam.x, dz = lampXZ[i + 1] - cam.z, d2 = dx * dx + dz * dz; if (d2 < 12100) L.push([d2, lampXZ[i], lampXZ[i + 1]]); } L.sort((a, b) => a[0] - b[0]); RAIN.near = L.slice(0, 64); }
  const lampOn = clamp((n - .3) / .5, 0, 1);
  if (on) {
    const su = RAIN.su; su.uTime.value = T; su.uCam.value.copy(cam); su.uCamV.value.copy(RAIN.camV);
    su.uCol.value.setRGB(.13 + (1 - n) * .5, .15 + (1 - n) * .52, .19 + (1 - n) * .55).multiplyScalar(1 + fl * 3); su.uAlpha.value = k * (HIGH() ? .5 : .62);
    for (let i = 0; i < 12; i++) { const L = RAIN.near[i]; su.uLamps.value[i].set(L ? L[1] : 0, L ? 7 : -999, L ? L[2] : 0, L ? lampOn : 0); }
    const pu = RAIN.pu; pu.uCol.value.copy(su.uCol.value).multiplyScalar(1.5).addScalar(lampOn * .05); pu.uAlpha.value = k * .9; pu.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  // lamp reflections: centred on the mirror point between lamp and eye, stretched towards the eye
  const rw = w * lampOn; let ri = 0;
  if (rw > .02) for (const [, hx, hz] of RAIN.near) {
    if (ri >= 64) break; const dx = cam.x - hx, dz = cam.z - hz, d = Math.hypot(dx, dz); if (d < 6) continue;
    const Dx = dx / d, Dz = dz / d, hc = Math.max(.5, cam.y), m = d * 7.1 / (7.1 + hc), L = Math.min(m * 1.5, d - 3.5), W = 1.1 + d * .02; // from the lamp's foot to past the mirror point
    _m4.set(-Dz * W, 0, Dx * L, hx, 0, 1, 0, .13, Dx * W, 0, Dz * L, hz, 0, 0, 0, 1);
    RAIN.refl.setMatrixAt(ri, _m4); RAIN.taper.setX(ri, Math.max(.1, (d - L) / d)); const f = rw * clamp(1.4 - d / 90, 0, 1) * 1.4; RAIN.refl.setColorAt(ri, _rnc.setRGB(f, .74 * f, .45 * f)); ri++;
  }
  // car lights on the wet road: white under the headlights coming at us, red under the tail lights going away
  const cw = w * clamp((n - .25) / .5, 0, 1), C = RAIN.cars;
  if (P.mode === 'drive' && P.vehRec && camMode !== 2 && RAIN.carN < 40) { const o = RAIN.carN++ * 6, tx = cam.x - P.x, tz = cam.z - P.z, tl = Math.hypot(tx, tz) || 1; C[o] = P.x; C[o + 1] = P.z; C[o + 2] = (Math.sin(P.h) * tx + Math.cos(P.h) * tz) / tl; C[o + 3] = P.vehRec.L; C[o + 4] = P.vehRec.W; C[o + 5] = P.h; } // our own lights too
  if (cw > .02) for (let i = 0; i < RAIN.carN && ri < 112; i++) {
    const o = i * 6, x = C[o], z = C[o + 1], face = C[o + 2], hl = C[o + 3] / 2, cwid = C[o + 4], hh = Math.sin(C[o + 5]), hc2 = Math.cos(C[o + 5]); if (Math.abs(face) < .15) continue;
    const front = face > 0, lx = x + hh * (front ? hl + .05 : -hl - .05), lz = z + hc2 * (front ? hl + .05 : -hl - .05), dx = cam.x - lx, dz = cam.z - lz, d = Math.hypot(dx, dz); if (d < 4) continue;
    const Dx = dx / d, Dz = dz / d, L = Math.min(clamp(d * .35, 2, 14), d - 2.5), W = cwid * .9;
    _m4.set(-Dz * W, 0, Dx * L, lx, 0, 1, 0, .12, Dx * W, 0, Dz * L, lz, 0, 0, 0, 1); RAIN.refl.setMatrixAt(ri, _m4); RAIN.taper.setX(ri, Math.max(.25, (d - L) / d));
    const f = cw * Math.abs(face) * clamp(1.3 - d / 110, 0, 1) * (front ? .9 : .75); RAIN.refl.setColorAt(ri, front ? _rnc.setRGB(f, .9 * f, .7 * f) : _rnc.setRGB(f, .06 * f, .04 * f)); ri++;
  }
  RAIN.carN = 0;
  RAIN.refl.count = ri; RAIN.refl.visible = ri > 0; if (ri) { RAIN.refl.instanceMatrix.needsUpdate = true; RAIN.refl.instanceColor.needsUpdate = true; RAIN.taper.needsUpdate = true; }
  audio.rain(k);
}
