// Kisüsti — pincesor a Szőlőhegyen (2026-12-10, a tulajdonos: „pincesor”). Két rész:
//  · pinceHomlokzat(): a horhos partfalába vájt, útra nyíló pincebejárat — meszelt oromzatos homlokzat, téglaszegélyes
//    boltíves ajtónyílás, deszkaajtó vasalással, cserépfedés az oromélen. A szolohegy.js
//    ott építi, ahol a présház előtt a meredek perem miatt gádor nem fér el (a horhos fala 1 m-en 1,3–1,5 m-t emelkedik).
//  · KalmanPince: az egyik bejárat nyitva áll — Kálmán, a pincegazda pincéje. E: lemész. A belső tér a bejárat alatt,
//    40 m mélyen épül (zárt boltozat; a domborzat és a présház nem lóg bele), lustán, az első közelítéskor. Bent a V.talaj és
//    a V.utk.resolve a pince padlójára és falaira szűkül; kifelé a lépcső tetején E. A pálinka-ciklusba: a pince előtt
//    Kálmán kóstol (a vevő-kóstoló helye, szereplok.js), bent a hordós érlelés táblája és Vince, a pincesor öregje.
//
//   import { pinceHomlokzat } from './pince.js';             // a szolohegy.js-ben
//   M.pince = new KalmanPince(J, M); M.pince.update(dt);      // a Mokas-ban (a saját E-promptja ott fut)
import * as THREE from 'three';
import { Epito } from './geo.js';
import { tanyaAnyagok } from './tanyahaz.js';
import { pbr, koszos } from '../grafika/anyagok.js';
import { talaj } from './terep.js';
import { prop } from './betolto.js';
import { belso } from './belter/anyag.js';
import { szereplo, betoltve } from '../szereplok/szereplo.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { kupica } from '../szereplok/kiegeszitok.js';

let AN = null;
function A() {
  if (AN) return AN;
  const M = tanyaAnyagok();
  AN = { ...M, vakolat: koszos(pbr('PaintedPlaster015', { meret: 2.2, szin: 0xf4efe2, nev: 'pince-vakolat' }), { alapY: -1e4, szin: 0x6a5a40, ero: 0.9 }) };
  return AN;
}

/** Oromzatos homlokzat körvonala (helyi x, y), boltíves nyílással. */
function homlokzatGeo(w, h, oromH, nyW, nyH, t) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -0.6); s.lineTo(w / 2, -0.6); s.lineTo(w / 2, h); s.lineTo(0, h + oromH); s.lineTo(-w / 2, h); s.closePath();
  if (nyW) {
    const r = nyW / 2, ho = new THREE.Path();
    ho.moveTo(-r, 0); ho.lineTo(r, 0); ho.lineTo(r, nyH - r); ho.absarc(0, nyH - r, r, 0, Math.PI, false); ho.lineTo(-r, 0);
    s.holes.push(ho);
  }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 });
}
/** Boltív alakú lap (ajtó, téglaszegély): a nyílás alakja, opcionálisan belső lyukkal (szegély). */
function ivGeo(w, h, t, belsoW = 0, belsoH = 0) {
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
  if (belsoW) {
    const q = belsoW / 2, ho = new THREE.Path();
    ho.moveTo(-q, 0); ho.lineTo(q, 0); ho.lineTo(q, belsoH - q); ho.absarc(0, belsoH - q, q, 0, Math.PI, false); ho.lineTo(-q, 0);
    s.holes.push(ho);
  }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 });
}
function vaszon(w, h, S, rajz) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S);
  rajz(cv.getContext('2d'), cv.width, cv.height);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const PH = { w: 3.2, h: 2.25, orom: 0.85, nyW: 1.25, nyH: 2.0, t: 0.42 };
/**
 * Pincebejárat a partfalban. (x, z): a homlokzat elejének közepe; ry: a helyi +z az út felé néz.
 * o.nyitott: az ajtó kitárva, mögötte a lefelé vivő lépcső sötétje; o.tabla: felirat az ajtó fölé.
 * → { x, z, ry, Y, ajto: [x, z] } (ajto: a küszöb előtti pont)
 */
export function pinceHomlokzat(ctx, x, z, ry, o = {}) {
  const M = A(), E = new Epito(), c = Math.cos(ry), s = Math.sin(ry);
  const W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const tl = (lx, lz) => talaj(...W(lx, lz));
  const Y = Math.min(tl(-1.3, 0.35), tl(0, 0.35), tl(1.3, 0.35)) - 0.03;
  const g = new THREE.Group(); g.name = 'pince-bejarat'; g.position.set(x, Y, z); g.rotation.y = ry;
  // homlokzat (meszelt), lábazat (kő), téglaszegélyes boltív
  E.add(homlokzatGeo(PH.w, PH.h, PH.orom, PH.nyW, PH.nyH, PH.t), M.vakolat, 0, 0, -PH.t);
  E.doboz(M.ko, 0, -0.2, 0.03, PH.w + 0.12, 0.62, PH.t + 0.16);
  E.add(ivGeo(PH.nyW + 0.36, PH.nyH + 0.18, 0.07, PH.nyW, PH.nyH), M.tegla, 0, 0, 0.0);
  // oromél: cserépfedés két lejtős sávban, a csúcson gombdísz
  const L = Math.hypot(PH.w / 2, PH.orom) + 0.16, a = Math.atan2(PH.orom, PH.w / 2);
  for (const sx of [-1, 1]) E.doboz(M.cserep, sx * PH.w / 4, PH.h + PH.orom / 2 + 0.05, -PH.t / 2 + 0.04, L, 0.07, PH.t + 0.22, 0, 0, -sx * a);
  E.henger(M.vakolat, 0, PH.h + PH.orom + 0.14, -PH.t / 2, 0.06, 0.09, 0.18, 8);
  // szellőzőrés az oromban (a pince lélegzik)
  E.doboz(M.belso, 0, PH.h + 0.3, 0.005, 0.12, 0.3, 0.02);
  if (o.nyitott) {
    // kitárt ajtószárny (a zsanér a bal oldalon), mögötte lefelé vivő kőlépcső, kő oldalfal, sötét mélység
    const sz = new Epito();
    sz.add(ivGeo(PH.nyW - 0.04, PH.nyH - 0.03, 0.06), M.deszka, 0, 0, 0);
    for (const yy of [0.35, 1.45]) sz.doboz(M.vas, 0.1, yy, 0.07, PH.nyW - 0.3, 0.06, 0.012);
    const ajtoG = sz.epit('pince-ajto'); ajtoG.position.set(-PH.nyW / 2 + 0.02, 0.02, -0.12); ajtoG.children.forEach(m => { m.geometry.translate(PH.nyW / 2 - 0.02, 0, 0); });
    ajtoG.rotation.y = -1.95; g.add(ajtoG);
    for (let k = 0; k < 4; k++) E.doboz(M.ko, 0, -0.08 - k * 0.2, -PH.t - 0.15 - k * 0.3, PH.nyW, 0.08, 0.32);
    for (const sx of [-1, 1]) E.doboz(M.ko, sx * (PH.nyW / 2 + 0.1), 0.6, -PH.t - 0.6, 0.2, 2.6, 1.3);
    E.doboz(M.ko, 0, PH.nyH + 0.06, -PH.t - 0.6, PH.nyW + 0.4, 0.2, 1.3);
    E.doboz(M.belso, 0, 0.5, -PH.t - 1.22, PH.nyW + 0.2, 3, 0.05);
  } else {
    // zárt deszkaajtó két vaspánttal, lakattal
    E.add(ivGeo(PH.nyW - 0.02, PH.nyH - 0.02, 0.06), M.deszka, 0, 0.01, -0.2);
    for (const yy of [0.4, 1.4]) E.doboz(M.vas, 0, yy, -0.135, PH.nyW - 0.1, 0.06, 0.012);
    E.doboz(M.vas, PH.nyW / 2 - 0.18, 0.95, -0.125, 0.07, 0.09, 0.03);
  }
  g.add(E.epit('pince-homlokzat'));
  ctx.statikus(g, 'kozep');
  if (o.tabla) {
    const tg = new THREE.Group(); tg.position.copy(g.position); tg.rotation.y = ry;
    const lap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.32), new THREE.MeshLambertMaterial({ map: vaszon(1.1, 0.32, 360, (q, w, h) => {
      q.fillStyle = '#efe6cf'; q.fillRect(0, 0, w, h); q.strokeStyle = '#5a3a1a'; q.lineWidth = h * 0.06; q.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
      q.fillStyle = '#4a2a10'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `bold ${h * 0.36}px Georgia, serif`; q.fillText(o.tabla, w / 2, h * 0.42);
      q.font = `italic ${h * 0.2}px Georgia, serif`; q.fillText('alapítva 1887', w / 2, h * 0.78);
    }) }));
    lap.position.set(0, PH.nyH + 0.3, 0.075); tg.add(lap);
    ctx.dinamikus(tg);
  }
  // ütközők: a két pillér (a nyitottnál a nyílás szabad), a zártnál az egész homlokzat
  if (o.nyitott) for (const sx of [-1, 1]) { const [px, pz] = W(sx * (PH.w / 4 + PH.nyW / 4 + 0.05), -0.2); ctx.utk.obb(px, pz, PH.w / 2 - PH.nyW / 2 + 0.1, PH.t + 0.2, ry); }
  else { const [px, pz] = W(0, -0.2); ctx.utk.obb(px, pz, PH.w + 0.1, PH.t + 0.2, ry); }
  return { x, z, ry, Y, ajto: W(0, 0.7) };
}

// ---------------------------------------------------------------- Kálmán pincéje (belső tér)
export const PINCE = { mely: 40, w: 3.3, L: 10.5, fal: 1.35, r: 1.65, lepcso: 1.6 };
const BENT_SOROK = {
  vince: ['Ötven éve ülök ebben a pincében. Engem mán a fal is ismer.', 'A Hivatal ide nem jön le. Nem fér be az aktatáskája.',
    'A bor a hordóban okosodik. Az ember a pincében.', 'Kálmán fent kóstol. Ha jót viszel neki, vevőd lesz.'],
  bor: ['Kadarka. Kálmán szerint tavalyi. Szerintem tegnapi.', 'Ez a bor! Ettől a falon is nő egy réteg salétrom.', 'Egészségedre, fiam. Csak ne mondd el a feleségemnek.'],
};
export class KalmanPince {
  constructor(J, M) {
    this.J = J; this.M = M; this.bent = false; this.g = null; this.stat = { be: 0, ki: 0, kostolt: 0 };
    this._kostolt = false; this._t = 0; this._bubT = 2;
  }
  get H() { const h = this.J.V?.anchors?.kalmanpince; return h ? { x: h.position.x, z: h.position.z, ...h.userData } : null; }
  /** Világ → a pince helyi koordinátái (a homlokzat elejétől befelé −z). */
  _lok(x, z) { const H = this.H, dx = x - H.fx, dz = z - H.fz, c = Math.cos(H.ry), s = Math.sin(H.ry); return [dx * c - dz * s, dx * s + dz * c]; }
  _vil(lx, lz) { const H = this.H, c = Math.cos(H.ry), s = Math.sin(H.ry); return [H.fx + lx * c + lz * s, H.fz - lx * s + lz * c]; }
  get padloY() { return this.H.Y - PINCE.mely; }

  _epit() {
    const H = this.H, P = PINCE, M = A(), Y0 = this.padloY;
    const bm = new Map(), B = m => { if (!bm.has(m.uuid)) bm.set(m.uuid, belso(m.clone())); return bm.get(m.uuid); };
    const E = new Epito(), g = new THREE.Group(); g.name = 'kalman-pince';
    g.position.set(H.fx, Y0, H.fz); g.rotation.y = H.ry;
    // a boltozatos pincetorok: padló, két oldalfal, dongaboltozat, a két vég boltív alakú fala
    const z0 = -P.lepcso, Lb = P.L;
    E.doboz(B(M.ko), 0, -0.05, z0 - Lb / 2 + 0.6, P.w + 0.6, 0.1, Lb + 1.2);
    for (const sx of [-1, 1]) E.doboz(B(M.tegla), sx * (P.w / 2 + 0.15), P.fal / 2, z0 - Lb / 2 + 0.6, 0.3, P.fal, Lb + 1.2);
    const donga = new THREE.CylinderGeometry(P.r, P.r, Lb + 1.2, 28, 1, true, Math.PI / 2, Math.PI);
    { const U = donga.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * Math.PI * P.r, U.getY(i) * (Lb + 1.2)); }
    const dm = M.tegla.clone(); dm.side = THREE.DoubleSide; dm.name = 'pince-donga'; belso(dm);
    E.add(donga, dm, 0, P.fal, z0 - Lb / 2 + 0.6, 0, Math.PI / 2, 0);
    const vegfal = homlokzatGeo(P.w + 0.6, P.fal, 0, 0, 0, 0.3); // csak a téglalap rész; a boltív felső részét a dongán át a végfal-lap zárja
    E.add(vegfal, B(M.tegla), 0, 0, z0 - Lb - 0.3 + 0.6);
    const vegIv = new THREE.CircleGeometry(P.r, 28, 0, Math.PI);
    E.add(vegIv, B(M.tegla), 0, P.fal, z0 - Lb + 0.6 + 0.01);
    // a bejárati oldal: lépcső fel az ajtóig, fölötte a boltív fala az ajtónyílással (belülről zárt deszkaajtó)
    E.add(homlokzatGeo(P.w + 0.6, P.fal + P.r + 0.6, 0, 1.2, 2.0, 0.3), B(M.tegla), 0, P.lepcso * 0.62 - 0.6, 0.0);
    E.add(ivGeo(1.18, 1.97, 0.05), B(M.deszka), 0, P.lepcso * 0.62, 0.12);
    for (let k = 0; k < 5; k++) E.doboz(B(M.ko), 0, (k + 0.5) * P.lepcso * 0.62 / 5 - 0.03, -P.lepcso + (k + 0.5) * P.lepcso / 5, 1.3, (k + 1) * P.lepcso * 0.62 / 5, P.lepcso / 5);
    for (const sx of [-1, 1]) E.doboz(B(M.tegla), sx * 0.85, 1.6, -P.lepcso / 2, 0.4, 3.2, P.lepcso);
    // hordósor két oldalt, gerendaágyon; a hordók feneke a folyosó felé néz
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 4; k++) E.doboz(B(M.gerenda), sx * 1.15, 0.12, z0 - 1.6 - k * 2.0, 0.9, 0.24, 0.14);
      E.doboz(B(M.gerenda), sx * 0.85, 0.2, z0 - 4.6, 0.12, 0.16, 6.6);
      E.doboz(B(M.gerenda), sx * 1.45, 0.2, z0 - 4.6, 0.12, 0.16, 6.6);
    }
    // asztal a pince végében (két bak, vastag lap), rajta gyertya, mellette lóca
    E.doboz(B(M.gerenda), 0, 0.76, z0 - Lb + 1.6, 1.5, 0.08, 0.8);
    for (const sx of [-1, 1]) E.doboz(B(M.gerenda), sx * 0.55, 0.37, z0 - Lb + 1.6, 0.1, 0.74, 0.6);
    E.doboz(B(M.gerenda), 0, 0.42, z0 - Lb + 2.45, 1.4, 0.06, 0.3); for (const sx of [-1, 1]) E.doboz(B(M.gerenda), sx * 0.55, 0.2, z0 - Lb + 2.45, 0.08, 0.4, 0.24);
    E.henger(new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.7 }), 0.25, 0.88, z0 - Lb + 1.5, 0.03, 0.03, 0.16, 10);
    g.add(E.epit('pince-belso'));
    // hordók: saját esztergált dongás test (a modellkészlet hordója ide kicsi és festett), vasabroncsokkal, fekve
    const hordoGeo = new THREE.LatheGeometry([[0, -0.55], [0.4, -0.55], [0.43, -0.5], [0.5, -0.2], [0.52, 0], [0.5, 0.2], [0.43, 0.5], [0.4, 0.55], [0, 0.55]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
    { const U = hordoGeo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 3.2, U.getY(i) * 1.1); }
    const HF = B(pbr('Planks012', { meret: 0.9, szin: 0x8a5a36, nev: 'pince-hordo' })), HV = B(M.vas);
    const HE = new Epito();
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const hx = sx * 1.12, hz = z0 - 2.6 - k * 2.0;
      HE.add(hordoGeo, HF, hx, 0.8, hz, 0, 0, Math.PI / 2);
      for (const yy of [-0.42, -0.2, 0.2, 0.42]) HE.add(new THREE.TorusGeometry(Math.abs(yy) > 0.3 ? 0.455 : 0.512, 0.012, 4, 24), HV, hx + yy, 0.8, hz, Math.PI / 2, 0, 0);
      HE.henger(B(M.gerenda), hx - sx * 0.56, 0.8, hz, 0.05, 0.05, 0.06, 8, 0, 0, Math.PI / 2);   // a csap a folyosó felé
    }
    g.add(HE.epit('pince-hordok'));
    for (const [px, pz, k] of [[-0.35, 1.7, 'food-kit/wine-red'], [-0.15, 1.55, 'food-kit/wine-red'], [0.05, 1.75, 'food-kit/glass'], [0.4, 1.68, 'food-kit/glass']]) {
      const p = prop(k, px, 0.8, z0 - Lb + pz, k.endsWith('glass') ? 0.75 : 0.85, 0, g); p.traverse(m => { if (m.isMesh) m.material = B(m.material); });
    }
    // gyertyaláng (fényt a Belter közös pontfénye ad, ha bent vagyunk)
    this.lang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    this.lang.position.set(0.25, 1.0, z0 - Lb + 1.5); g.add(this.lang);
    // tábla a falon: a pálinka útja (hordós érlelés), a Hivatal
    const tabla = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.7), belso(new THREE.MeshStandardMaterial({ roughness: 0.9, map: vaszon(1.0, 0.7, 420, (q, w, h) => {
      q.fillStyle = '#23292a'; q.fillRect(0, 0, w, h); q.strokeStyle = '#7a5a3a'; q.lineWidth = h * 0.05; q.strokeRect(0, 0, w, h);
      q.fillStyle = '#ece8dc'; q.textAlign = 'center'; q.font = `bold ${h * 0.1}px "Chalkboard SE", "Comic Sans MS", cursive`; q.fillText('KÁLMÁN PINCÉJE', w / 2, h * 0.15);
      q.font = `${h * 0.068}px "Chalkboard SE", "Comic Sans MS", cursive`; q.textAlign = 'left';
      ['Pálinka tölgyhordóban:', '  3 nap → „hordós”,', '  érték +35 %-ig.', 'Hordó: az erdésznél.', 'Kóstolás fent, Kálmánnál.'].forEach((t, i) => q.fillText(t, w * 0.08, h * (0.3 + i * 0.1)));
      q.fillStyle = '#e8a0a0'; q.font = `italic ${h * 0.06}px "Chalkboard SE", "Comic Sans MS", cursive`; q.fillText('Ellenőrzés: a Hivatal ide nem fér be.', w * 0.08, h * 0.88);
    }) })));
    tabla.position.set(-P.w / 2 + 0.02, 1.45, z0 - 1.0); tabla.rotation.y = Math.PI / 2; g.add(tabla);
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.visible = false; this.J.scene.add(g); this.g = g;
    // Vince, a pincesor öregje a lócán
    if (betoltve()) {
      const v = this.vince = szereplo({ ...V5_TIPUS.bacsi_macko, kalap: 'kalap', seed: 6601, pir: 1.0, valtozo: true });
      v.obj.name = 'pince:vince'; g.add(v.obj); v.obj.position.set(-0.3, 0, z0 - Lb + 2.45); v.obj.rotation.y = Math.PI; v.anim('ul_konyokol');
      v.fog(kupica(), 'R');
    }
  }

  /** A bejárat előtt? → a prompt; bent → a padló, a falak, a kifelé vivő prompt. */
  update(dt) {
    const J = this.J, H = this.H; if (!H || !J.jatekos) return;
    const p = J.jatekosPoz(), d = Math.hypot(p.x - H.ajto[0], p.z - H.ajto[1]);
    if (!this.g && d < 45 && betoltve()) this._epit();
    if (!this.bent) {
      if (d < 1.8 && !J.jarmuvek?.vezet) this.M.promptKer({ szoveg: 'Lemész Kálmán pincéjébe', fn: () => this.be() });
      return;
    }
    this._t += dt;
    const [lx, lz] = this._lok(p.x, p.z), P = PINCE;
    if (this.vince) {
      this.vince.update(dt); const vp = this.vince.obj.getWorldPosition(new THREE.Vector3());
      if (Math.hypot(vp.x - p.x, vp.z - p.z) < 5) { this.vince.nez(J.camera.position); this._bubT -= dt; if (this._bubT <= 0) { this._bubT = 9; this.M.buborek(this.vince.obj, BENT_SOROK.vince[(this._bi = ((this._bi ?? -1) + 1)) % BENT_SOROK.vince.length], 4); } }
    }
    if (this.lang) this.lang.scale.y = 1 + Math.sin(this._t * 13) * 0.15 * Math.sin(this._t * 7.1);
    // a Belter közös pontfényei: gyertya és a lépcső fölötti mécses
    const L = J.belter?.fenyek;
    if (L) {
      const [cx, cz] = this._vil(0.25, -P.lepcso - P.L + 1.5), [mx, mz] = this._vil(0, -P.lepcso - 4.2);
      L[0].position.set(cx, this.padloY + 1.1, cz); L[0].color.setHex(0xffb060); L[0].intensity = 5.5 * (0.88 + 0.12 * Math.sin(this._t * 11) * Math.sin(this._t * 5.3)); L[0].distance = 8;
      L[1].position.set(mx, this.padloY + 2.4, mz); L[1].color.setHex(0xffc890); L[1].intensity = 5; L[1].distance = 8;
    }
    if (lz > -0.9) this.M.promptKer({ szoveg: 'Felmész a pincéből', fn: () => this.ki() });
    else if (Math.abs(lx) > 0.4 && lz < -P.lepcso - 1.5 && lz > -P.lepcso - 7.5 && !this._kostolt) this.M.promptKer({ szoveg: 'Megkóstolod Kálmán borát', fn: () => this._bor() });
  }
  _bor() {
    this._kostolt = true; this.stat.kostolt++;
    const sor = BENT_SOROK.bor[this.stat.kostolt % BENT_SOROK.bor.length];
    this.J.hang?.play?.('uveg'); this.M.hangok?.play('csuklik');
    if (this.vince) this.M.buborek(this.vince.obj, sor, 4.5); else this.M.pop?.(sor, { meret: 26, mp: 2 });
    this.J.razas?.(0.12); this.M.log?.('pince:bor');
  }
  /** Le a pincébe: elsötétül, a játékos a lépcső aljára kerül, a talaj és az ütközés a pincére szűkül. */
  be() {
    if (this.bent) return;
    if (!this.g) this._epit();
    this.J.fade(() => {
      const J = this.J, V = J.V, P = PINCE;
      this._talaj0 = V.talaj; this._res0 = V.utk.resolve;
      const self = this, belul = (lx, lz) => Math.abs(lx) < P.w / 2 + 0.6 && lz < 0.6 && lz > -P.lepcso - P.L - 0.6;
      V.talaj = function (x, z) {
        const [lx, lz] = self._lok(x, z);
        if (belul(lx, lz)) return self.padloY + (lz > -P.lepcso ? THREE.MathUtils.clamp((lz + P.lepcso) / P.lepcso, 0, 1) * P.lepcso * 0.62 : 0);
        return self._talaj0.call(this, x, z);
      };
      const res0 = this._res0;
      V.utk.resolve = function (pos, R, h) {
        const [lx, lz] = self._lok(pos.x, pos.z);
        if (!belul(lx, lz) && !self.bent) return res0.call(this, pos, R, h);
        const sz = lz > -P.lepcso ? 0.55 : P.w / 2 - R - 0.05;
        const cx = THREE.MathUtils.clamp(lx, -sz, sz), cz = THREE.MathUtils.clamp(lz, -P.lepcso - P.L + 0.55 + 0.4, -0.35);
        if (cx !== lx || cz !== lz) { const [wx, wz] = self._vil(cx, cz); pos.x = wx; pos.z = wz; }
      };
      this.bent = true; this.g.visible = true; this._kostolt = false; this.stat.be++;
      const [x, z] = this._vil(0, -P.lepcso - 0.6);
      J.jatekos.hely(x, z, THREE.MathUtils.radToDeg(this.H.ry), -6);
      J.jatekos.camY = null;
      this.M.log?.('pince:be');
    }, 0.6);
  }
  /** Fel a pincéből: vissza a bejárat elé. */
  ki() {
    if (!this.bent) return;
    this.J.fade(() => {
      const J = this.J, V = J.V;
      V.talaj = this._talaj0; V.utk.resolve = this._res0; this.bent = false; this.g.visible = false; this.stat.ki++;
      const L = J.belter?.fenyek; if (L) for (const l of L) { l.intensity = 0; l.position.y = -200; }
      const [x, z] = this.H.ajto; J.jatekos.hely(x, z, THREE.MathUtils.radToDeg(this.H.ry + Math.PI), 0); J.jatekos.camY = null;
      this.M.log?.('pince:ki');
    }, 0.6);
  }
  allapot() { return { bent: this.bent, epult: !!this.g, ...this.stat }; }
}
