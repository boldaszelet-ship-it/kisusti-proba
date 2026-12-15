// Kisüsti — arcok és testarányok (M3b 2. kör, 2026-12-14). A bíráló lelete: „a 7 új férfiból 5-nek ugyanaz a bajusz,
// az arc ugyanaz”. Eddig minden férfi ugyanazt a fejhálót kapta (csak a haj és a bajusz-tojás változott). Most:
//   1. ARCMORF: a fej csúcsai kötési világtérben eltolva (fejszélesség, állkapocs, alsó arc hossza, áll, orr, pofa,
//      homlok) — figuránként a seedből, típusonként felülírható (`arc: {…}` a leírásban). A haj és a szem együtt mozog
//      a koponyával, így a kalap és a szemüveg a már torzított fejhez mér.
//   2. SZAKÁLL ÉS BAJUSZ HÉJKÉNT: a bőr egy tartománya kifelé tolva (a héj követi az arc formáját, a szélén 0-ra
//      vékonyodik, így nincs rés és nincs „ragasztott tojás”). Bajusz: kefe, konya, bozontos, ceruza, patko; szakáll:
//      kecske, kor, teli; borosta: csak szín.
//   3. TESTARÁNY: vállszélesség (a vállcsont eltolása), fej- és kézméret (csontskála) — a klipek ezeket nem írják.
// Minden méret méterben, kötési világtérben (a figura +Z felé néz, talp y = 0).
import * as THREE from 'three';

const ss = THREE.MathUtils.smoothstep;
/** 1 az [a, b] sávban, e szélességű lágy széllel (a sávon kívül 0). */
export const sav = (v, a, b, e) => Math.min(ss(v, a - e, a + e), 1 - ss(v, b - e, b + e));
const g1 = (d, s) => Math.exp(-(d * d) / (2 * s * s));

function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Arcparaméterek: a seedből (minden névtelen figura más arcot kap), a kor, nem és alkat irányít, a leírás `arc`
 *  mezője felülír. Mértékegység: szeles/allkapocs/orr/pofa arány (0 = az eredeti fej), hossz/all/homlok méter. */
export function arcParam(s) {
  const R = rnd(((s.seed ?? 1) * 2654435761 + 97) | 0), r = (a = 1) => (R() - 0.5) * 2 * a;
  const f = s.nem !== 'n', idos = s.kor === 'idos', fiatal = s.kor === 'fiatal';
  const kover = s.alkat === 'pocakos' || s.alkat === 'testes' || s.alkat === 'sorhas' ? 1 : s.alkat === 'izmos' ? 0.4 : 0;
  const a = {
    szeles: r(0.035) + 0.03 * kover - (s.alkat === 'vekony' ? 0.025 : 0) + (f ? 0 : -0.02),
    allkapocs: r(0.08) + (f ? 0.05 : -0.06) + 0.09 * kover + (s.alkat === 'izmos' ? 0.12 : 0),
    hossz: r(0.008) + (f ? 0.003 : -0.002),
    all: r(0.006) + (f ? 0.002 : -0.002),
    orr: r(0.25) + (idos ? 0.22 : 0) + (f ? 0.12 : -0.18),
    orrHegy: Math.max(0, r(0.2) + (idos && f ? 0.25 : 0) + (s.pir ?? 0) * 0.12),
    pofa: Math.max(0, 0.55 * kover + r(0.15) + (idos ? 0.1 : 0)),
    homlok: r(0.006),
    szemoldok: 1 + Math.max(0, r(0.25)) + (idos && f ? 0.35 : 0) + (f ? 0.1 : -0.1),
    ful: r(0.1) + (idos ? 0.12 : 0),
  };
  if (fiatal) { a.pofa *= 0.5; a.orrHegy *= 0.3; }
  return { ...a, ...(s.arc || {}) };
}

/** Testarány a leírásból: vall (m, a vállcsont kifelé), fej (skála), kez (skála), nyak (m). */
export function testParam(s) {
  const R = rnd(((s.seed ?? 1) * 40503 + 7) | 0), r = (a = 1) => (R() - 0.5) * 2 * a;
  const f = s.nem !== 'n';
  const t = {
    vall: r(0.006) + ({ izmos: 0.03, testes: 0.012, sorhas: 0.016, pocakos: 0.004, vekony: -0.01 }[s.alkat] ?? 0) + (f ? 0.004 : -0.01),
    // a csomag fejei a valós arányhoz képest nagyok (stilizált): 6 %-kal kisebb fej → 7,3 fej magas alak
    fej: 0.94 + r(0.015),
    // a csomag keze 20 %-kal nagyobb a valósnál („lapát kéz”, bírálat S3)
    kez: f ? 0.84 : 0.8,
  };
  return { ...t, ...(s.test || {}) };
}

/** A fej részeinek klónja arcmorffal. A0: a torzítatlan fej horgonyai. */
export function fejTorzit(S, darabok, A0, F) {
  const v = new THREE.Vector3();
  const cz = A0.kozepZ, eY = A0.szemY, aY = A0.allY, oY = A0.orrY, oZ = A0.orrZ, fx = A0.fejX;
  const elol = z => ss(z, cz - 0.02, cz + 0.04);
  const bazis = new THREE.Vector3(0, oY + 0.012, oZ - 0.03);
  const fulY = eY - 0.008;
  const D = p => {
    const x0 = p.x, y0 = p.y, z0 = p.z;
    const fejW = ss(y0, aY - 0.05, aY + 0.01);              // a nyak alja nem mozdul
    // orr: a hegy körüli tartomány a tőhöz képest nagyít (orr), a hegy előre-lefelé gömbölyödik (orrHegy)
    const dn = Math.hypot(x0 * 1.3, y0 - (oY + 0.006), (z0 - oZ) * 0.8), wn = g1(dn, 0.02) * ss(z0, oZ - 0.04, oZ - 0.015);
    if (wn > 1e-3) {
      p.sub(bazis).multiplyScalar(1 + F.orr * wn).add(bazis);
      const wh = g1(Math.hypot(x0, y0 - oY + 0.002, (z0 - oZ) * 0.7), 0.011);
      p.x *= 1 + F.orrHegy * 0.9 * wh; p.z += F.orrHegy * 0.006 * wh; p.y -= F.orrHegy * 0.002 * wh;
    }
    // alsó arc hossza: a szem alatti elülső rész lefelé (az áll a teljes értékkel), a nyak felé elhal
    const tl = THREE.MathUtils.clamp((eY - y0) / (eY - aY), 0, 1) * ss(y0, aY - 0.07, aY - 0.015) * elol(z0);
    p.y -= F.hossz * tl;
    // áll: előre (és kicsit le)
    const wa = g1(Math.hypot(x0 * 0.8, y0 - (aY + 0.014), (z0 - (oZ - 0.025)) * 0.6), 0.022);
    p.z += F.all * wa; p.y -= F.all * 0.3 * wa;
    // állkapocs és pofa: a száj–áll magasságban oldalra (és a pofa előre is)
    const wj = g1(y0 - (aY + 0.02), 0.022) * ss(z0, cz - 0.05, cz + 0.01) * fejW;
    p.x *= 1 + F.allkapocs * wj;
    const wp = g1(Math.hypot(Math.abs(x0) - fx * 0.62, y0 - (oY - 0.022), (z0 - (cz + 0.035)) * 0.8), 0.028);
    p.x += Math.sign(x0) * F.pofa * 0.012 * wp; p.z += F.pofa * 0.004 * wp; p.y -= F.pofa * 0.004 * wp;
    // fül: a fej oldalán, szemmagasságban, a középsík mögött — kifelé áll
    const wf = g1(Math.hypot(Math.abs(x0) - fx, y0 - fulY, z0 - (cz - 0.012)), 0.018) * ss(Math.abs(x0), fx * 0.8, fx * 0.95);
    p.x += Math.sign(x0) * F.ful * 0.012 * wf;
    // homlok/koponya: a szem fölött felfelé
    p.y += F.homlok * ss(y0, eY + 0.01, eY + 0.09);
    // fejszélesség: a teljes fej (haj is), a nyak alja nem
    p.x *= 1 + F.szeles * fejW;
    return p;
  };
  return darabok.map(d => {
    const geo = d.geo.clone(), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(S.bind); D(v).applyMatrix4(S.bindInv); pos.setXYZ(i, v.x, v.y, v.z); }
    return { ...d, geo };
  });
}

/** Szőrzet-mezők (bajusz, szakáll, borosta): f(p, n) ∈ [0, 1] kötési világtérben; > 0 ott, ahol szőr van, a szélén
 *  lágyan 0-ra fut. A: a (torzított) fej horgonyai. Visszaad: [{ f, vastag, szerep }]. */
export function szorzet(A, bajusz, szakall) {
  const w = A.fejX * 0.42, yM = A.orrY - 0.03, fx = A.fejX;
  const elol = (p, n) => ss(n.z, -0.15, 0.3) * ss(p.z, A.kozepZ - 0.01, A.kozepZ + 0.03);
  const X = p => Math.abs(p.x) / w;
  const orrAlja = p => A.orrY - 0.011 - 0.004 * X(p) ** 2;
  const kefe = (p, n) => sav(X(p), -1, 0.96, 0.16) * sav(p.y, yM + 0.0012, orrAlja(p), 0.0026) * elol(p, n);
  const lelogo = (p, n) => sav(X(p), 0.62, 1.12, 0.1) * sav(p.y, yM - 0.014, yM + 0.004, 0.0025) * elol(p, n);
  const B = {
    kefe: { f: kefe, vastag: 0.0048 },
    konya: { f: (p, n) => Math.max(kefe(p, n), lelogo(p, n)), vastag: 0.0055 },
    bozontos: { f: (p, n) => sav(X(p), -1, 1.12, 0.2) * sav(p.y, yM - 0.003, A.orrY - 0.009, 0.0035) * elol(p, n), vastag: 0.007 },
    ceruza: { f: (p, n) => sav(X(p), -1, 0.82, 0.12) * sav(p.y, yM + 0.0022, yM + 0.0058, 0.0011) * elol(p, n), vastag: 0.0022 },
    patko: { f: (p, n) => Math.max(kefe(p, n), lelogo(p, n), sav(X(p), 0.88, 1.1, 0.07) * sav(p.y, A.allY + 0.012, yM + 0.004, 0.004) * elol(p, n)), vastag: 0.0042 },
  };
  const ajak = p => sav(X(p), -1, 1.0, 0.12) * sav(p.y, yM - 0.0085, yM + 0.0055, 0.0015);
  const kecske = (p, n) => sav(X(p), -1, 0.6, 0.18) * sav(p.y, A.allY - 0.008, yM - 0.009, 0.004) * elol(p, n);
  const teli = (p, n) => {
    const ax = Math.abs(p.x) / fx;
    const felso = A.orrY - 0.012 + 0.03 * ax * ax;                 // a pofacsont vonala a fül felé emelkedik
    const hatul = ss(p.z, A.hatZ + (A.kozepZ - A.hatZ) * 0.85, A.kozepZ - 0.005);
    return sav(p.y, A.allY - 0.045, felso, 0.005) * hatul * (1 - ajak(p)) * ss(n.y, -0.98, -0.55 + 0.9 * ss(p.y, A.allY - 0.02, A.allY + 0.01));
  };
  const K = {
    kecske: { f: kecske, vastag: 0.008 },
    kor: { f: (p, n) => Math.max(kecske(p, n), kefe(p, n), sav(X(p), 0.6, 1.04, 0.12) * sav(p.y, yM - 0.014, yM + 0.004, 0.0025) * elol(p, n)), vastag: 0.0065 },
    teli: { f: teli, vastag: 0.011 },
  };
  const out = [];
  if (bajusz && B[bajusz]) out.push({ ...B[bajusz], szerep: 'bajusz' });
  if (szakall && K[szakall]) out.push({ ...K[szakall], szerep: 'bajusz' });
  return out;
}
/** Borosta (csak szín): a teljes szakáll-tartomány, a bőrszín a hajszín felé sötétül. */
export function borostaMezo(A) {
  const t = szorzet(A, null, 'teli')[0].f;
  return p => t(p, { z: 1, y: 0 });
}
