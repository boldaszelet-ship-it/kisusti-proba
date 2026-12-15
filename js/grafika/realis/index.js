// Kisüsti — realisztikus látvány-preset (?latvany=realis, vagy a telefon Beállítások → Látvány: Realisztikus).
// A mostani (stilizált) látvány MELLETT él, nem a helyén: a kapcsoló nélkül egyetlen sor sem fut belőle.
// Igazodás: a v6 „A · Meleg stilizált realizmus” Kling-irányképe (captures/v6/iranyok/A1–A2): alacsony arany nap,
// valódi kopott anyagok, levegőperspektíva, őszülő lomb, visszafogott zöld.
//
// Mit csinál (mind a meglévő Grafika-példányra, futásidőben):
//   1. Utómunka: AgX-tónusleképezés az ACES helyett (természetesebb csúcsfény-lecsengés), mélységből számolt
//      levegőperspektíva (távolsággal halványuló kontraszt és telítettség, kékes-párás szín), szelektív
//      zöld-tompítás (a lime fű olajzöldbe hajlik), finom élesítés az FXAA-lépésben, erősebb vignetta és szemcse.
//   2. Fény: képalapú környezeti fény (az égbolt PMREM-térképe minden PBR-anyagra), puhább árnyékszél.
//      (2026-11-20: kivéve mérve nem gyorsított mérhetően — párosítva +0,25 ms, IQR −2,8…+3,9 —, a kép 7–10%-kal sötétebb lett: marad.)
//   3. Növényzet: sűrűbb, magasabb fűszálmező, foltos száraz-őszi színváltozatokkal (a szél a régi); a fák egy része őszül.
//   4. Talaj: 2K CC0 fotótextúrák (Poly Haven: leafy_grass, dirt_floor, grass_path_3; licenc: ASSETS.md).
// Fájlkör (TERV-v6): game/js/grafika/realis/, game/textures/realis/, tools/realis_*.py; horog: grafika/index.js (1 sor),
// a telefon Beállítások-lapján egy léptető.
import * as THREE from 'three';
import { PRESET } from '../index.js';
import { EG_U } from '../../vilag/eg.js';

const LS = 'kisusti.beallitasok';
function valasztas() {
  if (typeof location === 'undefined') return false;
  const q = new URLSearchParams(location.search).get('latvany');
  if (q) return q === 'realis';
  try { return JSON.parse(localStorage.getItem(LS) || '{}').latvany === 'realis'; } catch (e) { return false; }
}
export const REALIS = valasztas();
// mérőkapcsoló: ?rki=talaj,haze,agx,zold,elesit,ibl,fu,lomb,arnyek,feny — a felsorolt rétegek kimaradnak (tools/realis_kepek.py)
const KI = new Set(typeof location === 'undefined' ? [] : (new URLSearchParams(location.search).get('rki') || '').split(',').filter(Boolean));
const KI_MERES = KI.size > 0;

// fűszálmező: [sugár m, max szál-csomó, sűrűség-szorzó] minőségszintenként (mérve: tools/realis_kepek.py --meres)
const FU = { kozepes: { sugar: 30, max: 50000, suruseg: 0.9 }, magas: { sugar: 40, max: 90000, suruseg: 0.9 } };   // magas = a mostani (a többlet ~1 ms GPU volt, látványban alig)
// beállítás-szorzók a napszakSzin + hangulat fölé (nappal teljes, éjjel 0)
const SZIN = { tel: 0.97, kontraszt: 1.06, expo: 1.0, szoras: 1.6, wb: [1.1, 1.0, 0.82] };

// ---------------------------------------------------------------- utómunka-foltok
const AGX = `
vec3 agxDefault(vec3 v){ vec3 v2 = v * v; vec3 v4 = v2 * v2;
  return 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + 0.4298 * v2 + 0.1191 * v - 0.00232; }
vec3 agx(vec3 c){
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336,
                        0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                         -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = inM * max(c, 0.0);
  c = clamp(log2(max(c, 1e-10)), -12.47393, 4.026069); c = (c + 12.47393) / 16.5;
  c = agxDefault(c);
  // „punchy” kinézet: kicsit több telítettség és kontraszt, mint a semleges AgX
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + 1.08 * (c - l); c = pow(max(c, 0.0), vec3(1.1));
  c = outM * c;
  return clamp(pow(max(c, 0.0), vec3(2.2)), 0.0, 1.0);   // vissza lineárisba (a lánc végén srgb())
}`;

function postFolt(G) {
  const P = G.post; if (!P || P.__realis) return;
  P.__realis = true;
  Object.assign(P.u, {
    hazeCol: { value: new THREE.Vector3(0.8, 0.82, 0.86) }, hazeK: { value: 0.0016 }, hazeStart: { value: 25 },
    zoldK: { value: 0.85 }, hazeNap: { value: new THREE.Vector3() },
  });
  const m = P.mComp, mRegi = m.fragmentShader;
  m.fragmentShader = m.fragmentShader
    .replace('uniform float cameraNear, cameraFar;', 'uniform float cameraNear, cameraFar;\nuniform vec3 hazeCol, hazeNap; uniform float hazeK, hazeStart, zoldK;' + AGX)
    // levegőperspektíva: a napfény-szórás blokkja után, lineáris HDR-ben, az égen (d≈1) nem
    .replace('  #ifdef BLOOM\n    c += texture(tBloom', KI.has('haze') ? '  #ifdef BLOOM\n    c += texture(tBloom' : `  if (d < 0.99999) {
    vec4 hp = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); hp.xyz /= hp.w;
    float hd = max(length(hp.xyz) - hazeStart, 0.0);
    float fa = 1.0 - exp(-hd * hazeK);
    float hl = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, vec3(hl), fa * 0.55);                              // a távol fakóbb
    vec3 hdir = normalize((camWorld * vec4(hp.xyz, 0.0)).xyz);
    vec3 hz = hazeCol + hazeNap * pow(max(dot(hdir, sunDir), 0.0), 4.0);   // a nap felé arany pára
    c = mix(c, hz * (0.6 + 0.4 * smoothstep(0.0, 1.0, hl * 3.0)), fa * 0.7);
  }
  #ifdef BLOOM
    c += texture(tBloom`)
    .replace('c = aces(c);', KI.has('agx') ? 'c = aces(c);' : 'c = agx(c);')
    // szelektív zöld-tompítás: ahol a zöld uralkodik (fű, lomb), ott olajzöld felé, kissé melegebbre
    .replace('  vec2 q = vUv - 0.5; q.x *= 1.15;', KI.has('zold') ? '  vec2 q = vUv - 0.5; q.x *= 1.15;' : `  { float gz = smoothstep(-0.02, 0.1, c.g - max(c.r, c.b));
    float lz = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, mix(vec3(lz), c, 0.55) * vec3(1.14, 1.0, 0.72), gz * zoldK); }
  vec2 q = vUv - 0.5; q.x *= 1.15;`);
  if (!KI_MERES && (!/agx\(c\)/.test(m.fragmentShader) || !/hazeK \*|hd \* hazeK/.test(m.fragmentShader) || !/gz \* zoldK/.test(m.fragmentShader))) console.warn('[realis] a kompozit-folt nem illeszkedett');
  m.needsUpdate = true;
  P.__ab = [[m, mRegi, m.fragmentShader]];   // méréshez: [anyag, régi, realis] (tools/realis_ab.py)
  // élesítés az FXAA végén (a 4 sarokminta már megvan): a fotószerű mikrokontraszt
  const f = P.mFxaa;
  delete f.defines.ELES;   // 2026-11-28: a stilizált élesítés helyett a saját (alább)
  if (KI.has('elesit')) { P.u.vignette.value = 0.3; P.u.grain.value = 2.4 / 255; return; }
  const ff = f.fragmentShader.replace('  outC = vec4((lB < lMin || lB > lMax) ? A : B, 1.0);', `  vec3 aa = (lB < lMin || lB > lMax) ? A : B;
  vec3 bl = (rgbNW + rgbNE + rgbSW + rgbSE) * 0.25;
  aa = clamp(aa + (aa - bl) * 0.32 * (1.0 - smoothstep(0.04, 0.22, lMax - lMin)), 0.0, 1.0);   // éleken nem (ott az FXAA dolgozik)
  outC = vec4(aa, 1.0);`);
  if (ff === f.fragmentShader) console.warn('[realis] az FXAA-folt nem illeszkedett');
  P.__ab.push([f, f.fragmentShader, ff]); f.fragmentShader = ff; f.needsUpdate = true;
  P.u.vignette.value = 0.3; P.u.grain.value = 2.4 / 255;
}

// ---------------------------------------------------------------- fű
function fuFolt(G) {
  const fu = G.fu; if (!fu || fu.__realis) return;
  fu.__realis = true;
  const m = fu.mat, ob = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    ob(sh, r);
    sh.vertexShader = sh.vertexShader.replace('vFuY = fuY; vFuSzin = aCol.rgb;', `vFuY = fuY; vFuSzin = aCol.rgb;
  // realis: foltos száraz-őszi fű (nagy léptékű zaj + szálankénti szórás), a hegy felé fakóbb
  float rRn = fract(aPos.w * 13.71);
  float rPn = sin(aPos.x * 0.083 + sin(aPos.z * 0.061) * 2.3) * 0.5 + 0.5;
  rPn = rPn * 0.6 + (sin(aPos.z * 0.31 + aPos.x * 0.17) * 0.5 + 0.5) * 0.4;
  float rDry = smoothstep(0.3, 0.85, rPn * 0.75 + rRn * 0.45);
  vFuSzin = mix(vFuSzin, vec3(0.30, 0.235, 0.11) * (0.8 + 0.4 * rRn), rDry * 0.85);   // szalmaszín (lineáris)
  vFuSzin *= 0.78 + 0.4 * rRn;`);
    if (!/rDry/.test(sh.vertexShader)) console.warn('[realis] a fű-folt nem illeszkedett');
  };
  m.customProgramCacheKey = () => 'fumezo2-realis';
  m.needsUpdate = true;
}

// ---------------------------------------------------------------- talaj (2K CC0)
function talajFolt(G) {
  const t = G.V?.terep?.material; if (!t || t.__realis) return;
  t.__realis = true;
  const L = new THREE.TextureLoader(), tex = (n, szin) => {
    const x = L.load(new URL('../../../textures/realis/' + n + '.webp', import.meta.url).href);
    x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; x.colorSpace = szin ? THREE.SRGBColorSpace : THREE.NoColorSpace; return x;
  };
  const T = { tFu: tex('fu_albedo', 1), tFold: tex('fold_albedo', 1), tUt: tex('ut_albedo', 1), nFu: tex('fu_normal'), nFold: tex('fold_normal'), nUt: tex('ut_normal') };
  // a régi normalizálás a textúra átlagszínével oszt (a csúcsszín adja a hue-t): itt félig a fotó saját színe marad
  const ATL = { tFu: [0.315, 0.232, 0.103], tFold: [0.471, 0.263, 0.127], tUt: [0.177, 0.142, 0.077] };
  const RE = { tFu: [0.122, 0.156, 0.032], tFold: [0.234, 0.197, 0.145], tUt: [0.278, 0.228, 0.132] };
  const HUE = { tFu: 0.5, tFold: 0.15, tUt: 0.4 };   // a fotó saját színének aránya (a szántó földje a csúcsszínt kövesse)
  const ob = t.onBeforeCompile;
  t.onBeforeCompile = (sh, r) => {
    ob(sh, r);
    t.__ab = { sh, regi: {}, T };   // méréshez: a régi 1K és az új 2K textúra cserélhető (tools/realis_ab.py)
    for (const k in T) if (sh.uniforms[k]) { t.__ab.regi[k] = sh.uniforms[k].value; sh.uniforms[k] = { value: T[k] }; }
    for (const k in ATL) {
      const a = ATL[k], l = 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2], re = RE[k];
      // osztó: félúton a saját átlag és a szürke között → átlagban 1 körüli fényesség, a fotó hue-jának fele marad
      const sajat = HUE[k], d = a.map(v => v * (1 - sajat) + l * sajat);
      const regi = `/ vec3(${re.join(', ')})`;
      sh.fragmentShader = sh.fragmentShader.replace(`ket(${k}, vW, kk).rgb ${regi}`, `ket(${k}, vW, kk).rgb / vec3(${d.map(v => v.toFixed(4)).join(', ')})`);
    }
    if (sh.fragmentShader.includes('/ vec3(0.122, 0.156, 0.032)')) console.warn('[realis] a talaj-folt nem illeszkedett');
  };
  t.customProgramCacheKey = () => 'terep-realis';
  t.needsUpdate = true;
}

// ---------------------------------------------------------------- fák: őszülő lomb
// Minden lombanyag (a levélatlaszt használó: fa5, erdő, szóró-példányok, szeles másolatok) shaderben őszül: a világ-xz
// 7 m-es cellái kapnak egy véletlen értéket → fánként (nagyjából) más: ~55% sárga/narancs/rozsdás, a többi zöld marad.
// A hash a csúcsárnyalóban fut (a lomb sok átfedő, alphaTestes pixelén a fragmensben drága volt): a fragmens csak kever.
const OSZ_VERT = `
  vec2 rC = floor(vRlW.xz / 7.0); float rH = fract(sin(dot(rC, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 rOsz = rH < 0.2 ? vec3(2.3, 1.75, 0.34) : rH < 0.38 ? vec3(2.3, 1.1, 0.28) : vec3(1.8, 0.95, 0.4);
  float rL = fract(sin(dot(floor(vRlW.xz * 1.3 + vRlW.y * 0.9), vec2(39.3, 11.1))) * 4375.5);
  vRlOsz = vec4(rOsz, step(rH, 0.55) * (0.55 + 0.45 * rL));`;
const OSZ_GLSL = `
  diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * vRlOsz.rgb, vRlOsz.a);   // a levélfotó fényessége marad, a színe őszi lesz`;
function lombFolt(G) {
  if (G.__realisLomb) return; G.__realisLomb = true;
  let alap = null; G.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m.name === 'lomb' && m.map) alap = m.map.source; });
  // a levélatlasz (név vagy közös képforrás), és a régi példányos fák (a szóró „fa:” cellái) lombja
  const lat = (m, o) => m && (m.name === 'lomb' || (alap && m.map?.source === alap) || (o.isInstancedMesh && /^fa:/.test(o.parent?.name || '') && m.alphaTest > 0));
  const kesz = new Set(); let n = 0;
  G.scene.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      if (!lat(m, o) || kesz.has(m)) continue;
      kesz.add(m); n++;
      const ob = m.onBeforeCompile, kk = m.customProgramCacheKey?.bind(m);
      m.onBeforeCompile = (sh, r) => {
        ob?.call(m, sh, r);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvec3 vRlW; varying vec4 vRlOsz;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 rw = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    rw = batchingMatrix * rw;
  #endif
  #ifdef USE_INSTANCING
    rw = instanceMatrix * rw;
  #endif
    vRlW = (modelMatrix * rw).xyz; ${OSZ_VERT} }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRlOsz;')
          .replace('#include <color_fragment>', '#include <color_fragment>' + OSZ_GLSL);
        if (!/vRlOsz\.a/.test(sh.fragmentShader) || !/vRlOsz = /.test(sh.vertexShader)) console.warn('[realis] a lomb-folt nem illeszkedett');
      };
      m.customProgramCacheKey = () => (kk ? kk() : '') + '|osz2';
      m.needsUpdate = true;
    }
  });
  G.oszAnyagok = n;
}

// ---------------------------------------------------------------- bekapcsolás
export function realisKapcsol(G) {
  if (!REALIS || G.__realis) return false;
  G.__realis = true;
  if (!KI.has('fu')) for (const q of Object.keys(FU)) if (PRESET[q]?.fu) Object.assign(PRESET[q].fu, FU[q]);
  const sm = G.setMinoseg.bind(G);
  G.setMinoseg = q => { const r = sm(q); postFolt(G); if (!KI.has('fu')) fuFolt(G); if (!KI.has('arnyek')) arnyek(G); return r; };
  if (!KI.has('talaj')) talajFolt(G); if (!KI.has('lomb')) lombFolt(G);
  G.setMinoseg(G.minoseg);
  // képalapú környezeti fény: a Grafika égbolt-PMREM-je (fémekhez készül) minden PBR-anyagra
  const up = G.update.bind(G);
  G.update = (dt, napszak) => {
    up(dt, napszak);
    // M3a: Magason a HDRI-környezet (grafika/ibl.js) az erősebb, ott ez nem írja felül
    if (!KI.has('ibl') && !G.ibl?.aktiv && G.envRT && G.scene.environment !== G.envRT.texture) { G.scene.environment = G.envRT.texture; G.scene.environmentIntensity = 0.55; }
    const U = G.post?.u, eg = G.V?.eg; if (!U || !eg) return;
    const nap = THREE.MathUtils.clamp(EG_U.sunDir.value.y * 4, 0, 1);
    // erősebb nap, gyengébb égfény: nagyobb fény–árnyék kontraszt (a régi lapos „szürke délután” helyett)
    if (!KI.has('feny')) { eg.nap.intensity *= 1 + 0.18 * nap; eg.hemi.intensity *= 1 - 0.18 * nap; }
    const m = (v) => 1 + (v - 1) * nap;
    U.saturation.value *= m(SZIN.tel); U.contrast.value *= m(SZIN.kontraszt); U.exposure.value *= m(SZIN.expo); U.szorasK.value *= SZIN.szoras;
    U.wb.value.x *= m(SZIN.wb[0]); U.wb.value.y *= m(SZIN.wb[1]); U.wb.value.z *= m(SZIN.wb[2]);
    const fc = G.scene.fog?.color; if (fc) U.hazeCol.value.set(fc.r, fc.g, fc.b);
    const sc = EG_U.sunCol.value, alacsony = 1 - THREE.MathUtils.smoothstep(EG_U.sunDir.value.y, 0.15, 0.6);
    U.hazeNap.value.set(sc.r, sc.g * 0.8, sc.b * 0.5).multiplyScalar(0.9 * alacsony * nap);
    U.hazeK.value = 0.0016 * (0.4 + 0.6 * nap) * (1 + (G.eso || 0));
  };
  G.realis = true; G.realisKI = KI; G.realisPreset = PRESET;   // a mérő futás közben is kapcsolhat (tools/realis_ab.py)
  return true;
}
function arnyek(G) {
  const L = G.V?.eg?.nap; if (!L) return;
  L.shadow.radius = G.minoseg === 'alacsony' ? 1 : 2.2;   // PCF: puhább árnyékszél
}
