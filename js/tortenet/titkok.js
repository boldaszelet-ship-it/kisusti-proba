// Kisüsti — TERV-v7 6. pont: a négy családi titok mint sztori-küldetés (adat: data/titkok.js; a TORTENET.md
// „Családi titkok” horgai). A v8 küldetés-motor mintájára (kuldetes.js): lépés célja a képernyő tetején, jelölő a
// világban távolsággal, határidő, kudarc („Elbukott”) és R: újra az ellenőrzőpontról; rendezett átvezetők (atvezeto.js),
// a párbeszédek és döntések a meglévő jelenet-motorral (jelenet.js). Az I. fejezet vége után nyílnak, egymás után.
// A Fizetve-ben a sztori építi fel az üldözést (a Hivatal második autója a falu kijáratán, J.sz.sztoriJaror + a
// TERV-v7 útgráfos üldözése), és a razzia (E.raid('tanya')) a tét: ha talál valamit, a küldetés elbukik.
// Állapot: E.s.tortenet.titok (a mentéssel megy). Díszlet, figurák, járőr nem mentett: betöltéskor a lépés elejére áll.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, cetli, cetliKi } from './kozos.js';
import { hazbol } from '../vilag/belter/regiszter.js';
import { TITKOK, CSALADI_TITKOK, TH_HELY, TT, ATV } from '../../data/titkok.js';

const Q = new URLSearchParams(location.search);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const _v = new THREE.Vector3();
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;

export class Titkok {
  constructor(J, T) {
    this.J = J; this.T = T;
    this.atv = new Atvezeto(J);
    this.fig = {}; this.diszlet = {};
    this.auto_ = !J.TEST || Q.has('titkok');
    this.varT = 0; this.uzenIg = 0;
    addEventListener('keydown', e => { if (e.code === 'KeyR' && this.S?.kudarc && this.J.mod === 'jatek' && !this.atv.fut) { e.preventDefault(); e.stopImmediatePropagation(); this.ujra(); } }, true);
    // rajtaütés: E egy Gyári közelében = lökés (a lépés elkapja, mielőtt a világ E-kezelője megkapná)
    addEventListener('keydown', e => {
      if (e.code !== 'KeyE' || e.repeat || !this.rajta || this.L?.tipus !== 'rajtautes' || this.J.mod !== 'jatek' || this.J.jarmuvek?.vezet) return;
      const p = this.J.jatekosPoz();
      if (this.rajta.orok.some(o => tav(p, o.f.obj.position.x, o.f.obj.position.z) < TT.lokTav)) { e.preventDefault(); e.stopImmediatePropagation(); this.eNyomva = true; }
    }, true);
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  /** A futó titok állapota: {akt, lepes, kesz:{id:{...}}, kudarc, ...} */
  get S() { return this.TS?.titok || null; }
  get D() { const S = this.S; return S?.akt ? CSALADI_TITKOK[S.akt] : null; }
  get L() { const S = this.S, D = this.D; return D && S.allapot === 'lepes' ? D.lepesek[S.lepes] || null : null; }
  LI(id) { return this.D?.lepesek.findIndex(l => l.id === id) ?? -1; }
  vezet() { return !!this.L && !this.S.kudarc; }

  ujraKot() {
    this._diszletTorol();
    if (this.atv.fut) this.atv.fut = null;
    const S = this.S; if (!S) return;
    if (S.allapot === 'atv') S.allapot = 'lepes';
    if (S.akt) {
      const L = this.L;
      if (L?.tipus === 'jelenet') { const st = this.TS.jel[L.jelenet.id]; if (st?.allapot === 'fut') st.allapot = 'var'; }
      if (L?.tipus === 'atvezeto') S.lepesT = 0;
      if (S.uldozve) S.uldozve = false;
      if (L?.tipus === 'rajtautes') this._rajtaKezd(L);
      if (L?.tipus === 'vigyel' && L.uldozo && L.targy === 'oklevel') { S.lepes = this.LI(L.ujra); this._lepesKezd(); }
    }
    this._epitVilag();
  }

  // ------------------------------------------------------------ indulás
  _indulhat() {
    const J = this.J;
    return J.mod === 'jatek' && !J.ui?.isOpen?.() && !J.ust?.() && !J.sz?.jelenet && !this.T.jel.fut && !this.T.intro?.fut && !this.T.f?.atv?.fut && !J.buszNyitva && !this.atv.fut;
  }
  /** A következő titok: az I. fejezet után, sorban. */
  _kovTitok() {
    const S = this.S;
    return TITKOK.find(t => !S?.kesz?.[t.id]) || null;
  }
  indit(id) {
    const J = this.J, TS = this.TS, D = CSALADI_TITKOK[id]; if (!D) return false;
    const S = TS.titok ||= { kesz: {} };
    Object.assign(S, { akt: id, allapot: 'lepes', lepes: 0, lepesT: 0, kudarc: null, ujraDb: 0, t0: J.S.ido.perc, targy: null, hatarMp: null, hatarPerc: null, razzia: null, uldozve: false, lerazva: false, valasz: {} });
    this._epitVilag();
    this._kartya('Családi titok · ' + D.szam, D.cim, D.nyito, 5);
    J.hang?.play?.('ui_click', { pitch: 0.7, vol: 0.5 });
    this._lepesKezd();
    return true;
  }

  // ------------------------------------------------------------ léptetés
  step(dt) {
    const TS = this.TS; if (!TS) return;
    this.dt = dt;
    for (const f of Object.values(this.fig)) f.update(dt);
    if (this.atv.fut) { this.atv.lep(dt); this._hud(); return; }
    const S = this.S;
    if (!S?.akt) {
      // nyitás: az I. fejezet kész, és szünet telt el az előző óta
      if (this.auto_ && TS.f1?.allapot === 'kesz' && this._kovTitok() && this._indulhat()) {
        this.varT += dt;
        const kell = Object.keys(S?.kesz || {}).length ? TT.szunetMp : TT.elsoSzunetMp;
        if (this.varT > kell) { this.varT = 0; this.indit(this._kovTitok().id); }
      }
      this._hud(); return;
    }
    if (S.allapot === 'lepes' && !S.kudarc) this._lepes(dt);
    this._razziaLep(dt);
    this._hud();
  }
  _lepesKezd() {
    const S = this.S, L = this.L; if (!L) return;
    S.lepesT = 0; S.ott = 0;
    if (L.tipus === 'jelenet') { delete this.TS.jel[L.jelenet.id]; this.T.jel.elesit(L.jelenet); }
    if (L.tipus === 'vigyel') {
      if (L.ido?.mp) S.hatarMp = L.ido.mp;
      else if (L.ido?.ora != null) S.hatarPerc = this._oraPerc(L.ido.ora);
      if (L.razziaIndul) S.razzia = { mp: TT.razziaMp, kesz: false, talalt: null };
      if (L.targy === 'demizson' && L.felvesz) this._demizsonLetesz();
      if (L.targy === 'donga' && !L.felvesz) S.targy = 'nalad';   // a fészer átvezetőjének végén a kezedbe kerül
      if (L.nalad) S.targy = 'nalad';
      if (L.uldozo) { this._lesLetesz(L.uldozo); S.utI = 0; }
    }
    if (L.tipus === 'rajtautes') this._rajtaKezd(L);
    if (L.tipus === 'kostolo' && L.ido?.ora != null) S.hatarPerc = this._oraPerc(L.ido.ora);
  }
  /** A játék órája (ma, vagy ha már elmúlt, holnap) → játékperc. */
  _oraPerc(ora) {
    const p = this.J.S.ido.perc, nap = Math.floor(p / 1440) * 1440;
    let t = nap + ora * 60; if (t - p < 120) t += 1440;
    return t;
  }
  _kov() {
    const S = this.S, D = this.D, L = this.L;
    if (L?.uldozo) this.J.sz?.sztoriJarorTorol?.(L.uldozo.id);
    if (L?.utzar) this._utzarTorol(L.utzar);
    if (L?.tipus === 'vigyel' && L.uldozo && this.rajta) this._rajtaTorol();
    S.lepes++; S.lepesT = 0; S.hatarMp = null; S.hatarPerc = null;
    this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
    if (S.lepes >= D.lepesek.length) { this._titokVege(); return; }
    this._lepesKezd();
  }
  _lepes(dt) {
    const J = this.J, S = this.S, L = this.L; if (!L) return;
    S.lepesT += dt;
    const p = J.jatekosPoz();
    // határidő (valós mp vagy a játék órája)
    if (S.hatarMp != null) { S.hatarMp -= dt; if (S.hatarMp <= 0) { this._kudarc(L.kudarcIdo || 'Lejárt az idő.'); return; } }
    if (S.hatarPerc != null && J.S.ido.perc > S.hatarPerc) { this._kudarc(L.kudarcIdo || 'Lejárt az idő.'); return; }
    if (L.tipus === 'hely') {
      if (!this._indulhat() || !this._ott(L, p) || (L.jarmu && !J.jarmuvek?.vezet)) { S.ott = 0; return; }
      S.ott += dt; if (S.ott < (L.mp || 0)) return;
      this._odaert(L); this._kov(); return;
    }
    if (L.tipus === 'jelenet') {
      const st = this.TS.jel[L.jelenet.id];
      if (!st) { this.T.jel.elesit(L.jelenet); return; }
      if (st.allapot !== 'kesz') return;
      const i = st.valasz ?? null;
      S.valasz[L.id] = i;
      if (L.hatasok && i != null) this._hatas(L.hatasok[i] || []);
      if (L.cetli) cetli(L.cetli.szoveg, 7, { alairas: L.cetli.alairas });
      this._kov(); return;
    }
    if (L.tipus === 'atvezeto') {
      if (L.csakHaNincsRazzia && S.razzia?.kesz) { this._kov(); return; }
      if (L.pos && (!this._ott(L, p))) return;
      if (!this._indulhat()) return;
      this._atvIndit(L); return;
    }
    if (L.tipus === 'vigyel') { this._vigyelLep(L, p); return; }
    if (L.tipus === 'kostolo') { this._kostoloLep(L, p); return; }
    if (L.tipus === 'rajtautes') { this._rajtaLep(L, dt, p); return; }
  }
  /** Ott vagy-e a lépés helyén (pont + sugár, vagy belső tér + pont). */
  _ott(L, p, szoba = L.szoba, helyi = L.helyi, pos = L.pos, r = L.r ?? TT.erkezesTav) {
    if (szoba) {
      if (this.J.belter?.hol?.() !== szoba) return false;
      const c = this._szobaPont(szoba, helyi); return !c || tav(p, c[0], c[1]) < r;
    }
    return !!pos && tav(p, pos[0], pos[1]) < r;
  }
  /** Belső tér helyi pontja → világ (x, z). 'kredenc': a konyha nyugati falánál. */
  _szobaPont(szoba, helyi = [0, 0]) {
    const T = this.J.belter?.terek?.find(t => t.id === szoba), h = T?.h || T?.B?.hej; if (!h) return null;
    const lp = helyi === 'kredenc' ? [-h.W / 2 + h.t + 0.9, 1.35] : helyi || [0, 0];
    return hazbol(h, lp[0], lp[1]);
  }
  _odaert(L) {
    const J = this.J;
    if (L.cetli) setTimeout(() => cetli(L.cetli.szoveg, 8, { alairas: L.cetli.alairas }), L.felirat ? 300 : 0);
    if (L.felirat) J.felirat(L.felirat[0], L.felirat[1], 4);
    if (L.hatas) this._hatas(L.hatas);
    J.hang?.play?.('ui_click', { pitch: 1.5, vol: 0.4 });
  }

  // ------------------------------------------------------------ vigyél (tárgy, határidő, sztori-üldöző, razzia)
  _vigyelLep(L, p) {
    const J = this.J, S = this.S;
    // felvétel
    if (L.felvesz && !this._nalad(L.targy)) {
      if (L.targy === 'demizson' && this.S.targy === 'nalad' && !this._demizsonTetel()) { this._kudarc('A demizson nincs nálad.'); return; }
      if (tav(p, L.felvesz[0], L.felvesz[1]) < TT.felvetelTav + 0.6 && !J.jarmuvek?.vezet && this._indulhat()) {
        this._felvesz(L.targy);
        if (!L.celPos && !L.celSzoba) { this._kov(); return; }
      }
      return;
    }
    if (L.targy === 'demizson' && !this._nalad('demizson')) {
      if (this.elkapva || J.sz?.jelenet?.tipus === 'motozas') { if (!J.sz?.jelenet || this.elkapva) this._kudarc(L.kudarcElkap || 'Elkaptak.'); return; }
      this._kudarc('A demizson nincs nálad.'); return;
    }
    if (this.elkapva) { this._kudarc(L.kudarcElkap || 'Elkaptak.'); return; }
    // a sztori-üldöző: a falu kijáratán áll; ha a közelébe érsz a demizsonnal, mindenképp üldöz (nem véletlen járőr)
    if (L.uldozo) {
      const U = L.uldozo, r = J.sz?.jarorok?.get(U.id) || this._lesLetesz(U);
      if (r && U.tart) r.tart = true;
      // gyalog a felvétel helyén: a sztori-üldöző a motorra vár (gyalog nem lehet lerázni)
      const gyalog = U.gyalogTav && !J.jarmuvek?.vezet && S.lepesT < 600 && tav(p, ...(this.rajtaPont || [p.x, p.z])) < U.gyalogTav;
      S.gyalog = !!gyalog;
      if (r && !r.uld && !S.lerazva && !S.uldozve && !gyalog && S.lepesT >= (U.indulMp || 0)) {
        const o = r.n.obj.position, d = tav(p, o.x, o.z);
        if (!this.lesSzolt && d < 140) { this.lesSzolt = true; J.uzen(L.lesKozel); }
        if (d < U.kenyszer && (J.S.nalad > 0.005 || U.tart)) { r.uldSeb = S.riasztva ? TT.aranyUldozRiasztva : U.seb; J.sz._uldozIndul(r, p); }
      }
    }
    // a sztori útzára: a hegyi út alján; ha a közelébe mész, ez is üldöz
    if (L.utzar && !S.lerazva) {
      const z = J.sz?.jarorok?.get(L.utzar.id) || this._utzarLetesz(L.utzar);
      if (z && !z.uld && tav(p, z.n.obj.position.x, z.n.obj.position.z) < L.utzar.kenyszer) { z.tart = true; z.uldSeb = 22; J.sz._uldozIndul(z, p); S.utzarUldoz = true; }
    }
    // a menekülés útja (rendezett: a dűlő karói és a falu): a jelölő a következő pontra ugrik, ha az előzőt elhagytad
    if (L.utvonal) while ((S.utI || 0) < L.utvonal.length && tav(p, ...L.utvonal[S.utI || 0]) < 18) S.utI = (S.utI || 0) + 1;
    // cél
    const ott = L.celSzoba ? this._ott(L, p, L.celSzoba, L.celHelyi, null, L.r) : L.celPos && tav(p, L.celPos[0], L.celPos[1]) < (L.r ?? TT.erkezesTav);
    if (!ott) return;
    if ((J.sz?.uldozesek?.() || []).length) { if (performance.now() > this.uzenIg) { this.uzenIg = performance.now() + 4000; J.felirat('MÉG ÜLDÖZNEK', L.lerazElobb || 'Előbb rázd le őket.', 3); } return; }
    if (!this._indulhat()) return;
    this._lerak(L.targy);
    if (L.felirat) J.felirat(L.felirat[0], L.felirat[1], 4.5);
    J.hang?.play?.('uveg', { vol: 0.5 });
    this._kov();
  }
  _nalad(targy) {
    if (targy === 'demizson') { const t = this._demizsonTetel(); return !!t && (t.hely === 'nalad' || t.hely === 'jarmu') && t.l > 0.5; }
    return this.S.targy === 'nalad';
  }
  _demizsonTetel() { const id = this.S?.tetel; return id ? this.E.s.tetelek[id] || null : null; }
  /** Fizetve: nagyapa utolsó két demizsonja a pajtában, szem előtt (3 liter fölött: a razzia elviszi). */
  _demizsonLetesz() {
    const S = this.S, E = this.E;
    let t = this._demizsonTetel();
    if (!t) {
      t = E._ujTetel({ gyumolcs: 'szilva', l: TT.demizsonL, q: TT.demizsonQ, fok: TT.demizsonFok, hely: 'prop:tanya' });
      t.nev = 'Nagyapa utolsó demizsonjai';
      S.tetel = t.id;
    } else t.hely = 'prop:tanya';
    S.targy = 'kint';
    this._diszletDemizson(true);
  }
  _felvesz(targy) {
    const J = this.J, S = this.S;
    if (targy === 'demizson') { const t = this._demizsonTetel(); if (t) t.hely = 'nalad'; this._diszletDemizson(false); J.felirat('NAGYAPA DEMIZSONJAI', 'Négy liter és egy jegyzőkönyv-másolat. Harminc év bizonyítéka.', 3.5); }
    else J.felirat('NÁLAD', targy === 'oklevel' ? 'Az oklevél: „Járási pálinkaverseny, aranyérem. Vince, Szőlőhegy.”' : 'Hordódonga, húszéves tölgy.', 3.5);
    if (targy === 'oklevel') this._diszletOklevel(false);
    S.targy = 'nalad';
    J.hang?.play?.('uveg', { vol: 0.5 });
  }
  _lerak(targy) {
    const S = this.S;
    if (targy === 'demizson') { const t = this._demizsonTetel(); if (t) delete this.E.s.tetelek[t.id]; S.tetel = null; }
    S.targy = 'le';
  }

  // ------------------------------------------------------------ a sztori-üldöző (a Hivatal második autója)
  _lesLetesz(u) {
    const r = this.J.sz?.sztoriJaror?.(u.id, u.pos[0], u.pos[1], u.ry);
    if (r) r.uldSeb = u.seb;
    return r;
  }
  esemeny(e) {
    const S = this.S; if (!S?.akt) return;
    const L = this.L, id = L?.uldozo?.id;
    if (e.type === 'uldozesVege' && L?.utzar && e.jaror === L.utzar.id && e.ok === 'elkapott') this.elkapva = true;
    if (e.type === 'uldozesIndul' && id && e.jaror === id) { S.uldozve = true; S.uldozveVolt = true; }
    if (e.type === 'uldozesVege' && id && e.jaror === id) {
      S.uldozve = false;
      if (e.ok === 'elkapott') this.elkapva = true;
      if (e.ok === 'leraztad') { S.lerazva = true; setTimeout(() => this.J.uzen('Lerázva. A kettes kocsi a hídnál keres. A kocsmáros pincéje nyitva.'), 3800); }
    }
    if (e.type === 'raid' && e.prop === 'tanya' && S.razzia && !S.razzia.kesz) {
      S.razzia.kesz = true; S.razzia.talalt = !!e.talalt; S.razzia.okok = e.okok || [];
      const J = this.J;
      if (e.talalt) {
        const ok = 'A razzia talált: ' + (e.okok || []).join(', ') + '. Ernő a jegyzőkönyvbe írta, pontosan.';
        if (this.atv.fut) this.kudarcUtan = ok; else this._kudarc(ok);
      } else setTimeout(() => J.felirat('HÁZKUTATÁS A TANYÁN', '„Na, itt minden rendben. Egyelőre.” Ernő a kredencet is megnézte. Üres.', 4.5), this.atv.fut ? 0 : 400);
    }
  }
  // ------------------------------------------------------------ razzia: visszaszámlálás, majd E.raid('tanya')
  _razziaLep(dt) {
    const S = this.S, R = S?.razzia; if (!R || R.kesz || S.kudarc) return;
    if (this.atv.fut) return;
    R.mp -= dt;
    if (R.mp <= 0) this._razziaMost();
  }
  _razziaMost() {
    const S = this.S, R = S?.razzia; if (!R || R.kesz) return;
    R.mp = 0;
    const r = this.E.raid?.('tanya');
    if (!R.kesz) {   // nincs esemény (pl. nem a tiéd a tanya): nincs mit találni
      R.kesz = true; R.talalt = !!r?.talalt;
    }
  }

  // ------------------------------------------------------------ rajtaütés (A kalap mögött, akció 2026-11-29)
  /** A Gyári két embere a ládájuknál; rajta az oklevél. Nem halálos: gáz (Riasztó → J.fegyver.kabit a csíny-figurán),
   *  lökés (E hátulról vagy kábultan), zaj (légpuskával a vödörre: odanéznek). Ha meglátnak: telefonálnak (S.riasztva:
   *  Ernő gyorsabb), és az egyik a ládához áll; amíg ébren ott áll, nem veheted el. */
  _rajtaKezd(L) {
    const J = this.J, S = this.S;
    this._rajtaTorol();
    const R = this.rajta = { orok: [], zajIg: 0, zajPos: null, riasztva: false, orzi: false, lokDb: 0, kabitDb: 0, zajDb: 0 };
    this.rajtaPont = L.lada;
    S.riasztva = false;
    // a menekülés motoron megy (gyalog Ernő elkap): ha a motor messze maradt, Vince fia felhozza a pincesorra
    const m = J.jarmuvek?.lista?.find(v => v.id === 'mz');
    if (m && !J.jarmuvek.vezet && J.coop?.szerep !== 'kliens' && tav(m, L.lada[0], L.lada[1]) > 60) {
      const [mx, mz] = TH_HELY.rajtaMotor;
      Object.assign(m, { x: mx, z: mz, yaw: Math.PI * 0.8, vx: 0, vz: 0, seb: 0 }); m.talajra(0); m.obj.position.set(m.x, m.y, m.z);
      J.uzen('Vince fia felhozta a motorodat a pincesorra. „Gyalog Ernő elől? Ne nevettesd ki a családot.”');
    }
    for (const o of L.orok) {
      const f = this._uj('gyari_' + o.ki, o.pos[0], o.pos[1], o.ry, o.ki); f.anim(o.ut ? 'setal' : 'all');
      f.obj.userData.cim = o.nev;
      R.orok.push({ f, def: o, allapot: 'jar', wi: 1, latT: 0, lokIg: 0, ry: o.ry });
    }
    this._ladaDiszlet(true, L);
    // a fegyverek: amit nem hoztál, Vince ad (a próba és a videó is ezekkel megy)
    const FG = J.fegyver; let adott = 0;
    if (FG) for (const [id, loszer, szoveg] of L.ad || []) { if (!FG.nalad(id)) { FG.ad(id, loszer); setTimeout(() => J.uzen(szoveg), 600 + adott++ * 3800); } }
    setTimeout(() => J.felirat('RAJTAÜTÉS', L.sz.ad, 4), 300);
  }
  _rajtaTorol() {
    const R = this.rajta; if (!R) return;
    for (const o of R.orok) { o.f.torol(); for (const [k, v] of Object.entries(this.fig)) if (v === o.f) delete this.fig[k]; }
    this._ladaDiszlet(false);
    this.rajta = null; this.rajtaPont = null;
  }
  _lakoF(f) { return this.J.csiny?.lakok?.byObj?.get(f.obj) || null; }
  _rajtaLep(L, dt, p) {
    const J = this.J, S = this.S, R = this.rajta; if (!R) { this._rajtaKezd(L); return; }
    const most = performance.now(), jy = J.jatekos?.yaw ?? 0;
    for (const o of R.orok) {
      const f = o.f, w = f.obj.position, LF = this._lakoF(f);
      const kabult = (LF?.kabitIg || 0) > most;
      if (kabult && !o.kabultVolt) { o.kabultVolt = true; R.kabitDb++; this.J.csiny?.lakok?.buborek?.(LF, L.sz.kabult, 2.4); }
      if (!kabult) o.kabultVolt = false;
      const kiut = kabult || o.lokIg > most;
      // lökés: E az őr közelében (hátulról, vagy ha kábult) — a lépés elkapja a gombot
      if (this.eNyomva && !kiut && tav(p, w.x, w.z) < TT.lokTav) {
        const fx = Math.sin(f.obj.rotation.y), fz = Math.cos(f.obj.rotation.y), dx = p.x - w.x, dz = p.z - w.z;
        const elol = (fx * dx + fz * dz) / (Math.hypot(dx, dz) || 1) > 0.35;
        if (!elol || o.allapot !== 'figyel') this._lok(o, p, L);
      }
      if (kiut) { f.seta = null; continue; }
      // zaj: a vödör felé néznek (és odébb lépnek)
      if (R.zajIg > most && R.zajPos) {
        if (o.allapot !== 'zaj') { o.allapot = 'zaj'; const [zx, zz] = R.zajPos; f.setal(w.x + (zx - w.x) * 0.45, w.z + (zz - w.z) * 0.45, Math.atan2(zx - w.x, zz - w.z)); }
      } else if (o.allapot === 'zaj') { o.allapot = R.riasztva ? 'or' : 'jar'; o.vissza = true; }
      // őrjárat / visszatérés a helyére
      if (o.allapot === 'jar' && !f.seta) {
        if (o.def.ut) { const c = o.def.ut[o.wi % o.def.ut.length]; o.wi++; f.setal(c[0], c[1], null, null, 1.1); }
        else if (o.vissza) { o.vissza = false; f.setal(o.def.pos[0], o.def.pos[1], o.def.ry); }
      }
      if (o.allapot === 'or' && !f.seta && tav(w, L.lada[0], L.lada[1]) > 1.6) f.setal(L.lada[0] + 0.9, L.lada[1] + 0.9, Math.atan2(p.x - L.lada[0], p.z - L.lada[1]));
      // látás: a nézés iránya ± orSzog, orLat m-en belül; orLatMp után lebuktál
      if (o.allapot === 'zaj') continue;
      const ry = f.obj.rotation.y, dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz);
      const szog = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - ry), Math.cos(Math.atan2(dx, dz) - ry))) * 180 / Math.PI;
      if (d < TT.orLat && szog < TT.orSzog) o.latT += dt; else o.latT = Math.max(0, o.latT - dt);
      if (o.latT > TT.orLatMp && !R.riasztva) this._riaszt(o, L);
      if (R.riasztva && o.allapot !== 'or' && o.allapot !== 'figyel') o.allapot = 'figyel';
      if (o.allapot === 'figyel' && !f.seta) f.obj.rotation.y = Math.atan2(dx, dz);
    }
    this.eNyomva = false;
    // az oklevél: a ládánál, ha nincs mellette ébren álló Gyári
    const orzo = R.orok.find(o => { const w = o.f.obj.position, LF = this._lakoF(o.f); return !((LF?.kabitIg || 0) > most || o.lokIg > most) && tav(w, L.lada[0], L.lada[1]) < TT.ladaOrTav; });
    R.orzi = !!orzo && tav(p, L.lada[0], L.lada[1]) < TT.ladaOrTav + 2;
    if (tav(p, L.lada[0], L.lada[1]) < TT.ladaTav && !orzo && !J.jarmuvek?.vezet && this._indulhat()) {
      S.targy = 'nalad'; this._oklevelLadarol();
      J.felirat(...L.sz.felvesz, 3.5); J.hang?.play?.('uveg', { vol: 0.5 });
      S.rajtaEredmeny = { riasztva: R.riasztva, lok: R.lokDb, kabit: R.kabitDb, zaj: R.zajDb };
      this._kov();
    }
  }
  _lok(o, p, L) {
    const J = this.J, f = o.f, w = f.obj.position, R = this.rajta;
    const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    const x0 = w.x, z0 = w.z, x1 = x0 + ux * TT.lokUt, z1 = z0 + uz * TT.lokUt;
    f.seta = null; o.lokIg = performance.now() + TT.lokMp * 1000; R.lokDb++;
    f.obj.rotation.y = Math.atan2(-ux, -uz);
    f.anim('ijedt');
    J.tweenek?.push({ t: 0, dur: 0.45, f: a => { const k = 1 - Math.pow(1 - a, 2); f.obj.position.set(x0 + (x1 - x0) * k, J.V.talaj(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k), z0 + (z1 - z0) * k); } });
    setTimeout(() => { if (this.rajta === R) f.anim('szid'); }, 900);
    setTimeout(() => { if (this.rajta === R) { f.anim(o.def.ut && !R.riasztva ? 'setal' : 'all'); o.allapot = R.riasztva ? 'or' : 'jar'; o.vissza = true; } }, TT.lokMp * 1000);
    const LF = this._lakoF(f); if (LF) J.csiny?.lakok?.buborek?.(LF, L.sz.lok[(R.lokDb - 1) % L.sz.lok.length], 2.6);
    J.hang?.play?.('fek', { pos: w.clone(), vol: 0.3, rate: 2 });
    J.razas?.(0.35);
    J.T?.esemeny?.({ type: 'lokes', kit: o.def.ki });
  }
  _riaszt(o, L) {
    const J = this.J, R = this.rajta, S = this.S;
    R.riasztva = true; S.riasztva = true; o.allapot = 'or';
    const LF = this._lakoF(o.f); if (LF) J.csiny?.lakok?.buborek?.(LF, L.sz.lat, 3);
    o.f.anim('beszel');
    J.felirat(...L.sz.telefon, 4);
    J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    for (const x of R.orok) if (x !== o && x.allapot !== 'zaj') x.allapot = 'figyel';
  }
  /** A légpuska a vödörre: zaj → a Gyáriak odanéznek (TT.zajMp). */
  _vodorTalalat() {
    const R = this.rajta, J = this.J; if (!R) return false;
    R.zajIg = performance.now() + TT.zajMp * 1000; R.zajPos = this.L?.vodor; R.zajDb++;
    J.hang?.play?.('ajto_csapas', { pos: this.diszlet.vodor?.position?.clone?.(), vol: 0.6, rate: 1.8 });
    const v = this.diszlet.vodor; if (v) { v.rotation.z = 0.5; setTimeout(() => { if (v) v.rotation.z = 0; }, 400); }
    for (const o of R.orok) { const LF = this._lakoF(o.f); if (LF && o.lokIg < performance.now()) { J.csiny?.lakok?.buborek?.(LF, this.L.sz.zaj, 2.2); break; } }
    return false;   // a vödör nem „hal meg”: újra lőhető
  }
  _ladaDiszlet(be, L = null) {
    const J = this.J, FG = J.fegyver;
    if (be && !this.diszlet.lada) {
      const [x, z] = L.lada, g = new THREE.Group(); g.name = 'titok:gyariLada';
      const lada = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), this._anyag(0x7a5a36)); lada.position.y = 0.275; g.add(lada);
      for (const sy of [0.12, 0.43]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.62), this._anyag(0x5c4428)); l.position.y = sy; g.add(l); }
      // a Gyári felirata a láda oldalán
      const c = document.createElement('canvas'); c.width = 256; c.height = 96; const k = c.getContext('2d');
      k.fillStyle = '#7a5a36'; k.fillRect(0, 0, 256, 96); k.fillStyle = '#e8e0c8'; k.font = 'bold 34px sans-serif'; k.fillText('GYÁRI', 70, 44); k.font = '18px sans-serif'; k.fillText('hagyományos ízek', 52, 76);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const cim = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); cim.position.set(0, 0.28, 0.305); g.add(cim);
      g.position.set(x, J.V.talaj(x, z), z); g.rotation.y = 0.5;
      J.scene.add(this._arnyek(g)); this.diszlet.lada = g;
      // az oklevél a ládán, a falnak döntve
      const o = new THREE.Group(); o.name = 'titok:oklevelLadan';
      const keret = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.04), this._anyag(0x8a6a2a, 0.5)); o.add(keret);
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), this._anyag(0xe8dcb0)); lap.position.z = 0.025; o.add(lap);
      const erem = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshStandardMaterial({ color: 0xd8b040, metalness: 0.8, roughness: 0.3 })); erem.position.set(0.12, -0.06, 0.03); o.add(erem);
      o.position.set(0, 0.74, -0.08); o.rotation.x = -0.25; g.add(o); this.diszlet.ladaOklevel = o;
      // a bádogvödör a kerítésoszlopon (célpont: zaj)
      const [vx, vz] = L.vodor, v = new THREE.Group(); v.name = 'titok:vodor';
      const osz = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.3, 8), this._anyag(0x5a4630)); osz.position.y = 0.65; v.add(osz);
      const vod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })); vod.position.y = 1.43; v.add(vod);
      v.position.set(vx, J.V.talaj(vx, vz), vz);
      J.scene.add(this._arnyek(v)); this.diszlet.vodor = v;
      this.vodorCel = FG?.celpontAdd?.({ obj: vod, r: 0.24, fajta: 'targy', nev: 'vödör', talalat: () => this._vodorTalalat() }) || null;
    } else if (!be && this.diszlet.lada) {
      this.diszlet.lada.removeFromParent(); this.diszlet.lada = null; this.diszlet.ladaOklevel = null;
      if (this.diszlet.vodor) { FG?.celpontTorol?.(this.diszlet.vodor.children[1]); this.diszlet.vodor.removeFromParent(); this.diszlet.vodor = null; }
      this.vodorCel = null;
    }
  }
  _oklevelLadarol() { const o = this.diszlet.ladaOklevel; if (o) { o.removeFromParent(); this.diszlet.ladaOklevel = null; } }
  _utzarLetesz(u) {
    const J = this.J, r = J.sz?.sztoriJaror?.(u.id, u.pos[0], u.pos[1], u.ry); if (!r) return null;
    const fx = u.pos[0] + Math.cos(u.ry) * 2.6, fz = u.pos[1] - Math.sin(u.ry) * 2.6;
    if (!r.figura && J.sz?.penzugyor) r.figura = J.sz.penzugyor(fx, fz, u.ry + Math.PI / 2, 'penzugyor2');
    r.n.obj.userData.villogo?.(true);
    return r;
  }
  _utzarTorol(u) { const J = this.J, r = J.sz?.jarorok?.get(u.id); if (r?.figura) J.sz.figuraTorol?.(r.figura); J.sz?.sztoriJarorTorol?.(u.id); }

  // ------------------------------------------------------------ kóstoló (Nagyanyád keze)
  _kostoloLep(L, p) {
    const J = this.J, S = this.S;
    if (tav(p, L.celPos[0], L.celPos[1]) >= L.r) { S.szolt = false; return; }
    if (!this._indulhat()) return;
    const tetelek = this.E.tetelekItt('nalad').filter(t => t.l >= L.l - 1e-6);
    if (!tetelek.length) { if (!S.szolt) { S.szolt = true; J.uzen(L.nincs); } return; }
    const t = tetelek.sort((a, b) => b.q - a.q)[0];
    if (t.q < L.minQ) { t.l -= L.l; if (t.l < 0.01) delete this.E.s.tetelek[t.id]; this._kudarc(L.kudarcRossz(t.q)); return; }
    t.l -= L.l; if (t.l < 0.01) delete this.E.s.tetelek[t.id];
    S.kostoltQ = t.q;
    J.hang?.play?.('uveg', { vol: 0.5 });
    this._kov();
  }

  // ------------------------------------------------------------ átvezetők
  _atvIndit(L) {
    const J = this.J, S = this.S, def = ATV[L.atv]; if (!def) { this._kov(); return; }
    S.allapot = 'atv';
    this._kartyaKi(); cetliKi(); clearTimeout(this.kartyaT);   // az előző lépés cetlije és a nyitókártya ne lógjon a képbe
    for (const f of def.figurak || []) { const g = this._uj(f.ki, f.pos[0], f.pos[1], f.ry); g.anim(f.anim || 'all'); }
    this.atv.indit(def, {
      sajat: Object.values(this.fig).map(f => f.obj).concat(Object.values(this.diszlet).filter(Boolean)),
      esemeny: e => this._atvEsemeny(e),
      beszel: (ki, anim, be) => { const f = this.fig[ki]; if (!f) return; if (be) f.nez(J.camera); f.beszel(be, anim); },
      vege: () => {
        for (const f of def.figurak || []) if (!f.marad && this.fig[f.ki]) { this.fig[f.ki].torol(); delete this.fig[f.ki]; }
        S.allapot = 'lepes';
        if (L.cetli) setTimeout(() => cetli(L.cetli.szoveg, 8, { alairas: L.cetli.alairas }), 600);
        if (this.kudarcUtan) { const ok = this.kudarcUtan; this.kudarcUtan = null; this._kudarc(ok); return; }
        this._kov();
      },
    });
  }
  _atvEsemeny(e) {
    const J = this.J;
    if (e.mit === 'ajto') J.hang?.play?.('ajto_csapas', { pos: [TH_HELY.feszer[0], 1, TH_HELY.feszer[1]], vol: 0.5 });
    else if (e.mit === 'kocsi') J.hang?.play?.('fek', { pos: [TH_HELY.les[0], 1, TH_HELY.les[1]] });
    else if (e.mit === 'razzia') this._razziaMost();
  }

  // ------------------------------------------------------------ kudarc és újra
  _kudarc(ok) {
    const S = this.S; if (S.kudarc) return;
    S.kudarc = ok; S.uldozve = false;
    this._kartya('Elbukott', ok, 'R: újra az ellenőrzőpontról', 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
  }
  ujra() {
    const J = this.J, S = this.S; if (!S?.kudarc) return false;
    const L = this.L, D = this.D;
    const cel = L?.ujra ? this.LI(L.ujra) : S.lepes;
    const vissza = () => {
      for (const l of D.lepesek) { if (l.uldozo) J.sz?.sztoriJarorTorol?.(l.uldozo.id); if (l.utzar) this._utzarTorol(l.utzar); }
      this._rajtaTorol(); S.riasztva = false; S.utI = 0; S.gyalog = false;
      S.kudarc = null; S.uldozve = false; S.lerazva = false; S.razzia = null; S.ujraDb = (S.ujraDb || 0) + 1;
      this.elkapva = false; this.lesSzolt = false; this.kudarcUtan = null;
      S.lepes = cel; S.allapot = 'lepes';
      if (L?.ujraHely) J.hely(L.ujraHely[0], L.ujraHely[1], 180, -4);
      if (D.lepesek[cel]?.targy === 'oklevel') this._diszletOklevel(true);
      this._kartyaKi();
      this._lepesKezd();
    };
    J.fade ? J.fade(vissza) : vissza();
    return true;
  }

  // ------------------------------------------------------------ a titok vége
  _titokVege() {
    const J = this.J, S = this.S, D = this.D, TS = this.TS;
    S.kesz[D.id] = { nap: J.S.ido.nap, valasz: { ...S.valasz }, ujra: S.ujraDb || 0, perc: J.S.ido.perc - S.t0 };
    TS.flag['titok_' + D.id + '_kesz'] = true;
    const tobb = TITKOK.filter(t => S.kesz[t.id]).length;
    S.akt = null; S.allapot = null; S.tetel = null; S.targy = null; S.razzia = null;
    this._kartya('Családi titok · ' + D.szam, D.cim, tobb === TITKOK.length ? 'Mind a négy titok a tiéd. A füzetben egy név hiányzik: a tiéd.' : 'A füzetben eggyel kevesebb az üres lap.', 5);
    setTimeout(() => cetli(D.zaro.szoveg, 8, { alairas: D.zaro.alairas }), 5200);
    if (tobb === TITKOK.length) TS.flag.titkokMind = true;
    this.varT = 0;
  }
  /** A döntések hatása (a jelenet csak a választást rögzíti; a hatás itt fut, egy helyen). */
  _hatas(lista) {
    const E = this.E, TS = this.TS, J = this.J;
    for (const h of lista) {
      if (h.flag) TS.flag[h.flag] = h.ertek;
      if (h.penz) { const ki = Math.min(E.core?.money ?? 0, -h.penz); if (E.core) E.core.money -= ki; J.felirat('−' + ki.toLocaleString('hu-HU').replace(/\s/g, ' ') + ' Ft', 'A tizenkét liter ára. Tölgyesi Zsoltnak, harminc év késéssel.', 3); }
      if (h.gyanu) E.addSuspicion?.(h.gyanu[0], h.gyanu[1], 'titok');
      if (h.huseg) { const st = E.s.vevok?.[h.huseg[0]]; if (st) st.huseg = Math.max(0, Math.min(100, st.huseg + h.huseg[1])); }
      if (h.hir) { TS.hirSor.push({ nap: J.S.ido.nap + 1, cim: h.hir }); (this.S.hirek ||= []).push(h.hir); }
      if (h.arSzorzo) TS.flag.titokArSzorzo = { szorzo: h.arSzorzo[0], igNap: J.S.ido.nap + h.arSzorzo[1] };
      if (h.jutalek) TS.flag['jutalek_' + h.jutalek[0]] = h.jutalek[1];
    }
  }

  // ------------------------------------------------------------ díszlet: a fészer, a krétás deszka, az oklevél, a demizsonok
  _epitVilag() {
    const S = this.S, aktiv = id => S?.akt === id || S?.kesz?.[id];
    if (aktiv('fa') && !this.diszlet.feszer) this.diszlet.feszer = this._feszer();
    if (aktiv('nagyanya') && !this.diszlet.deszka) this.diszlet.deszka = this._deszka();
    if (S?.akt === 'arany' && !this.diszlet.oklevel && this.LI('oklevel') >= S.lepes) this._diszletOklevel(true);
    if (S?.akt === 'fizetve' && this.L?.targy === 'demizson' && S.targy !== 'nalad') this._demizsonLetesz();
  }
  _anyag(c, r = 0.9) { return new THREE.MeshStandardMaterial({ color: c, roughness: r }); }
  _arnyek(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
  /** Nagyapa fészere a holtág partján: deszkafal, kátránypapír tető, bent tölgyhasábok és dongák. */
  _feszer() {
    const J = this.J, [x, z] = TH_HELY.feszer, g = new THREE.Group(); g.name = 'titok:feszer';
    const fa = this._anyag(0x6b5238), sotet = this._anyag(0x3d2f22), teto = this._anyag(0x2c2a28, 0.8), tolgy = this._anyag(0x9a7a52);
    const y = J.V.talaj(x, z);
    g.position.set(x, y - 0.05, z); g.rotation.y = 0.35;
    const fal = (w, h, px, pz, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), fa); m.position.set(px, h / 2, pz); m.rotation.y = ry; g.add(m); };
    fal(3.2, 2.1, 0, 1.3, 0); fal(2.6, 2.1, -1.6, 0, Math.PI / 2); fal(2.6, 2.1, 1.6, 0, Math.PI / 2);
    fal(1.1, 2.1, -1.05, -1.3, 0); fal(1.1, 2.1, 1.05, -1.3, 0);
    const t = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.07, 3.1), teto); t.position.set(0, 2.25, 0); t.rotation.x = 0.12; g.add(t);
    for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.9, 8), tolgy); h.rotation.z = Math.PI / 2; h.position.set(-0.6 + (i % 3) * 0.02, 0.13 + Math.floor(i / 3) * 0.23, 0.7 - (i % 3) * 0.25); g.add(h); }
    for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.025), sotet); d.position.set(0.7 + i * 0.1, 0.5, 0.9); d.rotation.z = 0.08; g.add(d); }
    J.scene.add(this._arnyek(g));
    return g;
  }
  /** A présház pincefalának krétás deszkája: hőfok- és időoszlop kerek betűkkel. */
  _deszka() {
    const J = this.J, [x, z] = TH_HELY.preshaz, g = new THREE.Group(); g.name = 'titok:deszka';
    const c = document.createElement('canvas'); c.width = 512; c.height = 384;
    const k = c.getContext('2d'); k.fillStyle = '#3b3530'; k.fillRect(0, 0, 512, 384);
    k.fillStyle = 'rgba(235,232,222,0.88)'; k.font = '44px "Comic Sans MS", "Chalkboard", cursive';
    ['88°  ·  40 p', '92°  ·  1 ó', 'lassan, fedővel', '7 kanál méz', 'J.'].forEach((s, i) => k.fillText(s, 36, 70 + i * 66));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const lap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.82), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    lap.position.set(0, 1.3, 0.03); g.add(lap);
    const keret = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.92, 0.05), this._anyag(0x5a4430)); keret.position.set(0, 1.3, 0); g.add(keret);
    for (const sx of [-0.55, 0.55]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), this._anyag(0x4a3826)); o.position.set(sx, 0.9, -0.04); g.add(o); }
    g.position.set(x, J.V.talaj(x, z), z); g.lookAt(x, J.V.talaj(x, z), z + 3); g.rotation.x = 0;
    J.scene.add(this._arnyek(g));
    return g;
  }
  _diszletOklevel(be) {
    const J = this.J;
    if (be && !this.diszlet.oklevel) {
      const [x, z] = TH_HELY.vinceOklevel, g = new THREE.Group(); g.name = 'titok:oklevel';
      const keret = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.04), this._anyag(0x8a6a2a, 0.5)); g.add(keret);
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), this._anyag(0xe8dcb0)); lap.position.z = 0.025; g.add(lap);
      const erem = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshStandardMaterial({ color: 0xd8b040, metalness: 0.8, roughness: 0.3 })); erem.position.set(0.12, -0.06, 0.03); g.add(erem);
      const oszlop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), this._anyag(0x4a3826)); oszlop.position.set(0, -0.62, -0.06); g.add(oszlop);
      g.position.set(x, J.V.talaj(x, z) + 1.45, z); g.rotation.y = Math.PI * 0.75;
      J.scene.add(this._arnyek(g)); this.diszlet.oklevel = g;
    } else if (!be && this.diszlet.oklevel) { this.diszlet.oklevel.removeFromParent(); this.diszlet.oklevel = null; }
  }
  _diszletDemizson(be) {
    const J = this.J;
    if (be && !this.diszlet.demizson) {
      const g = new THREE.Group(); g.name = 'titok:demizson';
      const uveg = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.12, transparent: true, opacity: 0.7 });
      const fonat = this._anyag(0x9b7a4a, 0.95);
      for (const dx of [-0.28, 0.28]) {
        const t = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), uveg); t.scale.set(1, 1.12, 1); t.position.set(dx, 0.25, 0); g.add(t);
        const n = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 10), uveg); n.position.set(dx, 0.55, 0); g.add(n);
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.2, 0.2, 16, 1, true), fonat); f.position.set(dx, 0.11, 0); g.add(f);
      }
      const [x, z] = TH_HELY.pajta; g.position.set(x, J.V.talaj(x, z), z);
      J.scene.add(this._arnyek(g)); this.diszlet.demizson = g;
    } else if (!be && this.diszlet.demizson) { this.diszlet.demizson.removeFromParent(); this.diszlet.demizson = null; }
  }
  _uj(ki, x, z, ry, modell = ki) { this.fig[ki]?.torol(); const f = new Figura(this.J, modell, x, z, ry); this.fig[ki] = f; this.atv.sajat(f.obj); return f; }
  _diszletTorol() {
    for (const f of Object.values(this.fig)) f.torol(); this.fig = {};
    if (this.rajta) { this.rajta = null; this.rajtaPont = null; }
    this._ladaDiszlet(false);
    this._diszletDemizson(false); this._diszletOklevel(false);
  }

  // ------------------------------------------------------------ HUD (a v8 küldetés elemei: .kd-cel, .kd-jel, .kd-kartya)
  _kartya(fent, cim, alatta = '', mp = 4, marad = false) {
    const el = q('.kd-kartya'); if (!el) return;
    el.querySelector('small').textContent = fent; el.querySelector('b').textContent = cim; el.querySelector('span').textContent = alatta;
    el.classList.toggle('kudarc', marad); el.classList.add('be');
    clearTimeout(this.kartyaT);
    if (!marad) this.kartyaT = setTimeout(() => el.classList.remove('be'), mp * 1000);
  }
  _kartyaKi() { q('.kd-kartya')?.classList.remove('be', 'kudarc'); }
  /** A lépés célja és a jelölő helye → [szöveg, x, z] (x == null: nincs jelölő). */
  _celHely(L) {
    const S = this.S;
    if (L.tipus === 'jelenet') { const h = L.jelenet.hely.pos; return [L.cel, h[0], h[1]]; }
    if (L.tipus === 'rajtautes') {
      const R = this.rajta;
      if (R?.orzi) return [L.sz.orzi, ...L.lada];
      return [L.cel, ...L.lada];
    }
    if (L.tipus === 'vigyel') {
      if (L.felvesz && S.targy !== 'nalad') return [L.cel, ...L.felvesz];
      if (S.gyalog && L.gyalog) { const m = this.J.jarmuvek?.lista?.find(v => v.id === 'mz'); return [L.gyalog, ...(m ? [m.obj.position.x, m.obj.position.z] : L.celPos)]; }
      if (L.utvonal && (S.utI || 0) < L.utvonal.length && !S.uldozve) return [L.cel, ...L.utvonal[S.utI || 0]];
      const szoveg = L.celVisz || L.cel;
      if (L.celSzoba) { const c = this._szobaPont(L.celSzoba, L.celHelyi); return [szoveg, ...(c || [null, null])]; }
      return [szoveg, ...(L.celPos || [null, null])];
    }
    if (L.tipus === 'kostolo') return [L.cel, ...L.celPos];
    if (L.szoba) { const c = this._szobaPont(L.szoba, L.helyi); return [L.cel, ...(c || [null, null])]; }
    return [L.cel || '', ...(L.pos || [null, null])];
  }
  aktivCel() {
    const S = this.S, L = this.L;
    if (!L || S.kudarc || this.atv.fut || (L.tipus === 'atvezeto' && !L.pos)) return null;
    const [szoveg, x, z] = this._celHely(L);
    if (x == null) return null;
    return { cim: this.D.cim, szoveg: S.uldozve ? 'Rázd le a Hivatalt!' : szoveg, x, z, uldoz: !!S.uldozve, kuldetes: true };
  }
  _hud() {
    const J = this.J, S = this.S, cel = q('.kd-cel'), jel = q('.kd-jel'); if (!cel || !jel) return;
    const L = this.L;
    if (!L || S.kudarc || J.mod !== 'jatek' || this.atv.fut || this.T.f?.atv?.fut || J.ui?.isOpen?.() || this.T.jel.fut || (L.tipus === 'atvezeto' && !L.pos)) {
      if (this.hudBe) { cel.classList.remove('be', 'uldoz'); jel.classList.remove('be'); this.hudBe = false; }
      return;
    }
    if (this.T.f?.L) return;   // az I. fejezet küldetése az első
    let [szoveg, x, z] = this._celHely(L);
    const mp = S.hatarMp != null ? Math.ceil(S.hatarMp) : S.hatarPerc != null ? Math.ceil((S.hatarPerc - J.S.ido.perc) / 6 / (this.E.s.idoSzorzo || 1)) : null;
    if (mp != null) szoveg += ` ${L.idoNev ? L.idoNev[0].toUpperCase() + L.idoNev.slice(1) : 'Idő'}: ${Math.floor(Math.max(0, mp) / 60)}:${String(Math.max(0, mp) % 60).padStart(2, '0')}.`;
    if (S.razzia && !S.razzia.kesz) { const r = Math.max(0, Math.ceil(S.razzia.mp)); szoveg += ` Razzia: ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}.`; }
    if (S.uldozve) szoveg = L.targy === 'oklevel' ? 'Rázd le Ernőt! A hegyi út alja le van zárva: a dűlőn, a karók mentén.' : 'Rázd le a Hivatalt! A demizsonok a csomagban vannak.';
    if (L.tipus === 'rajtautes' && this.rajta) szoveg += this.rajta.riasztva ? '  · LEBUKTÁL' : '  · nem láttak';
    cel.querySelector('b').textContent = this.D.cim;
    const sp = cel.querySelector('span'); if (sp.textContent !== szoveg) sp.textContent = szoveg;
    cel.classList.toggle('uldoz', !!S.uldozve); cel.classList.add('be'); this.hudBe = true;
    if (x == null || L.tipus === 'atvezeto' && !L.pos) { jel.classList.remove('be'); return; }
    _v.set(x, J.V.talaj(x, z) + 1.6, z).project(J.camera);
    const mogott = _v.z > 1;
    let sx = _v.x, sy = _v.y;
    if (mogott) { sx = -sx; sy = -sy; }
    const szelen = mogott || Math.abs(sx) > 0.92 || Math.abs(sy) > 0.85;
    if (szelen) { const k = 1 / Math.max(Math.abs(sx) / 0.92, Math.abs(sy) / 0.85, 1e-3); sx *= k; sy *= k; if (mogott) sy = Math.min(sy, -0.6); }
    jel.style.left = ((sx + 1) / 2 * innerWidth) + 'px'; jel.style.top = ((1 - sy) / 2 * innerHeight) + 'px';
    jel.classList.toggle('szelen', szelen);
    const d = Math.round(tav(J.jatekosPoz(), x, z)), dt = d > 999 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m';
    const sm = jel.querySelector('small'); if (sm.textContent !== dt) sm.textContent = dt;
    jel.classList.add('be');
  }

  /** Próbakampók. */
  kampok() {
    const K = this, J = this.J;
    return {
      titokIndit(id) { if (K.T.E !== J.E) K.T._kot(J.E); K._diszletTorol(); if (K.atv.fut) K.atv.vege(true); return K.indit(id); },
      titokUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      titokAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      titokLepes(id) { const S = K.S; if (!S?.akt) return false; const i = K.LI(id); if (i < 0) return false; if (K.atv.fut) K.atv.vege(true); S.kudarc = null; S.allapot = 'lepes'; S.lepes = i; K._lepesKezd(); return true; },
      titokUjra: () => K.ujra(),
      titokRazziaMost: () => { K._razziaMost(); return K.S?.razzia || null; },
      titokSzobaPont: (szoba, helyi) => K._szobaPont(szoba, helyi),
      /** Rajtaütés-próba: az őrök, a láda, a vödör, és ki mit csinál. */
      titokRajta() {
        const R = K.rajta, most = performance.now(); if (!R) return null;
        return { riasztva: R.riasztva, orzi: R.orzi, lok: R.lokDb, kabit: R.kabitDb, zaj: R.zajDb, oklevelLadan: !!K.diszlet.ladaOklevel, vodor: !!K.vodorCel,
          orok: R.orok.map(o => { const w = o.f.obj.position, LF = K._lakoF(o.f); return { ki: o.def.ki, x: kerek(w.x), z: kerek(w.z), ry: kerek(o.f.obj.rotation.y, 2), allapot: o.allapot, kabult: (LF?.kabitIg || 0) > most, lokve: o.lokIg > most, lako: !!LF, latT: kerek(o.latT, 2) }; }) };
      },
      titokRajtaVodor: () => K._vodorTalalat(),
      titokAllapot() {
        const S = K.S; if (!S) return null;
        const L = K.D?.lepesek[S.lepes] || null, les = L?.uldozo && J.sz?.jarorok?.get(L.uldozo.id), p = J.jatekosPoz();
        return { akt: S.akt, allapot: S.allapot, lepes: L?.id || null, tipus: L?.tipus || null, hirek: [...(S.hirek || [])], poz: [kerek(p.x), kerek(p.z)],
          gat: { ui: !!J.ui?.isOpen?.(), ust: !!J.ust?.(), szJel: J.sz?.jelenet?.tipus || null, jel: !!K.T.jel.fut, vezet: !!J.jarmuvek?.vezet, mod: J.mod }, kudarc: S.kudarc, kesz: Object.keys(S.kesz || {}), keszAdat: S.kesz,
          valasz: S.valasz, targy: S.targy, demizson: K._demizsonTetel() ? { hely: K._demizsonTetel().hely, l: K._demizsonTetel().l } : null,
          hatarMp: S.hatarMp != null ? kerek(S.hatarMp) : null, hatarPerc: S.hatarPerc, razzia: S.razzia ? { ...S.razzia, mp: kerek(S.razzia.mp) } : null,
          uldozve: !!S.uldozve, uldozveVolt: !!S.uldozveVolt, lerazva: !!S.lerazva, ujra: S.ujraDb || 0, riasztva: !!S.riasztva, utI: S.utI || 0, gyalog: !!S.gyalog, rajtaEredmeny: S.rajtaEredmeny || null,
          utzar: (() => { const u = L?.utzar && J.sz?.jarorok?.get(L.utzar.id); return u ? { x: kerek(u.n.obj.position.x), z: kerek(u.n.obj.position.z), uld: !!u.uld } : null; })(),
          les: les ? { x: kerek(les.n.obj.position.x), z: kerek(les.n.obj.position.z), uldSeb: les.uldSeb, uld: !!les.uld } : null,
          atvezeto: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2) } : null,
          jelenet: K.T.jel.fut ? { id: K.T.jel.fut.id, fazis: K.T.jel.fut.fazis } : null,
          cel: q('.kd-cel')?.classList.contains('be') ? q('.kd-cel span').textContent : null,
          kartya: q('.kd-kartya')?.classList.contains('be') ? q('.kd-kartya b').textContent : null,
          diszlet: Object.fromEntries(Object.entries(K.diszlet).map(([k, v]) => [k, !!v])), fig: Object.keys(K.fig) };
      },
    };
  }
}
