// Kisüsti — a játékos látható keze első személyben (B menet, 2026-11-16), One More Lawn-mérce szerint:
// csupasz alkar karórával, feltűrt flanelingujj, ujjpercenként hajló ujjak, két csontos IK a vállból.
// Módok: gyalog (a jobb kézben a kézben tartott tárgy; üres kéz = nem látszik), jármű (két kéz a kormányon /
// a kormányrúd markolatán, a kormánnyal együtt fordul), rejtett (harmadik személy, menü).
//
// API (a BEKOTES.md írja le a bekötést):
//   const kezek = new Kezek(camera, scene, { bor: 0xc99a74 });
//   kezek.kezbe('pohar' | 'uveg' | 'telefon' | 'fejsze' | 'kulcs' | null)  → true, ha ismert tárgy
//   kezek.hasznal()            a kézben lévő tárgy használat-animációja (iszik, suhint, néz)
//   kezek.kormanyra(rig)       a jármű-modell fogás-horgonyaira (rig.fogas.L/R); kezek.kormanyrol()
//   kezek.lathato(be)          harmadik személyben / menüben rejtés
//   kezek.borszin(hex)         a karakteralkotó bőrszíne
//   kezek.update(dt, { bob, seb, gaz })   minden képkockán, a kamera beállítása UTÁN
//   kezek.kulso = (kezek, dt) => ({ R?: {W, q, poz, vall}, L?: {…} }) | null
//                              külső mozdulat (js/eroszak/: ütés ököllel, lendítés a kézben lévő tárggyal); üres kéznél is látszik
import * as THREE from 'three';
import { kopott, vaszon, lekerekitett } from '../../models/jarmuvek/alap.js';
import { TARGYAK } from './targyak.js';

const V = () => new THREE.Vector3();
/** Kéz-orientáció bázisból: ujj = az ujjak iránya (−z), hat = a kézhát (≈ +y), kamera-térben. */
function bazisQ(b) {
  const z = new THREE.Vector3(...b.ujj).normalize().negate(), y0 = new THREE.Vector3(...b.hat).normalize();
  const x = new THREE.Vector3().crossVectors(y0, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
const ALKAR_H = 0.265, FELKAR_H = 0.3;
// a száj előtti pont és a kéz tartása slukknál (a kamera terében): ujjak fel, tenyér az arc felé, a filter a szájnál
const SZAJ = new THREE.Vector3(0.07, -0.27, -0.23);
const SZAJ_Q = bazisQ({ ujj: [-0.25, 1, 0.15], hat: [0.3, 0.05, -1] });
// fogáspózok: ujjanként három ízület hajlítása (radián, mutató→kisujj), hüvelykujj: tő-irány és két hajlítás
const POZOK = {
  laza: { u: [[0.25, 0.35, 0.25], [0.3, 0.4, 0.25], [0.35, 0.45, 0.3], [0.4, 0.5, 0.3]], h: { y: 0.45, z: 0.5, x: -0.25, c: [0.1, 0.2] }, terp: 0.04 },
  fog: { u: [[1.15, 1.35, 0.8], [1.2, 1.35, 0.85], [1.25, 1.35, 0.85], [1.3, 1.3, 0.8]], h: { y: 0.25, z: 0.8, x: -0.6, c: [0.5, 0.6] }, terp: 0.0 },
  nyel: { u: [[1.25, 1.45, 0.9], [1.3, 1.45, 0.9], [1.35, 1.4, 0.9], [1.4, 1.35, 0.85]], h: { y: 0.25, z: 0.85, x: -0.65, c: [0.55, 0.65] }, terp: 0.0 },
  pohar: { u: [[0.8, 0.95, 0.55], [0.9, 1.0, 0.6], [1.0, 1.05, 0.6], [1.15, 1.05, 0.55]], h: { y: 0.35, z: 0.9, x: -0.5, c: [0.3, 0.4] }, terp: 0.01 },
  uveg: { u: [[0.5, 0.6, 0.4], [0.55, 0.65, 0.45], [0.6, 0.7, 0.5], [0.7, 0.75, 0.5]], h: { y: 0.4, z: 0.9, x: -0.45, c: [0.2, 0.3] }, terp: 0.02 },
  telefon: { u: [[0.75, 1.1, 0.5], [0.8, 1.15, 0.55], [0.85, 1.15, 0.55], [0.95, 1.1, 0.5]], h: { y: 0.15, z: 0.25, x: 0.05, c: [0.05, 0.15] }, terp: 0.0 },
  // cigi: mutató- és középső ujj lazán nyújtva (köztük a szál), a gyűrűs és a kisujj behajlítva
  cigi: { u: [[0.18, 0.2, 0.12], [0.22, 0.22, 0.12], [1.1, 1.3, 0.8], [1.2, 1.3, 0.8]], h: { y: 0.35, z: 0.55, x: -0.3, c: [0.2, 0.3] }, terp: 0.0 },
  // fegyver (js/fegyver/, 2026-11-28): a mutatóujj a ravaszon (félig hajlítva), a többi a markolat köré zárva
  fegyver: { u: [[0.45, 0.75, 0.45], [1.3, 1.4, 0.9], [1.35, 1.4, 0.9], [1.4, 1.35, 0.85]], h: { y: 0.3, z: 0.85, x: -0.6, c: [0.45, 0.5] }, terp: 0.0 },
  // ököl (js/eroszak/, 2026-12-11): minden ujj teljesen behajlítva, a hüvelykujj keresztben a középső perceken
  okol: { u: [[2.0, 1.9, 1.4], [2.0, 1.9, 1.4], [2.0, 1.9, 1.4], [2.0, 1.9, 1.4]], h: { y: 0.1, z: 1.2, x: -1.1, c: [0.9, 0.7] }, terp: 0.0 },
  elsut: { u: [[0.75, 1.05, 0.65], [1.3, 1.4, 0.9], [1.35, 1.4, 0.9], [1.4, 1.35, 0.85]], h: { y: 0.3, z: 0.85, x: -0.6, c: [0.45, 0.5] }, terp: 0.0 },
  // bal kéz az előagy alatt: tenyér fel, az ujjak átnyúlnak a túloldalra, a hüvelykujj az innenső oldalon előre
  alatamaszt: { u: [[0.75, 0.85, 0.5], [0.8, 0.9, 0.55], [0.85, 0.95, 0.55], [0.9, 0.95, 0.5]], h: { y: 0.15, z: 0.2, x: 0.1, c: [0.15, 0.2] }, terp: 0.01 },
  // bal kéz patront fog (újratöltés): marok, a hüvelykujj rászorít
  patron: { u: [[1.0, 1.1, 0.7], [1.05, 1.15, 0.7], [1.15, 1.2, 0.75], [1.25, 1.2, 0.7]], h: { y: 0.35, z: 0.7, x: -0.4, c: [0.4, 0.5] }, terp: 0.0 },
};
const BAL_VALL = new THREE.Vector3(-0.19, -0.26, 0.12), JOBB_VALL = new THREE.Vector3(0.19, -0.26, 0.12);
const TENYER = new THREE.Vector3(0, -0.016, -0.052);   // a tenyér közepe a csukló terében (a bal kéz horgonyához)
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3();
// ujjak (jobb kéz, x: −a hüvelykujj felőli oldal): tő x, tő z, hosszak, sugár
const UJJAK = [
  [-0.027, -0.086, [0.041, 0.026, 0.021], 0.0094],
  [-0.009, -0.09, [0.045, 0.029, 0.022], 0.0097],
  [0.009, -0.087, [0.042, 0.027, 0.021], 0.0092],
  [0.026, -0.079, [0.033, 0.021, 0.018], 0.0082],
];

const flanelTex = vaszon(128, 128, (c, w, h) => {
  c.fillStyle = '#5b1d1a'; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.55; c.fillStyle = '#1d1716'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h); for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 12);
  c.globalAlpha = 0.35; c.fillStyle = '#c9a46a'; for (let x = 20; x < w; x += 32) c.fillRect(x, 0, 2, h); for (let y = 20; y < h; y += 32) c.fillRect(0, y, w, 2);
  c.globalAlpha = 1;
}, { ismet: [2, 2] });
const FLANEL = new THREE.MeshStandardMaterial({ map: flanelTex, roughness: 0.95 });
const oraTex = vaszon(64, 64, (c, w) => {
  c.fillStyle = '#e8e2d0'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.strokeStyle = '#2b2620'; c.lineWidth = 2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); c.lineTo(32 + Math.cos(a) * 29, 32 + Math.sin(a) * 29); c.stroke(); }
  c.lineWidth = 3; c.beginPath(); c.moveTo(32, 32); c.lineTo(32 + 14, 32 - 8); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(32, 32); c.lineTo(32 - 4, 32 - 22); c.stroke();
});

const KOROM_GEO = new THREE.BoxGeometry(1, 1, 1);
/** Bőr: a kopott-zaj (szitt) fölé olcsó, hamis bőr alatti szórás — a súroló szögben (perem, ujjak oldala) a fény
 *  pirosas-meleg, a háttal álló oldalon a bőr nem fekete (wrap). Egy pow és egy mix pixelenként, új textúra nélkül. */
function borAnyag(hex) {
  const m = kopott({ szin: hex, rough: 0.52, szitt: 0.3, skala: 22 });
  const elozo = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    elozo?.(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{
        float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.2);
        outgoingLight += diffuseColor.rgb * vec3(0.55, 0.16, 0.10) * fr * 0.55;
        outgoingLight = max(outgoingLight, diffuseColor.rgb * vec3(0.16, 0.10, 0.09));
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'kez-bor';
  return m;
}

/** Ujj-szegmens: kapszula a −z irányban, a tövénél az ízülettel. */
const szegGeo = new Map();
function szegmens(r, L) {
  const k = r.toFixed(4) + ':' + L.toFixed(4);
  if (!szegGeo.has(k)) { const g = new THREE.CapsuleGeometry(r, Math.max(0.001, L - r), 4, 10); g.rotateX(-Math.PI / 2); g.translate(0, 0, -L / 2); g.scale(1, 0.82, 1); szegGeo.set(k, g); }
  return szegGeo.get(k);
}

/** Egy kéz (s = +1 jobb, −1 bal). A csukló az origó, −z az ujjak iránya, +y a kézhát. */
function epitKez(s, BOR, KOROM) {
  const csuklo = new THREE.Group();
  const add = (geo, m, pos, rot = [0, 0, 0], sc = [1, 1, 1], parent = csuklo) => { const me = new THREE.Mesh(geo, m); me.position.set(...pos); me.rotation.set(...rot); me.scale.set(...sc); me.receiveShadow = true; parent.add(me); return me; };
  // tenyér: lekerekített test, hüvelykpárna, ujjtövek
  add(lekerekitett(0.08, 0.028, 0.088, 0.013), BOR, [s * 0.002, 0, -0.047]);
  add(new THREE.SphereGeometry(1, 14, 10), BOR, [-s * 0.024, -0.007, -0.034], [0, 0, 0], [0.02, 0.015, 0.032]);
  add(new THREE.SphereGeometry(1, 12, 8), BOR, [0, -0.002, -0.006], [0, 0, 0], [0.034, 0.016, 0.022]);
  for (const [x, z] of UJJAK) add(new THREE.SphereGeometry(0.0105, 10, 8), BOR, [s * x, 0.004, z + 0.004]);
  const ujjak = [];
  for (let i = 0; i < 4; i++) {
    const [x, z, Ls, r] = UJJAK[i];
    let szulo = csuklo, pos = [s * x, 0.001, z];
    const iz = [];
    for (let k = 0; k < 3; k++) {
      const j = new THREE.Group(); j.position.set(...pos); szulo.add(j); iz.push(j);
      const rr = r * (1 - k * 0.11);
      add(szegmens(rr, Ls[k]), BOR, [0, 0, 0], [0, 0, 0], [1, 1, 1], j);
      if (k === 2) add(KOROM_GEO, KOROM, [0, rr * 0.7, -Ls[k] * 0.5], [0.05, 0, 0], [rr * 1.25, 0.0011, Ls[k] * 0.48], j);
      szulo = j; pos = [0, 0, -Ls[k]];
    }
    ujjak.push(iz);
  }
  // hüvelykujj: a tenyér szélén előre-befelé, saját gördítéssel (a párnája a többi ujj felé néz)
  const htő = new THREE.Group(); htő.position.set(-s * 0.03, -0.008, -0.024); htő.rotation.order = 'YXZ'; csuklo.add(htő);
  const huvelyk = [htő];
  let sz = htő, hp = [0, 0, 0];
  for (const [k, L] of [0.036, 0.031, 0.025].entries()) {
    const j = k === 0 ? htő : new THREE.Group(); if (k) { j.position.set(...hp); sz.add(j); huvelyk.push(j); }
    add(szegmens(0.0118 - k * 0.0008, L), BOR, [0, 0, 0], [0, 0, 0], [1, 1, 1], j);
    if (k === 2) add(KOROM_GEO, KOROM, [0, 0.0086, -L * 0.52], [0.05, 0, 0], [0.0135, 0.0011, 0.0125], j);
    sz = j; hp = [0, 0, -L];
  }
  return { csuklo, ujjak, huvelyk, s };
}

/** Alkar: ovális keresztmetszetű, izomra formált esztergált test egységnyi hosszon (+y a könyök felé). */
function alkarGeo() {
  const pr = [[0.0, -0.012], [0.02, -0.01], [0.0262, 0.0], [0.0275, 0.1], [0.031, 0.3], [0.037, 0.55], [0.0405, 0.78], [0.039, 0.95], [0.03, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pr, 20);
  g.scale(1.22, 1, 0.92);
  return g;
}

export class Kezek {
  constructor(camera, scene, o = {}) {
    this.camera = camera;
    this.g = new THREE.Group(); this.g.name = 'kezek'; scene.add(this.g);
    this.BOR = borAnyag(o.bor ?? 0xc99a74);
    this.KOROM = new THREE.MeshStandardMaterial({ color: 0xe9cfc0, roughness: 0.3 });
    this.borszin(o.bor ?? 0xc99a74);
    const aG = alkarGeo();
    this.kar = {};
    for (const [n, s] of [['R', 1], ['L', -1]]) {
      const k = epitKez(s, this.BOR, this.KOROM);
      const alkar = new THREE.Group(); const am = new THREE.Mesh(aG, this.BOR); am.receiveShadow = true; alkar.add(am);
      // feltűrt flanelingujj a könyöknél, felkar flanelben
      const mandzsetta = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.047, 0.07, 18), FLANEL); mandzsetta.position.y = 0.255; mandzsetta.scale.set(1.15, 1, 1); alkar.add(mandzsetta);
      const felkar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 1, 16), FLANEL); felkar.geometry.translate(0, 0.5, 0);
      if (s < 0) {
        // karóra a bal csuklón: bőrszíj, acél tok, számlap
        const szij = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.005, 6, 24), new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.7 }));
        szij.rotation.x = Math.PI / 2; szij.scale.set(1.2, 0.95, 2.1); szij.position.y = 0.045; alkar.add(szij);
        const tok = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.008, 22), new THREE.MeshStandardMaterial({ color: 0xb8b6b0, metalness: 0.9, roughness: 0.25 }));
        tok.rotation.x = Math.PI / 2; tok.position.set(0, 0.045, 0.031); alkar.add(tok);
        const lap = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 22), new THREE.MeshStandardMaterial({ map: oraTex, roughness: 0.3 })); lap.position.set(0, 0.045, 0.0352); alkar.add(lap);
      }
      this.g.add(k.csuklo, alkar, felkar);
      this.kar[n] = { ...k, alkar, felkar, poz: s > 0 ? 'laza' : 'laza', aktC: POZOK.laza.u.map(a => [...a]), aktH: { ...POZOK.laza.h, c: [...POZOK.laza.h.c] }, vall: new THREE.Vector3(s * 0.19, -0.26, 0.12), lathato: false };
    }
    this.targyId = null; this.targyObj = null; this.cache = {};
    this.mod = 'gyalog'; this.rig = null; this.lathatoBe = true;
    this.anim = null; this.lagYaw = 0; this.lagPitch = 0; this._q = new THREE.Quaternion(); this._prevQ = null;
    this.ido = 0;
    this.kezbe(null);
  }
  borszin(hex) {
    // a bőr kicsit telítetlenebb és sötétebb, mint az alkotó színe (a rózsás perem adja vissza az életet); a köröm a bőrből
    const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * 0.82, hsl.l * 0.93);
    this.BOR.color.copy(c); this.BOR.emissive.copy(c).multiplyScalar(0.02);
    this.KOROM.color.copy(c).lerp(new THREE.Color(0xf4dcd2), 0.55);
  }
  lathato(be) { this.lathatoBe = be; this.g.visible = be; }
  /** Tárgy a jobb kézbe (a C menet körmenüje hívja). id: TARGYAK kulcsa, null/'ures' = üres kéz. */
  kezbe(id) {
    if (this.targyObj) { this.targyObj.removeFromParent(); this.targyObj = null; }
    if (!id || id === 'ures' || !TARGYAK[id]) { this.targyId = null; return !id || id === 'ures'; }
    const T = TARGYAK[id];
    const o = this.cache[id] ||= T.epit();
    o.position.set(...T.t.poz);
    if (T.t.tengely) o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...T.t.tengely.map(a => new THREE.Vector3(...a))));
    else o.rotation.set(...T.t.rot, 'YXZ');
    this.kar.R.csuklo.add(o);
    o.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
    this.targyId = id; this.targyObj = o; this.anim = null;
    this._elo = 0;   // előhúzás-animáció (a kéz alulról jön fel)
    return true;
  }
  hasznal() { const T = TARGYAK[this.targyId]; if (!T?.hasznal || this.mod !== 'gyalog' || this.anim) return false; this.anim = { tip: T.hasznal, t: 0, dur: T.hasznal === 'iszik' ? 1.6 : T.hasznal === 'suhint' ? 0.55 : T.hasznal === 'sziv' ? 3.2 : 1.4 }; return true; }
  kormanyra(rig) { this.rig = rig; this.mod = 'jarmu'; }
  kormanyrol() { this.rig = null; this.mod = 'gyalog'; }

  /** A pózhoz simítás (ujjak). */
  _poz(kar, nev, dt) {
    const P = POZOK[nev] || POZOK.laza, a = Math.min(1, dt * 14);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { kar.aktC[i][k] += (P.u[i][k] - kar.aktC[i][k]) * a; kar.ujjak[i][k].rotation.x = -kar.aktC[i][k]; }
    for (let i = 0; i < 4; i++) kar.ujjak[i][0].rotation.y = kar.s * (i - 1.5) * -P.terp;
    const H = kar.aktH; for (const k of ['x', 'y', 'z']) H[k] += (P.h[k] - H[k]) * a; H.c[0] += (P.h.c[0] - H.c[0]) * a; H.c[1] += (P.h.c[1] - H.c[1]) * a;
    kar.huvelyk[0].rotation.set(H.x, kar.s * H.y, kar.s * H.z);
    kar.huvelyk[1].rotation.x = -H.c[0]; kar.huvelyk[2].rotation.x = -H.c[1];
  }
  /** Két csontos IK: a csukló a célon, a könyök a pólus felé (kamera terében). */
  _ik(kar, W, kezQ) {
    const S = kar.vall, d0 = W.clone().sub(S), d = THREE.MathUtils.clamp(d0.length(), 0.08, ALKAR_H + FELKAR_H - 0.002);
    const dir = d0.normalize(), a = (FELKAR_H ** 2 - ALKAR_H ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, FELKAR_H ** 2 - a * a));
    const P = new THREE.Vector3(kar.s * 0.7, -1, 0.25); const bend = P.sub(dir.clone().multiplyScalar(P.dot(dir))).normalize();
    const E = S.clone().addScaledVector(dir, a).addScaledVector(bend, h);
    const Wc = S.clone().addScaledVector(dir, d);   // ha nem éri el, a csukló a karhossz végén
    // alkar: y a könyök felé, z a kézhát felé
    const y = E.clone().sub(Wc); const L = y.length(); y.normalize();
    const hat = new THREE.Vector3(0, 1, 0).applyQuaternion(kezQ);
    const z = hat.sub(y.clone().multiplyScalar(hat.dot(y))).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    kar.alkar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); kar.alkar.position.copy(Wc); kar.alkar.scale.set(1, L / ALKAR_H * 1, 1);
    kar.alkar.children[0].scale.set(1, ALKAR_H, 1);
    for (const c of kar.alkar.children.slice(1)) { /* óra, mandzsetta: méretarányos helyen */ }
    const yf = S.clone().sub(E); const Lf = yf.length(); yf.normalize();
    kar.felkar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), yf); kar.felkar.position.copy(E); kar.felkar.scale.set(1, Lf, 1);
    kar.csuklo.position.copy(Wc); kar.csuklo.quaternion.copy(kezQ);
  }
  _mutat(kar, be) { kar.lathato = be; kar.csuklo.visible = kar.alkar.visible = kar.felkar.visible = be; }

  update(dt, inf = {}) {
    this.ido += dt;
    const cam = this.camera;
    cam.updateMatrixWorld();
    this.g.position.copy(cam.getWorldPosition(V())); this.g.quaternion.copy(cam.getWorldQuaternion(this._q));
    this.g.updateMatrixWorld();
    if (!this.lathatoBe) return;
    // a nézés-elfordulás késleltetése (a kéz „lóg” a mozdulat után)
    if (this._prevQ) {
      const dq = this._prevQ.clone().invert().multiply(this.g.quaternion), e = new THREE.Euler().setFromQuaternion(dq, 'YXZ');
      this.lagYaw = THREE.MathUtils.clamp(this.lagYaw + e.y * 0.6, -0.12, 0.12); this.lagPitch = THREE.MathUtils.clamp(this.lagPitch + e.x * 0.6, -0.1, 0.1);
    }
    this._prevQ = this.g.quaternion.clone();
    const ka = Math.min(1, dt * 7); this.lagYaw -= this.lagYaw * ka; this.lagPitch -= this.lagPitch * ka;
    const R = this.kar.R, L = this.kar.L;
    if (this.mod === 'jarmu' && this.rig) {
      const inv = this.g.matrixWorld.clone().invert(), m = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), sc = V();
      for (const n of ['L', 'R']) {
        const kar = this.kar[n], h = this.rig.fogas[n];
        if (!h) { this._mutat(kar, false); continue; }
        h.updateWorldMatrix(true, false);
        m.multiplyMatrices(inv, h.matrixWorld).decompose(p, q, sc);
        if (n === 'R' && this.rig.kormanyTipus === 'rud') q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(inf.gaz || 0) * 0.25));
        const W = p.clone().add(new THREE.Vector3(0, (h.userData.fogo ?? 0.016) + 0.016, 0.074).applyQuaternion(q));
        this._mutat(kar, true); this._poz(kar, 'fog', dt); this._ik(kar, W, q);
      }
      return;
    }
    // gyalog: a tárgy a jobb kézben, a bal kéz rejtve
    this._mutat(L, false);
    const T = TARGYAK[this.targyId];
    const K = this.kulso?.(this, dt) || null;   // külső mozdulat (ütés, lendítés): js/eroszak/
    if (!T && K) {
      // üres kéz: csak a külső mozdulat (két ököl)
      for (const n of ['R', 'L']) {
        const k = K[n], kar = this.kar[n];
        if (!k) { this._mutat(kar, false); continue; }
        kar.vall.copy(k.vall || (n === 'R' ? JOBB_VALL : BAL_VALL));
        this._mutat(kar, true); this._poz(kar, k.poz || 'okol', dt); this._ik(kar, k.W, k.q);
      }
      return;
    }
    if (!T) { this._mutat(R, false); return; }
    this._elo = Math.min(1, (this._elo ?? 1) + dt * 3.5);
    const elo = 1 - (1 - this._elo) ** 3;
    const bob = inf.bob ?? 0, ss = Math.min(1, (inf.seb ?? 0) / 5);
    const W = new THREE.Vector3(...T.kez.poz);
    W.x += Math.cos(bob) * 0.008 * ss - this.lagYaw * 0.35; W.y += Math.abs(Math.sin(bob)) * 0.01 * ss - 0.004 * ss + this.lagPitch * 0.25 - (1 - elo) * 0.28 + Math.sin(this.ido * 1.3) * 0.0025;
    const e = T.kez.bazis ? new THREE.Euler().setFromQuaternion(bazisQ(T.kez.bazis), 'YXZ') : new THREE.Euler(T.kez.rot[0], T.kez.rot[1], T.kez.rot[2], 'YXZ');
    // használat-animáció
    let szivW = 0;
    if (this.anim) {
      const A = this.anim; A.t += dt; const u = Math.min(1, A.t / A.dur), b = Math.sin(u * Math.PI);
      if (A.tip === 'iszik') { const hu = Math.min(1, Math.sin(Math.min(1, u * 1.25) * Math.PI) * 1.4); W.lerp(new THREE.Vector3(0.03, -0.06, -0.13), Math.min(1, hu)); e.z += 0.9 * Math.max(0, Math.sin(Math.max(0, u - 0.25) / 0.6 * Math.PI)) * (u < 0.85 ? 1 : 0); e.x -= 0.35 * hu; }
      else if (A.tip === 'suhint') { W.add(new THREE.Vector3(-0.12 * b, 0.12 * Math.sin(u * Math.PI * 2 - 0.6) * (1 - u), -0.08 * b)); e.x -= 1.2 * Math.sin(u * Math.PI * 1.0) * (u < 0.35 ? -u / 0.35 * 0.7 : 1); }
      else if (A.tip === 'nez') { W.lerp(new THREE.Vector3(0.02, -0.1, -0.24), b); e.x += 0.25 * b; e.y -= 0.3 * b; }
      // slukk (az emote _slukk idővonalán): 0,2–1,0 mp a szájhoz, 1,0–2,1 ott (izzik), 2,1–2,8 vissza; a tenyér az arc felé
      else if (A.tip === 'sziv') { const s = A.t; szivW = THREE.MathUtils.smoothstep(s, 0.2, 1.0) * (1 - THREE.MathUtils.smoothstep(s, 2.1, 2.8)); W.lerp(SZAJ, szivW); }
      if (u >= 1) this.anim = null;
    }
    const q = new THREE.Quaternion().setFromEuler(e);
    if (szivW > 0) q.slerp(SZAJ_Q, szivW);
    // a tárgy maga is vezetheti a kezet (fegyver: a cső a célkereszt felé, célzás, rúgás, újratöltés — js/fegyver/)
    const M = T.mozgat?.(this, dt, elo);
    if (M) { W.copy(M.W); q.copy(M.q); }
    if (K?.R) { W.copy(K.R.W); q.copy(K.R.q); }   // a tárggyal ütés (js/eroszak/) felülírja a tartást
    R.vall.copy(M?.vall || JOBB_VALL);   // a fegyver célzáskor a vállat is előrébb hozza (a csukló elérje a markolatot)
    this._mutat(R, true); this._poz(R, M?.fogas || T.poz, dt);
    this._ik(R, W, q);
    if (T.bal) this._balKez(T, dt);
    else L.vall.copy(BAL_VALL);
  }
  /** Kétkezes tárgy: a bal kéz a tárgy (vagy egy alcsoportja, pl. a billenő cső) horgonyán. T.bal: {poz, bazis,
   *  csoport, fogas, vall}; T.balCel(kezek, W, q) felülírhatja (újratöltés: a bal kéz a patronért nyúl). */
  _balKez(T, dt) {
    const R = this.kar.R, L = this.kar.L, o = this.targyObj, B = T.bal; if (!o) return;
    R.csuklo.updateMatrix(); o.updateMatrix();
    _m1.multiplyMatrices(R.csuklo.matrix, o.matrix);
    const cs = B.csoport ? o.getObjectByName(B.csoport) : null;
    if (cs) { cs.updateMatrix(); _m1.multiply(cs.matrix); }
    _m1.decompose(_bp, _bq, _bs);
    const bq = B._q ||= bazisQ(B.bazis);
    const q = _bq.clone().multiply(bq);
    const W = new THREE.Vector3(...B.poz).applyMatrix4(_m1).sub(TENYER.clone().applyQuaternion(q));
    let fog = B.fogas || 'alatamaszt';
    const F = T.balCel?.(this, W, q);
    if (F) { W.copy(F.W); q.copy(F.q); if (F.fogas) fog = F.fogas; }
    L.vall.set(...(B.vall || BAL_VALL.toArray()));
    this._mutat(L, true); this._poz(L, fog, dt); this._ik(L, W, q);
  }
}
export { POZOK };   // a hangoláshoz (js/eroszak/ ököl-próba)
