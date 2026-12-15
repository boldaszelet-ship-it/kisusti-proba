// Kisüsti — domborzat és talaj. A magasság a data/regions.js height()-jéből jön; ehhez jön a folyómeder
// kivájása és a híd pályája. A terep darabolt (128 m-es cellák, 2 m-es rács), csúcsszínezett, a szántó
// barázdáit és a részletzajt a shader rajzolja (olcsó, és közelről sem mosott).
import * as THREE from 'three';
import { NEDV_U } from '../grafika/anyagok.js';
import { KepToltes } from '../grafika/kep.js';
const UJKEP = !new URLSearchParams(location.search).has('regikep');   // ?regikep: a régi <img>-út (A/B-méréshez)
import { RIVER, BOUNDS } from '../../data/regions.js';
import { STREAM } from './stream.js';
import { F, SZAKASZOK_MIND as SZAKASZOK, TEREK, BEEPITETT, VASUT, parcella, segDist, fbm, noise2, hash2, PARC_ANG } from './adat.js';
import { domborzat as height, vizszint, HID_Y, arokSuly, HOLTAG2_Y } from './domborzat.js';
import { HOLTAG2, holtag2Tav } from './adat.js';
import { udvarTextura } from './udvar.js';
export { vizszint };

// ---------------------------------------------------------------- folyó: meder (a vízszint a domborzat.js-ben)
const HW = RIVER.width / 2, BANK = 7;
function meder(x, z, h) {
  const dx = Math.abs(x - RIVER.x);
  if (dx > HW + BANK) return h;
  if (dx > HW + 1 && Math.abs(z - 16.5) < 7.5) return h;   // a hídfők töltése (a Fő út nem süllyed a mederbe)
  const w = vizszint(z);
  if (dx < HW) return Math.min(h, w - 0.25 - 1.7 * (1 - (dx / HW) ** 2));
  const t = (dx - HW) / BANK, s = t * t * (3 - 2 * t);
  return Math.min(h, (w - 0.25) * (1 - s) + h * s);
}
/** A híd pályája (a Fő út a folyón). */
export const HID = { x0: 371, x1: 399, z0: 12.6, z1: 20.4, y: HID_Y };

/** További járható felületek (peron, rakodórámpa): [x0, x1, z0, z1, y]. A régióépítő tölti fel. */
export const PLATFORMOK = [];
/** Rámpák / lépcsők: [x0, x1, z0, z1, y0, y1] — a magasság z mentén y0-tól y1-ig nő. */
export const RAMPAK = [];
/** Talajmagasság (járható felület): domborzat + meder + híd + peronok. */
export function talaj(x, z) {
  if (x > HID.x0 && x < HID.x1 && z > HID.z0 && z < HID.z1) return HID.y;
  for (const p of PLATFORMOK) if (x > p[0] && x < p[1] && z > p[2] && z < p[3]) return p[4];
  for (const p of RAMPAK) if (x > p[0] && x < p[1] && z > p[2] && z < p[3]) return p[4] + (p[5] - p[4]) * (z - p[2]) / (p[3] - p[2]);
  return meder(x, z, height(x, z));
}
/** A talaj legmélyebb pontja egy r sugarú körön és a középen (2026-12-15, M7a): lejtőn a tárgy ide ül, a felső
 *  oldala a földbe fut, az alsó nem lóg a levegőben (oszlop, lámpa, tartólábas tárgy). */
export function talajMin(x, z, r) {
  let m = talaj(x, z);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; m = Math.min(m, talaj(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
  return m;
}
/** Csak a domborzat + meder (a híd nélkül) — a terephálóhoz. */
export function terepY(x, z) { return meder(x, z, height(x, z)); }
/** Vízben van-e a pont (a gyalogos és a jármű nem mehet be). */
export function vizben(x, z) {
  if (x > HID.x0 && x < HID.x1 && z > HID.z0 && z < HID.z1) return false;
  if (Math.abs(x - RIVER.x) < HW + 1.2 && terepY(x, z) < vizszint(z) + 0.15) return true;
  return holtag2Ben(x, z, 1.2) && terepY(x, z) < HOLTAG2_Y + 0.15;
}
/** A Felső-holtág vízfelületén belül van-e (pad m ráhagyással). */
export function holtag2Ben(x, z, pad = 0) {
  const H = HOLTAG2, M = H.R + H.w + pad;
  return Math.abs(x - H.cx) < M && Math.abs(z - H.cz) < M && holtag2Tav(x, z) < H.w + pad;
}
export { HOLTAG2_Y };

/** Kifejezett erdők és ligetek (a parcellás „erdő” táblák mellett). [x, z, w, d, sűrűség m] */
export const ERDOK = [
  [-90, -335, 170, 70, 7],     // a Szőlőhegy déli lába: az erdész erdeje
  [-30, -260, 50, 90, 7],
  [-380, -150, 70, 260, 8],    // nyugati erdősáv
  [-395, 330, 60, 220, 8],
  [80, 400, 260, 70, 8],       // déli erdő
  [660, -300, 120, 200, 8],    // keleti dombok
  [460, -380, 200, 60, 8],
  [120, -400, 200, 40, 8],
  // 2026-11-29 (nagyobb térkép, B): az északi erdő a gerincen és ÉNy-on (erdészlak, tisztás; a kilátó dombteteje szabad)
  [-640, -650, 560, 400, 7.5],
  [-250, -700, 260, 220, 8],
  [-960, -560, 140, 300, 8],
  [40, -800, 300, 120, 8],
  [-980, 120, 110, 260, 9],    // a nyugati szél ligete
];

/** Erdőben van-e a pont (a kifejezett erdők téglalapjai; a parcellás erdőt a felulet() adja). */
export function erdoben(x, z) {
  for (const [cx, cz, w, d] of ERDOK) if (Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2) return true;
  return false;
}
/** 2026-12-13 (MAX, M2): az állandó napraforgótábla a Tanyabokorba vezető dűlőút keleti oldalán (a csárda és a
 *  Tanyabokor között; a domborzat itt 3,9 m-t esik 60 × 90 m-en). irany: a sorok iránya (az út irányával párhuzamos),
 *  w: keresztben, d: a sor mentén. A tányérok nyugat felé, az út felé néznek (a játékos szeme felől olvasható). */
export const NAPRAFORGO = { x: -588, z: -109, irany: 0.2268, w: 60, d: 90 };
const tablaban = (N, x, z, pad) => {
  const dx = x - N.x, dz = z - N.z, sa = Math.sin(N.irany), ca = Math.cos(N.irany);
  const v = dx * sa + dz * ca, u = dx * ca - dz * sa;
  return Math.abs(u) < N.w / 2 + pad && Math.abs(v) < N.d / 2 + pad;
};
export function napraforgoban(x, z, pad = 0) { return tablaban(NAPRAFORGO, x, z, pad); }
/** A Tanyabokor kukoricása a dűlőút keleti oldalán, a déli tanya mögött: a gyalogos üldözés búvóhelye (TERV-v9 4.).
 *  A tömböt a novenyzet.js kukoricaTombok() építi, a parcellás táblákkal egy hálóban. */
export const KUKORICAS = { x: -630, z: -266, irany: 0, w: 38, d: 48 };
export function kukoricasban(x, z, pad = 0) { return tablaban(KUKORICAS, x, z, pad); }
// ---------------------------------------------------------------- felületi raszter (utak, terek)
const R0X = BOUNDS.x0 - 40, R0Z = BOUNDS.z0 - 40, RW = (BOUNDS.x1 - BOUNDS.x0) + 80, RD = (BOUNDS.z1 - BOUNDS.z0) + 80;
const RAS = new Uint8Array(RW * RD);
const rset = (x, z, k, prio = true) => {
  const i = Math.floor(x - R0X), j = Math.floor(z - R0Z);
  if (i < 0 || j < 0 || i >= RW || j >= RD) return;
  const o = j * RW + i; if (prio || !RAS[o]) RAS[o] = k;
};
// terek (elforgatott téglalapok)
for (const t of TEREK) {
  const c = Math.cos(t.ry), s = Math.sin(t.ry), R = Math.hypot(t.w, t.d) / 2;
  for (let x = Math.floor(t.x - R); x <= t.x + R; x++) for (let z = Math.floor(t.z - R); z <= t.z + R; z++) {
    const dx = x + 0.5 - t.x, dz = z + 0.5 - t.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < t.w / 2 && Math.abs(lz) < t.d / 2) rset(x + 0.5, z + 0.5, t.kod);
  }
}
// utak: padka, aztán a burkolat (a burkolat felülírja)
for (const pass of [0, 1]) for (const S of SZAKASZOK) {
  const hw = S.w / 2 + (pass ? 0 : 1.3);
  const x0 = Math.floor(Math.min(S.ax, S.bx) - hw), x1 = Math.ceil(Math.max(S.ax, S.bx) + hw);
  const z0 = Math.floor(Math.min(S.az, S.bz) - hw), z1 = Math.ceil(Math.max(S.az, S.bz) + hw);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const d = segDist(x + 0.5, z + 0.5, S.ax, S.az, S.bx, S.bz).d;
    if (d < hw) rset(x + 0.5, z + 0.5, pass ? { fo: F.ASZFALT, regi: F.REGI, fold: F.FOLDUT }[S.tipus] : (S.tipus === 'fold' ? F.FOLDUT : F.PADKA), pass === 1);
  }
}
// 2026-11-28: az út menti árok gyepes (a parcella — szántó, tarló — csak az árkon túl kezdődik); a padkát, a teret nem írja felül
for (const S of SZAKASZOK) {
  if (S.tipus !== 'fo' && S.tipus !== 'regi') continue;
  const M = S.w / 2 + 7;
  const x0 = Math.floor(Math.min(S.ax, S.bx) - M), x1 = Math.ceil(Math.max(S.ax, S.bx) + M);
  const z0 = Math.floor(Math.min(S.az, S.bz) - M), z1 = Math.ceil(Math.max(S.az, S.bz) + M);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (arokSuly(x + 0.5, z + 0.5) > 0.12) rset(x + 0.5, z + 0.5, F.RET, false);
}
// sínek
for (let x = VASUT.x0 - 4; x < VASUT.x1; x++) for (let z = VASUT.z - 3; z <= VASUT.z + 3; z++) rset(x + 0.5, z + 0.5, F.SINEK);

/** Felületkód a ponton: út/tér a raszterből, különben beépített terület, parcella, rét. */
export function felulet(x, z) {
  const i = Math.floor(x - R0X), j = Math.floor(z - R0Z);
  if (i >= 0 && j >= 0 && i < RW && j < RD) { const k = RAS[j * RW + i]; if (k) return k; }
  if (Math.abs(x - RIVER.x) < HW + 2 || holtag2Ben(x, z, 2)) return F.MEDER;
  // 2026-12-14 (MAX M2): a Felső-holtág partja gyepes ártér (a szántó eddig a vízig ért, repedezett földdel)
  if (holtag2Ben(x, z, 18)) return F.RET;
  // v5: a tanya kerítésén kívül kaszálatlan, magas rét (az OML-féle éles határ a kaszált udvar és a rét között)
  if (x * x + (z - 2) * (z - 2) < 36 * 36 && Math.abs(z - 16.5) > 5.5) return F.RET;
  for (const b of BEEPITETT) if ((x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r) return F.FU;
  if (napraforgoban(x, z, 1)) return F.SZANTO;   // a napraforgó sorai közt kapált föld (novenyzet.js napraforgoTabla)
  if (kukoricasban(x, z, 1)) return F.KUKORICA;
  const p = parcella(x, z);
  if (p.edge) return F.RET;
  return lejtoTipus(p);
}
// 2026-11-25 (dombvidék): meredek táblán nem szántanak — ott legelő, cserjés rét vagy erdő van. A döntés táblánként egy
// (a tábla közepén, ±20 m-en mért lejtés), így a tábla egésze vált, nem foltokban.
const SZANTOFELE = new Set([F.SZANTO, F.TARLO, F.KUKORICA, F.LUCERNA]);
const LEJTO_TABLA = new Map(), PCs = Math.cos(PARC_ANG), PSn = Math.sin(PARC_ANG);
function lejtoTipus(p) {
  if (!SZANTOFELE.has(p.tipus)) return p.tipus;
  const kulcs = p.i * 4096 + p.j; let t = LEJTO_TABLA.get(kulcs);
  if (t === undefined) {
    const uc = (p.i + 0.5) * 46, vc = (p.j + 0.5 - hash2(p.i, 7)) * 150, cx = uc * PCs - vc * PSn, cz = uc * PSn + vc * PCs;
    const sl = Math.hypot(height(cx + 20, cz) - height(cx - 20, cz), height(cx, cz + 20) - height(cx, cz - 20)) / 40;
    t = sl < 0.13 ? p.tipus : sl < 0.2 ? (p.tipus === F.SZANTO || p.tipus === F.KUKORICA ? F.LUCERNA : F.RET) : hash2(p.i, p.j + 31) < 0.55 ? F.ERDO : F.RET;
    LEJTO_TABLA.set(kulcs, t);
  }
  return t;
}
/** Beépített (régió-) területen van-e: ide nem kerül szántó, erdő. */
export function beepitett(x, z, pad = 0) { for (const b of BEEPITETT) if ((x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + pad) ** 2) return true; return false; }
/** Úthoz (a burkolat szélétől) mért távolság. */
// 2026-11-29 (nagyobb térkép, B): 32 m-es cellákba gyűjtött szakaszlista (a növényzet szórása ~10⁵-szer hívja, a szakaszok
// száma 24 → 39 lett). Pontos UT_M m-ig; azon túl ≥ UT_M (minden hívó 10 m alatti küszöbbel kérdez).
const UT_C = 32, UT_M = 24, UT_X0 = BOUNDS.x0 - 200, UT_Z0 = BOUNDS.z0 - 200, UT_NX = Math.ceil((BOUNDS.x1 - BOUNDS.x0 + 400) / UT_C), UT_NZ = Math.ceil((BOUNDS.z1 - BOUNDS.z0 + 400) / UT_C);
const UT_RACS = (() => {
  const R = Array.from({ length: UT_NX * UT_NZ }, () => []);
  for (const S of SZAKASZOK) {
    const M = UT_M + S.w / 2 + UT_C * 0.71;
    const i0 = Math.max(0, Math.floor((Math.min(S.ax, S.bx) - M - UT_X0) / UT_C)), i1 = Math.min(UT_NX - 1, Math.floor((Math.max(S.ax, S.bx) + M - UT_X0) / UT_C));
    const j0 = Math.max(0, Math.floor((Math.min(S.az, S.bz) - M - UT_Z0) / UT_C)), j1 = Math.min(UT_NZ - 1, Math.floor((Math.max(S.az, S.bz) + M - UT_Z0) / UT_C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (segDist(UT_X0 + (i + 0.5) * UT_C, UT_Z0 + (j + 0.5) * UT_C, S.ax, S.az, S.bx, S.bz).d < M) R[j * UT_NX + i].push(S);
  }
  return R;
})();
export function utTav(x, z) {
  const i = Math.floor((x - UT_X0) / UT_C), j = Math.floor((z - UT_Z0) / UT_C);
  const L = i >= 0 && j >= 0 && i < UT_NX && j < UT_NZ ? UT_RACS[j * UT_NX + i] : SZAKASZOK;
  let m = L.length ? 1e9 : UT_M * 2;
  for (const S of L) { const d = segDist(x, z, S.ax, S.az, S.bx, S.bz).d - S.w / 2; if (d < m) m = d; }
  return m;
}

// ---------------------------------------------------------------- színek
const C = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
const SZIN = {
  // 2026-12-14 (MAX M2, bíráló: „neon-citromzöld gyep”): a gyepek olajzöldebbek, kevésbé telítettek (száraz alföldi gyep)
  [F.FU]: [C(102, 116, 66), C(122, 130, 78)], [F.RET]: [C(126, 128, 78), C(146, 142, 92)], [F.KASZALT]: [C(96, 110, 60), C(110, 120, 68)],
  [F.SZANTO]: [C(136, 106, 76), C(154, 120, 86)], [F.TARLO]: [C(184, 160, 100), C(204, 180, 118)],
  [F.KUKORICA]: [C(94, 88, 54), C(108, 98, 60)], [F.LUCERNA]: [C(88, 112, 60), C(100, 122, 68)],
  [F.UDVAR]: [C(146, 128, 94), C(160, 142, 104)], [F.BURKOLAT]: [C(140, 132, 120), C(150, 142, 128)],
  [F.BETON]: [C(126, 124, 116), C(146, 142, 132)], [F.MEDER]: [C(100, 92, 70), C(118, 106, 80)],
  [F.ERDO]: [C(64, 78, 42), C(80, 92, 50)], [F.KERT]: [C(96, 74, 52), C(110, 86, 60)],
  [F.SZOLO]: [C(110, 116, 62), C(126, 126, 70)], [F.PADKA]: [C(132, 124, 104), C(118, 124, 80)],
  [F.ASZFALT]: [C(90, 90, 88), C(96, 96, 92)], [F.REGI]: [C(104, 102, 96), C(110, 108, 100)],
  [F.FOLDUT]: [C(138, 118, 86), C(150, 128, 92)], [F.SINEK]: [C(110, 102, 92), C(120, 112, 100)],
  [F.KAVICS]: [C(150, 142, 126), C(164, 156, 140)],   // 2026-12-11: temető, kavics
};
const BARAZDA = { [F.SZANTO]: 1, [F.TARLO]: 0.45, [F.LUCERNA]: 0.3, [F.KUKORICA]: 0.6 };
const tmp = new THREE.Color();
// a talaj finom változatossága (KRITIKA-v3 10. „egytextúrás talaj”): taposott kopás az utak, terek szélén (foltosan,
// nem egyenletes sávban), dúsabb, sötétebb gyepfoltok. Csak a csúcsszínt írja (2 m-es rács): futásidőben ingyenes.
const KOPO = new Set([F.ASZFALT, F.REGI, F.FOLDUT, F.PADKA, F.BURKOLAT, F.UDVAR, F.BETON, F.KAVICS]);
const KOP_MINTA = [];
for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; KOP_MINTA.push([Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0.085], [Math.cos(a + 0.4) * 4.5, Math.sin(a + 0.4) * 4.5, 0.04]); }
function kopas(x, z) {
  let n = 0;
  for (const [dx, dz, w] of KOP_MINTA) {
    const i = Math.floor(x + dx - R0X), j = Math.floor(z + dz - R0Z);
    if (i >= 0 && j >= 0 && i < RW && j < RD && KOPO.has(RAS[j * RW + i])) n += w;
  }
  return Math.min(1, n);
}
const HUMUSZ = C(78, 62, 44), MOHA = C(66, 84, 38), AVAR = C(112, 82, 46);
const TAVERDO = C(62, 80, 46), ARKOS = C(58, 92, 40), LOSZ = C(178, 152, 108), TAPOSOTT = C(128, 112, 80), DUS = C(66, 100, 42), GAZ_FOLD = C(122, 108, 80), GAZ_FU = C(118, 124, 66);
// PBR-réteg (v4): melyik fotótextúra a ponton — [fű, földút]; a maradék a föld (szántó, udvar, meder)
const FU_K = new Set([F.FU, F.RET, F.LUCERNA, F.ERDO, F.SZOLO, F.KASZALT]);
export const ANYAG = [0, 0];
function szin(x, z, out, sl = 0) {
  let k = felulet(x, z);
  ANYAG[0] = FU_K.has(k) ? 1 : k === F.GAZOS ? 0.55 : k === F.KUKORICA || k === F.TARLO ? 0.25 : 0;
  ANYAG[1] = k === F.FOLDUT || k === F.PADKA ? 1 : 0;
  if (k === F.ASZFALT || k === F.REGI) k = F.PADKA;          // az út alatti terep a padka színét kapja
  const pal = SZIN[k] || SZIN[F.FU];
  const n = fbm(x * 0.06, z * 0.06), n2 = noise2(x * 0.4, z * 0.4);
  out.copy(pal[0]).lerp(pal[1], Math.min(1, n * 1.2));
  if (k === F.FU || k === F.RET) {
    // száraz foltok és sötétebb, nedves mélyedések
    const dry = Math.max(0, fbm(x * 0.013 + 9, z * 0.013) - 0.55) * 1.8;
    out.lerp(tmp.setRGB(0.55, 0.5, 0.26), dry * 0.5);
    out.multiplyScalar(0.92 + n2 * 0.14);
    // dús, sötétebb foltok (mélyedés, lóhere), és taposott kopás az utak, terek peremén
    const dus = Math.max(0, fbm(x * 0.021 - 31, z * 0.021 + 17) - 0.56) * 2.6;
    out.lerp(DUS, Math.min(0.42, dus * 0.6));
    const kop = kopas(x, z);
    if (kop > 0) out.lerp(TAPOSOTT, Math.min(0.62, kop * Math.max(0, 0.45 + 1.1 * (fbm(x * 0.17 + 5, z * 0.17 - 3) - 0.5)) * 0.85));
    // az árok feneke nedvesebb: sötétebb, dúsabb zöld (a fu.js ide magasabb, sűrűbb szálat tesz)
    const ar = arokSuly(x, z);
    if (ar > 0) out.lerp(ARKOS, Math.min(0.7, ar * 0.75));
  } else if (k === F.GAZOS) {
    // elhanyagolt udvar: taposott föld és száraz, gazos gyep szigetekben (nem egyenletes zöld pázsit)
    const f = fbm(x * 0.09 + 11, z * 0.09 - 4), t = Math.min(1, Math.max(0, (f - 0.46) / 0.2));
    out.copy(GAZ_FOLD).lerp(GAZ_FU, t * t * (3 - 2 * t)).multiplyScalar(0.92 + n2 * 0.14);
    const kop = kopas(x, z); if (kop > 0) out.lerp(TAPOSOTT, Math.min(0.5, kop * 0.6));   // a beton peremén letaposva
  } else if (k === F.SZANTO || k === F.TARLO || k === F.KUKORICA) {
    out.multiplyScalar(0.94 + n2 * 0.1);   // nedvesebb és szárazabb rögök
  }
  // árnyalat a magasság szerint (a domb teteje szárazabb)
  const h = height(x, z);
  if (h > 16) out.lerp(tmp.setRGB(0.42, 0.42, 0.2), Math.min(0.25, (h - 16) / 80));
  // 2026-11-25: meredek rézsű és horhosfal: csupasz, sárgás lösz (a fű nem tapad meg rajta; a fu.js sem tesz oda szálat)
  if (k !== F.MEDER && sl > 0.45) {
    const t = Math.min(1, (sl - 0.45) / 0.4), f = t * t * (3 - 2 * t);
    // 2026-12-13 (MAX, M2 — „csupasz repedt földfal” az erdei horhosban): erdőben a fal nem sárga lösz, hanem sötét
    // humusz, mohafoltokkal és avarral (az árnyékos, nedves partoldal); a fal aljnövényzetét a novenyzet.js horhos() adja
    if (k === F.ERDO || erdoben(x, z)) {
      const mo = fbm(x * 0.21 + 7, z * 0.21 - 2), av = fbm(x * 0.07 - 13, z * 0.07 + 5);
      tmp.copy(HUMUSZ).lerp(MOHA, Math.min(1, Math.max(0, (mo - 0.42) / 0.18))).lerp(AVAR, Math.max(0, av - 0.55) * 1.6).multiplyScalar(0.88 + n2 * 0.22);
      out.lerp(tmp, f);
      ANYAG[0] = Math.max(ANYAG[0] * (1 - f), f * 0.35); ANYAG[1] = Math.max(ANYAG[1], f * 0.3);
    } else {
      out.lerp(tmp.copy(LOSZ).multiplyScalar(0.9 + n2 * 0.2), f);
      ANYAG[0] *= 1 - f; ANYAG[1] = Math.max(ANYAG[1], f * 0.6);
    }
  }
  // 2026-11-28 (táj: horizont): a játéktéren túl a dombok erdősek (nagy, szabálytalan erdőfoltok a táblák közt) — a
  // peremhegység így távolról erdős dombhát, nem csupasz, bézs dűne
  const kv = Math.max(BOUNDS.x0 - x, x - BOUNDS.x1, BOUNDS.z0 - z, z - BOUNDS.z1);
  if (kv > 0) {
    const e = fbm(x * 0.0045 + 3.1, z * 0.0045 - 8.4), fe = Math.min(1, Math.max(0, (e - 0.42) / 0.16));
    out.lerp(TAVERDO, Math.min(1, kv / 260) * (0.3 + 0.62 * fe * fe * (3 - 2 * fe)));
  }
  // a beépített területek széle felé fokozatosan
  return BARAZDA[k] || 0;
}

// ---------------------------------------------------------------- anyag (barázda + részletzaj a shaderben)
// Részlet-textúra (adat, nem szín): R = gyep (nyújtott zaj: szálazott, fésült hatás), G = föld (rögök és apró
// kavics), B = nagy foltok (a csempézés elrejtésére). Mind periodikus, a csempe széle nem látszik.
function detailTex() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const cx = cv.getContext('2d'), d = cx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // S = 512: minden osztó a 512 osztója, így a periódus egész (a csempe széle varrat nélküli)
    const gy = 0.45 * pnoise(x / 2, y / 8, 256, 64) + 0.3 * pnoise(x / 8, y / 8, 64) + 0.25 * pnoise(x / 2, y / 2, 256);
    const rog = pnoise(x / 16, y / 16, 32), kavics = pnoise(x / 2, y / 2, 256);
    const fo = 0.5 * Math.min(1, Math.max(0, (rog - 0.35) * 2.2)) + 0.35 * pnoise(x / 4, y / 4, 128) + 0.15 * (kavics > 0.78 ? 1 : 0);
    const mak = 0.6 * pnoise(x / 64, y / 64, 8) + 0.4 * pnoise(x / 32, y / 32, 16);
    const o = (y * S + x) * 4; d.data[o] = gy * 255; d.data[o + 1] = fo * 255; d.data[o + 2] = mak * 255; d.data[o + 3] = 255;
  }
  cx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}
function pnoise(x, y, P, Py = P) {   // periodikus értékzaj (P, Py: periódus cellában, egész)
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash2(((a % P) + P) % P | 0, ((b % Py) + Py) % Py | 0);
  const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// PBR-talaj (TERV-v4 2. pont): CC0 fotótextúrák (ASSETS.md), albedó + normál, 1K WebP
const TEX_UT = 'textures/talaj/';
function talajTex(nev, szin) {
  const t = (UJKEP ? new KepToltes() : new THREE.TextureLoader()).load(new URL('../../' + TEX_UT + nev + '.webp', import.meta.url).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = szin ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}
function talajPbr(nev, szin) {
  const t = (UJKEP ? new KepToltes() : new THREE.TextureLoader()).load(new URL('../../textures/pbr/' + nev + '.webp', import.meta.url).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = szin ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}
export function terepAnyag() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: detailTex() });
  const U = {
    tFu: { value: talajTex('fu_albedo', true) }, tFold: { value: talajTex('fold_albedo', true) }, tUt: { value: talajTex('ut_albedo', true) },
    nFu: { value: talajTex('fu_normal') }, nFold: { value: talajTex('fold_normal') }, nUt: { value: talajTex('ut_normal') },
    uRel: { value: 1 },   // a normáltérkép ereje
    uPbr: { value: 0 },
    // v5: a tanya udvarának maszkja (udvar.js): föld, kavics, taposott — pixelenként keverve
    tUdv: { value: null }, uUdv: { value: new THREE.Vector4() }, tUdvFold: { value: talajTex('fold_albedo', true) }, tUdvKav: { value: talajPbr('Gravel023_c', true) },
    nUdvFold: { value: talajTex('fold_normal', false) },   // a fotótextúra-ág: a Grafika „kozepes” szinttől kapcsolja be (alacsony szinten és a szoftveres
                          // renderelőn — a próbák swiftshaderén — a 12 mintavétel percekre lassította a képkockát)
  };
  m.userData.uRel = U.uRel; m.userData.uPbr = U.uPbr;
  { const u = udvarTextura(); U.tUdv.value = u.tex; U.uUdv.value.copy(u.hely); }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    // G (2026-12-10): eső után a talaj és a fű sötétebb, telítettebb (nedves föld; a Lambert-anyagot a közös nedvesség-
    // shader nem éri el); a NEDV_U megosztott (grafika/idojaras.js hajtja)
    sh.uniforms.hkNedv = NEDV_U.hkNedv;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 hkNedv;')
      .replace('#include <emissivemap_fragment>', '{ float hkW = hkNedv.x; vec3 c0 = diffuseColor.rgb; float l0 = dot(c0, vec3(0.299, 0.587, 0.114)); diffuseColor.rgb = mix(c0, mix(vec3(l0), c0, 1.25) * 0.6, hkW); }\n#include <emissivemap_fragment>');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float barazda;\nattribute vec2 anyag;\nvarying float vBar;\nvarying vec2 vW;\nvarying vec2 vAny;\nvarying float vNy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBar = barazda;\nvAny = anyag;\nvNy = normal.y;\nvW = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vBar;\nvarying vec2 vW;\nvarying vec2 vAny;\nvarying float vNy;
uniform sampler2D tFu, tFold, tUt, nFu, nFold, nUt, tUdv, tUdvFold, tUdvKav, nUdvFold; uniform float uRel, uPbr; uniform vec4 uUdv;
vec3 pbrN; float pbrFade; vec2 gAx, gAy, gBx, gBy;
// két lépték, elforgatva és a nagy foltok szerint keverve: a csempézés nem ismétlődik láthatóan.
// v5c: csak a nem nulla súlyú lépték mintázódik (a k a nagy foltok szerint szinte mindenhol 0 vagy 1), a
// deriváltak az elágazás előtt készülnek (textureGrad) — a kép ugyanaz, a 8× anizotróp minta fele elmarad.
vec4 ket(sampler2D t, vec2 w, float k) {
  vec2 a = w / 3.2, b = mat2(0.8, -0.6, 0.6, 0.8) * w / 7.9 + 0.37;
  vec4 r = vec4(0.0);
  if (k < 0.999) r += textureGrad(t, a, gAx, gAy) * (1.0 - k);
  if (k > 0.001) r += textureGrad(t, b, gBx, gBy) * k;
  return r;
}`)
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // részlet három skálán (1,6 m, 5 m, 36 m); a növényzet aránya a csúcsszín zöldségéből
          vec3 d1 = texture2D( map, vMapUv ).rgb, d2 = texture2D( map, vMapUv * 0.137 + 0.31 ).rgb, d3 = texture2D( map, vMapUv * 3.1 + 0.53 ).rgb;
          float fin = clamp( 1.0 - length( fwidth( vMapUv * 3.1 ) ) * 1.6, 0.0, 1.0 );
          float zold = clamp( ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) * 9.0, 0.0, 1.0 );
          float gy = mix( d1.r, d1.r * 0.45 + d3.r * 0.55, fin ), fo = mix( d1.g, d1.g * 0.5 + d3.g * 0.5, fin );
          float det = mix( fo, gy, zold );
          diffuseColor.rgb *= 0.74 + 0.5 * det;
          diffuseColor.rgb *= mix( vec3( 0.92, 0.95, 0.9 ), vec3( 1.07, 1.04, 0.97 ), smoothstep( 0.25, 0.75, d2.b ) );
        }
        float pu = vW.x * ${Math.cos(PARC_ANG).toFixed(5)} + vW.y * ${Math.sin(PARC_ANG).toFixed(5)};
        float fw = fwidth(pu);
        float sv = 0.5 + 0.5 * sin(pu * 6.2832 / 0.95);
        float fade = 1.0 - smoothstep(0.15, 0.5, fw);
        diffuseColor.rgb *= mix(1.0, 0.7 + 0.5 * sv, vBar * fade);
        diffuseColor.rgb *= mix(1.0, 0.86, vBar * (1.0 - fade));
        pbrN = vec3(0.0);
        if (uPbr > 0.5) {
          // fotótextúra: a csúcsszín (paletta) marad a tónus, a textúra a saját átlagához mérve adja a részletet;
          // meredek rézsűn (horhos, töltés) föld/lösz látszik a fű helyett
          { vec2 dx = dFdx(vW), dy = dFdy(vW); const mat2 R = mat2(0.8, -0.6, 0.6, 0.8);
            gAx = dx / 3.2; gAy = dy / 3.2; gBx = R * dx / 7.9; gBy = R * dy / 7.9; }
          float kk = smoothstep(0.3, 0.7, texture2D(map, vMapUv * 0.137 + 0.31).b);
          float meredek = smoothstep(0.93, 0.8, vNy);
          float wFu = vAny.x * (1.0 - meredek), wUt = vAny.y * (1.0 - meredek), wFold = max(0.0, 1.0 - wFu - wUt);
          pbrFade = 1.0 - smoothstep(0.08, 0.6, length(fwidth(vW / 3.2)));
          // v5c: csak a nem nulla súlyú anyag mintázódik, a normál csak ott, ahol a pbrFade még nem 0
          bool kn = pbrFade > 0.001;
          // v5b: a textúra lineárisan mintázódik (SRGBColorSpace) → a saját LINEÁRIS átlagával osztunk (az sRGB-átlag 2–3× sötétített)
          vec3 a = vec3(0.0), nn = vec3(0.0);
          if (wFu > 0.001) { a += ket(tFu, vW, kk).rgb / vec3(0.122, 0.156, 0.032) * wFu; if (kn) nn += (ket(nFu, vW, kk).xyz * 2.0 - 1.0) * wFu; }
          if (wFold > 0.001) { a += ket(tFold, vW, kk).rgb / vec3(0.234, 0.197, 0.145) * wFold; if (kn) nn += (ket(nFold, vW, kk).xyz * 2.0 - 1.0) * wFold; }
          if (wUt > 0.001) { a += ket(tUt, vW, kk).rgb / vec3(0.278, 0.228, 0.132) * wUt; if (kn) nn += (ket(nUt, vW, kk).xyz * 2.0 - 1.0) * wUt; }
          // a fű színét csak részben veszi át (a paletta napszakos tónusa megmarad), a föld többet
          vec3 lum = vec3(dot(a, vec3(0.333)));
          a = mix(lum, a, 0.35 + 0.4 * wFold);
          // 2026-12-14 (MAX M2, horhos): a sík földre szánt repedezett-sár minta a függőleges falon méteres „pikkelyként”
          // ült (a fal száraz agyagnak hatott, nem árnyékos humusznak); meredeken a minta kontrasztja harmadára esik, a
          // tónust a csúcsszín (humusz/moha/avar, ill. lösz) viszi
          a = mix(a, vec3(dot(a, vec3(0.333))) * 0.35 + 0.65, meredek * 0.65);
          diffuseColor.rgb *= mix(vec3(1.0), clamp(a, 0.25, 2.2), 0.35 + 0.6 * pbrFade);
          if (meredek > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.06, 0.82), meredek * 0.2);
          // 2026-12-14 (MAX M2): a fű-fotótextúra a saját átlagával osztva (kék csatorna átlaga 0,03) a gyepet citromzöldre
          // húzta; a gyep-súllyal arányosan 20%-kal kevesebb telítettség (40% már szürke, kiégett mezőnek hatott) és olajzöld eltolás (az út, a fák tónusához)
          { float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(l), diffuseColor.rgb, 0.8) * vec3(1.02, 0.99, 0.9), wFu); }
          pbrN = vec3(nn.x, 0.0, -nn.y) * uRel * pbrFade * 0.9 * (1.0 - 0.75 * meredek);   // a repedés-dombormű sem a falra való
        }`)
              .replace('#include <normal_fragment_begin>', `
        {
          vec2 um = (vW - uUdv.xy) * uUdv.zw;
          if (um.x > 0.0 && um.x < 1.0 && um.y > 0.0 && um.y < 1.0) {
            vec3 mk = texture2D(tUdv, um).rgb;
            vec3 fold = texture2D(tUdvFold, vW / 2.4).rgb * vec3(1.05, 1.0, 0.92), kav = texture2D(tUdvKav, vW / 1.3).rgb * 0.95;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.08, 0.66), mk.b * 0.55);
            diffuseColor.rgb = mix(diffuseColor.rgb, fold, smoothstep(0.1, 0.75, mk.r));
            diffuseColor.rgb = mix(diffuseColor.rgb, kav, smoothstep(0.1, 0.7, mk.g));
            if (uPbr > 0.5) { vec3 fn = texture2D(nUdvFold, vW / 2.4).xyz * 2.0 - 1.0; pbrN = mix(pbrN, vec3(fn.x, 0.0, -fn.y) * uRel * 1.2, smoothstep(0.1, 0.75, max(mk.r, mk.g))); }
          }
        }
        #include <normal_fragment_begin>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(pbrN, 0.0)).xyz);`);
  };
  return m;
}

/** Egy terepdarab (x0..x0+size, z0..z0+size, step rácsosztással). skirt: lefelé hajló szegély (a távoli gyűrűhöz). */
export function terepDarab(x0, z0, size, step, material, skirt = false) {
  const it = terepDarabLepes(x0, z0, size, step, material, skirt); let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}
/** Ugyanez lépésenként (2026-11-29, streaming): soronként adja vissza a vezérlést (a 2 m-es darab ~60 ms egyben). */
export function* terepDarabLepes(x0, z0, size, step, material, skirt = false, sorok = 6) {
  const n = Math.round(size / step) + 1, N = n * n + (skirt ? 4 * n : 0);
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), uv = new Float32Array(N * 2), bar = new Float32Array(N), any = new Float32Array(N * 2);
  const c = new THREE.Color(), m = n + 2, H = new Float32Array(m * m);
  for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) H[j * m + i] = terepY(x0 + (i - 1) * step, z0 + (j - 1) * step); if (j % sorok === sorok - 1) yield; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (i === 0 && j % (sorok * 2) === 0) yield;
    const x = x0 + i * step, z = z0 + j * step, o = j * n + i, hk = (j + 1) * m + i + 1;
    const y = H[hk];
    pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z;
    const nx = H[hk - 1] - H[hk + 1], nz = H[hk - m] - H[hk + m];
    const L = Math.hypot(nx, 2 * step, nz); nor[o * 3] = nx / L; nor[o * 3 + 1] = 2 * step / L; nor[o * 3 + 2] = nz / L;
    // lejtés a szomszéd csúcsokból (ingyen; a lösz-színezéshez)
    bar[o] = szin(x, z, c, Math.hypot(nx, nz) / (2 * step)); any[o * 2] = ANYAG[0]; any[o * 2 + 1] = ANYAG[1];
    col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b;
    uv[o * 2] = x / 5; uv[o * 2 + 1] = z / 5;
  }
  // 2026-11-29 (B2): előre foglalt Uint32Array, soronként visszaadott vezérlés — a régi push-tömb + setIndex-konverzió
  // egy lépésben vitte a streaming-keret csúcsát (probe_streaming 6.: 29 ms)
  const idx = new Uint32Array((n - 1) * (n - 1) * 6 + (skirt ? 4 * (n - 1) * 12 : 0)); let q = 0;
  for (let j = 0; j < n - 1; j++) {
    if (j % (sorok * 2) === 0) yield;
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, cc = a + n, d = cc + 1;
      idx[q++] = a; idx[q++] = cc; idx[q++] = b; idx[q++] = b; idx[q++] = cc; idx[q++] = d;
    }
  }
  if (skirt) {
    // szegély: a négy oldal csúcsai 6 m-rel lejjebb
    const edges = [[...Array(n).keys()].map(i => i), [...Array(n).keys()].map(i => (n - 1) * n + i), [...Array(n).keys()].map(j => j * n), [...Array(n).keys()].map(j => j * n + n - 1)];
    let o = n * n;
    for (const E of edges) {
      const base = o;
      for (const v of E) { pos[o * 3] = pos[v * 3]; pos[o * 3 + 1] = pos[v * 3 + 1] - 6; pos[o * 3 + 2] = pos[v * 3 + 2]; nor[o * 3 + 1] = 1; col.copyWithin(o * 3, v * 3, v * 3 + 3); any.copyWithin(o * 2, v * 2, v * 2 + 2); o++; }
      for (let k = 0; k < n - 1; k++) { idx[q++] = E[k]; idx[q++] = base + k; idx[q++] = E[k + 1]; idx[q++] = E[k + 1]; idx[q++] = base + k; idx[q++] = base + k + 1; idx[q++] = E[k]; idx[q++] = E[k + 1]; idx[q++] = base + k; idx[q++] = E[k + 1]; idx[q++] = base + k + 1; idx[q++] = base + k; }
    }
    yield;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('barazda', new THREE.BufferAttribute(bar, 1));
  g.setAttribute('anyag', new THREE.BufferAttribute(any, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const me = new THREE.Mesh(g, material);
  me.receiveShadow = true; me.matrixAutoUpdate = false;
  return me;
}

/** A teljes terep: belső rész 128 m-es darabokban 2 m-es ráccsal, a játéktéren kívül 256 m-es darabok 8 m-rel. */
// 2026-11-29 (nagyobb térkép, B): 8 × 6 darab (volt 5 × 4). Három felbontás: 8 m-es darab mindig kész (a távoli kép),
// a 4 m-es LO_BE m-en belül épül (lépésenként) és LO_KI-n túl eldobódik, a 2 m-es mint eddig (HI_BE / HI_KI) — így a
// darabok száma 2,4×, a mindig bent lévő terep-háromszög viszont kevesebb, mint a régi 20 darab 4 m-en.
export const TEREP_BELSO = { x0: -1280, x1: 768, z0: -1024, z1: 512 };
export function epitTerep(scene) {
  const m = terepAnyag(), g = new THREE.Group(); g.name = 'terep'; scene.add(g);
  const B = TEREP_BELSO;
  const darabok = [];
  for (let x = B.x0; x < B.x1; x += 256) for (let z = B.z0; z < B.z1; z += 256) {
    const hi = STREAM ? null : terepDarab(x, z, 256, 2, m, true), lo = STREAM ? null : terepDarab(x, z, 256, 4, m, true);
    const tav = STREAM ? terepDarab(x, z, 256, 8, m, true) : null;
    if (hi) { lo.visible = false; g.add(hi); } if (lo) g.add(lo); if (tav) g.add(tav);
    darabok.push({ x, z, hi, lo, tav, gen: null, genLo: null });
  }
  // a játéktéren kívüli gyűrű (a köd mögött a horizont): 8 m-es rács, négy sávba összevonva (4 rajzhívás)
  const E = 768, savok = [[B.x0 - E, B.z0 - E, B.x1 + E, B.z0], [B.x0 - E, B.z1, B.x1 + E, B.z1 + E], [B.x0 - E, B.z0, B.x0, B.z1], [B.x1, B.z0, B.x1 + E, B.z1]];
  for (const [x0, z0, x1, z1] of savok) {
    const parts = [];
    for (let x = x0; x < x1; x += 256) for (let z = z0; z < z1; z += 256) parts.push(terepDarab(x, z, 256, 8, m, true).geometry);
    const me = new THREE.Mesh(osszefuz(parts), m); me.receiveShadow = true; me.matrixAutoUpdate = false; g.add(me);
  }
  // 2026-11-25: a peremhegység (domborzat.js perem) a horizontig — 1 km-es külső gyűrű 32 m-es ráccsal (~30 e háromszög),
  // e nélkül a horizont egyenes vonal volt. A légköri perspektívát a köd adja.
  const E2 = 1024, X0 = B.x0 - E, X1 = B.x1 + E, Z0 = B.z0 - E, Z1 = B.z1 + E;
  const kulso = [[X0 - E2, Z0 - E2, X1 + E2, Z0], [X0 - E2, Z1, X1 + E2, Z1 + E2], [X0 - E2, Z0, X0, Z1], [X1, Z0, X1 + E2, Z1]];
  for (const [x0, z0, x1, z1] of kulso) {
    const parts = [];
    for (let x = x0; x < x1; x += 256) for (let z = z0; z < z1; z += 256) parts.push(terepDarab(x, z, 256, 32, m, true).geometry);
    const me = new THREE.Mesh(osszefuz(parts), m); me.matrixAutoUpdate = false; me.name = 'peremhegyseg'; g.add(me);
  }
  const KOZEL = 96, HI_BE = 170, HI_KI = 280, LO_BE = 520, LO_KI = 640;
  const tav2 = (d, cam) => { const dx = Math.max(d.x - cam.x, 0, cam.x - d.x - 256), dz = Math.max(d.z - cam.z, 0, cam.z - d.z - 256); return dx * dx + dz * dz; };
  /** A kamera helyéhez választja a darabok felbontását (olcsó: 48 darab, képkockánként hívható). */
  function lod(cam) {
    for (const d of darabok) {
      const kozel = !!d.hi && tav2(d, cam) < KOZEL * KOZEL, lo = !kozel && !!d.lo, tv = !kozel && !lo;
      if (d.hi && d.hi.visible !== kozel) d.hi.visible = kozel;
      if (d.lo && d.lo.visible !== lo) d.lo.visible = lo;
      if (d.tav && d.tav.visible !== tv) d.tav.visible = tv;
    }
  }
  /** Streaming: a 2 m-es és a 4 m-es darabok építése/eldobása. hatar: időhatár (performance.now() szerinti ms) vagy Infinity.
   *  Egyszerre egy darab épül; a 2 m-es (közeli) elsőbbséget kap. */
  let fut = null;
  const dob = (d, k) => { d[k].removeFromParent(); d[k].geometry.dispose(); d[k] = null; };
  function stream(cam, hatar = Infinity) {
    let jHi = null, jHiT = 1e18, jLo = null, jLoT = 1e18;
    for (const d of darabok) {
      const t2 = tav2(d, cam);
      if (t2 > HI_KI * HI_KI) {
        if (d.hi) dob(d, 'hi');
        if (d.gen) { d.gen = null; if (fut?.d === d && fut.k === 'hi') fut = null; }
      } else if (!d.hi && !d.gen && t2 < HI_BE * HI_BE) {
        if (hatar === Infinity) { d.gen = terepDarabLepes(d.x, d.z, 256, 2, m, true); futtat({ d, k: 'hi' }, Infinity); }
        else if (t2 < jHiT) { jHi = { d, k: 'hi' }; jHiT = t2; }
      }
      if (t2 > LO_KI * LO_KI) {
        if (d.lo) dob(d, 'lo');
        if (d.genLo) { d.genLo = null; if (fut?.d === d && fut.k === 'lo') fut = null; }
      } else if (!d.lo && !d.genLo && t2 < LO_BE * LO_BE) {
        if (hatar === Infinity) { d.genLo = terepDarabLepes(d.x, d.z, 256, 4, m, true); futtat({ d, k: 'lo' }, Infinity); }
        else if (t2 < jLoT) { jLo = { d, k: 'lo' }; jLoT = t2; }
      }
    }
    const jelolt = jHi || jLo;
    if (!fut && jelolt) { fut = jelolt; const { d, k } = fut; if (k === 'hi') d.gen = terepDarabLepes(d.x, d.z, 256, 2, m, true); else d.genLo = terepDarabLepes(d.x, d.z, 256, 4, m, true); }
    if (fut) futtat(fut, hatar);
  }
  function futtat(f, hatar) {
    const { d, k } = f, gk = k === 'hi' ? 'gen' : 'genLo';
    if (!d[gk]) { if (fut === f) fut = null; return; }
    let r;
    do r = d[gk].next(); while (!r.done && performance.now() < hatar);
    if (!r.done) return;
    d[gk] = null; if (fut === f) fut = null;
    d[k] = r.value; d[k].visible = false; g.add(d[k]);
    if (lodCam) lod(lodCam);
  }
  let lodCam = null;
  const lod2 = cam => { lodCam = cam; lod(cam); };
  return { group: g, material: m, lod: lod2, stream: STREAM ? stream : null, hiSzam: () => darabok.filter(d => d.hi).length, loSzam: () => darabok.filter(d => d.lo).length, darabok };
}
function osszefuz(geos) {
  let n = 0, ni = 0; for (const q of geos) { n += q.attributes.position.count; ni += q.index.count; }
  const out = new THREE.BufferGeometry();
  for (const [a, k] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['barazda', 1], ['anyag', 2]]) {
    const arr = new Float32Array(n * k); let o = 0; for (const q of geos) { arr.set(q.attributes[a].array, o); o += q.attributes[a].array.length; }
    out.setAttribute(a, new THREE.BufferAttribute(arr, k));
  }
  const idx = new Uint32Array(ni); let o = 0, v = 0;
  for (const q of geos) { const I = q.index.array; for (let i = 0; i < I.length; i++) idx[o++] = I[i] + v; v += q.attributes.position.count; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere();
  return out;
}
export { height };
