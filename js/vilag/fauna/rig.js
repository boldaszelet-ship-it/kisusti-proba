// Kisüsti — állatok: csontvázas, egyhálós test (2026-11-28). Minden állat EGY SkinnedMesh (egy rajzhívás + árnyék): a
// részek (orsó-törzs, elvékonyodó cső-végtag, gömb-ízület, fül, szarv, toll) egy geometriába vonva, csúcsonként csont-
// súllyal (a törzs a medence és a mellkas közt, a nyak a mellkas és a fej közt simán hajlik). A fajonkénti geometria közös,
// a csontváz példányonként saját. A szőr/toll a közös anyag shaderében: szálirányú zaj (rövid szőr, hosszú szőr, gyapjú,
// toll), bársonyos peremfény (a szőr pihés körvonala), a sima felületek (szem, orr, pata, csőr, szarv) fényesebbek.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- szőr-anyag
// aFur: 0 sima (bőr, pata, szarv), 1 rövid szőr, 2 hosszú szőr, 3 toll, 4 nedves/fényes (szem, orr, csőrhegy)
let _anyag = null;
export function szorAnyag() {
  if (_anyag) return _anyag;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFur; varying float vFur; varying vec3 vNyug;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = aFur; vNyug = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vFur; varying vec3 vNyug;
float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float fz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float szal = 0.5;
if (vFur > 0.5 && vFur < 3.5) {
  vec3 q = vNyug;
  if (vFur < 1.5) szal = fz(vec3(q.x * 140.0, q.y * 140.0, q.z * 22.0)) * 0.6 + fz(q * 31.0) * 0.4;            // rövid szőr: finom szálak hosszában
  else if (vFur < 2.5) szal = fz(vec3(q.x * 60.0, q.y * 13.0, q.z * 60.0)) * 0.55 + fz(vec3(q.x * 18.0, q.y * 5.0, q.z * 18.0)) * 0.45;   // hosszú szőr: lelógó tincsek
  else { vec2 s = vec2(q.z * 34.0, q.y * 48.0 + q.x * 20.0); vec2 c = fract(s) - 0.5; szal = smoothstep(0.55, 0.15, length(c * vec2(1.0, 1.6))) * 0.7 + fz(q * 90.0) * 0.3; }   // toll: pikkelyes tollsorok
  diffuseColor.rgb *= mix(0.74, 1.14, szal);
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (vFur > 3.5) roughnessFactor = 0.18; else if (vFur < 0.5) roughnessFactor = 0.62; else roughnessFactor = mix(0.82, 0.97, szal);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vFur > 0.5 && vFur < 3.5) {
  float perem = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * pow(perem, 2.6) * (vFur > 2.5 ? 0.16 : 0.3) * (0.6 + 0.8 * szal);   // pihés körvonal
}`);
  };
  m.customProgramCacheKey = () => 'kisusti-szor-1';
  _anyag = m;
  return m;
}

// ---------------------------------------------------------------- alakok
/** Orsó (törzs, fej, pofa): a +z tengely mentén, a hossz −h/2…h/2; r(t) a sugár (t: 0 hátul … 1 elöl), sy a függőleges
 *  nyújtás, dy(t) a középvonal emelése (a has lelóg, a mar kiemelkedik). */
export function orso(h, r, { sy = 1, sx = 1, dy = null, seg = 18, rad = 14, veg = 2.6 } = {}) {
  const P = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, z = -h / 2 + t * h, kap = veg ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), veg)), 1 / veg) : 1, rr = Math.max(1e-4, r(t) * kap), y0 = dy ? dy(t) : 0;
    for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2; P.push(Math.cos(a) * rr * sx, y0 + Math.sin(a) * rr * sy, z); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
/** Elvékonyodó cső pontsoron át (végtag, nyak, farok, szarv): pts [[x,y,z]…], r(t) a sugár; a két vége gömbsüveg. */
export function cso(pts, r, { rad = 10, seg = null, lapit = 1 } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const n = seg ?? Math.max(4, pts.length * 4);
  const fr = cv.computeFrenetFrames(n, false);
  const P = [], I = [];
  const tt = i => i / n;
  for (let i = 0; i <= n; i++) {
    const c = cv.getPointAt(tt(i)), N = fr.normals[i], B = fr.binormals[i], rr = Math.max(1e-4, r(tt(i)));
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2, ca = Math.cos(a) * rr, sa = Math.sin(a) * rr * lapit;
      P.push(c.x + N.x * ca + B.x * sa, c.y + N.y * ca + B.y * sa, c.z + N.z * ca + B.z * sa);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const vegek = [cv.getPointAt(0), cv.getPointAt(1)];
  const s0 = new THREE.SphereGeometry(Math.max(1e-3, r(0)), rad, 6); s0.translate(vegek[0].x, vegek[0].y, vegek[0].z);
  const s1 = new THREE.SphereGeometry(Math.max(1e-3, r(1)), rad, 6); s1.translate(vegek[1].x, vegek[1].y, vegek[1].z);
  for (const s of [s0, s1]) s.deleteAttribute('uv');
  return mergeGeometries([g, s0, s1]);
}
export const gomb = (r, w = 14, h = 10) => { const g = new THREE.SphereGeometry(r, w, h); g.deleteAttribute('uv'); return g; };
export const kup = (r, h, s = 10) => { const g = new THREE.ConeGeometry(r, h, s, 1); g.deleteAttribute('uv'); return g; };
export const henger = (r1, r2, h, s = 10) => { const g = new THREE.CylinderGeometry(r1, r2, h, s, 1); g.deleteAttribute('uv'); return g; };
/** Lapos levél-alak (fül, toll, farktoll): a hossza +y, szélessége x, vastagsága z; ív: hátrahajlás. */
export function level(h, w, { vast = 0.01, iv = 0, seg = 6 } = {}) {
  const g = new THREE.SphereGeometry(0.5, 10, seg * 2); g.deleteAttribute('uv');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i);
    const t = y;   // 0 tő … 1 hegy
    x *= w * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * 1.1; z *= vast * 2; y *= h;
    z += iv * t * t * h;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- építés
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Vector3();
/**
 * def: { csontok: [[név, szülő|null, [x,y,z]]…], reszek: [{ g, b (csont neve) | s (fn (p, n) → [[csont, súly]…]), c (hex | fn (p, n) → hex),
 *        f (szőr-kód), p, r, sc }] } — a p/r/sc a rész elhelyezése (modell-tér, +z előre, +y fel).
 * Vissza: { geo, csontok } (a csontok világ-nyugalmi helye a példányosításhoz).
 */
export function epitGeo(def) {
  const idx = new Map(def.csontok.map((c, i) => [c[0], i]));
  const gs = [];
  const CSAK = globalThis.__faunaCsak;   // hibakeresés: csak ezek a részek (indexek)
  for (const [ri, R] of def.reszek.entries()) {
    if (CSAK && !CSAK.includes(ri)) continue;
    const g = R.g.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (R.p || R.r || R.sc || R.bazis) {
      if (R.bazis) _q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...R.bazis.map(v => new THREE.Vector3(...v))));
      else { _e.set(...(R.r || [0, 0, 0])); _q.setFromEuler(_e); }
      _m.compose(_v.set(...(R.p || [0, 0, 0])), _q, _s.set(...(R.sc || [1, 1, 1])));
      g.applyMatrix4(_m);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, n = P.count;
    const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fur = new Float32Array(n);
    const pp = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      pp.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i);
      const c = typeof R.c === 'function' ? R.c(pp, _n) : R.c;
      _c.set(c); col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      fur[i] = typeof R.f === 'function' ? R.f(pp) : (R.f ?? 1);
      let s = R.s ? R.s(pp, _n) : [[R.b, 1]];
      let tot = 0; s = s.filter(x => x[1] > 1e-4).slice(0, 4); for (const x of s) tot += x[1];
      for (let k = 0; k < 4; k++) {
        const x = s[k];
        si[i * 4 + k] = x ? (idx.get(x[0]) ?? 0) : 0; sw[i * 4 + k] = x ? x[1] / tot : 0;
        if (x && !idx.has(x[0])) throw new Error('ismeretlen csont: ' + x[0]);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
    gs.push(g.index ? g : g.toNonIndexed());
  }
  // mind indexelt legyen (a mergeGeometries egyformát vár)
  const geo = mergeGeometries(gs.map(g => { if (!g.index) { const a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(i); g.setIndex(a); } return g; }));
  geo.computeBoundingSphere();
  return { geo, csontok: def.csontok };
}

/** Példány: saját csontváz a közös geometriához. Vissza: { mesh, b: {név: Bone}, rest: {név: Vector3} }. */
export function peldany(G, anyag = szorAnyag()) {
  const bones = [], b = {}, rest = {};
  const vilag = new Map();
  for (const [nev, sz, p] of G.csontok) {
    const bone = new THREE.Bone(); bone.name = nev;
    const pw = new THREE.Vector3(...p); vilag.set(nev, pw);
    if (sz) { bone.position.copy(pw).sub(vilag.get(sz)); b[sz].add(bone); } else bone.position.copy(pw);
    bones.push(bone); b[nev] = bone; rest[nev] = bone.position.clone();
  }
  const mesh = new THREE.SkinnedMesh(G.geo, anyag);
  mesh.add(bones[0]); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  mesh.castShadow = true; mesh.receiveShadow = true;
  // a fekvő / futó póz is beleférjen (a nyugalmi gömb kétszerese)
  mesh.boundingSphere = G.geo.boundingSphere.clone(); mesh.boundingSphere.radius *= 2.2;
  return { mesh, b, rest };
}

// ---------------------------------------------------------------- súly-segédek
/** Simított átmenet két csont közt a z (vagy más) tengely mentén: a…b közt a-ról b-re. */
export const atmenet = (c1, c2, a, b, ax = 'z') => p => { const t = THREE.MathUtils.clamp((p[ax] - a) / (b - a), 0, 1), s = t * t * (3 - 2 * t); return [[c1, 1 - s], [c2, s]]; };
/** Szín-segéd: hát → has átmenet (a has világosabb), opcionális foltokkal (zaj a nyugalmi helyen). */
export function szorSzin({ hat, has, hatar = 0.4, lagy = 0.12, y0 = 0, y1 = 1, folt = null, foltSzin = null, foltSkala = 7, foltKuszob = 0.62, extra = null }) {
  const ch = new THREE.Color(hat), cb = new THREE.Color(has), cf = foltSzin != null ? new THREE.Color(foltSzin) : null, o = new THREE.Color();
  return (p, n) => {
    const t = THREE.MathUtils.clamp((p.y - y0) / (y1 - y0), 0, 1);
    const u = THREE.MathUtils.smoothstep(0.5 * t + 0.25 * (n.y + 1), hatar - lagy, hatar + lagy);   // a has: alul és lefelé néző felület
    o.copy(cb).lerp(ch, u);
    if (cf && folt !== false) {
      const z = zaj3(p.x * foltSkala, p.y * foltSkala, p.z * foltSkala) * 0.65 + zaj3(p.x * foltSkala * 2.3 + 7, p.y * foltSkala * 2.3, p.z * foltSkala * 2.3) * 0.35;
      if (z > foltKuszob && (typeof folt !== 'function' || folt(p))) o.copy(cf);
    }
    if (extra) extra(p, n, o);
    return o.getHex();
  };
}
function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
export function zaj3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v),
    L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w);
}
