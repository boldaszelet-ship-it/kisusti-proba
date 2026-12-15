// Kisüsti — globális shader-foltok a three.js beépített anyagaira (minden minőségszinten, mert olcsók):
//  1. magasság szerinti légköri köd: a völgy és a folyópart párásabb, a dombtető és a torony tisztább;
//     2026-11-24 óta ködfal nélkül (légköri perspektíva, lásd grafika/latotav.js); a világ szélét az erdőgyűrű takarja.
//  2. halvány perem-fény (fresnel): az oldalra néző felületek a félgömbfény égszínét kapják a szélükön —
//     a low-poly tömegek így elválnak egymástól és az égtől; a felfelé néző felület (talaj, tető) nem kapja.
// A foltot az első rajzolás (a shaderek fordítása) előtt kell betölteni; ha később, a Grafika újrafordíttat.
import * as THREE from 'three';
import { LT } from './latotav.js';

// a régi köd (2026-11-24 előtt; ?latotav=regi): lineáris + magassági pára, fogFar körül zárt ködfal
const REGI_FOG = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogLin = smoothstep( fogNear, fogFar, vFogDepth );
		// magassági tényező: 2 m felett e-alapú csökkenés (35 m-en ~0,3); a völgy aljának párája közelebb kezdődik
		float fogHk = exp( - max( vFogH - 2.0, 0.0 ) * 0.035 );
		float fogFactor = fogLin * mix( 0.6, 1.0, fogHk ) + ( 1.0 - exp( - vFogDepth * 0.0022 ) ) * fogHk * 0.15;
		fogFactor = max( clamp( fogFactor, 0.0, 1.0 ), smoothstep( fogFar * 0.82, fogFar * 1.12, vFogDepth ) );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

const C = THREE.ShaderChunk;
if (!C.__kisusti) {
  C.__kisusti = true;
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying float vFogH;\n#endif';
  // világ-y a nézeti térből: viewMatrix = [R|t] ortonormált, ezért világ = Rᵀ(v − t). Csúcsonként egy mat3-szorzás.
  C.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogH = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[3].xyz ) ).y;\n#endif';
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogH;');
  // 2026-11-24 (grafika/latotav.js): alapból légköri perspektíva ködfal nélkül — exponenciális pára fogNear-től,
  // e-hossz (fogFar − fogNear) / 3; a magasabb pont (torony, fakorona) kicsit tisztább. ?latotav=regi: a régi ködfal.
  C.fog_fragment = LT.regi ? REGI_FOG : `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogHk = exp( - max( vFogH - 2.0, 0.0 ) * 0.035 );
		float fogFactor = ( 1.0 - exp( - max( vFogDepth - fogNear, 0.0 ) * 3.0 / ( fogFar - fogNear ) ) ) * mix( 0.8, 1.0, fogHk );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#ifndef FOG_EXP2
		// 2026-11-28 (táj: ködös horizont): a távoli pára hűvösebb — fél km-en túl a ködszín a kékesszürke felé hajlik
		// (szorzó, így este és éjjel a sötét ködszínt nem világosítja), a közeli meleg pára marad
		gl_FragColor.rgb *= mix( vec3( 1.0 ), vec3( 0.78, 0.9, 1.12 ), smoothstep( 380.0, 1300.0, vFogDepth ) * fogFactor );
	#endif
#endif`;
  C.opaque_fragment = `#if ( defined( LAMBERT ) || defined( STANDARD ) || defined( PHONG ) ) && NUM_HEMI_LIGHTS > 0
	{
		vec3 rimUp = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
		float rimF = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
		rimF = rimF * rimF * rimF * ( 1.0 - saturate( dot( normal, rimUp ) ) );
		outgoingLight += diffuseColor.rgb * hemisphereLights[ 0 ].skyColor * rimF * 0.32;
	}
#endif
` + C.opaque_fragment;
}

/** A foltok verziója (customProgramCacheKey-hez, ha kell). */
export const CHUNK_VERZIO = 'kisusti-1';
