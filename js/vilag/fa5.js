// Kisüsti — gyümölcsfák és lombos fák (v5): eljárásos törzs és ágak (Bark007 kéreg), a korona valódi
// levélfotókból összerakott ág-kártyákból (textures/lombkartya.py → pbr/lomb_atlasz.png). A kártyák normálja
// a korona középpontjától kifelé mutat (puha, tömör lomb-árnyalás), alfa-vágott árnyékot vetnek (csipkés
// fényfoltok a füvön), és szélben ringanak (a magassággal négyzetesen, kártyánként más fázisban).
//   const F = faGeo(seed, {tipus: 'szilva'|'barack'|'dio'|'akac'});  → {kereg: BufferGeometry, lomb: BufferGeometry, magas}
//   const g = faCsoport(F);   // Group (2 háló); vagy faPeldanyok(F, lista, ...) InstancedMesh-ként
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr, lombAnyag } from '../grafika/anyagok.js';
import { hengerGeo } from './geo.js';
import { rng } from './adat.js';
import { SZEL, SZEL_GLSL } from '../grafika/szel.js';

const TIPUS = {
  // törzs (m), törzs-r, főágak, ághossz, ágszög (függőlegestől), korona-nyúlás, kártyaméret, lomb-szín, kártya/ág
  szilva: { torzs: 1.25, r: 0.12, agak: 4, hossz: 2.0, szog: 0.62, kartya: 1.05, szin: 0xf2fff0, suru: 9 },
  barack: { torzs: 0.95, r: 0.13, agak: 4, hossz: 1.8, szog: 0.85, kartya: 1.0, szin: 0xffffe8, suru: 8 },
  // 2026-11-28 (fafajonként saját sziluett): a dió széles, kerek kupola rövid, vastag törzsön (töltőkártyákkal)
  dio: { torzs: 2.1, r: 0.27, agak: 6, hossz: 3.6, szog: 0.95, kartya: 1.5, szin: 0xe8f4e0, suru: 9, vezer: 1.0, tolt: 18, kr: [3.9, 2.3], felfele: 0.25 },
  // akác: ferde, gyakran kettéágazó (villás) törzs, ritka, felhős-csomós korona hézagokkal; szárnyas levél (atlasz: akac cella)
  akac: { torzs: 2.9, r: 0.19, agak: 6, hossz: 2.9, szog: 0.5, kartya: 1.3, szin: 0xf8ffe0, suru: 11, cella: 'akac', villa: true, csomo: 1.35, dol: 0.7, felfele: 0.3 },
  // fűz (szomorúfűz a vízparton): rövid, vastag törzs, ívesen szétterülő főágak, róluk a földig lecsüngő vessző-függönyök
  fuz: { torzs: 1.9, r: 0.34, agak: 6, hossz: 3.0, szog: 0.95, kartya: 1.15, szin: 0xeef4e8, suru: 2, cella: 'fuz', felfele: 0.55, fuggony: 46, kr: [3.6, 1.6], dol: 0.5 },
  // v5b: a tanyán kívüli táj fái (a Kenney-fák helyén, erdo5.js)
  // vezer: a törzs ennyivel nyúlik a koronába (az ágak mentén indulnak); tolt: töltőkártyák a korona-ellipszoidban (kr: [vízszintes, függőleges] sugár)
  tolgy: { torzs: 2.2, r: 0.3, agak: 7, hossz: 3.6, szog: 1.0, kartya: 1.7, szin: 0xe4f0d8, suru: 8, vezer: 2.4, tolt: 38, kr: [3.4, 2.3] },
  nyar: { torzs: 1.4, r: 0.21, agak: 11, hossz: 2.3, szog: 0.55, kartya: 1.35, szin: 0xf0ffe0, suru: 6, felfele: 0.7, vezer: 9.5, tolt: 46, kr: [1.5, 4.9], kup: 0.6 },
  // bokor (2026-11-28): kökény-galagonya jellegű, apró levelű (az akác-cella és a fényképes csokor vegyesen, kisebb kártyán)
  // 2026-12-14 (MAX M2, Szombat: a bokorban rejtőző kamera elé 0,8 m-es lapos levélkártyák kerültek — óriás, elmosódott
  // foltok): kisebb (0,5 m), de több kártya, így közelről is apró levélzet, a bokor sűrűsége marad
  bokor: { torzs: 0.08, r: 0.05, agak: 6, hossz: 1.3, szog: 1.05, kartya: 0.5, szin: 0xe8f4d8, suru: 12, nincsTorzs: true, cella: 'kevert' },
};
export const FA_TIPUSOK = Object.keys(TIPUS);

let KEREG = null, LOMB = null;
export function faAnyagok() {
  if (!KEREG) {
    KEREG = pbr('Bark007', { meret: 0.8, szin: 0x8a7a68, nev: 'kereg' });
    LOMB = lombAnyag();
    szeles(LOMB, 1);
    szeles(KEREG, 0.25);
    KEREG.userData.szel = LOMB.userData.szel = true;   // a Grafika ne tegyen rá még egy szelet
  }
  return { kereg: KEREG, lomb: LOMB };
}
/** Szél a csúcsshaderben: a hajlás a magasság négyzetével nő (a fa saját talppontjához mérve), kártyánként fázis. */
function szeles(m, k) {
  const elozo = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    elozo?.call(m, sh, r);
    sh.uniforms.uSzelIdo = SZEL.ido; sh.uniforms.uSzelEro = SZEL.ero; sh.uniforms.uSzelIrany = SZEL.irany; sh.uniforms.uSzelLokes = SZEL.lokes;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SZEL_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec3 talp = vec3(0.0);
    #ifdef USE_INSTANCING
      talp = instanceMatrix[3].xyz;
    #endif
    #ifdef USE_BATCHING
      talp = batchingMatrix[3].xyz;
    #endif
    vec3 wp = (modelMatrix * vec4(talp, 1.0)).xyz;
    float hh = max(position.y - 0.6, 0.0);
    vec3 d = szelEltol(wp.xz, hh, 0.0035 * ${k.toFixed(2)}, uSzelIdo);
    float ph = fract(sin(dot(floor(position.xz * 3.0), vec2(12.9, 78.2))) * 437.5) * 6.28;
    d.xz += ${k > 0.5 ? '0.035' : '0.0'} * sin(uSzelIdo * 2.7 + ph) * min(hh, 3.0) * uSzelEro;
    transformed += d;
  }`);
  };
  const kulcs = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => kulcs() + '|fa-szel' + k;
}

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), FEL = new THREE.Vector3(0, 1, 0);
/** Ág: kúpos henger a-tól b-ig (r1 → r2). */
function ag(list, a, b, r1, r2, seg = 7) {
  const L = a.distanceTo(b), g = hengerGeo(r1, r2, L, seg);
  g.translate(0, L / 2, 0);
  _q.setFromUnitVectors(FEL, _v.copy(b).sub(a).normalize());
  g.applyMatrix4(_m.compose(a, _q, _s));
  list.push(g.index ? g.toNonIndexed() : g);
}
/** Kártya-pár (két, egymásra merőleges, a tövénél az ágra illesztett négyszög) a p pontban, d irányba nyúlva. */
// Atlasz-cellák (lombkartya.py + lombkartya_fajok.py, 1024 × 1024): felső sor a két fényképes csokor (v 0,5–1),
// alsó sor az akác és a fűz (v 0–0,5).
const CELLA = { akac: [0, 0], fuz: [0.5, 0] };
function kartya(pos, nor, uv, p, d, meret, fel, kozep, R, cella = null, lecsung = 0) {
  const yaw = Math.atan2(d.x, d.z) + (R() - 0.5) * (lecsung ? 0.5 : 1.2);
  // a függőlegestől kifelé dőlés; a lecsüngő (fűz) kártya lefelé lóg, alig kifelé dőlve, egy lap (a vessző-függöny lapos)
  const dol = lecsung ? 0.06 + R() * 0.16 : 0.35 + R() * 0.7;
  const w = meret * (0.75 + R() * 0.5), h = lecsung || w;
  const [u0, v0] = CELLA[cella === 'kevert' ? (fel ? 'akac' : '') : cella] || [fel ? 0.5 : 0, 0.5];
  for (const tw of lecsung ? [0] : [0, Math.PI / 2]) {
    const ex = new THREE.Vector3(Math.cos(yaw + tw), 0, -Math.sin(yaw + tw));
    const ey = new THREE.Vector3(Math.sin(yaw) * Math.sin(dol), (lecsung ? -1 : 1) * Math.cos(dol), Math.cos(yaw) * Math.sin(dol)).normalize();
    const P = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], UV = [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v0 + 0.5], [u0, v0 + 0.5]];
    const base = p.clone().addScaledVector(ey, -h * 0.08);
    const V = P.map(([a, b]) => base.clone().addScaledVector(ex, a).addScaledVector(ey, b));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(V[i].x, V[i].y, V[i].z);
      const n = V[i].clone().sub(kozep).normalize();
      nor.push(n.x, n.y * 0.8 + 0.2, n.z);
      uv.push(UV[i][0], UV[i][1]);
    }
  }
}

/** Egy fa geometriája (seed: változat). o: {tipus, lod: 0 (közeli, teljes) | 1 (távoli: kevesebb, nagyobb kártya, 4 oldalú ág)} */
export function faGeo(seed, o = {}) {
  const T0 = TIPUS[o.tipus || 'szilva'], R = rng(seed * 7919 + 13), lod = o.lod || 0;
  // lod 2 (2026-11-23, ~240 m-en túl): csak törzs (3 oldalú) és kevés, nagy kártya — ott a fa pár pixel, a háromszög a lod 1 ötöde
  const T = lod === 2 ? { ...T0, suru: Math.max(1, Math.round(T0.suru * 0.1)), tolt: Math.round((T0.tolt || 0) * 0.12), kartya: T0.kartya * 2.7, fuggony: Math.round((T0.fuggony || 0) * 0.2), csomo: T0.csomo && T0.csomo * 1.25 }
    : lod ? { ...T0, suru: Math.max(2, Math.round(T0.suru * 0.22)), tolt: Math.round((T0.tolt || 0) * 0.25), kartya: T0.kartya * 1.9, fuggony: Math.round((T0.fuggony || 0) * 0.4), csomo: T0.csomo && T0.csomo * 1.1 } : T0;
  const SEG = lod === 2 ? 3 : lod ? 4 : 7;
  const kereg = [], pos = [], nor = [], uv = [];
  const torzsH = T.torzs * (0.85 + R() * 0.3);
  const t0 = new THREE.Vector3(0, -0.1, 0), t1 = new THREE.Vector3((R() - 0.5) * 0.3, torzsH, (R() - 0.5) * 0.3);
  // ferde törzs (akác, fűz): a törzs teteje egy véletlen irányba kidől
  if (T.dol) { const a = R() * Math.PI * 2, k = T.dol * (0.4 + R() * 0.6); t1.x += Math.cos(a) * k; t1.z += Math.sin(a) * k; }
  // gyökérnyak: a törzs töve kiszélesedik (nem cső áll ki a földből)
  const t05 = t0.clone().lerp(t1, Math.min(0.22, 0.55 / torzsH));
  if (!T.nincsTorzs && lod < 2) ag(kereg, t0, t05, T.r * 1.8, T.r * 1.1, SEG);
  // villás törzs (akác): a törzs 55–70 %-ánál két, szétálló ágra válik; a főágak felváltva ezekből indulnak
  let villa = null;
  if (T.villa && R() < 0.8) {
    const f = t0.clone().lerp(t1, 0.55 + R() * 0.15), a = R() * Math.PI * 2, k = 0.55 + R() * 0.5;
    villa = [t1.clone().add(new THREE.Vector3(Math.cos(a) * k, 0.2, Math.sin(a) * k)), t1.clone().add(new THREE.Vector3(-Math.cos(a) * k * 0.8, -0.35, -Math.sin(a) * k * 0.8))];
    if (!T.nincsTorzs) ag(kereg, lod < 2 ? t05 : t0, f, T.r * 1.1, T.r * 0.9, SEG);
    for (const v of villa) ag(kereg, f, v, T.r * 0.72, T.r * 0.55, SEG);
  } else if (!T.nincsTorzs) ag(kereg, lod < 2 ? t05 : t0, t1, T.r * 1.1, T.r * 0.85, SEG);
  const VZ = T.vezer || 0, tTop = t1.clone().add(new THREE.Vector3((R() - 0.5) * 0.4, VZ, (R() - 0.5) * 0.4));
  if (VZ) { const mid = t1.clone().lerp(tTop, 0.5); ag(kereg, t1, mid, T.r * 0.85, T.r * 0.6, SEG); if (lod < 2) ag(kereg, mid, tTop, T.r * 0.6, T.r * 0.2, SEG); }
  const kozep = new THREE.Vector3(t1.x, VZ ? torzsH + VZ * 0.55 + T.hossz * 0.15 : torzsH + T.hossz * 0.75, t1.z);
  const vegek = [];
  const n = T.agak + (R() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const az = (i / n) * Math.PI * 2 + R() * 0.9 + i * 2.4 * (VZ ? 1 : 0), sz = T.szog * (0.75 + R() * 0.5);
    // vezérágas fánál az ág a törzs mentén indul (alulról felfelé), a csúcs felé rövidül (kup)
    const rel = VZ ? (i + R() * 0.8) / n * 0.85 : 0, o0 = VZ ? t1.clone().lerp(tTop, rel) : villa ? villa[i % 2] : t1;
    const L = T.hossz * (0.8 + R() * 0.4) * (1 - (T.kup || 0.3) * rel);
    const dir = new THREE.Vector3(Math.sin(sz) * Math.sin(az), Math.cos(sz), Math.sin(sz) * Math.cos(az));
    // két szakaszban, a második felfelé hajlik
    const m1 = o0.clone().addScaledVector(dir, L * 0.5);
    const dir2 = dir.clone().lerp(FEL, (T.felfele ?? 0.35) + R() * 0.2).normalize();
    const e1 = m1.clone().addScaledVector(dir2, L * 0.5);
    if (lod < 2 || (T.nincsTorzs && i === 0)) ag(kereg, o0, m1, T.r * (VZ ? 0.45 : 0.7), T.r * 0.3, SEG); if (!lod) ag(kereg, m1, e1, T.r * 0.45, T.r * 0.16, SEG);
    vegek.push([m1, e1, dir2]);
    // mellékágak
    for (let k = 0; k < (lod === 2 ? 0 : 2); k++) {
      const a = m1.clone().lerp(e1, 0.15 + R() * 0.5);
      const d = dir2.clone().add(new THREE.Vector3((R() - 0.5) * 1.4, R() * 0.4, (R() - 0.5) * 1.4)).normalize();
      const e = a.clone().addScaledVector(d, L * (0.3 + R() * 0.2));
      if (!lod) ag(kereg, a, e, T.r * 0.22, T.r * 0.08, 5);
      vegek.push([a, e, d]);
    }
  }
  // lomb: kártyák az ágak külső kétharmadán, sűrűbben a végeken
  for (const [a, e, d] of vegek) {
    if (T.csomo) {
      // akác: a lomb az ágvégeken különálló, lapított felhőcsomókban áll (köztük hézag, átlátszik az ég) — a csomó saját
      // középpontja adja a normált, így minden felhő maga is kerekre árnyalódik
      const c = e.clone().addScaledVector(d, 0.3), rk = T.csomo * (0.75 + R() * 0.5), db = Math.round(T.suru * (0.8 + R() * 0.5));
      for (let k = 0; k < db; k++) {
        const u = R() * 2 - 1, f = R() * Math.PI * 2, rr = Math.cbrt(R()), sq = Math.sqrt(1 - u * u);
        const p = c.clone().add(new THREE.Vector3(sq * Math.cos(f) * rk * rr, u * rk * 0.72 * rr, sq * Math.sin(f) * rk * rr));
        kartya(pos, nor, uv, p, p.clone().sub(c).setY(0).normalize().lerp(d, 0.3), T.kartya, false, c.clone().setY(c.y - rk * 0.4), R, T.cella);
      }
      continue;
    }
    const db = Math.round(T.suru * (0.7 + R() * 0.5) * (a.distanceTo(e) / T.hossz + 0.3));
    for (let k = 0; k < db; k++) {
      const t = 0.3 + 0.7 * Math.sqrt(R());
      const p = a.clone().lerp(e, t).add(new THREE.Vector3((R() - 0.5) * 0.5, (R() - 0.5) * 0.35, (R() - 0.5) * 0.5));
      const kd = p.clone().sub(kozep).setY(0).normalize().lerp(d, 0.5);
      kartya(pos, nor, uv, p, kd, T.kartya, R() < 0.45, kozep, R, T.cella);
    }
  }
  // fűz: a korona felső kupoláján lógó vessző-függönyök (kifelé néző lapok), a hosszuk a földig ér (0,4–0,9 m-re marad);
  // a kupola tetejét néhány fekvő kártya zárja
  if (T.fuggony) {
    for (let k = 0; k < T.fuggony; k++) {
      const u = 0.05 + 0.95 * Math.sqrt(R()), f = R() * Math.PI * 2, rr = 0.8 + 0.25 * R(), sq = Math.sqrt(1 - u * u);
      const nd = new THREE.Vector3(sq * Math.cos(f), u, sq * Math.sin(f));
      const p = kozep.clone().add(new THREE.Vector3(nd.x * T.kr[0] * rr, nd.y * T.kr[1] * rr, nd.z * T.kr[0] * rr));
      const hossz = Math.max(1.2, (p.y - 0.4 - R() * 0.5) * (0.55 + 0.4 * (1 - u) + R() * 0.15));
      kartya(pos, nor, uv, p, nd.clone().setY(0).normalize(), T.kartya * (lod ? 1.3 : 1), false, kozep, R, T.cella, hossz);
    }
    for (let k = 0; k < Math.round(T.fuggony * 0.2); k++) {
      const f = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.8;
      const p = kozep.clone().add(new THREE.Vector3(Math.cos(f) * T.kr[0] * rr, T.kr[1] * (0.85 - rr * 0.4), Math.sin(f) * T.kr[0] * rr));
      kartya(pos, nor, uv, p, new THREE.Vector3(Math.cos(f), 0, Math.sin(f)), T.kartya * 1.3, false, kozep, R, T.cella);
    }
  }
  // töltőkártyák: a korona-ellipszoid külső héjában (tömör, kerek lombtömeg, nem ágvégi pamacsok)
  if (T.tolt) for (let k = 0; k < T.tolt; k++) {
    const u = R() * 2 - 1, f = R() * Math.PI * 2, rr = 0.55 + 0.45 * Math.sqrt(R()), sq = Math.sqrt(1 - u * u);
    const nd = new THREE.Vector3(sq * Math.cos(f), u, sq * Math.sin(f));
    const p = kozep.clone().add(new THREE.Vector3(nd.x * T.kr[0] * rr, nd.y * T.kr[1] * rr, nd.z * T.kr[0] * rr));
    if (p.y < torzsH * 0.9) continue;
    kartya(pos, nor, uv, p, nd.clone().setY(0).normalize(), T.kartya, R() < 0.45, kozep, R, T.cella);
  }
  const lomb = new THREE.BufferGeometry();
  lomb.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lomb.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  lomb.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  lomb.computeBoundingSphere();
  const kg = mergeGeometries(kereg, false); kg.computeBoundingSphere();
  for (const g of kereg) g.dispose();
  return { kereg: kg, lomb, magas: kozep.y + T.hossz * 0.6, korona: kozep, tipus: o.tipus || 'szilva', szin: T.szin };
}

/** Egy fa csoportként (a talppontja a csoport origója: a rázás innen forgat). */
export function faCsoport(F) {
  const { kereg, lomb } = faAnyagok();
  const g = new THREE.Group(); g.name = 'fa5';
  const k = new THREE.Mesh(F.kereg, kereg), l = new THREE.Mesh(F.lomb, lomb);
  k.castShadow = l.castShadow = true; k.receiveShadow = l.receiveShadow = true;
  g.add(k, l);
  return g;
}

/** Sok fa példányosítva: lista [[x, y, z, s, ry]], változatonként egy InstancedMesh-pár. Visszaad: [mesh…] */
export function faPeldanyok(valtozatok, lista, parent) {
  const { kereg, lomb } = faAnyagok(), out = [];
  const per = valtozatok.map(() => []);
  lista.forEach((p, i) => per[i % valtozatok.length].push(p));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  valtozatok.forEach((F, vi) => {
    const L = per[vi]; if (!L.length) return;
    for (const [geo, mat] of [[F.kereg, kereg], [F.lomb, lomb]]) {
      const im = new THREE.InstancedMesh(geo, mat, L.length);
      L.forEach(([x, y, z, sc, ry], i) => im.setMatrixAt(i, m.compose(v.set(x, y, z), q.setFromAxisAngle(FEL, ry), s.setScalar(sc))));
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      im.castShadow = true; im.receiveShadow = true; im.name = 'fa5-peldany';
      parent.add(im); out.push(im);
    }
  });
  return out;
}
