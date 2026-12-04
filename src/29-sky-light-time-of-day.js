/* ================= sky, light, time of day ================= */
const sky = new Sky(); sky.scale.setScalar(1800); scene.add(sky);
const U = sky.material.uniforms; U.mieCoefficient.value = .005; U.mieDirectionalG.value = .82;
U.uFog = { value: new THREE.Color(0xd4936a) }; U.uFogAmt = { value: 1 };
U.uGlow = { value: new THREE.Color() }; U.uGlowDir = { value: new THREE.Vector3(0, 1, 0) }; U.uGlowK = { value: 0 }; // the same sun-side glow the fog has (see renderer)
U.uSkyG = { value: 1 }; U.uSkyS = { value: 1 }; // gain and saturation: the Preetham sky comes out pale once it goes through the filmic curve
sky.material.fragmentShader = sky.material.fragmentShader.replace('uniform vec3 up;', 'uniform vec3 up;\nuniform vec3 uFog;\nuniform float uFogAmt;\nuniform vec3 uGlow;\nuniform vec3 uGlowDir;\nuniform float uGlowK;\nuniform float uSkyG;\nuniform float uSkyS;')
  .replace('gl_FragColor = vec4( retColor, 1.0 );', 'retColor = max(mix(vec3(dot(retColor, vec3(.2126, .7152, .0722))), retColor, uSkyS), 0.0) * uSkyG;\n\tfloat hz = smoothstep(-0.01, 0.16, direction.y);\n\tfloat sl = max(dot(direction, uGlowDir), 0.0);\n\tvec3 fC = mix(uFog, uGlow, (pow(sl, 5.0) * .55 + pow(sl, 40.0) * .35) * uGlowK);\n\tgl_FragColor = vec4( mix( fC, retColor, mix(1.0, hz, uFogAmt) ), 1.0 );');
const envScene = new THREE.Scene(), sky2 = new Sky(); sky2.material = sky.material; sky2.scale.setScalar(300); envScene.add(sky2);
const envGround = new THREE.Mesh(new THREE.CircleGeometry(400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a4038 })); envGround.position.y = -4; envScene.add(envGround);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 900; sun.shadow.bias = -.0003; sun.shadow.normalBias = .06;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x5a4a3a, .4); scene.add(hemi);
const starsG = new THREE.BufferGeometry(); { const a = []; for (let i = 0; i < 1400; i++) { const th = Math.random() * 6.283, ph = Math.acos(Math.random() * .95); a.push(Math.sin(ph) * Math.cos(th) * 1700, Math.cos(ph) * 1700, Math.sin(ph) * Math.sin(th) * 1700); } starsG.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); }
const cloudMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, .8, .6) }, uShade: { value: new THREE.Color(.5, .5, .6) }, uFog: { value: new THREE.Color(.8, .6, .5) }, uCover: { value: .5 }, uNight: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; }',
  fragmentShader: `uniform float uTime, uCover, uNight; uniform vec2 uCam; uniform vec3 uSun, uSunCol, uShade, uFog; varying vec3 vDir;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
  void main(){
    vec3 d = normalize(vDir); if (d.y < 0.0) discard;
    vec2 q = (d.xz / max(d.y, .03)) * 1600.0 + uCam; vec2 uv = q * .00042 + vec2(uTime * .0035, uTime * .0012);
    float n = fbm(uv), c = smoothstep(uCover, uCover + .32, n);
    float lit = clamp(.55 + (n - fbm(uv + uSun.xz * .06)) * 3.5, 0., 1.);
    vec3 col = mix(uShade, uSunCol, lit) * mix(1.0, .15, uNight);
    float hor = smoothstep(.0, .22, d.y); col = mix(uFog, col, hor);
    gl_FragColor = vec4(col, c * smoothstep(.0, .08, d.y) * .92);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  transparent: true, depthWrite: false, side: THREE.BackSide, fog: false
});
const clouds = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), cloudMat); clouds.userData.noAO = true; clouds.renderOrder = -1; clouds.frustumCulled = false; scene.add(clouds);
sky.userData.noAO = true;
const stars = new THREE.Points(starsG, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); stars.frustumCulled = false; scene.add(stars);
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,255,255,1)', 'rgba(220,230,255,.25)'), color: 0xdfe8ff, transparent: true, opacity: 0, fog: false, depthWrite: false })); moon.scale.setScalar(100); scene.add(moon);
const TIMES = {
  fajr: { label: 'Fajr', ur: 'فجر', elev: 3, az: 98, lElev: 7, lAz: 98, sun: '#ffb08a', sunI: 2.2, hs: '#a8b4dc', hg: '#5a4a52', hi: .6, fog: '#c9aca6', fogD: .00115, exp: .7, night: .3, turb: 6, ray: 2.8, env: .75, bloom: .4, envG: '#4a3f44' },
  dopehar: { label: 'Dopehar', ur: 'دوپہر', elev: 44, az: 215, lElev: 44, lAz: 215, sun: '#ffe9cc', sunI: 4.1, hs: '#a9c5ff', hg: '#8a7458', hi: .55, fog: '#b6c3cf', fogD: .00105, exp: .58, night: 0, turb: 2.4, ray: 3.0, skyG: .45, skyS: 1.55, env: .72, bloom: .2, envG: '#6b5d4e' },
  maghrib: { label: 'Maghrib', ur: 'مغرب', elev: 5, az: 258, lElev: 8, lAz: 258, sun: '#ffa055', sunI: 3.0, hs: '#9a90c4', hg: '#6b4a3a', hi: .62, fog: '#cf9270', fogD: .00108, exp: .7, night: .4, turb: 9, ray: 3.1, env: .8, bloom: .45, envG: '#4a3830' },
  raat: { label: 'Raat', ur: 'رات', elev: -16, az: 280, lElev: 38, lAz: 130, sun: '#8ea8ff', sunI: .34, hs: '#34407a', hg: '#3a2a1c', hi: .68, fog: '#141c34', fogD: .00145, exp: .95, night: 1, turb: 2, ray: .5, env: .55, bloom: .55, envG: '#0d0c12' },
};
const TIME_ORDER = ['fajr', 'dopehar', 'maghrib', 'raat'];
function envState(p) { return { skyG: p.skyG ?? 1, skyS: p.skyS ?? 1, elev: p.elev, az: p.az, lElev: p.lElev, lAz: p.lAz, sun: new THREE.Color(p.sun), sunI: p.sunI, hs: new THREE.Color(p.hs), hg: new THREE.Color(p.hg), hi: p.hi, fog: new THREE.Color(p.fog), fogD: p.fogD, exp: p.exp, night: p.night, turb: p.turb, ray: p.ray, env: p.env, bloom: p.bloom, envG: new THREE.Color(p.envG) }; }
let curEnv = envState(TIMES[settings.time] || TIMES.maghrib), fromEnv = null, toEnv = null, envT = 1, envRegenAt = [];
const sunDir = new THREE.Vector3(), lightDir = new THREE.Vector3();
function dirFrom(elev, az, out) { return out.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), Math.PI - THREE.MathUtils.degToRad(az)); }
function applyEnv(e) {
  dirFrom(e.elev, e.az, sunDir); dirFrom(e.lElev, e.lAz, lightDir);
  U.sunPosition.value.copy(sunDir); U.turbidity.value = e.turb; U.rayleigh.value = e.ray; U.uSkyG.value = e.skyG; U.uSkyS.value = e.skyS;
  { const sm = Math.max(e.sun.r, e.sun.g, e.sun.b, 1e-3) * e.sunI; U.uGlow.value.copy(e.sun).multiplyScalar(e.sunI / sm * (e.fog.r * .3 + e.fog.g * .55 + e.fog.b * .15) * 1.35); U.uGlowK.value = clamp(sm / 2.5, 0, 1); U.uGlowDir.value.copy(lightDir); }
  sun.color.copy(e.sun); sun.intensity = e.sunI; hemi.color.copy(e.hs); hemi.groundColor.copy(e.hg); hemi.intensity = e.hi;
  scene.fog.color.copy(e.fog); scene.fog.density = e.fogD * (HIGH() ? 1 : 1.2); U.uFog.value.copy(e.fog);
  const cu = cloudMat.uniforms; cu.uFog.value.copy(e.fog); cu.uSun.value.copy(dirFrom(e.elev, e.az, _v)); cu.uSunCol.value.copy(e.sun).multiplyScalar(e.night > .8 ? .25 : 1.6 + (1 - Math.min(1, e.elev / 30)) * .6); cu.uShade.value.copy(e.hs).multiplyScalar(.75); cu.uNight.value = e.night; cu.uCover.value = e.night > .8 ? .62 : .5; renderer.toneMappingExposure = e.exp; envGround.material.color.copy(e.envG);
  const n = e.night;
  if (MAT.glow) MAT.glow.color.setScalar(.85 + n * 2.6);
  uNight.value = Math.pow(n, 1.6) * 1.15; if (signMat) signMat.emissiveIntensity = Math.pow(n, 1.4) * .95;
  if (MAT.pool) MAT.pool.opacity = clamp((n - .2) * .8, 0, .62);
  const fl = clamp((n - .3) / .7, 0, 1); if (MAT.flood) { for (const m of MAT.flood) m.emissiveIntensity = fl * .42; MAT.marble.emissiveIntensity = fl * .12; }
  if (kites) { kites.material.opacity = 1 - fl; kites.material.transparent = true; kiteLines.material.opacity = .16 * (1 - fl); kites.visible = kiteLines.visible = fl < .95; }
  stars.material.opacity = clamp((n - .6) * 2.5, 0, 1); moon.material.opacity = clamp((n - .6) * 2.5, 0, 1);
  for (const m of STD) m.envMapIntensity = e.env;
  if (bloomPass) { bloomPass.strength = e.bloom; bloomPass.threshold = lerp(1.1, .92, n); }
  if (headlight) headlight.intensity = clamp((n - .25) * 1.4, 0, 1) * 220;
}
function regenEnv() { const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 1000); scene.environment = envRT.texture; if (old) old.dispose(); }
function setTime(key, instant) {
  settings.time = key; saveSettings(); syncChips();
  if (instant) { curEnv = envState(TIMES[key]); applyEnv(curEnv); regenEnv(); envT = 1; RAIN.snap = 1; return; }
  fromEnv = { ...curEnv, sun: curEnv.sun.clone(), hs: curEnv.hs.clone(), hg: curEnv.hg.clone(), fog: curEnv.fog.clone(), envG: curEnv.envG.clone() }; toEnv = envState(TIMES[key]); envT = 0; envRegenAt = [.35, .7, 1];
}
function stepEnv(dt) {
  if (envT >= 1) return;
  envT = Math.min(1, envT + dt / 2.4); const k = envT * envT * (3 - 2 * envT);
  for (const key of Object.keys(toEnv)) { if (toEnv[key].isColor) curEnv[key].copy(fromEnv[key]).lerp(toEnv[key], k); else curEnv[key] = lerp(fromEnv[key], toEnv[key], k); }
  applyEnv(curEnv); while (envRegenAt.length && envT >= envRegenAt[0]) { envRegenAt.shift(); regenEnv(); }
}

