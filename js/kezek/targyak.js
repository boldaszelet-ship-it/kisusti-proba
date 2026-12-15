// Kisüsti — kézben tartható tárgyak (B menet, 2026-11-16): saját geometria. Minden tárgy a jobb kéz terében áll
// (csukló = origó, −z az ujjak iránya, +y a kézhát, a hüvelykujj a −x oldalon). A tárgy leírása:
//   { nev, poz: 'pohar'|'telefon'|'nyel'|'uveg' (fogáspóz), epit(): Object3D, kez: {poz, rot} (a csukló a kamera
//     terében), hasznal: 'iszik'|'suhint'|'nez'|null }
// Új tárgy: regisztral(id, leiras). A C menet körmenüje az id-t adja a kezek.kezbe(id)-nek.
import * as THREE from 'three';
import { kopott, vaszon, Epito, lekerekitett, rnd } from '../../models/jarmuvek/alap.js';
import { cigi } from '../emote/kellekek.js';

const UVEG = new THREE.MeshStandardMaterial({ color: 0xe8f0ec, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
const PALINKA = new THREE.MeshStandardMaterial({ color: 0xf0d58a, roughness: 0.05, transparent: true, opacity: 0.7, depthWrite: false });

/** Kupica: vastag aljú, enyhén kónuszos, félig pálinkával. */
function kupica() {
  const g = new THREE.Group();
  const pr = [[0.0, 0], [0.019, 0], [0.021, 0.004], [0.02, 0.012], [0.023, 0.06], [0.0245, 0.062], [0.0225, 0.062], [0.0185, 0.014], [0.0, 0.014]].map(([a, b]) => new THREE.Vector2(a, b));
  const u = new THREE.Mesh(new THREE.LatheGeometry(pr, 28), UVEG); u.renderOrder = 2; g.add(u);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0188, 0.034, 24), PALINKA); t.position.y = 0.031; t.renderOrder = 1; g.add(t);
  return g;
}
/** Pálinkásüveg (0,5 l, kézzel írt papírcímke, parafadugó). */
function uveg() {
  const g = new THREE.Group();
  const pr = [[0, 0], [0.034, 0], [0.036, 0.006], [0.036, 0.15], [0.03, 0.18], [0.013, 0.205], [0.012, 0.245], [0.014, 0.25], [0, 0.25]].map(([a, b]) => new THREE.Vector2(a, b));
  const u = new THREE.Mesh(new THREE.LatheGeometry(pr, 28), new THREE.MeshStandardMaterial({ color: 0xdfece4, roughness: 0.04, transparent: true, opacity: 0.35, depthWrite: false })); u.renderOrder = 2; g.add(u);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.13, 24), PALINKA); t.position.y = 0.072; t.renderOrder = 1; g.add(t);
  const cimke = vaszon(256, 128, (c, w, h) => {
    c.fillStyle = '#e9dfc2'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2318'; c.font = 'italic 34px Georgia, serif'; c.textAlign = 'center';
    c.fillText('Szilva', w / 2, 52); c.font = '22px Georgia, serif'; c.fillText('2026 · 52 %', w / 2, 92);
    const R = rnd(4); c.globalAlpha = 0.2; for (let i = 0; i < 30; i++) { c.fillStyle = '#7a5a30'; c.beginPath(); c.arc(R() * w, R() * h, 2 + R() * 8, 0, 7); c.fill(); }
  });
  const cm = new THREE.Mesh(new THREE.CylinderGeometry(0.0365, 0.0365, 0.07, 24, 1, true, -1.2, 2.4), new THREE.MeshStandardMaterial({ map: cimke, roughness: 0.9 })); cm.position.y = 0.08; g.add(cm);
  const dugo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0xa47a4a, roughness: 0.95 })); dugo.position.y = 0.258; g.add(dugo);
  return g;
}
/** Régi gombos mobil: zöld háttérvilágítású kijelző (óra, térerő), gumis gombsor. */
function telefon() {
  const g = new THREE.Group();
  const test = new THREE.Mesh(lekerekitett(0.047, 0.112, 0.019, 0.008), kopott({ szin: 0x2a2d31, rough: 0.45, metal: 0.2, lepattog: 0.3, szitt: 0.3, skala: 40 })); g.add(test);
  const lcd = vaszon(128, 96, (c, w, h) => {
    c.fillStyle = '#9fbf62'; c.fillRect(0, 0, w, h); c.fillStyle = '#23300f';
    for (let i = 0; i < 4; i++) c.fillRect(6 + i * 5, 26 - i * 5, 3, 4 + i * 5);
    c.fillRect(w - 12, 8, 6, 22); c.font = 'bold 30px "Courier New", monospace'; c.textAlign = 'center'; c.fillText('05:42', w / 2 + 6, 62);
    c.font = '12px "Courier New", monospace'; c.fillText('1 új üzenet', w / 2, 86);
  });
  const kij = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.026), new THREE.MeshStandardMaterial({ map: lcd, emissive: 0xffffff, emissiveMap: lcd, emissiveIntensity: 0.55, roughness: 0.3 }));
  kij.position.set(0, 0.025, 0.0097); g.add(kij);
  const gombTex = vaszon(64, 96, (c, w, h) => {
    c.fillStyle = '#2a2d31'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f949a'; c.font = 'bold 12px Arial'; c.textAlign = 'center';
    const k = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    for (let i = 0; i < 12; i++) { const x = 11 + (i % 3) * 21, y = 16 + Math.floor(i / 3) * 22; c.fillStyle = '#4a4e54'; c.beginPath(); c.ellipse(x, y, 9, 7, 0, 0, 7); c.fill(); c.fillStyle = '#c8ccd0'; c.fillText(k[i], x, y + 4); }
  });
  const gombok = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.048), new THREE.MeshStandardMaterial({ map: gombTex, roughness: 0.6 })); gombok.position.set(0, -0.026, 0.0097); g.add(gombok);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.014, 8), test.material); ant.position.set(0.015, 0.06, 0); g.add(ant);
  return g;
}
/** Fejsze (fusi tűzifához): kopott nyél, rozsdás fej, fényes él. */
function fejsze() {
  const E = new Epito();
  const nyel = kopott({ szin: 0x9c7446, rough: 0.8, szitt: 0.6, sar: 0.4, sarY: 0.25, skala: 12 });
  E.gorbe([[0, -0.12, 0], [0.004, 0.1, 0.004], [0, 0.32, 0.012], [-0.006, 0.46, 0.01]], 0.016, nyel, 16, 8);
  const fej = kopott({ szin: 0x77736c, rough: 0.55, metal: 0.45, rozsda: 0.7, rozsdaY: 0.2, szitt: 0.2, skala: 25 });
  const s = new THREE.Shape(); s.moveTo(-0.025, -0.022); s.lineTo(0.03, -0.022); s.lineTo(0.12, -0.05); s.quadraticCurveTo(0.135, 0, 0.12, 0.05); s.lineTo(0.03, 0.022); s.lineTo(-0.025, 0.022); s.closePath();
  const fg = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }); fg.translate(0, 0, -0.01);
  E.add(fg, fej, [0, 0.44, 0], [0, -Math.PI / 2, 0]);
  E.add(new THREE.BoxGeometry(0.006, 0.1, 0.022), kopott({ szin: 0xb8bcc0, rough: 0.25, metal: 0.95 }), [0, 0.44, 0.128]);
  return E.kesz('fejsze');
}
/** Franciakulcs. */
function kulcs() {
  const E = new Epito(), m = kopott({ szin: 0x8d9094, rough: 0.35, metal: 0.85, rozsda: 0.25, rozsdaY: 0.05, szitt: 0.1, skala: 30 });
  E.add(lekerekitett(0.022, 0.2, 0.01, 0.004), m, [0, 0.03, 0]);
  E.add(lekerekitett(0.05, 0.04, 0.014, 0.006), m, [0.008, 0.145, 0]);
  E.add(lekerekitett(0.016, 0.036, 0.012, 0.004), m, [0.03, 0.18, 0]);
  E.add(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 12), kopott({ szin: 0x6c6e70, rough: 0.5, metal: 0.8 }), [-0.005, 0.12, 0], [0, 0, Math.PI / 2]);
  return E.kesz('kulcs');
}

/** A tárgyak. kez.poz: a jobb csukló helye a kamera terében; kez.rot: a kéz Euler-forgatása (YXZ);
 *  t.poz/t.rot: a tárgy helye a kéz terében. */
export const TARGYAK = {
  pohar: { nev: 'Kupica pálinka', poz: 'pohar', epit: kupica, kez: { poz: [0.2, -0.2, -0.36], rot: [0.25, 0.25, -1.45] }, t: { poz: [-0.003, -0.034, -0.078], rot: [0, 0, 1.45] }, hasznal: 'iszik' },
  uveg: { nev: 'Pálinkásüveg', poz: 'uveg', epit: uveg, kez: { poz: [0.21, -0.25, -0.36], rot: [0.2, 0.25, -1.45] }, t: { poz: [-0.004, -0.046, -0.074], rot: [0, 0, 1.45] }, hasznal: 'iszik' },
  // telefon: a háta a tenyérben, a kijelző a kamera felé; az ujjak a bal élen fordulnak rá, a hüvelykujj a jobb élen
  // (2026-11-27, tulajdonos: „a telefont szarul fogja” — addig az ujjak a kijelzőre hajlottak). t.tengely: a tárgy x/y/z
  // tengelye a kéz terében (a telefon hossza a kéz −x-e, azaz a hüvelykujj felé; a kijelző a tenyér felé, −y)
  telefon: { nev: 'Telefon', poz: 'telefon', epit: telefon, kez: { poz: [0.115, -0.165, -0.3], bazis: { ujj: [-1, 0.28, -0.12], hat: [0.08, 0.18, -1] } }, t: { poz: [-0.006, -0.026, -0.058], tengely: [[0, 0, 1], [-1, 0, 0], [0, -1, 0]] }, hasznal: 'nez' },
  // cigaretta a mutató- és a középső ujj között (a Rágyújt emote első személyben): a filter a tenyér felől
  cigi: { nev: 'Cigaretta', poz: 'cigi', epit: () => { const c = cigi(0.3); c.userData.fp = true; return c; }, kez: { poz: [0.19, -0.2, -0.36], bazis: { ujj: [-0.35, 0.75, -0.55], hat: [0.85, 0.15, 0.35] } }, t: { poz: [-0.018, -0.022, -0.1], rot: [0, 0, 0] }, hasznal: 'sziv' },
  fejsze: { nev: 'Fejsze', poz: 'nyel', epit: fejsze, kez: { poz: [0.24, -0.26, -0.42], rot: [0.3, 0.3, -0.6] }, t: { poz: [0, -0.034, -0.062], rot: [0, 0, 1.5] }, hasznal: 'suhint' },
  kulcs: { nev: 'Franciakulcs', poz: 'nyel', epit: kulcs, kez: { poz: [0.21, -0.24, -0.38], rot: [0.75, 0.25, -0.9] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 1.5] }, hasznal: 'suhint' },
};
export function regisztral(id, leiras) { TARGYAK[id] = leiras; }
