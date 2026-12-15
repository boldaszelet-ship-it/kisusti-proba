// Kisüsti v4 — domborzat (TERV-v4 1. pont). A v0.3 lapos volt: ±3,6 m alapzaj, egy Szőlőhegy-púp, és minden
// település, minden út nullára simítva. Itt:
//  - dombvidék négy skálán (520 / 170 / 58 / 17 m), torzított (domain warp) zajjal, ÉNy felé emelkedő tájjal;
//  - a Szőlőhegy és az ÉNy felé futó gerince (a tanyáról is látszik);
//  - széles folyóvölgy sík ártérrel és töltéssel mindkét parton;
//  - a települések nem nullára, hanem a táj sima rétegére simulnak (enyhe lejtőn állnak, a házak lábazata látszik);
//  - az utak saját hossz-szelvényt kapnak (simítás + lejtéskorlát: Fő út 6%, régi út 7%, földút 8%, vasút 1,2%),
//    a keresztszelvényben bevágással és töltéssel (rézsű); a földutak a lejtőn horhosba vágódnak.
// Az eredmény egy 2 m-es raszter (a terephálóval egy rácson), ezen kívül az analitikus alapdomborzat.
// Determinisztikus: ugyanaz a bemenet ugyanazt a felszínt adja (a sim és a coop-vendég is ezt látja).
import { RIVER, NODES, BOUNDS } from '../../data/regions.js';
import { SZAKASZOK_MIND, VASUT, noise2, segDist, HOLTAG2, holtag2Tav, UJ_HELYEK } from './adat.js';

const HC = [-170, -250];                       // a Szőlőhegy csúcsa (a szőlősorok szintvonalainak középpontja)
const GERINC = [-370, -480];                   // a gerinc ÉNy-i vége (a játéktéren túl)
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const n = (x, z) => noise2(x, z) * 2 - 1;
const trap = (d, a, b, c, e) => d <= a || d >= e ? 0 : d < b ? sm((d - a) / (b - a)) : d <= c ? 1 : 1 - sm((d - c) / (e - c));

/** A domborzat rétegei egy pontban. */
function retegek(x, z) {
  const wx = x + 55 * n(x / 310 + 11.3, z / 310 - 4.1), wz = z + 55 * n(x / 310 - 7.9, z / 310 + 2.6);
  const r = simaRetegek(x, z, wx, wz);
  r.L2 = 3.2 * n(wx / 58 - 2.2, wz / 58 + 6.4);
  r.L3 = 0.55 * n(x / 17 + 0.7, z / 17 - 3.3);
  r.toltes = toltesNal(x);
  return r;
}
const toltesNal = x => 3.2 * trap(Math.abs(x - RIVER.x), 35, 43, 47, 56);
/** A lassan változó rétegek (≥ 120 m-es skála): a raszter ezeket 8 m-es rácsról interpolálja (2026-11-29, B lépés). */
function simaRetegek(x, z, wx, wz) {
  // 2026-11-25 (tulajdonos: „a térkép teljesen sík”): a v4 felszíne 54 m-t tartott, de 4,5%-os átlagos lejtéssel
  // szemmagasból síknak látszott. Most: kétszeres amplitúdó, gerinces (ridged) réteg a dombhátakhoz, magasabb
  // Szőlőhegy, és a játéktéren kívül meredeken emelkedő peremhegység (a horizont sziluettje).
  const L0 = 13 * n(wx / 520 + 3.1, wz / 520 - 7.7) + 5 * n(wx / 260 + 1.7, wz / 260 + 9.2);
  const rg = 1 - Math.abs(n(wx / 230 - 4.4, wz / 230 + 8.8));
  const L1 = 9 * n(wx / 170 + 5.3, wz / 170 + 1.9) + 9 * (rg * rg - 0.45);
  // Szőlőhegy: kerek kúp a csúcs körül, és az ÉNy-i gerinc (a csúcstól távolodva magasodik)
  const rh2 = (x - HC[0]) ** 2 + (z - HC[1]) ** 2;
  const g = segDist(x, z, HC[0], HC[1], GERINC[0], GERINC[1]);
  const hegy = 28 * Math.exp(-rh2 / (2 * 120 ** 2)) + 52 * sm(g.t * 1.45) * Math.exp(-(g.d ** 2) / (2 * 125 ** 2));
  // peremhegység: a játéktér (középpont ~(150, 0)) szélén túl a táj gyorsan emelkedik; a folyóvölgyet nem tölti fel
  // 2026-11-29 (nagyobb térkép, B): a perem a BOUNDS téglalapjától indul (nyugaton és északon a játéktér 640 / 480 m-rel
  // nőtt); a régi, kerek képlet a keleti és a déli szélen marad (min), így ott a horizont nem változik
  const dk = Math.hypot((x - 150) / 1.15, z), sd = Math.max(BOUNDS.x0 - x, x - BOUNDS.x1, BOUNDS.z0 - z, z - BOUNDS.z1);
  const pf = Math.min(sm((dk - 520) / 900), sm((sd + 30) / 900));
  const perem = pf * (95 + 55 * n(wx / 400 + 2.2, wz / 400 - 1.3) + 40 * (rg * rg)) ;
  // táji dőlés: ÉNy-on magasabb, a folyó és dél felé lejt
  const dolt = -0.009 * x - 0.010 * z;
  // folyóvölgy: széles, a közepén sík ártér; töltés mindkét parton
  const dx = Math.abs(x - RIVER.x);
  const arter = sm((dx - 45) / 140);
  const volgy = -8.5 * Math.exp(-(dx * dx) / (2 * 78 ** 2));
  return { L0, L1, hegy, dolt, arter, volgy, perem };
}
/** A sima réteg: erre simulnak a települések (enyhe lejtő, de nem sík lap). */
function simaRet(r) { return r.dolt + 0.7 * r.L0 + r.hegy + r.volgy + r.arter * (0.22 * r.L1 + 0.1 * r.L2 + r.perem); }
/** A teljes táj egy pontban (települések és utak nélkül, a nullszint levonása előtt). */
const teljes = r => r.dolt + r.L0 + r.hegy + r.volgy + r.toltes + r.arter * (r.L1 + r.L2 + r.L3 + r.perem);
/** A nullszint a tanyaudvar: a tanya.js és a játékmenet az udvart y = 0-n építi, ezért az egész táj ehhez tolódik,
 *  a tanya belső köre pedig vízszintes (nem a sima réteg lejtőjén áll). */
const NULLA = simaRet(retegek(0, 0));
/** Az alapdomborzat (települések és utak nélkül). */
export function alapMagassag(x, z) {
  return teljes(retegek(x, z)) - NULLA;
}

/** Települések: [x, z, belső sugár (teljesen a sima rétegen), külső sugár (ott már a táj)]. */
const TELEPULESEK = [
  [0, 0, 24, 62], [230, 18, 82, 132], [230, -100, 18, 42], [232, -190, 66, 106],
  [-270, 140, 70, 116], [530, 290, 118, 176],
  [745, 384, 40, 95],     // a vasút végállomása (a szárnyvonal ne fusson 12 m-es bevágásba)
  [-150, -232, 16, 34],   // a présház terasza a Szőlőhegy oldalában (a lejtő meredekebb lett)
  // 2026-11-29 (nagyobb térkép, B): a nyugati tanyák, a csárda, az erdészlak, a tisztás, a kilátó dombtetője (adat.js UJ_HELYEK)
  ...UJ_HELYEK.map(h => [h.x, h.z, h.r0, h.r1]),
  // 2026-12-14 (MAX M2): a tanyák udvara egyenként (tanyavilag.js epitTanyavilag; a Tanyabokor kör 34 m-es sík belseje a
  // három szélső tanyáig nem ért el): a 32 m-es udvaron 5–6 m volt a szintkülönbség, a léckerítés hevedere és a kazal
  // a lejtőn a földbe vágott, illetve a levegőben állt (probe_lebeges: kerites 7×, kazal)
  ...[[-684, -184], [-614, -216], [-692, -242], [-610, -174], [-926, -250], [-884, 306], [-664, 318]].map(([x, z]) => [x, z, 22, 46]),
];
/** Teraszok (2026-12-15, M7a): [x, z, fél hossz, fél szélesség, ry, perem m] — vízszintes lap a nagy épület alatt
 *  (a forgatás a vilagba() szerinti: a helyi x a hossztengely). A major.js A csarnoka és a silótér. */
const TERASZOK = [
  [-284, 114, 29, 9, 0.06, 8],      // a major A csarnoka (major.js csarnok(-284, 114, 0,06, 56, 16))
  [-303, 166, 10.5, 4.8, 0.06, 6],  // a silótér a két támfallal (major.js, 20 × 8,4 m)
];
function telepules(x, z) {
  let k = 0, tanya = 0;
  for (const [cx, cz, r0, r1] of TELEPULESEK) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r1) { const v = 1 - sm((d - r0) / (r1 - r0)); k = Math.max(k, v); if (!cx && !cz) tanya = v; }
  }
  return [k, tanya];
}
/** A táj a települések simításával, utak nélkül. */
function tajMagassag(x, z) {
  const r = retegek(x, z);
  return tajBol(x, z, teljes(r) - NULLA, simaRet(r) - NULLA);
}
/** a: a teljes táj, s: a sima réteg (mindkettő a nullszinthez tolva) → települések és a Felső-holtág medre. */
function tajBol(x, z, a, s) {
  const [k, tanya] = telepules(x, z);
  if (k > 0) { const cel = s * (1 - tanya); a += (cel - a) * k; }   // a tanyán a cél a vízszintes 0
  return holtagMeder(x, z, a);
}
// ---------------------------------------------------------------- a Felső-holtág (adat.js HOLTAG2): sarló alakú meder
const HB = 16;   // a part rézsűje (m)
let HOLTAG2_Y = 0;
{
  const H = HOLTAG2; let mn = 1e9;
  for (let i = 0; i <= 40; i++) { const a = Math.PI - H.A + 2 * H.A * i / 40;
    for (const dr of [-H.w - HB, 0, H.w + HB]) { const x = H.cx + (H.R + dr) * Math.cos(a), z = H.cz + (H.R + dr) * Math.sin(a), r = retegek(x, z); mn = Math.min(mn, teljes(r) - NULLA); } }
  HOLTAG2_Y = mn - 0.7;
}
export { HOLTAG2_Y };
function holtagMeder(x, z, a) {
  if (Math.abs(x - HOLTAG2.cx) > HOLTAG2.R + HOLTAG2.w + HB + 2 || Math.abs(z - HOLTAG2.cz) > HOLTAG2.R + HOLTAG2.w + HB + 2) return a;
  const d = holtag2Tav(x, z), w = HOLTAG2.w;
  if (d >= w + HB) return a;
  if (d < w) return Math.min(a, HOLTAG2_Y - 0.25 - 1.9 * (1 - (d / w) ** 2));
  const t = sm((d - w) / HB);
  return (HOLTAG2_Y - 0.25) * (1 - t) + a * t;
}

// ---------------------------------------------------------------- folyó: vízszint (a meder a terep.js-ben)
const WL_Z0 = -1600, WL_STEP = 4, WL_N = 801;
const WL = new Float32Array(WL_N);
{
  const raw = new Float32Array(WL_N);
  for (let i = 0; i < WL_N; i++) { const z = WL_Z0 + i * WL_STEP; raw[i] = Math.min(alapMagassag(RIVER.x - 15, z), alapMagassag(RIVER.x + 15, z), alapMagassag(RIVER.x, z)); }
  const mn = new Float32Array(WL_N), R = 12;
  for (let i = 0; i < WL_N; i++) { let m = 1e9; for (let k = -R; k <= R; k++) m = Math.min(m, raw[Math.max(0, Math.min(WL_N - 1, i + k))]); mn[i] = m; }
  for (let i = 0; i < WL_N; i++) { let s = 0; for (let k = -R; k <= R; k++) s += mn[Math.max(0, Math.min(WL_N - 1, i + k))]; WL[i] = s / (2 * R + 1) - 1.1; }
}
/** A folyó vízszintje a z helyen. */
export function vizszint(z) {
  const f = (z - WL_Z0) / WL_STEP, i = Math.max(0, Math.min(WL_N - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - i));
  return WL[i] * (1 - t) + WL[i + 1] * t;
}

// ---------------------------------------------------------------- utak: csomópont-magasság és hossz-szelvény
const LEJTES = { fo: 0.07, regi: 0.08, fold: 0.15, vasut: 0.02 };   // 2026-11-25: dombvidéki értékek (szőlőhegyi földút 15%, szárnyvonal 20 ezrelék)
const PADKA = { fo: 1.2, regi: 1.0, fold: 0.6, vasut: 1.6 };
const HID_FOLOTT = 4.6;   // a híd hídfőinek magassága a víz fölött

/** Csomópont-magasságok: a táj, aztán lejtéskorlát a gráfon (a Fő út csomópontjai nehezen mozdulnak). */
const NODE_H = {};
{
  const fo = new Set();
  for (const S of SZAKASZOK_MIND) if (S.a && S.tipus === 'fo') { fo.add(S.a); fo.add(S.b); }
  const mob = {};
  for (const k of Object.keys(NODES)) { NODE_H[k] = tajMagassag(NODES[k][0], NODES[k][1]); mob[k] = fo.has(k) ? 0.2 : 1; }
  for (const k of ['hid_ny', 'hid_k']) { NODE_H[k] = Math.max(NODE_H[k], vizszint(NODES[k][1]) + HID_FOLOTT); mob[k] = 0; }
  const el = SZAKASZOK_MIND.filter(S => S.a);
  for (let it = 0; it < 300; it++) {
    let rossz = 0;
    for (const S of el) {
      const L = Math.hypot(S.bx - S.ax, S.bz - S.az), g = LEJTES[S.tipus] * L * 0.97;
      const ha = NODE_H[S.a], hb = NODE_H[S.b], ex = Math.abs(ha - hb) - g;
      if (ex <= 0) continue;
      rossz++;
      const [hi, lo] = ha > hb ? [S.a, S.b] : [S.b, S.a], m = mob[hi] + mob[lo];
      if (!m) continue;
      NODE_H[hi] -= ex * mob[hi] / m; NODE_H[lo] += ex * mob[lo] / m;
    }
    if (!rossz) break;
  }
}
/** A vasút és az utak szakaszai egy listában (a vasút csak a domborzatnak „út”). */
const SZELVENY = [
  ...SZAKASZOK_MIND.map(S => ({ ...S })),
  { a: null, b: null, ax: VASUT.x0 - 6, az: VASUT.z, bx: VASUT.x1 + 20, bz: VASUT.z, tipus: 'vasut', w: 4.2 },
];
function csomopontNal(x, z) {
  for (const k of Object.keys(NODES)) if (Math.hypot(NODES[k][0] - x, NODES[k][1] - z) < 4) return k;
  return null;
}
for (const S of SZELVENY) {
  const L = Math.hypot(S.bx - S.ax, S.bz - S.az), N = Math.max(2, Math.ceil(L / 2) + 1);
  const T = new Float32Array(N), p = new Float32Array(N);
  for (let i = 0; i < N; i++) { const u = i / (N - 1); T[i] = tajMagassag(S.ax + (S.bx - S.ax) * u, S.az + (S.bz - S.az) * u); }
  // simítás (két menet, ±13 minta = ±26 m; a vasútnál ±40 minta)
  const R = S.tipus === 'vasut' ? 40 : 13;
  p.set(T);
  for (let m = 0; m < 2; m++) {
    const q = p.slice();
    for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let k = -R; k <= R; k++) { const j = i + k; if (j >= 0 && j < N) { s += q[j]; c++; } } p[i] = s / c; }
  }
  // végpontok: csomópontnál a csomópont magassága; a korrekció lineárisan oszlik el a szakaszon
  const ka = S.a || csomopontNal(S.ax, S.az), kb = S.b || csomopontNal(S.bx, S.bz);
  const pa = ka ? NODE_H[ka] : p[0], pb = kb ? NODE_H[kb] : p[N - 1];
  const da = pa - p[0], db = pb - p[N - 1];
  for (let i = 0; i < N; i++) { const u = i / (N - 1); p[i] += da * (1 - u) + db * u; }
  // a híd pályája egyenes a két hídfő között
  if ((S.a === 'hid_ny' && S.b === 'hid_k') || (S.a === 'hid_k' && S.b === 'hid_ny')) for (let i = 0; i < N; i++) p[i] = pa + (pb - pa) * i / (N - 1);
  // horhos: a földút a lejtőn bevágódik (a lösz falai közé), a két végén kifut
  if (S.tipus === 'fold') {
    for (let i = 0; i < N; i++) {
      const j0 = Math.max(0, i - 6), j1 = Math.min(N - 1, i + 6);
      const lejto = Math.abs(T[j1] - T[j0]) / ((j1 - j0) * L / (N - 1) || 1);
      const veg = sm(Math.min(i, N - 1 - i) * (L / (N - 1)) / 30);
      p[i] -= 2.8 * sm((lejto - 0.025) / 0.05) * veg;
    }
  }
  // lejtéskorlát (előre és vissza, a végek rögzítve)
  const gd = LEJTES[S.tipus] * L / (N - 1);
  // a vasút keleti vége nincs csomóponthoz kötve: a pálya az állomás felől halad, a dombba bevágással fut bele
  if (S.tipus === 'vasut') for (let i = 1; i < N; i++) p[i] = Math.min(p[i - 1] + gd, Math.max(p[i - 1] - gd, p[i]));
  else for (let m = 0; m < 4; m++) {
    for (let i = 1; i < N - 1; i++) p[i] = Math.min(p[i - 1] + gd, Math.max(p[i - 1] - gd, p[i]));
    for (let i = N - 2; i > 0; i--) p[i] = Math.min(p[i + 1] + gd, Math.max(p[i + 1] - gd, p[i]));
  }
  S.L = L; S.N = N; S.p = p;
}
/** A híd pályaszintje (a terep.js HID.y-ja ebből jön). */
export const HID_Y = (NODE_H.hid_ny + NODE_H.hid_k) / 2 + 0.42;

// ---------------------------------------------------------------- raszter (2 m, a terephálóval egy rácson)
// 2026-11-29 (nagyobb térkép, B): a BOUNDS + 140 m (a régi −560…816 × −560…560 helyett) — 1009 × 801 pont, 3 Float32-tömb
// = 9,7 MB (volt 4,6 MB). A számítás nem nő vele: a lassan változó rétegek (simaRetegek: torzítás, L0, L1, Szőlőhegy,
// perem, dőlés, völgy) 8 m-es rácson számolódnak, 2 m-en csak bilineárisan; pontonként csak az L2, az L3 és a töltés.
export const RASZTER = { x0: BOUNDS.x0 - 140, z0: BOUNDS.z0 - 140, x1: 816, z1: 560, step: 2 };
const NX = (RASZTER.x1 - RASZTER.x0) / RASZTER.step + 1, NZ = (RASZTER.z1 - RASZTER.z0) / RASZTER.step + 1;
const H = new Float32Array(NX * NZ);
/** Út-súly a rácspontban (0: nincs út, 1: az út burkolata/padkája) — a talaj színezéséhez és a mérésekhez. */
const W = new Float32Array(NX * NZ);
const AR = new Float32Array(NX * NZ);   // árok-súly (lásd lent)
{
  const st = RASZTER.step, DS = 8, k = DS / st, DX = Math.ceil((NX - 1) / k) + 1, DZ = Math.ceil((NZ - 1) / k) + 1;
  // durva rács: [wx, wz, A = dőlés + L0 + hegy + völgy, ártér, C = L1 + perem, S0 = a sima réteg L2 nélkül]
  const D = new Float32Array(DX * DZ * 6);
  for (let j = 0; j < DZ; j++) for (let i = 0; i < DX; i++) {
    const x = RASZTER.x0 + i * DS, z = RASZTER.z0 + j * DS;
    const wx = x + 55 * n(x / 310 + 11.3, z / 310 - 4.1), wz = z + 55 * n(x / 310 - 7.9, z / 310 + 2.6), r = simaRetegek(x, z, wx, wz), o = (j * DX + i) * 6;
    D[o] = wx; D[o + 1] = wz; D[o + 2] = r.dolt + r.L0 + r.hegy + r.volgy; D[o + 3] = r.arter; D[o + 4] = r.L1 + r.perem;
    D[o + 5] = r.dolt + 0.7 * r.L0 + r.hegy + r.volgy + r.arter * (0.22 * r.L1 + r.perem);
  }
  const v = new Float32Array(6);
  for (let j = 0; j < NZ; j++) {
    const jj = Math.min(DZ - 2, Math.floor(j / k)), fz = j / k - jj;
    for (let i = 0; i < NX; i++) {
      const ii = Math.min(DX - 2, Math.floor(i / k)), fx = i / k - ii, o0 = (jj * DX + ii) * 6, o1 = o0 + 6, o2 = o0 + DX * 6, o3 = o2 + 6;
      const w0 = (1 - fx) * (1 - fz), w1 = fx * (1 - fz), w2 = (1 - fx) * fz, w3 = fx * fz;
      for (let e = 0; e < 6; e++) v[e] = D[o0 + e] * w0 + D[o1 + e] * w1 + D[o2 + e] * w2 + D[o3 + e] * w3;
      const x = RASZTER.x0 + i * st, z = RASZTER.z0 + j * st;
      const L2 = 3.2 * n(v[0] / 58 - 2.2, v[1] / 58 + 6.4), L3 = 0.55 * n(x / 17 + 0.7, z / 17 - 3.3);
      H[j * NX + i] = tajBol(x, z, v[2] + toltesNal(x) + v[3] * (v[4] + L2 + L3) - NULLA, v[5] + v[3] * 0.1 * L2 - NULLA);
    }
  }
  // 2026-12-15 (M7a): teraszok — vízszintes alaplap a nagy alaprajzú épületek alatt. A major A csarnoka (56 × 16 m) a
  // sarkai legmélyebb pontjára ül, a belsejében a terep 1,6 m-rel a padló fölé ért, és elnyelte a vályút és a korlátokat
  // (kép: captures/kepeslap-max-m7a/elotte/p_major127_nappal.png); a silótér támfalai ugyanígy. A szint a lap alatti
  // rácspontok átlaga, a perem 'p' m-en simán fut ki a tájba (az utak rézsűje utána jön, az felülírja).
  for (const [cx, cz, hw, hd, ry, p] of TERASZOK) {
    const c = Math.cos(ry), s = Math.sin(ry), R = Math.hypot(hw, hd) + p;
    const i0 = Math.max(0, Math.floor((cx - R - RASZTER.x0) / st)), i1 = Math.min(NX - 1, Math.ceil((cx + R - RASZTER.x0) / st));
    const j0 = Math.max(0, Math.floor((cz - R - RASZTER.z0) / st)), j1 = Math.min(NZ - 1, Math.ceil((cz + R - RASZTER.z0) / st));
    const hely = (i, j) => { const dx = RASZTER.x0 + i * st - cx, dz = RASZTER.z0 + j * st - cz; return [dx * c - dz * s, dx * s + dz * c]; };
    let sum = 0, db = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [lx, lz] = hely(i, j); if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) { sum += H[j * NX + i]; db++; } }
    if (!db) continue;
    const szint = sum / db;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [lx, lz] = hely(i, j), d = Math.hypot(Math.max(0, Math.abs(lx) - hw), Math.max(0, Math.abs(lz) - hd));
      if (d >= p) continue;
      const w = 1 - sm(d / p), o = j * NX + i; H[o] += (szint - H[o]) * w;
    }
  }
  const T = H.slice(), HR = new Float32Array(NX * NZ);
  for (const S of SZELVENY) {
    const hw = S.w / 2 + PADKA[S.tipus], horhos = S.tipus === 'fold', M = hw + 42;
    const i0 = Math.max(0, Math.floor((Math.min(S.ax, S.bx) - M - RASZTER.x0) / st)), i1 = Math.min(NX - 1, Math.ceil((Math.max(S.ax, S.bx) + M - RASZTER.x0) / st));
    const j0 = Math.max(0, Math.floor((Math.min(S.az, S.bz) - M - RASZTER.z0) / st)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(S.az, S.bz) + M - RASZTER.z0) / st));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = RASZTER.x0 + i * st, z = RASZTER.z0 + j * st, sd = segDist(x, z, S.ax, S.az, S.bx, S.bz);
      if (sd.d > M) continue;
      const f = sd.t * (S.N - 1), k = Math.min(S.N - 2, Math.floor(f)), pp = S.p[k] + (S.p[k + 1] - S.p[k]) * (f - k);
      const o = j * NX + i, diff = T[o] - pp;
      // rézsű: bevágásnál 1:1,4 (horhosban 1:0,7, meredek löszfal), töltésnél 1:2
      const Wb = 1.2 + Math.abs(diff) * (diff > 0 ? (horhos ? 0.7 : 1.4) : 2.0);
      const s = sm((sd.d - hw) / Wb), w = 1 - s;
      if (w > W[o]) { W[o] = w; HR[o] = pp + diff * s; }
    }
  }
  for (let o = 0; o < H.length; o++) if (W[o] > 0) H[o] = HR[o];
  // 2026-11-28 (táj: árkok és mezsgyék): út menti árok a Fő és a régi út mentén, a településeken kívül — a padkán túl
  // ~4,5 m széles, 0,45 m mély, lapos fenekű vápa (az alföldi országút képe: út, padka, árok, aztán a tábla). A burkolatot,
  // a padkát és a rézsűt (W) nem bántja; csomópontnál (a szakasz két végén) és a hídon kifut.
  for (const S of SZELVENY) {
    if ((S.tipus !== 'fo' && S.tipus !== 'regi') || [S.a, S.b].includes('hid_ny') && [S.a, S.b].includes('hid_k')) continue;
    const c = S.w / 2 + PADKA[S.tipus] + 2.4, M = c + 3;
    const i0 = Math.max(0, Math.floor((Math.min(S.ax, S.bx) - M - RASZTER.x0) / st)), i1 = Math.min(NX - 1, Math.ceil((Math.max(S.ax, S.bx) + M - RASZTER.x0) / st));
    const j0 = Math.max(0, Math.floor((Math.min(S.az, S.bz) - M - RASZTER.z0) / st)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(S.az, S.bz) + M - RASZTER.z0) / st));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = RASZTER.x0 + i * st, z = RASZTER.z0 + j * st, sd = segDist(x, z, S.ax, S.az, S.bx, S.bz);
      const d = Math.abs(sd.d - c); if (d > 2.6) continue;
      const veg = sm(Math.min(sd.t, 1 - sd.t) * S.L / 14);   // a szakasz végén (csomópont, híd) kifut
      const a = (1 - sm((d - 0.7) / 1.9)) * veg * (1 - sm((telepules(x, z)[0] - 0.3) / 0.4));
      const o = j * NX + i;
      if (a > AR[o]) AR[o] = a;
    }
  }
  for (let o = 0; o < H.length; o++) if (AR[o] > 0) { AR[o] *= 1 - W[o]; H[o] -= 0.45 * AR[o]; }
}
/** Árok-súly (0..1) a ponton: 1 az út menti árok fenekén (a terep.js színezi: nedvesebb, dúsabb gyep). */
export function arokSuly(x, z) {
  const fx = (x - RASZTER.x0) / RASZTER.step, fz = (z - RASZTER.z0) / RASZTER.step;
  if (fx < 0 || fz < 0 || fx >= NX - 1 || fz >= NZ - 1) return 0;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * NX + i;
  return (AR[o] * (1 - u) + AR[o + 1] * u) * (1 - v) + (AR[o + NX] * (1 - u) + AR[o + NX + 1] * u) * v;
}

/** A domborzat magassága (a meder és a híd nélkül — azokat a terep.js teszi rá). */
export function domborzat(x, z) {
  const fx = (x - RASZTER.x0) / RASZTER.step, fz = (z - RASZTER.z0) / RASZTER.step;
  if (fx < 0 || fz < 0 || fx >= NX - 1 || fz >= NZ - 1) return alapMagassag(x, z);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * NX + i;
  return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + NX] * (1 - u) + H[o + NX + 1] * u) * v;
}
/** Út-súly (0..1) a ponton. */
export function utSuly(x, z) {
  const i = Math.round((x - RASZTER.x0) / RASZTER.step), j = Math.round((z - RASZTER.z0) / RASZTER.step);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
  return W[j * NX + i];
}
/** Mérés: a raszter (magasságtérkép-képhez) és a szelvények legnagyobb lejtése. */
export function domborzatMeres() {
  let mn = 1e9, mx = -1e9;
  for (let o = 0; o < H.length; o++) { if (H[o] < mn) mn = H[o]; if (H[o] > mx) mx = H[o]; }
  const lejtes = SZELVENY.map(S => {
    let g = 0; for (let i = 1; i < S.N; i++) g = Math.max(g, Math.abs(S.p[i] - S.p[i - 1]) / (S.L / (S.N - 1)));
    return { ut: (S.a || '') + '–' + (S.b || ''), tipus: S.tipus, max: +g.toFixed(4), keret: LEJTES[S.tipus] };
  });
  // bevágás / töltés: a szelvény és a táj legnagyobb eltérése (a horhosnál a 2,8 m-es szándékos bevágás is benne)
  const melyseg = SZELVENY.map(S => {
    let be = 0, ki = 0; for (let i = 0; i < S.N; i++) { const u = i / (S.N - 1), d = tajMagassag(S.ax + (S.bx - S.ax) * u, S.az + (S.bz - S.az) * u) - S.p[i]; be = Math.max(be, d); ki = Math.max(ki, -d); }
    return { ut: (S.a || '') + '–' + (S.b || ''), tipus: S.tipus, bevagas: +be.toFixed(1), toltes: +ki.toFixed(1) };
  });
  // 2026-11-25: a „sík” panasz a 54 m-es tartomány mellett jött — a szem a lejtést és a horizontot látja, nem a tartományt.
  // atlagLejtes: a tanya körüli 100–400 m-es gyűrűkön mért átlagos lejtés; horizont: a tanyaudvarról (1,7 m) nézett
  // legnagyobb emelkedési szög 64 irányban (fok) — a sziluett „hullámzása” a szórás.
  let sl = 0, c = 0;
  for (const R of [100, 150, 250, 400]) for (let a = 0; a < 64; a++) { const x = R * Math.cos(a / 64 * 6.2832), z = R * Math.sin(a / 64 * 6.2832); sl += Math.abs(domborzat(x + 5, z) - domborzat(x - 5, z)) / 10; c++; }
  const horizont = [];
  for (let a = 0; a < 64; a++) { const dx = Math.cos(a / 64 * 6.2832), dz = Math.sin(a / 64 * 6.2832); let mxa = -90;
    for (let d = 60; d <= 2200; d += 20) mxa = Math.max(mxa, Math.atan2(domborzat(dx * d, dz * d) - 1.7, d) * 180 / Math.PI); horizont.push(mxa); }
  const hAtl = horizont.reduce((s, v) => s + v, 0) / 64, hSzoras = Math.sqrt(horizont.reduce((s, v) => s + (v - hAtl) ** 2, 0) / 64);
  return { min: mn, max: mx, tartomany: mx - mn, NX, NZ, H, lejtes, melyseg, csomopont: { ...NODE_H }, hidY: HID_Y,
    atlagLejtes: sl / c, horizont: { atlag: hAtl, szoras: hSzoras, max: Math.max(...horizont) } };
}
