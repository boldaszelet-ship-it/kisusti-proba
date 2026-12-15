// Kisüsti — v9 MAX (TERV-MAX.md M1b, TERV-v9 3. pont): „Egy hét”, a negyedik nap, a CSÜTÖRTÖK („Gyónás”). A forgatókönyv
// gépi formája a data/het_csutortok.js; ez a motorja, a kedd.js mintájára (lépésgép, átvezetők, figura-díszlet, döntés,
// HUD-cél és jelölő, cetli, kudarc + R, napzárás, tempónapló). A statikus helyszín: vilag/nap_csutortok.js.
//
// Folyam (K_CSUTORTOK): a Szerda zárókártyája után reggel 8, nagyapa konyhája (kártya, cetli, Bence atya SMS-e); E: nagyapa
// szilvája az asztalról → a Szőlőhegy, Bence présháza (ha tíz előtt érsz oda, az idő tízre ugrik) → ATV_PRESHAZ (a pap trikóban
// az üstnél, Teca néni a gyóntatószékben rendel a lagzira, a bankjegyek a szárítókötélen; a pap átveszi az üveget: cetli 1 ✓)
// → D_GYONAS: meggyónsz (a gyóntatószékben három kérdés a falu emlékezetéből: a hétfő és a kedd címkéje szerint bevallod vagy
// tagadod, a persely) — a pap szövetséges (a hátsó őr ma alszik) vagy zsaroló (300 ezer péntekig) lesz; vagy nem gyónsz →
// mindhárom ágon a fordulat: nagyapát nem Bokorék ölték meg, a saját kezükkel nem → a Major, este fél kilenc: a Gyári
// raktára, ATV_RAKTAR (Lacika telefonál, elhajt; két őr zseblámpával) → D_RAKTAR:
//   tűz: a benzineskanna a furgon mellől (E) → a három hordócsoport meglocsolása (E nyomva) → a benzincsík kihúzása az ajtóig
//        (E nyomva, menet közben) → gyufa (E) → a láng végigfut a csíkon, a hordók sorban felrobbannak (a robbanás sugarában
//        a te KO-d = kudarc + R), a tűz átterjed a csarnokra → ATV_TUZOLTOK (mind Bokor; a sógor furgonját oltják);
//   csere: három forduló a hátsó kerítés réséből: kútvizes kanna be (E), a LAGZI-raklapnál csere (E nyomva), a metanolos ki;
//   semmi: a „vagy ne” — a metanol holnap a lagziban.
//   Az őrök (mindkét ágon): járőrút, látókúp a zseblámpából, gyanú-jel („?” → „!”); ha észrevesznek: verekedés (az őrök
//   ölhetők), vagy menekülés (48 m-en túl 7 mp után feladják); a te KO-d = kudarc + R (a kerítés résénél, a haladás marad).
// → haza → ZARAS_CSUTORTOK (a falu ítélete, számok, SMS-ek, PÉNTEK).
//
// Állapot: E.s.tortenet.csutortok (a mentéssel megy). A díszlet nem mentett: betöltéskor a futó lépés elejére áll vissza
// (a raktárban a már meglocsolt hordók, a csík és a cserék száma megmarad). Kemény határok: gyerek a présház és a raktár
// környékén nincs (rejtve); a pap, Teca, Lacika és a tűzoltók lényegesek (kiüthetők, nem ölhetők); az őrök ölhetők.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi } from './kozos.js';
import { NAPOK, SZEREPLOK as HSZ } from '../../data/het.js';
import { CETLI_CSUTORTOK as CETLI, SZEREPLOK_CSUTORTOK as CSZ, H4, K_CSUTORTOK as KC, ATV_PRESHAZ, D_GYONAS, GYONAS, FORDULAT, ATV_RAKTAR, D_RAKTAR,
  OR_SOROK, ATV_TUZOLTOK, CSERE_VEGE, ZARAS_CSUTORTOK as ZARAS } from '../../data/het_csutortok.js';
import { KIOSZTAS } from '../szereplok/kiosztas.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { regisztral } from '../kezek/targyak.js';
import { vilagba } from '../vilag/epulet.js';
import { ph } from '../vilag/polyhaven.js';
import { PRESHAZ, RAKTAR } from '../vilag/nap_csutortok.js';
import { stola, kekKanna, kekKannaKezben, benzinKanna, benzinKannaKezben, benzinFolt, tuzFolt, robbanas, latokup, gyanuJel, vizsugar, robbanasHang, gyufaHang } from './csutortokKellek.js';

const Q = new URLSearchParams(location.search);
const LI = id => KC.lepesek.findIndex(l => l.id === id);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const rnd = (a, b) => a + Math.random() * (b - a);
const FT = n => Math.round(n).toLocaleString('hu-HU').replace(/\s/g, ' ');
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const CIM = `${NAPOK[3].nev} · ${NAPOK[3].cim}`;
/** A beszélők megjelenítendő neve. */
const NEV = { pap: CSZ.pap.nev, teca: CSZ.teca.nev, lacika: CSZ.lacika.nev, or1: CSZ.or1.nev, or2: CSZ.or2.nev, tuzolto: CSZ.tuzolto.nev, tuzolto2: CSZ.tuzolto2.nev, cetli: null, jatekos_belso: null };
/** Akik nem ölhetők (KO igen). Az őrök ölhetők. */
const LENYEGES = ['pap', 'teca', 'lacika', 'tuzolto', 'tuzolto2'];
const OROK = ['or1', 'or2'];

function figuraSpec(id) {
  // a pap: a Hétfő temetésének arca (szemüveg, barna rövid haj, seed 171), most trikóban és fekete nadrágban — a reverenda a szögön
  if (id === 'pap') return { nem: 'f', kor: 'kozep', alkat: 'pocakos', ruha: 'triko', haj: 'rovid', szemuveg: true, seed: 171, szinek: { haj: 0x4a3a2c, felso: 0xe6e0d0, also: 0x141416, cipo: 0x0e0e0e, cipo2: 0x0a0a0a } };
  if (id === 'teca') { const B = V5_TIPUS.neni_otthonka; return { ...B, seed: 731, valtozo: false, szinek: { ...B.szinek, felso: 0x5a6a8a } }; }
  if (id === 'lacika') { const P = V5_TIPUS.polgarmester; return { ...P, seed: 161, szemuveg: true, bajusz: 'kefe', haj: 'oldalt', szinek: { ...P.szinek, haj: 0x231c18, felso: 0x3a2a24, also: 0x2a2220, nyakkendo: 0xc8a030, ing: 0x1c1c1c } }; }
  if (id === 'or1' || id === 'or2') { const M = V5_TIPUS.munkas, i = id === 'or1' ? 0 : 1; return { ...M, seed: 820 + i * 11, valtozo: false, bajusz: i ? 'kefe' : undefined, alkat: i ? 'testes' : M.alkat, kalap: 'baseball', szinek: { ...M.szinek, felso: 0x2b3a55, also: 0x23262c, kalap: 0x2b3a55, kalap2: 0x1e2a40, haj: i ? 0x4a3222 : 0x231c18 } }; }
  if (id === 'tuzolto' || id === 'tuzolto2') {
    const i = id === 'tuzolto' ? 0 : 1, T = V5_TIPUS.tuzolto;
    if (T) return { ...T, seed: 900 + i * 7, valtozo: false };
    // tartalék (a szereplő-csomag tűzoltó-típusa még nincs meg): a közrendőr szabása sötétkék zubbonnyal, sárga csíkos mellénnyel, piros sapkával
    const R = V5_TIPUS.rendor; return { ...R, seed: 900 + i * 7, valtozo: false, kalap: 'baseball', bajusz: i ? undefined : 'konya', alkat: i ? 'atlag' : 'pocakos', szinek: { ...R.szinek, felso: 0x1e2636, also: 0x1e2636, melleny: 0xd8b020, mellenycsik: 0xe8e8e0, kalap: 0xb02a20, kalap2: 0x8a1e18 } };
  }
  return V5_TIPUS.munkas;
}

export class Csutortok {
  constructor(J, T) {
    this.J = J; this.T = T; this.id = 'csutortok';
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); return ind(d, o); }; }
    this.fig = {}; this.harcos = new Set(); this.kellek = {}; this.anim = []; this.kovet = []; this.naplo = []; this.ora = 0; this.belepve = -1; this.rejtett = [];
    this.idoz = []; this.tuzek = []; this.robbanasok = []; this.orAll = {};
    this.auto = !J.TEST || Q.has('hetfo') || Q.has('csutortok');
    this._eszkoz();
    addEventListener('keydown', e => this._billentyu(e), true);
    // az E-tartás saját jelzője (a bemenet kulcslistáját teleport/kockaváltás törölheti; a tartás a keyup-ig él)
    addEventListener('keydown', e => { if (e.code === 'KeyE') this.eTart = true; }, true);
    addEventListener('keyup', e => { if (e.code === 'KeyE') this.eTart = false; }, true);
    addEventListener('blur', () => { this.eTart = false; });
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes' && this.aktiv()) this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.csutortok || null; }
  get L() { const H = this.H; return H && !H.kesz ? KC.lepesek[H.lepes] || null : null; }
  aktiv() { return !!this.H && !this.H.kesz; }
  _eszkoz() {
    regisztral('benzinkanna', { nev: 'Benzineskanna', poz: 'nyel', epit: benzinKannaKezben, kez: { poz: [0.27, -0.12, -0.46], rot: [0.12, 0.25, 0] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 0] }, hasznal: 'suhint' });
    regisztral('kekkanna', { nev: 'Kanna', poz: 'nyel', epit: kekKannaKezben, kez: { poz: [0.27, -0.12, -0.46], rot: [0.12, 0.25, 0] }, t: { poz: [0, -0.03, -0.06], rot: [0, 0, 0] }, hasznal: 'suhint' });
    for (const id of ['benzinkanna', 'kekkanna']) this.J.eroszak?.kozelharcEszkoz(id, { nev: 'kanna', sebz: 30, becsap: 0.17, vege: 0.6, tav: 1.6, tompa: true, stop: 0.08, ledont: true, loki: 1.2, ver: 0.3 });
  }

  // ================================================================ helyek (a világ horgonyai; tartalék: a nap_csutortok.js állandói)
  get _P() { return this.J.V?.regiok?.napok?.csutortok?.preshaz || { X: PRESHAZ.x, Z: PRESHAZ.z, ry: PRESHAZ.ry, W: PRESHAZ.W, D: PRESHAZ.D, Y: this.J.V.talaj(PRESHAZ.x, PRESHAZ.z), papUl: { lx: 2.85, lz: -2.6 }, gyonoTerdel: { lx: 3.63, lz: -2.2 }, tuzNyilas: { lx: -3.1, ly: 0.3, lz: -1.55 } }; }
  get _R() { return this.J.V?.regiok?.napok?.csutortok?.raktar || { X: RAKTAR.x, Z: RAKTAR.z, ry: RAKTAR.ry, W: RAKTAR.W, D: RAKTAR.D, UW: RAKTAR.udvarW, UD: RAKTAR.udvarD, hordok: [[-7.6, 3.0], [0.8, -3.7], [6.4, -0.6]], lagzi: [5.8, -3.6], ajto: [5, -5], rejtek: [5.6, -17.6], res: [5, -15] }; }
  _pw(lx, lz) { const P = this._P; return vilagba(P.X, P.Z, P.ry, lx, lz); }
  _rw(lx, lz) { const R = this._R; return vilagba(R.X, R.Z, R.ry, lx, lz); }
  /** A világpont a raktár helyi rendszerében. */
  _rl(x, z) { const R = this._R, c = Math.cos(R.ry), s = Math.sin(R.ry), dx = x - R.X, dz = z - R.Z; return [dx * c - dz * s, dx * s + dz * c]; }
  _talaj(x, z) { return this.J.V.talaj(x, z); }
  _relDef(def, hely) {
    const W = hely === 'preshaz' ? (a, b) => this._pw(a, b) : (a, b) => this._rw(a, b);
    const [cx, cz] = W(0, hely === 'preshaz' ? 0 : 4);
    return { ...def, kamera: def.kamera?.map(k => { const [px, pz] = W(k.pos[0], k.pos[2]), [nx, nz] = W(k.nez[0], k.nez[2]); return { ...k, pos: [px, k.pos[1], pz], nez: [nx, k.nez[1], nz] }; }),
      sorok: (def.sorok || []).map(s => ({ ...s, ki: NEV[s.ki] ?? null, kulcs: s.ki })), takar: { pos: [cx, cz], r: hely === 'preshaz' ? 26 : 40 } };
  }

  // ================================================================ indítás, betöltés
  /** A Szerda zárókártyája után (index.js): másnap reggel 8, nagyapa konyhája. */
  indit(o = {}) {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    TS.csutortok = { v: 1, lepes: 0, fazis: null, pont: { uveg: null, gyonas: null, raktar: null }, uvegNalad: false, gyonas: null, vallas: {}, pap: null, raktarValasz: null,
      kanna: null, locsolt: [0, 0, 0], csik: [], cserelt: 0, cipel: null, riado: false, robbant: [], kudarc: null, ujra: 0, cimke: null, szam: null, metanol: null, kesz: false, nap: null };
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this.idoT = 0; this._napl('indul', true);
    J.kezek?.kezbe(null);
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = Math.max(nap0 + 1440, 3 * 1440) + H4.ido.kezd * 60;   // legalább a hét 4. napja (csütörtök), a tesztugrásnál is
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      TS.csutortok.nap = E.day(); E.s.idoSzorzo = H4.ido.szorzo;
    };
    if (o.idoNelkul) { TS.csutortok.nap = E.day(); E.s.idoSzorzo = H4.ido.szorzo; return true; }
    J.fade ? J.fade(megy, 0.9) : megy();
    return true;
  }
  ujraKot() {
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    const H = this.H; if (!H || H.kesz) { if (this._sajatHud) this._hudKi(); return; }
    H.kudarc = null; H.riado = false;
    if (H.lepes === LI('preshaz')) H.fazis = null;
    if (H.lepes === LI('gyonas')) { H.fazis = null; H.vallas = {}; }
    if (H.lepes === LI('major')) H.fazis = null;
    if (H.lepes === LI('raktar')) {
      // a már fellobbant raktár: kész (a tűz a betöltés után nem ég újra); különben a fázis eleje, a haladás marad
      if (H.raktarValasz === 'tuz' && (H.fazis === 'eg' || H.fazis === 'tuzoltok' || (H.robbant || []).length)) { H.pont.raktar = true; H.metanol = 'eg'; H.lepes = LI('este'); H.fazis = null; }
      else if (!H.raktarValasz) H.fazis = 'dontesElott';
    }
    if (H.lepes === LI('este')) H.fazis = null;
    q('.h1-zaras').classList.remove('be');
  }
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    for (const f of Object.values(this.fig)) f.torol();
    this.fig = {}; this.harcos.clear(); this.orAll = {};
    for (const [k, o] of Object.entries(this.kellek)) { if (o?.userData?.torol) o.userData.torol(); else o?.removeFromParent?.(); delete this.kellek[k]; }
    for (const t of this.tuzek) t.o.removeFromParent(); this.tuzek = [];
    for (const r of this.robbanasok) r.removeFromParent(); this.robbanasok = [];
    this.anim = []; this.idoz = []; this.kovet = [];
    this._fenyKi(); this._tuzHang(false);
    this._gyerekVissza();
    q('.tt-valasz').classList.remove('be'); sorKi();
    this._kartyaKi();
    if (['benzinkanna', 'kekkanna', 'uveg'].includes(J.kezek?.targyId)) J.kezek.kezbe(null);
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
    for (const k of this.kovet) this._kovetLep(k);
    for (const t of this.tuzek) t.o.userData.update(dt);
    for (let i = this.robbanasok.length - 1; i >= 0; i--) if (!this.robbanasok[i].userData.update(dt)) { this.robbanasok[i].removeFromParent(); this.robbanasok.splice(i, 1); }
    for (const k of ['ustTuz', 'vizsugar']) this.kellek[k]?.userData.update?.(dt);
    this._fenyLep(dt);
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    if (this.atv.fut) { this.atv.lep(dt); this._hudKi(); this._gyerekRejt(dt); return; }
    this.idoT = (this.idoT || 0) + dt;
    for (let i = this.idoz.length - 1; i >= 0; i--) if (this.idoz[i].t <= this.idoT) { const x = this.idoz.splice(i, 1)[0]; x.f(); }
    this.E.s.idoSzorzo = H4.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    switch (L.id) {
      case 'reggel': this._reggel(dt); break;
      case 'preshaz': this._preshaz(dt); break;
      case 'gyonas': break;
      case 'major': this._major(dt); break;
      case 'raktar': this._raktar(dt); break;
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
    this._napl('lepes:' + (KC.lepesek[H.lepes]?.id || 'vege'), true);
  }
  _ugrik(id) { const H = this.H; H.lepes = LI(id); H.fazis = null; this._napl('lepes:' + id, true); }
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    if (id === 'reggel') this._reggelBe();
    else if (id === 'preshaz') this._presAll();
    else if (id === 'gyonas') this._gyonasBe();
    else if (id === 'major') this._majorBe();
    else if (id === 'raktar') this._raktarBe();
    else if (id === 'este') { this._cetliMutat(7); if (['benzinkanna', 'kekkanna'].includes(this.J.kezek?.targyId)) this.J.kezek.kezbe(null); }
  }
  _mond(id, szoveg, mp = 3.5, kesl = 0) {
    const f = () => { sor(NEV[id] ?? null, szoveg, mp); this._beszel(id, null, true); this._utan(mp - 0.4, () => this._beszel(id, null, false)); };
    kesl ? this._utan(kesl, f) : f();
  }

  // ================================================================ figurák, kellékek
  _szabad(x, z) { return this.T.hetfo._szabad(x, z); }
  _uj(id, spec, x, z, ry, cim, szabad = true) {
    this.fig[id]?.torol();
    if (szabad) [x, z] = this._szabad(x, z);
    const f = new Figura(this.J, spec, x, z, ry);
    f.obj.name = 'csutortok:' + id; f.obj.userData.cim = cim; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    this.fig[id] = f; this.atv.sajat(f.obj);
    if (LENYEGES.includes(id)) this.J.eroszak?.lenyeges(f.obj, true);
    this.J.csiny?.lakok?.frissit?.();
    f.sz.mixer.update(Math.random() * 2);
    return f;
  }
  _kellek(nev, o, x, z, y = 0, ry = 0, abszolut = false) {
    this.kellek[nev]?.removeFromParent?.();
    o.position.set(x, abszolut ? y : this._talaj(x, z) + y, z); o.rotation.y = ry;
    this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); return o;
  }
  _beszelo(nev) { const id = Object.keys(NEV).find(k => NEV[k] === nev || k === nev); return id ? this.fig[id] || null : null; }
  _beszel(nev, anim, be) { const f = this._beszelo(nev); if (!f || !f.obj.parent || this.harcos.has(f)) return; if (be) f.nez(this.J.camera); else f.nez(null); f.beszel(be, anim); }
  /** Egy kellék a figura csontját követi (a csont léptéke nélkül): {o, f, csont, d: [x, y, z] helyi eltolás, ry}. */
  _kovetLep(k) {
    const f = k.f; if (!f?.obj.parent) return;
    const cs = f.sz.cs, b = cs[k.csont] || cs.Neck || cs.Head; if (!b) return;
    b.getWorldPosition(_v); const ry = f.obj.rotation.y, c = Math.cos(ry), s = Math.sin(ry);
    k.o.position.set(_v.x + k.d[0] * c + k.d[2] * s, _v.y + k.d[1], _v.z - k.d[0] * s + k.d[2] * c); k.o.rotation.set(k.rx || 0, ry + (k.ry || 0), 0, 'YXZ');
  }
  _kovetBe(nev, o, f, csont, d = [0, 0, 0], ry = 0, rx = 0) { this.kellek[nev]?.removeFromParent?.(); this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); this.kovet = this.kovet.filter(k => k.nev !== nev); this.kovet.push({ nev, o, f, csont, d, ry, rx }); this._kovetLep(this.kovet.at(-1)); return o; }
  _kovetKi(nev) { this.kovet = this.kovet.filter(k => k.nev !== nev); this.kellek[nev]?.removeFromParent?.(); delete this.kellek[nev]; }
  /** Közös fények (a darabszám a lépésen belül nem változik: shader-újrafordítás nélkül). */
  _feny(nev, szin, ero, r, x, y, z) {
    let L = this.kellek['feny:' + nev];
    if (!L) { L = new THREE.PointLight(szin, 0, r, 1.6); L.castShadow = false; this.J.scene.add(L); this.kellek['feny:' + nev] = L; }
    L.color.setHex(szin); L.distance = r; L.position.set(x, y, z); L.userData.alap = ero; L.intensity = ero;
    return L;
  }
  _fenyKi() { for (const k of Object.keys(this.kellek)) if (k.startsWith('feny:')) { this.kellek[k].removeFromParent(); delete this.kellek[k]; } }
  _fenyLep(dt) {
    this.fenyT = (this.fenyT || 0) + dt; const t = this.fenyT;
    const u = this.kellek['feny:ust']; if (u) u.intensity = u.userData.alap * (0.85 + Math.sin(t * 11) * 0.1 + Math.sin(t * 27) * 0.06);
    const tz = this.kellek['feny:tuz']; if (tz) tz.intensity = tz.userData.alap * (0.8 + Math.sin(t * 9) * 0.14 + Math.sin(t * 23) * 0.08);
    const rb = this.kellek['feny:robban']; if (rb) { rb.userData.v = Math.max(0, (rb.userData.v || 0) - dt * 1.4); rb.intensity = rb.userData.alap * rb.userData.v; }
  }
  _tuzHang(be, pos = null, ero = 0.6) {
    if (!be) { this.tuzH?.stop?.(0.6); this.tuzH = null; return; }
    if (this.tuzH) { this.tuzH.set?.({ ero }); return; }
    this.tuzH = this.J.hang?.loop?.('tuz', { pos, ero, vol: 0.7 }) || null;
  }

  // ================================================================ 1. reggel: nagyapa konyhája, a szilva
  _reggelBe() {
    const J = this.J, E = this.E, K = this.T.hetfo._konyha(), H = this.H;
    this.T.hetfo._nez(K.ebred[0], K.ebred[1], K.fuzet[0], K.fuzet[1], K.fy);
    this._kartya(NAPOK[3].nev.toUpperCase(), NAPOK[3].cim, 'Egy hét · negyedik nap', 4.5);
    J.hang?.play?.('harang', { vol: 0.35 });
    this._cetliMutat(8);
    if (!H.uvegNalad) {
      // nagyapa szilvája a konyhaasztalon, a füzet mellett (az üveg a kézi tárgy modellje, a talpán áll)
      const o = new THREE.Group(); o.name = 'kellek:szilva';
      const uv = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0xe8e2c8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55 }));
      uv.position.y = 0.12; o.add(uv);
      const nyak = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.034, 0.1, 12), uv.material); nyak.position.y = 0.29; o.add(nyak);
      const dugo = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.03, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.9 })); dugo.position.y = 0.355; o.add(dugo);
      const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.17, 14), new THREE.MeshStandardMaterial({ color: 0xd8c890, roughness: 0.2, transparent: true, opacity: 0.6 })); pal.position.y = 0.095; o.add(pal);
      const cimke = new THREE.Mesh(new THREE.CylinderGeometry(0.0425, 0.0425, 0.07, 14, 1, true, 0.3, 2.4), new THREE.MeshStandardMaterial({ color: 0xefe6cc, roughness: 0.9 })); cimke.position.y = 0.12; o.add(cimke);
      o.traverse(m => { if (m.isMesh) m.castShadow = true; });
      const [fx, fz, fy] = K.fuzet;
      this._kellek('szilva', o, fx + 0.32, fz + 0.12, fy ?? this._talaj(fx, fz) + K.fy, 0, true);
      if (fy == null) o.position.y = this._talaj(fx, fz) + K.fy;
    } else if (J.kezek?.targyId !== 'uveg') J.kezek?.kezbe('uveg');
    if (!H.sms0) {
      H.sms0 = true;
      this._utan(5.2, () => { try { E._sms('pap', 'Bence atya', 'Fiam, tízre a présházban. A szilvát hozd, ne a törkölyt. A templomban hideg van.'); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms', true); });
    }
  }
  _uvegFel() {
    const H = this.H; if (this.L?.id !== 'reggel' || H.uvegNalad) return false;
    const o = this.kellek.szilva, p = this.J.jatekosPoz(); if (!o || tav(p, o.position.x, o.position.z) > H4.tav.uveg) return false;
    o.removeFromParent(); delete this.kellek.szilva; H.uvegNalad = true;
    this.J.kezek?.kezbe('uveg');
    this.J.hang?.play?.('uveg', { vol: 0.6 });
    this.J.felirat('NAGYAPA SZILVÁJA', 'Ötven fok. A címkén nagyapa kézírása: „Bencének. Ha még él.”', 3.6);
    this._napl('uvegFel', true);
    return true;
  }
  _reggel() {
    const J = this.J, H = this.H, p = J.jatekosPoz(); if (!H.uvegNalad) return;
    const [x, z] = this._P.kapu || this._pw(0, this._P.D / 2 + 1.0);
    if (tav(p, x, z) > H4.tav.erkez || J.ust?.()) return;
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H4.ido.gyonas * 60;
    if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
    H.erkezPerc = Math.round(E.now() - nap0);
    this._kov();
  }

  // ================================================================ 2. a présház
  /** A présház díszlete: a pap az üstnél, a láng a kemencében, a meleg fény, a reverenda (statikus); Teca az eseménnyel. */
  _presAll() {
    const H = this.H, J = this.J, P = this._P;
    if (!this.fig.pap) {
      const [x, z] = this._pw(-2.3, -1.4), [tx, tz] = this._pw(0.6, 1.0);   // az üst mellől a kapu felé fordul (aki belép, az arcát látja)
      const f = this._uj('pap', figuraSpec('pap'), x, z, Math.atan2(tx - x, tz - z), NEV.pap, false);
      f.obj.position.y = P.Y;
    }
    if (!this.kellek.ustTuz) {
      const tn = P.tuzNyilas || { lx: -3.1, ly: 0.3, lz: -1.55 }, [x, z] = this._pw(tn.lx, tn.lz + 0.03);
      const t = tuzFolt(0.32, { fust: false, magas: 0.55 }); t.userData.ero = 1; this._kellek('ustTuz', t, x, z, P.Y + 0.16, 0, true);
      this._feny('ust', 0xff8a3a, 2.4, 6, x, P.Y + 0.6, z + 0.3);
      const [lx, lz] = this._pw(0, 0.3); this._feny('izzo', 0xffd8a0, 1.6, 11, lx, P.Y + 2.5, lz);
    }
    if (H.lepes === LI('preshaz') && H.fazis == null) this._presAtv();
  }
  _preshaz() { const H = this.H; if (H.fazis == null && !this.atv.fut) this._presAtv(); }
  _presAtv() {
    const H = this.H, J = this.J; H.fazis = 'atv';
    { const [x, z] = this._pw(0.2, 2.2), [tx, tz] = this._pw(-2.4, -1.4); this.T.hetfo._nez(x, z, tx, tz, 1.4); }
    const def = this._relDef(ATV_PRESHAZ, 'preshaz');
    this._napl('atv+preshaz');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek)].filter(Boolean),
      esemeny: e => this._presEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-preshaz'); this._presEsemeny({ mit: 'uvegAtad', atugorva: true }); this._presEsemeny({ mit: 'tecaEl', atugorva: true }); this._dontesMutat(D_GYONAS); },
    });
  }
  _presEsemeny(e) {
    const J = this.J, H = this.H, P = this._P;
    if (e.mit === 'tecaBe' && !this.fig.teca && !H.tecaVolt) {
      // Teca a gyónó fülke elején, félig a rács felé fordulva (a kamera szemből látja az arcát)
      const [x, z] = this._pw(3.63, -2.2), [tx, tz] = this._pw(3.05, -1.3);
      const f = this._uj('teca', figuraSpec('teca'), x, z, Math.atan2(tx - x, tz - z), NEV.teca, false); f.obj.position.y = P.Y;
      // a pap beáll a saját fülkéjébe (a függöny mellé), a rács és a kamera közé néz
      const pf = this.fig.pap; if (pf) { const [px, pz] = this._pw(2.85, -2.5), [qx, qz] = this._pw(3.45, -1.4); pf.obj.position.set(px, P.Y, pz); pf.ry = Math.atan2(qx - px, qz - pz); pf.obj.rotation.y = pf.ry; }
    }
    if (e.mit === 'tecaEl') {
      H.tecaVolt = true;
      const f = this.fig.teca; if (f) { if (e.atugorva) { f.torol(); delete this.fig.teca; } else { const [x, z] = this._pw(0.2, 6.5); f.setal(x, z, null, () => { f.torol(); delete this.fig.teca; }, 1.0); } }
      const pf = this.fig.pap; if (pf) { const [px, pz] = this._pw(-1.1, -0.2), [qx, qz] = this._pw(0.4, 1.6); pf.obj.position.set(px, P.Y, pz); pf.ry = Math.atan2(qx - px, qz - pz); pf.obj.rotation.y = pf.ry; }
    }
    if (e.mit === 'uvegAtad' && !H.pont.uveg) {
      H.pont.uveg = true; H.uvegNalad = false;
      if (J.kezek?.targyId === 'uveg') J.kezek.kezbe(null);
      const pf = this.fig.pap;
      if (pf) { const u = this.kellek.szilvaPap || new THREE.Group(); if (!u.children.length) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0xe0d8b0, roughness: 0.1, transparent: true, opacity: 0.6 })); m.position.y = 0.05; u.add(m); }
        this._kovetBe('szilvaPap', u, pf, 'WristR', [0, -0.06, 0.04]); }
      this._cetliMutat(5);
      this._napl('uvegAtad', true);
    }
  }

  // ================================================================ döntések (D_GYONAS, D_RAKTAR, a gyónás kérdései)
  _dontesMutat(D, gyonasKerdes = null) {
    const J = this.J, H = this.H, el = q('.tt-valasz');
    H.fazis = 'dontes'; this.dontesD = D; this.gyK = gyonasKerdes;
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
    H.fazis = 'akcio'; this.idoz = []; this.idoT = 0;
    if (D === D_GYONAS) return this._gyonasValaszt(o);
    if (D === D_RAKTAR) return this._raktarValaszt(o);
    if (this.gyK) return this._gyonasFelel(this.gyK, o);
    return true;
  }

  // ================================================================ 3. a gyónás
  _gyonasValaszt(o) {
    const H = this.H;
    H.gyonas = o.id;
    this._mond(o.sor.ki, o.sor.szoveg, 3.6);
    if (o.id === 'gyon') { this._utan(3.4, () => this._kov()); return true; }
    // nem gyónsz: a fordulat így is (a pap a gyónási titok határán), aztán a Major
    H.pap = 'kihagy'; H.pont.gyonas = null;
    this._utan(3.8, () => this._sorozat(FORDULAT.kihagy, () => this._gyonasVege()));
    return true;
  }
  /** A gyóntatószék: a pap a fülkéjében ül (stóla a trikón), te a térdeplőnél, a rácson át látod az arcát. */
  _gyonasBe() {
    const H = this.H, J = this.J, P = this._P;
    if (!this.fig.pap) this._presAll();
    this._kovetKi('szilvaPap');
    const pf = this.fig.pap, pu = P.papUl || { lx: 2.85, lz: -2.6 };
    const [x, z] = this._pw(pu.lx, pu.lz - 0.18), [tx, tz] = this._pw(pu.lx + 1.0, pu.lz + 0.6);   // a rácson át a gyónó felé néz
    pf.seta = null; pf.obj.position.set(x, P.Y, z); pf.ry = Math.atan2(tx - x, tz - z); pf.obj.rotation.y = pf.ry; pf.ultet();
    this._kovetBe('stola', stola(), pf, 'Neck', [0, -0.02, 0.0]);
    const gt = P.gyonoTerdel || { lx: 3.63, lz: -2.2 }, [jx, jz] = this._pw(gt.lx + 0.22, gt.lz + 0.3);   // a térdeplő előtt, jobbról: a válaszfal ablakán (rácsán) át merőlegesebben a pap arcára
    this.T.hetfo._nez(jx, jz, x, z, 1.18);
    J.zar(true);
    H.vallas = {};
    this._napl('gyonas+', true);
    this._utan(0.8, () => this._gyonasKerdes('hetfo'));
  }
  _gyonasAg(mit) {
    const TS = this.TS, J = this.J;
    if (mit === 'hetfo') { const n = J.emlekezet?.szamok?.()?.napok || {}, nap = TS.hetfo?.nap, ol = nap != null ? n[nap]?.oles || 0 : 0; return TS.hetfo?.cimke === 'veres' || ol > 0 ? 'veres' : 'bekes'; }
    if (mit === 'kedd') return ['disznosajt', 'megfelemlit', 'elenged'].includes(TS.kedd?.valasz) ? TS.kedd.valasz : 'elenged';
    return null;
  }
  _gyonasKerdes(mit) {
    const G = mit === 'persely' ? GYONAS.persely : GYONAS[mit][this._gyonasAg(mit)];
    const D = mit === 'persely'
      ? { kerdes: G.kerdes, valaszok: [{ id: 'fizet', szoveg: `${G.fizet.szoveg} (${FT(H4.penz.persely)} Ft)` }, { id: 'nem', szoveg: G.nem.szoveg }] }
      : { kerdes: G.kerdes, valaszok: [{ id: 'vall', szoveg: G.vall.szoveg }, { id: 'tagad', szoveg: G.tagad.szoveg }] };
    this._dontesMutat(D, { mit, G });
    this.J.zar(true);
  }
  _gyonasFelel(K, o) {
    const H = this.H, J = this.J, G = K.G, v = G[o.id];
    H.vallas[K.mit] = o.id;
    J.zar(true);
    if (K.mit === 'persely' && o.id === 'fizet') { J.E.core.money -= H4.penz.persely; J.hang?.play?.('penz_erme', { vol: 0.7 }); }
    this._mond('pap', v.valasz, 4.2, 0.3);
    const kov = K.mit === 'hetfo' ? 'kedd' : K.mit === 'kedd' ? 'persely' : null;
    this._utan(4.8, () => {
      if (kov) { this._gyonasKerdes(kov); return; }
      const vall = ['hetfo', 'kedd'].filter(k => H.vallas[k] === 'vall').length;
      H.pap = vall >= 1 ? 'szovetseges' : 'zsarolo';
      H.pont.gyonas = H.pap === 'szovetseges';
      this.TS.flag[H.pap === 'szovetseges' ? 'pap_szovetseges' : 'pap_zsarol'] = true;
      this._napl('pap:' + H.pap, true);
      this._sorozat(FORDULAT[H.pap], () => this._gyonasVege());
    });
  }
  _gyonasVege() {
    const H = this.H, J = this.J;
    J.zar(false);
    this.TS.flag.nagyapa_nem_bokorek = true;   // a fordulat (a péntek erre épít: Ernő volt, Lajos parancsára)
    J.felirat('A FORDULAT', 'Nagyapát nem Bokorék ölték meg. A saját kezükkel nem.', 4.2);
    if (H.pap === 'zsarolo') this._utan(4.4, () => J.felirat('BENCE ATYA', `${FT(H4.penz.zsarolas)} Ft péntekig. A mikrofon mindent hall.`, 3.8));
    const pf = this.fig.pap; if (pf?.ul) { pf.ul = false; pf.alapKlip = 'all'; pf.sz.anim('all'); }
    this._napl('fordulat', true);
    this._cetliMutat(6);
    this._ugrik('major');
  }

  // ================================================================ 4. a Major, este
  _majorBe() {
    const J = this.J;
    if (J.kezek?.targyId === 'uveg') J.kezek.kezbe(null);
    this._kovetKi('stola'); this._kovetKi('szilvaPap');
  }
  _major() {
    const J = this.J, H = this.H, p = J.jatekosPoz(), R = this._R;
    // a présház díszlete le, ha messze vagy (a fény és a láng sem ég tovább)
    if (this.fig.pap && tav(p, this._P.X, this._P.Z) > 70) { this.fig.pap.torol(); delete this.fig.pap; for (const k of ['ustTuz', 'feny:ust', 'feny:izzo']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; } }
    if (H.fazis) return;
    const [kx, kz] = this._rw(0, R.UD / 2 + 4);
    if (tav(p, kx, kz) > H4.tav.raktarErkez && tav(p, R.X, R.Z) > H4.tav.raktarErkez) return;
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    H.fazis = 'erkez';
    const megy = () => {
      const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H4.ido.alkony * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const [x, z] = this._rw(-12.5, R.UD / 2 + 7), [tx, tz] = this._rw(0, 2); this.T.hetfo._nez(x, z, tx, tz, 2.0);
      this._raktarAll(); this._raktarAtv();
    };
    J.fade ? J.fade(megy, 0.8) : megy();
  }
  _raktarAtv() {
    const H = this.H; H.fazis = 'atv';
    const def = this._relDef(ATV_RAKTAR, 'raktar');
    this._napl('atv+raktar');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek)].filter(Boolean),
      esemeny: e => this._raktarEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-raktar'); this._raktarEsemeny({ mit: 'lacikaEl', atugorva: true }); this._kov(); this.belepve = this.H.lepes; this.H.fazis = 'dontesElott'; this._dontesMutat(D_RAKTAR); },
    });
  }
  _raktarEsemeny(e) {
    if (e.mit === 'orokAsztal') {   // az átvezetőben a két őr az asztaluknál áll, félig a kapu felé (a kamera szemből látja az arcukat)
      for (const [id, x0, z0, x1, z1] of [['or1', -1.75, 8.45, -2.9, 7.3], ['or2', -3.4, 8.35, -2.2, 7.25]]) {
        const f = this.fig[id]; if (!f) continue; const [x, z] = this._rw(x0, z0), [tx, tz] = this._rw(x1, z1);
        f.seta = null; f.obj.position.set(x, this._talaj(x, z), z); f.ry = f.obj.rotation.y = Math.atan2(tx - x, tz - z);
      }
    }
    if (e.mit === 'lacikaEl') {
      const kl = this.kellek['feny:kapuLampa']; if (kl) { kl.userData.alap = 0; kl.intensity = 0; }
      const f = this.fig.lacika; if (!f) return;
      if (e.atugorva) { f.torol(); delete this.fig.lacika; return; }
      const [x, z] = this._rw(-4, this._R.UD / 2 + 16); f.setal(x, z, null, () => { f.torol(); delete this.fig.lacika; }, 1.4);
      this.J.hang?.play?.('kisauto_indit', { pos: [x, 1, z], vol: 0.6 });
    }
  }

  // ================================================================ 5. a raktár: díszlet, őrök, tűz, csere
  _raktarBe() {
    const H = this.H;
    if (!this.kellek.hordo0) this._raktarAll();
    if (H.fazis === 'dontesElott' && !H.raktarValasz) this._dontesMutat(D_RAKTAR);
    else if (H.raktarValasz) this._agBe();
  }
  /** A raktár mozgó díszlete: a benzines hordók (3 csoport × 4), a LAGZI-raklap, a kanna a furgon mellett, a rejtek a kerítés
   *  mögött, Lacika a kapuban (az átvezetőben), a két őr a járőrúton, a tűz fényei (még sötéten). */
  _raktarAll() {
    const H = this.H, J = this.J, R = this._R;
    if (!this.kellek.hordo0) {
      R.hordok.forEach(([hx, hz], i) => {
        const g = new THREE.Group(); g.name = 'csutortok:hordok' + i;
        for (let k = 0; k < 4; k++) { const d = ph('Barrel_01', (k % 2) * 0.66 - 0.33, 0, Math.floor(k / 2) * 0.66 - 0.33, k * 1.3, g, 1.0); d.traverse(m => { if (m.isMesh && m.material) { m.material = m.material.clone(); m.material.color?.multiply(new THREE.Color(1.15, 0.55, 0.45)); } }); }
        const [x, z] = this._rw(hx, hz); this._kellek('hordo' + i, g, x, z, 0, R.ry + i);
        if ((H.robbant || []).includes(i)) g.visible = false;
        if ((H.locsolt || [])[i] >= 1) this._folt(x, z, 1.1, 'folt' + i);
      });
      // a LAGZI-tétel: három kék kanna a raklapon, krétával; a csere után a kútvizesek (zöld kupak)
      { const [lx, lz] = R.lagzi, g = new THREE.Group(); g.name = 'csutortok:lagzi';
        for (const sz of [-0.45, 0, 0.45]) { const r0 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.9 })); r0.position.set(0, 0.06, sz); r0.castShadow = r0.receiveShadow = true; g.add(r0); }
        const [x, z] = this._rw(lx, lz); this._kellek('lagzi', g, x, z, 0, R.ry);
        this._lagziKannak(); }
      // a tábla a raklapon: „LAGZI — 200 L — SZOMBAT”
      { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#b8a07a'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#2a2420'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.fillText('LAGZI', 128, 54); x.font = '26px sans-serif'; x.fillText('200 L — SZOMBAT', 128, 98);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
        const [lx, lz] = R.lagzi, [x2, z2] = this._rw(lx, lz + 0.62); this._kellek('lagziTabla', m, x2, z2, 0.75, R.ry); }
    }
    if (!this.fig.or1 && !this.fig.or2) this._orokBe();
    if (H.lepes === LI('major') && !this.fig.lacika && !H.raktarValasz) {
      const [x, z] = this._rw(1.2, 9.0), [tx, tz] = this._rw(3.4, 12.4);
      this._uj('lacika', figuraSpec('lacika'), x, z, Math.atan2(tx - x, tz - z), NEV.lacika);
      // a kapu feletti munkalámpa: meleg derítő Lacika arcára (a reflektor hátulról világítja), a távozásakor kialszik
      const [fx, fz] = this._rw(1.9, 10.4); this._feny('kapuLampa', 0xffd8a8, 2.2, 6, fx, R.Y + 2.4, fz);
    }
    // a tűz fényei (sötéten; a darabszám a lépésen belül nem változik)
    const [cx, cz] = this._rw(0, 0); this._feny('tuz', 0xff7a2a, 0, 26, cx, R.Y + 3.2, cz); this._feny('robban', 0xffb060, 0, 40, cx, R.Y + 2, cz);
  }
  _lagziKannak() {
    const H = this.H, g = this.kellek.lagzi; if (!g) return;
    for (const c of [...g.children]) if (c.name === 'kellek:kanna') g.remove(c);
    for (let i = 0; i < 3; i++) { const viz = i < (H.cserelt || 0), k = kekKanna({ felirat: 'LAGZI', viz }); k.position.set(-0.36 + i * 0.36, 0.12, 0); k.rotation.y = (i - 1) * 0.08; g.add(k); }
  }
  _folt(x, z, r, nev) { const f = benzinFolt(r); f.position.set(x, this._talaj(x, z) + 0.02, z); this.J.scene.add(f); this.kellek[nev] = f; return f; }
  _agBe() {
    const H = this.H, J = this.J, R = this._R;
    if (H.raktarValasz === 'tuz') {
      if (!H.kanna) H.kanna = 'udvar';
      if (H.kanna === 'udvar' && !this.kellek.benzinkanna) { const [x, z] = this._rw(6.5, 9.0); this._kellek('benzinkanna', benzinKanna(), x, z, 0, R.ry + 0.4); }
      if (H.kanna === 'nalad') J.kezek?.kezbe('benzinkanna');
      // a csík (betöltés után is): a pontok foltjai
      (H.csik || []).forEach(([x, z], i) => this._folt(x, z, 0.24, 'csik' + i));
      H.fazis = H.kanna === 'udvar' ? 'kanna' : H.locsolt.some(v => v < 1) ? 'locsol' : this._csikKesz() ? 'gyujt' : 'csik';
    } else if (H.raktarValasz === 'csere') {
      const [x, z] = R.rejtek ? this._rw(...R.rejtek) : this._rw(5.6, -17.6), g = new THREE.Group(); g.name = 'csutortok:rejtek';
      this._kellek('rejtek', g, x, z, 0, R.ry);
      this._rejtekRajz();
      if (H.cipel) J.kezek?.kezbe('kekkanna');
      H.fazis = 'csere';
    }
  }
  _rejtekRajz() {
    const H = this.H, g = this.kellek.rejtek; if (!g) return;
    for (const c of [...g.children]) g.remove(c);
    const viz = 3 - (H.cserelt || 0) - (H.cipel === 'viz' ? 1 : 0), met = (H.cserelt || 0) - (H.cipel === 'metanol' ? 1 : 0);
    for (let i = 0; i < viz; i++) { const k = kekKanna({ viz: true }); k.position.set(-0.4 + i * 0.34, 0, 0); g.add(k); }
    for (let i = 0; i < met; i++) { const k = kekKanna({ felirat: 'LAGZI' }); k.position.set(-0.4 + i * 0.34, 0, 0.5); k.rotation.y = 0.2; g.add(k); }
  }

  // ---------------------------------------------------------------- az őrök
  _orokBe() {
    const H = this.H, R = this._R, alszik = this.H.pap === 'szovetseges';
    const UT = { or1: [[-11.2, 7.2], [11.2, 7.2], [11.2, -7.6], [-11.2, -7.6]], or2: [[-7.6, -1.6], [0.2, -1.6], [3.6, -2.0], [3.4, 3.4], [-1.2, 3.4]] };
    for (const id of OROK) {
      if (this.J.emlekezet?.halott?.(`csutortok:${id}#${figuraSpec(id).seed}`)) continue;   // a megölt őr nem áll fel újra (betöltés után sem)
      const ut = UT[id], [x, z] = this._rw(...ut[0]), [tx, tz] = this._rw(...ut[1]);
      const f = this._uj(id, figuraSpec(id), x, z, Math.atan2(tx - x, tz - z), NEV[id]);
      const Er = this.J.eroszak, F = Er?._F(f.obj); if (F) { const A = Er._A(F); A.hp = A.max = H4.or.hp; A.ki = null; }
      const kup = latokup(H4.or.lat, H4.or.fok); this.J.scene.add(kup); this.kellek['kup:' + id] = kup;
      const jel = gyanuJel(); this.J.scene.add(jel); this.kellek['jel:' + id] = jel;
      this.orAll[id] = { ut, i: 0, gyanu: 0, all: 0, alszik: id === 'or2' && alszik, szolt: false, kulcs: F ? Er.kulcsa(F) : null };
      if (this.orAll[id].alszik) { const [sx, sz] = this._rw(-1.6, 3.6), [qx, qz] = this._rw(0, 0); f.obj.position.set(sx, this._talaj(sx, sz), sz); f.ry = Math.atan2(qx - sx, qz - sz); f.obj.rotation.y = f.ry; f.ultet(); kup.visible = false; }
      else this._orTovabb(id);
    }
  }
  _orTovabb(id) {
    const O = this.orAll[id], f = this.fig[id]; if (!O || !f || this.harcos.has(f)) return;
    O.i = (O.i + 1) % O.ut.length; const [x, z] = this._rw(...O.ut[O.i]);
    f.setal(x, z, null, () => { O.all = rnd(1.0, 2.2); O.nez0 = f.obj.rotation.y; }, H4.or.seb);
  }
  _orAllapot(id) { const f = this.fig[id], Er = this.J.eroszak; if (!f || !f.obj.parent) return 'nincs'; const h = Er?.hp(f.obj); return h?.ki === 'halott' ? 'halott' : h?.ki === 'ko' ? 'ko' : h?.ki ? 'fekszik' : 'all'; }
  /** Látja-e az őr a játékost: távolság, nyílásszög, és a köztük lévő ütközők (a polcok, a falak) nem takarnak. */
  _lat(id) {
    const f = this.fig[id], J = this.J; if (!f) return 0;
    const p = J.jatekosPoz(), o = f.obj.position, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), O = this.orAll[id];
    if (d > H4.or.lat || d < 0.01) return 0;
    const ry = f.obj.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry), cos = (dx * fx + dz * fz) / d;
    if (cos < Math.cos(H4.or.fok * Math.PI / 180) && d > 1.6) return 0;
    const U = J.V.utk; for (let s = 0.7; s < d - 0.5; s += 0.45) { const x = o.x + dx / d * s, z = o.z + dz / d * s; if (U.inside(x, z, 0)) return 0; }
    return (1 - d / H4.or.lat * 0.55) * (d < 4 ? H4.or.kozelSzorzo : 1);
  }
  _orokLep(dt) {
    const H = this.H, J = this.J, R = this._R, p = J.jatekosPoz();
    for (const id of OROK) {
      const f = this.fig[id], O = this.orAll[id], kup = this.kellek['kup:' + id], jel = this.kellek['jel:' + id]; if (!O) continue;
      const all = this._orAllapot(id);
      if (all !== 'all') { if (kup) kup.visible = false; jel?.userData.allit(0); continue; }
      // a kúp a zseblámpánál (a mellkas magasában, kicsit lefelé), a jel a fej fölött
      f.obj.getWorldPosition(_v); const ry = f.obj.rotation.y;
      if (kup) { kup.visible = !O.alszik && !this.harcos.has(f); kup.position.set(_v.x + Math.sin(ry) * 0.3, _v.y + 1.3, _v.z + Math.cos(ry) * 0.3); kup.rotation.set(0.1, ry, 0, 'YXZ'); kup.userData.szin(O.gyanu); }
      if (jel) { jel.position.set(_v.x, _v.y + 2.15, _v.z); jel.userData.allit(H.riado ? 1 : O.gyanu); }
      if (H.riado || this.harcos.has(f)) continue;
      if (O.alszik) {   // a szövetséges pap ágán a belső őr alszik: csak közvetlen közelről ébred
        if (tav(p, _v.x, _v.z) < 2.0) O.gyanu += dt * 0.6; else O.gyanu = Math.max(0, O.gyanu - dt * 0.3);
        if (O.gyanu >= 1) { O.alszik = false; f.ul = false; f.alapKlip = 'all'; f.sz.anim('all'); this._riado(id); }
        if (!O.horT || (O.horT -= dt) <= 0) { O.horT = rnd(5, 8); if (tav(p, _v.x, _v.z) < 14) this.J.felirat?.('', '(horkolás)', 1.4); }
        continue;
      }
      // járőr: megáll, körülnéz, megy tovább
      // gyanakvó őr (szólt már, és még gyanakszik): nem söpör tovább, a játékos felé fordul és ott marad, amíg a gyanú le nem megy
      // (a Figura maga fordul a .ry felé, simán — a forgatást ezért a .ry-n át adjuk, nem a rotation.y-on)
      if (O.figyel > 0) { O.figyel -= dt; f.seta = null; O.all = Math.max(O.all, 1.0); f.ry = O.nez0; }
      else if (!f.seta) { if (O.all > 0) { O.all -= dt; f.ry = O.nez0 + Math.sin((2.2 - O.all) * 2.2) * 0.7; } else this._orTovabb(id); }
      const l = this._lat(id);
      if (l > 0) {
        O.gyanu = Math.min(1, O.gyanu + dt * H4.or.tolt * l);
        if (O.gyanu > 0.35) { O.nez0 = Math.atan2(p.x - _v.x, p.z - _v.z); O.figyel = H4.or.figyelMp ?? 2.5; }
        if (O.gyanu > 0.35 && !O.szolt) { O.szolt = true; const s = OR_SOROK.gyanu.find(x => x.ki === id) || OR_SOROK.gyanu[0]; this._mond(id, s.szoveg, 3.0); f.seta = null; O.all = 1.6; this._napl('gyanu', true); }
      }
      else O.gyanu = Math.max(0, O.gyanu - dt * H4.or.lemerul);
      if (O.gyanu < 0.1) O.szolt = false;
      if (O.gyanu >= 1) this._riado(id);
    }
    // a riadó után: a verekedés; ha a játékos messzire menekül, egy idő után feladják
    if (H.riado) {
      const all = OROK.filter(id => this._orAllapot(id) === 'all');
      if (!all.length) { this._riadoVege(false); return; }
      const d = tav(p, R.X, R.Z);
      if (d > H4.tav.menekul) { this.menekulT = (this.menekulT || 0) + dt; if (this.menekulT > H4.or.feladMp) this._riadoVege(true); } else this.menekulT = 0;
      this.harcT = (this.harcT || 0) + dt;
      this.barkT = (this.barkT || 0) - dt;
      if (this.barkT <= 0 && all.length) { this.barkT = rnd(4, 7); const s = OR_SOROK.harc.filter(x => all.includes(x.ki)); const v = s[(Math.random() * s.length) | 0]; if (v) sor(NEV[v.ki], v.szoveg, 3.0); }
    }
  }
  _riado(ki) {
    const H = this.H, J = this.J, Er = J.eroszak; if (H.riado || !Er) return;
    H.riado = true; H.riadoDb = (H.riadoDb || 0) + 1; this.menekulT = 0; this.harcT = 0; this.barkT = 3;
    const s = OR_SOROK.riado.find(x => x.ki === ki) || OR_SOROK.riado[0]; this._mond(s.ki, s.szoveg, 3.2);
    J.hang?.play?.('gyanu', { vol: 0.7 });
    const A = OROK.map(id => this.fig[id]).filter(f => f && this._orAllapot(f.id) === 'all');
    for (const f of A) { f.seta = null; f.nez(null); if (f.ul) { f.ul = false; f.alapKlip = 'all'; } const O = this.orAll[f.id]; if (O) { O.alszik = false; O.gyanu = 1; } }
    this.vk = Er.verekedes(A.map(f => f.obj), { jatekos: true, egymas: false, csapatok: [A.map(f => f.obj)], frissit: false, kovetkezmeny: false, sebzes: H4.or.npcSebzes });
    for (const f of A) this.harcos.add(f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id); if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    this._napl('riado', true);
  }
  _riadoVege(feladtak) {
    const H = this.H, J = this.J, Er = J.eroszak;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
    H.riado = false; this.menekulT = 0;
    for (const id of OROK) {
      const f = this.fig[id]; if (!f) continue; this.harcos.delete(f);
      const O = this.orAll[id]; if (O) { O.gyanu = 0; O.szolt = false; O.figyel = 0; O.alszik = false; }
      if (this._orAllapot(id) === 'all') { f.alapKlip = 'all'; f.sz.anim('all'); this._orTovabb(id); }
    }
    if (feladtak) { const s = OR_SOROK.felad[0]; this._mond(s.ki, s.szoveg, 4.0); this.J.felirat('ELVESZTETTÉK A NYOMOD', 'Az őrök visszamennek a járőrútra.', 3.2); this._napl('felad', true); }
    else { this.J.felirat('AZ ŐRÖK A FÖLDÖN', 'Senki nem állja utadat.', 3.0); this._napl('orokLe', true); }
  }

  // ---------------------------------------------------------------- a raktár léptetése
  _raktar(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(), R = this._R;
    if (H.kudarc || H.fazis === 'dontes' || H.fazis === 'dontesElott') return;
    if (['kanna', 'locsol', 'csik', 'gyujt', 'csere'].includes(H.fazis)) this._orokLep(dt);
    if (H.fazis === 'locsol') {
      const i = this._kozeliHordo(true), tart = i >= 0 && this._eLe() && !J.zarolva;
      if (tart) {
        H.locsolt[i] = Math.min(1, H.locsolt[i] + dt / H4.locsol.tartMp); this.locsolI = i;
        if (!this.locsoltHang) { this.locsoltHang = true; J.hang?.play?.('toltes', { vol: 0.5, rate: 0.6 }); this._napl('locsol', true); }
        if (H.locsolt[i] >= 1 && !this.kellek['folt' + i]) { const [hx, hz] = R.hordok[i], [x, z] = this._rw(hx, hz); this._folt(x, z, 1.1, 'folt' + i); this._napl('locsolt:' + i, true); J.felirat('BENZIN', `Meglocsolva: ${H.locsolt.filter(v => v >= 1).length}/3`, 2.0); }
      } else this.locsoltHang = false;
      if (H.locsolt.every(v => v >= 1)) { H.fazis = 'csik'; this._napl('csik+', true); this._mond('jatekos_belso', 'Most egy csíkot az ajtóig. A hordóktól kifelé, folyamatosan.', 3.6); }
    } else if (H.fazis === 'csik') {
      const tart = this._eLe() && !J.zarolva && H.kanna === 'nalad';
      if (tart) {
        let C = H.csik, ut = C.at(-1), d = ut ? tav(p, ut[0], ut[1]) : 0;
        // megszakadt csík egy (másik) hordónál újrakezdve: a régi nyom felszárad, az új innen indul (nem kell visszamenni a régi végéhez)
        if (ut && d > H4.locsol.csikTav + 0.6 && this._kozeliHordo(false, H4.tav.hordo + 1.2) >= 0) {
          for (let i = 0; i < C.length; i++) { this.kellek['csik' + i]?.removeFromParent(); delete this.kellek['csik' + i]; }
          C = H.csik = []; ut = undefined; d = 0; this.csikSzakadt = false; this._napl('csikUjra', true);
        }
        const kezd = !ut && this._kozeliHordo(false, H4.tav.hordo + 1.2) >= 0;
        if (kezd || (ut && d >= H4.locsol.csikLepes && d <= H4.locsol.csikTav + 0.6)) {
          C.push([kerek(p.x, 2), kerek(p.z, 2)]); this._folt(p.x, p.z, 0.24, 'csik' + (C.length - 1));
          if (C.length === 1) this._napl('csikKezd', true);
          if (C.length % 6 === 0) J.hang?.play?.('toltes', { vol: 0.25, rate: 0.7 });
          if (this._csikKesz()) { H.fazis = 'gyujt'; this._napl('csikKesz', true); this._mond('jatekos_belso', 'A csík kint van. Egy gyufa, és Isten nevében.', 3.4); }
        } else if (ut && d > H4.locsol.csikTav + 0.6) this.csikSzakadt = true;
      }
    } else if (H.fazis === 'csere') this._csereLep(dt);
    else if (H.fazis === 'eg') this._tuzLep(dt);
    else if (H.fazis === 'tuzoltok') { /* az átvezető viszi */ }
  }
  _eLe() { return !!this.eTart || !!this.J.bemenet?.keys?.has('KeyE'); }
  _kozeliHordo(csakLocsolatlan, r = H4.tav.hordo) {
    const H = this.H, R = this._R, p = this.J.jatekosPoz(); let best = -1, bd = 1e9;
    R.hordok.forEach(([hx, hz], i) => { if (csakLocsolatlan && H.locsolt[i] >= 1) return; if ((H.robbant || []).includes(i)) return; const [x, z] = this._rw(hx, hz), d = tav(p, x, z); if (d < r && d < bd) { bd = d; best = i; } });
    return best;
  }
  /** A csík kint ér véget: az utolsó pontja a nagykapu vagy a kisajtó előtt (a csarnokon kívül). */
  _csikKesz() {
    const C = this.H.csik, ut = C?.at(-1); if (!ut || C.length < 4) return false;
    const [lx, lz] = this._rl(ut[0], ut[1]), R = this._R;
    return (lz > R.D / 2 + 0.6 && Math.abs(lx) < 6) || (lz < -R.D / 2 - 0.6 && Math.abs(lx - R.ajto[0]) < 2.5);
  }
  _kannaFel() {
    const H = this.H; if (this.L?.id !== 'raktar' || H.fazis !== 'kanna') return false;
    const o = this.kellek.benzinkanna, p = this.J.jatekosPoz(); if (!o || tav(p, o.position.x, o.position.z) > H4.tav.kanna) return false;
    o.removeFromParent(); delete this.kellek.benzinkanna; H.kanna = 'nalad'; H.fazis = 'locsol';
    this.J.kezek?.kezbe('benzinkanna');
    this.J.hang?.play?.('hordo_fedel', { vol: 0.4, rate: 0.8 });
    this.J.felirat('BENZINESKANNA', 'Húsz liter. A Gyári aggregátjáé. Most a Gyári raktáráé.', 3.2);
    this._napl('kannaFel', true);
    return true;
  }
  /** Gyufa a csík végénél: a láng végigfut a csíkon a hordókig. */
  _gyujt() {
    const H = this.H, J = this.J; if (this.L?.id !== 'raktar' || H.fazis !== 'gyujt') return false;
    const ut = H.csik.at(-1), p = J.jatekosPoz(); if (!ut || tav(p, ut[0], ut[1]) > H4.tav.csik + 0.6) return false;
    H.fazis = 'eg'; H.kanna = 'ures'; this.tuzT = 0; this.csikI = H.csik.length - 1; this.csikU = 0; this.robbanSor = []; this.terjedT = 0; this.tuzVegeT = null; this.terjedDb = 0; this.tuzoltoIndult = false;
    if (J.kezek?.targyId === 'benzinkanna') J.kezek.kezbe(null);
    gyufaHang(J); J.csiny?.hat?.villanas?.(new THREE.Vector3(ut[0], this._talaj(ut[0], ut[1]) + 0.2, ut[1]));
    this._tuzFolt(ut[0], ut[1], 0.35);
    this._tuzHang(true, [ut[0], 0.4, ut[1]], 0.3);
    for (const id of OROK) if (this._orAllapot(id) === 'all' && !this.harcos.has(this.fig[id])) this._orMenekul(id);
    if (H.riado) this._riadoVege(false);
    this._napl('gyujt', true);
    return true;
  }
  _tuzFolt(x, z, meret, y = null) {
    const t = tuzFolt(meret); t.position.set(x, y ?? this._talaj(x, z) + 0.03, z); this.J.scene.add(t); this.atv.sajat(t);
    const T = { o: t, t: 0 }; this.tuzek.push(T);
    this.anim.push({ t: 0, dur: 1.2, f: u => { t.userData.ero = Math.max(t.userData.ero, u); } });
    return T;
  }
  _tuzLep(dt) {
    const H = this.H, J = this.J, R = this._R; this.tuzT += dt;
    // a láng végigfut a csíkon (a végétől a hordókig)
    if (this.csikI >= 0) {
      this.csikU += dt * H4.tuz.csikSeb;
      while (this.csikI >= 0 && this.csikU >= H4.locsol.csikLepes) { this.csikU -= H4.locsol.csikLepes; const [x, z] = H.csik[this.csikI]; this._tuzFolt(x, z, 0.32); this.csikI--; }
      if (this.csikI < 0) { const i = this._hordoCsikVegen(); this.robbanSor = [i, ...[0, 1, 2].filter(k => k !== i)]; this.robbanT = H4.tuz.hordoKesl; this._napl('csikHordo', true); }
    } else if (this.robbanSor.length) {
      this.robbanT -= dt;
      if (this.robbanT <= 0) { this._robban(this.robbanSor.shift()); this.robbanT = 2.0 + Math.random() * 0.8; }
    } else if (this.tuzVegeT == null) this.tuzVegeT = this.tuzT;
    // a csarnok lángra kap (az első robbanás után): foltok a padlón, az állványokon, a tetőn
    if ((H.robbant || []).length) {
      this.terjedT += dt; const n = Math.min(H4.tuz.maxFolt, Math.floor(this.terjedT / H4.tuz.terjedMp * H4.tuz.maxFolt) + 2);
      while ((this.terjedDb || 0) < n) { const k = this.terjedDb = (this.terjedDb || 0) + 1, ix = (k * 7) % 7, iz = (k * 3) % 4, lx = -7.5 + ix * 2.5 + Math.sin(k) * 0.6, lz = -3.6 + iz * 2.4, magas = k % 5 === 0;
        const [x, z] = this._rw(lx, lz); this._tuzFolt(x, z, magas ? 1.6 : 1.1 + (k % 3) * 0.3, magas ? R.Y + 4.8 : null); }
      const tz = this.kellek['feny:tuz']; if (tz) tz.userData.alap = Math.min(9, 1.5 + this.terjedT * 0.45);
      this._tuzHang(true, null, Math.min(1, 0.5 + this.terjedT * 0.04));
    }
    // a tűzoltók: a harmadik robbanás után 8 mp-cel
    if (this.tuzVegeT != null && this.tuzT - this.tuzVegeT > 8 && !this.tuzoltoIndult && !H.kudarc) { this.tuzoltoIndult = true; this._tuzoltokAtv(); }
  }
  _hordoCsikVegen() { const H = this.H, R = this._R, [x0, z0] = H.csik[0]; let best = 0, bd = 1e9; R.hordok.forEach(([hx, hz], i) => { const [x, z] = this._rw(hx, hz), d = Math.hypot(x - x0, z - z0); if (d < bd) { bd = d; best = i; } }); return best; }
  _robban(i) {
    const H = this.H, J = this.J, R = this._R; if ((H.robbant || []).includes(i)) return;
    (H.robbant ||= []).push(i);
    const [hx, hz] = R.hordok[i], [x, z] = this._rw(hx, hz), y = this._talaj(x, z);
    const g = this.kellek['hordo' + i]; if (g) g.visible = false;
    const r = robbanas(1.2); r.position.set(x, y, z); J.scene.add(r); this.robbanasok.push(r); this.atv.sajat(r);
    const rb = this.kellek['feny:robban']; if (rb) { rb.position.set(x, y + 1.6, z); rb.userData.alap = 70; rb.userData.v = 1; }
    robbanasHang(J, { x, z }, 1);
    const p = J.jatekosPoz(), d = tav(p, x, z);
    J.razas?.(Math.max(0.08, 0.55 * (1 - d / 40)));
    J.csiny?.hat?.pamacsok?.(new THREE.Vector3(x, y + 1.2, z), 10, 0x2a2622, { r: 1.6, fel: 2.4, mp: 5, alfa: 0.5, seb: 1.2 });
    this._tuzFolt(x, z, 2.2);
    this._napl('robban:' + i, true);
    // a robbanás sugarában: sebzés (a te KO-d = kudarc)
    if (d < H4.tuz.robbanR) { const Er = J.eroszak; try { Er?._jatekosKap({ obj: r }, H4.tuz.robbanSebz * (1 - d / H4.tuz.robbanR * 0.6)); } catch (e) { /* */ } }
    // az őr, ha a sugárban áll: ledönti (a test a lángok közt)
    for (const id of OROK) { const f = this.fig[id]; if (!f || this._orAllapot(id) !== 'all') continue; const fp = f.obj.position; if (tav(fp, x, z) < H4.tuz.robbanR) { try { J.eroszak?.serul(f.obj, { sebz: 200, fegyver: 'robbanas', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(fp.x - x, 0.4, fp.z - z).normalize(), zona: 'test', tamado: 'jatekos', loki: 2.4, stop: 0.01, ver: 0.6 }); } catch (e) { /* */ } } }
  }
  _orMenekul(id) {
    const f = this.fig[id]; if (!f) return; const O = this.orAll[id]; if (O) { O.menekul = true; O.gyanu = 0; }
    const [x, z] = this._rw(id === 'or1' ? -6 : 6, this._R.UD / 2 + 14); f.alapKlip = 'all';
    f.setal(x, z, null, () => { f.torol(); delete this.fig[id]; }, 3.2); f.sz.anim('fut', { sebesseg: 1.0 });
    const s = OR_SOROK.menekul.find(v => v.ki === id); if (s) this._mond(id, s.szoveg, 3.0, id === 'or2' ? 1.6 : 0);
    const k = this.kellek['kup:' + id]; if (k) k.visible = false; this.kellek['jel:' + id]?.userData.allit(0);
    delete this.orAll[id];
  }
  _tuzoltokAtv() {
    const H = this.H, J = this.J, R = this._R; H.fazis = 'tuzoltok';
    const def = this._relDef(ATV_TUZOLTOK, 'raktar');
    { const [x, z] = this._rw(-14, R.UD / 2 + 5), [tx, tz] = this._rw(0, 0); this.T.hetfo._nez(x, z, tx, tz, 3); }
    this._napl('atv+tuzoltok');
    this.atv.indit(def, {
      sajat: [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek), ...this.tuzek.map(t => t.o)].filter(Boolean),
      esemeny: e => this._tuzoltoEsemeny(e),
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => {
        this._napl('atv-tuzoltok'); this._tuzoltoEsemeny({ mit: 'tuzoltokBe' }); this._tuzoltoEsemeny({ mit: 'tomlo' });
        H.pont.raktar = true; H.metanol = 'eg';
        J.felirat('A GYÁRI RAKTÁRA', 'Kétszáz liter pálinka-jellegű szeszesital lett belőle füst.', 4);
        this._cetliMutat(6); this._kov();
      },
    });
  }
  _tuzoltoEsemeny(e) {
    const J = this.J;
    if (e.mit === 'tuzoltokBe' && !this.fig.tuzolto) {
      // a parancsnok a furgon előtt, félig a kamera (a kapu) felé: mögötte a furgon, azon túl az égő csarnok; Gyuri a furgon oldalánál a tömlővel
      const [x, z] = this._rw(5.3, 10.8), [tx, tz] = this._rw(3.9, 12.3); this._uj('tuzolto', figuraSpec('tuzolto'), x, z, Math.atan2(tx - x, tz - z), NEV.tuzolto);
      const [x2, z2] = this._rw(6.0, 9.0), [t2x, t2z] = this._rw(7.7, 9.7); this._uj('tuzolto2', figuraSpec('tuzolto2'), x2, z2, Math.atan2(t2x - x2, t2z - z2), NEV.tuzolto2);
      J.hang?.loop && !this.szirena && (this.szirena = J.hang.loop('szirena', { pos: [x, 1, z + 8], vol: 0.4 }));
    }
    if (e.mit === 'tomlo' && this.fig.tuzolto2 && !this.kellek.vizsugar) {
      const f = this.fig.tuzolto2, v = vizsugar(4.2); this._kovetBe('vizsugar', v, f, 'WristR', [0.05, 0.05, 0.25], 0, -0.05);
      this.szirena?.stop?.(1.5); this.szirena = null;
    }
  }

  // ---------------------------------------------------------------- a csere
  _csereE() {
    const H = this.H, J = this.J, p = J.jatekosPoz(), R = this._R; if (this.L?.id !== 'raktar' || H.fazis !== 'csere' || H.kudarc) return false;
    const rj = this.kellek.rejtek;
    if (rj && tav(p, rj.position.x, rj.position.z) < H4.tav.rejtek) {
      if (H.cipel === 'metanol') {
        H.cipel = null; J.kezek?.kezbe(null); this._rejtekRajz(); J.hang?.play?.('hordo_fedel', { vol: 0.4, rate: 0.6 });
        this._napl('metanolKi', true);
        if (H.cserelt >= H4.csere.db) this._csereKesz(); else J.felirat('CSERE', `${H.cserelt}/${H4.csere.db} kanna kint. Még ${H4.csere.db - H.cserelt}.`, 2.4);
        return true;
      }
      if (!H.cipel && H.cserelt < H4.csere.db) { H.cipel = 'viz'; J.kezek?.kezbe('kekkanna'); this._rejtekRajz(); J.hang?.play?.('hordo_fedel', { vol: 0.4, rate: 0.9 }); this._napl('vizFel', true); return true; }
    }
    return false;
  }
  _csereLep(dt) {
    const H = this.H, J = this.J, p = J.jatekosPoz(); if (H.cipel !== 'viz') { this.csereT = 0; return; }
    const g = this.kellek.lagzi; if (!g) return;
    const tart = tav(p, g.position.x, g.position.z) < H4.tav.raklap && this._eLe() && !J.zarolva;
    this.csereT = Math.max(0, (this.csereT || 0) + (tart ? dt : -dt));
    if (tart && !this.csereHang) { this.csereHang = true; J.hang?.play?.('toltes', { vol: 0.3, rate: 1.4 }); this._napl('csereTart', true); }
    if (!tart) this.csereHang = false;
    if (this.csereT >= H4.csere.tartMp) { this.csereT = 0; H.cserelt++; H.cipel = 'metanol'; this._lagziKannak(); J.hang?.play?.('hordo_fedel', { vol: 0.5 }); this._napl('csere:' + H.cserelt, true); J.felirat('KICSERÉLVE', `${H.cserelt}/${H4.csere.db}. A metanolos a kezedben. Ki vele a résen.`, 2.6); }
  }
  _csereKesz() {
    const H = this.H;
    H.fazis = 'csereKesz'; H.pont.raktar = true; H.metanol = 'nalad';
    const v = CSERE_VEGE.find(s => s.csakHa === (this.TS.kedd?.zsak === 'kut' ? 'kut' : 'nemkut'));
    this._napl('csereKesz', true);
    this._sorozat([v], () => { this._cetliMutat(6); this._kov(); });
  }
  _raktarValaszt(o) {
    const H = this.H, J = this.J;
    H.raktarValasz = o.id; H.fazis = 'akcio';
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'raktar');
    sor(null, o.sor.szoveg, 4);
    if (o.id === 'semmi') {
      H.metanol = 'lagzin'; H.pont.raktar = true; H.fazis = 'semmi';
      for (const id of OROK) { const k = this.kellek['kup:' + id]; if (k) k.visible = false; }
      this._utan(4.4, () => { this._cetliMutat(5); this._kov(); });
      return true;
    }
    if (o.id === 'tuz') J.emlekezet?.cimke(J.E.day(), 'veres', 'raktar');
    this._agBe();
    return true;
  }

  // ================================================================ kudarc, újra
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz || !this.aktiv()) return;
    const sajat = e.tamado === 'jatekos';
    if (sajat || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    if (e.tipus === 'jatekosKo' && this.L?.id === 'raktar') {
      if (H.fazis === 'eg') this._kudarc('A pálinka-jellegű szeszesital rád robbant.', 'R: újra a gyufától');
      else this._kudarc('A Gyári őrei elkaptak. Lacika holnap a kútban keres.', 'R: újra a kerítés résénél');
    }
  }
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
      const J = this.J, Er = J.eroszak, R = this._R;
      H.ujra = (H.ujra || 0) + 1; H.kudarc = null; this._kartyaKi();
      if (Er) { const P = Er.jatekosAll; P.hp = P.max; P.ko = false; Er.hud?.ko.classList.remove('be'); if (Er._zaroltuk) { J.zarolva = false; Er._zaroltuk = false; } }
      if (this.L?.id === 'raktar' && H.fazis === 'eg') {
        // vissza a gyufa elé: a hordók épek, a tűz kialszik, a csík marad
        H.robbant = []; H.fazis = 'gyujt'; this.tuzoltoIndult = false; this.terjedDb = 0;
        for (const t of this.tuzek) t.o.removeFromParent(); this.tuzek = [];
        for (const r of this.robbanasok) r.removeFromParent(); this.robbanasok = [];
        for (let i = 0; i < 3; i++) if (this.kellek['hordo' + i]) this.kellek['hordo' + i].visible = true;
        this._tuzHang(false); const tz = this.kellek['feny:tuz']; if (tz) tz.userData.alap = 0;
        H.kanna = 'nalad'; J.kezek?.kezbe('benzinkanna');
        const ut = H.csik.at(-1), [lx, lz] = this._rl(ut[0], ut[1]), [x, z] = this._rw(lx, lz + (lz > 0 ? 1.2 : -1.2)); this.T.hetfo._nez(x, z, ut[0], ut[1], 0.2);   // a gyufa hatótávján belül (tav.csik), a csík vége előtted
      } else if (this.L?.id === 'raktar') {
        // a kerítés résénél (kint), az őrök talpon, a járőrúton
        try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null; H.riado = false;
        for (const id of OROK) { const f = this.fig[id]; if (!f) continue; this.harcos.delete(f); if (Er && this._orAllapot(id) !== 'halott') { Er.eleszt(f.obj); const F = Er._F(f.obj); if (F) { const A = Er._A(F); A.hp = A.max = H4.or.hp; A.ki = null; } } const O = this.orAll[id]; if (O) { O.gyanu = 0; O.szolt = false; O.figyel = 0; O.i = 0; } const [x, z] = this._rw(...(O?.ut[0] || [0, 0])); f.obj.position.set(x, this._talaj(x, z), z); f.alapKlip = 'all'; f.sz.anim('all'); this._orTovabb(id); }
        const [rx, rz] = R.res, [x, z] = this._rw(rx + 1.2, rz - 3.2), [tx, tz] = this._rw(rx, 0); this.T.hetfo._nez(x, z, tx, tz, 1.2);
      }
      this._napl('ujra', true);
    };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }

  // ================================================================ 6. haza, napzárás
  _este() {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    if (H.fazis === 'zaras') { if (q('.h1-zaras').classList.contains('be')) J.zarolva = true; return; }
    const R = this._R;
    if ((Object.keys(this.fig).length || this.tuzek.length) && tav(p, R.X, R.Z) > 160) {
      for (const f of Object.values(this.fig)) f.torol(); this.fig = {}; this.harcos.clear();
      for (const t of this.tuzek) t.o.removeFromParent(); this.tuzek = []; this._tuzHang(false);
      for (const k of Object.keys(this.kellek)) { if (k.startsWith('feny:')) continue; this.kellek[k]?.removeFromParent?.(); delete this.kellek[k]; }
      this.kovet = [];
    }
    if (H.fazis !== 'zaras' && Object.keys(this.orAll).length) for (const id of OROK) { const k = this.kellek['kup:' + id]; if (k) k.visible = false; }
    const [hx, hz] = H4.hely.haza;
    if (tav(p, hx, hz) < H4.tav.haza) this.zaras();
  }
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras';
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H4.ido.este * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const Sz = J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
      const oles = Sz.ma.oles || 0, ko = Sz.ma.ko || 0;
      const c = oles >= H4.veresHatar ? 'veres' : H.raktarValasz === 'tuz' || H.riadoDb || ko > 0 ? 'vegyes' : 'bekes';
      H.cimke = c; H.szam = { oles, ko, penz: Math.round(J.E.core.money) };
      J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      const el = q('.h1-zaras'), Z = ZARAS;
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = { bekes: 'Békés nap', vegyes: 'Vegyes nap', veres: 'Véres nap' }[c];
      el.querySelector('.sms').innerHTML = '';
      el.querySelector('.itelet').textContent = Z.falu[c];
      const reszek = [`kiütve ${ko}`, `halott ${oles}`, { tuz: 'a Gyári raktára leégett', csere: 'a lagzin kútvíz lesz', semmi: 'a metanol a lagzira megy' }[H.raktarValasz || 'semmi'],
        { szovetseges: 'Bence atya szövetséges', zsarolo: 'Bence atya zsarol', kihagy: 'nem gyóntál' }[H.pap || 'kihagy']];
      el.querySelector('.szam').textContent = reszek.filter(Boolean).join(' · ').replace(/^./, c2 => c2.toUpperCase());
      el.querySelector('.kov').textContent = `${NAPOK[4].nev.toUpperCase()} — ${NAPOK[4].cim}`;
      el.dataset.cimke = c;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      const sms = [Z.smsPap[H.pap || 'kihagy'], Z.smsLacika[H.raktarValasz || 'semmi'], ...Z.sms];
      sms.forEach((m, i) => setTimeout(() => {
        try { E._sms(['pap', 'lacika', 'erno'][i] || 'erno', m.ki, m.szoveg); } catch (x) { /* */ }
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
    H.kesz = true; H.lepes = KC.lepesek.length; this.E.s.idoSzorzo = 1;
    this._torolMind(); this._hudKi(); q('.h1-cetli').classList.remove('be');
    return true;
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    const H = this.H, J = this.J; if (!H || H.kesz || J.mod !== 'jatek') return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (H.fazis === 'zaras' && q('.h1-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'dontes') { const n = this.dontesD?.valaszok.length || 0, m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= n) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (this.atv.fut) return;
    if (e.code === 'KeyR' && H.kudarc) { elnyel(); this.ujra(); return; }
    if (e.code !== 'KeyE' || J.zarolva) return;
    if (e.repeat) { if (this._eTartas()) elnyel(); return; }
    if (this._uvegFel() || this._kannaFel() || this._gyujt() || this._csereE()) { elnyel(); return; }
    if (this._eTartas()) { elnyel(); J.bemenet?.keys?.add('KeyE'); }
  }
  /** E-tartás (a locsolás, a csík, a csere): a bemenet kapja meg (a step olvassa), a tárgy-interakció nem. */
  _eTartas() {
    const H = this.H; if (this.L?.id !== 'raktar') return false;
    if (H.fazis === 'locsol') return this._kozeliHordo(true) >= 0;
    if (H.fazis === 'csik') return H.kanna === 'nalad';
    if (H.fazis === 'csere' && H.cipel === 'viz') { const g = this.kellek.lagzi, p = this.J.jatekosPoz(); return !!g && tav(p, g.position.x, g.position.z) < H4.tav.raklap; }
    return false;
  }

  // ================================================================ gyerekek a présház és a raktár környékén: rejtve (kemény határ)
  _kozep() {
    const L = this.L; if (!L) return null;
    if (['preshaz', 'gyonas'].includes(L.id)) return [this._P.X, this._P.Z];
    if (['major', 'raktar'].includes(L.id) && (this.H.fazis || L.id === 'raktar')) return [this._R.X, this._R.Z];
    return null;
  }
  _gyerekRejt(dt) {
    const K = this._kozep(); if (!K) { if (this.rejtett.length) this._gyerekVissza(); return; }
    this.gyT = (this.gyT || 0) - dt; if (this.gyT > 0) { for (const r of this.rejtett) if (r.o.visible) r.o.visible = false; return; }
    this.gyT = 0.5;
    const Er = this.J.eroszak; if (!Er) return;
    for (const F of Er.lakok?.lista || []) {
      if (!Er.gyerek(F)) continue;
      const w = F.obj.getWorldPosition(_w); if (Math.hypot(w.x - K[0], w.z - K[1]) > 90) continue;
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
    const p = J.jatekosPoz(), R = this._R;
    switch (L.id) {
      case 'reggel': {
        if (!H.uvegNalad) { const o = this.kellek.szilva; return o ? [tav(p, o.position.x, o.position.z) < H4.tav.uveg ? 'E: elteszed nagyapa szilváját.' : 'Nagyapa szilvája a konyhaasztalon.', o.position.x, o.position.z] : null; }
        const [x, z] = this._P.kapu || this._pw(0, 4.5); return [KC.lepesek[LI('preshaz')].cel, x, z];
      }
      case 'preshaz': case 'gyonas': return null;
      case 'major': { if (H.fazis) return null; const [x, z] = this._rw(0, R.UD / 2 + 4); return [L.cel, x, z]; }
      case 'raktar': {
        if (H.fazis === 'kanna') { const o = this.kellek.benzinkanna; return o ? [tav(p, o.position.x, o.position.z) < H4.tav.kanna ? 'E: felveszed a benzineskannát.' : 'A benzineskanna a Gyári furgonja mellett.', o.position.x, o.position.z] : null; }
        if (H.fazis === 'locsol') {
          const db = H.locsolt.filter(v => v >= 1).length, i = this._kozeliHordo(true);
          if (i >= 0) return [H.locsolt[i] > 0.02 ? `Locsolod a hordókat… ${Math.round(H.locsolt[i] * 100)}%` : `E nyomva: meglocsolod a hordókat (${db}/3).`, ...this._rw(...R.hordok[i])];
          let best = null, bd = 1e9; R.hordok.forEach((hh, k) => { if (H.locsolt[k] >= 1) return; const [x, z] = this._rw(...hh), d = tav(p, x, z); if (d < bd) { bd = d; best = [x, z]; } });
          return [`A benzines hordók a csarnokban (${db}/3).`, ...(best || [null, null])];
        }
        if (H.fazis === 'csik') {
          const ut = H.csik.at(-1);
          if (!ut) { const i = this._kozeliHordo(false, H4.tav.hordo + 1.2); return [i >= 0 ? 'E nyomva: indítsd a csíkot a hordótól, és menj kifelé.' : 'A csík egy meglocsolt hordótól indul.', ...this._rw(...R.hordok[i >= 0 ? i : 0])]; }
          if (tav(p, ut[0], ut[1]) > H4.locsol.csikTav + 0.6) return ['A csík megszakadt: folytasd a végétől, vagy kezdd újra egy hordónál.', ut[0], ut[1]];
          const [kx, kz] = this._rw(0, R.D / 2 + 2); return [`E nyomva, menet közben: a csík ki a kapun (eddig ${Math.round(H.csik.length * H4.locsol.csikLepes)} m).`, kx, kz];
        }
        if (H.fazis === 'gyujt') { const ut = H.csik.at(-1); return [tav(p, ut[0], ut[1]) < H4.tav.csik + 0.6 ? 'E: gyufa.' : 'A csík vége. Ott gyújtsd meg.', ut[0], ut[1]]; }
        if (H.fazis === 'eg') return ['Tűnj el a lángok közeléből.', null, null];
        if (H.fazis === 'csere') {
          const rj = this.kellek.rejtek, g = this.kellek.lagzi;
          if (H.cipel === 'viz' && g) return [tav(p, g.position.x, g.position.z) < H4.tav.raklap ? (this.csereT > 0.02 ? `Cseréled… ${Math.round(this.csereT / H4.csere.tartMp * 100)}%` : 'E nyomva: kicseréled a kannát.') : `A LAGZI-raklap a csarnok hátuljában (${H.cserelt}/${H4.csere.db}).`, g.position.x, g.position.z];
          if (rj) return [tav(p, rj.position.x, rj.position.z) < H4.tav.rejtek ? (H.cipel === 'metanol' ? 'E: leteszed a metanolos kannát.' : 'E: felveszel egy kanna kútvizet.') : (H.cipel === 'metanol' ? 'Ki a metanollal a kerítés résén.' : `A kútvizes kannák a hátsó kerítés mögött (${H.cserelt}/${H4.csere.db}).`), rj.position.x, rj.position.z];
        }
        if (H.riado) return ['Az őrök észrevettek. Verekedj, vagy menekülj.', null, null];
        return null;
      }
      case 'este': return [L.cel, ...H4.hely.haza];
    }
    return null;
  }
  aktivCel() {
    const c = this._cel(); if (!c || this.atv.fut) return null;
    return { cim: CIM, szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: false, kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel');
    let c = this._cel();
    if (H.riado && this.L?.id === 'raktar') c = ['Az őrök észrevettek. Verekedj, vagy menekülj.', null, null];
    if (!c || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || H.kudarc || H.fazis === 'dontes' || H.fazis === 'zaras') { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = CIM;
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', !!H.riado);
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
    const atvLe = () => { if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); } };   // az esemeny kell: az Atvezeto.vege üres o-nál végtelen ciklus
    const elokeszit = id => {
      const H = K.H, i = LI(id), E = K.E, nap0 = Math.floor(E.now() / 1440) * 1440;
      if (i > LI('reggel')) { H.uvegNalad = false; H.pont.uveg ??= true; const cel = nap0 + H4.ido.gyonas * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); } }
      if (i > LI('preshaz')) { H.gyonas ||= 'gyon'; H.tecaVolt = true; }
      if (i > LI('gyonas')) { H.pap ||= 'szovetseges'; H.pont.gyonas ??= H.pap === 'szovetseges'; K.TS.flag.nagyapa_nem_bokorek = true; }
      if (i > LI('major')) { const cel = nap0 + H4.ido.alkony * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); } }
      if (i > LI('raktar')) { H.raktarValasz ||= 'csere'; H.pont.raktar ??= true; H.metanol ||= 'nalad'; }
    };
    return {
      csutortokIndit(o = {}) { if (K.T.E !== J.E) K.T._kot(J.E); for (const n of [K.T.hetfo, K.T.kedd]) { if (n?.H && !n.H.kesz) { try { n._torolMind(); } catch (e) { /* */ } n.H.kesz = true; n.H.lepes = 99; } } K.indit(o); return true; },
      /** Ugrás egy lépésre; a korábbi lépések eredménye kész (o.pap, o.raktarValasz, o.fazis). */
      csutortokLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        atvLe();
        if (o.pap) H.pap = o.pap;
        if (o.raktarValasz !== undefined) H.raktarValasz = o.raktarValasz;
        elokeszit(id);
        K._torolMind();
        H.lepes = LI(id); H.fazis = o.fazis ?? (id === 'raktar' && !H.raktarValasz ? 'dontesElott' : null); H.kudarc = null; H.riado = false; K.belepve = -1;
        return true;
      },
      csutortokAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      csutortokUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      csutortokValaszt: i => K.valaszt(i),
      /** Ág-próba: vissza a D_RAKTAR döntés elé (a raktár díszlete újra: hordók épek, csík nincs, a cserék nullán). */
      csutortokRaktarUjra() {
        const H = K.H; if (!H) return false;
        atvLe(); K._torolMind();
        H.lepes = LI('raktar'); H.raktarValasz = null; H.kanna = null; H.locsolt = [0, 0, 0]; H.csik = []; H.cserelt = 0; H.cipel = null; H.robbant = []; H.riado = false; H.kudarc = null; H.pont.raktar = null; H.metanol = null;
        H.fazis = 'dontesElott'; K.belepve = -1; K.tuzoltoIndult = false; K.terjedDb = 0; K._kartyaKi();
        return true;
      },
      /** A gyónás újra (ág-próba): vissza a D_GYONAS döntés elé, a présházban. */
      csutortokGyonasUjra() { const H = K.H; atvLe(); K._torolMind(); H.lepes = LI('preshaz'); H.gyonas = null; H.pap = null; H.vallas = {}; H.pont.gyonas = null; K.belepve = H.lepes; K._presAll(); K.atv.fut && K.atv.vege(true); H.fazis = 'dontes'; return true; },
      /** A riadó kézi kiváltása (a próbának): az őr azonnal lát. */
      csutortokRiado(id = 'or1') { K._riado(id); return !!K.H.riado; },
      /** Az őrök kiütése (a játékos ütéseként, ököllel). */
      csutortokKiut(ids = OROK) {
        const Er = J.eroszak; let db = 0;
        for (const id of ids) { const f = K.fig[id]; if (!f) continue; for (let k = 0; k < 14 && !['ko', 'halott', 'nincs'].includes(K._orAllapot(id)); k++) Er.serul(f.obj, { sebz: 40, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(1, 0.1, 0), zona: 'test', tamado: 'jatekos', loki: 0.4, stop: 0.01, ver: 0.2 }); db++; }
        return db;
      },
      /** A játékos a raktár helyi pontján (lx, lz), a (tx, tz) pont felé nézve (ty: a nézett magasság a talaj fölött). */
      csutortokRaktarHely(lx, lz, tx = 0, tz = 0, ty = 1.2) { const [x, z] = K._rw(lx, lz), [a, b] = K._rw(tx, tz); K.T.hetfo._nez(x, z, a, b, ty); return [x, z]; },
      csutortokPresHely(lx, lz, tx = 0, tz = 0, ty = 1.3) { const [x, z] = K._pw(lx, lz), [a, b] = K._pw(tx, tz); K.T.hetfo._nez(x, z, a, b, ty); return [x, z]; },
      csutortokRaktarPont: (lx, lz) => K._rw(lx, lz),
      csutortokPresPont: (lx, lz) => K._pw(lx, lz),
      csutortokUjra: () => K.ujra(),
      csutortokZaras: () => K.zaras(),
      csutortokZarasCsuk: () => K.zarasCsuk(),
      csutortokTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(er:)/.test(x.mit)) };
      },
      csutortokAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak, kozep = K._kozep();
        let gyerek = 0; if (kozep) for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - kozep[0], w.z - kozep[1]) < 70) gyerek++; }
        const lenyeges = Object.fromEntries(LENYEGES.filter(id => K.fig[id]).map(id => [id, { lenyeges: !!K.fig[id].obj.userData.lenyeges, hp: Er?.hp(K.fig[id].obj) }]));
        const olheto = OROK.filter(id => K.fig[id]).map(id => [id, !Er._lenyeges(Er._F(K.fig[id].obj))]);
        const orok = Object.fromEntries(OROK.map(id => [id, { all: K._orAllapot(id), gyanu: kerek(K.orAll[id]?.gyanu || 0, 2), alszik: !!K.orAll[id]?.alszik, kup: !!K.kellek['kup:' + id]?.visible }]));
        return { lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, gyonas: H.gyonas, vallas: { ...H.vallas }, pap: H.pap, raktarValasz: H.raktarValasz, kudarc: H.kudarc, ujra: H.ujra || 0, kesz: !!H.kesz,
          cimke: H.cimke, szam: H.szam || null, uvegNalad: H.uvegNalad, kanna: H.kanna, locsolt: [...H.locsolt], csik: H.csik.length, csikKesz: K._csikKesz(), cserelt: H.cserelt, cipel: H.cipel, riado: !!H.riado, robbant: [...(H.robbant || [])], metanol: H.metanol,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null, tuzDb: K.tuzek.length,
          cetliLatszik: q('.h1-cetli').classList.contains('be'), dontesLatszik: q('.tt-valasz').classList.contains('be'), dontesGomb: q('.tt-valasz').querySelectorAll('button').length, dontesKerdes: H.fazis === 'dontes' ? q('.tt-sor span').textContent : null,
          dontesGombok: [...q('.tt-valasz').querySelectorAll('button span')].map(b => b.textContent),
          zarasLatszik: q('.h1-zaras').classList.contains('be'), zarasSzoveg: q('.h1-zaras').classList.contains('be') ? q('.h1-zaras').innerText : null, kartya: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, celCim: q('.kd-cel').classList.contains('be') ? q('.kd-cel b').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          fig: Object.keys(K.fig), harcos: K.harcos.size, orok, lenyeges, olheto, gyerekKozel: gyerek, kezben: J.kezek?.targyId || null, jatekosHp: Er?.jatekosHp?.() || null,
          penzKp: Math.round(J.E.core.money), ido: J.E.state.ido.szoveg, perc: J.E.now(), idoSzorzo: K.E.s.idoSzorzo, flag: { ...K.TS.flag },
          gyanu: Object.fromEntries((J.E.state.regiok || []).map(r => [r.id, r.gyanu])) };
      },
    };
  }
}
