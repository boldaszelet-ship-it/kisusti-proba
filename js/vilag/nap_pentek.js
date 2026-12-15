// Kisüsti — v9 MAX (TERV-MAX.md 1. csomag, Péntek „Lagzi”): a lagzi helyének statikus része — a kultúrház mögötti udvar,
// ahol pénteken a sátor áll (a sátor, a hordók és a vendégek a nap díszlete: js/tortenet/pentekKellek.js). Egész héten
// látszik, ezért csak olyat tartalmaz, ami egy kultúrház hátsó udvarán amúgy is ott van: zúzottköves parkoló a vendégek
// autóival, tűzrakóhely kőgyűrűvel és bográcsállvánnyal, rönkpadok, kandeláberek az ösvény mentén, fasor a nyugati szélen,
// sövény a parkoló mögött. A sátor helye (240, 82; 14 × 22 m) szabadon marad.
import * as THREE from 'three';
import { talaj } from './terep.js';
import { prop } from './betolto.js';
import { lampaOszlop } from './falu.js';
import { pbr } from '../grafika/anyagok.js';
import { Epito } from './geo.js';

/** A talajt követő, kissé megemelt textúrázott lap (zúzottkő, ösvény). */
/** Talajlap csempékben (≤ 6 m), mindegyik külön statikus csoport: a szomszédos csempék közös élpontjai ugyanazt a
 *  talaj()-magasságot kapják, így nincs rés; az uv világkoordinátás, a minta folytonos. */
function talajCsempek(ctx, x0, z0, x1, z1, m, lift = 0.035, max = 6) {
  const nx = Math.ceil((x1 - x0) / max), nz = Math.ceil((z1 - z0) / max);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, c = z0 + (z1 - z0) * j / nz, d = z0 + (z1 - z0) * (j + 1) / nz;
    const g = new THREE.Group(); g.name = 'pentek:parkolo-talaj'; g.add(talajLap(a, c, b, d, m, lift, 8)); ctx.statikus(g, 'kozep');
  }
}
function talajLap(x0, z0, x1, z1, m, lift = 0.035, n = 12) {
  const nx = n, nz = Math.max(2, Math.round(n * (z1 - z0) / (x1 - x0))), pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    pos.push(x, talaj(x, z) + lift, z); uv.push(x / 3, z / 3);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.name = 'pentek:talajlap';
  return me;
}

export function epit(ctx) {
  // saját véletlen sorozat: a ctx.rnd-t nem fogyasztjuk (a később épülő temető és növényzet helye ne csússzon el)
  let seed = 20261213; const R = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), out = {};
  const kavics = pbr('Gravel023', { meret: 2.2, szin: 0x8e8678, nev: 'parkolo-kavics' });
  const fold = pbr('Ground048', { meret: 2.0, szin: 0xc8b89a, nev: 'udvar-osveny' });
  // ---------------- parkoló a sátortól keletre (zúzottkő), a vendégek autóival
  {
    const g = new THREE.Group(); g.name = 'pentek:parkolo';
    // a talajra simított lapok külön, legfeljebb 6 m-es csempékben (2026-12-15, probe_lebeges: az egyben hagyott 36 m-es
    // csoport doboza a lejtőn 1,41 m „süllyedést” mutatott — a lap a domborzatot követi, de a csoportdoboz nem)
    talajCsempek(ctx, 255, 68, 272, 94, kavics);
    talajCsempek(ctx, 236.5, 61.5, 243.5, 71, fold, 0.03);          // ösvény a kultúrház hátsó ajtajától a sátorig
    talajCsempek(ctx, 247, 93, 256, 97, fold, 0.03);                // gyalogút a parkolótól a bejárat felé
    const AUTO = [['car-kit/sedan', 259.5, 72.5, Math.PI / 2], ['car-kit/hatchback-sports', 259.5, 77.0, Math.PI / 2 + 0.05], ['car-kit/van', 260.0, 82.2, Math.PI / 2],
      ['car-kit/sedan', 267.5, 74.0, -Math.PI / 2], ['car-kit/sedan', 267.5, 85.5, -Math.PI / 2 + 0.06], ['car-kit/hatchback-sports', 259.5, 88.5, Math.PI / 2]];
    for (const [key, x, z, ry] of AUTO) {
      // autónként külön statikus csoport: a lebegés-próba a saját lábnyoma alatt méri (nem a parkoló egészének dobozát)
      try { const ag = new THREE.Group(); ag.name = 'pentek:parkolo-auto'; prop(key, x, talaj(x, z) + 0.02, z, 1.25, ry, ag); ctx.statikus(ag, 'kozep'); ctx.utk.obb(x, z, 3.4, 1.9, ry); } catch (e) { /* a modell nincs betöltve: az autó kimarad */ }
    }
    // parkolóoszlopok (fehér-piros betonbólya) a parkoló szélén
    const E = new Epito(), beton = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.85 }), piros = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.7 });
    for (let z = 69; z <= 93; z += 4) { const y = talaj(255.4, z); E.henger(beton, 255.4, y + 0.3, z, 0.1, 0.12, 0.6, 10); E.henger(piros, 255.4, y + 0.5, z, 0.105, 0.105, 0.08, 10); ctx.utk.kor(255.4, z, 0.14); }
    // tűzrakóhely: kőgyűrű, bográcsállvány (háromláb, lánc), két rönkpad
    { const fx = 226, fz = 88, y = talaj(fx, fz), ko = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.95 }), fa = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.9 }), vas = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.6, metalness: 0.6 });
      for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; E.add(new THREE.DodecahedronGeometry(0.16 + (k % 3) * 0.03, 0), ko, fx + Math.cos(a) * 0.62, y + 0.08, fz + Math.sin(a) * 0.62, k, 0.3 * k); }
      E.henger(new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1 }), fx, y + 0.02, fz, 0.5, 0.5, 0.03, 16);
      for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.3; const p0 = [fx + Math.cos(a) * 0.9, y, fz + Math.sin(a) * 0.9]; const p1 = [fx, y + 1.55, fz]; const d = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), L = d.length();
        const geo = new THREE.CylinderGeometry(0.018, 0.018, L, 6); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); E.add(geo, vas, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2); }
      E.henger(vas, fx, y + 1.0, fz, 0.006, 0.006, 1.1, 4);
      for (const [bx, bz, ry] of [[fx - 2.2, fz + 0.3, 0.2], [fx + 0.4, fz + 2.2, Math.PI / 2 + 0.3]]) { E.henger(fa, bx, talaj(bx, bz) + 0.2, bz, 0.2, 0.22, 1.9, 12, ry, 0, Math.PI / 2); ctx.utk.obb(bx, bz, 1.9, 0.45, ry); }
      out.tuz = [fx, fz];
    }
    g.add(E.epit('pentek:udvar'));
    ctx.statikus(g, 'kozep');
  }
  // ---------------- fasor a nyugati szélen és sövény a parkoló mögött (az udvar kerete; a meződarab ne legyen üres)
  for (let z = 66; z <= 100; z += 6.5) { const x = 221 + R() * 1.6; ctx.szoro.add('nature-kit/tree_oak', x, talaj(x, z) - 0.05, z, 4.0 + R() * 0.8, R() * 6, { layer: 'fa' }); ctx.utk.kor(x, z, 0.45); }
  for (let x = 254; x <= 274; x += 2.2) { const z = 98 + R() * 0.4; try { ctx.szoro.add('nature-kit/plant_bushLarge', x, talaj(x, z) - 0.05, z, 2.4 + R() * 0.5, R() * 6, { layer: 'bokor' }); } catch (e) { /* */ } }
  for (let z = 68; z <= 96; z += 4.4) { const x = 274 + R() * 0.4; try { ctx.szoro.add('nature-kit/plant_bushLarge', x, talaj(x, z) - 0.05, z, 2.4 + R() * 0.5, R() * 6, { layer: 'bokor' }); } catch (e) { /* */ } }
  // ---------------- kandeláberek: a kultúrház mögött, a parkoló sarkán, a bejárat felé
  for (const [x, z] of [[234.5, 64.5], [250.5, 64.5], [255.6, 95.6], [232, 97]]) lampaOszlop(ctx, x, z, 4.0);
  ctx.horgony('lagzi', 240, 82, null, { tipus: 'pont' });
  return out;
}
