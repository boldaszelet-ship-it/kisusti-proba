// Kisüsti — v9 MAX (TERV-MAX.md M1a): „Egy hét”, a harmadik nap, a SZERDA („Csárda”). A forgatókönyv gépi formája a
// data/het_szerda.js (CETLI_SZERDA, H3, K_SZERDA, ATV_*, D_*, ZARAS_SZERDA); ez a motorja, a kedd.js mintájára (lépésgép,
// átvezetők, figura-díszlet, döntés, HUD-cél és jelölő, cetli, kudarc + R, napzárás, tempónapló). A helyszín (a csárda, a
// parkoló, a kamionok, a szabad tárgyak, a széf) a js/vilag/nap_szerda.js-é (V.regiok.napok.szerda).
//
// Folyam: a Kedd zárókártyája után reggel fél nyolc, nagyapa konyhája (kártya, cetli, Géza SMS-e) → a pajta előtt a két
// demizson: E nyomva telnek a hordóból (20 l) → a csárda (ATV_CSARDA: a parkoló, Ernő kokszol) → a csomagtartóból a pultra
// (E, E) → Géza kóstol, D_GEZA (elteszed / megitatod vele a sajátját / a pultba vered: valódi ütés) → Kamionos Laci a
// kártyaasztalnál (ATV_LACI, D_LACI): huszonegy (három leosztás, 1/2 billentyű; vesztes = kudarc + R) / paktum (nincs üldözés)
// / szék a fejére (csárda-verekedés négy sofőrrel; E: szék, üveg, dákó a berendezésből — a szék és az üveg eltörik; a te KO-d
// = kudarc + R) → Laci menekül a platósával (ATV_MENEKUL) → üldözés a dűlőn Tanyabokor felé (utolérés: 3,5 mp a nyomában
// vagy döngölés; lemaradás / ha eléri a nyugati tanyát = kudarc + R) → a kukoricásban (ATV_KUKORICA, D_KUKORICA: elenged /
// „lecke”: valódi közelharc, Laci ölhető) → vissza: Géza irodája, a széf (a kód a cetlin, számbillentyűkkel; vagy a
// feszítővas a falról, E nyomva — akkor Géza ront be, verekedés) → ATV_SZAMLA (Bokorék nagyapa nevén mossák a pénzt) → haza
// → ZARAS_SZERDA.
//
// Állapot: E.s.tortenet.szerda (a mentéssel megy). A díszlet nem mentett: betöltéskor a futó lépés elejére áll vissza.
// Kemény határok: gyerek a csárdánál és az üldözés környékén nincs (rejtve); Géza és Ernő lényeges (kiüthető, nem ölhető);
// Laci a verekedésben lényeges (el kell menekülnie), a kukoricásban a „lecke” ágon ölhető; a sofőrök ölhetők.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi, easeInOut, easeOut } from './kozos.js';
import { NAPOK, SZEREPLOK as HSZ } from '../../data/het.js';
import { CETLI_SZERDA, SZEREPLOK_SZERDA as SSZ, H3, K_SZERDA, ATV_CSARDA, GEZA_KOSTOL, GEZA_KEDD, D_GEZA, ATV_LACI, LACI_KEDD, D_LACI, KARTYA, HARC_SOROK,
  ATV_MENEKUL, ATV_KUKORICA, D_KUKORICA, KUKORICA_SOROK, SZEF_SOROK, ATV_SZAMLA, ZARAS_SZERDA } from '../../data/het_szerda.js';
import { KIOSZTAS } from '../szereplok/kiosztas.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { ut, eltol } from '../npc.js';
import { Jarmu, jarmuUtkozes } from '../jarmu.js';
import { regisztral } from '../kezek/targyak.js';
import { demizsonObj } from './hetfoKellek.js';
import { szekKezben, dakoKezben, feszvasKezben, penzZacsko, lapokTex, szamlaKoteg, pecset } from './szerdaKellek.js';
import { belso } from '../vilag/belter/anyag.js';
import { KUKORICAS } from '../vilag/terep.js';

const LI = id => K_SZERDA.lepesek.findIndex(l => l.id === id);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const rnd = (a, b) => a + Math.random() * (b - a);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3();
const FT = n => Math.round(n).toLocaleString('hu-HU').replace(/\s/g, ' ');
const C = H3.csarda;
/** A csárda helyi rendszeréből (x jobbra a homlokzat felől, z kifelé) a világba. */
const W = (lx, lz) => [C.x + lx, C.z + lz];
/** A beszélők megjelenítendő neve. */
const NEV = { geza: SSZ.geza.nev, laci: SSZ.laci.nev, erno: HSZ.erno.nev, alvo: SSZ.alvo.nev, sofor1: 'Egy sofőr', sofor2: 'Egy sofőr', sofor3: 'Pityu, a sofőr', sofor4: 'Egy sofőr', sofor5: 'Egy sofőr', cetli: null, jatekos_belso: null };
/** Akik nem ölhetők (KO igen). Laci a verekedésig és az üldözésig az (el kell menekülnie). */
const LENYEGES = ['geza', 'erno', 'laci', 'alvo'];
/** A díszlet a csárda helyi rendszerében (képpel hangolva). sz: a kártyaasztal székének indexe (nap_szerda.js eszkoz.szekek). */
const HELY = {
  erno: [-4.0, 12.6], ernoAuto: [-6.6, 14.8, Math.PI / 2], sofor1: [-8.3, 10.2], sofor2: [-7.2, 10.9],
  geza: H3.bent.geza, alvo: [-6.0, -0.2, Math.PI],
  laci: { sz: 3 }, sofor3: { sz: 0 }, sofor4: { sz: 1 }, sofor5: [3.3, 3.6], jatekosKartya: [2.1, 2.45],
  platos: [1.5, 22.6, Math.PI / 2], jatekosAuto: [5.5, 18.5, Math.PI / 2],
};
function tipus(nev) { return V5_TIPUS[nev] || null; }
function figuraSpec(id, i = 0) {
  if (id === 'geza') { const K = KIOSZTAS.kocsmaros || V5_TIPUS.kocsmaros; return { ...K, seed: 741, valtozo: false, bajusz: 'kefe', szinek: { ...(K.szinek || {}), felso: 0xe8e2d4, also: 0x2a2c30, haj: 0x2a1e16 } }; }
  if (id === 'erno') return KIOSZTAS.erno || V5_TIPUS.penzugyor;
  if (id === 'alvo') return { ...V5_TIPUS.bacsi_macko, seed: 905, valtozo: false };
  // a kamionsofőr: a szereplő-csomag típusa, ha már van; különben a munkás flanelben, saját színekkel
  const K = tipus('kamionsofor');
  const szin = [[0x3a4a6a, 0x2a2c30], [0x7a2a22, 0x30343a], [0x4a5a3a, 0x24262a], [0x2a2a2e, 0x3a4250], [0x8a6a3a, 0x2a2c30], [0x5a3a5a, 0x2a2a2e]][i % 6];
  // 2026-12-14 (képpel): a típus egymagában klónokat adott (öt egyforma napszemüveges, Laci is) — Laci a kék sapkás,
  // konyabajszos főnök; a többiek ruhában, hajban, sapkában, alkatban különböznek (a „rovid” haj copfnak hat, kerülve)
  if (K) {
    if (id === 'laci') return { ...K, seed: 611, valtozo: false, haj: 'oldalt', bajusz: 'konya', szinek: { ...K.szinek, kalap: 0x2a3e6a, kalap2: 0xd8d4c8, haj: 0x3a2a1e } };
    const V = [
      null,
      { ruha: 'flanel', alkat: 'testes', haj: 'tuskes', bajusz: 'kefe', kalap: undefined, szemuveg: undefined, szinek: { ...K.szinek, felso: 0x7a2a22, also: 0x30343a, haj: 0x231c18 } },
      { ruha: 'polo', alkat: 'pocakos', haj: 'oldalt', bajusz: undefined, kalap: 'baseball', szemuveg: undefined, szinek: { ...K.szinek, felso: 0x4a5a3a, also: 0x24262a, kalap: 0x2e4a2a, kalap2: 0x1e2a1a, haj: 0x8a8580 } },
      { ruha: 'triko', alkat: 'vekony', haj: 'oldalt', bajusz: 'konya', kalap: 'svajci', szemuveg: undefined, szinek: { ...K.szinek, felso: 0xb8b4aa, also: 0x3a4250, kalap: 0x2a2a2e, haj: 0x4a3222 } },
      { ruha: 'munkas', alkat: 'izmos', haj: 'tuskes', bajusz: undefined, kalap: undefined, szemuveg: undefined, szinek: { ...K.szinek, felso: 0x2a4a7a, also: 0x2a4a7a, haj: 0x1c1814 } },
      { ruha: 'flanel', alkat: 'sorhas', haj: 'oldalt', bajusz: 'kefe', kalap: 'baseball', szemuveg: 'nap', szinek: { ...K.szinek, felso: 0x3a4a6a, also: 0x2a2c30, kalap: 0x1e1e1e, kalap2: 0x1e1e1e, haj: 0x4a3222 } },
    ][i % 6];
    return { ...K, seed: 520 + i * 13, valtozo: false, ...(V || {}) };
  }
  const M = V5_TIPUS.munkas;
  const extra = id === 'laci' ? { alkat: 'pocakos', bajusz: 'konya', kalap: 'baseball', szinek: { ...M.szinek, felso: 0x2a3e6a, also: 0x23262c, kalap: 0xd8d4c8, kalap2: 0x2a3e6a, haj: 0x3a2a1e } }
    : { alkat: i % 2 ? 'testes' : 'pocakos', bajusz: i % 3 ? 'kefe' : undefined, kalap: i % 2 ? 'baseball' : undefined, szinek: { ...M.szinek, felso: szin[0], also: szin[1], kalap: szin[0], kalap2: 0x1e1e1e, haj: [0x231c18, 0x4a3222, 0x8a8580][i % 3] } };
  return { ...M, seed: 520 + i * 13, valtozo: false, ...extra };
}

export class Szerda {
  constructor(J, T) {
    this.J = J; this.T = T; this.id = 'szerda';
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); return ind(d, o); }; }
    this.fig = {}; this.harcos = new Set(); this.kellek = {}; this.anim = []; this.naplo = []; this.ora = 0; this.belepve = -1; this.rejtett = [];
    this.idoz = []; this.pakliKov = null;
    const Q = new URLSearchParams(location.search);
    this.auto = !J.TEST || Q.has('hetfo') || Q.has('szerda');
    this._eszkoz();
    addEventListener('keydown', e => this._billentyu(e), true);
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes' && !this.H.kesz) this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.szerda || null; }
  get L() { const H = this.H; return H && !H.kesz ? K_SZERDA.lepesek[H.lepes] || null : null; }
  /** A helyszín (vilag/nap_szerda.js epit() visszatérése). */
  get N() { return this.J.V?.regiok?.napok?.szerda || null; }
  aktiv() { return !!this.H && !this.H.kesz; }
  /** A csárda berendezése mint eszköz (kezek/targyak + a közelharc-eszközök). */
  _eszkoz() {
    regisztral('szek', { nev: 'Szék', poz: 'nyel', epit: szekKezben, kez: { poz: [0.26, -0.24, -0.5], rot: [0.35, 0.3, -0.25] }, t: { poz: [0, -0.03, -0.05], rot: [0, 0, 0] }, hasznal: 'suhint' });
    regisztral('dako', { nev: 'Biliárddákó', poz: 'nyel', epit: dakoKezben, kez: { poz: [0.22, -0.22, -0.42], rot: [0.9, 0.2, -0.3] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 0] }, hasznal: 'suhint' });
    regisztral('feszvas', { nev: 'Feszítővas', poz: 'nyel', epit: feszvasKezben, kez: { poz: [0.24, -0.24, -0.42], rot: [0.5, 0.25, -0.5] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 0] }, hasznal: 'suhint' });
    const Er = this.J.eroszak; if (!Er) return;
    Er.kozelharcEszkoz('szek', H3.szek); Er.kozelharcEszkoz('dako', H3.dako); Er.kozelharcEszkoz('feszvas', H3.feszvas);
  }
  /** A csárda padlója: a talaj-lekérdezés a ház belsejében és a küszöbön a padló magasságát adja (mint a belter). */
  _padloKot() {
    const V = this.J.V, N = this.N; if (this._padlo || !V || !N?.padlo) return;
    const t0 = V.talaj; V.talaj = (x, z) => { if (Math.abs(x - C.x) < 12 && Math.abs(z - C.z) < 10) { const y = N.padlo(x, z); if (y != null) return y; } return t0(x, z); };
    this._padlo = true;
  }

  // ================================================================ indítás, betöltés
  /** A Kedd zárókártyája után (index.js): másnap reggel fél nyolc, nagyapa konyhája. */
  indit(o = {}) {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    this._padloKot();
    TS.szerda = { v: 1, lepes: 0, fazis: null, pont: { szallit: null, sofor: null, szef: null }, gezaValasz: null, laciValasz: null, vegeValasz: null, demi: null,
      laciSors: null, szef: null, nyom: null, kartya: null, kudarc: null, ujra: 0, cimke: null, kesz: false, nap: null, kapott: 0, elozo: this._elozo() };
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this.idoT = 0; this._napl('indul', true);
    J.kezek?.kezbe(null);
    const megy = () => {
      // a hét harmadik napja: legalább a 3. nap reggele (tesztkampóval az 1. napról indulva is SZE, nem KED)
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = Math.max(nap0 + 1440, 2 * 1440) + H3.ido.kezd * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      TS.szerda.nap = E.day();
      // 2026-12-14: a lassú napidőt nem itt állítjuk (a lánc a Kedd zárása után hívja: addig a globális szorzó a Keddé /
      // a rendes 1) — a step() állítja, amikor a nyitókártya lement és a Szerda ténylegesen játszik
      this.lassitT = H3.ido.kartyaMp;
    };
    if (o.idoNelkul) { TS.szerda.nap = E.day(); this.lassitT = 0; E.s.idoSzorzo = H3.ido.szorzo; return true; }
    this.lassitT = 1e9;   // amíg a reggel (az átsötétítés) be nem jön, a szorzóhoz nem nyúlunk
    J.fade ? J.fade(megy, 0.9) : megy();
    return true;
  }
  /** A falu emlékezete: az előző napok címkéje (ha nincs: békés). */
  _elozo() { const TS = this.TS || {}; return { hetfo: TS.hetfo?.cimke || 'bekes', kedd: TS.kedd?.cimke || 'bekes' }; }
  ujraKot() {
    this._padloKot(); this.lassitT = 0;
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    const H = this.H; if (!H || H.kesz) { if (this._sajatHud) this._hudKi(); return; }
    H.kudarc = null;
    // a lépés elejére (a már eldőlt ág megmarad, ahol a világ tudja)
    if (H.lepes === LI('szallit')) { H.fazis = null; if (H.demi === 'kezben') H.demi = 'kocsi'; }
    if (H.lepes === LI('leszamolas')) { H.fazis = null; H.lepes = LI('laci'); H.laciValasz = null; H.kartya = null; }
    if (H.lepes === LI('uldozes')) H.fazis = 'ujraUldoz';
    if (H.lepes === LI('kukorica')) { H.fazis = null; H.vegeValasz = null; }
    if (H.lepes === LI('szef')) { H.fazis = null; }
    q('.h1-zaras').classList.remove('be');
  }
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    for (const f of Object.values(this.fig)) f.torol();
    this.fig = {}; this.harcos.clear();
    for (const [k, o] of Object.entries(this.kellek)) { if (o?.userData?.torol) o.userData.torol(); else o?.removeFromParent?.(); delete this.kellek[k]; }
    this.anim = []; this.idoz = [];
    this._jarmuKi();
    this._tanuVissza();
    this._gyerekVissza();
    this._targyVissza();
    this.N?.szefAjto?.userData.nyit(0);
    q('.tt-valasz').classList.remove('be'); sorKi();
    this._kartyaKi();
    if (['szek', 'dako', 'feszvas', 'demizson'].includes(J.kezek?.targyId)) J.kezek.kezbe(null);
    this.uHang?.stop?.(0.2); this.uHang = null; this.lHajt = false; this.kez = null;
  }

  // ================================================================ léptetés
  step(dt) {
    const J = this.J, H = this.H;
    const fut = !!H && !H.kesz;
    if (this._v8Rejt !== fut) { this._v8Rejt = fut; document.body.classList.toggle('v9-nap', fut); }
    if (!H || H.kesz) { if (this._sajatHud) { this._hudKi(); this._sajatHud = false; } return; }
    this._sajatHud = true;
    this._padloKot();
    if (J.mod !== 'jatek') return;
    this.ora += dt;
    for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.f(u, dt); if (u >= 1) { this.anim.splice(i, 1); a.kesz?.(); } }
    for (const f of Object.values(this.fig)) { if (this.harcos.has(f)) f.sz.update(dt); else f.update(dt); }
    this._zacskoKezben();
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    this._feny();
    if (this.atv.fut) { this.atv.lep(dt); this._atvJarmu(dt); this._hudKi(); this._gyerekRejt(dt); return; }
    this.idoT = (this.idoT || 0) + dt;
    for (let i = this.idoz.length - 1; i >= 0; i--) if (this.idoz[i].t <= this.idoT) { const x = this.idoz.splice(i, 1)[0]; x.f(); }
    if (this.lassitT > 0) this.lassitT -= dt; else this.E.s.idoSzorzo = H3.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    switch (L.id) {
      case 'reggel': this._reggel(dt); break;
      case 'ut': this._ut(dt); break;
      case 'szallit': this._szallit(dt); break;
      case 'laci': this._laci(dt); break;
      case 'leszamolas': this._leszamolas(dt); break;
      case 'uldozes': this._uldozes(dt); break;
      case 'kukorica': this._kukorica(dt); break;
      case 'szef': this._szef(dt); break;
      case 'este': this._este(dt); break;
    }
    this._gyerekRejt(dt);
    this._hud();
    this._cetliHud();
  }
  _sorozat(sorok, kesz) {
    let t = 0.2;
    for (const s of sorok) { const tt = t; this._utan(tt, () => { sor(NEV[s.ki], this._csere(s.szoveg), s.mp); this._beszel(s.ki, s.anim || null, true); this._utan(Math.max(0.5, (s.mp || 3) - 0.4), () => this._beszel(s.ki, null, false)); }); t += (s.mp || 3) + 0.25; }
    if (kesz) this._utan(t, kesz);
    return t;
  }
  _csere(s) {
    const e = this.H?.elozo || { kedd: 'bekes' };
    if (s === '$KEDD') return null;
    return s;
  }
  _utan(mp, f) { this.idoz.push({ t: (this.idoT || 0) + mp, f }); }
  _kov() {
    const H = this.H; H.lepes++; H.fazis = null; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
    this._napl('lepes:' + (K_SZERDA.lepesek[H.lepes]?.id || 'vege'), true);
  }
  _ugrik(id) { const H = this.H; H.lepes = LI(id); H.fazis = null; this.belepve = -1; this._napl('lepes:' + id, true); }
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    const H = this.H;
    if (id === 'reggel') this._reggelBe();
    else if (id === 'ut') { this._cetliMutat(6); this._csardaDiszlet(); }
    else if (id === 'szallit') { this._csardaDiszlet(); this._belsoDiszlet(); }
    else if (id === 'laci') { this._csardaDiszlet(); this._belsoDiszlet(); }
    else if (id === 'leszamolas') { this._belsoDiszlet(); }
    else if (id === 'uldozes') { if (H.fazis === 'ujraUldoz') this._uldozIndit(true); }
    else if (id === 'kukorica') this._kukoricaBe();
    else if (id === 'szef') this._szefBe();
    else if (id === 'este') { this._cetliMutat(7); if (['szek', 'dako', 'feszvas'].includes(this.J.kezek?.targyId)) this.J.kezek.kezbe(null); }
  }
  _w(lx, lz) { return W(lx, lz); }
  _talaj(x, z) { return this.J.V.talaj(x, z); }
  _szabad(x, z) { return this.T.hetfo._szabad(x, z); }
  _nez(x, z, tx, tz, ty) { this.T.hetfo._nez(x, z, tx, tz, ty); }
  _uj(id, spec, x, z, ry, cim, o = {}) {
    this.fig[id]?.torol();
    if (!o.pontos) [x, z] = this._szabad(x, z);
    const f = new Figura(this.J, spec, x, z, ry);
    f.obj.name = 'szerda:' + id; f.obj.userData.cim = cim; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    this.fig[id] = f; this.atv.sajat(f.obj);
    if (LENYEGES.includes(id)) this.J.eroszak?.lenyeges(f.obj, true);
    this.J.csiny?.lakok?.frissit?.();
    return f;
  }
  _kellek(nev, o, x, z, y = 0, ry = 0) { this.kellek[nev]?.removeFromParent?.(); o.position.set(x, this._talaj(x, z) + y, z); o.rotation.y = ry; this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); return o; }
  _beszelo(nev) { const id = Object.keys(NEV).find(k => NEV[k] === nev || k === nev); return id ? this.fig[id] || null : null; }
  _beszel(nev, anim, be) { const f = this._beszelo(nev); if (!f || !f.obj.parent || this.harcos.has(f)) return; if (be) f.nez(this.J.camera); else f.nez(null); if (f.ul) { if (be) f.sz.anim('ul_beszel', { utana: 'ul' }); return; } f.beszel(be, anim); }
  _mond(id, szoveg, mp = 3.5, kesl = 0) {
    const f = () => { sor(NEV[id], szoveg, mp); this._beszel(id, null, true); this._utan(mp - 0.4, () => this._beszel(id, null, false)); };
    kesl ? this._utan(kesl, f) : f();
  }
  _sorAg(s) { return typeof s === 'object' ? s : { ki: null, szoveg: s }; }

  // ================================================================ belső fény (a belső terek közös lámpái kölcsönbe)
  _feny() {
    const J = this.J, N = this.N, L = J.belter?.fenyek; if (!N || !L) return;
    const cam = J.camera.position, d = Math.hypot(cam.x - C.x, cam.z - C.z);
    if (d > 26) { if (this._fenyBe) { for (const l of L) { l.intensity = 0; l.position.y = -200; } this._fenyBe = false; } return; }
    if (L[0].intensity > 0 && !this._fenyBe) return;   // egy belter-szoba épp használja (nem itt: a falu 800 m-re van)
    const lamp = [...N.lampak].sort((a, b) => Math.hypot(a[0] - cam.x, a[2] - cam.z) - Math.hypot(b[0] - cam.x, b[2] - cam.z));
    const ej = THREE.MathUtils.clamp((J.V.eg?.ej ?? 0) * 1.3, 0, 1);
    L.forEach((l, i) => { const p = lamp[i]; l.position.set(p[0], p[1], p[2]); l.color.setHex(0xffbe78); l.intensity = 9 * (0.62 + 0.38 * ej) * (i ? 0.8 : 1); l.distance = 8; });
    this._fenyBe = true;
  }

  // ================================================================ 1. reggel, a demizsonok
  _reggelBe() {
    const J = this.J, E = this.E, K = this.T.hetfo._konyha();
    this._nez(K.ebred[0], K.ebred[1], K.fuzet[0], K.fuzet[1], K.fy);
    this._kartya(NAPOK[2].nev.toUpperCase(), NAPOK[2].cim, 'Egy hét · harmadik nap', H3.ido.kartyaMp);
    J.hang?.play?.('kakas', { vol: 0.5 });
    this._cetliMutat(8);
    if (!this.H.sms0) {
      this.H.sms0 = true;
      this._utan(5.2, () => { try { E._sms('geza', 'Bokor Géza (csárda)', 'Gazsi húsz litere ma esedékes. Délig. Ha nem hozod, a falu megtudja, hogy nem hoztad.'); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms', true); });
    }
    this._demiDiszlet();
  }
  _demiDiszlet() {
    if (this.kellek.demi0 || this.H.demi) return;
    const [x, z] = H3.hely.demi;
    for (const [i, dx] of [[0, -0.32], [1, 0.32]]) { const d = demizsonObj(1.25); d.userData.ital.scale.y = 0.04; this._kellek('demi' + i, d, x + dx, z, 0, 0.6 + i); }
  }
  _reggel(dt) {
    const J = this.J, H = this.H, p = J.jatekosPoz(), [x, z] = H3.hely.demi;
    if (H.demi) return;
    const tart = tav(p, x, z) < H3.tav.demi && !J.jarmuvek?.vezet && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    if (tart && !this.toltHang) { this.toltHang = true; J.hang?.play?.('toltes', { pos: [x, 0.5, z], vol: 0.8 }); this._napl('tolt', true); }
    if (!tart) this.toltHang = false;
    this.tolt = Math.max(0, (this.tolt || 0) + (tart ? dt : -dt * 0.3));
    const u = Math.min(1, this.tolt / H3.demizson.tartMp);
    for (const k of ['demi0', 'demi1']) { const d = this.kellek[k]; if (d) d.userData.ital.scale.y = 0.04 + 0.86 * easeOut(u); }
    if (u >= 1) {
      H.demi = 'kocsi'; this.tolt = 0;
      J.hang?.play?.('dugo', { vol: 0.7 });
      J.felirat('HÚSZ LITER', `Két demizson ${this._rakter()}. Géza vizet fog érezni. Mindig érez.`, 4);
      this._utan(1.2, () => { for (const k of ['demi0', 'demi1']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; } });
      this._napl('demiKesz', true);
      this._kov();
    }
  }

  // ================================================================ 2. a csárda: érkezés, Ernő
  /** A kinti díszlet: Ernő és a kocsija, a két sofőr a kamion mellett, Laci platósa. */
  _csardaDiszlet() {
    const H = this.H, J = this.J;
    if (H.lepes <= LI('szallit') && !this.fig.erno && !H.ernoMent) {
      const [ex, ez] = W(...HELY.erno), [ax, az] = W(HELY.ernoAuto[0], HELY.ernoAuto[1]);
      this._uj('erno', figuraSpec('erno'), ex, ez, Math.atan2(ax - ex, az - ez) + 0.9, NEV.erno, { pontos: true });
      this._jarmu('erno', 'kombi', ax, az, HELY.ernoAuto[2], 0x2e4636);
    }
    if (!this.fig.sofor1 && H.lepes <= LI('leszamolas')) {
      for (const [id, i] of [['sofor1', 1], ['sofor2', 2]]) { const [x, z] = W(...HELY[id]); const f = this._uj(id, figuraSpec(id, i), x, z, i === 1 ? 0.9 : -2.3, NEV[id]); f.sz.anim('all'); f.sz.mixer.update(Math.random() * 2); }
      this.J.hang && null;
    }
    if (!this.jarmu?.laci && H.lepes <= LI('uldozes')) { const [x, z] = W(HELY.platos[0], HELY.platos[1]); this._jarmu('laci', 'platos', x, z, HELY.platos[2], 0x7a2a1e); }
  }
  /** A bent ülők: Géza a pult mögött, az alvó törzsvendég, Laci és két sofőr a kártyaasztalnál, egy a zenegépnél. */
  _belsoDiszlet() {
    const H = this.H, N = this.N; if (!N) return;
    if (!this.fig.geza) { const [x, z] = W(...HELY.geza); this._uj('geza', figuraSpec('geza'), x, z, 0, NEV.geza, { pontos: true }).sz.anim('konyokol'); }
    if (!this.fig.alvo) { const [x, z] = W(HELY.alvo[0], HELY.alvo[1]); const f = this._uj('alvo', figuraSpec('alvo'), x, z - 0.06, HELY.alvo[2], NEV.alvo, { pontos: true }); f.ultet(); f.alapKlip = 'ul'; f.sz.anim('ul_konyokol'); }
    if (H.lepes <= LI('leszamolas') && !H.laciSors && !this.fig.laci && H.fazis !== 'harc') {
      const [kx, kz] = W(...H3.bent.kartya);
      const ul = (id, i) => {
        const s = N.eszkoz.szekek[HELY[id].sz]; if (!s) return;
        const x = s.position.x, z = s.position.z, ry = Math.atan2(kx - x, kz - z);
        const f = this._uj(id, figuraSpec(id, i), x - Math.sin(ry) * 0.06, z - Math.cos(ry) * 0.06, ry, NEV[id], { pontos: true });
        f.ultet(); f.obj.position.y = this._talaj(x, z); f.sz.anim(i % 2 ? 'ul_beszel' : 'ul', { atmenet: 0.01 });
      };
      ul('laci', 0); ul('sofor3', 3); ul('sofor4', 4);
      const [x, z] = W(...HELY.sofor5); this._uj('sofor5', figuraSpec('sofor5', 5), x, z, Math.atan2(kx - x, kz - z), NEV.sofor5, { pontos: true }).sz.anim('konyokol');
      for (const f of Object.values(this.fig)) f.sz.mixer.update(Math.random() * 2);
    }
  }
  _ut() {
    const J = this.J, p = J.jatekosPoz(), [x, z] = W(0, 12);
    if (tav(p, x, z) > H3.tav.erkez) return;
    this._erkezik();
  }
  /** Megérkeztél: a kocsid a parkolóba áll (a csomagtartóban a demizsonok), ATV_CSARDA. */
  _erkezik() {
    const J = this.J, H = this.H;
    this._napl('erkez', true);
    this._jatekosAutoParkol();
    this._csardaDiszlet();
    const def = this._relDef(ATV_CSARDA);
    { const [x, z] = W(1.5, 15.5), [tx, tz] = W(-1.3, 6); this._nez(x, z, tx, tz, 1.5); }
    this._napl('atv+csarda');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => {
        if (e.mit === 'szippant') { const f = this.fig.erno; if (f) { f.sz.anim('iszik', { utana: 'all' }); this.J.hang?.play?.('g_ropog', { vol: 0.25, rate: 2.2 }); } }
      },
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => {
        this._napl('atv-csarda');
        this.TS.flag.erno_koksz = true;
        const f = this.fig.erno; if (f) { f.torol(); delete this.fig.erno; } H.ernoMent = true;
        this._jarmuTorol('erno');
        { const [x, z] = W(1.5, 15.5), [tx, tz] = W(-1.3, 6); this._nez(x, z, tx, tz, 1.5); }
        this._kov();
      },
    });
    // Ernő elhajt az átvezető végén (a kocsija hátramenetben ki a Fő útra) — a jarmu-lépés viszi
    this.ernoHajt = { t: 0 };
  }
  /** Az átvezető alatt mozgó járművek (Ernő kocsija a végén elindul). */
  _atvJarmu(dt) {
    const F = this.atv.fut; if (!F) return;
    const j = this.jarmu?.erno;
    if (j && F.def.id === 'h3_csarda' && F.t > 29.5) { j.update(dt, { gaz: 0.45, korm: 0.15, kezifek: false }); j.lodAllit(this.J.camera.position, true); }
    const l = this.jarmu?.laci;
    if (l && F.def.id === 'h3_menekul' && this.lHajt) this._laciLep(dt);
  }
  _relDef(def) {
    return { ...def, kamera: def.kamera?.map(k => ({ ...k, pos: [C.x + k.pos[0], k.pos[1], C.z + k.pos[2]], nez: [C.x + k.nez[0], k.nez[1], C.z + k.nez[2]] })),
      sorok: (def.sorok || []).map(s => ({ ...s, szoveg: this._sorCsere(s), ki: NEV[s.ki] ?? null, id: s.ki })), takar: { pos: [C.x, C.z + 10], r: 36 } };
  }
  _sorCsere(s) {
    const e = this.H?.elozo?.kedd || 'bekes';
    if (s.szoveg !== '$KEDD') return s.szoveg;
    if (s.id === 'sz_laci_01') return LACI_KEDD[e] || LACI_KEDD.bekes;
    if (s.id === 'sz_geza_02') return GEZA_KEDD[e] || GEZA_KEDD.bekes;
    return s.szoveg;
  }
  _sajat() { return [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek), ...Object.values(this.jarmu || {}).map(j => j.obj)].filter(Boolean); }

  // ================================================================ járművek (Ernő kocsija, Laci platósa: saját példány, nem a játékosé)
  _jarmu(id, tip, x, z, yaw, szin) {
    this.jarmu ||= {};
    if (this.jarmu[id]) return this.jarmu[id];
    let j;
    try { j = new Jarmu(this.J.V, this.J.scene, tip, x, z, yaw); } catch (e) { console.warn('[szerda] jármű:', e.message); return null; }
    j.obj.name = 'jarmu:szerda-' + id;
    if (szin != null && j.m?.festek?.color) { j.m.festek = j.m.festek.clone ? j.m.festek : j.m.festek; j.m.festek.color.setHex(szin); }
    j.ai = true; j.parkol = true; j.talajra(0); j.allit(0); j.lodAllit(this.J.camera.position, true);
    this.jarmu[id] = j; this.atv.sajat(j.obj);
    return j;
  }
  _jarmuTorol(id) { const j = this.jarmu?.[id]; if (!j) return; j.obj.removeFromParent(); delete this.jarmu[id]; }
  _jarmuKi() { for (const id of Object.keys(this.jarmu || {})) this._jarmuTorol(id); }
  /** A játékos járműve a parkolóba: amivel jött (nem a bicikli), különben a kombi, ha az övé, különben nagyapa motorja.
   *  2026-12-14 (képpel): új játékban a kombi nem a játékosé (a sim „kocka”-ja, megvehető) — a parkoló üres maradt, a
   *  „csomagtartó” a semmi volt. Motoron a két demizson a hátsó ülés két oldalán lóg, látszik. */
  _jatekosAutoParkol() {
    const J = this.J, JM = J.jarmuvek; if (!JM) return null;
    const most = JM.vezet && JM.vezet.id !== 'bicikli' ? JM.vezet : null;
    if (JM.vezet) JM.kiszall(true);
    const v = most || JM.lista.find(x => x.id === 'kombi') || JM.lista.find(x => x.tipus === 'auto') || JM.lista.find(x => x.id === 'mz') || JM.lista.find(x => x.id !== 'bicikli');
    if (!v) return null;
    const [x, z] = W(HELY.jatekosAuto[0], HELY.jatekosAuto[1]);
    v.x = x; v.z = z; v.yaw = HELY.jatekosAuto[2]; v.vx = v.vz = v.w = 0; v.seb = 0; v.korm = 0; v.talajra(0); v.allit(0); v._lerakva = true; v.lodAllit?.(J.camera.position, false);
    this.H.auto = v.id;
    this._demiJarmun();
    return v;
  }
  _autom() { const JM = this.J.jarmuvek; return JM?.lista.find(x => x.id === this.H?.auto) || JM?.lista.find(x => x.id === 'kombi') || null; }
  _motoros() { const v = this._autom(); return v ? v.tipus !== 'auto' : !this.J.jarmuvek?.lista.some(x => x.id === 'kombi'); }
  /** Hol a két demizson (felirat, cél). */
  _rakter() { return this._motoros() ? 'a motor hátsó ülésén' : 'a kombi csomagtartójában'; }
  _csomagtarto() {
    const v = this._autom(); if (!v) return W(HELY.jatekosAuto[0] - 2.4, HELY.jatekosAuto[1]);
    const h = v.tipus === 'auto' ? 2.45 : 0.9; return [v.x - Math.sin(v.yaw) * h, v.z - Math.cos(v.yaw) * h];
  }
  /** Motoron a demizsonok látszanak (a hátsó ülés két oldalán, szíjon); kocsiban a csomagtartóban vannak, nem kellenek. */
  _demiJarmun() {
    for (const k of ['demiJ0', 'demiJ1']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; }
    const v = this._autom(); if (!v || v.tipus === 'auto' || this.H?.demi !== 'kocsi') return;
    for (const [i, s] of [[0, -1], [1, 1]]) {
      const d = demizsonObj(0.85); d.userData.ital.scale.y = 0.85; d.position.set(s * 0.3, 0.34, -0.5); d.rotation.y = i * 1.3;
      v.obj.add(d); this.kellek['demiJ' + i] = d;
    }
  }

  // ================================================================ 3. a szállítás, Géza
  _pult() { return W(H3.bent.pult[0], H3.bent.pult[1] + 0.75); }
  _szallit() {
    const H = this.H, J = this.J;
    if (H.fazis === 'kostol' || H.fazis === 'dontes' || H.fazis === 'akcio' || H.fazis === 'vege') return;
  }
  _csomagbol() {
    const H = this.H, J = this.J; if (this.L?.id !== 'szallit' || H.demi !== 'kocsi') return false;
    const [x, z] = this._csomagtarto(), p = J.jatekosPoz(); if (tav(p, x, z) > H3.tav.csomagtarto || J.jarmuvek?.vezet) return false;
    H.demi = 'kezben'; J.kezek?.kezbe('demizson'); this._demiJarmun();
    J.hang?.play?.('ajto_csapas', { pos: [x, 1, z], vol: 0.4 });
    J.felirat('DEMIZSONOK', 'Húsz liter, két kézben. A karod már most fáj.', 3);
    this._napl('csomagbol', true);
    return true;
  }
  _pultra() {
    const H = this.H, J = this.J; if (this.L?.id !== 'szallit' || H.demi !== 'kezben') return false;
    const [x, z] = this._pult(), p = J.jatekosPoz(); if (tav(p, x, z) > H3.tav.pult) return false;
    H.demi = 'pulton'; J.kezek?.kezbe(null);
    const [px, pz] = W(H3.bent.pult[0], H3.bent.pult[1] + 0.12), y = 1.12;
    for (const [i, dx] of [[0, -0.28], [1, 0.28]]) { const d = demizsonObj(1.25); d.userData.ital.scale.y = 0.85; d.position.set(px + dx, this.N.Y + y, pz); d.rotation.y = i; this.J.scene.add(d); this.kellek['pult' + i] = d; this.atv.sajat(d); }
    J.hang?.play?.('uveg', { vol: 0.7 });
    this._napl('pultra', true);
    this._gezaKostol();
    return true;
  }
  _gezaKostol() {
    const H = this.H, J = this.J; H.fazis = 'kostol';
    const g = this.fig.geza; if (g) { g.sz.anim('all'); g.nez(J.camera); }
    { const p = J.jatekosPoz(), [gx, gz] = W(...HELY.geza); this._nez(p.x, p.z, gx, gz, 1.55); }
    const kesz = () => this._dontesMutat(this._dGeza());
    this._sorozat(GEZA_KOSTOL.map(s => ({ ...s, szoveg: this._sorCsere(s) })), kesz);
  }
  _ajanlat() { return (this.H.elozo?.kedd === 'veres') ? H3.penz.felajanlFelos : H3.penz.felajanl; }
  _dGeza() { return { ...D_GEZA, kerdes: D_GEZA.kerdes.replace('$AR', FT(this._ajanlat()) + ' Ft'), id: 'geza' }; }
  _gezaValaszt(o) {
    const H = this.H, J = this.J;
    H.gezaValasz = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'geza');
    this._mond('geza', o.sor.szoveg, 3.8);
    if (o.id === 'elfogad') { this._fizet(this._ajanlat(), 'Géza fizetett', `${FT(this._ajanlat())} Ft. Kétszáz lett volna.`); H.pont.szallit = false; H.fazis = 'vege'; this._utan(4.2, () => this._szallitVege()); return; }
    if (o.id === 'kostol') {
      H.fazis = 'vege';
      this._utan(3.9, () => { this._sorozat(o.utana, () => { this._fizet(H3.penz.szallit, 'Géza fizetett', `${FT(H3.penz.szallit)} Ft. Vízzel nem lehetett vitatkozni.`); H.pont.szallit = true; this._szallitVege(); }); });
      return;
    }
    // a pultba: valódi ütés (bal klikk) Gézára — lényeges, csak kiüthető; a sofőrök nem tanúk (ez a csárda)
    H.fazis = 'akcio';
    const Er = J.eroszak, f = this.fig.geza;
    if (f) { const [x, z] = W(H3.bent.geza[0], -3.55); f.obj.position.set(x, this._talaj(x, z), z); f.sz.anim('all'); }   // a pult fölé hajol
    if (Er && f) { const F = Er._F(f.obj); if (F) { const A = Er._A(F); A.hp = A.max = H3.verekedes.gezaHp; A.ki = null; } }
    this._tanuKi();
  }
  _gezaUtve() {
    const H = this.H; if (H.fazis !== 'akcio' || H.gezaValasz !== 'pult') return;
    H.fazis = 'vege'; this._napl('gezaUtve', true);
    const o = D_GEZA.valaszok.find(v => v.id === 'pult');
    this._utan(0.6, () => this._sorozat(o.utana, () => { this._fizet(H3.penz.szallit, 'Géza fizetett', `${FT(H3.penz.szallit)} Ft, véres bankjegyekben.`); H.pont.szallit = true; this._tanuVissza(); this._szallitVege(); }));
  }
  _fizet(n, cim, szoveg) { const J = this.J; J.E.core.money += n; this.H.kapott = (this.H.kapott || 0) + n; J.hang?.play?.('penz_papir', { vol: 0.7 }); J.felirat(cim.toUpperCase(), szoveg, 3.8); this._napl('penz', true); }
  _szallitVege() { const H = this.H; if (this.L?.id !== 'szallit') return; this._cetliMutat(6); this._kov(); }

  // ================================================================ 4. Laci a kártyaasztalnál
  _laciHely() { const f = this.fig.laci; return f ? [f.obj.position.x, f.obj.position.z] : W(...H3.bent.kartya); }
  _laci() {
    const H = this.H, J = this.J; if (H.fazis) return;
    const [x, z] = this._laciHely(), p = J.jatekosPoz();
    if (tav(p, x, z) < H3.tav.laci) this._laciAtv();
  }
  _laciAtv() {
    const H = this.H; H.fazis = 'atv';
    this._belsoDiszlet();
    const def = this._relDef(ATV_LACI);
    this._napl('atv+laci');
    this.atv.indit(def, {
      sajat: this._sajat(), esemeny: () => {},
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-laci'); this._kartyaHely(); this._dontesMutat({ ...D_LACI, id: 'laci' }); },
    });
  }
  /** A játékos a kártyaasztal üres széke mögé, Laci felé. */
  _kartyaHely() { const [x, z] = W(...HELY.jatekosKartya), [lx, lz] = this._laciHely(); this._nez(x, z, lx, lz, 1.0); }
  _laciValaszt(o) {
    const H = this.H, J = this.J;
    H.laciValasz = o.id; H.lepes = LI('leszamolas'); this.belepve = H.lepes; this.lepesT = 0;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'laci');
    this._mond('laci', o.sor.szoveg, 3.6);
    this._napl('lepes:leszamolas', true);
    if (o.id === 'kartya') { H.fazis = 'kartya'; H.kartya = { jatekos: 0, laci: 0, kor: 0 }; this._utan(3.8, () => { this._mond('laci', KARTYA.sorok.kezd.szoveg, 4.2); this._utan(4.4, () => this._oszt()); }); return; }
    if (o.id === 'pakt') {
      H.fazis = 'pakt';
      this._utan(3.8, () => this._sorozat(o.utana, () => { H.pont.sofor = true; H.laciSors = 'pakt'; J.felirat('PAKTUM', 'Hatszáz helyett egy év ingyenfuvar Pestre. Laci kezet adott. Ragadt.', 4); this._napl('pakt', true); this._cetliMutat(6); this._ugrik('szef'); }));
      return;
    }
    this._harcIndit();
  }

  // ---------------------------------------------------------------- 4a. huszonegy
  _pakli() {
    if (this.pakliKov?.length) { const p = this.pakliKov; this.pakliKov = null; return p.map(([nev, szin]) => ({ nev, szin, e: (KARTYA.lapok.find(l => l[0] === nev) || ['', 0])[1] })); }
    const p = []; for (const sz of KARTYA.szinek) for (const [nev, e] of KARTYA.lapok) p.push({ nev, szin: sz, e });
    for (let i = p.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
    return p;
  }
  _ossz(l) { return l.reduce((a, c) => a + c.e, 0); }
  _tuz(l) { return l.length === 2 && l.every(c => c.nev === 'ász'); }
  _oszt() {
    const H = this.H, K = H.kartya; if (!K || H.fazis !== 'kartya') return;
    this.pakli = this._pakli();
    this.kez = { j: [this.pakli.pop(), this.pakli.pop()], l: [this.pakli.pop(), this.pakli.pop()], kesz: false };
    K.kor++; this._napl('oszt', true);
    this.J.hang?.play?.('ui_click', { pitch: 1.6, vol: 0.4 });
    this._lapokRajz(false);
    if (this._tuz(this.kez.j)) { this._mond('sofor2', KARTYA.sorok.tuz.szoveg, 3.4); this._utan(1.6, () => this._korVege('jatekos')); return; }
    this._kartyaDontes();
  }
  _lapNev(l) { return l.map(c => c.nev).join(', '); }
  _kartyaDontes() {
    const H = this.H, K = H.kartya, k = this.kez;
    const kerdes = `${K.kor}. leosztás (${K.jatekos}–${K.laci}). Lapjaid: ${this._lapNev(k.j)} (${this._ossz(k.j)}). Laci: ${k.l[0].nev} és egy fordított lap.`;
    this._dontesMutat({ id: 'kartya', kerdes, valaszok: [{ id: 'lap', szoveg: 'Kérek lapot.' }, { id: 'eleg', szoveg: 'Megállok.' }] });
  }
  _kartyaValaszt(o) {
    const k = this.kez; if (!k || k.kesz) return;
    this._napl('kartya:' + o.id, true);
    if (o.id === 'lap') {
      k.j.push(this.pakli.pop()); this.J.hang?.play?.('ui_click', { pitch: 1.8, vol: 0.35 }); this._lapokRajz(false);
      const s = this._ossz(k.j);
      if (s > 21) { this._mond('laci', KARTYA.sorok.besokall.szoveg, 3.4); this._utan(1.2, () => this._korVege('laci')); return; }
      if (s === 21) { this._utan(0.5, () => this._laciHuz()); return; }
      this._utan(0.35, () => this._kartyaDontes());
      return;
    }
    this._laciHuz();
  }
  _laciHuz() {
    const k = this.kez; if (!k) return;
    this._lapokRajz(true);
    let n = 0;
    const huz = () => {
      if (this._ossz(k.l) < H3.kartya.laciAll) { k.l.push(this.pakli.pop()); n++; this._lapokRajz(true); this.J.hang?.play?.('ui_click', { pitch: 1.8, vol: 0.35 }); if (n === 1) this._mond('laci', KARTYA.sorok.laciHuz.szoveg, 2.4); this._utan(0.9, huz); return; }
      const j = this._ossz(k.j), l = this._ossz(k.l);
      if (l > 21) { this._mond('sofor3', KARTYA.sorok.laciBesokall.szoveg, 3.2); this._utan(1.4, () => this._korVege('jatekos')); return; }
      if (l === j) { this._mond('laci', KARTYA.sorok.dontetlen.szoveg, 3.4); this._utan(1.6, () => this._korVege('laci')); return; }
      if (l > j) { this._mond('laci', KARTYA.sorok.laciNyer.szoveg, 3.0); this._utan(1.4, () => this._korVege('laci')); return; }
      this._mond('laci', KARTYA.sorok.jatekosNyer.szoveg, 3.0); this._utan(1.4, () => this._korVege('jatekos'));
    };
    this._utan(0.8, huz);
  }
  _korVege(ki) {
    const H = this.H, K = H.kartya, k = this.kez; if (!K || !k || k.kesz) return;
    k.kesz = true; K[ki]++; this._napl('kor:' + ki, true);
    this.J.felirat(ki === 'jatekos' ? 'TIÉD A LEOSZTÁS' : 'LACIÉ A LEOSZTÁS', `${K.jatekos}–${K.laci}`, 2.4);
    if (K.jatekos >= H3.kartya.nyer) {
      // a döntő leosztás után kiesik az ász Laci ingujjából: Laci a pénzért megy — a platósához
      this._utan(2.6, () => { this._mond('sofor3', KARTYA.sorok.csal.szoveg, 3.0); this._asz(); this._utan(3.2, () => { this._mond('laci', KARTYA.sorok.csalVege.szoveg, 4.2); this._utan(4.4, () => this._menekul()); }); });
      return;
    }
    if (K.laci >= H3.kartya.nyer) { this._utan(2.4, () => { this._mond('laci', KARTYA.sorok.vesztes.szoveg, 4.0); this._utan(4.2, () => this._kudarc('Elkártyáztad nagyapa adósságát. Kétszer.', 'R: új játszma')); }); return; }
    this._utan(2.8, () => this._oszt());
  }
  /** A lapok a kártyaasztalon: a tieid a széked előtt (felfelé), Lacié előtte (az első fordítva, amíg nem húz). */
  _lapokRajz(laciMutat) {
    const k = this.kez, N = this.N; if (!k || !N) return;
    const [kx, kz] = W(...H3.bent.kartya), y = N.Y + 0.797;
    const lap = (nev, lista, x, z, ry, rejt) => {
      const old = this.kellek[nev]; if (old) { old.material.map?.dispose(); old.geometry.dispose(); old.removeFromParent(); }
      const t = lapokTex(lista.map((c, i) => rejt && i === 1 ? ['?', 'x'] : [c.nev, c.szin]));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13), belso(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: true, alphaTest: 0.05 })));
      m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, y, z); this.J.scene.add(m); this.kellek[nev] = m; this.atv.sajat(m); return m;
    };
    lap('lapJ', k.j, kx + 0.05, kz + 0.3, 0, false);
    lap('lapL', k.l, kx, kz - 0.32, Math.PI, !laciMutat);
  }
  _asz() {
    const f = this.fig.laci; if (!f) return;
    const w = f.sz.cs.HandL?.getWorldPosition(new THREE.Vector3()) || f.obj.position.clone().add(new THREE.Vector3(0, 0.9, 0));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.096), new THREE.MeshStandardMaterial({ map: lapokTex([['ász', 'piros']]), roughness: 0.6 }));
    m.position.copy(w); this.J.scene.add(m); this.kellek.asz = m; this.atv.sajat(m);
    const y0 = w.y, y1 = this.N.Y + 0.8;
    this.anim.push({ t: 0, dur: 0.7, f: u => { m.position.y = y0 + (y1 - y0) * u * u; m.rotation.set(-Math.PI / 2 * u, u * 3, 0); } });
    this._napl('asz', true);
  }

  // ---------------------------------------------------------------- 4b. a csárda-verekedés
  _harcIndit() {
    const J = this.J, H = this.H, Er = J.eroszak; if (!Er || this.vk) return;
    H.fazis = 'harc';
    J.csiny?.lakok?.frissit?.();
    const ids = ['laci', 'sofor3', 'sofor4', 'sofor5'];
    const A = ids.map(id => this.fig[id]).filter(f => f && f.obj.parent);
    for (const f of A) { f.ul = false; f.alapKlip = 'all'; f.seta = null; f.nez(null); f.sz.anim('all', { atmenet: 0.15 }); }
    // 2026-12-14 (16-os kép: a felpattanó sofőr lába a széke helyén, a székben állt — átmetszés): a kártyaasztal székei
    // felálláskor hátracsúsznak (0,3 mp, kifelé az asztaltól), a sofőr előttük áll
    { const [kx, kz] = W(...H3.bent.kartya);
      for (const s of this.N?.eszkoz?.szekek || []) {
        const dx = s.position.x - kx, dz = s.position.z - kz, d = Math.hypot(dx, dz); if (!s.visible || d > 1.3 || d < 0.05) continue;
        const fx = s.position.x, fz = s.position.z, tx = kx + dx / d * (d + 0.85), tz = kz + dz / d * (d + 0.85), r0 = s.rotation.y, r1 = r0 + (Math.random() - 0.5) * 0.6;
        this.anim.push({ t: 0, dur: 0.3, f: u => { const e = 1 - (1 - u) ** 2; s.position.x = fx + (tx - fx) * e; s.position.z = fz + (tz - fz) * e; s.rotation.y = r0 + (r1 - r0) * e; s.updateMatrixWorld(true); } });
      }
      J.hang?.play?.('ajto_csapas', { pos: [kx, 0.5, kz], vol: 0.35, rate: 1.6 }); }
    // Laci lényeges (el kell menekülnie), a sofőrök ölhetők; Géza és az alvó nem harcol, nem tanú
    const hp = (f, n) => { const F = f && Er._F(f.obj); if (!F) return; const S = Er._A(F); if (S.ki === 'halott') return; S.hp = S.max = n; S.ki = null; };
    hp(this.fig.laci, H3.verekedes.laciHp); for (const id of ['sofor3', 'sofor4', 'sofor5']) hp(this.fig[id], H3.verekedes.soforHp);
    for (const id of ['geza', 'alvo']) if (this.fig[id]) this.fig[id].obj.userData.sebezhetetlen = true;
    this._tanuKi();
    this.vk = Er.verekedes(A.map(f => f.obj), { jatekos: true, egymas: false, csapatok: [A.map(f => f.obj)], frissit: false, kovetkezmeny: false, sebzes: H3.verekedes.npcSebzes });
    for (const f of A) this.harcos.add(f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id);
    if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    this.harcT = 0; this.sorT = 2.0; this.sorUtolso = []; this.bark = 0;
    this.J.razas?.(0.12);
    this._napl('harc+', true);
  }
  _all(f) { const h = this.J.eroszak?.hp(f.obj); return !!f.obj.parent && (!h || !h.ki || h.ki === 'tantorog' || h.ki === 'felall'); }
  _leszamolas(dt) {
    const H = this.H; if (H.kudarc) return;
    if (H.fazis !== 'harc') return;
    const J = this.J, V = H3.verekedes; this.harcT += dt;
    this.sorT -= dt;
    if (this.sorT <= 0) {
      this.sorT = rnd(4, 7);
      const jo = HARC_SOROK.filter(s => !this.sorUtolso.includes(s.id) && this.fig[s.ki] && (s.ki === 'geza' || this._all(this.fig[s.ki])));
      const s = jo[(Math.random() * jo.length) | 0];
      if (s) { sor(NEV[s.ki], s.szoveg, 3.2); this.sorUtolso.push(s.id); if (this.sorUtolso.length > 3) this.sorUtolso.shift(); this.bark++; }
    }
    const Er = J.eroszak, l = this.fig.laci, lh = l && Er.hp(l.obj);
    const fekszik = id => { const f = this.fig[id]; if (!f) return true; const h = Er.hp(f.obj); return !f.obj.parent || (h && (h.ki === 'ko' || h.ki === 'halott')); };
    const soforLe = ['sofor3', 'sofor4', 'sofor5'].every(fekszik);
    if ((lh && lh.hp <= lh.max * V.menekulHp) || soforLe || this.harcT > V.menekulMp) {
      H.harc = { mp: kerek(this.harcT), sorok: this.bark || 0, laciHp: lh?.hp ?? null, soforLe };
      this._napl('harc-', true);
      this._menekul();
    }
  }
  /** Laci menekül (a kártyán vesztve vagy a verekedésből): ki az ajtón, a platósába, a dűlőre. */
  _menekul() {
    const J = this.J, H = this.H, Er = J.eroszak;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
    for (const f of [...this.harcos]) this.harcos.delete(f);
    const l = this.fig.laci; if (l && Er) { const h = Er.hp(l.obj); if (h?.ki) Er.eleszt(l.obj); }
    this._tanuVissza();
    if (['szek', 'dako', 'uveg'].includes(J.kezek?.targyId)) J.kezek.kezbe(null);
    H.fazis = 'menekul';
    for (const k of ['lapJ', 'lapL', 'asz']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; }
    this._csardaDiszlet();
    const def = this._relDef(ATV_MENEKUL);
    this._napl('atv+menekul');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => this._menekulEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-menekul'); this._menekulEsemeny({ mit: 'indul' }); this._gezaPultra(); H.lepes = LI('uldozes'); this.belepve = H.lepes; this.lepesT = 0; this._uldozJatekos(); H.fazis = 'uldoz'; this._napl('uldoz+', true); },
    });
  }
  _gezaPultra() {
    const g = this.fig.geza; if (!this._gezaAjtoban || !g) return; this._gezaAjtoban = false;
    const [x, z] = W(...HELY.geza); g.obj.position.set(x, this._talaj(x, z), z); g.obj.rotation.y = g.ry = 0; g.seta = null; g.sz.anim('konyokol', { atmenet: 0.05 });
  }
  _menekulEsemeny(e) {
    const J = this.J;
    if (e.mit === 'kifut') {
      const f = this.fig.laci || this._uj('laci', figuraSpec('laci'), ...W(-1.3, 3.6), 0, NEV.laci, { pontos: true });
      f.ul = false; f.alapKlip = 'all'; const [x, z] = W(-1.3, 3.8); f.obj.position.set(x, this._talaj(x, z), z);
      const [tx, tz] = W(HELY.platos[0] - 1.2, HELY.platos[1] - 1.6); f.setal(tx, tz, null, null, 4.4); f.sz.anim('fut', { sebesseg: 1.0 });
      this.zacsko = true;
      // Géza az ajtóba áll (a második beállítás az övé); az átvezető végén vissza a pult mögé
      const g = this.fig.geza; if (g && !this.J.eroszak?.hp(g.obj)?.ki) { const [gx, gz] = W(-1.3, 6.4); g.obj.position.set(gx, this._talaj(gx, gz), gz); g.obj.rotation.y = g.ry = 0; g.seta = null; g.sz.anim('all', { atmenet: 0.05 }); this._gezaAjtoban = true; }
    }
    if (e.mit === 'beszall' && this.fig.laci) { J.hang?.play?.('ajto_csapas', { pos: [...W(HELY.platos[0], HELY.platos[1])].map((v, i) => i === 1 ? 1 : v) }); this.fig.laci.torol(); delete this.fig.laci; }
    if (e.mit === 'indul' && !this.lHajt) this._uldozIndit(false);
  }

  // ================================================================ 5. az üldözés
  /** Laci útvonala: ki a parkolóból a dűlőre, Tanyabokor, az erdőszél, a nyugati tanya (ha odaér: elveszett a pénz). */
  _utvonal() {
    const [sx, sz] = W(HELY.platos[0], HELY.platos[1]), be = W(21, 19.5);
    const a = ut(be, 'tanyabokor'), b = ut('tanyabokor', 'erdo_ny'), c = ut('erdo_ny', 'ny_tanya2');
    const pts0 = [[sx, sz], [sx + 9, sz - 0.5], ...a, ...b.slice(1), ...c.slice(1)];
    const pts = eltol(pts0, 1.1); pts[0] = [sx, sz]; pts[1] = [sx + 9, sz - 0.5];
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, L: cum.at(-1) };
  }
  _utPont(U, s) {
    s = Math.max(0, Math.min(U.L, s));
    let i = 1; while (i < U.pts.length - 1 && U.cum[i] < s) i++;
    const a = U.pts[i - 1], b = U.pts[i], l = U.cum[i] - U.cum[i - 1] || 1, u = (s - U.cum[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  }
  _utVetit(U, x, z, s0) {
    let best = s0, bd = 1e9;
    for (let i = 1; i < U.pts.length; i++) {
      if (U.cum[i] < s0 - 30 || U.cum[i - 1] > s0 + 60) continue;
      const a = U.pts[i - 1], b = U.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), px = a[0] + dx * u, pz = a[1] + dz * u, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; best = U.cum[i - 1] + u * Math.sqrt(l2); }
    }
    return best;
  }
  _uldozIndit(ujra) {
    const J = this.J, H = this.H;
    const [x, z] = W(HELY.platos[0], HELY.platos[1]);
    const h = this._jarmu('laci', 'platos', x, z, HELY.platos[2], 0x7a2a1e); if (!h) return;
    h.x = x; h.z = z; h.yaw = HELY.platos[2]; h.vx = h.vz = h.w = 0; h.seb = 0; h.korm = 0; h.talajra(0); h.allit(0);
    h.ai = true; h.parkol = false;
    this.ut = this._utvonal(); this.uS = 0; this.elakadT = 0; this.kozelT = 0; this.uldozT = 0; this.indulT = ujra ? H3.uldozes.indulMp : 0;
    this.lHajt = true;
    this.uHang?.stop?.(0.2); this.uHang = J.hang?.loop?.('motor_penzugyor', { pos: h.obj, doppler: true, rpm: 0.4, gaz: 0.6, vol: 0.9 }) || null;
    if (ujra) { this._uldozJatekos(); H.fazis = 'uldoz'; H.kudarc = null; this._napl('uldoz+', true); }
  }
  /** A játékos a kocsijában a parkolóban, a dűlő felé (Laci előtte ~25 m-rel). */
  _uldozJatekos() {
    const J = this.J, JM = J.jarmuvek; if (!JM) return;
    const v = this._autom() || JM.lista.find(x => x.id !== 'bicikli'); if (!v) return;
    if (JM.vezet) JM.kiszall(true);
    const [x, z] = W(HELY.jatekosAuto[0] - 2.0, HELY.jatekosAuto[1] - 4.2);
    v.x = x; v.z = z; v.yaw = HELY.jatekosAuto[2] - 0.05; v.vx = v.vz = v.w = 0; v.seb = 0; v.korm = 0; v.talajra(0); v.allit(0); v._lerakva = false;
    JM.beszall(v.id, true);
    this.H.auto = v.id;
  }
  _uldozes(dt) {
    const H = this.H; if (H.fazis !== 'uldoz' || H.kudarc) { if (this.uHang && H.kudarc) { this.uHang.stop?.(0.4); this.uHang = null; } return; }
    this._laciLep(dt);
    this._uldozMeres(dt);
  }
  /** Laci vezet: tiszta üldözés az útvonalon, kanyar előtt lassít; elakadva előrébb ugrik az úton. */
  _laciLep(dt) {
    const J = this.J, h = this.jarmu?.laci, U = this.ut, UH = H3.uldozes; if (!h || !U) return;
    if (this.indulT > 0) { this.indulT -= dt; h.update(dt, { gaz: 0, korm: 0, kezifek: true }); h.lodAllit(J.camera.position, true); return; }
    // 2026-12-14 (képpel): a fizikai kormányzás a dűlőre forduláskor kisodródott a mezőre (úton kívüli jármű = bukott
    // kapu) — Laci most sínen megy az útvonalon (a gáz és a kanyar előtti lassítás marad, a kerék forog, a karosszéria
    // bólint), az ütközés (a lökés) a sebességéből számol
    const seb0 = Math.max(0, h.seb);
    const [tx, tz] = this._utPont(U, this.uS + 4), [ax, az] = this._utPont(U, this.uS + 22);
    const kanyar = Math.abs(szog(Math.atan2(ax - tx, az - tz) - h.yaw));
    let celSeb = UH.seb * (1 - UH.kanyarLassit * Math.min(1, kanyar / 1.1));
    if (this.uS < 30) celSeb = Math.min(celSeb, 7 + this.uS * 0.5);   // a parkolóból kifordulva
    const gaz = Math.max(-1, Math.min(1, (celSeb - seb0) * 0.5));
    const seb = Math.max(0, seb0 + gaz * (gaz > 0 ? 4.0 : 7.0) * dt);
    this.uS = Math.min(U.L, this.uS + seb * dt);
    const [x, z] = this._utPont(U, this.uS), [x2, z2] = this._utPont(U, this.uS + 2.5);
    const yaw = Math.atan2(x2 - x, z2 - z), dyaw = szog(yaw - h.yaw);
    h.korm = Math.max(-0.6, Math.min(0.6, dyaw * 3)); h.yaw += dyaw * Math.min(1, dt * 8);
    h.x = x; h.z = z; h.seb = seb; h.vx = Math.sin(h.yaw) * seb; h.vz = Math.cos(h.yaw) * seb; h.w = 0;
    h.talajra(dt); h.allit(dt);
    h.lodAllit(J.camera.position, true);
    if (this.uHang?.set) this.uHang.set({ rpm: 0.3 + Math.min(1, seb / 25) * 0.6, gaz: gaz > 0 ? 0.8 : 0.3 });
  }
  _uldozMeres(dt) {
    const J = this.J, H = this.H, h = this.jarmu?.laci, UH = H3.uldozes; if (!h) return;
    this.uldozT += dt;
    const p = J.jatekosPoz(), d = Math.hypot(p.x - h.x, p.z - h.z); this.lTav = d;
    const v = J.jarmuvek?.vezet;
    if (v && v !== h) { h.utes = 0; jarmuUtkozes([v, h]); if (h.utes > UH.ramm) { this._napl('ramm', true); this._utolert('ramm'); return; } if (h.utes > 1) this._napl('koccanas', true); }
    if (d <= UH.utolerTav) { this.kozelT += dt; if ((this.kozelT * 10 | 0) !== ((this.kozelT - dt) * 10 | 0)) this._napl('kozel', true); } else this.kozelT = Math.max(0, this.kozelT - dt * 2);
    if (this.kozelT >= UH.utolerMp) { this._utolert('utolert'); return; }
    if (d > UH.elveszitTav && this.uldozT > 4) { this._kudarc('Laci eltűnt a dűlőn. A hatszázzal.', 'R: újra az üldözés'); return; }
    if (this.ut && this.ut.L - this.uS < 12) this._kudarc('Laci elérte a nyugati tanyát. Ott a sógora lakik, meg két kutya.', 'R: újra az üldözés');
  }
  /** Utolérted: Laci a kukoricásba hajt (a vágás elrejti, ha messzebb történt), ATV_KUKORICA. */
  _utolert(mod) {
    const H = this.H; if (H.fazis !== 'uldoz') return;
    H.fazis = 'atv'; H.utoleres = mod; this.lHajt = false; this.uHang?.stop?.(0.5); this.uHang = null;
    this._napl('utolert:' + mod, true);
    this._kov();
  }

  // ================================================================ 6. a kukoricásban
  /** A hely: a kukoricás nyugati széle, a Tanyabokor felőli dűlő mellett; a platós orral a kukoricában. */
  _kukHely() {
    // 2026-12-14 (képpel): Laci eddig a tábla szélén, a kukoricafalban állt (a levelek takarták, KO-n nem tudott eldőlni);
    // most a platós orra a kukoricafalnál áll meg (nem megy át rajta: átmetszés = bukott kapu), Laci kiszállt mellé a
    // tarlóra — a kukoricafal a háttér
    const K = KUKORICAS, e = K.x - K.w / 2, x = e - 2.7, z = K.z + 2;
    return { x, z, yaw: Math.PI / 2, lx: e - 3.4, lz: z - 2.5, jx: e - 8.4, jz: z + 1.0 };
  }
  _kukoricaBe() {
    const J = this.J, H = this.H, P = this._kukHely();
    const h = this._jarmu('laci', 'platos', P.x, P.z, P.yaw, 0x7a2a1e);
    if (h) { h.x = P.x; h.z = P.z; h.yaw = P.yaw; h.vx = h.vz = h.w = 0; h.seb = 0; h.talajra(0); h.allit(0); h.ai = true; h.parkol = true; h.pitch = 0.08; h.roll = -0.06; h.allit(0); h.lodAllit(J.camera.position, true); }
    const JM = J.jarmuvek; if (JM?.vezet) { const v = JM.vezet; JM.kiszall(true); const sx = P.jx - 7, sz = P.jz + 4; v.x = sx; v.z = sz; v.yaw = Math.atan2(P.x - sx, P.z - sz); v.vx = v.vz = v.w = 0; v.seb = 0; v.talajra(0); v.allit(0); v._lerakva = true; }
    this._nez(P.jx, P.jz, P.lx, P.lz, 1.3);
    const f = this._uj('laci', figuraSpec('laci'), P.lx, P.lz, Math.atan2(P.jx - P.lx, P.jz - P.lz), NEV.laci, { pontos: true });
    f.sz.anim('ijedt', { atmenet: 0.05 });
    const z = penzZacsko(); J.scene.add(z); this.kellek.zacsko = z; this.atv.sajat(z); this.zacsko = true;
    if (H.vegeValasz) { this._dontesMutat({ ...D_KUKORICA, id: 'kukorica' }); return; }
    if (H.fazis === 'dontes' || H.fazis === 'lecke') return;
    this._kukoricaAtv();
  }
  _kukoricaAtv() {
    const J = this.J, H = this.H, P = this._kukHely(); H.fazis = 'atv';
    // a kamera y-ja a talaj fölött értendő (atvezeto.js). 2026-12-14 (képpel): a dűlő felőli nyitókép egy hát mögé került
    // (a kép a földet mutatta) — a kukoricafal mentén északról nézünk, ott a talaj egy szinten van a platóssal
    const def = { ...ATV_KUKORICA, takar: { pos: [P.x, P.z], r: 30 },
      kamera: [
        { t: 0, pos: [P.x - 2.8, 2.3, P.z - 13], nez: [P.x, 1.0, P.z], fov: 46 },          // észak felől: a platós orral a kukoricafalnál
        { t: 5.9, pos: [P.x - 3.2, 2.0, P.z - 10.5], nez: [P.lx, 1.2, P.lz], fov: 40 },
        { t: 6.0, vagas: true, pos: [P.lx - 2.1, 1.6, P.lz - 1.2], nez: [P.lx, 1.5, P.lz], fov: 34 },   // Laci közelije, mögötte a kukoricafal
        { t: 11.3, pos: [P.lx - 1.9, 1.6, P.lz - 1.05], nez: [P.lx, 1.5, P.lz], fov: 30 },
        { t: 11.4, vagas: true, pos: [P.jx - 1.0, 1.7, P.jz - 0.6], nez: [P.lx, 1.3, P.lz], fov: 40 },  // a te szemed
        { t: 15, pos: [P.jx - 0.6, 1.7, P.jz - 0.4], nez: [P.lx, 1.35, P.lz], fov: 36 },
      ],
      sorok: ATV_KUKORICA.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null, id: s.ki })) };
    this._napl('atv+kukorica');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => { if (e.mit === 'kimaszik') { J.csiny?.hat?.pamacsok?.(new THREE.Vector3(P.x + 1.5, this._talaj(P.x, P.z) + 1.0, P.z), 10, 0xd8d4cc, { r: 1.0, fel: 1.6, mp: 4, alfa: 0.35, seb: 0.5 }); J.hang?.play?.('fek', { pos: [P.x, 1, P.z], vol: 0.5 }); } },
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-kukorica'); this._nez(P.jx, P.jz, P.lx, P.lz, 1.3); this._dontesMutat({ ...D_KUKORICA, id: 'kukorica' }); },
    });
  }
  _kukValaszt(o) {
    const H = this.H, J = this.J;
    H.vegeValasz = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'laci');
    this._mond('laci', o.sor.szoveg, 3.6);
    if (o.id === 'elenged') {
      H.fazis = 'vege';
      this._utan(1.2, () => this._zacskoAt('Hatszázezer forint, nejlonzacskóban. Laci szaga is benne van.'));
      this._utan(3.8, () => { const f = this.fig.laci; if (f) { const P = this._kukHely(); f.setal(P.x - 30, P.z - 26, null, () => { f.torol(); delete this.fig.laci; }, 1.1); } H.laciSors = 'elenged'; this._kov(); });
      return;
    }
    // „lecke”: Laci ölhető; valódi közelharc
    H.fazis = 'lecke';
    const Er = J.eroszak, f = this.fig.laci;
    if (Er && f) { Er.lenyeges(f.obj, false); const F = Er._F(f.obj); if (F) { const A = Er._A(F); A.hp = A.max = H3.kukorica.laciHp; A.ki = null; } }
    this._tanuKi();
  }
  _kukorica() {
    const H = this.H; if (H.fazis !== 'lecke') return;
    const f = this.fig.laci, Er = this.J.eroszak;
    const h = f ? Er?.hp(f.obj) : { ki: 'halott' };
    if (!f || h?.ki === 'ko' || h?.ki === 'halott') this._leckeVege(!f || h?.ki === 'halott' ? 'halott' : 'ko');
  }
  _leckeVege(mod) {
    const H = this.H; if (H.fazis !== 'lecke') return;
    H.fazis = 'zacsko'; H.laciSors = mod; this._napl('lecke:' + mod, true);
    // a zacskó a földre esik (E: felveszed)
    const z = this.kellek.zacsko, P = this._kukHely();
    this.zacsko = false;
    if (z) { const x = P.lx + 0.6, zz = P.lz + 0.4; z.position.set(x, this._talaj(x, zz), zz); z.rotation.set(0, 0.6, 0.4); }
    const s = KUKORICA_SOROK[mod === 'halott' ? 'halott' : 'ko']; sor(null, s.szoveg, 4.2);
  }
  _zacskoFel() {
    const H = this.H; if (this.L?.id !== 'kukorica' || H.fazis !== 'zacsko') return false;
    const z = this.kellek.zacsko, p = this.J.jatekosPoz(); if (!z || tav(p, z.position.x, z.position.z) > H3.tav.targy + 0.4) return false;
    this._zacskoAt('Hatszázezer forint. A zacskón Laci vére. A pénz nem büdös, csak ez.');
    H.fazis = 'vege'; this._utan(2.0, () => this._kov());
    return true;
  }
  _zacskoAt(szoveg) {
    const H = this.H; this.kellek.zacsko?.removeFromParent(); delete this.kellek.zacsko; this.zacsko = false;
    this._fizet(H3.penz.laci, 'Laci pénze', szoveg); H.pont.sofor = true; this._cetliMutat(5);
  }
  /** A zacskó Laci bal kezében (a csukló világhelyét követi). */
  _zacskoKezben() {
    const z = this.kellek.zacsko, f = this.fig.laci; if (!z || !f || !this.zacsko) return;
    const cs = f.sz.cs, w = (cs.WristL || cs.HandL || cs.LowerArmL)?.getWorldPosition(_v); if (!w) return;
    z.position.set(w.x, w.y - 0.22, w.z); z.rotation.set(0, f.obj.rotation.y, 0);
  }

  // ================================================================ 7. a széf
  _szefHely() { return W(...H3.bent.szef); }
  _szefBe() {
    const H = this.H, J = this.J;
    this._belsoDiszlet();
    // a sofőrök (akik élnek) elmentek; a kártyaasztal üres; Géza a pultnál
    for (const id of ['sofor3', 'sofor4', 'sofor5', 'laci']) { this.fig[id]?.torol(); delete this.fig[id]; }
    if (H.szef === 'nyitva') { this._szamlaAtv(); return; }
    this.kod = '';
  }
  _szef(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), [x, z] = this._szefHely();
    if (H.fazis === 'gezaHarc') {
      const f = this.fig.geza, h = f && J.eroszak?.hp(f.obj);
      if (!f || h?.ki === 'ko' || h?.ki === 'halott') { try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; this.harcos.clear(); this._tanuVissza(); sor(null, SZEF_SOROK.gezaKo.szoveg, 3.4); this._napl('gezaKo', true); H.fazis = null; this._szefNyit('feszit'); }
      return;
    }
    if (H.fazis) return;
    // feszítővas: E nyomva a széfnél
    const tart = J.kezek?.targyId === 'feszvas' && tav(p, x, z) < H3.tav.szef + 0.3 && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    if (tart && !this.feszHang) { this.feszHang = true; J.hang?.play?.('hordo_fedel', { pos: [x, 0.6, z], vol: 0.8, rate: 0.55 }); this._napl('feszit', true); }
    if (!tart) this.feszHang = false;
    this.fesz = Math.max(0, (this.fesz || 0) + (tart ? dt : -dt * 0.5));
    if (tart && Math.floor(this.fesz * 3) !== Math.floor((this.fesz - dt) * 3)) { J.hang?.play?.('hordo_fedel', { pos: [x, 0.6, z], vol: 0.6, rate: 0.5 + Math.random() * 0.2 }); J.razas?.(0.05); }
    if (this.fesz >= H3.szef.feszMp) { this.fesz = 0; this._feszitve(); }
  }
  _kodIndit() {
    const H = this.H, J = this.J; if (this.L?.id !== 'szef' || H.fazis) return false;
    const [x, z] = this._szefHely(), p = J.jatekosPoz(); if (tav(p, x, z) > H3.tav.szef || J.kezek?.targyId === 'feszvas') return false;
    H.fazis = 'kod'; this.kod = ''; J.zar(true);
    this._kodRajz(); this._napl('kod+', true);
    return true;
  }
  _kodRajz() {
    const el = q('.tt-valasz'); el.innerHTML = '';
    const d = document.createElement('div'); d.className = 'tt-tipp'; d.textContent = 'Számbillentyűk · Esc: mégse'; el.appendChild(d);
    el.classList.add('be');
    const s = (this.kod + '____').slice(0, 4).split('').join(' ');
    sor(null, `A széf számzára: ${s}`, 30);
  }
  _kodBe(c) {
    const H = this.H, J = this.J; if (H.fazis !== 'kod') return;
    this.kod += c; J.hang?.play?.('ui_click', { pitch: 2.2, vol: 0.4 });
    this._kodRajz();
    if (this.kod.length < 4) return;
    q('.tt-valasz').classList.remove('be'); J.zar(false);
    if (this.kod === H3.szef.kod) { H.fazis = null; this._napl('kodJo', true); this._szefNyit('kod'); return; }
    H.fazis = null; this.kod = ''; sor(null, SZEF_SOROK.rossz.szoveg, 3.6); J.hang?.play?.('ui_click', { pitch: 0.6, vol: 0.5 }); this._napl('kodRossz', true);
  }
  _kodKi() { const H = this.H; if (H?.fazis !== 'kod') return; H.fazis = null; q('.tt-valasz').classList.remove('be'); sorKi(); this.J.zar(false); }
  _feszvasFel() {
    const N = this.N, J = this.J, f = N?.eszkoz?.feszvas; if (this.L?.id !== 'szef' || !f || !f.visible || this.H.fazis) return false;
    const p = J.jatekosPoz(); if (tav(p, f.position.x, f.position.z) > H3.tav.feszvas) return false;
    f.visible = false; J.kezek?.kezbe('feszvas'); J.hang?.play?.('hordo_fedel', { vol: 0.4, rate: 1.4 });
    J.felirat('FESZÍTŐVAS', 'Géza „kulcsa”. Nyomd a széfnél (E).', 3); this._napl('feszvasFel', true);
    return true;
  }
  /** Feszítővassal: a zár enged, és Géza berohan (verekedés; ő lényeges, csak kiüthető). */
  _feszitve() {
    const H = this.H, J = this.J; H.szef = 'feszit'; H.fazis = 'gezaJon';
    J.hang?.play?.('ajto_csapas', { vol: 0.9 }); J.razas?.(0.14);
    this.N?.szefAjto?.userData.nyit(0.25);
    const g = this.fig.geza || this._uj('geza', figuraSpec('geza'), ...W(...HELY.geza), 0, NEV.geza, { pontos: true });
    const [ax, az] = W(3.0, -1.8);
    g.setal(ax, az, null, () => {
      sor(NEV.geza, SZEF_SOROK.feszit.szoveg, 3.6);
      const Er = J.eroszak; if (!Er) { this._szefNyit('feszit'); return; }
      const F = Er._F(g.obj); if (F) { const A = Er._A(F); A.hp = A.max = H3.verekedes.gezaHp; A.ki = null; }
      g.obj.userData.sebezhetetlen = false;
      this._tanuKi();
      this.vk = Er.verekedes([g.obj], { jatekos: true, egymas: false, frissit: false, kovetkezmeny: false, sebzes: H3.verekedes.npcSebzes });
      this.harcos.add(g); const Vk = Er.verekedesek.find(v => v.id === this.vk.id); if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
      H.fazis = 'gezaHarc'; this._napl('gezaHarc+', true);
    }, 3.6);
    g.sz.anim('fut', { sebesseg: 1.0 });
    this._napl('gezaJon', true);
  }
  _szefNyit(mod) {
    const H = this.H, J = this.J; H.szef = 'nyitva'; H.szefMod = mod; H.pont.szef = true;
    if (J.kezek?.targyId === 'feszvas') J.kezek.kezbe(null);
    const A = this.N?.szefAjto; let u0 = 0;
    this.anim.push({ t: 0, dur: 1.3, f: u => A?.userData.nyit(Math.max(u0, easeInOut(u))), kesz: () => this._szamlaAtv() });
    J.hang?.play?.('kapu', { vol: 0.6, rate: 0.7 });
    this._napl('szefNyit', true);
  }
  _szamlaAtv() {
    const H = this.H, J = this.J, N = this.N; H.fazis = 'atv';
    N?.szefAjto?.userData.nyit(1);
    // a számlák és a pecsét az íróasztalon (a széfből kivéve)
    const [dx, dz] = W(5.45, -2.05), [px, pz] = W(5.85, -2.35), y = N.Y + 0.79;
    const sk = szamlaKoteg(); sk.traverse(o => { if (o.isMesh) belso(o.material); }); sk.position.set(dx, y, dz); sk.rotation.y = Math.PI / 2; J.scene.add(sk); this.kellek.szamla = sk; this.atv.sajat(sk);
    const pc = pecset(); pc.traverse(o => { if (o.isMesh) belso(o.material); }); pc.position.set(px, y, pz); J.scene.add(pc); this.kellek.pecset = pc; this.atv.sajat(pc);
    const [sx, sz] = this._szefHely(), [ex, ez] = W(4.4, -1.6);
    const kam = [
      { t: 0, pos: [ex, 1.6, ez], nez: [...W(6.82, -4.36)].reduce((a, v, i) => (i ? [a[0], 0.6, v] : [v]), []), fov: 44 },
      { t: 10.7, pos: [ex + 0.3, 1.55, ez - 0.3], nez: [...W(6.82, -4.3)].reduce((a, v, i) => (i ? [a[0], 0.55, v] : [v]), []), fov: 40 },
      { t: 10.8, vagas: true, pos: [dx - 0.05, 1.32, dz + 0.32], nez: [dx, 0.79, dz - 0.02], fov: 34 },
      { t: 16.3, pos: [dx - 0.02, 1.25, dz + 0.28], nez: [dx, 0.79, dz - 0.02], fov: 30 },
      { t: 16.4, vagas: true, pos: [px - 0.42, 1.12, pz + 0.38], nez: [px, 0.84, pz], fov: 30 },
      { t: 21.5, pos: [px - 0.38, 1.1, pz + 0.34], nez: [px, 0.84, pz], fov: 27 },
      { t: 21.6, vagas: true, pos: [ex - 0.6, 1.65, ez + 0.9], nez: [dx, 0.9, dz], fov: 46 },
      { t: 30, pos: [ex - 0.4, 1.65, ez + 0.6], nez: [dx, 0.9, dz], fov: 42 },
    ];
    const def = { ...ATV_SZAMLA, kamera: kam, takar: { pos: [sx, sz], r: 10 }, sorok: ATV_SZAMLA.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null, id: s.ki })) };
    this._napl('atv+szamla');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => { if (e.mit === 'zseb') { for (const k of ['szamla', 'pecset']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; } J.hang?.play?.('penz_papir', { vol: 0.4, rate: 0.8 }); } },
      beszel: () => {},
      vege: () => {
        this._napl('atv-szamla');
        for (const k of ['szamla', 'pecset']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; }
        // a nyom a következő napokhoz (a Kedd mintájára: flag + a nap saját mezője)
        H.nyom = 'hamis_szamlak'; this.TS.flag.bokor_mos = true; this.TS.flag.pecset_nalad = true;
        J.felirat('NAGYAPA PECSÉTJE', 'És három hamis számla. Bokorék nagyapa nevén mossák a pénzt.', 4.5);
        const g = this.fig.geza; if (g && H.szef !== 'feszit') this._mond('geza', SZEF_SOROK.gezaAjto.szoveg, 3.6, 0.6);
        { const [x, z] = W(4.6, -1.5), [tx, tz] = W(6.8, -4.3); this._nez(x, z, tx, tz, 0.8); }
        this._cetliMutat(6);
        this._kov();
      },
    });
  }

  // ================================================================ eroszak-események
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz) return;
    const sajat = e.tamado === 'jatekos';
    if (sajat || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    // Géza a pultba verve
    if (e.tipus === 'talalat' && sajat && this.fig.geza && e.F?.obj === this.fig.geza.obj && H.gezaValasz === 'pult' && H.fazis === 'akcio') {
      const p = e.pos; this.J.eroszak?.ver?.froccs?.(new THREE.Vector3(p.x, p.y + 1.5, p.z), new THREE.Vector3(0, -0.2, -1), 0.4);
      this._gezaUtve();
    }
    // a berendezés eltörik: a szék és az üveg egy ütés után, a dákó háromra
    if (e.tipus === 'talalat' && sajat && ['szek', 'uveg', 'dako'].includes(e.fegyver)) this._torik(e.fegyver, e.pos);
    if (e.tipus === 'jatekosKo') {
      if (this.L?.id === 'leszamolas' && H.fazis === 'harc') this._kudarc('A sofőrök kidobtak a parkolóba. Arccal előre.', 'R: újra a verekedés');
      else if (this.L?.id === 'szef' && H.fazis === 'gezaHarc') this._kudarc('Géza kiütött. Egy kocsmáros. Ezt a falu sosem felejti el.', 'R: újra');
    }
  }
  _torik(id, p) {
    const J = this.J;
    if (id === 'dako') { this.dakoUtes = (this.dakoUtes || 0) + 1; if (this.dakoUtes < 3) return; this.dakoUtes = 0; }
    J.kezek?.kezbe(null);
    const pos = new THREE.Vector3(p?.x ?? 0, (p?.y ?? 0) + 1.3, p?.z ?? 0);
    if (id === 'uveg') J.hang?.play?.('uveg', { pos: [pos.x, pos.y, pos.z], vol: 1.0, rate: 0.7 });
    else J.hang?.play?.('hordo_fedel', { pos: [pos.x, pos.y, pos.z], vol: 0.9, rate: 0.45 });
    J.razas?.(0.1);
    // szilánkok / lécek szétrepülnek
    const m = id === 'uveg' ? belso(new THREE.MeshStandardMaterial({ color: 0x3a6a32, roughness: 0.1, transparent: true, opacity: 0.8 })) : belso(new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.8 }));
    for (let i = 0; i < (id === 'uveg' ? 9 : 6); i++) {
      const g = id === 'uveg' ? new THREE.TetrahedronGeometry(0.025 + Math.random() * 0.02) : new THREE.BoxGeometry(0.035, 0.035, 0.25 + Math.random() * 0.2);
      const o = new THREE.Mesh(g, m); o.position.copy(pos); o.castShadow = true; J.scene.add(o);
      const v = new THREE.Vector3(rnd(-2.5, 2.5), rnd(1, 3.2), rnd(-2.5, 2.5)), w = new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), y0 = this._talaj(pos.x, pos.z) + 0.02;
      const k = 'szilank' + (this._szi = (this._szi || 0) + 1); this.kellek[k] = o;
      this.anim.push({ t: 0, dur: 1.6, f: (u, dt) => { if (o.position.y > y0) { v.y -= 9.8 * dt; o.position.addScaledVector(v, dt); o.rotation.x += w.x * dt; o.rotation.y += w.y * dt; if (o.position.y < y0) { o.position.y = y0; v.set(0, 0, 0); w.set(0, 0, 0); } } } });
    }
    this._napl('torik:' + id, true);
  }
  _tanuKi() { const Er = this.J.eroszak; if (!Er || this._tanu0) return; this._tanu0 = Er._tanuk; Er._tanuk = () => 0; }
  _tanuVissza() {
    const Er = this.J.eroszak; if (Er && this._tanu0) { Er._tanuk = this._tanu0; this._tanu0 = null; }
    for (const id of ['geza', 'alvo']) if (this.fig[id]) this.fig[id].obj.userData.sebezhetetlen = false;
  }

  // ================================================================ szabad tárgyak (a csárda berendezése)
  _targyak() {
    const N = this.N; if (!N) return [];
    const E = N.eszkoz, L = [];
    for (const o of E.szekek) L.push({ o, id: 'szek' });
    for (const o of E.uvegek) L.push({ o, id: 'uveg' });
    for (const o of E.dakok) L.push({ o, id: 'dako' });
    return L;
  }
  _targyKozel() {
    const p = this.J.jatekosPoz(); let best = null, bd = H3.tav.targy;
    for (const t of this._targyak()) { if (!t.o.visible) continue; const d = tav(p, t.o.position.x, t.o.position.z); if (d < bd && Math.abs(t.o.position.y - p.y) < 1.6) { bd = d; best = t; } }
    return best;
  }
  _targyFel() {
    const H = this.H, J = this.J; if (!(this.L?.id === 'leszamolas' && H.fazis === 'harc') && !(this.L?.id === 'szef' && H.fazis === 'gezaHarc')) return false;
    if (J.kezek?.targyId && J.kezek.targyId !== 'uveg' && J.kezek.targyId !== 'szek' && J.kezek.targyId !== 'dako') return false;
    const t = this._targyKozel(); if (!t) return false;
    t.o.visible = false; J.kezek?.kezbe(t.id);
    J.hang?.play?.(t.id === 'uveg' ? 'uveg' : 'hordo_fedel', { vol: 0.4, rate: 1.3 });
    this._napl('targy:' + t.id, true);
    return true;
  }
  _targyVissza() { const N = this.N; if (!N) return; for (const t of this._targyak()) t.o.visible = true; if (N.eszkoz.feszvas) N.eszkoz.feszvas.visible = true; }

  // ================================================================ döntések
  _dontesMutat(D) {
    const J = this.J, H = this.H, el = q('.tt-valasz');
    H.fazis = H.fazis === 'kartya' ? 'kartya' : 'dontes'; this.dontesD = D; this.dontesNyitva = true;
    el.innerHTML = '';
    D.valaszok.forEach((o, i) => { const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<kbd>${i + 1}</kbd><span></span>`; b.querySelector('span').textContent = o.szoveg; el.appendChild(b); });
    const tipp = document.createElement('div'); tipp.className = 'tt-tipp'; tipp.textContent = D.valaszok.length === 3 ? '1–3' : '1–2'; el.appendChild(tipp);
    el.classList.add('be');
    sor(null, D.kerdes, D.id === 'kartya' ? 60 : null);
    J.zar(true);
    this._napl('dontes+');
  }
  valaszt(i) {
    const J = this.J, H = this.H; if (!this.dontesNyitva) return false;
    const D = this.dontesD, o = D?.valaszok[i]; if (!o) return false;
    this.dontesNyitva = false;
    q('.tt-valasz').classList.remove('be'); sorKi();
    J.hang?.play?.('ui_click', { pitch: 1.2, vol: 0.6 });
    J.zar(false);
    this._napl('valasz:' + D.id + ':' + o.id, true);
    if (D.id === 'kartya') { this._kartyaValaszt(o); return true; }
    if (H.fazis === 'dontes') H.fazis = null;
    if (D.id === 'geza') return this._gezaValaszt(o), true;
    if (D.id === 'laci') return this._laciValaszt(o), true;
    if (D.id === 'kukorica') return this._kukValaszt(o), true;
    return true;
  }

  // ================================================================ kudarc, újra
  _kudarc(ok, alatta) {
    const H = this.H; if (H.kudarc) return;
    H.kudarc = ok; H.kudarcDb = (H.kudarcDb || 0) + 1;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
    this.dontesNyitva = false; q('.tt-valasz').classList.remove('be'); this.J.zar(false);
    this._kartya('Elbukott', ok, alatta, 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    this._napl('kudarc', true);
  }
  ujra() {
    const H = this.H; if (!H?.kudarc) return false;
    const vissza = () => {
      H.ujra = (H.ujra || 0) + 1; H.kudarc = null; this._kartyaKi();
      const J = this.J, Er = J.eroszak;
      if (Er) { const P = Er.jatekosAll; P.hp = P.max; P.ko = false; Er.hud?.ko.classList.remove('be'); if (Er._zaroltuk) { J.zarolva = false; Er._zaroltuk = false; } }
      const L = this.L?.id;
      if (L === 'leszamolas' && H.laciValasz === 'kartya') { H.kartya = { jatekos: 0, laci: 0, kor: 0 }; H.fazis = 'kartya'; this.idoz = []; this._kartyaHely(); this._oszt(); }
      else if (L === 'leszamolas') { this._harcUjra(); }
      else if (L === 'uldozes') { this._uldozIndit(true); }
      else if (L === 'szef') { try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; this.harcos.clear(); const g = this.fig.geza; if (g && Er) Er.eleszt(g.obj); H.fazis = null; H.szef = null; this.N?.szefAjto?.userData.nyit(0); this._feszitve(); }
      this._napl('ujra', true);
    };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }
  /** R: a verekedés újra (mindenki talpon, ugyanott; a törött berendezés nem jön vissza). */
  _harcUjra() {
    const J = this.J, Er = J.eroszak;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; this.harcos.clear();
    for (const id of ['laci', 'sofor3', 'sofor4', 'sofor5']) { const f = this.fig[id]; if (f && Er && Er.hp(f.obj)?.ki !== 'halott') Er.eleszt(f.obj); }
    this.H.fazis = null; this._kartyaHely(); this._harcIndit();
  }

  // ================================================================ 8. haza, napzárás
  _este() {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    if (H.fazis === 'zaras') { if (q('.h1-zaras').classList.contains('be')) J.zarolva = true; return; }
    if (Object.keys(this.fig).length && tav(p, C.x, C.z) > 160) { for (const f of Object.values(this.fig)) f.torol(); this.fig = {}; this.harcos.clear(); }
    const [hx, hz] = H3.hely.haza;
    if (tav(p, hx, hz) < H3.tav.haza) this.zaras();
  }
  _cimke() {
    const H = this.H, Sz = this.J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
    const oles = Sz.ma.oles || 0, ko = Sz.ma.ko || 0;
    if (oles >= H3.veresHatar) return { c: 'veres', oles, ko };
    const bekes = H.gezaValasz !== 'pult' && H.laciValasz !== 'szek' && H.vegeValasz !== 'lecke' && H.szef !== 'feszit';
    return { c: bekes ? 'bekes' : 'vegyes', oles, ko };
  }
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras';
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H3.ido.este * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const { c, oles, ko } = this._cimke();
      H.cimke = c; H.szam = { oles, ko, penz: Math.round(J.E.core.money), kapott: H.kapott || 0 };
      J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      const el = q('.h1-zaras'), Z = ZARAS_SZERDA;
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = { bekes: 'Békés nap', vegyes: 'Vegyes nap', veres: 'Véres nap' }[c];
      el.querySelector('.sms').innerHTML = '';
      el.querySelector('.itelet').textContent = Z.falu[c];
      const laci = { pakt: 'Laci a sofőröd egy évig', elenged: 'Laci kifizetve, elsántikált', ko: 'Laci a kukoricában horkol', halott: 'Laci a kukoricában marad' }[H.laciSors] || null;
      const reszek = [`kiütve ${ko}`, `halott ${oles}`, `bevétel ${FT(H.kapott || 0)} Ft`, laci, H.nyom ? 'nagyapa pecsétje nálad' : null];
      el.querySelector('.szam').textContent = reszek.filter(Boolean).join(' · ').replace(/^./, ch => ch.toUpperCase());
      el.querySelector('.kov').textContent = Z.kovetkezo;
      el.dataset.cimke = c;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      const sl = Z.smsLaci[H.laciSors === 'halott' ? 'x' : H.laciSors || 'nincs'];
      const sms = [...(sl ? [sl] : []), ...Z.sms];
      sms.forEach((m, i) => setTimeout(() => {
        try { E._sms(m.ki === 'Halmi Ernő' ? 'erno' : m.ki.startsWith('Bokor') ? 'lajos' : 'laci', m.ki, m.szoveg); } catch (x) { /* */ }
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
    H.kesz = true; H.lepes = K_SZERDA.lepesek.length; this.E.s.idoSzorzo = 1;
    this._torolMind(); this._hudKi(); q('.h1-cetli').classList.remove('be');
    const L = this.J.belter?.fenyek; if (L && this._fenyBe) { for (const l of L) { l.intensity = 0; l.position.y = -200; } this._fenyBe = false; }
    return true;
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    const H = this.H, J = this.J; if (!H || H.kesz || J.mod !== 'jatek') return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (H.fazis === 'zaras' && q('.h1-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'kod') { const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code); if (m) { elnyel(); this._kodBe(m[1]); } else if (e.code === 'Escape') { elnyel(); this._kodKi(); } return; }
    if (this.dontesNyitva) { const n = this.dontesD.valaszok.length, m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= n) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (this.atv.fut) return;
    if (e.code === 'KeyR' && H.kudarc) { elnyel(); this.ujra(); return; }
    if (e.code !== 'KeyE' || J.zarolva) return;
    if (e.repeat) { if (this._eTartas()) elnyel(); return; }
    if (this._csomagbol() || this._pultra() || this._targyFel() || this._zacskoFel() || this._feszvasFel() || this._kodIndit()) { elnyel(); return; }
    if (this._eTartas()) { elnyel(); J.bemenet?.keys?.add('KeyE'); }
  }
  _eTartas() {
    const H = this.H, p = this.J.jatekosPoz();
    if (this.L?.id === 'reggel' && !H.demi) { const [x, z] = H3.hely.demi; return tav(p, x, z) < H3.tav.demi; }
    if (this.L?.id === 'szef' && !H.fazis && this.J.kezek?.targyId === 'feszvas') { const [x, z] = this._szefHely(); return tav(p, x, z) < H3.tav.szef + 0.3; }
    return false;
  }

  // ================================================================ gyerekek a csárdánál és az üldözés környékén: rejtve
  _kozep() {
    const L = this.L; if (!L) return null;
    if (['ut', 'szallit', 'laci', 'leszamolas', 'szef'].includes(L.id)) return [C.x, C.z + 6];
    if (L.id === 'uldozes') { const h = this.jarmu?.laci; return h ? [h.x, h.z] : null; }
    if (L.id === 'kukorica') { const P = this._kukHely(); return [P.x, P.z]; }
    return null;
  }
  _gyerekRejt(dt) {
    const K = this._kozep(); if (!K) { if (this.rejtett.length) this._gyerekVissza(); return; }
    this.gyT = (this.gyT || 0) - dt; if (this.gyT > 0) { for (const r of this.rejtett) if (r.o.visible) r.o.visible = false; return; }
    this.gyT = 0.5;
    const Er = this.J.eroszak; if (!Er) return;
    for (const F of Er.lakok?.lista || []) {
      if (!Er.gyerek(F)) continue;
      const w = F.obj.getWorldPosition(_v); if (Math.hypot(w.x - K[0], w.z - K[1]) > 90) continue;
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
  _cel() {
    const J = this.J, H = this.H, L = this.L; if (!L) return null;
    const p = J.jatekosPoz();
    switch (L.id) {
      case 'reggel': { const [x, z] = H3.hely.demi, d = tav(p, x, z); return [d < H3.tav.demi ? (this.tolt > 0.05 ? `Töltöd a demizsonokat… ${Math.round(Math.min(1, this.tolt / H3.demizson.tartMp) * 100)}%` : 'Tartsd nyomva az E-t: töltsd meg a két demizsont.') : L.cel, x, z]; }
      case 'ut': return [L.cel, ...W(0, 12)];
      case 'szallit': {
        if (H.demi === 'kocsi') { const [x, z] = this._csomagtarto(); return [tav(p, x, z) < H3.tav.csomagtarto ? (this._motoros() ? 'E: leszíjazod a demizsonokat a motorról.' : 'E: kiveszed a demizsonokat a csomagtartóból.') : `A demizsonok ${this._rakter()}.`, x, z]; }
        if (H.demi === 'kezben') { const [x, z] = this._pult(); return [tav(p, x, z) < H3.tav.pult ? 'E: a pultra velük.' : 'Vidd be a húsz litert a pultra.', x, z]; }
        if (H.fazis === 'akcio' && H.gezaValasz === 'pult') { const g = this.fig.geza; return g ? ['Bal klikk: Géza. A pultba vele.', g.obj.position.x, g.obj.position.z] : null; }
        return null;
      }
      case 'laci': { if (H.fazis) return null; const [x, z] = this._laciHely(); return [L.cel, x, z]; }
      case 'leszamolas':
        if (H.fazis === 'harc') { const t = this._targyKozel(); return [t ? `E: ${{ szek: 'a szék', uveg: 'az üveg', dako: 'a dákó' }[t.id]}.` : 'Laci és a sofőrök. A berendezés a tiéd.', null, null]; }
        return null;
      case 'uldozes': { if (H.fazis !== 'uldoz') return null; const h = this.jarmu?.laci; if (!h) return null; const k = this.kozelT > 0.05 ? ` A nyomában: ${String(kerek(Math.min(this.kozelT, H3.uldozes.utolerMp), 1)).replace('.', ',')}/${String(H3.uldozes.utolerMp).replace('.', ',')} mp` : ' Érd utol, vagy lökd le az útról!'; return ['Laci a platósával menekül.' + k, h.x, h.z]; }
      case 'kukorica': {
        if (H.fazis === 'lecke') { const f = this.fig.laci; return f ? [D_KUKORICA.valaszok[1].cel, f.obj.position.x, f.obj.position.z] : null; }
        if (H.fazis === 'zacsko') { const z = this.kellek.zacsko; return z ? [tav(p, z.position.x, z.position.z) < H3.tav.targy + 0.4 ? 'E: a zacskó.' : 'A zacskó a földön.', z.position.x, z.position.z] : null; }
        return null;
      }
      case 'szef': {
        if (H.fazis === 'gezaHarc') { const g = this.fig.geza; return g ? ['Géza. Üsd ki.', g.obj.position.x, g.obj.position.z] : null; }
        if (H.fazis) return null;
        const [x, z] = this._szefHely(), d = tav(p, x, z), fv = J.kezek?.targyId === 'feszvas';
        if (fv) return [d < H3.tav.szef + 0.3 ? (this.fesz > 0.05 ? `Feszíted… ${Math.round(Math.min(1, this.fesz / H3.szef.feszMp) * 100)}%` : 'Tartsd nyomva az E-t: feszítsd fel.') : 'A széf a sarokban.', x, z];
        const f = this.N?.eszkoz?.feszvas;
        if (d < H3.tav.szef) return ['E: a számzár. (Vagy a feszítővas a falon.)', x, z];
        if (f && f.visible && tav(p, f.position.x, f.position.z) < H3.tav.feszvas) return ['E: leakasztod a feszítővasat.', f.position.x, f.position.z];
        return [L.cel, x, z];
      }
      case 'este': return [L.cel, ...H3.hely.haza];
    }
    return null;
  }
  aktivCel() {
    const c = this._cel(); if (!c || this.atv.fut) return null;
    return { cim: 'Szerda · Csárda', szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: this.L?.id === 'uldozes', kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel');
    const c = this._cel();
    if (!c || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || H.kudarc || this.dontesNyitva || H.fazis === 'zaras' || H.fazis === 'kod') { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = 'Szerda · Csárda';
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', ['uldozes', 'leszamolas'].includes(this.L?.id));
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
    const Cc = CETLI_SZERDA, P = this.H?.pont || {};
    h.textContent = Cc.cim; ol.innerHTML = '';
    for (const p of Cc.pontok) {
      const li = document.createElement('li'), v = P[p.id];
      li.className = v === true ? 'jo' : v === false ? 'rossz' : '';
      const j = document.createElement('i'); j.textContent = v === true ? '✓' : v === false ? '✗' : ''; li.appendChild(j);
      const s = document.createElement('span'); s.textContent = p.szoveg; li.appendChild(s);
      if (p.utana) { const u = document.createElement('small'); u.textContent = p.utana; li.appendChild(u); }
      ol.appendChild(li);
    }
    al.textContent = Cc.alairas;
  }
  _cetliMutat(mp = 6) { this.cetliIg = performance.now() + mp * 1000; this.cetliKulcs = null; }
  _cetliHud() {
    const el = q('.h1-cetli'), H = this.H, J = this.J;
    const mutat = !!H && performance.now() < (this.cetliIg || 0) && !this.atv.fut && J.mod === 'jatek' && !J.ui?.isOpen?.() && H.fazis !== 'zaras' && !this.dontesNyitva;
    if (!mutat) { el.classList.remove('be'); return; }
    const k = JSON.stringify(H.pont); if (k !== this.cetliKulcs) { this.cetliKulcs = k; this._cetliRajz(el.querySelector('h4'), el.querySelector('ol'), el.querySelector(':scope > i')); }
    el.classList.add('be');
  }

  // ================================================================ próbakampók
  kampok() {
    const K = this, J = this.J;
    const elokeszit = id => {
      const H = K.H, i = LI(id);
      if (i > LI('reggel')) { H.demi ||= 'kocsi'; }
      if (i > LI('ut')) { H.ernoMent = true; K.TS.flag.erno_koksz = true; K._jatekosAutoParkol(); }
      if (i > LI('szallit')) { H.demi = 'pulton'; H.gezaValasz ||= 'kostol'; H.pont.szallit ??= true; }
      if (i > LI('leszamolas')) { H.laciValasz ||= 'szek'; }
      if (i > LI('kukorica')) { H.vegeValasz ||= H.laciSors === 'pakt' ? null : 'elenged'; H.laciSors ||= 'elenged'; if (H.pont.sofor == null) { H.pont.sofor = true; } }
      if (i > LI('szef')) { H.szef = 'nyitva'; H.pont.szef = true; H.nyom = 'hamis_szamlak'; K.TS.flag.bokor_mos = true; }
    };
    const atvLe = () => { if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); } };
    return {
      szerdaIndit() { if (K.T.E !== J.E) K.T._kot(J.E); const HH = K.T.hetfo, KK = K.T.kedd; for (const D of [HH, KK]) if (D?.H && !D.H.kesz) { D._torolMind?.(); D.H.kesz = true; D.H.lepes = 99; } K.indit(); return true; },
      /** Ugrás egy lépésre; a korábbi lépések eredménye kész (o.laciValasz, o.gezaValasz, o.fazis). */
      szerdaLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        atvLe();
        for (const k of ['laciValasz', 'gezaValasz', 'vegeValasz', 'laciSors']) if (o[k] !== undefined) H[k] = o[k];
        elokeszit(id);
        if (id === 'szef') { H.szef = null; H.szefMod = null; }
        K._torolMind();
        H.lepes = LI(id); H.fazis = o.fazis ?? null; H.kudarc = null; K.belepve = -1; K.dontesNyitva = false;
        return true;
      },
      szerdaAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      szerdaUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      szerdaValaszt: i => K.valaszt(i),
      /** A következő leosztás lapjai (a próbának): [[név, szín], …] a pakli végéről húzva (pop): j1, j2, l1, l2, majd a húzások. */
      szerdaPakli(lapok) { K.pakliKov = [...lapok].reverse(); return true; },
      /** Ág-próba: vissza a D_LACI döntés elé (a kártyaasztalnál, mindenki a helyén). */
      szerdaLaciUjra() {
        const H = K.H; if (!H) return false;
        atvLe(); K._torolMind();
        H.lepes = LI('laci'); H.fazis = 'atv'; H.laciValasz = null; H.kartya = null; H.kudarc = null; H.harc = null; H.laciSors = null; H.vegeValasz = null; K.belepve = H.lepes; K.dontesNyitva = false;
        K._csardaDiszlet(); K._belsoDiszlet(); K._kartyaHely(); K._dontesMutat({ ...D_LACI, id: 'laci' });
        return true;
      },
      /** A verekedés gyorsítása: a megadott résztvevőket a játékos ütéseként (ököllel) a földre küldi / Lacit a menekülési határig. */
      szerdaKiut(ids = ['sofor3', 'sofor4', 'sofor5']) {
        const Er = J.eroszak; let db = 0;
        const le = f => { const h = Er.hp(f.obj); return !f.obj.parent || h?.ki === 'ko' || h?.ki === 'halott'; };
        for (const id of ids) { const f = K.fig[id]; if (!f) continue; for (let k = 0; k < 14 && !le(f); k++) Er.serul(f.obj, { sebz: 40, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(1, 0.1, 0), zona: 'test', tamado: 'jatekos', loki: 0.4, stop: 0.01, ver: 0.2 }); db++; }
        return db;
      },
      /** Üldözés-próba: 'mogott' (Laci mögé, a sebességével), 'ramm' (12 m/s-mal belé), 'messze' (300 m-re), 'kep' (15 m-re mögé). */
      szerdaUldoz(mod) {
        const h = K.jarmu?.laci, v = J.jarmuvek?.vezet; if (!h) return null;
        const f = [Math.sin(h.yaw), Math.cos(h.yaw)];
        if (mod === 'messze') { J.jarmuvek.vezet && J.jarmuvek.kiszall(true); J.hely(h.x - f[0] * 300, h.z - f[1] * 300, 0, 0); return true; }
        if (!v) return null;
        const d = mod === 'ramm' ? 6.5 : mod === 'kep' ? 15 : 4.0;
        // az úton, Laci mögött (nem a mezőn át: úton kívüli jármű = bukott kapu)
        if (K.ut) { const s0 = Math.max(0, K.uS - d), [x, z] = K._utPont(K.ut, s0), [x2, z2] = K._utPont(K.ut, s0 + 3); v.x = x; v.z = z; v.yaw = Math.atan2(x2 - x, z2 - z); }
        else { v.x = h.x - f[0] * d; v.z = h.z - f[1] * d; v.yaw = h.yaw; }
        v.talajra(0);
        const s = mod === 'ramm' ? Math.max(0, h.seb) + 12 : Math.max(0, h.seb);
        v.vx = f[0] * s; v.vz = f[1] * s; v.seb = s; v.allit(0);
        return { d, s };
      },
      szerdaTargyak: () => K._targyak().map(t => ({ id: t.id, vis: t.o.visible, x: kerek(t.o.position.x, 2), z: kerek(t.o.position.z, 2) })),
      szerdaUjra: () => K.ujra(),
      szerdaZaras: () => K.zaras(),
      szerdaZarasCsuk: () => K.zarasCsuk(),
      szerdaTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(er:)/.test(x.mit)) };
      },
      szerdaAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak, kozep = K._kozep();
        let gyerek = 0; if (kozep) for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - kozep[0], w.z - kozep[1]) < 70) gyerek++; }
        const lenyeges = Object.fromEntries(['geza', 'erno', 'laci'].filter(id => K.fig[id]).map(id => [id, { lenyeges: !!K.fig[id].obj.userData.lenyeges, hp: Er?.hp(K.fig[id].obj) }]));
        const olheto = ['sofor3', 'sofor4', 'sofor5', 'laci'].filter(id => K.fig[id]).map(id => [id, !Er._lenyeges(Er._F(K.fig[id].obj))]);
        const h = K.jarmu?.laci;
        return { lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, gezaValasz: H.gezaValasz, laciValasz: H.laciValasz, vegeValasz: H.vegeValasz, laciSors: H.laciSors,
          demi: H.demi, szef: H.szef, nyom: H.nyom, kartya: H.kartya ? { ...H.kartya } : null, kez: K.kez ? { j: K._ossz(K.kez.j), l: K._ossz(K.kez.l), jl: K.kez.j.length } : null,
          kudarc: H.kudarc, ujra: H.ujra || 0, kesz: !!H.kesz, cimke: H.cimke, szam: H.szam || null, kapott: H.kapott || 0, elozo: H.elozo,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null,
          cetliLatszik: q('.h1-cetli').classList.contains('be'), dontesLatszik: q('.tt-valasz').classList.contains('be'), dontesGomb: q('.tt-valasz').querySelectorAll('button').length, dontesId: K.dontesNyitva ? K.dontesD?.id : null,
          sor: q('.tt-sor').classList.contains('be') ? q('.tt-sor').innerText : null,
          zarasLatszik: q('.h1-zaras').classList.contains('be'), zarasSzoveg: q('.h1-zaras').classList.contains('be') ? q('.h1-zaras').innerText : null, kartyaKep: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, celCim: q('.kd-cel').classList.contains('be') ? q('.kd-cel b').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          fig: Object.keys(K.fig), harcos: K.harcos.size, harc: H.fazis === 'harc' ? { t: kerek(K.harcT), aktiv: !!K.vk?.allapot?.().aktiv, bark: K.bark || 0 } : H.harc || null,
          kezben: J.kezek?.targyId || null, tolt: kerek(K.tolt || 0, 2), fesz: kerek(K.fesz || 0, 2), lenyeges, olheto, gyerekKozel: gyerek, jatekosHp: Er?.jatekosHp?.() || null,
          laciAuto: h ? { x: kerek(h.x), z: kerek(h.z), seb: kerek(h.seb), s: kerek(K.uS || 0), L: kerek(K.ut?.L || 0) } : null, lTav: kerek(K.lTav ?? -1), kozelT: kerek(K.kozelT || 0, 2), vezet: J.jarmuvek?.vezet?.id || null,
          feny: K._fenyBe ? J.belter?.fenyek?.map(l => kerek(l.intensity, 1)) : null, szefAjto: kerek(K.N?.szefAjto?.rotation.y ?? 0, 2), targyak: K._targyak().filter(t => !t.o.visible).length,
          penzKp: Math.round(J.E.core.money), ido: J.E.state.ido.szoveg, perc: J.E.now(), idoSzorzo: K.E.s.idoSzorzo, flag: { bokor_mos: !!K.TS.flag.bokor_mos, erno_koksz: !!K.TS.flag.erno_koksz } };
      },
    };
  }
}
