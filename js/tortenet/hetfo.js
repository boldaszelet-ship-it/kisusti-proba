// Kisüsti — v9 (TERV-v9 3. pont, D-topshelf-20261211-01..03): „Egy hét”, az első nap, a HÉTFŐ („A tor”). A forgatókönyv
// gépi formája a data/het.js (cetli, lépések, átvezetők, döntés, beszólások, napzárás, hangolás H1); ez a motorja.
//
// Folyam (K_HETFO): ébredés nagyapa konyhájában → a füzet (FUZET_ELSO + a hétfői cetli papíron, kézírással) → főzés a
// meglévő tutorial lépéseivel (t_pajta…t_uveg; a cetli első pontja kipipálódik) → a seprős dézsa: ATV_HORDO (letört köröm,
// töltényhüvely) → a demizson megtöltése, irány a temető (jelölő) → a sírnál ATV_TEMETES (gyászolók, pap, polgármester,
// Lacika a koporsón) → D_LACIKA döntés (3 ág, mind verekedés; a 'hagy' ágon Lacika belerúg a koporsóba, és Kovács bácsi üt
// elsőnek) → tömegverekedés (J.eroszak.verekedes: 5 Gyári munkás és Lacika a játékos és a gyászolók ellen; beszólás 4–7
// mp-enként; vége, ha 4 Gyári kiesett, vagy maxMp) → ATV_ELRABLAS (a koporsó a halottaskocsiba, a kocsi az útgráfon észak
// felé, a falutól el) → fordított üldözés (utolérés: utolerTav-on belül utolerMp-ig, vagy döngölés 8 m/s fölött; kudarc:
// elveszitTav-on túl → kártya, R: újra az üldözés elejéről) → ATV_AROK (árok, a koporsó kirepül, nagyapa a napraforgóban)
// → haza → ZARAS_HETFO napzáró kártya (a falu ítélete a J.emlekezet szerint, számok, a két SMS a telefonon, „KEDD”).
//
// Állapot: E.s.tortenet.hetfo (a mentéssel megy). A díszlet (figurák, kellékek, a halottaskocsi helye) nem mentett:
// betöltéskor a futó lépés elejére áll vissza (a verekedés újraindul a sírnál, az üldözés a kapuból).
// Kemény határok: gyerek a temetőben és a verekedésben nincs (a környékbeliek rejtve), a történeti szereplők (Lacika,
// Lajos, a pap, Kovács, Kovácsné, a kocsmáros) lenyeges: kiüthetők, nem ölhetők; szexuális tartalom nincs.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi, easeInOut, easeOut } from './kozos.js';
import { CETLI, FUZET_ELSO, SZEREPLOK as HSZ, H1, K_HETFO, ATV_HORDO, ATV_TEMETES, D_LACIKA, VEREKEDES_SOROK, ATV_ELRABLAS, ATV_AROK, ZARAS_HETFO, NAPOK } from '../../data/het.js';
import { KIOSZTAS } from '../szereplok/kiosztas.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { ut, eltol } from '../npc.js';
import { jarmuUtkozes } from '../jarmu.js';
import { Holttest } from '../eroszak/holttest.js';
import { ph } from '../vilag/polyhaven.js';
import { hazbol } from '../vilag/belter/regiszter.js';
import { regisztral } from '../kezek/targyak.js';
import { TUTORIAL } from '../../data/tortenet.js';
import { demizsonObj, demizsonKezben, sepro, napraforgoTabla, koszoru, NAGYAPA_SPEC } from './hetfoKellek.js';

const LI = id => K_HETFO.lepesek.findIndex(l => l.id === id);
/** A temetés kamerája (rel: 'sir'; a het.js időzítése, a helyek a díszlethez igazítva, képpel hangolva 2026-12-11): a kapu
 *  felőli totál, a pap a sír lábánál, a polgármester a sír hossztengelyéből, Lacika a koporsón, végül a játékos szeme. */
const TEMETES_KAMERA = [
  { t: 0, pos: [0, 3.2, 26], nez: [0, 1.0, 0], fov: 50 },
  { t: 7.9, pos: [0, 2.4, 16], nez: [0, 1.0, 0], fov: 44 },
  { t: 8, vagas: true, pos: [-0.3, 1.55, 1.35], nez: [2.0, 1.5, -0.55], fov: 36 },
  { t: 21.9, pos: [-0.15, 1.55, 1.15], nez: [2.0, 1.5, -0.55], fov: 31 },
  { t: 22, vagas: true, pos: [-0.8, 1.6, 0.8], nez: [2.05, 1.5, 0.95], fov: 36 },
  { t: 37.9, pos: [-0.6, 1.6, 0.78], nez: [2.05, 1.5, 0.95], fov: 31 },
  { t: 38, vagas: true, pos: [1.95, 1.35, 2.2], nez: [0.45, 1.15, 0.45], fov: 40 },
  { t: 55.9, pos: [1.75, 1.4, 1.95], nez: [0.5, 1.2, 0.5], fov: 33 },
  { t: 56, vagas: true, pos: [0.4, 1.65, 2.6], nez: [0.6, 1.55, 0.6], fov: 30 },
  { t: 74, pos: [0.3, 1.65, 2.4], nez: [0.6, 1.55, 0.6], fov: 28 },
];
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const rnd = (a, b) => a + Math.random() * (b - a);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3();
const HU = x => String(kerek(x, 1)).replace('.', ',');
/** A tutorial lépései, amelyek a Hétfő főzését viszik (a többi a hétfőn kimarad). */
const FOZES_LEPESEK = ['t_pajta', 't_ust', 't_ho', 't_vagas', 't_vege', 't_uveg'];
/** A beszélők megjelenítendő neve (a felirat; a 'cetli' és a belső hang névtelen). */
const NEV = { pap: HSZ.pap.nev, lajos: 'Bokor Lajos', lacika: HSZ.lacika.nev, kovacs: HSZ.kovacs.nev, kovacsne: HSZ.kovacsne.nev, kocsmaros: 'A kocsmáros',
  gyari: HSZ.gyari.nev, gyaszolo: 'Egy gyászoló', erno: HSZ.erno.nev, sofor: 'A Gyári sofőrje', cetli: null, jatekos_belso: null };
/** A gyászolók (sötét ruhában) és a Gyári emberei (egyforma sötétkék munkaruha, baseballsapka). */
const GYASZ_SZIN = [0x1c1c20, 0x26222a, 0x2a2a2e, 0x1e2228, 0x2c2622, 0x202428, 0x2a2026, 0x232323];
function figuraSpec(id, i = 0) {
  if (id === 'lacika') { const P = V5_TIPUS.polgarmester; return { ...P, seed: 161, szemuveg: true, bajusz: 'kefe', haj: 'oldalt', szinek: { ...P.szinek, haj: 0x231c18, felso: 0x3a2a24, also: 0x2a2220, nyakkendo: 0xc8a030, ing: 0x1c1c1c } }; }
  if (id === 'lajos') return KIOSZTAS.lajos;
  if (id === 'pap') return { nem: 'f', kor: 'kozep', alkat: 'atlag', ruha: 'oltony', haj: 'rovid', szemuveg: true, seed: 171, szinek: { haj: 0x4a3a2c, felso: 0x131315, also: 0x131315, ing: 0x131315, nyakkendo: 0x131315, cipo: 0x0e0e0e } };
  if (id === 'kovacs') return KIOSZTAS.kovacs;
  if (id === 'kovacsne') return KIOSZTAS.kovacsne;
  if (id === 'kocsmaros') return KIOSZTAS.kocsmaros;
  if (id === 'gyari' || id === 'sofor') { const M = V5_TIPUS.munkas; return { ...M, seed: 300 + i * 7, valtozo: false, bajusz: i % 2 ? 'kefe' : undefined, kalap: 'baseball', szinek: { ...M.szinek, felso: 0x2b3a55, also: 0x23262c, kalap: 0x2b3a55, kalap2: 0x1e2a40, haj: [0x231c18, 0x4a3222, 0x6a3f24, 0x8a8580, 0x231c18][i % 5] } }; }
  // gyászoló: a het.js típusai, sötét felsővel, saját változattal
  const T = HSZ.gyaszolo.tipus[i % HSZ.gyaszolo.tipus.length], B = V5_TIPUS[T];
  return { ...B, seed: 400 + i * 13, valtozo: true, szinek: { ...B.szinek, felso: GYASZ_SZIN[i % GYASZ_SZIN.length], ov: GYASZ_SZIN[i % GYASZ_SZIN.length], also: 0x202024 } };
}

export class Hetfo {
  constructor(J, T) {
    this.J = J; this.T = T;
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); return ind(d, o); }; }   // a nap-kártya ne lógjon bele
    this.fig = {};               // id → Figura (a temetés díszlete)
    this.harcos = new Set();     // a verekedés résztvevői (a mixerüket mi léptetjük, a helyüket az eroszak)
    this.kellek = {};            // név → Object3D (dézsa, demizson, napraforgó, nagyapa, sofőr…)
    this.anim = [];              // futó saját tweenek {t, dur, f, kesz}
    this.naplo = [];             // tempómérés: {t, mit, akcio}
    this.ora = 0;                // a Hétfő valós ideje (mp, csak játék módban)
    this.belepve = -1;           // melyik lépésbe léptünk be (a lépés elejének díszlete)
    this.rejtett = [];           // a temető környékén rejtett gyerek-figurák visszaállítója
    this.auto = !J.TEST || new URLSearchParams(location.search).has('hetfo');
    this._dom();
    this._eszkoz();
    // billentyűk: a füzet becsukása, a döntés (1–3), az újrapróba (R), a napzáró kártya
    addEventListener('keydown', e => this._billentyu(e), true);
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes') this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.hetfo || null; }
  get L() { const H = this.H; return H && !H.kesz ? K_HETFO.lepesek[H.lepes] || null : null; }
  /** Vezet-e most a Hétfő (a többi történeti réteg ilyenkor hallgat). */
  aktiv() { return !!this.H && !this.H.kesz; }

  // ================================================================ DOM
  _dom() {
    const R = q('.tt-cetli').parentElement;
    R.insertAdjacentHTML('beforeend', `
      <div class="h1-fuzet"><div class="lap bal"><p></p></div><div class="lap jobb"><h3></h3><ol></ol><i></i></div><small>E / Space: elteszed</small></div>
      <div class="h1-cetli"><h4></h4><ol></ol><i></i></div>
      <div class="h1-zaras"><small></small><b></b><p class="itelet"></p><p class="szam"></p><div class="sms"></div><p class="kov"></p><em>E / Space: tovább</em></div>`);
    if (!q('.kd-cel')) R.insertAdjacentHTML('beforeend', '<div class="kd-cel"><b></b><span></span></div><div class="kd-jel"><small></small></div><div class="kd-kartya"><small></small><b></b><span></span></div>');
  }
  /** A demizson a kezek tárgyai közt (a verekedésben lendítve üt) és a közelharc-eszközök közt. */
  _eszkoz() {
    regisztral('demizson', { nev: 'Demizson', poz: 'nyel', epit: demizsonKezben, kez: { poz: [0.27, -0.1, -0.46], rot: [0.12, 0.25, 0] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 0] }, hasznal: 'suhint' });
    this.J.eroszak?.kozelharcEszkoz('demizson', H1.demizsonUtes);
  }

  // ================================================================ indítás, betöltés
  /** Új játék (v9): a Hétfő az első lépésnél. */
  indit() {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    TS.hetfo = { v: 1, lepes: 0, fazis: null, pont: { fozes: null, demizson: null, lacika: null }, valasz: null, kudarc: null, liter: 0, frissIds: [], demiId: null,
      koJatekos: 0, lacikaUtve: false, nyom: false, cimke: null, kesz: false, ujra: 0, nap: E.day() };
    // a hétfőn senki nem ír, és senki nem jön a kapuhoz (mindenki a temetésen van): a vevők a keddtől
    let k = 0; for (const st of Object.values(E.s.vevok || {})) if (st.allapot === 'aktiv') st.kov = Math.max(st.kov, 1440 + 8 * 60 + (k++) * 70);
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this._napl('indul', true);
    this.T.jel.auto = false;
    return true;
  }
  /** Új vagy betöltött játék: a díszlet le, a futó lépés az elejére (a mentett állapotból). */
  ujraKot() {
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    const H = this.H; if (!H || H.kesz) { this._hudKi(); return; }
    this.T.jel.auto = false;
    if (LI('verekedes') === H.lepes) H.fazis = H.valasz ? 'ujra' : null;
    if (LI('verekedes') === H.lepes && !H.valasz) H.lepes = LI('temetes');
    if (LI('hullaskocsi') === H.lepes) { H.fazis = 'ujraUldoz'; H.kudarc = null; }
    if (LI('hordo') === H.lepes) H.fazis = null;
    this.fuzetNyitva = false; q('.h1-fuzet').classList.remove('be'); q('.h1-zaras').classList.remove('be');
  }
  /** Minden díszlet le (figurák, kellékek, a koporsó vissza a sírra, a halottaskocsi vissza a parkolóba). */
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    for (const f of Object.values(this.fig)) f.torol();
    this.fig = {}; this.harcos.clear();
    for (const [k, o] of Object.entries(this.kellek)) { if (o?.userData?.torol) o.userData.torol(); else if (o?.torol) o.torol(); else o?.removeFromParent?.(); delete this.kellek[k]; }
    this.anim = [];
    this._koporsoVissza();
    this._hkVissza();
    this._gyerekVissza();
    this.hkHang?.stop?.(0.3); this.hkHang = null;
    q('.tt-valasz').classList.remove('be'); sorKi();
    this._kartyaKi();
    if (J.kezek?.targyId === 'demizson' && !this.H) J.kezek.kezbe(null);
  }

  // ================================================================ léptetés
  step(dt) {
    const J = this.J, H = this.H;
    // a Hétfő alatt a v8 céljai (a hét célja, a küldetéslánc „Az első cefre 1/17”) nem látszanak a teendők közt
    const fut = !!H && !H.kesz;
    if (this._v8Rejt !== fut) { this._v8Rejt = fut; document.body.classList.toggle('v9-nap', fut); }
    if (!H || H.kesz) { this._hudKi(); this._cetliHud(); return; }
    if (J.mod !== 'jatek') return;
    this.ora += dt;
    // saját tweenek
    for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.f(u, dt); if (u >= 1) { this.anim.splice(i, 1); a.kesz?.(); } }
    // figurák: a verekedők mixere (a helyük az eroszaké), a többié a teljes Figura-léptetés (séta, fordulás)
    for (const f of Object.values(this.fig)) { if (this.harcos.has(f)) f.sz.update(dt); else f.update(dt); }
    this.kellek.nagyapa?.update?.(dt);
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    if (this.atv.fut) {
      this.atv.lep(dt);
      if (this.ut && this.hk?.ai && this.L?.id === 'verekedes') this._hkLep(dt);   // az elrablás végén a kocsi már az úton
      this._hudKi(); this._gyerekRejt(dt); return;
    }
    // a hétfő ideje (a főzés alatt a tutorial maga állítja ugyanerre)
    if (!this.TS.tut?.aktiv) this.E.s.idoSzorzo = H1.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    switch (L.id) {
      case 'ebredes': this._ebredes(dt); break;
      case 'fozes': this._fozes(dt); break;
      case 'hordo': this._hordo(dt); break;
      case 'demizson': this._demizsonLep(dt); break;
      case 'temetes': this._temetes(dt); break;
      case 'verekedes': this._verekedes(dt); break;
      case 'hullaskocsi': this._hullaskocsi(dt); break;
      case 'este': this._este(dt); break;
    }
    this._gyerekRejt(dt);
    this._hud();
    this._cetliHud();
  }
  _kov() {
    const H = this.H; H.lepes++; H.fazis = null; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
    this._napl('lepes:' + (K_HETFO.lepesek[H.lepes]?.id || 'vege'), true);
  }
  /** Tempómérés: akció (a játékos tette vagy egy látható következmény) vagy passzív szakasz kezdete/vége. */
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    const J = this.J, H = this.H;
    if (id === 'ebredes') this._ebredesBe();
    else if (id === 'fozes') this._fozesBe();
    else if (id === 'hordo') this._dezsaBe();
    else if (id === 'demizson') this._demizsonBe();
    else if (id === 'temetes') { this._tomeg(); }
    else if (id === 'verekedes') { this._tomeg(); if (H.fazis === 'ujra') this._ujraHarc(); }
    else if (id === 'hullaskocsi') { if (H.fazis === 'ujraUldoz') this._uldozIndit(true); }
    else if (id === 'este') this._cetliMutat(7);
  }

  // ================================================================ 1. ébredés és a füzet
  /** Nagyapa konyhája (a belső tér): az asztal, rajta a füzet; az ágy. Világkoordinátában. */
  _konyha() {
    const T = this.J.belter?.terek?.find(t => t.id === 'konyha');
    if (!T) return { fuzet: [-7.2, -2.6, 1.0], fy: 0.85, ebred: [-6, -1.5] };
    const h = T.h, f = T.K.fuzet, [fx, fz] = hazbol(h, f.x, f.z);
    const ax = h.W / 2 - h.t - 1.0, az = h.D / 2 - h.t - 0.55, [ex, ez] = hazbol(h, ax - 0.35, az - 1.25);
    return { fuzet: [fx, fz, h.Y + f.y], fy: f.y, ebred: [ex, ez] };
  }
  _ebredesBe() {
    const J = this.J, K = this._konyha();
    this._nez(K.ebred[0], K.ebred[1], K.fuzet[0], K.fuzet[1], K.fy);
    this._kartya(NAPOK[0].nev.toUpperCase(), NAPOK[0].cim, 'Egy hét · első nap', 4.5);
    J.hang?.play?.('kakas', { vol: 0.5 });
    window.__menuzene?.reggel?.();   // a reggeli nyitány-zene egyszer végigszól (js/menuzene.js)
  }
  _ebredes() {
    if (this.fuzetNyitva) return;
    if (this.fuzetOlvasva) { this.fuzetOlvasva = false; this._kov(); return; }
  }
  /** A füzet kinyitása (E a füzet mellett, vagy a próba). */
  fuzetNyit() {
    const H = this.H; if (!H || this.L?.id !== 'ebredes' && !this.fuzetUjra) return false;
    const el = q('.h1-fuzet');
    el.querySelector('.bal p').textContent = FUZET_ELSO;
    this._cetliRajz(el.querySelector('.jobb h3'), el.querySelector('.jobb ol'), el.querySelector('.jobb > i'));
    el.classList.add('be'); this.fuzetNyitva = true; this.fuzetNyitT = performance.now();
    this.J.zar(true); this.J.hang?.play?.('hordo_fedel', { vol: 0.25, rate: 2.2 });
    this._napl('fuzet+', true);
    return true;
  }
  fuzetCsuk() {
    if (!this.fuzetNyitva) return false;
    q('.h1-fuzet').classList.remove('be'); this.fuzetNyitva = false; this.J.zar(false);
    this._napl('fuzet-', true);
    if (this.L?.id === 'ebredes') this.fuzetOlvasva = true;
    this._cetliMutat(8);
    return true;
  }

  // ================================================================ 2. főzés (a meglévő tutorial lépései)
  _fozesBe() {
    const H = this.H, E = this.E, tut = this.T.tut;
    H.fozes0 = E.s.stat?.fozes ?? 0; H.ids0 = Object.keys(E.s.tetelek || {});
    tut.indit();
    const t = this.TS.tut;
    // csak a főzés lépései: a többi lépés (vevő, telefon, szedés, pince, alvás, a második napi tippek) a hétfőn kimarad,
    // horog nélkül — így a főzés végén a tutorial magától elhallgat (nincs „második nap” tipp a temetésen)
    t.horog = { elsoVevo: true, elsoSms: true, elsoSmsKesz: true, elhajtas: true, marikaMeze: true, delutan: true };
    for (const id of this._tutNemFozes()) t.kihagyva[id] = true;
    tut.indulT = 0.4;
  }
  _tutNemFozes() { return TUTORIAL.lepesek.filter(l => !FOZES_LEPESEK.includes(l.id)).map(l => l.id); }
  _fozes() {
    const H = this.H, E = this.E, S = this.J.S;
    // tempó: a tüzelés és a vágás a játékos tette
    const U = S.keziUst;
    if (U?.futo) { const k = `${Math.round(U.homerseklet / 3)}|${U.edeny}`; if (k !== this._ustK) { this._ustK = k; this._napl('ust', true); } }
    if ((S.stat?.fozes ?? 0) <= H.fozes0) return;
    const uj = Object.values(E.s.tetelek).filter(t => !H.ids0.includes(t.id) && t.l > 0.01);
    if (!uj.length) { this.J.felirat('NAGYAPA FÜZETE', 'A palackba nem csöpögött semmi. Főzz újra.', 3.5); H.fozes0 = S.stat.fozes; return; }
    H.frissIds = uj.map(t => t.id); H.liter = kerek(uj.reduce((a, t) => a + t.l, 0), 2);
    H.pont.fozes = true;
    const t = this.TS.tut; if (t) { t.aktiv = false; this.T.tut._rejt(); this.T.tut.akt = null; }   // a teendőlista se mutassa tovább a vágás-tippet
    this.E.s.idoSzorzo = H1.ido.szorzo;
    this.J.felirat('LEFŐZVE', `${HU(H.liter)} liter friss szilva. Nagyapa utolsó cefréje.`, 3.5);
    this._cetliMutat(6);
    this._kov();
  }

  // ================================================================ 3. a hordó alja: a seprős dézsa
  _dezsaHely() { return [10.55, -8.85]; }
  _dezsaBe() {
    const J = this.J, [x, z] = this._dezsaHely(), y = J.V.talaj(x, z);
    const g = new THREE.Group(); g.name = 'hetfo:dezsa'; g.position.set(x, y, z);
    const v = ph('wooden_bucket_01', 0, 0, 0, 0.4, g, 1.55);
    // a vödör belső szintje (a modell befoglaló dobozából): a seprő a perem alatt
    // (a fül nélkül: a háló a teste; a fül drótja a befoglaló dobozt kitágítja)
    g.updateMatrixWorld(true);
    let bb = null; v.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); const sz = b.getSize(new THREE.Vector3()); if (!bb || sz.x * sz.z > bb.getSize(new THREE.Vector3()).x * bb.getSize(new THREE.Vector3()).z) bb = b; } });
    bb ||= new THREE.Box3().setFromObject(v);
    const mag = Math.max(0.2, bb.max.y - bb.min.y), r = Math.max(0.08, Math.min(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 * 0.8);
    const s = sepro(r * 0.92); s.position.y = mag * 0.7; s.rotation.y = 0.6; g.add(s);
    J.scene.add(g);
    this.kellek.dezsa = g; this.dezsaFel = { y: y + mag * 0.7, s };
    // a kifordított seprő nyoma a padlón (sötét folt a dézsa mellett)
    J.hang?.play?.('hordo', { pos: [x, 0.4, z], vol: 0.6 });
  }
  _hordo() {
    const J = this.J, p = J.jatekosPoz(), [x, z] = this._dezsaHely();
    if (J.jarmuvek?.vezet || J.ust?.()) return;
    if (tav(p, x, z) < H1.tav.dezsa) this._hordoAtv();
  }
  _hordoAtv() {
    const J = this.J, [x, z] = this._dezsaHely(), y = this.dezsaFel?.y ?? J.V.talaj(x, z) + 0.3, yt = J.V.talaj(x, z), dy = y - yt;
    const s = this.dezsaFel?.s;
    // a köröm és a hüvely világhelye (a közeli kép ide néz)
    const kp = s ? s.userData.korom.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(x, y, z);
    const hp = s ? s.userData.huvely.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(x, y, z);
    const m = kp.clone().lerp(hp, 0.5), my = m.y - yt;
    const def = { ...ATV_HORDO, takar: { pos: [x, z], r: 6 },
      kamera: [
        { t: 0, pos: [x - 1.1, 1.75, z + 0.9], nez: [x, dy, z], fov: 42 },
        { t: 4.1, pos: [x - 0.7, 1.35, z + 0.55], nez: [x, dy, z], fov: 36 },
        { t: 4.2, vagas: true, pos: [m.x + 0.26, my + 0.44, m.z - 0.3], nez: [m.x, my, m.z], fov: 24 },
        { t: 8.5, pos: [m.x + 0.22, my + 0.38, m.z - 0.25], nez: [m.x, my, m.z], fov: 20 },
        { t: 8.6, vagas: true, pos: [x - 2.4, 1.55, z + 1.9], nez: [9.4, 0.8, -7.9], fov: 44 },
        { t: 14, pos: [x - 2.6, 1.6, z + 2.2], nez: [9.4, 0.9, -7.9], fov: 42 },
      ],
      sorok: ATV_HORDO.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._napl('atv+hordo');
    this.atv.indit(def, {
      sajat: [this.kellek.dezsa],
      esemeny: e => { if (e.mit === 'koromKozeli') this.J.hang?.play?.('uveg', { pos: [x, y, z], vol: 0.25, rate: 1.8 }); if (e.mit === 'nyom') { this.H.nyom = true; this.TS.flag.nyom_korom_huvely = true; } },
      vege: () => {
        this._napl('atv-hordo');
        if (s) { s.userData.korom.visible = false; s.userData.huvely.visible = false; }   // elteszed
        this.J.felirat('NYOM', 'Letört köröm, töltényhüvely. Nagyapa nem csúszott meg.', 4);
        this._kov();
      },
    });
  }

  // ================================================================ 4. a demizson és az út a temetőbe
  _demiHely() { return [10.6, -6.3]; }
  _demizsonBe() {
    const J = this.J, [x, z] = this._demiHely();
    if (this.H.demiId) return;
    const d = demizsonObj(1.25); d.position.set(x, J.V.talaj(x, z), z); d.rotation.y = 0.8; d.userData.ital.scale.y = H1.hordoSzin;
    d.name = 'hetfo:demizson'; J.scene.add(d); this.kellek.demi = d;
  }
  _frissek() { const E = this.E; return (this.H.frissIds || []).map(id => E.s.tetelek[id]).filter(t => t && t.l > 0.01); }
  _demizsonNalad() { const t = this.H.demiId && this.E.s.tetelek[this.H.demiId]; return !!t && t.l > 0.2 && (t.hely === 'nalad' || t.hely === 'jarmu'); }
  _demizsonLep(dt) {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    if (!H.demiId) {
      const [x, z] = this._demiHely();
      if (!this.toltes && tav(p, x, z) < H1.tav.demizson && !J.jarmuvek?.vezet && !J.ust?.()) this._tolt();
      return;
    }
    const k = J.V.anchors['temeto:kapu'].position;
    if (!this.fig.lacika && tav(p, k.x, k.z) < H1.tav.tomeg) this._tomeg();
    if (tav(p, k.x, k.z) < H1.temetoErkezes) {
      H.pont.demizson = this._demizsonNalad();
      H.jarmu = J.jarmuvek?.vezet?.id || this.utolsoJarmu || null;
      if (J.jarmuvek?.vezet && Math.abs(J.jarmuvek.vezet.seb) < 30) { /* a járműből a sírhoz gyalog megy */ }
      // a temetés kilenckor kezdődik: ha korán érsz oda, az idő odaugrik
      const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H1.ido.temetesOra * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      J.hang?.play?.('harang', { vol: 0.7 });
      J.felirat('TEMETŐ', H.pont.demizson ? 'Kilenc óra. A demizson nálad. A pap már remeg.' : 'Kilenc óra. A demizsont valahol elhagytad.', 3.5);
      this._cetliMutat(6);
      this._kov();
    }
    if (J.jarmuvek?.vezet) this.utolsoJarmu = J.jarmuvek.vezet.id;
  }
  /** A friss pálinka a demizsonba (bárhol van a tanyán): a szint 2,6 mp alatt emelkedik, aztán a kezedbe veszed. */
  _tolt() {
    const J = this.J, E = this.E, H = this.H, d = this.kellek.demi; if (!d) return;
    const fr = this._frissek(), alap = H1.demizsonL * H1.hordoSzin, kell = H1.demizsonL - alap;
    let bele = 0, qs = 0, fs = 0;
    for (const t of fr) { const x = Math.min(t.l, kell - bele); if (x <= 0) break; bele += x; qs += t.q * x; fs += (t.fok || 50) * x; t.l -= x; if (t.l < 0.01) delete E.s.tetelek[t.id]; }
    const l = alap + bele, q = Math.round((70 * alap + qs) / l), fok = (48 * alap + fs) / l;
    this.toltes = { t: 0, l0: H1.hordoSzin, l1: l / H1.demizsonL };
    J.hang?.play?.('toltes', { pos: [d.position.x, 0.5, d.position.z], vol: 0.8 });
    this._napl('tolt', true);
    this.anim.push({ t: 0, dur: 2.6, f: u => { d.userData.ital.scale.y = this.toltes.l0 + (this.toltes.l1 - this.toltes.l0) * easeOut(u); }, kesz: () => {
      const t = E._ujTetel({ gyumolcs: 'szilva', l: kerek(l, 2), q, fok, hely: 'nalad' }); t.nev = 'Demizson a torra';
      H.demiId = t.id; this.toltes = null;
      d.removeFromParent(); delete this.kellek.demi;
      J.kezek?.kezbe('demizson');
      J.hang?.play?.('uveg', { vol: 0.6 });
      J.felirat('DEMIZSON', `${HU(l)} liter, ${Math.round(fok)} fok. Józanul nem bírják végig.`, 3.5);
      this._napl('demizsonKezben', true);
    } });
  }

  // ================================================================ 5. a temetés
  /** A sír helyi kerete (rel: 'sir'): x jobbra (a kapu felől nézve), z a sírtól a kapu felé. */
  _K() {
    if (this._k) return this._k;
    const A = this.J.V.anchors, s = A['temeto:sir'].position, k = A['temeto:kapu'].position;
    let zx = k.x - s.x, zz = k.z - s.z; const l = Math.hypot(zx, zz); zx /= l; zz /= l;
    return (this._k = { sx: s.x, sz: s.z, zx, zz, w: (x, z) => [s.x + x * zz + z * zx, s.z - x * zx + z * zz], ry: (fx, fz, tx, tz) => Math.atan2(tx - fx, tz - fz) });
  }
  /** A temetés helyei (rel). */
  _helyek() {
    return { lacika0: [0.3, 5.6], lacika: [0.62, 0.72], jatekos: [0.35, 2.45], pap: [2.0, -0.55], lajos: [2.05, 0.95], kovacs: [-0.75, 2.35], kovacsne: [-1.5, 2.95], kocsmaros: [1.5, 3.5],
      gyari: [[-1.8, 6.4], [-0.9, 6.9], [0.9, 6.7], [1.8, 6.2], [0.0, 7.6]] };
  }
  /** Szabad hely a pont közelében (ne álljon senki sírkőben, sövényben). */
  _szabad(x, z) {
    const U = this.J.V.utk;
    if (!U.inside(x, z, 0.28)) return [x, z];
    for (let r = 0.3; r < 2.6; r += 0.3) for (let a = 0; a < 6.28; a += 0.7) { const nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r; if (!U.inside(nx, nz, 0.28)) return [nx, nz]; }
    return [x, z];
  }
  _uj(id, spec, x, z, ry, cim) {
    this.fig[id]?.torol();
    [x, z] = this._szabad(x, z);
    const f = new Figura(this.J, spec, x, z, ry);
    f.obj.name = 'hetfo:' + id; f.obj.userData.cim = cim; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    this.fig[id] = f; this.atv.sajat(f.obj);
    const N = ['lacika', 'lajos', 'pap', 'kovacs', 'kovacsne', 'kocsmaros'];
    if (N.includes(id)) this.J.eroszak?.lenyeges(f.obj, true);
    return f;
  }
  /** A gyászolók, a pap, a polgármester, Lacika és a Gyári emberei a sír körül (egyszer). */
  _tomeg() {
    if (this.fig.lacika) return;
    const J = this.J, K = this._K(), P = this._helyek(), A = J.V.anchors;
    const fel = (rx, rz) => K.w(rx, rz), sirfele = (x, z) => Math.atan2(K.sx - x, K.sz - z);
    for (let i = 0; i < HSZ.gyaszolo.db; i++) {
      const a = A['temeto:gyaszolo' + (i + 1)]?.position; if (!a) continue;
      this._uj('gyaszolo' + i, figuraSpec('gyaszolo', i), a.x, a.z, sirfele(a.x, a.z), NEV.gyaszolo);
    }
    for (const id of ['pap', 'lajos', 'kovacs', 'kovacsne', 'kocsmaros']) { const [x, z] = fel(...P[id]); this._uj(id, figuraSpec(id), x, z, sirfele(x, z), NEV[id]); }
    P.gyari.forEach(([rx, rz], i) => { const [x, z] = fel(rx, rz); this._uj('gyari' + i, figuraSpec('gyari', i), x, z, sirfele(x, z), NEV.gyari); });
    { const [x, z] = fel(...P.lacika0); this._uj('lacika', figuraSpec('lacika'), x, z, sirfele(x, z), NEV.lacika); }
    // a pap és a polgármester a gyászolók felé néz (beszédet mond)
    for (const id of ['pap', 'lajos']) { const f = this.fig[id], [jx, jz] = fel(...P.jatekos); f.ry = Math.atan2(jx - f.obj.position.x, jz - f.obj.position.z); f.obj.rotation.y = f.ry; }
    for (const f of Object.values(this.fig)) f.sz.mixer.update(Math.random() * 2);
    J.csiny?.lakok?.frissit?.();
    this._eletero();
  }
  /** A verekedők életereje (H1.verekedes): a Gyári 60, a gyászoló 45, Lacika 120. A díszlet születésekor, hogy a
   *  döntés utáni első ütés (a 'behúz' ág) már ebből vonjon le. */
  _eletero() {
    const Er = this.J.eroszak, V = H1.verekedes; if (!Er) return;
    const hp = (f, n) => { const F = f && Er._F(f.obj); if (!F) return; const S = Er._A(F); S.hp = S.max = n; S.ki = null; };
    for (const f of this._gyari()) hp(f, V.gyariHp);
    for (const [k, f] of Object.entries(this.fig)) if (/^gyaszolo\d$/.test(k)) hp(f, V.gyaszoloHp);
    hp(this.fig.lacika, V.lacikaHp);
  }
  _temetes() {
    const J = this.J, K = this._K(), p = J.jatekosPoz();
    if (J.jarmuvek?.vezet) return;
    if (Math.hypot(p.x - K.sx, p.z - K.sz) < H1.tav.sir) this._temetesAtv();
  }
  _relDef(def) {
    const K = this._K();
    return { ...def, kamera: def.kamera?.map(k => { const [px, pz] = K.w(k.pos[0], k.pos[2]), [nx, nz] = K.w(k.nez[0], k.nez[2]); return { ...k, pos: [px, k.pos[1], pz], nez: [nx, k.nez[1], nz] }; }),
      sorok: (def.sorok || []).map(s => ({ ...s, ki: NEV[s.ki] ?? null, id: s.ki })), takar: { pos: [K.sx, K.sz], r: 40 } };
  }
  _beszelo(nev) {
    const id = Object.keys(NEV).find(k => NEV[k] === nev); if (!id) return null;
    if (this.fig[id]) return this.fig[id];
    const pre = id === 'gyari' ? 'gyari' : id === 'gyaszolo' ? 'gyaszolo' : null; if (!pre) return null;
    return Object.entries(this.fig).filter(([k]) => k.startsWith(pre) && /\d$/.test(k)).map(([, f]) => f).find(f => this._all(f)) || null;
  }
  _beszel(nev, anim, be) { const f = this._beszelo(nev); if (!f || !f.obj.parent) return; if (be) f.nez(this.J.camera); else f.nez(null); f.beszel(be, anim); }
  _temetesAtv() {
    const J = this.J, K = this._K(), P = this._helyek();
    this._tomeg();
    const [jx, jz] = K.w(...P.jatekos), [lx, lz] = K.w(...P.lacika);
    this._nez(jx, jz, K.sx, K.sz, 1.0);
    const def = this._relDef({ ...ATV_TEMETES, kamera: TEMETES_KAMERA });
    def.esemeny = [...ATV_TEMETES.esemeny, { t: 30.5, mit: 'lacikaIndul' }].sort((a, b) => a.t - b.t);
    this._napl('atv+temetes');
    J.hang?.play?.('harang', { vol: 0.45 });
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), this._koporso()].filter(Boolean),
      esemeny: e => this._temetesEsemeny(e, lx, lz, jx, jz),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-temetes'); const f = this.fig.lacika; this._temetesEsemeny({ mit: 'lacikaKoporson', atugorva: true }, lx, lz, jx, jz); this._kov(); this._dontesMutat(); },
    });
  }
  _temetesEsemeny(e, lx, lz, jx, jz) {
    const f = this.fig.lacika; if (!f) return;
    const ry = Math.atan2(jx - lx, jz - lz);
    if (e.mit === 'lacikaIndul' && !e.atugorva) f.setal(lx, lz, ry, () => { f.ry = ry; }, 1.25);
    if (e.mit === 'lacikaKoporson') { if (f.seta || e.atugorva || tav(f.obj.position, lx, lz) > 0.3) { f.seta = null; f.obj.position.set(lx, this.J.V.talaj(lx, lz), lz); f.sz.anim('all'); } f.ry = ry; f.obj.rotation.y = ry; }
  }

  // ================================================================ 6. döntés és verekedés
  _dontesMutat() {
    const J = this.J, H = this.H, el = q('.tt-valasz'), K = this._K(), P = this._helyek();
    H.fazis = 'dontes';
    const [jx, jz] = K.w(...P.jatekos), [lx, lz] = K.w(...P.lacika);
    this._nez(jx, jz, lx, lz, 1.5);
    el.innerHTML = '';
    D_LACIKA.valaszok.forEach((o, i) => { const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<kbd>${i + 1}</kbd><span></span>`; b.querySelector('span').textContent = o.szoveg; el.appendChild(b); });
    const tipp = document.createElement('div'); tipp.className = 'tt-tipp'; tipp.textContent = '1–3'; el.appendChild(tipp);
    el.classList.add('be');
    sor(null, D_LACIKA.kerdes);
    J.zar(true);
    this.dontesT = performance.now();
    this._napl('dontes+');
  }
  /** A döntés (0-tól): a reakció, aztán a verekedés. */
  valaszt(i) {
    const J = this.J, H = this.H; if (H?.fazis !== 'dontes') return false;
    const o = D_LACIKA.valaszok[i]; if (!o) return false;
    q('.tt-valasz').classList.remove('be');
    J.hang?.play?.('ui_click', { pitch: 1.2, vol: 0.6 });
    H.valasz = o.id; H.fazis = 'reakcio'; this.reakT = 0; this.reakLep = 0;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'lacika');
    J.zar(false);
    sor(NEV[o.sor.ki], o.sor.szoveg, 3.6); this._beszel(NEV[o.sor.ki], 'interact-right', true); setTimeout(() => this._beszel(NEV[o.sor.ki], null, false), 3000);
    this._napl('valasz:' + o.id, true);
    const L = this.fig.lacika;
    if (o.id === 'behuz') {
      // elé lépsz, és a valódi ütés-lánc üt (becsapódás 0,1 mp, hit-stop, rázás)
      const lp = L.obj.position, [jx, jz] = [lp.x + Math.sin(L.obj.rotation.y) * 1.1, lp.z + Math.cos(L.obj.rotation.y) * 1.1];
      this._nez(jx, jz, lp.x, lp.z, 1.62);
      J.kezek?.kezbe(null);
      this._harcIndit();
      J.eroszak?._utesIndit('okol');
    } else if (o.id === 'kop') {
      const lp = L.obj.position, cam = J.camera.position, ir = new THREE.Vector3(lp.x - cam.x, 0, lp.z - cam.z).normalize();
      J.csiny?.hat?.froccs?.(new THREE.Vector3(cam.x + ir.x * 0.3, cam.y - 0.15, cam.z + ir.z * 0.3), 8, 0xdfe6e8, 3.2, { mp: 0.6, irany: ir, fel: 0.6, szoras: 0.3 });
    } else if (o.id === 'hagy') {
      const P = J.jatekos.pos, ir = new THREE.Vector3(P.x - L.obj.position.x, 0, P.z - L.obj.position.z).normalize(), x0 = P.x, z0 = P.z;
      this.anim.push({ t: 0, dur: 0.45, f: u => { const k = easeOut(u) * 0.9; J.jatekos.pos.x = x0 + ir.x * k; J.jatekos.pos.z = z0 + ir.z * k; } });
    }
    return true;
  }
  _verekedes(dt) {
    const J = this.J, H = this.H;
    if (H.fazis === 'dontes') return;
    if (H.fazis === 'reakcio') { this._reakcio(dt); return; }
    if (H.fazis === 'harc') { this._harcLep(dt); return; }
    if (H.fazis === 'vege') { this.vegeT -= dt; if (this.vegeT <= 0) this._elrablasAtv(); }
  }
  _reakcio(dt) {
    const H = this.H, J = this.J; this.reakT += dt;
    const indul = H.valasz === 'behuz' ? 0.3 : H.valasz === 'kop' ? H1.verekedesX.fuggeszt : 2.7;
    if (H.valasz === 'hagy') {
      const L = this.fig.lacika, Kv = this.fig.kovacs;
      if (this.reakLep === 0 && this.reakT > 1.3) {   // Lacika belerúg a koporsóba: a koporsó megbillen, puffan
        this.reakLep = 1; L.sz.anim('lendit', { sebesseg: 1.2, atmenet: 0.08 });
        const c = this._koporso(); if (c) { const y0 = c.rotation.y, x0 = c.position.x, z0 = c.position.z, ir = L.obj.rotation.y; this.anim.push({ t: 0, dur: 0.5, f: u => { const k = Math.sin(u * Math.PI) * (1 - u * 0.6); c.rotation.y = y0 + 0.13 * easeOut(u); c.rotation.z = 0.05 * k; c.position.x = x0 + Math.sin(ir) * 0.12 * easeOut(u); c.position.z = z0 + Math.cos(ir) * 0.12 * easeOut(u); } }); }
        setTimeout(() => { J.hang?.play?.('hordo', { pos: [L.obj.position.x, 0.6, L.obj.position.z], vol: 1, rate: 0.7 }); J.razas?.(0.12); }, 220);
        this._napl('koporsoRug', true);
      }
      if (this.reakLep === 1 && this.reakT > 2.25 && Kv) {   // Kovács bácsi üt elsőnek
        this.reakLep = 2; Kv.nez(null); Kv.ry = Math.atan2(L.obj.position.x - Kv.obj.position.x, L.obj.position.z - Kv.obj.position.z); Kv.obj.rotation.y = Kv.ry;
        Kv.sz.anim('ut_kereszt', { sebesseg: 1.25, atmenet: 0.06 });
        sor(NEV.kovacs, 'Ezt nagyapádért, te köcsög!', 2.6);
      }
    }
    if (this.reakT >= indul) this._harcIndit();
  }
  _gyari() { return Object.entries(this.fig).filter(([k]) => /^gyari\d$/.test(k)).map(([, f]) => f); }
  /** A gyászolók oldalán verekedők: Kovács bácsi, a kocsmáros és az első négy gyászoló (hat a hat ellen — a te ütéseid
   *  döntenek); a többiek (idősek, Kovácsné, a pap, a polgármester) hátrébb húzódnak és szidják a Gyárit. */
  _gyasz() { return [...Object.entries(this.fig).filter(([k]) => /^gyaszolo[0-3]$/.test(k)).map(([, f]) => f), this.fig.kovacs, this.fig.kocsmaros].filter(Boolean); }
  _nezok() { return [...Object.entries(this.fig).filter(([k]) => /^gyaszolo[4-9]$/.test(k)).map(([, f]) => f), this.fig.kovacsne, this.fig.pap, this.fig.lajos].filter(Boolean); }
  /** Talpon van-e (nem fekszik kiütve, nem halott). */
  _all(f) { const h = this.J.eroszak?.hp(f.obj); return !!f.obj.parent && (!h || !h.ki || h.ki === 'tantorog' || h.ki === 'felall'); }
  _harcIndit() {
    const J = this.J, H = this.H, Er = J.eroszak; if (!Er) return;
    if (this.vk) return;
    J.csiny?.lakok?.frissit?.();
    const A = [...this._gyari(), this.fig.lacika].filter(Boolean), B = this._gyasz();
    for (const f of [...A, ...B]) { f.seta = null; f.nez(null); }
    this.vk = Er.verekedes([...A, ...B].map(f => f.obj), { jatekos: true, egymas: true, csapatok: [A.map(f => f.obj), B.map(f => f.obj)], szovetseges: B.map(f => f.obj), frissit: false, kovetkezmeny: false, sebzes: H1.verekedesX.npcSebzes });
    for (const f of [...A, ...B]) this.harcos.add(f);
    // a nézők 3–5 m-rel hátrébb (a sírtól el), arccal a verekedés felé, szidják
    const Kk = this._K();
    for (const f of this._nezok()) {
      const p = f.obj.position, dx = p.x - Kk.sx, dz = p.z - Kk.sz, l = Math.hypot(dx, dz) || 1, d = 3 + Math.random() * 2;
      let [tx, tz] = this._szabad(p.x + dx / l * d, p.z + dz / l * d);
      f.setal(tx, tz, Math.atan2(Kk.sx - tx, Kk.sz - tz), () => f.sz.anim('szid'), 1.6);
    }
    // ki kire haragszik először: a köpés után a Gyári emberek rád jönnek; a 'hagy' ágon Lacika Kovácsra
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id);
    if (Vk) {
      const Bof = f => Vk.B.find(b => b.F.obj === f.obj);
      if (H.valasz === 'kop' || H.valasz === 'behuz') for (const f of this._gyari()) { const b = Bof(f); if (b) b.harag = 'jatekos'; }
      if (H.valasz === 'hagy') { const b = Bof(this.fig.lacika), k = Bof(this.fig.kovacs); if (b && k) b.harag = k; if (k && b) k.harag = b; }
      if (H.valasz === 'hagy' && this.fig.kovacs && this.fig.lacika) Er.serul(this.fig.lacika.obj, { sebz: 26, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(Math.sin(this.fig.kovacs.ry), 0.1, Math.cos(this.fig.kovacs.ry)), zona: 'fej', tamado: Er._F(this.fig.kovacs.obj), loki: 1.0, stop: 0.05, ver: 0.25 });
    }
    // a demizson a kézben (ha nálad van): a verekedés eszköze
    if (this._demizsonNalad() && !J.kezek?.targyId) J.kezek?.kezbe('demizson');
    H.fazis = 'harc'; this.harcT = 0; this.sorT = rnd(...H1.verekedesX.sorMp) * 0.5; this.sorUtolso = [];
    this._napl('harc+', true);
  }
  /** Az erőszak-modul eseményei: a te ütéseid (tempó, a cetli harmadik pontja, a falu ítélete). */
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz) return;
    const sajat = e.tamado === 'jatekos';
    if (sajat || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    if (!sajat) return;
    const L = this.fig.lacika; const lk = L ? this.J.eroszak.kulcsa(this.J.eroszak._F(L.obj)) : null;
    if (lk && e.kulcs === lk && (e.tipus === 'talalat' || e.tipus === 'ledont' || e.tipus === 'ko')) { if (!H.lacikaUtve) { H.lacikaUtve = true; H.pont.lacika = false; this._cetliMutat(5); } }
    if (e.tipus === 'ko') H.koJatekos = (H.koJatekos || 0) + 1;
  }
  _harcLep(dt) {
    const J = this.J, H = this.H, V = H1.verekedes;
    this.harcT += dt;
    const ki = this._gyari().filter(f => { const h = J.eroszak.hp(f.obj); return h && (h.ki === 'ko' || h.ki === 'halott'); }).length;
    this.gyariKi = ki;
    // beszólások
    this.sorT -= dt;
    if (this.sorT <= 0) {
      this.sorT = rnd(...H1.verekedesX.sorMp);
      const jo = VEREKEDES_SOROK.filter(s => !this.sorUtolso.includes(s.szoveg) && this._beszelo(NEV[s.ki]) && this._all(this._beszelo(NEV[s.ki])));
      const s = jo[(Math.random() * jo.length) | 0];
      if (s) { sor(NEV[s.ki], s.szoveg, 3.4); this.sorUtolso.push(s.szoveg); if (this.sorUtolso.length > 4) this.sorUtolso.shift(); this.bark = (this.bark || 0) + 1; }
    }
    const aktiv = this.vk?.allapot?.().aktiv;
    if (ki >= V.vegeHaKiesett || this.harcT >= V.maxMp || !aktiv) {
      if (this.harcT >= V.maxMp && ki < V.vegeHaKiesett) { sor(NEV.lacika, '(füttyent) Elég! Pakoljátok az öreget, megyünk!', 3.2); }
      try { this.vk?.vege(); } catch (e) { /* */ }
      this.vk = null; H.fazis = 'vege'; this.vegeT = 1.4;
      H.harc = { mp: kerek(this.harcT), gyariKi: ki, ok: ki >= V.vegeHaKiesett ? 'kiesett' : aktiv ? 'ido' : 'elfogyott', sorok: this.bark || 0 };
      this._napl('harc-', true);
    }
  }
  /** Betöltés után a verekedés a sírnál újraindul (a döntés már megvolt). */
  _ujraHarc() {
    const K = this._K(), P = this._helyek(), [jx, jz] = K.w(...P.jatekos), [lx, lz] = K.w(...P.lacika);
    this._temetesEsemeny({ mit: 'lacikaKoporson', atugorva: true }, lx, lz, jx, jz);
    this._nez(jx, jz, lx, lz, 1.5);
    this.H.fazis = 'reakcio'; this.reakT = 0; this.reakLep = 9;
  }

  // ================================================================ 7. az elrablás és az üldözés
  _koporso() { return this.J.V.regiok?.temeto?.koporso || null; }
  _koporsoMent() { const c = this._koporso(); if (c && !this.kop0) this.kop0 = { parent: c.parent, p: c.position.clone(), q: c.quaternion.clone(), vis: c.visible }; }
  _koporsoVissza() {
    const c = this._koporso(), k = this.kop0; if (!c || !k) return;
    if (c.parent !== k.parent) k.parent?.add(c);
    c.position.copy(k.p); c.quaternion.copy(k.q); c.visible = k.vis; c.updateMatrixWorld(true);
  }
  /** A koporsó világkoordinátás mozgatásra (a jelenet gyökerébe). */
  _koporsoVilag() { const c = this._koporso(); if (!c) return null; this._koporsoMent(); if (c.parent !== this.J.scene) this.J.scene.attach(c); return c; }
  get hk() { return this.J.jarmuvek?.halottas || null; }
  _hkStart() { const k = this.J.V.anchors['temeto:kapu'].position; return [k.x - 3.3, k.z - 7.6, Math.PI]; }
  _hkAllit(x, z, yaw) { const h = this.hk; if (!h) return; h.x = x; h.z = z; h.yaw = yaw; h.vx = h.vz = h.w = 0; h.seb = 0; h.korm = 0; h.talajra(0); h.allit(0); }
  _hkVissza() {
    const h = this.hk; if (!h) return;
    if (h._S0) { h.S = h._S0; h._S0 = null; }
    h.ai = false; h.obj.visible = true;
    if (this.hk0) { this._hkAllit(...this.hk0); h.pitch = 0; h.roll = 0; h.allit(0); }
  }
  _elrablasAtv() {
    const J = this.J, H = this.H, Er = J.eroszak, K = this._K(), h = this.hk;
    for (const id of ['lacika', 'kovacs', 'kovacsne']) { const f = this.fig[id]; if (f && !this._all(f)) Er?.eleszt(f.obj); }
    for (const id of ['lacika', 'kovacs', 'kovacsne']) { const f = this.fig[id]; if (f) { f.seta = null; f.sz.anim('all'); } }
    J.jarmuvek?.vezet && J.jarmuvek.kiszall(true);
    if (h && !this.hk0) this.hk0 = [h.x, h.z, h.yaw];
    const [hx, hz, hy] = this._hkStart(); this._hkAllit(hx, hz, hy);
    const c = this._koporsoVilag();
    // a hordárok: a sofőr és a rakodó (a halottaskocsival jöttek); a koporsó a sírtól a kocsi hátuljáig fut velük
    const kp = J.V.anchors['temeto:kapu'].position, hatul = [hx - Math.sin(hy) * 2.6, hz - Math.cos(hy) * 2.6];
    const ut0 = [[K.sx, K.sz + 0.0], [K.sx - 1.2, kp.z - 1.0], [kp.x + 2.0, kp.z - 0.4], [kp.x - 0.8, kp.z - 0.6], hatul];
    const s1 = this._uj('sofor', figuraSpec('sofor', 7), K.sx + 1.2, K.sz + 1, 0, NEV.sofor), s2 = this._uj('rakodo', figuraSpec('gyari', 9), K.sx - 1.2, K.sz + 1, 0, NEV.gyari);
    const L = ut0.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - ut0[i][0], p[1] - ut0[i][1]), 0);
    const pont = s => { let r = s * L; for (let i = 1; i < ut0.length; i++) { const a = ut0[i - 1], b = ut0[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (r <= l || i === ut0.length - 1) { const u = Math.min(1, r / l); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[0] - a[0], b[1] - a[1])]; } r -= l; } return [...ut0.at(-1), 0]; };
    // kamera: a sír mellől (a főút felől) a felkapott koporsó, aztán a kapu előtt a parkoló: kifutnak, berakják, a kocsi elhajt
    const W3 = (rx, y, rz) => { const [x, z] = K.w(rx, rz); return [x, y, z]; };
    const kv = ATV_ELRABLAS, cam = [
      { t: 0, pos: W3(6.4, 2.0, 2.2), nez: W3(0.6, 0.9, 0.6), fov: 44 },
      { t: 1.6, pos: W3(6.4, 2.0, 2.3), nez: W3(1.0, 0.9, 1.4), fov: 44 },
      { t: 3.4, pos: W3(6.2, 2.1, 4.0), nez: W3(1.6, 1.0, 10), fov: 50 },
      { t: 3.5, vagas: true, pos: [kp.x - 2.4, 1.7, kp.z + 6.2], nez: [kp.x + 1.5, 1.1, kp.z - 0.6], fov: 48 },
      { t: 7.6, pos: [kp.x - 2.6, 1.7, kp.z + 6.4], nez: [hatul[0] + 0.5, 1.1, hatul[1]], fov: 46 },
      { t: 12, pos: [kp.x - 3.0, 1.9, kp.z + 6.8], nez: [hx - 1.0, 1.2, hz - 26], fov: 46 },
    ];
    const def = { ...kv, kamera: cam, sorok: kv.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })), takar: { pos: [(K.sx + kp.x) / 2, (K.sz + kp.z) / 2], r: 34 },
      esemeny: [{ t: 0.3, mit: 'koporsoBe' }, { t: 8.0, mit: 'beszall' }, { t: 9.0, mit: 'hullaskocsiIndul' }] };
    this._napl('atv+elrablas');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), c, h?.obj].filter(Boolean),
      esemeny: e => {
        if (e.mit === 'koporsoBe' && c) {
          for (const s of [s1, s2]) s.sz.anim('fut', { sebesseg: 0.9 });
          this.anim.push({ t: 0, dur: 7.4, f: u => {
            const [x, z, ry] = pont(easeInOut(u) * 0.98 + 0.02 * u);
            c.position.set(x, J.V.talaj(x, z) + 0.92, z); c.rotation.set(0, ry, Math.sin(u * 40) * 0.02);
            const fx = Math.sin(ry), fz = Math.cos(ry);
            for (const [s, d] of [[s1, 1.15], [s2, -1.15]]) { s.seta = null; s.obj.position.set(x + fx * d, J.V.talaj(x + fx * d, z + fz * d), z + fz * d); s.obj.rotation.y = s.ry = ry; }
          }, kesz: () => { c.visible = false; for (const s of [s1, s2]) s.sz.anim('all'); } });
        }
        if (e.mit === 'beszall') { J.hang?.play?.('ajto_csapas', { pos: [hx, 1, hz] }); for (const id of ['sofor', 'rakodo']) { this.fig[id]?.torol(); delete this.fig[id]; } if (c) c.visible = false; }
        if (e.mit === 'hullaskocsiIndul') this._uldozIndit(false);
      },
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-elrablas'); if (!this.ut) this._uldozIndit(false); this._uldozJatekos(); this._kov(); this.H.fazis = 'uldoz'; this._napl('uldoz+', true); },
    });
  }
  /** Az útvonal: a parkolóból ki a Felvégi útra, aztán észak felé (a falutól el) a Felső-holtágig, a jobb sávban. */
  _utvonal() {
    const k = this.J.V.anchors['temeto:kapu'].position, [hx, hz] = this._hkStart();
    const ki = [k.x - 9.5, k.z - 22];
    const fo = ut(ki, 'fh_parkolo');
    const pts = eltol([[hx, hz], [hx - 2.2, hz - 9], ...fo.slice(1)], H1.uldozes.oldal);
    pts[0] = [hx, hz];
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
  /** A halottaskocsi elindul (az átvezető 9. mp-énél, vagy újrapróbánál a kapuból). */
  _uldozIndit(ujra) {
    const J = this.J, h = this.hk; if (!h) return;
    // Függő mozgatás (pl. az átugrott árok-átvezető arokbaHajt-ja) ne írja vissza a kocsit az újraállítás után (MAX, 2026-12-15).
    for (const a of this.anim.splice(0)) { a.f(1, 0); a.kesz?.(); }
    if (!this.hk0) this.hk0 = [h.x, h.z, h.yaw];
    this._hkAllit(...this._hkStart());
    if (!h._S0) { h._S0 = h.S; h.S = { ...h.S, latoTav: 0 }; }
    h.ai = true; h.parkol = false; h._lerakva = false;
    this.ut = this._utvonal(); this.uS = 0; this.elakadT = 0; this.kozelT = 0; this.uldozT = 0; this.indulT = ujra ? H1.uldozes.indulMp : 0;
    this.hkHang?.stop?.(0.2); this.hkHang = J.hang?.loop?.('motor_penzugyor', { pos: h.obj, doppler: true, rpm: 0.4, gaz: 0.6, vol: 0.9 }) || null;
    if (ujra) {
      this._koporsoVilag(); const c = this._koporso(); if (c) c.visible = false;
      this._uldozJatekos();
      this.H.fazis = 'uldoz'; this.H.kudarc = null;
      this._napl('uldoz+', true);
    }
  }
  /** A játékos a járművén, a parkolóban, észak felé (a kocsi előtte ~25 m-rel). Bicikli helyett az MZ (Kovács hozta). */
  _uldozJatekos() {
    const J = this.J, JM = J.jarmuvek, k = J.V.anchors['temeto:kapu'].position;
    const elozo = JM.lista.find(v => v.id === this.H.jarmu);
    let v = elozo && elozo.id !== 'bicikli' ? elozo : JM.lista.find(x => x.id === 'mz') || JM.lista.find(x => x.id === 'kombi') || JM.lista.find(x => x.id !== 'bicikli' && x !== this.hk);
    if (!v) return;
    if (JM.vezet) JM.kiszall(true);
    const x = k.x - 5.6, z = k.z - 0.5;
    v.x = x; v.z = z; v.yaw = Math.PI - 0.06; v.vx = v.vz = v.w = 0; v.seb = 0; v.korm = 0; v.talajra(0); v.allit(0); v._lerakva = false;
    JM.beszall(v.id, true);
    if (elozo && elozo.id === 'bicikli' && !this.mzSzolt) { this.mzSzolt = true; setTimeout(() => sor(NEV.kovacs, 'Biciklivel? Fogd az öreg MZ-jét, idehoztam!', 3.4), 400); }
    this.H.uldozJarmu = v.id;
  }
  _hullaskocsi(dt) {
    const H = this.H; if (H.fazis !== 'uldoz' || H.kudarc) { if (this.hkHang && H.kudarc) { this.hkHang.stop?.(0.4); this.hkHang = null; } return; }
    this._hkLep(dt);
    this._uldozMeres(dt);
  }
  /** A sofőr: tiszta üldözés (pure pursuit) az útvonalon, a kanyar előtt lassít; elakadva előrébb ugrik az úton. */
  _hkLep(dt) {
    const J = this.J, h = this.hk, U = this.ut; if (!h || !U) return;
    if (this.indulT > 0) { this.indulT -= dt; h.update(dt, { gaz: 0, korm: 0, kezifek: true }); h.lodAllit(J.camera.position, true); return; }
    this.uS = this._utVetit(U, h.x, h.z, this.uS);
    const seb = Math.max(0, h.seb), elore = 7 + seb * 0.55;
    const [tx, tz] = this._utPont(U, this.uS + elore), [ax, az] = this._utPont(U, this.uS + elore + 18);
    const cel = Math.atan2(tx - h.x, tz - h.z), d = szog(cel - h.yaw);
    const kanyar = Math.abs(szog(Math.atan2(ax - tx, az - tz) - Math.atan2(tx - h.x, tz - h.z)));
    const maradek = U.L - this.uS;
    let celSeb = H1.hullaskocsi.seb * (1 - H1.uldozes.kanyarLassit * Math.min(1, kanyar / 1.1));
    if (maradek < 40) celSeb = Math.min(celSeb, maradek * 0.4);
    const inp = { gaz: Math.max(-1, Math.min(1, (celSeb - seb) * 0.5)), korm: Math.max(-1, Math.min(1, d * 2.4)), kezifek: maradek < 3 };
    h.update(dt, inp);
    h.lodAllit(J.camera.position, true);
    if (this.hkHang?.set) this.hkHang.set({ rpm: 0.3 + Math.min(1, seb / 30) * 0.6, gaz: inp.gaz > 0 ? 0.8 : 0.3 });
    if (seb < 1.0 && maradek > 8) this.elakadT += dt; else this.elakadT = 0;
    if (this.elakadT > H1.uldozes.elakadMp) {   // elakadt (ütközés, árok): előrébb az úton, az útvonal irányában
      this.elakadT = 0; const s = this.uS + 6, [x, z] = this._utPont(U, s), [x2, z2] = this._utPont(U, s + 4);
      this._hkAllit(x, z, Math.atan2(x2 - x, z2 - z));
    }
  }
  _uldozMeres(dt) {
    const J = this.J, H = this.H, h = this.hk, HK = H1.hullaskocsi; if (!h) return;
    this.uldozT += dt;
    const p = J.jatekosPoz(), d = Math.hypot(p.x - h.x, p.z - h.z); this.hkTav = d;
    const v = J.jarmuvek?.vezet;
    if (v && v !== h) { h.utes = 0; jarmuUtkozes([v, h]); if (h.utes > H1.uldozes.ramm) { this.ramm = h.utes; this._napl('ramm', true); this._utolert('ramm'); return; } if (h.utes > 1) this._napl('koccanas', true); }
    if (d <= HK.utolerTav) { this.kozelT += dt; if ((this.kozelT * 10 | 0) !== ((this.kozelT - dt) * 10 | 0)) this._napl('kozel', true); } else this.kozelT = Math.max(0, this.kozelT - dt * 2);
    if (this.kozelT >= HK.utolerMp) { this._utolert('utolert'); return; }
    if (d > HK.elveszitTav && this.uldozT > 3) this._kudarc('Nagyapa a Gyáriba ment. Boncolás nélkül.');
  }
  _kudarc(ok) {
    const H = this.H; if (H.kudarc) return;
    H.kudarc = ok; H.kudarcDb = (H.kudarcDb || 0) + 1;
    this._kartya('Elbukott', ok, 'R: újra az üldözés elejéről', 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    this._napl('kudarc', true);
  }
  /** Újra az üldözés elejéről (a kapuból, a járművön; a halottaskocsi a parkolóban). */
  ujra() {
    const H = this.H; if (!H?.kudarc) return false;
    const vissza = () => { H.ujra = (H.ujra || 0) + 1; this._kartyaKi(); this._uldozIndit(true); };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }

  // ================================================================ 8. árok, napraforgó
  /** Hol menjen az árokba: az útvonalon előre (legfeljebb 320 m) az első hely, ahol az út egyik oldalán a tábla és az árok
   *  helye szabad (épület, kerítés, fa, víz nélkül) — a faluban nem nő napraforgó. A vágás elrejti az ugrást. */
  _arokKeres() {
    const J = this.J, U = this.ut, h = this.hk;
    // a fák (és bokrok) az útvonal 60 m-es sávjában: a tábla nem nőhet fa alá, és a kocsi se fának menjen
    const fak = (J.V.ctx?.fak?.lista || []).filter(f => !U || U.pts.some(p => Math.abs(p[0] - f.x) < 70 && Math.abs(p[1] - f.z) < 70));
    const fa = (x, z) => fak.some(f => (f.x - x) ** 2 + (f.z - z) ** 2 < 3.2 * 3.2);
    const ok = (p0, y, s) => {
      const f = [Math.sin(y), Math.cos(y)], r = [Math.cos(y), -Math.sin(y)];
      for (let a = -3; a <= 25; a += 2.4) for (let b = 3.2; b <= 16; b += 2.2) {
        const x = p0[0] + f[0] * a + r[0] * b * s, z = p0[1] + f[1] * a + r[1] * b * s;
        if (J.V.utk.inside(x, z, 0.7) || J.V.vizben?.(x, z) || fa(x, z)) return false;
      }
      return true;
    };
    if (U) for (let d = 0; d <= 320; d += 8) {
      const s0 = this.uS + d; if (s0 > U.L - 30) break;
      const [x, z] = this._utPont(U, s0), [x2, z2] = this._utPont(U, s0 + 5), y = Math.atan2(x2 - x, z2 - z);
      for (const s of [1, -1]) if (ok([x, z], y, s)) return { p0: [x, z], y0: y, s, d };
    }
    return { p0: [h.x, h.z], y0: h.yaw, s: ok([h.x, h.z], h.yaw, 1) ? 1 : -1, d: -1 };
  }
  _utolert(mod) {
    const J = this.J, H = this.H, h = this.hk; if (H.fazis !== 'uldoz') return;
    H.fazis = 'arok'; H.utoleres = mod; this.hkHang?.stop?.(0.5); this.hkHang = null;
    const v = J.jarmuvek?.vezet;
    const hely = this._arokKeres(), A = H1.arok, s = hely.s;
    if (hely.d > 0) { const sp = h.seb; this._hkAllit(hely.p0[0], hely.p0[1], hely.y0); h.seb = sp; }
    const p0 = hely.p0, y0 = hely.y0, f = [Math.sin(y0), Math.cos(y0)], r = [Math.cos(y0), -Math.sin(y0)];
    const P = (a, b) => [p0[0] + f[0] * a + r[0] * b, p0[1] + f[1] * a + r[1] * b];
    const Y = (xz, y) => [xz[0], y, xz[1]];
    const D = P(A.elore, A.oldal * s), C = P(A.elore + 7, (A.oldal + 3) * s), G = P(A.elore + 9.5, (A.oldal + 5.1) * s);
    const KV = P(A.elore + 5.5, (A.oldal + 1.9) * s), cam3 = P(A.elore + 13, (A.oldal + 0.6) * s), cam4 = P(A.elore + 9.4, (A.oldal + 0.7) * s);
    this.arok = { p0, y0, f, r, s, D, C, G, KV, hely: hely.d };
    if (v && v !== h) { J.jarmuvek.kiszall(true); const [vx, vz] = P(-7, 0); Object.assign(v, { x: vx, z: vz, yaw: y0, vx: 0, vz: 0, w: 0, seb: 0 }); v.talajra(0); v.allit(0); this.hk1 = v; }
    for (const k of ['tabla', 'nagyapa', 'koszoru']) { const o = this.kellek[k]; if (o) { o.userData?.torol ? o.userData.torol() : o.torol?.(); delete this.kellek[k]; } }
    // a napraforgós tábla az árok mellett (a sorok az út irányában); letaposva: a kocsi nyoma az úttól az árokig és a
    // koporsóig, nagyapa helye, Kovács útja, és a kamera sávja (onnan látszik a koporsó)
    const nyom = [];
    const sav = (a, b, r0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.8)); for (let i = 0; i <= n; i++) nyom.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r0]); };
    sav(P(A.elore * 0.45, 2.6 * s), D, 1.5); sav(D, C, 1.0); sav(C, G, 0.7); sav(cam3, C, 0.9); sav(cam4, KV, 0.8); sav(P(A.elore - 2, 3.2 * s), KV, 0.7);
    nyom.push([D[0], D[1], 2.7], [C[0], C[1], 1.5], [G[0], G[1], 1.5], [cam3[0], cam3[1], 1.3], [cam4[0], cam4[1], 1.1]);
    const T = P(A.elore + 6, (A.oldal + A.tablaSzel / 2 - 1.4) * s);
    const tabla = napraforgoTabla({ talaj: J.V.talaj, x: T[0], z: T[1], irany: y0, hossz: A.tablaHossz, szel: A.tablaSzel, seed: 11, nez: y0 + Math.PI / 2 * s, kihagy: nyom });
    J.scene.add(tabla); this.kellek.tabla = tabla;
    const c = this._koporsoVilag(); const kopKi = c;
    const yawV = Math.atan2(D[0] - p0[0], D[1] - p0[1]) + 0.35 * s * -1;
    const kamera = [
      { t: 0, pos: Y(P(-9, -3.6 * s), 2.3), nez: Y(P(6, 2 * s), 1.0), fov: 50 },
      { t: 2.8, pos: Y(P(-3.5, -3.2 * s), 2.7), nez: Y(C, 0.5), fov: 46 },
      { t: 3.0, vagas: true, pos: Y(cam3, 1.45), nez: Y(P(A.elore + 4.5, (A.oldal + 2.4) * s), 0.55), fov: 50 },
      { t: 9.6, pos: Y(cam3, 1.5), nez: Y(P(A.elore + 5, (A.oldal + 2.2) * s), 0.7), fov: 46 },
      { t: 9.8, vagas: true, pos: Y(cam4, 1.55), nez: Y(KV, 1.5), fov: 38 },
      { t: 14.4, pos: Y(cam4, 1.55), nez: Y(KV, 1.52), fov: 34 },
      { t: 14.6, vagas: true, pos: Y(P(A.elore + 8.2, (A.oldal + 3.4) * s), 5.0), nez: Y(G, 0.25), fov: 44 },
      { t: 18, pos: Y(P(A.elore + 8.0, (A.oldal + 3.2) * s), 7.0), nez: Y(G, 0.25), fov: 46 },
    ];
    const def = { ...ATV_AROK, kamera, sorok: ATV_AROK.sorok.map(x => ({ ...x, ki: NEV[x.ki] ?? null })), takar: { pos: [...C], r: 30 },
      esemeny: [...ATV_AROK.esemeny, { t: 2.6, mit: 'sofor' }, { t: 4.4, mit: 'kovacs' }, { t: 9.0, mit: 'soforEl' }] };
    this._napl('atv+arok');
    this.atv.indit(def, {
      sajat: [h?.obj, kopKi, tabla, ...Object.values(this.fig).map(x => x.obj)].filter(Boolean),
      esemeny: e => this._arokEsemeny(e, P, yawV),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => {
        this._napl('atv-arok');
        // a játékos a koporsó mellett, nagyapára néz; a járműve az úton áll
        const [jx, jz] = P(A.elore + 7.5, (A.oldal + 1.2) * s);
        this._nez(jx, jz, G[0], G[1], 0.3);
        this.H.pont.lacika ??= !this.H.lacikaUtve;
        this._cetliMutat(6);
        this._kov();
      },
    });
    this.atv.sajat(tabla);
  }
  _arokEsemeny(e, P, yawV) {
    const J = this.J, h = this.hk, A = this.arok, AR = H1.arok, c = this._koporso();
    if (e.mit === 'arokbaHajt' && h) {
      const p0 = A.p0, D = A.D, y0 = A.y0, sp = Math.max(6, Math.abs(h.seb));
      J.hang?.play?.('fek', { pos: [h.x, 0.5, h.z], vol: 1 });
      h.ai = true;
      const yt = J.V.talaj(D[0], D[1]);
      this.anim.push({ t: 0, dur: 1.15, f: u => {
        const k = easeOut(u), bx = p0[0] + A.f[0] * sp * 0.55 * u, bz = p0[1] + A.f[1] * sp * 0.55 * u;   // Bézier: a menetirányból kanyarodik az árokba
        const x = (1 - k) * (1 - k) * p0[0] + 2 * (1 - k) * k * bx + k * k * D[0], z = (1 - k) * (1 - k) * p0[1] + 2 * (1 - k) * k * bz + k * k * D[1];
        h.x = x; h.z = z; h.yaw = y0 + szog(yawV - y0) * easeInOut(u);
        h.talajra(0);
        if (u > 0.7) { const d = (u - 0.7) / 0.3; h.y = J.V.talaj(x, z) - 0.28 * d; h.pitch = -0.16 * d; h.roll = 0.14 * A.s * d; }
        h.allit(0);
      }, kesz: () => {
        J.eroszak?.hangok.play('zuhan', new THREE.Vector3(D[0], yt + 0.5, D[1]), { nehez: true });
        J.eroszak?.hangok.play('nehez', new THREE.Vector3(D[0], yt + 0.8, D[1]));
        J.razas?.(0.35);
        J.csiny?.hat?.pamacsok?.(new THREE.Vector3(D[0], yt + 0.3, D[1]), 9, 0x8a7558, { r: 1.4, fel: 0.6, mp: 2.2, alfa: 0.4, seb: 0.8 });
        this._napl('arok', true);
      } });
    }
    if (e.mit === 'koporsoKirepul' && c) {
      const C = A.C, h0 = h ? [h.x - A.f[0] * 2.2, h.z - A.f[1] * 2.2] : A.D, y0 = J.V.talaj(...h0) + 1.0, y1 = J.V.talaj(...C) + 0.3;
      c.visible = true;
      this.anim.push({ t: 0, dur: H1.arok.koporsoRepul, f: u => {
        const x = h0[0] + (C[0] - h0[0]) * u, z = h0[1] + (C[1] - h0[1]) * u, y = y0 + (y1 - y0) * u + 3.4 * 4 * u * (1 - u);
        c.position.set(x, y, z); c.rotation.set(u * Math.PI * 2.3, A.y0 + u * 0.9 * A.s, u * 0.6 * A.s);
      }, kesz: () => {
        c.position.set(C[0], J.V.talaj(...C) + 0.24, C[1]); c.rotation.set(0.08, A.y0 + 0.9 * A.s + 0.3, 0.16 * A.s);
        J.eroszak?.hangok.play('zuhan', c.position.clone(), { nehez: true });
        J.csiny?.hat?.pamacsok?.(c.position.clone(), 6, 0x8a7558, { r: 1.0, fel: 0.4, mp: 1.8, alfa: 0.35, seb: 0.5 });
        J.razas?.(0.2);
        this._nagyapa();
      } });
    }
    if (e.mit === 'sofor' && h) {
      const [x, z] = P(AR.elore - 1.0, (AR.oldal - 1.6) * A.s), f = this._uj('sofor', figuraSpec('sofor', 7), x, z, Math.atan2(A.C[0] - x, A.C[1] - z), NEV.sofor);
      f.sz.anim('all');
    }
    if (e.mit === 'soforEl' && this.fig.sofor) { const f = this.fig.sofor, [x, z] = P(-30, -3 * A.s); f.setal(x, z, null, () => { f.torol(); delete this.fig.sofor; }, 2.6); f.sz.anim('fut', { sebesseg: 0.85 }); }
    if (e.mit === 'kovacs') {
      const [x, z] = P(AR.elore - 2, 3.0 * A.s), [tx, tz] = A.KV;
      const f = this._uj('kovacs', figuraSpec('kovacs'), x, z, 0, NEV.kovacs);
      f.setal(tx, tz, Math.atan2(A.G[0] - tx, A.G[1] - tz), null, 2.0);
    }
  }
  /** Nagyapa kirepül a koporsóból, és a napraforgóban landol (a holttest-modell, vér nélkül; nem a falu halottja). */
  _nagyapa() {
    const J = this.J, A = this.arok, C = A.C, G = A.G;
    let T;
    try { T = new Holttest(J, { kulcs: 'nagyapa', nev: 'Gazsi bácsi', spec: NAGYAPA_SPEC, pos: { x: C[0], y: J.V.talaj(...C) + 0.5, z: C[1] }, ry: A.y0 + 0.5 * A.s, ido: 99 }); }
    catch (e) { console.warn('[hetfo] nagyapa:', e.message); return; }
    T.obj.name = 'hetfo:nagyapa'; this.atv.sajat(T.obj);
    const ob = T.obj, y0 = ob.position.y, y1 = J.V.talaj(...G), ax = new THREE.Vector3(A.r[0], 0, A.r[1]), q0 = ob.quaternion.clone();
    this.kellek.nagyapa = { update: dt => { if (this.nagyapaRepul) return; T.update(dt); }, torol: () => T.torol() };
    this.nagyapaRepul = true;
    this.anim.push({ t: 0, dur: 0.85, f: u => {
      ob.position.set(C[0] + (G[0] - C[0]) * u, y0 + (y1 - y0) * u + 1.6 * 4 * u * (1 - u), C[1] + (G[1] - C[1]) * u);
      ob.quaternion.copy(q0).premultiply(new THREE.Quaternion().setFromAxisAngle(ax, -u * Math.PI * 0.9));
    }, kesz: () => {
      ob.quaternion.copy(q0); ob.position.set(G[0], y1, G[1]); this.nagyapaRepul = false;
      // „a kezében egy szál koszorú”: amikor a test megnyugodott, a koszorú a jobb keze mellé a földre (a csont alá kötve a
      // csontváz léptéke miatt torzulna)
      this.anim.push({ t: 0, dur: 1.2, f: () => {}, kesz: () => {
        const cs = T.sz.cs, w = (cs.WristR || cs.LowerArmR || cs.Hips)?.getWorldPosition(new THREE.Vector3()); if (!w) return;
        const k = koszoru(); k.rotation.set(-Math.PI / 2 + 0.15, 0, A.y0); k.position.set(w.x, this.J.V.talaj(w.x, w.z) + 0.05, w.z);
        this.J.scene.add(k); this.atv.sajat(k); this.kellek.koszoru = k;
      } });
    } });
  }

  // ================================================================ 9. haza, napzárás
  _este() {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    // a kártya alatt a játékos áll (a J.fade a végén feloldaná a zárat)
    if (H.fazis === 'zaras') { if (q('.h1-zaras').classList.contains('be')) J.zarolva = true; return; }
    // ha elhagyod a temetőt és az árkot, a díszlet (a figurák) eltűnik
    const k = J.V.anchors['temeto:kapu'].position;
    if (Object.keys(this.fig).length && tav(p, k.x, k.z) > 160 && (!this.arok || tav(p, ...this.arok.C) > 160)) { for (const f of Object.values(this.fig)) f.torol(); this.fig = {}; this.harcos.clear(); }
    const [hx, hz] = [0.6, 13.9];
    if (tav(p, hx, hz) < H1.tav.haza) this.zaras();
  }
  /** A nap vége: este lesz, a falu ítél, a két SMS, a kártya. */
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras';
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H1.ido.esteOra * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const Sz = J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
      const oles = Sz.ma.oles || 0, ko = Sz.ma.ko || 0;
      const c = oles >= H1.veresHatar ? 'veres' : (H.koJatekos || 0) <= H1.bekesKoMax && H.valasz !== 'behuz' ? 'bekes' : 'vegyes';
      H.cimke = c; H.szam = { oles, ko, koJatekos: H.koJatekos || 0, liter: H.liter || 0 };
      J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      J.emlekezet?.cimke(E.day(), oles ? 'veres' : 'bekes', 'verekedes');
      const el = q('.h1-zaras'), Z = ZARAS_HETFO;
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = { bekes: 'Békés nap', vegyes: 'Vegyes nap', veres: 'Véres nap' }[c];
      el.querySelector('.sms').innerHTML = '';
      el.querySelector('.itelet').textContent = Z.falu[c];
      el.querySelector('.szam').textContent = `Lefőzve ${HU(H.liter || 0)} l · kiütve ${ko} · halott ${oles}${H.nyom ? ' · nyom: köröm, hüvely' : ''}`;
      el.querySelector('.kov').textContent = Z.kovetkezo;
      el.dataset.cimke = c;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      // a két SMS: a telefonba (a sim üzenetei közé, olvasatlanul) és a kártyára, rezgéssel
      Z.sms.forEach((m, i) => setTimeout(() => {
        try { E._sms(i ? 'kovacs' : 'robi', m.ki, m.szoveg); } catch (x) { /* */ }
        const d = document.createElement('div'); d.className = 'uz'; d.innerHTML = '<b></b><span></span>';
        d.querySelector('b').textContent = m.ki; d.querySelector('span').textContent = m.szoveg;
        el.querySelector('.sms').appendChild(d); requestAnimationFrame(() => d.classList.add('be'));
        J.hang?.play?.('sms', { vol: 0.5 });
      }, 1200 + i * 1700));
      this._napl('zaras', true);
    };
    J.fade ? J.fade(megy) : megy();
    return true;
  }
  zarasCsuk() {
    const H = this.H; if (H?.fazis !== 'zaras' || !q('.h1-zaras').classList.contains('be')) return false;
    q('.h1-zaras').classList.remove('be'); this.J.zar(false); if (this.J.ui?.el) this.J.ui.el.style.display = '';
    H.kesz = true; H.lepes = K_HETFO.lepesek.length; this.E.s.idoSzorzo = 1;
    this._hudKi(); this._cetliHud();
    return true;
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    // a kész Hétfő nem nyúl semmihez (a 'zaras' fázis megmarad: különben a Kedd zárókártyáját is lecsukná)
    const H = this.H, J = this.J; if (!H || H.kesz || J.mod !== 'jatek') return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (this.fuzetNyitva) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.fuzetNyitT > 350) { elnyel(); this.fuzetCsuk(); } else if (e.code !== 'Tab') elnyel(); return; }
    if (H.fazis === 'zaras' && q('.h1-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'dontes') { const m = /^(?:Digit|Numpad)([1-3])$/.exec(e.code); if (m) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (e.code === 'KeyR' && H.kudarc && !this.atv.fut) { elnyel(); this.ujra(); return; }
    if (e.code === 'KeyE' && this.L?.id === 'ebredes' && !e.repeat && !this.atv.fut) {
      const K = this._konyha(), p = J.jatekosPoz();
      if (tav(p, K.fuzet[0], K.fuzet[1]) < H1.tav.fuzet) { elnyel(); this.fuzetNyit(); }
    }
  }

  // ================================================================ gyerekek a temető környékén: rejtve (kemény határ)
  _gyerekRejt(dt) {
    const L = this.L; if (!L || !['demizson', 'temetes', 'verekedes', 'hullaskocsi'].includes(L.id)) { if (this.rejtett.length) this._gyerekVissza(); return; }
    this.gyT = (this.gyT || 0) - dt; if (this.gyT > 0) { for (const r of this.rejtett) if (r.o.visible) r.o.visible = false; return; }
    this.gyT = 0.5;
    const Er = this.J.eroszak, K = this._K(); if (!Er) return;
    for (const F of Er.lakok?.lista || []) {
      if (!Er.gyerek(F)) continue;
      const w = F.obj.getWorldPosition(_v); if (Math.hypot(w.x - K.sx, w.z - K.sz) > 90) continue;
      if (this.rejtett.some(r => r.o === F.obj)) continue;
      if (F.n) F.n.rejt = true;
      F.obj.visible = false; this.rejtett.push({ o: F.obj, n: F.n });
    }
  }
  _gyerekVissza() { for (const r of this.rejtett) { if (r.n) r.n.rejt = false; r.o.visible = true; } this.rejtett = []; }

  // ================================================================ HUD
  _nez(x, z, tx, tz, ty = 1.5) {
    const J = this.J, y = J.V.talaj(x, z) + 1.65, dx = tx - x, dz = tz - z, dy = (J.V.talaj(tx, tz) + ty) - y;
    J.hely(x, z, Math.atan2(-dx, -dz) * 180 / Math.PI, Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI);
  }
  _kartya(fent, cim, alatta = '', mp = 4, marad = false) {
    const el = q('.kd-kartya');
    el.querySelector('small').textContent = fent; el.querySelector('b').textContent = cim; el.querySelector('span').textContent = alatta;
    el.classList.toggle('kudarc', marad); el.classList.add('be');
    clearTimeout(this.kartyaT);
    if (!marad) this.kartyaT = setTimeout(() => el.classList.remove('be'), mp * 1000);
  }
  _kartyaKi() { q('.kd-kartya')?.classList.remove('be', 'kudarc'); }
  /** A lépés célja és a jelölő helye → [szöveg, x, z] (null: nincs jelölő). */
  _cel() {
    const J = this.J, H = this.H, L = this.L, A = J.V.anchors; if (!L) return null;
    const ak = n => [A[n].position.x, A[n].position.z];
    switch (L.id) {
      case 'ebredes': { const K = this._konyha(), p = J.jatekosPoz(); return [tav(p, K.fuzet[0], K.fuzet[1]) < H1.tav.fuzet ? 'E: elolvasod nagyapa füzetét.' : L.cel, K.fuzet[0], K.fuzet[1]]; }
      case 'fozes': return [L.cel, null, null];
      case 'hordo': return [L.cel, ...this._dezsaHely()];
      case 'demizson': return H.demiId ? [this._demizsonNalad() ? 'Vidd a demizsont a temetőbe. Kilenckor temetés.' : 'A demizson nincs nálad. Vidd így is a temetőbe.', ...ak('temeto:kapu')]
        : [this.toltes ? 'Csorog…' : 'Töltsd a friss pálinkát a demizsonba.', ...this._demiHely()];
      case 'temetes': return [L.cel, ...ak('temeto:sir')];
      case 'verekedes': return H.fazis === 'harc' ? [`${L.cel} Gyári: ${this.gyariKi || 0}/${H1.verekedes.vegeHaKiesett} kiesett.`, null, null] : null;
      case 'hullaskocsi': { if (H.fazis !== 'uldoz' || !this.hk) return null; const d = Math.round(this.hkTav ?? 0), k = this.kozelT > 0.05 ? ` Mögötte: ${HU(Math.min(this.kozelT, H1.hullaskocsi.utolerMp))}/${HU(H1.hullaskocsi.utolerMp)} mp` : ' Érd utol, vagy döngöld meg!';
        return [`${L.cel} ${d} m.${k}`, this.hk.x, this.hk.z]; }
      case 'este': return [L.cel, 0.6, 13.9];
    }
    return null;
  }
  aktivCel() {
    const c = this._cel(); if (!c || this.atv.fut) return null;
    return { cim: 'Hétfő · A tor', szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: this.L?.id === 'hullaskocsi', kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel');
    const c = this._cel();
    if (!c || J.mod !== 'jatek' || this.atv.fut || this.fuzetNyitva || J.ui?.isOpen?.() || H.kudarc || H.fazis === 'dontes' || H.fazis === 'zaras') { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = 'Hétfő · A tor';
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', this.L?.id === 'hullaskocsi' || this.L?.id === 'verekedes');
    cel.classList.add('be');
    const [, x, z] = c;
    if (x == null || (this.L?.id === 'fozes')) { jel.classList.remove('be'); return; }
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
  /** A hétfői cetli három pontja (□ / ✓ áthúzva / ✗) a papírra. */
  _cetliRajz(h, ol, al) {
    const C = CETLI.hetfo, P = this.H?.pont || {};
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
    const mutat = !!H && performance.now() < (this.cetliIg || 0) && !this.atv.fut && !this.fuzetNyitva && J.mod === 'jatek' && !J.ui?.isOpen?.() && H.fazis !== 'zaras' && H.fazis !== 'dontes';
    if (!mutat) { el.classList.remove('be'); return; }
    const k = JSON.stringify(H.pont); if (k !== this.cetliKulcs) { this.cetliKulcs = k; this._cetliRajz(el.querySelector('h4'), el.querySelector('ol'), el.querySelector(':scope > i')); }
    el.classList.add('be');
  }

  // ================================================================ próbakampók
  kampok() {
    const K = this, J = this.J;
    const elokeszit = id => {
      const H = K.H, i = LI(id);
      if (i > LI('ebredes')) { K.fuzetNyitva = false; q('.h1-fuzet').classList.remove('be'); J.zar(false); }
      if (i > LI('fozes')) { H.pont.fozes ??= true; if (K.TS.tut) K.TS.tut.aktiv = false; K.T.tut._rejt?.(); K.T.tut.akt = null; H.liter ||= 1.1; }
      if (i > LI('hordo')) H.nyom = true;
      if (i > LI('demizson') && !H.demiId) { const t = K.E._ujTetel({ gyumolcs: 'szilva', l: 3, q: 72, fok: 50, hely: 'nalad' }); t.nev = 'Demizson a torra'; H.demiId = t.id; H.pont.demizson = true; J.kezek?.kezbe('demizson'); }
      if (i >= LI('temetes')) { const E = K.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H1.ido.temetesOra * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); } }
    };
    return {
      hetfoIndit() { if (K.T.E !== J.E) K.T._kot(J.E); K.indit(); return true; },
      /** Ugrás egy lépésre (id); a korábbi lépések eredménye (füzet, főzés, demizson) kész. o.fazis: a lépésen belüli fázis. */
      hetfoLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        K.atv.fut && K.atv.vege(true);
        elokeszit(id);
        H.lepes = LI(id); H.fazis = o.fazis ?? null; H.kudarc = null; K.belepve = -1;
        if (id === 'verekedes') { H.valasz = o.valasz || H.valasz || 'kop'; H.fazis = 'ujra'; }
        if (id === 'hullaskocsi') { H.fazis = 'ujraUldoz'; H.jarmu = o.jarmu || H.jarmu || 'mz'; K._tomeg(); }
        return true;
      },
      hetfoFuzet: nyit => (nyit ? K.fuzetNyit() : K.fuzetCsuk()),
      hetfoAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      hetfoUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      hetfoValaszt: i => K.valaszt(i),
      /** Ág-próba: a verekedés le, a díszlet újra, vissza a döntés elé (a koporsó a sírnál, a cutscene átugorva). */
      hetfoDontesUjra() {
        const H = K.H; if (!H) return false;
        K.atv.fut && K.atv.vege(true);
        for (const f of Object.values(K.fig)) J.eroszak?.eleszt(f.obj);
        K._torolMind(); J.eroszak?.vege();
        H.lepes = LI('temetes'); H.fazis = null; H.valasz = null; H.lacikaUtve = false; H.pont.lacika = null; H.koJatekos = 0; K.belepve = -1;
        J.kezek?.kezbe('demizson');
        return true;
      },
      /** fps-mérés (tools/fps_ab.py): a sír melletti verekedés fut, a kamera kívülről, takarás nélkül néz rá. */
      hetfoFpsVerekedes() {
        if (K.T.E !== J.E) K.T._kot(J.E);
        K.indit(); elokeszit('verekedes'); const H = K.H; H.lepes = LI('verekedes'); H.valasz = 'kop'; H.fazis = 'ujra'; K.belepve = -1;
        J.T.step(1 / 30); K._harcIndit?.();
        const Kk = K._K(), [x, z] = Kk.w(7.5, 9.0); K._nez(x, z, Kk.sx, Kk.sz, 0.9); J.eroszak?.jatekosEllen?.(false);
        for (const Vk of J.eroszak?.verekedesek || []) Vk.o.jatekos = false;
        return !!K.vk;
      },
      /** A verekedés gyorsítása: n Gyári embert kiüt (a játékos ütéseként, ha jatekos). */
      hetfoKiut(n = 1, jatekos = false) {
        const Er = J.eroszak; let db = 0;
        for (const f of K._gyari()) { if (db >= n) break; if (!K._all(f)) continue; for (let k = 0; k < 8 && K._all(f); k++) Er.serul(f.obj, { sebz: 30, fegyver: jatekos ? 'demizson' : 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(1, 0.1, 0), zona: 'test', tamado: jatekos ? 'jatekos' : null, loki: 0.4, stop: 0.01, ver: 0.2 }); db++; }
        return db;
      },
      /** Üldözés-próba: 'mogott' (a kocsi mögé, a sebességével), 'ramm' (12 m/s-mal belé), 'messze' (300 m-re). */
      hetfoUldoz(mod) {
        const h = K.hk, v = J.jarmuvek?.vezet; if (!h) return null;
        const f = [Math.sin(h.yaw), Math.cos(h.yaw)];
        if (mod === 'messze') { J.jarmuvek.vezet && J.jarmuvek.kiszall(true); J.hely(h.x - f[0] * 300, h.z - f[1] * 300, 0, 0); return true; }
        if (!v) return null;
        const d = mod === 'ramm' ? 6.5 : mod === 'kep' ? 15 : 3.6;
        v.x = h.x - f[0] * d; v.z = h.z - f[1] * d; v.yaw = h.yaw; v.talajra(0);
        const s = mod === 'ramm' ? Math.max(0, h.seb) + 12 : Math.max(0, h.seb);
        v.vx = f[0] * s; v.vz = f[1] * s; v.seb = s; v.allit(0);
        return true;
      },
      hetfoUjra: () => K.ujra(),
      hetfoZaras: () => K.zaras(),
      hetfoZarasCsuk: () => K.zarasCsuk(),
      hetfoTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(ust|kozel|er:)/.test(x.mit)) };
      },
      hetfoAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak, Kk = K._K?.(), hk = K.hk;
        let gyerek = 0; for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent && Kk) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - Kk.sx, w.z - Kk.sz) < 70) gyerek++; }
        const lenyeges = Object.fromEntries(['lacika', 'lajos', 'pap', 'kovacs', 'kovacsne', 'kocsmaros'].filter(id => K.fig[id]).map(id => [id, { lenyeges: !!K.fig[id].obj.userData.lenyeges, hp: Er?.hp(K.fig[id].obj) }]));
        const olheto = ['gyari0', 'gyaszolo0'].filter(id => K.fig[id]).map(id => !Er._lenyeges(Er._F(K.fig[id].obj)));
        return { olheto, lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, valasz: H.valasz, kudarc: H.kudarc, ujra: H.ujra || 0, kesz: !!H.kesz, cimke: H.cimke, szam: H.szam || null,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null, fuzetNyitva: !!K.fuzetNyitva, fuzetLatszik: q('.h1-fuzet').classList.contains('be'),
          cetliLatszik: q('.h1-cetli').classList.contains('be'), dontesLatszik: q('.tt-valasz').classList.contains('be'), zarasLatszik: q('.h1-zaras').classList.contains('be'),
          zarasSzoveg: q('.h1-zaras').classList.contains('be') ? q('.h1-zaras').innerText : null, kartya: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          fig: Object.keys(K.fig), harcos: K.harcos.size, harc: H.fazis === 'harc' ? { t: kerek(K.harcT), gyariKi: K.gyariKi || 0, aktiv: !!K.vk?.allapot?.().aktiv, bark: K.bark || 0 } : H.harc || null,
          nyom: !!H.nyom, liter: H.liter, demiNalad: K._demizsonNalad(), kezben: J.kezek?.targyId || null, koJatekos: H.koJatekos || 0, lacikaUtve: !!H.lacikaUtve, lenyeges, gyerekKozel: gyerek,
          hk: hk ? { x: kerek(hk.x), z: kerek(hk.z), seb: kerek(hk.seb), ai: !!hk.ai, tav: kerek(K.hkTav ?? -1), kozelT: kerek(K.kozelT || 0, 2), uS: kerek(K.uS || 0), L: K.ut ? kerek(K.ut.L) : null } : null,
          jarmu: J.jarmuvek?.vezet?.id || null, utoleres: H.utoleres || null, tabla: K.kellek.tabla?.userData.db || 0, nagyapa: !!K.kellek.nagyapa, koporso: K._koporso() ? { vis: K._koporso().visible, y: kerek(K._koporso().position.y, 2) } : null,
          ido: J.E.state.ido.szoveg, idoSzorzo: K.E.s.idoSzorzo, tutAktiv: !!K.TS.tut?.aktiv, tutLepes: K.T.tut.akt?.id || null };
      },
    };
  }
}
