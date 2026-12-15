// Kisüsti — a Holtág-stég (2026-11-18): horgászhely a folyó nyugati partján, a Fő úttól 40 m-re délre, a falu keleti szélén.
// Gyalog a falu felől a gáton át, autóval a Fő útról a parkolóig (kavics) jön le az ember.
//
//   const H = epitHoltag(scene, V)   // egyszer, a renderer.compile ELŐTT
//   H.update(dt, ora, cam)            // képkockánként: köd, szitakötő, tavirózsa-ringás, béka, LOD
//   H.stegen(x, z)                    // a stég járható lapján vagy-e
//   H.dobohely(x, z)                  // a stég víz fölötti részén (innen lehet dobni)
//   H.BODE, H.STEG, H.PARKOLO         // helyek (a horgászat modul olvassa)
//
// Járhatóság: a terep.js PLATFORMOK tömbjébe kerül a stég (a talaj() ezt olvassa), a V.vizben pedig a stégen hamisat ad
// (burkoló, a többi hívó változatlan). Takarás: a csoport 330 m-en túl rejtve; a köd, a szitakötő és a tavirózsa 140 m-en
// belül él. Rajzhívás közelről: stég + bódé anyagonként 1 (Epito), nádas 2, tavirózsa 1, köd 1, szitakötő 2, tábla 2.
import * as THREE from 'three';
import { Epito } from './geo.js';
import { PLATFORMOK, vizszint } from './terep.js';
import { pbr, koszos } from '../grafika/anyagok.js';
import { szelesAnyag } from '../grafika/szel.js';
import { IDOJARAS } from '../grafika/idojaras.js';
import { EG_U } from './eg.js';
const KOD_ALAP = new THREE.Color(0xdfe6ea);

/** A hely. y: a stég lapja (a talaj a stég tövében). */
export const STEG = { x0: 368.8, x1: 383.6, z: 60, w: 1.8, fej: { x0: 380.4, z0: 56.4, z1: 63.6 }, y: -7.24 };
export const BODE = { x: 361.6, z: 66.2, ry: -Math.PI / 2 };          // a halőr bódéja: jegy, halfelvásárlás, hatóság
export const PARKOLO = { x: 357, z: 31, w: 11, d: 9 };
const TABLA = { x: 352.5, z: 24.2 };
const LATHATO = 330, KOZEL = 140;

const rnd = (() => { let s = 90211; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

function feliratTextura(sorok, w = 512, h = 256, hatter = '#e9e1c8', szin = '#2a2418') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = hatter; g.fillRect(0, 0, w, h);
  g.strokeStyle = szin; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = szin; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = sorok.length;
  sorok.forEach((s, i) => { const [t, px] = Array.isArray(s) ? s : [s, 48]; g.font = `bold ${px}px Georgia, serif`; g.fillText(t, w / 2, h * (i + 1) / (n + 1)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function kodTextura() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function epitHoltag(scene, V) {
  const grp = new THREE.Group(); grp.name = 'holtag';
  const kozel = new THREE.Group(); kozel.name = 'holtag:kozel'; grp.add(kozel);
  const viz = vizszint(STEG.z);
  const A = {
    deszka: koszos(pbr('Planks012', { meret: 1.6, szin: 0xa89478 }), { alapY: -1e4, szin: 0x3a3020, ero: 1.4 }),
    oszlop: pbr('Bark012', { meret: 0.8, szin: 0x8a7a68 }),
    bodeFal: koszos(pbr('PaintedWood009C', { meret: 1.4, szin: 0x7d9a7a }), { alapY: -1e4, szin: 0x30281c, ero: 1.1 }),
    teto: pbr('CorrugatedSteel005', { meret: 1.2, szin: 0x9a9490 }),
    kavics: pbr('Gravel023', { meret: 2.5, szin: 0xb0a898 }),
    vas: new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.6, metalness: 0.7 }),
    piros: new THREE.MeshStandardMaterial({ color: 0xa8281e, roughness: 0.7 }),
    vodor: new THREE.MeshStandardMaterial({ color: 0x46709a, roughness: 0.5 }),
    ablak: new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.15, metalness: 0.2 }),
  };
  // ---------------------------------------------------------------- stég (deszkák, oszlopok, korlát, létra)
  const E = new Epito(), y = STEG.y, hz = STEG.w / 2;
  const deszkaSor = (x0, x1, z0, z1, hossz) => {   // deszkák keresztben (z irányban), apró hézaggal és véletlen elhajlással
    for (let x = x0 + 0.08; x < x1 - 0.05; x += 0.165) {
      const dy = (rnd() - 0.5) * 0.012, ry = (rnd() - 0.5) * 0.02;
      E.doboz(A.deszka, x, y - 0.035 + dy, (z0 + z1) / 2, 0.15, 0.04, hossz * (0.98 + rnd() * 0.03), ry);
    }
  };
  deszkaSor(STEG.x0, STEG.fej.x0, STEG.z - hz, STEG.z + hz, STEG.w);
  deszkaSor(STEG.fej.x0, STEG.x1, STEG.fej.z0, STEG.fej.z1, STEG.fej.z1 - STEG.fej.z0);
  // hossztartók és cölöpök (le a mederbe)
  for (const z of [STEG.z - hz + 0.12, STEG.z + hz - 0.12]) E.doboz(A.oszlop, (STEG.x0 + STEG.fej.x0) / 2, y - 0.12, z, STEG.fej.x0 - STEG.x0, 0.14, 0.12);
  for (const z of [STEG.fej.z0 + 0.12, STEG.z - hz + 0.12, STEG.z + hz - 0.12, STEG.fej.z1 - 0.12]) E.doboz(A.oszlop, (STEG.fej.x0 + STEG.x1) / 2, y - 0.12, z, STEG.x1 - STEG.fej.x0, 0.14, 0.12);
  const colop = (x, z) => { const ya = Math.min(V.talaj(x, z), viz - 1.8); E.henger(A.oszlop, x, (y + ya) / 2, z, 0.09, 0.1, y - ya + 0.06, 8, rnd() * 3); };
  for (let x = STEG.x0 + 1.6; x < STEG.fej.x0; x += 2.4) { colop(x, STEG.z - hz + 0.1); colop(x, STEG.z + hz - 0.1); }
  for (const z of [STEG.fej.z0 + 0.15, STEG.z, STEG.fej.z1 - 0.15]) { colop(STEG.fej.x0 + 0.15, z); colop(STEG.x1 - 0.15, z); }
  // korlát a fej két oldalán (a végén nyitott: onnan dobsz), korlátoszlopok
  for (const z of [STEG.fej.z0 + 0.05, STEG.fej.z1 - 0.05]) {
    for (const x of [STEG.fej.x0 + 0.1, STEG.fej.x0 + 1.6, STEG.x1 - 0.1]) E.doboz(A.oszlop, x, y + 0.48, z, 0.08, 0.96, 0.08);
    E.doboz(A.oszlop, (STEG.fej.x0 + STEG.x1) / 2, y + 0.94, z, STEG.x1 - STEG.fej.x0, 0.07, 0.07);
  }
  // létra a víz felé, mentőöv a korláton, vödör és horgászszék a fejen
  for (const z of [STEG.z - 0.3, STEG.z + 0.3]) E.doboz(A.vas, STEG.x1 + 0.04, y - 0.7, z, 0.04, 1.5, 0.04);
  for (let k = 0; k < 4; k++) E.doboz(A.vas, STEG.x1 + 0.04, y - 0.2 - k * 0.34, STEG.z, 0.04, 0.03, 0.6);
  E.add(new THREE.TorusGeometry(0.34, 0.07, 8, 20), A.piros, STEG.fej.x0 + 0.9, y + 0.7, STEG.fej.z1 - 0.12);
  E.henger(A.vodor, STEG.fej.x0 + 0.6, y + 0.15, STEG.z - 1.9, 0.15, 0.12, 0.3, 14);
  // horgászszék (vászon, alumínium láb) — a társ ide ülhet
  const szek = (x, z, ry) => {
    for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) E.doboz(A.vas, x + a, y + 0.22, z + b, 0.025, 0.44, 0.025, ry);
    E.doboz(A.vodor, x, y + 0.44, z, 0.44, 0.03, 0.44, ry);
    E.doboz(A.vodor, x - 0.21, y + 0.68, z, 0.03, 0.46, 0.44, ry, 0, -0.18);
  };
  szek(STEG.fej.x0 + 0.9, STEG.fej.z0 + 1.0, 0);
  // ---------------------------------------------------------------- a halőr bódéja: „JEGY · HALFELVÁSÁRLÁS · HATÓSÁG”
  const bx = BODE.x, bz = BODE.z, by = V.talaj(bx, bz);
  E.doboz(A.oszlop, bx, by + 0.08, bz, 2.6, 0.16, 2.2);
  E.doboz(A.bodeFal, bx + 1.05, by + 1.15, bz, 0.08, 2.1, 2.2);           // hátfal (a víz felől)
  E.doboz(A.bodeFal, bx, by + 1.15, bz - 1.06, 2.2, 2.1, 0.08);
  E.doboz(A.bodeFal, bx, by + 1.15, bz + 1.06, 2.2, 2.1, 0.08);
  E.doboz(A.bodeFal, bx - 1.05, by + 0.55, bz, 0.08, 0.9, 2.2);           // elöl: pult-magasságig fal, fölötte ablak
  E.doboz(A.deszka, bx - 1.2, by + 1.02, bz, 0.34, 0.05, 2.0);            // pult
  E.doboz(A.bodeFal, bx - 1.05, by + 2.1, bz, 0.08, 0.2, 2.2);
  E.doboz(A.teto, bx - 0.1, by + 2.32, bz, 3.0, 0.05, 2.7, 0, 0, 0.12);
  E.doboz(A.ablak, bx + 1.0, by + 1.45, bz - 0.4, 0.02, 0.6, 0.6);
  // kavicsos parkoló és ösvény a parkolótól a bódéig (lapos sávok a talajon)
  const lap = (x, z, w, d, m, ry = 0) => { const h = V.talaj(x, z); E.doboz(m, x, h + 0.025, z, w, 0.05, d, ry, 0, 0, { arnyek: false }); };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = PARKOLO.x - PARKOLO.w / 3 + i * PARKOLO.w / 3, z = PARKOLO.z - PARKOLO.d / 3 + j * PARKOLO.d / 3; lap(x, z, PARKOLO.w / 3 + 0.05, PARKOLO.d / 3 + 0.05, A.kavics); }
  for (let t = 0; t <= 1.001; t += 1 / 9) {
    const x = THREE.MathUtils.lerp(PARKOLO.x + 2, BODE.x - 2.4, t), z = THREE.MathUtils.lerp(PARKOLO.z + 4.5, BODE.z - 1, t);
    lap(x, z, 1.4, 4.2, A.kavics, Math.atan2(BODE.x - 2.4 - PARKOLO.x - 2, BODE.z - 1 - PARKOLO.z - 4.5));
  }
  for (let t = 0; t <= 1.001; t += 1 / 3) { const x = THREE.MathUtils.lerp(BODE.x + 1.6, STEG.x0 - 0.2, t), z = THREE.MathUtils.lerp(BODE.z - 2, STEG.z, t); lap(x, z, 1.3, 2.9, A.kavics, Math.atan2(STEG.x0 - BODE.x - 1.8, STEG.z - BODE.z + 2)); }
  // tábla a Fő út szélén
  const th = V.talaj(TABLA.x, TABLA.z);
  E.henger(A.oszlop, TABLA.x, th + 0.9, TABLA.z, 0.05, 0.05, 1.8, 8);
  grp.add(E.epit('holtag:steg'));
  const tablaM = new THREE.MeshStandardMaterial({ map: feliratTextura([['HOLTÁG-STÉG', 66], ['horgászat · jegy a bódéban', 34], ['→ 40 m', 40]]), roughness: 0.8 });
  const tabla = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), tablaM);
  tabla.position.set(TABLA.x, th + 1.9, TABLA.z + 0.06); tabla.castShadow = true; grp.add(tabla);
  const bodeM = new THREE.MeshStandardMaterial({ map: feliratTextura([['HORGÁSZJEGY', 60], ['HALFELVÁSÁRLÁS', 50], ['HATÓSÁG', 50]], 512, 300, '#f1ead2', '#1f3a5a'), roughness: 0.8 });
  const bodeT = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), bodeM);
  bodeT.position.set(bx - 1.1, by + 2.62, bz); bodeT.rotation.y = -Math.PI / 2; grp.add(bodeT);

  // ---------------------------------------------------------------- nádas (szeles, példányosított)
  const nadPontok = [];
  const nadSav = (z0, z1, n) => {
    for (let i = 0; i < n; i++) {
      const z = z0 + rnd() * (z1 - z0), x = 369.2 + rnd() * 6.2;
      if (Math.abs(z - STEG.z) < 3.6 && x > 368) continue;     // a stég előtt szabad
      if (Math.hypot(x - BODE.x, z - BODE.z) < 4) continue;
      const h = Math.max(V.talaj(x, z), viz - 0.5);
      if (h < viz - 0.45) continue;
      nadPontok.push([x, h - 0.05, z, 0.75 + rnd() * 0.6, rnd() * Math.PI * 2]);
    }
  };
  nadSav(28, 56, 1150); nadSav(64, 104, 1500);
  const nadGeo = new THREE.ConeGeometry(0.012, 2.3, 4, 3, true); nadGeo.translate(0, 1.15, 0);
  const nadM = szelesAnyag(new THREE.MeshStandardMaterial({ color: 0x8c8a4a, roughness: 0.9, side: THREE.DoubleSide }), 0.06, 0.01);
  const bugaGeo = new THREE.CylinderGeometry(0.018, 0.016, 0.16, 5); bugaGeo.translate(0, 2.22, 0);
  const bugaM = szelesAnyag(new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 1 }), 0.06, 0.01);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  const nad = new THREE.InstancedMesh(nadGeo, nadM, nadPontok.length);
  const bugak = nadPontok.filter((_, i) => i % 5 === 0);
  const buga = new THREE.InstancedMesh(bugaGeo, bugaM, bugak.length);
  nadPontok.forEach((p, i) => { e.set((rnd() - 0.5) * 0.12, p[4], (rnd() - 0.5) * 0.12); q.setFromEuler(e); sc.setScalar(p[3]); m4.compose(pv.set(p[0], p[1], p[2]), q, sc); nad.setMatrixAt(i, m4); if (i % 5 === 0) buga.setMatrixAt(i / 5, m4); });
  nad.name = 'kis:nad'; buga.name = 'kis:buga'; nad.castShadow = false; nad.receiveShadow = true;
  for (const m of [nad, buga]) { m.computeBoundingSphere(); grp.add(m); }

  // ---------------------------------------------------------------- tavirózsa (ringó levelek a nádas előtt)
  const rozsaGeo = new THREE.CircleGeometry(0.22, 10, 0.3, Math.PI * 2 - 0.3); rozsaGeo.rotateX(-Math.PI / 2);
  const rozsaM = new THREE.MeshStandardMaterial({ color: 0x3f6a2e, roughness: 0.55 });
  const rozsak = [];
  for (let i = 0; i < 140; i++) {
    const z = 40 + rnd() * 52; if (Math.abs(z - STEG.z) < 4.5) continue;
    rozsak.push([374.4 + rnd() * 5.5, z, 0.6 + rnd() * 0.8, rnd() * 6.3]);
  }
  const rozsa = new THREE.InstancedMesh(rozsaGeo, rozsaM, rozsak.length);
  rozsa.name = 'holtag:rozsa'; rozsa.receiveShadow = true; kozel.add(rozsa);

  // ---------------------------------------------------------------- köd a víz fölött (lassan sodródó, lapos foltok)
  const kodM = new THREE.MeshBasicMaterial({ map: kodTextura(), transparent: true, depthWrite: false, opacity: 0.0, fog: true, color: 0xdfe6ea });
  const kodGeo = new THREE.PlaneGeometry(1, 1); kodGeo.rotateX(-Math.PI / 2);
  const KOD_N = 36, kod = new THREE.InstancedMesh(kodGeo, kodM, KOD_N);
  const kodok = Array.from({ length: KOD_N }, () => ({ x: 372 + rnd() * 24, z: 20 + rnd() * 90, s: 6 + rnd() * 9, y: 0.25 + rnd() * 0.9, v: 0.15 + rnd() * 0.25, f: rnd() * 6.3 }));
  kod.name = 'holtag:kod'; kod.renderOrder = 3; kod.frustumCulled = false; kozel.add(kod);

  // ---------------------------------------------------------------- szitakötők (test + szárnyak, két példányos háló)
  const SZK_N = 7;
  const testGeo = new THREE.CylinderGeometry(0.008, 0.005, 0.075, 5); testGeo.rotateX(Math.PI / 2);
  const szarnyGeo = new THREE.PlaneGeometry(0.11, 0.022); szarnyGeo.rotateX(-Math.PI / 2);
  const test = new THREE.InstancedMesh(testGeo, new THREE.MeshStandardMaterial({ color: 0x1f6f8c, roughness: 0.3, metalness: 0.4, emissive: 0x08222a }), SZK_N);
  const szarny = new THREE.InstancedMesh(szarnyGeo, new THREE.MeshBasicMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), SZK_N * 2);
  test.frustumCulled = szarny.frustumCulled = false; test.name = 'holtag:szitakoto';
  kozel.add(test, szarny);
  const szkk = Array.from({ length: SZK_N }, (_, i) => ({ cx: 371 + rnd() * 5, cz: i < 4 ? 42 + rnd() * 12 : 66 + rnd() * 20, r: 1.5 + rnd() * 3, f: rnd() * 6.3, w: 0.35 + rnd() * 0.4, ul: 0, x: 0, y: 0, z: 0, yaw: 0 }));

  scene.add(grp);
  // ---------------------------------------------------------------- járhatóság
  PLATFORMOK.push([STEG.x0, STEG.fej.x0 + 0.01, STEG.z - hz, STEG.z + hz, y], [STEG.fej.x0, STEG.x1, STEG.fej.z0, STEG.fej.z1, y]);
  const stegen = (x, z) => (x > STEG.x0 && x < STEG.fej.x0 + 0.01 && Math.abs(z - STEG.z) < hz) || (x >= STEG.fej.x0 && x < STEG.x1 && z > STEG.fej.z0 && z < STEG.fej.z1);
  const eredetiViz = V.vizben;
  V.vizben = (x, z) => (stegen(x, z) ? false : eredetiViz(x, z));
  V.utk?.obb?.(BODE.x + 0.1, BODE.z, 2.3, 2.3, 0);   // a bódé fala (a pult elé lehet állni)

  // ---------------------------------------------------------------- frame
  let t = 0, bekaT = 2;
  const H = {
    grp, STEG, BODE, PARKOLO, viz, stegen, vizben: eredetiViz,
    dobohely: (x, z) => stegen(x, z) && x > 375.5,
    bekaHang: null,   // (hang, pos) → a horgászat modul köti be
    update(dt, ora, cam) {
      t += dt;
      const d = Math.hypot(cam.x - 372, cam.z - STEG.z);
      grp.visible = d < LATHATO;
      kozel.visible = d < KOZEL;
      if (!kozel.visible) return;
      // tavirózsa: lassú ringás és forgás
      rozsak.forEach((r, i) => { e.set(Math.sin(t * 0.9 + r[3]) * 0.03, r[3] + Math.sin(t * 0.13 + i) * 0.05, Math.cos(t * 0.7 + r[3]) * 0.03); q.setFromEuler(e); sc.setScalar(r[2]); m4.compose(pv.set(r[0], viz + 0.012 + Math.sin(t * 1.1 + r[3]) * 0.006, r[1]), q, sc); rozsa.setMatrixAt(i, m4); });
      rozsa.instanceMatrix.needsUpdate = true;
      // köd: hajnalban, este és éjjel sűrű, ködös időben még sűrűbb; nappal elvékonyodik; esőben alig
      const napK = ora < 4.5 ? 0.7 : ora < 9 ? 1 - (ora - 4.5) / 4.5 * 0.75 : ora < 17.5 ? 0.18 : ora < 21 ? 0.25 + (ora - 17.5) / 3.5 * 0.55 : 0.8;
      const kodEro = Math.min(1, napK + (IDOJARAS.kod || 0) * 0.8) * (1 - 0.6 * (IDOJARAS.eso || 0));
      kodM.opacity = 0.16 + 0.5 * kodEro;
      // 2026-12-13 (MAX M2, „folyópart éjjel kiégett fehér csík”): a köd világítatlan (Basic) anyag volt fix, majdnem fehér
      // színnel — éjjel a sötét víz fölött világító fehér foltokként égett ki. A színe az ég horizontszínét követi (a köd
      // azt a fényt szórja, ami éri): nappal a régi fehér, éjjel holdfény-kékesszürke, alig a víz fölött.
      { const h = EG_U.hor.value, c = kodM.color; c.setRGB(Math.min(KOD_ALAP.r, h.r * 1.25), Math.min(KOD_ALAP.g, h.g * 1.25), Math.min(KOD_ALAP.b, h.b * 1.25)); }
      kodok.forEach((k, i) => {
        k.z += k.v * dt; if (k.z > 112) k.z = 18;
        const s = k.s * (1 + 0.15 * Math.sin(t * 0.2 + k.f));
        e.set(0, k.f + t * 0.02, 0); q.setFromEuler(e); sc.set(s, 1, s * 0.6);
        m4.compose(pv.set(k.x + Math.sin(t * 0.1 + k.f) * 1.5, viz + k.y * (0.6 + 0.4 * kodEro), k.z), q, sc); kod.setMatrixAt(i, m4);
      });
      kod.instanceMatrix.needsUpdate = true;
      // szitakötők: nappal, szárazban; cikázás, megállás a nád hegyén, újra
      const repul = ora > 7.5 && ora < 19.5 && (IDOJARAS.eso || 0) < 0.25;
      test.visible = szarny.visible = repul;
      if (repul) {
        szkk.forEach((s, i) => {
          s.ul -= dt;
          if (s.ul <= 0) {
            const a = t * s.w + s.f;
            const nx = s.cx + Math.cos(a) * s.r + Math.sin(a * 2.7) * 0.6, nz = s.cz + Math.sin(a * 1.3) * s.r, ny = viz + 0.9 + Math.sin(a * 3.1) * 0.35 + 0.3;
            s.yaw = Math.atan2(nx - s.x, nz - s.z) || s.yaw; s.x = nx; s.y = ny; s.z = nz;
            if (Math.random() < dt * 0.15) s.ul = 1.5 + Math.random() * 3;
          }
          q.setFromEuler(e.set(0, s.yaw, 0)); m4.compose(pv.set(s.x, s.y, s.z), q, sc.setScalar(1)); test.setMatrixAt(i, m4);
          const csap = s.ul > 0 ? 0.1 : Math.sin(t * 60 + i) * 0.5;
          for (const [k, o] of [[0, 0.018], [1, -0.012]]) {
            q.setFromEuler(e.set(csap * (k ? -1 : 1), s.yaw, 0)); m4.compose(pv.set(s.x + Math.sin(s.yaw) * o, s.y + 0.006, s.z + Math.cos(s.yaw) * o), q, sc.setScalar(1)); szarny.setMatrixAt(i * 2 + k, m4);
          }
        });
        test.instanceMatrix.needsUpdate = true; szarny.instanceMatrix.needsUpdate = true;
      }
      // béka: a nádasból, alkonyattól hajnalig és eső után sűrűbben
      bekaT -= dt;
      if (bekaT <= 0 && d < 70) {
        const est = ora > 18.5 || ora < 6;
        bekaT = (est ? 1.2 : 4.5) + Math.random() * (est ? 2.5 : 7) - (IDOJARAS.nedv || 0) * 1.5;
        const p = nadPontok[Math.floor(Math.random() * nadPontok.length)];
        H.bekaHang?.([p[0], viz + 0.1, p[2]], est);
      }
    },
  };
  return H;
}
