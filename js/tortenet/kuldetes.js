// Kisüsti — v8 (TERV-v8): a fejezetek és a küldetések motorja, és az I. fejezet („Nagyapa utolsó hordója”).
// Folyam: a 2. napon, a kapu közelében Ernő-átvezető (ATV_ERNO) → „Az első fuvar” (K_FUVAR). v8.1 (2026-11-23): a fuvar
// előtt három lépés: (1) főzés nagyapa füzete szerint (a füzet négy sora pipát vagy keresztet kap; a minőség a demizson
// színén és szintjén látszik, és a kocsmáros fizetségén), majd a friss pálinka a demizsonba; (2) Kovácsné a kerítésnél:
// egy kupica a demizsonból → elmondja nagyapa kerülőjét (piros rongyos karók a dűlőn), vagy nem kap → telefonál, és Ernő
// közelebb, gyorsabban vár; (3) a keresztút felderítése (Ernő a kocsi mellett eszik; ha túl közel mész, észrevesz).
// Utána: demizson a pajtából, fel az MZ-re, a Rozsdás Kancsóhoz zárásig; a keresztútnál a fehér autó (J.sz.sztoriJaror),
// és ha meglát, a TERV-v7 útgráfos üldözése indul. Elkapnak → motozás → „Elbukott”, R: újra az udvarról. Lerázva (vagy a
// kerülőn) a kocsmához érsz → a sarokasztal átvezetője (ATV_SAROK): a fordulat, fizetés a minőség szerint, fejezetzárás.
// Állapot: E.s.tortenet.f1 (a mentéssel megy; v: 2 = a hétlépéses lánc). A figurák és az autók nem mentettek: betöltéskor
// a lépés elejére áll vissza.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, gyoker, cetli, sor, sorKi } from './kozos.js';
import { HELY, F1, FEJEZETEK, ATV_ERNO, ATV_SAROK, K_FUVAR, KERULO, J_KOVACSNE, fizetSor, F1R, K_RAZZIA, ATV_F1_RAZZIA, F1K } from '../../data/fejezetek.js';
import { TORVENY } from '../../data/tartalom.js';

const Q = new URLSearchParams(location.search);
const LES_ID = 'f1_erno';
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const LI = id => K_FUVAR.lepesek.findIndex(l => l.id === id);
const REGI_LANC = ['demizson', 'motor', 'fuvar'];   // a v8 (3 lépéses) mentés indexei
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const huSzam = (x, n = 1) => String(kerek(x, n)).replace('.', ',');

export class Fejezetek {
  constructor(J, T) {
    this.J = J; this.T = T;
    this.atv = new Atvezeto(J);
    this.fig = {};          // ki → Figura (a futó díszlet)
    this.auto = null;       // a kapuhoz gördülő fehér autó (díszlet)
    this.demi = null;       // a demizson a pajtában (díszlet; benne a folyadék szintje)
    this.les = null;        // a felderítéskor a keresztútnál álló autó (díszlet; a fuvarban sztori-járőr lesz belőle)
    this.karok = null;      // nagyapa kerülőjének karói (a fejezet végéig a világ része)
    this.uzenIg = 0; this.lesSzolt = false; this.elkapva = false;
    this.auto_ = !J.TEST || Q.has('fejezet');
    const R = gyoker();
    R.insertAdjacentHTML('beforeend', `
      <div class="kd-cel"><b></b><span></span></div>
      <div class="kd-jel"><small></small></div>
      <div class="kd-fuzet"><b></b><ol></ol></div>
      <div class="kd-kartya"><small></small><b></b><span></span></div>`);
    addEventListener('keydown', e => { if (e.code === 'KeyR' && this.TS?.f1?.kudarc && this.J.mod === 'jatek' && !this.atv.fut) { e.preventDefault(); e.stopImmediatePropagation(); this.ujra(); } }, true);
    // a razzia (2026-11-29): E nyomva az üstnél = szétszedés (a kézi főzés helyett); R a pincénél = a sisak is le
    addEventListener('keydown', e => this._razziaGomb(e, true), true);
    addEventListener('keyup', e => { if (e.code === 'KeyE') this.eLe = false; }, true);
    addEventListener('blur', () => { this.eLe = false; });
  }
  _razziaGomb(e, le) {
    const F = this.F, R = F?.rz, J = this.J;
    if (F?.allapot !== 'razzia' || !R || J.mod !== 'jatek' || this.atv.fut || J.jarmuvek?.vezet) return;
    const p = J.jatekosPoz();
    if (e.code === 'KeyE' && R.sisak === 'ust' && tav(p, HELY.ust[0], HELY.ust[1]) < F1R.ustTav && !J.ust?.()) {
      e.preventDefault(); e.stopImmediatePropagation(); this.eLe = le; return;
    }
    if (e.code === 'KeyR' && tav(p, F1R.pince[0], F1R.pince[1]) < F1R.pinceTav) {
      if (R.sisak === 'nalad') { R.sisak = 'pince'; J.felirat(...K_RAZZIA.sisakLe, 3); J.hang?.play?.('hordo_fedel', { pos: [F1R.pince[0], 0.5, F1R.pince[1]] }); }
      // a pálinka is: az R a pince ajtaján a meglévő kezelővel megy, ha a célkereszt rajta van; a razzia alatt a pince
      // közelében mindenképp (ne a célzáson múljon, amikor Ernő a kapuban van)
      const E = this.E; for (const t of [...E.tetelekItt('nalad'), ...E.tetelekItt('prop:tanya')]) if (t.id !== F.tetel) E.hide(t.id, 'tanya');
    }
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get F() { return this.TS?.f1 || null; }
  get L() { const F = this.F; return F?.allapot === 'lepes' ? K_FUVAR.lepesek[F.lepes] || null : null; }
  /** A küldetés vezet-e most (saját célja van): a tutorial második napi tippjei ilyenkor hallgatnak. */
  vezet() { return !!this.L && !this.F.kudarc; }

  /** Új vagy betöltött játék: a mentett állapot a lépés elejére áll vissza (díszlet nélkül). */
  ujraKot() {
    this._diszletTorol();
    this._katyukTorol();
    if (this.atv.fut) this.atv.fut = null;
    const F = this.F;
    if (!F) { this._karokTorol(); this._hud(); return; }
    if (F.v !== 2) {   // a v8 (3 lépéses) mentés: az új lépések kimaradnak, a demizson nagyapa három litere
      if (F.allapot === 'lepes') F.lepes = LI(REGI_LANC[F.lepes] || 'demizson');
      F.v = 2; F.demi ||= { l: F1.demizsonL, q: F1.demizsonQ, fok: F1.demizsonFok };
    }
    if (F.allapot === 'erno') { F.allapot = 'lepes'; F.lepes = 0; this._f1Kezd(F); }
    if (F.allapot === 'sarok') { F.allapot = 'lepes'; F.lepes = LI('fuvar'); }
    if (F.allapot === 'razzia' || F.allapot === 'razziaAtv') { F.allapot = 'razzia'; F.rz = null; this._razziaAuto(false); this._ustSzerel(true); }
    if (F.fuzet) F.fuzet.fut = null;   // a félbehagyott főzés a sim dolga (a kézi üst a mentéssel megy); a füzet újra figyel
    F.uldozve = false;
    const jk = this.TS.jel?.[J_KOVACSNE.id]; if (jk?.allapot === 'fut') jk.allapot = 'var';
    this._hud();
  }

  // ------------------------------------------------------------ léptetés
  step(dt) {
    const J = this.J, TS = this.TS; if (!TS) return;
    this.dt = dt;   // a töltés animációja a játék idejével megy (a próba léptetésével is)
    for (const f of Object.values(this.fig)) f.update(dt);
    this._karokLep(dt);
    this._pecsetLep(dt);
    if (this.atv.fut) { this.atv.lep(dt); this._fuzetHud(); return; }
    const F = this.F;
    if (F && !this.katyuk) this._katyukLetesz();
    if (F?.allapot === 'razzia') { this._razziaLep(dt); this._hud(); return; }
    if (!F) { if (this.auto_ && this._indulhat()) this.inditErno(); this._hud(); this._fuzetHud(); return; }
    if (F.allapot !== 'erno' && !this.karok) this._karokLetesz();
    if (F.allapot === 'lepes') this._lepes(dt);
    // a fuvar előtti lépések alatt a délután lassan megy (a tutorial a második napon 1-re állítaná: ez fut utolsónak)
    const lassu = !!this.L?.lassu && !F.kudarc;
    if (lassu) { this.E.s.idoSzorzo = F1.lepesIdoSzorzo; this.lassitva = true; }
    else if (this.lassitva) { this.lassitva = false; if (this.E.s.idoSzorzo === F1.lepesIdoSzorzo) this.E.s.idoSzorzo = 1; }
    this._hud();
    this._fuzetHud();
  }
  _indulhat() {
    const J = this.J, S = J.S;
    if (J.mod !== 'jatek' || J.ui?.isOpen?.() || J.ust?.() || J.sz?.jelenet || this.T.jel.fut || this.T.intro?.fut || J.buszNyitva) return false;
    if ((S.ido?.nap ?? 1) < 2) return false;
    const o = (S.ido.perc % 1440) / 60;
    if (o < F1.inditOra[0] || o >= F1.inditOra[1]) return false;
    return tav(J.jatekosPoz(), HELY.kapu[0], HELY.kapu[1]) < F1.inditTav;
  }
  _f1Kezd(F) {
    F.v = 2; F.demi = { l: F1.nagyapaL, q: F1.demizsonQ, fok: F1.demizsonFok };
    F.fuzet = null; F.friss = null; F.menet = 1; F.kupica = false; F.sertodott = false; F.latta = false; F.felderitve = false; F.ernoLatott = false;
    F.cetliOlvasva = false; F.cetliElteve = false; F.felderitT = 0; F.cetliT = 0; F.karo = 0; F.uldozveVolt = false;
  }

  // ------------------------------------------------------------ 1. átvezető: Ernő a kapuban
  inditErno() {
    const J = this.J, TS = this.TS;
    TS.f1 = { allapot: 'erno', lepes: 0, nap: J.S.ido.nap, hatarPerc: 0, tetel: null, kudarc: null, uldozve: false, t0: J.S.ido.perc };
    this._f1Kezd(TS.f1);
    // a régi, álló j01 („Ernő a kapuban”) ezzel lefutott
    if (!TS.jel.j01_erno || TS.jel.j01_erno.allapot !== 'kesz') { this.T.jel._helyszinTorol?.('j01_erno'); TS.jel.j01_erno = { allapot: 'kesz', nap: J.S.ido.nap, v8: true }; }
    this._kartyaKi();
    J.hely(HELY.jatekosKapu[0], HELY.jatekosKapu[1], 180, -3);
    this.atv.indit(ATV_ERNO, {
      esemeny: e => this._ernoEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => {
        this._diszletTorol(['kovacs']);
        const k = this.fig.kovacs; if (k) { k.setal(HELY.kovacsBe[0] - 4, HELY.kovacsBe[1], null, () => { k.torol(); if (this.fig.kovacs === k) delete this.fig.kovacs; }); }
        this._kartya(FEJEZETEK[0].szam + ' fejezet', FEJEZETEK[0].cim, 'Küldetés: ' + K_FUVAR.cim, 4.5);
        TS.f1.allapot = 'lepes'; TS.f1.lepes = 0; TS.f1.lepesT = 0; TS.f1.hatarPerc = J.S.ido.perc + F1.idoPerc;
        J.hang?.play?.('ui_click', { pitch: 0.7, vol: 0.5 });
      },
    });
  }
  _ernoEsemeny(e) {
    const J = this.J, [ax, az] = HELY.autoParkol;
    if (e.mit === 'autoBe') {
      const n = J.npc.jaror([[ax - 0.1, az], [ax, az]], { seb: 0.01, sav: 0 });
      n.var = 1e9; n.obj.rotation.y = Math.PI / 2; J.G?.kontakt(n.obj, 1.05, 2.1);
      this.auto = n;
      this.atv.sajat(n.obj);
      const x0 = ax - 70, ido = 7.5;
      n.obj.position.set(x0, J.V.talaj(x0, az), az);
      J.tweenek.push({ t: 0, dur: ido, f: a => { const k = 1 - Math.pow(1 - a, 2.2), x = x0 + (ax - x0) * k; n.obj.position.set(x, J.V.talaj(x, az), az); } });
      J.hang.jelenet?.('penzugyor', { pos: [ax, 0.7, az], kapu: [HELY.kapu[0], 0, HELY.kapu[1]] });
    } else if (e.mit === 'erno' && e.ki === 'kiszall') {
      const f = this._uj('erno', ax - 1.4, az - 1.4, Math.PI);
      if (e.atugorva) return;
      f.setal(HELY.kapu[0], HELY.kapu[1], Math.PI);
    } else if (e.mit === 'erno' && e.ki === 'vissza') {
      const f = this.fig.erno; if (!f || e.atugorva) return;
      f.setal(ax - 1.4, az - 1.4, null, () => { f.obj.visible = false; });
    } else if (e.mit === 'autoEl') {
      const n = this.auto; if (!n) return;
      if (this.fig.erno) { this.fig.erno.torol(); delete this.fig.erno; }
      J.hang.play?.('ajto_csapas', { pos: n.obj.position.clone() });
      const h = J.hang.loop?.('motor_penzugyor', { pos: n.obj, doppler: true, rpm: 0.3, gaz: 0.5, vol: 0.9 });
      const x0 = n.obj.position.x, z = n.obj.position.z;
      J.tweenek.push({ t: 0, dur: 9, f: a => { const x = x0 + 120 * a * a; n.obj.position.set(x, J.V.talaj(x, z), z); }, kesz: () => { h?.stop?.(0.6); this._autoTorol(n); } });
    } else if (e.mit === 'kovacs') {
      const f = this._uj('kovacs', HELY.kovacsBe[0], HELY.kovacsBe[1], Math.PI / 2);
      if (e.atugorva) { f.obj.position.set(HELY.kovacsAll[0], J.V.talaj(...HELY.kovacsAll), HELY.kovacsAll[1]); return; }
      f.setal(HELY.kovacsAll[0], HELY.kovacsAll[1], Math.atan2(HELY.jatekosKapu[0] - HELY.kovacsAll[0], HELY.jatekosKapu[1] - HELY.kovacsAll[1]));
    }
  }

  // ------------------------------------------------------------ a küldetés lépései
  _lepes(dt) {
    const J = this.J, F = this.F, S = J.S, p = J.jatekosPoz();
    if (F.kudarc) return;
    const L = K_FUVAR.lepesek[F.lepes]; if (!L) return;
    F.lepesT = (F.lepesT || 0) + dt;
    if (F.lepes <= LI('demizson')) this._demizson(true);
    if (L.id === 'fuzet') { this._fuzetLep(dt); return; }
    if (L.id === 'tolt') { this._toltLep(); return; }
    if (L.id === 'kovacsne') { this._kovacsneLep(); return; }
    if (L.id === 'kereszt') { this._keresztLep(dt); return; }
    if (L.id === 'demizson') {
      if (!F.hatarKesz) { F.hatarKesz = true; F.hatarPerc = S.ido.perc + F1.idoPerc; }
      this._lesDiszlet(true);   // a keresztútnál marad, amíg fel nem pakolsz (onnan lesz a sztori-járőr)
      if (tav(p, HELY.demizson[0], HELY.demizson[1]) < F1.felvetelTav && !J.jarmuvek?.vezet) {
        this._demizsonFel();
        this._demizson(false);
        J.felirat('NAGYAPA DEMIZSONJA', K_FUVAR.sz.felvetelUj(huSzam(F.demi.l), Math.round(F.demi.fok)), 3.5);
        J.hang?.play?.('uveg', { vol: 0.6 });
        this._kov();
      }
      return;
    }
    // a demizson nálad van-e még (eladtad, elkobozták, letetted)
    if (!this._demizsonNalad()) {
      if (this.elkapva || J.sz?.jelenet?.tipus === 'motozas') { if (!J.sz?.jelenet) this._kudarc(K_FUVAR.sz.kudarcElkap); return; }
      this._kudarc(K_FUVAR.sz.kudarcNincs); return;
    }
    if (L.id === 'motor') {
      this._lesDiszlet(true);
      const v = J.jarmuvek?.vezet;
      if (v && v.tipus !== 'bicikli') this._kov();
      return;
    }
    if (L.id === 'fuvar') {
      if (!this._les()) this._lesLetesz();
      if (F.lepesT < dt * 1.5 && F.sertodott) J.uzen(K_FUVAR.sz.telefonalt);
      if (S.ido.perc > F.hatarPerc) { this._kudarc(K_FUVAR.sz.kudarcIdo); return; }
      if (!this.lesSzolt && tav(p, ...this._lesHely()) < 130 && !F.uldozve) { this.lesSzolt = true; J.uzen(K_FUVAR.sz.lesKozel); }
      if (this.elkapva && !J.sz?.jelenet) { this._kudarc(K_FUVAR.sz.kudarcElkap); return; }
      this._katyuLep(p);
      // a kerülő karói: a jelölő a következőre ugrik, ha az előzőt elhagytad
      if (F.kupica) while (F.karo < KERULO.length && tav(p, ...KERULO[F.karo]) < F1.karoElhagy) F.karo++;
      if (tav(p, HELY.kocsma[0], HELY.kocsma[1]) < F1.erkezesTav) {
        if ((J.sz?.uldozesek?.() || []).length) { if (performance.now() > this.uzenIg) { this.uzenIg = performance.now() + 4000; J.felirat('MÉG ÜLDÖZNEK', K_FUVAR.sz.lerazElobb, 3); } return; }
        if (J.sz?.jelenet || J.ui?.isOpen?.()) return;
        this.inditSarok();
      }
    }
  }
  _kov() {
    const F = this.F; F.lepes++; F.lepesT = 0; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 });
  }

  // ------------------------------------------------------------ (1) főzés nagyapa füzete szerint
  _fuzetLep(dt) {
    const J = this.J, E = this.E, F = this.F, S = J.S;
    if (!F.fuzet) {
      F.fuzet = { fozes0: S.stat?.fozes ?? 0, ids0: Object.keys(E.s.tetelek), jel: {}, p1: null, p2: null, hoOk: false, kifut: false, kesz: false };
      // a második menethez teli hordó kell (a tutorial cefréje kicsi lehet): ne legyen harmadik főzés
      this._cefreKell((F.menet || 1) >= 2 ? F1.tankCefre.l * 0.75 : 0.5);
    }
    const Z = F.fuzet, U = S.keziUst;
    if (U?.futo) {
      const fut = Z.fut ||= { ho0: U.homerseklet, ed0: U.edeny };
      if (U.homerseklet >= F1.hoSav[0] && U.homerseklet <= F1.hoSav[1]) Z.hoOk = true;
      if (fut.ho0 > 99 && U.homerseklet <= 86.5) Z.kifut = true;   // a sim a kifutáskor 85 fokra ejti
      if (fut.ed0 === 'elo' && U.edeny === 'sziv') Z.p1 = U.haladas;
      if (fut.ed0 === 'sziv' && U.edeny === 'uto') Z.p2 = U.haladas;
      fut.ho0 = U.homerseklet; fut.ed0 = U.edeny;
      this._fuzetItel(false);
    }
    // kész a főzés: az új tétel a friss pálinka
    if ((S.stat?.fozes ?? 0) > Z.fozes0 && !Z.kesz) {
      const uj = Object.values(E.s.tetelek).filter(t => !Z.ids0.includes(t.id) && t.l > 0.01);
      Z.kesz = true; Z.fut = null;
      this._fuzetItel(true);
      if (!uj.length) {   // semmi nem csöpögött a palackba (vágás nélkül a végéig): újra
        J.felirat('NAGYAPA FÜZETE', 'A palackba nem csöpögött semmi. Főzz újra.', 3.5);
        F.fuzet = null; return;
      }
      const t = uj.sort((a, b) => b.l - a.l)[0];
      F.friss = t.id;
      const jo = Object.values(Z.jel).filter(j => j.ok).length;
      J.felirat('NAGYAPA FÜZETE', `${jo}/4 sor rendben. ${huSzam(t.l, 2)} liter friss pálinka, minőség ${t.q}.`, 4);
      this.fuzetMutatIg = performance.now() + 6000;
      this._kov();
    } else if (!U?.futo && !Z.kesz && F.lepesT > 1 && !this._vanCefre() && !J.ust?.()) this._cefreKell();
  }
  /** A füzet négy sora: menet közben (a vágások pillanatában) és a végén ítél. */
  _fuzetItel(vege) {
    const Z = this.F.fuzet, S = K_FUVAR.fuzet.sorok, jel = Z.jel, U = this.J.S.keziUst;
    const tesz = (i, ok, szoveg) => { jel[S[i].id] = { ok, szoveg }; };
    if (Z.kifut) tesz(0, false, S[0].rossz); else if (Z.hoOk) tesz(0, true, S[0].jo);
    if (Z.p1 != null) tesz(1, Z.p1 >= F1.vagas1[0] && Z.p1 <= F1.vagas1[1], Z.p1 < F1.vagas1[0] ? S[1].koran : Z.p1 > F1.vagas1[1] ? S[1].kesobb : S[1].jo);
    else if (vege || (U?.haladas ?? 0) > F1.vagas1[1]) tesz(1, false, S[1].kesobb);
    if (Z.p2 != null) {
      tesz(3, Z.p2 >= F1.vagas2[0] && Z.p2 <= F1.vagas2[1], Z.p2 < F1.vagas2[0] ? S[3].koran : Z.p2 > F1.vagas2[1] ? S[3].kesobb : S[3].jo);
      tesz(2, Z.p1 != null && Z.p2 - Z.p1 >= 0.4, Z.p1 != null && Z.p2 - Z.p1 >= 0.4 ? S[2].jo : S[2].rossz);
    } else if (vege || (U?.haladas ?? 0) > F1.vagas2[1]) {
      tesz(3, false, S[3].kesobb);
      tesz(2, Z.p1 != null, Z.p1 != null ? S[2].jo : S[2].rossz);
    }
  }
  _vanCefre(min = 0.5) { return !!this.E.s.props?.tanya?.hordok?.some(h => h.allapot === 'kesz' && h.l > min); }
  /** Ha nincs kész cefre a tanyán (a tutorial hordója kimaradt, vagy már lefőzted): Kovács bácsi hordója. */
  _cefreKell(min = 0.5) {
    if (this._vanCefre(min) || this.E.s.kezi) return;
    const hordok = this.E.s.props?.tanya?.hordok || []; if (!hordok.length) return;
    const h = hordok.find(x => x.allapot === 'ures') || hordok.find(x => x.allapot !== 'erjed') || hordok[0];
    Object.assign(h, { allapot: 'kesz', gyumolcs: F1.tankCefre.gyumolcs, l: F1.tankCefre.l, q: F1.tankCefre.q, kesz: this.E.now(), kihozatal: 1, adalek: [] });
    this.J.uzen(K_FUVAR.fuzet.nincsCefre);
  }

  // ------------------------------------------------------------ (1b) a friss pálinka a demizsonba
  _toltLep() {
    const J = this.J, E = this.E, F = this.F, p = J.jatekosPoz();
    const t = F.friss && E.s.tetelek[F.friss];
    if (!t || t.l < 0.01) { J.uzen(K_FUVAR.fuzet.elveszett); F.lepes = LI('fuzet'); F.fuzet = null; F.friss = null; return; }
    if (t.hely !== 'nalad' && t.hely !== 'jarmu') return;   // a HUD a csaphoz küld
    if (tav(p, HELY.demizson[0], HELY.demizson[1]) < F1.felvetelTav + 0.4 && !J.jarmuvek?.vezet && !this.tolt) {
      // a demizsonba legfeljebb F1.demizsonMax fér; a maradék nálad marad (eladható)
      const D = F.demi, bele = Math.min(t.l, Math.max(0, F1.demizsonMax - D.l)), l = D.l + bele;
      const uj = { l, q: Math.round((D.q * D.l + t.q * bele) / l), fok: (D.fok * D.l + t.fok * bele) / l };
      if (t.l - bele > 0.01) t.l -= bele; else delete E.s.tetelek[F.friss];
      F.friss = null;
      const regi = D.l;
      F.demi = uj;
      this.tolt = { t: 0, l0: regi };
      J.hang?.play?.('toltes', { pos: [HELY.demizson[0], 0.6, HELY.demizson[1]], vol: 0.8 });
      J.felirat('NAGYAPA DEMIZSONJA', K_FUVAR.sz.toltve(huSzam(uj.l), Math.round(uj.fok), uj.q), 4);
      if (uj.l < F1.teleL) {   // még nincs tele: a füzet szerint még egy menet (a cefre, ha kell, Kovács bácsié)
        setTimeout(() => J.uzen(K_FUVAR.fuzet.nincsTele(huSzam(uj.l))), 4200);
        F.lepes = LI('fuzet'); F.lepesT = 0; F.fuzet = null; F.menet = (F.menet || 1) + 1;
        J.hang?.play?.('ui_click', { pitch: 1.0, vol: 0.4 });
      } else this._kov();
    }
  }

  // ------------------------------------------------------------ (2) Kovácsné a kerítésnél
  _kovacsneLep() {
    const F = this.F, TS = this.TS, jel = this.T.jel;
    const st = TS.jel[J_KOVACSNE.id];
    if (!st) { jel.elesit(J_KOVACSNE); return; }
    if (st.allapot === 'fut' && !jel.fut) st.allapot = 'var';
    if (st.allapot !== 'kesz') return;
    if (TS.flag.f1Kupica) {
      F.kupica = true;
      F.demi.l = Math.max(0.1, F.demi.l - F1.kupicaL);
      this.J.hang?.play?.('uveg', { vol: 0.5 });
    } else F.sertodott = true;
    this._kov();
  }

  // ------------------------------------------------------------ (3) a keresztút felderítése
  _lesHely() { return this.F?.sertodott ? HELY.lesKozel : HELY.les; }
  _keresztLep(dt) {
    const J = this.J, F = this.F, p = J.jatekosPoz();
    this._lesDiszlet(true);
    const [lx, lz] = this._lesHely();
    // Ernő a kocsi mellett, nyugatra (a tanya felé) néz: elölről 34 m-ről, bárhonnan 7 m-ről vesz észre
    const ef = this.fig.ernoLes?.obj.position, ex = ef ? ef.x : lx, ez = ef ? ef.z : lz;
    const de = tav(p, ex, ez), elol = ex - p.x;
    if (!F.ernoLatott && ((de < F1.ernoSzol && elol > de * 0.42) || de < F1.ernoKozel)) {
      F.ernoLatott = true; F.latta = true;
      const f = this.fig.ernoLes; if (f) { f.nez(J.camera); f.beszel(true, 'interact-right'); setTimeout(() => f.beszel(false), 2600); }
      sor('erno', K_FUVAR.sz.ernoSzol, 3);
      setTimeout(() => J.uzen(K_FUVAR.sz.ernoLatott), 3200);
    }
    // 1) nézed-e a kocsit (a kamera vízszintes iránya és a kocsi iránya közti szög), jó távolságból
    const cam = J.camera; cam.getWorldDirection(_v); _v.y = 0; _v.normalize();
    const nezi = (x, z) => { _w.set(x - cam.position.x, 0, z - cam.position.z); const dd = _w.length(); _w.normalize(); return [dd, Math.acos(Math.max(-1, Math.min(1, _v.dot(_w)))) * 180 / Math.PI]; };
    if (!F.latta) {
      const [dd, szog] = nezi(lx, lz);
      if (dd >= F1.felderitTav[0] && dd <= F1.felderitTav[1] && szog < F1.felderitSzog && !J.ui?.isOpen?.()) F.felderitT = (F.felderitT || 0) + dt;
      if ((F.felderitT || 0) >= F1.felderitMp) {
        F.latta = true;
        J.felirat('A KERESZTÚTNÁL', K_FUVAR.sz.felderitve, 4);
        setTimeout(() => J.uzen(K_FUVAR.sz.lopakodj), 4200);
        J.hang?.play?.('ui_click', { pitch: 1.4, vol: 0.4 });
      }
      return;
    }
    // 2) mögüle (keletről) a kezére nézni: a cetli; ha közben észrevesz, összehajtja
    if (!F.ernoLatott) {
      const [dd, szog] = nezi(ex, ez);
      if (p.x > ex && dd < F1.lesMogott && szog < 14 && !J.ui?.isOpen?.()) F.cetliT = (F.cetliT || 0) + dt;
      if ((F.cetliT || 0) < F1.cetliMp) return;
      F.cetliOlvasva = true;
      cetli(K_FUVAR.sz.cetli, 7, { alairas: '— Ernő cetlije' });
    } else F.cetliElteve = true;
    F.felderitve = true;
    J.felirat('FELDERÍTVE', F.cetliOlvasva ? K_FUVAR.sz.cetliOlvasva : K_FUVAR.sz.cetliElteve, 4);
    setTimeout(() => J.uzen(F.kupica ? K_FUVAR.sz.felderitKerulo : K_FUVAR.sz.felderitNincs), 7400);
    J.hang?.play?.('ui_click', { pitch: 1.6, vol: 0.4 });
    this._kov();
  }
  /** A keresztútnál álló autó és Ernő a kocsi mellett (díszlet: a felderítéstől a felpakolásig). */
  _lesDiszlet(be) {
    const J = this.J;
    if (be && !this.les) {
      const [x, z] = this._lesHely();
      const n = J.npc.jaror([[x + 0.1, z], [x, z]], { seb: 0.01, sav: 0 });
      n.var = 1e9; n.obj.rotation.y = -Math.PI / 2; n.obj.position.set(x, J.V.talaj(x, z), z);
      J.G?.kontakt(n.obj, 1.05, 2.1);
      this.les = n;
      const [ex, ez] = [x + (HELY.ernoLes[0] - HELY.les[0]), z + (HELY.ernoLes[1] - HELY.les[1])];
      const f = this._uj('ernoLes', ex, ez, -Math.PI / 2, 'erno');
      f.anim('all');
    } else if (!be && this.les) {
      const n = this.les; this.les = null;
      J.G?.kontaktTorol(n.obj); if (J.npc.lista.includes(n)) J.npc.torol(n);
      if (this.fig.ernoLes) { this.fig.ernoLes.torol(); delete this.fig.ernoLes; }
    }
  }

  // ------------------------------------------------------------ nagyapa kerülője: karók piros ronggyal
  _karokLetesz() {
    const J = this.J, g = new THREE.Group(); g.name = 'kuldetes:karok';
    const fa = new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 0.95 });
    const rongy = new THREE.MeshStandardMaterial({ color: 0xa8231b, roughness: 0.85, side: THREE.DoubleSide });
    const karoGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.55, 7); karoGeo.translate(0, 0.72, 0);
    const csucsGeo = new THREE.ConeGeometry(0.035, 0.08, 7); csucsGeo.translate(0, 1.53, 0);
    const rongyGeo = new THREE.PlaneGeometry(0.34, 0.2, 4, 2); rongyGeo.translate(0.17, -0.1, 0);
    const csomoGeo = new THREE.SphereGeometry(0.055, 8, 6);
    this.rongyok = [];
    KERULO.forEach(([x, z], i) => {
      const k = new THREE.Group(); k.position.set(x, J.V.talaj(x, z) - 0.05, z);
      k.rotation.set((Math.sin(i * 2.3) * 0.06), i * 1.7, Math.cos(i * 1.9) * 0.07);   // kézzel vert karó: nem áll egyenesen
      const m = new THREE.Mesh(karoGeo, fa); m.add(new THREE.Mesh(csucsGeo, fa)); k.add(m);
      const r = new THREE.Mesh(rongyGeo, rongy); r.position.set(0.03, 1.36, 0); k.add(r);
      const cs = new THREE.Mesh(csomoGeo, rongy); cs.position.set(0, 1.36, 0); cs.scale.set(1, 0.8, 1); k.add(cs);
      k.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.rongyok.push({ r, f: i * 0.9 });
      g.add(k);
    });
    J.scene.add(g); this.karok = g; this.karoT = 0;
  }
  _karokLep(dt) {
    if (!this.karok) return;
    this.karoT += dt;
    for (const { r, f } of this.rongyok) { r.rotation.y = 0.5 * Math.sin(this.karoT * 2.1 + f) + 0.25; r.rotation.z = -0.35 + 0.12 * Math.sin(this.karoT * 3.3 + f * 1.3); }
  }
  _karokTorol() { if (this.karok) { this.karok.removeFromParent(); this.karok = null; this.rongyok = []; } }

  // ------------------------------------------------------------ a demizson
  _demizsonFel() {
    const E = this.E, F = this.F, D = F.demi || { l: F1.demizsonL, q: F1.demizsonQ, fok: F1.demizsonFok };
    const t = E._ujTetel({ gyumolcs: 'szilva', l: D.l, q: D.q, fok: D.fok, hely: 'nalad' });
    t.nev = 'Nagyapa demizsonja';
    F.tetel = t.id;
  }
  _demizsonNalad() {
    const t = this.F?.tetel && this.E.s.tetelek[this.F.tetel];
    return !!t && t.l > 0.5 && (t.hely === 'nalad' || t.hely === 'jarmu');
  }
  _demizson(be) {
    const J = this.J;
    if (be && !this.demi) {
      const g = new THREE.Group(); g.name = 'kuldetes:demizson';
      const uveg = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.62, depthWrite: false });
      const test = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), uveg); test.scale.set(1, 1.12, 1); test.position.y = 0.25; test.renderOrder = 2; g.add(test);
      const nyak = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 12), uveg); nyak.position.y = 0.55; nyak.renderOrder = 2; g.add(nyak);
      const dugo = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 })); dugo.position.y = 0.65; g.add(dugo);
      const fonat = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.2, 0.2, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x9b7a4a, roughness: 0.95, side: THREE.DoubleSide })); fonat.position.y = 0.11; g.add(fonat);
      // a pálinka benne: a szintje a literekből, a színe és a zavarossága a minőségből (a füzet ítélete látszik)
      const ital = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xf1e2b4, roughness: 0.08, transparent: true, opacity: 0.55, depthWrite: false }));
      ital.position.y = 0.25; ital.scale.set(1, 1.12, 1); ital.renderOrder = 1; g.add(ital);
      g.traverse(o => { if (o.isMesh && o !== ital) { o.castShadow = true; o.receiveShadow = true; } });
      const [x, z] = HELY.demizson; g.position.set(x, J.V.talaj(x, z), z);
      J.scene.add(g); this.demi = g; this.ital = ital; this.italL = -1;
    } else if (!be && this.demi) { this.demi.removeFromParent(); this.demi = null; this.ital = null; }
    if (this.demi) this._italFrissit();
  }
  /** A folyadék a demizsonban: a szint (térfogat szerint, gömbszelet) és a szín; töltéskor 2,6 mp alatt emelkedik. */
  _italFrissit() {
    const F = this.F, D = F?.demi; if (!D || !this.ital) return;
    let l = D.l;
    if (this.tolt) { this.tolt.t += this.dt || 0; const a = Math.min(1, this.tolt.t / F1.toltesMp); l = this.tolt.l0 + (D.l - this.tolt.l0) * (1 - Math.pow(1 - a, 2)); if (a >= 1) this.tolt = null; }
    if (Math.abs(l - this.italL) < 0.004) return;
    this.italL = l;
    const r = 0.205, frac = Math.min(0.97, l / 3.4);
    // a gömbszelet térfogata V(h) = πh²(3r − h)/3; a teli gömbhöz mért arányból felezéssel a magasság
    let lo = 0, hi = 2 * r; for (let i = 0; i < 24; i++) { const h = (lo + hi) / 2; ((h * h * (3 * r - h)) / (4 * r * r * r) < frac ? (lo = h) : (hi = h)); }
    const yTop = -r + (lo + hi) / 2, pts = [];
    for (let i = 0; i <= 14; i++) { const y = -r + (yTop + r) * i / 14; pts.push(new THREE.Vector2(Math.sqrt(Math.max(0, r * r - y * y)), y)); }
    pts.push(new THREE.Vector2(0, yTop));
    this.ital.geometry.dispose(); this.ital.geometry = new THREE.LatheGeometry(pts, 20);
    const m = this.ital.material, qq = D.q;
    m.color.setHex(qq >= 78 ? 0xf3e6bd : qq >= 60 ? 0xe6cc84 : 0xc8a45e); m.opacity = qq >= 78 ? 0.5 : qq >= 60 ? 0.66 : 0.82;
  }

  // ------------------------------------------------------------ a les: a fehér autó a keresztútnál
  _les() { return this.J.sz?.jarorok?.get(LES_ID) || null; }
  _lesLetesz() {
    this._lesDiszlet(false);
    const F = this.F, [x, z] = this._lesHely();
    const r = this.J.sz?.sztoriJaror?.(LES_ID, x, z, -Math.PI / 2);
    if (r) r.uldSeb = (F?.sertodott ? F1.sertodottSeb : F1.uldozSeb) + (F?.ernoLatott ? 1 : 0);
    return r;
  }
  esemeny(e) {
    const F = this.F; if (!F) return;
    if (e.type === 'uldozesIndul' && e.jaror === LES_ID) { F.uldozve = true; F.uldozveVolt = true; }
    if (e.type === 'uldozesVege' && e.jaror === LES_ID) {
      F.uldozve = false;
      if (e.ok === 'elkapott') this.elkapva = true;
      if (e.ok === 'leraztad') setTimeout(() => this.J.uzen(K_FUVAR.sz.lerazva), 3800);
    }
  }

  // ------------------------------------------------------------ kudarc és újra
  _kudarc(ok) {
    const F = this.F; if (F.kudarc) return;
    F.kudarc = ok;
    this._kartya('Elbukott', ok, K_FUVAR.sz.ujra, 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
  }
  /** Újra az udvarról: a demizson nálad, az MZ mellett, a határidő (ha kell) kitolva, a les újra a keresztútnál. */
  ujra() {
    const J = this.J, F = this.F; if (!F?.kudarc) return false;
    const vissza = () => {
      J.sz?.sztoriJarorTorol?.(LES_ID);
      if (!this._demizsonNalad()) { if (F.tetel) delete this.E.s.tetelek[F.tetel]; this._demizsonFel(); }
      const m = J.jarmuvek?.lista?.find(v => v.id === 'mz');
      const [mx, mz] = m ? [m.x ?? m.obj.position.x, m.z ?? m.obj.position.z] : HELY.motor;
      J.hely(mx + 1.6, mz - 1.2, 180, -4);
      F.hatarPerc = Math.max(F.hatarPerc, J.S.ido.perc + F1.idoPerc * 0.75);
      F.kudarc = null; F.uldozve = false; F.lepes = LI('motor'); F.lepesT = 0; F.ujra = (F.ujra || 0) + 1; F.karo = 0;
      this.elkapva = false; this.lesSzolt = false;
      this._kartyaKi();
      J.idougras?.();
    };
    J.fade ? J.fade(vissza) : vissza();
    return true;
  }

  // ------------------------------------------------------------ 2. átvezető: a sarokasztal (fordulat)
  /** A kocsmáros fizetsége: literenként, a minőség szerint (a füzet ítélete itt fordul pénzre). */
  _fizetes() {
    const F = this.F, t = F.tetel && this.E.s.tetelek[F.tetel];
    const l = t?.l ?? F.demi?.l ?? F1.demizsonL, qq = t?.q ?? F.demi?.q ?? F1.demizsonQ;
    const szorzo = Math.min(1.12, Math.max(0.6, 0.55 + 0.45 * qq / 80));
    return { osszeg: Math.max(1000, Math.round(F1.literAr * l * szorzo / 1000) * 1000), q: qq, l };
  }
  inditSarok() {
    const J = this.J, F = this.F;
    F.allapot = 'sarok'; this._kartyaKi();
    J.sz?.sztoriJarorTorol?.(LES_ID);
    this._lesDiszlet(false);
    const fz = this._fizetes(); F.fizetOsszeg = fz.osszeg;
    const def = { ...ATV_SAROK, sorok: ATV_SAROK.sorok.map(s => (s.fizet ? { ...s, szoveg: fizetSor(fz.osszeg, fz.q) } : s)) };
    J.hely(HELY.jatekosKocsma[0], HELY.jatekosKocsma[1], 0, -3);
    this.atv.indit(def, {
      esemeny: e => this._sarokEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => this._sarokVege(),
    });
  }
  /** A sarokasztal vége: fizetés, aztán (akció, 2026-11-29) a főzde lebukása — a fejezet a razzia után zárul. */
  _sarokVege() {
    const J = this.J, F = this.F;
    if (!F.fizetve) this._sarokEsemeny({ mit: 'fizet' });
    this._diszletTorol(['kristof']);
    const k = this.fig.kocsmaros; if (k) { k.setal(HELY.kocsmaros[0], HELY.kocsmaros[1] - 2.2, null, () => { k.torol(); if (this.fig.kocsmaros === k) delete this.fig.kocsmaros; }); }
    J.felirat('+' + (F.fizetOsszeg || F1.fizet).toLocaleString('hu-HU').replace(/\s/g, ' ') + ' Ft', 'A kocsmáros fizetett. A demizson a pincében. Most: haza, az üsthöz!', 3.5);
    this._razziaKezd();
  }
  _sarokEsemeny(e) {
    const J = this.J;
    if (e.mit === 'kocsmaros') {
      const f = this._uj('kocsmaros', HELY.kocsmaros[0], HELY.kocsmaros[1] - 1.6, 0);
      if (!e.atugorva) f.setal(HELY.kocsmaros[0], HELY.kocsmaros[1], 0);
    } else if (e.mit === 'kristof' && e.ki === 'ul') {
      this._uj('kristof', HELY.kristofUl[0], HELY.kristofUl[1], Math.PI * 0.85);
    } else if (e.mit === 'kristof' && e.ki === 'feláll') {
      const f = this.fig.kristof; if (!f) return;
      if (!e.atugorva) f.setal(HELY.kristofAll[0], HELY.kristofAll[1], Math.atan2(HELY.jatekosKocsma[0] - HELY.kristofAll[0], HELY.jatekosKocsma[1] - HELY.kristofAll[1]));
    } else if (e.mit === 'kristof' && e.ki === 'el') {
      const f = this.fig.kristof; if (!f) return;
      if (e.atugorva) { f.torol(); delete this.fig.kristof; return; }
      f.setal(HELY.kristofAll[0] + 12, HELY.kristofAll[1] + 7, null, () => { f.torol(); if (this.fig.kristof === f) delete this.fig.kristof; });
    } else if (e.mit === 'fizet') {
      const F = this.F, E = this.E;
      const osszeg = F.fizetOsszeg || this._fizetes().osszeg; F.fizetOsszeg = osszeg;
      if (F.tetel && E.s.tetelek[F.tetel]) delete E.s.tetelek[F.tetel];
      if (!F.fizetve) { F.fizetve = true; E._bevetel?.(osszeg, 'eladas'); E.addXp?.(osszeg * 0.01); J.hang?.play?.('penz', { vol: 0.8 }); }
    }
  }
  _fejezetVege() {
    const J = this.J, F = this.F, TS = this.TS;
    if (!F.fizetve) this._sarokEsemeny({ mit: 'fizet' });
    F.allapot = 'kesz'; F.kesz = J.S.ido.perc;
    TS.flag.fejezet = 2; TS.flag.gyariTipp = true;
    TS.hirSor.push({ nap: J.S.ido.nap + 1, cim: F.uldozveVolt ? K_FUVAR.hirmondo : K_FUVAR.hirmondoKerulo });
    if (F.rz) TS.hirSor.push({ nap: J.S.ido.nap + 1, cim: F.rz.itelet === 'tiszta' ? K_RAZZIA.hirTiszta : K_RAZZIA.hirTalalt });
    this._diszletTorol(['kristof']);
    setTimeout(() => cetli(K_FUVAR.cetliVege, 7, { alairas: '— Nagyapa' }), 1200);
    setTimeout(() => this._kartya('Következik', FEJEZETEK[0].kov, '', 4), 9000);
  }

  // ------------------------------------------------------------ akció (2026-11-29): a főzde lebukása
  /** A sarokasztal után: F1R.mp valós mp, amíg Ernő a kapuhoz ér. A teendő: az üst szétszedése (E nyomva), a sisak és a
   *  pajtában maradt pálinka a pincébe (R). Ernő autója az utolsó F1R.autoMp-ben látható a Fő úton, szirénával. */
  _razziaKezd() {
    const J = this.J, F = this.F, E = this.E;
    F.allapot = 'razzia';
    F.rz = { mp: F1R.mp, sisak: 'ust', itelet: null, t: 0 };
    J.I?.ustKi?.();   // a kézi üstmódból ki: a razzia alatt az E az üst szétszedése (nyitott üstmódban elveszne)
    // a második menet maradéka a pajtában, szem előtt (ha nincs ott amúgy is pálinka): ezt is el kell tüntetni
    const fent = E.literItt('prop:tanya');
    if (fent < F1R.maradekL * 0.5) {
      const t = E._ujTetel({ gyumolcs: 'szilva', l: F1R.maradekL, q: F1R.maradekQ, fok: F1R.maradekFok, hely: 'prop:tanya' });
      t.nev = 'A második menet maradéka'; F.rz.maradek = t.id;
    }
    this._uvegek(true);
    this._kartya('Akció', K_RAZZIA.cim, K_RAZZIA.haza, 3.5);
    J.hang?.play?.('ui_click', { pitch: 0.6, vol: 0.6 });
  }
  _razziaLep(dt) {
    const J = this.J, F = this.F, R = F.rz, E = this.E; if (!R) { this._razziaKezd(); return; }
    if (J.mod !== 'jatek') return;
    R.t += dt; R.mp -= dt;
    const p = J.jatekosPoz();
    // az üst szétszedése: E nyomva az üstnél (a kézi főzés helyett: a lépés elkapja a gombot)
    const ustKozel = tav(p, HELY.ust[0], HELY.ust[1]) < F1R.ustTav && !J.jarmuvek?.vezet;
    if (R.sisak === 'ust' && ustKozel && this.eLe && !J.ust?.()) {
      R.szed = (R.szed || 0) + dt;
      if (!R.kopog || R.szed > R.kopog) { R.kopog = (R.kopog || 0) + 0.6; J.hang?.play?.('hordo_fedel', { pos: [HELY.ust[0], 1.3, HELY.ust[1]], vol: 0.5, rate: 1.4 }); }
      if (R.szed >= F1R.szedMp) { R.sisak = 'nalad'; this._ustSzerel(false); J.felirat(...K_RAZZIA.szedve, 3); }
    } else if (!this.eLe) R.szed = 0;
    // a pajtában maradt pálinka üvegei: ami szem előtt van, az látszik
    this._uvegek(E.literItt('prop:tanya') > 0.05);
    // az autó: az utolsó F1R.autoMp-ben a Fő úton keletről, szirénával és villogóval
    if (R.mp <= F1R.autoMp && !this.rAuto) this._razziaAuto(true);
    if (this.rAuto) {
      const a = Math.min(1, 1 - R.mp / F1R.autoMp), [ax, az] = HELY.autoParkol, x = F1R.autoX0 + (ax - F1R.autoX0) * (1 - Math.pow(1 - a, 1.6));
      this.rAuto.obj.position.set(x, J.V.talaj(x, az), az); this.rAuto.obj.rotation.y = -Math.PI / 2;
    }
    // Ernő a kapuban: a kézi üstmódból kilépsz (különben a lebukás átvezetője sosem indul — robotmérés, 2026-11-29)
    if (R.mp <= 0 && J.ust?.()) J.I?.ustKi?.();
    if (R.mp <= 0 && !J.jarmuvek?.vezet && !J.ust?.() && !J.ui?.isOpen?.() && !this.T.jel.fut) this._razziaAtv();
    else if (R.mp <= 0 && J.jarmuvek?.vezet) J.jarmuvek.kiszall?.();
  }
  _razziaAuto(be) {
    const J = this.J;
    if (be && !this.rAuto) {
      const [ax, az] = HELY.autoParkol;
      const n = J.npc.jaror([[F1R.autoX0, az], [F1R.autoX0 - 0.1, az]], { seb: 0.01, sav: 0 });
      n.var = 1e9; n.obj.rotation.y = -Math.PI / 2; n.obj.position.set(F1R.autoX0, J.V.talaj(F1R.autoX0, az), az);
      J.G?.kontakt(n.obj, 1.05, 2.1);
      n.obj.userData.villogo?.(true);
      this.rAuto = n; this.rSzirena = J.hang.loop?.('szirena', { pos: n.obj, doppler: true, vol: 1 });
      J.felirat(...K_RAZZIA.auto, 3);
    } else if (!be && this.rAuto) {
      this.rSzirena?.stop?.(0.8); this.rSzirena = null;
      this._autoTorol(this.rAuto); this.rAuto = null;
    }
  }
  /** Mi marad szem előtt: a sisak az üstön (vagy nálad), és a pajtában a pálinka. */
  _razziaItelet() {
    const R = this.F.rz, ust = R.sisak !== 'pince', pal = this.E.literItt('prop:tanya') > 0.05;
    return ust && pal ? 'mind' : ust ? 'ust' : pal ? 'palinka' : 'tiszta';
  }
  _razziaAtv() {
    const J = this.J, F = this.F, R = F.rz;
    F.allapot = 'razziaAtv'; this._kartyaKi();
    R.itelet = this._razziaItelet();
    const sorok = K_RAZZIA.itelet[R.itelet];
    const def = { ...ATV_F1_RAZZIA, sorok: ATV_F1_RAZZIA.sorok.map(s => (s.itelet != null ? { ...s, szoveg: sorok[s.itelet] } : s)) };
    J.hely(F1R.jatekosKapu[0], F1R.jatekosKapu[1], 180, -3);
    if (this.rAuto) { const [ax, az] = HELY.autoParkol; this.rAuto.obj.position.set(ax, J.V.talaj(ax, az), az); this.atv.sajat(this.rAuto.obj); }
    this.atv.indit(def, {
      esemeny: e => this._razziaEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => this._razziaVege(),
    });
  }
  _razziaEsemeny(e) {
    const J = this.J, [ax, az] = HELY.autoParkol;
    if (e.mit === 'erno' && e.ki === 'kiszall') {
      const f = this._uj('erno', ax - 1.4, az - 1.4, Math.PI);
      if (!e.atugorva) f.setal(HELY.kapu[0], HELY.kapu[1], Math.PI);
    } else if (e.mit === 'erno' && e.ki === 'pajta') {
      this._uj('erno', 7.9, -5.2, Math.atan2(HELY.ust[0] - 7.9, HELY.ust[1] + 5.2));
      this.rSzirena?.stop?.(0.6); this.rSzirena = null;
    } else if (e.mit === 'itelet') this._razziaKovetkezmeny();
  }
  /** A következmény: amit szem előtt talált, azt lefoglalja (pálinka) vagy lepecsételi (az üst: pecsetPerc-ig nem főz). */
  _razziaKovetkezmeny() {
    const J = this.J, E = this.E, F = this.F, R = F.rz; if (R.kovetkezett) return;
    R.kovetkezett = true;
    const okok = []; let birsag = 0;
    if (R.itelet === 'palinka' || R.itelet === 'mind') {
      const lat = E.tetelekItt('prop:tanya'), l = lat.reduce((a, t) => a + t.l, 0);
      for (const t of lat) delete E.s.tetelek[t.id];
      okok.push(`${huSzam(l)} l pálinka szem előtt`); birsag += TORVENY.birsagLiter * l; R.lefoglalt = kerek(l, 2);
    }
    if (R.itelet === 'ust' || R.itelet === 'mind') {
      const ps = E.s.props?.tanya, u = ps?.ustok?.[0];
      if (u) { u.allapot = 'all'; u.toltet = null; u.pecset = E.now() + TORVENY.pecsetPerc; }
      okok.push('egy összeszerelt üst'); birsag += TORVENY.birsagUst; R.pecset = true;
      this._ustSzerel(true);
    }
    E.s.stat.razzia = (E.s.stat.razzia || 0) + 1;
    if (okok.length) {
      R.birsag = E._birsag(TORVENY.birsagAlap + birsag);
      E.s.stat.birsag = (E.s.stat.birsag || 0) + 1; E.s.stat.birsagFt = (E.s.stat.birsagFt || 0) + R.birsag;
      E.msg?.(`HÁZKUTATÁS (Nagyapa tanyája): ${okok.join(', ')}. Bírság: ${E.ft ? E.ft(R.birsag) : R.birsag + ' Ft'}. „Bizonyítéknak.”`);
    } else E.msg?.('HÁZKUTATÁS (Nagyapa tanyája): egy lekváros fazék. „Csak erre jártam. Másodszor.”');
    this.T.esemeny?.({ type: 'f1Razzia', itelet: R.itelet });
  }
  _razziaVege() {
    const J = this.J, F = this.F, R = F.rz;
    if (!R.kovetkezett) this._razziaKovetkezmeny();
    this._razziaAuto(false); this._uvegek(false);
    if (!R.pecset) this._ustSzerel(true);   // Ernő elment: a sisak vissza az üstre
    if (R.sisak === 'nalad' || R.sisak === 'pince') R.sisak = 'vissza';
    const [c, a] = R.itelet === 'tiszta' ? ['TISZTA', 'Ernő elhajtott. A sisakot visszaszerelted. „Holnap reggel nyolckor jövök. Pontosan.”']
      : [R.birsag ? '−' + R.birsag.toLocaleString('hu-HU').replace(/\s/g, ' ') + ' Ft' : 'LEFOGLALVA',
        R.pecset ? 'Az üstön pecsét: egy napig nem főzhetsz. A jegyzőkönyv másolatát a Gyári is megkapja.' : 'A pálinka a Hivatalé. A jegyzőkönyv másolatát a Gyári is megkapja.'];
    J.felirat(c, a, 4.5);
    this._fejezetVege();
  }
  /** Az üst felső része (sisak, nyak, páracső, hűtő): be = összeszerelve. */
  _ustSzerel(be) {
    const st = this.J.V?.tanya?.still; if (!st) return;
    for (const i of [2, 3, 4, 5]) if (st.children[i]) st.children[i].visible = be;
  }
  /** A pajtában maradt pálinka üvegei (díszlet): amíg szem előtt van pálinka. */
  _uvegek(be) {
    const J = this.J;
    if (be && !this.uvegek) {
      const g = new THREE.Group(); g.name = 'kuldetes:uvegek';
      const m = new THREE.MeshStandardMaterial({ color: 0xcfe0d0, roughness: 0.08, transparent: true, opacity: 0.55, depthWrite: false });
      const ital = new THREE.MeshStandardMaterial({ color: 0xe9d49a, roughness: 0.1, transparent: true, opacity: 0.7 });
      const testG = new THREE.CylinderGeometry(0.045, 0.05, 0.22, 12), nyakG = new THREE.CylinderGeometry(0.014, 0.02, 0.09, 8), italG = new THREE.CylinderGeometry(0.04, 0.045, 0.15, 12);
      for (const [x, z] of F1R.uvegek) {
        const b = new THREE.Group(); b.position.set(x, J.V.talaj(x, z), z);
        const t = new THREE.Mesh(testG, m); t.position.y = 0.11; t.renderOrder = 2; b.add(t);
        const n = new THREE.Mesh(nyakG, m); n.position.y = 0.265; b.add(n);
        const i = new THREE.Mesh(italG, ital); i.position.y = 0.08; b.add(i);
        g.add(b);
      }
      J.scene.add(g); this.uvegek = g;
    } else if (!be && this.uvegek) { this.uvegek.removeFromParent(); this.uvegek = null; }
  }
  /** A pecsét az üstön (piros-fehér szalag), amíg a sim pecsétje él. */
  _pecsetLep(dt) {
    this.pecsetT = (this.pecsetT || 0) - dt; if (this.pecsetT > 0) return; this.pecsetT = 1;
    const E = this.E, J = this.J, u = E?.s?.props?.tanya?.ustok?.[0], kell = !!u?.pecset && E.now() < u.pecset;
    if (kell && !this.pecset) {
      const st = J.V?.tanya?.still; if (!st) return;
      const g = new THREE.Group(); g.name = 'kuldetes:pecset';
      const sz = new THREE.Mesh(new THREE.CylinderGeometry(0.615, 0.615, 0.07, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xb0201a, roughness: 0.7, side: THREE.DoubleSide }));
      sz.position.y = 1.05; g.add(sz);
      const pap = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9 }));
      pap.position.set(0, 1.05, 0.622); g.add(pap);
      st.add(g); this.pecset = g;
    } else if (!kell && this.pecset) { this.pecset.removeFromParent(); this.pecset = null; }
  }

  // ------------------------------------------------------------ akció (2026-11-29): kátyúk a fuvar útján
  _katyukLetesz() {
    const J = this.J, g = new THREE.Group(); g.name = 'kuldetes:katyuk';
    const sar = new THREE.MeshStandardMaterial({ color: 0x3a2f22, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const viz = new THREE.MeshStandardMaterial({ color: 0x4d4536, roughness: 0.12, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    F1K.lista.forEach(([x, z, m], i) => {
      // szabálytalan perem: a kör pontjai elmozdítva (determinisztikusan)
      const N = 14, pts = [];
      for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, r = F1K.r * m * (0.78 + 0.22 * Math.abs(Math.sin(k * 2.7 + i * 1.3))); pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
      const k1 = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), sar);
      const k2 = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(v => v.clone().multiplyScalar(0.62)))), viz);
      for (const o of [k1, k2]) { o.rotation.x = -Math.PI / 2; o.receiveShadow = true; }
      const y = Math.max(J.V.talaj(x, z), J.V.talaj(x + 0.6, z), J.V.talaj(x - 0.6, z), J.V.talaj(x, z + 0.6), J.V.talaj(x, z - 0.6));
      k1.position.set(x, y + 0.03, z); k2.position.set(x, y + 0.035, z); k2.rotation.z = i;
      g.add(k1, k2);
    });
    J.scene.add(g); this.katyuk = g; this.katyuT = F1K.lista.map(() => 0);
  }
  _katyukTorol() { if (this.katyuk) { this.katyuk.removeFromParent(); this.katyuk = null; } }
  /** Fuvar közben: gyorsan át a kátyún → kiloccsan a demizsonból (a szint és a fizetség is látja). */
  _katyuLep(p) {
    const J = this.J, F = this.F, v = J.jarmuvek?.vezet; if (!v || !this.katyuT) return;
    const seb = Math.abs(v.seb ?? 0), most = performance.now() / 1000;
    F1K.lista.forEach(([x, z, m], i) => {
      if (tav(p, x, z) > F1K.r * m + 0.35 || most - this.katyuT[i] < F1K.hutes) return;
      this.katyuT[i] = most;
      J.razas?.(Math.min(1, 0.25 + seb / 30));
      if (seb < F1K.minSeb) return;
      const t = F.tetel && this.E.s.tetelek[F.tetel]; if (!t) return;
      const l = Math.min(F1K.maxL, F1K.alapL + (seb - F1K.minSeb) * F1K.l_mps), le = Math.max(0, Math.min(l, t.l - F1K.minMarad));
      if (le <= 0.001) return;
      t.l -= le; if (F.demi) F.demi.l = t.l;
      F.loccs = kerek((F.loccs || 0) + le, 3); F.katyuDb = (F.katyuDb || 0) + 1;
      J.hang?.play?.('fek', { pos: [x, 0.3, z], vol: 0.35, rate: 1.6 });
      J.csiny?.hangok?.play?.('loccs', new THREE.Vector3(x, 0.5, z));
      J.csiny?.hat?.froccs?.(new THREE.Vector3(x, J.V.talaj(x, z) + 0.7, z), 10, 0xe6cc84, 2.2, { mp: 0.7 });
      J.felirat(`KÁTYÚ · −${huSzam(le, 2)} l`, F1K.sorok[(F.katyuDb - 1) % F1K.sorok.length], 2.6);
    });
  }

  // ------------------------------------------------------------ díszlet és HUD
  _uj(ki, x, z, ry, modell = ki) {
    this.fig[ki]?.torol();
    const f = new Figura(this.J, modell, x, z, ry);
    this.fig[ki] = f;
    this.atv.sajat(f.obj);
    return f;
  }
  _beszel(ki, anim, be) {
    const f = this.fig[ki]; if (!f) return;
    if (be) f.nez(this.J.camera);
    f.beszel(be, anim);
  }
  _autoTorol(n) {
    const J = this.J; if (!n) return;
    J.G?.kontaktTorol(n.obj);
    if (J.npc.lista.includes(n)) J.npc.torol(n);
    if (this.auto === n) this.auto = null;
  }
  _diszletTorol(kiveve = []) {
    for (const [ki, f] of Object.entries(this.fig)) if (!kiveve.includes(ki)) { f.torol(); delete this.fig[ki]; }
    if (this.auto && !kiveve.includes('auto')) this._autoTorol(this.auto);
    this._lesDiszlet(false);
    this._demizson(false);
  }
  _kartya(fent, cim, alatta = '', mp = 4, marad = false) {
    const el = q('.kd-kartya');
    el.querySelector('small').textContent = fent; el.querySelector('b').textContent = cim; el.querySelector('span').textContent = alatta;
    el.classList.toggle('kudarc', marad); el.classList.add('be');
    clearTimeout(this.kartyaT);
    if (!marad) this.kartyaT = setTimeout(() => el.classList.remove('be'), mp * 1000);
  }
  _kartyaKi() { q('.kd-kartya').classList.remove('be', 'kudarc'); }

  /** A lépés célja és a jelölő helye (a lépés állapotától függően). → [szöveg, x, z] vagy null (nincs jelölő). */
  _celHely(lep) {
    const J = this.J, F = this.F;
    if (lep.id === 'tolt') {
      const t = F.friss && this.E.s.tetelek[F.friss];
      if (t && t.hely !== 'nalad' && t.hely !== 'jarmu') return [K_FUVAR.fuzet.csap, ...HELY.csap];
    }
    if (lep.id === 'kereszt' && F.latta) { const [x, z] = this._lesHely(); return [K_FUVAR.sz.lopakodj, x + 10, z - 1]; }
    if (lep.id === 'kereszt' && !F.kupica) return ['Nézd meg, ki áll a keresztútnál. Ne menj túl közel.', ...this._lesHely()];
    if (lep.id === 'motor') { const m = J.jarmuvek?.lista?.find(v => v.id === 'mz'); return [lep.cel, ...(m ? [m.obj.position.x, m.obj.position.z] : HELY.motor)]; }
    if (lep.id === 'fuvar' && F.kupica && F.karo < KERULO.length && !F.uldozve) return [K_FUVAR.sz.keruloCel, ...KERULO[F.karo]];
    return [lep.cel, ...HELY[lep.hely]];
  }
  /** A minitérképnek és a teendőlistának: a futó küldetés lépése → {cim, szoveg, x, z, uldoz} vagy null. */
  /** A razzia teendője → [szöveg, x, z, kész-e]. */
  _razziaCel() {
    const F = this.F, R = F.rz, J = this.J, p = J.jatekosPoz();
    if (!R) return [K_RAZZIA.cel, ...HELY.kapu];
    const otthon = tav(p, 0, 0) < 45;
    if (!otthon && (R.sisak === 'ust' || this.E.literItt('prop:tanya') > 0.05)) return [K_RAZZIA.haza, ...HELY.kapu];
    if (R.sisak === 'ust') return [K_RAZZIA.ust, ...HELY.ust];
    if (R.sisak === 'nalad') return [K_RAZZIA.sisakPince, ...F1R.pince];
    if (this.E.literItt('prop:tanya') > 0.05 || this.E.literItt('nalad') > 0.05) return [K_RAZZIA.palinka, ...F1R.pince];
    return [K_RAZZIA.kesz, ...F1R.jatekosKapu];
  }
  aktivCel() {
    const F = this.F;
    if (F?.allapot === 'razzia') { const [szoveg, x, z] = this._razziaCel(); return { cim: K_RAZZIA.cim, szoveg, x, z, uldoz: false, kuldetes: true }; }
    const lep = F?.allapot === 'lepes' && !F.kudarc ? K_FUVAR.lepesek[F.lepes] : null;
    if (!lep) return null;
    const [szoveg, x, z] = this._celHely(lep);
    return { cim: K_FUVAR.cim, szoveg: F.uldozve ? 'Rázd le Ernőt!' : szoveg, x, z, uldoz: !!F.uldozve, kuldetes: true };
  }
  /** A küldetés célja (fent) és a jelölő (a világban, távolsággal). */
  _hud() {
    const J = this.J, F = this.F, cel = q('.kd-cel'), jel = q('.kd-jel');
    const razzia = F?.allapot === 'razzia' && !!F.rz;
    const lep = razzia ? { id: 'razzia' } : F?.allapot === 'lepes' && !F.kudarc ? K_FUVAR.lepesek[F.lepes] : null;
    if (!lep || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || this.T.jel.fut) { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    let [szoveg, x, z] = razzia ? this._razziaCel() : this._celHely(lep);
    if (razzia) {
      const mp = Math.max(0, Math.ceil(F.rz.mp)), R = F.rz;
      const pipa = (ok, t) => (ok ? '✓ ' : '□ ') + t;
      szoveg = `${szoveg} Ernő: ${Math.floor(mp / 60)}:${String(mp % 60).padStart(2, '0')}.  ${pipa(R.sisak === 'pince', 'üst')}  ${pipa(this.E.literItt('prop:tanya') <= 0.05, 'pálinka')}`
        + (R.szed > 0 && R.sisak === 'ust' ? `  · szerelés ${Math.round(R.szed / F1R.szedMp * 100)}%` : '');
    }
    if (lep.id === 'fuvar' && F.loccs) szoveg += ` A demizsonban ${huSzam(F.demi?.l ?? 0)} l.`;
    if (lep.ido) {
      // a hátralévő idő valós percben (a sim 6 játékperc / mp-cel megy, az időszorzóval)
      const mp = Math.max(0, Math.ceil((F.hatarPerc - J.S.ido.perc) / 6 / (this.E.s.idoSzorzo || 1)));
      szoveg = szoveg + ` Zárásig ${Math.floor(mp / 60)}:${String(mp % 60).padStart(2, '0')}.`;
    }
    if (F.uldozve) szoveg = 'Rázd le Ernőt! A demizson a csomagban van.';
    cel.querySelector('b').textContent = razzia ? K_RAZZIA.cim : K_FUVAR.cim;
    const sp = cel.querySelector('span'); if (sp.textContent !== szoveg) sp.textContent = szoveg;
    cel.classList.toggle('uldoz', !!F.uldozve || (razzia && F.rz.mp < F1R.autoMp));
    cel.classList.add('be');
    // jelölő (az üstnél, főzés közben nem kell: ott a füzet beszél)
    if ((lep.id === 'motor' && J.jarmuvek?.vezet) || (lep.id === 'fuzet' && J.ust?.())) { jel.classList.remove('be'); return; }
    _v.set(x, J.V.talaj(x, z) + 1.6, z).project(J.camera);
    const mogott = _v.z > 1;
    let sx = _v.x, sy = _v.y;
    if (mogott) { sx = -sx; sy = -sy; }
    const szelen = mogott || Math.abs(sx) > 0.92 || Math.abs(sy) > 0.85;
    if (szelen) { const k = 1 / Math.max(Math.abs(sx) / 0.92, Math.abs(sy) / 0.85, 1e-3); sx *= k; sy *= k; if (mogott) sy = Math.min(sy, -0.6); }
    jel.style.left = ((sx + 1) / 2 * innerWidth) + 'px'; jel.style.top = ((1 - sy) / 2 * innerHeight) + 'px';
    jel.classList.toggle('szelen', szelen);
    const d = Math.round(tav(J.jatekosPoz(), x, z));
    const sm = jel.querySelector('small'), dt = d > 999 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m';
    if (sm.textContent !== dt) sm.textContent = dt;
    jel.classList.add('be');
  }
  /** Nagyapa füzete a főzés alatt: négy sor, az aktuális kiemelve, a megítélt pipával/kereszttel és nagyapa szavával. */
  _fuzetHud() {
    const el = q('.kd-fuzet'), F = this.F, J = this.J;
    const lep = this.L, Z = F?.fuzet;
    const mutat = !!Z && !F.kudarc && !this.atv.fut && J.mod === 'jatek' && !J.ui?.isOpen?.() && (lep?.id === 'fuzet' || performance.now() < (this.fuzetMutatIg || 0));
    if (!mutat) { el.classList.remove('be'); return; }
    const S = K_FUVAR.fuzet.sorok, U = J.S.keziUst;
    const akt = !U?.futo ? (Z.kesz ? -1 : 0) : !Z.hoOk ? 0 : U.edeny === 'elo' ? 1 : U.edeny === 'sziv' ? (U.haladas < F1.vagas2[0] - 0.08 ? 2 : 3) : -1;
    const kulcs = JSON.stringify([akt, Z.jel]);
    if (this.fuzetKulcs !== kulcs) {
      this.fuzetKulcs = kulcs;
      el.querySelector('b').textContent = K_FUVAR.fuzet.cim + ((F.menet || 1) > 1 ? ` · ${F.menet}. menet` : '');
      const ol = el.querySelector('ol'); ol.innerHTML = '';
      S.forEach((s, i) => {
        const j = Z.jel[s.id], li = document.createElement('li');
        li.className = j ? (j.ok ? 'jo' : 'rossz') : i === akt ? 'akt' : '';
        const jel = document.createElement('i'); jel.textContent = j ? (j.ok ? '✓' : '✗') : ''; li.appendChild(jel);
        const t = document.createElement('span'); t.textContent = s.szoveg; li.appendChild(t);
        if (j) { const m = document.createElement('small'); m.textContent = j.szoveg; li.appendChild(m); }
        ol.appendChild(li);
      });
    }
    el.classList.add('be');
  }

  /** Próbakampók. */
  kampok() {
    const K = this, J = this.J;
    const idx = i => (typeof i === 'string' ? LI(i) : i);
    return {
      f1Indit() { if (K.T.E !== J.E) K.T._kot(J.E); delete K.TS.f1; K._karokTorol(); delete K.TS.jel[J_KOVACSNE.id]; delete K.TS.flag.f1Kupica; delete K.TS.flag.f1Sertodott; K.inditErno(); return true; },
      f1Ugrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      /** Ugrás egy lépésre (index vagy id); a demizson utáni lépésekhez a demizson nálad lesz. */
      f1Lepes(i) {
        const F = K.F; if (!F) return false; i = idx(i);
        K.atv.fut && K.atv.vege(true); F.allapot = 'lepes'; F.kudarc = null; F.lepes = i; F.lepesT = 0;
        if (i === LI('fuzet')) { F.fuzet = null; F.friss = null; }
        if (i > LI('demizson') && !K._demizsonNalad()) K._demizsonFel();
        return true;
      },
      f1Ujra: () => K.ujra(),
      f1Sarok() { const F = K.F; if (!F) return false; K.inditSarok(); return true; },
      /** Akció-próba: ugrás a razziára (a sarokasztal utánra), és az állapota. */
      f1Razzia() { const F = K.F; if (!F) return false; K.atv.fut && K.atv.vege(true); F.fizetve = true; K._razziaKezd(); return true; },
      f1RazziaAllapot() { const R = K.F?.rz; return R ? { mp: kerek(R.mp), sisak: R.sisak, szed: kerek(R.szed || 0, 2), itelet: R.itelet, pecset: !!R.pecset, birsag: R.birsag || 0, lefoglalt: R.lefoglalt || 0,
        fent: kerek(K.E.literItt('prop:tanya'), 2), pince: kerek(K.E.literItt('rejtek:tanya'), 2), auto: K.rAuto ? kerek(K.rAuto.obj.position.x) : null, szirena: !!K.rSzirena,
        sisakLatszik: !!J.V?.tanya?.still?.children?.[2]?.visible, uvegek: !!K.uvegek, pecsetDiszlet: !!K.pecset, allapot: K.F.allapot } : null; },
      f1Katyuk() { return { db: F1K.lista.length, diszlet: K.katyuk ? K.katyuk.children.length : 0, loccs: K.F?.loccs || 0, talalat: K.F?.katyuDb || 0, demiL: K.F?.demi ? kerek(K.F.demi.l, 3) : null, lista: F1K.lista.map(k => [k[0], k[1]]) }; },
      f1Allapot() {
        const F = K.F;
        return F ? { allapot: F.allapot, lepes: K_FUVAR.lepesek[F.lepes]?.id || null, kudarc: F.kudarc, uldozve: F.uldozve, demizson: K._demizsonNalad(), atvezeto: K.atv.fut ? { id: K.atv.fut.def.id, t: +K.atv.fut.t.toFixed(2) } : null,
          les: !!K._les(), hatarPerc: F.hatarPerc, fizetve: !!F.fizetve, fizetOsszeg: F.fizetOsszeg || null, ujra: F.ujra || 0, fig: Object.keys(K.fig),
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null,
          demi: F.demi ? { l: kerek(F.demi.l, 3), q: F.demi.q, fok: kerek(F.demi.fok) } : null, friss: F.friss || null,
          kupica: !!F.kupica, sertodott: !!F.sertodott, latta: !!F.latta, felderitve: !!F.felderitve, ernoLatott: !!F.ernoLatott, cetliOlvasva: !!F.cetliOlvasva,
          cetliElteve: !!F.cetliElteve, menet: F.menet || 1, karo: F.karo || 0, uldozveVolt: !!F.uldozveVolt,
          idoSzorzo: K.E.s.idoSzorzo || 1 } : null;
      },
      /** A füzet állapota: a vágások pillanata, a sorok ítélete, és hogy látszik-e. */
      f1Fuzet() { const Z = K.F?.fuzet; return Z ? { p1: Z.p1, p2: Z.p2, hoOk: Z.hoOk, kifut: Z.kifut, kesz: Z.kesz, jel: Z.jel, latszik: q('.kd-fuzet').classList.contains('be') } : null; },
      /** A díszlet mérése: a demizson folyadékszintje (m, a gömb aljától), a karók, a les helye és tempója, Kovácsné. */
      f1Diszlet() {
        const g = K.ital?.geometry, P = g?.getAttribute?.('position');
        let yMax = null; if (P) { yMax = -1; for (let i = 0; i < P.count; i++) yMax = Math.max(yMax, P.getY(i)); yMax = kerek(yMax + 0.205, 3); }
        const les = K._les(), ld = K.les;
        return { demizson: !!K.demi, italSzint: yMax, italSzin: K.ital ? '#' + K.ital.material.color.getHexString() : null, italL: kerek(K.italL, 3),
          karok: K.karok ? K.karok.children.length : 0, karoPoz: K.karok ? K.karok.children.slice(0, 3).map(k => [kerek(k.position.x), kerek(k.position.z)]) : [],
          les: les ? { x: kerek(les.n.obj.position.x), z: kerek(les.n.obj.position.z), uldSeb: les.uldSeb } : null,
          lesDiszlet: ld ? { x: kerek(ld.obj.position.x), z: kerek(ld.obj.position.z), erno: !!K.fig.ernoLes } : null,
          kovacsne: K.TS?.jel?.[J_KOVACSNE.id] || null, jelenet: K.T.jel.fut ? { id: K.T.jel.fut.id, fazis: K.T.jel.fut.fazis } : null };
      },
      /** A fára akasztott gyümölcsök távolsága a saját fájuk lombjától (m): a lebegés mérése. */
      gyumolcsLomb() {
        const T = J.V.tanya; if (!T?.fruits || !T?.fak) return null;
        const ki = [];
        T.fruits.forEach((f, k) => {
          const fa = T.fak[Math.floor(k / 3)], l = fa?.children?.[1]; if (!l) return;
          fa.updateMatrixWorld(true); const p = l.worldToLocal(f.getWorldPosition(new THREE.Vector3()));
          // a legközelebbi levélkártya (háromszög) felülete: a gyümölcs ennyire lóg a lomb alatt
          const P = l.geometry.getAttribute('position'), tr = new THREE.Triangle(), c = new THREE.Vector3(); let m = Infinity;
          for (let i = 0; i + 2 < P.count; i += 3) {
            tr.a.fromBufferAttribute(P, i); tr.b.fromBufferAttribute(P, i + 1); tr.c.fromBufferAttribute(P, i + 2);
            m = Math.min(m, tr.closestPointToPoint(p, c).distanceTo(p));
          }
          ki.push(kerek(m, 3));
        });
        return ki;
      },
      f1Atvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
    };
  }
}
