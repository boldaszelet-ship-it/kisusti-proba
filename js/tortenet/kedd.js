// Kisüsti — v9 (TERV-v9 3. pont, D-topshelf-20261211-01..03): „Egy hét”, a második nap, a KEDD („Disznóvágás”). A
// forgatókönyv gépi formája a data/het.js Kedd-része (CETLI.kedd, K_KEDD, H2, ATV_*, D_CSABI, D_ROBI, ZARAS_KEDD); ez a motorja,
// a hetfo.js mintájára (lépésgép, átvezetők, figura-díszlet, döntés, HUD-cél és jelölő, cetli, kudarc + R, napzárás, tempónapló).
//
// Folyam (K_KEDD): a Hétfő zárókártyája után hajnal fél hat, nagyapa konyhája (kártya, cetli, Robi SMS-e) → Kovácsék udvara
// (ha hat előtt érsz oda, az idő hatra ugrik) → ATV_DISZNO (a disznó a szalmán, a pörzsölő lángja, Gyári Csabi az oszlophoz
// kötve; Kovács a kezedbe adja a kést) → D_CSABI (3 ág) → a kihallgatás: elenged = E Csabi mellett, a kötél leesik, vall és
// elfut; megfélemlít = E nyomva a lángban, a penge izzik, Csabi vall (és bepisil); disznósajt = valódi késszúrás (bal klikk,
// J.eroszak), ragdoll, vér, aztán zsák → ATV_ERNO (Halmi Ernő a kapuban: lefoglalja a kolbászt, bevallja nagyapát, havi
// félmillió) → (zsák a kocsiba) → a fűnyíró nagyapa pajtája elől Bözsi néni kapujához a Felvégre (ATV_BOZSI) → a Gémeskút
// (a pásztor; a zsák a kútba; E nyomva: a vödör alatt nagyapa uborkásüvege, 3,2 millió; határidő 15:00, utána kudarc + R) →
// Robi és az embere (ATV_ROBI, D_ROBI: fizetsz, vagy verekedés a kútnál; a te KO-d = kudarc + R) → haza → ZARAS_KEDD.
//
// Állapot: E.s.tortenet.kedd (a mentéssel megy). A díszlet nem mentett: betöltéskor a futó lépés elejére áll vissza.
// Kemény határok: gyerek az udvaron és a kútnál nincs (a környékbeliek rejtve); a történeti szereplők (Kovács, Kovácsné, Ernő,
// Robi, Bözsi, a pásztor) lenyeges: kiüthetők, nem ölhetők; Csabi és Robi embere ölhető; szexuális tartalom nincs.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi, easeInOut, easeOut } from './kozos.js';
import { CETLI, SZEREPLOK as HSZ, SZEREPLOK_KEDD as KSZ, H2, K_KEDD, ATV_DISZNO, D_CSABI, ATV_ERNO, ATV_ERNO_AG, ATV_BOZSI, ATV_BOZSI_AG, PASZTOR,
  ATV_ROBI, D_ROBI, ROBI_SOROK, ZARAS_KEDD, NAPOK } from '../../data/het.js';
import { KIOSZTAS } from '../szereplok/kiosztas.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { ph } from '../vilag/polyhaven.js';
import { regisztral } from '../kezek/targyak.js';
import { kesObj, kesKezben, disznoTetem, porzsolo, oszlop, funyiro, befottesUveg, kolbasz, zsak, deszkaAsztal, tocsa } from './keddKellek.js';

const LI = id => K_KEDD.lepesek.findIndex(l => l.id === id);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const rnd = (a, b) => a + Math.random() * (b - a);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const _v = new THREE.Vector3();
const HU = x => String(kerek(x, 1)).replace('.', ',');
const FT = n => Math.round(n).toLocaleString('hu-HU').replace(/\s/g, ' ');
/** A beszélők megjelenítendő neve. */
const NEV = { kovacs: HSZ.kovacs.nev, kovacsne: HSZ.kovacsne.nev, erno: HSZ.erno.nev, csabi: KSZ.csabi.nev, pasztor: KSZ.pasztor.nev, robi: KSZ.robi.nev,
  gorilla: KSZ.gorilla.nev, bozsi: KSZ.bozsi.nev, cetli: null, jatekos_belso: null };
/** Akik nem ölhetők (KO igen). */
const LENYEGES = ['kovacs', 'kovacsne', 'erno', 'robi', 'bozsi', 'pasztor'];
/** Az udvar díszlete (rel 'udvar': x jobbra, z a pörzsölőtől a kapu / az út felé; a H2.hely.kovacsUdvar a pörzsölő). Képpel hangolva. */
const UDVAR = {
  porzsolo: [0, 0], diszno: [0.05, 0.0, 0.35], oszlop: [-3.2, -1.4], asztal: [2.2, -1.2, 0.12], kovacs: [-1.4, 1.3], kovacsne: [2.2, 1.8],
  lavor: [2.75, 1.25], jatekos: [0.7, 3.4], erno: [1.2, 7.4], ernoEl: [1.6, 22],
};
function figuraSpec(id) {
  if (id === 'kovacs') return KIOSZTAS.kovacs;
  if (id === 'kovacsne') return KIOSZTAS.kovacsne;
  if (id === 'erno') return KIOSZTAS.erno;
  if (id === 'robi') return KIOSZTAS.robi;
  if (id === 'bozsi') return KIOSZTAS.bozsi;
  if (id === 'csabi') { const M = V5_TIPUS.munkas; return { ...M, seed: 333, valtozo: false, kalap: 'baseball', szinek: { ...M.szinek, felso: 0x2b3a55, also: 0x23262c, kalap: 0x2b3a55, kalap2: 0x1e2a40, haj: 0x4a3222 } }; }
  if (id === 'gorilla') { const M = V5_TIPUS.munkas; return { ...M, seed: 611, valtozo: false, alkat: 'testes', haj: 'rovid', szinek: { ...M.szinek, felso: 0x16161a, also: 0x24262c, haj: 0x1a1612 } }; }
  if (id === 'pasztor') return { ...KIOSZTAS.bandi, seed: 515, kalap: 'kalap', szinek: { ...KIOSZTAS.bandi.szinek, felso: 0x4a4436, also: 0x3a352a } };
  return V5_TIPUS.munkas;
}

export class Kedd {
  constructor(J, T) {
    this.J = J; this.T = T;
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); return ind(d, o); }; }
    this.fig = {}; this.harcos = new Set(); this.kellek = {}; this.anim = []; this.naplo = []; this.ora = 0; this.belepve = -1; this.rejtett = [];
    this.idoz = [];              // időzített sorok / tettek {t, f} (a lépés idejében; betöltéskor elvesznek, a lépés újraindul)
    this.auto = !J.TEST || new URLSearchParams(location.search).has('hetfo') || new URLSearchParams(location.search).has('kedd');
    this._eszkoz();
    addEventListener('keydown', e => this._billentyu(e), true);
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes') this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.kedd || null; }
  get L() { const H = this.H; return H && !H.kesz ? K_KEDD.lepesek[H.lepes] || null : null; }
  aktiv() { return !!this.H && !this.H.kesz; }
  /** A kés a kezek tárgyai közt és a közelharc-eszközök közt (éles: a 0 életerő halál). */
  _eszkoz() {
    regisztral('kes', { nev: 'Böllérkés', poz: 'nyel', epit: kesKezben, kez: { poz: [0.24, -0.2, -0.42], rot: [0.5, 0.25, -0.35] }, t: { poz: [0, -0.02, -0.04], rot: [0, 0, 1.35] }, hasznal: 'suhint' });
    this.J.eroszak?.kozelharcEszkoz('kes', H2.kes);
  }

  // ================================================================ indítás, betöltés
  /** A Hétfő zárókártyája után (index.js): másnap hajnal fél hat, nagyapa konyhája. */
  indit(o = {}) {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    TS.kedd = { v: 1, lepes: 0, fazis: null, pont: { diszno: null, funyiro: null, robi: null }, valasz: null, robiValasz: null, kudarc: null, ujra: 0, funyiro: null, zsak: null,
      csabiKulcs: null, penz: false, hatar: H2.ido.robiHatar * 60, cimke: null, kesz: false, nap: null };
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this.idoT = 0; this._napl('indul', true);
    J.kezek?.kezbe(null);   // a hétfői demizson nem jön át a keddbe
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + 1440 + H2.ido.kezd * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      TS.kedd.nap = E.day();
      E.s.idoSzorzo = H2.ido.szorzo;
    };
    if (o.idoNelkul) { TS.kedd.nap = E.day(); E.s.idoSzorzo = H2.ido.szorzo; return true; }   // az fps-mérés: a napszak marad (A/B)
    J.fade ? J.fade(megy, 0.9) : megy();
    return true;
  }
  ujraKot() {
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    const H = this.H; if (!H || H.kesz) { if (this._sajatHud) this._hudKi(); return; }
    H.kudarc = null;
    // a lépés elejére: a döntés előtti állapotba (a már eldőlt ág megmarad, ahol a világ tudja)
    if (H.lepes === LI('kihallgatas')) {
      const halott = H.csabiKulcs && this.J.emlekezet?.halott(H.csabiKulcs);
      if (halott) { H.lepes = LI('erno'); H.zsak ||= 'udvar'; } else { H.lepes = LI('disznovagas'); H.valasz = null; H.fazis = 'ujraDontes'; }
    }
    if (H.lepes === LI('disznovagas') && H.fazis !== 'ujraDontes') H.fazis = null;
    if (H.lepes === LI('robi')) { H.fazis = H.robiValasz === 'kutba' ? 'ujraHarc' : null; if (H.robiValasz !== 'kutba') H.robiValasz = null; }
    if (H.lepes === LI('gemeskut')) H.fazis = null;
    q('.h1-zaras').classList.remove('be');
  }
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    for (const f of Object.values(this.fig)) f.torol();
    this.fig = {}; this.harcos.clear();
    for (const [k, o] of Object.entries(this.kellek)) { if (o?.userData?.torol) o.userData.torol(); else if (o?.torol) o.torol(); else o?.removeFromParent?.(); delete this.kellek[k]; }
    this.anim = []; this.idoz = [];
    this._gemObj()?.userData.allit?.(0);
    this._tuzHang(false);
    this._tanuVissza();
    this._gyerekVissza();
    q('.tt-valasz').classList.remove('be'); sorKi();
    this._kartyaKi();
    if (J.kezek?.targyId === 'kes') J.kezek.kezbe(null);
  }

  // ================================================================ léptetés
  step(dt) {
    const J = this.J, H = this.H;
    const fut = !!H && !H.kesz;
    if (this._v8Rejt !== fut) { this._v8Rejt = fut; document.body.classList.toggle('v9-nap', fut); }
    if (!H || H.kesz) { if (this._sajatHud) { this._hudKi(); this._sajatHud = false; } return; }
    this._sajatHud = true;
    if (J.mod !== 'jatek') return;
    this.ora += dt;
    for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.f(u, dt); if (u >= 1) { this.anim.splice(i, 1); a.kesz?.(); } }
    for (const f of Object.values(this.fig)) { if (this.harcos.has(f)) f.sz.update(dt); else f.update(dt); }
    this.kellek.porzsolo?.userData.update?.(dt);
    this._kolbaszKezben();
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    // a zsákba tett test (Csabi) a világban nem fekszik tovább
    if (H.csabiKulcs && H.zsak && J.eroszak?.testek?.has(H.csabiKulcs)) J.eroszak._testKi(H.csabiKulcs);
    if (this.atv.fut) { this.atv.lep(dt); this._hudKi(); this._gyerekRejt(dt); return; }
    // időzített sorok (a lépés idejében, átvezető alatt állnak)
    this.idoT = (this.idoT || 0) + dt;
    for (let i = this.idoz.length - 1; i >= 0; i--) if (this.idoz[i].t <= this.idoT) { const x = this.idoz.splice(i, 1)[0]; x.f(); }
    this.E.s.idoSzorzo = H2.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    switch (L.id) {
      case 'reggel': this._reggel(dt); break;
      case 'disznovagas': this._disznovagas(dt); break;
      case 'kihallgatas': this._kihallgatas(dt); break;
      case 'erno': break;
      case 'funyiro': this._funyiro(dt); break;
      case 'gemeskut': this._gemeskut(dt); break;
      case 'robi': this._robi(dt); break;
      case 'este': this._este(dt); break;
    }
    this._gyerekRejt(dt);
    this._hud();
    this._cetliHud();
  }
  /** Sorok egymás után (mp-ben), a végén kesz(). */
  _sorozat(sorok, kesz) {
    let t = 0.2;
    for (const s of sorok) { const tt = t; this._utan(tt, () => { sor(NEV[s.ki], s.szoveg, s.mp); this._beszel(s.ki, s.anim || null, true); this._utan(Math.max(0.5, (s.mp || 3) - 0.4), () => this._beszel(s.ki, null, false)); }); t += (s.mp || 3) + 0.25; }
    if (kesz) this._utan(t, kesz);
    return t;
  }
  _utan(mp, f) { this.idoz.push({ t: (this.idoT || 0) + mp, f }); }
  _kov() {
    const H = this.H; H.lepes++; H.fazis = null; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
    this._napl('lepes:' + (K_KEDD.lepesek[H.lepes]?.id || 'vege'), true);
  }
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    const H = this.H;
    if (id === 'reggel') this._reggelBe();
    else if (id === 'disznovagas') { this._udvar(); if (H.fazis === 'ujraDontes') { this._udvarJatekos(); this._kesKezbe(); this._dontesMutat(); } }
    else if (id === 'kihallgatas') { this._udvar(); }
    else if (id === 'erno') { this._udvar(); this._ernoAtv(); }
    else if (id === 'funyiro') this._funyiroBe();
    else if (id === 'gemeskut') this._kutBe();
    else if (id === 'robi') this._robiBe();
    else if (id === 'este') { this._cetliMutat(7); this.J.kezek?.targyId === 'kes' && this.J.kezek.kezbe(null); }
  }

  // ================================================================ 1. reggel
  _reggelBe() {
    const J = this.J, E = this.E, K = this.T.hetfo._konyha();
    this.T.hetfo._nez(K.ebred[0], K.ebred[1], K.fuzet[0], K.fuzet[1], K.fy);
    this._kartya(NAPOK[1].nev.toUpperCase(), NAPOK[1].cim, 'Egy hét · második nap', 4.5);
    J.hang?.play?.('kakas', { vol: 0.5 });
    this._cetliMutat(8);
    if (!this.H.sms0) {
      this.H.sms0 = true;
      this._utan(5.2, () => { try { E._sms('robi', 'Robi (uzsorás)', 'Délután háromig, tesó. Kettő-nyolc. Tudom, hol laksz. A térded is tudja.'); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms', true); });
    }
    this._udvar();
  }
  _reggel() {
    const J = this.J, p = J.jatekosPoz(), [x, z] = this._w(...UDVAR.porzsolo);
    if (tav(p, x, z) > H2.tav.erkez || J.ust?.()) return;
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H2.ido.vagas * 60;
    if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
    this.H.pont.diszno = E.now() <= nap0 + (H2.ido.vagas + 1) * 60;
    this.H.erkezPerc = Math.round(E.now() - nap0);
    this._kov();
  }

  // ================================================================ 2. az udvar és a disznóvágás
  _w(x, z) { const [ux, uz] = H2.hely.kovacsUdvar; return [ux + x, uz + z]; }
  _wy(x, y, z) { const [a, b] = this._w(x, z); return [a, y, b]; }
  _talaj(x, z) { return this.J.V.talaj(x, z); }
  _szabad(x, z) { return this.T.hetfo._szabad(x, z); }
  _uj(id, spec, x, z, ry, cim) {
    this.fig[id]?.torol();
    [x, z] = this._szabad(x, z);
    const f = new Figura(this.J, spec, x, z, ry);
    f.obj.name = 'kedd:' + id; f.obj.userData.cim = cim; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    this.fig[id] = f; this.atv.sajat(f.obj);
    if (LENYEGES.includes(id)) this.J.eroszak?.lenyeges(f.obj, true);
    this.J.csiny?.lakok?.frissit?.();
    return f;
  }
  _kellek(nev, o, x, z, y = 0, ry = 0) { this.kellek[nev]?.removeFromParent?.(); o.position.set(x, this._talaj(x, z) + y, z); o.rotation.y = ry; this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); return o; }
  /** A disznóvágás díszlete (egyszer): pörzsölő a disznóval, oszlop, Csabi, deszkaasztal késsel és kolbásszal, Kovácsék. */
  _udvar() {
    const H = this.H, J = this.J; if (this.kellek.porzsolo) return;
    const W = (k, y = 0) => { const [x, z] = this._w(UDVAR[k][0], UDVAR[k][1]); return [x, z]; };
    const [px, pz] = W('porzsolo');
    const P = this._kellek('porzsolo', porzsolo(), px, pz, 0, 0.2);
    P.userData.lang.visible = H.lepes > LI('disznovagas') || H.fazis === 'ujraDontes';
    { const [x, z] = this._w(UDVAR.diszno[0], UDVAR.diszno[2]); this._kellek('diszno', disznoTetem(), x, z, 0.1, 1.75); }
    const [ox, oz] = W('oszlop'); this._kellek('oszlop', oszlop(), ox, oz, 0, 0);
    const [ax, az] = W('asztal'); const A = this._kellek('asztal', deszkaAsztal(), ax, az, 0, UDVAR.asztal[2]);
    if (H.lepes <= LI('disznovagas') && H.fazis !== 'ujraDontes') { const k = kesObj(); k.rotation.set(-Math.PI / 2, 0, 0.6); k.position.set(-0.35, 0.85, 0.05); A.add(k); this.kellek.kesAsztal = k; }
    if (H.lepes <= LI('erno')) { const k = kolbasz(); k.position.set(0.45, 0.845, -0.05); A.add(k); this.kellek.kolbaszAsztal = k; }
    { const [x, z] = W('lavor'); const g = new THREE.Group(); ph('pot_enamel_01', 0, 0, 0, 0, g, 1.6); this._kellek('lavor', g, x, z, 0, 0.4); }
    // Kovácsék
    const fele = (x, z) => Math.atan2(px - x, pz - z);
    { const [x, z] = W('kovacs'); this._uj('kovacs', figuraSpec('kovacs'), x, z, fele(x, z), NEV.kovacs); }
    { const [x, z] = W('kovacsne'); this._uj('kovacsne', figuraSpec('kovacsne'), x, z, fele(x, z), NEV.kovacsne); }
    // Csabi az oszlopnál (a disznósajt ágon, ha már halott, nincs)
    if (!(H.csabiKulcs && J.emlekezet?.halott(H.csabiKulcs)) && H.lepes <= LI('kihallgatas')) {
      // háttal az oszlopnak (0,3 m), arccal a pörzsölő felé; két kötélhurok a mellkasán és a derekán az oszlopig
      const dx = px - ox, dz = pz - oz, l = Math.hypot(dx, dz), x = ox + dx / l * 0.3, z = oz + dz / l * 0.3, ry = Math.atan2(dx, dz);
      const f = this._uj('csabi', figuraSpec('csabi'), x, z, ry, NEV.csabi);
      f.obj.position.set(x, this._talaj(x, z), z);   // a _szabad ne tolja el az oszloptól
      f.alapKlip = 'ijedt'; f.sz.anim('ijedt', { atmenet: 0.01 }); f.sz.mixer.update(3);
      const kot = new THREE.Group(), km = new THREE.MeshStandardMaterial({ color: 0xb89a62, roughness: 0.95 });
      for (const y of [0.98, 1.24]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.018, 6, 30), km); t.rotation.x = Math.PI / 2; t.scale.set(1.0, 1.2, 1); t.position.y = y; t.castShadow = true; kot.add(t); }
      const mx = ox + dx / l * 0.12, mz = oz + dz / l * 0.12;
      this._kellek('csabiKotel', kot, mx, mz, 0, ry);
    } else if (H.zsak === 'udvar') this._zsakLe();
    for (const f of Object.values(this.fig)) f.sz.mixer.update(Math.random() * 2);
    // a reggeli szürkületben a tűz fénye és hangja
    if (P.userData.lang.visible) this._tuzHang(true);
  }
  _udvarJatekos() { const [x, z] = this._w(...UDVAR.jatekos), [tx, tz] = this._w(UDVAR.oszlop[0] + 0.3, UDVAR.oszlop[1] + 0.15); this.T.hetfo._nez(x, z, tx, tz, 1.3); }
  _tuzHang(be) {
    if (!be) { this.tuzH?.stop?.(0.4); this.tuzH = null; return; }
    if (this.tuzH) return;
    const [x, z] = this._w(0, 0);
    this.tuzH = this.J.hang?.loop?.('tuz', { pos: [x, 0.4, z], ero: 0.55, vol: 0.55 }) || null;
  }
  _disznovagas() {
    const H = this.H;
    if (H.fazis === 'dontes' || H.fazis === 'ujraDontes') return;
    this._disznoAtv();
  }
  _relDef(def) {
    const [ux, uz] = H2.hely.kovacsUdvar;
    return { ...def, kamera: def.kamera?.map(k => ({ ...k, pos: [ux + k.pos[0], k.pos[1], uz + k.pos[2]], nez: [ux + k.nez[0], k.nez[1], uz + k.nez[2]] })),
      sorok: (def.sorok || []).map(s => ({ ...s, ki: NEV[s.ki] ?? null, id: s.ki })), takar: { pos: [ux, uz + 2], r: 30 } };
  }
  _beszelo(nev) { const id = Object.keys(NEV).find(k => NEV[k] === nev || k === nev); return id ? this.fig[id] || null : null; }
  _beszel(nev, anim, be) { const f = this._beszelo(nev); if (!f || !f.obj.parent || this.harcos.has(f)) return; if (f.alapKlip === 'ijedt' && anim == null && be) { f.sz.anim('beszel', { utana: 'ijedt' }); f.nez(this.J.camera); return; } if (be) f.nez(this.J.camera); else f.nez(null); f.beszel(be, anim); }
  _disznoAtv() {
    const J = this.J; this._udvar(); this._udvarJatekos();
    const def = this._relDef(ATV_DISZNO);
    this._napl('atv+diszno');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek)].filter(Boolean),
      esemeny: e => this._disznoEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-diszno'); this._disznoEsemeny({ mit: 'kesAtad', atugorva: true }); this._udvarJatekos(); this._dontesMutat(); },
    });
  }
  _disznoEsemeny(e) {
    const J = this.J, P = this.kellek.porzsolo;
    if (e.mit === 'lang' && P && !P.userData.lang.visible) {
      P.userData.lang.visible = true; this._tuzHang(true);
      const [x, z] = this._w(0, 0); J.csiny?.hat?.pamacsok?.(new THREE.Vector3(x, this._talaj(x, z) + 0.5, z), 6, 0x6a6058, { r: 0.8, fel: 1.2, mp: 2.5, alfa: 0.3, seb: 0.4 });
    }
    if (e.mit === 'kesAtad' && !this.kesAtadva) this._kesKezbe();   // Kovács a kezedbe adja (az átvezető végén látszik)
  }
  _kesKezbe() { this.kesAtadva = true; this.kellek.kesAsztal?.removeFromParent(); delete this.kellek.kesAsztal; this.J.kezek?.kezbe('kes'); }

  // ================================================================ 3. döntés és kihallgatás
  _dontesMutat(D = D_CSABI) {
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
    const D = this.dontesD || D_CSABI, o = D.valaszok[i]; if (!o) return false;
    q('.tt-valasz').classList.remove('be'); sorKi();
    J.hang?.play?.('ui_click', { pitch: 1.2, vol: 0.6 });
    J.zar(false);
    this._napl('valasz:' + o.id, true);
    if (D === D_ROBI) return this._robiValaszt(o);
    H.valasz = o.id; H.fazis = 'akcio'; this.idoT = 0; this.idoz = [];
    this._kesKezbe();
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'csabi');
    sor(NEV[o.sor.ki], o.sor.szoveg, 3.8); this._beszel(o.sor.ki, 'interact-right', true); this._utan(3.4, () => this._beszel(o.sor.ki, null, false));
    if (H.lepes === LI('disznovagas')) this._kov();
    H.fazis = 'akcio'; this.belepve = H.lepes; this.lepesT = 0;
    this.lang = 0;
    this._szurasElo();   // minden ágon: a kés éles, Csabi egy szúrástól meghal; Kovácsék nem sebezhetők, nem tanúk
    return true;
  }
  /** A kihallgatás (minden ág): Csabi egy szúrástól meghal (H2.csabiHp); Kovácsék a jelenet idejére nem sebezhetők és nem
   *  tanúk (ők a cinkosok: a következmény a falu ítélete és Ernő zsarolása, nem a körözés). */
  _szurasElo() {
    const Er = this.J.eroszak, f = this.fig.csabi; if (!Er || !f) return;
    const F = Er._F(f.obj); if (F) { const A = Er._A(F); A.hp = A.max = H2.csabiHp; A.ki = null; }
    this.H.csabiKulcs = F ? Er.kulcsa(F) : null;
    for (const id of ['kovacs', 'kovacsne']) if (this.fig[id]) this.fig[id].obj.userData.sebezhetetlen = true;
    this._tanuKi();
  }
  _tanuKi() { const Er = this.J.eroszak; if (!Er || this._tanu0) return; this._tanu0 = Er._tanuk; Er._tanuk = () => 0; }
  _tanuVissza() {
    const Er = this.J.eroszak; if (Er && this._tanu0) { Er._tanuk = this._tanu0; this._tanu0 = null; }
    for (const id of ['kovacs', 'kovacsne']) if (this.fig[id]) this.fig[id].obj.userData.sebezhetetlen = false;
  }
  _kihallgatas(dt) {
    const J = this.J, H = this.H, p = J.jatekosPoz(), f = this.fig.csabi;
    if (H.fazis !== 'akcio') return;
    if (H.valasz === 'megfelemlit') {
      const [x, z] = this._w(0, 0), kozel = tav(p, x, z) < H2.tav.lang, tart = kozel && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
      this.lang = Math.max(0, (this.lang || 0) + (tart ? dt : -dt * 0.5));
      this._pengeIzzik(this.lang / H2.lang.tartMp);
      if (tart && !this.sistereg) { this.sistereg = true; J.hang?.play?.('toltes', { pos: [x, 0.6, z], vol: 0.4, rate: 2.4 }); this._napl('lang', true); }
      if (!tart) this.sistereg = false;
      if (this.lang >= H2.lang.tartMp) this._vallomas();
    }
  }
  /** A penge izzik (0–1): a kézben lévő kés fémes anyaga. */
  _pengeIzzik(k) {
    const g = this.J.kezek?.g; if (!g) return;
    g.traverse(o => { if (o.isMesh && o.name === 'penge') { o.material.emissive?.setHex(0xff4a10); o.material.emissiveIntensity = Math.min(1, k) * 2.4; } });
  }
  /** E Csabi mellett (elenged): a kötél leesik. */
  _kotelVag() {
    const H = this.H; if (H.valasz !== 'elenged' || H.fazis !== 'akcio') return false;
    const o = this.kellek.oszlop; if (o?.userData.kotel) o.userData.kotel.visible = false;
    if (this.kellek.csabiKotel) this.kellek.csabiKotel.visible = false;
    this.J.eroszak?.hangok.play('suhog', null, { rate: 0.9 });   // csak a hang: a valódi ütés-lánc Csabit érné
    this.J.hang?.play?.('ui_click', { pitch: 0.6, vol: 0.5 });
    this._napl('kotel', true);
    this._vallomas();
    return true;
  }
  _vallomas() {
    const H = this.H, J = this.J; if (H.fazis !== 'akcio') return;
    H.fazis = 'vallomas'; this._napl('vallomas', true);
    const o = D_CSABI.valaszok.find(v => v.id === H.valasz), f = this.fig.csabi;
    if (H.valasz === 'megfelemlit' && f) {
      const t = tocsa(), p = f.obj.position; t.position.set(p.x + 0.1, this._talaj(p.x, p.z) + 0.02, p.z + 0.15); J.scene.add(t); this.kellek.tocsa = t; this.atv.sajat(t);
      this.anim.push({ t: 0, dur: 2.5, f: u => t.scale.setScalar(0.2 + 0.8 * easeOut(u)) });
      this.anim.push({ t: 0, dur: 3.5, f: u => this._pengeIzzik(1 - u) });   // a penge kihűl
    }
    const hossz = this._sorozat(o.vallomas, () => this._kihallgatasVege());
    if (H.valasz === 'elenged' && f) this._utan(Math.min(hossz - 0.5, 8.4), () => { const [x, z] = this._w(-6, 24); f.alapKlip = 'all'; f.setal(x, z, null, () => { f.torol(); delete this.fig.csabi; }, 4.2); f.sz.anim('fut', { sebesseg: 1.0 }); });
  }
  _kihallgatasVege() {
    const H = this.H;
    if (H.valasz === 'disznosajt') this._zsakba();
    this._tanuVissza();
    this._cetliMutat(5);
    if (H.lepes === LI('kihallgatas')) this._kov();
  }
  /** A disznósajt: a test elsötétítés alatt zsákba kerül (a zsák a földön a pörzsölő mellett). */
  _zsakba() {
    const H = this.H, J = this.J; H.zsak = 'udvar';
    const megy = () => { if (H.csabiKulcs) J.eroszak?._testKi(H.csabiKulcs); this._zsakLe(); };
    J.fade ? J.fade(megy, 0.6) : megy();
  }
  _zsakLe() {
    const [x, z] = this._w(-2.2, -0.3);
    this._kellek('zsak', zsak(), x, z, 0, 2.1);
  }
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz) return;
    const sajat = e.tamado === 'jatekos';
    if (sajat || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    // Csabi halála (bármelyik ágon: a kés éles) → a disznósajt ága
    const f = this.fig.csabi;
    if (e.tipus === 'halal' && f && e.F?.obj === f.obj) {
      H.csabiKulcs = e.kulcs;
      if (H.valasz !== 'disznosajt') { H.valasz = 'disznosajt'; this.J.emlekezet?.cimke(this.J.E.day(), 'veres', 'csabi'); }
      if (this.L?.id === 'disznovagas') this._kov();
      H.fazis = 'akcio'; this.idoz = []; this._napl('csabiHalott', true);
      delete this.fig.csabi;   // a figurája az eroszaké (eltávolítva); a holttest a ragdoll
      if (this.kellek.csabiKotel) this.kellek.csabiKotel.visible = false;   // a hurkok a testtel együtt lecsúsznak
      this._utan(1.6, () => this._vallomas());
    }
    if (e.tipus === 'jatekosKo' && this.L?.id === 'robi' && H.fazis === 'harc') this._kudarc('Robi eltörte a térded.', 'R: újra a verekedés');
  }

  // ================================================================ 4. Ernő a kapuban
  _ernoAtv() {
    const H = this.H, J = this.J;
    const ag = ATV_ERNO_AG[H.valasz] || ATV_ERNO_AG.elenged;
    const def = this._relDef({ ...ATV_ERNO, sorok: ATV_ERNO.sorok.map(s => s.szoveg === '$AG' ? { ...s, szoveg: ag } : s) });
    { const [x, z] = this._w(-0.6, 2.0), [tx, tz] = this._w(...UDVAR.erno); this.T.hetfo._nez(x, z, tx, tz, 1.5); }
    this._napl('atv+erno');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek)].filter(Boolean),
      esemeny: e => this._ernoEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => {
        this._napl('atv-erno');
        this.TS.flag.erno_zsarol = true; H.erno = true;
        this.J.felirat('HALMI ERNŐ', 'Péntekig félmillió. Különben emlékezni kezd.', 4);
        this.kellek.ernoKolbasz?.removeFromParent(); delete this.kellek.ernoKolbasz;
        const f = this.fig.erno; if (f) { f.torol(); delete this.fig.erno; }
        this._cetliMutat(6);
        this._kov();
      },
    });
  }
  _ernoEsemeny(e) {
    const J = this.J;
    if (e.mit === 'ernoBe' && !this.fig.erno) {
      const [x, z] = this._w(...UDVAR.erno), [tx, tz] = this._w(0.2, 2.0);
      this._uj('erno', figuraSpec('erno'), x, z, Math.atan2(tx - x, tz - z), NEV.erno);
      J.hang?.play?.('ajto_csapas', { pos: [x, 1, z + 6], vol: 0.6 });
    }
    if (e.mit === 'kolbasz') {
      this.kellek.kolbaszAsztal?.removeFromParent(); delete this.kellek.kolbaszAsztal;
      if (this.fig.erno && !this.kellek.ernoKolbasz) { const k = kolbasz(); k.rotation.set(Math.PI / 2, 0, 0); J.scene.add(k); this.kellek.ernoKolbasz = k; this.atv.sajat(k); }
    }
    if (e.mit === 'ernoEl' && this.fig.erno) {
      const f = this.fig.erno, [x, z] = this._w(...UDVAR.ernoEl); f.setal(x, z, null, () => { f.torol(); delete this.fig.erno; this.kellek.ernoKolbasz?.removeFromParent(); delete this.kellek.ernoKolbasz; }, 1.3);
    }
  }
  /** Ernő a jobb kezében lógatja a lefoglalt kolbászt (a csukló világhelyét követi, a csont léptéke nélkül). */
  _kolbaszKezben() {
    const k = this.kellek.ernoKolbasz, f = this.fig.erno; if (!k || !f) return;
    const cs = f.sz.cs, w = (cs.WristR || cs.HandR || cs.LowerArmR)?.getWorldPosition(_v); if (!w) return;
    k.position.set(w.x, w.y - 0.12, w.z); k.rotation.set(Math.PI / 2 - 0.2, 0, f.obj.rotation.y);
  }

  // ================================================================ 5. a fűnyíró és Bözsi néni
  _funyiroBe() {
    const H = this.H, J = this.J;
    if (J.kezek?.targyId === 'kes') J.kezek.kezbe(null);
    if (H.zsak === 'udvar') { this._udvar(); if (!this.kellek.zsak) this._zsakLe(); }
    if (H.funyiro !== 'nalad' && H.funyiro !== 'bozsi') { const [x, z] = H2.hely.funyiro; this._kellek('funyiro', funyiro(), x, z, 0, 0.5); }
    const [bx, bz] = this._bozsiHely();
    this._uj('bozsi', figuraSpec('bozsi'), bx, bz, Math.PI / 2, NEV.bozsi);
  }
  /** Bözsi néni kapuja: a Felvég nyugati során (a kerítés x = 226,4, a kapu a telek z = −195-ös során, a kapunyílás közepe). */
  _bozsiKapu() { return H2.hely.bozsiKapu; }
  _bozsiHely() { const [x, z] = this._bozsiKapu(); return [x - 0.9, z]; }
  _funyiro() {
    const H = this.H, J = this.J, p = J.jatekosPoz();
    if (H.fazis === 'bozsi') return;
    if (H.zsak === 'udvar' || H.funyiro !== 'nalad') return;   // E-vel (a _billentyu)
    // a fűnyíró nálad: Bözsi kapuja
    const [kx, kz] = this._bozsiKapu();
    if (tav(p, kx, kz) < H2.tav.bozsi) this._bozsiAtv();
  }
  _zsakFel() {
    const H = this.H; if (this.L?.id !== 'funyiro' || H.zsak !== 'udvar') return false;
    const z = this.kellek.zsak, p = this.J.jatekosPoz(); if (!z || tav(p, z.position.x, z.position.z) > 2.2) return false;
    z.removeFromParent(); delete this.kellek.zsak; H.zsak = 'nalad';
    this.J.hang?.play?.('zsak', { vol: 0.6 }) || this.J.eroszak?.hangok.play('zuhan', z.position.clone(), {});
    this.J.felirat('ZSÁK', 'Hetven kiló gyári munkás. A pörzsölő szaga még rajta.', 3.5);
    this._napl('zsakFel', true);
    return true;
  }
  _funyiroFel() {
    const H = this.H; if (this.L?.id !== 'funyiro' || H.funyiro === 'nalad' || H.zsak === 'udvar') return false;
    const o = this.kellek.funyiro, p = this.J.jatekosPoz(); if (!o || tav(p, o.position.x, o.position.z) > H2.tav.funyiro) return false;
    o.removeFromParent(); delete this.kellek.funyiro; H.funyiro = 'nalad';
    this.J.hang?.play?.('hordo_fedel', { vol: 0.4, rate: 0.7 });
    this.J.felirat('FŰNYÍRÓ', 'Bözsi nénié. Tizenöt éve volt kölcsönben.', 3.2);
    this._napl('funyiroFel', true);
    return true;
  }
  _bozsiAtv() {
    const H = this.H, J = this.J; H.fazis = 'bozsi';
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const [kx, kz] = this._bozsiKapu(), [bx, bz] = this._bozsiHely(), jx = kx + 2.2, jz = kz + 0.3;
    this.T.hetfo._nez(jx, jz, bx, bz, 1.5);
    const f = this.fig.bozsi || this._uj('bozsi', figuraSpec('bozsi'), bx, bz, Math.PI / 2, NEV.bozsi);
    f.ry = Math.atan2(jx - bx, jz - bz);
    const fm = this._kellek('funyiroBozsi', funyiro(), kx + 0.9, kz - 1.0, 0, -0.9);
    const ag = ATV_BOZSI_AG[H.zsak === 'nalad' ? 'zsak' : 'ures'];
    const def = { ...ATV_BOZSI, takar: { pos: [kx, kz], r: 22 },
      kamera: [
        { t: 0, pos: [kx + 4.6, 1.75, kz + 2.4], nez: [bx, 1.3, bz], fov: 46 },
        { t: 4.6, pos: [kx + 3.6, 1.7, kz + 1.6], nez: [bx, 1.4, bz], fov: 40 },
        { t: 4.7, vagas: true, pos: [kx + 1.25, 1.55, kz + 0.55], nez: [bx, 1.5, bz], fov: 34 },
        { t: 9.3, pos: [kx + 1.1, 1.55, kz + 0.45], nez: [bx, 1.5, bz], fov: 30 },
        { t: 9.4, vagas: true, pos: [kx + 2.6, 1.3, kz - 2.6], nez: [bx + 0.3, 1.2, bz + 0.2], fov: 40 },
        { t: 17, pos: [kx + 2.3, 1.35, kz - 2.3], nez: [bx + 0.3, 1.25, bz + 0.2], fov: 36 },
      ],
      sorok: ATV_BOZSI.sorok.map(s => ({ ...s, szoveg: s.szoveg === '$AG' ? ag : s.szoveg, ki: NEV[s.ki] ?? null })) };
    this._napl('atv+bozsi');
    this.atv.indit(def, {
      sajat: [f.obj, fm],
      esemeny: () => {},
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-bozsi'); H.funyiro = 'bozsi'; H.pont.funyiro = true; this._cetliMutat(6); this._kov(); },
    });
  }

  // ================================================================ 6. a Gémeskút
  _kut() { return H2.hely.kut; }
  _kw(x, z) { const [kx, kz] = this._kut(); return [kx + x, kz + z]; }
  _kutBe() {
    const H = this.H; H.fazis = null; this.gem = 0;
    // az udvar és a Felvég díszlete le (a kút 900 m-re van): a pörzsölő tüze és hangja is kialszik
    for (const id of ['bozsi', 'kovacs', 'kovacsne']) { this.fig[id]?.torol(); delete this.fig[id]; }
    for (const k of ['porzsolo', 'diszno', 'oszlop', 'asztal', 'lavor', 'csabiKotel', 'zsak', 'tocsa', 'kolbaszAsztal']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; }
    this._tuzHang(false);
    this.kellek.funyiroBozsi?.removeFromParent(); delete this.kellek.funyiroBozsi;
    const [x, z] = this._kw(-3.6, -3.8), [kx, kz] = this._kut();
    const f = this._uj('pasztor', figuraSpec('pasztor'), x, z, Math.atan2(kx - x, kz - z), NEV.pasztor);
    f.sz.mixer.update(1.3);
    this.pasztorSzolt = {};
  }
  _hatarPerc() { const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440; return nap0 + (this.H.hatar ?? H2.ido.robiHatar * 60); }
  _gemeskut(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), [kx, kz] = this._kut();
    if (H.kudarc) return;
    if (this.E.now() > this._hatarPerc()) { this._kudarc('Robi nem várt. Megtalált a dűlőn.', 'R: újra (két órát kapsz)'); return; }
    const d = tav(p, kx, kz);
    if (d < 22 && !this.pasztorSzolt.erkez) { this.pasztorSzolt.erkez = true; this._mond('pasztor', PASZTOR.erkez, 4); this._napl('pasztor', true); }
    if (H.zsak === 'nalad' || H.fazis === 'zsakEsik') return;   // előbb a zsák (E a kávánál)
    // E nyomva a kávánál: a gém billen, a vödör le a kút mélyébe, és nagyapa üvegével jön fel
    const tart = d < H2.tav.kut && !J.jarmuvek?.vezet && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    if (tart && !this.gemHuz) { this.gemHuz = true; J.hang?.play?.('kutlanc', { pos: [kx, 1.2, kz], vol: 0.8 }); this._napl('gem', true); }
    if (!tart) this.gemHuz = false;
    this.gem = Math.max(0, (this.gem || 0) + (tart ? dt : -dt * 0.6));
    this._gemAllit(Math.min(1, this.gem / H2.gem.tartMp));
    if (this.gem >= H2.gem.tartMp && !H.penz) this._penzFel();
  }
  /** A gém (a világ mozgatható csoportja, vilag/tanyavilag.js 'gemeskut:gem'). */
  _gemObj() { if (this._gem?.parent) return this._gem; return (this._gem = this.J.scene.getObjectByName('gemeskut:gem') || null); }
  /** A gém billen (0 → 1: a vödör le a kút mélyébe, aztán fel); félúton a vödörbe kerül nagyapa üvege. */
  _gemAllit(u) {
    const G = this._gemObj(); if (!G) return;
    G.userData.allit(0.26 * Math.sin(Math.PI * u));
    if (u >= 0.5 && !this.kellek.uveg && !this.H?.penz) {
      const uv = befottesUveg(); uv.scale.setScalar(0.85); uv.position.set(0, G.userData.vodorY - 0.14, 0); uv.rotation.y = 0.6;
      G.userData.ostor.add(uv); this.kellek.uveg = uv; this.atv.sajat(uv);
    }
  }
  _penzFel() {
    const H = this.H, J = this.J, [kx, kz] = this._kut(); H.penz = true;
    // az üveg a vödörből a kávára kerül, a gém visszaáll
    const u = this.kellek.uveg;
    if (u) { const p = this.J.jatekosPoz(), dx = p.x - kx, dz = p.z - kz, l = Math.hypot(dx, dz) || 1; u.removeFromParent(); u.position.set(kx + dx / l * 0.8, this._talaj(kx, kz) + 0.93, kz + dz / l * 0.8); u.scale.setScalar(1); J.scene.add(u); }
    this._gemAllit(0);
    J.E.core.money += H2.penz.kut;
    J.hang?.play?.('penz_papir', { vol: 0.7 });
    J.felirat('NAGYAPA PÉNZE', `${FT(H2.penz.kut)} Ft egy uborkásüvegben. A vödör alatt, ahogy mondta.`, 4);
    this._mond('pasztor', PASZTOR.gem, 4.2, 1.5);
    H.pont.penz = true;
    this._napl('penz', true);
    this._utan(2.6, () => { if (this.L?.id === 'gemeskut') this._kov(); });
  }
  _zsakKutba() {
    const H = this.H, J = this.J; if (this.L?.id !== 'gemeskut' || H.zsak !== 'nalad' || H.kudarc) return false;
    const [kx, kz] = this._kut(), p = J.jatekosPoz(); if (tav(p, kx, kz) > H2.tav.kut || J.jarmuvek?.vezet) return false;
    H.fazis = 'zsakEsik';
    const z = zsak(), y0 = this._talaj(kx, kz);
    z.position.set(kx, y0 + 1.05, kz); z.rotation.set(-Math.PI / 2 + 0.25, 0, 0.3); z.scale.setScalar(0.92);
    J.scene.add(z); this.kellek.zsakKut = z; this.atv.sajat(z);
    J.hang?.play?.('zsak', { vol: 0.6 });
    this.anim.push({ t: 0, dur: 1.0, f: u => { z.position.y = y0 + 1.05 - 3.2 * u * u; z.rotation.x = -Math.PI / 2 + 0.25 - u * 0.25; }, kesz: () => {
      z.removeFromParent(); delete this.kellek.zsakKut;
      J.hang?.play?.('vodor', { pos: [kx, 0, kz], vol: 1.0, rate: 0.6 });
      J.razas?.(0.08);
      H.zsak = 'kut'; H.fazis = null;
      if (H.csabiKulcs) J.emlekezet?.elrejt(H.csabiKulcs, 'gemeskut');
      this._mond('pasztor', PASZTOR.zsak, 4, 0.6);
      this._napl('zsakKut', true);
    } });
    this._napl('zsakDob', true);
    return true;
  }
  /** Egy szereplő mond egy sort (késleltetve), a figurája beszél. */
  _mond(id, szoveg, mp = 3.5, kesl = 0) {
    const f = () => { sor(NEV[id], szoveg, mp); this._beszel(id, null, true); this._utan(mp - 0.4, () => this._beszel(id, null, false)); };
    kesl ? this._utan(kesl, f) : f();
  }

  // ================================================================ 7. Robi
  _robiBe() {
    const H = this.H, J = this.J, [kx, kz] = this._kut();
    if (!this.fig.pasztor) this._kutBe();
    // a pénz nálad (betöltés után is): az üveg a káván
    const [rx, rz] = this._kw(14, -12), [gx, gz] = this._kw(15.5, -10.6);
    const r = this._uj('robi', figuraSpec('robi'), rx, rz, 0, NEV.robi), g = this._uj('gorilla', figuraSpec('gorilla'), gx, gz, 0, NEV.gorilla);
    this._eletero();
    const p = J.jatekosPoz();
    if (H.fazis === 'ujraHarc') { this._robiHely(true); this._harcIndit(); return; }
    const [tx, tz] = this._robiCel(), [ux, uz] = this._robiCel(true);
    r.setal(tx, tz, Math.atan2(p.x - tx, p.z - tz), null, 1.7); g.setal(ux, uz, Math.atan2(p.x - ux, p.z - uz), null, 1.7);
    H.fazis = 'jon'; this.robiT = 0;
    this._mond('robi', 'Tesóóó! Megvan a pénz? Látom rajtad, hogy megvan.', 3.6, 0.4);
  }
  /** Robi és az embere helye a játékos előtt (a kúttól délkeletre). */
  _robiCel(gorilla = false) { return gorilla ? this._kw(3.5, -3.1) : this._kw(2.2, -3.9); }
  _robiHely(jatekosIs = false) {
    const [rx, rz] = this._robiCel(), [gx, gz] = this._robiCel(true), [jx, jz] = this._kw(0.2, -1.6);
    if (jatekosIs) this.T.hetfo._nez(jx, jz, rx, rz, 1.5);
    for (const [id, x, z] of [['robi', rx, rz], ['gorilla', gx, gz]]) { const f = this.fig[id]; if (!f) continue; f.seta = null; f.obj.position.set(x, this._talaj(x, z), z); f.ry = Math.atan2(jx - x, jz - z); f.obj.rotation.y = f.ry; f.sz.anim('all'); }
  }
  _eletero() {
    const Er = this.J.eroszak, V = H2.verekedes; if (!Er) return;
    const hp = (f, n) => { const F = f && Er._F(f.obj); if (!F) return; const S = Er._A(F); if (S.ki === 'halott') return; S.hp = S.max = n; S.ki = null; };
    hp(this.fig.robi, V.robiHp); hp(this.fig.gorilla, V.gorillaHp);
  }
  _robi(dt) {
    const H = this.H, J = this.J;
    if (H.kudarc) return;
    if (H.fazis === 'jon') {
      this.robiT += dt;
      if (this.E.now() > this._hatarPerc() + 240 && !H.robiValasz) { /* a robi-lépésben a határidő már nem számít: Robi itt van */ }
      const r = this.fig.robi; if ((r && !r.seta) || this.robiT > 12) this._robiAtv();
      return;
    }
    if (H.fazis === 'harc') { this._harcLep(dt); return; }
    if (H.fazis === 'fizetve' || H.fazis === 'vege') { this.vegeT -= dt; if (this.vegeT <= 0) this._kov(); }
  }
  _robiAtv() {
    const H = this.H, J = this.J; H.fazis = 'atv';
    this._robiHely(true);
    const [kx, kz] = this._kut(), [rx, rz] = this._robiCel(), [gx, gz] = this._robiCel(true), [jx, jz] = this._kw(0.2, -1.6);
    const W = (x, y, z) => { const [a, b] = this._kw(x, z); return [a, y, b]; };
    const def = { ...ATV_ROBI, takar: { pos: [kx, kz - 2], r: 26 },
      kamera: [
        { t: 0, pos: W(6.0, 2.2, -9.0), nez: [(rx + jx) / 2, 1.1, (rz + jz) / 2], fov: 46 },        // délkeletről (a nyugati bokor nem takar)
        { t: 5.0, pos: W(5.2, 2.0, -8.0), nez: [(rx + jx) / 2, 1.2, (rz + jz) / 2], fov: 42 },
        { t: 5.1, vagas: true, pos: [jx + (rx - jx) * 0.42, 1.58, jz + (rz - jz) * 0.42], nez: [rx, 1.55, rz], fov: 32 },
        { t: 9.5, pos: [jx + (rx - jx) * 0.48, 1.58, jz + (rz - jz) * 0.48], nez: [rx, 1.55, rz], fov: 28 },
        { t: 9.6, vagas: true, pos: W(1.4, 2.6, 2.4), nez: [(rx + gx) / 2, 1.2, (rz + gz) / 2], fov: 44 },
        { t: 15, pos: W(1.0, 2.5, 2.0), nez: [(rx + gx) / 2, 1.25, (rz + gz) / 2], fov: 40 },
      ],
      sorok: ATV_ROBI.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._napl('atv+robi');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), this.kellek.uveg].filter(Boolean),
      esemeny: () => {},
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-robi'); this._robiHely(true); this._dontesMutat(D_ROBI); },
    });
  }
  _robiValaszt(o) {
    const H = this.H, J = this.J;
    H.robiValasz = o.id;
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'robi');
    this._mond(o.sor.ki, o.sor.szoveg, 3.4);
    if (o.id === 'fizet') {
      J.E.core.money -= H2.penz.robi; H.pont.robi = true;
      J.hang?.play?.('penz_papir', { vol: 0.7 });
      this.kellek.uveg?.removeFromParent(); delete this.kellek.uveg;
      J.felirat('KIFIZETVE', `${FT(H2.penz.robi)} Ft. Maradt ${FT(H2.penz.kut - H2.penz.robi)} — és a két térded.`, 4);
      for (const [id, dx] of [['robi', 0], ['gorilla', 1.4]]) { const f = this.fig[id]; if (!f) continue; const [x, z] = this._kw(30 + dx, -24); this._utan(2.4, () => f.setal(x, z, null, () => { f.torol(); delete this.fig[id]; }, 1.5)); }
      H.fazis = 'fizetve'; this.vegeT = 4.2; this._napl('fizet', true);
      return true;
    }
    this._harcIndit();
    return true;
  }
  _harcIndit() {
    const J = this.J, H = this.H, Er = J.eroszak; if (!Er || this.vk) return;
    J.csiny?.lakok?.frissit?.();
    const A = [this.fig.robi, this.fig.gorilla].filter(f => f && f.obj.parent);
    for (const f of A) { f.seta = null; f.nez(null); }
    // a pásztor nem tanú (fizetnek neki), és nem keveredik bele: hátrébb húzódik
    const p = this.fig.pasztor; if (p) { p.obj.userData.halott = true; p.obj.userData.sebezhetetlen = true; const [x, z] = this._kw(-7.5, -6.5); p.setal(x, z, null, () => p.sz.anim('szid'), 1.6); }
    this.vk = Er.verekedes(A.map(f => f.obj), { jatekos: true, egymas: false, csapatok: [A.map(f => f.obj)], frissit: false, kovetkezmeny: false, sebzes: H2.verekedes.npcSebzes });
    for (const f of A) this.harcos.add(f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id);
    if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    H.fazis = 'harc'; this.harcT = 0; this.sorT = 2.5; this.sorUtolso = [];
    this._napl('harc+', true);
  }
  _all(f) { const h = this.J.eroszak?.hp(f.obj); return !!f.obj.parent && (!h || !h.ki || h.ki === 'tantorog' || h.ki === 'felall'); }
  _harcLep(dt) {
    const J = this.J, H = this.H, V = H2.verekedes;
    this.harcT += dt;
    const fekszik = id => { const f = this.fig[id]; if (!f) return true; const h = J.eroszak.hp(f.obj); return !f.obj.parent || (h && (h.ki === 'ko' || h.ki === 'halott')); };
    this.sorT -= dt;
    if (this.sorT <= 0) {
      this.sorT = rnd(4, 7);
      const jo = ROBI_SOROK.filter(s => !this.sorUtolso.includes(s.szoveg) && this.fig[s.ki] && (s.ki === 'pasztor' || this._all(this.fig[s.ki])));
      const s = jo[(Math.random() * jo.length) | 0];
      if (s) { sor(NEV[s.ki], s.szoveg, 3.2); this.sorUtolso.push(s.szoveg); if (this.sorUtolso.length > 3) this.sorUtolso.shift(); this.bark = (this.bark || 0) + 1; }
    }
    if (fekszik('robi') && fekszik('gorilla')) {
      try { this.vk?.vege(); } catch (e) { /* */ }
      this.vk = null; H.fazis = 'vege'; this.vegeT = 3.4; H.pont.robi = false;
      H.harc = { mp: kerek(this.harcT), sorok: this.bark || 0 };
      const p = this.fig.pasztor; if (p) p.obj.userData.halott = false;
      this._mond('pasztor', PASZTOR.robi, 3.4, 0.8);
      // aki él, feltápászkodik és elsántikál (Robi a kocsijához; a kamat a térded)
      this._utan(6.5, () => {
        const Er = J.eroszak; let szolt = false;
        for (const [id, dx] of [['robi', 0], ['gorilla', 1.3]]) {
          const f = this.fig[id]; if (!f || !f.obj.parent || Er?.hp(f.obj)?.ki === 'halott') continue;
          Er?.eleszt(f.obj); this.harcos.delete(f);
          const [x, z] = this._kw(30 + dx, -26); f.setal(x, z, null, () => { f.torol(); delete this.fig[id]; }, 1.3);
          if (id === 'robi' && !szolt) { szolt = true; sor(NEV.robi, 'Ezt még visszakapod, tesó. Kamatostul.', 3.2); }
        }
      });
      this._napl('harc-', true);
    } else if (this.harcT > V.maxMp) {
      this._kudarc('Robi megunta. Holnap jön, a haverjaival.', 'R: újra a verekedés');
    }
  }
  /** R: a verekedés újra (a játékos talpon, Robi és az embere talpon, ugyanott). */
  _ujraHarc() {
    const J = this.J, Er = J.eroszak, H = this.H;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; this.harcos.clear();
    if (Er) { const P = Er.jatekosAll; P.hp = P.max; P.ko = false; Er.hud?.ko.classList.remove('be'); if (Er._zaroltuk) { J.zarolva = false; Er._zaroltuk = false; } }
    for (const id of ['robi', 'gorilla']) { const f = this.fig[id]; if (f && Er) Er.eleszt(f.obj); }
    this._eletero(); this._robiHely(true); H.fazis = null; this._harcIndit();
  }

  // ================================================================ kudarc, újra
  _kudarc(ok, alatta) {
    const H = this.H; if (H.kudarc) return;
    H.kudarc = ok; H.kudarcDb = (H.kudarcDb || 0) + 1;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
    this._kartya('Elbukott', ok, alatta, 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    this._napl('kudarc', true);
  }
  ujra() {
    const H = this.H; if (!H?.kudarc) return false;
    const vissza = () => {
      H.ujra = (H.ujra || 0) + 1; H.kudarc = null; this._kartyaKi();
      const J = this.J;
      if (this.L?.id === 'gemeskut') {
        // két óra haladék a mostani időtől; a kút előtt kezded
        const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440; H.hatar = Math.round(E.now() - nap0 + 120);
        const [x, z] = this._kw(1.0, -7.5), [kx, kz] = this._kut(); this.T.hetfo._nez(x, z, kx, kz, 0.9);
        this.gem = 0; H.fazis = null;
      } else if (this.L?.id === 'robi') this._ujraHarc();
      this._napl('ujra', true);
    };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }

  // ================================================================ 8. haza, napzárás
  _este() {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    if (H.fazis === 'zaras') { if (q('.h1-zaras').classList.contains('be')) J.zarolva = true; return; }
    const [kx, kz] = this._kut();
    if (Object.keys(this.fig).length && tav(p, kx, kz) > 160) { for (const f of Object.values(this.fig)) f.torol(); this.fig = {}; this.harcos.clear(); }
    const [hx, hz] = H2.hely.haza;
    if (tav(p, hx, hz) < H2.tav.haza) this.zaras();
  }
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras';
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H2.ido.este * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const Sz = J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
      const oles = Sz.ma.oles || 0, ko = Sz.ma.ko || 0;
      const c = oles >= H2.veresHatar ? 'veres' : H.valasz === 'elenged' && H.robiValasz === 'fizet' ? 'bekes' : 'vegyes';
      H.cimke = c; H.szam = { oles, ko, penz: Math.round(J.E.core.money) };
      J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      const el = q('.h1-zaras'), Z = ZARAS_KEDD;
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = { bekes: 'Békés nap', vegyes: 'Vegyes nap', veres: 'Véres nap' }[c];
      el.querySelector('.sms').innerHTML = '';
      el.querySelector('.itelet').textContent = Z.falu[c];
      const reszek = [`kiütve ${ko}`, `halott ${oles}`, H.zsak === 'kut' ? 'egy zsák a Gémeskútban' : null, H.robiValasz === 'fizet' ? 'Robi kifizetve' : H.robiValasz === 'kutba' ? 'Robi a földön' : null];
      el.querySelector('.szam').textContent = reszek.filter(Boolean).join(' · ').replace(/^./, c => c.toUpperCase());
      el.querySelector('.kov').textContent = Z.kovetkezo;
      el.dataset.cimke = c;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      const sms = [Z.smsRobi[H.robiValasz || 'nincs'], ...Z.sms];
      sms.forEach((m, i) => setTimeout(() => {
        try { E._sms(['robi', 'erno', 'kovacs'][i] || 'kovacs', m.ki, m.szoveg); } catch (x) { /* */ }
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
    H.kesz = true; H.lepes = K_KEDD.lepesek.length; this.E.s.idoSzorzo = 1;
    this._torolMind(); this._hudKi(); q('.h1-cetli').classList.remove('be');
    return true;
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    const H = this.H, J = this.J; if (!H || H.kesz || J.mod !== 'jatek') return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (H.fazis === 'zaras' && q('.h1-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'dontes') { const n = (this.dontesD || D_CSABI).valaszok.length, m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= n) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (this.atv.fut) return;
    if (e.code === 'KeyR' && H.kudarc) { elnyel(); this.ujra(); return; }
    if (e.code !== 'KeyE' || J.zarolva) return;
    if (e.repeat) { if (this._eTartas()) elnyel(); return; }
    const p = J.jatekosPoz(), f = this.fig.csabi;
    if (this.L?.id === 'kihallgatas' && H.valasz === 'elenged' && H.fazis === 'akcio' && f && tav(p, f.obj.position.x, f.obj.position.z) < H2.tav.csabi + 0.4) { elnyel(); this._kotelVag(); return; }
    if (this._zsakFel() || this._funyiroFel() || this._zsakKutba()) { elnyel(); return; }
    // E-tartás (a láng, a gém): a bemenet kapja meg (a step olvassa), de a tárgy-interakció nem
    if (this._eTartas()) { elnyel(); J.bemenet?.keys?.add('KeyE'); }
  }
  _eTartas() {
    const H = this.H, p = this.J.jatekosPoz();
    if (this.L?.id === 'kihallgatas' && H.valasz === 'megfelemlit' && H.fazis === 'akcio') { const [x, z] = this._w(0, 0); return tav(p, x, z) < H2.tav.lang; }
    if (this.L?.id === 'gemeskut' && H.zsak !== 'nalad' && !H.penz) { const [x, z] = this._kut(); return tav(p, x, z) < H2.tav.kut; }
    return false;
  }

  // ================================================================ gyerekek az udvar és a kút környékén: rejtve (kemény határ)
  _kozep() {
    const L = this.L; if (!L) return null;
    if (['reggel', 'disznovagas', 'kihallgatas', 'erno'].includes(L.id)) return this._w(0, 0);
    if (['gemeskut', 'robi'].includes(L.id)) return this._kut();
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
    clearTimeout(this.kartyaT); clearTimeout(this.T.hetfo?.kartyaT);   // a közös kártya: a Hétfő függő időzítője se vegye le
    if (!marad) this.kartyaT = setTimeout(() => el.classList.remove('be'), mp * 1000);
  }
  _kartyaKi() { q('.kd-kartya')?.classList.remove('be', 'kudarc'); }
  _cel() {
    const J = this.J, H = this.H, L = this.L; if (!L) return null;
    const p = J.jatekosPoz();
    switch (L.id) {
      case 'reggel': return [L.cel, ...this._w(0, 0)];
      case 'disznovagas': return null;
      case 'kihallgatas': {
        if (H.fazis !== 'akcio') return null;
        const o = D_CSABI.valaszok.find(v => v.id === H.valasz), f = this.fig.csabi;
        if (H.valasz === 'megfelemlit') { const [x, z] = this._w(0, 0); return [tav(p, x, z) < H2.tav.lang ? (this.lang > 0.05 ? `A penge izzik… ${Math.round(Math.min(1, this.lang / H2.lang.tartMp) * 100)}%` : o.cel) : 'Menj a pörzsölőhöz.', x, z]; }
        return f ? [o.cel, f.obj.position.x, f.obj.position.z] : null;
      }
      case 'erno': return null;
      case 'funyiro': {
        if (H.fazis === 'bozsi') return null;
        if (H.zsak === 'udvar') { const z = this.kellek.zsak; return z ? [tav(p, z.position.x, z.position.z) < 2.2 ? 'E: zsákba vele, a csomagtartóba.' : 'A zsák a pörzsölő mellett. Vidd el.', z.position.x, z.position.z] : null; }
        if (H.funyiro !== 'nalad') { const [x, z] = H2.hely.funyiro; return [tav(p, x, z) < H2.tav.funyiro ? 'E: felveszed Bözsi néni fűnyíróját.' : 'Bözsi néni fűnyírója nagyapa pajtája előtt.', x, z]; }
        return [L.cel, ...this._bozsiKapu()];
      }
      case 'gemeskut': {
        const [x, z] = this._kut(), d = tav(p, x, z), ora = this._hatarPerc() - this.E.now(), hatar = ora < 90 ? ` Még ${Math.max(0, Math.round(ora))} perc.` : '';
        if (H.zsak === 'nalad') return [d < H2.tav.kut ? 'E: a zsák a kútba.' : 'A Gémeskút. A zsák is vele megy.' + hatar, x, z];
        if (H.penz) return null;
        return [d < H2.tav.kut ? (this.gem > 0.05 ? `Húzod a gémet… ${Math.round(Math.min(1, this.gem / H2.gem.tartMp) * 100)}%` : 'Tartsd nyomva az E-t: húzd fel a vödröt.') : L.cel + hatar, x, z];
      }
      case 'robi': return H.fazis === 'harc' ? ['Robi és az embere. Mindkettő a földre.', null, null] : null;
      case 'este': return [L.cel, ...H2.hely.haza];
    }
    return null;
  }
  aktivCel() {
    const c = this._cel(); if (!c || this.atv.fut) return null;
    return { cim: 'Kedd · Disznóvágás', szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: false, kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel');
    const c = this._cel();
    if (!c || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || H.kudarc || H.fazis === 'dontes' || H.fazis === 'zaras') { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = 'Kedd · Disznóvágás';
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', this.L?.id === 'robi');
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
    const C = CETLI.kedd, P = this.H?.pont || {};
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
      if (i > LI('reggel')) { H.pont.diszno ??= true; const E = K.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H2.ido.vagas * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); } }
      if (i > LI('disznovagas')) { H.valasz ||= 'elenged'; }
      if (i > LI('kihallgatas') && H.valasz === 'disznosajt' && !H.zsak) H.zsak = 'udvar';
      if (i > LI('erno')) { H.erno = true; K.TS.flag.erno_zsarol = true; }
      if (i > LI('funyiro')) { H.funyiro = 'bozsi'; H.pont.funyiro = true; if (H.zsak === 'udvar') H.zsak = 'nalad'; }
      if (i > LI('gemeskut')) { if (!H.penz) { H.penz = true; J.E.core.money += H2.penz.kut; } if (H.zsak === 'nalad') H.zsak = 'kut'; }
      if (i > LI('robi')) { H.robiValasz ||= 'fizet'; H.pont.robi ??= true; }
    };
    return {
      keddIndit() { if (K.T.E !== J.E) K.T._kot(J.E); K.indit(); return true; },
      /** Ugrás egy lépésre; a korábbi lépések eredménye kész (o.valasz: a kihallgatás ága, o.zsak). */
      keddLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); }   // az esemeny kell: az Atvezeto.vege `o.esemeny?.(…ei++)` üres o-nál végtelen ciklus
        if (o.valasz) H.valasz = o.valasz;
        if (o.zsak !== undefined) H.zsak = o.zsak;
        elokeszit(id);
        K._torolMind();
        H.lepes = LI(id); H.fazis = o.fazis ?? null; H.kudarc = null; K.belepve = -1;
        return true;
      },
      keddAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      keddUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      keddValaszt: i => K.valaszt(i),
      /** Ág-próba: vissza a D_CSABI döntés elé (az udvar díszlete újra, Csabi élve az oszlopnál, a kés a kezedben). */
      keddDontesUjra() {
        const H = K.H; if (!H) return false;
        if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); }   // az esemeny kell: az Atvezeto.vege `o.esemeny?.(…ei++)` üres o-nál végtelen ciklus
        K._torolMind();
        H.lepes = LI('disznovagas'); H.fazis = 'ujraDontes'; H.valasz = null; H.csabiKulcs = null; H.zsak = null; K.belepve = -1; K.kesAtadva = false; K.lang = 0;
        return true;
      },
      /** Ág-próba: vissza a D_ROBI döntés elé (a kútnál; Robi és az embere talpon). */
      keddRobiUjra() {
        const H = K.H; if (!H) return false;
        if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); }   // az esemeny kell: az Atvezeto.vege `o.esemeny?.(…ei++)` üres o-nál végtelen ciklus
        try { K.vk?.vege(); } catch (e) { /* */ } K.vk = null; K.harcos.clear();
        for (const id of ['robi', 'gorilla']) { const f = K.fig[id]; if (f) { J.eroszak?.eleszt(f.obj); f.torol(); delete K.fig[id]; } }
        H.lepes = LI('robi'); H.robiValasz = null; H.pont.robi = null; H.kudarc = null; K._kartyaKi(); K.idoz = [];
        K.belepve = H.lepes; K._robiBe(); K._robiAtv(); K.atv.vege(true);
        return true;
      },
      /** fps-mérés (tools/fps_ab.py): a disznóvágás díszlete (a pörzsölő lángja, a disznó, Kovácsék, Csabi), kívülről nézve. */
      keddFpsPorzsolo() {
        if (K.T.E !== J.E) K.T._kot(J.E);
        // a Hétfő (ha fut, pl. a verekedés-mérés után) kész: a díszlete le, a Kedd lép
        const HH = K.T.hetfo; if (HH.H) { HH._torolMind(); J.eroszak?.vege(); HH.H.kesz = true; HH.H.lepes = 99; }
        K.indit({ idoNelkul: true }); const H = K.H; H.pont.diszno = true; H.valasz = 'megfelemlit'; H.lepes = LI('kihallgatas'); H.valasz = 'megfelemlit'; H.fazis = 'akcio'; K.belepve = H.lepes;
        K._udvar(); K.kellek.porzsolo.userData.lang.visible = true; K._tuzHang(true);
        const [x, z] = K._w(4.2, 6.0), [tx, tz] = K._w(-0.8, -0.4); J.T.hetfo._nez(x, z, tx, tz, 0.8);
        return !!K.kellek.porzsolo;
      },
      /** A Robi-verekedés gyorsítása: n résztvevőt kiüt (a játékos ütéseként, ököllel). */
      keddKiut(ids = ['gorilla', 'robi']) {
        const Er = J.eroszak; let db = 0;
        const le = f => { const h = Er.hp(f.obj); return !f.obj.parent || h?.ki === 'ko' || h?.ki === 'halott'; };
        for (const id of ids) { const f = K.fig[id]; if (!f) continue; for (let k = 0; k < 14 && !le(f); k++) Er.serul(f.obj, { sebz: 40, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(1, 0.1, 0), zona: 'test', tamado: 'jatekos', loki: 0.4, stop: 0.01, ver: 0.2 }); db++; }
        return db;
      },
      keddUjra: () => K.ujra(),
      keddZaras: () => K.zaras(),
      keddZarasCsuk: () => K.zarasCsuk(),
      keddTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(er:)/.test(x.mit)) };
      },
      keddAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak, kozep = K._kozep();
        let gyerek = 0; if (kozep) for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - kozep[0], w.z - kozep[1]) < 70) gyerek++; }
        const lenyeges = Object.fromEntries(LENYEGES.filter(id => K.fig[id]).map(id => [id, { lenyeges: !!K.fig[id].obj.userData.lenyeges, hp: Er?.hp(K.fig[id].obj) }]));
        const olheto = ['csabi', 'gorilla'].filter(id => K.fig[id]).map(id => [id, !Er._lenyeges(Er._F(K.fig[id].obj))]);
        return { lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, valasz: H.valasz, robiValasz: H.robiValasz, kudarc: H.kudarc, ujra: H.ujra || 0, kesz: !!H.kesz,
          cimke: H.cimke, szam: H.szam || null, zsak: H.zsak, funyiro: H.funyiro, penz: !!H.penz, csabiKulcs: H.csabiKulcs, csabiHalott: !!(H.csabiKulcs && J.emlekezet?.halott(H.csabiKulcs)),
          csabiRejtve: H.csabiKulcs ? (J.emlekezet?.holttestek().find(r => r.kulcs === H.csabiKulcs)?.rejtve || false) : null, testLatszik: H.csabiKulcs ? !!Er?.testek?.has(H.csabiKulcs) : false,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null,
          cetliLatszik: q('.h1-cetli').classList.contains('be'), dontesLatszik: q('.tt-valasz').classList.contains('be'), dontesGomb: q('.tt-valasz').querySelectorAll('button').length, zarasLatszik: q('.h1-zaras').classList.contains('be'),
          zarasSzoveg: q('.h1-zaras').classList.contains('be') ? q('.h1-zaras').innerText : null, kartya: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, celCim: q('.kd-cel').classList.contains('be') ? q('.kd-cel b').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          fig: Object.keys(K.fig), harcos: K.harcos.size, harc: H.fazis === 'harc' ? { t: kerek(K.harcT), aktiv: !!K.vk?.allapot?.().aktiv, bark: K.bark || 0 } : H.harc || null,
          kezben: J.kezek?.targyId || null, lang: kerek(K.lang || 0, 2), langLatszik: !!K.kellek.porzsolo?.userData.lang.visible, kotel: K.kellek.oszlop ? K.kellek.oszlop.userData.kotel.visible : null, tocsa: !!K.kellek.tocsa,
          zsakKellek: !!K.kellek.zsak, gem: kerek(K.gem || 0, 2), uveg: !!K.kellek.uveg, lenyeges, olheto, gyerekKozel: gyerek, jatekosHp: Er?.jatekosHp?.() || null,
          penzKp: Math.round(J.E.core.money), ido: J.E.state.ido.szoveg, perc: J.E.now(), hatar: H.hatar, idoSzorzo: K.E.s.idoSzorzo, flagErno: !!K.TS.flag.erno_zsarol,
          gyanu: Object.fromEntries((J.E.state.regiok || []).map(r => [r.id, r.gyanu])) };
      },
    };
  }
}
