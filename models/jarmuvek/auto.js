// Kisüsti — két régi autó saját geometriával (B menet, 2026-11-16): a „kombi" (hetvenes-nyolcvanas évekbeli,
// márkajel nélküli, okkersárga, napszítta) és a „platós" (kék fülkés kisteherautó deszkaplatóval).
// Mindkettő kabinja belülről is kész: műszerfal kerek műszerekkel, kétküllős kormány, ülések (a sofőrén golyós
// ülésvédő), visszapillantó tükör fenyőfa-illatosítóval, kazettás rádió. Koordináták: y = 0 a talaj, +z előre,
// a sofőr a bal oldalon (+x) ül. Vissza: a jarmu.js modell-szerződése (lásd ott: MODELL).
import * as THREE from 'three';
import { kopott, vaszon, Epito, profil, kerek, muszer, horgony, lekerekitett, rnd, lampaAnyag, hatsoAnyag, lampaVez } from './alap.js';

// ------------------------------------------------------------------ közös anyagok
const KROM = kopott({ szin: 0xc4c6c8, rough: 0.26, metal: 0.85, rozsda: 0.22, rozsdaY: 0.5, szitt: 0.05, skala: 3 });
const FEKETE_MU = kopott({ szin: 0x1a1918, rough: 0.75, szitt: 0.3, lepattog: 0.05, skala: 2 });
const GUMI_T = new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.9 });
const UVEG = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
const UVEG_SZEL = new THREE.MeshStandardMaterial({ color: 0x8a9c98, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
const MUSZERFAL = kopott({ szin: 0x3a332b, rough: 0.7, szitt: 0.45, lepattog: 0.08, skala: 4 });
const KARPIT = kopott({ szin: 0x8a7458, rough: 0.92, szitt: 0.4, skala: 3 });
const TETOKARPIT = kopott({ szin: 0xd8ccb2, rough: 0.95, szitt: 0.35, sar: 0, skala: 2, oldal: THREE.DoubleSide });
const KORM_BAK = kopott({ szin: 0x2a2623, rough: 0.5, szitt: 0.35, lepattog: 0.15, skala: 9, emissive: 0x0c0a09 });
const ELEFANT = kopott({ szin: 0xa79c86, rough: 0.6, szitt: 0.5, lepattog: 0.1, skala: 6 });
/** Belső derítés (2026-11-28): első személyben a fülke a tető árnyékában szinte fekete volt (a kormány és a műszerfal
 *  eltűnt). Új fényforrás helyett (az minden shadert újrafordítana) a fülke anyagai a saját színük k-szorosát sugározzák,
 *  csak amíg a kamera bent ül (jarmu.js JarmuKezelo). k = 0: az eredeti sugárzás. */
const BELSO = [MUSZERFAL, KARPIT, TETOKARPIT, KORM_BAK, ELEFANT].map(m => [m, m.emissive.clone()]);
const _c = new THREE.Color();
export function belsoFeny(k) { for (const [m, e0] of BELSO) m.emissive.copy(e0).add(_c.copy(m.color).multiplyScalar(k)); }
const PADLO = kopott({ szin: 0x2b2722, rough: 0.98, sar: 0.6, sarY: 0.5, skala: 3 });
const FELNI = kopott({ szin: 0x9d9a92, rough: 0.5, metal: 0.55, rozsda: 0.35, rozsdaY: 0.6, sar: 0.45, sarY: 0.25, skala: 6 });
const INDEX = new THREE.MeshStandardMaterial({ color: 0xc8701c, roughness: 0.35 });
const SZIVACS = kopott({ szin: 0x3c3027, rough: 0.95, szitt: 0.5, lepattog: 0.12, skala: 5 });

const rendszamTex = szoveg => vaszon(256, 56, (c, w, h) => {
  c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1b1b1b'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
  c.fillStyle = '#151515'; c.font = 'bold 38px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(szoveg, w / 2, h / 2 + 2);
  const R = rnd(31); c.globalAlpha = 0.25; for (let i = 0; i < 40; i++) { c.fillStyle = R() < 0.5 ? '#6b4a2a' : '#8a7a60'; c.fillRect(R() * w, R() * h, 2 + R() * 9, 1 + R() * 3); }
});
const rendszam = szoveg => new THREE.MeshStandardMaterial({ map: rendszamTex(szoveg), roughness: 0.6, metalness: 0.2 });
const huto = vaszon(128, 64, (c, w, h) => { c.fillStyle = '#121110'; c.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) { c.fillStyle = '#4c4a46'; c.fillRect(2, y, w - 4, 3); } }, {});
const HUTORACS = new THREE.MeshStandardMaterial({ map: huto, roughness: 0.5, metalness: 0.5 });
// rádió előlap: két gomb között kazettanyílás és skála
const radioTex = vaszon(256, 96, (c, w, h) => {
  c.fillStyle = '#1b1a18'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#b9a77e'; c.fillRect(54, 14, 148, 22); c.fillStyle = '#2a261f'; for (let x = 58; x < 200; x += 9) c.fillRect(x, 26, 1, 8);
  c.fillStyle = '#d2482c'; c.fillRect(118, 16, 2, 18);
  c.fillStyle = '#0d0c0b'; c.fillRect(64, 50, 128, 26); c.strokeStyle = '#555'; c.strokeRect(64, 50, 128, 26);
  c.fillStyle = '#8b877d'; c.font = '11px Arial'; c.fillText('FM  KH  RH', 62, 92);
});
const RADIO = new THREE.MeshStandardMaterial({ map: radioTex, roughness: 0.5, metalness: 0.2 });
// fenyőfa-illatosító (vászon, zöld fenyőforma, felirat nélkül)
const fenyoTex = vaszon(64, 128, (c, w, h) => {
  c.clearRect(0, 0, w, h); c.fillStyle = '#1f7a3a';
  c.beginPath(); c.moveTo(32, 4);
  for (const [x, y] of [[14, 34], [24, 34], [8, 66], [22, 66], [4, 100], [28, 100], [28, 120], [36, 120], [36, 100], [60, 100], [42, 66], [56, 66], [40, 34], [50, 34]]) c.lineTo(x, y);
  c.closePath(); c.fill(); c.fillStyle = '#e9e1b8'; c.font = 'bold 13px Arial'; c.fillText('ERDŐ', 15, 80);
});
// a fülke belseje a tető árnyékában a játék fényelésében majdnem fekete lenne: gyenge saját fény (szórt fény pótlása)
for (const m of [MUSZERFAL, KARPIT, TETOKARPIT, SZIVACS]) m.emissive = m.color.clone().multiplyScalar(0.22);
const FENYO = new THREE.MeshStandardMaterial({ map: fenyoTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });

/** Négyszög négy tetszőleges pontból (ablak). */
function negyszog(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals(); return g;
}
/** Doboz két pont között (oszlop, merevítő); a doboz x tengelye a jármű x tengelye marad, ha a pontok x-e azonos. */
function rud(E, a, b, w, d, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  E.addM(lekerekitett(w, L, d, Math.min(w, d) * 0.35, 2), mat, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
}

/** Kétküllős kormány (a saját XY síkjában, a sofőr a −z oldalon). Vissza: {g (dönthető), forgo, fogas}. */
function kormanykerek(r = 0.19) {
  const E = new Epito(), bak = KORM_BAK;
  E.add(new THREE.TorusGeometry(r, 0.016, 10, 48), bak);
  // két küllő kissé lefelé (klasszikus), középen dudagomb
  for (const s of [-1, 1]) E.cso([0, -0.02, -0.01], [s * r * 0.97, -r * 0.18, 0], 0.012, bak, 8, 0.009);
  E.cso([0, 0, -0.03], [0, -r * 0.95, 0], 0.01, bak);
  E.add(new THREE.CylinderGeometry(0.05, 0.055, 0.04, 20), bak, [0, -0.01, -0.025], [Math.PI / 2, 0, 0]);
  E.add(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16), KROM, [0, -0.01, -0.047], [Math.PI / 2, 0, 0]);
  const forgo = E.kesz('kormany');
  const g = new THREE.Group(); g.add(forgo);
  // kormányoszlop (nem forog)
  const oszlop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, 10), FEKETE_MU); oszlop.rotation.x = Math.PI / 2; oszlop.position.z = 0.18; g.add(oszlop);
  // fogások 10 és 2 óránál: az ujjak előre (+z) futnak a karimán át, a kézhát kifelé-hátra néz
  const fog = {};
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const a = Math.PI / 3, rx = s * Math.sin(a) * r, ry = Math.cos(a) * r;
    const h = horgony(n, [rx, ry, 0], { ujj: [0, 0, 1], hat: [s * Math.sin(a), Math.cos(a), -0.55] }, 0.016);
    forgo.add(h); fog[n] = h;
  }
  return { g, forgo, fogas: fog };
}

/** Ülés (háttámla + ülőlap), opcionálisan golyós ülésvédővel. */
function ules(E, x, z, szel = 0.5, golyos = false, tamla = 0.62) {
  E.add(lekerekitett(szel, 0.14, 0.5, 0.05), KARPIT, [x, 0.42, z]);
  E.add(lekerekitett(szel, tamla, 0.13, 0.05), KARPIT, [x, 0.48 + tamla / 2, z - 0.27], [-0.2, 0, 0]);
  E.add(lekerekitett(szel * 0.55, 0.16, 0.1, 0.04), KARPIT, [x, 0.56 + tamla, z - 0.33], [-0.2, 0, 0]);
  if (golyos) {
    const gy = new THREE.SphereGeometry(0.018, 6, 4), fa = kopott({ szin: 0x9a6a3a, rough: 0.55, szitt: 0.6, skala: 30 });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) E.add(gy, fa, [x - szel * 0.4 + i * szel * 0.1, 0.505, z - 0.2 + j * 0.05]);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0, 0));
    for (let i = 0; i < 9; i++) for (let j = 0; j < 11; j++) {
      const p = new THREE.Vector3(-szel * 0.4 + i * szel * 0.1, -tamla * 0.42 + j * tamla * 0.085, 0.075).applyQuaternion(q);
      E.add(gy, fa, [x + p.x, 0.48 + tamla / 2 + p.y, z - 0.27 + p.z]);
    }
  }
}

/** Fülke-belső: műszerfal, műszerek, kormány, rádió, tükör, illatosító. o: {z0 (a műszerfal hátsó éle), y (felső él), szel} */
function kabin(E, test, o) {
  const z0 = o.z0, yT = o.y, w = o.szel, pd = o.padlo ?? 0.29;
  // műszerfal: profil a teljes szélességben
  E.add(profil([[z0 + 0.36, yT - 0.03], [z0 + 0.2, yT + 0.02], [z0 + 0.04, yT], [z0, yT - 0.06], [z0 + 0.02, yT - 0.24], [z0 + 0.22, yT - 0.44], [z0 + 0.36, yT - 0.44]], w, 0.02), MUSZERFAL);
  // világos (elefántcsont) műszerfal-előlap a sötét, tükröződésmentes tető alatt
  E.add(new THREE.BoxGeometry(w - 0.12, 0.17, 0.012), ELEFANT, [0, yT - 0.15, z0 + 0.004], [-0.1, 0, 0]);
  // műszerárnyékoló a sofőr előtt
  E.add(lekerekitett(0.4, 0.07, 0.16, 0.03), MUSZERFAL, [0.37, yT + 0.02, z0 + 0.03]);
  E.add(lekerekitett(0.34, 0.15, 0.03, 0.01), new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 0.6 }), [0.37, yT - 0.06, z0 - 0.004]);
  // kesztyűtartó, rádió, hamutartó, sebváltó
  E.add(lekerekitett(0.38, 0.14, 0.02, 0.01), MUSZERFAL, [-0.37, yT - 0.14, z0 + 0.012]);
  E.add(new THREE.BoxGeometry(0.06, 0.012, 0.012), KROM, [-0.37, yT - 0.1, z0 - 0.002]);
  E.add(new THREE.BoxGeometry(0.19, 0.07, 0.01), RADIO, [0, yT - 0.15, z0 + 0.006], [0, Math.PI, 0]);
  for (const s of [-1, 1]) E.add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 12), KROM, [s * 0.115, yT - 0.15, z0], [Math.PI / 2, 0, 0]);
  E.cso([0, pd, z0 - 0.12], [0.02, pd + 0.34, z0 - 0.2], 0.009, KROM);
  E.add(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.4 }), [0.02, pd + 0.36, z0 - 0.205]);
  E.add(lekerekitett(0.2, 0.06, 0.24, 0.03), FEKETE_MU, [0, pd + 0.02, z0 - 0.15]);
  // pedálok
  for (const [x, w2] of [[0.48, 0.06], [0.37, 0.07], [0.26, 0.06]]) E.add(new THREE.BoxGeometry(w2, 0.08, 0.015), GUMI_T, [x, pd + 0.08, z0 + 0.12], [-0.6, 0, 0]);
  // napellenzők
  for (const s of [-1, 1]) E.add(lekerekitett(0.4, 0.016, 0.16, 0.006), TETOKARPIT, [s * 0.36, o.teto - 0.035, o.szelvedoTeto - 0.12], [0.05, 0, 0]);
  // műszerek (a sofőr felé, −z irányba néznek)
  const seb = muszer({ r: 0.052, max: 160, lepes: 20, felirat: 'km/h', piros: 130, seed: 11 });
  seb.g.position.set(0.43, yT - 0.06, z0 - 0.02); seb.g.rotation.y = Math.PI; test.add(seb.g);
  const ford = muszer({ r: 0.042, max: 6, lepes: 1, felirat: '×1000', piros: 5, seed: 13 });
  ford.g.position.set(0.31, yT - 0.065, z0 - 0.02); ford.g.rotation.y = Math.PI; test.add(ford.g);
  const benz = muszer({ r: 0.022, max: 4, lepes: 1, szamok: false, piros: -1, seed: 17, szog0: Math.PI * 0.8, szog1: Math.PI * 0.2 });
  benz.g.position.set(0.215, yT - 0.06, z0 - 0.02); benz.g.rotation.y = Math.PI; test.add(benz.g);
  benz.allit(0.9, 1);
  // kormány
  const k = kormanykerek(0.19);
  k.g.position.set(0.37, yT - (o.kormY ?? 0.1), z0 - (o.kormZ ?? 0.28)); k.g.rotation.x = o.kormDoles ?? 0.42; test.add(k.g);
  // belső tükör + illatosító
  E.add(lekerekitett(0.2, 0.06, 0.02, 0.01), FEKETE_MU, [0, o.teto - 0.1, o.szelvedoTeto - 0.06]);
  E.cso([0, o.teto - 0.02, o.szelvedoTeto - 0.04], [0, o.teto - 0.08, o.szelvedoTeto - 0.06], 0.006, FEKETE_MU);
  const illat = new THREE.Group(); illat.position.set(0.0, o.teto - 0.13, o.szelvedoTeto - 0.07); test.add(illat);
  const zsin = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.09, 3), new THREE.MeshBasicMaterial({ color: 0xd8d0c0 })); zsin.position.y = -0.045; illat.add(zsin);
  const fa = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.12), FENYO); fa.position.y = -0.15; illat.add(fa);
  return { seb, ford, korm: k, illat };
}

function kerekek(E, test, d) {
  const out = [];
  for (const [z, elso] of [[d.zE, true], [d.zH, false]]) for (const s of [1, -1]) {
    const tartó = new THREE.Group(); tartó.position.set(s * d.nyom / 2, d.r, z); tartó.scale.x = s;
    const w = kerek({ r: d.r, szel: d.gumiSzel, felni: FELNI, tarcsa: d.tarcsa ? KROM : null, csavar: KROM });
    w.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    tartó.add(w); out.push({ tarto: tartó, w, elso, x: s * d.nyom / 2, z, r: d.r });
  }
  return out;
}

// ================================================================== KOMBI
/** o: {szin, kopas (0–1, a régi kombi 1), rendszam, npc (nincs pálinka a csomagtérben, nincs illatosító-inga),
 *  tetoRud (tetőcsomagtartó, alap: igen)} */
export function kombi(o = {}) {
  const D = { r: 0.3, gumiSzel: 0.17, nyom: 1.36, zE: 1.22, zH: -1.2, tarcsa: true };
  const ko = o.kopas ?? 1, LAMPA = lampaAnyag(), HATSO = hatsoAnyag();
  // a halottaskocsi frissen polírozva: nincs rajta sár, a fényezés tükrösebb
  const FESTEK = kopott({ patina: 0.9 * ko, szin: o.szin ?? 0xc39a46, rough: o.halottas ? 0.22 : 0.5 - (1 - ko) * 0.18, metal: o.halottas ? 0.25 : 0.05, lepattog: 0.35 * ko, rozsda: 0.55 * ko, rozsdaY: 0.48, sar: o.halottas ? 0 : 0.7 * ko + 0.15 * (1 - ko), sarY: 0.48, szitt: o.halottas ? 0.05 : 0.7 * ko + 0.1 * (1 - ko), skala: 1.4, dinamikus: !o.npc });
  const test = new THREE.Group(); test.name = 'kombi:test';
  const E = new Epito(), W = 1.62;
  // karosszéria: üreges (két oldallemez kerékívekkel + motorháztető-blokk + hátsó lemez + padló), hogy a fülke
  // belülről is látsszon (a tömör kihúzás teteje belülről eltakarta a műszerfalat)
  const r0 = 0.385, ya = 0.31;
  const oldal = [
    [2.0, 0.24], [2.07, 0.4], [2.09, 0.62], [2.05, 0.77], [1.5, 0.81], [1.0, 0.87],
    [-1.98, 0.91], [-2.07, 0.86], [-2.09, 0.55], [-2.03, 0.3], [-1.95, 0.24], [-1.2 - r0, 0.24], [-1.2 - r0, ya],
    [-1.2, ya, r0, [Math.PI, 0, true]], [-1.2 + r0, 0.24], [1.22 - r0, 0.24], [1.22 - r0, ya],
    [1.22, ya, r0, [Math.PI, 0, true]], [1.22 + r0, 0.24],
  ];
  for (const s of [-1, 1]) {
    E.add(profil(oldal, 0.05, 0.02), FESTEK, [s * (W / 2 - 0.025), 0, 0]);
    // díszléc a vállvonalon és a küszöbön, gumi ablakkeret-szigetelés
    E.add(new THREE.BoxGeometry(0.012, 0.018, 3.0), KROM, [s * (W / 2 + 0.004), 0.7, -0.45]);
    E.add(new THREE.BoxGeometry(0.01, 0.02, 2.95), GUMI_T, [s * (W / 2 - 0.035), 0.905, -0.5]);
    // kerékjárati dobok belül
    for (const [z, y0] of [[-1.2, 0.3], [1.22, 0.3]]) { E.add(new THREE.BoxGeometry(0.2, 0.05, 0.86), FEKETE_MU, [s * 0.68, 0.69, z]); E.add(new THREE.BoxGeometry(0.03, 0.4, 0.86), FEKETE_MU, [s * 0.575, y0 + 0.19, z]); }
  }
  E.add(profil([[2.0, 0.24], [2.07, 0.4], [2.09, 0.62], [2.05, 0.77], [1.5, 0.81], [1.0, 0.87], [0.92, 0.86], [0.92, 0.66], [1.64, 0.66], [1.64, 0.24]], W - 0.08, 0.04), FESTEK);
  E.add(profil([[-1.95, 0.24], [-1.95, 0.91], [-1.98, 0.91], [-2.07, 0.86], [-2.09, 0.55], [-2.03, 0.3]], W - 0.08, 0.03), FESTEK);
  E.add(new THREE.BoxGeometry(1.0, 0.3, 0.8), FEKETE_MU, [0, 0.42, 1.25]);
  // csere-motorháztető alapozószürkében (2026-11-28, 2. kör): a bontóból jött, sosem fényezték át — egy pillantásra
  // „régi kocsi”; a saját kombin mindig, a forgalomban o.csere-re
  if (o.csere ?? !o.npc) {
    const ALAPOZO = kopott({ patina: 0.8, szin: 0x8b8a84, rough: 0.82, metal: 0.0, lepattog: 0.3, rozsda: 0.45, rozsdaY: 0.6, sar: 0.2, sarY: 0.5, szitt: 0.8, skala: 1.6 });
    E.add(profil([[2.045, 0.773], [1.5, 0.813], [1.04, 0.871], [1.04, 0.881], [1.5, 0.823], [2.045, 0.783]], W - 0.12, 0.004), ALAPOZO);
  }
  E.add(new THREE.BoxGeometry(1.4, 0.004, 0.01), FEKETE_MU, [0, 0.874, 0.99]);
  for (let i = 0; i < 6; i++) E.add(new THREE.BoxGeometry(0.12, 0.006, 0.012), FEKETE_MU, [-0.35 + i * 0.14, 0.876, 0.95]);
  // ablakkeret, oszlopok, tető
  const xb = 0.765, xt = 0.69, yb = 0.9, yt = 1.37;
  for (const s of [-1, 1]) {
    rud(E, [s * xb, yb, 0.98], [s * xt, yt, 0.3], 0.05, 0.085, FESTEK);       // A
    rud(E, [s * xb, yb, -0.13], [s * xt, yt, -0.13], 0.05, 0.09, FESTEK);       // B
    rud(E, [s * xb, yb, -1.05], [s * xt, yt, -1.05], 0.05, 0.12, FESTEK);       // C
    rud(E, [s * (xb - 0.01), yb, -2.03], [s * xt, yt, -1.97], 0.05, 0.1, FESTEK); // D
    rud(E, [s * xt, yt + 0.005, 0.3], [s * xt, yt + 0.005, -1.98], 0.07, 0.05, FESTEK); // tetőél
  }
  E.add(profil([[0.32, yt - 0.02], [0.2, yt + 0.035], [-1.0, yt + 0.045], [-1.97, yt + 0.03], [-1.99, yt - 0.03], [0.3, yt - 0.03]], xt * 2 + 0.04, 0.025), FESTEK);
  // tetőcsomagtartó (két rúd, korlát)
  if (o.tetoRud !== false) for (const s of [-1, 1]) rud(E, [s * 0.6, yt + 0.09, 0.0], [s * 0.6, yt + 0.09, -1.75], 0.025, 0.025, KROM);
  if (o.tetoRud !== false) for (const z of [-0.1, -0.85, -1.65]) { E.add(new THREE.BoxGeometry(1.24, 0.022, 0.03), KROM, [0, yt + 0.095, z]); for (const s of [-1, 1]) E.add(new THREE.BoxGeometry(0.03, 0.06, 0.04), FEKETE_MU, [s * 0.6, yt + 0.055, z]); }
  // üvegek
  const G = new Epito();
  G.add(negyszog([xb - 0.03, yb, 0.97], [-(xb - 0.03), yb, 0.97], [-(xt - 0.02), yt - 0.01, 0.31], [xt - 0.02, yt - 0.01, 0.31]), UVEG_SZEL);
  // halottaskocsi (2026-12-11, temető): a hátsó oldalablak és a hátsó szélvédő helyén fodros, homályos függöny
  // („TEMETKEZÉS” felirat, pálmaág) — a bal oldalon tükrözött textúrával, hogy kívülről mindkét oldalon olvasható legyen
  const FUGG = o.halottas ? fuggonyAnyag() : null;
  for (const s of [-1, 1]) {
    const x0 = s * (xb + 0.003), x1 = s * (xt + 0.006);
    for (const [za, zb] of [[0.9, -0.09], [-0.17, -0.99], [-1.11, -1.93]]) G.add(negyszog([x0, yb + 0.02, za], [x0, yb + 0.02, zb], [x1, yt - 0.03, zb], [x1, yt - 0.03, Math.min(za, za === 0.9 ? 0.36 : za)]), FUGG && za === -1.11 ? FUGG[s > 0 ? 0 : 1] : UVEG);
  }
  G.add(negyszog([xb - 0.05, yb + 0.03, -2.06], [-(xb - 0.05), yb + 0.03, -2.06], [-(xt - 0.03), yt - 0.03, -1.99], [xt - 0.03, yt - 0.03, -1.99]), FUGG ? FUGG[2] : UVEG);
  // lökhárítók, lámpák, hűtőrács, rendszám
  for (const z of [2.12, -2.12]) { E.add(lekerekitett(1.7, 0.09, 0.07, 0.03), KROM, [0, 0.4, z]); for (const s of [-1, 1]) E.add(lekerekitett(0.06, 0.12, 0.05, 0.02), GUMI_T, [s * 0.5, 0.4, z + Math.sign(z) * 0.03]); }
  E.add(new THREE.BoxGeometry(1.0, 0.16, 0.02), HUTORACS, [0, 0.62, 2.085]);
  E.add(new THREE.BoxGeometry(1.04, 0.012, 0.03), KROM, [0, 0.71, 2.085]);
  for (const s of [-1, 1]) {
    E.add(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 24), KROM, [s * 0.64, 0.62, 2.07], [Math.PI / 2, 0, 0]);
    E.add(new THREE.SphereGeometry(0.075, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), LAMPA, [s * 0.64, 0.62, 2.085], [Math.PI / 2, 0, 0], [1, 0.35, 1]);
    E.add(lekerekitett(0.1, 0.05, 0.03, 0.01), INDEX, [s * 0.66, 0.47, 2.09]);
    E.add(lekerekitett(0.1, 0.22, 0.03, 0.01), HATSO, [s * 0.7, 0.68, -2.09]);
    E.add(lekerekitett(0.1, 0.07, 0.031, 0.01), INDEX, [s * 0.7, 0.53, -2.09]);
    // ajtókilincsek, oldaltükör
    for (const z of [0.0, -0.95]) E.add(lekerekitett(0.025, 0.025, 0.14, 0.01), KROM, [s * 0.815, 0.82, z]);
    E.cso([s * 0.79, 0.92, 0.82], [s * 0.88, 0.97, 0.8], 0.01, KROM);
    E.add(new THREE.CylinderGeometry(0.06, 0.055, 0.03, 16), KROM, [s * 0.9, 0.99, 0.79], [Math.PI / 2, 0, 0]);
    // ajtóhézagok (sötét vékony csíkok)
    for (const z of [0.97, -0.12, -1.04]) E.add(new THREE.BoxGeometry(0.004, 0.6, 0.006), FEKETE_MU, [s * 0.812, 0.58, z]);
    // sárfogó a hátsó kerék mögött
    E.add(new THREE.BoxGeometry(0.2, 0.2, 0.01), GUMI_T, [s * 0.67, 0.2, -1.62]);
  }
  const RSZ = rendszam(o.rendszam || 'KIS-142');
  E.add(new THREE.BoxGeometry(0.52, 0.11, 0.01), RSZ, [0, 0.5, 2.125]);
  E.add(new THREE.BoxGeometry(0.52, 0.11, 0.01), RSZ, [0, 0.52, -2.13], [0, Math.PI, 0]);
  E.cso([-0.45, 0.2, -1.9], [-0.47, 0.2, -2.17], 0.025, kopott({ szin: 0x4a3a30, rough: 0.8, metal: 0.4, rozsda: 0.9 }));
  E.cso([-0.6, yt + 0.02, 0.15], [-0.62, yt + 0.6, -0.1], 0.003, KROM);   // antenna
  // ablaktörlők
  for (const p of [0.6, 0.05]) { E.cso([p, 0.9, 0.97], [p - 0.42, 0.915, 0.95], 0.006, FEKETE_MU); E.add(new THREE.BoxGeometry(0.4, 0.012, 0.012), GUMI_T, [p - 0.21, 0.915, 0.955]); }
  // belső: padló, ajtókárpit, tetőkárpit, ülések
  E.add(new THREE.BoxGeometry(1.12, 0.06, 3.1), PADLO, [0, 0.29, -0.5]);
  // ajtókárpit: a kerékívek fölött csak az ív teteje fölött fut (2026-12-11: a sötét halottaskocsin az ív kivágásán át
  // kilátszott a világos kárpit)
  for (const s of [-1, 1]) {
    E.add(new THREE.BoxGeometry(0.03, 0.58, 1.6), KARPIT, [s * 0.75, 0.6, 0.0]);
    E.add(new THREE.BoxGeometry(0.03, 0.19, 1.0), KARPIT, [s * 0.75, 0.795, -1.3]);
  }
  E.add(new THREE.BoxGeometry(1.36, 0.02, 2.3), TETOKARPIT, [0, yt - 0.04, -0.85]);
  ules(E, 0.37, -0.32, 0.5, true); ules(E, -0.37, -0.32, 0.5);
  E.add(lekerekitett(1.36, 0.14, 0.5, 0.05), KARPIT, [0, 0.42, -1.25]); E.add(lekerekitett(1.36, 0.5, 0.12, 0.05), KARPIT, [0, 0.72, -1.52], [-0.2, 0, 0]);
  // csomagtér: egy pokróc és egy damijon (a pálinkás kocsi)
  if (!o.npc) {
  E.add(lekerekitett(1.1, 0.06, 0.4, 0.03), kopott({ szin: 0x6b2e26, rough: 0.97, szitt: 0.4, skala: 6 }), [0.1, 0.33, -1.8]);
  const dami = kopott({ szin: 0x2f5d3a, rough: 0.2, metal: 0.1, szitt: 0.2, atlatszo: true, opacity: 0.8 });
  E.add(new THREE.SphereGeometry(0.15, 16, 12), dami, [-0.4, 0.45, -1.72], [0, 0, 0], [1, 1.1, 1]);
  E.add(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 12), dami, [-0.4, 0.66, -1.72]);
  E.add(new THREE.SphereGeometry(0.152, 10, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), kopott({ szin: 0x8a6a40, rough: 0.95, skala: 25, oldal: THREE.DoubleSide }), [-0.4, 0.45, -1.72], [0, 0, 0], [1.04, 1.12, 1.04]);
  }
  const k = kabin(E, test, { z0: 0.66, y: 0.88, szel: 1.48, teto: yt, szelvedoTeto: 0.32 });
  test.add(E.kesz('kombi:karosszeria'));
  const ug = G.kesz('kombi:uveg', false); test.add(ug);
  const kk = kerekek(E, test, D);
  return {
    test, kerekek: kk, kormany: k.korm, kormanyTipus: 'kerek', fogas: k.korm.fogas, muszer: k, illat: k.illat,
    szem: [0.37, 1.17, -0.2], ules: [0.37, 0.48, -0.36], kiszallOldal: 1,
    meret: { L: D.zE - D.zH, W: D.nyom, hossz: 4.25, szel: 1.66, mag: 1.48 },
    festek: FESTEK, ...lampaVez(LAMPA, HATSO),
    // fénypontok a jármű terében (fényudvar, fénycsóva, kipufogó)
    pont: { elso: [[0.64, 0.62, 2.13], [-0.64, 0.62, 2.13]], hatso: [[0.7, 0.68, -2.13], [-0.7, 0.68, -2.13]], kipufogo: [-0.47, 0.2, -2.2], tetoY: yt + 0.05 },
  };
}

// ================================================================== HALOTTASKOCSI
/** A falusi temetkezési vállalkozó kocsija (2026-12-11, temető): ugyanaz a kombi-karosszéria, mély fekete, frissen
 *  polírozott fényezés, tetőcsomagtartó nélkül, a hátsó oldalablakokon és a hátsó szélvédőn fodros fehér függöny
 *  homályos „TEMETKEZÉS” felirattal és pálmaággal. A hosszított (limuzin) karosszéria külön modell lenne — a vidéki
 *  temetkezési vállalkozó valóban ilyen régi kombival jár. */
export function halottas(o = {}) {
  return kombi({ szin: 0x0b0c0e, kopas: 0.1, tetoRud: false, npc: true, csere: false, rendszam: 'GYS-412', ...o, halottas: true });
}
let FUGG_CACHE = null;
function fuggonyAnyag() {
  if (FUGG_CACHE) return FUGG_CACHE;
  const rajz = (felirat) => (c, w, h) => {
    // fodros függöny: függőleges redők (világos–árnyék sávok), alul csipkés szegély
    const g = c.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, i % 2 ? '#d9d6cf' : '#f4f2ec');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(120,115,105,0.25)'; for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 1, h);
    c.fillStyle = '#f7f5f0'; for (let x = 0; x < w; x += 14) { c.beginPath(); c.arc(x + 7, h - 6, 7, 0, Math.PI); c.fill(); }
    // homályosított (maratott) embléma: kereszt két pálmaág közt
    c.save(); c.translate(w / 2, h * 0.42); c.fillStyle = 'rgba(150,150,150,0.55)';
    c.fillRect(-4, -36, 8, 62); c.fillRect(-18, -22, 36, 7);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { c.save(); c.translate(s * (14 + i * 3), 20 - i * 6); c.rotate(s * (0.7 + i * 0.05)); c.beginPath(); c.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    c.restore();
    if (felirat) { c.fillStyle = 'rgba(110,110,110,0.7)'; c.font = 'bold 30px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.fillText('TEMETKEZÉS', w / 2, h * 0.86); }
  };
  const t = vaszon(512, 256, rajz(true)), tT = vaszon(512, 256, rajz(true)), tH = vaszon(512, 256, rajz(false));
  tT.wrapS = THREE.RepeatWrapping; tT.repeat.x = -1; tT.offset.x = 1;   // a bal oldalon kívülről is olvasható
  FUGG_CACHE = [t, tT, tH].map(map => new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, emissive: 0x1a1a18 }));
  return FUGG_CACHE;
}

// ================================================================== PLATÓS
export function platos(o = {}) {
  const D = { r: 0.33, gumiSzel: 0.19, nyom: 1.46, zE: 1.45, zH: -1.3, tarcsa: false };
  const LAMPA = lampaAnyag(), HATSO = hatsoAnyag();
  const FESTEK = kopott({ patina: 0.3 + 0.6 * (o.kopas ?? 1), dinamikus: !o.npc, szin: o.szin ?? 0x40607a, rough: 0.55, metal: 0.05, lepattog: 0.45, rozsda: 0.6, rozsdaY: 0.6, sar: 0.75, sarY: 0.55, szitt: 0.75, skala: 1.3 });
  const PLATO_FEM = kopott({ szin: 0x6c6a63, rough: 0.7, metal: 0.3, lepattog: 0.2, rozsda: 0.75, rozsdaY: 0.9, sar: 0.6, sarY: 0.5, skala: 2 });
  const deszkaTex = vaszon(256, 256, (c, w, h) => {
    const R = rnd(5);
    for (let y = 0; y < h; y += 32) {
      const t = 120 + R() * 40 | 0; c.fillStyle = `rgb(${t},${t * 0.78 | 0},${t * 0.52 | 0})`; c.fillRect(0, y, w, 31);
      c.globalAlpha = 0.25; for (let i = 0; i < 26; i++) { c.fillStyle = R() < 0.5 ? '#3a2a1a' : '#c8a878'; c.fillRect(0, y + R() * 30, w, 1); } c.globalAlpha = 1;
      c.fillStyle = '#20160d'; c.fillRect(0, y + 31, w, 1);
      c.fillStyle = '#6b6560'; for (const x of [12, w - 16]) { c.beginPath(); c.arc(x, y + 16, 3, 0, 7); c.fill(); }
    }
  }, { ismet: [1, 1] });
  const DESZKA = kopott({ map: deszkaTex, rough: 0.9, sar: 0.4, sarY: 1.0, szitt: 0.5, skala: 3 });
  const test = new THREE.Group(); test.name = 'platos:test';
  const E = new Epito(), W = 1.7;
  const r0 = 0.41, ya = 0.34;
  // fülke + motorház: rövid orr, magas fülke; üregesen (oldallemezek + orr-blokk + padló + hátfal)
  const oldal = [
    [2.12, 0.3], [2.18, 0.45], [2.19, 0.82], [2.13, 0.92], [1.45, 0.97], [1.25, 1.0], [0.9, 1.02],
    [-0.3, 1.03], [-0.32, 0.62], [-0.36, 0.32], [1.45 - r0, 0.3], [1.45 - r0, ya],
    [1.45, ya, r0, [Math.PI, 0, true]], [1.45 + r0, 0.3],
  ];
  for (const s of [-1, 1]) {
    E.add(profil(oldal, 0.05, 0.02), FESTEK, [s * (W / 2 - 0.025), 0, 0]);
    E.add(new THREE.BoxGeometry(0.01, 0.02, 1.5), GUMI_T, [s * (W / 2 - 0.035), 1.035, 0.47]);
    E.add(new THREE.BoxGeometry(0.2, 0.05, 0.9), FEKETE_MU, [s * 0.73, 0.78, 1.45]); E.add(new THREE.BoxGeometry(0.03, 0.44, 0.9), FEKETE_MU, [s * 0.62, 0.55, 1.45]);
  }
  E.add(profil([[2.12, 0.3], [2.18, 0.45], [2.19, 0.82], [2.13, 0.92], [1.45, 0.97], [1.3, 1.0], [1.25, 1.005], [1.2, 0.99], [1.2, 0.8], [1.9, 0.8], [1.9, 0.3]], W - 0.08, 0.04), FESTEK);
  E.add(new THREE.BoxGeometry(W - 0.08, 0.72, 0.05), FESTEK, [0, 0.66, -0.32]);
  E.add(new THREE.BoxGeometry(1.0, 0.36, 0.8), FEKETE_MU, [0, 0.5, 1.45]);
  E.add(new THREE.BoxGeometry(1.5, 0.004, 0.01), FEKETE_MU, [0, 1.015, 0.98]);
  // a jobb ajtó cserélt, kifakult téglavörös (2026-11-28, 2. kör), krómkilinccsel
  if (o.csere ?? !o.npc) {
    const AJTO = kopott({ patina: 0.95, szin: 0x8f4436, rough: 0.6, metal: 0.03, lepattog: 0.5, rozsda: 0.5, rozsdaY: 0.62, sar: 0.7, sarY: 0.55, szitt: 0.85, skala: 1.3 });
    E.add(new THREE.BoxGeometry(0.008, 0.6, 1.16), AJTO, [-(W / 2 + 0.004), 0.67, 0.36]);
    E.add(lekerekitett(0.025, 0.025, 0.14, 0.01), KROM, [-(W / 2 + 0.016), 0.9, 0.0]);
  }
  const xb = 0.8, xt = 0.74, yb = 1.04, yt = 1.62, zf = 1.25, zft = 0.8;
  for (const s of [-1, 1]) {
    rud(E, [s * xb, yb, zf], [s * xt, yt, zft], 0.06, 0.09, FESTEK);
    rud(E, [s * xb, yb, -0.27], [s * xt, yt, -0.27], 0.06, 0.1, FESTEK);
    rud(E, [s * xt, yt + 0.005, zft], [s * xt, yt + 0.005, -0.3], 0.07, 0.06, FESTEK);
    rud(E, [s * xb, yb, zf - 0.02], [s * xb, yb, -0.28], 0.04, 0.04, FESTEK);
  }
  E.add(profil([[zft + 0.02, yt - 0.02], [zft - 0.1, yt + 0.04], [-0.33, yt + 0.045], [-0.35, yt - 0.03], [zft, yt - 0.03]], xt * 2 + 0.04, 0.025), FESTEK);
  E.add(new THREE.BoxGeometry(xt * 2, yt - yb + 0.02, 0.05), FESTEK, [0, (yt + yb) / 2, -0.32]);   // fülke hátfala felül
  // hátsó kis ablak a fülke hátfalán (sötét üveg betét)
  const G = new Epito();
  G.add(negyszog([xb - 0.03, yb, zf - 0.01], [-(xb - 0.03), yb, zf - 0.01], [-(xt - 0.02), yt - 0.01, zft + 0.01], [xt - 0.02, yt - 0.01, zft + 0.01]), UVEG_SZEL);
  G.add(new THREE.PlaneGeometry(0.9, 0.3), UVEG, [0, 1.38, -0.292]);
  for (const s of [-1, 1]) G.add(negyszog([s * (xb + 0.004), yb + 0.02, zf - 0.07], [s * (xb + 0.004), yb + 0.02, -0.22], [s * (xt + 0.006), yt - 0.03, -0.22], [s * (xt + 0.006), yt - 0.03, zft + 0.02]), UVEG);
  // alváz, plató: hosszanti tartók, padló deszka, oldalfalak (lehajtható), sarokoszlopok
  for (const s of [-1, 1]) E.add(new THREE.BoxGeometry(0.1, 0.14, 4.2), PLATO_FEM, [s * 0.42, 0.5, -0.3]);
  const p0 = -0.42, p1 = -2.5, py = 0.78, pw = 1.8;
  E.add(new THREE.BoxGeometry(pw, 0.05, p0 - p1), DESZKA, [0, py, (p0 + p1) / 2]);
  for (const s of [-1, 1]) {
    E.add(new THREE.BoxGeometry(0.035, 0.36, p0 - p1), DESZKA, [s * (pw / 2 - 0.018), py + 0.2, (p0 + p1) / 2]);
    for (const z of [p0 - 0.02, p1 + 0.02, (p0 + p1) / 2]) E.add(new THREE.BoxGeometry(0.05, 0.42, 0.05), PLATO_FEM, [s * (pw / 2 - 0.02), py + 0.2, z]);
    E.add(new THREE.BoxGeometry(0.04, 0.03, p0 - p1), PLATO_FEM, [s * (pw / 2 - 0.018), py + 0.39, (p0 + p1) / 2]);
    // sárvédő a hátsó kerék fölött (íves lemez)
    E.add(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 20, 1, true, -Math.PI / 2, Math.PI), PLATO_FEM, [s * 0.73, 0.33, D.zH], [0, 0, Math.PI / 2]);
  }
  for (const z of [p0, p1]) { E.add(new THREE.BoxGeometry(pw, 0.36, 0.035), DESZKA, [0, py + 0.2, z]); E.add(new THREE.BoxGeometry(pw, 0.03, 0.04), PLATO_FEM, [0, py + 0.39, z]); }
  // a platón: egy rozsdás kanna és egy összehajtott ponyva kötéllel
  E.add(lekerekitett(0.17, 0.32, 0.26, 0.03), kopott({ szin: 0x5f6b3a, rough: 0.6, metal: 0.3, lepattog: 0.5, rozsda: 0.6, rozsdaY: 1.2, skala: 6 }), [0.55, py + 0.19, -0.45]);
  E.add(lekerekitett(0.9, 0.12, 0.55, 0.05), kopott({ szin: 0x4b5a3c, rough: 0.97, szitt: 0.5, sar: 0.4, sarY: 1.0, skala: 4 }), [-0.3, py + 0.085, -2.0]);
  // lökhárító, lámpák, hűtőrács, rendszám, tükrök
  E.add(lekerekitett(1.78, 0.14, 0.1, 0.03), PLATO_FEM, [0, 0.42, 2.2]);
  E.add(new THREE.BoxGeometry(1.1, 0.28, 0.02), HUTORACS, [0, 0.72, 2.19]);
  for (const s of [-1, 1]) {
    E.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 24), KROM, [s * 0.68, 0.74, 2.17], [Math.PI / 2, 0, 0]);
    E.add(new THREE.SphereGeometry(0.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), LAMPA, [s * 0.68, 0.74, 2.19], [Math.PI / 2, 0, 0], [1, 0.35, 1]);
    E.add(lekerekitett(0.11, 0.06, 0.03, 0.01), INDEX, [s * 0.68, 0.56, 2.2]);
    E.add(lekerekitett(0.16, 0.08, 0.04, 0.01), HATSO, [s * 0.7, 0.62, p1 - 0.03]);
    E.cso([s * 0.83, 1.2, 1.1], [s * 1.0, 1.3, 1.1], 0.012, FEKETE_MU);
    E.add(lekerekitett(0.03, 0.2, 0.12, 0.01), FEKETE_MU, [s * 1.02, 1.3, 1.1]);
    E.add(lekerekitett(0.025, 0.025, 0.13, 0.01), KROM, [s * 0.86, 0.92, 0.1]);
    E.add(new THREE.BoxGeometry(0.004, 0.62, 0.006), FEKETE_MU, [s * 0.852, 0.68, 1.2]); E.add(new THREE.BoxGeometry(0.004, 0.62, 0.006), FEKETE_MU, [s * 0.852, 0.68, -0.25]);
    E.add(lekerekitett(0.14, 0.05, 0.3, 0.02), PLATO_FEM, [s * 0.87, 0.36, 0.45]);   // fellépő
  }
  E.add(new THREE.BoxGeometry(0.52, 0.11, 0.01), rendszam(o.rendszam || 'SZB-208'), [0, 0.42, 2.255]);
  E.add(new THREE.BoxGeometry(0.52, 0.11, 0.01), rendszam(o.rendszam || 'SZB-208'), [0, 0.55, p1 - 0.04], [0, Math.PI, 0]);
  E.cso([0.5, 0.35, -1.6], [0.55, 0.33, -2.3], 0.03, kopott({ szin: 0x4a3a30, rough: 0.8, metal: 0.4, rozsda: 0.9 }));
  // belső
  E.add(new THREE.BoxGeometry(1.56, 0.04, 1.5), PADLO, [0, 0.62, 0.45]);
  for (const s of [-1, 1]) E.add(new THREE.BoxGeometry(0.03, 0.4, 1.4), KARPIT, [s * 0.79, 0.85, 0.45]);
  E.add(new THREE.BoxGeometry(1.44, 0.02, 1.05), TETOKARPIT, [0, yt - 0.04, 0.24]);
  E.add(new THREE.BoxGeometry(1.5, 0.6, 0.03), KARPIT, [0, 0.95, -0.28]);
  // pad-ülés (egy darab, kopott műbőr) — a sofőr a bal oldalon
  E.add(lekerekitett(1.4, 0.14, 0.48, 0.05), SZIVACS, [0, 0.79, 0.1]);
  E.add(lekerekitett(1.4, 0.5, 0.12, 0.05), SZIVACS, [0, 1.1, -0.15], [-0.15, 0, 0]);
  const k = kabin(E, test, { z0: 0.95, y: 1.03, szel: 1.56, teto: yt, szelvedoTeto: zft + 0.02, padlo: 0.64, kormZ: 0.3, kormY: 0.03, kormDoles: 0.62 });
  // a műszerfal és a kormány a magasabb ülésponthoz
  test.add(E.kesz('platos:karosszeria'));
  test.add(G.kesz('platos:uveg', false));
  const kk = kerekek(E, test, D);
  return {
    test, kerekek: kk, kormany: k.korm, kormanyTipus: 'kerek', fogas: k.korm.fogas, muszer: k, illat: k.illat,
    szem: [0.37, 1.45, 0.1], ules: [0.37, 0.85, 0.05], kiszallOldal: 1,
    meret: { L: D.zE - D.zH, W: D.nyom, hossz: 4.7, szel: 1.8, mag: 1.7 },
    rakter: { y: py + 0.03, z0: p0, z1: p1, szel: pw },
    festek: FESTEK, ...lampaVez(LAMPA, HATSO),
    pont: { elso: [[0.68, 0.74, 2.23], [-0.68, 0.74, 2.23]], hatso: [[0.7, 0.62, p1 - 0.07], [-0.7, 0.62, p1 - 0.07]], kipufogo: [0.55, 0.33, -2.33], tetoY: yt + 0.05 },
  };
}
