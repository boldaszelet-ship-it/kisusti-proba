// Kisüsti — v9 MAX, a Vasárnap kellékei (js/tortenet/vasarnap.js használja): a rejtek (ponyva, matrac, hordókályha, láda,
// nyomozófal), a hét nyomai (gyufásdoboz körömmel és hüvellyel, számlaköteg, diktafon befőttesüvegben, főkönyv), a Hivatal
// iratdarálója, az épülettűz (láng, parázs, füstoszlop, fény), a benzintócsa, a stoptábla, a csónak és az evező, az újság
// (címlappal), a cella, az arckép aranykeretben. Saját geometria, kopott anyagok (models/jarmuvek/alap.js), canvas-textúrák.
import * as THREE from 'three';
import { kopott, vaszon, rnd, lekerekitett } from '../../models/jarmuvek/alap.js';
import { befottesUveg } from './keddKellek.js';
import { ph } from '../vilag/polyhaven.js';

const M = (color, rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const box = (g, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const cyl = (g, r, h, m, x = 0, y = 0, z = 0, seg = 12, r2 = null) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2 ?? r, r, h, seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const arnyek = g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ================================================================ részecskék (láng, füst, szikra) — egy rajzhívás / réteg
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
function langT() {
  if (LANG_T) return LANG_T;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.translate(32, 0); x.scale(0.7, 1); x.translate(-32, 0);
  const g = x.createRadialGradient(32, 38, 0, 32, 38, 28); g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.25, 'rgba(255,228,150,0.85)'); g.addColorStop(0.6, 'rgba(255,140,50,0.32)'); g.addColorStop(1, 'rgba(255,80,20,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  LANG_T = new THREE.CanvasTexture(c); LANG_T.colorSpace = THREE.SRGBColorSpace; return LANG_T;
}
function fustT() {
  if (FUST_T) return FUST_T;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  // gomolygó, nem tökéletes kör: három egymásba csúszó folt
  for (const [cx, cy, r, a] of [[64, 64, 60, 0.55], [48, 56, 38, 0.35], [80, 72, 36, 0.3]]) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.6, `rgba(255,255,255,${a * 0.4})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  FUST_T = new THREE.CanvasTexture(c); return FUST_T;
}
function szikraT() {
  if (SZIKRA_T) return SZIKRA_T;
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.3, 'rgba(255,190,90,0.8)'); g.addColorStop(1, 'rgba(255,120,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  SZIKRA_T = new THREE.CanvasTexture(c); SZIKRA_T.colorSpace = THREE.SRGBColorSpace; return SZIKRA_T;
}

/** Tűz: w × d alapterületen lángnyelvek, parázs-szikrák, sűrű füstoszlop, villódzó pontfény. o.ero (0–1) a nagyság (a
 *  meggyulladás után felfut), o.kek: a metanol kék lángja. userData.update(dt), userData.ero(0–1), userData.torol(). */
export function tuz({ w = 2, d = 2, mag = 3, nl = 80, nf = 36, ns = 30, fenyR = 26, fenyI = 9, kek = false, fustMag = 26 } = {}) {
  const g = new THREE.Group(); g.name = 'kellek:tuz';
  const R = rnd(77 + nl);
  const langP = reszecskek(nl, langT(), true), fustP = reszecskek(nf, fustT(), false), szP = reszecskek(ns, szikraT(), true);
  g.add(fustP, langP, szP);
  const L = Array.from({ length: nl }, () => ({ ph: R(), el: 0.6 + R() * 0.7, m: 0.5 + R() * 0.6 }));
  const F = Array.from({ length: nf }, () => ({ ph: R(), el: 6 + R() * 5 }));
  const S = Array.from({ length: ns }, () => ({ ph: R(), el: 1.6 + R() * 1.8 }));
  const uj = (U, sw, sd) => { U.x = (R() - 0.5) * sw; U.z = (R() - 0.5) * sd; U.dx = (R() - 0.5) * 0.6; U.dz = (R() - 0.5) * 0.6; };
  for (const U of L) uj(U, w, d); for (const U of F) uj(U, w * 0.7, d * 0.7); for (const U of S) uj(U, w, d);
  const feny = new THREE.PointLight(kek ? 0x6a8aff : 0xff7a2a, 0, fenyR, 1.5); feny.position.y = mag * 0.45; g.add(feny);
  let t = 0, ero = 0, cel = 1;
  const c = new THREE.Color(), SARGA = new THREE.Color(kek ? 0xd0e4ff : 0xfff0b0), NARANCS = new THREE.Color(kek ? 0x4a7aff : 0xff7a18), VOROS = new THREE.Color(kek ? 0x2a2aa0 : 0xa82408);
  const FUST = new THREE.Color(0x3a3634), FUST2 = new THREE.Color(0x777068);
  g.userData.ero = v => { cel = v; };
  g.userData.ertek = () => ero;
  g.userData.update = dt => {
    t += dt; ero += (cel - ero) * Math.min(1, dt * 0.6);
    const k = ero;
    { const A = langP.geometry.attributes;
      L.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, w, d); U.f = Math.floor(f);
        const hh = mag * (0.35 + U.m * 0.65) * (0.4 + 0.6 * k);
        A.position.setXYZ(i, U.x * (0.5 + 0.5 * k) + U.dx * u + Math.sin(t * 6 + U.ph * 9) * 0.08 * u, 0.1 + u * hh, U.z * (0.5 + 0.5 * k) + U.dz * u);
        A.meret.setX(i, (0.9 + U.m * 0.9) * (1 - u * 0.6) * (0.5 + 0.7 * k) * Math.max(1, mag / 3));
        c.copy(SARGA).lerp(NARANCS, Math.min(1, u * 1.5)); if (u > 0.55) c.lerp(VOROS, (u - 0.55) / 0.45); A.szin.setXYZ(i, c.r, c.g, c.b);
        A.alfa.setX(i, Math.min(1, u * 7) * (1 - u) * 0.9 * Math.min(1, k * 2));
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    { const A = fustP.geometry.attributes;
      F.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, w * 0.7, d * 0.7); U.f = Math.floor(f);
        const fel = mag * 0.6 + u * fustMag * (0.5 + 0.5 * k);
        A.position.setXYZ(i, U.x + u * u * 6, fel, U.z + u * 2.5);
        A.meret.setX(i, (2.2 + u * 9) * (0.5 + 0.5 * k));
        c.copy(FUST).lerp(FUST2, u); A.szin.setXYZ(i, c.r, c.g, c.b);
        A.alfa.setX(i, Math.min(1, u * 4) * (1 - u) * 0.62 * Math.min(1, k * 1.6));
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    { const A = szP.geometry.attributes;
      S.forEach((U, i) => {
        const f = t / U.el + U.ph, u = f - Math.floor(f);
        if (U.f != null && Math.floor(f) !== U.f) uj(U, w, d); U.f = Math.floor(f);
        A.position.setXYZ(i, U.x + Math.sin(t * 3 + U.ph * 20) * 0.6 * u, 0.4 + u * mag * 2.4 * (0.4 + 0.6 * k), U.z + Math.cos(t * 2.3 + U.ph * 17) * 0.6 * u);
        A.meret.setX(i, 0.07 + (1 - u) * 0.06); A.szin.setXYZ(i, 1, 0.75, 0.4);
        A.alfa.setX(i, (1 - u) * Math.min(1, k * 2));
      });
      A.position.needsUpdate = A.meret.needsUpdate = A.szin.needsUpdate = A.alfa.needsUpdate = true; }
    feny.intensity = (fenyI + Math.sin(t * 11) * fenyI * 0.18 + Math.sin(t * 27) * fenyI * 0.08) * k;
  };
  g.userData.torol = () => { g.removeFromParent(); for (const p of [langP, fustP, szP]) { p.geometry.dispose(); p.material.dispose(); } };
  return g;
}

/** Füstoszlop messzire (a tűz fölött, 120 m-ig): nagy, a kamera felé forduló füstfoltok, a széllel dőlve, lassan felszállva.
 *  A részecske-füst (tuz) közelre jó; ez a falu fölötti jel, ami a légifelvételen és a túlsó határból is látszik.
 *  userData.update(dt), userData.ero(0–1), userData.torol(). */
export function fustoszlop({ mag = 120, n = 22, dolt = 0.05, sotet = 0x2e2a28, vilagos = 0x8a837a } = {}) {
  const g = new THREE.Group(); g.name = 'kellek:fustoszlop';
  const R = rnd(901 + n), T = fustT(), P = [];
  const c0 = new THREE.Color(sotet), c1 = new THREE.Color(vilagos);
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: T, color: c0.clone().lerp(c1, i / n), transparent: true, opacity: 0, depthWrite: false, fog: true });
    const sp = new THREE.Sprite(m); sp.material.rotation = R() * 6.28; g.add(sp);
    P.push({ sp, u0: i / n, ox: (R() - 0.5) * 3, oz: (R() - 0.5) * 3, fr: (R() - 0.5) * 0.15 });
  }
  let t = 0, ero = 0, cel = 1;
  g.userData.ero = v => { cel = v; };
  g.userData.update = dt => {
    t += dt; ero += (cel - ero) * Math.min(1, dt * 0.4);
    for (const p of P) {
      const u = (p.u0 + t * 0.012) % 1, y = 4 + u * mag * (0.35 + 0.65 * ero), meret = (8 + u * 50) * (0.5 + 0.5 * ero);
      p.sp.position.set(p.ox + y * y * dolt * 0.02 + Math.sin(t * 0.2 + p.u0 * 9) * 1.5, y, p.oz + y * 0.08);
      p.sp.scale.set(meret, meret, 1); p.sp.material.rotation += p.fr * dt;
      p.sp.material.opacity = Math.min(1, u * 6) * Math.pow(1 - u, 0.7) * 0.95 * ero;
    }
  };
  g.userData.torol = () => { g.removeFromParent(); for (const p of P) p.sp.material.dispose(); };
  return g;
}

/** Vízi köd: alacsonyan úszó, nagy, világos foltok egy téglalapon (w × d), a víz fölött 0,5–5 m-en. userData.k(0–1): sűrűség. */
export function kodfal({ w = 60, d = 40, n = 46, szin = 0xd8dcdc } = {}) {
  const g = new THREE.Group(); g.name = 'kellek:kodfal';
  const R = rnd(4242), T = fustT(), P = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: T, color: szin, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(m); const meret = 14 + R() * 18; sp.scale.set(meret * 1.6, meret * 0.55, 1);
    sp.position.set((R() - 0.5) * w, 0.6 + R() * 4.5, (R() - 0.5) * d); sp.material.rotation = (R() - 0.5) * 0.3; g.add(sp);
    P.push({ sp, v: 0.3 + R() * 0.5, a: 0.35 + R() * 0.4 });
  }
  let k = 0;
  g.userData.k = v => { k = v; };
  g.userData.update = dt => { for (const p of P) { p.sp.position.x += p.v * dt; if (p.sp.position.x > w / 2) p.sp.position.x -= w; p.sp.material.opacity = p.a * k; } };
  g.userData.torol = () => { g.removeFromParent(); for (const p of P) p.sp.material.dispose(); };
  return g;
}

// ================================================================ a rejtek
let PONYVA_T = null;
function ponyvaAnyag() {
  if (PONYVA_T) return PONYVA_T;
  const t = vaszon(256, 256, (c, w, h) => {
    c.fillStyle = '#3d5a6a'; c.fillRect(0, 0, w, h);
    const R = rnd(5);
    for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(255,255,255,${0.02 + R() * 0.03})`; c.fillRect(0, y, w, 1); }
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(20,24,20,${0.08 + R() * 0.12})`; c.beginPath(); c.ellipse(R() * w, R() * h, 10 + R() * 40, 6 + R() * 20, R() * 3, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(220,220,200,0.5)'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
    for (const [x, y] of [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10], [w / 2, 10], [w / 2, h - 10]]) { c.fillStyle = '#b8b0a0'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
  });
  return (PONYVA_T = M(0xffffff, 0.92, 0, { map: t, side: THREE.DoubleSide }));
}
/** Matrac csíkos huzattal, gyűrött pokróccal és párnával (origó a földön, a hossza z). */
function matrac() {
  const g = new THREE.Group();
  const huzat = vaszon(128, 256, (c, w, h) => { c.fillStyle = '#d8d0bc'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { c.fillStyle = '#7a8aa0'; c.fillRect(x, 0, 5, h); } c.fillStyle = 'rgba(120,90,50,0.35)'; c.beginPath(); c.ellipse(70, 150, 30, 50, 0.3, 0, 7); c.fill(); });
  const m = new THREE.Mesh(lekerekitett(0.9, 0.16, 1.95, 0.05), M(0xffffff, 0.95, 0, { map: huzat })); m.position.y = 0.08; g.add(m);
  // pokróc: hullámos lap
  const pg = new THREE.PlaneGeometry(1.0, 1.2, 10, 12); const P = pg.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, 0.05 * Math.sin(x * 9 + y * 4) + 0.03 * Math.sin(y * 13) + (Math.abs(x) > 0.42 ? -0.12 * (Math.abs(x) - 0.42) * 8 : 0)); }
  pg.computeVertexNormals();
  const pokroc = vaszon(128, 128, (c, w, h) => { c.fillStyle = '#7a2a22'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 20) { c.fillStyle = '#2a2a32'; c.fillRect(0, y, w, 6); } for (let x = 0; x < w; x += 20) { c.fillStyle = 'rgba(30,30,40,0.5)'; c.fillRect(x, 0, 4, h); } });
  const p = new THREE.Mesh(pg, M(0xffffff, 0.98, 0, { map: pokroc, side: THREE.DoubleSide })); p.rotation.x = -Math.PI / 2; p.position.set(0.02, 0.2, 0.32); g.add(p);
  const parna = new THREE.Mesh(lekerekitett(0.55, 0.12, 0.36, 0.06), M(0xe4dccc, 0.95)); parna.position.set(0, 0.22, -0.72); parna.rotation.y = 0.12; g.add(parna);
  return arnyek(g);
}
/** Hordókályha: kivágott olajoshordó, rajta kávéfőző, benne parázs és kis láng; userData.update. */
function hordoKalyha() {
  const g = new THREE.Group();
  const rozsda = kopott({ szin: 0x5a3a2a, rough: 0.85, metal: 0.4, rozsda: 0.9, rozsdaY: 0.6, skala: 6 });
  const h = cyl(g, 0.3, 0.8, rozsda, 0, 0.4, 0, 18); h.material.side = THREE.DoubleSide;
  for (const y of [0.18, 0.62]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 6, 24), rozsda); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  box(g, 0.2, 0.14, 0.02, M(0x1a0c06, 0.9), 0, 0.28, 0.3);   // tüzelőnyílás
  const rac = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18), M(0x222222, 0.6, 0.6)); rac.rotation.x = -Math.PI / 2; rac.position.y = 0.81; g.add(rac);
  // kávéfőző (kotyogós) a rácson
  const fem = M(0xb8b8b4, 0.35, 0.85);
  const k1 = cyl(g, 0.055, 0.1, fem, 0.08, 0.86, 0.02, 8, 0.045); const k2 = cyl(g, 0.045, 0.09, fem, 0.08, 0.955, 0.02, 8, 0.055); k1.castShadow = k2.castShadow = true;
  box(g, 0.012, 0.06, 0.05, M(0x1a1a1a, 0.6), 0.14, 0.95, 0.02);
  const parazs = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), M(0xff5a1a, 0.6, 0, { emissive: 0xff4a10, emissiveIntensity: 2.2 })); parazs.rotation.x = -Math.PI / 2; parazs.position.y = 0.3; g.add(parazs);
  const t = tuz({ w: 0.3, d: 0.3, mag: 0.5, nl: 18, nf: 8, ns: 8, fenyR: 7, fenyI: 2.2, fustMag: 5 }); t.position.y = 0.55; g.add(t); t.userData.ero(1);
  g.userData.update = dt => t.userData.update(dt);
  g.userData.torol = () => { t.userData.torol(); g.removeFromParent(); };
  return arnyek(g);
}
/** A nyomozófal: parafatábla állványon, fényképek, cetlik, piros fonal (mint a sorozatokban — nagyapa nézte őket). */
function nyomozofal() {
  const g = new THREE.Group();
  const tex = vaszon(512, 360, (c, w, h) => {
    const R = rnd(91);
    c.fillStyle = '#a8804e'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${90 + R() * 60 | 0},${60 + R() * 40 | 0},${30 + R() * 20 | 0},0.5)`; c.fillRect(R() * w, R() * h, 2, 2); }
    const lapok = [[40, 34, 'POLGÁRMESTER', '#e8e0d0'], [200, 24, 'PÉNZÜGYŐR', '#e8e0d0'], [360, 40, 'A GYÁRI', '#f4e8a0'], [60, 200, 'CSÁRDA · SZÁMLA', '#f6f0e6'], [220, 190, 'GYÓNÁS', '#fff0f0'], [380, 200, 'FŐKÖNYV', '#e6f0ff'], [215, 290, 'GAZSI', '#f0e4c8']];
    const kozep = {};
    lapok.forEach(([x, y, cim, szin], i) => {
      c.save(); c.translate(x + 50, y + 40); c.rotate((R() - 0.5) * 0.14); c.translate(-50, -40);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(4, 4, 100, 76);
      c.fillStyle = szin; c.fillRect(0, 0, 100, 76);
      if (i < 3 || i === 6) {   // fénykép: sziluett-arc
        c.fillStyle = ['#6a7a8a', '#5a6a4a', '#8a6a4a', '', '', '', '#7a6a5a'][i]; c.fillRect(8, 8, 84, 48);
        c.fillStyle = 'rgba(20,20,20,0.7)'; c.beginPath(); c.arc(50, 30, 12, 0, 7); c.fill(); c.fillRect(32, 42, 36, 14);
        if (i !== 6) { c.strokeStyle = '#b01a10'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 12); c.lineTo(86, 52); c.moveTo(86, 12); c.lineTo(14, 52); c.stroke(); }
      } else { c.fillStyle = '#333'; for (let l = 0; l < 5; l++) c.fillRect(10, 12 + l * 9, 60 + R() * 20, 2); }
      c.fillStyle = '#222'; c.font = 'bold 11px Arial'; c.textAlign = 'center'; c.fillText(cim, 50, 70);
      c.fillStyle = '#c0201a'; c.beginPath(); c.arc(50, 4, 4, 0, 7); c.fill();
      c.restore(); kozep[i] = [x + 50, y + 4];
    });
    c.strokeStyle = '#c0201a'; c.lineWidth = 2;
    for (const [a, b] of [[0, 1], [1, 6], [0, 2], [2, 3], [3, 5], [4, 1], [5, 0], [4, 6]]) { c.beginPath(); c.moveTo(...kozep[a]); c.quadraticCurveTo((kozep[a][0] + kozep[b][0]) / 2, (kozep[a][1] + kozep[b][1]) / 2 + 18, ...kozep[b]); c.stroke(); }
    c.fillStyle = '#1a1a1a'; c.font = 'italic 18px Georgia'; c.fillText('?', 300, 160); c.fillText('ERNŐ = Lada?', 120, 165);
  });
  const fa = kopott({ szin: 0x6a4a30, rough: 0.8, szitt: 0.5, skala: 8 });
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.84, 0.03), [fa, fa, fa, fa, M(0xffffff, 0.9, 0, { map: tex }), fa]); tabla.position.set(0, 1.28, 0); tabla.rotation.x = -0.12; g.add(tabla);
  for (const s of [-1, 1]) { const l = box(g, 0.04, 1.75, 0.04, fa, s * 0.5, 0.86, 0.06); l.rotation.x = -0.12; l.rotation.z = s * 0.06; }
  const hl = box(g, 0.04, 1.6, 0.04, fa, 0, 0.78, -0.42); hl.rotation.x = 0.35;
  box(g, 1.1, 0.04, 0.06, fa, 0, 0.84, 0.0);
  return arnyek(g);
}
/** Gyufásdoboz a láda tetején, mellette a köröm és a hüvely (a hétfői nyom). */
export function gyufasDoboz() {
  const g = new THREE.Group(); g.name = 'kellek:korom';
  const tex = vaszon(64, 32, (c, w, h) => { c.fillStyle = '#c8301e'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0e0b0'; c.fillRect(4, 4, w - 8, h - 8); c.fillStyle = '#c8301e'; c.font = 'bold 12px Arial'; c.textAlign = 'center'; c.fillText('GYUFA', w / 2, h / 2 + 4); });
  const d = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.036), [M(0x5a3a2a), M(0x5a3a2a), M(0xffffff, 0.8, 0, { map: tex }), M(0xd8c8a0), M(0xd8c8a0), M(0xd8c8a0)]); d.position.y = 0.008; g.add(d);
  const huv = cyl(g, 0.0048, 0.019, M(0xc8a040, 0.25, 0.9), 0.05, 0.0048, 0.01, 10); huv.rotation.z = Math.PI / 2;
  const korom = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 4, 0, Math.PI), M(0xd8b8a0, 0.5)); korom.scale.set(1, 0.3, 1.3); korom.position.set(0.035, 0.002, -0.022); g.add(korom);
  g.scale.setScalar(2.2);   // olvasható legyen a ládán (a valódi méret egy pixel lenne)
  return arnyek(g);
}
/** A csárda számlái: gumival összefogott köteg, a tetején egy tömbszámla aláírással. */
export function szamlaKoteg() {
  const g = new THREE.Group(); g.name = 'kellek:szamlak';
  const tex = vaszon(128, 96, (c, w, h) => {
    c.fillStyle = '#f2ecdc'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2a4a'; c.font = 'bold 10px Arial'; c.fillText('SZÁMLA  Nr. 0047/2026', 8, 14);
    c.fillStyle = '#555'; for (let l = 0; l < 6; l++) c.fillRect(8, 24 + l * 9, 70 + (l % 3) * 14, 1.5);
    c.strokeStyle = '#1a2a8a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(60, 86); c.bezierCurveTo(70, 70, 80, 92, 92, 78); c.bezierCurveTo(100, 70, 108, 90, 120, 80); c.stroke();
  });
  for (let i = 0; i < 9; i++) { const l = box(g, 0.15, 0.003, 0.11, M(i % 3 ? 0xe8e2d0 : 0xf4ecd8, 0.9), (i % 2) * 0.004, 0.0015 + i * 0.003, 0, 0, (i - 4) * 0.03, 0); l.castShadow = false; }
  const fedo = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.11), M(0xffffff, 0.85, 0, { map: tex })); fedo.rotation.x = -Math.PI / 2; fedo.position.y = 0.029; g.add(fedo);
  const gumi = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.003, 4, 20), M(0xb83a20, 0.6)); gumi.rotation.x = Math.PI / 2; gumi.scale.set(1.28, 1, 1); gumi.position.y = 0.016; g.add(gumi);
  g.scale.setScalar(1.6);
  return arnyek(g);
}
/** A gyónás: diktafon nagyapa befőttesüvegében (a Kedd üvege), fémfedővel. */
export function diktafonUveg() {
  const g = new THREE.Group(); g.name = 'kellek:gyonas';
  const u = befottesUveg(); g.add(u);
  // a pénzköteg helyett diktafon: az üveg belsejét a befottesUveg már adja; a diktafon belül, fekete test, ezüst rács
  for (const c of u.children.slice(2)) u.remove(c);   // a pénztekercsek (a Kedd üvegéből) ki: az üveg és a fedő marad
  const d = new THREE.Group(); d.position.set(0, 0.06, 0); g.add(d);
  box(d, 0.035, 0.1, 0.016, M(0x1a1a1e, 0.45, 0.3));
  box(d, 0.026, 0.024, 0.002, M(0xa8a8a8, 0.4, 0.9), 0, 0.03, 0.009);
  const led = box(d, 0.005, 0.005, 0.002, M(0xff2010, 0.5, 0, { emissive: 0xff2010, emissiveIntensity: 2 }), 0.01, -0.03, 0.009); led.name = 'led';
  g.scale.setScalar(1.3);
  return arnyek(g);
}
/** Bokor Lajos főkönyve: vastag, bőrkötéses, piros gerinc, aranyozott évszámok, széna tapad rá. */
export function fokonyv(nyitva = false) {
  const g = new THREE.Group(); g.name = 'kellek:konyveles';
  const borTex = vaszon(256, 256, (c, w, h) => {
    const R = rnd(13); c.fillStyle = '#4a2418'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(${30 + R() * 40 | 0},${10 + R() * 20 | 0},${5 + R() * 10 | 0},0.4)`; c.fillRect(R() * w, R() * h, 2, 2); }
    c.strokeStyle = '#c8a050'; c.lineWidth = 3; c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = '#d8b060'; c.font = 'bold 26px Georgia'; c.textAlign = 'center'; c.fillText('FŐKÖNYV', w / 2, 110); c.font = '18px Georgia'; c.fillText('2014 — 2026', w / 2, 140);
  });
  const lapTex = vaszon(64, 64, (c, w, h) => { c.fillStyle = '#efe6cc'; c.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 2) { c.fillStyle = 'rgba(120,100,60,0.25)'; c.fillRect(0, y, w, 1); } });
  const bor = M(0xffffff, 0.7, 0, { map: borTex }), lap = M(0xffffff, 0.9, 0, { map: lapTex }), piros = M(0x8a1a12, 0.6);
  const W = 0.24, H = 0.06, D = 0.32;
  box(g, W - 0.01, H - 0.012, D - 0.01, lap, 0, H / 2, 0);
  box(g, W, 0.006, D, bor, 0, H - 0.003, 0); box(g, W, 0.006, D, bor, 0, 0.003, 0);
  box(g, 0.012, H, D, piros, -W / 2, H / 2, 0);
  // széna a borítón
  const sz = M(0xc8ac62, 0.95);
  for (let i = 0; i < 9; i++) { const s = box(g, 0.004, 0.002, 0.07 + (i % 3) * 0.03, sz, -0.08 + i * 0.02, H + 0.002, -0.05 + (i % 4) * 0.03, 0, i * 0.7, 0); s.castShadow = false; }
  g.scale.setScalar(1.4);
  return arnyek(g);
}
/** A rejtek: ponyva két rúdon a pajta falának döntve, alatta matrac, hordókályha, láda (rajta a gyufásdoboz helye),
 *  kempingszék, petróleumlámpa, nyomozófal, üres üvegek, szárítókötél. Origó: a ponyva közepe a földön; +z az udvar felé.
 *  userData.hely: a nyomok és Dzsenifer helyei a csoport terében. */
export function rejtekTabor() {
  const g = new THREE.Group(); g.name = 'kellek:rejtek';
  const fa = kopott({ szin: 0x6a4a30, rough: 0.85, szitt: 0.5, skala: 8 });
  // a ponyva: ferde lap két rúdon (elöl 1,9 m, hátul 1,1 m)
  const pg = new THREE.PlaneGeometry(4.2, 3.0, 12, 8); const P = pg.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, -0.06 * Math.sin((x + 2.1) / 4.2 * Math.PI * 3) * Math.sin((y + 1.5) / 3 * Math.PI) - 0.14 * Math.sin((y + 1.5) / 3 * Math.PI)); }
  pg.computeVertexNormals();
  const p = new THREE.Mesh(pg, ponyvaAnyag()); p.rotation.x = -Math.PI / 2 + 0.28; p.position.set(0, 1.6, 0.1); p.castShadow = true; p.receiveShadow = true; g.add(p);
  for (const s of [-1, 1]) { cyl(g, 0.035, 2.05, fa, s * 2.0, 1.02, 1.5, 6); cyl(g, 0.035, 1.25, fa, s * 2.0, 0.62, -1.3, 6); }
  for (const s of [-1, 1]) { const k = cyl(g, 0.006, 2.2, M(0xd8d0b0, 0.9), s * 2.4, 1.0, 2.3, 4); k.rotation.x = 0.7; k.rotation.z = s * 0.2; }
  const mt = matrac(); mt.position.set(-1.0, 0, -0.2); mt.rotation.y = 0.08; g.add(mt);
  const kl = hordoKalyha(); kl.position.set(1.6, 0, 1.4); g.add(kl); g.userData.kalyha = kl;
  // láda (asztal) a matrac mellett
  const lada = ph('wooden_crate_01', 0.55, 0, 0.55, 0.3, g, 1.0);
  const lb = new THREE.Box3().setFromObject(lada); const ladaY = isFinite(lb.max.y) && lb.max.y > 0.1 ? lb.max.y : 0.5;
  if (!lada.children.length) box(g, 0.6, 0.5, 0.5, fa, 0.55, 0.25, 0.55);
  // kempingszék (vászon, alu)
  { const s = new THREE.Group(); s.position.set(2.3, 0, 0.3); s.rotation.y = -0.6; g.add(s);
    const al = M(0xa0a4a8, 0.35, 0.8), va = M(0x2a4a3a, 0.9, 0, { side: THREE.DoubleSide });
    for (const [x, rz] of [[-0.24, 0.35], [0.24, -0.35]]) { const l = box(s, 0.02, 0.72, 0.02, al, x, 0.36, 0.18); l.rotation.x = 0.4; const l2 = box(s, 0.02, 0.72, 0.02, al, x, 0.36, -0.18); l2.rotation.x = -0.4; }
    const ul = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.42, 1, 4), va); ul.rotation.x = -Math.PI / 2 + 0.1; ul.position.y = 0.46; s.add(ul);
    const ht = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.42), va); ht.position.set(0, 0.72, -0.22); ht.rotation.x = -0.25; s.add(ht); arnyek(s); }
  // petróleumlámpa a ládán
  { const l = new THREE.Group(); l.position.set(0.72, ladaY, 0.42); g.add(l);
    cyl(l, 0.05, 0.05, M(0x8a2a1a, 0.5, 0.5), 0, 0.025, 0, 10); const uv = cyl(l, 0.035, 0.1, M(0xfff0c0, 0.1, 0, { emissive: 0xffc070, emissiveIntensity: 1.6, transparent: true, opacity: 0.8 }), 0, 0.1, 0, 10); uv.castShadow = false;
    cyl(l, 0.04, 0.02, M(0x8a2a1a, 0.5, 0.5), 0, 0.16, 0, 10); const pf = new THREE.PointLight(0xffb060, 1.4, 5, 1.8); pf.position.y = 0.12; l.add(pf); }
  // üres üvegek, bögre
  for (let i = 0; i < 5; i++) { const b = cyl(g, 0.035, 0.26, M(i % 2 ? 0x4a6a3a : 0x8a7a5a, 0.15, 0, { transparent: true, opacity: 0.75 }), -2.1 + i * 0.12, 0.13, 0.95 + (i % 2) * 0.1, 8); if (i === 3) { b.rotation.z = Math.PI / 2; b.position.y = 0.035; } }
  cyl(g, 0.04, 0.08, M(0xe8e4dc, 0.5), 0.42, ladaY + 0.04, 0.66, 10);
  const nf = nyomozofal(); nf.position.set(-2.55, 0, 1.05); nf.rotation.y = 0.75; g.add(nf);
  // szárítókötél a két elülső rúd közt, rajta egy ing
  { const k = cyl(g, 0.005, 4.0, M(0xd8d0b0, 0.9), 0, 1.86, 1.5, 4); k.rotation.z = Math.PI / 2; k.castShadow = false;
    const ing = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.62, 3, 3), M(0x8a3a3a, 0.95, 0, { side: THREE.DoubleSide })); ing.position.set(-1.0, 1.55, 1.5); ing.rotation.y = 0.1; ing.castShadow = true; g.add(ing); }
  g.userData.hely = { lada: [0.62, ladaY, 0.5], dzsenifer: [2.5, 0, 2.6], kalyha: [1.6, 0, 1.4], matrac: [-1.0, 0, -0.2], fal: [-2.55, 0, 1.05] };
  g.userData.update = dt => kl.userData.update(dt);
  g.userData.torol = () => { kl.userData.torol?.(); g.removeFromParent(); };
  return g;
}

// ================================================================ a Hivatal
/** Iratdaráló: szürke doboz a kosárral, a tetején papírcsík-zuhatag, előtte papírkupac. userData.update: a csíkok remegnek. */
export function iratdaralo() {
  const g = new THREE.Group(); g.name = 'kellek:daralo';
  const sz = M(0x5a5e62, 0.45, 0.4), fek = M(0x1a1a1c, 0.5);
  box(g, 0.42, 0.62, 0.3, sz, 0, 0.31, 0); box(g, 0.44, 0.08, 0.32, fek, 0, 0.66, 0); box(g, 0.3, 0.012, 0.03, M(0x000000), 0, 0.705, 0);
  const led = box(g, 0.02, 0.012, 0.01, M(0x30ff30, 0.4, 0, { emissive: 0x30ff30, emissiveIntensity: 2 }), 0.17, 0.68, 0.16); led.castShadow = false;
  const papir = M(0xf0ece2, 0.9, 0, { side: THREE.DoubleSide }), csik = [];
  for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.18), papir); c.position.set(-0.13 + i * 0.02, 0.62, 0.155); c.rotation.x = 0.2; g.add(c); csik.push(c); }
  // a kupac: csíkok és félig darált lapok
  const R = rnd(4);
  for (let i = 0; i < 40; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.16 + R() * 0.1), papir); c.position.set((R() - 0.5) * 0.7, 0.01 + R() * 0.05, 0.3 + R() * 0.4); c.rotation.set(-Math.PI / 2 + (R() - 0.5) * 0.6, 0, R() * 6); g.add(c); }
  for (let i = 0; i < 6; i++) box(g, 0.21, 0.002, 0.29, papir, (R() - 0.5) * 0.8, 0.003 + i * 0.002, 0.45 + (R() - 0.5) * 0.4, 0, R() * 3, 0).castShadow = false;
  let t = 0; g.userData.update = dt => { t += dt; csik.forEach((c, i) => { c.rotation.x = 0.2 + Math.sin(t * 9 + i) * 0.08; c.position.y = 0.62 - ((t * 0.3 + i * 0.07) % 0.05); }); };
  return arnyek(g);
}
/** Az arckép aranykeretben: a textúra a motor rendereléséből (a játékos figurája), festményszerű szűrővel; táblácska alatta. */
export function arckep(tex, felirat = 'A POLGÁRMESTER') {
  const g = new THREE.Group(); g.name = 'kellek:arckep';
  const arany = M(0xc89a3a, 0.32, 0.85), sotet = M(0x6a4a1a, 0.4, 0.7);
  const W = 0.9, H = 1.15;
  const kep = new THREE.Mesh(new THREE.PlaneGeometry(W, H), M(0xffffff, 0.72, 0, { map: tex })); kep.position.z = 0.025; g.add(kep);
  for (const [w, h, x, y] of [[W + 0.24, 0.12, 0, H / 2 + 0.06], [W + 0.24, 0.12, 0, -H / 2 - 0.06], [0.12, H, -W / 2 - 0.06, 0], [0.12, H, W / 2 + 0.06, 0]]) { box(g, w, h, 0.07, arany, x, y, 0.03); box(g, w * 0.92, h * 0.4, 0.075, sotet, x, y, 0.04).castShadow = false; }
  for (const [x, y] of [[-W / 2 - 0.06, H / 2 + 0.06], [W / 2 + 0.06, H / 2 + 0.06], [-W / 2 - 0.06, -H / 2 - 0.06], [W / 2 + 0.06, -H / 2 - 0.06]]) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), arany); r.position.set(x, y, 0.06); g.add(r); }
  const ttex = vaszon(256, 48, (c, w, h) => { c.fillStyle = '#c8a050'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1a0a'; c.font = 'bold 22px Georgia'; c.textAlign = 'center'; c.fillText(felirat, w / 2, 32); });
  const tb = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.08), M(0xffffff, 0.35, 0.6, { map: ttex })); tb.position.set(0, -H / 2 - 0.2, 0.03); g.add(tb);
  // lámpa a kép fölött (képvilágító)
  const lp = cyl(g, 0.02, 0.5, arany, 0, H / 2 + 0.2, 0.12, 8); lp.rotation.z = Math.PI / 2;
  const pf = new THREE.SpotLight(0xffe6c0, 6, 4, 0.7, 0.6, 1.4); pf.position.set(0, H / 2 + 0.22, 0.3); pf.target.position.set(0, 0, 0); g.add(pf, pf.target);
  return arnyek(g);
}

// ================================================================ a híd
/** Megállító tárcsa nyéllel (fehér kör, piros szegély; embléma nélkül). */
export function stopTabla() {
  const g = new THREE.Group(); g.name = 'kellek:stop';
  const tex = vaszon(128, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#c0201a'; c.lineWidth = 16; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.stroke(); });
  const k = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), M(0xffffff, 0.5, 0, { map: tex, side: THREE.DoubleSide })); k.position.y = 0.3; g.add(k);
  cyl(g, 0.012, 0.3, M(0x2a2a2a, 0.5), 0, 0.12, 0, 6);
  return arnyek(g);
}

// ================================================================ a holtág: csónak, evező
let DESZKA_T = null;
function deszkaAnyag(szin = 0x6a7e8a) {
  if (!DESZKA_T) DESZKA_T = vaszon(256, 256, (c, w, h) => {
    const R = rnd(8); c.fillStyle = '#c8c0b0'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y, w, 2); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(60,40,20,${0.05 + R() * 0.1})`; c.fillRect(R() * w, y + R() * 30, 20 + R() * 60, 1); } }
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${R() * 0.25})`; c.fillRect(R() * w, R() * h, 3 + R() * 10, 2); }
  }, { ismet: [1, 1] });
  return M(szin, 0.85, 0, { map: DESZKA_T, side: THREE.DoubleSide });
}
/** Ladik: palánkos test (alsó félgömb-héj a hossza mentén nyújtva), perem, két ülés, evezővillák; a belseje sötétebb. */
export function csonak(szin = 0x5a7080) {
  const g = new THREE.Group(); g.name = 'kellek:csonak';
  const hg = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2 * 0.92);
  const P = hg.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const hegy = Math.pow(Math.abs(z), 1.6); P.setXYZ(i, x * (1 - 0.55 * hegy), y, z); }
  hg.scale(0.72, 0.5, 2.3); hg.computeVertexNormals();
  const test = new THREE.Mesh(hg, deszkaAnyag(szin)); test.position.y = 0.5; g.add(test);
  const perem = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 40), M(0x4a3424, 0.7)); perem.rotation.x = Math.PI / 2; perem.scale.set(0.72 * 0.98, 2.3 * 0.97, 1); perem.position.y = 0.47; g.add(perem);
  const fa = kopott({ szin: 0x7a5a3a, rough: 0.8, szitt: 0.5, skala: 8 });
  for (const z of [-0.7, 0.55]) box(g, 1.18, 0.04, 0.24, fa, 0, 0.32, z);
  box(g, 0.3, 0.035, 3.4, M(0x3a2a1c, 0.9), 0, 0.06, 0).castShadow = false;   // fenékdeszka
  for (const s of [-1, 1]) cyl(g, 0.015, 0.1, M(0x5a5a5a, 0.4, 0.8), s * 0.68, 0.53, 0.0, 6);
  g.userData.ulesek = [[0, 0.36, -0.7], [0, 0.36, 0.55]];
  return arnyek(g);
}
/** Evező (a világban fekve vagy a csónakban). */
export function evezo() {
  const g = new THREE.Group(); g.name = 'kellek:evezo';
  const fa = kopott({ szin: 0x9a7448, rough: 0.75, szitt: 0.6, skala: 10 });
  cyl(g, 0.022, 1.7, fa, 0, 0.85, 0, 8);
  const s = new THREE.Shape(); s.moveTo(-0.07, 0); s.lineTo(0.07, 0); s.quadraticCurveTo(0.085, 0.3, 0.06, 0.5); s.lineTo(-0.06, 0.5); s.quadraticCurveTo(-0.085, 0.3, -0.07, 0);
  const lg = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); lg.translate(0, 0, -0.007);
  const lap = new THREE.Mesh(lg, fa); lap.position.y = 1.62; g.add(lap);
  box(g, 0.05, 0.12, 0.05, M(0x3a2a1a, 0.9), 0, 0.06, 0);
  return arnyek(g);
}
/** A kézi evező (kezek/targyak.js): rövidebb nyél, a lapát fölfelé, előre. */
export function evezoKezben() {
  const g = new THREE.Group(), e = evezo(); e.scale.setScalar(0.62); e.position.y = -0.18; g.add(e);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}

// ================================================================ a benzin
/** Benzintócsa: szivárványos, sötét folt (a talajra). userData.n(0–1): a mérete. */
export function benzinTocsa() {
  const tex = vaszon(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(30,26,20,0.85)'); g.addColorStop(0.55, 'rgba(40,34,28,0.7)'); g.addColorStop(0.8, 'rgba(70,60,90,0.35)'); g.addColorStop(0.92, 'rgba(90,120,70,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), M(0xffffff, 0.08, 0.3, { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.name = 'kellek:benzin'; m.scale.setScalar(0.05);
  m.userData.n = k => m.scale.setScalar(0.05 + k * 1.4);
  return m;
}

// ================================================================ az újság
/** A Kisvárosi Hírlap (nyitott, kézben tartott): fejléc, főcím, fénykép, hasábok. o.cim, o.alcim. */
export function ujsagTex({ cim = 'BOKORÉK FŐKÖNYVE', alcim = 'Tizenkét év uniós pénze, forintra — kizárólag a Hírlapban', kep = true } = {}) {
  return vaszon(512, 360, (c, w, h) => {
    const R = rnd(31); c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1a1a1a'; c.font = 'bold 34px Georgia'; c.textAlign = 'center'; c.fillText('KISVÁROSI HÍRLAP', w / 2, 40);
    c.fillRect(20, 50, w - 40, 3); c.font = '12px Georgia'; c.fillText('Hétfő · különszám · ára: 290 Ft', w / 2, 66); c.fillRect(20, 72, w - 40, 1);
    c.font = 'bold 40px Arial Black, Arial'; c.fillText(cim, w / 2, 118);
    c.font = 'italic 17px Georgia'; c.fillText(alcim, w / 2, 142);
    if (kep) { c.fillStyle = '#5a5a5a'; c.fillRect(24, 156, 210, 150); c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(129, 210, 34, 0, 7); c.fill(); c.fillRect(84, 244, 90, 62); c.fillStyle = '#222'; c.font = '11px Georgia'; c.textAlign = 'left'; c.fillText('A főkönyv. Fotó: a szerkesztőség', 24, 320); }
    c.fillStyle = '#444'; for (let col = 0; col < 2; col++) for (let l = 0; l < 17; l++) c.fillRect(252 + col * 128, 160 + l * 11, 110 - (R() < 0.15 ? 40 : 0), 2);
    for (let l = 0; l < 3; l++) c.fillRect(24, 330 + l * 9, w - 48 - (l === 2 ? 200 : 0), 2);
  });
}
export function ujsag(tex) {
  const g = new THREE.Group(); g.name = 'kellek:ujsag';
  const m = M(0xffffff, 0.92, 0, { map: tex, side: THREE.DoubleSide });
  const pg = new THREE.PlaneGeometry(0.56, 0.4, 8, 2); const P = pg.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, -Math.abs(x) * 0.18 + 0.02 * Math.sin(x * 12)); }
  pg.computeVertexNormals();
  const l = new THREE.Mesh(pg, m); g.add(l); l.castShadow = true;
  return g;
}

// ================================================================ a cella
/** Börtöncella (zárt doboz: a világ nem látszik be): festett fal, rácsos ajtó, priccs, kis rácsos ablak fénysávval, vödör,
 *  strigulák a falon. Origó: a padló közepe; a rács a +z oldalon. userData.priccs: ülőhely. */
export function cella() {
  const g = new THREE.Group(); g.name = 'kellek:cella';
  const W = 3.2, D = 4.0, H = 2.9;
  const falTex = vaszon(256, 256, (c, w, h) => {
    const R = rnd(55); c.fillStyle = '#8a9a8a'; c.fillRect(0, 0, w, h * 0.45); c.fillStyle = '#d8d4c4'; c.fillRect(0, h * 0.45, w, h * 0.55);
    for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(40,40,30,${R() * 0.12})`; c.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 6); }
    c.fillStyle = '#5a6a5a'; c.fillRect(0, h * 0.44, w, 4);
  }, { ismet: [2, 1] });
  const fal = M(0xffffff, 0.95, 0, { map: falTex, side: THREE.BackSide });
  const doboz = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [fal, fal, M(0xc8c4b8, 0.95, 0, { side: THREE.BackSide }), M(0x5a5650, 0.95, 0, { side: THREE.BackSide }), fal, fal]);
  doboz.position.y = H / 2; doboz.receiveShadow = true; g.add(doboz);
  // strigulák a bal falon
  const strTex = vaszon(256, 128, (c, w, h) => { c.strokeStyle = 'rgba(30,30,30,0.8)'; c.lineWidth = 3; for (let k = 0; k < 7; k++) { const x0 = 10 + k * 34; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x0 + i * 6, 20); c.lineTo(x0 + i * 6, 70); c.stroke(); } c.beginPath(); c.moveTo(x0 - 4, 60); c.lineTo(x0 + 24, 30); c.stroke(); } c.font = 'italic 22px Georgia'; c.fillStyle = 'rgba(30,30,30,0.75)'; c.fillText('KISÜSTI 4EVER', 20, 110); });
  const str = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), M(0xffffff, 0.9, 0, { map: strTex, transparent: true })); str.position.set(-W / 2 + 0.01, 1.5, -0.4); str.rotation.y = Math.PI / 2; g.add(str);
  // rácsos ajtó a +z falon
  const vas = M(0x2a2a2c, 0.5, 0.8);
  for (let i = 0; i < 9; i++) cyl(g, 0.018, H - 0.1, vas, -1.0 + i * 0.25, (H - 0.1) / 2, D / 2 - 0.08, 6);
  for (const y of [0.15, 1.2, H - 0.2]) box(g, 2.1, 0.05, 0.04, vas, 0, y, D / 2 - 0.08);
  // priccs a jobb falnál, pokróccal
  const fa = kopott({ szin: 0x6a5a48, rough: 0.85, szitt: 0.4, skala: 8 });
  box(g, 0.8, 0.06, 1.9, fa, W / 2 - 0.45, 0.45, -0.6); for (const z of [-1.4, 0.2]) box(g, 0.06, 0.45, 0.06, vas, W / 2 - 0.1, 0.225, z);
  box(g, 0.75, 0.05, 1.0, M(0x4a4a3e, 0.98), W / 2 - 0.45, 0.5, -1.0);
  // vödör, alumínium tányér, egy újság a padlón
  const vod = cyl(g, 0.16, 0.32, M(0x8a8a86, 0.45, 0.7), -W / 2 + 0.35, 0.16, -D / 2 + 0.4, 12, 0.13); vod.castShadow = true;
  const tany = cyl(g, 0.12, 0.02, M(0xb8b8b8, 0.3, 0.9), -0.4, 0.01, 0.8, 14);
  const ujs = ujsag(ujsagTex()); ujs.rotation.x = -Math.PI / 2; ujs.position.set(0.3, 0.02, 0.2); ujs.rotation.z = 0.5; g.add(ujs);
  // kis rácsos ablak a hátsó falon: fénylő mező és egy napsugár-kúp
  const ab = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), M(0xfff6e0, 1, 0, { emissive: 0xfff2d8, emissiveIntensity: 2.4 })); ab.position.set(0.3, 2.25, -D / 2 + 0.01); g.add(ab);
  for (let i = 0; i < 4; i++) cyl(g, 0.012, 0.36, vas, 0.12 + i * 0.12, 2.25, -D / 2 + 0.03, 6);
  // (a napsugár-kúp kivéve: kemény szélű, szürke lapnak látszott a képen; a fényt a spot és az ablak adja)
  const nap = new THREE.SpotLight(0xfff0d8, 22, 7, 0.55, 0.6, 1.2); nap.position.set(0.3, 2.3, -D / 2 + 0.2); nap.target.position.set(0.5, 0, 0.6); nap.castShadow = false; g.add(nap, nap.target);
  const amb = new THREE.PointLight(0xc8d0d8, 3.0, 9, 1.5); amb.position.set(0, 2.4, 0.6); g.add(amb);
  g.userData.priccs = [W / 2 - 0.45, 0.48, -0.6];
  g.userData.meret = { W, D, H };
  return g;
}

// ================================================================ rendőrautó-villogó (embléma nélkül)
/** Villogó a jármű tetejére: két fénylő doboz, felváltva (kék). userData.update. */
export function villogo() {
  const g = new THREE.Group(); g.name = 'kellek:villogo';
  box(g, 1.0, 0.08, 0.24, M(0x1a1a1c, 0.5), 0, 0, 0);
  const a = box(g, 0.42, 0.1, 0.2, M(0x2040ff, 0.3, 0, { emissive: 0x2050ff, emissiveIntensity: 0 }), -0.26, 0.09, 0);
  const b = box(g, 0.42, 0.1, 0.2, M(0x2040ff, 0.3, 0, { emissive: 0x2050ff, emissiveIntensity: 0 }), 0.26, 0.09, 0);
  const f = new THREE.PointLight(0x3a5aff, 0, 14, 1.6); f.position.y = 0.3; g.add(f);
  let t = 0; g.userData.update = dt => { t += dt; const k = (t * 3.2) % 1 < 0.5; a.material.emissiveIntensity = k ? 4 : 0.2; b.material.emissiveIntensity = k ? 0.2 : 4; f.intensity = 3 + Math.sin(t * 20) * 1.5; f.position.x = k ? -0.3 : 0.3; };
  return g;
}
