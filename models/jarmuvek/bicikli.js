// Kisüsti — a nagyapa biciklije (B menet, 2026-11-16): klasszikus falusi „csepel"-forma saját geometriával,
// kopott zöld váz, krómozott kormány, sárvédők, csomagtartó, fonott első kosár egy üveggel, csengő, dinamó-lámpa.
// A korábbi jarmu.js-beli modell utódja, a közös kopás-anyaggal és a jarmu.js modell-szerződésével.
import * as THREE from 'three';
import { kopott, vaszon, Epito, kerek, horgony, lekerekitett, lampaAnyag, hatsoAnyag, lampaVez } from './alap.js';

const KROM = kopott({ szin: 0xc9ccd0, rough: 0.28, metal: 0.85, rozsda: 0.3, rozsdaY: 0.6, szitt: 0.05, skala: 6 });
const BOR = kopott({ szin: 0x4a2f1c, rough: 0.6, szitt: 0.6, lepattog: 0.2, skala: 14 });
const GUMI = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9 });

export function bicikli() {
  const VAZ = kopott({ szin: 0x2d5e4a, rough: 0.42, metal: 0.25, lepattog: 0.4, rozsda: 0.35, rozsdaY: 0.5, sar: 0.45, sarY: 0.4, szitt: 0.5, skala: 5 });
  const test = new THREE.Group(); test.name = 'bicikli:test';
  const E = new Epito();
  const zE = 0.53, zH = -0.53, r = 0.34;
  const RW = [0, r, zH], BB = [0, 0.3, -0.06], ST = [0, 0.86, -0.22], HB = [0, 0.7, 0.41];
  E.cso(BB, ST, 0.019, VAZ); E.cso(BB, HB, 0.022, VAZ); E.cso([0, 0.82, -0.2], [0, 0.8, 0.38], 0.018, VAZ);
  E.cso(HB, [0, 0.88, 0.37], 0.024, VAZ);
  for (const x of [-0.05, 0.05]) { E.cso([x, r, zH], BB, 0.011, VAZ); E.cso([x, r, zH], [0, 0.84, -0.21], 0.011, VAZ); }
  // hátsó sárvédő, csomagtartó, nyereg, hajtómű, lánc, hátsó prizma
  E.add(new THREE.TorusGeometry(0.37, 0.028, 4, 20, Math.PI * 0.62), VAZ, RW, [0.25, Math.PI / 2, 0], [1, 1, 1.6]);
  E.cso([0, 0.84, -0.21], [0, 0.95, -0.24], 0.013, KROM);
  E.add(new THREE.SphereGeometry(0.1, 14, 10), BOR, [0, 0.98, -0.25], [0, 0, 0], [0.95, 0.38, 1.45]);
  for (const s of [-1, 1]) { E.add(new THREE.TorusGeometry(0.012, 0.004, 4, 10), KROM, [s * 0.05, 0.94, -0.36], [0, Math.PI / 2, 0]); }
  E.cso([-0.08, 0.78, -0.58], [0.08, 0.78, -0.58], 0.008, KROM); E.cso([-0.08, 0.78, -0.3], [-0.08, 0.78, -0.62], 0.008, KROM); E.cso([0.08, 0.78, -0.3], [0.08, 0.78, -0.62], 0.008, KROM);
  E.cso([-0.08, 0.78, -0.62], [-0.05, r, zH], 0.007, KROM); E.cso([0.08, 0.78, -0.62], [0.05, r, zH], 0.007, KROM);
  for (let i = 0; i < 4; i++) E.cso([-0.08, 0.782, -0.34 - i * 0.08], [0.08, 0.782, -0.34 - i * 0.08], 0.005, KROM);
  E.add(new THREE.TorusGeometry(0.1, 0.012, 6, 20), KROM, [0.06, 0.3, -0.06], [0, Math.PI / 2, 0]);
  E.cso([0.06, 0.4, -0.06], [0.06, 0.38, zH], 0.006, GUMI); E.cso([0.06, 0.2, -0.06], [0.06, 0.3, zH], 0.006, GUMI);
  E.add(lekerekitett(0.022, 0.11, 0.52, 0.01), VAZ, [0.075, 0.3, -0.3]);
  E.add(new THREE.BoxGeometry(0.05, 0.03, 0.01), new THREE.MeshStandardMaterial({ color: 0xb3261e, emissive: 0x400000 }), [0, 0.72, -0.64]);
  test.add(E.kesz('bicikli:vaz'));
  // hajtókar + pedálok (forog), kitámasztó
  const hajto = new THREE.Group(); hajto.position.set(...BB); test.add(hajto);
  const pedalok = {};   // a kerékpáros lábfeje ezekre kerül (szereplo.js kerékpár-IK); +x a bal oldal
  for (const s of [-1, 1]) {
    const kar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.025), KROM); kar.position.set(s * 0.09, s * 0.075, 0); hajto.add(kar);
    const ped = new THREE.Mesh(lekerekitett(0.1, 0.022, 0.06, 0.008), GUMI); ped.position.set(s * 0.14, s * 0.155, 0); hajto.add(ped);
    pedalok[s > 0 ? 'L' : 'R'] = ped;
  }
  const tamasz = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), KROM); tamasz.position.set(-0.1, 0.17, -0.12); tamasz.rotation.z = 0.5; test.add(tamasz);
  // kormány: villa, első kerék, sárvédő, kormányrúd, csengő, lámpa, fonott kosár üveggel
  const tengely = new THREE.Group(); tengely.position.set(0, 0.9, 0.36); test.add(tengely);
  const forgo = new THREE.Group(); tengely.add(forgo);
  const K = new Epito();
  const ax = [0, r - 0.9, zE - 0.36];
  for (const x of [-0.05, 0.05]) K.cso([x, ax[1], ax[2]], [0, -0.2, 0.05], 0.013, KROM);
  K.add(new THREE.TorusGeometry(0.36, 0.028, 4, 20, Math.PI * 0.62), VAZ, ax, [0.9, Math.PI / 2, 0], [1, 1, 1.6]);
  K.cso([0, 0, 0], [0, 0.16, -0.04], 0.014, KROM); K.cso([-0.3, 0.17, -0.12], [0.3, 0.17, -0.12], 0.012, KROM);
  K.cso([-0.3, 0.17, -0.12], [-0.36, 0.17, -0.22], 0.012, KROM); K.cso([0.3, 0.17, -0.12], [0.36, 0.17, -0.22], 0.012, KROM);
  for (const x of [-0.37, 0.37]) K.add(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 10), BOR, [x, 0.17, -0.26], [Math.PI / 2, 0, 0]);
  K.add(new THREE.SphereGeometry(0.028, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), KROM, [0.2, 0.19, -0.12]);
  K.add(new THREE.CylinderGeometry(0.045, 0.04, 0.07, 14), kopott({ szin: 0xe8dfc8, rough: 0.5, szitt: 0.4, skala: 20 }), [0, -0.14, 0.11], [Math.PI / 2, 0, 0]);
  const fonTex = vaszon(64, 64, (c) => { c.fillStyle = '#9a6e3c'; c.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 6) for (let x = 0; x < 64; x += 8) { c.fillStyle = (x / 8 + y / 6) % 2 ? '#c49456' : '#7a5228'; c.fillRect(x + ((y / 6) % 2) * 4, y, 6, 4); } }, { ismet: [2, 1] });
  const FON = kopott({ map: fonTex, rough: 0.9, oldal: THREE.DoubleSide, szitt: 0.3, skala: 10 });
  for (const [w, h, d, x, y, z] of [[0.36, 0.2, 0.01, 0, 0.06, 0.03], [0.36, 0.2, 0.01, 0, 0.06, 0.29], [0.01, 0.2, 0.26, -0.18, 0.06, 0.16], [0.01, 0.2, 0.26, 0.18, 0.06, 0.16], [0.36, 0.01, 0.26, 0, -0.04, 0.16]]) K.add(new THREE.BoxGeometry(w, h, d), FON, [x, y, z]);
  // az üveg a kosárban (zöld, címke nélkül), mellette egy újságba csomagolt kenyér
  const UVEG = new THREE.MeshStandardMaterial({ color: 0x2e5a36, roughness: 0.12, transparent: true, opacity: 0.85 });
  K.add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 14), UVEG, [0.07, 0.04, 0.16]); K.add(new THREE.CylinderGeometry(0.012, 0.03, 0.06, 12), UVEG, [0.07, 0.15, 0.16]);
  K.add(lekerekitett(0.16, 0.08, 0.1, 0.035), kopott({ szin: 0xcfc6ae, rough: 0.95, szitt: 0.6, skala: 30 }), [-0.07, 0.0, 0.15], [0, 0.3, 0]);
  // dinamós lámpa a kosár alatt, piros prizma a sárvédő végén (éjjel a dinamó a sebességgel együtt világít)
  const LAMPA = lampaAnyag(), HATSO = hatsoAnyag();
  K.add(new THREE.CylinderGeometry(0.032, 0.028, 0.07, 14), KROM, [0, -0.09, 0.33], [Math.PI / 2, 0, 0]);
  K.add(new THREE.CircleGeometry(0.029, 14), LAMPA, [0, -0.09, 0.366]);
  K.cso([0, -0.04, 0.29], [0, -0.09, 0.31], 0.006, KROM);
  { const pr = new THREE.Mesh(lekerekitett(0.06, 0.03, 0.012, 0.006), HATSO); pr.position.set(0, 0.62, -0.86); pr.rotation.set(-0.5, 0, 0); test.add(pr); }
  forgo.add(K.kesz('bicikli:kormany'));
  const fog = {};
  for (const [n, s] of [['L', 1], ['R', -1]]) { const h = horgony(n, [s * 0.37, 0.17, -0.26], { ujj: [0, -0.5, 1], hat: [s * 0.15, 1, 0.3] }, 0.019); forgo.add(h); fog[n] = h; }
  const fw = kerek({ r, szel: 0.05, kullok: 32, felni: KROM }), ft = new THREE.Group(); ft.position.set(...ax); ft.add(fw); forgo.add(ft);
  const hw = kerek({ r, szel: 0.05, kullok: 32, felni: KROM }), ht = new THREE.Group(); ht.position.set(...RW); ht.add(hw); test.add(ht);
  for (const w of [fw, hw]) w.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return {
    test, kerekek: [{ tarto: ft, w: fw, elso: true, x: 0, z: zE, r, nemKulso: true }, { tarto: ht, w: hw, elso: false, x: 0, z: zH, r, nemKulso: true }],
    kormany: { g: tengely, forgo, fogas: fog }, kormanyTipus: 'rud', fogas: fog, hajto, pedalok, tamasz, muszer: {},
    szem: [0, 1.62, -0.3], ules: [0, 0.98, -0.25],
    meret: { L: zE - zH, W: 0.2, hossz: 1.75, szel: 0.7, mag: 1.1 },
    festek: VAZ, ...lampaVez(LAMPA, HATSO),
    pont: { elso: [[0, 0.81, 0.73]], hatso: [[0, 0.62, -0.87]], kipufogo: null },
  };
}
