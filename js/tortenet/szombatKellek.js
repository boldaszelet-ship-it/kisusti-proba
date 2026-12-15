// Kisüsti — v9 MAX, a Szombat („Vadászat”) kellékei: a nap indulásakor jönnek, a végén eltűnnek (a statikus helyszín a
// vilag/nap_szombat.js). Eljárásos modellek: a vadászpuska (a vadászok vállán és Feri tartalék golyósa a hármas lesen), a kő,
// a lakat, a könyvelés (nyitott kockás füzet, kézírással), a kutya (a fauna testével és mozgatójával: js/vilag/fauna/), a
// mozgató (akadály mentén csúszó lépés), és a pince belső tere (40 m-rel a pincelejáró alatt, mint a vilag/pince.js
// Kálmán-pincéje: bent a V.talaj és a V.utk.resolve a pince padlójára és falaira szűkül).
import * as THREE from 'three';
import { Epito } from '../vilag/geo.js';
import { tanyaAnyagok } from '../vilag/tanyahaz.js';
import { pbr, koszos } from '../grafika/anyagok.js';
import { belso } from '../vilag/belter/anyag.js';
import { ph } from '../vilag/polyhaven.js';
import { prop } from '../vilag/betolto.js';
import { fajGeo } from '../vilag/fauna/fajok.js';
import { peldany } from '../vilag/fauna/rig.js';
import { Mozgato } from '../vilag/fauna/mozgas.js';
import { PINCE as PSZ } from '../../data/het_szombat.js';

const M = (color, rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));
const kozel = (a, b, k) => a + (b - a) * k;

function vaszon(w, h, rajz) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  rajz(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ================================================================ vadászpuska
let PUSKA_ANYAG = null;
function puskaAnyag() {
  return PUSKA_ANYAG ||= { fa: M(0x5a3620, 0.55), fa2: M(0x3e2414, 0.6), fem: M(0x1d1e21, 0.38, 0.85), fem2: M(0x2c2d31, 0.45, 0.7), lencse: M(0x0b1a22, 0.05, 0.4, { emissive: 0x0a1820, emissiveIntensity: 0.4 }) };
}
/** Golyós vadászpuska távcsővel (helyi +z a cső iránya, a markolat az origóban; ~1,15 m). */
export function puska(tavcso = true) {
  const A = puskaAnyag(), g = new THREE.Group(); g.name = 'kellek:puska';
  // tus: elvékonyodó fa (oldalról nézve trapéz), a markolatnál keskenyebb
  const s = new THREE.Shape();
  s.moveTo(-0.46, -0.075); s.lineTo(-0.46, 0.05); s.lineTo(-0.12, 0.035); s.lineTo(0.0, 0.025); s.lineTo(0.0, -0.035); s.lineTo(-0.1, -0.06); s.lineTo(-0.2, -0.04); s.closePath();
  const tg = new THREE.ExtrudeGeometry(s, { depth: 0.044, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  tg.translate(0, 0, -0.022); tg.rotateY(-Math.PI / 2);
  const tus = new THREE.Mesh(tg, A.fa); g.add(tus);
  const tp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.025), A.fa2); tp.position.set(0, -0.012, -0.47); g.add(tp);   // tustalp (gumi)
  // előagy, tok, závár, cső
  const ea = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.05, 0.36), A.fa); ea.position.set(0, -0.008, 0.2); g.add(ea);
  const tok = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.2), A.fem); tok.position.set(0, 0.03, 0.08); g.add(tok);
  const zv = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 8), A.fem2); zv.rotation.z = Math.PI / 2; zv.position.set(0.04, 0.035, 0.03); g.add(zv);
  const zg = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), A.fem2); zg.position.set(0.076, 0.035, 0.03); g.add(zg);
  const cso = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0125, 0.62, 10), A.fem); cso.rotation.x = Math.PI / 2; cso.position.set(0, 0.035, 0.49); g.add(cso);
  const sz = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 14, Math.PI), A.fem2); sz.position.set(0, -0.045, 0.02); sz.rotation.z = Math.PI; g.add(sz);   // sátorvas
  if (tavcso) {
    const tc = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 14), A.fem2); tc.rotation.x = Math.PI / 2; tc.position.set(0, 0.092, 0.09); g.add(tc);
    for (const [zz, r] of [[-0.05, 0.022], [0.235, 0.026]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, 0.018, 0.07, 14), A.fem2); o.rotation.x = Math.PI / 2; o.position.set(0, 0.092, zz); g.add(o); }
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.023, 16), A.lencse); l.position.set(0, 0.092, 0.271); g.add(l);
    for (const zz of [0.04, 0.14]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 0.016), A.fem); t.position.set(0, 0.065, zz); g.add(t); }
  }
  // szíj: lazán lógó ív a tus és az előagy közt
  const ív = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.06, -0.32), new THREE.Vector3(0, -0.2, -0.05), new THREE.Vector3(0, -0.2, 0.18), new THREE.Vector3(0, -0.03, 0.33)]);
  const szij = new THREE.Mesh(new THREE.TubeGeometry(ív, 16, 0.006, 4), M(0x2a2018, 0.9)); szij.scale.x = 3.2; g.add(szij);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Kő (dobáshoz). */
export function ko() {
  const g = new THREE.IcosahedronGeometry(0.065, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.8 + Math.sin(i * 12.9898) * 0.5 % 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M(0x8a857a, 0.95)); m.castShadow = true; m.name = 'kellek:ko'; return m;
}

/** Lakat a pinceajtón (a kengyel és a test). */
export function lakat() {
  const g = new THREE.Group(), fem = M(0x6a6460, 0.35, 0.9), rez = M(0xb08a4a, 0.4, 0.8);
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.025), rez); g.add(t);
  const k = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 14, Math.PI), fem); k.position.y = 0.032; g.add(k);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.name = 'kellek:lakat';
  return g;
}

// ================================================================ a könyvelés
function konyvLap(bal) {
  return vaszon(512, 700, (q, w, h) => {
    q.fillStyle = '#ece4cf'; q.fillRect(0, 0, w, h);
    // kockás papír, sárgult szél
    q.strokeStyle = 'rgba(70,110,150,0.28)'; q.lineWidth = 1;
    for (let x = 0; x < w; x += 18) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, h); q.stroke(); }
    for (let y = 0; y < h; y += 18) { q.beginPath(); q.moveTo(0, y); q.lineTo(w, y); q.stroke(); }
    const gr = q.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(120,80,30,0.32)'); q.fillStyle = gr; q.fillRect(0, 0, w, h);
    q.fillStyle = '#1d2a55'; q.textBaseline = 'alphabetic';
    const kez = (s, x, y, px, d = 0) => { q.save(); q.translate(x, y); q.rotate(d); q.font = `${px}px "Bradley Hand", "Segoe Script", "Comic Sans MS", cursive`; q.fillText(s, 0, 0); q.restore(); };
    if (bal) {
      kez(PSZ.konyvCim, 26, 58, 25, -0.012);
      q.strokeStyle = '#1d2a55'; q.lineWidth = 2; q.beginPath(); q.moveTo(26, 70); q.lineTo(486, 66); q.stroke();
      PSZ.konyvSorok.slice(0, 3).forEach(([a, b, c], i) => { const y = 132 + i * 170; kez(a, 30, y, 30, -0.01); kez(b, 54, y + 46, 26, 0.004); kez(c, 54, y + 88, 25, -0.006); });
      // Gazsi sora: piros aláhúzás (valaki már olvasta)
      q.strokeStyle = 'rgba(170,30,25,0.85)'; q.lineWidth = 3; q.beginPath(); q.moveTo(28, 312); q.bezierCurveTo(160, 318, 320, 306, 470, 314); q.stroke();
    } else {
      PSZ.konyvSorok.slice(3).forEach(([a, b, c], i) => { const y = 92 + i * 170; kez(a, 30, y, 30, 0.008); kez(b, 54, y + 46, 26, -0.004); kez(c, 54, y + 88, 25, 0.006); });
      kez('Összesen: sok.', 210, 640, 30, -0.03);
      // kávéfolt
      q.strokeStyle = 'rgba(110,70,30,0.35)'; q.lineWidth = 6; q.beginPath(); q.arc(400, 560, 46, 0.3, 5.9); q.stroke();
    }
  });
}
/** Nyitott kockás füzet a két lapjával (helyi: a gerinc az x tengelyen, a lapok +z felé). ~0,42 × 0,3 m. */
export function konyveles() {
  const g = new THREE.Group(); g.name = 'kellek:konyv';
  const bor = M(0x3a1c18, 0.7);
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.006, 0.29), bor); f.position.set(s * 0.104, 0.003, 0); f.rotation.z = -s * 0.05; g.add(f);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.198, 0.012, 0.282), M(0xe8e0c8, 0.9)); l.position.set(s * 0.101, 0.012, 0); l.rotation.z = -s * 0.05; g.add(l);
    // az írott lap a lapköteg gyereke: a köteg tetején ül, és vele együtt dől
    const lap = new THREE.Mesh(new THREE.PlaneGeometry(0.196, 0.28), new THREE.MeshStandardMaterial({ map: konyvLap(s < 0), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }));
    lap.rotation.x = -Math.PI / 2; lap.position.set(0, 0.0062, 0); lap.name = s < 0 ? 'konyv:bal' : 'konyv:jobb'; l.add(lap);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ================================================================ mozgató (vadász, kutya): az akadály mentén csúszó lépés
/**
 * Egy lépés: a fordulás korlátos, nagy fordulásnál lassít, az akadályt (V.utk) oldalra csúszva kerüli. a: {obj, yaw, v, blokk, zig}.
 * Visszaad: a megtett út (m).
 */
export function lepes(V, a, dt, yawCel, vCel, fordul = 4.5, r = 0.32, yFix = null) {
  const dy = szog(yawCel - a.yaw);
  a.yaw += Math.max(-fordul * dt, Math.min(fordul * dt, dy));
  const vc = vCel * (Math.abs(dy) > 1.2 ? 0.35 : 1);
  a.v = kozel(a.v || 0, vc, Math.min(1, dt * (vc > (a.v || 0) ? 3.5 : 6)));
  const o = a.obj.position, x0 = o.x, z0 = o.z;
  if (a.v > 0.01) {
    const szabad = (x, z) => !V.utk.inside(x, z, r) && !V.vizben(x, z);
    const nx = o.x + Math.sin(a.yaw) * a.v * dt, nz = o.z + Math.cos(a.yaw) * a.v * dt;
    if (szabad(nx, nz)) { o.x = nx; o.z = nz; a.blokk = 0; }
    else {
      a.blokk = (a.blokk || 0) + dt;
      const s = (a.zig || 1) > 0 ? 1 : -1, l = a.v * dt;
      let ment = false;
      for (const k of [0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) {
        const y = a.yaw + k * s, ex = o.x + Math.sin(y) * l, ez = o.z + Math.cos(y) * l;
        if (szabad(ex, ez)) { o.x = ex; o.z = ez; a.yaw += k * s * Math.min(1, dt * 6); ment = true; break; }
      }
      if (!ment) { a.yaw += s * dt * 3; a.v *= 0.5; }
      if (a.blokk > 2.5) { a.zig = -s; a.blokk = 0; }
    }
  }
  o.y = yFix ?? V.talaj(o.x, o.z);
  a.obj.rotation.y = a.yaw;
  return Math.hypot(o.x - x0, o.z - z0);
}

// ================================================================ kutya
/** A kutya a fauna testével (fajGeo) és mozgatójával (Mozgato); a viselkedést a nap írja (v, cel.*, fejNez, csovalas). */
export class Kutya {
  constructor(J, v, x, z, ry, nev) {
    this.J = J; this.nev = nev;
    const G = fajGeo('kutya', v), R = peldany(G);
    this.R = R; this.M = new Mozgato(R, 'kutya', (v * 0.37 + 0.13) % 1);
    this.obj = new THREE.Group(); this.obj.name = 'szombat:kutya:' + nev; this.obj.add(R.mesh);
    this.obj.scale.setScalar(1.06);
    this.obj.position.set(x, J.V.talaj(x, z), z); this.yaw = ry; this.obj.rotation.y = ry; this.v = 0;
    J.scene.add(this.obj);
  }
  poz(p = {}) { const c = this.M.cel; for (const k in c) c[k] = p[k] ?? 0; }
  update(dt) { this.M.v = this.v; this.M.update(dt); }
  torol() { this.obj.removeFromParent(); this.R.mesh.skeleton?.dispose?.(); }
}

// ================================================================ a pince
/** A pince méretei (helyi: a lejárat tetejétől befelé −z; a padló a lejárat talaja alatt 40 m-rel). */
export const SZPINCE = { mely: 40, w: 4.4, L: 13, fal: 1.7, r: 2.2, lepcso: 2.6, lepcsoY: 2.2 };

let AN = null;
function A() {
  if (AN) return AN;
  const T = tanyaAnyagok();
  AN = { ...T, vakolat: koszos(pbr('PaintedPlaster015', { meret: 2.2, szin: 0xe8e0cc, nev: 'szpince-vakolat' }), { alapY: -1e4, szin: 0x5a4a30, ero: 1.1 }) };
  return AN;
}
function felirat(szoveg, szoveg2, w = 512, h = 256) {
  return vaszon(w, h, (q) => {
    q.clearRect(0, 0, w, h);
    q.fillStyle = 'rgba(240,236,224,0.92)'; q.font = `bold ${h * 0.17}px "Arial Narrow", Arial, sans-serif`; q.textAlign = 'center';
    q.fillText(szoveg.split(' · ')[0], w / 2, h * 0.3);
    q.font = `${h * 0.1}px "Arial Narrow", Arial, sans-serif`; q.fillText(szoveg.split(' · ').slice(1).join(' · '), w / 2, h * 0.5);
    if (szoveg2) { q.fillStyle = 'rgba(200,40,30,0.95)'; q.font = `bold ${h * 0.11}px "Marker Felt", "Comic Sans MS", cursive`; q.fillText(szoveg2, w / 2, h * 0.78); }
    // koponya (kézzel, filccel)
    q.strokeStyle = 'rgba(200,40,30,0.9)'; q.lineWidth = 5; q.beginPath(); q.arc(w * 0.9, h * 0.32, h * 0.1, 0, 6.3); q.stroke();
    q.beginPath(); q.arc(w * 0.88, h * 0.3, h * 0.02, 0, 6.3); q.arc(w * 0.92, h * 0.3, h * 0.02, 0, 6.3); q.stroke();
  });
}

/**
 * A pince: dongaboltozatos téglapince, lépcső a lejárattól, két oldalt a Gyári metanolos hordói (sablonos felirattal),
 * kannák, ládák, a végében Bokor Lajos asztala (lámpa, a könyvelés, telefon), polc üvegekkel, priccs.
 * o: {x, z, ry, Y}: a lejárat ajtaja (a világban: H6.hely.pince); a belső tér a lejárat alatt SZPINCE.mely-lyel.
 */
export class SzPince {
  constructor(J, o) {
    this.J = J; this.o = o; this.bent = false; this.g = null; this.t = 0;
  }
  _lok(x, z) { const o = this.o, dx = x - o.x, dz = z - o.z, c = Math.cos(o.ry), s = Math.sin(o.ry); return [dx * c - dz * s, dx * s + dz * c]; }
  _vil(lx, lz) { const o = this.o, c = Math.cos(o.ry), s = Math.sin(o.ry); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c]; }
  get padloY() { return this.o.Y - SZPINCE.mely; }
  /** Az asztal (a könyvelés) és a hordósor helye a világban (a padló magasságával). */
  helyek() {
    const P = SZPINCE, z0 = -P.lepcso;
    const [ax, az] = this._vil(0, z0 - P.L + 1.25 + 0.75), [hx, hz] = this._vil(-0.4, z0 - 5.65), [h2x, h2z] = this._vil(0.4, z0 - 7.85);
    return { asztal: [ax, az], hordo: [hx, hz], hordo2: [h2x, h2z], y: this.padloY, konyvY: this.padloY + 0.82 };
  }
  epit() {
    if (this.g) return;
    const P = SZPINCE, An = A(), Y0 = this.padloY;
    const bm = new Map(), B = m => { if (!bm.has(m.uuid)) bm.set(m.uuid, belso(m.clone())); return bm.get(m.uuid); };
    const E = new Epito(), g = new THREE.Group(); g.name = 'szombat:pince';
    g.position.set(this.o.x, Y0, this.o.z); g.rotation.y = this.o.ry;
    const z0 = -P.lepcso, Lb = P.L, zk = z0 - Lb / 2;
    E.doboz(B(An.ko), 0, -0.05, zk + 0.3, P.w + 0.6, 0.1, Lb + 0.8);                         // kőpadló
    for (const sx of [-1, 1]) E.doboz(B(An.tegla), sx * (P.w / 2 + 0.15), P.fal / 2, zk + 0.3, 0.3, P.fal, Lb + 0.8);
    const donga = new THREE.CylinderGeometry(P.r, P.r, Lb + 0.8, 32, 1, true, Math.PI / 2, Math.PI);
    { const U = donga.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * Math.PI * P.r, U.getY(i) * (Lb + 0.8)); }
    const dm = An.tegla.clone(); dm.side = THREE.DoubleSide; belso(dm);
    E.add(donga, dm, 0, P.fal, zk + 0.3, 0, Math.PI / 2, 0);
    // a hátsó fal (téglalap + félkör), a lépcső felőli fal a nyílással
    E.doboz(B(An.vakolat), 0, P.fal / 2, z0 - Lb - 0.1, P.w + 0.6, P.fal, 0.2);
    E.add(new THREE.CircleGeometry(P.r, 32, 0, Math.PI), B(An.vakolat), 0, P.fal, z0 - Lb + 0.01);
    for (const sx of [-1, 1]) E.doboz(B(An.tegla), sx * (P.w / 2 - 0.55), (P.fal + P.r) / 2, z0 + 0.15, 1.4, P.fal + P.r, 0.3);
    E.doboz(B(An.tegla), 0, P.fal + P.r * 0.78, z0 + 0.15, 1.6, P.r * 0.45, 0.3);
    // lépcső fel a lejáratig (a lejárat ajtaja zárt, belülről deszka)
    const n = 9;
    for (let k = 0; k < n; k++) E.doboz(B(An.ko), 0, (k + 0.5) * P.lepcsoY / n - 0.04, z0 + (k + 0.5) * P.lepcso / n, 1.5, (k + 1) * P.lepcsoY / n, P.lepcso / n);
    for (const sx of [-1, 1]) E.doboz(B(An.tegla), sx * 0.95, 2.0, z0 + P.lepcso / 2, 0.4, 4.0, P.lepcso + 0.3);
    E.doboz(B(An.tegla), 0, 3.6, 0.15, 2.3, 0.8, 0.3);
    E.doboz(B(An.deszka), 0, P.lepcsoY + 1.0, 0.02, 1.4, 2.0, 0.06);
    // hordóágyak (gerenda) két oldalt
    for (const sx of [-1, 1]) for (const zz of [z0 - 3.0, z0 - 5.2, z0 - 7.4]) {
      E.doboz(B(An.gerenda), sx * 1.55, 0.12, zz, 1.0, 0.24, 0.16);
      E.doboz(B(An.gerenda), sx * 1.55, 0.12, zz - 0.9, 1.0, 0.24, 0.16);
    }
    // a pince végében Lajos asztala, szék, polc, priccs
    const az = z0 - Lb + 1.25;
    E.doboz(B(An.gerenda), 0, 0.76, az, 1.6, 0.07, 0.8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) E.doboz(B(An.gerenda), sx * 0.7, 0.37, az + sz * 0.32, 0.07, 0.74, 0.07);
    E.doboz(B(An.gerenda), 0, 0.45, az + 0.85, 0.46, 0.05, 0.44); E.doboz(B(An.gerenda), 0, 0.72, az + 1.06, 0.46, 0.5, 0.05);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) E.doboz(B(An.gerenda), sx * 0.2, 0.22, az + 0.85 + sz * 0.19, 0.04, 0.44, 0.04);
    for (const yy of [0.4, 0.95, 1.5]) E.doboz(B(An.gerenda), -P.w / 2 + 0.3, yy, az + 0.2, 0.4, 0.04, 1.6);
    for (const zz of [-0.55, 0.95]) E.doboz(B(An.gerenda), -P.w / 2 + 0.3, 0.85, az + zz * 0.62 + 0.2, 0.4, 1.7, 0.04);
    E.doboz(B(An.gerenda), P.w / 2 - 0.5, 0.35, az + 0.45, 0.8, 0.1, 1.9);   // priccs a jobb falnál
    E.doboz(B(M(0x5a5a48, 0.95)), P.w / 2 - 0.5, 0.44, az + 0.45, 0.72, 0.08, 1.8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) E.doboz(B(An.gerenda), P.w / 2 - 0.5 + sx * 0.32, 0.15, az + 0.45 + sz * 0.85, 0.06, 0.3, 0.06);
    g.add(E.epit('szpince-belso'));
    // hordók (fekve, a fenekük a folyosó felé), vasabroncs, csap; a sablonos felirat a hordó fenekén
    const hordoGeo = new THREE.LatheGeometry([[0, -0.6], [0.44, -0.6], [0.47, -0.55], [0.55, -0.2], [0.57, 0], [0.55, 0.2], [0.47, 0.55], [0.44, 0.6], [0, 0.6]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
    { const U = hordoGeo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 3.2, U.getY(i) * 1.2); }
    const HF = B(pbr('Planks012', { meret: 0.9, szin: 0x7a5232, nev: 'szpince-hordo' })), HV = B(An.vas);
    const HE = new Epito(), fel = belso(new THREE.MeshStandardMaterial({ map: felirat(PSZ.hordoFelirat, PSZ.hordoFelirat2), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.hordok = [];
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) for (let e = 0; e < (k === 2 && sx > 0 ? 1 : 2); e++) {
      const hx = sx * 1.55, hz = z0 - 3.45 - k * 2.2, hy = 0.84 + e * 1.12;
      HE.add(hordoGeo, HF, hx, hy, hz, 0, 0, Math.PI / 2);
      for (const yy of [-0.46, -0.22, 0.22, 0.46]) HE.add(new THREE.TorusGeometry(Math.abs(yy) > 0.3 ? 0.5 : 0.562, 0.013, 4, 24), HV, hx + yy, hy, hz, Math.PI / 2, 0, 0);
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.41), fel); lap.position.set(hx - sx * 0.605, hy, hz); lap.rotation.y = -sx * Math.PI / 2; g.add(lap);
      if (e === 0) HE.henger(B(An.vas), hx - sx * 0.66, hy - 0.25, hz, 0.035, 0.035, 0.1, 8, 0, 0, Math.PI / 2);
      this.hordok.push([hx, hy, hz]);
    }
    g.add(HE.epit('szpince-hordok'));
    // kannák, ládák a hordók előtt; üvegek a polcon; a telefon és a lámpa az asztalon
    const tar = [];
    for (const [k, x, y, z, ry, s] of [['metal_jerrycan', 1.45, 0, z0 - 9.55, 0.3, 1], ['metal_jerrycan', 1.8, 0, z0 - 9.3, 1.2, 1], ['metal_jerrycan', -1.6, 0, z0 - 9.5, -0.4, 1],
      ['wooden_crate_01', -1.6, 0, z0 - 1.3, 0.2, 1], ['wooden_crate_02', -1.6, 0.6, z0 - 1.25, 0.6, 0.8], ['wooden_crate_01', 1.6, 0, z0 - 1.5, -0.25, 1]]) {
      const p = ph(k, x, y, z, ry, g, s); p.traverse(m => { if (m.isMesh) m.material = B(m.material); }); tar.push(p);
    }
    for (let i = 0; i < 7; i++) { const p = prop(i % 3 ? 'food-kit/wine-red' : 'food-kit/bottle-oil', -P.w / 2 + 0.3, 0.97, az - 0.35 + i * 0.16, 0.8, i, g); p.traverse(m => { if (m.isMesh) m.material = B(m.material); }); }
    for (let i = 0; i < 5; i++) { const p = prop('food-kit/wine-red', -P.w / 2 + 0.3, 1.52, az - 0.2 + i * 0.2, 0.8, i * 2, g); p.traverse(m => { if (m.isMesh) m.material = B(m.material); }); }
    // asztali lámpa (búra), telefon (régi, tárcsás), hamutál, a könyvelés helye
    const lampa = new THREE.Group(); lampa.position.set(0.55, 0.8, az - 0.15); g.add(lampa);
    const bura = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.12, 16, 1, true), B(M(0x2d4a32, 0.5, 0.3, { side: THREE.DoubleSide }))); bura.position.y = 0.36; lampa.add(bura);
    const izzo = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })); izzo.position.y = 0.32; lampa.add(izzo);
    { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), B(M(0x2a2a2a, 0.4, 0.8))); r.position.y = 0.17; lampa.add(r);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 14), B(M(0x2a2a2a, 0.4, 0.8))); t.position.y = 0.01; lampa.add(t); }
    const tel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.2), B(M(0x1a1a1a, 0.35))); tel.position.set(-0.55, 0.835, az - 0.1); tel.rotation.y = 0.3; g.add(tel);
    const kagylo = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.16, 4, 8), B(M(0x1a1a1a, 0.35))); kagylo.rotation.z = Math.PI / 2; kagylo.position.set(-0.55, 0.9, az - 0.1); kagylo.rotation.y = 0.3; g.add(kagylo);
    this.konyvHely = new THREE.Vector3(0, 0.8, az - 0.02);
    // a falon: naptár (kitalált: Bokor Lajos polgármester, 2026), a Gyári tábla
    const naptar = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), belso(new THREE.MeshStandardMaterial({ roughness: 0.9, map: vaszon(256, 360, (q, w, h) => {
      q.fillStyle = '#f4efe2'; q.fillRect(0, 0, w, h); q.fillStyle = '#2a4a7a'; q.fillRect(0, 0, w, h * 0.42);
      q.fillStyle = '#f4efe2'; q.font = `bold ${h * 0.06}px Arial`; q.textAlign = 'center'; q.fillText('BOKOR LAJOS', w / 2, h * 0.16); q.font = `${h * 0.045}px Arial`; q.fillText('polgármester · 2026', w / 2, h * 0.24);
      q.font = `italic ${h * 0.04}px Georgia`; q.fillText('„Építjük a falut. Uniós forrásból.”', w / 2, h * 0.35);
      q.fillStyle = '#333'; q.font = `${h * 0.035}px Arial`; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) q.fillText(String(r * 7 + c + 1 <= 31 ? r * 7 + c + 1 : ''), w * (0.12 + c * 0.127), h * (0.52 + r * 0.09));
      q.strokeStyle = '#c0281e'; q.lineWidth = 4; q.beginPath(); q.arc(w * 0.12 + 5 * w * 0.127, h * 0.52 + 2 * h * 0.09 - 8, 16, 0, 6.3); q.stroke();
    }) })));
    naptar.position.set(0.9, 1.45, z0 - Lb + 0.02); g.add(naptar);
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.visible = false; this.J.scene.add(g); this.g = g; this.lampa = izzo;
  }
  /** A falon belüli-e (a lépcső és a folyosó). */
  _belul(lx, lz) { const P = SZPINCE; return Math.abs(lx) < P.w / 2 + 0.6 && lz < 0.6 && lz > -P.lepcso - P.L - 0.6; }
  be(utana) {
    if (this.bent) return;
    this.epit();
    const J = this.J, V = J.V, P = SZPINCE, self = this;
    this._talaj0 = V.talaj; this._res0 = V.utk.resolve;
    V.talaj = function (x, z) {
      if (!self.bent) return self._talaj0.call(this, x, z);
      const [lx, lz] = self._lok(x, z);
      if (self._belul(lx, lz)) return self.padloY + (lz > -P.lepcso ? THREE.MathUtils.clamp((lz + P.lepcso) / P.lepcso, 0, 1) * P.lepcsoY : 0);
      return self._talaj0.call(this, x, z);
    };
    const res0 = this._res0;
    V.utk.resolve = function (pos, R, h) {
      if (!self.bent) return res0.call(this, pos, R, h);
      const [lx, lz] = self._lok(pos.x, pos.z);
      // a lépcsőn keskeny; a hordósor (a falak mentén) és a kannák előtt 0,6 m-ig; a pince végében (az asztal körül) 1 m-ig
      const z0 = -P.lepcso, sz = lz > z0 ? 0.55 : lz > z0 - 9.9 ? 0.95 - R : 1.0;
      const cx = THREE.MathUtils.clamp(lx, -sz, sz), cz = THREE.MathUtils.clamp(lz, z0 - P.L + 0.5, -0.35);
      // az asztal: körbejárható, de nem mész át rajta
      let ax = cx, azz = cz; const tz = z0 - P.L + 1.25;
      if (Math.abs(ax) < 0.8 + R && Math.abs(azz - tz) < 0.4 + R) { const dz = azz - tz; azz = tz + Math.sign(dz || 1) * (0.4 + R); }
      if (ax !== lx || azz !== lz) { const [wx, wz] = self._vil(ax, azz); pos.x = wx; pos.z = wz; return true; }
      return false;
    };
    this.bent = true; this.g.visible = true;
    const [x, z] = this._vil(0, -P.lepcso - 0.5);
    J.jatekos.hely(x, z, THREE.MathUtils.radToDeg(this.o.ry), -8); J.jatekos.camY = null;
    utana?.();
  }
  ki(x, z, yawFok) {
    if (!this.bent) return;
    const J = this.J, V = J.V;
    V.talaj = this._talaj0; V.utk.resolve = this._res0; this.bent = false; this.g.visible = false;
    const L = J.belter?.fenyek; if (L) for (const l of L) { l.intensity = 0; l.position.y = -200; }
    J.jatekos.hely(x, z, yawFok, 0); J.jatekos.camY = null;
  }
  update(dt) {
    if (!this.bent) return;
    this.t += dt;
    const L = this.J.belter?.fenyek; if (!L) return;
    const P = SZPINCE, [lx, lz] = this._vil(0.55, -P.lepcso - P.L + 1.1), [mx, mz] = this._vil(0, -P.lepcso - 4.5);
    L[0].position.set(lx, this.padloY + 1.25, lz); L[0].color.setHex(0xffd090); L[0].intensity = 6.5; L[0].distance = 9;
    L[1].position.set(mx, this.padloY + 2.9, mz); L[1].color.setHex(0xffb870); L[1].intensity = 3.8 * (0.9 + 0.1 * Math.sin(this.t * 9) * Math.sin(this.t * 4.1)); L[1].distance = 10;
  }
  torol() {
    if (this.bent) { const J = this.J; J.V.talaj = this._talaj0; J.V.utk.resolve = this._res0; this.bent = false; }
    this.g?.removeFromParent(); this.g = null;
  }
}
