// Kisüsti — belső terek bútorai és kellékei saját geometriából (Epito: anyagonként egy háló szobánként).
// Minden függvény a szoba helyi rendszerében dolgozik (y = 0 a padló), ry a tárgy elforgatása y körül.
import * as THREE from 'three';
import { falGeo } from '../geo.js';
import { M } from './anyag.js';

const forg = (x, z, ry, lx, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; };
/** Tárgy-helyi doboz: (x, z, ry) a tárgy helye, (lx, ly, lz) a részé benne. */
export function db(E, m, x, z, ry, lx, ly, lz, w, h, d, rx = 0, rz = 0, o) {
  const [a, b] = forg(x, z, ry, lx, lz); E.doboz(m, a, ly, b, w, h, d, ry, rx, rz, o);
}
export function hg(E, m, x, z, ry, lx, ly, lz, r1, r2, h, seg = 12, rx = 0, rz = 0, o) {
  const [a, b] = forg(x, z, ry, lx, lz); E.henger(m, a, ly, b, r1, r2, h, seg, ry, rx, rz, o);
}

/** Asztal: lap + 4 láb + káva. */
export function asztal(E, x, z, ry, w = 1.2, d = 0.8, h = 0.76, lap = M.fa, lab = M.faSotet, abrosz = null) {
  db(E, lap, x, z, ry, 0, h - 0.025, 0, w, 0.05, d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) db(E, lab, x, z, ry, sx * (w / 2 - 0.06), (h - 0.05) / 2, sz * (d / 2 - 0.06), 0.06, h - 0.05, 0.06);
  db(E, lab, x, z, ry, 0, h - 0.1, d / 2 - 0.06, w - 0.16, 0.08, 0.025); db(E, lab, x, z, ry, 0, h - 0.1, -d / 2 + 0.06, w - 0.16, 0.08, 0.025);
  if (abrosz) { db(E, abrosz, x, z, ry, 0, h + 0.002, 0, w + 0.12, 0.006, d + 0.12); for (const s of [-1, 1]) { db(E, abrosz, x, z, ry, 0, h - 0.11, s * (d / 2 + 0.06), w + 0.12, 0.22, 0.006); db(E, abrosz, x, z, ry, s * (w / 2 + 0.06), h - 0.11, 0, 0.006, 0.22, d + 0.12); } }
}
/** Fa szék (háttámla a helyi −z felé): az ülés 0,45 m magas. */
export function szek(E, x, z, ry, m = M.faSotet, ul = M.fa) {
  db(E, ul, x, z, ry, 0, 0.45, 0, 0.42, 0.04, 0.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) db(E, m, x, z, ry, sx * 0.18, 0.215, sz * 0.17, 0.035, 0.43, 0.035);
  for (const sx of [-1, 1]) db(E, m, x, z, ry, sx * 0.18, 0.7, -0.18, 0.035, 0.5, 0.035);
  db(E, ul, x, z, ry, 0, 0.86, -0.185, 0.38, 0.1, 0.025); db(E, ul, x, z, ry, 0, 0.66, -0.185, 0.36, 0.05, 0.02);
}
/** Lóca (háttámla nélküli pad). */
export function loca(E, x, z, ry, L = 1.6, m = M.fa, lab = M.faSotet) {
  db(E, m, x, z, ry, 0, 0.44, 0, L, 0.05, 0.32);
  for (const s of [-1, 1]) db(E, lab, x, z, ry, s * (L / 2 - 0.12), 0.21, 0, 0.05, 0.42, 0.28);
  db(E, lab, x, z, ry, 0, 0.14, 0, L - 0.3, 0.05, 0.04);
}
/** Falipolc tartókkal. */
export function polc(E, x, y, z, ry, w = 1.2, d = 0.25, m = M.fa) {
  db(E, m, x, z, ry, 0, y, 0, w, 0.03, d);
  for (const s of [-1, 1]) db(E, M.vas, x, z, ry, s * (w / 2 - 0.12), y - 0.08, -d / 2 + 0.12, 0.02, 0.15, 0.2, 0.6);
}
/** Üvegek sora egy polcon (véletlen magasság, szín). */
export function uvegek(E, x, y, z, ry, w = 1.0, n = 8, R = Math.random, anyagok = [M.uvegZold, M.uvegBarna, M.uvegTiszta, M.palinka]) {
  for (let i = 0; i < n; i++) {
    const lx = -w / 2 + (i + 0.5) * w / n + (R() - 0.5) * 0.03, m = anyagok[Math.floor(R() * anyagok.length)];
    const h = 0.18 + R() * 0.14, r = 0.03 + R() * 0.02;
    hg(E, m, x, z, ry, lx, y + h / 2, 0, r, r, h, 10);
    hg(E, m, x, z, ry, lx, y + h + 0.03, 0, 0.012, r * 0.7, 0.07, 8);
    hg(E, R() < 0.5 ? M.fekete : M.rez, x, z, ry, lx, y + h + 0.075, 0, 0.013, 0.013, 0.02, 8);
    if (R() < 0.6) db(E, M.papir, x, z, ry, lx, y + h * 0.45, r + 0.001, r * 1.3, h * 0.35, 0.002);   // címke
  }
}
/** Pálinkás kupica (kis talpas pohár) az asztalon. */
export function kupica(E, x, y, z, tele = true) {
  E.henger(M.uvegTiszta, x, y + 0.035, z, 0.022, 0.016, 0.07, 10);
  E.henger(M.uvegTiszta, x, y + 0.004, z, 0.022, 0.022, 0.008, 10);
  if (tele) E.henger(M.palinka, x, y + 0.04, z, 0.019, 0.015, 0.05, 10);
}
/** Söröskorsó habbal. */
export function korso(E, x, y, z) {
  E.henger(M.uvegTiszta, x, y + 0.08, z, 0.045, 0.042, 0.16, 12);
  E.henger(M.sor, x, y + 0.07, z, 0.04, 0.038, 0.13, 12); E.henger(M.hab, x, y + 0.145, z, 0.041, 0.041, 0.02, 12);
}
/** Függő lámpa: zsinór, zománcburás ernyő, izzó (fénylő). Visszaadja az izzó helyét. */
export function fuggoLampa(E, x, z, plafon, mely = 0.7, ernyo = M.zomanc) {
  const y = plafon - mely;
  E.henger(M.fekete, x, (plafon + y) / 2, z, 0.006, 0.006, mely, 6);
  E.henger(ernyo, x, y - 0.04, z, 0.05, 0.2, 0.12, 16, 0, 0, 0);
  E.henger(M.fekete, x, y + 0.03, z, 0.035, 0.05, 0.04, 10);
  const g = new THREE.SphereGeometry(0.045, 10, 8); E.add(g, M.izzo, x, y - 0.1, z, 0, 0, 0, { arnyek: false });
  return [x, y - 0.12, z];
}
/** Bekeretezett kép / felirat a falon (a lap +z felé néz). */
export function kep(E, x, y, z, ry, w, h, lap, keret = M.faSotet, k = 0.04) {
  const g = new THREE.PlaneGeometry(w, h); const [a, b] = forg(x, z, ry, 0, 0.012); E.add(g, lap, a, y, b, ry, 0, 0, { arnyek: false });
  db(E, keret, x, z, ry, 0, y + h / 2 + k / 2, 0, w + 2 * k, k, 0.025); db(E, keret, x, z, ry, 0, y - h / 2 - k / 2, 0, w + 2 * k, k, 0.025);
  db(E, keret, x, z, ry, -w / 2 - k / 2, y, 0, k, h, 0.025); db(E, keret, x, z, ry, w / 2 + k / 2, y, 0, k, h, 0.025);
}
/** Falra ragasztott lap (plakát, cédula), keret nélkül. */
export function lap(E, x, y, z, ry, w, h, m) { const [a, b] = forg(x, z, ry, 0, 0.006); E.add(new THREE.PlaneGeometry(w, h), m, a, y, b, ry, 0, 0, { arnyek: false }); }

/** Szekrény / kredenc: korpusz, ajtók kilinccsel, fiókok. */
export function szekreny(E, x, z, ry, w, h, d, m = M.festettKrem, m2 = M.faSotet) {
  db(E, m, x, z, ry, 0, h / 2, 0, w, h, d);
  db(E, m2, x, z, ry, 0, h + 0.02, 0, w + 0.06, 0.04, d + 0.04);
  db(E, m2, x, z, ry, 0, 0.04, 0, w - 0.02, 0.08, d - 0.02);
  const n = Math.max(1, Math.round(w / 0.5));
  for (let i = 0; i < n; i++) {
    const lx = -w / 2 + (i + 0.5) * w / n;
    db(E, m, x, z, ry, lx, h / 2 + 0.04, d / 2 + 0.008, w / n - 0.04, h - 0.2, 0.015);
    { // ajtókeret (betétes ajtó): négy léc a lap szélén, a betét mélyebben marad
      const aw = w / n - 0.04, ah = h - 0.2, yc = h / 2 + 0.04, zf = d / 2 + 0.02, k = 0.055;
      db(E, m, x, z, ry, lx, yc + ah / 2 - k / 2, zf, aw, k, 0.012); db(E, m, x, z, ry, lx, yc - ah / 2 + k / 2, zf, aw, k, 0.012);
      db(E, m, x, z, ry, lx - aw / 2 + k / 2, yc, zf, k, ah - 2 * k, 0.012); db(E, m, x, z, ry, lx + aw / 2 - k / 2, yc, zf, k, ah - 2 * k, 0.012);
    }
    db(E, M.rez, x, z, ry, lx + (i % 2 ? -1 : 1) * (w / n / 2 - 0.07), h / 2, d / 2 + 0.03, 0.02, 0.08, 0.02);
  }
}
/** Hordó (fekvő vagy álló) saját geometriából, abroncsokkal. */
export function hordo(E, x, y, z, r = 0.3, h = 0.8, fekvo = false, ry = 0) {
  const rx = fekvo ? Math.PI / 2 : 0, yc = fekvo ? y + r : y + h / 2;
  E.henger(M.faSotet, x, yc, z, r * 0.88, r, h / 2, 16, ry, rx); E.henger(M.faSotet, x, yc, z, r, r * 0.88, h / 2, 16, ry, rx);
  const ax = fekvo ? [Math.sin(ry), 0, Math.cos(ry)] : [0, 1, 0];
  for (const t of [-0.42, -0.2, 0.2, 0.42]) E.henger(M.vas, x + ax[0] * t * h, yc + ax[1] * t * h, z + ax[2] * t * h, r * (1 - Math.abs(t) * 0.25) + 0.008, r * (1 - Math.abs(t) * 0.25) + 0.008, 0.03, 16, ry, rx);
}
const SAROK = new Map();
/** Átlátszó, sötét anyag: az alfa a szoba-helyi magasságból (Epito után a csúcs y-ja a szoba rendszerében van). */
function sarokAnyag(P) {
  const k = P.toFixed(2); if (SAROK.has(k)) return SAROK.get(k);
  const m = new THREE.MeshBasicMaterial({ name: 'sarok-arnyek', color: 0x140d07, transparent: true, depthWrite: false });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSy = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSy;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float sa = 0.55 * pow(1.0 - smoothstep(0.0, 0.32, vSy), 1.6) + 0.32 * pow(smoothstep(${(P - 0.55).toFixed(2)}, ${P.toFixed(2)}, vSy), 1.8);
  if (sa < 0.01) discard;
  diffuseColor.a = sa;`);
  };
  m.customProgramCacheKey = () => 'sarok-' + k;
  SAROK.set(k, m); return m;
}
/** Fal-bélés a szoba belsejében: festett felső rész és olajfestékes (vagy deszka) lábazat, a nyílásokkal kivágva. */
export function beles(E, h, B, o = {}) {
  const fel = o.fal || M.vakolat, also = o.labazat || M.olajZold, LH = o.labMag ?? 0.85, plafon = o.plafon ?? h.H;
  for (const O of B.oldalak) {
    const L = O.side === 's' || O.side === 'n' ? h.W - 2 * h.t : h.D - 2 * h.t;
    const lyuk = O.ny.map(N => ({ x: N.x, y: N.y, w: N.w, h: N.h })).filter(N => Math.abs(N.x) < L / 2);
    const c = Math.cos(O.r), s = Math.sin(O.r);
    const hely = (d) => [O.wx + (-h.t / 2 - d) * s, O.wz + (-h.t / 2 - d) * c];   // a fal belső síkja elé d-vel
    const vag = (y0, y1) => lyuk.map(N => ({ x: N.x, w: N.w, y: Math.max(N.y, y0 + 0.002) - y0, h: Math.min(N.y + N.h, y1 - 0.002) - Math.max(N.y, y0 + 0.002) })).filter(N => N.h > 0.01);
    const [ax, az] = hely(0.012); E.add(falGeo(L, plafon, 0.02, vag(0, plafon)), fel, ax, 0, az, O.r, 0, 0, { arnyek: false });
    const [bx, bz] = hely(0.03); E.add(falGeo(L - 0.01, LH, 0.02, vag(0, LH)), also, bx, 0, bz, O.r, 0, 0, { arnyek: false });
    // sarokárnyék (2026-11-28): a padló és a mennyezet mentén sötétedő sáv a fal előtt, a nyílásokkal kivágva — a
    // szoba sarkai így nem lapos, egyenletesen megvilágított síkok (olcsó „contact shadow”, a valós AO helyett)
    { const [cx, cz] = hely(0.036); E.add(falGeo(L - 0.012, plafon, 0.004, vag(0, plafon)), sarokAnyag(plafon), cx, 0, cz, O.r, 0, 0, { arnyek: false }); }
    // a lábazat fölött keskeny díszcsík
    if (o.csik !== false) {
      const ki = lyuk.filter(N => N.y < LH + 0.03 && N.y + N.h > LH).sort((a, b) => a.x - b.x);
      let x0 = -L / 2 + 0.01;
      const sz = (a, b) => { if (b - a < 0.02) return; const fx = (a + b) / 2, fz = -h.t / 2 - 0.045; E.doboz(o.csik || M.faSotet, O.wx + fx * c + fz * s, LH + 0.015, O.wz - fx * s + fz * c, b - a, 0.035, 0.03, O.r); };
      for (const N of ki) { sz(x0, N.x - N.w / 2); x0 = N.x + N.w / 2; }
      sz(x0, L / 2 - 0.01);
    }
  }
}
/** Padló és mennyezet (gerendákkal). */
export function padloPlafon(E, h, o = {}) {
  const w = h.W - 2 * h.t + 0.02, d = h.D - 2 * h.t + 0.02, P = o.plafon ?? h.H;
  E.doboz(o.padlo || M.padlo, 0, -0.04, 0, w, 0.09, d, 0, 0, 0, { arnyek: false });
  E.doboz(o.mennyezet || M.vakolat, 0, P + 0.03, 0, w, 0.06, d);
  if (o.gerenda) {
    const n = Math.max(2, Math.round(w / (o.gerendaKoz || 1.1)));
    for (let i = 0; i < n; i++) E.doboz(o.gerenda, -w / 2 + (i + 0.5) * w / n, P - 0.08, 0, 0.16, 0.2, d, 0, 0, 0, { arnyek: false });
    if (o.mestergerenda) E.doboz(o.gerenda, 0, P - 0.15, 0, w, 0.26, 0.26, 0, 0, 0, { arnyek: false });
  }
}
/** Kitárt ajtólap (deszka) a nyílás belső oldalán, a zsanér a nyílás egyik szélén. */
export function kitartAjto(E, h, A, m = M.festettZold, szog = 2.75, jobb = false) {
  const O = A.O, N = A.N, c = Math.cos(O.r), s = Math.sin(O.r);
  if (jobb) szog = -szog;   // jobbos ajtó: a zsanér a nyílás jobb szélén, a lap a fal mentén a +x felé nyílik
  const fx = jobb ? N.x + N.w / 2 - 0.04 : N.x - N.w / 2 + 0.04, fz = -h.t / 2 - 0.05;   // zsanér a fal belső síkjánál
  const hx = O.wx + fx * c + fz * s, hz = O.wz - fx * s + fz * c;
  const r = O.r + szog;   // a lap a fal mentén a belső tér felé fordul
  const L = N.w - 0.08;
  const sg = jobb ? -1 : 1;
  for (let k = 0; k < 5; k++) { const u = sg * (k + 0.5) * L / 5; db(E, m, hx, hz, r, u, N.h / 2 - 0.02, 0, L / 5 - 0.008, N.h - 0.06, 0.045); }
  for (const yy of [0.35, N.h - 0.4]) db(E, m, hx, hz, r, sg * L / 2, yy, -0.035 * sg, L, 0.13, 0.03);
  db(E, M.vas, hx, hz, r, sg * (L - 0.08), 1.0, 0.035 * sg, 0.03, 0.15, 0.04);
}
