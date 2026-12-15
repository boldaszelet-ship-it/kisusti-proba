// Kisüsti — v9 MAX (TERV-MAX.md 1. csomag, M1d, Szombat „Vadászat”): a statikus helyszín. Az erdészlak (ház tornáccal és
// agancsokkal, kennel két kutyaházzal, pincelejáró, farakás, tönk a fejszével, vadakasztó, a vadászok asztala, tűzrakó
// padokkal, drótkerítés kapuval, tábla), a tisztás (három magasles: bejárható dobogó korláttal, lőrés, tető, létra; szóró,
// sózó, szalmabálák, tuskók), a horhos fedezékei (bokorsűrű, kidőlt fa gyökértányérral, rőzsekupac — a rőzse reccsen),
// és a kilátó (a régi vázlat, vilag/tanyavilag.js). Az épülő elemek helye a data/het_szombat.js H6.hely-éből jön, így a
// motor (js/tortenet/szombat.js) ugyanott keresi őket; a fedezékek listáját a motor a fedezekek()-ből kapja (látóvonal,
// bokor-láthatóság, reccsenő rőzse).
import * as THREE from 'three';
import { haz, doboz, henger, kerites } from './epulet.js';
import { kilato } from './tanyavilag.js';
import { talaj, PLATFORMOK } from './terep.js';
import { rng } from './adat.js';
import { tanyaAnyagok } from './tanyahaz.js';
import { Epito } from './geo.js';
import { ph } from './polyhaven.js';
import { H6 } from '../../data/het_szombat.js';

const FA = 0x6b4a30, SOTETFA = 0x4a3524, KEREG = 0x5a4a3a;
const HH = H6.hely;

// ================================================================ a horhos és a fedezékek (determinisztikus)
/** A horhos: a dűlő (erdo_ny → erdo_kp) az erdőn át, az erdészlaktól a tisztásig. */
export const HORHOS = { a: [-700, -470], b: [-560, -700] };
let _FED = null;
/**
 * A fedezékek listája (a motor és az építő közös forrása): { x, z, r, h, tip: 'bokor'|'fa'|'rozse'|'szikla', ry }.
 * r: a takarás sugara (m), h: a teteje a talaj fölött (m). A rőzse (tip 'rozse') nem takar, de reccsen, ha nem guggolva lépsz rá.
 */
export function fedezekek() {
  if (_FED) return _FED;
  const R = rng(2911 + 66), L = [], [ax, az] = HORHOS.a, [bx, bz] = HORHOS.b;
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
  // a horhos alja a dűlő két szélén (±2,6 m): bokorsűrűk váltakozó oldalon, 9–14 m-enként; köztük rőzse és kidőlt fa
  let s = 16, oldal = 1, k = 0;
  while (s < len - 16) {
    const x = ax + ux * s + nx * oldal * (2.4 + R() * 0.8), z = az + uz * s + nz * oldal * (2.4 + R() * 0.8);
    L.push({ x, z, r: 1.5 + R() * 0.5, h: 1.45 + R() * 0.3, tip: 'bokor', ry: R() * 6 });
    if (k % 3 === 1) { const t = s + 4 + R() * 2; L.push({ x: ax + ux * t - nx * oldal * 1.2, z: az + uz * t - nz * oldal * 1.2, r: 1.4, h: 0, tip: 'rozse', ry: R() * 6 }); }
    // kidőlt fa a horhos alján, a tengellyel közel párhuzamosan, a fal tövében (keresztben a horhos fölött hídként lógott:
    // probe_lebeges 2026-12-15) — mögötte guggolva takar
    if (k % 4 === 2) { const t = s + 6, o = 0; L.push({ x: ax + ux * t + nx * o, z: az + uz * t + nz * o, r: 0.55, h: 0.95, tip: 'fa', ry: Math.atan2(ux, uz) + (R() - 0.5) * 0.18, hossz: 4.6 + R() * 1.2 }); }
    s += 9 + R() * 5; oldal = -oldal; k++;
  }
  // az erdészlak körül (a ház mögött, a kennel mellett): bokor a kerítésen kívül, a pincelejáró mögötti sűrű
  for (const [x, z, r] of [[-735, -505, 1.7], [-706, -506, 1.6], [-738, -478, 1.5], [-700, -500, 1.4], [-711, -508, 1.6]]) L.push({ x, z, r, h: 1.5, tip: 'bokor', ry: R() * 6 });
  // a tisztás széle (a hármas les mögött és a horhos torkolatánál): bokrok, egy kidőlt fa, tuskók
  const [l3x, l3z] = HH.les[2];
  for (const [x, z, r] of [[l3x - 4, l3z - 5, 1.7], [l3x + 5, l3z - 4, 1.6], [-560, -705, 1.5], [-604, -694, 1.7], [-608, -726, 1.6], [-596, -736, 1.5]]) L.push({ x, z, r, h: 1.5, tip: 'bokor', ry: R() * 6 });
  L.push({ x: -600, z: -704, r: 0.55, h: 0.95, tip: 'fa', ry: 0.6, hossz: 10 });
  L.push({ x: l3x - 1.5, z: l3z + 4, r: 1.3, h: 0, tip: 'rozse', ry: 1.2 });
  _FED = L;
  return L;
}

// ================================================================ építőkockák
/** Festett deszkatábla nagy felbontással (az epulet.js tabla() 64 px/m-e a kis táblákon olvashatatlan): csavarfejek,
 *  kopott festék, a szöveg a tábla szélességéhez illesztve. A homlokzata helyi +z (ry-nal forgatva). */
function tablaHD(ctx, text, x, y, z, ry, w, h, o = {}) {
  const S = 360, cv = document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S);
  const c = cv.getContext('2d'), W = cv.width, Hh = cv.height, R = rng(text.length * 97 + Math.round(w * 100));
  c.fillStyle = o.hatter || '#e9dfc4'; c.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(60,45,30,${R() * 0.08})`; c.fillRect(R() * W, R() * Hh, 4 + R() * 40, 1 + R() * 3); }
  for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(90,70,50,${0.15 + R() * 0.25})`; c.beginPath(); c.arc(R() * W, R() * Hh, 1 + R() * 5, 0, 6.3); c.fill(); }
  c.strokeStyle = o.keret || '#6b4a30'; c.lineWidth = Math.max(6, Hh * 0.07); c.strokeRect(c.lineWidth / 2 + 4, c.lineWidth / 2 + 4, W - c.lineWidth - 8, Hh - c.lineWidth - 8);
  for (const [px, py] of [[0.04, 0.18], [0.96, 0.18], [0.04, 0.82], [0.96, 0.82]]) { c.fillStyle = '#4a4a46'; c.beginPath(); c.arc(px * W, py * Hh, Hh * 0.045, 0, 6.3); c.fill(); }
  c.fillStyle = o.szin || '#3a2a1c'; c.textAlign = 'center'; c.textBaseline = 'middle';
  let fs = Hh * 0.56; c.font = `bold ${fs}px Georgia, 'Times New Roman', serif`;
  const mw = c.measureText(text).width; if (mw > W * 0.84) { fs *= W * 0.84 / mw; c.font = `bold ${fs}px Georgia, 'Times New Roman', serif`; }
  c.fillText(text, W / 2, Hh / 2 + fs * 0.06);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const lap = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })); lap.position.z = 0.032; g.add(lap);
  doboz(g, 0, 0, 0, w + 0.05, h + 0.05, 0.06, 0x4a3524);
  ctx.statikus(g, 'kozep');
  return g;
}
/** Agancs-trófea (koponyalap, két ágas szár) a falra: helyi +z a falból kifelé. */
function agancs(g, x, y, z, ry, s = 1) {
  const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = ry; t.scale.setScalar(s); g.add(t);
  doboz(t, 0, 0, 0.02, 0.26, 0.34, 0.04, 0x5a3a24);            // a pajzs
  doboz(t, 0, 0.02, 0.07, 0.1, 0.12, 0.08, 0xd8ccb4);          // a koponyalap
  for (const sd of [-1, 1]) {
    const a = henger(t, sd * 0.1, 0.2, 0.1, 0.018, 0.34, 0xc8b898, 6, 0.012); a.rotation.z = -sd * 0.42;
    for (const [hy, ox, rz] of [[0.12, 0.05, -0.9], [0.25, 0.09, -0.75], [0.33, 0.12, -0.3]]) { const b = henger(t, sd * (0.1 + ox), 0.2 + hy, 0.11, 0.01, 0.14, 0xd8ccb0, 5, 0.006); b.rotation.z = sd * rz; }
  }
}
/** Magasles: négy láb, dobogó (bejárható: PLATFORMOK), mellvéd lőréssel, tető, létra; ry: a lőrés (az eleje) iránya. */
function les(ctx, x, z, ry, P = H6.les.magas) {
  // az alap a négy láb alatti talaj legalacsonyabbja: lejtőn a lejtő felőli lábak a földbe érnek, egyik sem lóg (probe_lebeges)
  const W = H6.les.w, g = new THREE.Group(), c0 = Math.cos(ry), s0 = Math.sin(ry);
  const y = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([px, pz]) => talaj(x + px * 1.08 * c0 + pz * 1.08 * s0, z - px * 1.08 * s0 + pz * 1.08 * c0)));
  g.position.set(x, y, z); g.rotation.y = ry;
  const T = tanyaAnyagok(), E = new Epito();
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E.henger(T.keregfa, px * 1.08, P / 2 - 0.1, pz * 1.08, 0.085, 0.1, P + 0.3, 7, 0, pz * 0.04, -px * 0.04);
  // keresztmerevítők két oldalt
  for (const s of [-1, 1]) { E.doboz(T.gerenda, s * 1.1, P * 0.45, 0, 0.06, 0.08, Math.hypot(2.1, P * 0.8), 0, Math.atan2(P * 0.8, 2.1)); }
  E.doboz(T.gerenda, 0, P, 0, W, 0.1, W);                                                        // dobogó
  for (const [w, d, ox, oz] of [[W, 0.05, 0, -W / 2], [0.05, W, -W / 2, 0], [0.05, W, W / 2, 0]]) E.doboz(T.deszka, ox, P + 0.62, oz, w, 1.15, d);   // hátsó és oldalfal
  E.doboz(T.deszka, 0, P + 0.45, W / 2, W, 0.82, 0.05);                                          // elöl mellvéd, fölötte a lőrés
  E.doboz(T.gerenda, 0, P + 0.9, W / 2, W + 0.08, 0.06, 0.12);                                   // könyöklő a lőrés alján
  for (const s of [-1, 1]) E.doboz(T.gerenda, s * (W / 2 - 0.04), P + 1.3, W / 2, 0.07, 2.4, 0.07);
  const t = new THREE.Group(); g.add(t);
  E.doboz(T.badog, 0, P + 2.42, 0.1, W + 0.5, 0.05, W + 0.7, 0, -0.12);                          // tető (bádog, hátrafelé lejt)
  // létra hátul (a lőréssel szemben), két szár és fokok
  for (const s of [-1, 1]) E.doboz(T.gerenda, s * 0.3, P / 2, -W / 2 - 0.7, 0.07, P + 0.7, 0.07, 0, 0.3);
  for (let k = 0; k < 13; k++) { const hy = 0.3 + k * 0.33; E.doboz(T.gerenda, 0, hy, -W / 2 - 0.7 + (hy - P / 2) * Math.tan(0.3), 0.66, 0.045, 0.05); }
  // a dobogón: lóca, a mellvéd belső oldalán egy szög a puskának
  E.doboz(T.gerenda, 0, P + 0.42, -0.55, 1.4, 0.05, 0.32); for (const s of [-1, 1]) E.doboz(T.gerenda, s * 0.55, P + 0.22, -0.55, 0.05, 0.4, 0.28);
  g.add(E.epit('les'));
  ctx.statikus(g, 'epulet');
  // ütköző: a lábak, és a dobogó peremén vékony falak (fent korlát, lent elzárja a dobogó alját — a les alatt nem mész át)
  const c = Math.cos(ry), sn = Math.sin(ry), V = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  for (const [lx, lz, w, d] of [[0, -W / 2, W + 0.2, 0.12], [0, W / 2, W + 0.2, 0.12], [-W / 2, 0, 0.12, W + 0.2], [W / 2, 0, 0.12, W + 0.2]]) { const [wx, wz] = V(lx, lz); ctx.utk.obb(wx, wz, w, d, ry); }
  const [a0, b0] = V(-W / 2 + 0.06, -W / 2 + 0.06), [a1, b1] = V(W / 2 - 0.06, W / 2 - 0.06);
  PLATFORMOK.push([Math.min(a0, a1), Math.max(a0, a1), Math.min(b0, b1), Math.max(b0, b1), y + P + 0.05]);
  return { y, fent: y + P + 0.05 };
}
/** Kidőlt fa gyökértányérral (a horhos peremén keresztben). */
function kidoltFa(ctx, f) {
  // a törzs a két vég talaja közti egyenesen fekszik (a lejtőt követi), és sehol nem megy a talaj alá; ahol a
  // horhos alja mélyebb, ott alatta átbújni lehet), a középpontja a talajon nem süllyed a falba (probe_lebeges)
  // a gyökértányér a lejtő felső végén (a kidőlt fa koronája lefelé dől; a rög így nem lóg a lejtő aljáról)
  const L = f.hossz || 9, ry = talaj(f.x + Math.sin(f.ry) * L / 2, f.z + Math.cos(f.ry) * L / 2) > talaj(f.x - Math.sin(f.ry) * L / 2, f.z - Math.cos(f.ry) * L / 2) ? f.ry + Math.PI : f.ry;
  const ux = Math.sin(ry), uz = Math.cos(ry);
  const yR = talaj(f.x - ux * L / 2, f.z - uz * L / 2), yT = talaj(f.x + ux * L / 2, f.z + uz * L / 2);
  let emel = 0; for (let k = 0; k <= 16; k++) { const t = k / 16, gy = talaj(f.x + ux * L * (t - 0.5), f.z + uz * L * (t - 0.5)); emel = Math.max(emel, gy - (yR + (yT - yR) * t)); }
  const y = (yR + yT) / 2 + emel, dol = Math.asin(THREE.MathUtils.clamp((yT - yR) / L, -0.9, 0.9));
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.position.set(f.x, y - 0.12, f.z); g.rotation.y = ry; g.rotation.x = -dol;
  const T = tanyaAnyagok(), E = new Epito();
  { const tz = new THREE.CylinderGeometry(0.24, 0.42, L, 14, 6), P = tz.attributes.position, R = rng(Math.round(f.x * 31 + f.z * 17));
    for (let i = 0; i < P.count; i++) { const y = P.getY(i), x = P.getX(i), z = P.getZ(i), k = 1 + 0.06 * Math.sin(y * 2.3 + Math.atan2(z, x) * 3) + (R() - 0.5) * 0.03; P.setXYZ(i, x * k, y, z * k); }
    tz.computeVertexNormals(); E.add(tz, T.keregfa, 0, 0.42, 0, 0, Math.PI / 2, 0); }
  // gyökértányér a tő végén: göröngyös, földes rög (zajjal torzított, lapított gömb), belőle kiálló, csavarodó gyökerek
  { const R = rng(Math.round(f.x * 7 + f.z * 13)), rog = new THREE.IcosahedronGeometry(0.85, 3), P = rog.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(y, x);
      const k = 1 + 0.16 * Math.sin(a * 5 + 1.3) + 0.09 * Math.sin(a * 11 + y * 3) + (R() - 0.5) * 0.12;
      P.setXYZ(i, x * k, y * k * (y < -0.7 ? 0.75 : 1), z * 0.28 * (1 + (R() - 0.5) * 0.5));
    }
    rog.computeVertexNormals();
    const fold = new THREE.MeshStandardMaterial({ name: 'szombat-gyokerrog', color: 0x6e5a44, roughness: 0.97 });
    E.add(rog, fold, 0, 0.62, -L / 2 - 0.05, 0, 0, 0);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2 + (R() - 0.5) * 0.3, r = 0.55 + R() * 0.2, h = 0.3 + R() * 0.4;
      const gy = new THREE.CylinderGeometry(0.012, 0.045 + R() * 0.03, h, 5, 3), G = gy.attributes.position;
      for (let i = 0; i < G.count; i++) { const y = G.getY(i); G.setX(i, G.getX(i) + Math.sin(y * 4 + k) * 0.05); G.setZ(i, G.getZ(i) + (y / h + 0.5) ** 2 * 0.18); }
      gy.computeVertexNormals();
      E.add(gy, T.keregfa, Math.cos(a) * r, 0.62 + Math.max(-0.45, Math.sin(a) * r * 0.92), -L / 2 - 0.1 - R() * 0.15, -0.5 - R() * 0.5, 0, a - Math.PI / 2);
    }
  }
  for (const t of [-0.15, 0.2]) E.add(new THREE.CylinderGeometry(0.03, 0.06, 1.1, 5), T.keregfa, 0.45, 0.55, L * t, 0.4, 0.2, 1.3);   // csonka ágak, oldalra dőlve
  g.add(E.epit('kidolt-fa'));
  ctx.statikus(g, 'kozep');
  // ütköző a törzs mentén, szakaszonként: csak ahol a törzs alja 1,5 m-nél lejjebb van (ott átlépni kell; alatta átbújhatsz)
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.5) / 6, cx = f.x + ux * L * (t - 0.5), cz = f.z + uz * L * (t - 0.5), ty = y - 0.12 + 0.42 + (yT - yR) * (t - 0.5);
    if (ty - 0.4 - talaj(cx, cz) < 1.5) ctx.utk.obb(cx, cz, 0.7, L / 6, ry, 0.7);
  }
}
/** Rőzsekupac: száraz, szürkés ágak halma (a rőzsén reccsen a lépés). */
function rozse(ctx, f) {
  const g = new THREE.Group(), y = talaj(f.x, f.z); g.position.set(f.x, y, f.z); g.rotation.y = f.ry;
  const R = rng(Math.round(f.x * 13 + f.z * 7)), E = new Epito(), m = new THREE.MeshStandardMaterial({ color: 0x7a6e5e, roughness: 1 });
  // minden ág a saját helyének talajára (lejtőn a kupac nem lóg a levegőben)
  for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = R() * f.r * 0.8, lx = Math.cos(a) * r, lz = Math.sin(a) * r, c = Math.cos(f.ry), sn_ = Math.sin(f.ry);
    const gy = talaj(f.x + lx * c + lz * sn_, f.z - lx * sn_ + lz * c) - y;
    E.add(new THREE.CylinderGeometry(0.012, 0.025, 0.9 + R() * 1.1, 4), m, lx, gy + 0.03 + R() * 0.2, lz, R() * 6, Math.PI / 2 + (R() - 0.5) * 0.15, 0); }
  g.add(E.epit('rozse'));
  ctx.statikus(g, 'kis');
}

// ================================================================ az erdészlak
function erdeszlak(ctx) {
  const R = rng(2911 + 61), [ux, uz] = HH.udvar, T = tanyaAnyagok();
  const [hx, hz] = HH.haz;
  const H = haz(ctx, { x: hx, z: hz, ry: HH.hazRy, nx: 3, nz: 2, stilus: { fal: 'okker', teto: 'barna', fa: 'zold' }, tornac: 1.7, oromfa: true, fa: true, ablakFeny: 0.4 });
  const front = hz + H.D / 2;                                   // a homlokzat síkja (z), a tornác előtte
  // agancsok a homlokzaton (a tornác alatt, az ajtó két oldalán), és egy tábla az ajtó fölött
  const tro = new THREE.Group(); tro.position.set(0, 0, 0);
  for (const [dx, s] of [[-2.4, 1.0], [-1.55, 0.85], [1.6, 0.9], [2.45, 1.05]]) agancs(tro, hx + dx, H.y + 2.05, front + 0.03, 0, s);
  ctx.statikus(tro, 'kozep');
  tablaHD(ctx, 'VADÁSZTÁRSASÁG', hx, H.y + 2.75, front + 0.06, 0, 2.4, 0.42, { hatter: '#2e4a2a', szin: '#efe6cc', keret: '#1e2e1c' });
  // farakás a ház keleti oldalán, tönk a fejszével
  { const g = new THREE.Group(), x = hx + H.W / 2 + 1.0, z = hz - 0.4; g.position.set(x, talaj(x, z), z);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 10; k++) { const c = henger(g, 0, 0.18 + r * 0.33, -2.1 + k * 0.45 + (r % 2) * 0.2, 0.15 + R() * 0.03, 1.0, r % 2 ? 0x8a6a48 : 0x7a5a3c, 7); c.rotation.x = Math.PI / 2; }
    doboz(g, 0, 1.85, 0, 1.3, 0.05, 5.0, 0x4a4a46);   // bádog a tetején
    ctx.statikus(g, 'kozep'); ctx.utk.box(x - 0.6, x + 0.6, z - 2.4, z + 2.4); }
  { const x = ux - 3.5, z = uz - 1.5, g = new THREE.Group(); g.position.set(x, talaj(x, z), z);
    henger(g, 0, 0.3, 0, 0.32, 0.6, 0x7a5a3c, 12); ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 0.35);
    const ax = ph('wooden_axe', x + 0.05, talaj(x, z) + 0.6, z, 0.4); ax.rotation.z = 0.5; ctx.statikus(ax, 'kozep'); }
  // vadakasztó (két oszlop, keresztgerenda, kampók) a kennel és a ház közt
  { const x = HH.kennel[0] + 5.5, z = HH.kennel[1] - 7, g = new THREE.Group(); g.position.set(x, talaj(x, z), z);
    for (const s of [-1, 1]) henger(g, s * 1.3, 1.4, 0, 0.09, 2.8, SOTETFA, 7);
    doboz(g, 0, 2.75, 0, 2.9, 0.14, 0.14, FA);
    for (const k of [-0.8, 0, 0.8]) { henger(g, k, 2.45, 0, 0.012, 0.5, 0x2a2a2a, 4); const h = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 4, 8, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.8, roughness: 0.4 })); h.position.set(k, 2.18, 0); g.add(h); }
    ctx.statikus(g, 'kozep'); ctx.utk.kor(x - 1.3, z, 0.15); ctx.utk.kor(x + 1.3, z, 0.15); }
  // kennel: drótháló négy oszlopon, ajtó, két kutyaház, etetőtál
  { const [kx, kz] = HH.kennel, g = new THREE.Group(); g.position.set(kx, talaj(kx, kz), kz);
    const W = 4.6, D = 3.4;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) henger(g, px * W / 2, 0.95, pz * D / 2, 0.05, 1.9, 0x8a8a84, 6);
    const halo = new THREE.MeshStandardMaterial({ color: 0x9a9c98, metalness: 0.6, roughness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const halTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'); q.strokeStyle = '#fff'; q.lineWidth = 3; q.beginPath(); q.moveTo(0, 32); q.lineTo(32, 0); q.lineTo(64, 32); q.lineTo(32, 64); q.closePath(); q.stroke(); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 7); return t; })();
    halo.alphaMap = halTex; halo.alphaTest = 0.3; halo.opacity = 1; halo.transparent = false;
    for (const [w, d, ox, oz] of [[W, 0.01, 0, -D / 2], [W, 0.01, 0, D / 2], [0.01, D, -W / 2, 0], [0.01, D, W / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), halo); m.position.set(ox, 0.92, oz); g.add(m); }
    for (const [dx, dz, ry] of [[-1.3, -0.7, 0.2], [1.2, -0.8, -0.15]]) {
      const kh = new THREE.Group(); kh.position.set(dx, 0, dz); kh.rotation.y = ry; g.add(kh);
      doboz(kh, 0, 0.42, 0, 0.9, 0.8, 1.05, 0x6a4a30); doboz(kh, 0, 0.32, 0.53, 0.38, 0.5, 0.02, 0x1a120c);
      for (const s of [-1, 1]) { const t = doboz(kh, s * 0.25, 0.95, 0, 0.6, 0.04, 1.15, 0x3a3a36); t.rotation.z = -s * 0.62; }
    }
    henger(g, 0.6, 0.05, 0.9, 0.16, 0.1, 0x8a8a90, 12); henger(g, -0.3, 0.05, 1.1, 0.16, 0.1, 0x8a8a90, 12);
    ctx.statikus(g, 'kozep');
    for (const [ox, oz, w, d] of [[0, -D / 2, W, 0.15], [0, D / 2, W, 0.15], [-W / 2, 0, 0.15, D], [W / 2, 0, 0.15, D]]) ctx.utk.box(kx + ox - w / 2, kx + ox + w / 2, kz + oz - d / 2, kz + oz + d / 2); }
  // a vadászok asztala: vastag deszkalap két bakon, két lóca
  { const [x, z] = HH.asztal, g = new THREE.Group(), E = new Epito(); g.position.set(x, talaj(x, z), z); g.rotation.y = 0.12;
    E.doboz(T.gerenda, 0, 0.78, 0, 2.2, 0.08, 0.85);
    for (const s of [-1, 1]) { E.doboz(T.gerenda, s * 0.85, 0.38, 0, 0.08, 0.76, 0.7); E.doboz(T.gerenda, 0, 0.44, s * 0.78, 2.1, 0.06, 0.3); for (const q of [-0.8, 0.8]) E.doboz(T.gerenda, q, 0.21, s * 0.78, 0.06, 0.42, 0.25); }
    g.add(E.epit('asztal')); ctx.statikus(g, 'kozep'); ctx.utk.obb(x, z, 2.2, 0.85, 0.12, 0.85); }
  // tűzrakó: kőkör, két rönk-pad
  { const [x, z] = HH.tuz, g = new THREE.Group(), E = new Epito(); g.position.set(x, talaj(x, z), z);
    for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; E.add(new THREE.DodecahedronGeometry(0.17, 0), T.ko, Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62, a); }
    E.add(new THREE.CircleGeometry(0.55, 14), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 1 }), 0, 0.02, 0, 0, -Math.PI / 2, 0);
    for (const [bx, bz, ry] of [[-2.0, 0.3, 1.4], [0.4, 2.0, 0.15]]) E.add(new THREE.CylinderGeometry(0.22, 0.24, 2.0, 9), T.keregfa, bx, 0.22, bz, ry, Math.PI / 2, 0);
    g.add(E.epit('tuzrako')); ctx.statikus(g, 'kozep'); }
  // a pincelejáró: alacsony, nyeregtetős téglaház a ház keleti végénél, deszkaajtóval (az ajtó kelet felé)
  { const [px, pz] = HH.pince, ry = HH.pinceRy, g = new THREE.Group(), E = new Epito(), y = talaj(px, pz); g.position.set(px, y, pz); g.rotation.y = ry;
    // helyi: +z kifelé (az ajtó felé), −z befelé
    for (const s of [-1, 1]) E.doboz(T.tegla, s * 1.05, 0.85, -1.2, 0.26, 1.7, 2.6);
    E.doboz(T.tegla, 0, 0.85, -2.4, 2.36, 1.7, 0.26);
    for (const s of [-1, 1]) E.doboz(T.tegla, s * 0.82, 1.15, 0.0, 0.48, 2.3, 0.28);
    E.doboz(T.tegla, 0, 2.05, 0.0, 1.2, 0.5, 0.28);
    // oromfal (háromszög) elöl és hátul
    const orom = new THREE.Shape(); orom.moveTo(-1.2, 0); orom.lineTo(1.2, 0); orom.lineTo(0, 0.85); orom.closePath();
    for (const zz of [0.14, -2.53]) E.add(new THREE.ExtrudeGeometry(orom, { depth: 0.26, bevelEnabled: false }), T.tegla, 0, 2.3, zz - 0.13);
    for (const s of [-1, 1]) E.doboz(T.cserep, s * 0.68, 2.72, -1.2, 1.56, 0.07, 3.1, 0, 0, -s * 0.62);
    E.doboz(T.deszka, 0, 1.0, 0.16, 1.16, 1.95, 0.06);                          // az ajtó (deszka)
    for (const yy of [0.45, 1.55]) E.doboz(T.vas, 0, yy, 0.2, 1.1, 0.06, 0.02);   // vasalás
    E.doboz(T.ko, 0, 0.06, 0.6, 1.6, 0.12, 0.7);                                   // küszöbkő
    g.add(E.epit('pincelejaro')); ctx.statikus(g, 'epulet');
    const c = Math.cos(ry), s = Math.sin(ry), V = (lx, lz) => [px + lx * c + lz * s, pz - lx * s + lz * c];
    { const [cx, cz] = V(0, -1.15); ctx.utk.obb(cx, cz, 2.5, 2.7, ry); }
    tablaHD(ctx, 'PINCE — BELÉPNI TILOS', ...(() => { const [tx, tz] = V(0, 0.33); return [tx, y + 2.12, tz]; })(), ry, 1.12, 0.3, { hatter: '#efe6cc', szin: '#7a1a14', keret: '#3a2a1c' }); }
  // kerítés (drót) kapuval keletre, tábla a kapunál
  const F = 17;
  kerites(ctx, [[ux + F, uz - 3], [ux + F, uz - F], [ux - F, uz - F], [ux - F, uz + F], [ux + F, uz + F], [ux + F, uz + 4]], 'drot');
  { const [kx, kz] = HH.kapu; for (const dz of [-3.6, 4.6]) { const s = new THREE.Group(); s.position.set(ux + F, talaj(ux + F, uz + dz * 0.98), uz + dz * 0.98); henger(s, 0, 1.0, 0, 0.11, 2.0, SOTETFA, 7); ctx.statikus(s, 'kozep'); } }
  tablaHD(ctx, 'ERDÉSZET', ux + F + 0.4, talaj(ux + F + 0.4, uz + 6.6) + 1.6, uz + 6.6, Math.PI / 2, 2.6, 0.55, { hatter: '#3d5a34', szin: '#f0ead8', keret: '#2a3a24' });
  { const s = new THREE.Group(); s.position.set(ux + F + 0.4, talaj(ux + F + 0.4, uz + 6.6), uz + 6.6); for (const dz of [-1.1, 1.1]) henger(s, 0, 0.8, dz, 0.05, 1.6, FA, 6); ctx.statikus(s, 'kozep'); }
  // udvari tárgyak (Poly Haven): esővízhordó, ládák, vödör, gázpalack, kanna
  for (const [k, x, z, ry] of [['wine_barrel_01', hx - H.W / 2 - 0.7, front - 1.2, 0.3], ['wooden_crate_01', ux + 3.6, uz - 7.5, 0.5], ['wooden_crate_02', ux + 4.4, uz - 7.2, 1.1],
    ['wooden_bucket_01', ux - 2.6, uz - 0.9, 0], ['propane_tank', hx + H.W / 2 + 0.6, hz + 2.4, 0.2], ['metal_jerrycan', ux + 9.5, uz + 9.2, 0.8]]) {
    const o = ph(k, x, talaj(x, z), z, ry); ctx.statikus(o, 'kozep'); ctx.utk.kor(x, z, 0.35);
  }
  return H;
}

// ================================================================ a tisztás
function tisztas(ctx) {
  const R = rng(2911 + 62), T = tanyaAnyagok(), [cx, cz] = HH.tisztas;
  const lesek = HH.les.map(([x, z, ry]) => les(ctx, x, z, ry));
  // szóró (etető) nyeregtetővel, alatta széna; sózó
  { const [ex, ez] = HH.eteto, e = new THREE.Group(), E = new Epito(); e.position.set(ex, talaj(ex, ez), ez); e.rotation.y = 0.5;
    for (const [px, pz] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) E.henger(T.keregfa, px, 1.1, pz, 0.08, 0.09, 2.2, 6);
    for (const s of [-1, 1]) E.doboz(T.deszka, 0, 2.35, s * 0.6, 3.0, 0.06, 1.45, 0, s * 0.5);
    E.doboz(new THREE.MeshStandardMaterial({ color: 0xbfa868, roughness: 1 }), 0, 1.0, 0, 2.2, 0.7, 0.9); E.doboz(T.gerenda, 0, 0.6, 0, 2.4, 0.08, 1.1);
    e.add(E.epit('eteto')); ctx.statikus(e, 'kozep'); ctx.utk.box(ex - 1.4, ex + 1.4, ez - 1.1, ez + 1.1); }
  { const [sx, sz] = HH.sozo, g = new THREE.Group(); g.position.set(sx, talaj(sx, sz), sz); henger(g, 0, 0.6, 0, 0.12, 1.2, FA, 6); doboz(g, 0, 1.25, 0, 0.3, 0.12, 0.3, 0xe8e4dc); ctx.statikus(g, 'kozep'); ctx.utk.kor(sx, sz, 0.2); }
  // szalmabálák (henger), tuskók, rönkrakás a tisztás szélén
  for (let i = 0; i < 5; i++) {
    const a = 2.2 + i * 0.5 + R() * 0.2, r = 15 + R() * 4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const g = new THREE.Group(); g.position.set(x, talaj(x, z), z); g.rotation.y = R() * 6;
    const b = henger(g, 0, 0.62, 0, 0.62, 1.15, 0xc4a860, 16); b.rotation.z = Math.PI / 2;
    ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 0.75, 1.2);
  }
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = 18 + R() * 9, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; ctx.szoro.add(R() < 0.5 ? 'nature-kit/stump_old' : 'nature-kit/stump_round', x, talaj(x, z) - 0.05, z, 2.2 + R(), R() * 6, { layer: 'kis' }); ctx.utk.kor(x, z, 0.35, 0.6); }
  { const x = cx - 22, z = cz + 9; ctx.szoro.add('nature-kit/log_stack', x, talaj(x, z) - 0.05, z, 3.2, 0.7, { layer: 'kozep' }); ctx.utk.kor(x, z, 1.3, 1.4); }
  tablaHD(ctx, 'VADLES — LŐNI CSAK A LESRŐL', cx - 26, talaj(cx - 26, cz - 6) + 1.5, cz - 6, Math.PI / 2, 2.6, 0.42, { hatter: '#3d5a34', szin: '#f0ead8', keret: '#2a3a24' });
  { const s = new THREE.Group(); s.position.set(cx - 26, talaj(cx - 26, cz - 6), cz - 6); for (const dz of [-1.1, 1.1]) henger(s, 0, 0.75, dz, 0.05, 1.5, FA, 6); ctx.statikus(s, 'kozep'); }
  return lesek;
}

// ================================================================ belépés
export function epit(ctx) {
  const H = erdeszlak(ctx);
  const lesek = tisztas(ctx);
  // a fedezékek: bokorsűrű (fa5-bokor, három-négy tő egy helyen), kidőlt fa, rőzse
  const R = rng(2911 + 63);
  for (const f of fedezekek()) {
    if (f.tip === 'bokor') {
      const n = 3 + Math.floor(R() * 2);
      for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() * f.r * 0.6, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; ctx.szoro.add(i === 0 ? 'nature-kit/plant_bushLarge' : 'nature-kit/plant_bushDetailed', x, talaj(x, z) - 0.05, z, 1.5 + R() * 0.5, R() * 6, { layer: 'fa' }); }
    } else if (f.tip === 'fa') kidoltFa(ctx, f);
    else if (f.tip === 'rozse') rozse(ctx, f);
  }
  kilato(ctx);
  for (const [i, l] of lesek.entries()) ctx.horgony('szombat:les' + (i + 1), HH.les[i][0], HH.les[i][1], l.fent, { tipus: 'les' });
  ctx.horgony('szombat:pince', HH.pince[0], HH.pince[1], null, { tipus: 'pince' });
  return { haz: H, lesek, fedezek: fedezekek().length };
}
