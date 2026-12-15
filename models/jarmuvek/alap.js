// Kisüsti — a járműmodellek közös alapja (B menet, 2026-11-16). Saját geometria, letöltött modell nincs.
// - kopott(): MeshStandardMaterial + objektumtérbeli kopás-shader (lepattogzott festék, rozsda alul és foltokban,
//   sár a küszöbön, napszítta foltok) — UV nélkül is egyenletes, ezért az összevont hálókon is működik.
// - Epito: alkatrész-gyűjtő; a végén anyagonként egy hálóba von (kevés rajzhívás).
// - kerek(): gumi (lekerekített oldalfal, futófelület-mintával), lemezfelni, dísztárcsa, csavarok.
// - muszer(): kerek műszer vászon-számlappal és mutatóval.
import * as THREE from 'three';
import { mergeItems } from '../../js/vilag/betolto.js';

// ------------------------------------------------------------------ kopás-shader
const ZAJ = /* glsl */`
varying vec3 vOP;
float kh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float kn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kh(i), kh(i + vec3(1,0,0)), f.x), mix(kh(i + vec3(0,1,0)), kh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(kh(i + vec3(0,0,1)), kh(i + vec3(1,0,1)), f.x), mix(kh(i + vec3(0,1,1)), kh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float kf(vec3 p){ return kn(p) * 0.5 + kn(p * 2.03 + 1.7) * 0.3 + kn(p * 4.1 + 5.3) * 0.2; }
`;
// ------------------------------------------------------------------ patina (2026-11-28, járművek 2. kör)
// A régi fényezés egy pillantásra: a nap felé néző lemez (tető, motorháztető, sárvédő teteje) kifakult, krétás és
// matt; az ép oldalfestés fényesebb; az ablakok alatt lefolyás-csíkok; nagy lepattogzások alapozó-gyűrűvel és rozsdás
// maggal. PAT: erősség 0–1 (kopott: o.patina; proxy: aK2.w). vON: a normál a jármű terében. A kopott() és a proxy közös.
const PATINA = (PAT) => `
      {
        float pat = ${PAT}, up = clamp(vON.y, 0.0, 1.0), oldalF = 1.0 - abs(vON.y);
        float fakul = pat * smoothstep(0.3, 0.85, up) * (0.5 + 0.5 * kf(q * 0.8 + 3.0));
        vec3 kreta = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.5) * 1.15 + 0.06;
        diffuseColor.rgb = mix(diffuseColor.rgb, kreta, fakul);
        roughnessFactor = mix(roughnessFactor, 0.92, fakul);
        float ep = pat * (1.0 - fakul) * (1.0 - lep) * (1.0 - roz) * oldalF;
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.5, ep);
        float csik = smoothstep(0.55, 0.85, kf(vec3(q.x * 16.0, q.y * 0.6, q.z * 16.0) + 1.3)) * oldalF * pat;
        diffuseColor.rgb *= 1.0 - csik * 0.3;
        float f = kf(q * 5.5 + 12.0) * 0.72 + kf(q * 31.0) * 0.28 + alul * 0.1;
        float gyuru = smoothstep(0.68, 0.69, f) * pat, mag = smoothstep(0.715, 0.725, f) * pat;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.57, 0.53), gyuru);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.3, 0.13, 0.05), vec3(0.5, 0.24, 0.09), kf(q * 23.0)), mag);
        roughnessFactor = mix(roughnessFactor, 0.85, gyuru); metalnessFactor = mix(metalnessFactor, 0.0, gyuru);
      }`;
// ------------------------------------------------------------------ dinamikus festék: sár és horpadás
const HORP_VERT = `
uniform vec4 uHorpP[4]; uniform vec3 uHorpD[4]; varying float vHorp;
float hh3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float horpad(inout vec3 t){
  float ossz = 0.0;
  for (int i = 0; i < 4; i++) {
    float d = distance(t, uHorpP[i].xyz), k = uHorpP[i].w * (1.0 - smoothstep(0.0, 0.62, d));
    if (k <= 0.0) continue;
    float g = 0.65 + 0.7 * hh3(floor(t * 9.0));
    t += uHorpD[i] * k * k * 0.13 * g; ossz += k;
  }
  return ossz;
}
// a horpadás fala a fényt is töri: a normál a horpadás közepe felé dől (a lejtő a mélység deriváltja, stilizáltan 3×),
// apró gyűrődéssel; e nélkül csak a sziluett mozdulna, a lemezen semmi nem látszana
vec3 horpNormal(vec3 t, vec3 n){
  for (int i = 0; i < 4; i++) {
    vec3 r = t - uHorpP[i].xyz; float d = length(r), w = uHorpP[i].w;
    if (w <= 0.0 || d >= 0.62 || d < 1e-3) continue;
    float x = d / 0.62, k = w * (1.0 - x * x * (3.0 - 2.0 * x)), ds = 6.0 * x * (1.0 - x) / 0.62;
    vec3 rt = r / d; rt -= n * dot(rt, n);
    float g = 0.65 + 0.7 * hh3(floor(t * 9.0));
    n -= rt * (0.26 * k * w * ds * 3.0 * g);
    n += (vec3(hh3(floor(t * 13.0)), hh3(floor(t * 13.0) + 3.1), hh3(floor(t * 13.0) + 7.3)) - 0.5) * k * 0.5;
  }
  return normalize(n);
}`;
function dinUj() {
  return { kosz: { value: 0 }, horpP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0)) }, horpD: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) } };
}
/** A horpadás CPU-oldalon (proxyhoz): v helyben torzul; visszaad: a horpadás súlya. */
export function dinTorzit(dyn, v) {
  let ossz = 0;
  for (let i = 0; i < 4; i++) {
    const P = dyn.horpP.value[i]; if (P.w <= 0) continue;
    const d = Math.hypot(v.x - P.x, v.y - P.y, v.z - P.z), t = Math.min(1, Math.max(0, d / 0.62)), k = P.w * (1 - t * t * (3 - 2 * t));
    if (k <= 0) continue;
    v.addScaledVector(dyn.horpD.value[i], k * k * 0.13); ossz += k;
  }
  return ossz;
}
/** Horpadás felvétele (pont a jármű terében, befelé mutató irány, mélység 0–1): a közeli régit mélyíti, különben a
 *  legsekélyebb helyére ír. */
export function horpasztas(dyn, pont, irany, mely) {
  const L = dyn.horpP.value; let j = -1;
  for (let i = 0; i < 4; i++) if (L[i].w > 0 && Math.hypot(L[i].x - pont.x, L[i].y - pont.y, L[i].z - pont.z) < 0.4) { j = i; break; }
  if (j < 0) { j = 0; for (let i = 1; i < 4; i++) if (L[i].w < L[j].w) j = i; L[j].set(pont.x, pont.y, pont.z, 0); }
  L[j].w = Math.min(1, L[j].w + mely); dyn.horpD.value[j].copy(irany).normalize();
}

/**
 * Kopott anyag. o: {szin, rough, metal, lepattog (0–1), rozsda (0–1), rozsdaY (m, eddig alulról erősebb),
 * sar (0–1), sarY (m), szitt (napszítta foltok 0–1), skala (zaj sűrűség), oldal, emissive, map}
 */
export function kopott(o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: o.szin ?? 0x888888, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.0,
    side: o.oldal ?? THREE.FrontSide, map: o.map ?? null, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveI ?? 1,
    transparent: !!o.atlatszo, opacity: o.opacity ?? 1, depthWrite: o.atlatszo ? false : true,
  });
  const p = { lep: o.lepattog ?? 0, roz: o.rozsda ?? 0, rozY: o.rozsdaY ?? 0.45, sar: o.sar ?? 0, sarY: o.sarY ?? 0.5, szitt: o.szitt ?? 0.25, sk: o.skala ?? 1, pat: o.patina ?? 0 };
  if (!p.lep && !p.roz && !p.sar && !p.szitt && !p.pat) return m;
  const f = x => x.toFixed(3);
  // dinamikus festék (2026-11-28): a menet közben rárakódó sár (uKosz 0–1) és legfeljebb 4 horpadás (uHorpP: pont a
  // jármű terében + mélység 0–1, uHorpD: a behatolás iránya). A proxy (parkoló jármű) ugyanezt CPU-n kapja (dinTorzit).
  const dyn = o.dinamikus ? (m.userData.dyn = dinUj()) : null;
  m.onBeforeCompile = sh => {
    if (dyn) Object.assign(sh.uniforms, { uKosz: dyn.kosz, uHorpP: dyn.horpP, uHorpD: dyn.horpD });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;' + (dyn ? HORP_VERT : ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + (dyn ? '\nobjectNormal = horpNormal(position, objectNormal);' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = objectNormal;' + (dyn ? '\nvHorp = horpad(transformed);' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vON;\n' + ZAJ + (dyn ? 'uniform float uKosz; varying float vHorp;\n' : ''))
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      {
        vec3 q = vOP * ${f(p.sk)};
        float nagy = kf(q * 1.1);
        diffuseColor.rgb *= 1.0 - ${f(p.szitt)} * 0.12 + ${f(p.szitt)} * 0.2 * nagy;
        float aprok = kf(q * 26.0 + 2.1);
        float csoport = smoothstep(0.5, 0.75, kf(q * 1.9 + 9.1));
        float lep = smoothstep(0.7, 0.73, aprok) * csoport * ${f(p.lep)};${dyn ? `
        lep = max(lep, smoothstep(0.55, 0.6, aprok + vHorp * 0.5) * min(1.0, vHorp * 2.5));` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37) * (0.8 + 0.4 * aprok), lep);
        roughnessFactor = mix(roughnessFactor, 0.82, lep);
        float alul = 1.0 - smoothstep(${f(p.rozY * 0.5)}, ${f(p.rozY)}, vOP.y);
        float roz = smoothstep(0.68, 0.82, kf(q * 4.3 + 7.7) * (0.55 + alul * 0.6) + alul * 0.22 + lep * 0.35) * ${f(p.roz)};
        vec3 rozSzin = mix(vec3(0.27, 0.12, 0.05), vec3(0.55, 0.27, 0.10), kf(q * 17.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, rozSzin, roz);
        roughnessFactor = mix(roughnessFactor, 0.95, roz); metalnessFactor = mix(metalnessFactor, 0.0, roz);
        ${dyn ? `float pSar = max(${f(p.sar)}, uKosz * 0.9), pSarY = mix(${f(p.sarY)}, 0.82, uKosz);
        float sar = (1.0 - smoothstep(pSarY * 0.45, pSarY, vOP.y + (kf(q * 5.0) - 0.5) * 0.22)) * pSar;
        sar = max(sar, smoothstep(0.62, 0.7, kf(q * 9.0 + 4.4) + (1.0 - smoothstep(0.2, 1.0, vOP.y)) * 0.35) * uKosz);   // fröccsenés
        // porréteg a teljes lemezen (felül világosabb, száraz), foltosan; a horpadás mélye árnyékosabb
        float porF = uKosz * (0.22 + 0.3 * smoothstep(0.35, 0.75, kf(q * 2.4 + 3.3)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.53, 0.42), porF);
        roughnessFactor = mix(roughnessFactor, 0.92, porF);
        diffuseColor.rgb *= 1.0 - min(0.3, vHorp * 0.3);` :
        `float sar = (1.0 - smoothstep(${f(p.sarY * 0.45)}, ${f(p.sarY)}, vOP.y + (kf(q * 5.0) - 0.5) * 0.22)) * ${f(p.sar)};`}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.27, 0.20) * (0.75 + 0.5 * kf(q * 21.0)), sar * 0.88);
        roughnessFactor = mix(roughnessFactor, 0.97, sar); metalnessFactor = mix(metalnessFactor, 0.0, sar);
      ${p.pat ? PATINA(f(p.pat)) : ''}
      }`);
  };
  m.customProgramCacheKey = () => 'kopott' + (dyn ? 'D' : '') + JSON.stringify(p);
  m.userData.kop = p;
  return m;
}

/**
 * A parkoló-proxy anyaga (2026-11-23, 60 fps; jarmu.js lodAllit): a kopott() shadere, de a paraméterek csúcs-
 * attribútumban jönnek (aK1 = lepattog, rozsda, rozsdaY, sár; aK2 = sárY, szítt, skála; aRM = érdesség, fémesség;
 * aEm = sugárzás; aOP = a rész saját helyi pozíciója, így a minta ugyanott marad), a szín csúcsszínben. Így egy
 * jármű összes nem átlátszó, textúrátlan része EGY rajzhívás; textúránként (gumi, rendszám) még egy.
 */
const proxyCache = new Map();
export function kopottProxy(map = null, side = THREE.FrontSide) {
  const k = (map?.uuid || '-') + side;
  if (proxyCache.has(k)) return proxyCache.get(k);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map, side, roughness: 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aK1; attribute vec4 aK2; attribute vec2 aRM; attribute vec3 aEm; attribute vec3 aOP;
varying vec4 vK1; varying vec4 vK2; varying vec2 vRM; varying vec3 vEm; varying vec3 vOP; varying vec3 vON;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = aOP; vON = normal; vK1 = aK1; vK2 = aK2; vRM = aRM; vEm = aEm;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK1; varying vec4 vK2; varying vec2 vRM; varying vec3 vEm; varying vec3 vON;\n' + ZAJ)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;')
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vRM.y;
      {
        float pLep = vK1.x, pRoz = vK1.y, pRozY = vK1.z, pSar = vK1.w, pSarY = vK2.x, pSzitt = vK2.y;
        vec3 q = vOP * vK2.z;
        float nagy = kf(q * 1.1);
        diffuseColor.rgb *= 1.0 - pSzitt * 0.12 + pSzitt * 0.2 * nagy;
        float aprok = kf(q * 26.0 + 2.1);
        float csoport = smoothstep(0.5, 0.75, kf(q * 1.9 + 9.1));
        float lep = smoothstep(0.7, 0.73, aprok) * csoport * pLep;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37) * (0.8 + 0.4 * aprok), lep);
        roughnessFactor = mix(roughnessFactor, 0.82, lep);
        float alul = 1.0 - smoothstep(pRozY * 0.5, pRozY, vOP.y);
        float roz = smoothstep(0.68, 0.82, kf(q * 4.3 + 7.7) * (0.55 + alul * 0.6) + alul * 0.22 + lep * 0.35) * pRoz;
        vec3 rozSzin = mix(vec3(0.27, 0.12, 0.05), vec3(0.55, 0.27, 0.10), kf(q * 17.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, rozSzin, roz);
        roughnessFactor = mix(roughnessFactor, 0.95, roz); metalnessFactor = mix(metalnessFactor, 0.0, roz);
        float sar = (1.0 - smoothstep(pSarY * 0.45, pSarY, vOP.y + (kf(q * 5.0) - 0.5) * 0.22)) * pSar;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.27, 0.20) * (0.75 + 0.5 * kf(q * 21.0)), sar * 0.88);
        roughnessFactor = mix(roughnessFactor, 0.97, sar); metalnessFactor = mix(metalnessFactor, 0.0, sar);
      ${PATINA('vK2.w')}
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEm;');
  };
  m.customProgramCacheKey = () => 'kopottProxy2';
  proxyCache.set(k, m);
  return m;
}

/** A proxy összevont geometriája: pozíció/normál a jármű terében, és (attr) a kopottProxy csúcs-attribútumai a rész
 *  anyagából; uv csak textúrás csoportnál. */
export function proxyGeo(items, attr, uvKell) {
  let nv = 0, ni = 0;
  for (const it of items) { const g = it.o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = uvKell ? new Float32Array(nv * 2) : null;
  const A = attr ? { color: new Float32Array(nv * 3), aOP: new Float32Array(nv * 3), aK1: new Float32Array(nv * 4), aK2: new Float32Array(nv * 4), aRM: new Float32Array(nv * 2), aEm: new Float32Array(nv * 3) } : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), szin = new THREE.Color();
  let ov = 0, oi = 0;
  for (const it of items) {
    const g = it.o.geometry, M = it.o.material, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, CA = g.attributes.color;
    nm.getNormalMatrix(it.m); const flip = it.m.determinant() < 0;
    let p = M.userData.kop || { lep: 0, roz: 0, rozY: 0.45, sar: 0, sarY: 0.5, szitt: 0, sk: 1 };
    const dyn = M.userData.dyn;
    if (dyn) { const k = dyn.kosz.value; p = { ...p, sar: Math.max(p.sar, k * 0.9), sarY: p.sarY + (0.82 - p.sarY) * k }; }
    const em = M.emissive ? M.emissive.clone().multiplyScalar(M.emissiveIntensity ?? 1) : null;
    for (let i = 0; i < P.count; i++) {
      const j = ov + i;
      v.fromBufferAttribute(P, i);
      if (A) { A.aOP[j * 3] = v.x; A.aOP[j * 3 + 1] = v.y; A.aOP[j * 3 + 2] = v.z; }
      const hw = dyn ? dinTorzit(dyn, v) : 0;
      v.applyMatrix4(it.m); pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z;
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[j * 3] = v.x; nor[j * 3 + 1] = v.y; nor[j * 3 + 2] = v.z; }
      if (uv && U) { uv[j * 2] = U.getX(i); uv[j * 2 + 1] = U.getY(i); }
      if (A) {
        szin.copy(M.color); if (CA && M.vertexColors) { szin.r *= CA.getX(i); szin.g *= CA.getY(i); szin.b *= CA.getZ(i); }
        A.color[j * 3] = szin.r; A.color[j * 3 + 1] = szin.g; A.color[j * 3 + 2] = szin.b;
        A.aK1.set([hw > 0.05 ? Math.max(p.lep, Math.min(1, hw * 2)) : p.lep, p.roz, p.rozY, p.sar], j * 4); A.aK2.set([p.sarY, p.szitt, p.sk, p.pat ?? 0], j * 4);
        A.aRM[j * 2] = M.roughness; A.aRM[j * 2 + 1] = M.metalness;
        if (em) { A.aEm[j * 3] = em.r; A.aEm[j * 3 + 1] = em.g; A.aEm[j * 3 + 2] = em.b; }
      }
    }
    if (g.index) { const I = g.index; for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); idx[oi++] = ov + a; idx[oi++] = ov + (flip ? c : b); idx[oi++] = ov + (flip ? b : c); } }
    else for (let t = 0; t < P.count; t += 3) { idx[oi++] = ov + t; idx[oi++] = ov + (flip ? t + 2 : t + 1); idx[oi++] = ov + (flip ? t + 1 : t + 2); }
    ov += P.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (A) for (const [n, arr] of Object.entries(A)) geo.setAttribute(n, new THREE.BufferAttribute(arr, arr.length / nv));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
  return geo;
}


/**
 * Összevont csoport egy részfából (parkoló-proxy, NPC-autó): az azonos shaderű (kopás-paraméter, textúra, oldal) részek
 * egy hálóba, a színük csúcsszínbe sütve; a fénylő (lámpa: emissiveIntensity ≠ 1) és az átlátszó anyag a saját
 * anyagával, csak összevonva. A 6 cm-nél kisebb sugarú részek kimaradnak (min). ref: ennek a terében (alap: a gyökér).
 */
export function proxyCsoport(root, ref = root, min = 0.06) {
  ref.updateMatrixWorld(true);
  const inv = ref.matrixWorld.clone().invert(), sc = new THREE.Vector3(), csop = new Map();
  const bejar = (o) => {
    if (!o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry.attributes.position) {
      const M = o.material, g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      o.getWorldScale(sc);
      if (g.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) >= min) {
        const sajat = M.transparent || M.alphaTest > 0 || M.type !== 'MeshStandardMaterial' || (M.emissive.getHex() !== 0 && M.emissiveIntensity !== 1);
        const kulcs = sajat ? 'a:' + M.uuid : 'p:' + (M.map?.uuid || '-') + ':' + M.side;
        let c = csop.get(kulcs);
        if (!c) csop.set(kulcs, c = { M, sajat, items: [], arnyek: false });
        c.items.push({ o, m: inv.clone().multiply(o.matrixWorld) });
        c.arnyek ||= o.castShadow;
      }
    }
    for (const ch of o.children) bejar(ch);
  };
  bejar(root);
  const g = new THREE.Group();
  for (const c of csop.values()) {
    let me;
    if (c.sajat && c.items.length === 1) {   // egyetlen saját anyagú rész: a geometria marad, csak a mátrix áll
      me = new THREE.Mesh(c.items[0].o.geometry, c.M); me.matrixAutoUpdate = false; me.matrix.copy(c.items[0].m); me.userData.kozos = true;
    } else me = new THREE.Mesh(proxyGeo(c.items, !c.sajat, !!c.M.map), c.sajat ? c.M : kopottProxy(c.M.map, c.M.side));
    me.castShadow = c.arnyek; me.receiveShadow = true;
    g.add(me);
  }
  return g;
}
/** A proxy saját geometriáinak felszabadítása. */
export function proxyDobj(g) { for (const m of g.children) if (!m.userData.kozos) m.geometry.dispose(); }

// ------------------------------------------------------------------ // lámpák: járművenként saját anyag (a fék és a fényszóró egyenként kapcsol; a parkoló-proxyban is saját anyag marad)
export const lampaAnyag = () => new THREE.MeshStandardMaterial({ color: 0xf1ecd8, roughness: 0.15, metalness: 0.2, emissive: 0xfff2c8, emissiveIntensity: 0 });
export const hatsoAnyag = () => new THREE.MeshStandardMaterial({ color: 0x8e1712, roughness: 0.3, emissive: 0xff2010, emissiveIntensity: 0 });
/** Lámpa-vezérlő: be (fényszóró, helyzetjelző), fek (0–1). A fényudvarokat a jarmu.js / npcauto.js rajzolja. */
export function lampaVez(LAMPA, HATSO) {
  const st = { be: false, fek: 0 };
  const allit = () => { LAMPA.emissiveIntensity = st.be ? 2.6 : 0; HATSO.emissiveIntensity = (st.be ? 0.9 : 0) + st.fek * (st.be ? 2.4 : 1.8); };
  return { st, lampa(be) { st.be = be; allit(); }, fek(f) { if (Math.abs(f - st.fek) > 0.02) { st.fek = f; allit(); } } };
}

// ------------------------------------------------------------------ vászon-textúrák
export function vaszon(w, h, rajz, o = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  rajz(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; if (o.ismet) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.ismet); }
  return t;
}
/** Determinisztikus véletlen (a modellek minden betöltéskor ugyanolyan kopottak). */
export function rnd(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296); }

// ------------------------------------------------------------------ építő: alkatrészek → anyagonként egy háló
export class Epito {
  constructor() { this.by = new Map(); }
  /** Geometria hozzáadása (pos [x,y,z], rot [x,y,z] radián vagy Quaternion, scale). */
  add(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) {
    const q = rot.isQuaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, rot[3] || 'XYZ'));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, Array.isArray(sc) ? new THREE.Vector3(...sc) : new THREE.Vector3(sc, sc, sc));
    return this.addM(geo, mat, m);
  }
  addM(geo, mat, m) { if (!this.by.has(mat)) this.by.set(mat, []); this.by.get(mat).push({ geo, m }); return this; }
  /** Doboz (lekerekített élű, ha r > 0). */
  doboz(w, h, d, mat, pos, rot, r = 0) { return this.add(r > 0 ? lekerekitett(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mat, pos, rot); }
  /** Cső két pont között. */
  cso(a, b, r, mat, seg = 8, r2 = r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return this.addM(new THREE.CylinderGeometry(r2, r, L, seg), mat, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  }
  /** Cső görbe mentén (pontlista). */
  gorbe(pts, r, mat, seg = 24, rs = 6, zart = false) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), zart);
    return this.add(new THREE.TubeGeometry(c, seg, r, rs, zart), mat);
  }
  /** Az összegyűjtött részek: anyagonként egy háló egy csoportban. */
  kesz(nev = '', arnyek = true) {
    const g = new THREE.Group(); g.name = nev;
    for (const [mat, items] of this.by) {
      const me = new THREE.Mesh(mergeItems(items), mat);
      me.castShadow = arnyek && !mat.transparent; me.receiveShadow = true; g.add(me);
    }
    this.by.clear();
    return g;
  }
}

/** Lekerekített doboz (egyszerű: a sarkokat gömbbe húzza; 2–3 szegmens élenként). */
const lkCache = new Map();
export function lekerekitett(w, h, d, r, seg = 3) {
  const k = [w, h, d, r, seg].join(':'); if (lkCache.has(k)) return lkCache.get(k);
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(w, h, d, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1);
  const P = g.attributes.position, v = new THREE.Vector3(), b = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), c = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    c.set(THREE.MathUtils.clamp(v.x, -b.x, b.x), THREE.MathUtils.clamp(v.y, -b.y, b.y), THREE.MathUtils.clamp(v.z, -b.z, b.z));
    const dlt = v.clone().sub(c); if (dlt.lengthSq() > 1e-10) { dlt.setLength(r); v.copy(c).add(dlt); }
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); lkCache.set(k, g); return g;
}

/** Oldalprofil (z előre, y fel) kihúzva x mentén, középre, lekerekített éllel. pts: [[z, y], ...] */
export function profil(pts, szel, bev = 0.04, ivek = []) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) s.absarc(p[0], p[1], p[2], p[3][0], p[3][1], p[3][2]);   // [cz, cy, r, [a0, a1, cw]]
    else s.lineTo(p[0], p[1]);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: szel - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 18 });
  g.translate(0, 0, -(szel - bev * 2) / 2);
  g.rotateY(-Math.PI / 2);     // a shape x tengelye (z előre) → világ z; a kihúzás → x
  g.computeVertexNormals();
  return g;
}
/** Lapos sokszög (ablak, betét) a ZY síkban, x eltolással. */
export function lap(pts) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  const g = new THREE.ShapeGeometry(s); g.rotateY(-Math.PI / 2); return g;
}

// ------------------------------------------------------------------ kerék
const GUMI = kopott({ szin: 0x1d1c1b, rough: 0.93, sar: 0.7, sarY: 0.35, szitt: 0.1, skala: 2 });
export const KEREK_ANYAG = { gumi: GUMI };
const futoTex = vaszon(256, 64, (c, w, h) => {
  c.fillStyle = '#2a2827'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#121111';
  for (let x = 0; x < w; x += 16) { c.fillRect(x, 8, 6, 20); c.fillRect(x + 8, 36, 6, 20); }
  c.fillRect(0, 30, w, 4);
}, { ismet: [6, 1] });
/**
 * Kerék (forgástengely: x). o: {r, szel, felni: anyag, tarcsa: anyag|null, kullok (küllős kerék), csavar}
 * Vissza: Group (forgatható), benne a gumi és a felni.
 */
export function kerek(o) {
  const r = o.r, w = o.szel, E = new Epito();
  const gumiM = o.kullok ? GUMI : new THREE.MeshStandardMaterial({ color: 0x232120, roughness: 0.92, map: futoTex });
  // gumi: lekerekített keresztmetszet körbeforgatva (Lathe az y tengely körül → x-re fordítva)
  const belso = r * (o.kullok ? 0.86 : 0.64), pr = [];
  for (let i = 0; i <= 14; i++) {
    const a = i / 14 * Math.PI, y = -Math.cos(a) * w / 2, rr = belso + (r - belso) * (0.55 + 0.45 * Math.sin(a)) + Math.sin(a) ** 6 * 0.004;
    pr.push(new THREE.Vector2(i === 0 || i === 14 ? belso : rr, y));
  }
  E.add(new THREE.LatheGeometry(pr, 36), gumiM, [0, 0, 0], [0, 0, Math.PI / 2]);
  if (o.kullok) {
    // küllős (motor/bicikli): perem + agy + küllők
    const perem = o.felni;
    E.add(new THREE.TorusGeometry(belso - 0.006, 0.012, 6, 36), perem, [0, 0, 0], [0, Math.PI / 2, 0]);
    E.add(new THREE.CylinderGeometry(0.045, 0.045, w * 1.3, 14), perem, [0, 0, 0], [0, 0, Math.PI / 2]);
    for (let k = 0; k < (o.kullok); k++) {
      const a = k / o.kullok * Math.PI * 2, s = k % 2 ? 1 : -1;
      E.cso([s * w * 0.55, Math.cos(a + 0.12) * 0.04, Math.sin(a + 0.12) * 0.04], [0, Math.cos(a) * (belso - 0.01), Math.sin(a) * (belso - 0.01)], 0.0022, perem, 4);
    }
  } else {
    // lemezfelni (lathe): perem, mélyedés, agy; szellőzőlyuk-hatás sötét gyűrűvel
    const fp = [[belso, -w * 0.42], [belso * 0.97, -w * 0.3], [belso * 0.93, -w * 0.05], [belso * 0.6, w * 0.02], [belso * 0.45, w * 0.06], [belso * 0.2, w * 0.08], [0.001, w * 0.08]].map(([a, b]) => new THREE.Vector2(a, b));
    E.add(new THREE.LatheGeometry(fp, 32), o.felni, [0, 0, 0], [0, 0, -Math.PI / 2]);
    E.add(new THREE.TorusGeometry(belso * 0.78, 0.012, 5, 28), new THREE.MeshStandardMaterial({ color: 0x151413, roughness: 0.8 }), [w * 0.04, 0, 0], [0, Math.PI / 2, 0]);
    if (o.tarcsa) {
      const tp = [[belso * 0.55, 0], [belso * 0.5, 0.012], [belso * 0.3, 0.03], [0.001, 0.036]].map(([a, b]) => new THREE.Vector2(a, b));
      E.add(new THREE.LatheGeometry(tp, 28), o.tarcsa, [w * 0.08, 0, 0], [0, 0, -Math.PI / 2]);
    } else {
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; E.add(new THREE.CylinderGeometry(0.011, 0.011, 0.025, 6), o.csavar ?? o.felni, [w * 0.1, Math.cos(a) * 0.05, Math.sin(a) * 0.05], [0, 0, Math.PI / 2]); }
    }
  }
  const g = E.kesz('kerek');
  return g;
}

// ------------------------------------------------------------------ műszer
/**
 * Kerek műszer: számlap vászonból, mutató külön (forgatható). o: {r, max, lepes, felirat, szin, piros (ettől piros),
 * szog0, szog1 (radián, a mutató tartománya)}. Vissza: {g, allit(ertek)}. A számlap +z felé néz.
 */
export function muszer(o) {
  const r = o.r ?? 0.045, a0 = o.szog0 ?? Math.PI * 1.25, a1 = o.szog1 ?? -Math.PI * 0.25, max = o.max ?? 160;
  const tex = vaszon(256, 256, (c, w) => {
    const R = w / 2;
    const gr = c.createRadialGradient(R, R * 0.8, 10, R, R, R); gr.addColorStop(0, o.lap ?? '#1b1a17'); gr.addColorStop(1, '#0b0a09');
    c.fillStyle = gr; c.fillRect(0, 0, w, w);
    c.translate(R, R);
    const n = Math.round(max / (o.lepes ?? 20));
    for (let i = 0; i <= n * 2; i++) {
      const v = i / (n * 2), a = a0 + (a1 - a0) * v, nagy = i % 2 === 0;
      c.strokeStyle = o.piros != null && v * max >= o.piros ? '#c8442e' : (o.szin ?? '#e9dfc4'); c.lineWidth = nagy ? 5 : 2.5;
      c.beginPath(); c.moveTo(Math.cos(a) * R * 0.88, -Math.sin(a) * R * 0.88); c.lineTo(Math.cos(a) * R * (nagy ? 0.72 : 0.8), -Math.sin(a) * R * (nagy ? 0.72 : 0.8)); c.stroke();
      if (nagy && o.szamok !== false) {
        c.fillStyle = c.strokeStyle; c.font = 'bold 26px "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(Math.round(v * max / (o.oszt ?? 1))), Math.cos(a) * R * 0.55, -Math.sin(a) * R * 0.55);
      }
    }
    if (o.felirat) { c.fillStyle = '#b9ae92'; c.font = '20px Arial, sans-serif'; c.textAlign = 'center'; c.fillText(o.felirat, 0, R * 0.42); }
    // kopás: karcok és por az üvegen
    const R2 = rnd(o.seed ?? 7); c.globalAlpha = 0.18; c.strokeStyle = '#d8d0c0'; c.lineWidth = 1;
    for (let i = 0; i < 14; i++) { const x = (R2() - 0.5) * w, y = (R2() - 0.5) * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R2() - 0.5) * 50, y + (R2() - 0.5) * 18); c.stroke(); }
    c.globalAlpha = 1;
  });
  const g = new THREE.Group();
  const lapM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
  const lapH = new THREE.Mesh(new THREE.CircleGeometry(r, 32), lapM); g.add(lapH);
  const perem = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 6, 32), new THREE.MeshStandardMaterial({ color: 0x8b8a86, metalness: 0.7, roughness: 0.35 })); perem.position.z = 0.002; g.add(perem);
  const mut = new THREE.Group(); mut.position.z = 0.004; g.add(mut);
  const mm = new THREE.Mesh(new THREE.BoxGeometry(r * 0.85, r * 0.045, 0.002), new THREE.MeshStandardMaterial({ color: 0xe8603a, emissive: 0x6a1a08, roughness: 0.4 }));
  mm.position.x = r * 0.36; mut.add(mm);
  const agy = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.09, r * 0.09, 0.006, 10), new THREE.MeshStandardMaterial({ color: 0x222222 })); agy.rotation.x = Math.PI / 2; mut.add(agy);
  // üveg (enyhe tükröződés)
  const uveg = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, depthWrite: false })); uveg.position.z = 0.008; g.add(uveg);
  let akt = 0;
  return { g, allit(v, dt = 1) { const c = THREE.MathUtils.clamp(v / max, 0, 1.02); akt += (c - akt) * Math.min(1, dt * 8); mut.rotation.z = a0 + (a1 - a0) * akt; } };
}

/** Fogás-horgony: üres Object3D, amelyhez a kéz igazodik (kezek/kezek.js). A horgony helyi tengelyei:
 *  -z a kézfej iránya (ujjak), +y a kézhát. fogo: a markolt rúd sugara (m). */
export function horgony(nev, pos, rot = [0, 0, 0], fogo = 0.016) {
  const o = new THREE.Object3D(); o.name = 'fogas:' + nev; o.position.set(...pos); o.userData.fogo = fogo;
  if (Array.isArray(rot)) o.rotation.set(...rot, 'YXZ');
  else {
    // bázisból: ujj (az ujjak iránya) = −z, hat (kézhát) ≈ +y
    const z = new THREE.Vector3(...rot.ujj).normalize().negate(), y0 = new THREE.Vector3(...rot.hat).normalize();
    const x = new THREE.Vector3().crossVectors(y0, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  return o;
}
