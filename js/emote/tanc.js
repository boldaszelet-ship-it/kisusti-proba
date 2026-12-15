// Kisüsti — tánc-rétegek futásidőben: a figura álló klipje fölé, a csontokra (szereplo.js Szereplo). Ugyanazt a
// két műveletet használja, mint a klipkészítő (szereplok/atvitel.js): „aim” (egy csont a gyereke felé mutasson) és
// „fordit” (forgatás figura-tengely körül). Az irányok figura-térben: +Z előre, +X a bal keze felé, +Y fel.
// A módosított csontokat a Szereplo._tiszta-ba írja, így a következő update visszaállítja őket (nem halmozódik).
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const qObj = new THREE.Quaternion(), qPar = new THREE.Quaternion(), qB = new THREE.Quaternion(), qD = new THREE.Quaternion();
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

function ment(sz, b) { if (!sz._tiszta.has(b)) sz._tiszta.set(b, b.quaternion.clone()); }
function vilagba(sz, b, qVilag) {
  b.parent.getWorldQuaternion(qPar).invert();
  b.quaternion.copy(qPar.multiply(qVilag));
  b.updateMatrixWorld(true);
}
/** A csont a gyereke felé mutató irányát a figura-térbeli `dir` felé forgatja, `w` súllyal. */
function aim(sz, bn, cn, dir, w) {
  if (w <= 1e-3) return;
  const b = sz.cs[bn], c = sz.cs[cn]; if (!b || !c) return;
  ment(sz, b);
  b.getWorldPosition(vA); c.getWorldPosition(vB);
  const cur = vB.sub(vA).normalize();
  vC.copy(dir).applyQuaternion(qObj);
  qD.setFromUnitVectors(cur, vC); qD.slerp(qB.identity(), 1 - w);
  b.getWorldQuaternion(qB);
  vilagba(sz, b, qD.multiply(qB));
}
/** Forgatás figura-tengely körül (fok). */
function fordit(sz, bn, tengely, fok, w = 1) {
  if (!fok || w <= 1e-3) return;
  const b = sz.cs[bn]; if (!b) return;
  ment(sz, b);
  vD.copy(tengely).applyQuaternion(qObj);
  qD.setFromAxisAngle(vD, THREE.MathUtils.degToRad(fok * w));
  b.getWorldQuaternion(qB);
  vilagba(sz, b, qD.multiply(qB));
}
const kar = (sz, o, felso, also, w) => { aim(sz, `UpperArm${o}`, `LowerArm${o}`, felso, w); aim(sz, `LowerArm${o}`, `Wrist${o}`, also, w); };
const lab = (sz, o, comb, labszar, w) => { aim(sz, `UpperLeg${o}`, `LowerLeg${o}`, comb, w); aim(sz, `LowerLeg${o}`, `Foot${o}`, labszar, w); };
/** Kétcsontos IK: a csukló a figura-térbeli `cel` pontba (a `csontRef` csont világhelyéhez képest), a könyök a `pole`
 *  irány felé. A célt a test csontjához köti, így a törzs ringása mellett is a csípőn marad a kéz. */
const iS = new THREE.Vector3(), iE = new THREE.Vector3(), iW = new THREE.Vector3(), iT = new THREE.Vector3(), iU = new THREE.Vector3(), iP = new THREE.Vector3();
function ik(sz, o, csontRef, cel, pole, w) {
  const ref = sz.cs[csontRef], f = sz.cs[`UpperArm${o}`], k = sz.cs[`LowerArm${o}`], cs = sz.cs[`Wrist${o}`];
  if (!ref || !f || !k || !cs || w <= 1e-3) return;
  f.getWorldPosition(iS); k.getWorldPosition(iE); cs.getWorldPosition(iW);
  const a = iS.distanceTo(iE), b = iE.distanceTo(iW);
  ref.getWorldPosition(iT).add(vD.copy(cel).applyQuaternion(qObj));
  iU.subVectors(iT, iS); const d = Math.min(iU.length(), (a + b) * 0.995); iU.normalize();
  iP.copy(pole).applyQuaternion(qObj); iP.addScaledVector(iU, -iP.dot(iU)).normalize();
  const cA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sA = Math.sqrt(1 - cA * cA);
  iE.copy(iS).addScaledVector(iU, a * cA).addScaledVector(iP, a * sA);   // a kívánt könyök
  iT.copy(iS).addScaledVector(iU, d);                                     // az elérhető csukló
  const inv = qPar.copy(qObj).invert();
  const fel = vA.subVectors(iE, iS).normalize().applyQuaternion(inv).clone(), al = vB.subVectors(iT, iE).normalize().applyQuaternion(inv).clone();
  kar(sz, o, fel, al, w);
}
const lagy = x => x * x * (3 - 2 * x);
/** 0→1→0 csúcs a ciklus [a, b] szakaszán */
const csucs = (f, a, b) => (f < a || f > b ? 0 : Math.sin((f - a) / (b - a) * Math.PI));

// csípőre tett kéz: a csukló a combtő fölött, kívül (a derék oldala), a könyök kifelé-hátra áll
const CSIP_CEL_L = new THREE.Vector3(0.075, 0.12, -0.01), CSIP_CEL_R = new THREE.Vector3(-0.075, 0.12, -0.01);
const CSIP_POLE_L = V(1, 0.1, -0.45), CSIP_POLE_R = V(-1, 0.1, -0.45);
const tmp = new THREE.Vector3();

/** Rétegek: (sz, t mp a tánc kezdete óta, w súly 0–1) → a figura objektumának függőleges eltolása (m). */
export const RETEGEK = {
  // csárdás: kéz a csípőn, 2 ütem/mp; a 2. és 4. ütemen térdemelés felváltva, minden ütemen kis rugózás, a törzs ring
  csardas(sz, t, w) {
    const ut = t * 2.2, f = (ut % 4) / 4;          // 4 ütemes ciklus
    const emR = csucs(f, 0.2, 0.48), emL = csucs(f, 0.7, 0.98);
    if (emR > 0.01) lab(sz, 'R', V(-0.08, -0.72 + emR * 0.3, 0.55 * emR + 0.1), V(0, -1, -0.35 * emR), w * lagy(emR));
    if (emL > 0.01) lab(sz, 'L', V(0.08, -0.72 + emL * 0.3, 0.55 * emL + 0.1), V(0, -1, -0.35 * emL), w * lagy(emL));
    const ring = Math.sin(ut * Math.PI / 2);
    fordit(sz, 'Abdomen', Z, ring * 6, w);
    fordit(sz, 'Chest', Y, ring * 9, w);
    fordit(sz, 'Chest', X, -5, w);
    fordit(sz, 'Head', Z, -ring * 7, w);
    // a karok a törzs után: a ringás már benne van a vállak helyzetében, a kéz a csípőn marad
    ik(sz, 'L', 'UpperLegL', CSIP_CEL_L, CSIP_POLE_L, w); ik(sz, 'R', 'UpperLegR', CSIP_CEL_R, CSIP_POLE_R, w);
    return -Math.abs(Math.sin(ut * Math.PI)) * 0.045 * w;
  },
  // mulatós: két kéz fenn, csuklóból integet; csípő jobbra-balra, fej bólint az ütemre
  mulatos(sz, t, w) {
    const ut = t * 2.0, s = Math.sin(ut * Math.PI), s2 = Math.sin(ut * Math.PI * 2);
    kar(sz, 'R', V(-0.45, 0.88, 0.12), tmp.set(-0.25 - 0.35 * s, 0.94, 0.1).normalize().clone(), w);
    kar(sz, 'L', V(0.45, 0.88, 0.12), tmp.set(0.25 - 0.35 * s, 0.94, 0.1).normalize().clone(), w);
    fordit(sz, 'Abdomen', Z, s * 10, w);
    fordit(sz, 'Chest', Z, -s * 6, w);
    fordit(sz, 'Chest', Y, s2 * 5, w);
    fordit(sz, 'Head', X, Math.max(0, s2) * 9, w);
    const tL = Math.max(0, s), tR = Math.max(0, -s);
    if (tR > 0.05) lab(sz, 'R', V(-0.12, -0.9, 0.35 * tR), V(0, -1, -0.25 * tR), w * tR);
    if (tL > 0.05) lab(sz, 'L', V(0.12, -0.9, 0.35 * tL), V(0, -1, -0.25 * tL), w * tL);
    return -Math.abs(s2) * 0.03 * w;
  },
  // kellék tartása (cigi, kupica): a jobb alkar előre-fel, a kéz a mellkas előtt; a többi a klipé
  tart(sz, t, w) {
    kar(sz, 'R', V(-0.18, -0.93, 0.25), V(0.15, 0.45, 0.88), w);
    return 0;
  },
};

/** Alkalmazza a réteget (a Szereplo.update után, abban a képkockában, amikor az frissített). Vissza: függőleges eltolás. */
export function retegAlkalmaz(sz, nev, t, w) {
  const f = RETEGEK[nev]; if (!f || sz._lepes !== 0) return 0;
  sz.obj.updateMatrixWorld(true);
  sz.obj.getWorldQuaternion(qObj);
  return f(sz, t, w);
}
