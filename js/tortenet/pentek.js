// Kisüsti — v9 MAX (TERV-MAX.md M1c, TERV-v9 3.): „Egy hét”, az ötödik nap, a PÉNTEK („Lagzi”), a hét csúcspontja.
// A forgatókönyv gépi formája a data/het_pentek.js; ez a motorja, a kedd.js mintájára (lépésgép, átvezetők, figura-díszlet,
// döntés, HUD-cél és jelölő, cetli, kudarc + R, napzárás, tempónapló). A közös motorhoz (kedd.js, kozos.js, atvezeto.js,
// eroszak/, fegyver/) nem nyúl: ami kell, azt itt köti be (az Atvezeto.indit burkolója, a fegyverszórás burkolója a nap alatt).
//
// Folyam (K_PENTEK): a Csütörtök zárókártyája után reggel hét, nagyapa konyhája (kártya, cetli, Lajos és Ernő SMS-e) → a pajta:
// kézi főzés a meglévő üst-minijátékkal (nagyapa 199 litere + a mai = 200) → a Kisváros állomása: Dzsenifer (ATV_ALLOMAS,
// D_IVAS: a laposüveg, a 3. pont első kísértése) → Tóni, a kidobó (ATV_TONI, D_TONI: fizetsz / alkuszol — részegen olcsóbb /
// verekedés; a te KO-d = kudarc + R) → a lagzi a kultúrház mögött (ATV_LAGZI: Lajos, Ernő a főasztalnál, Lacika metanolt önt
// a csapolt hordóba) → A CSERE, játszható: a csárdás alatt egy tiszta hordó a sátor mögül a pultra, Ernő nézése elől a
// táncolók takarásában (a gyanúmérő tele: ATV_ERNO_LAT + D_ERNO: boríték / blöff — részegen bejön / lefejeled → verekedés);
// a koccintásig van idő (lejár: kudarc + R); a mérgezett hordóval a sátor mögött Lacika (D_LACIKA_HORDO) → menyasszonytánc
// pénzért (D_MENYASSZONY) → Dzsenifer műsora (ATV_SZTRIPTIZ: lepedő mögötti árnyjáték, vágás, a vendégek arca) → a fordulat a
// sátor mögött (ATV_FORDULAT: nagyapa szerelme volt; a gyilkos Ernő, Lajos parancsára, a pályázati csalás miatt) → a vőfély
// lő (ATV_VOFELY; pánik, menekülő tömeg; lefegyverzed: kiütöd vagy megölöd; a te KO-d = kudarc + R) → haza → ZARAS_PENTEK.
//
// Részegség: a meglévő részeg-kamera (js/emote: J.emote.reszeg) viszi a képet; a nap saját szintje (H.reszeg) lassan múlik,
// és ez adja a rosszabb célzást (a fegyverszórás burkolója) és a jobb alkut (Tóni, Ernő blöffje). A 3. pont: ha ittál, ✗.
//
// Állapot: E.s.tortenet.pentek (a mentéssel megy). A díszlet nem mentett: betöltéskor a futó lépés elejére áll vissza.
// Kemény határok: gyerek a lagzin és az állomásnál nincs (a környékbeliek rejtve); a sztriptíz árnyjáték a lepedő mögött
// (fekete sziluett, ruhában; test nem látszik); a történeti szereplők (Lajos, Lacika, Ernő, Kovácsék, Dzsenifer, a
// menyasszony, a pap) lényegesek: kiüthetők, nem ölhetők; Tóni, a haverja, a vőfély és a vendégek ölhetők.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi, easeInOut, easeOut } from './kozos.js';
import { SZEREPLOK as HSZ, NAPOK } from '../../data/het.js';
import { CETLI_PENTEK as CETLI, SZEREPLOK_PENTEK as PSZ, P5, K_PENTEK, SMS_PENTEK, FOZES_PENTEK, ATV_ALLOMAS, D_IVAS, ATV_TONI, D_TONI, TONI_SOROK,
  ATV_LAGZI, VOFELY_TANC, ERNO_GYANU, ATV_ERNO_LAT, D_ERNO, ERNO_HARC_SOROK, ATV_LACIKA_KOCSI, D_LACIKA_HORDO, ATV_MENYASSZONY, D_MENYASSZONY,
  ATV_SZTRIPTIZ, ATV_FORDULAT, ATV_VOFELY, VOFELY_SOROK, ZARAS_PENTEK } from '../../data/het_pentek.js';
import { KIOSZTAS } from '../szereplok/kiosztas.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { regisztral } from '../kezek/targyak.js';
import { betoltPH } from '../vilag/polyhaven.js';
import { SATOR, lagziSator, lagziHordo, hordoKezben, gyariKanna, laposuveg, vofelybot, vofelyPuska, lepedo, ruhadarab } from './pentekKellek.js';

const LI = id => K_PENTEK.lepesek.findIndex(l => l.id === id);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const rnd = (a, b) => a + Math.random() * (b - a);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const HU = x => String(kerek(x, 1)).replace('.', ',');
const FT = n => Math.round(n).toLocaleString('hu-HU').replace(/\s/g, ' ');
const Q = new URLSearchParams(location.search);
const NEV = { dzseni: PSZ.dzseni.nev, toni: PSZ.toni.nev, toniHaver: PSZ.toniHaver.nev, vofely: PSZ.vofely.nev, menyasszony: PSZ.menyasszony.nev, volegeny: PSZ.volegeny.nev,
  lajos: HSZ.lajos.nev, lacika: HSZ.lacika.nev, erno: HSZ.erno.nev, kovacs: HSZ.kovacs.nev, kovacsne: HSZ.kovacsne.nev, pap: HSZ.pap.nev, jegyzo: 'Erzsike, a jegyző',
  primas: PSZ.primas.nev, billentyus: PSZ.billentyus.nev, cetli: null, jatekos_belso: null };
/** Akik nem ölhetők (KO igen). */
const LENYEGES = ['lajos', 'lacika', 'erno', 'kovacs', 'kovacsne', 'dzseni', 'menyasszony', 'pap', 'jegyzo', 'volegeny'];
/** A díszlet helyei (rel 'sator', a pentekKellek SATOR-jához igazítva). */
const HELY = {
  lajos: [1.2, 9.6], ernoUl: [SATOR.foasztal.x - 0.78, -4.8], lajosUl: [SATOR.foasztal.x - 0.78, -6.1], jegyzoUl: [SATOR.foasztal.x - 0.78, -3.5],
  lacikaPult: [SATOR.pult.x + 0.8, SATOR.pult.z - 0.35], lacikaKi: [9.2, -13.5], kovacs: [-0.8, 4.0], kovacsne: [-1.5, 4.4],
  primas: [1.4, -9.3], billentyus: [-1.2, -9.0], dzseniHatul: [-3.5, -16.1], jatekosHatul: [-2.6, -14.6], belepo: [0.4, 12.6],
  vofely: [0.2, -1.2], menyasszony: [0.2, -3.0], volegeny: [-1.0, -2.6], pap: [-4.7 + 0.78, 0.4], hordoPult: [SATOR.pult.x, SATOR.pult.z - 0.55],
};

/** Szereplő-spec: a szereplő-csomag új típusa, ha megvan; különben a tartalék kiosztás a nap színeivel. */
const SZIN = {
  dzseni: { haj: 0x1e1410, felso: 0x9a1420, ov: 0x2a0a0e, also: 0x1a1214, cipo: 0x1a1214 },
  menyasszony: { haj: 0x3a2618, felso: 0xf6f4ee, ov: 0xe8e2d4, also: 0xf6f4ee, cipo: 0xf0ece4 },
  vofely: { felso: 0x1e2026, also: 0x1e2026, nyakkendo: 0xb8282c, kalap: 0x1a1a1e, kalap2: 0xb8282c },
  volegeny: { felso: 0x24262e, also: 0x24262e, cipo: 0x141414, cipo2: 0x141414 },
  toni: { felso: 0x16161a, also: 0x24262c, haj: 0x1a1612 },
  toniHaver: { felso: 0x3a3e48, also: 0x2a2c30, haj: 0x2a2018 },
  primas: { felso: 0xf2efe6, also: 0x1c1c20, kalap: 0x1c1c20, kalap2: 0x1c1c20 },
  billentyus: { felso: 0x2c2c34, also: 0x1c1c22 },
};
function figuraSpec(id, seed = 0) {
  const P = PSZ[id];
  if (P && typeof P.tipus === 'string' && V5_TIPUS[P.tipus]) return { ...V5_TIPUS[P.tipus], seed: 700 + seed, valtozo: false };
  if (id === 'lajos' || id === 'lajosBe') return KIOSZTAS.lajos;
  if (id === 'erno') return KIOSZTAS.erno;
  if (id === 'kovacs') return KIOSZTAS.kovacs;
  if (id === 'kovacsne') return KIOSZTAS.kovacsne;
  if (id === 'lacika') { const M = V5_TIPUS.polgarmester; return { ...M, seed: 444, valtozo: false, szinek: { ...M.szinek, felso: 0x3a2a24, also: 0x3a2a24 } }; }
  if (id === 'pap') { const M = V5_TIPUS.bacsi_macko; return { ...M, seed: 445, valtozo: false, kalap: null, szinek: { ...M.szinek, felso: 0x141416, also: 0x141416 } }; }
  if (id === 'jegyzo') return { ...(KIOSZTAS.kati || V5_TIPUS.neni_macko), seed: 446, szinek: { ...(KIOSZTAS.kati?.szinek || {}), felso: 0x6a2a4a } };
  if (P?.tartalek && (KIOSZTAS[P.tartalek] || V5_TIPUS[P.tartalek])) {
    const B = KIOSZTAS[P.tartalek] || V5_TIPUS[P.tartalek];
    const kalap = id === 'vofely' ? 'kalap' : id === 'dzseni' || id === 'menyasszony' || id === 'volegeny' ? null : B.kalap;
    const ruha = id === 'vofely' || id === 'volegeny' ? 'oltony' : id === 'dzseni' || id === 'menyasszony' ? 'ruha' : B.ruha;
    return { ...B, seed: 700 + seed, valtozo: false, ruha, kalap, szinek: { ...(B.szinek || {}), ...(SZIN[id] || {}) } };
  }
  return V5_TIPUS.munkas;
}
/** A vendégek: ünneplőben (öltöny, ing, ruha, kosztüm); a szereplő-csomag vendeg_ferfi/vendeg_no típusa, ha megvan. */
const VENDEG_KESZLET = ['sanyi', 'kati', 'laci', 'margo', 'geza', 'jolan', 'otto', 'eva', 'ferenc', 'klari', 'gabor', 'gizi', 'szeles', 'ica', 'kalman', 'margit', 'viktor', 'piroska', 'dominik', 'irma'];
const UNNEPLO = [0x24283a, 0x3a2a2a, 0x2a3a2e, 0x5a2a3a, 0x1e1e24, 0x6a5a3a, 0x2e3e5a, 0x7a3a2a, 0x4a4a52, 0x8a6a2a];
function vendegSpec(i) {
  const tip = i % 2 ? 'vendeg_no' : 'vendeg_ferfi';
  if (V5_TIPUS[tip]) return { ...V5_TIPUS[tip], seed: 900 + i * 7, valtozo: true };
  const k = VENDEG_KESZLET[i % VENDEG_KESZLET.length], B = KIOSZTAS[k] || V5_TIPUS.fiatal;
  const ruha = ['macko', 'otthonka', 'triko', 'kantaros', 'munkas', 'flanel'].includes(B.ruha) ? (B.nem === 'n' ? 'ruha' : 'ing') : B.ruha;
  return { ...B, seed: 900 + i * 7, valtozo: false, ruha, kendo: false, szinek: { ...(B.szinek || {}), felso: UNNEPLO[(i * 3) % UNNEPLO.length], also: B.nem === 'n' ? UNNEPLO[(i * 3) % UNNEPLO.length] : 0x22242a } };
}

/** Lagzi-zene (M4c, music-composer; game/zene/lagzi_*.ogg), a js/menuzene.js mintájára: AudioBufferSourceNode, mintapontos
 *  hurok (loopStart/loopEnd). Az alap és a feszült réteg egyszerre indul (a feszült 0 hangerővel), így a váltás ütemhelyes;
 *  a menyasszonytánc a saját hurkán szól (16,02 → 40,02 mp); a leállás: az alap és a feszült lassul (playbackRate 1 → 0,3)
 *  és elhal 0,35 mp alatt, utána a lagzi_zene_leall egyszer. Ha egy fájl nem töltődik be, az a réteg csendben kimarad. */
import { FU_KIVAG } from '../grafika/fu.js';
const FA_REJT = 1e-6;   // erdo5: ekkora egyedi látótávon túl a fa rejtett (d² > 1e-6 mindig)
const ZENE = {
  lagzi_alap: { hurok: [0, 80] }, lagzi_feszult: { hurok: [0, 80] },
  lagzi_menyasszonytanc: { hurok: [16.020396, 40.020396] }, lagzi_zene_leall: { hurok: null },
};
class LagziZene {
  constructor(J) { this.J = J; this.buf = {}; this.retegek = {}; this.mod = null; this.tavK = 1; this.betoltve = {}; this.vol = 0.8; }
  _ctx() { const H = this.J.hang; return H?._ensure?.() ? H.ctx : null; }
  _buf(nev) {
    if (!(nev in this.buf)) this.buf[nev] = (async () => {
      const c = this._ctx(); if (!c) return null;
      try { const r = await fetch(new URL(`../../zene/${nev}.ogg`, import.meta.url)); if (!r.ok) return null; const b = await c.decodeAudioData(await r.arrayBuffer()); this.betoltve[nev] = true; return b; } catch (e) { return null; }
    })();
    return this.buf[nev];
  }
  elotolt() { for (const n of Object.keys(ZENE)) this._buf(n); }
  _indit(nev, gain, kezd = 0) {
    const c = this._ctx(), b = this.buf[nev] && this._kesz[nev]; if (!c || !b) return null;
    const s = c.createBufferSource(); s.buffer = b; const L = ZENE[nev].hurok;
    if (L) { s.loop = true; s.loopStart = L[0]; s.loopEnd = Math.min(L[1], b.duration); }
    const g = c.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.J.hang.out || c.destination);
    const t0 = kezd || c.currentTime; s.start(t0); g.gain.setTargetAtTime(gain, c.currentTime, 0.4);
    return { s, g, cel: gain, t0 };
  }
  async _var(nevek) { this._kesz ||= {}; for (const n of nevek) this._kesz[n] = await this._buf(n); }
  _le(id, f = 1.2) { const r = this.retegek[id], c = this.J.hang?.ctx; if (!r || !c) { delete this.retegek[id]; return; } r.g.gain.setTargetAtTime(0, c.currentTime, f / 3); try { r.s.stop(c.currentTime + f + 0.1); } catch (e) { /* */ } delete this.retegek[id]; }
  /** mod: 'lagzi' (alap + néma feszült réteg), 'feszult' (a feszült réteg fel), 'menyasszony', 'leall', null. */
  async szol(mod, o = {}) {
    if (this.mod === mod) return; this.mod = mod;
    if (o.vol) this.vol = o.vol;
    // alap ↔ feszült: a két réteg együtt fut, csak a keverés vált (ütemhelyes, nincs újraindítás)
    if ((mod === 'feszult' || mod === 'lagzi') && this.retegek.alap && this.retegek.feszult) {
      const f = mod === 'feszult'; this.retegek.feszult.cel = f ? this.vol : 0; this.retegek.alap.cel = f ? this.vol * 0.35 : this.vol; this._gain(); return;
    }
    if (mod === 'leall') return this._leall();
    for (const id of Object.keys(this.retegek)) this._le(id, o.atmenet ?? 1.2);
    if (!mod) return;
    if (mod === 'lagzi' || mod === 'feszult') {
      await this._var(['lagzi_alap', 'lagzi_feszult']); if (this.mod !== mod) return;
      const c = this._ctx(); if (!c) return; const t = c.currentTime + 0.05;   // egyszerre indulnak: a két réteg ütemre egyezik
      this.retegek.alap = this._indit('lagzi_alap', mod === 'feszult' ? this.vol * 0.35 : this.vol, t);
      this.retegek.feszult = this._indit('lagzi_feszult', mod === 'feszult' ? this.vol : 0, t);
    } else if (mod === 'menyasszony') {
      await this._var(['lagzi_menyasszonytanc']); if (this.mod !== mod) return;
      this.retegek.meny = this._indit('lagzi_menyasszonytanc', this.vol);
    }
    for (const k of Object.keys(this.retegek)) if (!this.retegek[k]) delete this.retegek[k];
    this._gain();
  }
  /** A menyasszonytánc vége: a hurok kiengedve, a dal végigszól. */
  menyVege() { const r = this.retegek.meny; if (!r) return; r.s.loop = false; r.s.onended = () => { if (this.retegek.meny === r) delete this.retegek.meny; }; }
  async _leall() {
    const c = this._ctx(); if (!c) return;
    for (const id of ['alap', 'feszult', 'meny']) { const r = this.retegek[id]; if (!r) continue; const t = c.currentTime;
      r.s.playbackRate.setValueAtTime(1, t); r.s.playbackRate.linearRampToValueAtTime(0.3, t + 0.35); r.g.gain.setValueAtTime(r.g.gain.value, t); r.g.gain.linearRampToValueAtTime(0, t + 0.35); try { r.s.stop(t + 0.4); } catch (e) { /* */ } delete this.retegek[id]; }
    await this._var(['lagzi_zene_leall']); if (this.mod !== 'leall') return;
    const r = this._indit('lagzi_zene_leall', this.vol); if (r) { r.g.gain.cancelScheduledValues(c.currentTime); r.g.gain.value = this.vol; this.retegek.leall = r; r.s.onended = () => { if (this.retegek.leall === r) delete this.retegek.leall; }; }
  }
  le(f = 1.2) { this.mod = null; for (const id of Object.keys(this.retegek)) this._le(id, f); }
  _gain() { const c = this.J.hang?.ctx; if (!c) return; for (const r of Object.values(this.retegek)) r.g.gain.setTargetAtTime(r.cel * this.tavK, c.currentTime, 0.3); }
  /** A hangerő a színpadtól mért távolság szerint (a sátorban teljes, ~70 m-en túl csend). */
  tav(d) { const k = Math.max(0, Math.min(1, 1 - (d - 12) / 60)); if (Math.abs(k - this.tavK) > 0.02) { this.tavK = k; this._gain(); } }
  get akt() { return Object.keys(this.retegek).length > 0; }
  /** Az ütés fázisa 0..1 (0 = az ütés pillanata) a hangkártya órája szerint; null, ha nincs ütemes zene.
   *  A tempók a lagzi_gen.py szerint: alap 144 BPM a fájl elejétől; menyasszonytánc friss hurka 160 BPM 16,02 mp-től. */
  utesFazis() {
    const c = this.J.hang?.ctx; if (!c) return null;
    const r = this.retegek.alap || this.retegek.meny; if (!r || r.t0 == null) return null;
    const el = c.currentTime - r.t0; if (el < 0) return null;
    if (r === this.retegek.alap) return (el % (60 / 144)) / (60 / 144);
    const L0 = 16.020396, L1 = 40.020396; if (el < L0) return null;
    const p = r.s.loop ? L0 + (el - L0) % (L1 - L0) : el; if (p > L1) return null;
    return ((p - L0) % (60 / 160)) / (60 / 160);
  }
  allapot() {
    const c = this.J.hang?.ctx, r3 = x => Math.round(x * 1000) / 1000, reszlet = {};
    for (const [k, r] of Object.entries(this.retegek)) reszlet[k] = { loop: r.s.loop, loopStart: r3(r.s.loopStart), loopEnd: r3(r.s.loopEnd), cel: r3(r.cel), gain: r3(r.g.gain.value), hossz: r3(r.s.buffer?.duration || 0) };
    return { mod: this.mod, ctx: c?.state || null, retegek: Object.keys(this.retegek), reszlet, betoltve: Object.keys(this.betoltve), tavK: r3(this.tavK) };
  }
}

export class Pentek {
  constructor(J, T) {
    this.J = J; this.T = T; this.id = 'pentek';
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); this._szemKi(); return ind(d, o); }; }
    this.fig = {}; this.vendegek = []; this.tancolok = []; this.harcos = new Set(); this.kellek = {}; this.anim = []; this.naplo = []; this.ora = 0; this.belepve = -1; this.rejtett = [];
    this.idoz = [];
    this.auto = !J.TEST || Q.has('hetfo') || Q.has('pentek');
    this.zene = new LagziZene(J);
    this._eszkoz();
    addEventListener('keydown', e => this._billentyu(e), true);
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes' && this.aktiv()) this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.pentek || null; }
  get L() { const H = this.H; return H && !H.kesz ? K_PENTEK.lepesek[H.lepes] || null : null; }
  aktiv() { return !!this.H && !this.H.kesz; }
  _eszkoz() {
    regisztral('lagzihordo', { nev: 'Ötvenliteres hordó', poz: 'nyel', epit: hordoKezben, kez: { poz: [0.0, -0.32, -0.5], rot: [0.1, 0, 0] }, t: { poz: [0, 0, 0], rot: [0, 0, 0] }, hasznal: null });
  }
  _sator() { return P5.hely.sator; }
  _w(x, z) { const [sx, sz] = this._sator(); return [sx + x, sz + z]; }
  _talaj(x, z) { return this.J.V.talaj(x, z); }
  _szabad(x, z) { return this.T.hetfo._szabad(x, z); }
  _nez(x, z, tx, tz, ty = 1.5) { this.T.hetfo._nez(x, z, tx, tz, ty); }

  // ================================================================ indítás, betöltés
  /** A Csütörtök zárókártyája után (index.js): másnap reggel hét, nagyapa konyhája. */
  indit(o = {}) {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    TS.pentek = { v: 1, lepes: 0, fazis: null, pont: { liter: null, dzseni: null, ivas: null }, kudarc: null, kudarcTipus: null, ujra: 0, reszeg: 0, ivott: 0,
      ivasValasz: null, toniValasz: null, ernoValasz: null, lacikaValasz: null, menyValasz: null, vofely: null, liter: { nagyapa: P5.liter.nagyapa, friss: 0 },
      csere: { kesz: false, nalad: null, gyanu: 0, t: 0 }, dzseniNalad: false, fordulat: false, cimke: null, kesz: false, nap: null };
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this.idoT = 0; this._napl('indul', true);
    J.kezek?.kezbe(null);
    this.phOk = false; betoltPH(['wine_barrel_01', 'plastic_monobloc_chair_01', 'metal_jerrycan', 'wooden_crate_01', 'wooden_crate_02']).then(() => { this.phOk = true; }, () => { this.phOk = true; });
    const megy = () => {
      // a hét ötödik napja (E.day() = 5, a HUD „péntek”): tesztugrásnál (pentekIndit egy friss játékból) sem marad keddben
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = Math.max(nap0 + 1440, 4 * 1440) + P5.ido.kezd * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      TS.pentek.nap = E.day();
      E.s.idoSzorzo = P5.ido.szorzo;
    };
    if (o.idoNelkul) { TS.pentek.nap = E.day(); E.s.idoSzorzo = P5.ido.szorzo; return true; }
    J.fade ? J.fade(megy, 0.9) : megy();
    return true;
  }
  ujraKot() {
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    const H = this.H; if (!H || H.kesz) { if (this._sajatHud) this._hudKi(); return; }
    H.kudarc = null;
    // a lépés elejére (a már eldőlt ágak megmaradnak)
    if (H.lepes === LI('dzseni')) { H.fazis = null; if (!H.dzseniNalad) { H.toniValasz = null; } }
    if (H.lepes === LI('csere')) { H.csere = { kesz: false, nalad: null, gyanu: 0, t: 0 }; H.ernoValasz = H.ernoValasz === 'fejel' ? null : H.ernoValasz; H.fazis = null; }
    if (['menyasszony', 'sztriptiz', 'fordulat', 'vofely'].includes(this.L?.id)) H.fazis = null;
    if (H.lepes === LI('fozes')) H.fazis = null;
    q('.h1-zaras').classList.remove('be');
  }
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    for (const f of Object.values(this.fig)) f.torol();
    for (const f of this.vendegek) f.torol();
    for (const d of this.tancolok) d.f.torol();
    this.fig = {}; this.vendegek = []; this.tancolok = []; this.harcos.clear();
    for (const [k, o] of Object.entries(this.kellek)) { if (o?.userData?.torol) o.userData.torol(); else o?.removeFromParent?.(); delete this.kellek[k]; }
    if (this.sator) { this.sator.g.removeFromParent(); this.sator = null; }
    this._novenyRejt(false); this._lombVissza(); this._lombKi = null; this._lombDef = null;
    this.anim = []; this.idoz = [];
    this._zajKi(); this.zene.le(0.4);
    this._tanuVissza();
    this._gyerekVissza();
    this._szorasVissza();
    q('.tt-valasz').classList.remove('be'); sorKi();
    this._kartyaKi(); this._szemKi();
    if (J.kezek?.targyId === 'lagzihordo') J.kezek.kezbe(null);
  }

  // ================================================================ léptetés
  step(dt) {
    const J = this.J, H = this.H;
    const fut = !!H && !H.kesz;
    if (this._v8Rejt !== fut) { this._v8Rejt = fut; document.body.classList.toggle('v9-nap', fut); }
    if (!H || H.kesz) { if (this._sajatHud) { this._hudKi(); this._sajatHud = false; this._szorasVissza(); } return; }
    this._sajatHud = true;
    if (J.mod !== 'jatek') return;
    this.ora += dt;
    this._lombKamera();
    this._botFigyel(dt);
    for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.f(u, dt); if (u >= 1) { this.anim.splice(i, 1); a.kesz?.(); } }
    for (const f of Object.values(this.fig)) { if (this.harcos.has(f) || f.kezi) f.sz.update(dt); else f.update(dt); }
    for (const f of this.vendegek) if (!f.elment) f.update(dt);
    this._tancLep(dt);
    this._reszegLep(dt);
    this._kellekKezben();
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    if (!this.sator && this.phOk !== false) this._satorEpit();
    if (this.sator) { const p = J.jatekosPoz(), [sx, sz] = this._sator(); this.zene.tav(tav(p, sx, sz - 6)); this._izzoVibral(); }
    if (this.atv.fut) { this.atv.lep(dt); this._hudKi(); this._szemKi(); this._gyerekRejt(dt); return; }
    this.idoT = (this.idoT || 0) + dt;
    for (let i = this.idoz.length - 1; i >= 0; i--) if (this.idoz[i].t <= this.idoT) { const x = this.idoz.splice(i, 1)[0]; x.f(); }
    this.E.s.idoSzorzo = P5.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    switch (L.id) {
      case 'reggel': this._reggel(dt); break;
      case 'fozes': this._fozes(dt); break;
      case 'allomas': this._allomas(dt); break;
      case 'dzseni': this._dzseni(dt); break;
      case 'lagzi': this._lagzi(dt); break;
      case 'csere': this._csere(dt); break;
      case 'menyasszony': this._menyasszony(dt); break;
      case 'sztriptiz': this._sztriptiz(dt); break;
      case 'fordulat': this._fordulat(dt); break;
      case 'vofely': this._vofely(dt); break;
      case 'este': this._este(dt); break;
    }
    this._gyerekRejt(dt);
    this._hud();
    this._cetliHud();
  }
  _sorozat(sorok, kesz) {
    let t = 0.2;
    for (const s of sorok) { const tt = t; this._utan(tt, () => { sor(NEV[s.ki], s.szoveg, s.mp); this._beszel(s.ki, s.anim || null, true); this._utan(Math.max(0.5, (s.mp || 3) - 0.4), () => this._beszel(s.ki, null, false)); }); t += (s.mp || 3) + 0.25; }
    if (kesz) this._utan(t, kesz);
    return t;
  }
  _utan(mp, f) { this.idoz.push({ t: (this.idoT || 0) + mp, f }); }
  _kov() {
    const H = this.H; H.lepes++; H.fazis = null; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
    this._napl('lepes:' + (K_PENTEK.lepesek[H.lepes]?.id || 'vege'), true);
  }
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    if (id === 'reggel') this._reggelBe();
    else if (id === 'fozes') this._fozesBe();
    else if (id === 'allomas') this._allomasBe();
    else if (id === 'dzseni') this._dzseniBe();
    else if (id === 'lagzi') this._lagziBe();
    else if (id === 'csere') this._csereBe();
    else if (id === 'menyasszony') this._menyBe();
    else if (id === 'sztriptiz') this._sztriptizBe();
    else if (id === 'fordulat') this._fordulatBe();
    else if (id === 'vofely') this._vofelyBe();
    else if (id === 'este') this._esteBe();
  }

  // ================================================================ figurák, kellékek
  _uj(id, spec, x, z, ry, cim) {
    this.fig[id]?.torol();
    [x, z] = this._szabad(x, z);
    const f = new Figura(this.J, spec, x, z, ry);
    f.obj.name = 'pentek:' + id; f.obj.userData.cim = cim; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    this.fig[id] = f; this.atv.sajat(f.obj);
    if (LENYEGES.includes(id)) this.J.eroszak?.lenyeges(f.obj, true);
    this.J.csiny?.lakok?.frissit?.();
    return f;
  }
  /** Saját figura a sátor helyi terében (rel 'sator'), pontosan oda (a _szabad nem tolja el: a székek ütközője nincs). */
  _ujS(id, x, z, ry, spec = figuraSpec(id)) {
    const [wx, wz] = this._w(x, z);
    const f = this._uj(id, spec, wx, wz, ry, NEV[id]);
    f.obj.position.set(wx, this._talaj(wx, wz), wz);
    return f;
  }
  _kellek(nev, o, x, z, y = 0, ry = 0) { this.kellek[nev]?.removeFromParent?.(); o.position.set(x, this._talaj(x, z) + y, z); o.rotation.y = ry; this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); return o; }
  _kellekS(nev, o, x, z, y = 0, ry = 0) { const [wx, wz] = this._w(x, z); return this._kellek(nev, o, wx, wz, this._satorY() - this._talaj(wx, wz) + y, ry); }
  _satorY() { return this.satorY ?? this._talaj(...this._sator()); }
  _beszelo(nev) { const id = Object.keys(NEV).find(k => NEV[k] === nev || k === nev); if (id === 'lajos' && this.fig.lajosBe) return this.fig.lajosBe; return id ? this.fig[id] || null : null; }
  _beszel(nev, anim, be) { const f = this._beszelo(nev); if (!f || !f.obj.parent || this.harcos.has(f) || f.kezi) return; if (be) f.nez(this.J.camera); else f.nez(null); f.beszel(be, anim); }
  _mond(id, szoveg, mp = 3.5, kesl = 0) {
    const f = () => { sor(NEV[id], szoveg, mp); this._beszel(id, null, true); this._utan(mp - 0.4, () => this._beszel(id, null, false)); };
    kesl ? this._utan(kesl, f) : f();
  }
  _relDef(def) {
    const [ux, uz] = this._sator(), y0 = this._satorY();
    return { ...def, kamera: def.kamera?.map(k => ({ ...k, pos: [ux + k.pos[0], k.pos[1] + y0 - this._talaj(ux + k.pos[0], uz + k.pos[2]), uz + k.pos[2]], nez: [ux + k.nez[0], k.nez[1] + y0 - this._talaj(ux + k.nez[0], uz + k.nez[2]), uz + k.nez[2]] })),
      sorok: (def.sorok || []).map(s => ({ ...s, ki: NEV[s.ki] ?? null })), takar: { pos: [ux, uz], r: 34 } };
  }
  _sajat() { return [...Object.values(this.fig).map(f => f.obj), ...this.vendegek.map(f => f.obj), ...this.tancolok.map(d => d.f.obj), ...Object.values(this.kellek), this.sator?.g].filter(Boolean); }
  _atv(def, o) {
    this._napl('atv+' + def.id);
    return this.atv.indit(def, { sajat: this._sajat(), esemeny: o.esemeny || (() => {}), beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: a => { this._napl('atv-' + def.id); o.vege?.(a); } });
  }
  /** A kézben tartott kellékek a csukló világhelyén (a kanna Lacikánál, a vőfélybot és a puska a vőfélynél). */
  _kellekKezben() {
    for (const [k, id, ox, oy] of [['kannaKez', 'lacika', 0, -0.2], ['botKez', 'vofely', 0, -0.55], ['puskaKez', 'vofely', 0, -0.05]]) {
      const o = this.kellek[k], f = this.fig[id]; if (!o || !f) continue;
      const cs = f.sz.cs, w = (cs.WristR || cs.HandR || cs.LowerArmR)?.getWorldPosition(_v); if (!w) continue;
      const ry = f.obj.rotation.y;
      // a kiütött / halott vivő elejti: a kellék a padlóra fekszik mellé (2026-12-14, 45. kocka: a vőfélybot egyedül állt
      // a földön fekvő vőfély mellett — lebegés)
      const allapot = this.J.eroszak?.hp?.(f.obj)?.ki;
      if (allapot || o.userData.leejtve) {
        if (!o.userData.leejtve) { o.userData.leejtve = true; const y = (f.obj.position.y || this._talaj(w.x, w.z)) + 0.04; o.position.set(w.x, y, w.z); o.rotation.set(0, ry + 0.6, Math.PI / 2); }
        continue;
      }
      if (k === 'puskaKez') { o.position.set(w.x + Math.sin(ry) * 0.25, w.y + 0.05, w.z + Math.cos(ry) * 0.25); o.rotation.set(0, ry + Math.PI, 0); }
      else { o.position.set(w.x + ox, w.y + oy, w.z); o.rotation.set(0, ry, 0); }
    }
  }

  // ================================================================ részegség (a meglévő részeg-kamera + a nap saját szintje)
  _iszik(mit = 'feles') {
    const H = this.H, J = this.J;
    H.reszeg = Math.min(P5.reszeg.max, (H.reszeg || 0) + P5.reszeg.korty); H.ivott = (H.ivott || 0) + 1; H.pont.ivas = false;
    J.hang?.play?.('toltes', { vol: 0.5 }); this._utan(0.6, () => J.hang?.play?.('uveg', { vol: 0.5 }));
    if (J.emote) J.emote.reszeg = Math.max(J.emote.reszeg || 0, H.reszeg);
    this._napl('ivas:' + mit, true);
    this._szorasBe();
  }
  _reszegLep(dt) {
    const H = this.H, J = this.J; if (!H) return;
    if (H.reszeg > 0) H.reszeg = Math.max(0, H.reszeg - P5.reszeg.lecseng * dt);
    if (J.emote && H.reszeg > 0 && (J.emote.reszeg || 0) < H.reszeg) J.emote.reszeg = H.reszeg;
    // a kéz is imbolyog: a nézés lassan elvándorol (a célzás romlik, a játékos korrigál)
    if (H.reszeg > 0.05 && J.jatekos && !J.zarolva && !this.atv.fut) {
      this.imbT = (this.imbT || 0) + dt; const t = this.imbT, k = H.reszeg * P5.reszeg.imbolyYaw;
      J.jatekos.yaw += (Math.cos(t * 0.6) * 0.6 + Math.cos(t * 1.7 + 1) * 0.4) * k * dt;
      J.jatekos.pitch += Math.cos(t * 0.45 + 2) * k * 0.4 * dt;
    }
  }
  /** Rosszabb célzás részegen: a fegyver szórása a nap alatt nő (a fegyver/ modult nem módosítjuk, csak a példány metódusát burkoljuk). */
  _szorasBe() {
    const F = this.J.fegyver; if (!F || this._szor0) return;
    this._szor0 = F._szor; const K = this;
    F._szor = function (dir, a) { return K._szor0.call(this, dir, a + (K.H?.reszeg || 0) * P5.reszeg.celzasSzoras); };
  }
  _szorasVissza() { const F = this.J.fegyver; if (F && this._szor0) { F._szor = this._szor0; this._szor0 = null; } }

  // ================================================================ 1. reggel, 2. főzés
  _reggelBe() {
    const J = this.J, E = this.E, K = this.T.hetfo._konyha();
    this._nez(K.ebred[0], K.ebred[1], K.fuzet[0], K.fuzet[1], K.fy);
    const N = NAPOK[4];
    this._kartya(N.nev.toUpperCase(), N.cim, 'Egy hét · ötödik nap', 4.5);
    J.hang?.play?.('kakas', { vol: 0.5 });
    this._cetliMutat(8);
    if (!this.H.sms0) {
      this.H.sms0 = true;
      this._utan(4.6, () => { try { E._sms('lajos', SMS_PENTEK.lajos.ki, SMS_PENTEK.lajos.szoveg); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms', true); });
      this._utan(8.2, () => { try { E._sms('erno', SMS_PENTEK.erno.ki, SMS_PENTEK.erno.szoveg); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); });
    }
    this._satorEpit();
  }
  _reggel() {
    const J = this.J, p = J.jatekosPoz(), [x, z] = P5.hely.pajta;
    if (tav(p, x, z) < P5.tav.pajta) this._kov();
  }
  /** A tanya üstjéhez egy kész cefre kell (nagyapa a lagzira tette fel): ha nincs, egy hordó „kész” állapotba kerül. */
  _cefreKesz() {
    const E = this.E, p = E.s?.props?.tanya; if (!p) return -1;
    let h = p.hordok.findIndex(x => x.allapot === 'kesz' && x.l > 0.5);
    if (h >= 0) return h;
    h = p.hordok.findIndex(x => x.allapot === 'ures'); if (h < 0) h = 0;
    if (!p.hordok[h]) return -1;
    Object.assign(p.hordok[h], { allapot: 'kesz', gyumolcs: 'szilva', l: Math.min(30, (p.hordok[h].cap || 30)), q: 74, kesz: E.now(), kihozatal: 1, adalek: [] });
    return h;
  }
  _fozesBe() {
    const H = this.H, E = this.E;
    H.fozes0 = E.s.stat?.fozes ?? 0; H.ids0 = Object.keys(E.s.tetelek || {});
    H.cefre = this._cefreKesz();
    this._cetliMutat(4);
  }
  _fozes() {
    const H = this.H, E = this.E, S = this.J.S;
    const U = S.keziUst;
    if (U?.futo) { const k = `${Math.round(U.homerseklet / 3)}|${U.edeny}`; if (k !== this._ustK) { this._ustK = k; this._napl('ust', true); } }
    if ((S.stat?.fozes ?? 0) <= H.fozes0) return;
    const uj = Object.values(E.s.tetelek).filter(t => !H.ids0.includes(t.id) && t.l > 0.01);
    if (!uj.length) { this.J.felirat('NAGYAPA FÜZETE', FOZES_PENTEK.ures, 3.5); H.fozes0 = S.stat.fozes; H.cefre = this._cefreKesz(); return; }
    H.liter.friss = kerek(uj.reduce((a, t) => a + t.l, 0), 2);
    this.J.felirat('KÉTSZÁZ LITER', FOZES_PENTEK.kesz.replace('199', String(P5.liter.nagyapa)) + ` (+${HU(H.liter.friss)} l)`, 4.5);
    this._cetliMutat(6);
    this._kov();
  }

  // ================================================================ 3. az állomás, 4. Dzsenifer és Tóni
  _allomasBe() {
    const H = this.H;
    if (H.dzseniNalad) return;
    const [px, pz] = P5.hely.allomasPad;
    // a pad eleje a világ −z-je (_padW): az ülő csípője az ülőlapon, nem a támla mögött (2026-12-14: a +0,35 m-en a térde
    // átment a támlán — 06. kocka, átmetszés)
    const UL = P5.hely.allomasUl ?? -0.15;
    const f = this._uj('dzseni', figuraSpec('dzseni', 1), px, pz + UL, Math.PI, NEV.dzseni);
    f.obj.position.set(px, this._talaj(px, pz + UL), pz + UL);
    f.ultet();
    { const t = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.6 }); const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.28), m); b.position.y = 0.15; t.add(b);
      const fu = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 16, Math.PI), m); fu.position.y = 0.3; t.add(fu); t.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this._kellek('taska', t, px + 0.75, pz + 0.2, 0, 0.3); }
  }
  _allomas() {
    const J = this.J, p = J.jatekosPoz(), [x, z] = P5.hely.allomasPad;
    if (tav(p, x, z) > P5.tav.allomas) return;
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + P5.ido.allomas * 60;
    if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
    this._kov();
  }
  _dzseniBe() {
    const H = this.H;
    if (!this.fig.dzseni) this._allomasBe();
    if (H.fazis === 'ujraHarc') { this._toniBe(true); this._toniHarcIndit(); return; }
    if (H.ivasValasz && H.toniValasz == null) { this._toniBe(false); this._toniAtv(); return; }
    this._allomasAtv();
  }
  /** A pad helyi tere: a pad −z felé néz (ry = π), a „előtte” (+z helyi) a világ −z-je. */
  _padW(x, z) { const [px, pz] = P5.hely.allomasPad; return [px - x, pz - z]; }
  _allomasAtv() {
    const H = this.H, J = this.J; H.fazis = 'atv';
    const [px, pz] = P5.hely.allomasPad, [jx, jz] = this._padW(0.3, 2.2);
    this._nez(jx, jz, px, pz + 0.35, 1.0);
    const W = (x, y, z) => { const [a, b] = this._padW(x, z); return [a, y, b]; };
    const D = [px, 1.05, pz + 0.35];
    const def = { ...ATV_ALLOMAS, takar: { pos: [px, pz], r: 24 },
      kamera: [
        { t: 0, pos: W(-5.5, 2.3, 7.5), nez: [px, 1.1, pz], fov: 46 },
        { t: 4.5, pos: W(-4.4, 2.0, 6.2), nez: [px, 1.05, pz], fov: 42 },
        { t: 4.6, vagas: true, pos: W(0.45, 1.2, 1.05), nez: [px, 1.08, pz + 0.35], fov: 32 },
        { t: 14.6, pos: W(0.4, 1.2, 0.95), nez: [px, 1.08, pz + 0.35], fov: 28 },
        { t: 14.7, vagas: true, pos: W(1.9, 1.35, 1.4), nez: [px - 0.1, 0.95, pz + 0.35], fov: 36 },
        { t: 26, pos: W(1.7, 1.3, 1.25), nez: [px - 0.1, 0.95, pz + 0.35], fov: 32 },
      ],
      sorok: ATV_ALLOMAS.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._atv(def, {
      esemeny: e => { if (e.mit === 'laposuveg' && !this.kellek.lapos) { const l = laposuveg(); this.kellek.lapos = l; J.scene.add(l); this.atv.sajat(l); this._laposKez = true; } },
      vege: () => { this._nez(jx, jz, px, pz + 0.35, 1.0); this._dontesMutat(D_IVAS); },
    });
  }
  _laposKezben() {
    const l = this.kellek.lapos, f = this.fig.dzseni; if (!l || !f) return;
    const w = (f.sz.cs.WristR || f.sz.cs.HandR)?.getWorldPosition(_v); if (w) { l.position.set(w.x, w.y - 0.08, w.z); l.rotation.y = f.obj.rotation.y; }
  }
  _ivasValaszt(o) {
    const H = this.H;
    H.ivasValasz = o.id;
    this._mond(o.sor.ki, o.sor.szoveg, 3.8);
    if (o.ivas) this._iszik('laposuveg');
    this.kellek.lapos?.removeFromParent(); delete this.kellek.lapos;
    H.fazis = 'varToni';
    this._utan(4.4, () => { if (this.L?.id === 'dzseni' && H.fazis === 'varToni') { this._toniBe(false); this._toniAtv(); } });
  }
  _toniBe(helyben) {
    const [tx, tz] = this._padW(-14, 9), [hx, hz] = this._padW(-15.5, 10.2);
    const t = this._uj('toni', figuraSpec('toni', 2), tx, tz, 0, NEV.toni), g = this._uj('toniHaver', figuraSpec('toniHaver', 3), hx, hz, 0, NEV.toniHaver);
    this._eletero();
    if (helyben) this._toniHely(true);
  }
  _toniCel(haver = false) { return haver ? this._padW(-1.6, 3.6) : this._padW(-0.6, 2.9); }
  _toniHely(jatekosIs = false) {
    const [tx, tz] = this._toniCel(), [hx, hz] = this._toniCel(true), [jx, jz] = this._padW(0.9, 2.4);
    if (jatekosIs) this._nez(jx, jz, tx, tz, 1.5);
    for (const [id, x, z] of [['toni', tx, tz], ['toniHaver', hx, hz]]) { const f = this.fig[id]; if (!f) continue; f.seta = null; f.obj.position.set(x, this._talaj(x, z), z); f.ry = Math.atan2(jx - x, jz - z); f.obj.rotation.y = f.ry; f.sz.anim('all'); }
  }
  _eletero() {
    const Er = this.J.eroszak, V = P5.verekedes; if (!Er) return;
    const hp = (f, n) => { const F = f && Er._F(f.obj); if (!F) return; const S = Er._A(F); if (S.ki === 'halott') return; S.hp = S.max = n; S.ki = null; };
    hp(this.fig.toni, V.toniHp); hp(this.fig.toniHaver, V.toniHaverHp); hp(this.fig.vofely, V.vofelyHp); hp(this.fig.erno, V.ernoHp);
  }
  /** Vállon át beállítás: a beszélőtől (bx, bz) a hallgató (hx, hz) felé d méterre, oldalra o méterrel, y magasan. */
  _valllon(bx, bz, hx, hz, d, o, y) {
    const dx = hx - bx, dz = hz - bz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    return [bx + ux * d - uz * o, y, bz + uz * d + ux * o];
  }
  _toniAtv() {
    const H = this.H; H.fazis = 'atv';
    this._toniHely(true);
    const [px, pz] = P5.hely.allomasPad, [tx, tz] = this._toniCel(), [hx, hz] = this._toniCel(true), [jx, jz] = this._padW(0.9, 2.4);
    const W = (x, y, z) => { const [a, b] = this._padW(x, z); return [a, y, b]; };
    const def = { ...ATV_TONI, takar: { pos: [px, pz], r: 24 },
      kamera: [
        { t: 0, pos: W(4.2, 2.0, 7.2), nez: [(tx + jx) / 2, 1.2, (tz + jz) / 2], fov: 46 },
        { t: 4.6, pos: W(3.6, 1.9, 6.4), nez: [(tx + jx) / 2, 1.25, (tz + jz) / 2], fov: 42 },
        { t: 4.7, vagas: true, pos: W(-0.1, 1.3, 1.5), nez: [px, 1.0, pz + 0.35], fov: 32 },
        { t: 9.1, pos: W(-0.05, 1.3, 1.45), nez: [px, 1.0, pz + 0.35], fov: 29 },
        // közeli: rögzített 2,1 m-ről, kissé oldalról (vállon át) — a 42%-os arány 0,8 m-t adott, az arc kilógott a képből
        { t: 9.2, vagas: true, pos: this._valllon(tx, tz, jx, jz, 2.1, 0.5, 1.6), nez: [tx, 1.55, tz], fov: 30 },
        { t: 15, pos: this._valllon(tx, tz, jx, jz, 1.85, 0.42, 1.6), nez: [tx, 1.55, tz], fov: 28 },
      ],
      sorok: ATV_TONI.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._atv(def, { vege: () => { this._toniHely(true); this._dontesMutat(D_TONI); } });
  }
  _toniAr() { return (this.H.reszeg || 0) >= P5.reszeg.alkuHatar ? P5.penz.tonikivaltasReszeg : P5.penz.tonikivaltas; }
  _toniValaszt(o) {
    const H = this.H, J = this.J;
    H.toniValasz = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'toni');
    if (o.id === 'verekedes') { this._mond(o.sor.ki, o.sor.szoveg, 3.2); this._toniHarcIndit(); return true; }
    const reszeg = (H.reszeg || 0) >= P5.reszeg.alkuHatar, s = o.id === 'alku' && !reszeg ? o.sorJozan : o.sor;
    const ar = o.id === 'alku' ? this._toniAr() : P5.penz.tonikivaltas;
    this._mond(s.ki, s.szoveg, 3.8);
    J.E.core.money -= ar; J.hang?.play?.('penz_papir', { vol: 0.7 });
    J.felirat('KIVÁLTVA', `${FT(ar)} Ft Tóninak.${o.id === 'alku' && reszeg ? ' Részegen jobban alkuszol.' : ''}`, 3.6);
    H.toniAr = ar;
    for (const [id, dx] of [['toni', 0], ['toniHaver', 1.4]]) { const f = this.fig[id]; if (!f) continue; const [x, z] = this._padW(-24 + dx, 14); this._utan(2.6, () => f.setal(x, z, null, () => { f.torol(); delete this.fig[id]; }, 1.5)); }
    this._utan(4.4, () => this._dzseniBeul());
    return true;
  }
  _toniHarcIndit() {
    const J = this.J, H = this.H, Er = J.eroszak; if (!Er || this.vk) return;
    const A = [this.fig.toni, this.fig.toniHaver].filter(f => f && f.obj.parent);
    for (const f of A) { f.seta = null; f.nez(null); }
    const d = this.fig.dzseni; if (d) { d.obj.userData.sebezhetetlen = true; }
    this.vk = Er.verekedes(A.map(f => f.obj), { jatekos: true, egymas: false, csapatok: [A.map(f => f.obj)], frissit: false, kovetkezmeny: false, sebzes: P5.verekedes.npcSebzes });
    for (const f of A) this.harcos.add(f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id); if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    H.fazis = 'harc'; this.harcT = 0; this.sorT = 2.0; this.sorUtolso = []; this.harcSorok = TONI_SOROK; this.harcIds = ['toni', 'toniHaver'];
    this._tanuKi();
    this._napl('harc+', true);
  }
  _dzseniBeul() {
    const H = this.H, J = this.J; if (H.dzseniNalad) return;
    H.dzseniNalad = true; H.pont.dzseni = true;
    this._mond('dzseni', H.toniValasz === 'verekedes' ? 'Na. Ez nem volt benne a szabályaimban, de tetszett. Menjünk, mielőtt felkel.' : 'Megyünk? A lagzin hétkor kezdenek, és nyolckor már senki nem emlékszik semmire.', 4);
    const f = this.fig.dzseni;
    this._utan(4.2, () => { if (f) { f.torol(); delete this.fig.dzseni; } this.kellek.taska?.removeFromParent(); delete this.kellek.taska; J.hang?.play?.('ajto_csapas', { vol: 0.5 }); this._cetliMutat(5); if (this.L?.id === 'dzseni') this._kov(); });
    this._napl('dzseniBeul', true);
  }

  // ================================================================ a közös verekedés-lépés (Tóni, Ernő)
  _all(f) { const h = this.J.eroszak?.hp(f.obj); return !!f.obj.parent && (!h || !h.ki || h.ki === 'tantorog' || h.ki === 'felall'); }
  _fekszik(id) { const f = this.fig[id]; if (!f) return true; const h = this.J.eroszak.hp(f.obj); return !f.obj.parent || (h && (h.ki === 'ko' || h.ki === 'halott')); }
  _harcLep(dt, vege) {
    this.harcT += dt; this.sorT -= dt;
    if (this.sorT <= 0) {
      this.sorT = rnd(4, 7);
      const jo = this.harcSorok.filter(s => !this.sorUtolso.includes(s.szoveg) && this.fig[s.ki] && this._all(this.fig[s.ki]));
      const s = jo[(Math.random() * jo.length) | 0];
      if (s) { sor(NEV[s.ki], s.szoveg, 3.2); this.sorUtolso.push(s.szoveg); if (this.sorUtolso.length > 2) this.sorUtolso.shift(); this.bark = (this.bark || 0) + 1; }
    }
    if (this.harcIds.every(id => this._fekszik(id))) {
      try { this.vk?.vege(); } catch (e) { /* */ }
      this.vk = null; this.harcos.clear(); this._tanuVissza();
      this._napl('harc-', true);
      vege();
    } else if (this.harcT > P5.verekedes.maxMp) this._kudarc('Kifulladtál. A tömeg röhög, a kidobó nem.', 'R: újra a verekedés', this.H.kudarcTipus || 'toni');
  }
  _tanuKi() { const Er = this.J.eroszak; if (!Er || this._tanu0) return; this._tanu0 = Er._tanuk; Er._tanuk = () => 0; }
  _tanuVissza() { const Er = this.J.eroszak; if (Er && this._tanu0) { Er._tanuk = this._tanu0; this._tanu0 = null; } const d = this.fig.dzseni; if (d) d.obj.userData.sebezhetetlen = false; }
  _dzseni(dt) {
    const H = this.H;
    this._laposKezben();
    if (H.kudarc) return;
    if (H.fazis === 'harc') {
      this._harcLep(dt, () => {
        H.fazis = 'vege';
        this._mond('dzseni', 'Tóni, holnap mondd meg Feri bácsinak, hogy a szemöldököd a vonaton maradt.', 3.6, 0.6);
        this._utan(5.0, () => {
          const Er = this.J.eroszak;
          for (const [id, dx] of [['toni', 0], ['toniHaver', 1.2]]) { const f = this.fig[id]; if (!f || Er?.hp(f.obj)?.ki === 'halott') continue; Er?.eleszt(f.obj); const [x, z] = this._padW(-26 + dx, 16); f.setal(x, z, null, () => { f.torol(); delete this.fig[id]; }, 1.3); }
          this._dzseniBeul();
        });
      });
    }
  }

  // ================================================================ 5. a lagzi: a sátor, a vendégek, ATV_LAGZI
  /** A sátor (a díszlet statikus része) a nap indulásakor épül, és a nap végén eltűnik. */
  _satorEpit() {
    if (this.sator) return;
    if (this.phOk === false) return;   // a Poly Haven-kellékek (hordó, szék, kanna) még töltődnek: a step újra hívja
    const [sx, sz] = this._sator(), S = SATOR;
    // a sátor alapja: a talaj átlaga a sarkokban (a parketta és az asztalok egy síkban)
    let sum = 0, n = 0, mn = 1e9, mx = -1e9;
    for (let x = -S.w / 2; x <= S.w / 2; x += S.w / 4) for (let z = -S.l / 2; z <= S.l / 2; z += S.l / 4) { const y = this._talaj(sx + x, sz + z); sum += y; n++; mn = Math.min(mn, y); mx = Math.max(mx, y); }
    this.satorY = sum / n; this.satorLejt = mx - mn;
    this.sator = lagziSator();
    this.sator.g.position.set(sx, this.satorY, sz);
    this.J.scene.add(this.sator.g);
    this.atv.sajat(this.sator.g);
    // a pult hordója (csapolva) és a tiszta hordók rakása a sátor mögött
    this._hordokAll();
    this._novenyRejt(true);
  }
  /** Átvezető-kamera: ami a kamera és a nézett pont között áll (bokor, sövény, fa — a szórt példányhálók), az a beállítás
   *  idejére eltűnik, a vágásnál vissza. Így a beszélő arcát nem takarja lomb (2026-12-14: 16, 19, 29. kocka). A fű és a
   *  kis növény (< 0,9 m) marad: azt nem takarja, és a helyén kopasz folt látszana. A gyorsítótár egyszer épül (csak a magas
   *  példányok helye), beállításonként csak ezt nézzük végig. */
  _lombCache() {
    if (this._lomb) return this._lomb;
    const L = [], M4 = new THREE.Matrix4(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), Q4 = new THREE.Quaternion();
    this.J.scene.traverse(o => {
      if (!o.isInstancedMesh || (o.name || '').startsWith('pentek:') || o.count > 300000) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox; if (!bb) return;
      const gh = bb.max.y - bb.min.y, gr = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;
      o.updateMatrixWorld();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M4); M4.premultiply(o.matrixWorld); M4.decompose(P, Q4, Sc);
        const sk = Math.max(Sc.x, Sc.y, Sc.z), h = gh * Sc.y; if (h < 0.9 || sk < 1e-3) continue;
        L.push({ m: o, i, x: P.x, y: P.y + bb.min.y * Sc.y, z: P.z, h, r: gr * Math.max(Sc.x, Sc.z) });
      }
    });
    return (this._lomb = L);
  }
  _lombKamera() {
    const F = this.atv.fut;
    if (!F) { if (this._lombRejt?.length) this._lombVissza(); this._lombKi = null; this._lombDef = null; return; }
    const K = F.def.kamera; if (!K?.length) return;
    let ki = 0; while (ki < K.length - 1 && K[ki + 1].t <= F.t) ki++;
    if (ki === this._lombKi && this._lombDef === F.def) return;
    this._lombVissza();
    // jelenetenként friss gyorsítótár: a stream-buborék közben újratölthette a példányhálókat (régi index ne írjon felül)
    if (this._lombDef !== F.def) { const t0 = performance.now(); this._lomb = null; this._lombCache(); this.lombMs = Math.max(this.lombMs || 0, performance.now() - t0); }
    this._lombKi = ki; this._lombDef = F.def;
    const V = this.J.V, sz = [];
    const add = k => { const a = [k.pos[0], V.talaj(k.pos[0], k.pos[2]) + k.pos[1], k.pos[2]], b = [k.nez[0], V.talaj(k.nez[0], k.nez[2]) + k.nez[1], k.nez[2]]; sz.push([a, b]); };
    add(K[ki]); if (K[ki + 1] && !K[ki + 1].vagas) add(K[ki + 1]);
    const rejt = this._lombRejt = [], Z = new THREE.Matrix4().makeScale(0, 0, 0), M4 = new THREE.Matrix4(), erint = new Set();
    for (const e of this._lombCache()) {
      for (const [a, b] of sz) {
        const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1e-6;
        // a nézett pont előtti 92%-on (ami a beszélő mögött van, az háttér: marad)
        const t = Math.max(0, Math.min(0.92, ((e.x - a[0]) * dx + (e.z - a[2]) * dz) / L2));
        const px = a[0] + dx * t, pz = a[2] + dz * t, py = a[1] + (b[1] - a[1]) * t;
        // a bokor teteje a szemvonal alatt is a kép alját takarja (lefelé néző kamera): +0,6 m tűrés fölfelé
        if (Math.hypot(e.x - px, e.z - pz) > e.r + 0.6 || py > e.y + e.h + 0.6 || py < e.y - 0.3) continue;
        e.m.getMatrixAt(e.i, M4); rejt.push({ m: e.m, i: e.i, mx: M4.clone() }); e.m.setMatrixAt(e.i, Z); erint.add(e.m); break;
      }
    }
    for (const m of erint) m.instanceMatrix.needsUpdate = true;
    const faL = this._faKamL = [], Fk = this._faKez();
    if (Fk) for (const f of Fk.lista) {
      if (f.tav2 === FA_REJT) continue;
      const fr = (f.tipus === 'bokor' ? 0.9 : 2.6) * f.s, fh = (f.tipus === 'bokor' ? 1.4 : 7) * f.s;
      for (const [a, b] of sz) {
        const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1e-6;
        const t = Math.max(0, Math.min(0.92, ((f.x - a[0]) * dx + (f.z - a[2]) * dz) / L2));
        const px = a[0] + dx * t, pz = a[2] + dz * t, py = a[1] + (b[1] - a[1]) * t;
        if (Math.hypot(f.x - px, f.z - pz) > fr + 0.4 || py > f.y + fh || py < f.y - 0.3) continue;
        this._faEl(f, faL); break;
      }
    }
    if (faL.length) { Fk._tavPiszkos = true; Fk.utolso = null; Fk.update?.(this.J.camera.position); }
    // a nap saját szereplői (vendég, táncoló) közül, aki a kamera és a nézett pont közé áll, a beállítás idejére eltűnik;
    // a nézett pont 1,2 m-es körében álló (a beszélő és a partnere) marad (2026-12-14: 24., 33. kocka)
    const figR = this._figRejt = [], figurak = [...this.vendegek, ...this.tancolok.map(d => d.f), ...Object.values(this.fig)];
    const beszelok = new Set((F.def.sorok || []).map(s => s.ki)), vedett = new Set();
    for (const [id, f] of Object.entries(this.fig)) if (beszelok.has(NEV[id]) || beszelok.has(NEV[id.replace(/Be$|Ul$/, '')])) vedett.add(f.obj);
    for (const f of figurak) {
      const o = f?.obj; if (!o?.visible || !o.parent || vedett.has(o)) continue;   // a jelenet beszélője sosem tűnik el
      const fx = o.position.x, fz = o.position.z, fy = o.position.y;
      for (const [a, b] of sz) {
        if (Math.hypot(fx - b[0], fz - b[2]) < 0.8) break;
        const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1e-6, t = ((fx - a[0]) * dx + (fz - a[2]) * dz) / L2;
        if (t < -0.15 || t > 0.85) continue;   // a kamera mellett/kicsit mögötte álló is a képbe lóg
        const tc = Math.max(0, t), py = a[1] + (b[1] - a[1]) * tc;
        if (Math.hypot(fx - (a[0] + dx * tc), fz - (a[2] + dz * tc)) > 0.65 || py < fy + 0.2 || py > fy + 2.1) continue;
        o.visible = false; figR.push(o); break;
      }
    }
    if (rejt.length || figR.length || faL.length) this._napl('lomb:' + F.def.id + ':' + ki + ':' + rejt.length + '+' + faL.length + 'fa+' + figR.length);
  }
  _lombVissza() {
    for (const o of this._figRejt || []) o.visible = true; this._figRejt = [];
    this._faVissza(this._faKamL); this._faKamL = [];
    const erint = new Set();
    for (const r of this._lombRejt || []) { r.m.setMatrixAt(r.i, r.mx); erint.add(r.m); }
    for (const m of erint) m.instanceMatrix.needsUpdate = true;
    this._lombRejt = [];
  }
  /** A fa5/erdo5 fák és bokrok (vilag/erdo5.js, BatchedMesh + példányolt távoli szintek) a saját láthatósági
   *  mechanizmusukkal tűnnek el: a fa egyedi látótávja (f.tav2) apróra áll, így minden LOD-szinten rejtve, és az eredeti
   *  érték visszaállítható. Csak az átvezető-kamera elé eső lombra (a sátor helyéről az M2 vette ki a fákat). */
  /** A fű (grafika/fu.js, FU_KIVAG) nem nő át a parketten és a színpadon (2026-12-14, 44–45. kocka: fűszálak a deszkán —
   *  átmetszés). Csak a sátor idejére: utána a téglalapok kikerülnek, a fű-csempék újraszámolódnak. */
  _fuKivag(be) {
    const fu = this.J.G?.fu;
    if (!be) { for (const r of this.fuKiv || []) { const i = FU_KIVAG.indexOf(r); if (i >= 0) FU_KIVAG.splice(i, 1); } if (this.fuKiv?.length) { this.fuKiv = []; if (fu) { fu.cache.clear(); fu.kulcs = ''; } } return; }
    if (this.fuKiv?.length) return;
    const [sx, sz] = this._sator(), P = SATOR.parkett, S = SATOR.szinpad;
    this.fuKiv = [[sx + P.x - P.w / 2 - 0.15, sz + P.z - P.l / 2 - 0.15, sx + P.x + P.w / 2 + 0.15, sz + P.z + P.l / 2 + 0.15],
      [sx + S.x0 - 0.15, sz + S.z0 - 0.15, sx + S.x1 + 0.15, sz + S.z1 + 0.15]];
    FU_KIVAG.push(...this.fuKiv);
    if (fu) { fu.cache.clear(); fu.kulcs = ''; }
  }
  /** Átmeneti védelem (a szereplő-csomag hibája, nem a nap fájlja): a kiütött/halott vőfély rongybabája a saját botját
   *  (Szereplo.kellek 'vofelybot') a kéz helyén függőlegesen tartja, és a rongybaba-másolat minden képkockán visszailleszti
   *  — a padlón fekvő test mellett álló bot lebegés. Amíg a szereplo.js nem fekteti le (KÉRÉS a karmesternek), a KO után
   *  a bot nem rajzolódik: 0,3 mp-enként név szerint kiválogatva, a vőfély ledőlésétől a nap végéig. */
  _botFigyel(dt) {
    if (!this.H?.vofely) return;
    this.botT = (this.botT || 0) - dt; if (this.botT > 0) return; this.botT = 0.3;
    this.J.scene.traverse(o => { if (o.name === 'vofelybot' || o.name === 'pentek:vofelybot') o.visible = false; });
  }
  _faKez() { return this.J.V?.ctx?.fak?.lista ? this.J.V.ctx.fak : null; }
  _faEl(f, hova) { if (f.tav2 === FA_REJT) return; hova.push([f, f.tav2]); f.tav2 = FA_REJT; }
  _faVissza(lista) { const F = this._faKez(); for (const [f, t] of lista || []) f.tav2 = t; if (F && lista?.length) { F._tavPiszkos = true; F.utolso = null; } }

  /** A sátor alatt és körülötte a szórt bokrok és fűcsomók (példányhálók) a nap idejére eltűnnek (ne nőjenek át a parketten, az asztalokon). */
  _novenyRejt(be) {
    const J = this.J, M4 = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), P = new THREE.Vector3();
    this._lombVissza(); this._lombKi = null; this._lombDef = null;   // a két rejtés ne írja felül egymás eredeti mátrixát
    this._fuKivag(be);   // a sátor helyén nincs fa: az erdo5.js TILTOTT_ZONAK-ja zárja ki (M2, 2026-12-15)
    if (!be) { for (const r of this.rejtPeld || []) { r.m.setMatrixAt(r.i, r.mx); r.m.instanceMatrix.needsUpdate = true; } this.rejtPeld = []; return; }
    if (this.rejtPeld?.length) return;
    this.rejtPeld = [];
    const [sx, sz] = this._sator(), hw = SATOR.w / 2 + 1.5, hl = SATOR.l / 2 + 1.5;
    J.scene.traverse(o => {
      if (!o.isInstancedMesh || (o.name || '').startsWith('pentek:') || o.count > 300000) return;
      o.updateMatrixWorld(); let db = 0;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); P.setFromMatrixPosition(M4).applyMatrix4(o.matrixWorld);
        if (Math.abs(P.x - sx) < hw && Math.abs(P.z - sz) < hl && P.y < this.satorY + 3) { this.rejtPeld.push({ m: o, i, mx: M4.clone() }); o.setMatrixAt(i, Z); db++; } }
      if (db) o.instanceMatrix.needsUpdate = true;
    });
  }
  _hordokAll() {
    const S = SATOR;
    this._kellekS('hordoPult', lagziHordo(false), HELY.hordoPult[0], HELY.hordoPult[1], 1.045, -Math.PI / 2);
    this._kellekS('tisztaHordok', (() => { const g = new THREE.Group(); for (const [x, z, y, r] of [[0, 0, 0, 0.2], [0.72, 0.1, 0, -0.4], [0.36, 0.05, 0.62, 0.7]]) { const h = lagziHordo(false); h.position.set(x, y, z); h.rotation.y = r; g.add(h); } return g; })(), S.tisztaHordo.x, S.tisztaHordo.z, 0, 0.3);
  }
  _izzoVibral() {
    // a fényfüzér izzói enyhén lüktetnek a zene ütemére (ha szól), különben nyugodtan égnek
    // a fázis a hangkártya órájából jön (nem a játékidőből), így az izzó a hallott ütésre villan
    const f = this.zene.utesFazis(), k = f == null ? 1 : 0.82 + 0.18 * Math.exp(-f * 6);
    for (const L of this.sator?.fenyek || []) L.intensity = (L.userData.e0 ??= L.intensity) * (0.94 + 0.06 * k);
  }
  _lagziBe() {
    this.zene.elotolt();
    if (!this.sator) this._satorEpit();
    this._fenyBe(true);
  }
  /** A sátor fényei (a lagzi lépésétől a nap végéig). */
  _fenyBe(be) { for (const L of this.sator?.fenyek || []) L.visible = be; }
  _lagzi() {
    const J = this.J, H = this.H, p = J.jatekosPoz(), [sx, sz] = this._sator();
    if (H.fazis === 'atv') return;
    if (tav(p, sx, sz) > P5.tav.sator) return;
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + P5.ido.lagzi * 60;
    if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
    this._lagziAtv();
  }
  /** A vendégsereg: ülők a hosszú asztaloknál, a zenekar, a nevesített szereplők; minden a sátor helyi terében. */
  _vendegekAll() {
    this._fenyBe(true);
    if (this.vendegek.length) return;
    const S = SATOR, ulok = [];
    for (const r of S.asztalSor) { const L = r.z1 - r.z0, db = Math.floor(L / 0.62); for (let k = 0; k < db; k++) for (const s of [-1, 1]) ulok.push([r.x + s * 0.78, r.z0 + (k + 0.5) * L / db, s > 0 ? -Math.PI / 2 : Math.PI / 2]); }
    // minden második-harmadik szék foglalt (a bejárat felőli végen kevesebben)
    const valaszt = ulok.filter((u, i) => (i * 7) % 5 < 2 && Math.hypot(u[0] - HELY.pap[0], u[1] - HELY.pap[1]) > 0.5).slice(0, P5.vendegSzam);
    valaszt.forEach(([x, z, ry], i) => {
      const [wx, wz] = this._w(x, z), f = new Figura(this.J, vendegSpec(i), wx, wz, ry);
      f.obj.position.y = this._satorY(); f.obj.name = 'pentek:vendeg' + i; f.obj.userData.cim = 'vendég'; f.ultet(); f.ulHely = [x, z];
      this.vendegek.push(f); this.atv.sajat(f.obj);
    });
    const ul = (id, [x, z], ry) => { const f = this._ujS(id, x, z, ry); f.obj.position.y = this._satorY(); f.ultet(); return f; };
    ul('erno', HELY.ernoUl, Math.PI / 2); ul('lajos', HELY.lajosUl, Math.PI / 2); ul('jegyzo', HELY.jegyzoUl, Math.PI / 2);
    ul('pap', HELY.pap, -Math.PI / 2);
    const all = (id, [x, z], ry, klip) => { const f = this._ujS(id, x, z, ry); f.obj.position.y = this._satorY() + (z < S.szinpad.z1 && z > S.szinpad.z0 && Math.abs(x) < 3.6 ? S.szinpad.h : 0); if (klip) { f.alapKlip = klip; f.sz.anim(klip); } return f; };
    all('primas', HELY.primas, 0, 'gesztikulal'); all('billentyus', HELY.billentyus, 0, 'szerel');
    all('kovacs', HELY.kovacs, 0.1);   // a bejárat felé fordul: a súgása (ATV_LAGZI 38. mp) szemből látszik all('kovacsne', HELY.kovacsne, Math.PI * 0.75);
    all('lacika', HELY.lacikaPult, -Math.PI / 2 - 0.25);   // a pult mögött, arccal a sátor felé
    all('lajosBe', HELY.lajos, -0.26, null);   // a bejárat (HELY.belepo) felé: fogadja a játékost, az arca a kamerába
    this.J.csiny?.lakok?.frissit?.();
    if (!this.zajH) { const [sx, sz] = this._sator(); this.zajH = this.J.hang?.loop?.('kocsma', { pos: [sx, this._satorY() + 1.5, sz], vol: 0.75 }) || null; }
  }
  _zajKi() { this.zajH?.stop?.(0.6); this.zajH = null; }
  _lagziAtv() {
    const H = this.H, J = this.J; H.fazis = 'atv';
    this._vendegekAll();
    // Lajos a bejáratnál fogad (a lajosBe figura; a főasztalnál ülő Lajos az átvezető után ül le)
    if (this.fig.lajosBe) this.fig.lajos?.obj && (this.fig.lajos.obj.visible = false);
    this.zene.szol('lagzi', { vol: 0.75 });
    const [bx, bz] = this._w(...HELY.belepo), [lx, lz] = this._w(...HELY.lajos); this._nez(bx, bz, lx, lz, 1.5);
    const def = this._relDef(ATV_LAGZI);
    def.sorok = def.sorok.map(s => s.ki === NEV.lajos ? { ...s, ki: NEV.lajos } : s);
    this._atv(def, {
      esemeny: e => this._lagziEsemeny(e),
      vege: () => {
        this.fig.lajosBe?.torol(); delete this.fig.lajosBe; if (this.fig.lajos) this.fig.lajos.obj.visible = true;
        this.kellek.kannaKez?.removeFromParent(); delete this.kellek.kannaKez;
        const f = this.fig.lacika; if (f) { f.torol(); delete this.fig.lacika; }
        H.mergezve = true;
        this._cetliMutat(5);
        this._kov();
      },
    });
  }
  _lagziEsemeny(e) {
    const J = this.J;
    if (e.mit === 'lacikaKanna' && this.fig.lacika && !this.kellek.kannaKez) { const k = gyariKanna(); J.scene.add(k); this.kellek.kannaKez = k; this.atv.sajat(k); this.fig.lacika.sz.anim('felvesz', { utana: 'atad' }); }
    if (e.mit === 'lacikaEl' && this.fig.lacika) { const f = this.fig.lacika, [x, z] = this._w(...HELY.lacikaKi); f.setal(x, z, null, null, 1.4); }
  }
  /** A beszélő 'lajos' a bejáratnál álló figura (lajosBe), amíg él. */
  _beszeloLajos() { return this.fig.lajosBe || this.fig.lajos; }

  // ================================================================ 6. A CSERE (lopakodás a tömegben)
  _csereBe() {
    const H = this.H, J = this.J;
    this._vendegekAll(); this._fenyBe(true);
    if (!this.kellek.hordoPult) this._hordokAll();
    H.csere = H.csere?.kesz ? H.csere : { kesz: false, nalad: null, gyanu: 0, t: 0 };
    if (H.csere.kesz) { this._kov(); return; }
    this._tancIndit();
    this.zene.szol('lagzi', { vol: 0.85 });
    const [sx, sz] = this._sator();
    this.fig.vofely || this._ujS('vofely', 3.2, -7.4, Math.PI * 1.1).sz.anim('gesztikulal');
    if (this.fig.vofely && !this.kellek.botKez && !this.fig.vofely.sz?.kellek) { const b = vofelybot(); J.scene.add(b); this.kellek.botKez = b; this.atv.sajat(b); }
    this._mond('vofely', VOFELY_TANC.szoveg, 4.2, 0.4);
    this.ernoT = 0; this.ernoSzolt = 0; H.fazis = 'tanc'; H.csere.t = 0;
    this._napl('tanc+', true);
  }
  /** A táncolók: párok a parketten, lassan körbe forognak (a takarás mozog: ki kell várni a jó pillanatot). */
  _tancIndit() {
    if (this.tancolok.length) return;
    const P = SATOR.parkett, n = P5.tanc.tancolo, y = this._satorY() + SATOR.parkett.h;
    for (let i = 0; i < n; i++) {
      const par = Math.floor(i / 2), oldal = i % 2 ? 1 : -1;
      const r = 0.7 + (par % 4) * 0.7, th0 = par * 2.4;
      const spec = i === 0 ? figuraSpec('menyasszony', 5) : i === 1 ? figuraSpec('volegeny', 6) : vendegSpec(40 + i);
      const f = new Figura(this.J, spec, 0, 0, 0);
      f.obj.name = 'pentek:tancolo' + i; f.obj.userData.cim = i === 0 ? NEV.menyasszony : i === 1 ? NEV.volegeny : 'vendég';
      if (i === 0 || i === 1) this.J.eroszak?.lenyeges(f.obj, true);
      f.sz.anim('tanc', { fazis: Math.random() }) || f.sz.anim('tancol', { fazis: Math.random() });
      f.alapKlip = f.sz.aktNev || 'tancol';
      this.tancolok.push({ f, r, th0, oldal, seb: P5.tanc.szogSeb * (par % 2 ? 1 : -0.8), y });
      this.atv.sajat(f.obj);
    }
    this.J.csiny?.lakok?.frissit?.();
    this._tancLep(0);
  }
  _tancLep(dt) {
    if (!this.tancolok.length) return;
    this.tancT = (this.tancT || 0) + dt;
    const P = SATOR.parkett, [sx, sz] = this._sator(), t = this.tancT;
    for (const d of this.tancolok) {
      const f = d.f; if (f.elment) continue; if (d.menekul || !f.obj.parent) { if (this.fig.menyasszony !== f) f.update(dt); continue; }
      const th = d.th0 + d.seb * t, cx = P.x + Math.cos(th) * Math.min(d.r, P5.tanc.korSugar), cz = P.z + Math.sin(th) * Math.min(d.r, P5.tanc.korSugar) * 1.15;
      const pt = t * 1.6 + d.th0;   // a pár egymás körül
      const x = cx + Math.cos(pt) * 0.34 * d.oldal, z = cz + Math.sin(pt) * 0.34 * d.oldal;
      f.obj.position.set(sx + x, d.y, sz + z);
      f.obj.rotation.y = Math.atan2(cx - x, cz - z);
      f.sz.update(dt);
    }
  }
  /** Ernő nézése: a főasztaltól a parkett felé, a feje körbejár; a színpadot is nézi egy darabig. */
  _ernoNez() {
    const LP = P5.lopakodas, f = this.fig.erno; if (!f) return null;
    const per = LP.fejPeriodus, u = ((this.ernoT || 0) % per) / per;
    const [ex, ez] = this._w(...HELY.ernoUl), [sx, sz] = this._w(0, SATOR.szinpad.z1 - 1.2);
    let iranyY;
    if (this.H.ernoValasz === 'blof' && (this.H.reszeg || 0) < P5.reszeg.alkuHatar && u < 0.5) { const p = this.J.jatekosPoz(); iranyY = Math.atan2(p.x - ex, p.z - ez); }   // a józan blöff után a fél időben a játékost nézi
    else if (u > LP.szinpadraNez[0] && u < LP.szinpadraNez[1]) iranyY = Math.atan2(sx - ex, sz - ez);
    else iranyY = Math.PI / 2 + Math.sin(u * Math.PI * 2) * LP.fejSzog * Math.PI / 180;
    return { ex, ez, ey: this._satorY() + 1.25, irany: iranyY };
  }
  _lat(N) {
    const LP = P5.lopakodas, p = this.J.jatekosPoz(), dx = p.x - N.ex, dz = p.z - N.ez, d = Math.hypot(dx, dz);
    if (d > LP.latotav) return { lat: false, ok: 'messze' };
    let da = Math.atan2(dx, dz) - N.irany; da = Math.atan2(Math.sin(da), Math.cos(da));
    const szog = LP.latoszog + (this.H.ernoValasz === 'blof' && (this.H.reszeg || 0) < P5.reszeg.alkuHatar ? 10 : 0);
    if (Math.abs(da) > szog * Math.PI / 180) return { lat: false, ok: 'szog' };
    // takarás: egy táncoló (vagy álló szereplő) a látóvonal közelében, Ernő és a játékos között
    const ux = dx / d, uz = dz / d;
    for (const t of this.tancolok) {
      const o = t.f.obj.position, ox = o.x - N.ex, oz = o.z - N.ez, s = ox * ux + oz * uz; if (s < 0.6 || s > d - 0.4) continue;
      const kx = ox - ux * s, kz = oz - uz * s; if (Math.hypot(kx, kz) < LP.takarasR) return { lat: false, ok: 'takar' };
    }
    return { lat: true, ok: 'lat', d };
  }
  _csere(dt) {
    const H = this.H, J = this.J, C = H.csere, LP = P5.lopakodas, p = J.jatekosPoz();
    if (H.kudarc) return;
    if (H.fazis === 'harc') { this.fig.erno && this._harcLep(dt, () => { H.fazis = 'tanc'; C.gyanu = 0; this._mond('lajos', 'Na. A pénzügyőr alszik. A zenekar húzza tovább!', 3.4, 0.6); this._kovetkezoCsere(); }); return; }
    if (H.fazis !== 'tanc') return;
    C.t += dt; this.ernoT = (this.ernoT || 0) + dt;
    // a koccintásig
    if (C.t > P5.tanc.mp && !C.kesz) { this._kudarc('Éjfélkor koccintottak. Hétfőn negyven temetés lesz, mind Gyári koporsóban.', 'R: újra a csárdás', 'tanc'); return; }
    // Ernő feje és nézése
    const N = this._ernoNez(), ernoKo = this.fig.erno && this._fekszik('erno');
    if (N && this.fig.erno && !ernoKo) {
      _v.set(N.ex + Math.sin(N.irany) * 5, N.ey, N.ez + Math.cos(N.irany) * 5); this.fig.erno.sz.nez(_v.clone());
      const L = this._lat(N); this.ernoLat = L;
      const hordoval = !!C.nalad || this.csereT > 0;
      if (L.lat && hordoval) C.gyanu = Math.min(1, C.gyanu + LP.gyanuHordoval * dt * (L.d < 10 ? 1.3 : 1));
      else C.gyanu = Math.max(0, C.gyanu - LP.gyanuLecseng * dt);
      if (C.gyanu > 0.45 && this.ernoSzolt < 1) { this.ernoSzolt = 1; this._mond('erno', ERNO_GYANU[0].szoveg, 1.6); this._napl('ernoHm', true); }
      if (C.gyanu > 0.8 && this.ernoSzolt < 2) { this.ernoSzolt = 2; this._mond('erno', ERNO_GYANU[1].szoveg, 2.6); }
      if (C.gyanu >= 1 && !H.ernoValasz) { this._ernoLatAtv(); return; }
      if (C.gyanu >= 1 && H.ernoValasz) C.gyanu = 0.95;   // egyszer már megbeszéltétek: most csak figyel
    } else this.ernoLat = null;
    // E nyomva a pultnál: a csere
    const [hx, hz] = this._w(...HELY.hordoPult);
    const tart = C.nalad === 'tiszta' && tav(p, hx, hz) < P5.tav.hordo && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    if (tart && !(this.csereT > 0)) { J.hang?.play?.('hordo', { vol: 0.5 }); this._napl('csere', true); }
    this.csereT = Math.max(0, (this.csereT || 0) + (tart ? dt : -dt * 1.5));
    if (this.csereT >= LP.csereMp) this._csereKesz();
    // a mérgezett hordóval a sátor mögött: Lacika
    if (C.nalad === 'merges') { const [tx, tz] = this._w(SATOR.tisztaHordo.x, SATOR.tisztaHordo.z); if (tav(p, tx, tz) < P5.tav.kocsi) this._lacikaAtv(); }
  }
  _tisztaFel() {
    const H = this.H, C = H?.csere; if (this.L?.id !== 'csere' || H.fazis !== 'tanc' || C.nalad || C.kesz) return false;
    const p = this.J.jatekosPoz(), [tx, tz] = this._w(SATOR.tisztaHordo.x, SATOR.tisztaHordo.z); if (tav(p, tx, tz) > P5.tav.kocsi) return false;
    C.nalad = 'tiszta'; this.J.kezek?.kezbe('lagzihordo');
    this.J.hang?.play?.('hordo', { vol: 0.6, pitch: 0.8 });
    this.J.felirat('TISZTA HORDÓ', 'Ötven liter, nagyapa és a tiéd. Ernő ne lássa, ahogy viszed.', 3.2);
    this._napl('hordoFel', true);
    return true;
  }
  _csereKesz() {
    const H = this.H, J = this.J, C = H.csere; this.csereT = 0;
    C.nalad = 'merges';
    const [hx, hz] = HELY.hordoPult;
    this._kellekS('hordoPult', lagziHordo(false), hx, hz, 1.045, -Math.PI / 2);
    J.hang?.play?.('hordo_fedel', { vol: 0.6 });
    J.felirat('KICSERÉLVE', 'A csapon most a tiéd. A mérgezettet vidd ki a sátor mögé.', 3.4);
    this._napl('csereKesz', true);
  }
  _ernoLatAtv() {
    const H = this.H, J = this.J; H.fazis = 'atv';
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const f = this.fig.erno, [ex, ez] = this._w(...HELY.ernoUl), p = J.jatekosPoz();
    // Ernő feláll, és a játékos elé lép (a játékos is felé fordul)
    const dx = p.x - ex, dz = p.z - ez, d = Math.hypot(dx, dz) || 1, nx = ex + dx / d * Math.min(d - 1.2, 3.2), nz = ez + dz / d * Math.min(d - 1.2, 3.2);
    if (f) { f.ul = false; f.alapKlip = 'all'; f.sz.anim('feláll', { utana: 'all' }); f.obj.position.set(nx, this._satorY(), nz); f.ry = Math.atan2(p.x - nx, p.z - nz); f.obj.rotation.y = f.ry; }
    const jx = nx + dx / d * 1.3, jz = nz + dz / d * 1.3; this._nez(jx, jz, nx, nz, 1.55);
    const mid = [(jx + nx) / 2, (jz + nz) / 2], ox = -dz / d, oz = dx / d;
    const def = { ...ATV_ERNO_LAT, takar: { pos: mid, r: 30 },
      kamera: [
        { t: 0, pos: [mid[0] + ox * 3.2, 1.7, mid[1] + oz * 3.2], nez: [mid[0], 1.4, mid[1]], fov: 42 },
        { t: 4.4, pos: [mid[0] + ox * 2.8, 1.7, mid[1] + oz * 2.8], nez: [mid[0], 1.45, mid[1]], fov: 38 },
        // közeli oldalról, a kettejük közti résből (mögüled a saját tested takarta a kép felét)
        { t: 4.5, vagas: true, pos: this._valllon(nx, nz, jx, jz, 1.0, 0.95, 1.62), nez: [nx, 1.52, nz], fov: 34 },
        { t: 13, pos: this._valllon(nx, nz, jx, jz, 0.95, 0.8, 1.62), nez: [nx, 1.52, nz], fov: 31 },
      ].map(k => ({ ...k, pos: [k.pos[0], k.pos[1] + this._satorY() - this._talaj(k.pos[0], k.pos[2]), k.pos[2]], nez: [k.nez[0], k.nez[1] + this._satorY() - this._talaj(k.nez[0], k.nez[2]), k.nez[2]] })),
      sorok: ATV_ERNO_LAT.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._atv(def, { vege: () => { this._dontesMutat(D_ERNO); } });
  }
  _ernoValaszt(o) {
    const H = this.H, J = this.J, C = H.csere;
    H.ernoValasz = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'erno');
    if (o.id === 'fejel') { this._mond(o.sor.ki, o.sor.szoveg, 2.0); J.eroszak?.hangok?.play?.('nehez', null, {}); this._ernoHarcIndit(); return true; }
    const reszeg = (H.reszeg || 0) >= P5.reszeg.alkuHatar, s = o.id === 'blof' && !reszeg ? o.sorJozan : o.sor;
    this._mond(s.ki, s.szoveg, 4.2);
    if (o.id === 'fizet') { J.E.core.money -= P5.penz.ernoHallgatas; J.hang?.play?.('penz_papir', { vol: 0.7 }); J.felirat('A BORÍTÉK', `${FT(P5.penz.ernoHallgatas)} Ft Halmi Ernőnek. „Bizonyítéknak.”`, 3.6); H.boritekOdaadva = true; }
    this._utan(4.4, () => { const f = this.fig.erno; if (f) { const [x, z] = this._w(...HELY.ernoUl); f.obj.position.set(x, this._satorY(), z); f.ry = Math.PI / 2; f.obj.rotation.y = f.ry; f.ultet(); } });
    C.gyanu = 0; H.fazis = 'tanc';
    return true;
  }
  _ernoHarcIndit() {
    const J = this.J, H = this.H, Er = J.eroszak, f = this.fig.erno; if (!Er || this.vk || !f) return;
    f.ul = false; f.alapKlip = 'all';
    this._eletero();
    this.vk = Er.verekedes([f.obj], { jatekos: true, egymas: false, csapatok: [[f.obj]], frissit: false, kovetkezmeny: false, sebzes: P5.verekedes.npcSebzes });
    this.harcos.add(f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id); if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    H.fazis = 'harc'; this.harcT = 0; this.sorT = 1.5; this.sorUtolso = []; this.harcSorok = ERNO_HARC_SOROK; this.harcIds = ['erno']; H.kudarcTipus = 'erno';
    this._tanuKi();
    this._napl('harc+', true);
  }
  _kovetkezoCsere() { /* a csere ott folytatódik, ahol abbamaradt (a hordó nálad marad) */ }
  _lacikaAtv() {
    const H = this.H, J = this.J; H.fazis = 'atv';
    const [tx, tz] = this._w(SATOR.tisztaHordo.x - 1.6, SATOR.tisztaHordo.z - 1.8), p = J.jatekosPoz();
    const f = this._uj('lacika', figuraSpec('lacika'), tx, tz, Math.atan2(p.x - tx, p.z - tz), NEV.lacika);
    f.obj.position.y = this._talaj(tx, tz);
    const jx = p.x, jz = p.z, dx = jx - tx, dz = jz - tz, d = Math.hypot(dx, dz) || 1, ox = -dz / d, oz = dx / d;
    this._nez(jx, jz, tx, tz, 1.55);
    const def = { ...ATV_LACIKA_KOCSI, takar: { pos: [tx, tz], r: 20 },
      kamera: [
        { t: 0, pos: [(jx + tx) / 2 + ox * 3.0, 1.8, (jz + tz) / 2 + oz * 3.0], nez: [(jx + tx) / 2, 1.3, (jz + tz) / 2], fov: 42 },
        { t: 4.2, pos: [(jx + tx) / 2 + ox * 2.6, 1.75, (jz + tz) / 2 + oz * 2.6], nez: [(jx + tx) / 2, 1.35, (jz + tz) / 2], fov: 38 },
        { t: 4.3, vagas: true, pos: [jx - dx * 0.38, 1.62, jz - dz * 0.38], nez: [tx, 1.6, tz], fov: 30 },
        { t: 12, pos: [jx - dx * 0.44, 1.62, jz - dz * 0.44], nez: [tx, 1.6, tz], fov: 27 },
      ],
      sorok: ATV_LACIKA_KOCSI.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._atv(def, { vege: () => this._dontesMutat(D_LACIKA_HORDO) });
  }
  _lacikaValaszt(o) {
    const H = this.H, J = this.J, C = H.csere;
    H.lacikaValasz = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'lacika');
    this._mond(o.sor.ki, o.sor.szoveg, 4.2);
    J.kezek?.kezbe(null); C.nalad = null; C.kesz = true; H.pont.liter = true;
    const f = this.fig.lacika;
    if (o.id === 'megitat' && f) {
      // Lacika megissza a saját metanolját: tántorog, a szemét dörzsöli, elesik (a falu emlékezetében: megvakult)
      f.sz.anim('iszik', { utana: 'ijedt' });
      this._utan(2.0, () => { f.sz.anim('megrezzen', { utana: 'ijedt' }); J.hang?.play?.('ui_click', { pitch: 0.4, vol: 0.4 }); });
      this._utan(3.4, () => { const Er = J.eroszak, F = Er?._F(f.obj); if (F) { const A = Er._A(F); A.hp = 1; Er.serul(f.obj, { sebz: 30, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(0, 0.2, 1), zona: 'test', tamado: 'jatekos', loki: 0.2, stop: 0.01, ver: 0 }); } });
      this.TS.flag.lacika_vak = true;
    } else if (o.id === 'kiont') {
      J.hang?.play?.('vodor', { vol: 0.7, pitch: 0.8 });
      if (f) this._utan(3.4, () => { const [x, z] = this._w(-8, -18); f.setal(x, z, null, () => { f.torol(); delete this.fig.lacika; }, 1.5); });
    } else {
      J.hang?.play?.('ajto_csapas', { vol: 0.5 }); this.TS.flag.metanol_bizonyitek = true;
      if (f) this._utan(3.4, () => { const [x, z] = this._w(-8, -18); f.setal(x, z, null, () => { f.torol(); delete this.fig.lacika; }, 1.5); });
    }
    this._napl('lacika:' + o.id, true);
    this._utan(o.id === 'megitat' ? 6.4 : 5.2, () => { this._cetliMutat(5); if (this.L?.id === 'csere') this._kov(); });
    H.fazis = 'vege';
    return true;
  }

  // ================================================================ 7. menyasszonytánc
  _menyBe() {
    const H = this.H, J = this.J;
    this._vendegekAll(); if (!this.tancolok.length) this._tancIndit();
    this.zene.szol('menyasszony', { vol: 0.85 });
    const megy = () => {
      const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + P5.ido.menyasszony * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      // a menyasszony a parkett közepére, a táncolók köré (kört állnak)
      const m = this.tancolok[0]; if (m) { m.allo = true; }
      this.fig.vofely || this._ujS('vofely', ...HELY.vofely, Math.PI);
      if (!this.kellek.botKez && this.fig.vofely && !this.fig.vofely.sz?.kellek) { const b = vofelybot(); J.scene.add(b); this.kellek.botKez = b; this.atv.sajat(b); }
      const [jx, jz] = this._w(0.4, 3.0), [mx, mz] = this._w(...HELY.menyasszony); this._nez(jx, jz, mx, mz, 1.5);
      this._menyAtv();
    };
    H.fazis = 'atv';
    J.fade ? J.fade(megy, 0.6) : megy();
  }
  _menyAtv() {
    const def = this._relDef(ATV_MENYASSZONY);
    this._atv(def, {
      esemeny: e => { if (e.mit === 'menyBe') this._menyHelyre(); },
      vege: () => this._dontesMutat(D_MENYASSZONY),
    });
  }
  /** A menyasszony a parkett közepén áll (a tánc-kör megáll körülötte). */
  _menyHelyre() {
    const m = this.tancolok[0]; if (!m) return;
    const [x, z] = this._w(...HELY.menyasszony); m.menekul = true; m.f.seta = null; m.f.obj.position.set(x, this._satorY() + SATOR.parkett.h, z); m.f.ry = 0; m.f.obj.rotation.y = 0; m.f.alapKlip = 'all'; m.f.sz.anim('all');
    this.fig.menyasszony = m.f; m.f.id = 'menyasszony';
  }
  _menyValaszt(o) {
    const H = this.H, J = this.J;
    if (o.kell === 'boritek' && !this._boritekVan()) { this._mond('vofely', 'Az a boríték üres, pesti! Abban csak a pénzügyőr szaga van!', 3.2); return false; }
    H.menyValasz = o.id;
    this._mond(o.sor.ki, o.sor.szoveg, 4.2);
    if (o.id === 'tancol') { J.E.core.money -= P5.penz.menyasszony; J.hang?.play?.('penz_papir', { vol: 0.6 }); this._menyTanc(); }
    else if (o.id === 'boritek') { J.E.core.money -= P5.penz.ernoHallgatas; J.hang?.play?.('penz_papir', { vol: 0.8 }); J.felirat('FÉLMILLIÓ', 'Ernő borítéka a menyasszony kalapjában. Ernő látta.', 3.8); this.TS.flag.erno_boritek_menyasszony = true; this._menyTanc(); }
    else this._utan(4.4, () => this._menyVege());
    this._napl('meny:' + o.id, true);
    return true;
  }
  /** A válasz választható-e (a pénz: a boríték és Ernő félmilliója csak akkor, ha van nálad). */
  _lehet(o) {
    const D = this.dontesD, m = this.J.E.core.money;
    if (o.kell === 'boritek') return this._boritekVan();
    if (D === D_ERNO && o.id === 'fizet') return m >= P5.penz.ernoHallgatas;
    if (D === D_TONI && o.id === 'fizet') return m >= P5.penz.tonikivaltas;
    return true;
  }
  _boritekVan() { const H = this.H; return !H.boritekOdaadva && this.J.E.core.money >= P5.penz.ernoHallgatas; }
  /** A tánc a menyasszonnyal: rövid, rendezett kép (a menyasszony forog a játékos előtt, a vendégek tapsolnak). */
  _menyTanc() {
    const m = this.fig.menyasszony, J = this.J; if (!m) { this._menyVege(); return; }
    const x0 = m.obj.position.x, z0 = m.obj.position.z;   // ahol a menyasszony most áll (a tánc közben elmozdulhatott)
    m.sz.anim('tanc') || m.sz.anim('tancol');
    for (const d of this.tancolok.slice(1)) {
      if (!d.menekul) { d.menekul = true; d.f.sz.anim('orul'); }
      // a tapsoló kör hátrébb lép: a menyasszony körül 1,9 m szabad (különben egy vendég állt elé — 33. kocka)
      const o = d.f.obj, vx = o.position.x - x0, vz = o.position.z - z0, dd = Math.hypot(vx, vz) || 1e-3;
      if (dd < 1.9) { o.position.x = x0 + vx / dd * 1.9; o.position.z = z0 + vz / dd * 1.9; }
      d.f.ry = Math.atan2(x0 - o.position.x, z0 - o.position.z); o.rotation.y = d.f.ry;
    }
    const def = { id: 'p5_menytanc', hossz: 7, takar: { pos: [x0, z0], r: 30 },
      kamera: [
        // daru-szerű félkör 3 m-ről, fejmagasság fölül: a körbeálló vendégek feje nem takar (2026-12-14: 33. kocka)
        { t: 0, pos: [x0 + 2.4, 2.35, z0 + 2.0], nez: [x0, 1.2, z0], fov: 40 },
        { t: 3.5, pos: [x0 - 0.4, 2.25, z0 + 3.1], nez: [x0, 1.2, z0], fov: 38 },
        { t: 7, pos: [x0 - 2.6, 2.2, z0 + 1.6], nez: [x0, 1.2, z0], fov: 37 },
      ].map(k => ({ ...k, pos: [k.pos[0], k.pos[1] + this._satorY() - this._talaj(k.pos[0], k.pos[2]), k.pos[2]], nez: [k.nez[0], k.nez[1] + this._satorY() - this._talaj(k.nez[0], k.nez[2]), k.nez[2]] })),
      sorok: [{ id: 'p5_mt_2', t: 0.5, ig: 6.5, ki: NEV.vofely, szoveg: 'Húzd, zenekar! A pesti a menyasszonnyal! Ricsi, ne nézz ide!' }] };
    this.anim.push({ t: 0, dur: 7, f: u => { m.obj.rotation.y = u * Math.PI * 3; } });
    this._atv(def, { vege: () => { this._menyVege(); } });
  }
  _menyVege() { this.zene.menyVege(); const H = this.H; if (H.fazis === 'menyVege') return; H.fazis = 'menyVege'; this._cetliMutat(4); if (this.L?.id === 'menyasszony') this._kov(); }
  _menyasszony() { /* a döntés és az átvezető viszi */ }

  // ================================================================ 8. Dzsenifer műsora (árnyjáték a lepedő mögött)
  _sztriptizBe() {
    const H = this.H, J = this.J;
    this._vendegekAll();
    H.fazis = 'atv';
    const megy = () => {
      const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + P5.ido.sztriptiz * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      // a táncolók leülnek / félreállnak: a parkett üres, a vendégek a színpad felé fordulnak
      for (const d of this.tancolok) { d.f.torol(); } this.tancolok = []; delete this.fig.menyasszony;
      const S = SATOR, L = lepedo();
      this._kellekS('lepedo', L, 0, S.lepedo.z, S.szinpad.h, 0);
      // Dzsenifer a lepedő mögött: fekete sziluett (ruhában; csak az árnyéka látszik át)
      const d = this._ujS('dzseni', 0, S.lepedo.z - 0.55, 0, figuraSpec('dzseni', 1));
      d.obj.position.y = this._satorY() + S.szinpad.h;
      const fek = new THREE.MeshBasicMaterial({ color: 0x050403 });
      d.obj.traverse(o => { if (o.isMesh) { o.material = fek; o.castShadow = false; } });
      d.kezi = true; d.sz.anim('tanc') || d.sz.anim('tancol');
      this.zene.szol('lagzi', { vol: 0.7 });
      const [jx, jz] = this._w(0.6, 6.5), [lx, lz] = this._w(0, S.lepedo.z); this._nez(jx, jz, lx, lz, 1.8);
      this._sztriptizAtv();
    };
    J.fade ? J.fade(megy, 0.6) : megy();
  }
  _sztriptizAtv() {
    const def = this._relDef(ATV_SZTRIPTIZ);
    this._atv(def, {
      esemeny: e => this._sztriptizEsemeny(e),
      vege: () => {
        const L = this.kellek.lepedo; if (L) { L.userData.lampa.intensity = 0; L.userData.lap.material.emissiveIntensity = 0; }
        this.fig.dzseni?.torol(); delete this.fig.dzseni;
        for (const k of ['ruha1', 'ruha2']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; }
        this._cetliMutat(4);
        if (this.L?.id === 'sztriptiz') this._kov();
      },
    });
  }
  _sztriptizEsemeny(e) {
    const J = this.J, L = this.kellek.lepedo, S = SATOR;
    if (e.mit === 'lepedoBe' && L) {
      L.userData.lampa.intensity = 14; L.userData.lap.material.emissiveIntensity = 0.9; L.userData.lap.material.opacity = 0.62;
      for (const fl of this.sator?.fenyek || []) { fl.userData.e0 ??= fl.intensity; fl.intensity = fl.userData.e0 * 0.35; }
      for (const f of this.vendegek) f.nez(L.position.clone().setY(L.position.y + 1.6));
    }
    if ((e.mit === 'ruhaRepul' || e.mit === 'ruhaRepul2')) {
      const k = e.mit === 'ruhaRepul' ? 'ruha1' : 'ruha2', r = ruhadarab(k === 'ruha1' ? 'melltarto' : 'sal');
      const [ax, az] = this._w(0.3, S.lepedo.z - 0.3), cel = k === 'ruha1' ? this._w(...HELY.pap) : this._w(3.6, 1.5), y0 = this._satorY() + S.szinpad.h + 2.2, y1 = this._satorY() + 1.1;
      r.position.set(ax, y0, az); J.scene.add(r); this.kellek[k] = r; this.atv.sajat(r);
      this.anim.push({ t: 0, dur: e.atugorva ? 0.01 : 2.1, f: u => { r.position.set(ax + (cel[0] - ax) * u, y0 + (y1 - y0) * u + Math.sin(Math.PI * u) * 1.6, az + (cel[1] - az) * u); r.rotation.set(u * 5, u * 7, u * 3); } });
      J.hang?.play?.('g_nevetes', { vol: 0.7 });
    }
    if (e.mit === 'meghajol') { const d = this.fig.dzseni; d?.sz.anim('orul'); J.hang?.play?.('g_nevetes', { vol: 0.9 }); }
    if (e.mit === 'vege' && L) { for (const fl of this.sator?.fenyek || []) if (fl.userData.e0) fl.intensity = fl.userData.e0; }
  }
  _sztriptiz() { /* az átvezető viszi */ }

  // ================================================================ 9. a fordulat a sátor mögött
  _fordulatBe() {
    const S = SATOR;
    this.kellek.lepedo?.removeFromParent(); delete this.kellek.lepedo;
    const [dx, dz] = HELY.dzseniHatul;
    const d = this._ujS('dzseni', dx, dz, 0.25, figuraSpec('dzseni', 1));
    d.alapKlip = 'all'; d.sz.anim('all');
    this.H.fazis = null;
  }
  _fordulat() {
    const H = this.H, J = this.J, p = J.jatekosPoz();
    if (H.fazis === 'atv') return;
    const [dx, dz] = this._w(...HELY.dzseniHatul);
    if (tav(p, dx, dz) > P5.tav.dzseniHatul) return;
    H.fazis = 'atv';
    const [jx, jz] = this._w(...HELY.jatekosHatul); this._nez(jx, jz, dx, dz, 1.55);
    const d = this.fig.dzseni; if (d) { d.ry = Math.atan2(jx - dx, jz - dz); d.obj.rotation.y = d.ry; }
    this._atv(this._relDef(ATV_FORDULAT), {
      esemeny: e => {
        if (e.mit === 'zeneLeall') { this.zene.szol('feszult'); J.hang?.play?.('hordo', { vol: 0.8, pitch: 0.6 }); }
      },
      vege: () => {
        H.fordulat = true; this.TS.flag.gyilkos_erno_lajos = true; this.TS.flag.konyveles_erdeszlak = true;
        J.felirat('A GYILKOS', 'Halmi Ernő. Bokor Lajos parancsára. A pályázati csalás miatt.', 4.6);
        this._kov();
      },
    });
  }

  // ================================================================ 10. a vőfély lő
  _vofelyBe() {
    const H = this.H, J = this.J;
    this._vendegekAll();
    const v = this.fig.vofely || this._ujS('vofely', ...HELY.vofely, Math.PI);
    v.obj.position.set(...(() => { const [x, z] = this._w(...HELY.vofely); return [x, this._satorY() + SATOR.parkett.h, z]; })());
    this.kellek.botKez?.removeFromParent(); delete this.kellek.botKez;
    if (!this.kellek.puskaKez) { const pu = vofelyPuska(); J.scene.add(pu); this.kellek.puskaKez = pu; this.atv.sajat(pu); }
    if (!this.zene.akt) this.zene.szol('feszult', { vol: 0.8 });
    if (H.fazis === 'ujraHarc') { this._vofelyHarc(); return; }
    // a játékos a sátor mögül jön: a bejárat felől lát rá
    const [jx, jz] = this._w(1.6, 3.6), [vx, vz] = this._w(...HELY.vofely); this._nez(jx, jz, vx, vz, 1.6);
    v.ry = Math.atan2(jx - vx, jz - vz); v.obj.rotation.y = v.ry;
    H.fazis = 'atv';
    this._atv(this._relDef(ATV_VOFELY), {
      esemeny: e => { if (e.mit === 'levegobe') this._lo(true); },
      vege: () => { this._nez(jx, jz, vx, vz, 1.6); this._vofelyHarc(); },
    });
  }
  /** A vőfély lövése: torkolattűz, a sörétes dörej, és ha nem a levegőbe, a találat esélye a távolsággal csökken. */
  _lo(levegobe = false) {
    const J = this.J, v = this.fig.vofely; if (!v || !v.obj.parent) return;
    const pu = this.kellek.puskaKez, p0 = (pu || v.obj).getWorldPosition(_v2).clone(); p0.y += levegobe ? 0.6 : 0.1;
    J.fegyver?.hangok?.play?.('soretes', p0);
    J.razas?.(levegobe ? 0.2 : 0.3);
    const fl = new THREE.PointLight(0xffc070, 30, 9, 2); fl.position.copy(p0); J.scene.add(fl);
    const vill = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false })); vill.position.copy(p0); J.scene.add(vill);
    this.anim.push({ t: 0, dur: 0.09, f: () => {}, kesz: () => { fl.removeFromParent(); vill.removeFromParent(); vill.geometry.dispose(); } });
    this._napl(levegobe ? 'loves:levego' : 'loves', true);
    if (levegobe) { this.zene.szol('leall'); this._panik(); return; }
    const Er = J.eroszak, p = J.jatekosPoz(), d = tav(p, p0.x, p0.z), V = P5.vofelyLoves;
    const esely = V.talalat * Math.max(0, 1 - d / V.tav);
    if (Er && Math.random() < esely) { const F = Er._F(v.obj); if (F) Er._jatekosKap(F, V.sebz); this.talalatDb = (this.talalatDb || 0) + 1; }
  }
  /** Pánik: a vendégek felugranak és kifutnak a sátorból (a bejárat és az oldalak felé), a zenekar a színpad mögé. */
  _panik() {
    if (this.panikVolt) return; this.panikVolt = true;
    const [sx, sz] = this._sator(), J = this.J;
    const ki = (f, i) => { f.ul = false; f.alapKlip = 'all'; f.nez(null); const a = (i * 2.399) % (Math.PI * 2), r = 26 + (i % 5) * 3; const x = sx + Math.cos(a) * r, z = sz + Math.abs(Math.sin(a)) * r + 6; f.setal(x, z, null, () => { f.obj.visible = false; f.elment = true; }, 3.4 + (i % 3) * 0.4); f.sz.anim('rohan', { sebesseg: 1.1 }) || f.sz.anim('fut'); };
    this.vendegek.forEach(ki);
    for (const d of this.tancolok) { d.menekul = true; ki(d.f, 30); }
    for (const id of ['kovacsne', 'jegyzo', 'primas', 'billentyus', 'pap']) { const f = this.fig[id]; if (f) { f.kezi = false; ki(f, id.length * 3); } }
    for (const id of ['lajos', 'erno']) { const f = this.fig[id]; if (f && !this._fekszik(id)) { f.ul = false; f.alapKlip = 'ijedt'; f.sz.anim('ijedt'); } }
    this._zajKi();
    J.hang?.play?.('g_nevetes', { vol: 0.0 });
    this._napl('panik', true);
  }
  _vofelyHarc() {
    const H = this.H, v = this.fig.vofely; if (!v) return;
    this._eletero();
    v.kezi = true; v.alapKlip = 'all_feszes'; v.sz.anim('all_feszes');
    H.fazis = 'harc'; H.kudarcTipus = 'vofely'; this.loT = P5.vofelyLoves.elsoMp; this.harcT = 0; this.sorT = 2.4; this.sorUtolso = []; this.harcSorok = VOFELY_SOROK;
    if (!this.panikVolt) this._panik();
    this._napl('harc+', true);
  }
  _vofely(dt) {
    const H = this.H, J = this.J, v = this.fig.vofely;
    if (H.kudarc || H.fazis !== 'harc' || !v) return;
    this.harcT += dt;
    const hp = J.eroszak?.hp(v.obj), le = !v.obj.parent || (hp && (hp.ki === 'ko' || hp.ki === 'halott'));
    if (le) {
      H.fazis = 'vege'; H.vofely = hp?.ki === 'halott' ? 'halott' : 'ko';
      this.kellek.puskaKez?.removeFromParent(); delete this.kellek.puskaKez;
      // a vőfélybot is a földre esik (nem marad egyedül állva a kezének helyén — 45. kocka, lebegés)
      // a szereplő-csomag vőfélyének saját botja (Szereplo.kellek, a kézhez igazítva) a rongybaba alatt függőlegesen állt
      // (2026-12-14, 45. kocka — lebegés); padlóra fektetve is rossz tengelyen állt fel, ezért a KO-nál leválik és kikerül
      // a jelenetből. A jó változathoz a szereplő-csomag rongybaba-kelléke kell (a bot a csuklóval együtt essen).
      { const K = v.sz?.kellek; if (K?.obj && K.tipus === 'vofelybot') v.sz.kellek = null;
        // a rongybaba a figura másolatából épül (eroszak), a bot azzal együtt is másolódik: péntek este csak a vőfélynek van
        // botja, így név szerint minden példány kikerül — most és egy fél másodperc múlva (a rongybaba később születhet)
        const ki = () => { const le = []; J.scene.traverse(o => { if (o.name === 'vofelybot' || o.name === 'pentek:vofelybot') le.push(o); }); for (const o of le) o.removeFromParent(); return le.length; };
        if (this.kellek.botKez) delete this.kellek.botKez;
        this._napl('vofelybotKi:' + ki()); this._utan(0.5, () => ki()); }
      { const pu = vofelyPuska(); const w = v.obj.getWorldPosition(_v); this._kellek('puskaFold', pu, w.x + 0.6, w.z + 0.3, 0.05, 0.8); pu.rotation.z = Math.PI / 2; }
      this.zene.le(2.0);
      this._mond('kovacs', H.vofely === 'halott' ? '(csend) Hát. Ezt a verset nem fogja befejezni.' : 'Kiütötted a vőfélyt. A lagzi hivatalosan véget ért.', 3.6, 0.8);
      this._utan(5.0, () => this._mond('dzseni', 'Vigyél haza. Elsőnek akarok elmenni. Ez a szabályom.', 3.6));
      this._utan(9.0, () => { this._cetliMutat(5); if (this.L?.id === 'vofely') this._kov(); });
      this._napl('vofely:' + H.vofely, true);
      return;
    }
    // a vőfély a játékos felé fordul, és lő (állva; ha tántorog vagy fekszik, nem)
    const p = J.jatekosPoz(), o = v.obj.position;
    if (!hp?.ki) { v.obj.rotation.y += (Math.atan2(p.x - o.x, p.z - o.z) - v.obj.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI; this.loT -= dt; if (this.loT <= 0) { this.loT = rnd(...P5.vofelyLoves.koz); this._lo(false); } }
    this.sorT -= dt;
    if (this.sorT <= 0) { this.sorT = rnd(4.5, 7); const jo = VOFELY_SOROK.filter(s => !this.sorUtolso.includes(s.szoveg) && this.fig[s.ki]); const s = jo[(Math.random() * jo.length) | 0]; if (s) { sor(NEV[s.ki], s.szoveg, 3.0); this.sorUtolso.push(s.szoveg); if (this.sorUtolso.length > 2) this.sorUtolso.shift(); } }
    if (this.harcT > P5.verekedes.maxMp) this._kudarc('A vőfély kifogyott a töltényből, és elsétált. Te nem.', 'R: újra', 'vofely');
  }

  // ================================================================ 11. haza, napzárás
  _esteBe() {
    const J = this.J;
    this.zene.le(1.5); this._zajKi();
    if (J.kezek?.targyId === 'lagzihordo') J.kezek.kezbe(null);
  }
  _este() {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    if (H.fazis === 'zaras') { if (q('.h1-zaras').classList.contains('be')) J.zarolva = true; return; }
    const [sx, sz] = this._sator();
    if (Object.keys(this.fig).length && tav(p, sx, sz) > 160) { for (const f of Object.values(this.fig)) f.torol(); this.fig = {}; for (const f of this.vendegek) f.torol(); this.vendegek = []; }
    const [hx, hz] = P5.hely.haza;
    if (tav(p, hx, hz) < P5.tav.haza) this.zaras();
  }
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras';
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + P5.ido.este * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const Sz = J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
      const oles = Sz.ma.oles || 0, ko = Sz.ma.ko || 0;
      if (H.pont.ivas == null) H.pont.ivas = true;
      const bekesAg = H.toniValasz !== 'verekedes' && H.ernoValasz !== 'fejel' && H.lacikaValasz !== 'megitat';
      const c = oles >= P5.veresHatar ? 'veres' : bekesAg && H.vofely !== 'halott' ? 'bekes' : 'vegyes';
      H.cimke = c; H.szam = { oles, ko, penz: Math.round(J.E.core.money), liter: P5.liter.cel, ivott: H.ivott || 0 };
      J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      const el = q('.h1-zaras'), Z = ZARAS_PENTEK;
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = { bekes: 'Békés nap', vegyes: 'Vegyes nap', veres: 'Véres nap' }[c];
      el.querySelector('.sms').innerHTML = '';
      el.querySelector('.itelet').textContent = Z.falu[c];
      const reszek = [`${P5.liter.cel} liter a lagzin`, `kiütve ${ko}`, `halott ${oles}`, H.ivott ? `${H.ivott} feles` : 'józanul', H.lacikaValasz === 'bizonyitek' ? 'a metanol a csomagtartóban' : H.lacikaValasz === 'megitat' ? 'Lacika megvakult' : null];
      el.querySelector('.szam').textContent = reszek.filter(Boolean).join(' · ').replace(/^./, c => c.toUpperCase());
      el.querySelector('.kov').textContent = `${NAPOK[5].nev.toUpperCase()} — ${NAPOK[5].cim}`;
      el.dataset.cimke = c;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      const ernoKulcs = H.menyValasz === 'boritek' ? 'menyasszony' : H.ernoValasz || 'nincs';
      const sms = [Z.smsErno[ernoKulcs] || Z.smsErno.nincs, ...Z.sms];
      sms.forEach((m, i) => setTimeout(() => {
        try { E._sms(['erno', 'dzseni', 'feri'][i] || 'kovacs', m.ki, m.szoveg); } catch (x) { /* */ }
        const d = document.createElement('div'); d.className = 'uz'; d.innerHTML = '<b></b><span></span>';
        d.querySelector('b').textContent = m.ki; d.querySelector('span').textContent = m.szoveg;
        el.querySelector('.sms').appendChild(d); requestAnimationFrame(() => d.classList.add('be'));
        J.hang?.play?.('sms', { vol: 0.5 });
      }, 1000 + i * 1500));
      this._napl('zaras', true);
    };
    J.fade ? J.fade(megy) : megy();
    return true;
  }
  zarasCsuk() {
    const H = this.H; if (H?.fazis !== 'zaras' || !q('.h1-zaras').classList.contains('be')) return false;
    q('.h1-zaras').classList.remove('be'); this.J.zar(false); if (this.J.ui?.el) this.J.ui.el.style.display = '';
    H.kesz = true; H.lepes = K_PENTEK.lepesek.length; this.E.s.idoSzorzo = 1;
    this._torolMind(); this._hudKi(); q('.h1-cetli').classList.remove('be');
    return true;
  }

  // ================================================================ döntés
  _dontesMutat(D) {
    const J = this.J, H = this.H, el = q('.tt-valasz');
    H.fazis = 'dontes'; this.dontesD = D;
    el.innerHTML = '';
    D.valaszok.forEach((o, i) => {
      const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<kbd>${i + 1}</kbd><span></span>`;
      let s = o.szoveg; if (D === D_TONI && o.id === 'fizet') s = s.replace('$ar', FT(P5.penz.tonikivaltas) + ' Ft');
      if (!this._lehet(o)) b.classList.add('tilt');
      b.querySelector('span').textContent = s; el.appendChild(b);
    });
    const tipp = document.createElement('div'); tipp.className = 'tt-tipp'; tipp.textContent = '1–' + D.valaszok.length; el.appendChild(tipp);
    el.classList.add('be');
    sor(null, D.kerdes);
    J.zar(true);
    this._napl('dontes+');
  }
  valaszt(i) {
    const J = this.J, H = this.H; if (H?.fazis !== 'dontes') return false;
    const D = this.dontesD, o = D?.valaszok[i]; if (!o) return false;
    if (!this._lehet(o)) { J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.5 }); this._mond('jatekos_belso', 'Nincs nálad ennyi pénz.', 2.2); return false; }
    q('.tt-valasz').classList.remove('be'); sorKi();
    J.hang?.play?.('ui_click', { pitch: 1.2, vol: 0.6 });
    J.zar(false);
    this._napl('valasz:' + o.id, true);
    H.fazis = 'akcio'; this.idoz = [];
    if (D === D_IVAS) return this._ivasValaszt(o);
    if (D === D_TONI) return this._toniValaszt(o);
    if (D === D_ERNO) return this._ernoValaszt(o);
    if (D === D_LACIKA_HORDO) return this._lacikaValaszt(o);
    if (D === D_MENYASSZONY) return this._menyValaszt(o);
    return false;
  }

  // ================================================================ erőszak-események
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz || !this.aktiv()) return;
    if (e.tamado === 'jatekos' || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    if (e.tipus === 'jatekosKo') {
      const L = this.L?.id;
      if (L === 'dzseni' && H.fazis === 'harc') this._kudarc('Tóni kiütött. Dzsenifer a Csillagban táncol ma este.', 'R: újra a verekedés', 'toni');
      else if (L === 'csere' && H.fazis === 'harc') this._kudarc('Halmi Ernő kiütött. Harminc év gyakorlat.', 'R: újra', 'erno');
      else if (L === 'vofely' && H.fazis === 'harc') this._kudarc('A vőfély eltalált. Szép a menyasszony, szép a vőlegény.', 'R: újra', 'vofely');
    }
  }

  // ================================================================ kudarc, újra
  _kudarc(ok, alatta, tipus) {
    const H = this.H; if (H.kudarc) return;
    H.kudarc = ok; H.kudarcTipus = tipus; H.kudarcDb = (H.kudarcDb || 0) + 1;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
    this._kartya('Elbukott', ok, alatta, 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    this._napl('kudarc', true);
  }
  _jatekosTalpra() {
    const J = this.J, Er = J.eroszak; if (!Er) return;
    const P = Er.jatekosAll; P.hp = P.max; P.ko = false; Er.hud?.ko.classList.remove('be'); if (Er._zaroltuk) { J.zarolva = false; Er._zaroltuk = false; }
  }
  ujra() {
    const H = this.H; if (!H?.kudarc) return false;
    const vissza = () => {
      H.ujra = (H.ujra || 0) + 1; H.kudarc = null; this._kartyaKi();
      const J = this.J, Er = J.eroszak, tip = H.kudarcTipus;
      try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; this.harcos.clear();
      this._jatekosTalpra();
      if (tip === 'toni') { for (const id of ['toni', 'toniHaver']) { const f = this.fig[id]; if (f && Er) Er.eleszt(f.obj); } this._eletero(); this._toniHely(true); H.fazis = null; this._toniHarcIndit(); }
      else if (tip === 'erno') { const f = this.fig.erno; if (f && Er) Er.eleszt(f.obj); this._eletero(); H.fazis = null; this._ernoHarcIndit(); }
      else if (tip === 'vofely') { const v = this.fig.vofely; if (v && Er) Er.eleszt(v.obj); this._eletero(); const [x, z] = this._w(...HELY.vofely); if (v) v.obj.position.set(x, this._satorY() + SATOR.parkett.h, z); const [jx, jz] = this._w(1.6, 3.6); this._nez(jx, jz, x, z, 1.6); this._vofelyHarc(); }
      else if (tip === 'tanc') {
        // a csárdás elölről: a hordó a pulton a mérgezett, a tiszta a sátor mögött, a gyanú nulla, a bejáratnál kezded
        J.kezek?.kezbe(null); H.csere = { kesz: false, nalad: null, gyanu: 0, t: 0 }; this.csereT = 0; this.ernoT = 0; this.ernoSzolt = 0; this.tancT = 0;
        this._hordokAll();
        const [bx, bz] = this._w(...HELY.belepo), [px, pz] = this._w(0, -3); this._nez(bx, bz, px, pz, 1.4);
        H.fazis = 'tanc'; this._mond('vofely', VOFELY_TANC.szoveg, 3.6, 0.3);
      }
      this._napl('ujra', true);
    };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    const H = this.H, J = this.J; if (!H || H.kesz || J.mod !== 'jatek' || !this.aktiv()) return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (H.fazis === 'zaras' && q('.h1-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'dontes') { const n = (this.dontesD?.valaszok.length) || 0, m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= n) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (this.atv.fut) return;
    if (e.code === 'KeyR' && H.kudarc) { elnyel(); this.ujra(); return; }
    if (e.code !== 'KeyE' || J.zarolva) return;
    if (e.repeat) { if (this._eTartas()) elnyel(); return; }
    if (this._tisztaFel() || this._asztalIszik()) { elnyel(); return; }
    if (this._eTartas()) { elnyel(); J.bemenet?.keys?.add('KeyE'); }
  }
  _eTartas() {
    const H = this.H, p = this.J.jatekosPoz();
    if (this.L?.id === 'csere' && H.fazis === 'tanc' && H.csere?.nalad === 'tiszta') { const [x, z] = this._w(...HELY.hordoPult); return tav(p, x, z) < P5.tav.hordo; }
    return false;
  }
  /** E egy vendégasztal mellett (a lagzin, üres kézzel): egy feles. A 3. pont ezzel bukik. */
  _asztalAlatt() {
    const L = this.L?.id; if (!['csere', 'menyasszony', 'fordulat', 'lagzi'].includes(L) || !this.sator || this.H.csere?.nalad) return false;
    if (L === 'lagzi' && this.H.fazis !== 'atv' && !this.vendegek.length) return false;
    const p = this.J.jatekosPoz(), [sx, sz] = this._sator(), lx = p.x - sx, lz = p.z - sz;
    for (const r of SATOR.asztalSor) if (Math.abs(lx - r.x) < P5.tav.ivas && lz > r.z0 - 0.3 && lz < r.z1 + 0.3) return true;
    return false;
  }
  _asztalIszik() { if (!this._asztalAlatt() || this.H.fazis === 'harc') return false; this._iszik('asztal'); this.J.felirat('EGY FELES', 'Nagyapáé. Lagzin. Persze.', 2.4); return true; }

  // ================================================================ gyerekek a lagzi és az állomás környékén: rejtve (kemény határ)
  _kozep() {
    const L = this.L; if (!L) return null;
    if (['allomas', 'dzseni'].includes(L.id)) return P5.hely.allomasPad;
    if (['lagzi', 'csere', 'menyasszony', 'sztriptiz', 'fordulat', 'vofely'].includes(L.id)) return this._sator();
    return null;
  }
  _gyerekRejt(dt) {
    const K = this._kozep(); if (!K) { if (this.rejtett.length) this._gyerekVissza(); return; }
    this.gyT = (this.gyT || 0) - dt; if (this.gyT > 0) { for (const r of this.rejtett) if (r.o.visible) r.o.visible = false; return; }
    this.gyT = 0.5;
    const Er = this.J.eroszak; if (!Er) return;
    for (const F of Er.lakok?.lista || []) {
      if (!Er.gyerek(F)) continue;
      const w = F.obj.getWorldPosition(_v); if (Math.hypot(w.x - K[0], w.z - K[1]) > 110) continue;
      if (this.rejtett.some(r => r.o === F.obj)) continue;
      if (F.n) F.n.rejt = true;
      F.obj.visible = false; this.rejtett.push({ o: F.obj, n: F.n });
    }
  }
  _gyerekVissza() { for (const r of this.rejtett) { if (r.n) r.n.rejt = false; r.o.visible = true; } this.rejtett = []; }

  // ================================================================ HUD
  _kartya(fent, cim, alatta = '', mp = 4, marad = false) {
    const el = q('.kd-kartya');
    el.querySelector('small').textContent = fent; el.querySelector('b').textContent = cim; el.querySelector('span').textContent = alatta;
    el.classList.toggle('kudarc', marad); el.classList.add('be');
    clearTimeout(this.kartyaT); clearTimeout(this.T.hetfo?.kartyaT); clearTimeout(this.T.kedd?.kartyaT);
    if (!marad) this.kartyaT = setTimeout(() => el.classList.remove('be'), mp * 1000);
  }
  _kartyaKi() { q('.kd-kartya')?.classList.remove('be', 'kudarc'); }
  /** Ernő szeme: a gyanúmérő (saját kis HUD-elem a #tt gyökérben). */
  _szem() {
    let el = q('.p5-szem');
    if (!el) {
      el = document.createElement('div'); el.className = 'p5-szem';
      el.style.cssText = 'position:fixed;left:50%;top:13%;transform:translateX(-50%);display:none;align-items:center;gap:10px;padding:7px 14px;border-radius:18px;background:rgba(14,12,10,.62);color:#f2e6cc;font:600 14px/1.1 system-ui,sans-serif;letter-spacing:.02em;pointer-events:none;z-index:40;transition:background .15s';
      el.innerHTML = '<svg width="26" height="16" viewBox="0 0 26 16"><path d="M1 8 Q13 -4 25 8 Q13 20 1 8Z" fill="none" stroke="currentColor" stroke-width="2"/><circle class="b" cx="13" cy="8" r="3.6" fill="currentColor"/></svg><span class="n">Ernő</span><span class="s" style="display:inline-block;width:120px;height:7px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden"><i style="display:block;height:100%;width:0;background:#e8c070;transition:width .1s"></i></span><small class="t"></small>';
      q('.tt-sor').parentNode.appendChild(el);
    }
    return el;
  }
  _szemKi() { const el = q('.p5-szem'); if (el) el.style.display = 'none'; }
  _szemHud() {
    const H = this.H, el = this._szem();
    if (this.L?.id !== 'csere' || H.fazis !== 'tanc' || this.atv.fut || H.kudarc || !this.fig.erno || this._fekszik('erno')) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    const g = H.csere.gyanu, lat = !!this.ernoLat?.lat;
    el.querySelector('i').style.width = Math.round(g * 100) + '%';
    el.querySelector('i').style.background = g > 0.75 ? '#e85a3a' : '#e8c070';
    el.style.background = lat ? 'rgba(120,30,20,.72)' : 'rgba(14,12,10,.62)';
    el.querySelector('.n').textContent = lat ? 'Ernő lát' : this.ernoLat?.ok === 'takar' ? 'takarnak' : 'Ernő';
    const m = Math.max(0, P5.tanc.mp - H.csere.t), s = `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
    el.querySelector('.t').textContent = `koccintás ${s}`;
  }
  _cel() {
    const J = this.J, H = this.H, L = this.L; if (!L) return null;
    const p = J.jatekosPoz(), S = SATOR;
    switch (L.id) {
      case 'reggel': return [L.cel, ...P5.hely.pajta];
      case 'fozes': { const U = J.S.keziUst; return [U?.futo ? (U.edeny === 'elo' ? 'Az eleje csöpög: vágd le, ha tisztul.' : U.edeny === 'sziv' ? 'A szíve folyik. A végét is vágd le.' : 'Fűtsd az üstöt, figyeld a hőt.') : 'E az üstnél: a lagzi utolsó litere.', ...P5.hely.pajta]; }
      case 'allomas': return [L.cel, ...P5.hely.allomasPad];
      case 'dzseni': return H.fazis === 'harc' ? ['Tóni és a haverja. Mindkettő a földre.', null, null] : null;
      case 'lagzi': { const [x, z] = this._sator(); return [H.fazis === 'atv' ? null : L.cel, x, z + S.l / 2]; }
      case 'csere': {
        if (H.fazis === 'harc') return ['Halmi Ernő. A földre vele.', null, null];
        if (H.fazis !== 'tanc') return null;
        const C = H.csere;
        if (!C.nalad) { const [x, z] = this._w(S.tisztaHordo.x, S.tisztaHordo.z); return [tav(p, x, z) < P5.tav.kocsi ? 'E: egy tiszta hordó.' : 'A tiszta hordók a sátor mögött. Ernő nézi a parkettet.', x, z]; }
        if (C.nalad === 'tiszta') { const [x, z] = this._w(...HELY.hordoPult); return [tav(p, x, z) < P5.tav.hordo ? (this.csereT > 0.05 ? `Cseréled… ${Math.round(Math.min(1, this.csereT / P5.lopakodas.csereMp) * 100)}%` : 'Tartsd nyomva az E-t: csere.') : 'A pulthoz. A táncolók takarnak.', x, z]; }
        const [x, z] = this._w(S.tisztaHordo.x, S.tisztaHordo.z); return ['A mérgezett hordót vidd ki a sátor mögé.', x, z];
      }
      case 'fordulat': { const [x, z] = this._w(...HELY.dzseniHatul); return H.fazis === 'atv' ? null : [L.cel, x, z]; }
      case 'vofely': return H.fazis === 'harc' ? ['A vőfély lő! Közel, és üsd ki.', null, null] : null;
      case 'este': return [L.cel, ...P5.hely.haza];
    }
    return null;
  }
  aktivCel() {
    const c = this._cel(); if (!c || !c[0] || this.atv.fut) return null;
    return { cim: 'Péntek · Lagzi', szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: false, kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel');
    this._szemHud();
    let c = this._cel();
    if (c && !c[0]) c = null;
    // a lagzin az asztalnál: E-tipp (a 3. pont kísértése)
    if (c && this._asztalAlatt() && H.fazis !== 'harc') c = ['E: egy feles az asztalról. (A cetli szerint ne.)', c[1], c[2]];
    if (!c || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || H.kudarc || H.fazis === 'dontes' || H.fazis === 'zaras') { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = 'Péntek · Lagzi';
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', H.fazis === 'harc');
    cel.classList.add('be');
    const [, x, z] = c;
    if (x == null) { jel.classList.remove('be'); return; }
    _v.set(x, J.V.talaj(x, z) + 1.6, z).project(J.camera);
    const mogott = _v.z > 1; let sx = _v.x, sy = _v.y;
    if (mogott) { sx = -sx; sy = -sy; }
    const szelen = mogott || Math.abs(sx) > 0.92 || Math.abs(sy) > 0.85;
    if (szelen) { const k = 1 / Math.max(Math.abs(sx) / 0.92, Math.abs(sy) / 0.85, 1e-3); sx *= k; sy *= k; if (mogott) sy = Math.min(sy, -0.6); }
    jel.style.left = ((sx + 1) / 2 * innerWidth) + 'px'; jel.style.top = ((1 - sy) / 2 * innerHeight) + 'px';
    jel.classList.toggle('szelen', szelen);
    const d = Math.round(tav(J.jatekosPoz(), x, z)), sm = jel.querySelector('small'), t = d > 999 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m';
    if (sm.textContent !== t) sm.textContent = t;
    jel.classList.add('be');
  }
  _cetliRajz(h, ol, al) {
    const C = CETLI, P = this.H?.pont || {};
    h.textContent = C.cim; ol.innerHTML = '';
    for (const p of C.pontok) {
      const li = document.createElement('li'), v = P[p.id];
      li.className = v === true ? 'jo' : v === false ? 'rossz' : '';
      const j = document.createElement('i'); j.textContent = v === true ? '✓' : v === false ? '✗' : ''; li.appendChild(j);
      const s = document.createElement('span'); s.textContent = p.szoveg; li.appendChild(s);
      if (p.utana) { const u = document.createElement('small'); u.textContent = p.utana; li.appendChild(u); }
      ol.appendChild(li);
    }
    al.textContent = C.alairas;
  }
  _cetliMutat(mp = 6) { this.cetliIg = performance.now() + mp * 1000; this.cetliKulcs = null; }
  _cetliHud() {
    const el = q('.h1-cetli'), H = this.H, J = this.J;
    const mutat = !!H && performance.now() < (this.cetliIg || 0) && !this.atv.fut && J.mod === 'jatek' && !J.ui?.isOpen?.() && H.fazis !== 'zaras' && H.fazis !== 'dontes';
    if (!mutat) { el.classList.remove('be'); return; }
    const k = JSON.stringify(H.pont); if (k !== this.cetliKulcs) { this.cetliKulcs = k; this._cetliRajz(el.querySelector('h4'), el.querySelector('ol'), el.querySelector(':scope > i')); }
    el.classList.add('be');
  }

  // ================================================================ próbakampók
  kampok() {
    const K = this, J = this.J;
    const elokeszit = id => {
      const H = K.H, i = LI(id);
      if (i > LI('fozes')) { H.liter.friss ||= 1.1; }
      if (i > LI('dzseni')) { H.ivasValasz ||= 'nem'; H.toniValasz ||= 'fizet'; H.dzseniNalad = true; H.pont.dzseni ??= true; }
      if (i > LI('lagzi')) { H.mergezve = true; }
      if (i > LI('csere')) { H.csere = { kesz: true, nalad: null, gyanu: 0, t: 0 }; H.pont.liter ??= true; H.lacikaValasz ||= 'bizonyitek'; }
      if (i > LI('menyasszony')) { H.menyValasz ||= 'kihagy'; }
      if (i > LI('fordulat')) { H.fordulat = true; }
      if (i > LI('vofely')) { H.vofely ||= 'ko'; }
    };
    const atvLe = () => { if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); } };
    return {
      /** Tesztmód: a nap eleje alapértelmezett előzményekkel (a hét bevételéből ~700 ezer a zsebben, hogy Ernő borítéka kijöjjön). */
      pentekIndit() { if (K.T.E !== J.E) K.T._kot(J.E); K.indit(); if (J.E.core.money < 700000) J.E.core.money = 700000; return true; },
      /** Ugrás egy lépésre; a korábbi lépések eredménye kész (o: felülírások, pl. {reszeg: 0.5}). */
      pentekLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        atvLe();
        elokeszit(id);
        K._torolMind();
        if (o.reszeg != null) H.reszeg = o.reszeg;
        K._satorEpit();
        H.lepes = LI(id); H.fazis = o.fazis ?? null; H.kudarc = null; K.belepve = -1;
        return true;
      },
      pentekAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      pentekUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      pentekValaszt: i => K.valaszt(i),
      /** Ág-próba: vissza egy döntés elé ('ivas' | 'toni' | 'erno' | 'lacika' | 'menyasszony'). */
      pentekDontesUjra(mi, o = {}) {
        const H = K.H; if (!H) return false;
        atvLe(); K.idoz = [];
        try { K.vk?.vege(); } catch (e) { /* */ } K.vk = null; K.harcos.clear(); K._tanuVissza(); K._jatekosTalpra(); H.kudarc = null; K._kartyaKi();
        if (o.reszeg != null) H.reszeg = o.reszeg;
        if (mi === 'ivas') { H.ivasValasz = null; H.toniValasz = null; H.dzseniNalad = false; H.pont.dzseni = null; K._torolMind(); K._satorEpit(); H.lepes = LI('dzseni'); K.belepve = H.lepes; K._allomasBe(); K._allomasAtv(); K.atv.vege(true); return true; }
        if (mi === 'toni') { H.toniValasz = null; H.dzseniNalad = false; H.pont.dzseni = null; H.ivasValasz ||= 'nem'; K._torolMind(); K._satorEpit(); H.lepes = LI('dzseni'); K.belepve = H.lepes; K._allomasBe(); K._toniBe(true); K._toniAtv(); K.atv.vege(true); return true; }
        if (mi === 'erno') { H.ernoValasz = null; H.lepes = LI('csere'); K.belepve = H.lepes; if (!K.fig.erno) K._csereBe(); const f = K.fig.erno; if (f) { J.eroszak?.eleszt(f.obj); const [x, z] = K._w(...HELY.ernoUl); f.obj.position.set(x, K._satorY(), z); f.ultet(); } H.csere.gyanu = 1; H.fazis = 'tanc'; if (!H.csere.nalad) { H.csere.nalad = 'tiszta'; J.kezek?.kezbe('lagzihordo'); } K._ernoLatAtv(); K.atv.vege(true); return true; }
        if (mi === 'lacika') { H.lacikaValasz = null; H.csere.kesz = false; H.csere.nalad = 'merges'; J.kezek?.kezbe('lagzihordo'); H.lepes = LI('csere'); K.belepve = H.lepes; K.fig.lacika?.torol(); delete K.fig.lacika; K._lacikaAtv(); K.atv.vege(true); return true; }
        if (mi === 'menyasszony') { H.menyValasz = null; H.lepes = LI('menyasszony'); K.belepve = H.lepes; H.fazis = 'atv'; K._menyHelyre(); K._dontesMutat(D_MENYASSZONY); return true; }
        return false;
      },
      /** A verekedés gyorsítása: a megadott résztvevőket kiüti (a játékos ütéseként, ököllel). */
      pentekKiut(ids) {
        const Er = J.eroszak; let db = 0;
        const le = f => { const h = Er.hp(f.obj); return !f.obj.parent || h?.ki === 'ko' || h?.ki === 'halott'; };
        for (const id of ids) { const f = K.fig[id]; if (!f) continue; for (let k = 0; k < 14 && !le(f); k++) Er.serul(f.obj, { sebz: 40, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(1, 0.1, 0), zona: 'test', tamado: 'jatekos', loki: 0.4, stop: 0.01, ver: 0.2 }); db++; }
        return db;
      },
      /** Egy szereplő helye (világ) — a próba a valódi ütés-lánchoz elé áll. */
      pentekFigHely: id => { const f = K.fig[id]; return f ? [f.obj.position.x, f.obj.position.z, f.obj.rotation.y] : null; },
      /** A sátor helyi pontja világkoordinátában (a próba ezzel áll be). */
      pentekW: (x, z) => [...K._w(x, z), K._satorY()],
      pentekErnoNez: () => { const N = K._ernoNez(); return N ? { ...N, lat: K._lat(N) } : null; },
      pentekUjra: () => K.ujra(),
      pentekZaras: () => K.zaras(),
      pentekZarasCsuk: () => K.zarasCsuk(),
      pentekTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(er:|ust)/.test(x.mit)) };
      },
      pentekAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak, kozep = K._kozep();
        let gyerek = 0; if (kozep) for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - kozep[0], w.z - kozep[1]) < 90) gyerek++; }
        const lenyeges = Object.fromEntries(LENYEGES.filter(id => K.fig[id]).map(id => [id, { lenyeges: !!K.fig[id].obj.userData.lenyeges, hp: Er?.hp(K.fig[id].obj) }]));
        const olheto = ['toni', 'toniHaver', 'vofely'].filter(id => K.fig[id]).map(id => [id, !Er._lenyeges(Er._F(K.fig[id].obj))]);
        const gyerekFig = [...K.vendegek, ...K.tancolok.map(d => d.f), ...Object.values(K.fig)].filter(f => Er?.gyerek(Er._F(f.obj) || { sz: f.sz, obj: f.obj })).length;
        return { lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, kudarc: H.kudarc, kudarcTipus: H.kudarcTipus, ujra: H.ujra || 0, kesz: !!H.kesz,
          cimke: H.cimke, szam: H.szam || null, reszeg: kerek(H.reszeg || 0, 3), ivott: H.ivott || 0, emoteReszeg: kerek(J.emote?.reszeg || 0, 3),
          ivasValasz: H.ivasValasz, toniValasz: H.toniValasz, toniAr: H.toniAr || null, ernoValasz: H.ernoValasz, lacikaValasz: H.lacikaValasz, menyValasz: H.menyValasz, vofely: H.vofely,
          dzseniNalad: H.dzseniNalad, fordulat: H.fordulat, liter: { ...H.liter }, csere: { ...H.csere }, csereT: kerek(K.csereT || 0, 2), ernoLat: K.ernoLat || null, mergezve: !!H.mergezve,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null,
          cetliLatszik: q('.h1-cetli').classList.contains('be'), dontesLatszik: q('.tt-valasz').classList.contains('be'), dontesGomb: q('.tt-valasz').querySelectorAll('button').length,
          dontesSzoveg: q('.tt-valasz').classList.contains('be') ? [...q('.tt-valasz').querySelectorAll('button span')].map(s => s.textContent) : null,
          zarasLatszik: q('.h1-zaras').classList.contains('be'), zarasSzoveg: q('.h1-zaras').classList.contains('be') ? q('.h1-zaras').innerText : null, kartya: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, celCim: q('.kd-cel').classList.contains('be') ? q('.kd-cel b').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          szem: q('.p5-szem')?.style.display === 'flex' ? q('.p5-szem').innerText : null,
          fig: Object.keys(K.fig), vendeg: K.vendegek.length, tancolo: K.tancolok.length, harcos: K.harcos.size, gyerekFig,
          harc: H.fazis === 'harc' ? { t: kerek(K.harcT || 0), bark: K.bark || 0 } : null, talalat: K.talalatDb || 0, panik: !!K.panikVolt,
          kezben: J.kezek?.targyId || null, sator: !!K.sator, satorY: K.satorY, satorLejt: K.satorLejt, kellek: Object.keys(K.kellek), zene: K.zene.allapot(), lomb: { ms: Math.round(K.lombMs || 0), most: K._lombRejt?.length || 0, cache: K._lomb?.length || 0, naplo: K.naplo.filter(n => n.mit.startsWith('lomb:')).map(n => n.mit) },
          lenyeges, olheto, gyerekKozel: gyerek, jatekosHp: Er?.jatekosHp?.() || null,
          penzKp: Math.round(J.E.core.money), ido: J.E.state.ido.szoveg, perc: J.E.now(), idoSzorzo: K.E.s.idoSzorzo,
          flag: { gyilkos: !!K.TS.flag.gyilkos_erno_lajos, konyveles: !!K.TS.flag.konyveles_erdeszlak, lacikaVak: !!K.TS.flag.lacika_vak, metanol: !!K.TS.flag.metanol_bizonyitek },
          gyanu: Object.fromEntries((J.E.state.regiok || []).map(r => [r.id, r.gyanu])) };
      },
    };
  }
}
