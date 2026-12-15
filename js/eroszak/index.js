// Kisüsti — erőszak (v9, 2026-12-11; TERV-v9 2–3. pont, D-topshelf-20261211-01/-02): a halálos erő emberre IGEN, következménnyel.
// A régi szabály („a fegyver leereszkedik, ha emberre fogod”) megfordult: a lövés és az ütés sebez, kiüt, öl, és a falu
// emlékszik rá. Kemény határok (nem kapcsolhatók): gyerek NPC nem sebezhető és a verekedésből kikerül; nincs szexuális
// erőszak; coopban nincs baráti tűz (a társ nem célpont, sem lövésnél, sem ütésnél).
//
// Közelharc: bal klikk / RT, ha nincs lőfegyver vagy csíny-eszköz a kezedben. Üres kézzel ököl (jobb–bal váltva, a levegőbe
// is), a kézben lévő tárgy (üveg, franciakulcs) lendítve üt, ha valaki 1,6 m-en belül előtted áll; ha senki, a tárgy a
// szokásos (iszik, telefon). A becsapódás 6 képkocka (0,1 mp) a kattintás után; hit-stop 3–7 kocka a súly szerint.
// Találat → rándulás; gyors sorozat (3) vagy nehéz ütés → ledől és feltápászkodik; 0 életerő: tompa eszköz kiüt
// (EH.koMp), éles / lőfegyver öl; a kiütöttet tovább verve meghal. Az ütött lakó elmenekül, vagy (EH.visszaut) visszaüt.
//
// API (a küldetés-menetnek, pl. a hétfői tor-verekedéshez):
//   J.eroszak.verekedes(figurak, opts) → fogantyú {id, vege(), resztvevok(), allapot(), jatekosEllen(be)}
//       figurak: Szereplo | Object3D | lakó-rekord (J.csiny.lakok.lista elemei) tömbje
//       opts: { jatekos: true (rád is jönnek), egymas: true (egymást is ütik), csapatok: [[…], […]] (csapaton belül nem),
//               szovetseges: [...] (ők rád nem jönnek), sebzes: 1 (szorzó), frissit: false (true: a figurák mixerét mi
//               léptetjük — a küldetés saját, gazda nélküli figuráinál kell), kovetkezmeny: true (false: a verekedésben
//               kiosztott ütésért és KO-ért nincs tanú-gyanú / körözés — a halál mindig következmény) }
//   J.eroszak.vege()                      minden verekedés vége (a résztvevők visszakapják a gazdájukat)
//   J.eroszak.on('talalat' | 'ledont' | 'ko' | 'halal' | 'felall' | 'jatekosTalalat' | 'jatekosKo' | 'verekedesVege' | '*', cb) → leiratkozó
//       cb({ tipus, kulcs, nev, F, fegyver, tamado: 'jatekos' | F | null, hp, pos: {x,y,z} })
//   J.eroszak.hp(x) → { hp, max, ki: null | 'tantorog' | 'ledont' | 'ko' | 'felall' | 'halott' } | null
//   J.eroszak.serul(x, { sebz, fegyver, tompa, irany, pont, zona, tamado }) — közvetlen sebzés (küldetés-szkript)
//   J.eroszak.lenyeges(x, be = true)      KO igen, halál nem (történeti szereplő); alap: Pocsai és a beszélő NPC-k
//   J.eroszak.eleszt(x)                   a kiütött / sérült élő figura talpra áll, teljes életerővel (a halottat nem)
//   J.eroszak.holttestek() → J.emlekezet.holttestek()     J.eroszak.kozelharcEszkoz(id, adat) új kézi eszköz
//   J.eroszak.jatekosHp() → { hp, max, ko }   J.eroszak.allapot() → próbának
//   J.emlekezet — lásd eroszak/emlekezet.js (cimke(nap, 'bekes'|'veres'), szamok(), halott(kulcs), elrejt(kulcs, hova), on(fn))
//
// Bekötés (jatek.js): J.eroszak = new Eroszak(J, { hang, kezek, jatekos, camera }); a bal klikk / RT láncában a fegyver
// után: if (J.eroszak?.hasznal()) return; a fő hurokban a csíny után: J.eroszak?.update(dt). A fegyver-modul a
// sugár-vizsgálatot (sugar) és a lövés kiértékelését (loves) innen kéri.
import * as THREE from 'three';
import { zarAnim } from '../csiny/lakok.js';
import { TARGYAK } from '../kezek/targyak.js';
import { FEGYVEREK } from '../fegyver/adat.js';
import { hengerMetsz } from '../fegyver/index.js';
import { VEVO } from '../../sim/piac.js';
import { regioNal } from '../vilag/index.js';
import { KOZELHARC, LOVES, EH, SZ } from './adat.js';
import { harcAnimBetolt, harcAnimKesz, klipHossz } from './anim.js';
import { Ver } from './ver.js';
import { Holttest, fekvoEmel } from './holttest.js';
import { Emlekezet } from './emlekezet.js';
import { EroszakHangok } from './hangok.js';

const rv = a => a[(Math.random() * a.length) | 0];
const rnd = (a, b) => a + Math.random() * (b - a);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V3(), _b = V3(), _c = V3(), _w = V3();
const FEL = V3(0, 1, 0);
/** Kéz-orientáció bázisból (a kezek.js-sel azonos jelentés): ujj = az ujjak iránya, hat = a kézhát, kamera-térben. */
export function bazisQ(ujj, hat) {
  const z = V3(...ujj).normalize().negate(), y0 = V3(...hat).normalize();
  const x = V3().crossVectors(y0, z).normalize(), y = V3().crossVectors(z, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
// ököl (képpel hangolva, 6 változatból): őrállásban a kézhát feléd, a bütykök fent; kinyújtva a kézhát felül
export const OKOL = {
  R: { orW: V3(0.15, -0.19, -0.31), utW: V3(0.045, -0.115, -0.5), orQ: bazisQ([0, 1, -0.3], [0.25, 0.25, 0.93]), utQ: bazisQ([0, 0.06, -1], [0, 1, 0]), vall: V3(0.19, -0.26, 0.12) },
  L: { orW: V3(-0.15, -0.18, -0.32), utW: V3(-0.045, -0.115, -0.5), orQ: bazisQ([0, 1, -0.3], [-0.25, 0.25, 0.93]), utQ: bazisQ([0, 0.06, -1], [0, 1, 0]), vall: V3(-0.19, -0.26, 0.12) },
};
/** Fel/le zárt animáció a figurán: a mi időzítőnk oldja fel (a zarAnim falióra-zárja helyett). */
function zar(sz, nev, o = {}) { if (sz) zarAnim(sz, nev, 1e7, o); }
function valt(sz, nev, o = {}) { if (!sz) return; if (sz.aktNev === nev && !o.ujra) { if (o.sebesseg && sz.akt) sz.akt.timeScale = o.sebesseg * sz.korSeb; return; } zar(sz, nev, o); }
function felold(sz, vissza = null) { if (!sz) return; sz._csZar = 0; if (vissza) (sz._csEredeti || sz.anim.bind(sz))(vissza); }

export class Eroszak {
  constructor(J, { hang, kezek, jatekos, camera }) {
    this.J = J; this.kezek = kezek; this.jatekos = jatekos; this.camera = camera;
    this.hangok = new EroszakHangok(hang, camera);
    this.ver = new Ver(J);
    this.emlekezet = J.emlekezet = new Emlekezet(J);
    this.allapotok = new Map();     // kulcs → az élő (vagy fekvő) figura állapota
    this.testek = new Map();        // kulcs → Holttest
    this.eltavolitott = new Map();  // kulcs → {obj, parent}: a halottak eredeti figurája (betöltéskor visszaállítható)
    this.verekedesek = [];
    this.utes = null; this.orT = 0; this.emel = 0; this.kezOld = 'L'; this.stopT = 0; this._fagy = [];
    this.jatekosAll = { hp: EH.jatekosHp, max: EH.jatekosHp, utolsoT: -99, ko: false, koT: 0 };
    this._fn = new Map(); this._ido = 0; this._vid = 0; this._scanT = 0; this._E = null; this._nap = null;
    this.stat = { utes: 0, talalat: 0, ledont: 0, ko: 0, halal: 0, jatekosKap: 0, levego: 0 };
    kezek.kulso = (k, dt) => this._kezek(k, dt);
    harcAnimBetolt();
    this._hud();
  }
  get lakok() { return this.J.csiny?.lakok; }

  // ================================================================ események
  on(nev, cb) { let s = this._fn.get(nev); if (!s) this._fn.set(nev, s = new Set()); s.add(cb); return () => s.delete(cb); }
  _emit(tipus, e) {
    const ev = { tipus, ...e };
    for (const k of [tipus, '*']) for (const f of this._fn.get(k) || []) { try { f(ev); } catch (x) { console.error('[eroszak]', x); } }
    try { this.J.T?.esemeny?.({ type: 'eroszak', alt: tipus, kulcs: e.kulcs, fegyver: e.fegyver }); } catch (x) { /* a történeti réteg nem állíthatja meg */ }
  }

  // ================================================================ figurák: kulcs, állapot, védelem
  /** Lakó-rekord (a csíny-modul nyilvántartása) egy Szereplo-ból, Object3D-ből vagy rekordból. */
  _F(x) {
    if (!x) return null;
    if (x.obj && x.sz && 'hiv' in x) return x;
    const obj = x.isObject3D ? x : x.obj; if (!obj?.userData?.szereplo) return null;
    const L = this.lakok; let F = L?.byObj.get(obj);
    if (!F) {
      const n = (this.J.npc?.lista || []).find(m => m.obj === obj) || null;
      F = { obj, sz: obj.userData.szereplo, n, kulcs: obj.name || '', hiv: !!obj.userData.szereplo.spec?.hatosag, r: null, bub: null, bubT: 0, koszT: 0 };
      L?.byObj.set(obj, F);
    }
    return F;
  }
  /** Stabil kulcs (mentésen át is): gyalogos/álló NPC a sorszámával vagy vevő-id-jével, a többi a nevével és a magjával. */
  kulcsa(F) {
    const o = F.obj; if (o.userData.ekulcs) return o.userData.ekulcs;
    const k = F.n ? `npc:${F.n.tipus}:${F.n.idx ?? ''}` : `${o.name || 'szereplo'}#${F.sz?.spec?.seed ?? ''}`;
    return (o.userData.ekulcs = k);
  }
  gyerek(F) { const s = F?.sz?.spec || {}; return EH.gyerek.korok.includes(s.kor) || (s.magassag != null && s.magassag < EH.gyerek.magassagMin); }
  /** Sebezhető-e (gyerek soha; a coop-társ nem lakó, így eleve nem célpont). */
  sebezheto(F) { return !!F && !this.gyerek(F) && !F.obj.userData.sebezhetetlen && !F.obj.userData.tars && F.obj !== this.jatekos.figura?.obj; }   // nincs baráti tűz
  _lenyeges(F) { const u = F.obj.userData; if (u.lenyeges != null) return !!u.lenyeges; return !!F.rendor || /^beszelo:/.test(F.obj.name || ''); }
  lenyeges(x, be = true) { const F = this._F(x); if (F) F.obj.userData.lenyeges = !!be; return !!F; }
  _A(F) {
    const k = this.kulcsa(F); let A = this.allapotok.get(k);
    if (!A) {
      const s = F.sz?.spec || {}, max = s.hatosag ? EH.hp.hatosag : EH.hp[s.kor] ?? EH.hp.alap;
      A = { kulcs: k, F, hp: max, max, ki: null, kiT: 0, kiMp: 0, kombo: 0, komboT: -9, tantT: 0, lok: null, src: null, verek: null, tanuT: -99, kabultIg: 0 };
      this.allapotok.set(k, A);
    }
    A.F = F; return A;
  }
  hp(x) { const F = this._F(x); if (!F) return null; const k = this.kulcsa(F); if (this.emlekezet.halott(k)) return { hp: 0, max: 0, ki: 'halott' }; const A = this.allapotok.get(k); return A ? { hp: Math.round(A.hp), max: A.max, ki: A.ki } : { hp: this._A(F).max, max: this._A(F).max, ki: null }; }
  _nev(F) { return F.obj.userData.cim || F.sz?.spec?.nev || (F.obj.name || '').replace(/^[a-z]+:/, '') || 'valaki'; }
  _vevo(F) {
    const idx = F.n?.idx; if (typeof idx === 'string' && VEVO[idx]) return idx;
    const m = /^(?:beszelo|torzs|vevo):(.+)$/.exec(F.obj.name || ''); return m && VEVO[m[1]] ? m[1] : null;
  }
  /** Egy élő (kiütött, fekvő, sérült) figura azonnal talpra áll, teljes életerővel (küldetés-szkript, próba). A halottat nem. */
  eleszt(x) {
    const F = this._F(x); if (!F) return false; const A = this.allapotok.get(this.kulcsa(F)); if (!A || A.ki === 'halott') return !!F && !A;
    if (A.verek) this._verKi(A.verek, F);
    A.ki = null; A.hp = A.max; A.kombo = 0; A.lok = null; F.obj.userData.eroszakAll = false; F.sz.belso.position.y = 0;
    felold(F.sz, 'all'); if (F.n) { F.n.kulso = false; F.n.var = 0.3; }
    return true;
  }
  kozelharcEszkoz(id, adat) { KOZELHARC[id] = { ...KOZELHARC.okol, ...adat }; }
  holttestek() { return this.emlekezet.holttestek(); }

  // ================================================================ sugár (a fegyver-modulnak)
  /** A sugár első emberi találata: álló lakó (henger, fej-zóna), fekvő lakó vagy holttest (gömbök a csontokon).
   *  Visszaad: {tip: 'ember', t, F, zona} | {tip: 'holttest', t, T} | null. Gyerek: a sugár átmegy rajta. */
  sugar(o, d, tav) {
    let best = null;
    for (const F of this.lakok?.lista || []) {
      const ob = F.obj; if (!ob.visible || !ob.parent || !this.sebezheto(F) || ob.userData.halott) continue;
      const A = this.allapotok.get(this.kulcsa(F));
      if (A?.ki === 'ledont' || A?.ki === 'ko' || A?.ki === 'felall') {
        const t = this._fekvoMetsz(F, o, d, best ? best.t : tav); if (t != null) best = { tip: 'ember', t, F, zona: 'test' };
        continue;
      }
      const w = ob.getWorldPosition(_w), mag = F.sz?.spec?.magassag ?? 1;
      const t = hengerMetsz(o, d, w, 0.36, 1.85 * mag);
      if (t != null && t < (best ? best.t : tav)) best = { tip: 'ember', t, F, zona: o.y + d.y * t - w.y > 1.5 * mag ? 'fej' : 'test' };
    }
    for (const T of this.testek.values()) { const t = T.metsz(o, d, best ? best.t : tav); if (t != null) best = { tip: 'holttest', t, T }; }
    return best;
  }
  _fekvoMetsz(F, o, d, tav) {
    let best = null;
    for (const n of ['Head', 'Chest', 'Hips', 'LowerLegL', 'LowerLegR']) {
      const b = F.sz.cs[n]; if (!b) continue; const p = b.getWorldPosition(_a);
      const v = _b.subVectors(o, p), bb = v.dot(d), cc = v.lengthSq() - 0.06, D = bb * bb - cc; if (D < 0) continue;
      const t = -bb - Math.sqrt(D); if (t > 0 && t < tav && (best == null || t < best)) best = t;
    }
    return best;
  }
  /** Egy lövés kiértékelése: a sörétszemeket célpontonként összegezzük (egy figura egyszer hal meg). */
  loves(id, talalatok, o) {
    const FG = FEGYVEREK[id]; if (!FG || !talalatok.length) return;
    const fajta = FG.fajta, csop = new Map();
    for (const { h, d } of talalatok) {
      const k = h.F || h.T; let c = csop.get(k);
      if (!c) csop.set(k, c = { h, n: 0, sebz: 0, dir: V3(), fej: false });
      c.n++; c.dir.add(d); if (h.zona === 'fej') c.fej = true;
      if (fajta === 'soretes') { const L = LOVES.soretes, u = THREE.MathUtils.clamp((h.t - L.kozelTav) / (L.messzeTav - L.kozelTav), 0, 1); c.sebz += THREE.MathUtils.lerp(L.kozel, L.messze, u) * (h.zona === 'fej' ? L.fej : 1); }
      else if (fajta === 'legpuska') c.sebz += h.zona === 'fej' ? LOVES.legpuska.fej : LOVES.legpuska.test;
    }
    for (const c of csop.values()) {
      c.dir.normalize();
      if (c.h.T) { this._testTalalat(c.h.T, c.h.p, c.dir, fajta === 'soretes' ? 1 : 0.3); continue; }
      const L = fajta === 'soretes' ? LOVES.soretes : LOVES.legpuska;
      this.serul(c.h.F, { sebz: c.sebz, fegyver: id, tipus: 'loves', tompa: false, irany: c.dir, pont: c.h.p, zona: c.fej ? 'fej' : 'test', tamado: 'jatekos',
        loki: L.loki * (fajta === 'soretes' ? Math.min(1, 0.35 + c.n / 6) : 1), stop: L.stop, ver: L.ver * Math.min(1, 0.4 + c.n / 6),
        min: fajta === 'legpuska' ? LOVES.legpuska.min : null, ledont: fajta === 'soretes' && c.n >= 3 });
    }
  }
  /** A riasztó kábítása (a fegyver-modul kabit()-ja hívja): verekedésben ennyi ideig nem üt. */
  kabit(F, mp) { if (!F || !this.sebezheto(F)) return; const A = this._A(F); A.kabultIg = this._ido + mp; }
  _testTalalat(T, p, irany, ero) {
    this.ver.froccs(p, irany, 0.4 * ero + 0.2); this.ver.foltok(p, irany, 0.5 * ero);
    T.rant(irany, ero); this.hangok.play(ero > 0.5 ? 'loves' : 'csip', p);
    this.ver.ruhaFolt(T.sz, p, EH.ruhaFoltR);
  }

  // ================================================================ sebzés (minden forrás ide fut)
  /**
   * o: { sebz, fegyver, tipus: 'kozelharc'|'loves', tompa, irany (Vector3, az erő iránya), pont (Vector3), zona: 'fej'|'test',
   *      tamado: 'jatekos' | F | null, loki (m/s), stop (hit-stop mp), ver (0–1), min (az életerő alsó határa), ledont }
   * Visszaad: {hp, ki} vagy null (nem sebezhető / már halott).
   */
  serul(x, o) {
    const F = this._F(x); if (!F || !this.sebezheto(F)) return null;
    const A = this._A(F); if (A.ki === 'halott' || this.emlekezet.halott(A.kulcs)) return null;
    const J = this.J, ob = F.obj, sz = F.sz;
    const irany = (o.irany ? o.irany.clone() : V3(0, 0, 1)); const irH = V3(irany.x, 0, irany.z); if (irH.lengthSq() < 1e-6) irH.set(0, 0, 1); irH.normalize();
    const pont = o.pont ? o.pont.clone() : ob.getWorldPosition(V3()).add(V3(0, 1.3, 0));
    const fekszik = A.ki === 'ledont' || A.ki === 'ko' || A.ki === 'felall';
    A.hp -= o.sebz; if (o.min != null) A.hp = Math.max(A.hp, o.min);
    A.src = o.tamado === 'jatekos' ? this._jp().clone() : o.tamado?.obj ? o.tamado.obj.getWorldPosition(V3()) : pont.clone().addScaledVector(irH, -2);
    if (A.verek) { const B = A.verek.B.find(b => b.F === F); if (B) { B.harag = o.tamado || null; B.ut = null; } }   // aki megütötte, azt üti vissza
    // vér: fröccs a levegőben, cseppek a földön, a ruha átázik a seb körül
    const ver = o.ver ?? 0.4;
    if (ver > 0) {
      this.ver.froccs(pont, irany, ver);
      if (ver > 0.2) this.ver.foltok(pont, irH, ver);
      this.ver.ruhaFolt(sz, this._sebPont(F, pont, irH, o.zona), EH.ruhaFoltR * (0.25 + ver * 0.75));
    }
    // hit-stop: az áldozat mozdulata megáll (a mi ütésünk is, ha a játékos ütött)
    if (o.stop) this._hitStop(o.stop, sz, o.tamado === 'jatekos');
    this.stat.talalat++; this.emlekezet.talalat(A.kulcs);
    const pos = ob.getWorldPosition(V3()), nev = this._nev(F);
    const ev = { kulcs: A.kulcs, nev, F, fegyver: o.fegyver, tamado: o.tamado || null, hp: Math.round(A.hp), pos: { x: pos.x, y: pos.y, z: pos.z } };
    this._emit('talalat', ev);
    const kov = A.verek?.o.kovetkezmeny !== false;   // a küldetés-verekedés kikapcsolhatja (a jelenet maga dönt a következményről)
    if (o.tamado === 'jatekos' && kov && this._ido - A.tanuT > 4) { A.tanuT = this._ido; this._tanuk(F, pos, 'talalat'); }
    const vevo = this._vevo(F);
    // döntés: halál, kiütés, ledöntés, rándulás
    const halalHatar = o.tompa ? (fekszik ? EH.agyonver : -Infinity) : 0;
    const lenyeges = this._lenyeges(F);
    if (lenyeges && A.hp <= EH.agyonver + 1) A.hp = EH.agyonver + 1;
    if (!lenyeges && A.hp <= halalHatar) { this._halal(F, A, { ...o, irany: irH, pont, fekszik }); return { hp: Math.round(A.hp), ki: 'halott' }; }
    if (A.hp <= 0) {
      if (A.ki !== 'ko') this._le(F, A, 'ko', irH, o);
      if (vevo && o.tamado === 'jatekos' && J.coop?.szerep !== 'kliens') try { J.E?.vevoBantalmaz?.(vevo, 30); } catch (e) { /* */ }
      return { hp: Math.round(A.hp), ki: 'ko' };
    }
    if (fekszik) return { hp: Math.round(A.hp), ki: A.ki };
    A.kombo = this._ido - A.komboT < EH.komboAblak ? A.kombo + 1 : 1; A.komboT = this._ido;
    if (A.kombo >= EH.ledontKombo || (o.ledont && o.sebz >= 34)) { A.kombo = 0; this._le(F, A, 'ledont', irH, o); }
    else this._tantorog(F, A, irH, o);
    if (vevo && o.tamado === 'jatekos' && J.coop?.szerep !== 'kliens') try { J.E?.vevoBantalmaz?.(vevo, 8); } catch (e) { /* */ }
    return { hp: Math.round(A.hp), ki: A.ki };
  }
  /** A seb helye a testen (a legközelebbi csont, az ütés felőli oldalon) — a ruhafolthoz. */
  _sebPont(F, pont, irH, zona) {
    const cs = F.sz.cs; let best = null, bd = 1e9;
    const nevek = zona === 'fej' ? ['Head', 'Neck'] : ['Chest', 'Torso', 'Abdomen', 'Hips', 'UpperArmL', 'UpperArmR', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'Head'];
    for (const n of nevek) { const b = cs[n]; if (!b) continue; const p = b.getWorldPosition(_a); const d = p.distanceToSquared(pont); if (d < bd) { bd = d; best = p.clone(); } }
    return (best || pont).addScaledVector(irH, -0.09);
  }
  _hitStop(mp, sz, sajat) {
    this.stopT = Math.max(this.stopT, sajat ? mp : 0);
    if (sz?.mixer) { sz.mixer.timeScale = 0; this._fagy.push({ sz, t: mp }); }
  }
  _jp() { return this.J.jatekosPoz?.() || this.jatekos.pos; }

  // ---------------------------------------------------------------- reakciók
  _tantorog(F, A, irH, o) {
    const sz = F.sz; F.r = null;
    if (F.n) F.n.kulso = true;
    if (harcAnimKesz()) zar(sz, o.zona === 'fej' ? 'talalat_fej' : 'talalat_test', { atmenet: 0.04 }); else zar(sz, 'megrezzen', { atmenet: 0.04 });
    A.ki = 'tantorog'; A.tantT = EH.tantorogMp;
    this._lok(F, A, irH, (o.loki ?? 0.8));
    if (Math.random() < 0.55) this.lakok?.buborek(F, rv(SZ.kap), 2);
  }
  _lok(F, A, irH, v) { if (F.obj.parent === this.J.scene && v > 0) A.lok = { x: irH.x * v, z: irH.z * v }; }
  _le(F, A, mod, irH, o) {
    const sz = F.sz, ob = F.obj; F.r = null;
    if (F.n) F.n.kulso = true;
    if (F.bub) { this.J.cimkeTorol(F.bub); F.bub = null; }
    const voltFekve = A.ki === 'ledont' || A.ki === 'ko';
    if (!voltFekve) {
      // a támadó felé fordul (így hanyatt esik, a lökés irányába)
      if (ob.parent === this.J.scene) ob.rotation.y = Math.atan2(-irH.x, -irH.z);
      zar(sz, harcAnimKesz() ? 'hal' : 'ijedt', { atmenet: 0.08 });
      this._lok(F, A, irH, (o.loki ?? 1) * 1.2);
      this.hangok.play('zuhan', ob.getWorldPosition(V3()), { kesl: 0.7, nehez: mod === 'ko' });
    }
    A.ki = mod; A.kiT = 0; A.kiMp = mod === 'ko' ? EH.koMp : EH.ledontMp;
    if (mod === 'ko') {
      this.stat.ko++;
      const pos = ob.getWorldPosition(V3());
      this.emlekezet.ko(A.kulcs, { nev: this._nev(F), fegyver: o.fegyver });
      if (o.tamado === 'jatekos' && A.verek?.o.kovetkezmeny !== false) this._tanuk(F, pos, 'ko');
      this._emit('ko', { kulcs: A.kulcs, nev: this._nev(F), F, fegyver: o.fegyver, tamado: o.tamado || null, hp: Math.round(A.hp), pos: { x: pos.x, y: pos.y, z: pos.z } });
    } else {
      this.stat.ledont++;
      if (Math.random() < 0.6) this.lakok?.buborek(F, rv(SZ.ledol), 1.6);
      this._emit('ledont', { kulcs: A.kulcs, nev: this._nev(F), F, fegyver: o.fegyver, tamado: o.tamado || null, hp: Math.round(A.hp) });
    }
  }
  _felall(F, A) {
    const sz = F.sz, act = sz.akt;
    if (sz.aktNev === 'hal' && act) {
      const d = act.getClip().duration;
      act.paused = false; act.enabled = true; act.time = Math.min(act.time, d - 1e-3); act.timeScale = -d / EH.felallMp; act.setEffectiveWeight(1);
    }
    A.ki = 'felall'; A.kiT = 0; A.kiMp = EH.felallMp;
  }
  _talpon(F, A) {
    const sz = F.sz; A.ki = null; A.hp = Math.max(A.hp, A.max * 0.35); A.kombo = 0; sz.belso.position.y = 0;
    if (A.verek) { valt(sz, 'all_feszes', { atmenet: 0.15 }); return; }
    felold(sz, 'all');
    if (F.n) { F.n.kulso = false; F.n.var = 0.3; }
    const src = A.src || this._jp(); F.obj.userData.eroszakAll = false;
    if (this.lakok) { const k = A.kulcs; this.lakok.harag[k] = Math.min(9, (this.lakok.harag[k] || 0) + 2); this.lakok._ment?.(); }
    this.lakok?.reagal(F, 'petarda', { x: src.x, z: src.z }, {});
    this.lakok?.buborek(F, rv(SZ.felall), 2.6);
    this._emit('felall', { kulcs: A.kulcs, nev: this._nev(F), F, hp: Math.round(A.hp) });
  }
  /** Rándulás után: a megütött lakó elmenekül (a csíny-reakció), vagy — ha férfi, nem idős, nem hivatalos — visszaüt. */
  _tantorogVege(F, A) {
    A.ki = null; const sz = F.sz;
    if (A.verek) { valt(sz, 'all_feszes', { atmenet: 0.12 }); return; }
    felold(sz, 'all');
    if (F.n) { F.n.kulso = false; F.n.var = 0.3; }
    const s = sz.spec || {};
    if (s.nem === 'f' && s.kor !== 'idos' && !F.hiv && !this._lenyeges(F) && Math.random() < EH.visszaut && !this.jatekosAll.ko) {
      this.verekedes([F], { egymas: false }); this.lakok?.buborek(F, rv(SZ.verekedes), 2.2); return;
    }
    const src = A.src || this._jp(); F.obj.userData.eroszakAll = false;
    this.lakok?.reagal(F, 'petarda', { x: src.x, z: src.z }, {});
    this.lakok?.buborek(F, rv(SZ.kap), 2.2);
  }
  _halal(F, A, o) {
    const J = this.J, ob = F.obj, sz = F.sz, k = A.kulcs;
    A.ki = 'halott'; this.stat.halal++;
    if (A.verek) this._verKi(A.verek, F);
    ob.updateMatrixWorld(true);
    const w = ob.getWorldPosition(V3()), q = ob.getWorldQuaternion(new THREE.Quaternion()), e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    const fekve = o.fekszik && sz.aktNev === 'hal';
    const ry = fekve ? e.y : Math.atan2(-o.irany.x, -o.irany.z);
    const loki = fekve ? 0 : (o.loki ?? 1) * 1.15;
    const fajta = FEGYVEREK[o.fegyver]?.fajta;
    const T = new Holttest(J, { kulcs: k, nev: this._nev(F), spec: sz.spec, pos: w, ry, loki: { x: o.irany.x * loki, z: o.irany.z * loki },
      geo: sz.mesh?.userData.sajatGeo ? sz.mesh.geometry.clone() : null, ido: fekve ? sz.akt.time : null,
      tocsa: EH.tocsaMax[fajta] ?? EH.tocsaMax[o.fegyver] ?? EH.tocsaMax.kozelharc, ver: this.ver, fegyver: o.fegyver });
    this.testek.set(k, T);
    this._eltavolit(F, k);
    this._korlat();
    const vevo = this._vevo(F), reg = regioNal(w.x, w.z)?.id || 'tanya';
    this.emlekezet.halal(k, { nev: this._nev(F), spec: JSON.parse(JSON.stringify(sz.spec)), pos: [+w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2)], ry: +ry.toFixed(3),
      fegyver: o.fegyver || null, regio: reg, vevo, hiv: !!F.hiv, gyilkos: o.tamado === 'jatekos' ? 'jatekos' : o.tamado ? 'npc' : null });
    if (vevo && J.coop?.szerep !== 'kliens') try { J.E?.vevoMeghal?.(vevo); } catch (x) { console.warn('[eroszak] vevő:', x.message); }
    if (o.tamado === 'jatekos') this._tanuk(F, w, 'halal', !!F.hiv);
    this.hangok.play(o.tipus === 'loves' ? 'loves' : 'nehez', w);
    J.razas?.(EH.razas.halal);
    this._emit('halal', { kulcs: k, nev: this._nev(F), F, fegyver: o.fegyver, tamado: o.tamado || null, hp: Math.round(A.hp), pos: { x: w.x, y: w.y, z: w.z }, vevo });
    try { const TS = J.T?.TS, nap = (J.E?.day?.() ?? 0) + 1; if (TS?.hirSor && !TS.hirSor.some(h => h.eroszak && h.nap === nap)) TS.hirSor.push({ nap, cim: SZ.hir.halal, eroszak: true }); } catch (x) { /* */ }
  }
  /** A halott eredeti figurája kikerül a világból (a gazdája hiába hívja); a gyalogos a rutinjából is. */
  _eltavolit(F, k) {
    const ob = F.obj; ob.userData.halott = true; F.r = null;
    if (F.bub) { this.J.cimkeTorol(F.bub); F.bub = null; }
    if (F.n) { F.n.halott = true; F.n.kulso = false; ob.visible = false; return; }
    if (ob.parent) this.eltavolitott.set(k, { obj: ob, parent: ob.parent });
    ob.removeFromParent(); ob.visible = false;
  }
  _visszaallit(k) {
    const r = this.eltavolitott.get(k); if (!r) return;
    this.eltavolitott.delete(k); r.obj.userData.halott = false; r.obj.visible = true; if (!r.obj.parent) r.parent.add(r.obj);
  }
  /** Túl sok látható holttest: a legrégebbi „eltűnik” a világból (a nyilvántartásban marad). */
  _korlat() { while (this.testek.size > EH.maxHolttest) { const [k] = this.testek.keys(); this._testKi(k); } }
  _testKi(k) { const T = this.testek.get(k); if (!T) return; T.torol(); this.testek.delete(k); }

  // ---------------------------------------------------------------- következmény: tanúk, gyanú, körözés
  _tanuk(Fv, p, szint, hiv = false) {
    const J = this.J, L = this.lakok; if (!L) return 0;
    const lista = L.korul(p.x, p.z, EH.tanuTav).filter(k => k.F !== Fv && !k.F.obj.userData.halott && !this._fekszik(k.F) && !this.allapotok.get(this.kulcsa(k.F))?.verek && !this.gyerek(k.F));
    if (!lista.length) return 0;
    const reg = regioNal(p.x, p.z)?.id || 'tanya';
    if (J.coop?.szerep !== 'kliens') {
      const gy = szint === 'halal' ? EH.gyanuHalal : szint === 'ko' ? EH.gyanuKo : EH.gyanuTalalat;
      try { J.E?.addSuspicion?.(reg, gy, szint === 'halal' ? 'gyilkossag' : 'garazdasag'); } catch (e) { console.warn('[eroszak] gyanú:', e.message); }
      const kor = hiv || Fv.hiv ? EH.korozesHatosag : szint === 'halal' ? EH.korozesHalal : EH.korozesTalalat;
      try { J.sz?._korozesEmel?.(kor, szint === 'halal' ? 'gyilkossag' : 'verekedes'); J.sz?._uldozHud?.(); } catch (e) { console.warn('[eroszak] körözés:', e.message); }
    }
    if (szint !== 'halal') J.csiny?._botrany(EH.botranyTalalat, 'petarda', p.clone());
    // a tanúk ijedten hátrálnak / elfutnak; a csíny-reakció petárdás mondata helyett a sajátjuk (az első kettő mond valamit)
    lista.slice(0, 7).forEach(({ F }, i) => {
      L.reagal(F, 'petarda', { x: p.x, z: p.z }, {});
      if (i < 2) L.buborek(F, rv(szint === 'halal' ? SZ.tanuHalal : SZ.tanuTalalat), 2.8 + i * 0.4);
      else if (F.bub) { this.J.cimkeTorol(F.bub); F.bub = null; }
    });
    this.utolsoTanuk = lista.length;
    return lista.length;
  }
  _fekszik(F) { const A = this.allapotok.get(this.kulcsa(F)); return !!A && (A.ki === 'ledont' || A.ki === 'ko' || A.ki === 'felall' || A.ki === 'halott'); }

  // ================================================================ a játékos ütése
  szabad() { const J = this.J; return J.mod === 'jatek' && !J.ui?.isOpen?.() && !J.jarmuvek?.vezet && !J.I?.ust && !J.zarolva && !this.jatekosAll.ko && !J.fegyver?.boltNyitva; }
  /** Bal klikk / RT (a fegyver után). true: elvittük a kattintást. */
  hasznal() {
    if (!this.szabad()) return false;
    if (this.J.fegyver?.kezben() || this.J.csiny?.kezben() || this.J.csiny?.nalamPapucs || this.J.lerak?.aktiv) return false;
    const tid = this.kezek.targyId, eszkoz = tid && KOZELHARC[tid] ? tid : 'okol', KH = KOZELHARC[eszkoz];
    const cel = this._celKeres(KH.tav);
    // senki előtted: üres kézzel a levegőbe üt; a lendítős eszköz (kulcs, fejsze) lendít; minden más tárgy a szokásos
    // (az üveg iszik, a telefon néz) — ivás közben nem ütünk a levegőbe
    if (!cel && (tid ? !(KOZELHARC[tid] && TARGYAK[tid]?.hasznal === 'suhint') : !EH.levegobe)) return false;
    if (this.utes) { this.utes.kov = true; return true; }   // a mozdulat alatt kattintott ütés sorba áll (nem vész el)
    this._utesIndit(eszkoz);
    return true;
  }
  _utesIndit(eszkoz) {
    const KH = KOZELHARC[eszkoz], J = this.J;
    this.kezOld = this.kezOld === 'R' ? 'L' : 'R';
    const kez = this.kezek.targyId ? 'R' : this.kezOld;
    this.utes = { eszkoz, t: 0, becsap: KH.becsap, vege: KH.vege, kez, kesz: false, kov: false };
    this.orT = 0.9; this.stat.utes++;
    this.hangok.play('suhog', null, { rate: eszkoz === 'okol' ? 1.15 : 0.9 });
    // harmadik személyben a figura üt, a nézés irányába fordulva
    const f = this.jatekos.figura;
    if (f && this.jatekos.nezet === 'harmadik' && harcAnimKesz()) {
      this.jatekos.figYaw = this.jatekos.yaw + Math.PI;
      zar(f, eszkoz === 'okol' ? (kez === 'R' ? 'ut_kereszt' : 'ut_jab') : 'lendit', { atmenet: 0.05, sebesseg: eszkoz === 'okol' ? 1.5 : 1.3 });
      this._tpZarT = KH.vege + 0.15;
    }
    // azonnali válasz: a kamera picit előre-oldalra dől (az első képkockán látszik)
    this.jatekos.yaw += (kez === 'R' ? -1 : 1) * 0.006;
  }
  /** Célpont előtted: álló vagy fekvő lakó, holttest. Visszaad: {F, fekszik} | {T} | null. */
  _celKeres(tav) {
    const jp = this._jp(), f = this.camera.getWorldDirection(_c); f.y = 0; f.normalize();
    let best = null, bs = 1e9;
    const nez = (w, plusz, x) => {
      const dx = w.x - jp.x, dz = w.z - jp.z, d = Math.hypot(dx, dz); if (d > tav + plusz || Math.abs(w.y - jp.y) > 1.7) return;
      const ang = d < 0.3 ? 0 : Math.acos(THREE.MathUtils.clamp((dx * f.x + dz * f.z) / d, -1, 1)); if (ang > EH.celKup) return;
      const s = d * (1 + ang * 1.5) + (x.fekszik || x.T ? 0.7 : 0); if (s < bs) { bs = s; best = x; }
    };
    for (const F of this.lakok?.lista || []) {
      if (!F.obj.visible || !F.obj.parent || F.obj.userData.halott || !this.sebezheto(F)) continue;
      const fek = this._fekszik(F);
      nez(fek ? F.sz.cs.Hips.getWorldPosition(_w) : F.obj.getWorldPosition(_w), fek ? 0.6 : 0.3, { F, fekszik: fek });
    }
    for (const T of this.testek.values()) if (T.pontok[2]) nez(T.pontok[2], 0.6, { T });
    return best;
  }
  _utesLep(dt) {
    const U = this.utes; if (!U) return;
    if (this.stopT > 0) return;   // hit-stop: a kéz is megáll
    U.t += dt;
    if (!U.kesz && U.t >= U.becsap) {
      U.kesz = true;
      const KH = KOZELHARC[U.eszkoz], cel = this._celKeres(KH.tav + 0.15), jp = this._jp();
      if (cel?.T) {
        const p = cel.T.pontok[1] || cel.T.pontok[0]; const ir = _a.subVectors(p, jp).setY(0).normalize().clone();
        this._testTalalat(cel.T, p, ir, KH.tompa ? 0.35 : 0.8); this.J.razas?.(EH.razas.okol);
      } else if (cel?.F) {
        const F = cel.F, cs = F.sz.cs, pitch = this.jatekos.pitch;
        const zona = !cel.fekszik && pitch > -0.3 ? 'fej' : 'test';
        const pont = (zona === 'fej' ? cs.Head : cs.Chest || cs.Hips).getWorldPosition(V3());
        const ir = V3(pont.x - jp.x, 0.15, pont.z - jp.z).normalize();
        const r = this.serul(F, { sebz: KH.sebz * rnd(0.85, 1.15), fegyver: U.eszkoz, tipus: 'kozelharc', tompa: KH.tompa, irany: ir, pont, zona, tamado: 'jatekos',
          loki: KH.loki, stop: KH.stop, ver: KH.ver * (cel.fekszik ? 1.2 : 1), ledont: KH.ledont });
        if (r) {
          this.hangok.play(U.eszkoz === 'okol' && zona !== 'fej' ? 'utes' : U.eszkoz === 'okol' ? 'utes' : 'nehez', pont);
          this.J.razas?.(U.eszkoz === 'okol' ? EH.razas.okol : EH.razas.nehez);
          this.jatekos.pitch = Math.max(-1.45, this.jatekos.pitch - 0.012);
        }
      } else this.stat.levego++;
    }
    if (U.t >= U.vege) {
      const kov = U.kov; this.utes = null;
      if (kov) this._utesIndit(U.eszkoz);
    }
  }

  // ================================================================ a látható kéz (kezek.kulso)
  /** A kezek.js minden képkockán kérdezi: {R?, L?: {W, q, poz, vall}} vagy null. Üres kézzel az öklök, tárggyal a lendítés. */
  _kezek(k, dt) {
    const U = this.utes;
    const cel = U || this.orT > 0 ? 1 : 0;
    this.emel += (cel - this.emel) * Math.min(1, dt * (cel ? 30 : 7));
    if (this.emel < 0.02 && !U) return null;
    const T = TARGYAK[k.targyId];
    if (T) {
      if (!U) return null;
      // lendítés a tárgy saját fogásából: fel-hátra, aztán át-le, és vissza
      const u = U.t, b = U.becsap, wind = u < b * 0.45 ? THREE.MathUtils.smoothstep(u, 0, b * 0.45) : 1 - THREE.MathUtils.smoothstep(u, b * 0.45, b);
      const st = u < b * 0.45 ? 0 : u < b + 0.05 ? THREE.MathUtils.smoothstep(u, b * 0.45, b) : 1 - THREE.MathUtils.smoothstep(u, b + 0.05, U.vege);
      const W = V3(...T.kez.poz).add(V3(0.04, 0.13, 0.08).multiplyScalar(wind)).add(V3(-0.17, -0.1, -0.14).multiplyScalar(st));
      const e = T.kez.rot ? new THREE.Euler(T.kez.rot[0] + 0.8 * wind - 1.35 * st, T.kez.rot[1] - 0.3 * st, T.kez.rot[2] + 0.35 * st, 'YXZ') : new THREE.Euler(0.8 * wind - 1.35 * st, 0, 0.35 * st, 'YXZ');
      return { R: { W, q: new THREE.Quaternion().setFromEuler(e) } };
    }
    // ököl: őrállás, az ütő kéz kinyúl (gyorsan ki, lassabban vissza), a váll vele megy
    const ki = { R: null, L: null };
    const le = (1 - this.emel) * 0.3;
    for (const o of ['R', 'L']) {
      const D = OKOL[o]; let p = 0;
      if (U && U.kez === o) { const u = U.t; p = u < U.becsap ? Math.pow(u / U.becsap, 1.6) : u < U.becsap + 0.05 ? 1 : 1 - THREE.MathUtils.smoothstep(u, U.becsap + 0.05, U.vege); }
      const W = D.orW.clone().lerp(D.utW, p); W.y -= le;
      W.x += Math.sin(this._ido * 1.7 + (o === 'R' ? 0 : 2)) * 0.004; W.y += Math.sin(this._ido * 2.3 + (o === 'R' ? 1 : 0)) * 0.004;
      const q = D.orQ.clone().slerp(D.utQ, p);
      const vall = D.vall.clone(); vall.z -= 0.14 * p; vall.x -= Math.sign(D.vall.x) * 0.04 * p;
      ki[o] = { W, q, poz: 'okol', vall };
    }
    return ki;
  }

  // ================================================================ verekedés (NPC-k)
  verekedes(figurak, o = {}) {
    const Vk = { id: ++this._vid, o: { jatekos: true, egymas: true, sebzes: 1, frissit: false, ...o }, B: [], aktiv: true, uresT: 0, rejtett: [] };
    const tagja = (lista, F) => (lista || []).some(y => this._F(y) === F);
    const lista = (figurak || []).map(x => this._F(x)).filter(Boolean);
    lista.forEach((F, i) => {
      if (this.gyerek(F)) { this._gyerekKi(F, Vk); return; }
      if (!this.sebezheto(F) || F.obj.userData.halott) return;
      const A = this._A(F); if (A.ki === 'halott' || A.verek) return;
      const csapat = o.csapatok ? o.csapatok.findIndex(cs => tagja(cs, F)) : i;
      const B = { F, A, csapat, barat: tagja(o.szovetseges, F), cel: null, celT: 0, ut: null, kozT: rnd(0.25, 1.2), harag: null };
      A.verek = Vk; Vk.B.push(B);
      if (F.n) F.n.kulso = true; F.r = null;
      if (!A.ki) valt(F.sz, 'all_feszes', { atmenet: 0.2 });
    });
    // a gyerek a verekedés környékéről eltűnik (kemény határ): 30 m-en belül minden gyerek-figura rejtve, amíg tart
    const k0 = Vk.B[0]?.F.obj.getWorldPosition(V3());
    if (k0) for (const { F } of this.lakok?.korul(k0.x, k0.z, 30) || []) if (this.gyerek(F)) this._gyerekKi(F, Vk);
    this.verekedesek.push(Vk);
    for (const B of Vk.B.slice(0, 3)) if (Math.random() < 0.6) this.lakok?.buborek(B.F, rv(SZ.verekedes), 2.2);
    this._emit('verekedes', { id: Vk.id, db: Vk.B.length });
    return { id: Vk.id, vege: () => this._verVege(Vk), resztvevok: () => Vk.B.map(B => B.F), jatekosEllen: be => { Vk.o.jatekos = !!be; },
      allapot: () => ({ aktiv: Vk.aktiv, all: Vk.B.filter(B => !B.A.ki).length, fekszik: Vk.B.filter(B => B.A.ki && B.A.ki !== 'tantorog').length, db: Vk.B.length }) };
  }
  vege() { for (const Vk of [...this.verekedesek]) this._verVege(Vk); }
  _gyerekKi(F, Vk) { if (F.n) { F.n.rejt = true; Vk.rejtett.push(() => { F.n.rejt = false; }); } else if (F.obj.visible) { F.obj.visible = false; Vk.rejtett.push(() => { F.obj.visible = true; }); } }
  _verKi(Vk, F) { const B = Vk.B.find(b => b.F === F); if (B) { B.A.verek = null; Vk.B = Vk.B.filter(b => b !== B); } }
  _verVege(Vk) {
    if (!Vk.aktiv) return; Vk.aktiv = false;
    for (const B of Vk.B) {
      B.A.verek = null; B.F.obj.userData.eroszakAll = !!B.A.ki && B.A.ki !== 'halott';
      if (!B.A.ki) { felold(B.F.sz, 'all'); if (B.F.n) { B.F.n.kulso = false; B.F.n.var = 0.5; } }
    }
    for (const f of Vk.rejtett) f();
    this.verekedesek = this.verekedesek.filter(x => x !== Vk);
    this._emit('verekedesVege', { id: Vk.id });
  }
  _verLep(Vk, dt) {
    const J = this.J, Vl = J.V, jp = this._jp(), jatekosOk = Vk.o.jatekos && !J.jarmuvek?.vezet && !this.jatekosAll.ko && J.mod === 'jatek';
    let vanCel = false;
    for (const B of Vk.B) {
      const F = B.F, A = B.A, ob = F.obj, sz = F.sz;
      if (Vk.o.frissit) sz.update(dt);
      if (A.ki) continue;                                        // rándul, fekszik: a reakció vezeti
      const p = ob.position;
      // célpont (1,5 mp-enként újragondolva; aki megütötte, azt üti)
      B.celT -= dt;
      const ervenyes = c => c === 'jatekos' ? jatekosOk && !B.barat : c && c.A && !c.A.ki && c.A.verek === Vk && (!Vk.o.csapatok || c.csapat !== B.csapat) && Vk.o.egymas;
      if (B.harag && B.harag !== 'jatekos' && !B.harag.A) { const hb = Vk.B.find(b => b.F === B.harag); B.harag = hb || null; }
      if (!ervenyes(B.cel) || B.celT <= 0) {
        B.celT = 1.5; let best = null, bd = 1e9;
        if (ervenyes(B.harag)) best = B.harag;
        else {
          if (jatekosOk && !B.barat) { const d = Math.hypot(jp.x - p.x, jp.z - p.z) * 0.8; if (d < EH.npcLatoTav) { best = 'jatekos'; bd = d; } }
          for (const C of Vk.B) if (C !== B && ervenyes(C)) { const q = C.F.obj.position, d = Math.hypot(q.x - p.x, q.z - p.z) * rnd(0.85, 1.2); if (d < bd) { bd = d; best = C; } }
        }
        B.cel = best;
      }
      if (!B.cel) { valt(sz, 'all_feszes'); continue; }
      vanCel = true;
      const cp = B.cel === 'jatekos' ? jp : B.cel.F.obj.position;
      const dx = cp.x - p.x, dz = cp.z - p.z, d = Math.hypot(dx, dz) || 1;
      // fordulás a célpont felé
      let dr = Math.atan2(dx, dz) - ob.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); ob.rotation.y += dr * Math.min(1, dt * 9);
      B.kozT -= dt;
      if (B.ut) {
        B.ut.t += dt;
        if (!B.ut.kesz && B.ut.t >= B.ut.becsap) {
          B.ut.kesz = true;
          const elol = (dx * Math.sin(ob.rotation.y) + dz * Math.cos(ob.rotation.y)) / d;
          const tP = B.cel === 'jatekos' ? jp : B.cel.F.obj.getWorldPosition(_w);
          if (d < EH.npcUtTav + 0.5 && elol > 0.5 && Math.abs((tP.y ?? p.y) - p.y) < 1.4) {
            if (B.cel === 'jatekos') this._jatekosKap(F, EH.npcSebz * Vk.o.sebzes);
            else {
              const cs = B.cel.F.sz.cs, fej = Math.random() < 0.5, pont = (fej ? cs.Head : cs.Chest || cs.Hips).getWorldPosition(V3());
              const r = this.serul(B.cel.F, { sebz: EH.npcSebzNpc * Vk.o.sebzes * rnd(0.8, 1.2), fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: V3(dx / d, 0.1, dz / d), pont, zona: fej ? 'fej' : 'test', tamado: F, loki: 0.9, stop: 0.04, ver: 0.2 });
              if (r) this.hangok.play('utes', pont);
            }
          }
        }
        if (B.ut.t >= B.ut.dur) { B.ut = null; B.kozT = rnd(EH.npcUtKoz[0], EH.npcUtKoz[1]); valt(sz, 'all_feszes', { atmenet: 0.15 }); }
        continue;
      }
      if (d > EH.npcUtTav) {
        // odafut (ütközővel, a többi verekedőt kerülve)
        const v = Math.min(EH.npcFutSeb, (d - EH.npcUtTav * 0.9) * 4);
        let mx = dx / d * v * dt, mz = dz / d * v * dt;
        for (const C of Vk.B) if (C !== B) { const q = C.F.obj.position, ex = p.x - q.x, ez = p.z - q.z, l = Math.hypot(ex, ez); if (l < 0.65 && l > 1e-3) { mx += ex / l * (0.65 - l) * 0.5; mz += ez / l * (0.65 - l) * 0.5; } }
        if (ob.parent === J.scene && !Vl.utk.inside(p.x + mx, p.z + mz, 0.25)) { p.x += mx; p.z += mz; p.y = Vl.talaj(p.x, p.z); }
        const m = sz.S.meta?.seb || {};
        if (v > 2.4) valt(sz, 'fut', { sebesseg: v / (m.fut || 3.2) / sz.korSeb, atmenet: 0.15 }); else valt(sz, 'setal', { sebesseg: Math.max(0.5, v / (m.setal || 1.1) / sz.korSeb), atmenet: 0.15 });
      } else if (B.kozT <= 0 && this._ido >= A.kabultIg && harcAnimKesz()) {
        const nev = Math.random() < 0.55 ? 'ut_jab' : 'ut_kereszt', seb = 1.25;
        valt(sz, nev, { ujra: true, atmenet: 0.06, sebesseg: seb });
        B.ut = { t: 0, becsap: EH.npcBecsap[nev] / seb, dur: klipHossz(sz, nev) / seb * 0.85, kesz: false };
        this.hangok.play('suhog', ob.getWorldPosition(_w), { rate: 1.1 });
      } else valt(sz, 'all_feszes', { atmenet: 0.2 });
    }
    // aki talpon van, de senkit sem talál 5 mp-ig: vége
    Vk.uresT = vanCel ? 0 : Vk.uresT + dt;
    if (Vk.uresT > 5 || !Vk.B.length) this._verVege(Vk);
  }

  // ================================================================ a játékos sebződése (verekedésben)
  /** A játékos életereje (verekedésben sebződik; 0-n elájul EH.jatekosKoMp-ra). */
  jatekosHp() { const P = this.jatekosAll; return { hp: Math.round(P.hp), max: P.max, ko: P.ko }; }
  _jatekosKap(tamado, sebz) {
    const P = this.jatekosAll, J = this.J; if (P.ko) return;
    P.hp = Math.max(0, P.hp - sebz); P.utolsoT = this._ido; this.stat.jatekosKap++;
    J.razas?.(EH.razas.kap);
    const jp = this._jp(), tp = tamado.obj.getWorldPosition(_w), dx = jp.x - tp.x, dz = jp.z - tp.z, l = Math.hypot(dx, dz) || 1;
    this.jatekos.vel.x += dx / l * 2.4; this.jatekos.vel.z += dz / l * 2.4;
    this.jatekos.pitch = Math.min(1.45, this.jatekos.pitch + 0.05); this.jatekos.yaw += (Math.random() - 0.5) * 0.08;
    this.hangok.play('utes', null);
    this.ver.froccs(V3(jp.x, jp.y + 1.5, jp.z), V3(dx / l, 0.2, dz / l), 0.25);
    this.hud.villan.classList.remove('be'); void this.hud.villan.offsetWidth; this.hud.villan.classList.add('be');
    this._emit('jatekosTalalat', { tamado, kulcs: this.kulcsa(tamado), hp: P.hp });
    if (P.hp <= 0) this._jatekosKo();
  }
  _jatekosKo() {
    const P = this.jatekosAll; P.ko = true; P.koT = 0;
    if (!this.J.zarolva) { this.J.zarolva = true; this._zaroltuk = true; }
    this.hud.ko.classList.add('be');
    for (const Vk of this.verekedesek) Vk.o.jatekos = false;
    this.J.uzen?.(SZ.jatekosKo);
    this._emit('jatekosKo', { hp: 0 });
  }
  _jatekosLep(dt) {
    const P = this.jatekosAll;
    if (P.ko) {
      P.koT += dt;
      if (P.koT >= EH.jatekosKoMp) { P.ko = false; P.hp = P.max * 0.4; this.hud.ko.classList.remove('be'); if (this._zaroltuk) { this.J.zarolva = false; this._zaroltuk = false; } }
    } else if (this._ido - P.utolsoT > EH.jatekosRegenKes) P.hp = Math.min(P.max, P.hp + EH.jatekosRegen * dt);
    const s = 1 - P.hp / P.max, k = s < 0.05 ? 0 : Math.min(1, s * 1.25);
    if (Math.abs(k - (this._vigK ?? -1)) > 0.01) { this._vigK = k; this.hud.vig.style.opacity = k.toFixed(2); }
  }
  _hud() {
    if (!document.getElementById('er-stilus')) {
      const st = document.createElement('style'); st.id = 'er-stilus';
      st.textContent = `#erHud{position:fixed;inset:0;pointer-events:none;z-index:6}
#erHud .vig{position:absolute;inset:0;opacity:0;transition:opacity .35s ease;background:radial-gradient(ellipse 75% 70% at 50% 50%,rgba(120,0,0,0) 55%,rgba(110,4,2,.45) 82%,rgba(70,0,0,.8) 100%)}
#erHud .villan{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 80% 75% at 50% 50%,rgba(160,10,5,0) 40%,rgba(150,8,4,.55) 100%)}
#erHud .villan.be{animation:erVillan .32s ease-out}
@keyframes erVillan{0%{opacity:1}100%{opacity:0}}
#erHud .ko{position:absolute;inset:0;background:#050302;opacity:0;transition:opacity .45s ease-in}
#erHud .ko.be{opacity:.97;transition:opacity .25s ease-out}`;
      document.head.appendChild(st);
    }
    const el = document.createElement('div'); el.id = 'erHud';
    el.innerHTML = '<div class="vig"></div><div class="villan"></div><div class="ko"></div>';
    document.body.appendChild(el);
    this.hud = { el, vig: el.querySelector('.vig'), villan: el.querySelector('.villan'), ko: el.querySelector('.ko') };
  }

  // ================================================================ mentés, napváltás
  /** Új / betöltött birodalom: a világ a nyilvántartáshoz igazodik (a mostani holttestek le, a mentésbeliek vissza). */
  _betolt() {
    for (const T of this.testek.values()) T.torol(); this.testek.clear(); this.ver.torolMind();
    for (const k of [...this.eltavolitott.keys()]) if (!this.emlekezet.halott(k)) this._visszaallit(k);
    for (const n of this.J.npc?.lista || []) if (n.halott && !this.emlekezet.halott(n.obj.userData.ekulcs)) { n.halott = false; n.obj.userData.halott = false; }
    for (const Vk of [...this.verekedesek]) this._verVege(Vk);
    for (const A of this.allapotok.values()) if (A.ki && A.ki !== 'halott') { felold(A.F.sz, 'all'); A.F.sz.belso.position.y = 0; if (A.F.n) A.F.n.kulso = false; }
    this.allapotok.clear();
    this._nap = this.emlekezet.nap();
    for (const r of Object.values(this.emlekezet.M.halottak)) {
      if (r.rejtve || r.megtalaltak || r.nap !== this._nap || !r.spec) continue;
      try {
        const T = new Holttest(this.J, { kulcs: r.kulcs, nev: r.nev, spec: r.spec, pos: { x: r.pos[0], y: r.pos[1], z: r.pos[2] }, ry: r.ry, kesz: r.allas || { q: new THREE.Quaternion().setFromAxisAngle(FEL, r.ry || 0).toArray(), p: r.pos },
          tocsa: EH.tocsaMax[FEGYVEREK[r.fegyver]?.fajta] ?? EH.tocsaMax.kozelharc, ver: this.ver, fegyver: r.fegyver });
        T.mentve = true; this.testek.set(r.kulcs, T);
      } catch (e) { console.warn('[eroszak] holttest:', e.message); }
    }
    this.lakok?.frissit(); this._halottakKi();
  }
  /** A nyilvántartott halottak eredeti figurája (a gazdája újra létrehozta: betöltés, napváltás) kikerül. */
  _halottakKi() {
    for (const F of this.lakok?.lista || []) {
      if (F.obj.userData.halott || F.obj.userData.holttest) continue;
      const k = this.kulcsa(F); if (this.emlekezet.halott(k)) this._eltavolit(F, k);
    }
    for (const n of this.J.npc?.lista || []) { if (n.halott || !n.obj.userData.szereplo) continue; const F = this._F(n.obj); if (F && this.emlekezet.halott(this.kulcsa(F))) this._eltavolit(F, this.kulcsa(F)); }
  }
  _napvaltas(elotte) {
    const J = this.J, ki = this.emlekezet._megtalal(elotte);
    for (const r of ki) {
      this._testKi(r.kulcs);
      if (J.coop?.szerep !== 'kliens') try { J.E?.addSuspicion?.(r.regio || 'falu', EH.gyanuHolttest, 'holttest'); } catch (e) { /* */ }
    }
    if (ki.length) { J.felirat?.('MEGTALÁLTÁK', SZ.holttestMegvan(ki.length), 4.5); this._emit('megtalaltak', { lista: ki.map(r => r.kulcs) }); }
    this.ver.torolMind();
  }

  // ================================================================ fő hurok (a csíny után: a gazdák és a reakciók felülírása)
  update(dt) {
    const J = this.J; if (J.mod !== 'jatek' || !J.E) return;
    if (J.E !== this._E) { if (!harcAnimKesz()) { this._halottakKi(); return; } this._E = J.E; this._betolt(); }   // a holttest a 'hal' klippel fekszik: megvárjuk
    this._ido += dt;
    const nap = this.emlekezet.nap(); if (this._nap == null) this._nap = nap; else if (nap !== this._nap) { const e = this._nap; this._nap = nap; this._napvaltas(e); }
    // hit-stop
    if (this.stopT > 0) this.stopT = Math.max(0, this.stopT - dt);
    for (let i = this._fagy.length - 1; i >= 0; i--) { const f = this._fagy[i]; f.t -= dt; if (f.t <= 0) { f.sz.mixer.timeScale = 1; this._fagy.splice(i, 1); } }
    this._utesLep(dt);
    if (!this.utes) this.orT = Math.max(0, this.orT - dt);
    if (this._tpZarT > 0) { this._tpZarT -= dt; if (this._tpZarT <= 0) felold(this.jatekos.figura); }
    // az élő (sérült) figurák állapota
    for (const A of this.allapotok.values()) {
      const F = A.F;
      // a csíny-reakciók (lakok.reagal) addig nem nyúlnak hozzá, amíg mi vezetjük (fekszik, rándul, verekszik)
      F.obj.userData.eroszakAll = !!A.verek || (!!A.ki && A.ki !== 'halott');
      if (!A.ki || A.ki === 'halott') continue;
      if (F.obj.userData.halott) continue;
      if (A.lok) {
        const p = F.obj.position, nx = p.x + A.lok.x * dt, nz = p.z + A.lok.z * dt;
        if (!J.V.utk.inside(nx, nz, 0.25)) { p.x = nx; p.z = nz; p.y = J.V.talaj(nx, nz); }
        const k = Math.max(0, 1 - dt * 6); A.lok.x *= k; A.lok.z *= k; if (Math.hypot(A.lok.x, A.lok.z) < 0.05) A.lok = null;
      }
      if (F.n) F.n.kulso = true;
      if (A.ki !== 'tantorog') fekvoEmel(F.sz, J.V.talaj, dt);   // a földön: nem süllyed a talajba (feltápászkodáskor visszaáll)
      if (A.ki === 'tantorog') { A.tantT -= dt; if (A.tantT <= 0) this._tantorogVege(F, A); }
      else if (A.ki === 'ledont' || A.ki === 'ko') { A.kiT += dt; if (A.kiT >= A.kiMp) this._felall(F, A); }
      else if (A.ki === 'felall') { A.kiT += dt; if (A.kiT >= A.kiMp) this._talpon(F, A); }
    }
    for (const Vk of [...this.verekedesek]) this._verLep(Vk, dt);
    for (const [k, T] of this.testek) { const volt = T.fazis; T.update(dt); if (volt !== 'nyugszik' && T.fazis === 'nyugszik' && !T.mentve) this.emlekezet.allas(k, T.allas()); }
    this._scanT -= dt; if (this._scanT <= 0) { this._scanT = 0.5; this._halottakKi(); }
    this._jatekosLep(dt);
    this.ver.update(dt);
  }

  allapot() {
    const lista = [...this.allapotok.values()].map(A => ({ kulcs: A.kulcs, hp: Math.round(A.hp), max: A.max, ki: A.ki }));
    return { anim: harcAnimKesz(), utes: this.utes ? { eszkoz: this.utes.eszkoz, t: +this.utes.t.toFixed(3), kesz: this.utes.kesz } : null, stat: { ...this.stat },
      figurak: lista, testek: [...this.testek.values()].map(T => ({ kulcs: T.kulcs, fazis: T.fazis, tocsa: T.tocsa ? +T.tocsa.m.scale.x.toFixed(2) : 0 })),
      verekedesek: this.verekedesek.map(Vk => ({ id: Vk.id, db: Vk.B.length, all: Vk.B.filter(B => !B.A.ki).length })),
      jatekos: { hp: Math.round(this.jatekosAll.hp), ko: this.jatekosAll.ko }, ver: this.ver.allapot(), emlekezet: this.emlekezet.szamok(),
      hangok: { betoltve: Object.keys(this.hangok.buf).length, szol: this.hangok.szol, naplo: [...this.hangok.naplo] }, tanuk: this.utolsoTanuk ?? 0 };
  }
}
