/* ================= post-processing & quality ================= */
let composer = null, bloomPass = null;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: .3 }, uSat: { value: 1.1 }, uSharp: { value: .22 }, uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uSharp, uTime; uniform vec2 uTexel; varying vec2 vUv;
  void main(){ vec4 c=texture2D(tDiffuse,vUv); vec2 dd=vUv-.5, ca=dd*uTexel*7.*dot(dd,dd); c.r=texture2D(tDiffuse,vUv+ca).r; c.b=texture2D(tDiffuse,vUv-ca).b;
    vec3 n=texture2D(tDiffuse,vUv+vec2(uTexel.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(uTexel.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,uTexel.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,uTexel.y)).rgb;
    c.rgb=max(c.rgb+(c.rgb*4.0-n)*uSharp*0.25,0.0);
    float l=dot(c.rgb,vec3(.2126,.7152,.0722)); c.rgb=max(mix(vec3(l),c.rgb,uSat),0.0);
    float tl=l/(l+0.6); c.rgb*=mix(vec3(.93,.99,1.07),vec3(1.06,1.0,.92),smoothstep(.15,.75,tl));
    c.rgb=pow(max(c.rgb,0.0),vec3(1.06))*1.05;
    vec2 d=vUv-.5; c.rgb*=1.0-uVig*dot(d,d)*2.4;
    float g=fract(sin(dot(vUv*vec2(1733.,977.)+fract(uTime*7.13)*91.,vec2(12.9898,78.233)))*43758.5453); c.rgb+=(g-.5)*.018*(1.-dot(c.rgb,vec3(.33))*.5); gl_FragColor=c; }`
};
let gradePass = null, gtaoPass = null, bokehPass = null;
function setupQuality() {
  const high = HIGH();
  renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1.25));
  const size = high ? 4096 : 2048, ext = high ? 170 : 110;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix();
  if (high && !composer) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    gtaoPass = new GTAOPass(scene, camera, 256, 256, undefined, { radius: 2.4, distanceExponent: 1.2, thickness: 6, scale: 1.25, samples: 12 }, { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    const ss = gtaoPass.setSize.bind(gtaoPass); gtaoPass.setSize = (w, h) => ss(Math.max(1, w >> 1), Math.max(1, h >> 1));
    gtaoPass.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false; }); };
    gtaoPass.blendIntensity = .9; composer.addPass(gtaoPass);
    bokehPass = new BokehPass(scene, camera, { focus: 6, aperture: .0035, maxblur: .007 }); bokehPass.enabled = false; composer.addPass(bokehPass);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), .45, .5, .95); composer.addPass(bloomPass);
    gradePass = new ShaderPass(GradeShader); composer.addPass(gradePass); composer.addPass(new OutputPass());
  }
  if (gtaoPass) gtaoPass.enabled = ULTRA();
  resize(); applyEnv(curEnv);
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); gradePass.uniforms.uTexel.value.set(1 / (w * renderer.getPixelRatio()), 1 / (h * renderer.getPixelRatio())); }
}
addEventListener('resize', resize);

