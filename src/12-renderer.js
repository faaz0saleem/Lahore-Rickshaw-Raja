/* ================= renderer ================= */
// The look, built into three.js's own shader chunks so it holds at every quality level (Fast has no post-processing):
// a colour grade inside the filmic tone curve, and aerial perspective in the fog of every lit material.
{
  const C = THREE.ShaderChunk;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 RRTAndODTFit(', `vec3 lrrGradePre( vec3 c ) { // scene-referred: richer colour, cool shade, warm light
	float l = dot( c, vec3( .2126, .7152, .0722 ) );
	c = max( mix( vec3( l ), c, 1.16 ), 0.0 );
	float t = l / ( l + .3 ); c *= mix( mix( vec3( .93, .98, 1.08 ), vec3( 1.05, 1.0, .94 ), smoothstep( .08, .6, t ) ), vec3( 1.0 ), smoothstep( .75, .95, t ) );
	return c;
}
vec3 lrrGradePost( vec3 c ) { // display-referred: a gentle S-curve in perceptual space for punch without crushing
	vec3 p = pow( max( c, 0.0 ), vec3( 1.0 / 2.2 ) );
	p = mix( p, p * p * ( 3.0 - 2.0 * p ), .24 );
	return pow( p, vec3( 2.2 ) );
}
vec3 RRTAndODTFit(`).replace('color *= toneMappingExposure / 0.6;\n\tcolor = ACESInputMat * color;', 'color *= toneMappingExposure / 0.6;\n\tcolor = lrrGradePre( color );\n\tcolor = ACESInputMat * color;')
    .replace('color = ACESOutputMat * color;\n\treturn saturate( color );', 'color = ACESOutputMat * color;\n\treturn saturate( lrrGradePost( saturate( color ) ) );');
  // haze that thins with height (scale height 85 m) and glows warm towards the sun, as in a real city afternoon
  C.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	vec3 fogC = fogColor;
	#if ( defined( STANDARD ) || defined( PHONG ) || defined( LAMBERT ) || defined( TOON ) ) && defined( FOG_EXP2 )
	{
		vec3 fv = normalize( - vViewPosition );
		float h0 = max( cameraPosition.y, 0.0 ), h1 = max( cameraPosition.y + ( - vViewPosition * mat3( viewMatrix ) ).y, 0.0 ), dh = h1 - h0;
		float hf = abs( dh ) > 0.5 ? 85.0 * ( exp( - h0 / 85.0 ) - exp( - h1 / 85.0 ) ) / dh : exp( - h0 / 85.0 );
		fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * ( 0.25 + 0.95 * hf ) );
		#if NUM_DIR_LIGHTS > 0
			vec3 sc = directionalLights[ 0 ].color; float sm = max( max( sc.r, sc.g ), max( sc.b, 1e-3 ) );
			float sl = max( dot( fv, directionalLights[ 0 ].direction ), 0.0 );
			fogC = mix( fogC, sc / sm * dot( fogColor, vec3( .3, .55, .15 ) ) * 1.35, ( pow( sl, 5.0 ) * 0.55 + pow( sl, 40.0 ) * 0.35 ) * clamp( sm / 2.5, 0.0, 1.0 ) );
		#endif
	}
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogC, fogFactor );
#endif`;
  if (!C.tonemapping_pars_fragment.includes('lrrGradePost( saturate')) console.warn('grade patch did not apply');
}
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const ANISO = Math.min(16, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd4936a, 0.0014);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 2300);
camera.position.set(-1700, 260, -3900);

