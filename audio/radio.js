// Kisüsti – rádió (E menet, 2026-11-16).
//
// Fiktív rádió: állomások, mindegyiken műsorrend (jingle, dal, DJ, reklám, hír), és a szimuláció
// eseményeire (razzia, nagy eladás, igazoltatás, rang, járőr) reagáló bejátszások. Az állomások
// „egyszerre szólnak": a nem hallgatott állomás műsora is halad, váltáskor ott tartunk, ahol a
// műsor épp jár (mint a GTA-ban).
//
// HELYŐRZŐ HANG: amíg nincs meghallgatott, jóváhagyott Suno-felvétel (radio-adat.js, DALOK[].fajl),
// a dalok helyén saját, állomásstílusú dallam szól (WebAudio-szintetizátor). A BESZÉD (2026-11-28, szinkron)
// előre generált hangfájl (js/beszed.js, tools/hang_tts.py: DJ, hír, jingle, kisbíró, reklám, betelefonáló,
// reakció; a helyőrzős sor minden változata külön fájl), a meglévő rádiószűrőn át (voiceBus → hangszóró-lánc);
// a fájl lustán, az elem indulásakor töltődik. Ahol nincs fájl (új, még nem generált sor; offline mérés),
// ott a szótagra pontos „gagyogás" szól formánsokkal; a szöveg mindig feliratként (onFelirat) is megjelenik.
// A próbaoldalon kérhető gépi felolvasás is (speechSynthesis, csak próbához, nem a játékba).
//
// Hangszabály (memória, TERV-v5): NINCS folyamatos zajpadló. A láncban nincs hurkolt zajforrás;
// zaj csak rövid tranziensként szól (pergő, lábcin, állomásváltás 0,3 s). Mérés: Radio.meres().
//
// Használat:  const R = new Radio({ hang });  R.be('szilvas');  R.valt(+1);  R.esemeny(simEvt);
//             minden képkockán vagy 25 ms-onként: R.tick()   (a saját időzítője is hívja, ha valós idejű)

import { ALLOMASOK, DALOK, HANGOK, REGIO_NEV, tisztit, radioKitolt, radioKimond } from './radio-adat.js';
import { Beszed, beszedKulcs, beszedJegyzek } from '../js/beszed.js';

const LOOK = 0.25;            // ütemezési előretekintés (s)
const RES = 0.35;             // szünet két műsorelem között (digitális csend)
const dB = d => Math.pow(10, d / 20);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (R, a) => a[Math.floor(R() * a.length)];

/** Keverőzsák: minden elem egyszer jön, mielőtt bármelyik ismétlődne; az utolsó nem jön elsőnek. */
class Zsak {
  constructor(lista, R) { this.l = lista; this.R = R; this.z = []; this.utolso = null; }
  vesz() {
    if (!this.l.length) return null;
    if (!this.z.length) {
      this.z = this.l.slice();
      for (let i = this.z.length - 1; i > 0; i--) { const j = Math.floor(this.R() * (i + 1)); [this.z[i], this.z[j]] = [this.z[j], this.z[i]]; }
      if (this.z.length > 1 && this.z[this.z.length - 1] === this.utolso) this.z.unshift(this.z.pop());
    }
    return (this.utolso = this.z.pop());
  }
}

// ───────────────────────── beszéd (helyőrző gagyogás) ─────────────────────────

// Magyar magánhangzók F1/F2 formánsai (Hz), kerekítve. A hosszú magánhangzó 1,6× hosszabb.
const MGH = {
  a: [640, 1050, 1], á: [800, 1350, 1.6], e: [560, 1760, 1], é: [420, 2150, 1.6], i: [300, 2300, 1], í: [290, 2350, 1.6],
  o: [460, 860, 1], ó: [440, 820, 1.6], ö: [430, 1500, 1], ő: [420, 1480, 1.6], u: [330, 760, 1], ú: [320, 730, 1.6],
  ü: [300, 1720, 1], ű: [295, 1700, 1.6],
};
const SZISZ = /^(sz|zs|cs|s|z|c|f|h|dz)/;
const ZAR = /^(p|t|k|b|d|g|ty|gy)/;

/** Szöveg → időzített beszédesemények. Visszaad: {dur, ev:[{t,i:'szotag'|'msh'|'sip',...}]} */
export function beszed(szoveg, hangId, seed = 1) {
  const H = HANGOK[hangId] || HANGOK.kolomper, R = rng(seed);
  const ev = []; let t = 0.05;
  const mondatok = szoveg.split(/(?<=[.!?…])\s+/);
  for (const m of mondatok) {
    const kerdo = /\?\s*$/.test(m), felkialt = /!\s*$/.test(m);
    const szavak = m.split(/\s+/).filter(Boolean);
    const osszSzotag = Math.max(1, szavak.reduce((s, w) => s + (w.match(/[aáeéiíoóöőuúüű]/gi) || [1]).length, 0));
    let k = 0;
    for (const w0 of szavak) {
      if (w0.includes('[sípszó]')) { ev.push({ t, i: 'sip', d: 0.48 }); t += 0.58; continue; }
      const w = w0.toLowerCase().replace(/[^a-záéíóöőúüű]/g, '');
      // szótagolás: minden magánhangzó egy szótag, előtte a mássalhangzó-csoport
      const re = /([^aáeéiíoóöőuúüű]*)([aáeéiíoóöőuúüű])/g; let mm, volt = false;
      while ((mm = re.exec(w))) {
        volt = true;
        const [, msh, mgh] = mm, [f1, f2, hossz] = MGH[mgh];
        const d = (1 / H.tempo) * hossz * (0.82 + 0.36 * R());
        // dallamív: a mondat elején magasabb, a végén leesik (kérdésnél a végén felmegy)
        const x = k / osszSzotag;
        let iv = 1 + H.iv * (0.35 - 0.6 * x) + (felkialt ? 0.12 : 0);
        if (kerdo && x > 0.8) iv += H.iv * 1.4 * (x - 0.8) / 0.2;
        if (k === 0) iv += 0.08;
        if (msh && SZISZ.test(msh)) ev.push({ t, i: 'msh', fajta: 'sz', d: 0.065, tel: !!H.telefon });
        else if (msh && ZAR.test(msh)) ev.push({ t, i: 'msh', fajta: 'zar', d: 0.022 });
        const to = msh && (SZISZ.test(msh) || ZAR.test(msh)) ? 0.04 : 0;
        ev.push({ t: t + to, i: 'szotag', tel: !!H.telefon, f0: H.f0 * iv, f1: f1 * (0.96 + 0.08 * R()), f2: f2 * (0.96 + 0.08 * R()), d, hangsuly: k === 0 || felkialt });
        t += d + to; k++;
      }
      if (!volt) { ev.push({ t, i: 'msh', fajta: 'zar', d: 0.02 }); t += 0.08; }
      t += /[,;:–]$/.test(w0) ? 0.22 : 0.035;
    }
    t += felkialt ? 0.38 : 0.45;
  }
  return { dur: t, ev };
}

/** Párbeszéd: [[hangId, szöveg], …] → egy eseménylista, a fordulók közt rövid szünettel. */
export function parbeszed(fordulok, seed = 1) {
  let t = 0; const ev = [];
  fordulok.forEach(([h, sz], k) => { const b = beszed(sz, h, seed + k * 101); for (const e of b.ev) ev.push({ ...e, t: e.t + t, hang: h }); t += b.dur + 0.15; });
  return { dur: t, ev };
}

// ───────────────────────── helyőrző dallamok (állomásstílus) ─────────────────────────

const DUR = [0, 2, 4, 5, 7, 9, 11], MOLL = [0, 2, 3, 5, 7, 8, 11];
/** Dallamgenerátor: akkordhangon indul a hangsúlyos ütésen, egyébként kis lépésekben jár. */
function dallam(R, skala, gyok, akkordok, ritmus, also, felso) {
  const ki = []; let p = gyok + 12 + skala[2];
  const kozel = (cel) => { let best = cel, bd = 99; for (let o = -24; o <= 24; o += 12) { const c = cel + o; if (Math.abs(c - p) < bd && c >= also && c <= felso) { bd = Math.abs(c - p); best = c; } } return best; };
  const skalaHang = (lepes) => {
    const fok = []; for (let o = 0; o < 5; o++) for (const s of skala) fok.push(gyok - 12 + o * 12 + s);
    let i = fok.findIndex(f => f >= p); if (i < 0) i = fok.length - 1;
    i = Math.max(0, Math.min(fok.length - 1, i + lepes)); return fok[i];
  };
  for (let u = 0; u < akkordok.length; u++) {
    const a = akkordok[u];
    for (const [poz, hossz, hangs] of ritmus) {
      if (hangs) p = kozel(gyok + skala[a % 7] + (R() < 0.5 ? 0 : skala[(a + 2) % 7] - skala[a % 7] + (a + 2 >= 7 ? 12 : 0)));
      else p = skalaHang(pick(R, [-2, -1, -1, 1, 1, 2, 0]));
      p = Math.max(also, Math.min(felso, p));
      ki.push({ u, poz, hossz, m: p });
    }
  }
  return ki;
}
const triad = (gyok, skala, fok) => [0, 2, 4].map(k => gyok + skala[(fok + k) % 7] + ((fok + k) >= 7 ? 12 : 0));

/** Lakodalmas-mulatós: 2/4, „umm-pá” (basszus az ütésen, akkord az ütés után), szintis harmonika-dallam. */
function dalMulatos(meta, R) {
  const b = 60 / meta.tempo, gy = meta.hang, sk = meta.moll ? MOLL : DUR, ev = [];
  const A = meta.moll ? [0, 0, 4, 4, 3, 3, 4, 0] : [0, 0, 4, 4, 0, 0, 3, 4];
  const Bp = meta.moll ? [3, 3, 0, 0, 5, 5, 4, 4] : [3, 3, 0, 0, 4, 4, 0, 0];
  const forma = [['i', [0, 0, 4, 4]], ['A', A], ['A', A], ['B', Bp], ['A', A], ['B', Bp], ['A', A], ['v', [0]]];
  const ritmA = [[0, 0.5, 1], [0.5, 0.5, 0], [1, 0.5, 1], [1.5, 0.5, 0]];
  const ritmB = [[0, 1, 1], [1, 0.25, 0], [1.25, 0.25, 0], [1.5, 0.5, 0]];
  const dA = dallam(R, sk, gy, A, ritmA, gy + 7, gy + 26), dB_ = dallam(R, sk, gy, Bp, ritmB, gy + 7, gy + 26);
  let t = 0;
  for (const [nev, prog] of forma) {
    prog.forEach((fok, u) => {
      const bar = t + u * 2 * b, ch = triad(gy, sk, fok), gyk = gy - 24 + sk[fok];
      for (let j = 0; j < 2; j++) {
        ev.push({ t: bar + j * b, i: 'kick', v: j ? 0.7 : 1 });
        ev.push({ t: bar + j * b, i: 'bass', m: j ? gyk + 7 : gyk, d: b * 0.7, v: 1 });
        ev.push({ t: bar + (j + 0.5) * b, i: 'stab', ms: ch, d: b * 0.3, v: 0.8 });
        if (nev !== 'i') ev.push({ t: bar + (j + 0.5) * b, i: 'snare', v: 0.35 });
        ev.push({ t: bar + j * b, i: 'hat', v: 0.35 }); ev.push({ t: bar + (j + 0.5) * b, i: 'hat', v: 0.5 });
      }
      if (nev === 'v') ev.push({ t: bar, i: 'stab', ms: ch.concat(ch.map(m => m + 12)), d: b * 3, v: 1 });
    });
    if (nev === 'A' || nev === 'B') for (const n of (nev === 'A' ? dA : dB_)) ev.push({ t: t + (n.u * 2 + n.poz) * b, i: 'lead', m: n.m, d: n.hossz * b * 0.92, v: 0.9 });
    t += prog.length * 2 * b;
  }
  return { dur: t + 1.5, ev };
}

/** „Hazafias” közszolgálati induló/himnusz: 4/4, fúvós akkordok, üstdob, ünnepélyes dallam, nagy zárás. */
function dalHimnusz(meta, R) {
  const b = 60 / meta.tempo, gy = meta.hang, sk = DUR, ev = [];
  const A = [0, 3, 4, 0, 5, 3, 4, 0], Bp = [3, 0, 4, 5, 3, 0, 4, 4];
  const forma = [['A', A], ['B', Bp], ['A', A]];
  const ritm = [[0, 1.5, 1], [1.5, 0.5, 0], [2, 1, 1], [3, 1, 0]];
  const dA = dallam(R, sk, gy, A, ritm, gy + 5, gy + 24), dBb = dallam(R, sk, gy, Bp, [[0, 2, 1], [2, 1, 0], [3, 1, 0]], gy + 5, gy + 24);
  let t = 0;
  for (const [nev, prog] of forma) {
    prog.forEach((fok, u) => {
      const bar = t + u * 4 * b, ch = triad(gy - 12, sk, fok);
      ev.push({ t: bar, i: 'brass', ms: ch, d: 4 * b * 0.97, v: 0.85 });
      ev.push({ t: bar, i: 'bass', m: gy - 24 + sk[fok], d: 4 * b * 0.9, v: 0.8, lassu: true });
      ev.push({ t: bar, i: 'timp', m: gy - 24 + sk[fok], v: 1 });
      if (u % 2 === 1) ev.push({ t: bar + 2 * b, i: 'timp', m: gy - 24 + sk[fok], v: 0.6 });
      if (nev === 'B') ev.push({ t: bar + 3 * b, i: 'timp', m: gy - 24 + sk[fok], v: 0.4 });
    });
    for (const n of (nev === 'B' ? dBb : dA)) ev.push({ t: t + (n.u * 4 + n.poz) * b, i: 'kurt', m: n.m, d: n.hossz * b * 0.95, v: 0.9 });
    t += prog.length * 4 * b;
  }
  const zar = triad(gy - 12, sk, 0);
  ev.push({ t, i: 'brass', ms: zar.concat([gy, gy + 4, gy + 7]), d: 4 * b, v: 1 });
  ev.push({ t, i: 'timp', m: gy - 24, v: 1 }); ev.push({ t, i: 'cin', v: 0.7 });
  return { dur: t + 4 * b + 1.5, ev };
}

/** Határon túli csárdás: lassú bevezető, aztán friss 2/4, hegedű-dallam futamokkal, cimbalom-arpeggio, „esztam” kíséret. */
function dalCsardas(meta, R) {
  const gy = meta.hang, sk = MOLL, ev = [];
  const lassu = 60 / 76, friss = 60 / meta.tempo;
  const L = [0, 4, 3, 4], A = [0, 0, 4, 4, 3, 3, 4, 0], Bp = [5, 5, 3, 3, 4, 4, 0, 0];
  let t = 0;
  // lassú rész: hosszú hegedűhangok, cimbalom tört akkord
  const dl = dallam(R, sk, gy, L, [[0, 2, 1], [2, 1, 0], [3, 1, 0]], gy + 7, gy + 24);
  L.forEach((fok, u) => {
    const bar = t + u * 4 * lassu, ch = triad(gy, sk, fok);
    for (let k = 0; k < 8; k++) ev.push({ t: bar + k * lassu / 2, i: 'cimb', m: ch[k % 3] + (k >= 3 ? 12 : 0), v: 0.55 });
    ev.push({ t: bar, i: 'bass', m: gy - 24 + sk[fok], d: 4 * lassu * 0.9, v: 0.6, lassu: true });
  });
  for (const n of dl) ev.push({ t: t + (n.u * 4 + n.poz) * lassu, i: 'hegedu', m: n.m, d: n.hossz * lassu * 0.98, v: 0.85 });
  t += L.length * 4 * lassu + 0.25;
  // friss
  const rA = [[0, 0.25, 1], [0.25, 0.25, 0], [0.5, 0.25, 0], [0.75, 0.25, 0], [1, 0.5, 1], [1.5, 0.5, 0]];
  const rB = [[0, 0.5, 1], [0.5, 0.25, 0], [0.75, 0.25, 0], [1, 1, 1]];
  const dA = dallam(R, sk, gy, A, rA, gy + 7, gy + 27), dBb = dallam(R, sk, gy, Bp, rB, gy + 7, gy + 27);
  for (const [nev, prog] of [['A', A], ['A', A], ['B', Bp], ['A', A], ['B', Bp], ['A', A]]) {
    prog.forEach((fok, u) => {
      const bar = t + u * 2 * friss, ch = triad(gy, sk, fok), gyk = gy - 24 + sk[fok];
      for (let j = 0; j < 2; j++) {
        ev.push({ t: bar + j * friss, i: 'bass', m: j ? gyk + 7 : gyk, d: friss * 0.5, v: 0.9 });
        ev.push({ t: bar + (j + 0.5) * friss, i: 'stab', ms: ch, d: friss * 0.25, v: 0.6, fa: true });
        ev.push({ t: bar + j * friss, i: 'kick', v: 0.55 });
        ev.push({ t: bar + (j + 0.5) * friss, i: 'cimb', m: ch[(u + j) % 3] + 12, v: 0.35 });
      }
    });
    for (const n of (nev === 'A' ? dA : dBb)) ev.push({ t: t + (n.u * 2 + n.poz) * friss, i: 'hegedu', m: n.m, d: n.hossz * friss * 0.9, v: 0.9, gyors: true });
    t += prog.length * 2 * friss;
  }
  ev.push({ t, i: 'stab', ms: triad(gy, sk, 0).concat([gy + 12]), d: friss * 0.4, v: 1, fa: true });
  ev.push({ t, i: 'bass', m: gy - 24, d: friss, v: 1 });
  return { dur: t + 1.2, ev };
}

const STILUS = { mulatos: dalMulatos, himnusz: dalHimnusz, csardas: dalCsardas };

/** Állomásjingle, hírszignál, rendkívüli szignál, reklám-alap. */
function szignal(fajta, stilus, R) {
  const ev = [];
  if (fajta === 'pip') { for (let k = 0; k < 3; k++) ev.push({ t: k, i: 'pip', d: 0.1, m: 83 }); ev.push({ t: 3, i: 'pip', d: 0.5, m: 95 }); return { dur: 3.8, ev }; }
  if (fajta === 'rendkivuli') {
    [[0, 72], [0.18, 69], [0.36, 65], [0.54, 62]].forEach(([t, m]) => ev.push({ t, i: 'brass', ms: [m, m + 3, m + 7], d: 0.16, v: 0.9 }));
    for (let k = 0; k < 10; k++) ev.push({ t: 0.75 + k * 0.06, i: 'timp', m: 38, v: 0.3 + k * 0.06 });
    ev.push({ t: 1.4, i: 'brass', ms: [50, 53, 57, 62], d: 0.9, v: 1 }); ev.push({ t: 1.4, i: 'timp', m: 38, v: 1 });
    return { dur: 2.6, ev };
  }
  if (fajta === 'jingle') {
    if (stilus === 'mulatos') { [74, 78, 81, 86].forEach((m, k) => ev.push({ t: k * 0.16, i: 'lead', m, d: 0.14, v: 1 })); ev.push({ t: 0.64, i: 'stab', ms: [62, 66, 69, 74], d: 0.5, v: 1 }); ev.push({ t: 0.64, i: 'kick', v: 1 }); ev.push({ t: 0.64, i: 'bass', m: 38, d: 0.5, v: 1 }); }
    else if (stilus === 'himnusz') { [[0, 67], [0.4, 72], [0.8, 76]].forEach(([t, m]) => ev.push({ t, i: 'kurt', m, d: 0.38, v: 1 })); ev.push({ t: 1.2, i: 'brass', ms: [60, 64, 67, 72], d: 1.2, v: 1 }); ev.push({ t: 1.2, i: 'timp', m: 36, v: 1 }); }
    else { [76, 74, 72, 71, 72].forEach((m, k) => ev.push({ t: k * 0.11, i: 'hegedu', m, d: 0.1, v: 1, gyors: true })); ev.push({ t: 0.6, i: 'cimb', m: 69, v: 1 }); ev.push({ t: 0.6, i: 'stab', ms: [57, 60, 64], d: 0.3, v: 0.9, fa: true }); }
    return { dur: 2.2, ev };
  }
  if (fajta === 'csorges') { for (const t0 of [0, 0.5]) ev.push({ t: t0, i: 'csorg', d: 0.35 }); ev.push({ t: 1.6, i: 'msh', fajta: 'zar', d: 0.02 }); return { dur: 1.9, ev }; }
  if (fajta === 'dob') {   // kisbíró dobszó (helyőrző a kisbiro_dob hangnak): pergés, két ütés
    for (let k = 0; k < 18; k++) ev.push({ t: k * 0.055, i: 'snare', v: 0.4 + k * 0.03 });
    ev.push({ t: 1.05, i: 'timp', m: 45, v: 0.9 }); ev.push({ t: 1.35, i: 'timp', m: 45, v: 1 });
    return { dur: 2.0, ev };
  }
  if (fajta === 'reklamalap') {   // vidám, halk alap a reklám alá (hosszát a beszéd adja, itt 16 ütem)
    const b = 60 / 120;
    for (let k = 0; k < 64; k++) {
      const ch = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]][Math.floor(k / 4) % 4];
      ev.push({ t: k * b / 2, i: 'pluck', m: ch[k % 3] + 12, v: 0.5 });
      if (k % 2 === 0) ev.push({ t: k * b / 2, i: 'bass', m: ch[0] - 24, d: b * 0.4, v: 0.5 });
    }
    return { dur: 32 * b, ev };
  }
  return { dur: 0.5, ev };
}

// ───────────────────────── a rádió ─────────────────────────

export class Radio {
  /** opts: { hang?: Hang, ctx?: (Offline)AudioContext, dest?: AudioNode, seed?, hely?: 'auto'|'konyha' } */
  constructor(opts = {}) {
    this.hang = opts.hang || null;
    this._ctxOpt = opts.ctx || null; this._destOpt = opts.dest || null;
    this._offline = typeof OfflineAudioContext !== 'undefined' && opts.ctx instanceof OfflineAudioContext;
    this._virt = 0;
    this.R = rng(opts.seed ?? (Date.now() & 0x7fffffff));
    this.hely = opts.hely || 'konyha';
    this.onFelirat = null;              // ({allomas, tipus, beszelo, szoveg, cim}) => void
    this.tts = false;                    // gépi felolvasás (csak próbaoldal)
    this.csaladbarat = false;            // Családbarát rádió: a [trágár] jelű sorok kimaradnak
    this.nagyEladas = 40000;             // ennél nagyobb eladásra reagál a rádió (Ft)
    this._igazoltatasok = [];
    this._vol = 0.9; this._on = false; this._idx = 0; this.aktiv = null;
    this._utolsoReakcio = {};            // eseményfajta → idő (ismétlődés-fék)
    this.naplo = [];                     // [t, allomasId, tipus, felirat] — mérésnek, próbának
    this.st = ALLOMASOK.map(a => this._allomas(a));
    this.ctx = null;
    // szinkron: a jegyzék (kulcs → hossz) a műsorelem hosszához kell; a fájl az elem indulásakor töltődik
    this.beszedFajl = !this._offline; this._jegyzek = null;
    if (this.beszedFajl) beszedJegyzek().then(j => { this._jegyzek = j; });
    const R = this; this._B = new Beszed({ get ctx() { return R.ctx; } }, { kozos: false });
    if (this._ctxOpt) this._graph(this._ctxOpt);
  }
  _allomas(a) {
    const R = this.R, dalok = DALOK.filter(d => d.allomas === a.id);
    return {
      a, i: 0, cur: null, sor: [],
      zsak: { dj: new Zsak(a.dj, R), reklam: new Zsak(a.reklam, R), hir: new Zsak(a.hir, R), dal: new Zsak(dalok, R), jingle: new Zsak(a.jingle, R),
              kisbiro: new Zsak(a.kisbiro || [], R), telefon: new Zsak(a.telefon || [], R), reak: {} },
    };
  }

  // ── lánc ──
  _ensure() {
    if (this.ctx) return true;
    if (this.hang) { if (!this.hang._ensure()) return false; this._graph(this.hang.ctx, this.hang.out); }
    else {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return false;
      this._graph(new AC({ latencyHint: 'interactive' }));
    }
    if (!this._offline && !this._timer) this._timer = setInterval(() => this.tick(), 25);
    return true;
  }
  _graph(c, dest) {
    this.ctx = c;
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    const bq = (type, f, Q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; return n; };
    this.musicBus = g(dB(-7)); this.voiceBus = g(dB(10)); this.fxBus = g(dB(-6));
    this.voiceTts = g(1);                                         // TTS közben a gagyogás némul
    this.voiceBus.connect(this.voiceTts);
    this.inp = g(1);
    for (const n of [this.musicBus, this.voiceTts, this.fxBus]) n.connect(this.inp);
    // „hangszóró": a rádió sávja (konyharádió szűkebb, autórádió szélesebb), enyhe telítés
    this.hp = bq('highpass', 140); this.lp = bq('lowpass', 6200); this.pk = bq('peaking', 1700, 0.9); this.pk.gain.value = 2.5;
    const sh = c.createWaveShaper(), n = 1024, cv = new Float32Array(n), th = Math.tanh(1.3);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(1.3 * x) / th; }
    sh.curve = cv;
    this.vol = g(this._on ? this._vol : 0);
    this.meter = c.createAnalyser(); this.meter.fftSize = 2048;
    this.inp.connect(this.hp); this.hp.connect(this.pk); this.pk.connect(this.lp); this.lp.connect(sh); sh.connect(this.vol);
    this.vol.connect(this.meter);
    this.vol.connect(dest || this._destOpt || c.destination);
    this.szin(this.hely);
    // tranziens-zaj puffer (1 s fehérzaj): CSAK rövid, burkolt ütésekhez, soha nem hurkoljuk
    const sr = c.sampleRate, buf = c.createBuffer(1, sr, sr), d = buf.getChannelData(0), R = rng(99);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    this._zaj = buf;
  }
  /** A szól hely karaktere: 'konyha' (kis konyharádió), 'auto' (autórádió), 'kocsma' (falon át), 'zseb' (zsebrádió gyalog). */
  szin(hely) {
    this.hely = hely; if (!this.ctx) return;
    const t = this.now(), P = { konyha: [160, 5600, 3], auto: [90, 9000, 1.5], kocsma: [180, 2600, 4], zseb: [420, 3800, 4] }[hely] || [140, 6200, 2.5];
    this.hp.frequency.setTargetAtTime(P[0], t, 0.05); this.lp.frequency.setTargetAtTime(P[1], t, 0.05); this.pk.gain.setTargetAtTime(P[2], t, 0.05);
  }
  now() { return this._offline ? this._virt : this.ctx ? this.ctx.currentTime : 0; }

  // ── kezelés ──
  /** Bekapcsol (opcionálisan adott állomásra). Első felhasználói gesztus után hívd. */
  be(id) {
    if (!this._ensure()) return false;
    if (!this._offline && !this._betoltes) this._betoltes = this.betolt(this.dalBase ?? '');   // a jóváhagyott Suno-dalok az első bekapcsoláskor töltődnek
    if (!this._offline && this.ctx.state === 'suspended') this.ctx.resume();
    if (id) this._idx = Math.max(0, this.st.findIndex(s => s.a.id === id));
    this._on = true; const t = this.now();
    this.vol.gain.cancelScheduledValues(t); this.vol.gain.setTargetAtTime(this._vol, t, 0.03);
    this._kattan(t); this._hangol(t);
    return true;
  }
  ki() {
    if (!this.ctx) return; const t = this.now();
    this._on = false; this.vol.gain.setTargetAtTime(0, t, 0.02); this._kattan(t);
    this._leallit(t + 0.1); this._ttsStop(); this._felirat(null);
  }
  /** Váltás: +1 / -1 (körbe), vagy állomás-id. */
  valt(irany = 1) {
    if (!this._ensure()) return;
    if (typeof irany === 'string') this._idx = Math.max(0, this.st.findIndex(s => s.a.id === irany));
    else this._idx = (this._idx + irany + this.st.length) % this.st.length;
    if (!this._on) return this.be();
    const t = this.now(); this._leallit(t + 0.05); this._ttsStop(); this._serceg(t); this._hangol(t + 0.28);
  }
  hangero(v) { this._vol = Math.max(0, Math.min(1.5, v)); if (this.ctx && this._on) this.vol.gain.setTargetAtTime(this._vol, this.now(), 0.05); }
  get allomas() { return this.st[this._idx].a; }
  static allomasok() { return ALLOMASOK.map(a => ({ id: a.id, nev: a.nev, frekvencia: a.frekvencia, szlogen: a.szlogen })); }
  static dalok() { return DALOK.map(d => ({ ...d })); }

  /** A szimuláció eseményei (E.on(...)). Minden állomás reagál; a hallgatott azonnal vagy a dal után. */
  esemeny(e) {
    if (!e || !e.type) return;
    let kulcs = null, adat = {};
    const hely = REGIO_NEV[e.regio] || REGIO_NEV[e.region] || 'a környék';
    switch (e.type) {
      case 'raid': kulcs = e.talalt === undefined ? 'razzia' : e.talalt ? 'razziaTalalt' : 'razziaUres'; adat = { hely, liter: Math.round(e.elkobzottL || 0) || 'jó pár' }; break;
      case 'razzia': kulcs = 'razzia'; adat = { hely }; break;     // előjelzés (járőr razziára indul)
      case 'patrol': kulcs = e.jaror?.razzia ? 'razzia' : 'jaror'; adat = { hely: REGIO_NEV[e.jaror?.regio] || hely }; break;
      case 'search': {
        const t = this.now(); this._igazoltatasok = this._igazoltatasok.filter(x => t - x < 600).concat([t]);
        const db = this._igazoltatasok.length;
        kulcs = db >= 3 ? 'igazoltatasSok' : 'igazoltatas'; adat = { db }; break;
      }
      case 'radio': kulcs = e.kulcs; adat = { hely, db: e.db, osszeg: e.osszeg, liter: e.liter, rang: e.rang }; break;   // történet, küldetésszál, Gyári-akció, jogvédő…
      case 'sale': if ((e.ar || 0) < (this.nagyEladas ?? 40000)) return; kulcs = 'nagyEladas'; adat = { hely, osszeg: Math.round(e.ar).toLocaleString('hu-HU').replace(/ /g, ' ') }; break;
      case 'rankUp': kulcs = 'rang'; adat = { rang: e.nev || 'új rang' }; break;
      default: return;
    }
    adat.nap = e.nap || ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'][new Date().getDay()];
    const t = this.now(), fek = { jaror: 90, igazoltatas: 60, igazoltatasSok: 120, nagyEladas: 45, uldozes: 90, lerazta: 60, elfogtak: 60, korozes: 90 }[kulcs] ?? 20;
    if (this._utolsoReakcio[kulcs] !== undefined && t - this._utolsoReakcio[kulcs] < fek) return;
    this._utolsoReakcio[kulcs] = t;
    const surgos = kulcs.startsWith('razzia') || kulcs === 'uldozes' || kulcs === 'korozes' || kulcs === 'hazkutatas';   // a hallgatott dalt megszakítja
    this.st.forEach((s, k) => {
      let lista = s.a.reakciok[kulcs] || (s.a.kuldetes?.[kulcs] ? [s.a.kuldetes[kulcs]] : null);
      if (!lista && kulcs.startsWith('razzia')) lista = s.a.reakciok.razzia;
      if (!lista && kulcs === 'igazoltatasSok') lista = s.a.reakciok.igazoltatas;
      if (!lista) return;
      const z = s.zsak.reak[kulcs] || (s.zsak.reak[kulcs] = new Zsak(lista, this.R));
      const nyers = this._huz(z); if (!nyers) return;
      const szoveg = radioKitolt(nyers, adat);   // a szám-helyőrző kerekítve: a hang és a felirat ugyanazt mondja
      const elem = { tipus: s.a.id === 'haza' || surgos ? 'hir' : 'dj', szoveg, reakcio: kulcs, rendkivuli: surgos && s.a.id === 'haza' };
      s.sor.push(elem);
      // a hallgatott állomás: sürgősnél azonnal megszakít, egyébként a mostani elem után jön
      if (this._on && k === this._idx && surgos && s.cur && s.cur.tipus === 'dal') this._megszakit(s, t);
      else if (!(this._on && k === this._idx) && surgos && s.cur && s.cur.tipus === 'dal') s.cur.vege = Math.min(s.cur.vege, t + 1);
    });
  }

  // ── műsor ──
  /** Húzás a keverőzsákból; Családbarát módban a [trágár] jelű elemet visszadobja. */
  _huz(z) {
    for (let k = 0; k < 12; k++) {
      const x = z.vesz(); if (x == null) return null;
      const sz = typeof x === 'string' ? x : x.szoveg || (x.tragar ? '[trágár]' : '') || (Array.isArray(x) ? x.map(f => f[1]).join(' ') : '');
      if (!(this.csaladbarat && /\[trágár\]/.test(sz))) return x;
    }
    return null;
  }
  _kovetkezo(s) {
    if (s.sor.length) {
      const e = s.sor.shift();
      if (e.rendkivuli) s.sor.unshift({ ...e, rendkivuli: false, _utana: true });
      return e.rendkivuli ? { tipus: 'rendkivuli' } : e;
    }
    const tip = s.a.musor[s.i++ % s.a.musor.length];
    if (tip === 'dal') return { tipus: 'dal', dal: s.zsak.dal.vesz() };
    if (tip === 'dj' || tip === 'hir') { const x = this._huz(s.zsak[tip]); return x ? { tipus: tip, szoveg: tisztit(x) } : this._kovetkezo(s); }
    if (tip === 'kisbiro') { const x = this._huz(s.zsak.kisbiro); return x ? { tipus: 'kisbiro', szoveg: tisztit(x) } : this._kovetkezo(s); }
    if (tip === 'telefon') { const x = this._huz(s.zsak.telefon); return x ? { tipus: 'telefon', fordulok: x.map(([h, t]) => [h === 'dj' ? s.a.djHang : 'hallgato', tisztit(t)]) } : this._kovetkezo(s); }
    if (tip === 'reklam') { const r = this._huz(s.zsak.reklam); return r ? { tipus: 'reklam', szoveg: tisztit(r.szoveg), hang: r.hang } : this._kovetkezo(s); }
    return { tipus: 'jingle', szoveg: tisztit(s.zsak.jingle.vesz() || s.a.nev) };
  }
  /** Egy műsorelem eseménylistája és hossza (determinisztikus: a mag az elem tartalmából jön). */
  _keszit(s, e) {
    const a = s.a, seed = hash(a.id + (e.szoveg || '') + (e.fordulok ? JSON.stringify(e.fordulok) : '') + (e.dal?.id || '') + e.tipus);
    const R = rng(seed);
    if (e.tipus === 'dal') {
      if (e.dal?.fajl && this._bufok?.[e.dal.fajl]) return { ...e, fajlBuf: this._bufok[e.dal.fajl], dur: this._bufok[e.dal.fajl].duration, ev: [], cim: e.dal.cim };
      const st = STILUS[a.stilus](e.dal || { tempo: 130, hang: 60 }, R); st.ev.sort((x, y) => x.t - y.t);
      return { ...e, ...st, cim: e.dal?.cim, eloado: e.dal?.eloado };
    }
    if (e.tipus === 'rendkivuli') return { ...e, ...szignal('rendkivuli', a.stilus, R), szoveg: 'RENDKÍVÜLI KÖZLEMÉNY' };
    if (e.tipus === 'jingle') {
      const j = szignal('jingle', a.stilus, R), f = this._fajl(a.djHang, e.szoveg);
      if (f) return { ...e, ev: j.ev, dur: j.dur * 0.75 + f.mp, hangok: [{ ...f, t: j.dur * 0.75 }], beszelo: a.nev };
      const sz = beszed(e.szoveg, a.djHang, seed);
      const ev = j.ev.concat(sz.ev.map(x => ({ ...x, t: x.t + j.dur * 0.75, hang: a.djHang })));
      return { ...e, ev, dur: j.dur * 0.75 + sz.dur, beszelo: a.nev };
    }
    if (e.tipus === 'telefon') {
      const cs = szignal('csorges', a.stilus, R);
      const szoveg = e.fordulok.map(([h, t]) => `${h === 'hallgato' ? 'Hallgató' : HANGOK[h].nev}: ${t}`).join(' ');
      const ff = e.fordulok.map(([h, t]) => this._fajl(h, t));
      if (ff.every(Boolean)) {
        let t = cs.dur; const hangok = ff.map(f => { const x = { ...f, t }; t += f.mp + 0.3; return x; });
        return { ...e, szoveg, ev: cs.ev, dur: t - 0.3, hangok, beszelo: 'Betelefonáló', elo: cs.dur };
      }
      const p = parbeszed(e.fordulok, seed);
      return { ...e, szoveg, ev: cs.ev.concat(p.ev.map(x => ({ ...x, t: x.t + cs.dur }))), dur: cs.dur + p.dur, beszelo: 'Betelefonáló', elo: cs.dur };
    }
    if (e.tipus === 'kisbiro') {
      const d = szignal('dob', a.stilus, R), f = this._fajl(a.djHang, e.szoveg);
      if (f) return { ...e, ev: d.ev, dur: d.dur + f.mp, hangok: [{ ...f, t: d.dur }], beszelo: 'Kisbíró (' + HANGOK[a.djHang].nev + ' olvassa)', elo: d.dur };
      const sz = beszed(e.szoveg, a.djHang, seed);
      return { ...e, ev: d.ev.concat(sz.ev.map(x => ({ ...x, t: x.t + d.dur, hang: a.djHang }))), dur: d.dur + sz.dur, beszelo: 'Kisbíró (' + HANGOK[a.djHang].nev + ' olvassa)', elo: d.dur };
    }
    const hangId = e.tipus === 'reklam' ? e.hang : a.djHang, f = this._fajl(hangId, e.szoveg);
    const sz = f ? { ev: [], dur: f.mp } : beszed(e.szoveg, hangId, seed);
    let ev = sz.ev.map(x => ({ ...x, hang: hangId })), dur = sz.dur, elo = 0;
    if (e.tipus === 'hir' && !e._utana) { const p = szignal('pip', a.stilus, R); elo = p.dur; ev = p.ev.concat(ev.map(x => ({ ...x, t: x.t + elo }))); dur += elo; }
    const hangok = f ? [{ ...f, t: elo }] : null;
    if (e.tipus === 'reklam') {
      const alap = szignal('reklamalap', a.stilus, R).ev.filter(x => x.t < dur + 0.5).map(x => ({ ...x, v: x.v * 0.4 }));
      ev = ev.concat(alap).sort((x, y) => x.t - y.t); dur += 0.6;
    }
    return { ...e, ev, dur, hangok, beszelo: e.tipus === 'reklam' ? 'Reklám' : HANGOK[a.djHang].nev, elo };
  }
  /** A sor hangfájlja a jegyzékből: {k, mp} | null (a kulcs a kiírt, nagy kezdőbetűs sorból). */
  _fajl(hangId, szoveg) {
    if (!this.beszedFajl || !this._jegyzek || !szoveg) return null;
    const k = beszedKulcs(hangId, radioKimond(szoveg)), mp = this._jegyzek[k];
    return mp ? { k, mp } : null;
  }
  /** A hallgatott elem hangfájljai: lusta betöltés, majd ütemezés az elem idejére (a rádiószűrőn át). */
  _hangokIndit(cur, offset, g) {
    const c = this.ctx, A = this.aktiv, gf = c.createGain(); gf.gain.value = dB(-11);   // a voiceBus +10 dB-je a gagyogásé
    gf.connect(g);
    for (const h of cur.hangok) {
      if (offset > h.t + h.mp - 0.1) continue;
      this._B.puffer(h.k).then(buf => {
        if (!buf || this.aktiv !== A || !this._on) return;
        const most = this.now(), mikor = cur.kezd + h.t;
        // ha késve jött meg a fájl (< 0,6 s), az elejétől szól; különben ott folytatja, ahol a műsor tart
        const kesik = most - mikor, be = kesik > 0.6 ? kesik : 0, ind = kesik > 0 && kesik <= 0.6 ? most : Math.max(most, mikor);
        const src = c.createBufferSource(); src.buffer = buf; src.connect(gf); src.start(ind, Math.min(be, buf.duration)); A.forras.push(src);
      });
    }
  }
  /** A műsor halad minden állomáson, akkor is, ha nem hallgatjuk. */
  _halad(s, t) {
    let n = 0;
    while (!s.cur || t >= s.cur.vege) {
      const kezd = s.cur ? s.cur.vege + RES : t;
      const e = this._keszit(s, this._kovetkezo(s));
      s.cur = { ...e, kezd, vege: kezd + e.dur, p: 0 };
      if (++n > 50) break;
    }
  }
  _hangol(t) {
    const s = this.st[this._idx];
    if (!s.cur) { this._halad(s, t); this._indit(s, 0); return; }
    // ha nagyon az elem végén vagyunk (< 1,5 s), inkább a következőt kezdjük
    if (s.cur.vege - t < 1.5) { s.cur.vege = t - RES; this._halad(s, t); }
    else this._indit(s, Math.max(0, t - s.cur.kezd));
  }
  _megszakit(s, t) {
    if (this.aktiv) { this.aktiv.g.gain.setTargetAtTime(0, t, 0.15); const g = this.aktiv.g; if (!this._offline) setTimeout(() => g.disconnect(), 1500); this.aktiv = null; }
    s.cur.vege = t + 0.5 - RES; s.cur.megszakitva = true; this._ttsStop();
  }
  _leallit(t) {
    if (!this.aktiv) return;
    const g = this.aktiv.g; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.04);
    for (const src of this.aktiv.forras) try { src.stop(t + 0.5); } catch (e) { /* már leállt */ }
    if (!this._offline) setTimeout(() => g.disconnect(), 1200);
    this.aktiv = null;
  }
  _indit(s, offset) {
    this._leallit(this.now());
    const c = this.ctx, cur = s.cur, g = c.createGain(); g.gain.value = 1;
    const beszed = !['dal', 'rendkivuli'].includes(cur.tipus);
    g.connect(cur.tipus === 'dal' || cur.tipus === 'rendkivuli' ? this.musicBus : this.voiceBus);
    this.aktiv = { s, cur, g, forras: [], p: 0 };
    // a lista elejét, ami már elszólt, átugorjuk
    while (this.aktiv.p < cur.ev.length && cur.ev[this.aktiv.p].t < offset - 0.02) this.aktiv.p++;
    if (cur.fajlBuf) { const src = c.createBufferSource(); src.buffer = cur.fajlBuf; src.connect(g); src.start(Math.max(this.now(), cur.kezd + offset), offset); this.aktiv.forras.push(src); }
    if (cur.hangok) this._hangokIndit(cur, offset, g);
    this.naplo.push([+(cur.kezd + offset).toFixed(2), s.a.id, cur.tipus, cur.cim || cur.szoveg || '', cur.reakcio || '']);
    this._felirat({ allomas: s.a, tipus: cur.tipus, beszelo: cur.beszelo, szoveg: cur.szoveg, cim: cur.cim, eloado: cur.eloado, helyorzo: cur.tipus === 'dal' && !cur.fajlBuf, reakcio: cur.reakcio });
    this.voiceTts.gain.setTargetAtTime(1, this.now(), 0.02);
    if (beszed && this.tts && !this._offline && !cur.hangok) this._ttsSzol(cur, offset);
  }
  _felirat(f) { this.felirat = f; if (this.onFelirat) try { this.onFelirat(f); } catch (e) { console.error(e); } }

  /** Ütemező: 25 ms-onként. */
  tick() {
    if (!this.ctx) return;
    const t = this.now();
    for (const s of this.st) this._halad(s, t);
    const h = this.st[this._idx];
    if (this._on && h.cur && !h.cur.megszakitva && (!this.aktiv || this.aktiv.cur !== h.cur) && t + LOOK >= h.cur.kezd) this._indit(h, Math.max(0, t - h.cur.kezd));
    const A = this.aktiv; if (!A || !this._on) return;
    const t1 = t + LOOK, cur = A.cur;
    while (A.p < cur.ev.length && cur.kezd + cur.ev[A.p].t < t1) {
      const e = cur.ev[A.p++], te = cur.kezd + e.t;
      if (te < t - 0.05) continue;
      this._szol(e, Math.max(te, t), A.g);
    }
  }

  // ── hangszerek ──
  _osc(type, f, t, d, dest, env) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.connect(g); g.connect(dest);
    env(g.gain, t, d); o.start(t); o.stop(t + d + 0.6); return o;
  }
  _burst(t, d, amp, dest, filt) {   // rövid, burkolt zajlöket (NEM hurok)
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this._zaj;
    let n = s; for (const [type, f, Q] of filt) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; n.connect(b); n = b; }
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.002); g.gain.setTargetAtTime(0, t + 0.004, d / 4);
    n.connect(g); g.connect(dest); s.start(t, this.R() * 0.8); s.stop(t + d + 0.05);
  }
  _szol(e, t, dest) {
    const c = this.ctx, pl = (gp, a, dk) => (p, t0, d) => { p.setValueAtTime(0, t0); p.linearRampToValueAtTime(gp, t0 + a); p.setTargetAtTime(0, t0 + a, dk ?? d / 3); };
    switch (e.i) {
      case 'kick': { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.9 * e.v, t); g.gain.setTargetAtTime(0, t + 0.01, 0.06); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.4); break; }
      case 'snare': this._burst(t, 0.12, 0.25 * e.v, dest, [['bandpass', 1900, 0.8]]); this._osc('triangle', 190, t, 0.08, dest, pl(0.25 * e.v, 0.002, 0.03)); break;
      case 'hat': this._burst(t, 0.035, 0.12 * e.v, dest, [['highpass', 7000, 0.7]]); break;
      case 'cin': this._burst(t, 2.2, 0.3 * e.v, dest, [['highpass', 4500, 0.5]]); break;
      case 'timp': { const o = c.createOscillator(), g = c.createGain(), f = mtof(e.m); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.15, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08); g.gain.setValueAtTime(0.7 * e.v, t); g.gain.setTargetAtTime(0, t + 0.01, 0.35); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 2); this._burst(t, 0.05, 0.12 * e.v, dest, [['lowpass', 900, 0.7]]); break; }
      case 'bass': this._osc('triangle', mtof(e.m), t, e.d, dest, e.lassu ? pl(0.55 * e.v, 0.06, e.d / 2) : pl(0.6 * e.v, 0.004, e.d / 3)); break;
      case 'stab': for (const m of e.ms) { const o = this._osc(e.fa ? 'triangle' : 'sawtooth', mtof(m), t, e.d, this._lpf(dest, e.fa ? 2400 : 1900), pl((e.fa ? 0.12 : 0.07) * e.v, 0.004, e.d / 2.5)); o.detune.value = (this.R() - 0.5) * 12; } break;
      case 'pluck': this._osc('triangle', mtof(e.m), t, 0.2, dest, pl(0.2 * e.v, 0.003, 0.07)); break;
      case 'lead': case 'hegedu': case 'kurt': {
        // szintis harmonika (lead), hegedű (fűrész + vibrato, lassabb indulás), kürt (fűrész, sötétebb, lassú indulás)
        const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = mtof(e.m);
        const typ = { lead: ['square', 'sawtooth'], hegedu: ['sawtooth', 'sawtooth'], kurt: ['sawtooth', 'triangle'] }[e.i];
        o.type = typ[0]; o2.type = typ[1]; o.frequency.value = f; o2.frequency.value = f; o2.detune.value = e.i === 'lead' ? 7 : 4;
        const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = e.i === 'hegedu' ? 5.8 : 5.2; lg.gain.value = f * (e.i === 'kurt' ? 0.004 : e.gyors ? 0.006 : 0.012);
        lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = { lead: 2600, hegedu: 3400, kurt: 1500 }[e.i]; lp.Q.value = e.i === 'kurt' ? 1.2 : 0.8;
        if (e.i === 'kurt') { lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1700, t + 0.08); }
        o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
        const amp = { lead: 0.16, hegedu: 0.15, kurt: 0.2 }[e.i] * e.v, at = e.i === 'lead' ? 0.008 : e.gyors ? 0.012 : 0.05;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + at); g.gain.setValueAtTime(amp * 0.85, t + Math.max(at, e.d - 0.03)); g.gain.setTargetAtTime(0, t + Math.max(at, e.d - 0.03), 0.03);
        for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + e.d + 0.3); }
        break;
      }
      case 'brass': for (const m of e.ms) { const o = this._osc('sawtooth', mtof(m), t, e.d, this._lpf(dest, 1300), (p, t0, d) => { p.setValueAtTime(0, t0); p.linearRampToValueAtTime(0.06 * e.v, t0 + 0.06); p.setValueAtTime(0.055 * e.v, t0 + d - 0.05); p.setTargetAtTime(0, t0 + d - 0.05, 0.08); }); o.detune.value = (this.R() - 0.5) * 10; } break;
      case 'cimb': { const f = mtof(e.m); this._osc('triangle', f, t, 0.5, dest, pl(0.14 * e.v, 0.002, 0.25)); this._osc('sine', f * 2.01, t, 0.3, dest, pl(0.05 * e.v, 0.002, 0.1)); break; }
      case 'pip': this._osc('sine', mtof(e.m), t, e.d, dest, (p, t0, d) => { p.setValueAtTime(0, t0); p.linearRampToValueAtTime(0.12, t0 + 0.005); p.setValueAtTime(0.12, t0 + d - 0.005); p.linearRampToValueAtTime(0, t0 + d); }); break;
      case 'sip': this._osc('sine', 1000, t, e.d, dest, (p, t0, d) => { p.setValueAtTime(0, t0); p.linearRampToValueAtTime(0.18, t0 + 0.006); p.setValueAtTime(0.18, t0 + d - 0.006); p.linearRampToValueAtTime(0, t0 + d); }); break;
      case 'csorg': for (const f of [440, 480]) this._osc('sine', f, t, e.d, dest, (p, t0, d) => { p.setValueAtTime(0, t0); p.linearRampToValueAtTime(0.08, t0 + 0.01); p.setValueAtTime(0.08, t0 + d - 0.01); p.linearRampToValueAtTime(0, t0 + d); }); break;
      case 'msh': this._burst(t, e.d, e.fajta === 'sz' ? 0.05 : 0.08, e.tel ? this._tel(dest) : dest, e.fajta === 'sz' ? [['highpass', 4200, 0.7]] : [['bandpass', 1500, 0.6]]); break;
      case 'szotag': {
        // glottális forrás (fűrész) → két formánsszűrő párhuzamosan → szótag-burkoló
        const o = c.createOscillator(), H = HANGOK[e.hang] || HANGOK.kolomper; o.type = 'sawtooth';
        o.frequency.setValueAtTime(e.f0 * 1.04, t); o.frequency.linearRampToValueAtTime(e.f0 * 0.96, t + e.d);
        const g = c.createGain(), amp = (e.hangsuly ? 0.32 : 0.25) * (H.f0 > 180 ? 1.1 : 1);
        for (const [f, q, k] of [[e.f1, 6, 1], [e.f2, 9, 0.55], [2700, 8, 0.2]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const bg = c.createGain(); bg.gain.value = k; o.connect(b); b.connect(bg); bg.connect(g); }
        g.connect(e.tel ? this._tel(dest) : dest);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + Math.min(0.03, e.d * 0.3)); g.gain.setValueAtTime(amp * 0.8, t + e.d * 0.7); g.gain.linearRampToValueAtTime(0, t + e.d);
        o.start(t); o.stop(t + e.d + 0.02);
        break;
      }
    }
  }
  /** Telefonvonal (betelefonáló): 400–3000 Hz, enyhén hangosabb közép. Elemenként egy szűrőpár, újrahasznosítva. */
  _tel(dest) {
    if (this._telCache?.dest === dest) return this._telCache.be;
    const c = this.ctx, h = c.createBiquadFilter(), l = c.createBiquadFilter(), p = c.createBiquadFilter();
    h.type = 'highpass'; h.frequency.value = 420; h.Q.value = 0.9; l.type = 'lowpass'; l.frequency.value = 2900; l.Q.value = 0.9; p.type = 'peaking'; p.frequency.value = 1500; p.gain.value = 5;
    h.connect(p); p.connect(l); l.connect(dest); this._telCache = { dest, be: h }; return h;
  }
  _lpf(dest, f) { const b = this.ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.7; b.connect(dest); return b; }
  _kattan(t) { this._burst(t, 0.012, 0.15, this.fxBus, [['bandpass', 2500, 1]]); }
  /** Állomásváltás: 0,3 s-os sercegés és sípolás, utána csend (nem marad zajpadló). */
  _serceg(t) {
    this._burst(t, 0.3, 0.22, this.fxBus, [['bandpass', 1800, 0.5]]);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(600, t + 0.25);
    g.gain.setValueAtTime(0.03, t); g.gain.linearRampToValueAtTime(0, t + 0.26); o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.3);
  }

  // ── gépi felolvasás (csak próbaoldal) ──
  _ttsSzol(cur, offset) {
    if (typeof speechSynthesis === 'undefined' || !cur.szoveg) return;
    const sz = cur.szoveg.replace(/\[sípszó\]/g, 'píp').replace(/Hallgató: /g, '').replace(/DJ Kolompér: |Miska a Túlpartról: /g, ''); if (offset > 1.5) return;   // közepébe nem olvasunk bele
    const u = new SpeechSynthesisUtterance(sz); u.lang = 'hu-HU';
    const v = speechSynthesis.getVoices().find(x => /^hu/i.test(x.lang)); if (v) u.voice = v;
    const H = HANGOK[cur.hang || this.allomas.djHang] || HANGOK.kolomper; u.rate = Math.min(1.4, H.tempo / 5.5); u.pitch = H.f0 > 180 ? 1.15 : 0.9;
    this.voiceTts.gain.setTargetAtTime(0, this.now(), 0.02);
    speechSynthesis.cancel(); setTimeout(() => speechSynthesis.speak(u), Math.max(0, ((cur.elo || 0) - offset) * 1000));
  }
  _ttsStop() { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }

  /** Jóváhagyott Suno-fájlok előtöltése (DALOK[].fajl). base: a game/ mappához képesti út. */
  async betolt(base = '') {
    if (!this._ensure()) return 0; this._bufok = this._bufok || {}; let n = 0;
    for (const d of DALOK) if (d.fajl && !this._bufok[d.fajl]) {
      try { const r = await fetch(base + d.fajl); this._bufok[d.fajl] = await this.ctx.decodeAudioData(await r.arrayBuffer()); n++; } catch (e) { console.warn('[radio] nem tölthető:', d.fajl, e); }
    }
    return n;
  }

  // ── mérés ──
  /**
   * Offline render és zajpadló-mérés. terv: { sec, allomas, valtasok:[[t, id]], esemenyek:[[t, evt]] }
   * Visszaad: szintek 50 ms-os ablakokban, a csendes szakaszok (elemek közti szünet, beszédszünet) szintje,
   * és a „folyamatos zajpadló" ítélete.
   */
  static async meres(terv = {}) {
    const sec = terv.sec ?? 90, sr = 48000;
    const c = new OfflineAudioContext(1, Math.ceil(sec * sr), sr);
    const R = new Radio({ ctx: c, seed: terv.seed ?? 7, hely: terv.hely || 'konyha' });
    R._virt = 0.05; R.be(terv.allomas || 'szilvas');
    const valt = (terv.valtasok || []).slice(), esem = (terv.esemenyek || []).slice();
    for (let t = 0.05; t < sec - 0.3; t += 0.025) {
      R._virt = t;
      while (valt.length && valt[0][0] <= t) R.valt(valt.shift()[1]);
      while (esem.length && esem[0][0] <= t) R.esemeny(esem.shift()[1]);
      R.tick();
    }
    const buf = await c.startRendering(), x = buf.getChannelData(0);
    const W = Math.round(0.05 * sr), ab = [];
    let csucs = 0, osszeg = 0;
    for (let i = 0; i + W <= x.length; i += W) { let s = 0; for (let k = i; k < i + W; k++) { s += x[k] * x[k]; const a = Math.abs(x[k]); if (a > csucs) csucs = a; } osszeg += s; ab.push(10 * Math.log10(s / W + 1e-20)); }
    const rendez = ab.slice().sort((a, b) => a - b), pc = q => rendez[Math.floor(q * (rendez.length - 1))];
    // a csendes szakaszok: minden ablak, amely a hangos ablakok szintje alatt 40 dB-lel van
    const hangos = ab.filter(v => v > -60), atlag = 10 * Math.log10(osszeg / x.length + 1e-20);
    const csendes = ab.filter(v => v < atlag - 40);
    // folyamatos zajpadló: van-e olyan 3 s-os szakasz, amelyben egyetlen ablak sem megy -70 dBFS alá,
    // MIKÖZBEN beszéd szól (a beszédnek szótag- és szóközei vannak — ha ott sincs csend, ott zajágy van)
    return {
      sec, rms_dBFS: +atlag.toFixed(1), csucs_dBFS: +(20 * Math.log10(csucs + 1e-20)).toFixed(1),
      ablak_p5: +pc(0.05).toFixed(1), ablak_p50: +pc(0.5).toFixed(1), ablak_p95: +pc(0.95).toFixed(1),
      csendes_ablakok: csendes.length, csendes_max_dBFS: csendes.length ? +Math.max(...csendes).toFixed(1) : null,
      digitalis_csend_aranya: +(ab.filter(v => v < -100).length / ab.length).toFixed(3),
      hangos_ablakok: hangos.length, naplo: R.naplo, _x: terv.mintaVissza ? x : undefined,
      // elemenként: RMS és a legcsendesebb 50 ms. Folyamatos zajágy esetén a beszéd szóközei sem mennének
      // a zajszint alá; így a beszédelemek legcsendesebb ablaka a zajpadló felső becslése.
      elemek: R.naplo.map((n, k) => {
        const t0 = n[0], t1 = k + 1 < R.naplo.length ? R.naplo[k + 1][0] : sec, i0 = Math.ceil(t0 / 0.05) + 1, i1 = Math.floor(t1 / 0.05) - 1;
        const sz = ab.slice(i0, Math.max(i0 + 1, i1)); let e = 0; for (const v of sz) e += Math.pow(10, v / 10);
        const hangosA = sz.filter(v => v > -60); let eh = 0; for (const v of hangosA) eh += Math.pow(10, v / 10);
        return { t: t0, allomas: n[1], tipus: n[2], rms: +(10 * Math.log10(e / Math.max(1, sz.length) + 1e-20)).toFixed(1), rms_hangos: +(10 * Math.log10(eh / Math.max(1, hangosA.length) + 1e-20)).toFixed(1), legcsendesebb: +Math.min(...sz).toFixed(1) };
      }),
    };
  }
}

export default Radio;
