// Kisüsti — v9 MAX, a Szerda kellékei (js/tortenet/szerda.js és a helyszín, js/vilag/nap_szerda.js használja): a kamion
// (nyerges vontató ponyvás félpótkocsival, vagy szóló), a csárda berendezéséből az eszközzé váló tárgyak (szék, dákó,
// feszítővas — a kézben és a világban), Laci nejlonzacskója a pénzzel, a kártyalapok, a hamis számlák és nagyapa pecsétje.
// Saját geometria (a járművek lekerekített dobozával, kerekével), kopott festék (models/jarmuvek/alap.js kopott()), a
// feliratok vászon-textúrán. A cégnevek kitaláltak (TERV-MAX 6.: valódi márka nincs).
import * as THREE from 'three';
import { lekerekitett, kerek as kerekModell, kopott, vaszon, rnd } from '../../models/jarmuvek/alap.js';
import { M as BM } from '../vilag/belter/anyag.js';

const S = (color, rough = 0.7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const add = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
const box = (g, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz);
const cyl = (g, m, x, y, z, r1, r2, h, seg = 16, rx = 0, ry = 0, rz = 0) => add(g, new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, rx, ry, rz);

// ------------------------------------------------------------------ közös kamion-anyagok (egyszer)
let KA = null;
function kamionAnyagok() {
  if (KA) return KA;
  KA = {
    fekete: S(0x18191a, 0.62), gumi: S(0x151413, 0.93), alvaz: S(0x23211f, 0.7, 0.4),
    krom: S(0xd8dcdf, 0.2, 1.0), alu: S(0xaeb3b6, 0.38, 0.85), szurke: S(0x5d6266, 0.55, 0.3), muanyag: S(0x2b2d2f, 0.55),
    uveg: S(0x10161a, 0.06, 0.6, { envMapIntensity: 1.4 }),
    lampa: S(0xf2efe2, 0.12, 0.2, { emissive: 0xfff2d0, emissiveIntensity: 0.12 }),
    narancs: S(0xd8781a, 0.3, 0.1, { emissive: 0xff8a1a, emissiveIntensity: 0.15 }),
    piros: S(0x8c1410, 0.3, 0.1, { emissive: 0xff2010, emissiveIntensity: 0.1 }),
    rozsdasVas: S(0x5a4232, 0.85, 0.5),
  };
  return KA;
}
/** Felnis kerék (jármű-modellkönyvtár), a tengelye az x mentén. dupla: ikerkerék (két abroncs). */
function kerekCsop(r, szel, dupla) {
  const g = new THREE.Group();
  const egy = dx => {
    const A = kamionAnyagok();
    let k;
    try { k = kerekModell({ r, szel, felni: A.alu, csavar: A.krom }); } catch (e) { k = null; }
    if (k?.isObject3D) { k.position.x = dx; g.add(k); return; }
    const t = cyl(g, A.gumi, dx, 0, 0, r, r, szel, 24, 0, 0, Math.PI / 2); t.castShadow = true;
    cyl(g, A.alu, dx + Math.sign(dx || 1) * (szel / 2 + 0.003), 0, 0, r * 0.58, r * 0.58, 0.01, 20, 0, 0, Math.PI / 2);
  };
  if (dupla) { egy(-szel * 0.52); egy(szel * 0.52); } else egy(0);
  return g;
}
/** Ponyva-felirat (kitalált fuvarozó). o: {alap, csik, szoveg, kis, szin} */
function ponyvaTex(o, tukor = false) {
  return vaszon(1024, 224, (c, w, h) => {
    if (tukor) { c.translate(w, 0); c.scale(-1, 1); }
    c.fillStyle = o.alap; c.fillRect(0, 0, w, h);
    // a ponyva redői: függőleges sávok (a feszítőhevederek), lent a sár
    for (let x = 0; x < w; x += 46) { const gr = c.createLinearGradient(x, 0, x + 46, 0); gr.addColorStop(0, 'rgba(0,0,0,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0.08)'); c.fillStyle = gr; c.fillRect(x, 0, 46, h); }
    if (o.csik) { c.fillStyle = o.csik; c.fillRect(0, h * 0.70, w, h * 0.08); c.fillRect(0, h * 0.82, w, h * 0.025); }
    if (o.szoveg) {
      c.fillStyle = o.szin || '#1d2a3a'; c.font = `900 ${Math.round(h * 0.3)}px "Arial Black", Arial, sans-serif`; c.textBaseline = 'middle';
      c.fillText(o.szoveg, w * 0.06, h * 0.36, w * 0.88);
      if (o.kis) { c.font = `700 ${Math.round(h * 0.095)}px Arial, sans-serif`; c.fillText(o.kis, w * 0.065, h * 0.6, w * 0.8); }
    }
    for (let x = 23; x < w; x += 46) { c.fillStyle = 'rgba(40,40,40,0.55)'; c.fillRect(x - 3, h - 18, 6, 18); c.fillRect(x - 3, 0, 6, 8); }   // hevedercsatok
    const gr = c.createLinearGradient(0, h * 0.75, 0, h); gr.addColorStop(0, 'rgba(70,58,40,0)'); gr.addColorStop(1, 'rgba(70,58,40,0.55)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const R = rnd(o.szoveg?.length || 7); for (let i = 0; i < 140; i++) { c.fillStyle = `rgba(60,50,36,${R() * 0.12})`; c.fillRect(R() * w, h * 0.55 + R() * h * 0.45, 2 + R() * 9, 2 + R() * 4); }
  });
}
function hatsoAjtoTex() {
  return vaszon(256, 280, (c, w, h) => {
    c.fillStyle = '#c9cbc8'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { c.fillStyle = x % 32 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'; c.fillRect(x, 0, 16, h); }
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(w / 2 - 2, 0, 4, h);
    c.fillStyle = '#e8e2c8'; c.fillRect(w / 2 - 54, h - 44, 108, 24); c.strokeStyle = '#222'; c.lineWidth = 2; c.strokeRect(w / 2 - 54, h - 44, 108, 24);
    c.fillStyle = '#1a1a1a'; c.font = 'bold 17px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('XRT-147', w / 2, h - 32);
    const gr = c.createLinearGradient(0, h * 0.55, 0, h); gr.addColorStop(0, 'rgba(70,58,40,0)'); gr.addColorStop(1, 'rgba(70,58,40,0.5)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
}
function nevtablaTex(nev) {
  return vaszon(256, 64, (c, w, h) => {
    c.fillStyle = '#101010'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8c048'; c.font = 'italic 900 44px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nev, w / 2, h / 2 + 2);
  });
}

/**
 * Kamion: európai fülkés nyerges vontató; o.potkocsi: ponyvás félpótkocsi (13,6 m). A hossz a +z mentén (a fülke eleje +z),
 * az origó a talajon, a szerelvény közepén. Visszaad: {g, hossz, szel, utk: [[lx, lz, w, d], …] (helyi ütköző-dobozok)}.
 */
export function kamion(o = {}) {
  const A = kamionAnyagok(), g = new THREE.Group(); g.name = 'kamion';
  const pot = o.potkocsi !== false;
  const L = pot ? 16.4 : 6.2, f0 = L / 2;              // a fülke eleje a helyi z = +L/2-nél
  const fz = z => f0 + z;                                  // a vontató saját z-je (0 = a fülke eleje, hátrafelé negatív)
  const festek = kopott({ szin: o.fulke ?? 0x9a1d18, rough: 0.42, metal: 0.25, patina: 0.55, lepattog: 0.18, rozsda: 0.22, rozsdaY: 0.32, sar: 0.65, sarY: 0.95, szitt: 0.3 });
  // --- alváz
  for (const s of [-1, 1]) box(g, A.alvaz, s * 0.46, 0.95, fz(-2.4), 0.12, 0.26, 4.6);
  box(g, A.alvaz, 0, 1.12, fz(-3.55), 1.25, 0.12, 1.6);
  if (!pot) { cyl(g, A.fekete, 0, 1.2, fz(-3.6), 0.62, 0.62, 0.06, 28); box(g, A.krom, 0, 1.24, fz(-3.0), 0.12, 0.02, 0.9); }   // nyeregszerkezet
  // --- fülke (lekerekített doboz), festve
  const kab = add(g, lekerekitett(2.48, 2.78, 2.28, 0.14, 3), festek, 0, 2.57, fz(-1.16));
  kab.castShadow = true;
  // tetőterelő, tetőlámpák, napellenző
  const ter = box(g, festek, 0, 4.1, fz(-1.45), 2.36, 0.46, 1.7, -0.22); ter.position.y = 4.18;
  for (let i = 0; i < 5; i++) box(g, A.narancs, -0.6 + i * 0.3, 4.0, fz(-0.06), 0.14, 0.07, 0.06);
  box(g, A.fekete, 0, 3.86, fz(0.06), 2.3, 0.05, 0.34, 0.18);
  // szélvédő (enyhén hátradőlve), oldalablakok, ajtórés, kilincs, fellépők
  box(g, A.uveg, 0, 3.0, fz(0.004), 2.22, 1.12, 0.04, -0.06);
  box(g, A.fekete, 0, 3.0, fz(-0.01), 2.3, 1.2, 0.03, -0.06);
  if (o.nev) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), S(0xffffff, 0.4, 0, { map: nevtablaTex(o.nev), emissive: 0x332a10, emissiveMap: nevtablaTex(o.nev) })); t.position.set(0, 2.55, fz(0.035)); t.rotation.x = -0.06; g.add(t); }
  for (const s of [-1, 1]) {
    box(g, A.uveg, s * 1.245, 3.0, fz(-0.72), 0.02, 0.85, 1.05);
    box(g, A.fekete, s * 1.243, 2.2, fz(-1.32), 0.015, 2.0, 0.02);       // ajtórés
    box(g, A.fekete, s * 1.243, 1.95, fz(-0.12), 0.015, 1.4, 0.02);
    box(g, A.krom, s * 1.262, 2.32, fz(-1.12), 0.03, 0.05, 0.22);        // kilincs
    for (const [y, d] of [[0.55, 0.32], [0.98, 0.28]]) { box(g, A.alu, s * 1.16, y, fz(-0.72), 0.24, 0.04, d + 0.4); }
    // visszapillantó tükör: kar és tükörház
    const tx = s * 1.52;
    box(g, A.fekete, s * 1.38, 3.18, fz(-0.12), 0.3, 0.035, 0.035);
    box(g, A.fekete, s * 1.38, 2.42, fz(-0.12), 0.3, 0.035, 0.035);
    box(g, A.fekete, tx, 2.82, fz(-0.1), 0.1, 0.78, 0.26);
    box(g, A.uveg, tx, 2.82, fz(-0.235), 0.08, 0.7, 0.01);
    // első sárvédő a kerék fölött, oldalsó szoknya
    box(g, A.muanyag, s * 1.12, 1.24, fz(-0.95), 0.34, 0.1, 1.25);
    box(g, A.muanyag, s * 1.12, 1.02, fz(-0.3), 0.34, 0.42, 0.12, 0.5);
  }
  // hűtőrács (vízszintes krómlécek), lökhárító, fényszórók, irányjelzők, rendszámtábla
  box(g, A.fekete, 0, 1.72, fz(0.02), 1.9, 0.86, 0.04);
  for (let i = 0; i < 6; i++) box(g, A.krom, 0, 1.36 + i * 0.14, fz(0.05), 1.86, 0.035, 0.03);
  box(g, A.muanyag, 0, 0.82, fz(0.04), 2.46, 0.5, 0.36);
  box(g, A.szurke, 0, 0.6, fz(0.18), 2.3, 0.06, 0.12);
  for (const s of [-1, 1]) { box(g, A.lampa, s * 0.9, 0.95, fz(0.22), 0.44, 0.18, 0.02); box(g, A.narancs, s * 1.18, 0.95, fz(0.22), 0.1, 0.16, 0.02); box(g, A.lampa, s * 0.62, 0.68, fz(0.23), 0.18, 0.08, 0.02); }
  box(g, S(0xe8e4d4, 0.5), 0, 0.82, fz(0.225), 0.52, 0.12, 0.01);
  // üzemanyagtartály (alumínium henger), légtartály, akkumulátorláda, kipufogó-kémény a fülke mögött
  cyl(g, A.alu, 0.9, 0.78, fz(-2.55), 0.32, 0.32, 1.35, 24, Math.PI / 2);
  for (const dz of [-0.62, 0.62]) cyl(g, A.krom, 0.9, 0.78, fz(-2.55 + dz), 0.335, 0.335, 0.05, 24, Math.PI / 2);
  cyl(g, A.szurke, -0.92, 0.8, fz(-2.4), 0.2, 0.2, 1.1, 16, Math.PI / 2);
  box(g, A.fekete, -0.92, 0.86, fz(-3.2), 0.5, 0.5, 0.55);
  cyl(g, A.krom, -1.06, 3.35, fz(-2.38), 0.075, 0.075, 2.3, 14);
  cyl(g, A.fekete, -1.06, 4.52, fz(-2.38), 0.075, 0.06, 0.08, 14);
  // kerekek: első tengely, hátsó (iker) hajtott tengely; sárfogók
  const KR = 0.52;
  for (const s of [-1, 1]) {
    const k1 = kerekCsop(KR, 0.31, false); k1.position.set(s * 1.03, KR, fz(-0.98)); k1.rotation.y = s < 0 ? Math.PI : 0; g.add(k1);
    const k2 = kerekCsop(KR, 0.28, true); k2.position.set(s * 0.93, KR, fz(-3.55)); k2.rotation.y = s < 0 ? Math.PI : 0; g.add(k2);
    box(g, A.muanyag, s * 0.95, 1.18, fz(-3.55), 0.68, 0.06, 1.2);
    box(g, A.fekete, s * 0.95, 0.68, fz(-4.18), 0.62, 0.7, 0.02);
  }
  const utk = [[0, fz(-2.1), 2.62, 4.3]];
  // --- ponyvás félpótkocsi
  if (pot) {
    const z1 = fz(-2.6), z0 = z1 - 13.6, zc = (z0 + z1) / 2, H0 = 1.3, H1 = 4.02;
    const P = o.ponyva || { alap: '#e8e6df', csik: '#2a5a8a', szoveg: 'DÉLIBÁB SPED', kis: 'Nemzetközi fuvarozás · 1994 óta', szin: '#1e3a5a' };
    const pm = side => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, map: ponyvaTex(P, false) });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(13.6, H1 - H0), pm(s)); p.position.set(s * 1.275, (H0 + H1) / 2, zc); p.rotation.y = s * Math.PI / 2; p.castShadow = true; p.receiveShadow = true; g.add(p); }
    box(g, S(0xd8d6d0, 0.85), 0, H1 + 0.02, zc, 2.56, 0.05, 13.6);   // tető-ponyva
    box(g, A.alu, 0, H1 - 0.02, zc, 2.6, 0.1, 13.64);                // felső keret
    box(g, A.alu, 0, H0 - 0.08, zc, 2.6, 0.16, 13.64);               // alsó keret (rakfelület széle)
    box(g, S(0x3a3c3e, 0.6, 0.3), 0, H0 - 0.25, zc, 1.1, 0.2, 13.4);  // alváz-gerinc
    // homlokfal (a fülke felé), hátsó ajtók a zárrudakkal, hátsó lámpák, aláfutásgátló
    box(g, S(0xc8cac8, 0.6, 0.2), 0, (H0 + H1) / 2, z1, 2.56, H1 - H0, 0.05);
    const ajto = new THREE.Mesh(new THREE.PlaneGeometry(2.5, H1 - H0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.2, map: hatsoAjtoTex() }));
    ajto.position.set(0, (H0 + H1) / 2, z0 - 0.03); ajto.rotation.y = Math.PI; g.add(ajto);
    for (const x of [-0.95, -0.4, 0.4, 0.95]) cyl(g, A.krom, x, (H0 + H1) / 2, z0 - 0.06, 0.018, 0.018, H1 - H0 - 0.1, 8);
    for (const s of [-1, 1]) { box(g, A.piros, s * 1.0, 0.95, z0 - 0.04, 0.38, 0.14, 0.04); box(g, A.narancs, s * 0.72, 0.95, z0 - 0.04, 0.12, 0.14, 0.04); }
    box(g, A.szurke, 0, 0.62, z0 + 0.1, 2.4, 0.12, 0.12);
    for (const s of [-1, 1]) { box(g, A.szurke, s * 0.5, 0.82, z0 + 0.15, 0.08, 0.4, 0.08); box(g, A.szurke, s * 1.2, 0.72, zc + 1.6, 0.05, 0.1, 6.0); box(g, A.szurke, s * 1.2, 0.92, zc + 1.6, 0.05, 0.1, 6.0); }
    // támasztóláb (a pótkocsi eleje alatt), forgattyú
    for (const s of [-1, 1]) { box(g, A.szurke, s * 0.85, 0.62, z1 - 2.2, 0.14, 1.2, 0.14); box(g, A.fekete, s * 0.85, 0.04, z1 - 2.2, 0.32, 0.06, 0.32); }
    cyl(g, A.krom, 1.0, 0.95, z1 - 2.2, 0.02, 0.02, 0.36, 6, 0, 0, Math.PI / 2);
    // három tengely, széles kerekekkel, sárvédő-ívek
    for (const dz of [1.15, 2.45, 3.75]) for (const s of [-1, 1]) { const k = kerekCsop(0.5, 0.42, false); k.position.set(s * 1.02, 0.5, z0 + dz); k.rotation.y = s < 0 ? Math.PI : 0; g.add(k); }
    for (const s of [-1, 1]) { box(g, A.muanyag, s * 1.02, 1.07, z0 + 2.45, 0.5, 0.06, 4.0); box(g, A.fekete, s * 1.02, 0.66, z0 + 0.25, 0.5, 0.6, 0.02); }
    utk.push([0, zc, 2.64, 13.7]);
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return { g, hossz: L, szel: 2.62, utk };
}

// ------------------------------------------------------------------ eszközök a kézben és a világban
const FA = () => BM.fa, FAS = () => BM.faSotet;
/** A csárda széke (fa, háttámlás): a világban (a padlón) és a kézben. Origó a lábak alján, háttámla a −z felé. */
export function szekObj() {
  const g = new THREE.Group(); g.name = 'kellek:szek';
  box(g, FA(), 0, 0.45, 0, 0.42, 0.04, 0.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, FAS(), sx * 0.18, 0.215, sz * 0.17, 0.035, 0.43, 0.035);
  for (const sx of [-1, 1]) box(g, FAS(), sx * 0.18, 0.7, -0.18, 0.035, 0.5, 0.035);
  box(g, FA(), 0, 0.86, -0.185, 0.38, 0.1, 0.025); box(g, FA(), 0, 0.66, -0.185, 0.36, 0.05, 0.02);
  return g;
}
/** A kézben: a háttámlánál fogva, lábbal előre (kicsinyítve, hogy ne takarja a képet). */
export function szekKezben() { const g = new THREE.Group(), s = szekObj(); s.scale.setScalar(0.62); s.rotation.set(-1.25, 0.25, 0.1); s.position.set(0.02, -0.18, -0.12); g.add(s); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }
/** Biliárddákó (1,45 m, a vége bőrkupak). Origó a markolatnál, a hegye a +y felé. */
export function dakoObj() {
  const g = new THREE.Group(); g.name = 'kellek:dako';
  cyl(g, S(0x3a2416, 0.45), 0, 0.22, 0, 0.0145, 0.016, 0.44, 12);
  cyl(g, S(0xc8a070, 0.4), 0, 0.88, 0, 0.0065, 0.0145, 0.92, 12);
  cyl(g, S(0xf0ece0, 0.5), 0, 1.355, 0, 0.0066, 0.0066, 0.03, 10);
  cyl(g, S(0x2a4a7a, 0.7), 0, 1.375, 0, 0.0062, 0.0066, 0.012, 10);
  return g;
}
export function dakoKezben() { const g = new THREE.Group(), d = dakoObj(); d.scale.setScalar(0.8); d.position.set(0, -0.25, 0); g.add(d); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }
/** Feszítővas (hajlított vége, piros festék kopva). */
export function feszvasObj() {
  const g = new THREE.Group(); g.name = 'kellek:feszvas';
  const m = S(0x8a1e16, 0.55, 0.5);
  cyl(g, m, 0, 0.32, 0, 0.012, 0.012, 0.64, 8);
  const h = cyl(g, S(0x3a3a3c, 0.4, 0.9), 0.03, 0.66, 0, 0.011, 0.011, 0.1, 8, 0, 0, -0.9); h.position.y = 0.665;
  cyl(g, S(0x3a3a3c, 0.4, 0.9), -0.02, 0.01, 0, 0.012, 0.006, 0.06, 8, 0, 0, 0.7);
  return g;
}
export function feszvasKezben() { const g = new THREE.Group(), f = feszvasObj(); f.position.set(0, -0.12, 0); g.add(f); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }

// ------------------------------------------------------------------ a nap tárgyai
/** Laci nejlonzacskója: áttetsző fehér zacskó, benne zöld-barna bankjegyköteg, gumival. */
export function penzZacsko() {
  const g = new THREE.Group(); g.name = 'kellek:zacsko';
  const zs = add(g, lekerekitett(0.26, 0.2, 0.12, 0.05, 3), S(0xf2f2ee, 0.35, 0, { transparent: true, opacity: 0.55, depthWrite: false }), 0, 0.1, 0);
  zs.castShadow = false;
  for (let i = 0; i < 4; i++) { box(g, S(i % 2 ? 0x6f8a4e : 0x9a7a52, 0.8), -0.06 + i * 0.04, 0.08 + (i % 2) * 0.02, 0, 0.07, 0.025, 0.11, 0, 0.2 * i, 0); }
  box(g, S(0xb03020, 0.6), 0, 0.09, 0, 0.18, 0.005, 0.12);
  for (const s of [-1, 1]) { const f = add(g, new THREE.TorusGeometry(0.04, 0.008, 6, 14, Math.PI), S(0xf2f2ee, 0.4, 0, { transparent: true, opacity: 0.6 }), s * 0.06, 0.2, 0); f.castShadow = false; }
  return g;
}
let LAPTEX = null;
function lapTex() {
  if (LAPTEX) return LAPTEX;
  // magyar kártya, egyszerűsítve: piros, zöld, makk, tök jel és a lap neve; a hátoldal piros-zöld minta
  const szin = { piros: '#b8231c', zold: '#2e7a32', makk: '#6a4420', tok: '#d08a1a' };
  LAPTEX = {};
  for (const [k, col] of Object.entries(szin)) {
    LAPTEX[k] = vaszon(96, 160, (c, w, h) => {
      c.fillStyle = '#f4efe0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6);
      c.fillStyle = col; c.beginPath(); c.arc(w / 2, h / 2, 20, 0, 7); c.fill();
      c.fillStyle = '#3a2a1a'; c.font = 'bold 18px Georgia'; c.fillText('VII', 8, 24);
    });
  }
  LAPTEX.hat = vaszon(96, 160, (c, w, h) => { c.fillStyle = '#7a1a16'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8b860'; c.lineWidth = 2; for (let i = -h; i < w; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); } c.strokeStyle = '#f0e6c0'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8); });
  return LAPTEX;
}
/** Kártyalapok és aprópénz az asztalon (a kártyaasztal lapjára; origó az asztallap közepén). */
export function kartyaAsztal(R = rnd(5)) {
  const g = new THREE.Group(); g.name = 'kellek:kartyak';
  const T = lapTex(), keys = ['piros', 'zold', 'makk', 'tok'];
  const lap = (x, z, ry, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.096), new THREE.MeshStandardMaterial({ map: T[k], roughness: 0.6 })); m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, 0.003 + R() * 0.002, z); m.receiveShadow = true; g.add(m); return m; };
  for (let i = 0; i < 9; i++) lap(-0.12 + R() * 0.24, -0.1 + R() * 0.2, R() * 6, R() < 0.5 ? 'hat' : keys[(R() * 4) | 0]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) lap(Math.cos(i * 1.57) * 0.33 + (j - 1) * 0.03, Math.sin(i * 1.57) * 0.28, i * 1.57 + (j - 1) * 0.2, 'hat');
  for (let i = 0; i < 14; i++) cyl(g, S(R() < 0.5 ? 0xc8a050 : 0xb8b8b0, 0.35, 0.9), -0.05 + R() * 0.1, 0.005 + i * 0.0001, -0.04 + R() * 0.08, 0.012, 0.012, 0.004, 12);
  cyl(g, S(0x9a9a98, 0.3, 0.2), 0.22, 0.015, -0.18, 0.06, 0.05, 0.025, 16);   // hamutál
  for (let i = 0; i < 4; i++) cyl(g, S(0xe8e0cc, 0.8), 0.2 + R() * 0.04, 0.03, -0.18 + R() * 0.04, 0.004, 0.004, 0.05, 6, Math.PI / 2, R() * 3, 0);
  return g;
}
/** A kézben tartott lapok (a huszonegy alatt az asztalon a játékos elé): n lap legyezőben, a nevükkel. */
export function lapokTex(nevek) {
  return vaszon(512, 160, (c, w, h) => {
    nevek.forEach((n, i) => {
      const x = 12 + i * 86, y = 8; c.save(); c.translate(x + 40, y + 70); c.rotate((i - (nevek.length - 1) / 2) * 0.06); c.translate(-40, -70);
      c.fillStyle = '#f4efe0'; c.fillRect(0, 0, 80, 140); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.strokeRect(2, 2, 76, 136);
      c.fillStyle = { piros: '#b8231c', zöld: '#2e7a32', makk: '#6a4420', tök: '#d08a1a' }[n[1]] || '#333'; c.beginPath(); c.arc(40, 80, 18, 0, 7); c.fill();
      c.fillStyle = '#2a1a10'; c.font = 'bold 19px Georgia'; c.textAlign = 'center'; c.fillText(n[0], 40, 30); c.restore();
    });
  });
}
let SZAMLATEX = null;
/** A hamis számlák (kötegben): fejléc, tételek, nagyapa „aláírása”. */
export function szamlaKoteg() {
  const g = new THREE.Group(); g.name = 'kellek:szamlak';
  SZAMLATEX ||= vaszon(300, 420, (c, w, h) => {
    c.fillStyle = '#f2eee2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1a1a1a'; c.font = 'bold 20px Georgia'; c.fillText('SZÁMLA', 20, 36);
    c.font = '12px Arial'; c.fillText('Eladó: Gazsi Pálinkafőzde (ev.)', 20, 62); c.fillText('Vevő: Útszéli Csárda — Bokor Kft.', 20, 80);
    c.fillText('Teljesítés: 2026. 11. 30.', 20, 98);
    c.strokeStyle = '#555'; c.beginPath(); c.moveTo(20, 112); c.lineTo(280, 112); c.stroke();
    const t = [['Szilvapálinka 50°, 380 l', '2 280 000'], ['Barackpálinka 50°, 210 l', '1 470 000'], ['Törköly 48°, 160 l', '1 050 000']];
    t.forEach(([a, b], i) => { c.fillText(a, 20, 134 + i * 20); c.textAlign = 'right'; c.fillText(b + ' Ft', 280, 134 + i * 20); c.textAlign = 'left'; });
    c.beginPath(); c.moveTo(20, 204); c.lineTo(280, 204); c.stroke();
    c.font = 'bold 15px Arial'; c.fillText('Összesen:', 20, 226); c.textAlign = 'right'; c.fillText('4 800 000 Ft', 280, 226); c.textAlign = 'left';
    // a pecsét lenyomata és az aláírás (túl szép, közjegyzős G)
    c.strokeStyle = 'rgba(70,60,160,0.75)'; c.lineWidth = 3; c.beginPath(); c.arc(80, 320, 44, 0, 7); c.stroke(); c.beginPath(); c.arc(80, 320, 34, 0, 7); c.stroke();
    c.fillStyle = 'rgba(70,60,160,0.75)'; c.font = 'bold 11px Arial'; c.textAlign = 'center'; c.fillText('GAZSI', 80, 316); c.fillText('PÁLINKA', 80, 330); c.textAlign = 'left';
    c.strokeStyle = '#1a2a5a'; c.lineWidth = 2; c.beginPath(); c.moveTo(160, 330); c.bezierCurveTo(150, 270, 230, 270, 200, 320); c.bezierCurveTo(190, 340, 250, 340, 280, 300); c.stroke();
    c.font = 'italic 11px Georgia'; c.fillStyle = '#333'; c.fillText('Gazsi', 200, 352);
  });
  const m = new THREE.MeshStandardMaterial({ map: SZAMLATEX, roughness: 0.9 });
  for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), m); p.rotation.set(-Math.PI / 2, 0, (i - 3) * 0.04); p.position.set((i % 3 - 1) * 0.008, 0.002 + i * 0.0012, (i % 2) * 0.006); p.receiveShadow = true; g.add(p); }
  box(g, S(0x8a6a3a, 0.8), 0, 0, 0, 0.24, 0.004, 0.33);   // dosszié
  return g;
}
/** Nagyapa pecsétje: fanyél, gumilap, rajta (tükörírással) GAZSI PÁLINKA. */
export function pecset() {
  const g = new THREE.Group(); g.name = 'kellek:pecset';
  cyl(g, S(0x6a4426, 0.5), 0, 0.055, 0, 0.018, 0.024, 0.07, 14);
  add(g, new THREE.SphereGeometry(0.026, 14, 10), S(0x6a4426, 0.5), 0, 0.1, 0);
  cyl(g, S(0x2a2a2a, 0.6), 0, 0.012, 0, 0.034, 0.034, 0.016, 20);
  cyl(g, S(0x3a3290, 0.8), 0, 0.003, 0, 0.033, 0.033, 0.004, 20);
  return g;
}
