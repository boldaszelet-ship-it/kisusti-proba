// Kisüsti — valódi PBR-anyagok (ambientCG, CC0; game/textures/pbr, letöltő: game/textures/letolt.py).
//
//   import { pbr, anyagokKesz } from '../grafika/anyagok.js';
//   const m = pbr('PaintedPlaster015', { meret: 2.0, szin: 0xf2eee6 });   // meret: egy csempe hány méter
//   await anyagokKesz();      // minden textúra betöltve (a képkészítő ezt várja meg)
//
// A geometria UV-je méterben van (vilag/geo.js), a textúra ismétlése 1 / meret. Egy anyagazonosító képei egyszer
// töltődnek be (a klónok a forrást megosztják: egy GPU-feltöltés). Az _arm textúra: R = AO, G = érdesség, B = fémesség.
// Minőség: 'alacsony' presetnél a normál- és az ARM-térkép elmarad (setMinoseg → anyagMinoseg).
import * as THREE from 'three';
import { KepToltes } from './kep.js';
const UJKEP = !new URLSearchParams(location.search).has('regikep');   // ?regikep: a régi <img>-út (A/B-méréshez)

const BASE = new URL('../../textures/pbr/', import.meta.url).href;
// M3a (2026-12-13): a Poly Haven 2K-s anyagai (textures/max/, tools/asset_textura.py) ugyanezen a felületen: pbr('excavated_soil_wall')
const BASE_MAX = new URL('../../textures/max/', import.meta.url).href;
const MAXID = new Set(['excavated_soil_wall', 'brown_mud_03']);
const loader = UJKEP ? new KepToltes() : new THREE.TextureLoader();   // háttérszálas dekódolás (kep.js)
const forras = new Map();      // id|tipus → Texture (az első példány)
const varakozik = [];
const anyagok = [];            // minden kiadott anyag (minőségváltáshoz)
let ANISO = 8;

function tolt(id, tipus) {
  const k = id + '|' + tipus;
  if (forras.has(k)) return forras.get(k);
  const ext = (tipus === 'c' && (id === 'RoofingTiles012A' || id === 'lomb_atlasz')) ? 'png' : 'webp';
  const url = (MAXID.has(id) ? BASE_MAX : BASE) + (id === 'lomb_atlasz' ? 'lomb_atlasz' : id + '_' + tipus) + '.' + ext;
  let kesz; varakozik.push(new Promise(r => { kesz = r; }));
  const t = loader.load(url, () => kesz(), undefined, () => { console.error('anyag nem töltődött: ' + url); kesz(); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO;
  if (tipus === 'c') t.colorSpace = THREE.SRGBColorSpace;
  forras.set(k, t);
  return t;
}
const klonok = new Map();     // id|tipus → a forrás klónjai (a 2K-cserénél mind újratöltendő)
function peldany(id, tipus, rep, forg = 0) {
  const t0 = tolt(id, tipus);
  if (rep === 1 && !forg) return t0;
  const t = t0.clone(); t.repeat.set(rep, rep); t.rotation = forg; t.needsUpdate = true;   // a forrás (kép) közös
  const k = id + '|' + tipus; (klonok.get(k) || klonok.set(k, []).get(k)).push(t);
  return t;
}

// ================================================================ 2K-s textúrák a Magas presetre (M3a, 2026-12-13)
// A közelről látott nagy felületek (vakolat, deszka, festett fa, cserép, tégla) színe és normálja 2048²-ben
// (textures/pbr2k/, tools/asset_textura.py), a rozsda és a kavics 1K-ban (a régi 512 helyett); az ARM marad.
// Csere a közös forráskép (Source) kicserélésével: egy kép, az összes klón egyszerre töltődik újra. Elsőre az 1K látszik,
// a 2K a háttérben dekódolódik (kep.js) és utána vált; Magasról lelépve visszaáll az 1K (a GPU-n mindig csak egy méret él).
// GPU-többlet: ~208 MB (8 anyag × szín + normál, mipmappel; tools/asset_textura.py számolja).
const NAGY = new Set(['PaintedPlaster015', 'PaintedPlaster010', 'Planks012', 'PaintedWood009C', 'RoofingTiles006', 'Bricks076A', 'Rust009', 'Gravel023']);
const BASE2K = new URL('../../textures/pbr2k/', import.meta.url).href;
const KETK = !new URLSearchParams(location.search).has('nincs2k');   // ?nincs2k: A/B-méréshez
const nagyKep = new Map();    // id|tipus → { kicsi, nagy, tolt }
let nagyBe = false;
function kepCsere(k, img) {
  const t0 = forras.get(k); if (!t0 || !img || t0.source.data === img) return;
  t0.source.data = img;
  for (const t of [t0, ...(klonok.get(k) || [])]) t.needsUpdate = true;
}
function nagyit(be) {
  nagyBe = be && KETK;
  for (const [k, t] of forras) {
    const [id, tip] = k.split('|');
    if (!NAGY.has(id) || tip === 'arm' || !t.image) continue;
    const e = nagyKep.get(k) || nagyKep.set(k, {}).get(k);
    e.kicsi ??= t.image;
    if (!nagyBe) { kepCsere(k, e.kicsi); continue; }
    if (e.nagy) { kepCsere(k, e.nagy); continue; }
    if (e.tolt) continue;
    e.tolt = true;
    const tt = loader.load(BASE2K + id + '_' + tip + '.webp', () => { e.nagy = tt.image; if (nagyBe) kepCsere(k, e.nagy); }, undefined,
      () => { console.error('2K-textúra nem töltődött: ' + id + '_' + tip); });
    if (tip === 'c') tt.colorSpace = THREE.SRGBColorSpace;   // a dekódolás színtér-kezelése a forráséval egyezzen (kep.js)
  }
}
/** Méréshez: hány forrás fut 2K-ban, és a becsült GPU-memória (RGBA8 + mipmap) MB-ban. */
export function textInfo() {
  let n2k = 0, mb = 0;
  for (const [k, t] of forras) { const im = t.image; if (!im?.width) continue; mb += im.width * im.height * 4 * 4 / 3 / 2 ** 20; if (nagyKep.get(k)?.nagy && im === nagyKep.get(k).nagy) n2k++; }
  return { forras: forras.size, n2k, mb: Math.round(mb) };
}

/**
 * PBR-anyag. o: {meret (m / csempe, alap 1), szin (szorzó), erdes (érdesség-szorzó), normal (erősség), femes,
 * vc (csúcsszín: kosz/AO a geometriából), side, alphaTest, nev}
 */
export function pbr(id, o = {}) {
  const rep = 1 / (o.meret ?? 1), f = o.forg || 0;
  const arm = peldany(id, 'arm', rep, f);
  const m = new THREE.MeshStandardMaterial({
    name: o.nev || id, color: new THREE.Color(o.szin ?? 0xffffff),
    map: peldany(id, 'c', rep, f), normalMap: peldany(id, 'n', rep, f),
    aoMap: arm, roughnessMap: arm, metalnessMap: arm,
    roughness: o.erdes ?? 1, metalness: o.femes ?? 1, aoMapIntensity: o.ao ?? 0.8,
    vertexColors: !!o.vc, side: o.side ?? THREE.FrontSide,
  });
  m.normalScale.setScalar(o.normal ?? 1);
  m.userData.pbr = { id, normal: m.normalMap, arm: m.aoMap };
  armEgyszer(m);
  anyagok.push(m);
  return m;
}

// v5c: az ARM-térkép (R = AO, G = érdesség, B = fémesség) EGY mintavétellel. A three a három térképet külön mintázza
// (három 8× anizotróp olvasás ugyanabból a textúrából, ugyanazzal a transzformmal); itt az érdesség-minta adja mindhármat.
const ARM_ROUGH = 'float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\n\tvec4 armTexel = texture2D( roughnessMap, vRoughnessMapUv );\n\troughnessFactor *= armTexel.g;\n#endif';
const ARM_METAL = 'float metalnessFactor = metalness;\n#if defined( USE_METALNESSMAP ) && defined( USE_ROUGHNESSMAP )\n\tmetalnessFactor *= armTexel.b;\n#elif defined( USE_METALNESSMAP )\n\tmetalnessFactor *= texture2D( metalnessMap, vMetalnessMapUv ).b;\n#endif';
function armEgyszer(m) {
  const elozo = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    elozo?.call(m, sh, r);
    const ao = THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', '_ARM_AO_');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', ARM_ROUGH)
      .replace('#include <metalnessmap_fragment>', ARM_METAL)
      .replace('#include <aomap_fragment>', ao.replace('_ARM_AO_', '\n#if defined( USE_ROUGHNESSMAP )\narmTexel.r\n#else\ntexture2D( aoMap, vAoMapUv ).r\n#endif\n'));
  };
  const kulcs = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => kulcs() + '|arm1';
}

const KOSZ_GLSL = `
float kHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float kZaj(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(kHash(i), kHash(i + vec2(1, 0)), f.x), mix(kHash(i + vec2(0, 1)), kHash(i + vec2(1, 1)), f.x), f.y); }
float kFbm(vec2 p) { return kZaj(p) * 0.55 + kZaj(p * 2.3 + 7.1) * 0.3 + kZaj(p * 5.1 - 3.7) * 0.15; }`;
/**
 * Kopás és kosz a világ-y szerint (shaderben, csúcsszín nélkül): fröccsenő sár a fal tövén (alapY fölött `fel` m-ig),
 * esőcsorgás az eresz alatt (`eresz` y alatt, függőleges csíkok), foltos fakulás. o: {alapY, fel, eresz, ero, szin}
 */
export function koszos(m, o = {}) {
  const u = { kAlap: { value: o.alapY ?? 0 }, kFel: { value: o.fel ?? 0.7 }, kEresz: { value: o.eresz ?? -1e3 }, kEro: { value: o.ero ?? 1 },
    kSzin: { value: new THREE.Color(o.szin ?? 0x4a3c2c) } };
  m.userData.kosz = u;
  const elozo = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    elozo?.call(m, sh, r);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKoszW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvKoszW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vKoszW; uniform float kAlap, kFel, kEresz, kEro; uniform vec3 kSzin;${KOSZ_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 w = vKoszW; float h = w.y - kAlap;
    float n = kFbm(vec2(w.x + w.z, w.y) * 3.0);
    float sar = (1.0 - smoothstep(0.0, kFel * (0.6 + 0.8 * n), h)) * 0.75;
    float cs = kZaj(vec2((w.x - w.z) * 5.0, w.y * 0.35)) ;
    float csorg = smoothstep(0.5, 0.85, cs) * smoothstep(kEresz - 1.6 - n, kEresz, w.y) * 0.35;
    float folt = smoothstep(0.55, 0.9, kFbm(w.xz * 0.6 + w.y * 0.8)) * 0.18;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * kSzin * 1.6, clamp((sar + csorg + folt) * kEro, 0.0, 0.9));
    // 2026-11-28: nagy léptékű tónus (napfakulás, javított foltok): a sima, térkép nélküli vakolat se legyen egy színű sík
    float ton = kFbm(vec2(w.x * 0.9 + w.z * 0.7, w.y * 1.3 + (w.x - w.z) * 0.2) * 0.45);
    diffuseColor.rgb *= 0.9 + 0.17 * ton;
  }`);
  };
  const kulcs = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => kulcs() + '|kosz';
  return m;
}

/** A lomb-kártyák anyaga: alfa-vágott levélatlasz, kétoldalas, a hátoldal is megvilágított (áttűnő levél). */
export function lombAnyag(o = {}) {
  const map = tolt('lomb_atlasz', 'c');
  const m = new THREE.MeshStandardMaterial({ name: 'lomb', map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, color: new THREE.Color(o.szin ?? 0xffffff), vertexColors: !!o.vc });
  // 2026-11-23 (átvilágítás: „a fák fekete foltok ellenfényben”): a levél áttetsző — a nap felé nézve átszűrődik a fény
  // (sárgászöld hátsó fény), a napnak háttal álló oldal pedig szórt fényt kap (wrap), így a korona nem fekete sziluett
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  {
    vec3 lbL = directionalLights[ 0 ].direction;
    float lbAt = pow( saturate( dot( -geometryViewDir, lbL ) ), 3.0 );
    float lbWrap = saturate( -dot( normal, lbL ) * 0.6 + 0.4 );
    reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * RECIPROCAL_PI * ( lbAt * 1.1 + lbWrap * 0.5 ) * vec3( 1.0, 1.06, 0.72 );
  }
#endif`);
  };
  m.customProgramCacheKey = () => 'lomb-atteto1';
  anyagok.push(m);
  return m;
}

/** Minden PBR-textúra betöltve (a képek dekódolva). */
export function anyagokKesz() { return Promise.all(varakozik); }

/** Minőség: alacsonyon a normál- és ARM-térkép nélkül (kevesebb mintavétel és memória), anizotrópia 2. */
export function anyagMinoseg(q) {
  const lo = q === 'alacsony';
  ANISO = lo ? 2 : 8;
  for (const m of anyagok) {
    const P = m.userData.pbr; if (!P) continue;
    const kell = !lo;
    if (!!m.normalMap === kell) continue;
    m.normalMap = kell ? P.normal : null; m.aoMap = m.roughnessMap = m.metalnessMap = kell ? P.arm : null;
    if (!kell) { m.userData.r0 ??= m.roughness; m.userData.m0 ??= m.metalness; m.roughness = m.userData.alapErdes ?? 0.85; m.metalness = m.userData.alapFem ?? 0; }
    else { m.roughness = m.userData.r0 ?? m.roughness; m.metalness = m.userData.m0 ?? m.metalness; }
    m.needsUpdate = true;
  }
  for (const t of forras.values()) t.anisotropy = ANISO;
  // a 2K-csere csak a betöltött 1K után (a kicsi kép kell a visszaálláshoz); ha még tölt, a betöltés végén indul
  Promise.all(varakozik).then(() => nagyit(q === 'magas'));
}

// ================================================================ nedvesség (grafika/idojaras.js hajtja)
// Esőben minden MeshStandard-felület sötétebb és fényesebb lesz (a pórusos anyag beissza a vizet, a felszíne tükröz);
// a felfelé néző, a talaj magasságában fekvő felületeken tócsák gyűlnek (világ-xz zajból), esőben gyűrűző fodrokkal.
// A tócsa az eget tükrözi (fresnel), mert a jelenetnek nincs környezeti térképe.
// NEDV_U.hkNedv: x = nedvesség (0–1), y = tócsa (0–1), z = eső erőssége (fodrok), w = idő (mp)
// NEDV_U.hkNedv2: x = a kamera alatti talaj világ-y-ja (tócsa csak ±1 m-en belül: asztal igen, fej és autótető nem)
// NEDV_U.hkEg: a tükröződő ég színe (lineáris). Mindhárom megosztott tárgy (lásd KOD_U a hangulat.js-ben).
export const NEDV_U = {
  hkNedv: { value: { x: 0, y: 0, z: 0, w: 0 } },
  hkNedv2: { value: { x: 0, y: 0, z: 0, w: 0 } },
  hkEg: { value: { r: 0.6, g: 0.65, b: 0.7 } },
};
{
  const C = THREE.ShaderChunk;
  if (!C.__kisustiNedv) {
    C.__kisustiNedv = true;
    C.lights_physical_pars_fragment = `uniform vec4 hkNedv; uniform vec4 hkNedv2; uniform vec3 hkEg;
float hkH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float hkVn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hkH( i ), hkH( i + vec2( 1, 0 ) ), f.x ), mix( hkH( i + vec2( 0, 1 ) ), hkH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
` + C.lights_physical_pars_fragment;
    C.lights_physical_fragment = `float hkWet = 0.0, hkPud = 0.0;
if ( hkNedv.x > 0.001 ) {
  mat3 hkVt = transpose( mat3( viewMatrix ) );
  vec3 hkW = hkVt * ( - vViewPosition - viewMatrix[3].xyz );
  float hkUp = saturate( ( hkVt * nonPerturbedNormal ).y );
  hkWet = hkNedv.x * ( 0.45 + 0.55 * hkUp );
  float hkN = hkVn( hkW.xz * 0.21 ) * 0.62 + hkVn( hkW.xz * 0.83 + 7.3 ) * 0.38;
  float hkThr = 0.80 - 0.20 * hkNedv.y;
  hkPud = smoothstep( hkThr, hkThr + 0.05, hkN ) * smoothstep( 0.93, 0.985, hkUp ) * step( 0.001, hkNedv.y )
        * ( 1.0 - smoothstep( 0.7, 1.1, abs( hkW.y - hkNedv2.x ) ) );
  diffuseColor.rgb *= mix( 1.0, 0.58, hkWet ) * mix( 1.0, 0.55, hkPud );
  roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.35 + 0.07, hkWet );
  roughnessFactor = mix( roughnessFactor, 0.04, hkPud );
  // fodrok: rácscellánként egy-egy táguló gyűrű, a fázis cellánként véletlen
  vec3 hkUpV = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
  vec3 hkNt = mix( normal, hkUpV, hkPud );
  if ( hkNedv.z > 0.01 && hkPud > 0.01 ) {
    vec2 hkG = vec2( 0.0 );
    for ( int k = 0; k < 2; k ++ ) {
      vec2 p = hkW.xz * ( 1.7 + float( k ) * 0.9 ) + float( k ) * 3.1, c = floor( p ), f = fract( p ) - 0.5;
      float h = hkH( c ), t = fract( hkNedv.w * ( 0.9 + 0.4 * h ) + h * 7.0 );
      vec2 o = f - ( vec2( hkH( c + 1.3 ), hkH( c + 7.1 ) ) - 0.5 ) * 0.5;
      float d = length( o ), r = t * 0.45;
      float ring = sin( ( d - r ) * 55.0 ) * smoothstep( 0.06, 0.0, abs( d - r ) ) * ( 1.0 - t ) * step( h, hkNedv.z );
      hkG += normalize( o + 1e-4 ) * ring;
    }
    vec3 hkX = ( viewMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz, hkZ = ( viewMatrix * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz;
    hkNt = normalize( hkNt + ( hkX * hkG.x + hkZ * hkG.y ) * 0.35 * hkPud );
  }
  normal = normalize( hkNt );
}
` + C.lights_physical_fragment;
    C.lights_fragment_end = C.lights_fragment_end + `
#if defined( STANDARD )
  if ( hkWet + hkPud > 0.001 ) {
    float hkF = pow( 1.0 - saturate( dot( normal, geometryViewDir ) ), 5.0 );
    reflectedLight.indirectSpecular += hkEg * ( hkPud * ( 0.05 + 0.55 * hkF ) + hkWet * hkF * 0.12 );
  }
#endif`;
    for (const k of ['standard', 'physical']) if (THREE.ShaderLib[k]) Object.assign(THREE.ShaderLib[k].uniforms, NEDV_U);
  }
}

// ================================================================ peremfény és enyhe kontúr (G, 2026-12-10)
// A szereplők és a járművek (define PEREM) a sziluettjükön kapnak egy stilizált, a napszak színéhez igazodó peremfényt
// (a háttérből kiválnak), és a legszélső sávban enyhén sötétednek (kontúr). PEREM_U.hkPerem: rgb = a peremfény színe ×
// erő (a Grafika állítja: ég + nap, preset szerint; alacsonyon 0), w = a kontúr ereje (0–1). Megosztott (sima objektum).
export const PEREM_U = { hkPerem: { value: { x: 0, y: 0, z: 0, w: 0 } } };
{
  const C = THREE.ShaderChunk;
  if (!C.__kisustiPerem) {
    C.__kisustiPerem = true;
    C.lights_physical_pars_fragment = '#ifdef PEREM\nuniform vec4 hkPerem;\n#endif\n' + C.lights_physical_pars_fragment;
    C.lights_fragment_end = C.lights_fragment_end + `
#if defined( STANDARD ) && defined( PEREM )
  {
    float pF = 1.0 - saturate( dot( nonPerturbedNormal, geometryViewDir ) );
    float pK = 1.0 - hkPerem.w * smoothstep( 0.80, 0.97, pF ) * 0.75;
    reflectedLight.directDiffuse *= pK; reflectedLight.indirectDiffuse *= pK; reflectedLight.directSpecular *= pK;
    reflectedLight.indirectDiffuse += hkPerem.rgb * ( 0.35 + diffuseColor.rgb ) * smoothstep( 0.45, 0.85, pF ) * ( 1.0 - smoothstep( 0.9, 1.0, pF ) * hkPerem.w );
  }
#endif`;
    for (const k of ['standard', 'physical']) if (THREE.ShaderLib[k]) Object.assign(THREE.ShaderLib[k].uniforms, PEREM_U);
  }
}
/** Peremfény bekapcsolása egy objektum MeshStandard-anyagain (egyszer anyagonként; az átlátszó üveg és a világító lámpa kimarad). */
export function peremBe(obj) {
  let n = 0;
  obj.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m?.isMeshStandardMaterial || m.defines?.PEREM !== undefined || (m.transparent && m.opacity < 0.9)) continue;
      m.defines = { ...(m.defines || {}), PEREM: '' }; m.needsUpdate = true; n++;
    }
  });
  return n;
}
