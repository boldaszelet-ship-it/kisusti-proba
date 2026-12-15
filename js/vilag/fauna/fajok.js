// Kisüsti — állatok: a fajok teste (2026-11-28). Négylábú (kutya, macska, magyar szürke tehén, kecske, őz, mezei nyúl) és
// madár (tyúk, kakas, gólya) — egy-egy paraméteres építő, fajonként arányok, színek, fül, szarv, farok. Modell-tér: +z előre,
// +y fel, a talaj y = 0; az állat bal oldala +x. A csontnevek a mozgatóval (mozgas.js) közösek.
import * as THREE from 'three';
import { orso, cso, gomb, kup, henger, level, epitGeo, atmenet, szorSzin, zaj3 } from './rig.js';

const L3 = (a, b, t) => a + (b - a) * t;
const sima = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Súly a szakasz mentén (a→b): c1-ről c2-re. */
const vonal = (c1, c2, a, b, t0 = 0, t1 = 1) => p => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz;
  const t = ((p.x - a[0]) * dx + (p.y - a[1]) * dy + (p.z - a[2]) * dz) / L2, s = sima(t0, t1, t);
  return [[c1, 1 - s], [c2, s]];
};
/** Lapos rész oldalra néző síkkal (az x és a z csere): a lógó fül. */
const oldalLevel = (h, w, o) => { const g = level(h, w, o), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, p.getZ(i)); p.setZ(i, x); } g.computeVertexNormals(); return g; };

// ======================================================================= négylábú
/**
 * P: { L, sh: [x, y] (váll-ízület), hp: [x, y] (csípő), torzs: {hatra, elore, r(t), sy, dy(t)}, nyak: {a, b, r0, r1}, fej: {...},
 *      labE / labH: [j0, j1, j2, j3, j4] (z,y párok, az x a sh/hp-ből), labR: [r0..r3], szin(p,n), labSzin?(p) , ...díszek }
 */
function negylabu(P) {
  const cs = [], R = [];
  const { L } = P, zE = L / 2, zH = -L / 2;
  const medY = P.hp[1] + P.medDy, mellY = P.sh[1] + P.mellDy;
  cs.push(['gy', null, [0, 0, 0]], ['med', 'gy', [0, medY, zH]], ['mell', 'med', [0, mellY, zE]]);
  const N = P.nyak, F = P.fej;
  cs.push(['nyak', 'mell', N.a], ['fej', 'nyak', F.k], ['all', 'fej', F.all]);
  cs.push(['fulB', 'fej', F.ful[0]], ['fulJ', 'fej', [-F.ful[0][0], F.ful[0][1], F.ful[0][2]]]);
  const T = P.farok;
  cs.push(['far1', 'med', T.pts[0]], ['far2', 'far1', T.pts[Math.floor(T.pts.length / 2)]]);
  const szin = P.szin, fu = P.fur ?? 1;
  // a láb színe alapból a törzs oldaláé (vízszintes normállal, a törzs közepének magasságában); a faj felülírhatja
  const _pp = new THREE.Vector3(), _nn = new THREE.Vector3(1, 0, 0);
  P.labSzin ??= (p, n, elol) => szin(_pp.set(p.x, P.torzs.y + (P.labEmel ?? 0), p.z), _nn);
  // --- törzs
  const tz0 = zH - P.torzs.hatra, tz1 = zE + P.torzs.elore, th = tz1 - tz0;
  R.push({ g: orso(th, P.torzs.r, { sy: P.torzs.sy, sx: P.torzs.sx ?? 1, dy: P.torzs.dy, seg: 22, rad: 18 }), p: [0, P.torzs.y, (tz0 + tz1) / 2],
    s: atmenet('med', 'mell', zH * 0.55, zE * 0.55), c: szin, f: fu });
  // --- nyak (a mellkasból a fejbe)
  R.push({ g: cso([N.a0 || N.a, N.a, N.m || [0, L3(N.a[1], F.k[1], 0.5), L3(N.a[2], F.k[2], 0.5)], N.b], t => L3(N.r0, N.r1, t), { rad: 14, lapit: N.lapit ?? 1.15 }),
    s: p => { const w1 = vonal('mell', 'nyak', N.a0 || N.a, N.a, 0, 1)(p), t = ((p.y - N.a[1]) * (N.b[1] - N.a[1]) + (p.z - N.a[2]) * (N.b[2] - N.a[2])) / ((N.b[1] - N.a[1]) ** 2 + (N.b[2] - N.a[2]) ** 2);
      const sf = sima(0.6, 1.0, t); return t < 0 ? w1 : [['nyak', 1 - sf], ['fej', sf]]; }, c: szin, f: N.fur ?? fu });
  // --- fej: koponya, pofa, orr, szem, áll
  if (F.cso) {   // hosszú arcú fej (kutya, kecske, őz, tehén): egy elvékonyodó cső a homloktól az orrig, a pofa színe az orr felé
    const C = F.cso, z0 = C.pts[0][2], z1 = C.pts.at(-1)[2], ps = new THREE.Color(F.pofaSzin ?? 0), o = new THREE.Color();
    R.push({ g: cso(C.pts, C.r, { rad: 18, seg: 16, lapit: C.lapit ?? 1 }), b: 'fej', f: F.fur ?? 1,
      c: (p, n) => { o.set(typeof szin === 'function' ? szin(p, n) : szin); if (F.pofaSzin != null) o.lerp(ps, sima(C.pofa ?? 0.6, (C.pofa ?? 0.6) + 0.2, (p.z - z0) / (z1 - z0))); return o.getHex(); } });
    if (C.koponya) R.push({ g: gomb(C.koponya[1], 18, 12), p: C.koponya[0], sc: C.koponya[2] ?? [1, 0.9, 1.1], b: 'fej', c: szin, f: F.fur ?? 1 });
  } else {
  R.push({ g: orso(F.kh, F.kr, { sy: F.ksy ?? 1, sx: F.ksx ?? 1, seg: 14, rad: 20 }), p: F.kp, r: [F.kdol ?? 0, 0, 0], b: 'fej', c: szin, f: F.fur ?? 1 });
  R.push({ g: orso(F.ph, F.pr, { sy: F.psy ?? 0.85, sx: F.psx ?? 1, seg: 10, rad: 14, veg: 5 }), p: F.pp, r: [F.pdol ?? 0.1, 0, 0], b: 'fej', c: F.pofaSzin ?? szin, f: F.pfur ?? 1 });
  }
  R.push({ g: orso(F.ah, t => F.ar * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.25)), { sy: 0.55, seg: 8, rad: 10 }), p: F.ap, r: [F.adol ?? 0.2, 0, 0], b: 'all', c: F.pofaSzin ?? szin, f: 1 });
  R.push({ g: gomb(F.orr[1], 12, 8), p: F.orr[0], sc: F.orrSc ?? [1.25, 0.85, 0.8], b: 'fej', c: F.orrSzin ?? 0x1a1614, f: 4 });
  for (const s of [1, -1]) {
    const [ex, ey, ez] = F.szem[0];
    R.push({ g: gomb(F.szem[1], 12, 9), p: [ex * s, ey, ez], sc: [0.75, 1, 1], b: 'fej', c: F.szemSzin ?? 0x16100c, f: 4 });
    if (F.szemhej && false) R.push({ g: gomb(F.szem[1] * 1.18, 12, 8), p: [ex * s * 1.02, ey + F.szem[1] * 0.42, ez - F.szem[1] * 0.12], sc: [0.8, 0.55, 1.05], b: 'fej', c: szin, f: 1 });
  }
  // --- fül
  for (const s of [1, -1]) {
    const fb = s > 0 ? 'fulB' : 'fulJ', [fx, fy, fz] = F.ful[0];
    const tip = F.ful[1];
    if (tip.tipus === 'logo') R.push({ g: oldalLevel(tip.h, tip.w, { vast: tip.v ?? 0.012, iv: 0 }), p: [fx * s, fy, fz], r: [tip.rx ?? 0.2, 0, Math.PI + 0.32 * s], b: fb, c: tip.szin ?? szin, f: 2 });
    else if (tip.tipus === 'oldal') R.push({ g: level(tip.h, tip.w, { vast: tip.v ?? 0.015, iv: 0.12 }), p: [fx * s, fy, fz], r: [0, 0, -(Math.PI / 2 - (tip.le ?? 0.25)) * s], b: fb, c: tip.szin ?? szin, f: 1 });
    else R.push({ g: level(tip.h, tip.w, { vast: tip.v ?? 0.012, iv: tip.iv ?? 0.18 }), p: [fx * s, fy, fz], r: [tip.rx ?? -0.15, tip.ry ? tip.ry * s : 0, -(tip.dol ?? 0.3) * s], b: fb,
      c: tip.hegySzin ? (p => (p.y - fy) / tip.h > 0.78 ? tip.hegySzin : (tip.szin ?? (typeof szin === 'function' ? szin(p, new THREE.Vector3(0, 1, 0)) : szin))) : (tip.szin ?? szin), f: 1 });
  }
  // --- szarv / agancs
  if (P.szarv) for (const s of [1, -1]) for (const ag of P.szarv.agak) {
    const pts = ag.map(([x, y, z]) => [x * s, y, z]);
    R.push({ g: cso(pts, t => L3(P.szarv.r0, P.szarv.r1, t), { rad: 9 }), b: 'fej', c: p => { const d = Math.hypot(p.x - pts[0][0], p.y - pts[0][1], p.z - pts[0][2]), dl = Math.hypot(pts.at(-1)[0] - pts[0][0], pts.at(-1)[1] - pts[0][1], pts.at(-1)[2] - pts[0][2]); return d / dl > 0.78 ? P.szarv.hegy : P.szarv.szin; }, f: 0 });
  }
  // --- lábak
  for (const [elol, s] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
    const n = (elol ? 'e' : 'h') + (s > 0 ? 'B' : 'J'), J = (elol ? P.labE : P.labH).map(([z, y], i) => [(elol ? P.sh[0] : P.hp[0]) * s * (i === 0 ? 0.45 : i === 4 ? 1.02 : 1), y, z + (elol ? zE : zH)]);
    const r = elol ? P.labRE : P.labRH, test = elol ? 'mell' : 'med';
    cs.push([n + '1', test, J[1]], [n + '2', n + '1', J[2]], [n + '3', n + '2', J[3]]);
    const lc = (p, nn) => P.labSzin(p, nn, elol);
    R.push({ g: cso([J[0], J[1], J[2]], t => t < 0.5 ? L3(r[0] * 0.75, r[1] * 0.8, sima(0, 0.5, t)) : L3(r[1] * 0.8, r[2], (t - 0.5) * 2), { rad: 12, lapit: 1.0 }), s: atmenet(n + '1', test, J[1][1] - (J[1][1] - J[2][1]) * 0.15, J[0][1] + 0.02, 'y'), c: lc, f: fu });
    R.push({ g: cso([J[2], J[3]], t => L3(r[2], r[3], t), { rad: 10 }), b: n + '2', c: lc, f: fu });
    R.push({ g: cso([J[3], J[4]], t => L3(r[3], r[4], t), { rad: 10 }), b: n + '3', c: lc, f: P.patas ? 1 : fu });
    if (P.patas) R.push({ g: henger(r[4] * 1.05, r[4] * 1.35, r[4] * 1.9, 10), p: [J[4][0], r[4] * 0.95, J[4][2] + r[4] * 0.25], r: [0.12, 0, 0], b: n + '3', c: P.pataSzin ?? 0x221c18, f: 0 });
    else R.push({ g: gomb(r[4] * 1.45, 12, 8), p: [J[4][0], r[4] * 0.9, J[4][2] + r[4] * 0.6], sc: [1, 0.62, 1.35], b: n + '3', c: lc, f: fu });
  }
  // --- farok
  R.push({ g: cso(T.pts, T.r, { rad: 10 }), s: p => { const t = (T.pts[0][1] - p.y) * 0 + Math.hypot(p.y - T.pts[0][1], p.z - T.pts[0][2]) / T.hossz; return [['far1', 1 - sima(0.3, 0.7, t)], ['far2', sima(0.3, 0.7, t)]]; }, c: T.szin ?? szin, f: T.fur ?? fu });
  if (T.bojt) R.push({ g: gomb(T.bojt[1], 12, 9), p: T.bojt[0], sc: T.bojt[2] ?? [0.8, 1.6, 0.8], b: 'far2', c: T.bojt[3], f: 2 });
  for (const d of P.diszek || []) R.push(d);
  return epitGeo({ csontok: cs, reszek: R });
}

// ======================================================================= fajok
const kutyaSzin = (v) => {
  const has = new THREE.Color(v.hat).lerp(new THREE.Color(0xf0e6d4), v.vil ?? 0.55).getHex();
  return szorSzin({ hat: v.hat, has, hatar: 0.36, lagy: 0.1, y0: 0.3, y1: 0.6, folt: v.folt ? true : false, foltSzin: v.folt, foltSkala: 6, foltKuszob: 0.6,
    extra: (p, n, o) => { if (v.mell && p.z > 0.2 && p.y < 0.5 && p.y > 0.26 && Math.abs(p.x) < 0.07) o.lerp(new THREE.Color(v.mell), 0.85); if (v.zokni && p.y < 0.12) o.set(v.zokni); } });
};
export const KUTYA_VALTOZAT = [
  { hat: 0x6a4a2a, vil: 0.5, mell: 0xe8dcc4 },            // Bodri: barna korcs, fehér mellény
  { hat: 0x2a2420, vil: 0.35, mell: 0xb07a40, zokni: 0xb07a40 },   // fekete-cser
  { hat: 0x9a7a4a, vil: 0.45 },                           // homokszín, lusta
  { hat: 0xc8a878, vil: 0.4, folt: 0xf2ead8 },            // kóbor, foltos
  { hat: 0x8a8a84, vil: 0.4, folt: 0x3a3430 },            // szürke, foltos
];
function kutya(v) {
  const szin = kutyaSzin(v);
  return negylabu({
    L: 0.44, sh: [0.058, 0.42], hp: [0.062, 0.43], medDy: 0.03, mellDy: 0.04,
    torzs: { hatra: 0.18, elore: 0.17, y: 0.47, sy: 1.15, sx: 0.95, r: t => 0.082 + 0.03 * sima(0.35, 0.8, t), dy: t => -0.028 * sima(0.45, 0.85, t) + 0.012 * sima(0, 0.25, t) },
    nyak: { a0: [0, 0.48, 0.18], a: [0, 0.52, 0.27], b: [0, 0.63, 0.35], r0: 0.075, r1: 0.06 },
    fej: { k: [0, 0.645, 0.38], kp: [0, 0.665, 0.385], kh: 0.17, kr: t => 0.075 * Math.sin(Math.PI * (0.12 + t * 0.8)) + 0.012, ksy: 0.92, ksx: 1.05,
      pp: [0, 0.64, 0.49], ph: 0.13, pr: t => 0.052 - 0.02 * t, psy: 0.85, pofaSzin: new THREE.Color(v.hat).lerp(new THREE.Color(0xe6dcc8), 0.12).getHex(),
      all: [0, 0.62, 0.43], ap: [0, 0.61, 0.49], ah: 0.09, ar: 0.026,
      orr: [[0, 0.648, 0.556], 0.021], szem: [[0.046, 0.69, 0.44], 0.0135], szemhej: true,
      cso: { pts: [[0, 0.69, 0.33], [0, 0.69, 0.41], [0, 0.664, 0.48], [0, 0.648, 0.54]], r: t => 0.072 * (1 - 0.5 * sima(0.3, 0.85, t)) * (1 - 0.15 * sima(0.9, 1, t)), pofa: 0.55, koponya: [[0, 0.7, 0.37], 0.07, [1.05, 0.95, 1.1]] },
      ful: [[0.068, 0.73, 0.36], { tipus: 'logo', h: 0.11, w: 0.05, szin: new THREE.Color(v.hat).multiplyScalar(0.72).getHex() }] },
    labE: [[0.0, 0.5], [0.0, 0.42], [-0.035, 0.26], [0.0, 0.085], [0.025, 0.02]],
    labH: [[0.02, 0.5], [0.0, 0.43], [0.07, 0.27], [-0.06, 0.11], [-0.04, 0.02]],
    labRE: [0.055, 0.042, 0.032, 0.024, 0.021], labRH: [0.065, 0.05, 0.034, 0.023, 0.021],
    farok: { pts: [[0, 0.5, -0.3], [0, 0.55, -0.38], [0, 0.6, -0.46], [0, 0.6, -0.53]], hossz: 0.26, r: t => 0.03 - 0.016 * t, fur: 2 },
    szin, fur: 1,
  });
}
function macska(v) {
  const szin = szorSzin({ hat: v.hat, has: v.has, hatar: 0.4, lagy: 0.14, y0: 0.12, y1: 0.32,
    extra: (p, n, o) => { if (v.csik) { const z = Math.sin(p.z * 70 + Math.sin(p.x * 30) * 1.5 + zaj3(p.x * 20, p.y * 20, p.z * 20) * 2.5); if (z > 0.35 && p.y > 0.2) o.lerp(new THREE.Color(v.csik), 0.7); } } });
  return negylabu({
    L: 0.24, sh: [0.036, 0.21], hp: [0.04, 0.22], medDy: 0.025, mellDy: 0.02,
    torzs: { hatra: 0.095, elore: 0.095, y: 0.235, sy: 1.05, r: t => 0.06 + 0.022 * Math.sin(Math.PI * t) },
    nyak: { a0: [0, 0.25, 0.09], a: [0, 0.27, 0.14], b: [0, 0.31, 0.18], r0: 0.045, r1: 0.04 },
    fej: { k: [0, 0.325, 0.205], kp: [0, 0.33, 0.205], kh: 0.1, kr: t => 0.052 * Math.sin(Math.PI * (0.1 + t * 0.82)) + 0.006, ksy: 0.9, ksx: 1.12,
      pp: [0, 0.315, 0.255], ph: 0.04, pr: t => 0.026 - 0.006 * t, psy: 0.75, pofaSzin: v.pofa ?? v.has,
      all: [0, 0.305, 0.23], ap: [0, 0.298, 0.252], ah: 0.035, ar: 0.016,
      orr: [[0, 0.322, 0.276], 0.008], orrSzin: 0xc07a78, szem: [[0.026, 0.338, 0.248], 0.011], szemSzin: 0x6a8a2a,
      ful: [[0.03, 0.365, 0.2], { tipus: 'allo', h: 0.045, w: 0.032, iv: 0.12, dol: 0.35, szin: v.hat }] },
    labE: [[0.0, 0.25], [0.0, 0.21], [-0.02, 0.13], [0.0, 0.04], [0.012, 0.012]],
    labH: [[0.01, 0.25], [0.0, 0.22], [0.045, 0.14], [-0.035, 0.055], [-0.02, 0.012]],
    labRE: [0.034, 0.026, 0.019, 0.014, 0.013], labRH: [0.045, 0.034, 0.02, 0.014, 0.013],
    farok: { pts: [[0, 0.25, -0.16], [0, 0.22, -0.24], [0, 0.26, -0.33], [0, 0.36, -0.37], [0, 0.42, -0.35]], hossz: 0.32, r: t => 0.017 - 0.006 * t, fur: 2 },
    szin, fur: 1,
  });
}
function tehen() {
  // magyar szürke: világos ezüstszürke, a nyak, a váll és a lábvég sötétebb; fekete pofa és pata; hosszú, kifelé-fölfelé ívelő lantszarv
  const vil = new THREE.Color(0xc4c1b8), sot = new THREE.Color(0x76736c), o = new THREE.Color();
  const szin = (p) => {
    const elo = sima(0.25, 0.75, p.z), lab = 1 - sima(0.22, 0.5, p.y), alap = sima(0.6, 1.2, p.y);
    o.copy(vil).lerp(sot, Math.min(1, elo * 0.75 * (0.6 + 0.4 * alap) + lab * 0.85)); return o.getHex();
  };
  const g = negylabu({
    L: 1.1, sh: [0.155, 0.92], hp: [0.165, 0.98], medDy: 0.12, mellDy: 0.14,
    torzs: { hatra: 0.38, elore: 0.38, y: 1.04, sy: 1.15, sx: 1.0, r: t => 0.27 + 0.07 * Math.sin(Math.PI * t) + 0.015 * sima(0.7, 1, t), dy: t => -0.06 * Math.sin(Math.PI * t) + 0.05 * sima(0.75, 1, t) },
    nyak: { a0: [0, 1.08, 0.5], a: [0, 1.14, 0.68], m: [0, 1.17, 0.86], b: [0, 1.2, 0.98], r0: 0.22, r1: 0.14, lapit: 1.0 },
    fej: { k: [0, 1.22, 1.02], kp: [0, 1.17, 1.12], kh: 0.4, kr: t => 0.085 + 0.035 * Math.sin(Math.PI * Math.min(1, t * 1.3)), ksy: 1.05, ksx: 1.0, kdol: 0.75,
      pp: [0, 1.0, 1.3], ph: 0.16, pr: t => 0.075 + 0.015 * t, psy: 0.8, pdol: 0.8, pofaSzin: 0x2e2a28,
      all: [0, 1.04, 1.14], ap: [0, 0.96, 1.25], ah: 0.16, ar: 0.05, adol: 0.8,
      orr: [[0, 0.985, 1.38], 0.06], orrSc: [1.25, 0.75, 0.55], szem: [[0.105, 1.21, 1.1], 0.022], szemhej: true,
      cso: { pts: [[0, 1.3, 0.97], [0, 1.23, 1.1], [0, 1.1, 1.25], [0, 1.0, 1.36]], r: t => 0.135 * (1 - 0.38 * sima(0.2, 0.8, t)), pofa: 0.72, koponya: [[0, 1.27, 1.0], 0.13, [1.1, 0.9, 1.0]] },
      ful: [[0.13, 1.29, 1.02], { tipus: 'oldal', h: 0.16, w: 0.085, le: 0.35 }] },
    szarv: { r0: 0.05, r1: 0.014, szin: 0xe6dcc2, hegy: 0x2a2622, agak: [[[0.08, 1.3, 1.0], [0.3, 1.34, 0.98], [0.5, 1.44, 1.03], [0.6, 1.6, 1.08], [0.57, 1.75, 1.03]]] },
    labE: [[0.0, 1.05], [0.0, 0.92], [-0.05, 0.55], [0.0, 0.2], [0.04, 0.04]],
    labH: [[0.05, 1.05], [0.0, 0.98], [0.12, 0.62], [-0.12, 0.3], [-0.06, 0.04]],
    labRE: [0.13, 0.1, 0.07, 0.052, 0.05], labRH: [0.15, 0.11, 0.07, 0.05, 0.05], patas: true, pataSzin: 0x1c1816,
    farok: { pts: [[0, 1.2, -0.78], [0, 1.0, -0.84], [0, 0.75, -0.84], [0, 0.5, -0.82]], hossz: 0.75, r: t => 0.035 - 0.022 * t, fur: 1, bojt: [[0, 0.47, -0.82], 0.055, [0.7, 1.9, 0.7], 0x1e1a18] },
    szin, fur: 1, labSzin: (p) => { o.copy(vil).lerp(sot, 0.25 + 0.6 * (1 - sima(0.15, 0.7, p.y))); return o.getHex(); },
    diszek: [
      { g: gomb(0.1, 14, 10), p: [0, 0.7, -0.5], sc: [1, 0.75, 1.15], b: 'med', c: 0xb8a8a0, f: 1 },           // tőgy
      { g: orso(0.4, t => 0.1 * Math.sin(Math.PI * t), { sy: 1.6, seg: 10, rad: 10 }), p: [0, 0.98, 0.72], r: [-0.9, 0, 0], s: atmenet('mell', 'nyak', 0.6, 0.85), c: szin, f: 1 },   // lebernyeg
    ],
  });
  return g;
}

function kecske(v) {
  const szin = szorSzin({ hat: v.hat, has: v.has, hatar: 0.45, lagy: 0.2, y0: 0.35, y1: 0.8, folt: v.folt ? true : false, foltSzin: v.folt, foltSkala: 5, foltKuszob: 0.6 });
  return negylabu({
    L: 0.52, sh: [0.07, 0.52], hp: [0.075, 0.55], medDy: 0.05, mellDy: 0.05,
    torzs: { hatra: 0.18, elore: 0.19, y: 0.58, sy: 1.2, sx: 0.95, r: t => 0.13 + 0.05 * Math.sin(Math.PI * t), dy: t => -0.03 * Math.sin(Math.PI * t) },
    nyak: { a0: [0, 0.6, 0.24], a: [0, 0.66, 0.33], b: [0, 0.82, 0.42], r0: 0.085, r1: 0.06, lapit: 1.3 },
    fej: { k: [0, 0.86, 0.44], kp: [0, 0.87, 0.47], kh: 0.15, kr: t => 0.062 + 0.01 * Math.sin(Math.PI * t), kdol: 0.6,
      pp: [0, 0.815, 0.55], ph: 0.13, pr: t => 0.05 - 0.016 * t, psy: 0.95, pdol: 0.75, pofaSzin: new THREE.Color(v.hat).lerp(new THREE.Color(v.has), 0.4).getHex(),
      all: [0, 0.8, 0.5], ap: [0, 0.79, 0.55], ah: 0.1, ar: 0.024, adol: 0.75,
      orr: [[0, 0.78, 0.615], 0.02], orrSzin: 0x4a3a34,
      cso: { pts: [[0, 0.91, 0.43], [0, 0.88, 0.5], [0, 0.82, 0.57], [0, 0.785, 0.605]], r: t => 0.06 * (1 - 0.45 * sima(0.25, 0.9, t)), pofa: 0.7, koponya: [[0, 0.91, 0.45], 0.06, [1.05, 0.95, 1.1]] }, szem: [[0.055, 0.88, 0.5], 0.015], szemSzin: 0x8a6a1a, szemhej: true,
      ful: [[0.06, 0.9, 0.45], { tipus: 'oldal', h: 0.1, w: 0.045, le: 0.45 }] },
    szarv: { r0: 0.022, r1: 0.006, szin: 0x6a5a48, hegy: 0x4a3e32, agak: [[[0.03, 0.93, 0.46], [0.05, 1.0, 0.42], [0.07, 1.04, 0.35], [0.08, 1.02, 0.29]]] },
    labE: [[0.0, 0.62], [0.0, 0.52], [-0.03, 0.32], [0.0, 0.11], [0.02, 0.025]],
    labH: [[0.03, 0.62], [0.0, 0.55], [0.07, 0.36], [-0.07, 0.16], [-0.04, 0.025]],
    labRE: [0.075, 0.055, 0.036, 0.025, 0.024], labRH: [0.09, 0.07, 0.036, 0.024, 0.024], patas: true, pataSzin: 0x3a302a,
    farok: { pts: [[0, 0.68, -0.38], [0, 0.73, -0.42], [0, 0.78, -0.44]], hossz: 0.1, r: t => 0.03 - 0.012 * t, fur: 2 },
    szin, fur: 2,
    diszek: [{ g: kup(0.025, 0.09, 8), p: [0, 0.73, 0.55], r: [Math.PI - 0.3, 0, 0], b: 'all', c: new THREE.Color(v.has).multiplyScalar(0.85).getHex(), f: 2 }],   // szakáll
  });
}
function oz(bak) {
  const vor = 0x9a5a2e, has = 0xd8b48a, o = new THREE.Color(), cv = new THREE.Color(vor), cb = new THREE.Color(has), tk = new THREE.Color(0xf2ece0);
  const szin = (p, n) => {
    const t = Math.min(1, Math.max(0, (p.y - 0.45) / 0.35)), u = sima(0.25, 0.6, t + n.y * 0.2);
    o.copy(cb).lerp(cv, u);
    if (p.z < -0.36 && p.y > 0.55 && p.y < 0.82) o.lerp(tk, sima(-0.36, -0.42, p.z));   // a tükör (fehér far)
    if (p.y > 0.8 && p.z > 0.42 && p.y < 0.95) o.lerp(new THREE.Color(0xe8dcc8), sima(0.85, 0.9, p.y) * (p.z > 0.6 ? 1 : 0) * 0.6);
    return o.getHex();
  };
  return negylabu({
    L: 0.6, sh: [0.062, 0.62], hp: [0.068, 0.68], medDy: 0.04, mellDy: 0.05,
    torzs: { hatra: 0.17, elore: 0.17, y: 0.7, sy: 1.15, sx: 0.88, r: t => 0.12 + 0.035 * Math.sin(Math.PI * t), dy: t => 0.025 * sima(0, 0.25, t) },
    nyak: { a0: [0, 0.74, 0.25], a: [0, 0.8, 0.34], m: [0, 0.94, 0.42], b: [0, 1.04, 0.47], r0: 0.07, r1: 0.05, lapit: 1.25 },
    fej: { k: [0, 1.08, 0.5], kp: [0, 1.08, 0.52], kh: 0.13, kr: t => 0.058 * Math.sin(Math.PI * (0.15 + t * 0.75)) + 0.008, kdol: 0.35,
      pp: [0, 1.045, 0.605], ph: 0.12, pr: t => 0.045 - 0.017 * t, psy: 0.9, pdol: 0.42, pofaSzin: 0x8a5a34,
      all: [0, 1.03, 0.55], ap: [0, 1.02, 0.6], ah: 0.08, ar: 0.02, adol: 0.45,
      orr: [[0, 1.02, 0.672], 0.02], szem: [[0.046, 1.105, 0.55], 0.016], szemhej: true,
      cso: { pts: [[0, 1.11, 0.47], [0, 1.1, 0.54], [0, 1.06, 0.62], [0, 1.025, 0.665]], r: t => 0.056 * (1 - 0.5 * sima(0.2, 0.9, t)), pofa: 0.75, koponya: [[0, 1.12, 0.5], 0.055, [1.0, 0.95, 1.15]] },
      ful: [[0.05, 1.14, 0.49], { tipus: 'allo', h: 0.12, w: 0.06, iv: 0.22, dol: 0.7, rx: -0.3, hegySzin: 0x3a2a1e }] },
    szarv: bak ? { r0: 0.014, r1: 0.006, szin: 0x5a4632, hegy: 0xe8dcc0, agak: [
      [[0.03, 1.15, 0.5], [0.04, 1.24, 0.49], [0.045, 1.33, 0.47]], [[0.04, 1.24, 0.49], [0.04, 1.27, 0.54]], [[0.044, 1.3, 0.475], [0.05, 1.32, 0.43]]] } : null,
    labE: [[0.0, 0.7], [0.0, 0.62], [-0.03, 0.38], [0.0, 0.14], [0.03, 0.02]],
    labH: [[0.03, 0.72], [0.0, 0.68], [0.1, 0.42], [-0.1, 0.2], [-0.06, 0.02]],
    labRE: [0.06, 0.042, 0.024, 0.017, 0.016], labRH: [0.085, 0.06, 0.026, 0.017, 0.016], patas: true, pataSzin: 0x2a2220,
    farok: { pts: [[0, 0.76, -0.4], [0, 0.74, -0.43], [0, 0.71, -0.44]], hossz: 0.05, r: t => 0.02, szin: 0xf2ece0 },
    szin, fur: 1,
  });
}
function nyul() {
  const szin = szorSzin({ hat: 0x8a7254, has: 0xece4d4, hatar: 0.35, lagy: 0.14, y0: 0.06, y1: 0.24,
    extra: (p, n, o) => { o.multiplyScalar(0.9 + 0.2 * zaj3(p.x * 40, p.y * 40, p.z * 40)); } });
  return negylabu({
    L: 0.2, sh: [0.032, 0.14], hp: [0.045, 0.15], medDy: 0.03, mellDy: 0.02,
    torzs: { hatra: 0.09, elore: 0.06, y: 0.17, sy: 1.05, r: t => 0.065 + 0.02 * Math.sin(Math.PI * t) - 0.015 * sima(0.7, 1, t) },
    nyak: { a0: [0, 0.18, 0.06], a: [0, 0.2, 0.1], b: [0, 0.24, 0.14], r0: 0.042, r1: 0.036 },
    fej: { k: [0, 0.255, 0.16], kp: [0, 0.255, 0.165], kh: 0.09, kr: t => 0.042 * Math.sin(Math.PI * (0.1 + t * 0.8)) + 0.006, ksx: 0.92,
      pp: [0, 0.243, 0.205], ph: 0.04, pr: t => 0.027 - 0.006 * t, psy: 0.85, pofaSzin: 0xb09878,
      all: [0, 0.235, 0.185], ap: [0, 0.228, 0.2], ah: 0.03, ar: 0.014,
      orr: [[0, 0.248, 0.226], 0.008], orrSzin: 0x6a4a40, szem: [[0.033, 0.268, 0.18], 0.012], szemSzin: 0x3a2410,
      ful: [[0.018, 0.29, 0.15], { tipus: 'allo', h: 0.12, w: 0.03, iv: 0.1, dol: 0.12, rx: -0.55, hegySzin: 0x1a1410 }] },
    labE: [[0.0, 0.15], [0.0, 0.14], [-0.01, 0.08], [0.01, 0.025], [0.02, 0.008]],
    labH: [[0.02, 0.18], [0.0, 0.15], [0.06, 0.1], [-0.07, 0.045], [-0.02, 0.008]],
    labRE: [0.022, 0.017, 0.012, 0.01, 0.009], labRH: [0.05, 0.04, 0.02, 0.013, 0.012],
    farok: { pts: [[0, 0.19, -0.15], [0, 0.205, -0.17]], hossz: 0.03, r: t => 0.025, szin: 0xf6f2ea, fur: 2 },
    szin, fur: 1,
  });
}

// ======================================================================= madár
/** Kiterített szárnylap (a gólyáé): a váll az origó, a fesztáv s·x irányban (span m), a húr hátrafelé (−z). A hegyén az
 *  evezőtollak ujjszerűen szétállnak (a kilépőél fogazott), a belépőél vastagabb (profil). Felül és alul is van lapja. */
function szarnyLap(span, chord, s) {
  const U = 22, V = 4, P = [], I = [];
  const hur = u => chord * (u < 0.62 ? 1 - 0.12 * u : 0.93 - 0.7 * (u - 0.62) / 0.38) * (u > 0.66 ? 0.62 + 0.38 * Math.abs(Math.cos((u - 0.66) * Math.PI * 8.5)) : 1);
  for (const lap of [1, -1]) {
    const b0 = P.length / 3;
    for (let i = 0; i <= U; i++) {
      const u = i / U, le = chord * 0.3 - u * chord * 0.22, c = Math.max(0.03, hur(u)), y0 = 0.05 * u * u;
      for (let j = 0; j <= V; j++) {
        const v = j / V, vast = 0.022 * (1 - v) * (1 - 0.7 * u) + 0.002;
        P.push(s * u * span, y0 + lap * vast * 0.5 - v * 0.02 * (1 - u), le - v * c);
      }
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
      const a = b0 + i * (V + 1) + j, b = a + V + 1;
      if (lap * s > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
function madar(P) {
  const cs = [['gy', null, [0, 0, 0]], ['test', 'gy', P.test], ['nyak', 'test', P.nyak], ['fej', 'nyak', P.fej], ['farok', 'test', P.farok],
    ['szB', 'test', [P.sz[0], P.sz[1], P.sz[2]]], ['szB2', 'szB', [P.sz[0] + P.szH * 0.5, P.sz[1], P.sz[2] - (P.szHatra ?? 0)]],
    ['szJ', 'test', [-P.sz[0], P.sz[1], P.sz[2]]], ['szJ2', 'szJ', [-P.sz[0] - P.szH * 0.5, P.sz[1], P.sz[2] - (P.szHatra ?? 0)]]];
  if (P.ketSzarny) cs.push(['csB', 'test', [P.sz[0], P.sz[1], P.sz[2]]], ['csJ', 'test', [-P.sz[0], P.sz[1], P.sz[2]]]);
  const R = [];
  for (const s of [1, -1]) {
    const n = s > 0 ? 'lB' : 'lJ';
    cs.push([n + '1', 'test', [P.comb[0] * s, P.comb[1], P.comb[2]]], [n + '2', n + '1', [P.terd[0] * s, P.terd[1], P.terd[2]]]);
  }
  const t0 = P.test;
  R.push({ g: orso(P.th, P.tr, { sy: P.tsy, sx: P.tsx ?? 1, dy: P.tdy, seg: 18, rad: 16 }), p: [0, t0[1], t0[2] + (P.tdz ?? 0)], r: [P.tdol ?? 0, 0, 0], b: 'test', c: P.szin, f: 3 });
  R.push({ g: cso(P.nyakPts, P.nyakR, { rad: 12 }), s: vonal('test', 'fej', P.nyakPts[0], P.nyakPts.at(-1), 0.15, 0.95), c: P.nyakSzin ?? P.szin, f: P.nyakFur ?? 3 });
  R.push({ g: gomb(P.fejR, 14, 10), p: P.fej, sc: P.fejSc ?? [0.85, 0.95, 1.15], b: 'fej', c: P.fejSzin ?? P.szin, f: 3 });
  R.push({ g: kup(P.csor[1], P.csor[2], 10), p: P.csor[0], r: [Math.PI / 2 + (P.csor[4] ?? 0.15), 0, 0], sc: [1, 1, 0.75], b: 'fej', c: P.csor[3], f: 0 });
  for (const s of [1, -1]) {
    R.push({ g: gomb(P.szemR, 10, 8), p: [P.szem[0] * s, P.szem[1], P.szem[2]], b: 'fej', c: P.szemSzin ?? 0x1a1208, f: 4 });
    // szárny: tő + kézrész, a szárny síkja vízszintes (nyugalomban kitárt), a csontváz hajtja össze
    const tz = P.sz[2], tx = P.sz[0] * s, hh = P.szH, b1 = s > 0 ? 'szB' : 'szJ', b2 = b1 + '2';
    if (P.ketSzarny) {
      // a gólya: összecsukott szárny a test oldalán (fehér, a hátsó fele fekete evezőtoll), és külön a repülő szárny —
      // egy darabból álló, kiterített lap (a kar fehér, az evezőtollak feketék, a hegyén ujjszerűen szétálló tollak).
      // A mozgató a kettő közt vált (a nem használtat nullára skálázza).
      const cb = s > 0 ? 'csB' : 'csJ';
      const csSzin = p => (p.z < tz - 0.24 || (p.y < P.sz[1] - 0.06 && p.z < tz - 0.04) ? 0x16161a : 0xf2f0ea);
      { const X = new THREE.Vector3(-0.3 * s, 0.95, 0).normalize(), Y = new THREE.Vector3(0, -0.14, -1).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
        R.push({ g: level(0.66, 0.17, { vast: 0.02, iv: 0 }), p: [tx * 1.08, P.sz[1] - 0.05, tz + 0.12], bazis: [X.toArray(), Y.toArray(), Z.toArray()], b: cb, c: csSzin, f: 3 }); }
      const u = p => (Math.abs(p.x) - Math.abs(tx)) / hh;
      R.push({ g: szarnyLap(hh, P.szW, s), p: [tx, P.sz[1], tz], s: p => { const t = sima(0.4, 0.62, u(p)); return [[b1, 1 - t], [b2, t]]; },
        c: p => (u(p) > 0.58 || p.z < tz - P.szW * 0.42 ? 0x16161a : 0xf2f0ea), f: 3 });
    } else if (P.csukott) {   // a tyúk szárnya nyugalomban összecsukva a test oldalán (függőleges sík, hátrafelé); a csontváz csak emeli
      R.push({ g: level(hh, P.szW, { vast: 0.014, iv: 0 }), p: [tx, P.sz[1], tz], bazis: [[0, 1, 0], [0, -0.12, -1], [-1, 0, 0]], b: b1, c: P.szarnySzin ?? P.szin, f: 3 });
      R.push({ g: level(hh * 0.75, P.szW * 0.7, { vast: 0.01, iv: 0 }), p: [tx * 0.97, P.sz[1] - P.szW * 0.25, tz - hh * 0.35], bazis: [[0, 1, 0], [0, -0.05, -1], [-1, 0, 0]], b: b2, c: P.evezoSzin ?? P.szin, f: 3 });
    } else {
    R.push({ g: level(hh * 0.55, P.szW, { vast: 0.012, iv: 0 }), p: [tx, P.sz[1], tz + P.szW * 0.2], r: [-Math.PI / 2, 0, -Math.PI / 2 * s], b: b1, c: P.szarnySzin ?? P.szin, f: 3 });
    R.push({ g: level(hh * 0.62, P.szW * 0.85, { vast: 0.01, iv: 0 }), p: [tx + hh * 0.45 * s, P.sz[1], tz + P.szW * 0.1 - (P.szHatra ?? 0)], r: [-Math.PI / 2, 0, -Math.PI / 2 * s + (P.szHegy ?? 0.25) * s], b: b2, c: P.evezoSzin ?? P.szarnySzin ?? P.szin, f: 3 });
    }
    // láb
    const n = s > 0 ? 'lB' : 'lJ', c0 = [P.comb[0] * s, P.comb[1], P.comb[2]], c1 = [P.terd[0] * s, P.terd[1], P.terd[2]], c2 = [P.terd[0] * s, P.labVeg[1], P.labVeg[2]];
    R.push({ g: cso([[c0[0] * 0.7, c0[1] + 0.02, c0[2]], c0, c1], t => L3(P.combR, P.labR, t), { rad: 9 }), b: n + '1', c: P.combSzin ?? P.szin, f: P.combFur ?? 3 });
    R.push({ g: cso([c1, c2], t => P.labR, { rad: 7 }), b: n + '2', c: P.labSzin, f: 0 });
    for (const a of [-0.45, 0, 0.45]) R.push({ g: cso([c2, [c2[0] + Math.sin(a) * P.ujj, 0.006, c2[2] + Math.cos(a) * P.ujj]], t => P.labR * 0.7, { rad: 6 }), b: n + '2', c: P.labSzin, f: 0 });
    R.push({ g: cso([c2, [c2[0], 0.006, c2[2] - P.ujj * 0.5]], t => P.labR * 0.6, { rad: 6 }), b: n + '2', c: P.labSzin, f: 0 });
  }
  for (const d of P.farokTollak || []) R.push({ g: level(d.h, d.w, { vast: 0.008, iv: d.iv ?? 0 }), p: d.p, r: d.r, b: 'farok', c: d.c, f: 3 });
  for (const d of P.diszek || []) R.push(d);
  return epitGeo({ csontok: cs, reszek: R });
}
function tyuk(toll, kakas = false) {
  const sot = new THREE.Color(toll).multiplyScalar(0.7).getHex();
  const szin = szorSzin({ hat: toll, has: new THREE.Color(toll).lerp(new THREE.Color(0xfff4e0), 0.15).getHex(), hatar: 0.5, y0: 0.15, y1: 0.36 });
  const farok = kakas
    ? [0.0, 0.35, -0.35, 0.7].map((a, i) => ({ h: 0.2 + i * 0.03, w: 0.05, iv: 0.3, p: [Math.sin(a) * 0.02, 0.31, -0.11], r: [-0.45 - i * 0.14, 0, a * 0.4], c: i % 2 ? 0x1a2a22 : 0x223428 }))
    : [-0.3, 0, 0.3].map(a => ({ h: 0.12, w: 0.06, iv: 0.12, p: [a * 0.04, 0.32, -0.13], r: [-0.6, 0, a * 0.5], c: sot }));
  return madar({
    test: [0, 0.25, 0], th: kakas ? 0.3 : 0.28, tr: t => 0.11 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) + 0.015, tsy: 1.0, tsx: 0.95, tdol: -0.18, tdy: t => -0.015 * Math.sin(Math.PI * t),
    nyak: [0, 0.32, 0.1], fej: [0, kakas ? 0.45 : 0.42, 0.14], farok: [0, 0.3, -0.12],
    nyakPts: [[0, 0.3, 0.08], [0, 0.36, 0.12], [0, kakas ? 0.43 : 0.4, 0.14]], nyakR: t => L3(0.065, 0.04, t), nyakSzin: kakas ? 0xc8701e : szin,
    fejR: 0.042, fejSzin: kakas ? 0xc8701e : toll, csor: [[0, kakas ? 0.44 : 0.41, 0.19], 0.013, 0.04, 0xd8a43a], szem: [0.028, kakas ? 0.46 : 0.43, 0.155], szemR: 0.008, szemSzin: 0x9a3a10,
    sz: [0.088, 0.29, 0.07], szH: 0.2, szW: 0.1, szHatra: 0.0, csukott: true, szarnySzin: sot, evezoSzin: new THREE.Color(sot).multiplyScalar(0.8).getHex(),
    comb: [0.045, 0.19, 0.0], terd: [0.045, 0.1, 0.01], labVeg: [0, 0.012, 0.02], combR: 0.04, labR: 0.009, ujj: 0.045, labSzin: 0xd9a136,
    szin, farokTollak: farok,
    diszek: [
      { g: level(kakas ? 0.07 : 0.035, kakas ? 0.08 : 0.05, { vast: 0.008 }), p: [0, kakas ? 0.47 : 0.445, 0.14], r: [0.2, 0, 0], sc: [1, 1, 1], b: 'fej', c: 0xc81a1a, f: 0 },   // taréj
      { g: gomb(kakas ? 0.018 : 0.011, 8, 6), p: [0, kakas ? 0.41 : 0.39, 0.175], sc: [0.6, 1.5, 0.8], b: 'fej', c: 0xc81a1a, f: 0 },   // lebeny
    ],
  });
}
function golya() {
  const feher = 0xf2f0ea, fek = 0x16161a;
  return madar({
    test: [0, 0.82, 0], th: 0.6, tr: t => 0.15 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.95)) + 0.01, tsy: 0.95, tsx: 0.92, tdol: -0.1,
    nyak: [0, 0.95, 0.24], fej: [0, 1.32, 0.34], farok: [0, 0.86, -0.28],
    nyakPts: [[0, 0.92, 0.2], [0, 1.08, 0.28], [0, 1.22, 0.26], [0, 1.31, 0.32]], nyakR: t => L3(0.075, 0.035, t), nyakSzin: feher, nyakFur: 3,
    fejR: 0.05, fejSc: [0.8, 0.9, 1.25], csor: [[0, 1.3, 0.53], 0.022, 0.32, 0xd03a22, 0.12], szem: [0.035, 1.34, 0.37], szemR: 0.009,
    sz: [0.11, 0.9, 0.02], szH: 0.95, szW: 0.34, szHatra: 0.0, ketSzarny: true,
    comb: [0.07, 0.72, -0.02], terd: [0.07, 0.4, -0.04], labVeg: [0, 0.015, 0.0], combR: 0.04, labR: 0.014, ujj: 0.09, labSzin: 0xd8442a, combSzin: 0xd8442a, combFur: 0,
    szin: p => p.z < -0.18 && p.y > 0.8 ? fek : feher,
    farokTollak: [{ h: 0.18, w: 0.12, p: [0, 0.86, -0.27], r: [-1.6, 0, 0], c: feher }],
  });
}

// ======================================================================= katalógus
const _cache = new Map();
/** A faj (és változat) közös geometriája. */
export function fajGeo(faj, v = 0) {
  const k = faj + ':' + v; if (_cache.has(k)) return _cache.get(k);
  const G = faj === 'kutya' ? kutya(KUTYA_VALTOZAT[v % KUTYA_VALTOZAT.length])
    : faj === 'macska' ? macska([{ hat: 0x9a8a72, has: 0xe8dfcc, csik: 0x3a3226 }, { hat: 0x2a2624, has: 0xe8e4dc }, { hat: 0xd08a3a, has: 0xf0dcc0, csik: 0xa05a1e }][v % 3])
    : faj === 'tehen' ? tehen()
    : faj === 'kecske' ? kecske([{ hat: 0xe8e2d4, has: 0xf4f0e8 }, { hat: 0x7a5434, has: 0xc8a878, folt: 0x2a221c }][v % 2])
    : faj === 'oz' ? oz(v % 3 === 0)
    : faj === 'nyul' ? nyul()
    : faj === 'tyuk' ? tyuk([0xf0ece0, 0xa8642a, 0x8a4a1e, 0xe8dcc0][v % 4])
    : faj === 'kakas' ? tyuk(0x7a3a14, true)
    : faj === 'golya' ? golya() : null;
  if (!G) throw new Error('ismeretlen faj: ' + faj);
  _cache.set(k, G); return G;
}

