// Kisüsti — v9, a Kedd kellékei (js/tortenet/kedd.js használja): a kés (a kézben és a deszkán), a disznó a szalmán (a
// pörzsölés után, oldalt fekve), a pörzsölő (szalmaágy és láng), az oszlop a kötéllel, a fűnyíró, nagyapa befőttesüvege a
// pénzzel, a zsák (ami a kútba megy), a kolbászkarika. Saját geometria (a fauna orsó/cső alakjaival), csúcsszínnel.
import * as THREE from 'three';
import { orso, cso, gomb, henger } from '../vilag/fauna/rig.js';
import { vaszon, rnd } from '../../models/jarmuvek/alap.js';

const M = (color, rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const _c = new THREE.Color();
/** Zajos csúcsszín: alap → folt a hash-zaj szerint (a perzselt bőr, a koszos festék). */
function szinez(g, alap, folt, k = 0.5, skala = 9, seed = 1) {
  const P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), a = new THREE.Color(alap), b = new THREE.Color(folt);
  const h = (x, y, z) => { const s = Math.sin(x * 12.9898 * skala + y * 78.233 * skala + z * 37.719 * skala + seed) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const z1 = (h(Math.round(x * skala), Math.round(y * skala), Math.round(z * skala)) + h(x, y, z) * 0.35) / 1.35;
    _c.copy(a).lerp(b, Math.max(0, Math.min(1, (z1 - (1 - k)) * 2.2)));
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ------------------------------------------------------------------ kés
/** A böllérkés: fanyél sárgaréz szegecsekkel, széles, hegyes penge. A penge a +y felé (mint a fejsze nyele). */
function kesGeo() {
  const g = new THREE.Group();
  const nyel = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.12, 0.016), M(0x5a3a22, 0.7)); nyel.position.y = 0.0; g.add(nyel);
  for (const y of [-0.035, 0.0, 0.035]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.018, 8), M(0xc8a050, 0.35, 0.8)); s.rotation.x = Math.PI / 2; s.position.y = y; g.add(s); }
  const sh = new THREE.Shape(); sh.moveTo(-0.013, 0); sh.lineTo(0.016, 0); sh.lineTo(0.017, 0.13); sh.quadraticCurveTo(0.012, 0.19, -0.013, 0.215); sh.lineTo(-0.013, 0);
  const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.0025, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0012, bevelSegments: 1 });
  pg.translate(0, 0.06, -0.00125);
  // a 0,95-ös fém env map nélkül feketének látszott (kép, 2026-12-12): világosabb, kevésbé fémes acél
  const penge = new THREE.Mesh(pg, M(0xd4d8dc, 0.28, 0.55)); penge.rotation.y = Math.PI / 2; penge.name = 'penge'; g.add(penge);
  const vas = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.02), M(0x8a8a86, 0.4, 0.9)); vas.position.y = 0.062; g.add(vas);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}
export function kesObj() { const g = kesGeo(); g.name = 'kellek:kes'; return g; }
/** A kézi tárgy (kezek/targyak.js: regisztral('kes', …)): a nyelét markolja, a penge előre-fel. */
export function kesKezben() { const g = new THREE.Group(), k = kesGeo(); k.scale.setScalar(0.85); g.add(k); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }

// ------------------------------------------------------------------ a disznó (oldalt fekve, perzselve és kapargatva)
/** A leölt, megpörzsölt disznó a szalmán: oldalt fekszik, a lábai kinyújtva. Origó a talajon a törzs alatt; a feje +z. */
export function disznoTetem() {
  const g = new THREE.Group(); g.name = 'kellek:diszno';
  const bor = 0xe2b29a, perzselt = 0x5a3a28;
  const anyag = M(0xffffff, 0.62, 0, { vertexColors: true });
  // a geometriát állva építjük (y fel, +z elöl), aztán az egészet az oldalára döntjük
  const a = new THREE.Group(); g.add(a);
  const torzs = szinez(orso(1.12, t => 0.25 + 0.06 * Math.sin(Math.PI * t) - 0.03 * t, { sy: 1.08, sx: 0.96, dy: t => -0.03 * Math.sin(Math.PI * t), veg: 3.2 }), bor, perzselt, 0.42, 7, 3);
  const T = new THREE.Mesh(torzs, anyag); T.position.set(0, 0.55, 0); a.add(T);
  const fej = szinez(orso(0.42, t => 0.17 - 0.07 * t, { sy: 1.0, sx: 0.9, veg: 2.2 }), bor, perzselt, 0.35, 11, 5);
  const F = new THREE.Mesh(fej, anyag); F.position.set(0, 0.56, 0.66); F.rotation.x = 0.22; a.add(F);
  // orrkorong (ormány) és két orrlyuk
  const orr = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.06, 18), M(0xd88f84, 0.55)); orr.rotation.x = Math.PI / 2 + 0.22; orr.position.set(0, 0.5, 0.88); a.add(orr);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(gomb(0.014, 8, 6), M(0x3a1c18, 0.9)); l.position.set(s * 0.024, 0.5, 0.915); a.add(l); }
  // a fül előre lóg (sertés), behunyt szem (csík)
  for (const s of [-1, 1]) {
    const fg = new THREE.ConeGeometry(0.075, 0.17, 3, 1); fg.scale(1, 1, 0.25);
    const ful = new THREE.Mesh(fg, M(0xd2a08a, 0.6, 0, { side: THREE.DoubleSide })); ful.position.set(s * 0.1, 0.7, 0.62); ful.rotation.set(1.2, s * 0.3, s * 0.5); a.add(ful);
    const szem = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.005, 0.008), M(0x2a1a14, 0.9)); szem.position.set(s * 0.115, 0.62, 0.74); szem.rotation.y = s * 0.6; a.add(szem);
  }
  // lábak: rövid, csülökben végződő csövek
  const lab = (x, z) => { const l = new THREE.Mesh(szinez(cso([[0, 0.42, 0], [0, 0.22, 0.01], [0, 0.05, 0.02]], t => 0.075 - 0.03 * t, { rad: 8 }), bor, perzselt, 0.5, 13, x * 10 + z), anyag); l.position.set(x, 0, z); a.add(l);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.05, 8), M(0x3a2a22, 0.6)); p.position.set(x, 0.03, z + 0.02); a.add(p); };
  lab(0.13, 0.32); lab(-0.13, 0.32); lab(0.13, -0.36); lab(-0.13, -0.36);
  // kunkori farok
  const f = new THREE.Mesh(cso([[0, 0.62, -0.55], [0.04, 0.66, -0.62], [0.0, 0.7, -0.64], [-0.03, 0.66, -0.6]], () => 0.012, { rad: 6 }), M(0xd2a08a, 0.6)); a.add(f);
  // a nyakon a szúrás (sötét seb, alvadt vér)
  const seb = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), M(0x5a0d0a, 0.35, 0, { side: THREE.DoubleSide })); seb.position.set(0.12, 0.42, 0.48); seb.rotation.y = 1.2; a.add(seb);
  // az oldalára döntve (a bal oldalán fekszik), a lábak kinyúlnak
  a.rotation.z = Math.PI / 2; a.position.set(0.3, 0, 0);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ------------------------------------------------------------------ pörzsölő: szalmaágy, rajta láng
let SZALMA_M = null;
function szalmaAnyag() {
  if (SZALMA_M) return SZALMA_M;
  const t = vaszon(256, 256, (c, w, h) => {
    c.fillStyle = '#a88a4a'; c.fillRect(0, 0, w, h);
    const R = rnd(23);
    for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, l = 10 + R() * 30, a = R() * Math.PI; const v = 140 + R() * 90 | 0;
      c.strokeStyle = `rgba(${v},${v * 0.82 | 0},${v * 0.45 | 0},0.9)`; c.lineWidth = 1 + R() * 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    c.fillStyle = 'rgba(30,20,10,0.35)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(R() * w, R() * h, 4 + R() * 14, 0, 7); c.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  SZALMA_M = M(0xffffff, 0.95, 0, { map: t });
  return SZALMA_M;
}
/** n pontrészecske egy rajzhívásban: pozíció, szín, alfa, méret (m) attribútummal; a pontméret a kamera fov-jából és a
 *  rajzfelület magasságából (a méret világ-méterben, mint egy Sprite-nál). */
function reszecskek(n, tex, additiv) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('szin', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('alfa', new THREE.BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('meret', new THREE.BufferAttribute(new Float32Array(n), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, skala: { value: 800 } },
    vertexShader: 'attribute vec3 szin; attribute float alfa; attribute float meret; uniform float skala; varying vec3 vSzin; varying float vAlfa;\n'
      + 'void main() { vSzin = szin; vAlfa = alfa; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = meret * skala / max(0.05, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vSzin; varying float vAlfa;\n'
      + 'void main() { vec4 t = texture2D(map, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)); gl_FragColor = vec4(vSzin * t.rgb, t.a * vAlfa);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: additiv ? THREE.AdditiveBlending : THREE.NormalBlending });
  const p = new THREE.Points(geo, mat); p.frustumCulled = false;
  const _m = new THREE.Vector2();
  p.onBeforeRender = (r, sc, cam) => { r.getDrawingBufferSize(_m); mat.uniforms.skala.value = _m.y / (2 * Math.tan((cam.fov || 50) * Math.PI / 360)); };
  return p;
}
/** A láng-részecske textúrája: lágy, középen fehéres folt (radiális átmenet). */
let LANG_T = null, FUST_T = null;
function langTextura() {
  if (LANG_T) return LANG_T;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.translate(32, 0); x.scale(0.72, 1); x.translate(-32, 0);   // nyúlánk nyelv (a pont-sprite négyzetes)
  const g = x.createRadialGradient(32, 38, 0, 32, 38, 28); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.25, 'rgba(255,230,160,0.85)'); g.addColorStop(0.6, 'rgba(255,150,60,0.35)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  LANG_T = new THREE.CanvasTexture(c); LANG_T.colorSpace = THREE.SRGBColorSpace; return LANG_T;
}
function fustTextura() {
  if (FUST_T) return FUST_T;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  FUST_T = new THREE.CanvasTexture(c); return FUST_T;
}
/** A pörzsölő: lapos, kócos szalmaágy (2,2 × 1,4 m), a szélén elszenesedett szalma, a tetején lángnyelvek (userData.lang:
 *  ki-be kapcsolható; update(dt) lobogtat), és egy kis füst. Origó a talajon, középen. */
export function porzsolo() {
  const g = new THREE.Group(); g.name = 'kellek:porzsolo';
  const R = rnd(31);
  const ag = new THREE.Mesh(szinez((() => { const b = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2); b.scale(1.15, 0.16, 0.75);
    const P = b.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) * (0.75 + R() * 0.5)); b.computeVertexNormals(); return b; })(), 0xffffff, 0x3a2a1a, 0.25, 5, 7), M(0xffffff, 0.95, 0, { map: szalmaAnyag().map, vertexColors: true }));
  ag.receiveShadow = true; g.add(ag);
  // kiálló szalmaszálak a szélén
  const szal = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.004, 0.22), M(0xc8a860, 0.9), 140), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 140; i++) { const a = R() * Math.PI * 2, r = 0.8 + R() * 0.3; e.set((R() - 0.5) * 0.6, a + (R() - 0.5), (R() - 0.5) * 0.4); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.cos(a) * r * 1.15, 0.03 + R() * 0.08, Math.sin(a) * r * 0.75), q, new THREE.Vector3(1, 1, 0.6 + R())); szal.setMatrixAt(i, m4); }
  g.add(szal);
  // láng: lágy, additív részecskék (sárgából vörösbe, fölfelé szállva fogynak), fölöttük füst — a kemény kúpok helyett
  // (képpel ellenőrizve 2026-12-12: a kúp-láng kristálynak látszott)
  const lang = new THREE.Group(); lang.name = 'lang';
  // két rajzhívás: a láng (additív) és a füst egy-egy THREE.Points (a 44 külön Sprite 44 rajzhívás volt — fps_ab, 2026-12-12)
  const NL = 34, NF = 10;
  const langP = reszecskek(NL, langTextura(), true), fustP = reszecskek(NF, fustTextura(), false);
  lang.add(langP, fustP);
  const L = Array.from({ length: NL }, () => ({ ph: R(), el: 0.55 + R() * 0.5, m: 0.45 + R() * 0.5 })), F = Array.from({ length: NF }, () => ({ ph: R(), el: 2.6 + R() * 1.4 }));
  const uj = (U, szel) => { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * szel; U.x = Math.cos(a) * r * 1.05; U.z = Math.sin(a) * r * 0.62; U.dx = (R() - 0.5) * 0.25; };
  for (const U of L) uj(U, 0.95); for (const U of F) uj(U, 0.6);
  const feny = new THREE.PointLight(0xff8a3a, 3.2, 7, 1.6); feny.position.y = 0.6; lang.add(feny);
  g.add(lang);
  g.userData.lang = lang;
  let t = 0; const c = new THREE.Color(), SARGA = new THREE.Color(0xfff0b0), NARANCS = new THREE.Color(0xff8a20), VOROS = new THREE.Color(0xb02808), FUST = new THREE.Color(0x6a645e);
  g.userData.update = dt => {
    if (!lang.visible) return; t += dt;
    { const A = langP.geometry.attributes;
      L.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, 0.95); U.f = Math.floor(f);
        A.position.setXYZ(i, U.x + U.dx * u + Math.sin(t * 7 + U.ph * 9) * 0.03 * u, 0.08 + u * (0.35 + U.m * 0.55), U.z);
        A.meret.setX(i, (0.38 + U.m * 0.3) * (1 - u * 0.65) * 1.2);
        c.copy(SARGA).lerp(NARANCS, Math.min(1, u * 1.6)); if (u > 0.6) c.lerp(VOROS, (u - 0.6) / 0.4); A.szin.setXYZ(i, c.r, c.g, c.b);
        A.alfa.setX(i, Math.min(1, u * 8) * (1 - u) * 0.95);
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    { const A = fustP.geometry.attributes;
      F.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, 0.6); U.f = Math.floor(f);
        A.position.setXYZ(i, U.x + u * 0.5, 0.7 + u * 2.4, U.z + u * 0.2);
        A.meret.setX(i, 0.5 + u * 1.4); A.szin.setXYZ(i, FUST.r, FUST.g, FUST.b);
        A.alfa.setX(i, Math.min(1, u * 5) * (1 - u) * 0.22);
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    feny.intensity = 2.6 + Math.sin(t * 13) * 0.6 + Math.sin(t * 31) * 0.3;
  };
  return g;
}

// ------------------------------------------------------------------ oszlop és kötél
/** Kerítésoszlop (akác, 1,7 m), rajta kötéltekercs derékmagasságban (userData.kotel: elrejthető, ha elvágod). */
export function oszlop() {
  const g = new THREE.Group(); g.name = 'kellek:oszlop';
  const o = new THREE.Mesh(szinez(new THREE.CylinderGeometry(0.075, 0.09, 1.75, 9), 0x6a5038, 0x3a2a1c, 0.4, 14, 9), M(0xffffff, 0.92, 0, { vertexColors: true })); o.position.y = 0.875; o.castShadow = true; g.add(o);
  const kotel = new THREE.Group(); kotel.name = 'kotel';
  const km = M(0xb89a62, 0.95);
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.1 + i * 0.004, 0.012, 6, 18), km); t.rotation.x = Math.PI / 2 + (i - 1) * 0.12; t.position.y = 0.95 + i * 0.035; kotel.add(t); }
  g.add(kotel); g.userData.kotel = kotel;
  return g;
}

// ------------------------------------------------------------------ fűnyíró
/** Régi, kopott zöld benzines fűnyíró (a fogantyú hátra), origó a talajon; +z előre. */
export function funyiro() {
  const g = new THREE.Group(); g.name = 'kellek:funyiro';
  const fest = M(0x3f6a3a, 0.6, 0.2), rozsda = M(0x6a3a22, 0.9, 0.3), fekete = M(0x1c1c1c, 0.8), fem = M(0x9a9a98, 0.4, 0.85);
  const hk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.12, 22), fest); hk.position.y = 0.16; g.add(hk);
  const pr = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.012, 6, 22), rozsda); pr.rotation.x = Math.PI / 2; pr.position.y = 0.11; g.add(pr);
  const mot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), fekete); mot.position.set(0, 0.3, 0.02); g.add(mot);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), M(0xb02a1e, 0.5, 0.1)); tank.rotation.z = Math.PI / 2; tank.position.set(0, 0.42, 0.04); g.add(tank);
  for (const [x, z] of [[0.24, 0.2], [-0.24, 0.2], [0.24, -0.2], [-0.24, -0.2]]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14), fekete); k.rotation.z = Math.PI / 2; k.position.set(x, 0.075, z); g.add(k); }
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), fem); r.position.set(s * 0.17, 0.58, -0.5); r.rotation.x = -0.92; g.add(r); }
  const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.4, 8), fekete); fog.rotation.z = Math.PI / 2; fog.position.set(0, 0.97, -0.81); g.add(fog);
  const zsak = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.32), M(0x5a5a4a, 0.95)); zsak.position.set(0, 0.28, -0.36); zsak.rotation.x = 0.3; g.add(zsak);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ------------------------------------------------------------------ befőttesüveg pénzzel
/** Uborkásüveg (3 l), benne összetekert ezresek és tízezresek, gumival; rozsdás csavaros fedő. Origó a talpán. */
export function befottesUveg() {
  const g = new THREE.Group(); g.name = 'kellek:befottes';
  const P = [[0, 0], [0.08, 0], [0.092, 0.012], [0.095, 0.2], [0.085, 0.235], [0.07, 0.25], [0.07, 0.27]].map(([a, b]) => new THREE.Vector2(a, b));
  const u = new THREE.Mesh(new THREE.LatheGeometry(P, 24), M(0xd8e8e0, 0.05, 0, { transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide })); u.renderOrder = 2; g.add(u);
  const f = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.03, 20), M(0x8a5a2a, 0.6, 0.6)); f.position.y = 0.282; g.add(f);
  const R = rnd(41);
  for (let i = 0; i < 9; i++) {
    const zold = i % 3 !== 0, r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.15, 10), M(zold ? 0x7a9a8a : 0xb0a0c8, 0.85));
    const a = i / 9 * Math.PI * 2 + R(), d = i === 0 ? 0 : 0.045 + R() * 0.02; r.position.set(Math.cos(a) * d, 0.085 + (i > 6 ? 0.12 : 0), Math.sin(a) * d); r.rotation.set((R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4); g.add(r);
    const gu = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.003, 4, 12), M(0xb03020, 0.7)); gu.rotation.x = Math.PI / 2; gu.position.copy(r.position); g.add(gu);
  }
  return g;
}

// ------------------------------------------------------------------ kolbászkarika és zsák
export function kolbasz() {
  const g = new THREE.Group(); g.name = 'kellek:kolbasz';
  // nyitott karika (a két vég madzaggal), csomós vastagság, sötétpiros–barna bél, zsírfoltokkal (a zárt tórusz karikának látszott)
  const R = 0.105, n = 40, pts = [];
  for (let i = 0; i <= n; i++) { const t = 0.12 + i / n * (Math.PI * 2 - 0.24); pts.push(new THREE.Vector3(Math.cos(t) * R, 0, Math.sin(t) * R)); }
  const ut = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(ut, 60, 0.024, 10, false);
  const P = geo.attributes.position, N = geo.attributes.normal;
  for (let i = 0; i < P.count; i++) { const k = Math.floor(i / 11) / 60, d = 1 + 0.12 * Math.sin(k * 60 * 0.9) + 0.06 * Math.sin(k * 151); P.setXYZ(i, P.getX(i) + N.getX(i) * 0.024 * (d - 1), P.getY(i) + N.getY(i) * 0.024 * (d - 1), P.getZ(i) + N.getZ(i) * 0.024 * (d - 1)); }
  geo.computeVertexNormals(); szinez(geo, 0x7a2416, 0xc89070, 0.18, 40, 17);
  const k = new THREE.Mesh(geo, M(0xffffff, 0.42, 0, { vertexColors: true })); k.position.y = 0.024; g.add(k);
  for (const t of [0.12, Math.PI * 2 - 0.12]) {
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), M(0x6a1e12, 0.5)); v.position.set(Math.cos(t) * R, 0.024, Math.sin(t) * R); g.add(v);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.07, 4), M(0xd8d0b0, 0.9)); m.position.set(Math.cos(t) * (R + 0.03), 0.03, Math.sin(t) * (R + 0.03)); m.rotation.z = Math.PI / 2; m.rotation.y = -t; g.add(m);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
/** Kenderzsák-szövet: sűrű vetülék–lánc rács, egyenetlen szálvastagsággal. */
let KENDER_T = null;
function kenderTextura() {
  if (KENDER_T) return KENDER_T;
  KENDER_T = vaszon(128, 128, (c, w, h) => {
    c.fillStyle = '#b8a07a'; c.fillRect(0, 0, w, h);
    const R = rnd(7);
    for (let y = 0; y < h; y += 4) { c.fillStyle = `rgba(90,70,45,${0.25 + R() * 0.2})`; c.fillRect(0, y, w, 1.6); }
    for (let x = 0; x < w; x += 4) { c.fillStyle = `rgba(240,225,190,${0.18 + R() * 0.15})`; c.fillRect(x, 0, 1.4, h); }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(60,45,30,${R() * 0.25})`; c.fillRect(R() * w, R() * h, 1 + R() * 3, 1); }
  });
  KENDER_T.wrapS = KENDER_T.wrapT = THREE.RepeatWrapping; KENDER_T.repeat.set(6, 3);
  return KENDER_T;
}
/** Kenderzsák, emberformán teli (hosszú, csomós); a száján madzag. Origó a talajon; +z a hossza. */
export function zsak() {
  const g = new THREE.Group(); g.name = 'kellek:zsak';
  const geo = orso(1.55, t => 0.2 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23), { sy: 0.7, sx: 1.0, veg: 4, seg: 24, rad: 14 });
  szinez(geo, 0xf2e6cc, 0xb8a684, 0.45, 8, 11);   // a kender-textúra szorozza: világos alap
  const z = new THREE.Mesh(geo, M(0xffffff, 0.98, 0, { vertexColors: true, map: kenderTextura() })); z.position.y = 0.15; z.castShadow = true; g.add(z);
  const foltok = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), M(0x4a1210, 0.6, 0, { transparent: true, opacity: 0.85 })); foltok.position.set(0.17, 0.2, 0.35); foltok.rotation.y = Math.PI / 2; g.add(foltok);
  const madzag = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14), M(0x8a7a5a, 0.9)); madzag.position.set(0, 0.15, 0.74); g.add(madzag);
  const fules = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 8, 1, true), M(0xa8906a, 0.98, 0, { side: THREE.DoubleSide, map: kenderTextura() })); fules.rotation.x = Math.PI / 2; fules.position.set(0, 0.15, 0.84); g.add(fules);   // a kötés fölötti szövet
  return g;
}
/** Asztal a deszkán (két bak, egy deszkalap): a disznóvágás munkaasztala. */
export function deszkaAsztal() {
  const g = new THREE.Group(); g.name = 'kellek:asztal';
  const fa = M(0x9a7a52, 0.88), sot = M(0x5a4430, 0.9);
  const lap = new THREE.Mesh(szinez(new THREE.BoxGeometry(1.8, 0.05, 0.6, 6, 1, 3), 0xb0906a, 0x5a3a2a, 0.3, 6, 13), M(0xffffff, 0.85, 0, { vertexColors: true })); lap.position.y = 0.82; g.add(lap);
  for (const x of [-0.7, 0.7]) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), sot); l.position.set(x, 0.41, s * 0.2); l.rotation.x = s * 0.18; g.add(l); }
  for (const x of [-0.7, 0.7]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), fa); b.position.set(x, 0.77, 0); g.add(b); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
/** A vizelet-tócsa (a megfélemlítés ága): lapos, sárgás, fényes folt. */
export function tocsa() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18), M(0xb8a040, 0.05, 0.1, { transparent: true, opacity: 0.55, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.name = 'kellek:tocsa'; return m;
}
