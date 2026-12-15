// Kisüsti — MZ-szerű kétütemű motorkerékpár saját geometriával (B menet, 2026-11-16), márkajel nélkül.
// Bordás henger, tágulókamrás kipufogó jobb oldalt, krómbetétes sötétpiros tank térdgumival, hosszú pad-ülés,
// lámpaházba épített km-óra, rugóstagok, láncvédő, kitámasztó. A kormány, a villa és az első kerék a ferde
// kormánytengely körül fordul. Koordináták: y = 0 talaj, +z előre. Vissza: a jarmu.js modell-szerződése.
import * as THREE from 'three';
import { kopott, Epito, kerek, muszer, horgony, lekerekitett, lampaAnyag, hatsoAnyag, lampaVez } from './alap.js';

const KROM = kopott({ szin: 0xcfd1d3, rough: 0.22, metal: 0.9, rozsda: 0.18, rozsdaY: 0.5, szitt: 0.05, skala: 5 });
const ALU = kopott({ szin: 0xa8a69f, rough: 0.55, metal: 0.6, sar: 0.55, sarY: 0.4, szitt: 0.2, skala: 6 });
const FEKETE = kopott({ szin: 0x1b1a19, rough: 0.6, metal: 0.2, lepattog: 0.2, rozsda: 0.25, sar: 0.5, sarY: 0.45, skala: 6 });
const GUMI = new THREE.MeshStandardMaterial({ color: 0x151413, roughness: 0.92 });
const MUBOR = kopott({ szin: 0x1e1d1c, rough: 0.55, szitt: 0.5, lepattog: 0.18, skala: 10 });
const KIPU = kopott({ szin: 0x3c3a37, rough: 0.45, metal: 0.7, rozsda: 0.3, rozsdaY: 0.35, szitt: 0.2, skala: 4 });

export function mz(o = {}) {
  const LAMPA = lampaAnyag(), HATSO = hatsoAnyag();
  const FESTEK = kopott({ patina: 0.6, dinamikus: true, szin: 0x7a1d17, rough: 0.38, metal: 0.1, lepattog: 0.3, rozsda: 0.3, rozsdaY: 0.5, sar: 0.5, sarY: 0.45, szitt: 0.55, skala: 3 });
  const test = new THREE.Group(); test.name = 'mz:test';
  const E = new Epito();
  const zE = 0.68, zH = -0.66, r = 0.31;
  // ---- váz: gerinccső, bölcső, hátsó segédváz
  const fej = [0, 0.9, 0.5];
  E.cso(fej, [0, 0.82, 0.05], 0.028, FEKETE); E.cso([0, 0.82, 0.05], [0, 0.78, -0.45], 0.024, FEKETE);
  E.cso([0, 0.84, 0.47], [0, 0.32, 0.3], 0.022, FEKETE); E.cso([0, 0.32, 0.3], [0, 0.24, -0.05], 0.022, FEKETE); E.cso([0, 0.24, -0.05], [0, 0.42, -0.36], 0.022, FEKETE);
  for (const s of [-1, 1]) { E.cso([s * 0.1, 0.78, -0.2], [s * 0.1, 0.8, -0.86], 0.014, FEKETE); E.cso([s * 0.09, 0.42, -0.3], [s * 0.1, 0.78, -0.55], 0.014, FEKETE); }
  E.add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), FEKETE, [0, 0.88, 0.52], [-0.47, 0, 0]);
  // ---- motor: forgattyúház, bordás henger, hengerfej, karburátor, gyertyapipa
  E.add(lekerekitett(0.24, 0.22, 0.34, 0.06), ALU, [0, 0.36, 0.04]);
  E.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20), ALU, [-0.13, 0.35, 0.06], [0, 0, Math.PI / 2]);
  E.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 18), ALU, [0.13, 0.36, -0.02], [0, 0, Math.PI / 2]);
  const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, 0));
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(0, 0.08 + i * 0.026, 0).applyQuaternion(hq);
    E.add(lekerekitett(0.17 - i * 0.004, 0.011, 0.15 - i * 0.003, 0.004, 1), ALU, [p.x, 0.43 + p.y, 0.14 + p.z], [0.42, 0, 0]);
  }
  E.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 16), ALU, [0, 0.55, 0.19], [0.42, 0, 0]);
  E.cso([0, 0.67, 0.25], [0, 0.73, 0.29], 0.012, GUMI);
  E.add(lekerekitett(0.07, 0.07, 0.08, 0.02), ALU, [-0.02, 0.53, -0.04]);
  E.add(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 14), FEKETE, [-0.02, 0.56, -0.11], [Math.PI / 2, 0, 0]);
  // ---- kipufogó: könyök előre-le, tágulókamra a jobb oldalon, hangtompító
  E.gorbe([[0, 0.5, 0.29], [0.04, 0.4, 0.34], [0.12, 0.27, 0.27], [0.16, 0.22, 0.12]], 0.022, KIPU, 16, 8);
  const kam = new THREE.LatheGeometry([[0.022, 0], [0.05, 0.1], [0.062, 0.24], [0.058, 0.34], [0.03, 0.46], [0.02, 0.5]].map(([a, b]) => new THREE.Vector2(a, b)), 18);
  E.add(kam, KIPU, [0.16, 0.22, 0.12], [-Math.PI / 2 - 0.08, 0, 0]);
  E.add(new THREE.CylinderGeometry(0.045, 0.04, 0.42, 16), KIPU, [0.16, 0.29, -0.55], [Math.PI / 2 - 0.2, 0, 0]);
  E.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), FEKETE, [0.16, 0.33, -0.765], [Math.PI / 2 - 0.2, 0, 0]);
  // ---- tank: krómbetét két oldalt, térdgumi, tanksapka
  E.add(new THREE.SphereGeometry(1, 28, 18), FESTEK, [0, 0.9, 0.22], [0.1, 0, 0], [0.155, 0.11, 0.27]);
  for (const s of [-1, 1]) {
    E.add(new THREE.SphereGeometry(1, 20, 12), KROM, [s * 0.075, 0.88, 0.24], [0.1, 0, 0], [0.09, 0.075, 0.19]);
    E.add(lekerekitett(0.02, 0.07, 0.11, 0.015), GUMI, [s * 0.14, 0.86, 0.07]);
    // oldaldoboz (akku, szerszám) a pad alatt
    E.add(lekerekitett(0.04, 0.17, 0.28, 0.03), FESTEK, [s * 0.13, 0.66, -0.22]);
  }
  E.add(new THREE.CylinderGeometry(0.03, 0.032, 0.02, 16), KROM, [0, 1.005, 0.25]);
  // ---- ülés: hosszú pad, kapaszkodószíj, krómszegély
  E.add(lekerekitett(0.25, 0.09, 0.74, 0.04), MUBOR, [0, 0.86, -0.33], [0.04, 0, 0]);
  E.add(new THREE.BoxGeometry(0.255, 0.012, 0.03), GUMI, [0, 0.905, -0.4]);
  E.add(new THREE.BoxGeometry(0.26, 0.014, 0.72), KROM, [0, 0.815, -0.33], [0.04, 0, 0]);
  // ---- hátsó sárvédő, lámpa, rendszámtartó, csomagtartó-fül
  E.add(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 22, 1, true, Math.PI * 0.95, Math.PI * 0.75), FESTEK, [0, r, zH], [0, 0, Math.PI / 2]);
  E.add(lekerekitett(0.11, 0.06, 0.06, 0.02), HATSO, [0, 0.74, -1.0]);
  E.add(new THREE.BoxGeometry(0.2, 0.13, 0.008), FEKETE, [0, 0.62, -1.03], [0.35, 0, 0]);
  E.add(new THREE.BoxGeometry(0.17, 0.1, 0.004), new THREE.MeshStandardMaterial({ color: 0xe6e1d2, roughness: 0.6 }), [0, 0.62, -1.036], [0.35, 0, 0]);
  // ---- csomagtartó egy gyümölcsösládával, benne két üveg (2026-11-28, 2. kör: a falusi motor sziluettje)
  if (!o.ures) {
    for (const s of [-1, 1]) { E.cso([s * 0.12, 0.84, -0.66], [s * 0.12, 0.88, -1.02], 0.008, KROM); E.cso([s * 0.12, 0.88, -1.02], [s * 0.1, 0.6, -0.98], 0.008, KROM); }
    for (const z of [-0.72, -0.86, -1.0]) E.add(new THREE.BoxGeometry(0.26, 0.012, 0.012), KROM, [0, 0.885, z]);
    const LADA = kopott({ szin: 0xa27a48, rough: 0.92, szitt: 0.6, lepattog: 0.1, sar: 0.35, sarY: 0.2, skala: 7 });
    const lw = 0.36, ld = 0.32, lz = -0.86, ly = 0.895;
    E.add(new THREE.BoxGeometry(lw, 0.012, ld), LADA, [0, ly + 0.006, lz]);
    for (const h of [0.03, 0.1, 0.17]) {
      for (const s of [-1, 1]) E.add(new THREE.BoxGeometry(0.01, 0.045, ld), LADA, [s * (lw / 2 - 0.005), ly + h + 0.02, lz]);
      for (const s of [-1, 1]) E.add(new THREE.BoxGeometry(lw, 0.045, 0.01), LADA, [0, ly + h + 0.02, lz + s * (ld / 2 - 0.005)]);
    }
    for (const [x, z] of [[-0.16, -0.72], [0.16, -0.72], [-0.16, -1.0], [0.16, -1.0]]) E.add(new THREE.BoxGeometry(0.025, 0.21, 0.025), LADA, [x, ly + 0.105, z]);
    const UVEGP = new THREE.MeshStandardMaterial({ color: 0x2c5a34, roughness: 0.15, metalness: 0.1 });
    for (const [x, z] of [[-0.07, -0.8], [0.06, -0.92]]) {
      E.add(new THREE.CylinderGeometry(0.04, 0.042, 0.2, 14), UVEGP, [x, ly + 0.11, z]);
      E.add(new THREE.CylinderGeometry(0.014, 0.034, 0.08, 12), UVEGP, [x, ly + 0.25, z]);
      E.add(new THREE.CylinderGeometry(0.016, 0.016, 0.025, 10), new THREE.MeshStandardMaterial({ color: 0xb8b0a0, roughness: 0.8 }), [x, ly + 0.3, z]);
    }
    // gumipók keresztben
    E.cso([-0.17, ly + 0.2, -0.7], [0.17, ly + 0.2, -1.02], 0.006, new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.7 }));
    E.cso([0.17, ly + 0.2, -0.7], [-0.17, ly + 0.2, -1.02], 0.006, new THREE.MeshStandardMaterial({ color: 0xb03a1e, roughness: 0.7 }));
  }
  // ---- rugóstagok (spirál), lengővilla, lánc + láncvédő
  for (const s of [-1, 1]) {
    E.cso([s * 0.1, 0.3, zH], [s * 0.1, 0.32, -0.05], 0.018, FEKETE);
    E.cso([s * 0.115, 0.32, zH + 0.06], [s * 0.115, 0.8, -0.45], 0.012, KROM);
    const sp = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 2 * 9; sp.push([s * 0.115 + Math.cos(a) * 0.026, 0.42 + t * 0.26 + Math.sin(a) * 0.0, zH + 0.11 + t * 0.12 + Math.sin(a) * 0.026]); }
    E.gorbe(sp, 0.0045, FESTEK, 240, 4);
  }
  E.add(lekerekitett(0.035, 0.08, 0.68, 0.02), FEKETE, [-0.13, 0.34, -0.31]);
  // ---- lábtartók, kitámasztó (külön, mert parkoláskor látszik)
  for (const s of [-1, 1]) E.add(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), GUMI, [s * 0.17, 0.3, -0.05], [0, 0, Math.PI / 2]);
  test.add(E.kesz('mz:test'));
  const tamasz = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.36, 8), FEKETE); tamasz.position.set(0.12, 0.16, -0.12); tamasz.rotation.z = 0.55; tamasz.castShadow = true; test.add(tamasz);

  // ---- kormány: ferde tengely (villa, első kerék, sárvédő, lámpaház, km-óra, kormányrúd, tükrök)
  const rake = 0.47, tengely = new THREE.Group(); tengely.position.set(...fej); tengely.rotation.x = -rake; test.add(tengely);
  const forgo = new THREE.Group(); tengely.add(forgo);
  const helyi = (x, y, z) => new THREE.Vector3(x - fej[0], y - fej[1], z - fej[2]).applyAxisAngle(new THREE.Vector3(1, 0, 0), rake);
  const K = new Epito();
  const tengelyP = helyi(0, r, zE);
  for (const s of [-1, 1]) {
    K.cso([s * 0.08, 0.06, 0], [s * 0.08, tengelyP.y + 0.18, tengelyP.z], 0.022, KROM);
    K.cso([s * 0.08, tengelyP.y + 0.2, tengelyP.z], [s * 0.08, tengelyP.y, tengelyP.z], 0.028, ALU);
  }
  K.add(lekerekitett(0.22, 0.04, 0.08, 0.015), KROM, [0, 0.06, 0]);
  K.add(lekerekitett(0.22, 0.035, 0.08, 0.015), KROM, [0, -0.08, 0]);
  K.add(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 20, 1, true, Math.PI * 0.1, Math.PI * 0.6), FESTEK, [0, tengelyP.y, tengelyP.z], [0, 0, Math.PI / 2]);
  // lámpaház, üveg, krómperem
  const lp = helyi(0, 0.86, 0.64);
  K.add(new THREE.CylinderGeometry(0.095, 0.085, 0.16, 24), FESTEK, [lp.x, lp.y, lp.z], [Math.PI / 2 + rake, 0, 0]);
  const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + rake, 0, 0));
  const elore = new THREE.Vector3(0, 0.08, 0).applyQuaternion(lq);
  K.add(new THREE.TorusGeometry(0.088, 0.012, 8, 28), KROM, [lp.x + elore.x, lp.y + elore.y, lp.z + elore.z], [rake, 0, 0]);
  K.add(new THREE.SphereGeometry(0.084, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), LAMPA, [lp.x + elore.x, lp.y + elore.y, lp.z + elore.z], [Math.PI / 2 + rake, 0, 0], [1, 0.3, 1]);
  // kormányrúd: hajlított cső, markolatok, karok, tükrök
  const rp = helyi(0, 1.0, 0.44);
  const rud = [[-0.34, 0.03, -0.1], [-0.24, 0.04, -0.06], [-0.12, 0, 0], [0.12, 0, 0], [0.24, 0.04, -0.06], [0.34, 0.03, -0.1]].map(([x, y, z]) => { const v = helyi(x, 1.0 + y, 0.44 + z); return [v.x, v.y, v.z]; });
  K.gorbe(rud, 0.011, KROM, 30, 8);
  K.cso([rp.x, rp.y - 0.01, rp.z], [0, 0.06, 0], 0.016, KROM);
  const fog = {};
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const a = new THREE.Vector3(...rud[s > 0 ? 5 : 0]), b = new THREE.Vector3(...rud[s > 0 ? 4 : 1]);
    const dir = a.clone().sub(b).normalize(), mid = a.clone().addScaledVector(dir, -0.055);
    K.cso(mid.clone().addScaledVector(dir, -0.065).toArray(), mid.clone().addScaledVector(dir, 0.065).toArray(), 0.017, GUMI, 12);
    // fék-/kuplungkar a markolat előtt
    const ki = helyi(0, 0, 1).sub(helyi(0, 0, 0)).normalize();
    K.cso(mid.clone().addScaledVector(dir, -0.07).addScaledVector(ki, 0.03).toArray(), mid.clone().addScaledVector(dir, 0.06).addScaledVector(ki, 0.06).toArray(), 0.006, ALU, 6);
    // tükör: szár és kerek fej
    const t0 = mid.clone().addScaledVector(dir, -0.09), t1 = t0.clone().add(helyi(s * 0.06, 1.22, 0.38).sub(helyi(0, 1.0, 0.44)));
    K.cso(t0.toArray(), t1.toArray(), 0.006, KROM, 6);
    K.add(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 18), KROM, t1.toArray(), [Math.PI / 2 + rake + 0.15, 0, 0]);
    // fogás-horgony: a kézfej előre-le markol, a kézhát fölfelé-hátra néz
    const ujj = helyi(0, -0.55, 1).sub(helyi(0, 0, 0)).normalize(), hat = helyi(s * 0.15, 1, 0.35).sub(helyi(0, 0, 0)).normalize();
    const h = horgony(n, mid.toArray(), { ujj: ujj.toArray(), hat: hat.toArray() }, 0.017); forgo.add(h); fog[n] = h;
  }
  forgo.add(K.kesz('mz:kormany'));
  // km-óra a lámpaház tetején, a vezető felé döntve
  const seb = muszer({ r: 0.04, max: 120, lepes: 20, felirat: 'km/h', piros: 100, seed: 23, lap: '#e8e0c8', szin: '#1b1a17' });
  const so = helyi(0, 0.965, 0.6); seb.g.position.copy(so); seb.g.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), rake).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2 + 0.7));
  forgo.add(seb.g);
  // első kerék a villában
  const fw = kerek({ r, szel: 0.085, kullok: 36, felni: KROM });
  const ft = new THREE.Group(); ft.position.copy(tengelyP); ft.rotation.x = rake; ft.add(fw); forgo.add(ft);
  const hw = kerek({ r, szel: 0.1, kullok: 36, felni: KROM });
  const ht = new THREE.Group(); ht.position.set(0, r, zH); ht.add(hw); test.add(ht);
  for (const w of [fw, hw]) w.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return {
    test, kerekek: [{ tarto: ft, w: fw, elso: true, kormanyzott: false, x: 0, z: zE, r, nemKulso: true }, { tarto: ht, w: hw, elso: false, x: 0, z: zH, r, nemKulso: true }],
    kormany: { g: tengely, forgo, fogas: fog }, kormanyTipus: 'rud', fogas: fog, muszer: { seb }, tamasz,
    szem: [0, 1.56, -0.16], ules: [0, 0.86, -0.3],
    meret: { L: zE - zH, W: 0.22, hossz: 2.05, szel: 0.75, mag: 1.15 },
    festek: FESTEK, ...lampaVez(LAMPA, HATSO),
    pont: { elso: [[0, 0.88, 0.74]], hatso: [[0, 0.74, -1.04]], kipufogo: [0.16, 0.34, -0.78] },
  };
}
