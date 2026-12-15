// Kisüsti — csínytevés: az öt eszköz. Mindegyik a körmenü „Csíny” lapján van (mindig nálad, nem foglal helyet a
// táskában), kézbe veszed, bal klikk / RT: használod. Nem sebez: csíp, kenődik, büdös, durran, tyúkot csődít.
//   id          a UI tárgy-id-je (v5kotes katalógus) = a kezek tárgy-id-je ('cs_' előtaggal)
//   ujra        mp a két használat között
//   seb, grav   a lövedék kezdősebessége (m/s) és a gravitáció szorzója
import * as THREE from 'three';
import { regisztral } from '../kezek/targyak.js';
import { ikonRegisztral } from '../ui/v5/targyikonok.js';

export const ESZKOZOK = {
  cs_csuzli: { nev: 'Csúzli', fajta: 'csuzli', ujra: 0.45, seb: 34, grav: 0.35, leiras: 'Nagyapa fiókjából, szilvamaggal. Csíp, de nem sebez. Bal klikk: lő.' },
  cs_tojas: { nev: 'Záptojás', fajta: 'tojas', ujra: 0.85, seb: 17, grav: 1, leiras: 'A kamra mélyéről, tavalyról. Ráken, és bűzlik. Akit eltalál, attól a falu elfordul.' },
  cs_szifon: { nev: 'Szódásszifon', fajta: 'viz', ujra: 0.05, seb: 12, grav: 1, tartaly: 3.2, toltes: 5, leiras: 'Tele patronnal. Tartsd nyomva: spriccel. Kifogy, aztán újratölt.' },
  cs_petarda: { nev: 'Petárda', fajta: 'petarda', ujra: 1.5, seb: 13, grav: 1, kanoc: 1.5, leiras: 'Tavalyi szilveszterről. A lába elé dobod, és durran. Mindenki ugrik.' },
  cs_dara: { nev: 'Kukoricadara', fajta: 'dara', ujra: 2.4, seb: 14, grav: 1, leiras: 'Egy zacskó a tyúkoknak. Akire ráfröccsen, azt a szomszéd tyúkjai megtalálják.' },
};
export const CSINY_IDK = Object.keys(ESZKOZOK);

// ------------------------------------------------------------------ anyagok
const M = (szin, o = {}) => new THREE.MeshStandardMaterial({ color: szin, roughness: 0.7, ...o });
const FA = M(0x8a5a32, { roughness: 0.85 }), GUMI = M(0x7b2a1c, { roughness: 0.6 }), BOR = M(0x5a3a22, { roughness: 0.9 });
const TOJAS = M(0xd9cdb0, { roughness: 0.55 }), TOJAS_FOLT = M(0x7e7a3e, { roughness: 0.8 });
const UVEG_K = new THREE.MeshStandardMaterial({ color: 0x2f7fb0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.6 });
const KROM = M(0xc9ccd0, { roughness: 0.22, metalness: 0.95 }), FEKETE = M(0x1d1d1f, { roughness: 0.5 });
const PIROS = M(0xc22a22, { roughness: 0.55 }), PAPIR = M(0xe9dcbc, { roughness: 0.95 }), KANOC = M(0x3a3026, { roughness: 1 });
const ZACSKO = M(0xcdb68a, { roughness: 0.95 }), DARA = M(0xe8b832, { roughness: 0.8 });

// ------------------------------------------------------------------ 3D: kézben és repülés közben
function csuzli() {
  const g = new THREE.Group();
  const ag = (a, b, r) => { const v = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, v.length(), 8), FA); m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); };
  const o = new THREE.Vector3(0, 0.06, 0), b = new THREE.Vector3(-0.035, 0.13, 0), j = new THREE.Vector3(0.035, 0.13, 0);
  ag(new THREE.Vector3(0, -0.06, 0), o, 0.011); ag(o, b, 0.009); ag(o, j, 0.009);
  // gumi: két szár és a bőrtok
  const gb = new THREE.Vector3(-0.035, 0.13, 0), gj = new THREE.Vector3(0.035, 0.13, 0), tok = new THREE.Vector3(0, 0.12, 0.075);
  for (const a of [gb, gj]) { const v = new THREE.Vector3().subVectors(tok, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, v.length(), 5), GUMI); m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); }
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.006), BOR); t.position.copy(tok); g.add(t);
  // bőrrel tekert markolat
  const mk = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.05, 10), BOR); mk.position.y = -0.03; g.add(mk);
  return g;
}
function tojas(rakott = true) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.027, 16, 12); geo.scale(1, 1.3, 1);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setX(i, p.getX(i) * (1 - y * 4)), p.setZ(i, p.getZ(i) * (1 - y * 4)); }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, TOJAS));
  if (rakott) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), TOJAS_FOLT); f.scale.set(1.4, 1, 0.5); f.position.set(0.017, 0.006, 0.014); g.add(f); }
  return g;
}
function szifon() {
  const g = new THREE.Group();
  const pr = [[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.2], [0.03, 0.225], [0.018, 0.235], [0, 0.235]].map(([a, b]) => new THREE.Vector2(a, b));
  const u = new THREE.Mesh(new THREE.LatheGeometry(pr, 24), UVEG_K); g.add(u);
  // rácsos fémháló az üvegen (a régi szifonok drótburka): néhány gyűrű
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.0018, 5, 24), KROM); r.rotation.x = Math.PI / 2; r.position.y = 0.03 + i * 0.055; g.add(r); }
  const fej = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.05, 14), KROM); fej.position.y = 0.26; g.add(fej);
  const cso = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.07, 8), KROM); cso.rotation.z = Math.PI / 2; cso.position.set(0.045, 0.27, 0); g.add(cso);
  const kar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.016), FEKETE); kar.position.set(0.02, 0.292, 0); kar.rotation.z = -0.25; g.add(kar);
  return g;
}
function petarda() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 12), PIROS); g.add(t);
  for (const s of [1, -1]) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.008, 12), PAPIR); v.position.y = s * 0.034; g.add(v); }
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.03, 4), KANOC); k.position.y = 0.05; k.rotation.z = 0.3; g.add(k);
  return g;
}
function zacsko() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.035, 0.042, 0.1, 12, 3); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y > 0.03 ? 0.55 : 1; p.setX(i, p.getX(i) * k * (1 + Math.sin(i * 1.7) * 0.06)); p.setZ(i, p.getZ(i) * k); }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, ZACSKO));
  const csavar = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.035, 8), ZACSKO); csavar.position.y = 0.065; g.add(csavar);
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), DARA); d.scale.set(1, 0.4, 1); d.position.set(0.012, 0.045, 0.012); g.add(d);
  return g;
}
/** Repülő lövedék (kis méret, a kéz modelljéből). */
export function lovedekModell(fajta) {
  if (fajta === 'csuzli') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), BOR); m.scale.set(1, 1.5, 1); return m; }
  if (fajta === 'tojas') return tojas();
  if (fajta === 'petarda') return petarda();
  if (fajta === 'dara') return zacsko();
  if (fajta === 'papucs') return papucs();
  return null;
}
/** A visszadobott papucs (a lakók fegyvere). */
function papucs() {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(0, -0.12); s.quadraticCurveTo(0.05, -0.12, 0.045, -0.02); s.quadraticCurveTo(0.04, 0.08, 0.035, 0.12); s.quadraticCurveTo(0, 0.15, -0.035, 0.12); s.quadraticCurveTo(-0.04, 0.08, -0.045, -0.02); s.quadraticCurveTo(-0.05, -0.12, 0, -0.12);
  const talp = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false }), M(0x5b3b2a)); talp.rotation.x = -Math.PI / 2; g.add(talp);
  const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 14, 1, true, -Math.PI / 2, Math.PI), M(0x7a2d3a, { side: THREE.DoubleSide })); pant.rotation.z = Math.PI / 2; pant.rotation.y = Math.PI / 2; pant.position.set(0, 0.018, 0.07); g.add(pant);
  g.scale.setScalar(1.3);
  return g;
}

// ------------------------------------------------------------------ regisztráció: kezek + körmenü-ikonok
const IKON = {
  cs_csuzli: `<path d="M24 44V26"/><path d="M24 26L14 8M24 26L34 8"/><path class="a" d="M14 8c3 6 17 6 20 0"/><path d="M14 8l10 9 10-9"/><circle cx="24" cy="17" r="2.6" class="a"/>`,
  cs_tojas: `<path class="a" d="M24 6c8 0 13 13 13 22 0 8-6 14-13 14S11 36 11 28c0-9 5-22 13-22z"/><path d="M24 6c8 0 13 13 13 22 0 8-6 14-13 14S11 36 11 28c0-9 5-22 13-22z"/><path d="M28 22c2 1 3 3 3 5M19 34c-2-1-3-3-3-5"/><path d="M38 8c1 2 0 4-2 5M42 14c0 2-2 3-3 3" stroke-dasharray="2 3"/>`,
  cs_szifon: `<path class="a" d="M16 16h16v26H16z"/><path d="M16 16h16v26H16zM16 24h16M16 32h16"/><path d="M19 16v-5h10v5M29 11h10l2 3"/><path d="M42 18c2 2 3 5 2 8M45 15c3 3 4 8 2 12" stroke-dasharray="2 3"/>`,
  cs_petarda: `<path class="a" d="M16 18h12v24H16z"/><path d="M16 18h12v24H16zM16 22h12M16 38h12"/><path d="M22 18c0-4 3-7 8-8"/><path d="M33 6l2 3M38 9l-3 2M36 4l-1 3"/>`,
  cs_dara: `<path class="a" d="M14 18c0-4 4-6 10-6s10 2 10 6l2 22c0 2-5 4-12 4s-12-2-12-4z"/><path d="M14 18c0-4 4-6 10-6s10 2 10 6l2 22c0 2-5 4-12 4s-12-2-12-4z"/><path d="M19 12l5-6 5 6"/><circle cx="21" cy="28" r="1.4"/><circle cx="27" cy="31" r="1.4"/><circle cx="24" cy="25" r="1.4"/>`,
};
let _kesz = false;
/** Egyszer: a kezek tárgyai és a körmenü ikonjai. */
export function regisztralEszkozok() {
  if (_kesz) return; _kesz = true;
  regisztral('cs_csuzli', { nev: 'Csúzli', poz: 'nyel', epit: csuzli, kez: { poz: [0.2, -0.22, -0.4], rot: [0.55, 0.15, -0.25] }, t: { poz: [0, -0.03, -0.055], rot: [0, 0, 1.5] }, hasznal: 'suhint' });
  regisztral('cs_tojas', { nev: 'Záptojás', poz: 'pohar', epit: () => tojas(), kez: { poz: [0.2, -0.2, -0.36], rot: [0.25, 0.25, -1.45] }, t: { poz: [0.004, -0.02, -0.04], rot: [0, 0, 1.45] }, hasznal: 'suhint' });
  regisztral('cs_szifon', { nev: 'Szódásszifon', poz: 'uveg', epit: szifon, kez: { poz: [0.22, -0.31, -0.44], rot: [0.2, 0.25, -1.45] }, t: { poz: [-0.004, -0.07, -0.064], rot: [0, 0, 1.45] }, hasznal: null });
  regisztral('cs_petarda', { nev: 'Petárda', poz: 'pohar', epit: petarda, kez: { poz: [0.2, -0.2, -0.36], rot: [0.25, 0.25, -1.45] }, t: { poz: [-0.004, -0.03, -0.055], rot: [0, 0, 1.45] }, hasznal: 'suhint' });
  regisztral('cs_dara', { nev: 'Kukoricadara', poz: 'uveg', epit: zacsko, kez: { poz: [0.21, -0.25, -0.36], rot: [0.2, 0.25, -1.45] }, t: { poz: [-0.004, -0.05, -0.062], rot: [0, 0, 1.45] }, hasznal: 'suhint' });
  for (const [id, svg] of Object.entries(IKON)) ikonRegisztral(id, svg);
}
/** A UI katalógus-bejegyzései (v5kotes.katalogus egészíti ki velük). */
export function katalogusBejegyzesek() {
  const T = {};
  for (const [id, e] of Object.entries(ESZKOZOK)) T[id] = { nev: e.nev, kat: 'csiny', suly: 0, halom: 1, ikon: id, leiras: e.leiras, kezbe: true, mindig: true };
  return T;
}
