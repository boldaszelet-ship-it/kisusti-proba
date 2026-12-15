// Kisüsti — v9 MAX, a Csütörtök kellékei (js/tortenet/csutortok.js használja): a lila stóla a pap trikójára, a kék
// műanyag kanna (a metanolos „LAGZI” tétel és a kútvizes csere), a benzineskanna a kézben, a benzintócsa és -csík, a tűzfolt
// (lágy additív láng + füst egy-egy rajzhívásban, a kedd pörzsölőjének technikájával), a robbanás (villanás, tűzgömb,
// szikrák, repülő hordótető), az őr látókúpja, a gyanú-jel („?” / „!”), a tűzoltótömlő vízsugara. Saját geometria.
import * as THREE from 'three';

const M = (color, rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

// ------------------------------------------------------------------ részecske-segédek (a keddKellek.js mintájára, saját példány)
/** n pontrészecske egy rajzhívásban (pozíció, szín, alfa, méret méterben). */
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
let LANG_T = null, FUST_T = null, SZIKRA_T = null;
function langTextura() {
  if (LANG_T) return LANG_T;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.translate(32, 0); x.scale(0.72, 1); x.translate(-32, 0);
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
function szikraTextura() {
  if (SZIKRA_T) return SZIKRA_T;
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,240,200,0.8)'); g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  SZIKRA_T = new THREE.CanvasTexture(c); SZIKRA_T.colorSpace = THREE.SRGBColorSpace; return SZIKRA_T;
}
let _seed = 7;
const R = () => { _seed = (_seed * 16807) % 2147483647; return _seed / 2147483647; };

// ------------------------------------------------------------------ a pap stólája
/** A lila stóla (a gyóntatáshoz): két hosszú, keskeny szalag a nyakból le a térdig, aranyszegéllyel, a végén kereszt-hímzés
 *  helyett egyszerű sávval (valódi egyházi jelkép nincs). A figura nyakcsontjára kerül (a motor teszi rá). */
export function stola() {
  const g = new THREE.Group(); g.name = 'kellek:stola';
  const lila = M(0x5a2a6e, 0.75), arany = M(0xc8a040, 0.4, 0.6);
  for (const s of [-1, 1]) {
    const sz = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.78, 0.012), lila); sz.position.set(s * 0.085, -0.42, 0.135); sz.rotation.z = s * 0.06; sz.rotation.x = -0.1; g.add(sz);
    const sv = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.03, 0.014), arany); sv.position.set(s * 0.085 + s * 0.045, -0.76, 0.17); sv.rotation.z = s * 0.06; g.add(sv);
  }
  const nyak = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 6, 20, Math.PI * 1.25), lila); nyak.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.875 + Math.PI); nyak.position.set(0, -0.02, 0.01); g.add(nyak);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ------------------------------------------------------------------ kannák
function feliratTextura(szoveg, alap = '#1f4f9a', toll = '#f2efe6') {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = alap; x.fillRect(0, 0, 128, 64);
  if (szoveg) { x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = toll; x.globalAlpha = 0.85; x.fillText(szoveg, 64, 34); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const KANNA_GEO = (() => { const g = new THREE.BoxGeometry(0.3, 0.42, 0.2); return g; })();
/** A kék, 20 literes műanyag kanna (a Gyári „pálinka-jellegű” tétele). felirat: krétával ('LAGZI'), tele: a fehér címke. */
export function kekKanna({ felirat = '', szin = 0x1f4f9a, viz = false } = {}) {
  const g = new THREE.Group(); g.name = 'kellek:kanna';
  const anyag = M(szin, 0.55, 0.0);
  const test = new THREE.Mesh(KANNA_GEO, [anyag, anyag, anyag, anyag, new THREE.MeshStandardMaterial({ map: feliratTextura(felirat, '#' + szin.toString(16).padStart(6, '0')), roughness: 0.55 }), anyag]);
  test.position.y = 0.21; g.add(test);
  const fog = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI), anyag); fog.position.set(-0.03, 0.44, 0); g.add(fog);
  const kupak = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), M(viz ? 0x2a6a3a : 0xc8322a, 0.5)); kupak.position.set(0.1, 0.44, 0); g.add(kupak);
  // címke: fehér papír a „pálinka-jellegű szeszesital” felirattal (a kitalált márka)
  if (!viz) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.12), new THREE.MeshStandardMaterial({ map: cimkeTextura(), roughness: 0.9 })); c.position.set(0, 0.2, -0.101); c.rotation.y = Math.PI; g.add(c); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
let CIMKE_T = null;
function cimkeTextura() {
  if (CIMKE_T) return CIMKE_T;
  const c = document.createElement('canvas'); c.width = 128; c.height = 86; const x = c.getContext('2d');
  x.fillStyle = '#efe8d4'; x.fillRect(0, 0, 128, 86); x.fillStyle = '#7a1e1a'; x.fillRect(0, 0, 128, 16);
  x.fillStyle = '#efe8d4'; x.font = 'bold 12px serif'; x.textAlign = 'center'; x.fillText('GYÁRI', 64, 12);
  x.fillStyle = '#2a2420'; x.font = '11px serif'; x.fillText('PÁLINKA-JELLEGŰ', 64, 36); x.fillText('SZESZESITAL', 64, 50);
  x.font = 'italic 9px serif'; x.fillText('„Hagyományos ízek”', 64, 70);
  CIMKE_T = new THREE.CanvasTexture(c); CIMKE_T.colorSpace = THREE.SRGBColorSpace; return CIMKE_T;
}
/** A kék kanna a kézben (a markolatánál fogva lóg). */
export function kekKannaKezben() { const g = new THREE.Group(), k = kekKanna({ felirat: 'LAGZI' }); k.scale.setScalar(0.62); k.position.set(0, -0.22, 0); g.add(k); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }
/** A piros fém benzineskanna (a Gyári furgonja mellől). */
export function benzinKanna() {
  const g = new THREE.Group(); g.name = 'kellek:benzinkanna';
  const piros = M(0xa8261e, 0.45, 0.35);
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.16), piros); t.position.y = 0.22; g.add(t);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.01), M(0x8e1e18, 0.5, 0.3)); b.position.set(0, 0.22, s * 0.083); g.add(b); }   // a préselt X-borda
  const fog = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.05), piros); fog.position.set(-0.02, 0.48, 0); g.add(fog);
  for (const x of [-0.11, 0.07]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.05), piros); l.position.set(x, 0.455, 0); g.add(l); }
  const cso = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 10), M(0x7a7a72, 0.4, 0.8)); cso.position.set(0.14, 0.47, 0); cso.rotation.z = -0.5; g.add(cso);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export function benzinKannaKezben() { const g = new THREE.Group(), k = benzinKanna(); k.scale.setScalar(0.6); k.position.set(0, -0.24, 0); g.add(k); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }

// ------------------------------------------------------------------ benzin a padlón
const TOCSA_MAT = new THREE.MeshStandardMaterial({ color: 0x14110c, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
/** Egy benzinfolt (nedves, fényes, sötét): r sugarú szabálytalan korong a padlón. */
export function benzinFolt(r = 0.5) {
  const n = 18, sh = new THREE.Shape();
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.7 + R() * 0.45); const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), TOCSA_MAT); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.name = 'kellek:benzinfolt';
  return m;
}

// ------------------------------------------------------------------ tűz
/** Egy tűzfolt: lángnyelvek (additív) és füst egy-egy rajzhívásban. userData.update(dt), userData.ero (0–1: nő, ahogy
 *  belekap), userData.meret (m). Fényt nem ad (a motor egy-két közös PointLightot mozgat a tűz súlypontján). */
export function tuzFolt(meret = 1, { fust = true, magas = 1 } = {}) {
  const g = new THREE.Group(); g.name = 'kellek:tuz';
  const NL = Math.round(20 + meret * 16), NF = fust ? Math.round(6 + meret * 6) : 0;
  const langP = reszecskek(NL, langTextura(), true); g.add(langP);
  const fustP = NF ? reszecskek(NF, fustTextura(), false) : null; if (fustP) g.add(fustP);
  const L = Array.from({ length: NL }, () => ({ ph: R(), el: 0.5 + R() * 0.55, m: 0.4 + R() * 0.6 })), F = Array.from({ length: NF }, () => ({ ph: R(), el: 2.8 + R() * 1.6 }));
  const uj = (U, szel) => { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * szel; U.x = Math.cos(a) * r; U.z = Math.sin(a) * r; U.dx = (R() - 0.5) * 0.3; };
  for (const U of L) uj(U, meret * 0.75); for (const U of F) uj(U, meret * 0.5);
  let t = R() * 10; const c = new THREE.Color(), SARGA = new THREE.Color(0xfff0b0), NARANCS = new THREE.Color(0xff8a20), VOROS = new THREE.Color(0xb02808), FUST = new THREE.Color(0x4a4440);
  g.userData.ero = 0; g.userData.meret = meret;
  g.userData.update = dt => {
    t += dt; const e = g.userData.ero;
    { const A = langP.geometry.attributes;
      L.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, meret * 0.75); U.f = Math.floor(f);
        A.position.setXYZ(i, U.x + U.dx * u + Math.sin(t * 7 + U.ph * 9) * 0.05 * u, 0.06 + u * (0.4 + U.m * 0.9) * magas * (0.4 + 0.6 * e), U.z);
        A.meret.setX(i, (0.42 + U.m * 0.42) * (1 - u * 0.6) * (0.5 + meret * 0.55) * (0.3 + 0.7 * e));
        c.copy(SARGA).lerp(NARANCS, Math.min(1, u * 1.6)); if (u > 0.6) c.lerp(VOROS, (u - 0.6) / 0.4); A.szin.setXYZ(i, c.r, c.g, c.b);
        A.alfa.setX(i, Math.min(1, u * 8) * (1 - u) * 0.95 * Math.min(1, e * 1.5));
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    if (fustP) { const A = fustP.geometry.attributes;
      F.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, meret * 0.5); U.f = Math.floor(f);
        A.position.setXYZ(i, U.x + u * 0.9, (0.9 + u * 4.2) * magas, U.z + u * 0.35);
        A.meret.setX(i, (0.7 + u * 2.4) * (0.6 + meret * 0.5)); A.szin.setXYZ(i, FUST.r, FUST.g, FUST.b);
        A.alfa.setX(i, Math.min(1, u * 5) * (1 - u) * 0.32 * e);
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
  };
  return g;
}

// ------------------------------------------------------------------ robbanás
/** Egy robbanás (a hordócsoport): fehér villanás-gömb, narancs tűzgömb (nő, elhalványul), szikrák (gravitációval),
 *  repülő hordótető, sötét füstgomba. userData.update(dt) → false, ha vége (a motor leveszi). Fényt nem ad: a motor a közös
 *  PointLightot villantja (a fények száma ne változzon, az shader-újrafordítást és akadást okozna). */
export function robbanas(meret = 1) {
  const g = new THREE.Group(); g.name = 'kellek:robbanas';
  const gomb = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  gomb.position.y = 0.8; g.add(gomb);
  const NS = 70, sz = reszecskek(NS, szikraTextura(), true); g.add(sz);
  const S = Array.from({ length: NS }, () => { const a = R() * Math.PI * 2, f = 0.25 + R() * 1.1, v = 6 + R() * 10; return { x: 0, y: 0.8, z: 0, vx: Math.cos(a) * Math.cos(f) * v, vy: Math.sin(f) * v, vz: Math.sin(a) * Math.cos(f) * v, m: 0.08 + R() * 0.12 }; });
  const NF = 16, fu = reszecskek(NF, fustTextura(), false); g.add(fu);
  const F = Array.from({ length: NF }, () => ({ a: R() * Math.PI * 2, r: R() * 1.2, v: 1.8 + R() * 2.2, m: 1.4 + R() * 1.6 }));
  // a tűzgolyó: lágy, additív gomolyok (fehérből narancsba, majd mélyvörösbe), felfelé gomolyognak és szétnyílnak — nem egy sima gömb
  const NG = 26, tg = reszecskek(NG, fustTextura(), true); g.add(tg);
  const G = Array.from({ length: NG }, () => { const a = R() * Math.PI * 2, f = R() * 1.2, v = 1.5 + R() * 3.5; return { vx: Math.cos(a) * Math.cos(f) * v, vy: 1.2 + Math.sin(f) * v * 0.9, vz: Math.sin(a) * Math.cos(f) * v, m: 1.2 + R() * 1.6, k: R() * 0.12 }; });
  const teto = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 16), M(0x6a2a20, 0.5, 0.5)); teto.position.y = 1; g.add(teto);
  const tv = { vx: (R() - 0.5) * 6, vy: 13 + R() * 4, vz: (R() - 0.5) * 6, wx: R() * 14, wz: R() * 12 };
  let t = 0;
  g.userData.update = dt => {
    t += dt;
    const u = Math.min(1, t / 0.55);
    // a villanás: rövid, fehér mag (0,15 mp), utána a tűzgolyó viszi
    gomb.scale.setScalar(meret * (0.5 + 1.6 * Math.pow(u, 0.5))); gomb.material.opacity = Math.max(0, 0.9 - t / 0.15); gomb.visible = t < 0.15;
    { const A = tg.geometry.attributes;
      G.forEach((q, i) => { const tt = Math.max(0, t - q.k), lass = 1 - Math.exp(-tt * 2.6);
        A.position.setXYZ(i, q.vx * lass * meret, 0.7 + q.vy * lass * meret + tt * 0.9, q.vz * lass * meret);
        A.meret.setX(i, q.m * meret * (0.5 + 1.6 * Math.min(1, tt * 2.2)));
        const h = Math.min(1, tt / 1.1); A.szin.setXYZ(i, 2.4 - h * 1.2, 1.5 - h * 1.15, 0.6 - h * 0.5);   // fehér-sárga → narancs → vörös
        A.alfa.setX(i, tt <= 0 ? 0 : Math.min(1, tt * 12) * Math.max(0, 1 - tt / 1.5)); });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    { const A = sz.geometry.attributes;
      S.forEach((s, i) => { s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y = Math.max(0.02, s.y + s.vy * dt); s.z += s.vz * dt; s.vx *= 0.985; s.vz *= 0.985;
        A.position.setXYZ(i, s.x, s.y, s.z); A.meret.setX(i, s.m); A.szin.setXYZ(i, 1, 0.75 - Math.min(0.5, t * 0.3), 0.35); A.alfa.setX(i, Math.max(0, 1 - t / 1.8)); });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    { const A = fu.geometry.attributes;
      F.forEach((f, i) => { const h = 0.8 + f.v * Math.min(t, 3) * (1 - Math.min(t, 3) / 7); A.position.setXYZ(i, Math.cos(f.a) * f.r * (1 + t * 0.5), h, Math.sin(f.a) * f.r * (1 + t * 0.5));
        A.meret.setX(i, f.m * (1 + t * 0.9) * meret); A.szin.setXYZ(i, 0.12, 0.1, 0.09); A.alfa.setX(i, Math.min(1, t * 4) * Math.max(0, 1 - t / 4.5) * 0.55); });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    if (teto.position.y > 0.02 || tv.vy > 0) { tv.vy -= 9.8 * dt; teto.position.x += tv.vx * dt; teto.position.y = Math.max(0.02, teto.position.y + tv.vy * dt); teto.position.z += tv.vz * dt; teto.rotation.x += tv.wx * dt; teto.rotation.z += tv.wz * dt; }
    return t < 4.6;
  };
  return g;
}

// ------------------------------------------------------------------ az őr: látókúp és gyanú-jel
/** A zseblámpa látókúpja: áttetsző, additív kúp (a csúcsa a lámpánál, a talpa lat m-re), a gyanú szerint színeződik.
 *  userData.szin(k): 0 = halvány sárga, 1 = vörös. A kúp a +z felé néz (a figura előre-iránya). */
export function latokup(lat = 12, fok = 34) {
  const r = Math.tan(fok * Math.PI / 180) * lat;
  const geo = new THREE.ConeGeometry(r, lat, 28, 1, true); geo.translate(0, -lat / 2, 0); geo.rotateX(-Math.PI / 2);
  // a csúcstól a talp felé halványuló alfa (csúcsszín)
  const P = geo.attributes.position, a = new Float32Array(P.count); for (let i = 0; i < P.count; i++) a[i] = 1 - Math.min(1, P.getZ(i) / lat);
  geo.setAttribute('alfa', new THREE.BufferAttribute(a, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { szin: { value: new THREE.Color(0xfff2b0) }, ero: { value: 0.16 } },
    vertexShader: 'attribute float alfa; varying float vA; void main() { vA = alfa; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 szin; uniform float ero; varying float vA; void main() { gl_FragColor = vec4(szin, ero * pow(vA, 0.7)); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat); m.name = 'kellek:latokup'; m.frustumCulled = false; m.renderOrder = 3;
  const SARGA = new THREE.Color(0xfff2b0), VOROS = new THREE.Color(0xff3a20);
  m.userData.szin = k => { mat.uniforms.szin.value.copy(SARGA).lerp(VOROS, Math.min(1, k)); mat.uniforms.ero.value = 0.14 + 0.16 * Math.min(1, k); };
  // a zseblámpa feje (kis henger a kúp csúcsán) és egy olcsó, árnyék nélküli spotfény a talajon
  const lampa = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.14, 8), M(0x1a1a1a, 0.4, 0.6)); lampa.rotation.x = Math.PI / 2; m.add(lampa);
  return m;
}
/** A gyanú-jel a fej fölött: „?” (sárga) vagy „!” (vörös) sprite. userData.allit(k): 0 = rejtve, 0–1 = ?, ≥ 1 = !. */
export function gyanuJel() {
  const mk = (s, szin) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,0.75)'; x.strokeText(s, 32, 34); x.fillStyle = szin; x.fillText(s, 32, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tk = mk('?', '#ffd23a'), tf = mk('!', '#ff3a20');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tk, transparent: true, depthTest: false, depthWrite: false })); s.scale.setScalar(0.42); s.renderOrder = 10; s.name = 'kellek:gyanujel';
  s.visible = false;
  s.userData.allit = k => { s.visible = k > 0.04; const m = k >= 1 ? tf : tk; if (s.material.map !== m) { s.material.map = m; s.material.needsUpdate = true; } s.material.opacity = Math.min(1, 0.35 + k); s.scale.setScalar(0.32 + 0.16 * Math.min(1, k)); };
  return s;
}

// ------------------------------------------------------------------ tűzoltótömlő
/** A tömlő vízsugara: ív a fúvókától (a csoport origója) a cél felé (+z, hossz m), cseppek egy rajzhívásban. */
export function vizsugar(hossz = 6) {
  const g = new THREE.Group(); g.name = 'kellek:vizsugar';
  const N = 90, p = reszecskek(N, fustTextura(), false); g.add(p);
  const U = Array.from({ length: N }, () => ({ ph: R(), dx: (R() - 0.5) * 0.25, dy: (R() - 0.5) * 0.15 }));
  let t = 0;
  g.userData.update = dt => {
    t += dt; const A = p.geometry.attributes;
    U.forEach((u, i) => { const f = (t * 1.6 + u.ph) % 1; const z = f * hossz, y = 0.1 + Math.sin(f * Math.PI) * hossz * 0.16 - f * f * 0.9;
      A.position.setXYZ(i, u.dx * f * 3, y + u.dy * f, z); A.meret.setX(i, 0.12 + f * 0.5); A.szin.setXYZ(i, 0.82, 0.88, 0.95); A.alfa.setX(i, 0.5 * (1 - f * 0.7)); });
    A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true;
  };
  return g;
}

// ------------------------------------------------------------------ hangok (szintetizált, a játék WebAudio-buszán)
/** Robbanás-hang: zajlöket + mély dübörgés (aluláteresztő seprés), a távolsággal halkul. J.hang.ctx és sfxBus kell. */
export function robbanasHang(J, pos = null, ero = 1) {
  const H = J.hang, c = H?.ctx; if (!c || c.state !== 'running') return false;
  const ki = H.sfxBus || c.destination, t = c.currentTime + 0.01;
  const tav = pos ? Math.hypot(pos.x - J.camera.position.x, pos.z - J.camera.position.z) : 0, hk = ero * Math.max(0.15, 1 - tav / 220);
  const n = Math.round(c.sampleRate * 2.6), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = l * 0.92 + w * 0.08; d[i] = (i < c.sampleRate * 0.05 ? w : l * 3.2) * Math.exp(-i / (c.sampleRate * 0.55)); }
  const s = c.createBufferSource(); s.buffer = b;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(160, t + 1.6);
  const g = c.createGain(); g.gain.setValueAtTime(1.1 * hk, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
  s.connect(lp); lp.connect(g); g.connect(ki); s.start(t);
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.2);
  const og = c.createGain(); og.gain.setValueAtTime(0.9 * hk, t); og.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
  o.connect(og); og.connect(ki); o.start(t); o.stop(t + 1.5);
  return true;
}
/** Gyufa: rövid sercenés és lobbanás. */
export function gyufaHang(J) {
  const H = J.hang, c = H?.ctx; if (!c || c.state !== 'running') return false;
  const ki = H.sfxBus || c.destination, t = c.currentTime + 0.01, n = Math.round(c.sampleRate * 0.7), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) { const u = i / c.sampleRate; d[i] = (Math.random() * 2 - 1) * (u < 0.09 ? 0.9 : 0.35 * Math.exp(-(u - 0.09) / 0.18)); }
  const s = c.createBufferSource(); s.buffer = b; const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2400; hp.Q.value = 0.7;
  const g = c.createGain(); g.gain.value = 0.5; s.connect(hp); hp.connect(g); g.connect(ki); s.start(t);
  return true;
}
