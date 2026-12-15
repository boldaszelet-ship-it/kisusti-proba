// Kisüsti — saját, procedurális kiegészítők a figurákhoz (Topshelf-kód, harmadik fél joga nem terheli).
// Merev darabok a fejcsonton: svájcisapka, kalap, tányérsapka (embléma nélkül), bajusz, szemüveg, kendőcsomó.
// A fej „horgonypontjait” (szem, orr, fejtető, fejszélesség) a fejháló kötési (bind) helyzetéből méri a figuragyár;
// minden méret ehhez igazodik, így ugyanaz a kalap minden fejre jól ül. Kötési világtér: a figura +Z felé néz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Pozíció + normál (+ index): a v5 anyag sima árnyalású, a kiegészítők a saját (éles peremű) normáljukat viszik. */
function tisztit(g) {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.getAttribute('position').clone());
  if (g.getAttribute('normal')) out.setAttribute('normal', g.getAttribute('normal').clone());
  if (g.index) out.setIndex(g.index.clone());
  return out;
}
function darab(g, szerep, { pos = [0, 0, 0], rot = [0, 0, 0], skala = [1, 1, 1] } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(...skala));
  const t = tisztit(g); t.applyMatrix4(m);
  return { geo: t, szerep, csont: 'Head' };
}
const deg = THREE.MathUtils.degToRad;

/** A — fejhorgonyok: {szemY, szemZ, szemX, orrY, orrZ, tetoY, fejX, kozepZ, hatZ, allY} (méter, kötési világtér). */
export function svajcisapka(A) {
  const r = A.fejX * 1.22, y = A.tetoY - 0.03;
  return [
    darab(new THREE.SphereGeometry(1, 24, 10), 'kalap', { pos: [A.fejX * 0.12, y, A.kozepZ - 0.012], rot: [deg(-6), 0, deg(-9)], skala: [r, 0.03, r * 1.06] }),
    darab(new THREE.CylinderGeometry(0.004, 0.006, 0.018, 5), 'kalap', { pos: [A.fejX * 0.14, y + 0.038, A.kozepZ - 0.012], rot: [0, 0, deg(-11)] }),
  ];
}
export function kalap(A) {
  const s = A.fejX / 0.078, y0 = A.tetoY - 0.052 * s;
  return [
    darab(new THREE.CylinderGeometry(0.168 * s, 0.168 * s, 0.009, 32), 'kalap', { pos: [0, y0, A.kozepZ - 0.006], rot: [deg(-4), 0, 0] }),
    darab(new THREE.CylinderGeometry(0.083 * s, 0.098 * s, 0.105 * s, 24), 'kalap', { pos: [0, y0 + 0.055 * s, A.kozepZ - 0.006], rot: [deg(-4), 0, 0] }),
    darab(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 0.024 * s, 24), 'kalap2', { pos: [0, y0 + 0.016 * s, A.kozepZ - 0.006], rot: [deg(-4), 0, 0] }),
    // horpadás a tetején: alacsony, keskenyebb hasáb, kalapszínben
    darab(new THREE.CylinderGeometry(0.05 * s, 0.075 * s, 0.012, 10), 'kalap', { pos: [0, y0 + 0.11 * s, A.kozepZ - 0.006], rot: [deg(-4), 0, 0], skala: [1, 1, 0.55] }),
  ];
}
/** Tányérsapka (a pénzügyőré): szalag, lapos tető, ellenző — embléma, jelvény, felirat NINCS. */
export function tanyersapka(A) {
  const s = A.fejX / 0.078, y0 = A.tetoY - 0.045 * s, z = A.kozepZ;
  return [
    darab(new THREE.CylinderGeometry(0.1 * s, 0.098 * s, 0.05 * s, 32), 'kalap2', { pos: [0, y0, z], rot: [deg(-6), 0, 0] }),
    darab(new THREE.CylinderGeometry(0.128 * s, 0.104 * s, 0.034 * s, 32), 'kalap', { pos: [0, y0 + 0.04 * s, z - 0.008], rot: [deg(-10), 0, 0] }),
    darab(new THREE.CylinderGeometry(0.096 * s, 0.096 * s, 0.006, 24, 1, false, deg(-75), deg(150)), 'kalap2', { pos: [0, y0 - 0.02 * s, z + 0.03 * s], rot: [deg(22), 0, 0], skala: [1, 1, 0.8] }),
  ];
}
/** v5 · barett (határőr): lapos, a fül fölé oldalra húzva, bőrszegéllyel. */
export function barett(A) {
  const r = A.fejX * 1.18, y = A.tetoY - 0.035;
  return [
    darab(new THREE.SphereGeometry(1, 18, 8), 'kalap', { pos: [-A.fejX * 0.18, y + 0.005, A.kozepZ - 0.004], rot: [deg(-4), 0, deg(10)], skala: [r * 1.05, 0.034, r * 1.04] }),
    darab(new THREE.TorusGeometry(A.fejX * 1.02, 0.007, 6, 24), 'kalap2', { pos: [0, y - 0.012, A.kozepZ - 0.004], rot: [deg(90 - 6), 0, 0] }),
  ];
}
/** v5 · vadászkalap (erdész): keskeny, elöl lehajló karima, zsinór, oldalt toll. */
export function vadaszkalap(A) {
  const s = A.fejX / 0.078, y0 = A.tetoY - 0.05 * s, z = A.kozepZ - 0.006;
  return [
    darab(new THREE.CylinderGeometry(0.135 * s, 0.135 * s, 0.008, 20), 'kalap', { pos: [0, y0, z], rot: [deg(-7), 0, 0] }),
    darab(new THREE.CylinderGeometry(0.075 * s, 0.093 * s, 0.1 * s, 16), 'kalap', { pos: [0, y0 + 0.05 * s, z], rot: [deg(-4), 0, 0], skala: [1, 1, 0.92] }),
    darab(new THREE.CylinderGeometry(0.095 * s, 0.095 * s, 0.014 * s, 16), 'kalap2', { pos: [0, y0 + 0.012 * s, z], rot: [deg(-4), 0, 0] }),
    darab(new THREE.CylinderGeometry(0.0, 0.009, 0.11, 6), 'toll', { pos: [A.fejX * 1.08, y0 + 0.06 * s, z - 0.03], rot: [deg(-35), 0, deg(-18)], skala: [1, 1, 0.3] }),
    darab(new THREE.CylinderGeometry(0.0, 0.007, 0.08, 6), 'toll', { pos: [A.fejX * 1.1, y0 + 0.05 * s, z - 0.045], rot: [deg(-55), 0, deg(-10)], skala: [1, 1, 0.3] }),
  ];
}
/** v5 · hajháló / higiéniai sapka (élelmiszer-ellenőr): a koponyára simuló fehér kupola, gumírozott szegély. */
export function hajhalo(A) {
  const r = A.fejX * 1.16, y = A.tetoY - 0.075;
  return [
    darab(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 'kalap', { pos: [0, y, A.kozepZ - 0.012], rot: [deg(-12), 0, 0], skala: [r, 0.105, r * 1.12] }),
  ];
}
/** v5 · baseballsapka (fiatal, sofőr): kerek tető, előre álló ellenző. */
export function baseball(A) {
  const r = A.fejX * 1.1, y = A.tetoY - 0.065;
  return [
    darab(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.5), 'kalap', { pos: [0, y, A.kozepZ - 0.008], rot: [deg(-8), 0, 0], skala: [r, 0.085, r * 1.08] }),
    darab(new THREE.CylinderGeometry(A.fejX * 0.95, A.fejX * 0.95, 0.006, 18, 1, false, deg(-70), deg(140)), 'kalap2', { pos: [0, y + 0.004, A.kozepZ + A.fejX * 0.5], rot: [deg(8), 0, 0], skala: [1, 1, 1.1] }),
  ];
}
export function bajusz(A, tipus = 'kefe') {
  const y = A.orrY - 0.022, z = A.orrZ - 0.014, w = A.fejX * 0.5;
  const tojas = () => new THREE.SphereGeometry(1, 14, 8);
  if (tipus === 'konya') {
    // lekonyuló, dús bajusz: két ív a szájszéleken lefelé, lekerekített végekkel
    return [-1, 1].flatMap(sx => [
      darab(tojas(), 'bajusz', { pos: [sx * w * 0.4, y, z], rot: [0, sx * deg(16), sx * deg(-16)], skala: [w * 0.5, 0.011, 0.012] }),
      darab(tojas(), 'bajusz', { pos: [sx * w * 0.8, y - 0.017, z - 0.008], rot: [0, sx * deg(30), sx * deg(-68)], skala: [0.02, 0.0075, 0.009] }),
    ]);
  }
  // kefebajusz: széles, kissé ívelt
  return [-1, 1].map(sx => darab(tojas(), 'bajusz', { pos: [sx * w * 0.38, y, z], rot: [0, sx * deg(16), sx * deg(-9)], skala: [w * 0.47, 0.0115, 0.0125] }));
}
export function szemuveg(A, nap = false) {
  const z = A.szemZ + 0.014, r = A.fejX * (nap ? 0.31 : 0.27), out = [];
  for (const sx of [-1, 1]) {
    out.push(darab(new THREE.TorusGeometry(r, nap ? 0.0036 : 0.0028, 6, 24), 'szemuveg', { pos: [sx * A.szemX, A.szemY, z] }));
    // M3b: napszemüveg (kamionsofőr): sötét lencse a keretben
    if (nap) out.push(darab(new THREE.CircleGeometry(r, 18), 'lencse', { pos: [sx * A.szemX, A.szemY, z - 0.0005], skala: [1, 0.86, 1] }));
    const hossz = Math.max(0.02, z - A.kozepZ);
    out.push(darab(new THREE.BoxGeometry(0.003, 0.003, hossz), 'szemuveg', { pos: [sx * (A.szemX + r), A.szemY + 0.004, z - hossz / 2] }));
  }
  out.push(darab(new THREE.BoxGeometry(Math.max(0.008, 2 * (A.szemX - r)), 0.003, 0.003), 'szemuveg', { pos: [0, A.szemY + 0.005, z + 0.002] }));
  return out;
}
/** A fejkendő csomója az áll alatt és két lelógó vége (a kendő maga a női „Medieval” fej csuklyája, átszínezve). */
export function kendocsomo(A) {
  const out = [darab(new THREE.SphereGeometry(0.019, 6, 4), 'kendo', { pos: [0, A.allY - 0.012, A.orrZ - 0.05], skala: [1.25, 0.85, 0.9] })];
  for (const sx of [-1, 1]) out.push(darab(new THREE.BoxGeometry(0.024, 0.055, 0.008), 'kendo', { pos: [sx * 0.017, A.allY - 0.038, A.orrZ - 0.05], rot: [deg(8), 0, sx * deg(20)] }));
  return out;
}

// ------------------------------------------------------------------ kellékek a kézbe (nem bőrözött, külön háló)
const KELLEK_ANYAG = {
  uveg: new THREE.MeshStandardMaterial({ color: 0xdfece6, transparent: true, opacity: 0.4, roughness: 0.05 }),
  palinka: new THREE.MeshStandardMaterial({ color: 0xe9c46a, transparent: true, opacity: 0.8, roughness: 0.1 }),
  dugo: new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.8 }),
  papir: new THREE.MeshStandardMaterial({ color: 0xe8e0c8, roughness: 0.9 }),
};
/** Kupica: talpas pálinkáspohár, benne pálinka. */
export function kupica() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.015, 0.06, 16, 1, true), KELLEK_ANYAG.uveg));
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.035, 16), KELLEK_ANYAG.palinka); p.position.y = -0.01; g.add(p);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 16), KELLEK_ANYAG.uveg); t.position.y = -0.032; g.add(t);
  g.name = 'kupica'; return g;
}
/** Fél literes pálinkásüveg dugóval és címkével (felirat nélkül). */
export function palinkasUveg() {
  const g = new THREE.Group();
  const test = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.17, 10), KELLEK_ANYAG.palinka); test.position.y = 0.085; g.add(test);
  const vall = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.036, 0.05, 10), KELLEK_ANYAG.uveg); vall.position.y = 0.195; g.add(vall);
  const nyak = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.05, 8), KELLEK_ANYAG.uveg); nyak.position.y = 0.245; g.add(nyak);
  const dugo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.025, 8), KELLEK_ANYAG.dugo); dugo.position.y = 0.28; g.add(dugo);
  const cimke = new THREE.Mesh(new THREE.CylinderGeometry(0.0405, 0.0405, 0.06, 10, 1, true, 0.2, 2.2), KELLEK_ANYAG.papir); cimke.position.y = 0.08; g.add(cimke);
  g.name = 'uveg'; return g;
}

/** v5 · írótábla (élelmiszer-ellenőr, pénzügyőr): masonit lap, fém csipesz, papírlap, rajta sorok (felirat nélkül). */
export function irotabla() {
  const g = new THREE.Group(); g.name = 'irotabla';
  const lap = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.32, 0.006), new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.7 }));
  const papir = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.28, 0.002), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.95 }));
  papir.position.set(0, -0.012, 0.004);
  const csip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.014), new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.9 }));
  csip.position.set(0, 0.145, 0.006);
  g.add(lap, papir, csip);
  const sor = new THREE.MeshBasicMaterial({ color: 0x6a7080 });
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(i % 3 === 0 ? 0.12 : 0.17, 0.004, 0.001), sor); l.position.set(i % 3 === 0 ? -0.03 : 0, 0.09 - i * 0.026, 0.0056); g.add(l); }
  return g;
}
/** v5 · söröskorsó (kocsma): vastag üveg fül, sör hab. */
export function sorosKorso() {
  const g = new THREE.Group(); g.name = 'korso';
  const uveg = new THREE.MeshStandardMaterial({ color: 0xe8efe6, roughness: 0.08, transparent: true, opacity: 0.35 });
  const sor = new THREE.MeshStandardMaterial({ color: 0xc88a1e, roughness: 0.2, transparent: true, opacity: 0.88 });
  const hab = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.9 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.15, 14, 1, true), uveg));
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.115, 14), sor); s.position.y = -0.012; g.add(s);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.038, 0.024, 14), hab); h.position.y = 0.056; g.add(h);
  const ful = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), uveg); ful.rotation.z = -Math.PI / 2; ful.position.x = 0.045; g.add(ful);
  return g;
}

// ------------------------------------------------------------------ díszlet-bútor (nem a figurán)
const FA = [0x7b5a3a, 0x6f5034, 0x86643f].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, flatShading: true }));
/** Falusi lóca (a tor padja): két deszkából álló ülőlap (teteje 0,43 m), szétálló bakláb párok a végeknél, merevítő léc.
 *  Hossza a helyi x mentén, a közepe az origón; mélysége 0,30 m. */
export function loca(hossz = 2.4) {
  const g = new THREE.Group(); g.name = 'loca';
  const vast = 0.045, top = 0.43, mely = 0.30, desz = 0.14;
  for (const [i, z] of [-(desz / 2 + 0.01), desz / 2 + 0.01].entries()) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(hossz, vast, desz), FA[i]);
    d.position.set(0, top - vast / 2, z); d.rotation.z = (i ? 1 : -1) * 0.004; g.add(d);
  }
  const labH = top - vast, ferde = 0.16;
  for (const sx of [-1, 1]) {
    const x = sx * (hossz / 2 - 0.16);
    const kereszt = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, mely - 0.02), FA[2]); kereszt.position.set(x, labH - 0.025, 0); g.add(kereszt);
    for (const sz of [-1, 1]) {
      const h = Math.hypot(labH - 0.05, ferde * (mely / 2));
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.055), FA[1]);
      l.position.set(x, (labH - 0.05) / 2, sz * (mely / 2 - 0.02)); l.rotation.x = sz * Math.atan2(ferde * mely / 2, labH - 0.05) * 0.9; g.add(l);
    }
  }
  const merev = new THREE.Mesh(new THREE.BoxGeometry(hossz - 0.32, 0.05, 0.035), FA[0]); merev.position.set(0, 0.16, 0); g.add(merev);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
const TANYER = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.4 });
const POGACSA = [new THREE.MeshStandardMaterial({ color: 0xd49a45, roughness: 0.8, flatShading: true }), new THREE.MeshStandardMaterial({ color: 0xa8692c, roughness: 0.8, flatShading: true })];
/** Tányér tepertős pogácsával (x, y = asztallap, z). */
export function pogacsasTanyer(x, y, z) {
  const g = new THREE.Group(); g.name = 'pogacsa'; g.position.set(x, y, z);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.018, 20), TANYER); t.position.y = 0.009; g.add(t);
  const hely = [[0, 0, 0.045], [0.06, 0.02, 0.03], [-0.055, 0.03, 0.03], [0.02, -0.06, 0.03], [-0.04, -0.045, 0.03], [0.065, -0.04, 0.03], [-0.07, -0.01, 0.03], [0.0, 0.07, 0.03], [0.015, 0.0, 0.065]];
  for (const [i, [px, pz, py]] of hely.entries()) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 0.026, 9), POGACSA[0]); p.position.set(px, py, pz); p.rotation.set(0.15 * Math.sin(i * 3), i, 0.12 * Math.cos(i * 2)); g.add(p);
    const teto = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.004, 9), POGACSA[1]); teto.position.set(0, 0.014, 0); p.add(teto);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ------------------------------------------------------------------ M3b (2026-12-13): új fejfedők
/** Tűzoltósisak (kitalált: embléma, felirat, jelzés nélkül): kupola, hátul szélesebb nyakvédő karima, gerinc a tetején. */
export function tuzoltosisak(A) {
  const s = A.fejX / 0.078, y = A.tetoY - 0.075, z = A.kozepZ - 0.012;
  return [
    darab(new THREE.SphereGeometry(1, 22, 11, 0, Math.PI * 2, 0, Math.PI * 0.52), 'kalap', { pos: [0, y, z], rot: [deg(-6), 0, 0], skala: [A.fejX * 1.3, 0.125 * s, A.fejX * 1.42] }),
    darab(new THREE.CylinderGeometry(A.fejX * 1.42, A.fejX * 1.6, 0.012, 26), 'kalap', { pos: [0, y - 0.004, z - 0.022], rot: [deg(-10), 0, 0], skala: [1, 1, 1.12] }),
    darab(new THREE.BoxGeometry(0.022, 0.03, A.fejX * 1.9), 'kalap', { pos: [0, y + 0.11 * s, z - 0.004], rot: [deg(-6), 0, 0] }),
    darab(new THREE.TorusGeometry(A.fejX * 1.3, 0.006, 6, 26), 'kalap2', { pos: [0, y + 0.006, z], rot: [deg(90 - 6), 0, 0], skala: [1, 1.09, 1] }),
  ];
}
/** Bokrétás kalap (vőfély): fekete kalap, oldalt virágcsokor, hátul két lelógó szalag. */
export function bokretasKalap(A) {
  const s = A.fejX / 0.078, y0 = A.tetoY - 0.052 * s, z = A.kozepZ - 0.006, out = kalap(A);
  const cx = A.fejX * 0.95, cy = y0 + 0.05 * s, cz = z + 0.01;
  const v = [[0, 0, 0, 'virag1'], [0.018, 0.014, 0.004, 'virag2'], [-0.012, 0.02, -0.01, 'virag3'], [0.006, 0.032, -0.004, 'virag1'], [0.022, -0.006, -0.012, 'virag2'], [-0.008, -0.004, 0.012, 'virag3'], [0.012, 0.042, 0.008, 'virag2']];
  for (const [dx, dy, dz, sz] of v) out.push(darab(new THREE.SphereGeometry(0.014, 8, 6), sz, { pos: [cx + dx, cy + dy, cz + dz] }));
  for (const sx of [-1, 1]) out.push(darab(new THREE.BoxGeometry(0.022, 0.16, 0.003), sx > 0 ? 'szalag' : 'szalag2', { pos: [sx * 0.03, y0 - 0.06, A.hatZ - 0.03], rot: [deg(12), 0, sx * deg(6)] }));
  return out;
}
/** Menyasszonyi koszorú: apró fehér virágok gyűrűje a fejtetőn. */
export function menyasszonyiKoszoru(A) {
  const out = [], r = A.fejX * 0.98, y = A.tetoY - 0.035, z = A.kozepZ - 0.01;
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2;
    out.push(darab(new THREE.SphereGeometry(0.012, 7, 5), k % 3 ? 'virag2' : 'virag3', { pos: [Math.sin(a) * r, y + Math.cos(a) * 0.012, z + Math.cos(a) * r * 1.05] }));
  }
  return out;
}
/** Fátyol: a fejtetőtől a hát közepéig érő, hátul ívelt tüll (a hátsó félhenger), a koszorú alól indul. */
export function fatyol(A) {
  const r = A.fejX * 1.25, h = 0.62, y = A.tetoY - 0.03 - h / 2;
  return [darab(new THREE.CylinderGeometry(r, r * 1.9, h, 18, 6, true, deg(105), deg(150)), 'fatyol', { pos: [0, y, A.kozepZ - 0.02] })];
}

// ------------------------------------------------------------------ M3b: kellékek a kézbe
/** A csoport hálói egy hálóba, csúcsszínnel (a lagzin 10–20 vőfélybot/puska is lehet: darabonként 1 rajzhívás). */
function egyben(g, { side = THREE.FrontSide, roughness = 0.6, metalness = 0 } = {}) {
  g.updateMatrixWorld(true);
  const geos = [];
  g.traverse(o => {
    if (!o.isMesh) return;
    const x = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    x.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k);
    const c = o.material.color, n = x.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    x.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(x);
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshStandardMaterial({ vertexColors: true, side, roughness, metalness }));
  m.name = g.name; m.castShadow = true;
  const out = new THREE.Group(); out.name = g.name; out.add(m);
  return out;
}
/** Vőfélybot: mogyorófa bot, a tetején szalagcsokor és virág (a lagzi jelvénye; nem valós szervezeté). */
export function vofelyBot() {
  const g = new THREE.Group(); g.name = 'vofelybot';
  const fa = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.7 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 1.45, 8), fa); bot.position.y = 0.0; g.add(bot);
  const SZ = [0xc8323a, 0xf2eee4, 0x3a7a3a, 0xd8b030, 0x3a5aa8];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34 + (i % 3) * 0.06, 0.003), new THREE.MeshStandardMaterial({ color: SZ[i % SZ.length], roughness: 0.5, side: THREE.DoubleSide }));
    const a = i / 10 * Math.PI * 2; m.position.set(Math.sin(a) * 0.022, 0.56, Math.cos(a) * 0.022); m.rotation.set(Math.cos(a) * 0.18, a, -Math.sin(a) * 0.18); g.add(m);
  }
  for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: SZ[i], roughness: 0.6 })); const a = i / 5 * Math.PI * 2; v.position.set(Math.sin(a) * 0.025, 0.74 + (i % 2) * 0.02, Math.cos(a) * 0.025); g.add(v); }
  return egyben(g, { side: THREE.DoubleSide, roughness: 0.6 });
}
/** Vadászpuska (kitalált, márkajel nélkül): diófa tus oldalprofilból kihúzva (fenékrész, nyakrész, pisztolymarkolat,
 *  agy), kékített tok és cső, céltávcső két gyűrűn, sátorvas, szíjkengyel. Helyi +z a cső iránya, +y a távcső felé;
 *  az origó a pisztolymarkolat közepe (ott a tenyér, Szereplo._kellekAllit). Hossz ~1,12 m. */
export function puska() {
  const g = new THREE.Group(); g.name = 'puska';
  const fa = new THREE.MeshStandardMaterial({ color: 0x5e3a20, roughness: 0.5 });
  const fem = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.32, metalness: 0.85 });
  const gumi = new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.8 });
  // oldalprofil (z előre, y fel), a markolat közepe az origó
  const pr = [[-0.36, -0.055], [-0.36, 0.06], [-0.2, 0.068], [-0.1, 0.062], [-0.05, 0.045], [0.0, 0.05], [0.07, 0.05], [0.07, 0.03],
    [0.38, 0.035], [0.41, 0.028], [0.41, 0.012], [0.38, 0.006], [0.1, 0.004], [0.06, 0.0], [0.035, 0.012], [0.02, -0.05], [0.005, -0.06], [-0.03, -0.055], [-0.025, 0.0], [-0.08, 0.01], [-0.2, -0.02]];
  const sh = new THREE.Shape(pr.map(([z, y]) => new THREE.Vector2(z, y)));
  const tus = new THREE.ExtrudeGeometry(sh, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 4 });
  tus.translate(0, 0, -0.018); tus.rotateY(-Math.PI / 2);   // a profil x-e (z előre) → helyi z, a vastagság → x
  g.add(new THREE.Mesh(tus, fa));
  const tp = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.016), gumi); tp.position.set(0, 0.002, -0.366); g.add(tp);   // tusagy-párna
  const tok = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.2, 12), fem); tok.rotation.x = Math.PI / 2; tok.position.set(0, 0.058, 0.04); g.add(tok);
  const cso = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0095, 0.56, 10), fem); cso.rotation.x = Math.PI / 2; cso.position.set(0, 0.058, 0.42); g.add(cso);
  const tav = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.17, 14), fem); tav.rotation.x = Math.PI / 2; tav.position.set(0, 0.112, 0.04); g.add(tav);
  for (const [z, r] of [[-0.06, 0.019], [0.15, 0.024]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, 0.014, 0.05, 14), fem); b.rotation.x = z < 0 ? -Math.PI / 2 : Math.PI / 2; b.position.set(0, 0.112, z); g.add(b); }
  for (const z of [-0.01, 0.09]) { const gy = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.014), fem); gy.position.set(0, 0.086, z); g.add(gy); }
  const sv = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 5, 12, Math.PI), fem); sv.rotation.set(0, Math.PI / 2, Math.PI); sv.position.set(0, 0.015, 0.03); g.add(sv);
  const ku = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0018, 4, 8), fem); ku.rotation.y = Math.PI / 2; ku.position.set(0, -0.004, 0.33); g.add(ku);
  return egyben(g, { roughness: 0.45, metalness: 0.4 });
}
