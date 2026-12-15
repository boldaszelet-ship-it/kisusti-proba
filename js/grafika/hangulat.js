// Kisüsti v6 — hangulat-preset: a nappali fény „karaktere” egy helyen (TERV-v6, 1. pont).
// Mit állít: a nap pályájának magasságát (alacsony nap = hosszú árnyék egész nap), a párát (köd közel/távol + színe),
// és a nappali színkorrekció szorzóit (telítettség, fehéregyensúly, kontraszt, napfény-szórás).
// Éjjel és alkonyatkor a szorzók a nappali súllyal (nap 0–1) halványulnak, így az este (az intró) nem változik.
// Választás: ?hangulat=<kulcs> (összehasonlító képekhez), különben az ALAP.

/** napY: a napirány y-szorzója (1 = a régi, délben ~67°); napZ: oldalirányú dőlés (nagyobb = laposabb nap).
 *  kodKozel/kodTavol: nappali köd (m); kodSzin: a horizontszín felé kevert párás szín és aránya.
 *  tel, wb, kontraszt, szoras: a napszakSzin() nappali értékeinek szorzói. ho: a hemi (égfény) szorzója, napI: a napfényé.
 *  egTop/egHor: az ég zenitje és horizontja nappal ebbe a színbe hajlik (szín, arány); fedes: felhőzet-többlet (0–0,4). */
const R = { napY: 1, napZ: 0.42, kodKozel: 90, kodTavol: 720, kodSzin: [0xc7dbec, 0], tel: 1, wb: [1, 1, 1], kontraszt: 1, szoras: 1, ho: 1, napI: 1, egTop: [0x4f86c8, 0], egHor: [0xc7dbec, 0], fedes: 0 };
export const HANGULATOK = {
  regi: { ...R, nev: 'Mostani (v5)' },
  // 2026-11-28 (látvány-átdolgozás): a tejfehér, szépiás nappal helyett tisztább levegő, kékebb ég, erősebb szín —
  // a pára krémszíne és a fehéregyensúly sárgítása visszafogva, a szórás felezve, az árnyék (ho) világosabb, kékes
  osz: { ...R, nev: 'Kora ősz, aranyló délután', napY: 0.32, napZ: 0.62, kodKozel: 30, kodTavol: 460, kodSzin: [0xe9cf9c, 0.22], tel: 1.0, wb: [1.05, 1.00, 0.92],
    kontraszt: 1.05, szoras: 1.2, ho: 1.12, napI: 1.4, egTop: [0x3f78cc, 0.3], egHor: [0xf0d6a8, 0.16], fedes: 0 },
  para: { ...R, nev: 'Párás nyárvég', napY: 0.75, napZ: 0.55, kodKozel: 6, kodTavol: 290, kodSzin: [0xf3ecdb, 0.88], tel: 0.78, wb: [1.04, 1.01, 0.95],
    kontraszt: 0.92, szoras: 3.5, ho: 1.08, napI: 0.9, egTop: [0xa3bccf, 0.55], egHor: [0xf5efe2, 0.85], fedes: 0 },
  borongos: { ...R, nev: 'Késő ősz, borongós', napY: 0.32, napZ: 0.70, kodKozel: 8, kodTavol: 250, kodSzin: [0xa7aeb0, 0.88], tel: 0.62, wb: [0.97, 1.00, 1.04],
    kontraszt: 1.03, szoras: 0.6, ho: 1.25, napI: 0.42, egTop: [0x7c8690, 0.85], egHor: [0xb3b9bc, 0.88], fedes: 0.32 },
};
export const ALAP = 'osz';

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hangulat') : null;
export const HANGULAT = HANGULATOK[q] || HANGULATOK[ALAP];

// ================================================================ időjárás-köd (grafika/idojaras.js hajtja)
// Magasság szerinti talajköd a beépített anyagok ködjére rétegezve: a chunks.js légköri ködje (vFogH = a pont világ-y-ja)
// fölé egy exponenciálisan ritkuló réteg kerül, amelynek alja a kamera alatti talaj. A sugár menti sűrűség zárt
// alakban integrálva (∫ e^{-k·y} a kamerától a pontig), így a völgy alja sűrű, a dombtető kibukkan.
// KOD_U.hkKod: x = sűrűség (1/m), y = a réteg alja (világ-y), z = ritkulás (1/m), w = legnagyobb fedés (0–1).
// Megosztott tárgy (nem THREE.Vector4): a cloneUniforms hivatkozásként viszi át, így minden program ugyanazt olvassa.
import * as THREE_K from 'three';
import './chunks.js';
export const KOD_U = { hkKod: { value: { x: 0, y: 0, z: 0.1, w: 0 } } };
{
  const C = THREE_K.ShaderChunk;
  if (!C.__kisustiKod) {
    C.__kisustiKod = true;
    if (!/vFogH/.test(C.fog_pars_vertex)) {   // a chunks.js nélkül is működjön
      C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogH;');
      C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvFogH = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[3].xyz ) ).y;');
      C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogH;');
    }
    C.fog_pars_fragment = C.fog_pars_fragment.replace('uniform vec3 fogColor;', 'uniform vec3 fogColor;\n\tuniform vec4 hkKod;');
    C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `#ifndef FOG_EXP2
	if ( hkKod.x > 0.0 ) {
		float hkA = exp( - hkKod.z * clamp( cameraPosition.y - hkKod.y, -30.0, 200.0 ) );
		float hkD = hkKod.z * ( vFogH - cameraPosition.y );
		float hkI = abs( hkD ) > 1e-3 ? hkA * ( 1.0 - exp( - hkD ) ) / hkD : hkA;
		float hkF = ( 1.0 - exp( - hkKod.x * vFogDepth * hkI ) ) * hkKod.w;
		fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - clamp( hkF, 0.0, 1.0 ) );
	}
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );`);
    for (const k in THREE_K.ShaderLib) if (THREE_K.ShaderLib[k].uniforms) THREE_K.ShaderLib[k].uniforms.hkKod = KOD_U.hkKod;
  }
}
