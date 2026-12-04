/* ================= districts: what kind of place is this? ================= */
// A painted map of the whole city from the real zone outlines: red = posh (DHA, Gulberg, Model Town, Cantt...),
// green = old and dense, blue = the Walled City; a second map marks the cantonment. Everything that should differ
// from one part of Lahore to another reads it: the ground (lawns and verges vs dust), house paint, roads (kerbs,
// footpaths, drains, markings), street dressing, and how many cars and people are about.
const DIST = { W: 0, H: 0, data: null, flags: null, tex: null };
function buildDistricts() {
  const W = 640, H = Math.max(64, Math.round(W * (ZMAX - ZMIN) / (XMAX - XMIN))); DIST.W = W; DIST.H = H;
  const sx = W / (XMAX - XMIN), sz = H / (ZMAX - ZMIN);
  const poly = (x, P, col) => { x.fillStyle = col; x.beginPath(); P.forEach(([px, pz], i) => { const X = (px - XMIN) * sx, Z = (pz - ZMIN) * sz; i ? x.lineTo(X, Z) : x.moveTo(X, Z); }); x.closePath(); x.fill(); };
  const [c, x] = cnv(W, H);
  x.fillStyle = 'rgb(70,120,0)'; x.fillRect(0, 0, W, H);                 // ordinary mid-density Lahore
  for (const zn of ZONES) if (zn.z !== 0) poly(x, zn.p, 'rgb(255,30,0)');    // posh
  for (const zn of ZONES) if (zn.z === 0) poly(x, zn.p, 'rgb(25,255,0)');    // old and dense
  if (WALLED && WALLED.length > 2) poly(x, WALLED, 'rgb(0,255,255)');
  DIST.data = x.getImageData(0, 0, W, H).data;
  const [c3, x3] = cnv(W, H); x3.fillStyle = '#000'; x3.fillRect(0, 0, W, H);
  for (const a of AREAS) { const n = a.en || ''; if (/\bcantt|cantonment|askari|\bcavalry\b|sarwar road|fortress/i.test(n)) poly(x3, a.p, 'rgb(255,0,0)'); else if (/gulberg|liberty|m\.?\s?m\.? alam|main boulevard/i.test(n)) poly(x3, a.p, 'rgb(0,255,0)'); }
  DIST.flags = x3.getImageData(0, 0, W, H).data;
  const [c2, x2] = cnv(W, H); x2.filter = 'blur(2px)'; x2.drawImage(c, 0, 0);
  DIST.tex = new THREE.CanvasTexture(c2); DIST.tex.minFilter = DIST.tex.magFilter = THREE.LinearFilter; DIST.tex.generateMipmaps = false;
}
function districtAt(x, z) {
  if (!DIST.data) return { posh: 0, old: 0, walled: 0, cantt: 0, gulberg: 0 };
  const i = clamp(Math.floor((x - XMIN) / (XMAX - XMIN) * DIST.W), 0, DIST.W - 1), j = clamp(Math.floor((z - ZMIN) / (ZMAX - ZMIN) * DIST.H), 0, DIST.H - 1), k = (j * DIST.W + i) * 4, d = DIST.data, f = DIST.flags;
  return { posh: d[k] / 255, old: d[k + 1] / 255, walled: d[k + 2] / 255, cantt: f[k] / 255, gulberg: f[k + 1] / 255 };
}
// one word for a place: walled, old, mid or posh
function districtKind(x, z) { const d = districtAt(x, z); return d.walled > .5 ? 'walled' : d.old > .5 ? 'old' : d.posh > .5 ? 'posh' : 'mid'; }
// the ground: lawns, verges and green plots in the posh areas, bare dust in the old city, a mix elsewhere
function districtGround() {
  const m = MAT.ground;
  m.onBeforeCompile = sh => {
    sh.uniforms.tDist = { value: DIST.tex }; sh.uniforms.tGrass = { value: TX.grass }; sh.uniforms.uDist = { value: new THREE.Vector4(XMIN, ZMIN, 1 / (XMAX - XMIN), 1 / (ZMAX - ZMIN)) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vGW; uniform sampler2D tDist, tGrass; uniform vec4 uDist;
float gh12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh12(i), gh12(i + vec2(1., 0.)), f.x), mix(gh12(i + vec2(0., 1.)), gh12(i + vec2(1., 1.)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 rq = mat2(.8, -.6, .6, .8) * vGW; vec3 s2 = texture2D(map, rq / 71.).rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, s2, smoothstep(.25, .75, gvn(vGW * .011 + 5.)) * .55);
  float dryP = smoothstep(.5, .85, gvn(vGW * .04 + 3.) * .65 + gvn(vGW * .3 + 9.) * .35);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.9, .93, .6) + vec3(.035, .04, 0.), dryP * .5);
  diffuseColor.rgb *= .88 + .24 * gvn(vGW * .005 + 1.); }
{ vec3 dd = texture2D(tDist, (vGW - uDist.xy) * uDist.zw).rgb;
  float n = gvn(vGW * .03) * .5 + gvn(vGW * .11) * .32 + gvn(vGW * .5) * .18;
  float green = clamp(dd.r * 1.05 + .16 - dd.g * .45 - dd.b, 0., 1.);
  float g = smoothstep(.45, .62, green + (n - .5) * .8);
  vec3 gc = texture2D(tGrass, vGW / 10.).rgb * mix(vec3(.82, .95, .7), vec3(1.0, 1.04, .86), gvn(vGW * .07));
  diffuseColor.rgb = mix(diffuseColor.rgb, gc, g);
  diffuseColor.rgb *= mix(vec3(1.), vec3(1.07, 1.0, .88), clamp(dd.g + dd.b, 0., 1.) * (1. - g) * .55);
}`);
  };
  m.needsUpdate = true;
}
