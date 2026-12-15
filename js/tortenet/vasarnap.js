// Kisüsti — v9 MAX (TERV-MAX.md M1e, TERV-v9 3. pont): „Egy hét”, a hetedik nap, a VASÁRNAP („Elévülés”), a zárónap.
// A forgatókönyv gépi formája a data/het_vasarnap.js; ez a motorja, a kedd.js mintájára (lépésgép, átvezetők, figura-díszlet,
// döntés, HUD-cél és jelölő, cetli, kudarc + R, napzárás, tempónapló), és ami a zárónaphoz kell: üldözés (a saját sofőr-AI-val),
// három befejezés játszható csúcsponttal, záró átvezetők több helyszínen, a hét zárókártyája, stáblista.
//
// Folyam (K_VASARNAP): a Szélső tanya, hajnal (ATV_REJTEK) → a hét nyomai (öt nyom; ami egy korábbi napon nem lett meg,
// az hiányzik) → Lajos emberei (verekedés, vagy menekülés autóval: a platós üldöz) → a híd (ATV_HID, D_ERNO: fizetsz, vagy
// leütöd Ernőt, és a csomagtartóba kerül) → a döntés a híd közepén (ATV_DONTES, D_VEGE) → a befejezés:
//   sajto: üldözés a Kisvárosba (a platós a nyomodban), a Hírlap ajtaja (ATV_SZERK), letartóztatás → ATV_VEG_SAJTO
//   ur:    a Hivatal (ATV_LAJOS, D_LAJOS: Lajos önként jön, vagy leütöd a testőröket) → a stég (ATV_STEG): Ernő rád jön,
//          Lajos menekül a Ladához (ha eléri: kudarc), az evező a stégen → a testek a holtágba (E) → ATV_VEG_UR
//   tuz:   benzin és gyufa: a Hivatal, a Gyári raktára, nagyapa pajtája (E nyomva: öntöd; a végén lángra kap) → a csónak
//          Dzseniferrel (E) → ATV_VEG_TUZ (köd)
// → a hét zárókártyája (a befejezés, a napok címkéi, halottak, kiütöttek, pénz, a falu neve rólad) → stáblista → szabad játék.
//
// Állapot: E.s.tortenet.vasarnap (a mentéssel megy). A díszlet nem mentett: betöltéskor a futó lépés elejére áll vissza
// (a döntés előtti mentés a döntésnél folytatódik — a próba így viszi végig mindhárom befejezést).
// Kemény határok: gyerek a harcok és a tüzek közelében nincs (rejtve); szexuális tartalom nincs; a történeti szereplők
// (Ernő, Lajos) a stégig lényegesek (kiüthetők, nem ölhetők), a stégen a befejezés (b) dönt róluk.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi, easeInOut, easeOut } from './kozos.js';
import { NAPOK } from '../../data/het.js';
import { SZEREPLOK_VASARNAP as VSZ, CETLI_VASARNAP, H7, K_VASARNAP, NYOMOK, NYOM_HIANY, ATV_REJTEK, ATV_VADASZOK, ATV_VADASZOK_AG, VADASZ_SOROK,
  VADASZ_MENEKUL, VADASZ_VEGE, ATV_HID, D_ERNO, HID_SOROK, HID_VEGE, ATV_DONTES, D_VEGE, SAJTO_SMS, SAJTO_SOROK, ATV_SZERK, ATV_VEG_SAJTO,
  ATV_LAJOS, D_LAJOS, LAJOS_SOROK, LAJOS_VEGE, ERNO_HIVAS, ATV_STEG, STEG_SOROK, STEG_EVEZO, STEG_VIZ, ATV_VEG_UR, TUZ_SMS, TUZ_CELOK, TUZ_KANNA,
  ATV_VEG_TUZ, ZARAS_VASARNAP, STABLISTA } from '../../data/het_vasarnap.js';
import { KIOSZTAS } from '../szereplok/kiosztas.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { regisztral } from '../kezek/targyak.js';
import { Jarmu, jarmuUtkozes } from '../jarmu.js';
import { BELTER_HAZAK, hazbol, belterBent } from '../vilag/belter/regiszter.js';
import { betoltPH, ph } from '../vilag/polyhaven.js';
import { prop } from '../vilag/betolto.js';
import * as KL from './vasarnapKellek.js';

const Q = new URLSearchParams(location.search);
const LI = id => K_VASARNAP.lepesek.findIndex(l => l.id === id);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const rnd = (a, b) => a + Math.random() * (b - a);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));
const kl = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
const FT = n => Math.round(n).toLocaleString('hu-HU').replace(/\s/g, ' ');
const _v = new THREE.Vector3();
const CIM = 'Vasárnap · Elévülés';
const NAPSOR = ['hetfo', 'kedd', 'szerda', 'csutortok', 'pentek', 'szombat', 'vasarnap'];
/** A beszélők megjelenítendő neve. */
const NEV = Object.fromEntries([...Object.entries(VSZ).map(([k, v]) => [k, v.nev]), ['cetli', null], ['jatekos_belso', null]]);
/** Akik a stégig nem ölhetők (KO igen). A stégen (befejezés b) Ernő, Lajos és Tóni ölhető. */
const LENYEGES = ['dzsenifer', 'lajos', 'erno', 'szerkeszto', 'kapitany', 'kovacs', 'kovacsne', 'jegyzo'];
/** A befejezések első lépése. */
const AG_ELSO = { sajto: 'sajto_uldozes', ur: 'ur_hivatal', tuz: 'tuz_gyujt' };

function figuraSpec(id, J) {
  const munkas = (seed, szinek, o = {}) => { const M = V5_TIPUS.munkas; return { ...M, seed, valtozo: false, ...o, szinek: { ...M.szinek, ...szinek } }; };
  switch (id) {
    case 'dzsenifer': return V5_TIPUS.tancosno ? { ...V5_TIPUS.tancosno, seed: 707, valtozo: false }
      : { nem: 'n', kor: 'kozep', alkat: 'vekony', ruha: 'polo', haj: 'barna_hosszu', seed: 707, nev: 'Dzsenifer', szinek: { felso: 0x7a1a2a, also: 0x1c1c24, haj: 0x5a2416 } };
    case 'lajos': return KIOSZTAS.lajos;
    case 'erno': return KIOSZTAS.erno;
    case 'toni': return { ...V5_TIPUS.penzugyor, seed: 902, valtozo: false, alkat: 'testes', bajusz: null };
    case 'gyari1': return munkas(612, { felso: 0x8a1a12, also: 0x24262c, haj: 0x1a1612 }, { alkat: 'testes', haj: 'rovid' });
    case 'gyari2': return munkas(613, { felso: 0x8a1a12, also: 0x2a2a30, haj: 0x3a2a1a }, { alkat: 'atlag' });
    case 'csabi': { const M = V5_TIPUS.munkas; return { ...M, seed: 333, valtozo: false, kalap: 'baseball', szinek: { ...M.szinek, felso: 0x2b3a55, also: 0x23262c, kalap: 0x2b3a55, kalap2: 0x1e2a40, haj: 0x4a3222 } }; }
    case 'testor1': return munkas(711, { felso: 0x16161a, also: 0x1a1a1e, haj: 0x1a1612 }, { alkat: 'testes', haj: 'rovid' });
    case 'testor2': return munkas(712, { felso: 0x1a1a20, also: 0x1a1a1e, haj: 0x2a1a12 }, { alkat: 'testes', haj: 'rovid' });
    case 'szerkeszto': return { nem: 'n', kor: 'idos', alkat: 'vekony', ruha: 'kosztum', haj: 'konty', szemuveg: true, seed: 515, nev: 'Edit', szinek: { felso: 0x3a3a4a, also: 0x2a2a32, haj: 0x8a8a88 } };
    case 'kapitany': return { ...V5_TIPUS.rendor, seed: 818, valtozo: false };
    case 'jegyzo': return { nem: 'n', kor: 'kozep', alkat: 'atlag', ruha: 'kosztum', haj: 'felhosszu', seed: 919, szinek: { felso: 0x6a2a4a, also: 0x2a2a32, haj: 0x3a2214 } };
    case 'kovacs': return KIOSZTAS.kovacs;
    case 'kovacsne': return KIOSZTAS.kovacsne;
    case 'jatekos': return J?.jatekos?.figura?.sz?.spec || J?.jatekos?.figura?.spec || J?.jatekos?.testSpec || { nem: 'f', kor: 'kozep', alkat: 'atlag', seed: 4242, nev: 'jatekos' };
    case 'falusi1': return { ...V5_TIPUS.bacsi_macko, seed: 1201, valtozo: false };
    case 'falusi2': return { ...V5_TIPUS.kocsmaros, seed: 1202, valtozo: false };
    case 'falusi3': return { ...V5_TIPUS.neni_macko, seed: 1203, valtozo: false };
  }
  return V5_TIPUS.munkas;
}

// ================================================================ sofőr: a nyomodban (morzsa-követés)
/** A jármű a célpont (a játékos) nyomvonalán megy: morzsákat ejt 4 m-enként, a pure pursuit a nyomvonal előtti pontjára
 *  kormányoz; elakadva előrébb ugrik a nyomvonalon (a célponttól ≥ 35 m-re, hogy ne a szeme előtt). */
class Sofor {
  constructor(J, v, o = {}) { this.J = J; this.v = v; this.morzsa = []; this.elakad = 0; this.o = { seb: H7.uldozes.seb, ...o }; }
  lep(dt, cel, celSeb = null) {
    const v = this.v, U = H7.uldozes, M = this.morzsa;
    const ut = M.at(-1); if (!ut || Math.hypot(ut[0] - cel.x, ut[1] - cel.z) > U.morzsa) { M.push([cel.x, cel.z]); if (M.length > 600) M.shift(); }
    while (M.length > 1 && Math.hypot(M[0][0] - v.x, M[0][1] - v.z) < 6) M.shift();
    const seb = Math.max(0, v.seb || 0), elore = 7 + seb * 0.5;
    let tx = cel.x, tz = cel.z;
    for (const m of M) if (Math.hypot(m[0] - v.x, m[1] - v.z) > elore) { tx = m[0]; tz = m[1]; break; }
    const d = szog(Math.atan2(tx - v.x, tz - v.z) - v.yaw), dc = Math.hypot(cel.x - v.x, cel.z - v.z);
    let cs = (celSeb ?? this.o.seb) * (1 - 0.5 * Math.min(1, Math.abs(d) / 1.1));
    if (dc < 14) cs = Math.min(cs, Math.max(6, (cel.seb || 0) + dc * 0.6));
    v.update(dt, { gaz: kl((cs - seb) * 0.5), korm: kl(d * 2.4), kezifek: false });
    v.lodAllit(this.J.camera.position, true);
    if (seb < 1.0 && dc > 9) this.elakad += dt; else this.elakad = 0;
    if (this.elakad > U.elakadMp && M.length > 3) {
      this.elakad = 0;
      let i = M.length - 1; while (i > 0 && Math.hypot(M[i][0] - cel.x, M[i][1] - cel.z) < 35) i--;
      const a = M[Math.max(0, i - 1)], b = M[Math.min(M.length - 1, i + 1)] || [cel.x, cel.z];
      Sofor.allit(v, a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]));
      M.splice(0, Math.max(0, i - 1));
    }
    return dc;
  }
  /** Odébb ugrik a jármű (álló helyzetben). */
  static allit(v, x, z, yaw) { v.x = x; v.z = z; v.yaw = yaw; v.vx = v.vz = v.w = 0; v.seb = 0; v.korm = 0; v.talajra(0); v.allit(0); }
  /** Egyenes célpontra menés (forgatókönyv: a kocsi beáll a kapuba). true, ha odaért. */
  static odamegy(J, v, dt, x, z, seb = 9) {
    const d = Math.hypot(x - v.x, z - v.z), a = szog(Math.atan2(x - v.x, z - v.z) - v.yaw), s = Math.max(0, v.seb || 0);
    const cs = d < 2.5 ? 0 : Math.min(seb, d * 0.9);
    v.update(dt, { gaz: kl((cs - s) * 0.6), korm: kl(a * 2.2), kezifek: d < 2.5 });
    v.lodAllit(J.camera.position, true);
    return d < 2.5 && s < 1.2;
  }
}

export class Vasarnap {
  constructor(J, T) {
    this.J = J; this.T = T; this.id = 'vasarnap';
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); return ind(d, o); }; }
    this.fig = {}; this.harcos = new Set(); this.kellek = {}; this.jarmu = {}; this.anim = []; this.naplo = []; this.ora = 0; this.belepve = -1; this.rejtett = [];
    this.idoz = []; this.kulcs = {}; this.tuzek = {}; this.fokusz = null;
    this.auto = !J.TEST || Q.has('hetfo') || Q.has('vasarnap');
    this._eszkoz();
    this._dom();
    betoltPH(['wooden_crate_01', 'wooden_crate_02', 'Barrel_01', 'metal_jerrycan', 'propane_tank']).catch(() => {});
    addEventListener('keydown', e => this._billentyu(e), true);
    addEventListener('keyup', e => { if (e.code === 'Space') this.stabTart = null; }, true);
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes' && this.dontesD) this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.vasarnap || null; }
  get L() { const H = this.H; return H && !H.kesz ? K_VASARNAP.lepesek[H.lepes] || null : null; }
  aktiv() { return !!this.H && !this.H.kesz; }
  /** Az evező a kezek tárgyai közt és a közelharc-eszközök közt (a stégen). */
  _eszkoz() {
    regisztral('evezo', { nev: 'Evező', poz: 'nyel', epit: KL.evezoKezben, kez: { poz: [0.26, -0.3, -0.46], rot: [0.35, 0.3, -0.55] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 1.5] }, hasznal: 'suhint' });
    this.J.eroszak?.kozelharcEszkoz('evezo', H7.evezo);
  }
  /** A saját DOM: a zárókártya (a hét összesítése) és a stáblista, a #tt gyökérben; a stílus is itt. */
  _dom() {
    const R = q('.tt-sor')?.parentElement; if (!R || R.querySelector('.v7-zaras')) return;
    R.insertAdjacentHTML('beforeend', `
      <div class="v7-zaras"><small></small><b></b><p class="itelet"></p><table class="het"></table><p class="szam"></p><p class="nev"></p><p class="kov"></p></div>
      <div class="v7-stab"><div class="v7-stab-g"></div><span class="v7-stab-sugo">Átugrás: tartsd lenyomva <kbd>Space</kbd></span></div>`);
    const st = document.createElement('style'); st.textContent = `
      #tt .v7-zaras { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
        background: radial-gradient(ellipse at center, rgba(16,11,8,.93) 0%, rgba(8,5,4,.97) 60%, rgba(4,3,2,.99) 100%); color: #efe4cc; opacity: 0; pointer-events: none; transition: opacity 1.4s; z-index: 40;
        text-shadow: 0 1px 10px rgba(0,0,0,.75); }
      #tt .v7-zaras.be { opacity: 1; pointer-events: auto; }
      #tt .v7-zaras small { font: 700 13px/1.6 system-ui, sans-serif; letter-spacing: .34em; color: #e8a54a; }
      #tt .v7-zaras b { font: 400 clamp(34px, 4.4vw, 64px)/1.1 Georgia, serif; margin: 6px 0 4px; }
      #tt .v7-zaras .itelet { font: italic 400 clamp(16px, 1.4vw, 21px)/1.45 Georgia, serif; max-width: 760px; margin: 6px 24px 14px; color: #e9dcc4; }
      #tt .v7-zaras table.het { border-collapse: collapse; margin: 6px 0 10px; font: 400 15px/1.5 Georgia, serif; }
      #tt .v7-zaras table.het td { padding: 2px 14px; border-bottom: 1px solid rgba(232,165,74,.18); }
      #tt .v7-zaras table.het td:first-child { text-align: right; color: #cdbfa4; }
      #tt .v7-zaras table.het td.bekes { color: #9cc58a; } #tt .v7-zaras table.het td.veres { color: #e0573f; } #tt .v7-zaras table.het td.vegyes { color: #e8c24a; }
      #tt .v7-zaras .szam { font: 600 14px/1.6 system-ui, sans-serif; letter-spacing: .06em; color: #d8cbb0; }
      #tt .v7-zaras .nev { font: italic 400 clamp(18px, 1.7vw, 26px)/1.4 Georgia, serif; color: #f4e2b8; margin: 8px 0 18px; }
      #tt .v7-zaras .kov { font: 600 12px/1.6 system-ui, sans-serif; letter-spacing: .2em; color: #a8987a; text-transform: uppercase; }
      #tt .v7-stab { position: absolute; inset: 0; overflow: hidden; opacity: 0; pointer-events: none; transition: opacity 1.2s; z-index: 41;
        background: linear-gradient(90deg, rgba(4,3,2,.92) 0%, rgba(4,3,2,.78) 50%, rgba(4,3,2,.92) 100%); }
      #tt .v7-stab.be { opacity: 1; }
      #tt .v7-stab-g { position: absolute; left: 0; right: 0; top: 100%; text-align: center; color: #efe4cc; will-change: transform; }
      #tt .v7-stab-g .nagy { font: 400 clamp(30px, 3.4vw, 50px)/1.3 Georgia, serif; letter-spacing: .18em; margin: 18px 0 4px; }
      #tt .v7-stab-g .cim { font: 400 clamp(56px, 7vw, 108px)/1.05 Georgia, serif; letter-spacing: .06em; color: #f4e2b8; margin-top: 10px; }
      #tt .v7-stab-g .kis { font: italic 400 clamp(15px, 1.25vw, 19px)/1.5 Georgia, serif; color: #cdbfa4; max-width: 720px; margin: 4px auto; }
      #tt .v7-stab-g .fej { font: 700 12px/1.6 system-ui, sans-serif; letter-spacing: .34em; text-transform: uppercase; color: #e8a54a; margin: 34px 0 8px; }
      #tt .v7-stab-g .sor { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; font: 400 clamp(15px, 1.2vw, 18px)/1.65 Georgia, serif; }
      #tt .v7-stab-g .sor span:first-child { text-align: right; color: #d8cbb0; } #tt .v7-stab-g .sor span:last-child { text-align: left; color: #f1e6cf; font-style: italic; }
      #tt .v7-stab-g .ures { height: 64px; }
      #tt .v7-stab-sugo { position: absolute; right: 22px; bottom: 18px; font: 500 12px system-ui, sans-serif; color: rgba(239,228,204,.55); }
      #tt .v7-stab-sugo kbd { border: 1px solid rgba(239,228,204,.4); border-radius: 3px; padding: 0 4px; }`;
    document.head.appendChild(st);
    const g = R.querySelector('.v7-stab-g');
    for (const s of STABLISTA) {
      const d = document.createElement('div'); d.className = s.t;
      if (s.t === 'sor') { const a = document.createElement('span'), b = document.createElement('span'); a.textContent = s.a; b.textContent = s.b; d.append(a, b); }
      else if (s.s) d.textContent = s.s;
      g.appendChild(d);
    }
  }

  // ================================================================ indítás, betöltés
  /** A Szombat zárókártyája után (index.js): vasárnap hajnal, a Szélső tanya. */
  indit(o = {}) {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    TS.vasarnap = { v: 1, lepes: 0, fazis: null, pont: { dontes: null }, nyom: {}, vadasz: null, erno: null, ernoCsomag: false, befejezes: null, lajos: null,
      viz: {}, tuz: {}, kudarc: null, ujra: 0, cimke: null, kesz: false, nap: null, hatarPerc: null, stab: false };
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this.idoT = 0; this._napl('indul', true);
    J.kezek?.kezbe(null);
    this._nyomAlap();
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + 1440 + H7.ido.kezd * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      TS.vasarnap.nap = E.day();
      E.s.idoSzorzo = H7.ido.szorzo;
    };
    if (o.idoNelkul) { TS.vasarnap.nap = E.day(); E.s.idoSzorzo = H7.ido.szorzo; return true; }
    J.fade ? J.fade(megy, 0.9) : megy();
    return true;
  }
  /** A hét nyomai: a korábbi napok állapotából (ha egy nap nyoma kifejezetten hiányzik: false; ha nincs adat: megvan). */
  _nyomAlap() {
    const H = this.H, TS = this.TS;
    for (const n of NYOMOK) {
      const N = TS?.[n.nap];
      const hiany = N && (N.nyom === false || N.nyomok?.[n.id] === false || (n.nap === 'hetfo' && N.nyom === false));
      H.nyom[n.id] = hiany ? false : null;   // null: a rejtekben vár; true: nálad; false: hiányzik
    }
  }
  ujraKot() {
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    q('.v7-zaras')?.classList.remove('be');
    const H = this.H; if (!H || H.kesz) { if (this._sajatHud) this._hudKi(); return; }
    H.kudarc = null;
    const L = this.L?.id;
    // a lépés elejére (a már eldőlt ág megmarad)
    if (L === 'ebredes') H.fazis = null;
    if (L === 'vadaszok') { H.fazis = null; H.vadasz = null; }
    if (L === 'hid') { H.fazis = null; if (H.erno !== 'fizet' || !H.ernoFizetve) H.erno = null; }
    if (L === 'dontes') { H.fazis = null; H.befejezes = null; H.pont.dontes = null; }
    if (L === 'sajto_atadas' || L === 'sajto_uldozes') { H.lepes = LI('sajto_uldozes'); H.fazis = null; }
    if (L === 'ur_hivatal') { H.fazis = null; if (H.lajos === 'leut' && !H.lajosCsomag) H.lajos = null; }
    if (L === 'ur_steg' || L === 'ur_viz') { H.lepes = LI('ur_steg'); H.fazis = null; H.viz = {}; }
    if (L === 'tuz_gyujt' || L === 'tuz_csonak') H.fazis = null;
    if (L === 'vege') { H.fazis = H.fazis === 'zaras' ? 'zarasUjra' : null; }
  }
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    for (const f of Object.values(this.fig)) f.torol();
    this.fig = {}; this.harcos.clear(); this.kulcs = {};
    for (const [k, o] of Object.entries(this.kellek)) { if (o?.userData?.torol) o.userData.torol(); else if (o?.torol) o.torol(); else o?.removeFromParent?.(); delete this.kellek[k]; }
    for (const [k, v] of Object.entries(this.jarmu)) { this._jarmuTorol(v); delete this.jarmu[k]; }
    for (const [k, t] of Object.entries(this.tuzek)) { t.obj.userData.torol(); t.hang?.stop?.(0.3); delete this.tuzek[k]; }
    this.anim = []; this.idoz = []; this.sofor = null; this.fokusz = null;
    this._tanuVissza(); this._gyerekVissza(); this._kodVissza();
    q('.tt-valasz').classList.remove('be'); sorKi();
    this._kartyaKi();
    if (J.kezek?.targyId === 'evezo') J.kezek.kezbe(null);
    this.szirenaH?.stop?.(0.3); this.szirenaH = null;
  }

  // ================================================================ léptetés
  step(dt) {
    const J = this.J, H = this.H;
    this._stabLep(dt);
    const fut = !!H && !H.kesz;
    if (this._v8Rejt !== fut) { this._v8Rejt = fut; if (fut) document.body.classList.add('v9-nap'); }
    if (!H || H.kesz) { if (this._sajatHud) { this._hudKi(); this._sajatHud = false; document.body.classList.remove('v9-nap'); } return; }
    this._sajatHud = true;
    if (J.mod !== 'jatek') return;
    this.ora += dt;
    if (this.kartyaIg != null && this.ora > this.kartyaIg) { this.kartyaIg = null; this._kartyaKi(); }
    for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.f(u, dt); if (u >= 1) { this.anim.splice(i, 1); a.kesz?.(); } }
    for (const f of Object.values(this.fig)) { if (this.harcos.has(f)) f.sz.update(dt); else f.update(dt); }
    for (const o of Object.values(this.kellek)) o?.userData?.update?.(dt);
    for (const t of Object.values(this.tuzek)) t.obj.userData.update(dt);
    this._jarmuLep(dt);
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    if (this.atv.fut) { this.atv.lep(dt); this._fokuszLep(); this._hudKi(); this._gyerekRejt(dt); return; }
    this.idoT = (this.idoT || 0) + dt;
    for (let i = this.idoz.length - 1; i >= 0; i--) if (this.idoz[i].t <= this.idoT) { const x = this.idoz.splice(i, 1)[0]; x.f(); }
    this.E.s.idoSzorzo = H7.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    switch (L.id) {
      case 'ebredes': break;
      case 'nyomok': this._nyomok(dt); break;
      case 'vadaszok': this._vadaszok(dt); break;
      case 'hid': this._hid(dt); break;
      case 'dontes': break;
      case 'sajto_uldozes': this._sajtoUldozes(dt); break;
      case 'sajto_atadas': break;
      case 'ur_hivatal': this._urHivatal(dt); break;
      case 'ur_steg': this._urSteg(dt); break;
      case 'ur_viz': this._urViz(dt); break;
      case 'tuz_gyujt': this._tuzGyujt(dt); break;
      case 'tuz_csonak': this._tuzCsonak(dt); break;
      case 'vege': if (H.fazis === 'zaras' && q('.v7-zaras').classList.contains('be')) J.zarolva = true; break;
    }
    this._gyerekRejt(dt);
    this._hud();
    this._cetliHud();
  }
  _sorozat(sorok, kesz) {
    let t = 0.2;
    for (const s of sorok) { const tt = t; this._utan(tt, () => this._mondS(s)); t += (s.mp || 3.6) + 0.25; }
    if (kesz) this._utan(t, kesz);
    return t;
  }
  _utan(mp, f) { this.idoz.push({ t: (this.idoT || 0) + mp, f }); }
  _kov() {
    const H = this.H; H.lepes++; H.fazis = null; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
    this._napl('lepes:' + (K_VASARNAP.lepesek[H.lepes]?.id || 'vege'), true);
  }
  _ugrik(id) { const H = this.H; H.lepes = LI(id); H.fazis = null; this.belepve = -1; this._napl('lepes:' + id, true); }
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    switch (id) {
      case 'ebredes': this._ebredesBe(); break;
      case 'nyomok': this._rejtek(); this._cetliMutat(6); break;
      case 'vadaszok': this._vadaszokBe(); break;
      case 'hid': this._hidBe(); break;
      case 'dontes': this._dontesBe(); break;
      case 'sajto_uldozes': this._sajtoBe(); break;
      case 'sajto_atadas': this._szerkAtv(); break;
      case 'ur_hivatal': this._urHivatalBe(); break;
      case 'ur_steg': this._urStegBe(); break;
      case 'ur_viz': this._cetliMutat(0); break;
      case 'tuz_gyujt': this._tuzBe(); break;
      case 'tuz_csonak': this._csonakBe(); break;
      case 'vege': if (this.H.fazis !== 'zaras') this.zaras(); else if (this.H.fazis === 'zarasUjra') { this.H.fazis = null; this.zaras(); } break;
    }
  }

  // ================================================================ keretek (horgony + irány), figurák, kellékek
  _keret(id) {
    const a = this.J.V.anchors?.['vasarnap:' + id] || this.J.V.anchors?.[id];
    const tart = { rejtek: [-876, 306.5, 0], kapu: [-886.5, 290, Math.PI], kazal: [-874, 315, 0], kut: [-893, 312, 0], hid: [370, 16.5, Math.PI / 2], szerk: [508, 246.9, 0],
      steg: [258.6, -690, Math.PI / 2], stegVeg: [272.9, -690, 0], csonak: [269, -687.6, Math.PI / 2 + 0.1], parkolo: [238, -688, 0], hivatal: [559.5, 278, -Math.PI / 2] }[id] || [0, 0, 0];
    return a ? { x: a.position.x, z: a.position.z, y: a.position.y, ry: a.userData?.ry ?? tart[2] } : { x: tart[0], z: tart[1], y: this.J.V.talaj(tart[0], tart[1]), ry: tart[2] };
  }
  /** Keret-helyi (x, z) → világ (a THREE Object3D forgatásával: helyi x → (cos ry, −sin ry), helyi z → (sin ry, cos ry)). */
  _w(F, x, z) { const c = Math.cos(F.ry), s = Math.sin(F.ry); return [F.x + x * c + z * s, F.z - x * s + z * c]; }
  _relDef(def, F, takarR = 30) {
    return { ...def, kamera: def.kamera?.map(k => { const [px, pz] = this._w(F, k.pos[0], k.pos[2]), [nx, nz] = this._w(F, k.nez[0], k.nez[2]); return { ...k, pos: [px, k.pos[1], pz], nez: [nx, k.nez[1], nz] }; }),
      sorok: (def.sorok || []).map(s => ({ ...s, ki: NEV[s.ki] ?? null, id: s.ki })), takar: { pos: [F.x, F.z], r: takarR } };
  }
  _talaj(x, z) { return this.J.V.talaj(x, z); }
  _szabad(x, z) { return this.T.hetfo._szabad(x, z); }
  _uj(id, spec, x, z, ry, o = {}) {
    this.fig[id]?.torol();
    if (!o.pontos) [x, z] = this._szabad(x, z);
    const f = new Figura(this.J, spec, x, z, ry);
    f.obj.name = 'vasarnap:' + id; f.obj.userData.cim = NEV[id] || VSZ[id]?.nev || id; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    if (o.y != null) f.obj.position.y = o.y;
    this.fig[id] = f; this.atv.sajat(f.obj);
    const Er = this.J.eroszak;
    if (Er) { Er.lenyeges(f.obj, o.lenyeges ?? LENYEGES.includes(id)); const F = Er._F(f.obj); if (F) this.kulcs[id] = Er.kulcsa(F); }
    if (o.sebezhetetlen) f.obj.userData.sebezhetetlen = true;
    this.J.csiny?.lakok?.frissit?.();
    f.sz.mixer?.update(Math.random() * 2);
    return f;
  }
  _figTorol(id) { const f = this.fig[id]; if (f) { this.harcos.delete(f); f.torol(); delete this.fig[id]; } }
  _kellek(nev, o, x, z, y = 0, ry = 0, abs = false) { this.kellek[nev]?.userData?.torol ? this.kellek[nev].userData.torol() : this.kellek[nev]?.removeFromParent?.(); o.position.set(x, abs ? y : this._talaj(x, z) + y, z); o.rotation.y = ry; this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); return o; }
  _kellekTorol(nev) { const o = this.kellek[nev]; if (!o) return; if (o.userData?.torol) o.userData.torol(); else o.removeFromParent(); delete this.kellek[nev]; }
  _jarmuUj(nev, tipus, x, z, yaw, szin = null) {
    if (this.jarmu[nev]) this._jarmuTorol(this.jarmu[nev]);
    const v = new Jarmu(this.J.V, this.J.scene, tipus, x, z, yaw); v.parkol = true;
    if (szin != null) { const f = v.m?.festek; if (f?.isMaterial && f.color) f.color.setHex(szin); else v.test?.traverse(o => { if (o.isMesh && o.material?.name === 'festek') o.material.color?.setHex(szin); }); }
    this.J.G?.kontakt(v.obj, v.tipus === 'auto' ? 1.05 : 0.35, v.tipus === 'auto' ? 2.1 : 0.95);
    this.jarmu[nev] = v; this.atv.sajat(v.obj); v.obj.name = 'vasarnap:jarmu:' + nev;
    v.lodAllit(this.J.camera.position, true);
    return v;
  }
  _jarmuTorol(v) { if (!v) return; try { this.J.G?.kontaktTorol(v.obj); } catch (e) { /* */ } v.obj.removeFromParent(); }
  /** A saját járművek léptetése: a sofőr (üldözés), a forgatókönyv (beállás), a parkolók. */
  _jarmuLep(dt) {
    const J = this.J;
    for (const [nev, v] of Object.entries(this.jarmu)) {
      if (v === this.sofor?.v || v._script) continue;
      v.update(dt, null); v.lodAllit(J.camera.position, false);
    }
    const s = this._script; if (s && this.jarmu[s.nev]) { const v = this.jarmu[s.nev]; v._script = true; if (Sofor.odamegy(J, v, dt, s.x, s.z, s.seb)) { v._script = false; this._script = null; s.kesz?.(); } }
    // a játékos járműve ütközik a saját járműveinkkel (a vezetett jármű a kezelőé)
    // a ráhajtás-kudarc csak a kettőtök ütközését nézi (a platós fának/falnak ütközése a saját `utes`-ét is állítja)
    const vez = J.jarmuvek?.vezet; this.rammU = 0; if (vez) for (const v of Object.values(this.jarmu)) { v.utes = 0; jarmuUtkozes([vez, v]); if (v === this.jarmu.gyari) this.rammU = v.utes || 0; }
  }
  _beszelo(nev) { const id = Object.keys(NEV).find(k => NEV[k] === nev || k === nev); return id ? this.fig[id] || null : null; }
  _beszel(nev, anim, be) { const f = this._beszelo(nev); if (!f || !f.obj.parent || this.harcos.has(f)) return; if (be) f.nez(this.J.camera); else f.nez(null); if (f.alapKlip === 'guggol') return;   // térdelve beszél (a beszéd-klip felállítaná)
    if (f.ul && be) { f.sz.anim('ul_beszel', { utana: 'ul_beszel' }); return; } if (f.ul) { f.sz.anim('ul'); return; } f.beszel(be, anim); }
  /** Egy sor (adatfájl-objektum): felirat, a beszélő figurája beszél. */
  _mondS(s, kesl = 0) {
    const mp = s.mp || Math.max(3.2, Math.min(6.5, 1.6 + s.szoveg.length * 0.055));
    const f = () => { sor(NEV[s.ki] ?? null, s.szoveg, mp); this._beszel(s.ki, s.anim || null, true); this._utan(mp - 0.4, () => this._beszel(s.ki, null, false)); this._napl('sor:' + (s.id || s.ki)); };
    kesl ? this._utan(kesl, f) : f();
    return mp;
  }
  _mond(id, szoveg, mp = 3.6, kesl = 0) { return this._mondS({ ki: id, szoveg, mp }, kesl); }
  _sms(ki, szoveg) { try { this.E._sms('vasarnap', ki, szoveg); } catch (x) { /* */ } this.J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms', true); }
  _jatekosHely(x, z, tx, tz, ty = 1.4) { this.T.hetfo._nez(x, z, tx, tz, ty); }
  /** A játékos járműve (a kombi, ha nincs: bármelyik nem bicikli) a megadott helyre; beszall: a játékos is bele. */
  _jatekosJarmu(x, z, yaw, beszall = false) {
    const JM = this.J.jarmuvek; if (!JM) return null;
    const v = JM.lista.find(x => x.id === 'kombi') || JM.lista.find(x => x.id !== 'bicikli' && x.id !== 'halottas'); if (!v) return null;
    if (JM.vezet) JM.kiszall(true);
    Sofor.allit(v, x, z, yaw); v._lerakva = false;
    if (beszall) JM.beszall(v.id, true);
    return v;
  }
  /** Átvezető alatt a figurák a kamerára néznek, ha beszélnek (a fókusz-pont); itt csak a takarás-frissítés. */
  _fokuszLep() {}
  _verIndit(ids, o = {}) {
    const J = this.J, Er = J.eroszak; if (!Er) return null;
    try { this.vk?.vege(); } catch (e) { /* */ }
    J.csiny?.lakok?.frissit?.();
    const A = ids.map(id => this.fig[id]).filter(f => f && f.obj.parent);
    for (const f of A) { f.seta = null; f.nez(null); }
    this.vk = Er.verekedes(A.map(f => f.obj), { jatekos: true, egymas: false, csapatok: [A.map(f => f.obj)], frissit: false, kovetkezmeny: false, sebzes: o.sebzes ?? 0.6 });
    for (const f of A) this.harcos.add(f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id); if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    this.harcT = 0; this.sorT = 2.5; this.sorUtolso = []; this.bark = 0;
    this._tanuKi();
    this._napl('harc+', true);
    return this.vk;
  }
  _verVege() { try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; this._napl('harc-', true); }
  _hp(id, n) { const Er = this.J.eroszak, f = this.fig[id]; if (!Er || !f) return; const F = Er._F(f.obj); if (!F) return; const S = Er._A(F); if (S.ki === 'halott') return; S.hp = S.max = n; S.ki = null; }
  _le(id) { const f = this.fig[id]; if (!f) return this.kulcs[id] ? true : true; const h = this.J.eroszak?.hp(f.obj); return !f.obj.parent || (h && (h.ki === 'ko' || h.ki === 'halott')); }
  _halott(id) { const k = this.kulcs[id]; return !!(k && this.J.emlekezet?.halott(k)); }
  _all(f) { const h = this.J.eroszak?.hp(f.obj); return !!f.obj.parent && (!h || !h.ki || h.ki === 'tantorog' || h.ki === 'felall'); }
  _barkLep(dt, SOROK) {
    this.sorT -= dt; if (this.sorT > 0) return;
    this.sorT = rnd(4, 7);
    const jo = SOROK.filter(s => !this.sorUtolso.includes(s.id) && (s.ki === 'dzsenifer' ? !!this.fig.dzsenifer : this.fig[s.ki] && this._all(this.fig[s.ki])));
    const s = jo[(Math.random() * jo.length) | 0];
    if (s) { sor(NEV[s.ki], s.szoveg, 3.2); this.sorUtolso.push(s.id); if (this.sorUtolso.length > 3) this.sorUtolso.shift(); this.bark++; }
  }
  _tanuKi() { const Er = this.J.eroszak; if (!Er || this._tanu0) return; this._tanu0 = Er._tanuk; Er._tanuk = () => 0; }
  _tanuVissza() { const Er = this.J.eroszak; if (Er && this._tanu0) { Er._tanuk = this._tanu0; this._tanu0 = null; } }
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz) return;
    const sajat = e.tamado === 'jatekos';
    if (sajat || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    if (e.tipus === 'jatekosKo' && !H.kudarc) {
      const L = this.L?.id;
      if (L === 'vadaszok' && H.fazis === 'harc') this._kudarc('A Gyári emberei elvitték a könyvet. Meg a térdedet.', 'R: újra a verekedés');
      else if (L === 'hid' && H.fazis === 'harc') this._kudarc('Tóni felejtett helyetted. Te a folyóban ébredtél.', 'R: újra a verekedés');
      else if (L === 'ur_hivatal' && H.fazis === 'harc') this._kudarc('Sorszám nélkül nem lehet. A testőrök kivittek.', 'R: újra a verekedés');
      else if ((L === 'ur_steg' || L === 'ur_viz') && H.fazis === 'harc') this._kudarc('Ernő a holtágba lökött. A víz nem kérdezett.', 'R: újra a stégen');
    }
    // Lajos menekülése: ha eltalálod, megáll (a figurát az erőszak-modul viszi); ha feláll, fut tovább
    const lf = this.fig.lajos;
    if (lf && e.F?.obj === lf.obj && this.L?.id === 'ur_steg') {
      if (['talalat', 'ledont', 'ko', 'halal'].includes(e.tipus)) { lf.seta = null; this.harcos.add(lf); this.lajosFut = false; this.lajosOldoz = null; }
      if (e.tipus === 'felall') this._utan(1.4, () => { if (this.fig.lajos && !this._le('lajos')) this._lajosFut(); });
    }
    if (e.tipus === 'halal' && e.F) { for (const [id, f] of Object.entries(this.fig)) if (f.obj === e.F.obj) { this.kulcs[id] = e.kulcs; delete this.fig[id]; this.harcos.delete(f); this._napl('halott:' + id, true); } }
  }

  // ================================================================ 1. ébredés a Szélső tanyán
  _ebredesBe() {
    const H = this.H, J = this.J;
    this._rejtek();
    const F = this._keret('rejtek');
    const [mx, mz] = this._w(F, ...this._rh('matrac')), [tx, tz] = this._w(F, 0, 6);
    this._jatekosHely(mx + 0.4, mz + 1.2, tx, tz, 1.2);
    this._kartya(NAPOK[6].nev.toUpperCase(), NAPOK[6].cim, 'Egy hét · hetedik nap', 4.5);
    J.hang?.play?.('kakas', { vol: 0.35 });
    this._cetliMutat(8);
    if (H.fazis === 'kesz') { this._kov(); return; }
    this._utan(4.0, () => this._rejtekAtv());
  }
  _rh(k) { const h = this.kellek.rejtek?.userData.hely?.[k]; return h ? [h[0], h[2]] : [0, 0]; }
  _rejtekAtv() {
    const F = this._keret('rejtek'), def = this._relDef(ATV_REJTEK, F, 26);
    // te Dzsenifer előtt állsz (a kamera felől): a falu lakói a játékos felé fordulnak, így a közeliken az arca látszik
    { const [qx, qz] = this._w(F, 1.3, 4.9), [dx, dz] = this._w(F, ...this._rh('dzsenifer')); this._jatekosHely(qx, qz, dx, dz, 1.5); }
    this._napl('atv+rejtek');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => { if (e.mit === 'kave') this.J.hang?.play?.('toltes', { vol: 0.25, rate: 0.8 }); },
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-rejtek'); this.H.fazis = 'kesz'; const [mx, mz] = this._w(F, -0.7, 3.7), [tx, tz] = this._w(F, ...this._rh('lada')); this._jatekosHely(mx, mz, tx, tz, 0.8); this._cetliMutat(7); this._kov(); },
    });
  }
  _sajat() { return [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek), ...Object.values(this.jarmu).map(v => v.obj)].filter(Boolean); }
  /** A rejtek díszlete (egyszer): a tábor, Dzsenifer, a kocsija, a nyomok a helyükön, a te kocsid a kapu előtt. */
  _rejtek() {
    const H = this.H, J = this.J; if (this.kellek.rejtek) return;
    const F = this._keret('rejtek');
    const R = KL.rejtekTabor(); this._kellek('rejtek', R, F.x, F.z, 0, F.ry);
    const W = (x, z) => this._w(F, x, z);
    // Dzsenifer a hordókályha mellett (a csésze a kezében: koccint-póz helyett beszél)
    if (!H.dzsEl) { const [dx, dz] = W(...this._rh('dzsenifer')), [kx, kz] = W(0.2, 4.6); this._uj('dzsenifer', figuraSpec('dzsenifer'), dx, dz, Math.atan2(kx - dx, kz - dz), { sebezhetetlen: true, pontos: true }); }
    // Dzsenifer kocsija a kapun belül (Kenney sedan, borvörös); rajta a számlaköteg (a motorháztetőn, a szélvédő alatt)
    const K = this._keret('kapu'), [ax, az] = this._w(K, -4.5, -6.5);
    try { const a = prop('car-kit/sedan', 0, 0, 0, 1.25, 0); a.traverse(o => { if (o.isMesh && o.material?.color) { o.material = o.material.clone(); const c = o.material.color; if (c.r > 0.6 && c.g < 0.5) c.setHex(0x6a1a22); } }); const g = new THREE.Group(); g.add(a); this._kellek('dzsAuto', g, ax, az, 0, K.ry + 0.4); } catch (e) { /* a modell hiányzik: a kocsi nélkül */ }
    if (H.nyom.szamlak == null) { const s = KL.szamlaKoteg(), [sx, sz] = this._w(K, -4.5 + 0.0, -6.5 + 1.55); this._kellek('nyom:szamlak', s, sx, sz, this.kellek.dzsAuto ? 0.98 : 0.02, K.ry + 0.3); }
    if (H.nyom.korom == null) { const [lx, lz] = W(...this._rh('lada')), y = this.kellek.rejtek.userData.hely.lada[1]; this._kellek('nyom:korom', KL.gyufasDoboz(), lx, lz, y + 0.005, 0.4); }
    if (H.nyom.gyonas == null) { const k = this._keret('kut'); this._kellek('nyom:gyonas', KL.diktafonUveg(), k.x + 0.62, k.z - 0.2, 0.86, 0.3); }
    if (H.nyom.konyveles == null) { const k = this._keret('kazal'), [fx, fz] = [k.x - 1.2, k.z - 1.85]; const f = KL.fokonyv(); f.rotation.z = 0.5; this._kellek('nyom:konyveles', f, fx, fz, 0.5, 0.8); f.visible = false; this.kazal = 0; }
    // a te kocsid a kapu előtt (a dűlőn), menetiránnyal kifelé
    { const [kx, kz] = this._w(K, 4.5, 6.0); this._jatekosJarmu(kx, kz, K.ry); }
    this._tuzHang();
  }
  _tuzHang() { if (this.kalyhaH) return; const R = this.kellek.rejtek; if (!R) return; const p = R.userData.kalyha.getWorldPosition(new THREE.Vector3()); this.kalyhaH = this.J.hang?.loop?.('tuz', { pos: [p.x, 0.6, p.z], ero: 0.3, vol: 0.25 }) || null; }

  // ================================================================ 2. a hét nyomai
  _nyomok(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz();
    // a főkönyv a kazalban: E nyomva (a step olvassa)
    if (H.nyom.konyveles == null) {
      const k = this._keret('kazal'), kozel = tav(p, k.x, k.z) < H7.tav.kazal + 2.1, tart = kozel && J.bemenet?.keys?.has('KeyE') && !J.zarolva && !J.jarmuvek?.vezet;
      this.kazal = Math.max(0, (this.kazal || 0) + (tart ? dt : -dt * 0.5));
      if (tart && !this.kazalHang) { this.kazalHang = true; J.hang?.play?.('gyumolcs', { vol: 0.5, rate: 0.6 }); this._napl('kazal', true); this._kazalPamacs(); }
      if (!tart) this.kazalHang = false;
      if (this.kazal >= H7.nyom.kazalMp) this._nyomFel('konyveles');
    }
    const meg = NYOMOK.filter(n => H.nyom[n.id] == null).length;
    if (!meg && !this.nyomKesz) { this.nyomKesz = true; this._utan(H7.vadaszok.nyomUtan, () => { if (this.L?.id === 'nyomok') this._kov(); }); }
    if (this.lepesT > H7.vadaszok.erkezMp && this.L?.id === 'nyomok') this._kov();
  }
  _kazalPamacs() { const k = this._keret('kazal'); this.J.csiny?.hat?.pamacsok?.(new THREE.Vector3(k.x - 1.2, this._talaj(k.x, k.z) + 1.0, k.z - 1.8), 8, 0xc8ac62, { r: 0.6, fel: 0.6, mp: 1.6, alfa: 0.45, seb: 0.8 }); }
  /** Egy nyom a tiéd: a kellék eltűnik, felirat (mit bizonyít), Dzsenifer megjegyzése. */
  _nyomFel(id) {
    const H = this.H, n = NYOMOK.find(x => x.id === id); if (!n || H.nyom[id] != null) return false;
    H.nyom[id] = true;
    if (id === 'konyveles') { const f = this.kellek['nyom:konyveles']; if (f) { f.visible = true; this.anim.push({ t: 0, dur: 0.5, f: u => { f.position.y += 0.02; f.rotation.z = 0.5 * (1 - u); }, kesz: () => this._kellekTorol('nyom:konyveles') }); } }
    else this._kellekTorol('nyom:' + id);
    this.J.hang?.play?.(id === 'konyveles' ? 'hordo_fedel' : 'ui_click', { vol: 0.5, rate: 0.8 });
    this.J.felirat(n.nev.toUpperCase(), n.szoveg, 4.6);
    if (this.fig.dzsenifer && id !== 'vallomas') this._mondS({ ...n.dz, ki: 'dzsenifer' }, 4.0);
    else if (id === 'vallomas') this._mondS({ ...n.dz, ki: 'dzsenifer', anim: 'interact-right' });
    this._cetliMutat(4);
    this._napl('nyom:' + id, true);
    return true;
  }
  /** A legközelebbi felvehető nyom (E). */
  _nyomKozel() {
    const H = this.H, p = this.J.jatekosPoz(); let best = null, bd = 1e9;
    for (const n of NYOMOK) {
      if (H.nyom[n.id] != null || n.id === 'konyveles') continue;
      let x, z;
      if (n.id === 'vallomas') { const f = this.fig.dzsenifer; if (!f) continue; x = f.obj.position.x; z = f.obj.position.z; }
      else { const o = this.kellek['nyom:' + n.id]; if (!o) continue; x = o.position.x; z = o.position.z; }
      const d = tav(p, x, z), r = n.id === 'vallomas' ? H7.tav.dzsenifer : H7.tav.nyom;
      if (d < r && d / r < bd) { bd = d / r; best = n.id; }   // a saját sugarához mérve a legközelebbi (Dzsenifer a láda mellett áll)
    }
    return best;
  }

  // ================================================================ 3. Lajos emberei
  _vadaszokBe() {
    const H = this.H, J = this.J;
    this._rejtek();
    H.fazis = 'atv';
    this._sms('Bokor Lajos', 'Tudom, hol vagy. A Szélső tanya az anyósom nagyanyjáé volt. Mindent tudok. — B. L.');
    const K = this._keret('kapu');
    const csabiEl = this.TS?.kedd?.valasz === 'elenged' || (this.TS?.kedd && !this.TS.kedd.csabiKulcs && this.TS.kedd.valasz !== 'disznosajt');
    this.masik = csabiEl ? 'csabi' : 'gyari2';
    const ag = ATV_VADASZOK_AG[csabiEl ? 'csabi' : 'masik'];
    const def = this._relDef({ ...ATV_VADASZOK, sorok: ATV_VADASZOK.sorok.map(s => s.szoveg === '$AG' ? { ...s, ...ag, t: s.t, ig: s.ig } : s) }, K, 40);
    // a te helyed: a kapun belül, a dűlő felé nézve
    { const [x, z] = this._w(K, 0.5, -4.0), [tx, tz] = this._w(K, 0.5, 10); if (!J.jarmuvek?.vezet) this._jatekosHely(x, z, tx, tz, 1.3); }
    this._napl('atv+vadaszok');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => this._vadaszEsemeny(e, K),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-vadaszok'); this._vadaszEsemeny({ mit: 'kiszallnak' }, K); this._vadaszHarc(); },
    });
  }
  _vadaszEsemeny(e, K) {
    const J = this.J;
    if (e.mit === 'kocsiJon' && !this.jarmu.gyari) {
      const [sx, sz] = this._w(K, 2.6, 62), [cx, cz] = this._w(K, 1.8, 9.5);
      const v = this._jarmuUj('gyari', 'platos', sx, sz, Math.atan2(cx - sx, cz - sz), 0x8a1a12);
      v.seb = 9; v.vx = Math.sin(v.yaw) * 9; v.vz = Math.cos(v.yaw) * 9;
      this._script = { nev: 'gyari', x: cx, z: cz, seb: 10 };
      this.gyariH?.stop?.(0.1); this.gyariH = J.hang?.loop?.('motor_penzugyor', { pos: v.obj, doppler: true, rpm: 0.5, gaz: 0.7, vol: 0.8 }) || null;
    }
    if (e.mit === 'kiszallnak' && !this.fig.gyari1) {
      const v = this.jarmu.gyari; if (v) { this._script = null; v._script = false; Sofor.allit(v, ...this._w(K, 1.8, 9.5), v.yaw); }
      this.gyariH?.stop?.(0.6); this.gyariH = null;
      J.hang?.play?.('ajto_csapas', { pos: [v?.x ?? K.x, 1, v?.z ?? K.z], vol: 0.7 });
      const [ax, az] = this._w(K, -0.6, 6.2), [bx, bz] = this._w(K, 3.4, 6.8), [px, pz] = this._w(K, 0.5, -4);
      this._uj('gyari1', figuraSpec('gyari1'), ax, az, Math.atan2(px - ax, pz - az), { lenyeges: false });
      this._uj(this.masik, figuraSpec(this.masik), bx, bz, Math.atan2(px - bx, pz - bz), { lenyeges: false });
      // Dzsenifer a kocsijába húzódik (nem harcol, nem sebezhető)
      const d = this.fig.dzsenifer, A = this.kellek.dzsAuto; if (d && A) d.setal(A.position.x + 1.6, A.position.z + 0.6, null, () => { this._figTorol('dzsenifer'); this.H.dzsEl = true; }, 2.4);
    }
  }
  _vadaszHarc() {
    const H = this.H; if (H.fazis === 'harc' || H.fazis === 'uldoz') return;
    H.fazis = 'harc';
    this._hp('gyari1', H7.vadaszok.hp); this._hp(this.masik, H7.vadaszok.hp);
    this._verIndit(['gyari1', this.masik], { sebzes: H7.vadaszok.sebzes });
    this._cetliMutat(0);
  }
  _vadaszok(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), K = this._keret('kapu');
    if (H.kudarc) return;
    if (H.fazis === 'atv') { if (!this.atv.fut) this._vadaszHarc(); return; }
    if (H.fazis === 'harc') {
      this.harcT += dt; this._barkLep(dt, VADASZ_SOROK);
      // a nyomok a harc alatt is felvehetők (a kazalé is: E nyomva)
      if (H.nyom.konyveles == null) this._nyomok(0); else this._nyomok(0);
      if (this._le('gyari1') && this._le(this.masik)) { this._vadaszVege('harc'); return; }
      // menekülés: autóval 55 m-nél messzebb → a platós üldöz
      if (J.jarmuvek?.vezet && tav(p, K.x, K.z) > 55) this._uldozIndit();
      if (this.harcT > H7.vadaszok.maxMp) this._kudarc('Lajos emberei megunták. Erősítést hívtak. Az erősítés Rambó Feri.', 'R: újra a verekedés');
      return;
    }
    if (H.fazis === 'uldoz') {
      const v = this.jarmu.gyari, S = this.sofor; if (!v || !S) return;
      const vez = J.jarmuvek?.vezet, cel = { x: p.x, z: p.z, seb: vez ? Math.abs(vez.seb || 0) : 0 };
      const d = S.lep(dt, cel);
      this.uldT = (this.uldT || 0) + dt;
      if (this.gyariH?.set) this.gyariH.set({ rpm: 0.3 + Math.min(1, Math.abs(v.seb || 0) / 25) * 0.6, gaz: 0.8 });
      if (vez && this.rammU > H7.uldozes.ramm) { this._kudarc('A Gyári platósa beléd hajtott. A könyv a sárban, te a kukoricásban.', 'R: újra a tanyáról'); return; }
      if (d < H7.uldozes.utolerTav && cel.seb < 6) this.kozelT = (this.kozelT || 0) + dt; else this.kozelT = Math.max(0, (this.kozelT || 0) - dt);
      if (this.kozelT > H7.uldozes.utolerMp) { this._kudarc('Lajos emberei utolértek. A baseballütő gyorsabb volt.', 'R: újra a tanyáról'); return; }
      if (d > H7.vadaszok.menekulTav) this.messzeT = (this.messzeT || 0) + dt; else this.messzeT = 0;
      if (this.messzeT > H7.vadaszok.menekulMp) this._vadaszVege('menekul');
    }
  }
  _uldozIndit() {
    const H = this.H, J = this.J; if (H.fazis === 'uldoz') return;
    this._verVege();
    H.fazis = 'uldoz'; this.uldT = 0; this.kozelT = 0; this.messzeT = 0;
    for (const id of ['gyari1', this.masik]) this._figTorol(id);   // beugranak a platósba
    const v = this.jarmu.gyari; if (v) { this.sofor = new Sofor(J, v); this.sofor.morzsa.push([v.x, v.z]); }
    this.gyariH?.stop?.(0.1); this.gyariH = v ? J.hang?.loop?.('motor_penzugyor', { pos: v.obj, doppler: true, rpm: 0.5, gaz: 0.7, vol: 0.9 }) || null : null;
    // ami nem lett meg, elveszett (a pillanatkép az R-hez: újrapróbánál visszakerül)
    this._nyomVolt = { ...H.nyom };
    const elv = NYOMOK.filter(n => this.H.nyom[n.id] == null);
    for (const n of elv) { H.nyom[n.id] = false; this._kellekTorol('nyom:' + n.id); }
    if (elv.length) this._utan(1.2, () => J.felirat('OTTMARADT', elv.map(n => n.nev).join(', ') + '. A Gyári emberei hálásak.', 4));
    this._mondS(VADASZ_MENEKUL);
    J.emlekezet?.cimke(J.E.day(), 'bekes', 'vadaszok');
    this._napl('uldoz+', true);
  }
  _vadaszVege(mod) {
    const H = this.H, J = this.J;
    H.vadasz = mod; H.fazis = 'vege';
    if (mod === 'harc') { this._verVege(); J.emlekezet?.cimke(J.E.day(), 'veres', 'vadaszok'); this._mondS(VADASZ_VEGE.harc, 1.2); }
    else { this.gyariH?.stop?.(0.8); this.gyariH = null; this.sofor = null; const v = this.jarmu.gyari; if (v) { this._jarmuTorol(v); delete this.jarmu.gyari; } this._mondS(VADASZ_VEGE.menekul, 0.5); }
    // a menekülő ágon a hiányzó nyomok már elvesztek; a harc után a maradék is a tiéd (a rejtekből összeszeded)
    if (mod === 'harc') for (const n of NYOMOK) if (H.nyom[n.id] == null) { H.nyom[n.id] = true; this._kellekTorol('nyom:' + n.id); }
    this._tanuVissza();
    this._napl('vadasz:' + mod, true);
    this._utan(5.5, () => { if (this.L?.id === 'vadaszok') { this._figTorol('dzsenifer'); this._kov(); } });
  }

  // ================================================================ 4. a híd
  _hidBe() {
    const H = this.H, J = this.J, F = this._keret('hid');
    // a rejtek le (2 km-re vagy), a hídon Ernő Ladája keresztben, Ernő a tárcsával, Tóni a Ladánál
    for (const k of Object.keys(this.kellek)) if (k === 'rejtek' || k.startsWith('nyom:') || k === 'dzsAuto') this._kellekTorol(k);
    this.kalyhaH?.stop?.(0.4); this.kalyhaH = null;
    for (const id of ['dzsenifer', 'gyari1', 'gyari2', 'csabi']) this._figTorol(id);
    if (this.jarmu.gyari) { this._jarmuTorol(this.jarmu.gyari); delete this.jarmu.gyari; }
    if (H.erno === 'fizet' && H.ernoFizetve) { this._utan(0.5, () => this._kov()); return; }
    if (H.erno === 'leut' && H.ernoCsomag) { this._utan(0.5, () => this._kov()); return; }
    const [lx, lz] = this._w(F, 1.6, 18.6); this._jarmuUj('lada', 'kombi', lx, lz, F.ry + 1.25, 0xd8dccc);
    const [ex, ez] = this._w(F, 0.3, 16.2), [tx, tz] = this._w(F, -1.6, 18.6), [px, pz] = this._w(F, 0, 0);
    this._uj('erno', figuraSpec('erno'), ex, ez, Math.atan2(px - ex, pz - ez), { pontos: true });
    this._uj('toni', figuraSpec('toni'), tx, tz, Math.atan2(px - tx, pz - tz), { pontos: true, lenyeges: false });
    const st = KL.stopTabla(); this._kellek('stop', st, tx, tz, 0, 0); this.stopKez = true;
    H.fazis = null;
  }
  _stopKezben() {
    const k = this.kellek.stop, f = this.fig.toni; if (!k || !f || !this.stopKez) return;
    const cs = f.sz.cs, w = (cs.WristR || cs.HandR || cs.LowerArmR)?.getWorldPosition(_v); if (!w) return;
    k.position.set(w.x, w.y - 0.05, w.z); k.rotation.set(0, f.obj.rotation.y, 0);
  }
  _hid(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), F = this._keret('hid');
    this._stopKezben();
    if (H.kudarc) return;
    if (!H.fazis) {
      const d = tav(p, F.x, F.z), [mx, mz] = this._w(F, 0, 16);
      if (d < H7.tav.hidIndul || tav(p, mx, mz) < H7.tav.hidIndul) this._hidAtv();
      return;
    }
    if (H.fazis === 'harc') {
      this.harcT += dt; this._barkLep(dt, HID_SOROK);
      if (this._le('erno') && this._le('toni')) this._hidHarcVege();
      else if (this.harcT > H7.hid.maxMp) this._kudarc('Ernő erősítést hívott. A pénzügyőrség vasárnap is dolgozik, ha fizetik.', 'R: újra a verekedés');
      return;
    }
    if (H.fazis === 'fizetve') {
      // Ernő és Tóni beszáll a Ladába, és elhajt a Kisváros felé
      const v = this.jarmu.lada; if (v && v._el) { const [cx, cz] = this._w(F, 0, 120); if (Sofor.odamegy(J, v, dt, cx, cz, 14) || tav(v, cx, cz) < 8) { this._jarmuTorol(v); delete this.jarmu.lada; } }
      this.vegeT -= dt; if (this.vegeT <= 0) { H.fazis = 'vege'; this._kov(); }
    }
    if (H.fazis === 'csomag') { this.vegeT -= dt; if (this.vegeT <= 0) { H.fazis = 'vege'; this._kov(); } }
  }
  _hidAtv() {
    const H = this.H, J = this.J, F = this._keret('hid');
    H.fazis = 'atv';
    // megállsz a hídfőnél: a kocsi a hídfő előtt, te mellette
    const vez = J.jarmuvek?.vezet;
    const [cx, cz] = this._w(F, 1.6, -8), [jx, jz] = this._w(F, -0.6, 3.5), [ex, ez] = this._w(F, 0.3, 16.2);
    if (vez) { J.jarmuvek.kiszall(true); Sofor.allit(vez, cx, cz, F.ry); }
    this._jatekosHely(jx, jz, ex, ez, 1.5);
    const def = this._relDef(ATV_HID, F, 34);
    this._napl('atv+hid');
    this.atv.indit(def, {
      sajat: this._sajat(), esemeny: () => {},
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-hid'); this._jatekosHely(jx, jz, ex, ez, 1.5); this._dontesMutat(D_ERNO); },
    });
  }
  _ernoValaszt(o) {
    const H = this.H, J = this.J, F = this._keret('hid');
    H.erno = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'erno');
    this._mondS(o.sor);
    if (o.id === 'fizet') {
      const fiz = Math.min(H7.hid.ernoPenz, Math.max(0, Math.round(J.E.core.money)));
      J.E.core.money -= fiz; H.ernoFizetve = true; H.ernoPenz = fiz;
      J.hang?.play?.('penz_papir', { vol: 0.7 });
      J.felirat('KIFIZETVE', `${FT(fiz)} Ft Halmi Ernőnek. „Borítékban szoktam, de ez is jó.”`, 4);
      this._mondS(HID_VEGE.fizet, 4.2);
      this._utan(8.8, () => { this.stopKez = false; this._kellekTorol('stop'); for (const id of ['erno', 'toni']) this._figTorol(id); const v = this.jarmu.lada; if (v) { const [x, z] = this._w(F, 2.0, 22); Sofor.allit(v, x, z, F.ry); v._el = true; v._script = true; this.ladaH = J.hang?.loop?.('motor_penzugyor', { pos: v.obj, doppler: true, rpm: 0.4, gaz: 0.6, vol: 0.7 }) || null; } });
      H.fazis = 'fizetve'; this.vegeT = 14; this._napl('fizet', true);
      return true;
    }
    // leütöd: Ernő (lényeges: csak KO) és Tóni
    this.stopKez = false; const st = this.kellek.stop; if (st) { st.position.y = this._talaj(st.position.x, st.position.z) + 0.02; st.rotation.x = -Math.PI / 2; }
    this._hp('erno', H7.hid.ernoHp); this._hp('toni', H7.hid.toniHp);
    this._verIndit(['erno', 'toni'], { sebzes: H7.hid.sebzes });
    H.fazis = 'harc';
    return true;
  }
  _hidHarcVege() {
    const H = this.H, J = this.J;
    this._verVege(); this._tanuVissza();
    H.fazis = 'csomag'; this.vegeT = 6.5;
    const megy = () => {
      // Ernő a csomagtartóba (a figura le), Tóni (ha él) ott marad a hídon, nyögve
      this._figTorol('erno'); H.ernoCsomag = true;
      J.hang?.play?.('ajto_csapas', { vol: 0.8, rate: 0.8 });
      this._mondS(HID_VEGE.leut, 0.6);
    };
    J.fade ? J.fade(megy, 0.6) : megy();
    this._napl('ernoCsomag', true);
  }

  // ================================================================ 5. a döntés
  _dontesBe() {
    const H = this.H, J = this.J, F = this._keret('hid');
    this.ladaH?.stop?.(0.5); this.ladaH = null;
    if (this.jarmu.lada) { this._jarmuTorol(this.jarmu.lada); delete this.jarmu.lada; }
    this._kellekTorol('stop');
    for (const id of Object.keys(this.fig)) this._figTorol(id);
    const [jx, jz] = this._w(F, 0, 13.5), [tx, tz] = this._w(F, 0, 60);
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    this._jatekosHely(jx, jz, tx, tz, 1.6);
    // a kocsid a hídfőnél (ha nem ott van, odakerül: a döntés után ezzel mész tovább)
    { const [cx, cz] = this._w(F, 2.2, 8.0); this._jatekosJarmu(cx, cz, F.ry); }
    const def = this._relDef(ATV_DONTES, F, 40);
    // a te figurád a korlátnál, a Kisváros felé nézve (a kamera a hídfő felől és a válla fölött látja; az átvezető után eltűnik)
    { const [fx, fz] = this._w(F, -0.9, 13.5); const f = this._uj('jatekos', figuraSpec('jatekos', J), fx, fz, F.ry + 0.12, { pontos: true, sebezhetetlen: true, lenyeges: true }); f.alapKlip = 'all'; }
    this._napl('atv+dontes');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => { if (e.mit === 'harang') this.J.hang?.play?.('harang', { vol: 0.8 }); },
      beszel: () => {},
      vege: () => { this._napl('atv-dontes'); this._figTorol('jatekos'); this._jatekosHely(jx, jz, tx, tz, 1.6); this._dontesMutat(D_VEGE); },
    });
  }
  _vegeValaszt(o) {
    const H = this.H, J = this.J;
    H.befejezes = o.id; H.pont.dontes = true; this.TS.flag.vasarnap_befejezes = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'dontes');
    this._cetliMutat(4);
    this._napl('befejezes:' + o.id, true);
    this._ugrik(AG_ELSO[o.id]);
    return true;
  }

  // ================================================================ 6a. a sajtónak: üldözés, a Hírlap ajtaja
  _sajtoBe() {
    const H = this.H, J = this.J, F = this._keret('hid');
    H.fazis = 'uldoz'; this.uldT = 0; this.kozelT = 0;
    for (const id of Object.keys(this.fig)) this._figTorol(id);
    // te a kocsidban a híd közepén, kelet felé; a Gyári platósa a hídfőnél mögötted
    const [cx, cz] = this._w(F, 1.8, 18), v = this._jatekosJarmu(cx, cz, F.ry, true);
    const [gx, gz] = this._w(F, 1.8, -38), g = this._jarmuUj('gyari', 'platos', gx, gz, F.ry, 0x8a1a12);
    this.sofor = new Sofor(J, g); this.sofor.morzsa.push([gx, gz], ...[0, 6, 12, 18].map(d => this._w(F, 1.8, d - 30)));
    this.elonyT = H7.uldozes.elonyMp;
    this.gyariH?.stop?.(0.1); this.gyariH = J.hang?.loop?.('motor_penzugyor', { pos: g.obj, doppler: true, rpm: 0.5, gaz: 0.7, vol: 0.9 }) || null;
    this._sms(SAJTO_SMS.ki, SAJTO_SMS.szoveg);
    this._utan(2.0, () => this._mondS(SAJTO_SOROK[0]));
    this._napl('uldoz+', true);
  }
  _sajtoUldozes(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(); if (H.kudarc || H.fazis !== 'uldoz') return;
    const S = this.sofor, g = this.jarmu.gyari, Sz = this._keret('szerk');
    this.uldT += dt;
    if (this.elonyT > 0) { this.elonyT -= dt; g?.update(dt, { gaz: 0, korm: 0, kezifek: true }); g?.lodAllit(J.camera.position, true); }
    else if (S && g) {
      const vez = J.jarmuvek?.vezet, cel = { x: p.x, z: p.z, seb: vez ? Math.abs(vez.seb || 0) : 0 };
      const d = S.lep(dt, cel);
      if (this.gyariH?.set) this.gyariH.set({ rpm: 0.3 + Math.min(1, Math.abs(g.seb || 0) / 25) * 0.6, gaz: 0.8 });
      if (vez && this.rammU > H7.uldozes.ramm) { this._kudarc('A Gyári platósa beléd hajtott. A főkönyv a Fő úton, a lapok a szélben.', 'R: újra a hídtól'); return; }
      if (d < H7.uldozes.utolerTav && cel.seb < 5) this.kozelT += dt; else this.kozelT = Math.max(0, this.kozelT - dt);
      if (this.kozelT > H7.uldozes.utolerMp) { this._kudarc('Lajos emberei utolértek. A főkönyvet az iratdaráló kapta.', 'R: újra a hídtól'); return; }
      if (!this.sajtoSor2 && d < 18) { this.sajtoSor2 = true; this._mondS(SAJTO_SOROK[1]); }
    }
    if (this.uldT > H7.sajto.hatarMp) { this._kudarc('Lajos emberei előbb értek a szerkesztőségbe. A főszerkesztő Lajos unokatestvére lett.', 'R: újra a hídtól'); return; }
    if (tav(p, Sz.x, Sz.z) < H7.tav.szerkesztoseg + (J.jarmuvek?.vezet ? 6 : 0)) { this._napl('szerkOda', true); this._kov(); }
  }
  _szerkAtv() {
    const H = this.H, J = this.J, Sz = this._keret('szerk');
    H.fazis = 'atv';
    this.gyariH?.stop?.(0.6); this.gyariH = null; this.sofor = null;
    // a platós a tér szélén megáll (a kamera nem látja), a kocsid a járda mellett
    const g = this.jarmu.gyari; if (g) { const [x, z] = this._w(Sz, -14, 22); Sofor.allit(g, x, z, Sz.ry + Math.PI); }
    const vez = J.jarmuvek?.vezet; if (vez) { J.jarmuvek.kiszall(true); const [x, z] = this._w(Sz, 5.5, 4.2); Sofor.allit(vez, x, z, Sz.ry + Math.PI / 2); }
    const [ex, ez] = this._w(Sz, 0, -0.15), [jx, jz] = this._w(Sz, 0.2, 1.7);
    this._uj('szerkeszto', figuraSpec('szerkeszto'), ex, ez, Sz.ry, { pontos: true });
    this._jatekosHely(jx, jz, ex, ez, 1.5);
    // a te figurád (harmadik személyben is látszik): a játékos teste a jelenetben
    const jf = this._uj('jatekos', figuraSpec('jatekos', J), jx, jz, Math.atan2(ex - jx, ez - jz), { pontos: true, sebezhetetlen: true, lenyeges: true });
    const fk = KL.fokonyv(); fk.scale.setScalar(1.0); this._kellek('szerkKonyv', fk, jx, jz, 1.05, Sz.ry);
    const def = this._relDef(ATV_SZERK, Sz, 26);
    this._napl('atv+szerk');
    this.atv.indit(def, {
      sajat: this._sajat(),
      esemeny: e => this._szerkEsemeny(e, Sz),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-szerk'); this._szerkEsemeny({ mit: 'rendorBe' }, Sz); H.sajto = true; this._vegAtv('sajto'); },
    });
    J.emlekezet?.cimke(J.E.day(), 'bekes', 'sajto');
  }
  _szerkEsemeny(e, Sz) {
    const J = this.J;
    if (e.mit === 'konyvAtad') { const k = this.kellek.szerkKonyv, f = this.fig.szerkeszto; if (k && f) { const w = f.sz.cs.WristR?.getWorldPosition(new THREE.Vector3()); if (w) { k.position.copy(w); k.position.y -= 0.08; } } }
    if (e.mit === 'szirena' && !this.szirenaH) { const [x, z] = this._w(Sz, -10, 14); this.szirenaH = J.hang?.loop?.('szirena', { pos: [x, 1, z], vol: 0.6 }) || null; }
    if (e.mit === 'rendorBe' && !this.fig.kapitany) {
      const [cx, cz] = this._w(Sz, -3.0, 6.5), v = this._jarmuUj('rendor', 'kombi', cx, cz, Sz.ry + Math.PI / 2 + 0.3, 0xe8e8ec);
      const vl = KL.villogo(); vl.position.set(0, 1.55, 0); v.test.add(vl); this.kellek.villogo = vl;
      const [kx, kz] = this._w(Sz, -1.4, 3.4), [jx, jz] = this._w(Sz, 0.2, 1.7);
      this._uj('kapitany', figuraSpec('kapitany'), kx, kz, Math.atan2(jx - kx, jz - kz), { pontos: true });
    }
  }

  // ================================================================ 6b. a falu ura: a Hivatal, a stég, a víz
  /** A Hivatal ügyfélszolgálata (belter): a ház helyi rendszere (homlokzat a +z felé); ?belter=0 esetén a lépcső előtt. */
  _hivatalKeret() {
    const B = BELTER_HAZAK.find(b => b.id === 'hivatal'), h = B?.hej;
    if (!h) { const a = this._keret('hivatal'); return { belter: false, lajos: [a.x + 3, a.z], daralo: [a.x + 3.6, a.z + 0.6], t1: [a.x - 1, a.z + 2], t2: [a.x - 1, a.z - 2], be: [a.x - 4, a.z], ajto: [a.x - 4, a.z], F: { x: a.x - 2, z: a.z, ry: Math.PI / 2, y: a.y } }; }
    const W = (lx, lz) => hazbol(h, lx, lz);
    const lajos = W(4.4, 1.5), be = W(1.3, h.D / 2 - 0.9), ajto = W(1.3, h.D / 2 + 1.2);
    // az átvezető kerete: origó a belépő játékos helye, +z Lajos felé
    const fx = (lajos[0] + be[0]) / 2, fz = (lajos[1] + be[1]) / 2, ry = Math.atan2(lajos[0] - be[0], lajos[1] - be[1]);
    const F = { x: be[0], z: be[1], ry, y: h.Y };
    return { belter: true, h, lajos, daralo: W(5.1, 1.0), t1: W(-0.6, 2.9), t2: W(3.2, 3.1), be, ajto, F, portre: W(h.W / 2 - h.t - 0.03, 1.4), kozep: [fx, fz] };
  }
  _urHivatalBe() {
    const H = this.H, J = this.J;
    for (const id of Object.keys(this.fig)) this._figTorol(id);
    if (H.lajos === 'horgasz' || H.lajosCsomag) { this._utan(0.3, () => this._kov()); return; }
    const K = this._hivatalKeret(); this.hk = K;
    const y = K.belter ? K.h.Y : null;
    const [lx, lz] = K.lajos, [dx, dz] = K.daralo;
    this._uj('lajos', figuraSpec('lajos'), lx, lz, Math.atan2(dx - lx, dz - lz) + 0.4, { pontos: true, y });
    this._uj('testor1', figuraSpec('testor1'), ...K.t1, Math.atan2(lx - K.t1[0], lz - K.t1[1]), { pontos: true, y, lenyeges: false });
    this._uj('testor2', figuraSpec('testor2'), ...K.t2, Math.atan2(lx - K.t2[0], lz - K.t2[1]), { pontos: true, y, lenyeges: false });
    this._kellek('daralo', KL.iratdaralo(), dx, dz, y ?? this._talaj(dx, dz), Math.atan2(lx - dx, lz - dz), true);
    H.fazis = null;
  }
  _urHivatal(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), K = this.hk; if (!K || H.kudarc) return;
    const lf = this.fig.lajos;
    if (!H.fazis) {
      if (lf && tav(p, lf.obj.position.x, lf.obj.position.z) < H7.tav.lajos + 1.5 && !J.jarmuvek?.vezet) this._lajosAtv();
      return;
    }
    if (H.fazis === 'harc') {
      this.harcT += dt; this._barkLep(dt, LAJOS_SOROK);
      if (this._le('testor1') && this._le('testor2') && this._le('lajos')) this._lajosVege('leut');
      else if (this._le('testor1') && this._le('testor2') && lf && !this.lajosHarcban) { this.lajosHarcban = true; this._verIndit(['lajos'], { sebzes: 0.3 }); }
      else if (this.harcT > H7.hivatal.maxMp) this._kudarc('Lajos kihívta a Kisváros rendőrségét. Rambó Feri sógora jött.', 'R: újra a verekedés');
      return;
    }
    if (H.fazis === 'kiser') { this.vegeT -= dt; if (this.vegeT <= 0) { H.fazis = 'vege'; this._urHivatalKesz(); } }
  }
  _lajosAtv() {
    const H = this.H, J = this.J, K = this.hk; H.fazis = 'atv';
    const def = this._relDef(ATV_LAJOS, K.F, 14);
    this._jatekosHely(K.be[0], K.be[1], K.lajos[0], K.lajos[1], 1.45);
    // Lajos felnéz a darálótól, és feléd fordul (a nyitó plánon fordul, a közelin már az arca látszik)
    { const lf = this.fig.lajos; if (lf) lf.ry = Math.atan2(K.be[0] - lf.obj.position.x, K.be[1] - lf.obj.position.z); }
    this._napl('atv+lajos');
    this.atv.indit(def, {
      sajat: this._sajat(), esemeny: () => {},
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-lajos'); this._jatekosHely(K.be[0], K.be[1], K.lajos[0], K.lajos[1], 1.45); this._dontesMutat(D_LAJOS); },
    });
  }
  _lajosValaszt(o) {
    const H = this.H, J = this.J, K = this.hk;
    H.lajos = o.id; if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'lajos');
    this._mondS(o.sor);
    if (o.id === 'horgasz') {
      // Lajos kisétál az ajtón (a kocsidhoz); a testőrök maradnak
      const f = this.fig.lajos; if (f) this._utan(3.4, () => f.setal(K.ajto[0], K.ajto[1], null, () => this._figTorol('lajos'), 1.1));
      H.fazis = 'kiser'; this.vegeT = 9.5; H.lajosCsomag = 'utas';
      return true;
    }
    this._hp('testor1', H7.hivatal.testorHp); this._hp('testor2', H7.hivatal.testorHp); this._hp('lajos', H7.hivatal.lajosHp);
    this.lajosHarcban = false;
    this._verIndit(['testor1', 'testor2'], { sebzes: H7.hivatal.sebzes });
    H.fazis = 'harc';
    return true;
  }
  _lajosVege() {
    const H = this.H, J = this.J; this._verVege(); this._tanuVissza();
    H.fazis = 'kiser'; this.vegeT = 5.5;
    const megy = () => { this._figTorol('lajos'); H.lajosCsomag = 'csomag'; J.hang?.play?.('ajto_csapas', { vol: 0.8, rate: 0.7 }); this._mondS(LAJOS_VEGE.leut, 0.5); };
    J.fade ? J.fade(megy, 0.6) : megy();
  }
  _urHivatalKesz() {
    const H = this.H;
    if (H.lajos === 'horgasz') this._mondS(LAJOS_VEGE.horgasz);
    if (!H.ernoCsomag) this._utan(H.lajos === 'horgasz' ? 4.5 : 0.5, () => this._sms(ERNO_HIVAS.ki, ERNO_HIVAS.szoveg));
    this._utan(1.0, () => { if (this.L?.id === 'ur_hivatal') this._kov(); });
  }
  _stegKeret() { return this._keret('steg'); }
  _urStegBe() {
    const H = this.H; H.fazis = null; H.viz = H.viz || {};
    for (const id of Object.keys(this.fig)) this._figTorol(id);
    this._kellekTorol('daralo');
    const F = this._stegKeret();
    // az evező a stégen (felvehető), a csónak kikötve
    const [ex, ez] = this._w(F, 0.65, 3.8); const ev = KL.evezo(); ev.rotation.set(0, 0, Math.PI / 2); this._kellek('evezo', ev, ex, ez, F.y + 0.06, F.ry + 0.1, true);
    const C = this._keret('csonak'); const cs = KL.csonak(); this._kellek('csonak', cs, C.x, C.z, C.y - 0.32, C.ry, true);
    // Ernő Ladája a parkolóban (ha nem a csomagtartódban jött)
    if (!H.ernoCsomag) { const P = this._keret('parkolo'); this._jarmuUj('lada', 'kombi', P.x - 2, P.z + 3, Math.PI / 2 + 0.4, 0xd8dccc); }
    this.stegKesz = false; this.lajosOldoz = null; this.lajosFut = false;
  }
  _urSteg(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), F = this._stegKeret(); if (H.kudarc) return;
    if (!H.fazis) { if (tav(p, F.x, F.z) < H7.tav.steg) this._stegAtv(); return; }
    if (H.fazis === 'harc') {
      this.harcT += dt; this._barkLep(dt, STEG_SOROK);
      this._lajosMenekul(dt);
      const kell = ['erno', 'lajos', ...(this.toniJott ? ['toni'] : [])];
      if (kell.every(id => this._le(id) || this._halott(id))) { this._verVege(); H.fazis = 'viz'; this._napl('stegLe', true); this._kov(); }
      else if (this.harcT > H7.steg.maxMp) this._kudarc('Ernő elhúzta. Harminc év alatt megtanult kibírni egy verekedést.', 'R: újra a stégen');
    }
  }
  _stegAtv() {
    const H = this.H, J = this.J, F = this._stegKeret();
    H.fazis = 'atv';
    const vez = J.jarmuvek?.vezet; if (vez) { J.jarmuvek.kiszall(true); const [x, z] = this._w(F, -3, -14); Sofor.allit(vez, x, z, F.ry); }
    // Lajos térdel a stég közepén, Ernő előtte áll; Tóni (ha Ernő a saját kocsiján jött) a part felől
    const y = F.y;
    const [lx, lz] = this._w(F, 0.35, 8.2), [ex, ez] = this._w(F, -0.15, 5.8), [jx, jz] = this._w(F, 0, 2.2);
    const lf = this._uj('lajos', figuraSpec('lajos'), lx, lz, Math.atan2(jx - lx, jz - lz), { pontos: true, y, lenyeges: false });
    lf.alapKlip = 'guggol'; lf.sz.anim('guggol', { atmenet: 0.01 });
    this._uj('erno', figuraSpec('erno'), ex, ez, Math.atan2(jx - ex, jz - ez), { pontos: true, y, lenyeges: false });
    this.toniJott = H.erno === 'fizet';
    if (this.toniJott) { const [tx, tz] = this._w(F, -2.4, -2.5); this._uj('toni', figuraSpec('toni'), tx, tz, Math.atan2(jx - tx, jz - tz), { pontos: true, lenyeges: false }); }
    this._jatekosHely(jx, jz, ex, ez, 1.5);
    const def = this._relDef(ATV_STEG, F, 24);
    this._napl('atv+steg');
    this.atv.indit(def, {
      sajat: this._sajat(), esemeny: () => {},
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => {
        this._napl('atv-steg'); this._jatekosHely(jx, jz, ex, ez, 1.5);
        this._hp('erno', H7.steg.ernoHp); this._hp('lajos', H7.steg.lajosHp); if (this.toniJott) this._hp('toni', H7.steg.toniHp);
        this._verIndit(['erno', ...(this.toniJott ? ['toni'] : [])], { sebzes: H7.steg.sebzes });
        H.fazis = 'harc';
        this._utan(1.2, () => this._lajosFut());
        this._utan(2.4, () => this._mondS(STEG_EVEZO));
      },
    });
  }
  /** Lajos felpattan, és a csónakhoz fut (a stég túlsó végén, a parkoló felé te állod el az utat): ha eléri és eloldja
   *  (oldozMp), elevez — kudarc. Ha eltalálod, megáll; ha feláll, újra nekiindul (az oldozás elölről). */
  _lajosFut() {
    const f = this.fig.lajos; if (!f || this._le('lajos')) return;
    const F = this._stegKeret(), C = this._keret('csonak');
    const tx = C.x, tz = F.z + Math.sign(C.z - F.z || 1) * 0.7;
    this.harcos.delete(f); f.alapKlip = 'all'; this.lajosOldoz = null;
    f.setal(tx, tz, Math.atan2(C.x - tx, C.z - tz), () => { if (this.fig.lajos && !this._le('lajos') && this.lajosFut) { this.lajosOldoz = 0; f.alapKlip = 'guggol'; f.sz.anim('guggol'); this.J.hang?.play?.('hordo_fedel', { pos: [tx, 0.5, tz], vol: 0.5, rate: 0.5 }); } }, H7.steg.lajosSeb);
    f.sz.anim('rohan', { sebesseg: 1.0 });
    this.lajosFut = true;
    if (!this.lajosSzolt) { this.lajosSzolt = true; this._mond('lajos', 'Ernő, tartsd fel! Én hozom… a jogászt!', 3.2); }
  }
  _lajosMenekul(dt) {
    const f = this.fig.lajos; if (!f || !this.lajosFut || this._le('lajos')) { this.lajosOldoz = null; return; }
    if (this.lajosOldoz == null) return;
    this.lajosOldoz += dt;
    if (this.lajosOldoz > H7.steg.oldozMp) this._kudarc('Lajos eloldotta a csónakot, és elevezett. Hétfőn újraválasztják. Kedden téged keresnek.', 'R: újra a stégen');
  }
  _evezoFel() {
    const o = this.kellek.evezo, p = this.J.jatekosPoz(); if (!o || tav(p, o.position.x, o.position.z) > H7.tav.evezo) return false;
    this._kellekTorol('evezo'); this.J.kezek?.kezbe('evezo');
    this.J.hang?.play?.('hordo_fedel', { vol: 0.4, rate: 0.6 });
    this.J.felirat('EVEZŐ', 'Bal klikk: üt. A vízen minden evező, ami üt.', 3);
    this._napl('evezo', true);
    return true;
  }
  /** A víz: a testek (vagy a kiütöttek) a holtágba. A kiütött a vízben hal meg. */
  _urViz() {
    const H = this.H; if (H.kudarc) return;
    const kell = ['erno', 'lajos', ...(this.toniJott ? ['toni'] : [])];
    if (kell.every(id => H.viz[id]) && !this.vizKesz) { this.vizKesz = true; this._utan(3.5, () => this._vegAtv('ur')); }
  }
  _testHelye(id) {
    const f = this.fig[id]; if (f && f.obj.parent) { const w = (f.sz.cs?.Hips || f.obj).getWorldPosition(new THREE.Vector3()); return w; }
    const k = this.kulcs[id], T = k && this.J.eroszak?.testek?.get(k); if (T?.obj) return (T.sz?.cs?.Hips || T.obj).getWorldPosition(new THREE.Vector3());
    return null;
  }
  _vizbe() {
    const H = this.H, J = this.J, p = J.jatekosPoz(); if (this.L?.id !== 'ur_viz') return false;
    let best = null, bd = 1e9;
    for (const id of ['erno', 'lajos', 'toni']) { if (H.viz[id]) continue; const w = this._testHelye(id); if (!w) continue; const d = tav(p, w.x, w.z); if (d < H7.tav.test && d < bd) { bd = d; best = id; } }
    if (!best) return false;
    const Er = J.eroszak, f = this.fig[best];
    // a kiütött a vízben hal meg: a halál a víz, a test a holtágba kerül (a falu emlékezetében: „holtag”)
    if (f && Er) { const F = Er._F(f.obj); if (F && !this._halott(best)) Er.serul(f.obj, { sebz: 9999, fegyver: 'viz', tompa: false, irany: new THREE.Vector3(0, 0, 1), zona: 'test', tamado: 'jatekos', loki: 0, stop: 0, ver: 0 }); }
    const k = this.kulcs[best];
    const S = this._keret('stegVeg');
    const csobban = () => {
      if (k) J.emlekezet?.elrejt(k, 'holtag');
      this._figTorol(best);
      H.viz[best] = true;
      this._csobbanas(S.x + 1.4, S.z + (best === 'lajos' ? 0.8 : best === 'toni' ? -0.8 : 0));
      const s = STEG_VIZ.find(x => x.id.endsWith(best)); if (s) this._mondS(s, 0.8);
    };
    J.fade ? J.fade(csobban, 0.5) : csobban();
    this._napl('viz:' + best, true);
    return true;
  }
  _csobbanas(x, z) {
    const J = this.J, y = this._keret('steg').y - 0.5;
    J.eroszak?.hangok?.play?.('zuhan', new THREE.Vector3(x, y, z), {});
    J.hang?.play?.('vodor', { pos: [x, y, z], vol: 1.0, rate: 0.5 });
    J.csiny?.hat?.pamacsok?.(new THREE.Vector3(x, y + 0.2, z), 14, 0xdfe8ea, { r: 0.6, fel: 1.6, mp: 1.4, alfa: 0.6, seb: 2.2 });
    const g = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.35, 32), new THREE.MeshBasicMaterial({ color: 0xdfe8ea, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
    g.rotation.x = -Math.PI / 2; g.position.set(x, y + 0.04, z); J.scene.add(g);
    this.anim.push({ t: 0, dur: 2.6, f: u => { g.scale.setScalar(1 + u * 9); g.material.opacity = 0.7 * (1 - u); }, kesz: () => { g.removeFromParent(); g.geometry.dispose(); g.material.dispose(); } });
  }

  // ================================================================ 6c. tűz és köd
  _tuzCelok() {
    const hv = this._keret('hivatal'), gy = this.J.V.anchors?.['csutortok:raktar'] || this.J.V.anchors?.['major'];
    return {
      hivatal: { x: hv.x - 0.6, z: hv.z, epulet: { w: 9, d: 7, mag: 7, dx: 6.5, dz: 0, teto: 7.2 } },
      gyari: gy ? { x: gy.position.x, z: gy.position.z, epulet: { w: 12, d: 6, mag: 6, dx: 0, dz: -6, kek: true, teto: 5.5 } } : { x: -284, z: 122, epulet: { w: 12, d: 6, mag: 6, dx: 0, dz: -6, kek: true, teto: 5.5 } },
      pajta: { x: 7, z: -3.6, epulet: { w: 7, d: 4.6, mag: 5, dx: 0, dz: -3.6 } },
    };
  }
  _tuzBe() {
    const H = this.H, J = this.J;
    for (const id of Object.keys(this.fig)) this._figTorol(id);
    if (!H.tuzIndult) { H.tuzIndult = true; this._sms(TUZ_SMS.ki, TUZ_SMS.szoveg); this._mondS(TUZ_KANNA, 2.2); const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440; H.hatarPerc = nap0 + H7.tuz.hatarOra * 60; }
    // a már égő helyek (betöltés után is) újra lángolnak
    const C = this._tuzCelok(); for (const k of H7.tuz.celok) if (H.tuz[k]) this._tuzGyujtas(k, C[k], true);
    this.ont = 0; H.fazis = null;
  }
  _tuzKozel() {
    const H = this.H, p = this.J.jatekosPoz(), C = this._tuzCelok(); let best = null, bd = 1e9;
    for (const k of H7.tuz.celok) { if (H.tuz[k]) continue; const d = tav(p, C[k].x, C[k].z); if (d < bd) { bd = d; best = k; } }
    return best ? { k: best, d: bd, c: C[best] } : null;
  }
  _tuzGyujt(dt) {
    const H = this.H, J = this.J; if (H.kudarc) return;
    if (H.hatarPerc && this.E.now() > H.hatarPerc && !H.tuz.mind) { this._kudarc('Napnyugta. Dzsenifer egyedül ment el, a pénzzel. A csónak üres volt, te nem.', 'R: újra (két órát kapsz)'); return; }
    const k = this._tuzKozel(); if (!k) { if (!this.tuzKesz) { this.tuzKesz = true; H.tuz.mind = true; this._utan(3.0, () => { if (this.L?.id === 'tuz_gyujt') this._kov(); }); } return; }
    const kozel = k.d < H7.tav.tuz && !J.jarmuvek?.vezet, tart = kozel && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    if (kozel && !this.tocsa) { const t = KL.benzinTocsa(); this._kellek('tocsa', t, k.c.x, k.c.z, 0.03, 0); this.tocsa = k.k; this.ont = 0; }
    if (this.tocsa && this.tocsa !== k.k) { this._kellekTorol('tocsa'); this.tocsa = null; this.ont = 0; }
    this.ont = Math.max(0, (this.ont || 0) + (tart ? dt : -dt * 0.3));
    this.kellek.tocsa?.userData.n?.(Math.min(1, this.ont / H7.tuz.ontMp));
    if (tart && !this.ontHang) { this.ontHang = true; J.hang?.play?.('toltes', { pos: [k.c.x, 0.3, k.c.z], vol: 0.55, rate: 0.55 }); this._napl('ont', true); }
    if (!tart) this.ontHang = false;
    if (this.ont >= H7.tuz.ontMp) { this._kellekTorol('tocsa'); this.tocsa = null; this.ont = 0; this._tuzGyujtas(k.k, k.c, false); }
  }
  _tuzGyujtas(k, c, csendben) {
    const H = this.H, J = this.J; if (this.tuzek[k]) return;
    const e = c.epulet, x = c.x + e.dx, z = c.z + e.dz;
    const t = KL.tuz({ w: e.w, d: e.d, mag: e.mag, nl: 110, nf: 46, ns: 40, fenyR: 34, fenyI: 14, kek: !!e.kek, fustMag: 70 });
    t.position.set(x, this._talaj(x, z), z); J.scene.add(t); this.atv.sajat(t);
    const kis = KL.tuz({ w: 1.6, d: 1.6, mag: 1.6, nl: 30, nf: 10, ns: 12, fenyR: 10, fenyI: 4, kek: !!e.kek, fustMag: 8 }); kis.position.set(c.x, this._talaj(c.x, c.z), c.z); J.scene.add(kis); this.atv.sajat(kis);
    // a füstoszlop a falu fölött (messziről, a légifelvételről is: a játékos tettének látható nyoma)
    const fo = KL.fustoszlop({ mag: 160, n: 26 }); fo.position.set(x, this._talaj(x, z) + e.mag * 0.8, z); J.scene.add(fo); this.atv.sajat(fo); fo.userData.ero(csendben ? 1 : 0.2);
    if (csendben) for (let i = 0; i < 60; i++) fo.userData.update(0.5);
    // zárt épületnél a láng a tetőn is kicsap (a falak mögötti tűz kívülről alig látszott, képpel)
    const teto = e.teto ? KL.tuz({ w: e.w * 0.85, d: e.d * 0.8, mag: e.mag * 0.8, nl: 90, nf: 20, ns: 30, fenyR: 30, fenyI: 10, kek: !!e.kek, fustMag: 40 }) : null;
    if (teto) { teto.position.set(x, this._talaj(x, z) + e.teto, z); J.scene.add(teto); this.atv.sajat(teto); teto.userData.ero(csendben ? 1 : 0.1); if (!csendben) this._utan(1.5, () => teto.userData.ero(1)); }
    const both = { userData: { update: dt => { t.userData.update(dt); kis.userData.update(dt); fo.userData.update(dt); teto?.userData.update(dt); }, torol: () => { t.userData.torol(); kis.userData.torol(); fo.userData.torol(); teto?.userData.torol(); } } };
    this.tuzek[k] = { obj: both, hang: J.hang?.loop?.('tuz', { pos: [x, 2, z], ero: 1, vol: 1.0 }) || null, t, kis };
    t.userData.ero(csendben ? 1 : 0.15); kis.userData.ero(1); if (csendben) { for (let i = 0; i < 40; i++) t.userData.update(0.25); }
    else { this.anim.push({ t: 0, dur: 4, f: u => t.userData.ero(0.15 + 0.85 * easeOut(u)) }); fo.userData.ero(1); }
    if (csendben) return;
    H.tuz[k] = true;
    J.hang?.play?.('dugo_ki', { pos: [c.x, 0.5, c.z], vol: 1, rate: 0.4 });
    J.razas?.(0.5);
    J.csiny?.hat?.pamacsok?.(new THREE.Vector3(c.x, this._talaj(c.x, c.z) + 0.6, c.z), 16, 0xff9a40, { r: 1.2, fel: 2.4, mp: 0.9, alfa: 0.6, seb: 3.2 });
    this._napl('tuz:' + k, true);
    J.emlekezet?.cimke(J.E.day(), 'bekes', 'tuz_' + k);
    const s = TUZ_CELOK[k].kesz;
    // ki menekül, ki néz: a Hivatalból Lajos és a jegyző, a pajtánál Kovács bácsi
    if (k === 'hivatal') for (const [id, dz] of [['lajos', -1.2], ['jegyzo', 1.2]]) { const [fx, fz] = [x - 4.5, z + dz], f = this._uj(id, figuraSpec(id), fx, fz, -Math.PI / 2, { pontos: true, sebezhetetlen: true }); f.alapKlip = 'all'; f.setal(fx - 40, fz + dz * 6, null, () => this._figTorol(id), 3.0); f.sz.anim('rohan'); }
    if (k === 'pajta') { const f = this._uj('kovacs', figuraSpec('kovacs'), 2.0, 14.5, Math.PI, { sebezhetetlen: true }); f.nez(new THREE.Vector3(x, 3, z)); }
    this._mondS(s, 1.5);
    this._cetliMutat(4);
  }
  _csonakBe() {
    const H = this.H, J = this.J; H.fazis = null;
    this._figTorol('kovacs');
    const C = this._keret('csonak'), cs = KL.csonak(); this._kellek('csonak', cs, C.x, C.z, C.y - 0.32, C.ry, true);
    const [ux, uz] = this._w(C, 0, -0.7);
    const d = this._uj('dzsenifer', figuraSpec('dzsenifer'), ux, uz, C.ry + Math.PI, { pontos: true, y: C.y + 0.05, sebezhetetlen: true });
    d.ultet(); d.obj.position.y = C.y + 0.04;
    this._integetT = 0;
  }
  _tuzCsonak(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), C = this._keret('csonak'); if (H.kudarc || H.fazis) return;
    this._integetT -= dt;
    const d = tav(p, C.x, C.z), f = this.fig.dzsenifer;
    if (d < 30 && this._integetT <= 0 && f) { this._integetT = 6; f.sz.anim('integet', { utana: 'ul' }); if (!this.dzsSzolt) { this.dzsSzolt = true; this._mond('dzsenifer', 'Na végre. Szállj be. A köd nem vár, és én se.', 3.6); } }
  }
  _csonakBeszall() {
    const H = this.H, C = this._keret('csonak'), p = this.J.jatekosPoz(); if (this.L?.id !== 'tuz_csonak' || H.fazis || tav(p, C.x, C.z) > H7.tav.csonak + 1.5) return false;
    H.fazis = 'csonak'; this._napl('csonak', true);
    this._vegAtv('tuz');
    return true;
  }

  // ================================================================ záró átvezetők (több helyszín, eseményekkel rendezve)
  _vegAtv(ag) {
    const H = this.H, J = this.J;
    H.fazis = 'veg'; H.lepes = LI('vege') - 0; this.belepve = H.lepes;   // a lépésgép a 'vege'-n áll; a zárókártya az átvezető után
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    this._verVege();
    const def = ag === 'sajto' ? this._vegSajto() : ag === 'ur' ? this._vegUr() : this._vegTuz();
    this._napl('atv+veg_' + ag);
    this.atv.indit(def.def, {
      sajat: this._sajat(),
      esemeny: e => def.esemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-veg_' + ag); def.vege?.(); this._kodVissza(); this.zaras(); },
    });
  }
  /** A takarás helye (az átvezető egy pontot ismer): vágáskor áttesszük. */
  _takarIde(x, z, r = 26) { if (this.atv.fut || this.atv.takarT !== undefined) { this.atv._mutat?.(); this.atv.takarT = { pos: [x, z], r }; } }
  _vegSajto() {
    const J = this.J;
    const ujs = KL.ujsagTex();
    // 1. Kovácsné a kerítésnél (Kovácsék kapuja a Fő út felől), 2. a kocsma terasza, 3. a Hivatal lépcsője, 4. a cella (a föld alatt)
    // Kovácsné az udvarán (a pörzsölő és az út között), a kocsma sörkertjének középső asztala (falu.js: 212,5; 9,2)
    const kv = [-26.0, 8.0], ko = [212.5, 9.2], hv = this._keret('hivatal'), ce = [-140, 330], cy = -32;
    const cellaY = this._talaj(ce[0], ce[1]) + cy;
    const sor = (id, x, z, ry, o = {}) => { const f = this._uj(id, figuraSpec(id.replace(/\d$/, '') === 'falusi' ? id : id), x, z, ry, { pontos: true, sebezhetetlen: true, ...o }); return f; };
    // kézben tartott újság nincs: a telefonáló és az álló pózban átmetszette a testet (képpel, 2026-12-14); az újság az asztalon fekszik
    const ujsagAsztalra = (nev, x, z, ry) => { const u = KL.ujsag(ujs); u.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(u); u.position.y = 0.01; this._kellek(nev, g, x, z, 0.785, ry); };
    const k = (pos, nez, fov, t, vagas) => ({ t, vagas, pos, nez, fov });
    const def = { ...ATV_VEG_SAJTO, takar: { pos: kv, r: 22 },
      kamera: [
        k([kv[0] + 1.8, 1.6, kv[1] + 3.4], [kv[0], 1.45, kv[1]], 36, 0), k([kv[0] + 1.5, 1.58, kv[1] + 2.8], [kv[0], 1.45, kv[1]], 31, 7.9),
        k([ko[0] - 1.2, 2.1, ko[1] + 4.6], [ko[0], 1.0, ko[1]], 42, 8.0, true), k([ko[0] - 0.9, 1.95, ko[1] + 4.0], [ko[0], 1.0, ko[1]], 37, 15.9),
        k([hv.x - 9, 2.2, hv.z + 4], [hv.x + 2, 2.6, hv.z], 42, 16.0, true), k([hv.x - 8, 2.0, hv.z + 3], [hv.x + 2, 2.4, hv.z], 38, 24.9),
        k([ce[0] - 1.1, cy + 1.55, ce[1] + 1.7], [ce[0] + 1.15, cy + 0.85, ce[1] - 0.7], 46, 25.0, true), k([ce[0] - 0.85, cy + 1.48, ce[1] + 1.4], [ce[0] + 1.15, cy + 0.85, ce[1] - 0.7], 41, 29.9),
        // záró kép: a rácsos ablak fénye, alatta a priccs széle (a cím ide kerül, nem az arcra)
        k([ce[0] - 1.0, cy + 1.0, ce[1] + 1.6], [ce[0] + 0.6, cy + 1.85, ce[1] - 2.0], 58, 30.0, true), k([ce[0] - 0.9, cy + 0.98, ce[1] + 1.45], [ce[0] + 0.6, cy + 1.95, ce[1] - 2.0], 54, 34),
      ],
      sorok: ATV_VEG_SAJTO.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })),
      esemeny: [{ t: 0, mit: 's1' }, { t: 7.95, mit: 's2' }, { t: 15.95, mit: 's3' }, { t: 24.95, mit: 's4' }] };
    return { def, esemeny: e => {
      if (e.mit === 's1') { for (const id of Object.keys(this.fig)) this._figTorol(id); for (const v of Object.keys(this.jarmu)) { this._jarmuTorol(this.jarmu[v]); delete this.jarmu[v]; } this.szirenaH?.stop?.(0.5); this.szirenaH = null;
        // telefonon olvassa fel Bözsinek (a sor szerint), a kamera felé fordulva
        const f = sor('kovacsne', kv[0], kv[1], Math.atan2(1.8, 3.4) - 0.25); f.alapKlip = 'telefonal'; f.sz.anim('telefonal', { atmenet: 0.01 }); this._takarIde(kv[0], kv[1], 22); }
      if (e.mit === 's2') { this._figTorol('kovacsne'); 
        // a sörasztal körül állnak (az asztalon kiterítve két példány, egy a kocsmárosnál): senki nem beszél, mindenki olvas
        ujsagAsztalra('ujsag2', ko[0] - 0.45, ko[1] + 0.05, 0.3); ujsagAsztalra('ujsag3', ko[0] + 0.55, ko[1] - 0.1, -0.4);
        const kozep = (x, z) => Math.atan2(ko[0] - x, ko[1] - z);
        [['falusi1', -1.75, 0.15, 'karba'], ['falusi3', 1.75, 0.0, 'all'], ['falusi2', 0.2, -1.45, 'telefonal']].forEach(([id, dx, dz, klip]) => {
          const x = ko[0] + dx, z = ko[1] + dz, f = sor(id, x, z, kozep(x, z)); f.alapKlip = klip; f.sz.anim(klip, { atmenet: 0.01 }); f.nez(new THREE.Vector3(ko[0], this._talaj(ko[0], ko[1]) + 0.8, ko[1])); });
        this._takarIde(ko[0], ko[1], 24); }
      if (e.mit === 's3') { for (const id of ['falusi1', 'falusi2', 'falusi3']) this._figTorol(id); for (const n of ['ujsag2', 'ujsag3']) this._kellekTorol(n);
        const [lx, lz] = [hv.x + 1.5, hv.z + 0.8]; const l = sor('lajos', lx, lz, -Math.PI / 2); l.setal(hv.x - 9, hv.z + 5, null, null, 0.9);
        const doboz = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.36), new THREE.MeshStandardMaterial({ color: 0xa88a5a, roughness: 0.9 })); doboz.castShadow = true; this.kellek.lajosDoboz = doboz; l.sz.anim('cipel', { sebesseg: 0.9 }); l.sz.fog(doboz, 'R', { poz: [-0.16, -0.14, 0.16] }); this.lajosDoboz = true;   // a dobozt viszi (Walk_Carry), nem lebeg
        const j = sor('jegyzo', hv.x + 2.4, hv.z - 1.0, -Math.PI / 2 + 0.3); j.sz.anim('csipore');
        this._takarIde(hv.x, hv.z, 26); }
      if (e.mit === 's4') { this._figTorol('lajos'); this._figTorol('jegyzo'); this._kellekTorol('lajosDoboz'); this.lajosDoboz = false;
        const C = KL.cella(); this._kellek('cella', C, ce[0], ce[1], cellaY, 0, true);
        const [px, py, pz] = C.userData.priccs; const f = this._uj('jatekos', figuraSpec('jatekos', J), ce[0] + px, ce[1] + pz, -Math.PI / 2, { pontos: true, y: cellaY + 0.02, sebezhetetlen: true, lenyeges: true });
        f.ultet(); f.obj.position.y = cellaY + py - 0.39;   // a comb a pokrócon (−0,46-nál a deszkába süllyedt, képpel)
        this._takarIde(ce[0], ce[1], 8); }
    }, vege: () => { this._figTorol('jatekos'); this._kellekTorol('cella'); } };
  }
  _vegUr() {
    const J = this.J, S = this._keret('stegVeg'), K = this._hivatalKeret();
    const k = (pos, nez, fov, t, vagas) => ({ t, vagas, pos, nez, fov });
    const vx = S.x + 6, vz = S.z;
    const y0 = K.belter ? K.h.Y : this._talaj(...K.lajos);
    const pk = K.belter ? K.portre : [K.lajos[0] + 2, K.lajos[1]];
    const pr = K.belter ? K.h.ry - Math.PI / 2 : 0;   // a jobb oldalfal: a kép −x felé (a ház helyi rendszerében) néz
    const elott = K.belter ? hazbol(K.h, K.h.W / 2 - K.h.t - 2.4, 1.4) : [pk[0] - 2.4, pk[1]];
    const kam = K.belter ? hazbol(K.h, K.h.W / 2 - K.h.t - 4.6, 2.6) : [pk[0] - 4.6, pk[1] + 1.2];
    const dy = y0 - this._talaj(kam[0], kam[1]);
    const def = { ...ATV_VEG_UR, takar: { pos: [vx, vz], r: 24 },
      kamera: [
        k([vx - 7, 1.0, vz - 4], [vx, -0.3, vz], 40, 0), k([vx - 6, 0.9, vz - 3], [vx, -0.3, vz], 36, 8.4),
        k([kam[0], dy + 1.6, kam[1]], [pk[0], dy + 1.75, pk[1]], 44, 8.5, true), k([elott[0] - 0.4, dy + 1.65, elott[1] + 0.3], [pk[0], dy + 1.75, pk[1]], 36, 15.2),
        k([elott[0], dy + 1.62, elott[1]], [pk[0], dy + 1.75, pk[1]], 40, 15.3, true), k([elott[0], dy + 1.66, elott[1]], [pk[0], dy + 1.76, pk[1]], 31, 27.8),
        k([elott[0] - 0.2, dy + 1.86, elott[1]], [pk[0], dy + 1.9, pk[1]], 27, 27.9, true), k([elott[0], dy + 1.88, elott[1]], [pk[0], dy + 1.92, pk[1]], 21, 36),
      ],
      sorok: ATV_VEG_UR.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })),
      esemeny: [{ t: 0, mit: 'u1' }, { t: 8.45, mit: 'u2' }] };
    return { def, esemeny: e => {
      if (e.mit === 'u1') { for (const id of Object.keys(this.fig)) this._figTorol(id); for (const v of Object.keys(this.jarmu)) { this._jarmuTorol(this.jarmu[v]); delete this.jarmu[v]; }
        if (J.kezek?.targyId === 'evezo') J.kezek.kezbe(null);
        const ev = KL.evezo(); ev.rotation.set(Math.PI / 2, 0, 0.6); this._kellek('vizEvezo', ev, vx, vz, this._keret('steg').y - 0.58, 0.4, true);
        this.anim.push({ t: 0, dur: 8.4, f: u => { ev.position.x = vx + u * 1.6; ev.rotation.z = 0.6 + u * 0.3; } });
        this._takarIde(vx, vz, 24); }
      if (e.mit === 'u2') { this._kellekTorol('vizEvezo');
        const tex = this._portreTex(); const a = KL.arckep(tex); this._kellek('arckep', a, pk[0], pk[1], y0 + 1.75, pr, true);
        // Kovácsné (a tálcával) kivéve: az ügyfélszolgálat padjai közé állítva átmetszette a széket, a tálca nem fogható
        // hitelesen; a sorai a képen kívülről szólnak, a kép az arcképé. Jó változathoz: üres falszakasz és tálcatartó klip.
        this._takarIde(elott[0], elott[1], 14); }
    }, vege: () => {} };
  }
  /** Az arckép textúrája: a játékos figurája a renderelőn (fej és váll, meleg fény, sötét háttér), festményszűrővel. */
  _portreTex() {
    const J = this.J, r = J.G?.r;
    const W = 540, H = 690;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    try {
      if (!r) throw new Error('nincs renderelő');
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2a1a10);
      const f = new Figura({ ...J, scene: sc, G: null, V: { talaj: () => 0 } }, figuraSpec('jatekos', J), 0, 0, 0);
      f.sz.anim('all', { atmenet: 0.01 }); f.sz.mixer?.update(0.5); f.sz.update?.(0.016);
      sc.add(new THREE.HemisphereLight(0xfff4ea, 0x2a1a10, 1.2)); const d = new THREE.DirectionalLight(0xfff0e0, 2.6); d.position.set(-1.5, 2.4, 2.2); sc.add(d);
      const fej = f.sz.cs?.Head?.getWorldPosition(new THREE.Vector3()) || new THREE.Vector3(0, 1.62, 0);
      const cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 20); cam.position.set(0.22, fej.y - 0.02, 1.75); cam.lookAt(0, fej.y - 0.16, 0);
      const rt = new THREE.WebGLRenderTarget(W, H); const px = new Uint8Array(W * H * 4);
      const tm = r.toneMapping; r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); r.setRenderTarget(null); r.toneMapping = tm;
      const img = c.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, t = (y * W + x) * 4; img.data[t] = px[s]; img.data[t + 1] = px[s + 1]; img.data[t + 2] = px[s + 2]; img.data[t + 3] = 255; }
      c.putImageData(img, 0, 0);
      rt.dispose(); f.torol();
    } catch (e) {
      // tartalék: sötét háttér, sziluett
      c.fillStyle = '#2a1a10'; c.fillRect(0, 0, W, H); c.fillStyle = '#5a3a24'; c.beginPath(); c.ellipse(W / 2, H * 0.36, 70, 88, 0, 0, 7); c.fill(); c.fillRect(W / 2 - 120, H * 0.58, 240, H * 0.5);
    }
    // festményszűrő: meleg tónus, ecsetvonás-szerű zaj, vignetta, lakkfény
    const d = c.getImageData(0, 0, W, H), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - 0.5) * 18; p[i] = Math.min(255, p[i] * 1.02 + 5 + n); p[i + 1] = Math.min(255, p[i + 1] * 0.99 + 3 + n); p[i + 2] = Math.min(255, p[i + 2] * 0.9 + n); }
    c.putImageData(d, 0, 0);
    c.globalAlpha = 0.08; for (let i = 0; i < 1400; i++) { c.strokeStyle = Math.random() < 0.5 ? '#000' : '#fff'; c.lineWidth = 1 + Math.random() * 2; const x = Math.random() * W, y = Math.random() * H, a = Math.random() * 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); c.stroke(); }
    c.globalAlpha = 1;
    const g = c.createRadialGradient(W / 2, H * 0.42, W * 0.25, W / 2, H / 2, W * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,5,0,0.75)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  _vegTuz() {
    const J = this.J, C = this._keret('csonak'), S = this._keret('steg'), cel = this._tuzCelok();
    const k = (pos, nez, fov, t, vagas) => ({ t, vagas, pos, nez, fov });
    const hv = cel.hivatal, pj = cel.pajta;
    // a csónak útja: a holtág ívén északkelet felé, ki a ködbe
    const ut = u => { const H = { cx: 334, cz: -690, R: 62 }, a = Math.PI - u * 0.9; return [H.cx + H.R * Math.cos(a), H.cz - H.R * Math.sin(a) * 0.0 + (H.R * Math.sin(Math.PI - a)) * -1]; };
    const def = { ...ATV_VEG_TUZ, takar: { pos: [C.x, C.z], r: 30 },
      kamera: [
        k([130, 150, -300], [140, 30, 110], 64, 0), k([128, 146, -290], [140, 32, 115], 62, 7.4),
        k([C.x - 5.5, 2.9, C.z + 3.6], [C.x + 1, 1.7, C.z], 40, 7.5, true), k([C.x - 4.0, 2.8, C.z + 4.8], [C.x + 7, 1.7, C.z + 2], 36, 19.4),   // a nézőpont a meder fölött mérve (a víz ~1 m mély)
        k([hv.x - 30, 7.5, hv.z + 3], [hv.x + 6, 6, hv.z], 48, 19.5, true), k([hv.x - 27, 7.0, hv.z + 2.5], [hv.x + 6, 6.5, hv.z], 45, 24.4),
        k([pj.x + 16, 3.4, pj.z + 22], [pj.x, 3.2, pj.z - 3], 44, 24.5, true), k([pj.x + 14, 3.2, pj.z + 19], [pj.x, 3.2, pj.z - 3], 42, 28.9),
        k([S.x - 8, 2.6, S.z - 2], [S.x + 40, 0.6, S.z + 10], 48, 29.0, true), k([S.x - 9, 2.8, S.z - 2.5], [S.x + 40, 0.8, S.z + 10], 46, 40),
      ],
      sorok: ATV_VEG_TUZ.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })),
      esemeny: [{ t: 0, mit: 't1' }, { t: 7.45, mit: 't2' }, { t: 19.45, mit: 't3' }, { t: 24.45, mit: 't4' }, { t: 28.95, mit: 't5' }] };
    let csonak = null, dz = null, jt = null, t0 = 0;
    const csonakUt = u => { const a = Math.PI - 0.06 - u * 0.95, R = 62; return [334 + R * Math.cos(a), -690 - R * Math.sin(a) * 0.6, a]; };
    return { def, esemeny: e => {
      if (e.mit === 't1') { for (const id of Object.keys(this.fig)) if (id !== 'dzsenifer') this._figTorol(id); this._takarIde(140, 90, 1); this._kod(0.0); }
      if (e.mit === 't2') {
        csonak = this.kellek.csonak; dz = this.fig.dzsenifer;
        if (csonak) {
          const [jx, jz] = this._w(C, 0, 0.55);
          jt = this._uj('jatekos', figuraSpec('jatekos', J), jx, jz, C.ry, { pontos: true, y: C.y + 0.05, sebezhetetlen: true, lenyeges: true }); jt.ultet(); jt.obj.position.y = C.y + 0.04;
          const ev = KL.evezo(); ev.rotation.set(0, 0, 1.2); csonak.add(ev); ev.position.set(0.7, 0.5, -0.6);
          const ev2 = KL.evezo(); ev2.rotation.set(0, 0, -1.2); csonak.add(ev2); ev2.position.set(-0.7, 0.5, -0.6);
          this.csonakEv = [ev, ev2];
          this.anim.push({ t: 0, dur: 32, f: u => {
            const s = u * 0.9, x = C.x + Math.sin(C.ry) * s * 40, z = C.z + Math.cos(C.ry) * s * 40 + Math.sin(u * 3) * 1.2;
            csonak.position.x = x; csonak.position.z = z; csonak.rotation.z = Math.sin(u * 40) * 0.02;
            const W = (lx, lz) => { const c = Math.cos(csonak.rotation.y), sn = Math.sin(csonak.rotation.y); return [x + lx * c + lz * sn, z - lx * sn + lz * c]; };
            if (dz?.obj.parent) { const [a, b] = W(0, -0.7); dz.obj.position.x = a; dz.obj.position.z = b; }
            if (jt?.obj.parent) { const [a, b] = W(0, 0.55); jt.obj.position.x = a; jt.obj.position.z = b; }
            for (const [i, ev] of this.csonakEv.entries()) ev.rotation.x = Math.sin(u * 60 + i * Math.PI) * 0.4;
          } });
        }
        this._takarIde(C.x + 10, C.z, 40); this._kod(0.35);
      }
      if (e.mit === 't3') { this._takarIde(hv.x, hv.z, 30); this._kod(0.0); }
      if (e.mit === 't4') { this._takarIde(pj.x, pj.z, 30); }
      if (e.mit === 't5') { this._takarIde(S.x + 20, S.z, 50); this.anim.push({ t: 0, dur: 11, f: u => this._kod(0.4 + u * 0.6) });
        // a köd a holtág fölött: a csónak útja előtt sűrűsödik (a jelenet ködje mellett látható, úszó foltok)
        const kf = KL.kodfal({ w: 80, d: 46 }); this._kellek('kodfal', kf, S.x + 42, S.z + 6, this._keret('steg').y - 0.4, 0, true);
        this.anim.push({ t: 0, dur: 10, f: u => kf.userData.k(0.15 + 0.85 * easeInOut(u)) }); }
    }, vege: () => { this._figTorol('jatekos'); this._kellekTorol('kodfal'); } };
  }
  /** Köd (0–1): a jelenet ködjét ideiglenesen sűrítjük; _kodVissza visszaállítja. */
  _kod(k) {
    const sc = this.J.scene, f = sc.fog; if (!f) return;
    if (!this.kod0) this.kod0 = { d: f.density, n: f.near, f: f.far, c: f.color.clone() };
    const K = this.kod0;
    if (f.isFogExp2) f.density = K.d + k * 0.05; else { f.near = K.n * (1 - k * 0.97); f.far = Math.max(K.n * (1 - k * 0.97) + 8, K.f * (1 - k * 0.94)); }
    f.color.copy(K.c).lerp(new THREE.Color(0xc8ccce), k * 0.7);
  }
  _kodVissza() { const f = this.J.scene.fog, K = this.kod0; if (!f || !K) return; if (f.isFogExp2) f.density = K.d; else { f.near = K.n; f.far = K.f; } f.color.copy(K.c); this.kod0 = null; }

  // ================================================================ döntések (D_ERNO, D_VEGE, D_LAJOS)
  _dontesMutat(D) {
    const J = this.J, H = this.H, el = q('.tt-valasz');
    H.fazis = 'dontes'; this.dontesD = D;
    el.innerHTML = '';
    D.valaszok.forEach((o, i) => { const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<kbd>${i + 1}</kbd><span></span>`; b.querySelector('span').textContent = o.szoveg; el.appendChild(b); });
    const tipp = document.createElement('div'); tipp.className = 'tt-tipp'; tipp.textContent = D.valaszok.length === 3 ? '1–3' : '1–2'; el.appendChild(tipp);
    el.classList.add('be');
    sor(null, D.kerdes);
    J.zar(true);
    this._napl('dontes+');
  }
  valaszt(i) {
    const J = this.J, H = this.H; if (H?.fazis !== 'dontes') return false;
    const D = this.dontesD, o = D?.valaszok[i]; if (!o) return false;
    q('.tt-valasz').classList.remove('be'); sorKi();
    J.hang?.play?.('ui_click', { pitch: 1.2, vol: 0.6 });
    J.zar(false);
    this._napl('valasz:' + o.id, true);
    H.fazis = 'akcio'; this.dontesD = null;
    if (D === D_ERNO) return this._ernoValaszt(o);
    if (D === D_VEGE) return this._vegeValaszt(o);
    if (D === D_LAJOS) return this._lajosValaszt(o);
    return false;
  }

  // ================================================================ kudarc, újra
  _kudarc(ok, alatta) {
    const H = this.H; if (H.kudarc) return;
    H.kudarc = ok; H.kudarcDb = (H.kudarcDb || 0) + 1;
    this._verVege();
    this.gyariH?.stop?.(0.4); this.gyariH = null;
    this._kartya('Elbukott', ok, alatta, 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    this._napl('kudarc', true);
  }
  ujra() {
    const H = this.H; if (!H?.kudarc) return false;
    const vissza = () => {
      H.ujra = (H.ujra || 0) + 1; H.kudarc = null; this._kartyaKi();
      const J = this.J, Er = J.eroszak, L = this.L?.id;
      if (Er) { const P = Er.jatekosAll; P.hp = P.max; P.ko = false; Er.hud?.ko.classList.remove('be'); if (Er._zaroltuk) { J.zarolva = false; Er._zaroltuk = false; } }
      if (L === 'tuz_gyujt') { const E = this.E; H.hatarPerc = E.now() + 120; this._napl('ujra', true); return; }
      // a többi: a lépés eleje (a díszlet újra)
      if (L === 'vadaszok') { this._torolMind(); H.fazis = null; H.vadasz = null; this.belepve = -1; for (const n of NYOMOK) if (H.nyom[n.id] === false && this._nyomVolt?.[n.id] === null) H.nyom[n.id] = null; }
      else if (L === 'hid') { this._torolMind(); H.fazis = null; H.erno = null; this.belepve = -1; }
      else if (L === 'sajto_uldozes') { this._torolMind(); H.fazis = null; this.belepve = -1; this.sajtoSor2 = false; }
      else if (L === 'ur_hivatal') { this._torolMind(); H.fazis = null; H.lajos = null; this.belepve = -1; }
      else if (L === 'ur_steg' || L === 'ur_viz') { this._torolMind(); H.lepes = LI('ur_steg'); H.fazis = null; H.viz = {}; this.belepve = -1; this.vizKesz = false; }
      this._napl('ujra', true);
    };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }

  // ================================================================ a hét zárókártyája, stáblista
  _het() {
    const TS = this.TS, J = this.J, Sz = J.emlekezet?.szamok() || { oles: 0, ko: 0, napok: {} };
    const nap0 = (this.H?.nap ?? J.E.day()) - 6;
    const sorok = NAPSOR.map((id, i) => {
      const N = TS?.[id], em = Sz.napok?.[nap0 + i] || Sz.napok?.[String(nap0 + i)];
      let c = N?.cimke || null;
      if (!c && em) c = em.cimke || (em.oles ? 'veres' : em.ko ? 'vegyes' : null);
      if (!c) c = 'bekes';
      if (c === 'véres') c = 'veres'; if (c === 'békés') c = 'bekes';
      return { id, c };
    });
    const bekes = sorok.filter(s => s.c === 'bekes').length, veres = sorok.filter(s => s.c === 'veres').length;
    const arany = bekes > veres + 1 ? 'bekes' : veres > bekes + 1 ? 'veres' : bekes >= veres ? (veres ? 'vegyes' : 'bekes') : 'vegyes';
    return { sorok, bekes, veres, vegyes: 7 - bekes - veres, arany, oles: Sz.oles || 0, ko: Sz.ko || 0, penz: Math.round(J.E.core.money) };
  }
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras'; H.lepes = LI('vege'); this.belepve = H.lepes;
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H7.ido.este * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const Sz = J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
      const ag = H.befejezes || 'sajto';
      const c = (Sz.ma.oles || 0) >= H7.veresHatar || ag === 'ur' ? 'veres' : (Sz.ma.ko || 0) ? 'vegyes' : 'bekes';
      H.cimke = c; J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      const het = this._het(); H.szam = { oles: Sz.ma.oles || 0, ko: Sz.ma.ko || 0, penz: het.penz, het: { bekes: het.bekes, vegyes: het.vegyes, veres: het.veres, oles: het.oles, ko: het.ko } };
      const Z = ZARAS_VASARNAP, el = q('.v7-zaras');
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = Z.befejezes[ag];
      el.querySelector('.itelet').textContent = Z.itelet[ag];
      const tb = el.querySelector('table.het'); tb.innerHTML = '';
      const NEVC = { bekes: 'békés', vegyes: 'vegyes', veres: 'véres' };
      for (const s of het.sorok) { const tr = document.createElement('tr'); const a = document.createElement('td'), b = document.createElement('td'); a.textContent = Z.napNev[s.id]; b.textContent = NEVC[s.c]; b.className = s.c; tr.append(a, b); tb.appendChild(tr); }
      el.querySelector('.szam').textContent = `Békés nap: ${het.bekes} · vegyes: ${het.vegyes} · véres: ${het.veres} · halott: ${het.oles} · kiütve: ${het.ko} · pénz: ${FT(het.penz)} Ft`;
      el.querySelector('.nev').textContent = 'A falu szerint: ' + Z.nev[het.arany][ag];
      el.querySelector('.kov').textContent = Z.tovabb;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      this._napl('zaras', true);
    };
    J.fade ? J.fade(megy) : megy();
    return true;
  }
  zarasCsuk() {
    const H = this.H; if (H?.fazis !== 'zaras' || !q('.v7-zaras').classList.contains('be')) return false;
    q('.v7-zaras').classList.remove('be');
    H.kesz = true; H.lepes = K_VASARNAP.lepesek.length; this.E.s.idoSzorzo = 1;
    this._torolMind(); this._hudKi(); q('.h1-cetli').classList.remove('be');
    this._stabIndit();
    return true;
  }
  _stabIndit() {
    const J = this.J, H = this.H; if (!H) return;
    this.stab = { t: 0, gyors: 1 }; H.stab = true;
    q('.v7-stab').classList.add('be');
    J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
    this._napl('stab+', true);
  }
  _stabLep(dt) {
    const S = this.stab; if (!S) return;
    const el = q('.v7-stab-g'); if (!el) return;
    if (this.stabTart != null && performance.now() - this.stabTart > 1000) S.t = H7.stablistaMp + 1;
    S.t += dt * S.gyors;
    const u = Math.min(1, S.t / H7.stablistaMp), h = el.offsetHeight + innerHeight;
    el.style.transform = `translateY(${-u * h}px)`;
    if (u >= 1) this._stabVege();
  }
  _stabVege() {
    const J = this.J; if (!this.stab) return;
    this.stab = null; q('.v7-stab').classList.remove('be');
    J.zar(false); if (J.ui?.el) J.ui.el.style.display = '';
    this._napl('stab-', true);
    J.felirat('SZABAD JÁTÉK', 'A hét véget ért. Kisüstfalva marad (ami megmaradt belőle).', 5);
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    const H = this.H, J = this.J;
    if (this.stab) { if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); if (this.stabTart == null) this.stabTart = performance.now(); } else if (['KeyE', 'Enter'].includes(e.code)) { e.preventDefault(); this.stab.gyors = 4; } return; }
    if (!H || H.kesz || J.mod !== 'jatek') return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (H.fazis === 'zaras' && q('.v7-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'dontes' && this.dontesD) { const n = this.dontesD.valaszok.length, m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= n) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (this.atv.fut) return;
    if (e.code === 'KeyR' && H.kudarc) { elnyel(); this.ujra(); return; }
    if (e.code !== 'KeyE' || J.zarolva) return;
    if (e.repeat) { if (this._eTartas()) elnyel(); return; }
    const L = this.L?.id;
    if ((L === 'nyomok' || L === 'vadaszok') && !J.jarmuvek?.vezet) { const n = this._nyomKozel(); if (n) { elnyel(); this._nyomFel(n); return; } }
    if (L === 'ur_steg' && this._evezoFel()) { elnyel(); return; }
    if (L === 'ur_viz' && this._vizbe()) { elnyel(); return; }
    if (L === 'tuz_csonak' && this._csonakBeszall()) { elnyel(); return; }
    if (this._eTartas()) { elnyel(); J.bemenet?.keys?.add('KeyE'); }
  }
  _eTartas() {
    const H = this.H, p = this.J.jatekosPoz(), L = this.L?.id; if (this.J.jarmuvek?.vezet) return false;
    if ((L === 'nyomok' || L === 'vadaszok') && H.nyom.konyveles == null) { const k = this._keret('kazal'); return tav(p, k.x, k.z) < H7.tav.kazal + 2.1; }
    if (L === 'tuz_gyujt') { const k = this._tuzKozel(); return !!k && k.d < H7.tav.tuz; }
    return false;
  }

  // ================================================================ gyerekek a harcok és a tüzek közelében: rejtve (kemény határ)
  _kozep() {
    const L = this.L?.id; if (!L) return null;
    if (['ebredes', 'nyomok', 'vadaszok'].includes(L)) { const k = this._keret('rejtek'); return [k.x, k.z]; }
    if (['hid', 'dontes'].includes(L)) { const k = this._keret('hid'); return [k.x + 15, k.z]; }
    if (['sajto_uldozes', 'sajto_atadas'].includes(L)) { const p = this.J.jatekosPoz(); return [p.x, p.z]; }
    if (L === 'ur_hivatal') { const k = this._keret('hivatal'); return [k.x, k.z]; }
    if (['ur_steg', 'ur_viz'].includes(L)) { const k = this._keret('steg'); return [k.x, k.z]; }
    if (L === 'tuz_gyujt') { const p = this.J.jatekosPoz(); return [p.x, p.z]; }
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
    const el = q('.kd-kartya'); if (!el) return;
    el.querySelector('small').textContent = fent; el.querySelector('b').textContent = cim; el.querySelector('span').textContent = alatta;
    el.classList.toggle('kudarc', marad); el.classList.add('be');
    clearTimeout(this.kartyaT); clearTimeout(this.T.hetfo?.kartyaT); clearTimeout(this.T.kedd?.kartyaT);
    this.kartyaIg = marad ? null : this.ora + mp;   // játékidőben (a terhelt gépen a valós idő elfutna)
  }
  _kartyaKi() { q('.kd-kartya')?.classList.remove('be', 'kudarc'); }
  _cel() {
    const J = this.J, H = this.H, L = this.L; if (!L) return null;
    const p = J.jatekosPoz();
    switch (L.id) {
      case 'ebredes': return null;
      case 'nyomok': case 'vadaszok': {
        if (L.id === 'vadaszok') {
          if (H.fazis === 'harc') { const n = this._nyomKozel(); return [n ? `E: ${NYOMOK.find(x => x.id === n).nev.toLowerCase()}` : 'Lajos emberei. Verd le őket, vagy tűnj el a kocsival.', null, null]; }
          if (H.fazis === 'uldoz') return ['A Gyári platósa a nyomodban. Rázd le.', null, null];
          return null;
        }
        const n = this._nyomKozel(); if (n) return [n === 'vallomas' ? 'E: Dzsenifer vallomása.' : `E: ${NYOMOK.find(x => x.id === n).nev.toLowerCase()}.`, null, null];
        const k = this._keret('kazal');
        if (H.nyom.konyveles == null && tav(p, k.x, k.z) < H7.tav.kazal + 2.1) return [this.kazal > 0.05 ? `Túrod a szénát… ${Math.round(Math.min(1, this.kazal / H7.nyom.kazalMp) * 100)}%` : 'Tartsd nyomva az E-t: a főkönyv a kazalban.', k.x, k.z];
        // a legközelebbi hiányzó nyom felé
        const C = this._nyomCel();
        const db = NYOMOK.filter(x => H.nyom[x.id] === true).length, ossz = NYOMOK.filter(x => H.nyom[x.id] !== false).length;
        return C ? [`A hét nyomai: ${db}/${ossz}. ${C.hol}`, C.x, C.z] : [L.cel, null, null];
      }
      case 'hid': {
        if (H.fazis === 'harc') return ['Ernő és Tóni. Ernőt csak kiütni lehet.', null, null];
        if (H.fazis) return null;
        const F = this._keret('hid'); return [L.cel, ...this._w(F, 0, 14)];
      }
      case 'dontes': return null;
      case 'sajto_uldozes': { const S = this._keret('szerk'), mar = Math.max(0, Math.round(H7.sajto.hatarMp - (this.uldT || 0))); return [`${L.cel} Még ${mar} mp.`, S.x, S.z]; }
      case 'sajto_atadas': return null;
      case 'ur_hivatal': { if (H.fazis === 'harc') return ['A testőrök, aztán Lajos. Lajost csak kiütni.', null, null]; if (H.fazis) return null; const K = this._hivatalKeret(); return [L.cel, ...K.lajos]; }
      case 'ur_steg': {
        if (H.fazis === 'harc') return [this.kellek.evezo ? (tav(p, this.kellek.evezo.position.x, this.kellek.evezo.position.z) < H7.tav.evezo ? 'E: az evező.' : 'Ernő rád jön, Lajos a csónakhoz fut. Az evező a stégen.') : this.lajosFut && !this._le('lajos') ? (this.lajosOldoz != null ? `Lajos a csónakot oldja! ${Math.max(0, Math.ceil(H7.steg.oldozMp - this.lajosOldoz))} mp.` : 'Lajos a csónakhoz fut. Ne engedd el.') : 'Ernő és Lajos. A holtágba velük.', null, null];
        if (H.fazis) return null;
        const F = this._keret('steg'); return [L.cel, F.x, F.z];
      }
      case 'ur_viz': {
        let best = null, bd = 1e9; for (const id of ['erno', 'lajos', 'toni']) { if (H.viz[id] || (id === 'toni' && !this.toniJott)) continue; const w = this._testHelye(id); if (!w) continue; const d = tav(p, w.x, w.z); if (d < bd) { bd = d; best = [id, w]; } }
        if (!best) return null;
        return [bd < H7.tav.test ? `E: ${NEV[best[0]].split(',')[0]} a holtágba.` : 'A testek a stégen. A holtág mély.', best[1].x, best[1].z];
      }
      case 'tuz_gyujt': {
        const k = this._tuzKozel(); if (!k) return null;
        const db = H7.tuz.celok.filter(x => H.tuz[x]).length, ora = H.hatarPerc ? Math.round(H.hatarPerc - this.E.now()) : 999, hat = ora < 120 ? ` Napnyugtáig ${Math.max(0, ora)} perc.` : '';
        if (k.d < H7.tav.tuz) return [this.ont > 0.05 ? `Öntöd a benzint… ${Math.round(Math.min(1, this.ont / H7.tuz.ontMp) * 100)}%` : 'Tartsd nyomva az E-t: benzin, aztán gyufa.', k.c.x, k.c.z];
        return [`${TUZ_CELOK[k.k].cel} (${db}/3)${hat}`, k.c.x, k.c.z];
      }
      case 'tuz_csonak': { const C = this._keret('csonak'); return [tav(p, C.x, C.z) < H7.tav.csonak + 1.5 ? 'E: beszállsz a csónakba.' : L.cel, C.x, C.z]; }
    }
    return null;
  }
  _nyomCel() {
    const H = this.H, p = this.J.jatekosPoz(); let best = null, bd = 1e9;
    const HOL = { lada: 'A gyufásdoboz a ládán.', auto: 'Dzsenifer kocsija a kapunál.', kut: 'A kút kávája.', dzsenifer: 'Dzsenifer a kályhánál.', kazal: 'A szénakazal.' };
    for (const n of NYOMOK) {
      if (H.nyom[n.id] != null) continue;
      let x, z;
      if (n.id === 'vallomas') { const f = this.fig.dzsenifer; if (!f) continue; x = f.obj.position.x; z = f.obj.position.z; }
      else if (n.id === 'konyveles') { const k = this._keret('kazal'); x = k.x; z = k.z; }
      else { const o = this.kellek['nyom:' + n.id]; if (!o) continue; x = o.position.x; z = o.position.z; }
      const d = tav(p, x, z); if (d < bd) { bd = d; best = { x, z, hol: HOL[n.hol] }; }
    }
    return best;
  }
  aktivCel() {
    const c = this._cel(); if (!c || this.atv.fut) return null;
    return { cim: CIM, szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: ['vadaszok', 'sajto_uldozes'].includes(this.L?.id) && ['uldoz'].includes(this.H?.fazis), kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel'); if (!cel || !jel) return;
    const c = this._cel();
    if (!c || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || H.kudarc || H.fazis === 'dontes' || H.fazis === 'zaras') { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = CIM;
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', H.fazis === 'uldoz' || H.fazis === 'harc');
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
    const C = CETLI_VASARNAP, P = this.H?.pont || {};
    h.textContent = C.cim; ol.innerHTML = '';
    for (const p of C.pontok) {
      const li = document.createElement('li'), v = P[p.id];
      li.className = v === true ? 'jo' : v === false ? 'rossz' : '';
      const j = document.createElement('i'); j.textContent = v === true ? '✓' : v === false ? '✗' : ''; li.appendChild(j);
      const s = document.createElement('span'); s.textContent = p.szoveg; li.appendChild(s);
      if (p.utana) { const u = document.createElement('small'); u.textContent = p.utana; li.appendChild(u); }
      ol.appendChild(li);
    }
    // a hét nyomai a cetli alján (✓ nálad, ✗ hiányzik)
    const H = this.H; if (H) for (const n of NYOMOK) { const li = document.createElement('li'), v = H.nyom[n.id]; li.className = v === true ? 'jo' : v === false ? 'rossz' : ''; const j = document.createElement('i'); j.textContent = v === true ? '✓' : v === false ? '✗' : ''; li.appendChild(j); const s = document.createElement('span'); s.textContent = n.nev; li.appendChild(s); li.style.fontSize = '.82em'; ol.appendChild(li); }
    al.textContent = C.alairas;
  }
  _cetliMutat(mp = 6) { this.cetliIg = performance.now() + mp * 1000; this.cetliKulcs = null; }
  _cetliHud() {
    const el = q('.h1-cetli'), H = this.H, J = this.J; if (!el) return;
    const mutat = !!H && performance.now() < (this.cetliIg || 0) && !this.atv.fut && J.mod === 'jatek' && !J.ui?.isOpen?.() && H.fazis !== 'zaras' && H.fazis !== 'dontes';
    if (!mutat) { el.classList.remove('be'); return; }
    const k = JSON.stringify([H.pont, H.nyom]); if (k !== this.cetliKulcs) { this.cetliKulcs = k; this._cetliRajz(el.querySelector('h4'), el.querySelector('ol'), el.querySelector(':scope > i')); }
    el.classList.add('be');
  }

  // ================================================================ próbakampók
  kampok() {
    const K = this, J = this.J;
    const elokeszit = (id, o) => {
      const H = K.H, i = LI(id);
      if (i > LI('ebredes')) H.fazis = null;
      if (i > LI('nyomok')) for (const n of NYOMOK) if (H.nyom[n.id] == null) H.nyom[n.id] = true;
      if (i > LI('vadaszok')) H.vadasz ||= 'harc';
      if (i > LI('hid')) { H.erno ||= o.erno || 'leut'; if (H.erno === 'leut') H.ernoCsomag = true; else H.ernoFizetve = true; }
      if (i > LI('dontes') && id !== 'vege') { const ag = K_VASARNAP.lepesek[i].ag; H.befejezes = o.befejezes || ag || 'sajto'; H.pont.dontes = true; }
      if (id === 'ur_steg' || id === 'ur_viz') { H.lajos ||= o.lajos || 'leut'; H.lajosCsomag ||= H.lajos === 'leut' ? 'csomag' : 'utas'; }
      if (id === 'tuz_csonak') { for (const k of H7.tuz.celok) H.tuz[k] = true; H.tuz.mind = true; }
    };
    return {
      vasarnapIndit() { if (K.T.E !== J.E) K.T._kot(J.E); K.indit(); return true; },
      /** Ugrás egy lépésre; a korábbi lépések eredménye kész (o.erno, o.befejezes, o.lajos). */
      vasarnapLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); }
        elokeszit(id, o);
        K._torolMind();
        H.lepes = LI(id); H.fazis = o.fazis ?? null; H.kudarc = null; K.belepve = -1;
        return true;
      },
      vasarnapAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      vasarnapUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      vasarnapValaszt: i => K.valaszt(i),
      vasarnapNyom: id => K._nyomFel(id),
      /** A verekedés gyorsítása: a megadottakat kiüti (a játékos ütéseként, ököllel; az ölhetőt a sorozat meg is ölheti). */
      vasarnapKiut(ids) {
        const Er = J.eroszak; let db = 0;
        const le = f => { const h = Er.hp(f.obj); return !f.obj.parent || h?.ki === 'ko' || h?.ki === 'halott'; };
        for (const id of ids) { const f = K.fig[id]; if (!f) continue; for (let k = 0; k < 16 && !le(f); k++) Er.serul(f.obj, { sebz: 40, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(1, 0.1, 0), zona: 'test', tamado: 'jatekos', loki: 0.4, stop: 0.01, ver: 0.2 }); db++; }
        return db;
      },
      vasarnapTestHely: id => { const w = K._testHelye(id); return w ? [w.x, w.y, w.z] : null; },
      vasarnapKeret: id => K._keret(id),
      vasarnapW: (id, x, z) => K._w(K._keret(id), x, z),
      vasarnapHivatal: () => { const k = K._hivatalKeret(); return { belter: k.belter, lajos: k.lajos, be: k.be, ajto: k.ajto, portre: k.portre || null }; },
      vasarnapTuzCel: k => { const c = K._tuzCelok()[k]; return c ? [c.x, c.z] : null; },
      vasarnapUjra: () => K.ujra(),
      vasarnapZaras: () => K.zaras(),
      vasarnapZarasCsuk: () => K.zarasCsuk(),
      vasarnapStab: () => ({ fut: !!K.stab, t: K.stab ? kerek(K.stab.t, 1) : null, latszik: q('.v7-stab').classList.contains('be'), sorok: q('.v7-stab-g').children.length, szoveg: q('.v7-stab-g').innerText.slice(0, 400) }),
      vasarnapStabUgrik: () => { if (K.stab) { K.stab.t = H7.stablistaMp + 1; K._stabLep(0); } return !K.stab; },
      vasarnapTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(er:)/.test(x.mit)) };
      },
      vasarnapAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak, kozep = K._kozep();
        let gyerek = 0; if (kozep) for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - kozep[0], w.z - kozep[1]) < 80) gyerek++; }
        const lenyeges = Object.fromEntries(Object.keys(K.fig).map(id => [id, { lenyeges: !!K.fig[id].obj.userData.lenyeges, hp: Er?.hp(K.fig[id].obj) }]));
        return { lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, nyom: { ...H.nyom }, vadasz: H.vadasz, erno: H.erno, ernoCsomag: !!H.ernoCsomag, befejezes: H.befejezes,
          lajos: H.lajos, lajosCsomag: H.lajosCsomag || null, viz: { ...H.viz }, tuz: { ...H.tuz }, kudarc: H.kudarc, ujra: H.ujra || 0, kesz: !!H.kesz, cimke: H.cimke, szam: H.szam || null,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null,
          cetliLatszik: q('.h1-cetli').classList.contains('be'), cetli: q('.h1-cetli').classList.contains('be') ? q('.h1-cetli').innerText : null,
          dontesLatszik: q('.tt-valasz').classList.contains('be'), dontesGomb: q('.tt-valasz').querySelectorAll('button').length, dontesSzoveg: q('.tt-valasz').classList.contains('be') ? q('.tt-valasz').innerText : null,
          zarasLatszik: q('.v7-zaras').classList.contains('be'), zarasSzoveg: q('.v7-zaras').classList.contains('be') ? q('.v7-zaras').innerText : null,
          kartya: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null, sor: q('.tt-sor').classList.contains('be') ? q('.tt-sor').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, celCim: q('.kd-cel').classList.contains('be') ? q('.kd-cel b').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          fig: Object.keys(K.fig), harcos: K.harcos.size, kellek: Object.keys(K.kellek), jarmu: Object.keys(K.jarmu), tuzek: Object.keys(K.tuzek),
          harc: K.vk ? { t: kerek(K.harcT || 0), bark: K.bark || 0 } : null, kezben: J.kezek?.targyId || null, kazal: kerek(K.kazal || 0, 2), ont: kerek(K.ont || 0, 2),
          lenyeges, gyerekKozel: gyerek, jatekosHp: Er?.jatekosHp?.() || null, vezet: J.jarmuvek?.vezet?.id || null,
          uldoz: K.sofor ? { t: kerek(K.uldT || 0), tav: K.sofor.v ? kerek(Math.hypot(K.sofor.v.x - J.jatekosPoz().x, K.sofor.v.z - J.jatekosPoz().z)) : null, kozel: kerek(K.kozelT || 0, 2) } : null,
          halott: Object.fromEntries(['erno', 'lajos', 'toni', 'gyari1', 'gyari2', 'csabi', 'testor1', 'testor2'].map(id => [id, K._halott(id)])),
          rejtve: Object.fromEntries(['erno', 'lajos', 'toni'].map(id => [id, K.kulcs[id] ? (J.emlekezet?.holttestek().find(r => r.kulcs === K.kulcs[id])?.rejtve || false) : null])),
          penzKp: Math.round(J.E.core.money), ido: J.E.state.ido.szoveg, perc: J.E.now(), idoSzorzo: K.E.s.idoSzorzo, stab: !!K.stab, kod: !!K.kod0 };
      },
    };
  }
}
