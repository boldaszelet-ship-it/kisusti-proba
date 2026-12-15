// Kisüsti — v9 MAX, a Péntek kellékei (js/tortenet/pentek.js használja; csak aznap, a nap végén eltűnnek): a lagzi
// rendezvénysátra (alumínium vázas, fehér ponyva, fodros szegély, feltekert oldalfal), a fényfüzérek (izzósor
// belógással), a színpad a zenekar felszerelésével és a felirattal, a parkett, a hosszú asztalok fehér terítővel,
// monoblokk székekkel, terítékkel, a főasztal, a pult a csapolt hordóval, a tiszta hordók rakása, a lepedő a műsorhoz,
// Lacika Gyári kannája, nagyapa laposüvege, a vőfélybot és a vőfély puskája.
//
// Saját geometria (az Epito anyagonként egy hálóba vonja össze: kevés rajzhívás), a Poly Haven-kellékek (hordó, szék,
// kanna) a meglévő betöltőből (vilag/polyhaven.js). Helyi tér: x kelet, z a színpadtól (észak, −) a bejárat (dél, +) felé.
import * as THREE from 'three';
import { Epito, rudGeo } from '../vilag/geo.js';
import { pbr } from '../grafika/anyagok.js';
import { PH, ph } from '../vilag/polyhaven.js';
import { zsuzsi } from '../fegyver/modellek.js';

const M = (color, rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

/** A sátor méretei (helyi tér). A motor ezekből számolja a díszlet helyeit. */
export const SATOR = {
  w: 14, l: 22, eresz: 2.7, gerinc: 4.7, mezo: 3.667,         // 6 mező a hossz mentén
  szinpad: { x0: -3.6, x1: 3.6, z0: -10.9, z1: -8.0, h: 0.62 },
  parkett: { x: 0, z: -3.4, w: 6.4, l: 8.2, h: 0.2 },
  foasztal: { x: -5.3, z0: -7.2, z1: -2.6 },                   // Ernő és Lajos asztala (a parkett felé néz)
  pult: { x: 5.9, z: -5.4 },                                    // a pult: rajta a csapolt hordó
  tisztaHordo: { x: 9.4, z: -9.6 },                             // a tiszta hordók a sátor mögött (keleti sarok)
  asztalSor: [{ x: -4.7, z0: -0.8, z1: 9.6 }, { x: 4.7, z0: -0.8, z1: 9.6 }],
  lepedo: { z: -9.3, w: 2.8, h: 2.3 },
};

// ------------------------------------------------------------------ anyagok (egyszer)
let A = null;
function anyagok() {
  if (A) return A;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  // ponyva: finom szövés, enyhe foltosság (eső, idő), a varratok csíkja
  c.fillStyle = '#f2efe6'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const x = Math.random() * 256, y = Math.random() * 256, v = 225 + Math.random() * 25; c.fillStyle = `rgba(${v},${v - 3},${v - 10},0.35)`; c.fillRect(x, y, 1.4, 1.4); }
  for (let y = 0; y < 256; y += 3) { c.fillStyle = 'rgba(120,110,90,0.035)'; c.fillRect(0, y, 256, 1); }
  for (let k = 0; k < 7; k++) { const x = Math.random() * 256, y = Math.random() * 256, r = 18 + Math.random() * 40; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(150,140,110,0.08)'); g.addColorStop(1, 'rgba(150,140,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
  c.fillStyle = 'rgba(110,100,80,0.18)'; c.fillRect(0, 126, 256, 3);
  const pt = new THREE.CanvasTexture(cv); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 4;
  // terítő: damaszt minta (fehér a fehéren)
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 128; const d = cv2.getContext('2d');
  d.fillStyle = '#f7f5ef'; d.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 4; k++) { d.strokeStyle = 'rgba(200,195,180,0.5)'; d.lineWidth = 2; d.beginPath(); d.ellipse(32 + (k % 2) * 64, 32 + (k >> 1) * 64, 20, 12, k * 0.8, 0, Math.PI * 2); d.stroke(); }
  const tt = new THREE.CanvasTexture(cv2); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.colorSpace = THREE.SRGBColorSpace;
  A = {
    ponyva: new THREE.MeshStandardMaterial({ name: 'sator-ponyva', map: pt, color: 0xffffff, roughness: 0.92, side: THREE.DoubleSide, emissive: 0x2a2418, emissiveIntensity: 0.25 }),
    alu: M(0xc8ccd0, 0.35, 0.85),
    fa: pbr('Planks012', { meret: 1.2, szin: 0xe2c8a4, nev: 'parkett' }),
    szinpad: pbr('PaintedWood009C', { meret: 1.4, szin: 0x6a4a36, nev: 'szinpad' }),
    terito: new THREE.MeshStandardMaterial({ name: 'terito', map: tt, roughness: 0.85 }),
    asztalLab: M(0x4a4038, 0.6, 0.5),
    tanyer: M(0xf4f2ec, 0.28),
    uveg: new THREE.MeshPhysicalMaterial({ color: 0xe8f0f0, roughness: 0.08, transmission: 0.0, transparent: true, opacity: 0.42, metalness: 0 }),
    palinka: M(0xe8c070, 0.15, 0, { transparent: true, opacity: 0.75 }),
    szalveta: M(0xb8282c, 0.8),
    virag: [M(0xd84a5a, 0.7), M(0xf0e2a8, 0.7), M(0xe88a3a, 0.7)],
    level: M(0x3f6a34, 0.8),
    fekete: M(0x18181a, 0.55, 0.1),
    hangszoro: M(0x222226, 0.7),
    membran: M(0x3a3a40, 0.4, 0.2),
    szinti: M(0x1c1c20, 0.35, 0.3),
    billentyu: M(0xf2f2ee, 0.3),
    fuzer: M(0x2a2a2a, 0.7),
    izzo: new THREE.MeshBasicMaterial({ color: 0xffd08a, toneMapped: false }),
    izzoSzines: [new THREE.MeshBasicMaterial({ color: 0xff7a5a, toneMapped: false }), new THREE.MeshBasicMaterial({ color: 0x8ad0ff, toneMapped: false }), new THREE.MeshBasicMaterial({ color: 0xffe07a, toneMapped: false }), new THREE.MeshBasicMaterial({ color: 0x9aff8a, toneMapped: false })],
    lepedo: new THREE.MeshStandardMaterial({ name: 'lepedo', color: 0xfff4e0, roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.82, emissive: 0xffc890, emissiveIntensity: 0.0 }),
    szalag: [M(0xc8323a, 0.7), M(0xf2f0ea, 0.7), M(0x3a7a3a, 0.7)],
    szek: M(0xf0f0ec, 0.45),
    kenyer: M(0xc8904a, 0.85),
    pult: pbr('Planks012', { meret: 0.8, forg: Math.PI / 2, szin: 0x8a6040, nev: 'pult' }),
  };
  return A;
}

/** A felirat a színpad fölött (canvas): „RICSI & SZABINA”, kézzel festett molinó. */
function molino(szoveg, w, h) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const c = cv.getContext('2d');
  c.fillStyle = '#f6efe0'; c.fillRect(0, 0, cv.width, cv.height);
  c.strokeStyle = '#b8282c'; c.lineWidth = 14; c.strokeRect(12, 12, cv.width - 24, cv.height - 24);
  c.fillStyle = '#7a1a1e'; c.font = `bold ${Math.round(cv.height * 0.5)}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(szoveg, cv.width / 2, cv.height * 0.54);
  for (let x = 40; x < cv.width; x += 120) { c.fillStyle = '#3a7a3a'; c.beginPath(); c.ellipse(x, 30, 16, 7, 0.4, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c8323a'; c.beginPath(); c.arc(x + 22, 30, 8, 0, Math.PI * 2); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }));
  return m;
}

/** A Poly Haven-modell hálói (a saját terükben) az Epito-ba, (x, y, z, ry) helyre, s léptékkel. */
function phBe(E, id, x, y, z, ry = 0, s = 1) {
  const src = PH[id]; if (!src) return false;
  src.scene.updateMatrixWorld(true);
  const T = new THREE.Matrix4().compose(new THREE.Vector3(x, y - src.alj * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
  src.scene.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(T);
    E.add(g, o.material, 0, 0, 0);
  });
  return true;
}

// ------------------------------------------------------------------ a sátor
/** A rendezvénysátor (a díszlet statikus része, egy csoport). Visszaad: {g, fuzerek (izzó-példányhálók), fenyek}. */
export function lagziSator() {
  const a = anyagok(), S = SATOR, E = new Epito(), g = new THREE.Group(); g.name = 'pentek:sator';
  const hw = S.w / 2, hl = S.l / 2, n = Math.round(S.l / S.mezo);
  // váz: oszlopok, ereszgerenda, szaru, kötőgerenda
  for (let i = 0; i <= n; i++) {
    const z = -hl + i * S.mezo;
    for (const s of [-1, 1]) {
      E.add(rudGeo([s * hw, 0, z], [s * hw, S.eresz, z], 0.045, 10), a.alu);
      E.henger(a.alu, s * hw, 0.02, z, 0.11, 0.11, 0.04, 12);                            // talplemez
      E.add(rudGeo([s * hw, S.eresz, z], [0, S.gerinc, z], 0.04, 8), a.alu);           // szarufa
    }
    E.add(rudGeo([-hw, S.eresz, z], [hw, S.eresz, z], 0.025, 6), a.alu);                // kötőgerenda (a fényfüzér ide köt)
  }
  for (const s of [-1, 1]) E.add(rudGeo([s * hw, S.eresz, -hl], [s * hw, S.eresz, hl], 0.035, 8), a.alu);
  E.add(rudGeo([0, S.gerinc, -hl], [0, S.gerinc, hl], 0.035, 8), a.alu);
  // tető: két lejtős lap mezőnként, enyhe belógással (a ponyva a szarufák közt kissé lehajlik)
  const tetoLap = (s) => {
    const nx = 10, nz = 24, pos = [], idx = [], uv = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / nz, z = -hl + v * S.l;
      const x = s * hw * (1 - u), y = S.eresz + (S.gerinc - S.eresz) * u;
      const fm = (v * n) % 1, bel = Math.sin(Math.PI * fm) * Math.sin(Math.PI * u) * 0.09;
      pos.push(x, y - bel + 0.02, z); uv.push(u * 2.2, v * 6);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  };
  E.add(tetoLap(-1), a.ponyva); E.add(tetoLap(1), a.ponyva);
  // oromfal: a színpad felőli (északi) vége zárt (háttér a zenekarnak), a déli bejárat felül oromháromszög
  const orom = (z, teljes) => {
    const sh = new THREE.Shape(); sh.moveTo(-hw, teljes ? 0 : S.eresz); sh.lineTo(hw, teljes ? 0 : S.eresz); sh.lineTo(hw, S.eresz); sh.lineTo(0, S.gerinc); sh.lineTo(-hw, S.eresz); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh); const U = geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / 3, U.getY(i) / 3);
    E.add(geo, a.ponyva, 0, 0, z);
  };
  orom(-hl, true); orom(hl, false);
  // fodros szegély (valance) az eresz alatt, körben: fehér hullám, piros paszpóllal
  const fodor = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), db = Math.round(L / 0.55), ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
    for (let k = 0; k < db; k++) {
      const u = (k + 0.5) / db, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
      const geo = new THREE.CircleGeometry(0.29, 12, Math.PI, Math.PI); E.add(geo, a.ponyva, x, S.eresz - 0.02, z, ry);
    }
    E.add(rudGeo([x0, S.eresz + 0.01, z0], [x1, S.eresz + 0.01, z1], 0.018, 6), a.szalag[0]);
  };
  fodor(-hw, -hl, -hw, hl); fodor(hw, -hl, hw, hl); fodor(-hw, hl, hw, hl);
  // feltekert oldalfal: a hosszanti oldalakon a ponyva hengerként az eresz alatt, kötéllel
  for (const s of [-1, 1]) { E.add(rudGeo([s * (hw + 0.05), S.eresz - 0.32, -hl + 0.1], [s * (hw + 0.05), S.eresz - 0.32, hl - 0.1], 0.13, 12), a.ponyva); }
  // parkett: lerakott táblák, a sarkokon szegőléc
  // bérelt táncparkett dobogón (0,2 m): a fű nem nő át rajta
  { const P = S.parkett; E.doboz(a.fa, P.x, P.h / 2, P.z, P.w, P.h, P.l); for (const s of [-1, 1]) { E.doboz(a.asztalLab, P.x + s * P.w / 2, P.h / 2 + 0.01, P.z, 0.06, P.h + 0.02, P.l); E.doboz(a.asztalLab, P.x, P.h / 2 + 0.01, P.z + s * P.l / 2, P.w, P.h + 0.02, 0.06); } }
  // színpad: dobogó lépcsővel, a zenekar felszerelése
  { const P = S.szinpad, cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2, w = P.x1 - P.x0, l = P.z1 - P.z0;
    E.doboz(a.szinpad, cx, P.h / 2, cz, w, P.h, l);
    E.doboz(a.fekete, cx, P.h / 2, P.z1 + 0.005, w, P.h - 0.04, 0.02);                    // a dobogó eleje feketére festve
    for (let k = 0; k < 3; k++) E.doboz(a.szinpad, P.x1 - 0.55, P.h * (k + 0.5) / 3.4, P.z1 + 0.25 + (2 - k) * 0.28, 0.9, 0.06, 0.3);
    // hangfalak állványon a két szélen
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.35);
      E.add(rudGeo([x, P.h, cz + 0.6], [x, P.h + 1.3, cz + 0.6], 0.025, 8), a.alu);
      E.doboz(a.hangszoro, x, P.h + 1.75, cz + 0.6, 0.48, 0.72, 0.42);
      E.henger(a.membran, x, P.h + 1.88, cz + 0.6 + 0.215, 0.15, 0.15, 0.02, 18, 0, Math.PI / 2);
      E.henger(a.membran, x, P.h + 1.56, cz + 0.6 + 0.215, 0.06, 0.06, 0.02, 14, 0, Math.PI / 2);
    }
    // szintetizátor X-állványon
    { const x = -1.2, z = cz - 0.2;
      for (const k of [-1, 1]) E.add(rudGeo([x - 0.4, P.h, z + k * 0.18], [x + 0.4, P.h + 0.78, z - k * 0.18], 0.018, 6), a.fekete);
      E.doboz(a.szinti, x, P.h + 0.86, z, 1.1, 0.08, 0.36); E.doboz(a.billentyu, x, P.h + 0.905, z + 0.06, 0.96, 0.012, 0.14); }
    // mikrofonállvány középen
    E.add(rudGeo([0.3, P.h, cz + 0.9], [0.3, P.h + 1.5, cz + 0.9], 0.012, 6), a.fekete); E.henger(a.fekete, 0.3, P.h + 0.01, cz + 0.9, 0.14, 0.14, 0.02, 14);
    E.henger(a.fekete, 0.3, P.h + 1.55, cz + 0.88, 0.022, 0.018, 0.09, 8, 0, 0.5);
  }
  // főasztal és a két hosszú asztalsor: terítő (lelógó szoknyával), teríték, üveg, virág, kenyér
  const asztal = (x, z0, z1, kelet) => {
    const L = z1 - z0, cz = (z0 + z1) / 2, W = 0.9, H = 0.76;
    E.doboz(a.terito, x, H, cz, W + 0.06, 0.02, L + 0.06);
    for (const s of [-1, 1]) E.doboz(a.terito, x + s * (W / 2 + 0.03), H - 0.2, cz, 0.012, 0.4, L + 0.06);
    for (const s of [-1, 1]) E.doboz(a.terito, x, H - 0.2, cz + s * (L / 2 + 0.03), W + 0.06, 0.4, 0.012);
    for (let zz = z0 + 0.4; zz < z1 - 0.2; zz += 1.6) for (const s of [-1, 1]) E.add(rudGeo([x + s * 0.32, 0, zz], [x + s * 0.32, H - 0.01, zz], 0.02, 6), a.asztalLab);
    const db = Math.floor(L / 0.62);
    for (let k = 0; k < db; k++) {
      const zz = z0 + (k + 0.5) * L / db;
      for (const s of (kelet == null ? [-1, 1] : [kelet])) {
        const tx = x + s * 0.27;
        E.henger(a.tanyer, tx, H + 0.02, zz, 0.12, 0.1, 0.015, 18);
        E.doboz(a.szalveta, tx + s * 0.02, H + 0.032, zz + 0.04, 0.12, 0.006, 0.12, 0.6);
        E.henger(a.uveg, tx - s * 0.13, H + 0.07, zz + 0.16, 0.025, 0.02, 0.1, 10, 0, 0, 0, { arnyek: false });   // kupica
        if ((k + (s > 0 ? 1 : 0)) % 2) E.henger(a.palinka, tx - s * 0.13, H + 0.05, zz + 0.16, 0.022, 0.019, 0.06, 10, 0, 0, 0, { arnyek: false });
        // monoblokk szék (Poly Haven) a teríték előtt
        if (!phBe(E, 'plastic_monobloc_chair_01', x + s * 0.78, 0, zz, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1.0)) E.doboz(a.szek, x + s * 0.78, 0.44, zz, 0.44, 0.04, 0.44);
      }
      if (k % 3 === 1) {   // virágcsokor vázában és pálinkásüveg
        E.henger(a.uveg, x, H + 0.13, zz, 0.05, 0.04, 0.24, 12, 0, 0, 0, { arnyek: false });
        for (let v = 0; v < 6; v++) { const fx = x + Math.cos(v * 1.1) * 0.07, fz = zz + Math.sin(v * 1.1) * 0.07; E.add(new THREE.SphereGeometry(0.045, 8, 6), a.virag[v % 3], fx, H + 0.3 + (v % 2) * 0.04, fz); E.add(new THREE.SphereGeometry(0.035, 6, 4), a.level, fx * 0.5 + x * 0.5, H + 0.25, fz * 0.5 + zz * 0.5); }
      }
      if (k % 3 === 2) { E.henger(a.uveg, x + 0.05, H + 0.16, zz, 0.045, 0.045, 0.3, 12, 0, 0, 0, { arnyek: false }); E.henger(a.palinka, x + 0.05, H + 0.12, zz, 0.04, 0.04, 0.2, 12, 0, 0, 0, { arnyek: false }); E.henger(a.uveg, x + 0.05, H + 0.34, zz, 0.014, 0.02, 0.08, 8, 0, 0, 0, { arnyek: false }); }
      if (k % 3 === 0) { E.henger(a.kenyer, x - 0.05, H + 0.06, zz, 0.15, 0.11, 0.08, 14); E.add(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), a.kenyer, x - 0.05, H + 0.1, zz); }
    }
  };
  asztal(S.foasztal.x, S.foasztal.z0, S.foasztal.z1, -1);   // a főasztalnál a nyugati oldalon ülnek, a parkett felé
  for (const r of S.asztalSor) asztal(r.x, r.z0, r.z1, null);
  // pult: deszkás pult, mögötte láda, poharak sorban
  { const P = S.pult; E.doboz(a.pult, P.x, 0.5, P.z, 0.7, 1.0, 2.6); E.doboz(a.pult, P.x, 1.02, P.z, 0.82, 0.05, 2.75);
    for (let k = 0; k < 8; k++) E.henger(a.uveg, P.x - 0.12, 1.08, P.z - 1.05 + k * 0.16, 0.025, 0.02, 0.1, 10, 0, 0, 0, { arnyek: false });
    phBe(E, 'wooden_crate_01', P.x + 0.8, 0, P.z + 0.9, 0.3, 0.9); phBe(E, 'wooden_crate_02', P.x + 0.8, 0, P.z - 0.9, -0.2, 0.9); }
  // molinó a színpad fölött
  { const m = molino('RICSI & SZABINA', 4.6, 0.72); m.position.set(0, S.eresz + 0.55, -S.l / 2 + 0.06); g.add(m); }
  // papírfüzér (piros-fehér-zöld zászlócskák) a szarufák mentén
  for (let i = 1; i < n; i++) {
    const z = -hl + i * S.mezo;
    for (let k = 0; k < 18; k++) { const u = (k + 0.5) / 18, x = -hw + S.w * u, y = S.eresz - 0.05 - Math.sin(Math.PI * u) * 0.55;
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.1, 0, 0), new THREE.Vector3(0.1, 0, 0), new THREE.Vector3(0, -0.22, 0)]); geo.computeVertexNormals();
      E.add(geo, a.szalag[k % 3], x, y, z, 0, 0, 0, { arnyek: false }); }
  }
  const statikus = E.epit('pentek:sator-ep');
  statikus.traverse(o => { if (o.isMesh && o.material === a.ponyva) o.castShadow = false; });   // a ponyva ne sötétítse a belsőt (a lámpák alatt)
  g.add(statikus);
  // fényfüzér: belógó izzósorok a kötőgerendák közt (a sátor hosszában cikcakkban) + az eresz mentén
  const izzok = [], fuzerE = new Epito();
  const lanc = (p0, p1, bel, db, szines = false) => {
    const pts = [];
    for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push(new THREE.Vector3(p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u - Math.sin(Math.PI * u) * bel, p0[2] + (p1[2] - p0[2]) * u)); }
    for (let k = 0; k < 24; k++) fuzerE.add(rudGeo(pts[k].toArray(), pts[k + 1].toArray(), 0.006, 4, true), a.fuzer, 0, 0, 0, 0, 0, 0, { arnyek: false });
    for (let k = 0; k < db; k++) { const u = (k + 0.5) / db, p = new THREE.Vector3(p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u - Math.sin(Math.PI * u) * bel - 0.05, p0[2] + (p1[2] - p0[2]) * u); izzok.push({ p, sz: szines ? k % 4 : -1 }); }
  };
  for (let i = 0; i < n; i++) {
    const z0 = -hl + i * S.mezo, z1 = z0 + S.mezo;
    lanc([-hw + 0.1, S.eresz + 0.35, z0], [hw - 0.1, S.eresz + 0.35, z1], 0.5, 22);
    lanc([hw - 0.1, S.eresz + 0.35, z0], [-hw + 0.1, S.eresz + 0.35, z1], 0.5, 22);
  }
  for (const s of [-1, 1]) lanc([s * (hw + 0.12), S.eresz + 0.05, -hl], [s * (hw + 0.12), S.eresz + 0.05, hl], 0.25, 44, true);
  lanc([-hw, S.eresz + 0.05, hl + 0.1], [hw, S.eresz + 0.05, hl + 0.1], 0.35, 22, true);
  g.add(fuzerE.epit('pentek:fuzer'));
  const gomb = new THREE.SphereGeometry(0.045, 8, 6), fuzerek = [];
  for (const [mat, sz] of [[a.izzo, -1], ...a.izzoSzines.map((m, i) => [m, i])]) {
    const L = izzok.filter(x => x.sz === sz); if (!L.length) continue;
    const im = new THREE.InstancedMesh(gomb, mat, L.length); im.name = 'pentek:izzok'; im.frustumCulled = false;
    const m4 = new THREE.Matrix4(); L.forEach((x, i) => im.setMatrixAt(i, m4.makeTranslation(x.p.x, x.p.y, x.p.z)));
    g.add(im); fuzerek.push(im);
  }
  // fény: meleg pontfények a sátor alatt (árnyék nélkül; az éjjeli kép ezektől olvasható)
  const fenyek = [];
  // három fény (minden pontfény az egész jelenet minden anyagát drágítja): a parkett, az asztalsorok, a színpad; a nap
  // csak a lagzi lépésétől kapcsolja be (visible), addig a sátor nappal áll
  for (const [x, y, z, e, r] of [[0, 3.7, -3.4, 16, 17], [0, 3.5, 5.6, 11, 15], [0, 2.7, -9.2, 7, 9]]) {
    const L = new THREE.PointLight(0xffc98a, e, r, 1.6); L.position.set(x, y, z); L.castShadow = false; L.visible = false; g.add(L); fenyek.push(L);
  }
  g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.receiveShadow === false) o.receiveShadow = true; });
  return { g, fuzerek, fenyek };
}

// ------------------------------------------------------------------ mozgó kellékek
/** Ötvenliteres hordó csappal (a pult tetején; a tiszta hordók a sátor mögött). mergezett: Lacika koponyás cetlije rajta. */
export function lagziHordo(mergezett = false) {
  const g = new THREE.Group(); g.name = mergezett ? 'pentek:hordoMerges' : 'pentek:hordo';
  const s = 0.62;
  if (PH.wine_barrel_01) ph('wine_barrel_01', 0, 0, 0, 0, g, s);
  else { const m = M(0x8a5a34, 0.7); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.62, 18), m); h.position.y = 0.31; g.add(h); }
  const csap = new THREE.Group(); csap.position.set(0, 0.16, 0.3);
  const cm = M(0xc8a050, 0.3, 0.9);
  const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), cm); a1.rotation.x = Math.PI / 2; a1.position.z = 0.04; csap.add(a1);
  const a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), cm); a2.position.set(0, -0.03, 0.08); csap.add(a2);
  const a3 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.012), M(0x1a1a1a, 0.5)); a3.position.set(0, 0.04, 0.08); csap.add(a3);
  g.add(csap);
  if (mergezett) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    c.fillStyle = '#f2e64a'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#111'; c.beginPath(); c.arc(32, 26, 15, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f2e64a'; c.beginPath(); c.arc(26, 24, 4, 0, Math.PI * 2); c.arc(38, 24, 4, 0, Math.PI * 2); c.fill(); c.fillStyle = '#111'; c.fillRect(20, 44, 24, 6); c.fillRect(29, 38, 6, 18);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const cimke = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    cimke.position.set(0.12, 0.42, 0.27); cimke.rotation.y = 0.42; g.add(cimke);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
/** A kézben vitt hordó (kezek/targyak: regisztral('lagzihordo', …)): a két kéz előtt, kissé lent. */
export function hordoKezben() { const g = new THREE.Group(), h = lagziHordo(false); h.scale.setScalar(0.62); h.position.set(0, -0.2, 0); g.add(h); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }

/** Lacika Gyári kannája (Poly Haven jerrycan + sárga koponyás címke). */
export function gyariKanna() {
  const g = new THREE.Group(); g.name = 'pentek:kanna';
  if (PH.metal_jerrycan) ph('metal_jerrycan', 0, 0, 0, 0, g, 0.8);
  else { const k = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.32, 0.26), M(0x8a2a22, 0.5, 0.4)); k.position.y = 0.16; g.add(k); }
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#f2e64a'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#111'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('GYÁRI', 64, 28); c.font = '14px sans-serif'; c.fillText('pálinka-jellegű', 64, 50);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const cimke = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }));
  cimke.position.set(0.1, 0.17, 0); cimke.rotation.y = Math.PI / 2; g.add(cimke);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
/** Nagyapa laposüvege (Dzsenifer táskájából). */
export function laposuveg() {
  const g = new THREE.Group(); g.name = 'pentek:laposuveg';
  const geo = new THREE.CylinderGeometry(0.055, 0.055, 0.15, 20); geo.scale(1, 1, 0.36);
  const t = new THREE.Mesh(geo, M(0xb8bcc0, 0.25, 0.9)); t.position.y = 0.075; g.add(t);
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), M(0x2a2a2a, 0.4, 0.6)); k.position.y = 0.16; g.add(k);
  return g;
}
/** A vőfélybot: szalagos, pántlikás bot, a tetején virág. */
export function vofelybot() {
  const g = new THREE.Group(); g.name = 'pentek:vofelybot';
  const a = anyagok();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 1.15, 8), M(0x6a4428, 0.6)); b.position.y = 0.575; g.add(b);
  for (let k = 0; k < 7; k++) { const sz = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.42 + (k % 3) * 0.08), a.szalag[k % 3]); sz.material.side = THREE.DoubleSide; sz.position.set(Math.cos(k) * 0.02, 0.92, Math.sin(k) * 0.02); sz.rotation.set(0.08 * (k % 2 ? 1 : -1), k * 0.9, 0.12); g.add(sz); }
  for (let v = 0; v < 5; v++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), a.virag[v % 3]); f.position.set(Math.cos(v * 1.3) * 0.035, 1.17, Math.sin(v * 1.3) * 0.035); g.add(f); }
  return g;
}
/** A vőfély puskája (a fegyver-modul kétcsövű modellje, csak a kép: a lövést a motor írja). */
export function vofelyPuska() { const g = new THREE.Group(), p = zsuzsi(); g.add(p); g.name = 'pentek:puska'; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }

/** A lepedő a műsorhoz: két alumínium oszlop, kifeszített fehér lepedő, mögötte (a színpad hátulján) egy lámpa.
 *  A lepedő mögött táncoló figura a motor dolga (fekete anyaggal: csak az árnyéka látszik át). */
export function lepedo() {
  const a = anyagok(), S = SATOR.lepedo, g = new THREE.Group(); g.name = 'pentek:lepedo';
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, S.h + 0.3, 8), a.alu); o.position.set(s * S.w / 2, (S.h + 0.3) / 2, 0); g.add(o); }
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, S.w, 8), a.alu); r.rotation.z = Math.PI / 2; r.position.y = S.h + 0.25; g.add(r);
  const geo = new THREE.PlaneGeometry(S.w - 0.08, S.h, 12, 8); const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, Math.sin(x * 3.1) * 0.025 + Math.sin(y * 2.2 + x) * 0.015); }
  geo.computeVertexNormals();
  const lap = new THREE.Mesh(geo, a.lepedo.clone()); lap.position.y = S.h / 2 + 0.2; lap.name = 'lap'; g.add(lap);
  const L = new THREE.SpotLight(0xffd8a8, 0, 6, 0.9, 0.6, 1.2); L.position.set(0, 1.6, -1.3); L.target.position.set(0, 1.2, 0.6); g.add(L); g.add(L.target);
  g.userData.lap = lap; g.userData.lampa = L;
  return g;
}
/** Kis ruhadarab (a műsor alatt a lepedő fölött repül): piros csipke (melltartó-szerű két kupola) vagy egy sál. */
export function ruhadarab(fajta = 'melltarto') {
  const g = new THREE.Group(); g.name = 'pentek:ruha';
  const m = M(fajta === 'melltarto' ? 0xb8141e : 0x1a1a1a, 0.6, 0, { side: THREE.DoubleSide });
  if (fajta === 'melltarto') {
    for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); k.rotation.x = Math.PI / 2; k.position.x = s * 0.08; g.add(k); }
    const p = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.006, 4, 24, Math.PI), m); p.position.y = 0.0; g.add(p);
  } else {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.12, 8, 1), m); g.add(s);
  }
  return g;
}
