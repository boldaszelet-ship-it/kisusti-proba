// Kisüsti — a fegyverek saját geometriája (2026-11-28). Letöltött modell nincs, valós típus nincs.
// Közös helyi tér: az origó a markolat közepe (ahol a jobb tenyér fog), a cső a −z irányba néz, +y fel.
// Minden modell { g, csovek, szan, ravasz, ... } — a mozgó részek külön csoportban (billenő cső, szán), a többi
// anyagonként egy hálóba vonva (Epito). A torkolat helye a cső csoport userData.torkolat (helyi Vector3).
//
//   zsuzsi()   nagyapa duplacsövű sörétese: diófa agy kockás fogásmintával, kékített, kopott csövek, vésett tok
//   solyom()   légpuska: bükk agy pofadombbal, karcsú cső célgömbtakaróval, billenő cső (feszítés)
//   riaszto()  gáz-riasztó pisztoly: polimer tok recés markolattal, szán, kakas
//   hively()   sörétes hüvely (piros műanyag, sárgaréz talp) — a kirepülő és a csőben ülő is
import * as THREE from 'three';
import { kopott, vaszon, Epito, lekerekitett, profil, rnd } from '../../models/jarmuvek/alap.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ anyagok
/** Fa-textúra egy oldalprofilra: a vászon a (z, y) téglalapot fedi (méterben), erezet + kockás fogásminta a megadott
 *  téglalapokon. Az ExtrudeGeometry oldallapjainak UV-je a profil (z, y) koordinátája, így a minta a helyére kerül. */
function faTex({ z0, z1, y0, y1, alap, sotet, vilagos, kockas = [], seed = 1, px = 900 }) {
  const W = px, H = Math.round(px * (y1 - y0) / (z1 - z0));
  const X = z => (z - z0) / (z1 - z0) * W, Y = y => (y1 - y) / (y1 - y0) * H;
  const t = vaszon(W, H, (c) => {
    const R = rnd(seed);
    c.fillStyle = alap; c.fillRect(0, 0, W, H);
    // erezet: hosszanti, hullámzó évgyűrű-vonalak, a dió „lángja” a tus felé sűrűsödik
    for (let i = 0; i < 140; i++) {
      const y = R() * H, a = 2 + R() * 7, f = 0.004 + R() * 0.01, ph = R() * 6;
      c.strokeStyle = R() < 0.6 ? sotet : vilagos; c.globalAlpha = 0.08 + R() * 0.22; c.lineWidth = 0.6 + R() * 2.2;
      c.beginPath();
      for (let x = 0; x <= W; x += 6) { const yy = y + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1 + ph * 2) * a * 0.35; x ? c.lineTo(x, yy) : c.moveTo(x, yy); }
      c.stroke();
    }
    // pórusok és sötét csomók
    c.globalAlpha = 0.35; c.fillStyle = sotet;
    for (let i = 0; i < 900; i++) c.fillRect(R() * W, R() * H, 1 + R() * 2, 1);
    for (let i = 0; i < 5; i++) { const x = R() * W, y = R() * H; c.globalAlpha = 0.25; c.beginPath(); c.ellipse(x, y, 6 + R() * 10, 2 + R() * 4, 0, 0, 7); c.fill(); }
    // kockás fogásminta: két irányú vésett rács, kerettel
    for (const [za, zb, ya, yb] of kockas) {
      const x0 = X(za), x1 = X(zb), yy0 = Y(yb), yy1 = Y(ya);
      c.save(); c.beginPath(); c.rect(x0, yy0, x1 - x0, yy1 - yy0); c.clip();
      c.globalAlpha = 0.55; c.strokeStyle = sotet; c.lineWidth = 1.2;
      const lep = 5.5;
      for (let k = -H * 2; k < W + H * 2; k += lep) {
        c.beginPath(); c.moveTo(k, yy0 - 10); c.lineTo(k + (yy1 - yy0 + 20) * 0.62, yy1 + 10); c.stroke();
        c.beginPath(); c.moveTo(k, yy1 + 10); c.lineTo(k + (yy1 - yy0 + 20) * 0.62, yy0 - 10); c.stroke();
      }
      c.globalAlpha = 0.18; c.fillStyle = vilagos;
      for (let k = 0; k < 300; k++) c.fillRect(x0 + R() * (x1 - x0), yy0 + R() * (yy1 - yy0), 1, 1);
      c.restore();
      c.globalAlpha = 0.7; c.strokeStyle = sotet; c.lineWidth = 2; c.strokeRect(x0, yy0, x1 - x0, yy1 - yy0);
    }
    // kopás: a fogásnál és az élen világosabb, fényesre kopott foltok
    c.globalAlpha = 0.1; c.fillStyle = vilagos;
    for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(R() * W, R() * H, 10 + R() * 30, 4 + R() * 8, R(), 0, 7); c.fill(); }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1 / (z1 - z0), 1 / (y1 - y0)); t.offset.set(-z0 / (z1 - z0), -y0 / (y1 - y0));
  return t;
}
/** Vésett tok (case hardened): színes hőkezelési foltok és indamotívum a lemezen. */
function tokTex(seed = 3) {
  return vaszon(256, 128, (c, w, h) => {
    const R = rnd(seed);
    c.fillStyle = '#7d7a74'; c.fillRect(0, 0, w, h);
    const sz = ['#5a4a6a', '#6c5a3a', '#4a5a72', '#8a8478', '#6a6050'];
    for (let i = 0; i < 26; i++) { c.globalAlpha = 0.25 + R() * 0.25; c.fillStyle = sz[(R() * sz.length) | 0]; c.beginPath(); c.ellipse(R() * w, R() * h, 10 + R() * 28, 6 + R() * 16, R() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 0.75; c.strokeStyle = '#2a2622'; c.lineWidth = 1.3;
    for (let i = 0; i < 7; i++) {   // indák (gravírozás)
      let x = 20 + R() * (w - 40), y = 20 + R() * (h - 40), a = R() * 6;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 18; k++) { a += 0.45 + R() * 0.2; const r = 9 - k * 0.4; x += Math.cos(a) * r; y += Math.sin(a) * r; c.lineTo(x, y); }
      c.stroke();
    }
    c.globalAlpha = 0.9; c.lineWidth = 1; c.strokeRect(4, 4, w - 8, h - 8);
    c.globalAlpha = 1;
  });
}
/** Recés polimer markolat. */
function recesTex() {
  return vaszon(128, 128, (c, w, h) => {
    c.fillStyle = '#2a2b2d'; c.fillRect(0, 0, w, h);
    const R = rnd(9);
    for (let i = 0; i < 2600; i++) { c.fillStyle = R() < 0.5 ? '#1c1d1f' : '#3a3b3e'; c.fillRect(R() * w, R() * h, 1.5, 1.5); }
  }, { ismet: [3, 3] });
}

let _A = null;
function anyagok() {
  if (_A) return _A;
  _A = {
    // kékített acél, kopott élekkel és enyhe rozsdafoltokkal (a csövek 60 évesek)
    kekitett: kopott({ szin: 0x1d2128, rough: 0.3, metal: 0.88, lepattog: 0.45, rozsda: 0.22, rozsdaY: 0.002, szitt: 0.25, skala: 55 }),
    acelSotet: kopott({ szin: 0x24272c, rough: 0.38, metal: 0.85, lepattog: 0.25, szitt: 0.2, skala: 70 }),
    tok: new THREE.MeshStandardMaterial({ map: tokTex(), roughness: 0.34, metalness: 0.85, color: 0xc8c4bc }),
    sargarez: new THREE.MeshStandardMaterial({ color: 0xc9a24c, roughness: 0.28, metalness: 1 }),
    fekete: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, metalness: 0.1 }),
    tusLap: new THREE.MeshStandardMaterial({ color: 0x1a1513, roughness: 0.7 }),
    dio: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0,
      map: faTex({ z0: -0.45, z1: 0.42, y0: -0.16, y1: 0.07, alap: '#5a3519', sotet: '#2a160a', vilagos: '#8a5a32', seed: 5,
        kockas: [[-0.035, 0.075, -0.042, 0.028], [-0.37, -0.2, -0.03, 0.012]] }) }),
    bukk: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5,
      map: faTex({ z0: -0.36, z1: 0.42, y0: -0.16, y1: 0.08, alap: '#b07a45', sotet: '#6d4421', vilagos: '#d39c63', seed: 11,
        kockas: [[-0.02, 0.07, -0.045, 0.02]] }) }),
    polimer: new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.62, metalness: 0.05 }),
    recés: new THREE.MeshStandardMaterial({ map: recesTex(), roughness: 0.8 }),
    szan: kopott({ szin: 0x202226, rough: 0.33, metal: 0.8, lepattog: 0.18, szitt: 0.1, skala: 90 }),
    hivelyPiros: new THREE.MeshStandardMaterial({ color: 0xa3161a, roughness: 0.45, metalness: 0 }),
    sarga: new THREE.MeshStandardMaterial({ color: 0xe0c23a, roughness: 0.5, emissive: 0x2a2200 }),
  };
  return _A;
}

/** Üreges cső (a torkolatnál látszik a furat): lathe a z tengely mentén, a −z végén nyitott. */
function csoGeo(rKi0, rKi1, rBe, L, seg = 28) {
  const p = [[rBe, 0], [rKi0, 0], [rKi0, 0.004], [(rKi0 + rKi1) / 2 + 0.0004, L * 0.45], [rKi1, L - 0.006], [rKi1 + 0.0006, L - 0.003], [rKi1, L], [rBe, L], [rBe, L - 0.05]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(p, seg);
  g.rotateX(-Math.PI / 2);   // a lathe +y tengelye → −z
  return g;
}

// ------------------------------------------------------------------ hüvely
export function hively(kilott = false) {
  const A = anyagok(), E = new Epito();
  const L = 0.066, r = 0.0103;
  E.add(new THREE.CylinderGeometry(r, r, L - 0.012, 16, 1, !!kilott), A.hivelyPiros, [0, 0, -(L - 0.012) / 2 - 0.012], [Math.PI / 2, 0, 0]);
  E.add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.012, 18), A.sargarez, [0, 0, -0.006], [Math.PI / 2, 0, 0]);
  E.add(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.0016, 18), A.sargarez, [0, 0, -0.0008], [Math.PI / 2, 0, 0]);
  E.add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0012, 10), A.acelSotet, [0, 0, 0.0004], [Math.PI / 2, 0, 0]);   // gyutacs
  if (!kilott) E.add(new THREE.CircleGeometry(r * 0.96, 16), A.hivelyPiros, [0, 0, -L + 0.0005], [0, Math.PI, 0]);   // csillagzár
  const g = E.kesz('hively');
  return g;   // a talp a +z végén (z = 0), a torka −z felé
}

// ------------------------------------------------------------------ Zsuzsi: duplacsövű sörétes
export function zsuzsi() {
  const A = anyagok();
  const g = new THREE.Group(); g.name = 'fg_zsuzsi';
  const CY = 0.036, CX = 0.0113, CSO_L = 0.71, Z_CSUKLO = -0.13;
  // ---- álló rész: agy, tok, sátorvas, ravaszok, felső kar
  const E = new Epito();
  // tus és csukló (oldalprofil, z előre, y fel; a hátsó vég +z)
  E.add(profil([
    [-0.045, 0.047], [0.0, 0.043], [0.06, 0.03], [0.14, 0.034], [0.36, 0.004], [0.372, -0.01], [0.376, -0.13],
    [0.34, -0.128], [0.2, -0.085], [0.1, -0.05], [0.04, -0.043], [-0.01, -0.035], [-0.045, -0.024],
  ], 0.041, 0.009), A.dio);
  E.add(profil([[0.372, 0.004], [0.382, 0.004], [0.386, -0.132], [0.376, -0.132]], 0.043, 0.004), A.tusLap);   // tustalp
  // tok (a csőfar mögötti zártest), lekerekítve
  E.add(lekerekitett(0.036, 0.05, 0.095, 0.008), A.tok, [0, 0.016, -0.085]);
  E.add(lekerekitett(0.03, 0.012, 0.07, 0.004), A.tok, [0, 0.046, -0.02]);   // felső nyúlvány a csuklón
  // felső nyitókar (top lever) és biztosító tolóka
  E.add(lekerekitett(0.012, 0.006, 0.04, 0.002), A.acelSotet, [0.006, 0.054, -0.03], [0, -0.35, 0]);
  E.add(lekerekitett(0.008, 0.004, 0.014, 0.0015), A.acelSotet, [0, 0.054, 0.012]);
  // sátorvas: hajlított szalag a ravaszok körül
  E.gorbe([[0, -0.009, -0.118], [0, -0.034, -0.11], [0, -0.05, -0.08], [0, -0.048, -0.045], [0, -0.034, -0.02], [0, -0.03, 0.02]], 0.0028, A.acelSotet, 28, 6);
  // csuklópánt (zsanér) gombja a tok elején
  E.add(new THREE.CylinderGeometry(0.009, 0.009, 0.038, 18), A.tok, [0, -0.003, Z_CSUKLO + 0.006], [0, 0, Math.PI / 2]);
  const allo = E.kesz('zsuzsi:agy'); g.add(allo);
  // két ravasz (külön: elsütéskor hátrahúzódik)
  const ravasz = new THREE.Group(); ravasz.name = 'ravasz';
  for (const [z, x] of [[-0.084, -0.002], [-0.064, 0.002]]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 10, 1.6), A.acelSotet);
    r.rotation.set(0, Math.PI / 2, 0); r.position.set(x, -0.022, z + 0.01); r.rotation.z = -0.3; ravasz.add(r);
  }
  g.add(ravasz);
  // ---- billenő rész: csövek, tüske-sín, előagy, célgömb, a csőben ülő két patron
  const csovek = new THREE.Group(); csovek.name = 'csovek';
  csovek.position.set(0, -0.003, Z_CSUKLO);   // a forgáspont a zsanér
  const C = new Epito();
  for (const s of [-1, 1]) C.add(csoGeo(0.0118, 0.0099, 0.0092, CSO_L), A.kekitett, [s * CX, CY + 0.003, 0.006]);
  // a két cső közti felső sín (rib) és alsó kitöltés
  C.add(new THREE.BoxGeometry(0.008, 0.006, CSO_L - 0.01), A.kekitett, [0, CY + 0.003 + 0.0108, -CSO_L / 2]);
  C.add(new THREE.BoxGeometry(0.01, 0.01, CSO_L - 0.04), A.kekitett, [0, CY + 0.003 - 0.009, -CSO_L / 2 - 0.01]);
  // csőfar-blokk (monoblokk), a kilökő
  C.add(lekerekitett(0.046, 0.034, 0.05, 0.006), A.kekitett, [0, CY - 0.003, -0.019]);
  // előagy (kis „splinter” előagy), kockás mintával
  C.add(profil([[-0.025, 0.02], [-0.28, 0.02], [-0.29, 0.0], [-0.27, -0.012], [-0.04, -0.016], [-0.02, -0.006]], 0.044, 0.008), A.dio, [0, 0.003, 0]);
  C.add(new THREE.SphereGeometry(0.0021, 10, 8), A.sargarez, [0, CY + 0.003 + 0.0155, -CSO_L + 0.008]);   // célgömb
  // két hüvely-talp a csőfarban (nyitva látszik)
  const cs = C.kesz('zsuzsi:csovek'); csovek.add(cs);
  const patronok = [];
  for (const s of [-1, 1]) { const h = hively(); h.position.set(s * CX, CY + 0.003, 0.0055); h.name = 'patron'; csovek.add(h); patronok.push(h); }
  csovek.userData.torkolat = V3(0, CY + 0.003, -CSO_L);
  csovek.userData.csoX = CX;
  g.add(csovek);
  g.userData = { csovek, ravasz, patronok, celzo: V3(0, CY + 0.003 + 0.0155, Z_CSUKLO + 0.005), csoHossz: CSO_L, csuklo: Z_CSUKLO };
  return g;
}

// ------------------------------------------------------------------ Sólyom: légpuska
export function solyom() {
  const A = anyagok();
  const g = new THREE.Group(); g.name = 'fg_legpuska';
  const CY = 0.038, Z_CSUKLO = -0.31, CSO_L = 0.45;
  const E = new Epito();
  // bükk agy pofadombbal (Monte Carlo), hosszú előagy a kompresszor alatt
  E.add(profil([
    [-0.3, 0.026], [-0.05, 0.026], [0.0, 0.03], [0.06, 0.024], [0.12, 0.05], [0.24, 0.047], [0.34, 0.02], [0.35, 0.008],
    [0.356, -0.122], [0.33, -0.12], [0.2, -0.075], [0.09, -0.05], [0.03, -0.05], [-0.005, -0.03], [-0.06, -0.008], [-0.3, -0.004],
  ], 0.038, 0.009), A.bukk);
  E.add(profil([[0.35, 0.01], [0.36, 0.01], [0.366, -0.124], [0.356, -0.124]], 0.04, 0.004), A.tusLap);
  // kompresszor-henger (a rugós dugattyú háza), hátul a zárósapka
  E.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.3, 28), A.acelSotet, [0, CY, -0.165], [Math.PI / 2, 0, 0]);
  E.add(new THREE.CylinderGeometry(0.012, 0.0145, 0.025, 24), A.acelSotet, [0, CY, -0.003], [Math.PI / 2, 0, 0]);
  E.add(new THREE.SphereGeometry(0.0055, 12, 8), A.acelSotet, [0, CY + 0.004, 0.012]);   // biztosító gomb
  // hátsó irányzék a henger elején (rovátkás nézőke)
  E.add(lekerekitett(0.026, 0.012, 0.016, 0.003), A.acelSotet, [0, CY + 0.019, -0.29]);
  E.add(new THREE.BoxGeometry(0.009, 0.006, 0.0165), A.fekete, [-0.0085, CY + 0.027, -0.29]);
  E.add(new THREE.BoxGeometry(0.009, 0.006, 0.0165), A.fekete, [0.0085, CY + 0.027, -0.29]);
  // sátorvas
  E.gorbe([[0, 0.002, -0.07], [0, -0.03, -0.065], [0, -0.04, -0.035], [0, -0.03, -0.005], [0, -0.02, 0.02]], 0.0024, A.acelSotet, 24, 6);
  // csuklópánt
  E.add(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 16), A.acelSotet, [0, CY - 0.012, Z_CSUKLO], [0, 0, Math.PI / 2]);
  g.add(E.kesz('solyom:agy'));
  const ravasz = new THREE.Group(); ravasz.name = 'ravasz';
  { const r = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 10, 1.5), A.acelSotet); r.rotation.set(0, Math.PI / 2, -0.25); r.position.set(0, 0.002, -0.032); ravasz.add(r); }
  g.add(ravasz);
  // billenő cső: csőfar-blokk, cső, torkolat-hüvely célgömbtakaróval
  const csovek = new THREE.Group(); csovek.name = 'csovek'; csovek.position.set(0, CY - 0.012, Z_CSUKLO);
  const C = new Epito();
  C.add(lekerekitett(0.024, 0.03, 0.05, 0.005), A.acelSotet, [0, 0.012, -0.02]);
  C.add(csoGeo(0.0086, 0.0078, 0.0024, CSO_L), A.kekitett, [0, 0.012, -0.04]);
  C.add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.07, 22), A.acelSotet, [0, 0.012, -0.04 - CSO_L + 0.035], [Math.PI / 2, 0, 0]);
  // célgömb-takaró (alagút) és célgömb
  C.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.024, 18, 1, true), A.acelSotet, [0, 0.012 + 0.0185, -0.04 - CSO_L + 0.03], [Math.PI / 2, 0, 0]);
  C.add(new THREE.BoxGeometry(0.0022, 0.009, 0.004), A.sarga, [0, 0.012 + 0.0155, -0.04 - CSO_L + 0.03]);
  C.add(lekerekitett(0.012, 0.009, 0.03, 0.002), A.acelSotet, [0, 0.012 + 0.0105, -0.04 - CSO_L + 0.03]);
  csovek.add(C.kesz('solyom:cso'));
  csovek.userData.torkolat = V3(0, 0.012, -0.04 - CSO_L);
  g.add(csovek);
  g.userData = { csovek, ravasz, celzo: V3(0, CY + 0.027, -0.29), csoHossz: CSO_L + 0.04, csuklo: Z_CSUKLO };
  return g;
}

// ------------------------------------------------------------------ Riasztó: gáz-riasztó pisztoly
export function riaszto() {
  const A = anyagok();
  const g = new THREE.Group(); g.name = 'fg_riaszto';
  const E = new Epito();
  // markolat (hátrabillenő), recés oldallapokkal
  const mark = new THREE.Group();
  E.add(lekerekitett(0.03, 0.1, 0.042, 0.008), A.polimer, [0, -0.02, 0.008], [-0.28, 0, 0]);
  E.add(lekerekitett(0.0315, 0.072, 0.03, 0.005), A.recés, [0, -0.02, 0.01], [-0.28, 0, 0]);
  // tok a szán alatt, sátorvas
  E.add(lekerekitett(0.026, 0.02, 0.13, 0.004), A.polimer, [0, 0.026, -0.058]);
  E.gorbe([[0, 0.016, -0.075], [0, -0.006, -0.07], [0, -0.016, -0.045], [0, -0.012, -0.02], [0, 0.0, -0.005]], 0.0032, A.polimer, 22, 6);
  // kakas
  E.add(lekerekitett(0.008, 0.016, 0.01, 0.002), A.acelSotet, [0, 0.058, 0.034], [-0.4, 0, 0]);
  g.add(E.kesz('riaszto:tok')); g.add(mark);
  const ravasz = new THREE.Group(); ravasz.name = 'ravasz';
  { const r = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0025, 6, 10, 1.5), A.acelSotet); r.rotation.set(0, Math.PI / 2, -0.3); r.position.set(0, 0.012, -0.036); ravasz.add(r); }
  g.add(ravasz);
  // szán (hátrarúg lövéskor), a torkolat a cső vége
  const szan = new THREE.Group(); szan.name = 'szan';
  const S = new Epito();
  S.add(lekerekitett(0.027, 0.03, 0.17, 0.005), A.szan, [0, 0.051, -0.06]);
  for (let i = 0; i < 7; i++) S.add(new THREE.BoxGeometry(0.0275, 0.018, 0.0018), A.fekete, [0, 0.051, 0.008 + i * 0.0035]);   // fogásbarázdák
  S.add(new THREE.BoxGeometry(0.004, 0.006, 0.006), A.fekete, [0, 0.069, -0.138]);   // célgömb
  S.add(new THREE.BoxGeometry(0.02, 0.006, 0.006), A.fekete, [0, 0.069, 0.016]);    // nézőke
  S.add(csoGeo(0.0062, 0.0062, 0.0045, 0.014), A.acelSotet, [0, 0.045, -0.145]);
  szan.add(S.kesz('riaszto:szan'));
  g.add(szan);
  // nézőke-rovátka: két kis fül a nézőkén (a célgömb a résben)
  szan.userData.torkolat = V3(0, 0.045, -0.16);
  g.userData = { szan, ravasz, csovek: szan, celzo: V3(0, 0.0725, 0.016), csoHossz: 0.16 };
  return g;
}

export const EPITOK = { fg_zsuzsi: zsuzsi, fg_legpuska: solyom, fg_riaszto: riaszto };
