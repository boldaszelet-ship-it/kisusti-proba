// Kisüsti — a nagyobb térkép új része (2026-11-29, B lépés; tulajdonos: „nagyobb map is kell”). A régi térképtől nyugatra
// és északra: tanyavilág földutakkal (Tanyabokor, Szélső tanya, a déli tanya, a gémeskutas legelő), útszéli csárda a Fő út
// nyugati kereszteződésénél, az északi erdő (erdészlak, vadles a tisztáson), kilátó a gerinc tetején, és a Felső-holtág
// (a folyó levágott kanyarulata) stéggel, csónakkal, horgászkunyhóval.
// Minden statikus elem a ctx.statikus / ctx.szoro úton megy, így a streaming-buborék (stream.js) cellái magától veszik át.
// Saját véletlenforrás (rng): a régi régiók ctx.rnd-sorozata nem tolódik el.
import * as THREE from 'three';
import { haz, doboz, henger, tabla, pad, kerites } from './epulet.js';
import { parasztHaz, pajta, leckerites, kut } from './tanyahaz.js';
import { talaj, terepY, utTav, PLATFORMOK, RAMPAK, HOLTAG2_Y } from './terep.js';
import { vizAnyag } from './utak.js';
import { rng, HOLTAG2 } from './adat.js';
import { SZEL_GLSL, szelUniformok } from '../grafika/szel.js';
import { HELYEK } from '../../data/regions.js';

const FA = 0x6b4a30, SOTETFA = 0x4a3524, SZALMA = 0xc9ae6a, SZALMA2 = 0xb39858, KO = 0x8f877a, VAS = 0x3a3a3a;

/** Szénakazal (alföldi boglya), 2026-12-14 (MAX M2): a régi henger + kúp helyett (a Vasárnap 4 m-es közelijében sima,
 *  egyszínű sátornak hatott) rakott, kissé roskadt test: a fal a talpnál behúzva, derékban kihasasodik, a teteje lapos
 *  kupola, a csúcsából a kazalrúd áll ki; a sugár szögenként és magasságonként szabálytalan (kézzel rakott), az egész
 *  egy irányba megdőlt és a dőlés felőli oldalon lejjebb ült. Anyag: vásznon rajzolt szálas széna (több ezer rövid szál,
 *  alul nedves-sötét, fent szürkére fakult) színként és domborításként; a talpnál kihullott széna-kártyák (alfás szálak).
 *  Három változat (a geometriák megosztva), egy-egy anyag — az összevonásnál egy-két rajzhívás az egész tanyavilágra. */
let KAZAL_GEO = null, KAZAL_M = null, SZALKA_M = null, RUD_M = null;
function szenaVaszon(alfas) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = alfas ? 512 : 1024; const c = cv.getContext('2d'), R = rng(alfas ? 77 : 41), HH = cv.height;
  if (!alfas) {
    // a magasság szerinti tónus a vásznon, a v egyszer fut végig a kazal magasságán (ismétlődve csíkot adott; a csúcsszín
    // az összevonásnál elveszett — fekete kazal): alul nedves-sötét, derékban friss, a tetején szürkére fakult
    const gr = c.createLinearGradient(0, HH, 0, 0);
    gr.addColorStop(0, '#6a5634'); gr.addColorStop(0.12, '#a88c4e'); gr.addColorStop(0.45, '#bca05a'); gr.addColorStop(0.75, '#b29a64'); gr.addColorStop(1, '#a29a80');
    c.fillStyle = gr; c.fillRect(0, 0, 512, HH);
  } else c.clearRect(0, 0, 512, 512);
  const SZ = ['#d8bd72', '#c9a95a', '#a88a46', '#e6d08e', '#8c7440', '#b8a070', '#7a6a48'];
  for (let i = 0; i < (alfas ? 900 : 18000); i++) {
    const x = R() * 512, y = R() * HH, L = (alfas ? 60 : 10) + R() * (alfas ? 120 : 26), a = Math.PI / 2 + (R() - 0.5) * (alfas ? 1.4 : 0.9);
    c.strokeStyle = SZ[Math.floor(R() * SZ.length)]; c.globalAlpha = alfas ? 0.95 : 0.35 + R() * 0.5; c.lineWidth = alfas ? 1.6 + R() * 1.4 : 0.8 + R() * 1.6;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + (R() - 0.5) * 6, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
  }
  c.globalAlpha = 1;
  if (!alfas) for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(40,30,14,${0.08 + R() * 0.14})`; c.fillRect(R() * 512, R() * HH, 2 + R() * 10, 1 + R() * 3); }   // árnyékos rések
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.wrapT = alfas ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function kazalGeo(v) {
  const R = rng(311 + v * 97), SEG = 44, RING = 26, H = 4.05, lean = R() * Math.PI * 2, pos = [], uv = [], idx = [];
  const f1 = R() * 6, f2 = R() * 6, f3 = R() * 6;
  const prof = t => t < 0.06 ? 1.93 + t / 0.06 * 0.2 : t < 0.55 ? 2.13 + 0.1 * Math.sin((t - 0.06) / 0.49 * Math.PI) - (t - 0.06) * 0.25
    : Math.max(0.1, 2.01 * Math.pow(Math.cos((t - 0.55) / 0.45 * Math.PI / 2), 0.75));
  for (let j = 0; j <= RING; j++) {
    const t = j / RING;
    for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, kerek = Math.sin(a * 3 + f1 + t * 2.3) * 0.05 + Math.sin(a * 7 + f2 - t * 5) * 0.025 + Math.sin(a * 13 + f3 + t * 11) * 0.012;
      const r = prof(t) * (1 + kerek * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.15)))), dl = Math.cos(a - lean);
      const y = t * H - 0.22 * t * t * (1 + dl) * 0.5 - (t > 0.9 ? 0 : 0);
      pos.push(Math.cos(a) * r + Math.cos(lean) * 0.2 * t * t, y, Math.sin(a) * r + Math.sin(lean) * 0.2 * t * t);
      uv.push(i / SEG * 5, t);
    }
  }
  for (let j = 0; j < RING; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // a talpnál kihullott széna: függőleges, kifelé dőlő alfás kártyák a fal tövében
  const P = [], U = [], n = 46;
  for (let k = 0; k < n; k++) {
    const a = (k + R() * 0.8) / n * Math.PI * 2, r = 1.95 + R() * 0.25, w = 0.5 + R() * 0.5, h = 0.35 + R() * 0.35, tx = -Math.sin(a), tz = Math.cos(a), ki = 0.25 + R() * 0.35;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r, ox = Math.cos(a) * ki, oz = Math.sin(a) * ki, u0 = R() * 0.7;
    const p0 = [bx - tx * w / 2, -0.02, bz - tz * w / 2], p1 = [bx + tx * w / 2, -0.02, bz + tz * w / 2], p2 = [p1[0] + ox, h, p1[2] + oz], p3 = [p0[0] + ox, h, p0[2] + oz];
    P.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3); U.push(u0, 0, u0 + 0.3, 0, u0 + 0.3, 0.45, u0, 0, u0 + 0.3, 0.45, u0, 0.45);
  }
  const sz = new THREE.BufferGeometry(); sz.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sz.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sz.computeVertexNormals();
  const nn = sz.getAttribute('normal'); for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * 0.4, 0.9, nn.getZ(i) * 0.4);
  // a kazalrúd a csúcsból, a dőléssel együtt
  const rud = new THREE.CylinderGeometry(0.035, 0.05, 1.1, 6); rud.translate(Math.cos(lean) * 0.2, H - 0.05, Math.sin(lean) * 0.2);
  return { test: g, szalka: sz, rud };
}
function kazal(g, x, y, z, s = 1) {
  if (!KAZAL_GEO) {
    KAZAL_GEO = [0, 1, 2].map(kazalGeo);
    const t = szenaVaszon(false);
    KAZAL_M = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: 0.96, metalness: 0 }); KAZAL_M.name = 'szenakazal';
    RUD_M = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 });
    SZALKA_M = new THREE.MeshStandardMaterial({ map: szenaVaszon(true), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 }); SZALKA_M.name = 'szenaszal';
  }
  const v = KAZAL_GEO[Math.abs(Math.round(x * 3 + z * 7 + s * 11)) % 3], ry = (x * 1.7 + z * 2.3 + s * 5) % 6.28;
  for (const [geo, m, cs] of [[v.test, KAZAL_M, true], [v.szalka, SZALKA_M, false], [v.rud, RUD_M, true]]) {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z); me.scale.setScalar(s); me.rotation.y = ry; me.castShadow = cs; me.receiveShadow = true; g.add(me);
  }
}
/** A talaj legmélyebb pontja egy r sugarú körön (lejtőn a tárgy ide ül, hogy egyik oldala se lógjon a levegőben). */
function talajMin(x, z, r) {
  let m = talaj(x, z);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; m = Math.min(m, talaj(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
  return m;
}
/** Lovaskocsi (szekér) a földön, rúddal. */
function szeker(ctx, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, talajMin(x, z, 1.6) - 0.04, z); g.rotation.y = ry;
  doboz(g, 0, 0.95, 0, 1.4, 0.12, 3.6, FA);
  for (const s of [-1, 1]) doboz(g, s * 0.68, 1.22, 0, 0.06, 0.45, 3.6, SOTETFA);
  for (const [px, pz] of [[-0.78, -1.15], [0.78, -1.15], [-0.78, 1.2], [0.78, 1.2]]) { const w = henger(g, px, 0.6, pz, pz < 0 ? 0.5 : 0.6, 0.08, SOTETFA, 14); w.rotation.z = Math.PI / 2; }
  const r = doboz(g, 0, 0.55, -2.7, 0.1, 0.1, 2.2, FA); r.rotation.x = 0.35;
  ctx.statikus(g, 'kozep'); ctx.utk.obb(x, z, 1.6, 3.8, ry);
}
/** Góré (kukoricagóré): lécezett, lábakon álló tároló. */
function gore(ctx, x, z) {
  const g = new THREE.Group(); g.position.set(x, talaj(x, z), z);
  for (const [px, pz] of [[-0.8, -2], [0.8, -2], [-0.8, 2], [0.8, 2]]) henger(g, px, 0.4, pz, 0.12, 0.8, KO, 8);
  doboz(g, 0, 0.85, 0, 1.9, 0.1, 4.6, FA);
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) doboz(g, s * 0.88, 1.0 + k * 0.24, 0, 0.05, 0.09, 4.5, k % 2 ? FA : 0xa88c4e);
  for (const s of [-1, 1]) { const t = doboz(g, s * 0.55, 3.35, 0, 1.25, 0.06, 4.9, 0x8a5a3a); t.rotation.z = -s * 0.55; }
  ctx.statikus(g, 'kozep'); ctx.utk.box(x - 1.1, x + 1.1, z - 2.4, z + 2.4);
}
/** Egy tanya: parasztház, pajta, kút, léckerítés kapuval, kazlak, góré, gyümölcsfák. kapuOldal: 's' | 'n' | 'e' | 'w'. */
function tanya(ctx, R, x, z, kapuOldal = 's') {
  parasztHaz(ctx, { x: x - 5, z: z - 4, W: 8.4 + R() * 1.6, D: 5.4 });
  pajta(ctx, { x: x + 8, z: z - 5, W: 7.8, D: 5.2, y: talaj(x + 8, z - 5) });
  ctx.statikus(kut(ctx, x - 9, z + 6), 'kozep');
  const F = 16, kp = { s: [[x - F, z + F], [x - F, z - F], [x + F, z - F], [x + F, z + F], [x + 2.5, z + F]], n: [[x + F, z - F], [x + F, z + F], [x - F, z + F], [x - F, z - F], [x - 2.5, z - F]],
    e: [[x + F, z + F], [x - F, z + F], [x - F, z - F], [x + F, z - F], [x + F, z - 2.5]], w: [[x - F, z - F], [x + F, z - F], [x + F, z + F], [x - F, z + F], [x - F, z + 2.5]] }[kapuOldal];
  // 2026-12-14 (MAX M2): oldalanként külön tárgy, 4 m-es szakaszokra bontva — a leckerites() hevedere szakaszonként
  // vízszintes, a 32 m-es oldal egy darabban a lejtőn egyik végén a földbe vágott, a másikon a levegőben állt
  { const mag = Math.floor(R() * 100);
    for (let i = 0; i < kp.length - 1; i++) {
      const [ax, az] = kp[i], [bx, bz] = kp[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4)), pts = [];
      for (let j = 0; j <= n; j++) pts.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]);
      for (let j = 0; j < n; j++) leckerites(ctx, [pts[j], pts[j + 1]], { mag: mag + i * 17 + j });   // szakaszonként külön tárgy
    } }
  // a kazlak egyenként, a saját lábnyomuk legmélyebb pontjára ültetve (lejtőn a boglya alja nem lóghat ki)
  { const k1 = new THREE.Group(); k1.position.set(x + 10, talajMin(x + 10, z + 9, 2.1) - 0.08, z + 9); kazal(k1, 0, 0, 0, 0.9 + R() * 0.2); ctx.statikus(k1, 'kozep'); }
  if (R() < 0.7) { const k2 = new THREE.Group(); k2.position.set(x + 4, talajMin(x + 4, z + 11, 1.8) - 0.08, z + 11); kazal(k2, 0, 0, 0, 0.8); ctx.statikus(k2, 'kozep'); }
  ctx.utk.kor(x + 10, z + 9, 2.1); ctx.utk.kor(x + 4, z + 11, 1.8);
  gore(ctx, x - 12, z - 9);
  for (let i = 0; i < 4; i++) { const fx = x - 12 + i * 5.5 + R() * 2, fz = z + 21 + R() * 3; if (utTav(fx, fz) < 4) continue; ctx.szoro.add('nature-kit/tree_fat', fx, talaj(fx, fz) - 0.05, fz, 2.9 + R() * 0.6, R() * 6, { layer: 'fa' }); ctx.utk.kor(fx, fz, 0.3); }
  if (R() < 0.6) szeker(ctx, x + 2, z + 4, R() * 6);
}
// ---------------------------------------------------------------- lakott udvar (2026-12-13, MAX M2)
// A Tanyabokor és a déli tanya udvarán élnek: disznóól karámmal, lábakon álló tyúkól, kutyaház, ruhaszárító kötél
// (a ruhák a közös szélmezőben lengenek), gép (kistraktor a pajtában vagy eke), veteményes magaságyásokkal, farakás,
// hordók, vödrök. Az elemek a tanya() alaprajzának szabad sávjaiba kerülnek (a ház, a pajta, a kút, a kazlak, a góré
// és a szekér közé), helyi koordinátában (x, z = a tanya közepe). Az állatokat a fauna adja (vilag/fauna/helyek.js).
const FESTETT = { piros: 0x8e3424, kek: 0x3c5a78, zold: 0x4a6a3a };
let RUHA_M = null;
/** Ruhaszárító: két T-oszlop, két drót, rajta 5–7 ruhadarab (egy InstancedMesh; a szél a ruha alját lengeti). */
function ruhaszarito(ctx, R, x, z, ry) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  const L = 6.5;
  for (const s of [-1, 1]) { henger(g, s * L / 2, 1.1, 0, 0.05, 2.2, SOTETFA, 6); doboz(g, s * L / 2, 2.15, 0, 0.08, 0.08, 0.9, SOTETFA); }
  ctx.statikus(g, 'kozep'); ctx.utk.kor(...vilagbaT(x, z, ry, -L / 2, 0), 0.12); ctx.utk.kor(...vilagbaT(x, z, ry, L / 2, 0), 0.12);
  // a drót (vékony doboz), a ruhák: a felső élük a dróton, a geometria y = −h..0 (a szél a lefelé lógó részt viszi)
  for (const dz of [-0.3, 0.3]) doboz(g, 0, 2.12, dz, L, 0.012, 0.012, VAS);
  if (!RUHA_M) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => {
      szelUniformok(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SZEL_GLSL)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  { vec3 ip = instanceMatrix[3].xyz; float lo = max(-position.y, 0.0);
    vec3 dw = szelEltol(ip.xz, 1.0, 0.18, uSzelIdo) * lo * (1.0 + 0.35 * sin(uSzelIdo * 6.0 + ip.x * 3.0 + position.x * 4.0));
    dw.y = -abs(dw.y);
    transformed += transpose(mat3(instanceMatrix)) * dw; }
#endif`);
    };
    m.customProgramCacheKey = () => 'ruha-szel'; RUHA_M = m;
  }
  const db = 5 + Math.floor(R() * 3), geo = new THREE.PlaneGeometry(1, 1, 3, 3); geo.translate(0, -0.5, 0);
  const im = new THREE.InstancedMesh(geo, RUHA_M, db), m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), c = new THREE.Color();
  const SZINEK = [0xe8e4da, 0xd8dce4, 0x8a3a34, 0x4a6a8a, 0xc8b878, 0x6a7a5a, 0xe0c8c8];
  let lx = -L / 2 + 0.5;
  for (let i = 0; i < db; i++) {
    const w = 0.5 + R() * 0.7, h = 0.45 + R() * 0.6; lx += w / 2 + 0.1;
    if (lx + w / 2 > L / 2 - 0.2) { im.count = i; break; }
    const [wx, wz] = vilagbaT(0, 0, ry, lx, i % 2 ? 0.3 : -0.3);
    m4.compose(new THREE.Vector3(wx, 2.11, wz), q, new THREE.Vector3(w, h, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(SZINEK[Math.floor(R() * SZINEK.length)]));
    lx += w / 2;
  }
  im.castShadow = true; im.receiveShadow = true; im.name = 'ruhaszarito'; im.position.set(x, y, z); im.computeBoundingSphere();
  ctx.dinamikus(im);   // nem összevonható (példányháló, saját szél-shader)
}
const vilagbaT = (x, z, ry, lx, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; };
/** Disznóól: alacsony deszkaól félnyeregtetővel, előtte deszkakarám sárral és vályúval. */
function disznool(ctx, x, z) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z);
  const deszka = new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 0.95 });
  doboz(g, 0, 0.7, 0, 3.0, 1.4, 0.08, deszka); for (const s of [-1, 1]) doboz(g, s * 1.5, 0.65, 1.05, 0.08, 1.3, 2.1, deszka);
  doboz(g, 0.8, 0.55, 2.1, 1.4, 1.1, 0.08, deszka);   // elöl félig nyitott (a bejárat bal oldalt)
  const t = doboz(g, 0, 1.5, 1.05, 3.4, 0.05, 2.6, 0x6a4a36); t.rotation.x = 0.22;
  // karám: deszkapalánk a bejárat előtt, sár, vályú
  const kz0 = 2.2, kz1 = 5.0;
  for (const s of [-1, 1]) for (const yy of [0.3, 0.7]) doboz(g, s * 1.5, yy, (kz0 + kz1) / 2, 0.05, 0.16, kz1 - kz0, deszka);
  for (const yy of [0.3, 0.7]) doboz(g, 0, yy, kz1, 3.0, 0.16, 0.05, deszka);
  for (const [px, pz] of [[-1.5, kz1], [1.5, kz1], [-1.5, kz0 + 1.4], [1.5, kz0 + 1.4]]) henger(g, px, 0.45, pz, 0.06, 0.9, SOTETFA, 6);
  const sar = new THREE.Mesh(new THREE.CircleGeometry(1.4, 14), new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
  sar.rotation.x = -Math.PI / 2; sar.scale.set(1, 0.85, 1); sar.position.set(0, 0.03, 3.6); sar.receiveShadow = true; g.add(sar);
  doboz(g, 0.6, 0.15, 4.6, 1.4, 0.3, 0.4, 0x8a8478);
  ctx.statikus(g, 'kozep'); ctx.utk.box(x - 1.6, x + 1.6, z - 0.1, z + 5.1);
}
/** Lábakon álló tyúkól létrával. */
function tyukol(ctx, x, z, ry) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  for (const [px, pz] of [[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]]) henger(g, px, 0.4, pz, 0.05, 0.8, SOTETFA, 6);
  doboz(g, 0, 1.25, 0, 1.6, 0.9, 1.2, 0x7a5e40);
  const t = doboz(g, 0, 1.8, 0, 1.9, 0.05, 1.5, 0x5a5a56); t.rotation.x = -0.18;
  doboz(g, 0.3, 1.05, 0.61, 0.32, 0.4, 0.02, 0x161210);   // bebúvó
  const l = doboz(g, 0.3, 0.45, 1.05, 0.3, 0.04, 1.2, FA); l.rotation.x = 0.75;
  for (let k = 0; k < 4; k++) doboz(g, 0.3, 0.2 + k * 0.2, 0.75 + k * 0.17, 0.3, 0.03, 0.03, SOTETFA);
  ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 0.9);
}
/** Kutyaház nyeregtetővel, előtte a tál. */
function kutyahaz(ctx, x, z, ry) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  doboz(g, 0, 0.4, 0, 0.9, 0.8, 1.1, 0x7a5a3a);
  for (const s of [-1, 1]) { const t = doboz(g, s * 0.26, 0.95, 0, 0.62, 0.05, 1.25, 0x4a3a2e); t.rotation.z = -s * 0.62; }
  doboz(g, 0, 0.32, 0.56, 0.42, 0.5, 0.02, 0x100c0a);
  henger(g, 0.35, 0.04, 0.95, 0.13, 0.07, 0x5a6a7a, 10);
  ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 0.6);
}
/** Kistraktor (márkajel nélküli, kopott festésű): motorház, nagy hátsó kerék, ülés, kipufogó. */
function kistraktor(ctx, x, z, ry, szin) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  const fes = new THREE.MeshStandardMaterial({ color: szin, roughness: 0.55, metalness: 0.25 }), gumi = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9 });
  doboz(g, 0, 0.95, 0.6, 0.7, 0.6, 1.6, fes); doboz(g, 0, 0.8, -0.5, 0.8, 0.5, 0.9, fes);   // motorház, váz
  doboz(g, 0, 0.98, 1.42, 0.6, 0.45, 0.06, 0x2a2a2a);   // hűtőrács
  for (const s of [-1, 1]) {
    const h = henger(g, s * 0.68, 0.62, -0.55, 0.62, 0.34, gumi, 16); h.rotation.z = Math.PI / 2;
    const f = henger(g, s * 0.68, 0.62, -0.55, 0.36, 0.36, fes, 12); f.rotation.z = Math.PI / 2;
    const e = henger(g, s * 0.5, 0.36, 1.1, 0.36, 0.2, gumi, 14); e.rotation.z = Math.PI / 2;
    doboz(g, s * 0.68, 1.3, -0.55, 0.36, 0.05, 1.3, fes);   // sárvédő
  }
  doboz(g, 0, 1.25, -0.75, 0.5, 0.1, 0.45, 0x2a2420); doboz(g, 0, 1.5, -0.98, 0.5, 0.45, 0.08, 0x2a2420);   // ülés
  const k = henger(g, 0, 1.55, -0.25, 0.2, 0.03, 0x1c1c1c, 14); k.rotation.x = -0.9;    // kormány
  henger(g, 0.22, 1.6, 1.0, 0.04, 0.9, VAS, 8);                                      // kipufogó
  ctx.statikus(g, 'kozep'); ctx.utk.obb(x, z, 1.7, 3.0, ry);
}
/** Eke: gerendely, kormánylemez, két szarv — a pajta előtt a földön. */
function eke(ctx, x, z, ry) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  const r = doboz(g, 0, 0.55, 0, 0.12, 0.12, 2.6, FA); r.rotation.x = 0.18;
  const lem = doboz(g, 0.12, 0.2, -0.9, 0.06, 0.36, 0.7, 0x4a3a32); lem.rotation.y = 0.5;
  for (const s of [-1, 1]) { const sz = doboz(g, s * 0.25, 0.75, -1.3, 0.06, 0.06, 1.0, FA); sz.rotation.x = -0.6; }
  henger(g, 0, 0.25, 1.15, 0.25, 0.06, VAS, 12).rotation.z = Math.PI / 2;
  ctx.statikus(g, 'kozep'); ctx.utk.obb(x, z, 0.8, 2.8, ry);
}
/** Veteményes: 3 magaságyás (deszkakeret, föld), benne sorok (Kenney-növények példányban). */
function vetemenyes(ctx, R, x, z) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z);
  const fold = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 });
  const NOV = ['nature-kit/crops_leafsStageB', 'nature-kit/crop_carrot', 'nature-kit/crops_leafsStageA', 'nature-kit/crop_turnip', 'nature-kit/crop_pumpkin'];
  for (let k = 0; k < 3; k++) {
    const bx = (k - 1) * 1.7;
    doboz(g, bx, 0.12, 0, 1.1, 0.26, 4.2, 0x6a5038); doboz(g, bx, 0.255, 0, 1.0, 0.02, 4.1, fold);
    const kulcs = NOV[(k + Math.floor(R() * 5)) % NOV.length];
    for (let i = 0; i < 6; i++) for (const s of [-0.25, 0.25]) {
      const px = x + bx + s, pz = z - 1.75 + i * 0.7;
      ctx.szoro.add(kulcs, px, y + 0.26, pz, 1.4 + R() * 0.5, R() * 6, { layer: 'kis' });
    }
  }
  ctx.statikus(g, 'kozep');
}
/** Farakás hasábokból (a ház mellett). */
function farakasT(ctx, x, z, ry, n = 8) {
  const g = new THREE.Group(); g.position.set(x, talaj(x, z), z); g.rotation.y = ry;
  for (let r = 0; r < 4; r++) for (let k = 0; k < n; k++) { const c = henger(g, -n * 0.17 + k * 0.34, 0.17 + r * 0.31, 0, 0.15, 0.9, r % 2 ? 0x8a6a48 : 0x7a5a3c, 7); c.rotation.x = Math.PI / 2; }
  const t = doboz(g, 0, 1.45, 0, n * 0.34 + 0.4, 0.05, 1.2, 0x5a5a56); t.rotation.x = 0.1;
  ctx.statikus(g, 'kozep'); ctx.utk.obb(x, z, n * 0.34 + 0.2, 1.0, ry);
}
/** A lakott udvar a tanya() alaprajzára. o: { traktor: szín | null } */
function lakottUdvar(ctx, x, z, seed, o = {}) {
  const R = rng(seed);
  ruhaszarito(ctx, R, x - 10, z + 12.5, -0.12 + R() * 0.24);
  disznool(ctx, x + 11.5, z - 14.6);
  tyukol(ctx, x - 13.6, z + 1, Math.PI / 2);
  kutyahaz(ctx, x - 2.2, z + 9, 0.3);
  if (o.traktor) kistraktor(ctx, x + 8, z - 5.2, 0.1, o.traktor); else eke(ctx, x + 6.5, z + 1.2, 1.2);
  vetemenyes(ctx, R, x - 4.5, z - 11.5);
  farakasT(ctx, x + 2.2, z - 4.5, Math.PI / 2, 7);
  for (const [dx, dz, k, s] of [[-0.6, -0.4, 'survival-kit/barrel', 2.4], [12.6, 1.5, 'survival-kit/barrel', 2.4], [-8, 7.2, 'survival-kit/bucket', 2.2], [3, -3.2, 'survival-kit/box', 2.4]]) {
    ctx.szoro.add(k, x + dx, talaj(x + dx, z + dz), z + dz, s, R() * 6, { layer: 'kozep' }); ctx.utk.kor(x + dx, z + dz, 0.35);
  }
}
/** Pásztorkunyhó: kúpos nádtető a földig, deszkaajtó, előtte tűzrakóhely kőkörrel és bogrács-háromlábbal. */
function pasztorkunyho(ctx, x, z, ry) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  const nad = new THREE.MeshStandardMaterial({ color: 0x9a8656, roughness: 1 });
  henger(g, 0, 1.75, 0, 2.3, 3.5, nad, 14, 0.12);
  henger(g, 0, 3.65, 0, 0.25, 0.4, 0x7a6a44, 8, 0.05);
  doboz(g, 0, 0.85, 1.95, 0.85, 1.6, 0.5, 0x5a4230); doboz(g, 0, 0.8, 2.21, 0.62, 1.4, 0.03, 0x1a1410);
  // tűzrakóhely
  const t = new THREE.Group(); t.position.set(0, 0, 4.6); g.add(t);
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; doboz(t, Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55, 0.26, 0.2, 0.22, KO, a); }
  const par = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  par.rotation.x = -Math.PI / 2; par.position.y = 0.03; t.add(par);
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, l = henger(t, Math.cos(a) * 0.45, 0.7, Math.sin(a) * 0.45, 0.025, 1.5, SOTETFA, 5); l.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); }
  henger(t, 0, 0.55, 0, 0.26, 0.32, 0x222222, 12, 0.3);
  ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 2.2); ctx.utk.kor(...vilagbaT(x, z, ry, 0, 4.6), 0.7);
  // éjjel a parázs halvány, meleg fénye: a legelőn messziről a pásztor tanyája (olvasható célpont a sötétben)
  const [fx, fz] = vilagbaT(x, z, ry, 0, 4.6); ctx.lampa(fx, y + 0.6, fz, 7, 'falu');
}
/** Karám (fa korlát) a gémeskút mellett: a csorda éjszakai helye. */
function karam(ctx, x0, z0, x1, z1) {
  const szak = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0 + 5, z1], [x0, z1, x0, z0]];   // a déli oldalon 5 m-es kapu
  for (const [ax, az, bx, bz] of szak) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 3), ry = Math.atan2(bx - ax, bz - az);
    // mezőnként (oszlop + két rúd) külön tárgy: a rudak a két oszlop talajához dőlnek, a lábnyom egy 3 m-es szakasz
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(); g.name = 'karam';
      const px0 = ax + (bx - ax) * i / n, pz0 = az + (bz - az) * i / n, px1 = ax + (bx - ax) * (i + 1) / n, pz1 = az + (bz - az) * (i + 1) / n;
      const y0 = talaj(px0, pz0), y1 = talaj(px1, pz1), l = Math.hypot(px1 - px0, pz1 - pz0);
      // mindkét végén oszlop (a szomszéd mezővel közös helyen kettő áll, nem látszik): így a lejtőn lefelé eső vég sem lóg
      henger(g, px0, y0 + 0.6, pz0, 0.07, 1.3, SOTETFA, 6); henger(g, px1, y1 + 0.6, pz1, 0.07, 1.3, SOTETFA, 6);
      for (const yy of [0.55, 1.05]) { const r = doboz(g, (px0 + px1) / 2, (y0 + y1) / 2 + yy, (pz0 + pz1) / 2, 0.07, 0.09, l + 0.1, FA, ry); r.rotation.order = 'YXZ'; r.rotation.x = -Math.atan2(y1 - y0, l); }
      ctx.statikus(g, 'kozep');
    }
    ctx.utk.obb((ax + bx) / 2, (az + bz) / 2, 0.2, L, ry);
  }
}
/** Határbeli kazal-csoport (2–3 boglya) és egy szekér vagy magányos fa mellette. */
function hataribogja(ctx, R, x, z) {
  const n = 2 + Math.floor(R() * 2);
  for (let i = 0; i < n; i++) {
    const dx = i * 4.6 + R(), dz = (R() - 0.5) * 3, s = 0.85 + R() * 0.25, k = new THREE.Group();
    k.position.set(x + dx, talajMin(x + dx, z + dz, 2.1 * s) - 0.08, z + dz); kazal(k, 0, 0, 0, s); k.name = 'boglya';
    ctx.statikus(k, 'kozep'); ctx.utk.kor(x + dx, z + dz, 2.0);
  }
  if (R() < 0.5) szeker(ctx, x - 5, z + 3, R() * 6);
  else { const fx = x - 6, fz = z - 4; ctx.szoro.add('nature-kit/tree_fat', fx, talaj(fx, fz) - 0.05, fz, 3.2 + R() * 0.6, R() * 6, { layer: 'fa' }); ctx.utk.kor(fx, fz, 0.35); }
}
/** Gémeskút itatóvályúval (a puszta jele: messziről látszó, ferde gém). */
function gemeskut(ctx, x, z) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z);
  // a káva nyitott: kőpalást (kívül-belül), fa perem, bent sötét mélység (2026-12-12: eddig tömör henger fedéllel — a Kedd
  // vödre a kútból jön fel, a zsák a kútba esik)
  const ko = new THREE.MeshStandardMaterial({ color: KO, roughness: 0.95, side: THREE.DoubleSide });
  const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.9, 20, 1, true), ko); pal.position.y = 0.45; pal.castShadow = pal.receiveShadow = true; g.add(pal);
  const bel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.9, 20, 1, true), ko); bel.position.y = 0.45; g.add(bel);
  const perem = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 20), new THREE.MeshStandardMaterial({ color: FA, roughness: 0.85, side: THREE.DoubleSide }));
  perem.rotation.x = -Math.PI / 2; perem.position.y = 0.92; g.add(perem);
  const mely = new THREE.Mesh(new THREE.CircleGeometry(0.72, 20), new THREE.MeshBasicMaterial({ color: 0x0a0c0c })); mely.rotation.x = -Math.PI / 2; mely.position.y = 0.32; g.add(mely);
  // a gém: a csúcsa (az ostorfa) a káva fölött — az ágas ehhez igazodik (2026-12-12: eddig 2,3 m-rel a káva mellett lógott)
  const L = 10, a = 0.42, px = Math.cos(a) * (L / 2 + 1.2), py = 4.7;
  henger(g, px, 2.3, 0, 0.16, 4.6, SOTETFA, 8);                          // ágas
  for (const s of [-1, 1]) { const v = henger(g, px + s * 0.14, 4.75, 0, 0.07, 0.5, SOTETFA, 6); v.rotation.z = s * 0.35; }
  const D = L / 2 + 1.2, vy = py + Math.sin(a) * D;
  // a gém (a nehezékkel) és az ostorfa a vödörrel külön, mozgatható csoport ('gemeskut:gem', a forgáspontban): a küldetés
  // (kedd.js) userData.allit(szog)-gel billenti — a gém csúcsa lejjebb megy, az ostorfa függőlegesen követi
  const piv = new THREE.Group(); piv.name = 'gemeskut:gem'; piv.position.set(x + px, y + py, z);
  const kar = new THREE.Group(); piv.add(kar);
  const gem = henger(kar, -Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0, 0.09, L, FA, 8, 0.06); gem.rotation.z = Math.PI / 2 - a;
  doboz(kar, Math.cos(a) * 3.4, -Math.sin(a) * 3.4 - 0.25, 0, 0.5, 0.5, 0.5, KO);   // nehezék
  const ostor = new THREE.Group(); piv.add(ostor);
  henger(ostor, 0, -(vy - 1.2) / 2, 0, 0.04, vy - 1.2, SOTETFA, 6);       // ostorfa a vödörig
  const vod = henger(ostor, 0, -(vy - 1.05), 0, 0.17, 0.32, VAS, 10, 0.2);  // vödör
  const t0 = [-Math.cos(a) * D, Math.sin(a) * D];
  piv.userData = { ...piv.userData, ostor, vodor: vod, vodorY: -(vy - 1.05),
    allit: d => { kar.rotation.z = d; const c = Math.cos(d), sn = Math.sin(d); ostor.position.set(t0[0] * c - t0[1] * sn, t0[0] * sn + t0[1] * c, 0); } };
  piv.userData.allit(0);
  ctx.dinamikus(piv);
  doboz(g, 1.8, 0.35, 2.4, 4.4, 0.5, 0.8, FA); doboz(g, 1.8, 0.58, 2.4, 4.2, 0.06, 0.6, 0x4a5a5e);   // itatóvályú
  ctx.statikus(g, 'epulet'); ctx.utk.kor(x, z, 0.95); ctx.utk.kor(x + px, z, 0.25); ctx.utk.box(x - 0.4, x + 4, z + 1.95, z + 2.85);
}
/** Útszéli csárda a Fő út nyugati kereszteződésénél: nagy, tornácos ház, tábla, padok, kút, kocsibeálló. */
export function csarda(ctx, R) {
  const x = -612, z = -9;
  const H = haz(ctx, { x, z, ry: 0, nx: 6, nz: 3, stilus: { fal: 'meszel', teto: 'barna', fa: 'barna' }, tornac: 2.2, oromfa: true, ablakFeny: 1 });
  tabla(ctx, 'CSÁRDA', x, H.y + 3.0, z + H.D / 2 + 2.35, 0, 4.2, 0.8, { hatter: '#f2e6c8', szin: '#6a2a1a', keret: '#6a2a1a' });
  for (const dx of [-5, 3]) pad(ctx, x + dx, z + H.D / 2 + 4.2, Math.PI);
  ctx.statikus(kut(ctx, x + 11, z + 4), 'kozep');
  szeker(ctx, x - 13, z + 3, 0.3);
  // dűlőkereszt a kereszteződésben (kőtalapzat, kovácsoltvas kereszt)
  const k = new THREE.Group(), kx = -588, kz = 4; k.position.set(kx, talaj(kx, kz), kz);
  doboz(k, 0, 0.5, 0, 1.0, 1.0, 1.0, 0xbdb6a6); doboz(k, 0, 1.08, 0, 1.15, 0.16, 1.15, 0xa8a092);
  doboz(k, 0, 2.5, 0, 0.12, 2.7, 0.12, VAS); doboz(k, 0, 3.2, 0, 1.2, 0.1, 0.1, VAS);
  ctx.statikus(k, 'kozep'); ctx.utk.box(kx - 0.6, kx + 0.6, kz - 0.6, kz + 0.6);
  for (const [fx, fz] of [[-628, -24], [-598, -26], [-632, 2]]) { ctx.szoro.add('nature-kit/tree_oak', fx, talaj(fx, fz) - 0.05, fz, 4.8 + R(), R() * 6, { layer: 'fa' }); ctx.utk.kor(fx, fz, 0.45); }
}
/** Erdészlak: deszkaoromzatos ház, farakások, drótkerítés, tábla. */
export function erdeszlak(ctx, R) {
  const x = -722, z = -494;
  const H = haz(ctx, { x, z, ry: Math.PI / 2, nx: 3, nz: 2, stilus: { fal: 'okker', teto: 'barna', fa: 'zold' }, tornac: 1.6, oromfa: true, fa: true });
  const g = new THREE.Group(); g.position.set(x + 9, talaj(x + 9, z), z);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) { const c = henger(g, 0, 0.2 + r * 0.38, -3 + k * 0.75, 0.18, 2.2, r % 2 ? 0x8a6a48 : 0x7a5a3c, 8); c.rotation.x = Math.PI / 2; c.rotation.z = Math.PI / 2; }
  ctx.statikus(g, 'kozep'); ctx.utk.box(x + 7.8, x + 10.2, z - 3.4, z + 3.6);
  kerites(ctx, [[x - 12, z - 12], [x + 14, z - 12], [x + 14, z + 12], [x - 12, z + 12]], 'drot');
  tabla(ctx, 'ERDÉSZET', x + 7, talaj(x + 7, z + 13) + 1.5, z + 13, 0, 2.6, 0.55, { hatter: '#3d5a34', szin: '#f0ead8', keret: '#2a3a24' });
  { const s = new THREE.Group(); s.position.set(x + 7, talaj(x + 7, z + 13), z + 13); for (const dx of [-1.1, 1.1]) henger(s, dx, 0.7, 0, 0.05, 1.4, FA, 6); ctx.statikus(s, 'kozep'); }
  return H;
}
/** Vadles a tisztáson (magasles létrával), előtte szóró-etető és sózó. */
export function vadles(ctx) {
  const x = -590, z = -722, g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z);
  const P = 4.2;
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = henger(g, px * 1.05, P / 2, pz * 1.05, 0.09, P + 0.2, SOTETFA, 6); p.rotation.z = -px * 0.04; p.rotation.x = pz * 0.04; }
  doboz(g, 0, P, 0, 2.3, 0.1, 2.3, FA);
  for (const [w, d, ox, oz] of [[2.2, 0.06, 0, -1.1], [0.06, 2.2, -1.1, 0], [0.06, 2.2, 1.1, 0]]) doboz(g, ox, P + 0.75, oz, w, 1.5, d, 0x5e4630);
  doboz(g, 0, P + 0.45, 1.1, 2.2, 0.9, 0.06, 0x5e4630);   // elöl mellvéd, fölötte nyitott lőrés
  const t = doboz(g, 0, P + 1.75, 0.15, 2.6, 0.08, 2.8, 0x4a4f44); t.rotation.x = -0.12;
  for (const s of [-1, 1]) { const l = doboz(g, s * 0.32, P / 2, 2.0, 0.07, P + 0.6, 0.07, FA); l.rotation.x = -0.32; }
  for (let k = 0; k < 11; k++) { const ry = 0.3 + k * 0.38; doboz(g, 0, ry, 2.62 - ry * 0.33, 0.7, 0.05, 0.05, FA); }
  ctx.statikus(g, 'epulet'); ctx.utk.box(x - 1.3, x + 1.3, z - 1.3, z + 1.3);
  // szóró (etető) 25 m-re a tisztás közepén: négy láb, nyeregtető, alatta szénarács
  const e = new THREE.Group(), ex = -570, ez = -706; e.position.set(ex, talaj(ex, ez), ez);
  for (const [px, pz] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) henger(e, px, 1.1, pz, 0.08, 2.2, SOTETFA, 6);
  for (const s of [-1, 1]) { const r = doboz(e, 0, 2.35, s * 0.6, 3.0, 0.06, 1.4, 0x7a5a3c); r.rotation.x = s * 0.5; }
  doboz(e, 0, 1.0, 0, 2.2, 0.7, 0.9, SZALMA); doboz(e, 0, 0.6, 0, 2.4, 0.08, 1.1, FA);
  henger(e, 4, 0.6, 2, 0.12, 1.2, FA, 6); doboz(e, 4, 1.25, 2, 0.3, 0.12, 0.3, 0xe8e4dc);   // sózó
  ctx.statikus(e, 'kozep'); ctx.utk.box(ex - 1.4, ex + 1.4, ez - 1, ez + 1);
}
/** Kilátó a gerinc tetején: faoszlopos terasz 8 m-en (a környező erdő fölött), egyenes lépcső délre (járható: PLATFORMOK + RAMPAK). */
export function kilato(ctx) {
  const cx = -392, cz = -478, Hd = 8, x0 = cx - 2.4, x1 = cx + 2.4, z0 = cz - 2.4, z1 = cz + 2.4;
  const y0 = terepY(cx, cz), yd = y0 + Hd, sx0 = cx - 0.7, sx1 = cx + 0.7, sz0 = z1, sz1 = z1 + 16;
  const yl = terepY(cx, sz1);
  const g = new THREE.Group(); g.position.set(0, 0, 0);
  for (const px of [x0 + 0.15, x1 - 0.15]) for (const pz of [z0 + 0.15, z1 - 0.15]) henger(g, px, (terepY(px, pz) + yd + 3.2) / 2 - 0.3, pz, 0.14, yd + 3.2 - terepY(px, pz) + 0.6, SOTETFA, 8);
  doboz(g, cx, yd - 0.08, cz, x1 - x0 + 0.3, 0.16, z1 - z0 + 0.3, FA);
  // korlát (a lépcső felőli oldalon nyitva), merevítő keresztek, sátortető
  for (const [w, d, ox, oz] of [[x1 - x0, 0.08, 0, -2.4], [0.08, z1 - z0, -2.4, 0], [0.08, z1 - z0, 2.4, 0]]) { doboz(g, cx + ox, yd + 1.0, cz + oz, w, 0.08, d, FA); doboz(g, cx + ox, yd + 0.5, cz + oz, w, 0.05, d, FA); }
  for (const s of [-1, 1]) { doboz(g, cx + s * 1.6, yd + 1.0, z1, 1.6, 0.08, 0.08, FA); doboz(g, cx + s * 1.6, yd + 0.5, z1, 1.6, 0.05, 0.08, FA); }
  for (const s of [-1, 1]) for (const fz of [z0 + 0.15, z1 - 0.15]) { const b = doboz(g, cx, y0 + Hd * 0.45, fz, 0.07, Hd * 1.05, 0.07, FA); b.rotation.z = s * 0.62; }
  henger(g, cx, yd + 3.75, cz, 3.9, 1.3, 0x5a4030, 4, 0.05).rotation.y = Math.PI / 4;
  // lépcső: két pofafa, fokok, kétoldali korlát
  const L = Math.hypot(sz1 - sz0, yd - yl), a = Math.atan2(yd - yl, sz1 - sz0);
  for (const s of [-1, 1]) {
    const p = doboz(g, cx + s * 0.7, (yd + yl) / 2 - 0.15, (sz0 + sz1) / 2, 0.08, 0.3, L, FA); p.rotation.x = a;
    const k = doboz(g, cx + s * 0.75, (yd + yl) / 2 + 0.85, (sz0 + sz1) / 2, 0.06, 0.06, L, FA); k.rotation.x = a;
  }
  const n = Math.ceil((yd - yl) / 0.22);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; doboz(g, cx, yl + (yd - yl) * (1 - t), sz0 + (sz1 - sz0) * t, 1.36, 0.05, 0.3, FA); }
  ctx.statikus(g, 'epulet');
  PLATFORMOK.push([x0, x1, z0, z1, yd]);
  RAMPAK.push([sx0, sx1, sz0, sz1, yd, yl]);
  for (const px of [x0 + 0.15, x1 - 0.15]) for (const pz of [z0 + 0.15, z1 - 0.15]) ctx.utk.kor(px, pz, 0.2);
  tabla(ctx, 'KILÁTÓ', cx + 1.8, yl + 1.4, sz1 + 0.6, 0, 1.8, 0.45, { hatter: '#3d5a34', szin: '#f0ead8', keret: '#2a3a24' });
  { const s = new THREE.Group(); s.position.set(cx + 1.8, yl, sz1 + 0.6); for (const dx of [-0.75, 0.75]) henger(s, dx, 0.7, 0, 0.04, 1.4, FA, 6); ctx.statikus(s, 'kozep'); }
}
/** A Felső-holtág: vízfelület (sarló), nád, tavirózsa, stég, csónak, horgászkunyhó, tábla. */
export function holtag2(ctx, R) {
  const H = HOLTAG2, Y = HOLTAG2_Y, pos = [], uv = [], idx = [];
  const ri = H.R - H.w - 2.5, ro = H.R + H.w + 2.5, N = 64;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - H.A + 2 * H.A * i / N;
    for (const r of [ri, ro]) { const x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a); pos.push(x, Y, z); uv.push(x / 8, z / 8); }
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  // a két lekerekített vég: legyező a végpont körül
  for (const s of [-1, 1]) {
    const e = Math.PI + s * H.A, ex = H.cx + H.R * Math.cos(e), ez = H.cz + H.R * Math.sin(e), c = pos.length / 3;
    pos.push(ex, Y, ez); uv.push(ex / 8, ez / 8);
    for (let k = 0; k <= 12; k++) { const b = e + s * Math.PI / 2 - s * Math.PI * k / 12, r = H.w + 2.5, x = ex + r * Math.cos(b), z = ez + r * Math.sin(b); pos.push(x, Y, z); uv.push(x / 8, z / 8); }
    for (let k = 0; k < 12; k++) idx.push(c, c + 1 + k, c + 2 + k, c, c + 2 + k, c + 1 + k);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const viz = new THREE.Mesh(geo, vizAnyag); viz.name = 'holtag2'; viz.receiveShadow = true; ctx.scene.add(viz);
  // nád a part mentén (a stég előtere szabad), tavirózsa a csendes belső íven
  for (let i = 0; i < 260; i++) {
    const a = Math.PI - H.A - 0.08 + (2 * H.A + 0.16) * R(), side = R() < 0.5 ? -1 : 1, r = H.R + side * (H.w - 0.4 + R() * 2.2);
    const x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a);
    if (Math.abs(z - H.cz) < 6 && side > 0) continue;
    ctx.szoro.addKlaszter('nad', x, Math.max(terepY(x, z), Y) - 0.05, z, 0.9 + R() * 0.5, R() * 6);
  }
  for (let i = 0; i < 26; i++) { const a = Math.PI - H.A * 0.9 + 1.8 * H.A * R(), r = H.R + (R() - 0.5) * H.w, x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a); ctx.szoro.add('nature-kit/lily_large', x, Y + 0.02, z, 3, R() * 6, { layer: 'kis', shadow: false }); }
  // stég a nyugati partról (járható)
  const sz = H.cz, sx0 = H.cx - H.R - H.w - 5, sx1 = H.cx - H.R + 1.5, sy = Y + 0.55, g = new THREE.Group();
  doboz(g, (sx0 + sx1) / 2, sy - 0.06, sz, sx1 - sx0, 0.1, 1.9, 0x8a6e4e);
  for (let x = sx0 + 0.6; x < sx1; x += 2.2) for (const s of [-1, 1]) henger(g, x, sy - 1.3, sz + s * 0.85, 0.08, 2.6, SOTETFA, 6);
  doboz(g, sx1 - 0.4, sy + 0.25, sz + 0.6, 0.45, 0.06, 0.45, 0x2e5e3a); henger(g, sx1 - 0.4, sy + 0.12, sz + 0.6, 0.03, 0.25, VAS, 4);   // horgászszék
  ctx.statikus(g, 'kozep');
  PLATFORMOK.push([sx0, sx1, sz - 0.95, sz + 0.95, sy]);
  // csónak a stég mellett, félig kihúzva
  const c = new THREE.Group(), cx = sx1 - 4, cz = sz + 2.6; c.position.set(cx, Y + 0.12, cz); c.rotation.y = 0.12;
  doboz(c, 0, 0.12, 0, 4.2, 0.24, 1.2, 0x3e5f73); for (const s of [-1, 1]) doboz(c, 0, 0.34, s * 0.58, 4.2, 0.28, 0.06, 0x2f4a5a);
  for (const s of [-1, 1]) doboz(c, s * 2.08, 0.34, 0, 0.06, 0.28, 1.2, 0x2f4a5a);
  doboz(c, 0.4, 0.36, 0, 0.3, 0.05, 1.1, 0x8a6e4e);
  ctx.statikus(c, 'kozep');
  // horgászkunyhó a parton, tábla az út felől
  const kx = sx0 - 6, kz = sz - 7;
  haz(ctx, { x: kx, z: kz, ry: Math.PI / 2, nx: 2, nz: 1, stilus: { fal: 'barna', teto: 'pala', fa: 'barna' }, fa: true });
  tabla(ctx, 'FELSŐ-HOLTÁG', sx0 - 9, talaj(sx0 - 9, sz + 4) + 1.5, sz + 4, Math.PI / 2, 3.0, 0.6, { hatter: '#f2ead2', szin: '#24485a', keret: '#24485a' });
  { const s = new THREE.Group(); s.position.set(sx0 - 9, talaj(sx0 - 9, sz + 4), sz + 4); for (const dz of [-1.3, 1.3]) henger(s, 0, 0.75, dz, 0.05, 1.5, FA, 6); ctx.statikus(s, 'kozep'); }
  for (let i = 0; i < 14; i++) { const a = Math.PI - H.A + 2 * H.A * R(), r = H.R + H.w + 5 + R() * 6, x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a); if (utTav(x, z) < 5 || Math.abs(z - sz) < 10) continue; ctx.szoro.add('nature-kit/tree_fuz', x, talaj(x, z) - 0.05, z, 5.2 + R() * 1.8, R() * 6, { layer: 'fa' }); ctx.utk.kor(x, z, 0.45); }
}

export function epitTanyavilag(ctx) {
  const R = rng(2911);
  // Tanyabokor: három tanya a földút két oldalán
  tanya(ctx, R, -684, -184, 'e'); tanya(ctx, R, -614, -216, 'w'); tanya(ctx, R, -692, -242, 'e');
  tanya(ctx, R, -926, -250, 'e');   // a nyugati tanya, mellette a legelő gémeskúttal
  tanya(ctx, R, -884, 306, 'n');    // Szélső tanya
  tanya(ctx, R, -664, 318, 'n');    // a déli tanya
  gemeskut(ctx, -930, -160);
  // 2026-12-13 (MAX M2): a Tanyabokor negyedik tanyája (a dűlőút keleti oldalán, a napraforgótábla déli végénél), és a
  // lakott udvarok (a Szélső tanya nem: az a vasárnapi rejtek, elhagyott)
  tanya(ctx, R, -610, -174, 'w');
  lakottUdvar(ctx, -684, -184, 11, { traktor: FESTETT.piros });
  lakottUdvar(ctx, -614, -216, 12);
  lakottUdvar(ctx, -692, -242, 13, { traktor: FESTETT.kek });
  lakottUdvar(ctx, -610, -174, 14);
  lakottUdvar(ctx, -926, -250, 15, { traktor: FESTETT.zold });
  lakottUdvar(ctx, -664, 318, 16);
  // a gémeskutas legelő: pásztorkunyhó tűzrakóhellyel, karám a csordának, második itató
  pasztorkunyho(ctx, -948, -138, 2.6);
  karam(ctx, -968, -200, -944, -178);
  { const g = new THREE.Group(), x = -922, z = -150; g.position.set(x, talaj(x, z), z); g.rotation.y = 0.9;
    doboz(g, 0, 0.35, 0, 4.2, 0.5, 0.8, FA); doboz(g, 0, 0.58, 0, 4.0, 0.06, 0.6, 0x4a5a5e); ctx.statikus(g, 'kozep'); ctx.utk.obb(x, z, 0.9, 4.3, 0.9); }
  // a határ sűrítése: boglyák, szekerek, magányos fák a tanyák közti táblák szélén
  { const RB = rng(7731);
    for (const [bx, bz] of [[-720, -140], [-585, -250], [-700, -300], [-760, -210], [-880, -200], [-620, 270], [-700, 350], [-600, 340], [-820, 340], [-560, -170]])
      if (!ctx.utk.inside(bx, bz, 4) && utTav(bx, bz) > 6) hataribogja(ctx, RB, bx, bz); }
  // v9 MAX (TERV-MAX.md): a csárda, az erdészlak, a vadles, a kilátó és a Felső-holtág a napok saját fájljába költözött
  // (vilag/nap_szerda.js, nap_szombat.js, nap_vasarnap.js): az a nap építi, amelyik játszik ott; a régi függvények itt maradnak
  for (const h of HELYEK) ctx.horgony('hely:' + h.id, h.pos[0], h.pos[1], null, { tipus: 'hely', nev: h.nev });
  return { helyek: HELYEK.length };
}
