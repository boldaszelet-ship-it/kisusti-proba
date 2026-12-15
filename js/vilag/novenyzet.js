// Kisüsti — növényzet és táj: erdők, fasorok, gyümölcsösök, kukoricás tömbök, bálák, fűcsomók, virágok.
// Minden ismétlődő elem InstancedMesh cellánként (Szoro), távolság szerint rejtve.
import * as THREE from 'three';
import { talaj, felulet, beepitett, utTav, vizben, terepY } from './terep.js';
import { F, BOUNDS, RIVER, PARC_ANG, parcella, hash2, fbm, SZAKASZOK, SZAKASZOK_MIND, segDist, rng } from './adat.js';
import { szelesAnyag } from '../grafika/szel.js';
import { pbr } from '../grafika/anyagok.js';
import { doboz, henger } from './epulet.js';
import { TEREP_BELSO, ERDOK, NAPRAFORGO, napraforgoban, KUKORICAS, kukoricasban, beepitett as beepitettT, holtag2Ben } from './terep.js';

const N = n => 'nature-kit/' + n;
const LOMB = ['tree_default', 'tree_oak', 'tree_default_dark', 'tree_oak_dark'];
const NYAR = ['tree_tall', 'tree_thin'];
// 2026-11-28 (fafajonként saját sziluett, erdo5.js MAP): alföldi erdő = akác és tölgy vegyesen

/** Kifejezett erdők és ligetek: a terep.js-ben (a horhosfal színe is ebből tudja, hol erdő van), innen újra kiadva. */
export { ERDOK };

/** Erdősávok a régiók között [ax, az, bx, bz] (a régióközpontok: tanya 0;0, falu 230;20, Felvég 230;−190,
 *  Szőlőhegy −170;−230, major −270;140, kisváros 530;270). Mindegyik kb. félúton áll két régió között. */
export const ERDOSAVOK = [
  [112, -250, 118, 240],      // tanya | falu
  [-118, 40, -150, 300],      // tanya | major
  [-20, -78, -250, -60],      // tanya | Szőlőhegy (a hegyi út kapun megy át)
  [140, -104, 330, -96],      // falu | Felvég
  [-40, 128, 330, 150],       // déli szántók: a tanyáról és a faluból dél felé
  [350, -60, 352, 420],       // a folyó nyugati partja: falu | kisváros
  [300, -300, 330, -130],     // Felvég | keleti dombok
  // 2026-11-29 (nagyobb térkép, B): a tanyavilág „szobái”
  [-760, -120, -780, 220],    // Tanyabokor | Szélső tanya
  [-520, 60, -520, 260],      // csárda | major
  [-980, -60, -760, -90],     // a gémeskutas legelő déli széle
  [60, -470, 160, -640],      // az északi dűlő | Felső-holtág
];

/** Fák és táj szórása a teljes térképen. */
export function epitNovenyzet(ctx) {
  const R = ctx.rnd, S = ctx.szoro;
  const tilos = (x, z, pad = 2) =>
    beepitett(x, z, pad) || utTav(x, z) < 3 + pad || vizben(x, z) || Math.abs(x - RIVER.x) < RIVER.width / 2 + 3 || ctx.utk.inside(x, z, pad) || napraforgoban(x, z, pad) || kukoricasban(x, z, pad);
  const fa = (key, x, z, s, layer = 'fa', shadow = true) => {
    const y = talaj(x, z) - 0.05;
    const tint = new THREE.Color().setHSL(0.2 + (R() - 0.5) * 0.1, 0.3, 0.82 + R() * 0.16);
    S.add(N(key), x, y, z, s, R() * 6.28, { layer, shadow, color: tint.getHex() });
  };
  let nFa = 0;
  // alföldi erdő: akác és tölgy vegyesen (az akác világosabb, csomós koronája megtöri a tölgyek egyforma tömegét)
  const erdei = () => R() < 0.5 ? 'tree_akac' : LOMB[Math.floor(R() * LOMB.length)];
  // 1. kifejezett erdők (szabálytalan szél: zajjal ritkítva)
  for (const [cx, cz, w, d, step] of ERDOK) {
    for (let x = cx - w / 2; x < cx + w / 2; x += step) for (let z = cz - d / 2; z < cz + d / 2; z += step) {
      const px = x + (R() - 0.5) * step * 0.9, pz = z + (R() - 0.5) * step * 0.9;
      const ex = Math.min(px - (cx - w / 2), cx + w / 2 - px, pz - (cz - d / 2), cz + d / 2 - pz);
      if (ex < 12 * fbm(px * 0.05, pz * 0.05)) continue;
      if (tilos(px, pz, 1)) continue;
      fa(erdei(), px, pz, 4.2 + R() * 2.2); nFa++;
    }
  }
  // 2. parcellás erdők és a táblák szélén bokorsor / nyárfasor
  const B = BOUNDS;
  for (let x = B.x0 + 4; x < B.x1; x += 9) for (let z = B.z0 + 4; z < B.z1; z += 9) {
    const px = x + (R() - 0.5) * 7, pz = z + (R() - 0.5) * 7;
    if (tilos(px, pz, 3)) continue;
    const k = felulet(px, pz);
    if (k === F.ERDO) { fa(erdei(), px, pz, 4 + R() * 2.4); nFa++; }
  }
  // mezsgyék: a parcellahatárok egy részén fasor vagy bokorsor
  const C = Math.cos(PARC_ANG), Sn = Math.sin(PARC_ANG);
  for (let i = Math.floor((B.x0 - 200) / 46); i < (B.x1 + 200) / 46; i++) {
    const h = hash2(i, 99); if (h > 0.32) continue;
    const u = i * 46, nyar = h < 0.12;
    for (let v = -700; v < 700; v += nyar ? 6.5 : 4.5) {
      const px = u * C - v * Sn, pz = u * Sn + v * C;
      if (px < B.x0 || px > B.x1 || pz < B.z0 || pz > B.z1) continue;
      if (tilos(px, pz, 4) || fbm(px * 0.02, pz * 0.02 + i) < 0.42) continue;
      if (nyar) { fa(NYAR[Math.floor(R() * 2)], px + (R() - 0.5), pz, 5.5 + R() * 1.6); nFa++; }
      else if (R() < 0.6) S.add(N(R() < 0.5 ? 'plant_bushLarge' : 'plant_bushDetailed'), px, talaj(px, pz) - 0.1, pz, 5 + R() * 3, R() * 6, { layer: 'bokor', color: 0xd8e0c0 });
      else { fa(R() < 0.5 ? 'tree_akac' : 'tree_small', px, pz, 3.6 + R() * 1.6); nFa++; }
    }
  }
  // 3. fasorok az utak mentén a falvakon kívül (2026-11-28): szakaszonként egy fasor-fajta — diófasor (ritkás, kerek
  // koronák), jegenyesor (sűrű, szabályos, a két oldalon egymással szemben: az alföldi út messziről látszó jele) vagy
  // vegyes akác-tölgy sor
  SZAKASZOK.forEach((Sg, si) => {
    const L = Math.hypot(Sg.bx - Sg.ax, Sg.bz - Sg.az), ux = (Sg.bx - Sg.ax) / L, uz = (Sg.bz - Sg.az) / L;
    const h = hash2(si, 31), fajta = h < 0.35 ? 'dio' : h < 0.62 ? 'jegenye' : 'vegyes';
    // a Fő és a régi út mentén a fa az árkon túl áll (domborzat.js arokSuly)
    for (const side of [-1, 1]) for (let s = 4; s < L; s += fajta === 'jegenye' ? 7.5 + R() * 1.0 : 13 + R() * 9) {
      const off = Sg.w / 2 + (Sg.tipus === 'fold' ? 0 : 4.2) + (fajta === 'jegenye' ? 2.6 : 3.2 + R() * 1.5), px = Sg.ax + ux * s - uz * off * side, pz = Sg.az + uz * s + ux * off * side;
      if (tilos(px, pz, 0.5) || R() < (fajta === 'jegenye' ? 0.08 : 0.3)) continue;
      if (fajta === 'dio') fa('tree_dio', px, pz, 4.4 + R() * 1.4);
      else if (fajta === 'jegenye') fa('tree_nyar', px, pz, 6.2 + R() * 1.2);
      else fa(R() < 0.55 ? 'tree_akac' : 'tree_oak', px, pz, 4.2 + R() * 1.8);
      nFa++;
    }
  });
  // 3b. erdősávok (akácos szélfogók) a régiók között (2026-11-24, látótáv-átalakítás): a tájat „szobákra” bontják
  // (alföldi szélfogó fasorok), és közelről is van mit nézni. Az utak
  // keresztezésénél a tilos() hagy kaput, a fbm-zaj pedig ritkítja, hogy ne legyen vonalzóval húzva.
  let nSav = 0;
  for (const [ax, az, bx, bz] of ERDOSAVOK) {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = 0; s < L; s += 4.2) for (const sor of [-6, 0, 6]) {
      const px = ax + ux * s - uz * (sor + (R() - 0.5) * 3), pz = az + uz * s + ux * (sor + (R() - 0.5) * 3);
      if (tilos(px, pz, 2) || fbm(px * 0.03, pz * 0.03) < 0.3) continue;
      if (sor !== 0 && R() < 0.45) S.add(N(R() < 0.5 ? 'plant_bushLarge' : 'plant_bushDetailed'), px, talaj(px, pz) - 0.1, pz, 4.5 + R() * 3, R() * 6, { layer: 'bokor', color: 0xd0dab8 });
      else { fa(R() < 0.7 ? 'tree_akac' : LOMB[Math.floor(R() * LOMB.length)], px, pz, 4.4 + R() * 2.4); nSav++; }
    }
  }
  nFa += nSav;
  // 3c. fűz a folyóparton (2026-11-28): a part mindkét oldalán, csoportokban (fbm-zaj ritkítja), a stég és a part menti
  // utak szabadon maradnak. A víztől 13,5–18 m-re áll (a tilos() folyó-sávja itt túl széles volna).
  let nFuz = 0;
  for (let z = B.z0 + 10; z < B.z1 - 10; z += 7 + R() * 5) for (const side of [-1, 1]) {
    const px = RIVER.x + side * (RIVER.width / 2 + 2.5 + R() * 4.5), pz = z + (R() - 0.5) * 4;
    if (fbm(px * 0.025, pz * 0.025) < 0.3 || vizben(px, pz) || beepitett(px, pz, 3) || utTav(px, pz) < 5 || ctx.utk.inside(px, pz, 2)) continue;
    if (side < 0 && Math.abs(pz - 60) < 16) continue;   // a Holtág-stég és a bódé előtere
    fa('tree_fuz', px, pz, 5.2 + R() * 1.8); nFuz++;
  }
  nFa += nFuz;
  // 4. a játéktér széle: sűrű erdőgyűrű (a köd mögött a horizont)
  const ring = (x, z) => { if (!vizben(x, z) && Math.abs(x - RIVER.x) > 16) { fa(erdei(), x, z, 5 + R() * 3, 'fa', false); nFa++; } };
  for (let x = B.x0 - 120; x < B.x1 + 120; x += 10) for (const z0 of [B.z0 - 20, B.z1 + 20]) for (let k = 0; k < 4; k++) ring(x + R() * 8, z0 + (z0 < 0 ? -1 : 1) * k * 22 + R() * 10);
  for (let z = B.z0 - 100; z < B.z1 + 100; z += 10) for (const x0 of [B.x0 - 20, B.x1 + 20]) for (let k = 0; k < 4; k++) ring(x0 + (x0 < 0 ? -1 : 1) * k * 22 + R() * 10, z + R() * 8);

  // 5. kukoricás: a tábla egy tömb (oldalán szárak, tetején lomb), a széleken valódi tövek
  const tomb = kukoricaTombok(ctx);
  // 6. bálák a tarlón
  let nBala = 0;
  for (let x = B.x0; x < B.x1; x += 23) for (let z = B.z0; z < B.z1; z += 23) {
    const px = x + R() * 18, pz = z + R() * 18;
    if (felulet(px, pz) !== F.TARLO || tilos(px, pz, 3) || R() < 0.55) continue;
    S.addGeo('bala', balaGeo(), px, talaj(px, pz) + 0.62, pz, 1, R() * 6, { layer: 'kozep', rz: 0 }); nBala++;
  }
  // 7. fűcsomók, virágok, kövek (közelre, csoportokban): réten, mezsgyén, az utak szélén, a falvakban
  let nKis = 0;
  // (2026-11-24: 6,5 → 5 m-es rács és kevesebb kihagyás — a rövidebb látótáv keretét a közeli aljnövényzetre költjük)
  for (let x = B.x0; x < B.x1; x += 5) for (let z = B.z0; z < B.z1; z += 5) {
    const px = x + R() * 5, pz = z + R() * 5, k = felulet(px, pz);
    if (k !== F.FU && k !== F.RET && k !== F.PADKA && k !== F.ERDO) continue;
    if (R() < 0.2 || vizben(px, pz) || ctx.utk.inside(px, pz, 0.4) || utTav(px, pz) < 0.6 || talaj(px, pz) - terepY(px, pz) > 0.2) continue;
    const r = R();
    if (r >= 0.86 && r < 0.93) S.add('nature-kit/plant_bush', px, talaj(px, pz) - 0.05, pz, 3 + R() * 1.5, R() * 6.28);   // fa5-bokor (erdo5.js)
    S.addKlaszter(r < 0.42 ? 'fu' : r < 0.7 ? 'fu2' : r < 0.86 ? 'virag' : 'bokor', px, talaj(px, pz) - 0.04, pz, 0.85 + R() * 0.4, R() * 6.28); nKis++;
  }
  const nf = napraforgoTabla(ctx), hh = horhos(ctx), kk = kukoricaTabla(ctx);
  return { fak: nFa, bala: nBala, kis: nKis, kukorica: tomb, kukoricaTo: kk, napraforgo: nf, horhos: hh };
}

let BALA = null;
function balaGeo() {
  if (BALA) return BALA;
  const geo = new THREE.CylinderGeometry(0.62, 0.62, 1.2, 16, 1); geo.rotateZ(Math.PI / 2);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#c9ae6a'; c.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 900; i++) { c.strokeStyle = `rgba(${120 + Math.random() * 100},${100 + Math.random() * 70},40,0.5)`; c.beginPath(); const x = Math.random() * 128, y = Math.random() * 64; c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 6, y + 6); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  BALA = [{ geo, mat: new THREE.MeshStandardMaterial({ map: t, roughness: 1 }) }];
  return BALA;
}

// ---------------------------------------------------------------- kukoricás
function kukoricaTex() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
  c.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 46; i++) {
    const x = i * 5.6 + Math.random() * 3, top = 4 + Math.random() * 18;
    c.strokeStyle = `rgb(${110 + Math.random() * 30},${130 + Math.random() * 30},${50 + Math.random() * 20})`; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, 128); c.lineTo(x + (Math.random() - 0.5) * 3, top); c.stroke();
    for (let k = 0; k < 6; k++) {
      const y = top + 10 + k * 16 + Math.random() * 6, d = Math.random() < 0.5 ? -1 : 1, L = 10 + Math.random() * 12;
      c.strokeStyle = `rgb(${120 + Math.random() * 50},${140 + Math.random() * 30},${50 + Math.random() * 25})`; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + d * L * 0.6, y - 6, x + d * L, y + 4); c.stroke();
    }
    if (Math.random() < 0.6) { c.fillStyle = '#d8c070'; c.fillRect(x - 1, top - 4, 3, 6); }   // címer
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** A kukoricatáblák: a parcellán belüli téglalap, oldalai alfa-maszkos szár-textúrával, teteje lombos.
 *  Csak a 380 m-en belüli táblák kapnak tömböt (a távolabbiakat a terep színe adja). */
function kukoricaTombok(ctx) {
  const tex = kukoricaTex();
  const sideM = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  const topM = new THREE.MeshStandardMaterial({ color: 0x7d8a3c, roughness: 0.95 });
  const C = Math.cos(PARC_ANG), Sn = Math.sin(PARC_ANG);
  const seen = new Set(); let n = 0;
  const H = 2.3;
  const sides = [], tops = [];
  for (let x = BOUNDS.x0; x < BOUNDS.x1; x += 20) for (let z = BOUNDS.z0; z < BOUNDS.z1; z += 20) {
    const p = parcella(x, z); if (p.tipus !== F.KUKORICA) continue;
    const key = p.i + ':' + p.j; if (seen.has(key)) continue; seen.add(key);
    // a tábla belső téglalapja (u, v sávban), a tiltott részek miatt lépésenként építjük: 6 m-es szeletek
    const u0 = p.i * 46 + 2.4, u1 = (p.i + 1) * 46 - 2.4;
    const h = hash2(p.i, 7), v0 = (p.j - h) * 150 + 2.4, v1 = (p.j + 1 - h) * 150 - 2.4;
    const step = 6;
    let run = null;
    const flush = () => {
      if (!run) return;
      const [a, b] = run; run = null;
      // a téglalap sarkai (u0..u1 × a..b)
      const pt = (u, v) => [u * C - v * Sn, u * Sn + v * C];
      const P = [pt(u0, a), pt(u1, a), pt(u1, b), pt(u0, b)];
      for (let k = 0; k < 4; k++) { const A = P[k], Bp = P[(k + 1) % 4]; sides.push(fal(A, Bp, H)); }
      tops.push(teteje(P, H)); n++;
    };
    for (let v = v0; v < v1; v += step) {
      let ok = true;
      for (const uu of [u0, (u0 + u1) / 2, u1]) for (const vv of [v, v + step]) {
        const px = uu * C - vv * Sn, pz = uu * Sn + vv * C;
        if (px < BOUNDS.x0 + 10 || px > BOUNDS.x1 - 10 || pz < BOUNDS.z0 + 10 || pz > BOUNDS.z1 - 10 || beepitett(px, pz, 6) || utTav(px, pz) < 4 || Math.abs(px - RIVER.x) < 20 || napraforgoban(px, pz, 4) || kukoricasban(px, pz, 4)
          // 2026-12-14 (MAX M2): a Felső-holtág medre és partja nem tábla (a tömb a mederbe lógott: a képeslapon a víz helyén
          // olajzöld lap állt)
          || holtag2Ben(px, pz, 14)) ok = false;
      }
      if (ok) { if (!run) run = [v, v + step]; else run[1] = v + step; } else flush();
    }
    flush();
  }
  // 2026-12-14 (MAX M2): a Tanyabokor kukoricása (terep.js KUKORICAS) már nem tömb (a 2,3 m-en lebegő olajzöld
  // tetőlap a képeslapon üres síknak hatott, és az üldözés terében a játékos fal mellett futott): valódi tövek,
  // lásd kukoricaTabla()
  if (!sides.length) return 0;
  const sg = mergeQuads(sides), tg = mergeQuads(tops);
  const a = new THREE.Mesh(sg, sideM), b = new THREE.Mesh(tg, topM);
  a.castShadow = true; b.castShadow = false;   // v5b: a tető (egy háló az egész térképre) ne menjen át az árnyékmeneten a.receiveShadow = b.receiveShadow = true;
  a.name = 'kukorica-oldal'; b.name = 'kukorica-teto';
  ctx.scene.add(a, b);
  return n;
}
function fal(A, B, H) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.ceil(L / 4));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, y = terepY(x, z) - 0.1;
    pos.push(x, y, z, x, y + H + 0.15, z); uv.push(L * t / 6, 0, L * t / 6, 1);
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  return { pos, uv, idx };
}
function teteje(P, H) {
  // rácsos tető (követi a terepet), enyhe hullámmal
  const pos = [], uv = [], idx = [], n = 10, m = 24;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const a = i / n, b = j / m;
    const x = (P[0][0] * (1 - a) + P[1][0] * a) * (1 - b) + (P[3][0] * (1 - a) + P[2][0] * a) * b;
    const z = (P[0][1] * (1 - a) + P[1][1] * a) * (1 - b) + (P[3][1] * (1 - a) + P[2][1] * a) * b;
    pos.push(x, terepY(x, z) + H - 0.1 + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.12, z); uv.push(a, b);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  return { pos, uv, idx };
}
function mergeQuads(list) {
  const pos = [], uv = [], idx = []; let o = 0;
  for (const q of list) { pos.push(...q.pos); uv.push(...q.uv); for (const i of q.idx) idx.push(i + o); o += q.pos.length / 3; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- napraforgótábla (2026-12-13, MAX M2)
// Állandó, nagy tábla a Tanyabokorba vezető dűlőút mellett (terep.js NAPRAFORGO). Egy növény egy geometria (szár, három
// levél, tányér, zöld hátlap; 40 háromszög), egy atlasz-textúra, egy anyag: cellánként egy InstancedMesh (Szoro, 'bokor'
// réteg: a stream-buborék építi, 330 m-en túl a tábla helyén kapált föld). A szél a közös szélmezőből hajlítja
// (grafika/szel.js szelesAnyag): a széllökés-sáv végigfut a táblán. Az ember-magas tányérok közt a játékos eltűnik
// (fedezék az üldözéshez); a tábla hosszában nyomsáv (a gép nyoma) — a tábla belsejében is van út.
let NF_PARTS = null;
function nfAtlasz() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d'), R = rng(9);
  c.clearRect(0, 0, 512, 256);
  // bal fél: a tányér — két sor hegyes szirom, a tövüknél sötétebb, a magház Fibonacci-spirálban
  const cx = 128, cy = 128, w = 256;
  for (const [n, rr, sz, ff] of [[24, 0.48, 0.12, 0], [22, 0.43, 0.11, 0.13]]) for (let i = 0; i < n; i++) {
    const a = (i + ff) / n * Math.PI * 2 + R() * 0.07, l = rr * w * (0.88 + R() * 0.14);
    c.save(); c.translate(cx, cy); c.rotate(a);
    const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0.3, '#b86c0e'); g.addColorStop(0.55, '#eeae1a'); g.addColorStop(1, '#f6cc36');
    c.fillStyle = g; c.beginPath(); c.moveTo(w * 0.17, 0); c.quadraticCurveTo(l * 0.62, -sz * w * 0.55, l, 0); c.quadraticCurveTo(l * 0.62, sz * w * 0.55, w * 0.17, 0); c.fill();
    c.restore();
  }
  const gr = c.createRadialGradient(cx, cy, 2, cx, cy, w * 0.21); gr.addColorStop(0, '#24160a'); gr.addColorStop(0.75, '#432810'); gr.addColorStop(1, '#644014');
  c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, w * 0.21, 0, 7); c.fill();
  for (let i = 0; i < 480; i++) { const r = Math.sqrt(i / 480) * w * 0.2, a = i * 2.39996; c.fillStyle = i % 3 ? '#1c1107' : '#56381a'; c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.6, 0, 7); c.fill(); }
  // jobb felső negyed: a szív alakú, erezett levél (csúcsa fent)
  c.save(); c.translate(256, 0);
  const lg = c.createLinearGradient(0, 128, 256, 0); lg.addColorStop(0, '#36541e'); lg.addColorStop(1, '#58782c');
  c.fillStyle = lg; c.beginPath(); c.moveTo(128, 125); c.bezierCurveTo(4, 95, 0, 28, 76, 12); c.quadraticCurveTo(128, 22, 128, 4);
  c.quadraticCurveTo(128, 22, 180, 12); c.bezierCurveTo(256, 28, 252, 95, 128, 125); c.fill();
  c.strokeStyle = 'rgba(190,210,140,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(128, 122); c.lineTo(128, 10); c.stroke();
  c.lineWidth = 1; for (let i = 1; i < 6; i++) { const y = 112 - i * 17; c.beginPath(); c.moveTo(128, y); c.lineTo(60, y - 14); c.moveTo(128, y); c.lineTo(196, y - 14); c.stroke(); }
  c.restore();
  // jobb alsó negyed: a szár és a tányér hátlapjának zöldje (szálas)
  c.fillStyle = '#56743a'; c.fillRect(256, 128, 256, 128);
  for (let i = 0; i < 300; i++) { c.fillStyle = R() < 0.5 ? 'rgba(40,60,24,.35)' : 'rgba(120,140,80,.3)'; c.fillRect(256 + R() * 256, 128 + R() * 128, 1, 6 + R() * 10); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function nfParts() {
  if (NF_PARTS) return NF_PARTS;
  const P = [], U = [];
  const tri = (a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); U.push(...ua, ...ub, ...uc); };
  const quad = (a, b, c, d, ua, ub, uc, ud) => { tri(a, b, c, ua, ub, uc); tri(a, c, d, ua, uc, ud); };
  // szár: háromoldalú hasáb, 1,8 m (a szár-zöld negyedre)
  const H = 1.8, r0 = 0.024, r1 = 0.014;
  for (let k = 0; k < 3; k++) {
    const a0 = k / 3 * Math.PI * 2, a1 = (k + 1) / 3 * Math.PI * 2;
    quad([Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, H, Math.sin(a1) * r1], [Math.cos(a0) * r1, H, Math.sin(a0) * r1],
      [0.6, 0.05], [0.7, 0.05], [0.7, 0.45], [0.6, 0.45]);
  }
  // három levél: a szárból kifelé-lefelé hajló lap, csúcsa a levél-negyed teteje
  for (const [y, a, s] of [[0.55, 0.4, 1.0], [0.92, 2.5, 0.92], [1.28, 4.4, 0.8]]) {
    const L = 0.36 * s, W = 0.17 * s, ca = Math.cos(a), sa = Math.sin(a);
    const pt = (lx, ly, lz) => [lx * ca + lz * sa, y + ly, -lx * sa + lz * ca];
    quad(pt(-0.02, 0, 0.02), pt(0.02, 0, 0.02), pt(W, 0.02, L * 0.6), pt(-W, 0.02, L * 0.6), [0.74, 0.51], [0.76, 0.51], [0.99, 0.8], [0.51, 0.8]);
    quad(pt(-W, 0.02, L * 0.6), pt(W, 0.02, L * 0.6), pt(0.03, -0.06, L), pt(-0.03, -0.06, L), [0.51, 0.8], [0.99, 0.8], [0.76, 0.99], [0.74, 0.99]);
  }
  // a tányér (10 cikk) előre bókolva, mögötte kisebb zöld hátlap
  const fejY = 1.86, fejZ = 0.1, bok = 0.42, cb = Math.cos(bok), sb = Math.sin(bok);
  const rot = (x, y, z) => [x, fejY + y * cb - z * sb, fejZ + y * sb + z * cb];
  const Rf = 0.21, Rh = 0.14, N = 10;
  for (let k = 0; k < N; k++) {
    const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
    tri(rot(0, 0, 0), rot(Math.cos(a0) * Rf, Math.sin(a0) * Rf, 0), rot(Math.cos(a1) * Rf, Math.sin(a1) * Rf, 0),
      [0.25, 0.5], [0.25 + Math.cos(a0) * 0.25, 0.5 + Math.sin(a0) * 0.5], [0.25 + Math.cos(a1) * 0.25, 0.5 + Math.sin(a1) * 0.5]);
  }
  for (let k = 0; k < 6; k++) {
    const a0 = k / 6 * Math.PI * 2, a1 = (k + 1) / 6 * Math.PI * 2;
    tri(rot(0, 0, -0.03), rot(Math.cos(a1) * Rh, Math.sin(a1) * Rh, -0.015), rot(Math.cos(a0) * Rh, Math.sin(a0) * Rh, -0.015), [0.8, 0.25], [0.85, 0.3], [0.75, 0.3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.computeVertexNormals();
  // a lapok normálja inkább felfelé: a kétoldalas kártya alulról sem fekete (a levél fonákja is kap égfényt)
  const n = geo.getAttribute('normal'); for (let i = 0; i < n.count; i++) { const y = n.getY(i); if (y < 0.25) n.setY(i, 0.25 + Math.abs(y) * 0.5); }
  geo.computeBoundingSphere();
  const alap = new THREE.MeshStandardMaterial({ map: nfAtlasz(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.78 });
  alap.name = 'napraforgo';
  NF_PARTS = [{ geo, mat: szelesAnyag(alap, 0.032, 0.006) }];
  return NF_PARTS;
}
function napraforgoTabla(ctx) {
  const N = NAPRAFORGO, R = rng(4471), parts = nfParts(), sa = Math.sin(N.irany), ca = Math.cos(N.irany);
  const sorKoz = 0.8, toKoz = 0.62, nez = N.irany - Math.PI / 2;   // a tányérok nyugat felé (az út felé)
  let db = 0;
  for (let u = -N.w / 2 + 0.6; u <= N.w / 2 - 0.6; u += sorKoz) {
    if (Math.abs(u - 4) < 1.3) continue;                                    // nyomsáv a tábla hosszában
    for (let v = -N.d / 2 + 0.5; v <= N.d / 2 - 0.5; v += toKoz) {
      const du = u + (R() - 0.5) * 0.16, dv = v + (R() - 0.5) * 0.24;
      const x = N.x + sa * dv + ca * du, z = N.z + ca * dv - sa * du;
      if (utTav(x, z) < 2.5 || ctx.utk.inside(x, z, 0.4)) continue;
      // a szélső sorok és a gyengébb foltok alacsonyabbak (a tábla széle nem fal), helyenként kimaradt tő
      const szel = Math.min(u + N.w / 2, N.w / 2 - u, v + N.d / 2, N.d / 2 - v), gyenge = fbm(x * 0.08 + 3, z * 0.08 - 7);
      if (gyenge < 0.3 && R() < 0.5) continue;
      const s = (0.78 + R() * 0.3) * (szel < 2 ? 0.88 : 1) * (0.86 + gyenge * 0.28);
      ctx.szoro.addGeo('napraforgo', parts, x, talaj(x, z) - 0.04, z, [s, s * (0.9 + R() * 0.22), s], nez + (R() - 0.5) * 0.8,
        { layer: 'bokor', rx: (R() - 0.5) * 0.12, rz: (R() - 0.5) * 0.12 });
      db++;
    }
  }
  return db;
}

// ---------------------------------------------------------------- a Tanyabokor kukoricása: valódi tövek (2026-12-14, MAX M2)
// Egy tő egy geometria (szár, öt ívelt, a hegyén száradó levél, címer, cső; ~52 háromszög), egy atlasz, egy anyag; Szoro
// 'bokor' réteg (a stream-buborék építi), a közös szélmező hajlítja. Sorok a tábla hosszában, középen nyomsáv (a gép
// nyoma: az üldözésben a tábla belsejében is van futóút). Kép: captures/kepeslap-max-v3/kukoricas_*.png.
let KK_PARTS = null;
function kkAtlasz() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d'), R = rng(23);
  c.clearRect(0, 0, 256, 256);
  // bal fél: a levél (alja = tő, teteje = hegy), a hegy felé sárguló, száradó
  const lg = c.createLinearGradient(0, 256, 0, 0);
  lg.addColorStop(0, '#3a6224'); lg.addColorStop(0.45, '#4f7c2e'); lg.addColorStop(0.78, '#7f8a3a'); lg.addColorStop(1, '#b9a45e');
  c.fillStyle = lg; c.beginPath(); c.moveTo(40, 256); c.bezierCurveTo(6, 170, 30, 60, 64, 0); c.bezierCurveTo(98, 60, 122, 170, 88, 256); c.fill();
  c.strokeStyle = 'rgba(214,222,170,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(64, 256); c.lineTo(64, 6); c.stroke();
  c.lineWidth = 1; for (let i = 0; i < 26; i++) { const x = 30 + R() * 68; c.strokeStyle = R() < 0.5 ? 'rgba(30,50,18,.35)' : 'rgba(170,180,110,.25)'; c.beginPath(); c.moveTo(x, 250); c.lineTo(64 + (x - 64) * 0.2, 20); c.stroke(); }
  // jobb felső: a címer (bugavirágzat), szalmasárga ágak
  c.save(); c.translate(192, 128);
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.2; c.strokeStyle = i % 2 ? '#c8b070' : '#a89050'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * 40, Math.sin(a) * 60, Math.cos(a) * 54, Math.sin(a) * 118); c.stroke(); }
  c.restore();
  // jobb alsó: szár és csuhé (szálas zöld)
  c.fillStyle = '#5d7c34'; c.fillRect(128, 128, 128, 128);
  for (let i = 0; i < 220; i++) { c.fillStyle = R() < 0.5 ? 'rgba(36,56,20,.4)' : 'rgba(150,160,90,.3)'; c.fillRect(128 + R() * 128, 128 + R() * 128, 1, 8 + R() * 12); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function kkParts() {
  if (KK_PARTS) return KK_PARTS;
  const P = [], U = [];
  const tri = (a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); U.push(...ua, ...ub, ...uc); };
  const quad = (a, b, c, d, ua, ub, uc, ud) => { tri(a, b, c, ua, ub, uc); tri(a, c, d, ua, uc, ud); };
  // szár: négyoldalú hasáb, 2,15 m
  const H = 2.15, r0 = 0.024, r1 = 0.011;
  for (let k = 0; k < 4; k++) {
    const a0 = k / 4 * Math.PI * 2, a1 = (k + 1) / 4 * Math.PI * 2;
    quad([Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, H, Math.sin(a1) * r1], [Math.cos(a0) * r1, H, Math.sin(a0) * r1],
      [0.55, 0.02], [0.62, 0.02], [0.62, 0.45], [0.55, 0.45]);
  }
  // öt levél: a szárból felfelé indul, aztán ívben lebókol; váltakozó oldalra (a kukorica kétsoros levélállása)
  for (const [y, a, L] of [[0.42, 0.2, 0.86], [0.74, 3.3, 0.92], [1.06, 0.5, 0.88], [1.38, 3.6, 0.78], [1.7, 0.9, 0.62]]) {
    const ca = Math.cos(a), sa = Math.sin(a), W = 0.07, pts = [];
    for (let i = 0; i <= 3; i++) {
      const t = i / 3, h = L * t * 0.86, v = L * (0.78 * t - 0.98 * t * t);
      const cx = ca * h, cz = sa * h, w = W * (1 - 0.15 * t);
      pts.push([[cx - sa * w, y + v, cz + ca * w], [cx + sa * w, y + v, cz - ca * w], t]);
    }
    for (let i = 0; i < 3; i++) { const [a0, b0, t0] = pts[i], [a1, b1, t1] = pts[i + 1]; quad(a0, b0, b1, a1, [0, t0], [0.5, t0], [0.5, t1], [0, t1]); }
  }
  // címer: két keresztben álló lap a szár tetején
  for (const a of [0, Math.PI / 2]) {
    const ca = Math.cos(a) * 0.17, sa = Math.sin(a) * 0.17;
    quad([-ca, H - 0.04, -sa], [ca, H - 0.04, sa], [ca, H + 0.42, sa], [-ca, H + 0.42, -sa], [0.58, 0.5], [0.92, 0.5], [0.92, 0.98], [0.58, 0.98]);
  }
  // a cső: a szárhoz simuló orsó (négy oldal, két kúp) a csuhé zöldjével
  { const y0 = 0.98, y1 = 1.3, r = 0.038, ox = 0.05;
    for (let k = 0; k < 4; k++) {
      const a0 = k / 4 * Math.PI * 2, a1 = (k + 1) / 4 * Math.PI * 2, m0 = [ox + Math.cos(a0) * r, (y0 + y1) / 2, Math.sin(a0) * r], m1 = [ox + Math.cos(a1) * r, (y0 + y1) / 2, Math.sin(a1) * r];
      tri([ox * 0.4, y0, 0], m1, m0, [0.75, 0.05], [0.85, 0.25], [0.7, 0.25]); tri(m0, m1, [ox + 0.03, y1 + 0.06, 0], [0.7, 0.25], [0.85, 0.25], [0.78, 0.45]);
    } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal'); for (let i = 0; i < n.count; i++) { const y = n.getY(i); if (y < 0.3) n.setY(i, 0.3 + Math.abs(y) * 0.5); }
  geo.computeBoundingSphere();
  const alap = new THREE.MeshStandardMaterial({ map: kkAtlasz(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  alap.name = 'kukorica';
  KK_PARTS = [{ geo, mat: szelesAnyag(alap, 0.04, 0.008) }];
  return KK_PARTS;
}
function kukoricaTabla(ctx) {
  const K = KUKORICAS, R = rng(5521), parts = kkParts(), sa = Math.sin(K.irany), ca = Math.cos(K.irany);
  const sorKoz = 0.82, toKoz = 0.4;
  let db = 0;
  for (let u = -K.w / 2 + 0.5; u <= K.w / 2 - 0.5; u += sorKoz) {
    if (Math.abs(u - 1.2) < 1.0) continue;                                   // nyomsáv a tábla hosszában
    for (let v = -K.d / 2 + 0.4; v <= K.d / 2 - 0.4; v += toKoz) {
      const du = u + (R() - 0.5) * 0.12, dv = v + (R() - 0.5) * 0.18;
      const x = K.x + sa * dv + ca * du, z = K.z + ca * dv - sa * du;
      if (utTav(x, z) < 2.5 || ctx.utk.inside(x, z, 0.4)) continue;
      const szel = Math.min(u + K.w / 2, K.w / 2 - u, v + K.d / 2, K.d / 2 - v), gyenge = fbm(x * 0.09 - 5, z * 0.09 + 11);
      if (gyenge < 0.28 && R() < 0.45) continue;
      const s = (0.86 + R() * 0.26) * (szel < 1.6 ? 0.9 : 1) * (0.9 + gyenge * 0.2);
      ctx.szoro.addGeo('kukorica', parts, x, talaj(x, z) - 0.04, z, [s, s * (0.92 + R() * 0.16), s], R() * Math.PI * 2,
        { layer: 'bokor', rx: (R() - 0.5) * 0.1, rz: (R() - 0.5) * 0.1 });
      db++;
    }
  }
  return db;
}

// ---------------------------------------------------------------- horhos: aljnövényzet, gyökér, kidőlt fa, szemét
// 2026-12-13 (MAX M2): a földutak bevágása (domborzat.js: 1:0,7-es löszfal) eddig csupasz volt. A fal mentén (1,6 m-enként,
// mindkét oldalon) megkeressük a fal lábát és peremét a terepből; erdőben páfrány, bokor, a perem alatt kilógó gyökerek,
// helyenként kidőlt fa (a tövénél guggolva fedezék — a Szombaton itt lopakodnak) és illegálisan lerakott szemét; nyílt
// határban ritkább bokor és gyom. A fal színét (humusz, moha) a terep.js szin() adja.
let PAFRANY = null, GYOKER = null;
function pafranyParts() {
  if (PAFRANY) return PAFRANY;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d'), R = rng(31);
  c.clearRect(0, 0, 64, 256);
  c.strokeStyle = '#3a4a1c'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 256); c.lineTo(32, 6); c.stroke();
  for (let y = 250; y > 10; y -= 7) {
    const t = 1 - y / 256, L = 29 * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.62) * (0.9 + R() * 0.15);
    for (const s of [-1, 1]) {
      c.fillStyle = `rgb(${62 + R() * 22},${88 + R() * 26},${30 + R() * 14})`;
      c.beginPath(); c.ellipse(32 + s * L * 0.5, y - 3, Math.max(1, L * 0.5), 3.2, s * -0.35, 0, 7); c.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const P = [], U = [];
  // 2026-12-14 (MAX M2, Szombat-bírálat: „lapos, óriás páfránykártyák”): a levél V-alakban hajlik a gerince mentén (két
  // fél-szalag, a széle lejjebb), a hegye felé csavarodik; rövidebb (0,45–0,65 m) és több (11) levél, eltérő dőléssel
  for (let f = 0; f < 11; f++) {
    const a = f / 11 * Math.PI * 2 + (f % 3) * 0.21, L = 0.45 + (f % 4) * 0.065, Wd = 0.11, ca = Math.cos(a), sa = Math.sin(a), em = 0.75 + (f % 3) * 0.22;
    const pt = (lx, t) => {
      const tw = t * 0.5 * (f % 2 ? 1 : -1), lxx = lx * Math.cos(tw), ly = -Math.abs(lx) * 0.55 + lx * Math.sin(tw) * 0.4;
      const y = em * 0.55 * Math.sin(t * Math.PI * 0.85) * L + 0.02 + ly * (1 - t * 0.5), z = 0.9 * t * L; return [lxx * ca + z * sa, y, -lxx * sa + z * ca];
    };
    for (let k = 0; k < 6; k++) {
      const t0 = k / 6, t1 = (k + 1) / 6, w0 = Wd * (1 - t0 * 0.55), w1 = Wd * (1 - t1 * 0.55);
      const a0 = pt(-w0, t0), m0 = pt(0, t0), b0 = pt(w0, t0), a1 = pt(-w1, t1), m1 = pt(0, t1), b1 = pt(w1, t1);
      P.push(...a0, ...m0, ...m1, ...a0, ...m1, ...a1, ...m0, ...b0, ...b1, ...m0, ...b1, ...m1);
      U.push(0, t0, 0.5, t0, 0.5, t1, 0, t0, 0.5, t1, 0, t1, 0.5, t0, 1, t0, 1, t1, 0.5, t0, 1, t1, 0.5, t1);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setY(i, Math.max(0.35, Math.abs(n.getY(i))));
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }); m.name = 'pafrany';
  PAFRANY = [{ geo, mat: szelesAnyag(m, 0.16, 0.012) }];
  return PAFRANY;
}
function gyokerParts() {
  if (GYOKER) return GYOKER;
  const R = rng(57), P = [], Nn = [];
  for (let k = 0; k < 5; k++) {
    const x0 = (k - 2) * 0.32 + (R() - 0.5) * 0.2, L = 0.7 + R() * 0.9, pts = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(new THREE.Vector3(x0 + Math.sin(t * 5 + k) * 0.12, -t * L, 0.05 + Math.sin(t * Math.PI) * (0.15 + R() * 0.2))); }
    const ng = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.035 + R() * 0.03, 5, false).toNonIndexed();
    P.push(...ng.getAttribute('position').array); Nn.push(...ng.getAttribute('normal').array);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  geo.computeBoundingSphere();
  GYOKER = [{ geo, mat: new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.95 }) }];
  return GYOKER;
}
let KEREG2 = null;
/** Kidőlt fa a horhos fala tövében, a horhossal párhuzamosan (2026-12-14: a régi átlós, a peremről a mederbe dőlt
 *  törzs a fal domború alsó részén átmetszett, a gyökértányér félig a falba vágott — probe_lebeges 15 tétel). A törzs a
 *  két végpont talaja fölött fekszik, a közbülső talajpontok fölé emelve (nem vág bele a földbe); a felső végén a
 *  kifordult gyökértányér függőlegesen áll, alja kissé a földbe ül. A csoport a törzs irányába forgatva (a lábnyoma a
 *  törzs vonala, nem a világtengelyes doboz). A, B: [x, z] a fal tövében. */
function kidoltFa(ctx, A, B, r) {
  KEREG2 ||= pbr('Bark007', { meret: 0.8, szin: 0x7a6c5c, nev: 'kereg-kidolt' });
  const dx = B[0] - A[0], dz = B[1] - A[1], Lh = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  const y0 = terepY(A[0], A[1]), g = new THREE.Group(); g.position.set(A[0], y0, A[1]); g.rotation.y = yaw;
  // a törzs tengelye a két vég talaja fölött r·0,8-del; ha közben a talaj (+ r·0,85) magasabb, a tengely odáig emelkedik
  let ya = r * 0.8, yb = terepY(B[0], B[1]) - y0 + r * 0.8, emel = 0;
  for (let k = 1; k < 8; k++) { const t = k / 8, x = A[0] + dx * t, z = A[1] + dz * t, kell = terepY(x, z) - y0 + r * 0.85, van = ya + (yb - ya) * t; emel = Math.max(emel, kell - van); }
  ya += emel; yb += emel;
  const L = Math.hypot(Lh, yb - ya), pitch = Math.atan2(yb - ya, Lh);
  const tr = new THREE.Group(); tr.position.set(0, ya, 0); tr.rotation.x = -pitch; g.add(tr);   // helyi +z a törzs mentén
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.7, L, 10, 1), KEREG2);   // a vastag vége a gyökérnél
  t.rotation.x = Math.PI / 2; t.position.set(0, 0, L / 2); t.castShadow = t.receiveShadow = true; tr.add(t);
  // gyökértányér: függőleges korong a törzs végén (föld + kilógó gyökércsonkok)
  const R0 = r * 3.0, tany = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0 * 1.12, r * 1.3, 9, 1), new THREE.MeshStandardMaterial({ color: 0x4e3e2c, roughness: 1 }));
  tany.rotation.x = Math.PI / 2; tany.position.set(0, R0 * 0.78 - r * 0.8, L + r * 0.4); tany.castShadow = tany.receiveShadow = true; tr.add(tany);
  const RR = rng(Math.abs(Math.round(A[0] * 7 + A[1] * 3)) + 1), gyM = gyokerParts()[0].mat;
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2; if (Math.sin(a) < -0.45) continue;   // lefelé (a földbe) nem lóg gyökér
    const gy = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.9 + RR() * 0.8, 5), gyM);
    gy.position.set(Math.cos(a) * R0 * 1.02, tany.position.y + Math.sin(a) * R0 * 1.02, L + r * 0.9);
    gy.rotation.set(0.5, 0, a - Math.PI / 2); tr.add(gy);
  }
  // letört ágcsonkok a törzs oldalán és tetején (alul nem: ott a föld)
  for (let k = 0; k < 4; k++) {
    const f = 0.15 + k * 0.2, a = -0.9 + RR() * 1.8, b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, r * 0.35, 0.8 + RR() * 1.2, 6), KEREG2);
    b.position.set(Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9 + 0.25, L * f); b.rotation.set(0.5, 0, -a); b.castShadow = true; tr.add(b);
  }
  g.name = 'horhos-kidolt-fa'; ctx.statikus(g, 'kozep');
  ctx.utk.obb((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, r * 2.2, Lh, yaw);
  ctx.utk.obb(B[0] + Math.sin(yaw) * r * 0.4, B[1] + Math.cos(yaw) * r * 0.4, R0 * 2, r * 1.4, yaw);   // a gyökértányér
}
/** Illegálisan lerakott szemét a horhos alján: gumiabroncs, rozsdás hordó, zsákok, palackok, szétesett láda. */
function szemetKupac(ctx, x, z, ry, R) {
  // a lábnyom (≈ 2,4 × 1,8 m) legmélyebb pontjára ül: a fal tövében a talaj lejt, a középre tett kupac egyik széle lebegett
  let y = terepY(x, z); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; y = Math.min(y, terepY(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2)); }
  const g = new THREE.Group(); g.position.set(x, y - 0.05, z); g.rotation.y = ry;
  const gumi = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 18), new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.75 }));
  gumi.rotation.x = Math.PI / 2 - 0.15; gumi.position.set(-0.6, 0.12, 0.2); gumi.castShadow = true; g.add(gumi);
  if (R() < 0.6) { const g2 = gumi.clone(); g2.position.set(-0.5, 0.33, 0.25); g2.rotation.x = Math.PI / 2 + 0.25; g.add(g2); }
  const hordo = henger(g, 0.7, 0.3, -0.3, 0.29, 0.86, new THREE.MeshStandardMaterial({ color: 0x6e3c1e, roughness: 0.7, metalness: 0.35 }), 12);
  hordo.rotation.z = Math.PI / 2; hordo.rotation.y = 0.6;
  const zsak = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.35 });
  for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.32, 9, 7), zsak); s.scale.set(1, 0.72, 0.9); s.position.set(k * 0.42 - 0.2, 0.2, 0.55 + (k % 2) * 0.2); s.castShadow = true; g.add(s); }
  const pet = new THREE.MeshStandardMaterial({ color: 0x9cc4c8, roughness: 0.2, transparent: true, opacity: 0.8 });
  for (let k = 0; k < 4; k++) { const p = henger(g, -0.2 + R() * 1.4, 0.05, -0.8 + R() * 0.5, 0.045, 0.28, pet, 7); p.rotation.z = Math.PI / 2; p.rotation.y = R() * 6; }
  doboz(g, -1.1, 0.12, -0.6, 0.7, 0.24, 0.5, 0x7a5c3a, 0.4);   // szétesett láda alja
  g.name = 'horhos-szemet'; ctx.statikus(g, 'kozep');
}
const erdobenN = (x, z) => { for (const [cx, cz, w, d] of ERDOK) if (Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2) return true; return false; };
function horhos(ctx) {
  const R = rng(8123), S = ctx.szoro, paf = pafranyParts(), gyo = gyokerParts();
  const st = { minta: 0, pafrany: 0, bokor: 0, gyoker: 0, kidolt: 0, szemet: 0 };
  for (const Sg of SZAKASZOK_MIND) {
    if (Sg.tipus !== 'fold') continue;
    const L = Math.hypot(Sg.bx - Sg.ax, Sg.bz - Sg.az), ux = (Sg.bx - Sg.ax) / L, uz = (Sg.bz - Sg.az) / L, hw = Sg.w / 2;
    let utolsoFa = -30, utolsoSzemet = -40;
    for (let s = 6; s < L - 6; s += 1.6) {
      const cx = Sg.ax + ux * s, cz = Sg.az + uz * s, y0 = terepY(cx, cz);
      for (const side of [-1, 1]) {
        const nx = -uz * side, nz = ux * side, P = d => [cx + nx * d, cz + nz * d];
        // a fal lába (az út fölött 0,35 m) és a pereme (ahol a lejtés 0,25 alá csökken)
        let lab = -1, perem = -1, yp = 0;
        for (let d = hw + 0.3; d < hw + 11; d += 0.5) {
          const [x, z] = P(d), y = terepY(x, z) - y0;
          if (lab < 0) { if (y > 0.35) lab = d; else if (d > hw + 4) break; continue; }
          const [x2, z2] = P(d + 0.5); if ((terepY(x2, z2) - y0 - y) / 0.5 < 0.25) { perem = d; yp = y; break; }
        }
        if (lab < 0 || perem < 0 || yp < 1.2) continue;
        const [tx, tz] = P(perem);
        if (napraforgoban(cx, cz, 2) || beepitettT(tx, tz, 0) || ctx.utk.inside(tx, tz, 0.3)) continue;
        st.minta++;
        const erdei = felulet(tx, tz) === F.ERDO || erdobenN(tx, tz);
        const ry = Math.atan2(-nx, -nz);   // helyi +z az út felé
        const falon = t => { const d = lab + (perem - lab) * t, [x, z] = P(d); return [x, terepY(x, z), z]; };
        if (erdei) {
          // a fal középső-felső részén sűrűbben; a fal tövében (a játékos és a kamera útja mellett) ritkán és kisebben
          if (R() < 0.85) { const [x, y, z] = falon(0.3 + R() * 0.65); S.addGeo('pafrany', paf, x, y - 0.05, z, 0.8 + R() * 0.45, R() * 6.28, { layer: 'bokor', shadow: false }); st.pafrany++; }
          if (R() < 0.1) { const [x, y, z] = falon(0.08 + R() * 0.2); S.addGeo('pafrany', paf, x, y - 0.05, z, 0.6 + R() * 0.3, R() * 6.28, { layer: 'bokor', shadow: false }); st.pafrany++; }
          if (R() < 0.16) { const [x, y, z] = falon(0.55 + R() * 0.5); S.add('nature-kit/plant_bushSmall', x, y - 0.1, z, 3 + R() * 1.6, R() * 6.28); st.bokor++; }
          if (R() < 0.17) { const [x, y, z] = falon(0.92); S.addGeo('gyoker', gyo, x, y - 0.1, z, 0.8 + R() * 0.5, ry + (R() - 0.5) * 0.4, { layer: 'bokor' }); st.gyoker++; }
          // (2026-12-14: a 'bokor' klaszter itt kivéve — a Kenney rock_smallA a fal tövében narancsbarna gúlaként ült, gagyi)
          // kidőlt fa: szakaszonként legalább 38 m-enként, csak magas falnál (a perem felől a horhos aljára dőlt)
          if (yp > 2.2 && s - utolsoFa > 38 && R() < 0.12 && st.kidolt < 14) {
            const Lf = 7 + R() * 3, s2 = Math.min(L - 4, s + Lf), r = 0.26 + R() * 0.12, d = Math.max(hw + r + 0.3, lab - 0.4);
            // csak ahol a fal töve egyenletes (a lábnyom talaja 0,6 m-en belül): lejtős mederszakaszon a fekvő törzs
            // egyik vége a levegőben lógna, vagy a gyökértányér a falba vágna
            let lo = 1e9, hi = -1e9;
            for (let a = 0; a <= 4; a++) for (let b = -1; b <= 1; b++) { const ss = s + (s2 - s) * a / 4, dd = d + b * r * 3.1, y = terepY(Sg.ax + ux * ss + nx * dd, Sg.az + uz * ss + nz * dd); lo = Math.min(lo, y); hi = Math.max(hi, y); }
            if (hi - lo < 0.6) {
              kidoltFa(ctx, [cx + nx * d, cz + nz * d], [Sg.ax + ux * s2 + nx * d, Sg.az + uz * s2 + nz * d], r);
              utolsoFa = s; st.kidolt++;
            }
          }
          // szemét: szakaszonként legalább 70 m-enként, a fal tövében
          if (s - utolsoSzemet > 70 && R() < 0.06 && st.szemet < 9) {
            const [x, , z] = falon(0);
            szemetKupac(ctx, x - nx * 0.7, z - nz * 0.7, ry + (R() - 0.5), R); utolsoSzemet = s; st.szemet++;
          }
        } else {
          // nyílt határ: a löszfalon gyom és ritka bokor (a partfal csupaszabb, de nem kopár)
          if (R() < 0.22) { const [x, y, z] = falon(0.6 + R() * 0.45); S.add('nature-kit/plant_bushSmall', x, y - 0.1, z, 2.6 + R() * 1.4, R() * 6.28); st.bokor++; }
          if (R() < 0.3) { const [x, y, z] = falon(R() * 0.25); S.addKlaszter(R() < 0.5 ? 'fu' : 'virag', x, y - 0.04, z, 0.9 + R() * 0.4, R() * 6.28); }
        }
      }
    }
  }
  return st;
}
