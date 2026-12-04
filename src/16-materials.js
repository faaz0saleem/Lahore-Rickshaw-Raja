/* ================= materials ================= */
const MAT = {}, STD = [], TX = {};
function std(o) { const m = new THREE.MeshStandardMaterial(o); STD.push(m); return m; }
const uNight = { value: 0 }, uNStr = { value: .85 }, uWet = { value: 0 };
const WIN_GLSL = `
varying vec4 vDesign;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 frameCol(float i) {
  return i < 1. ? vec3(.82,.81,.77) : i < 2. ? vec3(.66,.6,.48) : i < 3. ? vec3(.045) : i < 4. ? vec3(.15,.08,.045) : i < 5. ? vec3(.04,.16,.1) : i < 6. ? vec3(.05,.1,.22)
    : i < 7. ? vec3(.28,.28,.29) : i < 8. ? vec3(.55,.56,.58) : i < 9. ? vec3(.24,.04,.04) : i < 10. ? vec3(.04,.18,.2) : i < 11. ? vec3(.3,.18,.09) : i < 12. ? vec3(.82,.81,.77)
    : i < 13. ? vec3(.045) : i < 14. ? vec3(.55,.56,.58) : i < 15. ? vec3(.66,.6,.48) : vec3(.15,.08,.045);
}
vec3 shutCol(float i) { return i < 1. ? vec3(.08,.26,.16) : i < 2. ? vec3(.08,.16,.32) : i < 3. ? vec3(.24,.12,.06) : i < 4. ? vec3(.06,.26,.28) : i < 5. ? vec3(.3,.06,.07) : i < 6. ? vec3(.22,.3,.22) : i < 7. ? vec3(.24,.32,.42) : vec3(.12,.07,.04); }
float vn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
vec3 hueRot(vec3 c, float a) { // rotate hue in YIQ, keeping brightness
  vec3 q = mat3(.299, .596, .211, .587, -.274, -.523, .114, -.322, .312) * c; float ca = cos(a), sa = sin(a); q.yz = vec2(ca * q.y - sa * q.z, sa * q.y + ca * q.z);
  return max(mat3(1., 1., 1., .956, -.272, -1.106, .621, -.647, 1.703) * q, 0.); }
float sdBox2(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float winSD(vec2 p, float w, float h, float arch) {
  float d = sdBox2(p - vec2(0., h * .5), vec2(w * .5, h * .5));
  if (arch > .5) { float r = w * .5, yc = h - r; d = min(sdBox2(p - vec2(0., yc * .5), vec2(w * .5, max(yc, .001) * .5)), length(p - vec2(0., yc)) - r); }
  return d;
}`;
const WIN_PROC = `
float wLayer = floor(vTint.a * 255.0 + 0.5);
vec3 wUv = vec3(vWuv.x, 1.0 - vWuv.y, wLayer);
vec2 wGx = dFdx(wUv.xy), wGy = dFdy(wUv.xy); // gradients of the continuous uv, taken before any remapping
// every building carries its own number: it shifts the wall texture, sets how weathered the building is, and deals
// out its shop fronts, so no two buildings share a face even when they share a style
float bSeed = floor(vBSeed + .5) / 65535.; // rounded: interpolation wobble in a varying would scramble every hash below
vec3 bH = vec3(h21(vec2(bSeed * 91.7, 3.1)), h21(vec2(bSeed * 57.3, 11.9)), h21(vec2(bSeed * 23.9, 7.7)));
float age = vBSeed < .5 ? .6 : mix(.2, 1., bH.z) * (wLayer == 15. || wLayer == 5. || wLayer > 15.5 ? .45 : 1.);
if (vBSeed > .5 && (wLayer < 4.5 || wLayer == 8. || wLayer == 9. || wLayer > 15.5)) wUv.xy += bH.xy;
vec4 wTex = textureGrad(tCol, wUv, wGx, wGy);
vec3 wCol = wTex.rgb * vTint.rgb; float wRough = max(wTex.a, .05), wMetal = 0.; vec3 wEm = vec3(0.);
float wGlass = 0., wHue = 0.; vec2 wTilt = vec2(0.), wNuv = wUv.xy, wEmUv = wUv.xy; // glass and frames take no wall bumps; each pane leans a touch
if (wLayer == 6. || wLayer == 13.) { // shop fronts and gates: each bay picks its own front (and each shop its own colours)
  vec2 st = wUv.xy * 4.; float bay = floor(st.x), row = floor(st.y + .001);
  float hb = h21(vec2(bay * .731 + bSeed * 61.3, row * 1.37 + 2.1)), hr = h21(vec2(bay * 1.913 + bSeed * 17.9, 9.4));
  float nrow = wLayer == 6. ? floor(hr * 4.) : (row < 1.5 ? floor(hr * 2.) : row);
  vec2 suv = vec2((floor(hb * 4.) + fract(st.x)) * .25, (nrow + clamp(st.y - row, .004, .996)) * .25);
  wTex = textureGrad(tCol, vec3(suv, wLayer), wGx, wGy);
  wHue = (h21(vec2(bay + .37, bSeed * 7.7 + 1.3)) - .5) * (wLayer == 6. ? 1.3 : 1.6); // shops get a nudge, not a rainbow: wide turns made purple shops and confetti from the air
  wCol = hueRot(wTex.rgb, wHue) * vTint.rgb * mix(.84, 1.08, h21(vec2(bay + .5, bSeed * 3.3))); wRough = max(wTex.a, .05); wNuv = suv; wEmUv = suv;
}
vec4 vD = floor(vDesign + .5); // the design bytes, rounded: interpolation wobble must never reach the hashes below
float dShape = mod(vD.x, 16.);
if (dShape > 14.5) { // shuffled panels (modern glass, DHA villas): each bay picks its own panel
  vec2 cc = vWuv * 4.0, ci = floor(cc), cf = fract(cc); float sd = vD.y * .0173 + vD.z * .0311;
  float tx = floor(h21(ci + sd) * 4.), ty = floor(h21(ci.yx + sd + 5.3) * 4.);
  vec2 tuv = vec2((tx + cf.x) / 4., (ty + 1. - cf.y) / 4.);
  wTex = textureGrad(tCol, vec3(tuv, wLayer), wGx, wGy); wCol = wTex.rgb * vTint.rgb; wRough = max(wTex.a, .05); wNuv = tuv;
  wEm = textureGrad(tEm, vec3(tuv, wLayer), wGx, wGy).rgb * step(.45, h21(ci + sd + 9.1));
} else if (dShape > 9.5 && dShape < 10.5) { // plain glass panels (terrace rails, stair glazing): dark, glossy, a slim mullion every cell
  vec2 gq = fract(vWuv * 4.); float mul = max(step(gq.x, .015), step(.985, gq.x));
  wCol = mix(vec3(.03, .04, .045), vec3(.05), mul); wRough = mix(.05, .4, mul); wMetal = mix(.85, .3, mul); wGlass = 1.;
} else if (dShape > .5) {
  vec2 cc = vWuv * 4.0, ci = floor(cc), cf = fract(cc);
  float sdA = vD.y * .0137 + vD.z * .0291 + vD.w * .0071;
  float hc = h21(ci + sdA), hc2 = h21(ci.yx + sdA * 1.7 + 3.1), hc3 = h21(ci + sdA * 2.3 + 7.7);
  float misc = vD.w, front = step(127.5, misc); misc = mod(misc, 128.);
  float shut = mod(misc, 2.), shc = mod(floor(misc / 2.), 8.), grille = mod(floor(misc / 16.), 2.), pil = mod(floor(misc / 32.), 2.), corn = mod(floor(misc / 64.), 2.);
  float w = mix(.26, .84, vD.y / 255.), hgt = mix(.34, .86, mod(vD.z, 64.) / 63.), sill = .14 + floor(vD.z / 64.) * .05, arch = 0.;
  int sh = int(dShape + .5);
  if (sh == 2) { w = min(w, .5); hgt = max(hgt, .72); sill = .1; }
  if (sh == 3) { w = min(w, .42); hgt = min(hgt, .42); sill = .32; }
  if (sh == 4 || sh == 8) { arch = 1.; w = min(w, .62); hgt = max(hgt, .58); }
  if (sh == 8) { w = min(w, .4); hgt = .5; sill = .25; }
  if (sh == 6) { w = max(w, .78); hgt = min(hgt, .42); sill = .3; }
  if (sh == 7) { w = clamp(w, .38, .52); hgt = .82; sill = .03; }
  float flr = h21(vec2(ci.y * 1.31 + 4.7, bSeed * 31.7)); if (flr < .3) wCol *= mix(vec3(.92, .95, 1.), vec3(1.05, 1.01, .93), fract(flr * 17.)); // floors added or repainted at different times
  if (pil > .5) { float e = min(cf.x, 1. - cf.x); if (e < .055) wCol *= e < .018 ? .72 : 1.12; }
  if (corn > .5) { if (cf.y < .045) wCol = mix(wCol, vec3(.78, .76, .72) * vTint.rgb, .6); else if (cf.y < .08) wCol *= .74; }
  if (!(front < .5 && hc < .5)) {
    vec2 p = vec2(cf.x - .5, cf.y - sill);
    if (sh == 5) { p.x = abs(p.x) - w * .27; w *= .42; }
    float d = winSD(p, w, hgt, arch), frW = .036;
    if (p.y < 0. && p.y > -.05 && abs(p.x) < w * .5 + .065) { wCol = vec3(.74, .72, .68) * (p.y < -.032 ? .62 : 1.); wRough = .8; }
    else if (d >= 0. && d < frW) { wCol = frameCol(floor(vD.x / 16.)) * (d < frW * .4 ? 1.08 : .86); wRough = .42; wGlass = 1.; }
    else if (p.y < -.05 && abs(p.x) < w * .5 + .03) { // grime washed down from the sill
      float run = clamp(1. + (p.y + .05) / (.18 + .3 * hc2), 0., 1.) * (.45 + .55 * vn2(vec2(p.x * 70. + hc * 31., .5)));
      wCol *= 1. - run * .34 * age; }
    else if (d < 0.) {
      vec2 off = vec2(0.);
      #ifdef W_PARALLAX
      { mat3 tb = wTangentFrame(-vViewPosition, normalize(vNormal), wUv.xy); vec3 V = normalize(vViewPosition);
        vec3 tv = vec3(dot(V, normalize(tb[0])), -dot(V, normalize(tb[1])), dot(V, tb[2])); off = tv.xy / max(tv.z, .25) * vec2(.06, .065); }
      #endif
      vec2 gp = p - off;
      float dg = winSD(gp, w - .025, hgt - .025, arch);
      if (dg > 0.) { wCol = wTex.rgb * vTint.rgb * .4; wRough = .9; }
      else {
        float kind = hc2; vec3 room = vec3(.012, .014, .018);
        float aa = clamp(1. - fwidth(gp.x * 14.) * 1.6, 0., 1.), aa2 = clamp(1. - fwidth(gp.y * 22.) * 1.6, 0., 1.);
        if (kind < .35) room = mix(vec3(.5, .4, .28), vec3(.55, .2, .18), hc3) * .17 * (.62 + .38 * mix(.5, sin(gp.x * 95. + hc3 * 6.), aa * aa));
        else if (kind < .55) room = vec3(.15, .14, .12) * (.6 + .4 * mix(.5, step(.5, fract(gp.y * 22.)), aa2));
        if (gp.y > hgt - .09) room *= .55;
        wCol = room; wRough = .045; wMetal = .85; wGlass = 1.; wTilt = (vec2(hc, hc2) - .5) * .06;
        float lit = step(hc3, .42);
        wEm = lit * mix(vec3(1., .66, .36), vec3(.82, .86, .92), step(.84, hc)) * (kind < .35 ? .55 : kind < .55 ? .7 : 1.) * .95;
        if (shut > .5 && hc3 > .55) { wCol = shutCol(shc) * (.72 + .28 * mix(.55, step(.45, fract(gp.y * 26.)), clamp(1. - fwidth(gp.y * 26.) * 1.6, 0., 1.))) * (abs(gp.x) < .012 ? .5 : 1.); wRough = .72; wMetal = 0.; wEm *= .06; }
        if (grille > .5 && sh != 7) { float gb = max(step(fract(gp.x * 14.), .12), step(fract((gp.y + .02) * 9.), .09)); float gm = mix(.22, gb, aa); wCol = mix(wCol, vec3(.035), gm); wRough = mix(wRough, .5, gm); wMetal = mix(wMetal, .3, gm); wEm *= 1. - gm * .8; }
        if (sh == 7 && gp.y < .34 && (fract(gp.x * 18.) < .16 || abs(gp.y - .33) < .015)) { wCol = vec3(.045); wRough = .5; wMetal = .3; }
      }
    }
  }
}
vec3 wn = normalize(vWN);
vec2 wq = abs(wn.y) > .5 ? vWP.xz : vec2(dot(vWP.xz, normalize(vec2(-wn.z, wn.x) + 1e-4)), vWP.y); // (along the wall, up) or the roof plane
{ // weathering in world space: broad damp and sun-bleached patches, rain streaks and road dirt, all its own on every wall
  float sig = (wLayer == 7. || wLayer == 14.) ? 0. : 1.;
  #ifdef W_HQ
  float pn = vn2(wq * vec2(.09, .13) + bH.xy * 37.) * .7 + vn2(wq * vec2(.31, .45) + bH.yx * 19.) * .3;
  wCol *= mix(1., mix(.88, 1.07, pn), age * sig * (1. - wGlass * .7));
  if (abs(wn.y) < .5) {
    float sx = vn2(vec2(wq.x * 1.7 + bH.x * 50., wq.y * .07)), st = smoothstep(.62, .92, sx) * (.55 + .45 * vn2(vec2(wq.x * 9., wq.y * .3)));
    wCol = mix(wCol, wCol * vec3(.7, .65, .58), st * .45 * age * sig * (1. - wGlass));
    float gEdge = .35 + 1.2 * vn2(vec2(wq.x * 1.3 + bH.y * 40., 3.7)) + .4 * vn2(vec2(wq.x * 5.3, 1.1));
    wCol = mix(wCol, wCol * vec3(.52, .47, .41), (1. - smoothstep(0., gEdge, vWP.y)) * .72 * mix(.55, 1., age) * sig);
  } else if (wLayer == 8.) wCol *= mix(.78, 1.06, vn2(wq * .21 + bH.xy * 23.)) * mix(.88, 1., vn2(wq * 1.3));
  #else
  wCol *= mix(1., mix(.86, 1.08, vn2(wq * vec2(.13, .18) + bH.xy * 37.)), age * sig);
  if (abs(wn.y) < .5) wCol *= mix(.66, 1., smoothstep(0., .9 + .6 * vn2(vec2(wq.x * 1.3, 3.7)), vWP.y));
  #endif
}
diffuseColor.rgb *= wCol * (1.0 - uWet * .2);`;
function makeWorldMaterial(arr) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); STD.push(m);
  m.onBeforeCompile = sh => {
    sh.uniforms.tCol = { value: arr.col }; sh.uniforms.tEm = { value: arr.em }; sh.uniforms.uNight = uNight; sh.uniforms.uWet = uWet; if (arr.nrm) { sh.uniforms.tNrm = { value: arr.nrm }; sh.uniforms.uNStr = uNStr; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wuv;\nattribute vec4 tint;\nattribute vec4 design;\nattribute float bseed;\nvarying vec2 vWuv;\nvarying vec4 vTint;\nvarying vec4 vDesign;\nvarying float vBSeed;\nvarying vec3 vWP;\nvarying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWuv = wuv; vTint = tint; vDesign = design; vBSeed = bseed; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * objectNormal;');
    if (arr.nrm) sh.defines = Object.assign(sh.defines || {}, { W_PARALLAX: '', W_HQ: '' });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray tCol;\nuniform sampler2DArray tEm;\nuniform float uNight;\nuniform float uWet;\nvarying vec2 vWuv;\nvarying vec4 vTint;\nvarying float vBSeed;\nvarying vec3 vWP;\nvarying vec3 vWN;' + (arr.nrm ? `
uniform sampler2DArray tNrm; uniform float uNStr;
mat3 wTangentFrame(vec3 eye_pos, vec3 surf_norm, vec2 uv) {
  vec3 q0 = dFdx(eye_pos.xyz), q1 = dFdy(eye_pos.xyz); vec2 st0 = dFdx(uv.st), st1 = dFdy(uv.st); vec3 N = surf_norm;
  vec3 q1perp = cross(q1, N), q0perp = cross(N, q0); vec3 T = q1perp * st0.x + q0perp * st1.x, B = q1perp * st0.y + q0perp * st1.y;
  float det = max(dot(T, T), dot(B, B)); float sc = (det == 0.0) ? 0.0 : inversesqrt(det); return mat3(T * sc, B * sc, N); }` : '') + WIN_GLSL)
      .replace('#include <map_fragment>', WIN_PROC)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * wRough * (1.0 - uWet * .35);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(metalness + wMetal, 0.0, 1.0);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = (dShape > 14.5 ? wEm : hueRot(textureGrad(tEm, vec3(wEmUv, wLayer), wGx, wGy).rgb, wHue) * (wLayer == 6.0 ? 0.6 : wLayer == 7.0 ? 0.7 : wLayer == 14.0 ? 0.6 : 1.0) + wEm) * uNight;\n' +
        '// at night the street lamps wash the lower walls in sodium orange, in pools along the street\n' +
        'if (abs(wn.y) < .5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .6, .28) * .36 * smoothstep(11., .5, vWP.y) * (.25 + .75 * smoothstep(.35, .8, vn2(vec2(wq.x * .07, 3.3)))) * (1. - wGlass * .6) * uNight;');
    if (arr.nrm) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 wN = textureGrad(tNrm, vec3(wNuv, wLayer), wGx, wGy).xyz * 2.0 - 1.0; wN.xy = wN.xy * uNStr * smoothstep(.06, .45, roughnessFactor) * (1. - wGlass) + wTilt; normal = normalize(wTangentFrame(-vViewPosition, normal, wUv.xy) * wN); }');
  };
  m.customProgramCacheKey = () => 'world-array-v9' + (arr.nrm ? 'n' : '');
  return m;
}
function makeMaterials() {
  const size = HIGH() ? 1024 : 512;
  const arr = makeArrayTextures(size, HIGH());
  MAT.world = makeWorldMaterial(arr);
  Object.assign(TX, { asphalt: asphaltTex(), paving: pavingTex(), ground: groundTex(), grass: grassTex(), water: waterNormalTex(), pool: radialTex('rgba(255,236,200,1)', 'rgba(255,214,150,.35)'), beam: beamTex(), flag: flagTex(), leaf: leafTex(),
    red: arcadeTex('red'), brick: arcadeTex('brick'), marbleArc: arcadeTex('marble'), kashi: kashiTex(), truck: truckArtTex(), rick: rickArtTex() });
  MAT.vc = std({ vertexColors: true, roughness: .86 });
  MAT.marble = std({ vertexColors: true, roughness: .3, emissive: 0xfff2e0, emissiveIntensity: 0 });
  MAT.marbleDS = std({ vertexColors: true, roughness: .35, side: THREE.DoubleSide });
  MAT.gold = std({ vertexColors: true, metalness: 1, roughness: .24 });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  TX.roadN = roadNormalTex();
  const rn = TX.roadN ? { normalMap: TX.roadN, normalScale: new THREE.Vector2(.9, .9) } : {};
  MAT.road = std({ map: roadTex('worn'), roughness: .9, vertexColors: true, ...rn });
  MAT.roadClean = std({ map: roadTex('clean'), roughness: .8, vertexColors: true, ...rn });
  MAT.dirt = std({ map: roadTex('dirt'), roughness: 1, vertexColors: true });
  MAT.roadPatch = std({ map: MAT.roadClean.map, roughness: .78, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...rn });
  MAT.kerbStripe = std({ map: stripeTex(), roughness: .75, vertexColors: true });
  MAT.pave = std({ map: TX.paving, roughness: .9, vertexColors: true });
  MAT.ground = std({ map: TX.ground, roughness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
  MAT.mark = std({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.grass = std({ map: TX.grass, roughness: 1, vertexColors: true });
  MAT.water = std({ color: 0x4f6f63, roughness: .06, metalness: .15, normalMap: TX.water, normalScale: new THREE.Vector2(.35, .35) });
  MAT.redstone = std({ map: TX.red, emissiveMap: TX.red, emissive: 0xffc890, emissiveIntensity: 0, roughness: .8, vertexColors: true });
  MAT.brick = std({ map: TX.brick, emissiveMap: TX.brick, emissive: 0xffc890, emissiveIntensity: 0, roughness: .85, vertexColors: true });
  MAT.marbleArc = std({ map: TX.marbleArc, emissiveMap: TX.marbleArc, emissive: 0xfff0dc, emissiveIntensity: 0, roughness: .35, vertexColors: true });
  MAT.kashi = std({ map: TX.kashi, emissiveMap: TX.kashi, emissive: 0xffe2b8, emissiveIntensity: 0, roughness: .45, vertexColors: true });
  MAT.flood = [MAT.redstone, MAT.brick, MAT.marbleArc, MAT.kashi];
  MAT.paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .8, clearcoatRoughness: .18 }); STD.push(MAT.paint);
  MAT.truckart = std({ map: TX.truck, roughness: .45, vertexColors: true });
  MAT.rickart = std({ map: TX.rick, roughness: .45, vertexColors: true });
  MAT.flag = std({ map: TX.flag, roughness: .8, side: THREE.DoubleSide });
  MAT.leaf = std({ map: TX.leaf, alphaTest: .42, side: THREE.DoubleSide, roughness: .85 });
  MAT.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: TX.leaf, alphaTest: .42, side: THREE.DoubleSide });
  MAT.trunk = std({ color: 0x5a4636, roughness: .95 });
  MAT.pool = new THREE.MeshBasicMaterial({ map: TX.pool, color: 0xffcf8a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false });
  for (const k of ['road', 'roadClean', 'dirt', 'pave', 'ground', 'grass']) MAT[k].map.anisotropy = ANISO;
}

