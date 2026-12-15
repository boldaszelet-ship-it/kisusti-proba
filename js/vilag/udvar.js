// Kisüsti — a tanya udvarának talaj-maszkja (v5): kaszált gyep, benne a használat nyoma — taposott ösvény a
// kaputól a ház ajtajáig, kocsinyom a pajtáig, földes pajtapadló, kavics a kút és a ház töve körül, kopott folt
// a kerti asztal alatt. A terep shadere (terep.js) pixelenként ebből keveri a föld- és kavicstextúrát, a fűmező
// (grafika/fu.js) ebből tudja, hol nem nő fű, és hol rövidebb. Egy 5 cm-es rács, egyszer rajzolva (canvas).
//   R = föld, G = kavics, B = taposott (szárazabb, rövidebb fű)
import * as THREE from 'three';
import { fbm } from './adat.js';

export const UDVAR = { x0: -15, z0: -13.5, w: 30, d: 30, px: 20 };   // 20 px / m
const W = UDVAR.w * UDVAR.px, D = UDVAR.d * UDVAR.px;
let ADAT = null, TEX = null;

function rajzol() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = D;
  const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, W, D);
  const P = (x, z) => [(x - UDVAR.x0) * UDVAR.px, (z - UDVAR.z0) * UDVAR.px];
  c.globalCompositeOperation = 'lighter';
  const ecset = (pts, sz, col, lepes = 0.12, zajos = 0.35) => {
    // pontsor mentén puha foltok (a szél nem egyenes: zajjal), col: 'r','g','b' csatorna erősséggel
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= L; s += lepes) {
        const f = L > 1e-6 ? s / L : 0, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
        const n = fbm(x * 0.9, z * 0.9), r = sz * (1 - zajos / 2 + zajos * n) * UDVAR.px;
        const [px, pz] = P(x, z);
        const g = c.createRadialGradient(px, pz, 0, px, pz, r);
        g.addColorStop(0, col(0.16)); g.addColorStop(0.6, col(0.1)); g.addColorStop(1, col(0));
        c.fillStyle = g; c.beginPath(); c.arc(px, pz, r, 0, 7); c.fill();
      }
    }
  };
  const R = a => `rgba(255,0,0,${a})`, G = a => `rgba(0,255,0,${a})`, B = a => `rgba(0,0,255,${a})`;
  const gorbe = (a, b, c2, n = 24) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c2[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c2[1]]); } return o; };
  // gyalogösvény: kapu → ház ajtaja (az ajtó előtti lépcsőnél kiszélesedik)
  const gyalog = gorbe([0, 16.2], [-3.5, 4], [-7.8, -2.1]);
  ecset(gyalog, 0.62, R); ecset(gyalog, 1.25, B, 0.25);
  ecset([[-7.8, -2.1], [-7.8, -2.4]], 1.0, R);
  // kocsinyom: két keréknyom a kaputól a pajtáig, köztük gyepsáv
  for (const o of [-0.72, 0.72]) {
    const k = gorbe([o, 16.5], [o + 1.8, 2.5], [7 + o, -5.2]);
    ecset(k, 0.3, R, 0.08, 0.2);
  }
  ecset(gorbe([0, 16.5], [1.8, 2.5], [7, -5.2]), 1.6, B, 0.3);
  // pajtapadló és a pajta előtti letaposott sáv
  c.globalCompositeOperation = 'lighter';
  for (let x = 3.0; x <= 11.0; x += 0.35) for (let z = -9.9; z <= -4.0; z += 0.35) ecset([[x, z], [x, z]], 0.45 + (z > -4.8 ? -0.15 : 0), R, 1);
  // kút körül kavics, a ház töve körül csepegő-sáv kaviccsal
  for (let a = 0; a < 6.3; a += 0.25) ecset([[-11 + Math.cos(a) * 1.15, 3 + Math.sin(a) * 1.15], [-11 + Math.cos(a) * 1.15, 3 + Math.sin(a) * 1.15]], 0.65, G, 1);
  ecset([[-12.6, -2.6], [-3.4, -2.6]], 0.35, G, 0.12, 0.6);
  ecset([[-11.5, 3], [-8.5, 0.5], [-7.8, -2.1]], 0.9, B, 0.3);
  // kerti asztal alatt és a padok előtt kopott
  ecset([[-9.4, 7.6], [-7.6, 7.2]], 1.5, B, 0.3); ecset([[-9.0, 7.5], [-8.0, 7.3]], 0.75, R, 0.2, 0.6);
  // a gyümölcsfák alatt hullott levél, árnyékban ritkább fű
  for (const [x, z] of [[-7, 5], [-2.5, 8.5], [4.5, 6.5]]) ecset([[x, z], [x + 0.3, z - 0.2]], 1.6, B, 0.3);
  return cv;
}

/** A maszk adatai (egyszer számol). */
function adat() {
  if (ADAT) return ADAT;
  const cv = rajzol();
  ADAT = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, D).data;
  TEX = new THREE.CanvasTexture(cv); TEX.colorSpace = THREE.NoColorSpace; TEX.minFilter = THREE.LinearMipmapLinearFilter; TEX.anisotropy = 8;
  TEX.wrapS = TEX.wrapT = THREE.ClampToEdgeWrapping; TEX.flipY = false;
  return ADAT;
}
/** A maszk textúrája a terep-shadernek, és a helye: (x0, z0, 1/w, 1/d). */
export function udvarTextura() { adat(); return { tex: TEX, hely: new THREE.Vector4(UDVAR.x0, UDVAR.z0, 1 / UDVAR.w, 1 / UDVAR.d) }; }
/** [föld, kavics, taposott] 0..1 a ponton (a maszkon kívül null). */
const OUT = [0, 0, 0];
export function udvarMaszk(x, z) {
  const i = Math.floor((x - UDVAR.x0) * UDVAR.px), j = Math.floor((z - UDVAR.z0) * UDVAR.px);
  if (i < 0 || j < 0 || i >= W || j >= D) return null;
  const d = adat(), o = (j * W + i) * 4;
  OUT[0] = d[o] / 255; OUT[1] = d[o + 1] / 255; OUT[2] = d[o + 2] / 255;
  return OUT;
}
