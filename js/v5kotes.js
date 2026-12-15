// Kisüsti v5 — integráció: a UI v5 (körmenü, leltár, receptfüzet) a sim VALÓDI leltár- és crafting-API-ján fut
// (SIM-API.md „v5”), nem a ui/minta-adat.js-en. Az integrációs menet fájlja (TERV-v5: közös fájlok bekötése).
//
//   const K = new V5Kotes(J);                       // J.E a mindenkori Empire (vagy a coop tükre)
//   new UI(E, { v5: { ...K.uiOpciok(), kezbe, onIdo } });
//   K.csatol(ui.v5); K.tick(dt) frame-enként; K.hol(...) a játékos helyéből
//
// Döntések (SIM-API a döntő, ahol a BEKOTES-ek eltérnek):
// - A táska = a sim 'nalad' helye (10 rekesz, 25 kg). A láda = az aktív jármű csomagtartója vagy a saját ingatlan kamrája.
// - A tárgykatalógus a sim TARGYAK-ja; a UI-alakot (kat, ikon, kezbe, leírás) itt képezzük, az id-k a sim id-jei.
// - A pálinka a simben tétel, nem tárgy: a táskában literrel látszik, kézbe vehető (üveg), de rekeszek közt nem mozgatható
//   (a régi carry/store/hide útja, interakcio.js). A telefon és a kulcscsomó felszerelés: mindig a zsebben, súlytalan.
// - A crafting a sim craft()-ja: az anyag a simben fogy, állomáson a termék a játékidő végén jön (esemény: 'craft').
//   A nyomva tartás valós ideje rövid (0,6–3 mp), a játékidőt a sim lépteti.
import { TARGYAK as ST, ALLOMASOK as SA, RECEPTEK as SR, HATOSAGOK as SH, HELYSZINEK, PALINKA_SULY } from '../data/gazdasag.js';
import { PROPERTIES } from '../data/regions.js';
import { UTALVANY } from '../data/tortenet.js';
import { ikonRegisztral } from './ui/v5/targyikonok.js';
import { kg as kgSz } from './ui/v5/leltar.js';
import { kozeliPiac } from './ui/v5/birodalomNezet.js';
import { sor, cetli, hirmondo, sorHossz, TH } from './tortenet/kozos.js';
import { katalogusBejegyzesek, CSINY_IDK } from './csiny/eszkozok.js';   // csínytevő-eszközök (js/csiny/)
import { katalogusBejegyzesek as fegyverKatalogus, FEGYVER_IDK } from './fegyver/adat.js';   // fegyverek (js/fegyver/): csak a megszerzett van nálad
/** A fegyver-modul (J.fegyver) — a katalógus `mindig` gettere ezen át kérdezi, megszerezted-e (v5kotes.csatol előtt is biztonságos). */
let fegyverRef = null;
export function fegyverKot(fg) { fegyverRef = fg; }

/** Hangolható értékek. */
export const K5 = {
  frissites: 0.4,        // mp: a leltár és a receptek frissítése a simből (nyitott és zárt UI-nál is: gyorssáv, kézben)
  tartasMin: 0.6,        // mp: a crafting nyomva tartása legalább
  tartasMax: 3,          // mp: legfeljebb (a játékperc / 60 a kettő között)
  ingatlanTav: 35,       // m: ennyin belül „a tanyán vagy” (kamra, munkaállomások)
  kocsmaTav: 14,         // m: a kocsma pultja
  erdoTav: 40,           // m: a vágás helye az „állami” erdőben
  ladaSor: 6,            // a láda rácsa ennyi oszlop; a kg-alapú helyek (rejtek, rekesz) ennyi üres cellával nőnek
  piacTav: 9,            // m: ennyin belül nyílik E-re a bolt / vevőkör (sim/BEKOTES 4.: ≤ 6 m a pult, +3 m a felület kényelme)
};

// ------------------------------------------------------------ ikonok a sim tárgyaihoz (48×48 vonalrajz, a UI stílusában)
const UJ_IKON = {
  kanna: `<path class="a" d="M12 14h20l6 6v22a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2z"/><path d="M12 14h20l6 6v22a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2zM17 14V9h10v5M38 20l5-6 2 2-5 6M18 25l12 13M30 25L18 38"/>`,
  papir: `<path class="a" d="M10 12h26v30H10z"/><path d="M10 12h26v30H10zM14 8h26v30M15 20h15M15 25h15M15 30h10"/>`,
  irat: `<path class="a" d="M12 5h18l8 8v30H12z"/><path d="M12 5h18l8 8v30H12zM30 5v8h8M17 18h12M17 23h16M17 28h10"/><circle cx="30" cy="36" r="4.5"/><path d="M27.5 36h5"/>`,
  pecset: `<path class="a" d="M10 33h28v6H10z"/><path d="M10 33h28v6H10zM14 33v-5h20v5M20 28v-9M28 28v-9M8 44h32"/><circle cx="24" cy="12" r="7"/>`,
  hordo: `<path class="a" d="M14 8h20c3 6 3 26 0 32H14c-3-6-3-26 0-32z"/><path d="M14 8h20c3 6 3 26 0 32H14c-3-6-3-26 0-32zM11.6 17h24.8M11.6 31h24.8M24 4v4M21 4h6"/>`,
  textil: `<path class="a" d="M8 10h32v26H8z"/><path d="M8 10h32v26H8zM16 10v26M24 10v26M32 10v26M8 18.5h32M8 27h32M10 36l-1 4M16 36l1 4M22 36l-1 4M28 36l1 4M34 36l-1 4"/>`,
  motorfuresz: `<path class="a" d="M5 21h17v15H5z"/><path d="M5 21h17v15H5zM22 24h17a4.5 4.5 0 0 1 0 9H22M8 21v-5h9l2.5 5M26 28.5h12M9 36v4h8v-4"/>`,
  korso: `<path class="a" d="M11 13h21v29H11z"/><path d="M11 13h21v29H11zM32 18h4a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-4M16 18v19M21.5 18v19M27 18v19"/><path d="M10 13c0-4 4-6 8-4 2-3 7-3 9 0 3-2 7 0 6 4"/>`,
  feles: `<path class="a" d="M15 9h18l-3 33H18z"/><path d="M15 9h18l-3 33H18zM16.4 22h15.2"/>`,
  dosszie: `<path class="a" d="M13 5h25v37H13z"/><path d="M13 5h25v37H13zM9 10h7M9 16h7M9 22h7M9 28h7M9 34h7M20 15h13M20 20h13M20 25h8"/>`,
  foto: `<path class="a" d="M7 11h34v27H7z"/><path d="M7 11h34v27H7zM7 32l9-9 7 7 5-5 13 10"/><circle cx="31" cy="19" r="3"/>`,
  utalvany: `<path class="a" d="M6 14h36v8a3 3 0 0 0 0 6v8H6v-8a3 3 0 0 0 0-6z"/><path d="M6 14h36v8a3 3 0 0 0 0 6v8H6v-8a3 3 0 0 0 0-6zM31 14v3.5M31 20.5v3M31 27v3M31 33v3M11 21h14M11 27h9"/>`,
  cigidoboz: `<path class="a" d="M14 10h20v32H14z"/><path d="M14 10h20v32H14zM14 18h20M18 10V6h4v4M23 10V5h4v5"/>`,
};
for (const [k, v] of Object.entries(UJ_IKON)) ikonRegisztral(k, v);

/** sim tárgy-id → ikon (a meglévő UI-ikonok és a fentiek). */
const IKON = {
  karton_cigi: 'cigaretta', doboz_cigi: 'cigidoboz', deszka: 'deszka', csavar: 'szog', rejtett_rekesz: 'rejtekdoboz', benzin: 'kanna',
  motorfuresz: 'motorfuresz', ronk: 'ronk', kaloda: 'tuzifa', szallitolevel: 'irat', papir: 'papir', pecset: 'pecset',
  lekvar_vodor: 'cefre', akacmez_kanna: 'mez', cukorszirup: 'cukor', befottes_uveg: 'befotes', bio_cimke: 'biomatrica', kockas_textil: 'textil',
  bio_lekvar: 'lekvar', tiszta_mez: 'mez', hazi_mez: 'mez', sor_hordo: 'hordo', korso: 'korso', feles: 'feles',
  arajanlat: 'irat', fotodok: 'foto', dosszie: 'dosszie', utalvany: 'utalvany', palinka: 'szilvapalinka', telefon: 'telefon', kulcs: 'kulcs_kombi',
};
/** UI tárgy-id → a kezek (B menet) tárgya. Ami nincs itt, az nem vehető kézbe (nincs jó 3D-modellje). */
export const KEZBE = { telefon: 'telefon', kulcs: 'kulcs', palinka: 'uveg', feles: 'pohar', korso: 'pohar' };
for (const id of CSINY_IDK) KEZBE[id] = id;
for (const id of FEGYVER_IDK) KEZBE[id] = id;   // a fegyverek kezek-id-je azonos   // a csíny-eszközök kezek-id-je azonos
const FELSZERELES = ['telefon', 'kulcs'];
/** a sim üzletág-id → a UI cetlijének üzlet-kulcsa */
const UZLET = { palinka: 'palinka', lekvar: 'lekvar', fa: 'tuzifa', cigi: 'cigi' };

function leirasa(id, t) {
  if (id === 'utalvany') return UTALVANY.targy;
  const s = [];
  if (t.tiltott === 'cigi') s.push('A határőr és a rendőr elveszi, ha húsz doboznál többet lát.');
  if (t.tiltott === 'fa') s.push('Szállítólevél nélkül a rendőr elkobozza.');
  if (t.hamis) s.push('Az élelmiszer-ellenőr bírságol érte.');
  if (t.ar) s.push(`Boltban: ${t.ar.toLocaleString('hu-HU')} Ft.`);
  if (t.eladhato === false) s.push('Nem eladó.');
  return s.join(' ');
}

/** A UI katalógusa: a sim tárgyai + a pálinka-tétel + a felszerelés. */
export function katalogus() {
  const T = {};
  for (const [id, t] of Object.entries(ST)) {
    T[id] = { nev: t.nev, kat: KEZBE[id] ? 'ital' : t.kat, suly: t.suly, halom: t.halom, ikon: IKON[id] || id, leiras: leirasa(id, t), kezbe: !!KEZBE[id], uzlet: UZLET[SR[id]?.uzletag] };
  }
  T.palinka = { nev: 'Pálinka (liter)', kat: 'ital', suly: PALINKA_SULY, halom: 1, ikon: IKON.palinka, kezbe: true, uzlet: 'palinka',
    leiras: 'Üvegben, demizsonban. A kamránál és a rejteknél pakolod (E); kézbe veheted.' };
  T.telefon = { nev: 'Telefon', kat: 'zseb', suly: 0, halom: 1, ikon: 'telefon', kezbe: true, leiras: 'Rendelések, üzenetek, térkép. F-fel is nyílik.' };
  T.kulcs = { nev: 'Kulcscsomó', kat: 'zseb', suly: 0, halom: 1, ikon: IKON.kulcs, kezbe: true, leiras: 'A tanya, a pajta és minden, amibe beülsz.' };
  Object.assign(T, katalogusBejegyzesek());   // csíny: mindig nálad (mindig: true), a táskában nem foglal helyet
  Object.assign(T, fegyverKatalogus(id => !!fegyverRef?.nalad(id)));   // fegyver: nálad, ha megszerezted (getter, E.s.fegyver)
  return T;
}
/** A körmenü lapjai csak a kézbe vehető kategóriák (felsorolható kulcsok); a többi a leltár cetlijének kell (nem felsorolható). */
export function kategoriak() {
  const KAT = { zseb: { nev: 'Zseb', ikon: 'telefon' }, ital: { nev: 'Ital', ikon: 'szilvapalinka' }, csiny: { nev: 'Csíny', ikon: 'cs_csuzli' }, fegyver: { nev: 'Fegyver', ikon: 'fg_zsuzsi' } };
  for (const [k, v] of Object.entries({ eszkoz: ['Eszköz', 'motorfuresz'], alapanyag: ['Alapanyag', 'deszka'], termek: ['Termék', 'lekvar'], irat: ['Irat', 'irat'] }))
    Object.defineProperty(KAT, k, { value: { nev: v[0], ikon: v[1] }, enumerable: false });
  return KAT;
}

// ------------------------------------------------------------ tároló a sim egy helyén (a v5/leltar.js Tarolo felülete)
export class SimTarolo {
  /** hely: 'nalad' | 'jarmu' | 'prop:<id>' | … (a sim kulcsa); o: {nev, alcim, elol: felszerelés-id-k} */
  constructor(kotes, hely, o = {}) {
    this.k = kotes; this.hely = hely; this.T = kotes.T;
    this.nevAlap = o.nev || null; this.alcim = o.alcim || ''; this.oszlop = K5.ladaSor;
    this.elol = o.elol || [];
    this.figyelok = new Set();
    this._lay = []; this._hint = null; this._sig = '';
    this.l = null;
    this.frissit();
  }
  get nev() { return this.nevAlap || this.l?.nev || this.hely; }
  get rekeszek() { return this._lay; }
  set rekeszek(v) { this._lay = v; }
  on(f) { this.figyelok.add(f); return () => this.figyelok.delete(f); }
  _jelez(e = { type: 'valtozas' }) { for (const f of this.figyelok) f(e); }
  targy(id) { return this.T[id]; }
  get elerheto() { return !!this.l?.elerheto; }
  get kgAlapu() { return /^(rejtek|rekesz):/.test(this.l?.hely || this.hely); }

  /** A sim mostani állapota → rekeszek, a játékos elrendezését megtartva (a sim halmonként ad, sorrend nélkül). */
  frissit() {
    const E = this.k.E();
    let l = null;
    try { l = E?.leltar ? E.leltar(this.hely) : null; } catch (e) { l = null; }
    if (!l && E?.state?.leltar && this.hely === 'nalad') l = E.state.leltar.nalad;   // coop-tükör: csak olvasás
    this.l = l;
    this.maxSuly = l ? l.kg : 0;
    const cel = new Map();
    for (const r of l?.rekeszek || []) {
      const key = r.tetel ? 'palinka:' + r.tetel : r.targy;
      const c = cel.get(key);
      if (c) c.db += r.db; else cel.set(key, { id: r.targy, db: r.db, tetel: r.tetel || null });
    }
    const hasznalt = [...cel.values()].reduce((n, c) => n + (c.tetel ? 1 : Math.ceil(c.db / (this.T[c.id]?.halom || 1) - 1e-9)), 0);
    const nf = this.elol.length;
    const cellak = !l ? 0 : this.kgAlapu || l.rekesz > 24 ? Math.ceil(Math.max(K5.ladaSor * 2, hasznalt + K5.ladaSor) / K5.ladaSor) * K5.ladaSor : l.rekesz;
    const n = nf + cellak;
    const uj = Array(n).fill(null);
    this.elol.forEach((id, i) => { uj[i] = { id, db: 1, fix: true, key: id }; });
    const marad = new Map([...cel].map(([k, c]) => [k, c.db]));
    const hal = id => this.T[id]?.halom || 1;
    const tesz = (i, key, db) => { const c = cel.get(key); uj[i] = { id: c.id, db: Math.round(db * 100) / 100, tetel: c.tetel, key }; marad.set(key, (marad.get(key) || 0) - db); };
    // 1. a régi helyén marad, ami megvan (a felezett halmok is)
    this._lay.forEach((r, i) => {
      if (!r || r.fix || i < nf || i >= n) return;
      const m = marad.get(r.key) || 0; if (m <= 1e-9) return;
      tesz(i, r.key, r.tetel ? m : Math.min(m, r.db));
    });
    // 2. az áthúzott halom oda kerül, ahová tették
    const h = this._hint; this._hint = null;
    if (h && h.j >= nf && h.j < n && (marad.get(h.key) || 0) > 1e-9) {
      const c = cel.get(h.key);
      if (!uj[h.j]) tesz(h.j, h.key, c.tetel ? marad.get(h.key) : Math.min(marad.get(h.key), hal(c.id)));
      else if (uj[h.j].key === h.key && !c.tetel) { const k = Math.min(marad.get(h.key), hal(c.id) - uj[h.j].db); if (k > 0) { uj[h.j].db += k; marad.set(h.key, marad.get(h.key) - k); } }
    }
    // 3. a meglévő halmok feltöltése, aztán új rekeszek
    for (const r of uj) if (r && !r.fix && !r.tetel) { const m = marad.get(r.key) || 0; const k = Math.min(m, hal(r.id) - r.db); if (k > 1e-9) { r.db += k; marad.set(r.key, m - k); } }
    for (const [key, m0] of marad) {
      let m = m0; const c = cel.get(key);
      for (let i = nf; m > 1e-9; i++) {
        if (i >= uj.length) uj.push(null);
        if (uj[i]) continue;
        const db = c.tetel ? m : Math.min(m, hal(c.id)); tesz(i, key, db); m -= db;
      }
    }
    this._lay = uj;
    const sig = uj.map(r => r ? r.key + '×' + r.db : '-').join('|') + '/' + (l?.foglaltKg ?? '') + '/' + (l?.elerheto ?? '');
    const valt = sig !== this._sig; this._sig = sig;
    if (valt) this._jelez();
    return valt;
  }
  suly() { return this.l?.foglaltKg || 0; }
  hany(id) { let n = 0; for (const r of this._lay) if (r?.id === id) n += r.db; return n; }
  szabad() { return this._lay.filter(r => !r).length; }
  /** Hány darab fér még be a simben (súly + rekesz + halom). */
  ferMeg(id) {
    const t = ST[id], l = this.l; if (!t || !l || !l.elerheto) return 0;
    const kgSzabad = l.kg - l.foglaltKg;
    const sulyra = t.suly > 0 ? Math.floor(kgSzabad / t.suly + 1e-9) : Infinity;
    if (this.kgAlapu) return Math.max(0, sulyra === Infinity ? 999 : sulyra);
    const van = (l.rekeszek || []).filter(r => r.targy === id).reduce((n, r) => n + r.db, 0);
    const resz = Math.ceil(van / t.halom - 1e-9) * t.halom - van;
    const helyre = resz + Math.max(0, l.rekesz - l.foglaltRekesz) * t.halom;
    return Math.max(0, Math.min(sulyra, helyre));
  }
  betesz(id, db = 1) { return { ok: false, maradt: db, hiba: 'A sim leltárába csak vásárlás, crafting vagy mozgatás tesz.' }; }
  kivesz() { return { ok: false, hiba: 'A sim leltárából csak mozgatás vagy crafting vesz ki.' }; }
  _miertNem(id) {
    const t = ST[id], l = this.l;
    if (!l?.elerheto) return `Nem elérhető: ${this.nev}`;
    if (t && l.foglaltKg + t.suly > l.kg + 1e-9) return `Túl nehéz: ${kgSz(l.foglaltKg + t.suly)} / ${kgSz(l.kg)}`;
    return `Nincs hely: ${this.nev}`;
  }
}

const hiba = h => ({ ok: false, hiba: h });
const FIX_HIBA = 'A telefon és a kulcscsomó a zsebedben marad.';
const PALINKA_HIBA = 'A pálinkát a kamránál és a rejteknél pakolod (E), literre.';

// ------------------------------------------------------------ a kötés
export class V5Kotes {
  constructor(J) {
    this.J = J;
    this.E = () => J.E;
    this.T = katalogus();
    this.KAT = kategoriak();
    this.taska = new SimTarolo(this, 'nalad', { nev: 'Táska', alcim: 'vászon, kétszer foltozott', elol: FELSZERELES });
    this.ladak = {};
    this.R = {}; this.ALL = { kez: { nev: SA.kezben.nev, hol: 'bárhol' } };
    this._sor = {}; this._szSor = [];
    this.itt = new Set(['kez']); this.ittKulcs = { kez: 'kezben' }; this.ittProp = null;
    this._t = 0;
    this.v5 = null;
    this.receptekFrissit();
  }
  /** A UI v5 opciói (a kezbe és az onIdo a jatek.js-é). */
  uiOpciok() {
    const self = this;
    return {
      targyak: this.T, kategoriak: this.KAT, receptek: this.R, allomasok: this.ALL, taska: this.taska,
      E: () => self.E(), frissit: () => self.frissit(),
      muveletek: {
        mozgat: (A, i, B, j, db) => self.mozgat(A, i, B, j, db),
        atrak: (A, i, B) => self.atrak(A, i, B),
        receptAllapot: (R, t, a) => self.receptAllapot(R),
        elkeszit: (R, t, a, szaraz) => self.elkeszit(R, szaraz),
      },
    };
  }
  csatol(v5) {
    this.v5 = v5;
    v5.gyorssav = ['telefon', 'kulcs', null, null, null, null];
    // I: ha láda van a közelben (csomagtartó, kamra), kétíves leltár nyílik
    const eredeti = v5.nyitLeltar.bind(v5);
    v5.nyitLeltar = () => { this.frissit(); return v5.kozeliLada?.elerheto ? v5.nyitLada(v5.kozeliLada) : eredeti(); };
    const nyitCraft = v5.nyitCraft.bind(v5);
    v5.nyitCraft = a => { this.frissit(); return nyitCraft(a); };
    const korNyit = v5.kor.nyit.bind(v5.kor);
    v5.kor.nyit = () => { this.frissit(); return korNyit(); };
    this.frissit();
  }
  /** E a helyszínen, ha nincs más célpont: a bolt / vevőkör felülete. true → megnyílt. */
  piacNyit() { if (!this.piacItt || !this.v5) return false; this.v5.nyitPiac(this.piacItt); return true; }
  /** A HUD felirata a helyszínen (az interakció szövegének alakjában). */
  piacSzoveg() { return this.piacItt ? `[E] Piac: ${this.piacItt.cim} · [B] birodalom` : ''; }

  // ------------------------------------------------------------ küldetésszálak (sim: 'szal' események)
  /** A szál sorai feliratként, sorban (nagyapa cetlije cetliként); zárás: Hírmondó; döntés: a döntés-lap. */
  esemeny(e) {
    if (e.type !== 'szal') return;
    if (e.fazis === 'polgi') {
      if (e.forma === 'plakat') hirmondo(`Új plakát a buszmegállóban: „${e.szoveg}”`);
      else if (e.forma === 'beszed') this._sorok([{ ki: 'polgi', szoveg: e.szoveg }]);
      return;
    }
    if (e.fazis === 'nyit') { this.v5?.ui.hud.naplo(`Új küldetésszál: ${e.cim}`); return; }
    if (e.fazis === 'lepes') { this._sorok(e.sorok); if (e.cel) this.v5?.ui.hud.naplo(`${e.cim}: ${e.cel}`); return; }
    if (e.fazis === 'kesz') { this._sorok(e.sorok); return; }
    if (e.fazis === 'dontes') { this._utana(() => this.v5?.nyitDontes(e)); return; }
    if (e.fazis === 'zaras') { this._sorok(e.sorok); this._utana(() => e.hirmondo && hirmondo(e.hirmondo)); }
  }
  _sorok(sorok = []) {
    for (const s of sorok) this._szSor.push(s);
    if (!this._sorT) this._kovSor();
  }
  _utana(f) { if (this._sorT) (this._utan ??= []).push(f); else f(); }
  _kovSor() {
    const s = this._szSor.shift();
    if (!s) { this._sorT = null; const u = this._utan || []; this._utan = []; for (const f of u) f(); return; }
    const mp = sorHossz(s.szoveg, s.tipus === 'cetli' ? null : s.ki);
    if (s.tipus === 'cetli' || s.ki === 'nagyapa') cetli(s.szoveg, mp + 1, { alairas: '— nagyapa' }); else sor(s.ki, s.szoveg, mp);
    this._sorT = setTimeout(() => this._kovSor(), (mp + TH.sorKoz) * 1000);
  }
  lada(hely, nev, alcim) { return (this.ladak[hely] ??= new SimTarolo(this, hely, { nev, alcim })); }

  /** A játékos helye → munkaállomások és láda (frame-enként hívható, olcsó). */
  hol({ pos, jarmuben }) {
    const E = this.E(); if (!E?.allomasok || !this.v5) return;
    const S = E.state;
    const itt = new Set(['kez']), kulcs = { kez: 'kezben' };
    let prop = null;
    for (const p of PROPERTIES) {
      if (!S.ingatlanok?.find(x => x.id === p.id)?.owned && !E.s?.props?.[p.id]?.owned) continue;
      const a = this.J.V.anchors[p.id]?.position; if (!a) continue;
      if (Math.hypot(pos.x - a.x, pos.z - a.z) < K5.ingatlanTav) { prop = p; break; }
    }
    for (const a of this._allomasok || []) {
      if (a.kulcs === 'kezben') continue;
      const tip = a.tipus;
      if (prop && a.hely === 'prop:' + prop.id) { itt.add(tip); kulcs[tip] = a.kulcs; }
      if (tip === 'pult' && dist(pos, HELYSZINEK.kocsma.pos) < K5.kocsmaTav) { itt.add(tip); kulcs[tip] = a.kulcs; }
      if (tip === 'erdo' && dist(pos, HELYSZINEK.erdo.pos) < K5.erdoTav) { itt.add(tip); kulcs[tip] = a.kulcs; }
    }
    this.itt = itt; this.ittKulcs = kulcs; this.ittProp = prop;
    this.piacItt = jarmuben ? null : kozeliPiac(pos, K5.piacTav);
    let lada = null;
    if (jarmuben && E.s?.jarmu && E.s.jarmu !== 'gyalog') lada = this.lada('jarmu', null, 'a csomagtartó');
    else if (prop) lada = this.lada('prop:' + prop.id, null, 'a kamra polcai');
    const elso = [...itt].find(x => x !== 'kez') || 'kez';
    this.v5.hol({ allomas: elso, lada });
  }

  /** A sim → UI: leltár (táska, láda), receptek, állomások. Ha változott, a nyitott felületek újrarajzolnak. */
  frissit() {
    let valt = this.taska.frissit();
    for (const t of Object.values(this.ladak)) valt = t.frissit() || valt;
    valt = this.receptekFrissit() || valt;
    if (valt && this.v5) this.v5.valtozott();
    return valt;
  }
  tick(dt) { this._t += dt; if (this._t >= K5.frissites) { this._t = 0; this.frissit(); } }

  receptekFrissit() {
    const E = this.E();
    if (!E?.receptek) return false;
    let sorok, all;
    try { sorok = E.receptek(); all = E.allomasok(); } catch (e) { return false; }
    this._allomasok = all;
    this._sor = Object.fromEntries(sorok.map(s => [s.id, s]));
    const R = {}, ALL = { kez: { nev: SA.kezben.nev, hol: 'bárhol, ami nálad van' } };
    for (const s of sorok) {
      if (!s.nyitva) continue;
      const fa = s.allomas === 'kezben' ? 'kez' : s.allomas;
      const r = SR[s.id];
      const g = r.gyanu ? ` Felfigyel rá: ${SH[r.gyanu.hatosag]?.nev || r.gyanu.hatosag}.` : '';
      R[s.id] = { id: s.id, nev: s.nev, uzlet: UZLET[s.uzletag], allomas: fa,
        be: [...s.be.map(b => [b.targy, b.db]), ...(s.palinkaL ? [['palinka', s.palinkaL]] : [])],
        ki: [s.ki[0].targy, s.ki[0].db], ido: Math.round(Math.min(K5.tartasMax, Math.max(K5.tartasMin, s.ido / 60)) * 10) / 10,
        eszkoz: s.kell[0]?.targy, jatekperc: s.ido, alapLeiras: `${s.ido} játékperc.${g}` };
      if (fa !== 'kez' && !ALL[fa]) ALL[fa] = { nev: SA[fa].nev, hol: this._holSzoveg(fa, all) };
    }
    const sig = Object.keys(R).join() + '/' + Object.keys(ALL).join() + '/' + Object.values(ALL).map(a => a.hol).join();
    const valt = sig !== this._rsig; this._rsig = sig;
    if (valt) {
      // a UI a saját példányain dolgozik: helyben cseréljük a tartalmat (a referencia marad)
      for (const k of Object.keys(this.R)) delete this.R[k];
      Object.assign(this.R, R);
      for (const k of Object.keys(this.ALL)) delete this.ALL[k];
      Object.assign(this.ALL, ALL);
    }
    return valt;
  }
  _holSzoveg(tipus, all) {
    const a = all.find(x => x.tipus === tipus);
    if (tipus === 'erdo') return HELYSZINEK.erdo.nev;
    if (tipus === 'pult') return HELYSZINEK.kocsma.nev + ', a pult mögött';
    if (!a) return 'még nincs megépítve';
    const p = PROPERTIES.find(x => 'prop:' + x.id === a.hely);
    return p ? p.name || p.nev || p.id : a.hely;
  }

  // ------------------------------------------------------------ műveletek (a UI ezeket hívja a saját modellje helyett)
  mozgat(A, i, B, j, db) {
    const r = A.rekeszek[i]; if (!r) return hiba('Üres rekesz');
    if (A === B) return this._atrendez(A, i, j, db);
    if (r.fix) return hiba(FIX_HIBA);
    if (r.tetel) return hiba(PALINKA_HIBA);
    const E = this.E(), cel = B.rekeszek[j];
    if (cel && cel.key !== r.key) {
      if (cel.fix) return hiba(FIX_HIBA);
      if (cel.tetel) return hiba(PALINKA_HIBA);
      if (db != null && db < r.db) return hiba('Ide csak üres vagy azonos rekeszbe tehetsz részt');
      const a = E.mozgat(r.id, r.db, A.hely, B.hely); if (!a.ok) return hiba(a.hiba);
      const b = E.mozgat(cel.id, cel.db, B.hely, A.hely);
      if (!b.ok) { E.mozgat(r.id, r.db, B.hely, A.hely); return hiba(b.hiba); }
      A._hint = { key: cel.key, j: i }; B._hint = { key: r.key, j };
      this.frissit();
      return { ok: true, csere: true };
    }
    const n = Math.min(db ?? r.db, r.db);
    let fer = B.ferMeg(r.id);
    if (cel) fer = Math.min(fer, (this.T[r.id].halom || 1) - cel.db);
    const k = Math.min(n, fer);
    if (k <= 0) return hiba(cel ? `Ez a halom tele (${this.T[r.id].halom} db)` : B._miertNem(r.id));
    const res = E.mozgat(r.id, k, A.hely, B.hely); if (!res.ok) return hiba(res.hiba);
    B._hint = { key: r.key, j };
    this.frissit();
    return { ok: true, db: k, reszben: k < n };
  }
  /** Egy tárolón belül: csak az elrendezés változik (a sim nem tárol sorrendet). */
  _atrendez(A, i, j, db) {
    if (i === j) return { ok: true };
    const L = A.rekeszek, r = L[i], cel = L[j];
    if (r.fix || cel?.fix) return hiba(FIX_HIBA);
    const n = Math.min(db ?? r.db, r.db), hal = this.T[r.id].halom || 1;
    if (!cel) { if (r.tetel && n < r.db) return hiba(PALINKA_HIBA); L[j] = { ...r, db: n }; r.db -= n; if (r.db <= 1e-9) L[i] = null; }
    else if (cel.key === r.key && !r.tetel) { const k = Math.min(n, hal - cel.db); if (k <= 0) return hiba(`Ez a halom tele (${hal} db)`); cel.db += k; r.db -= k; if (r.db <= 1e-9) L[i] = null; }
    else { if (n < r.db) return hiba('Ide csak üres vagy azonos rekeszbe tehetsz részt'); L[i] = cel; L[j] = r; return { ok: true, csere: true }; }
    return { ok: true };
  }
  atrak(A, i, B) {
    const r = A.rekeszek[i]; if (!r) return hiba('Üres rekesz');
    if (r.fix) return hiba(FIX_HIBA);
    if (r.tetel) return hiba(PALINKA_HIBA);
    const k = Math.min(r.db, B.ferMeg(r.id));
    if (k <= 0) return hiba(B._miertNem(r.id));
    const res = this.E().mozgat(r.id, k, A.hely, B.hely); if (!res.ok) return hiba(res.hiba);
    this.frissit();
    return { ok: true, db: k, reszben: k < r.db };
  }
  receptAllapot(R) {
    const s = this._sor[R.id];
    const joHely = R.allomas === 'kez' || this.itt.has(R.allomas);
    if (!s) return { sorok: [], eszkozVan: false, joHely, hianyzik: true, mehet: false, hanyszor: 0 };
    const sorok = s.be.map(b => ({ id: b.targy, db: b.db, van: b.van, hiany: Math.max(0, b.db - b.van) }));
    if (s.palinkaL) { const nincs = s.hiany.some(h => /pálinka/.test(h)); sorok.push({ id: 'palinka', db: s.palinkaL, van: nincs ? 0 : s.palinkaL, hiany: nincs ? s.palinkaL : 0 }); }
    const eszkozVan = !s.hiany.some(h => h.startsWith('eszköz:'));
    const masHiany = s.hiany.filter(h => !h.startsWith('eszköz:'));
    // a sim kész mondatrésze a leírásba kerül (munkaállomás, munkasor, szint), mert a gomb csak a fő okot írja
    R.leiras = R.alapLeiras + (s.hiany.length ? ` Még kell: ${s.hiany.join(', ')}.` : '');
    const hanyszor = s.elkeszitheto ? Math.max(1, Math.min(...sorok.map(x => Math.floor(x.van / x.db + 1e-9)))) : 0;
    return { sorok, eszkozVan, joHely, hianyzik: masHiany.length > 0, mehet: joHely && s.elkeszitheto, hanyszor };
  }
  elkeszit(R, szaraz = false) {
    const a = this.receptAllapot(R);
    if (!a.joHely) return hiba('Ezt nem itt kell csinálni');
    if (!a.mehet) return hiba(this._sor[R.id]?.hiany.join(', ') || 'Hiányzik alapanyag');
    if (szaraz) return { ok: true, szaraz: true };
    const E = this.E();
    const kulcs = R.allomas === 'kez' ? 'kezben' : this.ittKulcs[R.allomas];
    const res = E.craft(R.id, kulcs, 1);
    if (!res?.ok) return hiba(res?.hiba || 'Nem sikerült');
    this.J.idougras?.();
    this.frissit();
    if (res.kesz) return { ok: true, ki: R.ki };
    const v = res.vege ?? 0, ora = `${Math.floor((v % 1440) / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    return { ok: true, ki: R.ki, cim: res.sorban ? `SORBAN (${res.sorban}.) · KÉSZ ${ora}` : `ELINDULT · KÉSZ ${ora}` };
  }
}
const dist = (p, q) => Math.hypot(p.x - q[0], p.z - q[1]);
